---
title: 路由单
slug: 路由单
category: enterprise-integration
kind: pattern
summary: 把处理步骤的列表附加到消息本身之上，使每一个步骤完成它的工作，并把消息转发给路由单上指明的下一个步骤。
aliases:
  - 行程单
  - Itinerary
tags:
  - messaging
  - routing
  - integration
  - workflow
related:
  - 流程管理器
  - 动态路由器
  - 接收者列表
  - 基于内容的路由器
  - 管道与过滤器
  - saga-模式
  - 消息历史
  - 信封包装器
---
# 路由单

## 概要

路由单是一份携带在一条消息内部（通常是在它的消息头中）的处理步骤列表。一个路由器在开始时决定这份列表一次；在那之后，每一个步骤完成它的工作，把自己标记为已完成，并把消息发送给路由单上的下一个步骤。没有一个中央协调者注视着消息的旅程：计划随着消息一起旅行。

## 别名

行程单（Itinerary）。例如，MassTransit 把计划好的活动列表称为行程单，把已完成活动的记录称为活动日志。

## 意图

让一条消息经过一个处理步骤的序列，这个序列在你设计系统时是未知的，并且可以因每一条消息而异，同时既不把这个序列硬编码到各个步骤中，也不需要一个必须在整个旅程中始终参与的中央组件。

## 问题

设想一家销售工业零部件的公司的订单接收管道。每一个订单都需要校验和定价。除此之外，要视情况而定：

- 来自新客户的订单需要一次反欺诈筛查。
- 运往国外的订单需要一次出口合规检查，其中有一些还需要一份危险品申报。
- 采用赊账条款的企业客户需要一次信用额度检查；用卡支付的客户则不需要。
- 少数几个大客户希望在仓库看到订单之前生成一份定制的装箱单。

你可以把这构建成一条固定的链，其中每一个步骤都检查订单并决定自己是否适用。这一直行得通，直到你注意到每一个步骤现在都包含着与它自身工作毫无关系的路由逻辑，并且合规团队无法在不碰触反欺诈服务的情况下增加一项新的检查。你也可以用步骤之间的[基于内容的路由器](../基于内容的路由器/)组件把各个步骤串联起来，但那样一来，路由知识就散落在十几个路由器之中，而如果不追踪所有这些路由器，就没有人能回答“这个订单会经过哪些步骤？”

你想要的是，在一个地方，根据你在接收时所拥有的事实，一次性地决定路线，然后让各个步骤保持简单：完成工作，传递下去。

## 背景与制约因素

- **序列因消息而异。** 适用步骤的集合取决于消息内容，而组合的数量会迅速成倍增加。
- **步骤不应当知道彼此。** 一个知道下一步是合规检查的反欺诈筛查无法在另一个流程中复用。
- **路线应当是可见的。** 运维人员和审计人员想要看到，对于任何一条消息，哪些步骤是计划好的，哪些已经运行过了。
- **中央协调是有代价的。** 一个每条消息在每一步之后都要返回的协调者，会增加一跳、一个瓶颈，以及一个需要运维的有状态组件。
- **大多数路线是线性的。** 在许多接收和扩充流程中，步骤是一个接一个运行的，而关于哪些步骤适用的决策可以预先做出。
- **事情会在中途失败。** 一条消息可能会卡在五步中的第三步，必须有人注意到并决定接下来会发生什么。

## 解决方案

在入口点，一个组件为消息计算出行程，并把它作为一份路由单附加上去。每一个处理步骤都被包裹在一小段通用代码之中，它读取路由单，运行步骤，把这个步骤记录为已完成，并把消息转发到下一个步骤的地址。当路由单为空时，最后一个包装器把消息发送到一个最终目的地。

参与者有：

- **路由单构建器**：检查传入的消息，并写下行程。这是唯一一个知道路由规则的地方。
- **路由单**：一份有序的步骤地址列表（队列名称、主题或端点 URI），常常与一份已完成步骤及其结果的日志配对。
- **处理步骤**：转换、校验消息或对它采取行动的普通组件。它们对路由一无所知。
- **路由单路由器**：包裹在每一个步骤外面的通用包装器，它读取路由单并转发消息。对于每一个步骤，它都是同样的代码。
- **最终目的地**：当路由单用尽时消息去往的地方，常常在路由单本身中给出。

这个模式位于两个邻居之间。一条固定的[管道与过滤器](../管道与过滤器/)链在设计时决定路线。一个[流程管理器](../流程管理器/)在运行时，在看到前一个结果之后，从一个持有状态的中央位置决定每一个下一步。一份路由单在运行时决定一次，然后就让开。因为路由单只是消息中的数据，它还天然地给了你一份[消息历史](../消息历史/)：路由单中已完成的部分记录了消息去过哪里。

## 结构

```mermaid
flowchart LR
    In[Incoming order] --> Builder[Slip builder]
    Builder -->|"slip: fraud, credit, pricing"| Fraud[Fraud screen]
    Fraud -->|"slip: credit, pricing"| Credit[Credit check]
    Credit -->|"slip: pricing"| Pricing[Pricing]
    Pricing -->|"slip: empty"| Out[Fulfillment queue]
    Builder -.->|"other order: compliance, pricing"| Compliance[Export compliance]
    Compliance -.-> Pricing
```

路由单构建器给每一个订单附加一份不同的行程。实线路径展示了一个采用赊账条款的国内订单；虚线路径展示了一个用卡支付的国际订单。每一个步骤只看到剩余的路由单，完成它的工作，并转发消息。除了构建器之外，没有任何组件会决定路线，也没有任何步骤会提及另一个步骤。

## 示例

这个示例让步骤代码不包含路由逻辑。一个 `Transport` 接口代表你的队列客户端（Amazon SQS、RabbitMQ、Azure Service Bus，或者任何可以发送到一个具名地址的东西）。

```typescript
interface Transport {
  send(address: string, message: SlipMessage<unknown>): Promise<void>;
  subscribe(address: string, handler: (message: SlipMessage<unknown>) => Promise<void>): void;
}

interface CompletedStep {
  step: string;
  completedAt: string;
  note?: string;
}

interface RoutingSlip {
  itinerary: string[];        // remaining step addresses, in order
  completed: CompletedStep[]; // what has run so far
  finalDestination: string;
  faultAddress: string;
}

interface SlipMessage<T> {
  messageId: string;
  correlationId: string;
  slip: RoutingSlip;
  body: T;
}

interface Order {
  orderId: string;
  customerId: string;
  isNewCustomer: boolean;
  paymentTerms: "card" | "net30";
  shipToCountry: string;
  hazardousSkus: string[];
  lines: { sku: string; quantity: number }[];
  priceCents?: number;
}
```

路由单构建器是唯一一个知道规则的地方。为一个新市场增加一个步骤意味着只编辑这一个函数：

```typescript
const HOME_COUNTRY = "US";

function planItinerary(order: Order): string[] {
  const steps = ["order.validate"];
  if (order.isNewCustomer) steps.push("order.fraud-screen");
  if (order.paymentTerms === "net30") steps.push("order.credit-check");
  if (order.shipToCountry !== HOME_COUNTRY) {
    steps.push("order.export-compliance");
    if (order.hazardousSkus.length > 0) steps.push("order.dangerous-goods");
  }
  steps.push("order.pricing");
  return steps;
}

async function acceptOrder(transport: Transport, order: Order): Promise<void> {
  const itinerary = planItinerary(order);
  const [first, ...rest] = itinerary;
  const message: SlipMessage<Order> = {
    messageId: crypto.randomUUID(),
    correlationId: order.orderId,
    slip: { itinerary: rest, completed: [], finalDestination: "fulfillment.orders", faultAddress: "order.faults" },
    body: order,
  };
  await transport.send(first, message);
}
```

每一个步骤都被同一个通用路由器所包裹。步骤函数接收一个消息体，并返回一个（可能被修改过的）消息体。它永远看不到路由单：

```typescript
type StepResult<T> = { body: T; note?: string };
type Step<T> = (body: T) => Promise<StepResult<T>>;

class StepRejectedError extends Error {
  constructor(public readonly reason: string) {
    super(reason);
    this.name = "StepRejectedError";
  }
}

function runOnSlip<T>(transport: Transport, address: string, step: Step<T>): void {
  transport.subscribe(address, async (raw) => {
    const message = raw as SlipMessage<T>;
    try {
      const { body, note } = await step(message.body);
      const [next, ...remaining] = message.slip.itinerary;
      const forwarded: SlipMessage<T> = {
        ...message,
        messageId: crypto.randomUUID(),
        body,
        slip: {
          ...message.slip,
          itinerary: remaining,
          completed: [...message.slip.completed, { step: address, completedAt: new Date().toISOString(), note }],
        },
      };
      await transport.send(next ?? message.slip.finalDestination, forwarded);
    } catch (error) {
      if (!(error instanceof StepRejectedError)) throw error; // let the transport redeliver transient failures
      await transport.send(message.slip.faultAddress, {
        ...message,
        slip: { ...message.slip, completed: [...message.slip.completed, { step: address, completedAt: new Date().toISOString(), note: error.reason }] },
      });
    }
  });
}
```

现在连接各个步骤变得索然无味，而这正是要点所在：

```typescript
declare const transport: Transport;
declare function creditAvailableCents(customerId: string): Promise<number>;
declare function priceLines(lines: Order["lines"]): Promise<number>;

runOnSlip<Order>(transport, "order.credit-check", async (order) => {
  const available = await creditAvailableCents(order.customerId);
  const estimate = await priceLines(order.lines);
  if (estimate > available) throw new StepRejectedError(`credit limit exceeded by ${estimate - available} cents`);
  return { body: order, note: `credit ok, headroom ${available - estimate} cents` };
});

runOnSlip<Order>(transport, "order.pricing", async (order) => ({
  body: { ...order, priceCents: await priceLines(order.lines) },
}));
```

有三个细节很重要。暂时性的错误会被重新抛出，使传输把消息重新投递给同一个步骤，这意味着步骤必须是[幂等的](https://en.wikipedia.org/wiki/Idempotence)（参见[幂等接收者](../幂等接收者/)）。业务上的拒绝会带着完整的路由单去往一个故障地址，使运维人员可以确切地看到订单走到了哪一步。而已完成列表免费地给了每一个订单一份[审计轨迹](https://en.wikipedia.org/wiki/Audit_trail)。

## 何时使用

- 每一条消息都需要一个不同的、基本上是线性的步骤序列，而你可以在接收时根据消息决定那个序列。
- 你希望处理步骤是可复用的构建块，对它们所参与的流程一无所知。
- 对于那些不需要中央有状态协调者的流程，你想避免使用它。
- 审计人员或运维人员需要从消息本身看到每一条消息的计划路线和进度。
- 新的步骤经常被增加，而你希望这种变化只碰触一个路由函数外加那个新步骤。

## 何时不使用

- 下一步取决于前一步的结果（批准或拒绝、重试或升级）。使用一个[流程管理器](../流程管理器/)，它看到每一个结果并做出决定。
- 步骤应当并行运行。一份路由单是一个序列；对于扇出，使用一个[接收者列表](../接收者列表/)或[分散-聚集](../分散-聚集/)。
- 每一条消息的路线都相同。一条固定的[管道与过滤器](../管道与过滤器/)链更简单。
- 流程需要长时间的等待、计时器或人工审批。这些需要在传输中的消息之外的某个地方保存持久化的状态。
- 好几个团队拥有这些步骤，却无法就一种共享的路由单格式和包装器库达成一致。这个模式依赖于每一个步骤都遵守路由单。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 路由逻辑存在于一个地方，即路由单构建器 | 路线在接收时就固定下来，无法对中间结果做出反应 |
| 步骤保持简单、可复用，并且彼此不知情 | 每一个步骤都必须运行同样的路由单处理包装器 |
| 没有需要扩展、运维或保持可用的中央协调者 | 没有一个地方知道所有传输中的消息在哪里 |
| 消息携带着它自己的计划和历史 | 消息会变大，而路由单消息头成为你的契约的一部分 |
| 很容易为新的情况增加步骤 | 失败处理和补偿分散在各个步骤之中 |

核心矛盾在于去中心化与控制之间。一份路由单去掉了协调者，并让步骤对流程保持无知，这对于吞吐量和复用来说是极好的。代价是，一旦一条消息离开了构建器，就没有人在为它掌舵了。如果一个流程需要沿途做出决策、需要等待，或者需要一个能注意到卡住的消息的明确负责人，你所描述的就是一个流程管理器，而硬要让路由单去做那项工作会带来痛苦。

## 实现要点

- **尽可能把路由单放在消息头中。** 这让路由元数据与业务数据保持分离。一个[信封包装器](../信封包装器/)是它的一个天然归宿。
- **为路由单格式标注版本。** 每一个步骤都依赖于它。从第一天起就增加一个版本字段。
- **当心卡住的消息。** 因为没有协调者追踪进度，所以要在每一个步骤带着关联 ID 发出一个指标或事件，并对那些在截止期限之内还没有到达最终目的地的订单发出告警。
- **谨慎地允许轻度的分支。** 有些实现让一个步骤可以在剩余的路由单中插入额外的步骤（例如，一个增加人工复核的反欺诈筛查）。这很方便，但每一条这样的规则都会把路由逻辑挪回到步骤之中。
- **补偿是可能的。** MassTransit 的路由单（它的“Courier”特性）为每一个已完成的活动记录补偿数据，并在后面的一个活动出错时以相反的顺序运行补偿，这把路由单变成了一个去中心化的 [Saga 模式](../saga-模式/)。
- **把构建器当作一个纯函数来测试。** `planItinerary` 接受一个订单并返回一个列表；表驱动的测试可以廉价地覆盖每一种组合。

## 已知应用

- Apache Camel 提供了一个从一个消息头中读取端点列表的 Routing Slip EIP。
- MassTransit（用于 .NET）用活动、一份活动日志和补偿实现了路由单。
- Spring Integration 支持一个列出消息应当经过的通道的路由单消息头。
- 办公室内部邮件和文件夹上的纸质传阅单，这个模式的名称就来源于此。

## 相关模式

- [流程管理器](../流程管理器/)：集中式的替代方案，在看到前一个结果之后决定每一步。
- [动态路由器](../动态路由器/)：另一种在运行时选择目的地的方式，来自一个从接收者那里学习规则的路由器。
- [接收者列表](../接收者列表/)：把一条消息同时发送到好几个目的地；一份路由单把它一个接一个地发送到好几个目的地。
- [基于内容的路由器](../基于内容的路由器/)：按内容路由一跳；一份路由单预先决定所有的跳。
- [管道与过滤器](../管道与过滤器/)：这个模式的固定路线祖先。
- [Saga 模式](../saga-模式/)：一份为每一个步骤带有补偿数据的路由单，是实现一个编舞式 Saga 的一种方式。
- [消息历史](../消息历史/)：路由单中已完成的部分兼作消息的历史。
- [信封包装器](../信封包装器/)：一个在负载旁边携带路由单的常见位置。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。路由单的原始目录条目。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Routing Slip”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/RoutingTable.html>
- Apache Camel 文档，“Routing Slip”。<https://camel.apache.org/components/latest/eips/routingSlip-eip.html>
- MassTransit 文档，“Routing Slips”。<https://masstransit.io/documentation/concepts/routing-slips>
- Spring Integration 参考文档，“Routing Slip”。<https://docs.spring.io/spring-integration/reference/router/routing-slip.html>
- Hector Garcia-Molina 和 Kenneth Salem，“Sagas”，载于 *Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data*，1987 年。<https://doi.org/10.1145/38713.38742>
- Microsoft，“Saga distributed transactions pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Wikipedia，“Enterprise Integration Patterns”。<https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
