---
title: 发散式变化
slug: 发散式变化
category: code-smells
kind: code-smell
summary: 一个模块因为好几种互不相关的原因而不断被编辑，这表明它混杂了本应分开存放的关注点。
aliases:
  - 发散式变化
  - 发散式修改
  - Divergent Change
tags:
  - refactoring
  - cohesion
  - modularity
  - maintainability
related:
  - 霰弹式修改
  - 过大的类
  - 上帝对象
  - 单一职责原则
  - 共同闭包原则
  - 高内聚
  - 拆分阶段
  - 提炼类
---
# 发散式变化

## 概要

发散式变化是当你注意到一个模块因为许多不同的原因而变化时所察觉到的异味。你在周一打开同一个类调整一个数据库查询，在周二调整一条税费规则，在周三调整一个报表布局，而每一次你都不得不绕过属于另外两个关注点的代码。Martin Fowler 和 Kent Beck 在 *Refactoring* 中为它命名：一个模块，以发散的方式被修改。解药是把关注点分开，使每一种修改都恰好有一个家。

## 症状

- 当你描述最近对一个类所做的修改时，你会说“我得改一下里面的 X”，而 X 每周都是一个不同的话题：模式、定价规则、导出格式、API 客户端。
- 这个类同时从互不相关的层次中导入：一个数据库驱动、一张领域规则表、一个模板或格式化库、一个 HTTP 客户端。
- 它的方法分成了几组，彼此从不相互调用，也从不共享字段。一组触及字段 A 和 B，另一组触及 C 和 D。
- 不同的人或者不同的团队为不同的利益相关者编辑同一个文件，而他们在合并冲突中相遇，即使他们的工作毫不相关。
- 在[版本控制](https://en.wikipedia.org/wiki/Version_control)的历史中，触及这个文件的提交的消息横跨了好几个功能或业务领域，而很少有提交以一种一致的方式只触及它的一部分。
- 这个类的测试需要为测试并不关心的关注点进行精心的设置。一个税费规则的测试必须伪造一个数据库连接；一个布局测试必须提供税率。
- 你在每一次编辑之前都会犹豫，因为你不确定这次修改可能会干扰这个类众多工作中的哪一项。

最快的诊断方法是一个 Fowler 在精神上所建议的问题：“如果我添加一种新的数据库，我会修改这三个方法；如果我添加一种新的金融工具，我会修改这四个方法。”当你能把一个模块的方法分成像这样的几个列表时，你就找到了拆分它的接缝。

## 危害

发散式变化的代价来自低[内聚](https://en.wikipedia.org/wiki/Cohesion_(computer_science))。一个各个部分服务于不同目的的模块，迫使每一位读者和每一位编辑者都把所有那些目的装进脑子里，即使他们只关心其中一个。

- **每一次修改的影响范围都比它应有的更大。** 你本想调整一个税率，但这个文件里还有 SQL 和渲染逻辑，所以代码评审必须检查没有其他东西被改动。这种风险是真实的：共享的局部变量和辅助函数让关注点之间的意外耦合变得很容易。
- **上下文切换代价高昂。** 要修改一个关注点，你首先必须在其他关注点之中找到它。一个模块容纳的关注点越多，这种搜索花的时间就越长，也就越容易编辑错地方。
- **测试变得更难。** 一个关注点的单元测试会拖进来自其他关注点的协作者。测试变得缓慢、脆弱，并且充满了只因为这个类做得太多才存在的模拟对象。
- **并行的工作发生冲突。** 两位从事互不相关功能的开发者都需要编辑同一个文件，于是他们要么让各自的工作串行进行，要么解决那些本不应该发生的冲突。
- **复用受阻。** 你无法在一个新的结账流程中复用税费计算，而不同时拉进住在它旁边的数据库访问和 HTML 渲染。

这正是[单一职责原则](../单一职责原则/)从另一面所描述的问题。Robert C. Martin 把一项职责表述为一个变化的原因，并把它与请求这种变化的一群人联系在一起。发散式变化就是当一个模块同时要回应好几群这样的人时，你在代码中所观察到的现象。

## 成因

- **通过累积而增长。** 一个类开始时小而专注。每一个新的需求都向已经拥有数据的地方添加“只是再多一个方法”，一年之后，它服务于五位主人。
- **按数据而不是按变化来组织。** 一切关于发票的东西都进入了 `InvoiceService`，因为它们都是关于发票的，即使加载、定价和打印一张发票因为不同的原因、以不同的频率而变化。
- **缺失的层次。** 在一个没有在持久化、领域逻辑和展示之间清晰划分的代码库中，这三者最终都会进入处理一个请求的那个类。
- **截止日期的压力。** 给一个现有的方法添加一个分支，比设计一个新的协作者更快，而没有人回过头来拆分它。
- **害怕小的类。** 一些团队把许多小模块视为开销，所以他们把关注点堆进几个让人感觉更容易找到的大模块之中。

## 示例

下面是一个计费系统中的发票服务。它从数据库中加载一张发票，计算税费，然后把结果渲染为 HTML 或 CSV。这三个步骤中的每一个都因为不同的原因而变化：模式、税法以及财务部门的报表偏好。

```typescript
interface Db {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

interface InvoiceRow { id: string; customer_name: string; country: string; issued_at: string }
interface LineRow {
  description: string;
  quantity: number;
  unit_price_cents: number;
  category: "standard" | "reduced" | "exempt";
}

export class InvoiceService {
  constructor(private readonly db: Db) {}

  async renderInvoice(invoiceId: string, format: "html" | "csv"): Promise<string> {
    // Persistence: changes when the schema changes.
    const [invoice] = await this.db.query<InvoiceRow>(
      "SELECT id, customer_name, country, issued_at FROM invoices WHERE id = $1",
      [invoiceId],
    );
    if (!invoice) throw new Error(`Invoice ${invoiceId} not found`);
    const lines = await this.db.query<LineRow>(
      "SELECT description, quantity, unit_price_cents, category FROM invoice_lines WHERE invoice_id = $1",
      [invoiceId],
    );

    // Tax: changes when tax law changes.
    let netCents = 0;
    let taxCents = 0;
    for (const line of lines) {
      const lineNet = line.quantity * line.unit_price_cents;
      netCents += lineNet;
      let rate = 0;
      if (invoice.country === "DE") rate = line.category === "reduced" ? 0.07 : line.category === "exempt" ? 0 : 0.19;
      if (invoice.country === "FR") rate = line.category === "reduced" ? 0.055 : line.category === "exempt" ? 0 : 0.2;
      taxCents += Math.round(lineNet * rate);
    }

    // Presentation: changes when finance wants a new layout.
    const money = (cents: number) => (cents / 100).toFixed(2);
    if (format === "csv") {
      const rows = lines.map((l) => `${l.description},${l.quantity},${money(l.unit_price_cents)}`);
      return ["description,quantity,unit_price", ...rows, `TOTAL,,${money(netCents + taxCents)}`].join("\n");
    }
    return `<h1>Invoice ${invoice.id}</h1><p>${invoice.customer_name}</p>` +
      `<p>Net ${money(netCents)} Tax ${money(taxCents)} Total ${money(netCents + taxCents)}</p>`;
  }
}
```

问一问那三个问题。一次列的重命名会触及第一个代码块。法国的一个新的低税率类别会触及第二个。一个导出 PDF 的请求会触及第三个。这三者都落在同一个方法之中，所以三次评审都必须通读全部代码，而一个税费测试需要一个伪造的数据库。

这次重构应用[拆分阶段](../拆分阶段/)把这个方法变成一条流水线（加载、定价、渲染），并带有一个明确的中间数据结构，然后应用[提炼类](../提炼类/)给每一个阶段它自己的家。

```typescript
// Domain model shared by the phases.
export type TaxCategory = "standard" | "reduced" | "exempt";
export interface InvoiceLine { description: string; quantity: number; unitPriceCents: number; category: TaxCategory }
export interface Invoice { id: string; customerName: string; country: string; issuedAt: Date; lines: InvoiceLine[] }
export interface PricedInvoice { invoice: Invoice; netCents: number; taxCents: number; totalCents: number }

// Phase 1: persistence. Only schema changes come here.
export class InvoiceRepository {
  constructor(private readonly db: Db) {}

  async findById(id: string): Promise<Invoice> {
    const [row] = await this.db.query<InvoiceRow>(
      "SELECT id, customer_name, country, issued_at FROM invoices WHERE id = $1",
      [id],
    );
    if (!row) throw new Error(`Invoice ${id} not found`);
    const lines = await this.db.query<LineRow>(
      "SELECT description, quantity, unit_price_cents, category FROM invoice_lines WHERE invoice_id = $1",
      [id],
    );
    return {
      id: row.id,
      customerName: row.customer_name,
      country: row.country,
      issuedAt: new Date(row.issued_at),
      lines: lines.map((l) => ({
        description: l.description,
        quantity: l.quantity,
        unitPriceCents: l.unit_price_cents,
        category: l.category,
      })),
    };
  }
}

// Phase 2: tax rules. Pure, so tests need no database.
const VAT_RATES: Record<string, Record<TaxCategory, number>> = {
  DE: { standard: 0.19, reduced: 0.07, exempt: 0 },
  FR: { standard: 0.2, reduced: 0.055, exempt: 0 },
};

export function priceInvoice(invoice: Invoice): PricedInvoice {
  const rates = VAT_RATES[invoice.country];
  let netCents = 0;
  let taxCents = 0;
  for (const line of invoice.lines) {
    const lineNet = line.quantity * line.unitPriceCents;
    netCents += lineNet;
    taxCents += Math.round(lineNet * (rates?.[line.category] ?? 0));
  }
  return { invoice, netCents, taxCents, totalCents: netCents + taxCents };
}

// Phase 3: presentation. One renderer per format.
export interface InvoiceRenderer { render(priced: PricedInvoice): string }
const money = (cents: number) => (cents / 100).toFixed(2);

export const htmlRenderer: InvoiceRenderer = {
  render: ({ invoice, netCents, taxCents, totalCents }) =>
    `<h1>Invoice ${invoice.id}</h1><p>${invoice.customerName}</p>` +
    `<p>Net ${money(netCents)} Tax ${money(taxCents)} Total ${money(totalCents)}</p>`,
};

export const csvRenderer: InvoiceRenderer = {
  render: ({ invoice, totalCents }) =>
    [
      "description,quantity,unit_price",
      ...invoice.lines.map((l) => `${l.description},${l.quantity},${money(l.unitPriceCents)}`),
      `TOTAL,,${money(totalCents)}`,
    ].join("\n"),
};

// The orchestrator is now three lines that read like the business process.
export class InvoiceService {
  constructor(private readonly repository: InvoiceRepository) {}

  async renderInvoice(invoiceId: string, renderer: InvoiceRenderer): Promise<string> {
    const invoice = await this.repository.findById(invoiceId);
    return renderer.render(priceInvoice(invoice));
  }
}

// Usage
declare const db: Db;
const service = new InvoiceService(new InvoiceRepository(db));
const csv = await service.renderInvoice("INV-2026-0042", csvRenderer);
console.log(csv);
```

现在，列的重命名只触及 `InvoiceRepository`，新的法国税率只触及 `VAT_RATES`，而一个 PDF 导出是一个新的 `InvoiceRenderer`，无需编辑现有的代码。税费规则可以用一个普通的对象字面量来测试。注意，重构后的代码更长了。这很正常：你付出了几行结构代码，换来了让将来的每一次修改都更小、更安全。

## 有效的重构手法

- [拆分阶段](../拆分阶段/)：当关注点按顺序发生时（读取输入、计算、产生输出），把代码拆分成由一个中间数据结构连接起来的若干阶段。这常常是第一步，因为它在还没有决定类的情况下就把关注点分开了。
- [提炼类](../提炼类/)：当关注点是交织在一起而不是按顺序排列时，把每一组相关的字段和方法移到它自己的类之中。
- [提炼函数](../提炼函数/)：先把过长的方法拆分成具名的片段，使行为的分组在你移动它们之前就变得可见。
- [搬移函数](../搬移函数/)：一旦有了一个独立的家，就把每一个函数移到它所服务的关注点所在的模块之中。
- [函数组合成类](../函数组合成类/)：如果被提取出来的函数共享数据，就在一个新的类中围绕那份数据把它们聚集起来。

一个实用的顺序：提取函数，直到每一个函数都只服务于一个关注点，给每一个函数标注它会因之而变化的原因，然后沿着那些标注进行拆分或移动。每一小步之后都提交并运行测试。

## 何时使用

以下是容忍这种异味是一个合理选择的情况。

- 这个模块还很年轻，关注点还没有稳定下来。拆分得太早可能会把边界画在错误的地方；等到你看到两三次真实的修改，才会揭示出真正的接缝。
- 这个模块小到可以一口气读完，而那些“不同的原因”很少出现。一个读取一个文件、对一列求和、然后打印一行的 60 行脚本，不需要三个类。
- 这段代码是一个用完即弃的原型、一个一次性的迁移脚本，或者一个将被删除的探针。
- 这些关注点在实践中总是一起变化。如果每一次模式的修改也都会修改渲染，那么它们可能终究是同一个关注点，而拆分它们反而会造成[霰弹式修改](../霰弹式修改/)。

## 何时不使用

以下是你应当修复这种异味、而不是与之共存的情况。

- 不同的团队或利益相关者请求修改同一个模块，而他们的工作在评审或合并中发生冲突。
- 你无法在不设置其他关注点的情况下测试一个关注点，而测试套件因此变得缓慢或不稳定。
- 最近的一个缺陷来自对一个关注点的修改破坏了另一个关注点，因为它们共享了一个变量或辅助函数。
- 你需要在别处复用一个关注点（例如在一个报价工具中复用税费规则），却做不到，因为它与持久化或展示纠缠在一起。
- 这个模块是一个热点：它变化的频率远高于它的邻居，所以对它结构的每一次改进都会反复地带来回报。

## 相关模式

- [霰弹式修改](../霰弹式修改/)：镜像。发散式变化是一个模块因为许多原因而被修改；霰弹式修改是一个原因迫使许多模块被修改。为了治愈一个而过度拆分，可能会导致另一个。
- [过大的类](../过大的类/)：常常是从规模而不是从变化历史的角度所看到的同一个模块。一个过大的类通常会遭受发散式变化，但一个小的类也可能如此。
- [上帝对象](../上帝对象/)：路的尽头的反模式，一个对象几乎知道并做了一切。
- [单一职责原则](../单一职责原则/)：这种异味所违反的设计原则。
- [共同闭包原则](../共同闭包原则/)：同一想法在包层面的版本：把因为同样的原因而变化的东西归在一起。
- [高内聚](../高内聚/)：当你消除这种异味时所恢复的属性。
- [拆分阶段](../拆分阶段/)和[提炼类](../提炼类/)：解决它的两种主要重构手法。

## 参考文献与延伸阅读

- Martin Fowler，Kent Beck 参与撰写，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，第 3 章“Bad Smells in Code”。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著，*Refactoring: Improving the Design of Existing Code*，Addison-Wesley，1999 年。第 1 版，这种异味正是在这一版中被提出的。
- Martin Fowler，在线重构目录。<https://refactoring.com/catalog/>
- Robert C. Martin，“The Single Responsibility Principle”，The Clean Code Blog，2014 年。<https://blog.cleancoder.com/uncle-bob/2014/05/08/SingleReponsibilityPrinciple.html>
- David L. Parnas，“On the Criteria to Be Used in Decomposing Systems into Modules”，载于 *Communications of the ACM*，15(12)，1972 年。<https://doi.org/10.1145/361598.361623>
- William C. Wake，*Refactoring Workbook*，Addison-Wesley，2003 年。<https://www.informit.com/store/refactoring-workbook-9780321109293>
- Mika Mäntylä、Jari Vanhanen 和 Casper Lassenius，“A Taxonomy and an Initial Empirical Study of Bad Smells in Code”，载于 Proceedings of the International Conference on Software Maintenance (ICSM)，IEEE，2003 年。<https://doi.org/10.1109/ICSM.2003.1235447>
- Adam Tornhill，*Your Code as a Crime Scene*，Pragmatic Bookshelf，2015 年。展示了如何在版本控制历史中找出变化热点和变化耦合。
- Wikipedia，“Code smell”。<https://en.wikipedia.org/wiki/Code_smell>
