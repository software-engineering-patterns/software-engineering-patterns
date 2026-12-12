---
title: 基于主干的开发
slug: 基于主干的开发
category: devops
kind: pattern
summary: 所有开发者至少每天一次把小的变化集成到一条共享的分支（主干）中，并避免长期存在的分支，使代码库永远不会偏离可发布的状态太远。
aliases:
  - TBD
  - 主线开发
  - Mainline Development
tags:
  - devops
  - version-control
  - branching
  - collaboration
related:
  - 持续集成
  - 长期特性分支
  - 功能开关
  - 抽象分支
  - 持续交付
  - 单一代码仓库
  - 部署流水线
  - 持续部署
---
# 基于主干的开发

## 概要

基于主干的开发是一种源代码控制的分支模型，在这种模型中，每一位开发者至少每天一次向一条共享的分支（主干，常常被称为 `main`）提交，要么直接提交，要么通过存活几个小时而不是几个星期的、非常短期的分支。未完成的工作被隐藏在代码中，而不是隐藏在分支中。发布来自主干，或者来自从主干切出的、只接收经过挑选（cherry-pick）的修复的发布分支。

## 别名

TBD、主线开发（Mainline Development）。有些团队把主干称为“main”、“master”或“mainline”；名称并不重要，重要的是恰好只有一条每个人都集成进去的分支。

## 意图

通过让每个人的工作保持在一条持续构建、测试并且可发布的历史线上，消除由并行的、长期存在的分支所带来的合并痛苦、隐藏的冲突和延迟的反馈。

## 问题

一个支付团队使用一种流行的分支工作流：每一个功能都有它自己的分支，一个 `develop` 分支收集完成的功能，而 `release` 分支在合并到 `main` 之前让它们稳定下来。一位开发者开始一个分支，以添加一个新的付款计划。经过审查意见、一个假期和一次范围变更之后，这个分支已经有四个星期了，落后 `develop` 180 个提交。

与此同时，另一位开发者重构了付款代码所依赖的账本模块。合并产生了 23 个冲突。有些是文本上的冲突，很容易解决。另一些是语义上的冲突：代码干净地合并了，可以编译，却悄无声息地使用了一条过时的舍入规则。直到发布一周之后，一份对账报告中每笔交易都差了几分钱，才有人发现这一点。

团队的反应和团队通常的反应一样：他们在发布之前安排一次“合并冻结”，他们避免重构，因为它会在其他每个人的分支上引起冲突，并且他们在合并周围增加了更多的流程。这些反应中的每一个都让分支存活得更久，这又让下一次合并变得更糟。Fowler 的分支模式文章把这称为集成恐惧，而[长期特性分支](../长期特性分支/)条目把它描述为一种反模式。

## 背景与制约因素

- **分歧会不断累积。** 一次[合并](https://en.wikipedia.org/wiki/Merge_(version_control))的成本会随着双方的变化数量以及分开的时间而增长。
- **语义冲突对 Git 是不可见的。** 两个变化可以在没有文本冲突的情况下合并，却仍然破坏了彼此的假设。
- **重构需要一个共享的代码库。** 重命名或重新组织代码在一个分支上很廉价，跨越十个分支则很昂贵。
- **开发者想要提交未完成的工作。** 小的提交是好的实践，但半成品的功能不能暴露给用户。
- **代码审查需要时间。** 审查者需要查看变化，而等待审查是分支变老的一个常见原因。
- **发布需要稳定性。** 有时你必须交付一个修复，而不交付其他所有正在进行中的东西。

## 解决方案

让主干成为集成发生的唯一地方，并让它保持可发布的状态。

- **一条共享的分支。** 每个人都集成到主干中。没有长期存在的 `develop` 分支或每个团队各自的集成分支。
- **至少每天集成一次。** 直接提交到主干（在小团队中很常见，常常结合结对编程），或者使用最多持续一两天的短期功能分支，快速地审查并合并。
- **小的变化。** 把工作拆分为每一块都可以安全合并的片段，即使一个功能总共需要好几个星期。
- **把未完成的工作隐藏在代码中，而不是分支中。** 使用一个[功能开关](../功能开关/)来让未完成的功能对用户保持关闭，并使用[抽象分支](../抽象分支/)在一个接口之后增量地替换一个大型组件。
- **让主干保持绿色。** 每一次提交都会运行[持续集成](../持续集成/)构建，而一条坏掉的主干会被立即修复或回退。
- **从主干进行发布。** 要么直接部署主干构建，要么在最后一刻切出一个发布分支，并只把经过挑选的修复应用到它上面。修复首先进入主干，然后被挑选到发布分支，永远不会反过来。

参与者有：

- **主干**：那一条共享的开发线。
- **短期功能分支**：可选的，为一位开发者或一对开发者私有，在一两天之内合并。
- **发布分支**：可选的，从主干切出，只接收修复，在发布退役之后删除。
- **CI 构建**：验证主干上的每一个变化。
- **开关和抽象**：代码中的机制，取代分支来隐藏未完成的工作。

## 结构

```mermaid
gitGraph
    commit id: "orders: add field"
    branch fix-rounding
    commit id: "fix rounding"
    checkout main
    merge fix-rounding
    commit id: "payouts: schedule (toggle off)"
    commit id: "ledger: extract interface"
    branch release-2026.12
    commit id: "cherry-pick hotfix"
    checkout main
    commit id: "payouts: weekly option"
    commit id: "ledger: new impl behind interface"
```

主干（`main`）接收来自每个人的小提交。一个类似 `fix-rounding` 的短期分支存在几个小时，经过审查，然后合并回去。付款功能以几天之内的好几个提交的形式到来，全都在主干上，而它的开关在功能完成之前一直是关闭的。在需要时会切出一个发布分支，它只接收一个先提交到主干、再被挑选过来的修复。在任何时候，两条开发线都不会长时间地相互偏离。

## 示例

基于主干的开发主要是一种习惯，但几行代码有助于让它保持诚实。第一部分是一个检查，它在 CI 中对每一个拉取请求运行，拒绝那些存活得太久或者与主干偏离得太远的分支。它使用普通的 Git 命令，所以它可以与任何托管服务一起工作。

```typescript
// scripts/check-branch-freshness.ts
import { execFileSync } from "node:child_process";

const MAX_AGE_HOURS = 48;
const MAX_BEHIND = 50;
const MAX_CHANGED_LINES = 400;

function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

interface BranchReport {
  ageHours: number;
  behind: number;
  changedLines: number;
}

function inspect(trunk: string): BranchReport {
  const mergeBase = git("merge-base", "HEAD", trunk);
  const firstCommitTime = git("log", "--format=%ct", "--reverse", `${mergeBase}..HEAD`).split("\n")[0];
  const ageHours = firstCommitTime ? (Date.now() / 1000 - Number(firstCommitTime)) / 3600 : 0;
  const behind = Number(git("rev-list", "--count", `HEAD..${trunk}`));
  const shortstat = git("diff", "--shortstat", `${mergeBase}...HEAD`);
  const changedLines = [...shortstat.matchAll(/(\d+) (?:insertion|deletion)/g)]
    .reduce((sum, m) => sum + Number(m[1]), 0);
  return { ageHours, behind, changedLines };
}

const trunk = process.env.TRUNK_REF ?? "origin/main";
git("fetch", "origin", "main");
const report = inspect(trunk);
const problems: string[] = [];

if (report.ageHours > MAX_AGE_HOURS) {
  problems.push(`branch is ${report.ageHours.toFixed(0)} h old (limit ${MAX_AGE_HOURS} h): merge what is done, toggle off the rest`);
}
if (report.behind > MAX_BEHIND) {
  problems.push(`branch is ${report.behind} commits behind the trunk: rebase and rerun the build`);
}
if (report.changedLines > MAX_CHANGED_LINES) {
  problems.push(`${report.changedLines} changed lines (limit ${MAX_CHANGED_LINES}): split into smaller changes`);
}

console.log(report);
if (problems.length > 0) {
  console.error(problems.map((p) => `- ${p}`).join("\n"));
  process.exitCode = 1;
}
```

第二部分展示了需要好几个星期的工作如何仍然每天都进入主干。付款计划功能是增量地构建的。新的代码路径会随着每一次部署交付，但只有当它的开关打开时，它才会为商户运行，而在功能完成之前，旧的路径仍然是默认的。

```typescript
// src/payouts/payout-planner.ts
export interface Merchant {
  id: string;
  country: string;
  balanceCents: number;
}

export interface PayoutPlan {
  merchantId: string;
  dates: string[]; // ISO dates
}

export interface Toggles {
  isEnabled(name: "payouts.flexible-schedule", context: { merchantId: string }): boolean;
}

// Old behavior: daily payouts. Kept intact until the new schedule is finished.
function dailyPlan(merchant: Merchant, from: Date, days: number): PayoutPlan {
  const dates = Array.from({ length: days }, (_, i) =>
    new Date(from.getTime() + i * 86_400_000).toISOString().slice(0, 10),
  );
  return { merchantId: merchant.id, dates };
}

// New behavior, landing on the trunk in small commits. Weekly works today; monthly comes next week.
function flexiblePlan(merchant: Merchant, from: Date, days: number, cadence: "daily" | "weekly"): PayoutPlan {
  if (cadence === "daily") return dailyPlan(merchant, from, days);
  const dates: string[] = [];
  for (let i = 0; i < days; i++) {
    const day = new Date(from.getTime() + i * 86_400_000);
    if (day.getUTCDay() === 1) dates.push(day.toISOString().slice(0, 10)); // Mondays
  }
  return { merchantId: merchant.id, dates };
}

export function planPayouts(
  merchant: Merchant,
  preferredCadence: "daily" | "weekly",
  toggles: Toggles,
  from = new Date(),
  days = 28,
): PayoutPlan {
  return toggles.isEnabled("payouts.flexible-schedule", { merchantId: merchant.id })
    ? flexiblePlan(merchant, from, days, preferredCadence)
    : dailyPlan(merchant, from, days);
}
```

两条路径在每一次提交时都会被编译、进行类型检查和测试。当账本团队重构 `Merchant` 时，他们会在同一个提交中更新两条路径，而不会有人在一个月之后才发现一个冲突。

## 何时使用

- 一个团队（或好几个团队）在同一个代码库上工作，并且希望不再为痛苦的、迟来的合并买单。
- 你在实践或者想要采用[持续集成](../持续集成/)和[持续交付](../持续交付/)。每天集成到一条分支中正是让它们成为可能的东西。
- 大规模的重构如今受阻，因为它们会与每个人的开放分支发生冲突。
- 你拥有，或者能够构建，一个在每一次提交时都运行的、可靠的自动化测试套件。
- 一次只部署一个版本的服务，在那里没有理由维护并行的开发线。

## 何时不使用

- 接受来自你不认识、也无法每天与之协调的人的贡献的开源项目。按照维护者的时间安排进行审查的分叉和拉取请求更合适，尽管让拉取请求保持很小仍然有帮助。
- 当你必须长时间地并行维护好几个已发布的版本时（例如，一个客户分别使用版本 4、5 和 6 的本地部署产品）。你仍然需要一条用于新工作的主干，但长期存在的维护分支是一个真实的需求。
- 没有自动化测试的团队。在没有验证的情况下向一条共享的分支提交会立即传播破坏；先构建测试的安全网。
- 高度受监管的环境，在那里策略要求每一个变化在进入共享的分支之前都必须经过一次缓慢的、正式的审查。带有那种审查的短期分支仍然可以工作，但前提是审查足够快，能让它们保持短期。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 合并冲突保持很小，并由造成它们的人来解决 | 需要一个快速、可靠的 CI 构建；一条坏掉的主干会阻塞每一个人 |
| 语义冲突在一天之内就会浮现，而不是在发布的时候 | 未完成的工作必须用开关或抽象隐藏起来，这会增加代码和纪律方面的要求 |
| 跨越代码库的重构保持廉价 | 需要快速的代码审查或者结对，以让分支保持短期 |
| 使持续交付和频繁的发布成为可能 | 习惯了隔离分支的开发者起初可能会觉得不舒服 |
| 关于代码现在是什么样子，有一个清晰的事实来源 | 保留得太久的开关会变成它们自己的技术债务 |

核心矛盾在于个人的隔离与团队的集成之间。分支对于在上面工作的人来说感觉很安全，但这种安全是借来的：有人会在合并的时候连本带利地偿还它。基于主干的开发拒绝借贷。它要求每一位开发者不断地集成小的变化，并在代码中管理未完成的工作，这每天都要付出一点代价，却避免了迟来的合并那种巨大的、不可预测的成本。根据 DORA 的研究，它也是预示着更高的软件交付绩效的能力之一。

## 实现要点

- **把它与持续集成区分开来。** 基于主干的开发是分支模型；CI 是构建和测试每一次集成的实践。你两者都需要：没有 CI 的主干是一片混乱，而在长期分支上运行 CI 并不是持续的。
- **让审查变得快速。** 小的拉取请求在几分钟之内就会得到审查。就一个审查周转目标达成一致，或者进行结对和群体编程，使审查在编写代码的同时发生。
- **在繁忙的仓库上使用合并队列。** 当每小时有许多变化进行合并时，一个合并队列会针对最新的主干测试每一个变化，并让主干保持绿色。
- **清理开关。** 每一个发布开关都需要一个所有者和一个移除日期，否则代码库会被另一种形式的废弃分支所填满。
- **尽可能晚地切出发布分支，如果需要的话。** 如果你需要它们，在临近发布时再切出它们，并首先在主干上修复缺陷。永远不要把一个发布分支合并回去。
- **与[单一代码仓库](../单一代码仓库/)结合**，当好几个服务或库一起变化时；为一切使用一条主干会让横切的变化成为原子性的。
- **跟踪分支的存活时间和大小。** 上面的新鲜度检查是一种方式。让这些数字变得可见，比规则更能改变习惯。

## 已知应用

- Google 在一个大型仓库中的单一主干上开发它几乎所有的代码，如 Potvin 和 Levenberg（2016 年）以及 *Software Engineering at Google* 中所描述的那样。
- Facebook（现在的 Meta）在“Rapid release at massive scale”（2017 年）中描述了它在单一主干上、通过频繁的推送进行的 Web 开发。
- Paul Hammant 的 trunkbaseddevelopment.com 收集了对这种模型及其历史的描述，包括它在大型公司中的使用。
- DORA 研究项目把基于主干的开发列为一种推动软件交付绩效的能力。

## 相关模式

- [持续集成](../持续集成/)：让一条共享的主干变得安全的验证实践。
- [长期特性分支](../长期特性分支/)：基于主干的开发所取代的反模式。
- [功能开关](../功能开关/)：在主干上隐藏未完成的功能。
- [抽象分支](../抽象分支/)：让大规模的替换以小的步骤在主干上发生。
- [持续交付](../持续交付/)：依赖于一条始终可发布的主干。
- [持续部署](../持续部署/)：自动地部署每一个绿色的主干提交。
- [部署流水线](../部署流水线/)：把每一个主干提交推向生产环境。
- [单一代码仓库](../单一代码仓库/)：一个仓库，常常与一条主干搭配使用。

## 参考文献与延伸阅读

- Paul Hammant 及贡献者，“Trunk Based Development”。<https://trunkbaseddevelopment.com/>
- Paul Hammant 及贡献者，“Short-Lived Feature Branches”，trunkbaseddevelopment.com。<https://trunkbaseddevelopment.com/short-lived-feature-branches/>
- Martin Fowler，“Patterns for Managing Source Code Branches”，martinfowler.com，2020 年。<https://martinfowler.com/articles/branching-patterns.html>
- Martin Fowler，“FeatureBranch”，martinfowler.com。<https://martinfowler.com/bliki/FeatureBranch.html>
- DORA，“Capabilities: Trunk-based development”。<https://dora.dev/capabilities/trunk-based-development/>
- Nicole Forsgren、Jez Humble 和 Gene Kim，*Accelerate: The Science of Lean Software and DevOps*，IT Revolution，2018 年。<https://itrevolution.com/product/accelerate/>
- Rachel Potvin 和 Josh Levenberg，“Why Google Stores Billions of Lines of Code in a Single Repository”，*Communications of the ACM*，第 59 卷，第 7 期，2016 年。
- Jez Humble 和 David Farley，*Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*，Addison-Wesley，2010 年，第 14 章，“Advanced Version Control”。<https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Wikipedia，“Branching (version control)”，其中涵盖了基于主干的开发。<https://en.wikipedia.org/wiki/Branching_(version_control)>
