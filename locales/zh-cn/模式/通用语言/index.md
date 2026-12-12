---
title: 通用语言
slug: 通用语言
category: domain-driven-design
kind: pattern
summary: 与领域专家一起构建一套共享的、精确的词汇，并在任何地方使用它：在交谈、文档、测试和代码之中。
aliases:
  - 领域语言
  - 共享语言
  - Domain Language
  - Shared Language
tags:
  - domain-modeling
  - collaboration
  - naming
  - strategic-design
related:
  - 限界上下文
  - 上下文映射
  - 领域模型
  - 意图揭示接口
  - 事件风暴
  - 值对象
  - 防腐层
  - 核心域
---
# 通用语言

## 概要

通用语言是开发者和领域专家一起构建、然后无需翻译就能使用的一套词汇：在会议中、在工单中、在测试名称中，以及在类、方法和事件的名称中。当一个词在交谈中发生了变化，它也会在代码中发生变化；而当代码需要一个新的概念时，团队会与专家一起为它找到一个词。这门语言的范围被限定在一个[限界上下文](../限界上下文/)之内，在那里每一个术语都恰好只有一个含义。

## 别名

领域语言（domain language）、共享语言（shared language）。Eric Evans 在 *Domain-Driven Design*（2003 年）中引入了这个名字；有些团队干脆称之为“术语表”，尽管术语表只是这门语言的一个产物，而不是语言本身。

## 意图

移除业务谈论其工作的方式与软件对其建模的方式之间的翻译层，使误解尽早浮现，模型保持诚实，而代码可以被最了解领域的人阅读和质疑。

## 问题

设想一个团队正在为一个理疗诊所网络构建排班软件。诊所经理们谈论的是*预约*、*预订*、*爽约*、*迟取消*和*候补名单*。开发者们谈论的是*时段*、*记录*，以及一个取值为 0 到 6 的 *status* 列。产品负责人用第三种方言编写工单：“当用户在 24 小时之内取消时段时，设置标志，让计费模块获取它。”

每一次交谈都需要一位翻译。一位经理说：“在一次迟改期之后的爽约，对于费用来说仍然算作一次迟取消”，而一位开发者必须把它映射为“在 status 2 之后的 status 4，并且 `modifiedAt` 在 `slotStart` 之前的 24 小时之内”。其中一些翻译是错误的，而没有人注意到，因为经理们读不懂代码，而开发者们并不十分理解这项政策。三个月之后，这个缺陷表现为一位患者被收了两次费。

更糟糕的是，开发者们的用词逐渐偏离了现实。代码中的“时段”既指一位治疗师日历中的一个空闲时段，也指一个已预订的预约，取决于一个可空的 `patientId`。当业务要求支持小组课程，即一个时段容纳好几位患者时，没有一个干净的地方可以放置这个变更，因为代码从来没有把预约作为一个区别于可用时间的概念。模型建立在一套领域从未使用过的词汇之上，所以它无法随着领域的成长而成长。

这就是通用语言所要解决的问题：两组聪明的人无法完全理解彼此，而一个代码库编码了这种误解。

## 背景与制约因素

- **领域专家和开发者的思考方式不同。** 专家了解规则、例外和历史；开发者了解软件能做什么。两组人都无法单独产生一个好的模型。
- **翻译是有损的。** 每一次用其他的词重新表述一个概念，都会丢失细微的差别。一条链上的好几次翻译会丢失很多。
- **自然语言是有歧义的。** 同一个词（[一词多义](https://en.wikipedia.org/wiki/Polysemy)）对于销售、计费和运营来说可能意味着不同的东西。“客户”、“账户”和“订单”是出了名的例子。
- **代码是最终的权威。** 无论文档怎么说，运行中的系统都会按照代码所说的去做。如果代码使用了不同的词，那么默认情况下代码的含义会胜出。
- **语言必须演进。** 随着团队的学习，它会找到更好的词和更清晰的区分。一套冻结的词汇会冻结模型。
- **精确需要付出努力。** 就“活跃”是什么意思达成一致，并为其他状态命名，需要进行令人不舒服的交谈。跳过它们今天更省事，以后则更昂贵。

## 解决方案

让模型成为一门语言的骨干，整个团队，包括专家，都用这门语言来谈论关于系统的一切。Evans 的说法是，团队应当致力于在团队内部的所有沟通以及代码中坚持不懈地使用那门语言。

在实践中，这意味着：

- **代码中的名称来自领域。** 类、方法、事件、模块、在可行的情况下的数据库表，以及测试名称，都使用专家所使用的术语。如果专家说“改期”，方法就是 `reschedule`，而不是 `updateSlot`。
- **新的概念得到新的词，并与专家达成一致。** 当开发者发现了一个领域尚未命名的区别时（例如，可用时间与一个预约之间的区别），他们会与专家一起找出一个名字，而不是发明一个私有的名字。
- **改变语言就意味着改变模型。** 如果因为小组课程的到来，专家开始说“课程”而不是“预约”，那就是一次模型变更，而代码会被重构以与之相符。
- **歧义是一个信号。** 当一个术语意味着两种东西时，要么把它拆分为两个术语，要么意识到你正在跨入另一个[限界上下文](../限界上下文/)。
- **把模型大声说出来。** Evans 建议用模型的术语讨论各种场景：“当一位患者对一个改过期的预约爽约时，适用迟取消费用。”别扭的句子会揭示别扭的模型。

参与者有：

- **领域专家**：从事或拥有这项工作的人，他们裁决词语的含义。
- **开发者**：把语言变成一个[领域模型](../领域模型/)，并暴露出它的缺口。
- **模型及其代码**：语言的可执行形式。
- **辅助产物**：一份简短的术语表、图表、场景示例，以及用这门语言编写的验收测试。它们支持这门语言；它们并不能取代说这门语言。

## 结构

```mermaid
flowchart LR
    Experts[Domain experts] -- "scenarios, rules, terms" --> Talk((Shared conversations))
    Devs[Developers] -- "questions, model sketches" --> Talk
    Talk --> Lang[Ubiquitous Language]
    Lang --> Code[Model and code names]
    Lang --> Tests[Tests and examples]
    Lang --> Docs[Glossary and diagrams]
    Code -- "awkward names reveal gaps" --> Talk
    Tests -- "failing scenarios refine terms" --> Talk
```

语言诞生于专家与开发者之间的交谈，常常是在诸如[事件风暴](../事件风暴/)之类的工作坊中。它流入代码、测试和文档。代码中的摩擦（一个你无法向专家解释的方法名、一个专家有异议的测试场景）会反馈到交谈之中，从而细化语言。这个循环永远不会真正结束；随着模型的成熟，它会慢下来。

## 示例

下面是团队采用专家的词汇之前的排班代码。它能工作，但没有一位诊所经理能够检查它。

```typescript
// Before: developer vocabulary
interface Slot {
  id: string;
  therapistId: string;
  start: Date;
  patientId: string | null;
  status: number; // 0 open, 1 booked, 2 moved, 3 canceled, 4 noshow, 5 done, 6 late
}

function updateSlot(slot: Slot, newStatus: number, now: Date): Slot {
  const hoursBefore = (slot.start.getTime() - now.getTime()) / 3_600_000;
  if (newStatus === 3 && hoursBefore < 24) return { ...slot, status: 6 };
  return { ...slot, status: newStatus };
}
```

在与诊所经理们进行了几次会议之后，团队就以下术语达成了一致：*可用时间窗口*是一位治疗师提供的时间；*预约*是把一位患者预订到那段时间之中；一个预约可以是*已预订*、*已改期*、*已取消*、*已到诊*或*爽约*；在开始时间之前不到 24 小时的取消是一次*迟取消*，它会产生一笔*迟取消费*。现在代码说的恰恰就是这些。

```typescript
type AppointmentId = string & { readonly __brand: "AppointmentId" };
type PatientId = string & { readonly __brand: "PatientId" };
type TherapistId = string & { readonly __brand: "TherapistId" };

type AppointmentStatus = "booked" | "canceled" | "lateCanceled" | "attended" | "noShow";

export type AppointmentEvent =
  | { type: "AppointmentRescheduled"; appointmentId: AppointmentId; from: Date; to: Date }
  | { type: "AppointmentCanceled"; appointmentId: AppointmentId; late: boolean }
  | { type: "PatientMarkedNoShow"; appointmentId: AppointmentId }
  | { type: "LateCancellationFeeIncurred"; appointmentId: AppointmentId; patientId: PatientId };

export class CancellationPolicy {
  constructor(private readonly lateWindowHours = 24) {}

  isLateCancellation(startsAt: Date, canceledAt: Date): boolean {
    const hoursNotice = (startsAt.getTime() - canceledAt.getTime()) / 3_600_000;
    return hoursNotice < this.lateWindowHours;
  }
}

export class Appointment {
  private status: AppointmentStatus = "booked";
  private wasRescheduledLate = false;

  constructor(
    readonly id: AppointmentId,
    readonly patientId: PatientId,
    readonly therapistId: TherapistId,
    private startsAt: Date,
  ) {}

  reschedule(to: Date, at: Date, policy: CancellationPolicy): AppointmentEvent[] {
    this.ensureStillBooked();
    const from = this.startsAt;
    this.wasRescheduledLate = policy.isLateCancellation(from, at);
    this.startsAt = to;
    return [{ type: "AppointmentRescheduled", appointmentId: this.id, from, to }];
  }

  cancel(at: Date, policy: CancellationPolicy): AppointmentEvent[] {
    this.ensureStillBooked();
    const late = policy.isLateCancellation(this.startsAt, at);
    this.status = late ? "lateCanceled" : "canceled";
    const events: AppointmentEvent[] = [{ type: "AppointmentCanceled", appointmentId: this.id, late }];
    if (late) events.push(this.lateCancellationFee());
    return events;
  }

  markNoShow(): AppointmentEvent[] {
    this.ensureStillBooked();
    this.status = "noShow";
    const events: AppointmentEvent[] = [{ type: "PatientMarkedNoShow", appointmentId: this.id }];
    // Clinic rule: a no-show after a late reschedule is charged like a late cancellation.
    if (this.wasRescheduledLate) events.push(this.lateCancellationFee());
    return events;
  }

  get currentStatus(): AppointmentStatus {
    return this.status;
  }

  private lateCancellationFee(): AppointmentEvent {
    return { type: "LateCancellationFeeIncurred", appointmentId: this.id, patientId: this.patientId };
  }

  private ensureStillBooked(): void {
    if (this.status !== "booked") {
      throw new Error(`Appointment ${this.id} is ${this.status}, not booked`);
    }
  }
}
```

测试读起来就像经理自己说的句子，所以你们可以一起逐一过一遍，并问：“这样对吗？”

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const policy = new CancellationPolicy();
const at = (iso: string) => new Date(iso);

test("a no-show after a late reschedule incurs the late-cancellation fee", () => {
  const appointment = new Appointment(
    "apt-17" as AppointmentId, "pat-4" as PatientId, "thr-2" as TherapistId,
    at("2026-03-10T09:00:00Z"),
  );
  appointment.reschedule(at("2026-03-11T09:00:00Z"), at("2026-03-09T18:00:00Z"), policy);

  const events = appointment.markNoShow();

  assert.deepEqual(events.map((e) => e.type), ["PatientMarkedNoShow", "LateCancellationFeeIncurred"]);
});

test("canceling two days ahead is not a late cancellation", () => {
  const appointment = new Appointment(
    "apt-18" as AppointmentId, "pat-4" as PatientId, "thr-2" as TherapistId,
    at("2026-03-12T09:00:00Z"),
  );
  appointment.cancel(at("2026-03-10T08:00:00Z"), policy);
  assert.equal(appointment.currentStatus, "canceled");
});
```

看一看发生了什么变化。魔法数字变成了专家认得出的命名状态。一条存在于某个人脑子里的规则（“在一次迟改期之后的爽约算作一次迟取消”）变成了一行用专家的词写成的、可见的代码。事件按照诊所员工描述所发生之事的方式以过去时命名，这让它们成为了自然的[领域事件](../领域事件/)。而可用时间窗口这个独立的概念现在可以自由地被单独建模，这正是小组课程所需要的。

## 何时使用

- 你正在为一个有着真实的规则和真实的专家的领域构建一个[领域模型](../领域模型/)，在那里把规则弄错的代价很高。
- 开发者和业务方不断地互相误解，或者缺陷可以追溯到一个“每个人的理解都不一样”的需求。
- 代码审查不断地卡在“这个标志到底是什么意思？”上。
- 你正在开始领域驱动设计（DDD）的工作：语言首先出现，而战术模式在它的基础上构建。
- 好几个团队或部门使用同样的词表示不同的含义，而你需要发现边界在哪里。

## 何时不使用

- 对于没有什么业务领域可言的纯技术性软件（一个压缩库、一个设备驱动程序）。改为使用精确的技术词汇；没有需要与之对齐的领域专家。
- 对于简单的 CRUD（创建、读取、更新、删除）应用程序，在那里数据模型就是领域，而一个[事务脚本](../事务脚本/)就足够了。一份轻量的术语表就够了。
- 作为一部企业范围的词典，强迫每一个部门都使用“客户”的同一个含义。一门通用语言在一个[限界上下文](../限界上下文/)之内才是有效的；强行让它更宽泛会造成一个臃肿的、妥协的模型。
- 当完全接触不到领域专家时。你仍然可以给事物起好的名字，但你无法独自构建一门共享的语言；坦诚地承认你是在猜测。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 业务方与开发者之间的误解更少 | 需要领域专家持续地投入时间，而他们常常很忙 |
| 专家可以阅读和质疑测试，甚至是代码 | 就精确的术语达成一致可能很慢，并且在政治上很敏感 |
| 模型的缺口会以别扭的句子的形式尽早浮现 | 在语言变化时重命名代码有着实实在在的重构代价 |
| 新的团队成员可以同时学习领域和代码 | 领域术语可能会与技术术语或框架名称冲突 |
| 在词语改变含义的地方让上下文边界变得可见 | 一份没有人维护的术语表会逐渐偏离，并带来虚假的信心 |

核心矛盾在于精确与努力之间。一门真正共享的语言需要持续的交谈、重命名和重构，而这与交付功能相互竞争。把术语表当作一份写一次就完的文档的团队，只承担了代价，却没有得到好处。把努力投入到领域复杂而有价值的地方，即你的[核心域](../核心域/)，并对支撑性的领域接受一种更轻量的做法。

## 实现要点

- **留意翻译。** 当有人说“那基本上就是一个……”或者“在代码中我们称之为……”时，你就找到了一个缺口。
- **在领域模型中，让专家赢得命名之争。** 开发者拥有技术性的名称（适配器、仓储、控制器）；专家拥有领域的名称。
- **优先使用具体的词，而不是笼统的词。** `Manager`、`Processor`、`Data`、`Info` 以及带有数字代码的 `Status` 都是警告信号。参见[意图揭示接口](../意图揭示接口/)。
- **用这门语言编写验收测试。** 用领域术语写成的 Given/When/Then 场景同时也是一份活的术语表，它不会偏离代码。
- **在代码旁边保留一份简短的术语表。** 一个放在模块中、在拉取请求中被审查的 markdown 文件，胜过一个没有人更新的 wiki 页面。
- **注意边缘处的翻译。** 其他的上下文和外部系统会使用它们自己的词。在边界处用一个[防腐层](../防腐层/)进行翻译，而不是让外来的术语渗透进来。
- **当心会分裂的词。** 如果“预订”在前台意味着一种东西，而在计费中意味着另一种东西，那就是存在两个上下文的证据，一个[上下文映射](../上下文映射/)应当记录下这一点。
- **英语与当地语言。** 其专家说另一种语言的团队，有时会在其他部分都是英语的代码中保留未经翻译的领域术语。如果这能让语言保持诚实，那就没有问题。

## 已知应用

- Evans 自己在 *Domain-Driven Design* 中的示例，包括货运模型，展示了语言随着团队的学习而演进。
- 诸如 Cucumber 之类的行为驱动开发（BDD）工具使用以领域语言编写的 Gherkin 场景，这是让语言变得可执行的一种常见方式。
- Microsoft 关于为微服务进行领域分析的指南从每一个限界上下文的通用语言开始。
- 由 Alberto Brandolini 创建的事件风暴工作坊被广泛用于通过领域事件发现一个领域的语言。

## 相关模式

- [限界上下文](../限界上下文/)：一门通用语言在其中成立的边界；一个有两种含义的术语意味着存在两个上下文。
- [上下文映射](../上下文映射/)：展示不同上下文的语言之间的关系，以及翻译发生在哪里。
- [领域模型](../领域模型/)：在代码中表达这门语言的对象模型。
- [意图揭示接口](../意图揭示接口/)：按照操作的含义为它们命名，这是这门语言在代码层面上的纪律。
- [事件风暴](../事件风暴/)：一种用于快速发现这门语言的工作坊形式。
- [值对象](../值对象/)：为那些否则就会是基本类型的小型领域概念命名。
- [防腐层](../防腐层/)：在集成点保护这门语言免受外来词汇的影响。
- [核心域](../核心域/)：投资于一门丰富的语言回报最大的地方。

## 参考文献与延伸阅读

- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年，第 2 章“Communication and the Use of Language”。<https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans，*Domain-Driven Design Reference: Definitions and Pattern Summaries*，Domain Language，2015 年。<https://www.domainlanguage.com/ddd/reference/>
- Martin Fowler，“UbiquitousLanguage”，martinfowler.com，2006 年。<https://martinfowler.com/bliki/UbiquitousLanguage.html>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年。<https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon，*Domain-Driven Design Distilled*，Addison-Wesley，2016 年。<https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Vlad Khononov，*Learning Domain-Driven Design*，O'Reilly，2021 年。
- Alberto Brandolini，*Introducing EventStorming*，Leanpub。
- Microsoft，“Use domain analysis to model microservices”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- Wikipedia，“Domain-driven design”。<https://en.wikipedia.org/wiki/Domain-driven_design>
