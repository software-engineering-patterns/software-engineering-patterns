---
title: 集体代码所有权
slug: 集体代码所有权
category: organizational
kind: pattern
summary: 团队中的任何一位开发者都可以修改代码库的任何部分，而整个团队对它的全部内容负责。
aliases:
  - 共享代码
  - 集体所有权
  - Shared Code
  - Collective Ownership
tags:
  - extreme-programming
  - teamwork
  - knowledge-sharing
  - code-quality
related:
  - 结对编程
  - 群体编程
  - 代码评审
  - 持续集成
  - 基于主干的开发
  - 英雄开发者
  - 内部开源
  - 流对齐团队
---
# 集体代码所有权

## 概要

集体代码所有权意味着没有任何一个文件、模块或服务属于某一个人。团队中任何一个看到问题或需要进行修改的人，都可以在代码库中的任何地方进行修改，而团队作为一个整体对每一个部分的质量负责。它用个人领地的舒适感换取了流动、韧性和共同的理解。

## 别名

共享代码（Shared Code，这是 Kent Beck 在 *Extreme Programming Explained* 第二版中使用的名称）、集体所有权（Collective Ownership）、团队所有权（Team Ownership）。

## 意图

消除在单个所有者面前形成的队列，把关于系统的知识传播到整个团队中，使没有任何一个人成为单点故障，并让改进代码成为每一个人的工作，而不是一件你要请求其所有者帮忙的事情。

## 问题

设想一个由六个人组成、正在构建一个订单管理系统的团队。两年下来，代码已经固化成了一块块封地。Priya 编写了定价引擎，并评审对它的每一次修改。Marco 拥有库存预留模块。税务计算的代码是由一个去年春天离职的人编写的，除非不得不碰，否则没有人会碰它。

一个新功能“在结账时预留库存并显示包含税费的最终价格”横跨了这全部三个领域。被分配到这项工作的开发者无法直接进行修改。她给 Priya 写了一张工单，而后者正忙于自己的冲刺工作；又给 Marco 发了一条消息，而他正在休一个星期的假。税务方面的修改她自己动手做了，心里很紧张，因为其他人也同样不理解它。这个功能花了三个星期而不是四天，而大部分时间都花在了等待上。

在边边角角还会发生更糟糕的事情。注意到定价代码中有一个具有误导性的函数名的开发者会对它置之不理，因为在 Priya 的模块中重命名东西感觉很不礼貌。变通方案在模块边界处堆积起来，因为在自己的代码中添加一个适配器，在社交上比在别人的代码中修复真正的问题代价更小。当 Marco 最终换了工作时，团队发现没有其他人能够安全地修改库存预留。他们在那个模块上的[巴士因子](https://en.wikipedia.org/wiki/Bus_factor)是一。

## 背景与制约因素

- **修改会跨越边界。** 真实的功能很少会遵守由谁最先编写了什么而划出的模块界线。
- **等待是最大的成本。** 一次需要三位所有者关注的修改，会被其中最忙的那一位所卡住。
- **知识会自然地集中。** 最先编写代码的人最了解它，而如果不进行有意的努力，这种优势会不断累积。
- **专业知识是真实存在的。** 有些代码确实很微妙（并发、金钱、密码学），而一个新手可能会以专家能立即发现的方式破坏它。
- **责任可能会被稀释。** 当每个人都拥有某样东西时，很容易变成没有人去照看它。这是[公地悲剧](https://en.wikipedia.org/wiki/Tragedy_of_the_commons)在代码上的体现。
- **一致性很重要。** 除非团队共享约定和工具，否则许多双手在同一个代码库中可能会产生许多种风格。
- **安全网让自由变得负担得起。** 只有当你能快速地知道一次修改是否破坏了某些东西时，你才能让任何人修改任何东西。

## 解决方案

让团队而不是个人成为所有权的单位。当工作需要时，每一位开发者都被允许、也被期望去修改团队所拥有的任何代码，并改进他们经过的代码。没有人需要获得一位“所有者”的许可才能编辑一个文件。

集体所有权无法单独发挥作用。在极限编程（XP）中，它是一组相互支撑的实践中的一项，并依赖于其他实践：

- **一套全面的自动化测试套件**能在几分钟之内告诉你，你在不熟悉的代码中所做的修改是否破坏了某些东西。
- **[持续集成](../持续集成/)**让每个人的修改每天都多次合并到一条主线中，使对共享代码的编辑及早地、小规模地发生冲突。
- **[结对编程](../结对编程/)**或**[群体编程](../群体编程/)**持续地传递知识：无论谁接触一个领域，都会与一个了解它的人结对。
- **一份编码标准**让代码库看起来就像是由一个团队编写的，使在不同领域之间切换的代价更低。
- **在不同领域之间轮换**工作，能防止悄无声息地重新专业化。

参与者有：

- **团队**：拥有整个代码库，制定约定，并对其质量负责。
- **每一位开发者**：可以自由地修改任何东西，并有义务让它保持可工作和一致。
- **安全网**：能够快速捕获错误的测试、CI、代码检查器和评审。
- **具有更深专业知识的领域**：个人可能仍然最了解某些代码。他们充当向导和结对搭档，而不是把关人。

Martin Fowler 关于代码所有权的短文把这放在了一个谱系上。*强*所有权意味着每一个模块都有一个所有者，并且只有他们才能修改它。*弱*所有权意味着模块有所有者，但其他人也可以修改它们，最好是在与所有者交谈之后。*集体*所有权则完全取消了个人所有者。许多团队在实践中会停留在弱所有权，而当集体所有权的支撑实践尚未到位时，这是一个合理的停留点。

## 结构

```mermaid
flowchart LR
    subgraph Team["Team owns the whole codebase"]
        D1[Developer A]
        D2[Developer B]
        D3[Developer C]
    end
    D1 --> M1[Pricing]
    D1 --> M2[Inventory]
    D2 --> M2
    D2 --> M3[Tax]
    D3 --> M1
    D3 --> M3
    M1 & M2 & M3 --> CI[Shared tests and CI on one mainline]
    CI -->|fast feedback| Team
```

每一位开发者都会编辑当前任务所需要的任何模块。每一次修改都流入一条主线，由共享的测试套件和 CI 对它进行检查。反馈会回到团队，而不是一位模块所有者那里，而结对会传播熟悉度，使从每一位开发者出发的箭头随着时间的推移不断增多。

## 示例

集体所有权主要是一种社会性的约定，但你可以度量它是否正在发生。这个 TypeScript 脚本读取提交历史，找出某一位作者在最近的修改中占主导地位的领域，并生成一个把评审分配给整个团队而不是个人的 GitHub `CODEOWNERS` 文件。集中度报告会告诉团队接下来应当在哪里轮换搭档。

```typescript
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

interface AreaStats {
  area: string;
  commitsByAuthor: Map<string, number>;
  total: number;
}

interface ConcentrationFinding {
  area: string;
  topAuthor: string;
  share: number;
  authorsWithCommits: number;
}

const AREAS = ["src/pricing", "src/inventory", "src/tax", "src/checkout"] as const;
const TEAM_HANDLE = "@acme/orders-team";

function commitAuthors(area: string, since: string): string[] {
  const out = execFileSync(
    "git",
    ["log", `--since=${since}`, "--no-merges", "--format=%ae", "--", area],
    { encoding: "utf8" },
  );
  return out.split("\n").filter((line) => line.length > 0);
}

function collectStats(since: string): AreaStats[] {
  return AREAS.map((area) => {
    const commitsByAuthor = new Map<string, number>();
    const authors = commitAuthors(area, since);
    for (const author of authors) {
      commitsByAuthor.set(author, (commitsByAuthor.get(author) ?? 0) + 1);
    }
    return { area, commitsByAuthor, total: authors.length };
  });
}

function findConcentration(stats: AreaStats[], threshold: number): ConcentrationFinding[] {
  const findings: ConcentrationFinding[] = [];
  for (const { area, commitsByAuthor, total } of stats) {
    if (total < 5) continue; // too little activity to judge
    const [topAuthor, topCount] = [...commitsByAuthor.entries()].sort((a, b) => b[1] - a[1])[0]!;
    const share = topCount / total;
    if (share >= threshold) {
      findings.push({ area, topAuthor, share, authorsWithCommits: commitsByAuthor.size });
    }
  }
  return findings;
}

function renderCodeOwners(): string {
  const lines = [
    "# Generated: the team owns everything. Review comes from any teammate.",
    `*  ${TEAM_HANDLE}`,
  ];
  return lines.join("\n") + "\n";
}

// Usage: run weekly in CI and post the findings to the team channel.
const stats = collectStats("6 months ago");
const findings = findConcentration(stats, 0.75);

writeFileSync(".github/CODEOWNERS", renderCodeOwners());

if (findings.length === 0) {
  console.log("No knowledge silos detected in the last six months.");
} else {
  for (const f of findings) {
    const pct = Math.round(f.share * 100);
    console.log(
      `${f.area}: ${pct}% of commits by ${f.topAuthor} (${f.authorsWithCommits} authors). ` +
        "Pair someone else on the next change here.",
    );
  }
}
```

有两个细节很重要。`CODEOWNERS` 文件指定的是一个团队标识，所以 `src/tax` 中的一个拉取请求可以由任何一位队友批准，而不必等待某一个人。而脚本把集中度报告为一个采取行动的提示（“在这里的下一次修改中让另一个人结对”），而不是一个分数。提交次数是一个粗略的代理指标，而把它变成一个绩效指标会很快地扭曲它。

## 何时使用

- 一个大约由两到十位开发者组成的单一团队，在一个它完全拥有的代码库或一小组服务上工作。
- 功能经常横跨好几个模块，而工作会因为等待特定的人而停滞。
- 你拥有，或者愿意构建，一套快速的自动化测试套件以及持续集成。
- 团队已经在进行结对、群体编程或者相互评审工作，所以知识有一条传播的途径。
- 你担心关键模块的巴士因子，或者担心某一位开发者成为某个领域的瓶颈。

## 何时不使用

- 代码库由许多团队共享。在整个组织范围内的集体所有权会变成没有人的所有权；使用带有清晰边界的团队级所有权，并对跨越边界的贡献使用[内部开源](../内部开源/)。
- 没有自动化测试，也没有 CI。在没有安全网的情况下让每个人编辑一切，主要只会传播破坏。
- 某些代码有监管或安全方面的约束，要求有指定的、负责的评审者（例如，经过认证的航空电子代码或支付卡处理）。在其他地方保持集体所有权，而在那里指定评审者。
- 团队是临时的，或者人员流动率非常高，所以共同的理解永远无法积累起来。
- 一个组件需要无法合理传播的罕见专业知识，例如一个手工调优的密码学原语。把它当作一个单独的、有明确所有者的组件来对待。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 无需等待单个所有者；横切的修改可以顺畅流动 | 如果没有人对某个领域感到负有责任，责任就可能会被稀释 |
| 知识得以传播，提高了巴士因子 | 需要强大的测试、CI 和一份编码标准才能保证安全 |
| 问题在它们所在的地方被修复，而不是被绕过 | 专家可能会觉得自己的判断被忽视了 |
| 代码会趋向于一种共享的风格和设计词汇 | 如果每个人都是通才，深厚的专业知识可能会被摊薄 |
| 更容易在任务之间调动人员，并消化缺勤 | 如果没有额外的结构，就无法扩展到一个团队之外 |

核心矛盾在于流动与管护之间。个人所有权给每一个模块一位深切关心它的守护者，代价是队列和孤岛。集体所有权消除了队列和孤岛，但风险是没有人深切地关心任何东西。围绕它的那些实践（结对、测试、共享的标准、关于代码健康的回顾）正是用一个会关心的团队取代那位个人守护者的东西。如果没有它们，就优先选择弱所有权。

## 实现要点

- **在团队层面上让所有权变得显式。** 写下团队拥有哪些代码仓库和服务。在一个清晰的边界之内的集体所有权是可行的；没有边界的所有权则不可行。这与一个端到端地拥有自己的流的[流对齐团队](../流对齐团队/)非常契合。
- **有意地跨领域结对。** 当某个人接手一个他们不了解的领域中的工作时，让他们与一个了解它的人结对。经常轮换搭档。
- **保留评审，但改变它的目的。** 在集体所有权之下，[代码评审](../代码评审/)关乎的是分享上下文和捕获错误，而不是由一位所有者授予许可。
- **当心英雄。** 一个悄悄地重写每个人的工作、或者是唯一被信任可以接触生产环境的[英雄开发者](../英雄开发者/)，会从内部破坏集体所有权。
- **优先选择小而频繁的集成。** [基于主干的开发](../基于主干的开发/)让对共享代码的修改保持小巧，这减少了冲突和意外。
- **商定编码标准，并把它自动化。** 格式化工具和代码检查器能终结关于风格的争论，并让每一个文件都显得很熟悉。
- **为代码健康预留时间。** 如果每个人都拥有代码，团队就需要显式的时间来照料它，否则公地就会退化。

## 已知应用

- 遵循 Kent Beck 的极限编程团队自 20 世纪 90 年代末以来就一直在践行集体所有权；它是最初的十二项 XP 实践之一。
- GitHub 的 `CODEOWNERS` 功能支持把团队而不是个人指定为所有者，许多组织用它来实现由任何队友进行评审的团队级所有权。
- Google 的单一代码仓库使用 `OWNERS` 文件，通常为每一个目录列出一组人，这是 *Software Engineering at Google* 中所描述的一种弱所有权形式。

## 相关模式

- [结对编程](../结对编程/)：在集体所有权之下传播知识的主要方式。
- [群体编程](../群体编程/)：通过让整个团队一起进行一次修改，把分享推向更远。
- [代码评审](../代码评审/)：在不使用结对时传播上下文的一种更轻量的方式。
- [持续集成](../持续集成/)：让编辑不熟悉的代码变得合理的安全网。
- [基于主干的开发](../基于主干的开发/)：让共享代码以小步的方式保持集成。
- [英雄开发者](../英雄开发者/)：集体所有权所要对抗的反模式。
- [内部开源](../内部开源/)：在保持团队级所有权的同时，把贡献扩展到团队边界之外。
- [流对齐团队](../流对齐团队/)：一种给集体所有权一个清晰边界的团队形态。

## 参考文献与延伸阅读

- Kent Beck 和 Cynthia Andres，*Extreme Programming Explained: Embrace Change*，第 2 版，Addison-Wesley，2004 年。把共享代码作为一项推论实践来介绍。
- Kent Beck，*Extreme Programming Explained: Embrace Change*，Addison-Wesley，1999 年。第一版把集体所有权列为十二项实践之一。
- Martin Fowler，“CodeOwnership”，martinfowler.com，2006 年。描述了强所有权、弱所有权和集体所有权。<https://martinfowler.com/bliki/CodeOwnership.html>
- Ward Cunningham 及其他贡献者，“Collective Code Ownership”，WikiWikiWeb。<https://wiki.c2.com/?CollectiveCodeOwnership>
- Christian Bird、Nachiappan Nagappan、Brendan Murphy、Harald Gall 和 Premkumar Devanbu，“Don't Touch My Code! Examining the Effects of Ownership on Software Quality”，Proceedings of ESEC/FSE，ACM，2011 年。一个关于许多次要贡献者所带来的风险的实证反面观点。
- Titus Winters、Tom Manshreck 和 Hyrum Wright，*Software Engineering at Google*，O'Reilly，2020 年。
- Matthew Skelton 和 Manuel Pais，*Team Topologies*，IT Revolution，2019 年。主张由团队而不是个人拥有软件。<https://teamtopologies.com/book>
- GitHub 文档，“About code owners”。<https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners>
- Wikipedia，“Extreme programming practices”。<https://en.wikipedia.org/wiki/Extreme_programming_practices>
