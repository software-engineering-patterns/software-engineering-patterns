---
title: 智能代理
slug: 智能代理
category: enterprise-integration
kind: pattern
summary: 拦截发往一个请求-应答服务的请求消息，把请求者的返回地址换成你自己的，并把每一条回复转发回它原本要去的地方，使你可以观察或调整这次交换。
aliases:
  - Smart Proxy
tags:
  - messaging
  - system-management
  - request-reply
  - observability
related:
  - 请求-应答
  - 返回地址
  - 关联标识符
  - 窃听器
  - 绕行
  - 代理模式
  - 消息存储
  - 控制总线
---
# 智能代理

## 概要

智能代理位于一个消息服务之前，这个服务会在请求者指定的任何通道上应答请求。智能代理记录每一个请求的[返回地址](../返回地址/)，把它替换为一个由代理拥有的回复通道，并在回复回来时把它转发到原来的地址。因为代理能看到每一次交换的两半，所以它可以测量响应时间、对失败进行计数、记录请求与回复的配对，或者扩充回复，而这一切都无需修改请求者或服务。

## 别名

Smart Proxy。

## 意图

为一个把回复发送到由请求者提供的返回地址的服务，追踪、测量或修改请求-应答流量，而一个固定输出通道上的简单窃听器无法看到这些流量。

## 问题

假设一家物流公司在它的消息代理上运行着一个运费服务。仓库、网上商店和呼叫中心应用都向 `rates.requests` 队列发送 `RateRequest` 消息。按照[请求-应答](../请求-应答/)模式，每一个请求者都包含一个指定它自己私有队列的 reply-to 消息头，而运费服务把每一个答复发布到那里。

运维团队有一项服务水平协议需要关注：95% 的报价要在 500 毫秒之内给出。为了检查它，他们需要每一个请求与它的回复之间的时间。请求队列上的一个[窃听器](../窃听器/)可以看到请求。但他们要在哪里窃听回复呢？并没有一个单一的回复通道。每一个请求者都有它自己的回复通道，其中有些是只在一个连接的生命期内存在的临时队列，而新的请求者会在没有人告诉运维团队的情况下出现。窃听所有这些通道是不可能的，而修改运费服务让它同时发布时间数据，则意味着为了一个纯粹的运维关注点去触碰一个由另一个团队拥有的服务。

同样的结构还阻碍了其他有用的事情：为了调试而记录完整的请求-回复配对，在一个昂贵的服务前面加上一个缓存，或者给每一条回复盖上一个版本消息头。每一项都需要一个能同时看到请求和与之匹配的回复的组件。

## 背景与制约因素

- **回复是分散的。** [返回地址](../返回地址/)模式让每一个请求者选择它自己的回复通道，这对请求者有利，而对任何想要一个集中视图的人不利。
- **服务及其客户端不应当改变。** 插桩是一项运维需求；它不应当要求每一方都修改代码。
- **需要进行关联。** 为了把一条回复与它的请求配对，你需要一个贯穿服务的稳定的[关联标识符](../关联标识符/)。
- **代理增加了一个跳转。** 每一个请求和回复现在都要多经过一个组件，这会消耗延迟，并增加一个故障点。
- **状态必须存放在某个地方。** 在请求与回复之间，代理必须记住原来的返回地址。这份记忆可能会丢失，可能会无限增长，并且会让扩展变得复杂。

## 解决方案

在请求者与服务之间插入一个智能代理。请求者继续向同一个逻辑请求通道发送，但由代理来消费它。对于每一个请求，代理：

1. 以消息的关联标识符为键，存储原来的返回地址（以及它需要的任何数据，例如一个时间戳）。
2. 把返回地址替换为代理自己的回复通道。
3. 把请求转发到服务真正的输入通道。

服务像往常一样回复到消息中的地址，而那现在是代理的回复通道。对于每一条回复，代理按关联标识符查找存储的条目，完成它的工作（记录延迟、记录配对、转换回复），并把回复转发到原来的返回地址。

参与者有：

- **请求者。** 保持不变。它们发送带有一个返回地址的请求，并在那里等待回复。
- **智能代理。** 拥有请求的入站一侧、一个私有的回复通道，以及一张待定交换的表。
- **服务。** 保持不变。它遵从它收到的任何返回地址，并把关联标识符复制到回复上。
- **待定交换表。** 把关联标识符映射到原来的返回地址和元数据，带有一个时间限制。
- **测量汇聚点。** 代理报告的任何地方：指标、一个[消息存储](../消息存储/)，或者[控制总线](../控制总线/)。

不要把它与四人组的面向对象的[代理模式](../代理模式/)混为一谈。两者都代替某个东西并转发调用，而四人组代理模式的“智能引用”变体本着同样的精神增加了簿记工作。区别在于，一个智能代理处理的是异步的消息，并且必须解决把回复返回到一个被它改写了的目的地的问题。一个[大使模式](../大使模式/)是一个用于出站网络调用的、部署层面的进程外代理；它为同步协议扮演着类似的角色，在那里回复是在同一个连接上返回的，并不存在地址问题。

## 结构

```mermaid
sequenceDiagram
    participant W as Warehouse (requestor)
    participant P as Smart proxy
    participant S as Rate service
    W->>P: RateRequest (reply-to: warehouse.replies, corr: 81)
    Note over P: store 81 -> warehouse.replies, t0
    P->>S: RateRequest (reply-to: proxy.replies, corr: 81)
    S->>P: RateQuote (corr: 81) on proxy.replies
    Note over P: look up 81, record t1 - t0
    P->>W: RateQuote (corr: 81) on warehouse.replies
```

请求者寻址的是它一直使用的同一个通道；运维团队只是把那个通道指向了代理而不是服务。代理只改写返回地址，服务应答代理，而代理恢复原来的目的地。待定的条目在回复被转发之后就会被删除，或者在没有回复及时到达时过期。

## 示例

代理客户端被抽象为一个最小的接口。代理把待定的交换带着一个截止时间保存在内存中，报告延迟和超时，并转发回复。

```typescript
export interface Message<T = unknown> {
  messageId: string;
  correlationId: string;
  replyTo?: string;
  headers: Record<string, string>;
  body: T;
}

export interface Broker {
  send(channel: string, message: Message): Promise<void>;
  subscribe(channel: string, handler: (message: Message) => Promise<void>): void;
}

export interface ProxyMetrics {
  recordLatency(service: string, ms: number): void;
  recordTimeout(service: string): void;
  recordOrphanReply(service: string): void;
}

interface PendingExchange {
  originalReplyTo: string;
  sentAt: number;
  timer: ReturnType<typeof setTimeout>;
}

export interface SmartProxyOptions {
  serviceName: string;
  inboundChannel: string;  // where requestors send
  serviceChannel: string;  // the real service input
  proxyReplyChannel: string;
  replyTimeoutMs: number;
  now?: () => number;
}

export class SmartProxy {
  private readonly pending = new Map<string, PendingExchange>();
  private readonly now: () => number;

  constructor(
    private readonly broker: Broker,
    private readonly metrics: ProxyMetrics,
    private readonly options: SmartProxyOptions,
  ) {
    this.now = options.now ?? Date.now;
  }

  start(): void {
    this.broker.subscribe(this.options.inboundChannel, (m) => this.onRequest(m));
    this.broker.subscribe(this.options.proxyReplyChannel, (m) => this.onReply(m));
  }

  private async onRequest(request: Message): Promise<void> {
    if (!request.replyTo) {
      // One-way message: nothing to correlate, pass it through.
      await this.broker.send(this.options.serviceChannel, request);
      return;
    }
    if (this.pending.has(request.correlationId)) {
      // A redelivered request: keep the original timing, forward again.
      await this.broker.send(this.options.serviceChannel, {
        ...request,
        replyTo: this.options.proxyReplyChannel,
      });
      return;
    }

    const timer = setTimeout(() => {
      if (this.pending.delete(request.correlationId)) {
        this.metrics.recordTimeout(this.options.serviceName);
      }
    }, this.options.replyTimeoutMs);

    this.pending.set(request.correlationId, {
      originalReplyTo: request.replyTo,
      sentAt: this.now(),
      timer,
    });

    try {
      await this.broker.send(this.options.serviceChannel, {
        ...request,
        replyTo: this.options.proxyReplyChannel,
      });
    } catch (error) {
      clearTimeout(timer);
      this.pending.delete(request.correlationId);
      throw error; // let the broker redeliver the original request
    }
  }

  private async onReply(reply: Message): Promise<void> {
    const exchange = this.pending.get(reply.correlationId);
    if (!exchange) {
      // Late reply after timeout, or a reply from before a proxy restart.
      this.metrics.recordOrphanReply(this.options.serviceName);
      return;
    }

    this.metrics.recordLatency(this.options.serviceName, this.now() - exchange.sentAt);
    await this.broker.send(exchange.originalReplyTo, {
      ...reply,
      replyTo: undefined,
      headers: { ...reply.headers, "x-proxied-by": "rates-smart-proxy" },
    });

    clearTimeout(exchange.timer);
    this.pending.delete(reply.correlationId);
  }

  get inFlight(): number {
    return this.pending.size;
  }
}
```

把它连接起来只是一个配置问题。运维团队把 `rates.requests` 重新指向代理，并把服务移到一个新的输入队列。

```typescript
declare const broker: Broker;

const latencies: number[] = [];

const proxy = new SmartProxy(
  broker,
  {
    recordLatency: (_service, ms) => latencies.push(ms),
    recordTimeout: (service) => console.warn(`${service}: reply timed out`),
    recordOrphanReply: (service) => console.warn(`${service}: reply with no pending request`),
  },
  {
    serviceName: "shipping-rates",
    inboundChannel: "rates.requests",
    serviceChannel: "rates.service.in",
    proxyReplyChannel: "rates.proxy.replies",
    replyTimeoutMs: 5_000,
  },
);
proxy.start();

function p95(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0;
}

setInterval(() => {
  console.info(`shipping-rates p95=${p95(latencies)}ms inFlight=${proxy.inFlight}`);
  latencies.length = 0;
}, 60_000);
```

有两个细节值得注意。待定的条目是在请求被转发之前创建的，所以一条非常快的回复不可能在代理知道要等待它之前到达。而没有待定条目的回复会被计数，而不是被悄无声息地丢弃：一个不断上升的孤儿回复计数，常常是超时太短或者代理已经重启的第一个迹象。

## 何时使用

- 你需要一个消息服务的[响应时间](https://en.wikipedia.org/wiki/Response_time_(technology))或错误率指标，而它的回复去往由请求者选择的通道。
- 你想为了调试或审计而记录完整的请求-回复配对，而不修改请求者或服务。
- 你想在一个地方为回复加上一种横切行为，例如缓存、盖上消息头或格式适配。
- 你在根据一份合同验证一个第三方服务的[服务质量](https://en.wikipedia.org/wiki/Quality_of_service)。
- 服务及其请求者由不同的团队拥有，而两者都不应当承担运维插桩。

## 何时不使用

- 服务把所有的回复都发布到一个固定的通道。在请求通道和回复通道上使用一个[窃听器](../窃听器/)更简单。
- 交换是同步的 HTTP 或 RPC（远程过程调用）。使用中间件、一个服务网格或者一个[大使模式](../大使模式/)；回复已经在同一个连接上返回了。
- 服务不传播关联标识符。先修复这一点，否则代理无法对消息进行配对。
- 分布式追踪已经覆盖了这条路径，并给了你所需要的延迟数据。
- 延迟预算紧张到每个方向上多一个代理跳转都无法接受。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 无需修改请求者或服务就能看到每一次交换的两半 | 增加了两个代理跳转及其延迟 |
| 集中进行测量和横切的回复处理 | 一个新的有状态组件，它可能会失败并丢失待定的条目 |
| 适用于使用临时或私有回复队列的请求者 | 横向扩展需要共享的状态或者针对回复通道的亲和性 |
| 通过超时检测缓慢和丢失的回复 | 超时之后迟到的回复需要一项策略：转发、丢弃还是送进死信 |
| 可以通过配置插入和移除 | 依赖于端到端正确的关联标识符 |

核心矛盾在于可见性与简单性之间。当回复分散各处时，智能代理是看到请求-回复配对的唯一方法，但它在每一个请求的关键路径上放置了一个有状态的组件。让那个组件保持小巧。一个只进行测量和转发的代理很容易让人信任；一个不断长出缓存、路由和转换逻辑的代理会变成一个独立的服务，那时就应当把它当作一个服务来设计。

## 实现要点

- **决定在代理重启时会发生什么。** 内存中的待定状态会丢失。要么接受一阵孤儿回复（并决定是否仍然通过在一个消息头中携带原来的返回地址来转发它们），要么把待定条目保存在一个共享的存储中。
- **在消息中携带地址。** 一种无状态的变体把原来的返回地址放在被转发请求上的一个自定义消息头中。只有当服务会把消息头复制到回复上时它才能工作，而许多服务并不会这样做。
- **扩展。** 在有好几个代理实例的情况下，要么使用一张共享的待定表，要么给每一个实例它自己的回复通道，使回复回到持有状态的那个实例。
- **迟到的回复。** 在请求者已经放弃之后转发一条回复可能会造成混乱，所以许多团队转而把迟到的回复发送到一个[死信通道](../死信通道/)。
- **与一个绕行一起使用。** 把代理与一个[绕行](../绕行/)结合起来，使运维人员可以通过[控制总线](../控制总线/)打开和关闭插桩。
- **测试。** 注入时钟，模拟一条在 `send` 兑现之前到达的回复、一条在超时之后到达的回复，以及一个带有相同关联标识符的被重新投递的请求。

## 已知应用

- 在 *Enterprise Integration Patterns* 中，系统管理案例研究用一个智能代理为贷款经纪人加上插桩，这个智能代理存储每一个客户端的返回地址，把回复发送到一个固定的通道，并对它们进行关联以测量响应时间。
- Apache Camel、Spring Integration 以及类似的集成框架提供了构建块（请求-应答交换、reply-to 消息头、关联），团队用它们组装出智能代理；它们都没有把它作为一项专门的产品功能，所以要把这些当作构建块，而不是现成的实现。

## 相关模式

- [请求-应答](../请求-应答/)：智能代理所插桩的交换。
- [返回地址](../返回地址/)：代理改写并恢复的消息头。
- [关联标识符](../关联标识符/)：代理如何把一条回复与它的请求配对。
- [窃听器](../窃听器/)：当回复使用一个固定通道时，更简单的、无状态的选项。
- [绕行](../绕行/)：只在你需要时才让流量经过代理。
- [代理模式](../代理模式/)：面向对象的祖先，用于进程内调用。
- [大使模式](../大使模式/)：用于同步网络调用的进程外代理。
- [消息存储](../消息存储/)：代理所观察到的请求-回复配对的一个天然汇聚点。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Smart Proxy”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/SmartProxy.html>
- Gregor Hohpe 和 Bobby Woolf，“Loan Broker System Management”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/SystemManagementExample.html>
- Gregor Hohpe 和 Bobby Woolf，“Return Address”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/ReturnAddress.html>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。代理模式及其智能引用变体。
- Microsoft，“Ambassador pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/ambassador>
- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 6 章“Monitoring Distributed Systems”。<https://sre.google/sre-book/monitoring-distributed-systems/>
- Wikipedia，“Proxy server”。<https://en.wikipedia.org/wiki/Proxy_server>
