---
title: 以管道取代循环
slug: 以管道取代循环
category: refactorings
kind: refactoring
summary: 把一个对集合进行过滤、转换和累积的循环，重写为一串集合操作，例如 filter、map 和 reduce。
aliases:
  - 以管道取代循环
  - 以集合管道取代循环
  - Replace Loop with Collection Pipeline
tags:
  - refactoring
  - loops
  - functional-programming
  - collections
related:
  - 拆分循环
  - 循环语句
  - 高阶函数
  - 纯函数
  - 提炼函数
  - 惰性求值
  - 管道与过滤器
  - 可变数据
---
# 以管道取代循环

## 概要

以管道取代循环把一个遍历集合的命令式循环，变成一串操作，其中每一个都接收一个集合并返回一个新的集合：`filter` 用于丢弃元素，`map` 用于转换它们，`flatMap` 用于展开它们，`reduce` 用于把它们折叠为一个单一的值。Martin Fowler 把这样一串操作称为集合管道。管道从上到下读起来，是对数据发生了什么的描述，而不是对一个索引如何遍历它的描述。在 TypeScript 中，语言内置的数组方法和[高阶函数](https://en.wikipedia.org/wiki/Higher-order_function)让这项重构变得廉价而地道。

## 动机

循环是处理集合最古老的方式，而且它们很灵活：任何事情都可以在循环体中发生。这种灵活性正是问题所在。要理解一个循环，你要阅读整个循环体，追踪它接触的每一个变量，并弄清楚哪一个 `continue` 跳过了哪些元素。循环说的是如何做；而你必须重建出做的是什么。

一条管道把“做什么”放在了表面上。比较一下“对于每一个订单，如果它被取消了就跳过，如果它低于阈值就跳过，否则把它的客户 ID 推入一个列表”与 `orders.filter(isActive).filter(isLarge).map(o => o.customerId)`。每一个阶段都只有一份工作，它的名称说出了那份工作是什么，而数据朝一个方向流动。Fowler 的第 2 版正是出于这个原因把[循环语句](../循环语句/)列为一种代码异味：在一门拥有一等函数的语言中，一个朴素的循环常常是一次错失了说出本意的机会。

除了阅读之外，还有一些实际的好处：

- **更少的可变变量。** 一个循环通常需要一个用 `let` 声明的累加器，或者一个它不断推入元素的数组。一条管道以一个表达式的形式产生它的结果，所以结果可以是一个 `const`。这消除了[可变数据](../可变数据/)之下所描述的那些缺陷的一个来源。
- **可组合的阶段。** 每一个谓词或转换都是一个你可以命名、测试和复用的小函数。补货作业和仪表盘都可以使用 `isLowOnStock`。
- **更容易修改。** 添加一个阶段，例如“同时排除已停产的商品”，只是插入一行代码，而不是在循环体中再埋进一个 `if`。
- **类型推断。** TypeScript 会在每一个阶段中追踪元素类型，而传给 `filter` 的类型守卫谓词会为其后的阶段收窄元素类型。

在它于 *Refactoring* 第 2 版中成为一项具名的重构之前，Fowler 在他 2015 年的文章“Refactoring with Loops and Collection Pipelines”中探讨了这一点。这个思想比两者都更古老：Unix shell 的[管道](https://en.wikipedia.org/wiki/Pipeline_(software))、Smalltalk 的集合协议以及 Lisp 的序列函数，都把计算表达为对一个值流的一系列变换。

不要把它与[管道与过滤器](../管道与过滤器/)相混淆，后者是一种架构模式，用于连接独立的处理组件（常常跨越进程），在它们之间使用队列或流。以管道取代循环在单个函数之内、作用于一个内存中的集合。

## 做法

1. **确保循环只做一件事情。** 如果它累积了好几个结果，就先应用[拆分循环](../拆分循环/)。一条管道表达的是一项计算。
2. **为管道的输入创建一个变量。** 通常这是循环所迭代的集合。如果循环迭代的是别的东西，比如一个索引范围或者一个字符串的各行，就从一个产生数组的表达式开始（`text.split("\n")`、`Array.from({ length: n }, (_, i) => i)`）。
3. **从顶部开始，把循环体的每一部分移进一个管道阶段之中。** 一个带有 `continue` 的守卫，变成一个带有相反条件的 `filter`。对一个新值的计算变成一个 `map`。一个为每一个元素产生好几个值的嵌套循环变成一个 `flatMap`。每一个阶段之后都运行测试。
4. **取代累积。** 一旦 `map` 产生了值，`result.push(x)` 就消失了。一个累计总数变成一个 `reduce`，或者当有合适的专用操作时，变成诸如 `some`、`every`、`find` 或 `length` 之类的操作。
5. **把管道赋给结果变量，并删除循环。** 让结果成为 `const`。
6. **提炼那些不一目了然的阶段并为它们命名。** 一个超过一两行的 lambda 应当变成一个具名的函数。运行测试。

## 示例

一个仓库服务生成一份补货清单：在一个给定的仓库中，已经降到其补货点以下的 SKU（库存单位），忽略已停产的商品，附上需要订购的数量，并按紧急程度排序。下面是循环版本：

```typescript
interface StockRecord {
  sku: string;
  warehouseId: string;
  onHand: number;
  reorderPoint: number;
  targetLevel: number;
  discontinued: boolean;
  supplierIds: string[];
}

interface ReorderLine {
  sku: string;
  quantity: number;
  coverage: number; // fraction of the reorder point still on hand
  supplierId: string;
}

export function buildReorderList(stock: readonly StockRecord[], warehouseId: string): ReorderLine[] {
  const result: ReorderLine[] = [];
  for (let i = 0; i < stock.length; i++) {
    const record = stock[i];
    if (record.warehouseId !== warehouseId) continue;
    if (record.discontinued) continue;
    if (record.onHand >= record.reorderPoint) continue;
    if (record.supplierIds.length === 0) continue;
    result.push({
      sku: record.sku,
      quantity: record.targetLevel - record.onHand,
      coverage: record.onHand / record.reorderPoint,
      supplierId: record.supplierIds[0],
    });
  }
  result.sort((a, b) => a.coverage - b.coverage);
  return result;
}
```

如果在 `tsconfig.json` 中启用了 `noUncheckedIndexedAccess`，那么 `stock[i]` 和 `record.supplierIds[0]` 的类型也会是 `... | undefined`，这是又一个更喜欢迭代而不是索引的小理由。

这个循环只做一件事情，所以没有什么需要拆分的。一个阶段一个阶段地转换它。

**第 1 步：开始管道，并转换第一个守卫。** 当仓库不同时进行 `continue`，变成当仓库匹配时进行 `filter`。

```typescript
const candidates = stock.filter((r) => r.warehouseId === warehouseId);
for (const record of candidates) {
  // remaining guards and push unchanged
}
```

**第 2 步：转换剩下的守卫。** 每一个 `continue` 都变成另一个 `filter`。每一个之后都运行测试。

**第 3 步：用一个 `map` 取代 `push`，并处理排序。** `map` 产生的数组是新的，所以对它排序不会影响调用方的数据。在 ES2023 的 `lib` 设置下，`toSorted` 让这一点变得明确。

在为那些承载着领域规则的谓词命名之后，结果是：

```typescript
const isAt = (warehouseId: string) => (r: StockRecord) => r.warehouseId === warehouseId;
const isActive = (r: StockRecord) => !r.discontinued;
const isBelowReorderPoint = (r: StockRecord) => r.onHand < r.reorderPoint;

type SourcedStock = StockRecord & { supplierIds: [string, ...string[]] };
const hasSupplier = (r: StockRecord): r is SourcedStock => r.supplierIds.length > 0;

const toReorderLine = (r: SourcedStock): ReorderLine => ({
  sku: r.sku,
  quantity: r.targetLevel - r.onHand,
  coverage: r.onHand / r.reorderPoint,
  supplierId: r.supplierIds[0],
});

export function buildReorderList(stock: readonly StockRecord[], warehouseId: string): ReorderLine[] {
  return stock
    .filter(isAt(warehouseId))
    .filter(isActive)
    .filter(isBelowReorderPoint)
    .filter(hasSupplier)
    .map(toReorderLine)
    .toSorted((a, b) => a.coverage - b.coverage);
}

// Usage
const lines = buildReorderList(
  [
    { sku: "TEA-07", warehouseId: "BER-1", onHand: 4, reorderPoint: 20, targetLevel: 60, discontinued: false, supplierIds: ["SUP-3"] },
    { sku: "MUG-02", warehouseId: "BER-1", onHand: 15, reorderPoint: 25, targetLevel: 80, discontinued: false, supplierIds: ["SUP-1"] },
    { sku: "OLD-99", warehouseId: "BER-1", onHand: 0, reorderPoint: 10, targetLevel: 10, discontinued: true, supplierIds: ["SUP-1"] },
  ],
  "BER-1",
);
console.log(lines.map((l) => `${l.sku}: ${l.quantity}`)); // ["TEA-07: 56", "MUG-02: 65"]
```

函数体现在以一个人会解释它的顺序陈述了业务规则。有两个细节值得一提。`hasSupplier` 是一个类型守卫，所以在那个阶段之后，TypeScript 知道每一条记录都至少有一个供应商，于是即使开启了 `noUncheckedIndexedAccess`，`toReorderLine` 也可以把 `supplierIds[0]` 当作一个 `string` 来读取。而且每一个谓词都是一个[纯函数](../纯函数/)，所以“低于补货点”这条规则只需要一个对象字面量就能测试。

四次独立的 `filter` 调用各自都会创建一个中间数组。对于几千条库存记录，这个代价可以忽略不计。如果这段代码在一条热点路径上处理数百万行数据，你可以把这些谓词合并到一个 `filter` 之中，或者使用在 ECMAScript 2025 中被标准化的迭代器辅助方法（`stock.values().filter(...).map(...)`），它们会惰性地一次处理一个元素，而不会产生中间数组。在求助于其中任何一种之前，先进行测量。

## 何时使用

- **当一个循环对一个集合进行过滤、转换或累积，而循环体主要是守卫和推入操作时。** 这是经典的形态，它几乎可以逐行转换。
- **当一个循环的结果是在一个可变的累加器中逐步构建出来的时。** 把它变成一个表达式，可以让结果成为 `const`，并消除一类顺序上的缺陷。
- **当同样的过滤或映射逻辑出现在好几个循环之中时。** 为谓词命名一次，然后在每一条管道中使用它。
- **当一个循环因为新的条件不断堆积在循环体中而难以修改时。** 一条管道让每一个条件都成为一个独立的、可插入的阶段。
- **当你希望类型收窄贯穿整个计算时。** `filter` 中的类型守卫谓词会为每一个后续阶段收窄元素类型。
- **在拆分循环之后。** 一旦每一个循环只计算一个值，它们之中的大多数都会变成一两个阶段的管道。

## 何时不使用

- **当循环需要带着复杂状态的提前退出时。** 找到第一个满足某个条件的元素很容易（`find`、`some`）。当一个累计总数越过一个阈值时停止，或者当两个条件跨越多次迭代相互作用时停止，作为一条管道来写会很别扭，而作为一个循环常常更清晰。
- **当每一次迭代都执行顺序的异步工作时。** `for (const x of xs) await process(x)` 一次运行一个。`xs.map(async ...)` 会同时启动所有的工作，而带有一个异步回调的 `forEach` 根本不会等待。一个循环是表达顺序等待的诚实方式；要进行受控的并发，就使用一个专门的辅助函数，而不是一条光秃秃的管道。
- **当 reduce 会比循环更难阅读时。** 一个带有一个复杂的累加器对象、并且回调内部有好几个分支的 `reduce`，是一个乔装打扮的循环。保留循环，或者进一步拆分计算。
- **当性能分析表明中间数组确实有影响时。** 在遍历非常大的数组的紧密路径中，一个单一的循环可能会明显更快，分配也更少。保留循环，给它起个好名字，并留下一条指向测量结果的注释。
- **当循环体的存在主要是为了副作用时。** 给每一位客户发送一封电子邮件是一个循环，而不是一条管道。为了效果而使用 `map` 并丢弃结果会让读者困惑。把带有效果的迭代保留为 `for...of`，最好是在一条管道选出了要对哪些元素采取行动之后。
- **当你的团队还不能流畅地阅读管道时。** 这很少是一个持久的理由，因为数组方法是标准的 JavaScript，但一长串巧妙的无点风格的阶段，可能会让那些本来能看懂一个循环的读者迷失方向。优先使用具名的谓词，而不是密集的内联 lambda。

## 逆向重构

Fowler 没有命名逆操作，不过你总是可以用一个循环取代一条管道。出于上面列出的理由这样做：经过测量的性能、复杂的提前退出，或者顺序的异步工作。当你这样做时，把谓词保留为具名的函数，并从循环体中调用它们。

## 相关模式

- [拆分循环](../拆分循环/)：通常的第一步，使每一个循环在你转换它之前只计算一个结果。
- [循环语句](../循环语句/)：这项重构所处理的代码异味。
- [高阶函数](../高阶函数/)：管道阶段所建立于其上的语言特性。
- [纯函数](../纯函数/)：当谓词和变换没有副作用时，管道阶段工作得最好。
- [提炼函数](../提炼函数/)：为不简单的阶段命名，使管道读起来像一个句子。
- [惰性求值](../惰性求值/)：基于迭代器的管道按需处理元素，而不是构建中间数组。
- [管道与过滤器](../管道与过滤器/)：在组件和进程层面上有着同样形态的架构模式。
- [可变数据](../可变数据/)：管道消除了循环通常需要的可变累加器。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 8 章“Moving Features”描述了以管道取代循环。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Replace Loop with Pipeline”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/replaceLoopWithPipeline.html>
- Martin Fowler，“Collection Pipeline”，martinfowler.com，2015 年。定义了集合管道，并考察了它在各种语言中的形式。<https://martinfowler.com/articles/collection-pipeline/>
- Martin Fowler，“Refactoring with Loops and Collection Pipelines”，martinfowler.com，2015 年。一系列从循环到管道的转换实例。<https://martinfowler.com/articles/refactoring-pipelines.html>
- MDN Web Docs，“Array”。`filter`、`map`、`flatMap`、`reduce`、`toSorted` 及相关方法的参考文档。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array>
- MDN Web Docs，“Iterator”。允许构建惰性管道的迭代器辅助方法的参考文档。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Iterator>
- Harold Abelson 和 Gerald Jay Sussman，与 Julie Sussman 合著，*Structure and Interpretation of Computer Programs*，第 2 版，MIT Press，1996 年。第 2.2.3 节把序列作为约定的接口来介绍，这正是集合管道背后的思想。
- Wikipedia，“Pipeline (software)”。<https://en.wikipedia.org/wiki/Pipeline_(software)>
