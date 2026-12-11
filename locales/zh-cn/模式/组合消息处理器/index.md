---
title: 组合消息处理器
slug: 组合消息处理器
category: enterprise-integration
kind: pattern
summary: 通过把一条组合消息拆分成各个部分、把每一个部分路由到处理它的处理器，并把结果聚合成一条回复，来处理这条组合消息。
aliases:
  - 拆分-路由-聚合
  - Split-Route-Aggregate
tags:
  - messaging
  - routing
  - integration
  - composite
related:
  - 拆分器
  - 聚合器
  - 基于内容的路由器
  - 分散-聚集
  - 路由单
  - 流程管理器
  - api-组合
  - 关联标识符
---
# 组合消息处理器

## 概要

组合消息处理器处理一条由好几个元素组成的消息，其中的每一个元素都需要一种不同的处理。它把消息[拆分器](../拆分器/)成各个部分，通过一个[基于内容的路由器](../基于内容的路由器/)把每一个部分发送给相应的处理器，并把各自的结果[聚合器](../聚合器/)回单条消息。从外部看，它的行为就像一个过滤器：一条消息进来，一条消息出去。

## 别名

拆分-路由-聚合（Split-Route-Aggregate），或者拆分-处理-合并。Hohpe 和 Woolf 把它呈现为一个由三个更简单的模式构建而成的组合模式，而许多集成框架把它记录为一份配方，而不是一个单一的组件。

## 意图

用专门处理每一个元素的系统来处理一条组合消息中的每一个元素，同时把整个操作作为一个带有单一组合结果的单一步骤呈现给集成的其余部分。

## 问题

一家零售商在同一个结账流程中销售三种商品：存放在仓库中的实物商品、诸如软件许可证和电子书之类的数字商品，以及礼品卡。在接受一个订单之前，它必须确认每一行都可以被履约。每一种订单行由一个不同的系统来检查：仓库库存服务、许可证服务器以及礼品卡发行方。每一个都有它自己的 API、延迟和故障模式。

订单服务想要一个答案：“这个订单可以被履约”或者“这些行不能”。它不应当知道存在三个系统，更不用说以正确的方式调用它们了。反过来，各个单独的系统也不应当收到充满了它们不理解的订单行的整个订单。

你可以让订单服务遍历各个订单行并调用每一个系统。这一直行得通，直到第四种商品类型（订阅）出现，直到许可证服务器变慢而结账超时，或者直到另一个团队想在一个不同的流程中进行同样的校验而复制了这个循环。你想要的是把“与每一行的所有者核对它，然后进行汇总”打包成一个可复用的步骤。

## 背景与制约因素

- **一条消息，好几位专家。** 消息的每一个元素都属于一个不同的处理系统。
- **调用者想要一个结果。** 下游逻辑应当处理“经过校验的订单”，而不是一堆零散的行级答案。
- **处理器不应当看到无关的数据。** 把整个订单发送给每一个系统，会把它们与订单格式耦合在一起，并泄漏数据。
- **各个部分可以被并行处理。** 订单行是独立的，所以总延迟应当接近最慢的那次检查，而不是总和。
- **有些部分会失败或者永远不会回复。** 组合结果必须说明哪些行是未知的，而这个步骤必须在一个截止期限之内完成。
- **新的元素类型会出现。** 增加一种应当意味着增加一条路线和一个处理器，而不是重写流程。

## 解决方案

把三个模式组合成一个单元：

1. **拆分器**：把传入的消息拆分成各个部分，每个元素一个，每一个都打上原始消息的[关联标识符](../关联标识符/)、它的位置以及总数。
2. **路由器**：把每一个部分发送给处理它的类型的处理器。这通常是一个以诸如商品种类之类的字段为键的[基于内容的路由器](../基于内容的路由器/)。
3. **处理器**：每一个处理它的部分，并回复到一个共享的结果通道，同时保留关联元数据。
4. **聚合器**：按关联标识符收集结果，判断集合何时完整（所有部分都已回复，或者截止期限已过），并把它们组合成一条传出的消息。

参与者有组合输入消息、拆分器、路由器、专门的处理器、结果通道、聚合器以及组合输出消息。

决定性的特征，也是与[分散-聚集](../分散-聚集/)的区别，在于每一个处理器收到的是什么。在一个组合消息处理器中，每一个处理器得到的是消息的一个不同的部分，按内容来选择。在分散-聚集中，好几个处理器收到同一个请求，并竞相或共同提供答案。还要把它与一个[路由单](../路由单/)进行对比，在后者中一条消息按顺序造访好几个处理器；以及与一个[流程管理器](../流程管理器/)进行对比，后者根据中间结果动态地决定下一步。

## 结构

```mermaid
flowchart LR
    IN[(orders-to-validate)] --> S[[Splitter]]
    S --> R{Content-Based Router}
    R -->|physical| INV[Inventory service]
    R -->|digital| LIC[License server]
    R -->|gift card| GC[Gift card issuer]
    INV --> RES[(line-results)]
    LIC --> RES
    GC --> RES
    RES --> A[[Aggregator]]
    A --> OUT[(validated-orders)]
```

一个订单到达，并被拆分成订单行。路由器把实物商品行发送给库存，把数字商品行发送给许可证服务器，把礼品卡行发送给发行方。每一个处理器都带着订单 ID 和行位置回复到一个公共的结果通道上。聚合器等待，直到订单的每一行都有了一个结果，或者截止期限已过，然后发布一个经过校验的订单。`orders-to-validate` 和 `validated-orders` 之间的一切对订单服务来说都是不可见的。

## 示例

在一个基于代理的系统中，图中的每一个方框都是一个单独的组件，而你会根据[拆分器](../拆分器/)和[聚合器](../聚合器/)各自页面上的示例来构建它。许多团队转而从一个进程内的版本开始，其中各个部分用 Promise 并发地处理，而“通道”就是函数调用。结构是相同的，而以后迁移到队列主要就是接线的工作。这里是那个版本，作为一个可复用的类。

```typescript
export type PartProcessor<P, R> = (part: P, signal: AbortSignal) => Promise<R>;

export interface ComposedOptions<M, P, R, O> {
  split: (message: M) => P[];
  route: (part: P) => string;
  processors: Readonly<Record<string, PartProcessor<P, R>>>;
  onPartFailure: (part: P, error: unknown) => R; // turn a failure into a result, so one bad part cannot sink the rest
  aggregate: (message: M, results: R[]) => O;
  partTimeoutMs: number;
  maxConcurrency: number;
}

export class ComposedMessageProcessor<M, P, R, O> {
  constructor(private readonly options: ComposedOptions<M, P, R, O>) {}

  async process(message: M): Promise<O> {
    const parts = this.options.split(message);
    const results = new Array<R>(parts.length);
    let nextIndex = 0;

    const worker = async (): Promise<void> => {
      while (nextIndex < parts.length) {
        const index = nextIndex++;
        const part = parts[index];
        results[index] = await this.processPart(part);
      }
    };

    const workers = Array.from({ length: Math.min(this.options.maxConcurrency, parts.length) }, worker);
    await Promise.all(workers);
    return this.options.aggregate(message, results); // results keep the original part order
  }

  private async processPart(part: P): Promise<R> {
    const destination = this.options.route(part);
    const processor = this.options.processors[destination];
    if (!processor) return this.options.onPartFailure(part, new Error(`no processor for route "${destination}"`));
    try {
      return await processor(part, AbortSignal.timeout(this.options.partTimeoutMs));
    } catch (error) {
      return this.options.onPartFailure(part, error);
    }
  }
}
```

现在是构建在它之上的订单校验。路由器以商品种类为键，每一个处理器适配一个外部系统，而聚合器决定订单作为一个整体是否可以接受。

```typescript
type ProductKind = "physical" | "digital" | "gift-card";

interface OrderLine { lineId: string; sku: string; kind: ProductKind; quantity: number; amountCents?: number }
interface Order { orderId: string; customerId: string; country: string; lines: OrderLine[] }

interface LineCheck {
  lineId: string;
  status: "available" | "unavailable" | "unknown";
  detail?: string;
  etaDays?: number;
}

interface OrderValidation {
  orderId: string;
  decision: "accept" | "reject" | "review";
  lines: LineCheck[];
}

declare const inventory: { reserveCheck(sku: string, qty: number, country: string, signal: AbortSignal): Promise<{ inStock: boolean; etaDays: number }> };
declare const licenses: { canIssue(sku: string, qty: number, country: string, signal: AbortSignal): Promise<boolean> };
declare const giftCards: { validateDenomination(sku: string, amountCents: number, signal: AbortSignal): Promise<boolean> };

type LinePart = { order: Pick<Order, "orderId" | "country">; line: OrderLine };

const validateOrder = new ComposedMessageProcessor<Order, LinePart, LineCheck, OrderValidation>({
  split: (order) => order.lines.map((line) => ({ order: { orderId: order.orderId, country: order.country }, line })),
  route: ({ line }) => line.kind,
  processors: {
    physical: async ({ order, line }, signal) => {
      const result = await inventory.reserveCheck(line.sku, line.quantity, order.country, signal);
      return { lineId: line.lineId, status: result.inStock ? "available" : "unavailable", etaDays: result.etaDays };
    },
    digital: async ({ order, line }, signal) => ({
      lineId: line.lineId,
      status: (await licenses.canIssue(line.sku, line.quantity, order.country, signal)) ? "available" : "unavailable",
      detail: "license availability depends on country",
    }),
    "gift-card": async ({ line }, signal) => ({
      lineId: line.lineId,
      status: (await giftCards.validateDenomination(line.sku, line.amountCents ?? 0, signal)) ? "available" : "unavailable",
    }),
  },
  onPartFailure: ({ line }, error) => ({ lineId: line.lineId, status: "unknown", detail: String(error) }),
  aggregate: (order, lines) => ({
    orderId: order.orderId,
    lines,
    decision: lines.some((l) => l.status === "unavailable")
      ? "reject"
      : lines.some((l) => l.status === "unknown")
        ? "review"
        : "accept",
  }),
  partTimeoutMs: 1_500,
  maxConcurrency: 8,
});

export async function onOrderSubmitted(order: Order): Promise<OrderValidation> {
  const validation = await validateOrder.process(order);
  if (validation.decision === "review") console.warn("order needs manual review", validation);
  return validation;
}
```

注意处理器永远看不到整个订单，只能看到订单行以及它们所需要的两个字段。未知的结果，无论是来自超时还是一个没有映射的商品种类，都会变成一个显式的“复核”决定，而不是一次崩溃或一次悄无声息的接受。

## 何时使用

- 一条消息包含好几个元素，而不同的元素必须由不同的系统或服务来处理。
- 流程的其余部分应当看到一个组合起来的结果，就好像是一个单一的步骤处理了这条消息。
- 各个元素可以被独立地处理，最好是并行地处理。
- 你预计会出现新的元素类型，并希望通过注册一条路线和一个处理器来增加它们。
- 你想在好几个流程中复用同样的“与每一行的所有者核对它”的逻辑。

## 何时不使用

- 所有元素都去往同一个处理器。一个[拆分器](../拆分器/)加上[竞争消费者](../竞争消费者/)和一个聚合器就足够了；没有什么需要路由的。
- 同一个请求必须去往好几个各自回答它的处理器，例如为了获得相互竞争的价格报价。那是[分散-聚集](../分散-聚集/)。
- 各个处理步骤相互依赖，或者必须按顺序运行。使用一个[路由单](../路由单/)或一个[流程管理器](../流程管理器/)。
- 拆分出的部分永远不需要被重新组合。去掉聚合器，只进行拆分和路由。
- 你在为单个同步 API 响应从好几个服务组装一个读取模型。[API 组合](../api-组合/)是更好的名称，也更合适，无需持久化的聚合状态。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 调用者看到的是一个带有一个结果的单一步骤 | 三个需要构建、部署和监控的活动部件（拆分、路由、聚合） |
| 每一个处理器只收到它所理解的部分 | 总延迟受限于最慢的部分，外加聚合的开销 |
| 各个部分并行运行，彼此的失败相互隔离 | 部分结果必须被显式地表达和处理 |
| 新的元素类型只意味着一条新的路线和一个新的处理器 | 关联、超时和聚合器状态增加了运维的复杂性 |
| 可以在需要同样的组合处理的流程之间复用 | 除非追踪跟随着关联 ID，否则调试要横跨好几个组件 |

核心矛盾在于封装与可见性之间。这个模式的价值在于它把一次扇出和扇入隐藏在一个接口之后，所以调用者看到的是一条消息进、一条消息出。同样的隐藏也让人很容易忘记，一次“校验订单”的调用依赖于三个系统，其中每一个都可能很慢或者停机。即使你在接口中隐藏了各个部分，也要在你的可观测性中暴露它们：给每一个部分打上父关联 ID，跨越拆分进行追踪，并让“部分”成为一个调用者必须处理的显式结果。

## 实现要点

- **决定是进程内的还是分布式的。** 上面的进程内版本简单而快速，但它的状态在调用期间存在于内存中。基于代理的版本可以在重启之后存活，并可以独立地扩展处理器，代价是持久化的聚合器状态和关联方面的管道工作。
- **让结果的顺序保持确定性。** 把每一个结果存储在它的部分的索引处，或者在聚合器中按序列号排序，使输出不依赖于哪一个处理器先完成。
- **把失败变成结果。** 一个失败或超时的部分应当产生一个有类型的“未知”结果，使聚合器仍然可以完成，而调用者可以做出决定。从一个部分中抛出异常不应当丢弃其他部分。
- **限制并发。** 一个有 400 行的订单绝不能同时打开 400 个到库存服务的连接。出于这个原因，示例使用了一个小的工作者池。
- **把未知的类型路由到某个可见的地方。** 一个没有匹配的处理器的元素应当产生一个显式的失败结果，或者去往一个[无效消息通道](../无效消息通道/)，而绝不能消失。
- **分别测试这三个部分。** 拆分、路由和聚合各自都是作用于普通数据的纯函数。直接测试它们，然后用会失败、挂起和成功的伪造处理器来测试组合。

## 已知应用

- Apache Camel 记录了组合消息处理器，并用它的 `split` 处理器加上一个从被处理的各个部分构建组合响应的聚合策略来实现它。
- Spring Integration 的流程常常组合一个拆分器、一个路由器和一个聚合器，依靠拆分器所应用的序列消息头进行关联。
- AWS Step Functions 的 Map 状态，在迭代内部使用一个 Choice 状态，以工作流的形式实现了同样的拆分-路由-聚合形态，所有迭代的结果被收集到一个数组中。
- Hohpe 和 Woolf 在他们的订单处理示例中使用了它，其中每一个订单条目都由负责那种条目类型的库存系统进行校验。

## 相关模式

- [拆分器](../拆分器/)：第一个阶段；把消息拆分成各个部分。
- [基于内容的路由器](../基于内容的路由器/)：中间的阶段；把每一个部分发送给它的处理器。
- [聚合器](../聚合器/)：最后的阶段；把结果重新组装成一条消息。
- [分散-聚集](../分散-聚集/)：把同一条消息发送给好几个处理器，而不是把不同的部分发送给不同的处理器。
- [路由单](../路由单/)：按顺序通过好几个步骤处理一条消息。
- [流程管理器](../流程管理器/)：协调那些下一步依赖于之前结果的多步骤流程。
- [API 组合](../api-组合/)：同步的、查询一侧的近亲，用于从好几个服务构建一个 API 响应。
- [关联标识符](../关联标识符/)：把每一个部分和结果与原始消息联系回去。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。“Composed Message Processor”模式。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Composed Message Processor”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/DistributionAggregate.html>
- Gregor Hohpe 和 Bobby Woolf，“Splitter”，Enterprise Integration Patterns 网站。这个模式所基于的订单示例。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/Sequencer.html>
- Apache Camel 文档，“Composed Message Processor”。<https://camel.apache.org/components/latest/eips/composed-message-processor.html>
- Spring Integration 参考文档，“Splitter” 和 “Aggregator”。<https://docs.spring.io/spring-integration/reference/splitter.html>
- AWS 文档，“Map workflow state”，AWS Step Functions 开发人员指南。<https://docs.aws.amazon.com/step-functions/latest/dg/state-map.html>
- Chris Richardson，“Pattern: API Composition”，microservices.io。<https://microservices.io/patterns/data/api-composition.html>
- Claus Ibsen 和 Jonathan Anstey，*Camel in Action*，第 2 版，Manning，2018 年。<https://www.manning.com/books/camel-in-action-second-edition>
