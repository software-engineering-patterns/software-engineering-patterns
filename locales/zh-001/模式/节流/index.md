---
title: 节流
slug: 节流
category: resilience
kind: pattern
summary: 观察系统的负载有多重，并相应地调节你所接受的工作，在容量耗尽之前放慢、推迟、降级或拒绝较低优先级的工作。
aliases:
  - 自适应节流
  - 感知负载的节流
  - Adaptive throttling
  - Load-aware throttling
tags:
  - fault-tolerance
  - overload
  - traffic-management
  - multi-tenancy
related:
  - 限流
  - 减载
  - 背压
  - 优雅降级
  - 基于队列的负载均衡
  - 优先级队列
  - 带抖动的指数退避
  - 舱壁
---
# 节流

## 概要

节流根据一个系统此刻的负载有多重来调节它所接受的工作量。当资源使用率攀升到接近一个限制时，系统会放慢接收：它会推迟后台作业，关闭昂贵的可选功能，把低优先级的请求排队，并最终拒绝其中一些，同时继续为最重要的工作提供服务。与强制执行一个固定的每客户端契约的[限流](../限流/)不同，节流是一个由系统自身健康状况驱动的反馈回路。

## 别名

自适应节流（Adaptive throttling）、感知负载的节流（load-aware throttling）。这个词在业界被宽泛地使用：有些产品把固定的每客户端限制称为“节流”（Amazon API Gateway 就是这样），而网络工程师用[带宽节流](https://en.wikipedia.org/wiki/Bandwidth_throttling)来指刻意的速度上限。在本目录中，节流指的是基于当前容量的调节，而固定的每客户端配额则是[限流](../限流/)。

## 意图

在不断上升的或尖峰式的需求之下，让一个系统保持在它安全的运行容量之内，使它继续兑现它对关键工作的承诺，方法是以一种受控的、有优先级的方式舍弃不那么重要的工作，而不是让一切同时降级。

## 问题

你的排班平台让诊所可以预约。它从同一个集群和数据库中提供三种工作：患者预约和取消预约、员工在许多医生之间进行可用性搜索，以及诊所也可以按需触发的夜间 CSV 导出。

在流感季节的第一个星期一，到早上 8 点时预约流量增加到了三倍。每一位诊所管理员也都打开了仪表板，而它会运行繁重的可用性搜索，并且有几家大型连锁诊所触发了完整的导出，以核对它们的周末数据。每一个请求都是合法的，也没有任何单一的客户端超出它的速率限制。然而，它们加在一起把数据库连接池推到了 100%，并把查询延迟从 20 毫秒推到了 2 秒。预约请求现在与其他一切一起超时了。

一个速率限制本来是帮不上忙的：每一个客户端都保持在它的配额之内。增加服务器需要几分钟，并且对数据库毫无作用。所缺少的是一种机制，它能注意到系统接近了它的极限，并有意地决定：导出可以等一个小时，搜索可以返回略微陈旧的缓存结果，而预约则得到剩下的所有容量。

## 背景与制约因素

- **容量是有限的，并且变化缓慢。** 自动扩缩容需要几分钟；数据库在一次事故期间常常根本无法扩展。
- **并非所有的工作都同样有价值。** 一次预约关系到收入和患者护理；一次导出可以稍后再运行。
- **需求是相关的。** 尖峰来自共同的原因（季节、一封营销邮件、星期一早上），所以每一个客户端都会同时出现尖峰。
- **过载是非线性的。** 越过一个饱和点之后，队列会增长，延迟会爆炸，而吞吐量会下降。保持在略低于限制的位置，远远好过略微越过它。
- **信号是滞后的。** 利用率和延迟的测量值是事后才到达的，所以控制回路必须避免振荡。
- **客户端需要合作。** 被拒绝或被推迟的工作应当稍后再回来，而不是立即回来。

## 解决方案

测量那些真正限制系统的资源，把它们转换为一个压力等级，并把每一个压力等级映射到一组按从最不痛苦到最痛苦排序的节流动作上。

典型的信号：

- 瓶颈的利用率：连接池、CPU、内存、队列深度、事件循环延迟。
- 关键路径的延迟，与它的服务水平目标进行比较。
- 下游的信号，例如来自你所调用的一个依赖的 `429` 或 `503` 响应。

典型的动作，按逐步升级的顺序：

1. **推迟**后台和批处理工作：暂停调度器，放慢队列消费者，延后导出。
2. **降级**可选功能：提供缓存的或近似的结果，跳过推荐，减小页面大小。参见[优雅降级](../优雅降级/)。
3. **延迟**较低优先级的请求，用一个较短的边界把它们排队。
4. **拒绝**较低优先级的请求，返回 `503 Service Unavailable` 或 `429` 以及一个 `Retry-After`，同时让关键的请求继续流动。

参与者有：

- **监视器**：对资源信号进行采样。
- **控制器**：把信号转换为一个压力等级，并带有迟滞，使它不会来回摆动。
- **优先级分类器**：为每一个请求或作业打上标签（关键、普通、后台）。
- **节流器**：针对当前的等级和优先级应用相应动作的准入点。
- **客户端**：遵守 `Retry-After` 并进行退避。

节流也可以在客户端一侧运行。Google 的《Site Reliability Engineering》一书描述了自适应节流，在其中每一个客户端追踪它发送了多少请求、后端接受了多少，并在这个比例显示后端正在拒绝工作时开始在本地进行拒绝。这让被拒绝的请求甚至不会到达网络。

## 结构

```mermaid
flowchart TB
    M[Monitors: pool utilization, p95 latency, queue depth] --> C[Controller with hysteresis]
    C -->|level| T{Throttle}
    R[Incoming request or job] --> K[Priority classifier]
    K --> T
    T -->|normal| A[Admit]
    T -->|elevated| D[Defer background, degrade optional features]
    T -->|high| Q[Queue or refuse normal priority]
    T -->|critical| X[Admit critical only, refuse the rest with 503]
```

控制器持续地把测量值转换为少数几个压力等级之一。每一个请求都会经过节流器，它查看当前的等级和请求的优先级，并决定是准入它、准入一个降级的版本、推迟它，还是拒绝它。随着压力下降，控制器每次退回一个等级，等待系统保持健康之后才恢复每一类工作。

## 示例

控制器读取瓶颈信号，计算一个压力等级，并且只在一段冷却期之后才降级，以避免来回摆动。

```typescript
export type Pressure = "normal" | "elevated" | "high" | "critical";
export type Priority = "critical" | "normal" | "background";

const LEVELS: Pressure[] = ["normal", "elevated", "high", "critical"];

export interface Signals {
  dbPoolUtilization: number; // 0..1
  p95LatencyMs: number;
}

export class ThrottleController {
  private level: Pressure = "normal";
  private lastRaisedAt = 0;

  constructor(
    private readonly readSignals: () => Signals,
    private readonly latencyObjectiveMs: number,
    private readonly stepDownAfterMs = 30_000,
    private readonly now: () => number = Date.now,
  ) {}

  get current(): Pressure {
    return this.level;
  }

  /** Call on a short interval, for example every second. */
  evaluate(): Pressure {
    const { dbPoolUtilization, p95LatencyMs } = this.readSignals();
    const latencyRatio = p95LatencyMs / this.latencyObjectiveMs;
    const target: Pressure =
      dbPoolUtilization > 0.95 || latencyRatio > 3 ? "critical"
      : dbPoolUtilization > 0.85 || latencyRatio > 1.5 ? "high"
      : dbPoolUtilization > 0.7 || latencyRatio > 1 ? "elevated"
      : "normal";

    const currentIndex = LEVELS.indexOf(this.level);
    const targetIndex = LEVELS.indexOf(target);
    if (targetIndex > currentIndex) {
      this.level = target; // escalate immediately
      this.lastRaisedAt = this.now();
    } else if (targetIndex < currentIndex && this.now() - this.lastRaisedAt >= this.stepDownAfterMs) {
      this.level = LEVELS[currentIndex - 1]; // recover one step at a time
      this.lastRaisedAt = this.now();
    }
    return this.level;
  }
}

export type Admission =
  | { action: "admit"; degraded: boolean }
  | { action: "defer"; retryAfterSeconds: number }
  | { action: "reject"; retryAfterSeconds: number };

export function admit(level: Pressure, priority: Priority): Admission {
  if (priority === "critical") return { action: "admit", degraded: level !== "normal" };
  switch (level) {
    case "normal":
      return { action: "admit", degraded: false };
    case "elevated":
      return priority === "background"
        ? { action: "defer", retryAfterSeconds: 300 }
        : { action: "admit", degraded: true };
    case "high":
      return priority === "background"
        ? { action: "defer", retryAfterSeconds: 900 }
        : { action: "reject", retryAfterSeconds: 5 };
    case "critical":
      return { action: "reject", retryAfterSeconds: priority === "background" ? 1800 : 15 };
  }
}
```

排班 API 把它接入进来。预约是关键的，可用性搜索是普通的并在降级时回退到一个缓存，而导出是被推迟到一个队列中的后台工作。

```typescript
declare const dbPool: { inUse: number; size: number };
declare const latencyTracker: { p95(): number };
declare function bookAppointment(request: Request): Promise<Response>;
declare function searchAvailability(request: Request, options: { useCache: boolean }): Promise<Response>;
declare function enqueueExport(request: Request, notBefore: Date): Promise<string>;
declare function startExport(request: Request): Promise<Response>;

const controller = new ThrottleController(
  () => ({ dbPoolUtilization: dbPool.inUse / dbPool.size, p95LatencyMs: latencyTracker.p95() }),
  200, // latency objective for the booking path
);
setInterval(() => {
  const before = controller.current;
  const after = controller.evaluate();
  if (before !== after) console.warn(`throttle level ${before} -> ${after}`);
}, 1_000);

function classify(url: URL): Priority {
  if (url.pathname.startsWith("/v1/appointments")) return "critical";
  if (url.pathname.startsWith("/v1/exports")) return "background";
  return "normal";
}

function unavailable(retryAfterSeconds: number): Response {
  return new Response(JSON.stringify({ error: "temporarily_throttled" }), {
    status: 503,
    headers: { "content-type": "application/json", "retry-after": String(retryAfterSeconds) },
  });
}

export async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const decision = admit(controller.current, classify(url));

  switch (decision.action) {
    case "reject":
      return unavailable(decision.retryAfterSeconds);
    case "defer": {
      const notBefore = new Date(Date.now() + decision.retryAfterSeconds * 1000);
      const jobId = await enqueueExport(request, notBefore);
      return Response.json({ jobId, status: "scheduled", notBefore }, { status: 202 });
    }
    case "admit":
      if (url.pathname.startsWith("/v1/appointments")) return bookAppointment(request);
      if (url.pathname.startsWith("/v1/exports")) return startExport(request);
      return searchAvailability(request, { useCache: decision.degraded });
  }
}
```

在流感季节的那个星期一，连接池利用率越过了 70%，控制器转移到了“升高”等级。导出被接受但被安排到稍后进行（带有一个作业 ID 的 `202 Accepted`），而搜索切换到缓存的可用性数据，这大幅削减了数据库负载。如果压力继续上升，普通优先级的搜索会开始收到带有一个较短 `Retry-After` 的 `503`，但预约永远不会被节流器拒绝。随着负载下降，控制器会在每一个等级上等待 30 秒，然后才恢复下一类工作。

## 何时使用

- 重要性不同的混合工作负载共享一个你无法快速扩展的瓶颈，例如一个主数据库。
- 需求尖峰在许多客户端之间是相关的，所以每客户端的速率限制无法防止过载。
- 你有可以被推迟、降级或近似处理而不会违背承诺的工作。
- 一个下游依赖发出信号表示它过载了，而你想相应地放慢你自己的消耗。
- 需要在尊重租户优先级的同时保护整体服务健康状况的多租户平台。

## 何时不使用

- 当目标是为了公平或计费而设定一个固定的、有文档记录的每客户端配额时。那是[限流](../限流/)。
- 当所有的工作都同样关键、没有任何东西可以被推迟或降级时。节流此时就简化为拒绝请求，也就是[减载](../减载/)。
- 当容量可以比过载发展得更快地被添加时，例如有着快速自动扩缩容和富余余量的无状态服务。
- 当你没有关于瓶颈的可靠信号时。一个由错误的指标驱动的控制器会对健康的系统进行节流，而忽略生病的系统。
- 在一个消费者可以直接告诉生产者放慢速度的流式管道之内。在那里[背压](../背压/)更简单，也更精确。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在相关的尖峰之下让系统保持在它的饱和点以下 | 较低优先级的用户和功能在高峰期间得到更差的服务 |
| 通过有意地牺牲可选的工作来保护关键的工作 | 需要一个业务方认同的优先级模型 |
| 自动进行调整；没有需要针对每个客户端调优的固定配额 | 没有仔细的调优，控制回路可能会振荡或反应太迟 |
| 为自动扩缩容或运维人员增加容量争取时间 | 降级的和推迟的路径必须被构建和测试 |
| 把一次悬崖式的失败变成一次渐进的、可观察的失败 | 对客户端来说比一个公开的速率限制更难预测 |

核心矛盾在于响应性与稳定性之间。一个对每一次抖动都立即作出反应的控制器会进行不必要的节流，并在等级之间来回摆动，让客户端和运维人员感到困惑。一个反应缓慢的控制器则会让系统在采取行动之前越过它的饱和点，而那时恢复要困难得多。通常的解决办法是不对称的：快速升级，带着迟滞缓慢恢复，并根据诸如连接池利用率和队列深度之类的领先信号采取行动，而不是根据错误率，因为错误率只有在损害已经造成之后才会上升。

## 实现要点

- **针对真正的瓶颈进行节流。** CPU 常常是错误的信号；连接池饱和度、队列深度以及相对于一个目标的延迟通常更好。
- **优先使用廉价的拒绝。** 在做昂贵的工作之前做出决定，并让拒绝本身几乎是免费的。
- **发送 `Retry-After`。** 告诉客户端何时再来，并期望它们使用[带抖动的指数退避](../带抖动的指数退避/)。
- **仔细地挑选状态码。** `503` 表示服务器一侧的容量问题；`429` 表示客户端发送得太多了。有些 API 对两者都使用 `429`；保持一致，并把它记录下来。
- **让优先级显式化。** 随每一个请求传递一个优先级或关键性值（有些系统会把它跨服务调用进行传播），并为被推迟的工作使用一个[优先级队列](../优先级队列/)。
- **测试降级模式。** 在预发布环境和演练日中强制进入每一个压力等级。从未被演练过的降级路径会在需要时失败。
- **与每租户的公平性结合起来。** 在一个优先级类别之内，公平地分享剩余的容量，使一个租户无法把它全部占为己有；Kubernetes 的 API 优先级与公平性正是这样做的。

## 已知应用

- Kubernetes 的 API 优先级与公平性（API Priority and Fairness）把 API 服务器的请求分类到不同的优先级等级中，并在服务器繁忙时公平地对它们进行排队。
- Google 的《Site Reliability Engineering》一书描述了用于处理过载的客户端自适应节流和请求关键性。
- 诸如 Azure Resource Manager 和 Azure Storage 之类的 Microsoft Azure 服务会对请求进行节流，并在超出限制或容量时返回 `Retry-After` 指引。
- Amazon DynamoDB 会以一个节流异常拒绝超出预置容量或突发容量的请求，而 AWS SDK 会带着退避重试它们。

## 相关模式

- [限流](../限流/)：不管系统负载如何都强制执行一个固定的每客户端配额；节流则对负载作出响应。
- [减载](../减载/)：节流的最后阶段，为了存活而彻底丢弃工作。
- [背压](../背压/)：一个消费者发信号让它的生产者放慢速度，是节流在管道之内的类似物。
- [优雅降级](../优雅降级/)：一项节流策略中“降级可选功能”的那一步。
- [基于队列的负载均衡](../基于队列的负载均衡/)：被推迟的工作在那里等待，直到容量恢复。
- [优先级队列](../优先级队列/)：对被推迟的工作进行排序，使最重要的先运行。
- [带抖动的指数退避](../带抖动的指数退避/)：客户端应当如何应对节流。
- [舱壁](../舱壁/)：为每一个工作负载保留容量，是对动态节流的一种静态补充。

## 参考文献与延伸阅读

- Microsoft，“Throttling pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/throttling>
- Microsoft，“Rate Limiting pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/rate-limiting-pattern>
- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 21 章“Handling Overload”。<https://sre.google/sre-book/handling-overload/>
- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 22 章“Addressing Cascading Failures”。<https://sre.google/sre-book/addressing-cascading-failures/>
- Amazon Builders' Library，“Using load shedding to avoid overload”。<https://aws.amazon.com/builders-library/using-load-shedding-to-avoid-overload/>
- Amazon Builders' Library，“Fairness in multi-tenant systems”。<https://aws.amazon.com/builders-library/fairness-in-multi-tenant-systems/>
- Kubernetes 文档，“API Priority and Fairness”。<https://kubernetes.io/docs/concepts/cluster-administration/flow-control/>
- Amazon Web Services，“Throttle requests to your REST APIs for better throughput in API Gateway”，Amazon API Gateway 开发人员指南。<https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-request-throttling.html>
- Wikipedia，“Bandwidth throttling”。<https://en.wikipedia.org/wiki/Bandwidth_throttling>
