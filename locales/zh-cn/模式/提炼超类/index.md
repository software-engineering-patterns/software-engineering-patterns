---
title: 提炼超类
slug: 提炼超类
category: refactorings
kind: refactoring
summary: 当两个类做着相似的事情时，创建一个共同的父类，并把它们共享的字段和方法搬移进去，使共享的行为只被编写一次。
aliases:
  - 提炼超类
  - Extract Superclass
tags:
  - refactoring
  - inheritance
  - duplication
related:
  - 函数上移
  - 字段上移
  - 构造函数本体上移
  - 提炼类
  - 折叠继承体系
  - 重复代码
  - 异曲同工的类
  - 以委托取代超类
---
# 提炼超类

## 概要

提炼超类为两个或更多共享字段和行为的类创建一个新的父类，然后把共享的部分上移到其中。之后，每一个原来的类只保留使它与众不同的东西。它是针对分散在各个类之中的[重复代码](../重复代码/)的、基于继承的回答；它的基于组合的兄弟手法是[提炼类](../提炼类/)。Martin Fowler 在 *Refactoring* 第 2 版的第 12 章中介绍了它，把它作为一连串更小的手法：[字段上移](../字段上移/)、[函数上移](../函数上移/)和[构造函数本体上移](../构造函数本体上移/)。

## 动机

相似的类会因为一些无辜的原因而出现。两个团队构建了两项功能。一个类因为截止日期就在明天而被复制并改编。第二种文档在第一种文档出现一年之后被添加进来，而显而易见的起点就是第一种。结果是两个类有着名称略有不同的同样的字段、以略有不同的方式做着同样事情的方法，以及只落在其中一个而没有落在另一个之上的缺陷修复。

提炼超类为共同的概念命名，并给共享的代码一个家。Fowler 明确指出，这并不需要一个宏大的预先设计。一种常见的面向对象设计观点认为，你应当根据一个现实世界的分类体系（“经理是一名员工”）来规划层次结构。他论证说，在实践中，许多好的层次结构是在程序演进的过程中被发现的：你注意到两个类在做着同样的事情，于是把共性上移。由此产生的超类常常会为一个领域专家早已有词可以称呼、而代码中却没有的概念命名。

需要它的信号：

- 两个类有好几个含义相同的字段，即使名称不同（`customerId` 和 `clientId`）。
- 两个类有目的相同、函数体几乎相同的方法。
- 调用方以同样的方式对待这两个类，并希望通过一个共同的类型来接收其中任何一个。
- 两个类是[异曲同工的类](../异曲同工的类/)：同样的工作，不匹配的方法名。重命名它们使之一致常常是第一步，然后紧接着就是一个超类。

**提炼超类还是提炼类？** 两者都会消除类之间的重复。提炼超类使用[继承](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming))；提炼类使用[委托](../委托/)，让每一个原来的类都持有一个新的共享组件的实例。Fowler 的建议是，当这些类确实是同一个概念的不同种类时，先尝试提炼超类，因为它更简单，并且要记住，如果继承以后成为了一个问题，还有[以委托取代超类](../以委托取代超类/)可用。如果共享的代码是一种能力而不是一种身份（“两者都可以被定价”、“两者都保留着一份审计记录”），或者如果其中任何一个类已经有了一个超类，就直接使用提炼类。

## 做法

这些步骤遵循 Fowler 的第 2 版。每一步之后都进行测试。

1. **创建一个空的超类**，并让原来的类继承它。如果需要，就对构造函数使用[改变函数声明](../改变函数声明/)，使它们可以调用 `super`。
2. **测试。**
3. **一次一个地上移共同的元素。** 对共享的初始化使用[构造函数本体上移](../构造函数本体上移/)，对共享的方法使用[函数上移](../函数上移/)，对共享的字段使用[字段上移](../字段上移/)。如果两个字段或方法以不同的名称表示着同样的东西，就先重命名。字段通常先上移，因为方法依赖于它们。
4. **看一看子类中还剩下什么。** 在两个方法共享大部分函数体的地方，对共同的部分使用[提炼函数](../提炼函数/)，并把它上移。在两个方法有着同样的轮廓、但步骤不同的地方，考虑一个[模板方法模式](../模板方法模式/)：轮廓上移，而步骤作为抽象方法留在下面。
5. **检查客户端。** 那些使用了任何一个原来的类的代码，常常可以改为依赖于超类类型。大部分长期的价值就在于此。

顺序很重要。一次搬移一个部分，并在每一次搬移之后都让测试通过，会把一件感觉像是一次大规模重新设计的事情，变成十几个枯燥而安全的步骤。

## 示例

一个计费系统有发票和贷项通知单。它们是由不同的人在不同的时间编写的。

```typescript
interface BillingLine {
  description: string;
  quantity: number;
  unitPriceCents: number;
}

export class Invoice {
  private readonly lines: BillingLine[] = [];

  constructor(
    readonly number: string,
    readonly customerId: string,
    readonly issuedOn: Date,
    readonly dueOn: Date,
  ) {}

  addLine(line: BillingLine): void {
    this.lines.push(line);
  }

  totalCents(): number {
    let total = 0;
    for (const l of this.lines) total += l.quantity * l.unitPriceCents;
    return total;
  }

  isOverdue(today: Date): boolean {
    return today > this.dueOn && this.totalCents() > 0;
  }

  heading(): string {
    return `INVOICE ${this.number} for ${this.customerId}, issued ${this.issuedOn.toISOString().slice(0, 10)}`;
  }
}

export class CreditNote {
  private readonly items: BillingLine[] = [];

  constructor(
    readonly noteNumber: string,
    readonly clientId: string,
    readonly createdOn: Date,
    readonly originalInvoiceNumber: string,
  ) {}

  add(item: BillingLine): void {
    this.items.push(item);
  }

  amountCents(): number {
    return this.items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0);
  }

  heading(): string {
    return `CREDIT NOTE ${this.noteNumber} for ${this.clientId}, issued ${this.createdOn.toISOString().slice(0, 10)} (refs ${this.originalInvoiceNumber})`;
  }
}
```

两者都有一个编号、一位客户、一个开具日期、一组明细行、一个总额以及一个标题。会计导出需要遍历“所有的计费单据”，而今天它有两个循环。

**第 0 步：让名称一致。** 在搬移任何东西之前，先进行重命名，使相同的东西有相同的名称：把 `noteNumber` 改为 `number`，把 `clientId` 改为 `customerId`，把 `createdOn` 改为 `issuedOn`，把 `add` 改为 `addLine`，把 `amountCents` 改为 `totalCents`。每一次改名都是它自己的一项小重构，中间穿插着测试。

**第 1 到第 3 步：一个空的超类，然后上移字段、构造函数本体和方法。**

**第 4 步：标题共享一个轮廓。** 两者都构建“标签 编号 for 客户, issued 日期”，而贷项通知单还会添加一个后缀。轮廓上移；不同的部分变成抽象的或可覆写的。

```typescript
export abstract class BillingDocument {
  protected readonly lines: BillingLine[] = [];

  constructor(
    readonly number: string,
    readonly customerId: string,
    readonly issuedOn: Date,
  ) {}

  addLine(line: BillingLine): void {
    this.lines.push(line);
  }

  totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  heading(): string {
    const date = this.issuedOn.toISOString().slice(0, 10);
    return `${this.label} ${this.number} for ${this.customerId}, issued ${date}${this.headingSuffix()}`;
  }

  protected abstract get label(): string;

  protected headingSuffix(): string {
    return "";
  }

  /** Signed amount for the ledger: invoices are debits, credit notes are credits. */
  abstract ledgerAmountCents(): number;
}

export class Invoice extends BillingDocument {
  constructor(number: string, customerId: string, issuedOn: Date, readonly dueOn: Date) {
    super(number, customerId, issuedOn);
  }

  protected get label(): string {
    return "INVOICE";
  }

  isOverdue(today: Date): boolean {
    return today > this.dueOn && this.totalCents() > 0;
  }

  ledgerAmountCents(): number {
    return this.totalCents();
  }
}

export class CreditNote extends BillingDocument {
  constructor(number: string, customerId: string, issuedOn: Date, readonly originalInvoiceNumber: string) {
    super(number, customerId, issuedOn);
  }

  protected get label(): string {
    return "CREDIT NOTE";
  }

  protected override headingSuffix(): string {
    return ` (refs ${this.originalInvoiceNumber})`;
  }

  ledgerAmountCents(): number {
    return -this.totalCents();
  }
}
```

**第 5 步：客户端使用超类。** 会计导出缩减为对共享类型的单个循环。

```typescript
function exportLedger(documents: readonly BillingDocument[]): string[] {
  return documents.map(
    (d) => [d.issuedOn.toISOString().slice(0, 10), d.number, d.customerId, d.ledgerAmountCents()].join(","),
  );
}

const inv = new Invoice("INV-2041", "CUST-88", new Date("2026-05-01"), new Date("2026-05-31"));
inv.addLine({ description: "Consulting, May", quantity: 12, unitPriceCents: 15_000 });

const cn = new CreditNote("CN-0007", "CUST-88", new Date("2026-05-20"), "INV-2041");
cn.addLine({ description: "Goodwill discount", quantity: 1, unitPriceCents: 20_000 });

console.log(exportLedger([inv, cn]));
console.log(cn.heading()); // CREDIT NOTE CN-0007 for CUST-88, issued 2026-05-20 (refs INV-2041)
```

有两部分被有意地留在了子类之中。`dueOn` 和 `isOverdue` 只属于发票；一张贷项通知单永远不会逾期。`originalInvoiceNumber` 只属于贷项通知单。抵制住用可选字段把这些“为了对称”而上移的诱惑；那正是一个超类变成一个杂物抽屉、而子类开始继承它们所拒绝的东西（[被拒绝的遗赠](../被拒绝的遗赠/)异味）的方式。

这次提炼还让一个真实的领域概念浮出了水面。财务团队一直在说“计费单据”；代码现在也这样说了，而过去在导出中重复出现的分类账符号惯例，现在与单据本身放在了一起。

## 何时使用

- **当两个或更多类共享字段和行为、并且确实是同一种事物的不同种类时。** 发票和贷项通知单都是计费单据；储蓄账户和支票账户都是账户。
- **当调用方想要统一地对待这些类时。** 一个共同的超类型让一个循环、一个函数签名或者一个集合可以容纳它们全部。
- **当一个修复总是不得不被应用两次时。** 兄弟类中重复的逻辑会逐渐偏离。一个统一的家会阻止这种偏离。
- **当你看到同样的轮廓、却有不同的步骤时。** 提炼超类为一个[模板方法模式](../模板方法模式/)做好了准备，而它常常是这种重复最干净的形式。
- **当这些类还没有超类时。** 在像 TypeScript 这样的单继承语言中，这个位置是空着的，所以使用它的代价很小。

## 何时不使用

- **当共享的代码是一种能力、而不是一种身份时。** 如果一个 `Invoice` 和一个 `Shipment` 都需要格式化地址，那么一个它们都会使用的地址格式化器，比一个虚假的共同父类更好。使用[提炼类](../提炼类/)。
- **当其中任何一个类已经继承了别的东西时。** TypeScript 是单继承的。使用[提炼类](../提炼类/)或者一个共享的函数模块。
- **当相似性是巧合时。** 两个今天碰巧共享三行代码、但会因为不同的原因而演进的类，应当保持分开；通过一个超类把它们耦合起来，会把它们的未来捆绑在一起。
- **当子类会需要覆写你所上移的大部分东西时。** 这是一个迹象，表明那些“共同的”行为并不共同。一个满是每一个子类都会覆写的方法的超类，比没有超类更糟糕。
- **当层次结构会变得很深时。** 在一个现有的两层层次结构之上再增加一层，会让读者为了理解一个方法而爬过好几个文件，也就是[溜溜球问题](../溜溜球问题/)。

## 逆向重构

没有一个确切的逆操作。当一个你提炼出来的超类最终只剩下一个几乎没有增加什么东西的子类时，[折叠继承体系](../折叠继承体系/)会把两者合并。当继承最终被证明是错误的关系时，[以委托取代超类](../以委托取代超类/)会保留共享的代码，但把它变成一个组件。

## 相关模式

- [函数上移](../函数上移/)、[字段上移](../字段上移/)和[构造函数本体上移](../构造函数本体上移/)：构成提炼超类的各个单独的手法。
- [提炼类](../提炼类/)：基于组合的替代方案；对于共享的能力，或者当超类的位置已被占用时，优先使用它。
- [折叠继承体系](../折叠继承体系/)：合并一个不再有足够差异、不足以证明需要两个类的父类和子类。
- [以委托取代超类](../以委托取代超类/)：如果提炼出来的继承以后被证明是错误的，这就是出路。
- [模板方法模式](../模板方法模式/)：当共享的代码是一个带有可变步骤的轮廓时，你常常最终会得到的模式。
- [重复代码](../重复代码/)：这项重构所处理的异味。
- [异曲同工的类](../异曲同工的类/)：以不同的名称做着同样工作的类，常常是一个先兆。
- [被拒绝的遗赠](../被拒绝的遗赠/)：如果你上移了只有某些子类才想要的东西，你就会得到它。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 12 章“Dealing with Inheritance”涵盖了提炼超类以及各项上移重构。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Extract Superclass”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/extractSuperclass.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。
- William F. Opdyke，*Refactoring Object-Oriented Frameworks*，博士论文，伊利诺伊大学厄巴纳-香槟分校，1992 年。包括对从现有的类创建抽象超类的早期形式化论述。
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。模板方法模式，以及关于继承与组合的讨论。
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。当兄弟方法共享一个轮廓时，“Form Template Method”从提炼超类停下的地方接着进行。
- TypeScript 手册，“Classes”，包括 `extends`、抽象类和 `override`。<https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia，“Inheritance (object-oriented programming)”。<https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
