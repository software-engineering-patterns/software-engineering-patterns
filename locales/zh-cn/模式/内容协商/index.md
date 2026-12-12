---
title: 内容协商
slug: 内容协商
category: api-design
kind: pattern
summary: 从一个 URI 提供同一个资源的不同表示，例如 JSON 或 CSV、英语或德语，根据客户端声明它所接受的东西进行选择。
aliases:
  - Conneg
  - 服务器驱动的协商
  - 主动协商
  - Server-Driven Negotiation
  - Proactive Negotiation
tags:
  - http
  - rest
  - media-types
  - interoperability
related:
  - api-版本控制
  - 格式指示符
  - 消息转换器
  - 问题详情
  - 容错读取者
  - 部分响应
  - 服务于前端的后端
---
# 内容协商

## 概要

内容协商让一个 URI 标识一个资源，而由服务器挑选一个适合每一个客户端的表示：一种格式（JSON、CSV、XML）、一种语言或者一种压缩方案。客户端在诸如 `Accept` 和 `Accept-Language` 之类的请求头中说明它的偏好，而服务器选择最佳的可用匹配，用 `Content-Type` 和 `Content-Language` 为它加上标签，并用 `Vary` 告诉缓存哪些请求头影响了这个选择。

## 别名

Conneg、服务器驱动的协商（Server-Driven Negotiation）或主动协商（Proactive Negotiation，这是 RFC 9110 使用的术语）。较少见的替代方案是由服务器列出选项、由客户端进行挑选，称为被动协商或代理驱动的协商（Reactive 或 Agent-Driven Negotiation）。

## 意图

把一个资源的身份与其表示的格式分离开来，使不同的客户端可以从同一个地址获得它们最能理解的形式，并且可以在不增加新 URI 的情况下添加新的格式。

## 问题

一个计费服务在 `/v1/invoices` 暴露发票。Web 应用想要 JSON。财务团队想要在一个电子表格中打开同一个列表，于是有人添加了 `/v1/invoices.csv`。然后一家欧洲子公司想要德语的发票行描述，于是出现了 `/v1/de/invoices`。一个合作伙伴集成仍然需要 XML，接着又有了 `/v1/invoices.xml`。每一个变体都有了它自己的处理器、它自己的授权检查，以及它自己的缺陷：CSV 导出忽略了日期过滤条件，而德语路由忘记了租户检查。

链接也会坏掉。一张链接到 `/v1/customers/42` 的 JSON 发票会把一个偏好 CSV 的客户端引向 JSON。而因为每一个变体都有它自己的 URI，同一张发票会以四个键被缓存四次，没有办法分辨它们是同一个资源。

根本的混淆在于客户端想要“什么”（三月份的发票）与它想要它们“如何”被表示之间。[媒体类型](https://en.wikipedia.org/wiki/Media_type)系统和 HTTP 的协商请求头正是为了把两者分开而存在的。

## 背景与制约因素

- **客户端能够使用的东西各不相同。** 浏览器、电子表格、合作伙伴系统和移动应用需要不同的格式。
- **一个资源应当只有一个身份。** 当一个 URI 只意味着一样东西时，链接、书签、权限和缓存都能工作得更好。
- **并不是每一个客户端都能设置请求头。** 一封电子邮件中的一个链接，或者一个电子表格的“从 URL 导入”功能，可能只能控制 URL。
- **缓存绝不能把变体混在一起。** 一个把 CSV 正文提供给 JSON 客户端的共享缓存，会以令人困惑的方式把事情弄坏。
- **默认值很重要。** 许多客户端发送 `Accept: */*` 或者什么都不发送。
- **错误也需要一种格式。** 一个请求了 CSV 的客户端，在出错时仍然需要一个机器可读的错误。

## 解决方案

把 URI 看作资源，并让请求头选择表示，遵循 RFC 9110 第 12 节：

1. **客户端发送偏好。** `Accept: text/csv, application/json;q=0.5` 的意思是“首选 CSV，JSON 也可以接受”。`q` 参数是一个介于 0 和 1 之间的质量值；`q=0` 意味着“不可接受”。允许使用诸如 `text/*` 和 `*/*` 之类的通配符，而一个更具体的范围会覆盖一个不那么具体的范围。`Accept-Language` 和 `Accept-Encoding` 对语言和[压缩](https://en.wikipedia.org/wiki/HTTP_compression)以同样的方式工作。
2. **服务器进行选择。** 它把自己能够生成的东西与客户端所接受的东西进行比较，挑选质量最高的匹配，并用它自己的偏好顺序来打破平局。
3. **服务器为结果加上标签。** `Content-Type`、`Content-Language` 和 `Content-Encoding` 描述了实际发送的东西。
4. **服务器告诉缓存。** `Vary: Accept, Accept-Language` 让共享缓存为那些请求头值的每一种组合存储一个单独的条目。
5. **服务器处理“没有匹配”。** 当不存在任何可接受的东西时，以 `406 Not Acceptable` 作答，或者忽略这个请求头并发送默认的表示，RFC 9110 也允许这样做。对于请求正文，对应的情况是当客户端发送的 `Content-Type` 不受支持时返回 `415 Unsupported Media Type`。

参与者有：**客户端**，它声明偏好；**协商器**，它解析请求头并选择一个变体；**表示写入器**（序列化器），每一种受支持的格式一个；以及**缓存**，它们遵守 `Vary`。

[内容协商](https://en.wikipedia.org/wiki/Content_negotiation)常常通过诸如 `application/vnd.example.invoice.v2+json` 之类的厂商媒体类型用于[API 版本控制](../api-版本控制/)。那是一个合理的选择，但它是通过协商交付的版本控制，并继承了协商的成本：版本在 URL 和日志中是不可见的，而每一个缓存都必须按照 `Accept` 进行区分。

## 结构

```mermaid
flowchart TD
    R[GET /v1/invoices<br/>Accept: text/csv, application/json;q=0.5] --> N{Negotiator}
    N -->|parse q-values and wildcards| S[Score each supported type]
    S --> B{Best score above 0?}
    B -->|yes, text/csv| W1[CSV writer]
    B -->|yes, application/json| W2[JSON writer]
    B -->|no| E[406 Not Acceptable<br/>problem+json listing supported types]
    W1 --> H[Set Content-Type and Vary: Accept]
    W2 --> H
    H --> C[(Shared cache keys on URI + Accept)]
```

处理器只获取一次资源，与格式无关。协商器针对客户端的 `Accept` 头，为服务器所支持的每一种格式打分，对每一种格式使用最具体的匹配范围。最好的正分选出一个写入器。响应总是携带 `Vary: Accept`，所以缓存会把 CSV 和 JSON 变体分开保存。

## 示例

一个小的、没有依赖的协商器，它实现了 `q` 值、通配符和具体性，并被发票列表所使用。

```typescript
interface MediaRange {
  type: string;
  subtype: string;
  q: number;
}

function parseAccept(header: string | null): MediaRange[] {
  if (header === null || header.trim() === "") return [{ type: "*", subtype: "*", q: 1 }];
  return header.split(",").flatMap((part) => {
    const [mediaRange, ...params] = part.trim().split(";").map((s) => s.trim());
    const [type, subtype] = (mediaRange ?? "").toLowerCase().split("/");
    if (!type || !subtype) return [];
    const qParam = params.find((p) => p.toLowerCase().startsWith("q="));
    const q = qParam ? Number.parseFloat(qParam.slice(2)) : 1;
    return Number.isNaN(q) ? [] : [{ type, subtype, q: Math.min(Math.max(q, 0), 1) }];
  });
}

function specificity(range: MediaRange, type: string, subtype: string): number {
  if (range.type === type && range.subtype === subtype) return 3;
  if (range.type === type && range.subtype === "*") return 2;
  if (range.type === "*" && range.subtype === "*") return 1;
  return 0; // does not match
}

/** Returns the best supported media type, or undefined when none is acceptable. */
export function negotiate(acceptHeader: string | null, supported: readonly string[]): string | undefined {
  const ranges = parseAccept(acceptHeader);
  let best: { mediaType: string; q: number } | undefined;

  for (const mediaType of supported) {
    // Server preference breaks ties, so list `supported` in preferred order.
    const [type, subtype] = mediaType.split("/") as [string, string];
    let matched: { q: number; spec: number } | undefined;
    for (const range of ranges) {
      const spec = specificity(range, type, subtype);
      if (spec > 0 && (matched === undefined || spec > matched.spec)) matched = { q: range.q, spec };
    }
    if (matched && matched.q > 0 && (best === undefined || matched.q > best.q)) {
      best = { mediaType, q: matched.q };
    }
  }
  return best?.mediaType;
}
```

处理器只加载一次发票，并把它们交给一个由协商器选出的写入器。错误也会经过协商：一个无法接受 JSON 的客户端仍然会得到一个[问题详情](../问题详情/)正文，因为 RFC 9110 允许服务器以客户端没有请求的形式发送一个错误。

```typescript
interface Invoice {
  number: string;
  customer: string;
  issuedOn: string; // ISO date
  totalCents: number;
  currency: string;
}

type Writer = (invoices: Invoice[]) => string;

const csvCell = (value: string): string => (/[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);

const WRITERS: Record<string, Writer> = {
  "application/json": (invoices) => JSON.stringify({ invoices }),
  "text/csv": (invoices) =>
    [
      "number,customer,issued_on,total,currency",
      ...invoices.map((i) =>
        [i.number, i.customer, i.issuedOn, (i.totalCents / 100).toFixed(2), i.currency].map(csvCell).join(","),
      ),
    ].join("\r\n"),
};
const SUPPORTED = Object.keys(WRITERS); // JSON first: preferred on ties and for */*

export async function listInvoices(
  request: Request,
  load: (month: string) => Promise<Invoice[]>,
): Promise<Response> {
  const mediaType = negotiate(request.headers.get("accept"), SUPPORTED);
  if (mediaType === undefined) {
    return Response.json(
      {
        type: "https://api.example.com/problems/not-acceptable",
        title: "No acceptable representation",
        status: 406,
        detail: `Supported media types: ${SUPPORTED.join(", ")}`,
      },
      { status: 406, headers: { "content-type": "application/problem+json", vary: "Accept" } },
    );
  }

  const month = new URL(request.url).searchParams.get("month") ?? new Date().toISOString().slice(0, 7);
  const invoices = await load(month); // one query, whatever the format
  return new Response(WRITERS[mediaType]!(invoices), {
    headers: {
      "content-type": mediaType === "text/csv" ? "text/csv; charset=utf-8" : mediaType,
      vary: "Accept",
      "cache-control": "private, max-age=60",
    },
  });
}
```

客户端从同一个 URI 请求它们所需要的东西：

```typescript
// The web app
const json = await fetch("https://billing.example.com/v1/invoices?month=2026-03", {
  headers: { accept: "application/json" },
});

// The finance export: CSV preferred, JSON as a fallback
const csv = await fetch("https://billing.example.com/v1/invoices?month=2026-03", {
  headers: { accept: "text/csv, application/json;q=0.5" },
});
console.log(csv.headers.get("content-type")); // "text/csv; charset=utf-8"
```

之后添加 XML 意味着添加一个写入器。过滤、授权和查询逻辑保持在一个地方，所以 CSV 导出再也不会忽略日期过滤条件了。

## 何时使用

- 同一个资源确实有好几种有用的表示：给程序用的 JSON、给电子表格用的 CSV、用于打印的 PDF，以及多种格式的图片。
- 你为使用好几种语言的用户提供服务，并希望每一个资源只有一个 URI，而不是每一种语言一个。
- 你希望由服务器和代理透明地处理压缩（`Accept-Encoding`）。
- 客户端是能够可靠地设置请求头的程序，例如 API 客户端和 SDK（软件开发工具包）。
- 你正在一个旧格式的旁边采用一种标准格式，例如在一个现有的错误格式旁边采用 `application/problem+json`。

## 何时不使用

- 客户端无法设置请求头：电子邮件中的链接、浏览器的地址栏，或者只接受一个 URL 的工具。另外提供一个查询参数或一个文件扩展名，或者用它们来代替。
- 这些“表示”实际上是不同的资源，例如一份摘要和一份带有不同数据的完整报告。给它们不同的 URI，或者使用[部分响应](../部分响应/)进行字段选择。
- 通过会忽略或错误处理 `Vary` 的基础设施进行缓存，使变体会在客户端之间泄漏。
- 可调试性和可发现性比 URI 的纯粹性更重要。URL 中的格式在日志中是可见的，容易分享，也容易在一个浏览器中尝试。
- 你需要按客户端类型使用不同的响应形状。那是[服务于前端的后端](../服务于前端的后端/)的工作，而不是格式协商的工作。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 无论格式或语言如何，每一个资源只有一个 URI | 表示的选择在 URL、日志和书签中是不可见的 |
| 共享的逻辑：查询、过滤和授权只编写一次 | 缓存必须按请求头进行区分，降低了命中率 |
| 在不增加新端点的情况下添加新的格式 | 正确地解析 `Accept`（通配符、`q`、具体性）很繁琐 |
| 浏览器、代理和 CDN 都能理解的标准 HTTP 机制 | 有些客户端会发送诸如 `*/*` 之类的模糊请求头，让默认值起决定作用 |
| 在旧的媒体类型旁边推出新的媒体类型的干净方式 | 错误和边界情况（`406`、`415`）需要有意识的设计 |

核心矛盾在于一个干净的资源模型与实际的可见性之间。内容协商让 URI 保持有意义，并让逻辑位于一个地方，却把所选择的表示隐藏在人们粘贴一个链接或阅读一份访问日志时看不到的请求头中。许多 API 最终把协商作为机制，并把一个查询参数（例如 `?format=csv`）作为一个优先的显式覆盖，这能让程序和人都满意。

## 实现要点

- **总是发送 `Vary`。** 任何其内容依赖于 `Accept`、`Accept-Language` 或 `Accept-Encoding` 的响应，都必须在 `Vary` 中列出这些请求头，包括错误响应和 `304` 响应。
- **决定 `*/*` 和缺失的请求头意味着什么。** 对你所支持的类型进行排序，使默认值是有意为之的，对于一个 API 来说通常是 JSON。
- **一致地返回 `406` 或一个默认值。** 返回 `406` 严格而清晰；回退到默认值对马虎的客户端更友好。为每一个 API 选择其中一种，并把它记录在文档中。
- **用 `415` 拒绝未知的请求正文。** 协商覆盖的是你发送的东西；`Content-Type` 检查覆盖的是你接收的东西。对于 `PATCH`，`Accept-Patch` 头（RFC 5789）宣告受支持的正文类型；否则在一个问题详情中列出它们。
- **给每一个变体它自己的 ETag。** 一个[条件请求](../条件请求/)绝不能把 CSV 正文和 JSON 正文看作相同的字节。
- **在生产环境中使用一个库，** 如果你的框架提供了的话。大多数 Web 框架都包含经过测试的协商器；示例展示的是规则，而不是重新实现它们的理由。
- **与集成中的消息格式区分开来。** 在消息传递中，每一条消息中的一个[格式指示符](../格式指示符/)告诉接收者如何解析它，而一个[消息转换器](../消息转换器/)在格式之间进行转换。内容协商发生在响应被生成之前，在客户端与服务器之间。
- **宽容地进行读取。** 收到 JSON 的客户端仍然应当遵循[容错读取者](../容错读取者/)的方法，因为协商选择的是一种格式，而不是一个确切的模式。

## 已知应用

- Web 浏览器在每一个请求上都发送 `Accept`、`Accept-Language` 和 `Accept-Encoding`，而 Web 服务器和 CDN 使用它们来选择压缩的、本地化的或现代的图片格式。
- GitHub REST API 推荐使用 `Accept: application/vnd.github+json`，并为一些端点支持自定义的媒体类型，例如文件内容的原始渲染或 HTML 渲染。
- ASP.NET Core 和 Spring MVC 根据 `Accept` 头选择输出格式化器或消息转换器。
- RDF（资源描述框架）和关联数据（Linked Data）服务器通常通过协商从同一个 URI 提供 Turtle、JSON-LD 或 HTML。

## 相关模式

- [API 版本控制](../api-版本控制/)：媒体类型版本控制是构建在内容协商之上的一种版本控制策略。
- [格式指示符](../格式指示符/)：消息传递中的对应物，一个告诉接收者一条消息使用哪一种格式的字段。
- [消息转换器](../消息转换器/)：在一条集成管道内部、而不是在请求时进行格式之间的转换。
- [问题详情](../问题详情/)：用于 `406` 和 `415` 响应的格式。
- [容错读取者](../容错读取者/)：在协商出的表示不断演进时，让客户端保持健壮。
- [部分响应](../部分响应/)：选择的是字段而不是格式；两者都会产生缓存变体。
- [服务于前端的后端](../服务于前端的后端/)：按客户端类型定制数据的形状，这是协商不应当试图去做的事情。

## 参考文献与延伸阅读

- R. Fielding、M. Nottingham 和 J. Reschke（编），RFC 9110，“HTTP Semantics”，IETF，2022 年。第 12 节定义了内容协商；第 12.5 节定义了 `Accept` 系列请求头。<https://www.rfc-editor.org/rfc/rfc9110>
- N. Freed、J. Klensin 和 T. Hansen，RFC 6838，“Media Type Specifications and Registration Procedures”，IETF，2013 年。定义了诸如 `vnd.` 之类的厂商树和结构化后缀。<https://www.rfc-editor.org/rfc/rfc6838>
- Roy Thomas Fielding，“Architectural Styles and the Design of Network-based Software Architectures”，博士论文，University of California, Irvine，2000 年。第 5 章把资源与它们的表示分离开来。<https://ics.uci.edu/~fielding/pubs/dissertation/top.htm>
- MDN Web Docs，“Content negotiation”。<https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Content_negotiation>
- MDN Web Docs，“Vary”。<https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Vary>
- Leonard Richardson 和 Mike Amundsen，*RESTful Web APIs*，O'Reilly Media，2013 年。
- Microsoft，“Web API design best practices”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
- GitHub，“Getting started with the REST API”，GitHub 文档。<https://docs.github.com/en/rest/using-the-rest-api/getting-started-with-the-rest-api>
- Wikipedia，“Content negotiation”。<https://en.wikipedia.org/wiki/Content_negotiation>
