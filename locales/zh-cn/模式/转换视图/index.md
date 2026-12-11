---
title: 转换视图
slug: 转换视图
category: enterprise-application
kind: pattern
summary: 通过逐个元素地遍历领域数据、并对每一种元素应用一条转换规则来渲染输出，而不是填充一个页面形态的模板。
aliases:
  - 转换器视图
  - XSLT 视图
  - Transformer View
  - XSLT View
tags:
  - web
  - presentation
  - rendering
  - xslt
  - poeaa
related:
  - 模板视图
  - 两步视图
  - 访问者模式
  - 解释器模式
  - 组合模式
  - 模型-视图-控制器
  - 管道与过滤器
---
# 转换视图

## 概要

转换视图通过一次一个元素地处理输入数据，并对它所发现的每一种元素应用一条规则来产生输出。没有页面形态的模板；只有一组转换，每种元素类型一个，而输出的结构遵循输入的结构。XSLT 是经典的实现，而如今每当一棵富文本或 Markdown 树通过一张节点渲染器映射表被渲染时，你都会遇到同样的思想。

## 别名

转换器视图（Transformer View）、XSLT 视图（XSLT View）。在内容系统中，这组规则常常被称为序列化器、渲染器映射表或一组节点渲染器。

## 意图

通过按照以元素类型为键的规则来转换输入的每一个元素，把领域数据变成表现，使输出能适应输入所具有的任何结构。

## 问题

一家零售商的内容团队在一个结构化的编辑器中撰写商品描述。一份描述不是一个扁平的字符串：它是一棵由标题、段落、项目符号列表、强调文本、指向其他商品的链接、尺码表以及诸如“保养说明”或“召回通知”之类的标注框组成的树。每一个商品页面、移动应用、电子邮件简报以及电商平台的数据源都必须渲染这些描述。

第一次尝试为商品页面使用了一个[模板视图](../模板视图/)。对于一个固定的布局，它是可行的，但一份描述的结构并不是固定的：一份有三个段落，另一份有一个标题、一个嵌套在标注框中的列表，以及一张表格。模板里充满了对“块”的循环以及一长串 `if block.type === ...` 条件判断，每一个分支都有它自己针对子元素的嵌套循环。然后电子邮件团队需要带有内联样式、没有标注框图标的同样描述，而电商平台的数据源需要纯文本。每一种输出都复制了那一串条件判断。一种新的块类型“视频嵌入”必须在四个地方添加，而其中两处漏掉了它，悄无声息地让视频从简报中消失了。

输出的形态取决于输入的形态。一个页面形态的模板是用错了工具。

## 背景与制约因素

- **输入的结构各不相同。** 文档、内容树和层次化的数据有着任意的嵌套以及一个开放的元素类型集合。
- **好几种输出共享一个输入。** 用于网页的 HTML、用于电子邮件的带内联样式的 HTML、用于数据源的纯文本，也许还有 PDF。
- **规则是局部的。** 如何渲染一个列表项，很少取决于除了这个列表项及其子元素之外的任何东西。
- **未知的元素总会出现。** 由一个更新的编辑器创建的内容，可能包含一个旧的渲染器从未见过的类型。
- **输出的可读性。** 有了模板，你能看到页面；有了转换，你看到的是规则，而最终的页面只有在它们运行时才会浮现出来。
- **转义和安全仍然适用。** 来自编辑器的文本节点必须被转义，而链接必须被校验。

## 解决方案

为每一种输入元素编写一个转换。渲染器遍历输入树。对于每一个节点，它查找该节点类型的规则，而这条规则为该节点产生输出，通常是通过递归地转换该节点的子元素并把结果包裹起来。整体的输出就是这些小输出的组合。

参与者有：

- **输入模型**：一棵由有类型的元素组成的树，常常是一个[组合模式](../组合模式/)结构，例如一份 XML 文档、一棵[抽象语法树](https://en.wikipedia.org/wiki/Abstract_syntax_tree)或者一个 JSON 内容模型。
- **转换规则**：每种元素类型一个函数，每一个都为它的元素产生输出，并把子元素委托回遍历器。
- **转换器**：遍历输入、选择规则并连接结果的引擎。在 XSLT 中，这就是按匹配模式应用模板的处理器。
- **后备规则**：对于一个没有规则的元素类型该怎么办。

Fowler 在 *Patterns of Enterprise Application Architecture* 中的描述直接对比了这两个家族。一个[模板视图](../模板视图/)是围绕输出来组织的：你编写页面，并把数据拉进去。一个转换视图是围绕输入来组织的：你访问每一份数据，并推出它应当变成的东西。总的来说，两者没有孰优孰劣；它们适合不同形态的问题。

转换视图在精神上接近于[访问者模式](../访问者模式/)和[解释器模式](../解释器模式/)：三者都遍历一个结构，并针对每种节点类型做某件事。区别在于目的。访问者模式是为一个对象结构增加操作的一般性方式；解释器模式对一门语言进行求值；而转换视图专门把数据变成表现。

## 结构

```mermaid
flowchart TB
    D[Input tree] --> W[Transformer]
    W -->|node.type = heading| R1[heading rule]
    W -->|node.type = paragraph| R2[paragraph rule]
    W -->|node.type = list| R3[list rule]
    W -->|unknown type| R4[fallback rule]
    R3 -->|children| W
    R1 --> O[Output fragments]
    R2 --> O
    R3 --> O
    R4 --> O
```

转换器接收根节点，并根据它的类型进行分派。一条拥有子元素的规则，例如一个列表或一个标注框，会为每一个子元素再次调用转换器，所以递归遵循着输入的嵌套。片段向上回流并被连接起来。替换规则集就能替换输出格式，而无需触及输入或遍历器。

## 示例

商品描述以一棵 JSON 内容树的形式到达。一张有类型的规则表把每一种节点类型映射到一个渲染函数。TypeScript 的映射类型让编译器坚持要求每一种节点类型都有一条规则。

```typescript
type Inline =
  | { type: "text"; value: string }
  | { type: "emphasis"; children: Inline[] }
  | { type: "strong"; children: Inline[] }
  | { type: "productLink"; sku: string; children: Inline[] };

type Block =
  | { type: "heading"; level: 2 | 3; children: Inline[] }
  | { type: "paragraph"; children: Inline[] }
  | { type: "list"; ordered: boolean; items: Block[][] }
  | { type: "callout"; tone: "info" | "warning"; title: string; children: Block[] }
  | { type: "sizeChart"; columns: string[]; rows: string[][] };

type ContentNode = Inline | Block;
type NodeOf<T extends ContentNode["type"]> = Extract<ContentNode, { type: T }>;

interface Transformer {
  node(n: ContentNode): string;
  all(nodes: readonly ContentNode[]): string;
}

type RuleSet = { [T in ContentNode["type"]]: (node: NodeOf<T>, t: Transformer) => string };

function createTransformer(rules: RuleSet): Transformer {
  const t: Transformer = {
    node(n) {
      const rule = rules[n.type] as (node: ContentNode, t: Transformer) => string;
      return rule(n, t);
    },
    all(nodes) {
      return nodes.map((n) => t.node(n)).join("");
    },
  };
  return t;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
```

现在有两个规则集：一个用于网站，一个用于需要纯文本的电商平台数据源。每一条规则恰好处理一种元素，并把子元素委托回转换器。

```typescript
const productUrl = (sku: string) => `/products/${encodeURIComponent(sku)}`;

export const webHtmlRules: RuleSet = {
  text: (n) => escapeHtml(n.value),
  emphasis: (n, t) => `<em>${t.all(n.children)}</em>`,
  strong: (n, t) => `<strong>${t.all(n.children)}</strong>`,
  productLink: (n, t) => `<a href="${productUrl(n.sku)}">${t.all(n.children)}</a>`,
  heading: (n, t) => `<h${n.level}>${t.all(n.children)}</h${n.level}>`,
  paragraph: (n, t) => `<p>${t.all(n.children)}</p>`,
  list: (n, t) => {
    const tag = n.ordered ? "ol" : "ul";
    return `<${tag}>${n.items.map((item) => `<li>${t.all(item)}</li>`).join("")}</${tag}>`;
  },
  callout: (n, t) =>
    `<aside class="callout callout-${n.tone}" role="note"><h4>${escapeHtml(n.title)}</h4>${t.all(n.children)}</aside>`,
  sizeChart: (n) => {
    const head = n.columns.map((c) => `<th scope="col">${escapeHtml(c)}</th>`).join("");
    const body = n.rows.map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`).join("");
    return `<table class="size-chart"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  },
};

export const plainTextRules: RuleSet = {
  text: (n) => n.value,
  emphasis: (n, t) => t.all(n.children),
  strong: (n, t) => t.all(n.children).toUpperCase(),
  productLink: (n, t) => t.all(n.children),
  heading: (n, t) => `${t.all(n.children)}\n\n`,
  paragraph: (n, t) => `${t.all(n.children)}\n\n`,
  list: (n, t) =>
    n.items.map((item, i) => `${n.ordered ? `${i + 1}.` : "-"} ${t.all(item).trim()}\n`).join("") + "\n",
  callout: (n, t) => `${n.title.toUpperCase()}: ${t.all(n.children)}`,
  sizeChart: (n) => [n.columns, ...n.rows].map((r) => r.join(" | ")).join("\n") + "\n\n",
};
```

使用它，每一种输出格式只需一行。同一份描述同时供给两者。

```typescript
const description: Block[] = [
  { type: "heading", level: 2, children: [{ type: "text", value: "Trail Runner 3" }] },
  {
    type: "paragraph",
    children: [
      { type: "text", value: "A lightweight shoe for " },
      { type: "emphasis", children: [{ type: "text", value: "technical terrain" }] },
      { type: "text", value: ". Pair it with our " },
      { type: "productLink", sku: "SOCK-MERINO-M", children: [{ type: "text", value: "merino socks" }] },
      { type: "text", value: "." },
    ],
  },
  {
    type: "callout",
    tone: "info",
    title: "Care instructions",
    children: [{ type: "paragraph", children: [{ type: "text", value: "Hand wash cold. Air dry away from heat." }] }],
  },
  { type: "sizeChart", columns: ["US", "EU", "cm"], rows: [["9", "42.5", "27"], ["10", "44", "28"]] },
];

const web = createTransformer(webHtmlRules).all(description);
const feed = createTransformer(plainTextRules).all(description).trim();
```

当内容团队增加一个“videoEmbed”块时，你把它加到 `Block` 联合类型中，而编译器会拒绝构建，直到每一个规则集都有了一条 `videoEmbed` 规则。第一个版本中那个悄无声息丢失内容的缺陷变成了一个编译错误。每一条规则都只有几行，并且可以用单个节点进行单元测试。

## 何时使用

- 输入是一棵结构各不相同的树或文档：富文本、Markdown、XML 文档、内容管理块，或者嵌套的配置。
- 你需要从同一个输入得到好几种输出格式，例如网页 HTML、电子邮件 HTML、纯文本和一个数据源。
- 规则天然地局限于每一种元素类型，并且不需要太多关于周围页面的知识。
- 输入已经是 XML，而你的平台有良好的 XSLT 支持，所以转换可以是声明式的。
- 你想要一项编译时或模式层面的保证，确保每一种元素类型都有一种渲染方式。

## 何时不使用

- 输出有一个固定的、经过设计的布局（一个仪表盘、一张发票、一个结账页面），数据被倒入一个个槽位中。一个[模板视图](../模板视图/)要容易阅读和设计得多。
- 设计师拥有标记，并且需要在一个文件中看到页面。一个规则集会把页面分散到许多小函数中。
- 转换需要大量的跨元素上下文，例如编号、目录或相互引用的脚注。转换可以做到这一点，但你会需要多遍处理或累积的状态，而简单性就消失了。
- 你很想仅仅为了 XSLT 本身而把它引入一个没有 XML 的技术栈。学习曲线和工具的代价很少能得到回报。
- 你需要在被转换的内容周围加上一个全站范围的布局。与[两步视图](../两步视图/)结合使用，而不是把布局埋没在规则之中。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 输出自然地适应任意结构的输入 | 最终的页面在源代码中的任何地方都看不到 |
| 每一条规则都小巧、局部，并且易于测试 | 设计师会觉得规则集难以编辑 |
| 新的输出格式就是新的规则集，输入无需改变 | 跨元素的功能需要额外的遍数或状态 |
| 有类型的规则表或模式可以保证每一种元素都得到处理 | 经典的引擎 XSLT 有着陡峭的学习曲线和冗长的语法 |
| 避免了充满类型检查的逻辑繁重的模板 | 在非常大的文档上进行深度递归需要谨慎 |

核心矛盾在于可见性与适应性之间。一个模板向你展示页面，而当页面有一个固定的设计时，这恰恰就是你想要的。转换视图向你展示规则，而当输入决定形态时，这恰恰就是你想要的。如果你发现自己在一个模板中编写类型分派的条件判断，那么是输入在驱动输出，你应当切换到转换。如果你发现自己编写的转换的输出是一个固定的页面，那就切换回去。

## 实现要点

- **让后备规则显式化。** 决定未知的节点类型应当抛出异常、什么也不渲染，还是渲染它们的子元素。在生产环境中，渲染子元素并记录一条警告常常是最友好的选择。
- **在叶子规则中进行转义。** 文本节点和属性值是用户文本进入输出的唯一地方；在那里转义，且只转义一次。
- **校验链接。** 产出 URL 的规则应当构建 URL，就像 `productUrl` 所做的那样，而不是把任意的输入复制到 `href` 属性中。
- **偏爱穷尽的类型。** 一个基于可辨识联合的映射类型，就像示例中那样，把一条缺失的规则变成一个编译错误。
- **及早规划多遍处理的需求。** 如果你需要一个目录或脚注，就增加第一遍处理，把它们收集到一个传递给规则的上下文对象中。
- **XSLT 的特定之处。** 在 XSLT 中，`xsl:apply-templates` 就是那个递归的“转换我的子元素”调用，而 `xsl:template match=` 声明了一条规则。浏览器暴露了一个 `XSLTProcessor` API，不过服务器端处理更为常见。

## 已知应用

- XSLT 是一项 W3C 标准，它正是为此而设计的：通过把模板与元素进行匹配来转换 XML 文档。DocBook 工具链使用 XSLT 样式表，从一个源头产生 HTML 和印刷输出。
- unified 生态系统中的 Markdown 处理器（remark 和 rehype）把内容解析为语法树，并通过按节点的处理器进行渲染。
- 富文本编辑器和无头内容系统通常会附带一些渲染器，把每一种块或标记类型映射到一个组件或 HTML 函数；Sanity 的 Portable Text 是一个有文档记录的例子。
- Pandoc 通过把内容读入一棵抽象的文档树，并用一个按节点类型、特定于格式的写入器进行写出，在文档格式之间进行转换。

## 相关模式

- [模板视图](../模板视图/)：由输出驱动的替代方案；对于固定的布局选择它。
- [两步视图](../两步视图/)：常常由两个转换构建而成，一个产生一个逻辑页面，一个产生 HTML。
- [访问者模式](../访问者模式/)：一种用于对一个结构进行按节点类型操作的一般性面向对象机制。
- [解释器模式](../解释器模式/)：遍历一棵树来对一门语言求值，而不是渲染它。
- [组合模式](../组合模式/)：输入树的常见结构。
- [模型-视图-控制器](../模型-视图-控制器/)：转换视图是实现视图的一种方式。
- [管道与过滤器](../管道与过滤器/)：转换很自然地串联成由一连串转换组成的管道。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，第 14 章，“Web Presentation Patterns”。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Transform View”，PoEAA 目录。<https://martinfowler.com/eaaCatalog/transformView.html>
- W3C，“XSL Transformations (XSLT) Version 3.0”，W3C 推荐标准，2017 年。<https://www.w3.org/TR/xslt-30/>
- Michael Kay，*XSLT 2.0 and XPath 2.0 Programmer's Reference*，第 4 版，Wiley/Wrox，2008 年。
- MDN Web Docs，“XSLTProcessor”。<https://developer.mozilla.org/en-US/docs/Web/API/XSLTProcessor>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年（访问者模式与解释器模式）。
- Pandoc，“Pandoc User's Guide”。<https://pandoc.org/MANUAL.html>
- Wikipedia，“XSLT”。<https://en.wikipedia.org/wiki/XSLT>
