---
title: 对冲请求
slug: 对冲请求
category: resilience
kind: pattern
summary: 向一个副本发送一个请求，如果它在一个典型的延迟之内还没有应答，就向另一个副本发送一个副本，并采用最先应答的那一个。
aliases:
  - 请求对冲
  - 推测性重试
  - 备份请求
  - Request Hedging
  - Speculative Retry
  - Backup Requests
tags:
  - tail-latency
  - distributed-systems
  - performance
  - replication
related:
  - 重试
  - 超时
  - 截止时间传播
  - 请求合并
  - 减载
  - 幂等键
  - 舱壁
---
# 对冲请求

## 概要

一个对冲请求从调用一个服务的一个副本开始。如果在一段短暂的延迟（通常大约是第 95 百分位的延迟）之内没有答案到达，客户端会把同一个请求发送给第二个副本，采用最先返回的那个响应，并取消另一个。你付出几个百分点的额外负载，来砍掉延迟分布中缓慢的尾部。

## 别名

请求对冲（Request Hedging）、备份请求（Backup Requests），以及在 Apache Cassandra 中的推测性重试（Speculative Retry，也被称为快速读取保护，rapid read protection）。Dean 和 Barroso 把对冲请求与一个相近的变体一起进行了描述，即绑定请求（tied requests），在其中两个副本被同时发送，而服务器会相互取消。

## 意图

通过让一个冗余的副本与一个掉队者赛跑而不是等待它，使最慢的那几个百分点的请求大约与典型的请求一样快，同时让增加的负载保持很小并且有界。

## 问题

设想一个商品页面需要来自 40 次后端调用的数据：价格、库存、评价、运送时间估计。每一个后端的平均速度都很快。它的中位延迟是 8 毫秒，而它的第 99 [百分位](https://en.wikipedia.org/wiki/Percentile)是 120 毫秒，因为时不时地会有一台服务器为了垃圾回收而停顿、一个磁盘队列出现尖峰、一个吵闹的邻居抢走了 CPU，或者一次后台压缩正在运行。

一百次调用中有一次很慢，听起来无伤大雅。但页面要等待所有 40 次调用，所以只要其中任何一次很慢，页面就会很慢。所有 40 次调用都避开 1% 尾部的概率是 0.99 的 40 次方，大约是 67%。现在三分之一的页面浏览至少需要 120 毫秒，尽管每一个单独的服务都达到了它自己的延迟目标。扇出把罕见的掉队者变成了常见的情况。Dean 和 Barroso 把这种效应称为“规模化下的尾部”（the tail at scale）。

你无法通过让每一台服务器在尾部变得更快来解决这个问题。停顿来自共享的硬件、维护工作、排队以及操作系统；你可以减少它们，但永远无法消除它们。你可以利用的是，缓慢通常是局部的和暂时的。此刻卡在一次垃圾回收停顿中的那个副本是一个糟糕的选择，而另一个持有同样数据的副本很可能是好的。

一个普通的[超时](../超时/)之后再加一次[重试](../重试/)帮不上什么忙。如果超时很短，你会放弃那些即将完成的请求，并让工作量翻倍。如果超时很长，在重试甚至开始之前，你就已经熬过了尾部的大部分。

## 背景与制约因素

- **尾部延迟主宰着扇出。** 一个请求依赖的调用越多，最慢的那一个就越能决定用户的体验。
- **变异性大多是暂时的。** 一个给定的副本缓慢的时间是几毫秒或几秒，而不是永远，并且不同的副本很少会在同一时刻变慢。
- **冗余的工作要耗费容量。** 每一个额外的副本都会消耗 CPU、网络和数据库时间。如果随意发送，重复的请求可能会让负载翻倍，并制造出你本想避免的那种缓慢。
- **只有某些操作可以安全地被重复。** 读取通常运行两次也无害。写入、扣款以及任何有副作用的东西则不然，除非它们携带着一个[幂等键](../幂等键/)。
- **等待一小会儿是廉价的。** 大多数请求会很快完成。把对冲推迟到典型的请求本应已经应答的时候，意味着你只会重复那几个确实很慢的请求。
- **取消是没有保证的。** 失败的那个副本可能已经在服务器上运行了。只有当服务器遵守取消时，取消它才能节省资源。

## 解决方案

向一个副本发出请求并启动一个计时器。如果响应在计时器触发之前到达，你就完成了，并且没有发送任何额外的工作。如果计时器先触发，就向一个不同的副本发送第二个副本。采用最先到达的那个响应，并取消另一个。可以选择为第三个副本重复这个过程，尽管在大多数系统中两个就足够了。

延迟是关键的参数。Dean 和 Barroso 建议把对冲推迟到第一个请求的未完成时间超过了那一类请求的第 95 百分位预期延迟为止。这把额外的负载限制在大约 5% 的请求上，同时砍掉了尾部的大部分。在他们论文中的基准测试里，读取分布在 100 台服务器上的 1,000 个键，在一个 10 毫秒的延迟之后进行对冲，把第 99.9 百分位的延迟从 1,800 毫秒降低到了 74 毫秒，而只多发送了 2% 的请求。

参与者有：

- **客户端**：需要一个答案，并且不在乎是哪个副本给出的。
- **对冲策略**：持有延迟（常常是自适应的，从最近的延迟中派生出来）、副本的最大数量，以及哪些失败会触发一次立即的额外尝试的规则。
- **副本集**：两台或更多台都可以等价地应答请求的服务器。
- **对冲预算**：一个把对冲限制在总流量的一个小比例上的限制器，使对冲在整个系统而不是一个副本变慢时自行关闭。
- **取消通道**：客户端告诉失败的尝试停止的方式，例如一个 `AbortSignal`、一个 HTTP/2 `RST_STREAM` 或一次 gRPC 取消。

预算值得强调。当一个副本很慢时，一次对冲会挽救这个请求。当每一个副本都因为系统过载而很慢时，对每一个请求进行对冲会让负载翻倍，并让情况变得更糟。一个允许比如说 5% 的请求进行对冲的预算，让这个模式在第一种情况下有帮助，在第二种情况下无害。

## 结构

```mermaid
sequenceDiagram
    participant C as Client
    participant H as Hedging policy
    participant A as Replica A
    participant B as Replica B
    C->>H: get(product 42)
    H->>A: request (attempt 1)
    Note over H: wait hedge delay (p95, e.g. 15 ms)
    H->>H: budget allows a hedge?
    H->>B: request (attempt 2)
    B-->>H: response
    H-->>C: response from B
    H-)A: cancel attempt 1
```

客户端调用对冲策略，策略把请求转发给副本 A 并等待。副本 A 卡住了，所以在对冲延迟之后，策略检查预算，并把同一个请求发送给副本 B。B 先应答了；策略把 B 的答案返回给客户端，并取消 A 上未完成的尝试。如果 A 在延迟之内应答了，B 就永远不会被联系。

## 示例

这个 TypeScript 实现让尝试与一个从最近的延迟中派生出来的对冲延迟赛跑，用一个比例预算限制对冲，在一次尝试快速失败时立即发起下一次尝试，并中止失败者。

```typescript
export class LatencyTracker {
  private readonly samples: number[] = [];
  constructor(private readonly capacity = 500, private readonly fallbackMs = 50) {}

  record(ms: number): void {
    this.samples.push(ms);
    if (this.samples.length > this.capacity) this.samples.shift();
  }

  percentile(p: number): number {
    if (this.samples.length < 50) return this.fallbackMs; // not enough data yet
    const sorted = [...this.samples].sort((a, b) => a - b);
    return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
  }
}

/** Each primary request earns a fraction of a token; each hedge spends one. */
export class HedgeBudget {
  private tokens: number;
  constructor(private readonly ratio = 0.05, private readonly maxTokens = 10) {
    this.tokens = maxTokens;
  }
  onRequest(): void {
    this.tokens = Math.min(this.maxTokens, this.tokens + this.ratio);
  }
  tryAcquire(): boolean {
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
}

export interface HedgeOptions {
  replicas: readonly string[];
  maxAttempts: number;
  hedgeDelayMs: number;
  budget: HedgeBudget;
  tracker: LatencyTracker;
  signal?: AbortSignal;
}

export function hedged<T>(
  attempt: (replica: string, signal: AbortSignal) => Promise<T>,
  options: HedgeOptions,
): Promise<T> {
  const { replicas, maxAttempts, hedgeDelayMs, budget, tracker, signal } = options;
  options.budget.onRequest();

  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);

    const controllers: AbortController[] = [];
    const errors: unknown[] = [];
    let launched = 0;
    let failed = 0;
    let done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = () => {
      done = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", onCallerAbort);
      for (const c of controllers) c.abort(new Error("hedge lost the race"));
    };
    const onCallerAbort = () => {
      if (done) return;
      finish();
      reject(signal!.reason);
    };
    signal?.addEventListener("abort", onCallerAbort, { once: true });

    const launch = () => {
      if (done || launched >= maxAttempts) return;
      const replica = replicas[launched % replicas.length];
      const controller = new AbortController();
      controllers.push(controller);
      launched++;
      const startedAt = performance.now();

      attempt(replica, controller.signal).then(
        (value) => {
          if (done) return;
          tracker.record(performance.now() - startedAt);
          finish();
          resolve(value);
        },
        (error: unknown) => {
          if (done) return;
          errors.push(error);
          failed++;
          if (launched < maxAttempts) {
            clearTimeout(timer); // failed fast: do not wait for the timer
            launch();
          } else if (failed === launched) {
            finish();
            reject(new AggregateError(errors, "all hedged attempts failed"));
          }
        },
      );

      clearTimeout(timer);
      if (launched < maxAttempts) {
        timer = setTimeout(() => {
          if (!done && budget.tryAcquire()) launch();
        }, hedgeDelayMs);
      }
    };

    launch();
  });
}
```

这里是这个辅助函数在一个由三个只读副本提供服务的商品目录中的使用。对冲延迟是当前的第 95 百分位，在每一次调用时重新计算，而调用者自己的截止时间通过 `signal` 得到尊重。

```typescript
interface Product { sku: string; name: string; priceCents: number; stock: number }

const catalogReplicas = [
  "https://catalog-a.internal.example.com",
  "https://catalog-b.internal.example.com",
  "https://catalog-c.internal.example.com",
] as const;

const catalogLatency = new LatencyTracker(1_000, 40);
const catalogBudget = new HedgeBudget(0.05, 20);

export async function getProduct(sku: string, signal?: AbortSignal): Promise<Product> {
  // Rotate the starting replica so primaries spread across the set.
  const offset = Math.floor(Math.random() * catalogReplicas.length);
  const replicas = catalogReplicas.map((_, i) => catalogReplicas[(i + offset) % catalogReplicas.length]);

  return hedged(
    async (baseUrl, attemptSignal) => {
      const response = await fetch(`${baseUrl}/v1/products/${encodeURIComponent(sku)}`, {
        signal: AbortSignal.any([attemptSignal, AbortSignal.timeout(1_000)]),
      });
      if (!response.ok) throw new Error(`catalog ${baseUrl} returned ${response.status}`);
      return (await response.json()) as Product;
    },
    {
      replicas,
      maxAttempts: 2,
      hedgeDelayMs: catalogLatency.percentile(95),
      budget: catalogBudget,
      tracker: catalogLatency,
      signal,
    },
  );
}

const product = await getProduct("SKU-4417", AbortSignal.timeout(300));
console.log(`${product.name}: ${product.stock} in stock`);
```

有几个细节很重要。操作是一次读取，所以运行它两次是无害的。`maxAttempts: 2` 意味着每一次调用最多一次对冲。预算以请求的 5% 进行补充，所以一次全集群的变慢会很快耗尽它，而对冲会自行停止。而每次尝试的超时加上调用者的信号意味着，没有任何一个副本能比调用者对答案的兴趣存活得更久。

## 何时使用

- 有着好几个等价副本的以读为主的服务：键值存储、搜索分片、缓存、目录和档案查找。
- 扇出到许多后端的请求，在那里最慢的调用决定了总体的延迟。
- 有着一条长而细的尾部的延迟分布：一个很快的中位数，以及由停顿、压缩或吵闹的邻居导致的偶尔的掉队者。
- 第 99 百分位延迟是一个面向用户的目标的一部分的交互式路径。
- 天然幂等的操作，或者通过一个幂等键变得可以安全重复的操作。

## 何时不使用

- 非幂等的写入、支付，或者任何会发送一封电子邮件或寄出一个箱子的东西。两个副本意味着两次副作用。
- 当只有一个副本，或者所有副本都共享着导致缓慢的那个瓶颈时（例如同一个过载的主数据库）。
- 当系统已经接近容量时。额外的副本会把它推过边缘；转而使用[减载](../减载/)或[背压](../背压/)。
- 当延迟是均匀地高、而不是长尾的时。如果每一个请求都需要 200 毫秒，在第 95 百分位进行对冲只会让工作量翻倍。
- 当服务器无法取消工作时。那样每一次对冲都要耗费一个完整的重复请求，而你的预算必须把这一点考虑进去。
- 昂贵的操作，例如大型分析查询，在那里一个副本的代价远远超过它所节省的延迟。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 以少量的、有界的额外负载大幅削减尾部延迟 | 增加了负载，如果没有预算，可能会放大一次过载 |
| 无需诊断就能绕过暂时的、局部的缓慢 | 只对幂等的操作是安全的 |
| 在客户端一侧工作，无需改变服务器 | 延迟追踪、预算和取消增加了真实的复杂性 |
| 与你为了持久性而已经拥有的复制很好地结合在一起 | 如果取消没有被遵守，失败的副本可能仍然会完成 |
| 为 p99 延迟提供了一个直接的、可调的旋钮 | 掩盖了缓慢的副本，这可能会推迟对根本原因的修复 |

核心矛盾在于延迟与负载之间。一个短的对冲延迟能挽救更多的请求，但会发送更多的副本；一个长的延迟更廉价，但挽救的更少。从第 95 百分位开始，用一个预算限制对冲，并同时度量延迟的改善和额外的请求。当多出几个百分点的流量能换来第 99 或第 99.9 百分位的大幅削减时，对冲是值得的；而当额外的副本开始抬高中位数时，就不值得了。

## 实现要点

- **在延迟时对冲，在失败时重试。** 这是不同的触发条件。一次重试在一次尝试失败之后运行；一次对冲在第一次尝试仍在进行中时运行。示例两者都做了：它在延迟之后进行对冲，并在一次尝试快速失败时立即发起下一次尝试。
- **挑选一个不同的副本。** 对同一台过载的服务器进行对冲毫无价值。进行轮换，或者要求负载均衡器排除已经尝试过的副本。
- **无偏地度量延迟。** 只记录获胜的尝试会让百分位向下偏斜。在可以的时候单独追踪第一次尝试的延迟，并为每一类请求保持单独的追踪器，因为“获取一件商品”和“搜索”有着非常不同的分布。
- **在服务器上把副本绑定在一起。** Dean 和 Barroso 的绑定请求让每一台服务器可以告诉另一台：“我已经开始处理这个了；丢掉你的那个吧。”这避免了当两个副本同时到达队列时的重复工作。
- **传播取消。** 把尝试的信号一路向下传递到数据库驱动程序，使一个被取消的对冲真正地停止。参见[截止时间传播](../截止时间传播/)。
- **不要把它与合并混淆。** [请求合并](../请求合并/)把相同的并发请求合并为一次调用；对冲则有意地重复一个请求。它们可以共存：先进行合并，然后对剩下的那一次调用进行对冲。
- **观察对冲率。** 为发送的对冲以及获胜的对冲输出一个指标。一个上升的对冲率是一个副本正在退化的早期警告。
- **用注入的延迟进行测试。** 让一个假的副本在 2% 的调用上休眠 500 毫秒，并断言第 99 百分位会急剧下降，而额外的请求率保持在预算附近。

## 已知应用

- Google 在“The Tail at Scale”中描述了诸如 BigTable 之类的系统中的对冲请求和绑定请求。
- gRPC 在它的服务配置中支持一种对冲策略，带有 `hedgingDelay`、`maxAttempts` 和限流，正如 gRPC 提案 A6 中所规定的那样。
- Envoy 代理支持请求对冲，包括在每次尝试超时时进行对冲。
- 面向 .NET 的 Polly 提供了一种对冲韧性策略，它也通过 Microsoft.Extensions.Http.Resilience 暴露出来。
- Apache Cassandra 的 `speculative_retry` 表选项会在第一个副本比一个配置好的百分位更慢时，把一次读取发送给另一个副本。

## 相关模式

- [重试](../重试/)：在一次失败之后重复；一次对冲则在任何失败之前、由延迟触发而进行重复。
- [超时](../超时/)：为每一次尝试设定边界，包括被对冲的副本。
- [截止时间传播](../截止时间传播/)：确保被取消的对冲和过期的请求在下游停止工作。
- [请求合并](../请求合并/)：相反的做法，合并重复的请求以削减负载，而不是添加一个副本以削减延迟。
- [减载](../减载/)：当对冲和重试把总负载推得太高时保护服务器。
- [幂等键](../幂等键/)：让本来不安全的操作可以容忍被发送不止一次。
- [舱壁](../舱壁/)：限制任何一个依赖可以吸收多少个并发的对冲。

## 参考文献与延伸阅读

- Jeffrey Dean 和 Luiz André Barroso，“The Tail at Scale”，*Communications of the ACM* 56(2)，2013 年。<https://doi.org/10.1145/2408776.2408794>
- gRPC，“Request Hedging”指南。<https://grpc.io/docs/guides/request-hedging/>
- gRPC 提案 A6，“gRPC Retry Design”，其中规定了对冲策略。<https://github.com/grpc/proposal/blob/master/A6-client-retries.md>
- Envoy 代理文档，“HTTP routing: Request hedging”。<https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/http/http_routing>
- Polly 文档，“Hedging resilience strategy”。<https://www.pollydocs.org/strategies/hedging.html>
- Ashish Vulimiri、Philip Brighten Godfrey、Radhika Mittal、Justine Sherry、Sylvia Ratnasamy 和 Scott Shenker，“Low Latency via Redundancy”，ACM CoNEXT，2013 年。
- Marc Brooker，“Timeouts, retries, and backoff with jitter”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
