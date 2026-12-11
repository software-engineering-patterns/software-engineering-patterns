---
title: 前端控制器
slug: 前端控制器
category: enterprise-application
kind: pattern
summary: 让每一个 Web 请求都经过单个处理器对象，它一次性地完成共享的工作，然后分派给处理该特定请求的命令。
aliases:
  - 分派器
  - 前端分派器
  - Dispatcher
  - Front Dispatcher
tags:
  - web
  - presentation
  - routing
  - poeaa
  - core-j2ee
related:
  - 页面控制器
  - 应用控制器
  - 命令模式
  - 拦截器模式
  - 模型-视图-控制器
  - 责任链模式
  - api-网关
  - 模板视图
---
# 前端控制器

## 概要

前端控制器是一个接收一个 Web 应用程序的每一个 HTTP 请求的对象。它完成每一个请求都需要的工作（解码、身份验证、日志记录、区域设置、错误处理），决定适用哪一个处理器，并把请求交给那个处理器。以前被复制到几十个页面脚本中的行为住在一个地方，而增加一个新页面意味着注册一个新的处理器，而不是重复样板代码。

## 别名

分派器（Dispatcher）、前端分派器（Front Dispatcher）。在大多数现代框架中，你会在某个产品名称之下遇到它：分派器 servlet、路由器、请求管道或内核。

## 意图

为请求处理提供一个单一的、集中的入口点，使横切性的请求处理只需编写一次，而由哪段代码处理一个请求的选择在一个可配置的地方作出。

## 问题

设想一个一次增加一个页面地成长起来的订单管理 Web 应用程序。每一个 URL 都映射到它自己的脚本：`/orders/list`、`/orders/view`、`/orders/cancel`、`/invoices/download`。每一个脚本都以同样的二十行代码开头：解析会话 cookie，加载用户，检查他们是否属于正确的租户，设置区域，开启一个数据库事务，写一行访问日志，并把一切包裹在一个渲染错误页面的 try/catch 中。

然后安全团队提出了一条新规则：每一个改变状态的请求都必须携带一个有效的[跨站请求伪造](https://en.wikipedia.org/wiki/Cross-site_request_forgery)令牌。你搜索 `POST`，找到了 43 个脚本。你修补了其中的 41 个。你遗漏的那两个后来被一位渗透测试人员发现了。下个季度，有人增加了追踪头，同样的搜寻又开始了。

重复只是问题的一半。因为每一个脚本都是它自己的入口点，所以没有一个单一的地方可以看到存在哪些 URL，没有一个单一的地方来决定在一个未知路径上发生什么，并且没有办法在不启动每一个页面的情况下测试共享的行为。Web 服务器的文件布局已经悄无声息地变成了你的路由表。

## 背景与制约因素

- **共享的行为是真实存在的，并且在不断增长。** 身份验证、授权、审计、本地化、压缩和错误处理几乎适用于每一个请求。
- **重复会产生偏离。** 被复制的样板代码起初是一模一样的，然后随着人们在某些副本中修复了缺陷而在另一些副本中没有修复，而逐渐分道扬镳。
- **路由值得被显式化。** 你想要一个地方来回答“什么处理这个 URL？”，并且它可以在不移动文件的情况下发生变化。
- **处理器应当保持小巧。** 取消一个订单的代码应当只关乎取消订单，而不是关乎 cookie。
- **灵活性与间接性的对立。** 一个中央分派器在 URL 与代码之间增加了一层。这一层中过多的巧妙之处会让应用程序难以跟踪。
- **在入口点，性能很重要。** 前端控制器中的任何东西都会在每一个请求上运行，所以它必须是廉价的。

## 解决方案

把所有的请求都路由到一个处理器对象，即前端控制器，通常是通过配置 Web 服务器或框架把每一个路径都发送给它。前端控制器有两项工作。第一，它运行共享的处理，理想情况下是作为一条由小的、可组合的步骤组成的链。第二，它把请求解析为一个命令对象，并执行它。

参与者有：

- **前端控制器（处理器）**：接收每一个请求，运行共享的管道，并进行分派。
- **过滤器或拦截器**：包裹请求处理的小步骤（身份验证、日志记录、事务）。它们常常被构建为一个[责任链模式](../责任链模式/)，或者使用[拦截器模式](../拦截器模式/)来构建。
- **分派器或路由器**：把一个请求（方法、路径，有时还有头）映射到一个命令。这种映射可以是一张静态表、一个命名约定或者配置。
- **命令**：每个动作一个对象，即[命令模式](../命令模式/)意义上的命令。每一个命令接收一个请求上下文，并产生一个结果。
- **视图**：渲染结果，通常通过[模板视图](../模板视图/)或[转换视图](../转换视图/)。

Fowler 在 *Patterns of Enterprise Application Architecture*（PoEAA）中的版本把控制器拆分为一个 Web 处理器和一个命令层次结构，并且他指出，处理器可以静态地（一张查找表）或动态地（从 URL 推导出一个类名）选择命令。Alur、Crupi 和 Malks 的 Core J2EE Patterns 目录为 servlet 描述了同样的思想，并与用于前置和后置处理的拦截过滤器（Intercepting Filter）放在一起。

## 结构

```mermaid
flowchart LR
    Client -->|HTTP request| FC[Front controller]
    FC --> F1[Auth filter]
    F1 --> F2[Logging filter]
    F2 --> R[Router]
    R -->|GET /orders/:id| C1[ShowOrder command]
    R -->|POST /orders/:id/cancel| C2[CancelOrder command]
    R -->|no match| C3[NotFound command]
    C1 --> V[View]
    C2 --> V
    C3 --> V
    V -->|HTTP response| Client
```

每一个请求都通过前端控制器进入。它穿过过滤器链，在那里每一个过滤器都可以丰富上下文，以一个响应（例如一个 401）短路，或者让请求继续前进。然后路由器恰好挑选出一个命令。命令与领域或[服务层](../服务层/)交谈，返回一个结果，而视图把这个结果转换为一个响应。命令中没有任何东西知道请求是如何被验证身份或记录日志的。

## 示例

这个示例使用 Node 内置的 `http` 模块，使这个模式在没有框架的情况下也清晰可见。命令是普通的函数，过滤器在它们周围组合，而路由器是一张小表。

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

interface User { id: string; tenantId: string; roles: string[] }

interface RequestContext {
  method: string;
  path: string;
  params: Record<string, string>;
  query: URLSearchParams;
  headers: IncomingMessage["headers"];
  body: unknown;
  user?: User;
  isPublic: boolean;
  requestId: string;
}

type Result =
  | { kind: "json"; status: number; data: unknown }
  | { kind: "redirect"; location: string }
  | { kind: "error"; status: number; message: string };

type Command = (ctx: RequestContext) => Promise<Result>;
type Filter = (ctx: RequestContext, next: Command) => Promise<Result>;

interface Route { method: string; pattern: RegExp; keys: string[]; command: Command; public?: boolean }

class Router {
  private readonly routes: Route[] = [];

  add(method: string, path: string, command: Command, options: { public?: boolean } = {}): this {
    const keys: string[] = [];
    const source = path.replace(/:(\w+)/g, (_, key: string) => {
      keys.push(key);
      return "([^/]+)";
    });
    this.routes.push({ method, pattern: new RegExp(`^${source}$`), keys, command, public: options.public });
    return this;
  }

  resolve(method: string, path: string): { route: Route; params: Record<string, string> } | undefined {
    for (const route of this.routes) {
      if (route.method !== method) continue;
      const match = route.pattern.exec(path);
      if (!match) continue;
      const params = Object.fromEntries(route.keys.map((k, i) => [k, decodeURIComponent(match[i + 1])]));
      return { route, params };
    }
    return undefined;
  }
}

class FrontController {
  constructor(private readonly router: Router, private readonly filters: Filter[]) {}

  async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? "/", "http://localhost");
    const ctx: RequestContext = {
      method: req.method ?? "GET",
      path: url.pathname,
      params: {},
      query: url.searchParams,
      headers: req.headers,
      body: await readJson(req),
      isPublic: false,
      requestId: crypto.randomUUID(),
    };

    const resolved = this.router.resolve(ctx.method, ctx.path);
    ctx.isPublic = resolved?.route.public ?? false;
    const command: Command = resolved
      ? async (c) => resolved.route.command({ ...c, params: resolved.params })
      : async () => ({ kind: "error", status: 404, message: "Not found" });

    // Compose filters so the first one in the list runs outermost.
    const pipeline = this.filters.reduceRight<Command>((next, filter) => (c) => filter(c, next), command);
    write(res, await pipeline(ctx));
  }
}

const errorFilter: Filter = async (ctx, next) => {
  try {
    return await next(ctx);
  } catch (error) {
    console.error(`[${ctx.requestId}] unhandled error`, error);
    return { kind: "error", status: 500, message: "Something went wrong" };
  }
};

const loggingFilter: Filter = async (ctx, next) => {
  const started = performance.now();
  const result = await next(ctx);
  const status = result.kind === "redirect" ? 303 : result.status;
  console.info(`${ctx.method} ${ctx.path} ${status} ${Math.round(performance.now() - started)}ms`);
  return result;
};

const authFilter = (sessions: Map<string, User>): Filter => async (ctx, next) => {
  if (ctx.isPublic) return next(ctx);
  const token = ctx.headers.authorization?.replace(/^Bearer /, "");
  const user = token ? sessions.get(token) : undefined;
  if (!user) return { kind: "error", status: 401, message: "Sign in required" };
  return next({ ...ctx, user });
};

// Commands: each one is about its action and nothing else.
const showOrder: Command = async (ctx) => {
  const order = await orders.find(ctx.user!.tenantId, ctx.params.orderId);
  return order
    ? { kind: "json", status: 200, data: order }
    : { kind: "error", status: 404, message: "Order not found" };
};

const cancelOrder: Command = async (ctx) => {
  await orders.cancel(ctx.user!.tenantId, ctx.params.orderId, ctx.user!.id);
  return { kind: "redirect", location: `/orders/${ctx.params.orderId}` };
};

function write(res: ServerResponse, result: Result): void {
  if (result.kind === "redirect") {
    res.writeHead(303, { location: result.location }).end();
    return;
  }
  const payload = result.kind === "json" ? result.data : { error: result.message };
  res.writeHead(result.status, { "content-type": "application/json" }).end(JSON.stringify(payload));
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  if (chunks.length === 0) return undefined;
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return undefined;
  }
}

declare const orders: {
  find(tenantId: string, orderId: string): Promise<unknown | undefined>;
  cancel(tenantId: string, orderId: string, actorId: string): Promise<void>;
};
declare const sessions: Map<string, User>;
```

把它们连接起来的地方，正是回报显现之处。路由表是一个可读的列表，而共享的行为是一个有序的过滤器列表。

```typescript
const router = new Router()
  .add("GET", "/health", async () => ({ kind: "json", status: 200, data: { ok: true } }), { public: true })
  .add("GET", "/orders/:orderId", showOrder)
  .add("POST", "/orders/:orderId/cancel", cancelOrder);

const controller = new FrontController(router, [errorFilter, loggingFilter, authFilter(sessions)]);

createServer((req, res) => {
  void controller.handle(req, res);
}).listen(8080);
```

当安全团队要求对每一个 POST 进行请求伪造检查时，你只需在那个列表中增加一个过滤器。当你需要一个跳过身份验证的端点（例如一个健康检查）时，你通过路由的 `public` 标志明显地作出这个决定，而不是通过忘记粘贴一段代码。

## 何时使用

- 许多请求共享诸如身份验证、审计、事务或本地化之类的处理步骤，而你希望它们只编写一次。
- 你想要一张单一的、可检查的路由表，而不是一个映射文件系统的 URL 空间。
- 你需要在整个应用程序中一致地处理未知路径、错误和内容协商。
- 不同的团队会增加页面，而你希望给他们一个小而统一的契约（一个命令）来实现。
- 你计划在运行时增加行为，例如功能开关或特定于租户的过滤器，而无需触及每一个处理器。

## 何时不使用

- 一个只有少数几个页面、没有共享逻辑的小网站，在那里每个页面一个[页面控制器](../页面控制器/)更简单，也同样清晰。
- 当你已经在使用的框架提供了一个前端控制器时（几乎每一个现代 Web 框架都提供了）。使用它的路由器和中间件，而不是在它之上构建另一个分派器。
- 作为存放多步骤导航或屏幕流程逻辑的地方。那属于一个[应用控制器](../应用控制器/)，前端控制器委托给它。
- 作为业务规则的归宿。如果过滤器开始检查信用额度或库存水平，逻辑就已经逃离了它的层。
- 当你需要在网络边缘处理跨服务的关注点时（速率限制、TLS 终止、跨服务的请求扇出）。那是一个 [API 网关](../api-网关/)，它在服务之间而不是在一个应用程序内部扮演着相似的角色。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 横切性的请求逻辑住在一个地方 | 每一个请求都要为共享的管道付出代价，所以它必须保持精简 |
| 一张单一的路由表记录了 URL 空间 | 在一个 URL 与运行的代码之间又多了一层间接 |
| 命令小巧、统一，并且易于进行单元测试 | 按命名约定进行的动态分派会让“这里运行的是什么？”难以回答 |
| 过滤器可以通过配置被增加、移除或重新排序 | 过滤器的顺序很重要，而顺序错误造成的缺陷很隐蔽 |
| 一致的错误、未找到页面和日志记录 | 前端控制器中的一个缺陷会一下子破坏每一个页面 |

核心矛盾在于集中化与透明性之间。把一切都拉进一个入口点消除了重复，并使策略可以被强制执行，但它也把从 URL 到代码的路径隐藏在一个路由器和一条过滤器链之后。让路由表保持显式并靠近代码，让过滤器少而命名良好，并且除非你有充分的理由，否则优先选择静态的路由注册，而不是巧妙的反射。

## 实现要点

- **让控制器保持单薄。** 它应当构造上下文、运行过滤器、进行分派和渲染。领域决策属于命令以及它们所调用的服务。
- **让过滤器的顺序显式化。** 错误处理通常位于最外层，然后是日志记录和追踪，然后是身份验证，然后是授权，然后是事务。把这个顺序写在一个列表中。
- **干净地短路。** 一个拒绝请求的过滤器返回一个结果，而不是抛出异常，使外层的过滤器仍然可以记录日志和装饰响应。
- **偏爱静态路由。** 查找表快速、可搜索并且安全。从 URL 片段构建类名会招致路径操纵缺陷和意外。
- **在两个层次上进行测试。** 用一个手工构建的上下文对每一个命令进行单元测试。然后通过前端控制器运行几个端到端测试，以验证路由和过滤器的顺序。
- **当心每个请求的内存分配。** 在启动时一次性地组合过滤器管道，而不是在每一个请求上组合，是热点路径上一个轻而易举的收益。

## 已知应用

- Spring MVC 的 `DispatcherServlet` 是一个教科书式的前端控制器：一个 servlet 接收请求，并委托给处理器映射、处理器适配器和视图解析器。
- ASP.NET Core 让每一个请求都经过一条中间件管道和端点路由，然后才调用一个控制器动作或最小 API 处理器。
- Node.js 中的 Express、Koa 和 Fastify 让所有请求都经过一个带有有序中间件栈的应用程序对象。
- Ruby on Rails 让请求经过 Rack 中间件进入它的路由器，再由路由器分派给控制器动作。
- 诸如 Symfony 和 Laravel 之类的 PHP 框架让请求汇集到单个 `index.php` 入口点和一个 HTTP 内核；PSR-15 对中间件契约进行了标准化。

## 相关模式

- [页面控制器](../页面控制器/)：替代方案，每个页面或动作一个控制器；更简单，但共享的逻辑必须被继承或重复。
- [应用控制器](../应用控制器/)：决定屏幕流程以及下一个是哪个视图；前端控制器常常委托给它。
- [命令模式](../命令模式/)：前端控制器所分派给的处理器的常见形态。
- [拦截器模式](../拦截器模式/)：把前置和后置处理插入管道的机制。
- [责任链模式](../责任链模式/)：大多数过滤器链和中间件链背后的结构。
- [模型-视图-控制器](../模型-视图-控制器/)：前端控制器是 Web MVC 框架中输入一侧的“控制器”。
- [模板视图](../模板视图/)：渲染被分派的命令所返回内容的一种常见方式。
- [API 网关](../api-网关/)：位于许多服务之前的单一入口点，在网络层面上运作，而不是在一个应用程序内部。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，第 14 章，“Web Presentation Patterns”。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Front Controller”，PoEAA 目录。<https://martinfowler.com/eaaCatalog/frontController.html>
- Deepak Alur、John Crupi 和 Dan Malks，*Core J2EE Patterns: Best Practices and Design Strategies*，第 2 版，Prentice Hall，2003 年。
- Oracle，“Core J2EE Patterns: Front Controller”。<https://www.oracle.com/java/technologies/front-controller.html>
- Oracle，“Core J2EE Patterns: Intercepting Filter”。<https://www.oracle.com/java/technologies/intercepting-filter.html>
- Spring Framework 参考文档，“DispatcherServlet”。<https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-servlet.html>
- Microsoft，“ASP.NET Core Middleware”。<https://learn.microsoft.com/en-us/aspnet/core/fundamentals/middleware/>
- PHP-FIG，“PSR-15: HTTP Server Request Handlers”。<https://www.php-fig.org/psr/psr-15/>
- Wikipedia，“Front controller”。<https://en.wikipedia.org/wiki/Front_controller>
