---
title: 文档消息
slug: 文档消息
category: enterprise-integration
kind: pattern
summary: 一条在应用程序之间传递一个自包含的数据结构、并把如何处理它的决定留给接收者的消息。
aliases:
  - 数据消息
  - Data Message
tags:
  - messaging
  - integration
  - data-transfer
  - distributed-systems
related:
  - 消息
  - 命令消息
  - 事件消息
  - 存单
  - 规范数据模型
  - 事件携带状态转移
  - 数据传输对象
  - 可靠投递
---
# 文档消息

## 概要

文档消息是一条以移动数据为己任的[消息](../消息/)。它把一条完整的、自我描述的记录，例如一份采购订单、一份客户档案或一份价格表，从一个应用程序携带到另一个应用程序。它不告诉接收者做什么；接收者决定如何使用这些数据，无论那意味着存储它、为它建立索引，还是用它进行回复。

## 别名

数据消息（Data Message）。集成团队也会说“负载消息”或者干脆说“文档”，这个术语来自于诸如[电子数据交换](https://en.wikipedia.org/wiki/Electronic_data_interchange)（EDI）之类的商业文档交换。

## 意图

在应用程序之间可靠地、作为一个整体地传递一个数据结构，使接收者无需回调发送者就能得到它所需要的一切。

## 问题

你的商品目录服务是商品的记录系统：名称、描述、价格、尺寸以及库存单位（SKU）代码。搜索服务需要一份副本来构建它的索引。定价服务需要一份副本来计算促销。仓库服务需要尺寸来进行打包。

第一个版本使用了[共享数据库](../共享数据库/)：每个人都直接读取目录数据表。在目录团队第一次重命名一个列时，这就崩溃了。第二个版本让每一个消费者在需要一个商品时都调用目录的 REST API。现在搜索索引器在一次完整的重建索引期间会发出 200,000 个请求，目录服务成为了其他每一个团队的瓶颈，而当它停机时，搜索就无法重建。

消费者真正想要的是数据本身，被投递给它们，以一种它们可以按照自己的日程存储和使用的形式。它们不想被告知要用它做什么，而目录团队也不想知道。目录应当能够说“这是商品 KB-201 当前的样子”，然后继续前进。

## 背景与制约因素

- **发送者拥有数据，接收者拥有对它的使用。** 把目录与“更新搜索索引”或“重新计算促销”耦合在一起，会把每一个消费者的关注点泄漏到生产者之中。
- **完整胜过频繁交互。** 一个得到半条记录、必须回调以获取其余部分的接收者，又一次在时间上与发送者耦合在了一起。
- **大小很重要。** 消息系统有大小限制（通常是几十或几百 KB，有时是几 MB），而大的消息移动和存储起来都很慢。
- **顺序和陈旧性很重要。** 对同一个商品的两次更新可能会乱序到达。一份旧文档绝不能覆盖一份较新的文档。
- **投递比时机更重要。** 丢失一份采购订单是一个严重的错误；晚一分钟收到它通常则不是。
- **格式会演进。** 目录会增加字段，而消费者按照它们自己的日程进行部署，所以文档格式必须能容忍变化。

## 解决方案

把数据结构放进一条消息的消息体中，然后发送它。这条消息携带着完整的记录，或者它的一个完整的、有意义的单元，以及标识它的元数据：一个文档类型、一个模式版本、业务键，以及一个让接收者可以检测出陈旧副本的版本或时间戳。

Hohpe 和 Woolf 把文档消息与它的两个兄弟进行了对比。一条[命令消息](../命令消息/)请求接收者运行一项特定的操作。一条[事件消息](../事件消息/)宣告某件事发生了，而它的时机是主要的要点。一条文档消息强调的是内容：数据才是重要的，而接收者决定用它做什么。他们还指出，对于文档来说，可靠性通常比速度更重要，所以[可靠投递](../可靠投递/)是一个常见的搭档，而消息过期通常则不是。

文档消息可以在任何一种通道上穿行。在一个[点对点通道](../点对点通道/)上，由一个接收者得到文档，就像一份发送给单个供应商的采购订单那样。在一个[发布-订阅通道](../发布-订阅通道/)上，每一个订阅者都得到一份副本，就像被复制到搜索、定价和仓库的商品数据那样。

参与者有：

- **发送者**：拥有数据的记录系统。
- **文档**：自包含的数据结构，带有一个标识符、一个模式版本以及一个版本号或时间戳。
- **通道**：单个接收者时使用点对点，复制时使用发布-订阅。
- **接收者**：每一个都为了它自己的目的存储或使用文档，通常是通过更新插入一份本地副本。

一次[请求-应答](../请求-应答/)交换中的回复消息常常就是一条文档消息：请求提出一个问题，而回复携带着回答它的数据。

## 结构

```mermaid
flowchart LR
    C[Catalog service] -->|ProductDocument v7 for KB-201| T((catalog.products topic))
    T --> S[Search indexer]
    T --> P[Pricing service]
    T --> W[Warehouse service]
    S --> SI[(Search index)]
    P --> PD[(Price rules store)]
    W --> WD[(Packing data)]
```

每当一个商品发生变化时，目录都会发布一份完整的商品文档。每一个订阅者都收到它自己的副本，并把它更新插入到它自己的存储中，保留它所关心的字段。没有任何订阅者回调目录，而目录也不知道、不在乎有多少个订阅者。如果一个订阅者离线了，它的持久订阅会保存这些文档，直到它回来。

## 示例

目录发布一份完整的商品文档。注意显式的文档类型、模式版本以及一个按商品单调递增的版本。

```typescript
export interface ProductDocument {
  sku: string;
  version: number; // increases on every change to this product
  name: string;
  description: string;
  priceCents: number;
  currency: string;
  dimensionsMm: { length: number; width: number; height: number };
  weightGrams: number;
  status: "active" | "discontinued";
  updatedAt: string; // ISO 8601
}

export interface DocumentEnvelope<T> {
  documentType: string;   // for example "catalog.Product"
  schemaVersion: number;  // format of the body
  documentId: string;     // business key
  messageId: string;      // unique per message
  sentAt: string;
  body: T;
}

export interface Publisher {
  publish(topic: string, key: string, message: DocumentEnvelope<unknown>): Promise<void>;
}

export class ProductDocumentPublisher {
  constructor(private readonly publisher: Publisher) {}

  async publish(product: ProductDocument): Promise<void> {
    await this.publisher.publish("catalog.products", product.sku, {
      documentType: "catalog.Product",
      schemaVersion: 2,
      documentId: product.sku,
      messageId: crypto.randomUUID(),
      sentAt: new Date().toISOString(),
      body: product,
    });
  }
}
```

在诸如 Apache Kafka 之类的分区日志上，以 SKU 作为消息的键是很重要的，在那里具有相同键的消息会在一个分区内保持顺序。在没有这种保证的代理上，接收者上的版本检查起着同样的作用。

每一个接收者只保留它所需要的东西，并拒绝让一份较旧的文档覆盖一份较新的文档。

```typescript
interface SearchEntry {
  sku: string;
  version: number;
  title: string;
  text: string;
  priceCents: number;
  visible: boolean;
}

export interface SearchIndex {
  get(sku: string): Promise<SearchEntry | undefined>;
  put(entry: SearchEntry): Promise<void>;
}

export class ProductSearchIndexer {
  constructor(private readonly index: SearchIndex) {}

  async onDocument(message: DocumentEnvelope<unknown>): Promise<void> {
    if (message.documentType !== "catalog.Product") return;
    if (message.schemaVersion > 2) {
      throw new Error(`Unsupported catalog.Product schema ${message.schemaVersion}`);
    }
    const product = message.body as ProductDocument; // validate with a schema in production

    const current = await this.index.get(product.sku);
    if (current && current.version >= product.version) {
      return; // stale or duplicate document: keep what we have
    }

    await this.index.put({
      sku: product.sku,
      version: product.version,
      title: product.name,
      text: product.description,
      priceCents: product.priceCents,
      visible: product.status === "active",
    });
  }
}
```

用法，并声明了代理客户端：

```typescript
declare const broker: Publisher & {
  subscribe(topic: string, group: string, handler: (m: DocumentEnvelope<unknown>) => Promise<void>): void;
};
declare const searchIndex: SearchIndex;

const indexer = new ProductSearchIndexer(searchIndex);
broker.subscribe("catalog.products", "search-indexer", (m) => indexer.onDocument(m));

const catalog = new ProductDocumentPublisher(broker);
await catalog.publish({
  sku: "KB-201",
  version: 7,
  name: "Mechanical keyboard, tenkeyless",
  description: "Hot-swappable switches, aluminum case.",
  priceCents: 12_900,
  currency: "USD",
  dimensionsMm: { length: 360, width: 140, height: 40 },
  weightGrams: 980,
  status: "active",
  updatedAt: new Date().toISOString(),
});
```

版本检查让处理器变成[幂等的](https://en.wikipedia.org/wiki/Idempotence)：重新投递版本 7 不会改变任何东西，而一个迟到的版本 6 会被忽略。因为每一条消息都是一份完整的文档，一个丢失了数据的接收者可以通过重放主题，或者请求目录重新发布所有东西来进行重建，而无需任何特殊的恢复协议。

## 何时使用

- 一个记录系统必须与其他独立地存储或处理它的数据的应用程序共享这些数据。
- 你在把参考数据（商品、客户、价格表、汇率）复制到那些为了速度或自主性而需要本地副本的服务。
- 你在组织或部门之间交换商业文档：采购订单、发票、发货通知。
- 你在一次[请求-应答](../请求-应答/)交换中回答一个查询，其中回复携带着所请求的数据。
- 接收者必须能在发送者离线时工作，所以它们不能依赖于回调以获取细节。

## 何时不使用

- 你想让接收者执行一项特定的动作。用一条[命令消息](../命令消息/)明确地说出来，而不是寄希望于接收者从数据中推断出意图。
- 有趣的是某件事发生了以及它的时机，而不是完整的状态。一条[事件消息](../事件消息/)更轻量，也更清晰。
- 数据很大（图像、PDF、几 MB 的导出数据）。把它存储在别处，并用[存单](../存单/)发送一个引用。
- 接收者需要与源保持强的、即时的一致性。被复制的文档天然就是最终一致的。
- 数据是敏感的，而大多数接收者只需要少数几个字段。广播完整的文档会把个人数据扩散到那些本不应该持有它的系统中；为每一个消费者发送一份经过过滤的文档，或者使用一个[内容过滤器](../内容过滤器/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 接收者得到它们所需要的一切，无需回调发送者 | 消息更大，耗费带宽、存储，并受到代理限制的约束 |
| 发送者和接收者在时间和目的上相互解耦 | 每一个接收者都依赖于文档的形状，所以模式变化需要小心 |
| 完整的文档让重放和重建变得简单 | 接收者持有的副本与源之间是最终一致的 |
| 版本号让处理变得幂等，并能容忍乱序 | 广播完整的记录可能会过度共享敏感数据 |
| 在点对点通道和发布-订阅通道上都能工作 | 接收者必须自己判断什么发生了变化，因为文档只说明现在是什么 |

核心矛盾在于自给自足与大小之间。文档越完整，接收者对发送者的依赖就越少，而消息也就变得越重、耦合越广泛。一条薄消息让契约保持小巧，却迫使接收者回调以获取细节，这重新引入了消息传递本来要消除的时间上的耦合。一条好的规则是，把定义实体的一切作为一个单元包含进来，为它标注版本，并把庞大的附件移到带外传输。

## 实现要点

- **分别为格式和数据标注版本。** 一个模式版本告诉接收者如何解析；一个按实体的版本告诉它这份副本是否比它所拥有的更新。
- **为容错读取者而设计。** 接收者应当忽略未知的字段，并为缺失的可选字段提供默认值，使发送者可以增加字段，而无需协调一次大爆炸式的发布。
- **偏爱完整状态而不是部分更新。** 一份说着“价格变为 129.00”的文档其实是一个事件；一个错过了它的接收者没有任何办法恢复。完整的文档是可以自我修复的。
- **当许多系统交换同样的文档时，使用一种规范格式。** 一个[规范数据模型](../规范数据模型/)可以避免为每一对系统都编写一个转换器。
- **留意代理的限制。** 例如，Amazon SQS 对消息大小设有上限，而大的消息会拖慢每一个消费者。压缩、精简，或者使用一个凭据检查。
- **与传输对象区分开来。** 一个[数据传输对象](../数据传输对象/)是一个进程内的或 RPC 的数据载体；一条文档消息是那种载体通过一个通道异步地穿行，有着它自己的投递和版本管理方面的关注点。
- **用乱序和重复的投递进行测试。** 先给接收者喂版本 7，再喂版本 6，然后再喂一次版本 7，并对最终的状态进行断言。

## 已知应用

- 诸如 ANSI ASC X12 和 UN/EDIFACT 之类的 EDI 标准定义了贸易伙伴之间作为消息交换的商业文档（采购订单、发票、预先发货通知）。
- Apache Kafka 的日志压缩主题常常被用来分发每一个实体最新的完整状态，以它的标识符为键。
- 诸如 Debezium 之类的变更数据捕获工具发布行级别的变更消息，其中包含变更之后的完整数据行。
- SOAP 以及其他请求-回复协议中的回复携带着文档：一次查询的结果，被序列化为 XML 或 JSON。

## 相关模式

- [消息](../消息/)：一般性的模式；一条文档消息是它的意图之一。
- [命令消息](../命令消息/)：请求接收者执行一项动作，而一份文档则把动作留给接收者。
- [事件消息](../事件消息/)：宣告一个事实及其时机；当一个事件携带完整的状态时，它就与一份文档融为一体。
- [事件携带状态转移](../事件携带状态转移/)：微服务中的术语，指那些携带足够数据、使接收者可以保留本地副本的事件。
- [存单](../存单/)：把庞大的文档主体挡在通道之外。
- [规范数据模型](../规范数据模型/)：许多应用程序之间共享的一种文档格式。
- [数据传输对象](../数据传输对象/)：文档在进程内的近亲。
- [可靠投递](../可靠投递/)：确保一份文档在代理重启时不会丢失。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Document Message”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/DocumentMessage.html>
- Gregor Hohpe，“Message Construction”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageConstructionIntro.html>
- Martin Fowler，“What do you mean by 'Event-Driven'?”，martinfowler.com，2017 年。描述了事件携带状态转移，在那里事件充当文档。<https://martinfowler.com/articles/201701-event-driven.html>
- Ben Stopford，*Designing Event-Driven Systems*，O'Reilly，2018 年。讲述了使用日志在服务之间共享数据。<https://www.confluent.io/designing-event-driven-systems/>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。数据传输对象模式。
- Microsoft，“Asynchronous messaging options”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/messaging>
- Wikipedia，“Electronic data interchange”。<https://en.wikipedia.org/wiki/Electronic_data_interchange>
