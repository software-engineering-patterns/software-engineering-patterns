---
title: 演练日
slug: 演练日
category: devops
kind: pattern
summary: 安排一次经过排练的演习，由团队有意地引发或模拟一次失败，然后观察系统和人员如何响应，以便在一次真实的事故之前找到弱点。
aliases:
  - 灾难恢复测试
  - DiRT
  - 故障演练
  - Disaster Recovery Testing
  - Failure Drill
tags:
  - resilience
  - incident-management
  - site-reliability-engineering
  - testing
related:
  - 混沌工程
  - 事件指挥
  - 无责事后复盘
  - 运行手册
  - 故障转移
  - 服务等级目标
  - 合成监控
  - 断路器
---
# 演练日

## 概要

演练日是一次计划好的、有时间限制的演习，一个团队在其中向系统注入一次真实的失败（或者在纸面上推演一次），并练习检测它、响应它以及从中恢复。它同时检验技术、监控、运行手册和人员。就像一次[消防演习](https://en.wikipedia.org/wiki/Fire_drill)一样，它的价值来自于在受控的条件下排练那些否则只能在一次真实的紧急情况中学到的东西。

## 别名

灾难恢复测试（Disaster Recovery Testing，DiRT，这是 Google 为其全公司范围的项目所起的名字）、故障演练（failure drill）、韧性演习（resilience exercise）。一个只在纸面上进行的版本通常被称为桌面演练。

## 意图

通过在你选择的时间、在有人准备好观察、干预和学习的情况下有意地引发特定的失败，建立起一个系统及其团队能够处理这些失败的、有根据的信心。

## 问题

你的库存服务运行在两个可用区中，其数据库具有自动的[故障转移](../故障转移/)。架构图上是这么说的，设计审查也批准了它，而这次故障转移从未在生产环境中真正发生过。一天晚上，一个可用区断电了。副本被提升为主节点，但由于一个缓存的 DNS 条目，应用的连接池在二十分钟里一直在尝试旧主节点的地址。本应触发的警报被路由到了一个上个季度已经改名的团队。值班工程师找到了故障转移的运行手册，其中提到的一个仪表盘已经不存在了。

这些弱点中的每一个都是可以被发现的。它们中没有一个会在单元测试、集成测试或设计审查中显现出来，因为它们存在于组件、配置和人员之间的缝隙中。知道恢复能否发挥作用的唯一可靠方式，就是让它发生。问题在于，你是在一个星期三的下午 2 点、在整个团队的注视下让它发生，还是等着它在一个假日的凌晨 2 点发生。

## 背景与制约因素

- **恢复路径会腐烂。** 只在失败期间运行的代码和配置得到的锻炼最少，漂移得也最快。
- **人需要练习。** 从未见过一次故障转移的响应人员，在一次真实的故障转移中会既慢又焦虑。
- **监控在触发之前是未经证明的。** 一条从未触发过的警报可能配置错误、路由错误，或者是沉默的。
- **注入失败是有风险的。** 一次演练日可能会造成它原本要预防的那种中断，所以它需要保护措施以及一种停止的方式。
- **时间和注意力是稀缺的。** 进行演习会花费本可以用于功能的工程时间。
- **生产环境与预发布环境不同。** 最有价值的发现来自真实的环境，而这会提高风险。

## 解决方案

把失败当作需要排练的东西。一个团队挑选一个场景，写下它预期会发生什么，以一种受控的方式注入失败，观察实际发生了什么，并把差异写下来。在亚马逊以“灾难大师”（Master of Disaster）的头衔主持这类演习的 Jesse Robbins，从他的消防背景中带来了“演练日”（game day）这个术语；Google 的 DiRT 项目则把这个想法扩展到了整个公司。

一次演练日有这些参与者：

- **游戏主持人（或引导者）**：设计场景，控制注入，并且可以叫停演习。他们知道什么正在被破坏；响应人员则可能不知道。
- **响应人员**：值班工程师和服务所有者，他们像在真实情况下那样检测和处理失败，如果场景需要，就使用[事件指挥](../事件指挥/)中的角色。
- **观察员**：记录发生了什么、人们在哪里犹豫、他们打开了哪些仪表盘，以及哪些文档让他们失望了。
- **利益相关方**：支持团队、面向客户的团队以及依赖方团队，他们会事先得到通知，使他们可以把一次演习与一次真实的中断区分开来。

以及这些步骤：

1. **选择一个场景**，它要基于真实的风险：失去一个可用区、一个依赖超时、一个证书过期、一位关键工程师无法联系、一次数据库恢复。
2. **用用户可见的行为陈述一个假设**：“如果一个可用区失败，结账成功率会保持在 99% 以上，并且数据库会在 60 秒之内完成故障转移。”
3. **定义爆炸半径和中止条件。** 限制范围（一个地区、一定百分比的流量、一个非关键的租户），并商定一些一旦触及就立即停止演习的硬性限制。
4. **宣布它**，并确保回滚已经准备就绪。
5. **注入并观察。** 对照假设，观察检测时间、响应、恢复和用户影响。
6. **恢复并复盘。** 让系统恢复正常，然后以[无责事后复盘](../无责事后复盘/)的风格审查有哪些事情让你感到意外，并提交行动项。

## 结构

```mermaid
sequenceDiagram
    participant GM as Game master
    participant Sys as Production system
    participant Mon as Monitoring
    participant R as Responders
    GM->>Mon: Confirm steady state
    GM->>Sys: Inject failure (limited blast radius)
    Sys-->>Mon: Metrics change
    Mon-->>R: Alert fires (or not)
    R->>Sys: Diagnose and mitigate using runbooks
    GM->>Mon: Check abort conditions continuously
    alt Abort condition hit
        GM->>Sys: Roll back injection immediately
    end
    GM->>Sys: End injection
    GM->>R: Debrief and record findings
```

游戏主持人拥有实验和安全网；响应人员拥有响应。监控位于两者之间，它和系统一样都是被测试的对象。在整个过程中，游戏主持人都在观察中止条件，并可以在任何时刻结束演习。复盘让循环闭合：假设与现实之间的每一个差距都会成为一个行动项。

## 示例

演练日主要是一个关于人的事件，但注入和护栏应当放在代码中，使它们可以重复并且是安全的。这个 TypeScript 运行器接受一个带有假设、中止条件以及一个注入和与之匹配的回滚的场景，然后记录下发生的一切，供复盘使用。

```typescript
interface MetricsClient {
  value(query: string): Promise<number>;
}

interface Injection {
  description: string;
  start(): Promise<void>;
  rollback(): Promise<void>;
}

interface Expectation {
  name: string;
  query: string;
  holds: (value: number) => boolean;
}

interface GameDayScenario {
  name: string;
  hypothesis: string;
  steadyState: Expectation[];
  abortIf: Expectation[];
  injection: Injection;
  durationMs: number;
  sampleEveryMs: number;
}

interface Observation {
  at: Date;
  name: string;
  value: number;
  ok: boolean;
}

export interface GameDayReport {
  scenario: string;
  hypothesis: string;
  outcome: "hypothesis-held" | "hypothesis-failed" | "aborted" | "not-started";
  observations: Observation[];
  notes: string[];
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function runGameDay(s: GameDayScenario, metrics: MetricsClient): Promise<GameDayReport> {
  const report: GameDayReport = {
    scenario: s.name,
    hypothesis: s.hypothesis,
    outcome: "not-started",
    observations: [],
    notes: [],
  };

  const sample = async (checks: Expectation[]): Promise<Observation[]> =>
    Promise.all(
      checks.map(async (c) => {
        const value = await metrics.value(c.query);
        return { at: new Date(), name: c.name, value, ok: c.holds(value) };
      }),
    );

  const baseline = await sample(s.steadyState);
  report.observations.push(...baseline);
  if (baseline.some((o) => !o.ok)) {
    report.notes.push("System was not in steady state; exercise not started.");
    return report;
  }

  report.notes.push(`Injecting: ${s.injection.description}`);
  await s.injection.start();
  let hypothesisHeld = true;

  try {
    const deadline = Date.now() + s.durationMs;
    while (Date.now() < deadline) {
      await sleep(s.sampleEveryMs);
      const guards = await sample(s.abortIf);
      const steady = await sample(s.steadyState);
      report.observations.push(...guards, ...steady);

      const tripped = guards.find((o) => !o.ok);
      if (tripped) {
        report.outcome = "aborted";
        report.notes.push(`Abort condition "${tripped.name}" hit with value ${tripped.value}.`);
        return report;
      }
      if (steady.some((o) => !o.ok)) hypothesisHeld = false;
    }
    report.outcome = hypothesisHeld ? "hypothesis-held" : "hypothesis-failed";
    return report;
  } finally {
    await s.injection.rollback();
    report.notes.push("Injection rolled back.");
  }
}

// Usage: block the primary database in one zone for checkout's canary tenant
declare const metrics: MetricsClient;
declare const networkPolicy: {
  denyEgress(service: string, target: string, zone: string): Promise<void>;
  restoreEgress(service: string, target: string, zone: string): Promise<void>;
};

const zoneDbOutage: GameDayScenario = {
  name: "Orders database primary unreachable from zone us-east-1a",
  hypothesis: "Checkout success stays above 99% and p99 latency below 800 ms while the database fails over.",
  steadyState: [
    { name: "checkout success rate", query: "checkout_success_ratio{tenant='canary'}[1m]", holds: (v) => v >= 0.99 },
    { name: "checkout p99 ms", query: "checkout_latency_p99_ms{tenant='canary'}[1m]", holds: (v) => v < 800 },
  ],
  abortIf: [
    { name: "global checkout success", query: "checkout_success_ratio[1m]", holds: (v) => v >= 0.97 },
    { name: "payment errors per minute", query: "payment_errors_total[1m]", holds: (v) => v < 50 },
  ],
  injection: {
    description: "Deny egress from checkout pods in us-east-1a to orders-db primary.",
    start: () => networkPolicy.denyEgress("checkout", "orders-db-primary", "us-east-1a"),
    rollback: () => networkPolicy.restoreEgress("checkout", "orders-db-primary", "us-east-1a"),
  },
  durationMs: 10 * 60_000,
  sampleEveryMs: 15_000,
};

const report = await runGameDay(zoneDbOutage, metrics);
console.log(report.outcome, report.notes);
```

如果系统已经不健康了，运行器会拒绝启动，它会在每一次采样时检查中止条件，并且始终在一个 `finally` 块中进行回滚，即使采样抛出了异常。稳态检查编码了假设；中止检查编码了安全限制，它们被有意地设计得比假设更宽松、更宽泛。代码无法捕获的东西会进入复盘：警报是否到达了正确的人、他们花了多长时间才理解它，以及[运行手册](../运行手册/)是否正确。

## 何时使用

- 在依赖一个你从未演练过的恢复机制之前，例如可用区故障转移、备份恢复或地区疏散。
- 在重大的架构变化、迁移或新的依赖之后。
- 在一个低风险的环境中培训新的值班工程师和事件指挥官。
- 验证警报、仪表盘和[合成监控](../合成监控/)能够捕获你所关心的失败。
- 针对关键路径定期进行，使恢复路径不会悄悄地腐烂。
- 当你刚开始进行韧性测试，还没有准备好进行持续的自动化实验时。

## 何时不使用

- 当系统在你要测试的领域中存在已知的、尚未修复的弱点时。先修复它们；一次演练日应当检验你的信念，而不是以你的客户为代价来确认一个已知的缺口。
- 当你没有可靠的方式来停止注入或进行回滚时。
- 当监控太弱，无法分辨用户是否受到影响时；那样你就是在盲目地破坏东西。
- 在业务高峰期、冻结期间，或者在一次真实的事故正在进行的时候。
- 作为针对成熟系统的持续[混沌工程](../混沌工程/)的替代品，在那里自动化的实验能提供更广泛、更频繁的覆盖。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在客户之前发现恢复路径、监控和文档中的弱点。 | 如果保护措施失效，可能会造成真实的客户影响。 |
| 在真实但受控的压力之下训练人，而不仅仅是训练系统。 | 会花费好几位工程师一整块专注的时间。 |
| 为故障转移和灾难恢复方面的说法建立起有根据的信心。 | 只覆盖某个人想到要设计的那些场景。 |
| 暴露诸如路由错误的警报或不清晰的所有权之类的组织问题。 | 事先宣布的演习可能不那么真实，因为每一个人都处于警觉和准备就绪的状态。 |
| 结果是具体的，并且很容易排定优先级。 | 如果行动项没有像事后复盘的行动项那样被跟踪，发现就会被浪费掉。 |

核心矛盾在于真实性与安全性之间。演习越接近一次真实的失败（生产环境、不事先宣布、范围广泛），它教给你的就越多，风险也就越大。大多数团队应当从一个预生产环境或一次桌面推演开始，然后转到生产环境中、带着一个很小的爆炸半径和严格的中止条件进行，并随着信心的增长而扩大范围。一次从不冒任何风险的演练日通常什么也教不了；一次冒了太大风险的演练日则会变成事故本身。

## 实现要点

- **演练日与混沌工程。** [混沌工程](../混沌工程/)是在一个系统上进行实验以建立对其行为的信心的更广泛的学科，常常使用持续的、自动化的实验。演练日是一次计划好的、以人为中心的事件，它可能使用同样的工具，但除了测试系统之外，还专注于排练响应。许多团队从演练日开始，然后逐渐发展到持续的混沌实验。
- **演练日与事后复盘。** [无责事后复盘](../无责事后复盘/)是从一次已经发生在你身上的失败中学习；演练日则制造出失败，使你可以按照自己的时间表学习。对两者使用同样的书面格式。
- **从桌面演练开始。** 讨论一下“主数据库没了，你会怎么做？”不花任何成本，并且常常会揭示出没有人知道备份在哪里。
- **让中止条件可以度量**，并且比假设更宽泛，并给游戏主持人单方面停止演习的权力。
- **轮换角色。** 让初级工程师在演练日期间担任事件指挥官；那是学习的最安全的地方。
- **测试人的维度。** 有些演习会移除一位关键人员（“Pat 正在飞机上”），以发现知识孤岛。
- **跟踪发现。** 每一个意外都会成为一个有所有者的行动项，与事后复盘的行动项完全一样。

## 已知应用

- 亚马逊在 21 世纪头十年的中期由 Jesse Robbins 主持进行演练日；AWS 现在在它的 Well-Architected Framework 指南中描述了演练日。
- Google 的灾难恢复测试（DiRT）项目进行全公司范围的演习，Kripa Krishnan 在 ACM Queue 中对此进行了描述。
- Netflix 的混沌实践从诸如 Chaos Monkey 之类的工具发展为结构化的实验，Casey Rosenthal 和 Nora Jones 对此进行了记录。
- 许多云提供商现在都提供了用于演练日和混沌实验的托管故障注入服务。

## 相关模式

- [混沌工程](../混沌工程/)：持续的、实验性的学科；演练日是它的计划好的、以团队为中心的形式。
- [事件指挥](../事件指挥/)：一次演练日所排练的响应结构。
- [无责事后复盘](../无责事后复盘/)：复盘所使用的审查格式。
- [运行手册](../运行手册/)：在演习期间得到验证，并且常常会被更正。
- [故障转移](../故障转移/)：演练日的一个常见主题，因为在其他情况下它很少运行。
- [服务等级目标](../服务等级目标/)：为假设和中止条件提供可度量的阈值。
- [合成监控](../合成监控/)：帮助在注入期间检测用户影响。
- [断路器](../断路器/)：一种韧性机制，一次演练日可以验证它的真实行为。

## 参考文献与延伸阅读

- Jesse Robbins、Kripa Krishnan、John Allspaw 和 Tom Limoncelli，“Resilience Engineering: Learning to Embrace Failure”，ACM Queue，第 10 卷，第 9 期，2012 年。<https://queue.acm.org/detail.cfm?id=2371297>
- Kripa Krishnan，“Weathering the Unexpected”，ACM Queue，第 10 卷，第 9 期，2012 年。<https://queue.acm.org/detail.cfm?id=2371516>
- Casey Rosenthal 和 Nora Jones，*Chaos Engineering: System Resiliency in Practice*，O'Reilly，2020 年。
- “Principles of Chaos Engineering”。<https://principlesofchaos.org/>
- Amazon Web Services，AWS Well-Architected Framework，Reliability Pillar（演练日）。
- Microsoft，“Architecture strategies for designing a reliability testing strategy”，Azure Well-Architected Framework。<https://learn.microsoft.com/en-us/azure/well-architected/reliability/reliability-test>
- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 14 章，“Managing Incidents”。<https://sre.google/sre-book/managing-incidents/>
- Wikipedia，“Chaos engineering”。<https://en.wikipedia.org/wiki/Chaos_engineering>
