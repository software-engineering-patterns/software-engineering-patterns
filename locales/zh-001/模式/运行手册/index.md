---
title: 运行手册
slug: 运行手册
category: devops
kind: pattern
summary: 事先写下诊断和处理某一种特定运维情况的具体步骤，从发出信号的警报中链接到它们，并在这些步骤稳定之后把它们自动化。
aliases:
  - 剧本
  - 标准作业程序
  - Playbook
  - Standard Operating Procedure
tags:
  - site-reliability-engineering
  - incident-response
  - on-call
  - automation
related:
  - 事件指挥
  - 无责事后复盘
  - 演练日
  - 文档即代码
  - 服务等级目标
  - 黄金信号
  - 合成监控
  - 基础设施即代码
---
# 运行手册

## 概要

运行手册是针对一种运维情况的书面程序：一条警报意味着什么，如何确认问题，要检查什么，哪些操作是安全的，以及何时进行升级。它是由了解系统的人在平静的条件下编写的，使在凌晨 3 点值班的任何人都可以快速而安全地采取行动，而无需重新发现一切。好的运行手册直接从警报中链接，与代码放在一起，在实践中得到检验，并逐步转化为自动化。

## 别名

剧本（Playbook，Google SRE 系列书籍对特定于警报的指导所使用的术语），以及在更正式的运维环境中的[标准作业程序](https://en.wikipedia.org/wiki/Standard_operating_procedure)（Standard Operating Procedure）。有些组织会区分这两者：运行手册用于例行的、可重复的任务，剧本用于响应某一类事故。本条目同时涵盖两者，因为其模式是相同的。

## 意图

通过把专家的知识记录为显式的、可执行的、经过验证的步骤，并在响应人员恰好需要它们的时间和地点提供出来，减少处理已知运维情况所需的时间和风险。

## 问题

一个外卖平台在凌晨 2:40 呼叫了它的值班工程师：`PaymentEventsConsumerLag high`。这位工程师三个星期前才加入团队。这条警报没有任何描述。他们打开消费者的仪表盘，看到延迟在不断攀升，但不知道这是否紧急、是否影响到了客户，也不知道通常的原因是什么。他们搜索聊天记录，找到了一个八个月前的帖子，其中有人重启了“那个消费者”，然后情况有所改善。他们重启了它。延迟下降了五分钟，然后又开始攀升。到了 3:30，他们叫醒了一位资深工程师，后者立刻就知道了：一条毒消息卡在了一个分区的头部，修复的办法是用一条管理命令把它移到死信主题中，然后添加一条重试规则。这位资深工程师之前已经这样做过四次了。这些知识只存在于一个人的脑子里。

这次事故的每一次重演都意味着一个小时的服务降级、两个人的睡眠，以及一次有风险的临时操作。更糟糕的是，那次看起来有帮助的重启实际上是有害的：它触发了一次再平衡，短暂地让健康的分区也停滞了。

## 背景与制约因素

- **压力会降低判断力。** 在夜里被叫醒、承受着压力、客户受到影响的人，会犯下他们在白天绝不会犯的错误。清单会有所帮助，正如 Atul Gawande 在 *The Checklist Manifesto* 中所记录的那样。
- **专业知识的分布是不均匀的。** 值班轮换中包括新的团队成员，以及来自其他团队、只通过仪表盘了解一个服务的人。
- **时间很重要。** SRE 一书的引言报告说，与临场发挥相比，事先在一份剧本中记录最佳实践，让平均修复时间改善了大约三倍。
- **系统会变化。** 一份为去年的架构编写的运行手册，今天可能会变得非常危险。
- **编写很廉价；维护则不然。** 一百份没有人审查的运行手册，会比它们所描述的系统腐烂得更快。
- **重复意味着应当自动化。** 一个每周都要手工执行的程序就是[琐事](https://sre.google/sre-book/eliminating-toil/)（toil），而描述它的运行手册就是应当取代它的那个程序的规格。
- **并不是每一种情况都可以脚本化。** 新颖的失败需要诊断和判断，而不是一份配方。

## 解决方案

为每一条警报和每一项反复出现的运维任务编写一个简短而具体的程序，并把它放在响应人员首先会查看的地方：就在警报本身之中。

一份有用的运行手册包含：

- **标题和触发条件**：它涵盖哪一条警报或哪一种情况，以及一个返回那条警报的链接。
- **影响**：当它触发时用户会体验到什么，以及它有多紧急。这让响应人员可以迅速地决定是否要宣布一次事件，并引入[事件指挥](../事件指挥/)。
- **诊断**：带有精确的命令、查询或仪表盘链接的具体检查，以及每一种结果意味着什么。按照从最可能、最廉价到最不可能、最昂贵的顺序排列它们。
- **缓解**：能够快速而安全地减少用户影响的操作，例如回滚、故障转移、横向扩展或者禁用一个功能，每一项都附有它的风险以及如何验证它已经生效。
- **升级**：何时停止遵循运行手册，以及要打电话给谁，包括依赖的所有者。
- **背景**：用几行文字说明组件是如何工作的，以及指向架构文档的链接，供需要在步骤之外进行推理的响应人员使用。
- **元数据**：所有者、最后一次审查的日期，以及最后一次被使用的时间。

参与者有：

- **警报**：携带一个指向它的运行手册的链接，例如在一个诸如 `runbook_url` 之类的注解中。
- **运行手册**：与服务一起进行版本控制的文档，最好像代码一样接受审查（[文档即代码](../文档即代码/)）。
- **响应人员**：遵循它并记录自己做了什么的值班工程师。
- **自动化**：实现各个步骤的脚本或工具，从只读的诊断开始，逐步发展到安全的修复。
- **反馈循环**：事后复盘、演练日以及每一个值班班次，都会在现实与页面不符时更新运行手册。

运行手册会沿着一个谱系演进：一个书面的页面，然后是一个带有可复制粘贴命令的页面，然后是一个运行诊断并提供修复操作供批准的工具，最后是完全自动化的修复，到那时这条警报根本就不再需要一个人了。

## 结构

```mermaid
flowchart LR
    Alert[Alert fires] -->|runbook_url| RB[Runbook]
    RB --> Diag[Diagnostic steps]
    Diag --> Decide{Known cause?}
    Decide -->|yes| Mit[Mitigation steps]
    Decide -->|no| Esc[Escalate or declare incident]
    Mit --> Verify{Impact gone?}
    Verify -->|yes| Record[Record actions in timeline]
    Verify -->|no| Esc
    Record --> Review[Postmortem and runbook update]
    Esc --> Review
    Review -->|edits and automation| RB
```

警报直接链接到它的运行手册。响应人员运行诊断，这些诊断要么识别出一个带有书面缓解措施的已知原因，要么表明这种情况是新的，在这种情况下，运行手册的任务是迅速地移交给升级流程。每一次使用都以一份关于发生了什么的记录结束，而随后的审查会把更正和新的自动化反馈到运行手册中。

## 示例

运行手册通常以 Markdown 起步，这没有任何问题。一旦步骤稳定下来，把它们编码为代码就能得到有类型的、可测试的、可审计的程序。下面的 TypeScript 把一份运行手册建模为一系列步骤，其中诊断步骤以只读的方式自动运行，而会改变状态的步骤需要响应人员的显式确认。每一个步骤都会被写入事件时间线中。

```typescript
type StepKind = "diagnostic" | "mitigation";

interface StepContext {
  incidentId: string;
  responder: string;
  findings: Map<string, unknown>;
  confirm(question: string): Promise<boolean>;
  log(message: string): Promise<void>;
}

interface RunbookStep {
  id: string;
  kind: StepKind;
  description: string;
  applies?(ctx: StepContext): boolean; // skip steps that do not match the findings
  // Returns "continue", "stop" (resolved), or "escalate".
  run(ctx: StepContext): Promise<"continue" | "stop" | "escalate">;
}

interface Runbook {
  id: string;
  alert: string;
  owner: string;
  lastReviewed: string;
  impact: string;
  escalateTo: string;
  steps: readonly RunbookStep[];
}

export async function execute(runbook: Runbook, ctx: StepContext): Promise<"resolved" | "escalated" | "completed"> {
  await ctx.log(`Started runbook ${runbook.id} (reviewed ${runbook.lastReviewed}). Impact: ${runbook.impact}`);
  for (const step of runbook.steps) {
    if (step.applies && !step.applies(ctx)) continue;
    if (step.kind === "mitigation") {
      const ok = await ctx.confirm(`${step.description}. Run this now?`);
      if (!ok) {
        await ctx.log(`Skipped ${step.id} at responder's request`);
        continue;
      }
    }
    await ctx.log(`Running ${step.id}: ${step.description}`);
    const outcome = await step.run(ctx);
    if (outcome === "stop") {
      await ctx.log(`Resolved by ${step.id}`);
      return "resolved";
    }
    if (outcome === "escalate") {
      await ctx.log(`Escalating to ${runbook.escalateTo} after ${step.id}`);
      return "escalated";
    }
  }
  return "completed";
}
```

下面是针对问题一节中消费者延迟警报的运行手册，其中写下了那位资深工程师的知识。诊断步骤会区分一条毒消息（一个分区卡住了）和容量不足（所有的分区都在延迟），然后才提出相应的操作。

```typescript
interface PartitionLag { partition: number; lag: number; committedOffsetAgeSeconds: number }

declare const kafkaAdmin: {
  consumerLag(group: string): Promise<PartitionLag[]>;
  moveHeadToDeadLetter(group: string, topic: string, partition: number): Promise<{ offset: number }>;
};
declare const deployments: { scale(service: string, replicas: number): Promise<void>; replicas(service: string): Promise<number> };

const GROUP = "payment-events-consumer";
const TOPIC = "payment-events";

export const paymentConsumerLag: Runbook = {
  id: "payment-events-consumer-lag",
  alert: "PaymentEventsConsumerLag",
  owner: "payments-platform",
  lastReviewed: "2024-10-02",
  impact: "Order status updates and receipts are delayed; payments themselves still succeed.",
  escalateTo: "payments-platform secondary on-call",
  steps: [
    {
      id: "classify-lag",
      kind: "diagnostic",
      description: "Check whether lag is on one partition (stuck) or all partitions (capacity)",
      async run(ctx) {
        const lags = await kafkaAdmin.consumerLag(GROUP);
        const stuck = lags.filter((p) => p.lag > 1_000 && p.committedOffsetAgeSeconds > 300);
        ctx.findings.set("stuckPartitions", stuck.map((p) => p.partition));
        ctx.findings.set("allLagging", lags.every((p) => p.lag > 1_000));
        await ctx.log(`Stuck partitions: ${stuck.map((p) => p.partition).join(", ") || "none"}`);
        return "continue";
      },
    },
    {
      id: "skip-poison-message",
      kind: "mitigation",
      description: "Move the head message of each stuck partition to the dead-letter topic (do NOT restart the consumer)",
      applies(ctx) {
        const stuck = ctx.findings.get("stuckPartitions") as number[];
        return stuck.length > 0 && stuck.length <= 2; // the poison-message pattern
      },
      async run(ctx) {
        const stuck = ctx.findings.get("stuckPartitions") as number[];
        for (const partition of stuck) {
          const { offset } = await kafkaAdmin.moveHeadToDeadLetter(GROUP, TOPIC, partition);
          await ctx.log(`Moved partition ${partition} offset ${offset} to dead-letter topic`);
        }
        return "stop";
      },
    },
    {
      id: "scale-out",
      kind: "mitigation",
      description: "All partitions lagging: scale the consumer by 50% (max 12 replicas, one per partition)",
      async run(ctx) {
        if (ctx.findings.get("allLagging") !== true) return "escalate"; // unknown shape of lag
        const current = await deployments.replicas(GROUP);
        const target = Math.min(12, Math.ceil(current * 1.5));
        if (target === current) return "escalate";
        await deployments.scale(GROUP, target);
        await ctx.log(`Scaled from ${current} to ${target} replicas; watch lag for 10 minutes`);
        return "stop";
      },
    },
  ],
};
```

“不要重启消费者”这条说明编码了那次重启让情况变得更糟的事故中得到的教训。因为运行手册位于服务的代码仓库中，所以修改分区数量或消费者行为的那个拉取请求，也正是审查者看到依赖于它们的运行手册的地方。同样的步骤可以在一个聊天工具或一个命令行界面中暴露出来，使响应人员可以在手机上跟着操作。

## 何时使用

- 一条警报可能会触发，而负责响应的人可能并不是构建这个服务的人。
- 一种运维情况会反复出现：一种已知的失败模式、一次证书轮换、一次故障转移、一次数据回填。
- 一项任务风险很大或者足够罕见，以至于人们在两次发生之间会忘记细节，例如一次地区故障转移或一次数据库恢复。
- 你希望在不增加风险的情况下，把值班分摊给一个更大的轮换组，其中包括较新的工程师。
- 你正在走向把一个手工程序自动化的道路上，并且首先需要一份商定的规格。

## 何时不使用

- 作为修复原因的替代品。如果同一份运行手册每周都要执行，那么这份运行手册就是在记录一个缺陷或琐事；把问题自动化掉或者消除掉。
- 对于新颖的事故。一份运行手册无法预见一切；试图为每一种可以想象的失败编写一份运行手册，会产生一个没有人能够搜索的库。改为投资于良好的诊断、[黄金信号](../黄金信号/)和升级。
- 当没有人拥有或审查它时。一份告诉响应人员故障转移到一个已经退役的地区的过时运行手册，比没有运行手册更糟糕。
- 作为一篇冗长的叙述。如果一位响应人员必须读完三页才能找到第一个操作，那就重写它。
- 对于本不应该存在的警报。如果运行手册的第一步是“除非它持续一个小时，否则忽略它”，那就去修复这条警报。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 缩短了针对已知失败模式进行缓解的时间 | 必须随着系统的变化而维护，否则就会变得危险 |
| 让经验较少的响应人员也能安全地采取行动 | 在需要判断的时候，可能会助长机械地遵循步骤 |
| 在人员离开之前捕获部落知识 | 编写好的运行手册会占用本已很忙的人的时间 |
| 为自动化创建了一份规格 | 庞大的运行手册集合会变得难以搜索和信任 |
| 让事故中的操作保持一致并可审计 | 一旦运行手册的步骤用完，响应人员可能就会停止探索 |

核心矛盾在于配方与理解之间。一份运行手册在足够具体、半睡半醒也能遵循的时候最有价值，然而最伤人的情况恰恰是那些与任何配方都不匹配的情况。解决的方式是：针对已知的情况让运行手册保持简短和具体，始终在“做什么”旁边附上“为什么”，使响应人员在步骤用完时仍然能够推理，并在每一份运行手册中写下一个明确的升级点，使遵循它永远不会成为推迟寻求帮助的理由。

## 实现要点

- **把每一条会进行呼叫的警报都链接到一份运行手册。** 许多团队把运行手册的 URL 作为任何一条可以呼叫的警报的必填字段，并在警报配置审查中把缺少链接视为一次失败的检查。
- **以第一个操作开头。** 把影响和第一个诊断步骤放在顶部。背景放在底部。
- **让命令可以直接复制粘贴。** 包含精确的命令，并清楚地标出占位符，以及指向预先过滤好的仪表盘和日志查询的链接。
- **标出危险的步骤。** 说明哪些操作是不可逆的，哪些需要第二个人，以及如何回滚。
- **把运行手册与代码存放在一起。** 把它们当作[文档即代码](../文档即代码/)来对待，意味着它们会被版本控制、审查，并在让它们变得错误的那次变化的同一个拉取请求中被更新。
- **练习它们。** 一次注入失败并让某个人遵循运行手册的[演练日](../演练日/)，是检验它能否发挥作用的唯一可靠的测试。
- **在每一次使用之后进行更新。** 在每一次事故审查结束时问一句“运行手册中有什么是错误的或缺失的？”[无责事后复盘](../无责事后复盘/)是做这件事的天然场所。
- **逐步地自动化。** 先把只读的诊断自动化，因为它们是安全的，并且节省最多的时间。接下来添加经过确认的修复。只把那些被充分理解的、幂等的、有边界的操作完全自动化，并保留一份关于自动化做了什么的、人类可读的描述。
- **记录一个审查日期。** 标出六个月内没有被审查过的运行手册，以及那些其服务自那以后已经发生重大变化的运行手册。

## 已知应用

- Google 的 SRE 团队为警报维护剧本条目，正如 SRE 一书以及 *Site Reliability Workbook* 中关于值班的章节所描述的那样。
- Prometheus Alertmanager 的部署通常会给警报规则附加一个 `runbook_url` 注解，而由社区维护的 kube-prometheus 警报会为每一条规则链接到已发布的运行手册。
- AWS Systems Manager Automation 运行对 AWS 资源执行运维任务的运行手册（以前称为 Automation 文档）。
- Azure Automation 为运维任务和修复执行 PowerShell 和 Python 运行手册。
- 基于 Rundeck 的 PagerDuty Runbook Automation 让响应人员可以从一次事件中运行预定义的程序。

## 相关模式

- [事件指挥](../事件指挥/)：在一次重大事故期间协调人员；运行手册则指导其中的技术操作。
- [无责事后复盘](../无责事后复盘/)：找出哪里出了问题，并把更正反馈到运行手册中。
- [演练日](../演练日/)：演练失败，使运行手册在需要之前就得到检验。
- [文档即代码](../文档即代码/)：与服务一起存储、审查运行手册并对其进行版本控制的方式。
- [服务等级目标](../服务等级目标/)：基于 SLO 的警报告诉响应人员情况有多紧急；运行手册则说明要做什么。
- [黄金信号](../黄金信号/)：一份运行手册的诊断步骤通常开始的那些仪表盘。
- [合成监控](../合成监控/)：失败的合成检查应当像任何其他会进行呼叫的警报一样链接到一份运行手册。
- [基础设施即代码](../基础设施即代码/)：许多运行手册步骤在被自动化为声明式的、经过审查的变化之后的归宿。

## 参考文献与延伸阅读

- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering: How Google Runs Production Systems*，O'Reilly，2016 年。参见引言中关于剧本和平均修复时间的内容，以及第 11 章，“Being On-Call”。<https://sre.google/sre-book/being-on-call/>
- 同一本书，第 5 章，“Eliminating Toil”。<https://sre.google/sre-book/eliminating-toil/>
- Betsy Beyer、Niall Richard Murphy、David K. Rensin、Kent Kawahara 和 Stephen Thorne（编），*The Site Reliability Workbook: Practical Ways to Implement SRE*，O'Reilly，2018 年，“On-Call”一章。<https://sre.google/workbook/on-call/>
- Atul Gawande，*The Checklist Manifesto: How to Get Things Right*，Metropolitan Books，2009 年。<https://www.atulgawande.com/book/the-checklist-manifesto/>
- Thomas A. Limoncelli、Strata R. Chalup 和 Christina J. Hogan，*The Practice of Cloud System Administration: Designing and Operating Large Distributed Systems*，第 2 卷，Addison-Wesley，2014 年。
- Amazon Web Services，“Creating your own runbooks”，AWS Systems Manager User Guide。<https://docs.aws.amazon.com/systems-manager/latest/userguide/automation-documents.html>
- Microsoft，“Azure Automation runbook types”。<https://learn.microsoft.com/en-us/azure/automation/automation-runbook-types>
- PagerDuty，“PagerDuty Incident Response”文档。<https://response.pagerduty.com/>
- Wikipedia，“Runbook”。<https://en.wikipedia.org/wiki/Runbook>
