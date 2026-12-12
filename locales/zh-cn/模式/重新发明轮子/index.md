---
title: 重新发明轮子
slug: 重新发明轮子
category: anti-patterns
kind: anti-pattern
summary: 一个团队为某样已经以成熟的、经过充分测试的形式存在的东西构建了它自己的版本，最终通常得到的是一个更差的版本，而它必须永远维护下去。
aliases:
  - 重新发明轮子
  - 方形轮子
  - Reinvent the Wheel
  - Square Wheel
tags:
  - reuse
  - build-versus-buy
  - maintainability
  - dependencies
  - productivity
related:
  - 非我发明
  - 内部平台效应
  - 金锤子
  - 船锚
  - 依赖地狱
  - 通用子域
  - 探针
  - 防腐层
---
# 重新发明轮子

## 概要

重新发明轮子是指在一个可靠的解决方案已经存在的情况下，为一个已被解决的问题编写你自己的实现：这个解决方案可能在语言的标准库中，在平台中，在一个成熟的开源包中，或者在一个商业产品中。自制的版本需要时间来编写，会遗漏那些已有方案多年前就处理过的边界情况，并成为你的团队必须永远维护、编写文档并保障安全的代码。被重新发明的轮子还常常是一个方形的轮子：它在作者测试过的那些情况下，勉强能滚动。

## 别名

Brown、Malveau、McCormick 和 Mowbray 在 *AntiPatterns*（1998 年）中把“重新发明轮子”（Reinvent the Wheel）描述为一个架构层面的问题，即系统被孤立地从零开始设计，而不是建立在现有系统的基础之上。“方形轮子”（square wheel）是对一个比原版更差的重新发明的非正式称呼。[重新发明轮子](https://en.wikipedia.org/wiki/Reinventing_the_wheel)这个习语本身远远早于软件就已出现。

## 症状

- **充满了已被解决的问题的工具模块。** `utils/` 中包含一个日期解析器、一个深拷贝函数、一个查询字符串构建器、一个 CSV 拆分器、一个 UUID 生成器以及一个电子邮件正则表达式，全都是内部编写的。
- **缺陷出现在基础设施而不是功能中。** 问题跟踪系统中有一些关于时区、Unicode、舍入或引号规则的工单，而这些代码并不是产品的一部分。
- **代码与一个你叫得出名字的库如出一辙。** 你读着这个模块，心想“这是一个知名库的更差版本”，或者“平台已经内置了这个功能”。
- **缺失的边界情况。** 自制的 CSV 解析器在遇到引号内的逗号时会出错；自制的重试没有抖动；自制的缓存从不淘汰。
- **长期进行的“框架”工作。** 一个团队花了好几个迭代在一个内部的日志、配置或 HTTP 层上，而功能工作在等待。
- **没有人事先检查过。** 当被问到“你找过现有的解决方案吗？”时，答案是“看起来自己写会更快”。

## 成因

- **不知道有什么已经存在。** 刚接触一门语言或一个平台的开发者不了解标准库，于是他们编写了已经存在的东西。这是最常见、也是最可以原谅的成因。
- **它看起来很容易。** 解析 CSV、格式化金额或比较日期看起来只需要几行代码。难点在于那一长串的情况，它们在生产环境发现之前都是不可见的。
- **不信任别人的代码。** 对质量、许可证、安全性或被弃置的担忧可能是正当的，但当它变成一种条件反射时，它就是[非我发明](../非我发明/)，这种组织上的偏见驱动着大量的重新发明。
- **学习与乐趣。** 构建你自己的版本既有教育意义，又令人满足。对于一个业余项目来说，这是一个很好的理由；对于生产代码来说，这是一个很糟糕的理由。
- **采用依赖的阻力。** 如果添加一个包需要好几个星期的审批，开发者就会为了避开这个流程而自己编写。
- **与现有工具不匹配。** 一个现有的解决方案能完成所需要的 90%，而团队没有去改造或包装它，而是重新构建了全部的 100%。

## 后果

- **更慢的交付。** 花在通用管道上的时间，就是没有花在让产品与众不同的东西上的时间。领域驱动设计把这类问题称为[通用子域](../通用子域/)：必要的，但不是你的优势所在。
- **更多的缺陷。** 成熟的库体现了来自成千上万用户的多年缺陷报告。一个新的实现要从零开始这条学习曲线。
- **安全风险。** 自制的密码学、身份验证、输入清理和解析，是漏洞的经典来源。
- **持续的维护。** 每一个被重新发明的组件都需要测试、文档、升级以及一个理解它的人。当那个人离开时，它就会成为一个[船锚](../船锚/)或一个谜团。
- **入职成本。** 新员工已经了解标准的工具；他们必须学习你的定制工具。
- **平台之中的平台。** 走得足够远时，重新发明会在应用程序内部重建宿主平台：一门内部的查询语言、类型系统或工作流引擎。那就是[内部平台效应](../内部平台效应/)。

## 示例

下面是一个订单管理服务中 `utils.ts` 的一部分。每一个函数被编写出来，都是因为“只需要几行代码”。

```typescript
// Deep copy an order before editing a draft.
export function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)); // Dates become strings, Maps become {}
}

// Build the query string for the carrier tracking API.
export function toQuery(params: Record<string, string>): string {
  return Object.entries(params).map(([k, v]) => k + "=" + v).join("&"); // no encoding
}

// Format money for invoices.
export function formatUsd(cents: number): string {
  const dollars = Math.floor(cents / 100);
  const rest = String(cents % 100).padStart(2, "0");
  return "$" + dollars.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",") + "." + rest; // wrong for negatives
}

// Generate order reference ids.
export function newId(): string {
  return Math.random().toString(36).slice(2, 10); // not unique enough, not random enough
}

// Parse a supplier price list upload.
export function parseCsv(text: string): string[][] {
  return text.split("\n").map((line) => line.split(",")); // breaks on quoted commas and CRLF
}

// Usage
const tracking = "https://carrier.example/track?" + toQuery({ ref: "A&B 42", zip: "97201" });
console.log(tracking); // ...ref=A&B 42&zip=97201 (the ampersand splits the parameter)
console.log(formatUsd(-1_050)); // "$-11.-50"
```

五个函数，五个潜在的缺陷。一个包含 `&` 的顾客引用会破坏跟踪 URL。一笔 10.50 美元的退款会被打印为 `$-11.-50`。来自 `Math.random` 的八个 36 进制字符在数量足够大时会发生冲突，而且这些值是可以预测的，所以任何人都不应依赖它们难以被猜到。一个像 `"Acme, Inc."` 这样的供应商名称会让价格清单中的每一列都发生错位。每一个都很容易写；没有一个是容易写对的。

## 重构后的方案

在编写通用代码之前，按以下顺序寻找它：语言和平台、标准库、维护良好的库，然后是商业服务。当你希望保留以后替换它的选择权时，把你所采用的东西包装在一个你自己的小接口之后，就像一个规模更小的[防腐层](../防腐层/)。

```typescript
import { parse } from "csv-parse/sync"; // a mature, widely used CSV parser

// Platform: structured cloning preserves Dates, Maps, Sets, and cycles.
export const cloneDraft = <T>(value: T): T => structuredClone(value);

// Platform: URL and URLSearchParams handle encoding.
export function trackingUrl(ref: string, zip: string): string {
  const url = new URL("https://carrier.example/track");
  url.search = new URLSearchParams({ ref, zip }).toString();
  return url.toString();
}

// Platform: Intl handles signs, grouping, and locales.
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export const formatUsd = (cents: number): string => usd.format(cents / 100);

// Platform: a version 4 UUID from a cryptographically secure source.
export const newOrderId = (): string => crypto.randomUUID();

// Library: handles quoting, escaped quotes, CRLF, and headers.
export interface PriceRow { sku: string; supplier: string; priceCents: string }
export function parsePriceList(text: string): PriceRow[] {
  return parse(text, { columns: true, skip_empty_lines: true, trim: true }) as PriceRow[];
}

// Usage
console.log(trackingUrl("A&B 42", "97201")); // https://carrier.example/track?ref=A%26B+42&zip=97201
console.log(formatUsd(-1_050)); // "-$10.50"
console.log(parsePriceList('sku,supplier,priceCents\nKETTLE-2L,"Acme, Inc.",2499'));
```

这个模块变得更短、更正确了，而剩下的代码是关于业务的（一个订单 ID、一个价格行），而不是关于字符串的。对于这个决定本身，有几个问题会有所帮助：

1. **这是我们的差异化所在吗？** 如果顾客是因为它而选择你，那么构建它可能是合理的。如果不是，就去购买或借用。
2. **总拥有成本是多少？** 把编写并维护你自己的版本与采用、升级和审计一个依赖进行比较。把安全补丁也算进去，而不仅仅是功能。
3. **候选方案有多健康？** 检查维护活跃度、许可证、发布历史以及它被使用的广泛程度。
4. **你能包装它吗？** 一个单薄的适配器让依赖保持在边缘，所以之后替换它只会触及一个文件。
5. **你能快速地试用它吗？** 一次比较两个库的、有时间限制的[探针](../探针/)，其成本通常低于自己编写的第一周。

相反的失败也是真实存在的。为每一个三行的函数添加一个包，会导致[依赖地狱](../依赖地狱/)、更大的攻击面以及供应链风险。目标是判断力，而不是一条你永远不能编写在别处已经存在的代码的规则。

## 何时使用

在某些情况下，构建你自己的版本是一个合理的、有意为之的选择：

- **它是你的核心领域。** 一家编写自己撮合引擎的交易公司，或者一家编写自己存储引擎的数据库公司，是在构建产品，而不是在重新发明轮子。
- **现有的选项确实不合适。** 性能、资源占用、许可证或监管方面的约束排除了现有的方案，而且你是经过检查而不是凭假设得出这个结论的。
- **依赖的成本会高于代码。** 一个微小的、稳定的函数，可能不值得引入一个带有它自己的传递依赖、发布节奏和安全暴露的包。
- **为了学习。** 编写你自己的 HTTP 服务器、解析器或数据库，是理解它们的一种绝佳方式。除非它赢得了自己的位置，否则让它远离生产环境。
- **当轮子已经过时时。** 有时候现有的解决方案已经陈旧、被弃置，或者是为不再适用的约束而构建的，而一个全新的设计才是正确的选择。对这是否属实要诚实。

## 何时不使用

- **对于任何安全敏感的东西。** 密码学、身份验证、密码哈希和清理，都应当来自经过充分评审的实现。
- **对于有许多边界情况的标准。** 日期和时区、Unicode、CSV、URL、电子邮件地址以及金额格式化，看起来都很简单，实际上都不简单。
- **当平台已经拥有它时。** 现代运行时自带了克隆、UUID、URL 处理、国际化和 fetch。首先学习标准库。
- **当团队很小或截止日期临近时。** 每一个被重新发明的组件都在与产品工作争夺同样的人。
- **当动机是不信任而不是证据时。** 如果没有人评估过现有的选项，你所看到的就是[非我发明](../非我发明/)，而不是一个构建还是购买的决定。

## 相关模式

- [非我发明](../非我发明/)：常常导致重新发明的文化偏见；非我发明是态度，重新发明轮子是由此产生的行为。
- [内部平台效应](../内部平台效应/)：走向极端的重新发明，在应用程序内部重建宿主平台。
- [金锤子](../金锤子/)：镜像，把一个熟悉的工具强加于每一个问题，而不是构建或选择正确的工具。
- [船锚](../船锚/)：一个被重新发明的组件，不再被使用，却因为成本太高而无法移除。
- [依赖地狱](../依赖地狱/)：另一侧的风险，当复用走得太远时。
- [通用子域](../通用子域/)：领域驱动设计中的术语，指那些最好由现成方案来解决的问题。
- [防腐层](../防腐层/)：一种在采用外部解决方案的同时、不让它的模型泄漏到你的模型中的方式。
- [探针](../探针/)：一次在决定构建之前评估现有选项的低成本实验。

## 参考文献与延伸阅读

- William J. Brown、Raphael C. Malveau、Hays W. "Skip" McCormick III 和 Thomas J. Mowbray，*AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*，Wiley，1998 年。把重新发明轮子描述为架构反模式之一。
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。把核心领域与那些更适合购买或借用的通用子域区分开来。
- Andrew Hunt 和 David Thomas，*The Pragmatic Programmer: From Journeyman to Master*，Addison-Wesley，1999 年；20 周年纪念版，2019 年。论了解你的工具以及避免重复的知识。
- Joel Spolsky，“In Defense of Not-Invented-Here Syndrome”，*Joel on Software*，2001 年。主张构建那些对你的业务而言是核心的东西。<https://www.joelonsoftware.com/2001/10/14/in-defense-of-not-invented-here-syndrome/>
- MDN Web Docs，“structuredClone() global function”。<https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone>
- MDN Web Docs，“Intl.NumberFormat”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat>
- Y. Shafranovich，“Common Format and MIME Type for Comma-Separated Values (CSV) Files”，RFC 4180，IETF，2005 年。提醒我们一种“简单”的格式有多少条规则。<https://www.rfc-editor.org/rfc/rfc4180>
- Wikipedia，“Reinventing the wheel”。<https://en.wikipedia.org/wiki/Reinventing_the_wheel>
