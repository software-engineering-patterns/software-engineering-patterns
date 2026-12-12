---
title: 蘑菇管理
slug: 蘑菇管理
category: anti-patterns
kind: anti-pattern
summary: 开发者被隔离在用户、业务背景和决策之外，只得到二手的需求，于是他们准确地构建出了被转述的东西，而不是所需要的东西。
aliases:
  - 蘑菇管理
  - 被蒙在鼓里
  - 蘑菇管理理论
  - Kept in the dark
  - Mushroom theory of management
tags:
  - management
  - communication
  - requirements
  - team-organization
related:
  - 跨职能团队
  - 流对齐团队
  - 自产自用
  - 用户故事
  - 假定-当-那么
  - 回顾会议
  - 康威定律
  - 分析瘫痪
---
# 蘑菇管理

## 概要

[蘑菇管理](https://en.wikipedia.org/wiki/Mushroom_management)是一种把人蒙在鼓里、并且（用这句俗语的委婉版本来说）喂给他们肥料的做法。在软件领域，它通常采取一种特定的形式：开发者被有意地隔离在将会使用系统的人之外。需求以二手的方式到达他们那里，经过分析师、经理、客户团队或架构师，而问题则沿着同一条链条缓慢地传回去，如果能传回去的话。开发者也很少了解这项工作为什么重要、业务发生了什么变化，或者他们的软件在生产环境中表现如何。

结果是忠实地实现了被转述的描述、却错过了实际需求的软件。Brown、Malveau、McCormick 和 Mowbray 在 *AntiPatterns*（1998 年）中收录了它，描述了某些组织中一种把开发者与最终用户隔离开来的明确政策，其理论依据是这能让开发者保持专注，并保护用户免受他们的提问之扰。

## 别名

“被蒙在鼓里”（kept in the dark），或者蘑菇管理理论（mushroom theory of management）。它与被应用到远远超出安全范围之外的[按需知密](https://en.wikipedia.org/wiki/Need_to_know)有重叠，也与[信息孤岛](https://en.wikipedia.org/wiki/Information_silo)有重叠，只不过这个孤岛就是开发团队本身。

把它与邻居们区分开来。[康威定律](../康威定律/)解释了为什么一个被隔离的团队会构建出一个其边界反映了这种隔离的系统；蘑菇管理是造成这种隔离的管理选择。[分析瘫痪](../分析瘫痪/)是在构建之前进行了太多的分析；蘑菇管理是由别人完成分析、然后在没有其背景的情况下移交过来。而[委员会设计](../委员会设计/)的问题是设计中有太多的声音；在这里，构建系统的人声音太少。

## 症状

- **开发者从未见过一位用户。** 问一问团队上一次观察别人使用产品是什么时候，答案是“从来没有”或者“在发布演示上”。
- **需求以完成了的规格说明的形式到达。** 工单详细地描述了解决方案（“添加一个带有这些列的 CSV 导出”），却没有说明它解决的是什么问题。
- **问题沿着一条链条向上传递，回来时已经变了样。** 一位开发者问一位分析师，分析师问一位产品经理，产品经理又问客户的客户负责人。答案在一周之后到达，而它回答的是一个略有不同的问题。
- **“我们为什么要构建这个？”得不到回答**，或者答案是“客户要求的”。
- **验收时的意外。** 功能通过了内部评审，然后被用户拒绝或忽视，因为规格说明遗漏了某样任何一位用户在五分钟之内都会提到的东西。
- **生产数据是禁区。** 团队看不到使用情况分析、支持工单或错误报告，所以它是从问题升级中了解到问题的。
- **战略是被宣布的，而不是被分享的。** 重组、优先级变化和被取消的项目都在没有解释的情况下到来。
- **参与度很低。** 开发者不再提出改进建议，因为他们分辨不出哪些改进会有意义。

## 成因

- **保护客户关系。** 客户经理或顾问担心开发者会作出承诺、说错话或者暴露问题。把他们分开让人感觉更安全。
- **保护开发者的时间。** 经理们相信与用户交谈会分散编码的注意力。这种信念通常会适得其反，因为构建错误东西的代价远远超过了节省下来的时间。
- **基于角色的分工。** 一个被构造为分析师负责分析、架构师负责设计、开发者负责实现的组织，默认会在这些角色之间传递文档。
- **控制与权力。** 信息就是筹码。那些作为通往客户或战略的唯一渠道的经理会变得不可或缺。
- **外包和合同。** 当开发团队为一家供应商工作时，供应商与客户之间的合同层级常常会阻碍直接的接触。
- **不信任。** 在那些具有 Ron Westrum 所说的病态型或官僚型文化的组织中，信息从设计上就流动不畅；人们囤积信息，或者遵循渠道，而不是把它分享给任何需要它的人。

## 后果

- **错误的东西被正确地构建了出来。** 每一次移交都会丢失背景，所以交付的功能满足了工单，却没有满足用户。
- **漫长的反馈循环。** 理解上的错误只有在验收时或者在生产环境中才会浮现出来，而那是发现它们代价最高的时候。
- **开发者无法作出好的权衡。** 每一个设计决定都涉及到一些取决于系统将会如何被使用的权衡（性能与灵活性、简单性与覆盖面）。没有这些知识，开发者只能猜测。
- **可用性受损。** 那些用户会立即发现的小事情（字段顺序、键盘快捷键、一个数字所显示的单位）没有被注意到。
- **士气和留存率下降。** 不理解自己工作目的的人会变得心不在焉。Amy Edmondson 关于[心理安全](https://en.wikipedia.org/wiki/Psychological_safety)的研究表明，当人们感到可以自由地提问和提出问题时，团队学习得最好，而蘑菇管理恰恰阻碍了这一点。
- **中间人成为瓶颈。** 所有的沟通都要经过少数几个人，他们变得不堪重负，并且不可或缺。

## 示例

一家分销公司为它的仓库构建了一个手持拣货应用。需求来自一位区域运营经理，经过一位业务分析师，到达开发团队。工单上写着：“显示一个订单的拣货清单，按 SKU（库存单位）排序，每一行有一个复选框。拣货员在拣到每一件商品时勾选它。完成后提交。”

```typescript
export interface PickLine {
  sku: string;
  description: string;
  quantity: number;
  binLocation: string; // e.g. "A-03-2": aisle A, bay 3, shelf 2
}

export interface PickListItem extends PickLine {
  picked: boolean;
}

// Implemented exactly as specified.
export function buildPickList(lines: PickLine[]): PickListItem[] {
  return [...lines]
    .sort((a, b) => a.sku.localeCompare(b.sku))
    .map((line) => ({ ...line, picked: false }));
}

export function submit(items: PickListItem[]): { ok: boolean; missing: string[] } {
  const missing = items.filter((i) => !i.picked).map((i) => i.sku);
  return { ok: missing.length === 0, missing };
}
```

这个应用通过了评审，并且与工单相符。在仓库里，它失败了。按 SKU 排序让拣货员在整栋建筑中来回奔走，因为 SKU 的顺序与货架的顺序毫无关系。拣货员戴着手套，无法可靠地点击小小的复选框，所以他们在最后把所有东西都勾选上，这让 `picked` 变得毫无意义。而当一个货位是空的时，提交的唯一方式就是勾选一件从未被拣到的商品，于是库存出现了偏差。

任何一位拣货员都会在一次十分钟的过道巡视中把这三件事都告诉开发者。他们之间的那条链条上没有一个人想到要提起这些，因为他们之中没有一个人拣过订单。

## 重构后的方案

Brown 等人建议让用户直接参与开发，通过原型和频繁的评审，使误解尽早浮现。如今常用的工具有：

- **让开发者与用户接触。** 实地拜访、跟岗观察、参加支持电话以及可用性测试。这并不意味着开发者接管产品管理，只是意味着他们第一手地听到问题。
- **围绕价值流进行组织。** 一个[跨职能团队](../跨职能团队/)或[流对齐团队](../流对齐团队/)拥有它所需要的产品、设计和工程技能，以及一条通往它的用户的直接线路，所以信息不需要跨越移交。
- **把需求写成问题。** 一个[用户故事](../用户故事/)说明了谁需要什么以及为什么，这会引发对话，而不是取代对话。
- **把对话变成可执行的示例。** 与用户一起编写的、以[假定-当-那么](../假定-当-那么/)形式表达的具体场景，会成为验收测试。
- **使用你自己的产品。** 在可能的情况下，[自产自用](../自产自用/)让团队成为自己的第一批用户。
- **分享背景和数据。** 让团队能够访问使用情况分析、支持工单以及优先级背后的原因，并在一次定期的[回顾会议](../回顾会议/)中讨论它们。

在两位开发者与拣货员一起度过了一个上午之后，需求改变了形态。新的代码反映了他们所看到的东西。

```typescript
export interface PickLine {
  sku: string;
  description: string;
  quantity: number;
  binLocation: string;
}

export type LineStatus =
  | { kind: "pending" }
  | { kind: "picked"; scannedAt: Date }
  | { kind: "short"; pickedQuantity: number; reason: "empty_bin" | "damaged" };

export interface PickTask extends PickLine {
  status: LineStatus;
}

// Bin "A-03-2" -> aisle "A", bay 3, shelf 2.
function parseBin(bin: string): { aisle: string; bay: number; shelf: number } {
  const [aisle = "", bay = "0", shelf = "0"] = bin.split("-");
  return { aisle, bay: Number(bay), shelf: Number(shelf) };
}

// Serpentine route: up the first aisle, back down the next, and so on.
export function buildPickRoute(lines: PickLine[]): PickTask[] {
  const aisleIndex = (a: string) => a.charCodeAt(0) - "A".charCodeAt(0);
  return [...lines]
    .sort((x, y) => {
      const a = parseBin(x.binLocation);
      const b = parseBin(y.binLocation);
      if (a.aisle !== b.aisle) return aisleIndex(a.aisle) - aisleIndex(b.aisle);
      const forward = aisleIndex(a.aisle) % 2 === 0;
      return (forward ? a.bay - b.bay : b.bay - a.bay) || a.shelf - b.shelf;
    })
    .map((line) => ({ ...line, status: { kind: "pending" } }));
}

// Pickers scan the item barcode instead of tapping a checkbox.
export function scan(tasks: PickTask[], scannedSku: string, at = new Date()): PickTask[] {
  const index = tasks.findIndex((t) => t.sku === scannedSku && t.status.kind === "pending");
  if (index === -1) throw new Error(`Unexpected item ${scannedSku}`);
  return tasks.map((t, i) => (i === index ? { ...t, status: { kind: "picked", scannedAt: at } } : t));
}

// An empty bin is a normal event, reported honestly, not a forced tick.
export function reportShort(tasks: PickTask[], sku: string, pickedQuantity: number, reason: "empty_bin" | "damaged"): PickTask[] {
  return tasks.map((t) => (t.sku === sku && t.status.kind === "pending" ? { ...t, status: { kind: "short", pickedQuantity, reason } } : t));
}

export function canSubmit(tasks: PickTask[]): boolean {
  return tasks.every((t) => t.status.kind !== "pending");
}

// Acceptance example agreed with the pickers:
// Given an order with items in A-05, B-02 and A-01
// When the route is built
// Then the picker visits A-01, A-05, then B-02
const route = buildPickRoute([
  { sku: "SKU-778", description: "Packing tape", quantity: 2, binLocation: "A-05-1" },
  { sku: "SKU-104", description: "Box, medium", quantity: 10, binLocation: "B-02-3" },
  { sku: "SKU-990", description: "Labels", quantity: 1, binLocation: "A-01-2" },
]);
console.assert(route.map((t) => t.binLocation).join(",") === "A-01-2,A-05-1,B-02-3");
```

代码并没有比之前复杂多少。改变的是塑造它的信息：按路线顺序而不是 SKU 顺序，扫描而不是点击，以及一个明确的“缺货拣选”而不是一个谎言。这些都不需要巧妙的工程。它需要的是被允许看到这项工作的开发者。

组织上的改变比代码更重要。一个实用的步骤序列：

1. **从小处着手。** 每个迭代邀请一位开发者参加一次用户会话。回报通常在几周之内就会显而易见。
2. **把几张工单重写为问题**，写明用户和原因，并请团队提出解决方案。
3. **开放数据。** 让团队对产品分析和支持工单拥有读取权限。
4. **缩短链条。** 让产品负责人成为团队的一部分，而不是团队与另一个中转者之间的中转者。
5. **解释决定。** 当优先级发生变化时，说明原因。Westrum 的研究后来被 Forsgren、Humble 和 Kim 在 *Accelerate* 中所使用，它把高信任、信息共享的文化与更好的交付绩效联系在一起。

## 何时使用

开发者与用户之间、或者开发者与某些信息之间的某种隔离，是有意为之并且合理的：

- **机密信息。** 未经宣布的收购、受法律限制的裁员以及正在调查中的安全事件，可能确实需要按需知密的处理。
- **受监管的用户数据。** 开发者可能不被允许看到病人或支付数据，尽管他们仍然可以与用户见面，并看到匿名化的使用情况。
- **保护用户的时间。** 用户有他们自己的工作。一位把问题集中起来并安排会话的产品经理是在提供帮助，而不是在隐瞒，只要开发者参加这些会话。
- **短暂的、专注的时段。** 为了完成一次事故修复而让一个团队在几天之内免受打扰是专注，而不是蘑菇管理，前提是团队在事后会得到简报。

## 何时不使用

- **任何形式的产品开发。** 为你从未见过的用户构建软件，正是这个反模式的核心。
- **当验收不断失败时。** 与规格说明相符的功能一再被拒绝，意味着规格说明在传递的过程中丢失了信息。
- **当开发者无法解释一个功能为什么重要时。** 他们会在其中作出糟糕的权衡。
- **当中间人不堪重负时。** 如果每一个问题都要等待同一个人，那么链条就是瓶颈。
- **作为信任的替代品。** 如果开发者被隔离在用户之外是因为他们可能会说错话，那就用辅导和清晰的规范来解决这个问题，而不是用隔离。

## 相关模式

- [跨职能团队](../跨职能团队/)：把技能和与用户的接触放在一个团队之中。
- [流对齐团队](../流对齐团队/)：一个与面向某个用户群体的工作流对齐的团队，能从中得到直接的反馈。
- [用户故事](../用户故事/)：一种携带了“谁”和“为什么”、并会引发对话的需求格式。
- [假定-当-那么](../假定-当-那么/)：与用户一起编写、会成为测试的具体示例。
- [自产自用](../自产自用/)：成为你自己的用户是最直接的治疗方法。
- [回顾会议](../回顾会议/)：一个用于揭示团队所不知道的东西的定期论坛。
- [康威定律](../康威定律/)：一个被隔离的团队会产出一个由其隔离状态所塑造的系统。
- [分析瘫痪](../分析瘫痪/)：常常出现在同样的组织中，在那里分析与构建是分离的。

## 参考文献与延伸阅读

- William J. Brown、Raphael C. Malveau、Hays W. "Skip" McCormick III 和 Thomas J. Mowbray，*AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*，Wiley，1998 年。蘑菇管理的原始条目。
- Ron Westrum，“A typology of organisational cultures”，载于 *Quality and Safety in Health Care* 13 (suppl 2)，2004 年。根据信息如何流动来定义的病态型、官僚型和生机型文化。
- Nicole Forsgren、Jez Humble 和 Gene Kim，*Accelerate: The Science of Lean Software and DevOps*，IT Revolution Press，2018 年。把 Westrum 的生机型文化与软件交付绩效联系在一起。
- Amy C. Edmondson，*The Fearless Organization: Creating Psychological Safety in the Workplace for Learning, Innovation, and Growth*，Wiley，2018 年。
- Matthew Skelton 和 Manuel Pais，*Team Topologies: Organizing Business and Technology Teams for Fast Flow*，IT Revolution Press，2019 年。<https://teamtopologies.com/book>
- Kent Beck 与 Cynthia Andres，*Extreme Programming Explained: Embrace Change*，第 2 版，Addison-Wesley，2004 年。把真实客户的参与作为一项核心实践。
- Marty Cagan，*Inspired: How to Create Tech Products Customers Love*，第 2 版，Wiley，2017 年。主张工程师应当直接参与产品探索。
- Tom DeMarco 和 Timothy Lister，*Peopleware: Productive Projects and Teams*，第 3 版，Addison-Wesley，2013 年。
- Wikipedia，“Mushroom management”。<https://en.wikipedia.org/wiki/Mushroom_management>
