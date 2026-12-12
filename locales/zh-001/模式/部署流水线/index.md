---
title: 部署流水线
slug: 部署流水线
category: devops
kind: pattern
summary: 一条从提交到生产环境的、自动化的、分阶段的路径，它只构建一次产物，并让它接受代价逐步升高的检查，在第一次失败时就拒绝它。
aliases:
  - 构建流水线
  - CI/CD 流水线
  - 发布流水线
  - Build Pipeline
  - CI/CD Pipeline
  - Release Pipeline
tags:
  - devops
  - automation
  - release-engineering
  - testing
related:
  - 持续集成
  - 持续交付
  - 持续部署
  - 一次构建-多次部署
  - 测试金字塔
  - 冒烟测试
  - 基础设施即代码
  - gitops
---
# 部署流水线

## 概要

部署流水线是你把软件从版本控制送到生产环境的流程的自动化体现。每一次提交都会触发一次构建，产生一个不可变的产物，然后它会经过一系列阶段（快速的单元测试，然后是验收测试，然后是性能和安全检查，然后是部署到各个环境），其中每一个阶段都比上一个阶段代价更高、更接近生产环境。一个在任何阶段失败的候选都会被拒绝；一个通过了所有阶段的候选则被证明是可发布的。

## 别名

构建流水线（Build Pipeline）、CI/CD 流水线（CI/CD Pipeline）、发布流水线（Release Pipeline）。Humble 和 Farley 使用“部署流水线”；许多工具把任何一系列构建作业都称为“流水线”，包括那些远未到达生产环境就停止的作业。另请参见 [CI/CD](https://en.wikipedia.org/wiki/CI/CD)。

## 意图

给每一个变化关于它是否适合发布的快速、可信的反馈，让通往生产环境的路径变得可见和可重复，并确保到达生产环境的恰恰就是那个经过测试的产物。

## 问题

考虑一个库存服务，它有一个良好的单元测试套件，以及一个在每一次推送时运行它的 CI 服务器。除此之外，情况就变得模糊了。验收测试每晚针对一个共享环境运行，而当它们失败时，没有人知道是当天 30 个提交中的哪一个导致的。性能套件在“大型发布之前”运行。每一个环境都从发布分支得到它自己的构建，其中编译进了特定于环境的设置，所以生产环境中的二进制文件实际上从来没有在任何地方被测试过。部署到预发布环境是某个人笔记本电脑上的一个脚本；部署到生产环境则是由运维团队拥有的另一个脚本。

问团队一个简单的问题：“提交 `a41c9e2` 可以进入生产环境吗？”没有一个下午的考古工作，没有人能回答这个问题。针对它运行了哪些测试？哪一个环境有它？那是同一个二进制文件吗？流程是存在的，但只是作为口口相传的知识和零散的作业而存在，所以它无法给出一个清晰的结论。

## 背景与制约因素

- **快速的反馈与全面的反馈朝着相反的方向拉扯。** 开发者需要在几分钟之内得到答案；真正的信心则需要耗时长得多的测试。
- **被测试的东西必须就是被交付的东西。** 为每一个环境重新构建可能会改变依赖、编译器标志或配置，这会让之前的测试结果失效。
- **环境的成本各不相同。** 类似生产环境的环境既昂贵又稀缺；你无法让每一个提交并行地经过所有这些环境。
- **可见性很重要。** 开发者、测试人员、运维人员和管理者都需要看到每一个变化在哪里，以及它为什么停了下来。
- **手工的步骤仍然有它的位置。** 探索性测试、用户验收和某些审批需要人的参与。
- **流水线也是软件。** 它们需要版本控制、审查和维护，否则它们会像任何其他代码一样腐烂。

## 解决方案

把通往生产环境的路径建模为一系列显式的自动化阶段，由每一次提交触发，作用于在开始时构建的那一个产物。

1. **提交阶段。** 编译、运行快速的单元测试和静态分析，并构建可部署的产物。这就是[持续集成](../持续集成/)构建。它应当在几分钟之内完成，因为开发者在等待它。
2. **产物仓库。** 用一个唯一的版本和一个内容摘要存储产物。每一个后面的阶段都获取这个产物；没有任何东西会被重新构建（[一次构建-多次部署](../一次构建-多次部署/)）。
3. **自动化验收阶段。** 使用生产部署机制，把产物部署到一个类似生产环境的测试环境中，并运行端到端测试和[验收测试](https://en.wikipedia.org/wiki/Acceptance_testing)。
4. **根据需要添加更多的自动化阶段**：容量和性能、安全扫描、兼容性。这些阶段可以彼此并行地运行。
5. **在能增加价值的地方设置手工阶段**：对一个已经通过了自动化检查的候选进行探索性测试或用户验收，由测试人员在他们准备好的时候拉取。
6. **发布阶段。** 把经过证明的产物部署到生产环境中，随后进行一次[冒烟测试](../冒烟测试/)。在[持续交付](../持续交付/)中，这是一个按钮；在[持续部署](../持续部署/)中，它是自动的。

有两条规则把这个结构维系在一起。第一，在任何阶段的失败都会让那个候选停下来，转而尝试一个更新的提交。第二，每一个阶段只接受通过了所有之前阶段的候选，所以随着候选向右移动，信任会不断积累。

参与者有：

- **版本控制**：触发器和事实的来源，包括流水线定义本身。
- **阶段**：验证的单元，从最廉价、最快速排到代价最高、最接近生产环境。
- **产物仓库**：存储不可变的、有版本的产物。
- **环境**：用[基础设施即代码](../基础设施即代码/)定义，使它们可以被可靠地创建和比较。
- **流水线记录**：哪一个候选通过了哪一个阶段的证据，对每个人都可见。

## 结构

```mermaid
flowchart LR
    VCS[Commit] --> Commit[Commit stage: compile, unit tests, build artifact]
    Commit --> Repo[(Artifact repository)]
    Repo --> Accept[Acceptance stage]
    Accept --> Perf[Performance stage]
    Accept --> Sec[Security stage]
    Perf --> UAT[Manual exploratory testing]
    Sec --> UAT
    UAT --> Prod[Production deploy and smoke test]
    Commit -.->|fail| Reject[Candidate rejected]
    Accept -.->|fail| Reject
    Perf -.->|fail| Reject
    Sec -.->|fail| Reject
```

从左向右阅读，每一个阶段都代价更高，告诉你的也更多。提交阶段廉价地淘汰了大部分糟糕的变化，这就是为什么它为其他一切把关，也是为什么[测试金字塔](../测试金字塔/)把大部分测试放在那里。后面的阶段运行得不那么频繁，有时只针对最新的候选运行，跳过中间的那些。彼此不依赖的阶段会并行地运行，所以流水线常常是一个[有向无环图](https://en.wikipedia.org/wiki/Directed_acyclic_graph)，而不是一条直线。每一个阶段都从仓库中读取同一个产物。

## 示例

大多数团队用一个 CI 工具的配置格式来表达他们的流水线。这些思想在普通的 TypeScript 中更容易看清楚，而且有些团队确实会用可编程的流水线工具以这种方式编写他们的流水线。这个模型用依赖关系定义阶段，在提交阶段只构建一次产物，把它的摘要传递给每一个后面的阶段，并行地运行独立的阶段，并为每一个候选记录证据。

```typescript
// pipeline/pipeline.ts
export interface Artifact {
  version: string;
  digest: string; // content hash; identifies exactly what was tested
}

export interface StageContext {
  commitSha: string;
  artifact?: Artifact;
}

export interface Stage {
  name: string;
  needs: string[];
  run(ctx: StageContext): Promise<Partial<StageContext> | void>;
}

export interface StageRecord {
  stage: string;
  status: "passed" | "failed" | "skipped";
  durationMs: number;
  error?: string;
}

export async function runPipeline(stages: Stage[], commitSha: string): Promise<StageRecord[]> {
  const ctx: StageContext = { commitSha };
  const records = new Map<string, StageRecord>();
  const pending = new Set(stages.map((s) => s.name));

  while (pending.size > 0) {
    const ready = stages.filter(
      (s) => pending.has(s.name) && s.needs.every((n) => records.get(n)?.status === "passed"),
    );
    const blocked = stages.filter(
      (s) => pending.has(s.name) && s.needs.some((n) => records.has(n) && records.get(n)!.status !== "passed"),
    );

    for (const stage of blocked) {
      records.set(stage.name, { stage: stage.name, status: "skipped", durationMs: 0 });
      pending.delete(stage.name);
    }
    if (ready.length === 0) {
      if (blocked.length === 0) throw new Error("Pipeline has a cycle or an unknown dependency");
      continue;
    }

    // Independent stages run in parallel.
    await Promise.all(
      ready.map(async (stage) => {
        pending.delete(stage.name);
        const started = performance.now();
        try {
          const output = await stage.run({ ...ctx });
          if (output) Object.assign(ctx, output);
          records.set(stage.name, { stage: stage.name, status: "passed", durationMs: performance.now() - started });
        } catch (error) {
          records.set(stage.name, {
            stage: stage.name,
            status: "failed",
            durationMs: performance.now() - started,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }),
    );
  }
  return stages.map((s) => records.get(s.name)!);
}
```

下面是库存服务的流水线。提交阶段是唯一构建任何东西的阶段。其他每一个阶段都使用 `ctx.artifact`，而部署都经过同一个 `deploy` 函数，所以生产环境的部署方式和预发布环境完全一样。

```typescript
// pipeline/inventory-pipeline.ts
import { runPipeline, type Stage, type StageContext } from "./pipeline.js";
import { sh, buildImage, deploy, recordEvidence } from "./tasks.js";

function requireArtifact(ctx: StageContext) {
  if (!ctx.artifact) throw new Error("No artifact: the commit stage must run first");
  return ctx.artifact;
}

const stages: Stage[] = [
  {
    name: "commit",
    needs: [],
    async run(ctx) {
      await sh("npm ci && npx tsc --noEmit && npx vitest run --project unit");
      const artifact = await buildImage("inventory-api", ctx.commitSha); // the only build
      return { artifact };
    },
  },
  {
    name: "acceptance",
    needs: ["commit"],
    async run(ctx) {
      const artifact = requireArtifact(ctx);
      await deploy("acceptance", artifact);
      await sh("npx vitest run --project acceptance", { BASE_URL: "https://inventory.acceptance.internal" });
    },
  },
  {
    name: "performance",
    needs: ["acceptance"],
    async run(ctx) {
      await deploy("perf", requireArtifact(ctx));
      await sh("npx tsx perf/reserve-stock-load.ts --p99-budget-ms=250");
    },
  },
  {
    name: "security-scan",
    needs: ["commit"],
    async run(ctx) {
      await sh(`trivy image --exit-code 1 --severity HIGH,CRITICAL ${requireArtifact(ctx).digest}`);
    },
  },
  {
    name: "staging",
    needs: ["performance", "security-scan"],
    async run(ctx) {
      await deploy("staging", requireArtifact(ctx));
      await sh("npx vitest run --project smoke", { BASE_URL: "https://inventory.staging.internal" });
    },
  },
];

const commitSha = process.env.GIT_SHA!;
const records = await runPipeline(stages, commitSha);
await recordEvidence(commitSha, records); // what a release tool reads before deploying to production
console.table(records);
process.exitCode = records.every((r) => r.status === "passed") ? 0 : 1;
```

注意，安全扫描只需要提交阶段，所以它与验收和性能阶段并行运行。证据记录直接回答了问题一节中的那个问题：对于任何一个提交，你都可以看到运行了哪些阶段、哪些通过了，以及它们测试的是哪一个产物摘要。

## 何时使用

- 你想要[持续交付](../持续交付/)或[持续部署](../持续部署/)；流水线就是实现两者中任何一个的方式。
- 你的发布流程涉及好几种测试和好几个环境，而你需要一眼就知道每一个变化处于什么状态。
- 生产事故曾被追溯到“生产环境中的构建并不是我们测试过的那个构建”。
- 多个团队或角色（开发、测试、运维、安全）需要一个共享的、可见的“准备好发布”的定义。
- 合规要求在每一次发布之前提供测试过什么和批准过什么的证据。

## 何时不使用

- 发布到一个包注册表的库，在那里“流水线”就是一次构建、一次测试运行和一个发布步骤。一个带有发布作业的简单 CI 工作流就足够了；不要虚构并不存在的环境。
- 还没有用户的非常早期的原型，在那里一次提交构建就是你所需要的全部反馈。
- 作为快速反馈的替代品。在不让提交阶段保持简短的情况下添加阶段，会把流水线变成一个缓慢的队列，并把开发者推回到批量处理变化的做法上。
- 当同一个产物因为编译进了特定于环境的值而无法被推进时。先通过把配置移出构建来修复这个问题（[外部化配置](../外部化配置/)）；否则，流水线所证明的东西会比它看起来的要少。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 来自提交阶段的快速反馈，来自后面阶段的全面反馈 | 构建和维护流水线是持续的工程工作 |
| 到达生产环境的恰恰就是经过测试的东西 | 需要类似生产环境的环境，这要花钱 |
| 每一个变化的状态和历史都是可见的 | 缓慢的或不稳定的后面阶段会造成队列并侵蚀信任 |
| 部署在进入生产环境之前在每一个环境中都经过了排练 | 采用特定于工具的格式的流水线定义可能会把你锁定在一个厂商上 |
| 为每一次发布产生一条证据的审计轨迹 | 漫长的流水线会诱使团队“就这一次”跳过某些阶段 |

核心矛盾在于反馈的速度与信心的深度之间。把一切都放在一个阶段中，开发者每次提交都要等一个小时；在流水线中放得太少，绿色就没有什么意义。分阶段的设计通过把检查从廉价到昂贵进行排序，并让早期的、快速的阶段拒绝大部分糟糕的变化，解决了这个矛盾。持续的工作是让每一个阶段保持诚实（没有不稳定的测试，没有被跳过的检查），并且足够快速，使整个东西始终是通往生产环境的最容易的道路。

## 实现要点

- **把流水线定义保存在版本控制中**，放在它所构建的代码旁边，并像审查任何其他代码那样审查对它的修改。
- **快速失败，但报告一切。** 立即停止推进一个失败的候选，同时仍然发布日志和测试报告，使原因很容易找到。
- **后面的阶段选取最新的候选。** 如果验收测试需要 30 分钟，而在此期间到达了五个提交，接下来就测试最新的那一个，而不是把五个都排进队列。
- **在每一个地方都用同样的机制进行部署。** 如果生产环境使用一个不同的脚本，流水线就从来没有测试过你的部署。
- **把流水线的速度当作一个产品指标。** 跟踪从提交到生产环境的前置时间，以及每一个阶段的持续时间。
- **让它变得可见。** 一个关于哪一个提交处于哪一个阶段的共享视图，可以避免“它部署了吗？”之类的对话。
- **变体。** 在 [GitOps](../gitops/) 中，发布阶段把新的产物版本写入一个配置仓库，而集群中的一个代理会应用它。流水线的思想没有改变；只有最后一步的机制有所不同。

## 已知应用

- Humble 和 Farley 在 *Continuous Delivery*（2010 年）中详细描述了部署流水线，这建立在他们早先与 Chris Read 合写的论文“The Deployment Production Line”（2006 年）的基础之上，而那篇论文源自 ThoughtWorks 的项目。
- 由 ThoughtWorks 创建的 GoCD 是围绕带有显式阶段和产物推进的部署流水线设计的。
- Jenkins Pipeline、GitLab CI/CD 流水线、GitHub Actions 工作流和 Azure Pipelines 都以代码的形式表达阶段和依赖关系。
- 由 Netflix 创建的 Spinnaker 对多阶段的交付流水线进行建模，并带有诸如金丝雀和红/黑（蓝绿）之类的部署策略。

## 相关模式

- [持续集成](../持续集成/)：流水线的提交阶段。
- [持续交付](../持续交付/)：流水线所实现的规范；流水线是它的核心机制。
- [持续部署](../持续部署/)：发布阶段自动运行的一条流水线。
- [一次构建-多次部署](../一次构建-多次部署/)：每一个阶段都使用同一个产物的规则。
- [测试金字塔](../测试金字塔/)：指导哪些测试放在哪一个阶段。
- [冒烟测试](../冒烟测试/)：在每一个部署阶段之后进行的快速检查。
- [基础设施即代码](../基础设施即代码/)：让流水线的环境保持可重现。
- [GitOps](../gitops/)：由一个配置仓库驱动的、发布阶段的一种变体。

## 参考文献与延伸阅读

- Jez Humble 和 David Farley，*Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*，Addison-Wesley，2010 年，第 5 章，“Anatomy of the Deployment Pipeline”。<https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Martin Fowler，“DeploymentPipeline”，martinfowler.com，2013 年。<https://martinfowler.com/bliki/DeploymentPipeline.html>
- Jez Humble，“Patterns”，continuousdelivery.com。<https://continuousdelivery.com/implementing/patterns/>
- Dave Farley，*Continuous Delivery Pipelines: How to Build Better Software Faster*，自行出版，2021 年。
- DORA，“Capabilities: Deployment automation”。<https://dora.dev/capabilities/deployment-automation/>
- Jenkins 文档，“Pipeline”。<https://www.jenkins.io/doc/book/pipeline/>
- GitLab 文档，“CI/CD pipelines”。<https://docs.gitlab.com/ci/pipelines/>
- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 8 章，“Release Engineering”。<https://sre.google/sre-book/release-engineering/>
- Jez Humble、Chris Read 和 Dan North，“The Deployment Production Line”，载于 Proceedings of the Agile 2006 Conference，IEEE，2006 年。
- Wikipedia，“Continuous delivery”（“Deployment pipeline”词条重定向到这里）。<https://en.wikipedia.org/wiki/Continuous_delivery>
