---
title: 工厂
slug: 工厂
category: domain-driven-design
kind: pattern
summary: 一个唯一的工作就是以有效的状态创建一个复杂的领域对象或一整个聚合的对象或方法，使客户端只需请求它们所需要的东西，而无需知道它是如何被组装的。
aliases:
  - 领域工厂
  - 聚合工厂
  - Domain Factory
  - Aggregate Factory
tags:
  - domain-driven-design
  - object-creation
  - invariants
  - aggregates
related:
  - 聚合
  - 仓储
  - 工厂方法模式
  - 抽象工厂模式
  - 生成器模式
  - 智能构造器
  - 值对象
  - 以工厂函数取代构造函数
---
# 工厂

## 概要

在领域驱动设计中，工厂封装了一个复杂对象或一整个聚合的创建。客户端陈述它的意图（“为这个订单创建一次发货”），并收到一个已经满足每一个不变量的完整对象。组装的步骤、对部件的选择，以及让结果有效的规则都保留在工厂之内，而不是泄漏到应用程序代码之中。

## 别名

领域工厂（domain factory）、聚合工厂（aggregate factory）。Eric Evans 使用简单的名字“工厂”，并指出它可以采取一个独立对象、一个聚合根上的工厂方法，或者一个相关对象上的工厂方法的形式。

## 意图

把创建一个复杂领域对象的职责与成为那个对象的职责分离开来，使构造是原子的，结果总是有效的，而客户端依赖于被创建的是什么，而不是如何被创建的。

## 问题

一个仓库系统为每一个订单创建一个 `Shipment`。一次发货是一个[聚合](../聚合/)：它拥有包裹，每一个包裹都有一个由承运商设定的重量限制，每一个包裹都得到一个跟踪号，而目的地必须是承运商所服务的一个区域。第一个版本在应用服务中构建发货：

1. 创建一个空的发货。
2. 遍历订单行，每当重量会超过限制时就开始一个新的包裹。
3. 向承运商网关请求跟踪号。
4. 检查目的地。
5. 保存。

然后同样的步骤出现在了退货流程中，以及一个用于拆分发货的后台工具中。一份副本忘记了重量限制。另一份在发货拿到跟踪号之前就保存了它，所以在一瞬间，数据库持有了一个违反业务规则的发货，而一个报表作业获取了它。`Shipment` 类暴露了用于包裹和跟踪号的 setter，因为外部代码需要它们，所以没有任何东西能阻止进一步的误用。

聚合的构造函数无法独自解决这个问题。把订单行拆分为包裹需要承运商的规则，而跟踪号来自一个网关，所以一个完成所有这些工作的构造函数会把基础设施和策略拖进实体之中。

## 背景与制约因素

- **聚合必须从诞生起就是有效的。** 一个“在你按顺序调用这五个方法之后”才成立的[不变量](https://en.wikipedia.org/wiki/Class_invariant)不是一个不变量。创建应当是一个原子的步骤，要么产生一个有效的对象，要么失败。
- **创建逻辑可能比对象的行为更庞大。** 选择部件、应用策略和生成标识是一项独立的职责。
- **客户端不应当知道内部结构。** 如果应用程序代码组装包裹，它就与聚合的内部结构耦合在了一起，而聚合本应隐藏这个结构。
- **构造函数是有限制的。** 在 TypeScript 中，一个构造函数不能是异步的，不能有一个描述性的名字，并且总是返回它自己的类的一个实例。
- **重建不同于创建。** 加载一个已存储的发货不能重新运行创建规则或者生成新的跟踪号。
- **更多的类型，更多的间接性。** 每个类一个工厂会增加文件和名字，而对于简单的对象，这可能什么也换不来。

## 解决方案

把创建移到一个专门的元素之中，它的名字和签名使用通用语言。Evans 给出了三种形态：

- **独立工厂**：一个构建聚合的单独对象（通常在领域层中，有时带有通向基础设施的端口）。当创建需要聚合不应当知道的协作者或策略时使用它。
- **聚合根上的工厂方法**：例如，作为一个静态方法的 `Order.place(...)`，或者一个像 `customer.openSupportTicket(...)` 这样的实例方法，它使用来自一个现有聚合的数据创建一个新的聚合。
- **另一个对象上的工厂方法**：当一个聚合是另一个聚合的自然生产者时，例如一个 `Calendar` 安排一个 `CalendarEntry`。

无论是哪种形态，都要遵循这些规则：

- 创建是原子的。工厂要么返回一个有效的聚合，要么抛出异常。它永远不会返回一个只构建了一半的东西。
- 聚合自己的构造函数变成私有的或内部的，使工厂成为新实例唯一的入口。
- 工厂强制执行跨越整个聚合的不变量。每一个部件（例如一个[值对象](../值对象/)）仍然自我验证。
- 工厂的接口描述客户端的意图，并接受领域类型，而不是数据库行。
- 从存储中重建一个现有的聚合是一条单独的路径，通常只由[仓储](../仓储/)使用，并且它会跳过诸如标识生成之类的创建时规则。

参与者有**客户端**（通常是一个应用服务）、**工厂**、**产品**（聚合及其部件），以及工厂所需要的任何**策略或端口**，例如一个标识生成器或一张承运商费率表。

## 结构

```mermaid
classDiagram
    class ShipmentFactory {
        +createFor(order, destination) Promise~Shipment~
    }
    class Shipment {
        -constructor()
        +static create(...)
        +static reconstitute(snapshot)
        +markDispatched()
    }
    class Parcel
    class CarrierPolicy {
        +maxParcelWeightGrams
        +serves(region)
    }
    class TrackingNumbers {
        <<interface>>
        +next(count)
    }
    ApplicationService --> ShipmentFactory : asks to create
    ShipmentFactory --> CarrierPolicy : applies
    ShipmentFactory --> TrackingNumbers : reserves
    ShipmentFactory --> Shipment : creates
    Shipment "1" *-- "1..*" Parcel
    ShipmentRepository --> Shipment : reconstitutes
```

应用服务把一个订单和一个目的地交给工厂。工厂应用承运商策略，把商品拆分为包裹，预留跟踪号，并把完成的部件传给 `Shipment` 上的一个创建函数，它检查聚合范围的不变量。仓储使用一个不同的入口点 `reconstitute`，在不重新运行创建逻辑的情况下重建已存储的发货。

## 示例

```typescript
// ---- Value objects and parts ----
export class Weight {
  private constructor(readonly grams: number) {}
  static ofGrams(grams: number): Weight {
    if (!Number.isInteger(grams) || grams <= 0) throw new Error(`Invalid weight: ${grams}`);
    return new Weight(grams);
  }
}

export interface ShippableItem { sku: string; quantity: number; unitWeight: Weight }
export interface Parcel { trackingNumber: string; items: ShippableItem[]; totalGrams: number }
export interface Address { line1: string; city: string; postalCode: string; region: string }

// ---- The aggregate: private constructor, two explicit entry points ----
export class Shipment {
  private constructor(
    readonly id: string,
    readonly orderId: string,
    readonly destination: Address,
    private readonly parcels: readonly Parcel[],
    private status: "pending" | "dispatched",
  ) {}

  /** Creation: checks aggregate-wide invariants. Used by factories. */
  static create(id: string, orderId: string, destination: Address, parcels: Parcel[]): Shipment {
    if (parcels.length === 0) throw new Error("A shipment needs at least one parcel");
    const tracking = new Set(parcels.map((p) => p.trackingNumber));
    if (tracking.size !== parcels.length) throw new Error("Tracking numbers must be unique");
    return new Shipment(id, orderId, destination, parcels, "pending");
  }

  /** Reconstitution: trusts stored data. Used only by the repository. */
  static reconstitute(snapshot: ShipmentSnapshot): Shipment {
    return new Shipment(snapshot.id, snapshot.orderId, snapshot.destination, snapshot.parcels, snapshot.status);
  }

  get parcelCount(): number { return this.parcels.length; }
  get trackingNumbers(): string[] { return this.parcels.map((p) => p.trackingNumber); }

  markDispatched(): void {
    if (this.status === "dispatched") throw new Error(`Shipment ${this.id} already dispatched`);
    this.status = "dispatched";
  }
}

export interface ShipmentSnapshot {
  id: string; orderId: string; destination: Address; parcels: Parcel[]; status: "pending" | "dispatched";
}
```

独立工厂持有创建策略：哪些承运商规则适用，商品如何被拆分为包裹，以及标识来自哪里。

```typescript
export interface CarrierPolicy {
  maxParcelGrams: number;
  servesRegion(region: string): boolean;
}
export interface TrackingNumberSource { reserve(count: number): Promise<string[]> }
export interface IdGenerator { next(): string }

export class UnserviceableDestinationError extends Error {}

export class ShipmentFactory {
  constructor(
    private readonly carrier: CarrierPolicy,
    private readonly tracking: TrackingNumberSource,
    private readonly ids: IdGenerator,
  ) {}

  async createFor(orderId: string, items: ShippableItem[], destination: Address): Promise<Shipment> {
    if (!this.carrier.servesRegion(destination.region)) {
      throw new UnserviceableDestinationError(`Carrier does not serve ${destination.region}`);
    }

    const groups = this.packIntoParcels(items);
    const numbers = await this.tracking.reserve(groups.length);
    const parcels = groups.map((group, i) => ({
      trackingNumber: numbers[i]!,
      items: group,
      totalGrams: group.reduce((sum, it) => sum + it.unitWeight.grams * it.quantity, 0),
    }));

    return Shipment.create(this.ids.next(), orderId, destination, parcels);
  }

  // First-fit packing, one unit at a time, so no parcel exceeds the carrier limit.
  private packIntoParcels(items: ShippableItem[]): ShippableItem[][] {
    const limit = this.carrier.maxParcelGrams;
    const parcels: { items: Map<string, ShippableItem>; grams: number }[] = [];

    for (const item of items) {
      if (item.unitWeight.grams > limit) throw new Error(`${item.sku} exceeds the parcel weight limit`);
      for (let unit = 0; unit < item.quantity; unit++) {
        let target = parcels.find((p) => p.grams + item.unitWeight.grams <= limit);
        if (!target) {
          target = { items: new Map(), grams: 0 };
          parcels.push(target);
        }
        const existing = target.items.get(item.sku);
        target.items.set(item.sku, { ...item, quantity: (existing?.quantity ?? 0) + 1 });
        target.grams += item.unitWeight.grams;
      }
    }
    return parcels.map((p) => [...p.items.values()]);
  }
}
```

应用服务现在用一行代码陈述它的意图，并且从不触及包裹或跟踪号：

```typescript
declare const shipments: { save(shipment: Shipment): Promise<void> };

const factory = new ShipmentFactory(
  { maxParcelGrams: 20_000, servesRegion: (region) => ["US-CA", "US-OR", "US-WA"].includes(region) },
  { reserve: async (count) => Array.from({ length: count }, (_, i) => `1Z999AA1${String(i).padStart(8, "0")}`) },
  { next: () => crypto.randomUUID() },
);

const shipment = await factory.createFor(
  "order-7781",
  [
    { sku: "DESK-OAK", quantity: 1, unitWeight: Weight.ofGrams(18_000) },
    { sku: "LAMP-01", quantity: 2, unitWeight: Weight.ofGrams(1_500) },
  ],
  { line1: "100 Main St", city: "Portland", postalCode: "97201", region: "US-OR" },
);

await shipments.save(shipment);
console.log(shipment.parcelCount, shipment.trackingNumbers); // 2 parcels: the desk with one lamp, then the second lamp
```

一个针对打包规则的测试只需要工厂和两个简单的伪实现。一个针对 `Shipment.markDispatched` 的测试使用 `Shipment.reconstitute` 和一个快照，并且从不触及工厂。

## 何时使用

- 创建一个聚合涉及好几个部件、策略或生成的标识，而其中任何一个出错都会让它无效。
- 同样的创建逻辑被好几个用例或适配器所需要。
- 创建需要聚合本身不应当依赖的协作者（标识来源、费率表、参考数据）。
- 一个聚合自然地是从另一个聚合创建出来的，例如一位客户开一个工单，或者一个日历安排一个条目。在现有的聚合上使用一个工厂方法。
- 构造必须是异步的，或者必须在好几个具体类型之中进行选择，而一个 TypeScript 构造函数无法做到这一点。

## 何时不使用

- 对于其构造函数（或者一个静态的 `create` 函数）仅凭参数就能验证所有不变量的简单对象。一个[智能构造器](../智能构造器/)就足够了。
- 当唯一的动机是出于风格原因而避免使用 `new` 时。一个只是把参数转发给构造函数的工厂是噪音。
- 对于从存储中加载现有的对象。那是重建，是[仓储](../仓储/)的工作，它绝不能重新运行创建策略。
- 当复杂性在于逐步配置许多可选部件时，尤其是在测试中。一个[生成器模式](../生成器模式/)或者一个测试数据构建器更合适。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 聚合从它们存在的那一刻起就是有效的 | 为每一个复杂的聚合增加了一个类型和一层间接性 |
| 创建策略有一个用领域语言命名的归属 | 创建规则可能会逐渐偏离它们所保护的聚合 |
| 客户端与聚合的内部结构解耦 | 需要一个私有构造函数或模块约定来防止绕过 |
| 创建可以是异步的，并可以使用基础设施端口 | 很容易诱使它成长为一个通用的服务定位器 |
| 创建与重建被清晰地分离开来 | 随着聚合的演进，需要保持两个入口点的一致 |

核心矛盾在于一个不变量存在于哪里。关于完成的聚合的规则（唯一的跟踪号、至少一个包裹）属于聚合，所以无论由谁来创建它，它们都成立。关于如何选择部件的规则（承运商限制、打包策略）属于工厂，因为它们是策略而不是标识。当你只把聚合不变量放在工厂中时，任何其他的创建路径都可以绕过它们；当你把策略放在聚合中时，它会积累它不应当有的依赖。示例相应地拆分了它们：`Shipment.create` 守护聚合，`ShipmentFactory` 应用策略。

## 实现要点

- **DDD 工厂与四人组的工厂。** [工厂方法模式](../工厂方法模式/)和[抽象工厂模式](../抽象工厂模式/)关注的是让子类或产品族决定实例化哪一个具体类，以获得灵活性和多态性。DDD 工厂关注的是复杂创建的完整性。一个 DDD 工厂可能在内部使用那些模式，但它的重点是有效的聚合，而不是可替换的产品。
- **工厂与生成器。** 一个[生成器模式](../生成器模式/)在客户端的控制下逐步组装一个对象，然后产生它。一个 DDD 工厂在一次调用中接受客户端的意图，并自己决定步骤。
- **工厂与智能构造器。** 一个[智能构造器](../智能构造器/)根据其输入验证一个单一的值。一个工厂协调许多部件，并可能会参考策略或端口。
- **隐藏构造函数。** 当创建函数是类上的一个静态方法时，TypeScript 的 `private constructor` 是可行的。对于独立工厂，让工厂调用一个检查不变量的静态 `create` 方法，就像示例所做的那样，或者让构造函数保持在一个模块的内部，只导出工厂。
- **标识。** 决定是由工厂分配标识（就像这里一样），还是由客户端传入一个。客户端生成的标识有助于被重试的命令的幂等性。
- **失败。** 抛出一个具体的领域错误或者返回一个结果类型。永远不要返回 `null` 或者一个部分填充的对象。
- **朝着工厂进行重构。** [以工厂函数取代构造函数](../以工厂函数取代构造函数/)是小而机械的第一步；当创建聚集了协作者时，通常会接着抽取出一个独立工厂。

## 已知应用

- Vaughn Vernon 的 *Implementing Domain-Driven Design* 在它的示例上下文中展示了聚合根上的工厂方法，例如一个安排 `CalendarEntry` 实例的 `Calendar`，以及一个开启 `Discussion` 的 `Forum`；IDDD_Samples 仓库包含了这些代码。
- 对象关系映射器支持创建与重建之间的划分：Entity Framework Core 可以绑定到私有构造函数，而 Jakarta Persistence 规范（由 Hibernate 实现）接受一个受保护的无参构造函数，所以公共的创建路径可以保持为一个工厂。

## 相关模式

- [聚合](../聚合/)：一个 DDD 工厂通常的产品；工厂确保它以一致的状态开始其生命。
- [仓储](../仓储/)：处理生命周期的另一半，即存储和重建现有的聚合。
- [工厂方法模式](../工厂方法模式/)：把对具体类的选择推迟到子类的四人组模式。
- [抽象工厂模式](../抽象工厂模式/)：用于创建相关对象族的四人组模式。
- [生成器模式](../生成器模式/)：在客户端控制下的逐步构造。
- [智能构造器](../智能构造器/)：针对单一值在构造时进行验证，常常用于工厂所组装的部件。
- [值对象](../值对象/)：大多数聚合中自我验证的部件。
- [以工厂函数取代构造函数](../以工厂函数取代构造函数/)：引入一个命名的创建函数的重构。

## 参考文献与延伸阅读

- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年，第 6 章“The Life Cycle of a Domain Object”。<https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans，*Domain-Driven Design Reference: Definitions and Pattern Summaries*，Dog Ear Publishing，2015 年。<https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年，第 11 章“Factories”。<https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。工厂方法、抽象工厂和生成器的出处。
- Scott Wlaschin，*Domain Modeling Made Functional*，Pragmatic Bookshelf，2018 年。以函数式风格展示了领域类型的受约束构造。<https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，“Replace Constructor with Factory Function”。
- Wikipedia，“Factory (object-oriented programming)”。<https://en.wikipedia.org/wiki/Factory_(object-oriented_programming)>
- Vaughn Vernon，IDDD_Samples，GitHub。<https://github.com/VaughnVernon/IDDD_Samples>
