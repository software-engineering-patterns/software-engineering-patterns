---
title: 循环语句
slug: 循环语句
category: code-smells
kind: code-smell
summary: 一个在同一个循环体中进行过滤、转换和累加的手写循环，隐藏了代码在计算什么；一条集合管道通常能把它说得更明白。
aliases:
  - 循环
  - 循环异味
  - Loops
tags:
  - refactoring
  - collections
  - functional-programming
  - readability
related:
  - 以管道取代循环
  - 拆分循环
  - 高阶函数
  - 折叠
  - 过长函数
  - 可变数据
  - 迭代器模式
  - 提炼函数
---
# 循环语句

## 概要

循环异味是一个同时做着好几项工作的 `for` 或 `while` 循环：跳过一些元素，根据其余的元素计算某种东西，并把结果累加到在它上方声明的变量之中。这个循环能工作，但读者必须在脑子里模拟它，才能知道它产生了什么。Martin Fowler 在 *Refactoring* 第 2 版（2018 年）中添加了这种异味，他认为，一旦一门语言拥有了一等函数，一条由诸如 filter、map 和 reduce 之类的操作组成的[集合管道](https://martinfowler.com/articles/collection-pipeline/)，通常能更直接地表达同样的意图。

## 症状

- 一个循环体中混杂着 `continue` 守卫、计算，以及向好几个外部变量进行的 `push` 或 `+=` 语句。
- 累加器变量（`let total = 0`、`const result = []`）在循环之前声明，并且只有在循环结束之后才有意义。
- 循环“为了效率”在一次遍历中计算出两三个互不相关的结果。
- 出现了索引算术（`items[i]`、`i < items.length`），而索引本身除了用于取到元素之外从未被用于任何其他事情。
- 手工实现的去重、分组或搜索（`indexOf(x) === -1`、用嵌套循环查找一个匹配），而标准库早已提供了这些功能。
- 循环上方的一条注释解释了它在计算什么，因为代码本身没有说清楚。

这些症状单独出现时都不能证明存在问题。当循环是一个函数过长的主要原因，并且你不通读它的每一行就说不出循环的输出时，这种异味最为强烈。

## 危害

**意图被埋没在机制之中。** 一个循环告诉你*如何*遍历一个集合，一次一步。一条管道告诉你你想要*什么*：“移除已停产的商品，把其余的变成补货行，按成本排序。”当你读到 `filter(needsReorder).map(toReorderLine)` 时，每一个阶段都说出了它的目的。当你读到一个 20 行的循环时，你每次都要自己重建那些阶段。

**几个关注点共享一个循环体。** 一个计算一个列表、一个总数和一组不重复键的循环，把三个计算纠缠在了一起。修改其中一个有可能会破坏其他的，而它们中没有一个能在不先解开这个循环的情况下被提取或复用。这正是循环与[过长函数](../过长函数/)相互强化的地方：循环常常是函数中最大的代码块，并且它抗拒[提炼函数](../提炼函数/)，因为它的各个部分都会写入共享的变量。

**可变的累加器招来缺陷。** 每一个累加器都是一小块[可变数据](../可变数据/)。差一错误、一个放在本应仍然执行的累加语句之上的 `continue`、或者在这个循环后来被包进另一个循环时忘记了重置，都是经典的失败。管道用只计算一次的值取代了大部分这样的变量。

**它隐藏了你所做之事的成本。** 具有讽刺意味的是，“为了效率而只遍历一次”的循环中常常包含一个 `indexOf`，把一次线性的遍历变成了二次方的工作量。当每一个阶段都是一个具名的操作时，更容易看出哪里应该使用一个 `Set` 或 `Map`。

## 成因

- **习惯和历史。** 许多开发者是在那些显式循环是处理集合的唯一方式的语言中学会编程的。习惯比限制活得更久。
- **增量式增长。** 这个循环一开始只有一项工作。为了一个新的报表字段添加了第二个累加器，然后为了一条新的业务规则添加了一个过滤条件，而没有人退后一步审视全局。
- **过早的性能担忧。** “一个循环比三个循环更快”听起来很对，而对于大多数有着几百或几千个元素的内存集合来说，它不会产生任何可测量的差异。
- **不熟悉的库函数。** 如果团队中没有人会想到使用 `flatMap`、`some`、`Object.groupBy` 或 `new Set`，那么一切都会变成一个循环。
- **复制粘贴的模板。** 一个从别处复制过来的循环带着它的结构而来，而新的逻辑被硬塞进其中。

## 示例

一个库存服务构建一份补货报告：每一个低于其补货点的活跃库存商品都变成一行，报告需要总成本，而采购部门想要所涉及的仓库列表。

```typescript
interface StockItem {
  sku: string;
  warehouse: string;
  onHand: number;
  reorderPoint: number;
  unitCostCents: number;
  discontinued: boolean;
}

interface ReorderLine {
  sku: string;
  warehouse: string;
  shortfall: number;
  costCents: number;
}

interface ReorderReport {
  lines: ReorderLine[];
  totalCostCents: number;
  warehouses: string[];
}

function buildReorderReport(items: StockItem[]): ReorderReport {
  const lines: ReorderLine[] = [];
  let totalCostCents = 0;
  const warehouses: string[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.discontinued) continue;
    if (item.onHand >= item.reorderPoint) continue;
    const shortfall = item.reorderPoint - item.onHand;
    const costCents = shortfall * item.unitCostCents;
    lines.push({ sku: item.sku, warehouse: item.warehouse, shortfall, costCents });
    totalCostCents += costCents;
    if (warehouses.indexOf(item.warehouse) === -1) {
      warehouses.push(item.warehouse);
    }
  }

  lines.sort((a, b) => b.costCents - a.costCents);
  return { lines, totalCostCents, warehouses };
}
```

这里没有任何错误，但这个循环计算了三样东西，使用了一个它从不需要的索引，并且对每一个元素都用一次线性搜索来对仓库进行去重。要了解“需要补货”的规则，你必须阅读两个 `continue` 语句，然后把它们反过来。

先应用[拆分循环](../拆分循环/)，再应用[以管道取代循环](../以管道取代循环/)，就给了每一个结果它自己的表达式，而业务规则也得到了一个名称：

```typescript
const needsReorder = (item: StockItem): boolean =>
  !item.discontinued && item.onHand < item.reorderPoint;

const toReorderLine = (item: StockItem): ReorderLine => {
  const shortfall = item.reorderPoint - item.onHand;
  return {
    sku: item.sku,
    warehouse: item.warehouse,
    shortfall,
    costCents: shortfall * item.unitCostCents,
  };
};

function buildReorderReport(items: readonly StockItem[]): ReorderReport {
  const lines = items
    .filter(needsReorder)
    .map(toReorderLine)
    .toSorted((a, b) => b.costCents - a.costCents); // ES2023

  return {
    lines,
    totalCostCents: lines.reduce((sum, line) => sum + line.costCents, 0),
    warehouses: [...new Set(lines.map((line) => line.warehouse))],
  };
}
```

使用方的代码显示了循环在哪里仍然是正确的工具。提交采购订单是一系列应当一次执行一个的副作用，所以一个带有 `await` 的 `for...of` 比任何在 reduce 中处理 Promise 的技巧都更易读：

```typescript
interface InventoryClient {
  listStock(): Promise<StockItem[]>;
}

interface PurchasingClient {
  submitOrder(warehouse: string, lines: ReorderLine[]): Promise<void>;
}

async function submitReorders(inventory: InventoryClient, purchasing: PurchasingClient): Promise<number> {
  const report = buildReorderReport(await inventory.listStock());
  const byWarehouse = Object.groupBy(report.lines, (line) => line.warehouse); // ES2024

  for (const [warehouse, lines = []] of Object.entries(byWarehouse)) {
    await purchasing.submitOrder(warehouse, lines);
  }
  return report.totalCostCents;
}
```

重构后的版本对列表进行了几次遍历，而不是一次。对于几千个库存商品来说，与网络调用相比，这个成本是看不见的。如果性能分析有朝一日表明情况并非如此，你可以在那一个地方把各个阶段重新融合在一起，并加上一条注释说明原因。

## 有效的重构手法

- [以管道取代循环](../以管道取代循环/)：主要的解药。把循环体的每一部分变成一个阶段（用 filter 处理守卫，用 map 处理计算，用 reduce 或者一个诸如 `new Set` 之类的构造函数处理累加）。
- [拆分循环](../拆分循环/)：当一个循环计算出好几个结果时，通常的第一步。给每一个结果它自己的循环，然后分别转换每一个循环。
- [提炼函数](../提炼函数/)：给谓词和转换起名称（`needsReorder`、`toReorderLine`），使管道读起来像一个句子。
- [替换算法](../替换算法/)：用一次库调用或一个更好的数据结构，取代手工实现的搜索、分组或去重。
- [移动语句](../移动语句/)：把累加器的声明移到紧挨着使用它们的代码的位置，这常常会揭示出一个循环可以被拆分。

## 何时使用

在以下情况下，容忍一个显式的循环是一个合理的选择：

- 这个循环执行的是按顺序进行的副作用，尤其是带有 `await` 的，在那里顺序和背压很重要。`for...of` 比在 `reduce` 中串联 Promise 更清晰。
- 性能分析显示出一条热点路径，在那里分配中间数组很重要，例如解析大型缓冲区或紧密的数值代码。
- 算法从一步到下一步携带着复杂的状态（一个分词器、一个状态机、两个有序列表的合并），而一条管道将需要一个带有元组累加器的别扭的 `reduce`。
- 你需要带着部分结果提前退出，而没有任何库函数（`find`、`some`、`every`、`findIndex`）合适。
- 这个循环很短，恰好只做一件事，并且已经很容易阅读了。

## 何时不使用

在以下情况下，修复这个循环，而不是容忍它：

- 这个循环计算出不止一个结果，或者包含好几个守卫子句，后面跟着累加。
- 它位于一个你需要修改的函数之中，而正是这个循环让这次修改变得有风险。
- 它重新实现了标准库所做的事情：分组、去重、搜索、求和、展平。
- 它里面已经出现过缺陷，例如一个错误的累加器或一次遗漏的重置。
- 同样的循环形态被复制到了好几个地方，这是[重复代码](../重复代码/)的迹象，而一个共享的具名阶段可以消除它。

## 相关模式

- [以管道取代循环](../以管道取代循环/)：消除这种异味的重构手法；本页关乎的是识别何时应用它。
- [拆分循环](../拆分循环/)：在转换一个多用途的循环之前，把它的各个关注点分开。
- [过长函数](../过长函数/)：一个大型的循环常常是一个函数过长的原因；修复这个循环会缩短这个函数。
- [可变数据](../可变数据/)：循环累加器是可变状态的一种局部形式。
- [高阶函数](../高阶函数/)：`filter`、`map` 和 `reduce` 接受函数作为实参，正是这一点让管道成为可能。
- [折叠](../折叠/)：`reduce` 背后的一般操作；任何累加循环都是一个伪装起来的折叠。
- [迭代器模式](../迭代器模式/)：让管道和 `for...of` 能够遍历任何集合的模式，包括用生成器构建的惰性集合。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，第 3 章“Bad Smells in Code”（与 Kent Beck 合写）。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Replace Loop with Pipeline”，Refactoring 目录。<https://refactoring.com/catalog/replaceLoopWithPipeline.html>
- Martin Fowler，“Split Loop”，Refactoring 目录。<https://refactoring.com/catalog/splitLoop.html>
- Martin Fowler，“Refactoring with Loops and Collection Pipelines”，martinfowler.com，2015 年。<https://martinfowler.com/articles/refactoring-pipelines.html>
- Martin Fowler，“Collection Pipeline”，martinfowler.com，2015 年。<https://martinfowler.com/articles/collection-pipeline/>
- MDN Web Docs，“Object.groupBy()”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/groupBy>
- Wikipedia，“Map (higher-order function)”。<https://en.wikipedia.org/wiki/Map_(higher-order_function)>
- Wikipedia，“Fold (higher-order function)”。<https://en.wikipedia.org/wiki/Fold_(higher-order_function)>
- Wikipedia，“Code smell”。<https://en.wikipedia.org/wiki/Code_smell>
