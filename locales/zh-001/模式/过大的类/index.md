---
title: 过大的类
slug: 过大的类
category: code-smells
kind: code-smell
summary: 一个试图做太多事情的类，表现为太多的字段、太多的方法或太多的代码，于是它难以理解、难以测试，也难以安全地修改。
aliases:
  - 过大的类
  - 臃肿的类
  - Blob
  - Bloated Class
tags:
  - cohesion
  - maintainability
  - refactoring
  - code-quality
related:
  - 上帝对象
  - 发散式变化
  - 过长函数
  - 数据泥团
  - 提炼类
  - 提炼超类
  - 单一职责原则
  - 高内聚
---
# 过大的类

## 概要

过大的类是一个承担了不止一项工作的类。你通常是通过规模注意到它的：几十个字段，一长串方法，一个你要滚动好几分钟的文件。规模是症状，而不是疾病。疾病是低[内聚](https://en.wikipedia.org/wiki/Cohesion_(computer_science))：一组组彼此关系不大的字段和方法共享一个类，只因为那是放置它们的方便之处。在 *Refactoring* 中，Martin Fowler 和 Kent Beck 观察到，一个字段太多的类是[重复代码](../重复代码/)的天然温床，而解药几乎总是找出隐藏在它里面的更小的类，并把它们拉出来。

## 症状

- 许多实例字段，尤其是共享一个前缀或后缀的字段分组（`billingStreet`、`billingCity`、`billingPostcode`；`retryCount`、`retryAt`、`retryReason`）。
- 只被少数几个方法使用的字段，以及只使用少数几个字段的方法。如果你画一张哪些方法触及哪些字段的图，它会分成若干个簇。
- 带有过长参数列表的构造函数，以及大多数调用方都不需要的设置代码。
- 类名很含糊，或者带有一个诸如 `Manager`、`Service`、`Helper` 或 `Processor` 之类的后缀，因为没有一个更具体的名称能涵盖它所做的一切。
- 不同的调用方使用公共方法中互不相交的子集。
- 许多互不相关的变化原因：这个类同样出现在关于计费、电子邮件和报表的提交之中（那就是[发散式变化](../发散式变化/)）。
- 测试需要很大的夹具，而针对一个功能的测试因为同一个类中一个不相关功能的修改而失败。
- 这个文件几乎在每一个拉取请求中都会增长，而其中的合并冲突是家常便饭。

## 危害

一个类是一个理解的单元。当你打开它时，你期望能在脑子里把握住它的目的。一个有着五项职责的类迫使你为了修改其中任何一项而把全部五项都装进脑子里，因为你无法轻易地分辨出你正在编辑的方法真正依赖于哪些字段。

过大的类还会**隐藏概念**。一簇名为 `cardLast4`、`cardBrand`、`cardExpiryMonth` 和 `cardExpiryYear` 的字段，是一种从未得到自己名称的支付方式。没有一个名称，它就没有自己的测试，没有不变式（一张过期的卡是允许的吗？），也没有地方放置那些本应与它在一起的逻辑，所以那些逻辑散布在这个过大的类的各个方法之中，并且常常是重复的。

它们**集中了变化和风险**。每一个功能都会触及同一个文件，这让评审变得更慢，合并冲突更加频繁，回归也更有可能发生，因为一次针对一项职责的修改可能会通过共享的状态干扰到另一项职责。

而且它们**抗拒复用和测试**。你无法在别处复用催缴逻辑，而不把与它相邻的计费、通知和持久化代码一起拖过去。要测试一个行为，你必须构建整个对象。

## 成因

- **累积。** 每一个功能都向已经在编辑器中打开的那个类添加“只是再多一个字段”。没有哪一次单独的修改看起来很糟糕。
- **一个招来一切的名称。** `OrderManager` 可以接纳任何与订单相关的代码，于是它就这样做了。
- **害怕创建类。** 一些团队把新的类视为开销，或者一个框架让它们难以接线。
- **在一门对象语言中进行过程式的思考。** 数据和针对它的函数被按功能收集到一个服务类之中，而不是被建模为好几个相互协作的对象。
- **缺失的领域词汇。** 没有人为这些概念（计费周期、重试策略、支付方式）命名，所以没有什么可以被提取出去。

## 示例

一个订阅平台有一个 `Subscription` 类。它一开始很小。现在它处理套餐、计费周期、存储的银行卡、支付失败后的重试（催缴）以及客户邮件。

```typescript
type Plan = "basic" | "pro" | "team";

export class Subscription {
  plan: Plan;
  seats: number;
  // billing cycle
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  billingInterval: "month" | "year";
  // stored card
  cardBrand: string;
  cardLast4: string;
  cardExpiryMonth: number;
  cardExpiryYear: number;
  // dunning
  failedAttempts = 0;
  nextRetryAt: Date | null = null;
  // notifications
  customerEmail: string;
  lastReminderSentAt: Date | null = null;

  constructor(init: {
    plan: Plan; seats: number; start: Date; interval: "month" | "year"; email: string;
    card: { brand: string; last4: string; expMonth: number; expYear: number };
  }) {
    this.plan = init.plan;
    this.seats = init.seats;
    this.billingInterval = init.interval;
    this.currentPeriodStart = init.start;
    this.currentPeriodEnd = Subscription.addInterval(init.start, init.interval);
    this.customerEmail = init.email;
    this.cardBrand = init.card.brand;
    this.cardLast4 = init.card.last4;
    this.cardExpiryMonth = init.card.expMonth;
    this.cardExpiryYear = init.card.expYear;
  }

  priceCents(): number {
    const perSeat = { basic: 900, pro: 2900, team: 4900 }[this.plan];
    const monthly = perSeat * this.seats;
    return this.billingInterval === "year" ? monthly * 10 : monthly;
  }

  advancePeriod(): void {
    this.currentPeriodStart = this.currentPeriodEnd;
    this.currentPeriodEnd = Subscription.addInterval(this.currentPeriodStart, this.billingInterval);
  }

  cardExpiresBefore(date: Date): boolean {
    const expiry = new Date(Date.UTC(this.cardExpiryYear, this.cardExpiryMonth, 1));
    return expiry <= date;
  }

  recordFailedPayment(now: Date): void {
    this.failedAttempts++;
    const delayDays = [1, 3, 7][this.failedAttempts - 1];
    this.nextRetryAt = delayDays ? new Date(now.getTime() + delayDays * 86_400_000) : null;
  }

  shouldCancelForNonPayment(): boolean {
    return this.failedAttempts >= 3 && this.nextRetryAt === null;
  }

  renewalReminderText(): string {
    return `Your ${this.plan} plan renews on ${this.currentPeriodEnd.toDateString()} ` +
      `for $${(this.priceCents() / 100).toFixed(2)}, charged to ${this.cardBrand} ending ${this.cardLast4}.`;
  }

  private static addInterval(from: Date, interval: "month" | "year"): Date {
    const d = new Date(from);
    if (interval === "month") d.setUTCMonth(d.getUTCMonth() + 1);
    else d.setUTCFullYear(d.getUTCFullYear() + 1);
    return d;
  }
}
```

这只有大约 80 行，但簇已经清晰可见了。`advancePeriod` 和 `addInterval` 只触及周期字段。`cardExpiresBefore` 只触及银行卡字段。`recordFailedPayment` 和 `shouldCancelForNonPayment` 只触及催缴字段。在一个真实的代码库中，每一个簇都会长出它自己的边界情况（按比例计费、银行卡更新、宽限期），而这个类每过几个月规模就会翻一番。

对每一个簇应用一次[提炼类](../提炼类/)，就给了每一个概念一个名称和一个家：

```typescript
type Plan = "basic" | "pro" | "team";
type Interval = "month" | "year";

export class BillingPeriod {
  constructor(readonly start: Date, readonly interval: Interval) {}

  get end(): Date {
    const d = new Date(this.start);
    if (this.interval === "month") d.setUTCMonth(d.getUTCMonth() + 1);
    else d.setUTCFullYear(d.getUTCFullYear() + 1);
    return d;
  }

  next(): BillingPeriod {
    return new BillingPeriod(this.end, this.interval);
  }
}

export class PaymentCard {
  constructor(
    readonly brand: string,
    readonly last4: string,
    private readonly expMonth: number,
    private readonly expYear: number,
  ) {}

  expiresBefore(date: Date): boolean {
    return new Date(Date.UTC(this.expYear, this.expMonth, 1)) <= date;
  }

  describe(): string {
    return `${this.brand} ending ${this.last4}`;
  }
}

export class DunningSchedule {
  private static readonly retryDelaysDays = [1, 3, 7];
  #failedAttempts = 0;
  #nextRetryAt: Date | null = null;

  recordFailure(now: Date): void {
    this.#failedAttempts++;
    const delay = DunningSchedule.retryDelaysDays[this.#failedAttempts - 1];
    this.#nextRetryAt = delay ? new Date(now.getTime() + delay * 86_400_000) : null;
  }

  get nextRetryAt(): Date | null { return this.#nextRetryAt; }
  get exhausted(): boolean { return this.#failedAttempts >= DunningSchedule.retryDelaysDays.length && this.#nextRetryAt === null; }
}

export class Subscription {
  readonly dunning = new DunningSchedule();

  constructor(
    readonly plan: Plan,
    readonly seats: number,
    public period: BillingPeriod,
    public card: PaymentCard,
    readonly customerEmail: string,
  ) {}

  priceCents(): number {
    const perSeat = { basic: 900, pro: 2900, team: 4900 }[this.plan];
    return perSeat * this.seats * (this.period.interval === "year" ? 10 : 1);
  }

  renew(): void {
    this.period = this.period.next();
  }
}

export function renewalReminderText(sub: Subscription): string {
  return `Your ${sub.plan} plan renews on ${sub.period.end.toDateString()} ` +
    `for $${(sub.priceCents() / 100).toFixed(2)}, charged to ${sub.card.describe()}.`;
}

// Usage
const sub = new Subscription(
  "pro", 4,
  new BillingPeriod(new Date(Date.UTC(2026, 0, 15)), "month"),
  new PaymentCard("Visa", "4242", 3, 2027),
  "billing@acme.example",
);
sub.dunning.recordFailure(new Date());
if (sub.card.expiresBefore(sub.period.end)) console.log("Ask the customer to update their card");
console.log(renewalReminderText(sub));
```

每一个新的类都小到可以被穷尽地测试：跨越月末和闰年的 `BillingPeriod.next`，跨越各种重试次数的 `DunningSchedule`，在边界月份的 `PaymentCard.expiresBefore`。`Subscription` 缩减为套餐、席位和价格，这正是它的名称所承诺的。提醒文本被移到了一个函数之中，因为格式化电子邮件文案是一个展示方面的关注点，它的变化原因与计费规则不同。

## 有效的重构手法

- [提炼类](../提炼类/)：主要的工具。找到一簇字段以及使用它们的方法，然后把它们移进一个新的类之中。
- [提炼超类](../提炼超类/)：当这个簇是与其他类共享的行为时，把它提升到一个共同的父类之中。当“是一个”的关系存疑时，优先使用委托。
- [以子类取代类型码](../以子类取代类型码/)：当字段和方法只适用于某些种类的对象时（只有“团队”套餐才有席位管理员），按种类进行拆分。
- [以多态取代条件表达式](../以多态取代条件表达式/)：当这个类之所以过大，是因为针对一个类型字段的重复 switch 时。
- [引入参数对象](../引入参数对象/)：总是一起出现的字段，即一个[数据泥团](../数据泥团/)信号，常常会成为第一个被提取出来的类。
- [提炼函数](../提炼函数/)和[搬移函数](../搬移函数/)：先拆分过长的方法，这样你就可以看出每一部分真正使用了哪些字段，然后把这些部分移到它们的新家。

来自 Fowler 的一个有用的技巧：看一看客户端是如何使用这个类的。如果不同的客户端使用它的特性的不同子集，那么每一个子集都是一个独立的类的候选。

## 何时使用

在以下情况下，让一个类保持很大是一个合理的选择：

- 这个类是一个天然就有许多属性的、单一的内聚概念，例如为一个大型外部 API 载荷生成的数据传输对象。
- 它是一个[外观模式](../外观模式/)，有意地在好几个子系统之上提供一个宽泛而简单的接口，而每一个方法都是一次简短的委托。
- 它是你不会手工编辑的生成代码（protocol buffers、ORM 模型、解析器的输出）。
- 这段代码很快就会被删除或替换，而拆分它只会增加无谓的变动。
- 拆分会把一个紧密耦合的算法（一个状态机、一个数值求解器）打散到好几个类之中，而这些类无论如何都需要共享它们全部的状态。

## 何时不使用

在以下情况下，拆分这个类：

- 你能说出两项或更多不同的职责，而字段沿着这些界线分成了若干个簇。
- 针对互不相关的功能的修改不断落到同一个文件之中，而评审或合并因此变慢。
- 针对一个行为的测试需要为好几个其他行为设置状态。
- 同样的一小组字段在别处被重复或被传来传去。
- 这个类正在成长为一个系统其余部分都依赖于它的[上帝对象](../上帝对象/)。

## 相关模式

- [上帝对象](../上帝对象/)：这条路尽头的反模式，一个类知道并控制着系统的大部分。过大的类是局部的异味；上帝对象是架构层面的后果。
- [发散式变化](../发散式变化/)：一个类因为许多不同的原因而被修改。常常是从版本历史而不是从源代码的角度所看到的同一个问题。
- [过长函数](../过长函数/)：方法层面的类似物，并且常常出现在过大的类内部。
- [数据泥团](../数据泥团/)：总是一起出现、想要成为它们自己的类的字段分组。
- [单一职责原则](../单一职责原则/)：告诉你在哪里下刀的原则。
- [高内聚](../高内聚/)：一次拆分所恢复的 GRASP 原则。
- [冗赘的元素](../冗赘的元素/)：相反的异味，一个小到不值得存在的类。不要矫枉过正，变成几十个微不足道的类。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，第 3 章“Bad Smells in Code”（与 Kent Beck 合写）。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，在线重构目录，“Extract Class”。<https://refactoring.com/catalog/extractClass.html>
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年，第 10 章“Classes”。
- Robert C. Martin，*Agile Software Development, Principles, Patterns, and Practices*，Prentice Hall，2002 年。通常所说的单一职责原则的出处。
- William J. Brown、Raphael C. Malveau、Hays W. McCormick III 和 Thomas J. Mowbray，*AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*，Wiley，1998 年。描述了“The Blob”。
- Craig Larman，*Applying UML and Patterns*，第 3 版，Prentice Hall，2004 年。GRASP 原则，包括高内聚。
- William C. Wake，*Refactoring Workbook*，Addison-Wesley，2003 年。
- Wikipedia，“God object”。<https://en.wikipedia.org/wiki/God_object>
- Wikipedia，“Code smell”。<https://en.wikipedia.org/wiki/Code_smell>
