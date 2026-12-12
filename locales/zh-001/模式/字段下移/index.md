---
title: 字段下移
slug: 字段下移
category: refactorings
kind: refactoring
summary: 把一个字段从超类搬移到真正使用它的那一个子类或少数几个子类之中，使其他子类不再携带对它们来说毫无意义的状态。
aliases:
  - 字段下移
  - Push Down Field
tags:
  - refactoring
  - inheritance
  - cohesion
  - object-oriented
related:
  - 字段上移
  - 函数下移
  - 被拒绝的遗赠
  - 临时字段
  - 过大的类
  - 以子类取代类型码
  - 移除子类
---
# 字段下移

## 概要

字段下移把一个字段从一个超类中移出，搬移到使用它的那一个或那几个子类之中。其他每一个子类都不再继承一个它从来不会读取的值。它是[字段上移](../字段上移/)的逆操作，而且它通常紧随[函数下移](../函数下移/)之后：一旦使用某份状态的行为已经搬移到了一个子类之中，这份状态就应该跟过去。

## 动机

超类往往会积累字段。一个类的第一个版本对一种事物进行建模，所以它所有的字段都是有意义的。后来，为了各种变体而分出了子类，但原来的字段还留在原处。或者一个字段被添加到父类之中，因为那是方便的地方，即使只有一个子类需要它。随着时间的推移，超类携带着一堆字段，而每一个子类只使用其中的一部分，每一个实例都保存着几个永远是 `null`、`0` 或空字符串的值。

这带来的代价不只是浪费内存，而内存很少是问题所在：

- **它模糊了每一个子类是什么。** 一位查看超类的读者看到了一个透支额度，就会假设每一个账户都可以透支。他们必须阅读每一个子类，才能发现实际上只有一个子类在使用它。
- **它迫使使用占位值。** 其他子类的构造函数为一个并不适用的值传入 `0`、`null` 或 `undefined`。[类型系统](https://en.wikipedia.org/wiki/Type_system)帮不上忙，因为这个字段在超类中的类型必须允许每一个子类的占位值。
- **它会招来缺陷。** 遍历所有实例的通用代码可能会读取这个字段，并把占位值当作真实的值。一个透支额度为零的储蓄账户在技术上是有效的数据，所以没有任何东西能阻止一份报表把它加进总和之中。
- **它是[被拒绝的遗赠](../被拒绝的遗赠/)的一种形式。** 子类继承了它们用不上的状态，这是继承了它们无法履行的方法在数据方面的对应物。

Fowler 的指导很简短：如果一个字段只被一个子类、或者一小部分子类使用，就把它搬移到那些子类之中。在 TypeScript 中，这一手法还会改善类型。一个在父类上因为某些子类没有值而为 `number | null` 的字段，可以在那个总是有值的子类上成为一个普通的、必需的 `number`。

## 做法

1. **找到这个字段的每一处使用。** 包括超类、子类以及外部代码中的读取和写入。在 TypeScript 中，你的编辑器的“查找所有引用”可以穿透继承关系。
2. **在每一个需要它的子类中声明这个字段。** 如果原来是超类构造函数初始化它的，就改为让子类构造函数接收这个值并为它赋值。
3. **从超类中移除这个字段。** 同时移除它的构造函数参数，并更新每一个子类中的 `super(...)` 调用。
4. **编译。** 每一次通过一个超类类型的变量进行的引用现在都会失败。对于每一处，要么把类型收窄到子类，要么用[函数下移](../函数下移/)下移包含这个引用的方法。
5. **如果你在第 2 步中出于谨慎在某个不需要它的子类中也声明了它，就从那个子类中移除这个字段。**
6. **如果超类版本允许占位值，就收紧子类声明上的类型**：去掉 `| null`、`| undefined` 或可选标记。
7. **运行测试。**

如果第 4 步在以多态方式读取这个字段的代码中产生了许多错误，就停下来重新考虑。这个字段可能是每一个子类的含义的一部分，只是每一个子类都有一个不同的值，在那种情况下，它属于父类。

## 示例

一个银行应用程序对账户进行建模。透支保护是在支票账户还是唯一一种账户时被添加到 `Account` 超类之中的。储蓄账户和定期存单（CD）账户是后来才出现的，它们继承了这个字段。

```typescript
abstract class Account {
  constructor(
    readonly accountNumber: string,
    protected balanceCents: number,
    readonly overdraftLimitCents: number,
  ) {}

  get balance(): number {
    return this.balanceCents;
  }

  abstract canWithdraw(amountCents: number): boolean;

  withdraw(amountCents: number): void {
    if (!this.canWithdraw(amountCents)) throw new Error("insufficient funds");
    this.balanceCents -= amountCents;
  }
}

class CheckingAccount extends Account {
  canWithdraw(amountCents: number): boolean {
    return this.balanceCents + this.overdraftLimitCents >= amountCents;
  }
}

class SavingsAccount extends Account {
  constructor(accountNumber: string, balanceCents: number, readonly interestRateBps: number) {
    super(accountNumber, balanceCents, 0); // savings accounts cannot go overdrawn
  }

  canWithdraw(amountCents: number): boolean {
    return this.balanceCents >= amountCents;
  }
}

class CertificateOfDeposit extends Account {
  constructor(accountNumber: string, balanceCents: number, readonly maturesOn: Date) {
    super(accountNumber, balanceCents, 0);
  }

  canWithdraw(_amountCents: number): boolean {
    return new Date() >= this.maturesOn;
  }
}

// Somewhere in the risk reporting module
function totalOverdraftExposure(accounts: Account[]): number {
  return accounts.reduce((sum, a) => sum + a.overdraftLimitCents, 0);
}
```

只有 `CheckingAccount` 会读取 `overdraftLimitCents`。另外两个传入一个硬编码的 `0`，并带着一条注释，解释这个值对它们来说毫无意义。风险报表对所有账户的这个字段求和，由于那些零，它在今天碰巧给出了正确的答案。如果以后有人错误地用一个非零值构造了一个储蓄账户，报表就会悄无声息地高估风险敞口。

**第 1 步。** 引用之处有：`CheckingAccount.canWithdraw`、两个 `super` 调用以及 `totalOverdraftExposure`。

**第 2 步和第 3 步：在子类上声明它，从超类中移除它。**

```typescript
abstract class Account {
  constructor(
    readonly accountNumber: string,
    protected balanceCents: number,
  ) {}

  get balance(): number {
    return this.balanceCents;
  }

  abstract canWithdraw(amountCents: number): boolean;

  withdraw(amountCents: number): void {
    if (!this.canWithdraw(amountCents)) throw new Error("insufficient funds");
    this.balanceCents -= amountCents;
  }
}

class CheckingAccount extends Account {
  constructor(accountNumber: string, balanceCents: number, readonly overdraftLimitCents: number) {
    super(accountNumber, balanceCents);
  }

  canWithdraw(amountCents: number): boolean {
    return this.balanceCents + this.overdraftLimitCents >= amountCents;
  }
}

class SavingsAccount extends Account {
  constructor(accountNumber: string, balanceCents: number, readonly interestRateBps: number) {
    super(accountNumber, balanceCents);
  }

  canWithdraw(amountCents: number): boolean {
    return this.balanceCents >= amountCents;
  }
}

class CertificateOfDeposit extends Account {
  constructor(accountNumber: string, balanceCents: number, readonly maturesOn: Date) {
    super(accountNumber, balanceCents);
  }

  canWithdraw(_amountCents: number): boolean {
    return new Date() >= this.maturesOn;
  }
}
```

“储蓄账户不能透支”这条注释不见了，因为代码现在说出了这一点：一个储蓄账户没有可以设置的透支额度。

**第 4 步：修复风险报表。** 编译器拒绝了对一个 `Account` 访问 `a.overdraftLimitCents`。把类型收窄到真正拥有这个字段的那些账户：

```typescript
function totalOverdraftExposure(accounts: readonly Account[]): number {
  return accounts
    .filter((a): a is CheckingAccount => a instanceof CheckingAccount)
    .reduce((sum, a) => sum + a.overdraftLimitCents, 0);
}

// Usage
const accounts: Account[] = [
  new CheckingAccount("CHK-0091", 12_500, 50_000),
  new SavingsAccount("SAV-0442", 1_250_000, 425),
  new CertificateOfDeposit("CD-0007", 500_000, new Date("2027-09-30")),
];

console.log(totalOverdraftExposure(accounts)); // 50000
```

答案是一样的，但报表现在说出了它的意思：透支风险敞口来自支票账户。当银行推出一项带有它自己的类似透支额度的企业信贷额度时，编译器不会悄无声息地把它包括进来或排除在外；必须有人做出决定。

## 何时使用

- **当只有一个子类、或者一小部分子类使用一个超类字段时。** 把它搬移到它被读取的地方。
- **当其他子类为这个字段传入占位值时。** 那些传入 `0`、`null` 或 `""`、并带着一条解释它并不适用的注释的构造函数，是最清晰的信号。
- **在[函数下移](../函数下移/)之后。** 一旦使用这个字段的方法已经搬移到了一个子类之中，这个字段通常就没有理由再留在父类之中了。
- **当超类字段的类型比任何子类所需要的都更宽松时。** 一个在父类上因为某些子类缺少值而类型为 `number | null` 的字段，在那个总是有值的子类上会成为一个必需的 `number`。
- **当超类正在变成一个[过大的类](../过大的类/)时。** 下移那些属于特定变体的字段，是缩小它最简单的方式之一。
- **在[以子类取代类型码](../以子类取代类型码/)之后。** 那些只适用于旧类型码的某一个值的字段，属于那个值的新子类。

## 何时不使用

- **当每一个子类都以它自己的值使用这个字段时。** 一个其值因子类而异的字段仍然是共享的状态。那些按照政策对储蓄账户为零、但风险系统必须统一处理的透支额度，作为一个超类字段，或者作为一个由每一个子类实现的抽象 getter，可能会更好。
- **当大多数子类都使用它时。** 把一个字段下移到九个子类中的八个之中，会把它的声明和初始化重复八次。改为为那八个子类引入一个中间超类。
- **当超类自己的方法会读取这个字段时。** 如果不同时下移那些方法，或者用一个抽象的钩子取代这次读取，你就无法下移它。先完成方法方面的工作。
- **当这个字段是一个被持久化或被序列化的形态的一部分时。** 如果超类用[单表继承](../单表继承/)映射到单张数据库表，或者对象被序列化为一个固定的 JSON 模式，那么在代码中搬移这个字段可能需要一次相应的数据迁移。那没有问题，但要做好计划；它不是一项纯粹局部的重构。
- **当这个字段位于一个已发布的基类之中时。** 通过超类类型读取它的外部代码会坏掉。

## 逆向重构

[字段上移](../字段上移/)把一个字段从子类搬移到它们的超类之中。当好几个子类都为了同样的目的各自声明了同一个字段时，使用它。在两个方向上起决定作用的问题都是：这个字段对层次结构中的每一种对象是否都有意义。

## 相关模式

- [字段上移](../字段上移/)：逆操作；当每一个子类都共享某份状态时，把它上移。
- [函数下移](../函数下移/)：通常先应用它，使这个字段的读取方已经位于子类之中。
- [被拒绝的遗赠](../被拒绝的遗赠/)：子类继承它们从不使用的字段，是这种异味的一种形式。
- [临时字段](../临时字段/)：一种相关的异味，其中一个字段只在某些时候才有意义；当“某些时候”对应于一种对象时，把它下移到一个子类之中就是一种疗法。
- [过大的类](../过大的类/)：塞满了特定于变体的字段的超类，会通过这项重构而缩小。
- [以子类取代类型码](../以子类取代类型码/)：创建出字段被下移进去的那些子类。
- [移除子类](../移除子类/)：当子类不再物有所值时，针对整个层次结构的相反方向。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 12 章“Dealing with Inheritance”。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Push Down Field”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/pushDownField.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的 Push Down Field 条目。
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。单表继承及其替代方案，当被下移的字段需要持久化时与之相关。<https://martinfowler.com/books/eaa.html>
- William F. Opdyke，*Refactoring Object-Oriented Frameworks*，博士论文，伊利诺伊大学厄巴纳-香槟分校，1992 年。对在层次结构中的类之间搬移变量的早期分析。
- TypeScript 手册，“Narrowing”，涵盖了 `instanceof` 收窄和类型谓词。<https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia，“Inheritance (object-oriented programming)”。<https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
