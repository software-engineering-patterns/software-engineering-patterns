---
title: 消息桥
slug: 消息桥
category: enterprise-integration
kind: pattern
summary: 用一个组件把两个独立的消息系统连接起来，它从其中一个系统的通道消费消息，并把它们原封不动地重新发布到另一个系统中相应的通道。
aliases:
  - 消息桥接
  - 代理桥
  - Shovel
  - Message bridge
  - Broker bridge
tags:
  - messaging
  - integration
  - migration
  - hybrid-cloud
related:
  - 通道适配器
  - 消息转换器
  - 消息代理
  - 可靠投递
  - 幂等接收者
  - 死信通道
  - 竞争消费者
  - 断路器
---
# 消息桥

## 概要

消息桥把两个无法相互交谈的消息系统联系起来。它订阅一个系统中选定的通道，并把每一条消息重新发布到另一个系统中一个相应的通道，同时保留负载和身份。每一方的应用程序都继续使用它们自己的消息系统，并且不知道桥的存在。桥是企业合并、混合云部署以及从一个代理逐步迁移到另一个代理时的必备之物。

## 别名

消息桥接、代理桥。RabbitMQ 把它内置的桥接工具称为“shovel”，而这个术语有时也被泛化地使用。

## 意图

让连接到不同消息系统的应用程序可以像共享同一个消息系统那样交换消息，而无需修改任何一个应用程序，也无需强迫所有人都使用一个单一的产品。

## 问题

一家物流公司收购了一个较小的竞争对手。母公司的服务运行在一个云消息代理上。被收购的公司在它自己的数据中心里，把它的配送站软件运行在一个不同品牌、使用不同协议的本地代理上。

业务方希望配送站能收到来自母公司路线规划服务的调度订单，并希望母公司的追踪服务能收到配送站的包裹扫描事件。每一方都是一个能正常工作的系统，有它自己的部署、它自己的运维团队，并且没有用于重写的预算。

诱人的捷径是让路线规划服务调用配送站系统中的一个 HTTP 端点。那意味着要修改两个系统，托管并保护新的端点，并为一条不稳定的站点间链路编写重试逻辑，而这一切都是为了取代消息传递本来就做得很好的事情。另一条捷径，一次性把每一个配送站应用程序都迁移到母公司的代理上，是一次大爆炸式的迁移，伴随着大爆炸式的风险。

双方已经达成一致的是消息传递。只是它们有两个独立的消息系统，而其中一个上的一条消息对另一个来说是不可见的。

## 背景与制约因素

- **消息系统默认是不互通的。** 不同的产品使用不同的协议、客户端库、寻址方案和消息头约定。即使是诸如 [AMQP](https://en.wikipedia.org/wiki/Advanced_Message_Queuing_Protocol) 之类的标准，也有相互不兼容的版本。
- **应用程序不应当改变。** 每一方都是针对它自己的代理进行测试和部署的。
- **可靠性必须在跨越时得以保持。** 双方都可能提供至少一次投递；桥绝不能成为在中间丢失消息的薄弱环节。
- **特性各不相同。** 最大消息大小、消息头类型、会话、顺序、定时投递和事务在不同的产品之间各不相同。
- **站点之间的链路是不可靠的。** 桥必须在网络分区期间继续工作，并在之后赶上进度。
- **迁移是分阶段进行的。** 你想要一次迁移一个消费者，同时消息仍然在新旧之间流动。

## 解决方案

运行一个桥：一个同时连接到两个消息系统的进程（或者一项代理特性）。对于每一条被桥接的路线，它从系统 A 中的一个源通道消费消息，并把它们发布到系统 B 中的一个目标通道。它不解释或转换业务负载。它只映射那些必须被映射的东西，例如消息头名称和目的地址。

参与者有：

- **源消息系统**和**目标消息系统**：两个独立的代理，可能是不同的产品。
- **桥**：在源上持有一个消费者，在目标上持有一个生产者。为了吞吐量和可用性，它可以运行好几个作为[竞争消费者](../竞争消费者/)的实例。
- **路线表**：配置好的需要桥接的通道对，例如云中的 `dispatch.orders` 到本地的 `DEPOT.DISPATCH.IN`。
- **消息头映射**：把消息标识符、关联标识符、内容类型和自定义消息头复制到目标系统中的等价物中。
- **桥错误通道**：当目标根本无法接受消息时（太大、不受支持的消息头），消息去往的地方，使它们不会丢失。

存在两种常见的拓扑。在第一种中，发送者寻址它们自己的代理中的一个专门的“桥队列”，而桥从它那里进行转发。在第二种中，桥在一个系统中为另一个系统中的每一个真实目的地维护一个影子队列，所以发送者寻址的是看起来像真实目的地的东西，并且永远不知道涉及了一个桥。第二种对迁移更友好：当一个消费者迁移到新的代理时，你只需要修改桥的配置。

仔细划清与相邻模式的界线。一个[通道适配器](../通道适配器/)把一个消息系统连接到一个不会说消息语言的*应用程序*；一个桥把一个消息系统连接到*另一个消息系统*。一个[消息转换器](../消息转换器/)改变一条消息的格式；一个桥有意地不这样做，而如果格式不同，你就在其中一方增加一个转换器。一个[消息代理](../消息代理/)根据规则和内容把消息路由到目的地；一个桥只是跨越系统连接固定的通道对。

## 结构

```mermaid
flowchart LR
    subgraph Cloud[Cloud broker]
        RS[Routing service] --> DQ[(dispatch.orders)]
        SQ[(parcel.scans)] --> TS[Tracking service]
    end
    subgraph Bridge[Messaging bridge, N instances]
        F1[Forward: dispatch.orders to DEPOT.DISPATCH.IN]
        F2[Forward: DEPOT.SCANS.OUT to parcel.scans]
        ERR[(bridge.errors)]
    end
    subgraph OnPrem[On-premises broker]
        DI[(DEPOT.DISPATCH.IN)] --> DP[Depot software]
        DP --> DO[(DEPOT.SCANS.OUT)]
    end
    DQ --> F1 --> DI
    DO --> F2 --> SQ
    F1 -.-> ERR
    F2 -.-> ERR
```

路线规划服务一如既往地把调度订单发布到它自己的代理。桥消费它们，把每一条发布到本地队列，并只在目标确认之后才确认源。配送站软件从它的本地队列消费，并在本地发布扫描事件，桥再沿着相反的方向把它们转发到云中。目标无法接受的消息会连同一份说明去往桥的错误通道。

## 示例

下面的桥针对两个传输接口工作，所以同样的代码可以桥接任何一对代理。它保留消息标识符以供下游去重，加盖一个跳数消息头以阻止消息在两条双向路线之间循环，检查目标的大小上限，并在目标不健康时暂停一条路线，而不是在重试中反复折腾。

```typescript
interface BridgedMessage {
  id: string;
  body: Uint8Array;
  headers: Record<string, string>;
}

interface SourceTransport {
  consume(channel: string, handler: (message: BridgedMessage) => Promise<"ack" | "retry">): () => Promise<void>;
}

interface TargetTransport {
  readonly maxMessageBytes: number;
  publish(channel: string, message: BridgedMessage): Promise<void>; // resolves after the broker confirms
}

interface Route {
  name: string;
  from: string;
  to: string;
}

export class MessagingBridge {
  private readonly stoppers: (() => Promise<void>)[] = [];

  constructor(
    private readonly bridgeId: string,
    private readonly source: SourceTransport,
    private readonly target: TargetTransport,
    private readonly errorChannel: string,
    private readonly log: (entry: Record<string, unknown>) => void,
  ) {}

  start(routes: Route[]): void {
    for (const route of routes) {
      let pausedUntil = 0;
      const stop = this.source.consume(route.from, async (message) => {
        if (Date.now() < pausedUntil) return "retry";

        const hops = (message.headers["x-bridge-hops"] ?? "").split(",").filter(Boolean);
        if (hops.includes(this.bridgeId)) {
          this.log({ level: "warn", event: "loop-dropped", route: route.name, messageId: message.id });
          return "ack"; // this message already crossed this bridge once
        }

        const forwarded: BridgedMessage = {
          id: message.id, // same id on both sides: receivers can dedupe
          body: message.body,
          headers: {
            ...message.headers,
            "x-bridge-hops": [...hops, this.bridgeId].join(","),
            "x-bridge-source": route.from,
          },
        };

        if (message.body.byteLength > this.target.maxMessageBytes) {
          await this.target.publish(this.errorChannel, {
            ...forwarded,
            headers: { ...forwarded.headers, "x-bridge-error": `body exceeds ${this.target.maxMessageBytes} bytes` },
          });
          return "ack";
        }

        try {
          await this.target.publish(route.to, forwarded);
          return "ack";
        } catch (error) {
          // Infrastructure failure on the far side: back off without burning delivery attempts.
          pausedUntil = Date.now() + 15_000;
          this.log({ level: "error", event: "target-unavailable", route: route.name, error: String(error) });
          return "retry";
        }
      });
      this.stoppers.push(stop);
    }
  }

  async stop(): Promise<void> {
    await Promise.all(this.stoppers.map((stop) => stop()));
  }
}
```

为收购场景把它连接起来，需要每个方向一个桥，因为每一个方向都有不同的源和目标。

```typescript
declare function connectCloudBroker(): Promise<SourceTransport & TargetTransport>;
declare function connectDepotBroker(): Promise<SourceTransport & TargetTransport>;

const [cloud, depot] = await Promise.all([connectCloudBroker(), connectDepotBroker()]);
const log = (entry: Record<string, unknown>) => console.log(JSON.stringify(entry));

const toDepot = new MessagingBridge("bridge-dc1", cloud, depot, "BRIDGE.ERRORS", log);
toDepot.start([{ name: "dispatch-orders", from: "dispatch.orders", to: "DEPOT.DISPATCH.IN" }]);

const toCloud = new MessagingBridge("bridge-dc1", depot, cloud, "bridge.errors", log);
toCloud.start([{ name: "parcel-scans", from: "DEPOT.SCANS.OUT", to: "parcel.scans" }]);

process.once("SIGTERM", async () => {
  await Promise.all([toDepot.stop(), toCloud.stop()]);
});
```

因为桥只在目标确认之后才确认源，所以在两步之间发生的一次崩溃会再次发送这条消息。这就是跨越桥的至少一次投递，这也是为什么双方的接收者都应当是以保留下来的消息标识符为键的[幂等接收者](../幂等接收者/)。

## 何时使用

- 两个组织，或者一个组织的两个部分，运行着不同的消息产品，并且需要在任何一方都不重写的情况下交换消息。
- 你正在从一个代理迁移到另一个代理，并希望在流量持续流动的同时一次迁移一个生产者和消费者。
- 你用云托管的组件扩展一个本地系统，而每一方都应当为了延迟和韧性而保留它的本地代理。
- 站点之间由一条不可靠的链路连接，而你希望每一个站点都能在本地继续工作，并在链路恢复时赶上进度。
- 一个遗留应用程序只能与一个旧的代理交谈，而新的服务不应当也不得不这样做。

## 何时不使用

- 当另一方是一个应用程序而不是一个消息系统时。使用一个[通道适配器](../通道适配器/)。
- 当双方需要一个同步的请求和一个即时的回复时。一个桥会增加异步的跳数和延迟。
- 当一个应用程序依赖于另一方无法重现的代理特性时，例如分布式事务、严格的会话或非常大的消息。桥无法凭空创造缺失的语义。
- 当你控制着双方，并且可以在合理的时间内合并到一个消息系统上时。一个永久性的桥就是永久性的运维成本。
- 当消息量大到让每一条消息的代理工作量加倍变得无法承受时。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 双方的应用程序都保持不变 | 每一条被桥接的消息都要由两个代理和又一个进程来处理 |
| 使渐进的、低风险的代理迁移成为可能 | 只存在于一方的特性在被桥接的路线上会丢失 |
| 每一个站点都能在网络分区期间继续工作 | 增加了延迟，以及又一个可能堆积积压的地方 |
| 复用现有的至少一次投递保证 | 可能会出现重复，接收者必须进行去重 |
| 可以用相互竞争的桥实例进行横向扩展 | 除非你进行分区，否则跨实例的顺序无法得到保持 |

核心矛盾在于便利性与永久性之间。一个桥是连接两个消息世界的侵入性最小的方式，而这正是它往往会一直留下来的原因。要么把它当作一条有意为之的长期边界（在公司之间或站点之间，有它自己的负责人、监控和容量规划），要么把它当作一个有截止日期以及一份待退役路线清单的临时迁移工具。最糟糕的桥，是那个为一次三个月的迁移而安装、五年之后仍在运行、却再也没有人记得它的路线表的桥。

## 实现要点

- **只在确认之后再确认。** 桥是[可靠投递](../可靠投递/)中的一跳。以手动确认的方式消费，并以带确认的方式发布。
- **保留身份。** 原封不动地携带消息标识符和关联标识符跨越桥，使去重和追踪能够端到端地工作。
- **显式地映射消息头。** 消息头的类型和保留名称在不同的产品之间各不相同。维护一份经过测试的映射，而不是盲目地复制。
- **防止循环。** 双向的路线可能会让消息永远来回弹跳。加盖跳数或来源消息头，并丢弃那些已经跨越过的消息。
- **尊重较弱一方的限制。** 在发布之前检查目标的大小、消息头数量和速率限制，并把被拒绝的消息发送到一个桥错误通道或[死信通道](../死信通道/)。
- **把基础设施故障与毒消息区分开来。** 如果目标停机了，每一条消息都会失败；这不是把数千条好消息送入死信的理由。暂停这条路线，就像使用一个[断路器](../断路器/)那样，并为那些单独失败的消息保留正常的投递上限。
- **在移除之前先排空。** 在迁移时，保留这个桥，直到旧代理上传输中的消息，包括那些在重试和错误队列中等待的消息，都已被投递。
- **监控两端。** 按路线追踪源队列深度、转发速率以及端到端的存在时长。

## 已知应用

- RabbitMQ Shovel 把消息从一个代理上的一个队列移动到另一个代理上的一个交换器或队列，包括跨越 AMQP 0-9-1 和 AMQP 1.0。
- RabbitMQ Federation 通过不可靠的网络跨越代理和站点链接交换器和队列。
- Apache Kafka 的 MirrorMaker 2 在 Kafka 集群之间复制主题，用于地理复制和迁移。
- NServiceBus Messaging Bridge 连接使用不同传输方式的端点，而微软的 Azure 架构中心把它描述为这个模式的一个实现。
- Apache Camel 和 Spring Integration 提供了用于连接通道和端点的桥组件。

## 相关模式

- [通道适配器](../通道适配器/)：把一个消息系统连接到一个应用程序，而不是另一个消息系统。
- [消息转换器](../消息转换器/)：当双方需要不同的格式时增加一个；桥本身原样传递负载。
- [消息代理](../消息代理/)：按规则和内容进行路由；一个桥跨越系统连接固定的通道对。
- [可靠投递](../可靠投递/)：桥在跨越时必须保持的特性。
- [幂等接收者](../幂等接收者/)：处理至少一次桥接所产生的重复。
- [死信通道](../死信通道/)：目标永远无法接受的消息去往的地方。
- [竞争消费者](../竞争消费者/)：如何扩展桥实例。
- [断路器](../断路器/)：在目标系统停机时暂停转发。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Messaging Bridge”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingBridge.html>
- Microsoft，“Messaging Bridge pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/messaging-bridge>
- RabbitMQ 文档，“Shovel plugin”。<https://www.rabbitmq.com/docs/shovel>
- RabbitMQ 文档，“Federation plugin”。<https://www.rabbitmq.com/docs/federation>
- Apache Kafka 文档，“Geo-Replication (Cross-Cluster Data Mirroring)”。<https://kafka.apache.org/documentation/#georeplication>
- Apache Camel 文档，“Messaging Bridge”。<https://camel.apache.org/components/latest/eips/messaging-bridge.html>
- Spring Integration 参考文档，“Messaging Bridge”。<https://docs.spring.io/spring-integration/reference/bridge.html>
- Wikipedia，“Message-oriented middleware”。<https://en.wikipedia.org/wiki/Message-oriented_middleware>
