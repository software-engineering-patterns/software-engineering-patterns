---
title: 结构化日志
slug: 结构化日志
category: devops
kind: pattern
summary: 把每一个日志事件作为一条由具名字段组成的、机器可读的记录发出，带有一致的名称和附加的上下文，而不是一个自由文本的句子。
aliases:
  - 语义化日志
  - 结构化事件
  - Semantic logging
  - Structured events
tags:
  - observability
  - logging
  - opentelemetry
  - operations
related:
  - 日志聚合
  - 分布式追踪
  - 关联标识符
  - 应用指标
  - 异常跟踪
  - 审计跟踪
  - 微服务底座
---
# 结构化日志

## 概要

结构化日志把每一个日志事件写为一条由键值字段组成的记录，通常是每行一个 JSON 对象，而不是一个格式化的句子。消息保持简短而固定（“payment declined”），而可变的细节则变成具名的、有类型的字段（`order.id`、`amount_cents`、`decline_code`、`trace_id`）。这样，机器就可以可靠地过滤、分组和聚合日志，而人仍然能得到一条可读的消息。

## 别名

语义化日志（semantic logging）、结构化事件（structured events），而当每一条记录都有意地携带许多字段时，也称为“宽事件”（wide events）。消息模板日志（例如 Serilog 中的那样）是一种变体，它保留一个人类可读的模板，并把占位符捕获为字段。

## 意图

让每一个日志事件都可以按照它的属性进行查询，并在各个服务之间使用一致的字段名称，使日志可以在不进行脆弱的文本解析的情况下回答精确的问题。

## 问题

一个订单服务是这样记录日志的：

```text
2026-11-03 14:05:12 ERROR Order 81723 failed for customer c-4471 (3 lines): PaymentDeclined: insufficient funds
2026-11-03 14:05:13 INFO Placed order #81724 for c-9012 in 182ms
```

一位产品经理询问昨天有多少订单因为余额不足而失败，并按照订单行数进行细分。你编写了一个正则表达式，从第一行中提取出订单 ID、客户、行数和原因。它一直能工作，直到有人把消息改成了“Order 81725 could not be placed”，或者直到支付团队在另一个服务中记录了“declined (insufficient_funds)”。第二行在订单 ID 之前使用了 `#`，并把持续时间放在了末尾，所以关于延迟的同一个问题需要一个不同的正则表达式。时间戳缺少时区。

每一个问题都变成了一个解析项目，而每一次措辞的变化都会悄无声息地破坏依赖于文本的仪表盘和警报。与此同时，你为之付费的[日志聚合](../日志聚合/)系统只能提供针对句子的全文搜索。

## 背景与制约因素

- **人和机器都会阅读日志。** 人们在一次事故期间想要一条可读的消息；工具则想要稳定的字段来进行过滤和计数。
- **日志语句不断地变化。** 开发者会随意地改写消息，这会破坏任何解析它们的东西。
- **上下文是分散的。** 请求处理器知道追踪 ID 和用户；位于三层调用之下的存储库知道 SQL 的耗时。每一行日志都应当同时携带这两者，而不必在每一个地方都传递参数。
- **一致性跨越团队。** 三个服务中的 `orderId`、`order_id` 和 `order.id` 会让跨服务的查询变得痛苦不堪。
- **数量和成本很重要。** 添加字段会增加字节数；省略它们则会迫使你之后进行昂贵的猜测。
- **敏感数据隐藏在上下文之中。** 通用的“记录关于请求的一切”的方法会捕获密码、令牌和[个人数据](https://en.wikipedia.org/wiki/Personal_data)。

## 解决方案

把一个日志事件当作数据，而不是散文。每一个事件都有：

- **一条固定的消息**（“正文”），它说明发生了什么，不带有插值进去的值。
- **一个时间戳**，采用 UTC 并具有亚秒级的精度，以及**一个严重程度**，同时带有一个名称和一个数字。
- **属性**：对于事件的一切可变内容，使用具名的、有类型的字段。
- **上下文**：从周围的作用域继承而来的字段，例如来自[分布式追踪](../分布式追踪/)的追踪 ID 和跨度 ID、请求 ID、租户以及操作。
- **资源**：描述发出者的字段，例如服务名称、版本、环境和主机。

OpenTelemetry 日志数据模型用名为 Timestamp、SeverityText、SeverityNumber、Body、Attributes、Resource、TraceId 和 SpanId 的字段把这种形态形式化了。采用它，或者采用一个诸如 Elastic Common Schema 之类的模式，能给你一套跨越语言和团队的共享词汇。

参与者有：

- **日志记录器**：应用代码调用的 API，接受一条消息和一个字段映射。
- **绑定的上下文**：附加到一个日志记录器实例（一个“子日志记录器”）或者附加到当前异步执行的字段，被自动地合并到每一个事件中。
- **序列化器**：把错误、日期和领域对象转换为稳定的字段形态，并对敏感的键进行脱敏。
- **输出端**：写入编码后的记录，通常是向标准输出写入一行 JSON，供一个代理来收集。
- **模式**：商定的字段名称和类型，通过约定、代码审查或 lint 规则来执行。

结构化日志关注的是每一个事件在源头的形态。[日志聚合](../日志聚合/)关注的是事件去往何处以及如何存储。它们是相互独立的，但每一个都会让另一个更有价值得多。

## 结构

```mermaid
flowchart LR
    H[Request handler] -->|binds trace_id, order.id| CTX[Async context]
    H --> CL[Child logger<br/>component=checkout]
    R[Repository deeper in call stack] --> CL2[Child logger<br/>component=inventory-client]
    CL --> E[Event builder]
    CL2 --> E
    CTX --> E
    RES[Resource: service.name, version, env] --> E
    E --> SER[Serialize errors, redact keys]
    SER --> OUT[One JSON line on stdout]
    OUT --> AGG[Collector and log store]
```

请求处理器把请求范围的字段一次性地绑定到异步上下文上。每一个组件都创建一个带有它自己的静态字段的子日志记录器。当任何代码记录日志时，事件构建器会合并资源字段、上下文字段、日志记录器字段和调用点的属性，把错误序列化为一种标准的形态，然后写入一行 JSON。下游的工具从不解析一个句子；它们读取的是字段。

## 示例

在生产环境中，你通常会使用一个成熟的库，例如 Node.js 的 pino；它以出色的性能实现了这个模式。下面这个紧凑的日志记录器用带有 TypeScript 的 Node.js 展示了其中的基本机制：带有 OpenTelemetry 严重程度数字的严重程度级别、子日志记录器、由 `AsyncLocalStorage` 携带着穿过 `await` 的请求上下文、错误序列化，以及基于键的脱敏。

```typescript
import { AsyncLocalStorage } from "node:async_hooks";

type Level = "debug" | "info" | "warn" | "error";
type Fields = Readonly<Record<string, unknown>>;

// Severity numbers from the OpenTelemetry Logs Data Model.
const SEVERITY: Record<Level, number> = { debug: 5, info: 9, warn: 13, error: 17 };
const SENSITIVE_KEY = /(password|authorization|token|secret|card_number|cvv)/i;

const logContext = new AsyncLocalStorage<Fields>();

export function withLogContext<T>(fields: Fields, work: () => T): T {
  return logContext.run({ ...logContext.getStore(), ...fields }, work);
}

function serializeValue(key: string, value: unknown): Fields {
  if (SENSITIVE_KEY.test(key)) return { [key]: "[REDACTED]" };
  if (value instanceof Error) {
    return {
      "exception.type": value.name,
      "exception.message": value.message,
      "exception.stacktrace": value.stack,
    };
  }
  if (value instanceof Date) return { [key]: value.toISOString() };
  return value === undefined ? {} : { [key]: value };
}

export class Logger {
  constructor(
    private readonly bound: Fields,
    private readonly minLevel: Level = "info",
    private readonly sink: (line: string) => void = (line) => process.stdout.write(`${line}\n`),
  ) {}

  child(fields: Fields): Logger {
    return new Logger({ ...this.bound, ...fields }, this.minLevel, this.sink);
  }

  debug(message: string, fields?: Fields): void { this.emit("debug", message, fields); }
  info(message: string, fields?: Fields): void { this.emit("info", message, fields); }
  warn(message: string, fields?: Fields): void { this.emit("warn", message, fields); }
  error(message: string, fields?: Fields): void { this.emit("error", message, fields); }

  private emit(level: Level, message: string, fields: Fields = {}): void {
    if (SEVERITY[level] < SEVERITY[this.minLevel]) return;
    const attributes = Object.entries(fields).reduce<Record<string, unknown>>(
      (acc, [key, value]) => Object.assign(acc, serializeValue(key, value)),
      {},
    );
    const record = {
      ...this.bound,
      ...logContext.getStore(),
      ...attributes,
      // Reserved fields last so call sites cannot overwrite them.
      timestamp: new Date().toISOString(),
      level,
      severity_number: SEVERITY[level],
      message,
    };
    this.sink(JSON.stringify(record));
  }
}
```

订单服务在启动时创建一个根日志记录器，在处理器中绑定请求上下文，并在它之下的任何地方记录日志：

```typescript
interface OrderLine { sku: string; quantity: number }
interface PlaceOrderRequest { orderId: string; customerId: string; traceId: string; lines: OrderLine[] }

class PaymentDeclinedError extends Error {
  constructor(public readonly declineCode: string) {
    super(`payment declined: ${declineCode}`);
    this.name = "PaymentDeclinedError";
  }
}

declare function reserve(sku: string, quantity: number): Promise<void>;
declare function charge(orderId: string, customerId: string): Promise<void>;

const rootLogger = new Logger({
  "service.name": "order-service",
  "service.version": "3.12.0",
  "deployment.environment": "production",
});

async function reserveInventory(lines: readonly OrderLine[]): Promise<void> {
  const log = rootLogger.child({ component: "inventory-client" });
  for (const line of lines) {
    log.debug("reserving line", { sku: line.sku, quantity: line.quantity }); // dropped at info level
    await reserve(line.sku, line.quantity);
  }
  log.info("inventory reserved", { "order.line_count": lines.length }); // still carries trace_id and order.id
}

export async function placeOrder(request: PlaceOrderRequest): Promise<void> {
  await withLogContext({ trace_id: request.traceId, "order.id": request.orderId }, async () => {
    const log = rootLogger.child({ component: "checkout" });
    const startedAt = performance.now();
    log.info("order received", { "customer.id": request.customerId, "order.line_count": request.lines.length });

    try {
      await reserveInventory(request.lines);
      await charge(request.orderId, request.customerId);
      log.info("order placed", { duration_ms: Math.round(performance.now() - startedAt) });
    } catch (error) {
      log.error("order placement failed", {
        error,
        decline_code: error instanceof PaymentDeclinedError ? error.declineCode : undefined,
        "order.line_count": request.lines.length,
        duration_ms: Math.round(performance.now() - startedAt),
      });
      throw error;
    }
  });
}
```

现在，一次被拒绝的支付会产生像这样的一行（这里为了便于阅读进行了换行）：

```json
{"service.name":"order-service","service.version":"3.12.0","deployment.environment":"production",
 "component":"checkout","trace_id":"4bf92f3577b34da6a3ce929d0e0e4736","order.id":"81723",
 "exception.type":"PaymentDeclinedError","exception.message":"payment declined: insufficient_funds",
 "exception.stacktrace":"PaymentDeclinedError: payment declined: ...","decline_code":"insufficient_funds",
 "order.line_count":3,"duration_ms":412,"timestamp":"2026-11-03T14:05:12.381Z","level":"error","severity_number":17,
 "message":"order placement failed"}
```

产品经理的问题变成了一个查询：`message = "order placement failed" AND decline_code = "insufficient_funds"`，按照 `order.line_count` 进行分组。在代码中改写消息现在是对一个常量的可见修改，而查询所依赖的字段保持不变。注意，`reserveInventory` 记录了 `trace_id` 和 `order.id`，却并没有以参数的形式接收它们；是异步上下文携带了它们。

## 何时使用

- 日志被发送到一个中央存储，并由工具进行搜索、过滤或聚合，而不仅仅是在一个终端中阅读。
- 不止一个服务或团队在记录日志，而你希望跨服务的查询能够工作。
- 你希望从一个追踪、一个警报或一份错误报告转到那个请求的确切日志事件。
- 你从日志事件中推导出计数、仪表盘或警报，并且需要它们在消息被改写之后仍然有效。
- 你需要可靠的脱敏，因为按键剥离敏感字段要比对句子进行模式匹配更容易。

## 何时不使用

- 对于一个短期使用的命令行工具，它唯一的读者就是运行它的那个人；普通的、友好的文本更好，尽管一个 `--json` 标志是一个不错的附加功能。
- 当一个指标能更好地为你服务时。如果你只会对一个事件进行计数，来自[应用指标](../应用指标/)的一个计数器要比数百万条结构化记录更便宜。
- 作为一个[审计跟踪](../审计跟踪/)的替代品。结构化日志对于类似审计的问题很方便，却缺少合规所需要的持久性、完整性和保留保证。
- 用于“以防万一”地转储整个请求或响应的正文。结构并不能让大批量的日志记录变得廉价或安全。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 按字段进行可靠的过滤、分组和聚合 | 没有美化输出工具时，原始输出读起来不那么舒服 |
| 改写消息不再会破坏仪表盘 | 需要在各个团队之间就字段名称达成一致 |
| 上下文（追踪 ID、租户）会被自动地附加 | 记录比简洁的文本行更大 |
| 在日志、追踪和错误之间干净地切换 | 很容易过度记录高基数的或敏感的字段 |
| 按键进行的脱敏简单而可靠 | 序列化会在热路径上增加一些 CPU 开销 |

核心矛盾在于丰富性与纪律之间。结构化日志会诱使你附加一切，而带有许多字段的宽事件常常恰恰就是你调试一个陌生的失败所需要的。但没有纪律的字段会产生不一致的名称、膨胀的存储以及泄漏的个人数据。解决方式是为常见的字段（服务、追踪、请求、用户或租户、错误）建立一个小的共享模式，养成审查新字段的习惯，在日志记录器本身中强制执行脱敏，并让各个团队可以在它们自己的命名空间之下自由地添加领域字段。

## 实现要点

- **让消息保持固定。** 把可变的数据放在字段中。lint 规则可以标记出作为消息传入的模板字符串。
- **使用一个成熟的库。** pino、Serilog、Go 的 `log/slog`、Python 的 structlog，以及带有一个 JSON 编码器的 Logback，都能很好地处理性能、序列化和级别。
- **采用一种命名约定。** OpenTelemetry 的语义约定使用诸如 `service.name` 和 `exception.message` 之类的点分名称；选择一种约定，并在每一个地方应用它。
- **隐式地携带上下文。** 在 Node.js 中使用 `AsyncLocalStorage`，在 Serilog 和 Microsoft.Extensions.Logging 中使用作用域，在其他地方使用绑定了上下文的日志记录器，使上下文不依赖于每一个函数都传递一个日志记录器。
- **与追踪相关联。** 在每一个事件上都包含 `trace_id` 和 `span_id`；OpenTelemetry 的日志桥接器可以自动地做到这一点。
- **一致地序列化错误。** 把类型、消息和堆栈放在固定的字段中，能让[异常跟踪](../异常跟踪/)和查询正确地对失败进行分组。
- **在本地为人进行美化输出。** 始终发出 JSON，并在开发环境中通过一个格式化工具对它进行管道处理，而不是根据环境切换格式。
- **测试形态。** 像示例中那样注入输出端，并在单元测试中针对重要的事件对解析后的记录进行断言。

## 已知应用

- pino、winston 和 Bunyan 为 Node.js 提供了 JSON 结构化日志。
- Serilog 让 .NET 中带有被捕获属性的消息模板流行开来，而 Microsoft.Extensions.Logging 通过消息模板和作用域支持结构化日志。
- Go 在 Go 1.21 中为它的标准库添加了用于结构化日志的 `log/slog` 包。
- Python 的 structlog 以及带有 JSON 编码器的 Java 的 Logback 在它们各自的生态系统中很常见。
- OpenTelemetry 日志数据模型和 Elastic Common Schema 定义了被许多厂商使用的共享字段模式。
- syslog 协议（RFC 5424）包含了一个 STRUCTURED-DATA 元素，这是结构化日志字段的一种早期的标准化形式。

## 相关模式

- [日志聚合](../日志聚合/)：集中地收集结构化事件；结构化日志决定了每一个事件看起来是什么样子。
- [分布式追踪](../分布式追踪/)：提供结构化事件为了关联而携带的追踪 ID 和跨度 ID。
- [关联标识符](../关联标识符/)：绑定到日志上下文中的最重要的字段之一。
- [应用指标](../应用指标/)：当你只需要计数和速率时更好的工具。
- [异常跟踪](../异常跟踪/)：依赖于被一致地序列化的错误字段。
- [审计跟踪](../审计跟踪/)：对业务关键的事件记录提供更强的保证。
- [微服务底座](../微服务底座/)：为每一个服务标准化日志记录器、模式和上下文绑定的一个好地方。

## 参考文献与延伸阅读

- OpenTelemetry，“Logs Data Model”规范。<https://opentelemetry.io/docs/specs/otel/logs/data-model/>
- OpenTelemetry，“Logs”概念。<https://opentelemetry.io/docs/concepts/signals/logs/>
- OpenTelemetry，“Semantic Conventions”。<https://opentelemetry.io/docs/specs/semconv/>
- Elastic，“Elastic Common Schema (ECS) Reference”。<https://www.elastic.co/guide/en/ecs/current/index.html>
- Jonathan Amsterdam，“Structured Logging with slog”，The Go Blog，2023 年。<https://go.dev/blog/slog>
- Microsoft，“Logging in C#”，.NET 文档。<https://learn.microsoft.com/en-us/dotnet/core/extensions/logging/overview>
- pino 文档。<https://getpino.io/>
- Node.js 文档，“Asynchronous context tracking”。<https://nodejs.org/api/async_context.html>
- OWASP，“Logging Cheat Sheet”。<https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html>
- Charity Majors、Liz Fong-Jones 和 George Miranda，*Observability Engineering*，O'Reilly，2022 年。
- Wikipedia，“Logging (computing)”。<https://en.wikipedia.org/wiki/Logging_(computing)>
