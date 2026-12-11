---
title: 选择性消费者
slug: 选择性消费者
category: enterprise-integration
kind: pattern
summary: 一个在消息属性之上声明条件的消费者，使消息系统从一个共享的通道中只投递它想要的消息。
aliases:
  - 消息选择器
  - 订阅过滤器
  - Message Selector
  - Subscription Filter
tags:
  - messaging
  - filtering
  - routing
  - integration
  - eip
related:
  - 消息过滤器
  - 基于内容的路由器
  - 数据类型通道
  - 发布-订阅通道
  - 竞争消费者
  - 持久订阅者
  - 消息分发器
  - 消息过期
---
# 选择性消费者

## 概要

选择性消费者使用一个关于生产者所设置的消息头值的表达式，告诉消息系统它想要哪些消息，并且只接收那些消息。好几个消费者可以共享一个通道，每一个都看到属于它自己的那一部分。当由代理来评估选择时，不想要的消息根本就不会跨越网络到达消费者。

## 别名

消息选择器（Message Selector，Jakarta Messaging，即原 JMS 的术语，也是 Enterprise Integration Patterns 网站上这个模式的页面名称）。在云代理中称为订阅过滤器或过滤策略。

## 意图

让一个消费者从一个承载着更广泛混合消息的通道中只接收与它的条件相匹配的消息，而不需要为每一种条件组合都准备一个单独的通道。

## 问题

一家零售商把每一个订单都发布到一个 `orders` 主题上。三个团队关心这些订单中的某些子集：

- 欧洲配送中心想要发往欧盟的订单。
- 欺诈审核想要超过 1,000 美元的订单，以及每一个市场平台订单，无论其金额如何。
- 礼品包装服务想要带有礼品选项的订单。

第一种做法让每一个团队都订阅所有的东西。每一个服务都接收完整的订单洪流，反序列化每一个负载，检查几个字段，然后丢弃它所接收到的东西中的 80% 到 95%。欧洲服务在为它从未使用过的美国订单支付跨区域带宽费用。后来，订单消息体中的一次模式变化弄坏了礼品包装服务的解析器，尽管礼品订单并没有变化，因为它必须解析每一条消息才能找到它想要的那几条。

另一种做法是为每一种兴趣创建一个通道（`orders-eu`、`orders-high-value`、`orders-marketplace`、`orders-gift`），这把问题推给了订单服务，它现在必须了解每一个消费者的兴趣，并把每一个订单发布到好几个地方。而且欺诈审核的兴趣是两个条件的组合，无法整齐地映射到一个通道上。

## 背景与制约因素

- **消费者想要子集。** 兴趣往往比你会合理创建的任何通道都更狭窄。
- **兴趣会重叠和变化。** 一个订单可能对好几个团队都很重要，而团队会在不询问生产者的情况下增加条件。
- **生产者应当保持不知情。** 订单服务应当发布关于订单的事实，而不是维护一份谁想要什么的列表。
- **浪费是真实存在的。** 投递消息只是为了丢弃它们，会消耗带宽、CPU，而在按量计费的服务上还会消耗金钱。
- **通道的蔓延同样有代价。** 每一个额外的通道都需要命名、权限、监控，以及一个记得它为什么存在的人。
- **选择器只能看到消息头。** 代理通常在属性而不是消息体上评估过滤器，所以生产者必须把正确的字段提升出来。

## 解决方案

让生产者把选择值作为属性附加到每一条消息上，并让每一个消费者注册一个选择器：一个关于这些属性的谓词。消息系统评估选择器，并只把匹配的消息投递给那个消费者。Hohpe 和 Woolf 识别出三个部分：设置选择值的指定生产者；选择值本身；以及只接收满足其条件的消息的选择性消费者。

不匹配的消息会发生什么取决于通道：

- **在一个[发布-订阅通道](../发布-订阅通道/)上**，每一个订阅者都得到它自己的副本，而一个不匹配的副本只是不会被投递给那个订阅者。这是常见而安全的情况。
- **在一个[点对点通道](../点对点通道/)上**，好几个选择性消费者实际上变成了只为匹配的消息而竞争的[竞争消费者](../竞争消费者/)。一条没有与任何消费者匹配的消息会无限期地留在队列上，或者直到[消息过期](../消息过期/)把它移除。要设计好选择器，使每一个有效的选择值都有一个接收者。

准确地区分它的邻居会有所帮助。一个[消息过滤器](../消息过滤器/)是管道中的一个组件，它为下游的所有人丢弃不匹配的消息。一个[基于内容的路由器](../基于内容的路由器/)集中地把每一条消息发送到好几个通道中的一个，并且必须知道所有的目的地。一个选择性消费者让通道保持共享，并把选择放在每一个消费者那里，所以增加一个带有新条件的新消费者不会碰触任何现有的组件。

参与者有：

- **指定生产者**：把选择值设置为消息属性。
- **通道**：一个其代理可以评估选择器的主题或队列。
- **选择器**：一个关于消息属性的表达式，常常采用 [SQL](https://en.wikipedia.org/wiki/SQL) 的一个子集。
- **选择性消费者**：注册选择器，并只接收匹配的消息。

## 结构

```mermaid
flowchart LR
    O[Order service] -->|"properties: region, totalCents, channel, gift"| T[[orders topic]]
    T -->|"region = 'EU'"| S1[(fulfillment-eu)]
    T -->|"totalCents >= 100000 OR channel = 'marketplace'"| S2[(fraud-review)]
    T -->|"gift = TRUE"| S3[(gift-wrapping)]
    S1 --> C1[EU fulfillment]
    S2 --> C2[Fraud review]
    S3 --> C3[Gift wrapping]
```

订单服务发布一次，带着从订单中复制过来的几个属性。每一个订阅都携带着一条由代理评估的过滤规则。一条消息会落入每一个它与其规则相匹配的订阅中，而不会落入其他任何订阅。消费者永远看不到它们没有要求的订单。

## 示例

这个示例通过 `@azure/service-bus` SDK 使用 Azure Service Bus 主题。生产者把选择值提升为应用程序属性；每一个团队用一个 SQL 过滤器创建它的订阅；然后消费者只接收匹配的订单。

```typescript
import { ServiceBusClient, ServiceBusAdministrationClient } from "@azure/service-bus";

interface Order {
  orderId: string;
  shipTo: { country: string; region: "EU" | "NA" | "APAC" };
  totalCents: number;
  salesChannel: "web" | "app" | "marketplace";
  giftOptions?: { wrap: boolean; message?: string };
}

const connectionString = process.env.SERVICEBUS_CONNECTION_STRING!;
const TOPIC = "orders";

// Specifying producer: copy the selection values into properties.
export async function publishOrder(client: ServiceBusClient, order: Order): Promise<void> {
  const sender = client.createSender(TOPIC);
  try {
    await sender.sendMessages({
      messageId: order.orderId,
      subject: "OrderPlaced",
      contentType: "application/json",
      body: order,
      applicationProperties: {
        region: order.shipTo.region,
        totalCents: order.totalCents,
        channel: order.salesChannel,
        gift: order.giftOptions?.wrap ?? false,
      },
    });
  } finally {
    await sender.close();
  }
}

// Each consumer owns its selector. Creating the subscription with the rule
// avoids a window where the default "accept everything" rule applies.
export async function ensureSelectiveSubscription(
  admin: ServiceBusAdministrationClient,
  subscription: string,
  sqlExpression: string,
): Promise<void> {
  if (await admin.subscriptionExists(TOPIC, subscription)) return;
  await admin.createSubscription(TOPIC, subscription, {
    maxDeliveryCount: 10,
    defaultRuleOptions: { name: "selector", filter: { sqlExpression } },
  });
}

// Usage: the fraud-review service.
const admin = new ServiceBusAdministrationClient(connectionString);
await ensureSelectiveSubscription(
  admin,
  "fraud-review",
  "totalCents >= 100000 OR channel = 'marketplace'",
);

const client = new ServiceBusClient(connectionString);
const receiver = client.createReceiver(TOPIC, "fraud-review");

receiver.subscribe(
  {
    async processMessage(message) {
      const order = message.body as Order;
      console.log(`review order ${order.orderId}: ${order.totalCents} via ${order.salesChannel}`);
      // Returning normally completes the message; throwing abandons it for redelivery.
    },
    async processError(args) {
      console.error("fraud-review receiver error", args.error);
    },
  },
  { maxConcurrentCalls: 8 },
);
```

欺诈审核服务用一行代码声明了它的兴趣，永远看不到一个 20 美元的网站订单。欧洲配送服务会调用 `ensureSelectiveSubscription(admin, "fulfillment-eu", "region = 'EU'")` 并运行它自己的接收者。只有在需要一个新的选择值时订单服务才会改变，而不是在一个新的消费者到来时。

在代理无法过滤的地方，例如 Apache Kafka，你仍然可以在客户端应用这个模式：读取每一条记录，在解析消息体之前根据消息头检查选择器，并跳过不匹配的记录，同时仍然提交它们的偏移量。你保留了解耦，但要付出带宽的代价。

## 何时使用

- 好几个消费者需要一个流的不同的、可能相互重叠的子集，而这些子集可以用几个属性来表达。
- 消费者的兴趣比生产者变化得更频繁，而你想在不修改生产者或创建通道的情况下增加条件。
- 投递不想要的消息代价高昂：跨区域带宽、按量计费的读取，或者缓慢的消费者。
- 代理支持服务器端的选择器（Jakarta Messaging 选择器、Service Bus 规则、Amazon SNS 过滤策略、Google Cloud Pub/Sub 过滤器、RabbitMQ 主题绑定）。
- 在一个队列上，你有一个小的、封闭的选择值集合，并且每一个值都有一个消费者，例如一个只读取测试消息的测试环境。

## 何时不使用

- 子集是稳定的、数量很少的，并且对应于不同的消息类型。每种类型一个[数据类型通道](../数据类型通道/)更清晰，也更容易监控。
- 选择依赖于消息体、复杂的逻辑或外部数据。代理在属性上进行过滤；使用一个[基于内容的路由器](../基于内容的路由器/)或者在消费者中进行过滤。
- 在一个点对点队列上，某些选择值可能没有消费者。那些消息会在无人察觉的情况下堆积起来；转而显式地对它们进行路由。
- 选择是一条核心的业务规则（“高价值订单交给欺诈审核”），它应当存在于一个可审计的地方，而不是存在于一个订阅者的配置之中。
- 你需要每一条消息最终都恰好由一个进程中好几个专门化处理器中的一个来处理。一个[消息分发器](../消息分发器/)在接收之后带着对消息体的完全访问做出决定。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 消费者只接收它们想要的东西；更少的带宽和解析 | 生产者必须把选择值提升为属性，并保持它们的准确 |
| 增加一个带有新条件的消费者不需要修改生产者或通道 | 选择器是分散在各个消费者中的配置，更难审计 |
| 通道比每种兴趣一个通道更少 | 代理端的过滤会消耗代理的 CPU；复杂的选择器会降低吞吐量 |
| 重叠的兴趣在主题上是自然而然的 | 在队列上，不匹配的消息可能会悄无声息地堆积起来 |
| 消费者不受它们跳过的消息中的消息体模式变化的影响 | 选择器语言是特定于供应商的，并且仅限于属性 |

核心矛盾在于去中心化的选择与集中的可见性之间。选择性消费者让每一个团队表达它自己的兴趣，这在组织上可以扩展，并让生产者保持简单。代价是“谁接收什么”不再被写在一个地方，而选择器中的一个笔误会悄无声息地丢弃消息，而不是引发一个错误。让选择器保持简单，把它们与消费者的代码一起进行版本管理，并在订阅的消息数量看起来不对时发出告警。

## 实现要点

- **提升一个小的、稳定的属性集合。** 把它们当作消息契约的一部分，与模式一起记录在文档中。避免提升那些可能会被重命名的字段。
- **在队列上检查不匹配的消息。** 如果你在一个点对点通道上使用选择器，就增加一个兜底的消费者、一个过期时间，或者一项对旧消息的定期检查。
- **留意默认规则。** 有些代理会创建一个带有接受一切的过滤器的订阅；要原子地创建选择器，或者立即删除默认规则。
- **留意类型强制转换。** 根据代理的不同，选择器语言会严格地或宽松地比较类型。一个以字符串形式发送的数字可能会悄无声息地无法匹配 `totalCents >= 100000`。
- **针对真实的样本测试选择器。** 保留一组有代表性的消息，并断言每一条消息会到达哪些订阅。
- **在可用的地方优先使用代理端的过滤。** 客户端的选择提供了同样的解耦，但没有节省开销。

## 已知应用

- Jakarta Messaging 消息选择器在消息头和属性之上使用 SQL-92 条件表达式的一个子集。
- Azure Service Bus 主题订阅使用 SQL 过滤器和关联过滤器。
- Amazon SNS 订阅过滤策略选择哪些消息到达每一个已订阅的队列或端点。
- Google Cloud Pub/Sub 订阅可以按消息属性进行过滤。
- RabbitMQ 的主题交换器和消息头交换器让每一个队列的绑定选择它接收哪些消息。
- Apache ActiveMQ 和 Apache Camel 实现了 JMS 风格的选择器。

## 相关模式

- [消息过滤器](../消息过滤器/)：在一个管道中丢弃不匹配的消息；选择性消费者按消费者进行选择，而不会为其他人移除消息。
- [基于内容的路由器](../基于内容的路由器/)：集中地路由到单独的通道，决策的位置恰好相反。
- [数据类型通道](../数据类型通道/)：每种类型单独的通道；常常是更简单的替代方案。
- [发布-订阅通道](../发布-订阅通道/)：选择性消费者最安全的通道。
- [竞争消费者](../竞争消费者/)：一个队列上的选择性消费者会变成的东西。
- [持久订阅者](../持久订阅者/)：常常与之结合使用，使一个经过过滤的订阅在消费者离线时保留消息。
- [消息分发器](../消息分发器/)：在接收之后，在消费者内部选择一个处理器。
- [消息过期](../消息过期/)：清理那些没有任何选择器匹配的消息。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。第 10 章“Messaging Endpoints”。
- Gregor Hohpe 和 Bobby Woolf，“Selective Consumer”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageSelector.html>
- Microsoft，“Topic filters and actions”，Azure Service Bus 文档。<https://learn.microsoft.com/en-us/azure/service-bus-messaging/topic-filters>
- Amazon Web Services，“Amazon SNS message filtering”，Amazon SNS 开发人员指南。<https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html>
- Google Cloud，“Filter messages from a subscription”，Pub/Sub 文档。<https://cloud.google.com/pubsub/docs/subscription-message-filter>
- RabbitMQ，“Topics”教程（JavaScript）。<https://www.rabbitmq.com/tutorials/tutorial-five-javascript>
- Apache ActiveMQ Classic 文档，“Selectors”。<https://activemq.apache.org/components/classic/documentation/selectors>
- Apache Camel 文档，“Selective Consumer”。<https://camel.apache.org/components/latest/eips/selective-consumer.html>
- Jakarta EE，“Jakarta Messaging”规范。<https://jakarta.ee/specifications/messaging/>
- Wikipedia，“Publish-subscribe pattern”。<https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern>
