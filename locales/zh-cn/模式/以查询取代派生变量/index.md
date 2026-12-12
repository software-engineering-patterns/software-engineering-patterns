---
title: 以查询取代派生变量
slug: 以查询取代派生变量
category: refactorings
kind: refactoring
summary: 移除一个其值总是可以根据其他数据计算出来的被存储变量，改为按需计算它，使它永远不会失去同步。
aliases:
  - 以查询取代派生变量
  - Replace Derived Variable with Query
tags:
  - refactoring
  - mutable-data
  - data
  - consistency
related:
  - 以查询取代临时变量
  - 可变数据
  - 引入断言
  - 移除死代码
  - 函数组合成变换
  - 记忆化
  - 拆分变量
  - 封装变量
---
# 以查询取代派生变量

## 概要

以查询取代派生变量移除一个保存着一个你可以根据其他数据计算出来的值的字段或变量，并用一个执行这项计算的函数取代对它的每一次读取。一个每一个修改方法都必须记得更新的累计总数，变成了一个对商品求和的 getter。数据现在有了一个[单一事实来源](https://en.wikipedia.org/wiki/Single_source_of_truth)，而一整类“忘记更新总数”的缺陷消失了。Martin Fowler 在 *Refactoring* 第 2 版（2018 年）中关于组织数据的那一章加入了它。

## 动机

在普通的业务代码中，可变数据是缺陷最大的来源之一。每一次赋值都是一个程序状态可能变得不一致的地方，而一个值被赋值的地方越多，就越难对它进行推理。派生变量是带着一个转折的可变数据：它的正确值已经完全由其他数据所决定了，所以对它的每一次赋值都是多余的工作，只可能出错。

设想一个购物车类，它有一个 `items` 数组和一个 `totalCents` 字段。构造函数把总额设为零，`addItem` 加上它，`removeItem` 减去它，而 `changeQuantity` 按差额调整它。那就是三个必须与商品保持同步的地方，再加上将来有人添加的每一个方法。当一位同事在六个月后编写 `clear()`，重置了商品却没有重置总额时，没有任何东西会编译失败。客户只会看到一个价值 42 美元的空购物车。

Fowler 在 *Refactoring* 中的理由是，一项计算会让数据的含义变得明确，并消除被存储的值与来源不匹配的风险。一个名为 `totalCents`、函数体写着“数量乘以单价之和”的 getter，准确地告诉读者总额是什么。一个同名的字段只告诉读者，某个人在某个地方应该让它保持正确。

典型的信号：

- 一个每当另一个字段改变时，就被好几个方法“顺带”更新的字段。
- 诸如“修改这个列表时记得更新计数”之类的注释。
- 表现为一个汇总与细节不一致的缺陷：一个显示“3 条未读”的徽章，悬在一个只有两条未读消息的收件箱上方。
- 那些设置好一个对象之后，还必须设置它的派生字段、或者当它们忘记设置时就会失败的测试。
- 一般意义上的[可变数据](../可变数据/)异味，在那里你正试图缩小赋值的作用域和减少赋值的数量。

有一个重要的例外，Fowler 也指出了这一点。如果源数据是不可变的，那么在构造时计算一次的派生值就不会漂移，因为它所依赖的东西都不会改变。在那种情况下，把派生值保存在一个字段之中是无害的，有时还很有用。这项重构针对的是那些来源会不断变动的派生值。

## 做法

做法中的诀窍是，在你信任计算之前先证明它是正确的，方法是在两者都还存在的时候，使用一个断言来比较被存储的值和计算出来的值。

1. **找出变量被更新的每一个地方。** 使用你的编辑器的“查找所有引用”，并筛选出写入操作。如果这个变量是一个从类外部写入的公共字段，就先应用[封装变量](../封装变量/)，使每一次写入都经过一个地方。如果一个变量被用于不止一个目的，就使用[拆分变量](../拆分变量/)把它们分开。
2. **创建一个根据其来源计算这个值的函数。** 以这个值的含义为它命名，而不是以它的计算方式来命名。
3. **在变量被读取的每一个地方，使用[引入断言](../引入断言/)检查变量与计算是否一致。** 在 TypeScript 中，这可以是一个小小的 `assert` 辅助函数，或者 Node 的 `node:assert` 模块。
4. **运行测试。** 如果一个断言被触发了，你就发现了要么是你的计算中的一个错误，要么是一个被存储的值已经在漂移的现有缺陷。无论是哪一种，都要先停下来理解它，再继续进行。在这一步发现一个潜在的缺陷是很常见的，而它恰恰就是这项重构所消除的那种缺陷。
5. **用对新函数的调用取代这个变量的每一个读取方。** 如果你把计算做成了一个同名的 getter，许多读取方会自动改变。
6. **运行测试。**
7. **对变量的声明及其每一次更新应用[移除死代码](../移除死代码/)。** 再次运行测试。提交。

如果第 3 步中的断言在你临时发布的生产代码中被触发了，那也是有价值的信息，但更好的做法是把这整个序列保持在一个短命的分支之内，并依赖于测试。

## 示例

一个仓库系统追踪每一种商品在好几个货位中的库存。`StockLevel` 类保存着一个 `onHand` 字段，由各个库存移动方法在执行过程中更新。

```typescript
interface BinQuantity {
  binId: string;
  quantity: number;
}

export class StockLevel {
  private bins = new Map<string, number>();
  private onHand = 0; // must equal the sum of all bins

  constructor(readonly sku: string, initial: readonly BinQuantity[] = []) {
    for (const { binId, quantity } of initial) {
      this.bins.set(binId, quantity);
      this.onHand += quantity;
    }
  }

  receive(binId: string, quantity: number): void {
    this.bins.set(binId, (this.bins.get(binId) ?? 0) + quantity);
    this.onHand += quantity;
  }

  pick(binId: string, quantity: number): void {
    const current = this.bins.get(binId) ?? 0;
    if (quantity > current) throw new Error(`Bin ${binId} holds only ${current}`);
    this.bins.set(binId, current - quantity);
    this.onHand -= quantity;
  }

  transfer(fromBin: string, toBin: string, quantity: number): void {
    this.pick(fromBin, quantity);
    this.receive(toBin, quantity);
  }

  // Added later for cycle counts. Forgot to touch onHand.
  correctCount(binId: string, countedQuantity: number): void {
    this.bins.set(binId, countedQuantity);
  }

  get totalOnHand(): number {
    return this.onHand;
  }

  canFulfill(quantity: number): boolean {
    return this.onHand >= quantity;
  }
}
```

一旦你去寻找它，缺陷就是显而易见的：`correctCount` 修改了一个货位，却没有动 `onHand`。在一次循环盘点发现只有 3 件、而系统以为有 10 件之后，`canFulfill(8)` 仍然会说可以，于是一个订单被承诺了并不存在的库存。

**第 1 到第 3 步：找出更新，编写计算，并进行断言。** 更新发生在构造函数、`receive` 和 `pick` 之中（`transfer` 会经过这两个方法）。计算是对各个货位的求和。在修改任何读取方之前，在每一次读取处添加一个断言。

```typescript
import assert from "node:assert/strict";

export class StockLevel {
  // ...fields and mutators unchanged...

  private calculatedOnHand(): number {
    let sum = 0;
    for (const quantity of this.bins.values()) sum += quantity;
    return sum;
  }

  get totalOnHand(): number {
    assert.equal(this.onHand, this.calculatedOnHand());
    return this.onHand;
  }

  canFulfill(quantity: number): boolean {
    assert.equal(this.onHand, this.calculatedOnHand());
    return this.onHand >= quantity;
  }
}
```

**第 4 步：运行测试。** 如果测试套件中有一个先调用 `correctCount`、然后检查库存的用例，断言就会被触发，并暴露出漂移。如果没有，现在就是编写那个测试的好时机。它记录了你即将作为这项重构的一个副作用而修复的缺陷。严格来说，修复它改变了行为；在提交信息中说明这一点，使没有人会感到意外。

**第 5 到第 7 步：切换读取方，然后删除字段。** 一旦每一个读取方都使用计算，字段及其更新就成了死代码。

```typescript
interface BinQuantity {
  binId: string;
  quantity: number;
}

export class StockLevel {
  private readonly bins = new Map<string, number>();

  constructor(readonly sku: string, initial: readonly BinQuantity[] = []) {
    for (const { binId, quantity } of initial) this.bins.set(binId, quantity);
  }

  receive(binId: string, quantity: number): void {
    this.bins.set(binId, (this.bins.get(binId) ?? 0) + quantity);
  }

  pick(binId: string, quantity: number): void {
    const current = this.bins.get(binId) ?? 0;
    if (quantity > current) throw new Error(`Bin ${binId} holds only ${current}`);
    this.bins.set(binId, current - quantity);
  }

  transfer(fromBin: string, toBin: string, quantity: number): void {
    this.pick(fromBin, quantity);
    this.receive(toBin, quantity);
  }

  correctCount(binId: string, countedQuantity: number): void {
    this.bins.set(binId, countedQuantity);
  }

  get totalOnHand(): number {
    let sum = 0;
    for (const quantity of this.bins.values()) sum += quantity;
    return sum;
  }

  canFulfill(quantity: number): boolean {
    return this.totalOnHand >= quantity;
  }
}

// Usage
const level = new StockLevel("WIDGET-42", [
  { binId: "A-01", quantity: 6 },
  { binId: "B-07", quantity: 4 },
]);
level.transfer("A-01", "B-07", 2);
level.correctCount("B-07", 3); // cycle count found less than expected
console.log(level.totalOnHand); // 7
console.log(level.canFulfill(8)); // false
```

现在每一个修改方法只做一件事情。添加一种新的移动类型，例如 `scrap`（报废）或 `returnToVendor`（退回供应商），不会破坏总数，因为已经没有可以被破坏的总数了。这个类也更小了，而“在库”的含义被写在了一个 getter 之中。

### 一种变体：从不可变的输入派生

有时来源是一个在构造之后就永远不会改变的值，例如从存储中加载的一份发票快照。那么在构造函数中设置一次的派生字段是安全的：

```typescript
export class InvoiceSnapshot {
  readonly totalCents: number;

  constructor(readonly lines: readonly { amountCents: number }[]) {
    this.totalCents = lines.reduce((sum, line) => sum + line.amountCents, 0);
  }
}
```

借助 `readonly` 数组和字段，TypeScript 本身就会守护这个不变式。你可以不去动它，或者用[函数组合成变换](../函数组合成变换/)批量地产生这样的派生值，它会根据源数据构建一条被丰富的只读记录。

## 何时使用

- **当一个字段与它所汇总的数据被并行地维护时。** 总额、计数、诸如 `isEmpty` 或 `hasErrors` 之类的标志，以及镜像一个列表中最新条目的“最后更新”值。
- **当你已经见过、或者能够想象出一个汇总与细节不一致的缺陷时。** 在被存储的副本消失之前，那个缺陷会随着每一个新的修改方法而反复出现。
- **当好几个方法都包含着同样的“并且还要更新 X”这一行时。** 那种重复就是保存一个派生值的代价，在每一次写入时都要支付。
- **当你在一次更大的修改之前缩小可变状态的范围时**，例如让一个类成为不可变的，或者把它移过一个模块边界。
- **当计算相对于它被读取的频率来说很廉价时。** 在几乎所有的应用程序中，在每一次读取时对几十件商品求和都是可以忽略不计的。

## 何时不使用

- **当计算确实代价高昂、并且在一条热点路径上被读取时，**而一个性能分析器也证实了这一点。在每一次页面浏览时对一百万条账目求和是一笔真实的代价。那时就保留一个被存储的值，但让缓存变得明确：在一个地方计算它，在一个地方使它失效，并考虑以一个不可变的来源为键进行[记忆化](../记忆化/)，或者使用一个由缓存检查的版本计数器。
- **当源数据是不可变的时。** 一个根据无法改变的数据计算一次的值不会漂移。这项重构不会带来任何东西。
- **当这个“派生”值实际上是一份历史记录时。** 一个由应用交易而得出的账户余额，看起来可能是派生的，但如果旧的交易会根据某项策略被归档、修剪或更正，那么被存储的余额就本身成为了一个事实。不要用一个对你不再保留的数据进行的查询来取代它。
- **当来源位于另一个进程或服务之中时。** 在每一次读取时通过调用一个远程 API 来重新计算一个订单计数，是用一个一致性缺陷换来了延迟和可用性问题。在那里，一个带有清晰更新机制的、有意为之的缓存副本或反规范化副本，才是更好的设计。
- **当这个变量为了查询而被存储在一个数据库之中时。** 一个用于排序或索引的反规范化列，是一个持久化上的设计选择，而不是一个类层面上的变量。用数据库工具来处理它，例如计算列、触发器或[物化视图](../物化视图/)，而不是用这项重构。

## 逆向重构

Fowler 没有命名逆操作。反向的手法，即存储一个计算出来的值以避免重新计算它，就是缓存。当你需要它时，把它当作一项带有明确的失效方案的性能优化来对待，而不是当作一项重构，并保留计算，使你可以在测试中针对缓存进行断言。

## 相关模式

- [以查询取代临时变量](../以查询取代临时变量/)：在单个函数的作用域内的同一种思想，把一个局部变量变成一次调用。
- [可变数据](../可变数据/)：这项重构通过移除多余的赋值来减少的代码异味。
- [引入断言](../引入断言/)：在你删除被存储的值之前，证明计算与它相匹配的安全步骤。
- [移除死代码](../移除死代码/)：最后一步，删除字段及其更新。
- [封装变量](../封装变量/)：当派生值是从它的类之外被写入时的准备步骤。
- [拆分变量](../拆分变量/)：在决定其中任何一个是否是派生的之前，先解开一个被用于两个目的的变量。
- [函数组合成变换](../函数组合成变换/)：根据只读数据一次性计算出来的派生值的一个家。
- [记忆化](../记忆化/)：当计算代价高昂到无法重复进行时，一种有纪律的替代方案。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 9 章“Organizing Data”包含了以查询取代派生变量及其做法和示例。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Replace Derived Variable with Query”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/replaceDerivedVariableWithQuery.html>
- Martin Fowler，“Changes for the 2nd Edition of Refactoring”，martinfowler.com。列出了第 2 版中新增的重构手法。<https://martinfowler.com/articles/refactoring-2nd-changes.html>
- Bertrand Meyer，*Object-Oriented Software Construction*，第 2 版，Prentice Hall，1997 年。统一访问原则，它让一个被存储的字段可以在不改变调用方的情况下变成一个计算出来的查询。
- Michael C. Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。在修改一个类的状态处理之前让它处于测试之下。
- Wikipedia，“Single source of truth”。<https://en.wikipedia.org/wiki/Single_source_of_truth>
- Wikipedia，“Database normalization”。同样的不存储冗余数据的原则，应用于模式。<https://en.wikipedia.org/wiki/Database_normalization>
