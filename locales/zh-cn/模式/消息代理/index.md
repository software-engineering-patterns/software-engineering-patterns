---
title: 消息代理
slug: 消息代理
category: enterprise-integration
kind: pattern
summary: 通过一个中央枢纽在许多应用程序之间路由消息，这个枢纽接收每一条消息，确定它的目的地，按需转换它，然后转发它。
aliases:
  - 集成枢纽
  - 中心辐射式集成
  - Integration hub
  - Hub-and-spoke integration
tags:
  - messaging
  - routing
  - integration
  - middleware
related:
  - 代理者模式
  - 消息总线
  - 消息路由器
  - 消息转换器
  - 规范数据模型
  - 基于内容的路由器
  - 发布-订阅通道
  - 规范化器
---
# 消息代理

## 概要

消息代理是一个中央集成枢纽。应用程序把它们的消息发送给代理，并从代理那里接收消息；代理决定每一条消息必须去往哪里，把它转换为每一个接收者所期望的格式，然后投递它。发送者和接收者只知道代理，所以那些本来会散落在每一条两两连接中的路由和转换规则就存在于一个地方。

## 别名

集成枢纽（Integration hub）、[中心辐射式](https://en.wikipedia.org/wiki/Spoke%E2%80%93hub_distribution_paradigm)集成（Hub-and-spoke integration）。对这个名称要当心：在日常用语中，“消息代理”也指诸如 RabbitMQ 或 ActiveMQ 之类的[面向消息的中间件](https://en.wikipedia.org/wiki/Message-oriented_middleware)服务器。那些产品提供通道和投递。这里所描述的模式是关于位于中间的路由和转换逻辑的，你可以在这样一个产品之上构建它。

## 意图

通过让每一条消息都经过一个拥有“消息去往何处以及如何转换”规则的枢纽，把一条消息的目的地与它的发送者解耦，并保持对消息流的集中控制。

## 问题

一家医疗用品分销商运行着六个核心系统：一个客户关系管理（CRM）系统、一个订单管理系统、一个仓库管理系统、一个计费系统、一个供应商门户，以及一个报表数据仓库。多年来，每一对需要交谈的系统都有了它们自己的连接。订单系统以定长文本向仓库发送订单，并以 XML 向计费系统发送订单。CRM 以三种不同的形状向订单、计费和报表推送客户变更。当计费系统从一个供应商的产品迁移到另一个时，有四个其他系统不得不修改它们的出站代码。

对于 n 个系统，点对点集成最多可能需要 n(n-1)/2 条连接，每一条都有它自己的路由决策和格式转换。六个系统意味着最多 15 个集成；十二个则意味着最多 66 个。如果不阅读每一个发送者的代码，就没有人能回答“谁会收到客户更新？”增加第七个系统，即新的电子商务店面，意味着要碰触大部分现有的系统。

路由知识就是问题所在。它分散在每一个发送者之中，而每一个发送者都要为每一个接收者的每一次变化付出代价。

## 背景与制约因素

- **许多应用程序，许多流程。** 集成的数量比系统的数量增长得快得多。
- **发送者不应当知道接收者。** 一个指名它的接收者的发送者，每当接收者发生变化时都必须修改。
- **格式各不相同，并且将会一直不同。** 套装应用程序和遗留系统无法被迫就一种模式达成一致。
- **需要有人掌握全局。** 运维、安全和审计团队想要一个地方来查看、监控和控制哪些消息去往何处。
- **中央组件会集中风险。** 一个每一条消息都要经过的枢纽，除非你为此进行设计，否则既是一个吞吐量瓶颈，也是一个单点故障。
- **中央团队也会成为瓶颈。** 如果对一个流程的每一次修改都需要集成团队，交付就会变慢。

## 解决方案

在中心放置一个消息代理。每一个应用程序都通过一个入站通道和一个出站通道连接到代理，通常是借助一个[通道适配器](../通道适配器/)或一个[消息网关](../消息网关/)。代理接收每一条消息，把它转换为一种公共的内部形式，应用路由规则来决定目的地，把消息转换为每一个目的地的格式，然后发送出去。

参与者有：

- **辐条应用程序**：被集成的系统。每一个都只与代理交谈。
- **入站转换器**：把每一个应用程序的原生格式转换为代理的内部模型，常常是一个[规范数据模型](../规范数据模型/)。它们合在一起充当一个[规范化器](../规范化器/)。
- **路由规则**：为每一条消息决定哪些应用程序应当收到它。在内部，这些是[消息路由器](../消息路由器/)组件，常常是[基于内容的路由器](../基于内容的路由器/)和接收者列表规则。
- **出站转换器**：使用[消息转换器](../消息转换器/)组件，从内部模型转换为每一个接收者的格式。
- **代理运行时**：承载规则和转换器，管理通道，并提供监控和错误处理。

EIP 一书把消息代理呈现为一个架构模式，它把这些更小的路由和转换模式捆绑在一个枢纽之中。把它与三个邻居进行比较：

- （来自 POSA 系列书籍的）[代理者模式](../代理者模式/)架构模式是关于远程调用的：客户端通过代理调用服务，而代理者负责定位服务器。消息代理则是关于在应用程序之间路由异步消息的。
- 一个[消息总线](../消息总线/)是共享的基础设施，应用程序在其上就公共的通道、消息格式和命令达成一致，使它们可以在中间没有一个聪明的枢纽的情况下交谈。总线把约定推到边缘；代理则把智能保留在中心。
- 一个[发布-订阅通道](../发布-订阅通道/)让接收者通过订阅来选择它们听到什么。一个代理则根据中央的规则替它们做出决定。

## 结构

```mermaid
flowchart LR
    CRM[CRM] --> In1[Inbound translator]
    Orders[Order system] --> In2[Inbound translator]
    In1 --> Router{Routing rules}
    In2 --> Router
    Router --> Out1[Outbound translator]
    Router --> Out2[Outbound translator]
    Router --> Out3[Outbound translator]
    Out1 --> Billing[Billing]
    Out2 --> WMS[Warehouse]
    Out3 --> Reporting[Reporting]
    subgraph Broker[Message broker hub]
        In1
        In2
        Router
        Out1
        Out2
        Out3
    end
```

消息以每一个发送者的原生格式从左侧进入。入站转换器把它们转换为规范形式，路由规则挑选目的地，而出站转换器产生每一个接收者的格式。增加店面意味着一个入站转换器、也许一个出站转换器，以及几条路由规则。没有任何现有的应用程序需要改变。

## 示例

下面的代理是这样一个枢纽在应用程序一侧的核心。一个 `Transport` 接口代表底层的消息产品。路由规则是数据加上谓词，所以它们可以在一个文件中被列出、测试和评审。

```typescript
interface RawMessage {
  source: string;       // which application sent it
  contentType: string;  // "application/json", "text/x-fixed-width", ...
  body: string;
  headers: Record<string, string>;
}

interface Transport {
  subscribe(channel: string, handler: (message: RawMessage) => Promise<void>): void;
  send(channel: string, message: RawMessage): Promise<void>;
}

// Canonical model shared inside the hub.
type CanonicalEvent =
  | { kind: "CustomerChanged"; customerId: string; name: string; creditHold: boolean; region: string }
  | { kind: "OrderPlaced"; orderId: string; customerId: string; lines: { sku: string; quantity: number }[]; region: string };

interface Spoke {
  name: string;
  inboundChannel: string;
  outboundChannel: string;
  toCanonical?: (message: RawMessage) => CanonicalEvent;
  fromCanonical?: (event: CanonicalEvent) => RawMessage;
}

interface RoutingRule {
  name: string;
  matches: (event: CanonicalEvent) => boolean;
  destinations: string[];
}

class UnroutableMessageError extends Error {}

class MessageBroker {
  private readonly spokes = new Map<string, Spoke>();

  constructor(
    private readonly transport: Transport,
    private readonly rules: RoutingRule[],
    private readonly invalidChannel: string,
  ) {}

  register(spoke: Spoke): void {
    this.spokes.set(spoke.name, spoke);
    if (spoke.toCanonical) {
      this.transport.subscribe(spoke.inboundChannel, (message) => this.route(spoke, message));
    }
  }

  private async route(sender: Spoke, message: RawMessage): Promise<void> {
    let event: CanonicalEvent;
    try {
      event = sender.toCanonical!(message);
    } catch (error) {
      await this.transport.send(this.invalidChannel, { ...message, headers: { ...message.headers, error: String(error) } });
      return;
    }

    const destinations = new Set(this.rules.filter((r) => r.matches(event)).flatMap((r) => r.destinations));
    destinations.delete(sender.name); // never echo a message back to its sender
    if (destinations.size === 0) throw new UnroutableMessageError(`no route for ${event.kind} from ${sender.name}`);

    await Promise.all(
      [...destinations].map(async (name) => {
        const target = this.spokes.get(name);
        if (!target?.fromCanonical) throw new UnroutableMessageError(`destination ${name} is not registered`);
        const outbound = target.fromCanonical(event);
        outbound.headers["correlation-id"] = message.headers["correlation-id"] ?? crypto.randomUUID();
        await this.transport.send(target.outboundChannel, outbound);
      }),
    );
  }
}
```

对业务来说有趣的部分是规则表和转换器。仓库想要定长文本；报表想要 JSON；计费必须立即得知处于信用冻结状态的客户：

```typescript
declare const transport: Transport;

const rules: RoutingRule[] = [
  { name: "orders-to-fulfillment", matches: (e) => e.kind === "OrderPlaced", destinations: ["warehouse", "billing", "reporting"] },
  { name: "customer-to-orders", matches: (e) => e.kind === "CustomerChanged", destinations: ["orders", "reporting"] },
  { name: "credit-holds-to-billing", matches: (e) => e.kind === "CustomerChanged" && e.creditHold, destinations: ["billing"] },
];

const broker = new MessageBroker(transport, rules, "hub.invalid");

broker.register({
  name: "crm",
  inboundChannel: "crm.out",
  outboundChannel: "crm.in",
  toCanonical: (m) => {
    const c = JSON.parse(m.body) as { id: string; displayName: string; onHold: "Y" | "N"; territory: string };
    return { kind: "CustomerChanged", customerId: c.id, name: c.displayName, creditHold: c.onHold === "Y", region: c.territory };
  },
});

broker.register({
  name: "warehouse",
  inboundChannel: "wms.out",
  outboundChannel: "wms.in",
  fromCanonical: (e) => {
    if (e.kind !== "OrderPlaced") throw new UnroutableMessageError("warehouse accepts orders only");
    const lines = e.lines.map((l) => `${l.sku.padEnd(12)}${String(l.quantity).padStart(6, "0")}`).join("\n");
    return { source: "hub", contentType: "text/x-fixed-width", body: `ORD${e.orderId.padEnd(16)}\n${lines}`, headers: {} };
  },
});

broker.register({
  name: "reporting",
  inboundChannel: "reporting.out",
  outboundChannel: "reporting.in",
  fromCanonical: (e) => ({ source: "hub", contentType: "application/json", body: JSON.stringify(e), headers: {} }),
});
// orders and billing are registered the same way.
```

注意缺少了什么：CRM 不知道计费的存在，而仓库也不知道订单来自哪里。规则表同时也是集成全景的文档。

## 何时使用

- 你在集成许多应用程序，尤其是你无法修改的套装或遗留系统，而点对点的连接正在成倍增加。
- 应用程序使用不同的格式和协议，而你希望由一个地方来负责这些转换。
- 一个中央团队负责集成、监控和合规，并需要一个地方来查看和控制流程。
- 路由规则比应用程序变化得更频繁，例如随着地区、合作伙伴或子公司的增加。
- 你需要对每一条消息进行一致的横切处理：审计、无效消息处理以及重放。

## 何时不使用

- 你有少数几个由一个团队拥有、可以就事件格式达成一致的服务。一个[发布-订阅通道](../发布-订阅通道/)或者一个采用“聪明的端点和愚笨的管道”的[消息总线](../消息总线/)更简单。
- 许多自主的团队独立地发布。一个每一次变化都必须经过的中央枢纽会成为一个组织上的瓶颈。
- 你在少数几个流程上需要非常高的吞吐量或非常低的延迟。一条直接的通道可以避免额外的一跳以及转换的成本。
- 代理会开始持有业务逻辑（定价、资格、审批）。那属于应用程序，或者属于一个[流程管理器](../流程管理器/)。
- 你只需要远程调用的位置透明性。那是[代理者模式](../代理者模式/)架构模式，而不是这一个。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 把最多 n(n-1)/2 个点对点集成减少为 n 条通往枢纽的连接 | 枢纽是一个潜在的单点故障和吞吐量瓶颈 |
| 发送者和接收者彼此不认识 | 每一个流程都依赖于枢纽团队及其发布周期 |
| 路由和转换规则存在于一个可评审的地方 | 枢纽可能会长成一个庞大的、脆弱的逻辑仓库 |
| 集中的监控、审计和错误处理 | 每一条消息都多了一跳和额外的转换 |
| 新的应用程序可以接入，而无需修改现有的应用程序 | 规范模型会逐渐变成一种不适合任何系统的妥协 |

核心矛盾在于集中控制与团队自主性之间。一个枢纽给了你一个查看、治理和修改每一个集成的地方，而这恰恰是一个拥有许多套装应用程序的公司所需要的。当许多独立的团队构建它们自己的服务时，同一个枢纽就会变成一个变更请求的队列，以及一个倾倒逻辑的垃圾场。这就是微服务运动之所以偏爱“聪明的端点和愚笨的管道”的主要原因。在应用程序无法变聪明的地方使用一个代理，并让它保持轻薄。

## 实现要点

- **让枢纽保持无状态，并横向扩展它。** 以[竞争消费者](../竞争消费者/)的方式运行好几个从同一个入站通道读取的实例。把任何状态保存在消息系统或一个数据库中。
- **考虑一个分层的代理结构。** EIP 一书为大型的全景推荐了这种做法：每个业务部门或地区一个本地代理来路由本地流量，而一个更高层次的代理处理它们之间的流量，很像网络中的子网。
- **使用一个无效消息通道。** 转换失败的消息必须去往某个可见的地方，绝不能被悄无声息地丢弃（参见[无效消息通道](../无效消息通道/)）。
- **把规则表当作代码来对待。** 为它标注版本、评审它，并为每一条规则用样本消息测试它。
- **为规范模型标注版本。** 增加字段很容易；改变含义则不然。转换器让破坏性的变化变得可以挺过去，但前提是你审慎地标注版本。
- **不要让枢纽进行编排。** 路由和转换是它的工作。多步骤的业务流程属于一个流程管理器，而它完全可以运行在代理旁边。

## 已知应用

- 诸如 IBM Integration Bus（前身为 WebSphere Message Broker）、TIBCO 以及 Microsoft BizTalk Server 之类的集成代理，它们提供基于枢纽的路由和转换。
- Apache Camel 和 Spring Integration，常常被用来在 Java 中构建代理风格的枢纽。
- 诸如 Amazon EventBridge 之类的云事件路由器，其中中央规则匹配事件并把它们路由到目标，并且可以选择转换输入。
- Azure Logic Apps 的企业集成功能，它为企业对企业的消息提供模式映射和路由。

## 相关模式

- [代理者模式](../代理者模式/)：通过一个中介进行远程调用的架构模式；在精神上相关，在目的上不同。
- [消息总线](../消息总线/)：依靠共享的格式和通道而不是一个聪明的枢纽的替代方案。
- [消息路由器](../消息路由器/)：代理内部的路由构建块。
- [消息转换器](../消息转换器/)：代理内部的转换构建块。
- [规范数据模型](../规范数据模型/)：防止转换器成倍增加的共享内部模型。
- [基于内容的路由器](../基于内容的路由器/)：一个枢纽中最常见的路由规则种类。
- [发布-订阅通道](../发布-订阅通道/)：让接收者通过订阅来选择，而不是通过一条中央规则。
- [规范化器](../规范化器/)：把许多入站格式转换为一种，就像代理的入站一侧所做的那样。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。消息代理的原始目录条目。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Message Broker”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageBroker.html>
- Frank Buschmann、Regine Meunier、Hans Rohnert、Peter Sommerlad 和 Michael Stal，*Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*，Wiley，1996 年。描述了用于比较的代理者架构模式。
- James Lewis 和 Martin Fowler，“Microservices”，martinfowler.com，2014 年。把“聪明的端点和愚笨的管道”作为对中央集成枢纽的一种反应进行了讨论。<https://martinfowler.com/articles/microservices.html>
- Apache Camel 文档，“Message Broker”。<https://camel.apache.org/components/latest/eips/message-broker.html>
- Amazon Web Services，“What Is Amazon EventBridge?”，Amazon EventBridge 用户指南。<https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-what-is.html>
- Microsoft，“Publisher-Subscriber pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber>
- Wikipedia，“Message broker”。<https://en.wikipedia.org/wiki/Message_broker>
- Wikipedia，“Enterprise service bus”。<https://en.wikipedia.org/wiki/Enterprise_service_bus>
