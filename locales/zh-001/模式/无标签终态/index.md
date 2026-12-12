---
title: 无标签终态
slug: 无标签终态
category: functional
kind: pattern
summary: 针对一个其结果类型是一个参数的、抽象的操作接口编写业务逻辑，使每一个解释器都可以选择运行程序意味着什么。
aliases:
  - 终态无标签
  - 终态编码
  - 带类型的终态解释器
  - Finally Tagless
  - Final Encoding
  - Typed Final Interpreter
tags:
  - effects
  - interpreters
  - domain-specific-languages
  - type-classes
related:
  - 自由单子
  - 解释器模式
  - 单子
  - 依赖注入
  - 函数式核心-命令式外壳
  - 策略模式
  - 测试替身
---
# 无标签终态

## 概要

无标签终态把一组领域操作描述为一个接口（一个“代数”），它的返回类型被包装在一个抽象的类型构造器中，并把业务逻辑编写为在那个构造器上泛型的函数。每一个具体的解释器都会确定这个构造器：一个让每一个操作都成为一个 `Promise`，另一个让它成为一个用于测试的纯状态转换，还有一个让它成为一个用于美化打印的字符串。程序从不会被转变为一个数据结构；它是一个等待着一个解释器的函数。

## 别名

终态无标签（finally tagless）、终态编码（final encoding）、带类型的终态解释器（typed final interpreter）。在 Scala 和 Haskell 的应用程序代码中，它常常被称为“无标签终态风格”，或者简单地称为“MTL 风格”，得名于 Haskell 的 `mtl` 库，其类型类遵循同样的形态。

## 意图

让一段业务逻辑在好几种解释之下运行，每一种解释都由类型系统检查，而无需构建一个中间的数据结构，也无需让逻辑受限于任何特定的效果类型。

## 问题

以[自由单子](../自由单子/)中使用的同一个订单预留逻辑为例：查找库存，在足够时预留，否则记录一笔缺货订单，并记录结果。你希望它在生产环境中针对一个返回 promise 的库存服务运行，并在测试中作为一个快速的、确定性的、纯粹的计算运行，没有事件循环。你还想要一个“描述”模式，为审计跟踪打印出代码将会做什么。

使用一个普通的被注入的接口时，每一个操作都返回 `Promise<T>`，所以测试版本仍然必须是异步的，而描述版本必须伪造 promise。使用一个自由单子时，你可以以任何你喜欢的方式解释程序，但你要为每一次调用构建并遍历一棵由指令对象组成的树，为每一条指令编写一个映射函数，并且当你想要把库存操作与比如一个支付指令集混合在一起时会举步维艰。

你想要解释上的灵活性，但带有更少的机制。

## 背景与制约因素

- **效果类型应当是一个选择，而不是一个既定事实。** 生产环境想要 promise，测试想要同步的纯值，分析想要的则是完全不同的东西。
- **跨解释器的类型安全。** 每一个解释器都应当被编译器强制以正确的类型实现每一个操作。
- **能力的组合。** 一个需要库存和支付的函数应当在它的签名中说明这一点，仅此而已。
- **性能。** 像自由单子那样为每一个步骤分配一个数据结构，是你宁愿避免的开销。
- **语言支持各不相同。** 无标签终态依赖于对一个类型构造器（`F<_>`）进行抽象。Haskell 和 Scala 直接支持这一点。TypeScript 则需要一种编码。
- **可读性。** 高度泛型的签名会吓到新来者。过多的抽象可能会埋没一个简单的工作流。

## 解决方案

不是使用一个由指令组成的数据类型（自由单子所使用的“初始”编码），而是声明一个由操作组成的接口：“终态”编码。用一个类型构造器 `F` 对它进行参数化，使一个返回数字的操作的类型为 `F<number>`。业务逻辑接受这个代数，再加上一个针对 `F` 的[单子](../单子/)实例来对步骤进行排序，并返回 `F<Result>`。它永远不会知道 `F` 是什么。

这个名字来自 Carette、Kiselyov 和 Shan，他们使用这种技术为嵌入式语言编写带类型的解释器，而不需要在一个数据结构中区分各种情况的运行时“标签”。接口的方法就是语言的构造器；实现这个接口就是编写一个解释器。

参与者有：

- **代数**：一个诸如 `Inventory<F>` 之类的接口，每个领域操作一个方法，每一个都返回 `F<T>`。
- **排序能力**：一个 `Monad<F>`（`of` 和 `flatMap`），使程序可以串联相互依赖的步骤。
- **程序**：一个在 `F` 上泛型的函数，它只使用代数和单子。
- **解释器**：针对一个所选择的 `F` 的代数和单子的具体实现，例如 `Promise`、一个纯状态函数或者一个常量字符串。

与对一个普通接口进行[依赖注入](../依赖注入/)相比，区别在于*返回类型*也是抽象的，所以解释器可以自由地选择一种完全不同的计算概念。与[策略模式](../策略模式/)相比，这里的“策略”是一整门由操作组成的语言，在程序的边缘处一次性地选定。

## 结构

```mermaid
classDiagram
    class Inventory~F~ {
        <<interface>>
        stockLevel(sku) F~number~
        reserve(sku, qty) F~string~
        log(message) F~void~
    }
    class Monad~F~ {
        <<interface>>
        of(a) F~A~
        flatMap(fa, f) F~B~
    }
    class reserveLine~F~ {
        <<function>>
    }
    class PromiseInterpreter
    class StateInterpreter
    reserveLine ..> Inventory : uses
    reserveLine ..> Monad : uses
    PromiseInterpreter ..|> Inventory : F = Promise
    StateInterpreter ..|> Inventory : F = State
```

程序只依赖于两个接口，别无其他。在应用程序的边缘处，你挑选一个解释器，它确定了 `F`，然后用它来调用程序。结果是那个解释器世界中的一个 `F<Result>`：在生产环境中是一个你去等待的 promise，在测试中是一个你应用于一个初始状态的函数。

## 示例

TypeScript 无法直接写出 `F<_>`，所以这个示例使用了一种小而知名的高阶类型编码：一个带有一个引用了 `this["A"]` 的 `type` 字段的接口。诸如 Effect 之类的库使用同样的技巧。

```typescript
// Minimal higher-kinded type encoding.
interface HKT { readonly A: unknown; readonly type: unknown }
type Kind<F extends HKT, A> = (F & { readonly A: A })["type"];

interface Monad<F extends HKT> {
  of<A>(value: A): Kind<F, A>;
  flatMap<A, B>(fa: Kind<F, A>, f: (a: A) => Kind<F, B>): Kind<F, B>;
}

// The algebra: domain operations with an abstract result type.
interface Inventory<F extends HKT> {
  stockLevel(sku: string): Kind<F, number>;
  reserve(sku: string, quantity: number): Kind<F, string>;
  log(message: string): Kind<F, void>;
}
```

业务程序在 `F` 上是泛型的。它不能 await，不能触及数据库，也无法作弊：它唯一能做的事情就是它被给予的那些操作。

```typescript
interface OrderLine { sku: string; quantity: number }

type LineOutcome =
  | { status: "reserved"; sku: string; reservationId: string }
  | { status: "backordered"; sku: string; shortBy: number };

function reserveLine<F extends HKT>(M: Monad<F>, inv: Inventory<F>, line: OrderLine): Kind<F, LineOutcome> {
  return M.flatMap(inv.stockLevel(line.sku), (onHand) => {
    if (onHand < line.quantity) {
      const outcome: LineOutcome = { status: "backordered", sku: line.sku, shortBy: line.quantity - onHand };
      return M.flatMap(inv.log(`backorder ${line.sku}: short by ${outcome.shortBy}`), () => M.of(outcome));
    }
    return M.flatMap(inv.reserve(line.sku, line.quantity), (reservationId) => {
      const outcome: LineOutcome = { status: "reserved", sku: line.sku, reservationId };
      return M.flatMap(inv.log(`reserved ${line.quantity} x ${line.sku}`), () => M.of(outcome));
    });
  });
}

function reserveOrder<F extends HKT>(M: Monad<F>, inv: Inventory<F>, lines: readonly OrderLine[]): Kind<F, LineOutcome[]> {
  return lines.reduce<Kind<F, LineOutcome[]>>(
    (acc, line) => M.flatMap(acc, (done) => M.flatMap(reserveLine(M, inv, line), (o) => M.of([...done, o]))),
    M.of([]),
  );
}
```

生产环境的解释器选择 `Promise` 作为 `F`：

```typescript
interface PromiseK extends HKT { readonly type: Promise<this["A"]> }

const promiseMonad: Monad<PromiseK> = {
  of: (value) => Promise.resolve(value),
  flatMap: (fa, f) => fa.then(f),
};

interface InventoryClient {
  stockLevel(sku: string): Promise<number>;
  createReservation(sku: string, quantity: number): Promise<string>;
}

const liveInventory = (client: InventoryClient): Inventory<PromiseK> => ({
  stockLevel: (sku) => client.stockLevel(sku),
  reserve: (sku, quantity) => client.createReservation(sku, quantity),
  log: async (message) => console.info(message),
});
```

测试解释器选择一个纯状态转换作为 `F`：一个从当前的仓库状态到一个结果和一个新状态的函数。没有 promise，没有模拟，没有时钟。

```typescript
interface Warehouse { readonly stock: ReadonlyMap<string, number>; readonly logs: readonly string[]; readonly nextId: number }

interface StateK extends HKT { readonly type: (w: Warehouse) => readonly [this["A"], Warehouse] }

const stateMonad: Monad<StateK> = {
  of: (value) => (w) => [value, w],
  flatMap: (fa, f) => (w) => {
    const [a, w2] = fa(w);
    return f(a)(w2);
  },
};

const testInventory: Inventory<StateK> = {
  stockLevel: (sku) => (w) => [w.stock.get(sku) ?? 0, w],
  reserve: (sku, quantity) => (w) => {
    const stock = new Map(w.stock).set(sku, (w.stock.get(sku) ?? 0) - quantity);
    return [`res-${w.nextId}`, { ...w, stock, nextId: w.nextId + 1 }];
  },
  log: (message) => (w) => [undefined, { ...w, logs: [...w.logs, message] }],
};

// Usage: the same program, two interpreters.
const order: OrderLine[] = [
  { sku: "MUG-01", quantity: 2 },
  { sku: "TEE-XL", quantity: 5 },
];

const [outcomes, after] = reserveOrder(stateMonad, testInventory, order)({
  stock: new Map([["MUG-01", 10], ["TEE-XL", 3]]),
  logs: [],
  nextId: 1,
});
console.log(outcomes, after.stock.get("MUG-01")); // reserved + backordered, 8 left

declare const client: InventoryClient;
const live = await reserveOrder(promiseMonad, liveInventory(client), order);
```

注意，测试运行只是一次普通的同步函数调用。基于属性的测试可以每秒运行它数千次。

## 何时使用

- 你需要同样的业务逻辑在真正不同的计算概念之下运行：异步 I/O、用于测试的纯状态、跟踪、成本估算或代码生成。
- 你在 Scala 或 Haskell 中工作，在那里类型类和高阶类型让这种风格变得惯用，并且得到了诸如 Cats Effect 和 `mtl` 之类的库的良好支持。
- 你希望函数签名精确地声明能力：一个接受 `Inventory<F>` 和 `Payments<F>` 的函数不可能发送电子邮件。
- 你正在编写一门带有好几种带类型的解释（例如求值、美化打印和优化）的嵌入式[领域特定语言](https://en.wikipedia.org/wiki/Domain-specific_language)，这正是 Carette、Kiselyov 和 Shan 的原始场景。
- 你尝试过一个[自由单子](../自由单子/)，而每一个步骤的分配或者组合指令集的困难成为了一个问题。

## 何时不使用

- 你需要的每一个解释器都返回同样的效果类型，通常是 `Promise`。一个普通的接口加上[依赖注入](../依赖注入/)能以简单得多的类型给你同样的可替换性。
- 你需要在运行整个程序之前检查或转换它，例如对调用进行批处理或重新排序。一个自由的或应用式的结构会把程序作为数据暴露出来；无标签终态则不会。
- 你的团队主要编写 TypeScript、Java 或 Go，并且对高阶类型编码没有兴趣。认知上的代价是真实的，而错误消息也很糟糕。
- 领域逻辑足够小，一个[函数式核心-命令式外壳](../函数式核心-命令式外壳/)拆分已经让它保持纯粹了。
- 你发现自己在编写只会与一个 `F` 一起使用的、在 `F` 上泛型的代码。那是没有客户的抽象。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 没有中间的数据结构，所以比一个自由单子分配得更少 | 程序是函数，所以它们无法作为数据被检查或优化 |
| 解释器由编译器检查是否覆盖了每一个操作 | 沉重的泛型签名；对新来者以及没有高阶类型的语言来说很难 |
| 能力通过添加参数或类型类约束来组合 | 定律（`reserve` 必须保证什么）存在于文档和测试中，而不是类型中 |
| 测试解释器可以是纯粹的、同步的 | 很容易对只会以一种方式运行的代码进行过度抽象 |
| 添加一个新的解释器不需要改变程序 | 添加一个新的操作会触及每一个解释器（另一个方向上的[表达式问题](https://en.wikipedia.org/wiki/Expression_problem)） |

核心矛盾在于抽象与朴素之间。对效果类型进行抽象，能换来使用一个固定的 `Promise` 时不可能实现的解释器，但每一个读者都要在每一个签名上为这种抽象付出代价。在 Scala 和 Haskell 中，社区和工具都期待着它，所以代价很低。在 TypeScript 中，这种编码是可行的，正如示例所展示的那样，但大多数团队从一个返回 promise 的被注入的接口加上一个纯粹的核心中就能获得大部分好处。当你确实会在不止一种效果类型之下运行逻辑时，才选择无标签终态。

## 实现要点

- **让代数保持小巧而内聚。** 拆分出 `Inventory`、`Payments` 和 `Notifications`，而不是一个 `AppAlgebra`。这样程序只需声明它们使用的东西。
- **写下定律。** “预留超过现有数量是允许的，并且会变为负数”或者“reserve 对于每一个订单是幂等的”，是每一个解释器都必须遵守的契约。把它们编码为针对每一个解释器运行的共享测试。
- **避免泄漏解释器。** 一旦一个程序在它的结果上调用了 `.then`，它就不再是泛型的了。代码审查应当发现泛型代码中特定于 `F` 的调用。
- **注意栈安全。** 上面的状态解释器会嵌套闭包；非常长的序列可能会让栈溢出。在 `flatMap` 之内使用一个[蹦床](../蹦床/)可以解决这个问题。
- **在步骤独立的地方优先使用 `Applicative`。** 只要求一个[应用函子](../应用函子/)，可以让解释器并行地运行独立的步骤。
- **在 Scala 3 和 Haskell 中，使用类型类约束**（`F[_]: Monad: Inventory`），而不是手工传递实例。

## 已知应用

- Haskell 的 `mtl` 库定义了诸如 `MonadState` 和 `MonadReader` 之类以同样的终态风格使用的类，而许多 Haskell 应用程序代码都是针对它们编写的。
- Scala 中的 Cats 和 Cats Effect 鼓励把服务编写为带有针对 `IO` 和测试效果的解释器的 `trait Service[F[_]]`；Typelevel 生态系统（http4s、Doobie、FS2）就是以这种方式构建的。
- Oleg Kiselyov 的无标签终态课程和代码集展示了针对带类型的嵌入式语言的解释器，包括部分求值器和编译器。

## 相关模式

- [自由单子](../自由单子/)：同一个思想的初始编码；程序是数据，解释在稍后发生，而程序可以被检查。
- [解释器模式](../解释器模式/)：面向对象的版本；无标签终态用一个由构造器组成的接口取代了语法树。
- [单子](../单子/)：无标签终态程序要求 `F` 具备的排序能力。
- [依赖注入](../依赖注入/)：当效果类型是固定的时，更简单的技术。
- [策略模式](../策略模式/)：在一个接口背后替换一个算法；无标签终态替换的是一整门语言。
- [函数式核心-命令式外壳](../函数式核心-命令式外壳/)：一种在不对效果类型进行抽象的情况下让逻辑保持纯粹的架构替代方案。
- [测试替身](../测试替身/)：替换协作者的常规方式；一个纯粹的测试解释器是一个完全合乎定律的替身。

## 参考文献与延伸阅读

- Jacques Carette、Oleg Kiselyov 和 Chung-chieh Shan，“Finally tagless, partially evaluated: Tagless staged interpreters for simpler typed languages”，*Journal of Functional Programming* 19(5)，Cambridge University Press，2009 年。<https://doi.org/10.1017/S0956796809007205>
- Oleg Kiselyov，“Typed Tagless Final Interpreters”，讲义，载于 *Generic and Indexed Programming*，Lecture Notes in Computer Science 7470，Springer，2012 年。<https://okmij.org/ftp/tagless-final/course/lecture.pdf>
- Oleg Kiselyov，“Tagless-Final Style”，论文和代码合集。<https://okmij.org/ftp/tagless-final/>
- Paul Chiusano 和 Rúnar Bjarnason，*Functional Programming in Scala*，Manning，2014 年（与 Michael Pilquist 合著的第 2 版，2023 年）。<https://www.manning.com/books/functional-programming-in-scala-second-edition>
- `mtl` 包文档，Hackage。<https://hackage.haskell.org/package/mtl>
- Typelevel，Cats Effect 文档。<https://typelevel.org/cats-effect/>
- Wikipedia，“Expression problem”。<https://en.wikipedia.org/wiki/Expression_problem>
- Wikipedia，“Type class”。<https://en.wikipedia.org/wiki/Type_class>
