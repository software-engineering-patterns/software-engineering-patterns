---
title: 被拒绝的遗赠
slug: 被拒绝的遗赠
category: code-smells
kind: code-smell
summary: 一个子类继承了它不想要的方法或数据，它忽略它们、把它们重写为什么也不做，或者从中抛出异常，这表明这个层次结构并不合适。
aliases:
  - 被拒绝的遗赠
  - 拒绝继承
  - Refused Bequest
tags:
  - inheritance
  - polymorphism
  - refactoring
  - code-quality
related:
  - 里氏替换原则
  - 组合优于继承
  - 函数下移
  - 字段下移
  - 以委托取代超类
  - 以委托取代子类
  - 接口隔离原则
  - 溜溜球问题
---
# 被拒绝的遗赠

## 概要

[继承](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming))是一份遗赠：一个子类接收了它父类的每一个方法和字段。被拒绝的遗赠是当一个子类不想要它所接收的一部分东西时你所察觉到的异味。它让继承来的字段闲置不用，用空的函数体重写继承来的方法，或者从中抛出“不支持”。Fowler 和 Beck 在 *Refactoring* 中指出，温和的形式，即一个子类忽略了一些继承来的实现，是很常见的，并且常常是无害的。强烈的形式是一个子类拒绝了父类的*接口*：持有对父类型引用的调用方不再能相信一个方法会工作。那违反了[里氏替换原则](https://en.wikipedia.org/wiki/Liskov_substitution_principle)，必须加以修复。

## 症状

- 抛出异常的重写：`throw new Error("Not supported")`、`throw new UnsupportedOperationError()`。
- 函数体为空的重写，或者只是为了满足父类而返回一个虚拟值（`return 0`、`return []`）的重写。
- 在子类中从未被读取或写入、或者在它的构造函数中被设置为占位值的继承来的字段。
- 在调用一个方法之前检查具体类型的调用方：`if (!(method instanceof GiftCard)) method.refund(...)`。
- 一个只使用了一个庞大父类中的一两个辅助方法的子类，仿佛它是为了代码复用而继承，而不是因为它是父类的一种。
- 父类的文档中带有例外：“所有的支付方式都可以退款，除了礼品卡”。
- 针对父类契约的测试，对于某一个子类不得不被跳过。

## 危害

一个类层次结构作出了一个承诺：任何你能对父类做的事情，你都能对任何一个子类做。接受父类型的代码依赖于这个承诺，而不去看它得到的是哪一个子类。当一个子类拒绝了遗赠的一部分时，这个承诺就变成了假的，而失败会在运行时出现在那些没有做错任何事情的代码之中，常常远离那个子类。

通常的反应是防御性的：调用方添加 `instanceof` 检查，于是你现在有了针对类型的[重复的 switch](../重复的-switch/)，而多态本应消除它们。每一个新的子类都迫使你审查每一个这样的检查。

即使是温和的形式也有代价。未使用的继承来的字段会让读者感到困惑（“一个数字产品有重量吗？”），让对象变得臃肿，并招来误用。由每一个子类需求的并集所塑造的父类会不断增长，直到难以修改，而对父类的每一次修改都有可能破坏那些只是借用代码的子类。读者在层次结构中上下来回跳转，以弄清楚适用的是哪一个行为，这就是[溜溜球问题](../溜溜球问题/)。

## 成因

- **为了代码复用而继承。** 一个类扩展另一个类以获得几个有用的方法，而并不是一个真正的子类型。来自 Java 标准库的经典例子是 `java.util.Stack` 扩展了 `Vector`，这给了一个栈每一个列表操作，包括在中间插入。
- **一次过早的泛化。** 父类是围绕最初的两个子类设计的；第三个并不合适，但扩展是最快的交付方式。
- **用现实世界的分类代替行为。** “礼品卡是一种支付方式”在对话中是对的。它是否支持你的 `PaymentMethod` 类的每一个操作，则是另一个问题。
- **臃肿的基类。** 一个有着许多职责的父类，注定会有一些子类并不想要其中的全部。

## 示例

一个结账系统用一个基类对支付方式进行建模。银行卡最先出现，所以基类支持银行卡所支持的一切。

```typescript
export abstract class PaymentMethod {
  constructor(readonly customerId: string) {}

  abstract authorize(amountCents: number): Promise<string>; // returns an authorization ID
  abstract capture(authorizationId: string): Promise<void>;
  abstract refund(authorizationId: string, amountCents: number): Promise<void>;
  abstract saveForFutureUse(): Promise<void>;
}

export class CardPayment extends PaymentMethod {
  constructor(customerId: string, private readonly token: string) { super(customerId); }

  async authorize(amountCents: number) { return gateway.authorize(this.token, amountCents); }
  async capture(id: string) { await gateway.capture(id); }
  async refund(id: string, amountCents: number) { await gateway.refund(id, amountCents); }
  async saveForFutureUse() { await vault.store(this.customerId, this.token); }
}

export class GiftCardPayment extends PaymentMethod {
  constructor(customerId: string, private readonly code: string) { super(customerId); }

  async authorize(amountCents: number) { return giftCards.hold(this.code, amountCents); }
  async capture(id: string) { await giftCards.redeem(id); }
  async refund(): Promise<void> {
    throw new Error("Gift card payments cannot be refunded; issue store credit instead");
  }
  async saveForFutureUse(): Promise<void> {
    // Gift cards are single-use; silently do nothing.
  }
}

// A caller written against the base class.
export async function cancelOrder(payment: PaymentMethod, authorizationId: string, amountCents: number) {
  await payment.refund(authorizationId, amountCents); // throws for gift cards
}

declare const gateway: {
  authorize(token: string, cents: number): Promise<string>;
  capture(id: string): Promise<void>;
  refund(id: string, cents: number): Promise<void>;
};
declare const vault: { store(customerId: string, token: string): Promise<void> };
declare const giftCards: { hold(code: string, cents: number): Promise<string>; redeem(id: string): Promise<void> };
```

`GiftCardPayment` 拒绝了它遗赠的两个部分：一个是大张旗鼓地拒绝（`refund` 抛出异常），一个是悄无声息地拒绝（`saveForFutureUse` 什么也不做，所以一个“记住这种支付方式”的复选框看起来能用，实际上却不能）。`cancelOrder` 能够编译，通过了评审，然后在生产环境中第一个被取消的礼品卡订单上失败了。

修复的办法是让类型说实话。基础契约只保留每一种支付方式都支持的东西。可选的能力变成独立的接口，一个类只有在它真正具备这些能力时才实现它们，这符合[接口隔离原则](../接口隔离原则/)的精神。需要某种能力的调用方在它们的参数类型中索要这种能力，或者只检查一次，然后走一条明确的替代路径。

```typescript
export interface PaymentMethod {
  readonly customerId: string;
  authorize(amountCents: number): Promise<string>;
  capture(authorizationId: string): Promise<void>;
}

export interface Refundable {
  refund(authorizationId: string, amountCents: number): Promise<void>;
}

export interface Storable {
  saveForFutureUse(): Promise<void>;
}

export class CardPayment implements PaymentMethod, Refundable, Storable {
  constructor(readonly customerId: string, private readonly token: string) {}
  async authorize(amountCents: number) { return gateway.authorize(this.token, amountCents); }
  async capture(id: string) { await gateway.capture(id); }
  async refund(id: string, amountCents: number) { await gateway.refund(id, amountCents); }
  async saveForFutureUse() { await vault.store(this.customerId, this.token); }
}

export class GiftCardPayment implements PaymentMethod {
  constructor(readonly customerId: string, private readonly code: string) {}
  async authorize(amountCents: number) { return giftCards.hold(this.code, amountCents); }
  async capture(id: string) { await giftCards.redeem(id); }
}

const isRefundable = (p: PaymentMethod): p is PaymentMethod & Refundable =>
  typeof (p as Partial<Refundable>).refund === "function";

export async function cancelOrder(payment: PaymentMethod, authorizationId: string, amountCents: number) {
  if (isRefundable(payment)) {
    await payment.refund(authorizationId, amountCents);
  } else {
    await storeCredit.issue(payment.customerId, amountCents); // the business rule, made explicit
  }
}

declare const gateway: {
  authorize(token: string, cents: number): Promise<string>;
  capture(id: string): Promise<void>;
  refund(id: string, cents: number): Promise<void>;
};
declare const vault: { store(customerId: string, token: string): Promise<void> };
declare const giftCards: { hold(code: string, cents: number): Promise<string>; redeem(id: string): Promise<void> };
declare const storeCredit: { issue(customerId: string, cents: number): Promise<void> };
```

`cancelOrder` 中仍然有一次类型检查，但它是一种不同的检查。它询问的是一种已声明的能力，编译器知道每一个分支可以调用什么，而“礼品卡得到商店积分”这条规则现在住在代码之中，而不是住在一条错误消息之中。结账界面同样可以只为一个 `Storable` 提供“保存这种支付方式”的选项。

第二种常见的形式是为了复用而继承。假设一个只能追加的审计日志被写成了 `class AuditLog extends Array<AuditEntry>`，以便免费获得迭代和 `filter`。它也继承了 `splice`、`pop` 和索引赋值，这让“只能追加”变成了一个愿望。[以委托取代超类](../以委托取代超类/)修复了它：持有一个私有的数组，暴露 `append` 和一个只读的迭代器，并且只转发日志应当具有的那些操作。

## 有效的重构手法

- [函数下移](../函数下移/)和[字段下移](../字段下移/)：针对温和形式的传统修复办法。把只有一部分子类使用的东西移进那些子类之中，或者移进一个新的兄弟类之中，使父类只持有共同的东西。
- [以委托取代超类](../以委托取代超类/)：当子类是为了复用而继承、并且不支持父类的接口时，把原来的父类作为一个字段持有，并只转发你所需要的东西。
- [以委托取代子类](../以委托取代子类/)：当变化的行为更适合被建模为一个可插拔的部分、而不是一个子类时。
- [提炼超类](../提炼超类/)：引入一个更小的、每一个子类都能完全遵守的共同父类（或接口）。
- [折叠继承体系](../折叠继承体系/)：当一个子类拒绝了如此之多的东西，以至于它与父类几乎没有区别，或者几乎不属于父类时。

## 何时使用

在以下情况下，容忍一份被拒绝的遗赠是合理的：

- 子类只是忽略了一些继承来的*实现*（一个它从不调用的辅助方法，一个它不需要的受保护字段），并且完全遵守父类的公共接口。Fowler 和 Beck 说这种温和的形式常常不值得修复。
- 父类来自一个你无法修改的框架，而这个框架要求你扩展它，同时让大多数钩子保持为空操作（例如，用户界面组件上的生命周期方法）。
- 被拒绝的方法在父类的契约中被记录为可选的，而每一个调用方都已经按照设计处理了“不支持”的结果（Java 的集合接口对可选操作采取了这种方法）。
- 这个层次结构是内部的、很小的，并且即将被替换。

## 何时不使用

在以下情况下，修复这个层次结构：

- 一个重写对于一个父类型的调用方期望能够工作的操作，抛出了异常或悄无声息地什么也不做。
- 调用方已经开始在调用继承来的方法之前检查具体的子类类型。
- 一个子类主要是为了复用代码而继承，并暴露了会破坏它自身不变式的父类操作。
- 为父类编写的契约测试对于某一个子类不得不被跳过或进行特殊处理。

## 相关模式

- [里氏替换原则](../里氏替换原则/)：这种异味的强烈形式所违反的原则。
- [组合优于继承](../组合优于继承/)：大多数修复办法背后的设计指导原则。
- [接口隔离原则](../接口隔离原则/)：小的、针对特定能力的接口意味着没有人需要拒绝任何东西。
- [异曲同工的类](../异曲同工的类/)：相反的问题，本应共享一个接口的类却没有共享。
- [溜溜球问题](../溜溜球问题/)：深层层次结构的阅读困难，常常因为部分重写而变得更糟。
- [平行继承体系](../平行继承体系/)：继承承载着一个它并不适合的设计的另一个迹象。
- [模板方法模式](../模板方法模式/)：一个正当的模式，子类可以按照设计让可选的钩子方法保持为空。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，第 3 章“Bad Smells in Code”（与 Kent Beck 合写），以及第 12 章“Dealing with Inheritance”。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，在线重构目录，“Replace Superclass with Delegate”。<https://refactoring.com/catalog/replaceSuperclassWithDelegate.html>
- Barbara Liskov 和 Jeannette Wing，“A Behavioral Notion of Subtyping”，载于 *ACM Transactions on Programming Languages and Systems*，16(6)，1994 年。<https://doi.org/10.1145/197320.197383>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。“优先使用对象组合而不是类继承”的出处。
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年，“Favor composition over inheritance”。
- Robert C. Martin，*Agile Software Development, Principles, Patterns, and Practices*，Prentice Hall，2002 年。里氏替换原则和接口隔离原则。
- Oracle，Java SE API 文档，“Class Stack”。<https://docs.oracle.com/javase/8/docs/api/java/util/Stack.html>
- Wikipedia，“Liskov substitution principle”。<https://en.wikipedia.org/wiki/Liskov_substitution_principle>
- Wikipedia，“Code smell”。<https://en.wikipedia.org/wiki/Code_smell>
