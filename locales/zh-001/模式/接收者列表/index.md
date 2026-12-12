---
title: 接收者列表
slug: 接收者列表
category: enterprise-integration
kind: pattern
summary: 为每一条消息计算出感兴趣的接收者集合，然后把消息的一份副本发送给其中的每一个。
aliases:
  - 接收者列表路由器
  - 多播路由器
  - Recipient List Router
  - Multicast Router
tags:
  - messaging
  - routing
  - integration
  - fan-out
related:
  - 基于内容的路由器
  - 发布-订阅通道
  - 动态路由器
  - 分散-聚集
  - 消息路由器
  - 幂等接收者
  - 路由单
  - 拆分器
---
# 接收者列表

## 概要

接收者列表是一个路由器，它检查每一条传入的消息，计算出哪些接收者应当得到它，并给其中的每一个发送一份副本。这份列表可以因消息而异，而原始消息的发送者不需要知道接收者是谁。它是发布-订阅通道在发送方的、有意为之的对应物：由路由器来决定谁得到这条消息，而不是由每一个订阅者自己来决定。

## 别名

接收者列表路由器（Recipient List Router，Spring Integration 的叫法）、多播路由器（Multicast Router）。一个静态的接收者列表，即每一条消息都去往同一组固定的目的地，常常被直接称为多播。

## 意图

把单条消息投递给一个可变的、计算得出的目的地集合，同时把决定“谁需要这条消息”的逻辑保留在一个地方，而不是把它分散到发送者和接收者之中。

## 问题

假设你运营着一个零售商品目录服务。当一个商品的价格或库存发生变化时，这个变化必须到达该商品上架的每一个销售渠道：你自己的网上商店、两个第三方电商平台、实体店的销售点系统，以及一个企业对企业（B2B）门户。并不是每一个商品都在所有地方上架。一件清仓商品可能只在实体店销售；一个批量装只在 B2B 门户上销售；一个新的小玩意儿在除了一个禁止该品类的平台之外的所有地方销售。

你有三个显而易见的选项，而每一个都有痛处：

- **由目录服务自己调用每一个销售渠道。** 现在目录服务知道了五个集成、它们的队列以及它们的上架规则。每一个新的电商平台都意味着要修改目录服务。
- **通过一个[发布-订阅通道](../发布-订阅通道/)把每一个变化广播给每一个人。** 那样每一个销售渠道适配器都必须过滤掉那些它没有上架的商品的更新，这意味着每一个适配器都需要一份上架数据的副本。那些按 API 调用次数收费或者对你进行限流的电商平台，会被喂入你随后又要丢掉的流量。
- **使用一个[基于内容的路由器](../基于内容的路由器/)。** 一个基于内容的路由器为每条消息挑选恰好一个目的地。而一个在四个地方上架的商品的价格变化需要四个目的地。

你需要的是这样一个组件：它为每一条消息查找出关心它的目的地集合，并把消息恰好扇出给这个集合。

## 背景与制约因素

- **发送者应当对接收者保持无知。** 目录服务拥有的是商品，而不是电商平台集成。把它与每一个消费者耦合在一起，会让它为了错误的理由而改变。
- **接收者的集合因消息而异。** 它取决于消息内容（哪个商品）、参考数据（上架情况），有时还取决于时间或配置。
- **接收者不应当过滤那些它们从来不想要的东西。** 白费的投递会耗费带宽、金钱（按调用次数计费）以及调试时的注意力。
- **向好几个目的地的投递不是原子的。** 发送到五个渠道可能对其中三个成功、对两个失败。你需要一套应对部分失败的说法。
- **路由逻辑必须是可见的。** 当一个电商平台抱怨它从未收到一个价格变化时，必须有人能回答“这条消息被发送给了谁，为什么？”

## 解决方案

在发送者和接收者之间放一个路由器。对于每一条传入的消息，路由器：

1. **计算接收者列表。** 它针对消息内容评估规则、查询参考数据，或者两者兼而有之，从而产生一个目的地通道的集合。
2. **给每一个接收者发送一份副本。** 每一个接收者通道都收到同样的消息，可能还带有一个记录它被寄送给了谁的消息头。
3. **对结果进行记录。** 它记录哪些接收者已经收到了这条消息，使一次崩溃或部分失败之后的重试不会再次发送给那些已经收到的接收者。

参与者有：

- **发送者**：向接收者列表的输入通道发布一条消息，并且对最终的目的地一无所知。
- **接收者列表（路由器）**：持有或查找规则，计算目的地，并分派副本。
- **接收者通道**：每个目的地一个，通常是由每一个接收者拥有的点对点队列。
- **接收者**：从它们自己的通道消费。它们应当是[幂等的](https://en.wikipedia.org/wiki/Idempotence)，因为至少一次投递意味着一份副本可能会到达两次。
- **规则来源**（可选）：一个配置文件、数据库表或控制通道，告诉路由器谁想要什么。

Hohpe 和 Woolf 按照由谁来决定，把接收者列表与它的邻居区分开来。在一个[发布-订阅通道](../发布-订阅通道/)中，通道投递给每一个订阅者，而每一个订阅者决定保留什么。在一个接收者列表中，由路由器来决定，而接收者只看到发给它们的消息。当接收者在运行时通过一个控制通道登记它们自己的兴趣时，你就有了一个为接收者列表提供规则的[动态路由器](../动态路由器/)。

## 结构

```mermaid
flowchart LR
    S[Catalog service] --> IN[(product-updates)]
    IN --> RL{Recipient List}
    DIR[(Listing directory)] -. lookup .-> RL
    RL --> Q1[(webshop)]
    RL --> Q2[(marketplace-a)]
    RL --> Q3[(pos)]
    RL -. not listed .-> Q4[(marketplace-b)]
    Q1 --> W[Web shop adapter]
    Q2 --> M[Marketplace A adapter]
    Q3 --> P[POS adapter]
```

目录服务把一个商品更新发布到单个输入通道。接收者列表读取它，查找出这个商品在哪里上架，并在每一个匹配的目的地队列上放一份副本。这里这个商品没有在电商平台 B 上架，所以那个适配器永远看不到这个更新。每一个适配器按照它自己的节奏从它自己的队列消费，所以一个缓慢的电商平台不会拖住网上商店。

## 示例

下面的路由器接受一个解析函数、一个具名通道的映射以及一个投递日志。投递日志是让部分失败得以挺过去的关键：如果五次发送中有两次失败，消息会被重新投递给路由器，而路由器会跳过那三个已经收到了它的接收者。

```typescript
export interface Message<T> {
  id: string;
  type: string;
  body: T;
  headers: Readonly<Record<string, string>>;
}

export interface Channel {
  readonly name: string;
  send(message: Message<unknown>): Promise<void>;
}

export interface DeliveryLog {
  delivered(messageId: string): Promise<ReadonlySet<string>>;
  markDelivered(messageId: string, recipient: string): Promise<void>;
}

export type RecipientResolver<T> = (message: Message<T>) => Promise<readonly string[]>;

export interface RoutingReport {
  messageId: string;
  delivered: string[];
  skipped: string[];
  failed: { recipient: string; reason: string }[];
  unknown: string[];
}

export class RecipientDeliveryError extends Error {
  constructor(public readonly report: RoutingReport) {
    super(`${report.failed.length} recipient(s) failed for message ${report.messageId}`);
    this.name = "RecipientDeliveryError";
  }
}

export class RecipientList<T> {
  constructor(
    private readonly resolve: RecipientResolver<T>,
    private readonly channels: ReadonlyMap<string, Channel>,
    private readonly log: DeliveryLog,
  ) {}

  async route(message: Message<T>): Promise<RoutingReport> {
    const recipients = [...new Set(await this.resolve(message))];
    const already = await this.log.delivered(message.id);

    const report: RoutingReport = { messageId: message.id, delivered: [], skipped: [], failed: [], unknown: [] };
    const targets: Channel[] = [];
    for (const name of recipients) {
      const channel = this.channels.get(name);
      if (!channel) report.unknown.push(name);
      else if (already.has(name)) report.skipped.push(name);
      else targets.push(channel);
    }

    const outcomes = await Promise.allSettled(
      targets.map(async (channel) => {
        await channel.send({ ...message, headers: { ...message.headers, "x-recipient": channel.name } });
        await this.log.markDelivered(message.id, channel.name);
      }),
    );

    outcomes.forEach((outcome, i) => {
      const name = targets[i].name;
      if (outcome.status === "fulfilled") report.delivered.push(name);
      else report.failed.push({ recipient: name, reason: String(outcome.reason) });
    });

    if (report.failed.length > 0) throw new RecipientDeliveryError(report);
    return report;
  }
}
```

现在是目录特定的接线。解析器把参考数据（商品在哪里上架）与一条业务规则（已停产的商品也要发给清仓团队）结合起来，而一个审计通道总是会收到一份副本。

```typescript
interface ProductUpdated {
  sku: string;
  priceCents: number;
  currency: string;
  stockLevel: number;
  discontinued: boolean;
}

type SalesChannel = "webshop" | "marketplace-a" | "marketplace-b" | "pos" | "b2b-portal";

interface ListingDirectory {
  channelsListing(sku: string): Promise<SalesChannel[]>;
}

declare const listings: ListingDirectory;
declare const deliveryLog: DeliveryLog;
declare function publishToQueue(queue: string, payload: string, messageId: string): Promise<void>;

const queueChannel = (name: string): Channel => ({
  name,
  send: (message) => publishToQueue(name, JSON.stringify(message), message.id),
});

const channels = new Map(
  ["webshop", "marketplace-a", "marketplace-b", "pos", "b2b-portal", "clearance", "pricing-audit"].map(
    (name) => [name, queueChannel(name)] as const,
  ),
);

const resolveProductRecipients: RecipientResolver<ProductUpdated> = async ({ body }) => {
  const recipients: string[] = await listings.channelsListing(body.sku);
  if (body.discontinued) recipients.push("clearance");
  recipients.push("pricing-audit");
  return recipients;
};

const productRouter = new RecipientList(resolveProductRecipients, channels, deliveryLog);

export async function onProductUpdated(message: Message<ProductUpdated>): Promise<void> {
  try {
    const report = await productRouter.route(message);
    if (report.unknown.length > 0) {
      console.warn(`no channel configured for ${report.unknown.join(", ")}`, { messageId: message.id });
    }
  } catch (error) {
    if (error instanceof RecipientDeliveryError) {
      console.error("partial delivery, will be redelivered", error.report);
    }
    throw error; // let the broker redeliver; the delivery log prevents duplicates to recipients already served
  }
}
```

有几个选择值得指出。计算出的列表中的重复项用一个 `Set` 去除，因为规则常常会重叠。未知的接收者会被报告出来，而不是抛出异常，因为上架表中的一个拼写错误不应当阻止向其他所有人的投递；你也可能更愿意把这样的消息路由到一个[死信通道](../死信通道/)。而当任何一次发送失败时，路由器会抛出异常，把重试交给消息基础设施，而不是发明它自己的重试循环。

## 何时使用

- 每一条消息都必须到达好几个目的地，而具体是哪些取决于消息内容或参考数据。
- 发送者不应当知道接收者，而接收者也不应当必须丢弃那些从来就不是发给它们的消息。
- 向一个不感兴趣的接收者投递有着真实的成本：按调用次数计费、速率限制、带宽或保密性（一个供应商绝不能看到另一个供应商的订单）。
- 你想要一个地方来回答“谁收到了这条消息，为什么”，用于审计或客服。
- 你在构建一个[分散-聚集](../分散-聚集/)的“分散”那一半，其中报价提供者或响应者的集合是已知的并且是预先选定的。

## 何时不使用

- 每一条消息都去往恰好一个目的地。那是一个[基于内容的路由器](../基于内容的路由器/)。
- 每一个感兴趣的一方都应当收到某种类型的每一条消息，并且乐于自己进行过滤。一个[发布-订阅通道](../发布-订阅通道/)更简单，并且不会集中关于接收者的知识。
- 消息必须按顺序造访各个目的地，每一步都传递给下一步。那是一个[路由单](../路由单/)或一个[流程管理器](../流程管理器/)。
- 路由规则不断变化，并且由接收者自己拥有。让接收者通过一个[动态路由器](../动态路由器/)或代理端的订阅来声明兴趣，而不是为每一次变化都去编辑一个中央规则文件。
- 你需要所有接收者要么全部成功，要么全都不成功。一个接收者列表无法给你原子性的多目的地投递；你需要一个事务性的代理或一个[Saga 模式](../saga-模式/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 发送者和接收者彼此保持解耦 | 路由器知道每一个接收者，所以它本身成为一个耦合点 |
| 接收者只收到发给它们的消息 | 部分失败是常态，必须用幂等的发送和一个投递日志来处理 |
| 路由决策是集中的、可检查的和可测试的 | 一个中央的规则集可能会长成一团乱麻般的特例 |
| 接收者可以根据参考数据而不仅仅是消息内容计算出来 | 查找参考数据给每一条消息都增加了延迟和一个依赖 |
| 每一个接收者按照它自己的节奏从它自己的通道消费 | 扇出会让消息量和存储成倍增加 |

核心矛盾在于集中控制与自主性之间。一个接收者列表给了你一个决定“谁得到这条消息”的地方，而这恰恰是你在保密性、成本控制和审计方面想要的。当十个团队都需要调整它们自己的订阅时，这也恰恰是你不想要的，因为现在每一次变化都要经过路由器的所有者。一条有用的经验法则：当决策依赖于接收者所不具备的业务数据（上架情况、合同、权益）时，使用一个接收者列表。当接收者仅凭消息本身就能判断相关性，并且一次额外的投递不会伤害任何人时，偏爱发布-订阅。

## 实现要点

- **持久化列表，或者让它可以重现。** 如果路由器在扇出进行到一半时崩溃，重新投递的消息必须产生同样的接收者。要么把计算出的列表与投递日志一起存储下来，要么确保解析器对于一条给定的消息是确定性的（当心在此期间发生了变化的参考数据）。
- **让接收者成为幂等的。** 即使有一个投递日志，在 `send` 和 `markDelivered` 之间的一次崩溃也会向一个接收者重新发送。给每一份副本一个稳定的消息 ID，并在另一端使用一个[幂等接收者](../幂等接收者/)。
- **并行发送，但要加以限制。** 对五个接收者使用 `Promise.allSettled` 没有问题；对五千个则会耗尽连接。对大的列表使用一个并发上限。
- **不要让一个缓慢的接收者阻塞其余的接收者。** 给每一次发送设置一个超时，并记住每一个接收者自己的队列就是缓冲区：路由器只需要交出消息，而不需要等待处理。
- **记录决策。** 按消息 ID 记录计算出的接收者列表（或者把它作为一个消息头加上去），会让“电商平台 B 收到这条消息了吗？”成为一次查找，而不是一次调查。
- **单独测试解析器。** 路由规则是纯粹的业务逻辑。用普通的消息和伪造的参考数据对它们进行单元测试；单独测试分派机制。
- **变体：随消息携带的接收者列表。** 有些系统让发送者，或者一个更早的步骤，把一份目的地列表作为一个消息头附加上去，而路由器只是读取它。这更简单，但把关于接收者的知识又挪回到了发送者那边。

## 已知应用

- Apache Camel 提供了一个 `recipientList` 处理器，它为每一条消息评估一个表达式以获得端点，并带有并行处理以及忽略无效端点的选项。
- Spring Integration 提供了一个 `RecipientListRouter`，它的接收者可以与选择器表达式配对，并且可以在运行时修改。
- RabbitMQ 通过 `CC` 和 `BCC` 消息头支持“发送者选择的分发”，让一条发布的消息可以被路由到好几个路由键。
- 电子邮件是日常生活中的类似物：“收件人”和“抄送”字段就是一份由发送者计算出的接收者列表，而邮件系统把消息扇出出去。

## 相关模式

- [基于内容的路由器](../基于内容的路由器/)：为每条消息挑选恰好一个目的地；一个接收者列表挑选任意数量的目的地。
- [发布-订阅通道](../发布-订阅通道/)：每一个订阅者都得到每一条消息，并自行判断相关性；一个接收者列表代替接收者做出决定。
- [动态路由器](../动态路由器/)：让接收者在运行时登记它们的兴趣，常常为一个接收者列表所使用的规则提供数据。
- [消息路由器](../消息路由器/)：这个模式所属的一般性家族。
- [分散-聚集](../分散-聚集/)：为出站请求使用一个接收者列表，并为回复结合一个[聚合器](../聚合器/)。
- [拆分器](../拆分器/)：把一条消息的不同部分发送到不同的地方，而一个接收者列表把整条消息发送到好几个地方。
- [路由单](../路由单/)：按顺序而不是并行地把一条消息发送到好几个目的地。
- [幂等接收者](../幂等接收者/)：让一次扇出中不可避免的重复投递变得无害。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。“Recipient List”模式。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Recipient List”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/RecipientList.html>
- Apache Camel 文档，“Recipient List”。<https://camel.apache.org/components/latest/eips/recipientList-eip.html>
- Spring Integration 参考文档，“Router Implementations”（包括接收者列表路由器）。<https://docs.spring.io/spring-integration/reference/router/implementations.html>
- Claus Ibsen 和 Jonathan Anstey，*Camel in Action*，第 2 版，Manning，2018 年。与 Camel 的其他路由模式一起讲述了接收者列表。<https://www.manning.com/books/camel-in-action-second-edition>
- Microsoft，“Publisher-Subscriber pattern”，Azure 架构中心。有助于与接收者端的过滤进行对比。<https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber>
- RabbitMQ，“Publish/Subscribe” 教程（JavaScript）。展示了使用 fanout 交换器的广播替代方案。<https://www.rabbitmq.com/tutorials/tutorial-three-javascript>
- Wikipedia，“Enterprise Integration Patterns”。<https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
