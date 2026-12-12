---
title: 文档即代码
slug: 文档即代码
category: devops
kind: pattern
summary: 用你处理代码时所使用的同样的工具和工作流来编写、审查、测试、版本控制和发布文档，通常是代码仓库中由 CI 流水线构建的纯文本文件。
aliases:
  - 文档如代码
  - 文档即代码
  - Docs Like Code
  - Documentation as Code
tags:
  - documentation
  - continuous-integration
  - developer-experience
  - version-control
related:
  - 持续集成
  - 部署流水线
  - 架构决策记录
  - 代码评审
  - 基础设施即代码
  - 运行手册
  - 内部开源
  - 策略即代码
---
# 文档即代码

## 概要

文档即代码把文档当作代码库中的一等组成部分。文档以纯文本文件的形式存在，通常是 [Markdown](https://en.wikipedia.org/wiki/Markdown) 或一种类似的[轻量级标记语言](https://en.wikipedia.org/wiki/Lightweight_markup_language)，放在版本控制中，紧挨着它们所描述的代码。它们在同样的拉取请求中被修改，通过同样的审查，在持续集成中由自动化测试进行检查，并由一条流水线发布出去，通常是通过一个[静态网站生成器](https://en.wikipedia.org/wiki/Static_site_generator)。

## 别名

文档如代码（Docs Like Code，这是 Anne Gentle 关于这种方法的书的书名）、文档即代码（Documentation as Code）。

## 意图

通过把文档放在开发者已经在工作的地方，给予它与代码同样的安全网（审查、历史、自动化检查、可重复的构建），并让一次文档修改与一次代码修改一样廉价，来保持文档的准确和最新。

## 问题

一个团队构建了一个支付 API。它的参考文档放在一个维基中，它的架构说明放在一个共享网盘中，而它的值班程序放在一个单独的知识库中。一位开发者把 `amount` 字段重命名为 `amountMinor`，并把它的单位从美元改为了美分。代码修改在一个小时之内就经过了审查、测试并发布了。维基页面在三个星期之后才被更新，而在此之前，一位合作伙伴根据旧的文档进行了集成，并向一位顾客多收了一百倍的钱。

仔细看来，文档从来就不是这次修改的一部分。审查者在拉取请求中看不到它。当文档与代码不一致时，没有任何东西会失败。维基没有与发布版本相关联的历史，所以没有人能说出一个页面描述的是 API 的哪一个版本。编辑维基意味着一个不同的登录、一个不同的编辑器，而且无法预览一个代码示例会如何渲染。开发者合情合理地完成了会被检查的那一部分，而把其余的放到了一张清单上。

[软件文档](https://en.wikipedia.org/wiki/Software_documentation)在存在于让代码保持健康的反馈循环之外时就会腐烂。问题不在于开发者不在乎；而在于工作流让文档变成了可选的和不可见的。

## 背景与制约因素

- **文档和代码会漂移。** 每一次代码修改都有可能让某个页面变得错误，而文档离代码越远，就越不可能有人注意到。
- **开发者生活在他们的编辑器和代码仓库中。** 一个单独的工具会增加摩擦，而摩擦意味着文档会被跳过。
- **审查能捕获错误。** 同行评审是大多数团队所拥有的最好的质量关卡，但只针对出现在差异中的东西。
- **版本很重要。** 一个产品的第 2 版和第 3 版的用户需要不同的文档，而一个单一的实时维基很难处理这种情况。
- **写作者并不总是开发者。** 技术写作者、支持人员和产品经理也会作出贡献，而 Git 可能会成为他们的一个障碍。
- **有些文档需要丰富的版式或非技术性的编辑。** 营销页面和法律文本可能更适合其他工具。

## 解决方案

把软件交付的工具链应用到文档上：

- **版本控制中的纯文本。** 用 Markdown、reStructuredText 或 AsciiDoc 编写文档，存放在与代码相同的代码仓库中（或者存放在一个使用同样工作流的专门的文档代码仓库中）。
- **让文档与代码一起修改。** 一个改变了行为的拉取请求同时也会修改文档，而审查会同时涵盖两者。有些团队会把缺少文档作为一个阻止审查通过的因素，或者把它纳入[完成的定义](../完成的定义/)。
- **CI 中的自动化检查。** [持续集成](../持续集成/)会构建网站并运行测试：失效的链接、无效的前置元数据、拼写和风格检查、能够编译的代码示例，以及与 API 模式相匹配的生成的参考文档。
- **尽可能地生成。** API 参考来自 OpenAPI 文档、类型定义或文档注释，使事实的来源就是代码本身。
- **自动化的发布。** 一条[部署流水线](../部署流水线/)会构建静态网站，并在合并时发布它，同时为每一个拉取请求构建预览，并为每一次发布产生有版本的输出。
- **共享的所有权。** 开发者、写作者和审查者都通过同样的工作流作出贡献，并通过一个 CODEOWNERS 文件或类似的机制把审查路由给合适的人。

参与者有：

- **源文件**：纯文本形式的文档，元数据放在前置元数据中。
- **代码仓库和审查流程**：修改被提出、讨论和批准的地方。
- **文档测试**：在出现错误时让构建失败的代码检查器和检查。
- **网站生成器**：把源文件转化为 HTML、PDF 或其他输出。
- **发布流水线**：部署预览和正式发布。
- **贡献者和所有者**：编写和审查，由所有者对每一个领域负责。

## 结构

```mermaid
flowchart LR
    Dev[Developer or writer] --> PR[Pull request: code and docs]
    PR --> CI[CI: build, link check, style lint, sample tests]
    CI --> Preview[Preview site]
    Preview --> Review[Review by code and docs owners]
    Review --> Merge[Merge to main]
    Merge --> Build[Static site build]
    Build --> Publish[Published, versioned docs]
```

一位贡献者在一个拉取请求中同时修改代码和文档。CI 构建文档、运行检查，并部署一个预览，使审查者可以阅读渲染后的页面，而不仅仅是差异。审查者一起批准这两个部分。在合并时，流水线构建并发布网站；在发布时，它会发布一份有版本的副本。这个循环与团队已经在代码上使用的那个循环完全相同，而这正是关键所在。

## 示例

文档即代码在实践中的核心，是一组让文档像代码一样让构建失败的检查。这个 TypeScript 脚本在 Node.js 上的 CI 中运行。它遍历 `docs` 目录，验证前置元数据（每一个页面都需要一个所有者和一个审查日期），检查相对链接能否解析到真实的文件，并标出那些很长时间没有被审查过的页面。它以非零状态退出，使拉取请求无法在文档失效的情况下被合并。

```typescript
import { readFile, readdir, access } from "node:fs/promises";
import path from "node:path";

interface DocProblem {
  file: string;
  line?: number;
  message: string;
  severity: "error" | "warning";
}

interface FrontMatter {
  title?: string;
  owner?: string;
  lastReviewed?: string;
}

const STALE_AFTER_DAYS = 180;

async function* markdownFiles(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* markdownFiles(full);
    else if (entry.name.endsWith(".md")) yield full;
  }
}

function parseFrontMatter(text: string): FrontMatter | undefined {
  const match = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!match) return undefined;
  const fields: FrontMatter = {};
  for (const line of match[1].split("\n")) {
    const [key, ...rest] = line.split(":");
    const value = rest.join(":").trim();
    if (key === "title" || key === "owner" || key === "lastReviewed") fields[key] = value;
  }
  return fields;
}

async function exists(file: string): Promise<boolean> {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

export async function checkDocs(root: string, today = new Date()): Promise<DocProblem[]> {
  const problems: DocProblem[] = [];

  for await (const file of markdownFiles(root)) {
    const text = await readFile(file, "utf8");
    const fm = parseFrontMatter(text);

    if (!fm) {
      problems.push({ file, message: "Missing front matter.", severity: "error" });
    } else {
      if (!fm.title) problems.push({ file, message: "Missing title.", severity: "error" });
      if (!fm.owner) problems.push({ file, message: "Missing owner (team responsible for this page).", severity: "error" });
      const reviewed = fm.lastReviewed ? new Date(fm.lastReviewed) : undefined;
      if (!reviewed || Number.isNaN(reviewed.getTime())) {
        problems.push({ file, message: "lastReviewed must be an ISO date.", severity: "error" });
      } else {
        const ageDays = (today.getTime() - reviewed.getTime()) / 86_400_000;
        if (ageDays > STALE_AFTER_DAYS) {
          problems.push({ file, message: `Not reviewed for ${Math.floor(ageDays)} days.`, severity: "warning" });
        }
      }
    }

    const lines = text.split("\n");
    let inFence = false;
    for (const [index, line] of lines.entries()) {
      if (line.trimStart().startsWith("`".repeat(3))) inFence = !inFence;
      if (inFence) continue;
      for (const m of line.matchAll(/\]\((?!https?:|mailto:|#)([^)#\s]+)(#[^)]*)?\)/g)) {
        const target = path.resolve(path.dirname(file), m[1]);
        const candidates = [target, path.join(target, "index.md"), `${target}.md`];
        const found = (await Promise.all(candidates.map(exists))).some(Boolean);
        if (!found) problems.push({ file, line: index + 1, message: `Broken link: ${m[1]}`, severity: "error" });
      }
    }
  }
  return problems;
}

// Usage in CI, for example: npx tsx scripts/check-docs.ts
const problems = await checkDocs("docs");
for (const p of problems) {
  const where = p.line ? `${p.file}:${p.line}` : p.file;
  console.log(`${p.severity.toUpperCase()} ${where} ${p.message}`);
}
const errors = problems.filter((p) => p.severity === "error").length;
console.log(`${problems.length} problems, ${errors} errors`);
if (errors > 0) {
  throw new Error("Documentation checks failed.");
}
```

一个真实的设置会在同一个作业中添加更多的检查：一个诸如 Vale 之类的文字检查器来检查风格指南的规则，一个针对当前的库编译每一个 TypeScript 代码示例的步骤，以及一次对已发布的 API 参考与根据代码生成的 OpenAPI 文档之间的比较。每一项检查都会把一类无声的文档腐烂变成一次红色的构建，必须有人在合并之前修复它。

## 何时使用

- 面向开发者的文档：一个由工程师构建的产品的 API 参考、SDK 指南、README、教程和操作指南。
- 必须与系统相匹配的运维文档，例如每一个服务的一份[运行手册](../运行手册/)，紧挨着服务的代码存放。
- 诸如一份[架构决策记录](../架构决策记录/)之类的设计记录，它们能从历史和审查中受益。
- 拥有多个受支持版本的产品，在那里文档必须按照每一次发布进行发布。
- 开源项目和[内部开源](../内部开源/)项目，在那里贡献者已经在使用拉取请求了。

## 何时不使用

- 主要由不使用 Git、也无法合理地学会它的人维护的内容，例如一个销售团队的剧本；一个维基或 CMS（内容管理系统）会获得更多的贡献。
- 高度可视化或注重版式的文档，例如营销页面或印刷宣传册，在那里纯文本会与媒介相冲突。
- 快速的、非正式的团队笔记和会议纪要，在那里审查和 CI 增加了摩擦，却没有带来相应的好处。
- 不愿意为工具链投入资金的组织；一条检查不断失败、无人理会的文档流水线，比一个简单的维基更糟糕。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 文档在与代码相同的拉取请求中被修改，所以漂移得更少。 | Git、Markdown 和拉取请求对于非开发者贡献者来说是一个障碍。 |
| 审查、历史、追溯和回滚可以从版本控制中免费获得。 | 构建和维护网站生成器以及 CI 检查是实实在在的工程工作。 |
| 自动化检查会在读者之前捕获失效的链接、错误的示例和风格问题。 | 纯文本限制了版式、嵌入的媒体以及实时的协同编辑。 |
| 有版本的发布让文档与发布版本相匹配。 | 检查可能会变得充满噪声，而充满噪声的检查会被禁用。 |
| 当工作流是熟悉的时候，开发者会写更多的文档。 | 把文档放入代码仓库本身并不会让它们写得好或组织得好。 |

核心矛盾在于严谨性与可及性之间。你越是让文档表现得像代码，它们对开发者来说就越可靠，对其他所有人来说也就越令人生畏。团队会以不同的方式解决这个问题：在幕后打开拉取请求的基于网页的编辑器，由技术写作者负责结构和风格、由开发者负责准确性，或者进行拆分，让开发者文档遵循文档即代码，而其他内容留在一个 CMS 中。还要记住，这个模式修复的是工作流，而不是写作：诸如 Diátaxis 之类的结构框架以及一份清晰的风格指南仍然是必需的。

## 实现要点

- **文档即代码与基础设施即代码和策略即代码。** [基础设施即代码](../基础设施即代码/)和[策略即代码](../策略即代码/)让由机器执行的定义变得可以进行版本控制和测试。文档即代码把同样的工作流应用于为人类编写的文本；这些文件不会被执行，但它们周围的流水线会。
- **文档即代码与架构决策记录。** ADR 是一种特定类型的文档；文档即代码则是 ADR、运行手册和指南都可以共享的工作流。
- **把所有权放在文件中。** 一个 `owner` 字段或一个 CODEOWNERS 条目会路由审查，并让过时的页面有一个明确可以询问的人。
- **为每一个拉取请求生成预览。** 审查者在渲染后的页面上能发现的问题，远比在一个 Markdown 差异中多。
- **从少数几项检查开始。** 链接检查和构建成功既廉价又高价值。逐步地添加风格检查，先作为警告，使团队不会学会忽略红色的构建。
- **从源代码生成参考。** 手写的 API 参考会漂移；只要生成器在 CI 中运行，生成的参考就不会。
- **降低贡献的门槛。** 一个在托管平台的网页编辑器中打开文件的“编辑此页面”链接，能让任何人都可以轻松地进行小的修复。
- **测试代码示例。** 提取代码示例，然后编译或运行它们；读者正是从示例中复制代码的，所以示例中的错误伤害最大。

## 已知应用

- Google 的内部文档系统 g3doc 把 Markdown 文档放在源代码旁边；*Software Engineering at Google* 在它关于文档的章节中描述了这种方法。
- Kubernetes 的文档是一个公开的 GitHub 代码仓库中的 Markdown，用 Hugo 静态网站生成器构建，并通过拉取请求进行审查。
- GitLab 的产品文档位于 GitLab 的代码仓库中，并与功能一起被修改。
- Read the Docs 为许多开源项目从使用 Sphinx 或 MkDocs 的代码仓库中构建并托管有版本的文档。
- Write the Docs 社区推广这种方法，并维护着一份关于它的指南。

## 相关模式

- [持续集成](../持续集成/)：在每一次修改时运行文档检查。
- [部署流水线](../部署流水线/)：构建、预览并发布文档网站。
- [代码评审](../代码评审/)：在一个拉取请求中一起评审文档和代码。
- [架构决策记录](../架构决策记录/)：一种天然适合文档即代码工作流的文档类型。
- [运行手册](../运行手册/)：最能从紧挨着服务存放中受益的运维文档。
- [基础设施即代码](../基础设施即代码/)：同样的“把它放入版本控制并测试它”的思想应用于基础设施。
- [策略即代码](../策略即代码/)：同样的思想应用于规则和合规检查。
- [内部开源](../内部开源/)：跨团队的开放贡献，而文档即代码让这对于文档来说变得很容易。

## 参考文献与延伸阅读

- Anne Gentle，*Docs Like Code*，Just Write Click，2017 年。<https://www.docslikecode.com/>
- Write the Docs，“Docs as Code”。<https://www.writethedocs.org/guide/docs-as-code/>
- Jared Bhatti、Zachary Sarah Corleissen、Jen Lambourne、David Nunez 和 Heidi Waterhouse，*Docs for Developers: An Engineer's Field Guide to Technical Writing*，Apress，2021 年。<https://link.springer.com/book/10.1007/978-1-4842-7217-6>
- Titus Winters、Tom Manshreck 和 Hyrum Wright，*Software Engineering at Google: Lessons Learned from Programming Over Time*，O'Reilly，2020 年，第 10 章，“Documentation”。<https://abseil.io/resources/swe-book/html/ch10.html>
- Andrew Etter，*Modern Technical Writing: An Introduction to Software Documentation*，自出版，2016 年。
- Daniele Procida，“Diátaxis: a systematic approach to technical documentation authoring”。<https://diataxis.fr/>
- Google，“Google developer documentation style guide”。<https://developers.google.com/style>
- Michael Nygard，“Documenting Architecture Decisions”，Cognitect 博客，2011 年。<https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions>
- Vale，一个用于检查文档风格的文字检查器。<https://vale.sh/>
