---
title: 扩展对象模式
slug: 扩展对象模式
category: object-oriented-design
kind: pattern
summary: 通过附加由客户端按键查找的独立扩展对象，让一个对象在事后获得新的接口，而不是扩大对象自身的接口。
aliases:
  - 扩展
  - 可适配对象
  - Extension
  - Adaptable Object
tags:
  - plop
  - structural
  - extensibility
  - interfaces
related:
  - 扩展接口模式
  - 角色对象模式
  - 访问者模式
  - 装饰器模式
  - 适配器模式
  - 接口隔离原则
  - 开闭原则
  - 插件模式
---
# 扩展对象模式

## 概要

扩展对象模式让一个类能够支持它在设计时从未考虑过的接口。这个类（主体）暴露一个小小的查找方法，例如 `getExtension(key)`，而由独立的扩展对象代表它去实现那些额外的接口。需要某项能力的客户端会请求它，得到一个对象或者什么也得不到，而无论有多少模块想从主体那里得到些什么，主体自身的接口都保持很小。

## 别名

扩展（Extension），在 Eclipse 的世界中则称为可适配对象（Adaptable Object），同样的思想在那里以 `IAdaptable.getAdapter` 的形式出现。Microsoft 的[组件对象模型](https://en.wikipedia.org/wiki/Component_Object_Model)（COM）使用了一个近亲 `QueryInterface`，本目录把它描述为[扩展接口模式](../扩展接口模式/)。

## 意图

预见到一个对象的接口将来需要扩展，并允许为它定义额外的接口，而不改变它的类、它已有的客户端或者它已有的接口。Erich Gamma 在 *Pattern Languages of Program Design 3* 中这样阐述这个模式：你无法预测客户端会想要的每一个接口，所以要让“请求一个接口”成为一项一等操作。

## 问题

设想一个零售平台中心的商品目录。`Product` 类起初只有一个 SKU、一个名称、一个价格和一个重量。然后好几个团队来了，每个团队都有正当的需求：

- 国际物流团队需要一份海关申报：一个协调制度（HS）税则编码、一个原产国，以及每件商品的申报价值。
- 订阅团队需要为以订阅形式销售的商品提供一个计费周期和一个续订价格。
- 平台团队需要为第三方商品提供卖家结算规则。

省事的做法是把这一切都加到 `Product` 上。一年之后，这个类有了四十个字段，大部分是可选的，每个团队都在编辑同一个文件。只想要一个价格的代码，现在却要拖着海关和结算的类型一起走。一半的商品都不是订阅，所以 `renewalPriceCents` 在大多数时候都是 `undefined`，每个调用者都必须记得检查。一个新团队不发布核心商品目录包，就无法加入自己的能力。

子类化也帮不上忙。一件商品可以既是国际商品又是订阅商品，所以你会需要 `InternationalSubscriptionProduct` 以及其他每一种组合，这就是[组合爆炸](../组合爆炸/)坏味道。而且这些能力常常只有在运行时，即商品从数据库中加载出来之后，才能知道。

你想要的是让 `Product` 只说一句“这是向我索要更多东西的方式”，别的什么也不说，同时每个团队在自己的模块中拥有自己的能力。

## 背景与制约因素

- **核心抽象必须保持稳定。** 许多客户端依赖于 `Product`。每一次修改都会波及它们全部。
- **新的能力不断到来，常常来自其他团队或插件。** 核心类的所有者无法、也不应预见它们全部。
- **能力是可选的、局部的。** 只有部分对象支持某项给定的能力，所以一个宽接口会充斥着抛出异常或什么也不返回的方法。
- **客户端知道自己需要什么。** 海关模块知道它需要一份海关申报。它不需要、也不想要其余的东西。
- **类型安全仍然很重要。** 按键查找东西是远离静态类型的一步，而你希望尽可能少地放弃安全性。
- **间接会给读者带来负担。** 一次查找调用隐藏了运行的是哪段代码，而缺失的扩展会在运行时而不是编译时才暴露出来。

## 解决方案

给主体一种单一的、通用的被请求扩展的方式，并把每一个额外的接口放进它自己的对象中。

按照 Gamma 的描述，参与者包括：

- **主体（Subject）**：被扩展的类（`Product`）。它声明 `getExtension(key)`，返回一个扩展对象或者什么也不返回。
- **扩展（Extension）**：所有扩展共享的基类型，常常只是一个标记，或者一个指回主体的引用。
- **抽象扩展（Abstract extension）**：一项能力的接口，例如 `CustomsDeclaration`。客户端面向它编程。
- **具体扩展（Concrete extension）**：针对某一种主体的实现，例如 `ProductCustomsDeclaration`。它通常持有对主体的引用并读取主体的数据。
- **客户端（Client）**：向主体请求一项能力，并在它存在时使用它的代码。

扩展可以被急切地创建并保存在主体上，可以在首次请求时延迟创建，也可以由从主体模块之外注册的工厂来产生。最后一种选择让这个模式能够跨团队扩展：海关模块注册“如何为一件商品构建海关申报”，而核心商品目录从不导入海关代码。

扩展对象模式与另外几个同样无需编辑类就能增加行为的模式相邻。[装饰器模式](../装饰器模式/)包装一个对象，并保持其接口不变；扩展对象模式则在它旁边增加一个不同的接口。[访问者模式](../访问者模式/)在一个固定的类层次结构上增加操作；扩展对象模式则为一个其操作必须保持开放的类增加接口。[角色对象模式](../角色对象模式/)是一种特化，其中每个扩展都对主体在某个业务上下文中所扮演的角色（例如顾客或供应商）进行建模，并拥有自己的状态和生命周期。

## 结构

```mermaid
classDiagram
    class Product {
        +sku: string
        +getExtension~T~(key) T or undefined
    }
    class ExtensionRegistry {
        +register~T~(key, factory)
        +create~T~(key, product) T or undefined
    }
    class CustomsDeclaration {
        <<interface>>
        +hsCode() string
        +countryOfOrigin() string
    }
    class Subscription {
        <<interface>>
        +billingInterval() string
        +renewalPriceCents() number
    }
    class ProductCustomsDeclaration
    class ProductSubscription
    class InvoiceBuilder
    Product --> ExtensionRegistry : asks for factories
    CustomsDeclaration <|.. ProductCustomsDeclaration
    Subscription <|.. ProductSubscription
    ProductCustomsDeclaration --> Product : reads
    ProductSubscription --> Product : reads
    InvoiceBuilder --> Product : getExtension(Customs)
    InvoiceBuilder ..> CustomsDeclaration : uses
```

像 `InvoiceBuilder` 这样的客户端持有一个 `Product`，并调用 `getExtension(Customs)`。商品先检查自己的缓存，然后询问注册表是否有任何模块为这个键注册了工厂。如果有，工厂就构建一个包裹着这件商品的 `ProductCustomsDeclaration`，商品缓存它，客户端则以 `CustomsDeclaration` 类型收到它。如果不存在工厂，或者工厂判定这件商品不符合条件，客户端就会收到 `undefined`，并处理这种缺失。

## 示例

在 TypeScript 中，最棘手的部分是让查找保持类型安全。一个有类型的键对象可以做到这一点：键以幻影类型参数的形式携带着扩展的类型，于是 `getExtension(Customs)` 无需在调用处进行类型转换，就能返回 `CustomsDeclaration | undefined`。

```typescript
// Core catalog module: knows nothing about customs or subscriptions.
export class ExtensionKey<T> {
  declare readonly __type: T; // phantom, never set at run time
  constructor(readonly name: string) {}
}

type Factory<S, T> = (subject: S) => T | undefined;

export class ExtensionRegistry<S> {
  readonly #factories = new Map<ExtensionKey<unknown>, Factory<S, unknown>>();

  register<T>(key: ExtensionKey<T>, factory: Factory<S, T>): void {
    if (this.#factories.has(key)) throw new Error(`Extension already registered: ${key.name}`);
    this.#factories.set(key, factory);
  }

  create<T>(key: ExtensionKey<T>, subject: S): T | undefined {
    const factory = this.#factories.get(key) as Factory<S, T> | undefined;
    return factory?.(subject);
  }
}

export interface ProductData {
  sku: string;
  name: string;
  priceCents: number;
  weightGrams: number;
  attributes: Readonly<Record<string, string>>;
}

export class Product {
  readonly #cache = new Map<ExtensionKey<unknown>, unknown>();

  constructor(readonly data: ProductData, private readonly registry: ExtensionRegistry<Product>) {}

  get sku(): string { return this.data.sku; }

  getExtension<T>(key: ExtensionKey<T>): T | undefined {
    if (this.#cache.has(key)) return this.#cache.get(key) as T | undefined;
    const extension = this.registry.create(key, this);
    this.#cache.set(key, extension);
    return extension;
  }
}

export const productExtensions = new ExtensionRegistry<Product>();
```

海关团队拥有自己的接口和实现。对于缺少海关所需属性的商品，工厂返回 `undefined`，于是“这件商品无法运往国外”被表达为一个缺失的扩展，而不是一个只填了一半的对象。

```typescript
// Customs module.
export interface CustomsDeclaration {
  hsCode(): string;
  countryOfOrigin(): string;
  declaredValueCents(quantity: number): number;
}

export const Customs = new ExtensionKey<CustomsDeclaration>("customs");

class ProductCustomsDeclaration implements CustomsDeclaration {
  constructor(private readonly product: Product, private readonly hs: string, private readonly origin: string) {}
  hsCode() { return this.hs; }
  countryOfOrigin() { return this.origin; }
  declaredValueCents(quantity: number) { return this.product.data.priceCents * quantity; }
}

productExtensions.register(Customs, (product) => {
  const { hsCode, originCountry } = product.data.attributes;
  return hsCode && originCountry ? new ProductCustomsDeclaration(product, hsCode, originCountry) : undefined;
});

// Subscriptions module.
export interface Subscription {
  billingInterval(): "monthly" | "yearly";
  renewalPriceCents(): number;
}

export const Subscriptions = new ExtensionKey<Subscription>("subscription");

productExtensions.register(Subscriptions, (product) => {
  const interval = product.data.attributes.billingInterval;
  if (interval !== "monthly" && interval !== "yearly") return undefined;
  const discount = interval === "yearly" ? 0.85 : 1;
  return {
    billingInterval: () => interval,
    renewalPriceCents: () => Math.round(product.data.priceCents * discount),
  };
});
```

客户端只请求它们确切需要的东西，并显式地处理缺失：

```typescript
interface InvoiceLine { product: Product; quantity: number }

function buildCommercialInvoice(lines: InvoiceLine[]) {
  return lines.map(({ product, quantity }) => {
    const customs = product.getExtension(Customs);
    if (!customs) throw new Error(`${product.sku} has no customs data and cannot ship internationally`);
    return {
      sku: product.sku,
      hsCode: customs.hsCode(),
      origin: customs.countryOfOrigin(),
      valueCents: customs.declaredValueCents(quantity),
    };
  });
}

const kettle = new Product(
  { sku: "KETTLE-01", name: "Steel kettle", priceCents: 4_999, weightGrams: 1_200,
    attributes: { hsCode: "8516.71", originCountry: "DE" } },
  productExtensions,
);
const coffeeClub = new Product(
  { sku: "COFFEE-CLUB", name: "Coffee of the month", priceCents: 2_400, weightGrams: 500,
    attributes: { billingInterval: "yearly" } },
  productExtensions,
);

console.log(buildCommercialInvoice([{ product: kettle, quantity: 2 }]));
// [{ sku: "KETTLE-01", hsCode: "8516.71", origin: "DE", valueCents: 9998 }]

const renewal = coffeeClub.getExtension(Subscriptions)?.renewalPriceCents();
console.log(renewal); // 2040
console.log(coffeeClub.getExtension(Customs)); // undefined
```

注意那些没有发生的事情：`Product` 从未导入 `CustomsDeclaration` 或 `Subscription`，而第四个团队无需修改商品目录模块，就能加入它自己的键和工厂。

## 何时使用

- 一个被广泛使用的类不断吸引来可选的、特定于某个团队的方法，而你希望这些能力由需要它们的团队来拥有。
- 能力只适用于部分实例，最好建模为“存在或缺失”，而不是可空字段。
- 第三方或插件必须在无法访问你的源代码的情况下，为你的对象增加接口，就像在 IDE 和可扩展的编辑器中那样。
- 能力的集合是开放式的，所以你无法把它们全部列在一个联合类型或一个固定的接口中。
- 你希望客户端依赖于狭窄的、特定于角色的接口，这符合[接口隔离原则](../接口隔离原则/)。

## 何时不使用

- 能力很少，而且稳定。把它们加到类中，或者拆分这个类，让编译器检查每一次调用。
- 每个实例都支持这项能力。那它就属于主体自身的接口，而一个可能失败的查找只会增加噪音。
- 你需要在一个封闭的类集合上增加新的操作。那里[访问者模式](../访问者模式/)更合适。
- 你只想在已有的方法周围增加行为，例如日志或缓存。使用[装饰器模式](../装饰器模式/)或[代理模式](../代理模式/)。
- 这些“扩展”承载着带有自己生命周期的业务状态，例如一个人既是顾客又是员工。[角色对象模式](../角色对象模式/)能更直接地为此建模。
- 你的团队依靠静态分析来找出某项功能的每一处使用。以字符串为键的查找会让“查找引用”失效；如果你无法使用有类型的键，就要三思。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 主体的接口保持小而稳定 | 调用者必须在运行时处理缺失的扩展 |
| 增加新的接口无需编辑主体或其已有的客户端 | 行为分散在各个模块中，这让全貌更难看清 |
| 每个团队拥有自己的能力、代码和测试 | 注册顺序和模块加载成了正确性的一部分 |
| 能力可以取决于实例数据，而不仅仅是类 | 查找和缓存会给每个对象增加少许开销和内存 |
| 客户端只依赖于它们所使用的狭窄接口 | 容易被滥用，把一个清晰的模型变成一袋类型松散的零件 |

核心矛盾在于稳定而小巧的核心与可发现性之间。一个把所有方法都放在身上的类易于阅读、难以修改；一个带有 `getExtension` 的类易于修改、更难阅读，因为“一件商品能做什么？”的答案现在住在一个由许多模块填充的注册表中。使用有类型的键，为每种主体类型只保留一个注册表，并在文档中说明哪些模块注册了哪些键，这样这种灵活性就不会让你失去对系统进行推理的能力。

## 实现要点

- **有类型的键胜过字符串。** Gamma 最初的版本使用字符串名称。在 TypeScript 中，一个带有幻影类型的键对象可以给你一个有类型的结果，并让“查找引用”发挥作用。符号也可以，只要你把它们与一张有类型的查找表配对使用。
- **有意识地决定是否缓存。** 为每个主体缓存一个扩展，成本很低，并能保持标识稳定，但如果主体的数据发生变化，已缓存的扩展可能会过时。要么让主体不可变，要么在变化时让缓存失效。
- **否定的结果也要缓存。** 示例中保存了 `undefined`，这样重复的失败查找就不会再次运行工厂。
- **让注册表保持显式。** 模块级的注册表很方便，但它的行为就像[全局数据](../全局数据/)。像示例那样把注册表传入主体，可以让测试保持隔离：每个测试都可以构建自己的注册表，只包含它需要的扩展。
- **不要让扩展背着主体修改它。** 扩展应当读取主体，或者持有它自己的状态。如果一个扩展需要修改核心数据，就通过主体的公开方法来进行。
- **返回缺失，而不是抛出异常。** “不支持”是一个正常的答复。把异常留给工厂内部真正的故障。
- **测试契约。** 对于每个键，用一个有代表性的主体来测试工厂，包括它什么也不返回的情况。用一个手工构建的、其注册表返回伪扩展的主体来测试客户端。

## 已知应用

- Eclipse 平台的 `IAdaptable` 接口声明了 `getAdapter(Class)`，而它的 `IAdapterManager` 让插件可以为它们并不拥有的类型注册适配器工厂。这就是以类对象作为有类型的键的扩展对象模式。
- Microsoft COM 的 `IUnknown::QueryInterface` 让客户端可以按标识符向任何组件请求另一个接口；它就是密切相关的[扩展接口模式](../扩展接口模式/)形式。
- Robert C. Martin 在 *Agile Software Development, Principles, Patterns, and Practices* 中，与访问者模式及其变体一起介绍了这个模式，并给出了一个完整的示例。

## 相关模式

- [扩展接口模式](../扩展接口模式/)：组件本身导出好几个接口，由客户端在它们之间导航；扩展对象模式则把独立的对象附加到一个已有的类上。
- [角色对象模式](../角色对象模式/)：一种面向领域的特化，其中每个扩展都是一个带有自己状态的角色，在主体的生命周期中被添加和移除。
- [访问者模式](../访问者模式/)：为一个稳定的类层次结构增加操作；扩展对象模式则为一个客户端不断变化的类增加接口。
- [装饰器模式](../装饰器模式/)：在保持同一接口的同时增加行为；扩展对象模式增加的是一个不同的接口。
- [适配器模式](../适配器模式/)：一个具体扩展常常就是一个从主体到客户端所期望接口的适配器。
- [接口隔离原则](../接口隔离原则/)：扩展对象模式是为每个客户端提供一个狭窄接口的方式之一。
- [开闭原则](../开闭原则/)：主体对修改保持封闭，而它的接口集合保持开放。
- [插件模式](../插件模式/)：插件常常以已注册的扩展工厂的形式贡献它们的能力。

## 参考文献与延伸阅读

- Erich Gamma，“Extension Object”，收录于 Robert C. Martin、Dirk Riehle 和 Frank Buschmann（编），*Pattern Languages of Program Design 3*，Addison-Wesley，1998 年。这个模式最初的描述。
- Robert C. Martin，*Agile Software Development, Principles, Patterns, and Practices*，Prentice Hall，2002 年。把扩展对象与访问者、无环访问者和装饰器放在一起讲解。
- Douglas Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。描述了相关的扩展接口模式。
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。关于适配器、装饰器和访问者的背景知识。
- Eclipse 文档，“IAdaptable”。<https://help.eclipse.org/latest/topic/org.eclipse.platform.doc.isv/reference/api/org/eclipse/core/runtime/IAdaptable.html>
- Wikipedia，“Component Object Model”。<https://en.wikipedia.org/wiki/Component_Object_Model>
- Wikipedia，“Expression problem”。阐述了增加操作与增加类型之间的矛盾，扩展对象模式和访问者模式分别从相反的两侧应对这一矛盾。<https://en.wikipedia.org/wiki/Expression_problem>
