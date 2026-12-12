---
title: 函子
slug: 函子
category: functional
kind: pattern
summary: 一个把值包装在某种结构或上下文中、并提供一个合乎定律的 map 操作的类型，使你可以在不拆开或扰乱值周围结构的情况下转换这些值。
aliases:
  - 可映射
  - Mappable
tags:
  - functional-programming
  - type-classes
  - category-theory
  - composition
related:
  - 应用函子
  - 单子
  - 选项类型
  - 结果类型
  - 高阶函数
  - 函数组合
  - 纯函数
  - 折叠
---
# 函子

## 概要

一个函子是任何把值保存在某种结构（一个列表、一个可选值、一个挂起的网络响应、一个分页的页面）之内、并提供一个 `map` 操作的类型，这个操作把一个普通的函数应用于那些值，同时让结构保持原样。两条简单的定律让 `map` 变得可预测：映射恒等函数不会改变任何东西，而先后映射两个函数等于映射它们的组合。如果你调用过 `Array.prototype.map`，你就已经用过一个函子了。

## 别名

可映射（Mappable）。Haskell 把这个操作称为 `fmap`；Rust、Java、Scala 和 JavaScript 把它称为 `map`；JavaScript 的 Fantasy Land 规范把这个接口称为 Functor，而把方法称为 `fantasy-land/map`。

## 意图

把“对一个值做什么”与“这个值存在于哪里”分离开来。你只需编写一次从 `A` 到 `B` 的普通函数，而每一个函子都会把它提升到它自己的世界中：从一个 `A` 的列表到一个 `B` 的列表，从一个也许是 `A` 到一个也许是 `B`，从一个正在加载、已失败或已加载的 `A` 到持有一个 `B` 的同一个状态。

## 问题

想象一个后台应用程序的订单界面。API 以它自己的传输格式返回一页订单记录：蛇形命名的键、ISO 字符串形式的时间戳、以整数美分表示的金额。界面需要带有 `Date` 对象和格式化货币的视图行。除此之外，页面还被包装在一个远程数据状态中，因为请求可能是空闲的、正在加载的、已失败的或者已完成的。

转换器的第一个版本看起来像这样：

```typescript
function toView(state: any) {
  if (state.status !== "success") return state;
  const rows = [];
  for (const dto of state.data.items) {
    rows.push({ id: dto.id, placedAt: new Date(dto.placed_at), total: formatMoney(dto) });
  }
  return { status: "success", data: { items: rows, cursor: state.data.cursor, total: state.data.total } };
}
```

真正的业务逻辑，即把一条订单记录转变为一个视图行，只有一行。其他一切都是管道工作：检查状态、循环以及在记得复制 `cursor` 和 `total` 的同时重建页面。下一个界面（发票）需要同样的管道工作，只是中间换了一行不同的代码，再下一个界面（退款）也是如此。总有一天会有人忘记复制 `cursor`，而分页会悄无声息地只在一个界面上出问题。管道工作也是类型丢失的地方，这就是为什么这个版本是用 `any` 标注类型的。

## 背景与制约因素

- **业务逻辑天然地是关于单个值的。** “格式化这个订单”并不在乎有零个、一个还是五十个订单，也不在乎它们是否已经到达。
- **数据是被包装着到达的。** 集合、可选值、异步结果、页面、树和解析结果都把值保存在额外的结构之内。
- **包装器的规则必须被保留。** 一个页面必须保留它的游标；一个失败的请求必须保持失败；一棵树必须保持它的形状。
- **重复会滋生偏离。** 手工编写的拆开-转换-重新包装的代码会被复制，而副本会出现分歧。
- **类型应当在旅程中幸存下来。** 一个从 `OrderDto` 到 `OrderRow` 的转换，应当在没有类型转换的情况下把 `Page<OrderDto>` 变成 `Page<OrderRow>`。
- **TypeScript 没有高阶类型。** 你无法直接编写一个单一的泛型 `Functor<F>` 接口，所以这个模式通常作为一种约定而存在：每一个容器都有它自己的 `map`。

## 解决方案

给每一个包装器类型一个签名为 `map<A, B>(fa: F<A>, f: (a: A) => B): F<B>` 的 `map` 函数。这个函数深入到结构之中，把 `f` 应用于它所持有的每一个值（零个、一个或多个），并在结果周围重建同样的结构。它从不检查 `f` 做了什么，也从不根据值来改变结构。

这个名字来自[范畴论](https://en.wikipedia.org/wiki/Category_theory)，其中一个[函子](https://en.wikipedia.org/wiki/Functor)在范畴之间同时映射对象和箭头，并保留恒等和组合。在编程中，这两条定律是：

1. **恒等。** `map(fa, x => x)` 等于 `fa`。
2. **组合。** `map(fa, x => g(f(x)))` 等于 `map(map(fa, f), g)`。

正是这些定律让这个模式变得有用而不仅仅是装饰。恒等律说明 `map` 不能偷偷加入它自己的变化，例如丢弃项或者重置一个游标。组合律说明你可以把两遍处理融合为一遍，或者把一遍拆分为两遍，而不改变结果，这让你可以满怀信心地重构管道。

参与者有：

- **函子类型** `F<A>`：结构或上下文，例如 `Array<A>`、`Page<A>` 或 `RemoteData<E, A>`。
- **`map`**：把一个函数提升到结构之中的操作。
- **被映射的函数** `f: A => B`：对 `F` 一无所知的普通代码。为了让定律在实践中成立，它应当是一个[纯函数](../纯函数/)。

函子是可以组合的。如果 `Page` 是一个函子，而 `RemoteData` 也是一个函子，那么 `RemoteData<E, Page<A>>` 也是一个函子：你用一个映射内层的函数来映射外层。这就是订单界面将会坍缩为一行代码的方式。

## 结构

```mermaid
flowchart LR
    A["A: OrderDto"] -- "f" --> B["B: OrderRow"]
    FA["F of A: Page of OrderDto"] -- "map(f)" --> FB["F of B: Page of OrderRow"]
    A -. "held inside" .-> FA
    B -. "held inside" .-> FB
```

上面一行是普通的代码：一个从一个值到一个值的函数。下面一行是同一个函数被 `map` 提升到结构 `F` 之中之后的样子。虚线箭头表明每一个 `F` 只是持有它上方那个类型的值。这个方块是“可交换的”：先转换一个 DTO 然后包装它，与先包装它然后进行映射，得到的是同样的答案，这就是以图形形式表示的组合律。

## 示例

从问题中的两个包装器开始。每一个都得到一个小的、带类型的 `map`。

```typescript
type RemoteData<E, A> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "failure"; error: E }
  | { status: "success"; data: A };

const mapRemote = <E, A, B>(rd: RemoteData<E, A>, f: (a: A) => B): RemoteData<E, B> =>
  rd.status === "success" ? { status: "success", data: f(rd.data) } : rd;

interface Page<A> {
  readonly items: readonly A[];
  readonly cursor: string | null;
  readonly totalCount: number;
}

const mapPage = <A, B>(page: Page<A>, f: (a: A) => B): Page<B> => ({
  ...page,
  items: page.items.map(f),
});
```

领域代码现在是一个关于一个订单的普通函数：

```typescript
interface OrderDto {
  id: string;
  placed_at: string;
  total_cents: number;
  currency: string;
}

interface OrderRow {
  id: string;
  placedAt: Date;
  total: string;
}

const toRow = (dto: OrderDto): OrderRow => ({
  id: dto.id,
  placedAt: new Date(dto.placed_at),
  total: new Intl.NumberFormat("en-US", { style: "currency", currency: dto.currency }).format(
    dto.total_cents / 100,
  ),
});
```

而界面把两个函子与领域函数组合在一起。没有状态检查，没有循环，也没有对 `cursor` 的复制：

```typescript
const ordersState: RemoteData<Error, Page<OrderDto>> = {
  status: "success",
  data: {
    items: [
      { id: "ord_1042", placed_at: "2026-03-02T14:05:00Z", total_cents: 12_950, currency: "USD" },
      { id: "ord_1043", placed_at: "2026-03-02T15:40:00Z", total_cents: 4_200, currency: "USD" },
    ],
    cursor: "eyJpZCI6Im9yZF8xMDQzIn0",
    totalCount: 318,
  },
};

const view: RemoteData<Error, Page<OrderRow>> = mapRemote(ordersState, (page) => mapPage(page, toRow));
// view.status === "success", rows formatted, cursor and totalCount untouched.
// If ordersState were "loading" or "failure", view would be the same state, retyped.
```

发票和退款界面用它们各自的一行转换器重用 `mapRemote` 和 `mapPage`。因为每一个 `map` 都只编写一次，问题中的那个游标缺陷只可能存在于一个地方，而下面的测试会发现它。

用普通的断言测试这些定律的代价很低，而它们是一个 `map` 所能拥有的最好的回归测试：

```typescript
import assert from "node:assert/strict";

const samplePage: Page<OrderDto> = ordersState.status === "success" ? ordersState.data : { items: [], cursor: null, totalCount: 0 };
const cents = (dto: OrderDto) => dto.total_cents;
const withTax = (amount: number) => Math.round(amount * 1.08);

// Identity: mapping x => x changes nothing, including cursor and totalCount.
assert.deepEqual(mapPage(samplePage, (x) => x), samplePage);

// Composition: one pass with the composed function equals two passes.
assert.deepEqual(
  mapPage(samplePage, (dto) => withTax(cents(dto))),
  mapPage(mapPage(samplePage, cents), withTax),
);
```

## 何时使用

- 你有一个包装器类型（页面、树、可选值、结果、远程数据状态、事件信封），而代码一直在拆开它、改变其中的内容、再重新包装它。
- 你希望作用于单个值的领域函数可以不加改变地作用于集合、异步结果和可选值。
- 你正在设计一个库类型，并希望调用方可以在不依赖于它的内部细节的情况下转换它的内容。
- 你想要重构一条数据管道（合并或拆分处理遍），并需要一个结果不会改变的保证。
- 你正在朝着[应用函子](../应用函子/)或[单子](../单子/)构建；两者都首先需要一个合乎定律的 `map`。

## 何时不使用

- 转换必须改变结构本身，例如过滤掉已取消的订单或者按日期排序。那不是 `map`；使用 `filter`、一次排序或一个[折叠](../折叠/)。
- 你想要应用的函数会返回另一个被包装的值（一个可选值、一个结果、一个 promise）。映射会产生嵌套的 `F<F<B>>`；你需要的是来自[单子](../单子/)的 `flatMap`。
- 你需要合并两个独立的被包装的值，例如一个经过校验的电子邮件和一个经过校验的地址。普通的 `map` 只能处理一个；转而求助于[应用函子](../应用函子/)。
- 被映射的函数有必须运行精确次数或者以精确顺序运行的副作用。函子定律允许实现融合、跳过或推迟调用（惰性集合就是这样做的），所以 `map` 之内的效果是一个陷阱。
- 团队从这套词汇中得不到任何好处。在一个地方对一个数组进行的局部 `for` 循环，不需要一个以范畴论命名的抽象。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 领域逻辑缩减为作用于单个值的普通函数 | 每一个容器都需要它自己的 `map`；如果不使用编码技巧，TypeScript 无法一次性地对所有函子进行抽象 |
| 保留结构的规则在每一个类型中只存在于一个地方 | 定律是约定；编译器不会检查它们 |
| 组合律允许安全地融合和重构管道 | 嵌套的函子会导致嵌套的 `map` 调用，一些读者会觉得它们很密集 |
| 类型会顺畅地传递：`Page<OrderDto>` 在没有类型转换的情况下变成 `Page<OrderRow>` | 被映射的函数之内的效果会破坏定律所给予你的推理 |
| 在数组、可选值、结果和异步值之间共享的词汇 | 这个抽象的名字可能会吓到那些每天都已经在使用 `.map` 的人 |

核心矛盾在于通用性与直接性之间。一个 `map` 把每一个包装器都变成了你可以统一对待的东西，而定律让这种统一性值得信赖。代价是多了一层间接，以及在 TypeScript 中的一些重复，因为这门语言无法把“任何带有一个 `map` 的 `F`”表达为一个单一的接口。在实践中，对于你所拥有的类型，这笔交易明显偏向 `map`：编写一次，测试那两条定律，而代码库的其余部分就会变得更简单。

## 实现要点

- **让 `map` 保持完全并且不感知结构。** 它不能根据值进行分支、丢弃元素或者触及元数据。如果它这样做了，它就是一个不同的操作，值得一个不同的名字。
- **Promise 几乎是函子。** `Promise.prototype.then` 会进行映射，但它也会展平任何被返回的 thenable，所以带有一个返回 promise 的函数的 `then` 的行为就像 `flatMap`。对于这样的函数，这打破了组合律，这就是为什么 Fantasy Land 社区不把原生的 promise 视为合乎定律的。只在函数返回普通值时把 `then` 当作 `map` 来使用。
- **存在高阶类型的编码。** 诸如 fp-ts 和 Effect 之类的库用类型级别的注册表来模拟[高阶类型](https://en.wikipedia.org/wiki/Higher-kinded_type)，使一个 `Functor` 接口可以描述许多容器。它们是有效的，代价是更沉重的类型和错误消息。对于大多数应用程序代码，每个类型一个 `map` 就足够了。
- **注意多参数的类型。** 对于 `RemoteData<E, A>` 或 `Result<E, A>`，按照约定 `map` 针对的是最后一个参数。一个单独的 `mapError`（有时被称为 `mapLeft`）处理另一侧，而同时拥有两者会让这个类型成为一个双函子（bifunctor）。
- **逆变的亲戚。** 有些类型消费值而不是产生值，例如比较器和校验器。它们支持 `contramap`（适配输入），而不是 `map`。一个通过 `contramap(order => order.totalCents)` 从一个 `Comparator<number>` 构建出来的 `Comparator<Order>`，就是反过来的这个模式。
- **用性质测试定律。** 诸如 fast-check 之类的基于属性的测试工具，可以生成随机的页面和函数，并在数千个案例中检查恒等律和组合律。

## 已知应用

- JavaScript 的 `Array.prototype.map`，实践中使用最广泛的函子操作。
- Haskell 的 `base` 库中的 `Functor` [类型类](https://en.wikipedia.org/wiki/Type_class)，带有 `fmap` 和 `<$>` 运算符。
- Rust 的 `Option::map`、`Result::map` 和 `Iterator::map`。
- Java 的 `Optional.map` 和 `Stream.map`。
- Scala 的标准集合，以及 Cats 库中的 `Functor` 类型类。
- Fantasy Land 和 Static Land 规范，它们为 JavaScript 库定义了一个 Functor 接口；fp-ts 为它的数据类型提供了 `Functor` 实例。

## 相关模式

- [应用函子](../应用函子/)：增加了合并好几个独立的被包装值的能力；每一个应用函子都是一个函子。
- [单子](../单子/)：增加了 `flatMap`，用于对每一步都返回一个被包装值的步骤进行排序；每一个单子都是一个函子。
- [选项类型](../选项类型/)：一个关于“也许有一个值”的函子；当值不存在时，`map` 会跳过函数。
- [结果类型](../结果类型/)：一个关于“一个值或一个错误”的函子；`map` 转换成功的值，并让错误通过。
- [高阶函数](../高阶函数/)：`map` 是一个高阶函数，而函子模式正是让它可以跨越各种结构重用的东西。
- [函数组合](../函数组合/)：组合律把 `map` 直接与组合普通函数联系在一起。
- [纯函数](../纯函数/)：只有当被映射的函数是纯的时，定律才会在实践中成立。
- [折叠](../折叠/)：当你需要把结构坍缩为一个汇总、而不是保留它时。

## 参考文献与延伸阅读

- Philip Wadler，“Theorems for free!”，*Proceedings of the Fourth International Conference on Functional Programming Languages and Computer Architecture*（FPCA），ACM，1989 年。展示了一个多态类型如何约束一个函数能做的事情，包括它必须如何与 `map` 交换。
- Philip Wadler，“Comprehending Monads”，*Mathematical Structures in Computer Science*，2(4)，1992 年。把 `map` 作为列表推导式和单子背后的结构的一部分引入。
- Brent Yorgey，“The Typeclassopedia”，*The Monad.Reader*，第 13 期，2009 年。关于 Functor、Applicative、Monad 和 Monoid 的标准导览。<https://wiki.haskell.org/Typeclassopedia>
- Saunders Mac Lane，*Categories for the Working Mathematician*，第 2 版，Springer，1998 年。这个术语的数学来源。
- Bartosz Milewski，*Category Theory for Programmers*，2019 年。一份面向程序员的、关于函子及其定律的论述。
- Haskell `base` 库文档，“Data.Functor”。<https://hackage.haskell.org/package/base/docs/Data-Functor.html>
- Fantasy Land 规范。<https://github.com/fantasyland/fantasy-land>
- fp-ts 文档。<https://gcanti.github.io/fp-ts/>
- Wikipedia，“Functor (functional programming)”。<https://en.wikipedia.org/wiki/Functor_(functional_programming)>
