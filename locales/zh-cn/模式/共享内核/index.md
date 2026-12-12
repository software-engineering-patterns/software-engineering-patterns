---
title: 共享内核
slug: 共享内核
category: domain-driven-design
kind: pattern
summary: 两个团队显式地共享领域模型及其代码中一个小的、共同拥有的部分，并约定任何一方都不会在没有另一方同意的情况下修改它。
aliases: []
tags:
  - domain-driven-design
  - context-mapping
  - strategic-design
  - team-collaboration
related:
  - 限界上下文
  - 上下文映射
  - 合作关系
  - 客户-供应商
  - 遵奉者
  - 发布语言
  - 共享数据库
  - 持续集成
---
# 共享内核

## 概要

共享内核是一个领域模型中被有意保持很小的子集（代码，并且常常还有一个数据库模式片段），两个限界上下文共享它，而它们的团队共同拥有它。在内核之内，变更需要得到两个团队的同意，并且必须通过两个团队的测试。在内核之外，每一个团队保留它自己的模型，并按照它自己的节奏推进。它是你在一个[上下文映射](../上下文映射/)上绘制的关系之一。

## 意图

通过共享两个密切相关的限界上下文真正达成一致的那部分模型，减少它们之间的重复和翻译，同时让那个共享的部分保持小巧、显式，并受到一个共同的变更流程的保护。

## 问题

一家保险公司有两个团队。一个团队构建保单管理（报价、出单和续保）。另一个团队构建理赔。两者都需要同样的 `PolicyNumber`（一个带有校验位的格式化标识符）、`Money`（带有货币和舍入规则的金额）以及 `CoveragePeriod`（一个开始日期包含在内、结束日期不包含在内的日期范围）的概念。每一个团队都编写了自己的版本。理赔团队的 `CoveragePeriod` 把结束日期视为包含在内的。几个月来没有人注意到，直到一个在保单最后一天提交的理赔被理赔服务接受了，却被保单服务拒绝了，而客户收到了两封相互矛盾的信件。

团队们尝试了一种在它们之间带有一个翻译层的[合作关系](../合作关系/)，但现在对共享概念的每一次修改都需要在两边进行匹配的编辑，再加上中间的映射代码，而翻译本身也有缺陷。他们还考虑过把两个上下文合并为一个，但理赔和保单的模型在大多数其他方面确实不同：理赔中的“保单”是出险时保障范围的一个快照，而在保单管理中，它是一份活的、带版本的合同。

他们需要的是一种恰好只共享那些真正相同的概念、而不共享更多东西的方式。

## 背景与制约因素

- **有些概念确实是相同的。** 标识符、金额以及少数几个核心值类型在两个相邻的上下文中常常意味着完全相同的东西。
- **重复会产生偏差。** 由两个团队维护的同一个概念的两份副本会以微妙的方式产生分歧，就像包含在内和不包含在内的结束日期那样。
- **翻译不是免费的。** 在几乎相同的模型之间进行映射会增加代码、开发上的延迟以及它自己的缺陷。
- **自主性很重要。** 每一个团队都希望在不等待另一个团队的情况下发布。共享的代码是一个会拖慢两个团队的协调点。
- **共享往往会增长。** 一旦一个共享库存在了，它就会吸引任何“两个团队都可能使用”的东西，而耦合会悄悄地增长。
- **团队必须能够交谈。** 共同所有权只在经常沟通并且相互信任的团队之间才可行，这把这个模式与[康威定律](https://en.wikipedia.org/wiki/Conway%27s_law)联系在了一起。

## 解决方案

把模型中一个小的、有着显式边界的部分指定为共享的。把它放在它自己的包或模块中，由两个团队明确地共同拥有。约定规则：

- **让它保持小巧。** 只包含两个上下文以完全相同的方式使用的概念：通常是[值对象](../值对象/)、标识符，也许还有少数几个事件的形态。排除任何一个团队需要独立演进的东西。
- **只有经过约定才能修改它。** 没有任何团队可以单方面修改内核。变更要由来自每一个团队的某个人进行审查。
- **从两边测试它。** 内核有它自己的测试，而每一个团队的构建都针对当前的内核运行它的测试。Evans 建议频繁地集成内核，秉承[持续集成](../持续集成/)的精神，使破坏在几个小时之内而不是在发布时显现出来。
- **让边界可见。** 在上下文映射上把它命名为一个共享内核，并让包结构准确地显示其中包含了什么。
- **有意地为它设定版本。** 无论两个上下文是从同一个提交构建（一个单体仓库），还是消费一个带版本的包，都要决定每一方必须多快采用一个新的版本。

参与者有**两个限界上下文**及其团队、**内核**本身、**共同的变更流程**，以及两个构建都会运行的**共享测试套件**。

共享内核不同于它在上下文映射上的邻居。在一个[合作关系](../合作关系/)中，两个团队紧密地协调，但保持各自的模型。在一个[客户-供应商](../客户-供应商/)关系中，一个团队位于上游，并为另一个团队的需求进行规划。在一个[遵奉者](../遵奉者/)关系中，下游团队全盘采用上游的模型，对它没有任何发言权。共享内核是其中唯一一个两个团队共同拥有同一份模型代码的关系。而且它是一种建模关系，不同于[共享数据库](../共享数据库/)，在后者中，团队共享存储，却没有就一个模型达成一致，这通常是两种情况中最糟糕的部分的结合。

## 结构

```mermaid
flowchart LR
    subgraph Policy["Policy administration context"]
        P[Policy model]
    end
    subgraph Kernel["Shared kernel (jointly owned)"]
        K1[PolicyNumber]
        K2[Money]
        K3[CoveragePeriod]
    end
    subgraph Claims["Claims context"]
        C[Claims model]
    end
    P --> Kernel
    C --> Kernel
    T[Kernel test suite] -.->|runs in both pipelines| Kernel
```

两个上下文都依赖于内核；任何一方都不依赖于另一方的模型。内核有它自己的测试套件，它与每一个团队自己的测试一起，在两个团队的构建流水线中运行。对内核的变更需要两个团队的审查。

## 示例

内核是一个小的工作区包。它包含三个两个上下文以相同方式使用的值对象。它的 README 和代码所有者文件（未展示）把两个团队都列为所有者。

```typescript
// packages/insurance-kernel/src/index.ts
// Shared Kernel: owned jointly by Policy Administration and Claims.
// Changes require approval from both teams. Keep this file small.

export class PolicyNumber {
  private constructor(readonly value: string) {}

  static parse(raw: string): PolicyNumber {
    const match = /^POL-(\d{7})-(\d)$/.exec(raw.trim().toUpperCase());
    if (!match) throw new Error(`Malformed policy number: ${raw}`);
    const [, digits, check] = match as unknown as [string, string, string];
    if (PolicyNumber.checkDigit(digits) !== Number(check)) throw new Error(`Bad check digit: ${raw}`);
    return new PolicyNumber(`POL-${digits}-${check}`);
  }

  static checkDigit(digits: string): number {
    const sum = [...digits].reduce((acc, d, i) => acc + Number(d) * (i % 2 === 0 ? 3 : 1), 0);
    return (10 - (sum % 10)) % 10;
  }

  equals(other: PolicyNumber): boolean { return this.value === other.value; }
}

export type Currency = "USD" | "CAD";

export class Money {
  private constructor(readonly cents: number, readonly currency: Currency) {}

  static of(amount: number, currency: Currency): Money {
    return new Money(Math.round(amount * 100), currency);
  }

  add(other: Money): Money {
    if (other.currency !== this.currency) throw new Error("Currency mismatch");
    return new Money(this.cents + other.cents, this.currency);
  }

  format(): string { return `${(this.cents / 100).toFixed(2)} ${this.currency}`; }
}

/** Coverage from start (inclusive) to end (exclusive), as calendar dates in UTC. */
export class CoveragePeriod {
  private constructor(readonly start: string, readonly endExclusive: string) {}

  static of(start: string, endExclusive: string): CoveragePeriod {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(endExclusive)) {
      throw new Error("Dates must be YYYY-MM-DD");
    }
    if (endExclusive <= start) throw new Error("Coverage must end after it starts");
    return new CoveragePeriod(start, endExclusive);
  }

  covers(date: string): boolean {
    return date >= this.start && date < this.endExclusive;
  }
}
```

每一个上下文都导入内核，并围绕着它构建自己的模型。注意，两个 `Policy` 概念是不同的，并且保留在它们各自的上下文中；只有共享的值类型才会跨越边界。

```typescript
// contexts/policy-admin/src/renewal.ts
import { CoveragePeriod, Money, PolicyNumber } from "@insurer/insurance-kernel";

export interface PolicyVersion {
  number: PolicyNumber;
  period: CoveragePeriod;
  annualPremium: Money;
}

export function renew(current: PolicyVersion, nextStart: string, nextEnd: string, premium: Money): PolicyVersion {
  return { number: current.number, period: CoveragePeriod.of(nextStart, nextEnd), annualPremium: premium };
}

// contexts/claims/src/first-notice-of-loss.ts
import { CoveragePeriod, PolicyNumber } from "@insurer/insurance-kernel";

export interface CoverageSnapshot { policy: PolicyNumber; period: CoveragePeriod; deductibleCents: number }

export function isLossCovered(snapshot: CoverageSnapshot, lossDate: string): boolean {
  return snapshot.period.covers(lossDate);
}
```

内核自己的测试固定了两个团队所依赖的行为。两条流水线都会运行它们，所以一个会让任何一个团队感到意外的变更会在合并之前就失败。

```typescript
// packages/insurance-kernel/test/kernel.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { CoveragePeriod, Money, PolicyNumber } from "../src/index.js";

test("coverage end date is exclusive", () => {
  const period = CoveragePeriod.of("2026-01-01", "2027-01-01");
  assert.equal(period.covers("2026-12-31"), true);
  assert.equal(period.covers("2027-01-01"), false);
});

test("policy numbers are normalized and check-digit validated", () => {
  const digit = PolicyNumber.checkDigit("1234567");
  assert.equal(PolicyNumber.parse(` pol-1234567-${digit} `).value, `POL-1234567-${digit}`);
  assert.throws(() => PolicyNumber.parse(`POL-1234567-${(digit + 1) % 10}`));
});

test("money adds in cents and refuses mixed currencies", () => {
  assert.equal(Money.of(10.25, "USD").add(Money.of(0.1, "USD")).format(), "10.35 USD");
  assert.throws(() => Money.of(1, "USD").add(Money.of(1, "CAD")));
});
```

问题陈述中的失败（包含在内与不包含在内的结束日期）现在从构造上就不可能发生了：只有一个 `CoveragePeriod`，并且有一个测试记录了它的语义。

## 何时使用

- 两个限界上下文以完全相同的方式使用少数几个概念，而重复的副本已经产生了偏差，或者很可能会产生偏差。
- 两个团队可以轻松地沟通，理想情况下位于同一个组织中并有着一致的目标，并且可以快速地审查彼此的变更。
- 对于这些概念，在上下文之间进行翻译大部分会是机械的，并且容易出错。
- 两个团队都可以在它们的流水线中运行一个共享的测试套件，并频繁地进行集成。
- 共享的部分是稳定的：与每一个模型的其余部分相比，它很少变化。

## 何时不使用

- 当团队在组织上相距很远、位于重叠时间很少的不同时区，或者有着相互冲突的优先级时。共同所有权会变成一个瓶颈或者一个战场。
- 当一个团队明显依赖于另一个团队时。那需要的是[客户-供应商](../客户-供应商/)，或者，如果上游不愿意迁就你，就需要[遵奉者](../遵奉者/)或一个[防腐层](../防腐层/)。
- 当“共享”的概念在不同的上下文之间实际上有着不同的含义时。共享它们会迫使形成一个对任何一方都没有用处的折中模型。
- 作为一个通用的工具库。日志辅助函数、HTTP 客户端和字符串函数都不是领域模型，不属于一个内核。
- 当会有超过两三个上下文共享它时。每增加一个所有者都会让协调成倍增加；改为考虑一种[发布语言](../发布语言/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 对于真正共享的概念，消除了重复和偏差 | 在内核处耦合了两个团队的发布周期 |
| 共享的部分不需要翻译层 | 变更需要跨团队的同意，这会让它们变慢 |
| 一个测试套件记录了共享的语义 | 除非积极地让它保持小巧，否则它往往会增长 |
| 比两个模型的完全集成更廉价 | 一次破坏性的变更可能会同时阻塞两个团队 |
| 让共享的依赖在上下文映射上变得显式 | 需要团队之间的信任和频繁的沟通 |

核心矛盾在于一致性与自主性之间。你移进内核的每一个概念都少了一个可能产生偏差的东西，也多了一个任何一个团队都无法单独修改的东西。由稳定的值类型组成的小内核以很小的自主性代价获得了一致性的大部分好处。包含实体、行为或任何仍在被发现中的东西的大内核会把团队绑定得几乎像一个单一的团队一样紧密，却没有真正成为一个团队的好处。当内核不断增长时，问一问两个上下文是否应当合并，或者共享的概念是否应当变成由其中一方拥有的一种[发布语言](../发布语言/)。

## 实现要点

- **共享源代码，而不仅仅是一个二进制文件。** Evans 把内核描述为共享的模型和代码。一个由一个团队发布、另一个团队消费的共享编译产物更接近于客户-供应商，除非双方真正地共同拥有它。
- **仓库布局。** 一个单体仓库让两条流水线可以很容易地针对同一个内核提交进行构建。使用单独的仓库时，把内核作为一个带版本的包发布，并约定一个采用新版本的短暂窗口，使用[语义化版本](../语义化版本/)来标记破坏性的变更。
- **所有权工具。** 要求来自每一个团队各一名审查者的代码所有者文件，把“经过约定才能修改”变成了一条被强制执行的规则。
- **包含什么。** 标识符、值对象、共享参考数据的枚举，有时还有事件模式。避免聚合和仓储：它们的生命周期和持久化几乎总是特定于上下文的。
- **共享的数据库模式。** Evans 允许内核包含一个数据库模式的一部分。要小心：共享表要难以保持小巧得多，并且是通向[共享数据库](../共享数据库/)集成的道路。
- **退出策略。** 如果团队渐行渐远，或者内核变得有争议，就分叉它：每一个团队把内核复制到它自己的上下文中，并在边界处增加翻译。这是一次诚实地转向另一种关系的举动，然后你要把它记录在上下文映射上。

## 相关模式

- [限界上下文](../限界上下文/)：内核位于两个限界上下文的重叠之处。
- [上下文映射](../上下文映射/)：共享内核关系与其他关系一起被记录的地方。
- [合作关系](../合作关系/)：在保持各自模型的团队之间的紧密合作；常常是围绕着一个内核的关系。
- [客户-供应商](../客户-供应商/)：一种单向的关系，当一个团队依赖于另一个团队而不是共享时使用。
- [遵奉者](../遵奉者/)：下游采用上游的模型，对它没有任何影响力。
- [发布语言](../发布语言/)：一种由其中一方拥有的、有文档记录的共享语言，当共享代码过于紧密时的一种替代方案。
- [共享数据库](../共享数据库/)：在没有共享模型的情况下共享存储，这是内核不应当滑入的一种集成风格。
- [持续集成](../持续集成/)：为两个团队保持内核健康的实践。

## 参考文献与延伸阅读

- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年，第 14 章“Maintaining Model Integrity”。<https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans，*Domain-Driven Design Reference: Definitions and Pattern Summaries*，Dog Ear Publishing，2015 年。<https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年，第 3 章“Context Maps”。<https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon，*Domain-Driven Design Distilled*，Addison-Wesley，2016 年。<https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Vlad Khononov，*Learning Domain-Driven Design*，O'Reilly，2021 年。在上下文集成的合作模式中讨论了共享内核。
- DDD Crew，“Context Mapping”，GitHub。<https://github.com/ddd-crew/context-mapping>
- Martin Fowler，“BoundedContext”，martinfowler.com，2014 年。<https://martinfowler.com/bliki/BoundedContext.html>
- Microsoft，“Use domain analysis to model microservices”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
