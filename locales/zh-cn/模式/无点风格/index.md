---
title: 无点风格
slug: 无点风格
category: functional
kind: pattern
summary: 通过组合其他函数来定义函数，而不命名它们所操作的参数，使一个数据转换读起来就像一个步骤序列。
aliases:
  - 隐式编程
  - 无意义风格
  - Tacit Programming
  - Pointless Style
tags:
  - composition
  - higher-order-functions
  - readability
  - pipelines
related:
  - 函数组合
  - 柯里化
  - 偏应用
  - 高阶函数
  - 管道与过滤器
  - 以管道取代循环
  - 纯函数
  - 流式接口
---
# 无点风格

## 概要

无点风格把一个函数定义为其他函数的一个组合，而不是描述一个有名字的参数会发生什么。有点（pointful）的代码说的是 `orders => sumTotals(filterPaid(orders))`，而无点的代码说的是 `flow(filterPaid, sumTotals)`。有节制地使用时，它会把数据处理变成一个由有名字的步骤组成的可读列表。推得太远时，它会产生没有人能读懂的谜题，包括一个月之后的作者本人。

## 别名

[隐式编程](https://en.wikipedia.org/wiki/Tacit_programming)（tacit programming），这是 APL 和 J 社区所使用的名字。“无意义风格”（pointless style）是一个亲切的玩笑。“点”（point）指的是参数，这个术语借用自拓扑学，在那里函数把一个空间的点映射到另一个空间。

## 意图

把一个计算表达为一条由有良好名字的转换组成的管道，使读者看到的是对数据做了什么，而不是数据如何穿过变量，并且使各个部分保持小巧并可重用。

## 问题

一家订阅企业为它的财务仪表板按客户等级计算月度收入。第一个版本是一个循环：

```typescript
function revenueByTier(orders: Order[]) {
  const result: Record<string, number> = {};
  for (const order of orders) {
    if (order.status !== "paid") continue;
    if (order.currency !== "USD") continue;
    const tier = order.customer.tier;
    let total = 0;
    for (const line of order.lines) total += line.unitPriceCents * line.quantity;
    total -= order.discountCents;
    result[tier] = (result[tier] ?? 0) + total;
  }
  return result;
}
```

它是有效的。但财务团队现在希望减去退款，支持团队希望在它的流失报表中使用同样的“已支付、以美元计价”过滤器，而增长团队希望按获客渠道而不是按等级统计总额。每一个请求都意味着复制这个循环并编辑它的中间部分。“一个订单的净总额是商品行减去折扣”这条规则存在于四个略有不同的副本之中。过滤规则被埋没在 `continue` 语句之中。没有任何东西可以被重用，因为每一个步骤都被焊死在它周围的循环变量上。

用 `filter`、`map` 和 `reduce` 重写这个循环会有所帮助，这就是[以管道取代循环](../以管道取代循环/)重构。无点风格更进一步：一旦每一个步骤都是一个有名字的函数，管道本身就可以在根本不提及 `orders` 的情况下被定义出来，而管道成为了一个可重用的值。

## 背景与制约因素

- **转换会被重用。** “只要已支付的订单”和“一个订单的净总额”出现在许多报表中。
- **名字承载着含义。** 一个有良好名字的步骤（`isSettled`、`netTotalCents`）比一个内联表达式更能解释它自己。
- **中间变量会增加噪音。** 像 `filtered`、`grouped`、`tmp2` 这样的名字描述的是管道工作，而不是领域。
- **参数顺序和元数很重要。** 组合需要单参数的函数，所以多参数的辅助函数必须被[柯里化](https://en.wikipedia.org/wiki/Currying)或偏应用，而数据必须放在最后。
- **读者各不相同。** 并不是团队中的每一个人都能流利地阅读组合子，而代码被阅读的次数远多于被编写的次数。
- **工具是有局限的。** TypeScript 对泛型组合的类型推断很好，但并不完美，而调试器更喜欢有名字的变量，而不是匿名的管道。

## 解决方案

构建小的、单一用途的、接受一个参数并返回一个结果的函数。让需要配置的辅助函数返回这样的函数：`filter(isPaid)` 返回一个等待着一个数组的函数。然后通过组合这些函数来定义更大的行为，通常使用一个从左到右的 `flow`（也被称为 `pipe` 或 `>>`），使代码以它运行的顺序被阅读。最终的定义根本不提及它的参数。

参与者有：

- **领域函数**：小的、有名字的、普通的（有点的）函数，例如 `isPaid(order)` 或 `netTotalCents(order)`。无点风格组合这些函数；它并不要求以无点的方式编写它们。
- **组合子**：诸如 `filter`、`map`、`groupBy` 和 `sumBy` 之类的、配置在前而数据在后的泛型柯里化辅助函数。
- **组合运算符**：`flow` 或 `pipe`，它把单参数的函数串联成一个函数，这就是[函数组合](../函数组合/)的本质。
- **管道**：组合起来的、没有参数的定义，你为它命名、导出、测试并重用它。

经验法则是：在管道的层次上采用无点风格，而在步骤之内，只要一个有名字的参数能让步骤更清晰，就采用有点风格。

## 结构

```mermaid
flowchart LR
    In["Order[]"] --> F1["filter(isSettledUsd)"]
    F1 --> F2["groupBy(tierOf)"]
    F2 --> F3["mapValues(sumBy(netTotalCents))"]
    F3 --> Out["totals per tier, in cents"]
    subgraph revenueByTier ["revenueByTier = flow(...)"]
        F1
        F2
        F3
    end
```

管道是一个由三个阶段组成的单一函数值。数据从左边进入，并流经每一个阶段。`revenueByTier` 的定义命名了各个阶段以及它们的顺序，但从不命名数据。把 `groupBy(tierOf)` 换成 `groupBy(channelOf)` 就会得到增长团队的报表，而无需触及任何其他东西。

## 示例

一个最小的、带类型的 `flow` 以及少数几个柯里化的、数据在后的组合子。在真实的项目中，你会从诸如 fp-ts、Effect、Remeda 或 Ramda 之类的库中导入它们。

```typescript
type Fn<A, B> = (a: A) => B;

export function flow<A, B>(ab: Fn<A, B>): Fn<A, B>;
export function flow<A, B, C>(ab: Fn<A, B>, bc: Fn<B, C>): Fn<A, C>;
export function flow<A, B, C, D>(ab: Fn<A, B>, bc: Fn<B, C>, cd: Fn<C, D>): Fn<A, D>;
export function flow<A, B, C, D, E>(ab: Fn<A, B>, bc: Fn<B, C>, cd: Fn<C, D>, de: Fn<D, E>): Fn<A, E>;
export function flow(...fns: Array<Fn<unknown, unknown>>): Fn<unknown, unknown> {
  return (input) => fns.reduce((value, fn) => fn(value), input);
}

export const filter = <T>(predicate: (t: T) => boolean) => (xs: readonly T[]): T[] => xs.filter(predicate);
export const map = <A, B>(f: (a: A) => B) => (xs: readonly A[]): B[] => xs.map(f);
export const sumBy = <T>(f: (t: T) => number) => (xs: readonly T[]): number => xs.reduce((sum, x) => sum + f(x), 0);

export const groupBy = <T, K extends string>(key: (t: T) => K) => (xs: readonly T[]): Partial<Record<K, T[]>> => {
  const groups: Partial<Record<K, T[]>> = {};
  for (const x of xs) (groups[key(x)] ??= []).push(x);
  return groups;
};

export const mapValues = <A, B>(f: (a: A) => B) => <K extends string>(record: Partial<Record<K, A>>): Partial<Record<K, B>> => {
  const out: Partial<Record<K, B>> = {};
  for (const k of Object.keys(record) as K[]) out[k] = f(record[k] as A);
  return out;
};

export const both = <T>(p: (t: T) => boolean, q: (t: T) => boolean) => (t: T): boolean => p(t) && q(t);
```

领域函数是普通的、有点的，并且以业务来命名：

```typescript
type Tier = "free" | "pro" | "enterprise";
type Channel = "organic" | "paid-search" | "partner";

interface OrderLine { sku: string; quantity: number; unitPriceCents: number }
interface Order {
  id: string;
  status: "draft" | "paid" | "refunded";
  currency: "USD" | "EUR";
  discountCents: number;
  customer: { id: string; tier: Tier; channel: Channel };
  lines: readonly OrderLine[];
}

const isPaid = (order: Order) => order.status === "paid";
const isUsd = (order: Order) => order.currency === "USD";
const tierOf = (order: Order) => order.customer.tier;
const channelOf = (order: Order) => order.customer.channel;
const lineTotalCents = (line: OrderLine) => line.unitPriceCents * line.quantity;
const netTotalCents = (order: Order) => sumBy(lineTotalCents)(order.lines) - order.discountCents;
```

报表现在是无点的管道。每一个都是一行意图，而共享的步骤只被定义一次：

```typescript
const settledUsd = filter(both(isPaid, isUsd));

export const revenueByTier = flow(settledUsd, groupBy(tierOf), mapValues(sumBy(netTotalCents)));
export const revenueByChannel = flow(settledUsd, groupBy(channelOf), mapValues(sumBy(netTotalCents)));
export const settledOrderIds = flow(settledUsd, map((o: Order) => o.id));

const orders: Order[] = [
  { id: "o-1", status: "paid", currency: "USD", discountCents: 500, customer: { id: "c-1", tier: "pro", channel: "organic" }, lines: [{ sku: "PLAN-PRO", quantity: 1, unitPriceCents: 4_900 }] },
  { id: "o-2", status: "paid", currency: "USD", discountCents: 0, customer: { id: "c-2", tier: "enterprise", channel: "partner" }, lines: [{ sku: "SEAT", quantity: 20, unitPriceCents: 3_000 }] },
  { id: "o-3", status: "refunded", currency: "USD", discountCents: 0, customer: { id: "c-3", tier: "pro", channel: "paid-search" }, lines: [{ sku: "PLAN-PRO", quantity: 1, unitPriceCents: 4_900 }] },
];

console.log(revenueByTier(orders));    // { pro: 4400, enterprise: 60000 }
console.log(revenueByChannel(orders)); // { organic: 4400, partner: 60000 }
console.log(settledOrderIds(orders));  // ["o-1", "o-2"]
```

比较一下无点风格造成伤害的一个地方。这个 JavaScript 经典例子是无点的，并且是错误的：

```typescript
const quantities = ["10", "10", "10"].map(parseInt);
// [10, NaN, 2]: map passes (value, index), and parseInt reads index as the radix
const fixed = ["10", "10", "10"].map((s) => Number.parseInt(s, 10)); // [10, 10, 10]
```

回调接收到的参数比它的作者所想象的要多。当一个函数的元数或者额外参数的含义并不明显时，就把那个点命名出来。

## 何时使用

- 你通过好几个步骤转换集合或流，而这些步骤在多个功能之间被重用。
- 你已经有了小的、有良好名字的领域函数，并希望在没有管道变量的情况下把它们组装起来。
- 你定义可重用的管道：校验链、数据清洗步骤、报表构建器、中间件栈、RxJS 运算符链。
- 你的团队对 `pipe`/`flow` 以及柯里化的、数据在后的辅助函数很熟悉，或者你使用了一个提供它们的库。
- 产生的定义读起来就像一个由领域动词组成的句子。

## 何时不使用

- 去掉参数需要诸如 `flip`、`converge` 之类的组合子，或者由组合构成的嵌套组合。如果你需要费力思考才能看出数据去了哪里，你的读者也会如此。
- 函数在好几个地方使用它的参数（`order => order.total > limitFor(order.customer)`）。命名 `order` 比任何组合子技巧都更清晰。
- 你传入了一个其额外参数不受你控制的库函数或内置函数，比如 `map(parseInt)`，或者依赖于 `this` 的方法（`items.forEach(cart.add)` 会丢失它的接收者）。
- 类型推断失效了，而你必须为每一个阶段添加注解。一个带有一个参数类型的有点箭头函数更容易维护。
- 你需要逐步地进行调试。带有中间变量的有点代码更容易检查；你可以在找到缺陷之后再转换回去。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 管道读起来就是一个由有名字的领域步骤组成的列表 | 极端的无点代码会变得晦涩难懂，并且无法审查 |
| 鼓励小的、可重用的、可测试的函数 | 需要柯里化的、数据在后的辅助函数，以及对它们的熟悉 |
| 消除了不承载任何含义的管道变量 | 隐藏的额外参数（`parseInt`、`this`）会导致微妙的缺陷 |
| 管道是可以被命名、导出和组合的值 | 栈跟踪和调试器显示的是匿名的组合函数 |
| 等式推理：通过用相等的东西替换相等的东西来进行重构 | 穿过组合的泛型类型推断可能会失败，或者产生糟糕的错误 |

核心矛盾在于简洁与清晰之间。去掉名字就去掉了噪音，但名字也是文档。无点风格在比数据高一个层次的地方表现最好，把有名字的步骤连接成管道；而在比数据低一个层次的地方表现最差，为了避免提及一个变量而扭曲一个单一的表达式。来自 Haskell 社区的一条常见的经验法则在这里也适用：如果无点的版本并不明显比有点的版本更简单，就保留那些点。

## 实现要点

- **优先使用从左到右的组合。** `flow(a, b, c)` 按执行顺序阅读；数学上的 `compose(c, b, a)` 要倒着阅读，并会让新来者感到困惑。
- **把辅助函数设计为数据在后。** 配置在前，数据在后，使偏应用会产生一个单参数的步骤。参见[偏应用](../偏应用/)和[柯里化](../柯里化/)。
- **让步骤保持纯粹。** 只有当每一个步骤都是一个[纯函数](../纯函数/)时，组合才是可预测的。一个位于管道中间的记录日志或进行修改的步骤很容易被忽略。
- **为 `flow` 使用带类型的重载。** 一个可变参数的、无类型的 `compose` 会失去所有的类型检查。各个库为许多元数提供了重载，就像示例为最多四个所做的那样。
- **包装元数未知的函数。** 当把内置函数或第三方函数作为回调传递时，把它们包装在一个单参数的箭头函数中，使额外的参数无法泄漏进去。
- **用一个 tap 进行调试。** 一个记录并返回它的输入的 `tap(fn)` 步骤，让你可以在不重写管道的情况下检查它。
- **工具既有帮助也有伤害。** Haskell 的 `pointfree` 工具会机械地转换表达式；它的输出是一个有用的奇物，但对于可读的代码来说是一个糟糕的指南。

## 已知应用

- Haskell 代码无处不在地使用 `.` 组合运算符，而 HaskellWiki 记录了无点约定以及 `pointfree` 工具。
- Unix shell 管道（`grep error app.log | sort | uniq -c`）是无点的：每一条命令都转换一个它从不命名的流。
- APL 和 J 支持隐式定义，被称为 train，其中函数在不引用参数的情况下被组合在一起。
- 诸如 Forth 和 Factor 之类的连接式语言天然就是无点的，因为单词在一个栈上消费和产生值。
- JavaScript 库 Ramda、lodash/fp、fp-ts（`flow`、`pipe`）以及带有运算符函数的 RxJS 的 `pipe`，都是为这种风格而构建的。
- F# 提供了 `>>` 组合运算符和 `|>` 管道运算符。

## 相关模式

- [函数组合](../函数组合/)：机制；无点风格是纯粹通过组合来定义函数的习惯。
- [柯里化](../柯里化/)：把多参数的函数变成由单参数函数组成的链条，这是组合所需要的。
- [偏应用](../偏应用/)：固定配置参数，以产生一条管道所使用的单参数步骤。
- [高阶函数](../高阶函数/)：像 `filter` 和 `flow` 这样的组合子是高阶函数。
- [管道与过滤器](../管道与过滤器/)：作为一种跨越进程和服务的架构风格的同一个思想。
- [以管道取代循环](../以管道取代循环/)：通常最先进行的重构；然后无点风格为管道命名并重用它。
- [纯函数](../纯函数/)：只有在步骤纯粹时，组合才是安全和可预测的。
- [流式接口](../流式接口/)：面向对象的亲戚，串联方法调用而不是组合函数。

## 参考文献与延伸阅读

- Wikipedia，“Tacit programming”。<https://en.wikipedia.org/wiki/Tacit_programming>
- HaskellWiki，“Pointfree”。<https://wiki.haskell.org/Pointfree>
- John Backus，“Can Programming Be Liberated from the von Neumann Style? A Functional Style and Its Algebra of Programs”，*Communications of the ACM*，21(8)，1978 年。提出了在没有变量的情况下通过组合函数进行编程的图灵奖演讲。<https://doi.org/10.1145/359576.359579>
- Richard Bird 和 Oege de Moor，*Algebra of Programming*，Prentice Hall，1997 年。关于程序的、演算式的、主要是无点的推理。
- Brian Lonsdorf，*Professor Frisby's Mostly Adequate Guide to Functional Programming*，第 5 章“Coding by Composing”。<https://mostly-adequate.gitbook.io/mostly-adequate-guide/ch05>
- Michael Fogus，*Functional JavaScript*，O'Reilly Media，2013 年。
- fp-ts 文档，“function.ts”模块（`flow` 和 `pipe`）。<https://gcanti.github.io/fp-ts/modules/function.ts.html>
- Ramda 文档。<https://ramdajs.com/>
- Wikipedia，“Function composition (computer science)”。<https://en.wikipedia.org/wiki/Function_composition_(computer_science)>
