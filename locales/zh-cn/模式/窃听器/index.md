---
title: 窃听器
slug: 窃听器
category: enterprise-integration
kind: pattern
summary: 把一个通道上的每一条消息复制到第二个通道以供检查，而不改变原来的接收者所得到的东西。
aliases:
  - 窃听
  - 消息窃听
  - Tap
  - Message tap
tags:
  - messaging
  - system-management
  - monitoring
  - debugging
related:
  - 绕行
  - 消息存储
  - 接收者列表
  - 点对点通道
  - 发布-订阅通道
  - 控制总线
  - 消息历史
  - 拦截器模式
---
# 窃听器

## 概要

窃听器位于一个消息通道上，把它收到的每一条消息发送到两个地方：原来的目的地和一个次要通道。主流程原封不动地继续进行，而副本则去往一个监控器、一份审计日志、一个调试器或一个分析系统。它是[网络分路器](https://en.wikipedia.org/wiki/Network_tap)在消息传递中的对应物：你可以看到流量，而不必成为流量的一部分。

## 别名

窃听（Tap）或消息窃听（Message tap）。在 HTTP 基础设施中，把实时请求复制到另一个服务的紧密相关的思想被称为流量镜像或影子流量。

## 意图

检查、记录或分析流经一个通道，特别是一个点对点通道的消息，而不把它们从预定的接收者那里消费掉，也不改变发送者或接收者。

## 问题

你的订单服务通过一个[点对点通道](../点对点通道/)把 `OrderPlaced` 文档消息发送给履约服务。一个点对点通道保证每一条消息恰好有一个消费者得到它，而这正是你对履约所期望的。现在，三项新的需求同时到来。合规部门希望每一个订单都被记录在一个审计存储中。数据团队想要在分析管道中获得订单事件。而一位正在追查一个缺陷的工程师想要查看一小时的原始消息。

如果它们中的任何一个只是简单地把一个消费者连接到队列上，它就会成为一个竞争消费者：每一条消息要么去往履约，要么去往新的消费者，永远不会两者兼得。一半的订单停止了发货。修改订单服务来发布第二份副本是可行的，但它把发送者与每一个新的观察者绑定在一起，并在关键路径上加入了第二次发送（带着它自己的故障模式）。修改履约服务来转发副本，则会把一项不相关的职责混入一个本应只负责发货的服务之中。

你需要一种方法，从通道上获得每一条消息的一份副本，而不把它从接收者那里偷走，也不触碰任何一端。

## 背景与制约因素

- **点对点通道只投递每一条消息一次。** 任何额外的消费者都会争夺消息，而不是观察它们。
- **发送者和接收者应当不知道观察者的存在。** 监控需求的来去比业务代码的变化更快。
- **观察绝不能损害主流程。** 一个缓慢或者出了故障的审计存储绝不能延误订单履约或者导致它失败。
- **副本是有代价的。** 每一条被窃听的消息都会使一部分流量和存储翻倍，而敏感数据的副本会把那些数据扩散得更远。
- **对顺序和完整性的期望各不相同。** 调试可以容忍丢失；合规审计通常不能。
- **窃听常常是临时的。** 你想为一次调查加上一个窃听器，并在之后安全地移除它。

## 解决方案

在通道中插入一个小组件，它读取每一条传入的消息，并把它原封不动地发布到两个输出通道：主通道，原来的接收者现在从它那里消费；以及一个次要的窃听通道。Hohpe 和 Woolf 把它描述为一个恰好有两个输出的固定的[接收者列表](../接收者列表/)。

要插入窃听器，你需要增加一个通道：发送者继续向原来的通道发布，窃听器从它那里消费，而接收者被指向窃听器的主输出。因为所有的检查逻辑都位于窃听通道之后，所以窃听器本身是通用的，可以在任何通道上重用。

参与者有：

- **输入通道**：发送者发布的地方，保持不变。
- **窃听器**：消费每一条消息，并把它转发到两个输出。
- **主输出**：原来的接收者现在读取的通道。
- **窃听通道**：副本去往的地方；常常是一个[发布-订阅通道](../发布-订阅通道/)，使好几个观察者可以共享一个窃听器。
- **观察者**：审计者、一个[消息存储](../消息存储/)、调试器、分析加载器。

如果通道已经是发布-订阅的，你通常根本就不需要一个窃听器：再增加一个订阅者即可。窃听器是为那些其语义会让一个观察者与接收者相互竞争的通道准备的。

## 结构

```mermaid
flowchart LR
    O[Order service] --> IN[(orders.placed)]
    IN --> W[Wire Tap]
    W --> MAIN[(orders.placed.primary)]
    MAIN --> F[Fulfillment service]
    W -. copy .-> TAP[(orders.placed.tap)]
    TAP --> A[Audit store]
    TAP --> D[Analytics loader]
    CB[Control Bus] -. enable / sample rate .-> W
```

订单服务像以前一样发布。窃听器先把每一条消息转发到 `orders.placed.primary`，然后把一份副本发送到 `orders.placed.tap`，这是一个有两个订阅者的发布-订阅通道。履约服务从主通道读取，看到的是与以前完全相同的消息。一个[控制总线](../控制总线/)可以打开和关闭复制，或者修改一个采样率，而无需重新部署。

## 示例

这个 TypeScript 窃听器先转发到主通道，并把复制当作尽力而为的操作，所以一个出了故障的观察者不能拖住订单。一个过滤器和一个采样率限制了哪些内容会被复制，而一个脱敏函数会移除观察者不应当看到的数据。

```typescript
interface Message<T> {
  id: string;
  headers: Record<string, string>;
  body: T;
}

interface Channel<T> {
  send(message: Message<T>): Promise<void>;
}

interface OrderPlaced {
  orderId: string;
  customerId: string;
  email: string;
  lines: { sku: string; quantity: number; priceCents: number }[];
  totalCents: number;
}

interface WireTapOptions<T> {
  enabled: () => boolean;
  sampleRate: () => number; // 0..1
  include?: (message: Message<T>) => boolean;
  redact?: (body: T) => T;
  onTapFailure?: (error: unknown, message: Message<T>) => void;
}

export class WireTap<T> {
  private copied = 0;
  private tapFailures = 0;

  constructor(
    private readonly primary: Channel<T>,
    private readonly tap: Channel<T>,
    private readonly options: WireTapOptions<T>,
  ) {}

  async receive(message: Message<T>): Promise<void> {
    // The main flow comes first and its failure is the caller's failure.
    await this.primary.send(message);

    if (!this.shouldCopy(message)) return;
    const copy: Message<T> = {
      id: message.id,
      headers: { ...message.headers, "x-tapped-at": new Date().toISOString() },
      body: this.options.redact ? this.options.redact(structuredClone(message.body)) : structuredClone(message.body),
    };
    // Fire and forget: never let the observer slow down or fail the primary path.
    this.tap.send(copy).then(
      () => { this.copied++; },
      (error: unknown) => {
        this.tapFailures++;
        this.options.onTapFailure?.(error, message);
      },
    );
  }

  get stats(): { copied: number; tapFailures: number } {
    return { copied: this.copied, tapFailures: this.tapFailures };
  }

  private shouldCopy(message: Message<T>): boolean {
    if (!this.options.enabled()) return false;
    if (this.options.include && !this.options.include(message)) return false;
    return Math.random() < this.options.sampleRate();
  }
}
```

把窃听器连接到订单流程中。窃听器的配置存在于一个小的设置对象中，一个控制代理可以在运行时修改它。

```typescript
declare const fulfillmentChannel: Channel<OrderPlaced>; // orders.placed.primary
declare const tapChannel: Channel<OrderPlaced>;         // orders.placed.tap (publish-subscribe)
declare function consume(queue: string, handler: (m: Message<OrderPlaced>) => Promise<void>): void;

const tapSettings = { enabled: true, sampleRate: 1.0 };

const orderTap = new WireTap<OrderPlaced>(fulfillmentChannel, tapChannel, {
  enabled: () => tapSettings.enabled,
  sampleRate: () => tapSettings.sampleRate,
  redact: (order) => ({ ...order, email: "redacted" }),
  onTapFailure: (error, message) =>
    console.warn(JSON.stringify({ event: "wire-tap-failed", id: message.id, error: String(error) })),
});

consume("orders.placed", (message) => orderTap.receive(message));
```

主发送会被等待，而窃听发送不会。如果主发送失败了，错误会被传播出去，而代理会重新投递这条消息，这可能会在窃听通道上产生一份重复的副本，所以观察者也应当是幂等的（参见[幂等接收者](../幂等接收者/)）。如果窃听发送失败了，订单仍然会发货，而失败会被计数并记录下来。对于合规审计，缺失一份副本是不可接受的，这时你转而会在一个代理事务之内等待两次发送，并接受一次审计中断会使订单暂停。这个选择是一个业务决策，而不是一个技术细节。

## 何时使用

- 你需要观察一个[点对点通道](../点对点通道/)上的流量，而不与它的消费者竞争。
- 你想用实时流量为一份审计日志、一个[消息存储](../消息存储/)或一个分析系统提供数据，而不修改发送者或接收者。
- 你在调试一个生产流程，需要在一段时间内看到真实的消息。
- 你想通过向一个新的消费者版本输送副本、并丢弃它的输出，来针对实时流量测试它。
- 好几个观察者需要同一份副本；一个为一个发布-订阅通道提供数据的窃听器可以服务于它们所有。

## 何时不使用

- 通道已经是一个[发布-订阅通道](../发布-订阅通道/)，或者是一个日志，例如一个带有消费者组的 Kafka 主题。增加一个订阅者或者一个新的消费者组；一个窃听器只会白白地增加一个跳转。
- 你需要修改、阻止或重新路由消息。窃听器只会复制。使用一个[绕行](../绕行/)，它可以让消息经过额外的处理步骤。
- 你需要知道一条消息经过了哪些组件。一个窃听器展示的是流程中的一个点；[消息历史](../消息历史/)或[分布式追踪](../分布式追踪/)记录的是整条路径。
- 消息包含不得离开一个受控边界的数据，而你无法可靠地对它进行脱敏。
- 延迟预算紧张到连主路径上的一个额外跳转都无法接受。转而使用代理层面的镜像或追踪功能。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 观察者看到每一条消息，而不会把它从接收者那里偷走 | 在主路径上增加了一个跳转和一个通道 |
| 发送者和接收者不需要任何修改 | 副本会把敏感数据扩散到更多的地方 |
| 通用的，可以在任何通道上重用 | 让被窃听的通道的流量翻倍，这会消耗吞吐量和存储 |
| 易于增加和移除，特别是在控制总线的控制之下 | 尽力而为的窃听器可能会悄无声息地错过消息；可靠的窃听器会把主流程与观察者耦合在一起 |
| 审计、分析和消息存储的天然数据源 | 插入窃听器意味着重新指向接收者，这是一次部署变更 |

核心矛盾在于隔离与完整性之间。一个从不阻塞主流程的窃听器（即发即忘，如示例所示）保护了履约不受一个缓慢的审计者的影响，但它可能会丢失副本。一个保证每一份副本的窃听器（在一个事务中发送两者）给了审计者一份完整的记录，但现在一次审计中断会使订单停止。为每一个窃听器决定哪一方更重要，把那个决定写下来，并对它进行度量：对已生成的副本和失败的副本进行计数，并在它们出现偏差时发出告警。

## 实现要点

- **先转发主消息。** 在发送到窃听器之前先发送到主通道，使一个出现故障的窃听器不能延误或阻塞主消息。
- **复制，而不是共享。** 在把消息交给窃听器之前克隆它，使一个观察者无法修改接收者所看到的东西，特别是在进程内的实现中。
- **在窃听器处进行脱敏。** 在个人数据和支付数据到达那些并不需要它们的观察者之前，剥离或屏蔽它们。
- **标记副本。** 一个诸如 `x-tapped-at` 之类的消息头可以防止观察者把副本当作原件，并在一份副本意外地被路由回主流程时有所帮助。
- **在流量很大时进行采样。** 一个调试用的窃听器很少需要每一条消息；一个在运行时控制的采样率可以让成本保持有界。
- **插入一个窃听器是一次拓扑变更。** 像对待拓扑变更一样为它做计划：先部署窃听器和主通道，然后把接收者切换到新的通道，然后验证旧的路径上没有残留的消息。

## 已知应用

- Apache Camel 的 Wire Tap EIP 在一个单独的线程上把交换的一份副本发送到一个窃听端点，所以原来的路由不会被阻塞。
- Spring Integration 提供了一个 `WireTap` 通道拦截器，包括按名称模式应用于许多通道的条件窃听器和全局窃听器。
- RabbitMQ 的 Firehose 追踪器把经过一个虚拟主机的每一条消息的一份副本发布到一个专用的交换器。
- Envoy 的 tap 过滤器和 Istio 的流量镜像把 HTTP 流量复制到另一个目的地，这是这个模式在请求-响应中的类比。
- 网络工程师在数据包层面使用硬件的[端口镜像](https://en.wikipedia.org/wiki/Port_mirroring)和网络分路器来达到同样的目的。

## 相关模式

- [绕行](../绕行/)：让消息绕道经过可能修改或阻止它们的额外步骤；窃听器只会复制。
- [接收者列表](../接收者列表/)：一般性的模式；窃听器是一个带有两个输出的固定接收者列表。
- [消息存储](../消息存储/)：窃听器最常见的消费者，为以后的分析保存消息。
- [点对点通道](../点对点通道/)：让窃听器成为必需的那种通道类型。
- [发布-订阅通道](../发布-订阅通道/)：让窃听器对于观察来说变得没有必要，并且常常被用作窃听通道本身。
- [控制总线](../控制总线/)：在运行时打开和关闭窃听器并调整采样。
- [消息历史](../消息历史/)：记录一条消息的路径，而窃听器展示的是一个点上的流量。
- [拦截器模式](../拦截器模式/)：许多框架用来在一个通道上实现窃听器的进程内机制。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。第 11 章“System Management”介绍了 Wire Tap。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Wire Tap”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/WireTap.html>
- Apache Camel 文档，“Wire Tap”。<https://camel.apache.org/components/latest/eips/wireTap-eip.html>
- Spring Integration 参考文档，“Configuring Message Channels”，包括 Wire Tap 一节。<https://docs.spring.io/spring-integration/reference/channel/configuration.html>
- RabbitMQ 文档，“Firehose Tracer”。<https://www.rabbitmq.com/docs/firehose>
- Istio 文档，“Mirroring”。<https://istio.io/latest/docs/tasks/traffic-management/mirroring/>
- Envoy 文档，“Tap”HTTP 过滤器。<https://www.envoyproxy.io/docs/envoy/latest/configuration/http/http_filters/tap_filter>
- Wikipedia，“Network tap”。<https://en.wikipedia.org/wiki/Network_tap>
