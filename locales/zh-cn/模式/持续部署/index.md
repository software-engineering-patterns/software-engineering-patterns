---
title: 持续部署
slug: 持续部署
category: devops
kind: pattern
summary: 每一个通过了自动化流水线的变化都会自动进入生产环境，没有人工的发布步骤，由监控和自动回滚来提供保护。
aliases: []
tags:
  - devops
  - release-engineering
  - automation
  - deployment
related:
  - 持续交付
  - 部署流水线
  - 金丝雀发布
  - 功能开关
  - 基于主干的开发
  - 冒烟测试
  - 服务等级目标
  - 滚动部署
---
# 持续部署

## 概要

持续部署把[持续交付](../持续交付/)又向前推进了一步：不存在人工的发布决定。每一个通过了自动化[部署流水线](../部署流水线/)的提交都会自行部署到生产环境中，通常是在被合并之后的几分钟到一个小时之内。生产监控、渐进式推出和自动回滚取代了人工的关卡。

## 意图

把从一个合并的变化到真实用户反馈的时间缩短到自动化所允许的最小值，让每一个生产变化尽可能地小，并通过信任自动化的验证而不是人工的批准，消除那些已经完成却尚未发布的工作的队列。

## 问题

想象一个运营着一个外卖应用的团队，它已经在实践持续交付了。每一次绿色的构建都是可发布的，而一次发布只需点击一下。然而在实践中，这个按钮每周只会被按下两次，由当时值班的人在快速地看一眼变更列表之后按下。在两次按下之间，会堆积 30 到 60 个变化。

人工的关卡几乎没有增加什么安全性。按下按钮的那个人无法有意义地审查 40 个变化，所以批准变成了一种仪式。它确实增加了延迟和批次的大小：当一次星期二的发布导致失败的结账激增时，团队必须对来自八个人的 40 个变化进行二分查找，而其中有些人已经转去做其他工作，失去了上下文。一个修复餐厅页面上一个错别字的单行修改要等三天才能到达用户手中，原因仅仅是下一次发布在星期四。

Timothy Fitz 在 2009 年描述了 IMVU 的这种动态：一旦你的自动化测试和生产监控已经足够好，以至于一个人在关卡处没有增加任何东西，关卡的主要作用就是让每一次发布变得更大、更慢。

## 背景与制约因素

- **批次的大小决定了风险。** 每次部署一个变化让因果关系一目了然；四十个则不然。
- **人工批准大批次是肤浅的。** 人们无法有意义地审查不是他们写的东西，所以关卡带来的常常是一种安全的感觉，而不是安全。
- **自动化测试永远无法捕获一切。** 有些失败只会在真实的流量、真实的数据和真实的规模之下出现。
- **生产环境可以进行验证。** 如果你度量了正确的东西，指标、日志和[合成监控](../合成监控/)可以快速地检测到回归。
- **有些变化无论如何都需要一个人**，例如市场团队必须宣布的功能、法律审查或者与客户的沟通。
- **一次糟糕部署的代价各不相同。** 一个网页上坏掉的按钮不同于一个损坏的账本或者一台不安全的医疗设备。
- **回滚必须很廉价**，自动部署才是安全的。

## 解决方案

移除人工的发布步骤，并把它过去所需要的精力投入到在每一次部署之前和之后运行的自动化保护措施中。

- **部署每一个绿色的提交。** 当流水线通过时，部署会自动开始。没有人按按钮。
- **让变化保持很小。** [基于主干的开发](../基于主干的开发/)和频繁的集成意味着每一次部署包含一个或少数几个提交。
- **把部署与发布分离开来。** 尚未为用户准备好的代码在一个[功能开关](../功能开关/)之后以隐藏的方式交付。部署是持续的；功能发布仍然是一个单独的、经过深思熟虑的选择，常常由产品团队作出。
- **渐进地推出。** 先部署到一个小的切片，作为一次[金丝雀发布](../金丝雀发布/)，并且只有在健康状况保持良好时才扩大范围。[滚动部署](../滚动部署/)是最低要求。
- **在部署之后自动地进行验证。** 针对新版本运行[冒烟测试](../冒烟测试/)，并把错误率和延迟与上一个版本进行比较，使用诸如[服务等级目标](../服务等级目标/)之类的目标。
- **自动地回滚**，当验证失败时，并停止进一步的部署，直到有人查看为止。
- **提供一个刹车。** 一个部署冻结开关让人们可以在一次事故或一个敏感的业务事件期间暂停这个流程。

参与者有：

- **部署流水线**：为每一个提交产生一个经过验证的产物。
- **部署控制器**：拾取绿色的产物，渐进地部署它们，并决定是推进还是回滚。
- **健康信号**：错误率、延迟、饱和度，以及诸如已完成订单之类的业务指标。
- **回滚机制**：快速地回到上一个产物，这需要向后兼容的数据变化。
- **冻结开关**：一个由运维人员控制的、让自动化停止的手段。
- **功能开关**：独立于部署了什么，控制用户看到什么。

## 结构

```mermaid
flowchart LR
    Merge[Merge to mainline] --> Pipeline[Deployment pipeline]
    Pipeline -->|fail| Stop[Stop the line]
    Pipeline -->|pass| Freeze{Deploy freeze on?}
    Freeze -->|yes| Hold[Hold until lifted]
    Freeze -->|no| Canary[Deploy to canary slice]
    Canary --> Verify{Healthy compared with baseline?}
    Verify -->|yes| Full[Roll out to all instances]
    Verify -->|no| Rollback[Automatic rollback and alert]
```

与持续交付的结构唯一的区别是，“业务决定”的那个菱形消失了，取而代之的是部署之后的自动化检查。一个合并的变化直接流经流水线，进入一个金丝雀切片。部署控制器把金丝雀的健康状况与基线进行比较，然后要么把这个变化推进到每一个实例，要么把它回滚并呼叫一个人。冻结开关可以暂停这个流程，但默认是交付。

## 示例

这个 TypeScript 部署控制器在流水线发布了一个绿色的产物之后运行。它部署到一个金丝雀切片，在一个固定的时间窗口内观察健康状况，把它与稳定版本进行比较，然后要么推进，要么回滚。对基础设施的调用位于小的接口之后，所以决策逻辑很容易测试。

```typescript
// deploy-controller/controller.ts
interface Artifact {
  version: string;
  imageDigest: string;
  commitSha: string;
}

interface HealthSnapshot {
  requests: number;
  errorRate: number;     // 0..1
  p99LatencyMs: number;
  checkoutSuccessRate: number; // business signal, 0..1
}

interface Platform {
  deployCanary(artifact: Artifact, trafficPercent: number): Promise<void>;
  promote(artifact: Artifact): Promise<void>;
  rollbackCanary(): Promise<void>;
  health(slice: "canary" | "stable", windowSeconds: number): Promise<HealthSnapshot>;
}

interface Controls {
  isDeployFrozen(): Promise<boolean>;
  notify(message: string): Promise<void>;
}

interface Policy {
  canaryTrafficPercent: number;
  observationSeconds: number;
  checkIntervalSeconds: number;
  minRequests: number;
  maxErrorRateIncrease: number;     // absolute, for example 0.005
  maxLatencyRatio: number;          // canary p99 / stable p99
  maxCheckoutSuccessDrop: number;   // absolute, for example 0.01
}

export type Verdict = { healthy: true } | { healthy: false; reason: string };

export function judge(canary: HealthSnapshot, stable: HealthSnapshot, policy: Policy): Verdict {
  if (canary.requests < policy.minRequests) return { healthy: true }; // not enough data yet to judge
  if (canary.errorRate - stable.errorRate > policy.maxErrorRateIncrease) {
    return { healthy: false, reason: `error rate ${canary.errorRate.toFixed(4)} vs ${stable.errorRate.toFixed(4)}` };
  }
  if (canary.p99LatencyMs > stable.p99LatencyMs * policy.maxLatencyRatio) {
    return { healthy: false, reason: `p99 ${canary.p99LatencyMs} ms vs ${stable.p99LatencyMs} ms` };
  }
  if (stable.checkoutSuccessRate - canary.checkoutSuccessRate > policy.maxCheckoutSuccessDrop) {
    return { healthy: false, reason: "checkout success rate dropped" };
  }
  return { healthy: true };
}

const sleep = (seconds: number) => new Promise((r) => setTimeout(r, seconds * 1000));

export async function deployContinuously(
  artifact: Artifact,
  platform: Platform,
  controls: Controls,
  policy: Policy,
): Promise<"deployed" | "rolled-back" | "held"> {
  if (await controls.isDeployFrozen()) {
    await controls.notify(`Deploy of ${artifact.version} held: freeze is on.`);
    return "held";
  }

  await platform.deployCanary(artifact, policy.canaryTrafficPercent);
  const checks = Math.ceil(policy.observationSeconds / policy.checkIntervalSeconds);

  for (let i = 0; i < checks; i++) {
    await sleep(policy.checkIntervalSeconds);
    const [canary, stable] = await Promise.all([
      platform.health("canary", policy.checkIntervalSeconds),
      platform.health("stable", policy.checkIntervalSeconds),
    ]);
    const verdict = judge(canary, stable, policy);
    if (!verdict.healthy) {
      await platform.rollbackCanary();
      await controls.notify(
        `Rolled back ${artifact.version} (${artifact.commitSha.slice(0, 8)}): ${verdict.reason}. Deploys paused for review.`,
      );
      return "rolled-back";
    }
  }

  await platform.promote(artifact);
  await controls.notify(`Deployed ${artifact.version} to all instances.`);
  return "deployed";
}
```

流水线的最后一个阶段用一个保守的策略调用它。控制器是普通的代码，所以你可以用伪造的快照对 `judge` 进行单元测试，并针对一个伪造的 `Platform` 运行整个流程。

```typescript
// deploy-controller/main.ts
import { deployContinuously } from "./controller.js";
import { kubernetesPlatform, slackAndFlagControls } from "./adapters.js";

const artifact = {
  version: process.env.BUILD_VERSION!,
  imageDigest: process.env.IMAGE_DIGEST!,
  commitSha: process.env.GIT_SHA!,
};

const outcome = await deployContinuously(artifact, kubernetesPlatform("orders-api"), slackAndFlagControls(), {
  canaryTrafficPercent: 5,
  observationSeconds: 600,
  checkIntervalSeconds: 60,
  minRequests: 500,
  maxErrorRateIncrease: 0.005,
  maxLatencyRatio: 1.25,
  maxCheckoutSuccessDrop: 0.01,
});

process.exitCode = outcome === "rolled-back" ? 1 : 0;
```

业务信号很重要。许多回归返回的是 `200 OK`，却仍然破坏了产品，所以已完成结账数量的下降常常是最早的、诚实的警报。

## 何时使用

- 你自己运营的 Web 服务和后端 API，在那里部署一个新版本由你掌控，并且只需要几分钟。
- 拥有一条可靠、快速的流水线和良好的生产监控的团队，他们发现人工的发布步骤已经变成了一个橡皮图章。
- 来自真实用户的快速反馈比与外部事件协调发布更重要的产品。
- 当回滚既廉价又安全时，因为数据库的变化是向后兼容的，而产物都被保留着。
- 当你希望每一次部署的变化尽可能地小，使事故很容易归因时。

## 何时不使用

- 由用户自己安装和更新的软件（通过应用商店分发的移动应用、桌面应用、嵌入式固件）。你可以持续地部署给内部测试人员，但公开发布有它自己的节奏。
- 一个糟糕的变化就可能造成不可逆转的伤害的系统，例如医疗设备、飞行控制或某些金融结算系统，除非监管规定和你的安全论证明确地允许自动化发布。
- 当测试套件或监控很薄弱时。没有强有力的自动化验证，移除人工的关卡就移除了你仅有的安全措施。先实践持续交付。
- 要求对每一次生产变化进行有文档记载的人工批准的合同或监管规定。带有一个自动化的、可审计的批准步骤的持续交付更合适。
- 当部署具有破坏性时（停机、丢失会话、缓存预热风暴）。在更频繁地部署之前，先修复部署机制。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 尽可能小的批次，所以事故会指向一个变化 | 需要非常强的自动化测试和生产监控 |
| 没有已经完成却尚未发布的工作的队列 | 漏网的缺陷会在没有人看一眼的情况下到达真实用户 |
| 开发者在上下文仍然新鲜的时候就看到他们的变化进入了生产环境 | 每一个变化都必须与数据以及上一个版本保持向后兼容 |
| 消除了发布仪式和值班的发布职责 | 功能上线需要开关来与业务保持协调 |
| 迫使你在回滚、可观测性和韧性上进行投入 | 更难满足某些审计和变更审批制度 |

核心矛盾在于自动化的信任与人的判断之间。一个人工的关卡让人感觉很安全，但在实践中它是一种薄弱的检查，会让批次变得更大。持续部署移除了它，并把判断移到更早的地方（测试、代码审查和开关之中）和更晚的地方（监控和自动回滚之中）。只有当那些自动化的检查比人看一眼更好时，这才是一笔好的交易。如果它们不是，你只会更快地交付缺陷，所以在移除关卡之前，要诚实地评估你的安全网的质量。

## 实现要点

- **仔细地选择健康信号。** 错误率和延迟能捕获崩溃。业务指标（订单、登录、支付）能捕获更隐蔽的失败。与同时运行的稳定版本进行比较，而不是与昨天进行比较。
- **要求有足够的流量来进行判断。** 一个只处理了 20 个请求的金丝雀什么也证明不了。设定一个最小的请求数量和一个最短的观察时间。
- **在一次自动回滚之后暂停。** 如果在一个回归之上继续部署其他的提交，你就会失去让这个模式行之有效的清晰归因。
- **让冻结开关很容易找到**，并记录是谁使用了它。节假日、大型促销活动和正在进行的事故是典型的原因。
- **让数据库的变化保持兼容。** 使用扩展与收缩，使回滚应用永远不会遇到一个它无法读取的模式。
- **让变更日志保持可读。** 把每一次部署链接到它的提交、拉取请求和作者，使任何人都能看到上线的是什么。
- **代码审查仍然很重要**，而且可以说更加重要，因为它现在是进入生产环境之前人的最后一次查看。

## 已知应用

- IMVU，如 Timothy Fitz 在 2009 年所描述的那样，对每一个提交运行一个覆盖整个集群的测试套件，并一天多次把通过的变化部署到生产环境中。
- Etsy 在 2010 年代初公开描述了用它的 Deployinator 工具每天几十次部署到生产环境。
- Facebook 的 Web 层转向了一种准连续的推送模型，在“Rapid release at massive scale”（2017 年）中有所描述。
- 许多软件即服务公司使用诸如 Argo CD、Spinnaker 或 GitHub Actions 之类的工具，结合诸如 Argo Rollouts 或 Flagger 之类的渐进式交付控制器，自动地部署每一个合并的拉取请求。

## 相关模式

- [持续交付](../持续交付/)：前提条件；持续部署移除了它的人工发布决定。
- [部署流水线](../部署流水线/)：提供每一个提交都必须通过的自动化验证。
- [金丝雀发布](../金丝雀发布/)：自动部署背后通常的渐进式推出方式。
- [滚动部署](../滚动部署/)：一种逐步替换实例的更简单的方式。
- [功能开关](../功能开关/)：把功能发布与持续部署解耦。
- [基于主干的开发](../基于主干的开发/)：让每一个部署的批次保持很小。
- [冒烟测试](../冒烟测试/)：一种对关键路径进行的、快速的部署后检查。
- [服务等级目标](../服务等级目标/)：定义触发回滚的健康阈值。

## 参考文献与延伸阅读

- Timothy Fitz，“Continuous Deployment”，2009 年。<https://timothyfitz.com/2009/02/08/continuous-deployment/>
- Timothy Fitz，“Continuous Deployment at IMVU: Doing the impossible fifty times a day”，2009 年。<https://timothyfitz.com/2009/02/10/continuous-deployment-at-imvu-doing-the-impossible-fifty-times-a-day/>
- Jez Humble，“Continuous Delivery vs Continuous Deployment”，continuousdelivery.com，2010 年。<https://continuousdelivery.com/2010/08/continuous-delivery-vs-continuous-deployment/>
- Jez Humble 和 David Farley，*Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*，Addison-Wesley，2010 年。<https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Eric Ries，*The Lean Startup*，Crown Business，2011 年，其中讨论了 IMVU 的持续部署。
- Chuck Rossi，“Rapid release at massive scale”，Engineering at Meta，2017 年。<https://engineering.fb.com/2017/08/31/web/rapid-release-at-massive-scale/>
- Betsy Beyer、Niall Richard Murphy、David K. Rensin、Kent Kawahara 和 Stephen Thorne（编），*The Site Reliability Workbook*，O'Reilly，2018 年，第 16 章，“Canarying Releases”。<https://sre.google/workbook/canarying-releases/>
- Nicole Forsgren、Jez Humble 和 Gene Kim，*Accelerate: The Science of Lean Software and DevOps*，IT Revolution，2018 年。<https://itrevolution.com/product/accelerate/>
- Wikipedia，“Continuous deployment”。<https://en.wikipedia.org/wiki/Continuous_deployment>
