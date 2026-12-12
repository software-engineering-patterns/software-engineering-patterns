---
title: 高阶函数
slug: 高阶函数
category: functional
kind: pattern
summary: 一个接受其他函数作为参数、或者返回一个函数作为其结果的函数，使行为可以像数据一样被传递和组装。
aliases:
  - 泛函（数学中）
  - Functional (in mathematics)
tags:
  - functional-programming
  - first-class-functions
  - abstraction
  - reuse
related:
  - 策略模式
  - 装饰器模式
  - 闭包
  - 函数组合
  - 偏应用
  - 柯里化
  - 折叠
  - 回调地狱
---
# 高阶函数

## 概要

一个高阶函数接受一个或多个函数作为参数，或者返回一个函数，或者两者兼有。它让你只编写一次计算的形态（遍历这些项、重试这次调用、为这个操作计时），并留下一个槽位，让调用方在其中插入具体的行为。`map`、`filter`、`reduce`、带有比较器的 `sort`，以及每一个返回另一个函数的包装版本的函数，都是高阶函数。

## 别名

在数学中，一个把函数映射到值的函数通常被称为泛函（functional），而一个把函数映射到函数的函数被称为算子（operator）。不要把它们中的任何一个与[函子](../函子/)混淆，后者是一个你可以在其上进行映射的类型，而不是一个函数。

## 意图

像普通参数对值进行抽象那样对行为进行抽象：把一个反复出现的控制结构捕获在一个地方，并让调用方以函数的形式提供变化的那一部分。

## 问题

一个库存服务必须回答好几个关于各个仓库库存的问题。哪些商品低于它们的再订货点？哪些是易腐的、并且在一周之内过期？哪些供应商延迟交货了？每一个问题都被编写为它自己的函数：

```typescript
function itemsBelowReorderPoint(items: StockItem[]): StockItem[] {
  const result: StockItem[] = [];
  for (const item of items) {
    if (item.onHand < item.reorderPoint) result.push(item);
  }
  return result;
}

function itemsExpiringSoon(items: StockItem[], now: Date): StockItem[] {
  const result: StockItem[] = [];
  for (const item of items) {
    if (item.expiresAt && item.expiresAt.getTime() - now.getTime() < 7 * 86_400_000) result.push(item);
  }
  return result;
}
// ...a dozen more, each with the same loop and a different "if"
```

循环、结果数组和 push 每一次都完全相同。只有条件不同。同样的重复也出现在对供应商 API 的调用周围：每一个调用点都有它自己手写的、延迟略有不同的重试循环，而只有其中一些记录了耗时。当有人修复了一个重试循环中的缺陷时，其他七个仍然保留着它。

重复的部分是一个控制结构，而大多数没有一等函数的语言都没有给你任何方式来命名一个带有空洞的控制结构。TypeScript 给了你这种方式。

## 背景与制约因素

- **控制结构会重复。** 迭代、过滤、累加、重试、缓存、计时以及包装在一个事务中，在整个代码库中反复出现，只有内部的步骤在变化。
- **在 TypeScript 中函数是值。** 它们可以像数字或对象那样被存储、传递和返回，这个性质被称为[一等函数](https://en.wikipedia.org/wiki/First-class_function)。
- **调用方了解具体细节；库了解结构。** 重试辅助函数不应当知道供应商的事情，而供应商客户端不应当重新实现重试。
- **间接性会损害可读性。** 每一个作为参数传递的函数，都是读者必须跟随的一次跳转。三层嵌套的回调比一个循环更难阅读。
- **类型必须保持精确。** 一个把类型擦除为 `any` 的高阶辅助函数，是用无声的缺陷来换取消除重复。

## 解决方案

编写一个其参数包括函数、或者其结果是一个函数的函数。高阶函数拥有固定的结构；函数参数提供变化的步骤。

两种形式几乎涵盖了所有的用法：

- **接受函数的函数。** `filter(items, predicate)`、`map(items, transform)`、`reduce(items, step, initial)`（一个[折叠](../折叠/)）、`sort(compare)`、带有一个处理器的事件订阅以及 `withTransaction(db, work)`。调用方提供行为；高阶函数决定何时调用它以及调用多少次。
- **返回函数的函数。** `withRetry(fn)`、`memoize(fn)`、`debounce(fn, ms)`，以及诸如 `isOlderThan(days)` 之类根据配置构建一个谓词的工厂。被返回的函数通常通过一个[闭包](../闭包/)记住它的配置。

参与者有：

- **高阶函数**：实现可重用的结构，并声明它所期望或返回的函数的类型。
- **函数参数**（通常被称为回调，或者在排序中被称为比较器）：实现变化的步骤，仅此而已。
- **被返回的函数**：一个包装或特化输入的新函数，具有相同或相关的签名。
- **调用方**：挑选函数参数并使用结果。

一个有用的测试：如果你删除了函数参数，剩下的东西会是一个有名字的、可重用的思想吗？`retry`、`filter` 和 `time` 能通过。一个接受三个回调并依次调用它们的“辅助函数”通常不能。

## 结构

```mermaid
flowchart LR
    Caller -- "items, predicate" --> Filter["filter (higher-order)"]
    Filter -- "calls once per item" --> Pred["predicate (function argument)"]
    Pred -- "boolean" --> Filter
    Filter -- "matching items" --> Caller
    Caller -- "fetchQuote" --> Retry["withRetry (higher-order)"]
    Retry -- "returns" --> Wrapped["retryingFetchQuote (new function)"]
```

上半部分展示了一个接受函数的高阶函数：`filter` 运行循环，并为每一项调用谓词。下半部分展示了一个返回函数的高阶函数：`withRetry` 接收 `fetchQuote`，并交还一个具有相同签名、增加了重试行为的新函数。在这两种情况下，调用方都从不重写结构。

## 示例

库存问题坍缩为一次带有小的、有名字的谓词的 `filter` 调用。谓词工厂本身就是高阶的：它们接受配置并返回一个函数。

```typescript
interface StockItem {
  readonly sku: string;
  readonly warehouse: string;
  readonly onHand: number;
  readonly reorderPoint: number;
  readonly expiresAt?: Date;
  readonly supplierId: string;
}

type Predicate<T> = (value: T) => boolean;

const belowReorderPoint: Predicate<StockItem> = (item) => item.onHand < item.reorderPoint;

const expiresWithin =
  (days: number, now: Date): Predicate<StockItem> =>
  (item) =>
    item.expiresAt !== undefined && item.expiresAt.getTime() - now.getTime() < days * 86_400_000;

const inWarehouse =
  (code: string): Predicate<StockItem> =>
  (item) =>
    item.warehouse === code;

// Higher-order combinators that build predicates from predicates.
const allOf =
  <T>(...predicates: Predicate<T>[]): Predicate<T> =>
  (value) =>
    predicates.every((p) => p(value));

const not =
  <T>(predicate: Predicate<T>): Predicate<T> =>
  (value) =>
    !predicate(value);
```

现在这些问题读起来就像业务方提出它们时那样：

```typescript
const stock: StockItem[] = await loadStock();
const now = new Date();

const reorderInDenver = stock.filter(allOf(belowReorderPoint, inWarehouse("DEN-1")));
const clearanceCandidates = stock.filter(allOf(expiresWithin(7, now), not(belowReorderPoint)));
const unitsBySupplier = stock.reduce<Map<string, number>>(
  (totals, item) => totals.set(item.supplierId, (totals.get(item.supplierId) ?? 0) + item.onHand),
  new Map(),
);

declare function loadStock(): Promise<StockItem[]>;
```

问题的后半部分，即重复的重试循环，需要一个返回函数的函数。`withRetry` 接受任何异步函数，并交还一个具有相同参数和返回类型的函数：

```typescript
interface RetryOptions {
  attempts: number;
  baseDelayMs: number;
  shouldRetry?: (error: unknown) => boolean;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function withRetry<Args extends unknown[], R>(
  fn: (...args: Args) => Promise<R>,
  { attempts, baseDelayMs, shouldRetry = () => true }: RetryOptions,
): (...args: Args) => Promise<R> {
  return async (...args: Args): Promise<R> => {
    let lastError: unknown;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        return await fn(...args);
      } catch (error) {
        lastError = error;
        if (attempt === attempts || !shouldRetry(error)) break;
        await sleep(baseDelayMs * 2 ** (attempt - 1));
      }
    }
    throw lastError;
  };
}

export function withTiming<Args extends unknown[], R>(
  name: string,
  fn: (...args: Args) => Promise<R>,
  record: (name: string, ms: number) => void,
): (...args: Args) => Promise<R> {
  return async (...args: Args): Promise<R> => {
    const started = performance.now();
    try {
      return await fn(...args);
    } finally {
      record(name, performance.now() - started);
    }
  };
}
```

现在每一个关注点的包装只需要一行，而类型会顺畅地传递：`getQuote` 仍然接受一个供应商 ID 和一个 SKU 列表，并且仍然返回一个 `Promise<SupplierQuote>`。

```typescript
interface SupplierQuote { supplierId: string; unitCostCents: Record<string, number>; leadTimeDays: number }

async function fetchQuote(supplierId: string, skus: readonly string[]): Promise<SupplierQuote> {
  const response = await fetch(`https://suppliers.example.com/${supplierId}/quotes`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ skus }),
    signal: AbortSignal.timeout(3_000),
  });
  if (!response.ok) throw new Error(`quote request failed: ${response.status}`);
  return (await response.json()) as SupplierQuote;
}

const getQuote = withTiming(
  "supplier.quote",
  withRetry(fetchQuote, { attempts: 3, baseDelayMs: 200 }),
  (name, ms) => console.info(`${name} took ${ms.toFixed(0)} ms`),
);

const quote = await getQuote("SUP-42", reorderInDenver.map((item) => item.sku));
```

泛型签名很重要。带有剩余参数的 `Args extends unknown[]` 保留了被包装函数的参数列表，所以一个传入了错误参数类型的调用方会在调用点得到一个编译错误，而不是一个运行时的意外。

## 何时使用

- 好几个函数共享一个循环、遍历或控制流，只在一个步骤上有所不同：使用 `map`、`filter`、`reduce`、`find`、`some`、`every`，或者编写你自己的遍历。
- 你需要在调用周围加上横切的行为（重试、计时、缓存、授权检查、事务），而不编辑每一个调用点。
- 选择规则来自配置，并且可以被表示为在运行时组合起来的小的谓词或比较器。
- 一个库或框架必须在恰当的时刻调用用户代码：事件处理器、中间件、生命周期钩子、测试夹具。
- 一个单方法的接口仅仅是为了承载一种行为而存在；一个函数类型是[策略模式](../策略模式/)更轻量的等价物。

## 何时不使用

- “变化的步骤”就是整个函数。把一个回调传给一个除了调用它之外什么也不做的辅助函数，是没有抽象的间接。
- 回调嵌套好几层来对异步工作进行排序。那是[回调地狱](../回调地狱/)；改为使用 `async`/`await`。
- 行为需要好几个相关的操作、它自己的状态，或者一个你可以检查的身份。一个实现了一个接口的对象（一个经典的策略或[装饰器模式](../装饰器模式/)）比一堆松散的函数更清晰。
- 一个普通的循环更清晰。一个带有提前 `break` 和两个累加器的 `for` 循环，读起来常常比一个构建元组的 `reduce` 更好。
- 性能关键的内层循环，其中性能分析表明调用开销或者链式的 `map` 和 `filter` 产生的中间数组是有影响的。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 消除了重复的控制结构；修复落在一个地方 | 增加了间接性：运行的代码是被传进来的，而不是内联编写的 |
| 行为可以在运行时被配置和组合 | 栈跟踪会显示匿名的箭头函数和包装器帧 |
| 小的谓词和转换易于命名和测试 | 过度使用会产生密集的、取巧的链条，很少有队友能读懂 |
| 包装器在不触及调用点的情况下增加了横切关注点 | 包装器的泛型类型很棘手，很容易出现微妙的错误 |
| 符合 JavaScript 数组和 promise 的内置词汇 | 链式的数组方法会分配中间数组 |

核心矛盾在于抽象与局部性之间。一个高阶函数让你可以命名一个模式并重用它，当这个模式反复出现并且有着微妙的边界情况时，比如重试，这是一个很大的收获。它也会把一部分逻辑移出视线，当一个读者为了理解一行代码而必须在五个小函数之间跳来跳去时，这就是一种损失。当函数参数编码了业务规则时就给它们命名，让匿名的 lambda 保持简短，并在抽象的名字不如它所取代的代码清晰时停止提取。

## 实现要点

- **保留类型。** 为包装器使用带有 `Args extends unknown[]` 和剩余参数的泛型，并给谓词和比较器类型起诸如 `Predicate<T>` 之类的名字，使签名保持可读。
- **注意 `this`。** 把一个方法作为回调传递（`items.map(service.format)`）会丢失它的 `this` 绑定。使用一个箭头函数或 `bind`，或者把方法编写为箭头函数属性。
- **当心额外的参数。** `Array.prototype.map` 传递的是 `(value, index, array)`。`["1", "2", "3"].map(parseInt)` 返回 `[1, NaN, NaN]`，因为 `parseInt` 把索引读作了基数。对那些可选参数可能会发生冲突的回调进行包装。
- **尽可能让函数参数保持纯粹。** 带有一个纯转换的 `map` 易于推理；带有一个写入数据库的转换的 `map` 是一个伪装起来的循环，应当被写成一个循环。
- **为包装层命名。** `withRetry(withTiming(...))` 要从内向外阅读。用一个辅助函数来组合包装器，如[函数组合](../函数组合/)中所描述的那样，或者以一个顺序清晰的列表来应用它们。
- **分别测试各个部分。** 用一个先失败两次然后成功的伪造函数来测试 `withRetry`，并把谓词当作值的普通函数来测试。

## 已知应用

- JavaScript 的 `Array.prototype.map`、`filter`、`reduce`、`find` 和 `sort`，以及 `Promise.prototype.then`。
- Express 和 Koa 的中间件：接收一个请求处理器链、并决定是否以及何时调用下一个处理器的函数。
- React 的高阶组件，即接受一个组件并返回一个增强组件的函数，以及接受回调的钩子。
- Lodash 和 Ramda，主要由诸如 `debounce`、`throttle`、`memoize` 和 `partial` 之类的高阶工具组成的库。
- Java 的 `java.util.stream` API 和 C# 的 LINQ，它们把 `map`/`filter`/`reduce` 风格的操作带到了主流的面向对象语言中。
- Lisp 的 `mapcar`，以及 *Structure and Interpretation of Computer Programs* 中许多的高阶过程，它们让这个思想成为了教学中的一个主要内容。

## 相关模式

- [策略模式](../策略模式/)：一个接受函数的高阶函数，就是没有接口和类的策略模式。
- [装饰器模式](../装饰器模式/)：一个包装并返回一个函数的函数，例如 `withRetry`，是装饰器模式的函数式形式。
- [闭包](../闭包/)：被返回的函数通过闭包捕获它们的配置来记住它。
- [函数组合](../函数组合/)：一个把函数组合成一条管道的高阶操作。
- [偏应用](../偏应用/)和[柯里化](../柯里化/)：根据通用的函数产生特化函数的高阶技术。
- [折叠](../折叠/)：最通用的高阶遍历；`map` 和 `filter` 都可以被写成折叠。
- [回调地狱](../回调地狱/)：当回调被用来对异步工作进行排序时所发生的事情。

## 参考文献与延伸阅读

- Wikipedia，“Higher-order function”。<https://en.wikipedia.org/wiki/Higher-order_function>
- Harold Abelson 和 Gerald Jay Sussman 与 Julie Sussman，*Structure and Interpretation of Computer Programs*，第 2 版，MIT Press，1996 年。第 1.3 节“Formulating Abstractions with Higher-Order Procedures”。<https://en.wikipedia.org/wiki/Structure_and_Interpretation_of_Computer_Programs>
- John Hughes，“Why Functional Programming Matters”，*The Computer Journal* 32(2)，1989 年。论证了高阶函数和惰性求值是让模块化程序成为可能的粘合剂。<https://doi.org/10.1093/comjnl/32.2.98>
- Peter Norvig，“Design Patterns in Dynamic Languages”，1996 年。展示了一等函数如何取代好几个面向对象的模式。<https://norvig.com/design-patterns/>
- Kyle Simpson，*Functional-Light JavaScript*，2017 年。<https://github.com/getify/Functional-Light-JS>
- Luis Atencio，*Functional Programming in JavaScript*，Manning，2016 年。<https://www.manning.com/books/functional-programming-in-javascript>
- Miran Lipovača，*Learn You a Haskell for Great Good!*，No Starch Press，2011 年。“Higher-Order Functions”一章。
- TypeScript 手册，“More on Functions”。<https://www.typescriptlang.org/docs/handbook/2/functions.html>
- Wikipedia，“Map (higher-order function)”和“Fold (higher-order function)”。<https://en.wikipedia.org/wiki/Map_(higher-order_function)> 和 <https://en.wikipedia.org/wiki/Fold_(higher-order_function)>
