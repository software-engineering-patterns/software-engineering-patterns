---
title: 自定义断言
slug: 自定义断言
category: testing
kind: pattern
summary: 把一个反复出现的、特定于领域的检查包裹在一个有名字的断言函数中，用一行陈述期望，并用领域术语解释失败。
aliases:
  - 定制断言
  - 自定义匹配器
  - 领域断言
  - Bespoke Assertion
  - Custom Matcher
  - Domain Assertion
tags:
  - assertions
  - unit-testing
  - readability
  - diagnostics
related:
  - 四阶段测试
  - 准备-执行-断言
  - 测试数据生成器
  - 参数化测试
  - 批准测试
  - 意图揭示接口
  - 脆弱测试
---
# 自定义断言

## 概要

自定义断言是一个测试辅助工具，它检查关于被测系统的一个有意义的条件，并用领域的语言给出一条解释出了什么问题的消息来失败。测试不再用五个逐个比较字段的低层次 `expect` 调用，而是说 `assertLedgerBalanced(entries)` 或 `expect(total).toEqualMoney(usd(42_00))`。测试读起来就像一份规约，检查逻辑位于一个地方，而一次失败会告诉你什么坏了，而不是一长块代码中哪一行碰巧第一个失败。

## 别名

定制断言（bespoke assertion，Gerard Meszaros 在 *xUnit Test Patterns* 中列出了这个别名）。在带有匹配器库的框架中，同样的思想是一个自定义匹配器：Java 中的 Hamcrest 匹配器、Jest 和 Vitest 中的 `expect.extend` 匹配器、AssertJ 的自定义断言类。Meszaros 还指出了一些变体，包括自定义相等断言、对象属性相等断言、领域断言、诊断断言和验证方法。

## 意图

把一个测试的验证步骤提升到领域的层次，消除测试之间重复的检查逻辑，并让测试失败能够自我诊断。

## 问题

设想一家订阅业务的计费模块。它把每一个财务事件都记录为一组[复式记账](https://en.wikipedia.org/wiki/Double-entry_bookkeeping)行：一笔退款借记“退款”并贷记“应收账款”，一次按比例计费把一笔费用拆分到两个套餐上，而一次货币换算用两种货币过账。有一个不变量必须在每一次操作之后都成立：对于每一种货币，借方等于贷方。

测试手工检查这个不变量。一个典型的测试是这样结尾的：

```typescript
const usd = entries.filter((e) => e.currency === "USD");
const debits = usd.filter((e) => e.side === "debit").reduce((s, e) => s + e.amountCents, 0);
const credits = usd.filter((e) => e.side === "credit").reduce((s, e) => s + e.amountCents, 0);
expect(debits).toBe(credits);
```

这个代码块以细微的差别出现在四十个测试中。有些只检查 USD，所以一个让 EUR 条目失衡的缺陷会漏网。有些用浮点数美元而不是整数美分来求和。当其中一个失败时，消息读起来是 `expected 129900 to be 130000`，而开发者必须重新阅读测试，在调试器下重新运行它，并打印出条目，才能发现一个按比例计费行被过账了两次。

金额比较也有同样的问题。测试写的是 `expect(invoice.total.amountCents).toBe(4200)`，却忘记检查货币，或者用 `toEqual` 比较整个对象，得到一个关于内部字段的结构性差异，它隐藏了那个唯一重要的东西。

每一个测试都重新实现了一条领域规则，其中有几个把它弄错了，而所有的测试都很糟糕地解释失败。

## 背景与制约因素

- **测试就是文档。** 验证步骤读起来应当是预期的结果，而不是用来检查它的算术。
- **重复的检查逻辑会漂移。** 一个不变量检查的四十份副本会变成四十个略有不同的不变量。
- **失败应当能够自我诊断。** 持续集成（CI）中一个失败的测试应当在没有调试会话的情况下告诉你什么出了问题。
- **通用的断言对领域一无所知。** `toEqual` 比较的是结构，而不是含义；它无法知道两个货币不同的 `Money` 值永远不会相等。
- **辅助工具可能会隐藏太多。** 一个悄悄检查了十二件事情的断言会让失败变得令人意外，并让测试的意图变得模糊。
- **断言辅助工具也是代码。** 一个有缺陷的自定义断言可能会让一切都通过，所以它需要保持简单并经过测试。

## 解决方案

把反复出现的检查提取到一个有名字的函数（或者一个框架匹配器）中，它：

1. **接受领域值作为参数**，例如一个账本条目列表，或者一个实际的和一个期望的金额。
2. **使用领域规则执行检查**，只在一个地方。
3. **用一条领域消息失败**，消息包含相关的实际值：哪一种货币失衡了以及失衡了多少，涉及哪些条目。
4. **抛出框架的断言失败类型**，使测试运行器把它报告为一次失败的断言，而不是一个意料之外的错误。

参与者有：

- **测试**：在它的验证阶段调用断言，通常只用一行。
- **自定义断言**：封装了检查和失败消息的函数或匹配器。
- **内置的断言设施**：框架的 `AssertionError`、差异打印器或匹配器上下文，自定义断言建立在它们之上。
- **领域类型**：被检查的值，常常是在设置阶段由一个[测试数据生成器](../测试数据生成器/)产生的。

有两种常见的形状。一个**函数断言**（`assertLedgerBalanced(entries)`）适用于任何测试框架，是最简单的选项。一个**注册的匹配器**（`expect(entries).toBeBalanced()`）接入框架的流式 `expect` 风格，免费获得否定（`not.toBeBalanced()`），并且可以在 `toEqual` 之内参与非对称匹配。

自定义断言不同于一个[批准测试](../批准测试/)检查，后者把一整个输出与一个存储的、经过人工批准的快照进行比较。一个自定义断言编码的是一条规则；一个批准测试记录的是一个示例。它也不同于一个[模拟对象](../模拟对象/)期望，后者验证的是与协作者的交互，而不是一个结果的状态。

## 结构

```mermaid
sequenceDiagram
    participant T as Test
    participant S as System under test
    participant A as Custom assertion
    participant F as Test framework
    T->>S: exercise (post refund)
    S-->>T: ledger entries
    T->>A: assertLedgerBalanced(entries)
    A->>A: sum debits and credits per currency
    alt balanced
        A-->>T: return
    else unbalanced
        A->>F: throw AssertionError("EUR unbalanced by 4.50 ...")
        F-->>T: test fails with domain message
    end
```

测试把它的结果交给断言，然后继续进行。断言拥有规则和消息。当它失败时，框架会报告自定义的消息以及测试中的调用位置，所以读者既能看到被打破的规则，也能看到打破它的测试。

## 示例

领域类型很小：以整数美分计的金额，以及账本条目。

```typescript
// billing/money.ts
export type Currency = "USD" | "EUR" | "GBP";

export interface Money {
  readonly amountCents: number;
  readonly currency: Currency;
}

export const usd = (cents: number): Money => ({ amountCents: cents, currency: "USD" });
export const eur = (cents: number): Money => ({ amountCents: cents, currency: "EUR" });

export const formatMoney = (m: Money): string =>
  `${(m.amountCents / 100).toFixed(2)} ${m.currency}`;

// billing/ledger.ts
export interface LedgerEntry {
  readonly account: string;
  readonly side: "debit" | "credit";
  readonly amountCents: number;
  readonly currency: Currency;
  readonly memo: string;
}
```

第一个自定义断言是一个普通的函数。它适用于任何运行器，使用 Node 自己的 `AssertionError`，并把自己从堆栈跟踪中裁剪掉，使失败指向测试。

```typescript
// test/assertions/ledger.ts
import { AssertionError } from "node:assert";
import type { Currency, LedgerEntry } from "../../billing/ledger";
import { formatMoney } from "../../billing/money";

export function assertLedgerBalanced(entries: readonly LedgerEntry[]): void {
  if (entries.length === 0) {
    throw new AssertionError({
      message: "Expected a balanced ledger, but no entries were posted",
      stackStartFn: assertLedgerBalanced,
    });
  }

  const net = new Map<Currency, number>();
  for (const e of entries) {
    const signed = e.side === "debit" ? e.amountCents : -e.amountCents;
    net.set(e.currency, (net.get(e.currency) ?? 0) + signed);
  }

  const problems = [...net]
    .filter(([, cents]) => cents !== 0)
    .map(([currency, cents]) => {
      const heavier = cents > 0 ? "debits" : "credits";
      const lines = entries
        .filter((e) => e.currency === currency)
        .map((e) => `    ${e.side.padEnd(6)} ${e.account.padEnd(22)} ${formatMoney(e)}  ${e.memo}`)
        .join("\n");
      return `  ${currency}: ${heavier} exceed by ${formatMoney({ amountCents: Math.abs(cents), currency })}\n${lines}`;
    });

  if (problems.length > 0) {
    throw new AssertionError({
      message: `Expected debits to equal credits in every currency:\n${problems.join("\n")}`,
      actual: Object.fromEntries(net),
      expected: Object.fromEntries([...net.keys()].map((c) => [c, 0])),
      operator: "assertLedgerBalanced",
      stackStartFn: assertLedgerBalanced,
    });
  }
}
```

第二个是一个为金额注册的 Vitest 匹配器。它拒绝把不同货币的金额视为相等，并以一个人会阅读的方式打印值。

```typescript
// test/assertions/money-matchers.ts
import { expect } from "vitest";
import { formatMoney, type Money } from "../../billing/money";

interface MoneyMatchers<R = unknown> {
  toEqualMoney(expected: Money): R;
}

declare module "vitest" {
  interface Assertion<T = any> extends MoneyMatchers<T> {}
  interface AsymmetricMatchersContaining extends MoneyMatchers {}
}

expect.extend({
  toEqualMoney(received: Money, expected: Money) {
    const sameCurrency = received.currency === expected.currency;
    const pass = sameCurrency && received.amountCents === expected.amountCents;
    const reason = sameCurrency ? "" : " (currencies differ)";
    return {
      pass,
      message: () =>
        this.isNot
          ? `expected ${formatMoney(received)} not to equal ${formatMoney(expected)}`
          : `expected ${formatMoney(received)} to equal ${formatMoney(expected)}${reason}`,
      actual: formatMoney(received),
      expected: formatMoney(expected),
    };
  },
});
```

在 Vitest 的设置文件中（配置中的 `setupFiles`）注册一次这个匹配器，测试读起来就是关于计费的陈述：

```typescript
// test/refunds.test.ts
import { describe, expect, it } from "vitest";
import { issuePartialRefund, prorateUpgrade } from "../billing/refunds";
import { eur, usd } from "../billing/money";
import { assertLedgerBalanced } from "./assertions/ledger";
import { anInvoice } from "./builders";

describe("partial refunds", () => {
  it("posts a balanced set of entries", () => {
    const invoice = anInvoice().withTotal(usd(129_00)).build();

    const result = issuePartialRefund(invoice, usd(30_00));

    assertLedgerBalanced(result.entries);
    expect(result.refunded).toEqualMoney(usd(30_00));
  });

  it("keeps the invoice currency for euro customers", () => {
    const invoice = anInvoice().withTotal(eur(80_00)).build();

    const result = issuePartialRefund(invoice, eur(10_00));

    expect(result.remainingBalance).toEqualMoney(eur(70_00));
  });
});

describe("plan upgrades", () => {
  it("balances proration across both plans", () => {
    const entries = prorateUpgrade({ fromPlan: "basic", toPlan: "pro", daysRemaining: 12 });
    assertLedgerBalanced(entries);
  });
});
```

当按比例计费的代码过账了一笔没有对应借方的贷方时，失败不再说 `expected 129900 to be 130000`。它说：

```text
Expected debits to equal credits in every currency:
  USD: credits exceed by 4.50 USD
    debit  accounts-receivable    12.00 USD  pro plan, 12 days
    credit revenue:pro            12.00 USD  pro plan, 12 days
    credit revenue:basic           4.50 USD  basic plan credit
```

缺陷在报告中是可见的：一笔基础套餐的贷方没有对应的借方。

## 何时使用

- 同一个多步骤检查出现在好几个测试中，带有可能是有意、也可能不是有意的细微差别。
- 检查编码了一条通用的相等性无法表达的领域规则（平衡的账本、有效的状态转换、金额相等）。
- 某个领域中的失败很难从默认消息中诊断出来，而开发者不断地添加 `console.log` 来理解它们。
- 你比较的对象，其有意义的相等性不同于结构上的相等性：忽略生成的 ID 或时间戳、连同货币一起比较金额、以天为精度比较日期。
- 你希望测试能被了解领域但不了解框架的人读懂。

## 何时不使用

- 检查只发生一次。把它内联；一个只被一个测试使用的辅助工具是没有回报的间接层。
- 一个内置的匹配器已经说得很清楚了（`toContain`、`toMatchObject`、带有一条消息的 `toThrow`）。
- 断言会把无关的检查捆绑在一个模糊的名称之下，例如 `assertOrderIsCorrect`；拆分它，或者保留明确的断言。
- 你想检查一个大型的、复杂的输出，而它的预期形状审查起来比描述起来更容易；考虑改用[批准测试](../批准测试/)。
- 辅助工具需要根据测试用例的分支逻辑来决定检查什么。那种逻辑属于单独的测试或一个[参数化测试](../参数化测试/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 测试用领域语言陈述结果 | 读者必须去查看断言检查了什么 |
| 每一条规则只有一个实现，所以测试是一致的 | 断言中的一个缺陷可能会让许多测试错误地通过 |
| 失败消息用领域术语解释问题 | 编写好的消息需要预先付出努力 |
| 从测试主体中移除了重复的算术 | 有类型的匹配器注册增加了特定于框架的样板代码 |
| 匹配器可以与否定和非对称匹配组合 | 过于宽泛的断言会隐藏是哪一个属性失败了 |

核心矛盾在于抽象与透明之间。一个自定义断言通过隐藏检查逻辑让测试变得更短，而只有当名称准确地说明了检查什么、并且失败消息揭示了细节时，隐藏逻辑才是安全的。让每一个断言保持狭窄（一条规则，一个名称），让它的消息承载证据，这样权衡就对你有利。当一个断言开始接受选项标志来开启和关闭检查时，它就变成了第二个测试框架；把它拆开。

## 实现要点

- **用框架的断言类型失败。** 抛出一个普通的 `Error` 也能工作，但运行器和 IDE 会把 `AssertionError`（带有 `actual` 和 `expected`）呈现为一次正式的断言失败，常常还带有一个差异。
- **裁剪堆栈。** Node 的 `stackStartFn` 选项（或者 `Error.captureStackTrace`）让失败指向测试的那一行，而不是辅助工具的内部。
- **在消息中包含证据。** 显示让规则失败的那些值，并为人类阅读而格式化。一条消息是你所能编写的最廉价的调试器。
- **测试断言。** Meszaros 称之为自定义断言测试（Custom Assertion Test）：几个向断言输入通过和失败的输入、并检查它的结果和消息的测试。对于任何包含算术的东西，这样做都是值得的。
- **以先写测试、再提取的方式编写它。** 先在两三个测试中写出笨拙的内联检查，然后提取共同的部分。你会根据一个真实的需要而不是靠猜测来给断言命名。
- **注意否定。** 对于注册的匹配器，确保消息在 `.not` 时读起来是正确的；Vitest 和 Jest 为此暴露了 `this.isNot`。
- **让它没有副作用。** 一个修改它的输入或调用被测系统的断言会让测试依赖于顺序。
- **与构建器搭配使用。** 一个[测试数据生成器](../测试数据生成器/)缩短了设置阶段，而一个自定义断言缩短了验证，让行动成为一个[四阶段测试](../四阶段测试/)或[准备-执行-断言](../准备-执行-断言/)测试中可见的中心。

## 已知应用

- Jest 和 Vitest 通过 `expect.extend` 支持自定义匹配器，而社区包 jest-extended 是它们的一个大型集合。
- 可用于 Java 和其他几种语言的 Hamcrest 是围绕可组合的匹配器对象构建的；JUnit 4 的 `assertThat` 直接接受 Hamcrest 匹配器。
- AssertJ 鼓励使用特定于项目的断言类，并附带了一个从领域类创建它们的生成器。
- Chai 支持向它的 `expect` 和 `should` 风格添加特定于领域的断言的插件。
- Go 的 Testify 和 NUnit 的约束模型提供了类似的扩展点。

## 相关模式

- [四阶段测试](../四阶段测试/)：自定义断言让验证阶段保持为清晰的一行。
- [准备-执行-断言](../准备-执行-断言/)：同样的好处，用更常见的三步词汇来表述。
- [测试数据生成器](../测试数据生成器/)：设置阶段的对应物。
- [参数化测试](../参数化测试/)：表格驱动的用例常常共享一个自定义断言。
- [批准测试](../批准测试/)：当预期结果审查起来比作为一条规则陈述起来更容易时的替代方案。
- [意图揭示接口](../意图揭示接口/)：一个好的断言名称背后的命名原则。
- [脆弱测试](../脆弱测试/)：把检查集中在一个地方，减少了在一条规则的细节变化时会破裂的测试数量。

## 参考文献与延伸阅读

- Gerard Meszaros，*xUnit Test Patterns: Refactoring Test Code*，Addison-Wesley，2007 年。Custom Assertion 及其变体。<http://xunitpatterns.com/Custom%20Assertion.html>
- Steve Freeman 和 Nat Pryce，*Growing Object-Oriented Software, Guided by Tests*，Addison-Wesley，2009 年。讨论了可读的失败诊断和 Hamcrest 匹配器。<http://www.growing-object-oriented-software.com/>
- Vitest 文档，“Extending Matchers”。<https://vitest.dev/guide/extending-matchers>
- Jest 文档，“Expect”，包括 `expect.extend`。<https://jestjs.io/docs/expect>
- Node.js 文档，“Assert”，包括 `AssertionError`。<https://nodejs.org/api/assert.html>
- AssertJ 文档，包括自定义断言。<https://assertj.github.io/doc/>
- Hamcrest 项目网站。<https://hamcrest.org/>
- Wikipedia，“Assertion (software development)”。<https://en.wikipedia.org/wiki/Assertion_(software_development)>
