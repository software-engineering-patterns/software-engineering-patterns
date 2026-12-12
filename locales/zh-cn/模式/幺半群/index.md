---
title: 幺半群
slug: 幺半群
category: functional
kind: pattern
summary: 一个带有一种合并两个值的、满足结合律的方式以及一个不改变任何东西的空值的类型，它让你可以以任何分组方式、并行地、增量地或者跨机器地合并任意数量的值，并总是得到同样的答案。
aliases:
  - 可合并
  - Combinable
tags:
  - functional-programming
  - algebra
  - aggregation
  - parallelism
related:
  - 折叠
  - 归约器
  - mapreduce
  - 无冲突复制数据类型
  - 应用函子
  - 单子
  - 组合模式
  - 函子
---
# 幺半群

## 概要

一个幺半群是一个类型，连同一个合并操作和一个空值。合并必须是[满足结合律的](https://en.wikipedia.org/wiki/Associative_property)：`(a + b) + c` 等于 `a + (b + c)`。空值必须是一个[单位元](https://en.wikipedia.org/wiki/Identity_element)：把它与任何东西合并都会让那个东西保持不变。加法下的数字、连接下的字符串以及追加下的列表都是幺半群，任何其字段都是幺半群的记录也是如此。这两条小小的规则足以让你把工作拆分为若干块，在任何地方汇总每一块，然后满怀信心地在之后合并这些汇总。

## 别名

可合并（Combinable）。Haskell 把这两个操作称为 `mempty` 和 `<>`（以前是 `mappend`）；Cats 和 fp-ts 把它们称为 `empty` 以及 `combine` 或 `concat`。一个没有空值的幺半群是一个[半群](https://en.wikipedia.org/wiki/Semigroup)。

## 意图

以一个小的、可重用的对象的形式，一次性地描述一个类型的值如何合并，使聚合代码可以是泛型的、并行的、增量的，并且无论输入如何分组或拆分都是正确的。

## 问题

一家拥有 400 家门店的零售公司想要一个销售仪表板：按门店、按地区、按天以及按月统计的订单数量、收入、最大的单笔订单以及第一笔和最后一笔销售的时间。第一个实现加载所选范围内的每一个订单，并对它们进行循环：

```typescript
let count = 0, revenue = 0, largest = 0, first = Infinity, last = -Infinity;
for (const o of orders) {
  count++;
  revenue += o.totalCents;
  largest = Math.max(largest, o.totalCents);
  first = Math.min(first, o.placedAt);
  last = Math.max(last, o.placedAt);
}
```

对于一家门店的一天来说这没有问题。对于所有门店的一个月，这意味着在每一次页面加载时都要扫描数千万行。显而易见的修复方法是为每家门店预先计算每日汇总，并合并它们。但随后团队编写了第二个、略有不同的循环来合并汇总，又编写了第三个在一个工作者池中合并地区汇总的循环。其中一个把 `largest` 初始化为 `undefined` 而不是零。另一个按门店计算“平均订单金额”，然后对这些平均值求平均，只要门店的订单数量不同，这就会给出错误的答案。每一条合并路径都是它自己的一小段算术，带着它自己的缺陷。

## 背景与制约因素

- **数据太大，无法一遍处理完。** 你需要按时间、分片或分区拆分它，并汇总各个部分。
- **部分结果必须正确地合并。** 每日汇总必须加起来等于月度数字；分片汇总必须加起来等于全局汇总。
- **分组不在你的控制之下。** 并行的工作者、流式窗口和重试会以任意的分组方式合并各个部分。
- **空的输入是会发生的。** 一家今天没有销售的门店，必须产生一个不会扰乱总数的汇总。
- **有些统计量无法合并。** 平均值、中位数和不同值的计数无法仅凭它们的最终值来合并。
- **合并逻辑应当只存在一次。** 每一条聚合路径都应当使用同一个定义。

## 解决方案

定义一个带有两个成员的 `Monoid<A>`：`empty: A` 和 `concat(x: A, y: A): A`。然后坚持这两条定律：

1. **结合律。** `concat(concat(x, y), z)` 等于 `concat(x, concat(y, z))`。
2. **单位元。** `concat(empty, x)` 和 `concat(x, empty)` 都等于 `x`。

结合律换来的是并行：你可以在任何地方拆分一个列表，独立地合并每一个部分，然后合并结果，而答案与一次从左到右的单遍处理相同。单位元换来的是对空分区的安全处理，并给了每一个[折叠](../折叠/)一个起始值。

用更小的幺半群构建更大的幺半群。一个其字段各自都是幺半群的记录，本身就是一个幺半群，逐个字段地进行合并。这是关键的一步：设计汇总类型，使每一个字段都是可合并的，而整个汇总就免费地变得可合并了。

当一个统计量无法直接合并时，存储某种可以合并的东西。一个平均值不是幺半群，但（总和，计数）这一对是，而平均值在最后才计算。作为整数的不同值计数不是幺半群，但并集下的集合是，诸如 HyperLogLog 之类的概率草图也是。

参与者有：

- **载体类型** `A`：被合并的汇总。
- **`empty`**：关于“什么也没有”的中性汇总。
- **`concat`**：满足结合律的合并。
- **一个提升函数**，它把一条输入记录转变为一个关于一条记录的汇总。
- **一个折叠**（`concatAll`），它合并任意数量的汇总。

交换律（`concat(x, y)` 等于 `concat(y, x)`）是一个单独的、可选的性质。求和与求最大值具有这个性质；字符串连接则没有。有些分布式系统需要它，因为它们无法控制到达的顺序。

## 结构

```mermaid
flowchart TB
    O1["orders, store 17, day 1"] --> L1["summarize"]
    O2["orders, store 17, day 2"] --> L2["summarize"]
    O3["orders, store 42, day 1"] --> L3["summarize"]
    O4["orders, store 42, day 2"] --> L4["summarize"]
    L1 --> C1{"concat"}
    L2 --> C1
    L3 --> C2{"concat"}
    L4 --> C2
    C1 --> C3{"concat"}
    C2 --> C3
    C3 --> M["monthly summary, all stores"]
```

每一个叶子都使用提升函数和 `concatAll` 把原始订单转变为一个汇总。然后汇总在一棵树中被两两合并。因为 `concat` 满足结合律，树的形状无关紧要：你可以先按门店合并、先按天合并，或者按工作者完成的任何顺序合并，而你会得到同样的月度数字。被存储的每日汇总可以在明天再次被合并，而无需重新读取任何一个订单。

## 示例

一个小小的幺半群工具包：接口、几个基本实例、一个记录组合子以及一个折叠。

```typescript
interface Monoid<A> {
  readonly empty: A;
  concat(x: A, y: A): A;
}

const sum: Monoid<number> = { empty: 0, concat: (x, y) => x + y };
const max: Monoid<number> = { empty: -Infinity, concat: (x, y) => Math.max(x, y) };
const min: Monoid<number> = { empty: Infinity, concat: (x, y) => Math.min(x, y) };

// A record of monoids is a monoid, combined field by field.
function struct<A extends object>(fields: { [K in keyof A]: Monoid<A[K]> }): Monoid<A> {
  const keys = Object.keys(fields) as (keyof A)[];
  const build = (pick: <K extends keyof A>(k: K) => A[K]): A => {
    const out = {} as A;
    for (const k of keys) out[k] = pick(k);
    return out;
  };
  return {
    empty: build((k) => fields[k].empty),
    concat: (x, y) => build((k) => fields[k].concat(x[k], y[k])),
  };
}

const concatAll = <A>(m: Monoid<A>, values: Iterable<A>): A => {
  let acc = m.empty;
  for (const v of values) acc = m.concat(acc, v);
  return acc;
};
```

销售汇总被设计成每一个字段都可以合并。注意它存储的是收入和订单数量，而不是平均订单金额：

```typescript
interface Order {
  storeId: string;
  totalCents: number;
  placedAt: number; // epoch milliseconds
}

interface SalesSummary {
  orders: number;
  revenueCents: number;
  largestOrderCents: number;
  firstSaleAt: number;
  lastSaleAt: number;
}

const SalesSummary: Monoid<SalesSummary> = struct<SalesSummary>({
  orders: sum,
  revenueCents: sum,
  largestOrderCents: max,
  firstSaleAt: min,
  lastSaleAt: max,
});

const summarize = (order: Order): SalesSummary => ({
  orders: 1,
  revenueCents: order.totalCents,
  largestOrderCents: order.totalCents,
  firstSaleAt: order.placedAt,
  lastSaleAt: order.placedAt,
});

const averageOrderCents = (s: SalesSummary): number | undefined =>
  s.orders === 0 ? undefined : Math.round(s.revenueCents / s.orders);
```

一个夜间作业为每家门店每天写入一个汇总。仪表板合并的是存储的汇总，而从不是原始订单，而答案与一次完整的扫描完全相同：

```typescript
const ordersByStoreDay: Order[][] = [
  [{ storeId: "17", totalCents: 4_500, placedAt: Date.parse("2026-05-01T09:12:00Z") },
   { storeId: "17", totalCents: 12_000, placedAt: Date.parse("2026-05-01T17:40:00Z") }],
  [{ storeId: "42", totalCents: 800, placedAt: Date.parse("2026-05-01T08:03:00Z") }],
  [], // store 99 was closed: its summary is SalesSummary.empty
];

const daily = ordersByStoreDay.map((orders) => concatAll(SalesSummary, orders.map(summarize)));
const month = concatAll(SalesSummary, daily);

console.log(month.orders, month.revenueCents, month.largestOrderCents, averageOrderCents(month));
// 3 17300 12000 5767

// Associativity in action: any grouping gives the same answer.
const [a, b, c] = daily;
console.log(
  JSON.stringify(SalesSummary.concat(SalesSummary.concat(a, b), c)) ===
    JSON.stringify(SalesSummary.concat(a, SalesSummary.concat(b, c))),
); // true
```

同一个 `concatAll` 也可以合并来自一个工作者池、来自一个流式窗口或者来自一个昨日汇总的缓存的汇总。“合并”只有一个定义，而它只被测试一次。

## 何时使用

- 你通过把大型数据集拆分为分区、分片、时间桶或批次并合并部分结果来聚合它们。
- 你维护着汇总（每小时、每天、每月），并希望较高的层级根据较低的层级、而不是根据原始数据计算出来。
- 你想要安全地并行化一次归约，或者用会合并的窗口对它进行流式处理。
- 你合并配置层、权限集、功能开关或校验错误，并希望有一个关于两个层如何合并的、单一的、可测试的定义。
- 你需要一个[折叠](../折叠/)或一个[归约器](../归约器/)的起始值，并希望在没有特殊情况的情况下处理空的输入。

## 何时不使用

- 操作不满足结合律。减法、对最终的平均值求平均以及没有可靠决胜规则的“最后写入者胜出”，都会打破这些定律，并给出依赖于分组方式的答案。
- 没有合理的空值。使用一个半群（只有合并），并显式地处理空的情况，通常借助一个[选项类型](../选项类型/)。
- 数据可以轻松地放进内存，并且恰好只在一个地方被聚合。一个普通的循环更清晰。
- 统计量是精确的、整体性的，例如在所有数据上的一个精确的中位数或精确的百分位数，而没有任何可合并的汇总对业务来说是足够精确的。你需要原始数据，或者一个业务方已经接受的近似草图。
- 合并必须遵守跨越多个值的业务不变量（例如，不能变为负数的库存）。一次幺半群合并没有办法拒绝一个合并。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在任何分组方式下都得到正确的结果，所以并行和增量的聚合是安全的 | 迫使你重新设计汇总（存储总和与计数，而不是平均值） |
| 一个关于“合并”的小定义，可以在批处理、流和缓存之间重用 | 定律不会被编译器检查；一个不满足结合律的 `concat` 会悄无声息地失败 |
| 由幺半群组成的记录是幺半群，所以复杂的汇总可以由简单的部分组合而成 | 诸如 `Infinity` 之类的单位元值在显示或序列化时需要小心 |
| 空的分区由 `empty` 处理，没有特殊情况 | 一些有用的统计量只有近似的幺半群形式 |
| 使汇总可以避免重新扫描原始数据 | 对于那些把它看作“只是把东西加起来”的人来说，这套词汇很抽象 |

核心矛盾在于最终数字的便利性与中间数字的可合并性之间。人们想要看到的数字（平均值、比率、百分位数）通常不是幺半群。为了得到它们而必须存储的数字（总和、计数、草图）不那么友好，但可以完美地合并。存储可合并的形式，在边缘处推导出友好的形式，你就能两者兼得。

## 实现要点

- **测试定律。** 生成随机的值，并用一个基于属性的测试工具检查结合律和单位元。浮点数加法只是近似地满足结合律，所以对金钱使用整数（美分，而不是美元）。
- **注意单位元值。** `-Infinity` 和 `Infinity` 是 `max` 和 `min` 的正确单位元，但 `JSON.stringify` 会把它们变成 `null`。要么在序列化边界处映射它们，要么把这个字段包装在一个其空值为“无”的可选类型中。
- **一个类型可以有好几个幺半群。** 数字可以在求和、求积、最小值和最大值下合并。显式地传递幺半群，而不是把一个幺半群附加到类型上。
- **映射到一个幺半群的函数构成一个幺半群。** 逐点地合并两个 `(order) => Discount` 函数会得到一个新的函数，这是合并策略或规则的一种巧妙方式。
- **满足交换律和幂等性的幺半群会收敛。** 如果 `concat` 还满足交换律和幂等性（例如集合并集或最大值），重复和重新排序都不会改变结果。这是基于状态的[无冲突复制数据类型](../无冲突复制数据类型/)的基础。
- **错误和日志也是幺半群。** [应用函子](../应用函子/)中的错误累积以及 writer [单子](../单子/)中的日志合并都依赖于一个幺半群。

## 已知应用

- Twitter 的 Scala 库 Algebird 为求和、Top-K 列表、HyperLogLog、Count-Min 草图和布隆过滤器提供了幺半群，并驱动着 Summingbird 框架，该框架在批处理和流式系统上运行同样的聚合。
- Hadoop MapReduce 的合并器以及 Apache Spark 的 `reduce` 和 `aggregate` 要求合并函数满足结合律（对于某些操作还要满足交换律），使结果不依赖于分区方式。
- Haskell 的 `base` 中的 `Semigroup` 和 `Monoid` 类型类，在整个生态系统中被广泛使用。
- Scala 中 Cats 的 `Monoid` 以及 TypeScript 中 fp-ts 的 `Monoid`。
- Java 的 `Stream.reduce(identity, accumulator)` 在文档中说明累加器必须满足结合律，而单位元必须是一个单位元，这就是换了一个名字的幺半群定律。

## 相关模式

- [折叠](../折叠/)：消费一个幺半群的遍历；幺半群提供起始值和合并步骤。
- [归约器](../归约器/)：一个步骤函数 `(state, input) => state`；当状态和输入共享一个类型并且步骤满足结合律时，它就是一个幺半群。
- [MapReduce](../mapreduce/)：映射阶段把记录提升为汇总；归约阶段用一个幺半群合并它们。
- [无冲突复制数据类型](../无冲突复制数据类型/)：副本之所以会收敛，是因为合并满足结合律、交换律和幂等性。
- [应用函子](../应用函子/)：累积式的校验用一个幺半群合并错误。
- [单子](../单子/)：writer 单子用一个幺半群合并日志。
- [组合模式](../组合模式/)：一种把一个组当作一个个体来对待的面向对象方式；幺半群给了值同样的“整体就像部分”的性质。

## 参考文献与延伸阅读

- Brent Yorgey，“The Typeclassopedia”，*The Monad.Reader*，第 13 期，2009 年。包括 Semigroup 和 Monoid 类及其定律。<https://wiki.haskell.org/Typeclassopedia>
- Brent A. Yorgey，“Monoids: Theme and Variations (Functional Pearl)”，*Proceedings of the 2012 Haskell Symposium*，ACM，2012 年。
- Jimmy Lin，“Monoidify! Monoids as a Design Principle for Efficient MapReduce Algorithms”，arXiv，2013 年。
- Oscar Boykin、Sam Ritchie、Ian O'Connell 和 Jimmy Lin，“Summingbird: A Framework for Integrating Batch and Online MapReduce Computations”，*Proceedings of the VLDB Endowment*，7(13)，2014 年。
- Marc Shapiro、Nuno Preguiça、Carlos Baquero 和 Marek Zawirski，“Conflict-free Replicated Data Types”，*Stabilization, Safety, and Security of Distributed Systems*（SSS 2011），Lecture Notes in Computer Science 6976，Springer，2011 年。
- Haskell `base` 库文档，“Data.Monoid”。<https://hackage.haskell.org/package/base/docs/Data-Monoid.html>
- Typelevel Cats 文档，“Monoid”。<https://typelevel.org/cats/typeclasses/monoid.html>
- Twitter，Algebird。<https://github.com/twitter/algebird>
- Wikipedia，“Monoid”。<https://en.wikipedia.org/wiki/Monoid>
