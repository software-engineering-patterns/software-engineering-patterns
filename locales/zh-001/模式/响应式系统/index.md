---
title: 响应式系统
slug: 响应式系统
category: architecture
kind: pattern
summary: 用通过异步消息进行通信的组件来构建系统，通过具备弹性、伸缩性和消息驱动，使整个系统在负载和失败之下保持响应。
aliases:
  - 响应式架构
  - 响应式宣言
  - Reactive architecture
  - Reactive Manifesto
tags:
  - distributed-systems
  - resilience
  - scalability
  - messaging
related:
  - actor-模型
  - 背压
  - 监督树
  - 任其崩溃
  - 舱壁
  - 断路器
  - 事件驱动架构
  - 基于队列的负载均衡
---
# 响应式系统

## 概要

响应式系统是这样一种架构：它的组件只通过异步消息进行交谈，遏制它们自己的失败，并随着负载的变化增加或移除容量，使系统作为一个整体能够持续及时地回应用户。《响应式宣言》列出了四项特性：即时响应、回弹性、伸缩性和消息驱动。消息传递是手段，伸缩性和回弹性是形式，而即时响应是用户所看到的价值。

## 别名

响应式架构（Reactive architecture）。这种风格常常以它的奠基文件《响应式宣言》（Reactive Manifesto）来指称。

## 意图

通过把每一个组件都设计为隔离的、异步的、受监督的，并且能够对它的调用者进行反推，来让一个系统保持即时响应，也就是说在一个有界的时间之内作出回答，即使它的某些部分失败了，以及负载急剧上升或下降时也是如此。

## 问题

一个支付平台为网上商店授权银行卡交易。它是用通常的同步风格构建的：每一个传入的 HTTP 请求占用一个线程，调用欺诈服务，调用卡组织网关，写入数据库，然后返回。在正常负载下，它在 150 毫秒之内作出回答。

在一次大促的第一个晚上，流量增加了两倍。被每一个商户共享的卡组织网关，从每次调用 80 毫秒变慢到了两秒。现在每一个请求线程都要等待两秒，线程池被占满，请求在它前面排起队来，而队列在无限地增长。延迟攀升到超过了商店的 10 秒超时，于是商店进行重试，这又增加了更多的负载。原本好好的欺诈服务也开始超时，因为它的调用者全都被卡住了。自动扩缩容增加了实例，但每一个新实例也会阻塞在同一个缓慢的网关上，并加入到这堆积压之中。一个工作进程因为那个无界的队列而遭遇了内存溢出错误，带走了 4,000 个正在处理中的请求。

这里没有任何离奇的缺陷。这个系统是被设计为在一切都快速而健康时工作的，而它同步的、紧密耦合的、无界的结构，把一个缓慢的依赖变成了一次波及整个平台的停机。

## 背景与制约因素

- **用户以即时响应来评判。** 一个缓慢的回答常常比一个快速的、诚实的“请稍后再试”更糟糕。
- **失败是正常的。** 网络会分区，依赖会变慢，进程会崩溃。一个假定情况并非如此的设计会失败得很惨。
- **负载是不均匀的。** 促销、批处理作业和病毒式传播的时刻，会产生数倍于平均值的峰值。
- **阻塞会占用资源。** 在等待期间被持有的线程、连接和内存，无法为任何其他人服务。
- **无界的队列会掩盖过载**，直到内存耗尽，然后一下子全部失败。
- **异步比直线式的调用更难编程和调试**，而消息的顺序、投递和追踪都需要经过深思熟虑的设计。

## 解决方案

由 Jonas Bonér、Dave Farley、Roland Kuhn 和 Martin Thompson 于 2014 年发布的《响应式宣言》，描述了四项相互加强的特性：

- **即时响应。** 只要有可能，系统就会及时地作出响应，并具有一致的延迟上限。这是目标。
- **回弹性。** 系统在面对失败时保持即时响应。失败被遏制在组件之内，彼此隔离，并由监督者、而不是由调用者来恢复。
- **伸缩性。** 系统通过增加和移除资源，在变化的负载之下保持即时响应，这要求组件没有中央瓶颈，并且可以被复制。
- **消息驱动。** 组件通过异步的[消息传递](https://en.wikipedia.org/wiki/Message_passing)进行交互。这带来了松耦合、位置透明性、隔离，以及通过观察和限制消息队列来施加[背压](../背压/)的能力。

在实践中，参与者有：

- **组件**（常常是 Actor 或服务），它们拥有自己的状态，并从一个有界的邮箱中一次处理一条消息，就像在 [Actor 模型](../actor-模型/)中那样。
- **有界的邮箱或队列**，它们让过载变得可见，并让一个组件可以拒绝传入的工作或放慢它的速度。
- **监督者**，它们监视组件，并在组件失败时把它们重启到一个已知良好的状态，遵循[任其崩溃](../任其崩溃/)的理念，并被组织成一棵[监督树](../监督树/)。
- **超时和快速失败的响应**，使每一个请求要么及时完成，要么得到一个明确的答复。
- **有伸缩性的池**，由被复制的工作者构成，它们随着队列深度增长和收缩。

不要把响应式系统与[响应式编程](https://en.wikipedia.org/wiki/Reactive_programming)混为一谈。响应式编程是一种使用异步数据流编写代码的风格，就像在 RxJS 或 Project Reactor 中那样。它是在一个组件*内部*很有用的工具，但一个用可观察对象（observable）编写的单个服务，如果它有着无界的缓冲区，没有监督，并且有一个所有东西都阻塞在其上的共享数据库，那么它就不是一个响应式系统。响应式系统也比[事件驱动架构](../事件驱动架构/)更加具体：事件是消息的一种，但响应式设计增加了关于有界资源、失败遏制和伸缩性的明确要求。

## 结构

```mermaid
flowchart LR
    Client -->|request| Edge[Edge: timeout, admission]
    Edge -->|message| MB[[Bounded mailbox]]
    MB --> W1[Worker 1]
    MB --> W2[Worker 2]
    MB -.->|scale out on depth| W3[Worker n]
    SUP[Supervisor] -. restarts .-> W1
    SUP -. restarts .-> W2
    W1 --> GW[Card gateway, behind circuit breaker]
    W2 --> GW
    Edge -->|full: reject fast| Client
```

边缘把每一个请求都变成一条带有截止时间的消息，并把它提供给一个有界的邮箱。如果邮箱满了，边缘会立即以一个明确的“繁忙”响应进行拒绝，这就是到达客户端的背压。工作者取出消息，处理它们，并异步地作出答复。当邮箱变深时，池会增加工作者，直到一个上限；当它被排空时，多余的工作者就会退役。一个监督者会替换任何一个崩溃的工作者，使一条糟糕的消息或一个损坏的连接不会毒害其余的部分。对那个缓慢依赖的调用位于一个[断路器](../断路器/)之后，所以一个出故障的网关会产生快速的、明确的失败，而不是堆积起来的等待。

## 示例

这个组件在一个进程中把四项特性结合在了一起：一个用于背压的有界邮箱，用于即时响应的每条消息的截止时间，一个有伸缩性的工作者池，以及在崩溃后会被替换的受监督的工作者。在一个生产系统中，每一个部件通常会来自一个诸如 Akka 或 Erlang/OTP 之类的运行时，或者来自诸如消息代理和自动扩缩容器之类的基础设施；代码的形态保持不变。

```typescript
export class OverloadedError extends Error {}
export class DeadlineExceededError extends Error {}
export class EscalatedError extends Error {}

interface Envelope<T, R> {
  message: T;
  deadline: number;
  resolve: (result: R) => void;
  reject: (error: Error) => void;
}

interface Worker<T, R> {
  handle(message: T): Promise<R>;
}

interface ComponentOptions<T, R> {
  name: string;
  mailboxCapacity: number;
  minWorkers: number;
  maxWorkers: number;
  maxRestartsPerMinute: number;
  createWorker: () => Worker<T, R>; // a fresh worker has clean state
  onEscalate: (name: string, error: Error) => void;
}

export class ReactiveComponent<T, R> {
  private readonly mailbox: Envelope<T, R>[] = [];
  private readonly idle: Array<() => void> = [];
  private liveWorkers = 0;
  private restarts: number[] = [];
  private escalated = false;

  constructor(private readonly options: ComponentOptions<T, R>) {
    for (let i = 0; i < options.minWorkers; i++) this.spawn();
  }

  ask(message: T, timeoutMs: number): Promise<R> {
    if (this.escalated) return Promise.reject(new EscalatedError(`${this.options.name} is down`));
    if (this.mailbox.length >= this.options.mailboxCapacity) {
      return Promise.reject(new OverloadedError(`${this.options.name} is busy`)); // backpressure
    }
    return new Promise<R>((resolve, reject) => {
      const timer = setTimeout(() => reject(new DeadlineExceededError(`${this.options.name} timed out`)), timeoutMs);
      this.mailbox.push({
        message,
        deadline: Date.now() + timeoutMs,
        resolve: (r) => { clearTimeout(timer); resolve(r); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      });
      if (this.mailbox.length > this.liveWorkers && this.liveWorkers < this.options.maxWorkers) this.spawn();
      this.idle.shift()?.();
    });
  }

  private spawn(): void {
    this.liveWorkers++;
    void this.run(this.options.createWorker());
  }

  private async run(initialWorker: Worker<T, R>): Promise<void> {
    let worker = initialWorker;
    for (;;) {
      const envelope = this.mailbox.shift();
      if (!envelope) {
        if (this.liveWorkers > this.options.minWorkers) { this.liveWorkers--; return; } // scale in
        await new Promise<void>((wake) => this.idle.push(wake));
        continue;
      }
      if (Date.now() > envelope.deadline) continue; // the caller has given up; skip the work
      try {
        envelope.resolve(await worker.handle(envelope.message));
      } catch (error) {
        const failure = error instanceof Error ? error : new Error(String(error));
        envelope.reject(failure);
        if (!this.recordRestart()) { this.escalate(failure); return; }
        worker = this.options.createWorker(); // let it crash: replace, do not repair
      }
    }
  }

  private recordRestart(): boolean {
    const now = Date.now();
    this.restarts = this.restarts.filter((t) => now - t < 60_000);
    this.restarts.push(now);
    return this.restarts.length <= this.options.maxRestartsPerMinute;
  }

  private escalate(error: Error): void {
    this.escalated = true;
    for (const envelope of this.mailbox.splice(0)) envelope.reject(new EscalatedError(error.message));
    this.options.onEscalate(this.options.name, error);
  }
}
```

下面是它在保护银行卡授权。HTTP 层把组件明确的失败转换为快速的、诚实的响应，所以商店会在几毫秒之内收到一个带有 `Retry-After` 的 `503`，而不是被挂起。

```typescript
interface AuthorizationRequest { merchantId: string; paymentId: string; amountCents: number; cardToken: string }
interface AuthorizationResult { paymentId: string; approved: boolean; authCode?: string }

declare function connectToCardGateway(): {
  authorize(req: AuthorizationRequest): Promise<AuthorizationResult>;
};
declare function alertOnCall(message: string): void;

const authorizer = new ReactiveComponent<AuthorizationRequest, AuthorizationResult>({
  name: "card-authorizer",
  mailboxCapacity: 500,
  minWorkers: 4,
  maxWorkers: 32,
  maxRestartsPerMinute: 20,
  createWorker: () => {
    const gateway = connectToCardGateway(); // each worker owns its connection
    return { handle: (req) => gateway.authorize(req) };
  },
  onEscalate: (name, error) => alertOnCall(`${name} escalated: ${error.message}`),
});

async function handleAuthorize(req: AuthorizationRequest): Promise<{ status: number; body: unknown; headers?: Record<string, string> }> {
  try {
    return { status: 200, body: await authorizer.ask(req, 3_000) };
  } catch (error) {
    if (error instanceof OverloadedError) return { status: 503, body: { error: "busy" }, headers: { "retry-after": "1" } };
    if (error instanceof DeadlineExceededError) return { status: 504, body: { error: "timeout", paymentId: req.paymentId } };
    if (error instanceof EscalatedError) return { status: 503, body: { error: "unavailable" }, headers: { "retry-after": "30" } };
    return { status: 502, body: { error: "gateway error" } };
  }
}
```

把这与问题中的场景进行比较。邮箱是有界的，所以过载产生的是快速的拒绝，而不是内存耗尽。每一个请求都有一个截止时间，而为那些已经放弃的调用者所做的工作会被跳过。在负载之下，池会朝着 32 个工作者增长，然后再收缩回 4 个。一个连接断开了的工作者会被替换，而不是被修复，而如果替换品一再失败，组件就会停止接受工作，并上报给人类，而不是陷入颠簸。在整个机群的层面上，同样的思想表现为由代理支撑的队列、消费者的自动扩缩容，以及重启失败容器的编排器。

## 何时使用

- 必须在不可预测的峰值之下保持即时响应的服务，例如支付、票务、消息传递、游戏和物联网数据接入。
- 有着许多缓慢或不可靠依赖的系统，在那里阻塞在它们之上会耗尽线程和连接。
- 每个请求一个线程的代价过于高昂的高并发工作负载。
- 需要在许多台机器上横向扩展、而请求路径中又没有中央协调者的平台。
- 自我修复（受监督的重启、自动故障转移）比人工干预更便宜的长期运行系统。

## 何时不使用

- 小型的、低流量的内部工具，在那里一个简单的同步设计更容易构建、阅读和调试。
- 确实需要在一个事务中跨越许多组件的强的、即时的一致性的工作流。
- 没有用于异步系统的工具的团队：分布式追踪、关联 ID 和队列监控。没有它们，失败就会变成谜团。
- 作为在一个服务中采用一个响应式编程库的标签。这个库并不会给你有界的资源、监督或伸缩性。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在负载和部分失败之下有可预测的延迟 | 异步代码和消息流更难跟踪和调试 |
| 失败被遏制，并由监督者修复 | 更多的活动部件：邮箱、监督者、代理、自动扩缩容器 |
| 背压让过载变得明确并且可以挺过去 | 调用者必须把拒绝和超时当作正常的结果来处理 |
| 通过增加副本来横向扩展，没有共享的瓶颈 | 组件之间的最终一致性是常态 |
| 松耦合允许独立部署和位置透明性 | 顺序、重复投递和幂等性需要经过深思熟虑的设计 |

核心矛盾在于压力下可预测的行为与正常条件下的简单性之间。一个同步的设计在平静的日子里更轻松，而在繁忙的日子里会失败得很惨；一个响应式的设计要求你在各处都把过载、失败和延迟当作普通的输入，这在每一个特性上都需要付出努力。在负载峰值和依赖失败真实而频繁的地方，这项投资是有回报的，而努力首先应当投入到基础的东西上：有界的队列、超时和明确的拒绝。

## 实现要点

- **为一切设定界限。** 邮箱、队列、连接池和重试预算都需要上限。一个无界的缓冲区只会推迟失败，并让它变得更糟。
- **给每一条消息一个截止时间**，并把它向下游传播，使组件停止处理那些没有人在等待的请求。
- **偏爱明确的拒绝，而不是悄无声息的缓慢。** 一个带有 `Retry-After` 的快速 `503` 让客户端可以退避；参见[减载](../减载/)。
- **进行监督，而不是捕获一切。** 让一个组件失败，并让它的监督者在一个重启预算之内把它重启到一个干净的状态。当预算用完时就进行上报。
- **用[舱壁](../舱壁/)隔离资源**，使一个缓慢的依赖无法耗尽所有的工作者。
- **在工作可以异步进行的地方用队列来平滑峰值**，就像[基于队列的负载均衡](../基于队列的负载均衡/)中那样。
- **跨越消息进行追踪。** 在每一条消息中携带关联 ID，并使用分布式追踪，否则调试就会变成猜测。
- **在失败之下进行测试。** 在测试和预发布环境中注入延迟和崩溃，并观察延迟上限是否得以保持。

## 已知应用

- Erlang/OTP，用于电信交换机和消息传递系统，体现了监督、隔离的进程和消息传递。
- Akka（Scala 和 Java）提供了 Actor、监督、集群，以及实现了针对背压的 Reactive Streams 规范的 Akka Streams。
- Reactive Streams 规范为 JVM 标准化了带有非阻塞背压的异步流处理，并以 `java.util.concurrent.Flow` 的形式被纳入了 Java 9。
- Project Reactor 和 Spring WebFlux，以及 Vert.x，为在 JVM 上构建响应式服务提供了非阻塞的运行时。

## 相关模式

- [Actor 模型](../actor-模型/)：许多响应式运行时背后的计算模型，带有隔离的状态和邮箱。
- [背压](../背压/)：消费者如何示意生产者放慢速度；对于消息驱动的系统至关重要。
- [监督树](../监督树/)：构建回弹性的层次化监督。
- [任其崩溃](../任其崩溃/)：重启到一个干净的状态、而不是进行防御性修复的理念。
- [舱壁](../舱壁/)：隔离资源，使失败保持在遏制范围之内。
- [断路器](../断路器/)：把一个出故障的依赖变成快速的、明确的失败。
- [事件驱动架构](../事件驱动架构/)：一种建立在事件之上的更广泛的风格；响应式系统增加了有界的资源、监督和伸缩性。
- [基于队列的负载均衡](../基于队列的负载均衡/)：用生产者与消费者之间的一个队列来吸收峰值。

## 参考文献与延伸阅读

- Jonas Bonér、Dave Farley、Roland Kuhn 和 Martin Thompson，“The Reactive Manifesto”，2.0 版，2014 年。<https://www.reactivemanifesto.org/>
- Roland Kuhn 与 Brian Hanafee 和 Jamie Allen，*Reactive Design Patterns*，Manning，2017 年。<https://www.manning.com/books/reactive-design-patterns>
- Reactive Streams 规范。<https://www.reactive-streams.org/>
- Joe Armstrong，“Making reliable distributed systems in the presence of software errors”，博士论文，斯德哥尔摩皇家理工学院（KTH），2003 年。Erlang 中“任其崩溃”方法的起源。
- Akka 文档。<https://akka.io/>
- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年。响应式系统所依赖的稳定性模式。
- Wikipedia，“Reactive programming”，关于其截然不同的编程风格含义。<https://en.wikipedia.org/wiki/Reactive_programming>
