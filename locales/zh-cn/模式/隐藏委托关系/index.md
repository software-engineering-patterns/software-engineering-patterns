---
title: 隐藏委托关系
slug: 隐藏委托关系
category: refactorings
kind: refactoring
summary: 当客户端穿过一个对象去调用它所持有的另一个对象上的方法时，在第一个对象上添加一个替它们进行这次调用的方法，使客户端不再依赖于它背后的那个对象。
aliases:
  - 隐藏委托关系
  - 隐藏委托
  - Hide Delegate
tags:
  - refactoring
  - encapsulation
  - coupling
  - law-of-demeter
related:
  - 移除中间人
  - 过长的消息链
  - 中间人
  - 迪米特法则
  - 外观模式
  - 委托
  - 提炼类
  - 告诉而非询问
---
# 隐藏委托关系

## 概要

隐藏委托关系给一个服务对象添加一个简单的委托方法，使客户端可以向服务对象请求某样东西，而不是先向服务对象请求另一个对象，然后再向那个对象请求。一次像 `order.customer.loyaltyTier` 这样的调用变成了 `order.loyaltyTier`。客户端现在只依赖于 `Order`；它们不再需要知道等级是住在一个 `Customer` 之上的。它是治疗[过长的消息链](../过长的消息链/)的标准疗法，也是遵循[迪米特法则](../迪米特法则/)的日常方式。它的逆操作[移除中间人](../移除中间人/)会在转发失控时撤销它。

## 动机

[封装](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming))不只是隐藏字段。它也是隐藏结构：一个对象与哪些对象协作，以及它们是如何连接的。一个写下 `order.customer.loyaltyTier` 的客户端已经得知了三个事实。订单有客户，客户有会员等级，而获取一个订单的等级的方式是通过它的客户。如果其中任何一个事实改变了，这个客户端也要随之改变。

而它们确实会改变。假设业务部门引入了企业账户，在那里会员等级属于公司，而不是个人购买者。现在一个订单的等级是 `order.customer.company?.loyaltyTier ?? order.customer.loyaltyTier`。如果定价、邮件模板和配送模块中的二十个调用点都自行导航这条链，那么二十个都需要那个修改，这就是[霰弹式修改](../霰弹式修改/)。如果它们一直调用的是 `order.loyaltyTier`，那么修改只会发生在一个 getter 之中。

这就是迪米特法则的实际内容，它由 Karl Lieberherr 及其同事于 20 世纪 80 年代末在东北大学提出，常常被概括为“只与你的直接朋友交谈”。一个方法应当调用它自己的对象、它的参数、它创建的对象以及它的直接字段上的方法，而不是那些调用所返回的对象上的方法。属性访问的链条是违反这条规则的可见症状。隐藏委托关系通过让你已经拥有的那个朋友替你进行导航来修复它。

关于数点号，有一句告诫。迪米特法则关乎的是一个方法知道哪些对象，而不是标点符号。`order.customer.loyaltyTier` 和 `const c = order.customer; c.loyaltyTier` 造成了完全相同的依赖，即使后者每一行只有一个点号。为了满足一个代码检查工具而把一条链拆分到多个临时变量之中，什么也没有改变。要问的问题是，这个客户端到底是否应该知道客户的存在，而如果它不应该知道，隐藏委托关系就是诚实的修复。

这项重构还会把你推向[告诉而非询问](../告诉而非询问/)。一旦 `Order` 拥有了“哪个等级适用于这个订单？”这个问题，让 `Order` 拥有依赖于它的那些决定（例如是否免运费）就只差一小步了。

隐藏委托关系并不是一道转发一切的命令。每一个委托方法都是一笔小小的代价，而一个转发几十次调用的类会变成一个[中间人](../中间人/)。Fowler 明确表示，恰当的隐藏程度会随着代码的演化而改变，而你应当根据需要在隐藏委托关系与移除中间人之间来回切换。对于任何一条给定的链，问题在于客户端是否应该知道中间的那个对象。

## 做法

1. **对于客户端通过服务对象调用的受托对象上的每一个方法，在服务对象上创建一个简单的委托方法。** 这个方法询问受托对象并返回它的答案。以客户端想要的东西来为它命名，而不是以到达那里的路径来命名。
2. **调整每一个客户端，让它调用服务对象的新方法。** 每一次修改之后都进行测试。
3. **如果不再有任何客户端需要直接访问受托对象，就移除服务对象上针对受托对象的访问器**，或者收窄它的可见性。在 TypeScript 中，把字段设为 `private` 然后编译，是找出掉队者的一种快速方式。
4. **测试。**

## 示例

一家网上书店为订单和客户建模。客户有一个影响运费和折扣的会员等级，以及一个用于邮件的首选语言区域。

```typescript
type LoyaltyTier = "standard" | "silver" | "gold";

export class Customer {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly email: string,
    readonly loyaltyTier: LoyaltyTier,
    readonly locale: string,
  ) {}
}

export class Order {
  constructor(
    readonly id: string,
    readonly customer: Customer,
    readonly subtotalCents: number,
  ) {}
}

// shipping.ts
export function shippingCents(order: Order): number {
  if (order.customer.loyaltyTier === "gold") return 0;
  return order.subtotalCents >= 3_500 ? 0 : 499;
}

// discounts.ts
export function loyaltyDiscountCents(order: Order): number {
  const rate = order.customer.loyaltyTier === "gold" ? 0.1
    : order.customer.loyaltyTier === "silver" ? 0.05
    : 0;
  return Math.round(order.subtotalCents * rate);
}

// notifications.ts
export function confirmationEmail(order: Order): { to: string; locale: string; subject: string } {
  return {
    to: order.customer.email,
    locale: order.customer.locale,
    subject: `Order ${order.id} confirmed`,
  };
}
```

三个模块从 `Order` 导航到 `Customer`，而会员等级在四个地方被读取。企业账户功能已经在路线图上了。在它到来之前，隐藏受托对象。

**第 1 步：给 Order 添加委托方法。** 并不是每一条链都值得一个委托方法。等级是很可能会改变的那一部分，所以它得到一个 getter。电子邮件和语言区域是关于客户的稳定事实，并且只用于通知；我们稍后再回到它们。

```typescript
export class Order {
  constructor(
    readonly id: string,
    readonly customer: Customer,
    readonly subtotalCents: number,
  ) {}

  get loyaltyTier(): LoyaltyTier {
    return this.customer.loyaltyTier;
  }
}
```

**第 2 步：切换客户端。**

```typescript
// shipping.ts
export function shippingCents(order: Order): number {
  if (order.loyaltyTier === "gold") return 0;
  return order.subtotalCents >= 3_500 ? 0 : 499;
}

// discounts.ts
export function loyaltyDiscountCents(order: Order): number {
  const rate = order.loyaltyTier === "gold" ? 0.1
    : order.loyaltyTier === "silver" ? 0.05
    : 0;
  return Math.round(order.subtotalCents * rate);
}
```

**回报。** 当企业账户到来时，规则在一个地方改变，而运费和折扣完全不需要改变。

```typescript
export class Company {
  constructor(readonly name: string, readonly loyaltyTier: LoyaltyTier) {}
}

export class Customer {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly email: string,
    readonly loyaltyTier: LoyaltyTier,
    readonly locale: string,
    readonly company?: Company,
  ) {}
}

export class Order {
  // ...constructor as before

  get loyaltyTier(): LoyaltyTier {
    return this.customer.company?.loyaltyTier ?? this.customer.loyaltyTier;
  }
}

// usage
const acme = new Company("Acme Publishing", "gold");
const buyer = new Customer("C-204", "Priya Natarajan", "priya@acme.example", "standard", "en-US", acme);
const order = new Order("B-90017", buyer, 2_800);

console.log(order.loyaltyTier);            // gold
console.log(shippingCents(order));         // 0
console.log(loyaltyDiscountCents(order));  // 280
```

**第 3 步：客户访问器应该去掉吗？** 在这里不应该。`confirmationEmail` 仍然读取 `order.customer.email` 和 `order.customer.locale`，而这没有问题：通知确实是关于客户的，而添加 `order.customerEmail` 和 `order.customerLocale` 不会隐藏任何可能会改变的东西。部分隐藏是常见而正确的。保持 `customer` 为公共的，只隐藏它的结构中那些易变的、或者编码了一条业务规则的部分。

一个用于决定隐藏哪些链的实用经验法则：在代码库中搜索这条链，并数一数使用它的不同模块的数量。一个模块伸手进入一个受托对象，通常表明这个模块本身就是关于这个受托对象的。三个或更多的模块重复同样的导航，尤其是附带着一个条件时，就是一个信号，表明服务对象应当自己回答这个问题。

## 何时使用

- **当好几个客户端为了获取一个值或执行一个操作，而导航从一个对象到另一个对象的同一条链时。** 一个委托方法就能取代导航的许多副本。
- **当服务对象背后的结构很可能会改变时。** 如果你预期受托对象会被替换、拆分或者变成可选的，就现在隐藏它，使修改保持在局部。
- **当这条链编码了一条业务规则时。** “如果有公司，等级就来自公司，否则来自客户”应当属于一个方法，而不是在每一个调用点上重复。
- **当你想要收窄一个模块的公共接口时。** 隐藏受托对象让你可以把它设为私有，使其他模块无法对它产生新的依赖。
- **当一个测试只是为了满足一条链就需要繁复的准备时。** 如果一个针对运费的测试必须构建一个完整的 `Customer`，只是为了让 `order.customer.loyaltyTier` 能够工作，那么 `Order` 上的一个 getter 会让依赖变得明确，也更容易打桩。

## 何时不使用

- **当服务对象会变成一个中间人时。** 如果你发现自己正在为受托对象的大部分接口添加委托方法，那么客户端确实需要这个受托对象。把它交给它们；参见[移除中间人](../移除中间人/)。
- **当导航就是 API 的目的时。** 流式构建器、查询构建器以及[流式接口](../流式接口/)设计返回的是本来就用于链式调用的对象。`query.where(...).orderBy(...).limit(10)` 在任何有用的意义上都不是对迪米特法则的违反。
- **当遍历的是普通数据时。** 从一个不可变的配置对象或者一份解析出来的 JSON 文档中读取 `config.database.pool.max`，是在一个数据结构中导航，而不是对象之间的对话。隐藏它会增加方法，却没有保护任何东西。
- **当中间对象是一个稳定的、广为人知的概念时**，客户端正当地与之打交道，例如一次通知中的客户。隐藏它会迫使服务对象镜像一个与它无关的接口。
- **当受托对象是一个被返回给客户端使用的[值对象](../值对象/)时。** 返回一个 `Address` 或 `Money`，并让客户端调用它上面的方法是很正常的；值对象本身就是接口。

## 逆向重构

[移除中间人](../移除中间人/)是它确切的逆操作。它删除委托方法，并让客户端直接调用受托对象。两者本来就是要来回使用的：当链条泄露了结构时，隐藏受托对象；当转发方法堆积起来却没有增加含义时，移除中间人。

## 相关模式

- [移除中间人](../移除中间人/)：逆操作，用于转发过多的情况。
- [过长的消息链](../过长的消息链/)：这项重构所治疗的代码异味。
- [中间人](../中间人/)：相反的异味，过度使用这项重构就会产生它。
- [迪米特法则](../迪米特法则/)：隐藏委托关系一次一个方法地加以应用的设计原则。
- [告诉而非询问](../告诉而非询问/)：下一步，把使用被委托的值的决定也移进服务对象之中。
- [外观模式](../外观模式/)：一种在更大尺度上有着类似精神的设计模式。一个外观为整个子系统提供一个简单的接口；隐藏委托关系给一个类添加一个转发方法。
- [委托](../委托/)：底层的机制，一个对象把工作交给它所持有的另一个对象。
- [提炼类](../提炼类/)：常常最先创建出受托对象；隐藏委托关系让客户端不依赖于这个新类的存在。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 7 章“Encapsulation”把隐藏委托关系和移除中间人作为一对来介绍。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Hide Delegate”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/hideDelegate.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的条目，位于“Moving Features Between Objects”一章之中。
- Karl J. Lieberherr 和 Ian M. Holland，“Assuring Good Style for Object-Oriented Programs”，载于 *IEEE Software*，第 6 卷第 5 期，1989 年。迪米特法则的经典表述。
- Andrew Hunt 和 David Thomas，*The Pragmatic Programmer*，Addison-Wesley，1999 年。关于解耦和迪米特法则的那一节讨论了链式调用的代价以及过多包装器的代价。
- Martin Fowler，“TellDontAsk”，martinfowler.com。<https://martinfowler.com/bliki/TellDontAsk.html>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。外观模式，这项重构在子系统尺度上的亲戚。
- Wikipedia，“Law of Demeter”。<https://en.wikipedia.org/wiki/Law_of_Demeter>
