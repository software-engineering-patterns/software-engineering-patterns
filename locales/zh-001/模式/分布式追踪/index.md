---
title: 分布式追踪
slug: 分布式追踪
category: devops
kind: pattern
summary: 把每一个请求跨越服务边界的过程追踪为一棵共享同一个追踪 ID 的、带有计时的跨度树，使你可以看到时间花在了哪里、在哪里失败了。
aliases:
  - 请求追踪
  - 端到端追踪
  - Request tracing
  - End-to-end tracing
tags:
  - observability
  - microservices
  - latency
  - opentelemetry
related:
  - 关联标识符
  - 日志聚合
  - 结构化日志
  - 应用指标
  - 异常跟踪
  - 微服务架构
  - 截止时间传播
  - 边车模式
---
# 分布式追踪

## 概要

分布式追踪记录一个单一请求经过它所触及的每一个服务、队列和数据库的路径。每一个工作单元都变成一个跨度（span），带有一个开始时间、一个持续时间、属性，以及一个指向它的父跨度的指针；一个请求的所有跨度共享一个追踪 ID，它在请求头中随着请求一起传递。组装起来之后，这些跨度形成一条时间线，确切地显示出哪一跳很慢或者失败了，而这是任何一个单独服务的日志或指标都无法向你展示的。

## 别名

请求追踪（request tracing）、端到端追踪（end-to-end tracing）。在微服务模式语言中，它以“分布式追踪”（Distributed tracing）的名称出现；较早的系统把被传播的 ID 称为“请求 ID”或“事务 ID”。

## 意图

让每一个请求跨越一个分布式系统的因果路径和计时变得可观察，使你可以解释那些从服务之间的交互中、而不是从任何一个服务中产生的延迟和错误。

## 问题

一位顾客报告说，结账有时需要八秒钟。结账 API 的指标显示 95 百分位延迟为 7.9 秒，所以这是真的。但结账 API 调用购物车服务，购物车服务调用定价服务，定价服务又调用一个促销服务，而结账还会依次调用库存和支付服务。这些服务中的每一个都有它自己的仪表盘，而每一个看起来都很健康：没有任何一个服务的 p95 超过 900 毫秒。

缓慢存在于组合之中。也许定价服务对购物车中的每一行都调用一次促销服务，所以包含 40 件商品的购物车会发出 40 次顺序调用。也许库存服务在成功之前对一个锁超时重试了三次。按服务统计的指标会把这些效果平均掉，而在七个服务的日志中搜索一个缓慢的请求既慢又全靠猜，除非每一行都带有一个共享的标识符和一个你信得过的时间戳。

你需要的是一个缓慢请求的全貌：它发出的每一次调用，按顺序排列，带有持续时间、嵌套关系和错误。

## 背景与制约因素

- **延迟是可组合的。** 一个请求的端到端时间是它各跳时间的总和（对于并行的工作则是最大值），再加上中间的排队时间。
- **没有一个服务能看到整条路径。** 每一个团队都为自己的服务添加监测；只有当这些部分被连接起来时，整体的形态才会显现。
- **上下文必须跨越进程边界。** HTTP、gRPC 和消息队列都需要携带追踪身份，包括经过那些你并不拥有的服务。
- **开销必须保持很低。** 热路径上的监测不能增加有意义的延迟，而存储每一个请求的每一个跨度是很昂贵的。
- **监测必须易于采用。** 如果追踪需要手工编辑每一个调用点，覆盖范围就会参差不齐，而追踪中也会出现空洞。
- **数据是高维的。** 有用的问题（“只对租户 42 很慢，只在欧盟集群上”）需要跨度上带有丰富的属性。

## 解决方案

为每一个传入的请求分配一个全局唯一的**追踪 ID**。把其中的每一个操作表示为一个**跨度**：一条有名称、有计时的记录，带有它自己的跨度 ID、追踪 ID、它的父跨度的 ID、一个类型（服务端、客户端、生产者、消费者、内部）、一个状态以及键值属性。把追踪 ID 和当前的跨度 ID 传播给每一个下游调用，使接收方服务把它的跨度创建为子跨度。每一个进程都把完成的跨度异步地导出到一个收集器，收集器再把它们转发给一个追踪后端，后端把它们组装成树，并提供搜索和可视化。

参与者有：

- **监测**：创建跨度的库，要么自动地创建（HTTP 服务端和客户端、数据库驱动、队列客户端），要么围绕业务操作手工地创建。
- **上下文**：进程内的“当前跨度”，被隐式地携带着穿过异步代码，使新的跨度可以找到它们的父跨度。
- **传播器**：把上下文序列化到外发的请求头中，并从传入的请求头中读取它。W3C Trace Context 标准为此定义了 `traceparent` 请求头。
- **采样器**：决定记录哪些追踪，要么在追踪开始时决定（头部采样），要么在它完成之后决定（尾部采样）。
- **导出器和收集器**：把跨度分批地送出进程，常常是送到一个本地代理或一个[边车模式](../边车模式/)。
- **后端**：存储、索引和可视化追踪，通常以瀑布图的形式呈现。

追踪与一个[关联标识符](../关联标识符/)的区别在于性质，而不仅仅是程度。一个关联 ID 告诉你哪些日志行和消息是属于一起的。一个追踪则增加了因果关系（哪一次调用引起了哪一次调用）、计时（每一次花了多长时间）和结构（哪些是并行运行的），并且以一种工具能够理解的标准格式做到这一点。

## 结构

```mermaid
sequenceDiagram
    participant Client
    participant Checkout as checkout-api
    participant Inventory as inventory
    participant Payments as payments
    participant Collector
    Client->>Checkout: POST /checkout
    Note over Checkout: span A (server)<br/>new trace T
    Checkout->>Inventory: reserve, traceparent T/B
    Note over Inventory: span C, parent B
    Inventory-->>Checkout: 200 OK
    Checkout->>Payments: charge, traceparent T/D
    Note over Payments: span E, parent D
    Payments-->>Checkout: 201 Created
    Checkout-->>Client: 200 OK
    Checkout-)Collector: spans A, B, D
    Inventory-)Collector: span C
    Payments-)Collector: span E
```

结账 API 以服务端跨度 A 开始追踪 T。对于每一次外发调用，它打开一个客户端跨度（先是 B，然后是 D），并在 `traceparent` 请求头中发送追踪 ID 和那个跨度的 ID。库存和支付服务读取这个请求头，并把它们的服务端跨度（C 和 E）作为子跨度打开。每一个进程都独立地、异步地导出它自己的跨度；后端按照追踪 ID 和父 ID 把它们连接成树 A → {B → C, D → E}。以瀑布图的形式渲染出来，一个位于快速的 A 之下的缓慢的 C 会立即凸显出来。

## 示例

在实践中，你不应当自己编写一个追踪器。OpenTelemetry 提供了一个与厂商无关的 API、针对常见库的自动监测，以及适用于每一个主要后端的导出器。下面的代码在一个结账服务中使用 `@opentelemetry/api` 包。它假定 OpenTelemetry 的 Node.js SDK 已经在进程启动时用一个 W3C Trace Context 传播器和一个 OTLP 导出器启动了；那部分设置是配置，而不是应用代码。

```typescript
import {
  context,
  propagation,
  trace,
  SpanKind,
  SpanStatusCode,
  type Attributes,
  type Span,
  type SpanOptions,
} from "@opentelemetry/api";

const tracer = trace.getTracer("checkout-service", "1.8.0");

interface OrderLine { sku: string; quantity: number }
interface Order { id: string; customerId: string; lines: OrderLine[]; totalCents: number; currency: string }
interface Receipt { orderId: string; reservationId: string; chargeId: string }

function recordFailure(span: Span, error: unknown): void {
  if (error instanceof Error) span.recordException(error);
  span.setStatus({ code: SpanStatusCode.ERROR, message: error instanceof Error ? error.message : String(error) });
}

// Run work inside a child of the current span, ending it on every path.
async function inSpan<T>(name: string, options: SpanOptions, work: (span: Span) => Promise<T>): Promise<T> {
  return tracer.startActiveSpan(name, options, async (span) => {
    try {
      return await work(span);
    } catch (error) {
      recordFailure(span, error);
      throw error;
    } finally {
      span.end();
    }
  });
}

// Outbound HTTP with the trace context injected into the headers.
async function tracedPost<T>(service: string, url: string, body: unknown): Promise<T> {
  const attributes: Attributes = { "peer.service": service, "http.request.method": "POST", "url.full": url };
  return inSpan(`POST ${service}`, { kind: SpanKind.CLIENT, attributes }, async (span) => {
    const headers: Record<string, string> = { "content-type": "application/json" };
    propagation.inject(context.active(), headers); // adds traceparent (and tracestate if present)
    const response = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
    span.setAttribute("http.response.status_code", response.status);
    if (!response.ok) throw new Error(`${service} responded ${response.status}`);
    return (await response.json()) as T;
  });
}

async function reserveStock(order: Order): Promise<{ id: string }> {
  return tracedPost("inventory", "https://inventory.internal/reservations", {
    orderId: order.id,
    lines: order.lines,
  });
}

async function chargePayment(order: Order): Promise<{ id: string }> {
  return tracedPost("payments", "https://payments.internal/charges", {
    orderId: order.id,
    amountCents: order.totalCents,
    currency: order.currency,
  });
}

// Server entry point: continue the caller's trace, or start a new one.
export async function handleCheckout(incomingHeaders: Record<string, string>, order: Order): Promise<Receipt> {
  const parentContext = propagation.extract(context.active(), incomingHeaders);
  const options: SpanOptions = {
    kind: SpanKind.SERVER,
    attributes: { "http.request.method": "POST", "http.route": "/checkout", "order.id": order.id },
  };

  return tracer.startActiveSpan("POST /checkout", options, parentContext, async (span) => {
    try {
      span.setAttribute("order.line_count", order.lines.length);
      const reservation = await reserveStock(order);
      const charge = await inSpan("charge-with-fraud-check", { kind: SpanKind.INTERNAL }, async (inner) => {
        inner.setAttribute("customer.id", order.customerId);
        return chargePayment(order);
      });
      return { orderId: order.id, reservationId: reservation.id, chargeId: charge.id };
    } catch (error) {
      recordFailure(span, error);
      throw error;
    } finally {
      span.end();
    }
  });
}
```

当一个客户端用诸如 `traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01` 之类的请求头调用 `handleCheckout` 时，服务端跨度会作为跨度 `00f067aa...` 的一个子跨度加入追踪 `4bf92f35...`。两个外发请求携带着新的 `traceparent` 值，具有同样的追踪 ID 和它们自己的客户端跨度 ID，所以以同样方式进行了监测的库存和支付服务会把它们的工作挂在这些跨度之下。最后的 `01` 是采样标志，它告诉下游服务这个追踪正在被记录，所以它们也应当记录它们的跨度。

注意其中的三个选择。每一个跨度都在一个 `finally` 块中结束，因为一个未结束的跨度永远不会被导出。错误被记录在它们发生的那个跨度上，然后被重新抛出，所以瀑布图会同时显示出失败的那一跳以及失败的传播过程。而属性遵循 OpenTelemetry 的语义约定（`http.request.method`、`http.response.status_code`），所以后端可以在不了解你的服务的情况下构建通用的视图。

## 何时使用

- 请求经常跨越三个或更多的服务、队列或数据存储，而延迟或错误很难归因。
- 你运行着一个[微服务架构](../微服务架构/)，其中不同的团队拥有同一个用户旅程中的不同跳。
- 你需要找到扇出问题（N+1 次远程调用）、本可以并行却被串行化的工作，或者隐藏在依赖之中的重试。
- 你希望度量一个面向用户的操作的关键路径，而不仅仅是按服务统计的平均值。
- 你希望日志和指标能够链接回具体的示例请求。

## 何时不使用

- 对于一个单一的进程，或者一个只有一个数据库的单体，在那里一个性能分析器和良好的[结构化日志](../结构化日志/)能用更少的机制回答同样的问题。
- 作为[应用指标](../应用指标/)的替代品。经过采样的追踪不擅长计数；对于速率、比率和警报，使用指标。
- 作为一份审计记录。采样在设计上就会丢弃追踪，所以永远不要依赖追踪来获得合规或计费数据；使用一个[审计跟踪](../审计跟踪/)。
- 当你无法让上下文传播经过关键的跳时（一个会剥离请求头的第三方系统、一次批量文件传输）。预期会出现支离破碎的追踪，并决定部分的价值是否足够。
- 对于吞吐量极高、延迟极低的路径，在那里即使是创建跨度也太昂贵了，除非你在头部进行激进的采样。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 显示出对于一个请求，时间在各个服务之间花在了哪里 | 需要让上下文传播经过每一跳，包括异步的部分和队列 |
| 揭示出因果关系、并行性、重试和扇出 | 监测、收集器和存储会增加成本 |
| 在一次级联故障中精确地定位出失败的那一跳 | 采样意味着一个特定的请求可能没有被记录下来 |
| 标准化的格式（W3C Trace Context、OTLP）避免了锁定 | 如果不加检查，高基数的属性可能会泄漏个人数据 |
| 丰富的属性允许提出临时的、高维的问题 | 在路径中任何一个没有被监测的组件处都会出现空白 |

核心矛盾在于完整性与成本之间。记录每一个请求的每一个跨度能给出完美的答案和一张巨额的账单；以一个很低的比率进行头部采样很便宜，却常常会漏掉你真正关心的那个罕见的缓慢或失败的请求。尾部采样，即由一个收集器缓冲完整的追踪，并保留那些缓慢的、出错的或者在其他方面有意思的追踪，解决了其中的大部分问题，代价是要运行有状态的收集器基础设施。把追踪与用于计数和警报的指标、以及带有追踪 ID 的用于提供细节的日志搭配起来，使每一种信号都做它所擅长的事情。

## 实现要点

- **首先使用自动监测。** HTTP、gRPC、数据库和消息库无需修改代码就能产生大部分有用的跨度。为重要的业务操作添加手工的跨度。
- **通过消息进行传播。** 把 `traceparent` 放在消息头或消息属性中，并决定消费者的跨度是生产者的一个子跨度（一个追踪），还是与它相链接（一个带有跨度链接的单独追踪）。长期运行的批量消费者通常更喜欢链接。
- **让上下文穿过异步代码。** 在 Node.js 中，OpenTelemetry 使用 `AsyncLocalStorage`，使活动的跨度能在 `await` 之后存活下来。通过它并不拥有的回调来调度工作的代码，可能需要显式的 `context.bind` 或 `context.with`。
- **把追踪 ID 放在每一行日志中。** 这把[日志聚合](../日志聚合/)变成了从一个追踪向下钻取的手段，反之亦然。
- **注意基数和隐私。** 诸如用户 ID 之类的属性放在跨度上是可以的（它们是按请求的），但绝不能成为指标的标签。永远不要把密钥、令牌或完整的卡号放在属性中。
- **尊重采样标志。** 下游服务应当遵守上游的决定，使追踪是完整的，而不是充满了空洞。
- **在传播追踪的同时传播截止时间。** 许多系统会在同一个上下文中携带剩余的时间预算；参见[截止时间传播](../截止时间传播/)。
- **测试传播。** 一个断言下游服务收到了一个带有预期追踪 ID 的 `traceparent` 的集成测试，能捕获最常见的损坏情况。

## 已知应用

- Google 的 Dapper 在 2010 年的一份技术报告中被描述，它以很低的开销在 Google 的生产服务之间追踪请求，并启发了后来的大多数系统。
- 由 Twitter 开源的 Zipkin，以及在 Uber 创建、现在是一个云原生计算基金会（CNCF）项目的 Jaeger，都是被广泛使用的开源追踪后端。
- OpenTelemetry，一个由 OpenTracing 和 OpenCensus 合并而成的 CNCF 项目，是追踪 API、SDK 以及 OTLP 线路协议的通用标准。
- Meta 的 Canopy 系统在 SOSP 2017 上被描述，它在 Facebook 的技术栈中收集端到端的性能追踪。
- AWS X-Ray、Azure Monitor Application Insights 和 Google Cloud Trace 提供了托管的追踪后端。

## 相关模式

- [关联标识符](../关联标识符/)：更简单的前身；一个共享的 ID，没有计时或因果结构。
- [日志聚合](../日志聚合/)：集中日志；当每一行都带有追踪 ID 时，你就可以在一个追踪和它的日志之间来回跳转。
- [结构化日志](../结构化日志/)：让追踪 ID 成为一个可查询的字段，而不是一条消息中的文本。
- [应用指标](../应用指标/)：计数和聚合；追踪则解释了指标所揭示出来的那些个别的异常值。
- [异常跟踪](../异常跟踪/)：对错误进行分组；把每一个错误链接到一个追踪上，会显示出产生它的那个请求。
- [微服务架构](../微服务架构/)：追踪在其中变得必不可少的那个背景。
- [截止时间传播](../截止时间传播/)：在同一个请求上下文中跨越各跳传递。
- [边车模式](../边车模式/)：常常承载收集器代理，或者发出网络层跨度的代理。

## 参考文献与延伸阅读

- Benjamin H. Sigelman、Luiz André Barroso、Mike Burrows、Pat Stephenson、Manoj Plakal、Donald Beaver、Saul Jaspan 和 Chandan Shanbhag，“Dapper, a Large-Scale Distributed Systems Tracing Infrastructure”，Google Technical Report dapper-2010-1，2010 年。<https://research.google/pubs/dapper-a-large-scale-distributed-systems-tracing-infrastructure/>
- W3C，“Trace Context”，W3C 推荐标准。<https://www.w3.org/TR/trace-context/>
- OpenTelemetry，“Traces”。<https://opentelemetry.io/docs/concepts/signals/traces/>
- OpenTelemetry，“Context propagation”。<https://opentelemetry.io/docs/concepts/context-propagation/>
- OpenTelemetry，“Sampling”。<https://opentelemetry.io/docs/concepts/sampling/>
- Chris Richardson，“Pattern: Distributed tracing”，microservices.io。<https://microservices.io/patterns/observability/distributed-tracing.html>
- Chris Richardson，*Microservices Patterns*，Manning，2018 年，第 11 章，“Developing production-ready services”。<https://www.manning.com/books/microservices-patterns>
- Jonathan Kaldor 等，“Canopy: An End-to-End Performance Tracing and Analysis System”，SOSP 2017。<https://research.facebook.com/publications/canopy-an-end-to-end-performance-tracing-and-analysis-system/>
- Charity Majors、Liz Fong-Jones 和 George Miranda，*Observability Engineering*，O'Reilly，2022 年。
- Cindy Sridharan，*Distributed Systems Observability*，O'Reilly，2018 年。
- Wikipedia，“Tracing (software)”。<https://en.wikipedia.org/wiki/Tracing_(software)>
