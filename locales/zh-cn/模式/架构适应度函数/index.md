---
title: 架构适应度函数
slug: 架构适应度函数
category: organizational
kind: pattern
summary: 一种自动化的、客观的检查，它告诉你系统是否仍然具有某一项你所关心的架构特性。
aliases:
  - 适应度函数
  - 架构适应度函数
  - 架构测试
  - Fitness Function
  - Architectural Fitness Function
  - Architecture Test
tags:
  - architecture
  - evolutionary-architecture
  - automation
  - continuous-delivery
related:
  - 架构决策记录
  - 部署流水线
  - 持续集成
  - 混沌工程
  - 消费者驱动契约
  - 测试金字塔
  - 模块化单体
  - 大泥球
---
# 架构适应度函数

## 概要

架构适应度函数是一种自动化的检查，它度量一个系统在多大程度上满足一个架构目标：一条依赖规则、一个延迟预算、一个耦合上限、一项安全属性。它会反复地运行，通常是在构建流水线中，并在系统发生漂移时大声地失败。这个想法来自 Neal Ford、Rebecca Parsons 和 Patrick Kua 的 *Building Evolutionary Architectures*，它从进化计算中借用了[适应度函数](https://en.wikipedia.org/wiki/Fitness_function)这个术语。

## 别名

适应度函数（Fitness Function）、架构适应度函数（Architectural Fitness Function）、架构测试（Architecture Test）。“适应度函数驱动开发”（fitness function-driven development）描述的是本着测试驱动开发的精神，首先编写它们。

## 意图

把那些通常存在于图中和人们脑海中的架构意图，变成可执行的、客观的检查，使架构可以快速地演进，而不会悄无声息地侵蚀那些重要的特性。

## 问题

一个团队为一家保险公司构建了一个[模块化单体](../模块化单体/)。在第一天，他们的架构是清晰的：`policies`、`claims` 和 `billing` 模块只通过每一个模块的公共 API 进行通信，领域代码从不导入基础设施，而报价端点在第 95 百分位上于 300 毫秒之内作出响应。这一切都记录在一组决策记录中。

十八个月和四十位开发者之后，这些都不再成立了。一位处于截止日期压力之下的开发者“就这一次”直接从 `billing` 中导入了一个 `claims` 仓储。另一位开发者把一个数据库查询放进了一个领域实体中。一次库的升级让报价计算增加了 150 毫秒，而没有人注意到，因为功能测试仍然通过了。每一次违规都很小，在它的拉取请求中看起来也很合理。代码评审漏掉了它们，因为评审者检查的是改变了什么，而不是这次修改对整体造成了什么影响。

架构的侵蚀就像架构通常被侵蚀的那样：一次一条看似合理的捷径，而没有任何东西会说“这越过了我们商定的一条界线”。等到有人去看的时候，系统已经在通往[大泥球](../大泥球/)的路上走了很远，而恢复边界本身就成了一个项目。

## 背景与制约因素

- **没有反馈，架构就会衰退。** 单元测试和功能测试验证的是行为；它们对结构、性能或其他[非功能性需求](https://en.wikipedia.org/wiki/Non-functional_requirement)一言不发。
- **人类不擅长全局性的检查。** 评审者看到的是差异，而不是依赖图或性能趋势。
- **变化是持续不断的。** 你希望团队能够自由地修改系统，这意味着护栏必须是自动的。
- **并不是一切都是可以度量的。** 有些质量，例如“易于理解”，很难进行客观的检查。
- **检查是有成本的。** 缓慢的或不稳定的检查会被禁用；过于严格的检查会阻止正当的变化。
- **各种特性会相互竞争。** 为一项特性（比如说性能）进行优化，可能会降低另一项特性（比如说模块化），所以你需要同时看到好几项特性。

## 解决方案

识别出对这个系统最重要的架构特性，并为其中的每一项编写一个自动化的函数，度量它并返回通过、失败或一个分数。持续地运行这些函数：如果它们很快，就在每一次提交时运行；如果它们很慢，就每晚或每次发布时运行；如果它们需要真实的流量，就在生产环境中运行。

Ford、Parsons 和 Kua 沿着好几个维度对适应度函数进行了分类。其中最有用的是：

- **原子的或整体的。** 一个原子的函数孤立地检查一项特性（包之间没有循环）。一个整体的函数则一起检查好几项相互作用的特性（在运行一次安全扫描的同时，负载之下的延迟）。
- **触发的或持续的。** 触发的函数在一个事件上运行，例如一次提交或一次部署。持续的函数则持续地进行监控，就像生产环境中的警报那样。
- **静态的或动态的。** 一个静态的函数有一个固定的阈值（包小于 250 KB）。一个动态的函数则会随着情境而变化（取决于负载的延迟上限）。
- **自动的或手动的。** 自动化是目标，但一个有明确负责人和清单的手动检查也同样算数。

参与者有：

- **架构特性**：你想要保护的质量，例如模块化、性能或安全。
- **适应度函数**：度量它并声明阈值的代码。
- **执行环境**：运行它的流水线阶段、计划作业或生产监控。
- **决策记录**：阈值的理由，使人们知道这个函数为什么存在，以及何时修改它是安全的。

关键的一步是最后这一项：一个适应度函数就是一项架构决策的可执行形式。一份[架构决策记录](../架构决策记录/)解释了为什么计费模块绝不能直接访问理赔模块；一个适应度函数则确保它不会这样做。

## 结构

```mermaid
flowchart LR
    ADR[Decision records] -->|define goals and thresholds| FF[Fitness functions]
    Code[Commit] --> P[Deployment pipeline]
    P --> U[Unit and functional tests]
    P --> FFS[Atomic fitness functions: dependencies, size, cycles]
    P --> FFL[Holistic fitness functions: load and security tests]
    FF --> FFS
    FF --> FFL
    Prod[Production] --> FFC[Continual fitness functions: SLO monitors]
    FFS & FFL & FFC -->|fail or trend| Team[Team decides: fix or revise decision]
```

决策提供目标。快速的原子函数与单元测试一起在每一次提交时运行；较慢的整体函数在[部署流水线](../部署流水线/)中较晚的阶段运行；持续的函数则监视着生产环境。每一次失败都会交给团队，由团队要么修复代码，要么有意地修订决策及其阈值。

## 示例

这些针对保险单体的适应度函数使用 Node 内置的测试运行器来运行。第一个通过扫描导入来强制执行模块边界以及领域与基础设施之间的规则。第二个使用一次负载测试所写出的结果文件来维持一个性能预算。两者都快到足以在每一次提交时运行。

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const SRC = "src";
const MODULES = ["policies", "claims", "billing"] as const;
type ModuleName = (typeof MODULES)[number];

interface ImportEdge {
  file: string;
  target: string;
}

async function* sourceFiles(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* sourceFiles(full);
    else if (/\.tsx?$/.test(entry.name) && !entry.name.endsWith(".test.ts")) yield full;
  }
}

async function importsIn(dir: string): Promise<ImportEdge[]> {
  const edges: ImportEdge[] = [];
  const importPattern = /^\s*import\s[^;]*?from\s+["']([^"']+)["']/gm;
  for await (const file of sourceFiles(dir)) {
    const text = await readFile(file, "utf8");
    for (const match of text.matchAll(importPattern)) {
      const spec = match[1]!;
      const target = spec.startsWith(".") ? path.normalize(path.join(path.dirname(file), spec)) : spec;
      edges.push({ file, target });
    }
  }
  return edges;
}

function moduleOf(p: string): ModuleName | undefined {
  const [root, name] = path.normalize(p).split(path.sep);
  return root === SRC ? MODULES.find((m) => m === name) : undefined;
}

test("modules depend on each other only through their public api", async () => {
  const violations = (await importsIn(SRC)).filter(({ file, target }) => {
    const from = moduleOf(file);
    const to = moduleOf(target);
    if (!from || !to || from === to) return false;
    return path.normalize(target) !== path.join(SRC, to, "api");
  });
  assert.deepEqual(
    violations.map((v) => `${v.file} -> ${v.target}`),
    [],
    "Cross-module imports must go through src/<module>/api (see ADR 4)",
  );
});

test("domain code never imports infrastructure", async () => {
  const violations: string[] = [];
  for (const m of MODULES) {
    for (const { file, target } of await importsIn(path.join(SRC, m, "domain"))) {
      if (target.includes(`${path.sep}infrastructure`) || ["pg", "node:http"].includes(target)) {
        violations.push(`${file} -> ${target}`);
      }
    }
  }
  assert.deepEqual(violations, [], "Domain must stay free of infrastructure (see ADR 2)");
});

interface LoadTestSummary {
  endpoint: string;
  requests: number;
  p95Ms: number;
  errorRate: number;
}

test("quote endpoint stays within its latency budget", async () => {
  const summary = JSON.parse(await readFile("reports/load-test-quote.json", "utf8")) as LoadTestSummary;
  assert.ok(summary.requests >= 5_000, "Too few requests for a meaningful percentile");
  assert.ok(summary.p95Ms <= 300, `p95 was ${summary.p95Ms} ms; budget is 300 ms (see ADR 9)`);
  assert.ok(summary.errorRate < 0.001, `error rate ${summary.errorRate} exceeds 0.1%`);
});
```

请注意，每一条失败消息都引用了规则背后的决策记录。当一个函数失败时，开发者会了解到违反了什么，以及在哪里可以读到原因，而这正是在修复代码与提议修改决策之间作出选择所需要的信息。在一个真实的项目中，你很可能会用一个专门的工具来取代这个手写的导入扫描器，例如针对 TypeScript 的 dependency-cruiser 或针对 Java 的 ArchUnit，它们能够理解路径别名、重新导出以及仅类型的导入。

## 何时使用

- 系统预计将在多年里不断演进，并有许多贡献者，而你希望它的关键质量在这种演进中得以保留。
- 你有一些不断以小的方式被打破的架构规则（分层、模块边界、无循环）。
- 特定的质量属性有明确的目标：延迟预算、包大小、可用性[服务等级目标](https://en.wikipedia.org/wiki/Service-level_objective)、依赖的新鲜度、许可证合规。
- 你正在迁移架构，例如采用一种绞杀者方法，并希望客观地跟踪朝向目标的进展。
- 你已经有了一条可以运行新的自动化检查的[部署流水线](../部署流水线/)。

## 何时不使用

- 这项特性无法被有意义地度量，而你能够自动化的任何代理指标都会产生误导（例如，把代码行数当作可维护性的度量）。
- 系统是一个短期的原型或[探针](../探针/)，其架构预计会被扔掉。
- 团队还没有就架构目标达成一致。把一条有争议的规则编码为一次失败的构建，会把一场设计讨论变成一场围绕流水线的争斗。先通过一份 ADR 或 RFC 作出决定，然后再自动化。
- 检查会慢到或不稳定到在阻塞交付的同时并不能增加信心。把它移到一次计划运行中，或者重新设计它。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 架构侵蚀在造成它的那次提交中就被捕获了 | 编写好的适应度函数需要付出努力和专业知识 |
| 规则是客观而可见的，而不是部落知识 | 选择不当的指标会招致投机取巧，或者编码了错误的目标 |
| 团队可以在护栏之内自由地修改代码 | 严格的阈值可能会阻止正当的、有意的变化 |
| 趋势显示了各项特性是如何随着时间演变的 | 缓慢的整体检查会延长反馈循环 |
| 让各项特性之间的权衡变得显式 | 维护负担：检查必须随着架构一起演进 |

核心矛盾在于保护与敏捷之间。适应度函数的存在是为了让你可以快速地演进系统，然而每一个适应度函数都是对演进的一项约束。出路在于把阈值当作决策而不是法律：每一个适应度函数都应当可以追溯到一个被记录下来的理由，而修改一个阈值应当是容易的、可见的和有意的，并经过与修改任何其他决策相同的评审。

## 实现要点

- **从那些带来痛苦的特性开始。** 挑选两三项实际上已经被侵蚀了的、或者业务所依赖的特性。在第一天就有十几个适应度函数，只会产生噪声。
- **使用现有的工具。** 依赖规则：dependency-cruiser、ArchUnit，或者你的构建工具所支持的模块边界。性能：能够导出摘要的负载测试工具。安全：依赖和容器扫描器。[消费者驱动契约](../消费者驱动契约/)是针对服务兼容性的适应度函数。
- **根据速度放置每一项检查。** 快速的结构检查与[测试金字塔](../测试金字塔/)中的单元测试一起在每一次提交时运行。负载测试和安全测试在流水线中较晚的阶段运行。生产监控和[混沌工程](../混沌工程/)实验充当持续的、整体的适应度函数。
- **采用棘轮式推进，而不是一次性大改。** 对于一个遗留代码库，把今天的违规记录为一条基线，只在出现新的违规时失败。随着时间的推移缩小这条基线。
- **解释失败。** 一条失败消息应当说出规则、违规的代码，以及理由在哪里。
- **像评审生产代码一样评审适应度函数。** 它们是架构的一部分。对阈值的修改，应当受到与它们所守护的代码的修改同等的审视。

## 已知应用

- Ford、Parsons、Kua 以及后来的 Pramod Sadalage 在 *Building Evolutionary Architectures* 中记录了许多来自 Thoughtworks 客户工作的适应度函数。
- ArchUnit 在 Java 代码库中被广泛地用于把架构规则编写为单元测试。
- dependency-cruiser 为 JavaScript 和 TypeScript 项目验证依赖规则并对其进行可视化。
- Thoughtworks 发布了关于适应度函数驱动开发的指南，以测试先行的方式应用这个想法。
- Netflix 的 Chaos Monkey 及其后继者在生产环境中持续地测试韧性，它们常常被引用为整体的、持续的适应度函数。

## 相关模式

- [架构决策记录](../架构决策记录/)：记录一条规则为什么存在；适应度函数执行它。
- [部署流水线](../部署流水线/)：大多数触发式适应度函数运行的地方。
- [持续集成](../持续集成/)：给快速的适应度函数提供了逐次提交的节奏。
- [混沌工程](../混沌工程/)：一个针对韧性的整体的、持续的适应度函数。
- [消费者驱动契约](../消费者驱动契约/)：针对服务之间兼容性的适应度函数。
- [测试金字塔](../测试金字塔/)：帮助决定每一个适应度函数在测试套件中的位置。
- [模块化单体](../模块化单体/)：依赖于被强制执行的模块边界，这是一个典型的适应度函数目标。
- [大泥球](../大泥球/)：适应度函数旨在防止的那种最终状态。

## 参考文献与延伸阅读

- Neal Ford、Rebecca Parsons 和 Patrick Kua，*Building Evolutionary Architectures: Support Constant Change*，O'Reilly，2017 年。为软件架构引入了这个术语。
- Neal Ford、Rebecca Parsons、Patrick Kua 和 Pramod Sadalage，*Building Evolutionary Architectures: Automated Software Governance*，第 2 版，O'Reilly，2022 年。配套网站：<https://evolutionaryarchitecture.com/>
- Mark Richards 和 Neal Ford，*Fundamentals of Software Architecture*，O'Reilly，2020 年。涵盖了架构特性及其治理。
- Paula Paul 和 Rosemary Wang，“Fitness function-driven development”，Thoughtworks，2019 年。<https://www.thoughtworks.com/insights/articles/fitness-function-driven-development>
- ArchUnit 文档。<https://www.archunit.org/>
- dependency-cruiser。<https://github.com/sverweij/dependency-cruiser>
- Martin Fowler，“Is High Quality Software Worth the Cost?”，martinfowler.com，2019 年。关于内部质量为什么会被侵蚀以及它为什么重要。<https://martinfowler.com/articles/is-quality-worth-cost.html>
- Wikipedia，“Fitness function”。<https://en.wikipedia.org/wiki/Fitness_function>
