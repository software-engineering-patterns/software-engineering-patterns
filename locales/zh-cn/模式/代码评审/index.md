---
title: 代码评审
slug: 代码评审
category: organizational
kind: pattern
summary: 在每一次修改被合并之前，让作者之外的某个人对它进行检查，以发现缺陷、分享知识，并保持代码库的连贯性。
aliases:
  - 同行评审
  - 现代代码评审
  - 拉取请求评审
  - Peer Review
  - Modern Code Review
  - Pull Request Review
tags:
  - code-quality
  - collaboration
  - knowledge-sharing
  - version-control
related:
  - 结对编程
  - 群体编程
  - 集体代码所有权
  - 持续集成
  - 基于主干的开发
  - 长期特性分支
  - 自行车棚效应
  - 架构决策记录
---
# 代码评审

## 概要

代码评审是这样一种实践：在一次修改成为共享代码库的一部分之前，由作者之外的一个或多个人阅读它，并批准它或要求改进。它起源于正式的、以会议为基础的检查，而现在通常是对一个拉取请求或变更列表进行的轻量级的、基于工具的、异步的评审。它所宣称的目标是发现缺陷；在实践中，它更大的好处是知识分享、一致性，以及在设计问题扩散之前就发现它们。

## 别名

同行评审（Peer Review）、现代代码评审（Modern Code Review，这是研究中对轻量级的、基于工具的评审的称呼）、拉取请求评审（Pull Request Review），以及对于正式的变体，[软件检查](https://en.wikipedia.org/wiki/Software_inspection)（Software Inspection）或 Fagan 检查（Fagan Inspection）。

## 意图

在每一次修改被集成之前给它增加第二双眼睛，使缺陷、不清晰的代码和设计漂移能够被及早地发现，并使关于每一次修改的知识至少与另一个人共享。

## 问题

一个由八个人组成的支付团队在自己测试之后直接合并到主分支。在六个月里，有三次事故都追溯到了任何一位同事都会提出质疑的修改：一个对金额使用浮点运算的退款路径、一个没有限制的重试循环，以及一次在营业时间锁定了一张大表的数据库迁移。与此同时，代码库已经漂移出了三种不同的错误处理风格、两个 HTTP 客户端，以及一个只有其作者才理解的模块。当那位作者调到另一个团队时，没有人能够有信心地修改结算逻辑。

这些问题中没有一个需要天才才能发现。每一个都只需要作者之外的某个人在发布之前看一下这次修改并提出一个问题。团队的流程没有给他们任何一个会发生这种事情的时刻，也没有一个讨论和执行约定的共享场所。

## 背景与制约因素

- **作者对自己的假设视而不见。** 你读到的是你想写的东西，而不是你实际写下的东西。
- **缺陷越早修复越便宜。** 在评审中发现的一个缺陷只需要花几分钟；同样的缺陷在生产环境中则意味着一次事故。
- **评审需要时间和注意力。** 评审者有他们自己的工作，而等待评审会增加前置时间。
- **大的修改会让评审者无能为力。** 随着差异的增长，注意力会迅速下降，而巨大的修改会在未被阅读的情况下就被批准。
- **评审可能会变成把关。** 评审者可能会因为个人品味而阻止合并，而作者可能会觉得自己受到了评判，而不是得到了帮助。
- **工具和自动化可以分担一部分负荷。** 格式化、代码检查和类型检查并不需要人的眼睛。

## 解决方案

在一次修改被合并之前，至少由一位作者之外的、有资格的人对它进行评审，并且在他们批准之前阻止合并。让修改保持小巧，把一切机械性的东西自动化，并让人工评审专注于正确性、设计、可读性和测试。

参与者有：

- **作者**：准备一次小巧的、自成一体的修改，附上一份关于它做了什么以及为什么这样做的清晰描述，并首先自己评审一遍。
- **评审者**：阅读修改，在需要时运行它，提出问题，建议改进，并在修改改善了代码库的整体健康状况时予以批准，即使它并不完美。
- **代码所有者**：对某个领域负责的人或团队，对于那里的修改，他们必须是评审者之一。GitHub 的 CODEOWNERS 文件和 Gerrit 的所有者插件对此进行了编码。
- **评审工具**：GitHub、GitLab、[Gerrit](https://en.wikipedia.org/wiki/Gerrit_(software))、Phabricator 风格的工具或类似的工具，它们显示差异、承载讨论，并记录批准。
- **自动化**：[持续集成](../持续集成/)、代码检查器、格式化工具、类型检查器以及[静态程序分析](https://en.wikipedia.org/wiki/Static_program_analysis)，它们在人工评审之前运行，使评审者不必把注意力花在机械性的问题上。

现代的实践源自 Michael Fagan 在 20 世纪 70 年代于 IBM 所做的检查，它使用正式的会议、定义好的角色（主持人、宣读者、作者、检查者）以及清单。它们是有效的，但代价很高。轻量级的、基于工具的评审保留了核心思想（由其他人阅读修改），而去掉了会议。Alberto Bacchelli 和 Christian Bird 在 2013 年于微软进行的研究发现，尽管开发者把发现缺陷列为他们的主要动机，但很大一部分评审意见实际上关注的是代码改进、理解和知识传递。

代码评审是异步的，并且在代码编写之后进行。[结对编程](../结对编程/)和[群体编程](../群体编程/)则是在编写代码的同时进行评审的同步替代方案。许多团队会把它们结合起来：结对完成的修改得到更轻的评审或者不评审，而单独完成的修改得到完整的评审。

## 结构

```mermaid
sequenceDiagram
    participant A as Author
    participant CI as CI checks
    participant R as Reviewer (code owner)
    participant M as Main branch
    A->>CI: push small change
    CI-->>A: lint, types, tests pass
    A->>R: request review with description
    R-->>A: questions and suggestions
    A->>CI: push fixes
    CI-->>R: checks pass again
    R-->>A: approve this revision
    A->>M: merge
```

作者推送一次修改，自动化首先对它进行检查。一位拥有受影响代码的评审者阅读它并发表意见。作者用修复作出回应，这会重新运行检查。批准适用于一个特定的修订版本；如果作者在批准之后再次推送，许多团队会要求重新看一遍。只有到那时，修改才会到达主分支。

## 示例

大多数评审策略都位于托管平台的设置中，但这些规则值得被精确地理解，而许多团队会为平台所缺少的规则添加一个自定义的检查。下面的 TypeScript 对照一份评审策略来评估一个拉取请求：按路径要求的代码所有者（采用“最后一条匹配的规则胜出”，与 GitHub 对 CODEOWNERS 所使用的优先级相同）、最少的批准数量、禁止自我批准、新的提交会使批准失效，以及一个促使作者进行更小修改的规模警告。

```typescript
interface OwnershipRule {
  pattern: string;          // path prefix, for example "services/payments/"
  owners: readonly string[];
}

interface Review {
  reviewer: string;
  state: "approved" | "changes_requested" | "commented";
  commitSha: string;        // revision the reviewer saw
  teams: readonly string[];
}

interface PullRequest {
  author: string;
  headSha: string;
  changedFiles: readonly { path: string; additions: number; deletions: number }[];
  reviews: readonly Review[];
}

interface ReviewPolicy {
  minApprovals: number;
  dismissStaleApprovals: boolean;
  maxChangedLinesBeforeWarning: number;
}

interface PolicyResult {
  mergeable: boolean;
  missingOwners: string[];
  blockingReviewers: string[];
  validApprovals: string[];
  warnings: string[];
}

function ownersFor(path: string, rules: readonly OwnershipRule[]): readonly string[] {
  let owners: readonly string[] = [];
  for (const rule of rules) if (path.startsWith(rule.pattern)) owners = rule.owners; // last match wins
  return owners;
}

export function evaluate(pr: PullRequest, rules: readonly OwnershipRule[], policy: ReviewPolicy): PolicyResult {
  const latestByReviewer = new Map<string, Review>();
  for (const review of pr.reviews) {
    if (review.reviewer === pr.author) continue; // authors cannot approve their own change
    if (review.state !== "commented") latestByReviewer.set(review.reviewer, review);
  }

  const approvals = [...latestByReviewer.values()].filter(
    (r) => r.state === "approved" && (!policy.dismissStaleApprovals || r.commitSha === pr.headSha),
  );
  const blocking = [...latestByReviewer.values()].filter((r) => r.state === "changes_requested");

  const requiredOwners = new Set(pr.changedFiles.flatMap((f) => ownersFor(f.path, rules)));
  const satisfied = (owner: string) =>
    approvals.some((r) => r.reviewer === owner || r.teams.includes(owner));
  const missingOwners = [...requiredOwners].filter((o) => !satisfied(o));

  const warnings: string[] = [];
  const changedLines = pr.changedFiles.reduce((sum, f) => sum + f.additions + f.deletions, 0);
  if (changedLines > policy.maxChangedLinesBeforeWarning) {
    warnings.push(`${changedLines} changed lines; consider splitting so reviewers can read it carefully`);
  }
  const stale = [...latestByReviewer.values()].filter((r) => r.state === "approved" && r.commitSha !== pr.headSha);
  if (policy.dismissStaleApprovals && stale.length > 0) {
    warnings.push(`approvals from ${stale.map((r) => r.reviewer).join(", ")} predate the latest commit`);
  }

  return {
    mergeable: approvals.length >= policy.minApprovals && missingOwners.length === 0 && blocking.length === 0,
    missingOwners,
    blockingReviewers: blocking.map((r) => r.reviewer),
    validApprovals: approvals.map((r) => r.reviewer),
    warnings,
  };
}
```

支付团队的一个拉取请求，作为一项必需的状态检查运行：

```typescript
const rules: OwnershipRule[] = [
  { pattern: "", owners: ["@acme/backend"] },
  { pattern: "services/payments/", owners: ["@acme/payments"] },
  { pattern: "db/migrations/", owners: ["@acme/payments", "@acme/dba"] },
];

const pr: PullRequest = {
  author: "lucia",
  headSha: "c3f9e1a",
  changedFiles: [
    { path: "services/payments/refunds.ts", additions: 84, deletions: 12 },
    { path: "services/payments/refunds.test.ts", additions: 120, deletions: 0 },
    { path: "db/migrations/0042_add_refund_reason.sql", additions: 6, deletions: 0 },
  ],
  reviews: [
    { reviewer: "lucia", state: "approved", commitSha: "c3f9e1a", teams: ["@acme/payments"] },
    { reviewer: "dev", state: "approved", commitSha: "a71b0d2", teams: ["@acme/payments"] },
    { reviewer: "noor", state: "approved", commitSha: "c3f9e1a", teams: ["@acme/payments", "@acme/backend"] },
  ],
};

const result = evaluate(pr, rules, { minApprovals: 2, dismissStaleApprovals: true, maxChangedLinesBeforeWarning: 400 });
console.log(result);
// {
//   mergeable: false,
//   missingOwners: ["@acme/dba"],
//   blockingReviewers: [],
//   validApprovals: ["noor"],
//   warnings: ["approvals from dev predate the latest commit"]
// }
```

Lucia 自己的批准被忽略了。Dev 批准的是一个更早的修订版本，所以在 Lucia 再次推送之后，那次批准就不再算数了。Noor 的批准满足了支付领域所有者的要求，但迁移还需要一位数据库评审者。问题故事中恰恰锁定了一张表的那种迁移，现在如果没有最有可能发现它的那个人，就无法被合并。请注意，222 行修改低于警告阈值；让修改保持这么小，正是让仔细的评审成为可能的原因。

## 何时使用

- 不止一个人在代码库上工作，并且没有人在每一次修改上都进行结对或群体编程。
- 修改涉及高风险的领域：金钱、安全、数据迁移、并发、公共 API。
- 你希望关于每一次修改的知识至少存在于两个人的脑子里，并希望约定能在具体的情境中得到讨论。
- 法规或合同要求提供修改经过了评审的证据，例如职责分离控制。
- 开源项目或[内部开源](../内部开源/)项目，在那里拥有代码的团队之外的贡献者会提出修改。

## 何时不使用

- 修改是在结对或群体中编写的。它已经实时地由至少一个其他人评审过了；额外的异步评审主要只会增加延迟。许多团队把这作为一个明确的例外。
- 作为自动化的替代品。如果评审者把时间花在格式、导入顺序或类型错误上，那就添加工具。
- 作为主要的设计讨论。在一个 2,000 行的拉取请求中提出一个架构，会浪费作者和评审者双方的时间；先通过一份设计草图、一份[架构决策记录](../架构决策记录/)或一个[征求意见流程](../征求意见流程/)就方案达成一致。
- 对于一个践行“发布、展示、询问”（ship, show, ask）的高信任团队中琐碎的、低风险的修改：有些修改可以先合并再展示，或者完全不经评审就合并。
- 当评审的周转时间以天为单位，而没有人会去解决这个问题时。一道缓慢的评审关卡会把团队推向大批量的工作以及[长期特性分支](../长期特性分支/)的习惯，其代价比评审所节省的还要多。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在合并之前捕获缺陷、有风险的模式和不清晰的代码 | 给每一次修改都增加了等待时间 |
| 把关于每一次修改的知识至少传播给另一个人 | 大的修改只会得到肤浅的评审以及虚假的信心 |
| 让约定和设计在整个代码库中保持一致 | 可能会变成把关、吹毛求疵或[自行车棚效应](../自行车棚效应/) |
| 创建了一份关于谁评审了什么的可审计记录 | 评审负荷会集中在少数几位资深人员身上 |
| 在具体的情境中指导经验较少的开发者 | 发现设计问题的时间很晚，是在代码写好之后 |

核心矛盾在于彻底性与流动之间。每一次评审都是一个队列，而队列越长，作者为了分摊等待时间而创建的批次就越大，这又会让每一次评审变得更肤浅。Google 公开的实践解决这个问题的方式是：要求评审者最多在一个工作日之内作出回应，并批准那些能够改善代码整体健康状况的修改，即使它们并不完美；而 Sadowski 等人在 2018 年进行的案例研究描述了大多数针对小修改的评审都在几个小时之内完成。让修改保持小巧，快速地评审，把机械性的部分自动化，并把设计讨论提前，评审就会成为一个快速的反馈循环，而不是一道关卡。

## 实现要点

- **让修改保持小巧。** 几百行修改是一个常见的实际上限。把重构与行为修改分开，并把相互依赖的修改堆叠起来。
- **写一份描述。** 说明改变了什么、为什么，以及是如何测试的。链接相关的工单或决策记录。评审者会首先阅读描述。
- **先自动化。** 格式化工具、代码检查器、类型检查和测试在评审之前运行。不要让人去做机器做得更好的事情。
- **设定一个周转时间的预期。** 在几个小时而不是几天之内开始评审。把评审请求当作比开始新工作更高优先级的事情。
- **把必须修复的问题与建议区分开来。** 在可选的意见前加上“nit:”或“optional:”的前缀，使作者知道什么会阻止合并。
- **要友善且具体。** 评论代码，而不是评论人。解释原因，并在可能的地方提出一个替代方案。
- **分摊负荷。** 轮换评审者，并使用团队级别的代码所有者，使评审不依赖于某一位资深人员，这同时也有助于建立[集体代码所有权](../集体代码所有权/)。
- **对过时的批准作出决定。** 要求在新的提交之后重新批准更安全；允许小的后续修复无需重新批准则更快。显式地作出选择。
- **像对待代码一样认真地评审测试。** 缺失的或薄弱的测试是最常见的、值得阻止合并的问题。

## 已知应用

- Michael Fagan 于 1976 年发表的 IBM 检查流程，是系统性代码评审的起源。
- Google 要求对其主代码仓库的几乎每一次修改都进行评审，并以“Google Engineering Practices”的形式发布了它的评审者指南和作者指南。
- Linux 内核在邮件列表上评审补丁，由每一个子系统的维护者接受或拒绝修改。Eric Raymond 的“只要眼睛足够多，所有的缺陷都是浅显的”，即所谓的[林纳斯定律](https://en.wikipedia.org/wiki/Linus%27s_law)，是开源世界支持广泛评审的论据。
- 带有必需评审和 CODEOWNERS 的 GitHub 拉取请求、带有批准规则的 GitLab 合并请求，以及 Gerrit 按修订版本进行的投票，是最常见的基于工具的实现。

## 相关模式

- [结对编程](../结对编程/)：在编写时进行的同步评审；结对完成的修改常常只需要很少的后续评审或者不需要评审。
- [群体编程](../群体编程/)：消除了评审队列的、全团队范围的同步评审。
- [集体代码所有权](../集体代码所有权/)：评审传播了让共享所有权得以运作的知识，而团队级别的代码所有者避免了单一的把关人。
- [持续集成](../持续集成/)：自动化检查在人工评审之前运行，并让集成保持小巧。
- [基于主干的开发](../基于主干的开发/)：与小而快速的评审搭配；缓慢的评审会把团队推离它。
- [长期特性分支](../长期特性分支/)：缓慢而繁重的评审所助长的反模式。
- [自行车棚效应](../自行车棚效应/)：把注意力花在琐碎之处的评审失败模式。
- [架构决策记录](../架构决策记录/)：把设计决策从拉取请求中移出来，放入一份可评审的、持久的记录中。

## 参考文献与延伸阅读

- Michael E. Fagan，“Design and code inspections to reduce errors in program development”，*IBM Systems Journal*，第 15 卷，第 3 期，1976 年。<https://doi.org/10.1147/sj.153.0182>
- Alberto Bacchelli 和 Christian Bird，“Expectations, Outcomes, and Challenges of Modern Code Review”，*Proceedings of the 35th International Conference on Software Engineering (ICSE)*，IEEE，2013 年。<https://doi.org/10.1109/ICSE.2013.6606617>
- Caitlin Sadowski、Emma Söderberg、Luke Church、Michal Sipko 和 Alberto Bacchelli，“Modern Code Review: A Case Study at Google”，*Proceedings of the 40th International Conference on Software Engineering: Software Engineering in Practice (ICSE-SEIP)*，ACM，2018 年。<https://doi.org/10.1145/3183519.3183525>
- Google，“Google Engineering Practices Documentation: Code Review”。<https://google.github.io/eng-practices/review/>
- Jason Cohen，*Best Kept Secrets of Peer Code Review*，SmartBear Software，2006 年。
- Rouan Wilsenach，“Ship / Show / Ask”，martinfowler.com，2021 年。<https://martinfowler.com/articles/ship-show-ask.html>
- GitHub 文档，“About code owners”。<https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners>
- Eric S. Raymond，*The Cathedral and the Bazaar*，O'Reilly Media，1999 年。
- Wikipedia，“Code review”。<https://en.wikipedia.org/wiki/Code_review>
