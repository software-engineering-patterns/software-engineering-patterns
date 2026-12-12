---
title: 变异测试
slug: 变异测试
category: testing
kind: pattern
summary: 通过在代码中植入小的、有意的缺陷，并检查测试是否注意到它们，来评判一个测试套件。
aliases:
  - 变异分析
  - 基于故障的测试
  - Mutation Analysis
  - Fault-Based Testing
tags:
  - test-quality
  - test-adequacy
  - coverage
  - automation
related:
  - 基于属性的测试
  - 模糊测试
  - 测试驱动开发
  - 特征测试
  - 参数化测试
  - 测试金字塔
  - 自定义断言
---
# 变异测试

## 概要

变异测试衡量的是你的测试在捕获缺陷方面有多好。一个工具对生产代码进行许多小的修改，每次一处（把一个 `>=` 翻转为 `>`、把一个条件替换为 `true`、删除一条语句），并针对每一份被修改的副本运行测试。一处让测试失败的修改被“杀死”（killed）；一处通过了所有测试的修改则“存活”（survived），并指向你的测试套件实际上没有检查的行为。

## 别名

变异分析（mutation analysis），当重点在于衡量一个测试套件而不是编写测试时使用这个名称。基于故障的测试（fault-based testing），它所属的更广泛的家族。

## 意图

给你一个诚实的、机械的答案来回答“我的测试会在这里捕获一个缺陷吗？”，并准确地向你展示，你的测试执行了却没有验证的是哪些行和条件。

## 问题

你的团队有一条规则：[代码覆盖率](https://en.wikipedia.org/wiki/Code_coverage)低于 90% 的拉取请求不能合并。运费模块的行覆盖率是 100%，所以每个人都信任它。然后一次定价变更移动了免运费的门槛，一位开发者在重构时把 `>=` 翻转成了 `>`，于是在一周之内，购物车总额恰好为 50.00 美元的客户被收取了运费。支持工单堆积如山。每一个测试都保持绿色。

覆盖率报告并没有出错。覆盖率告诉你在测试期间运行了哪些行。它对于如果那些行的行为有所不同、是否会有任何断言发生改变却只字未提。一个调用 `shippingFeeCents(cart)`、只断言结果是一个数字的测试，执行了每一行，却什么也没有保护。真实的测试套件很少会如此明目张胆，但它们充满了更隐蔽的缺口：没有人精确测试过的边界、在夹具中始终为 false 的标志、对于所选输入其两种结果碰巧产生相同值的分支。

你需要一种奖励检查、而不只是执行的衡量标准。

## 背景与制约因素

- **覆盖率既廉价又有误导性。** 它很容易计算，也很容易被钻空子，而且常常是无意的。
- **真实的缺陷大多很小。** *称职程序员假设*（competent programmer hypothesis）认为，程序员编写的代码接近正确，所以典型的故障是小的偏差，例如差一错误或一个错误的运算符。
- **小的故障与大的故障相关联。** *耦合效应*（coupling effect）观察到，能捕获简单故障的测试，往往也能捕获由它们构建出来的复杂故障。
- **运行测试套件不是免费的。** 每一个变异体都至少需要一次部分的测试运行，而一个中等规模的代码库会产生数千个变异体。
- **有些变异体是无法被杀死的。** 一个*等价变异体*（equivalent mutant）改变了代码，却没有改变它的行为，没有任何测试能把它与原始代码区分开来。
- **开发者的注意力是最稀缺的资源。** 一份有 400 个存活变异体的报告会被忽略；一份只有五个相关变异体的报告则会得到修复。

## 解决方案

把每一个变异体都当作一个假设的缺陷，并要求测试套件找到它。*变异分数*（mutation score）是你的测试所杀死的非等价变异体所占的比例。一个存活的变异体是一项具体的、可审查的发现：“如果这一行写的是 `>` 而不是 `>=`，就不会有任何东西失败”。

参与者有：

- **被测程序**：生产代码，通常限于你此刻所关心的文件或函数。
- **变异算子**：产生变异体的规则。常见的算子会替换关系运算符（`<` 替换为 `<=`）、算术运算符（`+` 替换为 `-`）、布尔字面量和条件（`a && b` 替换为 `a || b`，`cond` 替换为 `true`），删除语句或方法调用，以及把返回值或字符串字面量替换为空值。
- **变异体**：程序的副本，每一份与原始程序相差一次算子的应用。
- **测试运行器**：针对每一个变异体运行相关的测试。好的工具只运行覆盖了被变异的那一行的测试，并在第一次失败时停止。
- **报告**：列出被杀死的、存活的、超时的以及没有覆盖的变异体，并计算分数。

这个思想可以追溯到 Richard DeMillo、Richard Lipton 和 Frederick Sayward 1978 年的论文，那篇论文围绕检测这类小的故障来阐述测试数据的选择。工具直到几十年之后才赶上来，那时机器已经足够快，而工具也学会了跳过冗余的工作。

## 结构

```mermaid
flowchart LR
    Source[Production code] --> Ops[Mutation operators]
    Ops --> M1[Mutant 1]
    Ops --> M2[Mutant 2]
    Ops --> Mn[Mutant N]
    M1 --> Run[Run covering tests]
    M2 --> Run
    Mn --> Run
    Run -->|a test fails| Killed[Killed]
    Run -->|all tests pass| Survived[Survived: review]
    Survived -->|behavior differs| NewTest[Add or sharpen a test]
    Survived -->|behavior identical| Equivalent[Mark equivalent]
```

工具解析源代码，通常解析为一棵[抽象语法树](https://en.wikipedia.org/wiki/Abstract_syntax_tree)，并在每一个符合条件的位置应用每一个算子来产生变异体。对于每一个变异体，它运行覆盖了那个位置的测试。一个失败的测试会杀死这个变异体。存活者会进入一份报告，在那里由一个人来决定这个变异体是揭示了一个缺失的测试，还是与原始代码等价。没有覆盖测试的变异体会被单独报告，因为它们是普通的覆盖缺口。

## 示例

这是一个网上商店的运费函数，以及让它获得了 100% 行覆盖率的测试。

```typescript
// src/shipping.ts
export type Destination = "domestic" | "international";
export type MemberTier = "none" | "plus";

export interface Cart {
  subtotalCents: number;
  itemCount: number;
  destination: Destination;
  memberTier: MemberTier;
}

export const FREE_SHIPPING_THRESHOLD_CENTS = 5_000;
const BASE_FEE_CENTS: Record<Destination, number> = { domestic: 599, international: 1_999 };
const INCLUDED_ITEMS = 3;
const EXTRA_ITEM_FEE_CENTS = 150;

export function shippingFeeCents(cart: Cart): number {
  if (cart.itemCount === 0) return 0;

  const qualifiesForFree =
    cart.subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS || cart.memberTier === "plus";
  if (cart.destination === "domestic" && qualifiesForFree) return 0;

  const extraItems = cart.itemCount > INCLUDED_ITEMS ? cart.itemCount - INCLUDED_ITEMS : 0;
  return BASE_FEE_CENTS[cart.destination] + extraItems * EXTRA_ITEM_FEE_CENTS;
}
```

```typescript
// test/shipping.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { shippingFeeCents, type Cart } from "../src/shipping.js";

const cart = (overrides: Partial<Cart>): Cart => ({
  subtotalCents: 2_000,
  itemCount: 1,
  destination: "domestic",
  memberTier: "none",
  ...overrides,
});

test("an empty cart ships free", () => {
  assert.equal(shippingFeeCents(cart({ itemCount: 0 })), 0);
});

test("large domestic orders ship free", () => {
  assert.equal(shippingFeeCents(cart({ subtotalCents: 8_000 })), 0);
});

test("small domestic orders pay the base fee", () => {
  assert.equal(shippingFeeCents(cart({})), 599);
});

test("international orders pay per extra item", () => {
  assert.equal(shippingFeeCents(cart({ destination: "international", itemCount: 5 })), 2_299);
});
```

一个诸如 StrykerJS 之类的变异工具，在配置为变异 `src/**/*.ts` 并运行这些测试之后，会报告类似这样的内容（有所删节）：

```text
[Survived] EqualityOperator  src/shipping.ts:21
-   cart.subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS || cart.memberTier === "plus";
+   cart.subtotalCents > FREE_SHIPPING_THRESHOLD_CENTS || cart.memberTier === "plus";

[Survived] ConditionalExpression  src/shipping.ts:21
-   cart.subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS || cart.memberTier === "plus";
+   cart.subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS || false;

[Survived] EqualityOperator  src/shipping.ts:24
-   const extraItems = cart.itemCount > INCLUDED_ITEMS ? cart.itemCount - INCLUDED_ITEMS : 0;
+   const extraItems = cart.itemCount >= INCLUDED_ITEMS ? cart.itemCount - INCLUDED_ITEMS : 0;

Mutation score: 81.25% (13 killed, 3 survived)
```

每一个存活者都讲述了一个不同的故事：

1. **门槛边界。** 没有测试使用恰好 5,000 美分的小计，所以 `>=` 和 `>` 是无法区分的。这正是问题陈述中那个生产缺陷。
2. **会员福利。** 每一个夹具都有 `memberTier: "none"`，所以“plus 会员免运费”这条规则可能会消失，而不会有任何测试失败。
3. **额外商品边界。** 这是一个等价变异体。当 `itemCount` 为 3 时，原始代码计算出 0 件额外商品，而变异体计算的是 `3 - 3`，也是 0。没有任何输入能把它们区分开来，所以你要么把它标记为等价的（StrykerJS 支持一个带有原因说明的 `// Stryker disable next-line` 注释），要么把这一行改写为 `Math.max(0, cart.itemCount - INCLUDED_ITEMS)`，这就完全消除了那个多余的比较。

对前两个的修复是几个更敏锐的测试：

```typescript
test("the free-shipping threshold is inclusive", () => {
  assert.equal(shippingFeeCents(cart({ subtotalCents: 4_999 })), 599);
  assert.equal(shippingFeeCents(cart({ subtotalCents: 5_000 })), 0);
});

test("plus members ship free domestically regardless of subtotal", () => {
  assert.equal(shippingFeeCents(cart({ memberTier: "plus", subtotalCents: 100 })), 0);
});

test("plus members still pay for international shipping", () => {
  assert.equal(
    shippingFeeCents(cart({ memberTier: "plus", destination: "international" })),
    1_999,
  );
});
```

重新运行工具，分数达到了可杀死变异体的 100%。比这个数字更有用的是：测试套件现在确定了覆盖率报告声称已经被测试过的那两条业务规则。

这个项目的一个最小的 StrykerJS 配置位于 `stryker.config.json` 中。它把 `testRunner` 设置为你所使用的运行器（并安装了相应的插件），把 `mutate` 设置为源代码的通配模式，把 `checkers` 设置为 `["typescript"]`，使无法通过类型检查的变异体在任何测试运行之前就被丢弃，并把 `thresholds.break` 设置为在低于某个选定分数时让构建失败。

## 何时使用

- 核心业务规则（定价、资格、权限、资金流动），在那里一次悄无声息的回归代价高昂。
- 当覆盖率很高、但缺陷仍然逃逸出去，而你需要找出原因时。
- 通过只变异被修改的行，来审查一个拉取请求中测试的质量。
- 在决定一个遗留模块的测试是否足够可信、可以据此进行重构时。
- 在向一个团队传授一个好的断言是什么样子时；存活的变异体让这堂课变得具体。

## 何时不使用

- 在每一次持续集成（CI）运行中针对一整个大型代码库。代价太高了；把它限制在被修改的代码上，或者每晚运行它。
- 针对胶水代码、生成的代码、日志和配置，在那里变异体大多是噪音。
- 当测试套件缓慢或不稳定时。变异测试会成倍增加运行时间，并把每一个不稳定的测试变成虚假的“被杀死”结果；先修复测试套件（参见[不稳定测试](../不稳定测试/)）。
- 作为一个要最大化的目标。追求 100% 会招致断言实现细节、在每一次重构时都会破裂的测试。
- 用于寻找新的导致崩溃的输入。那是[模糊测试](../模糊测试/)的工作，它变异的是输入而不是代码。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 衡量测试是否检查了行为，而不只是它们是否运行了代码 | 代价高昂：每个源文件需要许多次测试运行 |
| 在确切的行上产生具体的、可操作的发现 | 等价变异体需要人的判断和抑制 |
| 暴露出覆盖率所隐藏的缺失的边界测试和分支测试 | 如果不加过滤，报告可能又长又嘈杂 |
| 如果不编写真正的断言，就很难钻空子 | 如果分数成为一个目标，会鼓励过度规定的测试 |
| 适用于你现有的测试框架 | 工具支持因语言和测试运行器而异 |

核心矛盾在于彻底性与代价之间，包括机器时间和人的注意力。变异所有东西会给出最完整的图景，以及最不可用的报告。实用的解决方案，也是 Google 发表的经验所支持的，是只变异一次修改所触及的行，抑制那些很少能带来有用测试的算子，并在代码评审期间，当一位开发者已经在思考那段代码时，展示少数几个存活者。

## 实现要点

- **增量地运行。** StrykerJS 有一个增量模式，可以对未改变的代码和测试复用结果；Java 的 PIT 提供了类似的历史支持。拉取请求中基于差异的运行能让反馈保持在几分钟之内。
- **使用按测试划分的覆盖率。** 知道哪些测试执行了哪些行的工具，对每一个变异体只运行那些测试，这是最大的一项加速。
- **设置一个超时。** 有些变异体会造成无限循环（`i++` 变成了 `i--`）。工具会把一次超时视为一次杀死，所以要确保超时相对于正常的测试时间足够宽裕。
- **丢弃类型无效的变异体。** 在 TypeScript 中，一个类型检查器插件会移除那些无法编译的变异体，这节省了时间，并避免了虚假的存活者。
- **阅读存活者，而不只是数它们。** 一个存活者可能意味着一个缺失的测试、一个缺失的断言、一个等价变异体，或者死代码。移除死代码是杀死一个变异体的一种完全合理的方式。
- **与其他技术搭配使用。** 变异测试为一个测试套件打分；[基于属性的测试](../基于属性的测试/)和[参数化测试](../参数化测试/)是编写它所要求的那些边界密集型测试的高效方式。
- **注意你的测试替身。** 模拟一切的测试可以杀死被测代码中的变异体，却遗漏组件之间的契约缺陷；分数只衡量测试所演练的东西。

## 已知应用

- 来自 Stryker Mutator 项目的 StrykerJS（JavaScript 和 TypeScript）、Stryker.NET 和 Stryker4s（Scala）。
- PIT（PITest），Java 和其他 JVM 语言的常见选择，带有 Maven 和 Gradle 插件。
- Python 的 mutmut 和 Cosmic Ray；Rust 的 cargo-mutants；PHP 的 Infection。
- Google 在跨越多种语言的代码评审中运行基于差异的变异测试，正如 Petrović 和 Ivanković 在“State of Mutation Testing at Google”中所描述的那样。

## 相关模式

- [模糊测试](../模糊测试/)：变异输入以寻找崩溃；变异测试则变异代码以为测试打分。
- [基于属性的测试](../基于属性的测试/)：针对所陈述的属性生成许多输入，这往往能杀死边界变异体。
- [测试驱动开发](../测试驱动开发/)：先写的、一次针对一个行为的测试往往得分很高，因为每一行的存在都是为了通过一个测试。
- [特征测试](../特征测试/)：变异测试告诉你，在一次重构之前，特征测试是否确定了足够多的行为。
- [参数化测试](../参数化测试/)：添加存活者所指向的那些边界用例的一种紧凑方式。
- [测试金字塔](../测试金字塔/)：变异测试在快速的单元层上代价最低、也最有用。
- [自定义断言](../自定义断言/)：更敏锐的断言让每个测试杀死更多的变异体。

## 参考文献与延伸阅读

- Richard A. DeMillo、Richard J. Lipton 和 Frederick G. Sayward，“Hints on Test Data Selection: Help for the Practicing Programmer”，*Computer*，IEEE，1978 年。<https://doi.org/10.1109/C-M.1978.218136>
- Yue Jia 和 Mark Harman，“An Analysis and Survey of the Development of Mutation Testing”，*IEEE Transactions on Software Engineering*，2011 年。<https://doi.org/10.1109/TSE.2010.62>
- Goran Petrović 和 Marko Ivanković，“State of Mutation Testing at Google”，ICSE Software Engineering in Practice，2018 年。<https://research.google/pubs/state-of-mutation-testing-at-google/>
- Stryker Mutator 文档。<https://stryker-mutator.io/docs/>
- 面向 JVM 的 PIT 变异测试。<https://pitest.org/>
- Martin Fowler，“TestCoverage”，martinfowler.com，2012 年。<https://martinfowler.com/bliki/TestCoverage.html>
- Wikipedia，“Mutation testing”。<https://en.wikipedia.org/wiki/Mutation_testing>
