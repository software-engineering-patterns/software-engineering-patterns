---
title: 函数组合
slug: 函数组合
category: functional
kind: pattern
summary: 通过把一个函数的输出送入下一个函数的输入来构建一个新的函数，使小的步骤组合成一条管道。
aliases:
  - 组合
  - 管道
  - 函数管道
  - Compose
  - Pipe
  - Function pipeline
tags:
  - functional-programming
  - pipelines
  - modularity
  - reuse
related:
  - 纯函数
  - 高阶函数
  - 无点风格
  - 管道与过滤器
  - 面向铁路编程
  - 装饰器模式
  - 以管道取代循环
  - 幺半群
---
# 函数组合

## 概要

函数组合把两个函数合并成第三个函数：先应用第一个，然后把它的结果传给第二个。重复这一过程，你就得到了一条管道，其中每一个步骤都是一个小的、可以单独测试的函数，而整体是通过按顺序列出这些步骤来定义的。在 TypeScript 中，你可以用一个 `pipe` 或 `flow` 辅助函数来组合，或者编写嵌套的调用，而类型检查器会确认每一个步骤的输出都符合下一个步骤的输入。

## 别名

compose、pipe、flow、函数管道。数学家把 `f` 和 `g` 的组合写作 `g ∘ f`。各个库在方向上有所不同：`compose(g, f)` 从右向左应用，与数学中一样，而 `pipe(f, g)` 和 `flow(f, g)` 从左向右应用，与阅读顺序一致。

## 意图

把一个复杂的转换表达为一个由简单转换组成的有序序列，使每一个步骤都可以被独立地命名、测试、重用和重新排列，而整体的转换一目了然。

## 问题

一家批发企业接受零售商以 CSV 上传的形式提交的批量订单。每一行都必须被解析、修剪和规范化（SKU 大写、数量为整数），针对基本规则进行检查，用商品目录价格进行充实，并转换为订单服务所期望的形态。第一个版本在一个函数中完成了这一切：

```typescript
function importRow(raw: string): OrderLineInput {
  const cols = raw.split(",");
  const sku = cols[0].trim().toUpperCase();
  const qty = parseInt(cols[1], 10);
  if (!sku || Number.isNaN(qty) || qty <= 0) throw new Error("bad row");
  const price = catalog[sku];
  if (price === undefined) throw new Error("unknown SKU");
  return { sku, quantity: qty, unitPriceCents: price, requestedBy: cols[2]?.trim() ?? "" };
}
```

然后需求增长了。一个零售商发送的是分号而不是逗号。另一个发送的 SKU 中带有空格。超过 500 的数量需要一个人工审批标志。同样的规范化也需要用于在 Web 表单中录入的订单，而它跳过了 CSV 解析步骤。每一次变更都要放进一个做着五件事的函数的中间，而为 Web 表单重用“规范化，然后校验，然后定价”意味着从中复制代码行。没有办法在不同时编写 CSV 的情况下测试规范化。

这些步骤一直都是各自独立的想法。代码只是除了在一个函数体中把它们一个接一个地写下来之外，没有任何办法说出“这个，然后这个，然后这个”。

## 背景与制约因素

- **转换会自然地分解为步骤。** 解析、规范化、校验、充实和格式化是各自独立的关注点，有着各自独立的变化原因。
- **步骤会以不同的组合被重用。** Web 表单和 CSV 导入共享大部分步骤，但不是全部。
- **阅读顺序很重要。** 一条从上到下阅读的管道，比从内向外阅读的嵌套调用更容易理解。
- **类型必须对齐。** 每一个步骤的输出都必须是下一个步骤的有效输入，而你希望由编译器来检查这一点，而不是由一个运行时错误来发现。
- **并不是每一个步骤都是简单的值到值的函数。** 有些可能会失败，有些是异步的，还有些需要配置。
- **过度分解是有害的。** 十二个取了巧妙名字的一行函数，可能比六行老实的代码更难阅读。

## 解决方案

把每一个步骤编写为一个有一个输入和一个输出的函数。然后用一个返回新函数的组合辅助函数把它们合并起来：

- `compose(g, f)` 返回 `(x) => g(f(x))`。
- `pipe(f, g, h)` 返回 `(x) => h(g(f(x)))`，按照步骤运行的顺序列出它们。

组合在[纯函数](../纯函数/)上效果最好：如果每一个步骤都是纯的，组合后的函数就是纯的，而它的行为就是它的各个部分之和。它也是[满足结合律的](https://en.wikipedia.org/wiki/Associative_property)：`pipe(pipe(f, g), h)` 的行为与 `pipe(f, pipe(g, h))` 相同。这意味着你可以把步骤分组为有名字的子管道（`normalize`、`validate`）而不改变行为，正是这一点让组合成为一种设计工具，而不仅仅是语法。从一个类型到它自身的函数，在组合之下、并以恒等函数作为中性元素，构成了一个[幺半群](../幺半群/)，这是“可以合并、并带有一个中性元素”的代数名称。

参与者有：

- **步骤**：一元函数，每一个完成一次转换。
- **组合运算符**：`pipe`、`flow` 或 `compose`，一个接受函数并返回它们的组合的[高阶函数](../高阶函数/)。
- **组合后的函数**：新的函数，你像对待任何其他函数那样命名并调用它。
- **适配器**：重塑输出或者固定额外参数的小函数（通常通过[偏应用](../偏应用/)或[柯里化](../柯里化/)），使步骤可以契合在一起。

组合与[管道与过滤器](../管道与过滤器/)这个架构模式在规模和机制上有所不同：管道与过滤器通过流或队列连接独立的组件，它们通常是进程，而函数组合通过普通的函数调用发生在一个进程之内。思想是相同的；代价和失败模式则非常不同。

## 结构

```mermaid
flowchart LR
    In["raw CSV line"] --> P[parseCsvLine]
    P --> N[normalize]
    N --> V[validate]
    V --> E["enrichWith(catalog)"]
    E --> Out["Result&lt;OrderLineInput&gt;"]
    subgraph importRow ["importRow = pipe(parseCsvLine, normalize, validate, enrichWith(catalog))"]
        P
        N
        V
        E
    end
```

数据从左向右流经四个步骤。方框就是组合后的函数：调用方看到的是一个函数 `importRow`，从一行原始数据到一个结果。Web 表单在第二条管道中重用了 `normalize`、`validate` 和 `enrichWith(catalog)`，这条管道从表单字段而不是 CSV 开始。

## 示例

首先，一个带类型的 `pipe` 辅助函数。TypeScript 无法在一个签名中表达“任意数量的、其类型可以串联的函数”，所以各个库使用重载。对于这个示例，五个步骤就足够了；真正的库会支持更多。

```typescript
export function pipe<A, B>(ab: (a: A) => B): (a: A) => B;
export function pipe<A, B, C>(ab: (a: A) => B, bc: (b: B) => C): (a: A) => C;
export function pipe<A, B, C, D>(ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D): (a: A) => D;
export function pipe<A, B, C, D, E>(
  ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E,
): (a: A) => E;
export function pipe<A, B, C, D, E, F>(
  ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E, ef: (e: E) => F,
): (a: A) => F;
export function pipe(...fns: Array<(x: any) => unknown>): (x: unknown) => unknown {
  return (x) => fns.reduce((acc, fn) => fn(acc), x);
}
```

有些步骤可能会失败。每一个步骤不是抛出异常，而是返回一个 `Result`，而一个小的辅助函数 `andThen` 会提升一个可能失败的步骤，使它在一个更早的步骤已经失败时跳过工作。这就是[面向铁路编程](../面向铁路编程/)背后的思想。

```typescript
type Result<T> = { ok: true; value: T } | { ok: false; error: string };
const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = <T = never>(error: string): Result<T> => ({ ok: false, error });

const andThen =
  <A, B>(step: (a: A) => Result<B>) =>
  (input: Result<A>): Result<B> =>
    input.ok ? step(input.value) : input;

interface RawLine { sku: string; quantity: string; requestedBy: string }
interface NormalizedLine { sku: string; quantity: number; requestedBy: string }
interface OrderLineInput extends NormalizedLine { unitPriceCents: number; needsApproval: boolean }

const parseCsvLine = (line: string): Result<RawLine> => {
  const cols = line.split(/[,;]/).map((c) => c.trim());
  return cols.length < 2 ? fail(`expected at least 2 columns, got ${cols.length}`)
    : ok({ sku: cols[0], quantity: cols[1], requestedBy: cols[2] ?? "" });
};

const normalize = (raw: RawLine): NormalizedLine => ({
  sku: raw.sku.replace(/\s+/g, "").toUpperCase(),
  quantity: Number(raw.quantity),
  requestedBy: raw.requestedBy.trim(),
});

const validate = (line: NormalizedLine): Result<NormalizedLine> =>
  !/^[A-Z0-9-]{3,20}$/.test(line.sku) ? fail(`invalid SKU "${line.sku}"`)
    : !Number.isInteger(line.quantity) || line.quantity <= 0 ? fail(`invalid quantity for ${line.sku}`)
    : ok(line);

const enrichWith =
  (catalog: ReadonlyMap<string, number>) =>
  (line: NormalizedLine): Result<OrderLineInput> => {
    const unitPriceCents = catalog.get(line.sku);
    return unitPriceCents === undefined
      ? fail(`unknown SKU ${line.sku}`)
      : ok({ ...line, unitPriceCents, needsApproval: line.quantity > 500 });
  };

const map =
  <A, B>(fn: (a: A) => B) =>
  (input: Result<A>): Result<B> =>
    input.ok ? ok(fn(input.value)) : input;
```

现在每一条管道都是一个定义，而不是一个过程。CSV 导入和 Web 表单共享中间部分，而编译器会检查每一个接合点：

```typescript
const catalog = new Map<string, number>([["TEA-OOLONG", 1_250], ["MUG-STONE", 1_800]]);

const checkAndPrice = pipe(validate, andThen(enrichWith(catalog)));

const importCsvLine = pipe(parseCsvLine, map(normalize), andThen(checkAndPrice));

const importFormLine = pipe(normalize, checkAndPrice);

console.log(importCsvLine("tea-oolong; 12; Dana"));
// { ok: true, value: { sku: "TEA-OOLONG", quantity: 12, requestedBy: "Dana", unitPriceCents: 1250, needsApproval: false } }
console.log(importCsvLine("MUG STONE,600"));
// { ok: false, error: "unknown SKU MUGSTONE" }
console.log(importFormLine({ sku: "mug-stone", quantity: "2.5", requestedBy: "Lee" }));
// { ok: false, error: "invalid quantity for MUG-STONE" }
```

如果你在 CSV 管道中忘记了 `map(normalize)`，`pipe` 就无法通过类型检查，因为下一个步骤期望的是一个 `Result<NormalizedLine>`，而 `parseCsvLine` 产生的是一个 `Result<RawLine>`。第二个输出也展示了为什么独立的步骤会有所帮助：“MUG STONE”这个缺陷（空格应当变成连字符而不是消失吗？）只是一个关于 `normalize` 的问题，而它的测试既不需要 CSV，也不需要商品目录。

## 何时使用

- 一个转换天然就是一个步骤序列：解析、规范化、校验、充实、格式化、序列化。
- 同样的步骤以不同的组合出现在好几个流程中。
- 你希望每一个步骤都可以作为一个小的[纯函数](../纯函数/)来测试，而整体的流程读起来就像一个列表。
- 对集合进行的数据处理，其中一个由 `map`、`filter` 和 `reduce` 组成的链条取代了一个带有纠缠的累加器的循环（参见[以管道取代循环](../以管道取代循环/)）。
- 用横切的行为包装函数：对包装函数使用 `pipe`，可以以清晰的顺序应用好几个[装饰器模式](../装饰器模式/)风格的层。

## 何时不使用

- 步骤之间共享大量的中间状态。如果第四步需要来自第一、第二和第三步的输出，那么把一个不断增长的元组或对象穿过一条管道，比一个带有局部变量的函数更笨拙。
- 流程根据中间结果进行大量的分支。一条管道是一条线；一棵决策树最好被写成带有 `if` 语句的代码。
- 组合需要许多适配器函数，仅仅是为了让形态相符。当适配器的数量超过步骤时，抽象就在与你作对。
- 团队不熟悉这种风格，而管道与三条顺序的 `const` 声明相比没有增加任何东西，而后者也是组合，并且不需要任何辅助函数。
- 无点的链条简洁到没有人能说出在步骤之间流动的是什么。关于那条界线在哪里，参见[无点风格](../无点风格/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一个步骤都是小的、有名字的，并且可以单独测试 | 间接性：流程在一个列表中，逻辑在别处 |
| 管道易于阅读、重新排列和重用 | 类型推断难以处理泛型步骤；你可能需要注解 |
| 结合律让你可以自由地把步骤分组为有名字的子管道 | 调试更难：步骤之间没有可以检查的局部变量 |
| 编译器会检查步骤之间的每一个连接 | 错误和异步步骤需要额外的机制（`Result`、异步 pipe） |
| 鼓励纯的、单一用途的函数 | 重载的 `pipe` 签名限制了每次调用的步骤数量 |

核心矛盾在于声明式的清晰与运行上的透明之间。一条管道告诉你什么事情以什么顺序发生，这对于理解和改变设计来说非常好。它隐藏了中间值，而当你在凌晨 2 点进行调试时，这很不方便。两者兼顾：为你的中间管道命名，使栈跟踪有意义；当你需要看到内部时，添加一个 `tap` 步骤（一个记录它的输入并原样返回它的函数）；当一个流程中的决策多于步骤时，退回到普通的 `const` 语句。

## 实现要点

- **优先从左向右。** `pipe` 和 `flow` 按执行顺序阅读，大多数团队发现这比数学上的 `compose` 更容易。
- **让步骤保持一元。** 组合作用于单参数的函数。使用[偏应用](../偏应用/)或者一个像 `enrichWith(catalog)` 这样的工厂来提前固定配置。
- **异步组合。** 对于返回 promise 的步骤，编写一个会等待每一个步骤的异步 pipe，或者使用一个诸如 Effect 或 fp-ts 之类显式地对效果进行建模的库。在一个同步的 `pipe` 中混合同步和异步的步骤，会悄无声息地把 promise 传递下去。
- **错误处理。** 要么让异常传播（简单，但每一个步骤都可能抛出异常），要么使用 `Result` 以及诸如 `andThen` 和 `map` 之类的辅助函数，使失败成为值。不要在一条管道中混用两者。
- **关注管道运算符。** TC39 的管道运算符提案（`|>`）会让组合成为语法，而不是库代码。它还不是语言的一部分，所以不要在没有转译器的情况下依赖它。
- **用 `tap` 进行调试。** `const tap = <T>(fn: (x: T) => void) => (x: T): T => { fn(x); return x; };` 让你可以在步骤之间记录日志，而不打断链条。

## 已知应用

- Unix shell 管道，其中 `|` 组合了读取标准输入并写入标准输出的程序，这是软件中最古老的、被广泛使用的组合。
- Ramda 的 `pipe` 和 `compose`、Lodash 的 `flow` 和 `flowRight`，以及 fp-ts 的 `pipe` 和 `flow`。
- Redux 的 `compose` 工具，用于合并 store 增强器和中间件。
- Haskell 的 `.` 运算符以及 F# 的 `>>` 和 `|>` 运算符，它们让组合成为日常语法的一部分。
- RxJS 的 `pipe` 方法，它在可观察流之上组合运算符。

## 相关模式

- [纯函数](../纯函数/)：当每一个步骤都是纯的时，组合是最安全、最可预测的。
- [高阶函数](../高阶函数/)：`pipe` 和 `compose` 是高阶函数。
- [无点风格](../无点风格/)：纯粹地以组合的形式定义函数，而不命名它们的参数。
- [管道与过滤器](../管道与过滤器/)：架构上的对应物，通过流来组合独立的组件。
- [面向铁路编程](../面向铁路编程/)：通过把错误绕过剩余的步骤来组合可能失败的步骤。
- [装饰器模式](../装饰器模式/)：组合包装器是堆叠装饰器的函数式方式。
- [以管道取代循环](../以管道取代循环/)：把循环转变为组合起来的集合操作的重构。
- [幺半群](../幺半群/)：解释了为什么对组合起来的步骤进行分组不会改变行为的代数。

## 参考文献与延伸阅读

- Wikipedia，“Function composition (computer science)”。<https://en.wikipedia.org/wiki/Function_composition_(computer_science)>
- Wikipedia，“Function composition”（数学运算）。<https://en.wikipedia.org/wiki/Function_composition>
- John Hughes，“Why Functional Programming Matters”，*The Computer Journal* 32(2)，1989 年。<https://doi.org/10.1093/comjnl/32.2.98>
- Brian Lonsdorf，*Professor Frisby's Mostly Adequate Guide to Functional Programming*，第 5 章“Coding by Composing”。<https://github.com/MostlyAdequate/mostly-adequate-guide>
- Scott Wlaschin，“Function composition”，F# for Fun and Profit。<https://fsharpforfunandprofit.com/posts/function-composition/>
- Scott Wlaschin，*Domain Modeling Made Functional*，Pragmatic Bookshelf，2018 年。通过组合带类型的步骤构建了一个完整的接单工作流。<https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Martin Fowler，“Replace Loop with Pipeline”，重构目录。<https://refactoring.com/catalog/replaceLoopWithPipeline.html>
- TC39，“Pipe Operator (|>) for JavaScript”提案。<https://github.com/tc39/proposal-pipeline-operator>
- Kyle Simpson，*Functional-Light JavaScript*，2017 年，第 4 章“Composing Functions”。<https://github.com/getify/Functional-Light-JS>
