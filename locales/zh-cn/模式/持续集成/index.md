---
title: 持续集成
slug: 持续集成
category: devops
kind: pattern
summary: 每一位开发者至少每天一次把小的变更合并到一条共享的主线中，并由一次自动化的构建和测试运行在几分钟之内验证每一次合并。
aliases:
  - CI
tags:
  - devops
  - version-control
  - automated-testing
  - extreme-programming
related:
  - 基于主干的开发
  - 部署流水线
  - 持续交付
  - 长期特性分支
  - 功能开关
  - 测试金字塔
  - 封闭测试
  - 抽象分支
---
# 持续集成

## 概要

持续集成（CI）是这样一种实践：频繁地把每一位开发者的工作合并到一条共享的主线中，至少每天一次，并用一次自动化的构建和一个快速的、自我测试的测试套件来验证每一次合并。当构建失败时，修复它是团队的首要任务。回报是集成不再是一个痛苦的事件，而变成了一天之中发生许多次的平常之事。

## 别名

CI。许多人也用“CI”来指代运行构建的服务器或服务（一个“CI 工具”）。那是一个支持这种实践的工具；在每个人都在持续一周的分支上工作的同时运行一个 CI 工具，并不是持续集成。

## 意图

让每个人的工作与其他每个人的工作保持集成，使冲突、失败的构建和回归在被引入之后的几分钟之内就被发现，那时它们还很小、修复起来很廉价，并且在作者的脑海中还记忆犹新。

## 问题

设想一个由八个人组成的团队正在构建一个订单管理系统。每一位开发者领取一个功能，创建一个分支，并在上面工作两三个星期。负责定价的工程师把 `Order.total` 重命名为 `Order.grandTotal`。负责库存的工程师添加了一个读取 `Order.total` 的新预留步骤。两个分支在隔离状态下都能构建，并通过了它们的测试。

在冲刺结束时，每个人都进行合并。解开合并冲突花了一天时间。然后构建以没有人预料到的方式失败了，因为两个各自都有道理的变化现在相互矛盾。在每一个分支上都通过的测试，在组合之后失败了。没有人知道是谁的变化导致了哪一个失败，所以整个团队花了“集成周”一起调试，而发布延期了。下一个冲刺，为了避免这种痛苦，人们在分支上待得更久了，这让下一次合并变得更糟。

这就是[极限编程](https://en.wikipedia.org/wiki/Extreme_programming)着手解决的集成问题。集成的成本比变化的大小增长得快得多：两个小的差异很少会发生冲突，两个大的差异则几乎总是会发生冲突，而找到原因所需的时间会随着自上一次已知良好状态以来变化的每一行而增长。

## 背景与制约因素

- **合并的痛苦随着分歧而增长。** 两条工作线分开的时间越长，它们偏离得就越远，调和起来也就越难。
- **反馈的价值随着时间而流失。** 在一次提交之后五分钟报告的失败指向的是少数几行代码。同样的失败在两个星期之后报告，指向的则是数百行。
- **开发者想要隔离。** 独自在一个分支上工作感觉很安全，并且让你可以提交完成了一半的工作而不打扰任何人。
- **一条共享的主线需要纪律。** 如果任何人都可以推送任何东西，一条坏掉的主线就会阻塞每一个人。
- **测试要花时间。** 一个全面的套件能带来信心，但一个 90 分钟的构建会让频繁的集成变得不切实际。
- **未完成的功能仍然必须合并。** 每天集成意味着未完成功能的代码会在为用户准备好之前就进入主线。

## 解决方案

尽早并且经常地集成，并让自动化立即告诉你集成是否成功了。Fowler 的文章列出了核心实践，可以归结为一个简短的列表：

- **在[版本控制](https://en.wikipedia.org/wiki/Version_control)中保留一条主线**，其中包含构建产品所需要的一切：源代码、测试、构建脚本、模式迁移和配置。
- **让构建自动化**，使一条命令就能从一次干净的检出中编译、lint 检查并测试系统（[构建自动化](https://en.wikipedia.org/wiki/Build_automation)）。
- **让构建能够自我测试。** 一次绿色的构建应当意味着软件可以工作，这需要一个有意义的自动化套件。
- **每个人至少每天向主线推送一次。** 工作以小的增量进入，每一个增量都让主线保持可发布的状态。
- **每一次推送都会在一台干净的、类似生产环境的集成机器上触发一次构建**，而不仅仅是在作者的笔记本电脑上。
- **立即修复失败的构建。** 一条红色的主线是一个停止生产线的事件；先回退，再调试。
- **让构建保持快速。** 以大约十分钟或更短的提交构建为目标，并把较慢的测试移到后面的阶段。
- **让状态可见**，使每个人都知道主线是否健康，以及谁在修复它。

参与者有：

- **开发者工作站**：你在推送之前在本地运行同样的构建的地方。
- **主线**：代表当前事实的那一条共享分支。
- **集成构建**：在每一次推送之后检出主线并运行提交构建的自动化作业。
- **测试套件**：大部分是快速的单元测试，形状像一个[测试金字塔](../测试金字塔/)，使用[封闭测试](../封闭测试/)，使结果不依赖于网络或共享的状态。
- **团队约定**：一份社会契约，规定一次失败的构建是每个人的问题，并且在它是红色的时候没有人会在其上堆积更多的提交。

未完成的功能在一个[功能开关](../功能开关/)之后进行合并，或者用[抽象分支](../抽象分支/)增量地进行构建，所以每天合并永远不会迫使你把半个功能交付给用户。

## 结构

```mermaid
sequenceDiagram
    participant Dev as Developer
    participant Main as Mainline
    participant CI as Integration build
    participant Team
    Dev->>Dev: pull latest mainline, run local build
    Dev->>Main: push small change
    Main->>CI: trigger build
    CI->>CI: compile, lint, unit tests (under 10 min)
    alt build green
        CI->>Team: mainline healthy
    else build red
        CI->>Team: alert: mainline broken
        Dev->>Main: revert or fix immediately
    end
```

这个循环很短，并且一天要重复许多次。你拉取，在本地构建，然后推送一个小的变化。集成构建在一台干净的机器上验证这个组合。一个绿色的结果意味着你的工作已经被集成，其他每个人都会在它之上进行构建。一个红色的结果会让生产线停下来：作者在几分钟之内回退或修复，而没有人会在一次失败的构建之上推送不相关的工作。[部署流水线](../部署流水线/)用在提交构建通过之后运行的、较慢的阶段扩展了这个循环。

## 示例

集成构建通常是在一个 CI 服务中配置的，但重要的逻辑位于你的仓库中，使开发者可以在本地运行完全相同的东西。这个 TypeScript 脚本是一个订单管理服务的提交构建。它按顺序运行每一个步骤，在第一个失败处停止，并强制执行一个时间预算，使一个缓慢增长的构建会被注意到，而不是被悄悄地容忍。

```typescript
// scripts/commit-build.ts
import { spawn } from "node:child_process";

interface BuildStep {
  name: string;
  command: string;
  args: string[];
}

interface StepResult {
  name: string;
  ok: boolean;
  durationMs: number;
}

const steps: BuildStep[] = [
  { name: "install", command: "npm", args: ["ci", "--no-audit"] },
  { name: "typecheck", command: "npx", args: ["tsc", "--noEmit"] },
  { name: "lint", command: "npx", args: ["eslint", "src", "--max-warnings=0"] },
  { name: "unit tests", command: "npx", args: ["vitest", "run", "--reporter=dot"] },
  { name: "migrations check", command: "node", args: ["scripts/check-migrations.js"] },
];

const BUDGET_MS = 10 * 60_000; // a commit build slower than this discourages frequent integration

function runStep(step: BuildStep): Promise<StepResult> {
  const started = performance.now();
  return new Promise((resolve) => {
    const child = spawn(step.command, step.args, { stdio: "inherit", env: { ...process.env, CI: "true" } });
    child.on("close", (code) =>
      resolve({ name: step.name, ok: code === 0, durationMs: performance.now() - started }),
    );
    child.on("error", () =>
      resolve({ name: step.name, ok: false, durationMs: performance.now() - started }),
    );
  });
}

async function main(): Promise<number> {
  const results: StepResult[] = [];
  for (const step of steps) {
    console.log(`\n=== ${step.name} ===`);
    const result = await runStep(step);
    results.push(result);
    if (!result.ok) break; // fail fast: the first red step is the useful one
  }

  const total = results.reduce((sum, r) => sum + r.durationMs, 0);
  console.table(results.map((r) => ({ step: r.name, ok: r.ok, seconds: (r.durationMs / 1000).toFixed(1) })));

  if (results.some((r) => !r.ok)) {
    console.error("Commit build FAILED. Fix or revert before pushing anything else.");
    return 1;
  }
  if (total > BUDGET_MS) {
    console.warn(`Commit build passed but took ${Math.round(total / 1000)} s, over the ${BUDGET_MS / 1000} s budget.`);
    return process.env.ENFORCE_BUILD_BUDGET === "true" ? 1 : 0;
  }
  console.log("Commit build green.");
  return 0;
}

process.exitCode = await main();
```

第二个脚本捕捉了这个习惯中开发者的那一面：引入最新的主线，证明组合之后可以构建，然后才进行推送。把它连接到一个诸如 `npm run integrate` 之类的 npm 脚本上。

```typescript
// scripts/integrate.ts
import { execFileSync } from "node:child_process";

function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

const status = git("status", "--porcelain");
if (status !== "") {
  console.error("Commit or stash your changes before integrating.");
  process.exit(1);
}

git("fetch", "origin", "main");
const behind = Number(git("rev-list", "--count", "HEAD..origin/main"));
if (behind > 0) {
  console.log(`Rebasing onto ${behind} new mainline commit(s)...`);
  git("rebase", "origin/main");
}

// Run the exact same build the integration server runs.
execFileSync("npx", ["tsx", "scripts/commit-build.ts"], { stdio: "inherit" });

git("push", "origin", "HEAD:main");
console.log("Integrated. Watch the mainline build until it goes green.");
```

通过拉取请求审查每一个变化的团队，可以通过让拉取请求保持很小、在几个小时之内合并它们，并在合并后的结果上运行这个构建（有些托管服务通过一个合并队列来做到这一点），获得同样的效果。关键在于频率和验证，而不是确切的 Git 命令。

## 何时使用

- 不止一个人修改同一个代码库，而你希望不再为大规模的、迟来的合并买单。
- 你希望经常发布，或者至少能够做到。CI 是[持续交付](../持续交付/)的基础。
- 你可以从一次干净的检出中自动地构建和测试系统，或者你愿意投入以达到这一点。
- 回归目前发现得很晚，由手工测试人员或用户发现，而没有人能说出是哪一个变化导致了它们。
- 你正在采用[基于主干的开发](../基于主干的开发/)，并需要那张让一条共享主干变得可行的安全网。

## 何时不使用

- 你没有任何值得信任的自动化测试。一个只进行编译的构建会带来虚假的信心；先编写一个小的、快速的、有意义的套件，然后再持续地集成。
- 贡献来自不受信任的陌生人的开源项目。在那里，带有 CI 检查的短期拉取请求是正确的模型，但每一位贡献者每天都进行集成是不现实的。
- 由一位开发者完成的、用完即弃的原型或探索性尝试，在那里没有其他人可以与之集成，而代码也活不过这个星期。
- 作为“我们运行着一个构建服务器”的标签。如果分支要存活好几个星期，添加一个 CI 工具并不能给你带来持续集成；先改掉[长期特性分支](../长期特性分支/)的习惯。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 合并冲突保持很小，并由造成它们的人来解决 | 需要在一个快速、可靠的自动化构建和测试套件上进行投入 |
| 回归在几分钟之内被发现，并被追溯到一个小的变化 | 需要团队纪律：红色时停止生产线，永远不在一次失败的构建之上推送 |
| 主线几乎总是处于可以工作的状态 | 未完成的功能会进入主线，必须用开关或抽象把它们隐藏起来 |
| 共享的代码一起演进，所以跨越代码库的重构是安全的 | 不稳定的测试会迅速侵蚀信任，必须被修复或隔离 |
| 使频繁的、低风险的发布成为可能 | 随着代码库的增长，构建基础设施会耗费金钱和注意力 |

核心矛盾在于隔离与集成之间。隔离让人感觉很有效率，因为别人的变化不会打断你，但它只是推迟了合并工作的成本，而被推迟的成本会不断增长。持续集成选择一天之中多次支付很小的集成成本，以换取永远不必支付一笔巨大的成本。只有当集成很廉价时，这个选择才行得通，这就是为什么构建速度和测试可靠性不是次要的问题：它们决定了这种实践能否存活下来。

## 实现要点

- **把构建时间当作一项预算。** 在一个仪表盘上观察提交构建的持续时间。当它慢慢超过十分钟时，进行并行化、缓存依赖、把缓慢的测试拆分到一个后面的阶段，或者删除冗余的测试。
- **迅速隔离不稳定的测试。** 一个随机失败的测试会教会人们忽略红色的构建。把它移出起把关作用的套件，提交一个工单，然后修复它。
- **先回退，再调试。** 回退一次失败的提交只需要几秒钟，并能解除对团队的阻塞。调试可以在作者的机器上进行。
- **在合并后的结果上进行构建。** 隔离地测试一个分支并不是集成。按照提交在主线上将会存在的样子构建它，这正是合并队列和“在 main 上进行预合并”构建所做的事情。
- **对构建所需要的一切进行版本控制**，包括数据库迁移（参见[版本化数据库迁移](../版本化数据库迁移/)）和基础设施定义。
- **让构建保持封闭。** 锁定依赖的版本，在提交阶段避免调用共享的测试环境，并让构建可以在任何干净的机器上重现。
- **度量集成的频率。** 统计每一位开发者多久合并到主线一次。如果答案是“每周一次”，那么你拥有的是一个 CI 服务器，而不是持续集成。

## 已知应用

- 极限编程在 20 世纪 90 年代后期把持续集成作为它的核心实践之一，而 ThoughtWorks 的 CruiseControl 是一个早期的专用 CI 服务器。
- Google 针对一个单一的共享仓库运行提交前和提交后测试，如 *Software Engineering at Google* 中所描述的那样。
- 诸如 GitHub Actions、GitLab CI/CD、CircleCI 和 Azure Pipelines 之类的托管服务，以及诸如 Jenkins 之类的自托管服务器，为数以百万计的项目运行集成构建。
- GitHub 和 GitLab 提供了合并队列，它在每一个变化进入之前针对最新的主线测试它，这能在繁忙的合并流量之下让主线保持绿色。

## 相关模式

- [基于主干的开发](../基于主干的开发/)：让每天集成变得自然的分支模型；CI 是让它变得安全的验证循环。
- [部署流水线](../部署流水线/)：用通往生产环境的、后面的、较慢的阶段扩展了提交构建。
- [持续交付](../持续交付/)：建立在 CI 之上，使每一次绿色的主线构建都是一个发布候选。
- [长期特性分支](../长期特性分支/)：CI 所取代的反模式。
- [功能开关](../功能开关/)：让未完成的工作每天进行合并，而不会触及用户。
- [抽象分支](../抽象分支/)：让大的变化以小的、始终可以工作的步骤进入。
- [测试金字塔](../测试金字塔/)：让提交构建保持快速的测试形状。
- [封闭测试](../封闭测试/)：让集成构建保持确定性。

## 参考文献与延伸阅读

- Martin Fowler，“Continuous Integration”，martinfowler.com，2006 年，2024 年进行了大幅修订。<https://martinfowler.com/articles/continuousIntegration.html>
- Martin Fowler 和 Matthew Foemmel，“Continuous Integration”（2000 年的原始版本），martinfowler.com。<https://martinfowler.com/articles/originalContinuousIntegration.html>
- Kent Beck 和 Cynthia Andres，*Extreme Programming Explained: Embrace Change*，第 2 版，Addison-Wesley，2004 年。
- Paul M. Duvall、Steve Matyas 和 Andrew Glover，*Continuous Integration: Improving Software Quality and Reducing Risk*，Addison-Wesley，2007 年。
- Jez Humble 和 David Farley，*Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*，Addison-Wesley，2010 年，第 3 章，“Continuous Integration”。<https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Titus Winters、Tom Manshreck 和 Hyrum Wright（编），*Software Engineering at Google*，O'Reilly，2020 年，第 23 章，“Continuous Integration”。<https://abseil.io/resources/swe-book/html/ch23.html>
- Nicole Forsgren、Jez Humble 和 Gene Kim，*Accelerate: The Science of Lean Software and DevOps*，IT Revolution，2018 年。<https://itrevolution.com/product/accelerate/>
- DORA，“Capabilities: Continuous integration”。<https://dora.dev/capabilities/continuous-integration/>
- Microsoft，“What is Continuous Integration?”，Microsoft Learn。<https://learn.microsoft.com/en-us/devops/develop/what-is-continuous-integration>
- Wikipedia，“Continuous integration”。<https://en.wikipedia.org/wiki/Continuous_integration>
