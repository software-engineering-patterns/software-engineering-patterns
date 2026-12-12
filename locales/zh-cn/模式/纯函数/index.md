---
title: 纯函数
slug: 纯函数
category: functional
kind: pattern
summary: 一个其结果只依赖于它的参数、并且不改变它自身之外任何东西的函数，所以同样的输入总是给出同样的输出。
aliases:
  - 无副作用函数
  - 计算
  - Side-effect-free function
  - Calculation
tags:
  - functional-programming
  - referential-transparency
  - testability
  - side-effects
related:
  - 函数式核心-命令式外壳
  - 不可变对象
  - 记忆化
  - 高阶函数
  - 函数组合
  - 归约器
  - 命令查询分离
  - 可变数据
---
# 纯函数

## 概要

一个纯函数只根据它的参数计算它的结果，别无其他，并且在这样做时不会对外部世界产生任何可观察的影响：不写入共享的状态，不进行 I/O，不修改它的输入。用同样的参数调用它两次，你会两次得到同样的答案。这一条保证让这个函数变得易于测试、可以安全地缓存、可以安全地并行运行，并且易于孤立地进行推理。

## 别名

无副作用函数（side-effect-free function）。Eric Normand 的 *Grokking Simplicity* 把纯函数称为“计算”（calculation），与“动作”（action，其结果取决于它在何时运行或运行了多少次的代码）以及普通的“数据”（data）相对。

## 意图

把一个程序中决定应当发生什么的部分与让它发生的部分分离开来，使决定的部分可以在没有数据库、时钟、网络或者特定调用顺序的情况下被理解、测试和重用。

## 问题

设想一个为一家订阅业务的订单定价的函数。它看起来无害：

```typescript
async function priceOrder(order: Order): Promise<number> {
  const customer = await db.customers.find(order.customerId);
  let total = 0;
  for (const line of order.lines) {
    if (new Date().getMonth() === 11) line.unitPriceCents *= 0.9; // December sale
    total += line.unitPriceCents * line.quantity;
  }
  if (customer.loyaltyTier === "gold") total *= 0.95;
  metrics.increment("orders.priced");
  order.totalCents = Math.round(total);
  return order.totalCents;
}
```

业务规则（一个十二月折扣，然后一个忠诚度折扣）大约有八行。其他一切都是纠缠。结果依赖于数据库、依赖于系统时钟，还依赖于调用方留在 `order.lines` 中的任何东西。它修改了订单的商品行价格，所以在十二月调用它两次就会打两次折。它会增加一个度量，所以一次重试会让你的仪表板数字虚高。要测试十二月的规则，你需要一个数据库测试夹具、一种伪造日期的方式以及一个度量桩，而一旦有人重用了这个订单对象，测试仍然会失败。

当一份缺陷报告说“金卡客户在 31 号被多收了钱”时，你无法通过阅读这个函数来回答。你必须重建当时世界的状态。

## 背景与制约因素

- **程序必须产生效果。** 一个什么也不读取、什么也不写入的系统是毫无用处的。目标是安置效果，而不是消除它们。
- **业务规则变化得最频繁。** 定价、资格和调度逻辑是大多数编辑和大多数缺陷落脚的地方，所以那些代码最能从易于测试中受益。
- **隐藏的输入会挫败推理。** 一个读取时钟、全局变量或单例的函数，拥有比它的签名所承认的更多的输入。
- **隐藏的输出会挫败重用。** 一个修改它的参数或写入日志的函数，无法在没有后果的情况下被推测性地调用、调用两次或者并行地调用。
- **并发会放大共享状态的代价。** 不触及任何共享内容的代码不需要锁。
- **复制是有代价的。** 避免修改意味着构建新的值，这要耗费分配，而在热循环中会耗费可度量的时间。

## 解决方案

把决策逻辑编写为满足两条规则的函数：

1. **确定性。** 返回值只依赖于参数。不读取全局变量、可变的模块状态、时钟、随机数生成器、环境变量或 I/O。
2. **没有副作用。** 函数不改变它自己的局部变量之外任何可观察的东西：它不修改它的参数，不写入文件，不发送请求，不记录日志，也不抛出依赖于隐藏状态的异常。

一个同时满足这两条规则的函数是[引用透明的](https://en.wikipedia.org/wiki/Referential_transparency)：你可以用它的结果替换任何一次调用，而不改变程序的含义。正是这个性质让你可以缓存它（[记忆化](../记忆化/)）、重新排列它、在另一个线程上运行它，或者删除一次其结果没有被使用的调用。

参与者有：

- **纯核心函数**：计算，以参数的形式接收它们需要的一切，并返回新的值。
- **作为值的输入**：传入的数据，理想情况下是不可变的（参见[不可变对象](../不可变对象/)），包括那些过去被隐藏起来的东西，例如“现在”或者一个随机种子。
- **不纯的外壳**：薄薄的外层代码，它收集输入（查询、时钟读取、请求），调用纯核心，并执行由此产生的效果。Gary Bernhardt 把这种安排命名为[函数式核心，命令式外壳](../函数式核心-命令式外壳/)。

纯粹性是调用方可以观察到的东西的一个性质。一个函数可以在内部使用一个局部的可变数组或者一个 `for` 循环，而仍然是纯的，只要外部没有任何东西能够分辨出来。

## 结构

```mermaid
flowchart LR
    subgraph Shell["Impure shell"]
        A[Load customer and order] --> B[Read clock]
        E[Save priced order] --> F[Emit metric]
    end
    subgraph Core["Pure core"]
        C["priceOrder(order, customer, now)"]
    end
    B --> C
    A --> C
    C -- "PricedOrder (new value)" --> E
```

外壳首先完成所有的读取，把普通的值交给纯函数，收到一个返回的新值，然后完成所有的写入。指向核心的箭头携带着计算所需要的每一个输入，包括时间。核心之内除了它的返回值之外，没有任何东西指向外部。

## 示例

定价规则变成了一组小的纯函数，它们接受一个 `now` 参数而不是调用 `new Date()`，并返回一个新的已定价订单而不是修改输入。

```typescript
type LoyaltyTier = "none" | "silver" | "gold";

interface OrderLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
}

interface Order {
  readonly id: string;
  readonly customerId: string;
  readonly lines: readonly OrderLine[];
}

interface Customer {
  readonly id: string;
  readonly loyaltyTier: LoyaltyTier;
}

interface PricedLine extends OrderLine {
  readonly discountedUnitCents: number;
  readonly lineTotalCents: number;
}

interface PricedOrder {
  readonly orderId: string;
  readonly lines: readonly PricedLine[];
  readonly subtotalCents: number;
  readonly loyaltyDiscountCents: number;
  readonly totalCents: number;
}

const LOYALTY_RATE: Readonly<Record<LoyaltyTier, number>> = { none: 0, silver: 0.02, gold: 0.05 };

export function seasonalRate(now: Date): number {
  return now.getUTCMonth() === 11 ? 0.1 : 0;
}

export function priceLine(line: OrderLine, seasonal: number): PricedLine {
  const discountedUnitCents = Math.round(line.unitPriceCents * (1 - seasonal));
  return { ...line, discountedUnitCents, lineTotalCents: discountedUnitCents * line.quantity };
}

export function priceOrder(order: Order, customer: Customer, now: Date): PricedOrder {
  const seasonal = seasonalRate(now);
  const lines = order.lines.map((line) => priceLine(line, seasonal));
  const subtotalCents = lines.reduce((sum, l) => sum + l.lineTotalCents, 0);
  const loyaltyDiscountCents = Math.round(subtotalCents * LOYALTY_RATE[customer.loyaltyTier]);
  return {
    orderId: order.id,
    lines,
    subtotalCents,
    loyaltyDiscountCents,
    totalCents: subtotalCents - loyaltyDiscountCents,
  };
}
```

`LOYALTY_RATE` 是一个模块级别的常量，这没有问题：纯粹性禁止的是依赖于可能变化的状态，而不是依赖于固定的值。外壳拥有每一个效果，并以清晰的顺序运行它们：

```typescript
interface Deps {
  loadOrder(id: string): Promise<Order>;
  loadCustomer(id: string): Promise<Customer>;
  savePricing(priced: PricedOrder): Promise<void>;
  clock(): Date;
  metrics: { increment(name: string): void };
}

export async function handlePriceOrder(orderId: string, deps: Deps): Promise<PricedOrder> {
  const order = await deps.loadOrder(orderId);
  const customer = await deps.loadCustomer(order.customerId);
  const priced = priceOrder(order, customer, deps.clock()); // the only line with business rules
  await deps.savePricing(priced);
  deps.metrics.increment("orders.priced");
  return priced;
}
```

现在测试规则不需要测试夹具、伪造或异步代码。一张由输入和期望输出组成的表就是整个测试：

```typescript
import assert from "node:assert/strict";

const order: Order = {
  id: "ord-1001",
  customerId: "cus-7",
  lines: [
    { sku: "TEA-OOLONG", quantity: 2, unitPriceCents: 1_250 },
    { sku: "MUG-STONE", quantity: 1, unitPriceCents: 1_800 },
  ],
};
const gold: Customer = { id: "cus-7", loyaltyTier: "gold" };

const december = priceOrder(order, gold, new Date("2026-12-31T23:00:00Z"));
assert.equal(december.subtotalCents, 3_870); // 1125*2 + 1620
assert.equal(december.loyaltyDiscountCents, 194);
assert.equal(december.totalCents, 3_676);

const june = priceOrder(order, gold, new Date("2026-06-15T12:00:00Z"));
assert.equal(june.totalCents, 4_085);

// Calling it again changes nothing: same inputs, same output, input untouched.
assert.deepEqual(priceOrder(order, gold, new Date("2026-06-15T12:00:00Z")), june);
assert.equal(order.lines[0].unitPriceCents, 1_250);
```

“在 31 号被多收了钱”的缺陷报告现在只是一行测试：传入日志中的客户、订单和时间戳。还要注意，这个测试暴露了一个旧代码所隐藏的真实问题：十二月的检查应当使用 UTC 还是客户的时区？因为 `now` 是一个显式的参数，这个决定在签名中是可见的，而不是埋藏在一次对 `new Date()` 的调用中。

## 何时使用

- 业务规则：定价、税费、折扣、资格、调度、路由、校验以及权限检查。
- 数据转换：把 API 负载映射为领域对象、格式化、解析、聚合以及报表构建。
- 状态转换，例如一个根据当前状态和一个事件计算下一个应用程序状态的[归约器](../归约器/)。
- 任何你想要缓存、重试、推测性地运行或者并行地运行的东西。
- 因为读取时钟、随机数或配置而难以测试的代码；改为把它们传进来。
- 在假定纯粹性的库中进行 UI 渲染，例如 React 组件，React 的文档要求你让它们保持纯粹。

## 何时不使用

- 工作本身就是效果：写入一个数据库、发送一封邮件、发布一条消息。把这样的代码包装在伪纯粹性之中，只会把效果移到一个更难看见的地方。把它保留在外壳中，小而明显。
- 在大型数据上的热循环，其中在每一步都分配新的数组或对象会主导运行时间，并且性能分析证明了这一点。在一个在其边界上保持纯粹的函数之内进行局部的、受控的修改，通常是正确的折中。
- 其中没有任何决策的薄薄的胶水代码。把一个三行的处理器拆分为一个纯的部分和一个不纯的部分，只会增加名字而不会增加清晰度。
- 当把一个值（一个时钟、一个日志记录器）穿过许多层会扭曲每一个签名时。在外壳处注入一个依赖，或者使用一个[闭包](../闭包/)或[偏应用](../偏应用/)来一次性地绑定它，而不是把它传过二十个函数。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 测试就是由输入和输出组成的表，不需要模拟或测试夹具 | 隐藏的输入（时间、配置、随机性）必须变成显式的参数 |
| 可以安全地缓存、重试、重新排列和并行化 | 构建新的值而不是修改会耗费分配 |
| 缺陷仅凭记录下来的输入就能复现 | 需要纪律：一个多余的 `console.log` 或者一次全局读取就会打破保证，而 TypeScript 不会告诉你 |
| 易于组合成行为可预测的更大函数 | 把效果推到边缘可能意味着大幅地重构现有的代码 |
| 读者可以仅凭一个函数的签名和函数体来理解它 | 深度嵌套的不可变更新在没有诸如[透镜](../透镜/)之类的辅助工具时会变得冗长 |

核心矛盾在于诚实与便利之间。在一个函数深处读取 `new Date()` 或者一个全局配置很方便：一行代码，不需要任何管道。让那些输入变得显式是诚实的：签名现在说出了这个函数依赖于什么的真相，而每一个调用方都要付出一点代价来提供它们。在规则所在的地方付出这个代价，因为那是你将要调试的地方，并让外层的外壳保持公开的不纯。

## 实现要点

- **TypeScript 不会强制执行纯粹性。** 使用 `readonly` 属性和 `ReadonlyArray` 让意外的修改成为一个编译错误，并使用 lint 规则（例如，禁止参数重新赋值的 ESLint 规则）来发现其余的问题。
- **隐藏的不纯藏在普通的调用之中。** `Date.now()`、`Math.random()`、`crypto.randomUUID()`、`process.env`、`Array.prototype.sort`（它会就地排序）以及读取一个可变的模块变量，都会破坏纯粹性。优先使用 `toSorted`、`toReversed` 和展开复制。
- **异常是一个灰色地带。** 为一个编程错误（一个不可能的状态）抛出异常通常是可以接受的。对于预期之中的失败，返回一个诸如[结果类型](../结果类型/)之类的值，可以让函数的结果在它的类型中保持可见。
- **日志记录是一种效果。** 如果你需要来自一个纯函数的诊断信息，把它们作为结果的一部分返回，或者在外壳中在调用之前和之后记录日志。
- **纯粹性关乎观察。** 当没有调用方能够观察到时，内部的记忆化缓存和局部的可变累加器都是没有问题的。
- **纯函数与[命令查询分离](../命令查询分离/)相配。** 返回值而不改变状态的查询是纯粹性的天然候选者；命令属于外壳。
- **用性质进行测试。** 因为纯函数是确定性的，基于属性的测试工具可以用生成的输入调用它们数千次，并检查诸如“总额永远不会是负数”之类的不变量。

## 已知应用

- Haskell 在类型系统中强制执行纯粹性：执行 I/O 的函数必须通过 `IO` 类型在它们的类型中说明这一点。
- Redux 要求归约器是先前状态和一个动作的纯函数；它的“Three Principles”页面明确地说明了这一点。
- React 要求组件以及传给状态更新器的函数是纯的，而它的严格模式会在开发中把其中一些调用两次，以暴露不纯。
- Elm 让每一个函数都是纯的，并把效果推入由运行时处理的命令和订阅中。
- 诸如 Bazel 之类的构建系统依赖于确定性的、封闭的构建动作，以便它们可以缓存和重用输出。

## 相关模式

- [函数式核心，命令式外壳](../函数式核心-命令式外壳/)：把纯函数保持在中间、把效果保持在边缘的架构。
- [不可变对象](../不可变对象/)：不可变的输入让一个函数很难修改它被给予的东西。
- [记忆化](../记忆化/)：只对纯函数是安全的，因为它假定同样的输入给出同样的输出。
- [高阶函数](../高阶函数/)：诸如 `map` 之类的纯高阶函数，只有当传给它们的函数是纯的时候才保持纯粹。
- [函数组合](../函数组合/)：组合纯函数会产生一个纯函数，它的行为源自它的各个部分。
- [归约器](../归约器/)：一个根据当前状态计算下一个状态的纯函数。
- [命令查询分离](../命令查询分离/)：把询问与改变分离开来的面向对象的亲戚。
- [可变数据](../可变数据/)：纯函数有助于消除的那种代码坏味道。

## 参考文献与延伸阅读

- Wikipedia，“Pure function”。<https://en.wikipedia.org/wiki/Pure_function>
- Wikipedia，“Side effect (computer science)”。<https://en.wikipedia.org/wiki/Side_effect_(computer_science)>
- Eric Normand，*Grokking Simplicity: Taming Complex Software with Functional Thinking*，Manning，2021 年。把代码组织为动作、计算和数据。<https://www.manning.com/books/grokking-simplicity>
- John Hughes，“Why Functional Programming Matters”，*The Computer Journal* 32(2)，1989 年。<https://doi.org/10.1093/comjnl/32.2.98>
- Harold Abelson 和 Gerald Jay Sussman 与 Julie Sussman，*Structure and Interpretation of Computer Programs*，第 2 版，MIT Press，1996 年。第 3 章讨论了赋值和局部状态在推理上的代价。
- Gary Bernhardt，“Boundaries”，演讲，2012 年。介绍了函数式核心，命令式外壳。<https://www.destroyallsoftware.com/talks/boundaries>
- Scott Wlaschin，*Domain Modeling Made Functional*，Pragmatic Bookshelf，2018 年。<https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- React 文档，“Keeping Components Pure”。<https://react.dev/learn/keeping-components-pure>
- Redux 文档，“Three Principles”。<https://redux.js.org/understanding/thinking-in-redux/three-principles>
- Brian Lonsdorf，*Professor Frisby's Mostly Adequate Guide to Functional Programming*，第 3 章“Pure Happiness with Pure Functions”。<https://github.com/MostlyAdequate/mostly-adequate-guide>
