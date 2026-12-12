---
title: 提炼类
slug: 提炼类
category: refactorings
kind: refactoring
summary: 通过把一组内聚的字段和方法移进一个新类之中，拆分一个做着两个类的工作的类，并让原来的类持有一个对新类的引用。
aliases:
  - 提炼类
  - Extract Class
tags:
  - refactoring
  - classes
  - cohesion
  - decomposition
related:
  - 内联类
  - 过大的类
  - 发散式变化
  - 数据泥团
  - 搬移字段
  - 搬移函数
  - 单一职责原则
  - 以对象取代基本类型
---
# 提炼类

## 概要

提炼类取出一个已经长到承载着两项或更多职责的类，挑出一组内聚的字段以及作用于它们的方法，并把这一组移进一个新类之中。原来的类保留一个对新类的引用，并在调用方仍然需要旧接口的地方委托给它。它是[提炼函数](../提炼函数/)在类层面上的对应手法：一种给一个隐藏的概念一个名称和一条边界的方式。它的逆操作是[内联类](../内联类/)。

## 动机

类很少一开始就过大。有人写了一个带有一个套餐、一个状态和一个续订日期的 `Subscription` 类。一个月后，计费团队加上了客户的银行卡品牌和末四位数字，使续订邮件可以说“我们将从您尾号为 4242 的 Visa 卡中扣款”。然后是有效期，使系统可以对即将过期的卡发出警告。然后是一个格式化卡片标签的方法，一个检查它是否已经过期的方法，一个用于支付服务商令牌的字段。每一次添加单独来看都是合理的。合在一起，它们让 `Subscription` 变成了共享一个名称的两个类。

Fowler 在 *Refactoring* 中的指导是，一个类应当是一个清晰的抽象，处理少数几项明确的职责。当你看到一部分数据和一部分方法似乎是一起的、并且一起变化时，就有一个类正试图挣脱出来。具体的迹象：

- **一组字段共享一个前缀或后缀**：`cardBrand`、`cardLast4`、`cardExpMonth`、`cardExpYear`。这个前缀就是那个缺失的类的名称。
- **一组方法只使用一部分字段。** 如果你可以在这个类中画一条线，使线两侧的方法都只接触本侧的字段，那么这个类的[内聚](https://en.wikipedia.org/wiki/Cohesion_(computer_science))就很低。
- **不同的修改触及不同的部分。** 定价的修改编辑这个类的一半，而支付方式的修改编辑另一半。那就是[发散式变化](../发散式变化/)。
- **同样的字段也一起出现在其他地方**，例如函数参数或其他类。那是一种[数据泥团](../数据泥团/)异味，而这团数据想要成为一个类。
- **对类的一部分有子类化的压力。** 如果你因为只有一部分特性会变化（银行卡与银行转账）而忍不住想要子类化，那么变化的那一部分很可能首先想要拥有它自己的类。

一个改编自 Fowler 的有用检验：问一问如果你移除了这些字段或方法中的一个，会发生什么。如果有一簇其他的字段会随之变得毫无意义，那么这一簇就是提炼的候选。

回报是把[单一职责原则](../单一职责原则/)应用于真实的代码，而不是应用于一块白板。每一个类都变得更小、更容易测试，新类可以被复用（客户也有银行卡，不只是订阅才有），而一个领域中的修改不再波及到无关的测试。提炼类也是治疗[过大的类](../过大的类/)的主要疗法，以及走出一个[上帝对象](../上帝对象/)的第一步。

## 做法

1. **决定如何拆分职责。** 写下哪些字段和方法属于新的概念。如果拆分方式不明确，常常更好的做法是从数据开始，让方法跟随其后。
2. **创建新类**，并以它所承担的职责为它命名。如果旧类的名称不再适合剩下的部分，也要重命名它（或者计划这样做）。
3. **建立一个从旧类到新类的链接。** 通常旧类会在一个字段中构造并拥有一个实例。除非你真的需要，否则避免一个从新类到旧类的反向链接；单向引用更简单。
4. **对每一个你想要移动的字段使用[搬移字段](../搬移字段/)。** 每一次之后都进行测试。暂时把原来类上的旧访问器保留为委托方法，使调用方暂时不需要改变。
5. **使用[搬移函数](../搬移函数/)把方法移到新类之中。** 从较低层的方法（那些被别人调用、而不是调用别人的方法）开始，使每一次移动需要重新连接的依赖更少。每一次移动之后都进行测试。
6. **审视两个类的接口。** 移除不再有调用方需要的委托方法，重命名那些名称只在旧的上下文中才有意义的方法，并决定新类是否应当被暴露给客户端。
7. **决定是否暴露新对象。** 如果你暴露它，就要决定它是一个引用还是一个不可变的值。如果它可以是一个值，[将引用对象改为值对象](../将引用对象改为值对象/)会让共享它变得安全。

## 示例

下面是一个软件即服务产品的订阅类。随着时间的推移，它收集了支付卡的详细信息。

```typescript
type Plan = "starter" | "team" | "business";

const MONTHLY_PRICE_CENTS: Record<Plan, number> = {
  starter: 900,
  team: 2_900,
  business: 9_900,
};

export class Subscription {
  constructor(
    readonly accountId: string,
    public plan: Plan,
    public seats: number,
    public renewsOn: Date,
    public cardBrand: string,
    public cardLast4: string,
    public cardExpMonth: number,
    public cardExpYear: number,
    public cardProviderToken: string,
  ) {}

  monthlyChargeCents(): number {
    return MONTHLY_PRICE_CENTS[this.plan] * this.seats;
  }

  cardLabel(): string {
    return `${this.cardBrand} ending ${this.cardLast4}`;
  }

  cardExpiresBefore(date: Date): boolean {
    // Cards are valid through the last day of the expiry month.
    const firstInvalidDay = new Date(this.cardExpYear, this.cardExpMonth, 1);
    return firstInvalidDay <= date;
  }

  renewalNotice(): string {
    const warning = this.cardExpiresBefore(this.renewsOn)
      ? " Your card expires before then, please update it."
      : "";
    return (
      `Your ${this.plan} plan renews on ${this.renewsOn.toDateString()}. ` +
      `We will charge ${this.cardLabel()} ${(this.monthlyChargeCents() / 100).toFixed(2)}.` +
      warning
    );
  }
}
```

五个 `card*` 字段共享一个前缀，而 `cardLabel` 和 `cardExpiresBefore` 只使用它们。处理客户而不是订阅的账户设置页面，复制了标签逻辑。这些证据就足够了。

**第 2 步和第 3 步：创建类并链接到它。** 在旧的构造函数中构造它，使调用方不受影响。

```typescript
export class PaymentCard {
  constructor(
    readonly brand: string,
    readonly last4: string,
    readonly expMonth: number,
    readonly expYear: number,
    readonly providerToken: string,
  ) {
    if (!/^d{4}$/.test(last4)) throw new RangeError("last4 must be four digits");
    if (expMonth < 1 || expMonth > 12) throw new RangeError("expMonth must be 1-12");
  }
}
```

**第 4 步：一次一个地移动字段，保留委托访问器。** 在全部五次移动之后，订阅的内部看起来是这样的，而它的公共接口保持不变。

```typescript
export class Subscription {
  #card: PaymentCard;

  constructor(
    readonly accountId: string,
    public plan: Plan,
    public seats: number,
    public renewsOn: Date,
    cardBrand: string,
    cardLast4: string,
    cardExpMonth: number,
    cardExpYear: number,
    cardProviderToken: string,
  ) {
    this.#card = new PaymentCard(cardBrand, cardLast4, cardExpMonth, cardExpYear, cardProviderToken);
  }

  get cardBrand(): string {
    return this.#card.brand;
  }
  get cardLast4(): string {
    return this.#card.last4;
  }
  // ...and so on for the other three fields
}
```

**第 5 步：移动方法。** `cardLabel` 和 `cardExpiresBefore` 被移到 `PaymentCard` 之中，并去掉了它们的 `card` 前缀，因为现在由类名来提供它。

```typescript
export class PaymentCard {
  // ...constructor as above

  label(): string {
    return `${this.brand} ending ${this.last4}`;
  }

  expiresBefore(date: Date): boolean {
    const firstInvalidDay = new Date(this.expYear, this.expMonth, 1);
    return firstInvalidDay <= date;
  }
}
```

**第 6 步和第 7 步：清理接口。** 那些只通过订阅读取卡片字段的调用方被切换到 `subscription.card`，而委托 getter 被删除了。卡片是不可变的，所以暴露它是安全的，而更换一张卡只需要一次赋值，而不是五次。

```typescript
export class Subscription {
  constructor(
    readonly accountId: string,
    public plan: Plan,
    public seats: number,
    public renewsOn: Date,
    public card: PaymentCard,
  ) {}

  monthlyChargeCents(): number {
    return MONTHLY_PRICE_CENTS[this.plan] * this.seats;
  }

  renewalNotice(): string {
    const warning = this.card.expiresBefore(this.renewsOn)
      ? " Your card expires before then, please update it."
      : "";
    return (
      `Your ${this.plan} plan renews on ${this.renewsOn.toDateString()}. ` +
      `We will charge ${this.card.label()} ${(this.monthlyChargeCents() / 100).toFixed(2)}.` +
      warning
    );
  }
}

// usage
const card = new PaymentCard("Visa", "4242", 6, 2026, "tok_9f8e7d");
const sub = new Subscription("acct_311", "team", 5, new Date(2026, 6, 1), card);
console.log(sub.renewalNotice());
// Your team plan renews on Wed Jul 01 2026. We will charge Visa ending 4242 145.00. Your card expires before then, please update it.

// The account settings page now reuses the same class.
console.log(card.label(), card.expiresBefore(new Date(2026, 5, 15)));
// Visa ending 4242 false

sub.card = new PaymentCard("Mastercard", "4444", 11, 2029, "tok_1a2b3c");
```

最终的构造函数签名改变了，这对于任何构造订阅的人来说都是一次破坏性的修改。在一个有着许多调用点的代码库中，暂时保留旧的构造函数形态（或者添加一个静态工厂），并用[改变函数声明](../改变函数声明/)迁移调用方。这项重构仍然是值得的：有效期规则现在有了它自己的单元测试，不再需要一个套餐、席位数或续订日期，而下一个功能，即支持银行直接扣款作为另一种支付方式，有了一条显而易见的接缝，可以放进一个 `PaymentMethod` 接口。

## 何时使用

- **当一部分字段和方法构成了它们自己的概念时**，这常常表现为一个共享的名称前缀，或者一组总是被一起设置的字段。
- **当一个类因为不相关的理由而变化时。** 如果两个团队或者两种功能请求不断地在不同的地方编辑同一个类，就沿着那条线进行拆分。
- **当你想要在别处复用一个类的一部分时。** 把这一部分提炼出来，可以让其他类持有它，而无需继承或复制其余的部分。
- **当测试一种行为需要构造大量无关的状态时。** 一个更小的类在测试中只需要它自己的数据。
- **当一个类只有一部分会变化时。** 把变化的那一部分提炼出来，可以让你用不同的实现来取代它（这是迈向[策略模式](../策略模式/)或[以委托取代子类](../以委托取代子类/)的一步），而无需对整个类进行子类化。

## 何时不使用

- **当这项“职责”只是一个没有行为的字段时。** 一个只有一个属性、没有任何规则的包装器还算不上一个类；把这个字段留在原处，或者如果这个值有它自己的规则，就使用[以对象取代基本类型](../以对象取代基本类型/)。
- **当拆分会切断一个紧密的簇时。** 如果你想要移动的方法不断地读取你想要保留的字段，反之亦然，那么这两半实际上是同一个概念。提炼会造出两个相互喋喋不休的类（双向的[依恋情结](../依恋情结/)）。
- **当这个类是位于一个边界上的数据持有者时。** 一个镜像了一份 JSON 载荷或一个数据库行的[数据传输对象](../数据传输对象/)，是由它的格式塑造的。在你的领域代码中为概念建模，而不是重组传输类型。
- **当你会立即需要一个反向引用时。** 如果新类只有通过回调旧类来获取它的大部分数据才能完成它的工作，那么你找到的是一个[过长的消息链](../过长的消息链/)的制造者，而不是一条干净的边界。重新考虑拆分方式。
- **当边界是投机性的时。** 为了某一部分某一天可能会被复用，就把一个 120 行的类拆分成四个 30 行的类，只会增加导航的负担，却没有好处。等到压力真实存在时再说；参见[夸夸其谈通用性](../夸夸其谈通用性/)。

## 逆向重构

[内联类](../内联类/)是它确切的逆操作：它把一个不再物尽其用的类合并回使用它的类之中。两者常常被依次使用。当职责在两个类之间被拆分得很糟糕时，把其中一个内联到另一个之中，得到一个单一的合并类，然后再沿着一条更好的线进行提炼。

## 相关模式

- [内联类](../内联类/)：逆操作，把一个做得太少的类合并回它的使用者之中。
- [过大的类](../过大的类/)：提炼类最直接治疗的代码异味。
- [发散式变化](../发散式变化/)：一个类因为好几个不相关的理由而变化的异味，通过把这些理由分开来治愈。
- [数据泥团](../数据泥团/)：一起出现、并想要成为一个类的成组字段。
- [搬移字段](../搬移字段/)和[搬移函数](../搬移函数/)：执行提炼的更小的重构。
- [单一职责原则](../单一职责原则/)：拆分背后的设计原则。
- [以对象取代基本类型](../以对象取代基本类型/)：被提炼出来的类包装一个值的特例。
- [隐藏委托关系](../隐藏委托关系/)：如果客户端开始比你所希望的更多地穿过原来的类伸手进入新类，该怎么办。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 7 章“Encapsulation”介绍了提炼类。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Extract Class”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/extractClass.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的条目，位于“Moving Features Between Objects”一章之中。
- Robert C. Martin，*Agile Software Development, Principles, Patterns, and Practices*，Prentice Hall，2002 年。关于单一职责原则的那一章解释了按照变化的理由来拆分类。
- Craig Larman，*Applying UML and Patterns*，第 3 版，Prentice Hall，2004 年。GRASP 模式中的高内聚和信息专家，为决定在哪里拆分提供了词汇。
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。好几种迈向 Strategy 和 State 的重构都是从一个被提炼出来的类开始的。
- Michael C. Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。第 20 章“This Class Is Too Big and I Don't Want It to Get Any Bigger”，涵盖了在大型类中找出职责的方法。
- Wikipedia，“Cohesion (computer science)”。<https://en.wikipedia.org/wiki/Cohesion_(computer_science)>
- Wikipedia，“Single-responsibility principle”。<https://en.wikipedia.org/wiki/Single-responsibility_principle>
