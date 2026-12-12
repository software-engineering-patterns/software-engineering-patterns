---
title: 赋能团队
slug: 赋能团队
category: organizational
kind: pattern
summary: 一个由专家组成的小团队，通过有时间限制的指导和协作，帮助流对齐团队获得所缺少的能力，然后在这些团队能够自给自足时退出。
aliases:
  - 赋能小组
  - 技术指导团队
  - Enablement Team
  - Technical Coaching Team
tags:
  - organization
  - team-topology
  - learning
  - coaching
related:
  - 流对齐团队
  - 平台团队
  - 复杂子系统团队
  - 实践社区
  - 结对编程
  - 黄金路径
  - 逆康威策略
---
# 赋能团队

## 概要

赋能团队由某个技术或产品领域的专家组成，例如测试自动化、可观测性、安全或无障碍。它不构建功能，也不拥有生产系统。它在一段有限的时间里与流对齐团队并肩工作，帮助它们学习一种新的实践或工具，然后离开，让它们能够自己继续下去。

## 别名

赋能小组（enablement team）或技术指导团队（technical coaching team）。有些组织把类似的小组称为“卓越中心”或“行会”，尽管这些名称常常描述的是不同的东西：卓越中心往往会制定标准并审批工作，而行会是一个自愿的社区。Matthew Skelton 和 Manuel Pais 的 *Team Topologies* 赋予了赋能团队精确的含义。

## 意图

通过传授知识而不是替它们完成工作，快速且可持续地弥补流对齐团队中的能力缺口，使这个缺口不会变成对一个专家小组的永久依赖。

## 问题

一家医疗预约公司有十个流对齐团队。它们的服务之间的集成在一个共享的预发布环境中进行测试，而这个环境有一半的时间都是坏的。每一次发布都需要一个星期的手工端到端测试。架构师们决定，各个团队应当采用[消费者驱动契约](../消费者驱动契约/)测试，它让每一个团队都可以在自己的流水线中验证自己的 API 兼容性。

他们写了一份指南，并把它发布在维基上。三个月之后，一个团队尝试了契约测试，被工具弄糊涂了，然后放弃了。另一个团队请求 QA 部门替它们编写测试，所以现在 QA 拥有一个它并不理解的服务的测试代码。其余的团队则忙于各自的路线图。

然后，领导层组建了一个“契约测试团队”，为每一个服务编写契约测试。不到一个季度，这个团队就成了一个瓶颈。每一次 API 修改都要等待它的审查。流对齐团队并不理解这些测试，所以它们把失败当作别人的问题。能力缺口从未被弥补；它只是被转移到了一个新的队列中。

## 背景与制约因素

- **新的实践需要手把手的帮助。** 仅有文档很少能改变一个团队的工作方式；人们是通过与一个曾经做过的人一起做来学习的。
- **流对齐团队很忙。** 它们有路线图和截止日期，而学习会与交付相互竞争。
- **专家是稀缺的。** 你无法在每一个团队中都安排一位安全专家或一位性能工程师。
- **替一个团队完成工作会产生依赖。** 如果由专家来构建解决方案，团队就永远学不会维护它。
- **知识会衰减。** 一个团队中只有一个人理解的实践，会在那个人离开时消失。
- **技术在不断变化。** 总会有下一项团队需要学习的能力。

## 解决方案

组建一个由经验丰富的从业者组成的小团队，它的工作是让其他团队在某件事情上变得更好，而它的成功是以它多快变得不再被需要来衡量的。

- **以促进模式工作。** 用 *Team Topologies* 的术语来说，赋能团队负责促进（facilitate）。它进行指导、结对、举办工作坊、审查设计，并阐明“好”是什么样子的。它不接管工作。
- **为每一次合作设定时间限制。** 与流对齐团队商定一个开始时间、一个结束时间以及退出标准。通常是几个星期或几个月，永远不会无限期地进行下去。
- **在团队真实的代码上工作。** 在团队自己的服务上进行结对或群体编程，由团队成员操作键盘。成果存在于团队的代码仓库中，并由团队拥有。
- **留下产物。** 下一个团队可以使用的简短指南、示例、模板和清单，它们常常会充实一条[黄金路径](../黄金路径/)或者一个[平台团队](../平台团队/)所提供的东西。
- **保持领先。** 在两次合作之间，赋能团队会研究工具和实践，使它可以在团队遇到问题之前就向它们提供建议。

参与者有：

- **赋能团队**：具备很强的指导和沟通技能的专家。
- **流对齐团队**：接受帮助的团队，它们拥有成果。
- **合作协议**：每一项帮助的范围、持续时间和退出标准。
- **共享知识**：在每一次合作结束之后仍然存在的指南、示例和社区。

## 结构

```mermaid
sequenceDiagram
    participant E as Enabling team
    participant A as Appointments team
    participant B as Billing team
    E->>A: Agree goal, 6-week time box, exit criteria
    E->>A: Pair on first contract tests in A's codebase
    A->>A: Write remaining tests alone, E reviews
    E->>A: Confirm exit criteria met, step away
    E->>E: Turn lessons into a guide and template
    E->>B: Start next engagement with improved material
    Note over A: A owns its contract tests from now on
```

赋能团队一次进行一项合作，在各个流对齐团队之间移动。每一次合作都从一份协议开始，把大部分时间花在针对团队自己的工作进行结对上，并在团队无需帮助就能继续下去的时候结束。从每一次合作中得到的教训会融入到让下一次合作更快的材料中。

## 示例

赋能团队的主要产出是学习，而不是代码，但代码是媒介。下面是与预约团队的一次合作所产生的东西：一个针对计费团队 API 的契约测试，由一位预约团队的工程师在与一位赋能团队成员结对时编写。它使用普通的 `node:test`，所以在第一天不需要学习新的框架。这个测试属于预约团队，并在他们的流水线中运行。

```typescript
// appointments-service/test/contracts/billing.contract.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";

// What appointments relies on from billing's "create invoice" endpoint. Nothing more.
interface CreateInvoiceResponse {
  invoiceId: string;
  status: "pending" | "issued";
  totalCents: number;
}

function assertInvoiceShape(body: unknown): asserts body is CreateInvoiceResponse {
  assert.ok(typeof body === "object" && body !== null, "body must be an object");
  const b = body as Record<string, unknown>;
  assert.equal(typeof b.invoiceId, "string");
  assert.ok(b.status === "pending" || b.status === "issued", `unexpected status ${String(b.status)}`);
  assert.ok(Number.isInteger(b.totalCents), "totalCents must be an integer");
}

const billingBaseUrl = process.env.BILLING_CONTRACT_URL ?? "http://localhost:4010";

test("billing creates an invoice for a completed appointment", async () => {
  const response = await fetch(`${billingBaseUrl}/v2/invoices`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ appointmentId: "appt-123", patientId: "pat-9", lineItems: [{ code: "CONSULT", cents: 8_500 }] }),
  });

  assert.equal(response.status, 201);
  const body: unknown = await response.json();
  assertInvoiceShape(body);
  assert.equal(body.totalCents, 8_500);
});
```

这次合作本身是通过一份轻量级的记录来跟踪的，赋能团队会为它所帮助的每一个团队保留这样一份记录。退出标准是具体的、可以检查的，所以合作的结束是一个基于证据而不是基于感觉的决定。

```typescript
interface ExitCriterion {
  description: string;
  met: (evidence: TeamEvidence) => boolean;
}

interface TeamEvidence {
  contractTestsInPipeline: number;
  testsWrittenWithoutPairing: number;
  engineersWhoCanExplainApproach: number;
  teamSize: number;
}

interface Engagement {
  team: string;
  capability: string;
  startsOn: string; // ISO date
  endsOn: string;   // the time box
  exitCriteria: ExitCriterion[];
}

const appointments: Engagement = {
  team: "appointments",
  capability: "consumer-driven contract testing",
  startsOn: "2026-03-02",
  endsOn: "2026-04-10",
  exitCriteria: [
    { description: "Contract tests for every outbound API run in CI", met: (e) => e.contractTestsInPipeline >= 3 },
    { description: "Team wrote at least two tests without help", met: (e) => e.testsWrittenWithoutPairing >= 2 },
    { description: "Half the team can explain the approach to a new hire", met: (e) => e.engineersWhoCanExplainApproach * 2 >= e.teamSize },
  ],
};

export function reviewEngagement(engagement: Engagement, evidence: TeamEvidence, today: string) {
  const unmet = engagement.exitCriteria.filter((c) => !c.met(evidence)).map((c) => c.description);
  if (unmet.length === 0) return { decision: "step away" as const, unmet };
  if (today >= engagement.endsOn) return { decision: "renegotiate scope with the team" as const, unmet };
  return { decision: "continue" as const, unmet };
}

console.log(
  reviewEngagement(appointments, {
    contractTestsInPipeline: 4, testsWrittenWithoutPairing: 2, engineersWhoCanExplainApproach: 3, teamSize: 6,
  }, "2026-04-03"),
); // { decision: "step away", unmet: [] }
```

请注意赋能团队没有做的事情。它没有替团队编写测试，没有拥有测试套件，也没有审查以后的每一次修改。它留下了一个能够自己编写下一个契约测试的团队，以及一个为计费团队准备的更好的模板，而与计费团队的合作接下来就要开始了。

## 何时使用

- 好几个流对齐团队需要采用一种它们以前没有用过的实践或技术，例如契约测试、可观测性、威胁建模或无障碍测试。
- 一个能力缺口正在拖慢团队，但这个缺口是可以学会的；它不需要多年的专业训练。
- 你希望避免为某件每一个团队最终都应当拥有的事情制造一个永久的专家瓶颈。
- 一个[平台团队](../平台团队/)发布了一项新的能力，而团队需要帮助来采用它。
- 在一次[逆康威策略](../逆康威策略/)之后，团队突然拥有了它们以前从未拥有过的东西（数据库、值班）。

## 何时不使用

- 这项能力需要团队实际上无法学会的、深厚而罕见的专业知识，例如密码学实现或者一个定价优化模型。使用一个[复杂子系统团队](../复杂子系统团队/)。
- 需要的是一个团队消费的可复用服务或工具，而不是一项它们要获得的技能。在平台上构建它。
- 团队没有学习的余量。指导一个日程被截止日期排满的团队只会产生怨恨，而不是能力。先解决容量的问题。
- 专家缺乏指导技能或耐心。更喜欢自己动手做的专家型个人贡献者，会滑向替别人完成工作。
- 目的是治理：审批设计或者执行标准。那是一项审查职能，而把它称为赋能会误导团队对它的期望。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在流对齐团队内部建立起持久的能力 | 在短期内，比让专家来完成工作要慢 |
| 避免了永久的专家瓶颈 | 需要既是专家又是好教练的人，这是一种罕见的组合 |
| 在各个团队之间一致地传播良好的实践 | 合作会与路线图工作争夺团队的注意力 |
| 让成果的所有权留在运行它的团队手中 | 很难度量；成功意味着未来问题的缺席 |
| 把教训反馈到平台和黄金路径中 | 可能会滑向一个永久的“帮助台”或一个标准警察 |

核心矛盾在于短期的速度与长期的能力之间。专家自己完成工作，这个星期会更快。教会团队需要更长的时间，但会消除依赖。赋能团队会坚守教学的底线，即使一个流对齐团队要求它直接接手这项任务也是如此，因为整个关键就在于，这个问题的下一次出现永远不会到达赋能团队那里。

## 实现要点

- **保持小规模。** 如果合作是简短而专注的，少数几个人就可以服务许多团队。
- **把合作写下来。** 目标、时间限制、退出标准，以及流对齐团队中由谁来负责。每周审查一次。
- **不要碰键盘。** 与操作键盘的团队成员结对。赋能专家负责解释、提问和审查。
- **从第一天起就计划好退出。** 如果团队没有每周承担更多的工作，就改变方法。
- **培育社区。** 一个[实践社区](../实践社区/)能在赋能团队离开之后让知识继续在团队之间流动。
- **轮换人员。** 赋能团队的成员可以轮换进出流对齐团队，以保持对真实交付工作的接地气。
- **与平台团队区分开来。** 如果团队不断地需要同样的帮助，就考虑把这种帮助变成平台上的一项自助式能力。
- **通过团队来度量。** 查看接受帮助的团队在之前和之后的交付指标以及它们的信心，而不是赋能团队的活动量。

## 已知应用

- *Team Topologies*（2019 年）把赋能团队定义为四种基本团队类型之一，并把它与促进交互模式搭配在一起。
- 许多组织都以赋能团队的方式运行测试自动化、站点可靠性工程（SRE）指导、安全倡导者或无障碍项目，尽管使用的名称各不相同。
- Martin Fowler 于 2023 年在 martinfowler.com 上对 *Team Topologies* 的总结，把赋能团队描述为用专业知识帮助流对齐团队。

## 相关模式

- [流对齐团队](../流对齐团队/)：赋能团队所服务的团队，也是保留成果的那个团队。
- [平台团队](../平台团队/)：以产品的形式提供能力；赋能团队则培养技能。
- [复杂子系统团队](../复杂子系统团队/)：拥有过于深厚而无法传授的知识；赋能团队则传授可以学会的知识。
- [实践社区](../实践社区/)：一个自愿的、持续进行的论坛，在一次合作结束之后让知识保持活力。
- [结对编程](../结对编程/)：赋能团队用来传授技能的主要技术。
- [黄金路径](../黄金路径/)：一个记录合作所传授的东西的地方。
- [逆康威策略](../逆康威策略/)：一种常常会产生突然的能力缺口、而赋能团队可以弥补这些缺口的重组。

## 参考文献与延伸阅读

- Matthew Skelton 和 Manuel Pais，*Team Topologies: Organizing Business and Technology Teams for Fast Flow*，IT Revolution，2019 年。<https://teamtopologies.com/book>
- Team Topologies，“Key Concepts”。<https://teamtopologies.com/key-concepts>
- Martin Fowler，“Team Topologies”，martinfowler.com，2023 年。<https://martinfowler.com/bliki/TeamTopologies.html>
- Etienne Wenger，*Communities of Practice: Learning, Meaning, and Identity*，Cambridge University Press，1998 年。
- Nicole Forsgren、Jez Humble 和 Gene Kim，*Accelerate: The Science of Lean Software and DevOps*，IT Revolution，2018 年。<https://itrevolution.com/product/accelerate/>
- Evan Bottcher，“What I Talk About When I Talk About Platforms”，martinfowler.com，2018 年。<https://martinfowler.com/articles/talk-about-platforms.html>
- Wikipedia，“Center of excellence”。<https://en.wikipedia.org/wiki/Center_of_excellence>
