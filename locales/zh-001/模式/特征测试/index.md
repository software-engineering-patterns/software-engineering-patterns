---
title: 特征测试
slug: 特征测试
category: testing
kind: pattern
summary: 一种记录现有代码今天实际在做什么的测试，无论对错，让你可以修改代码，并注意到任何你并不打算改变的行为。
aliases:
  - 黄金母版测试
  - 钉住测试
  - Golden Master Test
  - Pinning Test
tags:
  - legacy-code
  - regression-testing
  - refactoring
  - unit-testing
related:
  - 接缝
  - 批准测试
  - 萌生方法
  - 包装方法
  - 参数化测试
  - 基于属性的测试
  - 变异测试
  - 提炼函数
---
# 特征测试

## 概要

特征测试描述的是一段代码的实际行为，而不是某人认为它应当具有的行为。你运行代码，观察它返回了什么，然后把这个观察结果写成一个断言。一组这样的测试为重构遗留代码构成了一张安全网：如果在一次修改之后任何一个测试失败了，那么你就改变了行为，并且可以决定那是否是你的本意。Michael Feathers 在 *Working Effectively with Legacy Code* 中为这项技术命名。

## 别名

黄金母版测试（Golden Master Test），当被记录的输出是一个大型产物时使用这个名称，例如一份报告或一个完整渲染的页面。钉住测试（Pinning Test），因为在你工作时，这些测试把行为钉在原处。

## 意图

快速而准确地捕获未经测试的代码的当前行为，使重构和修改可以对照它来进行检查，而无需先知道代码应当做什么。

## 问题

你被要求重构一个开票系统中的滞纳金计算。这个函数是 90 行嵌套的条件判断，在十年间被不断地打补丁：宽限期、上限、一个针对非营利客户的特殊情况、一条没有人记得是谁添加的舍入规则。没有任何规约。编写最初需求的产品经理多年前就离开了。客户每天都在用这段代码计费，所以无论它现在做什么，在实践中都是契约。

在这里编写常规的单元测试很难，因为一个常规的测试断言的是代码应当做什么，而没有人知道。如果你因为 15 美元“看起来是对的”而写下 `expect(lateFee(...)).toBe(1500)`，而代码返回的是 1450，那么哪一个才是缺陷？在重构之前为每一个分支都尝试回答这个问题会花上好几个星期，而答案常常取决于你无法找回的业务历史。

你真正需要的东西要窄得多：一种方法，能让你知道在重构之后，这个函数的行为仍然与现在完全相同。

## 背景与制约因素

- **当前的行为就是事实上的规约。** 用户、下游系统和报告都依赖于代码所做的事情，包括它的怪癖。
- **预期的行为是未知的或有争议的。** 文档缺失、过时，或者与代码相矛盾。
- **重构需要快速的反馈。** 你希望在每一个小步骤之后运行一个测试套件，并立即知道是否有任何东西发生了变动。
- **缺陷会浮现出来。** 探索行为会让一些古怪之处浮出水面，而每一个都会诱使你当场修复它。
- **覆盖是有限的。** 你只能对你想到的那些输入进行特征描述；未经测试的分支仍然不受保护。
- **测试会比它们的目的活得更久。** 编码了偶然行为的断言，以后可能会阻碍正当的修改。

## 解决方案

把代码本身用作判定的依据（oracle）。Feathers 描述了一个简单的循环：

1. 让代码进入一个测试工具，如果它的依赖碍事，就使用一个[接缝](../接缝/)。
2. 编写一个你知道会失败的断言，例如 `expect(result).toBe(0)`。
3. 运行测试。失败消息会告诉你实际的值。
4. 把断言改为期望这个实际的值。测试现在通过了，并描述了当前的行为。
5. 用经过挑选、能够演练你计划触及的每一个分支的输入，重复上述步骤。

然后以小步骤进行重构，并在每一步之后运行特征测试。任何一次失败都意味着行为发生了变化。

选择输入正是技巧所在。阅读代码，瞄准边界（宽限期结束的那一天、上限开始生效的那个金额）、特殊情况（非营利客户、零余额），以及恰好位于每一个条件两侧的值。覆盖率工具会有所帮助：如果一个你计划修改的分支没有被任何测试执行到，就添加一个能到达它的输入。[变异测试](https://en.wikipedia.org/wiki/Mutation_testing)更进一步，它会检查你的测试是否真的会注意到那个分支中的一处变化。

当一个测试揭示出看起来不对的行为时，不要在同一个步骤中修复它。按原样记录它，给测试命名以使这个古怪之处清晰可见，并把它提交给负责这条业务规则的人。重构和行为变更是两种不同的活动；把它们混在一起会摧毁测试所给予你的安全性。

参与者有：

- **被特征描述的代码**：遗留的函数或模块。
- **特征测试**：为选定的输入记录所观察到的输出的断言。
- **测试工具**：在一个测试中运行代码所需要的最小设置（以及接缝）。
- **重构或修改**：测试所保护的工作。

## 结构

```mermaid
flowchart LR
    Pick["Pick an input near a branch"] --> Assert["Write a failing assertion"]
    Assert --> Run["Run: read the actual value"]
    Run --> Record["Record actual value as expected"]
    Record --> More{"Branches you will touch still uncovered?"}
    More -->|yes| Pick
    More -->|no| Refactor["Refactor in small steps, rerunning tests"]
    Refactor --> Check{"Any test fails?"}
    Check -->|yes| Decide["Intended change? Update test. Accident? Revert."]
    Check -->|no| Refactor
```

这个循环有两个阶段。在第一个阶段，你学习并记录行为。在第二个阶段，你修改代码，并把记录用作警报。第二个阶段中一个失败的测试是一个问题，而不是一个裁决：你是有意改变这一点的吗？

## 示例

这是发现时的遗留函数。它的规则从阅读中看并不明显。

```typescript
// late-fee.ts (legacy)
export interface Invoice {
  amountDueCents: number;
  daysOverdue: number;
  customerType: "business" | "consumer" | "nonprofit";
  priorLateInvoices: number;
}

export function lateFeeCents(inv: Invoice): number {
  if (inv.daysOverdue <= 10) return 0;
  let fee = inv.amountDueCents * 0.015;
  if (inv.daysOverdue > 30) fee = fee * 2;
  if (inv.priorLateInvoices >= 3) fee += 2500;
  if (inv.customerType === "nonprofit") {
    if (inv.daysOverdue < 60) return 0;
    fee = fee / 2;
  }
  if (fee > 20000) fee = 20000;
  if (inv.customerType === "consumer" && fee < 500) fee = 500;
  return Math.round(fee);
}
```

你从为每一个用例设置一个为零的占位期望开始，运行测试套件，然后阅读失败信息。例如，Vitest 会报告 `expected 1500 to be +0`，于是你把 1500 粘贴进去。经过几轮之后，表格就描述了这个函数的真实行为，包括边界。

```typescript
// late-fee.characterization.test.ts
import { describe, it, expect } from "vitest";
import { lateFeeCents, type Invoice } from "./late-fee.js";

const base: Invoice = { amountDueCents: 100_000, daysOverdue: 15, customerType: "business", priorLateInvoices: 0 };

describe("lateFeeCents (characterization: records current behavior, not intended behavior)", () => {
  it.each<[string, Partial<Invoice>, number]>([
    ["no fee within 10-day grace period", { daysOverdue: 10 }, 0],
    ["1.5% from day 11", { daysOverdue: 11 }, 1_500],
    ["still single rate at exactly 30 days", { daysOverdue: 30 }, 1_500],
    ["double rate from day 31", { daysOverdue: 31 }, 3_000],
    ["flat 25.00 surcharge for repeat offenders", { priorLateInvoices: 3 }, 4_000],
    ["cap at 200.00", { amountDueCents: 2_000_000, daysOverdue: 45 }, 20_000],
    ["consumer minimum of 5.00", { customerType: "consumer", amountDueCents: 10_000 }, 500],
    ["nonprofit pays nothing before day 60", { customerType: "nonprofit", daysOverdue: 59 }, 0],
    ["nonprofit pays half the doubled rate from day 60", { customerType: "nonprofit", daysOverdue: 60 }, 1_500],
    // Oddity: the surcharge is halved for nonprofits too. Raised with billing; kept as-is for now.
    ["nonprofit repeat surcharge is halved", { customerType: "nonprofit", daysOverdue: 60, priorLateInvoices: 3 }, 2_750],
    // Oddity: the fee is computed in fractional cents and rounded only at the end.
    ["fractional cents are rounded at the end", { amountDueCents: 1_033, daysOverdue: 11 }, 15],
  ])("%s", (_label, overrides, expected) => {
    expect(lateFeeCents({ ...base, ...overrides })).toBe(expected);
  });
});
```

现在这个测试套件钉住了十一种行为，其中两种被标记为可疑。在它全部通过的情况下，你可以重组这个函数，也许把它变成一条由小规则组成的流水线，并且确信输出中的任何变化都会让一个测试失败。注意这些测试没有声称什么：对于一笔非营利附加费是否应当减半，它们只字未提。那场对话是单独进行的，而如果计费部门决定改变这条规则，你就在一次明确说明了这一点的提交中，更新记录它的那一个测试。

标签很重要。文件名和 describe 块中的“characterization”告诉下一位开发者，这些期望是观察结果，所以一个失败的测试意味着“行为发生了变化”，而不一定意味着“你破坏了一项需求”。

## 何时使用

- 你需要重构或修改一段没有测试的代码，而没有人能确切地告诉你它应当做什么。
- 代码的当前输出被用户或其他系统所依赖，所以保留它是安全的默认选择。
- 你想要理解一个不熟悉的模块；编写特征测试是学习它的一种有效方法。
- 你即将替换一个实现（一次重写、一次库的更换、一次移植），并需要检查新的实现与旧的相匹配。
- 在一次[萌生方法](../萌生方法/)或[包装方法](../包装方法/)修改之前，当你也打算整理宿主时。

## 何时不使用

- 对于新代码。编写表达预期行为的测试，最好先写，就像在[测试驱动开发](../测试驱动开发/)中那样。
- 当需求是已知的、并且已知代码是错误的时候。为正确的行为编写测试，然后修复代码。
- 作为规约测试的永久替代品。一旦你理解了这个模块，就把重要的特征测试重写为陈述意图的测试，并删除那些钉住偶然细节的测试。
- 当输出又大又是文本时（报告、文档、API 响应）。[批准测试](../批准测试/)工具记录和比对这些内容，比手写的断言更有效。
- 当输入空间非常大、而你关心的是普遍规则而不是具体示例时。[基于属性的测试](../基于属性的测试/)可能会发现更多。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 编写得快：代码提供了预期值 | 把缺陷编码为预期行为 |
| 不需要规约或领域专家 | 只保护你所选择的输入；未经探索的分支没有防护 |
| 让重构变得安全且渐进 | 可能会钉住偶然的细节（格式、顺序），让正当的修改变得嘈杂 |
| 教会你代码的真实行为 | 除非标记清楚，否则以后很容易被误认为是需求 |
| 让值得向业务方提出的古怪之处浮出水面 | 需要一个测试工具，而它本身可能就需要接缝 |

核心矛盾在于保留行为与认可行为之间。特征测试是有意保持中立的：它们说“这就是会发生的事情”，从不说“这是对的”。这种中立正是让它们对于重构来说很安全的原因，而这也是它们的主要隐患，因为一位未来的读者可能会把被记录下来的缺陷当作规则。让标签保持可见，在发现古怪之处时就把它们写下来，并计划在理解了代码之后，把重要的测试转换为揭示意图的测试。

## 实现要点

- **有意地从一个失败的断言开始。** 这避免了猜测的诱惑，而失败消息会给你确切的值，包括浮点数带来的意外。
- **使用一张表格。** [参数化测试](../参数化测试/)语法（`it.each`）让几十个用例保持可读，并让缺口很容易被发现。
- **瞄准你将要修改的代码。** 你不需要对整个模块进行特征描述，只需要描述你的修改所触及的路径。Feathers 称之为有针对性的测试。
- **控制不确定性。** 在断言之前固定时钟、为随机数设定种子，并对无序的集合进行排序，否则测试就会时好时坏。
- **对于大型输出，与一份存储的母版进行比较。** 记录一整份报告并对它进行比对，就是“黄金母版”变体；批准测试工具让这一点自动化。
- **检查测试能够失败。** 暂时破坏一个分支，或者运行一个变异测试工具，以确认测试套件会注意到。
- **在重构之前提交测试。** 一次单独的提交能让评审时很清楚哪些修改是观察结果，哪些是编辑。

## 已知应用

- Feathers 的书让特征测试成为了遗留代码的一项标准技术；Wikipedia 的“Characterization test”条目沿用了他的定义。
- Gilded Rose 重构卡塔通常的做法是先编写特征测试或批准测试，然后再进行重构。
- TextTest 是一个开源工具，它围绕着把一个程序的文本输出和日志与以前被接受的版本进行比较而构建，这是一种自动化的黄金母版方法。

## 相关模式

- [批准测试](../批准测试/)：把输出记录为经过批准的文件并显示差异的工具，是针对大型输出的一种机械化的特征描述形式。
- [接缝](../接缝/)：在你能够对遗留代码进行特征描述之前，需要用它让代码进入测试工具。
- [萌生方法](../萌生方法/)和[包装方法](../包装方法/)：无需特征描述就能添加行为；当你还要重构宿主时，把它们与特征测试结合起来。
- [参数化测试](../参数化测试/)：一张被特征描述的用例表格的通常形态。
- [基于属性的测试](../基于属性的测试/)：在生成的输入上检查普遍规则，而不是记录具体的输出；比较新旧实现本身就是一个属性。
- [变异测试](../变异测试/)：衡量你的特征测试是否会检测到一处变化。
- [提炼函数](../提炼函数/)：一旦测试到位，典型的第一个重构。

## 参考文献与延伸阅读

- Michael C. Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。第 13 章“I Need to Make a Change, but I Don't Know What Tests to Write”。<https://www.informit.com/store/working-effectively-with-legacy-code-9780131177055>
- Wikipedia，“Characterization test”。<https://en.wikipedia.org/wiki/Characterization_test>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Self Testing Code”，martinfowler.com。<https://martinfowler.com/bliki/SelfTestingCode.html>
- Emily Bache，Gilded Rose Refactoring Kata。<https://github.com/emilybache/GildedRose-Refactoring-Kata>
- TextTest。<https://texttest.org/>
- Wikipedia，“Regression testing”。<https://en.wikipedia.org/wiki/Regression_testing>
