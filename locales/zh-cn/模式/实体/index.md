---
title: 实体
slug: 实体
category: domain-driven-design
kind: pattern
summary: 对一个由贯穿时间和状态变化的连续标识而不是由其属性来定义的领域对象进行建模。
aliases:
  - 引用对象
  - Reference Object
tags:
  - domain-modeling
  - tactical-design
  - identity
  - object-oriented-design
related:
  - 值对象
  - 聚合
  - 标识字段
  - 仓储
  - 领域模型
  - 工厂
  - 标识映射
  - 领域事件
---
# 实体

## 概要

实体是一个其标识比其属性更重要的领域对象。一位更改了姓名、电子邮件和地址的客户仍然是同一位客户；两位碰巧同名的客户仍然是两位客户。你给一个实体一个稳定的标识符，按那个标识符比较实体，并让它的属性在一个生命周期中变化，而标识保持固定。

## 别名

引用对象（Reference Object，Martin Fowler 在 *Patterns of Enterprise Application Architecture* 中使用的术语，与值对象相对）。“实体”这个词也出现在[实体-关系建模](https://en.wikipedia.org/wiki/Entity%E2%80%93relationship_model)以及诸如 Entity Framework 之类的对象关系映射（ORM）框架中，在那里它的意思是“一个映射到一张表的类”。那是一个持久化的概念；领域驱动设计（DDD）中的实体是一个关于标识的建模决策，而许多 ORM 中的“实体”更适合被建模为值对象。

## 意图

表示领域作为个体随时间进行跟踪的事物，使软件可以跟踪一个事物经历的所有变化，区分看起来相似的事物，并把关于那个事物可以如何变化的规则保存在一个地方。

## 问题

一个会员积分计划把会员存储为以电子邮件地址为键的普通记录。这一直是可行的，直到一位会员更改了电子邮件。支持团队更新了记录，突然之间，这位会员的积分历史，由于以旧的电子邮件为键，不再属于任何人。另一位会员用一个已关闭账户的回收地址注册，继承了那个人的积分。一次数据迁移合并了两位共享姓名和出生日期的“重复”会员，而他们实际上是一对双胞胎。

所有这些缺陷都有着同一个原因：系统混淆了*一位会员看起来是什么样子*与*它是哪一位会员*。诸如电子邮件、姓名和地址之类的属性可能会变化，而不同的个体可能会共享它们。这个计划需要一个能在变化中存活下来、并且不依赖于巧合的“同一性”概念。

第二个更隐蔽的问题存在于同样的代码之中。对会员的更新分散在直接设置字段的控制器和脚本之中：`member.tier = "gold"`、`member.status = "closed"`。没有任何东西能阻止一位已关闭的会员赚取积分，或者在没有达到合格消费的情况下设置一个等级。记录在数据库中有标识，却没有守护其生命周期的行为。

## 背景与制约因素

- **有些事物是作为个体被跟踪的。** 领域关心的是哪一位客户、哪一次发货、哪一个银行账户，而不仅仅是它们所持有的值。
- **属性会变化。** 姓名、地址、状态和余额都会变化，有时变化得很频繁；在整个过程中，这个事物必须仍然是可识别的。
- **存在相似的事物。** 两个以相同价格购买相同商品的订单仍然是两个订单。
- **标识必须在不同的系统之间以及随着时间的推移保持稳定。** 同一位会员会出现在数据库中、在事件中、在其他[限界上下文](../限界上下文/)中，以及在几年之后的支持工单中。
- **标识是昂贵的。** 每一个实体都需要 ID 生成、查找、生命周期管理，以及对并发修改的谨慎处理。让一切都成为实体会让这个代价成倍增加。
- **生命周期规则需要一个归属。** “一个已关闭的账户不能赚取积分”是一条关于一个个体随时间变化的状态的规则。

## 解决方案

当一个对象是由它的标识而不是它的属性来区分时，就在模型中让那个标识成为首要的。让类的定义专注于生命周期的连续性和标识：给它一个在相关范围内唯一且永不改变的标识符，只根据那个标识符来定义相等性，并让属性通过强制执行领域规则的方法来演进。

关键的决策有：

- **标识来自哪里。** 领域可能会提供一个（一个护照号码、一个车辆识别码），应用程序可能会生成一个（一个 [UUID](https://en.wikipedia.org/wiki/Universally_unique_identifier)，通常尽早生成，使实体在被保存之前就有了它的标识），或者数据库可能会分配一个（一个自增键，这意味着实体在被持久化之前没有标识）。优先使用应用程序控制的 ID。
- **相等性意味着什么。** 当且仅当两个实体对象有着相同的标识符和类型时，它们才是同一个实体。属性值与同一性无关。
- **什么可以变化，以及如何变化。** 暴露意图揭示的方法（`changeEmail`、`close`、`earnPoints`）而不是 setter，并在其中强制执行生命周期规则。
- **什么应当是一个值。** 把描述性的属性移到[值对象](../值对象/)之中（`EmailAddress`、`PostalAddress`、`Points`），使实体成为一个包裹着行为良好的值的、薄薄的标识加生命周期外壳。

参与者有：

- **实体**：标识、生命周期状态和行为。
- **标识符**：常常是它自己的一个小的值类型，使不同实体的 ID 不会被混淆。
- **值对象**：实体所持有的属性。
- **一个[仓储](../仓储/)**：按标识查找和存储实体。
- **一个[工厂](../工厂/)**或创建方法：分配标识，并建立初始的有效状态。

## 结构

```mermaid
classDiagram
    class Member {
        +MemberId id
        -EmailAddress email
        -Tier tier
        -MemberStatus status
        -Points balance
        +changeEmail(EmailAddress)
        +earn(Points)
        +close(reason)
        +equals(Member) bool
    }
    class MemberId {
        +string value
    }
    class EmailAddress {
        +string value
    }
    class Points {
        +number amount
        +add(Points) Points
    }
    Member --> MemberId : identified by
    Member --> EmailAddress
    Member --> Points
    MemberRepository ..> Member : finds by MemberId
```

`Member` 实体由一个永不改变的 `MemberId` 来标识。它的电子邮件、等级和积分余额都是值对象，当它们变化时会被替换，而不是被修改。仓储按 ID 而不是按电子邮件查找会员，所以一个被更改的电子邮件不会让任何引用这位会员的东西变成孤儿。

## 示例

```typescript
// Identity as its own type, so a MemberId cannot be passed where an OrderId is expected.
export class MemberId {
  private constructor(readonly value: string) {}
  static generate(): MemberId {
    return new MemberId(crypto.randomUUID());
  }
  static from(value: string): MemberId {
    if (!/^[0-9a-f-]{36}$/.test(value)) throw new Error(`Invalid member id: ${value}`);
    return new MemberId(value);
  }
  equals(other: MemberId): boolean {
    return this.value === other.value;
  }
}

// Value objects: compared by value, immutable.
export class EmailAddress {
  private constructor(readonly value: string) {}
  static parse(raw: string): EmailAddress {
    const normalized = raw.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalized)) throw new Error(`Invalid email: ${raw}`);
    return new EmailAddress(normalized);
  }
}

export class Points {
  constructor(readonly amount: number) {
    if (!Number.isInteger(amount) || amount < 0) throw new Error("Points must be a non-negative integer");
  }
  add(other: Points): Points {
    return new Points(this.amount + other.amount);
  }
}

type Tier = "standard" | "silver" | "gold";
type MemberStatus = "active" | "closed";

export type MemberEvent =
  | { type: "MemberEmailChanged"; memberId: string; from: string; to: string }
  | { type: "PointsEarned"; memberId: string; points: number; balance: number }
  | { type: "MemberPromoted"; memberId: string; tier: Tier }
  | { type: "MemberClosed"; memberId: string; reason: string };

export interface MemberSnapshot {
  id: string;
  email: string;
  tier: Tier;
  status: MemberStatus;
  balance: number;
  lifetimePoints: number;
}

export class Member {
  private readonly pending: MemberEvent[] = [];

  private constructor(
    readonly id: MemberId,
    private email: EmailAddress,
    private tier: Tier,
    private status: MemberStatus,
    private balance: Points,
    private lifetimePoints: Points,
  ) {}

  // Creation: identity is assigned here, before the member is ever saved.
  static enroll(email: EmailAddress): Member {
    return new Member(MemberId.generate(), email, "standard", "active", new Points(0), new Points(0));
  }

  // Reconstitution from storage: no rules re-run, no events raised.
  static fromSnapshot(s: MemberSnapshot): Member {
    return new Member(
      MemberId.from(s.id), EmailAddress.parse(s.email), s.tier, s.status,
      new Points(s.balance), new Points(s.lifetimePoints),
    );
  }

  changeEmail(next: EmailAddress): void {
    this.ensureActive();
    if (next.value === this.email.value) return;
    this.pending.push({ type: "MemberEmailChanged", memberId: this.id.value, from: this.email.value, to: next.value });
    this.email = next;
  }

  earn(points: Points): void {
    this.ensureActive();
    this.balance = this.balance.add(points);
    this.lifetimePoints = this.lifetimePoints.add(points);
    this.pending.push({ type: "PointsEarned", memberId: this.id.value, points: points.amount, balance: this.balance.amount });
    this.promoteIfQualified();
  }

  close(reason: string): void {
    if (this.status === "closed") return;
    this.status = "closed";
    this.pending.push({ type: "MemberClosed", memberId: this.id.value, reason });
  }

  equals(other: Member): boolean {
    return this.id.equals(other.id); // identity, never attributes
  }

  pullEvents(): MemberEvent[] {
    return this.pending.splice(0, this.pending.length);
  }

  toSnapshot(): MemberSnapshot {
    return {
      id: this.id.value, email: this.email.value, tier: this.tier, status: this.status,
      balance: this.balance.amount, lifetimePoints: this.lifetimePoints.amount,
    };
  }

  private promoteIfQualified(): void {
    const next: Tier = this.lifetimePoints.amount >= 50_000 ? "gold"
      : this.lifetimePoints.amount >= 10_000 ? "silver" : "standard";
    if (next !== this.tier && next !== "standard") {
      this.tier = next;
      this.pending.push({ type: "MemberPromoted", memberId: this.id.value, tier: next });
    }
  }

  private ensureActive(): void {
    if (this.status !== "active") throw new Error(`Member ${this.id.value} is closed`);
  }
}
```

使用它可以展示标识在发挥作用。会员更改了电子邮件，仍然保留着积分，而两位属性完全相同的会员仍然是不同的。

```typescript
interface MemberRepository {
  findById(id: MemberId): Promise<Member | undefined>;
  save(member: Member): Promise<void>;
}

async function recordPurchase(members: MemberRepository, memberId: string, spendCents: number): Promise<void> {
  const member = await members.findById(MemberId.from(memberId));
  if (!member) throw new Error(`No member ${memberId}`);
  member.earn(new Points(Math.floor(spendCents / 100)));
  await members.save(member);
}

const ana = Member.enroll(EmailAddress.parse("ana@example.com"));
ana.earn(new Points(12_000));
ana.changeEmail(EmailAddress.parse("ana.lima@example.com"));
console.log(ana.toSnapshot().tier); // "silver": history followed the identity, not the email

const twinA = Member.enroll(EmailAddress.parse("twins@example.com"));
const twinB = Member.enroll(EmailAddress.parse("twins@example.com"));
console.log(twinA.equals(twinB)); // false: same attributes, different individuals

const reloaded = Member.fromSnapshot(ana.toSnapshot());
console.log(reloaded.equals(ana)); // true: different object in memory, same entity
```

注意 `enroll` 与 `fromSnapshot` 之间的分离。创建一位新会员是一个带有规则的领域事件；加载一位现有的会员则不是，所以重建会跳过只适用于新会员的验证，并且不会引发事件。还要注意，`twinA` 和 `twinB` 在这里共享一个电子邮件，只是为了说明这一点；电子邮件是否必须在会员之间唯一是一条单独的规则，单个实体无法独自强制执行它，因为它跨越了许多会员（参见[领域服务](../领域服务/)和[聚合](../聚合/)）。

## 何时使用

- 领域随着时间跟踪一个个体事物：客户、账户、订单、发货、保单、患者、设备。
- 两个属性完全相同的对象仍然必须被视为不同的。
- 其他对象、其他上下文或者外部各方需要通过一个稳定的引用来指向这个事物。
- 这个事物有一个带有状态以及关于允许的转换的规则的生命周期。
- 对它的变更需要审计、版本控制或并发控制。

## 何时不使用

- 当只有值才重要时：金额、日期范围、写在标签上的地址、颜色、测量值。使用一个[值对象](../值对象/)。
- 仅仅因为对象被存储在它自己的数据库表中。持久化的形态并不决定标识；一个订单行可以是一个订单之内的一个值，即使它有自己的一行。
- 当“标识”实际上是一个可能会变化的自然键时，例如一个电子邮件或一个电话号码。使用一个代理标识符，并把自然键作为一个属性保留。
- 对于只读的投影和报表。它们通常需要一个用于查找的 ID，但没有生命周期或行为；一个普通的数据结构或者[数据传输对象](../数据传输对象/)就足够了。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在变化中正确地跟踪个体 | 需要 ID 生成、查找和生命周期管理 |
| 生命周期规则与它们所管理的事物放在一起 | 可变的状态会招致并发冲突 |
| 跨越上下文和时间的稳定引用 | 过度使用会把简单的值变成重量级的对象 |
| 相等性是明确的，并且廉价 | 标识必须在多个副本和缓存之间保持一致 |
| 是关于发生在它身上的事情的事件的天然归属 | 很容易退化为一袋没有行为的 setter |

核心矛盾在于标识与简单性之间。标识是让一个实体有用的东西，也是让它代价高昂的东西：可变的、共享的、持久化的、被并发编辑的。最好的实体模型会让实体本身保持很薄（一个 ID、一个生命周期，以及守护转换的规则），并把描述性的数据推到不可变的值对象之中。有疑问时，首先把一个概念建模为一个值，只有当领域确实把它作为一个个体来跟踪时，才把它提升为一个实体。

## 实现要点

- **在应用程序中生成 ID。** UUID 或类似的东西让你可以在一个步骤中创建一个实体、在事件中引用它并保存它，而无需为了一个自增键与数据库进行一次往返。
- **为你的 ID 定义类型。** 一个 `MemberId` 类或者一个品牌字符串类型可以防止把一个订单 ID 传到需要会员 ID 的地方。
- **按 ID 而不是按引用判断相等。** 两个分别加载的内存对象可以表示同一个实体。如果你需要那个保证，一个[标识映射](../标识映射/)可以在一个工作单元之内为每一个 ID 保留一个对象。
- **避免公共的 setter。** 按照领域动作为操作命名，使[通用语言](../通用语言/)出现在 API 之中，而规则有一个归属。一个只有 getter 和 setter 的实体是[贫血领域模型](../贫血领域模型/)的一个症状。
- **把创建与重建分离开来。** 在创建时进行验证并引发事件；在从存储中加载时跳过两者。
- **注意唯一性的范围。** 一个订单行号只在它的订单之内是唯一的。这样的局部标识属于一个[聚合](../聚合/)之内的实体，通过聚合根来引用。
- **并发。** 当好几个用户可以编辑同一个实体时，增加一个版本号，并使用[乐观并发控制](../乐观并发控制/)。
- **持久化映射。** 一个[标识字段](../标识字段/)把实体的 ID 存储在它的数据库行中；映射不应当主导模型。

## 已知应用

- Evans 的 *Domain-Driven Design* 在它的货运示例中使用了诸如货物、客户和航次之类的实体，并把它们与值对象进行了对比。
- Microsoft 的 .NET 微服务指南在它的 eShopOnContainers 参考应用程序中展示了带有基于标识的相等性的实体基类。
- Java Persistence API（JPA）和 Entity Framework Core 都把带有标识符的对象映射到数据库行，而许多 DDD 代码库在它们之上构建领域实体，同时把持久化关注点保留在边缘。

## 相关模式

- [值对象](../值对象/)：由属性定义的对应物；一个实体的大多数属性都应当是值对象。
- [聚合](../聚合/)：一组实体和值，其中一个实体作为它的根和一致性边界。
- [仓储](../仓储/)：按标识存储和检索实体。
- [工厂](../工厂/)：以一个有效的初始状态创建实体，并分配标识。
- [标识字段](../标识字段/)：用于保存一个实体的 ID 的持久化模式。
- [标识映射](../标识映射/)：确保在一个会话之内每一个实体标识只有一个内存对象。
- [领域事件](../领域事件/)：记录在一个实体的生命周期中发生在它身上的事情。
- [领域模型](../领域模型/)：实体存在于其中的整体模型。

## 参考文献与延伸阅读

- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年，第 5 章“A Model Expressed in Software”。<https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans，*Domain-Driven Design Reference: Definitions and Pattern Summaries*，Domain Language，2015 年。<https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年，第 5 章“Entities”。<https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。
- Martin Fowler，“EvansClassification”，martinfowler.com。<https://martinfowler.com/bliki/EvansClassification.html>
- Microsoft，“Design a microservice domain model”，.NET Microservices: Architecture for Containerized .NET Applications。<https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model>
- Microsoft，“Using tactical DDD to design microservices”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/microservices/model/tactical-ddd>
- Scott Millett 和 Nick Tune，*Patterns, Principles, and Practices of Domain-Driven Design*，Wrox，2015 年。<https://www.wiley.com/en-us/Patterns%2C+Principles%2C+and+Practices+of+Domain+Driven+Design-p-9781118714706>
- Wikipedia，“Identity (object-oriented programming)”。<https://en.wikipedia.org/wiki/Identity_(object-oriented_programming)>
