---
title: 移除设值函数
slug: 移除设值函数
category: refactorings
kind: refactoring
summary: 当一个字段在对象被创建之后就不应该再改变时，删除它的 setter，并在构造函数或工厂中只设置一次这个字段，使代码声明它是固定的。
aliases:
  - 移除设值函数
  - Remove Setter
tags:
  - refactoring
  - immutability
  - encapsulation
  - objects
related:
  - 不可变对象
  - 可变数据
  - 封装变量
  - 以工厂函数取代构造函数
  - 将值对象改为引用对象
  - 值对象
  - 实体
  - 纯数据类
---
# 移除设值函数

## 概要

移除设值函数删除一个在对象被构造之后就永远不应该再改变的字段的 setter（一个[修改器方法](https://en.wikipedia.org/wiki/Mutator_method)），并把赋值移进构造函数或一个工厂之中。要点既在于安全，同样也在于沟通：一个没有 `id` 的 setter 的对象，告诉每一位读者这个 ID 在对象的整个生命周期中都是固定的，而编译器会强制执行这一点。在 TypeScript 中，结果通常是一个 `readonly` 字段。它是 Martin Fowler 的 *Refactoring* 中的 API 重构手法之一。

## 动机

一个 setter 是一项承诺，表明这个字段可能会改变。当这个字段永远都不应该改变时，那项承诺就是一个对每一位读者和每一位未来的维护者说的谎言。总有一天，会有人对一个已经开具了发票的订单调用 `order.setCustomerId(...)`，因为这个方法就在那里，而且它看起来是受支持的。

那些在构造之后就应当固定的字段很常见：

- **身份。** 一个[实体](../实体/)的 ID 永远不会改变；如果它改变了，那就是一个不同的实体了。
- **所有权和来源。** 哪一位客户下了一个订单，一笔交易属于哪一个账户，一条记录是何时被创建的。
- **一个[值对象](../值对象/)的值。** 一笔 `Money` 金额或者一个 `DateRange` 不应该在原地被编辑；你要创建一个新的。
- **在创建时捕获的配置。** 一个限流器的容量、一份报表的时区、一个连接的目标主机。

移除 setter 会让字段的生命周期在类型中变得可见。读者不再需要搜索代码库来弄清楚 `id` 是否可以改变。那些指向“同一个”订单的两个引用对它的客户产生分歧的缺陷变得不可能发生了。而且不可变的字段可以安全地被共享、缓存，以及用作一个 `Map` 中的键，因为没有人能在你背后修改它们。[可变数据](../可变数据/)是 Fowler 在他的异味目录中列出的最顽固的缺陷来源之一；这项重构一次一个字段地消除可变性。

Fowler 指出了两种 setter 会为不需要它们的字段而残留下来的情况。第一种是一个调用 setter 而不是直接为字段赋值的构造函数，这是一些开发者为了让所有的访问都经过访问器而养成的习惯。第二种是一段创建脚本：客户端代码用很少的实参或者不用实参调用构造函数，然后调用一连串的 setter 来填充这个对象。两者都会在构造完成很久之后仍然让一个 setter 保持公开。两者的疗法是一样的：把值传给构造函数，并只赋值一次。

第三种更新的来源是工具。代码生成器、对象关系映射器（ORM）和序列化库，有时会默认为每一个字段生成 getter 和 setter。这会产生一个[纯数据类](../纯数据类/)，其中每一个字段都是可变的，而那是出于意外而不是出于设计。

## 做法

1. **如果这个值还没有被传给构造函数，就使用[改变函数声明](../改变函数声明/)为它添加一个构造函数参数。** 在构造函数体中，暂时调用 setter，使行为保持完全不变。运行测试。
2. **移除构造函数之外对这个 setter 的每一次调用，**用新的构造函数实参取代它。如果一个调用方是在一个已经存在的对象（而不是一个它刚刚创建的对象）上设置这个字段，那么这个字段实际上并不是固定的，或者这个调用方实际上是想要创建一个新的对象。停下来，决定是哪一种情况；参见[将值对象改为引用对象](../将值对象改为引用对象/)和[将引用对象改为值对象](../将引用对象改为值对象/)。每处理一个调用方之后都运行测试。
3. **在构造函数内部对 setter 使用[内联函数](../内联函数/)**，使构造函数直接为字段赋值。
4. **如果你的语言支持，就让字段成为 `readonly`**（TypeScript 支持，C#、使用 `val` 的 Kotlin 以及使用 `final` 的 Java 也都支持）。删除 setter。编译器现在会拒绝任何你遗漏的赋值。
5. **运行测试。**

TypeScript 的 `readonly` 是一项编译时检查。它会阻止你自己的代码对字段重新赋值，但它无法阻止一个使用 `as any` 或普通 JavaScript 的调用方。如果你需要运行时的保证，例如对于那些被交给插件的对象，就使用一个只带有 getter 的私有字段（`#id`），或者用 `Object.freeze` 冻结这个对象。

当有许多可选字段时，随着你移除 setter，构造函数的参数列表可能会变得令人不舒服地长。那就是该求助于以下手段的时刻：带有清晰命名的工厂的[以工厂函数取代构造函数](../以工厂函数取代构造函数/)、用[引入参数对象](../引入参数对象/)构建的选项对象，或者一个以可变方式收集值、然后产生一个不可变对象的[生成器模式](../生成器模式/)。

## 示例

一个订单管理服务有一个多年前生成的 `Order` 类，其中所有东西都带有访问器。订单是在一个结账处理器中用一段创建脚本创建的。

```typescript
export class Order {
  private _id = "";
  private _customerId = "";
  private _currency = "USD";
  private _status: "open" | "paid" | "shipped" | "canceled" = "open";
  private _lines: { sku: string; quantity: number; unitPriceCents: number }[] = [];

  get id(): string { return this._id; }
  setId(id: string): void { this._id = id; }

  get customerId(): string { return this._customerId; }
  setCustomerId(customerId: string): void { this._customerId = customerId; }

  get currency(): string { return this._currency; }
  setCurrency(currency: string): void { this._currency = currency; }

  get status() { return this._status; }
  setStatus(status: Order["status"]): void { this._status = status; }

  addLine(sku: string, quantity: number, unitPriceCents: number): void {
    this._lines.push({ sku, quantity, unitPriceCents });
  }

  get totalCents(): number {
    return this._lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
}

// checkout handler
const order = new Order();
order.setId(crypto.randomUUID());
order.setCustomerId(session.customerId);
order.setCurrency(cart.currency);
for (const item of cart.items) order.addLine(item.sku, item.quantity, item.unitPriceCents);
await orders.save(order);
```

后来，一个支持工具添加了一个“重新分配订单”按钮，它会调用 `order.setCustomerId(newCustomerId)`。这把已付款的订单在客户之间移来移去，却没有触及付款记录，于是财务团队花了一周的时间来对账。setter 让这项修改看起来是受支持的。

在调用 `new Order()` 与调用 `setId` 之间，订单有一个空的 ID。任何在那个时间窗口内运行的代码（一个日志记录器、一个验证钩子）都会看到一个无效的对象。

**第 1 步和第 2 步：把固定的值传给构造函数，并移除外部对 setter 的调用。** `id`、`customerId` 和 `currency` 在订单的整个生命周期中都是固定的。`status` 合理地会发生变化，但那是通过领域上的状态转换，而不是任意的赋值，所以它会得到不同的处理。

**第 3 步和第 4 步：直接赋值，标记为 `readonly`，删除 setter。**

```typescript
type OrderStatus = "open" | "paid" | "shipped" | "canceled";

interface OrderLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
}

export class Order {
  #status: OrderStatus = "open";
  readonly #lines: OrderLine[] = [];

  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly currency: string,
  ) {
    if (!id) throw new Error("Order id is required");
    if (!customerId) throw new Error("Order customerId is required");
  }

  get status(): OrderStatus {
    return this.#status;
  }

  get lines(): readonly OrderLine[] {
    return this.#lines;
  }

  addLine(sku: string, quantity: number, unitPriceCents: number): void {
    if (this.#status !== "open") throw new Error(`Cannot add lines to a ${this.#status} order`);
    this.#lines.push({ sku, quantity, unitPriceCents });
  }

  markPaid(): void {
    if (this.#status !== "open") throw new Error(`Cannot pay a ${this.#status} order`);
    this.#status = "paid";
  }

  cancel(): void {
    if (this.#status === "shipped") throw new Error("Cannot cancel a shipped order");
    this.#status = "canceled";
  }

  get totalCents(): number {
    return this.#lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
}
```

结账处理器现在用一个表达式创建出一个有效的订单：

```typescript
const order = new Order(crypto.randomUUID(), session.customerId, cart.currency);
for (const item of cart.items) order.addLine(item.sku, item.quantity, item.unitPriceCents);
await orders.save(order);

order.customerId = "cust-999"; // compile error: Cannot assign to 'customerId' because it is a read-only property.
```

支持工具不再能重新分配一个订单了。如果重新分配是一项真实的业务需求，它就会成为一项带有它自己的规则的明确操作：取消这个订单，并为另一位客户创建一个新的订单，同时退还并重新收取款项。那场讨论才是这项重构真正的价值。移除 setter 迫使团队决定了“修改客户”应当意味着什么。

注意 `status` 保留了它的可变性，但失去了它的 setter。用诸如 `markPaid` 和 `cancel` 之类的具名状态转换取代一个通用的 setter，是这项重构的近亲：字段仍然会改变，但只会以对象所允许的方式改变。那是被贯彻到领域之中的[封装变量](../封装变量/)，它会让对象朝着一个[有限状态机](../有限状态机/)演进。

仓储是最后一个需要检查的地方。如果你的持久化层是通过调用 `new Order()` 然后调用 setter 来重建订单的，就把它改为用存储的值调用构造函数，或者给它一个专用的静态方法，例如 `Order.rehydrate(row)`。

## 何时使用

- **当一个字段代表着身份或所有权时。** ID、所有者 ID、创建时间戳和租户 ID 都应当在构造时就被固定下来。
- **当对象是用一段创建脚本构建出来的时。** 一个构造函数后面跟着一连串的 setter 调用，意味着在最后一个 setter 运行之前，这个对象都是无效的；把那些值移进构造函数之中。
- **当一个对象被用作一个键、或者在组件之间被共享时。** 修改一个被用在 `Map` 的键、一个缓存或者另一个对象的不变式之中的字段，会悄无声息地破坏那些结构。
- **当一个 setter 被误用了时。** 一个由意料之外的 setter 调用所造成的缺陷，是表明这个字段应当被固定下来的最清晰的证据。
- **当你正在把一个类转换为一个[值对象](../值对象/)或一个[不可变对象](../不可变对象/)时。** 移除 setter 是核心步骤。

## 何时不使用

- **当这个字段在对象的生命周期中确实会改变时。** 一个购物车的内容或者一个订单的状态是按照设计而改变的。用揭示意图的方法取代一个原始的 setter，而不是彻底消除可变性。
- **当一个框架要求使用 setter、而你又无法另行配置它时。** 一些 ORM、表单绑定器和序列化库通过 setter 或一个无参数的构造函数来填充对象。先检查你所使用的框架是否支持构造函数注入或字段注入；如果不支持，就让面向框架的模型与你的领域对象保持分离。
- **当这个对象是一个短命的数据传输对象时。** 一个由解析器逐步构建、然后立即被丢弃的[数据传输对象](../数据传输对象/)，从不可变性中获益甚少，不过在 TypeScript 中 `readonly` 仍然是廉价的。
- **当构造函数会增长到无法管理的程度时。** 如果移除十个 setter 会给你带来一个有十个实参的构造函数，就使用具名的工厂函数、一个参数对象或者一个[生成器模式](../生成器模式/)，而不是一个很长的按位置排列的列表。
- **当热点路径上的性能依赖于复用对象时。** 游戏或高吞吐量解析器中的对象池会有意地重置字段。让那种可变性保持局部，并记录下来。

## 逆向重构

Fowler 的目录中没有命名的逆操作。添加一个 setter 很容易，很少需要一份配方，而这恰恰就是 setter 会不断累积的原因。如果你需要让一个字段再次变得可变，优先添加一个说出业务操作的名称并强制执行其规则的方法，而不是添加一个光秃秃的 setter。

## 相关模式

- [不可变对象](../不可变对象/)：当每一个字段的 setter 都被移除之后的最终状态。
- [值对象](../值对象/)：值按内容进行比较，并且从不在原地被编辑，所以它们没有 setter。
- [实体](../实体/)：实体会随着时间而改变，但它们的身份不应该改变；先移除 ID 的 setter。
- [可变数据](../可变数据/)：这项重构所减少的代码异味。
- [封装变量](../封装变量/)：控制一个字段如何被访问；移除设值函数把那种访问收窄为只读。
- [以工厂函数取代构造函数](../以工厂函数取代构造函数/)：当构造函数接收许多固定的值时，给你具名的创建函数。
- [纯数据类](../纯数据类/)：为每一个字段都配备了 getter 和 setter 的类，是不必要的 setter 最常见的来源。
- [将引用对象改为值对象](../将引用对象改为值对象/)：把一个对象当作一个值来对待，意味着替换它而不是修改它。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 11 章“Refactoring APIs”涵盖了移除设值函数，包括构造函数调用 setter 以及创建脚本这两种情况。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Remove Setting Method”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/removeSettingMethod.html>
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。第 17 条“Minimize mutability”给出了不可变类的规则。
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。区分了身份固定的实体与不可变的值对象。
- Alexander Shvets，“Remove Setting Method”，Refactoring.Guru。<https://refactoring.guru/remove-setting-method>
- TypeScript 手册，“Classes”，关于 `readonly` 和私有字段。<https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia，“Immutable object”。<https://en.wikipedia.org/wiki/Immutable_object>
