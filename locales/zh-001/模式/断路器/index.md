---
title: 断路器
slug: 断路器
category: resilience
kind: pattern
summary: 在一段时间内停止调用一个正在失败的依赖，转而快速失败，并在再次信任它之前谨慎地进行探测。
aliases:
  - 熔断器
  - 断路器模式
  - Breaker
tags:
  - fault-tolerance
  - distributed-systems
  - microservices
  - stability
related:
  - 重试
  - 超时
  - 舱壁
  - 回退
  - 带抖动的指数退避
  - 健康端点监控
  - 减载
---
# 断路器

## 概要

断路器包装了对一个远程依赖的调用，并观察它们失败。当失败越过一个阈值时，断路器就会“断开”，并立即拒绝后续的调用，而不接触这个依赖。在一段冷却期之后，它会放行少数几次试探性的调用，并且只有当这些调用成功时才会再次闭合。其结果是，一个生病的服务不再把每一个调用者都一起拖垮。

## 别名

熔断器（Breaker）。有些库把整个机制称为“保险丝”（fuse），尽管保险丝是一次性的，而断路器会自行复位。

## 意图

防止一个正在失败的或缓慢的依赖耗尽调用者的资源，给这个依赖留出恢复的空间，并把缓慢的、昂贵的失败变成调用者可以处理的快速的、廉价的、显式的失败。

## 问题

设想一个通过 HTTP 调用一个支付提供商的结账服务。一天下午，提供商开始需要 30 秒才能应答，然后超时。现在每一个结账请求都会在失败之前持有一个连接、一个线程或事件循环槽位，以及一块内存长达 30 秒。请求在它后面堆积起来。连接池被耗尽，结账服务停止应答健康检查，负载均衡器把它标记为不健康，而那些为了购物车摘要而调用结账服务的商品页面也开始挂起。

结账代码中没有任何东西是坏的。一个远程依赖变慢了，而因为每一个调用者都在礼貌地等待和重试，这种缓慢向外扩散开来。这就是一次[级联故障](https://en.wikipedia.org/wiki/Cascading_failure)：一个组件中的一个故障让它的邻居过载，而这些邻居随后又会失败，并让它们自己的邻居过载。

有两个观察让解决办法成为可能。首先，当一个依赖已经连续失败了最近的 50 次调用时，第 51 次调用几乎肯定也会失败，所以发起它纯粹是浪费。其次，如果它的调用者停止猛烈地冲击它，这个依赖更有可能恢复。

## 背景与制约因素

- **远程调用的失败方式与本地调用不同。** 它们可能会挂起、超时、返回错误，或者缓慢地成功。一个本地函数永远不会让你白白等待 30 秒。
- **等待是昂贵的。** 每一次被阻塞的调用都持有资源：套接字、池槽位、内存、用户的耐心。
- **重试会成倍增加负载。** 对一次短暂的抖动来说，重试一个正在挣扎的服务是正确的反应；对一次持续的中断来说，它是错误的反应。
- **你仍然希望依赖恢复回来。** 永久地切断很容易；知道何时再次尝试才是困难的部分。
- **调用者需要一个清晰的信号。** “支付提供商宕机了，使用后备方案”远比一个在 30 秒之后出现的笼统的超时更有用。
- **误报是有害的。** 一个因为单个错误、或者因为由错误输入导致的错误而跳闸的断路器，会拒绝健康的流量。

## 解决方案

在依赖前面放置一个有状态的代理。这个代理是一个有三个状态的小型[有限状态机](https://en.wikipedia.org/wiki/Finite-state_machine)：

- **闭合（Closed）。** 正常运行。调用会通过。断路器在一个最近的窗口内记录成功和失败。当失败率（或次数）越过一个阈值时，它会转移到断开状态。
- **断开（Open）。** 调用会立即以一个特有的“断路器已断开”错误失败，而不联系依赖。在一段配置好的冷却期之后，断路器会转移到半开状态。
- **半开（Half-Open）。** 断路器允许有限次数的试探性调用通过。如果它们成功了，它会重置它的计数器并转移到闭合状态。如果任何一次失败了，它会直接回到断开状态，并重新开始冷却。

参与者有：

- **客户端**：想要调用依赖的代码。
- **断路器**：持有状态、失败统计以及配置（阈值、窗口、冷却期、试探次数）。
- **被保护的操作**：远程调用，通常已经被包装在一个[超时](../超时/)之中。
- **失败分类器**：决定哪些结果算作失败。一个 `503 Service Unavailable` 算作失败；一个由调用者自己的错误输入导致的 `400 Bad Request` 通常不应该算。

断路器并不能让依赖正常工作。它改变的是失败的代价：失败不再是缓慢的、消耗资源的，而是变得快速和显式，这让客户端可以选择一个[回退](../回退/)、把工作排队留待以后，或者报告一个清晰的错误。

## 结构

```mermaid
stateDiagram-v2
    [*] --> Closed
    Closed --> Closed: success, or failure below threshold
    Closed --> Open: failure rate crosses threshold
    Open --> Open: call rejected immediately
    Open --> HalfOpen: cool-down elapsed
    HalfOpen --> Closed: trial calls succeed
    HalfOpen --> Open: any trial call fails
```

客户端总是与断路器对话，从不直接与依赖对话。在闭合状态下，断路器转发每一次调用并记录结果。在断开状态下，它代表依赖以一次立即的拒绝作答。在半开状态下，它转发少量的、受控的调用作为探测。每一次状态转换都是输出一行日志和一个指标的好时机，因为一个改变状态的断路器是一个分布式系统中最有用的信号之一。

## 示例

这个 TypeScript 断路器使用了一个最近结果的滑动窗口、一个最小调用次数（使一次早期的失败无法让它跳闸）、一个冷却期，以及对并发的半开探测的一个上限。

```typescript
type BreakerState = "closed" | "open" | "half-open";

export class CircuitOpenError extends Error {
  constructor(public readonly circuitName: string, public readonly retryAfterMs: number) {
    super(`Circuit "${circuitName}" is open; retry after ${retryAfterMs} ms`);
    this.name = "CircuitOpenError";
  }
}

export interface CircuitBreakerOptions {
  name: string;
  failureRateThreshold: number; // 0..1, for example 0.5
  minimumCalls: number;         // do not judge on fewer calls than this
  windowSize: number;           // number of recent calls to remember
  openDurationMs: number;       // cool-down before probing
  halfOpenMaxCalls: number;     // concurrent probes allowed
  isFailure?: (error: unknown) => boolean;
  onStateChange?: (from: BreakerState, to: BreakerState) => void;
  now?: () => number;           // injectable clock for tests
}

export class CircuitBreaker {
  private state: BreakerState = "closed";
  private outcomes: boolean[] = []; // true = failure
  private openedAt = 0;
  private halfOpenInFlight = 0;
  private halfOpenSuccesses = 0;
  private readonly now: () => number;
  private readonly isFailure: (error: unknown) => boolean;

  constructor(private readonly options: CircuitBreakerOptions) {
    this.now = options.now ?? Date.now;
    this.isFailure = options.isFailure ?? (() => true);
  }

  get currentState(): BreakerState {
    if (this.state === "open" && this.now() - this.openedAt >= this.options.openDurationMs) {
      this.transition("half-open");
    }
    return this.state;
  }

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    const state = this.currentState;

    if (state === "open") {
      const retryAfter = this.options.openDurationMs - (this.now() - this.openedAt);
      throw new CircuitOpenError(this.options.name, Math.max(0, retryAfter));
    }
    if (state === "half-open" && this.halfOpenInFlight >= this.options.halfOpenMaxCalls) {
      throw new CircuitOpenError(this.options.name, 0);
    }

    if (state === "half-open") this.halfOpenInFlight++;
    try {
      const result = await operation();
      this.recordSuccess(state);
      return result;
    } catch (error) {
      if (this.isFailure(error)) this.recordFailure(state);
      else this.recordSuccess(state); // caller errors say nothing about dependency health
      throw error;
    } finally {
      if (state === "half-open") this.halfOpenInFlight--;
    }
  }

  private recordSuccess(stateAtCall: BreakerState): void {
    if (stateAtCall === "half-open") {
      this.halfOpenSuccesses++;
      if (this.halfOpenSuccesses >= this.options.halfOpenMaxCalls) this.transition("closed");
      return;
    }
    this.push(false);
  }

  private recordFailure(stateAtCall: BreakerState): void {
    if (stateAtCall === "half-open") {
      this.transition("open");
      return;
    }
    this.push(true);
    const failures = this.outcomes.filter(Boolean).length;
    if (
      this.outcomes.length >= this.options.minimumCalls &&
      failures / this.outcomes.length >= this.options.failureRateThreshold
    ) {
      this.transition("open");
    }
  }

  private push(failed: boolean): void {
    this.outcomes.push(failed);
    if (this.outcomes.length > this.options.windowSize) this.outcomes.shift();
  }

  private transition(to: BreakerState): void {
    const from = this.state;
    if (from === to) return;
    this.state = to;
    this.outcomes = [];
    this.halfOpenSuccesses = 0;
    if (to === "open") this.openedAt = this.now();
    this.options.onStateChange?.(from, to);
  }
}
```

这里是正在使用中的断路器，保护着一个支付提供商。超时位于断路器之内，使缓慢的调用算作失败，而当断路器断开时，客户端会回退到把支付排队。

```typescript
class HttpError extends Error {
  constructor(public readonly status: number) {
    super(`HTTP ${status}`);
  }
}

const paymentsBreaker = new CircuitBreaker({
  name: "payments-provider",
  failureRateThreshold: 0.5,
  minimumCalls: 20,
  windowSize: 50,
  openDurationMs: 30_000,
  halfOpenMaxCalls: 3,
  // A 4xx means our request was wrong, not that the provider is unhealthy.
  isFailure: (error) => !(error instanceof HttpError && error.status < 500),
  onStateChange: (from, to) => console.warn(`payments breaker: ${from} -> ${to}`),
});

interface ChargeRequest { orderId: string; amountCents: number; currency: string }
interface ChargeResult { status: "charged" | "queued"; reference: string }

async function chargeCard(request: ChargeRequest): Promise<ChargeResult> {
  try {
    return await paymentsBreaker.execute(async () => {
      const response = await fetch("https://payments.example.com/v1/charges", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": request.orderId },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(2_000),
      });
      if (!response.ok) throw new HttpError(response.status);
      const body = (await response.json()) as { id: string };
      return { status: "charged" as const, reference: body.id };
    });
  } catch (error) {
    if (error instanceof CircuitOpenError) {
      await enqueueForLater(request); // fallback: accept the order, charge when the provider recovers
      return { status: "queued", reference: request.orderId };
    }
    throw error;
  }
}

declare function enqueueForLater(request: ChargeRequest): Promise<void>;
```

注意三个细节。幂等键让对同一笔扣款的一次之后的重试是安全的（参见[幂等键](../幂等键/)）。2 秒的超时保证了一个挂起的提供商会很快被算作一次失败。而回退是一个业务决策：对这家商店来说，接受订单并稍后扣款，胜过失去这笔销售。

## 何时使用

- 你调用一个可能变慢或不可用的远程服务、数据库或第三方 API。
- 那个依赖的一次失败可能会占用调用者中稀缺的资源：线程、连接、池槽位、内存。
- 当依赖宕机时，你有一个合理的替代方案：一个缓存的值、一个默认值、一个队列、一个降级的功能，或者一个清晰的错误。
- 你的服务的许多实例都调用同一个依赖，所以集体的重试压力可能会阻止它恢复。
- 你希望在一个依赖不健康时有一个清晰的、可观察的信号。

## 何时不使用

- 对于纯粹本地的、进程内的资源的调用，在那里失败无论如何都是即时的和廉价的。
- 作为处理由你自己的错误输入导致的错误的替代品。校验失败并不是一次中断。
- 当每一次调用都以同一个端点后面的一个不同的资源为目标时（例如每个租户一个分片）。一个单一的断路器会让一个坏的分片阻塞所有分片；为每一个分片使用一个断路器，或者不使用断路器。
- 当依赖是必需的、没有回退，并且请求很少时。一个带有清晰错误的普通超时可能就是你所需要的全部。
- 作为唯一的韧性机制。一个没有超时的断路器永远看不到缓慢的调用失败，而一个没有回退的断路器只不过是失败得更快而已。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 通过快速释放调用者的资源来阻止级联故障 | 增加了状态、配置以及另一个需要测试的组件 |
| 给正在挣扎的依赖留出恢复的空间 | 调得不好的阈值会导致误跳闸，或者跳闸得太晚 |
| 把缓慢的失败变成快速的、显式的、可处理的失败 | 在断开期间，一些本可能成功的请求失败了 |
| 通过状态变化让依赖的健康状况变得可见 | 每实例的断路器彼此之间会不一致；共享的状态会增加协调成本 |
| 通过回退实现优雅降级 | 如果没有人对断路器状态发出告警，它可能会掩盖一次真正的中断 |

核心矛盾在于保护与可用性之间。一个敏感的断路器会积极地保护调用者和依赖，但会拒绝那些本会成功的请求。一个宽松的断路器会放行更多的流量，但对一次真正的中断反应缓慢。用数据来化解它：把最小调用次数设得足够高，使统计噪声无法让断路器跳闸；把阈值建立在失败率而不是原始次数之上；并根据依赖典型的恢复时间来调整冷却期。然后对状态变化发出告警，使一个断开的断路器成为一次呼叫告警，而不是一个秘密。

## 实现要点

- **把缓慢的调用算作失败。** 总是在断路器之内放置一个[超时](../超时/)。有些库还会把一个“慢调用率”与错误率分开追踪。
- **对失败进行分类。** 计入超时、连接错误和 `5xx` 响应。忽略由调用者导致的 `4xx` 响应，并忽略由调用者触发的取消。
- **审慎地选择范围。** 每个依赖一个断路器是通常的起点。当一个依赖的各个部分独立地失败时，使用更细的范围（每个端点、每个主机、每个租户）。
- **每实例的状态通常就足够了。** 你的服务的每一个实例都保存它自己的断路器。它们会很快收敛，因为它们都看到同样的失败。共享的、分布式的断路器状态很少值得它的复杂性。
- **谨慎地与重试结合。** 只有当你希望每一次重试都被计入时，重试才放在断路器之内；更常见的是放在外面，配合[带抖动的指数退避](../带抖动的指数退避/)，并在断路器报告断开时立即停止。
- **用一个可注入的时钟进行测试。** 示例中的 `now` 选项让测试可以把时间向前推进，而不是休眠。
- **暴露状态。** 把断路器状态作为一个指标发布，并把它包含在健康端点中，但不要仅仅因为一个下游的断路器断开了就让你自己的就绪检查失败，否则你会扩散你本想遏制的那次中断。

## 已知应用

- Netflix Hystrix 让这个模式在 Java 服务中流行起来；它现在处于维护模式，而它的文档仍然很好地解释了这个设计。
- Resilience4j 是常见的 Java 继任者，它提供了基于次数和基于时间的滑动窗口，以及慢调用阈值。
- Polly 为 .NET 提供了断路器。
- Opossum 为 Node.js 提供了一个断路器。
- 诸如 Istio 和 Envoy 之类的服务网格实现了类似断路器的“异常值检测”（outlier detection），它会把不健康的主机从负载均衡池中逐出。

## 相关模式

- [超时](../超时/)：把挂起变成断路器可以计入的失败；在每一个断路器之内使用它。
- [重试](../重试/)：处理短暂的、瞬时的故障；当一个故障持续存在时，断路器会停止重试。
- [带抖动的指数退避](../带抖动的指数退避/)：把重试分散开来，使它们不会同步成一次惊群。
- [舱壁](../舱壁/)：限制任何一个依赖可以消耗多少资源，补充了断路器基于时间的保护。
- [回退](../回退/)：当断路器说不时，客户端所做的事情。
- [减载](../减载/)：服务器一侧的对应物，由过载的服务本身拒绝工作。
- [健康端点监控](../健康端点监控/)：向负载均衡器和监控报告健康状况，常常与断路器状态一起。
- [重试风暴](../重试风暴/)：断路器帮助防止的反模式。

## 参考文献与延伸阅读

- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年。为软件领域命名了这个模式的书。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Martin Fowler，“CircuitBreaker”，martinfowler.com，2014 年。<https://martinfowler.com/bliki/CircuitBreaker.html>
- Microsoft，“Circuit Breaker pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker>
- Chris Richardson，“Pattern: Circuit Breaker”，microservices.io。<https://microservices.io/patterns/reliability/circuit-breaker.html>
- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 22 章“Addressing Cascading Failures”。<https://sre.google/sre-book/addressing-cascading-failures/>
- Marc Brooker，“Timeouts, retries, and backoff with jitter”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- Resilience4j 文档，“CircuitBreaker”。<https://resilience4j.readme.io/docs/circuitbreaker>
- Netflix，Hystrix wiki，“How it Works”。<https://github.com/Netflix/Hystrix/wiki/How-it-Works>
- Wikipedia，“Circuit breaker design pattern”。<https://en.wikipedia.org/wiki/Circuit_breaker_design_pattern>
