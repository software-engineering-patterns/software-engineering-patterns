---
title: 稳定依赖原则
slug: 稳定依赖原则
category: principles
kind: principle
summary: 让组件之间的每一个依赖都指向更稳定的组件，使那些被设计为经常变化的代码永远不会成为难以修改的代码所依赖的东西。
aliases:
  - SDP
  - 朝着稳定的方向依赖
  - Depend in the Direction of Stability
tags:
  - architecture
  - modularity
  - component-design
  - coupling
  - metrics
related:
  - 无环依赖原则
  - 稳定抽象原则
  - 依赖倒置原则
  - 共同闭包原则
  - 架构适应度函数
  - 六边形架构
  - 整洁架构
  - 分离接口
---
# 稳定依赖原则

## 概要

稳定依赖原则（SDP，Stable Dependencies Principle）说的是，组件之间的依赖应当指向稳定的方向。一个被许多其他组件所依赖的组件很难修改，因为每一次修改都会波及它的依赖者。如果这样的一个组件依赖于某个易变的东西，易变性就会渗透进来，这个稳定的组件就会变得既难以修改，*又*被迫修改。Robert C. Martin 给出了一个简单的度量指标，即不稳定性，来检查这条规则：每一个组件都应当只依赖于比它自己更稳定的组件。

## 表述

Martin 用一句话表述了它：

> 朝着稳定的方向依赖。

借助他的不稳定性度量 `I`，这条规则就变得可以测试了：一个组件的 `I` 应当大于它所依赖的那些组件的 `I`。换句话说，沿着依赖箭头前进时，不稳定性应当递减。

## 起源

Martin 在 1990 年代于他在 *C++ Report* 上关于包设计的专栏中提出了这条原则，其中包括“Stability”（1997 年），并把它收录在 *Agile Software Development: Principles, Patterns, and Practices*（2002 年）中。在 *Clean Architecture*（2017 年）中，它是三条组件耦合原则中的第二条，位于[无环依赖原则](../无环依赖原则/)和[稳定抽象原则](../稳定抽象原则/)之间。支撑它的那些度量指标，即传入耦合、传出耦合和不稳定性，在 Wikipedia 关于[软件包度量](https://en.wikipedia.org/wiki/Software_package_metrics)的条目中有所概述。

## 解释

这里的“稳定”并不意味着“很少变化”或者“缺陷很少”。Martin 把稳定性定义为对变化的抗拒：修改一个组件需要多少工作量。这些工作量的主要来源是依赖者。一个被另外二十个组件所依赖的组件很难修改，因为每一次修改都必须针对二十个消费者进行检查。它要对它们*负责*。一个不依赖于任何其他东西的组件是*独立的*：它外部的任何东西都不会迫使它改变。最稳定的组件既负有责任又是独立的。最不稳定的组件不被任何组件依赖，却依赖于许多东西。

Martin 用两个计数来衡量这一点：

- **扇入**，即传入耦合（`Ca`）：传入的依赖，即组件外部依赖于组件内部类的类的数量。
- **扇出**，即传出耦合（`Ce`）：传出的依赖，即组件内部依赖于组件外部类的类的数量。

不稳定性是 `I = 扇出 / (扇入 + 扇出)`。它的范围从 0（最稳定）到 1（最不稳定）。一个没有任何组件导入的用户界面组件，其 `I = 1`；它可以自由地改变。一个所有组件都导入、而它自己什么也不导入的核心类型共享内核，其 `I = 0`。

现在，这条原则就顺理成章了。有些组件*应当*是易变的：那些你预期会频繁变化的系统部分，例如 UI、实验、与快速变化的供应商的集成。这些组件必须易于修改，这意味着依赖于它们的东西必须很少。如果一个稳定的组件依赖于一个易变的组件，就会发生两件坏事。易变的组件变得难以修改，因为现在有某个重要的东西依赖于它。而稳定的组件继承了易变性，因为每当那个易变的东西改变时，这个稳定的东西可能也不得不改变，*它*的所有依赖者也是如此。

SDP 很容易与它的兄弟原则相混淆。[无环依赖原则](../无环依赖原则/)禁止环，但对于一张无环图内部的方向只字未提。[稳定抽象原则](../稳定抽象原则/)说的是，稳定的组件也应当是抽象的，使难以修改并不会妨碍它们被扩展。[依赖倒置原则](../依赖倒置原则/)（DIP）是你用来修复违反 SDP 之处的工具：它让你可以通过在稳定的组件中引入一个接口，来反转一个箭头。

## 示例

一家网店有这些组件：`web-app`、`checkout`、`catalog`、`pricing`、`experiments`（A/B 测试和特性开关）、`analytics` 和 `shared-kernel`。`pricing` 同时被结账和商品目录使用。有人增加了一个从 `pricing` 到 `experiments` 的依赖，以便对折扣进行测试。

下面的检查器从一张组件级别的图中计算不稳定性，并报告每一条从一个更稳定的组件指向一个更不稳定的组件的边。为了简单起见，它计算的是组件与组件之间的边，而不是类，这是一种常见的近似。

```typescript
export type DependencyGraph = Readonly<Record<string, readonly string[]>>;

export interface ComponentMetrics {
  fanIn: number;
  fanOut: number;
  instability: number; // fanOut / (fanIn + fanOut); 0 = stable, 1 = unstable
}

export interface SdpViolation {
  from: string;
  to: string;
  fromInstability: number;
  toInstability: number;
}

export function computeMetrics(graph: DependencyGraph): Map<string, ComponentMetrics> {
  const names = new Set(Object.keys(graph));
  for (const deps of Object.values(graph)) for (const dep of deps) names.add(dep);

  const fanIn = new Map<string, number>();
  for (const deps of Object.values(graph)) {
    for (const dep of new Set(deps)) fanIn.set(dep, (fanIn.get(dep) ?? 0) + 1);
  }

  const metrics = new Map<string, ComponentMetrics>();
  for (const name of names) {
    const inCount = fanIn.get(name) ?? 0;
    const outCount = new Set(graph[name] ?? []).size;
    const total = inCount + outCount;
    metrics.set(name, { fanIn: inCount, fanOut: outCount, instability: total === 0 ? 0 : outCount / total });
  }
  return metrics;
}

export function findSdpViolations(graph: DependencyGraph, tolerance = 0): SdpViolation[] {
  const metrics = computeMetrics(graph);
  const violations: SdpViolation[] = [];
  for (const [from, deps] of Object.entries(graph)) {
    const fromI = metrics.get(from)!.instability;
    for (const to of deps) {
      const toI = metrics.get(to)!.instability;
      if (toI > fromI + tolerance) violations.push({ from, to, fromInstability: fromI, toInstability: toI });
    }
  }
  return violations;
}
```

在当前的图上运行它：

```typescript
const current: DependencyGraph = {
  "web-app": ["checkout", "catalog"],
  checkout: ["pricing", "shared-kernel"],
  catalog: ["pricing", "shared-kernel"],
  pricing: ["shared-kernel", "experiments"],
  experiments: ["analytics", "shared-kernel"],
  analytics: ["shared-kernel"],
  "shared-kernel": [],
};

console.table([...computeMetrics(current)].map(([name, m]) => ({ name, ...m, instability: m.instability.toFixed(2) })));
console.log(findSdpViolations(current));
// [{ from: "pricing", to: "experiments", fromInstability: 0.5, toInstability: 0.666... }]
```

`pricing` 有两个依赖者和两个依赖，所以 `I = 0.50`。`experiments` 有一个依赖者和两个依赖，所以 `I = 0.67`。箭头指向了上坡。在实践中，这表现为实验团队无法在不破坏定价的情况下修改它的开关 API，而定价团队每当一个开关库升级时都不得不重新部署。

修复办法是依赖倒置。`pricing` 声明它所需要的小接口；`experiments` 实现它；`web-app` 中的组合根把它们连接在一起。

```typescript
// packages/pricing/src/discount-policy.ts
export interface DiscountPolicySource {
  percentOffFor(customerId: string, sku: string): number; // 0..100
}

export function priceCents(listCents: number, customerId: string, sku: string, policy: DiscountPolicySource): number {
  const percent = Math.min(100, Math.max(0, policy.percentOffFor(customerId, sku)));
  return Math.round(listCents * (100 - percent) / 100);
}

// packages/experiments/src/experiment-discounts.ts
import type { DiscountPolicySource } from "@shop/pricing";

export class ExperimentDiscounts implements DiscountPolicySource {
  constructor(private readonly variantOf: (experiment: string, customerId: string) => "control" | "treatment") {}
  percentOffFor(customerId: string, _sku: string): number {
    return this.variantOf("spring-discount-2026", customerId) === "treatment" ? 10 : 0;
  }
}
```

新的图，其中 `web-app` 现在也依赖于 `experiments`，以便把它连接进来：

```typescript
const fixed: DependencyGraph = {
  "web-app": ["checkout", "catalog", "experiments"],
  checkout: ["pricing", "shared-kernel"],
  catalog: ["pricing", "shared-kernel"],
  pricing: ["shared-kernel"],
  experiments: ["pricing", "analytics", "shared-kernel"],
  analytics: ["shared-kernel"],
  "shared-kernel": [],
};

console.log(findSdpViolations(fixed)); // []
```

`pricing` 现在有三个依赖者和一个依赖（`I = 0.25`），而 `experiments` 有一个依赖者和三个依赖（`I = 0.75`）。每一个箭头都指向更低的不稳定性。实验团队可以自由地修改它的内部，只要它继续实现那个由定价团队拥有的四行接口即可。

## 何时使用

- 你在把一个代码库组织成由不同团队拥有、并以不同速率变化的组件（包、模块、库）。
- 一个被广泛使用的组件不断地因为别处的变化而被迫发布。
- 你在决定把两个组件之间的接口放在哪里，并且想要一个有原则的答案。
- 你想要一个超越“没有环”的自动化架构检查。
- 你在审查一个从核心组件指向某个外围东西的新依赖，例如一个供应商 SDK、一个实验框架或一个 UI 库。

## 何时不使用

- 在只有一个团队、少数几个模块的小代码库中，在那里这个度量指标只是噪音，而一次交谈更加廉价。
- 对于你无法控制的第三方库；它们的稳定性是其维护者的一项属性，而不是你的导入图的属性。把那些易变的库包装在你自己的接口之后即可。
- 作为类级别上的一条精确的数值规则。这个度量指标是为组件设计的；把它应用于每一对类，会产生毫无意义的违规。
- 对于那些有意作为不稳定叶子节点的组件，例如测试、脚本和应用程序入口。它们本来就应当依赖于所有东西。
- 当一个组件出于度量指标看不到的原因而是稳定的（一个已发布的标准、一个被冻结的协议），而从某个更不稳定的东西依赖于它显然没有问题时。用判断取代算术。

## 应用该原则

决定你*希望*哪些组件是易变的。Martin 指出，这个度量指标只衡量依赖结构，而易变性关乎的是预期的变化。UI、集成、实验以及随业务变化的策略，通常被有意设计为易变的。核心领域规则、共享类型和抽象接口，通常被有意设计为稳定的。

计算这个度量指标，并寻找指向上坡的箭头。从工作区清单或导入语句中提取一张组件级别的图很容易，就像示例中那样。把结果当作一次对话的开端，而不是一份判决。

通过移动接口、而不是移动代码来修复违规。通常的做法是在稳定的组件中声明一个接口，并在易变的组件中实现它，就像在[六边形架构](../六边形架构/)的端口和适配器中那样。如果稳定的组件只需要数据，就传递数据。如果两个组件共享某样东西，就把它提取到一个新的、更稳定的、两者都依赖的组件中。

让稳定的组件是抽象的。一个 `I` 接近 0 的组件很难修改，所以它应当包含那些你很少需要修改的东西：接口、类型和核心规则。这就是[稳定抽象原则](../稳定抽象原则/)，也是 SDP 和 DIP 能够协同工作的原因。

把检查自动化。把违规查找器作为一个[架构适应度函数](../架构适应度函数/)加入 CI，并设置一个小的容差，以避免在数值几乎相等时反复横跳，然后随着时间推移逐步压低违规的数量。

## 误用与局限

这个度量指标是一个替代指标。它计算的是依赖，而不是实际的变化频率、业务重要性或质量。一个组件按照公式可能具有很低的不稳定性，却仍然每天都在变化，因为它的需求在变。把这个度量指标与版本控制历史结合起来：一个 `I` 很低而变动频繁的组件，才是真正的热点。

稳定性本身并不是一种美德。一个每一个组件都极其稳定的系统根本无法改变。Martin 指出，你想要的是一种混合：核心处是稳定的组件，边缘处是不稳定的组件，箭头从边缘向内指。这与[整洁架构](../整洁架构/)及其依赖规则是同样的形态。

倒置也可能做过头。为每一条边都“以防万一”地引入一个接口，会到处增加间接层，并让代码更难阅读。在存在真实的违规、或者有明确理由预期会出现易变性的地方进行倒置。

计数方式很重要。Martin 最初的定义计算的是跨越边界的类，而许多工具计算的是组件之间的边或文件。不同的计数方式会得出不同的数字。挑选一种，一致地应用它，并在组件之间相互比较，而不是与绝对的阈值进行比较。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 让易变的代码保持易于修改，并让核心代码免受其影响 | 需要决定哪些组件应当是易变的 |
| 为依赖的方向给出了一条可衡量、可自动化的规则 | 不稳定性度量是一个替代指标，可能会误导人 |
| 减少了被广泛使用的组件被迫进行的发布 | 修复违规会增加接口和连接代码 |
| 鼓励一种从核心到边缘的清晰架构 | 过度应用会导致到处都是间接层 |
| 与 DIP 和稳定抽象原则自然地结合在一起 | 在小型系统或单团队代码库中价值不大 |

核心矛盾在于灵活性与可依赖性之间。每个人都希望依赖于那些不会在自己脚下改变的东西，而每个人也都希望自己的代码可以自由地改变。SDP 通过这样安排组件来调和两者：那些必须保持不动的东西被依赖，而那些必须自由移动的东西不被任何东西依赖。代价是在这两类代码相遇的边界上多一点抽象。

## 相关模式

- [无环依赖原则](../无环依赖原则/)：前提条件；在没有环的情况下，由 SDP 决定每一条边应当指向哪个方向。
- [稳定抽象原则](../稳定抽象原则/)：稳定的组件应当是抽象的，使它们可以在不被修改的情况下被扩展。
- [依赖倒置原则](../依赖倒置原则/)：反转一个指向上坡的依赖的标准技术。
- [共同封闭原则](../共同闭包原则/)：把一起变化的代码组合在一起，减少了跨越易变性边界的边的数量。
- [分离接口](../分离接口/)：在一个组件中声明接口、在另一个组件中实现它的模式，就像示例中那样。
- [六边形架构](../六边形架构/)：把稳定的领域代码放在中心，把易变的适配器放在边缘。
- [整洁架构](../整洁架构/)：它的依赖规则就是应用于同心圆层次的 SDP。
- [架构适应度函数](../架构适应度函数/)：在 CI 中自动运行不稳定性检查。

## 参考文献与延伸阅读

- Robert C. Martin，*Clean Architecture: A Craftsman's Guide to Software Structure and Design*，Prentice Hall，2017 年。<https://www.pearson.com/en-us/subject-catalog/p/clean-architecture-a-craftsman-s-guide-to-software-structure-and-design/P200000009528>
- Robert C. Martin，*Agile Software Development: Principles, Patterns, and Practices*，Prentice Hall，2002 年。
- Robert C. Martin，“Stability”，*C++ Report*，1997 年。
- Robert C. Martin，“OO Design Quality Metrics: An Analysis of Dependencies”，1994 年。引入了不稳定性和抽象度度量指标的论文。
- Wikipedia，“Stable dependencies principle”。<https://en.wikipedia.org/wiki/Stable_dependencies_principle>
- Wikipedia，“Software package metrics”。<https://en.wikipedia.org/wiki/Software_package_metrics>
- Neal Ford、Rebecca Parsons 和 Patrick Kua，*Building Evolutionary Architectures*，O'Reilly Media，2017 年。
- Adam Tornhill，*Your Code as a Crime Scene*，Pragmatic Bookshelf，2015 年。把版本控制历史与结构结合起来寻找热点，是对不稳定性度量指标的一个有用补充。
