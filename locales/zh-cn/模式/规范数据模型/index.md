---
title: 规范数据模型
slug: 规范数据模型
category: enterprise-integration
kind: pattern
summary: 为系统之间交换的消息定义一种独立于应用程序的数据格式，使每一个系统只需要与这种格式相互转换，而不是与其他每一个系统的格式相互转换。
aliases:
  - 规范模型
  - 公共数据模型
  - 企业数据模型
  - Canonical Model
  - Common Data Model
  - Enterprise Data Model
tags:
  - messaging
  - message-transformation
  - data-modeling
  - integration
related:
  - 规范化器
  - 消息转换器
  - 限界上下文
  - 发布语言
  - 防腐层
  - 容错读取者
  - 消费者驱动契约
  - 消息总线
---
# 规范数据模型

## 概要

规范数据模型是一种用于系统所交换数据的、共享的、独立于应用程序的格式。每一个应用程序都在它自己的内部模型与规范模型之间进行转换，而从不直接转换为另一个应用程序的格式。对于 N 个应用程序，你需要大约 2N 个转换器，而不是最多 N × (N − 1) 个，而增加一个应用程序意味着只为一种格式编写转换器，而不是为其他每一个应用程序的格式编写。

## 别名

规范模型（Canonical model）、公共数据模型（Common data model）、企业数据模型（Enterprise data model，当它的范围是整个组织时）、公共信息模型（Common information model）。

## 意图

通过引入一种所有应用程序都同意、而没有任何一个应用程序拥有的中间格式，最小化那些使用不同数据格式的被集成应用程序之间的依赖。

## 问题

一家中等规模的零售商运营着一个网上商店、它的门店中的一个销售点系统、一个仓库管理系统、一个用于财务的[企业资源计划](https://en.wikipedia.org/wiki/Enterprise_resource_planning)（ERP）系统，以及一个客户关系管理（CRM）工具。它们每一个都有自己的订单概念。网上商店把价格存储为带有一个币种字段的十进制字符串。销售点系统使用以分为单位的整数，并假定币种是欧元。ERP 有一个带有它自己的客户编号的头部加订单行结构。仓库关心的是 SKU 和数量，对价格毫不关心。

最初的集成是点对点构建的。网上商店以 ERP 的格式向 ERP 发送订单，以仓库的格式向仓库发送订单。销售点系统也同样如此，带着它自己的一对转换器。然后 CRM 想要来自两个渠道的订单，于是又出现了两个转换器。五个都要交换订单的系统可能需要最多 20 个有向的转换，而一个系统中的每一次格式变化都会波及每一个与它打交道的转换器。当 ERP 被替换时，团队发现有十一段产生 ERP 格式消息的代码，分属于四个团队。

转换逻辑并不难。问题在于它的形态：一张两两依赖的网，其中每一个系统的内部模型都渗透到了其他每个人的集成代码之中。

## 背景与制约因素

- **应用程序保留它们自己的模型。** 套装软件、遗留系统和被收购的产品不会采用一个公共的内部模型，也不应当必须这样做。
- **两两转换的扩展性很差。** 可能的转换器的数量随着应用程序数量的平方增长。
- **替换一个系统应当是局部的。** 你想要更换 ERP，而不必重写每一个与它打交道的集成。
- **一种共享的格式就是一份共享的契约。** 每个人都依赖于它，所以修改它代价高昂，并且需要治理。
- **达成一致是困难的。** 不同的部门用“客户”或“订单”所指的确实是不同的东西。一个试图满足所有部门的模型可能会变得庞大而含糊。
- **额外的跳转是有代价的。** 两次转换而不是一次，增加了处理时间以及又一个可能出现缺陷的地方。

## 解决方案

为每一种跨越系统边界的业务消息设计一种独立于任何参与应用程序的数据格式：`Order`、`Customer`、`Shipment` 等等。把它作为一个带有清晰语义的模式发布出来：单位、币种、时区、标识符方案、必需和可选的字段。每一个发送消息的应用程序都从它的内部模型转换为规范格式；每一个接收消息的应用程序都从规范格式转换为它的内部模型。消息基础设施、路由器和共享服务只会看到规范消息。

参与者有：

- **规范模式**：达成一致的消息格式，带有版本和文档，常常用 JSON Schema、Apache Avro、Protocol Buffers 或 XML Schema 来表达。
- **应用程序转换器**：每个应用程序和每种消息类型一个入站和一个出站的[消息转换器](../消息转换器/)，通常存在于应用程序的[通道适配器](../通道适配器/)之中或者旁边。
- **规范化器**：在好几种遗留格式为同一种规范消息提供数据的地方，一个[规范化器](../规范化器/)会把它们全部转换过来。
- **治理**：模式的一位负责人以及一个变更流程，因为每一个参与者都依赖于它。

规范模型是一种数据交换格式，既不是一个数据库模式，也不是任何服务的内部领域模型。要把这个区别把握清楚。绝不应当强迫应用程序在内部使用规范类型；要点在于它们的内部类型仍然属于它们自己。

把这个模式与它的邻居区分开来也会有所帮助。一个规范化器是一种把一种消息的多种格式转换为单一格式的机制；规范数据模型是那种达成一致的格式本身。一种[发布语言](../发布语言/)，来自领域驱动设计，是一种在限界上下文之间使用的、有完善文档的共享语言，而一个规范模型是提供它的一种方式。一个[共享内核](../共享内核/)在两个团队之间共享实际的模型代码；一个规范模型只共享传输格式。

## 结构

```mermaid
flowchart LR
    SHOP[Online shop] -- shop to canonical --> BUS((Canonical Order messages))
    POS[Point of sale] -- POS to canonical --> BUS
    BUS -- canonical to ERP --> ERP[ERP]
    BUS -- canonical to WMS --> WMS[Warehouse]
    BUS -- canonical to CRM --> CRM[CRM]
```

每一条边都是一个由那一侧的应用程序拥有的转换器。中心只承载规范消息。替换 ERP 意味着编写一个新的从规范格式到 ERP 的转换器；网上商店、销售点系统、仓库和 CRM 都原封不动。增加一个移动应用作为新的订单来源，意味着一个从应用到规范格式的转换器，而每一个现有的消费者都会免费地收到它的订单。

## 示例

这个 TypeScript 示例定义了一个规范 `Order` 消息的版本 2，带有显式的单位和标识符方案，并在边界处有一个运行时校验器。然后它展示了网上商店的出站转换器和 ERP 的入站转换器。这两个应用程序从不引用彼此的类型。

```typescript
// canonical/order.v2.ts: published by the integration team, consumed by everyone.
export interface CanonicalMoney {
  amountMinor: number;   // integer minor units, for example cents
  currency: string;      // ISO 4217 code, for example "EUR"
}

export interface CanonicalOrderLine {
  sku: string;           // global SKU from the product information system
  quantity: number;
  unitPrice: CanonicalMoney;
}

export interface CanonicalOrderV2 {
  schema: "com.example.order/v2";
  orderId: string;       // globally unique, assigned by the sales channel
  channel: "web" | "store" | "mobile";
  customerId: string;    // golden customer ID from the master data service
  placedAt: string;      // ISO 8601 in UTC
  lines: CanonicalOrderLine[];
  total: CanonicalMoney;
}

export function assertCanonicalOrder(value: unknown): asserts value is CanonicalOrderV2 {
  const o = value as Partial<CanonicalOrderV2>;
  const problems: string[] = [];
  if (o.schema !== "com.example.order/v2") problems.push("schema");
  if (typeof o.orderId !== "string" || o.orderId.length === 0) problems.push("orderId");
  if (typeof o.customerId !== "string") problems.push("customerId");
  if (typeof o.placedAt !== "string" || !o.placedAt.endsWith("Z")) problems.push("placedAt must be UTC");
  if (!Array.isArray(o.lines) || o.lines.length === 0) problems.push("lines");
  for (const line of o.lines ?? []) {
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) problems.push(`quantity for ${line.sku}`);
    if (!Number.isInteger(line.unitPrice.amountMinor)) problems.push(`unitPrice for ${line.sku}`);
  }
  if (problems.length > 0) throw new Error(`Invalid canonical order: ${problems.join(", ")}`);
}
```

网上商店的内部模型使用十进制字符串和它自己的客户编号。它的出站转换器负责这种转换：

```typescript
// shop/integration/to-canonical.ts
import type { CanonicalOrderV2 } from "../../canonical/order.v2";
import { assertCanonicalOrder } from "../../canonical/order.v2";

interface ShopOrder {
  id: string;
  webCustomerId: number;
  createdAt: Date;
  currency: "EUR" | "USD";
  items: { productCode: string; qty: number; price: string }[];
}

const toMinor = (decimal: string): number => Math.round(Number.parseFloat(decimal) * 100);

export function shopOrderToCanonical(
  order: ShopOrder,
  resolveCustomer: (webCustomerId: number) => string,
): CanonicalOrderV2 {
  const lines = order.items.map((item) => ({
    sku: item.productCode,
    quantity: item.qty,
    unitPrice: { amountMinor: toMinor(item.price), currency: order.currency },
  }));
  const canonical: CanonicalOrderV2 = {
    schema: "com.example.order/v2",
    orderId: `web-${order.id}`,
    channel: "web",
    customerId: resolveCustomer(order.webCustomerId),
    placedAt: order.createdAt.toISOString(),
    lines,
    total: {
      amountMinor: lines.reduce((sum, l) => sum + l.unitPrice.amountMinor * l.quantity, 0),
      currency: order.currency,
    },
  };
  assertCanonicalOrder(canonical); // fail at the sender, not at five receivers
  return canonical;
}
```

ERP 的入站转换器只知道规范格式以及 ERP 自己的文档布局：

```typescript
// erp/integration/from-canonical.ts
import type { CanonicalOrderV2 } from "../../canonical/order.v2";
import { assertCanonicalOrder } from "../../canonical/order.v2";

interface ErpSalesDocument {
  docType: "SO";
  externalRef: string;
  debtor: string;
  postingDate: string; // YYYY-MM-DD
  currency: string;
  positions: { posNo: number; material: string; qty: number; netValue: number }[];
}

export function canonicalToErp(message: unknown, debtorFor: (customerId: string) => string): ErpSalesDocument {
  assertCanonicalOrder(message);
  return {
    docType: "SO",
    externalRef: message.orderId,
    debtor: debtorFor(message.customerId),
    postingDate: message.placedAt.slice(0, 10),
    currency: message.total.currency,
    positions: message.lines.map((line, index) => ({
      posNo: (index + 1) * 10,
      material: line.sku,
      qty: line.quantity,
      netValue: (line.unitPrice.amountMinor * line.quantity) / 100,
    })),
  };
}
```

有两个细节承载了大部分的价值。规范模式显式地说明了它的单位和标识符方案（最小货币单位、[ISO 4217](https://en.wikipedia.org/wiki/ISO_4217) 币种代码、UTC 时间戳、一个主数据客户 ID），这消除了两两集成所积累下来的那些无声的分歧。而且两侧都在边界处进行校验，所以一条格式错误的消息会在它被产生的地方被捕获。`schema` 字段充当一个版本标记，所以一个 v3 可以与 v2 并行引入。

## 何时使用

- 好几个应用程序交换同样种类的业务数据，而点对点转换的数量正在增长。
- 你预计会随着时间的推移替换或增加应用程序，并希望每一次变化都保持局部性。
- 你运行着共享的集成服务（路由、审计、分析），它们应当理解一种格式而不是许多种。
- 不同的系统在单位、标识符或时区上存在分歧，而你需要在边界处有一个权威的定义。
- 你向外部合作伙伴发布数据，并想要一份与你的内部系统解耦的稳定契约。

## 何时不使用

- 只有两三个系统交换数据。直接的转换器更简单，而规范层只会增加跳转而没有任何收益。
- 你想让规范模型成为每一个服务的内部模型。这会把一种传输格式变成一个分布式单体；让内部模型保持独立。
- 参与的领域用同一个词所指的确实是不同的东西，而强行采用一个定义会抹去那些重要的区别。转而对独立的[限界上下文](../限界上下文/)进行建模，并进行显式的转换。
- 你无法为它配备治理的人手。一个没有负责人的规范模型会腐化成一个堆满可选字段的垃圾场。
- 团队需要独立而快速地演进它们的契约。用[消费者驱动契约](../消费者驱动契约/)进行检查的、狭窄的、针对特定消费者的契约，可能会更好地为你服务。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 转换器随着应用程序的数量线性增长，而不是平方增长 | 每一条消息都要被转换两次，增加了延迟和代码 |
| 替换或增加一个应用程序是一个局部的修改 | 模型成为一个变化缓慢的共享依赖 |
| 单位、标识符和语义有一个权威的定义 | 企业范围的模型往往会膨胀成含糊的、大部分都是可选字段的结构 |
| 共享的基础设施只处理一种格式 | 需要治理、版本管理和一位负责人 |
| 外部合作伙伴契约的天然基础 | 可能会掩盖领域之间真实的语义差异 |

核心矛盾在于范围。一个针对一种被充分理解的消息类型、由少数几个系统共享的规范模型是廉价的，并且很快就能收回成本。一个试图为每一个部门描述每一个概念的企业范围的规范模型，往往会成为公司中变化最慢的产物，每一次修改都需要那些对它并不关心的团队签字同意。领域驱动设计对“企业数据模型”的批评在这里同样适用：含义随上下文而变化。务实的答案是让规范模型保持小巧，把范围限定在一个领域或一个[消息总线](../消息总线/)上，标注版本，并只限于那些真正跨越边界的东西。

## 实现要点

- **从真实的消息开始，而不是从一个理想的模型开始。** 根据系统今天实际交换的东西来定义规范格式，然后再让它成长。一个自上而下的“关于一位客户的一切”的模型很少能在与集成工作的接触中幸存下来。
- **说明语义，而不仅仅是结构。** 一个名为 `amount` 的字段，如果没有它的单位、币种和舍入规则，就毫无用处。在模式中把它们记录下来。
- **审慎地标注版本。** 在兼容的版本中增加可选字段；为破坏性的变化引入一个新的主版本，并在消费者迁移之前同时运行两者。一个模式注册表可以帮助强制执行兼容性规则。
- **让读取者保持容错。** 消费者应当忽略未知的字段，采用[容错读取者](../容错读取者/)的风格，使增量式的修改不会破坏它们。
- **由应用程序拥有转换器。** 了解应用程序模型的团队应当拥有它的转换器，常常是在一个[防腐层](../防腐层/)之中。一个编写每一个转换器的中央团队会成为一个瓶颈。
- **让主数据引用保持显式。** 决定规范模型使用哪一个系统的标识符，并提供查找服务来转换本地的 ID。
- **用共享的测试数据进行测试。** 随模式一起发布示例规范消息，并在每一个应用程序的测试套件中让每一个转换器针对它们运行。

## 已知应用

- 行业标准在组织之间充当规范模型：医疗保健领域的 HL7 FHIR、金融消息传递领域的 ISO 20022，以及用于采购和开票文档的 OASIS 通用商业语言（UBL）。
- 分布式管理任务组（DMTF）的公共信息模型（CIM）提供了一个用于描述 IT 基础设施的规范模型。
- CloudEvents，一份云原生计算基金会的规范，为事件元数据标准化了一个规范的信封，而把负载留给每一个领域。
- [企业服务总线](https://en.wikipedia.org/wiki/Enterprise_service_bus)部署常常把规范消息格式定义为总线上唯一允许的格式，由适配器在每一个端点处进行转换。

## 相关模式

- [规范化器](../规范化器/)：把一种消息的多种传入格式转换为规范格式。
- [消息转换器](../消息转换器/)：一个规范模型中每一条边的构建块。
- [限界上下文](../限界上下文/)：解释了为什么一个用于一切的模型会失败；一个规范模型应当尊重上下文的边界。
- [发布语言](../发布语言/)：领域驱动设计中表示一种有文档记录的共享交换语言的术语；一个规范模型是一种常见的实现。
- [防腐层](../防腐层/)：保护一个应用程序的内部模型不受规范模型的影响，反之亦然。
- [容错读取者](../容错读取者/)：让消费者能够挺过对规范模式的增量式修改。
- [消费者驱动契约](../消费者驱动契约/)：一种让契约保持狭窄并经过测试的替代或补充方案。
- [消息总线](../消息总线/)：一种通常强制要求一种规范格式的共享消息基础设施。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。第 8 章“Message Transformation”介绍了 Canonical Data Model。
- Gregor Hohpe 和 Bobby Woolf，“Canonical Data Model”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/CanonicalDataModel.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。第 14 章“Maintaining Model Integrity”讲述了限界上下文、发布语言和防腐层。
- Martin Fowler，“BoundedContext”，martinfowler.com，2014 年。<https://martinfowler.com/bliki/BoundedContext.html>
- Martin Fowler，“TolerantReader”，martinfowler.com，2011 年。<https://martinfowler.com/bliki/TolerantReader.html>
- Sam Newman，*Building Microservices*，第 2 版，O'Reilly，2021 年。
- Confluent，“Schema Registry”，Confluent 文档。<https://docs.confluent.io/platform/current/schema-registry/index.html>
- CloudEvents 规范。<https://cloudevents.io/>
- Wikipedia，“Canonical model”。<https://en.wikipedia.org/wiki/Canonical_model>
