---
title: 迪米特法则
slug: 迪米特法则
category: principles
kind: principle
summary: 一个方法应当只与它的直接协作者交谈（它自己的对象、它的参数、它所创建的对象，以及它的直接组成部分），而绝不穿过它们去与陌生人交谈。
aliases:
  - LoD
  - 最少知识原则
  - 不要和陌生人说话
  - Principle of Least Knowledge
  - Don't Talk to Strangers
tags:
  - coupling
  - object-oriented-design
  - encapsulation
  - modularity
related:
  - 告诉而非询问
  - 信息隐藏
  - 过长的消息链
  - 隐藏委托关系
  - 中间人
  - 依恋情结
  - 低耦合
  - 流式接口
---
# 迪米特法则

## 概要

迪米特法则（LoD，Law of Demeter）限制了一个方法对其周围对象的结构可以知道多少。一个方法可以调用它自己的对象、它的参数、它所创建的对象，以及它直接持有的对象上的方法。它不应当调用由这些调用所返回的对象上的方法，因为那会把调用者与一条它根本不该知道的内部关系链绑在一起。日常的概括是“只和你的直接朋友说话”。

## 表述

Karl Lieberherr 和 Ian Holland 在他们 1989 年发表于 *IEEE Software* 的文章“Assuring Good Style for Object-Oriented Programs”中给出了这条法则的对象形式。转述如下，一个对象 `o` 的方法 `m` 应当只调用以下对象上的方法：

1. `o` 自身；
2. `m` 的参数；
3. 在 `m` 之内创建或实例化的对象；
4. `o` 的直接组成对象（它的字段）；
5. 在 `m` 的作用域中 `o` 可以访问的全局对象（有些表述包括这一条，有些则不包括）。

其他的一切都是“陌生人”。尤其是，从对一个朋友的调用中返回的对象是一个陌生人，除非它也属于上述类别之一。围绕它形成的非正式口号是“每个单元对其他单元只应有有限的了解”以及“不要和陌生人说话”。

## 起源

[迪米特法则](https://en.wikipedia.org/wiki/Law_of_Demeter)来自东北大学（Northeastern University）的迪米特项目，这是一项由 Karl Lieberherr 领导的关于自适应编程的研究工作。Ian Holland 在 1987 年提出了这条规则。这个项目的名字取自希腊农业女神得墨忒耳（Demeter），她是宙斯的姐姐；这个团队当时一直在为一种名为 Zeus 的硬件描述语言构建工具，后来他们把迪米特风格的开发描述为“培育”软件，而不是“建造”软件。

这条法则最早出现在 Lieberherr、Holland 和 Arthur Riel 发表于 OOPSLA 1988 的论文“Object-Oriented Programming: An Objective Sense of Style”中，论文把它作为一条与语言无关、可以由工具机械地检查的风格规则提了出来。1989 年的 *IEEE Software* 文章扩展了这一论证，并展示了如何把违反这条法则的代码转换为遵循它的代码。

这个思想通过 Andrew Hunt 和 David Thomas 的 *The Pragmatic Programmer*（1999 年）传播到了广大读者之中，该书在解耦的标题下讨论了它，并让链式调用形成的“火车残骸”（train wreck）这一意象流行开来；它也通过 Robert C. Martin 的 *Clean Code*（2008 年）得到了传播。

## 解释

这条法则是实现[松耦合](https://en.wikipedia.org/wiki/Coupling_(computer_programming))的一条具体规则。当代码写下 `order.customer.wallet.defaultCard.charge(amount)` 时，它依赖于五件事：订单有客户，客户有钱包，钱包有默认卡，以及卡可以被扣款。每一件都是属于另一个类的设计决策。如果钱包开始支持带有优先顺序的多种支付方式，或者客户的支付信息被移到了一个单独的计费账户中，那么每一个沿着这条链行走的调用者都必须修改。

遵循这条法则意味着调用者请求它的直接朋友去完成工作：`order.chargeCustomer(amount)` 或者 `customer.pay(amount)`。关于付款如何路由的知识保持在一个地方。这就是应用于对象图导航的[信息隐藏](../信息隐藏/)：对象图的形态本身就是一个值得隐藏的秘密。

另外两个思想就在近旁。[告诉而非询问](../告诉而非询问/)说的是，要告诉对象去做什么，而不是查询它们的状态并替它们做决定；遵循它往往会自动满足这条法则。而 Fowler 的 *Refactoring* 中的[过长的消息链](../过长的消息链/)代码坏味道，就是违反这条法则在实践中的样子，[隐藏委托关系](../隐藏委托关系/)则是标准的修复办法。

这条法则关乎对结构的了解，而不是标点符号。数点号是一个糟糕的替代指标。`text.trim().toLowerCase().split(",")` 有三个点号，在精神上却没有违反：每一次调用都返回一个众所周知的、稳定类型的值，其他对象的结构没有任何泄漏。同样，一个返回 `this` 的流式生成器，只是在反复地与同一个朋友交谈。这条法则针对的是穿过另一个对象的内部进行导航。

Robert C. Martin 在 *Clean Code* 中做了一个有用的区分：这条法则适用于对象，它们把数据隐藏在行为之后；而不适用于普通的数据结构，它们的存在就是为了暴露数据。从一个解析好的配置记录中读取 `config.database.host` 没有问题，因为这个记录没有需要保护的行为，它的结构就是它的契约。

## 示例

一个订阅计费作业为月度套餐续费。下面是一个穿过对象图伸手进去的版本：

```typescript
class Card {
  constructor(public readonly token: string, public readonly expiresAt: Date) {}
}

class Wallet {
  constructor(public readonly cards: Card[], public defaultCardIndex = 0) {}
}

class Customer {
  constructor(public readonly id: string, public readonly wallet: Wallet) {}
}

class Subscription {
  constructor(
    public readonly id: string,
    public readonly customer: Customer,
    public readonly priceCents: number,
  ) {}
}

interface PaymentGateway {
  charge(cardToken: string, amountCents: number, reference: string): Promise<{ ok: boolean }>;
}

// The renewal job knows how wallets store cards, how defaults work, and how expiry is checked.
async function renew(subscription: Subscription, gateway: PaymentGateway, now: Date): Promise<boolean> {
  const wallet = subscription.customer.wallet;
  const card = wallet.cards[wallet.defaultCardIndex];
  if (!card || card.expiresAt <= now) return false;
  const result = await gateway.charge(card.token, subscription.priceCents, subscription.id);
  return result.ok;
}
```

续费函数依赖于 `Subscription`、`Customer`、`Wallet` 和 `Card`，外加关于默认卡的索引约定和过期规则。当业务方增加“如果默认卡已过期，就回退到下一张有效的卡”时，这个改动会落在每一个沿着这条路径行走的函数中：续费、一次性购买，以及“更新你的卡片”提醒邮件。

下面是同样的行为，每个对象都只与它的朋友交谈：

```typescript
interface PaymentGateway {
  charge(cardToken: string, amountCents: number, reference: string): Promise<{ ok: boolean }>;
}

type ChargeOutcome = "charged" | "declined" | "no-usable-card";

class Card {
  constructor(private readonly token: string, private readonly expiresAt: Date) {}

  isUsableOn(date: Date): boolean {
    return this.expiresAt > date;
  }

  async charge(gateway: PaymentGateway, amountCents: number, reference: string): Promise<boolean> {
    return (await gateway.charge(this.token, amountCents, reference)).ok;
  }
}

class Wallet {
  constructor(private readonly cards: readonly Card[]) {}

  // Policy lives here: cards are kept in priority order; try each usable one.
  async pay(gateway: PaymentGateway, amountCents: number, reference: string, now: Date): Promise<ChargeOutcome> {
    const usable = this.cards.filter((card) => card.isUsableOn(now));
    if (usable.length === 0) return "no-usable-card";
    for (const card of usable) {
      if (await card.charge(gateway, amountCents, reference)) return "charged";
    }
    return "declined";
  }
}

class Customer {
  constructor(readonly id: string, private readonly wallet: Wallet) {}

  pay(gateway: PaymentGateway, amountCents: number, reference: string, now: Date): Promise<ChargeOutcome> {
    return this.wallet.pay(gateway, amountCents, reference, now);
  }
}

class Subscription {
  constructor(
    readonly id: string,
    private readonly customer: Customer,
    private readonly priceCents: number,
  ) {}

  renew(gateway: PaymentGateway, now: Date): Promise<ChargeOutcome> {
    return this.customer.pay(gateway, this.priceCents, this.id, now);
  }
}

// Usage: the billing job talks only to the subscription.
const gateway: PaymentGateway = {
  async charge(token, amountCents, reference) {
    console.log(`charge ${token} ${amountCents} for ${reference}`);
    return { ok: !token.startsWith("tok_declined") };
  },
};

const subscription = new Subscription(
  "sub_123",
  new Customer("cus_42", new Wallet([
    new Card("tok_declined_visa", new Date("2027-05-01")),
    new Card("tok_mastercard", new Date("2028-01-01")),
  ])),
  12_00,
);

const outcome = await subscription.renew(gateway, new Date("2026-12-11"));
console.log(outcome); // "charged", via the second card
```

每一个方法都只调用它自己的字段和参数。回退规则住在 `Wallet` 中，也就是卡片所在的地方，而计费作业并不知道钱包或卡片的存在。注意，`Customer.pay` 是一个纯粹的转发方法；这就是这条法则的代价，后面的一节会讨论它何时会变得过高。

## 何时使用

- 当调用者为了完成工作，深入另一个对象的内部两层或更多层时。
- 当一个类内部结构的改动经常迫使不相关的调用者进行修改时。
- 当同样的调用链出现在好几个地方时，这表明第一个对象上缺少了某种行为。
- 在拥有丰富行为的领域模型中，在那里对象应当拥有它们自己的规则。
- 在模块和服务的边界上，在那里调用者应当依赖于一个已发布的接口，而不是内部的组成方式。
- 当测试为了到达被测的东西，需要深层的模拟设置时（一个模拟对象返回一个模拟对象，再返回一个模拟对象）。

## 何时不使用

- 对于普通的数据结构、记录和数据传输对象，它们的结构就是它们已发布的契约。
- 对于返回同一个对象或者一个定义明确的下一步的流式接口和生成器。
- 对于标准的、稳定类型的值的转换，例如字符串、数组、日期和 promise。
- 对于函数式管道，其中每一步都返回一个新值，而不是暴露内部状态。
- 当遵守这条法则会迫使一个类加上几十个纯粹的转发方法，从而让它变成一个[中间人](../中间人/)时。
- 在一次性的脚本和查询中，在那里对象图是稳定的，并且没有人会维护这段代码。

## 应用该原则

- **寻找链条。** 在一个调用的结果的结果之上再进行调用，而中间的结果都是领域对象，这就是信号。
- **问一问调用者想要什么。** 一条链通常是在计算一个第一个对象本可以回答的问题。给它一个以此命名的方法：用 `subscription.renew()` 代替一路走到卡片那里。
- **把行为移向数据。** 如果一个函数从一个遥远的对象中读取好几个字段，那么这段逻辑很可能属于那个对象。这也是治疗[依恋情结](../依恋情结/)的办法。
- **有节制地使用隐藏委托关系。** Fowler 的[隐藏委托关系](../隐藏委托关系/)重构手法在服务端增加一个转发给其委托对象的方法。在客户端的需要真实而稳定的地方应用它。
- **传递所需要的东西。** 不要传递一个 `Order`，让一个函数从中挖出 `order.customer.address.postalCode`，而是直接传递邮政编码。窄的参数减少了函数所知道的东西。
- **留意你的测试替身。** 如果一个单元测试需要嵌套的模拟对象，那么生产代码很可能违反了这条法则。

## 误用与局限

最显而易见的误用是数点号。机械地禁止 `a.b().c()`，会把完全正常的代码（字符串处理、集合管道、生成器）列为非法，并招致一些愚蠢的变通办法，比如把每一步都赋值给一个临时变量，这保留了耦合，又把链条藏了起来。

相反的失败是包装一切。如果关于客户的每一个问题都变成了 `Order` 上的一个方法，那么 `Order` 就会长出一大片转发方法的表面，并且每当 `Customer` 增加一个特性时都要改变。Fowler 的 *Refactoring* 把这视为[中间人](../中间人/)坏味道，并以移除中间人作为治疗办法。没有任何规则可以决定这种平衡；根据哪一方变化得更频繁、以及哪些调用者需要这些知识来进行判断。

这条法则与某些架构风格也相处得不好。在一个以读取为主的报表层中，导航查询结果的对象图正是全部的意义所在，把它变成行为丰富的对象不会带来任何好处。而在一个基于服务的系统中，这条法则的精神，用“不要依赖另一个服务的内部数据模型”来表达，比用关于方法调用的规则来表达更好。

最后，这条法则只处理结构上的耦合。你可以完美地遵守它，却仍然拥有紧密耦合的代码，例如通过共享的可变状态或时序上的假设。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 调用者依赖于更少的类和更少的内部结构 | 增加了转发方法，这可能会让接口变得臃肿 |
| 内部的重组保持在拥有它的类的局部 | 可能会把不相关的职责推给链条中的第一个对象 |
| 鼓励行为与它所使用的数据住在一起 | 数点号式的解读会禁止无害的代码 |
| 简化了测试：更少的嵌套模拟和设置 | 对于数据结构和查询结果来说不那么自然 |
| 让对象图更容易修改和重构 | 包装方法可能会掩盖工作真正发生的地方 |

核心矛盾在于调用者的知识与服务端的表面积之间。你消除的每一条链，都把知识从许多调用者转移到了一个类中，这很好，直到那个类变成一个转发每一个请求的总机。在内部结构可能会变化、并且好几个调用者有着同样需要的地方应用这条法则；在结构稳定、只有一个调用者关心的地方，容忍一条简短的、只读的链。

## 相关模式

- [告诉而非询问](../告诉而非询问/)：告诉对象去做什么，而不是盘问它们的状态；遵循它通常就满足了这条法则。
- [信息隐藏](../信息隐藏/)：更宽泛的原则；LoD 隐藏的是一个对象图是如何连接起来的。
- [过长的消息链](../过长的消息链/)：标志着违反这条法则的代码坏味道。
- [隐藏委托关系](../隐藏委托关系/)：通过增加一个转发方法来消除一条链的重构手法。
- [中间人](../中间人/)：相反的坏味道，即转发做得过头了。
- [依恋情结](../依恋情结/)：一个对另一个对象的数据更感兴趣的方法，常常出现在链条的末端。
- [低耦合](../低耦合/)：LoD 针对方法调用把它具体化了的 GRASP 原则。
- [流式接口](../流式接口/)：一种有意为之的设计，其中的链式调用并不违反这条法则。

## 参考文献与延伸阅读

- Karl J. Lieberherr、Ian M. Holland 和 Arthur J. Riel，“Object-Oriented Programming: An Objective Sense of Style”，*OOPSLA '88 Proceedings*，ACM，1988 年，第 323–334 页。<https://doi.org/10.1145/62083.62113>
- Karl J. Lieberherr 和 Ian M. Holland，“Assuring Good Style for Object-Oriented Programs”，*IEEE Software* 6(5)，1989 年，第 38–48 页。<https://doi.org/10.1109/52.35588>
- Karl J. Lieberherr，*Adaptive Object-Oriented Software: The Demeter Method with Propagation Patterns*，PWS Publishing，1996 年。
- Andrew Hunt 和 David Thomas，*The Pragmatic Programmer*，二十周年纪念版，Addison-Wesley，2019 年。<https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/>
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年，第 6 章“Objects and Data Structures”。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。讲解了过长的消息链、中间人、隐藏委托关系和移除中间人。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“TellDontAsk”，martinfowler.com，2013 年。<https://martinfowler.com/bliki/TellDontAsk.html>
- David Bock，“The Paperboy, The Wallet, and The Law of Demeter”，一篇广为流传的关于这条法则的教学文章。
- Wikipedia，“Law of Demeter”。<https://en.wikipedia.org/wiki/Law_of_Demeter>
