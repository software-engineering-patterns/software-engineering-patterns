---
title: 分散-聚集
slug: 分散-聚集
category: enterprise-integration
kind: pattern
summary: 把同一个请求并行地发送给好几个接收者，然后收集它们的回复，并把它们组合成单个响应。
aliases:
  - 扇出/扇入
  - 广播-聚合
  - Fan-out/Fan-in
  - Broadcast-Aggregate
tags:
  - messaging
  - integration
  - parallelism
  - fan-out
related:
  - 接收者列表
  - 聚合器
  - 发布-订阅通道
  - 组合消息处理器
  - 对冲请求
  - api-组合
  - 分叉-合并
  - 关联标识符
---
# 分散-聚集

## 概要

分散-聚集把一个请求同时发送给好几个接收者，等待它们的回复，并把它们组合成一个答案。“分散”那一半是一个[接收者列表](../接收者列表/)或一个[发布-订阅通道](../发布-订阅通道/)；“聚集”那一半是一个[聚合器](../聚合器/)。它是“从每一家承运商获取报价并显示最便宜的”、“询问每一个分片并合并结果”以及“致电每一家银行并挑选最好的利率”背后的模式。

## 别名

扇出/扇入（Fan-out/Fan-in，Azure Durable Functions 以及许多工作流引擎所使用的名称）、广播-聚合（Broadcast-Aggregate）。Hohpe 和 Woolf 把两种变体分别称为分发（distribution）和拍卖（auction）。

## 意图

从一组独立的响应者那里获得最好的或最完整的答案，所用的时间大致相当于你愿意等待的最慢的那个响应者，并把它作为单个响应呈现给调用者。

## 问题

你的结账页面显示配送选项。运费来自四家承运商，每一家都有它自己的 API：一家快速而可靠，一家在周一很慢，一家偶尔会超时，而一家区域性承运商只服务于部分邮政编码。客户应当在一秒钟之内看到最便宜和最快的选项，而不必等待那家今天状态不佳的承运商。

一家接一家地调用承运商会把它们的延迟累加起来：300 + 450 + 900 + 200 毫秒几乎就是两秒，而一次超时会让情况更糟。只调用你最喜欢的那家承运商则会白白错失省钱的机会。你需要同时询问它们所有人，决定等待多久，并挑选或合并那些返回的答案，把迟到或缺失的答案当作一种正常的结果，而不是一个错误。

同样的形态出现在查询各家银行的贷款经纪人、查询各家航空公司的航班搜索、查询各个索引分片的搜索引擎，以及从供应商那里收集出价的定价引擎之中。在每一种情况下，请求都是相同的，响应者都是独立的，而答案取决于它们中好几个的回复。

## 背景与制约因素

- **响应者是独立的，并且并行运行。** 总延迟应当接近于被等待的最慢的那个响应，而不是总和。
- **响应者在速度和可靠性上各不相同。** 等待最慢的那一个意味着你的[尾部延迟](https://en.wikipedia.org/wiki/Tail_latency)就是它们之中最糟糕的那个。
- **并不是每一条回复都是必需的。** 常常四个报价中有三个就足以挑选出一个好的价格。
- **接收者的集合可能是已知的，也可能是开放的。** 有时由你选择承运商；有时任何感兴趣的供应商都可以出价。
- **回复必须被关联起来。** 在一个基于消息的系统中，来自许多请求的回复共享一个通道，必须与正确的请求匹配起来。
- **成本随着扇出而增长。** 每一个请求都会倍增为 N 次调用、N 份账单，以及共享基础设施上 N 倍的负载。

## 解决方案

把工作分为一个分散阶段和一个聚集阶段，由一个关联标识符和一项完成策略连接起来。

1. **分散。** 给请求分配一个[关联标识符](../关联标识符/)，并把它发送给每一个接收者。有两种变体：
   - **分发**：一个[接收者列表](../接收者列表/)把请求发送给一个已知的、选定的接收者集合。由你控制询问谁，并且知道要期待多少条回复。
   - **拍卖**：一个[发布-订阅通道](../发布-订阅通道/)把请求广播给任何订阅了的人。接收者可以在不修改请求者的情况下加入，但你不再知道要期待多少条回复。
2. **回复。** 每一个接收者都回答到一个共享的回复通道（一个[返回地址](../返回地址/)），并复制关联标识符。
3. **聚集。** 一个[聚合器](../聚合器/)按关联标识符收集回复，并使用一项完成策略来决定它何时已经足够：等待全部、一个截止期限、首个可以接受的回复，或者一个带有对足够好的回复提前释放的截止期限。
4. **组合。** 聚合器选择最好的回复、合并它们，或者把它们全部返回，并向原始请求者发送一个响应。

参与者有请求者、分散机制、接收者、回复通道、带有其完成策略和组合函数的聚合器，以及最终的响应。

分散-聚集很容易与三个邻居相混淆。一个[组合消息处理器](../组合消息处理器/)把一条消息的*不同部分*发送给不同的处理器，而分散-聚集把*同一个请求*发送给好几个处理器。[对冲请求](../对冲请求/)把同一个请求发送给同一个服务的多个副本并采用第一个答案，纯粹是为了缩短延迟，而分散-聚集询问的是那些给出不同答案的响应者，并对它们进行比较。[API 组合](../api-组合/)用不同的查询调用好几个服务来组装一个响应，这更接近于一个组合消息处理器，而不是一次报价拍卖。

## 结构

```mermaid
sequenceDiagram
    participant C as Checkout
    participant SG as Scatter-Gather
    participant A as Carrier A
    participant B as Carrier B
    participant D as Carrier C
    C->>SG: rate request (correlation 9f3)
    par scatter
        SG->>A: quote 9f3
        SG->>B: quote 9f3
        SG->>D: quote 9f3
    end
    A-->>SG: 12.40 USD, 3 days
    D-->>SG: 9.95 USD, 5 days
    Note over SG: deadline reached, B still pending
    SG->>B: cancel
    SG-->>C: best options from A and C
```

结账服务发送一个运费请求。分散-聚集把它并行地发送给三家承运商。两家在截止期限之内作出了回答；第三家仍然悬而未决，所以它的请求被取消，而它的缺席被记录下来。聚集步骤返回它所拥有的、经过排序的选项。结账服务从不与单独的承运商打交道。

## 示例

这是一个请求期间的分散-聚集，是服务代码中最常见的形式：请求者会等待，所以聚集状态在调用期间存在于内存中。这个函数支持一个硬性截止期限、一个最少回复数，以及一个可选的、会提前释放的“足够好”测试。

```typescript
export interface Responder<Q, A> {
  name: string;
  ask(request: Q, signal: AbortSignal): Promise<A>;
}

export interface GatherPolicy<A> {
  deadlineMs: number;
  minReplies: number;                   // fewer than this at the deadline counts as failure
  goodEnough?: (reply: A) => boolean;   // release early when a reply is this good
}

export interface Gathered<A> {
  replies: { responder: string; reply: A; elapsedMs: number }[];
  failed: { responder: string; reason: string }[];
  timedOut: string[];
}

export class NotEnoughRepliesError extends Error {
  constructor(public readonly gathered: Gathered<unknown>, needed: number) {
    super(`only ${gathered.replies.length} of ${needed} required replies arrived`);
    this.name = "NotEnoughRepliesError";
  }
}

export function scatterGather<Q, A>(
  request: Q,
  responders: readonly Responder<Q, A>[],
  policy: GatherPolicy<A>,
): Promise<Gathered<A>> {
  const controller = new AbortController();
  const started = performance.now();
  const gathered: Gathered<A> = { replies: [], failed: [], timedOut: [] };
  const pending = new Set(responders.map((r) => r.name));

  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      gathered.timedOut = [...pending];
      controller.abort(); // cancel whatever is still in flight
      if (gathered.replies.length >= policy.minReplies) resolve(gathered);
      else reject(new NotEnoughRepliesError(gathered, policy.minReplies));
    };
    const timer = setTimeout(finish, policy.deadlineMs);

    for (const responder of responders) {
      responder
        .ask(request, controller.signal)
        .then((reply) => {
          if (settled) return;
          gathered.replies.push({ responder: responder.name, reply, elapsedMs: performance.now() - started });
          if (policy.goodEnough?.(reply)) finish();
        })
        .catch((error: unknown) => {
          if (!settled) gathered.failed.push({ responder: responder.name, reason: String(error) });
        })
        .finally(() => {
          pending.delete(responder.name);
          if (pending.size === 0) finish();
        });
    }
  });
}
```

配送运费的用例。先对承运商进行过滤（分发变体：由你选择询问谁），然后以一个 800 毫秒的截止期限并行地询问它们。一个免运费的报价已经足够好，可以停止等待。

```typescript
interface RateRequest {
  correlationId: string;
  originPostalCode: string;
  destinationPostalCode: string;
  destinationCountry: string;
  weightGrams: number;
}

interface RateQuote {
  carrier: string;
  service: string;
  priceCents: number;
  currency: "USD";
  transitDays: number;
}

interface CarrierClient extends Responder<RateRequest, RateQuote[]> {
  serves(request: RateRequest): boolean;
}

declare const carriers: CarrierClient[];

export async function shippingOptions(request: RateRequest): Promise<RateQuote[]> {
  const eligible = carriers.filter((c) => c.serves(request));

  try {
    const gathered = await scatterGather(request, eligible, {
      deadlineMs: 800,
      minReplies: 1,
      goodEnough: (quotes) => quotes.some((q) => q.priceCents === 0 && q.transitDays <= 3),
    });

    if (gathered.timedOut.length > 0 || gathered.failed.length > 0) {
      console.info("partial carrier response", {
        correlationId: request.correlationId,
        timedOut: gathered.timedOut,
        failed: gathered.failed.map((f) => f.responder),
      });
    }

    return gathered.replies
      .flatMap((r) => r.reply)
      .sort((a, b) => a.priceCents - b.priceCents || a.transitDays - b.transitDays)
      .slice(0, 5);
  } catch (error) {
    if (error instanceof NotEnoughRepliesError) {
      return [{ carrier: "house", service: "standard", priceCents: 899, currency: "USD", transitDays: 7 }]; // flat-rate fallback
    }
    throw error;
  }
}
```

那些重要的细节：一旦答案已经确定，中止信号会取消仍在进行中的承运商调用，使你不必继续为没有人会读取的工作付费；超时的承运商与失败的承运商被分开报告，因为“慢”和“坏了”需要不同的修复；而当没有任何人及时回答时，调用者有一个[回退](../回退/)。

在一个异步的、基于消息的版本中，同样的步骤会变成基础设施：请求者带着一个关联 ID 和一个回复通道发布请求，一个接收者列表或主题把它扇出，而一个持久化的聚合器（参见[聚合器](../聚合器/)的示例）收集回复，并用一个计时器而不是 `setTimeout` 来执行截止期限。

## 何时使用

- 好几个独立的响应者各自都可以回答同一个请求，而最好的答案取决于对它们的回复进行比较或合并。
- 你想要相互竞争的报价、出价或报盘：配送运费、贷款利率、供应商价格、广告出价。
- 数据被分区到各个分片或区域，而一次查询必须询问每一个并合并结果。
- 你希望总延迟跟随被等待的最慢的那个响应者，而不是所有响应者的总和。
- 你可以定义“足够多的回复”意味着什么：全部、一个最少数量、一个截止期限，或者一个足够好的答案。

## 何时不使用

- 你只需要一个答案，而任何一个副本都可以给出它。发送给一个，或者如果尾部延迟是问题所在，就使用[对冲请求](../对冲请求/)。
- 每一个响应者需要消息的一个不同部分。那是一个[组合消息处理器](../组合消息处理器/)。
- 各个步骤依赖于彼此的结果，所以它们无法并行运行。使用一个顺序流程、一个[路由单](../路由单/)或一个[流程管理器](../流程管理器/)。
- 响应者代价高昂或受到速率限制，而扇出会让成本倍增到超出更好的答案所值的程度。询问一个更小、更聪明的子集。
- 你需要跨越响应者的原子性的、全有或全无的结果。分散-聚集收集的是答案；它不协调提交。那是一个 [Saga 模式](../saga-模式/) 或一个事务协议的工作。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 延迟接近于被等待的最慢的响应者，而不是总和 | 扇出会让负载和成本按接收者的数量倍增 |
| 通过比较好几个来源获得更好的答案 | 整体的尾部延迟至少是被等待的最差的响应者 |
| 借助截止期限和最少数量容忍缓慢或失败的响应者 | 部分结果是常态，每一个调用者都必须处理它们 |
| 分发变体给予控制；拍卖变体给予开放性 | 拍卖变体无法知道要期待多少条回复 |
| 请求者看到的是一个请求和一个响应 | 关联、取消和聚合状态增加了复杂性 |

核心矛盾在于完整性与延迟之间，而扇出让它变得更加尖锐。如果十个响应者中的每一个都有百分之一的时间很慢，等待全部十个就意味着大约每十个请求中就有一个很慢，这是 Dean 和 Barroso 在“The Tail at Scale”中有力地阐述的一个观点。你询问的响应者越多，你就越有可能在等待某个人。所以要预先决定答案值多少：根据用户的耐心设定一个截止期限，根据业务对一个有用答案的定义设定一个最少数量，并接受最好的报价偶尔会因为来得太迟而不被计入。

## 实现要点

- **始终设置一个截止期限。** 一个没有截止期限的分散-聚集会永远继承每一个响应者最糟糕的延迟。把它与每次调用的[超时](../超时/)和取消结合起来，使被放弃的调用不再消耗资源。
- **显式地报告部分结果。** 在答案旁边返回哪些响应者超时了或失败了。按响应者监控这些比率；一家有 30% 的时间都超时的承运商是一个需要与供应商对话的问题，而不是一个调优问题。
- **为扇出设定上限。** 在分散之前对接收者进行过滤（只选择服务于目的地的承运商），并在接收者列表可能很大时限制并发。
- **保护响应者。** 一个分散到五个服务的热门页面会把一个用户请求变成五个后端请求。为可重复的请求增加缓存，并为每一个响应者增加一个[断路器](../断路器/)，使一个已经失效的响应者被跳过，而不是被等待。
- **在异步版本中进行关联。** 共享通道上的回复必须携带关联 ID，而聚合器必须忽略那些针对已经完成的请求的回复。
- **拍卖变体：为未知的数量做好计划。** 使用发布-订阅进行分散时，你无法等待“全部”，所以要使用一个截止期限或一条“首个足够好的”规则。
- **用可控的伪造对象进行测试。** 那些在一段可配置的延迟之后回复、失败或者永远不回复的响应者，会让完成逻辑的每一个分支都变得可以测试。

## 已知应用

- Spring Integration 的 `ScatterGatherHandler` 把一个发布-订阅通道（拍卖）或接收者列表路由器（分发）与一个聚合处理器结合起来。
- Apache Camel 把分散-聚集记录为它的接收者列表或多播与一个聚合策略的组合。
- MuleSoft 的 Scatter-Gather 路由器把一条消息并发地发送到好几条路线，并把它们的结果收集到单条消息中。
- AWS Step Functions 的 Parallel 状态并发地运行固定的分支，并输出一个由它们的结果组成的数组；Azure Durable Functions 把同样的思想记录为扇出/扇入模式。
- 分布式搜索引擎把一个查询发送给每一个分片，并合并每个分片的最优结果，这正是 Dean 和 Barroso 在“The Tail at Scale”中所分析的形态。

## 相关模式

- [接收者列表](../接收者列表/)：分发变体中的分散那一半。
- [发布-订阅通道](../发布-订阅通道/)：拍卖变体中的分散那一半。
- [聚合器](../聚合器/)：聚集那一半；提供完整性和组合规则。
- [组合消息处理器](../组合消息处理器/)：拆分一条消息，并把不同的部分发送给不同的处理器。
- [对冲请求](../对冲请求/)：把一个请求复制给等价的副本并保留第一个回复，以缩短尾部延迟。
- [API 组合](../api-组合/)：把对不同服务的不同查询同步地组合成一个响应。
- [分叉-合并](../分叉-合并/)：扇出和扇入在进程内的、面向计算的祖先。
- [关联标识符](../关联标识符/)：在异步实现中把回复与它们的请求匹配起来。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。“Scatter-Gather”模式以及贷款经纪人示例。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Scatter-Gather”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/BroadcastAggregate.html>
- Gregor Hohpe 和 Bobby Woolf，“Composed Messaging Example”（贷款经纪人），Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/ComposedMessagingExample.html>
- Jeffrey Dean 和 Luiz André Barroso，“The Tail at Scale”，*Communications of the ACM* 56(2)，2013 年。<https://doi.org/10.1145/2408776.2408794>
- Spring Integration 参考文档，“Scatter-Gather”。<https://docs.spring.io/spring-integration/reference/scatter-gather.html>
- Apache Camel 文档，“Scatter-Gather”。<https://camel.apache.org/components/latest/eips/scatter-gather.html>
- MuleSoft 文档，“Scatter-Gather Router”。<https://docs.mulesoft.com/mule-runtime/latest/scatter-gather-concept>
- AWS 文档，“Parallel workflow state”，AWS Step Functions 开发人员指南。<https://docs.aws.amazon.com/step-functions/latest/dg/state-parallel.html>
- Microsoft，“What are Durable Functions?”（扇出/扇入模式），Microsoft Learn。<https://learn.microsoft.com/en-us/azure/durable-task/durable-functions/durable-functions-overview>
