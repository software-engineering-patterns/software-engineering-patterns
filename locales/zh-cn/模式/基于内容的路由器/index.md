---
title: 基于内容的路由器
slug: 基于内容的路由器
category: enterprise-integration
kind: pattern
summary: 检查每一条消息，并根据消息所包含的内容，把它发送到几个输出通道中的恰好一个。
aliases:
  - 内容路由器
  - 选择
  - Content Router
  - Choice
tags:
  - messaging
  - integration
  - routing
related:
  - 消息路由器
  - 消息过滤器
  - 动态路由器
  - 接收者列表
  - 路由单
  - 选择性消费者
  - 无效消息通道
  - 规则引擎
---
# 基于内容的路由器

## 概要

基于内容的路由器读取每一条传入的消息，评估它的内容（消息体字段、消息头，或者两者），并把消息转发到几个输出通道之一。发送者发布到单个通道，不需要知道哪一个系统处理哪一种情况。路由决策存在于一个你可以阅读、测试和修改的地方。

## 别名

内容路由器（Content Router）；在好几个集成框架中称为“选择”（choice）；在一般的网络和中间件术语中称为[基于内容的路由](https://en.wikipedia.org/wiki/Content-based_routing)。

## 意图

通过把“谁来处理这条消息？”这一决策从发送者中移出，放进一个根据消息内容做出决定的专门组件中，把发送者与接收者的集合解耦。

## 问题

一家网上零售商通过一个结账服务接受订单，但通过三个截然不同的系统来履行它们。在国内发货的实物商品去往主仓库管理系统。国际发货去往一个处理清关的第三方物流伙伴。礼品卡和软件许可证去往一个从不碰触箱子的数字履约服务。

结账服务的第一个版本只是用 `if` 语句调用所有这三个系统：检查购物车，然后调用正确的 API。后来，危险品（锂电池）需要一个单独的承运商。再后来，一个市场计划为由第三方卖家履约的订单增加了第四个系统。每一次变化都意味着要编辑并重新部署结账服务，而这个服务真正的工作是收取付款和确认订单。结账团队成为了每一个履约决策的瓶颈，而“这个订单去往哪里”的逻辑散落在三个地方的 `if` 语句之中。

你希望结账服务只发布一次“一个订单已下达”，并希望由别的东西来决定它去往哪里。

## 背景与制约因素

- **发送者不应当知道接收者的拓扑。** 一个发送者所知道的每一个接收者都是一个随着业务而变化的耦合点。
- **每一条消息都必须恰好被处理一次。** 对于订单来说，把一份副本发送给两个履约系统就会发出两个包裹。
- **路由规则会变化。** 新的产品、地区和合作伙伴会定期出现，而你希望这些变化发生在一个小小的地方。
- **决策依赖于消息中的数据。** 驱动选择的是国家、产品类型、客户等级或金额，而不仅仅是消息类型。
- **未知的情况绝不能消失。** 一条不匹配任何规则的消息是一个缺陷或一个新的业务情形，绝不是某样可以悄无声息地丢弃的东西。
- **路由应当是廉价的。** 路由器位于每一条消息的路径上，所以它必须很快，并且不能为每一个决策都进行缓慢的查找。

## 解决方案

在发送者的通道与接收者的通道之间插入一个路由器。对于每一条消息，路由器评估一份有序的条件列表（关于消息的[谓词](https://en.wikipedia.org/wiki/Predicate_(mathematical_logic))），并把消息转发到第一个匹配的条件所对应的通道。如果没有任何条件匹配，它就把消息发送到一个默认通道或一个[无效消息通道](../无效消息通道/)。

参与者有：

- **输入通道**：发送者发布到的地方，它们并不知道下游的分流。
- **路由器**：持有规则，评估它们，并进行转发。它不修改消息，也不在消息之间持有状态。
- **规则**：有序的谓词，每一个都与一个目的地配对。规则是代码、配置或者一张表中的条目。
- **输出通道**：每个目的地一个，每一个都由拥有那种情形的系统来消费。
- **默认通道或无效通道**：捕获那些没有任何规则认领的消息。

基于内容的路由器是一种特定的[消息路由器](../消息路由器/)。它的兄弟们各自只在一个维度上有所不同：

- 一个[消息过滤器](../消息过滤器/)只有一个输出，要么转发，要么丢弃。
- 一个[接收者列表](../接收者列表/)把一条消息同时发送到好几个目的地。
- 一个[动态路由器](../动态路由器/)的规则由接收者在运行时通过一个控制通道进行修改。
- 一个[选择性消费者](../选择性消费者/)把决策移到接收者那里，每一个接收者从一个共享通道中挑选它想要的消息。

## 结构

```mermaid
flowchart LR
    C[Checkout] --> IN[(orders.placed)]
    IN --> R{Content-Based Router}
    R -->|all items digital| D[(fulfillment.digital)]
    R -->|contains hazmat| H[(fulfillment.hazmat)]
    R -->|destination not US| I[(fulfillment.international)]
    R -->|domestic, physical| W[(fulfillment.warehouse)]
    R -->|no rule matched| X[(orders.unroutable)]
```

结账服务把每一个订单发布到一个通道。路由器按顺序测试规则，并把每一个订单转发到恰好一个输出。规则的顺序很重要：一个包含电池的国际订单必须去往危险品承运商，所以那条规则排在国际规则之前。任何意外的东西都会落到一个有人监控的通道上。

## 示例

这个路由器使用一张有序的规则表。每一条规则都有一个用于日志和指标的名称、一个谓词和一个目的地。路由器是无状态的，除了通道名称之外，它对具体的履约系统一无所知。

```typescript
interface OrderLine {
  sku: string;
  quantity: number;
  kind: "physical" | "digital";
  hazardClass?: string; // for example "UN3481" for lithium-ion batteries
}

interface OrderPlaced {
  orderId: string;
  shipTo?: { country: string; postalCode: string };
  lines: OrderLine[];
  sellerId?: string; // set for marketplace orders
}

interface Message<T> {
  headers: Record<string, string>;
  body: T;
}

interface Channel<T> {
  readonly name: string;
  send(message: Message<T>): Promise<void>;
}

export interface Route<T> {
  name: string;
  matches: (message: Message<T>) => boolean;
  to: Channel<T>;
}

export class ContentBasedRouter<T> {
  constructor(
    private readonly routes: readonly Route<T>[],
    private readonly unroutable: Channel<T>,
    private readonly onRouted?: (routeName: string, message: Message<T>) => void,
  ) {}

  async route(message: Message<T>): Promise<string> {
    const route = this.routes.find((r) => r.matches(message));
    if (!route) {
      await this.unroutable.send({
        ...message,
        headers: { ...message.headers, "x-routing-failure": "no matching route" },
      });
      this.onRouted?.("unroutable", message);
      return "unroutable";
    }
    await route.to.send(message);
    this.onRouted?.(route.name, message);
    return route.name;
  }
}
```

这些规则读起来就像产生它们的那场业务讨论。每一个谓词都是一个小小的纯函数，这使得这张表无需代理就很容易进行单元测试。

```typescript
const isDigitalOnly = (o: OrderPlaced) => o.lines.every((l) => l.kind === "digital");
const hasHazmat = (o: OrderPlaced) => o.lines.some((l) => l.hazardClass !== undefined);
const isInternational = (o: OrderPlaced) => o.shipTo !== undefined && o.shipTo.country !== "US";
const isMarketplace = (o: OrderPlaced) => o.sellerId !== undefined;

const fulfillmentRouter = new ContentBasedRouter<OrderPlaced>(
  [
    { name: "digital", matches: (m) => isDigitalOnly(m.body), to: channel("fulfillment.digital") },
    { name: "marketplace", matches: (m) => isMarketplace(m.body), to: channel("fulfillment.marketplace") },
    { name: "hazmat", matches: (m) => hasHazmat(m.body), to: channel("fulfillment.hazmat") },
    { name: "international", matches: (m) => isInternational(m.body), to: channel("fulfillment.international") },
    { name: "warehouse", matches: (m) => m.body.shipTo !== undefined, to: channel("fulfillment.warehouse") },
  ],
  channel("orders.unroutable"),
  (routeName) => metrics.increment("orders.routed", { route: routeName }),
);

subscribe<OrderPlaced>("orders.placed", (message) => fulfillmentRouter.route(message).then(() => undefined));

declare function channel<T>(name: string): Channel<T>;
declare function subscribe<T>(name: string, handler: (message: Message<T>) => Promise<void>): void;
declare const metrics: { increment(name: string, tags: Record<string, string>): void };
```

这样一张表让评审变得容易：增加一个地区只是一个条目，重新排序在一个差异中清晰可见，而一个测试可以为每一条规则断言“这个样本订单去往危险品”。还要注意路由器不做的事情：它不会拆分一个混合了数字商品行和实物商品行的订单。如果那成了一项需求，就在路由器前面放一个[拆分器](../拆分器/)，并分别路由每一个部分。

## 何时使用

- 一个逻辑上的消息流必须根据它的内容由不同的系统来处理。
- 发送者应当不知道存在多少个接收者，以及职责是如何在它们之间划分的。
- 每一条消息都必须去往恰好一个目的地。
- 路由规则足够稳定，可以存在于你所部署的代码或配置之中，而你希望它们在一个地方清晰可见。
- 你在集成那些无法自行过滤的遗留系统或第三方系统。

## 何时不使用

- 仅凭消息类型就能决定目的地。按类型分开的通道（[数据类型通道](../数据类型通道/)）比一个路由器更简单。
- 好几个接收者需要同一条消息。转而使用一个[接收者列表](../接收者列表/)或一个发布-订阅通道。
- 接收者想要独立地选择接收消息，而代理支持订阅过滤器。一个[选择性消费者](../选择性消费者/)或者代理端的过滤可以避免一个中央组件。
- 接收者在运行时来来去去，并且必须宣告它们处理什么。一个[动态路由器](../动态路由器/)比重新部署规则表更合适。
- 路由逻辑需要那些不在消息中的数据，例如一位客户的信用状态。先扩充消息（[内容扩充器](../内容扩充器/)），而不是让路由器去调用其他服务。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 发送者与接收者拓扑解耦 | 路由器必须知道每一个目的地及其规则 |
| 路由逻辑存在于一个可测试的地方 | 增加一个接收者意味着要修改路由器 |
| 每一条消息都去往恰好一个处理者 | 路由器成为每个团队都会碰触的共享组件 |
| 规则可以排序以表达优先级 | 重叠的规则依赖于顺序，而这很容易出错 |
| 无法路由的消息会出现在一个专门的通道上 | 增加了一跳延迟，以及又一个需要部署和监控的东西 |

核心矛盾在于中央的知识与分散的所有权之间。基于内容的路由器高效并且容易推理，因为它知道关于谁处理什么的一切。而同样的知识也让它成为一个协调点：每一个新的接收者都需要修改路由器。对于少数几个稳定的目的地来说，这是一笔好交易。当目的地成倍增加或者每周都在变化时，就把决策向外推，要么推给接收者（选择性消费者），要么推给一个由接收者自己维护规则的路由器（动态路由器）。

## 实现要点

- **始终要有一个默认值。** 一个显式的无法路由通道会把规则中的缺口变成可见的工作项。
- **让顺序显式化。** 使用首次匹配语义，并把规则保存在一个有序列表中。如果规则必须是互斥的，就测试没有任何样本消息会同时匹配两条规则。
- **让谓词保持纯粹和快速。** 不进行网络调用，不进行数据库查找。如果一个决策需要外部数据，就在管道中更早的地方扩充消息。
- **在可能的情况下基于消息头进行路由。** 基于消息头的路由避免了反序列化消息体，并且即使在消息体被加密或者格式未知时也能工作。一个[格式指示符](../格式指示符/)是一个常见的路由键。
- **不要在路由器中进行转换。** 一个同时还重塑消息的路由器是两个组件合二为一。转而在输出通道上放一个[消息转换器](../消息转换器/)。
- **为每一条路线发出一个指标。** 路线计数是一个廉价的业务仪表盘，并且在一条规则不再匹配时提供早期预警。
- **只有对于由非开发人员拥有的、复杂而频繁变化的规则，才考虑[规则引擎](../规则引擎/)。** 对于大多数团队来说，一张带有测试的代码表更容易安全地修改。

## 已知应用

- Apache Camel 用它的 Choice EIP（`choice().when(...).otherwise(...)`）实现了这个模式。
- Spring Integration 提供了基于负载类型、消息头值和表达式的路由器。
- RabbitMQ 的 direct、topic 和 headers 交换器根据路由键或消息头的值把消息路由到队列。
- Amazon EventBridge 规则把事件与 JSON 事件模式进行匹配，并把匹配的事件发送到目标。
- Azure Logic Apps 以及类似的集成平台提供了按内容路由消息的条件和 switch 动作。

## 相关模式

- [消息路由器](../消息路由器/)：一般性的模式；基于内容的路由器根据消息的内容做出选择。
- [消息过滤器](../消息过滤器/)：只有一个输出的路由器，要么转发，要么丢弃。
- [动态路由器](../动态路由器/)：一个其规则由接收者在运行时更新的基于内容的路由器。
- [接收者列表](../接收者列表/)：把一条消息发送到许多个而不是一个目的地。
- [选择性消费者](../选择性消费者/)：把路由决策移到每一个接收者那里。
- [路由单](../路由单/)：把一系列目的地附加到消息上，而不是一跳一跳地做出决定。
- [无效消息通道](../无效消息通道/)：不匹配任何规则的消息应当去往的地方。
- [规则引擎](../规则引擎/)：当路由规则的规模超出代码所能承载时的一个选项。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> 把基于内容的路由器定义为一个核心的路由模式。
- Gregor Hohpe，“Content-Based Router”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/ContentBasedRouter.html>
- Gregor Hohpe，“Message Router”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageRouter.html>
- Apache Camel 文档，“Choice”。<https://camel.apache.org/components/latest/eips/choice-eip.html>
- Spring Integration 参考文档，“Routers”。<https://docs.spring.io/spring-integration/reference/router.html>
- RabbitMQ 文档，“Exchanges”。<https://www.rabbitmq.com/docs/exchanges>
- Amazon Web Services，“Amazon EventBridge event patterns”，Amazon EventBridge 用户指南。<https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-event-patterns.html>
- Claus Ibsen 和 Jonathan Anstey，*Camel in Action*，第 2 版，Manning，2018 年。
- Wikipedia，“Content-based routing”。<https://en.wikipedia.org/wiki/Content-based_routing>
