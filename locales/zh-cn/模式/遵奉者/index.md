---
title: 遵奉者
slug: 遵奉者
category: domain-driven-design
kind: pattern
summary: 当一个上游团队不会迁就你，而翻译的代价又超过了它所节省的东西时，有意地把上游的模型采纳为你自己的模型，并把你的精力花在别处。
aliases: []
tags:
  - domain-driven-design
  - strategic-design
  - context-mapping
  - integration
related:
  - 防腐层
  - 客户-供应商
  - 开放主机服务
  - 发布语言
  - 上下文映射
  - 限界上下文
  - 各行其道
  - 共享内核
---
# 遵奉者

## 概要

遵奉者是一个有意地把一个上游系统的模型采纳为它自己的模型、而不使用翻译层的下游团队。上游团队没有理由或能力去满足下游团队的需求，所以下游团队不再与上游的模型抗争，而是直接在其上进行构建。它以设计上的自由为代价换取简单性和速度，而且它是一个你在[上下文映射](../上下文映射/)上记录下来的选择，而不是某种碰巧发生在你身上的事情。

## 意图

当上游的模型对于你的目的来说已经足够好，而你又无法影响它时，通过接受上游的概念、名称和结构作为你自己的[限界上下文](../限界上下文/)的语言，消除在两个模型之间进行翻译的代价。

## 问题

假设你领导着一个小团队，为一家网上零售商构建一个退货门户。订单、订单项、发货和退款都存在于一个由另一个部门拥有、或者从一个供应商那里购买的大型电商平台之中。那个平台暴露了一个带有它自己的词汇的 API：一个 `Order` 有 `fulfillments`，每一个履约有 `fulfillment_line_items`，而一笔退款是附加在订单上的一个类型为 `refund` 的 `transaction`。

你的团队勾画了一个更干净的模型：一个带有 `ReturnLines`、一个 `Parcel` 和一个 `Reimbursement` 的 `Return` 聚合。要使用它，你需要在两个模型之间翻译每一个入站的订单和每一笔出站的退款。你估计需要几周的映射代码，再加上测试，再加上每当平台增加一个字段时持续的维护。

你请求平台团队在他们的 API 中增加一个“退货”概念。他们礼貌地拒绝了：他们服务于几十个消费者，你的门户是一个次要的消费者，而他们的路线图在接下来的一年里都排满了。如果它是一个供应商的产品，你甚至得不到一次会议。

现在你面临着一个真正的决策。你可以构建一个[防腐层](../防腐层/)并拥有你自己的模型，或者你可以接受这样一个事实：对于一个退货门户来说，平台对订单和退款的看法完全足够了，然后直接使用它。第二个选项就是遵奉者模式。

## 背景与制约因素

- **关系是单向的。** 上游团队不依赖于你，也没有动力为你做出改变。一种你的需求会塑造他们路线图的[客户-供应商](../客户-供应商/)关系是不可能的。
- **翻译是昂贵的。** 一个翻译层是你必须编写、测试，并与每一次上游变更保持同步的代码。只有当你自己的模型能为你带来些什么时，它才是值得的。
- **上游的模型可能是好的。** 成熟的平台常常编码了多年的领域知识。它们的模型可能比你的团队在一个季度之内发明的任何东西都更好。
- **你的上下文可能不是战略性的。** 如果下游系统是一项支撑性的或通用的能力，一个定制的模型很少是你的竞争优势所在。
- **遵奉会蔓延。** 一旦你采纳了上游的概念，它们就会出现在你的数据库模式、UI 标签和对话之中。以后再改变主意的代价很高。
- **上游的变更会变成你的变更。** 没有翻译层，上游的每一次破坏性变更都会直接波及你的代码。

## 解决方案

显式地选择在你的限界上下文中采纳上游的模型。对于你们共享的那部分领域，使用上游的实体名称、标识符和关系作为你自己的[通用语言](../通用语言/)。在那个模型之上编写你自己的逻辑，而不是发明一个平行的模型。

遵奉可以是完全的，也可以是部分的。在完全遵奉中，你的领域类型就是上游的类型（常常是根据上游的模式生成的）。在部分遵奉中，你对共享的概念采纳上游的模型，只对上游根本没有的概念保留你自己的模型，例如一个退货原因或一个检验结果。

参与者有：

- **上游上下文**：拥有模型并发布它，常常是通过一个[开放主机服务](../开放主机服务/)，有时还有一种[发布语言](../发布语言/)。
- **遵奉者下游上下文**：直接消费上游的模型，只用上游所缺少的概念来扩展它。
- **薄客户端**：一个处理传输关注点（身份验证、分页、重试）而不重命名或重塑数据的小模块。
- **上下文映射条目**：一份书面记录，说明这种关系是遵奉者、为什么是，以及什么会触发重新考虑。

Evans 把这个选择描述为一个泄压阀：当上游不会与你各让一步，而一个防腐层又不合理时，遵奉以让上游塑造你的设计为代价，消除了翻译的复杂性。关键词是“有意地”。团队一直都在不知不觉中滑入遵奉；这个模式是关于睁大眼睛去选择它。

## 结构

```mermaid
flowchart LR
    subgraph Upstream["Commerce platform (upstream)"]
        API["Orders API<br/>Order, Fulfillment, Transaction"]
    end
    subgraph Downstream["Returns portal (conformist)"]
        Client["Thin client<br/>auth, paging, retries"]
        Logic["Return logic<br/>uses Order, Fulfillment as-is"]
        Own["Own concepts<br/>ReturnReason, Inspection"]
    end
    API -- "upstream model, unchanged" --> Client
    Client --> Logic
    Own --> Logic
```

数据从上游 API 流经一个只处理传输的薄客户端。退货逻辑直接在上游的类型之上工作。下游团队自己设计的类型只有那些针对上游根本没有建模的概念的类型。将此与一个防腐层进行对比，在那里一个翻译器会位于客户端与逻辑之间，并重塑每一个类型。

## 示例

退货门户遵奉于电商平台的订单模型。它复用平台的类型（这里是手工声明的；在实践中，你会根据平台的 OpenAPI 文档生成它们），并只添加平台所缺少的东西。

```typescript
// Upstream types, mirrored exactly. Field names stay in the platform's snake_case on purpose.
export interface PlatformLineItem {
  id: number;
  sku: string;
  title: string;
  quantity: number;
  price: string; // decimal string, as the platform sends it
}

export interface PlatformFulfillment {
  id: number;
  status: "pending" | "success" | "cancelled" | "failure";
  line_items: PlatformLineItem[];
  created_at: string;
}

export interface PlatformOrder {
  id: number;
  name: string; // human order number, for example "#1042"
  currency: string;
  fulfillments: PlatformFulfillment[];
}

export interface PlatformRefundRequest {
  order_id: number;
  note: string;
  refund_line_items: { line_item_id: number; quantity: number; restock_type: "return" | "no_restock" }[];
}

// Thin client: transport only, no renaming or reshaping.
export class CommercePlatformClient {
  constructor(private readonly baseUrl: string, private readonly token: string) {}

  async getOrder(orderId: number): Promise<PlatformOrder> {
    return this.request<PlatformOrder>(`/orders/${orderId}`);
  }

  async createRefund(refund: PlatformRefundRequest): Promise<{ id: number }> {
    return this.request<{ id: number }>(`/orders/${refund.order_id}/refunds`, {
      method: "POST",
      body: JSON.stringify({ refund }),
    });
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: { "content-type": "application/json", authorization: `Bearer ${this.token}` },
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error(`Commerce platform responded ${response.status} for ${path}`);
    return (await response.json()) as T;
  }
}
```

下游逻辑说的是平台的语言。只有平台没有的那些概念，即退货原因和检验结果，是由退货团队设计的。

```typescript
// Concepts the upstream does not model: these are ours.
export type ReturnReason = "damaged" | "wrong_item" | "no_longer_needed" | "size_issue";
export type InspectionOutcome = "resellable" | "damaged_in_transit" | "customer_damage";

export interface ReturnRequest {
  orderId: number;
  lineItemId: number; // the platform's identifier, used as-is
  quantity: number;
  reason: ReturnReason;
}

export class ReturnWindowClosedError extends Error {}

const RETURN_WINDOW_DAYS = 30;

export class ReturnsService {
  constructor(private readonly platform: CommercePlatformClient, private readonly now: () => Date = () => new Date()) {}

  async approveReturn(request: ReturnRequest, inspection: InspectionOutcome): Promise<{ refundId: number }> {
    const order = await this.platform.getOrder(request.orderId);

    // Work directly with the upstream structure: fulfillments contain line items.
    const fulfillment = order.fulfillments.find(
      (f) => f.status === "success" && f.line_items.some((li) => li.id === request.lineItemId),
    );
    if (!fulfillment) throw new Error(`Line item ${request.lineItemId} was never shipped on order ${order.name}`);

    const ageDays = (this.now().getTime() - Date.parse(fulfillment.created_at)) / 86_400_000;
    if (ageDays > RETURN_WINDOW_DAYS) throw new ReturnWindowClosedError(`Order ${order.name} is outside the return window`);

    const refund = await this.platform.createRefund({
      order_id: order.id,
      note: `Return: ${request.reason}, inspection: ${inspection}`,
      refund_line_items: [
        {
          line_item_id: request.lineItemId,
          quantity: request.quantity,
          restock_type: inspection === "resellable" ? "return" : "no_restock",
        },
      ],
    });
    return { refundId: refund.id };
  }
}

// Usage
const service = new ReturnsService(new CommercePlatformClient("https://commerce.example.com/api/2024-10", "secret-token"));
await service.approveReturn({ orderId: 5012, lineItemId: 88123, quantity: 1, reason: "size_issue" }, "resellable");
```

注意缺少了什么：没有 `toDomain` 或 `fromDomain` 映射函数，也没有一个遮蔽着平台订单的平行 `Return` 聚合。代价也是可见的：如果平台重命名了 `line_items`，或者把 `price` 从一个字符串改为一个对象，这段代码就要修改。在基础 URL 中固定 API 版本可以争取时间，但无法让你免疫。

## 何时使用

- 上游团队无法或者不愿意迁就你的需求，例如一个供应商的产品、一个大型的共享平台，或者一个由监管机构定义的接口。
- 上游的模型相当干净，并且足够适合你的用例。
- 你的限界上下文是一项支撑性的或通用的能力，而不是你的[核心域](../核心域/)。
- 一个防腐层的代价（构建、测试和维护翻译）明显超过了一个独立模型的收益。
- 你需要快速发布，而上游的 API 是稳定的，并且带有版本。
- 上游提供了一种有良好文档记录的[发布语言](../发布语言/)，所以遵奉意味着采纳一个标准，而不是一个怪癖。

## 何时不使用

- 下游上下文是你的核心域。让别人的模型塑造你最有价值的逻辑，等于放弃了你本应最擅长的东西。
- 上游的模型令人困惑、带着遗留系统的形态，或者充满了被重载的字段。遵奉于一团糟只会让这团糟蔓延开来；使用一个[防腐层](../防腐层/)。
- 你可以对上游产生真正的影响。改为协商一种[客户-供应商](../客户-供应商/)关系。
- 上游经常在没有通知的情况下发生变化，所以直接耦合会导致持续不断的破坏。
- 你依赖于好几个模型相互冲突的上游。你无法同时遵奉于所有的上游。
- 集成提供的价值很小。考虑[各行其道](../各行其道/)，并放弃它。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 没有需要编写、测试或维护的翻译层 | 你的设计受到你无法控制的决策的约束 |
| 更快的交付，尤其是在早期 | 上游破坏性的变更会直接冲击你的代码 |
| 与上游团队及其文档共享词汇 | 对你来说重要的概念可能在上游的模型中很别扭或者缺失 |
| 受益于已经编码在上游的领域知识 | 一旦上游的模型蔓延到你的模式和 UI 之中，就很难逆转 |
| 更少的映射错误导致的缺陷 | 可能会悄悄地变成对一个供应商的依赖（[供应商锁定](https://en.wikipedia.org/wiki/Vendor_lock-in)） |

核心矛盾在于自主性与努力之间。一个独立的模型给了你精确地表达你的领域的自由，但它的代价是一个永远需要照料的翻译层。遵奉把那份努力还给了你，却把设计权交给了一个不知道或者不关心你的需求的人。决定性的问题是你的差异化价值存在于哪里。如果下游上下文是一种商品化的东西，就遵奉并继续前进。如果它是你竞争的地方，就为翻译付出代价。

## 实现要点

- **把它写下来。** 在上下文映射上记录遵奉者关系，以及其原因和会改变它的条件（“如果我们开始提供换货，就重新审视”）。
- **生成类型。** 当上游发布了一个模式（OpenAPI、JSON Schema、Protocol Buffers）时，根据它生成你的类型，而不是手工复制。手工复制的类型会产生偏差。
- **无论如何都保留一条薄的接缝。** 一个处理传输关注点的小客户端模块代价很小，并且在关系发生变化时，给了你一个以后引入翻译的地方。
- **固定版本并关注变更日志。** 遵奉于一个带版本的 API 比遵奉于一个不带版本的 API 安全得多。订阅弃用通知。
- **宽容地读取。** 忽略你不使用的字段，使添加性的上游变更不会破坏你（参见[容错读取者](../容错读取者/)）。
- **针对真实的契约进行测试。** 契约测试或录制的响应可以在生产环境之前捕获上游的变更。
- **部分遵奉是正常的。** 在共享的概念上遵奉，拥有上游所没有的概念。让那些自己拥有的概念清晰地分离开来，使没有人会把它们误认为是上游的字段。

## 已知应用

- 构建在大型电商、CRM 或 ERP 平台之上的应用程序通常直接采纳平台的对象模型（订单、账户、商机、物料），因为那些供应商不会为单个客户量身定制他们的模型。
- 与支付网络或税务机关集成的团队通常会遵奉于外部定义的消息格式，因为标准是没有商量余地的。
- Evans 把遵奉描述为当一个团队依赖于一个带有健全模型的大型现成组件时的一种常见的、有时是明智的反应。

## 相关模式

- [防腐层](../防腐层/)：当上游的模型会损害你的模型时的替代方案；你进行翻译而不是遵奉。
- [客户-供应商](../客户-供应商/)：你更希望有的关系，在其中上游为你的需求进行规划；遵奉者是当那不可得时所剩下的选择。
- [开放主机服务](../开放主机服务/)：一个提供干净、稳定的协议的上游会让遵奉安全得多。
- [发布语言](../发布语言/)：遵奉于一种有文档记录的、共享的语言，比遵奉于一个临时的模型风险更低。
- [共享内核](../共享内核/)：两个团队共享一个模型的一部分，并共同修改它；一个遵奉者共享模型，但对它没有发言权。
- [各行其道](../各行其道/)：当集成的价值很低时，完全不进行集成的选项。
- [上下文映射](../上下文映射/)：遵奉者关系被记录的地方。
- [限界上下文](../限界上下文/)：你正在选择借用其语言的那条边界。

## 参考文献与延伸阅读

- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年，第 14 章“Maintaining Model Integrity”。<https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans，*Domain-Driven Design Reference: Definitions and Pattern Summaries*，Domain Language，2015 年。<https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年，第 3 章“Context Maps”。<https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon，*Domain-Driven Design Distilled*，Addison-Wesley，2016 年。
- Vlad Khononov，*Learning Domain-Driven Design*，O'Reilly Media，2021 年，第 4 章“Integrating Bounded Contexts”。<https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- DDD Crew，“Context Mapping”参考资料和速查表。<https://github.com/ddd-crew/context-mapping>
- Microsoft，“Using domain analysis to model microservices”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- Martin Fowler，“BoundedContext”，martinfowler.com，2014 年。<https://martinfowler.com/bliki/BoundedContext.html>
- Wikipedia，“Domain-driven design”。<https://en.wikipedia.org/wiki/Domain-driven_design>
