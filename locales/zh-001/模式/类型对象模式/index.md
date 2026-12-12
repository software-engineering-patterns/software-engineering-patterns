---
title: 类型对象模式
slug: 类型对象模式
category: object-oriented-design
kind: pattern
summary: 把事物的种类建模为一个“类型”类的实例，而不是子类，使新的种类可以在运行时作为数据来定义，而无需编写或部署代码。
aliases:
  - 条目描述符
  - 元对象
  - Item Descriptor
  - Metaobject
tags:
  - data-driven
  - modeling
  - extensibility
  - runtime-configuration
related:
  - 享元模式
  - 原型模式
  - 策略模式
  - 实体-属性-值模型
  - 以子类取代类型码
  - 元数据映射
  - 规则引擎
  - 组合优于继承
---
# 类型对象模式

## 概要

类型对象模式用两个类取代了一个子类层次结构：一个用于事物本身，一个用于它们的种类。每个事物都持有一个对其类型对象的引用，类型对象承载着该种类所有事物共享的数据和行为。由于种类现在是对象，你可以从数据库或文件中加载它们，并在不修改代码、不进行部署的情况下增加一个新的种类。

## 别名

条目描述符（Item Descriptor），以及宽泛意义上的元对象（Metaobject）。这个模式由 Ralph Johnson 和 Bobby Woolf 在 *Pattern Languages of Program Design 3* 中撰写成文；Robert Nystrom 的 *Game Programming Patterns* 让它在游戏开发中流行起来，在那里，一个“品种”（breed）对象定义了该品种的每一只怪物所共有的东西。

## 意图

让应用能够在运行时创建新的对象类别，方法是把每个类别表示为一个类型类的实例，并让每个对象把它在类别层面的属性和行为委托给它的类型。

## 问题

你的网店起初只有三种商品，所以开发者把它们建模成了类：

```typescript
abstract class Product { abstract taxCode(): string; abstract returnWindowDays(): number }
class Book extends Product { /* taxCode "BOOK", 30 days, needs ISBN */ }
class Electronics extends Product { /* taxCode "GENERAL", 15 days, needs warranty months */ }
class Grocery extends Product { /* taxCode "FOOD", no returns, needs expiry date */ }
```

后来，商品运营团队想要葡萄酒（需要年龄验证、不同的税码、不可退货），然后是礼品卡（不需要发货，购买时不征税），然后是家具（货运配送等级、60 天退货期、可选组装服务），然后是保修期更短的“电子产品，翻新”。每一个新种类都是一个新子类、一次代码评审、一次发布，以及一次协调好的商品目录迁移。商品运营团队的电子表格里还有四十个类别。与此同时，这些子类之间的区别几乎全在于*数据*（税码、退货期、必填属性列表、配送等级），而行为上为数不多的差异，也只是同一些规则在不同参数下的变体。

类层次结构已经变成了一个只有开发者才能编辑的配置文件。

## 背景与制约因素

- **种类的数量很多，而且还在增长。** 新的种类按照业务的时间表到来，而不是按照发布的时间表。
- **种类之间的区别主要在于数据。** 税码、限额、时长、必填字段和显示设置各不相同；使用它们的算法却没有区别。
- **种类由非开发人员掌管。** 商品运营、游戏设计师或运维人员应当能够增加和调整它们。
- **每个种类都被许多实例共享。** 成千上万的商品都是“图书”；只存储一份共享数据，可以节省空间并保持一致。
- **编译器是一张你将放弃的安全网。** 子类能得到类型检查；由数据定义的种类则必须在运行时进行校验。
- **有些种类确实行为不同。** 数据模型只能表达那些你预先设想为可配置参数的行为。

## 解决方案

把这个概念拆分成两个类：

- **类型对象类**（`ProductType`、`Breed`、`AccountType`）：每个实例代表一个种类，持有其成员共享的一切，例如税码、退货政策和属性模式。它常常还充当其实例的工厂。
- **类型化对象类**（`Product`、`Monster`、`Account`）：每个实例代表一个事物，持有对其类型对象的引用以及它自己的实例级数据。

类型化对象把类型层面的问题委托给它们的类型：`product.returnWindowDays()` 返回 `this.type.returnWindowDays`。新的种类通过构造新的类型对象来创建，这些类型对象通常来自数据库中的行或 JSON 文件中的条目。

有两种常见的扩展让这个模式变得实用。第一种是**类型继承**：一个类型对象可以有一个父类型，并继承它没有覆盖的任何值，于是“翻新电子产品”只需要说明它与“电子产品”有何不同。第二种是**行为选择**：在种类确实需要不同行为的地方，类型对象持有一个用来选择[策略模式](../策略模式/)的键，使数据可以在由代码提供的多种行为之间做出选择。

这是把[组合优于继承](../组合优于继承/)应用于分类。你不再说“一本书*是一种*商品”，而是说“这件商品*有一个*类型，它的类型是图书”。

## 结构

```mermaid
classDiagram
    class ProductType {
        +id: string
        +name: string
        +parent: ProductType
        +taxCode: string
        +returnWindowDays: number
        +attributes: AttributeSpec[]
        +createProduct(sku, attrs) Product
    }
    class Product {
        +sku: string
        +type: ProductType
        +attributes: Record
        +returnWindowDays() number
    }
    class ProductTypeCatalog {
        +load(rows)
        +get(id) ProductType
    }
    Product --> ProductType : type
    ProductType --> ProductType : parent
    ProductTypeCatalog o-- ProductType : owns
```

一个 `ProductTypeCatalog` 从存储中加载类型定义，并把每个类型与它的父类型链接起来。`ProductType` 在根据自己的模式校验属性之后创建 `Product` 实例。每个 `Product` 通过询问它的类型来回答类型层面的问题，而类型在自身没有值时会沿着父类型向上查找。

## 示例

类型定义以数据的形式到来。在生产环境中，它们会来自一张由商品运营人员通过管理界面编辑的表。

```typescript
type AttributeKind = "string" | "number" | "date";

interface AttributeSpec { name: string; kind: AttributeKind; required: boolean }

interface ProductTypeRow {
  id: string;
  name: string;
  parentId?: string;
  taxCode?: string;
  returnWindowDays?: number;
  shippingClass?: "parcel" | "freight" | "digital";
  ageRestricted?: boolean;
  attributes?: AttributeSpec[];
}

const rows: ProductTypeRow[] = [
  { id: "physical", name: "Physical goods", taxCode: "GENERAL", returnWindowDays: 30, shippingClass: "parcel", ageRestricted: false, attributes: [] },
  { id: "electronics", name: "Electronics", parentId: "physical", returnWindowDays: 15,
    attributes: [{ name: "warrantyMonths", kind: "number", required: true }] },
  { id: "electronics-refurb", name: "Refurbished electronics", parentId: "electronics",
    attributes: [{ name: "conditionGrade", kind: "string", required: true }] },
  { id: "wine", name: "Wine", parentId: "physical", taxCode: "ALCOHOL", returnWindowDays: 0, ageRestricted: true,
    attributes: [{ name: "vintage", kind: "number", required: false }] },
  { id: "gift-card", name: "Gift card", taxCode: "EXEMPT", returnWindowDays: 0, shippingClass: "digital", ageRestricted: false },
];
```

类型对象通过它的父类型解析继承来的值，校验属性，并充当其种类商品的工厂：

```typescript
type Attrs = Record<string, string | number>;

export class ProductType {
  constructor(private readonly row: ProductTypeRow, readonly parent?: ProductType) {}

  get id() { return this.row.id; }
  get name() { return this.row.name; }

  #inherit<K extends keyof ProductTypeRow>(key: K): NonNullable<ProductTypeRow[K]> {
    const own = this.row[key];
    if (own !== undefined) return own as NonNullable<ProductTypeRow[K]>;
    if (this.parent) return this.parent.#inherit(key);
    throw new Error(`Product type ${this.id} has no ${String(key)}`);
  }

  get taxCode() { return this.#inherit("taxCode"); }
  get returnWindowDays() { return this.#inherit("returnWindowDays"); }
  get shippingClass() { return this.#inherit("shippingClass"); }
  get ageRestricted() { return this.#inherit("ageRestricted"); }

  // Attribute specs accumulate down the hierarchy.
  get attributes(): AttributeSpec[] {
    return [...(this.parent?.attributes ?? []), ...(this.row.attributes ?? [])];
  }

  isA(ancestorId: string): boolean {
    return this.id === ancestorId || (this.parent?.isA(ancestorId) ?? false);
  }

  createProduct(sku: string, title: string, priceCents: number, attrs: Attrs): Product {
    for (const spec of this.attributes) {
      const value = attrs[spec.name];
      if (value === undefined) {
        if (spec.required) throw new Error(`${this.name} requires attribute "${spec.name}"`);
        continue;
      }
      const ok = spec.kind === "number" ? typeof value === "number" : typeof value === "string";
      if (!ok) throw new Error(`Attribute "${spec.name}" must be a ${spec.kind}`);
    }
    return new Product(sku, title, priceCents, this, attrs);
  }
}

export class Product {
  constructor(
    readonly sku: string,
    readonly title: string,
    readonly priceCents: number,
    readonly type: ProductType,
    readonly attributes: Readonly<Attrs>,
  ) {}

  canReturn(daysSincePurchase: number): boolean {
    return daysSincePurchase <= this.type.returnWindowDays;
  }

  needsAgeCheck(): boolean {
    return this.type.ageRestricted;
  }
}
```

一个商品目录只构建一次这些类型并链接父类型，在加载时（而不是在结账时）拒绝环和未知的父类型：

```typescript
export class ProductTypeCatalog {
  readonly #types = new Map<string, ProductType>();

  constructor(rows: readonly ProductTypeRow[]) {
    const byId = new Map(rows.map((r) => [r.id, r]));
    const build = (id: string, seen: Set<string>): ProductType => {
      const existing = this.#types.get(id);
      if (existing) return existing;
      const row = byId.get(id);
      if (!row) throw new Error(`Unknown product type ${id}`);
      if (seen.has(id)) throw new Error(`Cycle in product types at ${id}`);
      seen.add(id);
      const parent = row.parentId ? build(row.parentId, seen) : undefined;
      const type = new ProductType(row, parent);
      this.#types.set(id, type);
      return type;
    };
    for (const row of rows) build(row.id, new Set());
  }

  get(id: string): ProductType {
    const type = this.#types.get(id);
    if (!type) throw new Error(`Unknown product type ${id}`);
    return type;
  }
}

const catalog = new ProductTypeCatalog(rows);

const laptop = catalog.get("electronics-refurb").createProduct(
  "LAP-REF-0042", "14-inch laptop, refurbished", 54_900,
  { warrantyMonths: 6, conditionGrade: "A" },
);
console.log(laptop.type.taxCode);         // "GENERAL", inherited from physical
console.log(laptop.canReturn(20));        // false: 15-day window from electronics
console.log(laptop.type.isA("physical")); // true

const rioja = catalog.get("wine").createProduct("WINE-RIO-2019", "Rioja Reserva 2019", 2_400, { vintage: 2019 });
console.log(rioja.needsAgeCheck());       // true
```

增加一个带有货运配送和 60 天退货期的“家具”，现在只是新增一行，而不是新增一个类。仍然需要写代码的，是真正全新的*行为*，例如一个家具专用的组装排期步骤。对此，可以在这一行中增加一个可选的 `fulfillmentStrategy` 键，并在代码中把它映射到一个[策略模式](../策略模式/)对象上，使数据能够在开发者编写并测试过的多种行为之间做出选择。

## 何时使用

- 一种事物有许多种类，而它们之间的区别主要在于数据：限额、费率、时长、标志、必填字段。
- 新的种类必须由非开发人员在不发布代码的情况下增加或调整。
- 种类构成一个天然的层次结构，其中大多数值是继承来的，只有少数被覆盖。
- 每个种类被许多实例共享，而你希望这些共享数据在一个地方存储和修改。
- 你在构建一个游戏、商品目录、工作流工具，或者保险、银行产品系统，其中由设计师或分析师来配置“产品”或“品种”。

## 何时不使用

- 只有少数几个种类，而且很少变化。子类，或者一个带 `switch` 的可辨识联合，可以保留编译期检查，也更容易阅读；参见[以子类取代类型码](../以子类取代类型码/)。
- 种类之间的区别主要在于*行为*，而不是数据。数据无法表达任意的新算法；你最终会构建出一个解释器。使用子类或[策略模式](../策略模式/)，或者如果规则确实必须可配置，就有意识地使用一个[规则引擎](../规则引擎/)。
- 需要任意属性的是每个实例，而不是每个种类。那是一个[实体-属性-值模型](../实体-属性-值模型/)问题，有它自己的代价。
- 你想通过复制一个配置好的样例来得到新对象。那是[原型模式](../原型模式/)，它克隆一个实例，而不是引用一个共享的类型。
- 目标只是通过在许多小对象之间共享不可变状态来节省内存，并没有用户自定义种类的概念。那是[享元模式](../享元模式/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 新的种类是数据：无需修改代码，无需部署 | 编译器不再检查种类；校验被移到了加载时和运行时 |
| 非开发人员可以定义和调整种类 | 超出可配置参数的行为仍然需要代码，而这条边界可能并不清晰 |
| 共享数据只存储一次，并在一个地方修改 | 每个概念两个对象（类型和实例），让模型读起来不那么直观 |
| 无需重构类就能重塑类型层次结构 | 错误的数据（一个环、一个缺失的值）如果未经校验，可能会破坏生产环境 |
| 可以扩展到数百个种类，而不会出现类爆炸 | 如果每一种行为都变得可配置，就容易逐渐演变成一个内部平台 |

核心矛盾在于为定义种类的人提供灵活性，与为维护代码的人提供安全性之间。把种类从类型系统中移到数据里，把控制权交给了业务，并让每一次变更都免去了一次发布，但它也把编译器排除在了循环之外，并招致一种缓慢的、滑向自制编程语言的漂移。明确地划出界线：数据选择值，并在具名的行为之中进行选择；代码定义这些行为是什么。当人们开始要求在类型表中加入条件和循环时，停下来重新考虑，因为那条路通向[内部平台效应](../内部平台效应/)。

## 实现要点

- **在加载时校验整个商品目录。** 检查父类型存在、没有环、必需的继承值能够解析，以及策略键都映射到已知的代码上。在一个错误的商品目录抵达结账流程之前就拒绝它。
- **让类型对象不可变。** 加载一次，共享它们，并在定义发生变化时以原子的方式重新加载整个商品目录。在实例使用一个类型的同时修改这个类型，会导致不一致的读取。
- **决定继承如何工作。** Nystrom 讨论了在加载类型时把继承的值向下复制，与在每次访问时委托给父类型这两种做法。向下复制更快，也更容易推理；委托则无需重新加载就能反映父类型的修改。
- **存储类型引用，而不是类型数据。** 在每一行商品记录上持久化 `typeId`。把税码复制到每一件商品上，会违背这个模式，并让修改变得不一致。
- **当历史很重要时，为类型定义加上版本。** 一个在 30 天退货政策下下的订单，即使类型后来发生了变化，也应当保留那条政策；把相关的值以快照的形式保存在订单上。
- **保留一个有类型的逃生口。** 在种类确实行为不同的地方，把一个类型字段映射到一个在代码中注册的[策略模式](../策略模式/)对象上，而不是把行为编码成需要解释的字符串。
- **用真实的商品目录数据进行测试。** 在持续集成中，针对一份生产环境定义的副本运行你的商品目录校验，以便在错误的数据被推广之前就捕获它。

## 已知应用

- 游戏引擎和游戏通常把怪物、物品和武器定义为数据文件，其中的条目就是类型对象，正如 Nystrom 在“Type Object”一章中所描述的那样。
- Jira 之类的问题跟踪系统让管理员以配置而不是代码的形式定义问题类型及其字段。
- 电商平台通常会建模商品类型或商品模板，由它们定义一件商品必须具有哪些属性。
- Smalltalk 和其他具有反射能力的语言，让类本身在运行时也成为对象，这是同一思想在语言层面的形式；参见[元类](https://en.wikipedia.org/wiki/Metaclass)。

## 相关模式

- [享元模式](../享元模式/)：同样在许多对象之间共享数据；类型对象的共享数据类似于享元的内在状态，但类型对象模式关注的是在运行时定义种类。
- [原型模式](../原型模式/)：通过克隆一个配置好的样例来创建对象，而不是引用一个共享的类型。
- [策略模式](../策略模式/)：让由数据定义的类型在由代码编写的多种行为之间进行选择的常用方式。
- [实体-属性-值模型](../实体-属性-值模型/)：把任意的实例级属性存储为行；常常与类型对象模式一起使用，由后者定义每个类型需要哪些属性。
- [以子类取代类型码](../以子类取代类型码/)：相反的做法，适用于种类很少、并且在行为上有所不同的情况。
- [元数据映射](../元数据映射/)：把结构从代码转移到数据中的另一种方式。
- [规则引擎](../规则引擎/)：如果类型必须承载可配置的逻辑而不是可配置的值，你最终会走到这里。
- [组合优于继承](../组合优于继承/)：类型对象模式应用于分类时所遵循的原则。

## 参考文献与延伸阅读

- Ralph Johnson 和 Bobby Woolf，“Type Object”，收录于 Robert C. Martin、Dirk Riehle 和 Frank Buschmann（编），*Pattern Languages of Program Design 3*，Addison-Wesley，1998 年。这个模式最初的描述。
- Robert Nystrom，*Game Programming Patterns*，Genever Benning，2014 年，“Type Object”。<https://gameprogrammingpatterns.com/type-object.html>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。关于相邻的模式，参见享元、原型和策略。
- Martin Fowler，*Analysis Patterns: Reusable Object Models*，Addison-Wesley，1997 年。讨论了知识层与操作层的划分，这是一个密切相关的建模思想。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。关于相反的方向，参见“Replace Type Code with Subclasses”。<https://martinfowler.com/books/refactoring.html>
- Wikipedia，“Metaobject”。<https://en.wikipedia.org/wiki/Metaobject>
- Wikipedia，“Data-driven programming”。<https://en.wikipedia.org/wiki/Data-driven_programming>
