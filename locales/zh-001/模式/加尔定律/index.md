---
title: 加尔定律
slug: 加尔定律
category: principles
kind: principle
summary: 一个能够工作的复杂系统，总是从一个能够工作的简单系统成长而来的，所以要从一个能运行的小东西开始，并让它不断演进。
aliases:
  - 加尔系统定律
  - Gall's Law of Systems
tags:
  - systems-thinking
  - incremental-development
  - architecture
  - simplicity
related:
  - 行走骨架
  - 保持简单
  - 更差即更好
  - 大爆炸式重写
  - 第二系统效应
  - 绞杀者无花果应用
  - 大型预先设计
  - 你不会需要它
---
# 加尔定律

## 概要

加尔定律观察到，能够工作的复杂系统是成长起来的，而不是被整体设计出来的。你无法在纸面上规定好一个大型系统，一次性地把它全部构建出来，然后指望它能够工作；而当这样一个系统失败时，你通常也无法通过打补丁让它恢复正常。你能做的，是构建一个端到端能够工作的小系统，然后一次增加一个能够工作的步骤。

## 表述

John Gall 在 *Systemantics* 中写道：

> 一个能够工作的复杂系统，总是被发现是从一个能够工作的简单系统演化而来的。一个从零开始设计的复杂系统永远不会工作，也无法通过打补丁让它工作。你必须从一个能够工作的简单系统重新开始。

这段话提出了三个论断。能够工作的复杂系统，都有一段作为更简单的、能够工作的系统的历史。从零开始设计的复杂系统会失败。而失败的复杂系统，无法通过更多的设计得到修复；你要回到某个能够工作的简单东西上去。

## 起源

John Gall（1925 年至 2014 年）是密歇根大学的一位美国儿科医生，作为副业，他收集了人造[系统](https://en.wikipedia.org/wiki/Systems_theory)如何出毛病的例子。他把它们出版成了一本半开玩笑的论著 *General Systemantics: An Essay on How Systems Work, and Especially How They Fail*，于 1975 年首次自费出版，并于 1977 年由 Quadrangle/The New York Times Book Company 以 *Systemantics: How Systems Work and Especially How They Fail* 为名重新发行。后来的版本以 *Systemantics: The Underground Text of Systems Lore*（1986 年）和 *The Systems Bible*（2002 年）为名出版。

Gall 所写的既关乎计算机，也同样关乎政府、铁路和官僚机构，而且他并没有把这段话称为一条“定律”。是软件设计者们把它拿了过来：Ken Orr 在 1981 年引用了它，而 Grady Booch 从 1991 年起在他的面向对象设计书籍中引用它，使它在软件界传播开来。这段引文常常在脱离上下文的情况下被引用；在书中，它前面有一句警告：一个简单的系统可能工作，也可能不工作。简单是必要条件，而不是充分条件。

## 解释

为什么一个从零开始设计的系统永远不会工作？Gall 更宽泛的论点是，[复杂系统](https://en.wikipedia.org/wiki/Complex_system)的行为方式是它们的设计者无法预测的。各个组件相互作用，反馈回路出现，系统发展出了它自己的目标。纸面上的设计捕捉的是设计者对系统的模型，而系统越大，真实的东西就偏离那个模型越远。每一个你没有预料到的相互作用，都是一个你只有在所有东西都被组装起来时才会遇到的失败，它们一下子全部出现，而且没有一个能够工作的基线可以用来比较。

一个能够工作的简单系统给了你三样大型设计无法给你的东西：

- **一条基线。** 当你增加了一样东西而系统出了问题时，你知道是什么弄坏了它。
- **来自现实的反馈。** 用户、负载、数据和运维会在你的假设修改起来仍然廉价的时候，告诉你哪些假设是错的。
- **一个可以退回去的东西。** 如果一次扩展失败了，你移除它，仍然拥有一个能够工作的系统。

这就是为什么这条定律与[迭代与增量开发](https://en.wikipedia.org/wiki/Iterative_and_incremental_development)、与敏捷方法，以及与 Fred Brooks 在“No Silver Bullet”中关于让软件成长而不是建造软件的建议产生了共鸣。它也解释了为什么[大爆炸式重写](../大爆炸式重写/)如此经常地失败：一次重写就是一个从零开始设计的复杂系统，它与一个它本应取代的、能够工作的系统并行构建，并且直到切换那天之前都得不到任何来自现实的反馈。

加尔定律与本目录中的其他几个条目相关，弄清楚它们之间的差别是有帮助的：

- [保持简单](../保持简单/)关乎任何一个给定部分的设计：优先选择能够工作的最简单的解决方案。加尔定律关乎一个系统的*历史*：复杂性必须通过从能够工作的简单性演化而来。
- [你不会需要它](../你不会需要它/)说的是，在你需要特性之前不要构建它们。加尔定律给出了一个更深层的理由：即使是你将会需要的特性，也应当在一个能够工作的东西之上一次一个地到来。
- [更差即更好](../更差即更好/)认为，一个已经发布的、简单而不完整的系统，往往会胜过一个没有发布的、完整而正确的系统。它是关于采用的论断；加尔定律则是关于复杂系统究竟能否工作的论断。
- [第二系统效应](../第二系统效应/)描述的是那些在一个成功的简单系统之后，把他们曾经忍住没做的一切都塞进其后继者的设计者。它是违反加尔定律的一种常见方式。
- [行走骨架](../行走骨架/)是一种应用它的实践：首先构建出在生产环境中运行的最单薄的端到端切片。

## 示例

一家零售商想要一个新的履约平台。白板上的第一个设计有一条事件总线、一个订单服务、一个库存服务、一个支付服务、一个 saga 编排器、一个通知服务和一个数据湖，全部要在九个月后一起上线。加尔定律建议了一个不同的首次发布：一个接收订单、扣款并记录下来的可部署单元，在生产环境中处理来自一家门店的真实订单。其他一切都一次增加一个能够工作的步骤。

第一个版本是一条由若干步骤组成的短管道。它被有意设计得很简单，但它有一条接缝：每一个步骤都是一个带有补偿操作的具名函数，使后续的步骤可以被独立地增加和移除。

```typescript
interface Order { id: string; customerId: string; lines: { sku: string; quantity: number; unitPriceMinor: number }[] }

interface FulfillmentContext {
  order: Order;
  paymentReference?: string;
  reservationId?: string;
}

interface Step {
  name: string;
  run(ctx: FulfillmentContext): Promise<void>;
  compensate?(ctx: FulfillmentContext): Promise<void>;
}

export class FulfillmentPipeline {
  constructor(private readonly steps: readonly Step[], private readonly log: (msg: string) => void = console.log) {}

  async fulfill(order: Order): Promise<FulfillmentContext> {
    const ctx: FulfillmentContext = { order };
    const done: Step[] = [];
    for (const step of this.steps) {
      try {
        await step.run(ctx);
        done.push(step);
        this.log(`order ${order.id}: ${step.name} ok`);
      } catch (error) {
        this.log(`order ${order.id}: ${step.name} failed, compensating ${done.length} steps`);
        for (const finished of done.reverse()) await finished.compensate?.(ctx);
        throw error;
      }
    }
    return ctx;
  }
}

// Version 1: three steps, one database, one payment provider.
declare const db: { insertOrder(order: Order, paymentRef: string): Promise<void> };
declare const payments: {
  charge(orderId: string, amountMinor: number): Promise<string>;
  refund(reference: string): Promise<void>;
};
declare const mailer: { sendConfirmation(customerId: string, orderId: string): Promise<void> };

const total = (o: Order) => o.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceMinor, 0);

const charge: Step = {
  name: "charge",
  run: async (ctx) => { ctx.paymentReference = await payments.charge(ctx.order.id, total(ctx.order)); },
  compensate: async (ctx) => { if (ctx.paymentReference) await payments.refund(ctx.paymentReference); },
};

const record: Step = {
  name: "record",
  run: async (ctx) => db.insertOrder(ctx.order, ctx.paymentReference!),
};

const confirm: Step = {
  name: "confirm",
  run: async (ctx) => mailer.sendConfirmation(ctx.order.customerId, ctx.order.id),
};

export const fulfillmentV1 = new FulfillmentPipeline([charge, record, confirm]);
```

版本 1 为一家门店上线了。两周之内，它就揭示出了白板设计中的一处错误：超卖之所以发生，是因为门店的库存计数会滞后好几个小时，所以预留必须在扣款*之前*发生，而不是像最初的设计所假定的那样在扣款之后。团队恰好增加了一个步骤，把它放在一个[功能开关](../功能开关/)之后，并在生产环境中观察它。

```typescript
declare const inventory: {
  reserve(lines: Order["lines"]): Promise<string>;
  release(reservationId: string): Promise<void>;
};
declare const flags: { isEnabled(flag: string, storeId: string): boolean };

const reserveStock: Step = {
  name: "reserve-stock",
  run: async (ctx) => { ctx.reservationId = await inventory.reserve(ctx.order.lines); },
  compensate: async (ctx) => { if (ctx.reservationId) await inventory.release(ctx.reservationId); },
};

export function pipelineFor(storeId: string): FulfillmentPipeline {
  const steps = flags.isEnabled("reserve-before-charge", storeId)
    ? [reserveStock, charge, record, confirm]
    : [charge, record, confirm];
  return new FulfillmentPipeline(steps);
}
```

此后的每一次改动都遵循同样的节奏。当预留的流量增长时，`inventory` 就被移出来，成为位于同一个接口之后的独立服务。当确认邮件开始拖慢结账时，`confirm` 步骤改为发布一条消息，而不是内联地发送邮件，于是出现了一个队列。一年之后，这个系统拥有了好几个服务和一条事件总线，与最初的白板相当相似，只不过每一个部分都是被添加到一个已经能够工作的系统上的，步骤的顺序反映了生产环境所教会的东西，而计划中的两个服务被证明是不必要的。

## 何时使用

- 启动一个新产品或新平台时，特别是在需求不确定、或者这个领域对团队来说是全新的时候。
- 替换一个遗留系统时，在那里人们很容易想要预先设计好完整的替代品。
- 规划从一个能够工作的单体迁移到一种分布式架构（例如微服务）时。
- 审查一份要求许多新组件全部完成之后才能有任何东西运行的架构提案时。
- 挽救一个失败或停滞的项目时：找到可以让它工作起来的最小部分，并从那里开始。

## 何时不使用

- 作为反对一切前期设计的论据。有些决策（数据所有权、安全模型、监管约束）修改起来代价高昂，值得在写下第一行代码之前就加以思考。
- 对于那些无法增量部署的系统，例如某些嵌入式、航空航天或医疗设备，在那里向真实用户分阶段推出是不可能的。改用仿真、原型和形式化方法来获得反馈。
- 当你第二次或第三次构建一个人们已经理解得很透彻的系统，并且存在一个已知的、经过验证的设计时。复用一个能够工作的设计，本身就是从某个能够工作的东西演化而来。
- 作为发布一个不能工作的东西的借口。这条定律要求的是一个*能够工作*的简单系统；一个出了毛病的最小产品能教给你的东西很少。

## 应用该原则

1. **找到能够交付真实价值的最小端到端切片。** 一家门店、一种商品类型、一种支付方式。它必须在一个类似生产的环境中运行，而不只是在一台笔记本电脑上。
2. **尽早让它面对现实。** 真实的用户、真实的数据、真实的运维。来自生产环境的反馈正是全部的意义所在。
3. **一次增加一样东西，并在每一次之后让系统保持能够工作。** 使用功能开关、小规模部署和快速回滚，使每一个增量都可以被单独地评判。
4. **留下接缝，而不是框架。** 步骤或模块之间清晰的接口，让日后的提取变得廉价。一个为你尚未需要的可扩展性而准备的投机性框架，正是 Gall 所警告的那种复杂性。
5. **替换一个系统时，让新系统围绕旧系统成长。** [绞杀者无花果应用](../绞杀者无花果应用/)让你可以在整体保持能够工作的同时，一块一块地迁移行为。
6. **当一个增量严重失败时，把它撤回。** 回到上一个能够工作的状态，而不是在一个出了问题的状态之上层层叠加修复。

## 误用与局限

加尔定律是一个被表述为绝对论断的经验观察。“永远不会”和“总是”是修辞性的；有些经过精心的前期设计的大型系统确实能够工作，特别是当它们的设计者以前构建过类似的系统时。把它读作一个强有力的先验判断，而不是一条定理。

这条定律也很容易被用来为不断累积的混乱辩护。一个一次一步地成长起来、却没有任何人退后一步去重新组织它的系统，会变成一个[大泥球](../大泥球/)。演化需要伴随着重构：每一步都应当让结构适合于下一步。

这条定律没有说“简单”应当小到什么程度，也没有说要以多快的速度成长。一个需要六个月才能构建出来的行走的骨架并不简单。反过来，一个单薄到完全没有触及任何困难部分（数据量、集成、故障处理）的切片，会带来虚假的信心。

最后，“从一个能够工作的简单系统重新开始”的建议，并不是进行[大爆炸式重写](../大爆炸式重写/)的许可证。在 Gall 的意义上，重新开始意味着回到某个能够运行的小东西，然后再次成长，这在实践中常常意味着从现有系统中切出一个能够工作的核心。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一个阶段都是一个能够交付价值和反馈的、能够工作的系统 | 与计划中的设计相比，早期版本看起来平淡无奇 |
| 失败被局限在最近的一个增量中 | 没有有意识的重构，增量式的成长会滑向一个大泥球 |
| 在错误的假设修复起来仍然廉价的时候让它们浮现出来 | 有些架构决策一旦被随意做出，撤销起来代价高昂 |
| 避免构建那些被证明是不必要的组件 | 需要支持频繁而安全的部署的基础设施 |
| 始终保留一个可以退回去的状态 | 很难向那些期待一份完整计划和日期的利益相关者推销 |

核心矛盾在于远见与反馈之间。一份完整的设计承诺每一个部分都会相互契合，但它的承诺直到最后都未经检验。增量式的成长给了你持续的证据，但每一步都是在对系统将去向何方只有有限视野的情况下迈出的。对于复杂系统，加尔定律坚定地站在反馈一边，而实际的答案是：只做刚好足以选择好接缝的设计，然后让那个能够工作的系统告诉你接下来要构建什么。

## 相关模式

- [行走骨架](../行走骨架/)：构建第一个能够工作的简单系统的具体实践。
- [保持简单](../保持简单/)：每一个设计决策中的简单性；加尔定律关乎一个系统的复杂性应当如何达到。
- [更差即更好](../更差即更好/)：已经发布的简单系统往往会胜出；一个关于采用的相关论点。
- [大爆炸式重写](../大爆炸式重写/)：从零开始设计一个完整替代品的反模式。
- [第二系统效应](../第二系统效应/)：让一个后继系统负担过重，这是打破这条定律的一种常见方式。
- [绞杀者无花果应用](../绞杀者无花果应用/)：在一个系统保持能够工作的同时，增量地替换它。
- [大型预先设计](../大型预先设计/)：在构建任何东西之前就把一切都规定好的反模式。
- [你不会需要它](../你不会需要它/)：把特性推迟到需要它们的时候，使复杂性一次一步地到来。

## 参考文献与延伸阅读

- John Gall，*Systemantics: How Systems Work and Especially How They Fail*，Quadrangle/The New York Times Book Company，1977 年。1975 年首次以 *General Systemantics* 为名自费出版。
- John Gall，*The Systems Bible: The Beginner's Guide to Systems Large and Small*，General Systemantics Press，2002 年。*Systemantics* 的第三版。
- Grady Booch、Robert A. Maksimchuk、Michael W. Engle、Bobbi J. Young、Jim Conallen 和 Kelli A. Houston，*Object-Oriented Analysis and Design with Applications*，第 3 版，Addison-Wesley，2007 年。
- Frederick P. Brooks Jr.，“No Silver Bullet: Essence and Accidents of Software Engineering”，*Computer*，20(4)，1987 年。重印于 *The Mythical Man-Month*，纪念版，Addison-Wesley，1995 年。
- Martin Fowler，“MonolithFirst”，martinfowler.com，2015 年。<https://martinfowler.com/bliki/MonolithFirst.html>
- Martin Fowler，“Strangler Fig Application”，martinfowler.com。<https://martinfowler.com/bliki/StranglerFigApplication.html>
- Alistair Cockburn，*Crystal Clear: A Human-Powered Methodology for Small Teams*，Addison-Wesley，2004 年。描述了行走的骨架。
- Wikipedia，“Systemantics”。<https://en.wikipedia.org/wiki/Systemantics>
- Wikipedia，“John Gall (author)”。<https://en.wikipedia.org/wiki/John_Gall_(author)>
