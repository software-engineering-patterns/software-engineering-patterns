---
title: 无环依赖原则
slug: 无环依赖原则
category: principles
kind: principle
summary: 组件之间的依赖图中不允许有任何环，使每个组件都可以被构建、测试和发布，而不会把依赖于它的一切都牵扯进来。
aliases:
  - ADP
  - 无循环依赖
  - No Cyclic Dependencies
tags:
  - architecture
  - modularity
  - component-design
  - coupling
related:
  - 循环依赖
  - 稳定依赖原则
  - 稳定抽象原则
  - 依赖倒置原则
  - 共同闭包原则
  - 分层架构
  - 模块化单体
  - 架构适应度函数
---
# 无环依赖原则

## 概要

无环依赖原则（ADP，Acyclic Dependencies Principle）说的是，你的组件（包、模块、库、服务）之间的依赖图中不能含有任何环。如果计费依赖于订单，而订单又依赖于计费，那么它们就不再是两个组件；它们是被分散在两个文件夹中的一个组件，两者都无法单独地修改、构建、测试或发布。让这张图保持为一个有向无环图，可以给每一个组件一组清楚的它所依赖的东西，以及一组清楚的它可以忽略的东西。

## 表述

Robert C. Martin 这样表述这条原则：

> 在组件依赖图中不允许有任何环。

较早的表述用的是“包”而不是“组件”。无论哪一种，这里的单元都是一组被一起构建、一起标注版本或一起拥有的代码，而不是单个的类。这条原则适用于任何存在这种单元的地方：单体仓库中的 npm 工作区、一个[模块化单体](../模块化单体/)中的模块、Java 的 JAR、.NET 程序集，或者相互调用的服务。

## 起源

Martin 在 1990 年代中期于他为 *C++ Report* 撰写的专栏中提出了这条原则，作为一组包设计原则之一，并把它们收录在 *Agile Software Development: Principles, Patterns, and Practices*（2002 年）中。他在 *Clean Architecture*（2017 年）中重新审视了它们，在那里 ADP 位列三条“组件耦合”原则之首，与[稳定依赖原则](../稳定依赖原则/)和[稳定抽象原则](../稳定抽象原则/)并列。与之配套的“组件内聚”原则是复用/发布等价原则、[共同封闭原则](../共同闭包原则/)和共同复用原则。Wikipedia 把它们归为[包原则](https://en.wikipedia.org/wiki/Package_principles)。

Martin 用他所说的“次日早晨综合征”来说明 ADP 的动机：你下班回家时代码还能正常工作，第二天早上回来却发现它坏了，因为有人修改了某个你所依赖的东西。在一个大团队中，每个人都在踩别人的脚。一种历史上的修复办法是“每周构建”，开发者们隔离工作四天，在第五天进行集成；然后集成的工作量不断增长，直到吞掉整整一周。Martin 偏爱的修复办法是把系统划分为可发布的组件，让各个团队可以独立地在其上工作，而这只有在这些组件之间的依赖构成一个有向无环图时才行得通。

## 解释

在一个[有向无环图](https://en.wikipedia.org/wiki/Directed_acyclic_graph)中，你总能找到一个处理节点的顺序，使每一个节点都排在它所依赖的一切之后。这个顺序，即拓扑排序，让你可以自底向上地构建和发布组件。想一想它给你带来了什么。

- **独立发布。** 要发布 `pricing` 的一个新版本，你需要针对它所依赖的组件检查它。你不需要重新构建它上游的任何东西。
- **聚焦的测试。** 要测试 `orders`，你构建 `orders` 及其依赖。你不需要整个系统。
- **清晰的影响范围。** 当你修改 `catalog` 时，受影响的组件恰好就是那些传递性地依赖于它的组件，而你可以把它们列出来。
- **合理的构建顺序。** 工具可以按照依赖的顺序编译和发布组件，而无需任何特殊情况。

一个环会摧毁这全部四项。如果 `orders` 依赖于 `billing`，`billing` 依赖于 `customers`，而 `customers` 又依赖于 `orders`，那么这三者就是一个单一的强连通单元。修改其中任何一个都可能破坏其他的。测试其中一个需要构建全部三个。发布其中一个需要把全部三个一起发布。而且这个环还会把它们每一个所依赖的一切都拉进来，所以爆炸半径比看上去要大。

环也会妨碍理解。在一个无环图中，你可以通过理解一个组件本身以及它下面的东西来理解它。在一个环中，没有“下面”；要理解任何东西，你都必须理解环中的一切。

把 ADP 与它的相邻概念区分开来是有用的。[循环依赖](../循环依赖/)是 ADP 所禁止的反模式，本目录也在类和模块的层面上描述了它。[稳定依赖原则](../稳定依赖原则/)以一个无环图为前提，并更进一步，说明了每一条边应当指向哪个*方向*。[依赖倒置原则](../依赖倒置原则/)是一种技术，是在不合并组件的情况下打破环的最常用工具。

## 示例

一个订单管理系统有一个 `orders` 组件和一个 `billing` 组件。当一个订单被提交时，`orders` 请求 `billing` 开具一张发票。为了构建这张发票，`billing` 反过来伸手进入 `orders` 去加载订单明细行。这就形成了一个环。

```typescript
// packages/orders/src/place-order.ts
import { createInvoice } from "@shop/billing";
import { OrderRepository } from "./order-repository.js";

export async function placeOrder(repo: OrderRepository, orderId: string): Promise<void> {
  await repo.markPlaced(orderId);
  await createInvoice(orderId);
}

// packages/billing/src/create-invoice.ts
import { defaultOrderRepository } from "@shop/orders"; // the edge that closes the cycle

export async function createInvoice(orderId: string): Promise<string> {
  const order = await defaultOrderRepository.findById(orderId);
  const totalCents = order.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  return saveInvoice(order.customerId, totalCents);
}
declare function saveInvoice(customerId: string, totalCents: number): Promise<string>;
```

有两种标准的修复办法。第一种是应用依赖倒置：`billing` 声明它恰好需要的数据，由 `orders` 来提供它。从 `billing` 指向 `orders` 的那条边就消失了。

```typescript
// packages/billing/src/create-invoice.ts
export interface InvoiceRequest {
  orderId: string;
  customerId: string;
  lines: readonly { sku: string; quantity: number; unitPriceCents: number }[];
}

export async function createInvoice(request: InvoiceRequest): Promise<string> {
  const totalCents = request.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  return saveInvoice(request.customerId, totalCents);
}
declare function saveInvoice(customerId: string, totalCents: number): Promise<string>;

// packages/orders/src/place-order.ts
import { createInvoice, type InvoiceRequest } from "@shop/billing";
import type { OrderRepository } from "./order-repository.js";

export async function placeOrder(repo: OrderRepository, orderId: string): Promise<string> {
  const order = await repo.markPlaced(orderId);
  const request: InvoiceRequest = { orderId: order.id, customerId: order.customerId, lines: order.lines };
  return createInvoice(request);
}
```

第二种修复办法是提取出一个两者都依赖的新组件。比如说，如果 `orders` 和 `billing` 共享一个税额计算，那么把它移进一个两者都导入的新的 `tax` 组件中，就会把这个环变成一个“V”字形。Martin 指出，这第二种修复办法会让组件结构随着系统的增长而变动，这是正常的：组件图是由可构建性和可维护性塑造的，而不是在一开始就一次性画好的。

修复一个环是不够的；你希望在下一个环被合并进来之前就知道它。下面是一个基于 Tarjan [强连通分量](https://en.wikipedia.org/wiki/Strongly_connected_component)算法的小型检查器。每一个包含多于一个成员的强连通分量，或者一个依赖于自身的成员，都是一个环。

```typescript
export type DependencyGraph = Readonly<Record<string, readonly string[]>>;

export function findCycles(graph: DependencyGraph): string[][] {
  let nextIndex = 0;
  const index = new Map<string, number>();
  const lowLink = new Map<string, number>();
  const stack: string[] = [];
  const onStack = new Set<string>();
  const cycles: string[][] = [];

  const visit = (node: string): void => {
    index.set(node, nextIndex);
    lowLink.set(node, nextIndex);
    nextIndex++;
    stack.push(node);
    onStack.add(node);

    for (const dep of graph[node] ?? []) {
      if (!index.has(dep)) {
        visit(dep);
        lowLink.set(node, Math.min(lowLink.get(node)!, lowLink.get(dep)!));
      } else if (onStack.has(dep)) {
        lowLink.set(node, Math.min(lowLink.get(node)!, index.get(dep)!));
      }
    }

    if (lowLink.get(node) === index.get(node)) {
      const members: string[] = [];
      let member: string;
      do {
        member = stack.pop()!;
        onStack.delete(member);
        members.push(member);
      } while (member !== node);
      if (members.length > 1 || (graph[node] ?? []).includes(node)) cycles.push(members.reverse());
    }
  };

  for (const node of Object.keys(graph)) if (!index.has(node)) visit(node);
  return cycles;
}
```

在 CI 中，从你的工作区清单或导入语句生成这张图，然后如果出现任何环，就让构建失败。这是一个[架构适应度函数](../架构适应度函数/)：对一项结构属性的自动化测试。

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { findCycles } from "./find-cycles.js";
import { loadWorkspaceGraph } from "./workspace-graph.js"; // reads each package.json's dependencies

test("component dependency graph is acyclic", async () => {
  const graph = await loadWorkspaceGraph("packages");
  const cycles = findCycles(graph);
  assert.deepEqual(cycles, [], `Dependency cycles found:\n${cycles.map((c) => c.join(" -> ")).join("\n")}`);
});
```

对于这张图，`findCycles({ orders: ["billing"], billing: ["customers"], customers: ["orders"], catalog: [] })` 返回一个包含 `orders`、`billing` 和 `customers` 的环。已有的工具在文件层面上做着同样的工作：`madge --circular`、ESLint 的 `import/no-cycle` 规则、dependency-cruiser 的 `no-circular` 规则，以及 Nx 针对单体仓库的模块边界规则。

## 何时使用

- 你的系统被划分为由不同的人或团队修改、构建或发布的组件。
- 你运营着一个单体仓库或一个模块化单体，并希望各个包保持可以独立测试。
- 构建时间在不断增长，因为每一次改动似乎都会重新构建所有东西。
- 你计划以后把一个组件提取为一个库或服务；环让提取变得不可能，除非先打破它们。
- 你想要一条廉价的、可以自动化的架构规则，它有着明确的通过或失败。

## 何时不使用

- 在单个小组件的内部，在紧密协作的类之间。那里的相互引用（一个父节点及其子节点、一个双向链表）常常是自然的。这条原则关乎的是组件边界。
- 在一个组件边界尚不清楚的原型或探索性尝试中。在你下周就要重新调整的文件夹之间强制无环，是白费功夫的仪式。
- 当两个组件实际上是一个概念时。如果每一次改动都会触及两者，就合并它们，而不是扭曲设计来让它们保持分开。
- 作为为每一条边引入一个接口的理由。打破真实存在的环；不要投机性地倒置依赖。

## 应用该原则

先进行测量。生成组件依赖图，并列出强连通分量。在一个遗留系统中，你可能会发现一个巨大的死结；这告诉了你应该从哪里开始。

用能够保持含义的最廉价的修复办法来打破环。常见的手法，大致按照偏好的顺序：

1. 把出问题的代码移到它所属的组件中，这常常会揭示出某个函数放错了地方。
2. 传递数据，而不是反过来伸手去取它，就像示例中那样。
3. 倒置依赖：较低的组件声明一个接口，较高的组件实现它。这就是[依赖倒置原则](../依赖倒置原则/)，也是[分离接口](../分离接口/)的精髓。
4. 提取出一个包含双方所共享内容的新组件。
5. 用一个事件取代一次直接调用，使上游的组件发布事件、下游的组件订阅事件。这消除了编译期的边，但要当心把一个逻辑上的环藏在一条消息总线之后。

逐步收紧。一旦知道了环的数量，就在它增加时让构建失败，然后把它逐步推向零。一个[分层架构](../分层架构/)或一份显式的允许依赖列表，可以从构造上防止新的环出现。

留意运行时的边和仅限类型的边。在 TypeScript 中，一个 `import type` 在运行时会消失，但仍然会让编译耦合在一起。决定你的规则是否涵盖它（对于组件边界来说，通常是涵盖的）。

## 误用与局限

无环是必要条件，而不是充分条件。一张没有环的图，仍然可能让每一个组件都依赖于一个易变的组件，或者依赖于一个所有东西都导入、却没有人负责的“工具”组件。稳定依赖原则和稳定抽象原则处理的就是这些问题。

机械地打破一个环可能只是把它藏了起来，而不是消除了它。用一次基于字符串键的服务查找、一条全局的事件总线或一次反射调用来取代一个导入，会把箭头从导入图中移除，却保留了运行时的耦合。工具安静了下来，而系统还是一样纠缠。问一问这两个组件是否仍然需要一起变化；如果需要，那么环仍然存在。

这条原则也适用于服务，但代价更高。两个可部署的服务之间的环，意味着两者都无法在没有对方的情况下安全地部署，这是[分布式单体](../分布式单体/)的一个症状。在那里，打破环通常需要重新划定服务边界，而不是增加一个接口。

最后，在文件层面上做到零环，是一个比 ADP 所要求的更严格的目标。它常常是值得的，因为文件层面的环会在 JavaScript 中造成模块初始化的缺陷，但那是一个单独的决定。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 组件可以被独立地构建、测试和发布 | 打破已有的环需要设计上的努力 |
| 改动的影响是可预测的、有界的 | 在边界上会出现额外的接口或数据类型 |
| 让清晰的构建顺序和增量构建成为可能 | 机械式的修复可能会隐藏耦合，而不是消除它 |
| 很容易在 CI 中自动检查 | 僵化的规则可能会迫使团队对一个概念进行别扭的拆分 |
| 让以后提取为库或服务变得可行 | 本身并不能确保依赖指向正确的方向 |

核心矛盾在于局部的便利与全局的独立之间。为了一个函数而越界伸手进入另一个组件，是当下最容易的事情，而每一次这样的伸手看起来都无伤大雅。它所造成的环，却要由每个人在构建、测试、发布和理解中为之付出代价。ADP 要求你在产生依赖的那一刻付出一点小小的设计代价，传递数据、倒置一个接口或者移动代码，以换取保持可分离的组件。

## 相关模式

- [循环依赖](../循环依赖/)：这条原则所禁止的反模式。
- [稳定依赖原则](../稳定依赖原则/)：在一张无环图的基础上，让边指向稳定的方向。
- [稳定抽象原则](../稳定抽象原则/)：稳定的组件应当是抽象的，这让倒置依赖变得切实可行。
- [依赖倒置原则](../依赖倒置原则/)：在不合并组件的情况下打破环的主要技术。
- [共同封闭原则](../共同闭包原则/)：把一起变化的代码组合在一起，这常常会消除形成环的理由。
- [分层架构](../分层架构/)：通过只允许向下的依赖来强制无环。
- [模块化单体](../模块化单体/)：一种由无环的模块边界让单体保持可维护的环境。
- [架构适应度函数](../架构适应度函数/)：让这张图随着时间推移保持无环的自动化检查。

## 参考文献与延伸阅读

- Robert C. Martin，*Clean Architecture: A Craftsman's Guide to Software Structure and Design*，Prentice Hall，2017 年。<https://www.pearson.com/en-us/subject-catalog/p/clean-architecture-a-craftsman-s-guide-to-software-structure-and-design/P200000009528>
- Robert C. Martin，*Agile Software Development: Principles, Patterns, and Practices*，Prentice Hall，2002 年。
- Robert C. Martin，“Granularity”，*C++ Report*，1996 年。
- John Lakos，*Large-Scale C++ Software Design*，Addison-Wesley，1996 年。对层级化以及循环物理依赖的代价的一份早期的、详尽的论述。
- Neal Ford、Rebecca Parsons 和 Patrick Kua，*Building Evolutionary Architectures*，O'Reilly Media，2017 年。介绍了架构适应度函数，包括对环的检查。
- Wikipedia，“Acyclic dependencies principle”。<https://en.wikipedia.org/wiki/Acyclic_dependencies_principle>
- dependency-cruiser 的文档和规则集，包括 `no-circular`。<https://github.com/sverweij/dependency-cruiser>
- eslint-plugin-import，规则 `import/no-cycle`。<https://github.com/import-js/eslint-plugin-import/blob/main/docs/rules/no-cycle.md>
