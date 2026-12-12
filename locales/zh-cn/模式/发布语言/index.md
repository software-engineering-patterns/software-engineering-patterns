---
title: 发布语言
slug: 发布语言
category: domain-driven-design
kind: pattern
summary: 在限界上下文之间用一种有良好文档记录的、共享的语言交换信息，每一方都在这种语言与自己的模型之间进行翻译，而不是使用任何一个上下文的内部模型。
aliases:
  - PL
tags:
  - domain-driven-design
  - strategic-design
  - context-mapping
  - integration
  - schemas
related:
  - 开放主机服务
  - 防腐层
  - 遵奉者
  - 规范数据模型
  - 上下文映射
  - 容错读取者
  - 领域事件
  - 消费者驱动契约
---
# 发布语言

## 概要

发布语言是一种在[限界上下文](../限界上下文/)之间交换领域信息的、有文档记录的共享格式。每一个上下文保留它自己的内部模型，并在它的边界处与发布语言进行相互翻译。这种语言可能是一个行业标准，例如 iCalendar 或 HL7 FHIR，也可能是一种由你的组织定义并拥有的语言，例如一组带版本的事件模式。无论哪种方式，它都被写了下来、带有版本，并独立于任何一个团队的代码。

## 别名

PL，主要出现在[上下文映射](../上下文映射/)图上，在那里它常常出现在 OHS（[开放主机服务](../开放主机服务/)）旁边。

## 意图

为两个或更多的限界上下文提供一种精确的、有文档记录的、稳定的共同沟通媒介，使翻译在每个上下文中只进行一次，翻译为一种已知的语言，而不是在每一对上下文之间各进行一次，翻译为彼此的内部模型。

## 问题

一家物流公司运行着三个关心发货的系统：客户在其中创建发货的订舱上下文、规划卡车路段的路线规划上下文，以及向客户开具发票的计费上下文。早期，订舱只是把它的 `Shipment` 类序列化为 JSON，并把它发送给其他系统。路线规划和计费各自编写了解析那个 JSON 的代码。

然后订舱在一次重构中把 `weight` 重命名为 `grossWeightKg`。路线规划在凌晨 2 点出了问题。计费没有出问题，却悄无声息地开始以零重量为每一次发货开具发票，因为它的解析器把缺失的字段默认为零。没有人写下过这条消息意味着什么、哪些字段是必填的，或者它们使用什么单位。“集成格式”就是订舱的类在那一周碰巧的样子。

现在第四个上下文，海关，需要发货数据，而一个外部合作伙伴也想要它。把订舱的内部模型复制给他们，会把四个系统都拴在一个团队的重构时间表上。要求每一对系统就它们自己的格式达成一致，会造成一张随着系统数量的平方增长的格式之网。

## 背景与制约因素

- **内部模型应当自由地演进。** 每一个限界上下文都会随着学习而细化它的模型。直接暴露那个模型会让每一次重构都成为一个跨团队的事件。
- **翻译是不可避免的。** 上下文有意地拥有不同的模型，所以必须有某个东西进行翻译。问题在于在什么之间进行翻译。
- **成对的格式无法扩展。** 当有 n 个上下文交换数据时，成对的翻译接近 n 的平方。一种共享的中心语言每个上下文只需要一次翻译。
- **歧义的代价很高。** 当单位、时区、可选性和标识符格式是隐含的而不是被明确说明的时候，它们会导致真实的缺陷。
- **标准可能已经存在。** 许多领域都有成熟的交换语言。当一种语言已经存在时发明你自己的语言，既浪费精力，又限制了合作伙伴。
- **一种共享的语言本身就是一个依赖。** 修改它需要与每一个参与者协调，所以它必须缓慢地、以兼容的方式变化。

## 解决方案

挑选或设计一种有良好文档记录的共享语言，它可以携带上下文需要交换的领域信息，并让每一个上下文在它的边界处与它进行相互翻译。这种语言有一个归属：一份规范、一个模式仓库或者一份标准文档，由某个人拥有，并显式地进行版本控制。

参与者有：

- **发布语言**：被交换的信息的词汇、结构和语义，以一份规范的形式写下来（JSON Schema、Protocol Buffers、Avro、XML Schema、一份 OpenAPI 或 AsyncAPI 文档，或者一个行业标准），并配有描述含义、单位和不变量的文字。
- **负责者**：维护这种语言及其版本策略的团队或标准机构。
- **生产者**：在发送时从它们的内部模型翻译为这种语言的上下文。
- **消费者**：在接收时从这种语言翻译为它们的内部模型的上下文，常常是在一个[防腐层](../防腐层/)中，或者作为一个[遵奉者](../遵奉者/)直接采纳它。
- **验证器和工具**：根据规范生成的类型、运行时验证、兼容性检查和文档。

发布语言关注的是语言；[开放主机服务](../开放主机服务/)关注的是协议（操作和访问）。它们常常被结合在一起：一个开放主机服务说的是一种发布语言。但一种发布语言在没有任何服务的情况下也能工作，例如作为一种以批次方式交换的文件格式，或者作为一个消息代理上的事件载荷。

它也不同于[规范数据模型](../规范数据模型/)，后者是一个组织中所有应用程序都映射到的一个数据模型的企业集成模式。一个规范模型常常力图涵盖整个企业，并且往往会变成一个缓慢变化的、为所有人包罗万象的模式。一种发布语言的范围被限定在特定的上下文之间的一种特定的交换上，并且可能有好几种。

## 结构

```mermaid
flowchart LR
    Booking["Booking context<br/>internal Shipment model"] -- translate out --> PL[("Published language<br/>shipment.booked v1<br/>schema + docs")]
    PL -- translate in --> Routing["Routing context<br/>Leg, Load"]
    PL -- translate in --> Billing["Billing context<br/>ChargeableItem"]
    PL -- translate in --> Customs["Customs context<br/>Declaration"]
    PL -- as-is --> Partner["External partner"]
```

发布语言作为一个有文档记录的产物位于中间，而不是作为一个运行中的组件。订舱把它的内部 `Shipment` 翻译为一条 `shipment.booked` v1 消息。每一个消费者把那条消息翻译为它自己的模型。当订舱进行重构时，只有订舱的出站翻译会改变。当语言本身需要增长时，它的负责者以一种兼容的方式添加可选字段，或者在旧版本旁边发布一个新版本。

## 示例

订舱团队拥有一种针对发货事件的小型发布语言。规范存在于一个共享的包中；TypeScript 类型和一个运行时验证器是它的代码形式。真实的团队常常根据 JSON Schema 或 Protocol Buffers 生成这两者；这个手写的版本展示了重要的东西。

```typescript
// @acme/shipping-language: the published language, versioned independently of any service.
export const SHIPMENT_BOOKED_V1 = "com.acme.shipping.shipment.booked.v1" as const;

/** Weights are in kilograms; dimensions in centimeters; times are ISO 8601 UTC. */
export interface ShipmentBookedV1 {
  type: typeof SHIPMENT_BOOKED_V1;
  shipmentId: string;          // "SHP-" followed by 10 digits
  bookedAt: string;
  origin: { countryCode: string; postalCode: string };      // ISO 3166-1 alpha-2
  destination: { countryCode: string; postalCode: string };
  pieces: { grossWeightKg: number; lengthCm: number; widthCm: number; heightCm: number }[];
  declaredValue?: { amount: string; currency: string };     // decimal string, ISO 4217
}

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; errors: string[] };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isPositive = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;

export function parseShipmentBookedV1(input: unknown): ValidationResult<ShipmentBookedV1> {
  const errors: string[] = [];
  if (!isRecord(input)) return { ok: false, errors: ["message must be an object"] };
  if (input.type !== SHIPMENT_BOOKED_V1) errors.push(`unexpected type ${String(input.type)}`);
  if (typeof input.shipmentId !== "string" || !/^SHP-\d{10}$/.test(input.shipmentId)) errors.push("shipmentId is malformed");
  if (typeof input.bookedAt !== "string" || Number.isNaN(Date.parse(input.bookedAt))) errors.push("bookedAt must be ISO 8601");
  for (const end of ["origin", "destination"] as const) {
    const place = input[end];
    if (!isRecord(place) || typeof place.countryCode !== "string" || !/^[A-Z]{2}$/.test(place.countryCode)) {
      errors.push(`${end}.countryCode must be ISO 3166-1 alpha-2`);
    }
  }
  if (!Array.isArray(input.pieces) || input.pieces.length === 0) errors.push("pieces must be a non-empty array");
  else input.pieces.forEach((p: unknown, i) => {
    const piece = isRecord(p) ? p : undefined;
    if (!piece || !["grossWeightKg", "lengthCm", "widthCm", "heightCm"].every((k) => isPositive(piece[k]))) {
      errors.push(`pieces[${i}] needs positive weight and dimensions`);
    }
  });
  // Unknown extra fields are ignored on purpose, so the language can grow additively.
  return errors.length ? { ok: false, errors } : { ok: true, value: input as unknown as ShipmentBookedV1 };
}
```

订舱上下文从它自己的模型向外翻译。它的内部 `Shipment` 使用磅和英寸，因为它的客户大多在美国；发布语言并不关心这一点。

```typescript
import { SHIPMENT_BOOKED_V1, type ShipmentBookedV1 } from "@acme/shipping-language";

interface Parcel { weightLb: number; dimsIn: [number, number, number] }
interface Shipment {
  id: string;
  createdAt: Date;
  from: { country: string; zip: string };
  to: { country: string; zip: string };
  parcels: Parcel[];
  insuredValueCents?: number;
}

const LB_TO_KG = 0.45359237;
const IN_TO_CM = 2.54;
const round = (n: number, places = 2) => Math.round(n * 10 ** places) / 10 ** places;

export function toShipmentBookedV1(s: Shipment): ShipmentBookedV1 {
  return {
    type: SHIPMENT_BOOKED_V1,
    shipmentId: s.id,
    bookedAt: s.createdAt.toISOString(),
    origin: { countryCode: s.from.country, postalCode: s.from.zip },
    destination: { countryCode: s.to.country, postalCode: s.to.zip },
    pieces: s.parcels.map((p) => ({
      grossWeightKg: round(p.weightLb * LB_TO_KG),
      lengthCm: round(p.dimsIn[0] * IN_TO_CM, 1),
      widthCm: round(p.dimsIn[1] * IN_TO_CM, 1),
      heightCm: round(p.dimsIn[2] * IN_TO_CM, 1),
    })),
    ...(s.insuredValueCents !== undefined && {
      declaredValue: { amount: (s.insuredValueCents / 100).toFixed(2), currency: "USD" },
    }),
  };
}
```

计费上下文向内翻译，翻译为一个只知道计费重量的模型。

```typescript
import { parseShipmentBookedV1 } from "@acme/shipping-language";

interface ChargeableItem { shipmentRef: string; chargeableKg: number; lane: string }

const VOLUMETRIC_DIVISOR = 5000; // cm³ per kg, a common carrier convention

export function onShipmentBooked(raw: unknown): ChargeableItem {
  const parsed = parseShipmentBookedV1(raw);
  if (!parsed.ok) throw new Error(`Rejected shipment.booked message: ${parsed.errors.join("; ")}`);
  const m = parsed.value;

  const chargeableKg = m.pieces.reduce((sum, p) => {
    const volumetric = (p.lengthCm * p.widthCm * p.heightCm) / VOLUMETRIC_DIVISOR;
    return sum + Math.max(p.grossWeightKg, volumetric);
  }, 0);

  return {
    shipmentRef: m.shipmentId,
    chargeableKg: Math.ceil(chargeableKg * 2) / 2, // bill in half-kilogram steps
    lane: `${m.origin.countryCode}-${m.destination.countryCode}`,
  };
}
```

如果订舱以后在内部改用公制，只有 `toShipmentBookedV1` 会改变。如果路线规划需要一个危险品标志，语言的负责者就在 v1 中添加一个可选的 `dangerousGoods` 字段，而忽略未知字段的消费者会继续工作。

## 何时使用

- 好几个上下文或者外部合作伙伴交换同一种信息。
- 你希望生产者可以在不与每一个消费者协调的情况下重构它们的内部模型。
- 数据的含义（单位、代码、时区、可选性）已经导致或者可能导致缺陷。
- 对于这种交换，一个行业标准已经存在：日历、医疗记录、金融消息、[电子数据交换](https://en.wikipedia.org/wiki/Electronic_data_interchange)。
- 你发布许多消费者订阅的[领域事件](../领域事件/)，而那些事件需要一个持久的契约。
- 你暴露了一个[开放主机服务](../开放主机服务/)，并需要对它的消息进行精确的描述。

## 何时不使用

- 两个上下文只有一个紧密协作的团队和一个集成点。一个[共享内核](../共享内核/)或者一个简单的约定格式可能比一种正式的语言更廉价。
- 领域仍然不稳定，还没有人知道正确的概念是什么。过早地进行形式化会冻结猜测。
- 你想用一个模式对整个企业进行建模。那是一个[规范数据模型](../规范数据模型/)，有着它自己的代价；让发布语言的范围限定在真实的交换上。
- 数据纯粹是一个限界上下文的内部数据。内部的持久化格式不需要发布。
- 一个现有的标准是合适的，但你为了舒适更愿意发明你自己的语言。从长远来看，采纳标准通常更廉价。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 生产者和消费者独立地演进它们的内部模型 | 每一个上下文都要为与这种语言之间的相互翻译付出代价 |
| 翻译随着参与者的数量线性增长，而不是平方增长 | 这种语言变成了一个变化缓慢的共享依赖 |
| 精确的语义（单位、代码、可选性）减少了集成缺陷 | 设计一种好的语言需要领域专业知识和用心 |
| 标准语言为合作伙伴和现成的工具打开了大门 | 标准可能很庞大、很复杂，并且只有部分相关 |
| 规范使生成的类型、验证和文档成为可能 | 治理（所有权、审查、版本控制）增加了流程 |

核心矛盾在于一种足够通用、可以服务许多参与者的语言与一种足够具体、可以保持精确的语言之间。一种试图涵盖每一种用途的语言会变成一个庞杂而含糊的模式；一种与单个生产者贴合得过于紧密的语言，就只是那个生产者的内部模型加上一个版本号。把每一种发布语言的范围限定在一种清晰的交换上，像对待语法一样仔细地写下语义，并以添加的方式演进它。

## 实现要点

- **写下语义，而不仅仅是模式。** 一个模式说 `grossWeightKg` 是一个数字。文档必须说明它是毛重、以千克为单位、按件计算，并且大于零。
- **把语言的版本与服务分离开来。** 单独打包它，带有它自己的版本号，理想情况下遵循[语义化版本](../语义化版本/)。
- **优先使用添加性的变更。** 添加可选字段；永远不要改变一个现有字段的用途。消费者应当宽容地读取（参见[容错读取者](../容错读取者/)）。
- **自动检查兼容性。** 用于 Avro、Protocol Buffers 或 JSON Schema 的模式注册中心可以在发布时拒绝不兼容的变更。[消费者驱动契约](../消费者驱动契约/)提供了关于消费者实际依赖于什么的证据。
- **为元数据使用信封。** 诸如 CloudEvents 之类的标准把事件元数据（类型、来源、时间、id）与领域载荷分离开来，这让你的语言保持专注。
- **把翻译保留在边缘。** 生产者和消费者在一个专门的映射模块中进行翻译，永远不要分散在领域代码之中。
- **不要让一个库变成语言。** 分发生成的类很方便，但事实来源是规范，而不是包。

## 已知应用

- iCalendar（RFC 5545）是一种针对日历数据的发布语言，来自不同供应商的日历应用程序都与它进行相互翻译。
- HL7 FHIR 把诸如 `Patient` 和 `Observation` 之类的资源定义为一种用于医疗数据交换的发布语言。
- ISO 20022 定义了全世界的支付系统和银行所使用的金融消息。
- 诸如 UN/EDIFACT 和 ANSI X12 之类的电子数据交换标准长期以来一直作为贸易伙伴之间的发布语言。
- CloudEvents，一个云原生计算基金会的规范，跨平台地标准化了事件消息的信封。

## 相关模式

- [开放主机服务](../开放主机服务/)：一个上下文借以提供访问的协议；它通常说的是一种发布语言。
- [防腐层](../防腐层/)：一个消费者从发布语言翻译为它自己的模型的地方。
- [遵奉者](../遵奉者/)：一个把发布语言采纳为它的模型的消费者；当这种语言是一个设计良好的标准时，这要安全得多。
- [规范数据模型](../规范数据模型/)：一个企业范围的共享模型；一种发布语言更窄，其范围被限定在特定的交换上。
- [领域事件](../领域事件/)：跨越上下文边界的事件是一种发布语言的首要候选。
- [容错读取者](../容错读取者/)：让这种语言可以在不破坏任何人的情况下增长的消费者纪律。
- [消费者驱动契约](../消费者驱动契约/)：揭示消费者依赖于这种语言的哪些部分的测试。
- [上下文映射](../上下文映射/)：PL 关系被记录的地方。

## 参考文献与延伸阅读

- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年，第 14 章“Maintaining Model Integrity”。<https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans，*Domain-Driven Design Reference: Definitions and Pattern Summaries*，Domain Language，2015 年。<https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年，第 3 章“Context Maps”和第 13 章“Integrating Bounded Contexts”。<https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vlad Khononov，*Learning Domain-Driven Design*，O'Reilly Media，2021 年，第 4 章“Integrating Bounded Contexts”。<https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Gregor Hohpe 和 Bobby Woolf，“Canonical Data Model”，*Enterprise Integration Patterns*，Addison-Wesley，2003 年。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/CanonicalDataModel.html>
- Microsoft，“Using domain analysis to model microservices”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- B. Desruisseaux（编），“Internet Calendaring and Scheduling Core Object Specification (iCalendar)”，RFC 5545，IETF，2009 年。<https://www.rfc-editor.org/rfc/rfc5545>
- HL7，“FHIR”。<https://hl7.org/fhir/>
- CloudEvents 规范，云原生计算基金会。<https://cloudevents.io/>
- Wikipedia，“ISO 20022”。<https://en.wikipedia.org/wiki/ISO_20022>
