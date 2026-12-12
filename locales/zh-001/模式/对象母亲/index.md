---
title: 对象母亲
slug: 对象母亲
category: testing
kind: pattern
summary: 把现成的、有名字的测试对象（例如“一位忠实客户”或“一张逾期发票”）的创建集中到一个每一个测试都可以调用的工厂中。
aliases:
  - 测试对象工厂
  - 夹具工厂
  - Test object factory
  - Fixture factory
tags:
  - test-fixtures
  - test-data
  - unit-testing
  - test-readability
related:
  - 测试数据生成器
  - 新鲜夹具
  - 共享夹具
  - 哑对象
  - 工厂方法模式
  - 生成器模式
  - 四阶段测试
  - 脆弱测试
---
# 对象母亲

## 概要

对象母亲是一个测试辅助工具，通常是一个由工厂函数组成的类或模块，它分发带有好记名称的、完整成形的示例对象：`CustomerMother.loyalCustomer()`、`InvoiceMother.overdueInvoice()`。测试向母亲索要它们所需要的那种对象，而不是逐个字段地构建它。设置缩短了，示例成为团队的一套共享词汇，而对对象构造方式的变更只发生在一个地方，而不是几百个地方。

## 别名

测试对象工厂（test object factory）、夹具工厂（fixture factory）。在 Gerard Meszaros 的词汇中，一个对象母亲是一组用于委托设置的创建方法。Martin Fowler 指出，这个名称是在世纪之交前后的一个 Thoughtworks 项目上被创造出来的。

## 意图

把逼真的测试对象的构造集中到揭示意图的工厂方法之后，使测试保持简短，使用一致的示例，并且不受构造函数和必需字段变更的影响。

## 问题

一个订购平台有一个 `OrderApprovalService`，它根据客户的历史来决定是批准、暂缓还是拒绝一个订单：成为客户多久了、终身消费额、任何逾期的发票以及信用额度。一个 `Customer` 有十五个字段，其中好几个是诸如 `Address` 和 `BillingProfile` 之类的嵌套对象。

第一个测试用二十行构建了一位客户。第二个测试复制了那二十行，并修改了其中两行。到第四十个测试时，在六个文件中，已经有了四十位略有不同的客户，而没有人能一眼看出哪些字段对哪个测试是重要的。然后产品团队把 `taxId` 设为企业客户的必需字段，于是四十个测试无法编译了。修复它们花了一个下午，而在两个地方，有人用一个意外地改变了测试所检查内容的值填充了这个新字段。

这种重复在三个方面造成伤害。测试很长，所以它们的要点被隐藏了。构造知识是分散的，所以每一次模型变更都会波及整个测试套件。而示例是不一致的，所以“一位普通客户”在每一个文件中都意味着不同的东西。

## 背景与制约因素

- **领域对象是丰富的。** 逼真的对象有许多必需的字段和嵌套的部分。
- **大多数测试只关心一两个属性。** 其余的只需要是有效的。
- **构造会随时间变化。** 新的必需字段、重命名的属性和验证规则会定期出现。
- **团队能从共享的示例中受益。** 一组熟悉的角色（“昨天注册的 Nadia”）让测试和对话都变得更快。
- **共享的示例会造成耦合。** 当许多测试依赖于一个预设对象中的确切数据时，改变那些数据是有风险的。
- **变体会成倍增加。** 一个测试所需要的每一个略有不同的对象，都会诱使你再添加一个工厂方法。

## 解决方案

为每一个主要的领域类型创建一个模块或类，它的方法返回代表知名场景的、新的、有效的、完整填充的对象。给每一个方法起一个说明这个对象有什么特别之处、而不是它如何被构建的名称。测试调用母亲，然后如果需要一个小的调整，就调整返回的对象。

参与者有：

- **对象母亲**：工厂，例如 `CustomerMother`，带有诸如 `newCustomer()`、`loyalCustomer()`、`customerWithOverdueInvoice()` 之类的方法。
- **预设对象（人物角色）**：母亲所产生的有名字的示例。Fowler 把它们比作以用户为中心的设计中的人物角色：团队了解他们是谁。
- **测试**：向母亲请求对象，并只陈述对它自己的用例重要的东西。
- **领域类**：其构造被母亲隐藏起来的生产类型。

母亲是一组[工厂方法](https://en.wikipedia.org/wiki/Factory_method_pattern)，而不是一个缓存。每一次调用都返回一个新的对象，所以使用母亲的测试仍然得到一个[新鲜夹具](../新鲜夹具/)，而不是意外地共享一个夹具。

## 结构

```mermaid
classDiagram
    class CustomerMother {
        +newCustomer() Customer
        +loyalCustomer() Customer
        +customerWithOverdueInvoice() Customer
        +businessCustomer() Customer
    }
    class OrderMother {
        +smallOrderFor(customer) Order
        +largeOrderFor(customer) Order
    }
    class Customer
    class Order
    class OrderApprovalServiceTest
    OrderApprovalServiceTest ..> CustomerMother : asks for personas
    OrderApprovalServiceTest ..> OrderMother
    CustomerMother ..> Customer : creates
    OrderMother ..> Order : creates
```

测试依赖于母亲，而母亲依赖于领域构造函数。当一个构造函数发生变化时，只有母亲需要更新。母亲们可以相互调用，所以 `OrderMother.largeOrderFor` 接受一位来自 `CustomerMother` 的客户，而不是自己编造一位。

## 示例

领域类型和被测服务：

```typescript
export interface Address {
  line1: string;
  city: string;
  postalCode: string;
  country: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  kind: "consumer" | "business";
  taxId?: string;
  shippingAddress: Address;
  joinedOn: Date;
  lifetimeSpendCents: number;
  overdueInvoiceCount: number;
  creditLimitCents: number;
}

export interface Order {
  id: string;
  customerId: string;
  totalCents: number;
}

export type Decision = { outcome: "approve" } | { outcome: "hold" | "reject"; reason: string };

export class OrderApprovalService {
  constructor(private readonly today: () => Date) {}

  decide(customer: Customer, order: Order): Decision {
    if (customer.overdueInvoiceCount > 0) return { outcome: "reject", reason: "overdue invoices" };
    if (order.totalCents > customer.creditLimitCents) return { outcome: "hold", reason: "over credit limit" };

    const tenureDays = (this.today().getTime() - customer.joinedOn.getTime()) / 86_400_000;
    const isNew = tenureDays < 30;
    if (isNew && order.totalCents > 50_000) return { outcome: "hold", reason: "large first-month order" };

    return { outcome: "approve" };
  }
}
```

母亲们。每一个方法都返回一个新的对象，建立在一个有效的基线之上，而每一个名称都说明了是什么让这个人物角色有意思。一个共享的时钟让日期保持稳定。

```typescript
export const TEST_TODAY = new Date("2026-09-15T12:00:00Z");
const daysAgo = (n: number) => new Date(TEST_TODAY.getTime() - n * 86_400_000);

let sequence = 0;
const nextId = (prefix: string) => `${prefix}_${++sequence}`;

export const CustomerMother = {
  /** Nadia: an ordinary consumer in good standing who joined about a year ago. */
  regularCustomer(): Customer {
    return {
      id: nextId("cus"),
      name: "Nadia Haddad",
      email: "nadia@example.com",
      kind: "consumer",
      shippingAddress: { line1: "12 Harbour Street", city: "Halifax", postalCode: "B3H 1A1", country: "CA" },
      joinedOn: daysAgo(380),
      lifetimeSpendCents: 120_000,
      overdueInvoiceCount: 0,
      creditLimitCents: 200_000,
    };
  },

  /** Signed up three days ago, no purchase history. */
  newCustomer(): Customer {
    return { ...this.regularCustomer(), name: "Leo Brandt", email: "leo@example.com", joinedOn: daysAgo(3), lifetimeSpendCents: 0 };
  },

  /** Long-standing, high spending, generous limit. */
  loyalCustomer(): Customer {
    return { ...this.regularCustomer(), joinedOn: daysAgo(2_000), lifetimeSpendCents: 4_500_000, creditLimitCents: 1_000_000 };
  },

  customerWithOverdueInvoice(): Customer {
    return { ...this.regularCustomer(), overdueInvoiceCount: 1 };
  },

  businessCustomer(): Customer {
    return { ...this.regularCustomer(), name: "Northwind Traders", kind: "business", taxId: "CA123456789RT0001" };
  },
};

export const OrderMother = {
  smallOrderFor(customer: Customer): Order {
    return { id: nextId("ord"), customerId: customer.id, totalCents: 4_999 };
  },
  largeOrderFor(customer: Customer): Order {
    return { id: nextId("ord"), customerId: customer.id, totalCents: 75_000 };
  },
};
```

测试读起来几乎就像它们所检查的业务规则一样。当一个测试需要一个母亲没有提供的变体时，它调整一个字段并明确地说出来。

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const service = new OrderApprovalService(() => TEST_TODAY);

test("a regular customer's small order is approved", () => {
  const nadia = CustomerMother.regularCustomer();
  assert.deepEqual(service.decide(nadia, OrderMother.smallOrderFor(nadia)), { outcome: "approve" });
});

test("a brand-new customer's large order is held for review", () => {
  const leo = CustomerMother.newCustomer();
  assert.deepEqual(service.decide(leo, OrderMother.largeOrderFor(leo)), { outcome: "hold", reason: "large first-month order" });
});

test("a loyal customer's large order is approved", () => {
  const loyal = CustomerMother.loyalCustomer();
  assert.equal(service.decide(loyal, OrderMother.largeOrderFor(loyal)).outcome, "approve");
});

test("any overdue invoice means rejection, even for small orders", () => {
  const customer = CustomerMother.customerWithOverdueInvoice();
  assert.equal(service.decide(customer, OrderMother.smallOrderFor(customer)).outcome, "reject");
});

test("orders above the credit limit are held", () => {
  const customer = { ...CustomerMother.regularCustomer(), creditLimitCents: 10_000 }; // tweak: tight limit
  const order = { ...OrderMother.smallOrderFor(customer), totalCents: 12_000 };
  assert.deepEqual(service.decide(customer, order), { outcome: "hold", reason: "over credit limit" });
});
```

当业务方把 `taxId` 设为企业客户的必需字段时，只有 `businessCustomer()` 需要改变。当 `Customer` 获得一个必需的 `preferredLanguage` 字段时，只有 `regularCustomer()` 需要改变，而其他每一个人物角色都会继承这个更新。

不过，要注意最后一个测试。它的调整是在一个预设对象之上使用展开语法。这样可以工作，但如果许多测试需要许多变体，母亲要么会长出几十个几乎重复的方法（`regularCustomerWithLowLimit`、`regularCustomerInGermany`、`newBusinessCustomerWithLowLimit`），要么测试会堆积起临时的调整。那就是一个[测试数据生成器](../测试数据生成器/)更合适的时候：`aCustomer().joinedDaysAgo(3).withCreditLimit(10_000).build()`。许多团队把两者结合起来，让母亲的方法返回预先配置好的构建器。

## 何时使用

- 好几个文件中的许多测试需要相似的、有效的领域对象。
- 构造一个有效的对象需要不止几行代码，或者需要嵌套的对象。
- 领域中有团队会谈论的、自然的、反复出现的场景：新客户、忠实客户、逾期账户、企业账户。
- 构造函数或必需字段经常变化，而你希望在一个地方吸收那些变化。
- 你希望测试读起来像业务规则，用设置来说明涉及的是哪一种对象，而不是它是如何被构建的。

## 何时不使用

- 每一个测试需要一种不同的属性组合。一个[测试数据生成器](../测试数据生成器/)能够处理组合式的变化，而不会让方法数量爆炸。
- 对象很简单，例如一个小的值对象。测试中的一个字面量比去调用一个辅助工具更清晰。
- 参数与测试无关。传入一个[哑对象](../哑对象/)，而不是一个其细节会招致误读的完整填充的人物角色。
- 测试的断言依赖于隐藏在母亲内部的细节（一个特定的信用额度、一个特定的注册日期）。要么在测试中陈述那些细节，要么使用一个构建器，否则测试会变成一个有着“神秘”前置条件的晦涩测试。
- 母亲会把同一个实例分发给每一个调用者。那会把它变成一个可变的[共享夹具](../共享夹具/)；改为让它返回新的对象。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 简短的、可读的测试设置 | 测试与预设对象中的确切数据耦合在一起 |
| 只需在一个地方吸收构造函数和验证的变更 | 母亲往往会积累许多几乎重复的方法 |
| 团队共享的、一致的、好记的示例 | 重要的值隐藏在母亲之内，不在读者的视线之内 |
| 默认产生有效的对象，减少了无效夹具的缺陷 | 临时地调整预设对象会重新引入分散的设置 |
| 易于在一个现有的测试套件中逐步采用 | 改变一个常用的人物角色可能会破坏许多无关的测试 |

核心矛盾在于便利与明确之间。母亲通过隐藏细节让设置变得毫不费力，而当被隐藏的细节恰恰是一个测试所依赖的那些时，这正是问题所在。让母亲的人物角色保持稳定而平淡，把断言所依赖的任何值都放在测试本身之中，并在变化增多时转向构建器。Fowler 关于调整一个现有的预设对象而不是添加一个新对象的建议，让角色阵容保持小而熟悉，而这种熟悉正是这个模式的价值的很大一部分。

## 实现要点

- **每次都返回新的对象。** 一个缓存实例的母亲会在测试之间共享可变状态。
- **按人物角色的特别之处给它们命名。** `customerWithOverdueInvoice` 胜过 `customer3`。人物角色的名字（Nadia、Leo）在对话中有帮助，但方法名称仍然应当说明场景。
- **从一个基线构建变体。** 从 `regularCustomer()` 派生出每一个人物角色，使一个新的必需字段只需添加一次。
- **让断言中的值变得明确。** 如果一个测试检查税额是总额的 20%，就在测试中设置总额，即使母亲本来会提供一个。
- **固定时间和身份。** 使用一个固定的“今天”和确定性的 ID，使人物角色的年龄和标识符不会在运行之间漂移。
- **每个聚合一个母亲。** `CustomerMother`、`OrderMother`、`InvoiceMother`。让它们相互调用，以构建一致的对象图。
- **升级到构建器。** 当一个母亲需要为许多字段提供参数时，把那些方法转换为构建器预设：`CustomerMother.loyal()` 返回一个你可以在 `build()` 之前进行调整的构建器。

## 已知应用

- Peter Schuh 和 Stephanie Punke 在 XP Universe 2001 的一篇论文中根据项目经验描述了这个模式。
- Ruby 的 factory_bot（前身为 factory_girl）使用扮演对象母亲角色的具名工厂和特征，并结合了构建器风格的覆盖。
- Python 的 factory_boy 以及诸如 Fishery 之类的 JavaScript 库提供了融合了对象母亲和构建器思想的声明式工厂。
- Rails 的 YAML 夹具以同样的人物角色精神给记录起好记的名字（`users(:david)`），不过它是一个共享的、由数据库支持的夹具，而不是新的对象。

## 相关模式

- [测试数据生成器](../测试数据生成器/)：主要的替代方案，用流式覆盖来处理变化；常常与母亲结合使用。
- [新鲜夹具](../新鲜夹具/)：母亲是一种用于构建新鲜夹具的委托设置工具。
- [共享夹具](../共享夹具/)：如果一个母亲缓存实例，它就会变成这个；要避免这样。
- [哑对象](../哑对象/)：当一个参数无关紧要时的正确选择，而不是一个完整的人物角色。
- [工厂方法模式](../工厂方法模式/)：母亲应用于测试数据的那个创建型思想。
- [生成器模式](../生成器模式/)：测试数据构建器背后的创建型模式。
- [四阶段测试](../四阶段测试/)：母亲缩短了设置阶段。
- [脆弱测试](../脆弱测试/)：当许多测试依赖于预设对象的确切内容时的风险。

## 参考文献与延伸阅读

- Peter Schuh 和 Stephanie Punke，“ObjectMother: Easing Test Object Creation in XP”，XP Universe，2001 年。
- Martin Fowler，“ObjectMother”，martinfowler.com，2006 年。<https://martinfowler.com/bliki/ObjectMother.html>
- Gerard Meszaros，*xUnit Test Patterns: Refactoring Test Code*，Addison-Wesley，2007 年。涵盖了创建方法和委托设置。<https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros，“Creation Method”，xunitpatterns.com。<http://xunitpatterns.com/Creation%20Method.html>
- Nat Pryce，“Test Data Builders: an alternative to the Object Mother pattern”，natpryce.com，2007 年。
- Steve Freeman 和 Nat Pryce，*Growing Object-Oriented Software, Guided by Tests*，Addison-Wesley，2009 年，第 22 章，“Constructing Complex Test Data”。<http://www.growing-object-oriented-software.com/>
- Martin Fowler，“TestDouble”，martinfowler.com，2006 年。<https://martinfowler.com/bliki/TestDouble.html>
- Microsoft，“Unit testing best practices for .NET”，Microsoft Learn。<https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices>
