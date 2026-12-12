---
title: 数据类型通道
slug: 数据类型通道
category: enterprise-integration
kind: pattern
summary: 为每一种数据类型使用一个单独的通道，使每一个接收者无需检查就知道它将得到哪一种消息。
aliases:
  - 类型化通道
  - Typed Channel
tags:
  - messaging
  - channel-design
  - schemas
  - integration
  - eip
related:
  - 消息通道
  - 格式指示符
  - 基于内容的路由器
  - 选择性消费者
  - 无效消息通道
  - 规范数据模型
  - 点对点通道
  - 发布-订阅通道
---
# 数据类型通道

## 概要

数据类型通道只承载恰好一种类型的消息。你不是把采购订单、价格更新和库存调整混在一个通道上，再让接收者去弄清每一条消息是什么，而是给每一种类型它自己的通道。这样，通道名称就告诉了接收者它将得到什么，而接收者可以以同样的方式处理每一条消息。

## 别名

类型化通道（Typed Channel）。在实践中，团队常常把它表达为一种命名约定，例如 `inventory.stock-adjusted.v1`，而不是直呼其名。

## 意图

通过把每一个通道专用于单一的数据类型，让一个接收者从消息到达的通道就知道如何处理它。

## 问题

一家零售商通过一个入站通道 `supplier.inbound` 与它的供应商集成。供应商在它上面发送三种文档：采购订单确认、价格表更新和库存可用性报告。接收服务读取每一条消息，查看根元素或几个字段，猜测它是哪一种文档，然后分派给正确的处理器。

这种猜测一直有效，直到一家供应商在它的价格表中增加了一个 `items` 数组，而分派器正好把它用作“采购订单确认”的提示。在两天之内，价格更新被当作订单确认来处理，把一些不相关的订单标记为已确认。与此同时，每一种新的文档类型都需要修改分派器，而它是每一个供应商集成都依赖的那一段代码，并且一阵大型价格表的突发拖延了商店页面在几分钟之内就需要的库存报告。

接收者不应当不得不去猜测。一条消息的类型应当在任何人打开它之前就是显而易见的。

## 背景与制约因素

- **接收者必须知道类型才能处理一条消息。** 解析、校验和业务逻辑都依赖于它。
- **检查内容来找出类型是脆弱的。** 启发式规则会在格式演进时失效，并把类型检测逻辑散布到每一个接收者中。
- **不同的类型有不同的服务水平。** 库存报告可能需要低延迟；价格表可能很大，可以等待。共享一个通道就会共享一个积压。
- **不同的类型有不同的受众。** 采购部门关心确认；商品部门关心价格。把它们混在一起，迫使每一个消费者都要读取并跳过另一方的数据。
- **通道不是免费的。** 每一个通道都是需要维护的配置、监控、权限和命名。数百个微小的通道会成为它们自身的负担。
- **类型会演进。** 一次模式变化绝不能破坏尚未升级的接收者。

## 解决方案

为每一种消息类型创建一个通道，并让发送者把每一条消息发布到对应其类型的通道。接收者订阅它们所处理的类型的通道（每一个通道都是代理上的一个[消息队列](https://en.wikipedia.org/wiki/Message_queue)或主题），并可以假定到达一个通道的所有东西都是那种类型。通道名称成为契约的一部分，与消息本身的模式并列。

参与者有：

- **发送者**：知道它所产生的每一条消息的类型，并选择相应的通道。
- **数据类型通道**：每种类型一个[消息通道](../消息通道/)。根据该类型所需要的投递语义，每一个都可以是一个[点对点通道](../点对点通道/)或一个[发布-订阅通道](../发布-订阅通道/)。
- **接收者**：按类型订阅，并在无需类型检测的情况下处理消息。它们仍然要进行校验，因为一个通道约定并不是一种保证。
- **无效消息通道**：当一条消息与它所在通道的类型不匹配时，接收者把它发送到的地方，使这个错误变得可见。参见[无效消息通道](../无效消息通道/)。

如果一个发送者无法区分类型（例如，一个在一个端点上接收所有东西的供应商网关），就在边缘放置一个[基于内容的路由器](../基于内容的路由器/)，把消息一次性地分拣到数据类型通道上，使系统的其余部分永远不会看到一个混杂的流。

数据类型通道有一种常见的替代方案：保留一个通道，并在一个消息头中给每一条消息标上它的类型，即[格式指示符](../格式指示符/)模式，然后让接收者根据这个标签进行分派，或者用一个[选择性消费者](../选择性消费者/)进行过滤。当类型密切相关并且共享同一批受众时，这种做法效果很好。一个消息头中的标签仍然远胜于从内容中进行猜测。

在有类型的语言中，你可以把这个思想带进代码中：一个以其消息类型为参数的通道句柄，会让向一个通道发布错误的类型成为一个编译时错误。这就是跨越进程边界扩展的[类型安全](https://en.wikipedia.org/wiki/Type_safety)，在发送方由编译器强制执行，在接收方由校验强制执行。

## 结构

```mermaid
flowchart LR
    G[Supplier gateway] --> R{Content-Based Router}
    R -->|PurchaseOrderAck| C1[(supplier.po-ack.v1)]
    R -->|PriceListUpdate| C2[(supplier.price-list.v2)]
    R -->|StockReport| C3[(supplier.stock-report.v1)]
    C1 --> P[Purchasing service]
    C2 --> M[Merchandising service]
    C3 --> S[Storefront availability]
    C3 --> P
    P -.->|wrong type| X[(supplier.invalid)]
```

供应商网关仍然从外部世界接收一个混杂的流，但边缘的一个路由器会按照显式的文档类型对它进行一次分拣。从那以后，每一种类型都在它自己的通道上穿行，名称中带有它自己的版本。采购部门读取确认和库存报告，商品部门读取价格表，而店面读取库存报告。一阵大型价格表的突发不再拖延库存报告，因为它们不再共享一个积压。一条未能通过其通道模式的消息会进入无效消息通道。

## 示例

首先，把每一个通道与它的类型以及一个运行时检查一起声明出来。泛型参数把通道的名称与它的负载类型绑定在一起。

```typescript
interface ChannelDefinition<T> {
  readonly name: string;
  readonly is: (value: unknown) => value is T;
}

function defineChannel<T>(name: string, is: (value: unknown) => value is T): ChannelDefinition<T> {
  return { name, is };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

interface PurchaseOrderAck { poNumber: string; supplierId: string; accepted: boolean; promisedDate: string }
interface PriceListUpdate { supplierId: string; effectiveFrom: string; prices: { sku: string; unitCostCents: number }[] }
interface StockReport { supplierId: string; asOf: string; levels: { sku: string; available: number }[] }

export const SupplierChannels = {
  poAck: defineChannel<PurchaseOrderAck>("supplier.po-ack.v1", (v): v is PurchaseOrderAck =>
    isRecord(v) && typeof v.poNumber === "string" && typeof v.accepted === "boolean"),
  priceList: defineChannel<PriceListUpdate>("supplier.price-list.v2", (v): v is PriceListUpdate =>
    isRecord(v) && typeof v.effectiveFrom === "string" && Array.isArray(v.prices)),
  stockReport: defineChannel<StockReport>("supplier.stock-report.v1", (v): v is StockReport =>
    isRecord(v) && typeof v.asOf === "string" && Array.isArray(v.levels)),
} as const;
```

一个有类型的消息外观包装了无类型的代理客户端。它的 `publish` 方法只接受一个与通道类型相匹配的负载，而它的 `subscribe` 方法在处理器看到每一条传入的消息之前，用通道的守卫对它进行校验。

```typescript
interface RawBroker {
  publish(channel: string, body: string, headers: Record<string, string>): Promise<void>;
  subscribe(channel: string, handler: (body: string, headers: Record<string, string>) => Promise<void>): Promise<void>;
}

export class TypedMessaging {
  constructor(private readonly broker: RawBroker, private readonly invalidChannel = "supplier.invalid") {}

  publish<T>(channel: ChannelDefinition<T>, payload: T, correlationId: string): Promise<void> {
    return this.broker.publish(channel.name, JSON.stringify(payload), {
      "content-type": "application/json",
      "correlation-id": correlationId,
    });
  }

  subscribe<T>(channel: ChannelDefinition<T>, handler: (payload: T) => Promise<void>): Promise<void> {
    return this.broker.subscribe(channel.name, async (body, headers) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(body);
      } catch {
        parsed = undefined;
      }
      if (!channel.is(parsed)) {
        await this.broker.publish(this.invalidChannel, body, { ...headers, "x-expected-channel": channel.name });
        return;
      }
      await handler(parsed);
    });
  }
}
```

用法读起来很自然，而编译器守护着发送方：

```typescript
declare const broker: RawBroker;
declare const storefront: { updateAvailability(sku: string, available: number): Promise<void> };
const messaging = new TypedMessaging(broker);

await messaging.subscribe(SupplierChannels.stockReport, async (report) => {
  // report is a StockReport here; no type sniffing.
  for (const { sku, available } of report.levels) {
    await storefront.updateAvailability(sku, available);
  }
});

await messaging.publish(
  SupplierChannels.stockReport,
  { supplierId: "acme-tools", asOf: "2026-05-04T06:00:00Z", levels: [{ sku: "DRILL-18V", available: 140 }] },
  "batch-2026-05-04",
);

// Compile-time error: a PriceListUpdate is not a StockReport.
// await messaging.publish(SupplierChannels.stockReport, { supplierId: "acme-tools", effectiveFrom: "2026-06-01", prices: [] }, "x");
```

手写的守卫让这个示例保持不依赖任何东西。在一个真实的系统中，从同一个模式（JSON Schema、Avro 或 Protocol Buffers）同时生成 TypeScript 类型和校验器，使它们无法相互偏离。TypeScript 手册中关于类型收窄的章节解释了上面所使用的类型谓词签名。

## 何时使用

- 好几种消息类型在同样的系统之间流动，而接收者否则就要检查内容来区分它们。
- 各种类型有不同的消费者，所以把它们混在一起会迫使消费者读取并丢弃彼此的消息。
- 各种类型需要不同的服务水平、保留期、安全权限或扩展方式。
- 你希望通道目录同时充当文档：每一个通道名称都告诉你什么在其中流动。
- 你在设计一个新的集成，并且可以从一开始就选择通道布局。

## 何时不使用

- 类型数量众多、密切相关并且被一起消费，例如来自一个聚合的几十种事件类型，而每一个消费者都希望按顺序得到它们。一个带有[格式指示符](../格式指示符/)的单一通道可以保持跨类型的顺序，并避免通道的蔓延。
- 跨类型的按实体顺序很重要，例如“订单已创建”必须在“订单已取消”之前被处理。把它们拆分到不同的通道中会丢失它们之间的相对顺序。
- 代理按通道收费或限制通道数量，而你会需要数千个通道。改为按类型家族进行分组。
- 发送者无法知道类型。那么就在边缘用一个[基于内容的路由器](../基于内容的路由器/)进行路由，而不是把问题推给每一个接收者。
- “类型”之间唯一的区别是同一个概念上的一个版本号，而消费者可以同时处理两者。一个[容错读取者](../容错读取者/)也许可以完全避免一个新的通道。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 接收者从通道就知道类型；无需嗅探内容 | 更多需要创建、保护、监控和命名的通道 |
| 每一种类型都有它自己的积压、扩展方式和权限 | 不同类型之间的顺序丢失了 |
| 通道名称为集成提供了文档 | 发送者必须知道每一种类型属于哪一个通道 |
| 使有类型的客户端代码能够进行编译时检查 | 一种新的类型需要一个新的通道，这可能需要修改基础设施 |
| 坏消息很容易被检测为“这个通道的类型不对” | 细粒度的通道可能会蔓延成数百个几乎为空的主题 |

核心矛盾在于清晰性与蔓延之间。每种类型一个通道让每一个通道都很简单，让每一个接收者都很直接，并且它把类型系统放在了消息的外面，让每个人都能看到。如果做得过头，它会产生一片归属不明的通道森林，并把那些相对顺序很重要的消息拆散开来。在受众和服务水平存在差异的地方划定界线：当一种类型有不同的消费者或需求时，给它一个它自己的通道；当各种类型一起传输时，在一个通道内部使用一个[格式指示符](../格式指示符/)。

## 实现要点

- **把版本放在通道名称或消息中。** `price-list.v2` 让破坏性的变化变得显式；在迁移期间让新旧通道并行运行。增量式的变化可以留在同一个通道上。
- **在接收时仍然要进行校验。** 一个数据类型通道是一种约定，而不是一种强制执行。对照模式进行校验，并把不匹配的消息发送到一个[无效消息通道](../无效消息通道/)。
- **在可用的地方使用一个模式注册表。** 诸如 Confluent Schema Registry 之类的工具把一个模式与一个主题绑定在一起，并在源头拒绝不兼容的发布。
- **按类型选择语义。** 它们的数据类型通道上的命令通常是点对点的；事件通常是发布-订阅的。类型决定了通道的种类。
- **一致地命名。** 诸如 `<domain>.<type>.v<major>` 之类的约定让通道保持可发现，并让权限可以很容易地用通配符来表达。
- **谨慎地与一个规范模型结合。** 一个[规范数据模型](../规范数据模型/)定义了共享的类型；数据类型通道给了这些类型中的每一个一个归宿。

## 已知应用

- Apache Kafka 的部署通常为每一种事件或记录类型使用一个主题，而 Confluent Schema Registry 的默认主体命名方式把每一个主题与一个模式绑定在一起。
- Amazon SNS 和 Azure Service Bus 的主题通常按事件类型创建，并按消费者创建订阅。
- Spring Integration 让你可以声明一个通道所接受的数据类型，使发送一个不兼容的负载会在通道处失败（或被转换）。
- AsyncAPI 文档把通道与它们所承载的消息模式一起描述出来，这是这个模式的文档形式。

## 相关模式

- [消息通道](../消息通道/)：一般性的概念；一个数据类型通道是一个带有单一类型契约的通道。
- [格式指示符](../格式指示符/)：在一个共享的通道上给每一条消息标上它的类型的替代方案。
- [基于内容的路由器](../基于内容的路由器/)：在边缘把一个混杂的流分拣到数据类型通道上。
- [选择性消费者](../选择性消费者/)：让一个接收者只从一个混杂的通道中取走一部分消息，这是另一种替代方案。
- [无效消息通道](../无效消息通道/)：不符合其通道类型的消息去往的地方。
- [规范数据模型](../规范数据模型/)：定义了数据类型通道所承载的共享类型。
- [点对点通道](../点对点通道/)和[发布-订阅通道](../发布-订阅通道/)：每一个数据类型通道所选择的投递语义。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。第 4 章“Messaging Channels”。
- Gregor Hohpe 和 Bobby Woolf，“Datatype Channel”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/DatatypeChannel.html>
- Spring Integration 参考文档，“Message Channels”。<https://docs.spring.io/spring-integration/reference/channel.html>
- Confluent 文档，“Schema Registry”。<https://docs.confluent.io/platform/current/schema-registry/index.html>
- AsyncAPI 文档。<https://www.asyncapi.com/docs>
- TypeScript 手册，“Narrowing”。<https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- JSON Schema。<https://json-schema.org/>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年。第 4 章“Encoding and Evolution”讲述了模式与兼容性。
- Wikipedia，“Type safety”。<https://en.wikipedia.org/wiki/Type_safety>
