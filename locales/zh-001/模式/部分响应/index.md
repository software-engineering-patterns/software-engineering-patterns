---
title: 部分响应
slug: 部分响应
category: api-design
kind: pattern
summary: 让客户端说明它需要一个资源的哪些字段，并且只返回那些字段。
aliases:
  - 字段选择
  - 稀疏字段集
  - 字段掩码
  - 愿望清单
  - Field Selection
  - Sparse Fieldsets
  - Field Mask
  - Wish List
tags:
  - http
  - rest
  - performance
  - payload-size
related:
  - 多余获取
  - 分页
  - 服务于前端的后端
  - 内容过滤器
  - 条件请求
  - api-组合
  - 面向资源的设计
---
# 部分响应

## 概要

一个部分响应让客户端说出它想要的字段，例如 `?fields=id,status,total`，而服务器返回一个只包含那些字段的表示。它缩小了负载，避免了为没有人读取的数据进行昂贵的工作，并让一个通用的端点可以服务非常不同的客户端。代价是一份更复杂的契约、更多的缓存变体，以及服务器上的一个解析器和投影层。

## 别名

字段选择（Field Selection）、稀疏字段集（Sparse Fieldsets，JSON:API）、字段掩码或读取掩码（Field Mask 或 Read Mask，Google API）、`$select`（OData 和 Microsoft Graph），以及愿望清单（Wish List，Zimmermann 等人，*Patterns for API Design*）。一个相近的变体提供一小组命名的**视图**，例如 `BASIC` 和 `FULL`，而不是任意的字段列表。

## 意图

让每一个客户端恰好收到它所需要的那部分资源表示，使服务器做更少的工作，网络传输更少的字节，并且 API 不会为每一个屏幕长出一个单独的端点。

## 问题

一个订单管理 API 从 `GET /v1/orders/{id}` 返回一个完整的订单：头部字段、客户资料、收货地址和账单地址、带有产品详情的 40 个商品行、支付授权、从一家承运商实时拉取的物流追踪，以及一份审计历史。完整的文档大约有 60 KB，需要 180 毫秒来构建，其中大部分时间花在承运商查询上。

有三个客户端使用它。仓库拣货应用只需要商品行的 SKU 和数量。客户的移动应用显示一个带有状态和总额的订单列表。一个后台工具需要一切。移动端的列表每个屏幕要发出 20 次调用，并丢弃每一个响应中超过 95% 的内容。使用慢速网络的用户要等待他们永远看不到的数据，而承运商查询每小时要为不需要它的人运行数千次。

这是被设计进接口中的[多余获取](../多余获取/)。团队可以添加 `/v1/orders/{id}/summary` 和 `/v1/orders/{id}/picking`，但那样一来，每一个新的屏幕都需要一个新的端点，而这些端点会逐渐分道扬镳。

## 背景与制约因素

- **客户端各不相同。** 一个移动端列表、一次批量导出和一个管理控制台需要同一个资源的非常不同的切片。
- **字节和工作都有成本。** 负载的大小会损害慢速网络；计算未被使用的字段（连接、远程查询）会损害服务器。
- **端点的激增会损害可维护性。** 每个用例一个端点会让文档、测试和不一致之处成倍增加。
- **缓存喜欢少量的变体。** 每一个不同的字段列表都是一个不同的缓存键。
- **契约必须保持稳定。** 依赖于某个字段存在的客户端，需要一条可预测的规则来说明一个被省略的或未知的字段意味着什么。
- **授权是按字段应用的。** 有些字段（成本价、个人数据）可能只对某些调用者可见，无论他们请求的是什么。

## 解决方案

接受一个字段选择参数，并在序列化之前把表示投影到它上面。

1. **定义语法。** 一个以逗号分隔的字段路径列表，用点或括号表示嵌套，是常见的选择：`fields=id,status,total,customer.name`。Google API 通过一个系统参数或请求头接受一个 [FieldMask](https://protobuf.dev/reference/protobuf/google.protobuf/)；JSON:API 使用 `fields[orders]=status,total`；OData 使用 `$select`。
2. **定义默认值。** 当客户端没有发送任何选择时，返回完整的资源或一个有文档记载的默认视图。之后再修改这个默认值是一种破坏性的变化。
3. **验证选择。** 用一个 `400 Bad Request` 拒绝未知的路径，而不是悄无声息地忽略它们，使拼写错误在开发期间就暴露出来。有些 API 为了[向前兼容](https://en.wikipedia.org/wiki/Forward_compatibility)而忽略未知的字段；无论哪一种，都要把它记录在文档中。
4. **总是包含身份。** 即使没有被要求，也要返回资源标识符（通常还有它的类型和版本），使客户端可以进行关联并更新缓存。
5. **把选择下推。** 用选择来跳过昂贵的工作：不要对没有被请求的字段进行表连接、调用远程服务或解密。
6. **在选择之后应用授权。** 一个调用者不能看到的被请求字段要么被省略，要么被拒绝；它永远不会仅仅因为有人请求就被返回。

参与者有：**客户端**，它说明它的愿望清单；**选择解析器**，它把参数转换为一棵路径树；**资源组装器**，它只构建这棵树所要求的部分；以及**投影器**，它在序列化之前把结果修剪为这棵树。

**视图**变体用少量命名的投影（`view=BASIC`、`view=FULL`）取代了任意的路径。视图更容易编写文档、缓存和优化，而 Google 的 AIP-157 现在推荐把视图枚举作为主要的机制，把字段掩码作为细粒度的替代方案。当你能预测用例时选择视图，当你无法预测时选择字段列表。

## 结构

```mermaid
sequenceDiagram
    participant C as Client
    participant H as Handler
    participant SP as Selection parser
    participant A as Resource assembler
    participant X as Carrier service
    C->>H: GET /orders/42?fields=id,status,lines.sku
    H->>SP: parse("id,status,lines.sku")
    SP-->>H: selection tree (validated)
    H->>A: build(order 42, tree)
    Note over A,X: tracking not requested, so no carrier call
    A-->>H: partial order
    H->>H: project onto tree, add id
    H-->>C: 200 {"id":42,"status":"packed","lines":[{"sku":"A-1"}]}
```

处理器首先解析并验证选择，所以一个错误的路径会快速而廉价地失败。组装器在每一个昂贵的步骤之前都会查阅选择树。然后投影器会移除组装器作为副作用产生的任何东西，保证响应与选择完全一致。因为字段列表位于 URL 中，共享缓存会自动以它作为键。

## 示例

订单服务接受带有点号路径的 `fields`。选择会穿过数组应用，所以 `lines.sku` 意味着“每一行的 `sku`”。

```typescript
type Selection = Map<string, Selection>; // empty map = take the whole subtree

class InvalidSelectionError extends Error {}

const ORDER_SCHEMA = {
  id: true,
  status: true,
  placedAt: true,
  total: { amountCents: true, currency: true },
  customer: { id: true, name: true, email: true },
  lines: { sku: true, quantity: true, unitPriceCents: true, description: true },
  tracking: { carrier: true, trackingNumber: true, lastEvent: true },
} as const;

type Schema = { readonly [key: string]: true | Schema };

export function parseFields(raw: string | null, schema: Schema = ORDER_SCHEMA): Selection | undefined {
  if (raw === null || raw.trim() === "") return undefined; // no selection: default view
  const root: Selection = new Map();
  for (const path of raw.split(",").map((p) => p.trim()).filter(Boolean)) {
    let node = root;
    let shape: Schema | true = schema;
    for (const segment of path.split(".")) {
      if (shape === true || !(segment in shape)) {
        throw new InvalidSelectionError(`Unknown field "${path}"`);
      }
      shape = shape[segment];
      if (!node.has(segment)) node.set(segment, new Map());
      node = node.get(segment)!;
    }
  }
  return root;
}

export function project(value: unknown, selection: Selection | undefined): unknown {
  if (selection === undefined || selection.size === 0) return value;
  if (Array.isArray(value)) return value.map((item) => project(item, selection));
  if (value === null || typeof value !== "object") return value;
  const source = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [key, child] of selection) {
    if (key in source) out[key] = project(source[key], child);
  }
  return out;
}

const wants = (selection: Selection | undefined, field: string): boolean =>
  selection === undefined || selection.has(field);
```

处理器使用 `wants` 跳过代价高昂的部分，并使用 `project` 修剪结果。它总是会添加 `id`。

```typescript
interface OrderRow { id: string; status: string; placedAt: string; totalCents: number; currency: string; customerId: string }

interface OrderStore {
  findOrder(id: string): Promise<OrderRow | undefined>;
  findLines(orderId: string): Promise<unknown[]>;
  findCustomer(customerId: string): Promise<unknown>;
}
interface CarrierClient { trackingFor(orderId: string): Promise<unknown> }

export async function getOrder(request: Request, store: OrderStore, carrier: CarrierClient): Promise<Response> {
  const url = new URL(request.url);
  const orderId = url.pathname.split("/").pop()!;

  let selection: Selection | undefined;
  try {
    selection = parseFields(url.searchParams.get("fields"));
  } catch (error) {
    if (!(error instanceof InvalidSelectionError)) throw error;
    return Response.json(
      { type: "https://api.example.com/problems/invalid-fields", title: "Invalid field selection", status: 400, detail: error.message },
      { status: 400, headers: { "content-type": "application/problem+json" } },
    );
  }

  const order = await store.findOrder(orderId);
  if (!order) return new Response(null, { status: 404 });

  // Only pay for what was asked for.
  const [lines, customer, tracking] = await Promise.all([
    wants(selection, "lines") ? store.findLines(order.id) : undefined,
    wants(selection, "customer") ? store.findCustomer(order.customerId) : undefined,
    wants(selection, "tracking") ? carrier.trackingFor(order.id) : undefined,
  ]);

  const full = {
    id: order.id,
    status: order.status,
    placedAt: order.placedAt,
    total: { amountCents: order.totalCents, currency: order.currency },
    customer,
    lines,
    tracking,
  };
  const body = { id: order.id, ...(project(full, selection) as object) };
  return Response.json(body, { headers: { "cache-control": "private, max-age=30" } });
}
```

现在移动端的订单列表只请求它所显示的东西：

```typescript
const response = await fetch("https://api.example.com/v1/orders/ord_8812?fields=status,total,placedAt");
const summary = (await response.json()) as {
  id: string;
  status: string;
  placedAt: string;
  total: { amountCents: number; currency: string };
};
```

响应只有几百字节，而不是 60 KB，并且承运商服务从未被调用。后台工具不发送 `fields`，并像以前一样得到整个订单，所以现有的客户端不受影响。

## 何时使用

- 资源很大，或者包含计算代价高昂的部分，而许多客户端只使用其中的一小部分。
- 客户端多种多样（移动端、Web、合作伙伴集成），而你无法预先预测每一个切片。
- 带宽或设备的限制很重要，例如在移动网络上或在 IoT（物联网）部署中。
- 你很想为同一个资源添加几乎重复的端点，例如 `/summary` 和 `/details`。
- 一个公开的 API 服务于你无法控制其需求的第三方。

## 何时不使用

- 资源很小。对一个 1 KB 的文档进行投影什么也省不下，却增加了一个解析器、测试和缓存碎片化。
- 你控制着每一个客户端，并且可以设计专门的响应，例如通过一个[服务于前端的后端](../服务于前端的后端/)层。
- 缓存命中率比负载大小更重要。任意的字段列表会产生许多缓存键；命名的视图或者根本不进行选择能更好地缓存。
- 问题在于行太多，而不是字段太多。那需要[分页](../分页/)和过滤。
- 客户端需要在一次调用中获取来自好几个资源的数据。对一个资源进行字段选择帮不上忙；看看[API 组合](../api-组合/)或者一种诸如 GraphQL 之类的查询语言。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 更小的负载，以及在慢速网络上更快的客户端 | 更复杂的契约：语法、默认值、未知字段的规则 |
| 服务器跳过为未被请求的字段进行的昂贵工作 | 每一个不同的选择都是一个单独的缓存条目 |
| 一个端点服务于许多用例 | 更难测试每一种组合；缺陷隐藏在罕见的选择中 |
| 新的客户端不需要新的端点 | 服务器必须把选择推入数据访问，才能获得真正的节省 |
| 客户端显式地声明依赖，这有助于演进 | 字段级的授权和文档变得更加复杂 |

核心矛盾在于灵活性与可预测性之间。任意的字段选择给了每一个客户端一个完美的契合，但服务器必须处理没有人测试过的组合，缓存会被变体填满，而且只有当选择到达数据层时才会出现节省。命名的视图放弃了一些精确性，换来了简单得多的缓存、文档和优化。一个务实的折中是为常见的情况提供一小组视图，并为长尾情况提供一个字段列表。

## 实现要点

- **单靠投影只能节省字节。** 如果你构建了完整的对象然后再修剪它，数据库和远程调用仍然会运行。把选择推入成本所在的查询和服务调用中。
- **在被投影的表示上计算 ETag。** 一个[条件请求](../条件请求/)必须验证客户端实际收到的字节；对同一个订单的两种选择需要不同的实体标签。
- **为了缓存而规范化选择。** 在构建缓存键之前对路径进行排序和去重，使 `status,id` 和 `id,status` 共享一个条目。
- **限定选择的范围。** 限制嵌套深度和路径数量，使选择无法成为一个拒绝服务的攻击途径。
- **在写入时也使用字段选择。** Google API 在 `PATCH` 上使用一个更新掩码，使一个客户端只修改它所指明的字段；那是这个模式在写入一侧的近亲。
- **记录选择。** 知道客户端实际请求哪些字段，能告诉你哪些东西可以安全地弃用，以及应当添加哪些视图。
- **不要与消息过滤混淆。** 企业集成中的[内容过滤器](../内容过滤器/)模式从流经一条管道的消息中移除数据；部分响应则在请求时把选择权交到客户端手中。

## 已知应用

- Google API 通过字段掩码（例如 `fields` 系统参数）和视图枚举支持部分响应，如 AIP-157 中所描述的那样。
- JSON:API 用 `fields[TYPE]` 查询参数定义了稀疏字段集。
- OData 和 Microsoft Graph 使用 `$select` 查询选项。
- Stripe 默认返回紧凑的对象，并让客户端用 `expand[]` 参数拉取相关的对象，这是一种互补的方法，它根据请求扩大响应，而不是缩小它。
- GraphQL 把字段选择作为每一个查询的核心。

## 相关模式

- [多余获取](../多余获取/)：部分响应所解决的反模式。
- [分页](../分页/)：限制条目的数量；部分响应限制每个条目的字段。两者可以很好地结合起来。
- [服务于前端的后端](../服务于前端的后端/)：在服务器上按客户端类型定制响应，而不是让客户端来选择。
- [内容过滤器](../内容过滤器/)：在一条集成管道内部从消息中移除不需要的数据。
- [条件请求](../条件请求/)：需要按投影计算的 ETag。
- [API 组合](../api-组合/)：从好几个服务组装数据；字段选择可以告诉组合器要调用哪些服务。
- [面向资源的设计](../面向资源的设计/)：定义了其字段被选择的那些资源。

## 参考文献与延伸阅读

- Google，“AIP-157: Partial responses”，API Improvement Proposals。<https://google.aip.dev/157>
- Google，“AIP-161: Field masks”，API Improvement Proposals。<https://google.aip.dev/161>
- JSON:API，“JSON:API Specification”，关于稀疏字段集的部分。<https://jsonapi.org/format/>
- Microsoft，“Use query parameters to customize responses”，Microsoft Graph 文档。<https://learn.microsoft.com/en-us/graph/query-parameters>
- Olaf Zimmermann、Mirko Stocker、Daniel Lübke、Uwe Zdun 和 Cesare Pautasso，*Patterns for API Design: Simplifying Integration with Loosely Coupled Message Exchanges*，Addison-Wesley，2022 年。描述了愿望清单（Wish List）和愿望模板（Wish Template）模式。<https://www.informit.com/store/patterns-for-api-design-simplifying-integration-with-9780137670109>
- JJ Geewax，*API Design Patterns*，Manning，2021 年。讨论了使用字段掩码进行部分获取和更新。<https://www.manning.com/books/api-design-patterns>
- Stripe，“Expanding responses”，Stripe API 参考。<https://docs.stripe.com/api/expanding_objects>
- Microsoft，“Extraneous Fetching antipattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/antipatterns/extraneous-fetching/>
- Zalando，“RESTful API and Event Guidelines”。<https://opensource.zalando.com/restful-api-guidelines/>
