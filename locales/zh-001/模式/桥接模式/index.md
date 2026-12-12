---
title: 桥接模式
slug: 桥接模式
category: object-oriented-design
kind: pattern
summary: 把抽象与它的实现拆分成两个独立的类层次结构，再用一个引用把它们连接起来，使任何一方的增长都不会让另一方成倍增加。
aliases:
  - 句柄/主体
  - Handle/Body
tags:
  - gof
  - structural
  - composition
  - decoupling
related:
  - 适配器模式
  - 策略模式
  - 抽象工厂模式
  - 组合爆炸
  - 平行继承体系
  - 组合优于继承
  - 依赖倒置原则
  - 消息桥
---
# 桥接模式

## 概要

桥接模式把一个事物为客户端做什么（抽象），与它在某个特定平台或格式上如何完成（实现）分离开来。双方各有自己的层次结构，而抽象持有一个对实现对象的引用，而不是继承它。当你有两个相互独立的变化维度时，桥接模式把 M × N 的子类网格变成 M + N 个类。

## 别名

句柄/主体（Handle/Body）。《[设计模式](https://en.wikipedia.org/wiki/Design_Patterns)》一书把它列为别名，这个名字借自 James Coplien 的 C++ 惯用法。C++ 开发者还知道它的一种狭义形式，即“pimpl”（指向实现的指针），这是一种把类的私有成员隐藏在[不透明指针](https://en.wikipedia.org/wiki/Opaque_pointer)背后的方法。

## 意图

将抽象部分与它的实现部分分离，使它们都可以独立地变化。关键词是*独立地*：你预计会随着时间增加新的抽象和新的实现，而你不希望一方的每次增加都迫使另一方也随之增加。

## 问题

你的后台系统生成各种报表：发票、低库存警报、月度销售汇总。客户希望在浏览器中以 HTML 查看发票，会计团队希望得到可以粘贴进他们 wiki 的 Markdown，而仓库终端只能显示纯文本。第一个版本使用了继承：先是 `InvoiceReport`，然后是 `HtmlInvoiceReport` 和 `MarkdownInvoiceReport` 这两个子类，它们重写了标题和表格的写法。

对一种报表来说，这是可行的。有了三种报表和三种格式，你就有了九个类，而每一个类都混杂着两种关注点：报表中应当包含什么（明细行、合计、“低库存”的阈值），以及在给定格式中标题或表格该如何书写。增加一种适合 CSV 的格式意味着三个新类。增加一种新报表也意味着三个新类。修复一个 HTML 转义缺陷，意味着要找出每一个 HTML 子类，并祈祷它们构建表格的方式全都一样。团队已经开始在 `HtmlInvoiceReport` 和 `HtmlLowStockReport` 之间复制代码，而这些副本已经出现了偏差。

这就是[组合爆炸](../组合爆炸/)这种代码异味，而那两个必须同步增长的类族，正是[平行继承体系](../平行继承体系/)的一个例子。继承在编译时把两个维度绑定在一起。你需要的是在运行时把它们连接起来。

## 背景与制约因素

- **两个维度都在变化。** 报表因为业务变化而变化；格式因为使用者变化而变化。两者的变化速度毫不相干。
- **子类化会成倍增加。** 继承只能干净地表达一个轴。第二个轴就变成了笛卡尔积。
- **实现一方的词汇量很小。** 每种格式都能写出标题、段落和表格。报表就是由这些基本元素构建而成的。
- **客户端不应看到实现。** 请求发票的代码不应该需要知道由哪个格式类来负责转义。
- **选择可能在运行时发生。** 格式往往来自 HTTP 的 `Accept` 头、用户偏好或设备。
- **间接是有代价的。** 第二个层次结构以及两者之间的引用，比单个类要读的东西更多，所以收益必须是真实的。

## 解决方案

把设计拆分为两个层次结构。抽象层次结构描述客户端使用的操作，以高层次的术语来表达。实现层次结构提供一组精简的基本操作，由每个平台或格式来实现。抽象持有一个对实现者的引用（即“桥”），并通过调用这些基本操作来构建它的高层行为。

参与者包括：

- **抽象（Abstraction）**：客户端使用的接口，例如带有 `render()` 方法的 `Report`。它保存一个对实现者的引用。
- **扩充抽象（Refined abstractions）**：抽象的各种变体，例如 `InvoiceReport` 和 `LowStockReport`。它们只使用实现者的基本操作来增加或改变高层行为。
- **实现者（Implementor）**：基本操作的接口，例如带有 `heading`、`paragraph`、`table` 和 `document` 的 `DocumentFormat`。它不必与抽象的接口一一对应；通常它的层次更低。
- **具体实现者（Concrete implementors）**：`HtmlFormat`、`MarkdownFormat`、`PlainTextFormat`。

其机制就是普通的对象组合，这也是为什么桥接模式常被当作[组合优于继承](../组合优于继承/)的教科书式案例。它还应用了[依赖倒置原则](../依赖倒置原则/)：报表依赖于 `DocumentFormat` 这个抽象，从不依赖于 HTML 或 Markdown 的细节。

## 结构

```mermaid
classDiagram
    class Report {
        <<abstract>>
        #format: DocumentFormat
        +render() RenderedDocument
        #compose()* string[]
    }
    class InvoiceReport {
        #compose() string[]
    }
    class LowStockReport {
        #compose() string[]
    }
    class DocumentFormat {
        <<interface>>
        +heading(text, level) string
        +paragraph(text) string
        +table(columns, rows) string
        +document(title, blocks) string
    }
    class HtmlFormat
    class MarkdownFormat
    class PlainTextFormat
    Report <|-- InvoiceReport
    Report <|-- LowStockReport
    Report o--> DocumentFormat : bridge
    DocumentFormat <|.. HtmlFormat
    DocumentFormat <|.. MarkdownFormat
    DocumentFormat <|.. PlainTextFormat
```

当业务需要一种新报表时，左边增长；当使用者需要一种新格式时，右边增长。`Report` 与 `DocumentFormat` 之间那唯一的聚合箭头就是桥。客户端挑选一个报表类和一个格式对象，并在构造时把它们连接起来，因此三种报表和三种格式只需要六个类，而不是九个，再增加任何一方的第四种也只多一个类。

## 示例

实现者是一个小而无状态的接口。每个方法返回一个字符串片段，这使得格式对象可以在请求之间安全地共享。

```typescript
type Cell = string | number;

interface DocumentFormat {
  readonly mediaType: string;
  heading(text: string, level: 1 | 2 | 3): string;
  paragraph(text: string): string;
  table(columns: readonly string[], rows: readonly (readonly Cell[])[]): string;
  document(title: string, blocks: readonly string[]): string;
}

const HTML_ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => HTML_ENTITIES[c] ?? c);

class HtmlFormat implements DocumentFormat {
  readonly mediaType = "text/html";
  heading(text: string, level: 1 | 2 | 3) { return `<h${level}>${escapeHtml(text)}</h${level}>`; }
  paragraph(text: string) { return `<p>${escapeHtml(text)}</p>`; }
  table(columns: readonly string[], rows: readonly (readonly Cell[])[]) {
    const head = columns.map((c) => `<th>${escapeHtml(c)}</th>`).join("");
    const body = rows
      .map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(String(c))}</td>`).join("")}</tr>`)
      .join("");
    return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  }
  document(title: string, blocks: readonly string[]) {
    return `<!doctype html><html><head><title>${escapeHtml(title)}</title></head><body>${blocks.join("\n")}</body></html>`;
  }
}

class MarkdownFormat implements DocumentFormat {
  readonly mediaType = "text/markdown";
  heading(text: string, level: 1 | 2 | 3) { return `${"#".repeat(level)} ${text}`; }
  paragraph(text: string) { return text; }
  table(columns: readonly string[], rows: readonly (readonly Cell[])[]) {
    const line = (cells: readonly Cell[]) => `| ${cells.join(" | ")} |`;
    return [line(columns), line(columns.map(() => "---")), ...rows.map(line)].join("\n");
  }
  document(_title: string, blocks: readonly string[]) { return blocks.join("\n\n") + "\n"; }
}

class PlainTextFormat implements DocumentFormat {
  readonly mediaType = "text/plain";
  heading(text: string, level: 1 | 2 | 3) {
    return level === 1 ? `${text.toUpperCase()}\n${"=".repeat(text.length)}` : text.toUpperCase();
  }
  paragraph(text: string) { return text; }
  table(columns: readonly string[], rows: readonly (readonly Cell[])[]) {
    const all = [columns, ...rows].map((r) => r.map(String));
    const widths = columns.map((_, i) => Math.max(...all.map((r) => r[i]?.length ?? 0)));
    return all.map((r) => r.map((c, i) => c.padEnd(widths[i]!)).join("  ")).join("\n");
  }
  document(_title: string, blocks: readonly string[]) { return blocks.join("\n\n") + "\n"; }
}
```

抽象一侧了解发票和库存水平，对尖括号或竖线一无所知。基类提供了一个更高层的辅助方法 `section`，它由两个基本操作构建而成：

```typescript
interface RenderedDocument { mediaType: string; body: string }

abstract class Report {
  constructor(protected readonly format: DocumentFormat) {}

  render(): RenderedDocument {
    return { mediaType: this.format.mediaType, body: this.format.document(this.title(), this.compose()) };
  }

  protected section(title: string, ...paragraphs: string[]): string[] {
    return [this.format.heading(title, 2), ...paragraphs.map((p) => this.format.paragraph(p))];
  }

  protected abstract title(): string;
  protected abstract compose(): string[];
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (cents: number) => usd.format(cents / 100);

interface InvoiceLine { sku: string; description: string; quantity: number; unitPriceCents: number }
interface Invoice { number: string; customer: string; issuedOn: string; lines: InvoiceLine[] }

class InvoiceReport extends Report {
  constructor(format: DocumentFormat, private readonly invoice: Invoice) { super(format); }

  protected title() { return `Invoice ${this.invoice.number}`; }

  protected compose(): string[] {
    const { invoice, format } = this;
    const total = invoice.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
    return [
      format.heading(this.title(), 1),
      format.paragraph(`Billed to ${invoice.customer} on ${invoice.issuedOn}.`),
      format.table(
        ["SKU", "Item", "Qty", "Amount"],
        invoice.lines.map((l) => [l.sku, l.description, l.quantity, money(l.quantity * l.unitPriceCents)]),
      ),
      ...this.section("Total due", `${money(total)}, payable within 30 days.`),
    ];
  }
}

interface StockLevel { sku: string; onHand: number; reorderPoint: number }

class LowStockReport extends Report {
  constructor(format: DocumentFormat, private readonly levels: StockLevel[], private readonly warehouse: string) {
    super(format);
  }

  protected title() { return `Low stock: ${this.warehouse}`; }

  protected compose(): string[] {
    const low = this.levels.filter((l) => l.onHand <= l.reorderPoint);
    if (low.length === 0) return [this.format.heading(this.title(), 1), this.format.paragraph("Nothing to reorder.")];
    return [
      this.format.heading(this.title(), 1),
      this.format.table(["SKU", "On hand", "Reorder at"], low.map((l) => [l.sku, l.onHand, l.reorderPoint])),
    ];
  }
}
```

在边缘处，一次查找就选定了实现者，任何报表都可以与任何格式搭配：

```typescript
const formats = new Map<string, DocumentFormat>(
  [new HtmlFormat(), new MarkdownFormat(), new PlainTextFormat()].map((f) => [f.mediaType, f]),
);

function negotiate(accept: string | undefined): DocumentFormat {
  const wanted = (accept ?? "").split(",").map((t) => t.split(";")[0]!.trim());
  return wanted.map((t) => formats.get(t)).find((f) => f !== undefined) ?? formats.get("text/plain")!;
}

const invoice: Invoice = {
  number: "INV-2041",
  customer: "Northwind Cafe",
  issuedOn: "2026-11-30",
  lines: [
    { sku: "BEAN-1KG", description: "Espresso beans, 1 kg", quantity: 6, unitPriceCents: 2_400 },
    { sku: "FILTER-100", description: "Paper filters", quantity: 2, unitPriceCents: 650 },
  ],
};

const forBrowser = new InvoiceReport(negotiate("text/html,application/xhtml+xml"), invoice).render();
const forWiki = new InvoiceReport(negotiate("text/markdown"), invoice).render();
const forTerminal = new LowStockReport(
  negotiate(undefined),
  [{ sku: "BEAN-1KG", onHand: 4, reorderPoint: 10 }, { sku: "FILTER-100", onHand: 80, reorderPoint: 20 }],
  "Reno DC",
).render();

console.log(forWiki.body);
// # Invoice INV-2041
//
// Billed to Northwind Cafe on 2026-11-30.
//
// | SKU | Item | Qty | Amount |
// ...
```

增加一种类似 CSV 的“粘贴到电子表格”格式，只需一个新类。增加一份退货报表，也只需一个新类。两种修改都不会触及另一侧，而一次 HTML 转义修复只存在于一个方法中。

## 何时使用

- 一个类沿着两个相互独立的轴变化（它做什么，以及它在哪个平台、服务商、格式或设备上做），而子类化会产生笛卡尔积。
- 你希望在运行时选择或切换实现，例如根据配置、内容协商或宿主操作系统。
- 你希望客户端不受实现变化的影响，包括无需重新编译或重新构建，就像 C++ 的 pimpl 惯用法，或者一个隐藏了传输层的公共 SDK。
- 若干个抽象应当共享同一个实现对象，例如许多报表实例复用同一个无状态的格式对象。
- 你在预先设计一个可移植层：窗口系统、存储引擎、数据库驱动、具有一组公共基本操作的支付服务商。

## 何时不使用

- 只有一个变化维度。如果格式在变而报表不变，你只需要[策略模式](../策略模式/)或一个普通接口。
- 两个现有接口都已经写好，只是互不兼容。事后让它们协同工作是[适配器模式](../适配器模式/)，而不是桥接模式。
- 只有一个实现，也不存在可信的第二个。通向单一实现者的桥是毫无回报的间接。
- 基本操作无法做到通用。如果每个实现都需要一组不同的操作，那么实现者接口要么膨胀成所有操作的并集（而大多数方法都抛出“不支持”），要么缩减到毫无用处。
- 在紧凑的循环中性能至关重要，而额外的虚调用或内存分配是可以测量出来的。这种情况很少见，但确实会出现在渲染和解析的热点路径中。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| M + N 个类，而不是 M × N 个 | 两个层次结构以及它们之间的引用，乍看之下更难理解 |
| 抽象与实现可以独立演进、独立发布 | 预先设计一套好的基本操作，需要对各种实现有真正的了解 |
| 实现可以在运行时选择和替换 | “最小公分母”式的接口可能隐藏某个实现独有的功能 |
| 实现细节对客户端隐藏 | 调试时要多穿过一层委托 |
| 具体实现者可以被共享，也可以被单独测试 | 容易在一个轴就够用的地方被过度使用 |

核心矛盾在于两个自由轴带来的灵活性，与选对接缝的难度之间。只有当实现者接口抓住了每个实现真正都能做到的事情时，桥接模式才会带来回报。选择小而可组合的基本操作（标题、段落、表格），让抽象在其之上构建更丰富的行为，并接受这样一个事实：只有某一个实现支持的功能，可能需要以可选能力的形式提供，而不是一个强制的方法。

## 实现要点

- **围绕基本操作来设计实现者，而不是围绕抽象。** 如果 `DocumentFormat` 长出了一个 `renderInvoice` 方法，桥就塌缩回了一个维度。
- **显式地处理可选能力。** 暴露一个能力对象或可选方法（`pageBreak?(): string`），让抽象优雅降级，而不是从不支持的方法中抛出异常。
- **尽可能让实现者保持无状态。** 无状态的实现者可以在抽象之间、请求之间自由共享。如果实现者必须持有状态（缓冲区、连接），就为每个抽象实例创建一个，或者传入一个工厂。
- **在一个地方选定实现者。** 一张查找表、一个工厂，或者一个能产出一组相互匹配的实现者的[抽象工厂模式](../抽象工厂模式/)，可以把这个选择排除在业务代码之外。
- **在 TypeScript 中，实现者可以是一个普通对象。** 一个满足 `DocumentFormat` 的对象字面量和类一样好用，这让测试替身变得轻而易举：一个返回带标签字符串的记录型格式，让你无需解析 HTML 就能断言报表的结构。
- **不要把它和消息模式相混淆。** 企业集成中的[消息桥](../消息桥/)连接两个消息系统，让消息在它们之间流动。两者只是名字相同，别无共同之处。
- **通过重构抵达这里。** 当你发现一个在两个轴上变化的子类层次结构时，[以委托取代子类](../以委托取代子类/)可以把其中一个轴抽取到它自己的层次结构中，这就是引入桥接的前一半。

## 已知应用

- 《设计模式》一书描述了 ET++ 工具包中的窗口系统抽象，其中 `Window` 委托给一个特定于平台的窗口实现。
- Java AWT 组件委托给原生的“对等”对象（`java.awt.peer` 接口），使同一个 `Button` 抽象能运行在多种窗口系统上。
- JDBC 让应用代码使用 `Connection`、`Statement` 和 `ResultSet`，而由数据库厂商的驱动程序提供实现，驱动程序则在运行时根据连接 URL 选定。
- C++ 的 pimpl 惯用法，在 Qt 中被广泛使用（称为“d-pointer”），用于在库的各个版本之间保持二进制兼容性。
- 操作系统的设备驱动模型，其中一个通用的块设备或网络设备接口由每家硬件厂商分别实现。

## 相关模式

- [适配器模式](../适配器模式/)：在接口设计完成之后，让互不相关的现有接口协同工作；桥接模式则是预先设计的，让两个层次结构可以各自变化。
- [策略模式](../策略模式/)：在一个接口背后替换一个算法；桥接模式在引用的另一端有一整个抽象层次结构，而它的实现者提供的是基本操作，而不是单个算法。
- [抽象工厂模式](../抽象工厂模式/)：可以为桥创建和配置一个相互匹配的实现者，例如某个平台的全部控件。
- [组合爆炸](../组合爆炸/)：当两个轴在子类中相乘时，桥接模式所消除的代码异味。
- [平行继承体系](../平行继承体系/)：一种相关的代码异味；桥接模式用一个引用取代了步调一致的子类化。
- [组合优于继承](../组合优于继承/)：在运行时连接双方背后的原则。
- [依赖倒置原则](../依赖倒置原则/)：抽象依赖于实现者接口，而不是具体的平台。
- [消息桥](../消息桥/)：一个名字相似、但毫不相关的企业集成模式。

## 参考文献与延伸阅读

- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。桥接模式最初的目录条目。
- James O. Coplien，*Advanced C++ Programming Styles and Idioms*，Addison-Wesley，1992 年。句柄/主体惯用法的出处。
- Herb Sutter，*Exceptional C++*，Addison-Wesley，1999 年。讲解了 pimpl 惯用法及其编译防火墙作用。
- Eric Freeman 和 Elisabeth Robson，*Head First Design Patterns*，第 2 版，O'Reilly Media，2020 年。桥接模式出现在介绍其余模式的附录中。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。参见“Replace Subclass with Delegate”。<https://martinfowler.com/books/refactoring.html>
- Refactoring.Guru，“Bridge”。<https://refactoring.guru/design-patterns/bridge>
- Wikipedia，“Bridge pattern”。<https://en.wikipedia.org/wiki/Bridge_pattern>
