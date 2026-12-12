---
title: 金丝雀发布
slug: 金丝雀发布
category: devops
kind: pattern
summary: 先把一个新版本推出到一小部分受到监控的生产流量上，把它与当前版本进行比较，并且只在指标保持健康的情况下扩大暴露范围。
aliases:
  - 金丝雀部署
  - 金丝雀测试
  - 渐进式交付
  - Canary Deployment
  - Canarying
  - Progressive Delivery
tags:
  - deployment
  - release-engineering
  - risk-reduction
  - observability
related:
  - 蓝绿部署
  - 滚动部署
  - 功能开关
  - a-b-测试
  - 流量镜像
  - 服务等级目标
  - 错误预算
  - 服务网格
---
# 金丝雀发布

## 概要

金丝雀发布把一小部分真实的生产流量（常常是 1% 到 5%）发送到一个新版本上，而其他的一切都留在当前的版本上。你在重要的指标上比较两个版本，并且只在新版本看起来至少和旧版本一样健康的时候，才一步一步地增加这个比例。如果不是这样，你就把这一部分流量路由回去，而只有一小部分用户曾经看到过这个问题。

## 别名

金丝雀部署（Canary Deployment）、金丝雀测试（Canarying）。工具厂商常常用“渐进式交付”（progressive delivery）来指代由指标分析驱动的、自动化的、多步骤的金丝雀。这个名称来自[哨兵物种](https://en.wikipedia.org/wiki/Sentinel_species)的做法：矿工把金丝雀带到地下，作为有毒气体的早期预警。

## 意图

通过先把一次糟糕的发布暴露给一小部分可度量的真实流量样本来限制它的影响范围，并把是否继续的决定变成一次基于证据的比较，而不是一种希望。

## 问题

一个支付平台发布了它的授权服务的一个新版本。它通过了[部署流水线](../部署流水线/)中的每一个测试，而预发布环境看起来也没有问题。在生产环境中，一个卡组织发送的一个响应字段的格式与测试数据略有不同，而新的解析器拒绝了来自那个卡组织的 4% 的授权。因为发布一次性地推送到了所有的服务器上，所以每一个使用那个卡组织的商户都在一分钟之内开始看到拒付。在值班工程师读完警报之前，客服电话就已经响成一片了。

有两个事实驱动着解决方案。第一，有些缺陷只会在真实的流量之下出现：真实的数据、真实的客户端版本、真实的负载模式以及真实的第三方。无论进行多少生产前的测试，都无法消除最后那一部分风险。第二，一个缺陷造成多大的损害，取决于它在有人注意到并作出反应之前触及了多少用户。如果新版本在十五分钟里为 2% 的流量提供服务，拒付就会表现为两个版本之间的一个明显差异，同时只影响极小一部分交易。

## 背景与制约因素

- **生产环境与每一个测试环境都不同。** 数据的形状、流量的组成和依赖的行为都无法被完全重现。
- **影响范围决定了成本。** 同一个缺陷，在 100% 的暴露之下是一次事故，在 1% 的暴露之下只是一个脚注。
- **小的样本充满噪声。** 在 1% 的流量之下，几个不走运的请求可能看起来就像一次回归，而一次真正的回归也可能隐藏在噪声之中。
- **速度很重要。** 金丝雀每多运行一个小时都会推迟发布；每跳过一个步骤都会增加风险。
- **版本必须共存。** 在金丝雀期间，两个版本都针对同样的数据库、缓存和队列为真实的流量提供服务。
- **用户会注意到不一致。** 如果一个用户在每一个请求上都在两个版本之间来回跳动，他们可能会看到一个功能时而出现、时而消失。

## 解决方案

把新版本与旧版本并排部署，然后通过一个路由器把一小部分百分比的流量转移到它上面：一个带有加权目标的负载均衡器、一个 API 网关，或者一个[服务网格](../服务网格/)。从两个版本收集同样的指标，把金丝雀与一个基线进行比较，并且只在比较通过时，才按照一个递增的权重时间表（例如 1%、5%、25%、50%、100%）向前推进。如果一次比较失败了，就把金丝雀的权重设为零。

参与者有：

- **基线**：当前的版本，为大部分流量提供服务。Google 的 SRE 指南建议与一个和金丝雀规模相同、运行时间相同的基线组进行比较，而不是与整个机群进行比较，使已经预热的缓存和长时间的运行不会让比较产生偏差。
- **金丝雀**：新的版本，为一个受控的部分提供服务。
- **流量分配器**：按照权重把请求或用户分配给基线或金丝雀，并且最好让每一个用户保持在同一边。
- **金丝雀分析**：在两个组之间比较诸如错误率、延迟[百分位数](https://en.wikipedia.org/wiki/Percentile)、饱和度以及业务信号（获批的授权、下达的订单）之类的指标，并返回通过、失败或无法确定。
- **推进控制器**：根据那个结论推进、暂停或回滚推出过程。

金丝雀与好几个相邻的模式相关，又有所不同。[蓝绿部署](../蓝绿部署/)一次性地切换所有的流量；金丝雀则逐步地移动它。[滚动部署](../滚动部署/)也会经历混合的状态，但它的节奏由实例的替换决定，而不是由一个经过度量的结论决定，而它的流量份额只是更新了多少个实例的一个副作用。[a-b-测试](../a-b-测试/)也会分配流量，但它问的是一个产品问题（“哪一个版本让用户表现得更好？”），并且需要在好几天里获得统计功效，而金丝雀问的是一个运维问题（“新的构建至少一样健康吗？”），时间跨度是几分钟或几个小时。[流量镜像](../流量镜像/)把请求的副本发送到新版本上，而用户永远不会看到它的响应，这更加安全，却无法揭示被镜像所抑制的那些效果中的问题。

## 结构

```mermaid
flowchart LR
    Users[Users] --> Splitter{Traffic splitter}
    Splitter -- 95% --> Baseline[Baseline v1]
    Splitter -- 5% --> Canary[Canary v2]
    Baseline --> Metrics[(Metrics)]
    Canary --> Metrics
    Metrics --> Analysis[Canary analysis]
    Analysis -- pass --> Controller[Promotion controller]
    Analysis -- fail --> Controller
    Controller -- set weights --> Splitter
```

分配器把大部分流量路由到基线，把一小部分路由到金丝雀。两者都发出同样的、按版本打上标签的指标。分析在一个时间间隔内比较两个组，并把一个结论交给控制器，控制器要么把金丝雀的权重提高到下一个步骤，要么把它降为零。这个循环一直重复，直到金丝雀达到 100%，而基线被退役。

## 示例

应用这一侧只有一项工作：给每一个指标打上它的版本标签，使两个组可以被比较。下面的控制器实现了一个带有自动化分析的分步金丝雀。分配器是抽象的；在实践中，它会更新一个负载均衡器或服务网格中的一条加权路由。

```typescript
// In the service: every metric carries the version label.
const VERSION = process.env.APP_VERSION ?? "unknown";

export function recordAuthorization(outcome: "approved" | "declined" | "error", latencyMs: number): void {
  metrics.increment("authorizations_total", { version: VERSION, outcome });
  metrics.observe("authorization_latency_ms", latencyMs, { version: VERSION });
}

declare const metrics: {
  increment(name: string, labels: Record<string, string>): void;
  observe(name: string, value: number, labels: Record<string, string>): void;
};
```

```typescript
interface TrafficSplitter {
  setCanaryWeight(percent: number): Promise<void>;
}

interface GroupStats {
  requests: number;
  errors: number;
  p99LatencyMs: number;
  approvalRate: number; // a business signal, not only a technical one
}

interface MetricsSource {
  stats(version: string, windowMinutes: number): Promise<GroupStats>;
}

type Verdict = "pass" | "fail" | "inconclusive";

interface CanaryPolicy {
  steps: number[];            // canary weights, ending at 100
  stepMinutes: number;
  minRequestsPerStep: number; // below this, the sample is too small to judge
  maxErrorRateDelta: number;  // absolute, for example 0.002 = 0.2 percentage points
  maxLatencyRatio: number;    // canary p99 may be at most this multiple of baseline p99
  maxApprovalRateDrop: number;
  maxInconclusive: number;
}

export function judge(baseline: GroupStats, canary: GroupStats, policy: CanaryPolicy): Verdict {
  if (canary.requests < policy.minRequestsPerStep) return "inconclusive";
  const errorRate = (s: GroupStats) => s.errors / Math.max(1, s.requests);
  if (errorRate(canary) - errorRate(baseline) > policy.maxErrorRateDelta) return "fail";
  if (canary.p99LatencyMs > baseline.p99LatencyMs * policy.maxLatencyRatio) return "fail";
  if (baseline.approvalRate - canary.approvalRate > policy.maxApprovalRateDrop) return "fail";
  return "pass";
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function runCanary(
  splitter: TrafficSplitter,
  source: MetricsSource,
  versions: { baseline: string; canary: string },
  policy: CanaryPolicy,
): Promise<"promoted" | "rolled-back"> {
  for (const weight of policy.steps) {
    await splitter.setCanaryWeight(weight);
    if (weight === 100) return "promoted";

    let inconclusive = 0;
    for (;;) {
      await sleep(policy.stepMinutes * 60_000);
      const [b, c] = await Promise.all([
        source.stats(versions.baseline, policy.stepMinutes),
        source.stats(versions.canary, policy.stepMinutes),
      ]);
      const verdict = judge(b, c, policy);
      console.info(`canary ${versions.canary} at ${weight}%: ${verdict}`, { baseline: b, canary: c });
      if (verdict === "pass") break;
      if (verdict === "fail" || ++inconclusive > policy.maxInconclusive) {
        await splitter.setCanaryWeight(0);
        return "rolled-back";
      }
    }
  }
  return "promoted";
}

// Usage from a deployment pipeline
declare const meshSplitter: TrafficSplitter;
declare const prometheus: MetricsSource;

const result = await runCanary(meshSplitter, prometheus, { baseline: "4.18.2", canary: "4.19.0" }, {
  steps: [1, 5, 25, 50, 100],
  stepMinutes: 10,
  minRequestsPerStep: 2_000,
  maxErrorRateDelta: 0.002,
  maxLatencyRatio: 1.2,
  maxApprovalRateDrop: 0.005,
  maxInconclusive: 2,
});
if (result === "rolled-back") process.exitCode = 1;
```

这里的阈值是简单的固定差值，这是一个合理的起点。成熟的金丝雀系统，例如 Netflix 和 Google 的 Kayenta，会在许多指标上使用统计检验（例如 [Mann–Whitney U 检验](https://en.wikipedia.org/wiki/Mann%E2%80%93Whitney_U_test)），并把结果组合成一个分数。注意 `approvalRate` 检查：一次发布可能在技术上是健康的，没有错误，延迟也正常，却悄无声息地拒绝了有效的支付。至少要包含一个业务指标。

## 何时使用

- 你运营着一个流量足够大的服务，以至于 1% 到 5% 的一部分流量在几分钟之内就能产生有意义的指标。
- 一个缺陷的代价随着它所触及的用户数量而增加，而你希望给这个数量设定一个上限。
- 你可以让两个版本针对同样的数据并排运行，具有兼容的模式和消息格式。
- 你拥有按版本区分的指标，并且可以让比较自动化，或者至少能够可靠地读取它。
- 生产前的测试无法重现真实的客户端、数据和依赖的组合。

## 何时不使用

- 对于低流量的服务，一小部分流量产生的请求太少，无法把回归与噪声区分开来。使用带有良好冒烟测试的[蓝绿部署](../蓝绿部署/)，或者带有合成负载的[暗发布](../暗发布/)。
- 当两个版本无法安全地共存时，例如对一个共享的数据库或线路协议进行的一次不兼容的修改。
- 对于其效果无法按版本进行度量的变化：一个迁移作业、一份批处理报告，或者一个其错误永远不会到达你的指标的客户端修改。
- 当问题是关于用户在好几天里的行为或业务结果时。那是一个 [a-b-测试](../a-b-测试/)问题，而金丝雀的阈值并不是一个有效的实验。
- 当你需要把一个特定的功能发布给特定的客户时。在已经部署的代码上使用一个[功能开关](../功能开关/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 把一次糟糕发布的损害限制在一小部分用户上 | 两个版本并排运行，所以数据和协议必须是兼容的 |
| 捕获只有真实流量才能揭示的缺陷 | 小的样本在统计上很薄弱；阈值需要调整 |
| 回滚是一次权重的变化，而不是一次重新部署 | 发布需要更长的时间：每一次推出需要几十分钟到几个小时 |
| 给出一个基于证据的推进决定 | 需要按版本区分的指标、路由和分析工具 |
| 与自动化和持续部署配合得很好 | 处于金丝雀部分中的用户仍然会遇到缺陷 |

核心矛盾在于速度与信心之间。每一个步骤和每一分钟的观察都会增加信心，却会推迟发布，而最小的步骤产生的数据噪声最大。通过让流量的大小来决定，可以解决这个矛盾：在每一个步骤等待一个最小的请求数量，而不是一个固定的时间；以一个极小的权重开始，持续的时间只要足够捕获崩溃即可；并把大部分观察时间花在一个中等的权重上，在那里样本很大，而暴露仍然是有限的。

## 实现要点

- **使用黏性的分配。** 对一个用户或会话标识符进行哈希，以决定金丝雀的成员资格，使一个用户不会在每一个请求上都在两个版本之间来回切换。对于由机器使用的无状态 API，随机的按请求路由是可以的。
- **与一个新鲜的基线进行比较。** 在金丝雀旁边部署旧版本的一个新实例，并比较这两者，使冷缓存和 JIT 预热不会被算在金丝雀的头上。
- **观察的不只是错误。** 延迟百分位数、饱和度、崩溃循环，以及至少一个业务指标。在可能的情况下，把阈值与你的[服务等级目标](../服务等级目标/)联系起来。
- **有意识地花费错误预算。** 一个失败的金丝雀会消耗一点[错误预算](../错误预算/)；一个从来不会失败的金丝雀策略可能太宽松了，或者没有在观察正确的信号。
- **从内部用户开始。** 许多组织会先把员工路由到金丝雀上（“吃自己的狗粮”），然后才引入任何外部流量。
- **注意共享的副作用。** 金丝雀会写入真实的数据。一个损坏记录的缺陷不会因为把流量移走而被撤销；把金丝雀与备份和幂等的写入搭配使用。
- **对配置也进行金丝雀发布。** 配置的变化造成了很大一部分的中断。让它们经过与代码一样的分阶段推出过程。

## 已知应用

- Google 的 SRE 工作手册用一章专门讨论金丝雀发布，包括基线比较和指标选择。
- Netflix 和 Google 创建了 Kayenta，一个与 Spinnaker 集成的、开源的自动化金丝雀分析服务。
- Argo Rollouts 和 Flagger 在 Kubernetes 上实现了带有指标分析的分步金丝雀。
- Istio 和其他服务网格支持在版本之间进行加权路由，以实现金丝雀的流量转移。
- AWS CodeDeploy 为 Lambda 函数和 Amazon ECS 服务提供了金丝雀部署配置。

## 相关模式

- [蓝绿部署](../蓝绿部署/)：一次性的切换，带有即时的回滚；常常会先在绿色环境上运行一个金丝雀阶段。
- [滚动部署](../滚动部署/)：按实例数量而不是按经过度量的流量份额增量地进行。
- [a-b-测试](../a-b-测试/)：分配流量，以统计上严谨的方式比较用户的行为，而不是评判运维上的健康状况。
- [流量镜像](../流量镜像/)：把流量复制到新版本上，而完全不暴露给用户；是金丝雀之前一个自然的步骤。
- [功能开关](../功能开关/)：通过为一定百分比的用户启用一个功能，对功能而不是二进制文件进行金丝雀发布。
- [服务等级目标](../服务等级目标/)：提供金丝雀据以作出评判的阈值。
- [错误预算](../错误预算/)：设定一个发布流程可以消耗多少风险。
- [服务网格](../服务网格/)：提供细粒度的加权路由和按版本区分的遥测。

## 参考文献与延伸阅读

- Danilo Sato，“CanaryRelease”，martinfowler.com，2014 年。<https://martinfowler.com/bliki/CanaryRelease.html>
- Alec Warner 和 Štěpán Davidovič，“Canarying Releases”，载于 *The Site Reliability Workbook* 第 16 章，Betsy Beyer、Niall Richard Murphy、David K. Rensin、Kent Kawahara 和 Stephen Thorne（编），O'Reilly，2018 年。<https://sre.google/workbook/canarying-releases/>
- Jez Humble 和 David Farley，*Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*，Addison-Wesley，2010 年。<https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Clare Liguori，“Automating safe, hands-off deployments”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/automating-safe-hands-off-deployments/>
- Kayenta，自动化金丝雀分析，源代码仓库。<https://github.com/spinnaker/kayenta>
- Argo Rollouts 文档。<https://argo-rollouts.readthedocs.io/en/stable/>
- Flagger 文档。<https://docs.flagger.app/>
- Istio 文档，“Traffic Shifting”。<https://istio.io/latest/docs/tasks/traffic-management/traffic-shifting/>
- Microsoft，“Recommendations for safe deployment practices”，Azure Well-Architected Framework。<https://learn.microsoft.com/en-us/azure/well-architected/operational-excellence/safe-deployments>
