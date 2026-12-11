---
title: 两步视图
slug: 两步视图
category: enterprise-application
kind: pattern
summary: 分两个阶段渲染一个页面，先把领域数据变成一个逻辑的、与表现无关的屏幕，再把这个逻辑屏幕变成最终格式化的输出。
aliases:
  - 两阶段渲染
  - Two-Stage Rendering
tags:
  - web
  - presentation
  - rendering
  - theming
  - poeaa
related:
  - 模板视图
  - 转换视图
  - 前端控制器
  - 模型-视图-控制器
  - 服务端渲染
  - 不要重复自己
  - 桥接模式
---
# 两步视图

## 概要

两步视图把渲染拆分为两个阶段。第一个阶段接收一个页面的领域数据，并产生一个逻辑屏幕：一个说明“这里有一个标题、一个字段列表、一张表格和两个动作”、却不带任何标记的结构。第二个阶段接收任何一个逻辑屏幕，并在应用了网站外观的情况下把它变成 HTML（或另一种格式）。因为第二个阶段是共享的，对网站外观的修改只需在一个地方进行，而你可以为了一个不同的品牌或设备完全替换掉它。

## 别名

两阶段渲染（Two-Stage Rendering）。一个更轻量的版本，即只有页面外壳是共享的，在框架中以布局（layout）或母版页（master page）的形式出现。

## 意图

把每一个页面上显示什么的决策，与每一个页面看起来如何的决策分离开来，使全局的外观可以发生变化，或者按品牌或设备有所不同，而无需编辑每一个页面。

## 问题

一家软件公司向连锁餐厅销售一个白标的点餐门户。每一家连锁店都有它自己的品牌：一家想要圆角卡片和深色主题，另一家想要紧凑的表格和它的企业字体，第三家想要一个大字号的无障碍版本。这个门户有大约四十个屏幕：菜单、订单历史、订单详情、发票、账户设置，等等。

第一个版本为每一个屏幕使用一个[模板视图](../模板视图/)，并按租户切换 CSS 类。在品牌之间只有颜色不同时，这还撑得住。然后一家连锁店要求把订单详情做成一个两栏的卡片布局，而不是一张表格，另一家要求每一个“危险”按钮都带有一个确认步骤和不同的措辞。开发者开始在模板中加入 `if tenant === ...`。很快就有了四十个模板，每一个都带有三个分支，而对字段标签渲染方式的一次修改（比如为了修复一个无障碍缺陷）意味着要编辑一百多个地方。

这种重复是结构性的。每一个模板都混合了两件事：订单详情屏幕上应当有哪些信息，以及这个租户如何呈现一个字段、一张表格或一个按钮。这两个关注点因为不同的原因、以不同的速度发生变化。

## 背景与制约因素

- **全局的外观和感觉经常变化。** 重新设计、品牌重塑、无障碍修复以及新的租户都会影响每一个页面。
- **页面内容随功能而变化。** 一个屏幕的字段和动作由产品团队决定，与样式无关。
- **多种外观。** 品牌、设备或输出格式需要对同一个逻辑屏幕进行不同的渲染。
- **一致性是一项要求。** 每一张表格、每一个表单和每一个按钮在整个网站中都应当看起来一样、行为一样。
- **抽象限制了表达力。** 一套逻辑屏幕词汇只能表达你放进去的东西；不寻常的页面会与它发生冲突。
- **[不要重复你自己](../不要重复自己/)。** 把表现决策复制到每一个页面中，必然会导致偏离。

## 解决方案

用两遍渲染，在两遍之间有一个中间表示。

1. **第一阶段（每个屏幕）**：接收这个页面的领域数据，并构建一个由面向表现但不带格式的元素组成的逻辑屏幕：页面标题、区段、字段列表、表格、按钮、通知。每一个屏幕有一个第一阶段转换。
2. **第二阶段（共享）**：接收任何一个逻辑屏幕，并把它渲染为最终的格式。每一种外观（每个品牌、设备或格式）有一个第二阶段渲染器，由所有屏幕共享。

参与者有：

- **领域模型或视图数据**：控制器所加载的东西。
- **第一阶段视图**：产生逻辑屏幕的、特定于页面的代码或模板。
- **逻辑屏幕**：中间模型。它的词汇是至关重要的设计决策。
- **第二阶段渲染器**：把逻辑元素变成输出。替换它就会改变整个网站的外观。

任何一个阶段都可以构建为一个[模板视图](../模板视图/)或一个[转换视图](../转换视图/)。Fowler 最初的示例对两个阶段都使用了 XSLT，还展示了一个第一阶段使用模板的版本。区分性的特征是中间的逻辑屏幕，而不是技术。

把它与诸如 Rails、Razor 和 Jinja 之类的框架中常见的布局功能进行比较。一个布局把每一个页面包裹在一个共享的外壳（页眉、导航、页脚）中，这消除了框架部分的重复，但让每一个页面内部的标记留在它自己的模板中。两步视图更进一步：每一个页面的内部也以逻辑的术语来表达，并由共享的阶段进行格式化。

## 结构

```mermaid
flowchart LR
    D1[Order data] --> S1a[Order detail screen]
    D2[Invoice data] --> S1b[Invoice screen]
    S1a --> L[(Logical screen)]
    S1b --> L
    L --> S2a[Default renderer]
    L --> S2b[Compact brand renderer]
    L --> S2c[Large-print renderer]
    S2a --> H[HTML]
    S2b --> H
    S2c --> H
```

每一个第一阶段视图知道一个屏幕的内容，而对标记一无所知。每一个第二阶段渲染器知道如何绘制每一种逻辑元素，而对订单或发票一无所知。需要编写的东西的数量是屏幕数加上渲染器数，而不是屏幕数乘以外观数。

## 示例

逻辑屏幕词汇是一个小小的可辨识联合。订单详情页面的第一阶段从领域数据构建它；第二阶段渲染任何一个屏幕。

```typescript
// The logical screen: what to show, never how.
type Element =
  | { kind: "section"; heading: string; children: Element[] }
  | { kind: "fields"; items: { label: string; value: string; emphasis?: boolean }[] }
  | { kind: "table"; columns: { header: string; numeric?: boolean }[]; rows: string[][] }
  | { kind: "notice"; tone: "info" | "warning"; text: string }
  | { kind: "actions"; items: { label: string; href: string; style: "primary" | "secondary" | "danger" }[] };

interface LogicalScreen {
  title: string;
  breadcrumbs: { label: string; href: string }[];
  body: Element[];
}

// Domain data for this page.
interface Order {
  id: string;
  placedAt: Date;
  status: "placed" | "preparing" | "ready" | "delivered" | "canceled";
  location: string;
  lines: { name: string; quantity: number; priceCents: number }[];
  totalCents: number;
  canCancel: boolean;
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (cents: number) => usd.format(cents / 100);

// First stage: one function per screen, domain data in, logical screen out.
export function orderDetailScreen(order: Order): LogicalScreen {
  const body: Element[] = [];
  if (order.status === "canceled") {
    body.push({ kind: "notice", tone: "warning", text: "This order was canceled and will not be charged." });
  }
  body.push(
    {
      kind: "section",
      heading: "Summary",
      children: [{
        kind: "fields",
        items: [
          { label: "Order", value: order.id },
          { label: "Placed", value: order.placedAt.toLocaleString("en-US") },
          { label: "Location", value: order.location },
          { label: "Status", value: order.status, emphasis: true },
        ],
      }],
    },
    {
      kind: "section",
      heading: "Items",
      children: [{
        kind: "table",
        columns: [{ header: "Item" }, { header: "Qty", numeric: true }, { header: "Price", numeric: true }],
        rows: [
          ...order.lines.map((l) => [l.name, String(l.quantity), money(l.quantity * l.priceCents)]),
          ["Total", "", money(order.totalCents)],
        ],
      }],
    },
    {
      kind: "actions",
      items: [
        { label: "Reorder", href: `/orders/${order.id}/reorder`, style: "primary" },
        ...(order.canCancel
          ? [{ label: "Cancel order", href: `/orders/${order.id}/cancel`, style: "danger" as const }]
          : []),
      ],
    },
  );
  return {
    title: `Order ${order.id}`,
    breadcrumbs: [{ label: "Orders", href: "/orders" }],
    body,
  };
}
```

第二阶段是一个接口，每一种元素一个方法。一个基础渲染器处理框架和分派；品牌只需覆盖那些它们以不同方式渲染的元素。

```typescript
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

interface Brand { name: string; stylesheet: string; logoUrl: string }

class DefaultRenderer {
  constructor(protected readonly brand: Brand) {}

  render(screen: LogicalScreen): string {
    const crumbs = screen.breadcrumbs.map((b) => `<a href="${esc(b.href)}">${esc(b.label)}</a>`).join(" / ");
    return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>${esc(screen.title)} | ${esc(this.brand.name)}</title>
<link rel="stylesheet" href="${esc(this.brand.stylesheet)}"></head>
<body>
<header><img src="${esc(this.brand.logoUrl)}" alt="${esc(this.brand.name)}"><nav>${crumbs}</nav></header>
<main><h1>${esc(screen.title)}</h1>${this.all(screen.body)}</main>
</body>
</html>`;
  }

  protected all(elements: Element[]): string {
    return elements.map((e) => this.element(e)).join("\n");
  }

  protected element(e: Element): string {
    switch (e.kind) {
      case "section": return this.section(e);
      case "fields": return this.fields(e);
      case "table": return this.table(e);
      case "notice": return this.notice(e);
      case "actions": return this.actions(e);
    }
  }

  protected section(e: Extract<Element, { kind: "section" }>): string {
    return `<section><h2>${esc(e.heading)}</h2>${this.all(e.children)}</section>`;
  }

  protected fields(e: Extract<Element, { kind: "fields" }>): string {
    const rows = e.items.map((f) =>
      `<dt>${esc(f.label)}</dt><dd>${f.emphasis ? `<strong>${esc(f.value)}</strong>` : esc(f.value)}</dd>`);
    return `<dl class="fields">${rows.join("")}</dl>`;
  }

  protected table(e: Extract<Element, { kind: "table" }>): string {
    const head = e.columns.map((c) => `<th scope="col"${c.numeric ? ' class="num"' : ""}>${esc(c.header)}</th>`).join("");
    const body = e.rows
      .map((r) => `<tr>${r.map((cell, i) => `<td${e.columns[i]?.numeric ? ' class="num"' : ""}>${esc(cell)}</td>`).join("")}</tr>`)
      .join("");
    return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  }

  protected notice(e: Extract<Element, { kind: "notice" }>): string {
    return `<p class="notice notice-${e.tone}" role="${e.tone === "warning" ? "alert" : "status"}">${esc(e.text)}</p>`;
  }

  protected actions(e: Extract<Element, { kind: "actions" }>): string {
    return `<div class="actions">${e.items
      .map((a) => `<a class="button button-${a.style}" href="${esc(a.href)}">${esc(a.label)}</a>`)
      .join("")}</div>`;
  }
}

// A brand that wants tables as stacked cards and a confirmation step on dangerous actions.
class CardBrandRenderer extends DefaultRenderer {
  protected override table(e: Extract<Element, { kind: "table" }>): string {
    const cards = e.rows.map((r) =>
      `<div class="card">${r.map((cell, i) => `<p><span>${esc(e.columns[i]?.header ?? "")}</span> ${esc(cell)}</p>`).join("")}</div>`);
    return `<div class="cards">${cards.join("")}</div>`;
  }

  protected override actions(e: Extract<Element, { kind: "actions" }>): string {
    return super.actions({
      ...e,
      items: e.items.map((a) => (a.style === "danger" ? { ...a, href: `${a.href}?confirm=1` } : a)),
    });
  }
}
```

控制器按租户挑选渲染器，并运行两个阶段。

```typescript
declare function loadOrder(id: string): Promise<Order>;
declare function brandFor(tenantId: string): { brand: Brand; layout: "default" | "cards" };

export async function showOrder(tenantId: string, orderId: string): Promise<string> {
  const { brand, layout } = brandFor(tenantId);
  const renderer = layout === "cards" ? new CardBrandRenderer(brand) : new DefaultRenderer(brand);
  const screen = orderDetailScreen(await loadOrder(orderId));
  return renderer.render(screen);
}
```

修复字段列表在标记方式上的一个无障碍缺陷，现在只是 `fields` 中的一次修改，而每一个租户的每一个屏幕都会获得这项修复。一个新的租户就是一个新的渲染器子类，通常只覆盖两三个方法。第一阶段函数是订单的一个纯函数，可以通过对普通数据进行断言来测试，而无需解析 HTML。

## 何时使用

- 一个应用程序服务于好几个品牌、租户、设备或输出格式，它们必须共享内容，但在表现上有所不同。
- 你预期会有全站范围的重新设计或无障碍改造，并希望它们只是一次修改，而不是四十次。
- 屏幕由一套可辨识的元素词汇（表单、字段列表、表格、通知、动作）构建而成，就像在后台工具和门户中那样。
- 你希望通过构造而不是通过审查来强制执行强有力的视觉一致性。
- 构建屏幕的团队不应当需要知道标记或样式的细节。

## 何时不使用

- 一个单一品牌的网站，其页面只共享一个页眉和页脚。一个框架布局（这个模式的一种部分形式）能以零代价给你大部分的好处。
- 每一个页面都经过单独设计的营销或编辑页面；一套固定的逻辑词汇会与设计师发生冲突。
- 已经由可复用的 UI 组件构建而成的丰富交互应用程序。一个组件库扮演着第二阶段的角色，而增加另一个中间模型会造成重复。
- 当你无法就一套逻辑词汇达成一致时。如果每一个新屏幕都需要一种新的元素，这个抽象就得不偿失。
- 渲染其形态由数据决定的任意内容树。那是[转换视图](../转换视图/)的领地，不过它可以充当任何一个阶段。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 全局的外观在一个地方改变 | 又多了一个需要设计、学习和维护的中间模型 |
| 多种外观的代价是屏幕数加上渲染器数，而不是屏幕数乘以外观数 | 逻辑词汇限制了页面能表达的东西 |
| 强有力的、自动的视觉一致性 | 需要一次性设计的页面需要逃生舱口 |
| 第一阶段视图是纯数据，易于测试 | 两遍处理要付出一些性能和内存的代价 |
| 构建屏幕的人不需要知道标记 | 调试要跨越两个阶段；最终的 HTML 在任何一个阶段中都看不到 |

核心矛盾在于一致性与表达力之间。逻辑屏幕是一份契约：只要页面能放进其中，你就能免费获得一致性和廉价的品牌重塑。每一个放不进去的页面都会迫使你在扩充词汇（这会让每一个渲染器变得更大）与增加一个逃生舱口（这会重新引入按页面的标记）之间作出选择。从你实际拥有的页面出发来设计词汇，让它保持小巧，并接受少数几个逃生舱口，而不是每个屏幕一种元素。

## 实现要点

- **从真实的屏幕出发设计词汇。** 列出你现有的页面所使用的元素；你通常会发现十到二十种。
- **让逻辑屏幕保持语义化。** “危险动作”是好的；“红色按钮”是第二阶段泄漏到了第一阶段。
- **使用穷尽的 switch。** 一个带有基于 `kind` 的 `switch` 的可辨识联合，能让编译器找出每一个遗漏了新元素的渲染器。
- **节制地提供一个原始的逃生舱口。** 一个携带预先渲染好的、受信任的 HTML 的元素，让不寻常的页面得以存在，但每一次使用都应当经过审查。
- **只在第二阶段进行转义。** 逻辑屏幕携带普通的字符串；渲染器针对它的输出格式对它们进行一次转义。
- **考虑把组件作为第二阶段。** 在基于组件的服务器端渲染中，一个布局组件库可以扮演第二阶段的角色，而第一阶段函数返回组件的属性。

## 已知应用

- Fowler 在 PoEAA 中的示例用 XSLT 以及 JSP 模板实现了两个阶段，把一个逻辑“屏幕” XML 渲染为 HTML。
- Apache Cocoon，一个 XML 发布框架，把页面构建为以特定于格式的序列化器结尾的 XML 管道，常常在逻辑内容上应用一个单独的表现样式表。
- 框架的布局功能，例如 Rails 布局、Razor 布局以及 Jinja 模板继承，实现了这个模式中共享框架的那一半。
- 服务器端渲染应用程序中的设计系统组件库常常充当共享的第二阶段，而页面只由库中的组件组合而成。

## 相关模式

- [模板视图](../模板视图/)：可以实现任何一个阶段；单独使用时，它会把表现决策留在每一个页面中。
- [转换视图](../转换视图/)：可以实现任何一个阶段，并且在逻辑屏幕是一棵树时是天然的选择。
- [前端控制器](../前端控制器/)：按租户或设备选择第二阶段渲染器的一个便利之处。
- [模型-视图-控制器](../模型-视图-控制器/)：两步视图把“视图”细化为一个逻辑视图和一个表现视图。
- [服务器端渲染](../服务端渲染/)：这些渲染模式运作于其中的更宽泛的背景。
- [桥接模式](../桥接模式/)：把一个抽象（逻辑屏幕）与可互换的实现（渲染器）分离开来的同一思想。
- [不要重复你自己](../不要重复自己/)：把表现移入一个共享阶段背后的原则。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，第 14 章，“Web Presentation Patterns”。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Two Step View”，PoEAA 目录。<https://martinfowler.com/eaaCatalog/twoStepView.html>
- Deepak Alur、John Crupi 和 Dan Malks，*Core J2EE Patterns: Best Practices and Design Strategies*，第 2 版，Prentice Hall，2003 年（组合视图，一种相关的页面组装方法）。
- Oracle，“Core J2EE Patterns: Composite View”。<https://www.oracle.com/java/technologies/composite-view.html>
- Ruby on Rails Guides，“Layouts and Rendering in Rails”。<https://guides.rubyonrails.org/layouts_and_rendering.html>
- Microsoft，“Layout in ASP.NET Core”。<https://learn.microsoft.com/en-us/aspnet/core/mvc/views/layout>
- W3C，“XSL Transformations (XSLT) Version 3.0”。<https://www.w3.org/TR/xslt-30/>
- Andy Hunt 和 Dave Thomas，*The Pragmatic Programmer*，Addison-Wesley，1999 年（DRY 原则）。
