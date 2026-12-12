---
title: 复杂子系统团队
slug: 复杂子系统团队
category: organizational
kind: pattern
summary: 一个拥有系统中需要深厚专业知识的那一部分的团队，它通过一个简单的接口暴露这部分，使流对齐团队无需精通它就能使用它。
aliases:
  - 专业组件团队
  - Specialist Component Team
tags:
  - organization
  - team-topology
  - specialization
  - ownership
related:
  - 流对齐团队
  - 平台团队
  - 赋能团队
  - 核心域
  - 限界上下文
  - 防腐层
  - 逆康威策略
---
# 复杂子系统团队

## 概要

复杂子系统团队拥有一个其内部工作需要罕见的专业知识的组件：一个定价优化引擎、一个视频编解码器、一个欺诈检测模型、一个税务计算引擎、一个实时交易算法。它把这种复杂性隐藏在一个清晰的接口之后。流对齐团队把这个子系统当作一个服务来使用，这让专业知识远离了它们本已装满的脑袋。

## 别名

专业组件团队（specialist component team）。这个名称来自 Matthew Skelton 和 Manuel Pais 的 *Team Topologies*。它是一种有意保持狭窄的组件团队：狭窄正是关键所在。

## 意图

通过把系统中一个真正复杂的部分隔离出来，交给一小群能够深入拥有它的专家，并通过一个稳定、简单的接口把它与系统的其余部分连接起来，减轻流对齐团队的[认知负荷](https://en.wikipedia.org/wiki/Cognitive_load)。

## 问题

一家生鲜配送公司有负责订购、调度和司机体验的流对齐团队。调度需要路线：给定今天的订单、司机、货车和配送时间窗口，哪一辆货车去哪里，按照什么顺序？这是一个带有时间窗口的车辆路径问题，一个困难的优化问题。好的解决方案需要运筹学方面的专业知识、细致的基准测试以及持续的调优。

起初，调度团队在拥有其他一切的同时也拥有路线规划：分配司机、通知顾客、处理配送失败。它聘请了一位运筹学专家。这位专家构建了一个能够工作的求解器，但团队中没有其他人理解它。团队的冲刺计划被分割在面向客户的功能与以不同节奏推进的求解器研究之间。当这位专家去度假时，一个求解器的缺陷让所有的路线修改停滞了一个星期。当这位专家离职时，团队冻结了求解器，而随着业务的增长，路线的质量慢慢地下降了。

相反的做法也很诱人：把每一个技术层次都拆分成它自己的组件团队。这会重新造出一个交接繁重的组织，而流对齐团队本来就是要取代这种组织的。问题在于，要在不把其他一切都碎片化的情况下隔离出那个困难的东西。

## 背景与制约因素

- **有些知识是深厚而罕见的。** 数学、信号处理、机器学习、监管计算和实时系统需要多年才能精通。
- **流对齐团队的认知负荷是有限的。** 给一个已经拥有一条业务流的团队增加一个专业领域，会让它不堪重负。
- **专家需要同行。** 一个在特性团队中孤军奋战的专家，没有人能审查他们的工作，并且是一个单点故障。
- **专业工作有着不同的节奏。** 研究和基准测试无法整齐地放进功能冲刺中。
- **每多一个团队就多一个边界。** 每一个新的团队都会产生交接和接口，所以专业团队必须是罕见的，并且是有正当理由的。
- **接口必须保持简单。** 一个需要深厚知识才能调用的子系统，并没有减轻任何人的负荷。

## 解决方案

组建一个由专家组成的小团队，让它端到端地拥有那个复杂的部分，并让它的主要产品成为一个简单、稳定的接口。

- **用复杂性而不是复用来证明它的合理性。** 组建这个团队的理由是子系统需要专业知识。共享的、通用的基础设施属于[平台团队](../平台团队/)。仅仅是可复用的代码，并不足以成为组建一个复杂子系统团队的理由。
- **把它作为一个服务暴露出来。** 流对齐团队以 X 即服务的交互模式，通过一个 API 或库来消费子系统。它们不需要知道求解器、模型或引擎是如何工作的。
- **在接口形成期间进行协作。** 在早期，专业团队与主要的消费团队密切合作（协作模式），以发现正确的输入、输出和失败行为。然后它们切换到 X 即服务。
- **让团队保持小规模和专注。** 每个团队一个子系统。如果团队开始积累不相关的组件，它就正在变成一个通用的组件团队。
- **也拥有运维。** 团队在生产环境中运行它的子系统，并有自己的服务等级目标。

参与者有：

- **复杂子系统团队**：拥有子系统的专家。
- **子系统**：那个复杂的组件，例如一个求解器、模型或引擎。
- **接口**：一份小巧的、有文档的、有版本的契约，它隐藏了复杂性。
- **作为消费方的流对齐团队**：使用子系统来交付它们的流的一个或多个团队。

## 结构

```mermaid
flowchart LR
    subgraph Dispatch[Dispatch stream-aligned team]
        DS[Dispatch service]
        FB[Fallback: nearest-neighbor heuristic]
    end
    subgraph Routing[Routing complicated-subsystem team]
        API[Route planning API v2]
        SOLVER[VRP solver, tuning, benchmarks]
    end
    DS -- X-as-a-Service --> API
    API --> SOLVER
    DS -. on timeout .-> FB
    DE[Driver experience team] -- X-as-a-Service --> API
```

调度团队用订单、货车和时间窗口调用一个小巧的 API，并得到路线。在这个 API 之后，路线团队拥有求解器、它的调优以及它的基准测试。司机体验团队在一位司机延误时，使用同一个 API 来重新规划一条单独的路线。如果求解器太慢，调度团队会回退到一个它自己拥有的简单启发式方法，所以子系统很重要，但并不是一个单点故障。

## 示例

这个模式的成败取决于接口。下面是路线团队发布的契约和客户端。请注意接口没有暴露的东西：求解器的选择、搜索参数、距离矩阵。它接受业务概念，并返回业务概念。

```typescript
// @acme/route-planning: published by the routing team.
export interface Stop {
  orderId: string;
  location: { lat: number; lng: number };
  window: { from: string; to: string }; // ISO timestamps
  serviceMinutes: number;
}

export interface Vehicle {
  vehicleId: string;
  depot: { lat: number; lng: number };
  capacityCrates: number;
  shift: { from: string; to: string };
}

export interface PlanRequest {
  stops: Stop[];
  vehicles: Vehicle[];
  crates: Record<string, number>; // orderId -> crate count
  deadlineMs: number;             // how long the caller is willing to wait
}

export interface PlannedRoute {
  vehicleId: string;
  orderIds: string[]; // in visiting order
  etas: string[];
  totalKm: number;
}

export interface PlanResult {
  routes: PlannedRoute[];
  unassigned: string[];
  quality: "optimal" | "good" | "best-effort";
}

export class RoutePlanningClient {
  constructor(private readonly baseUrl: string) {}

  async plan(request: PlanRequest): Promise<PlanResult> {
    const response = await fetch(`${this.baseUrl}/v2/plans`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      // Leave the solver the time the caller asked for, plus network slack.
      signal: AbortSignal.timeout(request.deadlineMs + 500),
    });
    if (response.status === 422) {
      const { problems } = (await response.json()) as { problems: string[] };
      throw new RangeError(`Unplannable request: ${problems.join("; ")}`);
    }
    if (!response.ok) throw new Error(`Route planning failed: HTTP ${response.status}`);
    return (await response.json()) as PlanResult;
  }
}
```

调度团队在完全不了解车辆路径算法的情况下使用它。它拥有自己的回退方案，因为在路线规划不可用时该做什么是一个调度决策，而不是一个路线决策。

```typescript
// dispatch-service/planDay.ts: owned by the dispatch team.
import { RoutePlanningClient, type PlanRequest, type PlanResult, type Stop, type Vehicle } from "@acme/route-planning";

const routing = new RoutePlanningClient("https://route-planning.internal.example.com");

export async function planDay(stops: Stop[], vehicles: Vehicle[], crates: Record<string, number>): Promise<PlanResult> {
  const request: PlanRequest = { stops, vehicles, crates, deadlineMs: 20_000 };
  try {
    return await routing.plan(request);
  } catch (error) {
    if (error instanceof RangeError) throw error; // bad input: fix it, do not hide it
    console.warn("route planning unavailable, using nearest-neighbor fallback", error);
    return nearestNeighborFallback(stops, vehicles);
  }
}

function nearestNeighborFallback(stops: Stop[], vehicles: Vehicle[]): PlanResult {
  // Deliberately simple: round-robin stops sorted by window start. Good enough for a bad day.
  const sorted = [...stops].sort((a, b) => a.window.from.localeCompare(b.window.from));
  const routes = vehicles.map((v) => ({ vehicleId: v.vehicleId, orderIds: [] as string[], etas: [] as string[], totalKm: 0 }));
  if (routes.length === 0) return { routes: [], unassigned: stops.map((s) => s.orderId), quality: "best-effort" };
  sorted.forEach((stop, i) => {
    const route = routes[i % routes.length];
    route.orderIds.push(stop.orderId);
    route.etas.push(stop.window.from);
  });
  return { routes, unassigned: [], quality: "best-effort" };
}
```

这种拆分让每一个团队都可以保持专注。只要契约保持不变，路线团队就可以更换它的求解器、添加交通数据，或者针对燃油消耗进行调优，而无需调度团队做任何修改。调度团队可以重新设计如何分配司机，而无需学习元启发式算法。`quality` 字段和 `deadlineMs` 参数是求解器的本质唯一泄露出来的地方，而两者都是用消费方所关心的术语来表达的。

## 何时使用

- 一个组件需要大多数工程师都不具备、也无法在工作中合理地学会的专业知识，例如数学优化、机器学习模型、音频或视频处理、密码学，或者复杂的监管计算。
- 专业工作正在让一个流对齐团队不堪重负，或者正在拖慢它的流。
- 一两位专家被孤立在特性团队中，并已经成为单点故障。
- 子系统可以被隐藏在一个比它的实现简单得多的接口之后。
- 子系统以与使用它的流不同的节奏变化，例如通过研究和基准测试的周期。

## 何时不使用

- 组件仅仅是共享的或可复用的，而不是复杂的。共享的基础设施属于一个[平台团队](../平台团队/)；共享的库可以由任何团队拥有。
- 你想要每个技术层次一个团队（一个数据库团队、一个前端团队）。这会重新引入交接，并且与这个模式恰恰相反。
- 专业知识可以在几个星期之内教给流对齐团队。一个[赋能团队](../赋能团队/)更便宜，并且避免了一个新的边界。
- 子系统的接口无法变得简单，所以每一个消费方仍然必须理解它的内部实现。先重新思考边界。
- 那个复杂的部分是公司的[核心域](../核心域/)，并且属于一条单一的流。考虑让它成为那个流对齐团队的职责，并为那个团队配备它所需要的专家。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 让专业的复杂性远离流对齐团队 | 增加了一个需要维护的团队边界和接口 |
| 给专家提供了同行、审查以及可持续的节奏 | 消费方在子系统的修改上要依赖另一个团队的路线图 |
| 让子系统可以在一份稳定的契约之后独立地演进 | 可能会滑向一个拥有太多东西的通用组件团队 |
| 降低了关键人员风险 | 专家可能会与子系统的实际使用方式脱节 |
| 对子系统的质量、性能和运维有清晰的所有权 | 很难配备人员；从定义上来说，这种专业知识就是罕见的 |

核心矛盾在于隔离与流动之间。隔离复杂性会帮助流对齐团队，但每一个新的团队边界都会增加协调。谨慎地使用这种团队类型，只在知识真正专业的地方使用，并让接口保持简单，使消费它的代价远远低于理解它的代价。当消费方在每一次修改时都必须与子系统团队进行协调时，边界就放错了地方。

## 实现要点

- **用业务术语来设计契约。** 输入和输出应当是消费方已经理解的东西。只有在实现细节对消费方很重要时才泄露它们，并且要用消费方的术语来命名它们。
- **对接口进行版本控制。** 专业团队在内部快速迭代；消费方需要稳定性。发布有版本的 API，并有意识地进行弃用。
- **让消费方拥有它们自己的回退方案。** 子系统团队无法知道在子系统不可用时每一条流应当做什么。诸如[防腐层](../防腐层/)之类的模式帮助消费方让子系统的模型远离它们自己的[限界上下文](../限界上下文/)。
- **让专家贴近用户。** 偶尔让专家轮换到消费团队中，或者让他们参与计划，使子系统解决的是真实的问题。
- **公开地进行基准测试。** 公布质量指标（路线长度、模型精度、计算准确度），使消费方可以看到子系统的改进，并发现退化。
- **注意数量。** 如果你的组织有许多复杂子系统团队，其中一些很可能是乔装打扮的组件团队。

## 已知应用

- *Team Topologies*（2019 年）把复杂子系统团队定义为四种基本团队类型之一，并举了诸如视频处理编解码器、数学模型、实时交易对账和人脸识别引擎之类的例子。
- Martin Fowler 于 2023 年对 *Team Topologies* 的总结，把这些团队描述为负责处理需要深厚专业知识的组件。
- 为产品团队发布预测 API（欺诈评分、推荐、需求预测）的机器学习模型团队，通常就遵循这种形态。

## 相关模式

- [流对齐团队](../流对齐团队/)：子系统的消费方，这个团队的存在就是为了给它减负。
- [平台团队](../平台团队/)：同样为流对齐团队提供服务，但针对的是广泛的、通用的能力，而不是深厚的专业能力。
- [赋能团队](../赋能团队/)：传授可以学会的知识；复杂子系统团队则保有过于深厚而无法传授的知识。
- [核心域](../核心域/)：有时那个复杂的部分就是核心域，这会改变你为它配备人员的方式。
- [限界上下文](../限界上下文/)：一个子系统通常会形成自己的限界上下文，并拥有自己的模型。
- [防腐层](../防腐层/)：保护消费方免受子系统内部模型的影响。
- [逆康威策略](../逆康威策略/)：有意的团队设计，其中这种团队类型是一个选项。

## 参考文献与延伸阅读

- Matthew Skelton 和 Manuel Pais，*Team Topologies: Organizing Business and Technology Teams for Fast Flow*，IT Revolution，2019 年。<https://teamtopologies.com/book>
- Team Topologies，“Key Concepts”。<https://teamtopologies.com/key-concepts>
- Martin Fowler，“Team Topologies”，martinfowler.com，2023 年。<https://martinfowler.com/bliki/TeamTopologies.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。
- Melvin E. Conway，“How Do Committees Invent?”，*Datamation*，1968 年 4 月。<https://www.melconway.com/Home/Committees_Paper.html>
- David L. Parnas，“On the Criteria to Be Used in Decomposing Systems into Modules”，*Communications of the ACM*，1972 年。<https://doi.org/10.1145/361598.361623>
- Wikipedia，“Vehicle routing problem”。<https://en.wikipedia.org/wiki/Vehicle_routing_problem>
