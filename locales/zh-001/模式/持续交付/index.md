---
title: 持续交付
slug: 持续交付
category: devops
kind: pattern
summary: 让软件始终处于可发布的状态，使把任何一个好的构建投入生产环境都成为一个低风险的、按一下按钮就能完成的业务决定。
aliases:
  - CD
tags:
  - devops
  - release-engineering
  - automation
  - deployment
related:
  - 持续集成
  - 部署流水线
  - 持续部署
  - 一次构建-多次部署
  - 功能开关
  - 蓝绿部署
  - 扩展与收缩
  - 基础设施即代码
---
# 持续交付

## 概要

持续交付（CD）是这样一种规范：以能够随时发布到生产环境的方式构建软件。每一个通过一条自动化[部署流水线](../部署流水线/)的变化都会产生一个已知可以部署的发布候选，而发布它是一个例行的、按一下按钮就能完成的步骤。是否以及何时发布变成了一个业务决定，而不是一个技术项目。

## 别名

CD。这个缩写是有歧义的，因为[持续部署](../持续部署/)也使用它。在本目录中，CD 指的是持续交付。

## 意图

让发布变得平淡无奇。消除在“代码已经完成”与“用户已经拿到它”之间那些手工的、容易出错的、繁文缛节的工作，使你可以频繁地发布小的批次，在出问题时快速地恢复，并在一项大型投入完成之前很久就从生产环境中获得真实的反馈。

## 问题

考虑一家通过一个 Web 应用销售订阅的公司。开发者实践着[持续集成](../持续集成/)，所以主线一天之中会构建许多次，并且它的单元测试都能通过。然而，发布却是另一个世界。每六个星期，一位发布经理会切出一个分支，冻结代码，并把一个构建交给一个 QA 团队，他们要花两个星期进行手工的回归测试。运维团队会收到一份有 40 个步骤的操作手册、一份要手工运行的 SQL 脚本列表，以及一个与预发布环境有着没有人完全记得的差异的生产配置文件。

发布之夜从晚上 10 点开始。第 23 步失败了，因为一个配置键被重命名了。一位开发者被呼叫起来，在服务器上给文件打了补丁，而发布在凌晨 3 点才勉强完成。两天之后，一个五个星期之前所做的修改中的缺陷在计费中暴露了出来。找到它意味着要筛查六个星期的提交，而修复必须等待下一列发布火车，或者经过一个压力很大的紧急热修复流程。

业务要付两次代价：功能已经完成，却在好几个星期里没有被使用；而每一次发布都很冒险，恰恰是因为它又大又少见。这种痛苦会促使发布变得更少，从而让每一次发布变得更大、更冒险。

## 背景与制约因素

- **风险随着批次的大小而增长。** 一次包含 400 个变化的发布比一次包含四个变化的发布有多得多的失败方式，也难诊断得多。
- **手工的步骤是不可靠的。** 人们会跳过步骤、敲错命令，并依赖于没有文档记载的知识，尤其是在凌晨 3 点。
- **业务想要控制时机。** 市场推广、监管截止日期和对客户的承诺并不总是与代码何时就绪相吻合。
- **环境会逐渐偏离。** 一个配置得与生产环境不同的预发布环境，无法证明多少关于生产环境的事情。
- **信心需要证据。** “在我的机器上可以工作”不能成为发布的理由；自动化的、可重复的检查才可以。
- **并不是所有的东西都同时完成。** 未完成功能的代码必须与可发布的代码共存。
- **有些变化很难撤销**，例如数据库模式的变化和数据迁移。

## 解决方案

把对主线的每一次提交都看作一个潜在的发布，并构建一个能自动证明或证伪这种潜力的系统。Humble 和 Farley 的书描述了这些原则，在实践中可以归结为以下这些承诺：

- **让通往生产环境的路径自动化。** 构建、测试、资源配置、配置、数据库迁移和部署全部都是脚本化的、可重复的（[软件部署](https://en.wikipedia.org/wiki/Software_deployment)是代码，而不是一份文档）。
- **只构建一次二进制文件**，并在每一个环境中推进同一个产物（[一次构建-多次部署](../一次构建-多次部署/)）。
- **使用一条部署流水线**，它运行代价逐步升高的检查，使一个候选要么赢得信任，要么带着一个清晰的理由被拒绝。
- **让各个环境保持相似**，通过用[基础设施即代码](../基础设施即代码/)来定义它们。
- **以同样的方式部署到每一个环境**，使生产部署在发生之前已经被排练了几十次。
- **把部署与发布分离开来。** 未完成的或有风险的功能在一个[功能开关](../功能开关/)之后以隐藏的方式交付，并被单独地打开。
- **让数据库的变化保持向后兼容**，使用[扩展与收缩](../扩展与收缩/)，使应用的旧版本和新版本可以针对同一个模式运行，而回滚仍然是可能的。
- **当流水线失败时停止生产线。** 一条红色的流水线意味着软件是不可发布的，而那是团队的首要任务。

参与者有：

- **发布候选**：从一个主线提交构建出来的一个不可变的、有版本的产物。
- **部署流水线**：收集关于候选的证据的那些自动化阶段。
- **环境**：测试、预发布和生产环境，全部被定义为代码，并用同样的机制进行部署。
- **发布决定**：选择哪一个绿色的候选上线以及何时上线的人或策略。
- **部署机制**：一个脚本或工具，对于每一个环境都是相同的，常常带有一种诸如[蓝绿部署](../蓝绿部署/)之类的零停机策略。

## 结构

```mermaid
flowchart LR
    Commit[Commit to mainline] --> Build[Build artifact once]
    Build --> Tests[Automated test stages]
    Tests -->|fail| Fix[Stop the line, fix]
    Tests -->|pass| Candidate[Releasable candidate]
    Candidate --> Staging[Deploy to staging]
    Staging --> Decision{Business decides to release?}
    Decision -->|yes, push button| Prod[Deploy to production]
    Decision -->|not yet| Wait[Candidate waits, still releasable]
```

一次提交产生一个产物。流水线让它接受代价越来越高的自动化检查。一次失败会让生产线停下来，而团队会在做任何其他事情之前修复它。一个通过了一切的候选是可发布的：它可以通过按一下按钮进入生产环境，使用已经把它部署到预发布环境的同一个机制。最后一步是一个决定，而不是一个项目。与[持续部署](../持续部署/)的区别恰恰就在那个菱形上：在持续交付中，由一个人或一条业务规则来选择何时发布；在持续部署中，每一个通过的候选都会自动上线。

## 示例

持续交付的核心在于发布既廉价又安全。这个 TypeScript 发布命令就是一个订阅计费服务的“按钮”所运行的东西。它拒绝发布任何没有赢得资格的东西，检查流水线所记录的证据，验证待处理的数据库迁移是向后兼容的，然后按照内容摘要部署那个通过了检查的确切产物。

```typescript
// tools/release.ts
type StageName = "commit" | "acceptance" | "performance" | "security-scan" | "staging-smoke";

interface StageResult {
  stage: StageName;
  status: "passed" | "failed";
  finishedAt: string;
}

interface ReleaseCandidate {
  version: string;        // for example "2026.12.11-482"
  gitSha: string;
  imageDigest: string;    // sha256:..., the immutable artifact the pipeline tested
  stages: StageResult[];
  migrations: { id: string; compatibility: "expand" | "contract" | "breaking" }[];
}

interface CandidateStore {
  get(version: string): Promise<ReleaseCandidate | undefined>;
  currentProductionVersion(): Promise<string>;
}

interface Deployer {
  deploy(environment: "production", imageDigest: string, version: string): Promise<void>;
}

const REQUIRED_STAGES: StageName[] = ["commit", "acceptance", "performance", "security-scan", "staging-smoke"];

export class ReleaseRefused extends Error {
  constructor(public readonly reasons: string[]) {
    super(`Release refused:\n - ${reasons.join("\n - ")}`);
    this.name = "ReleaseRefused";
  }
}

export function releaseBlockers(candidate: ReleaseCandidate): string[] {
  const reasons: string[] = [];
  for (const stage of REQUIRED_STAGES) {
    const result = candidate.stages.find((s) => s.stage === stage);
    if (!result) reasons.push(`stage "${stage}" has not run`);
    else if (result.status !== "passed") reasons.push(`stage "${stage}" failed`);
  }
  for (const migration of candidate.migrations) {
    if (migration.compatibility === "breaking") {
      reasons.push(`migration ${migration.id} breaks the running version; split it into expand and contract`);
    }
  }
  return reasons;
}

export async function release(
  version: string,
  store: CandidateStore,
  deployer: Deployer,
  requestedBy: string,
): Promise<void> {
  const candidate = await store.get(version);
  if (!candidate) throw new ReleaseRefused([`no release candidate named ${version}`]);

  const blockers = releaseBlockers(candidate);
  if (blockers.length > 0) throw new ReleaseRefused(blockers);

  const previous = await store.currentProductionVersion();
  console.log(`${requestedBy} is releasing ${version} (${candidate.gitSha.slice(0, 8)}), replacing ${previous}`);

  // Same deploy mechanism as staging, same artifact digest that was tested.
  await deployer.deploy("production", candidate.imageDigest, candidate.version);
  console.log(`Released ${version}. To roll back: npm run release -- ${previous}`);
}
```

下面是它的使用方式。产品经理已经决定新的年度计费套餐在星期一上线。代码在几个星期之前就已经以隐藏的方式交付了，所以星期一的发布只是一次开关的变化。今天的发布只是本周的一小批修复，从最新的绿色候选中选出：

```typescript
// tools/release-cli.ts
import { release, ReleaseRefused } from "./release.js";
import { httpCandidateStore, kubernetesDeployer } from "./adapters.js";

const [version] = process.argv.slice(2);
if (!version) {
  console.error("usage: npm run release -- <version>");
  process.exit(2);
}

try {
  await release(version, httpCandidateStore(), kubernetesDeployer(), process.env.USER ?? "unknown");
} catch (error) {
  if (error instanceof ReleaseRefused) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
}
```

回滚是同一个命令搭配上一个版本，而这之所以可行，只是因为迁移是向后兼容的，并且旧的产物仍然按照摘要被存储着。注意缺少了什么：没有操作手册，没有手工的 SQL，没有特定于环境的构建。

## 何时使用

- 你运营着一个服务或产品，它的用户能从频繁的、小的改进中受益，而发布目前很慢、很冒险，或者压力很大。
- 业务希望选择发布的时机（上线日期、对客户的承诺、受监管的审批步骤），而不必每一次都等待一个工程项目。
- 你已经在实践[持续集成](../持续集成/)，并希望通往生产环境的其余路径和构建一样可靠。
- 在发布之前需要签字批准的受监管环境。持续交付保留了人工的批准，并让它周围的一切都变得自动化、可审计和可重复。
- 你想要快速的恢复：负责发布的同一个机制可以在几分钟之内进行回滚或前滚。

## 何时不使用

- 你还没有持续地集成。没有一条大部分时间都是绿色的主线，就没有可发布的候选；从 CI 开始。
- 其发布受一个你无法影响的外部节奏支配的软件，例如在工厂里烧录到硬件中的固件。即便如此，内部的实践（自动化、一个产物、一条流水线）也会有所帮助，但“随时发布”并不是目标。
- 一次性的脚本、研究代码或者短期的原型，在那里构建一条流水线的成本超过了它所能节省的。
- 当你需要让每一个通过的变化都自动进入生产环境、并且拥有支持这一点的监控时。那是[持续部署](../持续部署/)，更进一步的一步。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 小的批次让每一次发布的风险更低，也更容易诊断 | 在自动化、测试和环境上需要大量的预先投入 |
| 发布变成了例行公事，而不是通宵的事件 | 需要架构上的变化：向后兼容的迁移、开关、配置即代码 |
| 业务控制时机，与工程工作无关 | 如果候选堆积起来，人工的审批步骤可能会重新变成瓶颈 |
| 在小的变化上快速地获得来自真实用户的反馈 | 开关和并行的模式版本会增加暂时的复杂性 |
| 回滚和前滚都经过了排练，并且很快 | 薄弱的自动化测试会让“可发布”变得毫无意义 |
| 更好的交付绩效，如 DORA 研究所报告的那样 | 跨越开发、QA 和运维的文化变革常常是最难的部分 |

核心矛盾在于速度与信心之间。传统的发布流程通过放慢速度来换取信心：冻结、漫长的手工测试周期，以及大规模的协调发布。持续交付认为这是本末倒置的，因为它所产生的大批次正是风险的主要来源。它转而通过自动化和重复来换取信心，使生产部署成为一个经过充分测试的流程的第一百次运行。代价是达到那里所需的工程投入，以及让流水线保持绿色的持续纪律。

## 实现要点

- **从瓶颈开始。** 绘制出从提交到生产环境的当前路径，度量每一个步骤需要多长时间，并首先让最慢的或最容易出错的步骤自动化。
- **让流水线成为通往生产环境的唯一道路。** 如果人们可以在紧急情况下绕过它手工部署，他们就会那样做，而流水线就不再说真话了。改为让紧急路径更快地经过流水线。
- **按产物记录证据。** 以摘要为键，存储每一个候选通过了哪些阶段。这样，发布和审计读取的就是事实，而不是意见。
- **把部署与发布解耦。** 以隐藏的方式部署代码，并用一个开关打开它，这让你可以在一个上线日期发布功能，而不必在那一天进行部署。
- **让数据库保持同步。** 模式的变化在好几次发布中遵循“扩展、迁移、收缩”。永远不要交付一个当前正在运行的版本无法容忍的迁移。
- **观察队列。** 如果绿色的候选要为批准等上好几天，批次的大小就会再次增长。度量从提交到生产环境的前置时间。
- **使用 DORA 指标**（部署频率、变更前置时间、变更失败率和服务恢复时间）来判断情况是否在改善。

## 已知应用

- 这种实践由 Jez Humble 和 David Farley 在他们 2010 年的书中命名并编纂成文，借鉴了 ThoughtWorks 的工作。
- Etsy、Flickr 以及许多其他 Web 公司在 2009 年到 2011 年前后公开描述了从不频繁的发布转向每天多次部署的过程。
- Facebook 在“Rapid release at massive scale”（2017 年）中描述了它从每周发布转向准连续的 Web 发布的过程。
- Google 的 *Software Engineering at Google* 用一章专门讨论持续交付，包括它对标志和渐进式推出的使用。
- 诸如 Spinnaker、Argo CD、GitLab CI/CD、GitHub Actions 和 Azure Pipelines 之类的工具为持续交付流水线提供了构建模块。

## 相关模式

- [持续集成](../持续集成/)：前提条件；持续交付把它从“构建可以工作”扩展到“软件是可发布的”。
- [部署流水线](../部署流水线/)：把提交变成经过证明的发布候选的核心机制。
- [持续部署](../持续部署/)：消除了人工的发布决定，使每一个通过的变化都会上线。
- [一次构建-多次部署](../一次构建-多次部署/)：保证你所测试的就是你所发布的。
- [功能开关](../功能开关/)：把部署代码与发布功能分离开来。
- [蓝绿部署](../蓝绿部署/)：一种零停机的发布和回滚技术。
- [扩展与收缩](../扩展与收缩/)：让模式的变化在各次发布之间保持兼容。
- [基础设施即代码](../基础设施即代码/)：让环境保持可重现并且相似。

## 参考文献与延伸阅读

- Jez Humble 和 David Farley，*Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*，Addison-Wesley，2010 年。<https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Jez Humble，continuousdelivery.com，包括原则和模式页面。<https://continuousdelivery.com/>
- Martin Fowler，“ContinuousDelivery”，martinfowler.com，2013 年。<https://martinfowler.com/bliki/ContinuousDelivery.html>
- Nicole Forsgren、Jez Humble 和 Gene Kim，*Accelerate: The Science of Lean Software and DevOps*，IT Revolution，2018 年。<https://itrevolution.com/product/accelerate/>
- DORA，“Capabilities: Continuous delivery”。<https://dora.dev/capabilities/continuous-delivery/>
- Titus Winters、Tom Manshreck 和 Hyrum Wright（编），*Software Engineering at Google*，O'Reilly，2020 年，第 24 章，“Continuous Delivery”。<https://abseil.io/resources/swe-book/html/ch24.html>
- Chuck Rossi，“Rapid release at massive scale”，Engineering at Meta，2017 年。<https://engineering.fb.com/2017/08/31/web/rapid-release-at-massive-scale/>
- Dave Farley，*Modern Software Engineering: Doing What Works to Build Better Software Faster*，Addison-Wesley，2021 年。
- Microsoft，“What is Continuous Delivery?”，Microsoft Learn。<https://learn.microsoft.com/en-us/devops/deliver/what-is-continuous-delivery>
- Wikipedia，“Continuous delivery”。<https://en.wikipedia.org/wiki/Continuous_delivery>
