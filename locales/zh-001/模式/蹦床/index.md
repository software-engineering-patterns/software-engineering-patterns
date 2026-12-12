---
title: 蹦床
slug: 蹦床
category: functional
kind: pattern
summary: 通过让每一个步骤返回对下一次调用的一个描述、然后由一个小循环来运行它，而不是直接调用它，让深度递归或相互递归变得栈安全。
aliases:
  - 蹦床风格
  - 栈安全的递归
  - Trampolined Style
  - Stack-Safe Recursion
tags:
  - recursion
  - stack-safety
  - tail-calls
  - interpreters
related:
  - 续延传递风格
  - 惰性求值
  - 自由单子
  - 折叠
  - 单子
  - 有限状态机
  - 闭包
  - 解释器模式
---
# 蹦床

## 概要

一个蹦床在不把你的算法重写为一个循环的情况下，把递归变成迭代。一个函数不是调用下一个步骤，而是返回一个小的值，说明“接下来调用这个”（一个 thunk）或者“这是答案”。一个驱动循环不断地弹跳：它调用 thunk，查看返回回来的东西，并重复这一过程，直到它得到一个答案。[调用栈](https://en.wikipedia.org/wiki/Call_stack)从不会增长到超过几个帧，所以递归深度受限于内存，而不是受限于栈。

## 别名

蹦床风格（trampolined style）、栈安全的递归（stack-safe recursion）。驱动器有时被称为运行循环（run loop）或弹跳循环（bounce loop）。

## 意图

通过用返回的对调用的描述取代直接调用，并在一个循环中执行它们，让一个以递归风格编写的程序可以在一门不消除[尾调用](https://en.wikipedia.org/wiki/Tail_call)的语言或运行时中运行到任何深度。

## 问题

一家支付公司导入银行对账单文件。每一条记录都是一行逗号分隔的值，而有些字段带有引号，使它们可以包含逗号和转义的引号。解析器被编写为一个小的[有限状态机](https://en.wikipedia.org/wiki/Finite-state_machine)，其中每一个状态都是一个函数：`inField` 处理普通的字符，`inQuoted` 处理引号之内的字符，`afterQuote` 决定一个引号是结束了字段还是被转义了。每一个状态读取一个字符，并用下一个索引调用下一个状态。代码很简短，与规范相对应，并且测试都通过了。

然后一家银行发来了一份对账单，其中一个备注字段包含一个 400 KB 的 base64 附件。每一个字符都是一次嵌套的调用，而解析器以 `RangeError: Maximum call stack size exceeded` 死掉了。导入作业崩溃了，整个批次被重试，然后又崩溃了。

这些函数是尾递归的：每一个状态的最后一个动作是调用下一个状态。在一门有着正确的尾调用的语言中，这些调用会重用当前的栈帧。ECMAScript 2015 规范确实要求在严格模式下有正确的尾调用，但在实践中只有 Safari 的 JavaScriptCore 实现了它们；V8（Node.js、Chrome）和 SpiderMonkey（Firefox）都没有。JVM、Python 和 Go 一般也不消除尾调用。

你可以把解析器重写为一个带有一个 `state` 变量和一个 `switch` 的大 `while` 循环。这是可行的，但让代码读起来像规范的相互递归就消失了。同样的问题也会出现在非尾递归中：折叠一棵深度嵌套的树、对一长串规则引用进行求值，或者遍历一个由一次出了问题的数据导入构建出来的链表。

## 背景与制约因素

- **递归是自然的表达方式。** 状态机、树的遍历和解释器以函数调用函数的方式读起来最好。
- **栈很小，并且是固定的。** 一个典型的 JavaScript 引擎允许大约一万个数量级的栈帧，而确切的限制随着引擎、平台和栈帧的大小而变化。
- **输入的大小不在你的控制之下。** 真实的数据偶尔会比测试数据大得多或者深得多。
- **尾调用消除是不可移植的。** 你不能依赖运行时替你完成它。
- **性能很重要，但不能不惜任何代价。** 为每一个步骤分配一个 thunk 比一个手工编写的循环更慢，但比一次崩溃要廉价得多。
- **代码必须保持可测试和可读。** 一次机械式的转换，比一次没有人能审查的巧妙重写更好。

## 解决方案

改变每一个递归函数的返回类型。它不再返回 `A`，而是返回一个 `Trampoline<A>`，它要么是 `done(value)`，要么是 `more(() => nextStep)`。在函数过去进行一次尾调用 `f(x)` 的每一个地方，它现在返回 `more(() => f(x))`：调用被描述了，而没有被执行。一个单独的 `run` 函数持有一个循环，它拆开 `more` 步骤，直到到达 `done`。

每一次弹跳都会在下一个步骤开始之前返回到 `run`，所以栈的深度保持不变。代价是每一个步骤一个小对象和一个闭包。

对于不在尾位置的递归（例如，“折叠子级，然后加上我自己的值”），简单的形式是不够的，因为递归调用之后的工作仍然需要被记住。通用的蹦床增加了一个 `flatMap` 情况，意思是“运行这个，然后把结果喂给那个”。运行循环把挂起的续体保存在一个显式的、分配在堆上的栈中，而不是在调用栈中。这种通用的形式是一个[单子](../单子/)，而 Rúnar Bjarnason 在“Stackless Scala With Free Monads”中展示了它是一个在 thunk 之上的[自由单子](../自由单子/)。

参与者有：

- **步骤函数**：递归函数，被重写为返回 `Trampoline<A>`。
- **蹦床值**：`done`、`more`（一个被挂起的 thunk），以及可选的 `flatMap`（排序）。
- **运行循环**：一直弹跳到完成的驱动器，并且在通用的形式中，管理一个由续体组成的栈。

## 结构

```mermaid
sequenceDiagram
    participant Caller
    participant Run as run loop
    participant Step as step function
    Caller->>Run: run(inField(line, 0))
    loop until done
        Run->>Step: call thunk
        Step-->>Run: more(next thunk)
    end
    Step-->>Run: done(fields)
    Run-->>Caller: fields
```

调用方把一个初始的蹦床交给 `run`。每一次迭代调用当前的 thunk，它完成一步真正的工作，并返回下一个 thunk 或者最终的值。控制总是回到循环，所以无论有多少个步骤，栈都不会加深。

## 示例

简单的形式可以处理尾调用，包括相互递归。下面是问题中的那个 CSV 字段扫描器：

```typescript
type Bounce<A> = { readonly tag: "done"; readonly value: A } | { readonly tag: "more"; readonly next: () => Bounce<A> };

const done = <A>(value: A): Bounce<A> => ({ tag: "done", value });
const more = <A>(next: () => Bounce<A>): Bounce<A> => ({ tag: "more", next });

function bounce<A>(start: Bounce<A>): A {
  let current = start;
  while (current.tag === "more") current = current.next();
  return current.value;
}

interface ScanState { line: string; i: number; field: string; fields: string[] }

const emit = (s: ScanState): string[] => [...s.fields, s.field];

function inField(s: ScanState): Bounce<string[]> {
  if (s.i >= s.line.length) return done(emit(s));
  const ch = s.line[s.i];
  if (ch === ",") return more(() => inField({ ...s, i: s.i + 1, field: "", fields: emit(s) }));
  if (ch === '"' && s.field === "") return more(() => inQuoted({ ...s, i: s.i + 1 }));
  return more(() => inField({ ...s, i: s.i + 1, field: s.field + ch }));
}

function inQuoted(s: ScanState): Bounce<string[]> {
  if (s.i >= s.line.length) throw new SyntaxError("Unterminated quoted field");
  const ch = s.line[s.i];
  if (ch === '"') return more(() => afterQuote({ ...s, i: s.i + 1 }));
  return more(() => inQuoted({ ...s, i: s.i + 1, field: s.field + ch }));
}

function afterQuote(s: ScanState): Bounce<string[]> {
  if (s.i < s.line.length && s.line[s.i] === '"') {
    return more(() => inQuoted({ ...s, i: s.i + 1, field: s.field + '"' })); // escaped quote
  }
  return more(() => inField(s));
}

export const parseCsvLine = (line: string): string[] => bounce(inField({ line, i: 0, field: "", fields: [] }));

const memo = "x".repeat(400_000);
const record = parseCsvLine(`2026-03-04,ACME Ltd,"Invoice ""Q1"", paid",${memo}`);
console.log(record.length, record[2]); // 4 Invoice "Q1", paid
```

状态函数读起来与以前完全一样；只是 `return f(s)` 变成了 `return more(() => f(s))`。那个 400,000 个字符的行现在以两层的栈深度完成了解析。（一个生产环境的扫描器会避免在每一个逗号处复制 `fields`，但这里的重点是栈安全。）

非尾递归需要通用的形式。设想一张必须汇总其成本的组织结构图，其中一次迁移缺陷产生了一条有 100,000 名经理深的汇报链：

```typescript
type Trampoline<A> =
  | { readonly tag: "done"; readonly value: A }
  | { readonly tag: "suspend"; readonly thunk: () => Trampoline<A> }
  | { readonly tag: "flatMap"; readonly source: Trampoline<unknown>; readonly f: (x: unknown) => Trampoline<A> };

const pure = <A>(value: A): Trampoline<A> => ({ tag: "done", value });
const suspend = <A>(thunk: () => Trampoline<A>): Trampoline<A> => ({ tag: "suspend", thunk });
const flatMap = <A, B>(source: Trampoline<A>, f: (a: A) => Trampoline<B>): Trampoline<B> =>
  ({ tag: "flatMap", source, f: f as (x: unknown) => Trampoline<B> });
const map = <A, B>(t: Trampoline<A>, f: (a: A) => B): Trampoline<B> => flatMap(t, (a) => pure(f(a)));

function run<A>(program: Trampoline<A>): A {
  let current: Trampoline<unknown> = program;
  const continuations: Array<(x: unknown) => Trampoline<unknown>> = [];
  for (;;) {
    if (current.tag === "suspend") {
      current = current.thunk();
    } else if (current.tag === "flatMap") {
      continuations.push(current.f);
      current = current.source;
    } else {
      const k = continuations.pop();
      if (!k) return current.value as A;
      current = k(current.value);
    }
  }
}

interface Employee { id: string; salaryCents: number; reports: readonly Employee[] }

// Reads like the naive recursive version, but never grows the call stack.
function totalCostCents(e: Employee): Trampoline<number> {
  return suspend(() =>
    e.reports.reduce<Trampoline<number>>(
      (soFar, report) => flatMap(soFar, (acc) => map(totalCostCents(report), (c) => acc + c)),
      pure(e.salaryCents),
    ),
  );
}

let chain: Employee = { id: "e-0", salaryCents: 100_000, reports: [] };
for (let n = 1; n < 100_000; n++) chain = { id: `e-${n}`, salaryCents: 100_000, reports: [chain] };

console.log(run(totalCostCents(chain))); // 10000000000
```

天真的版本 `e.salaryCents + sum(e.reports.map(totalCostCents))` 远在 100,000 层之前就会溢出。蹦床版本使用与深度成正比的堆内存，以及常数量的栈。

## 何时使用

- 递归深度依赖于你无法控制的输入：用户文件、导入的数据、深度嵌套的 JSON、长长的事件链。
- 你有相互递归的函数，例如一个状态机的各个状态或者一个递归下降解析器的各条规则，并希望保留那种结构。
- 你正在编写一个解释器、求值器或效果系统，其程序可以运行无界数量的步骤。
- 你的运行时不消除尾调用（Node.js、除 Safari 之外的浏览器、JVM、Python）。
- 你正在从一门带有尾调用消除的语言（Scheme、Haskell、OCaml）移植代码，并希望保持它的形态。

## 何时不使用

- 递归是在一个函数之上的简单尾递归。一个 `while` 循环比一个蹦床更简短、更快、更清晰。
- 深度在构造上就是有界的并且很小，例如一棵已知大小的平衡树，或者一个带有固定嵌套限制的配置文件。
- 代码位于一条热路径上，在那里为每一个步骤分配一个闭包是可以被测量出来的。手工转换为一个带有显式栈的循环。
- 你的语言保证了尾调用消除（Scheme，以及许多函数式语言实现），或者提供了一个受检查的注解（Kotlin 的 `tailrec`、Scala 的 `@tailrec`）。使用原生的设施。
- 工作无论如何都是异步的。每一个 `await` 都已经会返回到事件循环，所以一串 await 不会以同样的方式让同步栈增长，尽管它仍然可能让内存增长。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 递归深度受限于堆，而不是栈 | 每一个步骤一次分配（对象和闭包），使它比一个循环更慢 |
| 保持了代码递归的、类似规范的形态 | 返回类型在各处都会改变，这在大型代码库中具有侵入性 |
| 适用于相互递归，而那里转换为循环很笨拙 | 栈跟踪显示的是运行循环，而不是逻辑上的调用链 |
| 通用的形式可以像任何单子那样组合 | 通用的形式需要类型转换或一个更丰富的类型系统才能精确地标注类型 |
| 一次机械式的、可以审查的转换 | 很容易因为意外地直接调用一个步骤、而不是返回它而遭到破坏 |

核心矛盾在于表达力与原始效率之间。一个蹦床让你可以保留与问题相匹配的递归代码，代价是分配和间接。一个手工编写的循环更快，但常常不那么清晰，尤其是对于相互递归和非尾调用，它们迫使你自己管理一个显式的栈。在大型输入上的正确性很重要、而代码的结构有助于你把它做对的地方使用一个蹦床，并在求助于循环之前进行度量。

## 实现要点

- **永远不要从另一个步骤中直接调用一个步骤函数。** 总是返回 `more(() => next(...))`。一次直接的调用就会重新引入栈增长，而它只会在大型输入上显现出来。一个带有非常大的输入的测试是唯一可靠的防护。
- **区分 thunk 与值。** 如果你的结果类型本身可能是一个函数，那么简单的“返回一个函数以继续”的编码（就像 Clojure 的 `trampoline` 那样）就会变得有歧义；一个带标签的联合可以避免这一点。
- **在生产环境中优先使用一个库。** 诸如 Cats Effect 和 Effect（TypeScript）之类的效果系统，以及诸如 Cats 的 `Eval` 和 Scala 的 `TailCalls` 之类的工具，实现了栈安全的运行循环，并处理了各种边界情况。
- **调试。** 因为栈只显示运行循环，所以在诊断问题时，给 `run` 添加一个可选的步骤计数器或跟踪钩子。
- **与 CPS 结合使用。** [续延传递风格](../续延传递风格/)把每一次调用都变成一次尾调用；然后一个蹦床让这些尾调用变得栈安全。许多把函数式语言编译为 C 或 JavaScript 的编译器都使用这种组合。
- **注意内存。** 栈安全把深度转移到了堆中。一次有一千万个步骤的非尾递归仍然会让一千万个续体保持存活。

## 已知应用

- Clojure 的 `trampoline` 函数之所以存在，是因为 JVM 缺少尾调用消除；Clojure 的文档推荐把它用于相互递归。
- Scala 的标准库提供了 `scala.util.control.TailCalls`，带有 `done`、`tailcall` 和 `result`。
- Cats 库的 `Eval` 以及 Cats Effect `IO` 和 ZIO 的运行循环都是蹦床化的，以让长长的 `flatMap` 链条保持栈安全。
- PureScript 的 `MonadRec` 类型类，在 Phil Freeman 的论文“Stack Safety for Free”中有所描述，提供了栈安全的单子式递归。
- 把 Scheme 或其他带有尾调用的语言翻译为 C 的编译器使用蹦床来实现正确的尾调用，这种技术与 Henry Baker 的“Cheney on the M.T.A.”方法一起被讨论。

## 相关模式

- [续延传递风格](../续延传递风格/)：让每一次调用都成为一次尾调用；蹦床让这些调用在栈上变得廉价。
- [惰性求值](../惰性求值/)：一个蹦床的 `more` 步骤是一个 thunk，与惰性语言在各处使用的那种被推迟的计算相同。
- [自由单子](../自由单子/)：通用的蹦床是在 thunk 之上的自由单子，而自由单子的解释器通常都是蹦床化的。
- [单子](../单子/)：通用蹦床的 `pure` 和 `flatMap` 让它成为一个单子，所以它可以与普通的单子式代码组合。
- [折叠](../折叠/)：深层的树折叠是求助于一个蹦床的一个常见原因。
- [有限状态机](../有限状态机/)：被编写为相互递归函数的状态，是简单蹦床的经典用例。
- [闭包](../闭包/)：每一个被挂起的步骤都是一个捕获了下一次调用的参数的闭包。
- [解释器模式](../解释器模式/)：针对带有无界递归的语言的解释器需要一个栈安全的求值循环。

## 参考文献与延伸阅读

- Steven E. Ganz、Daniel P. Friedman 和 Mitchell Wand，“Trampolined Style”，*Proceedings of the ACM SIGPLAN International Conference on Functional Programming*（ICFP），1999 年。
- Rúnar Óli Bjarnason，“Stackless Scala With Free Monads”，2012 年。<https://blog.higher-order.com/assets/trampolines.pdf>
- Phil Freeman，“Stack Safety for Free”，2015 年。
- Henry G. Baker，“CONS Should Not CONS Its Arguments, Part II: Cheney on the M.T.A.”，*ACM SIGPLAN Notices*，1995 年。
- Wikipedia，“Trampoline (computing)”。<https://en.wikipedia.org/wiki/Trampoline_(computing)>
- Wikipedia，“Tail call”。<https://en.wikipedia.org/wiki/Tail_call>
- ClojureDocs，“clojure.core/trampoline”。<https://clojuredocs.org/clojure.core/trampoline>
- Scala API 文档，“scala.util.control.TailCalls”。<https://www.scala-lang.org/api/current/scala/util/control/TailCalls$.html>
