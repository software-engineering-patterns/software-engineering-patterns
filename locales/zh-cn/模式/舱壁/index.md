---
title: 舱壁
slug: 舱壁
category: resilience
kind: pattern
summary: 把资源拆分为相互隔离的池，使系统一个部分中的一次失败或过载无法消耗其他每一个部分所需的资源。
aliases:
  - 资源隔离
  - 隔间化
  - Resource isolation
  - Compartmentalization
tags:
  - fault-tolerance
  - isolation
  - concurrency
  - distributed-systems
related:
  - 断路器
  - 超时
  - 混洗分片
  - 基于单元的架构
  - 减载
  - 线程池
  - 节流
  - 回退
---
# 舱壁

## 概要

舱壁把一个共享的资源（线程、连接、并发槽位、整个服务实例）划分为相互独立的隔间，每一个隔间都保留给一个依赖、工作负载或租户。当一个隔间被淹没时，其他隔间会继续工作。这个名字来自船舶，船体被水密的隔墙分隔开来，使一处单一的破口不会让船沉没。

## 别名

资源隔离（Resource isolation）、隔间化（compartmentalization）。在基础设施层面，相关的思想被称为“单元”（cells）和“混洗分片”（shuffle sharding）。

## 意图

通过给一个正在失败的依赖或一个行为不端的工作负载一份固定的、有限的资源份额，来遏制它的爆炸半径，使系统的其余部分保留它所需要的容量。

## 问题

你的结账服务处理三种外发调用：通过一个支付提供商对卡进行扣款、在库存服务中预留库存，以及从一个推荐服务获取“你可能还喜欢”的建议。这三者都使用一个共享的 HTTP 客户端，它有一个 100 个连接的池，而服务运行在一个单一的事件循环上，内存有限。

一天傍晚，推荐服务变慢了：通常只需要 40 毫秒的响应现在需要 4 秒。推荐出现在每一个结账页面上，所以在几秒钟之内，几乎所有 100 个连接都被正在等待它们 4 秒钟答案的推荐调用所持有。支付和库存调用在它们后面排队等待一个空闲的连接。结账延迟攀升到超过店面的超时，客户无法付款。一个装饰性的功能拖垮了收入。

超时有帮助，但它们并不能解决这个问题。即使有一个 1 秒的超时，在每秒 200 个推荐请求的情况下，仅推荐调用就需要大约 200 个并发连接（[利特尔法则](https://en.wikipedia.org/wiki/Little%27s_law)：并发数等于到达速率乘以在系统中的时间）。共享的池就是那个单一的点，一个缓慢的依赖通过它让其他所有依赖陷入饥饿。

## 背景与制约因素

- **资源是有限的，并且默认是共享的。** 线程池、连接池、文件描述符、内存和 CPU 通常是一个大池子。
- **依赖的重要性并不相同。** 失去推荐是一个麻烦；失去支付是一次事故。
- **缓慢会通过共享的池扩散。** 一个缓慢的依赖会更长时间地持有资源，所以它会占据任何共享池中一个不断增长的份额。
- **分区会浪费容量。** 当一个相邻的隔间满了的时候，被保留的槽位却闲置着。
- **确定大小是困难的。** 太小了，一个隔间会在正常的高峰期间拒绝健康的流量；太大了，它就不再隔离任何东西了。
- **租户也并不相同。** 在一个多租户系统中，一个吵闹的客户可能会让其余的客户陷入饥饿。

## 解决方案

给每一个依赖、工作负载类别或租户它自己的有限资源池，并拒绝或排队超出那个池的工作，而不是让它从其他池中借用。

舱壁存在于好几个层面：

- **进程内的并发限制**：每个依赖一个[信号量](https://en.wikipedia.org/wiki/Semaphore_(programming))，它限制同时可以有多少次调用在进行中。廉价，适用于诸如 Node.js 之类的事件循环运行时。
- **独立的线程池或连接池**：每一个依赖都有它自己的池，所以一个被阻塞的池无法从另一个池中拿走线程。在 Java 虚拟机（JVM）上很常见。
- **独立的服务实例或集群**：把关键的流量（结账）和非关键的流量（报表）路由到不同的部署上。
- **单元和分片**：按客户对整个技术栈进行分区，使一次中断或一个毒请求只影响一个分区。

参与者有：

- **隔间**：一个有限的资源池，带有一个最大并发数和一个可选的有限等待队列。
- **准入检查**：决定一次调用是获得一个槽位、等待一个槽位，还是被拒绝。
- **被保护的操作**：在隔间之内运行的调用，理想情况下带有一个[超时](../超时/)。
- **拒绝处理器**：当隔间满了时调用者所做的事情，常常是一个[回退](../回退/)。

## 结构

```mermaid
flowchart LR
    R[Incoming checkout requests] --> P[Payments bulkhead<br/>max 40, queue 20]
    R --> I[Inventory bulkhead<br/>max 30, queue 10]
    R --> S[Recommendations bulkhead<br/>max 10, queue 0]
    P --> PP[Payment provider]
    I --> IS[Inventory service]
    S --> RS[Recommendation service]
    S -. full .-> F[Fallback: no suggestions]
```

每一个外发依赖都位于它自己的隔间之后。当推荐服务变慢时，它的 10 个槽位被填满，而更多的推荐调用会立即被拒绝，并得到一个回退。支付和库存的隔间不受影响，所以结账会继续全速工作。

## 示例

这个舱壁是一个带有一个有限等待队列和一个最大等待时间的计数信号量。它从不让一个隔间拿走超过它的份额，并在队列满了时立即拒绝。

```typescript
export class BulkheadRejectedError extends Error {
  constructor(public readonly compartment: string, public readonly reason: "queue-full" | "wait-timeout") {
    super(`Bulkhead "${compartment}" rejected the call: ${reason}`);
    this.name = "BulkheadRejectedError";
  }
}

export interface BulkheadOptions {
  name: string;
  maxConcurrent: number;
  maxQueued: number;
  maxWaitMs: number;
}

interface Waiter {
  resolve: () => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class Bulkhead {
  private active = 0;
  private readonly queue: Waiter[] = [];

  constructor(private readonly options: BulkheadOptions) {}

  get stats() {
    return { name: this.options.name, active: this.active, queued: this.queue.length };
  }

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    await this.acquire();
    try {
      return await operation();
    } finally {
      this.release();
    }
  }

  private acquire(): Promise<void> {
    if (this.active < this.options.maxConcurrent) {
      this.active++;
      return Promise.resolve();
    }
    if (this.queue.length >= this.options.maxQueued) {
      return Promise.reject(new BulkheadRejectedError(this.options.name, "queue-full"));
    }
    return new Promise<void>((resolve, reject) => {
      const waiter: Waiter = {
        resolve,
        reject,
        timer: setTimeout(() => {
          const index = this.queue.indexOf(waiter);
          if (index >= 0) this.queue.splice(index, 1);
          reject(new BulkheadRejectedError(this.options.name, "wait-timeout"));
        }, this.options.maxWaitMs),
      };
      this.queue.push(waiter);
    });
  }

  private release(): void {
    const next = this.queue.shift();
    if (next) {
      clearTimeout(next.timer);
      next.resolve(); // hand the slot straight to the next waiter; active stays the same
    } else {
      this.active--;
    }
  }
}
```

结账服务给每一个依赖它自己的隔间。支付得到最多的空间，并被允许短暂地等待；推荐得到一个没有队列的小隔间，因为缺失一个建议好过一个缓慢的页面。

```typescript
interface CartLine { sku: string; quantity: number; priceCents: number }
interface Cart { id: string; customerId: string; lines: CartLine[] }

declare const paymentsClient: { charge(cartId: string, amountCents: number, signal: AbortSignal): Promise<string> };
declare const inventoryClient: { reserve(lines: CartLine[], signal: AbortSignal): Promise<void> };
declare const recommendationsClient: { forCart(cart: Cart, signal: AbortSignal): Promise<string[]> };

const bulkheads = {
  payments: new Bulkhead({ name: "payments", maxConcurrent: 40, maxQueued: 20, maxWaitMs: 250 }),
  inventory: new Bulkhead({ name: "inventory", maxConcurrent: 30, maxQueued: 10, maxWaitMs: 250 }),
  recommendations: new Bulkhead({ name: "recommendations", maxConcurrent: 10, maxQueued: 0, maxWaitMs: 0 }),
};

async function suggestionsFor(cart: Cart): Promise<string[]> {
  try {
    return await bulkheads.recommendations.execute(() =>
      recommendationsClient.forCart(cart, AbortSignal.timeout(300)),
    );
  } catch {
    return []; // non-critical: degrade silently
  }
}

export async function checkout(cart: Cart): Promise<{ chargeId: string; suggestions: string[] }> {
  const total = cart.lines.reduce((sum, line) => sum + line.quantity * line.priceCents, 0);

  const suggestionsPromise = suggestionsFor(cart);

  await bulkheads.inventory.execute(() => inventoryClient.reserve(cart.lines, AbortSignal.timeout(800)));
  const chargeId = await bulkheads.payments.execute(() =>
    paymentsClient.charge(cart.id, total, AbortSignal.timeout(2_000)),
  );

  return { chargeId, suggestions: await suggestionsPromise };
}
```

现在当推荐变慢到 4 秒时，最多只有 10 个结账在等待它们，每一个最多等待 300 毫秒，而超出这个范围的一切都会立即得到一个空列表。支付隔间仍然拥有它全部的 40 个槽位。

每一个隔间的限制都应当有真实的容量作为支撑：例如，面向支付的外发 HTTP 代理应当允许至少 40 个到那个主机的套接字，否则舱壁所准入的调用随后会在一个隐藏的共享队列上等待。

## 何时使用

- 一个服务通过共享的池调用好几个重要性不同的依赖。
- 已知一个依赖缓慢或不可靠，而你想为它可能造成的损害设定上限。
- 多租户系统，在那里一个租户的突发或病态查询不应当让其他租户陷入饥饿。
- 在同一套基础设施上混合对延迟敏感的流量（用户请求）和繁重的流量（批量导出、报表）。
- 阻塞式 I/O 模型，在那里线程是稀缺的资源，而一次挂起的调用会持有一个线程。

## 何时不使用

- 一个只有一个依赖和一个工作负载的服务；没有什么需要与其他东西隔离开来。
- 当总容量如此紧张，以至于分区会让每一个隔间都太小、无法应对正常的高峰时。先增加容量。
- 作为超时的替代品。一个没有超时的舱壁最终会被挂起的调用填满，并一直保持满的状态。
- 当真正的目标是随着时间限制一个客户端的请求速率时。那是[限流](../限流/)；一个舱壁限制的是并发数，而不是速率。
- 用于你无法观察的细粒度隔离。十个没有指标的隔间就是十个流量在无人知晓的情况下被拒绝的地方。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 把失败遏制在一个隔间之内 | 当邻居饱和时，被保留的容量却闲置着 |
| 保护关键路径免受非关键路径的影响 | 每一个隔间都需要确定大小、监控和重新审视 |
| 让每一个依赖的资源使用变得显式和可度量 | 如果大小设定得太紧，在正常高峰下也会出现拒绝 |
| 在每一种规模上都适用，从信号量到单元 | 独立的池或集群要耗费内存和金钱 |
| 自然地与回退结合起来，实现优雅降级 | 增加了另一层可能掩盖延迟的排队 |

核心矛盾在于隔离与利用率之间。一个单一的共享池能高效地利用每一份资源，直到一个依赖把它全部吃掉为止。严格的隔间保证了每一个部分都有一份份额，代价是当它的拥有者空闲时容量被闲置。大多数系统会落在中间：为有风险的或非关键的依赖设置紧凑的隔间，为关键路径设置宽裕的隔间，并根据度量出的峰值并发数（峰值速率乘以典型延迟）加上余量来确定大小。

## 实现要点

- **根据利特尔法则确定大小。** 峰值每秒请求数乘以第 99 百分位的延迟，再加上余量，就得到了一个起始的并发限制。当流量或延迟发生变化时重新审视它。
- **让队列保持很短或者为空。** 一个长的等待队列会把拒绝变成延迟。对于非关键的调用，立即拒绝。
- **信号量与线程池。** 信号量舱壁很廉价，并且适用于单线程的运行时，但无法中断一个卡在阻塞代码中的调用。线程池舱壁（如 Hystrix 以及 Resilience4j 的 `ThreadPoolBulkhead` 中那样）可以放弃一个被阻塞的线程，代价是上下文切换。
- **与真实的资源对齐。** 一个建立在只有 10 个套接字的 HTTP 代理之上的 40 的进程内舱壁，实际上是一个 10 的舱壁。两者都要配置。
- **暴露指标。** 为每一个隔间发布活跃、排队和被拒绝的计数，并对持续的拒绝发出告警。
- **也在基础设施层面进行隔离。** 为关键和批处理工作负载使用独立的部署、每个租户一个单元，以及[混洗分片](../混洗分片/)，把同样的思想应用于整台服务器。
- **自适应的限制。** 有些系统根据观察到的延迟自动调整并发限制（例如，使用受 TCP 拥塞控制启发的算法），这减少了手动确定大小的工作。

## 已知应用

- Netflix Hystrix 把每一个依赖隔离在它自己的线程池或信号量中，而它的文档详细地解释了舱壁的道理。
- Resilience4j 提供了 `SemaphoreBulkhead` 和 `ThreadPoolBulkhead`。
- Polly 为 .NET 提供了一个并发限制器策略。
- Kubernetes 的资源请求和限制，以及独立的节点池，充当了工作负载之间的基础设施舱壁。
- Amazon Web Services 发布了关于基于单元的架构和混洗分片的指南，作为它自己的服务的隔离技术。

## 相关模式

- [断路器](../断路器/)：随着时间停止对一个正在失败的依赖的调用；舱壁则在任何瞬间限制并发的使用。
- [超时](../超时/)：限制每一次调用持有一个槽位的时长，使隔间得以排空。
- [混洗分片](../混洗分片/)：把租户分配到相互重叠的工作者子集上，以进一步缩小爆炸半径。
- [基于单元的架构](../基于单元的架构/)：在整个独立技术栈层面上的舱壁。
- [线程池](../线程池/)：线程池舱壁背后的机制。
- [减载](../减载/)：为整个服务拒绝多余的工作；舱壁则按隔间进行拒绝。
- [节流](../节流/)：随着时间调节消耗，而不是对它进行分区。
- [回退](../回退/)：当一个隔间满了时通常的响应。

## 参考文献与延伸阅读

- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Microsoft，“Bulkhead pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/bulkhead>
- Microsoft，“Noisy Neighbor antipattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/antipatterns/noisy-neighbor/noisy-neighbor>
- Netflix，Hystrix wiki，“How it Works”。<https://github.com/Netflix/Hystrix/wiki/How-it-Works>
- Resilience4j 文档，“Bulkhead”。<https://resilience4j.readme.io/docs/bulkhead>
- Amazon Builders' Library，“Workload isolation using shuffle-sharding”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding/>
- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 22 章“Addressing Cascading Failures”。<https://sre.google/sre-book/addressing-cascading-failures/>
- Wikipedia，“Bulkhead (partition)”。<https://en.wikipedia.org/wiki/Bulkhead_(partition)>
