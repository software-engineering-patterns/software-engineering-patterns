---
title: 角色对象模式
slug: 角色对象模式
category: object-oriented-design
kind: pattern
summary: 把一个对象所扮演的不同角色建模为附加在一个共享核心上的独立角色对象，使角色可以在运行时添加和移除，而无需子类化。
aliases:
  - 角色
  - Roles
tags:
  - plop
  - structural
  - domain-modeling
  - composition
related:
  - 扩展对象模式
  - 装饰器模式
  - 状态模式
  - 类型对象模式
  - 组合优于继承
  - 基于角色的访问控制
  - 类表继承
---
# 角色对象模式

## 概要

角色对象模式把一个实体拆分成两部分：一个核心，保存关于它始终为真的东西（标识、名称、地址）；以及一组角色对象，保存只有在它扮演某个特定角色时才为真的东西（顾客、供应商、员工）。核心管理它的角色，客户端向核心索要自己关心的角色，而每个角色都可以在实体存续期间被添加或移除。对于“这个东西有时是买家，有时是卖家，有时两者都是”，它是标准的答案。

## 别名

角色（Roles）。这个模式常常在更宽泛的[面向角色编程](https://en.wikipedia.org/wiki/Role-oriented_programming)标题下讨论，而 Martin Fowler 的论文“Dealing with Roles”把它与好几种更简单的替代方案进行了比较。

## 意图

通过透明地附加的角色对象，让一个对象适应不同客户端的需求，每个角色对象代表该对象在那个客户端的上下文中所扮演的一个角色。这与 Dirk Bäumer、Dirk Riehle、Wolf Siberski 和 Martina Wulf 的表述很接近。对象动态地管理它的角色集合，而每个上下文只看到它所需要的那个角色。

## 问题

设想一个企业对企业的交易平台。公司注册入驻，显而易见的模型是一个 `Company` 类。然后产品不断发展：

- 有些公司采购。买家有一个信用额度、付款条件和一份获准采购人的名单。
- 有些公司销售。卖家有一个结算银行账户、一个佣金比例、一个履约评分和一笔待结算余额。
- 有些公司两者兼而有之，而一个买家可能下个月就成为卖家，或者在一次纠纷之后被暂停销售。

第一次尝试使用继承：`BuyerCompany extends Company` 和 `SellerCompany extends Company`。一旦某家公司两者兼是，这种做法就失败了。一个 `BuyerSellerCompany` 类修复了这种情况，却招来第三种角色（物流合作伙伴），让类的数量再次翻倍。更糟的是，一个对象无法改变它的类：当一个买家开始销售时，你将不得不创建一个带有新标识的新对象，并修补每一个指向旧对象的引用。

第二次尝试把一切都放在 `Company` 上。现在它有了 `creditLimitCents`、`paymentTermsDays`、`payoutAccount`、`commissionRate` 和 `fulfillmentRating`，每一个都是可选的，每一个对某些公司都毫无意义。结算服务通过检查 `if (company.payoutAccount)` 来判断某家公司是不是卖家，而风控团队增加了一个 `isSellingSuspended` 标志，一半的代码都忘了检查它。这个类正在变成一个[上帝对象](../上帝对象/)，而“卖家”这个概念只以一组可空字段的模式存在。

## 背景与制约因素

- **一个标识，多种视角。** 采购、销售和财务子系统谈论的都是同一家公司，必须在它的标识上达成一致。
- **角色来来去去。** 一家公司在它的生命周期中会获得和失去角色，而核心对象必须在这些变化中存续下来。
- **角色承载着它们自己的状态和规则。** 卖家的佣金比例和结算余额是带有真实不变式的真实数据，而不是装饰。
- **子系统应当保持分离。** 采购团队不应需要阅读或编译卖家的代码，反之亦然。
- **组合是开放式的。** 任意一个角色子集都可能同时适用，所以每种组合一个类的做法无法扩展。
- **客户端有时需要把任何一个角色当作实体本身来对待。** 一个通知服务可能收到的是一个卖家角色，却仍然需要公司的名称和电子邮件。

## 解决方案

把实体拆分为一个核心及其角色，并给两者相同的基础接口。

参与者包括：

- **组件（Component）**：核心与其角色共有的接口，例如带有 `id`、`legalName` 和 `contactEmail` 的 `Party`。它还声明了角色管理操作：`hasRole`、`getRole`、`addRole`、`removeRole`。
- **组件核心（Component core）**：保存实体标识和内在数据、并拥有其角色集合的对象。
- **组件角色（Component role）**：角色的抽象基类。它持有对核心的引用，并把每一个组件操作都转发给核心，于是在任何期望 `Party` 的地方，一个角色都可以代表这个实体。
- **具体角色（Concrete roles）**：`BuyerRole`、`SellerRole` 等等，每一个都增加一个角色的状态和行为。
- **客户端（Client）**：以角色的类型或名称作为键，向核心索要其上下文所需的角色。

这种转发让角色对象看起来像[装饰器模式](../装饰器模式/)：它们实现与核心相同的接口，并委托给核心。区别在于目的和生命周期。装饰器为核心已有的某个操作增加行为；角色则增加一副不同的面孔，带有它自己的状态，而核心会记录它当前拥有哪些面孔。与[扩展对象模式](../扩展对象模式/)相比，角色对象模式是面向领域建模的特化：扩展通常是根据主体计算出来的无状态视图，而角色则是带有数据的业务概念，这些数据必须被存储、校验和退役。

## 结构

```mermaid
classDiagram
    class Party {
        <<interface>>
        +id: string
        +legalName: string
        +getRole~R~(type) R or undefined
        +hasRole(type) boolean
    }
    class PartyCore {
        -roles: Map
        +addRole(role)
        +removeRole(type)
    }
    class PartyRole {
        <<abstract>>
        #core: PartyCore
    }
    class BuyerRole {
        +creditLimitCents: number
        +canPurchase(amountCents) boolean
    }
    class SellerRole {
        +commissionRate: number
        +settle(saleCents) Payout
    }
    Party <|.. PartyCore
    Party <|.. PartyRole
    PartyRole <|-- BuyerRole
    PartyRole <|-- SellerRole
    PartyCore o--> PartyRole : roles
    PartyRole --> PartyCore : forwards to
```

一个处理结账的客户端向公司索要它的 `BuyerRole`，并检查信用额度。结算服务向同一家公司索要它的 `SellerRole`，并结算一笔销售。两个角色都把关于标识的问题（`id`、`legalName`）转发给共享的 `PartyCore`，所以它们在“这家公司是谁”这一点上是一致的。给一个已有的买家增加卖家角色，只需在核心上调用一次 `addRole`；其他东西都不变，也没有任何引用会失效。

## 示例

示例使用角色的类作为查找键，这让 `getRole` 无需字符串名称就能保持完全的类型化。

```typescript
type RoleType<R extends PartyRole> = abstract new (core: PartyCore, ...args: never[]) => R;

interface Party {
  readonly id: string;
  readonly legalName: string;
  readonly contactEmail: string;
  hasRole(type: RoleType<PartyRole>): boolean;
  getRole<R extends PartyRole>(type: RoleType<R>): R | undefined;
}

class PartyCore implements Party {
  readonly #roles = new Map<RoleType<PartyRole>, PartyRole>();

  constructor(readonly id: string, readonly legalName: string, readonly contactEmail: string) {}

  hasRole(type: RoleType<PartyRole>): boolean {
    return this.#roles.has(type);
  }

  getRole<R extends PartyRole>(type: RoleType<R>): R | undefined {
    return this.#roles.get(type) as R | undefined;
  }

  addRole(role: PartyRole): void {
    const type = role.constructor as RoleType<PartyRole>;
    if (this.#roles.has(type)) throw new Error(`${this.legalName} already has role ${type.name}`);
    this.#roles.set(type, role);
  }

  removeRole(type: RoleType<PartyRole>): void {
    this.#roles.delete(type);
  }
}

abstract class PartyRole implements Party {
  constructor(protected readonly core: PartyCore) {}

  get id() { return this.core.id; }
  get legalName() { return this.core.legalName; }
  get contactEmail() { return this.core.contactEmail; }
  hasRole(type: RoleType<PartyRole>) { return this.core.hasRole(type); }
  getRole<R extends PartyRole>(type: RoleType<R>) { return this.core.getRole(type); }
}
```

每个具体角色都拥有自己的状态以及与之相伴的规则：

```typescript
class BuyerRole extends PartyRole {
  #outstandingCents = 0;

  constructor(core: PartyCore, readonly creditLimitCents: number, readonly paymentTermsDays: 30 | 60) {
    super(core);
  }

  canPurchase(amountCents: number): boolean {
    return this.#outstandingCents + amountCents <= this.creditLimitCents;
  }

  recordInvoice(amountCents: number): void {
    if (!this.canPurchase(amountCents)) throw new Error(`Credit limit exceeded for ${this.legalName}`);
    this.#outstandingCents += amountCents;
  }
}

interface Payout { partyId: string; grossCents: number; commissionCents: number; netCents: number; iban: string }

class SellerRole extends PartyRole {
  constructor(core: PartyCore, readonly commissionRate: number, private readonly payoutIban: string) {
    super(core);
    if (commissionRate < 0 || commissionRate > 0.5) throw new Error("Commission rate out of range");
  }

  settle(saleCents: number): Payout {
    const commissionCents = Math.round(saleCents * this.commissionRate);
    return { partyId: this.id, grossCents: saleCents, commissionCents, netCents: saleCents - commissionCents, iban: this.payoutIban };
  }
}
```

每个子系统都索要它自己的角色，并把缺失的角色视为“此处不允许”：

```typescript
function placeOrder(party: Party, totalCents: number): string {
  const buyer = party.getRole(BuyerRole);
  if (!buyer) return `${party.legalName} is not registered to buy`;
  buyer.recordInvoice(totalCents);
  return `Order accepted on ${buyer.paymentTermsDays}-day terms`;
}

function settleSale(party: Party, saleCents: number): Payout {
  const seller = party.getRole(SellerRole);
  if (!seller) throw new Error(`${party.legalName} cannot receive payouts`);
  return seller.settle(saleCents);
}

const acme = new PartyCore("p-1042", "Acme Industrial Supply", "ap@acme.example");
acme.addRole(new BuyerRole(acme, 5_000_000, 30));

console.log(placeOrder(acme, 120_000)); // "Order accepted on 30-day terms"

// Next quarter Acme starts selling surplus stock. Same object, new role.
acme.addRole(new SellerRole(acme, 0.08, "DE89370400440532013000"));
console.log(settleSale(acme, 250_000).netCents); // 230000

// A dispute suspends selling; buying is unaffected.
acme.removeRole(SellerRole);
console.log(acme.hasRole(SellerRole), acme.hasRole(BuyerRole)); // false true
```

一个收到 `SellerRole` 实例的通知服务仍然可以读取 `legalName` 和 `contactEmail`，因为角色把它们转发给了核心。而且因为 `getRole` 也会被转发，持有一个角色的客户端可以抵达同一参与方的另一个角色。

## 何时使用

- 一个实体扮演好几种角色，任意组合都可能同时适用，而且这些角色在它的生命周期中会发生变化（成为供应商的顾客、成为外包人员的员工）。
- 每个角色都有自己有意义的状态和规则，所以一个布尔标志或一个可空字段会掩盖真实的行为。
- 不同的子系统关心不同的角色，而你希望每个子系统只依赖于它所使用的角色。
- 因为其他对象持有对该实体的引用，所以标识必须在角色变化中保持不变。
- 子类化将需要为每一种角色组合写一个类，或者需要一个对象改变它的类。

## 何时不使用

- 实体在它的整个生命周期中只有一种固定的类别。子类或可辨识联合更简单，并且能被编译器完全检查。
- 这些“角色”只在少数几个值或一个标签上有所不同，没有行为。一个[类型对象模式](../类型对象模式/)或一个普通字段就够了。
- 行为之所以变化，是因为实体在各个阶段（草稿、活跃、已关闭）之间移动，而且一次只适用一个阶段。那是[状态模式](../状态模式/)。
- 你在为权限建模，例如“这个用户可以审批发票”。那是[基于角色的访问控制](../基于角色的访问控制/)，其中角色是一个具名的权限集合，而不是一个带有领域状态的对象。
- 你的团队需要在所有地方都使用简单的对象标识语义。角色对象是代表同一个实体的不同对象，这让相等性检查和缓存变得复杂。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 可以在运行时添加和移除角色，而不改变标识 | 一个概念上的实体现在是好几个对象，所以相等性和标识需要小心处理 |
| 每个角色都把自己的状态和不变式集中在一个地方 | 客户端必须查找角色并处理它们的缺失 |
| 子系统只依赖于它们所使用的角色 | 角色基类上的转发方法必须与接口保持同步 |
| 不会因为角色组合而出现类爆炸 | 持久化更复杂：角色通常需要它们自己的表或文档 |
| 核心保持小而稳定 | 跨角色的规则（卖家必须同时是经过验证的买家）没有天然的归属 |

核心矛盾在于概念上的统一与模块化的分离之间。用户把“Acme”看作一个东西；这个模式有意地把它拆分成一个核心和几个角色对象，以便每个子系统都能独立演进。当角色丰富并且各自独立变化时，这种拆分会带来回报。当角色单薄时，它就会让你付出代价，因为你构建了一个由转发、查找和持久化组成的框架，去承载本来两个字段就能承载的东西。Fowler 的“Dealing with Roles”也表达了同样的观点：从最简单的、合适的选项开始，当角色承载着真实的、各不相同的行为时，再转向角色对象。

## 实现要点

- **只定义一次标识。** 通过 `id` 比较参与方，或者从每个角色暴露出核心，而绝不要在角色与其核心之间按对象引用进行比较。把这条规则写下来告诉团队。
- **让角色基类保持单薄。** 它应当只转发组件操作。如果你在那里发现了业务逻辑，它应当属于核心或某个具体角色。
- **谨慎选择角色键。** 类构造函数（如示例所示）提供了类型安全。字符串名称更容易持久化和配置，但需要一张有类型的查找表来避免类型转换。原始论文讨论了好几种指定客户端索要哪个角色的方式。
- **把角色持久化在它们自己的记录中。** 一种常见的映射方式是为核心使用一张表，为每种角色类型各使用一张表，以参与方的 id 为键，这映照了[类表继承](../类表继承/)，但允许每个参与方有多个角色行。
- **显式地处理角色的移除。** 决定一个被移除的角色是被删除、带着结束日期被归档，还是仅仅被停用。审计人员通常想要保留历史。
- **把跨角色的规则放在核心或领域服务中。** “卖家必须拥有一个经过验证的银行账户，才可以赊账采购”跨越了多个角色，不应住在其中任何一个角色之内。
- **单独测试角色。** 每个测试构造一个核心和单个角色。单独测试核心的角色管理（添加重复角色、移除、查找）。
- **通过重构抵达。** [以委托取代子类](../以委托取代子类/)是从每个角色一个子类走向角色对象的自然的第一步。

## 相关模式

- [扩展对象模式](../扩展对象模式/)：把接口附加到对象上的通用机制；角色对象模式把它特化为带有状态和生命周期的领域角色。
- [装饰器模式](../装饰器模式/)：角色共享核心的接口并转发给它，就像装饰器那样，但它们增加的是一副新面孔，而不是改变已有的操作。
- [状态模式](../状态模式/)：一次只有一个活跃的状态，对象在各状态之间切换；角色则会累积并共存。
- [类型对象模式](../类型对象模式/)：适用于属于数据而非行为的变化，例如参与方的客户等级。
- [组合优于继承](../组合优于继承/)：角色对象模式用“一家公司拥有一个卖家角色”取代了“卖家是一种公司”。
- [基于角色的访问控制](../基于角色的访问控制/)：与它共用“角色”一词，但关注的是授予用户的权限，而不是领域对象。
- [类表继承](../类表继承/)：在核心旁边存储角色数据的常见出发点。

## 参考文献与延伸阅读

- Dirk Bäumer、Dirk Riehle、Wolf Siberski 和 Martina Wulf，“Role Object”，收录于 Neil Harrison、Brian Foote 和 Hans Rohnert（编），*Pattern Languages of Program Design 4*，Addison-Wesley，2000 年。这个模式经过修订的权威版本。
- Dirk Bäumer、Dirk Riehle、Wolf Siberski 和 Martina Wulf，“Role Object”，PLoP '97 会议版本，Dirk Riehle 的网站上有其摘要。<https://riehle.org/computer-science/research/1997/plop-1997-role-object.html>
- Martin Fowler，“Dealing with Roles”，1997 年。把角色对象与单一角色类型、角色子类型和角色关系进行了比较。<https://martinfowler.com/apsupp/roles.pdf>
- Martin Fowler，*Analysis Patterns: Reusable Object Models*，Addison-Wesley，1996 年。角色建模所依托的参与方（Party）和责任（accountability）模式。
- Erich Gamma，“Extension Object”，收录于 Robert C. Martin、Dirk Riehle 和 Frank Buschmann（编），*Pattern Languages of Program Design 3*，Addison-Wesley，1998 年。
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。关于装饰器和状态的背景知识。
- Wikipedia，“Role-oriented programming”。<https://en.wikipedia.org/wiki/Role-oriented_programming>
