---
title: 单一职责原则
slug: 单一职责原则
category: principles
kind: principle
summary: 把因同一原因而变化的代码聚集在一起，把因不同原因而变化的代码分离开来，使每个模块只对一群利益相关者负责。
aliases:
  - SRP
tags:
  - solid
  - cohesion
  - object-oriented-design
  - modularity
related:
  - 关注点分离
  - 高内聚
  - 接口隔离原则
  - 共同闭包原则
  - 发散式变化
  - 上帝对象
  - 提炼类
  - 霰弹式修改
---
# 单一职责原则

## 概要

单一职责原则（SRP，Single Responsibility Principle）说的是，一个模块应当只有一个变化的原因。在实践中，这意味着对于一段给定的代码，变更请求应当来自一群有着同一组需求的人。当两群优先事项不同的人共享一个类时，为其中一方所做的改动可能会悄无声息地破坏另一方，而 SRP 告诉你要把这些部分拆开。

## 表述

Robert C. Martin 在 *Agile Software Development: Principles, Patterns, and Practices*（2002 年）中的原始措辞是：

> 一个类应当只有一个变化的原因。

由于“变化的原因”被证明难以把握，Martin 在 *Clean Architecture*（2017 年）中以人的角度重新表述了它：

> 一个模块应当对一个、并且只对一个参与者（actor）负责。

这里的参与者是一种角色，是一群希望系统以同样的方式变化的用户或利益相关者：财务团队、仓库、合规办公室、数据库管理员。这条原则是 SOLID 首字母缩写中的“S”。

## 起源

这个思想比它的名字更古老。在 1970 年代，Larry Constantine、Edward Yourdon、Tom DeMarco 和 Meilir Page-Jones 把[内聚](https://en.wikipedia.org/wiki/Cohesion_(computer_science))描述为一个模块内部各元素在功能上的相关程度，并论证了高内聚的模块更容易理解和修改。David Parnas 在他 1972 年的论文“On the Criteria To Be Used in Decomposing Systems into Modules”中提出了一个相关的论点：围绕那些可能会变化的设计决策来分解系统，并把每一个决策隐藏在一个模块之内。

Martin 为这一簇思想起了一个名字，给了它一个更锋利的检验标准，并把它作为他的面向对象设计原则之一发表出来，最完整的阐述是 2002 年的 *Agile Software Development*。Martin 明确地承认了 DeMarco 和 Page-Jones 的贡献，并把 SRP 描述为他以导致模块变化的力量为视角对内聚进行的重新表述。2004 年前后，Michael Feathers 注意到 Martin 的五条原则可以拼成 SOLID，这个缩写就此流传开来。在 2014 年的一篇博客文章“The Single Responsibility Principle”中，Martin 反驳了“一个类应当只做一件事”这一常见解读，并把这条原则与提出变更请求的人联系起来，这导致了 *Clean Architecture* 中基于参与者的措辞。

## 解释

最常见的误读是“每个类都应当只做一件事”。这种解读会导致类小到每一个几乎什么都不做，也会导致你必须打开十二个文件才能跟踪一个功能的设计。“只做一件事”对函数来说是好建议，但它是另一条规则。

SRP 关乎变化，而变化来自人。问一问：谁会要求我修改这段代码？如果答案是“财务团队在税务规则变动时”，同时也是“市场部门在给发票邮件更换品牌形象时”，还是“运维部门在我们迁移数据库时”，那么这个模块就有三个变化的原因。这些群体中的每一个都按照自己的时间表、带着自己的优先事项工作，而且他们互不知情。

危险在于意外的耦合。假设一个 `Invoice` 类既为财务部门计算总额，又为市场部门渲染 HTML 邮件，两者共享一个对金额进行舍入的私有辅助函数。市场部门要求显示金额时去掉末尾的零，一位开发者调整了这个共享的辅助函数，于是发送给会计系统的总额的舍入方式也变了。财务部门的人什么也没要求，财务部门的人也没有评审这次改动。这正是 SRP 所要防止的失败。

第二项代价是合并压力。当两个团队出于不相关的原因编辑同一个文件时，他们会在版本控制、代码评审和部署中发生冲突。因不同原因而变化的代码应当住在不同的地方，使这些变化保持相互独立。

这样看来，SRP 是一种在每一个尺度上都会出现的模式在模块层面的形式。在函数层面，它是“只做一件事”。在类层面，它是 SRP。在包层面，它是[共同闭包原则](../共同闭包原则/)：一起变化的类应当放在一起。在架构层面，它是围绕业务能力划定服务和[限界上下文](../限界上下文/)边界的驱动力。

## 示例

下面是一家网店的订单开票类。它看起来很整洁，每一个方法都与发票有关。

```typescript
interface LineItem {
  sku: string;
  description: string;
  quantity: number;
  unitPriceCents: number;
  taxRate: number; // for example 0.2 for 20%
}

interface Order {
  id: string;
  customerEmail: string;
  customerName: string;
  items: LineItem[];
  placedAt: Date;
}

interface SqlClient {
  query(sql: string, params: unknown[]): Promise<void>;
}

// Before: one class, three actors.
export class InvoiceService {
  constructor(private readonly db: SqlClient) {}

  // Finance: tax and totals.
  totalCents(order: Order): number {
    return order.items.reduce((sum, item) => {
      const net = item.quantity * item.unitPriceCents;
      return sum + this.round(net * (1 + item.taxRate));
    }, 0);
  }

  // Marketing: the customer-facing email.
  renderEmail(order: Order): string {
    const rows = order.items
      .map((i) => `<tr><td>${i.description}</td><td>${this.round(i.unitPriceCents) / 100}</td></tr>`)
      .join("");
    return `<h1>Thanks, ${order.customerName}!</h1><table>${rows}</table>
      <p>Total: ${this.totalCents(order) / 100}</p>`;
  }

  // Operations: storage layout.
  async save(order: Order): Promise<void> {
    await this.db.query(
      "INSERT INTO invoices (order_id, total_cents, issued_at) VALUES ($1, $2, $3)",
      [order.id, this.totalCents(order), order.placedAt],
    );
  }

  // Shared by all three. A change for one actor affects the others.
  private round(cents: number): number {
    return Math.round(cents);
  }
}
```

这里有三个群体可能会要求改动：财务部门（税务规则、舍入方式）、市场部门（邮件版式、措辞）以及运维部门（模式、存储引擎）。那个共享的 `round` 辅助函数就是陷阱。

应用 SRP 之后，每一个参与者都有了自己的模块，再由一个轻薄的协调者把它们连接在一起。

```typescript
// Finance owns this. Rounding rules live here and nowhere else.
export class InvoiceCalculator {
  lineTotalCents(item: LineItem): number {
    const net = item.quantity * item.unitPriceCents;
    return Math.round(net * (1 + item.taxRate)); // round half up, per line
  }

  totalCents(order: Order): number {
    return order.items.reduce((sum, item) => sum + this.lineTotalCents(item), 0);
  }
}

// Marketing owns this. It formats numbers it is given and computes nothing.
export class InvoiceEmailRenderer {
  private readonly money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

  render(order: Order, totalCents: number): { subject: string; html: string } {
    const rows = order.items
      .map((i) => `<tr><td>${i.description}</td><td>${this.money.format(i.unitPriceCents / 100)}</td></tr>`)
      .join("");
    return {
      subject: `Your order ${order.id}`,
      html: `<h1>Thanks, ${order.customerName}!</h1><table>${rows}</table>
        <p>Total: ${this.money.format(totalCents / 100)}</p>`,
    };
  }
}

// Operations owns this. Schema changes stop here.
export class InvoiceRepository {
  constructor(private readonly db: SqlClient) {}

  async save(orderId: string, totalCents: number, issuedAt: Date): Promise<void> {
    await this.db.query(
      "INSERT INTO invoices (order_id, total_cents, issued_at) VALUES ($1, $2, $3)",
      [orderId, totalCents, issuedAt],
    );
  }
}

interface Mailer {
  send(to: string, subject: string, html: string): Promise<void>;
}

// The use case: coordinates, owns no business rule of its own.
export class IssueInvoice {
  constructor(
    private readonly calculator: InvoiceCalculator,
    private readonly renderer: InvoiceEmailRenderer,
    private readonly repository: InvoiceRepository,
    private readonly mailer: Mailer,
  ) {}

  async execute(order: Order): Promise<void> {
    const total = this.calculator.totalCents(order);
    await this.repository.save(order.id, total, order.placedAt);
    const email = this.renderer.render(order, total);
    await this.mailer.send(order.customerEmail, email.subject, email.html);
  }
}
```

使用时：

```typescript
declare const db: SqlClient;
declare const mailer: Mailer;
declare const order: Order;

const issueInvoice = new IssueInvoice(
  new InvoiceCalculator(),
  new InvoiceEmailRenderer(),
  new InvoiceRepository(db),
  mailer,
);
await issueInvoice.execute(order);
```

现在，当市场部门想要一种新的邮件版式时，改动只触及 `InvoiceEmailRenderer`，财务部门不需要评审它，会计总额也不可能被意外改变。当财务部门改用银行家舍入法时，邮件会自动采用新的总额，因为它接收的是总额，而不是自己计算总额。注意，结果是四个小类，而不是十四个：拆分是沿着参与者进行的，而不是沿着原来代码中的每一个动词。

## 何时使用

- 一个类或模块被不同的人出于不相关的原因编辑，而这些编辑在评审或合并时发生冲突。
- 一个团队要求的改动破坏了另一个团队所依赖的行为，尤其是通过一个共享的私有辅助函数。
- 一个类把业务规则与展示、持久化或传输方面的关注点混在一起，所以测试一条规则需要一个数据库或一个 HTTP 服务器。
- 你发现自己一周又一周地为同一个文件写下诸如“更新税额舍入并修正邮件错别字”这样的提交信息。
- 你在设计一个新模块，并且已经能说出两个变化时间表不同的参与者。

## 何时不使用

- 代码很小、很稳定，只有一个现实的变化来源。拆分它只会增加文件和间接层，而没有任何回报。
- 你还说不出参与者是谁，例如在一个早期的原型或一次[探针](../探针/)中。等待真实的变更请求来揭示接缝。
- 你想要分离的那些“职责”总是一起变化。拆分它们会产生[霰弹式修改](../霰弹式修改/)，每一次改动都要触及好几个文件。
- 拆分会仅仅为了让每个类更短，而把一条单一的业务规则分散到多个模块中。
- 脚本、一次性的迁移，以及用完即删的胶水代码。

## 应用该原则

1. **列出参与者。** 对于一个你有所怀疑的模块，根据版本控制历史或问题跟踪系统，写下过去一年中有哪些人要求过改动。按角色对这些请求进行分组。
2. **把代码映射到参与者。** 用关心它的参与者标记每一个方法或字段。被不止一个参与者使用的共享私有辅助函数，就是危险点。
3. **必要时把数据与行为分离。** 一种常见的形态是把一个普通的数据结构（`Order`）传给几个小类，每一个小类归一个参与者所有。Martin 把位于它们之上的协调类称为一个[外观模式](../外观模式/)对象；上面的用例类扮演的就是这个角色。
4. **当参与者不同时，复制共享的辅助函数。** 如果财务和市场部门都需要“舍入”，就给每一方各自的舍入函数。这看起来像是违反了[不要重复自己](../不要重复自己/)，但其实不是：这两种舍入代表的是不同的知识，只是今天恰好共用了一行代码。
5. **使用重构，而不是重写。** [提炼类](../提炼类/)、[搬移函数](../搬移函数/)和[拆分阶段](../拆分阶段/)可以在测试的保护下，以小而安全的步骤完成大部分工作。
6. **留意症状。** [发散式变化](../发散式变化/)（一个模块因为许多原因而变化）说明你分离得太少。霰弹式修改（一个原因导致许多模块变化）说明你拆分得太多，或者沿着错误的线进行了拆分。

## 误用与局限

这条原则很容易引用，却很难应用，因为“职责”和“变化的原因”取决于对未来的判断。

- **原子化。** 把 SRP 当作“每个类一个方法”，会产生一片由微小的类和接口组成的森林，每一个都简单得微不足道，而实际的行为则藏在它们之间的连接之中。你用一个你能读懂的大东西，换来了五十个你无法记在脑子里的小东西。
- **只按技术层次拆分。** 把每一条 SQL 语句移进一个仓储，把每一个字符串移进一个格式化器，有时是对的，但它并不自动就是 SRP。如果唯一的参与者是一个产品团队，一个组织良好的模块可能是更好的设计。
- **臆测参与者。** 为永远不会到来的变化进行臆测性的分离，是[夸夸其谈通用性](../夸夸其谈通用性/)的一种形式。最好在第二个参与者真正出现时再进行拆分。
- **忽视一项职责内部的内聚。** SRP 告诉你要分离什么。它不会告诉你如何让每一部分保持条理清楚；[高内聚](../高内聚/)和[信息专家](../信息专家/)在这方面能够帮上忙。
- **把它与 SOLID 中的其他字母混淆。** SRP 关乎模块变化的原因。[接口隔离原则](../接口隔离原则/)关乎客户端看到的东西；一个类可以只服务于一个参与者，却仍然暴露一个对它的某些客户端来说过宽的接口。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 为一个利益相关者所做的改动不会悄无声息地破坏另一个 | 需要浏览的模块、文件和构造函数参数更多 |
| 更小的单元，更容易单独测试 | 行为被分散开来；跟踪一个功能意味着要在文件之间跳转 |
| 团队之间的合并冲突更少 | 需要对未来的变化做出判断，而这种判断可能是错的 |
| 清晰的所有权，能很好地映射到团队边界 | 过度应用会产生没有收益的间接层 |
| 与 I/O 分离的业务规则是可复用、可移植的 | 有时需要有意的重复，这在评审者看来像是错误 |

核心矛盾在于局部性与隔离性之间。当一个人拥有一切时，把相关的代码放在一个地方，会让它易于阅读和修改。当好几个目标不同的人都会触碰它时，按参与者把它分开，会让修改变得安全。让真实的变更历史来做决定：第一次有两个参与者的请求在一个类中发生冲突时，就沿着那条线把它拆开，其余的部分保持原样。

## 相关模式

- [关注点分离](../关注点分离/)：更宽泛的思想；SRP 是一种基于谁提出变更请求来决定在哪里划线的具体检验。
- [高内聚](../高内聚/)：GRASP 中的对应原则，专注于让相关的职责待在一起。
- [接口隔离原则](../接口隔离原则/)：从客户端的一方，对一个模块所暴露的接口进行类似的拆分。
- [共同闭包原则](../共同闭包原则/)：包或组件层面的 SRP。
- [发散式变化](../发散式变化/)：标志着违反 SRP 的代码坏味道。
- [霰弹式修改](../霰弹式修改/)：相反的坏味道，常常是由过度拆分造成的。
- [上帝对象](../上帝对象/)：完全无视 SRP 的极端情况下的反模式。
- [提炼类](../提炼类/)：修复违反之处的主要重构手法。
- [开闭原则](../开闭原则/)：分离良好的职责更容易在不修改的情况下进行扩展。

## 参考文献与延伸阅读

- Robert C. Martin，*Agile Software Development: Principles, Patterns, and Practices*，Prentice Hall，2002 年。关于 SRP 的一章是最初的专著篇幅的表述。<https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin，*Clean Architecture: A Craftsman's Guide to Software Structure and Design*，Prentice Hall，2017 年，第 7 章“SRP: The Single Responsibility Principle”。<https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin，“The Single Responsibility Principle”，The Clean Code Blog，2014 年。<https://blog.cleancoder.com/uncle-bob/2014/05/08/SingleReponsibilityPrinciple.html>
- Robert C. Martin，“The Principles of OOD”，butunclebob.com。<http://butunclebob.com/ArticleS.UncleBob.PrinciplesOfOod>
- David L. Parnas，“On the Criteria To Be Used in Decomposing Systems into Modules”，*Communications of the ACM* 15(12)，1972 年。<https://doi.org/10.1145/361598.361623>
- Tom DeMarco，*Structured Analysis and System Specification*，Yourdon Press，1978 年。
- Meilir Page-Jones，*The Practical Guide to Structured Systems Design*，Yourdon Press，1980 年。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。讲解了发散式变化、霰弹式修改和提炼类。<https://martinfowler.com/books/refactoring.html>
- Microsoft，“Architectural principles”，.NET 架构指南。<https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/architectural-principles>
- Wikipedia，“Single-responsibility principle”。<https://en.wikipedia.org/wiki/Single-responsibility_principle>
