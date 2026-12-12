---
title: 流对齐团队
slug: 流对齐团队
category: organizational
kind: pattern
summary: 一个与某一条业务变化流对齐的、长期存在的跨职能团队，它以尽可能少的交接，从构想到生产和运维全程拥有这条流。
aliases:
  - 流团队
  - 产品团队
  - 价值流团队
  - Stream Team
  - Product Team
  - Value Stream Team
tags:
  - organization
  - team-topology
  - ownership
  - flow
related:
  - 平台团队
  - 赋能团队
  - 复杂子系统团队
  - 逆康威策略
  - 跨职能团队
  - 特性团队
  - 每团队一个服务
  - 两个披萨团队
---
# 流对齐团队

## 概要

流对齐团队与一条单一的、有价值的工作流对齐：一个产品、一段客户旅程、一项业务能力或者一个用户群体。它拥有把一次变化从构想带到生产环境并在那里运行它所需的技能和权限，而无需把工作交给其他团队。在 *Team Topologies* 中，它是主要的团队类型；其他三种类型的存在都是为了帮助流对齐团队走得更快。

## 别名

流团队（stream team）、产品团队（product team）或价值流团队（value stream team）。许多组织会用“产品团队”或“使命团队”来表示大致相同的意思。这个术语本身来自 Matthew Skelton 和 Manuel Pais 的 *Team Topologies*，它建立在精益思想中[价值流](https://en.wikipedia.org/wiki/Value_stream)的概念之上。

## 意图

通过给予一个单一的团队对业务的某一部分的端到端责任，使大多数工作都在这个团队内部开始和结束，从而最大化这一部分的变化流动。

## 问题

一家网上杂货公司希望改善它的退货体验。顾客抱怨说退款需要一个星期，而且退货页面令人困惑。在当前的组织中，工作是这样进行的。一位产品经理写下一个需求。前端团队在他们的下一个冲刺中设计并构建新的页面。后端团队要为另外八个请求方提供服务，于是把 API 的修改安排在了下个月。数据库团队审查模式变更。QA 在一个共享的预发布环境中测试整个东西。运维团队在每月一次的发布窗口中部署它。当退款随后在生产环境中失败时，运维团队呼叫后端团队，后者怀疑是支付集成的问题，而支付集成又属于另一个团队。

每一个团队都很能干，也都很忙。问题在于工作的形状：一个小的改进需要五次交接、五个队列，以及五套优先级排在一起。前置时间主要由等待而不是构建所决定。没有人拥有退货这个结果，所以没有人注意到退款的延迟才是真正的客户问题，而不是页面设计。

## 背景与制约因素

- **交接会消耗时间和知识。** 团队之间的每一个队列都会增加等待，而每一次交接都会丢失上下文。
- **所有权推动质量。** 运行自己所构建的东西的团队会修复事故的原因，而不仅仅是症状。
- **认知负荷是有限的。** 一个拥有太多领域、太多服务或太多技术的团队会慢下来并犯错误。
- **专家是稀缺的。** 并不是每一个团队都能拥有自己的数据库专家、安全工程师或数据科学家。
- **业务流有着不同的速度。** 结账每周都在变化；税务报告每年变化一次。一个共享的团队无法很好地适应这两种节奏。
- **稳定性能建立信任。** 保持在一起的团队会了解他们的领域以及彼此；按项目组建的团队每一次都要从零开始。

## 解决方案

围绕一条工作流组建一个团队，并给予它独立交付这条流所需的一切。

- **选择流。** 一条流可以是一个产品（移动应用）、一段客户旅程（退货和退款）、一项业务能力（定价）、一个用户画像（小企业客户）或者一个地域。这条流应当对业务有意义，并且在一个团队的认知负荷之内。
- **让团队成为跨职能的。** 包括大多数变化所需要的技能：产品、设计、前端、后端、测试、数据和运维知识。并不是每一个人都需要每一项技能，但团队作为一个整体应当具备。
- **给予它所有权。** 团队拥有它的流的代码、数据、流水线和生产运维。它在商定的约束之内决定如何构建东西。
- **让它长期存在并保持小规模。** 一个大约由五到九个人组成的稳定团队，与[两个披萨团队](../两个披萨团队/)的理念相一致。
- **为它提供周边的支持。** 一个[平台团队](../平台团队/)提供自助式的基础设施，一个[赋能团队](../赋能团队/)帮助它学习新的能力，而一个[复杂子系统团队](../复杂子系统团队/)处理需要深厚专业知识的领域。

参与者有：

- **流**：一条对客户或业务有价值的、持续的变化流。
- **流对齐团队**：端到端地拥有这条流。
- **支持团队**：平台团队、赋能团队和复杂子系统团队，它们减轻流对齐团队的负荷。
- **团队接口**：API、自助式的平台工具，以及与其他团队协作的书面方式。

## 结构

```mermaid
flowchart LR
    C[Customers] --> R[Returns stream-aligned team]
    R --> UI[Returns page]
    R --> SVC[Returns service and data]
    R --> OPS[Dashboards, alerts, on-call]
    P[Platform team] -- X-as-a-Service --> R
    E[Enabling team] -. facilitating, time-boxed .-> R
    CS[Fraud-scoring complicated-subsystem team] -- X-as-a-Service --> SVC
```

客户的需求直接流入退货团队，它拥有页面、服务、数据和运维。平台团队把部署、可观测性和数据库作为自助式的产品来提供。一个赋能团队偶尔会在一段有限的时间里提供帮助。一个复杂子系统团队通过一个定义良好的 API 提供欺诈评分。几乎每一次退货方面的变化都在一个方框之内开始和结束。

## 示例

“端到端”在代码中是什么样子的？下面是退货团队服务的一个片段。这里的一切都属于同一个团队：领域规则、HTTP 处理器、持久化、功能开关以及服务等级指标。唯一的外部依赖是由平台团队提供的狭窄接口（指标、开关）以及欺诈评分子系统，团队把它们当作服务来消费。

```typescript
// Contracts supplied by other teams, consumed as services.
interface Metrics {
  increment(name: string, tags?: Record<string, string>): void;
  timing(name: string, ms: number, tags?: Record<string, string>): void;
}
interface FeatureFlags {
  isEnabled(flag: string, context: { customerId: string }): boolean;
}
interface FraudScoring {
  scoreReturn(input: { customerId: string; orderId: string; amountCents: number }): Promise<{ risk: "low" | "medium" | "high" }>;
}

// Owned by the returns team.
interface ReturnRequest {
  id: string;
  orderId: string;
  customerId: string;
  amountCents: number;
  reason: "damaged" | "wrong-item" | "not-needed";
  status: "requested" | "refunded" | "manual-review";
  createdAt: Date;
}

interface ReturnsRepository {
  save(request: ReturnRequest): Promise<void>;
  countRecentForCustomer(customerId: string, days: number): Promise<number>;
}

interface Refunds {
  refund(orderId: string, amountCents: number, idempotencyKey: string): Promise<void>;
}

export class ReturnsService {
  constructor(
    private readonly repo: ReturnsRepository,
    private readonly refunds: Refunds,
    private readonly fraud: FraudScoring,
    private readonly flags: FeatureFlags,
    private readonly metrics: Metrics,
  ) {}

  async requestReturn(input: Omit<ReturnRequest, "id" | "status" | "createdAt">): Promise<ReturnRequest> {
    const started = performance.now();
    const request: ReturnRequest = { ...input, id: crypto.randomUUID(), status: "requested", createdAt: new Date() };

    // The team's own experiment: instant refunds for low-risk, low-value returns.
    if (this.flags.isEnabled("instant-refunds", { customerId: input.customerId })) {
      const [{ risk }, recent] = await Promise.all([
        this.fraud.scoreReturn(input),
        this.repo.countRecentForCustomer(input.customerId, 30),
      ]);
      if (risk === "low" && recent < 3 && input.amountCents <= 5_000) {
        await this.refunds.refund(input.orderId, input.amountCents, request.id);
        request.status = "refunded";
      } else {
        request.status = "manual-review";
      }
    }

    await this.repo.save(request);
    this.metrics.increment("returns.requested", { status: request.status, reason: input.reason });
    this.metrics.timing("returns.request_latency", performance.now() - started);
    return request;
  }
}
```

团队把它接入自己的 HTTP 端点，并通过自己的流水线、在一个由它控制的开关之后发布它：

```typescript
interface HttpRequest { body: unknown; customerId: string }
interface HttpResponse { status: number; body: unknown }

export function makeReturnsHandler(service: ReturnsService) {
  return async (req: HttpRequest): Promise<HttpResponse> => {
    const body = req.body as { orderId?: string; amountCents?: number; reason?: ReturnRequest["reason"] };
    if (!body.orderId || typeof body.amountCents !== "number" || !body.reason) {
      return { status: 400, body: { error: "orderId, amountCents, and reason are required" } };
    }
    const created = await service.requestReturn({
      orderId: body.orderId,
      customerId: req.customerId,
      amountCents: body.amountCents,
      reason: body.reason,
    });
    return { status: 201, body: { id: created.id, status: created.status } };
  };
}
```

这个示例中没有任何巧妙之处。重点在于是谁写了它。“即时退款”的想法来自团队对自己的退款延迟仪表盘的观察。团队在星期二为 5% 的顾客打开了开关，在星期三查看了指标，并在星期四扩大了推出范围。没有涉及任何其他团队的待办事项列表。把这与问题一节中那个需要五次交接的流程比较一下。

## 何时使用

- 业务的某一部分经常变化，并能从快速的反馈中受益，例如结账、新用户引导、搜索或退货。
- 你可以识别出一条对客户有意义、并且小到足以让一个团队理解和运维的流。
- 团队目前在大多数变化上都要相互等待，而这些等待是沿着技术层次发生的。
- 你正在应用[逆康威策略](../逆康威策略/)，并需要为新的结构确定默认的团队形态。
- 你希望团队拥有结果（退款时间、转化率），而不是产出（关闭的工单）。
- 你拥有或者正在构建一个让团队可以自助使用基础设施的平台，使流不会被运维阻塞。

## 何时不使用

- 这条流需要只有少数人才具备的深厚专业知识，例如一个实时交易引擎或者一个语音识别模型。一个[复杂子系统团队](../复杂子系统团队/)可能更合适。
- 这项工作是被许多条流所使用的无差别的基础设施。那是一个[平台团队](../平台团队/)的工作。
- 没有平台，而团队将不得不构建和运行自己的 Kubernetes 集群、数据库运维和 CI 系统。认知负荷会压垮流的工作。
- 组织太小了，每个人都已经在做所有的事情。一个团队已经与整个产品流对齐了。
- 这条“流”是一个短期的项目。流对齐团队应当是长期存在的；对于一次性的工作，一个临时的项目团队可能更便宜。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 大多数变化不需要交接，所以前置时间下降了 | 每一个团队都需要广泛的技能，而这可能很难招聘到 |
| 对结果和生产环境有清晰的所有权 | 如果没有平台或社区，各个团队之间有出现重复解决方案的风险 |
| 从客户到能够采取行动的团队之间有快速的反馈 | 当专业知识分散在各个团队之间时，专业深度可能会很单薄 |
| 长期存在的团队会积累领域知识和信任 | 选择了错误的流边界之后，改变它的代价很高 |
| 通过增加团队而不是增加协调来进行扩展 | 在很大程度上依赖于平台的质量；没有它，认知负荷就会爆炸 |

核心矛盾在于自主性与认知负荷之间。一个流对齐团队拥有的越多，它需要的交接就越少，但它需要理解和运维的东西也就越多。解决的方式是：让流保持足够狭窄，使一个团队可以应对，并把一切不特定于这条流的东西移到别处：通用的基础设施移给一个平台，罕见的专业知识移给一个复杂子系统团队，而能力上的缺口则通过一个赋能团队有时间限制的帮助来弥补。

## 实现要点

- **为流命名，而不是为技术命名。** “退货和退款”是一条流。“Java 后端”则不是。
- **写下团队拥有什么。** 服务、代码仓库、仪表盘、警报和值班。模糊的所有权正是事故从缝隙中漏掉的地方。
- **定义团队 API。** *Team Topologies* 建议每一个团队都公布如何与它协作：它的服务和文档、它的沟通渠道，以及它当前专注于什么。
- **注意认知过载。** 其迹象包括事故数量的上升、漫长的新人上手期，以及团队说“我们其实不太清楚那一部分是怎么工作的”。拆分这条流，或者把工作转移给支持团队。
- **优先使用 X 即服务的交互。** 一个流对齐团队应当主要通过稳定的接口来消费其他团队的能力。与另一个团队的长期协作是一个边界不清晰的迹象。
- **与[特性团队](../特性团队/)区分开来。** 一个特性团队会从一个覆盖整个产品的共享待办事项列表中领取任何特性；一个流对齐团队则长期拥有一条流以及它在生产环境中的行为。
- **度量流动。** 变化的前置时间、部署频率、变更失败率以及服务恢复时间，正如 *Accelerate* 所推广的那样，是这条流是否在顺畅流动的良好指标。

## 已知应用

- *Team Topologies*（2019 年）把流对齐团队定义为主要的团队类型，并由平台团队、赋能团队和复杂子系统团队提供支持。
- 亚马逊那些构建并运维自己服务的、拥有服务的团队，是一个经常被引用的先驱。
- Spotify 的“小队”（squad），由 Henrik Kniberg 和 Anders Ivarsson 在 2012 年进行了描述，是与产品的各个部分对齐的、长期存在的跨职能团队。
- Martin Fowler 在 martinfowler.com 上关于以业务能力为中心的团队的描述，讨论了同样的形态及其局限。

## 相关模式

- [平台团队](../平台团队/)：提供自助式的能力，使流对齐团队可以专注于它们的流。
- [赋能团队](../赋能团队/)：帮助流对齐团队获得新的技能，然后退出。
- [复杂子系统团队](../复杂子系统团队/)：拥有流对齐团队所消费的专业组件。
- [逆康威策略](../逆康威策略/)：通常会创建流对齐团队的那种有意的重组。
- [跨职能团队](../跨职能团队/)：让端到端的所有权成为可能的技能组合。
- [特性团队](../特性团队/)：一种相关的团队形态，它在整个产品而不是一条流上工作。
- [每团队一个服务](../每团队一个服务/)：流对齐团队在微服务架构中所遵循的服务所有权规则。
- [两个披萨团队](../两个披萨团队/)：让流对齐团队保持小规模的规模准则。

## 参考文献与延伸阅读

- Matthew Skelton 和 Manuel Pais，*Team Topologies: Organizing Business and Technology Teams for Fast Flow*，IT Revolution，2019 年。<https://teamtopologies.com/book>
- Team Topologies，“Key Concepts”。<https://teamtopologies.com/key-concepts>
- Martin Fowler，“Team Topologies”，martinfowler.com，2023 年。<https://martinfowler.com/bliki/TeamTopologies.html>
- Nicole Forsgren、Jez Humble 和 Gene Kim，*Accelerate: The Science of Lean Software and DevOps*，IT Revolution，2018 年。<https://itrevolution.com/product/accelerate/>
- James Lewis 和 Martin Fowler，“Microservices”，martinfowler.com，2014 年。<https://martinfowler.com/articles/microservices.html>
- Henrik Kniberg 和 Anders Ivarsson，“Scaling Agile @ Spotify with Tribes, Squads, Chapters & Guilds”，2012 年。
- Mik Kersten，*Project to Product: How to Survive and Thrive in the Age of Digital Disruption with the Flow Framework*，IT Revolution，2018 年。
- Melvin E. Conway，“How Do Committees Invent?”，*Datamation*，1968 年 4 月。<https://www.melconway.com/Home/Committees_Paper.html>
