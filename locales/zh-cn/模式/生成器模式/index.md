---
title: 生成器模式
slug: 生成器模式
category: object-oriented-design
kind: pattern
summary: 把复杂对象的分步构造过程与它的最终表示分离开来，使同样的步骤能够产生有效的、通常不可变的结果。
aliases: []
tags:
  - gof
  - creational
  - immutability
  - fluent-api
related:
  - 抽象工厂模式
  - 工厂方法模式
  - 流式接口
  - 不可变对象
  - 组合模式
  - 引入参数对象
  - 过长参数列表
  - 类型状态
---
# 生成器模式

## 概要

生成器模式把复杂对象的构造工作移到一个单独的对象中，这个对象一步一步地收集各个部件，并在最后产出结果。调用者只设置自己需要的东西，按照易读的顺序进行，而生成器在交出对象之前检查整体是否有效。同样的构造步骤还可以驱动不同的生成器，为同一事物产生不同的表示。

## 意图

将一个复杂对象的构建与它的表示分离，使得同样的构建过程可以创建不同的表示。这是《[设计模式](https://en.wikipedia.org/wiki/Design_Patterns)》一书的措辞。在日常代码中，第二个意图已经变得同样常见：构建一个带有许多可选部件的对象，既不需要一个谁也读不懂的构造函数，也不暴露一个构建了一半的对象。

## 问题

你正在为一家订阅制企业编写开票模块。一张发票包含客户、币种、开票日期、根据付款条件推算出的到期日、一个或多个明细行、可选的折扣、可选的采购订单号、税务设置以及备注。有些字段依赖于其他字段：到期日由开票日期和付款条件得出，折扣不能超过小计，而每一个明细行都必须使用发票的币种。

第一次尝试是一个构造函数：

```typescript
const invoice = new Invoice("cus_88", "USD", new Date(), 30, lines, undefined, 0.0725, undefined, "Thanks!", true);
```

不打开这个类，没有人能说清 `30`、`0.0725` 或 `true` 是什么意思。把两个数字对调，照样能编译通过。增加一个字段，就要改动每一个调用点。这就是[过长参数列表](../过长参数列表/)这种代码异味，而老式 Java 代码中通常的变通办法，即“伸缩构造函数”（一串参数越来越多的重载），只是把问题藏了起来。

第二次尝试把一切都变成可变的，并使用设置方法。现在，一张发票可以没有明细行，可以到期日早于开票日期，也可以在加入明细行之后再改变币种。每个使用者都不得不再检查一遍有效性，而如果有人忘了调用某个设置方法，一张配置了一半的发票就可能流入 PDF 渲染器。

随后财务部门又要求把同样的发票数据渲染成 PDF、渲染成提交给政府门户的电子发票 XML 文档，以及渲染成纯文本的邮件摘要。遍历发票并输出抬头、明细行和合计的代码每次都一样；只有输出格式不同。

## 背景与制约因素

- **部件很多，其中大多数是可选的。** 带有十几个位置参数的构造函数既难以阅读又脆弱。
- **完成后的对象应当有效，最好是不可变的。** 你希望在创建时一次性检查不变式，而不是在每次使用时检查。
- **构造过程有顺序或规则。** 有些部件依赖于其他部件，有些组合是非法的。
- **同样的组装步骤可以面向不同的输出。** 一份文档、一封邮件和一个数据文件，都可以通过对数据的同一次遍历来构建。
- **调用点的可读性很重要。** 构造代码被阅读的次数远多于被编写的次数，而且常常出现在测试中。
- **额外的类型是有代价的。** 生成器让它所构建的类的接口面积翻了一倍。

## 解决方案

创建一个生成器对象，它通过具名方法累积各个部件，并暴露一个最终的 `build()`（或 `getResult()`）方法。`build()` 校验累积的状态并返回完成的产品，这个产品通常是一个[不可变对象](https://en.wikipedia.org/wiki/Immutable_object)。于是产品的构造函数可以是私有的，或者只接受一条已经校验过的记录。

GoF 中的参与者包括：

- **生成器（Builder）**：声明构造步骤的接口，例如 `addHeader`、`addLine`、`addTotals`。
- **具体生成器（Concrete builders）**：为一种表示实现这些步骤并暴露结果，例如 `TextStatementBuilder` 和 `HtmlStatementBuilder`。
- **指导者（Director）**：可选；知道步骤的顺序，并驱动任意一个生成器完成这些步骤。
- **产品（Product）**：被构建的对象。

更常见的现代形式由 Joshua Bloch 的 *Effective Java* 推广开来，它去掉了指导者和生成器接口。每个产品对应一个生成器，它的方法返回 `this`，使调用能够链接成[流式接口](../流式接口/)，而 `build()` 是进行校验的唯一关口。两种形式共享同一个核心思想：构造是一项独立的职责，与产品本身相分离。

## 结构

```mermaid
classDiagram
    class StatementDirector {
        +render(invoice, builder)
    }
    class StatementBuilder {
        <<interface>>
        +header(invoice)
        +line(item)
        +totals(invoice)
        +result() string
    }
    class TextStatementBuilder
    class HtmlStatementBuilder
    class InvoiceBuilder {
        +forCustomer(id) InvoiceBuilder
        +addLine(line) InvoiceBuilder
        +dueInDays(n) InvoiceBuilder
        +build() Invoice
    }
    class Invoice {
        <<immutable>>
    }
    StatementDirector --> StatementBuilder : drives
    StatementBuilder <|.. TextStatementBuilder
    StatementBuilder <|.. HtmlStatementBuilder
    InvoiceBuilder ..> Invoice : creates
```

这张图展示了两种形式。在右边，`InvoiceBuilder` 收集各个部件，只有在 `build()` 成功时才创建一个不可变的 `Invoice`。在左边，指导者知道一份对账单的顺序（抬头、每个明细行、合计），并驱动交给它的任何一个 `StatementBuilder`；每个具体生成器把同样的步骤变成不同的表示。

## 示例

先看流式形式。产品是一个被冻结的值，它的构造函数是私有的，所以得到它的唯一途径就是通过生成器。

```typescript
type Currency = "USD" | "EUR" | "GBP";

interface InvoiceLine { readonly sku: string; readonly description: string; readonly quantity: number; readonly unitPriceCents: number }

class Invoice {
  private constructor(
    readonly customerId: string,
    readonly currency: Currency,
    readonly issuedOn: Date,
    readonly dueOn: Date,
    readonly lines: readonly InvoiceLine[],
    readonly discountCents: number,
    readonly taxRate: number,
    readonly purchaseOrder: string | undefined,
  ) {
    Object.freeze(this);
  }

  get subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
  get totalCents(): number {
    const taxable = this.subtotalCents - this.discountCents;
    return taxable + Math.round(taxable * this.taxRate);
  }

  static builder(customerId: string, currency: Currency): InvoiceBuilder {
    return new InvoiceBuilder(customerId, currency);
  }

  /** @internal Only InvoiceBuilder calls this. */
  static fromBuilder(b: Omit<Invoice, "subtotalCents" | "totalCents">): Invoice {
    return new Invoice(b.customerId, b.currency, b.issuedOn, b.dueOn, b.lines, b.discountCents, b.taxRate, b.purchaseOrder);
  }
}

class InvoiceBuilder {
  private issuedOn = new Date();
  private termsDays = 30;
  private readonly lines: InvoiceLine[] = [];
  private discountCents = 0;
  private taxRate = 0;
  private purchaseOrder: string | undefined;

  constructor(private readonly customerId: string, private readonly currency: Currency) {}

  issuedAt(date: Date): this { this.issuedOn = date; return this; }
  dueInDays(days: number): this { this.termsDays = days; return this; }
  withTaxRate(rate: number): this { this.taxRate = rate; return this; }
  withPurchaseOrder(po: string): this { this.purchaseOrder = po; return this; }
  withDiscount(cents: number): this { this.discountCents = cents; return this; }

  addLine(sku: string, description: string, quantity: number, unitPriceCents: number): this {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError(`Invalid quantity for ${sku}: ${quantity}`);
    this.lines.push(Object.freeze({ sku, description, quantity, unitPriceCents }));
    return this;
  }

  build(): Invoice {
    if (this.lines.length === 0) throw new Error("An invoice needs at least one line");
    const subtotal = this.lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
    if (this.discountCents < 0 || this.discountCents > subtotal) throw new RangeError("Discount must be between 0 and the subtotal");
    if (this.taxRate < 0 || this.taxRate > 0.5) throw new RangeError(`Implausible tax rate: ${this.taxRate}`);

    const dueOn = new Date(this.issuedOn);
    dueOn.setUTCDate(dueOn.getUTCDate() + this.termsDays);

    return Invoice.fromBuilder({
      customerId: this.customerId,
      currency: this.currency,
      issuedOn: new Date(this.issuedOn),
      dueOn,
      lines: [...this.lines],
      discountCents: this.discountCents,
      taxRate: this.taxRate,
      purchaseOrder: this.purchaseOrder,
    });
  }
}
```

调用点读起来就像是对这张发票的描述，而每个参数都由它所经过的方法加上了标签：

```typescript
const invoice = Invoice.builder("cus_88", "USD")
  .issuedAt(new Date("2026-03-01T00:00:00Z"))
  .dueInDays(15)
  .addLine("PLAN-PRO", "Pro plan, March", 1, 4_900)
  .addLine("SEAT", "Additional seats", 3, 1_200)
  .withDiscount(500)
  .withTaxRate(0.08)
  .withPurchaseOrder("PO-7731")
  .build();

console.log(invoice.dueOn.toISOString().slice(0, 10), invoice.totalCents); // 2026-03-16 8640
```

受益最大的是测试代码。一个带有合理默认值的测试数据生成器，让每个测试只需陈述它关心的内容：`anInvoice().withDiscount(10_000).build()` 读起来就是“一张折扣过大的发票”，并且会在 `build()` 中以清晰的消息失败。

现在来看 GoF 形式，用于满足“不同表示”的需求。指导者掌管步骤的顺序；每个生成器掌管一种格式。

```typescript
interface StatementBuilder {
  header(invoice: Invoice): void;
  line(line: InvoiceLine, currency: Currency): void;
  totals(invoice: Invoice): void;
  result(): string;
}

const money = (cents: number, currency: Currency) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);

class TextStatementBuilder implements StatementBuilder {
  private readonly out: string[] = [];
  header(inv: Invoice) { this.out.push(`Invoice for ${inv.customerId}, due ${inv.dueOn.toDateString()}`); }
  line(l: InvoiceLine, c: Currency) { this.out.push(`  ${l.quantity} x ${l.description.padEnd(24)} ${money(l.quantity * l.unitPriceCents, c)}`); }
  totals(inv: Invoice) { this.out.push(`Total: ${money(inv.totalCents, inv.currency)}`); }
  result() { return this.out.join("\n"); }
}

class HtmlStatementBuilder implements StatementBuilder {
  private readonly rows: string[] = [];
  private head = "";
  private foot = "";
  private static esc(s: string) { return s.replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`); }
  header(inv: Invoice) { this.head = `<h1>Invoice for ${HtmlStatementBuilder.esc(inv.customerId)}</h1>`; }
  line(l: InvoiceLine, c: Currency) {
    this.rows.push(`<tr><td>${l.quantity}</td><td>${HtmlStatementBuilder.esc(l.description)}</td><td>${money(l.quantity * l.unitPriceCents, c)}</td></tr>`);
  }
  totals(inv: Invoice) { this.foot = `<p><strong>Total: ${money(inv.totalCents, inv.currency)}</strong></p>`; }
  result() { return `${this.head}<table>${this.rows.join("")}</table>${this.foot}`; }
}

function renderStatement(invoice: Invoice, builder: StatementBuilder): string {
  builder.header(invoice);
  for (const l of invoice.lines) builder.line(l, invoice.currency);
  builder.totals(invoice);
  return builder.result();
}

const emailBody = renderStatement(invoice, new TextStatementBuilder());
const portalHtml = renderStatement(invoice, new HtmlStatementBuilder());
```

增加电子发票 XML 格式只需要一个新的生成器。对发票的遍历（在真实系统中，它还会增加税费、折扣和付款说明等部分）始终保留在一个地方。

## 何时使用

- 一个对象有许多可选字段，或者有几个同类型的字段，很容易不小心对调。
- 完成后的对象应当是不可变的，而你希望在它存在之前一次性校验跨字段的规则。
- 构造分阶段进行，可能分散在多个函数中，或者由解析后的输入驱动，而构建了一半的对象绝不能泄漏出去。
- 同样的组装过程必须产生多种表示（文本、HTML、XML、语法树、SQL 字符串）。
- 你在构建带有许多默认值的测试夹具，希望每个测试只覆盖与它相关的部分。
- 你在构建一棵树，例如由菜单项组成的[组合模式](../组合模式/)结构或一个查询，嵌套的生成器调用正好映射出这种结构。

## 何时不使用

- 对象只有三四个必填字段，没有可选字段。构造函数或工厂函数更短，而且同样清晰。
- TypeScript 的对象字面量已经解决了你的问题。一个带有具名、有类型属性的选项对象（参见[引入参数对象](../引入参数对象/)）就能提供可读的调用点，不需要第二个类，而构造函数仍然可以做校验。
- 对象是一条没有不变式的普通数据记录。生成器只增加了繁文缛节，没有带来任何安全上的收益。
- 你需要在多个产品族之间做选择，而不是组装一个产品。那是[抽象工厂模式](../抽象工厂模式/)。
- 生成器只是包装了一个可变对象上的设置方法。那充其量只是一个[流式接口](../流式接口/)，得不到任何校验上的好处。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 调用点易读；每个值都有名字 | 要多写一个类，并让它与产品保持同步 |
| 校验在 `build()` 中一次完成，所以产品总是有效的 | 缺少必填字段的问题常常在运行时而不是编译时才被发现 |
| 产品可以是不可变的，而不需要巨大的构造函数 | 生成器是可变的，通常不能在线程或请求之间安全共享 |
| 同样的步骤可以产生不同的表示 | 对于简单的输出，指导者加生成器接口的形式增加了间接层 |
| 非常适合带默认值的测试数据 | 容易被滥用于本可以用对象字面量描述的对象 |

核心矛盾在于安全与繁琐之间。生成器把构造变成一个受到保护的、易读的过程，让产品保持不可变且有效，代价是在另一个类中重复产品的形状。在 TypeScript 中，具名的选项对象既廉价又经过类型检查，因此使用生成器的门槛比在 Java 中更高：只有当构造有真正的规则、真正的阶段或多种输出时才去用它，而不仅仅因为字段多。

## 实现要点

- **必填字段放进生成器的构造函数。** 不提供它们就无法调用 `Invoice.builder(customerId, currency)`，于是编译器就能捕获原本要由 `build()` 捕获的问题。
- **类型状态生成器。** 为了获得更严格的保证，可以把进度编码进类型中，使 `build()` 只有在必需的步骤完成之后才存在。这就是[类型状态](../类型状态/)模式；它很强大，但也更难阅读，所以把它留给公共 API。
- **在构建时复制。** 像示例那样，把数组和日期复制到产品中。否则对生成器的后续调用可能会修改一个你已经交出去的对象。
- **决定生成器是否可以复用。** 要么在 `build()` 中重置它，要么在文档中说明它可以构建多个产品，要么在第二次调用时抛出异常。悄无声息地共享内部数组是经典的缺陷。
- **用多态的 `this` 类型返回 `this`**，这样生成器的子类在链式调用中能保留自己的方法。
- **避免“上帝生成器”。** 如果一个生成器有四十个方法，那么产品很可能做得太多了；考虑用[提炼类](../提炼类/)把它拆分开。
- **指导者是可选的。** 当多种输出共享一套不简单的遍历逻辑时才使用它；否则让调用者直接驱动生成器。

## 已知应用

- Java 的 `StringBuilder` 和 .NET 的 `StringBuilder` 把许多追加的部分组装成一个不可变的字符串。
- Java 的 `java.net.http.HttpRequest.newBuilder()` 构建不可变的 HTTP 请求；Protocol Buffers 在 Java 中为每种消息类型生成一个生成器。
- Project Lombok 的 `@Builder` 注解为 Java 类生成 Bloch 风格的生成器。
- Knex.js 和 jOOQ 等查询构建器一步一步地组装 SQL 语句，并为不同的数据库方言渲染它们。
- 《设计模式》一书中起启发作用的例子是一个充当指导者的 RTF 阅读器，它驱动各个转换器，分别产生纯文本、TeX 或可编辑的文本控件。

## 相关模式

- [抽象工厂模式](../抽象工厂模式/)：一次调用就从一个产品族中返回成品；生成器则通过多次调用组装一个产品。
- [工厂方法模式](../工厂方法模式/)：由子类选择的单个创建步骤；生成器可能会调用工厂方法来创建它的部件。
- [流式接口](../流式接口/)：大多数生成器所使用的链式风格；流式是一种风格，而生成器关注的是把构造分离出来。
- [不可变对象](../不可变对象/)：生成器通常的产品；生成器是可变的，所以产品就不必是可变的。
- [组合模式](../组合模式/)：生成器是组装组合树的常用方式。
- [引入参数对象](../引入参数对象/)：当你只需要具名参数时更轻量的替代方案。
- [过长参数列表](../过长参数列表/)：最常促使人们使用生成器的代码异味。
- [类型状态](../类型状态/)：让生成器的步骤经过类型检查，使不完整的对象无法被构建出来。

## 参考文献与延伸阅读

- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。生成器模式最初的目录条目。
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。第 2 条，“Consider a builder when faced with many constructor parameters”（遇到多个构造器参数时要考虑使用构建器）。
- Steve Freeman 和 Nat Pryce，*Growing Object-Oriented Software, Guided by Tests*，Addison-Wesley，2009 年。展示了测试数据生成器的实际用法。
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。参见“Encapsulate Composite with Builder”。
- Martin Fowler，“FluentInterface”，2005 年。<https://martinfowler.com/bliki/FluentInterface.html>
- Eric Freeman 和 Elisabeth Robson，*Head First Design Patterns*，第 2 版，O'Reilly Media，2020 年。生成器出现在介绍其余模式的附录中。
- Refactoring.Guru，“Builder”。<https://refactoring.guru/design-patterns/builder>
- Wikipedia，“Builder pattern”。<https://en.wikipedia.org/wiki/Builder_pattern>
