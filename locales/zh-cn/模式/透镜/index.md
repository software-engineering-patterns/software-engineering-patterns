---
title: 透镜
slug: 透镜
category: functional
kind: pattern
summary: 一对一等的、可组合的 getter 和 setter，它聚焦于一个不可变结构的某一部分，使你无需手工编写复制代码就能读取和更新深层的字段。
aliases:
  - 函数式引用
  - 光学组件
  - Functional reference
  - Optic
tags:
  - immutability
  - composition
  - functional-programming
  - state-management
related:
  - 不可变对象
  - 写时复制
  - 函数组合
  - 高阶函数
  - 归约器
  - 代数数据类型
  - 纯函数
---
# 透镜

## 概要

一个透镜是一个值，它知道如何从一个更大的结构中取出一个部分，以及如何产生一个替换了那个部分的新结构。因为透镜是普通的值，你可以组合它们：一个从订单到它的配送地址的透镜，与一个从地址到它的邮政编码的透镜组合起来，就是一个从订单到它的邮政编码的透镜。透镜让对[不可变对象](https://en.wikipedia.org/wiki/Immutable_object)的深层更新变得简短、安全并且可重用。

## 别名

函数式引用（functional reference）。透镜属于一个被称为光学组件（optics）的更大的家族，这个家族还包括棱镜（prism，用于一个和类型的某一种情况）、可选组件（optional，用于一个可能不存在的部分）以及遍历组件（traversal，用于同时处理许多部分）。

## 意图

把“在这个结构中的哪里？”这个问题与“做什么变更？”这个问题分离开来，并让“哪里”成为一个可重用的、可组合的、遵守简单定律的值。

## 问题

你的结账前端把它的状态保存为不可变的数据，就像 Redux 和类似的库所鼓励的那样。状态看起来像这样：一次结账持有一个订单；订单持有一个客户、一个配送块和商品行；配送块持有一个地址；地址持有一个邮政编码。

用户更正了邮政编码。在一个可变的世界中，这只是一行代码，`state.order.shipping.address.postalCode = "94107"`。在一个不可变的世界中，你必须重建路径上的每一个对象：

```text
{ ...state, order: { ...state.order, shipping: { ...state.order.shipping,
  address: { ...state.order.shipping.address, postalCode: "94107" } } } }
```

为了一个字段要进行四层展开，而路径的形态重复了两次：一次用于读取，一次用于写入。现在把它乘以用户可以编辑的每一个字段、每一个触及配送的归约器，以及每一次把 `address` 向上或向下移动一层的重构。每一个副本都是一次展开了错误的父级、丢掉了一个兄弟字段或者意外地进行了修改的机会。“邮政编码位于订单、配送、地址之下”这一知识被涂抹在几十个归约器之中，而不是存在于一个地方。

## 背景与制约因素

- **不可变性是有价值的。** 它给了你廉价的变更检测、时间旅行调试，以及在线程或组件之间的安全共享。
- **不可变性让深层更新变得冗长。** 路径上的每一层都必须被手工复制。
- **路径就是知识。** 一个字段位于哪里是关于你的数据模型的一个事实，应当只被陈述一次。
- **更新应当是可组合的。** 如果你可以更新一个地址，而你可以从一个订单到达一个地址，你就应当免费得到“更新一个订单的地址”。
- **类型安全很重要。** 像 `"order.shipping.address.postalCode"` 这样的字符串路径很简短，但不受检查。
- **团队的熟悉程度是有限的。** 完整的光学组件库带有大量的词汇。

## 解决方案

把对一个整体 `S` 的一个部分 `A` 的聚焦表示为一对函数：

- `get: (s: S) => A` 读取部分。
- `set: (a: A) => (s: S) => S` 返回一个替换了部分的新整体，并让原始的整体保持不变。

从这两个函数中你可以推导出 `modify`（也被称为 `over`），它把一个函数应用于被聚焦的部分。透镜是可以组合的：给定 `Lens<S, A>` 和 `Lens<A, B>`，你可以构建出 `Lens<S, B>`，它的 `get` 会穿过两者进行读取，而它的 `set` 会重建两层。

一个行为良好的透镜遵守三条定律，它们是由 Foster 和他的同事在他们关于双向转换的研究中命名的：

- **GetPut**：设置你刚刚得到的东西不会改变任何东西。`set(get(s))(s)` 等于 `s`。
- **PutGet**：你会得到你所设置的东西。`get(set(a)(s))` 等于 `a`。
- **PutPut**：第二次设置会覆盖第一次。`set(b)(set(a)(s))` 等于 `set(b)(s)`。

参与者有：

- **整体**（`S`）：一个不可变的结构，例如结账状态。
- **部分**（`A`）：被聚焦的字段或推导出来的视图。
- **透镜**：get 和 set 这一对。
- **组合子**：`compose`、`modify`，以及诸如 `prop` 之类为对象的键构建透镜的构造函数。
- **客户端**：使用透镜而不是手工编写的副本的归约器、表单处理器和测试。

## 结构

```mermaid
flowchart LR
    S[Checkout] -->|orderL| O[Order]
    O -->|shippingL| SH[Shipping]
    SH -->|addressL| A[Address]
    A -->|postalCodeL| P[postalCode]
    S -.->|"compose(orderL, shippingL, addressL, postalCodeL)"| P
```

每一个实线箭头都是一个只了解一层的小透镜。虚线箭头是它们的组合：一个从状态的顶层读取和写入邮政编码的单一透镜。更新沿着链条向上回传，而每一层只复制它自己，所以树中无关的分支是被共享的，而不是被克隆的。

## 示例

一个最小的透镜工具包：

```typescript
interface Lens<S, A> {
  readonly get: (whole: S) => A;
  readonly set: (part: A) => (whole: S) => S;
}

const lens = <S, A>(get: (s: S) => A, set: (a: A) => (s: S) => S): Lens<S, A> => ({ get, set });

const prop = <S, K extends keyof S>(key: K): Lens<S, S[K]> =>
  lens(
    (s) => s[key],
    (a) => (s) => ({ ...s, [key]: a }),
  );

function compose<S, A, B>(ab: Lens<S, A>, bc: Lens<A, B>): Lens<S, B>;
function compose<S, A, B, C>(ab: Lens<S, A>, bc: Lens<A, B>, cd: Lens<B, C>): Lens<S, C>;
function compose<S, A, B, C, D>(ab: Lens<S, A>, bc: Lens<A, B>, cd: Lens<B, C>, de: Lens<C, D>): Lens<S, D>;
function compose(...lenses: Lens<any, any>[]): Lens<any, any> {
  return lenses.reduce((outer, inner) =>
    lens(
      (s) => inner.get(outer.get(s)),
      (b) => (s) => outer.set(inner.set(b)(outer.get(s)))(s),
    ),
  );
}

const modify =
  <S, A>(l: Lens<S, A>) =>
  (f: (a: A) => A) =>
  (s: S): S =>
    l.set(f(l.get(s)))(s);
```

领域模型以及它的透镜，在类型旁边声明一次：

```typescript
interface Address { readonly line1: string; readonly city: string; readonly postalCode: string; readonly country: string }
interface Shipping { readonly method: "standard" | "express"; readonly address: Address }
interface LineItem { readonly sku: string; readonly quantity: number; readonly unitPriceCents: number }
interface Order { readonly id: string; readonly shipping: Shipping; readonly items: readonly LineItem[] }
interface Checkout { readonly order: Order; readonly step: "cart" | "shipping" | "payment" }

const orderL = prop<Checkout, "order">("order");
const shippingL = prop<Order, "shipping">("shipping");
const addressL = prop<Shipping, "address">("address");
const methodL = prop<Shipping, "method">("method");
const itemsL = prop<Order, "items">("items");

const shippingAddressL = compose(orderL, shippingL, addressL);
const postalCodeL = compose(shippingAddressL, prop<Address, "postalCode">("postalCode"));
const shippingMethodL = compose(orderL, shippingL, methodL);
const orderItemsL = compose(orderL, itemsL);

// A lens to the item with a given SKU, for items known to be present.
const itemBySku = (sku: string): Lens<readonly LineItem[], LineItem> =>
  lens(
    (items) => {
      const found = items.find((i) => i.sku === sku);
      if (!found) throw new Error(`no line item ${sku}`);
      return found;
    },
    (item) => (items) => items.map((i) => (i.sku === sku ? item : i)),
  );
```

归约器变成了陈述意图而不是管道工作的一行代码：

```typescript
type CheckoutAction =
  | { type: "postalCodeChanged"; postalCode: string }
  | { type: "expressSelected" }
  | { type: "quantityChanged"; sku: string; quantity: number };

function checkoutReducer(state: Checkout, action: CheckoutAction): Checkout {
  switch (action.type) {
    case "postalCodeChanged":
      return postalCodeL.set(action.postalCode.trim().toUpperCase())(state);
    case "expressSelected":
      return shippingMethodL.set("express")(state);
    case "quantityChanged": {
      const quantityL = compose(orderItemsL, itemBySku(action.sku), prop<LineItem, "quantity">("quantity"));
      return modify(quantityL)(() => Math.max(0, action.quantity))(state);
    }
  }
}

const initial: Checkout = {
  step: "shipping",
  order: {
    id: "ord_1042",
    shipping: { method: "standard", address: { line1: "1 Market St", city: "San Francisco", postalCode: "94105", country: "US" } },
    items: [{ sku: "MUG-01", quantity: 1, unitPriceCents: 1200 }],
  },
};

const next = checkoutReducer(initial, { type: "postalCodeChanged", postalCode: " 94107 " });
console.log(postalCodeL.get(next)); // "94107"
console.log(next.order.items === initial.order.items); // true: untouched branches are shared
```

这些定律为你手工编写的每一个透镜提供了一个很好的属性测试：

```typescript
function checkLensLaws<S, A>(l: Lens<S, A>, s: S, a: A, b: A, eq: (x: unknown, y: unknown) => boolean): boolean {
  const getPut = eq(l.set(l.get(s))(s), s);
  const putGet = eq(l.get(l.set(a)(s)), a);
  const putPut = eq(l.set(b)(l.set(a)(s)), l.set(b)(s));
  return getPut && putGet && putPut;
}
```

## 何时使用

- 你让应用程序的状态保持不可变（Redux、Elm 风格的架构、事件溯源的投影），并更新深度超过一两层的字段。
- 好几个归约器或处理器触及同一个嵌套路径，而你希望那条路径只被声明一次。
- 你想要编写作用于“某个结构的某个字段”的泛型代码，例如一个把输入绑定到任意字段的表单库。
- 你在一种有着良好光学组件支持的语言中工作（Haskell 的 lens、Scala 的 Monocle、TypeScript 的 monocle-ts），而团队已经了解这套词汇。
- 你需要双向的视图：以一种形态呈现一个结构，并把编辑写回到原始结构中，这正是 Foster 和他的同事着手解决的问题。

## 何时不使用

- 结构是扁平的或很浅的。对于一层来说，对象展开比一个透镜更清晰。
- 你无论如何都会就地修改，或者使用一个诸如 Immer 之类的写时复制辅助工具，让你可以针对一个草稿编写“修改”。把它们与透镜混在一起，会让同一件事有两种做法。
- 焦点并不总是存在（一个可选字段、一个联合的某一个分支）。一个普通的透镜必须抛出异常或者撒谎；使用一个可选组件或棱镜，或者普通的代码。
- 团队不熟悉光学组件，而代码库中只有少数几处深层更新。抽象的代价超过了它节省的东西。
- 在一个热循环中性能至关重要。组合起来的透镜会分配闭包和中间对象；在那里使用它们之前先进行性能分析。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 深层的不可变更新变成了一个表达式。 | 又一个需要学习的抽象，尤其是在棱镜和遍历组件出现之后。 |
| 进入数据模型的路径被命名和重用。 | 来自高度泛型的光学组件库的错误消息可能很难阅读。 |
| 组合是机械式的，并且经过类型检查。 | 部分焦点（不存在的字段、联合的情况）需要其他的光学组件，否则透镜会打破它的定律。 |
| 合乎定律的透镜易于用属性进行测试。 | 来自闭包和复制的少量运行时开销。 |
| 未改变的分支在结构上是共享的。 | 手工编写的 `set` 函数可能会悄无声息地违反定律。 |

核心矛盾在于一个小而锋利的工具与一个深奥而通用的理论之间。在一个已知的模型之上手工编写的少数几个透镜易于解释，并且消除了嵌套更新的大部分痛苦。完整的光学组件层次结构（透镜、棱镜、遍历组件、同构组件，以及它们的 profunctor 或 van Laarhoven 编码）要强大得多，但它也是一套整个团队都必须共享的词汇。从小处开始，只有当简单的版本明显不堪重负时才进行扩展。

## 实现要点

- **编码。** 这里展示的 getter 和 setter 对是最简单的。Haskell 的 lens 库使用 van Laarhoven 编码，其中一个透镜是一个在一个函子上多态的单一函数，所以普通的函数组合就能组合透镜。Profunctor 光学组件进一步推广了这一点。你不需要其中任何一种就能获得实际的好处。
- **推导出来的透镜。** 一个透镜可以聚焦于一个计算出来的视图（例如，一个以美分为底层存储的美元价格），只要定律成立。检查它们；舍入常常会打破 PutGet。
- **部分焦点。** 上面的 `itemBySku` 在商品缺失时会抛出异常，这打破了完全性。生产代码应当使用一个可选组件（一个可能未命中的透镜），或者根据你的语义原样返回结构。
- **避免不必要的复制。** 一个写入相同值的 `set` 可以返回原始的对象，这让 UI 框架中的引用相等性检查保持廉价。
- **把透镜与类型放在一起。** 在模型旁边声明透镜，会让它们成为模型的公共接口的一部分，而一次字段重命名只会在一个地方导致编译失败。
- **库。** monocle-ts 为 TypeScript 提供了透镜、棱镜、可选组件和遍历组件，带有根据一个属性路径构建一个透镜、并消除大部分样板代码的辅助函数。

## 已知应用

- Edward Kmett 的 Haskell lens 包是最全面的光学组件库，并且让 van Laarhoven 编码流行了起来。
- Monocle 为 Scala 提供了光学组件。
- monocle-ts 把同样的模型带到了 TypeScript 中。
- 来自宾夕法尼亚大学的 Boomerang 语言和 Harmony 同步器使用透镜进行双向的字符串和树转换。
- Redux 和 Elm 传统中的前端状态库，常常为同一条路径配对一个选择器和一个更新器，这除了名字之外就是一个透镜。

## 相关模式

- [不可变对象](../不可变对象/)：透镜的存在是为了让不可变数据更新起来令人愉快。
- [写时复制](../写时复制/)：针对同一个问题的替代风格（Immer 草稿、持久化集合），用修改形态的代码换取显式的路径。
- [函数组合](../函数组合/)：透镜的组合是焦点的组合，而在 van Laarhoven 编码中，它字面上就是函数组合。
- [高阶函数](../高阶函数/)：`modify` 接受一个函数并返回一个函数；透镜是由这样的组合子构建而成的。
- [归约器](../归约器/)：前端状态管理中透镜的主要客户端。
- [代数数据类型](../代数数据类型/)：透镜聚焦于积类型的字段，而棱镜聚焦于和类型的情况。
- [纯函数](../纯函数/)：`get` 和 `set` 是纯的，正是这一点让定律变得有意义。

## 参考文献与延伸阅读

- J. Nathan Foster、Michael B. Greenwald、Jonathan T. Moore、Benjamin C. Pierce 和 Alan Schmitt，“Combinators for bidirectional tree transformations: A linguistic approach to the view-update problem”，*ACM Transactions on Programming Languages and Systems* 29(3)，2007 年。
- Edward Kmett，lens 包文档，Hackage。<https://hackage.haskell.org/package/lens>
- Twan van Laarhoven，“CPS based functional references”，2009 年。Haskell 的 lens 库背后的编码。<https://www.twanvl.nl/blog/haskell/cps-functional-references>
- Matthew Pickering、Jeremy Gibbons 和 Nicolas Wu，“Profunctor Optics: Modular Data Accessors”，*The Art, Science, and Engineering of Programming* 1(2)，2017 年。
- Chris Penner，*Optics By Example*，Leanpub。<https://leanpub.com/optics-by-example>
- monocle-ts，用于 TypeScript 的函数式光学组件。<https://github.com/gcanti/monocle-ts>
- Monocle，用于 Scala 的光学组件库。<https://www.optics.dev/Monocle/>
- Redux 文档，“Immutable Update Patterns”。从另一侧描述了透镜所解决的问题。<https://redux.js.org/usage/structuring-reducers/immutable-update-patterns>
- Wikipedia，“Bidirectional transformation”。<https://en.wikipedia.org/wiki/Bidirectional_transformation>
