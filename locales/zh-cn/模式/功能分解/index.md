---
title: 功能分解
slug: 功能分解
category: anti-patterns
kind: anti-pattern
summary: 一个主程序调用一棵由单一用途的“类”组成的树，而这些类实际上是过程，于是一个面向对象的代码库保留了过程式程序的结构以及它的成本。
aliases:
  - 非面向对象
  - 披着对象外衣的过程式设计
  - 动词类
  - No Object-Oriented
  - Procedural design in object clothing
  - Verb classes
tags:
  - object-oriented-design
  - procedural-programming
  - cohesion
  - domain-modeling
related:
  - 上帝对象
  - 贫血领域模型
  - 幽灵类
  - 事务脚本
  - 领域模型
  - 信息专家
  - 告诉而非询问
  - 单一职责原则
---
# 功能分解

## 概要

作为一种反模式，功能分解是当一个团队以设计过程式系统的方式来设计一个面向对象系统时所得到的东西：从一个主程序开始，把它拆分为步骤，再把每一个步骤拆分为子步骤，然后把每一个步骤都变成一个类。结果是一些以动词命名的类（`CalculateInvoiceTotal`、`ApplyDiscounts`、`SendReminder`），每一个都只有一个方法，全都在传递一个不属于任何类的共享数据记录。你为对象付出了代价（构造函数、接口、依赖装配），却没有得到对象的好处（封装、多态、行为紧挨着它的数据）。

这个名称需要小心对待。作为一种技术，[功能分解](https://en.wikipedia.org/wiki/Functional_decomposition)是完全正当的：它是你把一个大问题拆分为较小问题的方式，也是[结构化编程](https://en.wikipedia.org/wiki/Structured_programming)的支柱。这个反模式在于，在一种围绕对象构建的语言和代码库中，把它当作*唯一*的组织原则来应用，于是类的结构反映的是一棵调用树，而不是领域中的概念。

## 别名

Brown、Malveau、McCormick 和 Mowbray 在 *AntiPatterns*（1998 年）中以功能分解（Functional Decomposition）之名描述了它，并以“非面向对象”（No Object-Oriented，常常缩写为“No OO”）作为一个替代名称。在交谈中，你会听到“动词类”（verb classes）、“用 Java 写的 Fortran”、“上面盖着类的过程式代码”或者“每个函数一个类”。它是[贫血领域模型](../贫血领域模型/)的近亲，后者从数据一侧描述了同样的分裂：对象是一袋袋的字段，而所有的逻辑都存在于别处。

## 症状

- **类名是动词或动名词。** `ValidateOrder`、`ComputeShipping`、`InvoicePrinter`、`ReportGenerator`。一个领域类命名的是业务中存在的一样东西；一个经过功能分解的类命名的是你所做的某件事。
- **每个类一个公有方法。** 通常叫作 `run`、`execute`、`process` 或 `handle`。这个类之所以有一个构造函数，只是因为语言需要它。
- **没有有意义的状态。** 这些类要么什么都不持有，要么持有被注入的协作者。真正的数据以参数的形式传递，通常是一个每一个步骤都会读取和修改的大型记录或字典。
- **一个读起来像脚本的主程序。** 在某个地方有一个协调者，它调用第一步，然后是第二步，然后是第三步，一路传递着同一个记录。改变业务步骤的顺序，你就要编辑这个文件。
- **在你预期会出现继承或多态的地方没有它们。** 变化是通过在每一个步骤内部对类型代码进行 `if` 和 `switch` 来处理的，所以添加一种新的顾客类型意味着要触及每一个关心顾客类型的步骤。这会在整个代码库中产生[重复的 switch](../重复的-switch/)异味。
- **带有公有字段的数据类。** 因为每一个步骤都需要读写共享的记录，所以没有任何东西可以是私有的。不变式只存在于人们的脑子里。
- **什么都没说明的类图。** 试着向一位新人解释这张类图：这些类之间除了“调用”之外没有任何关系。这张图是一张被压平的调用图。

## 成因

- **过程式语言的背景。** 在 C、COBOL 或 Fortran 中，或者在 20 世纪 70 年代的自顶向下设计方法中受过训练的开发者，会伸手去用他们所熟悉的分解方式。Brown 等人特别指出，这种对面向对象的缺乏理解是主要的根本原因。
- **被写成过程的需求。** 如果规格说明写的是“系统应当计算总额，然后应用折扣，然后计算税费”，那么一个照字面理解的设计会为每一个句子产生一个类。
- **没有具备面向对象经验的架构师或资深评审者。** 没有人质疑第一个动词类，于是这种形态通过模仿而扩散开来。
- **被误读的建议。** [单一职责原则](../单一职责原则/)说的是一个类应当只有一个修改的理由。它并没有说一个类应当只有一个方法。那些把它解读为“每个类一个函数”的团队会按动词进行分解。
- **鼓励处理程序的框架。** 命令处理程序、用例交互器和无服务器函数都是正当的模式，但它们让人很容易把所有的业务逻辑都放在处理程序中，而一点都不放在领域之中。
- **匆忙。** 编写一个过程很快。为一个行为找到合适的所有者对象，则需要一次关于领域的对话，而在截止日期的压力之下，这次对话会被跳过。

## 后果

- **行为远离它的数据。** 为了理解一张发票的总额是如何计算的，你要阅读三个类以及它们全都在修改的那个共享记录。这与[信息专家](../信息专家/)恰恰相反，后者说应当把一项职责分配给拥有履行它所需信息的那个类。
- **不变式没有得到强制执行。** 当任何一个步骤都可以设置 `invoice.total` 时，就没有任何东西能保证总额与各个明细行相符。缺陷在导致它们的那个步骤之后很久，才以不一致的数据的形式出现。
- **修改会波及每一个步骤。** 添加一个字段或一个新的变体，意味着要触及每一个读取这个记录的类。这是设计层面上的[霰弹式修改](../霰弹式修改/)。
- **复用程度很低。** 像 `ApplyDiscounts` 这样的步骤假设了确切的记录形态，以及它在序列中运行的确切位置。你无法在不重现那个上下文的情况下从一个不同的流程中使用它。
- **测试很别扭。** 你通过手工构建一个被完全填充的记录来测试每一个步骤，其中常常带有与这个步骤无关的字段，然后对一些之后的步骤会覆盖掉的字段进行断言。
- **面向对象的开销仍然存在。** 你仍然有构造函数、依赖注入、接口和模拟对象，所以代码比一个诚实的过程式程序更长，却没有提供任何能证明这套仪式合理的封装。
- **它会成长为其他的反模式。** 协调者会变成一个[上帝对象](../上帝对象/)，而那些只传递数据的单方法类会变成[幽灵类](../幽灵类/)类。

## 示例

下面是一个订阅业务的计费模块。每一个步骤都是一个类，而 `InvoiceRecord` 是共享的、可变的，并且不属于任何人。

```typescript
type CustomerKind = "individual" | "business" | "nonprofit";

interface InvoiceRecord {
  customerId: string;
  customerKind: CustomerKind;
  country: string;
  lines: { description: string; quantity: number; unitPriceCents: number }[];
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  status: "draft" | "issued";
}

class CalculateSubtotal {
  execute(invoice: InvoiceRecord): void {
    invoice.subtotalCents = invoice.lines.reduce(
      (sum, line) => sum + line.quantity * line.unitPriceCents,
      0,
    );
  }
}

class ApplyDiscounts {
  execute(invoice: InvoiceRecord): void {
    switch (invoice.customerKind) {
      case "nonprofit":
        invoice.discountCents = Math.round(invoice.subtotalCents * 0.2);
        break;
      case "business":
        invoice.discountCents = invoice.subtotalCents > 100_000 ? 5_000 : 0;
        break;
      default:
        invoice.discountCents = 0;
    }
  }
}

class CalculateTax {
  private readonly vatRates: Record<string, number> = { DE: 0.19, FR: 0.2, NL: 0.21 };

  execute(invoice: InvoiceRecord): void {
    // Nonprofits are exempt; businesses self-assess under reverse charge.
    if (invoice.customerKind !== "individual") {
      invoice.taxCents = 0;
      return;
    }
    const rate = this.vatRates[invoice.country] ?? 0;
    invoice.taxCents = Math.round((invoice.subtotalCents - invoice.discountCents) * rate);
  }
}

class CalculateTotal {
  execute(invoice: InvoiceRecord): void {
    invoice.totalCents = invoice.subtotalCents - invoice.discountCents + invoice.taxCents;
  }
}

class IssueInvoice {
  execute(invoice: InvoiceRecord): void {
    invoice.status = "issued";
  }
}

// The "main program": the real design lives in this sequence.
export class BillingProcessor {
  private readonly steps = [
    new CalculateSubtotal(),
    new ApplyDiscounts(),
    new CalculateTax(),
    new CalculateTotal(),
    new IssueInvoice(),
  ];

  run(invoice: InvoiceRecord): InvoiceRecord {
    for (const step of this.steps) step.execute(invoice);
    return invoice;
  }
}
```

这段代码看起来很整洁，每一个类都很小。问题在你修改它的时候才会显现出来：

- 有人通过在一个放在 `CalculateTax` 之后的新 `ApplyCredits` 步骤中设置 `invoice.discountCents`，添加了一项周期中途的抵扣。税费现在是在错误的基数上计算的，而没有任何东西发出警告。
- 产品部门添加了第四种顾客类型“教育”。两个文件中的两个 `switch` 语句必须修改，而只有在有人记得添加穷尽性检查时，编译器才会提供帮助。
- 任何代码都可以在一张总额从未被计算过的发票上设置 `status = "issued"`，或者在开具之后编辑明细行。
- 每一个测试都要构建一个带有九个字段的完整 `InvoiceRecord`，即使只是为了检查一条折扣规则。

## 重构后的方案

修复的方法是找出隐藏在数据中的领域概念，并把行为移到它们上面。Brown 等人建议，当代码已经无可救药时，根据需求重新构建设计，但在实践中，你通常会进行增量式的重构：识别出名词，把那些读写它的数据的步骤交给每一个名词，然后让协调者逐渐缩小。Martin Fowler 对[事务脚本](../事务脚本/)与[领域模型](../领域模型/)所作的区分在这里是一个很有用的指导。事务脚本是一个正当的、诚实的过程；反模式是一个被拆分到许多虚假对象之中的事务脚本。

```typescript
type Money = number; // cents

interface InvoiceLine {
  readonly description: string;
  readonly quantity: number;
  readonly unitPriceCents: Money;
}

// Customer variation becomes polymorphism instead of switches.
interface BillingProfile {
  discountOn(subtotal: Money): Money;
  taxOn(taxableAmount: Money, country: string): Money;
}

const VAT_RATES: Readonly<Record<string, number>> = { DE: 0.19, FR: 0.2, NL: 0.21 };

export const individual: BillingProfile = {
  discountOn: () => 0,
  taxOn: (amount, country) => Math.round(amount * (VAT_RATES[country] ?? 0)),
};

export const business: BillingProfile = {
  discountOn: (subtotal) => (subtotal > 100_000 ? 5_000 : 0),
  taxOn: () => 0, // reverse charge
};

export const nonprofit: BillingProfile = {
  discountOn: (subtotal) => Math.round(subtotal * 0.2),
  taxOn: () => 0,
};

export class Invoice {
  private readonly lines: InvoiceLine[] = [];
  private credits: Money = 0;
  private issued = false;

  constructor(
    readonly customerId: string,
    private readonly profile: BillingProfile,
    private readonly country: string,
  ) {}

  addLine(line: InvoiceLine): void {
    this.assertDraft();
    if (line.quantity <= 0) throw new Error("Quantity must be positive");
    this.lines.push(line);
  }

  applyCredit(amount: Money): void {
    this.assertDraft();
    this.credits += amount;
  }

  get subtotal(): Money {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  get discount(): Money {
    return this.profile.discountOn(this.subtotal) + this.credits;
  }

  get tax(): Money {
    return this.profile.taxOn(Math.max(0, this.subtotal - this.discount), this.country);
  }

  get total(): Money {
    return Math.max(0, this.subtotal - this.discount + this.tax);
  }

  issue(): void {
    this.assertDraft();
    if (this.lines.length === 0) throw new Error("Cannot issue an empty invoice");
    this.issued = true;
  }

  get isIssued(): boolean {
    return this.issued;
  }

  private assertDraft(): void {
    if (this.issued) throw new Error("Invoice already issued");
  }
}

// Usage: the application service only coordinates; the rules live in the model.
const invoice = new Invoice("cus_4821", individual, "DE");
invoice.addLine({ description: "Pro plan, March", quantity: 1, unitPriceCents: 4_900 });
invoice.applyCredit(900);
invoice.issue();
console.log(invoice.total); // 4_000 net + 19% VAT = 4_760
```

注意发生了什么变化。总额是派生出来的，所以它们不可能与明细行失去同步。抵扣从构造上就是在税费之前应用的，因为 `tax` 读取的是 `discount`。一张已开具的发票会拒绝编辑。添加一个“教育”配置只是添加一个新的对象，而其他任何东西都不会改变。调用方[告诉发票要做什么，而不是索要它的数据](../告诉而非询问/)。

针对一个真实代码库的实用步骤序列：

1. **列出出现在你的动词类的参数和字段中的名词。** 每一个反复出现的字段簇都是一个候选对象。
2. **首先移动最纯粹的步骤**，通常是一项计算，使用[搬移函数](../搬移函数/)把它移到拥有它所读取的数据的那个对象上。
3. **一旦没有外部步骤写入字段，就让它们变成私有的**，并用揭示意图的方法替换 setter。
4. **一旦变化在一个地方变得可见，就用多态替换类型代码的 switch**（参见[策略模式](../策略模式/)）。
5. **删除空的步骤类**，并让协调者直接调用领域。

避免矫枉过正而变成一个[上帝对象](../上帝对象/)。目标是几个内聚的对象，每一个都拥有自己的数据和规则，而不是一个吸收了之前每一个步骤的对象。

## 何时使用

过程式的结构不是一种罪过。在几种情况下它是正确的选择，只要你对此诚实：

- **真正的过程式问题。** 数据流水线、批处理作业、[提取、转换、加载](https://en.wikipedia.org/wiki/Extract,_transform,_load)过程以及编译器，天然就是一连串的转换。把它们建模为函数或[管道与过滤器](../管道与过滤器/)，而不是把对象强加在它们身上。
- **简单的业务逻辑。** 当每一个操作都是一个几乎没有共享规则逻辑的简短脚本时，[事务脚本](../事务脚本/)比领域模型更简单，而 Fowler 恰恰为这种情况推荐了它。
- **函数式编程风格。** 作用于不可变数据类型的纯函数是一种有意为之的设计，而不是这个反模式。区别在于，函数式的设计使用类型来让非法状态无法被表示，而这个反模式使用的是可变的共享记录。
- **单薄的应用服务。** 一个加载一个聚合、调用一个方法然后保存它的命令处理程序是一个协调者，而那正是它的工作。当处理程序还持有业务规则时，反模式就开始了。

## 何时不使用

- **当领域有着丰富的规则和不变式时。** 计费、保险、排程和库存都有必须始终成立的规则。把它们放在能够强制执行它们的对象之中。
- **当按类型的变化正在扩散时。** 如果好几个步骤类都在同一个类型代码上进行 `switch`，多态会让你免于为每一个新情况编辑所有这些类。
- **当许多流程共享同样的数据时。** 一旦有三四个过程读取和修改同一个记录，所有权就必须是清晰的，否则缺陷会来自于执行顺序。
- **当你已经在缴纳面向对象的税时。** 如果代码库中到处都是依赖注入、接口和模拟对象，那么要么就得到对象的好处，要么就放弃这套仪式，编写诚实的函数。

## 相关模式

- [贫血领域模型](../贫血领域模型/)：同一个问题的数据一侧；功能分解是行为一侧。
- [上帝对象](../上帝对象/)：一个经过分解的设计中的协调者常常会成长为上帝对象，而对一个上帝对象进行糟糕的重构可能会产生动词类。
- [幽灵类](../幽灵类/)：只传递数据的短命步骤类就是捣蛋鬼。
- [事务脚本](../事务脚本/)：当逻辑很简单时，诚实的、单一过程的替代方案。
- [领域模型](../领域模型/)：当逻辑并不简单时的目标设计。
- [信息专家](../信息专家/)：决定每一个行为应当放在哪里的 GRASP（通用职责分配软件模式）原则。
- [告诉而非询问](../告诉而非询问/)：让调用方不再把数据拉出来进行计算的风格。
- [单一职责原则](../单一职责原则/)：常常被误读为“每个类一个方法”，这助长了这个反模式。

## 参考文献与延伸阅读

- William J. Brown、Raphael C. Malveau、Hays W. "Skip" McCormick III 和 Thomas J. Mowbray，*AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*，Wiley，1998 年。功能分解的原始目录条目。
- David L. Parnas，“On the Criteria To Be Used in Decomposing Systems into Modules”，载于 *Communications of the ACM* 15(12)，1972 年。说明了为什么按处理步骤进行分解产生的模块比按设计决策进行分解更差。<https://doi.org/10.1145/361598.361623>
- Bertrand Meyer，*Object-Oriented Software Construction*，第 2 版，Prentice Hall，1997 年。对把自顶向下的功能设计作为软件结构基础的持续批判。
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。定义了事务脚本和领域模型，以及何时选择每一个。<https://martinfowler.com/eaaCatalog/>
- Martin Fowler，“AnemicDomainModel”，martinfowler.com，2003 年。<https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。上文所使用的 Move Function 和 Replace Conditional with Polymorphism 重构手法。<https://refactoring.com/>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。如何找到应当拥有行为的领域对象。
- Craig Larman，*Applying UML and Patterns*，第 3 版，Prentice Hall，2004 年。GRASP 原则，包括信息专家。
- Wikipedia，“Functional decomposition”。<https://en.wikipedia.org/wiki/Functional_decomposition>
