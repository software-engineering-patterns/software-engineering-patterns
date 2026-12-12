---
title: 探针
slug: 探针
category: organizational
kind: pattern
summary: 花一段短而固定的时间编写用完即弃的代码，来回答一个具体的问题，使一项有风险的或无法估算的工作变成你可以计划的东西。
aliases:
  - 探针方案
  - 技术探针
  - 研究探针
  - Spike Solution
  - Technical Spike
  - Research Spike
tags:
  - agile
  - extreme-programming
  - risk-reduction
  - estimation
related:
  - 曳光弹
  - 行走骨架
  - 时间盒
  - 最小可行产品
  - 架构决策记录
  - 分析瘫痪
  - 用户故事
---
# 探针

## 概要

探针是一个小的、有意可丢弃的实验：花几个小时或几天编写代码，只为回答一个团队无法通过思考或阅读来回答的问题。它有一个精确的问题、一个固定的时间盒，以及一份书面的结果。代码会被扔掉；你保留下来的是知识，通常还有一个更好的估算。

## 别名

探针方案（spike solution，最初的[极限编程](https://en.wikipedia.org/wiki/Extreme_programming)术语）、技术探针（technical spike）、研究探针（research spike）。团队还会区分*功能探针*（探索用户会如何与一个功能交互）和*技术探针*（探索一项技术或一个设计）。

## 意图

快速而廉价地减少关于一种技术或功能方法的不确定性，使团队可以进行估算、选择一个设计，或者决定不继续下去，而无需把生产代码押在一个未经验证的想法上。

## 问题

你的团队被要求让顾客把一个最多 200,000 行商品数据的 CSV 文件上传到库存系统中。在计划期间，这个故事得到的估算从两天到三个星期不等。分歧不在于工作量；而在于一些没有人掌握的事实。你已经依赖的那个流式解析器能处理带有嵌入换行符的引号字段吗？针对目录服务验证每一行，会不会突破 30 秒的请求限制？数据库的批量插入跟得上吗，还是你需要一个后台作业？

你可以辩论一个小时，阅读一天的文档，或者开始构建这个功能，并在进行到一半时发现答案，而那时你已经对一个设计作出了承诺。前两种方式很少能解决任何问题。第三种更糟糕：等到你发现解析器在嵌入的换行符上卡住时，你已经有了一个构建了一半的控制器、一次迁移，以及一个假定了简单路径的冲突承诺。

## 背景与制约因素

- **有些问题只有代码才能回答。** 性能、库在你的数据上的行为以及 API 的怪癖都是经验性的。在有人进行一次实验之前，意见是不会趋于一致的。
- **估算需要知识。** 在无知之中作出的估算，只是一个打扮成数字的猜测。建立在它之上的计划会继承这个错误。
- **研究会扩张，直到填满所有可用的时间。** 没有限制的话，调查会滑向阅读一切，以及“为了保险起见”而构建这个功能。
- **实验性代码在设计上就是低质量的。** 它跳过了测试、错误处理和结构。如果它泄漏到生产环境中，它就会成为一项负担。
- **学到的东西必须被分享。** 如果团队的其他成员从来没有听到结果，一位开发者一个下午的发现就没有多少价值。
- **并不是每一个未知数都值得进行一次探针。** 探针会消耗本可以用于交付价值的产能。

## 解决方案

极限编程，正如 Kent Beck 所描述、Don Wells 所记录的那样，把探针当作一个为了探索一个潜在的解决方案而编写的非常简单的程序，它只处理正在研究的问题，而忽略所有其他的关切。这个名字让人联想到把一根道钉（spike）打穿整个问题：狭窄、深入而快速，忽略一切与这个问题无关的东西。

一次好的探针有四个部分：

- **一个问题。** 一个精确的、可以回答的、附带一个决定的问题，例如“使用当前的目录服务，我们能否在 30 秒之内验证 200,000 行，是还是否？”像“调查一下 CSV 导入”这样模糊的目标只会产生模糊的结果。
- **一个时间盒。** 一个在开始之前就商定好的固定预算，通常是一两天。当它用完时，你就停下来，报告你所知道的东西。参见[时间盒](../时间盒/)。
- **用完即弃的代码。** 回答这个问题所需的最少代码，编写在主代码库之外，或者放在一个永远不会被合并的分支上。硬编码、跳过测试、复制粘贴都可以。
- **一份被记录下来的结果。** 答案、证据、新的估算以及任何后续的决定，写在团队能够找到的地方。一个重要的设计选择常常值得写一份[架构决策记录](../架构决策记录/)。

参与者有：

- **团队或产品负责人**，他们判断这个问题值得付出这个代价，并商定时间盒。
- **执行探针的人**，通常是一个人或一对搭档，他们进行实验。
- **待办事项列表上的探针条目**，它让这项工作变得可见，并让它的成本变得显式。
- **后续的故事**，根据结果，它现在可以被估算、被重写、被拆分，或者被放弃。

### 它与它的邻居有何不同

一颗[曳光弹](../曳光弹/)和一个[行走骨架](../行走骨架/)同样是早期的、薄的代码片段，但你会保留它们，并让它们成长为产品。一个探针会被扔掉，而这恰恰让它可以快速而粗糙。一个[最小可行产品](../最小可行产品/)是在真实的客户身上检验一个业务假设；一个探针是用代码检验一个技术或设计方面的假设，通常不涉及任何客户。一个[概念验证](https://en.wikipedia.org/wiki/Proof_of_concept)在精神上很接近，但这个术语常常意味着一个更大的、面向利益相关方的、可以演示的产物，而一个探针的存在是为了团队自己的决策。

## 结构

```mermaid
flowchart TD
    Q[Unknown blocks an estimate or design] --> F[Frame one answerable question]
    F --> T[Agree a timebox]
    T --> E[Write throwaway experiment]
    E --> R{Answered before the box ends?}
    R -- yes --> W[Record result and new estimate]
    R -- no --> P[Report partial findings]
    P --> D{Worth another box?}
    D -- yes --> F
    D -- no --> W
    W --> S[Rewrite, split, or drop the real story]
    E -. code is discarded .-> X[Delete branch]
```

这个流程从一个阻碍了计划的具体未知数开始。团队把它缩小为一个问题和一个预算，然后由某个人编写能够回答它的最小的实验。如果时间盒先到期了，执行探针的人仍然要进行报告，而团队会有意识地决定是否值得再开一个时间盒。无论哪种情况，产出都是一个被记录下来的决定和一个更好的故事，而实验性的代码会被删除。

## 示例

CSV 导入的探针提出的问题是：“使用我们当前的技术栈，我们能否在 30 秒之内解析并验证 200,000 行，如果不能，时间都花在了哪里？”下面是一位开发者可能会在一个草稿目录中编写的那种用完即弃的 TypeScript。它有意地走了一些生产代码绝不能走的捷径：没有重试，除了计数之外没有错误处理，配置写在常量中。

```typescript
// spikes/csv-import/measure.ts : throwaway, do not merge
import { createReadStream } from "node:fs";
import { parse } from "csv-parse";
import { performance } from "node:perf_hooks";

const FILE = process.argv[2] ?? "./fixtures/products-200k.csv";
const CATALOG_URL = "http://localhost:8081/v1/skus/validate";
const BATCH_SIZE = 500;
const BUDGET_MS = 30_000;

interface Row { sku: string; quantity: string; warehouse: string }

interface Timings { parseMs: number; validateMs: number; rows: number; invalid: number; batches: number }

async function validateBatch(rows: Row[]): Promise<number> {
  const response = await fetch(CATALOG_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ skus: rows.map((r) => r.sku) }),
  });
  const body = (await response.json()) as { unknownSkus: string[] };
  return body.unknownSkus.length;
}

async function main(): Promise<Timings> {
  const timings: Timings = { parseMs: 0, validateMs: 0, rows: 0, invalid: 0, batches: 0 };
  const parser = createReadStream(FILE).pipe(parse({ columns: true, relax_quotes: true }));

  let batch: Row[] = [];
  let mark = performance.now();
  for await (const record of parser as AsyncIterable<Row>) {
    batch.push(record);
    timings.rows++;
    if (batch.length === BATCH_SIZE) {
      timings.parseMs += performance.now() - mark;
      const started = performance.now();
      timings.invalid += await validateBatch(batch);
      timings.validateMs += performance.now() - started;
      timings.batches++;
      batch = [];
      mark = performance.now();
    }
  }
  if (batch.length > 0) {
    timings.invalid += await validateBatch(batch);
    timings.batches++;
  }
  return timings;
}

const t = await main();
const total = t.parseMs + t.validateMs;
console.table({
  rows: t.rows,
  batches: t.batches,
  invalidRows: t.invalid,
  parseSeconds: (t.parseMs / 1000).toFixed(1),
  validateSeconds: (t.validateMs / 1000).toFixed(1),
  withinBudget: total <= BUDGET_MS,
});
```

针对一个真实的测试数据文件（包括带有引号内换行符的行）运行这段代码，会用数字回答这个问题。假设解析花了 4 秒，而验证花了 41 秒，主要是对目录服务的 400 次顺序调用。那么，这个探针真正的交付物就是那份与故事放在一起的书面结果：

```typescript
// docs/spikes/2026-11-csv-import.ts : the recorded outcome, typed so tooling can index it
export const csvImportSpike = {
  question: "Can we parse and validate 200k rows inside the 30 s request limit?",
  timeboxDays: 1.5,
  spentDays: 1,
  answer: "No, not synchronously.",
  evidence: {
    parseSeconds: 4,
    validateSeconds: 41,
    bottleneck: "sequential catalog validation, about 100 ms per batch of 500",
    parserHandlesEmbeddedNewlines: true,
  },
  decision: "Accept the upload, return 202, validate and insert in a background job; report progress.",
  followUpStories: [
    { title: "Upload CSV and enqueue import job", estimatePoints: 3 },
    { title: "Background import worker with batch validation", estimatePoints: 5 },
    { title: "Import progress and error report page", estimatePoints: 3 },
  ],
  codeDisposition: "spike branch deleted; fixture file kept for the worker's tests",
} as const;
```

一个三个星期的猜测，只用了一天的努力就变成了三个可以估算的故事和一个设计决策。生产环境中的工作进程将会从零开始编写，带有测试，它会参考探针的结论，但不会建立在探针的代码之上。

## 何时使用

- 由于一个具体的技术未知数，团队无法估算一个故事，而估算也因此相差悬殊。
- 你必须在两个库、两种协议或两种设计之间作出选择，而决定性的因素是经验性的（速度、在你的数据上的正确性、集成的难易程度）。
- 一个第三方 API 的文档很单薄或相互矛盾，而你需要看看它实际上是如何运作的。
- 一个功能方面的问题，例如一种提议的交互究竟是否可用，可以用一个粗糙的可点击模型来回答。
- 一个有风险的假设位于一大块计划中的工作之下，而你希望在作出承诺之前检验它。

## 何时不使用

- 这个问题可以通过阅读半个小时的文档或者询问一个知道答案的人来回答。那就那样做。
- 你已经知道答案了，而这个“探针”实际上是功能的第一部分。把它称为一个故事，并正确地编写它。
- 未知数是关于客户想要什么或者愿意为什么付费的。那需要用户研究或一次[最小可行产品](../最小可行产品/)实验，而不是代码。
- 你需要一个可以在其上进行构建的基础。改为构建一颗[曳光弹](../曳光弹/)，使这项工作被保留下来。
- 团队正在用探针来无限期地推迟困难的决定。那就是贴上了待办事项标签的[分析瘫痪](../分析瘫痪/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 把猜测变成了基于证据的估算 | 消耗了产能，却没有交付用户可见的价值 |
| 在作出承诺之前暴露出致命的风险 | 用完即弃的代码很容易让人想要保留，并泄漏到生产环境中 |
| 可以走捷径的自由让实验变得很快 | 一个狭窄的实验可能会给出一个具有误导性的乐观答案 |
| 时间盒限制了不确定性的成本 | 团队可能会过度使用探针来逃避作出承诺 |
| 被记录下来的结果在团队中传播知识 | 如果在真正的工作开始之前环境发生了变化，结果就会过时 |

核心矛盾在于速度与可信度之间。一个探针之所以快，是因为它忽略了除了问题本身之外的一切，但同样的捷径也可能让它的答案出错：针对一个空闲的本地服务进行的基准测试，或者一个只包含干净数据行的测试数据，看起来会比现实更好。要让探针保持诚实，就要事先决定什么样的证据会改变你的想法，使用真实的数据进行测试，并把条件与结果一起说明。然后通过删除代码来守护矛盾的另一面，使它的捷径永远不会成为生产环境中的行为。

## 实现要点

- **把问题写成一个决定。** “我们应当为 PDF 生成使用库 A 还是库 B？”比“研究一下 PDF 库”更好，因为它告诉了你什么时候算完成。
- **让探针变得可见。** 把它们作为单独的条目放到看板上，使它们的成本在计划中显现出来。许多团队会给一个探针一个固定的时间盒而不是故事点，因为工作量是有上限的，而不是估算出来的。
- **让时间盒保持简短。** 一两天是典型的。如果一个探针需要两个星期，那么问题就太宽泛了；拆分它。
- **有意地删除代码。** 把探针放在一个草稿目录中，或者放在一个名字类似 `spike/` 的分支上，并在写好结果之后删除它。保留有用的测试数据。
- **在有风险的探针上进行结对。** 两个人对结果的解读会比一个人更加审慎。
- **即使时间盒到期了也要报告。** “我们没能在一天之内让 SDK 完成认证”是一个合理而有价值的结果。

## 相关模式

- [时间盒](../时间盒/)：每一个探针都有时间盒；正是这个盒子防止了研究的扩张。
- [曳光弹](../曳光弹/)：被保留下来的对应物；一旦探针表明这种方法是可行的，就构建它。
- [行走骨架](../行走骨架/)：常常在一轮探针之后出现的最小端到端生产系统。
- [最小可行产品](../最小可行产品/)：检验的是市场和客户方面的假设，而不是技术方面的假设。
- [架构决策记录](../架构决策记录/)：一个持久的地方，用于记录一次设计探针决定了什么以及为什么。
- [用户故事](../用户故事/)：一个探针使之可以被估算的工作项。
- [分析瘫痪](../分析瘫痪/)：探针所要对抗的反模式，而如果被过度使用，探针也可能会变成它。

## 参考文献与延伸阅读

- Kent Beck，*Extreme Programming Explained: Embrace Change*，Addison-Wesley，1999 年。把探针方案作为 XP 计划的一部分引入。
- Kent Beck 和 Cynthia Andres，*Extreme Programming Explained: Embrace Change*，第 2 版，Addison-Wesley，2004 年。
- Kent Beck 和 Martin Fowler，*Planning Extreme Programming*，Addison-Wesley，2000 年。讨论了把探针作为估算不熟悉的故事的一种方式。
- Mike Cohn，*Agile Estimating and Planning*，Prentice Hall，2005 年。
- Don Wells，“Create a Spike Solution”，extremeprogramming.org。<http://www.extremeprogramming.org/rules/spike.html>
- Agile Alliance，“Spike”，Agile Glossary。<https://agilealliance.org/glossary/spike/>
- Wikipedia，“Spike (software development)”。<https://en.wikipedia.org/wiki/Spike_(software_development)>
