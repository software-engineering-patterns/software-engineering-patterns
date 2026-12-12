---
title: 大爆炸式重写
slug: 大爆炸式重写
category: anti-patterns
kind: anti-pattern
summary: 扔掉一个能工作的系统并从零开始重建它，而向新系统的切换在最后一次性地完成。
aliases:
  - 大重写
  - 推倒重写
  - 从零重写
  - Grand Rewrite
  - Ground-up Rewrite
  - Rewrite from Scratch
tags:
  - legacy-systems
  - modernization
  - risk-management
  - project-management
related:
  - 绞杀者无花果应用
  - 第二系统效应
  - 抽象分支
  - 并行运行
  - 特征测试
  - 防腐层
  - 大泥球
  - 暗发布
---
# 大爆炸式重写

## 概要

大爆炸式重写通过并行地从零开始构建一个新系统来替换一个现有的系统，然后在一次单一的切换中把每一位用户、每一个功能和所有的数据都迁移过去。它很有吸引力，因为旧代码令人痛苦，而一个干净的开始感觉比理清它更快。在实践中，新系统要花上好几个月甚至好几年去追赶一个移动的目标，直到最后都交付不了任何有价值的东西，并在切换时才发现旧系统悄悄处理着的那数百种没有文档记录的行为。Joel Spolsky 把它称为“任何一家软件公司所能犯下的最糟糕的战略错误”。

## 别名

大重写（grand rewrite）、推倒重写（ground-up rewrite）、从零重写（rewrite from scratch）、“2.0 版”。这种做法有时被称为“伟大的重写”，或者在它停滞之后，被称为“新平台”。

## 症状

- **一个没有生产用户的漫长项目。** 新系统一年多来一直是“还有六个月就完成了”。演示有过；真实的流量却没有。
- **两个系统，一个团队。** 同样的工程师为付费顾客维护着遗留系统，同时构建它的替代品。对旧系统的紧急修复不断地把他们拉回去。
- **对旧系统的功能冻结。** 产品经理被告知要等待新平台，于是在重写赶上来之前，业务停止了前进。
- **一张不断增长的功能对等电子表格。** 每隔几周就会有人发现另一份报表、另一个集成或另一个边界情况，是旧系统支持而新系统不支持的。
- **一个单一的切换日期。** 计划以一次周末迁移告终，在那时旧系统被关闭，一切都一次性地迁移过去，没有退路。
- **“既然我们在做，那就顺便……”而增加的范围。** 重写同时也成了一次改变数据模型、用户界面、定价和技术栈的机会，全都在同一时间。

## 成因

- **难以阅读的代码看起来比它实际上更糟。** Spolsky 的核心论点是：旧代码积累了针对真实情况的缺陷修复（一个浏览器怪癖、一种低内存状况、一位顾客的古怪数据）。每一处修复在一位新读者看来都像是噪声，所以代码看起来是可以丢弃的。它不是；它是知识。
- **低估了现有的系统。** 没有人拥有一份关于旧系统做什么的完整规格说明。真正的规格说明是代码加上它的生产数据，而其中的很大一部分存在于没有人记得自己写过的分支之中。
- **高估了新系统。** 对全新工作的估算假设了一个干净的领域，但领域和以前一样混乱。Brooks 警告说，一位架构师设计的第二个系统往往会因为塞进了第一个系统中被推迟的每一个想法而负担过重，这就是[第二系统效应](../第二系统效应/)。
- **技术时尚。** 一门新的语言、框架或架构成为了理由，而重写似乎是采用它的唯一方式。
- **缺乏测试。** 没有自动化测试，对旧系统进行增量修改让人感觉风险太大，所以重新开始似乎更安全。
- **组织的激励机制。** 一次重写是一个可见的、可以获得资金的、有着清晰名称的项目；稳定的增量改进则更难推销。

## 后果

- **价值被推迟到最后。** 在项目进行期间，业务部门要为两个系统付费，却只得到其中一个系统的功能，而且常常是较旧的那一个。
- **目标在移动。** 旧系统不断变化，因为顾客和监管者不断地提出要求。每一次修改都必须构建两次，否则重写就会落后得更远。
- **隐藏的行为丢失了。** 顾客所依赖的舍入规则、隐含的默认值、重试的怪癖以及数据清理逻辑都消失了。切换之后报告的缺陷常常是“旧系统过去会这样做”。
- **切换的风险是集中的。** 数据迁移、集成以及用户的重新培训全都发生在一个时间窗口之内。如果某件事情出了大错，回滚可能是不可能的，因为数据已经产生了分歧。
- **竞争上的损害。** Spolsky 的警示故事是 Netscape，它重写浏览器的决定让它好几年都没有发布过重大版本，而竞争对手却在不断前进。
- **士气与人员流失。** 没有用户的漫长项目令人沮丧，而那些理解旧系统的人常常在新系统发布之前就离开了。

## 示例

一个订阅计费系统正在被替换。重写团队根据文档所说的内容移植逻辑，而切换会一次性地翻转每一位顾客。

```typescript
interface Invoice { customerId: string; lines: { description: string; amountCents: number }[]; totalCents: number }
interface Subscription { customerId: string; planCents: number; seats: number; startedOn: Date }

// New billing engine, written from the specification.
export class NewBillingEngine {
  invoiceFor(sub: Subscription, periodStart: Date, periodEnd: Date): Invoice {
    const days = (periodEnd.getTime() - periodStart.getTime()) / 86_400_000;
    const amount = Math.round((sub.planCents * sub.seats * days) / 30);
    return {
      customerId: sub.customerId,
      lines: [{ description: `${sub.seats} seats`, amountCents: amount }],
      totalCents: amount,
    };
  }
}

// Cutover job, scheduled for one weekend.
export async function cutover(
  subscriptions: AsyncIterable<Subscription>,
  saveToNewSystem: (s: Subscription) => Promise<void>,
  disableLegacyBilling: () => Promise<void>,
): Promise<void> {
  for await (const sub of subscriptions) await saveToNewSystem(sub);
  await disableLegacyBilling(); // no way back once invoices start going out
}
```

规格说明从未提到的是：遗留系统按日历月而不是按 30 天的区间进行按比例计费；它会免除在一个周期的最后三天内添加的席位的费用；并且它对每一个席位分别进行舍入，所以在大客户上，总额会相差一分钱。这些都没有文档记录，所有这些都被顾客或财务团队的对账所依赖，而所有这些都在第一次开票运行时浮现了出来，那时遗留的计费作业已经被关闭了。

## 重构后的方案

增量式地替换系统。在旧系统前面放置一个路由接缝，一次把一部分行为移到它后面，在生产环境中根据旧的行为验证每一部分，并在每一部分证明了自己之后淘汰旧代码。这就是[绞杀者无花果应用](../绞杀者无花果应用/)，并辅以[并行运行](../并行运行/)、[抽象分支](../抽象分支/)和[暗发布](../暗发布/)。

```typescript
interface BillingEngine { invoiceFor(sub: Subscription, periodStart: Date, periodEnd: Date): Invoice }

interface RolloutPolicy {
  mode(customerId: string): "legacy" | "shadow" | "new";
}

// The seam: callers depend on this, not on either engine.
export class BillingRouter implements BillingEngine {
  constructor(
    private readonly legacy: BillingEngine,
    private readonly modern: BillingEngine,
    private readonly rollout: RolloutPolicy,
    private readonly reportMismatch: (legacy: Invoice, modern: Invoice) => void,
  ) {}

  invoiceFor(sub: Subscription, periodStart: Date, periodEnd: Date): Invoice {
    const mode = this.rollout.mode(sub.customerId);
    if (mode === "new") return this.modern.invoiceFor(sub, periodStart, periodEnd);

    const legacyInvoice = this.legacy.invoiceFor(sub, periodStart, periodEnd);
    if (mode === "shadow") {
      // Parallel run: compute both, serve legacy, record differences.
      try {
        const candidate = this.modern.invoiceFor(sub, periodStart, periodEnd);
        if (candidate.totalCents !== legacyInvoice.totalCents) this.reportMismatch(legacyInvoice, candidate);
      } catch (err) {
        console.error("modern billing failed in shadow mode", err);
      }
    }
    return legacyInvoice;
  }
}

// Usage: start with internal accounts in shadow mode, then widen.
const shadowCohort = new Set(["cust-internal-1", "cust-internal-2"]);
const router = new BillingRouter(
  legacyEngine,
  new NewBillingEngine(),
  { mode: (id) => (shadowCohort.has(id) ? "shadow" : "legacy") },
  (a, b) => console.warn(`invoice mismatch for ${a.customerId}: ${a.totalCents} vs ${b.totalCents}`),
);

declare const legacyEngine: BillingEngine;
```

第一次影子运行就把按日历月的按比例计费和按席位的舍入暴露为不一致之处，而顾客仍然从旧引擎那里收到正确的发票。团队修复新引擎，扩大群组，并且只有在不一致的数量降到零时，才把小的群组切换到 `"new"`。在每一步，生产环境中都有一个能工作的系统，以及一条只需一行代码的退路。

一个实用的步骤序列：

1. **固定当前的行为**：在你计划迁移的那一部分周围编写[特征测试](../特征测试/)，尽可能使用真实的生产输入。
2. **引入接缝。** 一个 HTTP 代理、一个路由器类，或者旧代码库中的一个接口。调用方不再直接与旧的实现交流。
3. **挑选一个单薄的、有价值的部分。** 一条产品线、一个区域、一份报表。优先选择那些新系统能够交付旧系统所不能交付的东西的部分，使业务部门能够尽早看到价值。
4. **影子运行，比较，然后切换。** 同时运行两者，记录差异，修复它们，然后以小的增量路由真实的流量。
5. **边做边删。** 移除已迁移部分的遗留代码，让旧系统不断缩小，而不是永远存续下去。
6. **隔离模型。** 如果新的设计使用了一个不同的领域模型，就在它们之间放一个[防腐层](../防腐层/)，使两者都不会泄漏到对方之中。

martinfowler.com 上的 Patterns of Legacy Displacement 合集描述了更多的变体，例如事件拦截和遗留模仿，适用于那些很难找到一个干净的路由接缝的系统。

## 何时使用

一次带有单一切换的完全重写偶尔是正确的选择，前提是你对此心知肚明：

- **系统很小。** 如果一个称职的团队能在几周之内重写它，那么空档期的风险就很小，而增量迁移的机制所花费的成本可能比它节省的还多。
- **平台确实已经不复存在。** 无法再运行或无法再保障安全的硬件、操作系统或运行时，可能不会留下任何可以进行绞杀的接缝。
- **行为被完整地规定并经过了测试。** 一个编译器、一个协议实现或一个带有详尽一致性测试套件的计算引擎，可以根据那个测试套件进行重写。
- **旧系统是一个原型。** Fowler 的牺牲式架构思想接受了有些代码是为了学习而写、然后被替换的。从一开始就规划好重写会改变其经济性。
- **没有人依赖于它的怪癖。** 一个只有少数几位用户、他们能告诉你他们所需要的一切的内部工具。

## 何时不使用

- **当旧系统每天都在赚钱时。** 你无法冻结它，也承受不起一次失败的切换。
- **当没有人能说出系统所做的一切时。** 没有文档记录的行为恰恰是一次重写会丢失的东西。
- **当主要的抱怨是代码质量时。** 重构和增量替换能够修复混乱的代码，而不会丢弃其中的知识。
- **当重写同时也是对产品的一次重新设计时。** 同时改变技术和行为，会让每一处差异都变得模棱两可：是缺陷还是有意为之？
- **当时间线超过几个月时。** 空档期越长，目标就移动得越远，而项目在交付任何东西之前就被取消的可能性也就越大。

## 相关模式

- [绞杀者无花果应用](../绞杀者无花果应用/)：主要的替代方案；在一个路由接缝之后一次一部分地替换系统。
- [并行运行](../并行运行/)：让旧系统和新系统并排运行，并在切换流量之前比较输出。
- [抽象分支](../抽象分支/)：在一个代码库内部、在一个接口之后增量式地替换一个组件，而无需一个长期存在的分支。
- [第二系统效应](../第二系统效应/)：替代品往往会被过度设计的倾向，这让重写变得更长、风险更高。
- [特征测试](../特征测试/)：在替换任何东西之前，把旧系统真正在做的事情固定下来。
- [防腐层](../防腐层/)：在一次逐步的迁移过程中，让旧模型和新模型保持分离。
- [大泥球](../大泥球/)：通常促使人们进行重写的状况；Foote 和 Yoder 把重建作为应对它的方式之一进行了讨论。
- [暗发布](../暗发布/)：在用户依赖新路径之前，用生产流量来检验它。

## 参考文献与延伸阅读

- Joel Spolsky，“Things You Should Never Do, Part I”，Joel on Software，2000 年 4 月。反对从零开始重写的经典论述，以 Netscape 为例。<https://www.joelonsoftware.com/2000/04/06/things-you-should-never-do-part-i/>
- Martin Fowler，“StranglerFigApplication”，martinfowler.com。<https://martinfowler.com/bliki/StranglerFigApplication.html>
- Ian Cartwright、Rob Horn 和 James Lewis，“Patterns of Legacy Displacement”，martinfowler.com。<https://martinfowler.com/articles/patterns-legacy-displacement/>
- Martin Fowler，“SacrificialArchitecture”，martinfowler.com，2014 年。<https://martinfowler.com/bliki/SacrificialArchitecture.html>
- Frederick P. Brooks Jr.，*The Mythical Man-Month: Essays on Software Engineering*，纪念版，Addison-Wesley，1995 年。其中包括“The Second-System Effect”。
- Michael C. Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。安全地修改遗留代码、而不是替换它的技术。
- Brian Foote 和 Joseph Yoder，“Big Ball of Mud”，载于 Pattern Languages of Program Design 4，Addison-Wesley，2000 年。把重建与零碎增长放在一起进行了讨论。
- Sam Newman，*Monolith to Microservices*，O'Reilly Media，2019 年。增量迁移模式，包括绞杀者无花果和并行运行。
- Wikipedia，“Rewrite (programming)”。<https://en.wikipedia.org/wiki/Rewrite_(programming)>
