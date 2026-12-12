---
title: 大型预先设计
slug: 大型预先设计
category: anti-patterns
kind: anti-pattern
summary: 试图在编写任何代码之前完成并冻结整个设计，于是决定是在你知道得最少的时候作出的。
aliases:
  - 大型预先设计
  - BDUF
  - 大型前期设计
  - 大型前期建模
  - Big Up-Front Design
  - Big Modeling Up Front
tags:
  - software-design
  - process
  - agile
  - architecture
related:
  - 你不会需要它
  - 分析瘫痪
  - 行走骨架
  - 探针
  - 曳光弹
  - 夸夸其谈通用性
  - 架构决策记录
  - 保持简单
---
# 大型预先设计

## 概要

大型预先设计（BDUF）是这样一种实践：为一个系统产出一份完整的、详细的设计，常常是好几百页的模型和规格说明，并在实现开始之前批准它。它的吸引力是真实的：思考比编码更便宜，而在纸面上修复一个设计比在生产环境中修复它花费更少。麻烦在于，详细的设计是在你对问题知道得最少的时刻写下的，然后它被当作一份合同来对待。当现实与它不一致时（这会在几周之内发生），团队要么遵循一个它明知是错误的设计，要么把精力花在为这份文档辩护上。

## 别名

BDUF、大型前期设计（big up-front design）、大型前期建模（big modeling up front）。这个术语是由[极限编程](https://en.wikipedia.org/wiki/Extreme_programming)（XP）社区推广开来的，作为 XP 所反对的东西。与之相对的方法被称为增量式、演进式或涌现式设计，而中间地带有时被称为“足够的前期设计”或“粗略的前期设计”。

## 症状

- **一个漫长的、没有可运行软件的设计阶段。** 从项目启动到第一行生产代码之间要经过好几个月。
- **把设计文档作为交付物。** 成功是以规格说明、类图和接口定义的签核来衡量的，而不是以能工作的功能来衡量的。
- **在不确定的领域中详尽的细节。** 文档为一个其规则还没有人与顾客确认过的功能指定了数据库列。
- **针对设计的变更请求。** 发现了一种更好方法的开发者必须提交一份正式的变更，所以他们常常不会这样做。
- **为想象中的未来而设的抽象。** 设计中包括了插件系统、通用规则引擎和多租户钩子，因为“我们最终会需要它们”。
- **文档与代码之间的鸿沟。** 六个月之后，设计文档描述的是一个并不存在的系统，而没有人更新它。

## 成因

- **来自另一个时代的变更成本曲线。** 早期的软件工程文献认为，在一个项目中越晚修复缺陷，代价就越高，这鼓励人们尽早确定一切。有了自动化测试、重构工具和频繁的交付，之后修改代码的成本远低于那些曲线所假设的。
- **合同与治理。** 固定价格的合同、阶段关卡审批以及采购流程奖励的是一份完成了的规格说明，因为它可以被估算、定价和审计。
- **通常被误读的[瀑布模型](https://en.wikipedia.org/wiki/Waterfall_model)。** Winston Royce 1970 年的论文常常被引用为顺序阶段的起源，然而 Royce 本人把纯粹顺序的版本描述为有风险的，并主张进行迭代，并先构建一个试点。
- **设计者与实现者的分离。** 当架构师把设计交给独立的团队时，设计必须是完整的，因为之后不会再有对话。
- **对返工的恐惧。** 那些曾经吃过一个糟糕的早期决定苦头的团队，会矫枉过正，试图在开始之前作出每一个决定。
- **把设计与文档相混淆。** 仔细地思考是有价值的；在你测试过其中任何一部分之前，就以最终的形式把它全部写下来，才是造成伤害的部分。

## 后果

- **决定是在信息最少的情况下作出的。** 设计锁定了对需求、负载和技术的种种猜测，而几周的构建本来就能检验它们。
- **延迟的反馈。** 在系统构建完成之前，用户什么都看不到，所以误解会在修复它们代价最高的时候才浮现出来。
- **过度构建的系统。** 为每一个预期的需求进行设计，会产生没有人使用的灵活性，它在代码层面上的结果就是[夸夸其谈通用性](../夸夸其谈通用性/)。每一个未被使用的抽象仍然需要被阅读、测试和维护。
- **在一个不断变化的世界中僵化的计划。** 市场、法规和优先级在设计阶段本身就在发生变化，所以被批准的设计在编码开始之前就可能已经过时了。
- **项目被取消时浪费的劳动。** 一个在设计阶段之后就停止的项目交付不了任何可用的东西。
- **信任的侵蚀。** 当代码与设计发生偏离时，文档就成了虚构的东西，而人们根本就不再阅读任何文档了。

## 示例

一家零售商想要在订单发货时给顾客发送电子邮件。设计阶段产出了一个通知平台：渠道是插件，路由是一个规则引擎，模板是带版本的，而投递被抽象为支持没有人要求过的短信、推送和 webhook。

```typescript
// Excerpt from the approved design, all written before the first email was sent.
interface NotificationChannel<TPayload> {
  readonly id: string;
  supports(kind: string): boolean;
  validate(payload: TPayload): ValidationResult;
  send(payload: TPayload, ctx: DeliveryContext): Promise<DeliveryReceipt>;
}
interface ChannelRegistry { register<T>(channel: NotificationChannel<T>): void; resolve(kind: string): NotificationChannel<unknown>[] }
interface RoutingRule { priority: number; matches(event: DomainEvent): boolean; channels(event: DomainEvent): string[] }
interface RuleEngine { addRule(rule: RoutingRule): void; evaluate(event: DomainEvent): string[] }
interface TemplateRepository { latest(templateId: string, locale: string, version?: number): Promise<Template> }
interface DeliveryContext { tenantId: string; correlationId: string; retryPolicy: RetryPolicy; quietHours?: QuietHours }

interface ValidationResult { ok: boolean; errors: string[] }
interface DeliveryReceipt { channelId: string; providerMessageId: string; acceptedAt: Date }
interface DomainEvent { type: string; tenantId: string; payload: Record<string, unknown> }
interface Template { id: string; version: number; subject: string; body: string }
interface RetryPolicy { maxAttempts: number; backoffMs: number }
interface QuietHours { startHour: number; endHour: number; timeZone: string }
```

四个月之后，这个平台有了一个注册表、一个规则引擎和一个模板存储，却还没有发送过任何一封发货邮件。当第一个真实的需求到来时，它并不合适：顾客希望每一批货物收到一封电子邮件，而订单可以分好几批发货，但设计把它建模为一个单一的 `OrderShipped` 事件。多租户的 `tenantId` 贯穿了每一个接口，尽管这家零售商恰好只有一个租户：它自己。

## 重构后的方案

进行足够的设计以理解问题和有风险的决定，然后构建能够端到端地交付第一个真实需求的最简单的东西，并让设计随着需求的到来而成长。Kent Beck 的 XP 把这称为增量设计；Fowler 的“Is Design Dead?”描述了重构和自动化测试如何让它变得切实可行。指导性的规则是[你不会需要它](../你不会需要它/)：为你现有的需求而构建，让代码保持足够干净以便修改，并在可能发生变化的地方保留几个接缝。

```typescript
export interface Shipment {
  orderId: string;
  shipmentId: string;
  customerEmail: string;
  carrier: string;
  trackingNumber: string;
  items: { name: string; quantity: number }[];
}

export interface EmailSender { send(to: string, subject: string, html: string): Promise<void> }

function shipmentEmail(s: Shipment): { subject: string; html: string } {
  const lines = s.items.map((i) => `<li>${i.quantity} x ${i.name}</li>`).join("");
  return {
    subject: `Your order ${s.orderId} is on its way`,
    html: `<p>Shipped with ${s.carrier}, tracking ${s.trackingNumber}.</p><ul>${lines}</ul>`,
  };
}

// The one seam that matters today: the email provider will change, the rest is unknown.
export async function notifyShipment(shipment: Shipment, email: EmailSender): Promise<void> {
  const { subject, html } = shipmentEmail(shipment);
  await email.send(shipment.customerEmail, subject, html);
}

// Usage
const consoleSender: EmailSender = { send: async (to, subject) => console.log(`to=${to} subject=${subject}`) };
await notifyShipment(
  { orderId: "A-1001", shipmentId: "S-1", customerEmail: "pat@example.com", carrier: "UPS", trackingNumber: "1Z999", items: [{ name: "Mug", quantity: 2 }] },
  consoleSender,
);
```

这在几天之内就能发布，并立即让团队了解到，顾客所关心的单位是货物批次，而不是订单。当短信作为一个真实的需求到来时，你添加第二个发送器和一个小小的偏好查找；如果出现了第三个和第四个渠道，那时才是遵循[三次法则](../三次法则/)提取出一个渠道接口的时候。设计仍然是经过深思熟虑的，但每一个决定都是在有证据支持它的时候作出的。

在不放弃设计的前提下，取代大型预先设计的实践：

1. **首先简要地设计有风险的部分。** 识别出那些逆转起来代价高昂的决定（数据所有权、公共 API、安全边界、核心技术），并认真思考它们。把它们记录在[架构决策记录](../架构决策记录/)中。
2. **构建一个[行走骨架](../行走骨架/)**或一个[曳光弹](../曳光弹/)：一个贯穿每一层、单薄的、端到端的切片，并且已经部署，使架构选择尽早接受现实的检验。
3. **为悬而未决的技术问题进行[探针](../探针/)**，有时间限制，用完即弃。
4. **推迟可逆转的决定。** Poppendieck 夫妇把这称为尽可能晚地作出决定：等到你拥有了信息，但不要等得太久，以至于决定被默认地作出了。
5. **在测试的支持下持续地进行重构**，使之后修改设计变得很便宜。没有这种纪律，“没有前期设计”就会变成根本没有设计。

## 何时使用

当变更确实代价高昂、或者反馈确实不可能获得时，大量的前期设计是正确的选择：

- **安全攸关的和受监管的系统。** 航空电子、医疗设备和铁路信号要求在实现之前有经过文档记录和评审的设计，而认证流程也期望有这些设计。
- **有着固定发布节点的硬件和固件。** 当芯片或设备只发货一次时，你无法在发布之后进行迭代。
- **公共的协议和文件格式。** 一个将由第三方实现的线路格式或公共 API 修改起来代价高昂，所以在发布之前进行仔细的设计是值得的。
- **组织之间的合同边界。** 当不同的公司构建不同的部分时，接口规格说明必须事先达成一致。
- **大型的、不可逆转的数据决定。** 针对将会保存数十亿条记录的系统的分区策略或标识符，值得首先进行真正的分析。

即使在这些情况下，原型、模拟和分阶段的发布也能减少你必须单纯在纸面上做对的东西的数量。

## 何时不使用

- **当需求不确定或可能会变化时。** 大多数业务软件都属于这一类。
- **当你能够快速部署并获得反馈时。** 来自可运行软件的反馈比任何文档都更可靠。
- **当设计涵盖了还没有人要求过的功能时。** 那是设计形式的[镀金](../镀金/)。
- **当设计阶段本身在不断增长时。** 如果你因为每一个答案都会引出新的问题而无法完成设计，你就陷入了[分析瘫痪](../分析瘫痪/)。
- **当团队拥有安全地进行重构的技能和测试时。** 那么推迟决定的成本就很低。

## 相关模式

- [你不会需要它](../你不会需要它/)：反对为想象中的未来而构建的 XP 原则。
- [分析瘫痪](../分析瘫痪/)：设计永远无法完成的失败模式；BDUF 完成了一个设计，然后在它失去用处之后还继续遵循它。
- [夸夸其谈通用性](../夸夸其谈通用性/)：过于详细的前期设计留下来的代码异味。
- [镀金](../镀金/)：添加没有人要求的范围；BDUF 常常在设计阶段进行镀金。
- [行走骨架](../行走骨架/)和[曳光弹](../曳光弹/)：尽早检验架构的单薄的端到端切片。
- [探针](../探针/)：一次用代码来回答一个设计问题的、有时间限制的实验。
- [架构决策记录](../架构决策记录/)：一种记录那些确实值得早期思考的决定的轻量级方式。
- [保持简单](../保持简单/)：对可行的最简单设计的一般偏好。

## 参考文献与延伸阅读

- Kent Beck，*Extreme Programming Explained: Embrace Change*，Addison-Wesley，1999 年；第 2 版与 Cynthia Andres 合著，2004 年。把增量设计作为大型预先设计的替代方案进行了介绍。
- Martin Fowler，“Is Design Dead?”，martinfowler.com，2004 年修订。比较了计划式设计和演进式设计。<https://martinfowler.com/articles/designDead.html>
- Martin Fowler，“Yagni”，martinfowler.com，2015 年。<https://martinfowler.com/bliki/Yagni.html>
- Martin Fowler，“DesignStaminaHypothesis”，martinfowler.com，2007 年。<https://martinfowler.com/bliki/DesignStaminaHypothesis.html>
- Winston W. Royce，“Managing the Development of Large Software Systems”，载于 Proceedings of IEEE WESCON，1970 年。
- Mary Poppendieck 和 Tom Poppendieck，*Lean Software Development: An Agile Toolkit*，Addison-Wesley，2003 年。讨论了尽可能晚地作出决定。
- George Fairbanks，*Just Enough Software Architecture: A Risk-Driven Approach*，Marshall & Brainerd，2010 年。让设计的分量与风险相匹配。
- Andrew Hunt 和 David Thomas，*The Pragmatic Programmer*，Addison-Wesley，1999 年。介绍了曳光弹。
- Wikipedia，“Big design up front”。<https://en.wikipedia.org/wiki/Big_design_up_front>
