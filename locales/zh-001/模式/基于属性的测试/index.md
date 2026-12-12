---
title: 基于属性的测试
slug: 基于属性的测试
category: testing
kind: pattern
summary: 陈述你的代码必须始终遵守的普遍规则，然后让一个工具生成数百个随机输入来尝试打破它们，并把任何失败收缩为一个最小的示例。
aliases:
  - 生成式测试
  - QuickCheck 式测试
  - Generative Testing
  - QuickCheck-style Testing
tags:
  - test-generation
  - test-oracle
  - randomized-testing
  - unit-testing
related:
  - 模糊测试
  - 参数化测试
  - 变异测试
  - 特征测试
  - 批准测试
  - 纯函数
  - 契约式设计
  - 测试驱动开发
---
# 基于属性的测试

## 概要

在基于属性的测试中，你描述一个属性，也就是一个对每一个有效输入都应当成立的陈述（“把一笔金额拆分成分期付款永远不会丢失一美分”），以及要尝试的输入的种类。框架生成许多随机输入，针对每一个检查这个属性，而当其中一个失败时，就把它收缩为它所能找到的、仍然会失败的最小输入。Koen Claessen 和 John Hughes 在 2000 年通过 Haskell 的 QuickCheck 引入了这种方法；它现在已经存在于大多数语言中，包括 TypeScript 的 fast-check。

## 别名

生成式测试（generative testing）。QuickCheck 式测试，得名于最初的那个库。

## 意图

通过在一个大的、多样的、自动生成的输入空间上测试普遍规则，而不是只测试少数几个精心挑选的示例，来找出那些你没有想到要写下来的用例中的缺陷。

## 问题

你的支付团队支持分期付款计划。一位购买一件 100 美元商品的客户可以分 3 次付款，所以代码必须把 10,000 美分拆分成 3 个整数金额。你编写了那个显而易见的函数和三个基于示例的测试：10,000 分成 2 份、9,999 分成 3 份、100 分成 4 份。全部通过。你发布了。

一个月之后，财务部门报告说，有少数几个计划的最后一期是负一美分。这个缺陷只在总额与份数的特定组合下出现，在这些组合中，把每一期向上取整会加出比总额更多的金额。你的三个示例都没有碰到那种组合，因为你选择的是你已经理解了的示例。基于示例的测试检查的是作者所想象的那些用例；缺陷则存在于作者没有想象到的那些用例中。

你可以再写五十个示例。你仍然是在猜测，而测试文件会变成一堵由数字砌成的墙，掩盖了真正的规则：各期之和必须等于总额，任何一期都不能是负数，并且它们之间最多相差一美分。

## 背景与制约因素

- **输入空间是巨大的。** 即使是两个小整数也会产生数百万种组合；字符串、列表和嵌套记录则实际上会产生无穷多种。
- **作者与代码有着同样的盲点。** 编写代码的人所挑选的示例，来自与产生了缺陷的同一个心智模型。
- **规则常常比答案更容易陈述。** 你可能不知道把 17 美分分成 10 份的确切分期金额，但你知道它们之和必须是 17。
- **失败必须是可以理解的。** 一个有 400 个元素的随机失败输入是没有用处的，除非它可以被缩减。
- **测试必须是可重现的。** 只有当一次失败能被精确地重放时，随机性才是有价值的。
- **找到属性需要练习。** 习惯于示例的开发者一开始常常很难说出什么是始终成立的。

## 解决方案

把测试编写为全称量化的陈述，并让一个库去搜寻反例。

每一个基于属性的测试都有三个部分：

- **生成器（arbitrary）。** 对输入空间的描述：某个范围内的整数、记录的数组、匹配某个模式的字符串。库会把小的生成器组合成大的生成器。
- **属性。** 一个接受生成的输入的函数，如果规则成立就返回 true，否则抛出异常。
- **运行器。** 生成输入（在许多库中默认是 100 个），检查属性，并在失败时**收缩**输入：它尝试更简单的变体（更小的数字、更短的列表、更少的字段），并保留任何仍然失败的变体，直到达到一个局部最小值。它会报告这个最小的反例，以及一个用于重放这次运行的种子。

困难的部分在于选择属性。一些可靠的类别：

- **不变量。** 输出中始终成立的东西：各部分之和等于总额，一个排好序的列表是有序的并且具有相同的元素。
- **往返。** 编码之后再解码会返回原来的输入：`parse(format(x))` 等于 `x`。参见[往返转换](https://en.wikipedia.org/wiki/Round-trip_format_conversion)。
- **预言。** 与一个已知正确的、更简单、更慢或更旧的实现进行比较。在一次重写期间，遗留代码就是一个很好的预言。
- **蜕变关系。** 当输入变化时输出会如何变化：添加一件商品永远不会降低购物车的总额。
- **幂等性。** 做两次等于做一次：把一个地址规范化两次得到的结果与规范化一次相同。
- **有状态的模型。** 针对系统和一个简单的模型（例如，一个代替缓存的内存映射）运行随机的命令序列，并在每一步之后检查它们是否一致。

基于属性的测试并不能取代示例。少数几个示例记录了典型的行为并钉住了已知的用例；属性则探索它们周围的空间。

## 结构

```mermaid
flowchart LR
    Gen["Generators"] --> Input["Random input"]
    Input --> Prop{"Property holds?"}
    Prop -->|yes, more runs left| Gen
    Prop -->|yes, all runs done| Pass["Pass"]
    Prop -->|no| Shrink["Shrink: try simpler inputs that still fail"]
    Shrink --> Report["Report minimal counterexample and seed"]
```

运行器不断循环，直到它检查完了配置数量的输入或者找到了一个失败。在失败时，收缩会探索从失败输入派生出来的更简单的输入，只保留那些仍然失败的输入。报告会给出找到的最小反例，以及重现这次运行所需要的种子。

## 示例

问题中那个有缺陷的拆分器把每一期都取整，并把余数放到最后一期中。

```typescript
// installments.ts (first version)
export function splitIntoInstallments(totalCents: number, parts: number): number[] {
  const each = Math.round(totalCents / parts);
  const installments = Array<number>(parts - 1).fill(each);
  installments.push(totalCents - each * (parts - 1));
  return installments;
}
```

基于属性的测试直接陈述规则，在 Vitest 中使用 fast-check。

```typescript
// installments.property.test.ts
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { splitIntoInstallments } from "./installments.js";

const totalCents = fc.integer({ min: 0, max: 10_000_000 });
const parts = fc.integer({ min: 1, max: 48 });

describe("splitIntoInstallments", () => {
  it("never loses or invents money", () => {
    fc.assert(
      fc.property(totalCents, parts, (total, n) => {
        const result = splitIntoInstallments(total, n);
        expect(result).toHaveLength(n);
        expect(result.reduce((sum, cents) => sum + cents, 0)).toBe(total);
      }),
    );
  });

  it("produces installments that are non-negative and within one cent of each other", () => {
    fc.assert(
      fc.property(totalCents, parts, (total, n) => {
        const result = splitIntoInstallments(total, n);
        expect(Math.min(...result)).toBeGreaterThanOrEqual(0);
        expect(Math.max(...result) - Math.min(...result)).toBeLessThanOrEqual(1);
      }),
    );
  });
});
```

第一个属性通过了：余数的技巧确实保持了总额不变。第二个属性在几次运行之内就失败了，而 fast-check 会把它找到的无论多大的随机用例收缩成一个很小的用例。对于这个缺陷，最小的用例看起来像是 6 美分分成 4 份，得到 `[2, 2, 2, 0]`（相差两美分），或者 2 美分分成 4 份，得到 `[1, 1, 1, -1]`。报告中包含一个种子和路径，你可以把它们传回给 `fc.assert`，以精确地重放那一次运行。

修复方法是把余数一次一美分地分配出去。

```typescript
// installments.ts (fixed)
export function splitIntoInstallments(totalCents: number, parts: number): number[] {
  if (!Number.isSafeInteger(totalCents) || totalCents < 0) throw new RangeError("totalCents must be a non-negative integer");
  if (!Number.isInteger(parts) || parts < 1) throw new RangeError("parts must be a positive integer");
  const base = Math.floor(totalCents / parts);
  const remainder = totalCents % parts;
  return Array.from({ length: parts }, (_, i) => base + (i < remainder ? 1 : 0));
}
```

往返属性写起来同样快速。在这里，为显示而格式化金额，以及从一个表单字段中把它们解析回来，必须对每一个金额都保持一致，包括零、个位数的美分以及很大的值。

```typescript
// money-format.property.test.ts
import { it } from "vitest";
import fc from "fast-check";

export function formatCents(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

export function parseCents(text: string): number {
  const match = /^(-?)(\d+)\.(\d{2})$/.exec(text.trim());
  if (!match) throw new Error(`Not a money amount: ${text}`);
  const [, sign, units, hundredths] = match;
  const value = Number(units) * 100 + Number(hundredths);
  return sign === "-" ? -value : value;
}

it("parse(format(x)) returns x for every safe integer amount", () => {
  fc.assert(
    fc.property(fc.integer({ min: -1_000_000_000, max: 1_000_000_000 }), (cents) => parseCents(formatCents(cents)) === cents),
    { numRuns: 1_000 },
  );
});
```

试着把 `padStart(2, "0")` 去掉：属性失败了，而收缩报告了一个一位数的美分值，例如 1，被格式化为 `0.1`，这恰恰是一个人最可能忘记的用例。

## 何时使用

- 代码有对所有输入都成立的清晰规则：转换、解析器和序列化器、关于金额或时间的计算、数据结构、排序和合并、编码器。
- 存在一个可信的预言：一个你正在替换的旧实现、一个缓慢的参考版本，或者一个更简单的模型。
- 输入空间足够大或足够结构化，以至于精心挑选的示例显得很随意。
- 你想加固已经在生产环境中出现过边界情况缺陷的代码。
- 你正在测试有状态的组件（缓存、队列、账户账本），并且可以描述它们行为的一个简单模型。

## 何时不使用

- 行为是一系列没有普遍规则的具体业务决策（“俄亥俄州的金卡会员在周二免运费”）。示例，也许以一个[参数化测试](../参数化测试/)的形式，能更清晰地表达这一点。
- 你能想到的唯一属性只是重述了实现。一个用同样的算法计算预期值的测试什么也证明不了。
- 代码很慢或有代价高昂的副作用（真实的网络调用、真实的数据库），使得每个测试运行数百次变得不切实际。改为测试一个[纯函数](../纯函数/)核心。
- 你想从外部在一个解析器或二进制格式中寻找崩溃和安全漏洞，并在数小时的运行中使用覆盖率引导。那是[模糊测试](../模糊测试/)，它是基于属性的测试的补充。
- 团队首先需要一张针对遗留输出的回归安全网。[特征测试](../特征测试/)或[批准测试](../批准测试/)能更快地让你达到目的。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 找到没有人想到要写下来的边界情况 | 好的属性比示例更难想到 |
| 收缩会产生小的、可读的反例 | 如果没有精心设计的生成器，随机生成可能会遗漏狭窄的用例 |
| 测试表达的是规则，这记录了意图 | 运行比单个示例更慢 |
| 一个属性取代了许多重复的示例 | 不确定性需要种子管理才能保持可重现 |
| 预言和模型让重写和重构变得更安全 | 为复杂的领域数据编写自定义生成器需要真正的努力 |

核心矛盾在于广度与精度之间。一个属性覆盖的输入比任何示例都多得多，但它对每一个输入所说的东西更弱：“各部分之和等于总额”并没有说出各部分是什么。示例是精确而狭窄的。最强大的测试套件会同时使用两者：少数几个为典型用例确定预期答案的示例，以及少数几个在其他所有情况中守护规则的属性。

## 实现要点

- **把生成器约束在有效的输入上。** 生成函数所接受的东西，并单独测试对无效输入的拒绝。在事后过滤生成的值（`.filter`）会在大部分值被丢弃时浪费运行次数。
- **调整分布。** 小的值和边界值能找到大部分缺陷；好的库会偏向它们，而你也可以添加明确的边界情况。
- **记录种子。** 在失败时打印它，并在 CI 日志中或本地重放它。许多团队还会把每一个被收缩的反例保留为一个永久的示例测试。
- **让属性保持快速。** 每个属性运行数百次会累积起来；让被测代码在内存中运行，不进行 I/O。
- **避免重述代码。** 如果你的属性包含与实现相同的算术，就改为寻找一个不变量、一个往返或一个预言。
- **对系统尝试有状态的测试。** fast-check 的 `fc.commands` 和 Hypothesis 的有状态测试会针对一个模型生成操作序列，这已经在数据库和分布式系统中发现了严重的缺陷。
- **检查测试本身。** [变异测试](../变异测试/)能揭示那些弱到注意不到真实变化的属性。
- **属性是可执行的契约。** 它们与[契约式设计](../契约式设计/)很好地搭配：前置条件变成生成器的约束，后置条件变成属性。

## 已知应用

- Haskell 的 QuickCheck，最初的那个库，出自 Claessen 和 Hughes 2000 年的论文。
- Erlang 的 Quviq QuickCheck 已被用于测试工业系统；John Hughes 及其同事发表了一些案例研究，包括一个关于 Dropbox 文件同步服务的研究。
- Hypothesis 是 Python 的标准基于属性的测试库，带有收缩和有状态测试功能。
- fast-check 为 JavaScript 和 TypeScript 提供了基于属性的测试，并与 Vitest 和 Jest 集成。
- jqwik（Java）、FsCheck（.NET）、ScalaCheck（Scala）和 PropEr（Erlang）把这种方法带到了其他平台。

## 相关模式

- [模糊测试](../模糊测试/)：也会生成输入，但大多是格式错误的输入，通常使用覆盖率引导，寻找的是崩溃，而不是检查所陈述的规则。
- [参数化测试](../参数化测试/)：在一张由手写示例组成的固定表格上运行一个测试；属性则生成这张表格。
- [变异测试](../变异测试/)：评估测试（包括属性）是否能检测到被注入的错误。
- [特征测试](../特征测试/)：记录具体的当前输出；把一个旧实现用作预言，就能把特征描述变成一个属性。
- [批准测试](../批准测试/)：把整个输出与已批准的文件进行比对，位于精度标尺的另一端。
- [纯函数](../纯函数/)：最容易用属性来测试的代码，因为它快速而且确定。
- [契约式设计](../契约式设计/)：契约陈述的规则与属性所检查的规则属于同一类。
- [测试驱动开发](../测试驱动开发/)：属性与示例一样可以驱动设计。

## 参考文献与延伸阅读

- Koen Claessen 和 John Hughes，“QuickCheck: A Lightweight Tool for Random Testing of Haskell Programs”，载于 *Proceedings of the Fifth ACM SIGPLAN International Conference on Functional Programming (ICFP)*，2000 年。<https://doi.org/10.1145/351240.351266>
- John Hughes，“Experiences with QuickCheck: Testing the Hard Stuff and Staying Sane”，载于 *A List of Successes That Can Change the World*，Springer，2016 年。
- John Hughes、Benjamin C. Pierce、Thomas Arts 和 Ulf Norell，“Mysteries of Dropbox: Property-Based Testing of a Distributed Synchronization Service”，IEEE International Conference on Software Testing, Verification and Validation (ICST)，2016 年。
- Fred Hebert，*Property-Based Testing with PropEr, Erlang, and Elixir*，Pragmatic Bookshelf，2019 年。<https://pragprog.com/titles/fhproper/property-based-testing-with-proper-erlang-and-elixir/>
- Scott Wlaschin，“Choosing properties for property-based testing”，F# for Fun and Profit。<https://fsharpforfunandprofit.com/posts/property-based-testing-2/>
- David R. MacIver，“What is Property Based Testing?”，Hypothesis。<https://hypothesis.works/articles/what-is-property-based-testing/>
- fast-check 文档。<https://fast-check.dev/>
- Hypothesis 文档。<https://hypothesis.readthedocs.io/>
- Wikipedia，“QuickCheck”。<https://en.wikipedia.org/wiki/QuickCheck>
