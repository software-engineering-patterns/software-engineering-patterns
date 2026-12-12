---
title: 英雄开发者
slug: 英雄开发者
category: anti-patterns
kind: anti-pattern
summary: 一个团队依赖于一个无所不知、拯救每一次危机的人，于是知识、决定和交付全都卡在了这个人身上。
aliases:
  - 英雄开发者
  - 英雄文化
  - 独狼
  - 单点知识
  - Hero culture
  - Lone wolf
  - Single point of knowledge
tags:
  - team-dynamics
  - knowledge-sharing
  - bus-factor
  - operations
related:
  - 集体代码所有权
  - 结对编程
  - 群体编程
  - 运行手册
  - 无责事后复盘
  - 为延期项目增加人手
  - 死亡行军
  - 蘑菇管理
---
# 英雄开发者

## 概要

英雄开发者是一个团队离开了就无法运转的那个人：唯一理解计费引擎的人，每一次严重事故都会被呼叫的人，以及凌晨 2 点悄悄重写东西好让版本得以发布的人。团队称赞他们、依靠他们，而这种依赖变成了一个结构性的弱点。工作在英雄身后排起了队，知识只存在于一个人的脑子里，而团队的[巴士因子](https://en.wikipedia.org/wiki/Bus_factor)降到了一。修复的办法是有意识地分散知识和所有权，并停止奖励救火胜过预防。

## 别名

英雄文化、独狼、单点知识，或者“Brent 问题”，这个名称来自 Gene Kim、Kevin Behr 和 George Spafford 所著的 *[The Phoenix Project](https://en.wikipedia.org/wiki/The_Phoenix_Project)* 中那位超负荷的工程师 Brent，每一次变更和每一次故障似乎都需要他的参与。相关的度量被称为“巴士因子”或“卡车因子”：在一个项目陷入停滞之前，必须消失的人数。

## 症状

- **每一条关键路径上都是同一个名字。** 工单要等到“Sam 有空的时候”。事故时间线显示，每一次重大故障都有同一个人加入。
- **集中的版本控制历史。** 对于重要的模块，几乎所有的代码都是由一位作者编写的，而几乎每一次修改也都是由这个人评审的。
- **部落知识。** 部署步骤、生产环境的怪癖以及魔法常量的含义都没有被写下来；你“只要去问 Sam 就行了”。
- **休假要围绕发布来安排。** 或者英雄在休假时也要回复消息，因为总是有东西会出问题。
- **深夜的救火受到赞扬。** 状态报告和全员大会感谢英雄拯救了发布，而没有人问为什么这次发布需要被拯救。
- **其他人不再学习。** 初级开发者避开英雄负责的领域，而英雄发现自己修复东西比解释它们更快。

## 成因

- **奖励救火。** 组织会注意到戏剧性的挽救，却很少注意到那些防止火灾发生的默默无闻的工作。人们会对得到认可的东西作出回应。
- **速度胜过韧性。** 在截止日期的压力下，把每一个困难的问题都交给最快的那个人，在局部是最优的，在全局却是脆弱的。
- **强代码所有权。** 当每一个模块都“属于”一个人时，就没有其他人会深入地评审它，或者有信心地修改它。
- **英雄自己的激励。** 不可或缺让人感觉有工作保障，并赢得地位。有些英雄无意中把知识攥在手里；少数人则是有意为之。
- **缺失的文档和自动化。** 如果部署需要十二个只有一个人知道的手工步骤，那么那个人就是部署系统。
- **人手不足和频繁打扰。** 一个总是被打扰的英雄永远没有时间去教别人，而这又让他们一直被打扰。

## 后果

- **吞吐量上的瓶颈。** 需要英雄的工作在一个队列中等待。在 *The Phoenix Project* 中，经由 Brent 的工作是 IT 组织无法交付的一个核心原因。
- **脆弱性。** 一场疾病、一次辞职或一次休假都可能让交付停止，或者让故障持续更久。
- **倦怠。** 不断的打扰、呼叫和救火让英雄筋疲力尽，而随之而来的离职正是每个人都担心的风险。
- **隐藏的设计债务。** 由一个人构建和维护的系统反映的是一个人的心智模型，它常常没有文档记录，并且与代码库的其余部分不一致。
- **受阻的团队成长。** 其他人永远得不到处理困难问题的经验，所以依赖会随着时间推移而加深。
- **偏差的估算。** 计划以英雄的速度为假设；当工作交给其他人时，就要花长得多的时间。

## 示例

这是一个来自支付团队的部署脚本。它能运行，但只是因为有一位工程师知道何时以及如何使用它的应急出口。

```typescript
import { execSync } from "node:child_process";

// Ask Sam before running. Do NOT run on Fridays.
export function deploy(env: string, skipMigrations = false, force = false): void {
  if (env === "prod" && !force) {
    // Sam checks the ledger reconciliation dashboard by hand first.
    throw new Error("Check with Sam");
  }
  if (!skipMigrations) {
    execSync(`./migrate.sh ${env}`, { stdio: "inherit" });
  }
  // The 90-second sleep works around a cache warm-up race only Sam has debugged.
  execSync("sleep 90");
  execSync(`kubectl rollout restart deployment/payments -n ${env}`, { stdio: "inherit" });
  // If settlement-worker lags, Sam bumps BATCH_SIZE in the console and restarts it.
}
```

每一条注释都标记着一份存在于 Sam 脑子里的知识：“检查仪表盘”是什么意思，什么时候 `skipMigrations` 是安全的，为什么会有这个 sleep，以及当工作进程滞后时该怎么办。当 Sam 在一次结算事故期间生病请假时，值班的工程师花了四个小时阅读聊天记录来重建那些步骤。

## 重构后的方案

你不是通过移除英雄来修复这个问题的。你通过把英雄的知识变成共享的、经过检查的、可重复的实践，并通过改变组织所奖励的东西来修复它。在 *The Phoenix Project* 中，转机始于 Brent 被保护起来免受打扰，并且他的知识被记录下来，使其他人也能完成这些工作。

1. **测量集中程度。** 查看作者和评审数据、值班历史，以及谁在事故频道中被提及。
2. **把知识编码到代码之中。** 用能够自我解释的自动化前置条件来取代“去问 Sam”的检查。
3. **为剩下的人工步骤编写一份[运行手册](../运行手册/)**，并让英雄以外的某个人按照它来操作。
4. **在英雄负责的领域进行结对和群体编程。** [结对编程](../结对编程/)和[群体编程](../群体编程/)能传递文档所无法传递的隐性知识。
5. **轮换值班和评审。** 英雄成为一名评审者和教练，而不是第一响应者。
6. **采用[集体代码所有权](../集体代码所有权/)。** 团队中的任何人都可以在经过评审的情况下修改任何模块。
7. **奖励预防。** 认可那个把脆弱的步骤自动化了的人，而不只是那个在半夜修复了它的人。一次[无责事后复盘](../无责事后复盘/)有助于把故事从“谁拯救了我们”转变为“为什么我们需要被拯救”。

在与 Sam 结对几周之后的部署脚本：

```typescript
interface PreflightCheck { name: string; run(env: string): Promise<{ ok: boolean; detail: string }> }
interface Deployer { migrate(env: string): Promise<void>; waitForCacheWarm(env: string): Promise<void>; rollout(env: string): Promise<void> }

const runbook = "https://wiki.example.com/runbooks/payments-deploy";

export async function deploy(env: "staging" | "prod", checks: PreflightCheck[], deployer: Deployer): Promise<void> {
  for (const check of checks) {
    const result = await check.run(env);
    if (!result.ok) {
      throw new Error(`Preflight "${check.name}" failed: ${result.detail}. See ${runbook}#${check.name}`);
    }
  }
  await deployer.migrate(env);           // migrations are backward compatible, so always safe to run
  await deployer.waitForCacheWarm(env);  // polls the readiness endpoint instead of sleeping 90 seconds
  await deployer.rollout(env);
}

// What Sam used to check by eye, as code anyone can read and run.
export const ledgerReconciled = (fetchUnmatched: (env: string) => Promise<number>): PreflightCheck => ({
  name: "ledger-reconciled",
  async run(env) {
    const unmatched = await fetchUnmatched(env);
    return { ok: unmatched === 0, detail: `${unmatched} unmatched ledger entries` };
  },
});

export const noOpenSettlementBatch = (openBatches: (env: string) => Promise<string[]>): PreflightCheck => ({
  name: "no-open-settlement-batch",
  async run(env) {
    const open = await openBatches(env);
    return { ok: open.length === 0, detail: open.length ? `open batches: ${open.join(", ")}` : "none" };
  },
});

// Usage in the CI pipeline, run by whoever is on the release rotation.
await deploy("prod", [ledgerReconciled(async () => 0), noOpenSettlementBatch(async () => [])], {
  migrate: async (env) => console.log(`migrating ${env}`),
  waitForCacheWarm: async (env) => console.log(`cache warm in ${env}`),
  rollout: async (env) => console.log(`rolled out ${env}`),
});
```

现在，检查说出了 Sam 过去所知道的东西，失败会链接到运行手册，而缓存的竞态条件是通过轮询一个就绪信号、而不是一个魔法延迟来处理的。结算工作进程的调优变成了一条自动扩缩容规则加上一条运行手册条目。Sam 仍然是最了解这个系统的人，但部署不再需要 Sam，而下一次事故可以由任何正在值班的人来处理。

## 何时使用

在以下情况下，依靠一位单独的专家可以是一个合理的、临时性的选择：

- **团队非常小**，例如一家只有两名工程师的早期初创公司，在那里专业化是不可避免的。即使在那时，也要把关键的流程写下来。
- **一个真正的紧急情况现在就需要最有资格的那个人。** 让专家领导事故处理，并让第二个人跟随观察并做笔记。
- **这项工作是短期的、孤立的**，例如一次性的迁移或者一个将被扔掉的原型，所以知识不需要比任务存在得更久。
- **你有意地引入一位专家**（一位密码学或数据库专家）进行一次有边界的合作，并把知识转移作为交付物的一部分。

## 何时不使用

- **当系统是业务关键的并且长期存在时。** 在支付、认证或数据流水线上，巴士因子为一是一种运营风险。
- **当同一个人不断被呼叫时。** 那是一个人员配置和设计问题，而不是个人的长处。
- **当工作在一个人身后排队时。** 团队的吞吐量被一个人的日程表限制住了。
- **当英雄表现出倦怠的迹象**，或者提到过要离开时。
- **当因为“只有 Sam 知道”而导致入职很慢时。** 每一位新员工都要付出代价。

## 相关模式

- [集体代码所有权](../集体代码所有权/)：直接对抗单人所有权的实践。
- [结对编程](../结对编程/)和[群体编程](../群体编程/)：传递隐性知识的最有效方式。
- [运行手册](../运行手册/)：把运维上的诀窍变成任何人都能遵循的步骤。
- [无责事后复盘](../无责事后复盘/)：把注意力从英雄式的恢复转向系统性的原因。
- [为延期项目增加人手](../为延期项目增加人手/)：延期项目中的新人最依赖英雄，从而加深了瓶颈。
- [死亡行军](../死亡行军/)：英雄文化常常出现在死亡行军项目之中，并让它们在早已失去意义之后还继续下去。
- [蘑菇管理](../蘑菇管理/)：有意地让人们不知情；英雄文化在无意中产生了一种类似的信息失衡。

## 参考文献与延伸阅读

- Gene Kim、Kevin Behr 和 George Spafford，*The Phoenix Project: A Novel About IT, DevOps, and Helping Your Business Win*，IT Revolution Press，2013 年。关于那位不可或缺的工程师 Brent 的故事。<https://itrevolution.com/product/the-phoenix-project/>
- Gene Kim、Jez Humble、Patrick Debois 和 John Willis，*The DevOps Handbook*，IT Revolution Press，2016 年。关于分散知识、把繁琐工作自动化以及减少对个人的依赖。
- Wikipedia，“Bus factor”。<https://en.wikipedia.org/wiki/Bus_factor>
- Kent Beck，*Extreme Programming Explained: Embrace Change*，Addison-Wesley，1999 年；第 2 版与 Cynthia Andres 合著，2004 年。把集体代码所有权和结对编程作为团队实践进行了介绍。
- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering: How Google Runs Production Systems*，O'Reilly Media，2016 年。关于繁琐工作和值班负荷的章节。<https://sre.google/sre-book/eliminating-toil/>
- Matthew Skelton 和 Manuel Pais，*Team Topologies*，IT Revolution，2019 年。关于团队的认知负荷，以及如何设计团队使工作不会汇集到个人身上。<https://teamtopologies.com/book>
- Tom DeMarco 和 Timothy Lister，*Peopleware: Productive Projects and Teams*，Dorset House，1987 年。关于可持续的节奏以及加班文化的代价。
