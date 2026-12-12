---
title: 模糊测试
slug: 模糊测试
category: testing
kind: pattern
summary: 向一个程序输入大量自动生成的、格式错误的或意料之外的输入，并观察崩溃、挂起和被打破的不变量。
aliases:
  - 模糊化
  - Fuzzing
  - Fuzz
tags:
  - robustness
  - security
  - input-handling
  - automation
related:
  - 基于属性的测试
  - 变异测试
  - 输入验证
  - 解析-而非验证
  - 混沌工程
  - 测试金字塔
  - 沙箱
---
# 模糊测试

## 概要

模糊测试向一个程序投掷海量生成的输入，其中大部分是奇怪的或损坏的，并标记出任何让它崩溃、挂起、耗尽内存或违反一个所陈述的不变量的输入。现代的模糊测试器会变异一个由示例输入组成的语料库，并使用代码覆盖率反馈来保留那些到达了新代码的变异，所以它们会探索那些没有人会想到要为之编写测试的深层路径。

## 别名

模糊化（fuzzing），或者简称 fuzz。覆盖率引导的模糊测试（coverage-guided fuzzing）和灰盒模糊测试（grey-box fuzzing）指的是现代占主导地位的变体。

## 意图

在一个攻击者、一个损坏的文件或一位不走运的客户之前，找到你的代码从未被设计来处理的那些输入，并把每一个都变成一个可重现的回归测试。

## 问题

你的仓库系统以 CSV 文件的形式从几十家供应商那里导入采购订单。解析器有一套扎实的单元测试：格式良好的行、一个缺失的字段、一个负的数量、一个小数位过多的价格。每一个用例都通过了。然后一家供应商的导出工具在一个数量列中写入了 `1e21`，而导入器把它当作一个整数接受了，并试图预留十万亿亿件商品。一周之后，另一个文件在价格列中包含了 `N/A`，于是解析器把 `NaN` 存储为单价，这污染了每一个涉及它的发票总额。

每一个缺陷在事后看来都显而易见，在事前却都不可见。基于示例的测试只检查它们的作者所想象的用例，而作者所想象的是代码被编写来处理的那些输入。字符串的空间是巨大的，而危险的那些（奇怪的编码、极端的数字、嵌入的分隔符、控制字符、非常长的字段）就存在于你没有在看的地方。

对于解析不可信数据的代码，风险更高。在内存不安全的语言中，这些就是会变成[缓冲区溢出](https://en.wikipedia.org/wiki/Buffer_overflow)和远程代码执行的输入；在托管语言中，它们会变成拒绝服务、数据损坏和[正则表达式拒绝服务](https://en.wikipedia.org/wiki/Regular_expression_denial_of_service)。

## 背景与制约因素

- **输入空间是浩瀚的。** 你无法枚举它们，而你关于哪些输入重要的直觉，会因为你编写代码的方式而产生偏差。
- **随机输入大多会被提前拒绝。** 纯粹的噪音很少能通过第一道语法检查，所以朴素的模糊测试只测试了前门。
- **常常没有精确的预期输出。** 对于一个随机输入，你很少知道正确的答案，所以你需要更廉价的[测试预言](https://en.wikipedia.org/wiki/Test_oracle)：“不崩溃”、“不挂起”、“能够往返”、“与一个参考实现相匹配”。
- **机器时间是廉价的；人的时间则不是。** 一个模糊测试器可以在无人看管的情况下每小时运行数百万次执行。
- **发现必须是可操作的。** 一个 40 KB 的失败输入很难调试；一个被最小化到 6 字节的输入则很容易。
- **持续集成（CI）的预算是有限的。** 有效的模糊测试要运行数小时或数天，这无法放进一次拉取请求检查之中。

## 解决方案

编写一个小的*模糊测试目标*（fuzz target）：一个接受任意字节或一个字符串、把它们传给被测代码、并且只在真正出了问题时才失败的函数。然后让一个模糊测试引擎调用它数百万次。

参与者有：

- **模糊测试目标（测试工具）**：把原始输入适配给被测代码，并断言不变量。它必须快速、确定，并且没有在调用之间持续存在的副作用。
- **种子语料库**：一组逼真的示例输入（有效的文件、录制的请求），让模糊测试器能够抢先一步，越过解析器的前门。
- **变异引擎或生成器**：通过翻转位、插入“有意思的”值、拼接语料库条目，或者在基于语法的模糊测试器中根据格式的语法进行生成，来产生新的输入。
- **反馈**：覆盖率插桩，它告诉引擎一个输入是否到达了新的代码。到达了的输入会被添加到语料库中。这正是让现代模糊测试器变得有效的原因。
- **预言**：什么算作一次失败。崩溃和未捕获的异常是基线。诸如 [AddressSanitizer](https://en.wikipedia.org/wiki/AddressSanitizer) 之类的消毒器会把悄无声息的内存错误变成崩溃；你自己的断言会把逻辑错误变成崩溃。
- **最小化器和崩溃存储**：把每一个失败的输入缩减为一个小的重现用例并保存它，使它可以成为一个永久的回归测试。

这项技术来自 Barton Miller 于 1988 年在威斯康星大学教授的一门研究生课程，并由 Miller、Lars Fredriksen 和 Bryan So 在 1990 年发表。他们把随机字符通过管道输入到标准的 UNIX 实用程序中，让其中大约四分之一到三分之一崩溃或挂起。由 Michał Zalewski 的 American Fuzzy Lop（AFL）和 LLVM 的 libFuzzer 所普及的覆盖率引导，把它变成了一种主流的工程实践。

## 结构

```mermaid
flowchart LR
    Seeds[Seed corpus] --> Corpus[(Corpus)]
    Corpus --> Pick[Pick an input]
    Pick --> Mutate[Mutate]
    Mutate --> Target[Fuzz target]
    Target -->|new coverage| Corpus
    Target -->|crash, hang, or invariant broken| Minimize[Minimize]
    Minimize --> Crashes[(Crash store)]
    Crashes --> Regression[Regression tests]
```

引擎反复地从语料库中挑选一个输入，变异它，然后运行目标。如果这次运行到达了之前没有任何输入到达过的代码，新的输入就会加入语料库，并成为进一步变异的垫脚石。如果这次运行失败了，引擎就把输入缩减为仍然会失败的最小版本，并存储它。开发者修复缺陷，并把重现用例作为一个普通的单元测试提交，使同样的缺陷不会再回来。

## 示例

这是问题陈述中的那个订单行解析器，它的缺陷原封未动。

```typescript
// src/order-import.ts
export class OrderImportError extends Error {
  constructor(message: string, readonly line: string) {
    super(message);
    this.name = "OrderImportError";
  }
}

export interface OrderLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

const SKU_PATTERN = /^[A-Z0-9][A-Z0-9-]{2,31}$/;

export function parseOrderLine(line: string): OrderLine {
  const fields = line.split(",").map((field) => field.trim());
  if (fields.length !== 3) throw new OrderImportError("expected 3 fields", line);

  const [sku, rawQuantity, rawPrice] = fields as [string, string, string];
  if (!SKU_PATTERN.test(sku)) throw new OrderImportError("invalid SKU", line);

  const quantity = Number(rawQuantity);
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new OrderImportError("invalid quantity", line);
  }

  const unitPriceCents = Math.round(Number(rawPrice) * 100);
  return { sku, quantity, unitPriceCents };
}

export function formatOrderLine(order: OrderLine): string {
  return `${order.sku},${order.quantity},${(order.unitPriceCents / 100).toFixed(2)}`;
}
```

预言陈述了什么必须始终成立。它永远不需要知道一个具体输入的正确答案：用 `OrderImportError` 拒绝总是可以接受的，任何其他的异常都是一个缺陷，而任何被接受的行都必须满足不变量，并能在一次格式化再重新解析的往返中存活下来。

```typescript
// fuzz/order-line.oracle.ts
import { isDeepStrictEqual } from "node:util";
import {
  formatOrderLine,
  OrderImportError,
  parseOrderLine,
  type OrderLine,
} from "../src/order-import.js";

export function checkOrderLine(line: string): string | null {
  let parsed: OrderLine;
  try {
    parsed = parseOrderLine(line);
  } catch (error) {
    return error instanceof OrderImportError ? null : `unexpected ${String(error)}`;
  }
  if (!Number.isSafeInteger(parsed.quantity) || parsed.quantity < 1) {
    return `quantity out of range: ${parsed.quantity}`;
  }
  if (!Number.isSafeInteger(parsed.unitPriceCents) || parsed.unitPriceCents < 0) {
    return `price out of range: ${parsed.unitPriceCents}`;
  }
  const reparsed = parseOrderLine(formatOrderLine(parsed));
  return isDeepStrictEqual(reparsed, parsed) ? null : "round trip changed the order line";
}
```

一个覆盖率引导的引擎是真正工作的正确工具，但一个小的变异模糊测试器能展示其中的活动部件。它使用一个设定了种子的[伪随机数生成器](https://en.wikipedia.org/wiki/Pseudorandom_number_generator)，使每一次运行都是可重现的，用字符级编辑和“有意思的”记号的混合来变异种子，并最小化它所找到的任何东西。

```typescript
// fuzz/run-order-line-fuzz.ts
import { checkOrderLine } from "./order-line.oracle.js";

type Rng = () => number;

function mulberry32(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const INTERESTING = [
  "", " ", ",", "-1", "0", "1e21", "NaN", "N/A", "0x1F", "Infinity",
  "9".repeat(400), String.fromCharCode(0),
];
const pick = <T>(items: readonly T[], rng: Rng): T => items[Math.floor(rng() * items.length)]!;

function mutate(input: string, rng: Rng): string {
  const at = Math.floor(rng() * (input.length + 1));
  switch (Math.floor(rng() * 4)) {
    case 0: // delete a character
      return input.slice(0, at) + input.slice(at + 1);
    case 1: // insert a random ASCII character
      return input.slice(0, at) + String.fromCharCode(Math.floor(rng() * 128)) + input.slice(at);
    case 2: { // replace one field with an interesting token
      const fields = input.split(",");
      fields[Math.floor(rng() * fields.length)] = pick(INTERESTING, rng);
      return fields.join(",");
    }
    default: // splice the string with a shifted copy of itself
      return input.slice(0, at) + input.slice(Math.floor(rng() * input.length));
  }
}

const kindOf = (failure: string): string => failure.split(":")[0]!;

function minimize(input: string, kind: string): string {
  let current = input;
  for (let i = 0; i < current.length; ) {
    const candidate = current.slice(0, i) + current.slice(i + 1);
    const failure = checkOrderLine(candidate);
    if (failure !== null && kindOf(failure) === kind) current = candidate;
    else i++;
  }
  return current;
}

export function fuzzOrderLines(seed: number, iterations: number): Map<string, string> {
  const rng = mulberry32(seed);
  const corpus = ["ABC-123,2,19.99", "WIDGET-9,100,0.50", "X1Y,1,1000"];
  const failures = new Map<string, string>(); // failure kind -> minimized input

  for (let i = 0; i < iterations; i++) {
    let input = pick(corpus, rng);
    for (let edits = 1 + Math.floor(rng() * 3); edits > 0; edits--) input = mutate(input, rng);

    const failure = checkOrderLine(input);
    if (failure === null) continue;
    const kind = kindOf(failure);
    if (!failures.has(kind)) failures.set(kind, JSON.stringify(minimize(input, kind)));
  }
  return failures;
}

for (const [kind, input] of fuzzOrderLines(20_261_211, 200_000)) {
  console.log(`${kind}: ${input}`);
}
```

用这个种子，运行大约在一秒钟之内完成，并报告了三个被最小化的输入。`"C23,2,N"` 打破了价格不变量，因为 `Number("N")` 是 `NaN`。`"X1Y,9999999999999999,"` 打破了数量不变量：这个数字对 JavaScript 来说是一个整数，但超出了安全范围，而空的价格悄悄地变成了零。`"X1Y,1,-0"` 打破了往返，因为解析器保留了一个负零，而格式化把它变成了 `0.00`。注意它没有报告什么：`0x1F` 被欣然接受为数量 31，因为这没有打破任何所陈述的不变量。一个预言只能捕获它所说出的东西。每一个被最小化的输入都成为一个单元测试，而修复的方法是用明确的模式来解析字段（数量用 `/^\d{1,6}$/`，价格用 `/^\d{1,7}(\.\d{1,2})?$/`），而不是信任 `Number`，这符合[解析-而非验证](../解析-而非验证/)的精神。

对于持续的模糊测试，把一个覆盖率引导的引擎指向同一个预言。使用 Jazzer.js 时，目标是一个导出了一个 `fuzz` 函数的模块：

```typescript
// fuzz/order-line.jazzer.ts
import { checkOrderLine } from "./order-line.oracle.js";

export function fuzz(data: Buffer): void {
  const failure = checkOrderLine(data.toString("utf8"));
  if (failure !== null) throw new Error(failure);
}
```

引擎对解析器进行插桩，扩充一个语料库目录，并把每一个导致崩溃的输入写入一个你可以重放的文件。

## 何时使用

- 任何跨越信任边界的格式的解析器、解码器和反序列化器：文件上传、网络协议、配置、查询语言。
- 用内存不安全的语言编写的代码，或者从托管代码中调用的原生扩展。
- 拥有一个廉价而强大的预言的函数：往返（先编码再解码）、针对一个参考实现的差分检查，或者输出上的不变量。
- 对安全敏感的组件，例如认证令牌处理、图像处理和压缩。
- 成熟的代码，它基于示例的测试全部通过，而它的缺陷报告却不断来自“奇怪的输入”。

## 何时不使用

- 其行为依赖于无法在运行之间重置的外部状态的代码，例如一个在线的数据库或一个远程 API。改为对一个纯的核心进行模糊测试。
- 每一个输入都是有效的、唯一的问题是业务规则是否正确的逻辑。[基于属性的测试](../基于属性的测试/)或示例测试能更好地表达那些规则。
- 作为每一个拉取请求上一道有着很长时间预算的关卡。在 CI 中运行简短的冒烟模糊测试，并在专用的基础设施上进行长时间的测试活动。
- 用来衡量你的测试是否良好。那是[变异测试](../变异测试/)，它变异的是代码而不是输入。
- 用来测试对诸如连接中断之类的基础设施故障的弹性；使用故障注入或[混沌工程](../混沌工程/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 找到没有人想到要去测试的缺陷 | 只和它的预言一样好；没有打破任何不变量的逻辑缺陷不会被发现 |
| 在无人看管的情况下运行，并随硬件扩展 | 需要长时间的运行，而结果是异步到达的 |
| 产生被最小化的、可重现的失败输入 | 高度结构化的输入需要语法或自定义变异器才能深入 |
| 在与安全相关的内存和解析缺陷方面尤其强大 | 不确定的目标会产生你无法重现的发现 |
| 不断增长的语料库兼作一个回归测试套件 | 测试工具需要随着 API 的变化而维护 |

核心矛盾在于广度与深度之间。无结构的变异探索得很广，但它的大部分时间都花在了被第一道检查拒绝的输入上。结构感知的模糊测试（语法、有类型的输入提供器、记号字典）能深入到逻辑之中，代价是编码了关于格式的假设，而这些恰恰是一个模糊测试器本应去挑战的假设。大多数团队两者都做：一个用于深度的结构化测试工具，以及一个位于最外层边界的原始字节测试工具。

## 实现要点

- **让目标保持确定。** 为任何随机性设定种子、冻结时间，并重置全局状态，否则引擎的覆盖率反馈就会变成噪音。[封闭测试](../封闭测试/)的纪律在这里直接适用。
- **用真实的数据作为种子。** 一个由逼真文件组成的语料库，让模糊测试器能从解析器的内部而不是它的前门开始。
- **添加一个字典。** 你的格式的关键字、分隔符和魔数能极大地加快发现的速度。
- **在原生代码中与消毒器一起运行**：AddressSanitizer、UndefinedBehaviorSanitizer 和 MemorySanitizer 会把潜在的错误变成立即的崩溃。
- **隔离运行。** 生产级的引擎在时间和内存限制下运行目标，常常是在一个单独的进程中，因为一个同步的无限循环无法从 JavaScript 内部被中断。把一次超时当作一项发现。
- **提交重现用例。** 每一次崩溃都成为一个有名字的单元测试，而语料库目录值得签入，或者在 CI 运行之间进行缓存。
- **了解它与基于属性的测试之间的区别。** 两者都会生成输入并检查属性。基于属性的工具生成有类型的值，在单元测试套件之内运行几百个用例，并进行结构化的收缩。模糊测试器处理的是字节或字符串，使用覆盖率反馈，并运行数小时。这条边界正在变得模糊：诸如 fast-check 和 Hypothesis 之类的库借鉴了模糊测试的思想，而一些模糊测试器也接受有类型的输入。

## 已知应用

- OSS-Fuzz 是 Google 面向开源项目的持续模糊测试服务，它在 ClusterFuzz 基础设施上运行 libFuzzer、AFL++ 以及其他引擎。
- American Fuzzy Lop（AFL）及其社区继任者 AFL++ 已经在一长串被广泛使用的库和工具中发现了缺陷。
- LLVM libFuzzer 是一个面向 C 和 C++ 的进程内覆盖率引导引擎。
- 自 Go 1.18 起，Go 就在它的标准工具链中内置了模糊测试（`go test -fuzz`）。
- Jazzer 和 Jazzer.js 把覆盖率引导的模糊测试带到了 JVM 和 Node.js。
- 自 1990 年以来，威斯康星大学的模糊测试研究已经在几十年间、在多个平台上被重复进行。

## 相关模式

- [基于属性的测试](../基于属性的测试/)：最近的亲戚；在单元测试套件之内使用有类型的生成器和明确的属性，而不是长时间的、覆盖率引导的测试活动。
- [变异测试](../变异测试/)：变异代码来为测试打分，而模糊测试变异输入来寻找缺陷。
- [输入验证](../输入验证/)：模糊测试最常证明其不完整的那道防线。
- [解析-而非验证](../解析-而非验证/)：一种让解析器更容易进行模糊测试、也更难被打破的设计。
- [混沌工程](../混沌工程/)：向运行中的基础设施注入故障，而模糊测试向代码注入格式错误的数据。
- [沙箱](../沙箱/)：当一个你无法完全进行模糊测试的解析器遇到恶意输入时，控制住损害。
- [测试金字塔](../测试金字塔/)：模糊测试目标通常位于单元层，与快速的测试为邻。

## 参考文献与延伸阅读

- Barton P. Miller、Lars Fredriksen 和 Bryan So，“An Empirical Study of the Reliability of UNIX Utilities”，*Communications of the ACM*，1990 年。<https://doi.org/10.1145/96267.96279>
- Barton P. Miller 等，“Fuzz Testing of Application Reliability”，威斯康星大学。<https://pages.cs.wisc.edu/~bart/fuzz/>
- Andreas Zeller、Rahul Gopinath、Marcel Böhme、Gordon Fraser 和 Christian Holler，*The Fuzzing Book*，CISPA 亥姆霍兹信息安全中心。<https://www.fuzzingbook.org/>
- Michael Sutton、Adam Greene 和 Pedram Amini，*Fuzzing: Brute Force Vulnerability Discovery*，Addison-Wesley，2007 年。
- LLVM 项目，“libFuzzer: a library for coverage-guided fuzz testing”。<https://llvm.org/docs/LibFuzzer.html>
- Google，OSS-Fuzz 文档。<https://google.github.io/oss-fuzz/>
- Michał Zalewski，American Fuzzy Lop。<https://lcamtuf.coredump.cx/afl/>
- The Go Authors，“Go Fuzzing”。<https://go.dev/doc/security/fuzz/>
- Code Intelligence，Jazzer.js。<https://github.com/CodeIntelligenceTesting/jazzer.js>
- Wikipedia，“Fuzzing”。<https://en.wikipedia.org/wiki/Fuzzing>
