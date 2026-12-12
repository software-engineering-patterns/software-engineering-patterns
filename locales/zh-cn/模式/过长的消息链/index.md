---
title: 过长的消息链
slug: 过长的消息链
category: code-smells
kind: code-smell
summary: 穿过一连串对象（a.b().c().d()）去获取所需之物的代码，它把自己与沿途每一个对象的形态绑定在了一起。
aliases:
  - 过长的消息链
  - 消息链
  - 火车残骸
  - Train Wreck
tags:
  - refactoring
  - coupling
  - object-oriented-design
  - encapsulation
related:
  - 迪米特法则
  - 隐藏委托关系
  - 中间人
  - 依恋情结
  - 告诉而非询问
  - 搬移函数
  - 流式接口
  - 内幕交易
---
# 过长的消息链

## 概要

当一个客户端向一个对象索要另一个对象，再向那一个索要第三个，如此继续，最后才做一些有用的事情时，就出现了过长的消息链：`invoice.customer.account.billingProfile.address.countryCode`。客户端现在依赖于导航路径上的每一个环节，所以对这些对象之间关系的任何修改都会破坏它。Martin Fowler 和 Kent Beck 在 *Refactoring* 中为这种异味命名；Robert C. Martin 把同样的形态称为“火车残骸”。修复的办法是停止导航，转而向附近的一个对象索要你所需要的东西，通常是通过把行为移到更靠近数据的地方。

## 别名

火车残骸（Train Wreck），得名于一长串用点号连接起来的调用看起来就像一列挂在一起的火车车厢。

## 症状

- 穿过不同种类的对象、有三个或更多导航步骤的表达式：`order.getCustomer().getAccount().getManager().getEmail()`。
- 同一条很长的路径在好几个地方重复出现，常常带有细微的变化。
- 只为了保存一个中间环节而存在的临时变量（`const account = customer.account; const profile = account.billingProfile;`）。
- 一连串的[可选链](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Optional_chaining)（`a?.b?.c?.d`），而没有人能解释哪些环节真的可能缺失。
- 构建了整个对象图的测试设置，只为了让被测代码能够走到末端的一个值。
- 对一个类内部结构的一次小修改，在遥远的模块中产生了编译错误。

## 危害

**它把客户端与整条路径耦合在一起。** 客户端依赖于 `Invoice` 有一个 `customer`，依赖于 `Customer` 有一个 `account`，依赖于 `Account` 有一个 `billingProfile`，诸如此类。那是好几个[耦合](https://en.wikipedia.org/wiki/Coupling_(computer_programming))关系，而本来只需要一个。当业务部门决定计费档案属于客户而不是账户时，每一条链都必须修改。这正是[迪米特法则](../迪米特法则/)所要解决的问题：一个方法应当与它直接的协作者交谈，而不是与通过它们才接触到的陌生人交谈。

**它把行为放在了错误的地方。** 一条链通常以一个关于末端对象数据的决定作为结束：这位客户是否进行了增值税登记，适用哪一个税率，信封上贴什么标签。那种逻辑应当与数据放在一起。把它留在客户端是[依恋情结](../依恋情结/)的一种形式，而把这条链复制到第二个客户端则会重复这段逻辑。

**它让测试变得昂贵。** 要测试一个走过四个环节的函数，你要构建或模拟四个对象。返回模拟对象的模拟对象，是一个设计在向错误的对象提问的强烈信号。

**它传播了空值处理。** 每一个环节都可能缺失。要么每一个客户端都检查每一步，要么这条链在一个意想不到的点号处崩溃。可选链让崩溃变得更安静，但把一个结构上的问题变成了无声的 `undefined` 值。

## 成因

- **以数据为中心的对象设计。** 类暴露它们的字段和它们的协作者，而行为住在把数据拉出来的服务之中。对象变成了一张需要遍历的图，而不是可以询问的协作者，这常常与一个[贫血领域模型](../贫血领域模型/)相伴而生。
- **时间压力下的便利。** 这个值是可以触及的，而写一条链比为这段逻辑找到正确的家更快。
- **对象关系映射（ORM）的导航。** 由一个 ORM 加载的实体图让深度导航看起来很自然，而惰性加载隐藏了每一个点号都可能是一次数据库查询这一事实。
- **有机的增长。** 每一个环节在当时被添加时都是合理的；没有人注意到路径变得越来越长。

## 示例

一个开票模块计算增值税（VAT）并打印一个邮寄抬头。两个函数都走过穿越四个对象的同一条路径。

```typescript
class Address {
  constructor(
    readonly street: string,
    readonly city: string,
    readonly countryCode: string,
  ) {}
}

class BillingProfile {
  constructor(
    readonly address: Address,
    readonly vatId: string | null,
  ) {}
}

class Account {
  constructor(
    readonly id: string,
    readonly billingProfile: BillingProfile,
  ) {}
}

class Customer {
  constructor(
    readonly name: string,
    readonly account: Account,
  ) {}
}

class Invoice {
  constructor(
    readonly number: string,
    readonly customer: Customer,
    readonly subtotalCents: number,
  ) {}
}

const VAT_RATES = new Map<string, number>([
  ["DE", 0.19],
  ["FR", 0.2],
  ["NL", 0.21],
]);

function vatCents(invoice: Invoice, sellerCountry: string): number {
  const country = invoice.customer.account.billingProfile.address.countryCode;
  const registered = invoice.customer.account.billingProfile.vatId !== null;
  const reverseCharge = registered && country !== sellerCountry;
  const rate = reverseCharge ? 0 : (VAT_RATES.get(country) ?? 0);
  return Math.round(invoice.subtotalCents * rate);
}

function mailingHeader(invoice: Invoice): string {
  const address = invoice.customer.account.billingProfile.address;
  return [invoice.customer.name, address.street, `${address.city}, ${address.countryCode}`].join("\n");
}
```

两个函数都知道一位客户有一个账户，而这个账户有一个计费档案。它们中没有一个关心账户。而税费规则（境外的企业客户适用反向征收）住在一个自由函数之中，远离它所读取的数据。

Fowler 针对这种异味的建议是，看一看链的末端被用来做什么，然后对那段代码使用[提炼函数](../提炼函数/)，并用[搬移函数](../搬移函数/)把它沿着链往下推。在一个客户端仍然需要跨越一个环节的地方，[隐藏委托关系](../隐藏委托关系/)会移除它本不应该知道的那一步。

```typescript
class BillingProfile {
  constructor(
    private readonly address: Address,
    private readonly vatId: string | null,
  ) {}

  vatRate(sellerCountry: string): number {
    const reverseCharge = this.vatId !== null && this.address.countryCode !== sellerCountry;
    return reverseCharge ? 0 : (VAT_RATES.get(this.address.countryCode) ?? 0);
  }

  mailingLines(): string[] {
    return [this.address.street, `${this.address.city}, ${this.address.countryCode}`];
  }
}

class Account {
  constructor(
    readonly id: string,
    readonly billingProfile: BillingProfile,
  ) {}
}

class Customer {
  constructor(
    readonly name: string,
    private readonly account: Account,
  ) {}

  // Hide Delegate: callers no longer need to know accounts exist.
  get billingProfile(): BillingProfile {
    return this.account.billingProfile;
  }
}

class Invoice {
  constructor(
    readonly number: string,
    private readonly customer: Customer,
    readonly subtotalCents: number,
  ) {}

  vatCents(sellerCountry: string): number {
    return Math.round(this.subtotalCents * this.customer.billingProfile.vatRate(sellerCountry));
  }

  mailingHeader(): string {
    return [this.customer.name, ...this.customer.billingProfile.mailingLines()].join("\n");
  }
}

// Usage
const customer = new Customer(
  "Brightwater GmbH",
  new Account("acc-381", new BillingProfile(new Address("Hafenstrasse 12", "Hamburg", "DE"), "DE811907980")),
);
const invoice = new Invoice("INV-2026-0412", customer, 125_000);

console.log(invoice.mailingHeader());
console.log(`VAT: ${invoice.vatCents("NL") / 100}`); // reverse-charged: 0
```

税费规则现在位于它所读取的数据旁边，`Account` 对开票代码不可见，而如果计费档案以后从账户移到了客户，只有 `Customer.billingProfile` 需要修改。注意 `Invoice` 仍然写着 `this.customer.billingProfile.vatRate(...)`。这没有问题：每一步都去到一个直接的协作者那里，并问一个具有业务含义的问题。数点号是一种启发式方法，而不是规则。

## 有效的重构手法

- [隐藏委托关系](../隐藏委托关系/)：在链中的第一个对象上添加一个方法，使客户端不需要知道下一个对象。
- 先用[提炼函数](../提炼函数/)，再用[搬移函数](../搬移函数/)：把客户端对链末端所做的事情提取出来，并移到拥有这份数据的对象上。这通常比隐藏每一个委托更好，因为它移动的是行为，而不是添加转发方法。
- [搬移字段](../搬移字段/)：当一条链之所以存在，是因为数据住在了错误的对象上时，移动这份数据。
- [以参数取代查询](../以参数取代查询/)：当一个函数从一个对象开始导航只是为了触及一个值时，改为把那个值传进来。

## 何时使用

在以下情况下，容忍一条链是合理的：

- 这条链是一个[流式接口](../流式接口/)或构建器，在每一步都返回同一个对象（或者同一种对象）：`query.where(...).orderBy(...).limit(10)`。那不是穿过陌生人的导航。
- 它是一条针对值的集合管道（`orders.filter(...).map(...)`）。每一步都返回一个已知的、稳定的类型的新值，所以没有需要依赖的隐藏结构。
- 你是在一个边界处导航普通的数据，例如一个解析后的 JSON 响应，或者一个其形态由你无法控制的外部模式所定义的配置对象。在靠近边缘的地方把它一次性映射到你自己的类型之中。
- 这条路径是一个已发布的、稳定的领域模型的一部分，整个团队都把它当作一个契约来对待，而这条链只出现一次。
- 它是对一个深度嵌套的结果进行断言的测试代码，在那里清晰胜过间接。

## 何时不使用

在以下情况下，修复这条链，而不是容忍它：

- 同一条路径出现在好几个客户端之中，或者对一个中间类的修改已经引发了连锁的编辑。
- 客户端使用链末端的数据作出了一个业务决策；那个决策应当与数据放在一起。
- 测试需要返回模拟对象的模拟对象才能运行这段代码。
- 环节可能缺失，而客户端各自以不同的方式处理缺失。
- 通过隐藏每一步来修复它，会把第一个对象变成一个[中间人](../中间人/)；在那种情况下，改为移动行为。

## 相关模式

- [迪米特法则](../迪米特法则/)：过长的消息链所违反的原则；只与你直接的协作者交谈。
- [隐藏委托关系](../隐藏委托关系/)：通过添加一个转发方法来缩短一条链的重构手法。
- [中间人](../中间人/)：相反的异味。过度应用隐藏委托关系会产生一个只做转发的类；移除中间人是逆向的重构手法。好的设计位于两者之间。
- [依恋情结](../依恋情结/)：一条以一次计算作为结束的链，常常是一个依恋链中最后一个对象的函数。
- [告诉而非询问](../告诉而非询问/)：请对象去做事情，而不是把它们的数据拉出来，这会消除大多数的链。
- [内幕交易](../内幕交易/)：对彼此内部知道得太多的模块；过长的链是这种知识泄漏的一种方式。
- [流式接口](../流式接口/)：一种有意为之的链式风格，它不是这种异味，因为它并不穿过不同的对象进行导航。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，第 3 章“Bad Smells in Code”（与 Kent Beck 合写）。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Hide Delegate”，Refactoring 目录。<https://refactoring.com/catalog/hideDelegate.html>
- Karl Lieberherr、Ian Holland 和 Arthur Riel，“Object-Oriented Programming: An Objective Sense of Style”，载于 Proceedings of OOPSLA '88，ACM，1988 年。提出了迪米特法则的那篇论文。
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年，第 6 章“Objects and Data Structures”，其中讨论了火车残骸。
- David Thomas 和 Andrew Hunt，*The Pragmatic Programmer*，20 周年纪念版，Addison-Wesley，2019 年。其中关于解耦的讨论涵盖了火车残骸和迪米特法则。
- Sandi Metz，*Practical Object-Oriented Design in Ruby*，Addison-Wesley，2012 年，第 4 章“Creating Flexible Interfaces”，关于迪米特法则。
- Martin Fowler，“TellDontAsk”，martinfowler.com。<https://martinfowler.com/bliki/TellDontAsk.html>
- Wikipedia，“Law of Demeter”。<https://en.wikipedia.org/wiki/Law_of_Demeter>
- Wikipedia，“Method chaining”。<https://en.wikipedia.org/wiki/Method_chaining>
