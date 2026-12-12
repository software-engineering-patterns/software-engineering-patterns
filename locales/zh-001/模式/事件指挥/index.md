---
title: 事件指挥
slug: 事件指挥
category: devops
kind: pattern
summary: 在一次严重事故期间，给一个人明确的协调响应的职责，把这项职责与动手修复分开，并分配其他清晰的角色，使许多响应人员像一个团队那样工作。
aliases:
  - 事件指挥系统
  - 事件指挥官
  - 事件管理角色
  - Incident Command System
  - Incident Commander
  - Incident Management Roles
tags:
  - incident-management
  - site-reliability-engineering
  - on-call
  - coordination
related:
  - 无责事后复盘
  - 运行手册
  - 演练日
  - 服务等级目标
  - 黄金信号
  - 英雄开发者
  - 错误预算
---
# 事件指挥

## 概要

事件指挥是一种用于处理严重事故的轻量级结构。一个人，即事件指挥官，负责协调：他们设定优先级、分配工作、作出决定，并保持沟通的畅通，而其他拥有指定角色的人则负责调查、修复以及与利益相关方沟通。这种结构借鉴自应急服务，可以从一次两个人的呼叫扩展到一次涉及跨团队数十名工程师的中断。

## 别名

事件指挥系统（Incident Command System，ICS）、事件指挥官（Incident Commander，IC）模型、事件管理角色（Incident Management Roles）。在 SRE 文献中，它常常被简单地描述为“管理事件”。

## 意图

把一群出于好意的响应人员变成一个协调一致的团队，使工作不会重复、决定得以作出、有风险的操作不会被并行执行，并使利益相关方获得定期的、准确的更新，同时让拥有最深入技术知识的人保持专注于问题本身。

## 问题

02:40，支付 API 开始返回错误。值班工程师被呼叫，打开一个聊天频道，开始深入调查。二十分钟之内，频道里就有了三十个人。两位工程师各自决定回滚不同的服务。有人重启了数据库主节点“看看是否有帮助”，而另一个人正在读它的日志读到一半。一位总监每隔五分钟就在同一个频道里询问状态，而值班工程师，也就是唯一一个有可行推测的人，不得不停下调试来回答。客户支持团队完全不知道该如何答复来电者。没有人记得谁已经检查过负载均衡器了。

那个频道里的每一个人都很能干，也都在努力帮忙。失败之处在于协调。在没有显式角色的情况下，最资深或者嗓门最大的那个人会不知不觉地开始领导，而且常常同时还在敲命令，结果两件事都没做好。信息是分散的，决定是隐式的，而中断持续的时间比技术问题本身所需要的更长。事后，没有人能重建谁做了什么，这让一次有用的[无责事后复盘](../无责事后复盘/)变得困难得多。

## 背景与制约因素

- **调试和协调会争夺注意力。** 最深入日志的那个人，是最不适合同时回答状态问题和分配工作的人。
- **更多的响应人员可能意味着更慢的恢复。** 一旦超过少数几个人，没有结构的群体就会重复工作并相互干扰。有效的[管理幅度](https://en.wikipedia.org/wiki/Span_of_control)是有限的。
- **利益相关方需要信息。** 高管、支持团队和客户都希望获得更新，如果他们没有按时得到更新，他们就会打断响应人员来询问。
- **事故期间的变化是有风险的。** 两项同时进行的缓解措施可能会相互作用，而没有人能分辨出是哪一项起了作用。
- **事故的规模各不相同。** 一个太重的结构会在小事故中被跳过；一个太轻的结构则会在大事故中崩溃。
- **人会疲劳。** 长时间的事故需要交接，而除非结构能保留上下文，否则交接会丢失上下文。

## 解决方案

采用一小组众所周知的角色以及一个简单的协议，它们源自美国的消防员和应急管理人员自 20 世纪 70 年代以来所使用的[事件指挥系统](https://en.wikipedia.org/wiki/Incident_Command_System)，该系统后来被 FEMA（联邦紧急事务管理局）标准化为其国家事件管理系统的一部分。

参与者有：

- **事件指挥官（IC）**：拥有这次事件。他们宣布事件、设定严重程度、分配角色、决定接下来要尝试什么、批准有风险的操作，并决定事件何时结束。关键在于，IC 不进行调试，也不敲命令；如果他们不得不这样做，就要先把指挥权交出去。
- **运营负责人（或领域专家）**：实际进行调查和缓解的人。在大型事故中，一位运营负责人会协调好几条工作线，使 IC 只需要与一个人而不是十个人沟通。
- **沟通负责人**：按照一个固定的节奏撰写内部更新、状态页面帖子以及发给支持团队的消息，使利益相关方不再直接询问响应人员。
- **记录员**：保留一份带有时间戳的关于观察、决定和操作的日志。这会成为事后复盘的时间线。
- **联络员**（可选，用于大型事故）：与其他团队、供应商或客户进行协调。

协议同样简短：

1. **尽早宣布。** 任何人都可以宣布一次事件；降级的代价很小，而开始得太晚的代价很大。
2. **大声说出 IC 是谁。** 在频道中说一句“我是事件指挥官”能消除歧义。
3. **显式地分配角色。** 每个角色一个人；在小事故中，一个人可以担任好几个角色，但 IC 的角色永远不与动手调试相结合。
4. **使用清晰的闭环沟通。** IC 把一项任务分配给一个指定的人，并给出一个时限，然后那个人进行确认并回报。
5. **先缓解。** 在找到完整的原因之前先恢复服务；在凌晨 3 点，回滚和故障转移胜过优雅的修复。
6. **正式地交接。** 当 IC 更换时，即将离任的 IC 总结状态，而新的 IC 宣布自己接过了指挥权。
7. **审慎地结束。** IC 宣布事件已解决，并启动事后复盘。

## 结构

```mermaid
flowchart TB
    IC[Incident Commander] --> OPS[Operations lead]
    IC --> COMMS[Communications lead]
    IC --> SCRIBE[Scribe]
    IC --> LIAISON[Liaison]
    OPS --> SME1[Database engineer]
    OPS --> SME2[Payments engineer]
    OPS --> SME3[Network engineer]
    COMMS --> STATUS[Status page and support]
    COMMS --> EXEC[Leadership updates]
```

这棵树是一个沟通结构，而不是一张组织结构图。一位加入通话的总监是一个利益相关方，由沟通负责人而不是指挥官来服务。领域专家向运营负责人报告发现，后者再为 IC 进行总结。记录员听到一切并把它写下来。小事故会让这棵树收缩：IC 同时撰写更新，一两位工程师负责运营。大事故则会通过在运营之下添加工作线来扩展它，每一条工作线都有自己的负责人。

## 示例

事件工具通常存在于一个聊天机器人或一个小服务中。这段 TypeScript 对核心规则进行了建模：一位指挥官、显式的角色分配、一份由每一个操作提供内容的记录员日志、在状态更新逾期时的提醒，以及正式的交接。

```typescript
type Role = "commander" | "operations" | "communications" | "scribe" | "liaison";
type Severity = "SEV1" | "SEV2" | "SEV3";
type Phase = "investigating" | "mitigated" | "resolved";

interface LogEntry {
  at: Date;
  by: string;
  kind: "declared" | "role" | "decision" | "action" | "update" | "handoff" | "phase";
  text: string;
}

export class IncidentError extends Error {}

export class Incident {
  private readonly roles = new Map<Role, string>();
  private readonly log: LogEntry[] = [];
  private phase: Phase = "investigating";
  private lastUpdateAt: Date;

  constructor(
    readonly id: string,
    readonly title: string,
    private severity: Severity,
    declaredBy: string,
    private readonly updateEveryMinutes: Record<Severity, number> = { SEV1: 15, SEV2: 30, SEV3: 60 },
    private readonly now: () => Date = () => new Date(),
  ) {
    this.roles.set("commander", declaredBy);
    this.lastUpdateAt = this.now();
    this.record(declaredBy, "declared", `${severity} declared: ${title}. ${declaredBy} has command.`);
  }

  get commander(): string {
    return this.roles.get("commander")!;
  }

  assign(by: string, role: Exclude<Role, "commander">, person: string): void {
    this.requireCommander(by);
    if (person === this.commander) {
      throw new IncidentError("The commander coordinates; assign hands-on roles to someone else.");
    }
    this.roles.set(role, person);
    this.record(by, "role", `${person} is ${role} lead.`);
  }

  handOff(by: string, to: string, summary: string): void {
    this.requireCommander(by);
    this.record(by, "handoff", `Handing command to ${to}. State: ${summary}`);
    for (const [role, person] of this.roles) if (person === to && role !== "commander") this.roles.delete(role);
    this.roles.set("commander", to);
    this.record(to, "handoff", `${to} has command.`);
  }

  decide(by: string, decision: string): void {
    this.requireCommander(by);
    this.record(by, "decision", decision);
  }

  act(by: string, action: string): void {
    this.record(by, "action", action);
  }

  postUpdate(by: string, text: string): void {
    const allowed = [this.commander, this.roles.get("communications")];
    if (!allowed.includes(by)) throw new IncidentError("Updates go through the communications lead or commander.");
    this.lastUpdateAt = this.now();
    this.record(by, "update", text);
  }

  setPhase(by: string, phase: Phase): void {
    this.requireCommander(by);
    this.phase = phase;
    this.record(by, "phase", `Incident is now ${phase}.`);
  }

  setSeverity(by: string, severity: Severity): void {
    this.requireCommander(by);
    this.severity = severity;
    this.record(by, "decision", `Severity changed to ${severity}.`);
  }

  updateOverdueByMinutes(): number {
    if (this.phase === "resolved") return 0;
    const elapsed = (this.now().getTime() - this.lastUpdateAt.getTime()) / 60_000;
    return Math.max(0, Math.floor(elapsed - this.updateEveryMinutes[this.severity]));
  }

  timeline(): readonly LogEntry[] {
    return this.log;
  }

  private requireCommander(by: string): void {
    if (by !== this.commander) throw new IncidentError(`Only the commander (${this.commander}) can do that.`);
  }

  private record(by: string, kind: LogEntry["kind"], text: string): void {
    this.log.push({ at: this.now(), by, kind, text });
  }
}

// Usage: a payments outage in the small hours
let clock = new Date("2026-05-02T02:40:00Z");
const tick = (minutes: number) => (clock = new Date(clock.getTime() + minutes * 60_000));

const incident = new Incident("INC-3107", "Payments API 5xx errors", "SEV1", "amara", undefined, () => clock);
incident.assign("amara", "operations", "jonas");
incident.assign("amara", "communications", "li");
incident.assign("amara", "scribe", "priya");

incident.act("jonas", "Error rate began at 02:31, same minute as deploy payments-api v412.");
incident.decide("amara", "Roll back payments-api to v411. No other changes until the rollback completes.");
tick(9);
incident.postUpdate("li", "Investigating elevated payment failures. Next update by 03:05.");
tick(12);
incident.act("jonas", "Rollback complete; error rate back under 0.1%.");
incident.setPhase("amara", "mitigated");

tick(20);
if (incident.updateOverdueByMinutes() > 0) console.log("Reminder: stakeholder update is overdue.");

incident.handOff("amara", "sam", "Mitigated by rollback of v412; root cause unknown; monitoring for 30 minutes.");
incident.setPhase("sam", "resolved");
console.table(incident.timeline());
```

这个类强制执行了最重要的那些习惯：只有指挥官可以作出决定和更改阶段，指挥官不能同时被分配一个动手操作的角色，利益相关方的更新通过一个渠道、按照取决于严重程度的节奏发出，而交接是显式的并被记录下来的。一切都会进入一条时间线，记录员和事后复盘的作者可以直接使用它。

## 何时使用

- 任何一次带有客户影响、需要不止一位响应人员的事故。
- 跨越团队边界的事故，在那里没有任何人天然地对所有相关人员拥有权威。
- 需要轮班交接的长时间事故。
- 安全事故和数据丢失事件，在那里决定带有法律或监管方面的分量，并且必须被记录下来。
- 计划中的高风险事件，例如一次大型迁移或一次[演练日](../演练日/)，把它们当作事故来运行，使各个角色得到练习。

## 何时不使用

- 一条单一的警报，一位工程师遵循一份[运行手册](../运行手册/)就可以在几分钟内解决；正式的角色只会增加仪式感而没有任何好处。
- 缓慢发展的问题，例如逐渐的性能下降，它们更适合作为普通的、有优先级的工作来处理。
- 作为一种永久的管理结构。指挥权在事件期间有效，并在事件关闭时结束。
- 当没有任何人接受过培训时。一位没有经过培训的 IC 在压力之下常常会退回去进行调试；先进行练习，哪怕只是桌面演练。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 一个明确的决策者能防止相互冲突的操作。 | 让一位资深的或训练有素的人离开了动手操作的工作。 |
| 响应人员可以保持专注，因为利益相关方由一个专门的角色来服务。 | 增加了可见的流程，对于小事故来说可能会显得官僚。 |
| 通过增加层级而不是增加混乱来进行扩展。 | 需要培训和练习，才能在真实的压力之下发挥作用。 |
| 作为副产品，为事后复盘产生了一条准确的时间线。 | 一位糟糕的 IC 可能会让每一个操作都必须经过批准，从而拖慢响应。 |
| 正式的交接让长时间的事故变得可以承受。 | 事故期间的权威可能会与正常的团队层级发生冲突。 |

核心矛盾在于专业知识与协调之间。你最好的工程师常常既是最想领导的那个人，也是你最需要坐在键盘前的那个人。事件指挥通过让协调成为一项独立的、受人尊重的技能来解决这个问题：IC 不需要是最资深的人或者最深入的专家，只需要是掌握全局的那个人。采用这个模式的团队通常会发现，一位冷静而训练有素的 IC 比任何一位专家都更能缩短事故的时间。

## 实现要点

- **保持一个由训练有素的 IC 组成的轮换组**，它独立于工程值班轮换，或者叠加在其之上，使大型事故总是有一位指挥官可用。
- **定义严重程度级别**，使用与客户影响或一个[服务等级目标](../服务等级目标/)相关联的具体标准，并把更新的节奏和所需的角色与严重程度挂钩。
- **每一次事件使用一个事件频道和一个通话。** 旁支的对话放在讨论串中，或者放在由运营负责人所拥有的单独的工作线频道中。
- **在执行有风险的操作之前问一句“有没有强烈的反对意见？”** 这是一种在不引发争论的情况下暴露顾虑的快速方式。
- **发布角色清单**，使一位刚被分配的记录员或沟通负责人确切地知道要做什么。
- **优先使用可逆的缓解措施**：回滚、功能开关、故障转移。为每一项都记录一个时间戳，以便判断它的效果。
- **在一个共享的仪表盘上观察[黄金信号](../黄金信号/)**，使每一个人都从同样的数据出发进行推理。
- **进行练习。** 带着显式的角色进行桌面演练和演练日；一个人第一次担任 IC 不应该是在凌晨 3 点。

## 已知应用

- 事件指挥系统是在 20 世纪 70 年代的加利福尼亚山火之后开发出来的，它是全美国应急响应的标准，并通过诸如 IS-100 之类的 FEMA 课程进行教授。
- Google 的 SRE 组织在 *Site Reliability Engineering* 第 14 章中描述了一种带有事件指挥官、运营、沟通和计划角色的事件指挥结构。
- PagerDuty 把它的事件响应流程，包括事件指挥官、记录员和领域专家等角色，作为一份开放指南发布出来。
- Atlassian 的 Incident Management Handbook 描述了一种类似的角色结构。

## 相关模式

- [无责事后复盘](../无责事后复盘/)：随后的学习；记录员的日志会成为它的时间线。
- [运行手册](../运行手册/)：为响应人员提供已知的程序，使 IC 可以放心地进行委派。
- [演练日](../演练日/)：演练事故，包括演练指挥角色本身。
- [服务等级目标](../服务等级目标/)：定义了决定严重程度的用户影响。
- [错误预算](../错误预算/)：帮助决定在缓解期间和之后可以接受多少风险。
- [黄金信号](../黄金信号/)：响应人员在事故期间所观察的、关于服务健康状况的共享视图。
- [英雄开发者](../英雄开发者/)：这个模式所取代的反模式，其中一个人独自既负责协调又负责修复。

## 参考文献与延伸阅读

- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 14 章，“Managing Incidents”。<https://sre.google/sre-book/managing-incidents/>
- Betsy Beyer、Niall Richard Murphy、David K. Rensin、Kent Kawahara 和 Stephen Thorne（编），*The Site Reliability Workbook*，O'Reilly，2018 年，第 9 章，“Incident Response”。<https://sre.google/workbook/incident-response/>
- PagerDuty，“Incident Response”文档，包括“Different Roles”。<https://docs.pagerduty.com/ops-guides/incident-response-guide/different-roles>
- FEMA，“IS-100.c: Introduction to the Incident Command System”，Emergency Management Institute。<https://training.fema.gov/programs/independent-study/courseoverview.aspx?code=IS-100.c&lang=en>
- Atlassian，Incident Management Handbook。<https://www.atlassian.com/incident-management/handbook>
- Wikipedia，“Incident Command System”。<https://en.wikipedia.org/wiki/Incident_Command_System>
- Jesse Robbins、Kripa Krishnan、John Allspaw 和 Tom Limoncelli，“Resilience Engineering: Learning to Embrace Failure”，ACM Queue，第 10 卷，第 9 期，2012 年。<https://queue.acm.org/detail.cfm?id=2371297>
