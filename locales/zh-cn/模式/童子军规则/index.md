---
title: 童子军规则
slug: 童子军规则
category: principles
kind: principle
summary: 每当你接触代码时，让它比你发现它时更整洁一点，使日常工作稳步改进代码库，而不是让它慢慢退化。
aliases:
  - 营地规则
  - 露营地规则
  - 机会主义重构
  - Campsite Rule
  - Campground Rule
  - Opportunistic Refactoring
tags:
  - refactoring
  - clean-code
  - technical-debt
  - team-practice
related:
  - 集体代码所有权
  - 代码评审
  - 提炼函数
  - 变量改名
  - 以字面常量取代魔法值
  - 大泥球
  - 大爆炸式重写
  - 持续集成
---
# 童子军规则

## 概要

童子军规则要求你让自己所处理的每一段代码都比你到来时稍微好一点。不是重写，也不是做到完美：一个更清晰的名字、一个更小的函数、一个被移除的死分支、一个缺失的测试。由每个人每天去做，这些小小的改进就会累积起来，并抵抗代码库自然地滑向无序的趋势。这条规则是一种习惯，而不是一个项目，它之所以有效，是因为每一次的代价几乎为零。

## 表述

Robert C. Martin 在 *Clean Code*（2008 年）以及他为 *97 Things Every Programmer Should Know*（2010 年）撰写的文章中，借用一句童子军格言，让这条规则在软件界流行起来：

> 让营地比你发现它时更干净。

应用于代码：当你签入一个模块时，它应当比你签出它时更整洁一点。改进可以很微小。重要的是每一次改动的方向。

## 起源

这个说法借自童子军，童子军的露营者被教导要让营地比他们发现它时更干净，即使那些脏乱是别人留下的。罗伯特·贝登堡（Robert Baden-Powell）给童子军的告别信常被引用来表达同样的思想：努力让这个世界比你发现它时更好一点。

在软件领域，这个思想源自 1990 年代后期的重构运动和敏捷运动。Andrew Hunt 和 David Thomas 的 *The Pragmatic Programmer*（1999 年）借用犯罪学中的[破窗理论](https://en.wikipedia.org/wiki/Broken_windows_theory)，警告人们不要与“破窗”共存：看得见的疏于照管会招来更多的疏于照管。Martin Fowler 的 *Refactoring*（1999 年）让小的、保持行为不变的改动成为一种例行的技术。Martin 的 *Clean Code* 给了这个习惯一个朗朗上口的名字，而 Fowler 2011 年的文章“Opportunistic Refactoring”描述了同样的做法，他称之为遵循营地规则：“总是让你身后留下的代码处于比你发现它时更好的状态。”他后来的演讲和文章“Workflows of Refactoring”区分了几种这样的小型重构，其中包括“捡垃圾式”（litter-pickup）重构，那就是换了一个名字的童子军规则。

## 解释

代码库默认就会腐化。每一次改动都是在时间压力下，由一个只理解系统一部分的人做出的。在一项需求改变之后，一个名字就不再贴切了；一个函数又多了一个 `if`；一个变通办法在它所绕开的缺陷被修复之后仍然留在那里。这些单独来看都不严重。合在一起，它们就产生了[技术债务](https://en.wikipedia.org/wiki/Technical_debt)，并最终变成一个[大泥球](../大泥球/)。

大致有两种应对方式。一种是定期清理：一个“重构冲刺”、一个技术债务季度，或者一次[大爆炸式重写](../大爆炸式重写/)。这些代价高昂，很难向利益相关者证明其合理性，并且经常被取消。另一种是持续的：作为已经把你带到这段代码面前的那项工作的一部分去改进代码。童子军规则就是这种持续的应对方式。

这条规则有一些有用的特性。

- **努力跟随流量。** 你只清理你已经在接触的代码。经常改变的代码会经常被清理；没有人接触的代码则保持原样，这没有问题，因为它的脏乱不会让任何人付出代价。
- **上下文是新鲜的。** 你刚刚读过这段代码并理解了它。这是把你的理解编码进一个更好的名字或一个更清晰的结构的最廉价时刻。Fowler 把这称为理解式重构。
- **增量是安全的。** 小的改动容易审查、容易测试，也容易回退。
- **它确立了一种规范。** 当每个人都清理一点时，就没有人会觉得一块脏乱的区域是“别人的问题”。这依赖于[集体代码所有权](../集体代码所有权/)：你可能不被允许整理那些你觉得自己无权修改的代码。

这条规则关乎的是*稍微*好一点。它并不是让你重新设计你本来只是来修正一个错别字的那个模块的许可证。一次有界的改进能让差异保持可审查，也能让你真正的任务按计划进行。

## 示例

你被要求修复一家网店运费计算器中的一个缺陷：超过 50 美元的订单应当免运费，但顾客反映还是被收了费。下面是你找到的代码。

```typescript
export interface Item { sku: string; w: number; q: number; p: number } // kg, qty, cents
export interface Order { items: Item[]; country: string }

export function calc(o: Order): number {
  let x = 0;
  let y = 0;
  for (const i of o.items) {
    x += i.w * i.q;
    y += i.p * i.q;
  }
  if (x >= 5000) return 0; // free shipping over $50
  if (o.country !== "US") return 1500 + Math.ceil(x) * 400;
  return 599 + Math.ceil(x) * 150;
}
```

缺陷在于阈值比较的是 `x`（重量），而不是 `y`（小计）。简短的名字正是没有人注意到它的原因。一次严格的“只修复缺陷”的改动会把 `x` 换成 `y`，而把陷阱留给下一个人。童子军式的改动修复了缺陷，并多花几分钟让这一类缺陷难以再次出现。

```typescript
export interface Item { sku: string; w: number; q: number; p: number } // kg, qty, cents
export interface Order { items: Item[]; country: string }

const FREE_SHIPPING_THRESHOLD_CENTS = 5_000;
const DOMESTIC_RATE = { baseCents: 599, perKgCents: 150 } as const;
const INTERNATIONAL_RATE = { baseCents: 1_500, perKgCents: 400 } as const;

const sumOf = <T>(values: readonly T[], pick: (value: T) => number): number =>
  values.reduce((total, value) => total + pick(value), 0);

export function shippingCostCents(order: Order): number {
  const subtotalCents = sumOf(order.items, (item) => item.p * item.q);
  if (subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS) return 0;

  const weightKg = sumOf(order.items, (item) => item.w * item.q);
  const rate = order.country === "US" ? DOMESTIC_RATE : INTERNATIONAL_RATE;
  return rate.baseCents + Math.ceil(weightKg) * rate.perKgCents;
}

/** @deprecated Use shippingCostCents. Kept so callers can migrate separately. */
export const calc = shippingCostCents;
```

注意那些*没有*被改动的东西。`Item` 的字段 `w`、`q` 和 `p` 同样晦涩，但它们是一个在整个代码库中被使用的导出类型的一部分，重命名它们会把一次缺陷修复变成一次大范围的改动。那是一个适合作为独立的计划任务的候选。导出的函数得到了一个更好的名字，并带有一个已弃用的别名，使调用者仍然能够编译通过。改进停留在营地之内。

一个测试固定了这个缺陷和预期的行为，所以清理也受到了保护。

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { shippingCostCents } from "./shipping.js";

test("orders at or above $50 ship free regardless of weight", () => {
  const order = { country: "US", items: [{ sku: "ANVIL-01", w: 40, q: 1, p: 6_000 }] };
  assert.equal(shippingCostCents(order), 0);
});

test("international orders below the threshold pay base plus per-kg rate", () => {
  const order = { country: "DE", items: [{ sku: "MUG-02", w: 0.4, q: 3, p: 900 }] };
  assert.equal(shippingCostCents(order), 1_500 + 2 * 400); // 1.2 kg rounds up to 2
});
```

在拉取请求中，最整洁的历史有两次提交：一次进行不改变行为的重构（重命名、常量、提取），一次修复比较。审查者可以分别按照各自的标准验证每一次提交，[代码审查](../代码评审/)也能保持快速。

## 何时使用

- 你已经在为了修复一个缺陷或增加一个特性而修改一个文件，并注意到附近有某个令人困惑的地方。
- 你费了很大力气才理解一段代码；在继续前进之前，把这份理解记录在名字、提取出的函数或一个测试中。
- 代码库寿命长并且被活跃地修改，所以小的改进会得到许多倍的回报。
- 团队共享代码的所有权，并一致认为小的清理属于普通的拉取请求。
- 你有测试，或者可以快速地增加一个测试，来保护你正在整理的地方周围的行为。

## 何时不使用

- 在对生产环境进行紧急修复期间。发布最小的安全改动，然后再回来，在一个单独的改动中进行清理。
- 当“小的”清理波及模块边界、公共 API 或数据库模式时。那是一次有计划的重构，而不是一种童子军习惯。
- 在没有测试、行为微妙的代码中，在那里即使是一次重命名也可能掩盖一次含义上的改变。先增加一个特征测试，或者干脆不动它。
- 在会被覆盖的生成代码、内置的第三方依赖代码或第三方代码中。
- 当团队还没有就“更好”是什么样子达成一致时。单方面的风格改动会造成频繁的变动和嘈杂的差异。
- 在即将被删除的代码中。清扫一栋被判定要拆除的建筑是白费力气。

## 应用该原则

设定一个时间盒。一条有用的经验法则是，清理应当只占主要任务的一小部分时间。如果它变大了，就停下来，完成你的任务，把更大的想法记录为一个待办事项。

挑选那些能消除陷阱的改进。最好的童子军式改动，是那些本可以防止你刚刚碰到的缺陷或困惑的改动：对一个误导人的名字使用[变量改名](../变量改名/)，对一个需要注释的代码块使用[提炼函数](../提炼函数/)，对一个没有解释的数字使用[以常量取代魔法字面量](../以字面常量取代魔法值/)，移除一个误导了你的死分支。

把重构与行为改变分开。使用单独的提交，或者至少是清楚分开的代码块，使审查者可以检查重构保持了行为不变，而修复做到了它所说的事情。

依靠工具。自动化的重命名、格式化器和代码检查工具让许多清理变得机械而安全。[持续集成](../持续集成/)会在几分钟之内抓住偶尔出现的错误。

让它成为一种团队规范，而不是个人的圣战。在一份工作约定或一次回顾会议中就此达成一致，并把拉取请求中的小型清理视为受欢迎的东西，而不是范围蔓延。

## 误用与局限

最常见的误用是伪装成美德的范围蔓延。一位开发者修复了一个只有一行的缺陷，却提交了一份 900 行的差异，它重新格式化了文件，重命名了半个模块，还改变了一个公开的签名。审查要花好几天，合并时与另外三个分支发生冲突，而且没有人能分辨出是哪一行修复了缺陷。那与让营地更干净恰恰相反；那是把营地搬走了。

第二种误用是由品味驱动的频繁变动：因为你更喜欢另一种可以接受的风格，就用它替换现有的风格。如果团队没有一致认为新的形式更好，那么这个改动就是噪音。格式上的争论最好由一个格式化器一次性解决。

这条规则也有它的局限。它无法修复跨越整个系统的结构性问题，例如一张纠缠的依赖图或一个错误的领域模型。那些需要有意的、有计划的工作，也许是一个[绞杀者无花果应用](../绞杀者无花果应用/)，或者一系列更大的重构。而且这条规则只在人们工作的地方起作用。一个没有人接触的被忽视的模块永远不会被它清理，这通常没有问题，直到有人需要修改它为止。

最后，这条规则需要空间。如果每一项任务在估算时都好像清理不存在一样，人们就会跳过它。想要获得这份好处的团队必须接受，一次缺陷修复有时会多花二十分钟。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 持续的、低成本的改进，无需专门的清理项目 | 每一次改动都要多花一点时间 |
| 努力用在代码真正发生变化的地方 | 没有被接触的区域永远不会改进 |
| 在记录新鲜的理解最廉价的时候利用它 | 混合的重构和行为改变可能会让审查困惑 |
| 小的、安全的、可审查的增量 | 很容易滑向范围蔓延或风格上的频繁变动 |
| 建立起一种共同爱护代码库的文化 | 无法修复系统范围的结构性问题 |

核心矛盾在于专注与看护之间。花在整理上的每一分钟，都是没有花在你被要求完成的任务上的一分钟，然而一个从不整理的团队，会为未来的每一项任务支付越来越高的税。这条规则通过让每一次改进都保持小巧、局部，并与已经在进行中的工作绑定在一起，来解决这个矛盾。让清理与任务相称，在历史记录中把它分开，并让大的改进成为有计划的工作，而不是搭便车者。

## 相关模式

- [集体代码所有权](../集体代码所有权/)：允许每个人改进他们所接触的任何代码，这是这条规则的前提。
- [代码审查](../代码评审/)：检查小型清理的地方；单独的提交让审查保持快速。
- [提炼函数](../提炼函数/)：这条规则所要求的最常见的小型改进之一。
- [变量改名](../变量改名/)：在代码中记录新的理解的最廉价方式。
- [以常量取代魔法字面量](../以字面常量取代魔法值/)：把没有解释的数字变成有名字的常量，就像示例中那样。
- [大泥球](../大泥球/)：当没有人随手清理时，代码库会滑向的状态。
- [大爆炸式重写](../大爆炸式重写/)：持续小型改进的昂贵而有风险的替代方案。
- [持续集成](../持续集成/)：快速地抓住频繁的小型改动所带来的错误。

## 参考文献与延伸阅读

- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年。
- Robert C. Martin，“The Boy Scout Rule”，载于 Kevlin Henney（编），*97 Things Every Programmer Should Know*，O'Reilly Media，2010 年。
- Martin Fowler，“Opportunistic Refactoring”，martinfowler.com，2011 年。<https://martinfowler.com/bliki/OpportunisticRefactoring.html>
- Martin Fowler，“Workflows of Refactoring”，martinfowler.com，2014 年。<https://martinfowler.com/articles/workflowsOfRefactoring/>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。<https://martinfowler.com/books/refactoring.html>
- Andrew Hunt 和 David Thomas，*The Pragmatic Programmer: From Journeyman to Master*，Addison-Wesley，1999 年。参见关于软件熵和破窗的讨论。
- Michael C. Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。介绍了在清理没有测试的代码之前为其增加测试的技术。
- Martin Fowler，“TechnicalDebt”，martinfowler.com，2019 年。<https://martinfowler.com/bliki/TechnicalDebt.html>
