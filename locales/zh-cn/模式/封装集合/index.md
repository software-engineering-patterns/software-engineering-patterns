---
title: 封装集合
slug: 封装集合
category: refactorings
kind: refactoring
summary: 不再让一个类交出它的可变集合；返回一个只读视图或副本，并提供用于添加和移除元素的方法。
aliases:
  - 封装集合
  - Encapsulate Collection
tags:
  - refactoring
  - encapsulation
  - collections
  - mutable-data
related:
  - 封装记录
  - 封装变量
  - 可变数据
  - 移除设值函数
  - 不可变对象
  - 迭代器模式
  - 纯数据类
  - 隐藏委托关系
---
# 封装集合

## 概要

封装集合堵上了普通 getter 留下的一个缺口。当一个类返回它内部的数组、映射或集合时，任何调用方都可以对它进行 push、删除或排序，而拥有它的类永远不会发现。这项重构给这个类提供诸如 `addLine` 和 `removeLine` 之类的明确方法，并让 getter 返回调用方无法修改的东西：一个副本或一个只读视图。拥有者重新获得了对它的集合的每一次修改的控制权，所以它可以强制执行规则，并让相关的数据保持一致。Martin Fowler 在 *Refactoring* 的两个版本中都描述了它；在第 2 版中，它位于关于[封装](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming))的那一章。

## 动机

那些小心翼翼地把每一个字段都包装在一个 getter 之中的团队，常常会在集合这里止步，而 getter 给人一种虚假的安全感。考虑：

```typescript
class Order {
  #lines: LineItem[] = [];
  get lines(): LineItem[] {
    return this.#lines;
  }
}

order.lines.push({ sku: "MUG-01", quantity: 2, unitPriceCents: 1_250 });
```

这个字段是私有的，也没有 setter，然而任何调用方都可以修改订单的内容。getter 返回的是一个对订单内部所使用的同一个数组的引用，所以修改它就是修改订单。这就是[别名](https://en.wikipedia.org/wiki/Aliasing_(computing))，而它以三种方式破坏了封装的目的：

- **拥有者无法强制执行规则。** “不超过 50 行”、“没有重复的 SKU”以及“订单提交之后不得修改”，全都会被一次直接的 `push` 绕过。
- **依赖的状态会过时。** 如果订单缓存了一个总额、一个事件日志或者一个按 SKU 建立的索引，那么通过别名进行的修改不会更新其中任何一个。
- **修改难以追踪。** 当一个订单最终出现了一个错误的商品行时，任何曾经接触过 `order.lines` 的代码都是嫌疑对象。

解药分为两半。第一，给拥有者提供客户端正当需要的操作：添加、移除，或许还有替换。然后，让 getter 返回一个无法被用来修改内部集合的东西。Fowler 讨论了 getter 的两种选择。返回一个副本简单而且在运行时是安全的。返回一个只读代理可以避免复制，但取决于语言所提供的东西。他的建议是挑选一种方法，并在整个代码库中一致地使用它，使读者总是知道一个集合 getter 返回的是什么。

Fowler 还告诫人们不要采用一些团队所采用的一种更重的风格：完全隐藏集合，并在拥有者上为客户端可能想要的每一种操作都添加一个方法（`lineCount`、`lineAt`、`hasLineFor` 等等）。语言的集合类型已经提供了一个丰富而广为人知的接口。一个只读视图在保留这个接口的同时，去掉了修改内容的能力。

这项重构是[封装记录](../封装记录/)（处理普通记录）和[封装变量](../封装变量/)（处理对一个变量的访问）在集合方面的伙伴。它不同于[迭代器模式](../迭代器模式/)模式，后者关乎在不暴露一个集合的结构的情况下遍历它；一个迭代器可以是一个被封装的集合所交出的视图之一，但封装集合关乎的是谁可以修改内容。

## 做法

1. 如果集合还没有处于一个 getter 之后，就**应用[封装变量](../封装变量/)**。
2. **添加用于添加和移除元素的方法。** 如果有一个针对整个集合的 setter，要么用[移除设值函数](../移除设值函数/)移除它，要么让它复制传入的集合，而不是存储调用方的引用。
3. **运行静态检查。** 在 TypeScript 中，这意味着编译器。
4. **找到每一个修改集合的调用方**（`push`、`splice`、`sort`、`set`、`delete` 或者直接的索引赋值），并把它改为使用新的方法。每一次修改之后都运行测试。
5. **把 getter 改为返回一个受保护的视图或一个副本。** 在 TypeScript 中，把返回类型声明为 `readonly T[]`、`ReadonlyMap<K, V>` 或 `ReadonlySet<T>`，使编译器拒绝修改，如果你还想要运行时的保护，就返回一个副本。
6. **运行测试。**

第 5 步是任何剩下的隐藏修改显现出来的地方。把类型改为 `readonly LineItem[]`，会把每一个遗留的 `push` 都变成一个编译错误，这是找出第 4 步遗漏的那些掉队者的一种快速而完整的方式。

关于 TypeScript 的只读类型能做什么、不能做什么的一点说明。`readonly LineItem[]` 和 `ReadonlyMap` 只在编译时起作用：它们从类型中移除了会修改的方法，但一个调用方仍然可以通过类型转换把它们去掉，而普通的 JavaScript 调用方永远看不到它们。[`Object.freeze`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze) 为数组提供运行时的保护，但不适用于 `Map` 或 `Set`，而且它是浅层的。副本是唯一能完全保护内部集合的选项，代价是每次调用都要进行一次分配。

## 示例

一个订单管理系统让客户在提交一个订单之前，可以通过好几次请求来构建它。好几个模块会处理订单的商品行。

```typescript
export interface LineItem {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
}

export class Order {
  #lines: LineItem[] = [];
  #submitted = false;

  constructor(readonly id: string) {}

  get lines(): LineItem[] {
    return this.#lines;
  }
  set lines(lines: LineItem[]) {
    this.#lines = lines;
  }

  get submitted(): boolean {
    return this.#submitted;
  }

  submit(): void {
    if (this.#lines.length === 0) throw new Error(`Order ${this.id} has no lines`);
    this.#submitted = true;
  }
}

// cart-api.ts
order.lines.push({ sku, quantity, unitPriceCents: catalog.priceOf(sku) });

// promotions.ts: adds a free gift, even after submission
order.lines.push({ sku: "GIFT-TOTE", quantity: 1, unitPriceCents: 0 });

// cart-api.ts
order.lines = order.lines.filter((l) => l.sku !== skuToRemove);

// fulfillment.ts: sorts in place, reordering the customer's order as a side effect
const pickList = order.lines.sort((a, b) => a.sku.localeCompare(b.sku));
```

订单有一个 `submitted` 标志，但没有任何东西能阻止一项促销在提交之后添加一个商品行。同一个 SKU 可能有两个商品行。而履约模块只是通过对它拿到的数组进行排序，就重新排列了客户的商品行，这是一个经典的别名缺陷，只有当有人注意到订单确认邮件以一种奇怪的顺序列出商品时才会显现出来。

**第 2 步：添加用于添加和移除元素的方法。** 把规则放在它们之中。

```typescript
const MAX_LINES = 50;

export class Order {
  #lines: LineItem[] = [];
  #submitted = false;

  constructor(readonly id: string) {}

  addLine(line: LineItem): void {
    this.#assertEditable();
    if (!Number.isInteger(line.quantity) || line.quantity < 1) throw new RangeError(`Invalid quantity for ${line.sku}`);

    const existing = this.#lines.findIndex((l) => l.sku === line.sku);
    if (existing >= 0) {
      const merged = { ...line, quantity: this.#lines[existing].quantity + line.quantity };
      this.#lines = this.#lines.with(existing, merged);
      return;
    }
    if (this.#lines.length >= MAX_LINES) throw new Error(`Order ${this.id} already has ${MAX_LINES} lines`);
    this.#lines = [...this.#lines, line];
  }

  removeLine(sku: string): void {
    this.#assertEditable();
    const remaining = this.#lines.filter((l) => l.sku !== sku);
    if (remaining.length === this.#lines.length) throw new Error(`Order ${this.id} has no line for ${sku}`);
    this.#lines = remaining;
  }

  #assertEditable(): void {
    if (this.#submitted) throw new Error(`Order ${this.id} has been submitted and can no longer change`);
  }

  // ...getter, submitted, and submit() as before; the setter is gone
}
```

setter 被移除了，而不是被修复：它唯一的调用方想要的是移除一个商品行，而 `removeLine` 直接说出了这一点。

**第 4 到第 6 步：把调用方迁移到方法，然后保护 getter。**

```typescript
  get lines(): readonly LineItem[] {
    return [...this.#lines];
  }

  get totalCents(): number {
    return this.#lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
```

现在调用方要经过拥有者，而履约模块对它自己的副本进行排序：

```typescript
// cart-api.ts
order.addLine({ sku, quantity, unitPriceCents: catalog.priceOf(sku) });
order.removeLine(skuToRemove);

// promotions.ts: now fails loudly if the order was already submitted
if (!order.submitted && order.totalCents >= 10_000) {
  order.addLine({ sku: "GIFT-TOTE", quantity: 1, unitPriceCents: 0 });
}

// fulfillment.ts
const pickList = order.lines.toSorted((a, b) => a.sku.localeCompare(b.sku));
```

getter 返回一个新的数组，其类型为 `readonly LineItem[]`，所以像 `order.lines.push(...)` 这样的错误会在编译时失败，而通过类型转换去掉这个类型，也只会修改一个用完即弃的副本。`LineItem` 元素本身也是只读的，这很重要：如果调用方可以修改数组中一个元素的 `quantity`，那么只保护数组是不够的。如果你的元素是可变对象，也要封装它们，或者让它们成为[不可变对象](../不可变对象/)。

`Array.prototype.with` 和 `toSorted` 是 ES2023 新增的方法，它们返回新的数组，而不是修改原来的数组。它们让类内部的写时复制风格变得简洁，并给了客户端一种显而易见的、不会修改原数组的排序方式。

## 何时使用

- **当一个类从一个 getter 返回一个可变集合时。** 这几乎总是值得修复的，即使目前还没有调用方误用它。
- **当拥有者对它的元素有规则时。** 限制、唯一性、顺序，或者“在一次状态转换之后不得修改”，都需要每一次修改都经过拥有者。
- **当拥有者保存着关于集合的派生状态时。** 缓存的总额、索引或计数器，只有在拥有者看到每一次修改时才能保持正确。
- **当你发现别名缺陷时。** 一个“自己”发生变化的集合，通常正在通过别人持有的一个引用被修改。
- **当一个 setter 直接存储调用方的集合时。** 于是调用方和拥有者共享同一个数组，而任何一方都可以在另一方不知情的情况下修改它。

## 何时不使用

- **当集合已经是不可变的时。** 如果这个类从一个冻结的来源一次性构建出集合，并且从不修改它，那么一个 `readonly` 类型可能就是你所需要的全部。
- **当对象是一个普通的数据载体时。** 一个带有数组字段的[数据传输对象](../数据传输对象/)或 API 响应没有需要强制执行的规则；添加和移除方法只是繁文缛节。
- **当复制的代价可以测量出来是过高的时。** 一个在一个循环之中、每次调用都复制一个有 100,000 个元素的数组的 getter，可能会造成伤害。返回一个不进行复制的 `readonly` 视图，暴露一个迭代器，或者为热点路径提供有针对性的查询。先进行测量；大多数集合都很小。
- **当集合唯一的操作是读取时。** 如果在构造之后从来没有人修改这个集合，那么只靠只读的返回类型，就能在不添加新方法的情况下给你保护。
- **当你忍不住想要包装每一种集合操作时。** 给拥有者添加 `lineCount`、`firstLine` 和 `lineAt`，会重复数组的接口。返回一个只读视图，让调用方使用普通的方法。

## 相关模式

- [封装记录](../封装记录/)：针对记录的伙伴重构；先把它应用于拥有者，然后再封装它的集合。
- [封装变量](../封装变量/)：当集合还没有处于一个 getter 之后时的第一步。
- [可变数据](../可变数据/)：被暴露的集合所制造出的异味。
- [移除设值函数](../移除设值函数/)：移除那个让调用方可以换入一个共享引用的整个集合的 setter。
- [不可变对象](../不可变对象/)：让元素或整个集合可以在不复制的情况下被安全地交出去。
- [迭代器模式](../迭代器模式/)：一种提供遍历访问、却不暴露集合的结构或可供修改的内容的方式。
- [纯数据类](../纯数据类/)：通过普通的 getter 和 setter 暴露它们的集合的类，是这种异味的一种常见形式。
- [隐藏委托关系](../隐藏委托关系/)：一种相关的手法，用于客户端穿过拥有者、伸手进入集合的元素去做本应由拥有者来做的工作的情况。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 7 章涵盖了封装集合，包括在副本与只读代理之间的选择。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Encapsulate Collection”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/encapsulateCollection.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的条目，附有 Java 示例。
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。第 50 条“Make defensive copies when needed”。
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。聚合，其根控制着对其内部对象的所有修改。
- TypeScript Handbook，“Object Types”，包括 `ReadonlyArray` 和只读属性。<https://www.typescriptlang.org/docs/handbook/2/objects.html>
- MDN Web Docs，“Object.freeze()”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze>
- MDN Web Docs，“Array.prototype.toSorted()”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted>
