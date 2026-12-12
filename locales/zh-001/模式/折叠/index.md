---
title: 折叠
slug: 折叠
category: functional
kind: pattern
summary: 通过为每一种情况提供一个函数、并让一个通用的遍历把各个部分合并起来，把一个递归的数据结构坍缩为一个单一的结果。
aliases:
  - 归约
  - 累加
  - 聚合
  - 注入
  - 下态射
  - Reduce
  - Accumulate
  - Aggregate
  - Inject
  - Catamorphism
tags:
  - recursion
  - higher-order-functions
  - collections
  - data-processing
related:
  - 归约器
  - 幺半群
  - 高阶函数
  - 访问者模式
  - 代数数据类型
  - mapreduce
  - 以管道取代循环
  - 蹦床
---
# 折叠

## 概要

一个折叠遍历一个数据结构，并把它的元素合并为一个结果，它为每一种元素使用一个由你提供的函数，并为空的情况使用一个起始值。`Array.prototype.reduce` 是每个人都遇到过的折叠，但这个思想适用于任何递归的结构：树、表达式语法、事件日志。一旦你为一个结构编写了一个折叠，大多数在它之上的循环就变成了对合并函数的选择，而不是一次手工编写的遍历。

## 别名

Reduce（JavaScript、Python、Java 流）、Accumulate（C++ 的 `std::accumulate`）、Aggregate（C# LINQ）、Inject（Ruby、Smalltalk）、`foldLeft` 和 `foldRight`（Scala、Haskell 的 `foldl` 和 `foldr`）。在研究文献中，作用于任何[代数数据类型](https://en.wikipedia.org/wiki/Algebraic_data_type)的一般形式被称为[下态射](https://en.wikipedia.org/wiki/Catamorphism)（catamorphism）。

## 意图

把一个递归结构如何被遍历与在遍历期间计算什么分离开来，使遍历只被编写一次，而在这个结构之上的每一个计算都被表达为一小组合并函数。

## 问题

一个库存服务把商品存储在一棵类目树中：“厨房”包含“炊具”和“小家电”，“炊具”包含“平底锅”和“锅”，而商品挂在每一个层级上。业务方不断地提出关于这棵树的新问题。“厨房”之下的库存总价值是多少？哪些类目在任何深度都没有商品？这棵树有多深，以便菜单渲染器可以规划它的布局？把这棵树渲染为一个嵌套的导航菜单。按顶层类目统计低库存商品的数量。

每一个问题都用它自己的递归函数来回答。每一个都重新实现了遍历：递归进入子级，处理叶子的情况，合并结果。其中两个忘记了一个类目可以同时有商品和子级。一个修改了一个声明在函数之外的共享计数器，所以运行它两次会给出一个错误的答案。当团队添加了存储在第二个数组中的“精选”子类目时，五个函数需要同样的修复，而只有三个得到了修复。

同样的事情也发生在扁平的列表上。一个银行账户的余额、总手续费和透支次数，各自由一个在同样的账目条目之上的独立 `for` 循环计算出来，每一个都有它自己的可变累加器，每一个对条目类型的处理都略有不同。

遍历每一次都是相同的。只有合并步骤不同。然而代码把两者混在了一起，所以每一个新问题都要重复遍历，而对结构的每一次变更都会触及每一个问题。

## 背景与制约因素

- **递归结构很常见。** 列表、树、嵌套的 JSON、语法树和组织结构图都共享“一个节点要么是空的，要么是一个值加上更小的节点”这一形态。
- **问题的增长比结构快。** 你在一棵树之上添加新计算的频率，远远高于你改变这棵树的形态的频率。
- **手工编写的递归很容易出错。** 忘记一种情况、错误地处理空结构或者泄漏可变状态，都是典型的缺陷。
- **读者想要的是意图，而不是机制。** “对库存价值求和”读起来就应当是那样，而不是像一堆索引变量。
- **性能和栈深度很重要。** 深层的结构可能会让一次天真的递归遍历的[调用栈](https://en.wikipedia.org/wiki/Call_stack)溢出，而有些语言让一个折叠方向比另一个方向廉价得多。
- **并行需要代数结构。** 只有当合并步骤满足结合律时，把一个折叠拆分到多个工作者上才是安全的。

## 解决方案

为每一个数据结构编写一个知道如何遍历它的通用函数。它为结构的每一种情况接受一个函数，描述在已知其子级已被折叠的结果的情况下如何处理那种情况。对于一个列表，情况是“空”（一个初始值）和“元素加上其余部分”（一个合并函数）。对于一棵树，情况是“带有其子级结果的节点”。

一种有用的看待方式：一个折叠用一个函数取代数据中的每一个构造器。一个以 `cons(1, cons(2, cons(3, empty)))` 构建的列表，用 `(+)` 和 `0` 折叠，就变成了 `1 + (2 + (3 + 0))`。Graham Hutton 1999 年的教程展示了这个思想能延伸多远：`sum`、`length`、`map`、`filter`、`reverse` 以及更多的函数都是折叠，而折叠的泛性质提供了一种证明关于它们的事实的方式。

参与者有：

- **结构**：递归的数据，例如一个数组、一个列表或一棵类目树。
- **折叠函数**：通用的遍历，例如 `reduce` 或 `foldCategory`。它对每一个结构只编写一次。
- **代数**：描述一个计算的、针对每种情况的函数（以及初始值）。不同的代数从同一个折叠中给出不同的答案。
- **结果**：产生的单一值，它可以是一个数字、一个字符串、一个新的结构，或者一个同时包含好几个汇总的记录。

列表带有两种折叠。左折叠（`reduce`）带着一个累加器从第一个元素开始合并，自然地适合放在一个循环中。右折叠（`reduceRight`、Haskell 的 `foldr`）从末尾开始合并，与列表的结构相符，并且在惰性语言中可以提前停止或者作用于无限的列表。

## 结构

```mermaid
flowchart TB
    subgraph Data[Category tree]
        K[Kitchen] --> C[Cookware]
        K --> A[Small Appliances]
        C --> P[Pans]
        C --> T[Pots]
    end
    Data --> F["foldCategory(tree, algebra)"]
    Alg1["algebra: stock value"] --> F
    Alg2["algebra: max depth"] --> F
    Alg3["algebra: render menu"] --> F
    F --> R["one result per algebra"]
```

折叠首先访问叶子，用代数计算它们的结果，然后把这些结果向上交给每一个父级，父级把它们与自己的数据合并起来，直到根产生最终的答案。折叠从不改变；你替换代数来提出一个不同的问题。

## 示例

从一个扁平的账目开始。一次左折叠在单遍之内计算出好几个汇总，在步骤函数之外没有任何可变状态：

```typescript
type LedgerEntry =
  | { kind: "deposit"; amountCents: number; at: string }
  | { kind: "withdrawal"; amountCents: number; at: string }
  | { kind: "fee"; amountCents: number; reason: string; at: string };

interface AccountSummary {
  balanceCents: number;
  feesCents: number;
  overdrafts: number;
}

const emptySummary: AccountSummary = { balanceCents: 0, feesCents: 0, overdrafts: 0 };

function applyEntry(acc: AccountSummary, entry: LedgerEntry): AccountSummary {
  switch (entry.kind) {
    case "deposit":
      return { ...acc, balanceCents: acc.balanceCents + entry.amountCents };
    case "withdrawal": {
      const balanceCents = acc.balanceCents - entry.amountCents;
      const wentNegative = acc.balanceCents >= 0 && balanceCents < 0;
      return { ...acc, balanceCents, overdrafts: acc.overdrafts + (wentNegative ? 1 : 0) };
    }
    case "fee":
      return { ...acc, balanceCents: acc.balanceCents - entry.amountCents, feesCents: acc.feesCents + entry.amountCents };
  }
}

const ledger: LedgerEntry[] = [
  { kind: "deposit", amountCents: 50_000, at: "2026-03-01" },
  { kind: "withdrawal", amountCents: 62_000, at: "2026-03-04" },
  { kind: "fee", amountCents: 3_500, reason: "overdraft", at: "2026-03-04" },
  { kind: "deposit", amountCents: 20_000, at: "2026-03-10" },
];

const summary = ledger.reduce(applyEntry, emptySummary);
// { balanceCents: 4500, feesCents: 3500, overdrafts: 1 }
```

因为 `applyEntry` 是一个纯粹的步骤函数，它还兼任了[事件溯源](../事件溯源/)的事件处理器：一个聚合的当前状态就是在它的事件之上的一次折叠。

现在是树。`foldCategory` 只编写一次。它首先计算子级的结果，并把它们连同节点一起交给代数：

```typescript
interface Product { sku: string; name: string; unitCostCents: number; onHand: number; reorderLevel: number }

interface Category {
  name: string;
  products: readonly Product[];
  children: readonly Category[];
}

function foldCategory<R>(category: Category, algebra: (node: Category, childResults: R[]) => R): R {
  return algebra(category, category.children.map((child) => foldCategory(child, algebra)));
}

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

// Each question is now just an algebra.
const stockValueCents = (tree: Category) =>
  foldCategory<number>(tree, (node, kids) =>
    sum(node.products.map((p) => p.unitCostCents * p.onHand)) + sum(kids));

const depth = (tree: Category) =>
  foldCategory<number>(tree, (_node, kids) => 1 + Math.max(0, ...kids));

const emptyCategories = (tree: Category) =>
  foldCategory<{ hasProducts: boolean; empty: string[] }>(tree, (node, kids) => {
    const hasProducts = node.products.length > 0 || kids.some((k) => k.hasProducts);
    const empty = kids.flatMap((k) => k.empty);
    return { hasProducts, empty: hasProducts ? empty : [...empty, node.name] };
  }).empty;

const renderMenu = (tree: Category) =>
  foldCategory<string>(tree, (node, kids) =>
    kids.length === 0 ? `<li>${node.name}</li>` : `<li>${node.name}<ul>${kids.join("")}</ul></li>`);

const kitchen: Category = {
  name: "Kitchen",
  products: [],
  children: [
    {
      name: "Cookware",
      products: [{ sku: "PAN-28", name: "Skillet 28 cm", unitCostCents: 2_400, onHand: 40, reorderLevel: 10 }],
      children: [
        { name: "Pans", products: [], children: [] },
        { name: "Pots", products: [{ sku: "POT-5L", name: "Stockpot 5 L", unitCostCents: 3_100, onHand: 4, reorderLevel: 8 }], children: [] },
      ],
    },
    { name: "Small Appliances", products: [], children: [] },
  ],
};

console.log(stockValueCents(kitchen)); // 108400
console.log(depth(kitchen));           // 3
console.log(emptyCategories(kitchen)); // ["Pans", "Small Appliances"]
console.log(renderMenu(kitchen));
```

现在，添加问题中的那个“精选子类目”数组只是对 `foldCategory` 的一行改动，而每一个代数都会自动地采纳它。

## 何时使用

- 你在一个列表、树或其他递归结构之上计算汇总（总数、计数、最大值、渲染后的输出）。
- 好几个计算遍历同一个结构，而你希望遍历只被编写和测试一次。
- 你想要纯粹的、可测试的步骤函数，而不是带有可变累加器的循环。
- 你根据一个由事件或命令组成的序列重建状态，就像在事件溯源或一个 Redux 风格的[归约器](../归约器/)中那样。
- 合并操作满足结合律并带有一个单位元，所以折叠可以被拆分到多个线程或机器上。

## 何时不使用

- 一个带有提前 `break` 的简单 `for...of` 循环更清晰。`reduce` 总是会访问每一个元素；如果你需要在第一个匹配处停止，就使用 `find`、`some` 或一个循环。
- 步骤函数会是一个更新许多无关字段的庞大代码块。好几个有名字的操作（`filter`、`map`、`sum`）或者一个普通的循环，读起来常常比一个密集的 `reduce` 更好。
- 你通过在每一步展开累加器（`[...acc, x]`）来构建一个大的数组或对象。那是二次方的；使用 `map`、`flatMap`，或者在一个从外部看保持纯粹的函数之内使用一个可变的局部累加器。
- 结构非常深，而你的语言缺少尾调用消除。一次天真的递归树折叠可能会让栈溢出；使用一个显式的栈或者一个[蹦床](../蹦床/)。
- 遍历确实需要根据到目前为止的结果改变它的顺序或者跳过子树。一次手工编写的遍历或者一个 zipper，可能比一个扭曲的代数更诚实。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 遍历对每一个结构只编写和测试一次 | 密集的 `reduce` 调用可能比等价的循环更难阅读 |
| 每一个计算都是一个小的、纯粹的、可重用的代数 | 在一个严格的折叠中，没有额外的机制就无法提前退出 |
| 对结构的变更只在一个地方进行 | 天真的递归折叠在深层的数据上可能会让栈溢出 |
| 支持等式推理和证明（泛性质） | 在不同的语言中，左折叠与右折叠在性能和惰性上有所不同 |
| 满足结合律的代数可以自然地并行化 | 在一遍之内合并好几个结果需要一个元组或记录累加器 |

核心矛盾在于抽象与直接性之间。一个折叠为一种递归模式命名，所以了解它的读者一眼就能看出意图，而结构的遍历逻辑存在于一个地方。不了解它的读者看到的是一个不透明的 `reduce`，带着一个双参数的回调，以及位于一长行末尾的一个初始值。在步骤函数小巧并且有名字的地方使用折叠，给代数一个类型注解，并且当标准库已经有了一个特化的折叠（`sum`、`some`、`groupBy`）时优先使用它。

## 实现要点

- **总是传入一个初始值。** 在 JavaScript 中，没有初始值的 `[].reduce(fn)` 会抛出一个 `TypeError`，而在类型混合的情况下，它会悄无声息地把第一个元素用作累加器。
- **为步骤函数命名。** `ledger.reduce(applyEntry, emptySummary)` 读起来就像一个句子。超过一两行的内联箭头函数会隐藏意图。
- **左还是右。** 在诸如 JavaScript 之类的严格语言中，优先使用左折叠。在 Haskell 中，`foldl` 会累积未被求值的 thunk；对严格的累加使用 `foldl'`，对惰性的、可以短路的工作使用 `foldr`，正如 HaskellWiki 关于这个主题的页面所解释的那样。
- **并行折叠需要一个[幺半群](../幺半群/)。** 如果步骤满足结合律并且有一个单位元，你就可以独立地折叠各个块并合并它们，这正是[MapReduce](../mapreduce/)和并行流的工作方式。
- **在需要时让树折叠变得栈安全。** 对于有数万层的树，用一个显式的栈重写折叠，或者使用一个蹦床。
- **单独测试代数。** 因为每一个代数都是一个关于一个节点及其子级结果的函数，你可以在手工构建的输入上测试它，而无需构建一整棵树。

## 已知应用

- JavaScript 的 `Array.prototype.reduce` 和 `reduceRight`。
- Haskell 的 `Foldable` 类型类，带有 `foldr`、`foldl'` 和 `foldMap`。
- Java 的 `Stream.reduce`、C# LINQ 的 `Aggregate`、Rust 的 `Iterator::fold`、Scala 的 `foldLeft` 和 `foldRight`，以及 Python 的 `functools.reduce`。
- Redux 的归约器通过在当前状态之上折叠动作来计算下一个应用程序状态。
- 事件溯源的系统通过一个 apply 函数折叠被存储的事件来重建聚合的状态。
- 编译器把许多分析（自由变量、常量折叠、类型检查）实现为在一棵语法树之上的折叠。

## 相关模式

- [归约器](../归约器/)：一个折叠的步骤函数，单独用于一次一个地处理一个动作流；一个折叠把一个归约器应用于一整个集合。
- [幺半群](../幺半群/)：一个带有单位元的、满足结合律的操作，它让一个折叠可以被安全地拆分和并行化。
- [高阶函数](../高阶函数/)：折叠是典型的高阶函数，它把步骤逻辑作为一个参数接受。
- [访问者模式](../访问者模式/)：在一个结构之上定义操作的面向对象方式；一个折叠是一个其方法返回值、而不是修改状态的访问者。
- [代数数据类型](../代数数据类型/)：每一个代数数据类型都有一个用一个函数取代每一个构造器的折叠。
- [MapReduce](../mapreduce/)：一个分布式的折叠，带有一个映射阶段和一个满足结合律的归约阶段。
- [以管道取代循环](../以管道取代循环/)：常常把累加器循环转变为折叠以及相关的集合操作的重构。
- [蹦床](../蹦床/)：防止深层的递归折叠让栈溢出。

## 参考文献与延伸阅读

- Graham Hutton，“A tutorial on the universality and expressiveness of fold”，*Journal of Functional Programming*，9(4)，1999 年。<https://doi.org/10.1017/S0956796899003500>
- Erik Meijer、Maarten Fokkinga 和 Ross Paterson，“Functional Programming with Bananas, Lenses, Envelopes and Barbed Wire”，*Functional Programming Languages and Computer Architecture*（FPCA），Springer，1991 年。让下态射在编程中流行起来的论文。
- Richard Bird，*Introduction to Functional Programming using Haskell*，第 2 版，Prentice Hall，1998 年。
- Wikipedia，“Fold (higher-order function)”。<https://en.wikipedia.org/wiki/Fold_(higher-order_function)>
- Wikipedia，“Catamorphism”。<https://en.wikipedia.org/wiki/Catamorphism>
- MDN Web Docs，“Array.prototype.reduce()”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce>
- HaskellWiki，“Foldr Foldl Foldl'”。<https://wiki.haskell.org/Foldr_Foldl_Foldl%27>
- Python 文档，“functools.reduce”。<https://docs.python.org/3/library/functools.html#functools.reduce>
