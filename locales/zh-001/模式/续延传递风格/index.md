---
title: 续延传递风格
slug: 续延传递风格
category: functional
kind: pattern
summary: 编写从不直接返回结果、而是接收一个额外的函数（即续体）并用结果调用它的函数，使控制流成为一个显式的值。
aliases:
  - CPS
tags:
  - control-flow
  - recursion
  - asynchrony
  - compilers
related:
  - 蹦床
  - 回调地狱
  - future-与-promise
  - 高阶函数
  - 闭包
  - 单子
  - 面向铁路编程
---
# 续延传递风格

## 概要

在[续体传递风格](https://en.wikipedia.org/wiki/Continuation-passing_style)（CPS）中，一个函数不会把它的结果返回给它的调用方。它接受一个额外的参数，即*续体*（continuation），这是一个代表“计算的其余部分”的函数，而它以用结果调用那个续体作为结束。因为“接下来发生什么”变成了一个普通的值，你可以稍后再调用它（异步）、调用好几个中的一个（提前退出和错误处理）、从一个循环而不是从栈中调用它（深度递归），或者根本不调用它（取消）。

## 别名

CPS。直接针对一个 API 编写的这种风格常常被简单地称为“回调”；Node.js 的 `(err, result) => ...` 约定就是带有一个同时承载两种结果的单一续体的 CPS。

## 意图

让控制流变得显式并成为一等公民，使返回、失败、挂起和恢复成为你的代码通过调用函数来做的事情，而不是运行时用[调用栈](https://en.wikipedia.org/wiki/Call_stack)隐式地做的事情。

## 问题

一家制造公司通过汇总物料清单（BOM）为它的产品定价。一辆成品自行车包含一个车架和两个车轮；一个车轮包含一个轮圈、一个轮毂和 32 根辐条；一个轮毂包含轴承；依此类推。一个组件的成本是它自己的人工成本，加上每一个部件按数量加权的成本。

显而易见的递归函数 `cost(part) = part.labor + sum(cost(child) * quantity)` 是正确而清晰的。它对自行车运行得很好。然后公司从一个供应商的产品生命周期管理系统中导入了 BOM，在那里可配置的产品被建模为由单一部件的“变体”包装器组成的长长的链条。有些链条有几万层深。汇总崩溃了，报出 `RangeError: Maximum call stack size exceeded`。算法是线性的，数据也能放进内存，而程序仍然死掉了，因为语言为每一次挂起的加法保留一个栈帧，而栈很小。

第二个问题存在于同一个服务中。在一个价格被发布之前，它要经过一个审批步骤：一次可能批准、拒绝或者上报给一个人的利润率检查。第一个版本返回一个状态对象，而每一个调用方都针对这个状态编写了一架 `if` 梯子，有时会忘记上报的情况。

两个问题都来自于让“接下来发生什么”保持隐式。在第一种情况下，栈持有着它；在第二种情况下，调用方的 `if` 梯子重建了它。

## 背景与制约因素

- **调用栈是有限的。** JavaScript 引擎给你的是几千到几万个栈帧，而不是几百万个，并且不能可靠地消除[尾调用](https://en.wikipedia.org/wiki/Tail_call)。
- **递归代码是最清晰的形式**，对于树形的数据来说。把它重写为一个带有显式栈的手工循环很容易出错。
- **有些操作有好几种结果**（批准、拒绝、上报），每一种都通向不同的后续步骤。
- **有些结果稍后才到达。** I/O 在当前调用已经返回之后才完成。
- **可读性很重要。** 手工编写的 CPS 会深度嵌套，并可能变成[回调地狱](../回调地狱/)。
- **编译器需要一种简单、显式的中间形式**，在其中每一个中间值都被命名，每一次跳转都是显式的。

## 解决方案

给每一个函数一个类型为 `(result) => R` 的额外参数 `k`，并且不写 `return x`，而是写 `return k(x)`。一个调用另一个函数的函数会传递一个新的续体，说明要如何处理内部的结果。现在每一次调用都是一次尾调用，因为在它之后没有任何事情要做：剩余的工作存在于续体之中。

好几种有用的技术都建立在这一步之上：

- **多个续体。** 为每一种结果传递一个续体，例如 `onApproved`、`onRejected` 和 `onEscalated`。被调用方选择调用哪一个；调用方不可能忘记一种情况，因为它必须提供所有的续体。
- **异步续体。** 稍后从一次 I/O 完成中调用 `k`。这就是基于回调的 API 的工作方式。
- **栈安全的递归。** 把 CPS 与一个[蹦床](../蹦床/)结合起来：不是直接调用下一个步骤，而是返回对它的一个描述，并让一个循环来运行这些步骤。挂起的工作存在于堆上的续体闭包之中，而不是在栈帧之中。
- **编译。** 把源程序翻译为 CPS，使求值顺序、中间值以及控制转移（异常、生成器、[call/cc](https://en.wikipedia.org/wiki/Call-with-current-continuation)）全部变得显式。

参与者有：

- **CPS 函数**：接受它的正常参数，再加上一个或多个续体。
- **续体**：一个接收一个结果并继续进行计算的函数。
- **初始续体**：在顶层提供的、类似恒等函数的函数，它把 CPS 世界转回为一个普通的值。
- **驱动器**（可选）：一个调用续体的蹦床循环或事件循环。

## 结构

```mermaid
flowchart TD
    A["rollUp(bike, k0)"] --> B["rollUp(frame, k1)"]
    B -->|"k1(frameCost)"| C["rollUp(wheel, k2)"]
    C -->|"k2(wheelCost)"| D["k0(labor + frame + 2 x wheel)"]
    D --> E[[trampoline loop returns the value]]
```

每一次调用都交给它的子级一个续体（`k1`、`k2`），这个续体知道一旦子级的成本被知晓后要如何恢复。没有任何调用在栈上等待另一个调用返回；相反，作为堆上的闭包被持有的续体链条，记录着挂起的工作。蹦床反复运行“下一个步骤”，直到出现一个最终的值。

## 示例

直接风格的汇总，它是正确的，但不是栈安全的：

```typescript
interface BomLine { readonly part: Part; readonly quantity: number }
interface Part { readonly sku: string; readonly laborCents: number; readonly components: readonly BomLine[] }

function rollUpDirect(part: Part): number {
  let total = part.laborCents;
  for (const line of part.components) total += rollUpDirect(line.part) * line.quantity;
  return total;
}
```

CPS 版本，由一个蹦床驱动。每一个步骤要么返回一个最终的值，要么返回下一个步骤的一个 thunk：

```typescript
type Step<T> = { readonly done: true; readonly value: T } | { readonly done: false; readonly next: () => Step<T> };
type Cont<A, T> = (a: A) => Step<T>;

const done = <T>(value: T): Step<T> => ({ done: true, value });
const more = <T>(next: () => Step<T>): Step<T> => ({ done: false, next });

function runTrampoline<T>(step: Step<T>): T {
  while (!step.done) step = step.next();
  return step.value;
}

function rollUpK<T>(part: Part, k: Cont<number, T>): Step<T> {
  return sumLinesK(part.components, 0, 0, (componentsCents) => k(part.laborCents + componentsCents));
}

function sumLinesK<T>(lines: readonly BomLine[], index: number, acc: number, k: Cont<number, T>): Step<T> {
  const line = lines[index];
  if (line === undefined) return more(() => k(acc));
  return more(() =>
    rollUpK(line.part, (partCents) => sumLinesK(lines, index + 1, acc + partCents * line.quantity, k)),
  );
}

const rollUpCost = (root: Part): number => runTrampoline(rollUpK(root, (cents) => done(cents)));

// A supplier BOM: 100,000 levels of variant wrappers around a bearing.
let deep: Part = { sku: "BRG-6001", laborCents: 120, components: [] };
for (let i = 0; i < 100_000; i++) {
  deep = { sku: `VAR-${i}`, laborCents: 0, components: [{ part: deep, quantity: 1 }] };
}

console.log(rollUpCost(deep)); // 120
try {
  rollUpDirect(deep);
} catch (e) {
  console.log((e as Error).name); // "RangeError": stack overflow in direct style
}
```

每种结果一个续体的审批工作流。类型强制每一个调用方说明在每一种情况下会发生什么：

```typescript
interface PriceProposal { sku: string; costCents: number; priceCents: number; proposedBy: string }

interface ApprovalHandlers<R> {
  approved: (p: PriceProposal) => R;
  rejected: (p: PriceProposal, reason: string) => R;
  escalated: (p: PriceProposal, approverRole: "pricing-manager" | "finance-director") => R;
}

function reviewPrice<R>(p: PriceProposal, k: ApprovalHandlers<R>): R {
  if (p.priceCents <= p.costCents) return k.rejected(p, "price at or below cost");
  const margin = (p.priceCents - p.costCents) / p.priceCents;
  if (margin < 0.1) return k.escalated(p, "finance-director");
  if (margin < 0.25) return k.escalated(p, "pricing-manager");
  return k.approved(p);
}

// One caller publishes; another only explains. Neither re-inspects a status object.
const publish = (p: PriceProposal) =>
  reviewPrice(p, {
    approved: (ok) => `published ${ok.sku} at ${ok.priceCents}`,
    rejected: (bad, reason) => `rejected ${bad.sku}: ${reason}`,
    escalated: (pending, role) => `queued ${pending.sku} for ${role}`,
  });

console.log(publish({ sku: "BIKE-ROAD-56", costCents: 61_000, priceCents: 89_900, proposedBy: "dana" }));
```

汇总读起来仍然像递归，但调用栈从不会超过几个帧：蹦床循环调用 `next`，而它立即带着下一个步骤返回。栈本来会使用的内存，现在是堆上的一串闭包，而堆要大得多。

## 何时使用

- 在一门没有保证尾调用消除的语言中，对树、图或长链进行深度的或无界的递归，与一个蹦床结合使用。
- 一个操作有好几种不同的结果，而你希望每一个调用方都显式地处理所有的结果。
- 你正在编写一个编译器、解释器或代码生成器；CPS 是一种标准的中间表示，而一个用 CPS 编写的解释器可以简单地实现异常、生成器和提前退出。
- 你需要把“计算的其余部分”捕获为一个值，用于回溯搜索、协程或可恢复的工作流。
- 你正在适配或包装一个基于回调的 API，并希望精确地理解它的控制流。

## 何时不使用

- TypeScript 中普通的异步应用程序代码。使用 promise 和 `async`/`await`，编译器和运行时会替你把它们变成续体，并带有更好的错误传播和栈跟踪。参见[Future 与 Promise](../future-与-promise/)。
- 永远不会接近栈限制的浅层递归。直接风格更清晰。
- 两种结果的成功与失败流程，在那里一个带有[面向铁路编程](../面向铁路编程/)的[结果类型](../结果类型/)更易于组合和测试。
- 由一个不熟悉这种风格的团队维护的代码。手工编写的 CPS 很容易出现微妙的错误（调用一个续体两次，或者从不调用），并且很难审查。
- 为每一个步骤分配一个闭包会主导代价的热路径。重写为一个带有手工栈的显式循环。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 控制流（返回、失败、挂起）成为一个一等的值。 | 代码会嵌套和反转；读者必须跟随续体，而不是从上到下阅读。 |
| 每一次调用都是一次尾调用，所以一个蹦床会让深度递归变得栈安全。 | 每一个步骤都分配一个闭包；比直接递归或一个循环更慢。 |
| 多个续体强制调用方处理每一种结果。 | 很容易调用一个续体两次或者忘记调用它，而编译器帮不上忙。 |
| 天然地适合异步 API 和事件循环。 | 错误处理和栈跟踪比使用 promise 或异常时更差。 |
| 让求值顺序变得显式的标准编译器中间形式。 | 在大多数现代的应用程序代码中并不惯用。 |

核心矛盾在于能力与可读性之间。CPS 可以表达任何你喜欢的控制流，这就是为什么编译器喜爱它，也是为什么它是 promise、生成器和 `async` 函数的基础。同样的通用性，如果手工编写，会产生难以阅读并且容易出错的代码。在 CPS 的能力能够解决一个具体问题（栈深度、多路结果、解释器）的地方使用它，而在其他所有地方让语言来生成它。

## 实现要点

- **为续体标注类型。** 让最终答案的类型成为一个泛型参数（上面的 `T`），使同一个 CPS 函数可以与任何初始续体一起工作。
- **蹦床必须弹跳。** 每一条路径都必须迅速地返回一个 `Step`。如果一个续体直接调用另一个 CPS 函数，而那个函数又直接调用下一个续体，栈就会再次增长。把递归调用包装在 `more` 中。
- **恰好调用一次。** 对于非回溯的代码，每一个续体都应当在每一条路径上恰好被调用一次。添加对调用进行计数的测试；审批工作流中的一次重复调用可能会发布两次。
- **异步 CPS。** Node.js 风格的回调把 `(error, result)` 作为一个单一的续体。用 `util.promisify` 或一个 `new Promise` 包装它们一次，并把 CPS 留在边界处。
- **与单子的关系。** 带有一个固定答案类型的 CPS 函数构成了续体单子。粗略地说，promise 就是被存储起来、并且最多被调用一次的续体。
- **编译器。** Appel 的 *Compiling with Continuations* 描述了 Standard ML of New Jersey 编译器如何把 CPS 用作它的中间语言，而 Kennedy 的“Compiling with Continuations, Continued”重新审视了它与诸如 A-范式和[静态单赋值形式](https://en.wikipedia.org/wiki/Static_single-assignment_form)之类的替代方案之间的权衡。

## 已知应用

- Standard ML of New Jersey 通过一个 CPS 中间表示进行编译，如 Appel 所描述的那样。
- Scheme 通过 `call-with-current-continuation` 直接暴露续体，而许多 Scheme 实现在内部使用 CPS。
- 在基于 promise 的变体被添加之前，Node.js 的核心 API 历来使用错误优先的回调，这是一种 CPS 约定。
- 实现 `async`/`await` 和生成器的编译器（例如，向较旧的 JavaScript 目标进行降级编译的 TypeScript）会把函数转换为通过续体恢复的状态机。

## 相关模式

- [蹦床](../蹦床/)：把 CPS 变成栈安全的迭代的驱动循环。
- [回调地狱](../回调地狱/)：应用程序代码中深度嵌套的手工编写的续体这一反模式。
- [Future 与 Promise](../future-与-promise/)：一个把续体存储起来以备稍后使用的值，通常用来取代异步的 CPS。
- [高阶函数](../高阶函数/)：CPS 函数在构造上就是高阶的。
- [闭包](../闭包/)：续体以闭包的形式捕获挂起的工作以及它所需要的变量。
- [单子](../单子/)：续体单子把 CPS 组合封装在 `bind` 之后。
- [面向铁路编程](../面向铁路编程/)：一种用返回值而不是两个续体来表达的、有两种结果的流程。

## 参考文献与延伸阅读

- Andrew W. Appel，*Compiling with Continuations*，Cambridge University Press，1992 年。
- Gerald Jay Sussman 和 Guy L. Steele Jr.，“Scheme: An Interpreter for Extended Lambda Calculus”，MIT AI Memo 349，1975 年。引入了“续体传递风格”这个术语。
- John C. Reynolds，“The Discoveries of Continuations”，*Lisp and Symbolic Computation* 6，1993 年。
- Gordon D. Plotkin，“Call-by-name, call-by-value and the lambda-calculus”，*Theoretical Computer Science* 1(2)，1975 年。
- Daniel P. Friedman 和 Mitchell Wand，*Essentials of Programming Languages*，第 3 版，MIT Press，2008 年。关于续体传递解释器和 CPS 转换的章节。
- Andrew Kennedy，“Compiling with Continuations, Continued”，*Proceedings of the 12th ACM SIGPLAN International Conference on Functional Programming*（ICFP），2007 年。
- Node.js 文档，“JavaScript Asynchronous Programming and Callbacks”。<https://nodejs.org/en/learn/asynchronous-work/javascript-asynchronous-programming-and-callbacks>
- Wikipedia，“Continuation-passing style”。<https://en.wikipedia.org/wiki/Continuation-passing_style>
- Wikipedia，“Continuation”。<https://en.wikipedia.org/wiki/Continuation>
