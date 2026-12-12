---
title: 函数上移
slug: 函数上移
category: refactorings
kind: refactoring
summary: 把两个或更多子类以完全相同的方式定义的一个方法搬移到它们共享的超类之中，使行为位于一个地方。
aliases:
  - 函数上移
  - 方法上移
  - Pull Up Method
tags:
  - refactoring
  - inheritance
  - duplication
  - object-oriented
related:
  - 函数下移
  - 字段上移
  - 构造函数本体上移
  - 提炼超类
  - 重复代码
  - 模板方法模式
  - 函数参数化
  - 以委托取代超类
---
# 函数上移

## 概要

函数上移把一个出现在好几个子类之中的方法搬移到它们共同的超类之中，并删除那些副本。在这项重构之后，这个方法只被定义一次，而每一个子类都[继承](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming))它。它是 Martin Fowler 的 *Refactoring* 中“Dealing with Inheritance”一章里最常被使用的重构，也是对位于兄弟类之中的[重复代码](../重复代码/)的直接疗法。

## 动机

兄弟类之间的重复很容易被制造出来，却很难被注意到。有人向一个子类添加了一个方法，一位同事在另一个子类中需要同样的东西，而复制粘贴是最短的路径。几个月之后，一个缺陷在一份副本中被修复了，而在另一份中却没有，于是两个子类悄无声息地开始表现得不一样，而这并不是任何人的本意。

Fowler 的观点是，消除重复代码很重要，因为同一种行为的两份副本是一种风险：对其中一份的修改可能不会被应用到另一份上。当重复位于同一个父类的子类之中时，修复方法就在语言里：把这个方法在父类中放一次。

简单的情况是两个有着完全相同的函数体的方法。更常见的是，你会发现一些做着同样的事情、但看起来略有不同的方法：不同的变量名、同一个概念的不同字段名、相互独立的语句的不同顺序。在那些情况下，先做好准备工作。让这些方法变得完全相同，然后再上移。典型的准备工作包括：

- **[改变函数声明](../改变函数声明/)**，使这些方法有着同样的名称和参数。
- **[字段上移](../字段上移/)**或一次字段改名，使两个方法读取同样的数据。
- **[函数参数化](../函数参数化/)**，当这些方法只在一个字面值（例如一个费率或一个标签）上有所不同时。
- **[替换算法](../替换算法/)**，当两个方法以不同的方式计算出同样的结果、而其中一种方式明显更好时。
- **[提炼函数](../提炼函数/)**，当每一个方法只有一部分是重复的时。在每一个子类中以同样的名称提炼出共享的部分，把它上移，并把不同的部分留在原处。

最有意思的情况，是一个方法的整体形态在每一个子类中都一样，但它调用了某个各不相同的东西。Fowler 的示例是一项把一个子类特定的月度成本乘以十二的成本计算。如果你在超类中把变化的那一部分声明为一个[抽象方法](https://en.wikipedia.org/wiki/Method_(computer_programming)#Abstract_methods)，你仍然可以上移这个方法。到了那一步，你就到达了[模板方法模式](../模板方法模式/)模式，而反复进行函数上移常常会通向那里。

函数上移之所以重要，还因为它告诉读者的东西。一个定义在超类上的方法，是一份声明，表明这种事物的每一个种类都支持这种行为。一个被复制到四个子类中的三个之中的方法，会招来这样的问题：第四个是不是被忘记了？

## 做法

1. **检查这些方法，确认它们是完全相同的。** 如果它们不同，就用上面的准备手法重构它们，直到它们完全相同为止。每一步之后都运行测试。
2. **检查函数体中的每一次方法调用和字段引用都能从超类中解析出来。** 方法所使用的字段必须存在于超类之中；如果不存在，就先应用[字段上移](../字段上移/)。函数体所调用的方法必须存在于超类之上，要么作为具体的方法，要么作为抽象的声明。
3. **如果签名不同，就使用改变函数声明**，让它们成为你想要在超类上使用的同一个签名。
4. **在超类中创建一个新的方法，并把其中一个子类方法的函数体复制进去。** 按照调用方使用它的方式，把超类方法标记为 `protected` 或 `public`。
5. **编译。** 在 TypeScript 中，编译器会报告函数体所使用的、而超类没有的任何成员。如果一个被调用的方法确实是子类特定的，就在超类上把它声明为 `abstract`（这要求超类本身也是 `abstract` 的）。
6. **删除一个子类方法，并运行测试。** 这个子类现在继承了超类的版本。
7. **一次一个地删除剩下的子类方法，每删除一个之后都运行测试。**

在 `tsconfig.json` 中启用了 `noImplicitOverride` 之后，编译器会提供进一步的帮助：如果一个你忘记删除的子类方法仍然存在，它现在就需要 `override` 关键字，所以构建会标记出每一份残留的副本。

## 示例

一个计费系统对支付方式进行建模。银行卡支付和银行转账是一个共同的 `PaymentMethod` 的子类。两者都长出了一个判断一笔付款是否仍然可以退款的方法，也都长出了一个遵循同样形态的对账单描述。

```typescript
abstract class PaymentMethod {
  constructor(
    readonly paymentId: string,
    readonly amountCents: number,
    readonly capturedAt: Date,
  ) {}
}

class CardPayment extends PaymentMethod {
  constructor(
    paymentId: string,
    amountCents: number,
    capturedAt: Date,
    readonly last4: string,
  ) {
    super(paymentId, amountCents, capturedAt);
  }

  isRefundable(now: Date): boolean {
    const ageMs = now.getTime() - this.capturedAt.getTime();
    return ageMs <= 180 * 24 * 60 * 60 * 1000;
  }

  statementLine(): string {
    return `Card ending ${this.last4}: ${(this.amountCents / 100).toFixed(2)}`;
  }
}

class BankTransferPayment extends PaymentMethod {
  constructor(
    paymentId: string,
    amountCents: number,
    capturedAt: Date,
    readonly ibanSuffix: string,
  ) {
    super(paymentId, amountCents, capturedAt);
  }

  canRefund(asOf: Date): boolean {
    const days = (asOf.getTime() - this.capturedAt.getTime()) / 86_400_000;
    return days <= 180;
  }

  statementLine(): string {
    return `Transfer from account ...${this.ibanSuffix}: ${(this.amountCents / 100).toFixed(2)}`;
  }
}
```

可以看到两种重复。`isRefundable` 和 `canRefund` 用不同的名称和略有不同的计算做着同样的事情。`statementLine` 在两个类中有着同样的结构，但标签不同。

**第 1 步：让退款方法变得完全相同。** 使用改变函数声明把 `canRefund` 重命名为 `isRefundable`（并把它的参数重命名为 `now`），同时更新调用方。然后使用替换算法，让两个函数体使用同样的算术运算。顺手把魔法数字提取为一个常量。运行测试。

**第 2 步：上移退款方法。** 它所使用的每一个成员（`capturedAt`）都已经位于超类之上了，所以函数体可以原样搬移。

```typescript
const REFUND_WINDOW_MS = 180 * 24 * 60 * 60 * 1000;

abstract class PaymentMethod {
  constructor(
    readonly paymentId: string,
    readonly amountCents: number,
    readonly capturedAt: Date,
  ) {}

  isRefundable(now: Date): boolean {
    return now.getTime() - this.capturedAt.getTime() <= REFUND_WINDOW_MS;
  }
}
```

从 `CardPayment` 中删除 `isRefundable`，运行测试，然后从 `BankTransferPayment` 中删除它，并再次运行测试。

**第 3 步：借助一个抽象钩子上移对账单行。** 两个 `statementLine` 方法只在它们的标签上有所不同。在每一个子类中把标签提炼为一个名为 `statementLabel` 的方法，使剩下的函数体完全相同。然后上移 `statementLine`，并在超类上把 `statementLabel` 声明为 `abstract`。

```typescript
abstract class PaymentMethod {
  constructor(
    readonly paymentId: string,
    readonly amountCents: number,
    readonly capturedAt: Date,
  ) {}

  isRefundable(now: Date): boolean {
    return now.getTime() - this.capturedAt.getTime() <= REFUND_WINDOW_MS;
  }

  statementLine(): string {
    return `${this.statementLabel()}: ${(this.amountCents / 100).toFixed(2)}`;
  }

  protected abstract statementLabel(): string;
}

class CardPayment extends PaymentMethod {
  constructor(paymentId: string, amountCents: number, capturedAt: Date, readonly last4: string) {
    super(paymentId, amountCents, capturedAt);
  }

  protected override statementLabel(): string {
    return `Card ending ${this.last4}`;
  }
}

class BankTransferPayment extends PaymentMethod {
  constructor(paymentId: string, amountCents: number, capturedAt: Date, readonly ibanSuffix: string) {
    super(paymentId, amountCents, capturedAt);
  }

  protected override statementLabel(): string {
    return `Transfer from account ...${this.ibanSuffix}`;
  }
}
```

用法没有改变，而这正是检验一次正确重构的标准：

```typescript
const payments: PaymentMethod[] = [
  new CardPayment("pay_101", 4_250, new Date("2026-06-01"), "4242"),
  new BankTransferPayment("pay_102", 120_000, new Date("2026-01-15"), "3000"),
];

const now = new Date("2026-08-01");
for (const p of payments) {
  console.log(p.statementLine(), p.isRefundable(now) ? "(refundable)" : "");
}
```

退款期限现在位于一个地方，所以对政策的一次修改（比如，在某个市场中为银行转账设置一个更短的期限）会是在一个子类中的一次有意的覆写，而不是一次意外的分歧。而第三种支付方式，例如一个数字钱包，会免费得到退款规则和对账单格式；编译器会强制它提供一个标签。

## 何时使用

- **当两个或更多子类包含着同一个方法时。** 这是教科书式的情况：完全相同的函数体，完全相同的签名。
- **当子类方法以不同的名称、或者带着表面上的差异做着同样的工作时。** 通过改名和小的重构让它们变得完全相同，然后再上移。
- **当方法共享一个骨架、但在某一步上有所不同时。** 提炼出不同的那一步，上移骨架，并把那一步声明为抽象的。这会给你一个[模板方法模式](../模板方法模式/)。
- **在[提炼超类](../提炼超类/)之后。** 一旦两个不相关的类共享了一个新的父类，函数上移就是让它们共同的行为移入其中的方式。
- **当一种行为在概念上属于每一个子类型时。** 如果每一种支付方式都可以退款，父类就应当这样声明，即使今天只有两个子类。

## 何时不使用

- **当这些方法只是看起来相似时。** 两个有着完全相同代码的方法，可能编码的是两条只是在今天碰巧一致的不同业务规则。如果银行卡和转账的退款期限是由不同的法规设定的，那么把它们上移，就会把那些将会独立变化的规则耦合在一起。代码的重复并不总是知识的重复；参见[不要重复自己](../不要重复自己/)。
- **当并非每一个子类都应当拥有这个方法时。** 把一个方法上移，就是把它给了每一个子类，包括那些对它来说毫无意义的子类。一个随后从一个被继承的方法中抛出“不支持”的子类，表现出的是[被拒绝的遗赠](../被拒绝的遗赠/)，而且可能会破坏[里氏替换原则](../里氏替换原则/)。考虑为共享它的那些子类准备一个中间超类，或者一个委托对象。
- **当这个方法依赖于只有子类才拥有的状态时。** 如果上移它需要把好几个不相关的字段拖进父类之中，父类就会变成一个杂物袋。问一问这种行为是否应该改为属于一个独立的协作者。
- **当超类不是你的时。** 你无法把一个方法上移到一个框架的基类，或者另一个团队发布的类之中。引入你自己的中间超类，或者把共享的逻辑移进一个两个子类都会调用的函数之中。
- **当继承是错误的工具时。** 如果子类的存在只是为了共享代码，那么加深层次结构会让问题变得更糟。[以委托取代超类](../以委托取代超类/)和[组合优于继承](../组合优于继承/)值得优先考虑。

## 逆向重构

[函数下移](../函数下移/)把一个方法从超类搬移到真正使用它的那些子类之中。当一个被上移的方法最终被证明只与某些子类相关时，或者当各个子类的版本因为真实的业务原因而开始出现分歧时，使用它。

## 相关模式

- [函数下移](../函数下移/)：逆操作；当只有某些子类需要时，把行为下移。
- [字段上移](../字段上移/)：常常是一个前提条件，使被上移的方法可以看到它所使用的数据。
- [构造函数本体上移](../构造函数本体上移/)：针对重复的构造函数代码的同样手法，它需要特殊处理，因为构造函数并不以同样的方式被继承。
- [提炼超类](../提炼超类/)：创建出方法被上移进去的那个父类。
- [模板方法模式](../模板方法模式/)：当你上移一个方法骨架、并把抽象的步骤留在子类之中时所浮现出来的设计模式。
- [重复代码](../重复代码/)：这项重构所消除的异味。
- [函数参数化](../函数参数化/)：作为准备工作，合并那些只在一个值上有所不同的几乎完全相同的方法。
- [以委托取代超类](../以委托取代超类/)：当共享的行为不足以证明一种继承关系是合理的时的替代方案。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 12 章“Dealing with Inheritance”以函数上移开篇。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Pull Up Method”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/pullUpMethod.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的 Pull Up Method 条目，带有 Java 示例。
- William F. Opdyke，*Refactoring Object-Oriented Frameworks*，博士论文，伊利诺伊大学厄巴纳-香槟分校，1992 年。定义了让在层次结构中的类之间搬移成员能够保持行为不变的前置条件。
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。被上移的骨架所产生的模板方法模式。
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。“Form Template Method”把函数上移与提炼结合起来，以到达模板方法。
- Andrew Hunt 和 David Thomas，*The Pragmatic Programmer*，Addison-Wesley，1999 年。DRY 原则，以及重复的知识与重复的文本之间的区别。
- TypeScript 手册，“Classes”，涵盖了 `abstract` 成员和 `override` 关键字。<https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia，“Inheritance (object-oriented programming)”。<https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
