---
title: 分析瘫痪
slug: 分析瘫痪
category: anti-patterns
kind: anti-pattern
summary: 一个团队为了追求一个完整而正确的设计，不断地进行分析、建模和辩论，却始终没有足够深入地进行构建，以了解它实际上需要什么。
aliases:
  - 分析瘫痪
  - 过度分析
  - Paralysis by analysis
  - Overanalysis
tags:
  - project-management
  - decision-making
  - process
  - agile
related:
  - 大型预先设计
  - 探针
  - 时间盒
  - 行走骨架
  - 最小可行产品
  - 架构决策记录
  - 委员会设计
  - 自行车棚效应
---
# 分析瘫痪

## 概要

[分析瘫痪](https://en.wikipedia.org/wiki/Analysis_paralysis)是指一个项目花了太长时间试图完整地理解和描述问题，以至于从未开始解决它，或者开始得太晚，以至于等到代码出现时，分析已经过时了。需求文档不断膨胀，模型变得越来越抽象，每一个决定都引出三个新的问题，而团队的信心不升反降。这项工作让人感觉很负责任，因为它很细致，但它不会产生任何反馈，而没有反馈，分析就不会再收敛。

Brown、Malveau、McCormick 和 Mowbray 把它的根源归结为一种信念，即问题是可以事先完全了解的：只要进行足够的分析，你就能在编写任何代码之前把设计做对。在大多数软件中，你所学到的最重要的东西来自于构建和发布，所以没有构建的分析最终会原地打转。

## 别名

在交谈中被称为“因分析而瘫痪”（paralysis by analysis）、“过度分析”（overanalysis）以及“死于计划”（death by planning）。这个说法早于软件就已出现；它一般性地描述了个人和组织的决策。在软件领域，它与重量级的前期阶段密切相关，例如[瀑布模型](https://en.wikipedia.org/wiki/Waterfall_model)中一个漫长的需求或设计阶段。

把它与它的邻居们区分开来。[大型预先设计](../大型预先设计/)是一种*方法*：在构建之前进行设计。分析瘫痪是那个设计阶段永远无法完成的*失败模式*。[自行车棚效应](../自行车棚效应/)是在琐碎的决定上花费不成比例的时间；分析瘫痪则可能涉及一些重要的决定，只是它们从未被作出。[委员会设计](../委员会设计/)关乎太多的人在塑造一个设计；它常常导致分析瘫痪，但一个完美主义者单凭一己之力也能造成瘫痪。

## 症状

- **分析阶段不断被延长。** “需求完成”或“架构签核”的里程碑一再推迟，而没有任何可以工作的软件存在。
- **文档在增长，决定却没有。** 规格说明有好几百页，但关键的问题（用哪个数据库、先服务哪些顾客、核心流程是什么）仍然“悬而未决”。
- **模型随着时间的推移变得越来越抽象。** 设计没有用问题本身的术语来描述问题，而是变成了一些“能够处理任何情况”的通用框架。这种朝向抽象的漂移是最可靠的迹象之一。
- **新问题的到来比答案更快。** 每一次评审都会提出一些需要更多分析的边界情况，而没有人有权力或标准来说“足够好了”。
- **对不可逆转之事的恐惧。** 每一个决定都被当作是永久性的，所以每一个决定都需要更多的证据。
- **探针被提出了却没有被执行。** 人们辩论一个原型会显示什么，而不是花一个下午去构建一个。
- **团队拿不出任何东西来演示。** 利益相关者看过了幻灯片和图表，却没有看到任何能运行的东西。
- **原始的需求在分析被签核之前就已经过时了**，所以分析又重新开始。

## 成因

- **认为问题是可以完全了解的假设。** 软件问题常常是[抗解问题](https://en.wikipedia.org/wiki/Wicked_problem)：你只有通过尝试解决方案才能理解它们。单靠分析无法弥合这个差距。
- **对被追责的恐惧。** 在那些惩罚可见错误的组织中，无休止的分析是一个安全的藏身之处。一个永远没有完成的设计永远不会是错的。
- **没有决策的负责人。** 当没有人对作出一个决定负责时，共识就成了门槛，而在悬而未决的问题上，共识很少会到来。[委员会设计](../委员会设计/)的动态会让这种情况变得更糟。
- **完美主义。** 目标变成了尽可能好的设计，而不是一个足以从中学习的设计。那句古老的谚语[完美是优秀的敌人](https://en.wikipedia.org/wiki/Perfect_is_the_enemy_of_good)在这里是适用的。
- **合同和审批关卡。** 固定价格的合同以及要求一份完整规格说明的阶段关卡，促使团队不断地编写规格说明，直到每一项风险都被“覆盖”。
- **缺乏增量交付的经验。** 那些从未发布过一个薄切片并进行迭代的团队可能不相信它是有效的，于是他们退回到分析中。
- **不清晰的范围。** 如果没有人决定第一个版本中包含什么，那么每一个可能的功能都必须进行分析。

## 后果

- **没有反馈，就没有学习。** 你只有在构建之后，才会发现用户想要的是不同的东西，或者所选择的技术无法承受负载。推迟构建就推迟了这些发现。
- **在没有产品的情况下消耗时间和预算。** 陷入分析瘫痪的项目可能会消耗大量的时间和金钱，然后在交付任何东西之前就被取消。
- **过度泛化的设计。** 试图覆盖每一种情况的分析会产生一些没有人需要的框架和扩展点，这是架构规模上的[夸夸其谈通用性](../夸夸其谈通用性/)。
- **士气崩溃。** 工程师们想要构建。几个月没有代码的会议会导致挫败感和人员流失。
- **仓促的实现。** 当截止日期最终迫使项目开始时，构建阶段会被压缩，而细致的分析在压力之下被抛弃，有时会把项目变成一场[死亡行军](../死亡行军/)。
- **利益相关者的信任被侵蚀。** 那些一年来只看到过文档的发起人，在麻烦到来时不太可能对团队网开一面。

## 示例

一个诊所网络想要在线预约。六个月过去了，“架构”由一些为团队所能想象到的每一种情况而精心评审过的接口组成。没有任何东西实现它们。

```typescript
// scheduling-core.ts, version 14 of the design. No implementations exist yet.

/** Any schedulable thing: doctors, rooms, equipment, telehealth links, future robots. */
export interface Resource<TAttributes extends Record<string, unknown> = Record<string, unknown>> {
  id: string;
  kind: string;
  attributes: TAttributes;
  calendars: CalendarSource[];
}

/** Pluggable calendar providers, including ones we have not chosen yet. */
export interface CalendarSource {
  provider: string;
  sync(strategy: "push" | "pull" | "hybrid" | "event-sourced"): Promise<void>;
}

/** Rules engine so clinics can configure booking logic without code. */
export interface BookingRule {
  priority: number;
  appliesTo(context: BookingContext): boolean;
  evaluate(context: BookingContext): RuleOutcome;
}

export interface BookingContext {
  tenant: TenantConfig;
  locale: string;
  currency: string;               // for a future paid-booking feature
  timezoneStrategy: "patient" | "clinic" | "resource" | "utc";
  requestedResources: Resource[];
  constraints: Constraint[];      // generic constraint language, still under review
}

export type RuleOutcome = { allow: boolean; reasons: string[]; alternatives?: BookingContext[] };
export interface Constraint { expression: string } // syntax TBD, see open issue #212
export interface TenantConfig { id: string; featureFlags: Record<string, boolean> }
```

这里的每一个接口单独来看都是站得住脚的。合在一起，它们显示了问题所在：这个设计预见到了多租户、支付、多家日历提供商以及一门约束语言，却没有人预约过一次门诊。关于时区和约束语法的悬而未决的问题已经“在评审中”好几个星期了，因为没有人知道真实的病人和前台接待员会如何使用这个系统。与此同时，诊所仍然在通过电话接受预约。

## 重构后的方案

Brown 等人推荐增量式、迭代式的开发：分析到足以开始的程度，交付一小部分，然后让你学到的东西驱动下一轮的分析。现代实践为你提供了一些具体的工具。

- **构建一个[行走骨架](../行走骨架/)。** 一条单薄的流程，端到端，已经部署。它把抽象的设计问题变成了具体的问题。
- **为每一个有风险的未知因素进行一次[探针](../探针/)**：一个简短的、用完即弃的实验，只回答一个问题。
- **对分析进行[时间盒](../时间盒/)。** 给每一个决定一个固定的预算。当预算用完时，就根据你所知道的作出决定。
- **按照可逆性对决定进行分类。** Jeff Bezos 在 2015 年致亚马逊股东的信中，区分了第一类决定（单向门，难以逆转，值得仔细分析）和第二类决定（双向门，逆转的成本很低，由小团队迅速作出）。大多数软件决定都属于第二类。
- **记录决定**，写在一份[架构决策记录](../架构决策记录/)中，使一个决定可以在已知的假设之下作出，并在之后被重新审视，而无需重新打开一切。
- **向真实用户发布一个[最小可行产品](../最小可行产品/)**，让他们的行为来回答那些分析无法回答的问题。

下面是诊所的行走骨架：一家诊所、一种医生类型、一个时区，没有规则引擎。它能运行，能被演示，并且这个星期就能被放到一位前台接待员面前。

```typescript
export interface Slot { doctorId: string; start: Date; durationMinutes: number }
export interface Appointment { id: string; patientId: string; slot: Slot; bookedAt: Date }

export class BookingService {
  private readonly appointments = new Map<string, Appointment>();

  constructor(
    private readonly openingHours: { startHour: number; endHour: number },
    private readonly clock: () => Date = () => new Date(),
  ) {}

  availableSlots(doctorId: string, day: Date, durationMinutes = 20): Slot[] {
    const slots: Slot[] = [];
    for (let h = this.openingHours.startHour; h < this.openingHours.endHour; h++) {
      for (let m = 0; m + durationMinutes <= 60; m += durationMinutes) {
        const start = new Date(day);
        start.setHours(h, m, 0, 0);
        const slot = { doctorId, start, durationMinutes };
        if (start > this.clock() && !this.isTaken(slot)) slots.push(slot);
      }
    }
    return slots;
  }

  book(patientId: string, slot: Slot): Appointment {
    if (this.isTaken(slot)) throw new Error("Slot no longer available");
    const appointment: Appointment = { id: crypto.randomUUID(), patientId, slot, bookedAt: this.clock() };
    this.appointments.set(appointment.id, appointment);
    return appointment;
  }

  private isTaken(slot: Slot): boolean {
    return [...this.appointments.values()].some(
      (a) => a.slot.doctorId === slot.doctorId && a.slot.start.getTime() === slot.start.getTime(),
    );
  }
}

// Decisions are explicit, timeboxed, and marked by how hard they are to undo.
export interface Decision {
  question: string;
  decision: string;
  reversible: boolean;
  revisitWhen: string;
}

export const decisions: Decision[] = [
  { question: "Time zone handling", decision: "Clinic local time only", reversible: true, revisitWhen: "First clinic outside the current time zone" },
  { question: "Rules engine", decision: "None; hard-code the one clinic's rules", reversible: true, revisitWhen: "Three clinics need different rules" },
  { question: "Patient data store", decision: "Managed relational database in-region", reversible: false, revisitWhen: "Compliance review each year" },
];

// Usage
const service = new BookingService({ startHour: 9, endHour: 12 });
const tomorrow = new Date(Date.now() + 86_400_000);
const [first] = service.availableSlots("dr_okafor", tomorrow);
if (first) console.log(service.book("pat_1043", first));
```

这个骨架很幼稚，而这正是重点所在。在真实使用一周之内，团队就会了解到病人取消预约的次数是否比预期的更多，前台接待员是否需要超额预约，以及 20 分钟的时段是否合理。这些发现决定了旧设计的十四个版本中有哪些是有价值的。请注意，唯一的第一类决定，即病人数据存放在哪里，得到了仔细的分析；其他一切都是迅速作出的，并被标记为可逆的。

## 何时使用

在少数几种情况下，在构建之前进行长时间的、细致的分析是正确的选择，而在这些情况下，它是勤勉，而不是瘫痪：

- **不可逆转的、高风险的决定。** 受监管的健康或金融数据的数据驻留、有许多外部使用者的公共 API 契约，以及发货给顾客的物理硬件，都值得深入的分析。
- **安全攸关的系统。** 航空电子、医疗设备和铁路信号都有着出于充分理由的分析和认证流程。
- **需求固定的、被充分理解的问题。** 当你在重新实现一个已知的协议或一项已经写好的法规时，分析会收敛，因为问题是可以了解的。
- **非常昂贵的实验。** 当构建一个原型的成本高于思考时，先思考就更便宜。

即使在这些情况下，分析也应当有一个清晰的退出标准，使它能够结束。

## 何时不使用

- **新的产品和市场。** 用户和需求都是未知的，只有发布才能揭示它们。
- **可逆转的决定。** 框架的选择、内部模块的边界以及大多数技术选型都是可以改变的。迅速作出决定，并根据数据重新审视。
- **当几个星期的工作之后仍然没有任何东西能运行时。** 仅凭这一点就是一个停止分析、构建一个骨架的信号。
- **当新问题的数量超过答案时。** 正在发散的分析不会自行收敛；一次探针或一个原型会。
- **当团队在辩论一个原型会显示什么时。** 去构建那个原型。

## 相关模式

- [大型预先设计](../大型预先设计/)：这是其失败模式的那种方法。
- [探针](../探针/)：用证据取代辩论的简短实验。
- [时间盒](../时间盒/)：迫使作出决定的固定预算。
- [行走骨架](../行走骨架/)：最小的端到端实现，它让设计立足于现实。
- [最小可行产品](../最小可行产品/)：从用户而不是从文档中学习。
- [架构决策记录](../架构决策记录/)：让决定变得明确并且可以重新审视，使它们感觉不那么具有终局性。
- [委员会设计](../委员会设计/)：一个常见的成因，当没有人能够单独作出决定时。
- [自行车棚效应](../自行车棚效应/)：把分析精力花在琐事上的相关失败。

## 参考文献与延伸阅读

- William J. Brown、Raphael C. Malveau、Hays W. "Skip" McCormick III 和 Thomas J. Mowbray，*AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*，Wiley，1998 年。分析瘫痪的原始条目。
- Kent Beck 与 Cynthia Andres，*Extreme Programming Explained: Embrace Change*，第 2 版，Addison-Wesley，2004 年。把增量设计和短反馈循环作为前期分析的替代方案。
- Mary Poppendieck 和 Tom Poppendieck，*Lean Software Development: An Agile Toolkit*，Addison-Wesley，2003 年。“尽可能晚地作出决定”以及期权思维。
- Martin Fowler，“Is Design Dead?”，martinfowler.com。<https://martinfowler.com/articles/designDead.html>
- Martin Fowler，“Yagni”，martinfowler.com。<https://martinfowler.com/bliki/Yagni.html>
- Alistair Cockburn，*Crystal Clear: A Human-Powered Methodology for Small Teams*，Addison-Wesley，2004 年。介绍了行走骨架。
- Jeff Bezos，2015 Letter to Shareholders，Amazon.com, Inc.，2016 年。第一类和第二类决定。
- Michael Nygard，“Documenting Architecture Decisions”，Cognitect，2011 年。<https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions>
- Wikipedia，“Analysis paralysis”。<https://en.wikipedia.org/wiki/Analysis_paralysis>
