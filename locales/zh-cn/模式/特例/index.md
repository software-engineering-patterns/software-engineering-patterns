---
title: 特例
slug: 特例
category: enterprise-application
kind: pattern
summary: 用一个实现了相同接口并提供合理行为的专属对象来表示一个特定的情形，例如一个缺失的、未知的或已被抹除的客户，使调用者不再需要对它进行检查。
aliases: []
tags:
  - poeaa
  - polymorphism
  - null-handling
  - domain-model
related:
  - 空对象模式
  - 引入特例
  - 引入空对象
  - 选项类型
  - 以多态取代条件表达式
  - 结果类型
  - 领域模型
  - 多态
---
# 特例

## 概要

特例用一个对象取代了一个反复出现的“如果它是那个古怪的情形，就做别的事情”的检查。当一位客户缺失、未知或已被抹除时，查找操作会返回一个 `MissingCustomer` 或 `GuestCustomer`，它实现了正常的客户接口，并用那种情形应有的行为来回答每一个问题。调用者以同样的方式对待每一位客户，而关于每一种古怪情形的知识住在一个类中，而不是住在几十条 `if` 语句中。

## 意图

通过给一个特定的情形它自己的子类型，并带有对该情形而言正确的行为，来消除针对该情形的重复的条件逻辑，使调用者可以依赖于[多态](https://en.wikipedia.org/wiki/Polymorphism_(computer_science))，而不是进行检查。

## 问题

设想一家网上商店的订单流水线。订单引用一位客户，但并不是每一个订单都有一位可用的客户：

- **游客结账**根本没有客户账户，只有一个用于接收收据的电子邮件。
- **已抹除的客户**提出了隐私请求；他们的账户已被删除，但他们的历史订单必须为了会计用途而保留下来。

客户查找返回 `Customer | null`，而每一个消费者都以它自己的方式处理 `null`：

```typescript
const customer = await customers.findById(order.customerId); // Customer | null
const name = customer ? customer.name : "Guest";
const discount = customer?.tier === "gold" ? 0.1 : 0;
const points = customer ? Math.floor(total / 100) : 0;
if (customer?.marketingOptIn) await newsletter.enroll(customer.email);
const receiptTo = customer?.email ?? order.guestEmail; // undefined for erased customers
```

同样的检查出现在结账服务、订单历史页面、发票生成器、积分作业和客服控制台中。它们彼此不一致。历史页面对已抹除的客户显示“游客”，这是错误的，并且让客服人员感到困惑。发票生成器完全忘记了这项检查，每个月都会因为已抹除的客户而崩溃一次。积分作业会给游客奖励积分，因为有人在一个地方写了 `customer?.points ?? 0`，而在另一个地方写了 `customer ? ... : 0`。增加第三种古怪的情形（“客户账户已暂停”）就意味着要找到并编辑每一处这样的检查。

Tony Hoare 把空引用称为他的“十亿美元错误”；这就是它日常的、局部的版本。在这里，[空指针](https://en.wikipedia.org/wiki/Null_pointer)其实并不是问题所在。问题在于，这个特殊情形有行为，而这种行为在每一个调用点都被重新发明了一遍。

## 背景与制约因素

- **这种情形会反复出现。** 许多调用者需要处理同一种不寻常的情况。
- **各处的处理方式大体相同。** “游客没有折扣，也不赚取积分”是一条业务规则，而不是一个由每个界面各自做出的决定。
- **可能有好几种特例**，每一种都有不同的规则：游客仍然有一个收据地址；已抹除的客户则没有。
- **有些调用者确实需要知道。** 客服控制台必须清楚地显示“已抹除”，而少数几个工作流程必须拒绝继续进行。
- **静默的默认值可能会掩盖缺陷。** 一个悄悄地回答“零”的对象，可能会掩盖一个本应大声失败的真实数据问题。
- **类型应当提供帮助。** 在 TypeScript 中，一个可空的返回类型会强制进行检查；一个特例消除了对它们的需要，而这只有在默认行为正确时才是好事。

## 解决方案

为每一种特殊情形创建一个子类（或者同一个接口的另一个实现），并在这种情形出现的地方返回它的一个实例，而不是返回 `null`、一个魔法值或一个错误。每一个特例类都用那种情形应有的行为来回答每一个方法：一个显示名称、一个零折扣、没有营销地址，等等。

参与者有：

- **公共接口**：每一位客户都能做的事情，例如 `displayName()`、`loyaltyDiscountRate()`、`pointsFor(total)`。
- **正常实现**：真正的东西，例如 `RegisteredCustomer`。
- **特例**：每种情形一个类，例如 `GuestCustomer` 和 `ErasedCustomer`，各自有自己的行为。
- **生产者**：决定返回哪一个对象的仓储、工厂或查找器。这是知道如何检测每一种情形的唯一地方。

在 *Patterns of Enterprise Application Architecture*（PoEAA）中，Fowler 把特例描述为一个为特定情形提供特殊行为的子类，并把[空对象模式](../空对象模式/)称为特例的一个特例。两者的区别值得弄清楚：

- 一个**空对象**代表“什么都没有”，并且什么都不做：一个丢弃消息的日志记录器，一个减去零的折扣。通常只有一个，而且它是中性的。
- 一个**特例**代表领域中一种有意义的情况，并做一些专属于它的事情。可能有好几个（缺失、未知、游客、已抹除、已暂停），并且每一个都可能有真实的行为，例如一位游客的收据地址，或者一位已抹除的客户的“前客户”标签。

这个思想比对象还要古老：IEEE 754 浮点运算在 [NaN](https://en.wikipedia.org/wiki/NaN) 和无穷大中有它自己的特例：在算术中流动而不会使其中断的特殊值。

## 结构

```mermaid
classDiagram
    class Customer {
        <<interface>>
        +kind: string
        +displayName() string
        +loyaltyDiscountRate() number
        +pointsFor(totalCents) number
        +receiptAddress() string
        +marketingAddress() string
    }
    class RegisteredCustomer
    class GuestCustomer
    class ErasedCustomer
    class CustomerDirectory {
        +forOrder(order) Promise~Customer~
    }
    Customer <|.. RegisteredCustomer
    Customer <|.. GuestCustomer
    Customer <|.. ErasedCustomer
    CustomerDirectory ..> Customer : always returns one
```

`CustomerDirectory` 是唯一决定适用哪种情形的代码。它从不返回 `null`。每一个调用者都使用 `Customer` 接口来工作，而每一个实现都以它自己的方式来回答。`kind` 属性仍然可供那些必须区分各种情形的少数调用者使用，例如客服控制台。

## 示例

接口和正常实现：

```typescript
export interface Customer {
  readonly kind: "registered" | "guest" | "erased";
  displayName(): string;
  loyaltyDiscountRate(): number;
  pointsFor(totalCents: number): number;
  receiptAddress(): string | undefined;
  marketingAddress(): string | undefined;
}

type Tier = "standard" | "silver" | "gold";
const TIER_DISCOUNT: Record<Tier, number> = { standard: 0, silver: 0.05, gold: 0.1 };

export class RegisteredCustomer implements Customer {
  readonly kind = "registered";

  constructor(
    readonly id: string,
    private readonly name: string,
    private readonly email: string,
    private readonly tier: Tier,
    private readonly marketingOptIn: boolean,
  ) {}

  displayName(): string { return this.name; }
  loyaltyDiscountRate(): number { return TIER_DISCOUNT[this.tier]; }
  pointsFor(totalCents: number): number { return Math.floor(totalCents / 100); }
  receiptAddress(): string { return this.email; }
  marketingAddress(): string | undefined { return this.marketingOptIn ? this.email : undefined; }
}
```

两个特例，各自有自己的规则。游客仍然会收到一张收据；已抹除的客户则得不到任何可能识别出他们身份的东西。已抹除的情形没有状态，所以一个被冻结的实例可以服务于所有人。

```typescript
export class GuestCustomer implements Customer {
  readonly kind = "guest";

  constructor(private readonly checkoutEmail: string) {}

  displayName(): string { return "Guest"; }
  loyaltyDiscountRate(): number { return 0; }      // loyalty requires an account
  pointsFor(): number { return 0; }
  receiptAddress(): string { return this.checkoutEmail; }
  marketingAddress(): undefined { return undefined; } // no consent was ever given
}

export class ErasedCustomer implements Customer {
  static readonly instance: ErasedCustomer = Object.freeze(new ErasedCustomer());
  readonly kind = "erased";

  private constructor() {}

  displayName(): string { return "Former customer"; }
  loyaltyDiscountRate(): number { return 0; }
  pointsFor(): number { return 0; }
  receiptAddress(): undefined { return undefined; }
  marketingAddress(): undefined { return undefined; }
}
```

生产者是检测每一种情形的唯一地方：

```typescript
export interface Order {
  id: string;
  customerId: string | null; // null for guest checkout
  guestEmail: string | null;
  subtotalCents: number;
}

interface CustomerRow { id: string; name: string; email: string; tier: Tier; marketing_opt_in: boolean }
interface CustomerStore { findRow(id: string): Promise<CustomerRow | undefined> }

export class CustomerDirectory {
  constructor(private readonly store: CustomerStore) {}

  async forOrder(order: Order): Promise<Customer> {
    if (order.customerId === null) {
      if (!order.guestEmail) throw new Error(`Guest order ${order.id} has no email; data is corrupt`);
      return new GuestCustomer(order.guestEmail);
    }
    const row = await this.store.findRow(order.customerId);
    if (!row) return ErasedCustomer.instance;
    return new RegisteredCustomer(row.id, row.name, row.email, row.tier, row.marketing_opt_in);
  }
}
```

调用者现在读起来就像它们所实现的业务规则，没有任何针对缺失的检查：

```typescript
interface Mailer { send(to: string, subject: string, body: string): Promise<void> }
interface Newsletter { enroll(email: string): Promise<void> }

interface Confirmation { greeting: string; totalCents: number; pointsEarned: number }

export async function confirmOrder(
  order: Order,
  directory: CustomerDirectory,
  mailer: Mailer,
  newsletter: Newsletter,
): Promise<Confirmation> {
  const customer = await directory.forOrder(order);

  const discountCents = Math.round(order.subtotalCents * customer.loyaltyDiscountRate());
  const totalCents = order.subtotalCents - discountCents;
  const pointsEarned = customer.pointsFor(totalCents);
  const greeting = `Thanks, ${customer.displayName()}!`;

  const receiptTo = customer.receiptAddress();
  if (receiptTo) await mailer.send(receiptTo, `Order ${order.id}`, `${greeting} Total: ${totalCents / 100}`);

  const marketingTo = customer.marketingAddress();
  if (marketingTo) await newsletter.enroll(marketingTo);

  return { greeting, totalCents, pointsEarned };
}
```

还剩下两处检查，针对收据地址和营销地址，而这是诚实的：一个地址确实是可选的数据，所以方法声明为 `string | undefined`，而[选项类型](../选项类型/)的纪律在这里适用。消失的是每一处仅仅为了提供特定于情形的行为而存在的检查。以后增加一个 `SuspendedCustomer` 意味着一个新类以及 `CustomerDirectory` 中的一个新分支；`confirmOrder`、历史页面和发票生成器都不需要改变。

必须区分各种情形的客服控制台使用 `kind` 和一个穷尽的 `switch`，使编译器能标记出任何新的情形：

```typescript
function supportLabel(customer: Customer): string {
  switch (customer.kind) {
    case "registered": return customer.displayName();
    case "guest": return `Guest checkout (receipt to ${customer.receiptAddress()})`;
    case "erased": return "Account erased at customer request";
  }
}
```

## 何时使用

- 许多调用者检查同一种特定情形（缺失、未知、游客、默认、过期），然后做同样的事情。
- 这种情形有有意义的领域行为，例如一个标签、一条价格规则或一项资格决定，而不仅仅是“跳过”。
- 存在好几种不同的特例，每一种都有自己的规则，而针对它们的检查正在蔓延。
- 你希望以后增加新的特例，而无需触及每一个调用者。
- 一次查询必须总是返回某个可用的东西，就像用于显示或报表的查找那样，在那里“未找到”是一种正常的结果。

## 何时不使用

- 缺失是一个调用者必须处理的错误，例如为一位本应存在的客户进行的付款。返回一个无害的替身会掩盖一个缺陷；抛出异常，或者返回一个[结果类型](../结果类型/)。
- 调用者在如何对待这种情形上确实各不相同。那么一个[选项类型](../选项类型/)（或者一个带有严格空值检查的可空类型）会更诚实：它迫使每一个调用者做出决定。
- 只有一两个调用点检查这种情形。一个条件语句比一个类层次结构更简单。
- “合理的默认值”并不是对每一个方法都合理。如果特例的一半方法都抛出“不支持”，这个抽象就是错误的。
- 当特例需要在写操作中冒充一个实体时，例如保存或更新它。特例最适合用于读取和决策，而不是持久化。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 消除了许多调用者之间重复的条件语句 | 可能会把真正的错误隐藏在看似合理的默认值之后 |
| 特定于情形的行为住在每种情形一个的类中 | 更多的类，而且调用者无法一眼看出某种情形是特殊的 |
| 增加新的情形而无需编辑调用者 | 接口上的每一个方法都需要为每一种情形给出一个正确的答案 |
| 调用者读起来就像业务规则，没有防御性的检查 | 身份和相等性需要小心处理：两位游客并不是同一位客户 |
| 在需要区分的地方，与穷尽的类型检查自然地配合 | 调试“为什么折扣是零？”意味着要知道返回的是一个特例 |

核心矛盾在于对调用者的便利与这种情形的可见性之间。一个特例让常见的路径变得整洁，但从设计上说，它让不寻常的情形看起来很正常。当业务对这种情形有一个明确的答案时（游客没有折扣），这恰恰是正确的；而当这种情形标志着一个问题时（一条本应存在却不存在的客户记录），这就是危险的。在领域本身对这种情况有一个名称和规则的地方使用特例，为少数几个必须区分各种情形的地方保留一个 `kind` 或类似的属性，并在缺失需要做出决定的地方继续返回错误或选项类型。

## 实现要点

- **在一个地方检测这种情形。** 创建特例的仓储、查找器或工厂，应当是唯一知道如何识别它的代码。
- **给每一种情形一个领域名称。** `GuestCustomer` 和 `ErasedCustomer` 比 `NullCustomer` 说明了更多的东西。如果你无法用业务语言来命名这种情形，它可能是一个空对象，或者根本就不是一种情形。
- **节制地暴露一个判别属性。** 一个 `kind` 属性（或者 Fowler 的 `isNull` 或 `isUnknown` 查询）让少数必须区分各种情形的调用者能够做到这一点。如果大多数调用者都检查它，这个模式就没有起到作用。
- **共享无状态的实例。** 一个没有字段的特例可以是一个单一的冻结实例，就像 `ErasedCustomer.instance` 那样。
- **小心对待相等性和身份。** 特例通常没有 ID。按客户对订单进行分组的代码，绝不能把所有游客都归并为一位客户。
- **不要把特例当作实体来持久化。** 防止一个 `GuestCustomer` 被传递给一个保存方法，例如只在具体的实体类型上保留写操作。
- **测试每一种情形的每一个方法。** 每一个特例都是接口的一个完整实现；一个缺失的或错误的默认值就是一个业务缺陷。
- **TypeScript 的替代方案。** 借助一个可辨识联合和穷尽的 `switch`，你可以把各种情形保持为普通数据，并把行为放在函数中。这会把条件语句移回函数中，但让它们仍然受到编译器的检查。当每种情形的行为丰富并且不断增长时，选择对象；当情形少而稳定时，选择联合类型。
- **通过重构来实现。** [引入特例](../引入特例/)（Fowler 的《重构》第 2 版）和[引入空对象](../引入空对象/)描述了从分散的检查一步一步走向这个模式的路线，这是对[以多态取代条件表达式](../以多态取代条件表达式/)的一种有针对性的运用。

## 已知应用

- Django 的认证框架在没有人登录时，把 `request.user` 设置为一个 `AnonymousUser` 对象。它以特殊的行为实现了用户接口（例如，`is_authenticated` 为假，并且它没有任何权限），所以视图不需要检查缺失的用户。
- Spring Security 可以为未经认证的请求在安全上下文中填充一个匿名认证令牌，使安全代码总是有一个可以检查的认证对象。
- IEEE 754 浮点运算把 NaN 以及正无穷和负无穷定义为特殊值，它们在计算中传播，而不是使计算中止。
- Java 的 `Collections.emptyList()` 及类似的方法返回共享的、不可变的空集合，使调用者可以进行迭代而无需检查 `null`。

## 相关模式

- [空对象模式](../空对象模式/)：最简单的特例，一个代表缺失的中性的“什么都不做”的替身；特例把它推广到有意义的、可能有多个的情形。
- [引入特例](../引入特例/)：用一个特例对象取代重复检查的重构手法。
- [引入空对象](../引入空对象/)：针对空对象变体的重构手法。
- [选项类型](../选项类型/)：相反的选择，让缺失变得显式，使每一个调用者都必须处理它。
- [结果类型](../结果类型/)：当这个“特例”实际上是一个调用者必须做出反应的失败时使用。
- [以多态取代条件表达式](../以多态取代条件表达式/)：特例针对一个反复出现的条件所应用的一般性技术。
- [多态](../多态/)：把变化的行为分配给那些变化的类型的 GRASP 原则。
- [领域模型](../领域模型/)：特例在一个丰富的领域模型中最有价值，在那里各种情形承载着真实的业务规则。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。最初的目录条目，“Special Case”。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Special Case”，martinfowler.com 上的目录摘要。<https://martinfowler.com/eaaCatalog/specialCase.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。参见“Introduce Special Case”。<https://refactoring.com/catalog/introduceSpecialCase.html>
- Bobby Woolf，“Null Object”，载于 Robert C. Martin、Dirk Riehle 和 Frank Buschmann（编），*Pattern Languages of Program Design 3*，Addison-Wesley，1998 年。
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。参见“Introduce Null Object”。
- Django 文档，“django.contrib.auth”，包括 `AnonymousUser` 对象。<https://docs.djangoproject.com/en/stable/ref/contrib/auth/>
- Spring Security 参考文档，“Anonymous Authentication”。<https://docs.spring.io/spring-security/reference/servlet/authentication/anonymous.html>
- Wikipedia，“Null object pattern”。<https://en.wikipedia.org/wiki/Null_object_pattern>
