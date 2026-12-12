---
title: 混沌工程
slug: 混沌工程
category: testing
kind: pattern
summary: 进行谨慎的、受控的实验，把真实世界中的故障注入一个运行中的系统，以弄清它是否真的能承受住这些故障，赶在一次宕机替你弄清之前。
aliases:
  - 混沌测试
  - 弹性实验
  - Chaos Testing
  - Resilience Experimentation
tags:
  - resilience
  - production-testing
  - fault-injection
  - site-reliability-engineering
related:
  - 演练日
  - 服务等级目标
  - 断路器
  - 回退
  - 超时
  - 优雅降级
  - 服务虚拟化
  - 金丝雀发布
---
# 混沌工程

## 概要

混沌工程是一门在系统上进行实验，以建立对它能够在生产环境中承受动荡条件的信心的学科。你用可衡量的术语定义“正常”是什么样子，提出一个假设：在某种故障发生时，正常状态将会持续，然后把那个故障注入真实系统的一个小的、受控的切片中，并寻找差异。一处差异就是你按照自己的时间表、而不是在凌晨 3 点发现的一个弱点。

## 别名

混沌测试（chaos testing）、弹性实验（resilience experimentation），以及（对于有意破坏东西这项更狭窄的技术而言的）[故障注入](https://en.wikipedia.org/wiki/Fault_injection)。这项实践得名于 Netflix，而 Netflix 普及了诸如 Chaos Monkey 之类的个别工具，这些工具有时会被误认为是这门学科的全部。

## 意图

通过观察真实系统在逼真的故障下如何表现，同时限制对用户的影响，来让系统性的弱点（缺失的超时、未经测试的回退、隐藏的依赖、重试风暴、容量悬崖）浮出水面。

## 问题

你的店面已经做到了弹性文献所推荐的一切。产品页面通过一个带有[超时](../超时/)和[回退](../回退/)的[断路器](../断路器/)来调用推荐服务，回退会显示畅销商品，而不是个性化的推荐。代码经过了评审，单元测试通过了，而一个带有模拟的缓慢依赖的集成测试确认了回退会被触发。

然后推荐服务在生产环境中真的降级了。结果发现，代码中的超时是 800 毫秒，但一个服务网格边车会把超时的调用重试三次，所以每一个页面都要等待远超三秒钟。断路器从未打开，因为边车掩盖了失败。回退从一个缓存中读取畅销商品，而结果发现，这个缓存正是由推荐服务本身预热的。页面延迟攀升，Web 层的线程池饱和，而共享那个线程池的结账功能也随之宕机。

每一个单独的组件都按照设计运行。失败存在于它们之间的交互中、存在于代码之外的配置中，以及存在于一个没有人在图上画出来的依赖中。没有任何一个隔离运行的测试能够发现它，因为失败的是在真实流量下、在真实环境中作为一个整体的系统。

## 背景与制约因素

- **复杂系统以涌现的方式失败。** 在一个分布式系统中，行为取决于服务、基础设施、配置和负载之间的相互作用。一次只对一个组件进行推理会遗漏这一点。
- **生产环境是不同的。** 生产环境中的流量组合、数据量、网络拓扑、边车和自动扩缩容策略很少与预发布环境相匹配。
- **实验是有代价的。** 向一个在线的系统注入故障有对真实用户造成影响的风险，而这种风险必须被限定。
- **信心需要证据。** “我们有一个回退”是一种信念；“我们对 5% 的流量切断了推荐，而转化率没有变化”是证据。
- **组织会抗拒有意地破坏东西。** 没有信任、防护措施和领导层的支持，实验会在第一次受到惊吓之后被取消。
- **故障越早被发现越廉价。** 在一次有工程师在旁观察的、计划好的实验中发现的一个弱点，代价远远低于在一次高峰流量事故中发现的同一个弱点。

## 解决方案

把弹性当作一个经验性的问题，并用[科学方法](https://en.wikipedia.org/wiki/Scientific_method)来回答它。《混沌工程原则》（Principles of Chaos Engineering）描述了这个循环：

1. **定义稳态**，即一个反映用户体验的可衡量的输出，例如每分钟订单数、成功结账率或 p99 页面延迟。优先使用业务层面的指标，而不是 CPU 图表。
2. **提出假设**：稳态将在一个对照组和一个实验组中都持续下去。
3. **引入变量**，它们反映真实世界中的事件：实例终止、增加的延迟、丢弃的数据包、一个返回错误的依赖、一个区域陷入黑暗、一次时钟偏移、一个已满的磁盘。
4. **尝试推翻假设**，通过把实验组与对照组进行比较。

这项实践增加了一些防护措施，让这个循环足够安全，可以在真实系统上运行：

- **最小化爆炸半径。** 从一小部分流量、一个实例或内部用户开始，只在信心增长时才扩大范围。
- **预先定义中止条件。** 如果一个与你的[服务等级目标](../服务等级目标/)相关联的错误率或延迟限制被突破，就立即并自动地停止注入。
- **最终在生产环境中运行。** 从预发布环境开始，以排除明显的问题，但要认识到，最有价值的发现来自真实的环境。
- **自动化并重复。** 一次性的实验会随着系统的变化而过时。持续的实验能捕获弹性方面的回归，就像测试捕获行为方面的回归一样。

参与者有：

- **实验定义**：假设、稳态指标、故障、目标范围、持续时间和中止条件。
- **故障注入器**：导致故障的机制，位于基础设施层面（终止实例、增加网络延迟）或应用程序层面（一个延迟或让调用失败的、请求范围的钩子）。
- **稳态探针**：查询对照组和实验组的指标。
- **实验控制器**：启动故障、观察探针、在突破时中止、在结束时停止故障，并记录结果。
- **人**：设计实验、观察实验，并把发现转化为修复的团队。

## 结构

```mermaid
sequenceDiagram
    participant C as Experiment controller
    participant M as Metrics
    participant F as Fault injector
    participant S as Production system
    C->>M: Measure steady state (control and experiment groups)
    C->>F: Enable fault for experiment group only
    F->>S: Inject latency or errors in a small slice
    loop Every few seconds until duration ends
        C->>M: Compare experiment group to control
        alt Abort condition breached
            C->>F: Disable fault immediately
        end
    end
    C->>F: Disable fault
    C->>C: Record result, confirm or refute hypothesis
```

控制器从不信任单个快照。它把实验组与一个在同一时间从同样的流量中抽取的对照组进行比较，以免把每天正常的低谷误认为是故障的影响。故障总是可逆的，并且总是有范围限定的，而中止路径会在实验运行之前就经过测试。

## 示例

基础设施层面的故障（终止实例、增加网络延迟）通常由平台工具注入，并在配置中描述。这里展示的应用程序侧的部分是一个请求范围的故障钩子，它让你可以精确地瞄准一批流量，再加上一个小的控制器，它运行一个带有自动中止的实验。

```typescript
export type Fault =
  | { kind: "latency"; dependency: string; delayMs: number }
  | { kind: "error"; dependency: string; status: number };

export interface ActiveExperiment {
  id: string;
  fault: Fault;
  cohortPercent: number; // share of requests in the experiment group
  endsAt: number;
}

// Shared registry, updated by the controller (for example through a config service).
export const faultRegistry = { active: undefined as ActiveExperiment | undefined };

function inCohort(requestId: string, percent: number): boolean {
  let hash = 0;
  for (const ch of requestId) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return hash % 10_000 < percent * 100;
}

export class FaultInjectedError extends Error {
  constructor(public readonly status: number, dependency: string) {
    super(`chaos experiment: injected ${status} for ${dependency}`);
  }
}

// Wraps every outbound call to a named dependency.
export async function withFaults<T>(dependency: string, requestId: string, call: () => Promise<T>): Promise<T> {
  const exp = faultRegistry.active;
  if (exp && exp.fault.dependency === dependency && Date.now() < exp.endsAt && inCohort(requestId, exp.cohortPercent)) {
    const { fault } = exp;
    if (fault.kind === "error") throw new FaultInjectedError(fault.status, dependency);
    const delayMs = fault.delayMs;
    await new Promise((r) => setTimeout(r, delayMs));
  }
  return call();
}
```

产品页面在它的真实调用周围使用这个钩子。其他一切都没有改变，所以实验演练的是与生产环境中相同的超时、断路器和回退。

```typescript
interface Product { sku: string; name: string }

async function recommendationsFor(customerId: string, requestId: string): Promise<Product[]> {
  try {
    return await withFaults("recommendations", requestId, async () => {
      const res = await fetch(`https://recs.internal.example.com/v1/customers/${customerId}/picks`, {
        signal: AbortSignal.timeout(800),
      });
      if (!res.ok) throw new Error(`recommendations returned ${res.status}`);
      return (await res.json()) as Product[];
    });
  } catch {
    return bestSellersFromLocalCache(); // fallback that must not depend on recommendations
  }
}

declare function bestSellersFromLocalCache(): Product[];
```

控制器把假设变成了代码：比较各批次之间的结账成功率，当实验组比对照组低出超过一个商定的幅度时中止。

```typescript
interface CohortMetrics { checkoutSuccessRate: number; p99LatencyMs: number; requests: number }

interface MetricsProbe {
  sample(experimentId: string, windowSeconds: number): Promise<{ control: CohortMetrics; experiment: CohortMetrics }>;
}

interface ExperimentPlan {
  id: string;
  hypothesis: string;
  fault: Fault;
  cohortPercent: number;
  durationMs: number;
  maxSuccessRateDrop: number; // abort if experiment is this far below control, for example 0.01
  maxP99LatencyMs: number;
  minRequests: number;        // do not judge on too little traffic
}

type Outcome = "hypothesis-held" | "hypothesis-refuted" | "aborted";

export async function runExperiment(plan: ExperimentPlan, probe: MetricsProbe, log = console.log): Promise<Outcome> {
  const endsAt = Date.now() + plan.durationMs;
  faultRegistry.active = { id: plan.id, fault: plan.fault, cohortPercent: plan.cohortPercent, endsAt };
  log(`[${plan.id}] started: ${plan.hypothesis}`);
  let worstDrop = 0;
  try {
    while (Date.now() < endsAt) {
      await new Promise((r) => setTimeout(r, 10_000));
      const { control, experiment } = await probe.sample(plan.id, 60);
      if (experiment.requests < plan.minRequests) continue;
      const drop = control.checkoutSuccessRate - experiment.checkoutSuccessRate;
      worstDrop = Math.max(worstDrop, drop);
      log(`[${plan.id}] drop=${drop.toFixed(4)} p99=${experiment.p99LatencyMs}ms`);
      // Abort early on a clear breach; a smaller drop just refutes the hypothesis.
      if (drop > plan.maxSuccessRateDrop * 2 || experiment.p99LatencyMs > plan.maxP99LatencyMs) {
        log(`[${plan.id}] abort condition breached, stopping`);
        return "aborted";
      }
    }
    return worstDrop > plan.maxSuccessRateDrop ? "hypothesis-refuted" : "hypothesis-held";
  } finally {
    faultRegistry.active = undefined; // always remove the fault, whatever happened
    log(`[${plan.id}] fault removed`);
  }
}

const outcome = await runExperiment(
  {
    id: "recs-latency-2026-12",
    hypothesis: "Checkout success is unaffected when recommendations add 3 s of latency for 2% of requests",
    fault: { kind: "latency", dependency: "recommendations", delayMs: 3_000 },
    cohortPercent: 2,
    durationMs: 15 * 60_000,
    maxSuccessRateDrop: 0.005,
    maxP99LatencyMs: 2_500,
    minRequests: 500,
  },
  prometheusProbe,
);
console.log(outcome);

declare const prometheusProbe: MetricsProbe;
```

针对问题部分中的那个店面运行，这个实验会在一分钟之内中止：实验批次的 p99 延迟会远远跳过 2.5 秒，因为边车的重试让延迟成倍增加。这是一次成功的实验。它在影响 2% 的流量不到一分钟的情况下找到了弱点，并准确地告诉了你要修复什么：让网格的重试策略与应用程序的超时保持一致，并给回退一个不依赖于它所替代的那个服务的缓存。

## 何时使用

- 你的系统足够分布式，以至于失败会从你无法逐个组件进行推理的交互中涌现出来。
- 你已经构建了弹性机制（超时、断路器、回退、故障转移、自动扩缩容），并想要它们在真实环境中有效的证据。
- 你有良好的可观测性：反映用户体验的指标，并且经过细分，使你可以近乎实时地比较各个批次。
- 你有一段显示同类失败反复出现的事故历史，并且你想在下一次失败找到你之前先找到它。
- 你正在为一次已知的压力事件（一次销售高峰、一次区域迁移）做准备，并想要演练你所担心的那些失败模式。
- 你的组织已经在实践[演练日](../演练日/)演习，并希望让学习变得持续和自动化。

## 何时不使用

- 当你已经知道系统会崩溃时。先修复已知的弱点；一个证实了每个人都预料到的事情的实验什么也教不了，还会伤害用户。
- 当你无法衡量稳态时。没有面向用户的指标和批次比较，你就是在破坏东西而学不到任何东西。
- 当你没有一种快速的、经过测试的方式来停止故障时。一个你无法在几秒钟之内移除的故障是一次事故，而不是一次实验。
- 对于一个只有少数几个依赖的小型单体应用，在那里使用[服务虚拟化](../服务虚拟化/)的普通集成测试就能覆盖重要的失败模式。
- 在安全关键或受到严格监管的生产环境中，在那里任何被诱发的降级都是不可接受的，除非实验设计和审批明确地考虑到了这一点。
- 当团队或组织不支持它时。一次让另一个团队的值班工程师感到意外的首次实验，可能会终结整个计划。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 找到组件测试无法发现的系统性弱点 | 有意地冒着对真实用户造成影响的风险，无论范围有多小 |
| 产生关于弹性的证据，而不是假设 | 需要成熟的可观测性和批次层面的指标 |
| 演练那些否则只会在事故中运行的回退和故障转移路径 | 需要工具、防护措施和工程时间来设计好的实验 |
| 让团队熟悉失败，从而改进事故响应 | 如果引入得不够谨慎，可能会造成组织上的摩擦和恐惧 |
| 持续的实验能捕获弹性方面的回归 | 一个成立的假设只能证明这个故障在这个规模下、在今天是可以挺过去的 |

核心矛盾在于学习与风险之间。最有价值的实验在生产环境中、以逼真的规模、用逼真的故障来运行，而这恰恰是它们可能造成最大伤害的地方。混沌工程用小的爆炸半径、自动化的中止条件、对照组比较以及逐步扩大的范围来化解这个矛盾，使你能用一小份明确的、经过商定的风险换取大量的学习。如果你无法让风险变得很小并且明确，就先不要运行这个实验。

## 实现要点

- **从已知的事故开始。** 重现一类曾经伤害过你的故障，确认修复是有效的，然后再转向你从未见过的故障。
- **公布实验。** 公布什么在运行、在哪里运行以及何时运行，并在仪表盘上进行标注。值班工程师永远不应当把一次实验误认为是一次事故，反之亦然。
- **先测试中止路径。** 在预发布环境中有意地触发中止条件，并测量故障需要多长时间才会消失。
- **当你需要精细控制时，优先按批次而不是按整台主机来瞄准。** 以一个稳定的请求或用户标识符为键的请求级注入，能给出精确的爆炸半径和干净的对照组。
- **尊重错误预算。** 把中止阈值与你的[服务等级目标](../服务等级目标/)关联起来，并在错误预算即将耗尽时暂停实验。
- **在不活跃时让故障代码远离热路径。** 钩子应当是一项廉价的检查，除非有一个实验处于活跃状态，否则它什么也不做，并且应当无法从你的控制平面之外激活它。
- **区分相邻的概念。** 一次[演练日](../演练日/)是一次按计划进行、以人为中心的演习，它常常会使用混沌工具；混沌工程是持续的、由假设驱动的实践。[服务虚拟化](../服务虚拟化/)在一个测试环境中向一个依赖模拟注入故障，这更廉价、更安全，却无法揭示只在生产环境中才会出现的交互。负载测试问的是系统能承受多少流量；混沌工程问的是当它的某些部分坏掉时会发生什么。
- **把发现反馈到待办事项中。** 一个推翻了它的假设的实验，只有在有人修复了弱点并重新运行实验加以确认时，才是有价值的。

## 已知应用

- Netflix 创造了随机终止生产实例的 Chaos Monkey，后来又构建了 Simian Army 和混沌自动化平台（ChAP），用于有针对性的、基于批次的实验。
- Amazon Web Services 提供了 AWS Fault Injection Service，用于针对 AWS 资源运行受控的实验。
- Microsoft 提供了 Azure Chaos Studio，用于针对 Azure 资源和虚拟机进行故障实验。
- Gremlin 提供了一个商业化的混沌工程平台；Chaos Mesh 和 LitmusChaos 是面向 Kubernetes 的开源云原生计算基金会项目。
- Google 的灾难恢复测试（DiRT）计划在整个公司范围内进行大规模的故障演习。

## 相关模式

- [演练日](../演练日/)：一次计划好的、针对失败响应的团队演习；混沌工程是它背后持续的、实验性的实践。
- [服务等级目标](../服务等级目标/)：定义稳态和中止阈值。
- [断路器](../断路器/)：实验的一个常见对象；混沌工程验证它会在应当跳闸的时候跳闸。
- [回退](../回退/)：实验检查回退是否真的有效，并且没有共享那个正在失败的依赖。
- [超时](../超时/)：延迟注入是对跨越多个层次的超时配置最直接的测试。
- [优雅降级](../优雅降级/)：一个设计良好的系统在混沌工程所注入的故障下所表现出的行为。
- [服务虚拟化](../服务虚拟化/)：在测试中向模拟的依赖注入故障，是一种更廉价、更安全的补充。
- [金丝雀发布](../金丝雀发布/)：共享了把一小批用户暴露给变化、并将其与一个对照组进行比较的思想。

## 参考文献与延伸阅读

- Ali Basiri、Niosha Behnam、Ruud de Rooij、Lorin Hochstein、Luke Kosewski、Justin Reynolds 和 Casey Rosenthal，“Chaos Engineering”，*IEEE Software*，第 33 卷，第 3 期，2016 年。
- “Principles of Chaos Engineering”。<https://principlesofchaos.org/>
- Casey Rosenthal 和 Nora Jones，*Chaos Engineering: System Resiliency in Practice*，O'Reilly，2020 年。
- Jesse Robbins、Kripa Krishnan、John Allspaw 和 Tom Limoncelli，“Resilience Engineering: Learning to Embrace Failure”，*ACM Queue*，第 10 卷，第 9 期，2012 年。
- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Netflix，Chaos Monkey 文档。<https://netflix.github.io/chaosmonkey/>
- Microsoft，“What is Azure Chaos Studio?”，Microsoft Learn。<https://learn.microsoft.com/en-us/azure/chaos-studio/chaos-studio-overview>
- Wikipedia，“Chaos engineering”。<https://en.wikipedia.org/wiki/Chaos_engineering>
