---
title: 可变数据
slug: 可变数据
category: code-smells
kind: code-smell
summary: 在创建之后被原地修改的数据，修改它的代码远离读取它的地方，于是程序的一部分悄无声息地破坏了另一部分。
aliases:
  - 可变数据
  - 共享的可变状态
  - Shared Mutable State
tags:
  - state
  - immutability
  - refactoring
  - side-effects
related:
  - 全局数据
  - 不可变对象
  - 值对象
  - 纯函数
  - 封装变量
  - 将查询函数和修改函数分离
  - 以查询取代派生变量
  - 写时复制
---
# 可变数据

## 概要

可变数据是被原地更新的状态：一个字段被重新赋值的对象，一个被追加元素或被排序的数组，一个在不同含义之间被多次重新赋值的变量。修改本身并没有错，但每一次原地的修改都是一个其他代码可能意想不到的[副作用](https://en.wikipedia.org/wiki/Side_effect_(computer_science))。Fowler 和 Beck 在 *Refactoring* 的第 2 版中添加了这种异味，这受到了函数式编程的观点的影响，即数据根本就不应该改变，而他们的建议是尽可能严格地限制任何修改的作用范围。

## 症状

- 接受一个对象、修改它、然后还把它返回的函数，于是调用方无法判断自己得到的是不是一份副本。
- 在来自别处的数组上调用原地修改的方法（`sort`、`reverse`、`splice`、`push`）。
- 可以从其他值计算出来、却被存储起来的值（一个紧挨着它所汇总的商品行的 `total` 字段），靠手工保持更新。
- 一个变量在一个函数的执行过程中被重新赋值用于好几种用途。
- 在本不应该在创建之后改变的对象上的设置方法，例如一个订单的 ID 或一笔付款的金额。
- 当你添加一份防御性的副本时就消失的缺陷，或者只在同一个对象被两个功能使用时才出现的缺陷。
- “超距作用”：一个值改变了，而调试器显示写入发生在一个你并没有怀疑的模块之中。

## 危害

当程序的两个部分持有对同一个对象的引用时，通过一个引用所做的修改，透过另一个引用也是可见的。这就是[别名](https://en.wikipedia.org/wiki/Aliasing_(computing))，而 Fowler 的“AliasingBug”文章描述了当一段代码更新了另一段代码视为己有的值时，那会多么令人意外。

- **局部推理失效。** 要知道一个值在第 40 行是什么，你需要知道自它被创建以来每一段可能修改过它的代码，包括其他模块中持有它的引用的代码。
- **缺陷取决于顺序。** 以不同的顺序调用两个函数，或者把一个函数调用两次，会产生不同的结果。幂等的操作悄无声息地不再幂等。
- **派生的数据变得陈旧。** 如果 `totalCents` 被存储起来并靠手工更新，一次被遗忘的更新就会让它出错。每一条修改商品行的新代码路径都必须记得更新总数。
- **并发变得困难。** 共享的可变状态需要锁或者线程之间的其他协调。不可变的数据可以被自由地共享。
- **缓存和变更检测失效。** 记忆化以及诸如 React 之类的用户界面框架会比较引用来检测变化。原地修改一个对象会让引用保持不变，于是这个变化不会被注意到。

修改的作用范围越大，情况就越糟。一个十行循环中的局部计数器是无害的。一个被广泛共享的对象上的字段，被好几个功能修改，就是一片雷区。最糟糕的情况是同时也是可变的[全局数据](../全局数据/)。

## 成因

- **命令式的习惯和默认设置。** 在 JavaScript、TypeScript、Java 和许多其他语言中，对象和数组默认是可变的，而最短的代码常常会进行修改。
- **对性能的假设。** 复制让人感觉很浪费。对于大多数业务数据来说，成本很小，而结构共享会让它更小。
- **被存储的派生值。** 存储一个计算出来的值，是避免重新计算它的一种简单方式，直到输入发生了变化，而被存储的值却没有变化。
- **没有契约地按引用传递对象。** 一个普通的 TypeScript 签名中没有任何东西说明一个函数是否会修改它的实参。
- **构建器风格的演化。** 一个对象在诞生时被一步一步地配置，然后在创建之后很久仍然保留着它的设置方法。

## 示例

一家网上商店把购物车保存在会话之中。一个函数应用一个促销代码。另一个后来为产品页面添加的函数，显示一项促销能节省多少钱。

```typescript
interface CartLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
  discountCents: number;
}

interface Cart {
  id: string;
  lines: CartLine[];
  appliedPromoCodes: string[];
  totalCents: number;
}

export function applyPromotion(cart: Cart, promo: Promotion): Cart {
  for (const line of cart.lines) {
    if (promo.skus.includes(line.sku)) {
      line.discountCents += Math.round(line.unitPriceCents * line.quantity * promo.rate);
    }
  }
  cart.appliedPromoCodes.push(promo.code);
  cart.totalCents = cart.lines.reduce(
    (sum, line) => sum + line.unitPriceCents * line.quantity - line.discountCents,
    0,
  );
  return cart;
}

// Added later, for the "you could save" banner.
export function previewSavingsCents(cart: Cart, promo: Promotion): number {
  const before = cart.totalCents;
  const after = applyPromotion(cart, promo).totalCents;
  return before - after;
}

// Added later still, for the "cheapest items" sidebar.
const cheapestFirst = sessionCart.lines.sort((a, b) => a.unitPriceCents - b.unitPriceCents);
```

预览看起来是正确的，并且返回了正确的数字。它同时还把促销应用到了顾客真实的购物车上，而这个购物车就在会话之中。每一次页面浏览都会再添加一次折扣，因为 `applyPromotion` 不检查重复，而 `appliedPromoCodes` 会随着重复项不断增长。与此同时，侧边栏的 `sort` 对真实购物车中的商品行重新进行了排序，所以结账页面显示商品的顺序与顾客添加它们的顺序不同。这些函数中没有一个是很长的，或者有明显错误的。问题在于，每一个函数都修改了它并不拥有的数据。

下面是重构后的版本。类型是 `readonly` 的，函数返回新的值而不是修改它们的输入，而总数是按需计算的，而不是被存储起来的。

```typescript
interface CartLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
  readonly discountCents: number;
}

interface Cart {
  readonly id: string;
  readonly lines: readonly CartLine[];
  readonly appliedPromoCodes: readonly string[];
}

export function cartTotalCents(cart: Cart): number {
  return cart.lines.reduce(
    (sum, line) => sum + line.unitPriceCents * line.quantity - line.discountCents,
    0,
  );
}

export function withPromotion(cart: Cart, promo: Promotion): Cart {
  if (cart.appliedPromoCodes.includes(promo.code)) return cart;

  const lines = cart.lines.map((line) =>
    promo.skus.includes(line.sku)
      ? { ...line, discountCents: line.discountCents + Math.round(line.unitPriceCents * line.quantity * promo.rate) }
      : line,
  );
  return { ...cart, lines, appliedPromoCodes: [...cart.appliedPromoCodes, promo.code] };
}

export function previewSavingsCents(cart: Cart, promo: Promotion): number {
  return cartTotalCents(cart) - cartTotalCents(withPromotion(cart, promo));
}

// Applying a promotion is now an explicit, visible update of the session.
session.cart = withPromotion(session.cart, promo);

// toSorted (ES2023) returns a new array and leaves the cart alone.
const cheapestFirst = session.cart.lines.toSorted((a, b) => a.unitPriceCents - b.unitPriceCents);
```

这里用到了好几种重构手法。[以查询取代派生变量](../以查询取代派生变量/)移除了被存储的总数，所以它不会变得陈旧。预览不再有副作用，这正是[将查询函数和修改函数分离](../将查询函数和修改函数分离/)的目标。购物车和它的商品行现在的行为就像[值对象](../值对象/)：要“修改”一个，你就构建一个新的。没有变化的商品行被复用而不是被复制，所以一次更新的成本与变化的部分成正比。剩下的唯一一次修改，即把新的购物车赋值给会话，发生在一个显而易见的地方。

注意 `readonly` 能给你什么、不能给你什么。它是一种编译时的检查：它阻止你自己的 TypeScript 代码写入这些字段，而 `readonly CartLine[]` 从类型中移除了 `push` 和 `sort`。它不会在运行时冻结对象，JavaScript 调用方或者 `as` 类型断言仍然可以修改它。如果你需要一种运行时的保证，就在开发构建中使用 `Object.freeze`（它是浅层的），或者使用一个诸如 Immer 之类会产生被冻结的结果的库。

## 有效的重构手法

Fowler 为这种异味列出了一个重构手法的工具箱，每一种都限制了数据可以在哪里以及如何被修改：

- [封装变量](../封装变量/)：让所有的更新都经过少数几个函数，这样你就可以看到并控制它们。
- [拆分变量](../拆分变量/)：当一个变量为了不同的用途而被重新赋值时，给每一种用途它自己的变量，最好是一个 `const`。
- [移动语句](../移动语句/)和[提炼函数](../提炼函数/)：把不更新数据的代码与更新数据的代码分开，使纯粹的部分可以被单独地推理。
- [将查询函数和修改函数分离](../将查询函数和修改函数分离/)：确保调用方不需要仅仅为了得到一个值而触发一个副作用。
- [移除设值函数](../移除设值函数/)：移除那些本不应该在构造之后改变的字段的设置方法。
- [以查询取代派生变量](../以查询取代派生变量/)：计算派生的值，而不是存储并更新它们。
- [函数组合成类](../函数组合成类/)和[函数组合成变换](../函数组合成变换/)：把能够更新一份数据的代码限制在一个类或一个转换之中。
- [将引用对象改为值对象](../将引用对象改为值对象/)：用一个被整体替换的不可变的值，取代一个共享的、可更新的对象。

## 何时使用

在以下情况下，修改是一个合理的选择：

- 它的作用范围很小：一个函数内部的局部累加器或计数器，对其他任何人都不可见。
- 这个对象恰好被一个组件所拥有，并且从不逃逸出去，例如在构造期间使用的一个构建器，或者一个解析器的内部缓冲区。
- 性能分析表明复制是一项真实的成本，就像在大型数值数组、游戏循环或流式解析器中那样。把修改封装在一个从外部看起来不可变的接口背后。
- 这份数据是一个有标识和生命周期的实体，例如领域模型中的一个[实体](../实体/)，它的状态变化正是要点所在。即使那样，也只通过保护其不变式的方法来修改它。
- 你所使用的框架或 API 是建立在修改之上的，例如 DOM，而与之对抗所增加的风险比它消除的还要多。

## 何时不使用

在以下情况下，移除或限制修改：

- 这份数据在功能、组件、线程或请求之间被共享。
- 一个函数修改了一个调用方没有料到会改变的实参。
- 这份数据是全局的、被缓存的，或者被保存在一个会话之中（参见[全局数据](../全局数据/)）。
- 你存储了一个可以从其他字段推导出来的值。
- 变更检测依赖于引用，就像在 React 的状态、记忆化的选择器或者以对象标识为键的缓存中那样。
- 已经出现了取决于调用顺序或者把某个东西调用两次的缺陷。

## 相关模式

- [全局数据](../全局数据/)：作用范围的问题。全局与可变结合在一起是风险最大的组合。
- [不可变对象](../不可变对象/)：针对在构造之后无法改变的对象的设计模式。
- [值对象](../值对象/)：按内容比较、被替换而不是被修改的小型领域值。
- [纯函数](../纯函数/)：不修改任何东西的函数是不可变数据的天然搭档。
- [写时复制](../写时复制/)：一种在有人修改数据之前一直共享它的实现技术，它让不可变性变得廉价。
- [函数式核心，命令式外壳](../函数式核心-命令式外壳/)：把修改和其他效果保持在一个系统的边缘。
- [命令查询分离](../命令查询分离/)：Separate Query from Modifier 背后的原则。
- [透镜](../透镜/)：一个用于更新嵌套的不可变结构、而无需手写展开语法的函数式工具。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，第 3 章“Bad Smells in Code”（与 Kent Beck 合写）。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“AliasingBug”，martinfowler.com。<https://martinfowler.com/bliki/AliasingBug.html>
- Martin Fowler，“ValueObject”，martinfowler.com。<https://martinfowler.com/bliki/ValueObject.html>
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。包含“Minimize mutability”这一条目。
- Chris Okasaki，*Purely Functional Data Structures*，Cambridge University Press，1998 年。
- TypeScript Handbook，“Object Types”（只读属性）。<https://www.typescriptlang.org/docs/handbook/2/objects.html>
- MDN Web Docs，“Object.freeze()”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze>
- MDN Web Docs，“Array.prototype.toSorted()”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted>
- Immer 文档。<https://immerjs.github.io/immer/>
- Wikipedia，“Immutable object”。<https://en.wikipedia.org/wiki/Immutable_object>
