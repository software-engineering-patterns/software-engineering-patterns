---
title: 面向资源的设计
slug: 面向资源的设计
category: api-design
kind: pattern
summary: 把一个 API 建模为一个由命名资源构成的层次结构，通过一小组统一的标准方法来操作它们，而不是建模为一个不断增长的定制过程列表。
aliases:
  - 面向资源的架构
  - ROA
  - 基于资源的 API 设计
  - Resource-Oriented Architecture
  - Resource-based API design
tags:
  - rest
  - http
  - api
  - naming
related:
  - hateoas
  - 分页
  - 长时间运行操作
  - api-版本控制
  - 条件请求
  - 部分响应
  - 远程过程调用
  - api-优先设计
---
# 面向资源的设计

## 概要

面向资源的设计把一个 API 建模为一组排列在一个层次结构中的名词（资源），每一个都有一个稳定的名称，并通过一小组统一的标准方法来操作它们：get、list、create、update 和 delete。不适合这些方法的行为成为一个资源上经过仔细命名的自定义方法。其结果是一个客户端只需学习一次、然后就能进行预测的 API，因为每一个资源的行为方式都相同。

## 别名

面向资源的架构（Resource-Oriented Architecture，ROA），这是 Leonard Richardson 和 Sam Ruby 在 *RESTful Web Services* 中给它起的名字。许多团队只是简单地称之为“基于资源的”或“RESTful”设计，尽管面向资源并不要求满足 REST 的每一项约束。

## 意图

给每一个重要的领域概念一个稳定的、可寻址的名称，并让对它的操作保持统一，使 API 的表面积随着概念的数量而不是用例的数量增长。

## 问题

设想一个一次增加一个端点地成长起来的订单管理 API。第一个版本有 `POST /createOrder` 和 `POST /getOrderById`。移动团队需要 `POST /getOrdersForCustomer`，然后是 `POST /getRecentOrdersForCustomerWithItems`。履约部门要求 `POST /markOrderShipped` 和 `POST /updateOrderAddress`。客服需要 `POST /cancelOrderAndRefund`，而没有人能安全地调用它两次。两年之后，这个 API 有了 140 个操作，每一个都有它自己的请求形状、它自己的错误约定，以及它自己关于一个订单标识符看起来是什么样子的想法。

每一个新的客户端都必须阅读整个列表。缓存帮不上忙，因为每一次调用都是一个 `POST`。网关无法应用诸如“读取会被重试，写入则不会”之类的策略，因为 HTTP 方法什么也没有说明。授权规则是按端点编写的，所以 `getRecentOrdersForCustomerWithItems` 悄悄地跳过了一项 `getOrderById` 拥有的租户检查。如果不在代码中搜索，没有人能回答“对一个订单能做的所有事情是什么？”。

这是被推向其自然终点的[远程过程调用](https://en.wikipedia.org/wiki/Remote_procedure_call)风格。每一个操作单独来看都有道理；加在一起却是一个没有形状的 API。

## 背景与制约因素

- **客户端的数量多于服务器。** API 中的每一处不规则，都由每一个客户端团队、用每一种语言、永远地为之买单。
- **用例不断地到来。** 如果每一个新的用例都意味着一个新的操作，表面积就会无限制地增长。
- **领域有一个自然的结构。** 商店有订单，订单有商品行。用户已经在用这些名词进行思考了。
- **基础设施理解 HTTP 语义。** 缓存、代理、网关和重试库对待 `GET`、`PUT` 和 `DELETE` 的方式与 `POST` 不同，但前提是你按照预期的方式使用它们。
- **有些操作不是数据更新。** “取消这个订单”或“发送这张发票”承载着一种业务含义，而一次普通的字段更新会把它隐藏起来。
- **名称比实现存活得更久。** 泄漏了数据库键或服务边界的标识符，会在那些东西变化时失效。

## 解决方案

首先设计名词，然后让一套固定的动词词汇来操作它们。

1. **识别资源。** 一个资源是任何重要到足以拥有它自己名称的东西：一个商店、一个订单、一个商品行、一次发货。把它们分组为集合，并把它们排列在一个反映所有权的层次结构中，例如 `stores/{store}/orders/{order}`。
2. **给每一个资源一个稳定的名称。** Google 的 API 改进提案（API Improvement Proposals）称之为资源名称：一个由交替出现的集合标识符和资源 ID 组成的相对[统一资源标识符](https://en.wikipedia.org/wiki/Uniform_Resource_Identifier)路径。这个名称就是资源在每一个请求、响应、日志行和权限检查中的身份。
3. **应用标准方法。** Get、List、Create、Update 和 Delete 映射到 HTTP 的 `GET`、对一个集合的 `GET`、`POST`、`PATCH` 和 `DELETE`。它们在每一个资源上都有统一的请求和响应形状，而这正是关键所在：一旦一个客户端能够列出订单，它就能够列出发货。
4. **审慎地使用自定义方法。** 当一个操作具有超出一次字段更新的含义时（取消、归档、移动），把它作为资源上的一个自定义方法暴露出来，按照惯例写作 `POST /v1/stores/berlin/orders/o-123:cancel`。自定义方法是逃生舱口，而不是默认做法。
5. **保持表示的一致性。** 同一个资源从 Get、List、Create 和 Update 返回同样的形状，包括诸如 `createTime` 和 `etag` 之类的仅输出字段。

参与者有：

- **资源**：一个带有名称、模式和生命周期的领域概念。
- **集合**：一个由同一类型的资源组成的命名集合，是 List 和 Create 的目标。
- **资源名称**：稳定的、层次化的标识符。
- **标准方法**：每一个资源在合理的地方都支持的统一操作。
- **自定义方法**：用于标准方法无法表达的行为的、有名字的、限定在资源范围内的操作。

这与 Roy Fielding 所描述的 [REST](https://en.wikipedia.org/wiki/REST) 架构风格很接近，但它更窄。面向资源的设计关乎建模和命名。超媒体驱动的导航，也就是 REST 在此之上增加的那项约束，是一个单独的决定，在[HATEOAS](../hateoas/)中进行讨论。

## 结构

```mermaid
flowchart TD
    Client["API client"] -->|"GET, POST, PATCH, DELETE"| API["Resource API"]
    API --> Stores["stores (collection)"]
    Stores --> Store["stores/berlin"]
    Store --> Orders["stores/berlin/orders (collection)"]
    Orders --> Order["stores/berlin/orders/o-123"]
    Order --> Items[".../orders/o-123/lineItems (collection)"]
    Order -.->|"POST ...:cancel"| Cancel["custom method: cancel"]
```

客户端从不调用“一个操作”；它通过名称寻址一个资源，并应用一个方法。集合位于层次结构的每一个层级上，所以 List 和 Create 的目标总是一个集合，而 Get、Update 和 Delete 的目标总是单个资源。虚线的边是一个自定义方法：仍然通过资源名称寻址，仍然是一个 `POST`，但带有一个承载业务含义的动词。因为形状是有规律的，一个网关仅凭路径和方法就能推导出授权范围、速率限制和审计条目。

## 示例

领域是一个多店铺的零售商。订单属于商店，而 API 暴露五个标准方法，外加一个 `cancel` 自定义方法。处理器使用 Web 标准的 `Request` 和 `Response` 类型，所以它可以在任何现代 JavaScript 运行时上运行。

```typescript
type OrderState = "DRAFT" | "SUBMITTED" | "SHIPPED" | "CANCELED";

interface LineItem {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

interface Order {
  name: string; // "stores/{store}/orders/{order}", output only
  customer: string; // "customers/{customer}"
  lineItems: LineItem[];
  state: OrderState; // changed only through methods, never patched directly
  createTime: string; // output only
  updateTime: string; // output only
  etag: string; // output only
}

interface OrderStore {
  get(name: string): Promise<Order | undefined>;
  list(parent: string, pageSize: number, pageToken?: string): Promise<{ orders: Order[]; nextPageToken: string }>;
  insert(order: Order): Promise<Order>;
  replace(order: Order, expectedEtag: string): Promise<Order>;
  remove(name: string): Promise<boolean>;
}

const ORDER_NAME = /^stores\/([a-z0-9-]{1,63})\/orders\/([a-z0-9-]{1,63})$/;
const STORE_NAME = /^stores\/([a-z0-9-]{1,63})$/;
const MUTABLE_FIELDS = new Set(["customer", "lineItems"]);

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function notFound(name: string): Response {
  return json(404, { error: { code: 404, status: "NOT_FOUND", message: `${name} not found` } });
}

export function createOrdersApi(store: OrderStore, newId: () => string, now: () => Date = () => new Date()) {
  return async function handle(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/v1\//, "");
    const [resourcePath, customMethod] = path.split(":");

    // Custom method: POST /v1/stores/{store}/orders/{order}:cancel
    if (customMethod === "cancel" && request.method === "POST" && ORDER_NAME.test(resourcePath)) {
      const order = await store.get(resourcePath);
      if (!order) return notFound(resourcePath);
      if (order.state === "SHIPPED") {
        return json(409, { error: { code: 409, status: "FAILED_PRECONDITION", message: "Shipped orders cannot be canceled" } });
      }
      if (order.state === "CANCELED") return json(200, order); // safe to call twice
      const canceled = { ...order, state: "CANCELED" as const, updateTime: now().toISOString() };
      return json(200, await store.replace(canceled, order.etag));
    }
    if (customMethod !== undefined) return json(404, { error: { code: 404, status: "NOT_FOUND", message: "Unknown method" } });

    // Collection: stores/{store}/orders
    if (resourcePath.endsWith("/orders") && STORE_NAME.test(resourcePath.slice(0, -"/orders".length))) {
      const parent = resourcePath.slice(0, -"/orders".length);
      if (request.method === "GET") {
        const pageSize = Math.min(Number(url.searchParams.get("pageSize") ?? 50) || 50, 200);
        const pageToken = url.searchParams.get("pageToken") ?? undefined;
        return json(200, await store.list(parent, pageSize, pageToken));
      }
      if (request.method === "POST") {
        const input = (await request.json()) as Pick<Order, "customer" | "lineItems">;
        const timestamp = now().toISOString();
        const created = await store.insert({
          name: `${parent}/orders/${newId()}`,
          customer: input.customer,
          lineItems: input.lineItems,
          state: "DRAFT",
          createTime: timestamp,
          updateTime: timestamp,
          etag: "",
        });
        return json(201, created);
      }
      return json(405, { error: { code: 405, status: "METHOD_NOT_ALLOWED", message: request.method } });
    }

    // Single resource: stores/{store}/orders/{order}
    if (!ORDER_NAME.test(resourcePath)) return notFound(resourcePath);
    const existing = await store.get(resourcePath);

    switch (request.method) {
      case "GET":
        return existing ? json(200, existing) : notFound(resourcePath);
      case "PATCH": {
        if (!existing) return notFound(resourcePath);
        const patch = (await request.json()) as Partial<Order>;
        const mask = (url.searchParams.get("updateMask") ?? "").split(",").filter(Boolean);
        const rejected = mask.filter((field) => !MUTABLE_FIELDS.has(field));
        if (mask.length === 0 || rejected.length > 0) {
          return json(400, { error: { code: 400, status: "INVALID_ARGUMENT", message: `Cannot update: ${rejected.join(", ") || "empty mask"}` } });
        }
        const updated: Order = { ...existing, updateTime: now().toISOString() };
        if (mask.includes("customer") && patch.customer) updated.customer = patch.customer;
        if (mask.includes("lineItems") && patch.lineItems) updated.lineItems = patch.lineItems;
        return json(200, await store.replace(updated, request.headers.get("if-match") ?? existing.etag));
      }
      case "DELETE":
        return (await store.remove(resourcePath)) ? new Response(null, { status: 204 }) : notFound(resourcePath);
      default:
        return json(405, { error: { code: 405, status: "METHOD_NOT_ALLOWED", message: request.method } });
    }
  };
}
```

客户端看到的是一个有规律的表面，并且可以为每一种资源类型编写一个通用的辅助函数：

```typescript
const api = "https://retail.example.com/v1";

async function getResource<T>(name: string): Promise<T> {
  const response = await fetch(`${api}/${name}`);
  if (!response.ok) throw new Error(`GET ${name} failed with ${response.status}`);
  return (await response.json()) as T;
}

const order = await getResource<Order>("stores/berlin/orders/o-123");

await fetch(`${api}/${order.name}?updateMask=lineItems`, {
  method: "PATCH",
  headers: { "content-type": "application/json", "if-match": order.etag },
  body: JSON.stringify({ lineItems: [...order.lineItems, { sku: "MUG-01", quantity: 2, unitPriceCents: 1200 }] }),
});

await fetch(`${api}/${order.name}:cancel`, { method: "POST" });
```

有三个选择值得注意。`state` 字段不在更新掩码允许的列表中，所以取消的唯一途径就是 `cancel` 方法，它强制执行关于已发货订单的业务规则。`name` 字段在每一个地方都是标识符，所以客户端永远不会用单独的 ID 字段拼装 URL。而 list 方法已经接受 `pageSize` 和 `pageToken`，因为每一个集合最终都会增长；参见[分页](../分页/)。

## 何时使用

- 你正在设计一个公开的或跨团队的 API，许多客户端会在数年里使用它。
- 领域有清晰的、具有生命周期的名词：账户、订单、文档、设备、作业。
- 你希望通用的工具（客户端生成器、网关、策略引擎、审计日志）仅凭路径和方法就能在整个 API 上工作。
- 你希望 HTTP 缓存、条件请求以及对幂等方法的安全重试无需特殊处理就能工作。
- 好几个团队贡献端点，而你需要一套共享的设计词汇来让它们保持一致。

## 何时不使用

- 交互从根本上说是一次没有持久状态的计算，例如“翻译这段文本”或“给这张图片打分”。一个 RPC 风格的单一方法比发明一个虚假的资源更诚实。
- 你需要一个流式的、双向的协议，例如一个游戏服务器或协作编辑器；面向消息的设计更合适。
- API 是由一个团队拥有、一起部署的两个服务之间的一条私有的、频繁交互的链接。一个带有生成桩代码的 RPC 框架可能更简单，而[远程过程调用](../远程过程调用/)描述了那种风格。
- 客户端需要在一次往返中获取深层嵌套的数据图，而你控制着两端；一种查询语言可能比许多次资源读取更能满足他们的需要。
- “资源”只会是数据库表的镜像。资源设计应当遵循领域，而不是模式，而如果你还无法为领域概念命名，就等一等。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 小而可预测的表面：学会一个资源，就懂得了所有资源 | 有些操作被硬塞进 CRUD（创建、读取、更新、删除）时会让人感觉很勉强 |
| HTTP 基础设施（缓存、代理、重试）按照设计工作 | 在没有额外功能的情况下，获取相关的数据可能需要许多次往返 |
| 稳定的名称让权限、日志记录和审计保持统一 | 选择层次结构是一扇单向门；之后移动一个资源会破坏名称 |
| 随领域概念而不是用例扩展 | 需要预先的建模工作和设计审查 |
| 通用的客户端库和工具成为可能 | 自定义方法可能会悄悄地回来，重新引入 RPC 式的蔓延 |

核心矛盾在于统一性与表达力之间。标准方法让 API 变得可预测，但一个领域充满了动词，而把“批准这笔贷款”强行塞进 `PATCH {status: APPROVED}` 会隐藏规则，并招致无效的状态转换。可靠的解决办法是把带有业务规则的状态转换放在自定义方法之后（或者把动作本身建模为一个资源，例如一个 `approvals` 集合），而对其他一切使用标准方法。如果大约每五个方法中就有超过一个是自定义的，就重新审视资源模型，而不是添加更多的动词。

## 实现要点

- **用复数的集合 ID 和 lowerCamelCase 的字段为资源命名。** 选择一种约定，并用一个 linter 强制执行它；Google 的 AIP linter 是自动做到这一点的一个例子。
- **让层次结构保持浅层。** 两到三层是典型的。深层嵌套会让名称变长，并让移动变得痛苦。一个有好几个可能所有者的资源，通常应当位于顶层，并带有一个引用字段。
- **除了文档中记载的模式之外，让名称对客户端保持不透明。** 客户端应当存储并传递 `name`，而不是从中解析出数据库键。
- **把仅输出字段分离开来。** 忽略或拒绝对 `createTime`、`etag` 和 `state` 的写入，并记录哪个是哪个。
- **对更新使用字段掩码或 JSON Merge Patch。** 一个替换整个资源的 `PUT` 会删除较旧的客户端所不知道的字段。
- **支持乐观并发。** 返回一个 `etag`，并在写入时遵守 `If-Match`；参见[条件请求](../条件请求/)。
- **把长时间运行的工作也作为一个资源返回。** 当 Create 或一个自定义方法需要好几分钟时，返回一个操作资源；参见[长时间运行操作](../长时间运行操作/)。
- **测试形状，而不仅仅是行为。** 断言每一个集合都支持带分页的 List、并且每一个资源从 Get 和 Update 返回同样表示的契约测试，能尽早地捕获偏离。

## 已知应用

- Google Cloud API 全面遵循面向资源的设计，这记录在 Google API 设计指南和 API 改进提案（AIP-121 和 AIP-122）中。
- Kubernetes API 被组织为命名空间中有名字的、有版本的资源，用统一的动词（get、list、watch、create、update、patch、delete）来操作。
- GitHub 的 REST API 把仓库、议题和拉取请求作为嵌套的资源暴露出来。
- Microsoft 的 Azure Resource Manager 通过位于订阅和资源组之下的层次化资源 ID 来寻址一切。

## 相关模式

- [HATEOAS](../hateoas/)：在资源之上添加超媒体链接，使客户端发现状态转换，而不是把它们硬编码。
- [分页](../分页/)：每一个针对不断增长的集合的 List 方法都需要它。
- [长时间运行操作](../长时间运行操作/)：把缓慢的工作建模为一个客户端进行轮询的操作资源。
- [API 版本控制](../api-版本控制/)：资源名称通常在路径前缀中携带主版本号。
- [条件请求](../条件请求/)：etag 和前置条件让对命名资源的更新在并发下是安全的。
- [部分响应](../部分响应/)：让客户端只请求一个资源的部分字段。
- [远程过程调用](../远程过程调用/)：这个模式对公开 API 有意避免的、以过程为中心的替代方案。
- [API 优先设计](../api-优先设计/)：资源建模通常发生在其中的那个过程。

## 参考文献与延伸阅读

- Roy Thomas Fielding，*Architectural Styles and the Design of Network-based Software Architectures*，博士论文，University of California, Irvine，2000 年。<https://ics.uci.edu/~fielding/pubs/dissertation/top.htm>
- Leonard Richardson 和 Sam Ruby，*RESTful Web Services*，O'Reilly Media，2007 年。命名了面向资源的架构的那本书。
- Google，“AIP-121: Resource-oriented design”，API Improvement Proposals。<https://google.aip.dev/121>
- Google，“AIP-122: Resource names”，API Improvement Proposals。<https://google.aip.dev/122>
- Google Cloud，“Resource-oriented design”，API 设计指南。<https://cloud.google.com/apis/design/resources>
- JJ Geewax，*API Design Patterns*，Manning，2021 年。<https://www.manning.com/books/api-design-patterns>
- Arnaud Lauret，*The Design of Web APIs*，Manning，2019 年。<https://www.manning.com/books/the-design-of-web-apis>
- Microsoft，“Web API design best practices”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
- Kubernetes 文档，“Kubernetes API Concepts”。<https://kubernetes.io/docs/reference/using-api/api-concepts/>
- Wikipedia，“Resource-oriented architecture”。<https://en.wikipedia.org/wiki/Resource-oriented_architecture>
