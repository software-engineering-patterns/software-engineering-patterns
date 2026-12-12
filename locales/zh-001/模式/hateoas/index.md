---
title: HATEOAS
slug: hateoas
category: api-design
kind: pattern
summary: 在每一个 API 响应中包含指向当前被允许的下一步动作的链接，使客户端通过跟随服务器提供的链接来导航和改变状态，而不是自己构建 URL 和规则。
aliases:
  - 超媒体作为应用状态的引擎
  - 超媒体 API
  - 超媒体控件
  - Hypermedia as the Engine of Application State
  - Hypermedia API
  - Hypermedia controls
tags:
  - rest
  - hypermedia
  - http
  - api
related:
  - 面向资源的设计
  - 分页
  - 内容协商
  - api-版本控制
  - 容错读取者
  - 长时间运行操作
  - 有限状态机
---
# HATEOAS

## 概要

HATEOAS（Hypermedia as the Engine of Application State，超媒体作为应用状态的引擎）意味着，一个 API 响应以链接和表单的形式告诉客户端它接下来可以做什么，而客户端通过跟随它们来采取行动。客户端只知道一个入口点和一组链接关系名称；服务器决定哪些状态转换是可用的，以及它们位于哪里。URL 结构和许多工作流规则从客户端代码中移出，移到了服务器中。

## 别名

超媒体作为应用状态的引擎（Hypermedia as the Engine of Application State）；超媒体 API；超媒体控件。它对应于 Richardson 成熟度模型的第 3 级，Martin Fowler 的文章把这一级称为“超媒体控件”（Hypermedia Controls）。

## 意图

通过在每一个表示中交付可用的状态转换，把客户端与服务器的 URL 布局和状态转换规则解耦，使服务器可以在不破坏客户端的情况下演进工作流和地址。

## 问题

一个网上商店的订单 API 有十几条关于一个订单可以发生什么的规则。一个草稿可以被编辑、提交或删除。一个已提交的订单可以被支付或取消。一个已支付的订单只能在 30 分钟之内被取消，并且一旦发货就永远不能被取消。超过信用额度的订单首先需要一个审批步骤。

Web 应用、iOS 应用、Android 应用和两个合作伙伴集成都重复了这些规则，以决定显示哪些按钮以及调用哪些 URL。当业务部门添加“超过 5,000 欧元的订单需要第二次审批”时，五个团队修改了他们的代码，其中两个改得有点不对，而在几个星期里，Android 应用显示了一个“支付”按钮，按下它时会返回 `409 Conflict`。与此同时，后端团队想把支付拆分到一个带有它自己主机名的单独服务中，却做不到，因为每一个客户端都硬编码了 `/orders/{id}/payment`。

客户端与两样它们不应当拥有的东西耦合在一起：服务器的地址空间和服务器的状态机。

## 背景与制约因素

- **工作流变化的频率高于客户端发布的频率。** 尤其是移动应用，会以旧版本的形式保持安装好几年。
- **业务规则属于服务器。** 重新实现它们的客户端会逐渐失去同步。
- **URL 布局是实现细节。** 把一项能力移到另一个服务、主机或路径，不应当需要一次客户端发布。
- **客户端仍然需要理解含义。** 除非客户端知道“支付”或“取消”意味着什么，否则一个链接是没有用的；超媒体移动的是地址和可用性，而不是语义。
- **有效载荷的大小和交互的频繁程度很重要。** 链接会增加字节数，而跟随它们会增加往返次数。
- **工具期望固定的端点。** 代码生成器和 API 文档通常描述一棵静态的 URL 树，这与被发现的链接很难契合。

## 解决方案

让每一个表示都携带超媒体控件：标注了一个链接关系类型的链接（以及在有用的地方，描述方法和字段的表单）。只有当那个状态转换对这个调用者当前是被允许的时，服务器才会包含一个控件。客户端从一个众所周知的入口点出发，按照关系名称查找控件，并跟随它们。

参与者有：

- **入口点**：客户端被配置的那一个 URL，通常返回指向顶层集合的链接。
- **表示**：资源状态加上它的超媒体控件，采用一种定义了如何表达链接的媒体类型（例如 HAL、JSON:API、Siren，或者带有一个有文档记载的 `links` 对象的普通 JSON）。
- **链接关系**：赋予一个链接含义的名称，例如 `self`、`next`、`payment` 或 `cancel`。标准的关系由 IANA 依据 [RFC 8288](https://www.rfc-editor.org/rfc/rfc8288) 进行注册；特定于领域的关系由 API 进行记录，或者以 URI 的形式表达。
- **服务器端链接构建器**：检查状态和权限、并决定要输出哪些控件的组件。
- **超媒体客户端**：按照关系名称进行导航、并把 URL 看作不透明的代码。

这是 Roy Fielding 在他的博士论文中作为 [REST](https://en.wikipedia.org/wiki/REST) 统一接口的一部分而命名的约束，而在 2008 年的一篇博客文章中，他主张一个不遵循它的 API 不应当自称是 RESTful 的。在实践中，它建立在[面向资源的设计](../面向资源的设计/)之上：资源给了你可以链接到的东西，而 HATEOAS 告诉客户端哪些链接此刻是有效的。

## 结构

```mermaid
stateDiagram-v2
    [*] --> Draft: follow "orders" then POST
    Draft --> Submitted: follow "submit"
    Draft --> [*]: follow "delete"
    Submitted --> AwaitingApproval: follow "pay" (over credit limit)
    Submitted --> Paid: follow "pay"
    AwaitingApproval --> Paid: follow "approve"
    Submitted --> Canceled: follow "cancel"
    Paid --> Canceled: follow "cancel" (within 30 minutes)
    Paid --> Shipped
```

这个图是订单的[有限状态机](https://en.wikipedia.org/wiki/Finite-state_machine)，而每一个标着“跟随”的箭头都是一个只有在那个状态转换合法时服务器才会输出的链接。一个渲染订单的客户端当且仅当存在一个 `cancel` 链接时才会显示一个“取消”按钮。当 30 分钟的窗口关闭时，这个链接会从下一个响应中消失，而每一个客户端都会停止提供这个动作，而不需要知道原因。这是 Web 背后的[超媒体](https://en.wikipedia.org/wiki/Hypermedia)思想，被应用于机器客户端：一个浏览器也不知道一个网站的 URL 方案；它跟随页面中的链接。

## 示例

服务器一侧根据订单的状态和调用者的权限构建链接。表示遵循 HAL 的约定（以关系为键的 `_links`），并扩展了一个 `method` 提示，使客户端不必猜测。

```typescript
type OrderStatus = "DRAFT" | "SUBMITTED" | "AWAITING_APPROVAL" | "PAID" | "SHIPPED" | "CANCELED";

interface Link {
  href: string;
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  title?: string;
}

interface OrderRecord {
  id: string;
  status: OrderStatus;
  totalCents: number;
  currency: string;
  paidAt?: Date;
}

interface Caller {
  customerId: string;
  canApprove: boolean;
  creditLimitCents: number;
}

interface OrderRepresentation {
  id: string;
  status: OrderStatus;
  total: { amountCents: number; currency: string };
  _links: Record<string, Link>;
}

const CANCEL_WINDOW_MS = 30 * 60 * 1000;

export function representOrder(order: OrderRecord, caller: Caller, baseUrl: string, now = new Date()): OrderRepresentation {
  const self = `${baseUrl}/orders/${order.id}`;
  const links: Record<string, Link> = { self: { href: self } };

  switch (order.status) {
    case "DRAFT":
      links.edit = { href: self, method: "PATCH" };
      links.submit = { href: `${self}/submission`, method: "POST" };
      links.delete = { href: self, method: "DELETE" };
      break;
    case "SUBMITTED":
      // Payments live in another service; clients never see the difference.
      links.pay = { href: `https://payments.example.com/intents?order=${order.id}`, method: "POST", title: "Pay for this order" };
      links.cancel = { href: `${self}/cancellation`, method: "POST" };
      break;
    case "AWAITING_APPROVAL":
      if (caller.canApprove) links.approve = { href: `${self}/approval`, method: "POST" };
      break;
    case "PAID":
      if (order.paidAt && now.getTime() - order.paidAt.getTime() < CANCEL_WINDOW_MS) {
        links.cancel = { href: `${self}/cancellation`, method: "POST" };
      }
      links.receipt = { href: `${self}/receipt` };
      break;
    case "SHIPPED":
      links.tracking = { href: `${self}/shipment` };
      break;
    case "CANCELED":
      break;
  }

  return {
    id: order.id,
    status: order.status,
    total: { amountCents: order.totalCents, currency: order.currency },
    _links: links,
  };
}
```

一个刚刚提交的订单的响应看起来是这样的：

```json
{
  "id": "o-7781",
  "status": "SUBMITTED",
  "total": { "amountCents": 48900, "currency": "EUR" },
  "_links": {
    "self": { "href": "https://shop.example.com/api/orders/o-7781" },
    "pay": { "href": "https://payments.example.com/intents?order=o-7781", "method": "POST", "title": "Pay for this order" },
    "cancel": { "href": "https://shop.example.com/api/orders/o-7781/cancellation", "method": "POST" }
  }
}
```

客户端从一个入口点出发，并按照关系名称进行导航。它从不拼接路径。

```typescript
interface Resource {
  _links: Record<string, Link>;
}

export class LinkNotAvailableError extends Error {
  constructor(public readonly rel: string) {
    super(`Transition "${rel}" is not available on this resource`);
    this.name = "LinkNotAvailableError";
  }
}

export class HypermediaClient {
  constructor(private readonly entryPoint: string, private readonly token: string) {}

  async root<T extends Resource>(): Promise<T> {
    return this.request<T>({ href: this.entryPoint });
  }

  can(resource: Resource, rel: string): boolean {
    return rel in resource._links;
  }

  async follow<T extends Resource>(resource: Resource, rel: string, body?: unknown): Promise<T> {
    const link = resource._links[rel];
    if (!link) throw new LinkNotAvailableError(rel);
    return this.request<T>(link, body);
  }

  private async request<T>(link: Link, body?: unknown): Promise<T> {
    const response = await fetch(link.href, {
      method: link.method ?? "GET",
      headers: {
        accept: "application/hal+json",
        authorization: `Bearer ${this.token}`,
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`${link.method ?? "GET"} ${link.href} failed: ${response.status}`);
    return (await response.json()) as T;
  }
}

// Usage: render actions from links, then follow one.
const client = new HypermediaClient("https://shop.example.com/api", "token-from-login");
const home = await client.root<Resource>();
const draft = await client.follow<OrderRepresentation>(home, "orders", { items: [{ sku: "LAMP-3", quantity: 1 }] });
const submitted = await client.follow<OrderRepresentation>(draft, "submit");

const actions = ["pay", "cancel", "approve"].filter((rel) => client.can(submitted, rel));
console.log(`Show buttons: ${actions.join(", ")}`); // "pay, cancel"

if (client.can(submitted, "pay")) {
  await client.follow(submitted, "pay", { method: "card", cardToken: "tok_visa_4242" });
}
```

当业务部门添加第二次审批的规则时，只有 `representOrder` 发生变化。当支付迁移到它们自己的主机时，只有 `href` 发生变化。客户端继续工作，因为它们依赖的是关系名称（`pay`、`cancel`），以及“链接不存在”意味着“现在不行”。

## 何时使用

- 好几个独立发布的客户端（移动应用、合作伙伴集成）共享一个规则会变化的工作流。
- 你希望在不协调客户端发布的情况下，在服务或主机之间迁移能力。
- UI 应当精确地反映服务器端的权限和状态，只显示会成功的动作。
- API 是长期存在的、公开的，而你希望限制客户端可以对 URL 结构做出的假设。
- 集合是分页的，而你希望客户端跟随 `next` 和 `prev` 链接，而不是自己计算偏移量。

## 何时不使用

- 一个团队同时拥有服务器和它唯一的客户端，并且两者一起部署。共享的代码或一份有类型的契约能以更少的繁文缛节提供同样的安全性。
- 高流量的机器对机器调用，在那里每一个字节和每一次往返都很重要，而工作流是固定的。
- 客户端是根据一份 OpenAPI 描述生成的，而团队期望一棵静态的 URL 树；没有人去跟随的部分超媒体只会增加噪音。
- 交互是一个没有工作流的单一操作（查询一个汇率、验证一个地址）。
- 你无法承诺使用稳定的、有文档记载的关系名称。带有临时起意的关系名称的超媒体，只是把耦合从路径转移到了字符串上。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| URL 可以在不破坏客户端的情况下变化 | 更大的有效载荷，以及为每一个响应构建链接的额外工作 |
| 工作流规则位于一个地方，即服务器 | 客户端仍然需要通过带外的方式了解关系的含义 |
| 客户端只显示会成功的动作 | 逐个链接地导航可能会增加往返次数 |
| 鼓励显式的、有文档记载的状态机 | 很少有客户端库和代码生成器能很好地支持它 |
| 分页、相关资源和动作共享一种机制 | 很容易做一半：链接存在，但客户端忽略了它们 |

核心矛盾在于服务器的自由与客户端的简单之间。超媒体让服务器可以自由地演进 URL 和规则，但前提是客户端真的按照链接进行导航，并且能容忍新的或缺失的链接。许多团队在响应中添加了 `_links`，然后看着客户端照样硬编码路径，只付出了代价却没有得到好处。决定你最需要消除哪一种耦合。如果是工作流规则，就输出动作链接，并把“链接存在”作为得知一个动作被允许的有文档记载的方式。如果是 URL 布局，就要求客户端从入口点出发，并通过在一个测试环境中偶尔修改非入口的 URL 来强制执行这一点。

## 实现要点

- **选择一种媒体类型并坚持使用它。** HAL 简单并且被广泛理解；JSON:API、Siren 和 Collection+JSON 增加了表单或更丰富的控件。通过 `Content-Type` 宣告它，并通过[内容协商](../内容协商/)来支持它。
- **优先使用已注册的关系名称。** 使用 IANA 注册表中的 `self`、`next`、`prev`、`edit` 和 `collection`，并在一个地方记录自定义的关系名称。
- **不存在也是一种信号。** 在文档中说明，一个缺失的链接意味着这个状态转换不可用。这样客户端就可以隐藏一个按钮，而不是处理一个 `409`。
- **让服务器保持权威。** 链接是给客户端的一个提示，而不是一道安全边界。当请求到达时，再次验证每一个状态转换；自链接被输出以来，状态可能已经发生了变化。
- **用链接进行分页。** 带有 `rel="next"` 的 HTTP `Link` 头是一个轻量级的起点；参见[分页](../分页/)。
- **链接到操作。** 一个缓慢的动作可以返回一个指向它的操作资源的链接；参见[长时间运行操作](../长时间运行操作/)。
- **与宽容的客户端搭配。** 客户端应当忽略未知的链接和字段，这就是[容错读取者](../容错读取者/)模式；正是它让添加一个新的状态转换成为一种非破坏性的变化。
- **用一个跟随链接的客户端进行测试。** 从入口点出发、按照关系名称到达每一个状态的契约测试，既能捕获损坏的链接，也能捕获作弊的客户端。

## 已知应用

- Web 本身：带有链接和表单的 HTML 页面是最初的超媒体应用，而浏览器是通用的超媒体客户端。
- Spring HATEOAS 为 Java 服务提供了链接构建器和 HAL 渲染。
- GitHub REST API 在 HTTP `Link` 头中返回分页链接，并在表示中返回诸如 `comments_url` 之类的 URL 字段。
- Atom 发布协议（RFC 5023）使用链接关系告诉客户端在哪里发布和编辑条目。

## 相关模式

- [面向资源的设计](../面向资源的设计/)：提供了链接所指向的命名资源；HATEOAS 在此之上增加了可被发现的状态转换。
- [分页](../分页/)：`next` 和 `prev` 链接是实践中最常见的超媒体控件。
- [内容协商](../内容协商/)：客户端和服务器就一种支持超媒体的媒体类型达成一致的方式。
- [API 版本控制](../api-版本控制/)：当只有 URL 或工作流发生变化时，超媒体减少了对新版本的需要，尽管对于模式的变化，它并不能消除这种需要。
- [容错读取者](../容错读取者/)：客户端必须忽略未知的链接，超媒体的演进才是安全的。
- [长时间运行操作](../长时间运行操作/)：一个指向操作资源的链接告诉客户端去哪里轮询。
- [有限状态机](../有限状态机/)：服务器端的模型，它的合法状态转换变成了链接。

## 参考文献与延伸阅读

- Roy Thomas Fielding，*Architectural Styles and the Design of Network-based Software Architectures*，博士论文，University of California, Irvine，2000 年，第 5 章，“Representational State Transfer (REST)”。<https://ics.uci.edu/~fielding/pubs/dissertation/rest_arch_style.htm>
- Roy T. Fielding，“REST APIs must be hypertext-driven”，Untangled（博客），2008 年。<https://roy.gbiv.com/untangled/2008/rest-apis-must-be-hypertext-driven>
- Martin Fowler，“Richardson Maturity Model: steps toward the glory of REST”，martinfowler.com，2010 年。<https://martinfowler.com/articles/richardsonMaturityModel.html>
- Jim Webber、Savas Parastatidis 和 Ian Robinson，*REST in Practice: Hypermedia and Systems Architecture*，O'Reilly Media，2010 年。
- Leonard Richardson、Mike Amundsen 和 Sam Ruby，*RESTful Web APIs*，O'Reilly Media，2013 年。
- Mark Nottingham，“Web Linking”，RFC 8288，IETF，2017 年。<https://www.rfc-editor.org/rfc/rfc8288>
- Mike Kelly，“JSON Hypertext Application Language”，Internet-Draft。<https://datatracker.ietf.org/doc/html/draft-kelly-json-hal>
- JSON:API 规范。<https://jsonapi.org/>
- Wikipedia，“HATEOAS”。<https://en.wikipedia.org/wiki/HATEOAS>
