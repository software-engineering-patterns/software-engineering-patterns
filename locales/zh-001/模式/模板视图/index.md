---
title: 模板视图
slug: 模板视图
category: enterprise-application
kind: pattern
summary: 通过把页面写成一个带有标记的静态模板来渲染输出，这些标记会在页面被请求时被替换为动态的值。
aliases:
  - 服务器页面
  - 模板引擎
  - Server Page
  - Template Engine
tags:
  - web
  - presentation
  - rendering
  - html
  - poeaa
related:
  - 转换视图
  - 两步视图
  - 前端控制器
  - 页面控制器
  - 模型-视图-控制器
  - 服务端渲染
  - 关注点分离
---
# 模板视图

## 概要

模板视图从页面本身出发来渲染一个页面：大部分是静态的标记，在动态值要出现的地方嵌入了标记符。在请求时，一个模板引擎根据控制器所准备的模型来填充这些标记符。因为模板看起来就像输出，设计师和开发者可以直接阅读和编辑它，这也是为什么几乎每一个服务器端渲染的 Web 框架都附带一个模板引擎。

## 别名

服务器页面（Server Page，就像 JSP、ASP 和 PHP 页面那样）、模板引擎（template engine），或者 [Web 模板系统](https://en.wikipedia.org/wiki/Web_template_system)。

## 意图

把页面的外观与计算其数据的代码分离开来，方法是把页面表达为带有占位符的标记，并在渲染时根据一个准备好的模型来填充这些占位符。

## 问题

一个开票应用程序通过电子邮件向客户发送一张 HTML 发票，并在屏幕上显示同一张发票。第一个版本在代码中构建 HTML：一个函数拼接字符串，遍历明细项，格式化货币，并追加结束标签。它一直能用，直到设计团队要求一个新的布局。每一次修改，哪怕只是移动税费那一行，都意味着要编辑 TypeScript，在一个 200 行的函数中找到正确的 `+`，并祈祷标签仍然是配对的。

然后一份缺陷报告到来了。一位客户把他们的公司命名为 `<script>alert(1)</script> Ltd`，而发票页面运行了这段脚本。有人在几十个字段中忘记了转义其中一个。这是一个[跨站脚本](https://en.wikipedia.org/wiki/Cross-site_scripting)（XSS）漏洞，而字符串构建代码让它很容易被制造出来，却很难被发现。

团队想要的是把页面当作一个页面来看待：一个读起来就像它所产生的 HTML 的文件，在那里动态的部分一目了然，转义默认就会发生，并且一位设计师可以在不触及业务代码的情况下调整布局。

## 背景与制约因素

- **页面大部分是静态的。** 与发票上的数字相比，一张发票的结构和样式很少变化。
- **不同的人拥有不同的部分。** 设计师拥有标记和样式；开发者拥有数据和逻辑。
- **动态的部分需要逻辑。** 对明细项的循环、针对可选折扣的条件判断以及金额和日期的格式化，都必须住在某个地方。
- **模板中的逻辑会蔓延。** 每一种模板语言都让在页面中编写真正的代码成为可能，而随着时间的推移，这些代码不断积累，直到模板变成了一个程序。
- **默认就是安全的。** 来自用户的值必须针对输出的上下文（HTML 文本、属性、URL）进行转义，而转义不能依赖于记忆。
- **工具很重要。** 当模板与最终的输出相似时，编辑器、检查工具和预览的效果最好。

## 解决方案

把每一个页面写成一个模板：带有动态内容标记符的静态标记。标记符可以是简单的替换（`{{ customer.name }}`）、条件判断和循环。一个模板引擎解析模板，并在请求时根据控制器提供的一个模型对标记符进行求值。

Fowler 的关键建议是让模板尽可能地愚笨，并把逻辑推入一个**辅助对象**。模板向辅助对象提出简单的问题（“这张发票逾期了吗？”、“格式化后的总额是多少？”），而自己从不计算任何东西。这让模板可以被非程序员阅读，并让逻辑保持可测试。

参与者有：

- **模板**：嵌入了标记符的页面。
- **模板引擎**：解析模板，对标记符求值，对输出进行转义，并产生结果。
- **模型或视图模型**：控制器为页面准备的数据。
- **辅助对象**：一个包裹着模型、并暴露出可直接用于展示的值和简单谓词的对象。
- **控制器**：挑选模板并构建模型；参见[前端控制器](../前端控制器/)和[页面控制器](../页面控制器/)。

决定性的选择在于渲染的方向。在模板视图中，**输出驱动**着这个过程：你遍历模板，并在标记符要求的地方把数据拉进来。它的兄弟[转换视图](../转换视图/)则恰恰相反：你遍历**输入数据**，并为你遇到的每一个元素产出输出。当你需要在两者之上加上一个全站范围的外观时，就加上[两步视图](../两步视图/)。

## 结构

```mermaid
flowchart LR
    C[Controller] -->|builds| M[Model]
    C -->|selects| T[Template]
    M --> H[Helper]
    T --> E[Template engine]
    H --> E
    E -->|escaped HTML| R[Response]
```

控制器加载领域数据，并把它包裹在一个辅助对象中。它按名字选择一个模板，并把两者都交给引擎。引擎从上到下遍历模板，复制静态的标记，并为每一个被标记的值询问辅助对象，在写入之前对每一个值进行转义。模板从不直接深入数据库或领域模型。

## 示例

现代的 TypeScript 可以用带标签的模板字面量来表达模板视图，而不需要一门单独的模板语言。下面的 `html` 标签会转义每一个被插入的值，除非它已经被标记为安全的 HTML，所以默认的选择就是安全的选择。

```typescript
class SafeHtml {
  constructor(readonly value: string) {}
  toString(): string {
    return this.value;
  }
}

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
}

type Interpolation = string | number | SafeHtml | null | undefined | false | Interpolation[];

function render(value: Interpolation): string {
  if (value === null || value === undefined || value === false) return "";
  if (value instanceof SafeHtml) return value.value;
  if (Array.isArray(value)) return value.map(render).join("");
  return escapeHtml(String(value));
}

export function html(strings: TemplateStringsArray, ...values: Interpolation[]): SafeHtml {
  let out = strings[0];
  values.forEach((value, i) => {
    out += render(value) + strings[i + 1];
  });
  return new SafeHtml(out);
}
```

辅助对象把领域数据恰好转换为页面所需要的东西：格式化后的字符串以及是或否的回答。它持有所有本来会泄漏到模板中的逻辑。

```typescript
interface Invoice {
  number: string;
  customerName: string;
  issuedOn: Date;
  dueOn: Date;
  currency: string;
  lines: { description: string; quantity: number; unitPriceCents: number }[];
  discountCents: number;
  taxRate: number; // 0.2 for 20%
  paidOn?: Date;
}

class InvoiceHelper {
  private readonly money: Intl.NumberFormat;
  private readonly date = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

  constructor(private readonly invoice: Invoice, private readonly today: Date) {
    this.money = new Intl.NumberFormat("en-US", { style: "currency", currency: invoice.currency });
  }

  get number() { return this.invoice.number; }
  get customerName() { return this.invoice.customerName; }
  get issuedOn() { return this.date.format(this.invoice.issuedOn); }
  get dueOn() { return this.date.format(this.invoice.dueOn); }

  get lines() {
    return this.invoice.lines.map((l) => ({
      description: l.description,
      quantity: l.quantity,
      unitPrice: this.formatCents(l.unitPriceCents),
      amount: this.formatCents(l.quantity * l.unitPriceCents),
    }));
  }

  private get subtotalCents() {
    return this.invoice.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
  private get taxCents() {
    return Math.round((this.subtotalCents - this.invoice.discountCents) * this.invoice.taxRate);
  }

  get hasDiscount() { return this.invoice.discountCents > 0; }
  get subtotal() { return this.formatCents(this.subtotalCents); }
  get discount() { return this.formatCents(-this.invoice.discountCents); }
  get tax() { return this.formatCents(this.taxCents); }
  get total() { return this.formatCents(this.subtotalCents - this.invoice.discountCents + this.taxCents); }
  get isPaid() { return this.invoice.paidOn !== undefined; }
  get isOverdue() { return !this.isPaid && this.today > this.invoice.dueOn; }

  private formatCents(cents: number) {
    return this.money.format(cents / 100);
  }
}
```

现在模板读起来就像页面一样。它只包含替换、一个循环以及基于辅助对象谓词的条件判断。

```typescript
export const invoiceTemplate = (h: InvoiceHelper) => html`
  <article class="invoice">
    <header>
      <h1>Invoice ${h.number}</h1>
      <p>Billed to ${h.customerName}</p>
      <p>Issued ${h.issuedOn}, due ${h.dueOn}</p>
      ${h.isOverdue && html`<p class="badge badge-overdue">Overdue</p>`}
      ${h.isPaid && html`<p class="badge badge-paid">Paid</p>`}
    </header>
    <table>
      <thead><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead>
      <tbody>
        ${h.lines.map((line) => html`
          <tr><td>${line.description}</td><td>${line.quantity}</td><td>${line.unitPrice}</td><td>${line.amount}</td></tr>
        `)}
      </tbody>
    </table>
    <dl class="totals">
      <dt>Subtotal</dt><dd>${h.subtotal}</dd>
      ${h.hasDiscount && html`<dt>Discount</dt><dd>${h.discount}</dd>`}
      <dt>Tax</dt><dd>${h.tax}</dd>
      <dt>Total</dt><dd>${h.total}</dd>
    </dl>
  </article>`;

// In a page controller:
declare function loadInvoice(id: string): Promise<Invoice>;

export async function showInvoice(invoiceId: string): Promise<string> {
  const invoice = await loadInvoice(invoiceId);
  return invoiceTemplate(new InvoiceHelper(invoice, new Date())).toString();
}
```

那位名为 `<script>alert(1)</script> Ltd` 的客户现在被渲染为无害的文本，因为每一个值都要经过 `escapeHtml`，除非它是由 `html` 标签本身产生的一个 `SafeHtml`。辅助对象可以用普通的断言进行测试（`expect(helper.total).toBe("$123.00")`），而模板除了一个快照之外，已经没有任何值得进行单元测试的东西了。

同样的结构可以原封不动地应用于一门专用的模板语言，例如 Handlebars、Jinja、Razor 或 ERB：模板带有标记符，辅助对象或视图模型负责思考，而引擎默认进行转义。

## 何时使用

- 结构大多固定、内容不断变化的服务器端渲染的 HTML 页面、电子邮件或文档。
- 设计师或内容编辑需要在不触及应用逻辑的情况下修改标记的团队。
- 你希望一个页面的源代码与它的输出相似，使编辑器、预览和代码审查都很直截了当。
- 从一个固定的形态产生 HTML 之外的文本格式，例如配置文件、SQL 迁移脚手架或纯文本电子邮件。
- 任何你的框架默认的渲染方式就是一个模板引擎的情形；按照它的本意来使用它，胜过与它对抗。

## 何时不使用

- 输出的结构由输入的结构所驱动，例如渲染一棵任意的文档树，或者一个元素类型各不相同的内容模型。[转换视图](../转换视图/)能更自然地处理这种情况。
- 你必须把一个全局的外观应用于许多页面，并按租户或设备来切换它。使用[两步视图](../两步视图/)，每一步都可以使用模板。
- 高度交互的客户端界面，在那里一个在状态变化时重新渲染的组件框架比一次性的模板更合适。
- 当模板已经变成了程序，带有数据库调用、业务规则和嵌套的条件判断时。增加更多的模板无济于事；先把逻辑移入辅助对象和领域。
- 机器可读的输出，例如用于一个 API 的 JSON。直接序列化数据结构，而不是对文本进行模板化。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 模板看起来就像输出，所以易于阅读和编辑 | 模板语言让嵌入逻辑变得容易，而逻辑会不断积累 |
| 设计师和开发者可以在不同的文件上工作 | 模板难以进行单元测试；缺陷在渲染时才会显现 |
| 成熟的引擎默认提供感知上下文的转义 | 每一个引擎都有它自己的语法、怪癖和学习曲线 |
| 对于大部分是静态页面的常见情形，构建起来很快 | 除非你增加一个布局步骤，否则重复的布局片段往往会在模板之间被复制 |
| 适用于任何控制器风格 | 除非引擎是经过类型检查的，否则模板中的错误常常很晚才被发现 |

核心矛盾在于表达力与纪律之间。一门强大到足以处理真实页面的模板语言，也强大到足以容纳业务逻辑，而在模板中写下“再加一个条件就好”的便利性是持续存在的。当你把模板当作一个聪明的辅助对象的愚笨渲染来对待时，这个模式就会奏效：辅助对象是普通的、经过测试的代码，而模板保持着接近纯粹标记的状态。

## 实现要点

- **默认进行转义。** 选择一个除非被明确告知不要转义、否则会转义所有输出的引擎，并在代码审查中审查每一个“原始”或“不转义”的标记符。
- **针对上下文进行转义。** HTML 属性、URL、脚本或 CSS 中的文本，各自需要不同的转义。具有感知上下文的转义的引擎值得优先选择。
- **使用辅助对象或视图模型。** Fowler 推荐一个辅助对象；模型-视图-视图模型把同样的思想称为一个视图模型。无论哪种方式，都是模板提问，辅助对象作答。
- **偏爱经过类型检查的模板。** JSX、TSX、有类型的模板字面量以及一些编译型的引擎，能在构建时而不是在生产环境中捕获拼错的字段。
- **用局部模板处理重复。** 共享的片段，例如一个地址块，属于局部模板；共享的页面布局属于一个[两步视图](../两步视图/)或者布局功能。
- **测试辅助对象，对模板做快照。** 大部分逻辑都位于辅助对象中；少数几个渲染快照能捕获意外的标记变化。

## 已知应用

- JavaServer Pages（JSP）、经典的 Active Server Pages（ASP）以及 PHP 是这个模式最初的服务器页面形式。
- ASP.NET Core 中的 Razor、Ruby on Rails 中的 ERB、Python Web 框架中的 Jinja、Laravel 中的 Blade 以及 Spring 应用程序中的 Thymeleaf，是同一家族中的模板引擎。
- Mustache 和 Handlebars 是“无逻辑”的引擎，它们有意地限制了模板能做的事情，从而强制执行辅助对象的纪律。
- 用于服务器端渲染的 React 中的 JSX，是一种嵌入宿主语言中、默认带有类型检查和转义的模板视图。

## 相关模式

- [转换视图](../转换视图/)：遍历输入数据而不是输出模板的替代方案。
- [两步视图](../两步视图/)：为全站范围的布局增加第二个渲染步骤；每一步都可以是一个模板视图。
- [前端控制器](../前端控制器/)：模型和模板选择的一个常见来源。
- [页面控制器](../页面控制器/)：常常与每个页面一个模板配对。
- [模型-视图-控制器](../模型-视图-控制器/)：模板视图是服务器端 MVC 中“视图”的一种常见实现。
- [服务端渲染](../服务端渲染/)：在服务器上产生 HTML 的更宽泛的实践，常常使用模板。
- [关注点分离](../关注点分离/)：辅助对象的纪律所强制执行的原则。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，第 14 章，“Web Presentation Patterns”。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Template View”，PoEAA 目录。<https://martinfowler.com/eaaCatalog/templateView.html>
- Terence Parr，“Enforcing Strict Model-View Separation in Template Engines”，载于第 13 届国际万维网会议（WWW 2004）论文集，ACM，2004 年。
- Microsoft，“Layout in ASP.NET Core”（Razor 视图与布局）。<https://learn.microsoft.com/en-us/aspnet/core/mvc/views/layout>
- Ruby on Rails Guides，“Layouts and Rendering in Rails”。<https://guides.rubyonrails.org/layouts_and_rendering.html>
- Mustache，“Logic-less templates”。<https://mustache.github.io/>
- Pallets Projects，Jinja 文档。<https://jinja.palletsprojects.com/>
- OWASP，“Cross Site Scripting Prevention Cheat Sheet”。<https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html>
- Wikipedia，“Web template system”。<https://en.wikipedia.org/wiki/Web_template_system>
