---
title: 单子
slug: 单子
category: functional
kind: pattern
summary: 一个带有包装普通值的方式以及一个串联步骤的 flatMap 操作的类型，其中每一个步骤接收上一个结果并返回一个新的被包装的值，使上下文（失败、缺失、日志记录、异步、多个结果）只被处理一次，而不是在每一个步骤中都要处理。
aliases:
  - 计算构建器
  - 工作流
  - Computation builder
  - Workflow
tags:
  - functional-programming
  - type-classes
  - effects
  - composition
related:
  - 函子
  - 应用函子
  - 幺半群
  - 选项类型
  - 结果类型
  - 面向铁路编程
  - future-与-promise
  - 自由单子
---
# 单子

## 概要

一个单子是一个带有两个操作的类型 `M<A>`：`of` 把一个普通的值放进上下文中，而 `flatMap`（也被称为 `bind`、`chain`、`andThen`、`then` 或 `>>=`）运行一个步骤，它接受当前的值并返回一个新的 `M<B>`。`flatMap` 负责处理上下文所意味着的任何事情，例如在失败时停止、在缺失时跳过、追加到一个日志、等待一个异步结果，或者尝试每一种组合，所以每一个步骤都可以像上下文不存在那样编写。带有 `await` 的 promise、`Array.prototype.flatMap` 以及可选链，都是你已经在使用的近亲。

## 别名

计算构建器（computation builder，F# 对消费单子的语法的称呼）、工作流（workflow）。Haskell 的 `do` 记法、Scala 的 `for` 推导式、C# 的 LINQ 查询语法以及 JavaScript 的 `async`/`await`，都是单子式排序的语法。

## 意图

对各自在某种上下文中产生一个值的计算进行排序，其中后面的步骤依赖于前面步骤的值，同时把处理上下文的逻辑只在 `flatMap` 中编写一次，而不是在每一对步骤之间重复它。

## 问题

以一家网上商店的价格计算器为例。一个购物车依次经过会员折扣、一张优惠券，然后是销售税。客户服务部门一直在被问到为什么一个客户支付了他们所支付的金额，所以业务方希望在每一张发票上都有一份逐项的解释：每一次调整一行，按顺序排列。

一个自然的第一次尝试是手工把一个数组穿过每一个步骤：

```typescript
function price(cart: Cart, trail: string[]): number {
  let cents = cart.subtotalCents;
  trail.push(`Subtotal: ${fmt(cents)}`);
  const discount = memberDiscount(cart.tier, cents);
  cents = discount.cents;
  if (discount.note) trail.push(discount.note);
  const coupon = applyCoupon(cart.couponCode, cents); // depends on the discounted amount
  cents = coupon.cents;
  if (coupon.note) trail.push(coupon.note);
  // ...and the same three lines again for tax, shipping, gift cards
  return cents;
}
```

每一个步骤都返回两样东西，一个金额以及也许有的一条注释，而步骤之间的胶水代码会拆开两者，转发金额，并追加注释。胶水代码每一次都完全相同，并且很容易出错：忘记一次 `push`，发票就无法再解释总额了。这些步骤还会修改一个共享的数组，所以你无法孤立地测试一个步骤的解释，也无法以一个不同的顺序重用一个步骤。

注意，每一个步骤都需要上一个步骤的结果。优惠券的门槛适用于会员折扣之后的金额，而税费在优惠券之后才适用。正是这种依赖排除了一个普通的[函子](../函子/) `map`（它无法添加注释）或者一个[应用函子](../应用函子/)（它合并的是独立的值），而这恰恰是一个单子所做的工作。

## 背景与制约因素

- **步骤依赖于更早的结果。** 在上一个值被知晓之前，甚至无法选择下一个步骤。
- **每一个步骤都携带额外的上下文。** 一条注释、一次可能的失败、一次可能的缺失、一个挂起的异步值、一组备选方案。
- **步骤之间的胶水代码总是相同的。** 拆开、检查或合并上下文、把值传递下去。
- **步骤应当保持小巧而纯粹。** 一个返回它自己的上下文、而不是修改共享状态的步骤，测试和重新排列起来都微不足道。
- **读者想要直线式的代码。** 深度嵌套的回调或检查会让业务流程变得模糊。
- **抽象有着它的名声。** “单子”这个词会吓到人；这个模式必须在普通的代码中证明它的价值。

## 解决方案

定义一个包装器类型 `M<A>` 和两个函数：

- `of<A>(a: A): M<A>` 用一个空的上下文包装一个值：没有注释，没有失败，已经解决。
- `flatMap<A, B>(ma: M<A>, f: (a: A) => M<B>): M<B>` 从 `ma` 中提取值（如果有的话），把它传给 `f`，并把 `ma` 的上下文与 `f` 所返回的 `M<B>` 的上下文合并起来。

`flatMap` 这个名字说明了它自己。在一个 `M<A>` 之上映射一个返回 `M<B>` 的步骤，会得到一个嵌套的 `M<M<B>>`；展平（flatten）会把两层上下文合并为一层。每一个单子都是一个函子，因为 `map(ma, f)` 等于 `flatMap(ma, a => of(f(a)))`。

三条定律让链条变得可预测：

1. **左恒等。** `flatMap(of(a), f)` 等于 `f(a)`。先包装再串联不会增加任何东西。
2. **右恒等。** `flatMap(ma, of)` 等于 `ma`。串联一个单纯的包装不会改变任何东西。
3. **结合律。** `flatMap(flatMap(ma, f), g)` 等于 `flatMap(ma, a => flatMap(f(a), g))`。你可以以任何你喜欢的方式把步骤分组为辅助函数。

参与者有：

- **单子类型** `M<A>`，它把一个值与它的上下文配对在一起。
- **`of`**，中性的包装。
- **`flatMap`**，合并上下文或根据上下文采取行动的唯一地方。
- **步骤**，普通的函数 `A => M<B>`（有时被称为 Kleisli 箭头），每一个都只关心它自己的工作。

Eugenio Moggi 把单子作为一种在编程语言的语义中对诸如状态、异常和非确定性之类的“计算概念”进行建模的方式引入进来。Philip Wadler 随后展示了如何使用它们来组织函数式程序，而 Haskell 把它们用于输入和输出。你不需要任何这些理论就可以使用这个模式；你需要的是 `flatMap` 和那三条定律。

## 结构

```mermaid
flowchart LR
    S["of(subtotal)"] --> F1{"flatMap"}
    F1 -- "value" --> D["memberDiscount: number to M of number"]
    D --> F2{"flatMap"}
    F2 -- "value" --> C["coupon: number to M of number"]
    C --> F3{"flatMap"}
    F3 -- "value" --> T["salesTax: number to M of number"]
    T --> R["M of total, with merged context"]
```

链条是一条线：每一个 `flatMap` 把当前的值交给下一个步骤，并合并那个步骤返回的上下文。步骤从来看不到上下文，只能看到值。“合并”意味着什么由单子来选择：追加注释（一个 writer 单子）、在第一个错误处停止（[结果类型](../结果类型/)）、在缺失时停止（[选项类型](../选项类型/)）、等待完成（[Future 与 Promise](../future-与-promise/)），或者尝试每一个备选方案（数组）。

## 示例

带解释的定价问题需要一个 writer 单子：每一个值都携带着一串解释行，而 `flatMap` 会连接这些行。连接是一个[幺半群](../幺半群/)，这正是一个 writer 所需要的。

```typescript
interface Explained<A> {
  readonly value: A;
  readonly trail: readonly string[];
}

const Explained = {
  of: <A>(value: A): Explained<A> => ({ value, trail: [] }),
  note: <A>(value: A, line: string): Explained<A> => ({ value, trail: [line] }),
  map: <A, B>(ea: Explained<A>, f: (a: A) => B): Explained<B> => ({ value: f(ea.value), trail: ea.trail }),
  flatMap: <A, B>(ea: Explained<A>, f: (a: A) => Explained<B>): Explained<B> => {
    const eb = f(ea.value);
    return { value: eb.value, trail: [...ea.trail, ...eb.trail] };
  },
};
```

每一个定价步骤都是一个小的纯函数，它返回一个金额以及它自己的解释。它们中没有一个知道其他步骤，也不知道到目前为止的解释记录：

```typescript
type Tier = "standard" | "silver" | "gold";

interface Cart {
  subtotalCents: number;
  tier: Tier;
  couponCode?: string;
  shipToState: string;
}

const fmt = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const TAX_RATES: Record<string, number> = { CA: 0.0725, NY: 0.04, OR: 0 };
type Step = (cents: number) => Explained<number>;

const memberDiscount = (tier: Tier): Step => (cents) => {
  const rate = { standard: 0, silver: 0.05, gold: 0.1 }[tier];
  if (rate === 0) return Explained.of(cents);
  const off = Math.round(cents * rate);
  return Explained.note(cents - off, `${tier} member discount: -${fmt(off)}`);
};

const coupon = (code: string | undefined): Step => (cents) => {
  if (code !== "SAVE10") return Explained.of(cents);
  if (cents < 5_000) return Explained.note(cents, "Coupon SAVE10 not applied: needs $50.00 after discounts");
  return Explained.note(cents - 1_000, "Coupon SAVE10: -$10.00");
};

const salesTax = (state: string): Step => (cents) => {
  const rate = TAX_RATES[state] ?? 0;
  const tax = Math.round(cents * rate);
  return Explained.note(cents + tax, `Sales tax ${state} (${(rate * 100).toFixed(2)}%): +${fmt(tax)}`);
};
```

计算器现在是一个用 `flatMap` 折叠在一起的步骤列表。添加运费或礼品卡意味着向列表中添加一个函数：

```typescript
function price(cart: Cart): Explained<number> {
  const steps: Step[] = [memberDiscount(cart.tier), coupon(cart.couponCode), salesTax(cart.shipToState)];
  const start = Explained.note(cart.subtotalCents, `Subtotal: ${fmt(cart.subtotalCents)}`);
  return steps.reduce(Explained.flatMap, start);
}

const invoice = price({ subtotalCents: 6_000, tier: "gold", couponCode: "SAVE10", shipToState: "CA" });
console.log(fmt(invoice.value)); // $47.19
console.log(invoice.trail.join("\n"));
// Subtotal: $60.00
// gold member discount: -$6.00
// Coupon SAVE10: -$10.00
// Sales tax CA (7.25%): +$3.19
```

优惠券步骤看到的是 54.00 美元，而不是 60.00 美元，因为 `flatMap` 传给它的是打过折的金额。这种依赖就是单子式的部分。

你已经通过它们的形态认识了其他的单子。数组展平的是“零个或多个”结果，而 promise 展平的是“稍后”的结果，`await` 就是内置的 do 记法：

```typescript
interface Order { id: string; lines: { sku: string; warehouse: string }[] }
interface Shipment { orderId: string; warehouse: string }
declare const orders: Order[];
declare function findCart(id: string): Promise<{ id: string; total: number }>;
declare function reserveStock(cart: { id: string }): Promise<{ reservationId: string }>;

// Array: each order becomes one shipment per warehouse.
const shipments: Shipment[] = orders.flatMap((order) =>
  [...new Set(order.lines.map((l) => l.warehouse))].map((warehouse) => ({ orderId: order.id, warehouse })),
);

// Promise: the second call needs the first call's result.
async function reserve(cartId: string) {
  const cart = await findCart(cartId);
  return reserveStock(cart);
}
```

最后，这些定律可以为你编写的任何单子提供很好的单元测试：

```typescript
import assert from "node:assert/strict";

const f: Step = memberDiscount("silver");
const g: Step = salesTax("NY");
const m = Explained.note(8_000, "Subtotal: $80.00");

assert.deepEqual(Explained.flatMap(Explained.of(8_000), f), f(8_000)); // left identity
assert.deepEqual(Explained.flatMap(m, Explained.of), m); // right identity
assert.deepEqual(
  Explained.flatMap(Explained.flatMap(m, f), g),
  Explained.flatMap(m, (x) => Explained.flatMap(f(x), g)),
); // associativity
```

## 何时使用

- 一个步骤序列，其中每一个步骤都需要上一个结果，而每一个步骤都可能失败、缺失、发出注释或者异步地运行。
- 同样的拆开-检查-转发的胶水代码出现在许多步骤之间，而你希望只编写一次。
- 你希望步骤是可以被测试、重新排列并在其他工作流中重用的小的纯函数。
- 语言或库已经提供了单子式的语法（`async`/`await`、`for` 推导式、LINQ、`do` 记法），而你希望你自己的类型也能融入同样的习惯。
- 你需要把效果建模为值，例如先描述一个工作流，稍后再运行它，就像[自由单子](../自由单子/)和效果系统所做的那样。

## 何时不使用

- 步骤是独立的。使用一个[应用函子](../应用函子/)，使你可以收集每一个错误或者并发地运行工作；一个单子式的链条会毫无理由地进行串行化和短路。
- 你只是用普通的函数转换一个被包装的值。[函子](../函子/) 的 `map` 更简单。
- 你需要堆叠好几个单子（异步加上失败加上日志记录加上配置）。在 TypeScript 中，单子变换器很快就会变得沉重；一个效果库，或者带有一个[结果类型](../结果类型/)的普通 `async` 代码，通常更清晰。
- 团队读不懂这种风格。在一个围绕异常和循环构建的代码库中，手工编写的 `flatMap` 链条所造成的困惑可能比它节省的更多。
- 性能关键的内层循环，其中为每一个步骤分配一个包装器会在性能分析中显现出来。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 上下文处理只在 `flatMap` 中编写一次 | 陌生的词汇，以及难以理解的名声 |
| 步骤变成小的、纯的、可以独立测试的函数 | 没有语言语法时，长长的回调链条会变得嘈杂 |
| 借助合适的语法，依赖的排序读起来就像直线式的代码 | 不同的单子无法直接组合；堆叠需要变换器或一个效果系统 |
| 定律允许安全地重构和重新分组步骤 | 短路的单子会在第一个错误处停止，这对于校验来说是错误的 |
| 一个心智模型涵盖了失败、缺失、异步、日志记录和列表 | 如果不使用类型级别的编码，TypeScript 无法对所有单子进行抽象 |

核心矛盾在于能力与可预测性之间。`flatMap` 让每一个步骤可以选择接下来发生什么，这让单子成为函子家族中最灵活的一员，也自然地适合真实的工作流。同样的能力意味着在一个链条运行之前，你无法知道关于它的任何事情：没有错误累积，没有自动的并行，没有静态的检查。在步骤真正相互依赖的地方使用单子，而在其他所有地方优先使用更简单的[函子](../函子/)或[应用函子](../应用函子/)。

## 实现要点

- **用你的团队能理解的名字来命名它。** 在大多数代码库中，`andThen`、`chain` 或 `flatMap` 比 `bind` 效果更好。重要的是模式，而不是这个词。
- **Promise 类似单子，但并不合乎定律。** `then` 既进行映射又进行展平，而且它会展平任何带有一个 `then` 方法的对象，所以你不可能拥有一个 `Promise<Promise<A>>`。在实践中这很少有影响，但这确实意味着 promise 代码并不是检验这些定律的完美试验台。
- **用生成器实现 do 记法。** 一些 TypeScript 库，其中包括 Effect，使用生成器函数和 `yield*` 来给任何单子一种类似 `await` 的语法。
- **让效果远离步骤。** 一个向控制台记录日志或写入数据库的步骤违背了初衷；把效果作为数据（一条注释、一个事件、一条命令）返回，并让调用方运行它。
- **注意栈深度。** 在某些编码中，非常长的同步 `flatMap` 调用链条可能会让栈溢出；一个[蹦床](../蹦床/)可以解决这个问题。
- **了解你的实例。** Option、Result、Array、Promise、writer（日志）、reader（配置）和 state 是你最常遇到的那些。

## 已知应用

- Haskell 的 `Monad` 类型类和 `do` 记法，用于 `IO`、`Maybe`、`Either`、列表、解析器和状态。
- Scala 的 `for` 推导式，它会被脱糖为 `flatMap` 和 `map`，以及 Cats 和 ZIO 库。
- F# 的计算表达式，包括 `async`、`task` 和 `seq`。
- C# 的 LINQ，它的 `SelectMany` 就是 `flatMap`，而它的查询语法可以作用于任何提供了它的类型。
- 带有 `async`/`await` 的 JavaScript promise，以及 `Array.prototype.flatMap`。
- Java 的 `Optional.flatMap` 和 `Stream.flatMap`；Rust 的 `Option::and_then` 和 `Result::and_then`，以 `?` 运算符作为简写。

## 相关模式

- [函子](../函子/)：没有添加上下文能力的 `map`；每一个单子都是一个函子。
- [应用函子](../应用函子/)：合并独立的值；比单子更弱，因此能够累积错误并并行地运行。
- [幺半群](../幺半群/)：writer 单子需要一个幺半群来合并它的日志。
- [选项类型](../选项类型/)和[结果类型](../结果类型/)：日常代码中最常见的两个单子。
- [面向铁路编程](../面向铁路编程/)：对 Result 单子的一种直观的、实用的呈现。
- [Future 与 Promise](../future-与-promise/)：其 `then` 的行为类似于 `flatMap` 的异步值。
- [自由单子](../自由单子/)：把一个单子式的程序构建为数据，以便稍后进行解释。

## 参考文献与延伸阅读

- Eugenio Moggi，“Notions of computation and monads”，*Information and Computation*，93(1)，1991 年。把单子带入编程语言语义的论文。
- Philip Wadler，“Comprehending Monads”，*Mathematical Structures in Computer Science*，2(4)，1992 年。
- Philip Wadler，“The essence of functional programming”，*Proceedings of the 19th ACM Symposium on Principles of Programming Languages*（POPL），1992 年。
- Philip Wadler，“Monads for functional programming”，载于 *Advanced Functional Programming*，Lecture Notes in Computer Science 925，Springer，1995 年。Wadler 的单子论文中最友好的一篇。<https://homepages.inf.ed.ac.uk/wadler/topics/monads.html>
- Simon Peyton Jones 和 Philip Wadler，“Imperative functional programming”，*Proceedings of the 20th ACM Symposium on Principles of Programming Languages*（POPL），1993 年。
- Brent Yorgey，“The Typeclassopedia”，*The Monad.Reader*，第 13 期，2009 年。<https://wiki.haskell.org/Typeclassopedia>
- Graham Hutton，*Programming in Haskell*，第 2 版，Cambridge University Press，2016 年。
- Haskell `base` 库文档，“Control.Monad”。<https://hackage.haskell.org/package/base/docs/Control-Monad.html>
- Wikipedia，“Monad (functional programming)”。<https://en.wikipedia.org/wiki/Monad_(functional_programming)>
