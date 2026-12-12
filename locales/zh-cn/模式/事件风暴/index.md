---
title: 事件风暴
slug: 事件风暴
category: domain-driven-design
kind: pattern
summary: 一种协作式研讨会，开发者和领域专家在便利贴上把一个业务流程绘制为一条领域事件的时间线，以便快速地发现领域、它的问题以及它的边界。
aliases:
  - EventStorming
  - Event Storm
tags:
  - collaborative-modeling
  - workshop
  - domain-discovery
  - strategic-design
related:
  - 领域事件
  - 限界上下文
  - 通用语言
  - 聚合
  - 核心域
  - 上下文映射
  - 事件溯源
  - 用户故事
---
# 事件风暴

## 概要

事件风暴是由 Alberto Brandolini 创造的一种研讨会形式，在其中，了解一项业务的人和构建其软件的人在一面非常长的墙上共同为一个流程建模。他们从在橙色便利贴上写下领域事件（已经发生的事情，使用过去时，例如“Order Placed”，即“订单已下达”）开始，把它们排列在一条时间线上，然后在上面叠加命令、参与者、策略、外部系统和悬而未决的问题。在几个小时之内，它就能揭示出需要花费数周的访谈才能找到的共同理解、分歧以及自然的边界。

## 别名

EventStorming（Brandolini 自己的拼写，作为一个词）。实践者也把单次会议称为“一场事件风暴”（an event storm）。

## 意图

通过把每一个拥有相关知识的人放在同一个房间里，并让他们把领域的行为建模为时间中的事件，快速地建立对一个业务领域的共同的、显式的理解，使缺口、冲突和边界在任何人编写代码之前就变得可见。

## 问题

一家在线零售商想要重建它的退货流程。如今，退货通过一个老化的后台应用程序、一组仓库电子表格以及大量的电子邮件来运作。工程部门收到了一份 40 页的需求文档，由一位业务分析师在分别访谈了每一个部门之后写成。

这份文档很仔细，却仍然以没有人能看出来的方式存在错误。客户服务认为，一旦快递员扫描了包裹，就会发放退款。财务认为退款要等到仓库检验了商品之后。仓库知道，损坏的商品会被送到一个清算合作伙伴那里，而财务从来不会核对它开具的贷项通知单。每一个部门都准确地描述了它自己的那一片。没有人描述交接，因为没有一个人拥有它们，而分析师从来没有把所有人都聚在一个房间里。

如果工程部门根据这份文档进行构建，它将会一次生产事故一次生产事故地发现这些矛盾。如果它安排更多的访谈，它会收集到更多准确的片段，却仍然会错过它们的连接处。团队需要的是一种方法，能够以足够低的代价、在这一周之内，让整个流程同时对各自掌握其中一部分的人可见。

## 背景与制约因素

- **知识是分散的。** 没有一个人理解端到端的流程；它存在于许多人的头脑和许多部门之中。
- **规格说明会掩盖分歧。** 根据分别进行的访谈写成的文档，会把人们的心智模型发生冲突的地方抹平。
- **专家的时间很稀缺。** 你可能只能得到合适的人一天的时间，而不是一个月。
- **技术符号会把人排除在外。** UML 和数据模型会让开发者踊跃参与，而让其他所有人沉默。
- **在早期，行为比结构更重要。** 发生了什么、以什么顺序以及为什么，比一个领域的名词更能揭示它。
- **研讨会可能会偏离轨道。** 没有引导，最响亮的声音或者最资深的人就会塑造模型。

## 解决方案

邀请合适的人员组合（领域专家、开发者、产品、运营，有时还有客户），给他们一个无限的建模表面，例如一卷长纸或者一块大型的数字白板，大量几种颜色的便利贴，以及马克笔。然后分轮次进行建模，每一轮添加一层：

1. **混乱的探索。** 每个人都写下与流程相关的[领域事件](../领域事件/)，每张便利贴一个，用过去时表述：“Return Requested”（已申请退货）、“Parcel Received”（已收到包裹）、“Item Inspected”（已检验商品）、“Refund Issued”（已发放退款）。暂时不讨论，不排序，数量胜过质量。
2. **强制时间线。** 按时间从左到右排列事件。重复和分歧会跳出来：同一个事件的两个名称，或者两个部门把同一个事件放在不同的位置。
3. **标记热点。** 任何令人困惑的、有争议的或令人痛苦的东西都会得到一张热点便利贴（常常是亮粉色或红色）。“由谁来决定一件商品是损坏的？”“退款需要 14 天，客户对此深恶痛绝。”
4. **添加人和系统。** 标注触发事件的参与者以及所涉及的外部系统，例如快递公司或支付提供商。
5. **找到关键事件和边界。** 有些事件标志着一个明确的阶段变化（“Item Inspected”），并把时间线划分为语言和负责者各不相同的区域。这些是[限界上下文](../限界上下文/)的候选。
6. **在重要的地方深入下去。** 对于一次流程层面或设计层面的会议，添加命令（蓝色）、对事件做出反应的策略（“每当一件商品通过检验，就发放退款”，淡紫色）、为决策提供信息的读模型（绿色），以及接受或拒绝命令的[聚合](../聚合/)或规则（大的淡黄色）。

Brandolini 描述了在不同深度上应用同样这套语法的三种主要形式：

- **全景（Big Picture）**：一整条业务线，许多部门，专注于发现、热点和边界。
- **流程建模（Process Modeling）**：详细地描述一个流程，带有命令、策略和读模型。
- **软件设计（Software Design）**：设计实际的模型，添加聚合及其规则，贴近代码。

参与者有：

- **引导者**：准备空间，在需要时解释符号，并让小组保持推进。
- **领域专家**：提供知识和词汇。
- **开发者和设计者**：提出问题，挑战假设，并在之后把模型变成软件。
- **墙**：每个人都会编辑的、共享的、可见的模型。

上面的颜色约定很常见，但并不是一个标准；Brandolini 自己的符号这些年来一直在演进。挑选一个图例，把它贴在墙上，并在会议之内保持一致。

## 结构

```mermaid
flowchart LR
    A([Customer]) --> C1[Request Return]
    C1 --> E1{{Return Requested}}
    E1 --> P1[/Policy: whenever a return is requested, issue a label/]
    P1 --> C2[Issue Return Label]
    C2 --> X1[(Courier system)]
    X1 --> E2{{Return Label Issued}}
    E2 --> E3{{Parcel Received}}
    E3 --> C3[Record Inspection]
    C3 --> E4{{Item Inspected}}
    E4 --> P2[/Policy: if resellable, refund in full/]
    P2 --> C4[Issue Refund]
    C4 --> E5{{Refund Issued}}
    H>Hot spot: who decides damage?] -.- E4
```

像阅读墙一样，从左到右阅读这张图。参与者发出命令。命令如果被接受，就会产生事件（这里的六边形代表橙色便利贴）。策略通过发出进一步的命令对事件做出反应，有时是通过外部系统。热点被附加在小组产生分歧的那个事件上。这条链中的缺口，例如一个没有起因的事件或者一个没有结果的命令，正是会议想要暴露的东西。

## 示例

事件风暴本身是用人和纸来进行的，而不是用代码。它对开发者的价值在于，一次设计层面的会议可以多么直接地转化为软件。假设退货会议产出了这个流程，而小组一致认为由一个“退货案例”来强制执行规则。下面是一个紧密遵循墙上内容的 TypeScript 模型。

```typescript
// Domain events: the orange stickies, named exactly as on the wall.
export type ReturnEvent =
  | { type: "ReturnRequested"; returnId: string; orderId: string; sku: string; reason: string; at: Date }
  | { type: "ReturnLabelIssued"; returnId: string; trackingNumber: string; at: Date }
  | { type: "ParcelReceived"; returnId: string; warehouseId: string; at: Date }
  | { type: "ItemInspected"; returnId: string; condition: "resellable" | "damaged"; at: Date }
  | { type: "RefundIssued"; returnId: string; amountCents: number; at: Date };

// Commands: the blue stickies.
export type ReturnCommand =
  | { type: "RequestReturn"; returnId: string; orderId: string; sku: string; reason: string; deliveredAt: Date }
  | { type: "RecordInspection"; returnId: string; condition: "resellable" | "damaged" }
  | { type: "IssueRefund"; returnId: string; amountCents: number };

export class ReturnRejected extends Error {}

const RETURN_WINDOW_DAYS = 30;
const DAY_MS = 86_400_000;

// The aggregate: the large yellow sticky that accepts or rejects commands.
export class ReturnCase {
  private status: "none" | "requested" | "received" | "inspected" | "refunded" = "none";
  private condition: "resellable" | "damaged" | null = null;

  static fromHistory(events: readonly ReturnEvent[]): ReturnCase {
    const rc = new ReturnCase();
    for (const e of events) rc.apply(e);
    return rc;
  }

  handle(command: ReturnCommand, now: Date): ReturnEvent[] {
    switch (command.type) {
      case "RequestReturn": {
        if (this.status !== "none") throw new ReturnRejected("Return already exists");
        const ageDays = (now.getTime() - command.deliveredAt.getTime()) / DAY_MS;
        if (ageDays > RETURN_WINDOW_DAYS) throw new ReturnRejected("Outside the return window");
        const { returnId, orderId, sku, reason } = command;
        return [{ type: "ReturnRequested", returnId, orderId, sku, reason, at: now }];
      }
      case "RecordInspection": {
        if (this.status !== "received") throw new ReturnRejected("Parcel has not arrived");
        return [{ type: "ItemInspected", returnId: command.returnId, condition: command.condition, at: now }];
      }
      case "IssueRefund": {
        if (this.status !== "inspected") throw new ReturnRejected("Item not inspected yet");
        if (this.condition !== "resellable") throw new ReturnRejected("Damaged items follow the liquidation path");
        return [{ type: "RefundIssued", returnId: command.returnId, amountCents: command.amountCents, at: now }];
      }
    }
  }

  apply(event: ReturnEvent): void {
    switch (event.type) {
      case "ReturnRequested":
        this.status = "requested";
        break;
      case "ReturnLabelIssued":
        break; // no state change needed for the rules above
      case "ParcelReceived":
        this.status = "received";
        break;
      case "ItemInspected":
        this.status = "inspected";
        this.condition = event.condition;
        break;
      case "RefundIssued":
        this.status = "refunded";
        break;
    }
  }
}
```

策略，即淡紫色的便利贴，变成了对事件的小小反应。关于损坏商品的热点在代码中作为一个显式的分支保持可见，而不是一个意外。

```typescript
interface OrderLines {
  paidPriceCents(orderId: string, sku: string): Promise<number>;
}

interface CommandBus {
  send(command: ReturnCommand): Promise<void>;
}

interface LiquidationQueue {
  enqueue(returnId: string): Promise<void>;
}

// Policy: "Whenever an item is inspected as resellable, refund the price paid."
export function refundOnResellableInspection(
  orders: OrderLines,
  commands: CommandBus,
  liquidation: LiquidationQueue,
  lookup: (returnId: string) => Promise<{ orderId: string; sku: string }>,
) {
  return async (event: ReturnEvent): Promise<void> => {
    if (event.type !== "ItemInspected") return;
    if (event.condition === "damaged") {
      await liquidation.enqueue(event.returnId); // resolved hot spot: damaged goes to liquidation
      return;
    }
    const { orderId, sku } = await lookup(event.returnId);
    const amountCents = await orders.paidPriceCents(orderId, sku);
    await commands.send({ type: "IssueRefund", returnId: event.returnId, amountCents });
  };
}

// Usage: replay the history of one return and handle a new command.
const history: ReturnEvent[] = [
  { type: "ReturnRequested", returnId: "R-301", orderId: "O-9912", sku: "JKT-M-NAVY", reason: "too small", at: new Date("2026-12-02") },
  { type: "ReturnLabelIssued", returnId: "R-301", trackingNumber: "1Z999AA10123456784", at: new Date("2026-12-02") },
  { type: "ParcelReceived", returnId: "R-301", warehouseId: "WH-DAL", at: new Date("2026-12-08") },
];
const returnCase = ReturnCase.fromHistory(history);
const newEvents = returnCase.handle({ type: "RecordInspection", returnId: "R-301", condition: "resellable" }, new Date());
console.log(newEvents.map((e) => e.type)); // ["ItemInspected"]
```

有两件事值得注意。第一，代码中的名称是仓库和财务人员在房间里达成一致的名称，这就是[通用语言](../通用语言/)在发挥作用。第二，这里没有任何东西需要[事件溯源](../事件溯源/)。`fromHistory` 方法恰好从事件中重建状态，但你可以把 `ReturnCase` 存储为一行，并通过一个发件箱发布事件。事件风暴是一种发现技术；它并不规定持久化方式。

## 何时使用

- 在一个团队还不理解的领域中开始一个新产品或一次重大的重写。
- 一个流程跨越了好几个部门，而没有人端到端地拥有它。
- 你怀疑需求掩盖了小组之间的分歧。
- 在拆分一个单体之前，你需要找到[限界上下文](../限界上下文/)的边界，或者决定哪一部分是[核心域](../核心域/)。
- 让新的开发者快速地进入一个复杂的领域。
- 设计一个事件驱动的系统，在那里事件无论如何都是集成表面。
- 探索一个反复出现的运营问题，在那里每个人都只看到自己的症状。

## 何时不使用

- 领域很简单、易于理解，并且主要是 CRUD。一次简短的对话和几个[用户故事](../用户故事/)就足够了。
- 你无法让领域专家进入房间。一场由开发者猜测业务的研讨会只会产出自信满满的虚构。
- 目标是对单个界面或 API 的详细规格说明。事件风暴发现的是流程和边界；它并不取代 UI 设计或接口契约。
- 组织会惩罚可见的分歧。热点会一直被隐藏，而墙会反映官方的说法，而不是真实的情况。
- 你需要精确的、数据密集的规则（例如税率表）。在这里捕获事件，然后用基于示例的技术或决策表来处理规则的细节。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在几个小时而不是几周之内揭示跨团队的知识和冲突 | 需要合适的人在同一时间到场，安排起来代价高昂 |
| 低技术的符号让非工程人员可以充分参与 | 质量在很大程度上取决于引导的技巧 |
| 产出一个直接映射到事件、命令和聚合的模型 | 墙只是一个快照；除非被记录下来并重新审视，否则它会过时 |
| 揭示出限界上下文和团队的自然边界 | 对于房间里没有人了解的领域，可能会造成一种完整的错觉 |
| 在业务和工程之间建立共享的语言和信任 | 远程会议会失去一些活力，并需要更多的结构 |

核心矛盾在于广度与深度之间。一次全景会议覆盖一整条业务线，并找到重要的问题，但仍然过于粗略，无法据此进行设计。一次设计层面的会议足够精确，可以驱动代码，但只针对一个流程，而你很容易把它花在业务中并不重要的部分上。通常的解决办法是按照这个顺序进行：先广泛地探索以找到热点和核心，然后只在广泛的会议表明值得的地方深入下去。

## 实现要点

- **准备房间。** 把椅子从中央移开，清理出一面长墙，并买比你认为需要的更多的便利贴。对于远程会议，准备一块带有固定图例的数字白板，并事先练习使用这个工具。
- **邀请有问题的人和有答案的人。** 领域专家和将会构建系统的开发者都是必不可少的；只想要一份状态报告的经理则不是。
- **为事件使用过去时动词。** 用“Payment Captured”（已捕获支付），而不是“Capture Payment”（捕获支付）或“Payment”（支付）。这种语法迫使人们谈论事实。
- **让分歧显现出来。** 重复的或冲突的事件是信号，而不是错误。把它们标记为热点，并在之后讨论。
- **拍照并数字化。** 在结束时记录下墙上的内容，并把关键的成果（事件、边界、热点）变成团队实际使用的文档，例如一个[上下文映射](../上下文映射/)。
- **不要让开发者接管。** 命令、聚合和读模型属于后面的轮次。在一次全景会议中，它们会分散对发现的注意力。
- **重复进行。** 在进行了一些构建之后，几周之后的第二次会议通常会发现第一次遗漏的东西。

## 相关模式

- [领域事件](../领域事件/)：研讨会的构建单元，也常常是最终代码的构建单元。
- [限界上下文](../限界上下文/)：研讨会中的关键事件和语言转换暗示了上下文边界所在的位置。
- [通用语言](../通用语言/)：小组在墙前达成一致的词汇。
- [聚合](../聚合/)：在设计层面的会议中识别出的一致性边界。
- [核心域](../核心域/)：全景会议有助于揭示业务的哪一部分值得最多的投资。
- [上下文映射](../上下文映射/)：一个自然的后续产物，记录所发现的上下文之间的关系。
- [事件溯源](../事件溯源/)：一种存储事件的持久化模式；它与事件风暴搭配得很好，但独立于它。
- [用户故事](../用户故事/)：为规划描述单独的价值片段；事件风暴描述它们所处的整个流程。

## 参考文献与延伸阅读

- Alberto Brandolini，*Introducing EventStorming*，Leanpub，自 2015 年起陆续出版。<https://leanpub.com/introducing_eventstorming>
- Alberto Brandolini，“Introducing Event Storming”，Ziobrando's Lair（博客），2013 年 11 月。对这项技术的首次公开描述。<https://ziobrando.blogspot.com/2013/11/introducing-event-storming.html>
- EventStorming 官方网站。<https://www.eventstorming.com/>
- Vaughn Vernon，*Domain-Driven Design Distilled*，Addison-Wesley，2016 年，第 7 章“Acceleration and Management Tools”。<https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Vlad Khononov，*Learning Domain-Driven Design*，O'Reilly，2021 年，第 12 章“EventStorming”。<https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- DDD Crew，“EventStorming Glossary and Cheat Sheet”，GitHub。<https://github.com/ddd-crew/eventstorming-glossary-cheat-sheet>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。<https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Wikipedia，“Event storming”。<https://en.wikipedia.org/wiki/Event_storming>
