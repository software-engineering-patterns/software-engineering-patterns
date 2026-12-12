---
title: 完成的定义
slug: 完成的定义
category: organizational
kind: pattern
summary: 就一份显式的、共享的质量标准清单达成一致，每一项工作都必须满足它，才能被任何人称为完成。
aliases:
  - DoD
  - 完成标准
  - Done Criteria
tags:
  - agile
  - scrum
  - quality
  - process
related:
  - 用户故事
  - 部署流水线
  - 持续集成
  - 代码评审
  - 行为驱动开发
  - 时间盒
  - 在制品限制
  - 冒烟测试
---
# 完成的定义

## 概要

完成的定义（DoD）是一份简短的、显式的质量标准清单，团队在每一个工作项被算作完成之前都会对它应用这份清单：例如，代码经过了评审、测试通过、文档已经更新、已部署到预发布环境。它由在这个产品上工作的每一个人共享，并且不会因故事而异。它的目的是让“完成”对每一个人都意味着同一件事情，使已完成的工作真正可以发布，并且后面不会拖着任何隐藏的工作。

## 别名

DoD、完成标准（done criteria）。在 [Scrum](https://en.wikipedia.org/wiki/Scrum_(project_management)) 中，完成的定义在形式上是附属于增量的承诺。

## 意图

让已完成工作的质量标准变得显式、共享且一致，使进展报告是诚实的，增量是可以发布的，而未完成的工作不会作为[技术债务](https://en.wikipedia.org/wiki/Technical_debt)悄无声息地积累起来。

## 问题

在一个迭代结束时，一个构建支付仪表盘的团队报告有八个故事已经完成。产品负责人试图发布其中的三个，却发现一个没有针对其错误路径的测试，一个从来没有被部署到一位开发者的笔记本电脑之外，还有一个修改了公共 API，却没有更新合作伙伴集成方所依赖的参考文档。开发者们很惊讶：对他们来说，“完成”意味着“代码在我的分支上可以工作，而且拉取请求已经合并了”。

没有人撒谎。每一个人都有一个私人的、合理的完成的定义。开发者想的是代码，测试人员想的是测试覆盖，产品负责人想的是客户能够使用的东西。这些定义之间的差距是真实的工作（测试、文档、部署、安全评审），没有人计划过它，在发布日之前也没有人看得到它。它作为“未完成的工作”一个冲刺接一个冲刺地积累起来，而一次发布就变成了一个规模未知的稳定化项目。

## 背景与制约因素

- **“完成”是模糊的。** 不同的角色自然而然地会想到不同的终点。
- **隐藏的工作会扭曲计划。** 如果速度把仍然需要测试和部署的条目也算进去，那么预测就是虚构的。
- **质量压力在一个时间盒结束时达到顶峰。** 没有一个显式的标准，测试和文档就是最先被砍掉的东西。
- **清单可能会变成官僚主义。** 一份没有人阅读的三十项清单，比一份每个人都遵守的五项清单更糟糕。
- **能力会随着时间成长。** 一个还不能自动部署的团队，今天无法把“已部署到生产环境”包括进来，但应当以此为目标。
- **多个团队，一个产品。** 当好几个团队为同一次发布作出贡献时，他们的定义必须是相互兼容的，否则集成就会失败。

## 解决方案

作为一个团队，写下每一个增量都必须满足的标准，让这份清单变得可见，并毫无例外地把它应用于每一个条目。不满足完成的定义的工作就没有完成：它不会被演示，不会被计数，也不会被发布。根据 2020 年版的 Scrum 指南，一个不满足完成的定义的条目不能被发布，也不能在冲刺评审会上展示，而是会回到产品待办事项列表中，留待将来考虑。

参与者有：

- **完成的定义**：一份简短的、具体的、最好是可以检查的标准清单，适用于所有的工作项。典型的条目涵盖代码评审、自动化测试、静态分析、文档、安全检查以及部署到某个给定的环境。
- **团队**：拥有并维护这个定义，并以它来要求自己。当一个组织有一个标准的完成的定义时，Scrum 指南把它视为团队必须遵守的最低要求。
- **验收标准**：针对每一个条目的条件，描述一个具体的[用户故事](../用户故事/)必须做*什么*。完成的定义描述的是适用于每一个条目的*质量标准*。当一个条目同时满足两者时，它才算完成。
- **自动化**：[部署流水线](../部署流水线/)和[持续集成](../持续集成/)的检查，它们尽可能多地以机械的方式强制执行这些标准。
- **回顾会议**：一个固定的时刻，团队在这里随着能力的成长而强化这个定义。

### 它与它的邻居有何不同

验收标准和[行为驱动开发](../行为驱动开发/)的场景是针对每一个故事的；完成的定义则是普遍适用的。一条部署流水线的质量关卡，是对完成的定义中某些部分的自动化*强制执行*，但这个定义还涵盖了没有任何流水线会检查的东西，例如产品负责人的评审或一份更新了的运行手册。[代码评审](../代码评审/)通常是清单上的一项。有些团队还会维护一个“就绪的定义”，描述一个条目何时足够清晰、可以开始；它管控的是进入工作，而完成的定义管控的是退出。

## 结构

```mermaid
flowchart LR
    S[Story with acceptance criteria] --> W[Work]
    W --> A{Acceptance criteria met?}
    A -- no --> W
    A -- yes --> D{Definition of Done met?}
    D -- no --> W
    D -- yes --> I[Part of the releasable increment]
    DoD[Shared Definition of Done] -. applies to every item .-> D
    CI[Pipeline checks] -. automate part of .-> D
```

每一个故事都带有它自己的验收标准，但都要通过同一个完成的定义的关卡。自动化的流水线检查满足了大多数标准；少数标准仍然需要人的判断。只有通过了两道关卡的条目才会加入增量。反馈的箭头指回工作，而永远不会向前指向“带有例外的完成”。

## 示例

让一个完成的定义保持诚实的一种实际的方式，是把它编码为数据，并尽可能多地在流水线中对它进行评估。这段 TypeScript 把支付团队的定义表达为一份带有名称的标准清单，其中一些是自动化的，另一些则需要一次被记录下来的人工签核。

```typescript
interface ChangeEvidence {
  itemId: string;
  approvals: { reviewer: string; author: boolean }[];
  testResults: { passed: number; failed: number; skipped: number };
  lineCoveragePercent: number;
  changedFiles: string[];
  openApiChanged: boolean;
  docsUpdated: boolean;
  staticAnalysisErrors: number;
  highSeverityVulnerabilities: number;
  stagingDeploy?: { version: string; smokeTestsPassed: boolean };
  signOffs: Partial<Record<"product-owner" | "security", string>>; // role -> who signed
}

type Check = { kind: "automated"; test: (e: ChangeEvidence) => boolean } | { kind: "sign-off"; role: keyof ChangeEvidence["signOffs"] };

interface Criterion {
  id: string;
  description: string;
  check: Check;
  appliesTo?: (e: ChangeEvidence) => boolean; // default: every item
}

export const paymentsDefinitionOfDone: readonly Criterion[] = [
  {
    id: "peer-reviewed",
    description: "Reviewed and approved by at least one engineer other than the author",
    check: { kind: "automated", test: (e) => e.approvals.some((a) => !a.author) },
  },
  {
    id: "tests-green",
    description: "All automated tests pass, none skipped without a linked ticket",
    check: { kind: "automated", test: (e) => e.testResults.failed === 0 && e.testResults.skipped === 0 },
  },
  {
    id: "coverage",
    description: "Line coverage of changed modules is at least 80%",
    check: { kind: "automated", test: (e) => e.lineCoveragePercent >= 80 },
  },
  {
    id: "static-analysis",
    description: "No static analysis errors and no high-severity dependency vulnerabilities",
    check: { kind: "automated", test: (e) => e.staticAnalysisErrors === 0 && e.highSeverityVulnerabilities === 0 },
  },
  {
    id: "api-docs",
    description: "Public API reference updated when the OpenAPI contract changes",
    check: { kind: "automated", test: (e) => e.docsUpdated },
    appliesTo: (e) => e.openApiChanged,
  },
  {
    id: "on-staging",
    description: "Deployed to staging and smoke tests pass",
    check: { kind: "automated", test: (e) => e.stagingDeploy?.smokeTestsPassed === true },
  },
  {
    id: "security-review",
    description: "Security sign-off for changes touching card data handling",
    check: { kind: "sign-off", role: "security" },
    appliesTo: (e) => e.changedFiles.some((f) => f.startsWith("src/card-vault/")),
  },
  {
    id: "po-accepted",
    description: "Product owner has accepted the item against its acceptance criteria",
    check: { kind: "sign-off", role: "product-owner" },
  },
];

export interface DoneReport {
  itemId: string;
  done: boolean;
  unmet: { id: string; description: string }[];
}

export function evaluateDone(e: ChangeEvidence, dod: readonly Criterion[]): DoneReport {
  const unmet = dod
    .filter((c) => c.appliesTo?.(e) ?? true)
    .filter((c) => (c.check.kind === "automated" ? !c.check.test(e) : !e.signOffs[c.check.role]))
    .map(({ id, description }) => ({ id, description }));
  return { itemId: e.itemId, done: unmet.length === 0, unmet };
}
```

在一个条目可以被移动到看板上的“完成”之前，流水线会调用 `evaluateDone`，并把结果发布到拉取请求上。

```typescript
const evidence: ChangeEvidence = {
  itemId: "PAY-482",
  approvals: [{ reviewer: "mira", author: false }],
  testResults: { passed: 412, failed: 0, skipped: 0 },
  lineCoveragePercent: 86.4,
  changedFiles: ["src/refunds/partial-refund.ts", "openapi/payments.yaml"],
  openApiChanged: true,
  docsUpdated: false,
  staticAnalysisErrors: 0,
  highSeverityVulnerabilities: 0,
  stagingDeploy: { version: "2026.12.11-3", smokeTestsPassed: true },
  signOffs: { "product-owner": "dana" },
};

const report = evaluateDone(evidence, paymentsDefinitionOfDone);
if (!report.done) {
  console.log(`${report.itemId} is not done:`);
  for (const u of report.unmet) console.log(`  - ${u.id}: ${u.description}`);
  process.exitCode = 1;
}
// PAY-482 is not done:
//   - api-docs: Public API reference updated when the OpenAPI contract changes
```

部分退款功能可以工作，已经被产品负责人接受，并且在预发布环境中运行。它仍然没有完成，因为集成方会看到一个没有文档的变更。这恰恰是支付团队之前被打了个措手不及的那种差距。安全标准不适用，因为没有任何卡片保险库的文件发生变化。把这个定义保存在版本控制中，还给了团队一份关于其质量标准如何成长的历史记录。

## 何时使用

- 任何以增量方式交付软件的团队，在那里“完成了”需要意味着“可以发布”，而不再有任何隐藏的工作。
- 好几种角色（开发者、测试人员、设计师、运维人员）为每一个条目作出贡献，并且可能各自假定了一个不同的终点。
- 好几个团队为同一个产品作出贡献，而他们的增量必须干净地集成在一起；他们需要一个共享的或相互兼容的定义。
- 速度或吞吐量的数字被用于预测，并且必须只计入真正完成了的工作。
- 发布已经变成了稳定化阶段，这是未完成的工作正在堆积起来的一个迹象。

## 何时不使用

- 作为针对每一个条目的验收标准的替代品。完成的定义并没有说明一个特定的功能应当做什么。
- 用于用完即弃的工作，例如一个[探针](../探针/)，它的产出是知识而不是一个可以发布的增量；给它设定它自己的轻量级退出标准。
- 作为一份从团队之外强加的、从不重新审视的冗长合规清单。一个没有人拥有的定义只会被打勾，而不会被遵守。
- 当它捆绑了团队还无法达到的愿望时（在没有生产环境访问权限的情况下要求“已部署到生产环境”）。那时每一个条目都会失败，而这个定义就会被忽略。从可以实现的东西开始，然后有意识地提高标准。
- 作为只在一次发布结束时才添加的一道关卡。它的价值来自于在每一个条目完成时对它进行应用。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在各个角色之间对“完成”有共享的、显式的含义 | 需要付出努力来达成一致并保持其更新 |
| 进展报告和预测反映的是可以发布的工作 | 条目需要更长的时间才能完成，至少一开始是这样，因为隐藏的工作现在变得可见了 |
| 防止未完成的工作堆积成发布前的突击 | 如果标准是模糊的或者没有被强制执行，它就可能变成一种打勾的仪式 |
| 即使在时间盒的压力之下，质量也保持不变 | 一个一刀切的定义对于微不足道的修改来说可能过于沉重 |
| 鼓励把可重复的检查自动化 | 全组织范围的定义可能与一个团队的情境相冲突 |

核心矛盾在于严谨与务实之间。一个强有力的定义让每一个增量都值得信赖，但每一条标准在每一个条目上都要花费时间，而一份过于雄心勃勃的清单会瓦解成一堆例外。一个薄弱的定义很容易满足，却让隐藏的工作留在原处。出路在于把这个定义当作一份活的协议：从团队能够在每一个条目上诚实地满足的标准开始，把它们自动化，使它们的成本很低，然后随着能力的成长，在回顾会议中一次添加一条更强的标准。以这种方式应用时，一个[时间盒](../时间盒/)的节奏会灵活调整范围，而永远不会调整标准。

## 实现要点

- **让它保持简短且可以检验。** 五到十条具体的标准胜过一页纸的愿望。“写了测试”是模糊的；“所有测试都通过，没有任何测试被跳过”则是可以检查的。
- **把能自动化的都自动化。** 让流水线强制执行测试、分析、覆盖率阈值和部署；把人工签核留给真正需要判断的情况。
- **让它变得可见。** 把它放在看板上、代码仓库中以及拉取请求模板中。
- **谨慎地使用有条件的标准。** 像“当处理卡片的代码发生变化时进行安全评审”这样的规则是有用的，但太多的条件会让这个定义变得难以推理。
- **永远不要标记为部分完成。** 一个没有通过这个定义的条目要么回到工作中，要么回到待办事项列表中；不要带着一个脚注把它计算在内。
- **在回顾会议中重新审视。** 提高标准，例如从“已部署到预发布环境”提高到“已部署到生产环境，放在一个开关之后”，是一个团队正在走向成熟的标志。
- **在团队之间保持一致。** 当多个团队共享一个产品时，就一个共同的定义达成一致，并让各个团队在其之上添加更严格的本地标准。
- **与流动限制相结合。** 在有一个[在制品限制](../在制品限制/)的情况下，只有满足这个定义的条目才会释放一个位置，这防止了“差不多完成”的工作藏在限制之外。

## 相关模式

- [用户故事](../用户故事/)：携带着与完成的定义并列的、针对具体条目的验收标准。
- [部署流水线](../部署流水线/)：自动化并强制执行这个定义中的大部分内容。
- [持续集成](../持续集成/)：让“已集成并已测试”成为一条在每一次提交时都会被检查的标准。
- [代码评审](../代码评审/)：清单上一个几乎普遍存在的条目。
- [行为驱动开发](../行为驱动开发/)：把验收标准表达为可执行的场景。
- [冒烟测试](../冒烟测试/)：一个环境中“已部署并且可以工作”的一条常见标准。
- [时间盒](../时间盒/)：固定时间并灵活调整范围，而完成的定义保持质量不变。
- [在制品限制](../在制品限制/)：使用这个定义来决定一个条目何时离开系统。

## 参考文献与延伸阅读

- Ken Schwaber 和 Jeff Sutherland，*The Scrum Guide*，2020 年。把完成的定义定义为增量的承诺。<https://scrumguides.org/scrum-guide.html>
- Mike Cohn，*Succeeding with Agile: Software Development Using Scrum*，Addison-Wesley，2009 年。
- Ken Schwaber，*Agile Project Management with Scrum*，Microsoft Press，2004 年。
- Jez Humble 和 David Farley，*Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*，Addison-Wesley，2010 年。
- Nicole Forsgren、Jez Humble 和 Gene Kim，*Accelerate: The Science of Lean Software and DevOps*，IT Revolution，2018 年。
- Agile Alliance，“Definition of Done”，Agile Glossary。<https://agilealliance.org/glossary/definition-of-done/>
- Martin Fowler，“TechnicalDebt”，martinfowler.com。<https://martinfowler.com/bliki/TechnicalDebt.html>
- Wikipedia，“Scrum (project management)”。<https://en.wikipedia.org/wiki/Scrum_(project_management)>
