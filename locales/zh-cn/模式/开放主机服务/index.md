---
title: 开放主机服务
slug: 开放主机服务
category: domain-driven-design
kind: pattern
summary: 为一个限界上下文的众多消费者提供一个定义明确的、有文档记录的协议，而不是为每一个消费者构建一个定制的集成。
aliases:
  - OHS
tags:
  - domain-driven-design
  - strategic-design
  - context-mapping
  - api-design
  - integration
related:
  - 发布语言
  - 防腐层
  - 遵奉者
  - 客户-供应商
  - 上下文映射
  - api-版本控制
  - 容错读取者
  - api-网关
---
# 开放主机服务

## 概要

开放主机服务是一个限界上下文向每一个需要与它集成的人开放的协议：一组有文档记录的、稳定的操作和数据形态，为消费者而设计，并与内部模型保持分离。上游团队不再为每一个新的消费者编写一个一次性的翻译器，而是维护一个公共接口，并在一个新的需求为许多消费者所共有时扩展它。它是上游对“每个人都想要我们的数据”的回应，并且很自然地与一种[发布语言](../发布语言/)搭配使用。

## 别名

OHS，尤其是在[上下文映射](../上下文映射/)图上，在那里它被写成一个关系的上游一端的标签。

## 意图

通过定义一个服务于所有消费者的单一公共协议，让与一个[限界上下文](../限界上下文/)集成的代价变得很低，同时让内部模型可以在它之后自由地演进。

## 问题

设想一家成长中的零售公司里的一个库存团队。起初，店面需要库存水平，所以库存团队添加了一个形态恰好符合店面所要求的端点。然后仓库系统想要预留事件，所以他们添加了一个消息主题，其字段按照仓库团队喜欢的方式命名。然后交易市场集成想要一个每晚的文件。然后财务想要通过一个数据库视图获取估值数据。

两年之后，库存团队维护着七个集成，每一个都有它自己的数据形态、命名约定和怪癖。每一次内部重构都会破坏其中的一个。每一个新的消费者都意味着又一个定制的翻译器和又一次会议。更糟糕的是，有好几个消费者直接读取内部表，所以团队无法在不进行一次跨部门的变更冻结的情况下重命名一列。

每一个集成单独来看都是合理的。加在一起，它们把库存模型变成了一个没有人能够修改的共同负担。团队需要的是一扇正门：一个只设计一次、为所有人设计的协议，它隐藏内部模型，并按照已知的时间表进行变更。

## 背景与制约因素

- **许多消费者，相似的需求。** 当三个或更多的团队需要大致相同的能力时，定制的集成会让工作成倍增加，而价值却没有成倍增加。
- **内部模型必须持续演进。** 如果消费者与内部表或类耦合在一起，上游就失去了重构它自己的领域的能力。
- **消费者想要稳定性。** 他们需要一个很少变化、变化可预测并且会提前通知的契约。
- **并不是每一个请求都值得一次协议变更。** 来自一个消费者的一个真正独特的需求，由那个消费者来处理可能会更好，例如通过它自己的翻译。
- **设计一个公共协议需要用心。** 命名、粒度、版本控制和文档都需要有意的关注，而一个快速的端点永远得不到这些。
- **在协议层面上的耦合仍然是耦合。** 一个公共协议是一个承诺；打破它对每个人来说都代价高昂。

## 解决方案

定义一个协议，以一组服务的形式提供对你的限界上下文的访问。把它开放给每一个需要集成的人。当一个新的消费者有一个需求时，增强和扩展协议，使它涵盖一般性的情况，而不是附加一条私有的路径。当一个消费者有一个真正不寻常的需求时，让那个消费者在它那一侧使用一个一次性的翻译器，而不是扭曲共享的协议。

协议可以是一个 [REST](https://en.wikipedia.org/wiki/REST) 或 gRPC API、一组事件流，或者两者兼有。技术不如三个属性重要：它是为消费者设计的，它与内部模型分离，并且它有文档记录、带有版本。

参与者有：

- **主机上下文**：拥有领域逻辑和数据的上游限界上下文。
- **公共协议**：消费者所使用的操作和消息形态，常常用一种[发布语言](../发布语言/)来表达，例如一份 OpenAPI 或 AsyncAPI 文档。
- **协议映射**：主机内部在内部模型与公共表示之间进行翻译的代码。这是一个朝外的防腐层，保护消费者免受你的内部的影响，也保护你的内部免受消费者的影响。
- **消费者**：下游上下文。它们可以遵奉于协议（参见[遵奉者](../遵奉者/)），或者通过它们自己的[防腐层](../防腐层/)翻译它。
- **版本控制策略**：关于协议如何变化、旧版本存活多久，以及如何通知消费者的规则。

开放主机服务是一个战略性的、上下文层面的思想。它与[API 网关](../api-网关/)不同，后者是一个为许多服务路由流量并保护其安全的基础设施组件。一个网关可以位于一个开放主机服务之前，但网关并不能让一个协议变得设计良好。

## 结构

```mermaid
flowchart LR
    subgraph Host["Inventory context (host)"]
        Domain["Internal model<br/>StockItem, Reservation, Bin"]
        Mapping["Protocol mapping"]
        Protocol["Public protocol v1<br/>REST + events"]
        Domain --> Mapping --> Protocol
    end
    Storefront["Storefront<br/>(conformist)"] --> Protocol
    Warehouse["Warehouse system<br/>(own ACL)"] --> Protocol
    Marketplace["Marketplace sync"] --> Protocol
    Finance["Finance reporting"] --> Protocol
```

所有的消费者都通过同一个公共协议到达库存上下文。在内部，团队可以把一个 `StockItem` 拆分为好几个聚合，在表之间移动库位，或者重写预留逻辑；只要协议映射仍然产生同样的公共表示，就没有消费者会注意到。然后每一个消费者在它自己那一侧决定是遵奉于协议还是翻译它。

## 示例

库存上下文有一个带有仓库库位和预留的丰富的内部模型。它的公共协议暴露了一个更简单的、面向消费者的视图：每个 SKU 的可用量，带有版本化的资源形态。处理器使用标准的 `Request` 和 `Response` 类型，它们在 Node.js 18 及更高版本、Deno 和 Bun 中都可以工作。

```typescript
// ----- Internal model: free to change -----
interface Bin {
  warehouseCode: string;
  binId: string;
  onHand: number;
  quarantined: boolean;
}

interface Reservation {
  orderId: string;
  quantity: number;
  expiresAt: Date;
}

class StockItem {
  constructor(
    readonly sku: string,
    private readonly bins: Bin[],
    private readonly reservations: Reservation[],
  ) {}

  sellableQuantity(at: Date): number {
    const onHand = this.bins.filter((b) => !b.quarantined).reduce((sum, b) => sum + b.onHand, 0);
    const reserved = this.reservations.filter((r) => r.expiresAt > at).reduce((sum, r) => sum + r.quantity, 0);
    return Math.max(0, onHand - reserved);
  }

  warehouses(): string[] {
    return [...new Set(this.bins.filter((b) => b.onHand > 0 && !b.quarantined).map((b) => b.warehouseCode))];
  }
}

interface StockRepository {
  findBySku(sku: string): Promise<StockItem | undefined>;
}

// ----- Public protocol v1: designed for consumers, documented, stable -----
export interface AvailabilityV1 {
  sku: string;
  available: number;
  status: "in_stock" | "low_stock" | "out_of_stock";
  shipsFrom: string[];
  asOf: string; // ISO 8601 timestamp
}

export interface ProblemV1 {
  type: string;
  title: string;
  status: number;
}

const LOW_STOCK_THRESHOLD = 5;

// ----- Protocol mapping: the only code that knows both shapes -----
function toAvailabilityV1(item: StockItem, at: Date): AvailabilityV1 {
  const available = item.sellableQuantity(at);
  return {
    sku: item.sku,
    available,
    status: available === 0 ? "out_of_stock" : available <= LOW_STOCK_THRESHOLD ? "low_stock" : "in_stock",
    shipsFrom: item.warehouses(),
    asOf: at.toISOString(),
  };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": status < 400 ? "application/json" : "application/problem+json" },
  });
}

export function createInventoryHost(repository: StockRepository, clock: () => Date = () => new Date()) {
  return async function handle(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const match = url.pathname.match(/^\/v1\/availability\/([A-Z0-9-]+)$/);
    if (request.method !== "GET" || !match) {
      return json({ type: "about:blank", title: "Not Found", status: 404 } satisfies ProblemV1, 404);
    }

    const item = await repository.findBySku(match[1]);
    if (!item) {
      return json({ type: "https://inventory.example.com/problems/unknown-sku", title: "Unknown SKU", status: 404 } satisfies ProblemV1, 404);
    }
    return json(toAvailabilityV1(item, clock()));
  };
}
```

一个消费者使用这个协议，从来不会看到库位或预留。

```typescript
const repository: StockRepository = {
  async findBySku(sku) {
    if (sku !== "TEE-BLK-M") return undefined;
    return new StockItem(
      sku,
      [
        { warehouseCode: "DAL1", binId: "A-14", onHand: 12, quarantined: false },
        { warehouseCode: "RNO2", binId: "C-02", onHand: 3, quarantined: true },
      ],
      [{ orderId: "ord_771", quantity: 9, expiresAt: new Date(Date.now() + 600_000) }],
    );
  },
};

const handle = createInventoryHost(repository);
const response = await handle(new Request("https://inventory.example.com/v1/availability/TEE-BLK-M"));
const availability = (await response.json()) as AvailabilityV1;
console.log(availability); // { sku: "TEE-BLK-M", available: 3, status: "low_stock", shipsFrom: ["DAL1"], ... }
```

当库存团队之后引入按渠道分配时，他们可以自由地修改 `StockItem`。如果交易市场需要能感知分配的可用量，团队就在 v1 中添加一个可选的 `channel` 查询参数，因为这是一个一般性的需求。如果只有一个消费者想要库位的原始转储，团队就会拒绝，并建议那个消费者订阅事件并构建它自己的视图。

## 何时使用

- 好几个下游上下文需要与你的上下文集成，而它们的需求有很大的重叠。
- 你的内部模型正在快速变化，而你需要一个稳定的表面来保护消费者免受那种变动的影响。
- 消费者一直在伸手进入你的数据库或内部类，而你需要给他们一些更好的东西。
- 你是一个平台或共享能力团队，你的工作就是被集成。
- 你想把你的接口发布给外部合作伙伴或公众，在那里你无法与每一个消费者进行协调。

## 何时不使用

- 你恰好只有一个消费者，并与它有着密切的工作关系。一种带有量身定制的接口的[合作关系](../合作关系/)或[客户-供应商](../客户-供应商/)安排更廉价。
- 两个上下文交织得如此紧密，以至于一个小的共享模型效果更好；参见[共享内核](../共享内核/)。
- 你的领域模型仍在被发现之中，在概念层面上每周都在变化。过早地发布一个协议会冻结错误的概念。
- 消费者的需求存在深刻的冲突。一个试图服务于所有消费者的协议会变成一个臃肿的折中方案；考虑为每一类受众提供单独的接口，就像在[服务于前端的后端](../服务于前端的后端/)中那样。
- 实际上并不需要集成。[各行其道](../各行其道/)可能是诚实的答案。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 一个集成表面，而不是每个消费者一个 | 设计一个好的通用协议需要技巧和时间 |
| 内部模型可以在协议之后自由地重构 | 协议映射是需要维护的额外代码 |
| 消费者得到了稳定性、文档和版本控制 | 一个通用的协议对每一个单独的消费者的服务可能会稍差一些 |
| 新的消费者无需开会就能接入 | 破坏性的变更变得代价高昂，并且需要一个版本策略 |
| 契约有着清晰的所有权 | 添加一次性功能的压力会随着时间的推移让协议变得臃肿 |

核心矛盾在于通用性与契合度之间。协议越通用，它不加修改就能服务的消费者就越多，而它对其中任何一个的服务就越不精确。过于强力地推向通用性，协议就会变得含糊；向每一个消费者让步，它就会变成一堆特殊情况。这个模式自身的规则是一个很好的指南：为常见的需求扩展协议，并让一个有着不寻常需求的单个消费者在它自己那一侧进行翻译。

## 实现要点

- **把公共类型与内部类型分离开来。** 永远不要直接序列化领域实体。映射层正是让你可以修改其中一个而不修改另一个的东西。
- **显式地设定版本。** 把版本放在路径、一个头部或者媒体类型中，并发布一个弃用策略。参见[API 版本控制](../api-版本控制/)。
- **让添加性的变更成为默认做法。** 新的可选字段和新的操作不应当破坏任何人，前提是消费者遵循[容错读取者](../容错读取者/)的方法。
- **把协议作为一种发布语言来编写文档。** 一份带有示例和错误格式的 OpenAPI 或 AsyncAPI 文档，可以把协议从部落知识变成一个契约。诸如 RFC 9457 问题详情之类的标准错误体会有所帮助。
- **用消费者驱动契约进行验证。** [消费者驱动契约](../消费者驱动契约/)告诉你消费者实际上依赖于协议的哪些部分，这让弃用决策变得更安全。
- **除了请求之外还提供事件。** 许多消费者想要对变化做出反应，而不是轮询。通过同一个有文档记录的协议发布[领域事件](../领域事件/)常常可以减少负载和耦合。
- **当心“再加一个字段”。** 像审查一次公共库的发布那样审查协议的变更。

## 已知应用

- 来自支付、消息和源代码托管提供商的公共 Web API（例如 Stripe 和 GitHub 的 REST API）作为开放主机服务工作：为每一位客户提供一个有文档记录的、带版本的协议，并与内部存储保持分离。
- 微服务组织中的内部平台团队通常通过一个单一的、带版本的 API 和事件流，向所有其他团队暴露一项诸如身份、库存或定价之类的能力。
- Microsoft 关于为微服务进行领域分析的指南在描述限界上下文如何集成时使用了开放主机服务和发布语言。

## 相关模式

- [发布语言](../发布语言/)：一个开放主机服务通常使用的有文档记录的语言；两者常常一起使用。
- [防腐层](../防腐层/)：下游的保护；一个开放主机服务减少了一个防腐层必须进行的翻译量。
- [遵奉者](../遵奉者/)：一个直接采纳开放协议的消费者；一个好的协议让这成为一个安全的选择。
- [客户-供应商](../客户-供应商/)：一种由一个下游的需求驱动上游计划的关系；一个开放主机服务平等地服务于许多下游。
- [上下文映射](../上下文映射/)：OHS 标签被附加在关系的上游一端的地方。
- [API 网关](../api-网关/)：用于路由流量并保护其安全的基础设施；它可以暴露一个开放主机服务，但无法取代它的设计。
- [API 版本控制](../api-版本控制/)：在不破坏消费者的情况下演进协议的机制。
- [容错读取者](../容错读取者/)：让协议可以以添加的方式增长的消费者端纪律。

## 参考文献与延伸阅读

- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年，第 14 章“Maintaining Model Integrity”。<https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans，*Domain-Driven Design Reference: Definitions and Pattern Summaries*，Domain Language，2015 年。<https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年，第 3 章“Context Maps”和第 13 章“Integrating Bounded Contexts”。<https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vlad Khononov，*Learning Domain-Driven Design*，O'Reilly Media，2021 年，第 4 章“Integrating Bounded Contexts”。<https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Microsoft，“Using domain analysis to model microservices”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- DDD Crew，“Context Mapping”参考资料和速查表。<https://github.com/ddd-crew/context-mapping>
- M. Nottingham、E. Wilde 和 S. Dalal，“Problem Details for HTTP APIs”，RFC 9457，IETF，2023 年。<https://www.rfc-editor.org/rfc/rfc9457>
- OpenAPI Initiative，“OpenAPI Specification”。<https://spec.openapis.org/oas/latest.html>
- Martin Fowler，“TolerantReader”，martinfowler.com，2011 年。<https://martinfowler.com/bliki/TolerantReader.html>
