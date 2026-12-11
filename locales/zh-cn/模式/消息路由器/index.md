---
title: 消息路由器
slug: 消息路由器
category: enterprise-integration
kind: pattern
summary: 一个过滤器，它读取每一条传入的消息，并原封不动地把它转发到由一组条件选出的若干输出通道中的恰好一个。
aliases:
  - 路由器
  - Router
tags:
  - messaging
  - routing
  - integration
  - eip
related:
  - 基于内容的路由器
  - 消息过滤器
  - 接收者列表
  - 动态路由器
  - 路由单
  - 管道与过滤器
  - 消息通道
  - 无效消息通道
---
# 消息路由器

## 概要

消息路由器从一个通道消费消息，并根据一组条件，把每一条消息原封不动地重新发布到若干输出通道中的一个。发送者发布到一个单一的、稳定的地址，而关于一条消息下一步去往何处的决定住在一个小组件中，而不是涂抹在每一个发送者身上。消息路由器是一般性的模式；[基于内容的路由器](../基于内容的路由器/)、[消息过滤器](../消息过滤器/)、[接收者列表](../接收者列表/)和[动态路由器](../动态路由器/)是它的特化形式。

## 别名

路由器（Router）。许多集成框架用一个光秃秃的“路由器”一词来指代这个组件，而 Apache Camel 和 Spring Integration 都把路由器作为一等的构建块暴露出来。

## 意图

把各个处理步骤解耦，使消息可以根据一组条件被传递给不同的过滤器，而发送者不知道哪个接收者会处理这条消息，接收者之间也互不知晓。

## 问题

设想一家向北美和欧洲客户销售商品的网上商店。订单从网上店面、移动应用和一个电商平台集成到达同一个通道 `orders.accepted`。履约是分开的：一个美国仓库负责北美订单的发货，一个欧盟仓库负责欧洲订单的发货，而一个代发货合作伙伴处理超大件家具，无论它们发往哪里。

第一个版本把路由逻辑放在了每一个发送者中。网上店面检查国家，然后发布到 `fulfillment.us` 或 `fulfillment.eu`。移动后端也做了同样的事情，只是国家列表略有不同。电商平台集成则完全忘记了代发货的家具。当企业在欧盟拆分之后开设了一个英国仓库时，三个团队都必须修改并重新部署他们的代码，而在一个星期之内，英国订单根据客户所使用的应用不同而被送往了两个不同的地方。

另一种做法，把每一个订单都发送给每一个仓库，并让每一个仓库丢弃它不想要的东西，会浪费带宽，让每一个仓库都能访问那些它没有理由读取的订单，并把“谁来处理这个订单？”变成一个没有人能通过阅读某一段代码来回答的问题。

你想要的是一个知道路由规则的单一地方，它位于发送者和可能的接收者之间，并把每一条消息转发到正确的通道。

## 背景与制约因素

- **发送者不应当知道拓扑。** 如果由一个发送者来决定目的地，每一次拓扑的变化都会变成对每一个发送者的修改。
- **接收者不应当过滤彼此的流量。** 广播再丢弃会浪费资源，并把数据泄露给本不应该看到它的组件。
- **路由规则比业务逻辑变化得更频繁。** 新的仓库、新的合作伙伴以及故障转移安排都按照它们自己的日程出现。
- **决策必须廉价并且确定。** 路由器位于每一条消息的热点路径上，所以它承受不起缓慢的查找或者模棱两可的结果。
- **消息应当原封不动地到达。** 把路由与转换混在一起，会让两者都更难推理和测试。
- **无法路由的消息必须去往某个可见的地方。** 一条不匹配任何规则并悄无声息地消失的消息，就是一个丢失的订单。

## 解决方案

在输入通道和候选的输出通道之间插入一个路由器。路由器是[管道与过滤器](../管道与过滤器/)链中一种特殊的过滤器：它消费一条消息，评估它的规则（一种小型的、应用层面的[路由](https://en.wikipedia.org/wiki/Routing)形式），然后把同一条消息发布到恰好一个输出通道。与其他过滤器不同，它不改变消息的内容。

参与者有：

- **输入通道**：发送者发布到的那个单一的[消息通道](../消息通道/)。
- **路由器**：持有一组有序的规则，以及从每一条规则到一个输出通道的映射。它为每一条消息评估规则并转发它。
- **输出通道**：每一个可能的目的地一个。接收者只订阅它们自己的那一个。
- **默认或无法路由通道**：当没有规则匹配时消息去往的地方，使一个人或一个自动化流程可以处理它们。对于格式错误而不仅仅是出乎意料的消息，使用一个[无效消息通道](../无效消息通道/)。

路由条件分为两类。基于内容的条件检查消息（一个消息头、消息体中的一个字段、它的类型）。基于上下文的条件检查环境：一个目的地是否正在维护，每一个输出的负载有多重，或者哪一个部署槽位是活跃的。第一类足够常见，以至于它有自己的模式，即[基于内容的路由器](../基于内容的路由器/)。本页把路由器当作一般性的机制来对待，涵盖这两类条件。

一个消息路由器默认是无状态的：每一条消息都被独立地路由。一个有状态的路由器会记住以前的消息，例如为了丢弃重复的消息，或者为了把一系列相关的消息路由到同一个目的地。有状态的路由很强大，但更难扩展，所以只在你需要它的时候才使用它。

## 结构

```mermaid
flowchart LR
    S1[Storefront] --> IN[(orders.accepted)]
    S2[Mobile backend] --> IN
    S3[Marketplace adapter] --> IN
    IN --> R{Message Router}
    R -->|furniture| DS[(fulfillment.dropship)]
    R -->|US, CA, MX| US[(fulfillment.us)]
    R -->|EU countries| EU[(fulfillment.eu)]
    R -->|no rule matched| UN[(orders.unroutable)]
    DS --> W1[Drop-ship partner]
    US --> W2[US warehouse]
    EU --> W3[EU warehouse]
```

所有的发送者都发布到 `orders.accepted`，并且对其他一无所知。路由器按顺序评估它的规则，所以家具规则优先于国家规则。每一个仓库都订阅它自己的通道。任何不匹配任何规则的东西都会落到 `orders.unroutable` 上，在那里会触发一个告警，并由一个人来查看它。增加一个英国仓库意味着增加一条规则和一个通道；不需要修改任何发送者。

## 示例

下面的应用端代码展示了一个针对一个最小的通道抽象构建的路由器。在生产环境中，通道会是一个[消息代理](https://en.wikipedia.org/wiki/Message_broker)上的队列或主题；路由器的逻辑是相同的。

```typescript
export interface Message<T> {
  id: string;
  headers: Readonly<Record<string, string>>;
  body: T;
}

export interface OutputChannel<T> {
  readonly name: string;
  send(message: Message<T>): Promise<void>;
}

export interface InputChannel<T> {
  readonly name: string;
  consume(handler: (message: Message<T>) => Promise<void>): () => Promise<void>;
}

export interface RouteRule<T> {
  name: string;
  matches(message: Message<T>): boolean;
  to: OutputChannel<T>;
}

export interface RouterMetrics {
  routed(rule: string, channel: string): void;
}

export class MessageRouter<T> {
  constructor(
    private readonly rules: readonly RouteRule<T>[],
    private readonly unroutable: OutputChannel<T>,
    private readonly metrics: RouterMetrics,
  ) {}

  /** Forwards the message, unchanged, to the first matching channel. */
  async route(message: Message<T>): Promise<string> {
    const rule = this.rules.find((r) => r.matches(message));
    const target = rule?.to ?? this.unroutable;
    await target.send(message);
    this.metrics.routed(rule?.name ?? "unroutable", target.name);
    return target.name;
  }

  start(input: InputChannel<T>): () => Promise<void> {
    return input.consume(async (message) => {
      await this.route(message);
    });
  }
}
```

订单领域的规则把基于内容的条件（国家、商品类别）与一个基于上下文的条件（当欧盟仓库正在维护时进行故障转移）结合在一起：

```typescript
interface AcceptedOrder {
  orderId: string;
  shipTo: { country: string; postalCode: string };
  lines: { sku: string; category: "furniture" | "electronics" | "apparel"; quantity: number }[];
}

const NORTH_AMERICA = new Set(["US", "CA", "MX"]);
const EUROPE = new Set(["DE", "FR", "NL", "BE", "IT", "ES", "AT", "IE", "PL", "SE"]);

interface WarehouseStatus {
  isAcceptingOrders(warehouse: "us" | "eu"): boolean;
}

function orderRules(
  channels: Record<"dropship" | "us" | "eu", OutputChannel<AcceptedOrder>>,
  status: WarehouseStatus,
): RouteRule<AcceptedOrder>[] {
  return [
    {
      name: "oversized-to-dropship",
      matches: (m) => m.body.lines.some((l) => l.category === "furniture"),
      to: channels.dropship,
    },
    {
      name: "north-america",
      matches: (m) => NORTH_AMERICA.has(m.body.shipTo.country),
      to: channels.us,
    },
    {
      name: "europe",
      matches: (m) => EUROPE.has(m.body.shipTo.country) && status.isAcceptingOrders("eu"),
      to: channels.eu,
    },
    {
      // Context-based failover: EU orders ship from the US while the EU site is down.
      name: "europe-failover",
      matches: (m) => EUROPE.has(m.body.shipTo.country) && !status.isAcceptingOrders("eu"),
      to: channels.us,
    },
  ];
}
```

在启动时把它连接起来只需要几行代码。`connect` 中的代理客户端是你的平台所提供的任何东西：

```typescript
declare function connect<T>(name: string): InputChannel<T> & OutputChannel<T>;
declare const warehouseStatus: WarehouseStatus;

const router = new MessageRouter<AcceptedOrder>(
  orderRules(
    {
      dropship: connect("fulfillment.dropship"),
      us: connect("fulfillment.us"),
      eu: connect("fulfillment.eu"),
    },
    warehouseStatus,
  ),
  connect("orders.unroutable"),
  { routed: (rule, channel) => console.info("routed", { rule, channel }) },
);

const stop = router.start(connect<AcceptedOrder>("orders.accepted"));
process.on("SIGTERM", () => void stop());
```

因为规则是普通的数据，而 `route` 返回所选择的通道名称，所以路由表很容易用内存中的通道进行单元测试。一个每个国家和类别一行的表驱动测试，将是你所能拥有的关于你的拓扑的最好文档。

## 何时使用

- 好几个发送者发布的消息必须到达若干接收者中的一个，而选择取决于消息或环境。
- 路由规则独立于发送者而变化，例如在增加仓库、合作伙伴或地区的时候。
- 出于数据保护或成本的考虑，你想让接收者看不到那些不属于它们的消息。
- 你需要运维人员可以在不重新部署发送者的情况下切换的故障转移或维护路由。
- 你在构建一个[管道与过滤器](../管道与过滤器/)流程，并想在过滤器之间进行分支。

## 何时不使用

- 每一个感兴趣的接收者都应当得到一份副本。那是一个[发布-订阅通道](../发布-订阅通道/)，或者当路由器必须选择好几个目的地时，是一个[接收者列表](../接收者列表/)。
- 不同类型的消息之所以到达同一个通道，只是因为没有人把它们分开。用一个[数据类型通道](../数据类型通道/)修正通道设计，而不是永远按类型进行路由。
- 接收者可以廉价地忽略它不想要的消息，并且没有保密方面的顾虑。一个[选择性消费者](../选择性消费者/)或代理端的订阅过滤器更简单。
- 路径是一个按消息决定的多步骤工作流程。一个[路由单](../路由单/)或[流程管理器](../流程管理器/)比一连串的路由器更合适。
- 只有一个目的地，并且不会有另一个。一个只有一条规则的路由器只是延迟。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 发送者发布到一个稳定的通道，在拓扑变化时永远不需要改变 | 给每一条消息增加了一跳、一个可部署的组件以及一些延迟 |
| 路由规则住在一个地方，可读并且可测试 | 路由器必须知道每一个目的地，所以它成为一个耦合点和变化点 |
| 接收者只看到为它们准备的消息 | 一条有缺陷的规则会同时为每一个发送者错误地路由流量 |
| 支持诸如故障转移和维护之类的基于上下文的路由 | 有状态的路由更难扩展和恢复 |
| 易于观察：每一个路由决策都可以被记录和计数 | 如果过度使用，一连串的路由器会让流程难以追踪 |

核心矛盾在于集中化与耦合之间。把所有的规则都放在一个路由器中，让拓扑变得可见，并让发送者保持无知，这正是要点所在。这也意味着路由器知道每一个目的地，并且每当一个目的地出现或消失时都必须改变。当这变得令人痛苦时（例如，当许多团队独立地增加接收者时），就让接收者通过一个[动态路由器](../动态路由器/)或代理的订阅过滤器来声明它们想要什么，而不是编辑一份集中的规则列表。

## 实现要点

- **让规则的顺序显式化。** 使用一个有序列表以及“第一个匹配者胜出”的语义。一个无序映射中相互重叠的条件，是不确定性缺陷的来源。
- **总是要有一个默认值。** 把未匹配的消息路由到一个可见的通道，并对它发出告警。永远不要悄无声息地丢弃它们。
- **让路由器对内容保持迟钝。** 读取消息头或少数几个众所周知的字段。如果你需要转换消息才能做出决定，路由器就做得太多了；在它之前放一个[消息转换器](../消息转换器/)。
- **偏爱用消息头来承载路由键。** 把路由键放在一个消息头中，让路由器可以避免解析大的消息体，并让代理可以原生地进行路由。
- **在代理能胜任时就使用代理。** RabbitMQ 的交换器、Amazon SNS 的订阅过滤策略以及 Azure Service Bus 的主题过滤器，都在代理内部进行路由。当规则需要代理看不到的数据时，一个应用层面的路由器才物有所值。
- **保持投递保证。** 只在向输出通道的发送成功之后才确认输入消息；否则在两者之间发生的一次崩溃会丢失消息。
- **测试路由表，而不是管道。** 用内存中的通道对规则进行单元测试，并保留一个针对真实代理的集成测试。

## 已知应用

- Apache Camel 通过它的 `choice` 结构提供基于内容的路由，以及动态路由器、接收者列表和路由单，它们都以那本书中的模式命名。
- Spring Integration 提供了负载类型路由器、消息头值路由器、基于表达式的路由器以及接收者列表路由器。
- RabbitMQ 的 direct、topic 和 headers 交换器在代理内部按照路由键或消息头的值把消息路由到队列。
- Amazon SNS 的订阅过滤策略以及 Azure Service Bus 的主题订阅规则，让代理只把匹配的消息投递给每一个订阅者。

## 相关模式

- [基于内容的路由器](../基于内容的路由器/)：最常见的特化，只根据消息内容进行路由。
- [消息过滤器](../消息过滤器/)：一个只有一个输出通道的路由器，它要么转发，要么丢弃。
- [接收者列表](../接收者列表/)：把一条消息路由到好几个通道，而不是一个。
- [动态路由器](../动态路由器/)：一个其规则由接收者自己在运行时配置的路由器。
- [路由单](../路由单/)：把整条路线附加到消息上，而不是逐跳做出决定。
- [管道与过滤器](../管道与过滤器/)：路由器在其中充当一个分支过滤器的架构。
- [消息通道](../消息通道/)：路由器所连接的输入和输出。
- [无效消息通道](../无效消息通道/)：格式错误的消息去往的地方，有别于仅仅是无法路由的消息。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。第 3 章介绍了消息路由器；第 7 章“Message Routing”讲述了它的各种变体。
- Gregor Hohpe 和 Bobby Woolf，“Message Router”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageRouter.html>
- Apache Camel 文档，“Enterprise Integration Patterns”。<https://camel.apache.org/components/latest/eips/enterprise-integration-patterns.html>
- Spring Integration 参考文档，“Routers”。<https://docs.spring.io/spring-integration/reference/router.html>
- RabbitMQ 文档，“AMQP 0-9-1 Model Explained”（交换器与路由）。<https://www.rabbitmq.com/tutorials/amqp-concepts>
- Amazon Web Services，“Amazon SNS message filtering”。<https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html>
- Microsoft，“Service Bus queues, topics, and subscriptions”，Azure 文档。<https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-queues-topics-subscriptions>
- Wikipedia，“Content-based routing”。<https://en.wikipedia.org/wiki/Content-based_routing>
- Wikipedia，“Enterprise Integration Patterns”。<https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
