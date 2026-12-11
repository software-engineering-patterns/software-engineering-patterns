---
title: 持久订阅者
slug: 持久订阅者
category: enterprise-integration
kind: pattern
summary: 一种在订阅者断开连接期间由消息系统保持存活的订阅，它保存已发布的消息，并在订阅者重新连接时投递它们。
aliases:
  - 持久订阅
  - 持久会话
  - Durable Subscription
  - Persistent Session
tags:
  - messaging
  - publish-subscribe
  - reliability
  - integration
  - eip
related:
  - 发布-订阅通道
  - 可靠投递
  - 消息过期
  - 点对点通道
  - 事件驱动消费者
  - 幂等接收者
  - 死信通道
  - 事件溯源
---
# 持久订阅者

## 概要

持久订阅者是一个[发布-订阅通道](../发布-订阅通道/)的订阅者，它的订阅比它的连接存活得更久。当订阅者因为一次部署、一次崩溃或者一次网络分区而离线时，消息系统会继续代表它存储发布到通道上的消息。当订阅者重新连接时，它会按顺序收到它错过的一切，就好像它从未离开过一样。

## 别名

持久订阅（Durable Subscription）。[MQTT](https://en.wikipedia.org/wiki/MQTT) 把对应的概念称为持久会话（persistent session）。在诸如 Apache Kafka 之类基于日志的代理中，一个带有已提交偏移量的消费者组扮演着同样的角色。

## 意图

通过让消息系统为订阅保留那些在订阅者未连接期间发布的消息，直到订阅者回来，防止订阅者错过这些消息。

## 问题

一个在线商品目录在商家每次修改价格时发布一个 `PriceChanged` 事件。好几个服务订阅了它：搜索索引器在搜索索引中更新价格，店面缓存使商品页面失效，而一个实时运营仪表盘显示一个最近变化的滚动条。

在一个星期二的早上，搜索索引器被重新部署了。部署花了四分钟，在此期间商家修改了 2,300 个价格。这个订阅是一个普通的、以连接为范围的订阅：当索引器断开连接时，代理就忘记了它的存在，而这 2,300 个事件被投递给了缓存和仪表盘，却没有代表索引器投递给任何人。在接下来的一周里，直到一次夜间的全量重新索引追赶上来之前，搜索打折商品的客户看到的都是旧价格，有些人在搜索中看到的商品比在商品页面上更便宜。

代理是有这些消息的；只是发布-订阅的语义说的是“投递给当前的订阅者”，而在那四分钟里，索引器并不是一个当前的订阅者。另一方面，仪表盘确实并不在乎错过的事件：一个显示四分钟之前价格变化的滚动条毫无用处。

## 背景与制约因素

- **订阅者会离线。** 部署、崩溃、扩缩事件和网络问题都会让一个订阅者短暂地缺席。
- **有些订阅者需要每一条消息。** 索引器、读模型、审计跟踪和集成必须看到完整的流才能保持正确。
- **有些订阅者则不需要。** 实时仪表盘和缓存可以容忍缺口，而向它们重放旧消息是一种浪费。
- **存储是有限的。** 如果一个持久订阅者永远不回来，代理就会不断地为它积累消息。
- **生产者不应当关心。** 商品目录应当只发布一次，而不需要追踪哪些订阅者在线。
- **重放会产生突发流量。** 一个在一小时之后重新连接的订阅者会一下子面对一小时的积压。

## 解决方案

让订阅本身成为消息系统中的一个持久对象，用一个稳定的名称而不是用一个连接来标识它。当订阅者连接时，它挂接到它的具名订阅上。当它断开连接时，订阅仍然存在，而代理会继续存储每一条与它匹配的消息。当订阅者用同样的名称重新挂接时，代理会先投递存储的消息，然后是实时的消息。

Hohpe 和 Woolf 是这样表述的：这个模式让“消息系统保存在订阅者断开连接期间发布的消息”。他们还强调，在订阅者连接期间，持久性不会改变任何东西；区别完全在于代理在缺口期间的行为。

要小心地把它与[可靠投递](../可靠投递/)区分开来。可靠投递把消息持久化到磁盘上，使一次代理崩溃不会丢失它们。一个持久订阅让一个订阅保持存活，使一个订阅者的缺席不会丢失它们。你通常两者都需要：在一个把所有东西都保存在内存中的代理上，一个持久订阅可以挺过一次订阅者的重启，却挺不过一次代理的重启。

在底层，许多代理把一个持久订阅实现为每个订阅一个隐藏的队列：主题把每一条消息复制到每一个订阅的队列中，而每一个订阅者像对待一个[点对点通道](../点对点通道/)一样消费它自己的队列。基于日志的代理则保留一个共享的日志，并为每个订阅存储一个位置（偏移量），所以“持久”意味着“记得你上次在哪里”，而保留期限受时间或大小的限制，而不是按订阅者来限制。

参与者有：

- **发布者**：向主题发布，并不知道谁已连接。
- **持久订阅**：代理中的一个具名的、持久的实体，它积累消息或追踪一个位置。
- **订阅者**：用订阅的名称进行连接，进行消费和确认。
- **保留策略**：限制代理为一个缺席的订阅者存储多少消息或者存储多长时间。

## 结构

```mermaid
sequenceDiagram
    participant P as Catalog service
    participant T as Topic
    participant S as search-indexer subscription
    participant I as Search indexer
    I->>S: attach (subscription name)
    P->>T: PriceChanged #1
    T->>S: store
    S->>I: deliver #1
    I-->>S: ack
    Note over I: indexer redeploys, disconnected
    P->>T: PriceChanged #2, #3
    T->>S: store #2, #3
    I->>S: attach again (same name)
    S->>I: deliver #2, #3
    I-->>S: ack
```

订阅独立于订阅者的连接。消息 #2 和 #3 是在索引器离开期间发布的；订阅存储了它们，而当索引器以同样的名称重新挂接时，它会在任何新消息之前收到它们。

## 示例

这个示例通过 `amqplib` 使用 RabbitMQ。在 RabbitMQ 中，一个持久订阅是一个绑定到交换器的、具名的持久队列；一个非持久订阅是一个由服务器命名的独占队列，它会随着它的连接一起消失。代码展示了两者，因为商品目录两者都需要。

```typescript
import amqp from "amqplib";
import type { Channel, ConsumeMessage } from "amqplib";

const EXCHANGE = "catalog.price-changed";

interface PriceChanged {
  eventId: string;
  sku: string;
  priceCents: number;
  currency: string;
  changedAt: string;
}

async function declareTopic(channel: Channel): Promise<void> {
  await channel.assertExchange(EXCHANGE, "fanout", { durable: true });
}

// Durable: the queue survives disconnects and broker restarts, and is removed
// only if no consumer has used it for 7 days.
export async function durableSubscribe(
  channel: Channel,
  subscriptionName: string,
  handle: (event: PriceChanged) => Promise<void>,
): Promise<void> {
  await declareTopic(channel);
  const { queue } = await channel.assertQueue(subscriptionName, {
    durable: true,
    exclusive: false,
    autoDelete: false,
    expires: 7 * 24 * 60 * 60 * 1000,
    maxLength: 500_000,
    deadLetterExchange: "catalog.dlx",
  });
  await channel.bindQueue(queue, EXCHANGE, "");
  await channel.prefetch(50);
  await channel.consume(queue, (msg) => void handleDelivery(channel, msg, handle), { noAck: false });
}

// Non-durable: the queue exists only while this connection is open.
export async function liveSubscribe(
  channel: Channel,
  handle: (event: PriceChanged) => Promise<void>,
): Promise<void> {
  await declareTopic(channel);
  const { queue } = await channel.assertQueue("", { exclusive: true, autoDelete: true });
  await channel.bindQueue(queue, EXCHANGE, "");
  await channel.consume(queue, (msg) => void handleDelivery(channel, msg, handle), { noAck: false });
}

async function handleDelivery(
  channel: Channel,
  msg: ConsumeMessage | null,
  handle: (event: PriceChanged) => Promise<void>,
): Promise<void> {
  if (msg === null) return;
  try {
    await handle(JSON.parse(msg.content.toString("utf8")) as PriceChanged);
    channel.ack(msg);
  } catch (error) {
    console.error("price-changed handling failed", error);
    channel.nack(msg, false, false); // to the dead-letter exchange
  }
}

export async function publishPriceChanged(channel: Channel, event: PriceChanged): Promise<void> {
  await declareTopic(channel);
  channel.publish(EXCHANGE, "", Buffer.from(JSON.stringify(event)), {
    persistent: true, // Guaranteed Delivery: written to disk on durable queues
    messageId: event.eventId,
    contentType: "application/json",
  });
}

// Usage in the search indexer: same name on every start, so it reattaches.
declare const searchIndex: {
  upsertPrice(sku: string, priceCents: number, asOf: string): Promise<void>;
};

const connection = await amqp.connect(process.env.AMQP_URL ?? "amqp://localhost");
const channel = await connection.createChannel();
await durableSubscribe(channel, "search-indexer.price-changed", (event) =>
  // Upsert guarded by changedAt, so replays and duplicates cannot regress a price.
  searchIndex.upsertPrice(event.sku, event.priceCents, event.changedAt),
);

// Usage in the dashboard: gaps are fine, so it uses a throwaway subscription.
// await liveSubscribe(channel, async (event) => ticker.push(event));
```

两个函数之间的区别只是少数几个队列选项，而它恰恰就是丢失 2,300 次价格变化与不丢失之间的区别。持久队列有一个索引器在每次启动时都会重复使用的稳定名称，可以挺过代理的重启，并且不会在消费者离开时被删除。`expires` 和 `maxLength` 选项就是保留策略：一个被遗弃了一周的订阅会被移除，而积压不会无限制地增长。以 `persistent: true` 进行发布则加上了[可靠投递](../可靠投递/)，使存储的消息也可以挺过一次代理的重启。

## 何时使用

- 订阅者维护着派生的状态（一个搜索索引、一个读模型、一个必须正确的缓存、一个数据仓库数据源），如果它错过了一个事件，这个状态就会变得不正确。
- 订阅者经常会短时间离线：滚动部署、自动扩缩、维护，或者间歇性连接的设备。
- 下游的合作伙伴或集成必须收到每一个事件，即使它们那一侧有一段时间不可用。
- 你无法在出现缺口之后轻易地从来源重建状态，所以防止缺口比修复缺口更廉价。

## 何时不使用

- 订阅者只关心当下：实时仪表盘、在线状态指示器、实时滚动条。向它们重放陈旧的事件是一种浪费。使用一个非持久订阅。
- 订阅者动态地、大量地来来去去，例如每个浏览器会话一个。每一个持久订阅都会积累存储；被遗弃的订阅会变成一种泄漏。
- 消息很快就会失去价值。把[消息过期](../消息过期/)与持久性结合起来，或者完全放弃持久性。
- 你需要从历史上的任意一点进行重放，对于新的订阅者也是如此。一个保留的日志或者一个[事件溯源](../事件溯源/)存储是更好的工具；一个持久订阅只会保存从它被创建那一刻起的消息。
- 恰好只有一个逻辑消费者。一个[点对点通道](../点对点通道/)上的普通队列更简单。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在订阅者停机期间不会丢失消息 | 代理的存储随着每一个缺席的订阅者而增长 |
| 订阅者可以自由地部署和重启 | 被遗弃的订阅会悄无声息地积累积压，直到被清理 |
| 发布者不需要知道订阅者是否可用 | 在一次长时间的中断之后重新连接会产生一次大的突发流量 |
| 跨越缺口保持顺序 | 订阅名称成为共享的、长期存在的标识符，需要治理 |
| 天然地与幂等处理配合，实现恰好一次的效果 | 没有可靠投递的持久性在代理故障时仍然会丢失消息 |

核心矛盾在于完整性与资源成本之间。每一个持久订阅都是代理做出的一个承诺：为某个可能不会回来的人记住消息。当订阅者在几分钟之内就回来时，这个承诺是廉价的；当它们永远不回来时，这个承诺就代价高昂。让这个承诺变得显式：设置保留限制，在积压增长时发出告警，并把取消订阅当作一个在消费者退役时进行的审慎操作。持久性是每一个订阅的属性，而不是主题的属性，所以要按订阅者来选择它。

## 实现要点

- **使用稳定的名称。** 订阅的身份在每一次重启时都必须相同，例如从服务名称派生，而不是从一个主机名或一个随机 ID 派生。
- **审慎地取消订阅。** 当一个服务退役时，删除它的订阅。否则代理会一直往里面填充，直到触及一个限制。
- **限制保留。** 使用最大长度、消息存活时间或空闲过期，并且如果数据很重要，就把溢出的消息路由到一个[死信通道](../死信通道/)，而不是悄无声息地丢失它们。
- **按订阅监控积压。** 一个订阅上不断增长的积压，要么是一个缓慢的消费者，要么是一个已死亡的消费者；两者都值得一次告警。
- **为追赶时的突发流量做好计划。** 限制预取和并发度，使一个回来的订阅者在处理它的积压时不会压垮它自己的依赖。
- **预料到重复。** 重新连接之后的重新投递很常见；把处理器做成一个[幂等接收者](../幂等接收者/)。
- **审慎地扩展一个持久订阅。** 共享一个持久订阅的好几个实例会成为它上面的竞争消费者；这就是 Jakarta Messaging 的共享持久订阅和 Kafka 消费者组所提供的东西。

## 已知应用

- Jakarta Messaging（原 JMS）定义了由一个客户端标识符和订阅名称标识的持久订阅，并且自 JMS 2.0 起还定义了共享持久订阅。
- Azure Service Bus 主题订阅是持久的实体，带有可选的空闲时自动删除功能。
- Google Cloud Pub/Sub 订阅会在一段可配置的时间内保留未确认的消息，无论订阅者是否已连接。
- Apache Kafka 消费者组会提交偏移量，所以一个重启的消费者可以在主题的保留期限之内从它离开的地方继续。
- MQTT 持久会话为那些在不清除会话的情况下重新连接的客户端保留订阅和排队的消息，这很适合间歇性连接的设备。
- RabbitMQ 通过绑定到交换器的、具名的持久队列实现了这种效果。

## 相关模式

- [发布-订阅通道](../发布-订阅通道/)：这个模式让其订阅变得持久的通道。
- [可靠投递](../可靠投递/)：持久化消息以防代理故障；持久性则防止订阅者的缺席。
- [消息过期](../消息过期/)：限制存储的消息在多长时间之内仍然值得投递。
- [点对点通道](../点对点通道/)：一个持久订阅常常表现得像每个订阅者一个私有队列。
- [事件驱动消费者](../事件驱动消费者/)：一个持久订阅者在重新连接之后接收消息的常见方式。
- [幂等接收者](../幂等接收者/)：处理重新连接所产生的重复。
- [死信通道](../死信通道/)：溢出的和失败的消息去往的地方。
- [事件溯源](../事件溯源/)：保留完整的历史，使超出一个订阅所存储内容的重放成为可能。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。第 10 章“Messaging Endpoints”。
- Gregor Hohpe 和 Bobby Woolf，“Durable Subscriber”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/DurableSubscription.html>
- Jakarta EE，“Jakarta Messaging”规范。<https://jakarta.ee/specifications/messaging/>
- Microsoft，“Service Bus queues, topics, and subscriptions”，Azure 文档。<https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-queues-topics-subscriptions>
- Google Cloud，“Subscription overview”，Pub/Sub 文档。<https://cloud.google.com/pubsub/docs/subscription-overview>
- RabbitMQ 文档，“Queues”。<https://www.rabbitmq.com/docs/queues>
- RabbitMQ，“Publish/Subscribe”教程（JavaScript）。<https://www.rabbitmq.com/tutorials/tutorial-three-javascript>
- OASIS，“MQTT Version 5.0”标准。<https://docs.oasis-open.org/mqtt/mqtt/v5.0/mqtt-v5.0.html>
- Apache ActiveMQ Classic 文档，“How do durable queues and topics work”。<https://activemq.apache.org/components/classic/documentation/how-do-durable-queues-and-topics-work>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年。第 11 章对比了基于队列和基于日志的代理以及消费者偏移量。
- Wikipedia，“Publish-subscribe pattern”。<https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern>
