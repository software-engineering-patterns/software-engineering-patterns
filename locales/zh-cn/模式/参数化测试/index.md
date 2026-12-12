---
title: 参数化测试
slug: 参数化测试
category: testing
kind: pattern
summary: 编写一个测试主体，并针对一张输入和预期输出的表格运行它，使每一个新的用例都是一行数据，而不是测试的一份副本。
aliases:
  - 表格驱动测试
  - 数据驱动测试
  - 表格式测试
  - Table-Driven Test
  - Data-Driven Test
  - Tabular Test
tags:
  - unit-testing
  - test-design
  - duplication
  - boundary-values
related:
  - 基于属性的测试
  - 自定义断言
  - 测试数据生成器
  - 四阶段测试
  - 准备-执行-断言
  - 批准测试
  - 不要重复自己
---
# 参数化测试

## 概要

参数化测试把一个测试的逻辑与它所运行的数据分离开来。你只编写一次设置、行动和验证，并提供一张用例表格，每一个用例都有它的输入、它的预期结果和一个名称。测试运行器把每一行都变成它自己的、被单独报告的测试，所以为一个新的边界增加覆盖只需要一行，而表格本身就成为对行为的一份可读的规约。

## 别名

表格驱动测试（table-driven test，Go 社区中的常用名称）、数据驱动测试（data-driven test）、表格式测试（tabular test）。Gerard Meszaros 在 *xUnit Test Patterns* 中把表格式测试描述为参数化测试的一种变体；在那种变体中，好几行共享一个测试方法，并被一起报告。大多数现代的运行器会单独报告每一行，这正是本页所推荐的形式。

## 意图

消除只在数据上有所不同的测试之间的重复，让被覆盖的用例集合一目了然，并让添加一个新用例变得足够廉价，使人们真的会去做。

## 问题

一个网上商店在结账时承诺送达日期。规则听起来很简单：标准配送需要三个工作日，加急配送需要一个工作日，在下午 2 点截止时间之后下的订单在下一个工作日发出，而周末和公共假日不计算在内。当承诺出错时，客户会立即注意到，所以团队想要彻底的测试。

最初的测试是一个一个写出来的：

```typescript
it("delivers standard orders placed Monday morning on Thursday", () => {
  expect(estimateDelivery(new Date("2026-03-02T10:00:00Z"), "standard")).toBe("2026-03-05");
});

it("delivers standard orders placed Monday afternoon on Friday", () => {
  expect(estimateDelivery(new Date("2026-03-02T15:00:00Z"), "standard")).toBe("2026-03-06");
});

// ...eleven more, each a copy with two values changed
```

到第十四份副本时，三个问题显现出来。第一，有意思的信息（输入和输出）被埋在样板代码中，所以评审者看不出覆盖了哪些组合、遗漏了哪些组合。有没有针对恰好在 14:00 下的订单的测试？针对周六订单的呢？针对发货日恰逢假日的呢？要回答这些问题，就得阅读每一个测试。第二，当函数签名改为接受一个仓库时区时，十四个测试需要同样的修改。第三，编写一个新用例的代价高到让人们不再去做，于是恰好在 14:00 的那个边界永远没有得到一个测试，而缺陷恰恰就在那里。

## 背景与制约因素

- **许多用例，一个行为。** 边界规则（截止时间、阈值、日历、税级）需要许多示例才能确定下来，而这些示例只在数据上有所不同。
- **覆盖范围应当是可见的。** 评审者需要看到存在哪些用例、遗漏了哪些用例，最好是以一张表格的形式。
- **失败必须是具体的。** 当一个用例出问题时，报告必须用一个有意义的名称说出是哪一个，而其他的用例必须仍然运行。
- **重复让测试变得改起来很昂贵。** 复制粘贴的测试会让每一次签名变更的代价成倍增加。
- **通用的测试主体可能会变得过于巧妙。** 一个根据行数据进行分支来决定检查什么的共享主体，比单独的测试更难阅读。
- **示例是有限的。** 一张表格只检查有人想到的那些用例。

## 解决方案

把测试拆分成两部分：

1. **一张用例表格**：一个由普通记录组成的数组。每一行都有一个人类可读的 `name`、输入和预期输出。行只是数据，没有逻辑。
2. **一个测试主体**：一个接受一行的函数，执行[四阶段测试](../四阶段测试/)的步骤（设置、演练、验证、拆卸），并断言预期的输出。

然后让框架（或者一个普通的循环）为每一行注册一个测试。每一行独立地通过或失败，以它的名称出现在报告中，并且常常可以被单独运行。

参与者有：

- **用例表格**：行，带有类型，使一个缺失的字段成为一个编译错误。
- **测试主体**：共享的逻辑，不包含任何基于行内容的条件判断。
- **运行器集成**：Vitest 和 Jest 中的 `it.each`、JUnit 5 中带有数据源的 `@ParameterizedTest`、NUnit 中的 `[TestCase]`、`pytest.mark.parametrize`，或者 Go 中循环内的 `t.Run`。
- **用例名称**：一个在失败输出中标识行的描述，例如“标准配送，周一恰好在截止时间下单”。

选择行正是技艺所在。使用[等价类划分](https://en.wikipedia.org/wiki/Equivalence_partitioning)找到应当表现相同的输入组，从每一组中取一个代表，并在每一个阈值的两侧添加[边界值](https://en.wikipedia.org/wiki/Boundary-value_analysis)：13:59 和 14:00，而不是 10:00 和 16:00。

它与相邻模式的区别：[基于属性的测试](../基于属性的测试/)也在许多输入之上运行一个测试主体，但由一个生成器来编造输入，而测试检查的是一个普遍的属性（例如，“送达日期永远不会是周末”）。一个参数化测试使用的是精心挑选的、带有确切预期输出的示例。两者可以很好地结合：表格确定人们所关心的规则，而属性则去搜寻没有人想到的用例。

## 结构

```mermaid
flowchart LR
    T["Case table<br/>name, inputs, expected"] --> R["Runner<br/>it.each / loop"]
    R -->|row 1| B1["Test body"]
    R -->|row 2| B2["Test body"]
    R -->|row n| B3["Test body"]
    B1 --> S["System under test"]
    B2 --> S
    B3 --> S
    B1 --> Rep["Report: one result per named row"]
    B2 --> Rep
    B3 --> Rep
```

运行器读取表格，并为每一行创建一个测试，把这一行传给同一个主体。每一个主体用这一行的输入调用被测系统，并检查这一行的预期输出。结果按行报告，使用这一行的名称，所以单个失败的用例很容易被发现并重新运行。

## 示例

被测函数估算一个送达日期。它在 UTC 下工作，以保持示例的确定性。

```typescript
// shipping/delivery.ts
export type Service = "standard" | "express";

const TRANSIT_BUSINESS_DAYS: Record<Service, number> = { standard: 3, express: 1 };
const CUTOFF_HOUR_UTC = 14;

const isoDay = (d: Date): string => d.toISOString().slice(0, 10);

function isBusinessDay(d: Date, holidays: ReadonlySet<string>): boolean {
  const weekday = d.getUTCDay();
  return weekday !== 0 && weekday !== 6 && !holidays.has(isoDay(d));
}

function nextDay(d: Date): Date {
  const next = new Date(d);
  next.setUTCDate(next.getUTCDate() + 1);
  return next;
}

export function estimateDelivery(
  orderedAt: Date,
  service: Service,
  holidays: ReadonlySet<string> = new Set(),
): string {
  if (Number.isNaN(orderedAt.getTime())) throw new RangeError("Invalid order timestamp");

  let day = new Date(Date.UTC(orderedAt.getUTCFullYear(), orderedAt.getUTCMonth(), orderedAt.getUTCDate()));
  const missedCutoff = orderedAt.getUTCHours() >= CUTOFF_HOUR_UTC;
  if (missedCutoff || !isBusinessDay(day, holidays)) {
    do day = nextDay(day); while (!isBusinessDay(day, holidays));
  }

  for (let remaining = TRANSIT_BUSINESS_DAYS[service]; remaining > 0; ) {
    day = nextDay(day);
    if (isBusinessDay(day, holidays)) remaining--;
  }
  return isoDay(day);
}
```

测试是一张有类型的表格和一个主体。Vitest 的 `it.each` 把每一行中的 `$name` 插入到测试标题中。

```typescript
// shipping/delivery.test.ts
import { describe, expect, it } from "vitest";
import { estimateDelivery, type Service } from "./delivery";

interface DeliveryCase {
  name: string;
  orderedAt: string; // ISO timestamp, UTC
  service: Service;
  holidays?: readonly string[];
  expected: string;
}

// 2026-03-02 is a Monday; 2026-05-25 is Memorial Day (a Monday).
const cases: readonly DeliveryCase[] = [
  { name: "standard, Monday morning", orderedAt: "2026-03-02T10:00:00Z", service: "standard", expected: "2026-03-05" },
  { name: "standard, one minute before cutoff", orderedAt: "2026-03-02T13:59:00Z", service: "standard", expected: "2026-03-05" },
  { name: "standard, exactly at cutoff", orderedAt: "2026-03-02T14:00:00Z", service: "standard", expected: "2026-03-06" },
  { name: "standard, Friday morning spans weekend", orderedAt: "2026-03-06T10:00:00Z", service: "standard", expected: "2026-03-11" },
  { name: "standard, Saturday order waits for Monday", orderedAt: "2026-03-07T09:00:00Z", service: "standard", expected: "2026-03-12" },
  { name: "express, Friday morning arrives Monday", orderedAt: "2026-03-06T10:00:00Z", service: "express", expected: "2026-03-09" },
  { name: "express, Friday after cutoff arrives Tuesday", orderedAt: "2026-03-06T16:30:00Z", service: "express", expected: "2026-03-10" },
  {
    name: "standard, holiday inside transit window",
    orderedAt: "2026-05-22T10:00:00Z", service: "standard", holidays: ["2026-05-25"], expected: "2026-05-28",
  },
  {
    name: "express, ordered on a holiday",
    orderedAt: "2026-05-25T08:00:00Z", service: "express", holidays: ["2026-05-25"], expected: "2026-05-27",
  },
];

describe("estimateDelivery", () => {
  it.each(cases)("$name", ({ orderedAt, service, holidays = [], expected }) => {
    const actual = estimateDelivery(new Date(orderedAt), service, new Set(holidays));
    expect(actual).toBe(expected);
  });

  it("rejects an invalid timestamp", () => {
    expect(() => estimateDelivery(new Date("not a date"), "standard")).toThrow(RangeError);
  });
});
```

错误用例被有意地作为一个单独的测试。把它并入表格会需要一个 `expectError` 标志以及主体中的一个 `if`，而这恰恰是这个模式应当避免的条件测试逻辑。如果你有好几个错误用例，就给它们自己的表格和自己的主体。

你并不需要框架的支持。使用 Node 内置的运行器，一个循环就能完成同样的工作，而这在精神上就是 Go 的表格驱动测试的样子：

```typescript
// shipping/delivery.node.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { estimateDelivery } from "./delivery";
import { cases } from "./delivery.cases";

for (const c of cases) {
  test(`estimateDelivery: ${c.name}`, () => {
    assert.equal(estimateDelivery(new Date(c.orderedAt), c.service, new Set(c.holidays ?? [])), c.expected);
  });
}
```

这里的表格位于它自己的模块 `delivery.cases.ts` 中，这让它很容易在运行器之间共享，或者与一位关心送达承诺、却不关心 TypeScript 的产品负责人一起评审。

## 何时使用

- 一个行为需要许多只在输入和预期输出上有所不同的示例：计算、解析器、验证器、日历、定价和税收规则、状态转换表。
- 你正在系统性地覆盖边界和分区，并希望覆盖范围可以作为一张表格来评审。
- 一份缺陷报告给了你一个具体的失败输入；把它添加为新的一行是最快的回归测试。
- 已经存在好几个几乎相同的测试，并且它们不断地需要同样的修改。
- 非程序员（分析师、产品负责人）应当能够阅读或建议用例。

## 何时不使用

- 用例需要不同的设置或不同的断言。单独的测试比一个充满 `if` 语句的主体更清晰。
- 只有一两个用例；一张表格只会增加繁文缛节而没有任何好处。
- 每一个用例都是一个有着它自己故事的独特业务场景；具名的、单独的测试（也许采用[假定-当-那么](../假定-当-那么/)的形式）能更好地传达信息。
- 你想探索一个巨大的输入空间，而不是枚举示例；使用[基于属性的测试](../基于属性的测试/)。
- 预期输出又大又复杂（一份渲染出的报告、一个大的 JSON 文档）；[批准测试](../批准测试/)比在表格中手写预期值更能处理这种情况。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 添加一个用例只需要一行 | 共享的主体很容易被条件判断过度泛化 |
| 被覆盖的用例作为一张表格是可见的、可评审的 | 一个失败行的堆栈跟踪指向的是共享的主体，而不是这一行 |
| 当 API 变化时只需在一个地方更新 | 带有许多字段的长行会变得难以浏览 |
| 每一行独立地报告和失败 | 表格会鼓励许多相似的用例，而不是少数精心挑选的用例 |
| 适用于任何运行器，甚至一个普通的循环 | 只覆盖有人想到要写下来的那些示例 |

核心矛盾在于通用性与清晰性之间。共享的主体正是全部的要点，但每一次你为了接受又一种用例而拓宽它（一个可选的标志、一个不同的断言、一个特殊的设置步骤），它就变得更难阅读，也更容易出错。让主体保持平淡，让行保持简单。当一个新的用例不合适时，就编写一个新的测试或第二张表格，而不是教会现有的主体一个新的花招。

## 实现要点

- **总是给行命名。** 基于索引的名称（“用例 7”）会让失败变得晦涩难懂。把名称放在每一行的最前面，使它同时充当文档。
- **给表格加上类型。** 为行定义一个有类型的接口，可以在编译时捕获缺失的字段和拼写错误。
- **让行保持为数据。** 如果行包含闭包或构建器调用，就让它们保持简短和声明式。对于复杂的输入，一个每行只有一两个覆盖的[测试数据生成器](../测试数据生成器/)效果很好；在主体之内根据行的覆盖来构建对象，使每一行都得到一个新的对象。
- **避免共享的可变状态。** 共享一个对象的行可能会把变更泄漏给彼此，而有些运行器会并发地执行行。
- **谨慎地使用笛卡尔积。** 在一张表格上使用 `describe.each`，再在另一张表格上使用 `it.each`，会让用例迅速成倍增加。缓慢测试的[组合爆炸](https://en.wikipedia.org/wiki/Combinatorial_explosion)对谁都没有帮助；有意识地选择组合。
- **对丰富的结果使用一个自定义断言。** 如果验证需要好几项检查，一个[自定义断言](../自定义断言/)可以让主体保持简短，并让失败消息特定于这一行。
- **对行进行排序和分组。** 按分区分组（截止时间之前、截止时间之后、周末、假日），使缺口变得可见。
- **检查行能够失败。** 在添加一批行时，暂时破坏实现，并确认预期的行会失败；这能捕获那些测试得比看起来更少的表格。

## 已知应用

- JUnit 5 提供了带有诸如 `@ValueSource`、`@CsvSource` 和 `@MethodSource` 之类数据源的 `@ParameterizedTest`。
- Go 的标准 `testing` 包没有特殊的语法，而社区的惯用法是一个用 `t.Run` 迭代的结构体切片，Go wiki 将其记录为表格驱动测试。
- pytest 提供了 `@pytest.mark.parametrize`；NUnit 提供了 `[TestCase]` 和 `[TestCaseSource]`；xUnit.net 提供了带有 `[InlineData]` 的 `[Theory]`。
- Jest 和 Vitest 提供了 `it.each` 和 `describe.each`，支持数组和标签模板两种表格语法。
- GoogleTest 通过 `TEST_P` 和 `INSTANTIATE_TEST_SUITE_P` 支持值参数化的测试。

## 相关模式

- [基于属性的测试](../基于属性的测试/)：生成的输入和普遍的属性，而不是精心挑选的行和确切的输出。
- [自定义断言](../自定义断言/)：让共享主体的验证保持简短，并让它的失败具有描述性。
- [测试数据生成器](../测试数据生成器/)：让每一行只陈述使它变得特别的那些覆盖。
- [四阶段测试](../四阶段测试/)：共享主体为每一行所遵循的结构。
- [准备-执行-断言](../准备-执行-断言/)：用更常见的词汇表述的同样的结构。
- [批准测试](../批准测试/)：当预期输出太大而无法写进一张表格时更合适的选择。
- [不要重复自己](../不要重复自己/)：这个模式在一定限度内应用于测试代码的原则。

## 参考文献与延伸阅读

- Gerard Meszaros，*xUnit Test Patterns: Refactoring Test Code*，Addison-Wesley，2007 年。Parameterized Test 及其 Tabular Test 和 Loop-Driven Test 变体。<http://xunitpatterns.com/Parameterized%20Test.html>
- Go wiki，“TableDrivenTests”。<https://go.dev/wiki/TableDrivenTests>
- Dave Cheney，“Prefer table driven tests”，2019 年。<https://dave.cheney.net/2019/05/07/prefer-table-driven-tests>
- JUnit 5 用户指南，“Parameterized Tests”。<https://junit.org/junit5/docs/current/user-guide/>
- Vitest API 参考，`test.each` 和 `describe.each`。<https://vitest.dev/api/>
- pytest 文档，“How to parametrize fixtures and test functions”。<https://docs.pytest.org/en/stable/how-to/parametrize.html>
- Node.js 文档，“Test runner”。<https://nodejs.org/api/test.html>
- Wikipedia，“Data-driven testing”。<https://en.wikipedia.org/wiki/Data-driven_testing>
