---
title: API 版本控制
slug: api-版本控制
category: api-design
kind: pattern
summary: 给一个 API 一个显式的版本标识符，使破坏性的变化在一个新版本下交付，而现有的客户端保留它们在构建时所依据的契约。
aliases:
  - 版本标识符
  - 有版本的 API
  - Version Identifier
  - Versioned API
tags:
  - api
  - compatibility
  - evolution
  - http
related:
  - api-弃用
  - 扩展与收缩
  - 容错读取者
  - 内容协商
  - 消费者驱动契约
  - 面向资源的设计
  - hateoas
  - 适配器模式
---
# API 版本控制

## 概要

API 版本控制把一个显式的版本附加到每一个请求上，放在 URL 路径、一个请求头、一个查询参数或者媒体类型中，使服务器知道客户端期望的是哪一份契约。兼容的变化在一个版本之内交付；不兼容的变化在一个新版本下交付，而旧版本会继续工作，直到它被退役。它是让一个 API 能够改变主意、而不破坏已经依赖于它的客户端的机制。

## 别名

版本标识符（Version Identifier，这是 Zimmermann 等人在 *Patterns for API Design* 中使用的名称）。各种变体常常以版本所在的位置命名：URI 版本控制、请求头版本控制、媒体类型版本控制，以及基于日期的版本控制。

## 意图

让一个 API 能够演进，包括不兼容的变化，同时给每一个现有的客户端一份稳定的契约，以及一条可预测的、事先宣布的通往新契约的路径。

## 问题

一家物流公司的发货 API 以千克数返回重量：`"weight": 12.5`。美国的一个大客户要求使用磅，而产品团队认为干净的设计是一个对象：`"weight": { "value": 12.5, "unit": "KG" }`。这个变化在一个星期二被合并。到了星期三早上，三个合作伙伴仓库停止了打印标签，因为它们的集成把 `weight` 当作一个数字来读取，而现在得到的是 `[object Object]`。其中一个是一台功能固定的标签打印机，它的固件一年只更新两次。

团队回退了这个变化，然后再次尝试，在旧字段旁边添加了一个新字段 `weightDetail`。这样可行，但下一个请求更难：`status` 枚举需要把 `IN_TRANSIT` 拆分为三个值，一条验证规则必须变得更严格，而 `createShipment` 调用应当对国际包裹要求一份海关申报。这些都无法通过添加字段来做到兼容。团队需要一种方式，在标签打印机保留旧契约的同时，为新的客户端修改契约。

## 背景与制约因素

- **你无法控制客户端的升级时间表。** 合作伙伴、移动应用和嵌入式设备按照它们自己的时间线升级，有时永远不升级。
- **大多数变化都可以是兼容的。** 添加可选字段、新的资源和新的枚举值（对于宽容的客户端而言）不需要新版本，而你创建的每一个新版本都有成本。
- **有些变化不可能是兼容的。** 重命名或移除字段、改变类型、收紧验证以及改变默认行为，都会破坏某个人。
- **每一个存活的版本都要花钱。** 每一个版本都需要测试、文档、支持和安全补丁。
- **版本必须是明确的。** 一个没有说明它期望哪一份契约的请求，最终会得到错误的那一份。
- **基础设施需要看到它。** 如果版本在 URL 中是可见的，网关、缓存和路由会更简单。

## 解决方案

为版本标识符选择一个位置，精确地定义什么算作一个破坏性的变化，并从一个代码库提供每一个受支持的版本。

1. **选择一种版本方案。** 常见的选择有：
   - **路径中的主版本号**：`/v1/shipments`、`/v2/shipments`。可见、对缓存友好、易于路由。Google 的 AIP-185 要求使用这种形式，并且只暴露主版本号。
   - **请求头或查询参数**：`Api-Version: 2025-06-01` 或 `?api-version=2025-06-01`。让 URL 在各个版本之间保持稳定。Azure 的 REST API 指南使用一个必需的、携带一个日期的 `api-version` 查询参数。
   - **媒体类型**：`Accept: application/vnd.example.shipment.v2+json`，通过[内容协商](../内容协商/)进行协商。精确，但对人和工具来说都很别扭。
   - **按日期固定的账户**：每一个客户端被固定在它首次集成时当前的 API 版本上，并且可以按请求覆盖它。Stripe 普及了这种方法。
2. **定义兼容性策略。** 写下在一个版本之内可以变化什么（增量的变化），以及什么需要一个新版本。Google 的 AIP-180 是这样一份策略的一个详细的例子。
3. **把版本实现为转换，而不是分叉。** 保留一个当前的领域模型和一个当前的处理器。较旧的版本是薄薄的[适配器模式](../适配器模式/)层，它们把请求向上转换为当前的形状，并把响应向下转换回旧的形状。
4. **宣布生命周期。** 每一个版本都有一个支持窗口。退役遵循[API 弃用](../api-弃用/)中描述的过程，使用诸如 `Deprecation`（RFC 9745）和 `Sunset`（RFC 8594）响应头之类的信号。

参与者有：

- **版本标识符**：客户端发送、服务器据以进行路由的令牌。
- **当前的契约**：最新的表示和行为，由真正的处理器实现。
- **版本转换器**：在相邻的版本之间进行转换的、小的、有序的函数。
- **版本解析器**：读取标识符（或者客户端被固定的默认值），并选择转换器链。
- **兼容性策略**：决定一个变化到底是否需要一个新版本的成文规则。

## 结构

```mermaid
flowchart LR
    C1["Client pinned to 2024-03-01"] --> R["Version resolver"]
    C2["Client on 2025-06-01"] --> R
    R --> H["Current handler (latest contract)"]
    H --> T2["Transformer: 2025-06-01 to 2024-09-15"]
    T2 --> T1["Transformer: 2024-09-15 to 2024-03-01"]
    T1 --> C1
    H --> C2
```

处理器总是生成最新的表示。一个针对较旧客户端的响应会经过最新版本与客户端版本之间的转换器，从最新的开始，每一个都恰好撤销一个破坏性的变化。请求则以相反的方向经过逆向的转换。添加一个版本意味着添加一个转换器，而退役一个版本意味着删除一个。支持旧版本的成本与破坏性变化的数量成正比，而不是与端点数量乘以版本数量成正比。

## 示例

发货 API 使用在一个 `Api-Version` 请求头中发送的、基于日期的版本，并带有一个按账户的默认值。自最旧的受支持版本以来，发生过两次破坏性的变化：`weight` 变成了一个对象，以及 `IN_TRANSIT` 被拆分为更细的状态。

```typescript
type ApiVersion = "2024-03-01" | "2024-09-15" | "2025-06-01";

const VERSIONS: readonly ApiVersion[] = ["2024-03-01", "2024-09-15", "2025-06-01"];
const LATEST: ApiVersion = "2025-06-01";

type ShipmentStatus = "CREATED" | "PICKED_UP" | "IN_LINEHAUL" | "OUT_FOR_DELIVERY" | "DELIVERED";

// The current (latest) representation.
interface Shipment {
  id: string;
  status: ShipmentStatus;
  weight: { value: number; unit: "KG" | "LB" };
  destinationCountry: string;
}

type Json = Record<string, unknown>;

interface VersionChange {
  // The version that introduced the change; responses for older clients are downgraded.
  introducedIn: ApiVersion;
  description: string;
  downgradeShipment(shipment: Json): Json;
}

const CHANGES: readonly VersionChange[] = [
  {
    introducedIn: "2024-09-15",
    description: "weight became an object with value and unit",
    downgradeShipment(shipment) {
      const weight = shipment.weight as Shipment["weight"];
      const kilograms = weight.unit === "KG" ? weight.value : Math.round(weight.value * 0.45359237 * 1000) / 1000;
      return { ...shipment, weight: kilograms };
    },
  },
  {
    introducedIn: "2025-06-01",
    description: "IN_TRANSIT split into PICKED_UP, IN_LINEHAUL, and OUT_FOR_DELIVERY",
    downgradeShipment(shipment) {
      const inTransit: readonly string[] = ["PICKED_UP", "IN_LINEHAUL", "OUT_FOR_DELIVERY"];
      return inTransit.includes(shipment.status as string) ? { ...shipment, status: "IN_TRANSIT" } : shipment;
    },
  },
];

export class UnsupportedVersionError extends Error {
  readonly status = 400;
  constructor(requested: string) {
    super(`Unsupported Api-Version "${requested}". Supported: ${VERSIONS.join(", ")}`);
  }
}

export function resolveVersion(header: string | null, accountDefault: ApiVersion): ApiVersion {
  if (header === null) return accountDefault;
  if ((VERSIONS as readonly string[]).includes(header)) return header as ApiVersion;
  throw new UnsupportedVersionError(header);
}

export function renderShipment(shipment: Shipment, version: ApiVersion): Json {
  let body: Json = { ...shipment };
  // Apply downgrades newest first, stopping at the client's version.
  for (const change of [...CHANGES].reverse()) {
    if (change.introducedIn > version) body = change.downgradeShipment(body);
  }
  return body;
}
```

处理器只针对最新的模型编写一次，而版本只在边缘才有意义：

```typescript
interface Account {
  id: string;
  pinnedVersion: ApiVersion; // set when the account first called the API
}

declare function authenticate(request: Request): Promise<Account>;
declare function loadShipment(accountId: string, id: string): Promise<Shipment | undefined>;

export async function getShipment(request: Request, shipmentId: string): Promise<Response> {
  const account = await authenticate(request);
  let version: ApiVersion;
  try {
    version = resolveVersion(request.headers.get("api-version"), account.pinnedVersion);
  } catch (error) {
    if (error instanceof UnsupportedVersionError) return Response.json({ error: error.message }, { status: 400 });
    throw error;
  }

  const shipment = await loadShipment(account.id, shipmentId);
  if (!shipment) return Response.json({ error: "Shipment not found" }, { status: 404 });

  const headers = new Headers({ "api-version": version, vary: "Api-Version" });
  if (version === "2024-03-01") {
    headers.set("deprecation", "@1796083200"); // RFC 9745 date: 2026-12-01
    headers.set("sunset", "Tue, 01 Jun 2027 00:00:00 GMT");
  }
  return Response.json(renderShipment(shipment, version), { headers });
}

// A label printer pinned to 2024-03-01 receives:
//   { "id": "shp_81", "status": "IN_TRANSIT", "weight": 12.5, "destinationCountry": "DE" }
// A client sending Api-Version: 2025-06-01 receives:
//   { "id": "shp_81", "status": "IN_LINEHAUL", "weight": { "value": 12.5, "unit": "KG" }, "destinationCountry": "DE" }
```

每一个 `VersionChange` 都很小，可以被隔离地测试，并通过 `description` 进行自我记录，后者可以输入到一份变更日志中。响应会回显实际使用的版本，使客户端和支持人员可以看到应用的是哪一份契约。`Vary` 头告诉缓存，同一个 URL 会根据版本产生不同的正文。

## 何时使用

- API 有你无法同步升级的外部的或独立部署的客户端。
- 你预计在 API 的生命周期中会有不兼容的变化，这对于公开的 API 几乎总是成立的。
- 合同或服务等级协议向客户承诺在一段规定的时间内保持稳定。
- 好几代客户端必须共存，例如用户不更新的移动应用。
- 你需要一个清晰的、可审计的答案来回答“这个客户端得到的是哪一份契约？”。

## 何时不使用

- 你所计划的每一个变化都可以以增量的方式进行。优先使用[扩展与收缩](../扩展与收缩/)和[容错读取者](../容错读取者/)客户端，而不是铸造新的版本。
- 服务器和客户端由一个团队一起部署。改为在一次发布中同时修改两者。
- 作为设计的替代品。因为第一个设计是匆忙完成的，就每个季度升级到 `v2`，会把客户端分散到许多个版本上，并让支持成本成倍增加。
- 内部的服务对服务调用，在那里[消费者驱动契约](../消费者驱动契约/)可以准确地告诉你一个变化会破坏哪些消费者，所以你可以直接修复它们。
- 用于隐藏客户端本来就不会注意到的行为变化，例如性能修复。版本是为契约的变化而存在的。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 现有的客户端在不兼容的变化中继续工作 | 每一个受支持的版本都是需要测试、编写文档和保障安全的代码 |
| 破坏性的变化变成了显式的、有计划的事件 | 如果没有积极的弃用，客户端会逐渐偏离并堆积在旧版本上 |
| 版本是每个请求的一份清晰的、可观察的契约 | 路径版本会复制 URL 空间；请求头版本会对缓存和日志隐藏 |
| 转换器链让旧版本保持廉价 | 有些变化（被移除的能力、新的必需输入）无法被完全转换 |
| 使带有日期和请求头的弃用成为可能 | 会鼓励那些本可以通过增量设计避免的破坏性变化 |

核心矛盾在于变化的自由与共存的成本之间。版本控制换来了做出破坏性变化的自由，而你添加的每一个版本都是一个你必须信守到退役的承诺。做得好的团队把一个新版本看作最后的手段：他们默认进行增量的变化，保留一份成文的兼容性策略，把旧版本实现为一个代码库之上的转换，并把版本控制与一个坚定的[API 弃用](../api-弃用/)过程搭配使用，使旧版本真正地消失。

## 实现要点

- **只在路径中暴露主版本号。** 在[语义化版本](https://en.wikipedia.org/wiki/Semantic_versioning)的意义上，次版本号和补丁版本号按照定义是兼容的，不应当要求客户端修改 URL。
- **写下“破坏性”意味着什么。** 包括行为上的变化：更严格的验证、新的必需字段、被改变的默认值、不同的错误码，以及对于已知很严格的客户端而言的新枚举值。
- **有意识地为没有版本的请求设置默认值。** 要么拒绝它们，要么把它们固定到一个按客户端存储的版本上。悄无声息地向没有版本的客户端提供“最新”版本，正是破坏性变化泄漏出去的方式。
- **测试每一个受支持的版本。** 针对每一个版本运行契约测试套件；转换器链让这变得很廉价。
- **也为 webhook 和事件加上版本。** 推送给客户端的负载需要同样的固定，否则一次 webhook 的变化会破坏那些从未调用过 API 的集成。
- **追踪版本的使用情况。** 按版本和按客户端的指标告诉你在一次日落之前应当联系谁，以及一个版本何时可以安全地删除。
- **超媒体对某些变化有帮助。** 如果客户端跟随链接而不是自己构建 URL，移动资源就根本不需要一个版本；参见[HATEOAS](../hateoas/)。
- **在资源名称前缀中使用版本。** 在[面向资源的设计](../面向资源的设计/)中，`/v1/` 位于资源名称之前，并不是资源身份的一部分。

## 已知应用

- Google Cloud API 在路径中暴露主版本号（`v1`、`v2`），并对预发布的接口使用诸如 `v1beta1` 之类的通道，如 AIP-185 中所描述的那样。
- Azure REST API 在每一个请求上都要求一个带有日期值的 `api-version` 查询参数。
- Stripe 把每一个账户固定到一个带日期的 API 版本上，接受一个 `Stripe-Version` 请求头来覆盖它，并把旧版本实现为向后的转换。
- GitHub 的 REST API 使用通过 `X-GitHub-Api-Version` 请求头选择的、基于日期的版本。
- Kubernetes 为每一种资源类型提供多个版本（例如 `v1beta1` 和 `v1`），并在服务器上在它们之间进行转换。

## 相关模式

- [API 弃用](../api-弃用/)：宣布并退役旧版本的过程；没有弃用的版本控制只会不断累积。
- [扩展与收缩](../扩展与收缩/)：分步骤地让许多变化保持兼容，完全避免了一个新版本。
- [容错读取者](../容错读取者/)：忽略未知字段的客户端让一个版本之内的增量变化变得安全。
- [内容协商](../内容协商/)：媒体类型版本控制背后的机制。
- [消费者驱动契约](../消费者驱动契约/)：告诉你一个变化会破坏哪些消费者，常常表明一个新版本是不必要的。
- [适配器模式](../适配器模式/)：每一个版本转换器都是相邻契约之间的一个适配器。
- [面向资源的设计](../面向资源的设计/)和[HATEOAS](../hateoas/)：减少你需要一个新版本的频率的设计。

## 参考文献与延伸阅读

- Google，“AIP-185: API Versioning”，API Improvement Proposals。<https://google.aip.dev/185>
- Google，“AIP-180: Backwards compatibility”，API Improvement Proposals。<https://google.aip.dev/180>
- Microsoft，“Microsoft REST API Guidelines”（包括 Azure REST API 指南）。<https://github.com/microsoft/api-guidelines>
- Brandur Leach，“APIs as infrastructure: future-proofing Stripe with versioning”，Stripe 博客，2017 年。<https://stripe.com/blog/api-versioning>
- Olaf Zimmermann、Mirko Stocker、Daniel Lübke、Uwe Zdun 和 Cesare Pautasso，*Patterns for API Design: Simplifying Integration with Loosely Coupled Message Exchanges*，Addison-Wesley，2022 年。<https://api-patterns.org/>
- JJ Geewax，*API Design Patterns*，Manning，2021 年。<https://www.manning.com/books/api-design-patterns>
- Erik Wilde，“The Sunset HTTP Header Field”，RFC 8594，IETF，2019 年。<https://www.rfc-editor.org/rfc/rfc8594>
- “The Deprecation HTTP Response Header Field”，RFC 9745，IETF，2025 年。<https://www.rfc-editor.org/rfc/rfc9745>
- Martin Fowler，“TolerantReader”，martinfowler.com，2011 年。<https://martinfowler.com/bliki/TolerantReader.html>
- Wikipedia，“Software versioning”。<https://en.wikipedia.org/wiki/Software_versioning>
