---
title: 自动扩缩容
slug: 自动扩缩容
category: cloud
kind: pattern
summary: 在你设定的限制之内，根据被度量的或被预测的需求自动地添加和移除计算容量，使系统保持响应，而不必为闲置的峰值容量付费。
aliases:
  - 自动伸缩
  - 弹性扩展
  - Auto Scaling
  - Elastic Scaling
tags:
  - cloud
  - scalability
  - elasticity
  - cost
  - operations
related:
  - 基于队列的负载均衡
  - 减载
  - 节流
  - 静态稳定性
  - 健康端点监控
  - 计算资源整合
  - 部署标记
  - 十二要素应用
---
# 自动扩缩容

## 概要

[自动扩缩容](https://en.wikipedia.org/wiki/Autoscaling)是一个控制回路，它监视一个诸如 CPU 利用率、请求速率或队列深度之类的信号，把它与一个目标进行比较，并改变运行你的工作负载的实例的数量（或规格）。做得好时，它能在需求上升时让延迟保持平稳，并在需求下降时归还容量。做得草率时，它会来回振荡、反应过迟、扩展一个位于别处的瓶颈，或者悄无声息地推高账单。

## 别名

自动伸缩（Auto Scaling）、弹性扩展（elastic scaling）、弹性（elasticity）。水平自动扩缩容（添加实例）也被称为横向扩展和横向收缩（scaling out and in）；垂直自动扩缩容（更大的实例）则是纵向扩展和纵向收缩（scaling up and down）。

## 意图

持续地、自动地让配置的容量与需求相匹配，使系统以最低的合理成本满足它的性能目标，而不需要人盯着仪表板。

## 问题

一家票务公司运行着一组从一个队列中读取的订单处理工作者。一天中的大部分时间里，4 个工作者就能跟上每秒大约 50 个订单。当一场热门音乐会开售时，需求在一分钟之内跃升到每秒 2,000 个订单，并在那里保持 20 分钟。然后它骤然回落。

团队最初按照峰值来确定规模：全天候 160 个工作者。它们在超过 95% 的时间里都是闲置的，而账单显示了这一点。接下来，他们按照平均值确定规模，并让一位工程师在已公布的开售之前手动进行扩容。这一直有效，直到有一次开售被提前了一个小时而没有人得到通知；队列积压到了 900,000 条消息，订单需要 40 分钟才能确认，而客户在刷新页面之后重复购买了门票。

他们需要的是在一两分钟之内跟随需求的容量，它永远不会降到一个安全的下限之下，也永远不会增长到超过工作者后面的数据库所能承受的程度。

## 背景与制约因素

- **需求是变化的。** 每日周期、每周周期、产品发布、营销活动和事故都会改变负载，有时是可以预测的，有时则不然。
- **容量需要时间才能到位。** 一台新的虚拟机可能需要几分钟；一个现有节点上的容器需要几秒钟；一个冷启动的无服务器函数需要不到一秒再加上初始化时间。参见[冷启动](https://en.wikipedia.org/wiki/Cold_start_(computing))。
- **指标是滞后的。** 利用率是在一个时间窗口上平均的，而当它变高时，用户已经在等待了。
- **过度配置要花钱；配置不足要付出用户的代价。** 正确的平衡取决于你的服务等级目标。
- **振荡很容易发生。** 一个反应过于急切的回路会添加容量，看到利用率下降，然后移除容量，再重新开始。
- **下游的限制不会扩展。** 一个数据库、许可证服务器或第三方 API 配额会限制额外的实例所能达到的效果。
- **实例必须是可丢弃的。** 横向收缩会杀死实例，所以它们不能持有重要的状态。

## 解决方案

把工作负载作为一个由完全相同的、无状态的实例组成的池来运行，位于一个负载均衡器或一个共享队列后面。挑选一个能够跟踪每一个实例所承受的负载的指标，为它设定一个目标值，并让一个控制器调整实例的数量，使指标保持在目标附近。用一个最小值（为了可用性和基线流量）和一个最大值（为了成本和对下游的保护）来限制实例数量。快速地横向扩展，缓慢地横向收缩。为你能预见到的需求添加计划的或预测性的扩缩容。

参与者：

- **工作负载实例**：无状态，启动迅速，报告就绪状态，并优雅地关闭。
- **指标来源**：输出信号，例如 CPU、每个实例每秒的请求数、每个实例的队列积压，或者一个自定义的业务指标。
- **自动扩缩容器（控制器）**：根据指标、目标、边界和最近的历史计算出期望的容量。
- **容量提供者**：实际创建和销毁实例的东西（一个云扩缩容组、一个容器编排器、一个无服务器平台）。
- **负载分发器**：一个把工作分散到现有的任何实例上的负载均衡器或队列。

常见的策略：

- **目标跟踪**：让一个指标保持在一个目标值，例如 60% 的 CPU。通常的默认选择。
- **阶梯扩缩容**：在越过阈值时添加或移除固定的数量。
- **计划扩缩容**：在已知的事件之前提高下限。
- **预测性扩缩容**：根据历史预测需求，并提前配置容量。

## 结构

```mermaid
flowchart LR
    Users[Clients] --> Q[Queue or load balancer]
    Q --> I1[Instance]
    Q --> I2[Instance]
    Q --> I3[Instance]
    I1 & I2 & I3 -->|metrics| M[Metrics source]
    Q -->|backlog| M
    M --> A[Autoscaler]
    A -->|desired count, within min and max| P[Capacity provider]
    P -->|create or drain instances| Q
```

自动扩缩容器是[控制理论](https://en.wikipedia.org/wiki/Control_theory)意义上的一个反馈回路。它读取指标，计算出期望的容量，并请求容量提供者向它收敛。新的实例只有在它们的就绪检查通过之后，才会向负载分发器注册。被选中移除的实例会先被排空，在停止之前完成进行中的工作。这个回路每 15 到 60 秒重复一次，并带有稳定化规则，使一个有噪声的样本不会让整个集群发生变动。

## 示例

大多数团队使用一个平台的自动扩缩容器，而不是自己编写一个，但这个逻辑值得一看，因为你仍然要选择指标、目标和边界。这个 TypeScript 控制器根据每个工作者的积压来确定一个队列工作者池的规模，这是最能跟踪队列驱动负载的指标。它使用了 Kubernetes 的 Horizontal Pod Autoscaler 所记录的比例规则（期望值等于当前值乘以观测值除以目标值），立即进行横向扩展，并且只会收缩到在一个稳定化窗口期间看到的最高建议值。

```typescript
export interface ScalingPolicy {
  minWorkers: number;
  maxWorkers: number;          // set from what the database can sustain, not from the budget alone
  targetBacklogPerWorker: number;
  tolerance: number;           // ignore changes within this ratio, for example 0.1
  maxScaleOutStep: number;     // at most this many new workers per decision
  scaleInWindowMs: number;     // remember recommendations this long before shrinking
}

export interface PoolMetrics {
  readyWorkers: number;
  queueBacklog: number;
}

export class BacklogAutoscaler {
  private recommendations: { at: number; desired: number }[] = [];

  constructor(private readonly policy: ScalingPolicy, private readonly now: () => number = Date.now) {}

  decide(metrics: PoolMetrics): number {
    const { minWorkers, maxWorkers, targetBacklogPerWorker, tolerance, maxScaleOutStep } = this.policy;
    const current = Math.max(metrics.readyWorkers, 1);
    const perWorker = metrics.queueBacklog / current;
    const ratio = perWorker / targetBacklogPerWorker;

    let raw = Math.abs(ratio - 1) <= tolerance ? metrics.readyWorkers : Math.ceil(current * ratio);
    raw = Math.min(raw, metrics.readyWorkers + maxScaleOutStep);
    const desired = clamp(raw, minWorkers, maxWorkers);

    const t = this.now();
    this.recommendations.push({ at: t, desired });
    this.recommendations = this.recommendations.filter((r) => t - r.at <= this.policy.scaleInWindowMs);

    if (desired >= metrics.readyWorkers) return desired;           // scale out (or hold) right away
    return Math.max(...this.recommendations.map((r) => r.desired)); // scale in conservatively
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
```

控制器按照一个定时器运行，读取指标，并向平台请求一个新的规模。回路中的错误会让容量保持原样；一个失败的自动扩缩容器应当以静态的方式失败。

```typescript
export interface WorkerPlatform {
  readyWorkerCount(): Promise<number>;
  setDesiredWorkers(count: number): Promise<void>;
}
export interface QueueStats {
  approximateBacklog(queue: string): Promise<number>;
}

export function startAutoscaling(platform: WorkerPlatform, stats: QueueStats, autoscaler: BacklogAutoscaler, intervalMs = 30_000) {
  let lastDesired: number | undefined;
  const tick = async () => {
    try {
      const [readyWorkers, queueBacklog] = await Promise.all([platform.readyWorkerCount(), stats.approximateBacklog("orders")]);
      const desired = autoscaler.decide({ readyWorkers, queueBacklog });
      if (desired !== lastDesired) {
        console.info(JSON.stringify({ event: "autoscale", readyWorkers, queueBacklog, desired }));
        await platform.setDesiredWorkers(desired);
        lastDesired = desired;
      }
    } catch (error) {
      console.error(JSON.stringify({ event: "autoscale-error", message: String(error) }));
    }
  };
  const handle = setInterval(() => void tick(), intervalMs);
  return () => clearInterval(handle);
}

const autoscaler = new BacklogAutoscaler({
  minWorkers: 4,
  maxWorkers: 120,
  targetBacklogPerWorker: 500,
  tolerance: 0.1,
  maxScaleOutStep: 40,
  scaleInWindowMs: 5 * 60_000,
});
```

工作者也有它们自己要履行的那部分约定：它们必须在被横向收缩时干净地停止。在收到 `SIGTERM` 时，一个工作者会停止接收新的消息，完成或释放当前的消息，并在平台的宽限期结束之前退出。

```typescript
export async function runWorker(receive: () => Promise<{ body: string; ack(): Promise<void>; release(): Promise<void> } | undefined>, handle: (body: string) => Promise<void>) {
  let stopping = false;
  process.once("SIGTERM", () => { stopping = true; });

  while (!stopping) {
    const message = await receive(); // long-polls, returns undefined after a few seconds of silence
    if (!message) continue;
    try {
      await handle(message.body);
      await message.ack();
    } catch {
      await message.release(); // another worker will pick it up
    }
  }
}
```

## 何时使用

- 负载在几个小时或几天之内以一个有意义的倍数变化，而一直为峰值容量付费是一种浪费。
- 尖峰是不可预测的，而人无法足够快地或足够可靠地作出反应。
- 工作负载是无状态的，或者它的状态存在于一个后端服务中，所以实例可以来来去去。
- 工作通过一个队列到达，在那里积压给了你一个干净的、领先的信号。
- 你运行着许多服务，而为它们中的每一个进行手动容量管理无法随着你的团队扩展。

## 何时不使用

- 负载平稳而可预测；一个固定的、精心选择的规模更简单，推理起来也更便宜。
- 瓶颈是一个共享的依赖（一个单一的数据库、一个有速率限制的合作伙伴 API），更多的实例只会更猛烈地冲击它。
- 实例持有重要的内存状态，或者需要好几分钟来预热，所以新的容量会在尖峰结束之后才到达。
- 尖峰只持续几秒钟；扩缩容无法及时作出反应，所以用[基于队列的负载均衡](../基于队列的负载均衡/)吸收它们，或者用[减载](../减载/)拒绝多余的部分。
- 你有硬性的成本上限，却没有一个可靠的最大值；一个处于攻击或缺陷之下的自动扩缩容器会花光它被允许花的所有钱。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 大致按照需求的比例为容量付费 | 在事后才作出反应；比启动时间更快的尖峰仍然会造成伤害 |
| 在无需人工操作的情况下处理计划外的尖峰 | 糟糕的指标或目标会导致振荡或长期的配置不足 |
| 作为副作用替换失败的实例 | 可能会放大失败，横向扩展一场重试风暴或一次糟糕的部署 |
| 把团队从为每一个服务进行手动容量规划中解放出来 | 需要无状态的、启动迅速的、能够优雅停止的实例 |
| 可以与针对已知事件的计划和预测性策略一起工作 | 下游系统可能不会随着你一起扩展，从而转移了瓶颈 |

核心矛盾在于响应性与稳定性之间。一个对每一次变动都作出反应的回路能让延迟保持在低水平，但会来回摆动、频繁更替实例，并在启动开销上花钱。一个有着长窗口和大容差的回路是平静的，但会迟迟才迎上一个尖峰。可行的折中方案是不对称的：基于一个领先的指标快速地横向扩展，在一个稳定化窗口之后缓慢地横向收缩，并保持一个足够高的下限，以在容量到位期间吸收一个尖峰的最初几分钟。这项工程选择就是有意识地应用[迟滞](https://en.wikipedia.org/wiki/Hysteresis)。

## 实现要点

- **挑选一个领先的指标。** 对于计算密集型的 Web 服务器，CPU 是一个不错的默认选择。对于队列消费者，使用每个实例的积压或者估计的排空时间。对于 I/O 密集型的服务，每个实例进行中的请求数常常胜过 CPU。
- **根据下游的限制设定最大值。** 算出数据库连接池、合作伙伴配额和许可证所允许的实例数量。然后无论如何都要在你这一侧用[节流](../节流/)保护那些依赖。
- **扩缩容不是过载保护。** 在容量到位期间，你仍然需要[减载](../减载/)或[限流](../限流/)来让你现有的实例保持健康。
- **让就绪状态保持诚实。** 实例只有在缓存已经预热、连接已经打开之后，才能通过[健康端点监控](../健康端点监控/)的就绪检查，否则负载均衡器会把流量发送给无法提供服务的实例。
- **在横向收缩时进行排空。** 处理 `SIGTERM`，从负载均衡器注销，完成进行中的工作，并在宽限期之内退出。
- **不要在一次中断期间依赖扩缩容。** 如果启动实例的控制平面受损了，一个需要新实例才能存活下来的设计就会失败。[静态稳定性](../静态稳定性/)主张保持足够的已经在运行的容量。
- **也要扩展平台。** 容器自动扩缩容器添加 Pod；一个集群自动扩缩容器为它们添加可以落脚的节点。两者都要调整，因为当节点已满时，Pod 的扩缩容会停滞。
- **留意对糟糕部署的放大。** 一次让每一个请求都变慢的发布会提高 CPU，并触发对这个坏掉的版本的横向扩展。在部署事件旁边对扩缩容事件发出告警。
- **用负载进行测试。** 在一个预发布环境中重放一个具有生产环境形态的负载爬升，并观察系统需要多长时间才能达到稳态。

## 已知应用

- Amazon EC2 Auto Scaling，带有目标跟踪、阶梯、计划和预测性策略。
- Azure 虚拟机规模集和 Azure Monitor 自动缩放；Azure App Service 自动缩放规则。
- Google Compute Engine 托管实例组自动扩缩容。
- Kubernetes Horizontal Pod Autoscaler、Vertical Pod Autoscaler 和 Cluster Autoscaler。
- KEDA（Kubernetes 事件驱动自动扩缩容），它基于队列长度和其他事件源进行扩缩容，包括缩减到零。
- 诸如 AWS Lambda、Azure Functions 和 Google Cloud Run 之类的无服务器平台，它们按请求或按事件进行扩缩容，而无需显式的策略。

## 相关模式

- [基于队列的负载均衡](../基于队列的负载均衡/)：缓冲突发，使自动扩缩容器有时间作出反应，并提供积压信号。
- [减载](../减载/)：立即拒绝多余的工作；自动扩缩容在几分钟之后修复容量。你两者都需要。
- [节流](../节流/)：在当前的容量之内限制消耗，并保护下游系统免受一个横向扩展后的集群的冲击。
- [静态稳定性](../静态稳定性/)：保持足够的已配置容量，使系统在扩缩容本身不可用时也能存活下来。
- [健康端点监控](../健康端点监控/)：就绪和存活检查决定了新的实例何时接收流量，以及失败的实例何时被替换。
- [计算资源整合](../计算资源整合/)：密集地打包工作负载，这与你如何扩展以及扩展什么相互影响。
- [部署标记](../部署标记/)：当一个单独的部署达到它的极限时，通过添加系统的整个副本来进行扩展。
- [十二要素应用](../十二要素应用/)：它的无状态进程和易处理性要素是安全地横向扩展和收缩的先决条件。

## 参考文献与延伸阅读

- Microsoft，“Autoscaling”，Azure 架构中心最佳实践。<https://learn.microsoft.com/en-us/azure/architecture/best-practices/auto-scaling>
- Kubernetes 文档，“Horizontal Pod Autoscaling”。<https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/>
- Amazon Web Services，“Target tracking scaling policies for Amazon EC2 Auto Scaling”，Amazon EC2 Auto Scaling 用户指南。<https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-scaling-target-tracking.html>
- Kubernetes，Cluster Autoscaler，kubernetes/autoscaler 仓库。<https://github.com/kubernetes/autoscaler/tree/master/cluster-autoscaler>
- KEDA，Kubernetes Event-driven Autoscaling。<https://keda.sh/>
- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 21 章“Handling Overload”。<https://sre.google/sre-book/handling-overload/>
- Adam Wiggins，“The Twelve-Factor App”，2011 年。<https://12factor.net/>
- Wikipedia，“Autoscaling”。<https://en.wikipedia.org/wiki/Autoscaling>
