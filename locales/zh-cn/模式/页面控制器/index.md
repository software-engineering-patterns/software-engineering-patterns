---
title: 页面控制器
slug: 页面控制器
category: enterprise-application
kind: pattern
summary: 用一个专属的控制器对象处理网站的每一个页面或动作，它读取请求、调用领域并选择视图。
aliases:
  - 页面处理器
  - 代码隐藏
  - Page Handler
  - Code-Behind
tags:
  - web
  - presentation
  - model-view-controller
  - http
related:
  - 前端控制器
  - 应用控制器
  - 模型-视图-控制器
  - 模板视图
  - 转换视图
  - 服务层
  - 两步视图
---
# 页面控制器

## 概要

页面控制器是一个处理网站上某一个特定页面或动作的请求的对象（或模块）。它解码请求，调用模型来完成工作，并选择和填充渲染响应的视图。Web 服务器或路由层把每一个 URL 映射到它自己的页面控制器，所以代码的结构映射了网站的结构。

## 别名

页面处理器（page handler）。在 ASP.NET Web Forms 中，每个页面的代码隐藏（code-behind）类扮演着这个角色，而 ASP.NET Core Razor Pages 称之为页面模型（page model）。基于文件的路由框架把每一个文件称为一个路由或页面模块。

## 意图

为网站上的每一个页面或动作提供一个显而易见的地方来存放它的输入处理和控制逻辑，与它所调用的领域逻辑以及渲染其输出的模板相分离。

## 问题

你在构建一家商店的账户区域。有一个订单列表页面、一个带有“取消订单”按钮的订单详情页面，以及一个带有编辑表单的地址簿。每一个页面最早的版本都是单个服务器页面，延续着 [PHP](https://en.wikipedia.org/wiki/PHP)、[JavaServer Pages](https://en.wikipedia.org/wiki/JavaServer_Pages) 和 [Active Server Pages](https://en.wikipedia.org/wiki/Active_Server_Pages) 的传统：一个混入了代码的模板，它读取查询参数，打开一个数据库连接，检查订单是否属于已登录的客户，然后打印 HTML。

这在一段时间内是可行的。然后取消按钮需要校验输入，调用支付提供商进行退款，在订单已经发货时显示一条错误消息，并在之后进行重定向，使刷新浏览器不会取消两次。模板长出了条件语句，所有权检查被复制粘贴到三个页面中，而编辑 HTML 的设计师不断地破坏退款逻辑。没有人能在不渲染一个页面的情况下测试“已发货的订单无法取消”。

你希望解释一个请求的代码住在 HTML 之外的某个地方，并且希望每一个页面的逻辑都容易找到：订单详情页面的逻辑应当在订单详情页面的控制器中。

## 背景与制约因素

- **网站是以页面和动作来组织的。** 开发者、测试人员和支持人员想的都是“订单详情页面”，所以以这种方式组织的代码很容易浏览。
- **请求处理是控制逻辑，而不是表现。** 解析参数、检查权限、调用服务以及选择要显示什么，都不属于模板。
- **跨越页面的共同行为是存在的。** 身份验证、错误处理和布局几乎适用于所有地方，不应当被复制。
- **大多数页面都很简单。** 对于“加载这个并显示它”来说，一个重量级的分派架构是大材小用。
- **导航流程可能会变得复杂。** 向导和多步骤的结账让逐页的逻辑难以保持一致。
- **HTTP 有它的规则。** `GET` 应当可以安全地重复；改变状态的动作应当使用 `POST`，并且通常在之后进行重定向。

## 解决方案

为每一个逻辑页面或动作创建一个控制器。路由层（无论是 Web 服务器、一个框架的基于文件的路由，还是一张简单的表）把每一个 URL 映射到它的控制器。控制器：

1. 解码请求：路径参数、查询字符串、表单字段和会话；
2. 执行任何特定于页面的检查，例如这位客户是否可以查看这个订单；
3. 调用模型（通常通过一个[服务层](../服务层/)）来读取数据或执行一个动作；
4. 选择一个视图，并把它所需的数据传递给它，或者进行重定向。

视图，通常是一个[模板视图](../模板视图/)，只负责渲染。模型对 HTTP 一无所知。共享的行为放在每一个页面控制器都会使用的一个基类或辅助函数中，而不是放在一个中央分派器中。

这是[模型-视图-控制器](../模型-视图-控制器/)中的控制器在 Web 服务器端最常见的应用方式，每个页面一个控制器，而不是每个部件一个。

参与者有：

- **页面控制器**：每个页面或动作一个；处理请求并选择响应。
- **模型**：完成真正工作的领域对象和服务。
- **视图**：渲染控制器交给它的数据的模板。
- **路由器**：把 URL 映射到页面控制器；常常由 Web 服务器或框架提供。
- **辅助函数或基类**：共享的请求处理，例如身份验证、错误页面和布局。

## 结构

```mermaid
sequenceDiagram
    participant Browser
    participant Router
    participant Ctrl as OrderDetailsPage
    participant Svc as OrderService
    participant View as orderDetailsView
    Browser->>Router: GET /account/orders/42
    Router->>Ctrl: get(request, { orderId: "42" })
    Ctrl->>Svc: getOrderForCustomer("42", customerId)
    Svc-->>Ctrl: order
    Ctrl->>View: render({ order, flash })
    View-->>Ctrl: HTML
    Ctrl-->>Browser: 200 OK
    Browser->>Router: POST /account/orders/42/cancel
    Router->>Ctrl: post(request, { orderId: "42" })
    Ctrl->>Svc: cancelOrder("42", customerId)
    Ctrl-->>Browser: 303 See Other to /account/orders/42
```

路由器仅根据 URL 来决定由哪一个页面控制器获得请求。订单详情控制器同时拥有这个页面的显示（`GET`）和取消动作（`POST`）。在 `GET` 时，它获取数据并渲染一个模板。在 `POST` 时，它执行动作并进行重定向，遵循 [Post/Redirect/Get](https://en.wikipedia.org/wiki/Post/Redirect/Get) 约定，使浏览器刷新不会重复取消操作。

## 示例

这个示例使用标准的 Fetch API 的 `Request` 和 `Response` 类型，Node.js、Deno、Bun 以及边缘运行时都提供了它们，并且不使用任何框架。首先是共享的部分：一个页面控制器接口、一个辅助基类以及一个最小化的路由器。

```typescript
// web/page-controller.ts
export type Params = Record<string, string>;

export interface Session {
  customerId: string;
  flash?: string;
}

export interface PageController {
  get?(request: Request, params: Params, session: Session): Promise<Response>;
  post?(request: Request, params: Params, session: Session): Promise<Response>;
}

export abstract class BasePage {
  protected html(body: string, status = 200): Response {
    return new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8" } });
  }

  protected redirect(location: string): Response {
    return new Response(null, { status: 303, headers: { location } });
  }

  protected notFound(): Response {
    return this.html("<h1>Not found</h1>", 404);
  }
}

export class NotFoundError extends Error {}
export class DomainRuleError extends Error {}

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
```

模型是控制器所调用的一个服务。它对请求或 HTML 一无所知：

```typescript
// domain/order-service.ts
export interface OrderView {
  id: string;
  status: "paid" | "shipped" | "cancelled";
  placedAt: Date;
  totalCents: number;
  lines: { name: string; quantity: number }[];
}

export interface OrderService {
  listForCustomer(customerId: string): Promise<OrderView[]>;
  getForCustomer(orderId: string, customerId: string): Promise<OrderView>; // throws NotFoundError
  cancel(orderId: string, customerId: string): Promise<void>;               // throws DomainRuleError
}
```

每一个页面都有它自己的控制器。订单详情控制器处理订单的显示和取消动作，并把渲染委托给一个模板函数：

```typescript
// web/pages/order-details-page.ts
const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

function orderDetailsView(order: OrderView, flash?: string): string {
  const lines = order.lines
    .map((l) => `<li>${escapeHtml(l.name)} &times; ${l.quantity}</li>`)
    .join("");
  const cancelForm =
    order.status === "paid"
      ? `<form method="post" action="/account/orders/${encodeURIComponent(order.id)}/cancel">
           <button>Cancel order</button>
         </form>`
      : "";
  return `<h1>Order ${escapeHtml(order.id)}</h1>
    ${flash ? `<p class="flash">${escapeHtml(flash)}</p>` : ""}
    <p>Status: ${order.status}. Total: ${money(order.totalCents)}</p>
    <ul>${lines}</ul>
    ${cancelForm}`;
}

export class OrderDetailsPage extends BasePage {
  constructor(private readonly orders: OrderService) {
    super();
  }

  async get(_request: Request, params: Params, session: Session): Promise<Response> {
    try {
      const order = await this.orders.getForCustomer(params.orderId!, session.customerId);
      const flash = session.flash;
      session.flash = undefined;
      return this.html(orderDetailsView(order, flash));
    } catch (error) {
      if (error instanceof NotFoundError) return this.notFound();
      throw error;
    }
  }

  async post(_request: Request, params: Params, session: Session): Promise<Response> {
    const orderId = params.orderId!;
    try {
      await this.orders.cancel(orderId, session.customerId);
      session.flash = "Your order has been canceled and a refund is on its way.";
    } catch (error) {
      if (error instanceof NotFoundError) return this.notFound();
      if (!(error instanceof DomainRuleError)) throw error;
      session.flash = error.message;
    }
    return this.redirect(`/account/orders/${encodeURIComponent(orderId)}`);
  }
}

// web/pages/order-list-page.ts
export class OrderListPage extends BasePage {
  constructor(private readonly orders: OrderService) {
    super();
  }

  async get(_request: Request, _params: Params, session: Session): Promise<Response> {
    const orders = await this.orders.listForCustomer(session.customerId);
    const rows = orders
      .map((o) => `<li><a href="/account/orders/${encodeURIComponent(o.id)}">${escapeHtml(o.id)}</a>
        ${o.placedAt.toDateString()}, ${money(o.totalCents)}, ${o.status}</li>`)
      .join("");
    return this.html(`<h1>Your orders</h1><ul>${rows}</ul>`);
  }
}
```

最后，路由表把 URL 映射到页面控制器。在许多框架中，这张表隐含在文件系统中；在这里它是一个简短的列表：

```typescript
// web/server.ts
interface Route {
  pattern: RegExp;
  page: PageController;
}

export function createHandler(orders: OrderService, loadSession: (r: Request) => Promise<Session>) {
  const details = new OrderDetailsPage(orders);
  const routes: Route[] = [
    { pattern: /^\/account\/orders$/, page: new OrderListPage(orders) },
    { pattern: /^\/account\/orders\/(?<orderId>[\w-]+)$/, page: details },
    { pattern: /^\/account\/orders\/(?<orderId>[\w-]+)\/cancel$/, page: { post: details.post.bind(details) } },
  ];

  return async (request: Request): Promise<Response> => {
    const { pathname } = new URL(request.url);
    for (const { pattern, page } of routes) {
      const match = pattern.exec(pathname);
      if (!match) continue;
      const handler = request.method === "GET" ? page.get : request.method === "POST" ? page.post : undefined;
      if (!handler) return new Response("Method not allowed", { status: 405 });
      const session = await loadSession(request);
      return handler.call(page, request, { ...match.groups }, session);
    }
    return new Response("Not found", { status: 404 });
  };
}

// With Deno: Deno.serve(createHandler(orderService, sessions.load));
// With Bun:  Bun.serve({ fetch: createHandler(orderService, sessions.load) });
```

测试一个页面控制器不需要服务器：用一个伪造的 `OrderService` 构造它，用一个 `Request` 调用 `post`，然后对 `Response` 的状态和 `location` 头进行断言。领域规则（“已发货的订单不能被取消”）则针对服务单独进行测试，完全不涉及 HTTP。

## 何时使用

- 网站的逻辑自然地对应于页面和动作，而大多数页面都有直截了当的“加载并显示”或“提交并重定向”的行为。
- 你希望一位新开发者可以通过查看一个页面的 URL 找到它的代码。
- 你在使用一个带有基于文件的路由或页面模型的框架（Razor Pages、Next.js、SvelteKit、Remix），它已经实现了这种结构。
- 页面在依赖和逻辑上的差异大到一个单一的中央分派器会变成一个巨大的 switch 语句。
- 你希望一次一个页面地把逻辑从服务器页面和模板中移出，移入可测试的代码中。

## 何时不使用

- 每一个请求都必须经过同一条复杂的管道（安全、本地化、租户解析、审计），而辅助函数总是被遗忘。一个[前端控制器](../前端控制器/)把这条管道放在一个地方。
- 导航是一个复杂的流程，例如一个下一屏取决于状态的多步骤结账。把流程逻辑放在一个[应用控制器](../应用控制器/)中，使页面控制器不必各自编码其中的一部分。
- 你在构建一个没有页面的 JSON API。面向资源的处理器或者一个带有中间件的路由器，比一个页面隐喻更合适。
- 页面是一个丰富的客户端应用程序。服务器提供数据，而“页面”逻辑住在客户端组件中。
- 每一个控制器都只会是转发给一个模板的单行代码。静态页面或普通的模板就足够了。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 代码结构映射了网站结构，所以很容易找到一个页面的逻辑 | 共享的行为必须由每一个控制器引入，并且可能会被遗忘 |
| 简单而直接；几乎不需要框架机制 | 用于共享行为的基类层次结构会变得又深又僵化 |
| 每一个页面都可以被隔离地测试和修改 | 复杂的导航逻辑分散在许多控制器之中 |
| 把请求处理挡在模板之外，把 HTTP 挡在领域之外 | 许多小控制器；相似的页面会重复代码 |
| 适用于基于文件的路由和渐进式采用 | 横切性的修改（一项新的安全检查）会触及每一个控制器 |

核心矛盾在于局部性与集中控制之间。页面控制器把每一个页面的处理恰好放在你会去找它的地方，这让简单的网站保持简单。它没有一个单一的地方来存放适用于每一个请求的东西，所以这些东西必须在每一个控制器中被记住，或者从一个基类继承而来。前端控制器作出的是相反的交换。在实践中，大多数现代框架把两者结合了起来：一个前端控制器（框架的请求管道和中间件）运行共享的行为，然后分派给看起来与页面控制器一模一样的页面级处理器。

## 实现要点

- **让控制器保持单薄。** 一个页面控制器解码输入，调用一两个服务方法，然后选择一个视图。如果它包含了业务规则，就把它们移入模型。
- **对于共享的行为，偏爱组合。** 用于身份验证和错误处理的中间件、装饰器或辅助函数，比一个很深的 `BasePage` 层次结构组合得更好。
- **遵循 HTTP 语义。** 读取使用 `GET`，修改使用 `POST`，在一次成功的 `POST` 之后进行重定向，并返回恰当的状态码（缺失用 `404`，禁止用 `403`，表单之后的重定向用 `303`）。
- **对视图渲染的一切进行转义。** 即使是一个小小的手工模板，就像上面那个，也必须对用户数据进行转义，以防止跨站脚本攻击。真正的模板引擎默认会这样做。
- **保护改变状态的动作。** 进行 `POST` 的表单需要防范跨站请求伪造，通常是由共享的中间件检查的一个令牌。
- **决定什么是一个“页面”。** Fowler 允许每个页面或每个动作一个控制器。把一个页面的显示和它的表单动作组合在一个控制器中，就像上面那样，可以让相关的代码待在一起。
- **在两个层次上进行测试。** 用伪造的服务对控制器进行单元测试，并检查 `Response`。在集成测试中，通过路由器执行几个完整的请求。

## 已知应用

- ASP.NET Core Razor Pages 把每一个页面与一个页面模型类配对，这个类的 `OnGet` 和 `OnPost` 处理器实现了页面的控制逻辑。
- ASP.NET Web Forms 为每一个 `.aspx` 页面使用一个代码隐藏类。
- 与 JSP 视图配对的 Java servlet，每个页面或动作一个 servlet，是 Fowler 的目录条目中所描述的经典 Java 形式。
- Next.js 的 Pages Router 把 `pages/` 下的每一个文件映射到一个路由，并用 `getServerSideProps` 为那个页面加载数据。
- Remix 和 React Router 的路由模块为每一个路由导出一个用于读取的 `loader` 和一个用于表单提交的 `action`。
- SvelteKit 的 `+page.server.ts` 文件为每一个页面导出一个 `load` 函数和表单 `actions`。

## 相关模式

- [前端控制器](../前端控制器/)：一个处理所有请求并分派给命令的处理器；主要的替代方案，并且常常与页面级处理器结合使用。
- [应用控制器](../应用控制器/)：集中处理屏幕流程和导航决策，否则页面控制器会把它们分散开来。
- [模型-视图-控制器](../模型-视图-控制器/)：更宽泛的模式；页面控制器是它在服务器端 Web 中的形式，每个页面一个控制器。
- [模板视图](../模板视图/)：页面控制器常用的视图，一个带有数据标记的 HTML 模板。
- [转换视图](../转换视图/)：另一种视图风格，它把领域数据逐个元素地转换为 HTML。
- [两步视图](../两步视图/)：先渲染一个逻辑页面，再应用一个全站范围的布局，这让页面控制器的视图保持一致。
- [服务层](../服务层/)：页面控制器所调用的模型接口，把业务逻辑挡在 Web 层之外。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。最初的目录条目，带有服务器页面和脚本处理器两种变体。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Page Controller”，Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/pageController.html>
- Deepak Alur、John Crupi 和 Dan Malks，*Core J2EE Patterns: Best Practices and Design Strategies*，第 2 版，Prentice Hall，2003 年。讲解了前端控制器以及页面控制器通常会与之比较的相关 Web 层模式。
- Microsoft，“Razor Pages architecture and concepts in ASP.NET Core”。<https://learn.microsoft.com/en-us/aspnet/core/razor-pages/>
- Next.js 文档，“Pages Router”。<https://nextjs.org/docs/pages>
- SvelteKit 文档，“Routing”。<https://svelte.dev/docs/kit/routing>
- Remix 文档，“loader”。<https://remix.run/docs/en/main/route/loader>
- Wikipedia，“Model-view-controller”。<https://en.wikipedia.org/wiki/Model%E2%80%93view%E2%80%93controller>
- Wikipedia，“Post/Redirect/Get”。<https://en.wikipedia.org/wiki/Post/Redirect/Get>
