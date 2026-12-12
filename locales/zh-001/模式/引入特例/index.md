---
title: 引入特例
slug: 引入特例
category: refactorings
kind: refactoring
summary: 用一个以约定的默认行为回答同样问题的特例对象，取代对某个特定值（例如一位缺失或未知的客户）的重复检查。
aliases:
  - 引入特例
  - 引入 Null 对象
  - Introduce Null Object
tags:
  - refactoring
  - conditionals
  - null-handling
  - polymorphism
related:
  - 特例
  - 空对象模式
  - 引入空对象
  - 以多态取代条件表达式
  - 重复代码
  - 函数组合成类
  - 重复的-switch
  - 里氏替换原则
---
# 引入特例

## 概要

引入特例找出那些一次又一次地检查某个特定值（通常是 `null`、`undefined`，或者一个诸如 `"unknown"` 之类的哨兵值）、然后每一次都做同样的回退处理的代码。它用一个特例对象取代那个值，这个特例对象有着与真实事物相同的接口，并自己返回回退行为。调用方不再进行检查，而只是调用方法。Martin Fowler 在 *Refactoring* 第 2 版中给了它这个名称；在第 1 版中，它是范围更窄的 Introduce Null Object（引入 Null 对象）。

## 动机

设想一家允许人们以访客身份结账的商店。来自访客的订单没有客户记录，所以 `order.customer` 是 `null`。现在每一段触及客户的代码都以同样的方式开头：如果没有客户，收据就打印“访客”；会员积分模块返回零积分；折扣模块跳过会员折扣；邮件模块跳过营销邮件。这些检查中的每一项都很小、很显而易见。它们合在一起，就是内含一项隐藏政策的[重复代码](../重复代码/)。如果业务部门决定访客应该得到一份欢迎折扣，你就必须找到每一个 `if (customer === null)`，并决定哪些是相关的。

更糟糕的是，每一个新的调用方都必须记得这项检查。忘记一次，你就会得到 `TypeError: Cannot read properties of null`，也就是 Tony Hoare 在回顾自己发明[空引用](https://en.wikipedia.org/wiki/Null_pointer)时称之为他的“十亿美元错误”的那种错误。

一个特例对象把重复的政策变成了数据。你创建一个 `GuestCustomer`，它对 `displayName` 回答“访客”，对 `loyaltyPoints` 回答 0，对 `acceptsMarketing` 回答 `false`。订单总是有一位客户；有时那位客户就是访客。不关心这种区别的代码不再进行检查。关心它的代码显式地询问 `customer.isGuest`，这读起来是一个领域问题，而不是一次空值检查。

Fowler 把结果描述为 *Patterns of Enterprise Application Architecture* 中的[特例](../特例/)模式，而[空对象模式](../空对象模式/)模式（由 Bobby Woolf 撰写）是最著名的例子：一个针对“什么都没有”的特例，它的方法什么都不做。引入特例是让你从现有的代码到达那里的重构。模式页面解释的是设计；这个页面解释的是步骤。

## 做法

Fowler 的做法适用于类、对象字面量和经过变换的记录。主体是你正在取代其特殊值的那个类型（这里是 `Customer`）。

1. **向主体添加一个特例检查属性**，返回 `false`。例如 `get isGuest() { return false; }`。
2. **创建一个特例类或对象**，它只有那个属性，返回 `true`。
3. **对比较代码应用[提炼函数](../提炼函数/)。** 用对一个函数（例如 `isGuest(customer)`）的调用，取代每一个 `customer === null`（或 `customer.id === "guest"`）。现在关于“特殊”是什么样子的知识位于一个地方。
4. **把特例对象引入代码之中。** 在特殊值被创建或被返回的每一个地方（一次仓储查找、一个解析器、一个默认参数），改为返回特例对象。
5. **修改比较函数的函数体**，让它使用那个属性：`return customer.isGuest;`。
6. **测试。**
7. **把共同的回退行为搬移到特例之上。** 对于每一个其特例分支与其他调用方做着同样事情的客户端，给特例对象一个返回那个答案的方法或属性，并删除那个分支。当回退逻辑分散各处时，[函数组合成类](../函数组合成类/)或[函数组合成变换](../函数组合成变换/)会有帮助。
8. **在调用方仍然需要区分特例的每一个地方，用[内联函数](../内联函数/)内联比较函数**，使它们直接读取 `customer.isGuest`。

那些回退行为与共同行为不同的客户端保留一项显式的检查。那没有问题：特例涵盖了共同的答案，而例外情况依然可见。

## 示例

**之前。** 一家支持访客结账的商店中的一个订单服务。四个模块都在检查缺失的客户。

```typescript
interface CustomerRecord {
  id: string;
  name: string;
  email: string;
  loyaltyPoints: number;
  marketingOptIn: boolean;
}

interface Order {
  id: string;
  totalCents: number;
  customer: CustomerRecord | null;
}

export function receiptGreeting(order: Order): string {
  const name = order.customer === null ? "Guest" : order.customer.name;
  return `Thanks for your order, ${name}!`;
}

export function pointsEarned(order: Order): number {
  if (order.customer === null) return 0;
  return Math.floor(order.totalCents / 100);
}

export function memberDiscountCents(order: Order): number {
  if (order.customer === null) return 0;
  return order.customer.loyaltyPoints >= 1_000 ? Math.round(order.totalCents * 0.05) : 0;
}

export function marketingRecipients(orders: Order[]): string[] {
  return orders
    .filter((o) => o.customer !== null && o.customer.marketingOptIn)
    .map((o) => o.customer!.email);
}
```

最后一个函数中的非空断言 `o.customer!` 是一个暗示，表明空值检查与使用已经彼此偏离了。

**之后。** 一个小小的 `Customer` 类和一个 `GuestCustomer` 特例共享一个接口。

```typescript
class Customer {
  constructor(private readonly record: CustomerRecord) {}

  get isGuest(): boolean {
    return false;
  }
  get name(): string {
    return this.record.name;
  }
  get email(): string | undefined {
    return this.record.email;
  }
  get loyaltyPoints(): number {
    return this.record.loyaltyPoints;
  }
  get acceptsMarketing(): boolean {
    return this.record.marketingOptIn;
  }
  pointsFor(totalCents: number): number {
    return Math.floor(totalCents / 100);
  }
}

class GuestCustomer extends Customer {
  constructor() {
    super({ id: "guest", name: "Guest", email: "", loyaltyPoints: 0, marketingOptIn: false });
  }
  override get isGuest(): boolean {
    return true;
  }
  override get email(): undefined {
    return undefined;
  }
  override pointsFor(): number {
    return 0;
  }
}

const GUEST: Customer = new GuestCustomer();
Object.freeze(GUEST);

interface Order {
  id: string;
  totalCents: number;
  customer: Customer;
}

export function toOrder(row: { id: string; totalCents: number; customer: CustomerRecord | null }): Order {
  return {
    id: row.id,
    totalCents: row.totalCents,
    customer: row.customer === null ? GUEST : new Customer(row.customer),
  };
}
```

`toOrder` 是唯一一个仍然知道访客过去是 `null` 的地方。客户端失去了它们的分支：

```typescript
export function receiptGreeting(order: Order): string {
  return `Thanks for your order, ${order.customer.name}!`;
}

export function pointsEarned(order: Order): number {
  return order.customer.pointsFor(order.totalCents);
}

export function memberDiscountCents(order: Order): number {
  return order.customer.loyaltyPoints >= 1_000 ? Math.round(order.totalCents * 0.05) : 0;
}

export function marketingRecipients(orders: Order[]): string[] {
  return orders
    .filter((o) => o.customer.acceptsMarketing)
    .flatMap((o) => (o.customer.email ? [o.customer.email] : []));
}

const order = toOrder({ id: "ORD-77", totalCents: 4_250, customer: null });
console.log(receiptGreeting(order)); // Thanks for your order, Guest!
console.log(pointsEarned(order)); // 0
```

`memberDiscountCents` 根本不需要任何特殊处理：一位访客的会员积分为零，所以通用规则已经给出了正确的答案。一旦特例携带着合理的值，这种情况就经常发生，而它是这项重构值得进行的最有力的迹象。

### 变体

- **对象字面量。** 如果特例永远不会改变，也不需要带有逻辑的方法，那么一个满足某个接口的冻结的字面量就足够了：`const GUEST: CustomerView = Object.freeze({ isGuest: true, name: "Guest", ... })`。冻结很重要：一个被某个调用方修改了的共享特例，会破坏其他每一个调用方。
- **变换。** 当数据是一条来自 API 或数据库的普通记录时，在边界上的一个变换步骤中丰富它（Fowler 的“函数组合成变换”变体），使下游代码总是看到一条完整的记录。
- **超越 null。** 特殊值可以是任何约定的情况：一位“未知”的客户、一个“未分配”的仓库、一个“空操作”的日志记录器、一个“无限”的配额。重构是一样的。

## 何时使用

- **当许多调用方检查同一个特殊值、然后做同样的事情时。** 那种重复的回退是一项政策，而它属于一个对象。
- **当忘记检查会导致崩溃时。** 用一个对象取代 `null`，会让意外地解引用缺失的情况变得不可能。
- **当回退值确实合理时。** 一位访客确实没有积分，也没有营销许可，所以默认的答案是正确的，而不只是方便的。
- **当你在一个清晰的边界上加载数据时。** 一个仓储、解析器或映射器，自然就是替换为特例的那个单一地方。
- **当特例是一个真实的领域概念时。** “访客”、“未分配”或“散客”都值得在代码中拥有一个名称。

## 何时不使用

- **当调用方的反应各不相同时。** 如果每一个客户端对一个缺失值都做着不同的事情，那么特例就没有可以容纳的共同行为，你只是搬动了检查。
- **当缺失必须被注意到时。** 一个缺失的支付方式应当阻止结账，而不是悄无声息地表现得像一个空的支付方式。把一个真实的错误隐藏在看似合理的默认值之后，是 Null 对象的经典失败。改为大声地失败，参见[快速失败](../快速失败/)。
- **当类型系统已经很好地处理了它时。** 在严格模式的 TypeScript 中，带有可选链（`customer?.name ?? "Guest"`）的 `Customer | undefined` 是清晰的，并且会受到编译器的检查。如果只有两三处这样的检查，这常常就足够了。
- **当特例会违反主体的契约时。** 如果 `GuestCustomer.email` 必须返回一个字符串，而一位访客没有电子邮件地址，那么返回 `""` 就是在对调用方撒谎。让类型保持诚实，就像示例中用 `string | undefined` 所做的那样，或者保留显式的检查。参见[里氏替换原则](../里氏替换原则/)。
- **当数据会被序列化时。** 一个被当作真实客户写回数据库或 API 的特例对象，可能会制造出幽灵记录。在出站的边界上把它转换回 `null`。

## 逆向重构

Fowler 没有命名逆操作。要撤销这项修改，就把特例行为作为显式的检查内联回每一个客户端之中，并再次从边界返回 `null`。当特例积累了如此多的覆写、以至于它不再与主体相似时，或者当缺失需要对类型检查器可见时，这样做。

## 相关模式

- [特例](../特例/)：这项重构所产生的设计模式，来自 Fowler 的 *Patterns of Enterprise Application Architecture*。
- [空对象模式](../空对象模式/)：最常见的特例，一个什么都不做的对象，由 Bobby Woolf 记录。
- [引入空对象](../引入空对象/)：第 1 版中范围更窄的名称，Joshua Kerievsky 在 *Refactoring to Patterns* 中也使用了它。它只处理 `null`；引入特例把它推广到了任何约定的值。
- [以多态取代条件表达式](../以多态取代条件表达式/)：一般性的手法；引入特例把它应用于一个值。
- [重复代码](../重复代码/)：重复的空值检查是它的一种形式。
- [函数组合成类](../函数组合成类/)：帮助把回退行为收集到特例之上。
- [里氏替换原则](../里氏替换原则/)：特例必须遵守主体的契约。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 10 章“Simplifying Conditional Logic”给出了引入特例及其类、字面量和变换的变体。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Introduce Special Case”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/introduceSpecialCase.html>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。特例模式。<https://martinfowler.com/eaaCatalog/specialCase.html>
- Bobby Woolf，“Null Object”，载于 Robert C. Martin、Dirk Riehle 和 Frank Buschmann（编），*Pattern Languages of Program Design 3*，Addison-Wesley，1998 年。
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。引入 Null 对象重构。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版，Addison-Wesley，1999 年。最初的 Introduce Null Object 条目。
- Tony Hoare，“Null References: The Billion Dollar Mistake”，QCon London 演讲，2009 年。
- Wikipedia，“Null object pattern”。<https://en.wikipedia.org/wiki/Null_object_pattern>
