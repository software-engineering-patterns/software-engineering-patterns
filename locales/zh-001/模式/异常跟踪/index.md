---
title: 异常跟踪
slug: 异常跟踪
category: devops
kind: pattern
summary: 把每一个未处理的或意料之外的异常报告给一个中央服务，由它对重复项进行分组，保留调试所需的上下文，并在出现新的问题时通知拥有代码的团队。
aliases:
  - 错误跟踪
  - 崩溃报告
  - Error Tracking
  - Crash Reporting
tags:
  - observability
  - microservices
  - debugging
  - production
related:
  - 日志聚合
  - 结构化日志
  - 应用指标
  - 分布式追踪
  - 服务等级目标
  - 金丝雀发布
  - 无责事后复盘
  - 健康端点监控
---
# 异常跟踪

## 概要

异常跟踪把每一个意料之外的异常连同它的堆栈跟踪和请求上下文一起发送到一个专门的服务，而不是让它埋没在一个日志文件中。这个服务把完全相同的异常分组为一个单一的问题，统计每一个问题发生的频率，记录是哪一次发布引入了它，并通知拥有那段代码的团队。你不再问“有什么东西坏掉了吗？”，而是开始处理一份简短的、经过排序的真实问题列表。

## 别名

错误跟踪（Error Tracking），而当代码运行在诸如移动应用、桌面应用或浏览器之类的客户端上时，称为崩溃报告（Crash Reporting）。

## 意图

让生产环境中每一个意料之外的失败都变得可见、经过去重、可以归因到一次发布和一个所有者，并且无需重现就可以调试，使团队修复那些他们本来永远不会听说的错误。

## 问题

一家网上杂货店在它的结账流程背后运行着十几个服务。每一个服务都用诸如 `ERROR failed to apply promotion` 之类的一行、后面跟着一个堆栈跟踪来记录错误，而这些日志会进入一个[日志聚合](../日志聚合/)系统。在一个繁忙的星期六，促销服务的一次新发布会在一个购物车同时包含一个捆绑折扣和一张礼品卡时抛出一个 `TypeError`。顾客看到一个通用的“出了点问题”页面，其中有些人离开了。

两天里都没有人注意到。这个错误是真实的，但它只是数百万行中的一行。能找到它的日志搜索必须由一个已经怀疑它的人来编写。总体的错误率几乎没有变化，因为这种组合很少见，所以建立在[应用指标](../应用指标/)之上的仪表盘一直是绿色的。当一个支持工单终于到达团队时，值班工程师手里只有一位顾客的描述和一个时间戳，并花了一个小时在各个服务之间关联日志，才找到了堆栈跟踪、发布版本以及触发它的购物车内容。

同一周，另一个服务一年来每天都在抛出四万次同样无害的 `ECONNRESET` 警告。每个人都已经学会了忽略它，这也是新的错误没有被看到的部分原因。问题有两个方面：重要的异常是不可见的，而不重要的异常又太吵了，以至于人们不再去看。

## 背景与制约因素

- **异常是高价值的信号。** 一个未捕获的异常几乎总是意味着代码做了一件它的作者没有预料到的事情。每一个不同的异常都值得作出一个决定：修复它、处理它，或者显式地忽略它。
- **数量会掩盖新颖性。** 一个单一的缺陷可能会把同一个异常抛出一百万次，而一百万行日志并不能告诉你它们背后是一个缺陷还是五十个。
- **上下文会迅速衰减。** 解释一个错误的请求、用户、发布版本和最近的操作，在它发生的那一刻很容易捕获，之后再重建则很昂贵。
- **所有权是分散的。** 在一个由许多服务和团队组成的系统中，一个错误需要到达能够修复它的人那里，而不是一个每个人都静音了的共享频道。
- **生产代码常常经过了转换。** 压缩的 JavaScript、转译的 TypeScript 和剥离了符号的本地二进制文件产生的堆栈跟踪，在没有[源映射](https://en.wikipedia.org/wiki/Source_map)或调试符号的情况下是无法阅读的。
- **错误载荷可能会泄漏数据。** 请求正文、请求头和局部变量中可能包含密码、令牌或[个人数据](https://en.wikipedia.org/wiki/Personal_data)。
- **报告绝不能让情况变得更糟。** 跟踪器绝不能阻塞请求、让进程崩溃，或者在一次事故期间淹没网络。

## 解决方案

每一个服务都把异常报告给一个中央的异常跟踪服务。Chris Richardson 在他的微服务模式目录中描述了这一点：服务把异常报告给一个中央服务，由它对异常进行去重、记录，并通知开发者。关键的思想在于，工作的单元是**问题**（一组完全相同的异常），而不是单个的事件。

参与者有：

- **跟踪客户端（SDK）**：位于每一个服务或客户端应用之内的一个库。它挂接到运行时的全局[异常处理](https://en.wikipedia.org/wiki/Exception_handling)上（未捕获的异常、未处理的 promise 拒绝、框架的错误中间件），让代码可以显式地报告已处理但意料之外的错误，并附加上下文：发布版本、环境、请求、用户标识符、追踪标识符以及最近的面包屑。
- **清洗器**：在一个事件离开进程之前移除密钥和个人数据。
- **摄取端点**：接受事件，应用速率限制和采样，并把它们排入队列以待处理。
- **分组引擎**：为每一个事件计算一个指纹，通常来自异常类型和规范化的[堆栈跟踪](https://en.wikipedia.org/wiki/Stack_trace)，并把事件附加到一个已有的问题上，或者开立一个新的问题。
- **符号化**：使用上传的源映射或调试符号，把压缩的或编译的栈帧映射回源文件和行号。
- **问题存储和工作流**：跟踪每一个问题的首次和最后一次出现、次数、受影响的用户、发布版本、指派人和状态（未解决、已解决、已忽略）。
- **通知器**：在出现新的问题、回归（一个已解决的问题再次出现）和激增时提醒拥有代码的团队。

## 结构

```mermaid
flowchart LR
    subgraph Service["Order service"]
        Code[Application code] -->|throws| Hook[Global handlers]
        Code -->|captureException| Client[Tracking client]
        Hook --> Client
        Client --> Scrub[Scrubber]
    end
    Scrub -->|batched events| Ingest[Ingestion and rate limits]
    Ingest --> Group[Grouping by fingerprint]
    Symbols[(Source maps and symbols)] --> Group
    Group --> Issues[(Issues: count, releases, users)]
    Issues --> Notify[Notifier]
    Notify --> Team[Owning team]
```

应用代码要么抛出异常（并由一个全局处理器捕获它），要么显式地进行报告。客户端添加上下文，清洗敏感字段，并在后台发送事件。跟踪服务为每一个事件计算指纹，把它并入一个问题中，并且只在发生变化时通知团队：一个新的问题、一次回归或者一次不寻常的激增。工程师从问题开始入手，它链接到堆栈跟踪、发布版本、示例请求以及[分布式追踪](../分布式追踪/)中的追踪。

## 示例

大多数团队使用一个带有它自己的 SDK 的托管的或开源的跟踪器。下面的草图用适用于 Node.js 的普通 TypeScript 展示了这样一个客户端所做的事情，使其中的活动部件变得可见：计算指纹、清洗、按问题进行限流、批处理以及全局挂钩。

```typescript
import { createHash } from "node:crypto";

interface TrackedEvent {
  fingerprint: string;
  type: string;
  message: string;
  stack: string[];
  release: string;
  environment: string;
  timestamp: string;
  tags: Record<string, string>;
  context: Record<string, unknown>;
}

interface TrackerOptions {
  endpoint: string;
  release: string;
  environment: string;
  maxEventsPerIssuePerMinute: number;
  flushIntervalMs: number;
}

const SECRET_KEYS = /pass(word)?|secret|token|authorization|cookie|card|cvv|ssn/i;

function scrub(value: unknown, depth = 0): unknown {
  if (depth > 5 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((v) => scrub(v, depth + 1));
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => [k, SECRET_KEYS.test(k) ? "[scrubbed]" : scrub(v, depth + 1)]),
  );
}

function parseFrames(error: Error): string[] {
  return (error.stack ?? "")
    .split("\n")
    .slice(1)
    .map((line) => line.trim())
    .filter((line) => line.startsWith("at "));
}

// Group by exception type plus the top in-app frames, ignoring line and column
// numbers so that unrelated edits elsewhere in a file do not split the issue.
function fingerprint(type: string, frames: string[]): string {
  const inApp = frames.filter((f) => !f.includes("node_modules") && !f.includes("node:")).slice(0, 5);
  const normalized = inApp.map((f) => f.replace(/:\d+:\d+\)?$/, ""));
  return createHash("sha256").update([type, ...normalized].join("|")).digest("hex").slice(0, 16);
}

export class ExceptionTracker {
  private queue: TrackedEvent[] = [];
  private perIssue = new Map<string, { windowStart: number; count: number }>();
  private timer: NodeJS.Timeout;

  constructor(private readonly options: TrackerOptions) {
    this.timer = setInterval(() => void this.flush(), options.flushIntervalMs);
    this.timer.unref(); // never keep the process alive just to report
  }

  captureException(error: unknown, context: Record<string, unknown> = {}, tags: Record<string, string> = {}): void {
    try {
      const err = error instanceof Error ? error : new Error(String(error));
      const frames = parseFrames(err);
      const fp = fingerprint(err.name, frames);
      if (!this.allow(fp)) return;
      this.queue.push({
        fingerprint: fp,
        type: err.name,
        message: err.message,
        stack: frames,
        release: this.options.release,
        environment: this.options.environment,
        timestamp: new Date().toISOString(),
        tags,
        context: scrub(context) as Record<string, unknown>,
      });
    } catch {
      // Reporting must never throw into application code.
    }
  }

  installGlobalHandlers(): void {
    process.on("unhandledRejection", (reason) => this.captureException(reason, {}, { handled: "no" }));
    process.on("uncaughtException", async (error) => {
      this.captureException(error, {}, { handled: "no", fatal: "yes" });
      await this.flush();
      process.exit(1); // state is unknown after an uncaught exception
    });
  }

  async flush(): Promise<void> {
    if (this.queue.length === 0) return;
    const batch = this.queue.splice(0, this.queue.length);
    try {
      await fetch(this.options.endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(batch),
        signal: AbortSignal.timeout(2_000),
      });
    } catch {
      // Drop the batch: an unreachable tracker must not become an outage.
    }
  }

  private allow(fp: string): boolean {
    const now = Date.now();
    const entry = this.perIssue.get(fp);
    if (!entry || now - entry.windowStart > 60_000) {
      this.perIssue.set(fp, { windowStart: now, count: 1 });
      return true;
    }
    entry.count++;
    return entry.count <= this.options.maxEventsPerIssuePerMinute;
  }
}
```

服务在启动时一次性地接入跟踪器，而处理器在仍然向调用方返回一个合理的响应的同时，报告它们没有预料到的错误。预期之中的结果，例如一张被拒付的银行卡，并不是需要跟踪的异常。

```typescript
class PaymentDeclinedError extends Error {
  override name = "PaymentDeclinedError";
}

interface CheckoutRequest { cartId: string; customerId: string; traceId: string; paymentToken: string }
interface CheckoutResponse { status: number; body: { message: string; orderId?: string } }

const tracker = new ExceptionTracker({
  endpoint: "https://errors.internal.example/api/events",
  release: process.env.RELEASE_SHA ?? "unknown",
  environment: process.env.DEPLOY_ENV ?? "development",
  maxEventsPerIssuePerMinute: 20,
  flushIntervalMs: 5_000,
});
tracker.installGlobalHandlers();

async function handleCheckout(request: CheckoutRequest): Promise<CheckoutResponse> {
  try {
    const orderId = await placeOrder(request.cartId, request.paymentToken);
    return { status: 201, body: { message: "Order placed", orderId } };
  } catch (error) {
    if (error instanceof PaymentDeclinedError) {
      return { status: 402, body: { message: "Your card was declined" } }; // business outcome, not a bug
    }
    tracker.captureException(
      error,
      { cartId: request.cartId, customerId: request.customerId, paymentToken: request.paymentToken },
      { service: "checkout", route: "POST /checkout", traceId: request.traceId },
    );
    return { status: 500, body: { message: "Something went wrong. Please try again." } };
  }
}

declare function placeOrder(cartId: string, paymentToken: string): Promise<string>;
```

`paymentToken` 键与清洗器的模式相匹配，所以它永远不会离开进程。`traceId` 标签让一位工程师可以从问题跳转到完整的请求追踪。`release` 字段让跟踪器可以说“首次出现在 `a41f9c2` 中”，这通常是找到罪魁祸首那次变化的最快途径。

## 何时使用

- 你在生产环境中运行着无法附加调试器的代码：服务器、无服务器函数、浏览器、移动应用。
- 好几个服务或团队共享一个平台，而错误需要自动地到达正确的所有者那里。
- 你经常部署，并希望在几分钟之内就知道一次发布是否引入了一个新的异常，例如在一次[金丝雀发布](../金丝雀发布/)期间。
- 罕见的失败很重要：一个在一万次结账中只影响一次的缺陷在聚合指标中是不可见的，却会造成真金白银的损失。
- 你交付客户端代码（单页应用、移动应用），在那里一次崩溃的唯一证据就是客户端所报告的东西。

## 何时不使用

- 作为针对面向用户的健康状况的指标和警报的替代品。跟踪器告诉你什么坏掉了；[服务等级目标](../服务等级目标/)则告诉你用户是否已经受到了足以让你立即采取行动的伤害。
- 对于预期之中的结果：验证失败、被拒付的支付、针对未知资源的 `404 Not Found`。报告它们会把真正的缺陷埋没掉，并训练人们忽略跟踪器。
- 作为你的日志系统。异常事件是失败的样本，而不是系统所做的一切的完整记录；为此保留[结构化日志](../结构化日志/)。
- 在受监管的环境中，如果你无法保证清洗，而跟踪器会把敏感数据存储在经过批准的边界之外。在打开它之前，先进行自托管，或者限制你所发送的内容。
- 对于微小的内部脚本，在那里运行脚本的人无论如何都会在终端上阅读堆栈跟踪。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 把数百万行错误变成一份由不同问题组成的简短列表 | 分组的启发式方法有时会合并不同的缺陷，或者把一个缺陷拆分为许多个问题 |
| 在失败的那一刻捕获调试上下文 | 又多了一个需要运行或付费的系统，在规模上会有按事件计算的成本 |
| 把每一个问题与引入它的那次发布联系起来 | 如果清洗不完整，就有泄漏密钥或个人数据的风险 |
| 在部署之后自动地检测回归和新的问题 | 嘈杂的服务可能会耗尽配额，并淹没真正的问题 |
| 把错误路由到拥有代码的团队，而不是一个共享频道 | 需要分诊的纪律；一个没有经过分诊的跟踪器会变成另一个被忽略的收件箱 |

核心矛盾在于完整性与注意力之间。你希望捕获每一个意料之外的异常，因为罕见的那个往往就是代价高昂的那个。然而，跟踪器中的每一个问题都在争夺一个人的注意力，而一个有三千个未解决问题的收件箱并不比一个日志文件更好。解决的方式是：严格地界定什么算作异常（预期之中的业务结果不算），像分诊缺陷那样分诊新的问题，并带着理由显式地忽略那些你决定与之共存的问题。

## 实现要点

- **在构建中上传源映射和符号。** 让[部署流水线](../部署流水线/)上传标记了发布标识符的源映射或调试符号。无法阅读的堆栈跟踪是团队放弃一个跟踪器最常见的原因。
- **给每一个事件打上发布版本的标签。** 使用提交 SHA 或构建编号，也就是你的部署系统所使用的那个标识符。这使“在这次发布中新出现的”和回归检测成为可能。
- **当分组出现异常时进行自定义。** 从一个共享的辅助函数（例如一个通用的 HTTP 客户端）中抛出的异常常常会被分组在一起，尽管它们的原因各不相同。大多数跟踪器都让你可以添加自定义的指纹部分，例如上游服务的名称。
- **链接到追踪和日志。** 把追踪标识符放在每一个事件上，并把问题标识符放在日志行中，使工程师可以在各个工具之间切换。
- **在未捕获的异常之后退出。** 在 Node.js 中，关于 `process.on("uncaughtException")` 的文档警告说，在那之后进程处于一种未定义的状态。报告、刷新，然后退出；让你的进程管理器去重启它。
- **在客户端和服务端都进行速率限制。** 一个不断抛出异常的紧凑循环绝不能让网络或你的配额饱和。示例限制了每一个问题每分钟的事件数量；服务端也应当执行它自己的限制。
- **默认进行清洗。** 用拒绝列表排除显而易见的键，并对请求正文优先使用允许列表。审查实际到达跟踪器的内容，因为新的字段会在没有任何人决定发送它们的情况下出现。
- **按照所有权进行路由。** 把服务、代码路径或 URL 前缀映射到团队，使问题被自动地指派。
- **测试集成。** 在每一个环境中添加一个隐藏的端点或一条会抛出一个已知异常的命令，并检查它到达时是否经过了分组、符号化和清洗。
- **为学习循环提供输入。** 大的事故常常始于一个跟踪器中的问题；在[无责事后复盘](../无责事后复盘/)中链接这个问题。

## 已知应用

- Sentry，一个开源的、也提供托管服务的错误跟踪器，具有适用于大多数语言的 SDK，它按照指纹把事件分组为问题，并支持上传源映射。
- Rollbar、Bugsnag、Honeybadger 和 Airbrake 为 Web、服务器和移动应用提供托管的异常跟踪。
- Firebase Crashlytics 为 Android 和 iOS 应用提供崩溃报告。
- Microsoft Application Insights（Azure Monitor 的一部分）从被监测的应用中收集异常并对它们进行分组。
- OpenTelemetry 定义了在跨度和日志上记录异常的语义约定，使跟踪可以建立在与厂商无关的监测之上。
- 桌面操作系统附带了[崩溃报告器](https://en.wikipedia.org/wiki/Crash_reporter)，例如 Windows Error Reporting，它们从数百万台机器上收集崩溃信息并进行归类。

## 相关模式

- [日志聚合](../日志聚合/)：存储系统所说的一切；异常跟踪则提取并分组那些需要一个人来处理的失败。
- [结构化日志](../结构化日志/)：让日志行变得可查询；一个跟踪器事件是关于一类日志行的、更丰富的、经过去重的记录。
- [应用指标](../应用指标/)：对错误进行聚合计数；跟踪器则解释是哪些错误以及为什么。
- [分布式追踪](../分布式追踪/)：显示失败的那个请求的路径；在两个方向上链接问题和追踪。
- [服务等级目标](../服务等级目标/)：决定错误是否已经对用户造成了足以呼叫某个人的伤害；跟踪器帮助找到原因。
- [金丝雀发布](../金丝雀发布/)：金丝雀组中出现的新问题是停止推出的一个强烈信号。
- [健康端点监控](../健康端点监控/)：报告一个实例是否存活；跟踪器则报告它内部出了什么问题。
- [无责事后复盘](../无责事后复盘/)：使用跟踪器的数据来重建发生了什么以及何时发生的。

## 参考文献与延伸阅读

- Chris Richardson，“Pattern: Exception tracking”，microservices.io。<https://microservices.io/patterns/observability/exception-tracking.html>
- Chris Richardson，*Microservices Patterns*，Manning，2018 年。第 11 章，“Developing production-ready services”，涵盖了可观测性模式，其中包括异常跟踪。<https://www.manning.com/books/microservices-patterns>
- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Sentry 文档，“Issue Grouping”。<https://docs.sentry.io/concepts/data-management/event-grouping/>
- Sentry 文档，JavaScript 的“Source Maps”。<https://docs.sentry.io/platforms/javascript/sourcemaps/>
- OpenTelemetry，“Semantic conventions for exceptions”。<https://opentelemetry.io/docs/specs/semconv/exceptions/>
- Node.js 文档，“Event: 'uncaughtException'”。<https://nodejs.org/api/process.html#event-uncaughtexception>
- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 6 章，“Monitoring Distributed Systems”。<https://sre.google/sre-book/monitoring-distributed-systems/>
- Wikipedia，“Crash reporter”。<https://en.wikipedia.org/wiki/Crash_reporter>
