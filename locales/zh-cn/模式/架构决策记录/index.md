---
title: 架构决策记录
slug: 架构决策记录
category: organizational
kind: pattern
summary: 一份简短的、编了号的、不可变的文档，记录一项重要的架构决策以及它的背景和后果。
aliases:
  - ADR
  - 轻量级架构决策记录
  - 决策日志
  - Lightweight Architecture Decision Record
  - Decision Log
tags:
  - architecture
  - documentation
  - decision-making
  - knowledge-sharing
related:
  - 征求意见流程
  - 架构适应度函数
  - 架构师也写代码
  - 代码评审
  - 康威定律
  - 熔岩流
  - 分析瘫痪
---
# 架构决策记录

## 概要

架构决策记录（ADR）是一个简短的文本文件，记录一项在架构上具有重要意义的决策：迫使作出这项决策的背景、所作出的选择，以及随之而来的后果。ADR 是编了号的，与代码一起保存在版本控制中，并且一旦被接受就永远不会被重写；而是由一项后来的决策来取代一项更早的决策。它们共同构成了一份决策日志，解释了系统为什么是现在这个样子。

## 别名

ADR、轻量级架构决策记录（Lightweight Architecture Decision Record）、决策日志（Decision Log，指整个集合）。Michael Nygard 在他 2011 年的文章“Documenting Architecture Decisions”中为这种格式命名。

## 意图

保留重要设计选择背后的理由，使未来的开发者能够理解、尊重或有意地重新审视它们，而不必依赖于碰巧在场的那个人的记忆。

## 问题

一位新的工程师 Sam 加入了一个支付团队。在他的第一个星期里，Sam 注意到账本服务把每一次余额变化都写成一个只追加的事件，而不是更新一个余额列。这看起来过于复杂了。他还发现，这个服务通过一个消息队列与欺诈系统通信，尽管一次同步的 HTTP 调用会更简单；而且所有的金额都是以最小货币单位表示的整数，而不是小数。

Sam 面临着每一位在一个较旧的代码库上工作的开发者都会面临的选择。他可以盲目地接受这些决策，这意味着他无法分辨它们何时不再正确。或者他可以改变它们，这有可能撤销某个出于一个没有人写下来的理由而做的事情。他四处打听。选择事件溯源的那个人两年前就离开了。有人记得是“一个审计方面的事情”。关于欺诈集成的维基页面描述的是一个在上线之前就被放弃了的设计。

团队花了一个星期才重新发现了一项要求不可变审计跟踪的监管要求，而最初的设计已经完美地处理了它。这些决策本身没有任何问题。缺少的是它们的理由，以一种持久的形式记录在靠近代码的地方。

## 背景与制约因素

- **决策比作出决策的人活得更久。** 人们会更换团队；而他们所塑造的代码会留下来。
- **背景正是让一项决策变得正确的东西。** 同一个选择在一组约束之下可能是明智的，而在另一组约束之下可能是愚蠢的，所以约束必须与选择一起被记录下来。
- **大型文档会腐烂。** 全面的架构文档编写起来代价很高，并且很少能保持最新。
- **开发者读的是代码，而不是维基。** 存放在远离代码的地方的文档，会很晚才被发现，或者根本不会被发现。
- **决策会改变。** 你需要一种在不抹去历史的情况下修订它们的方式。
- **写作需要时间。** 一种感觉起来很繁重的格式，会在压力之下被跳过。

## 解决方案

对于每一项[在架构上具有重要意义的决策](https://en.wikipedia.org/wiki/Architectural_decision)，编写一个简短的 markdown 文件，并把它提交到代码仓库中，通常放在 `docs/adr/` 或 `docs/decisions/` 中。按顺序为这些文件编号。Nygard 最初的模板有五个部分：

- **标题**：一个简短的名词短语，例如“为账本使用事件溯源”。
- **状态**：已提议、已接受、已弃用或已被取代（并附有一个指向取代它的记录的链接）。
- **背景**：起作用的各种力量，包括技术、监管和组织方面的约束，以中立的方式书写。
- **决策**：团队将要做什么，使用主动语态（“我们将……”）。
- **后果**：因此而变得更容易和更困难的事情，包括其缺点。

一旦一份记录被接受，就把它当作不可变的。如果决策发生了变化，就编写一份新的 ADR 来取代旧的那份，并且只更新旧的那份的状态行。这样，整个集合读起来就像一份航海日志：你可以追溯架构是如何演进的以及为什么。

参与者有：

- **决策记录**：每项决策一个文件，短到几分钟就能读完。
- **决策日志**：编了号的集合，通常带有一个索引。
- **作者**：提出决策的人或一对搭档；常常是正在做这项工作的人，而不仅仅是一位架构师。
- **评审者**：受到影响的人，他们通过团队用于代码的同一个[代码评审](../代码评审/)流程发表意见。

从 Nygard 最初的模板中衍生出了好几种模板。MADR（Markdown Any Decision Records）增加了显式的已考虑选项和决策驱动因素。其他的则增加了日期、决策者，以及指向相关记录的链接。选择其中一种，并保持它简短。

## 结构

```mermaid
stateDiagram-v2
    [*] --> Proposed: author opens pull request
    Proposed --> Accepted: reviewers agree, PR merged
    Proposed --> Rejected: team declines
    Accepted --> Deprecated: no longer relevant
    Accepted --> Superseded: newer ADR replaces it
    Superseded --> [*]
    Deprecated --> [*]
    Rejected --> [*]
```

一份 ADR 以一个拉取请求中的提议开始。以“已接受”状态合并它，就使它成为记录的一部分。之后，一份新的 ADR 可以取代它；旧的那份会留在原处，被标记为“已被取代”，并链接到后面的记录。被拒绝的提议也值得保留，因为它们回答了那个反复出现的问题：“有人考虑过 X 吗？”

## 示例

一份典型的记录看起来是这样的：

```markdown
# 7. Store monetary amounts as integer minor units

Date: 2026-03-04

## Status

Accepted

## Context

We handle EUR, USD, and JPY. Floating-point arithmetic produced rounding
errors in refund calculations (incident 2026-02-17). Our database and
the card processor both accept integer minor units.

## Decision

We will represent every monetary amount as an integer number of minor
units plus an ISO 4217 currency code. We will not use floating-point
types for money anywhere in the ledger or its APIs.

## Consequences

Arithmetic is exact. Each currency's minor-unit exponent must be known
(JPY has none). Display code must format amounts explicitly. Existing
API clients sending decimals need a migration window.
```

团队通常会添加一些小工具，让创建和取代记录变得轻而易举。这个 TypeScript 命令行工具会创建下一份编了号的 ADR，并把一份较旧的 ADR 标记为已被取代，同时在两个方向上保持链接。

```typescript
import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const ADR_DIR = "docs/adr";

interface AdrFile {
  number: number;
  fileName: string;
}

function slugify(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function listAdrs(): Promise<AdrFile[]> {
  await mkdir(ADR_DIR, { recursive: true });
  const names = await readdir(ADR_DIR);
  return names
    .map((fileName) => ({ fileName, match: /^(\d{4})-.*\.md$/.exec(fileName) }))
    .filter((f): f is { fileName: string; match: RegExpExecArray } => f.match !== null)
    .map(({ fileName, match }) => ({ number: Number(match[1]), fileName }))
    .sort((a, b) => a.number - b.number);
}

function template(n: number, title: string, supersedes?: AdrFile): string {
  const today = new Date().toISOString().slice(0, 10);
  const link = supersedes ? `\n\nSupersedes [ADR ${supersedes.number}](${supersedes.fileName})` : "";
  return [
    `# ${n}. ${title}`,
    `Date: ${today}`,
    `## Status\n\nProposed${link}`,
    "## Context\n\nTODO: the forces at play.",
    "## Decision\n\nWe will ...",
    "## Consequences\n\nTODO: what becomes easier and harder.",
  ].join("\n\n") + "\n";
}

async function markSuperseded(old: AdrFile, replacement: AdrFile): Promise<void> {
  const file = path.join(ADR_DIR, old.fileName);
  const text = await readFile(file, "utf8");
  const updated = text.replace(
    /## Status\n\n[^\n]+/,
    `## Status\n\nSuperseded by [ADR ${replacement.number}](${replacement.fileName})`,
  );
  if (updated === text) throw new Error(`No status section found in ${old.fileName}`);
  await writeFile(file, updated);
}

export async function newAdr(title: string, supersedesNumber?: number): Promise<string> {
  const existing = await listAdrs();
  const n = (existing.at(-1)?.number ?? 0) + 1;
  const created: AdrFile = { number: n, fileName: `${String(n).padStart(4, "0")}-${slugify(title)}.md` };

  const old = supersedesNumber === undefined ? undefined : existing.find((a) => a.number === supersedesNumber);
  if (supersedesNumber !== undefined && !old) throw new Error(`ADR ${supersedesNumber} does not exist`);

  await writeFile(path.join(ADR_DIR, created.fileName), template(n, title, old));
  if (old) await markSuperseded(old, created);
  return created.fileName;
}

// Usage: npx tsx adr.ts "Publish ledger events through a transactional outbox" 3
const [title, supersedes] = process.argv.slice(2);
if (!title) {
  console.error('Usage: adr "<title>" [supersedes-number]');
  process.exit(1);
}
console.log(await newAdr(title, supersedes ? Number(supersedes) : undefined));
```

这个工具做了三件重要的事情：它从不重复使用一个编号，它从不删除或重写一份已接受记录的正文，并且它保持取代关系的链接是双向的，使一位停留在旧记录上的读者会被引导到当前的那一份。

## 何时使用

- 一项决策很难撤销：一个数据库、一种消息传递方式、一个服务边界、一种认证方案、一个公共 API 约定。
- 团队不断地重新争论同一个问题，或者新来的人不断地问“为什么是这样的？”
- 人们经常在团队之间轮换，或者系统将由没有构建它的人来维护。
- 出于合规或安全审查的目的，你需要一份关于设计理由的审计跟踪。
- 一项决策是通过一个[征求意见流程](../征求意见流程/)作出的，而你希望有一份简洁而持久的结果记录。

## 何时不使用

- 这个选择很容易撤销并且是局部的，例如一个辅助函数的名字，或者一个只在一个模块内部使用的库。一条代码注释就足够了。
- 这项决策已经被一个广为人知的标准或框架默认设置所编码和解释了，而团队只是遵循它而已。
- 团队编写 ADR 只是为了满足一张流程清单，产生了没有人读的样板文字。先解决激励的问题。
- 你仍然在探索，还没有决定任何事情。先进行一次[探针](../探针/)；有了决策之后再记录它。
- 这个“决策”实际上是一场带有许多悬而未决的问题的冗长的设计讨论。用一份 RFC 或设计文档来进行讨论，然后提炼出一份 ADR。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 编写起来很廉价：一页纸，纯文本，放在代码仓库中 | 其好坏完全取决于在作出决策时编写它们的纪律 |
| 位于代码旁边，并与代码一起进行版本控制 | 事后补写的 ADR 对背景的重建并不完美 |
| 历史通过取代而得以保留，而不是被覆盖 | 一份很长的日志如果没有索引或标签，会变得难以浏览 |
| 给新来的人和未来的维护者提供了“为什么” | 如果每一个小的选择都需要一份，可能会变得官僚化 |
| 让决策可以通过正常的拉取请求进行评审 | 记录的是理由，而不是执行；代码可能会偏离决策 |

核心矛盾在于记录与成本之间。记录得太少，你就会失去理由；记录得太多，就没有人会读这些记录，或者团队会停止编写它们。最佳的平衡点是那些撤销代价很高或者很可能会被质疑的决策。而且因为一份 ADR 只描述了意图，所以要为重要的 ADR 搭配一个[架构适应度函数](../架构适应度函数/)，以检查代码是否仍然遵守着它们。

## 实现要点

- **在作出决策时编写它。** 背景在作出决策的那一刻是最新鲜的。为重要的遗留决策事后补写的记录仍然是值得的，但要把它们标记出来。
- **诚实地写出后果。** 负面的后果是最有价值的部分。一份只列出好处的记录读起来就像营销材料，不会被信任。
- **把 ADR 当作拉取请求来评审。** 在拉取请求打开期间处于“已提议”状态，在合并时变为“已接受”。这复用了一个每个人都已经熟悉的工作流。
- **双向链接。** 被取代的记录指向前面的记录；新的记录指回旧的记录。在有帮助的时候，从受其影响的代码中链接到 ADR，例如在一个模块的 README 中。
- **不要编辑历史。** 修正一个拼写错误是可以的；改变所决定的内容则不行。那正是取代的用途所在。
- **确定日志的范围。** 每个代码仓库或每个系统一份日志是常见的做法。组织范围的决策可以放在一份由各个团队的日志所引用的中央日志中。
- **避免决策腐烂。** 一个充满了无法解释的遗留物的代码库就是[熔岩流](../熔岩流/)；ADR 让分辨什么是有意为之、什么可以去掉变得更加容易。

## 已知应用

- Michael Nygard 于 2011 年在 Cognitect 引入了这种格式，并从那里广泛地传播开来。
- Thoughtworks 技术雷达把“轻量级架构决策记录”放在了它的“采用”（Adopt）环中。
- Microsoft 的 Azure Well-Architected Framework 建议维护一份架构决策记录。
- Spotify 工程团队公开地写过关于他们的团队何时编写 ADR 的文章。
- 开放的工具包括 Nat Pryce 的 `adr-tools`，以及由 adr.github.io 社区维护的 MADR 模板。

## 相关模式

- [征求意见流程](../征求意见流程/)：决策之前的讨论；ADR 是之后的简洁记录。
- [架构适应度函数](../架构适应度函数/)：把一项被记录下来的决策变成一个自动化的检查。
- [架构师也写代码](../架构师也写代码/)：动手构建的架构师往往会编写更加接地气的决策记录。
- [代码评审](../代码评审/)：提出和接受 ADR 的常用机制。
- [康威定律](../康威定律/)：许多重要的决策都是关于映射出团队结构的边界的，值得进行记录。
- [熔岩流](../熔岩流/)：一份决策日志有助于防止的、充满无法解释的遗留代码的反模式。
- [分析瘫痪](../分析瘫痪/)：团队无法对任何决策作出承诺时的失败模式；一份带有明确后果的简短 ADR 能帮助团队作出承诺并继续前进。

## 参考文献与延伸阅读

- Michael Nygard，“Documenting Architecture Decisions”，Cognitect 博客，2011 年。最初的描述。<https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions>
- Architectural Decision Records 社区网站，包括 MADR 模板。<https://adr.github.io/>
- Martin Fowler，“Architecture Decision Record”，martinfowler.com。<https://martinfowler.com/bliki/ArchitectureDecisionRecord.html>
- Microsoft，“Maintain an architecture decision record (ADR)”，Azure Well-Architected Framework。<https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record>
- Thoughtworks Technology Radar，“Lightweight Architecture Decision Records”。<https://www.thoughtworks.com/radar/techniques/lightweight-architecture-decision-records>
- Spotify Engineering，“When Should I Write an Architecture Decision Record”，2020 年。<https://engineering.atspotify.com/2020/04/when-should-i-write-an-architecture-decision-record>
- Andrew Harmel-Law，“Scaling the Practice of Architecture, Conversationally”，martinfowler.com，2021 年。在一个建议流程中使用 ADR。<https://martinfowler.com/articles/scaling-architecture-conversationally.html>
- Nat Pryce，adr-tools。<https://github.com/npryce/adr-tools>
- Michael Keeling，*Design It! From Programmer to Software Architect*，Pragmatic Bookshelf，2017 年。<https://pragprog.com/titles/mkdsa/design-it/>
- Wikipedia，“Architectural decision”。<https://en.wikipedia.org/wiki/Architectural_decision>
