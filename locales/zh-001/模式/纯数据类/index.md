---
title: 纯数据类
slug: 纯数据类
category: code-smells
kind: code-smell
summary: 一个持有字段和访问器、却没有任何行为的类，而处理它的数据的逻辑住在其他类之中，那些类对它进行细致入微的操纵。
aliases:
  - 纯数据类
  - 数据类
  - 愚笨的数据容器
  - Dumb Data Holder
tags:
  - encapsulation
  - domain-modeling
  - refactoring
  - code-quality
related:
  - 贫血领域模型
  - 依恋情结
  - 内幕交易
  - 数据传输对象
  - 值对象
  - 封装记录
  - 移除设值函数
  - 告诉而非询问
---
# 纯数据类

## 概要

纯数据类有字段、getter、setter，除此之外什么也没有。就其本身而言，这并不是一种罪过。异味在于通常围绕着它的东西：其他类读取它的字段，作出决定，并把结果写回去，所以关于这份数据的规则住在除了数据旁边之外的每一个地方。Fowler 和 Beck 在 *Refactoring* 中把这样的类描述为愚笨的数据容器，它们几乎可以肯定正被其他类过于细致地操纵着。修复的办法是看一看谁在使用这些 getter 和 setter，然后把那些行为移进这个类之中。重要的例外是一个有意设计为不可变的记录，它在各个阶段之间或者跨越一个边界传递数据，那是没有问题的。

## 症状

- 一个其成员全部是公共字段、或者每个私有字段都配有一个 getter 和一个 setter、而没有任何做事情的方法的类。
- 每一个字段都有一个 setter，包括那些在创建之后本不应该改变的字段（一个 ID、一个创建日期、一个订单的货币）。
- 以这个类命名的服务、管理器或工具函数（`InvoiceService`、`InvoiceUtils`），其中包含着关于它的逻辑。
- 针对这个类的数据的同一个计算（一个总额、一次逾期检查、一次状态转换）在好几个调用方中被编写。
- 直接修改这个类的集合的调用方：`invoice.lines.push(...)`。
- 很容易达到的无效状态，因为类中没有任何东西能阻止一个调用方在 `paidAt = null` 的情况下设置 `status = "paid"`。
- 在调用方一侧，出现[依恋情结](../依恋情结/)：触及另一个对象的字段多于触及自己字段的函数。

## 危害

[封装](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming))不仅仅是隐藏字段。它关乎的是把一些数据的规则放在这些数据旁边，使得有一个地方来强制执行它们。一个纯数据类放弃了这个地方。规则仍然存在，但它们分散在各个调用方之中，而每一个调用方都在强制执行它自己版本的规则。

这会导致三个可以预见的问题。**不变式被破坏**：如果任何代码都可以设置任何字段，那么迟早会有代码设置出一种本应不可能出现的组合，而这个缺陷会在远离其起因的地方显现出来。**逻辑被重复**：三个服务各自计算一张发票的总额，而其中一个忘记了折扣。**修改会扩散**：改变数据的存储方式（一个 `dueDate` 字符串变成了一个 `Date`）意味着要编辑每一个调用方，而不是一个类。

纯数据类还会削弱你代码的词汇。一个能够 `recordPayment` 并回答 `isOverdue` 的 `Invoice` 读起来就像业务本身。一个有着八个 setter 的 `Invoice` 读起来就像一行数据库记录，而业务语言迁移到了过程式的服务之中，在那里更难被找到。

## 成因

- **数据库优先的设计。** 类是根据数据表生成的，或者是为了映射数据表而手工编写的，而行为被添加到了“别的地方”。
- **想要属性袋的框架。** 一些对象关系映射器和序列化器要求一个无参数的构造函数和公共的 setter，而团队把它当作了所有类的模型。
- **过于死板地理解分层架构。** “实体持有数据；服务持有逻辑”变成了一条规则，而不是一种权衡，从而产生了一个[贫血领域模型](../贫血领域模型/)。
- **只提取了一半的类。** 有人把相关的字段归入了一个类（这是很好的第一步），却在移动行为之前就停了下来。
- **在对象设计中使用函数式的习惯。** 普通数据加上函数是一种不错的风格，但把它与可变对象混在一起，会让你同时承担两者的代价。

## 示例

一个计费系统有一个持有数据的 `Invoice` 类，以及一个对它做一切事情的 `InvoiceService`。

```typescript
export interface InvoiceLine { description: string; quantity: number; unitPriceCents: number }

export class Invoice {
  id = "";
  customerId = "";
  lines: InvoiceLine[] = [];
  taxRate = 0;
  status: "draft" | "issued" | "paid" | "void" = "draft";
  issuedAt: Date | null = null;
  dueAt: Date | null = null;
  paidAt: Date | null = null;
  amountPaidCents = 0;
}

export class InvoiceService {
  total(invoice: Invoice): number {
    const net = invoice.lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
    return Math.round(net * (1 + invoice.taxRate));
  }

  issue(invoice: Invoice, now: Date): void {
    invoice.status = "issued";
    invoice.issuedAt = now;
    invoice.dueAt = new Date(now.getTime() + 30 * 86_400_000);
  }

  recordPayment(invoice: Invoice, cents: number, now: Date): void {
    invoice.amountPaidCents += cents;
    if (invoice.amountPaidCents >= this.total(invoice)) {
      invoice.status = "paid";
      invoice.paidAt = now;
    }
  }
}

// Somewhere else, in the reminders job:
function isOverdue(invoice: Invoice, now: Date): boolean {
  return invoice.status === "issued" && invoice.dueAt !== null && invoice.dueAt < now;
}

// And in an admin endpoint:
function addLateFee(invoice: Invoice): void {
  invoice.lines.push({ description: "Late fee", quantity: 1, unitPriceCents: 2_500 });
}
```

没有任何东西能阻止 `addLateFee` 修改一张已经付过款的发票，或者阻止一个调用方为一张草稿付款，或者阻止催缴作业和仪表盘对“逾期”的含义产生分歧。`recordPayment` 相信 `issue` 已经先被调用过了。每一条规则都只是一种约定。

使用[搬移函数](../搬移函数/)把行为移进这个类，用[封装记录](../封装记录/)和[封装集合](../封装集合/)隐藏字段，并用[移除设值函数](../移除设值函数/)去掉 setter，就得到了这样的结果：

```typescript
export interface InvoiceLine { readonly description: string; readonly quantity: number; readonly unitPriceCents: number }

type InvoiceStatus = "draft" | "issued" | "paid" | "void";

export class Invoice {
  readonly #lines: InvoiceLine[] = [];
  #status: InvoiceStatus = "draft";
  #dueAt: Date | null = null;
  #paidAt: Date | null = null;
  #amountPaidCents = 0;

  constructor(
    readonly id: string,
    readonly customerId: string,
    private readonly taxRate: number,
    private readonly paymentTermsDays = 30,
  ) {}

  get status(): InvoiceStatus { return this.#status; }
  get lines(): readonly InvoiceLine[] { return [...this.#lines]; }
  get paidAt(): Date | null { return this.#paidAt; }

  get totalCents(): number {
    const net = this.#lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
    return Math.round(net * (1 + this.taxRate));
  }

  get balanceCents(): number {
    return Math.max(0, this.totalCents - this.#amountPaidCents);
  }

  addLine(line: InvoiceLine): void {
    if (this.#status === "paid" || this.#status === "void") {
      throw new Error(`Cannot add lines to a ${this.#status} invoice`);
    }
    this.#lines.push(line);
  }

  issue(now: Date): void {
    if (this.#status !== "draft") throw new Error(`Invoice ${this.id} is already ${this.#status}`);
    if (this.#lines.length === 0) throw new Error("Cannot issue an empty invoice");
    this.#status = "issued";
    this.#dueAt = new Date(now.getTime() + this.paymentTermsDays * 86_400_000);
  }

  recordPayment(cents: number, now: Date): void {
    if (this.#status !== "issued") throw new Error(`Cannot pay a ${this.#status} invoice`);
    if (cents <= 0) throw new Error("Payment must be positive");
    this.#amountPaidCents += cents;
    if (this.balanceCents === 0) {
      this.#status = "paid";
      this.#paidAt = now;
    }
  }

  isOverdue(now: Date): boolean {
    return this.#status === "issued" && this.#dueAt !== null && this.#dueAt < now;
  }
}

// Usage
const invoice = new Invoice("INV-2026-0042", "cust-17", 0.2);
invoice.addLine({ description: "Consulting, March", quantity: 12, unitPriceCents: 15_000 });
invoice.issue(new Date("2026-04-01T00:00:00Z"));
if (invoice.isOverdue(new Date("2026-05-15T00:00:00Z"))) {
  invoice.addLine({ description: "Late fee", quantity: 1, unitPriceCents: 2_500 });
}
invoice.recordPayment(invoice.balanceCents, new Date("2026-05-16T00:00:00Z"));
console.log(invoice.status, invoice.paidAt?.toISOString());
```

不可能的状态现在真的不可能了：你无法为一张草稿付款，无法修改一张已付款的发票，也无法最终得到 `status === "paid"` 却没有 `paidAt`。“逾期”只有一个定义。`InvoiceService` 可能仍然存在，但它的工作缩减为编排：加载发票，调用它的一个方法，保存它，然后发布一个事件。

注意什么事情没有被做。这个类并没有得到一个 `toPdf` 或 `sendEmail` 方法。渲染和投递的变化原因与计费规则不同，所以它们留在其他通过 getter 读取发票的模块之中。治愈一个纯数据类并不意味着要把每一个相关的函数都拉进它里面；那条路通向一个[过大的类](../过大的类/)。

## 有效的重构手法

- [封装记录](../封装记录/)：用访问器取代公共字段，使你能够控制数据如何被读取和写入。
- [移除设值函数](../移除设值函数/)：对于那些在构造之后本不应该改变的字段，删除 setter，并在构造函数中设置它们。
- [封装集合](../封装集合/)：返回副本或只读视图，并添加强制执行规则的 `add` 和 `remove` 方法。
- [搬移函数](../搬移函数/)：把逻辑从使用 getter 和 setter 的调用方移进这个类之中。
- [提炼函数](../提炼函数/)：当一个调用方的函数只有一部分与这份数据有关时，先提取那一部分，然后移动它。
- [函数组合成类](../函数组合成类/)：当好几个自由函数都操作同一条记录时，把它们与那条记录一起放进一个类之中。

## 何时使用

在以下情况下，一个只有数据的类是正确的设计：

- 它是一个[数据传输对象](../数据传输对象/)或者 API 载荷类型，其工作是跨越一个边界（网络、进程、持久化）并被序列化。在它上面添加行为会把领域逻辑泄漏到传输层之中。
- 它是一个不可变的中间结果，例如在应用[拆分阶段](../拆分阶段/)之后在计算的各个阶段之间传递的记录。Fowler 把这列为主要的正当情况。
- 它是一个除了相等性之外没有任何有意义的行为的[值对象](../值对象/)，或者一个在启动时读取一次的配置记录。
- 代码有意地遵循一种函数式的风格：不可变的数据加上针对它的纯函数，任何地方都没有 setter。规则仍然住在一个模块之中，只是不在一个类上。
- 它是一个只为一个视图提供数据的读模型或报表行。

## 何时不使用

在以下情况下，把行为移进这个类：

- 它的字段是可变的，并且被好几个其他类所修改。
- 它有着目前由调用方来强制执行（或者未能强制执行）的不变式（状态转换、总额、范围）。
- 针对它的数据的同一个计算出现在不止一个地方。
- 它位于领域的中心（一个订单、一个账户、一张发票），在那里业务规则正是代码的要点所在。

## 相关模式

- [贫血领域模型](../贫血领域模型/)：当大多数领域类都是纯数据类、而所有的逻辑都住在服务之中时所导致的架构反模式。
- [依恋情结](../依恋情结/)：调用方一侧的镜像异味；一个不断伸手到一个纯数据类之中的函数，通常属于那个类。
- [内幕交易](../内幕交易/)：当操纵发生在模块之间时，纯数据类常常就是被交易的货物。
- [数据传输对象](../数据传输对象/)：一个位于边界处的、正当的、有意设计的只有数据的类。
- [值对象](../值对象/)：小型的不可变对象，常常以数据为中心，但具有按值判断的相等性和验证。
- [告诉而非询问](../告诉而非询问/)：告诉你要向发票发送一个命令、而不是读取它的字段并替它作出决定的指导原则。
- [让非法状态无法表示](../让非法状态无法表示/)：在类型层面对封装的一种补充，用于防止字段的无效组合。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，第 3 章“Bad Smells in Code”（与 Kent Beck 合写）。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“AnemicDomainModel”，martinfowler.com，2003 年。<https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler，“TellDontAsk”，martinfowler.com，2013 年。<https://martinfowler.com/bliki/TellDontAsk.html>
- Martin Fowler，在线重构目录，“Encapsulate Record”。<https://refactoring.com/catalog/encapsulateRecord.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年，第 6 章“Objects and Data Structures”。
- William C. Wake，*Refactoring Workbook*，Addison-Wesley，2003 年。
- Wikipedia，“Code smell”。<https://en.wikipedia.org/wiki/Code_smell>
