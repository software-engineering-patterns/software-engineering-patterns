---
title: 共同闭包原则
slug: 共同闭包原则
category: principles
kind: principle
summary: 把因为同样的原因、在同样的时间发生变化的代码放进同一个组件，并把因为不同原因而变化的代码分开。
aliases:
  - CCP
tags:
  - package-design
  - component-design
  - cohesion
  - maintainability
related:
  - 单一职责原则
  - 复用发布等价原则
  - 共同复用原则
  - 开闭原则
  - 霰弹式修改
  - 发散式变化
  - 模块化单体
  - 稳定抽象原则
---
# 共同闭包原则

## 概要

共同闭包原则（CCP，Common Closure Principle）说的是，一起变化的代码应当住在一起。当一次业务变更迫使你编辑、重新构建并发布五个组件时，这些组件就是沿着错误的线被拆分的。CCP 要求你按照类和模块变化的原因来对它们进行分组，使大多数变更都落在一个组件中，而让系统的其余部分保持不动。

## 表述

在 *Clean Architecture* 中，Robert C. Martin 是这样说的：“把那些因为同样的原因、在同样的时间发生变化的类聚集到组件中。把那些在不同的时间、因为不同的原因发生变化的类分到不同的组件中。”

他较早在 *Agile Software Development: Principles, Patterns, and Practices* 中的表述，用的是包和封闭的术语：一个包中的类应当针对同一类变化共同封闭，使一个影响这个包的变化会影响它的所有类，而不影响其他任何包。

“封闭”这个词来自[开闭原则](../开闭原则/)。没有任何组件能够对每一种可能的变化都封闭，所以你选择你所预期的那几类变化，并确保每一类变化触及尽可能少的组件，最好只有一个。

## 起源

CCP 是 Martin 在他 1996 年 *C++ Report* 的专栏文章“Granularity”中引入的三条组件[内聚](https://en.wikipedia.org/wiki/Cohesion_(computer_science))原则之一，与之并列的是[复用发布等价原则](../复用发布等价原则/)和[共同复用原则](../共同复用原则/)。这三条原则都被收录在他 2002 年的书中，并在 *Clean Architecture*（2017 年）中针对组件进行了重新表述。

Martin 把 CCP 描述为针对组件重新表述的[单一职责原则](../单一职责原则/)。SRP 说一个类应当只有一个变化的原因；CCP 说一个组件应当只有一个变化的原因，或者至少，因为同一个原因而变化的东西不应当分散在许多组件中。其背后的思想还要更古老：David Parnas 1972 年关于把系统分解为模块的论文认为，模块边界应当隐藏那些可能会变化的设计决策，这是应用于[信息隐藏](https://en.wikipedia.org/wiki/Information_hiding)的同一种直觉。

## 解释

一个变更落在哪里为什么很重要？因为组件是你构建、测试、发布和部署的单元。一个局限于一个组件的变更，意味着一次审查、一条流水线、一次发布，以及需要考虑的一组消费者。一个分散到五个组件的变更，则意味着每样都要五份，再加上按正确顺序发布它们所需的协调。

对于大多数应用程序来说，可维护性比可复用性更重要。Martin 直接指出了这一点：如果代码必须改变，你宁愿所有的改动都发生在一个组件中，而不是分布在许多组件中。这让 CCP 成为团队在日常工作中感受最深的原则。

一种典型的违反 CCP 的情况是“层次优先”的结构。许多代码库一开始就有按技术角色命名的组件：

- `@shop/api`，包含所有的 HTTP 控制器，
- `@shop/services`，包含所有的业务逻辑，
- `@shop/repositories`，包含所有的数据库访问，
- `@shop/models`，包含所有的数据类型。

现在，业务方要求在结账时提供礼品包装。你给订单模型增加一个字段，在仓储中增加一列，在订单服务中增加一条规则，在控制器中增加一个参数。为了一个特性，四个组件发生变化，四个包被重新构建，四组测试被运行。在类的层面上，这种情况对应的代码坏味道是[霰弹式修改](../霰弹式修改/)；CCP 是在组件层面上的同一种诊断。

相反的失败也同样存在。一个因为许多不相关的原因而变化的组件（税务规则、电子邮件模板和仓库集成全都在一个“core”包中）会导致[发散式变化](../发散式变化/)：每一个团队都会碰它，每一次发布都捆绑着不相关的工作，而合并冲突成了家常便饭。

CCP 对两者的治疗办法，都是围绕你实际观察到的变化轴线来组织组件。在业务软件中，这些轴线通常是业务能力（订单、物流、定价、开票）以及易变的外部细节（某个特定的支付服务商、某个特定承运商的 API）。按能力进行分组常被称为“按特性分包”，与之相对的是“按层次分包”。

CCP 倾向于更大的组件：拿不准的时候，就把那些可能一起变化的东西放在同一个地方。这就是为什么它与倾向于更小组件的共同复用原则之间存在矛盾。在一个项目的早期，当代码主要是被修改而不是被复用时，CCP 通常会胜出。

## 示例

这家商店的团队在重新组织之前想要证据，所以他们去挖掘版本控制。如果两个组件在大多数提交中都一起发生变化，它们很可能就属于一起。下面的脚本读取 `git log`，把每一个文件映射到它的工作区包，并报告那些一起变化的频率超过某个阈值的包对。

```typescript
// tools/co-change.ts
import { execFileSync } from "node:child_process";

interface CoChange {
  pair: [string, string];
  together: number;
  ratio: number; // together / commits touching either package
}

export function packageOf(file: string): string | undefined {
  const match = /^packages\/([^/]+)\//.exec(file);
  return match?.[1];
}

export function readCommits(since: string): string[][] {
  const log = execFileSync("git", ["log", `--since=${since}`, "--name-only", "--pretty=format:--commit--"], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  return log
    .split("--commit--")
    .map((chunk) => chunk.split("\n").map((l) => l.trim()).filter(Boolean))
    .filter((files) => files.length > 0);
}

export function coChanges(commits: readonly string[][], minRatio = 0.5, minTogether = 5): CoChange[] {
  const touched = new Map<string, number>();
  const pairs = new Map<string, number>();

  for (const files of commits) {
    const pkgs = [...new Set(files.map(packageOf).filter((p): p is string => p !== undefined))].sort();
    for (const p of pkgs) touched.set(p, (touched.get(p) ?? 0) + 1);
    for (let i = 0; i < pkgs.length; i++) {
      for (let j = i + 1; j < pkgs.length; j++) {
        const key = `${pkgs[i]}|${pkgs[j]}`;
        pairs.set(key, (pairs.get(key) ?? 0) + 1);
      }
    }
  }

  const results: CoChange[] = [];
  for (const [key, together] of pairs) {
    const [a, b] = key.split("|") as [string, string];
    const either = (touched.get(a) ?? 0) + (touched.get(b) ?? 0) - together;
    const ratio = together / either;
    if (together >= minTogether && ratio >= minRatio) results.push({ pair: [a, b], together, ratio });
  }
  return results.sort((x, y) => y.ratio - x.ratio);
}

for (const { pair, together, ratio } of coChanges(readCommits("6 months ago"))) {
  console.log(`${pair.join(" + ")}: changed together in ${together} commits (${Math.round(ratio * 100)}%)`);
}
// api + services: changed together in 212 commits (81%)
// repositories + services: changed together in 187 commits (74%)
// models + repositories: changed together in 160 commits (69%)
```

输出证实了他们的怀疑：这些层次作为一个整体移动。团队按照能力进行了重新组织。物流组件现在包含了物流规则改变时会变化的一切，从请求处理器到数据表查询。

```typescript
// packages/shipping/src/index.ts
export interface ShippingQuote { carrier: string; service: string; costMinor: number; estimatedDays: number }

export interface Parcel { weightGrams: number; destinationCountry: string; giftWrapped: boolean }

export interface RateTable {
  ratesFor(destinationCountry: string): Promise<{ carrier: string; service: string; baseMinor: number; perKgMinor: number; days: number }[]>;
}

const GIFT_WRAP_SURCHARGE_MINOR = 350;

export async function quoteShipping(parcel: Parcel, rates: RateTable): Promise<ShippingQuote[]> {
  if (parcel.weightGrams <= 0) throw new RangeError("Parcel weight must be positive");
  const kg = Math.ceil(parcel.weightGrams / 1000);
  const options = await rates.ratesFor(parcel.destinationCountry);
  return options
    .map((r) => ({
      carrier: r.carrier,
      service: r.service,
      costMinor: r.baseMinor + r.perKgMinor * kg + (parcel.giftWrapped ? GIFT_WRAP_SURCHARGE_MINOR : 0),
      estimatedDays: r.days,
    }))
    .sort((a, b) => a.costMinor - b.costMinor);
}

// packages/shipping/src/http.ts
import type { RateTable } from "./index.js";
import { quoteShipping } from "./index.js";

export function shippingQuoteHandler(rates: RateTable) {
  return async (request: Request): Promise<Response> => {
    const body = (await request.json()) as { weightGrams: number; country: string; giftWrapped?: boolean };
    const quotes = await quoteShipping(
      { weightGrams: body.weightGrams, destinationCountry: body.country, giftWrapped: body.giftWrapped ?? false },
      rates,
    );
    return Response.json({ quotes });
  };
}
```

给物流增加礼品包装，现在是一个组件中的一次改动。`RateTable` 接口把数据库驱动挡在了外面：一个单独的 `@shop/shipping-postgres` 包实现了它，因为数据库技术变化的原因和时间都与物流规则不同。这种拆分也是 CCP，它与[稳定抽象原则](../稳定抽象原则/)相吻合：能力包是稳定的，持有抽象；适配器是易变的、具体的。

## 何时使用

- 单个特性经常需要在好几个组件中进行编辑，而每一个组件都有它自己的构建或发布。
- 你在为一个新服务、一个库家族或一个[模块化单体](../模块化单体/)选择顶层结构。
- 不同的团队拥有不同的业务能力，却总是在共享的包中发生冲突。
- 发布协调（先发布 A，再发布 B，再发布 C）已经变成了一件例行的苦差事。
- 版本历史表明某些包几乎总是一起变化。

## 何时不使用

- 对于只有一个可部署单元和少数几个文件夹的小型应用程序，在那里“组件”只是目录，而一次横切性的改动不会带来任何额外的代价。
- 当主要的消费者在你的组织之外、并且他们对小而聚焦的依赖的重视程度超过了你对方便修改的重视程度时。在那里，[共同复用原则](../共同复用原则/)通常应当胜出。
- 当你还无法判断哪些变更是可能发生的时。过早地猜测变化轴线，会产生你将不得不撤销的边界；等待证据，或者把[三次法则](../三次法则/)作为一个粗略的向导。
- 作为把所有东西合并进一个组件的理由。“它们全都一起变化”可能是纠缠代码的一个症状，而不是放弃边界的理由。

## 应用该原则

1. **列出你所预期的变更类型。** 使用路线图、待办事项列表和版本历史。“税务规则每个季度都会变化”以及“我们可能会更换承运商集成”就是你想要的那种陈述。
2. **测量共同变化。** 像示例中那样挖掘版本控制。大部分时间都一起变化的组件对是合并的候选；一个其提交可以被干净地拆分为不相关的几组的组件，则是拆分的候选。
3. **围绕能力进行重新组织，把技术细节留在边缘。** 一个能力的业务规则放在一起。易变的技术细节（数据库驱动、供应商 SDK）放进单独的、依赖于该能力的接口的适配器组件中。
4. **增量地移动。** 一次移动一个能力，让旧的结构保持可以工作，并让测试确认行为上没有任何变化。
5. **留意另一个方向。** 合并之后，检查消费者现在是否被迫为了一小部分而依赖于大的组件（一个共同复用原则的问题）。如果是，就按照消费者的需要进行拆分。
6. **随着系统的老化重新审视。** 各种力量会发生变化：年轻的系统偏向 CCP，而拥有许多消费者的成熟系统则倾向于复用。

## 误用与局限

CCP 依赖于对变化的预测，而预测常常是错误的。围绕你所预期的变化而划定的边界，可能与你实际遇到的变化正交。把这个结构当作一个需要重新审视的假设，而不是一个永久性的决定。

因为组件一起变化就合并它们，可能会掩盖一个更深层的问题。如果订单和开票总是一起变化，是因为开票直接读取订单的数据表，那么修复办法可能是它们之间一份更好的契约，而不是一个更大的组件。

CCP 对依赖的方向只字未提。一个封闭得很好的组件仍然可能位于一个环中，或者依赖于某个易变的东西；[无环依赖原则](../无环依赖原则/)和稳定依赖原则涵盖了这一点。

最后，“一个变化的原因”这种说法是一条启发式规则。真实的组件有好几个利益相关者。目标是让一次典型的变更所触及的组件数量最少，而不是达到一种数学上纯粹的划分。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 大多数变更只触及、构建和发布一个组件 | 倾向于更大的组件，它们承载的东西超过了任何一个消费者的需要 |
| 更少的协调发布，更少的跨团队合并冲突 | 依赖于对变化的预测，而预测常常是错误的 |
| 让代码结构与业务能力和团队所有权保持一致 | 按特性分包可能会在各个组件之间重复一些小的技术辅助函数 |
| 让霰弹式修改在架构层面上变得可见、可修复 | 被用来为合并辩护时，可能会掩盖纠缠的依赖 |

核心矛盾在于维护者与消费者之间。CCP 为修改代码的人进行优化：每一次变更需要触及的组件更少。共同复用原则为使用代码的人进行优化：不需要的依赖更少。大多数系统一开始更靠近 CCP 这一端，因为它们被修改的次数远远多于被复用的次数，然后随着其他团队开始依赖于它们，逐渐转向 CRP。

## 相关模式

- [单一职责原则](../单一职责原则/)：同一思想在类层面上的版本。
- [复用发布等价原则](../复用发布等价原则/)：与 CCP 一起，倾向于更大的、连贯的发布单元。
- [共同复用原则](../共同复用原则/)：让组件保持足够小以便复用的平衡力量。
- [开闭原则](../开闭原则/)：“封闭”一词的来源；CCP 选择每一个组件对哪些变化封闭。
- [霰弹式修改](../霰弹式修改/)：一次变更触及许多地方的类层面的坏味道。
- [发散式变化](../发散式变化/)：相反的坏味道，一个模块因为许多原因而变化。
- [模块化单体](../模块化单体/)：一种通常通过围绕业务能力组织模块来应用 CCP 的架构。
- [稳定抽象原则](../稳定抽象原则/)：解释了为什么易变的适配器应当从稳定的能力组件中拆分出来。

## 参考文献与延伸阅读

- Robert C. Martin，*Clean Architecture: A Craftsman's Guide to Software Structure and Design*，Prentice Hall，2017 年，第 13 章“Component Cohesion”。<https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin，*Agile Software Development: Principles, Patterns, and Practices*，Prentice Hall，2002 年。<https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin，“Granularity”，*C++ Report*，1996 年 11-12 月。
- David L. Parnas，“On the Criteria To Be Used in Decomposing Systems into Modules”，*Communications of the ACM*，15(12)，1972 年。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。描述了霰弹式修改和发散式变化。
- Adam Tornhill，*Software Design X-Rays*，Pragmatic Bookshelf，2018 年。讲解了基于版本控制的变更耦合分析。
- Wikipedia，“Package principles”。<https://en.wikipedia.org/wiki/Package_principles>
