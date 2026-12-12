---
title: 测试数据生成器
slug: 测试数据生成器
category: testing
kind: pattern
summary: 通过一个提供安全默认值的小型构建器来构建测试所需要的对象，使每一个测试只陈述对它重要的那些值。
aliases:
  - 测试构建器
  - Builder for tests
  - Test Builder
tags:
  - test-data
  - unit-testing
  - readability
  - maintainability
related:
  - 对象母亲
  - 生成器模式
  - 流式接口
  - 不可变对象
  - 四阶段测试
  - 新鲜夹具
  - 自定义断言
  - 参数化测试
---
# 测试数据生成器

## 概要

测试数据生成器是一个小的类（或函数），它知道如何从合理的默认值开始，制作一个领域对象的有效实例。一个测试向构建器请求一个对象，并只覆盖对被测试的行为重要的那些字段，所以测试读起来就是关于这个用例有什么特别之处的陈述。当领域对象的构造函数发生变化时，你只需修复一个构建器，而不是几百个测试。

## 别名

测试构建器（test builder、builder for tests）。Nat Pryce 在 2007 年的一篇文章中引入了这个名称，把它作为[对象母亲](../对象母亲/)的一种替代方案提出，而这个模式通过 Steve Freeman 和 Nat Pryce 的书 *Growing Object-Oriented Software, Guided by Tests* 而广为人知。

## 意图

通过把“我如何构建这个类型的一个有效对象”（在构建器中只写一次）与“这个测试所需要的对象有什么不同”（在每一个测试中编写）分离开来，让测试设置变得简短、揭示意图并且能够抵御变化。

## 问题

设想一个网上商店的订单服务。一个 `Order` 持有一位客户、一个配送地址、一个以美分计价的订单行列表、一种货币、一个状态以及一个创建时间戳。构造函数会验证这一切：货币必须与每一个订单行相匹配，数量必须是正数，而地址必须有一个邮政编码。这是好的生产代码。它也是对每一个测试征收的一项税。

一个针对“超过 100 美元的订单免运费”的测试必须构建一个完整的、有效的订单。所以它要写出一位带有电子邮件的客户、一个带有街道、城市和邮政编码的地址、两个带有 SKU 和数量的订单行、一种货币、一个状态和一个日期。三十行设置围绕着一个有意思的事实：小计超过了 100 美元。读者必须扫视所有三十行才能找到它，并且无法分辨其他的值中哪些是有意为之的，哪些只是填充物。

现在把这乘以接触订单的两百个测试。当团队添加了一个必需的 `channel` 字段（“web”、“mobile”、“store”）时，这些测试中的每一个都无法编译了。它们中的大多数根本不关心渠道。这就是 Nat Pryce 所描述的脆弱性：在测试之间重复的设置代码把每一个测试都与构造函数的形状耦合在一起。

一个常见的初步修复是一个诸如 `createOrder()` 之类的[测试工具方法](http://xunitpatterns.com/Test%20Utility%20Method.html)，或者一个带有具名工厂方法的对象母亲：`TestOrders.freeShippingOrder()`、`TestOrders.canceledByCustomerOrder()`。这些会有所帮助，但有意思的值的每一种新组合都需要一个新的方法，而这些方法隐藏了是哪些值让这个对象变得特别。六个月之后，对象母亲有了四十个几乎重复的方法，而没有人敢去修改其中任何一个。

## 背景与制约因素

- **领域对象在构造时就应当是有效的。** 你不希望仅仅为了让测试变得更容易就放松生产构造函数。
- **测试应当只说重要的东西。** 设置中无关的细节会隐藏预期结果的原因；Gerard Meszaros 称之为晦涩测试（Obscure Test）。
- **设置必须易于改变。** 一次构造函数的变更不应当波及每一个测试文件。
- **每一个测试想要的是一个略有不同的对象。** 固定的、具名的示例无法随着组合的数量而扩展。
- **测试必须保持独立。** 共享的、可变的测试对象会让一个测试的变更泄漏到另一个测试中。
- **默认值可能会撒谎。** 如果一个默认值悄悄地对一个测试很重要，那么这个测试就是因为一个没有人写下来的原因而通过的。

## 解决方案

为测试经常构建的每一个领域类型编写一个具有三个特性的构建器。

1. **每一个字段都有一个安全的默认值。** 一个新的、没有任何覆盖的构建器会产生一个有效的、平淡无奇的对象：一位看起来真实的客户、一个订单行、一种普通的货币。
2. **每一个字段都可以用一个揭示意图的方法进行覆盖。** `withShippingCountry("CA")`、`withLines(...)`、`placedAt(date)`。这些方法构成了一个小的[流式接口](../流式接口/)，读起来就像对这个对象的描述。
3. **`build()` 调用真实的构造函数或工厂。** 构建器从不绕过验证，所以测试无法创建生产代码永远无法创建的对象。

参与者有：

- **产品**：正在被构造的领域对象，例如 `Order`。
- **测试数据生成器**：持有每一个字段的当前值，从默认值开始，并暴露 `with...` 方法和 `build()`。
- **嵌套的构建器**：各个部分（客户、地址、订单行）的构建器，父构建器把它们用于自己的默认值，而测试可以把它们传入。
- **入口函数**：诸如 `anOrder()` 和 `aCustomer()` 之类的简短函数，它们创建一个构建器，并让测试代码读起来很自然。

构建器可以组合。一个订单构建器的默认客户来自 `aCustomer().build()`，而一个关心客户的测试会传入 `aCustomer().withLoyaltyTier("gold")`。这个测试仍然对地址、SKU 或时间戳只字未提。

让构建器不可变，或者至少让每一个 `with...` 方法返回一份新的副本。这样一个测试就可以从一个共同的基础派生出变体（`const base = anOrder().inCurrency("EUR")`），而不会让一个变体泄漏到另一个变体中，这在你把构建器与[参数化测试](../参数化测试/)结合使用时很重要。

它与相邻模式的区别：

- 四人帮的[生成器模式](../生成器模式/)把一个复杂对象的构造与它的表示分离开来，常常是为了在生产代码中一步一步地构建对象。一个测试数据生成器借用了它的形状，但它的目的在于默认值：它的存在是为了让测试可以省略一些东西。
- 一个[对象母亲](../对象母亲/)分发具名的、现成的示例。一个测试数据生成器分发的是一个起点，加上改变它的手段。两者可以很好地结合：一个对象母亲的方法可以是对一个带有少量覆盖的构建器的一行包装。

## 结构

```mermaid
classDiagram
    class Test
    class OrderBuilder {
        -customer: CustomerBuilder
        -lines: OrderLineBuilder[]
        -currency: Currency
        +withCustomer(b) OrderBuilder
        +withLines(...b) OrderBuilder
        +inCurrency(c) OrderBuilder
        +build() Order
    }
    class CustomerBuilder {
        +withEmail(e) CustomerBuilder
        +build() Customer
    }
    class OrderLineBuilder {
        +withSku(s) OrderLineBuilder
        +withUnitPrice(c) OrderLineBuilder
        +build() OrderLine
    }
    class Order
    Test --> OrderBuilder : anOrder().with...()
    OrderBuilder --> CustomerBuilder : default and override
    OrderBuilder --> OrderLineBuilder : default and override
    OrderBuilder ..> Order : build() via real constructor
```

测试从 `anOrder()` 开始，覆盖它所关心的东西，然后调用 `build()`。订单构建器持有的是嵌套的构建器而不是已完成的部分，所以它可以在任何覆盖（例如一种货币）被应用之后再晚一些构建它们。只有 `build()` 会接触真实的构造函数，这让所有的验证都保持有效。

## 示例

下面的领域代码是普通的生产 TypeScript：一个带有验证工厂和一条配送规则的 `Order`。

```typescript
// domain/order.ts
export type Currency = "USD" | "EUR" | "CAD";

export interface Address {
  readonly street: string;
  readonly city: string;
  readonly postalCode: string;
  readonly country: string;
}

export interface Customer {
  readonly id: string;
  readonly email: string;
  readonly loyaltyTier: "standard" | "gold";
}

export interface OrderLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
  readonly currency: Currency;
}

export class Order {
  private constructor(
    readonly id: string,
    readonly customer: Customer,
    readonly shippingAddress: Address,
    readonly lines: readonly OrderLine[],
    readonly currency: Currency,
    readonly placedAt: Date,
  ) {}

  static create(props: {
    id: string;
    customer: Customer;
    shippingAddress: Address;
    lines: readonly OrderLine[];
    currency: Currency;
    placedAt: Date;
  }): Order {
    if (props.lines.length === 0) throw new Error("An order needs at least one line");
    for (const line of props.lines) {
      if (line.quantity <= 0) throw new Error(`Invalid quantity for ${line.sku}`);
      if (line.currency !== props.currency) throw new Error(`Currency mismatch on ${line.sku}`);
    }
    if (!props.shippingAddress.postalCode) throw new Error("Postal code is required");
    return new Order(props.id, props.customer, props.shippingAddress, props.lines,
      props.currency, props.placedAt);
  }

  get subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
}

export function shippingCostCents(order: Order): number {
  if (order.shippingAddress.country !== "US") return 2_500;
  if (order.customer.loyaltyTier === "gold") return 0;
  return order.subtotalCents >= 10_000 ? 0 : 799;
}
```

构建器与测试放在一起。每一个 `with...` 方法都返回一个新的构建器，所以一个构建器值可以被安全地共享和扩展。

```typescript
// test/builders.ts
import { Order, type Address, type Currency, type Customer, type OrderLine } from "../domain/order";

let nextId = 1;
const uniqueId = (prefix: string) => `${prefix}-${nextId++}`;

export class CustomerBuilder {
  private constructor(private readonly props: Customer) {}
  static default(): CustomerBuilder {
    return new CustomerBuilder({ id: uniqueId("cust"), email: "pat@example.com", loyaltyTier: "standard" });
  }
  withEmail(email: string) { return new CustomerBuilder({ ...this.props, email }); }
  withLoyaltyTier(loyaltyTier: Customer["loyaltyTier"]) {
    return new CustomerBuilder({ ...this.props, loyaltyTier });
  }
  build(): Customer { return { ...this.props }; }
}

export class OrderLineBuilder {
  private constructor(private readonly props: Omit<OrderLine, "currency">) {}
  static default(): OrderLineBuilder {
    return new OrderLineBuilder({ sku: "SKU-MUG-01", quantity: 1, unitPriceCents: 1_500 });
  }
  withSku(sku: string) { return new OrderLineBuilder({ ...this.props, sku }); }
  withQuantity(quantity: number) { return new OrderLineBuilder({ ...this.props, quantity }); }
  withUnitPrice(unitPriceCents: number) { return new OrderLineBuilder({ ...this.props, unitPriceCents }); }
  // The order decides the currency, so lines always match unless a test says otherwise.
  build(currency: Currency): OrderLine { return { ...this.props, currency }; }
}

interface OrderDraft {
  id: string;
  customer: CustomerBuilder;
  shippingAddress: Address;
  lines: readonly OrderLineBuilder[];
  currency: Currency;
  placedAt: Date;
}

export class OrderBuilder {
  private constructor(private readonly draft: OrderDraft) {}

  static default(): OrderBuilder {
    return new OrderBuilder({
      id: uniqueId("ord"),
      customer: CustomerBuilder.default(),
      shippingAddress: { street: "1 Main St", city: "Springfield", postalCode: "12345", country: "US" },
      lines: [OrderLineBuilder.default()],
      currency: "USD",
      placedAt: new Date("2026-03-01T10:00:00Z"),
    });
  }

  private with(changes: Partial<OrderDraft>) { return new OrderBuilder({ ...this.draft, ...changes }); }

  withCustomer(customer: CustomerBuilder) { return this.with({ customer }); }
  withLines(...lines: OrderLineBuilder[]) { return this.with({ lines }); }
  inCurrency(currency: Currency) { return this.with({ currency }); }
  placedAt(placedAt: Date) { return this.with({ placedAt }); }
  shippingTo(country: string) {
    return this.with({ shippingAddress: { ...this.draft.shippingAddress, country } });
  }
  withSubtotal(cents: number) { return this.withLines(aLine().withUnitPrice(cents)); }

  build(): Order {
    const d = this.draft;
    return Order.create({
      id: d.id,
      customer: d.customer.build(),
      shippingAddress: d.shippingAddress,
      lines: d.lines.map((l) => l.build(d.currency)),
      currency: d.currency,
      placedAt: d.placedAt,
    });
  }
}

export const anOrder = () => OrderBuilder.default();
export const aCustomer = () => CustomerBuilder.default();
export const aLine = () => OrderLineBuilder.default();
```

现在每一个测试只陈述驱动它的结果的那个事实。

```typescript
// test/shipping.test.ts
import { describe, expect, it } from "vitest";
import { shippingCostCents } from "../domain/order";
import { aCustomer, aLine, anOrder } from "./builders";

describe("shipping cost", () => {
  it("is free for domestic orders of $100 or more", () => {
    const order = anOrder().withSubtotal(10_000).build();
    expect(shippingCostCents(order)).toBe(0);
  });

  it("charges standard shipping just under the threshold", () => {
    const order = anOrder().withSubtotal(9_999).build();
    expect(shippingCostCents(order)).toBe(799);
  });

  it("is free for gold customers regardless of subtotal", () => {
    const order = anOrder()
      .withCustomer(aCustomer().withLoyaltyTier("gold"))
      .withSubtotal(500)
      .build();
    expect(shippingCostCents(order)).toBe(0);
  });

  it("charges a flat international rate even for large orders", () => {
    const order = anOrder().shippingTo("CA").withSubtotal(50_000).build();
    expect(shippingCostCents(order)).toBe(2_500);
  });

  it("rejects lines with a non-positive quantity", () => {
    const draft = anOrder().withLines(aLine().withSku("SKU-PEN-02").withQuantity(0));
    expect(() => draft.build()).toThrow("Invalid quantity for SKU-PEN-02");
  });
});
```

当团队后来给 `Order.create` 添加了一个必需的 `channel` 字段时，变更只落在一个地方：`OrderBuilder.default()` 增加了 `channel: "web"`，再加上一个供少数关心它的测试使用的 `viaChannel()` 方法。上面的五个测试不需要改变。

## 何时使用

- 领域对象有好几个必需的字段、嵌套的值对象，或者让它们创建起来很乏味的验证。
- 许多测试构建同一个类型的变体，每一个测试关心的是一个不同的字段。
- 构造函数或必需字段经常变化，而你已经厌倦了每次变更都要修复几十个测试。
- 你的对象母亲已经长成了一长串几乎重复的工厂方法。
- 你希望测试同时充当文档：设置的那一行读起来应当就是预期结果的原因。

## 何时不使用

- 类型是一个只有两三个字段的简单值；一次构造函数调用或一个对象字面量已经很清晰了。
- 只有一两个测试会构建这个对象。为它们构建一个构建器是投机性的基础设施。
- 测试关注的是构造函数的验证本身；直接调用构造函数，使参数清晰可见。
- 你的语言提供了已经能带来同样效果的具名参数和默认参数，并且对象没有嵌套。（对于扁平的数据，在一个 `defaults` 对象之上使用展开语法的 TypeScript 对象字面量可能就足够了。）
- 你需要用于负载测试或集成测试的大型逼真数据集；一个数据生成器或夹具文件比手写的构建器更合适。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 测试只展示对它们重要的值 | 每一个重要的领域类型都要多编写和维护一个类 |
| 构造函数的变更只需在一个构建器中修复 | 默认值可能会隐藏一个测试悄悄依赖的值 |
| 可组合：嵌套的构建器覆盖了对象图 | 构建器可能会演变为一个平行的、仅供测试使用的领域模型 |
| 通过 `build()` 让生产验证保持有效 | 流式链会招致过度使用，长链会再次让意图变得模糊 |
| 不可变的构建器让共享的基础和变体变得安全 | 唯一 ID 和时钟的默认值需要小心处理，以保持测试的确定性 |

核心矛盾在于简短与明确之间。默认值让测试变得简短，而简短的测试更容易阅读，但每一个默认值都是一个测试没有陈述的值。如果一个测试只是因为默认货币是 USD 才通过的，那么这种依赖就是不可见的。解决它的规则是：一个测试必须明确地设置它的断言所依赖的每一个值，即使它等于默认值。`anOrder().shippingTo("US").withSubtotal(10_000)` 只长了几个字符，却陈述了结果的全部原因。有意地让默认值保持平淡，使它们永远不会意外地触发特殊情况。

## 实现要点

- **优先使用不可变的构建器。** 一个其 `with...` 方法修改 `this` 的构建器更容易编写，但在测试之间（或在一个参数化测试的用例之间）共享它会导致依赖于顺序的失败。
- **按照领域来命名方法。** `shippingTo("CA")` 和 `withSubtotal(...)` 比 `setAddressCountry` 说明得更多。一次设置好几个字段的更高层次的方法是没有问题的，只要它们的名称说明了意图。
- **让 `build()` 经过真实的工厂。** 如果测试需要无效的对象来测试拒绝，就构建无效的输入数据，而不是一个无效的领域对象。
- **让默认值保持有效和平淡无奇。** 一个会触发特殊情况的默认值（一位金卡客户、一个国外地址）会让无关的测试因为错误的原因而通过。
- **让生成的值保持确定。** 对 ID 使用计数器而不是随机值，使用固定的日期而不是 `new Date()`，使失败可以重现。
- **如果有很多，就生成它们。** 对于大型模型，库和代码生成器可以从类型中生成构建器，但手写的构建器能给你更好的领域词汇。从你最常构建的五个类型开始手写。
- **与自定义断言搭配使用。** 构建器缩短了“准备”步骤；一个[自定义断言](../自定义断言/)缩短了“断言”步骤。两者结合，让[四阶段测试](../四阶段测试/)只剩下那些有意思的行。
- **每个测试新的对象。** 构建器天然地支持[新鲜夹具](../新鲜夹具/)，因为每一次 `build()` 都返回一个新的对象图。

## 已知应用

- *Growing Object-Oriented Software, Guided by Tests* 在它的实例中通篇使用测试数据生成器，并在关于测试数据的一章中专门介绍了这个模式。
- 诸如 Lombok（带有 `toBuilder` 的 `@Builder`）和 Immutables 之类的 Java 库会生成构建器类，团队把它们用作测试构建器的基础。
- 在 .NET 生态系统中，AutoFixture 通过为任何类型生成匿名值来自动完成“有效默认值”的部分，并支持按测试进行定制。
- 在 JavaScript 和 TypeScript 中，诸如 Fishery 和 factory.ts 之类的工厂库为测试数据提供了默认值加覆盖的风格。

## 相关模式

- [对象母亲](../对象母亲/)：具名的、预先构建的测试对象；当变体成倍增加时，构建器会取代它或为它提供动力。
- [生成器模式](../生成器模式/)：测试数据生成器为了不同的目的而借用了其形状的那个创建型模式。
- [流式接口](../流式接口/)：大多数测试构建器所使用的链式的、可读的 API 风格。
- [不可变对象](../不可变对象/)：不可变的构建器和产品防止共享的测试数据在测试之间泄漏。
- [四阶段测试](../四阶段测试/)：构建器把设置阶段缩减到它的要点。
- [新鲜夹具](../新鲜夹具/)：构建器让为每一个测试制作一个新的、独立的夹具变得廉价。
- [自定义断言](../自定义断言/)：用于验证阶段的对应技术。
- [参数化测试](../参数化测试/)：表格的行常常持有构建器覆盖，而不是完整的对象。

## 参考文献与延伸阅读

- Nat Pryce，“Test Data Builders: an alternative to the Object Mother pattern”，*Mistaeks I Hav Made*（博客），2007 年。<http://natpryce.com/articles/000714.html>
- Steve Freeman 和 Nat Pryce，*Growing Object-Oriented Software, Guided by Tests*，Addison-Wesley，2009 年。<http://www.growing-object-oriented-software.com/>
- Gerard Meszaros，*xUnit Test Patterns: Refactoring Test Code*，Addison-Wesley，2007 年。参见 Creation Method 和 Obscure Test。<http://xunitpatterns.com/Creation%20Method.html>
- Martin Fowler，“ObjectMother”，martinfowler.com，2006 年。<https://martinfowler.com/bliki/ObjectMother.html>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。原始的 Builder 模式。
- Vladimir Khorikov，*Unit Testing: Principles, Practices, and Patterns*，Manning，2020 年。<https://www.manning.com/books/unit-testing>
- Wikipedia，“Builder pattern”。<https://en.wikipedia.org/wiki/Builder_pattern>
- Wikipedia，“Test fixture”。<https://en.wikipedia.org/wiki/Test_fixture>
