---
title: 自由单子
slug: 自由单子
category: functional
kind: pattern
summary: 把一个程序描述为一个由指令组成的数据结构，然后稍后用你所选择的任何一个解释器来运行它。
aliases:
  - 自由结构
  - 操作单子
  - Free Structure
  - Operational Monad
tags:
  - effects
  - interpreters
  - domain-specific-languages
  - testability
related:
  - 单子
  - 解释器模式
  - 无标签终态
  - 命令模式
  - 代数数据类型
  - 函数式核心-命令式外壳
  - 蹦床
  - 测试替身
---
# 自由单子

## 概要

一个自由单子把一个由带有效果的步骤组成的序列（“读取库存水平，然后预留三个单位，然后记录结果”）变成普通的数据：一棵由指令组成的树，其中每一个步骤都携带着一个通向下一个步骤的续体。构建这棵树不会执行任何效果。一个单独的解释器遍历这棵树，并决定每一条指令意味着什么，所以同一个业务程序可以针对一个真实的数据库、一个内存中的测试夹具或者一个试运行打印机来运行。

## 别名

自由结构（free structure）、操作单子（operational monad）。有些库以编码的形态来命名它，例如“Freer”指的是不需要函子实例的变体，或者“作为数据的程序”（program as data）。

## 意图

通过把程序表示为一个由一个小指令集构建而成的、可检查的值，并提供一个或多个赋予那个指令集含义的解释器，把一个程序*做什么*与它的效果*如何*被执行分离开来。

## 问题

想象一个订单服务中的预留逻辑。对于一个订单上的每一行，它检查现有多少个单位，在足够时预留库存，在不够时记录一笔缺货订单，并且无论哪种情况都写入一行审计日志。第一个版本直接调用库存数据库客户端和日志记录器：

- 单元测试需要一个数据库，或者一堆调用顺序必须与实现完全一致的模拟对象。
- 一个产品经理要求在提交一个大型批发订单之前有一个“会发生什么”的预览，而得到它的唯一方式是把逻辑复制到第二个跳过写入的函数中。
- 运维团队希望每一次库存调用都被包装上一个超时、一个跟踪 span 和一次重试。这些包装被散布在业务代码之中，因为调用是内联发生的。

更深层的问题在于，业务决策与执行它的动作被融合在了一起。一旦代码调用了 `reserve()`，预留就已经发生了。没有任何东西可以在计划运行之前查看它。

## 背景与制约因素

- **业务规则应当可以在没有基础设施的情况下进行测试。** 你想要断言“一个不足的商品行会产生一笔缺货订单”，而不启动 PostgreSQL。
- **同样的逻辑需要好几种执行策略。** 生产环境、测试、预览和批量重放都想要同样的步骤，但带有不同的效果。
- **排序很重要。** 后面的步骤依赖于前面的结果（在你知道库存水平之前，你无法决定是否预留），所以一个扁平的命令列表是不够的。
- **横切关注点想要一个归宿。** 在一个解释器中添加跟踪、重试和度量，比在每一个调用点添加更容易。
- **间接性是有代价的。** 现在每一个步骤都会分配一个对象和一个闭包，而栈跟踪指向的是解释器而不是业务代码。
- **你的语言决定了代价。** Haskell 和 Scala 有着让这种编码变得泛型的类型机制；在 TypeScript 中，你要手工多写一点。

## 解决方案

把你的领域所需要的操作定义为一个封闭的指令类型集合，即一个[代数数据类型](https://en.wikipedia.org/wiki/Algebraic_data_type)。每一条指令都携带它的输入和一个续体：一个从指令的结果到程序其余部分的函数。然后定义一个有两种情况的程序类型：

- **Pure**：程序已经完成，并持有它的结果。
- **Step**：程序有一条要执行的指令，它的续体会产生剩余的程序。

在此之上，编写 `pure` 和 `flatMap`，它们让程序类型成为一个[单子](../单子/)，使步骤可以被串联起来，而后面的步骤可以依赖于前面的结果。这个单子之所以被称为“自由的”，是因为它没有增加任何它自己的含义：它是你可以从指令集构建出来的最一般的单子，这是在代数中[自由对象](https://en.wikipedia.org/wiki/Free_object)的意义上说的。所有的含义都来自解释器。

参与者有：

- **指令集（代数）**：列出每一个操作的数据类型，例如 `GetStock`、`Reserve` 和 `Log`。
- **程序**：在那个指令集之上的自由单子，由 `pure`、`flatMap` 以及每条指令一个的智能构造器构建而成。
- **业务程序**：返回程序的普通函数，由智能构造器组合而成。
- **解释器**：遍历一个程序、并执行或模拟每一条指令的函数，产生一个 `Promise`、一个测试结果、一份计划动作的日志或者任何其他东西。

自由单子是[命令模式](../命令模式/)和[解释器模式](../解释器模式/)的函数式亲戚：命令变成了数据，而一个解释器对一门小语言进行求值。自由单子所增加的是带有数据依赖的排序，使一条命令可以根据上一条命令的结果来决定下一条命令。

## 结构

```mermaid
flowchart LR
    BP[Business program] -->|builds| P[Program value: tree of instructions]
    P --> I1[Production interpreter]
    P --> I2[Test interpreter]
    P --> I3[Dry-run interpreter]
    I1 --> DB[(Inventory database)]
    I1 --> LOG[Logger]
    I2 --> MEM[In-memory stock map]
    I3 --> PLAN[List of planned actions]
```

业务程序从不触及数据库。它返回一个值。每一个解释器对当前的指令进行模式匹配，以它自己的方式获得一个结果（一次网络调用、一次映射查找、一个预设的答案），把那个结果喂给续体，并重复这一过程，直到到达 `Pure`。因为解释器是一个循环而不是嵌套的调用，它还能让深层的程序远离调用栈，很像一个[蹦床](../蹦床/)。

## 示例

TypeScript 没有高阶类型，所以这个示例把自由单子特化到一个指令集上，而不是编写一个泛型的 `Free<F, A>`。这就是大多数 TypeScript 代码库在实践中使用这个思想的方式。

```typescript
// The instruction set. Each instruction holds its inputs and a continuation.
type InventoryOp<Next> =
  | { readonly kind: "getStock"; readonly sku: string; readonly next: (onHand: number) => Next }
  | {
      readonly kind: "reserve";
      readonly sku: string;
      readonly quantity: number;
      readonly next: (reservationId: string) => Next;
    }
  | { readonly kind: "log"; readonly message: string; readonly next: () => Next };

// The free monad over InventoryOp.
type Program<A> =
  | { readonly tag: "pure"; readonly value: A }
  | { readonly tag: "step"; readonly op: InventoryOp<Program<A>> };

function mapOp<A, B>(op: InventoryOp<A>, f: (a: A) => B): InventoryOp<B> {
  switch (op.kind) {
    case "getStock":
      return { kind: "getStock", sku: op.sku, next: (onHand) => f(op.next(onHand)) };
    case "reserve":
      return { kind: "reserve", sku: op.sku, quantity: op.quantity, next: (id) => f(op.next(id)) };
    case "log":
      return { kind: "log", message: op.message, next: () => f(op.next()) };
  }
}

const pure = <A>(value: A): Program<A> => ({ tag: "pure", value });

function flatMap<A, B>(program: Program<A>, f: (a: A) => Program<B>): Program<B> {
  return program.tag === "pure"
    ? f(program.value)
    : { tag: "step", op: mapOp(program.op, (rest) => flatMap(rest, f)) };
}

// Smart constructors: one per instruction.
const getStock = (sku: string): Program<number> =>
  ({ tag: "step", op: { kind: "getStock", sku, next: (onHand) => pure(onHand) } });
const reserve = (sku: string, quantity: number): Program<string> =>
  ({ tag: "step", op: { kind: "reserve", sku, quantity, next: (id) => pure(id) } });
const log = (message: string): Program<void> =>
  ({ tag: "step", op: { kind: "log", message, next: () => pure(undefined) } });
```

业务逻辑读起来就像普通的顺序代码，只是它返回的是一个描述，而不是完成工作。

```typescript
interface OrderLine { sku: string; quantity: number }

type LineOutcome =
  | { status: "reserved"; sku: string; reservationId: string }
  | { status: "backordered"; sku: string; shortBy: number };

function reserveLine(line: OrderLine): Program<LineOutcome> {
  return flatMap(getStock(line.sku), (onHand) => {
    if (onHand < line.quantity) {
      const shortBy = line.quantity - onHand;
      return flatMap(log(`backorder ${line.sku}: short by ${shortBy}`), () =>
        pure<LineOutcome>({ status: "backordered", sku: line.sku, shortBy }),
      );
    }
    return flatMap(reserve(line.sku, line.quantity), (reservationId) =>
      flatMap(log(`reserved ${line.quantity} x ${line.sku} as ${reservationId}`), () =>
        pure<LineOutcome>({ status: "reserved", sku: line.sku, reservationId }),
      ),
    );
  });
}

function reserveOrder(lines: readonly OrderLine[]): Program<LineOutcome[]> {
  return lines.reduce<Program<LineOutcome[]>>(
    (acc, line) => flatMap(acc, (done) => flatMap(reserveLine(line), (outcome) => pure([...done, outcome]))),
    pure([]),
  );
}
```

现在是解释器。生产环境的解释器执行真实的 I/O。测试解释器是一个作用于内存中映射的纯函数。两者都是循环，所以一个很长的订单在运行时不会让栈增长。

```typescript
interface InventoryClient {
  stockLevel(sku: string): Promise<number>;
  createReservation(sku: string, quantity: number): Promise<string>;
}

async function runWithClient<A>(
  program: Program<A>,
  client: InventoryClient,
  logger: (message: string) => void,
): Promise<A> {
  let current = program;
  while (current.tag === "step") {
    const op = current.op;
    switch (op.kind) {
      case "getStock":
        current = op.next(await client.stockLevel(op.sku));
        break;
      case "reserve":
        current = op.next(await client.createReservation(op.sku, op.quantity));
        break;
      case "log":
        logger(op.message);
        current = op.next();
        break;
    }
  }
  return current.value;
}

interface TestRun<A> { result: A; stock: Map<string, number>; logs: string[] }

function runInMemory<A>(program: Program<A>, initialStock: ReadonlyMap<string, number>): TestRun<A> {
  const stock = new Map(initialStock);
  const logs: string[] = [];
  let nextId = 1;
  let current = program;
  while (current.tag === "step") {
    const op = current.op;
    switch (op.kind) {
      case "getStock":
        current = op.next(stock.get(op.sku) ?? 0);
        break;
      case "reserve":
        stock.set(op.sku, (stock.get(op.sku) ?? 0) - op.quantity);
        current = op.next(`test-res-${nextId++}`);
        break;
      case "log":
        logs.push(op.message);
        current = op.next();
        break;
    }
  }
  return { result: current.value, stock, logs };
}

// Usage
const order: OrderLine[] = [
  { sku: "MUG-01", quantity: 2 },
  { sku: "TEE-XL", quantity: 5 },
];
const plan = reserveOrder(order); // nothing has happened yet

const preview = runInMemory(plan, new Map([["MUG-01", 10], ["TEE-XL", 3]]));
console.log(preview.result);
// [{ status: "reserved", ... }, { status: "backordered", sku: "TEE-XL", shortBy: 2 }]

declare const inventoryClient: InventoryClient;
const outcomes = await runWithClient(plan, inventoryClient, (m) => console.info(m));
```

同一个 `plan` 值既充当了预览，也充当了真正的运行。给定一份当前库存的快照，测试解释器还兼任了问题陈述中的那个“会发生什么”的功能。

## 何时使用

- 你有一个小而稳定的领域操作集合，以及好几种需要运行它们的方式：生产环境、测试、模拟、重放或者一次成本估算。
- 你想要在一个程序运行之前检查、记录、优化或转换它，例如把好几次 `getStock` 调用批处理为一次查询。
- 你正在为工作流、测试场景或迁移构建一门嵌入式的[领域特定语言](https://en.wikipedia.org/wiki/Domain-specific_language)，而其中的步骤依赖于彼此的结果。
- 你的团队已经在 Haskell、Scala 或 PureScript 中工作，在那里库让这种编码变得廉价。
- 你需要在一个已知的步骤处序列化一个被挂起的工作流，当工作流是数据时，这要容易得多。

## 何时不使用

- 代码只有一种执行策略，而对一个接口进行普通的[依赖注入](https://en.wikipedia.org/wiki/Dependency_injection)已经让它变得可以测试了。传入一个伪造的 `InventoryClient` 更简单。
- 性能很紧张。每一个步骤都会分配对象和闭包，而解释器为每一条指令增加了一次分派。
- 指令集经常变化，或者必须与许多其他指令集组合在一起。组合指令集需要余积和注入机制（Swierstra 的“data types à la carte”），这在 TypeScript 中很沉重。
- 你的团队不熟悉单子式的代码，而替代方案，[无标签终态](../无标签终态/)或者一个简单的[函数式核心-命令式外壳](../函数式核心-命令式外壳/)拆分，能以更少的繁文缛节获得同样的可测试性。
- 你需要丰富的调试能力。穿过一个解释器循环的栈跟踪很少能说明是哪一个业务商品行产生了一个错误。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 业务逻辑是纯粹的数据，无需模拟和 I/O 就可以测试 | 样板代码：指令类型、函子映射、智能构造器 |
| 一个程序，许多解释器（生产环境、测试、预览、审计） | 每一个步骤都有分配和分派的开销 |
| 程序可以在运行之前被检查和重写 | 用 `flatMap` 构建的程序在下一个步骤之后是不透明的，所以静态分析是有限的 |
| 横切关注点存在于一个解释器之中，而不是每一个调用点 | 在没有语言支持的情况下，组合好几个指令集很笨拙 |
| 解释器循环对于长的顺序程序来说是栈安全的 | 调试和栈跟踪指向的是解释器，而不是业务代码 |

核心矛盾在于灵活性与直接性之间。一个自由单子给了你重新解释一个程序的最大自由，因为程序只不过是数据。你要为这种自由在每一行上付出间接性的代价。把它花在你确实使用了不止一个解释器的地方，或者在执行之前检查计划是一个真实功能的地方。如果你唯一的目标是单元测试，一个被注入的接口或者一个[测试替身](../测试替身/)更廉价，而大多数读者一眼就能理解它。

## 实现要点

- **让指令集保持小巧并符合领域的形态。** `Reserve` 比 `SqlQuery` 更好；一个通用的指令会让基础设施重新泄漏到业务程序之中。
- **把解释器编写为循环。** 一个递归的解释器在长的程序上会让栈溢出。示例中的循环一次处理一个步骤。
- **左嵌套的 `flatMap` 是二次方的。** 把一个长列表折叠为 `flatMap(flatMap(flatMap(...)))`，就像 `reserveOrder` 所做的那样，会重新遍历更早的步骤。对于大型输入，使用一种把续体存储在一个队列中的“Freer”或 codensity 风格的编码，如 Kiselyov 和 Ishii 的“Freer Monads, More Extensible Effects”中所描述的那样。
- **考虑生成器语法。** 诸如 Effect 之类的库使用 `function*` 和 `yield*` 让单子式的代码看起来是顺序的，这消除了上面所展示的大部分嵌套。
- **应用式的部分是可以被分析的。** 如果一些步骤是独立的，一个应用式（而不是单子式）的结构可以让一个解释器同时看到它们全部，并对它们进行批处理或并行化。参见[应用函子](../应用函子/)。
- **单独测试解释器。** 业务程序用内存中的解释器来测试；生产环境的解释器则得到一个针对真实基础设施的小型集成测试。

## 已知应用

- Haskell 的 `free` 包提供了 `Free`、`F`（Church 编码的）以及相关的结构，并被广泛地用于嵌入式 DSL。
- Cats 为 Scala 提供了 `Free`，其文档通过一个键值存储 DSL 进行了逐步讲解。
- Scalaz 把 `Free` 引入了 Scala 生态系统，而 Rúnar Bjarnason 的“Stackless Scala With Free Monads”用它在 Java 虚拟机上实现栈安全的蹦床。
- 诸如 `freer-simple` 和 `polysemy` 之类的 Haskell 效果库建立在自由单子和 freer 单子的思想之上来组合效果。

## 相关模式

- [单子](../单子/)：自由单子是你从一个没有额外规则的指令集中得到的那个单子。
- [无标签终态](../无标签终态/)：主要的替代方案；它使用一个由操作组成的接口而不是一个数据结构，用可检查性换取更少的分配和更容易的组合。
- [解释器模式](../解释器模式/)：面向对象的祖先；一个自由单子是一个其语言支持带有结果的排序的解释器。
- [命令模式](../命令模式/)：自由单子中的指令是附带了续体的命令。
- [代数数据类型](../代数数据类型/)：指令集是一个和类型。
- [函数式核心-命令式外壳](../函数式核心-命令式外壳/)：一种让业务逻辑保持纯粹的更轻量的方式；解释器就是外壳。
- [蹦床](../蹦床/)：解释器循环是一个让深层的程序远离栈的蹦床。
- [测试替身](../测试替身/)：在测试中替换基础设施的更简单的、面向对象的方式。

## 参考文献与延伸阅读

- Wouter Swierstra，“Data types à la carte”，*Journal of Functional Programming* 18(4)，Cambridge University Press，2008 年。展示了如何在可组合的指令集之上构建和组合自由单子的论文。<https://doi.org/10.1017/S0956796808006758>
- Gabriella Gonzalez，“Why free monads matter”，Haskell for all，2012 年。<https://haskellforall.com/2012/06/you-could-have-invented-free-monads>
- Gabriella Gonzalez，“Purify code using free monads”，Haskell for all，2012 年。<https://haskellforall.com/2012/07/purify-code-using-free-monads>
- Rúnar Óli Bjarnason，“Stackless Scala With Free Monads”，2012 年。把自由单子作为一种在 Java 虚拟机上实现栈安全的蹦床引入。
- Oleg Kiselyov 和 Hiromi Ishii，“Freer Monads, More Extensible Effects”，Haskell Symposium，ACM，2015 年。
- Paul Chiusano 和 Rúnar Bjarnason，*Functional Programming in Scala*，Manning，2014 年（与 Michael Pilquist 合著的第 2 版，2023 年），关于外部效果和 I/O 的章节。<https://www.manning.com/books/functional-programming-in-scala-second-edition>
- Cats 文档，“Free Monad”。<https://typelevel.org/cats/datatypes/freemonad.html>
- Edward Kmett，`free` 包文档，Hackage。<https://hackage.haskell.org/package/free>
- Wikipedia，“Monad (functional programming)”。<https://en.wikipedia.org/wiki/Monad_(functional_programming)>
