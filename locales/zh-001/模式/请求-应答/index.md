---
title: 请求-应答
slug: 请求-应答
category: enterprise-integration
kind: pattern
summary: 通过在一个通道上发送请求、在一个单独的回复通道上接收回复，在单向的消息传递之上获得一个响应。
aliases:
  - 请求-响应
  - 消息 RPC
  - Request-Response
  - Messaging RPC
tags:
  - messaging
  - integration
  - asynchronous
  - two-way-communication
related:
  - 返回地址
  - 关联标识符
  - 命令消息
  - 文档消息
  - 远程过程调用
  - 异步请求-应答
  - 消息网关
  - 分散-聚集
---
# 请求-应答

## 概要

消息通道是单向的：一个发送者把一条消息放进去，一个接收者把它取出来。请求-应答在它们之上构建了一场双向的对话。请求者在一个请求通道上发送一条请求消息，并在一个回复通道上监听；回复者处理这个请求，并发回一条回复消息。两个配套的模式让它可以大规模地运作：一个[返回地址](../返回地址/)说明把回复发送到哪里，而一个[关联标识符](../关联标识符/)说明这条回复回答的是哪一个请求。

## 别名

请求-响应（Request-Response），即一般性的[请求-响应](https://en.wikipedia.org/wiki/Request%E2%80%93response)消息交换模式。当请求是一个命令、而请求者等待结果时，它常常被称为消息 RPC（Messaging RPC）。

## 意图

当一个应用程序发送一条消息时，让它可以从接收者那里收到一个响应，而又不放弃消息传递的可靠性和解耦。

## 问题

你的结账服务向一个定价服务索要一份最终报价：一个购物车的基础价格、促销、税费和运费。定价服务运行在一个消息代理之后，因为报价的计算代价高昂，而流量是突发的；请求在高峰期排队，在容量空出来时被清空。把购物车作为一条[命令消息](../命令消息/)发送出去很容易。把报价拿回来则不然。

一个消息通道没有返回路径。定价服务没有回到调用者的连接，只有一个它从中读取的队列。好几个结账实例同时发送请求，所以即使定价服务把它的答案发布到了某个地方，每一个实例也只需要收到它自己的答案，并且需要把每一个答案与正确的、正在等待的客户匹配起来。与此同时，有些报价永远也不会回来：定价服务可能会崩溃，请求可能会过期，或者回复可能在客户放弃很久之后才到达。

你可以改用一次同步的 HTTP 调用，但那样你就失去了队列的缓冲、它的投递保证，以及定价服务作为[竞争消费者](../竞争消费者/)进行扩展的能力。你既想要答案，也想要消息传递。

## 背景与制约因素

- **通道是单向的。** 一条消息没有回到它的发送者的固有路径。
- **许多请求者，许多回复者。** 回复必须到达正确的请求者实例，以及它之中正确的、正在等待的调用者。
- **调用者想要一个答案。** 有些调用者会阻塞，直到它到达；另一些则继续前进，并把回复作为一个回调来处理。
- **回复可能迟到，也可能永远不来。** 如果没有一个截止期限，一个请求者会在等待那些不会到来的答案时泄漏内存和线程。
- **失败也必须传回来。** “购物车中包含一个未知的 SKU”是请求者需要的一个答案，而不是某样应当被埋进死信队列的东西。
- **同步调用更简单。** 这里的每一点机制都必须在与一个普通的 HTTP 请求的比较中证明自己的价值。

## 解决方案

使用一对通道：一个用于请求，一个用于回复。请求者发送一条请求消息，然后在回复通道上等待一条回复消息。回复者接收请求，完成工作，并发送回复。

Hohpe 和 Woolf 把请求描述为通常是一条命令消息，而把回复描述为通常是一条携带结果或错误的文档消息。他们还描述了几种常见的变体：

- **消息 RPC**：请求调用一项操作，而回复携带它的返回值或失败。
- **消息查询**：请求索要数据，而回复是一份包含这些数据的文档。
- **通知与确认**：请求是一个通知，而回复只确认收到。

请求者可以用两种方式消费回复。一个同步的请求者会阻塞一个线程，直到回复到达，这很简单，却会占用资源。一个异步的请求者注册一个回调（或者在 TypeScript 中，一个待定的 Promise），然后继续前进；一个单独的消费者接收回复，并完成正确的回调。异步形式的扩展性要好得多，并且天然适合 Node.js。

参与者有：

- **请求者**：发送请求，给它加盖一个返回地址和一个关联标识符，并等待回复。
- **请求通道**：通常是一个由回复者拥有的[点对点通道](../点对点通道/)。
- **回复者**：处理请求，并把回复发送到每一个请求所指明的地址，常常是通过一个[服务激活器](../服务激活器/)。
- **回复通道**：一个由请求者拥有的队列，常常是每个请求者实例一个，或者是一个临时队列。
- **返回地址**和**关联标识符**：让一个共享的回复者能够正确地回答许多请求者的两个消息头。

不要把这个模式与[异步请求-应答](../异步请求-应答/)相混淆，后者是一种 HTTP 技术，其中服务器返回 `202 Accepted` 以及一个由客户端轮询的状态 URL。两者都把请求与它的答案解耦，但那一个是基于 HTTP 的协议，而请求-应答则完全运行在消息通道之上。并且与[远程过程调用](../远程过程调用/)不同，请求者和回复者之间从不持有一条直接的连接。

## 结构

```mermaid
sequenceDiagram
    participant C as Checkout (requestor)
    participant RQ as pricing.requests
    participant P as Pricing (replier)
    participant RP as checkout-7.replies
    C->>RQ: QuoteCart {cart}, replyTo=checkout-7.replies, correlationId=c1
    Note over C: pending[c1] waits with a 3 s deadline
    RQ-->>P: deliver
    P->>P: compute quote
    P->>RP: Quote {total...}, correlationId=c1
    RP-->>C: deliver
    C->>C: resolve pending[c1]
```

结账实例 7 在定价请求队列上发送一个报价请求，指明它自己的回复队列和一个新的关联标识符，并记录一个带有截止期限的待定条目。任何一个定价实例都可以取走这个请求，计算报价，并把它发送到请求所指明的回复队列，同时复制关联标识符。结账服务的回复消费者按关联标识符查找待定条目并完成它。如果截止期限先到了，这个条目就会被移除，而调用者会得到一个超时。

## 示例

请求者维护一个以关联标识符为键的待定请求映射，每一个都有它自己的计时器。实例的回复队列上的一个消费者完成它们。

```typescript
export interface MessageHeaders {
  messageId: string;
  messageType: string;
  replyTo?: string;
  correlationId?: string;
  expiresAt?: string;
}

export interface Message<T = unknown> {
  headers: MessageHeaders;
  body: T;
}

export interface Broker {
  send(queue: string, message: Message): Promise<void>;
  consume(queue: string, handler: (message: Message) => Promise<void>): void;
}

export type Reply<T> =
  | { ok: true; result: T }
  | { ok: false; error: { code: string; message: string } };

export class RequestTimeoutError extends Error {
  constructor(public readonly correlationId: string, timeoutMs: number) {
    super(`No reply for ${correlationId} within ${timeoutMs} ms`);
    this.name = "RequestTimeoutError";
  }
}

export class RemoteError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = "RemoteError";
  }
}

interface Pending {
  resolve: (body: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class Requestor {
  private readonly pending = new Map<string, Pending>();

  constructor(private readonly broker: Broker, private readonly replyQueue: string) {
    broker.consume(replyQueue, async (message) => this.onReply(message));
  }

  request<TReq, TRes>(queue: string, type: string, body: TReq, timeoutMs: number): Promise<TRes> {
    const correlationId = crypto.randomUUID();

    const reply = new Promise<TRes>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(correlationId);
        reject(new RequestTimeoutError(correlationId, timeoutMs));
      }, timeoutMs);
      this.pending.set(correlationId, { resolve: (b) => resolve(b as TRes), reject, timer });
    });

    const message: Message<TReq> = {
      headers: {
        messageId: correlationId,
        messageType: type,
        replyTo: this.replyQueue,
        correlationId,
        expiresAt: new Date(Date.now() + timeoutMs).toISOString(),
      },
      body,
    };
    this.broker.send(queue, message).catch((error: unknown) => {
      const entry = this.pending.get(correlationId);
      if (!entry) return;
      clearTimeout(entry.timer);
      this.pending.delete(correlationId);
      entry.reject(error instanceof Error ? error : new Error(String(error)));
    });

    return reply;
  }

  private async onReply(message: Message): Promise<void> {
    const id = message.headers.correlationId;
    const entry = id ? this.pending.get(id) : undefined;
    if (!id || !entry) return; // late or unknown reply: drop it and count it
    clearTimeout(entry.timer);
    this.pending.delete(id);
    const reply = message.body as Reply<unknown>;
    if (reply.ok) entry.resolve(reply.result);
    else entry.reject(new RemoteError(reply.error.code, reply.error.message));
  }
}
```

回复者是一个普通的服务，被包装起来使每一个请求都恰好得到一条回复，无论成功还是失败，并被发送到请求所要求的地方。

```typescript
export function serveRequests<TReq, TRes>(
  broker: Broker,
  queue: string,
  handle: (body: TReq) => Promise<TRes>,
): void {
  broker.consume(queue, async (request) => {
    const { replyTo, correlationId, expiresAt } = request.headers;
    if (expiresAt && Date.parse(expiresAt) < Date.now()) return; // nobody is waiting anymore

    let reply: Reply<TRes>;
    try {
      reply = { ok: true, result: await handle(request.body as TReq) };
    } catch (error) {
      const code = error instanceof RemoteError ? error.code : "internal";
      reply = { ok: false, error: { code, message: error instanceof Error ? error.message : "unknown" } };
    }

    if (!replyTo) return; // a request without a return address is fire-and-forget
    await broker.send(replyTo, {
      headers: {
        messageId: crypto.randomUUID(),
        messageType: `${request.headers.messageType}.reply`,
        ...(correlationId ? { correlationId } : {}),
      },
      body: reply,
    });
  });
}
```

为购物车报价使用这两方：

```typescript
interface QuoteCart { cartId: string; lines: { sku: string; quantity: number }[]; postalCode: string }
interface Quote { cartId: string; subtotalCents: number; taxCents: number; shippingCents: number; totalCents: number }

declare const broker: Broker;
declare const instanceId: string;
declare function computeQuote(cart: QuoteCart): Promise<Quote>;

// Pricing service
serveRequests<QuoteCart, Quote>(broker, "pricing.requests", computeQuote);

// Checkout service: one reply queue per instance
const requestor = new Requestor(broker, `checkout.${instanceId}.replies`);

async function quoteForCheckout(cart: QuoteCart): Promise<Quote | undefined> {
  try {
    return await requestor.request<QuoteCart, Quote>("pricing.requests", "pricing.QuoteCart.v1", cart, 3_000);
  } catch (error) {
    if (error instanceof RequestTimeoutError) return undefined; // show "calculating..." and retry
    throw error;
  }
}
```

过期消息头让定价服务可以跳过那些已经没有人在等待的请求，这在一次积压之后很重要：如果没有它，定价服务会把它的恢复时间花在为那些早已离开的客户计算数千份报价上。

## 何时使用

- 你需要一个答案，来自一个你出于缓冲、负载均衡或可靠性的原因而通过消息传递来访问的服务。
- 回复者作为一个共享队列上的竞争消费者进行扩展，而你希望请求者不需要知道存在多少个实例。
- 一个编排器，例如一个 [Saga 模式](../saga-模式/) 或[流程管理器](../流程管理器/)，发送命令并且必须得知每一个结果。
- 请求和回复跨越网络或组织的边界，在那里一条直接的连接是不切实际的，但一个代理是共享的。
- 你想把一个请求扇出给好几个回复者并收集答案，就像在[分散-聚集](../分散-聚集/)中那样。

## 何时不使用

- 一次带有超时的同步 HTTP 或 gRPC 调用就足够了。消息 RPC 为了一个你本可以直接获取的答案，增加了一次代理跳转、回复队列以及关联代码。
- 请求者不需要答案。使用一条单向的[命令消息](../命令消息/)或[事件消息](../事件消息/)。
- 操作的运行时间很长（几分钟或几小时）。在内存中持有一个待定的 Promise 那么长时间是很脆弱的；把它建模为一个命令加上一个稍后的事件，或者使用一个持久化的[流程管理器](../流程管理器/)。
- 你在通过 HTTP 向 Web 客户端暴露长时间运行的工作。带有一个状态端点的[异步请求-应答](../异步请求-应答/)更适合浏览器。
- 在一条热路径上，你无法容忍两次代理跳转的延迟。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 具有消息传递的缓冲和投递保证的双向通信 | 比一次直接调用有更多的活动部件：回复队列、关联、计时器 |
| 回复者独立扩展，并且不需要知道请求者 | 两次代理跳转为每一次交换增加了延迟 |
| 请求者和回复者不需要知道彼此的网络位置 | 超时是有歧义的：在调用者放弃之后，请求可能仍会被处理 |
| 错误作为回复传回来，保持了对话 | 待定状态存在于请求者的内存中，并在重启时丢失 |
| 支持比阻塞线程扩展性更好的异步回调 | 比一串同步调用更难追踪和调试 |

核心矛盾在于解耦与简单性之间。请求-应答给了你一个答案，而又不把调用者与回复者在调用那一刻的可用性绑定在一起，但它在消息传递之上重新发明了 HTTP 免费给你的那种远程调用的基本形态。当代理已经证明了它存在的价值（负载均衡、可靠性、编排），而你在它之上增加回复时，它是值得的。当使用代理的唯一理由是把一个同步查询变成异步的时候，它就很少值得了。

## 实现要点

- **总是设置一个截止期限。** 每一个待定的请求都需要一个超时，而请求应当携带一个过期时间，使回复者可以跳过被放弃的工作。
- **把超时当作“未知”，而不是“失败”。** 回复者可能仍会对请求采取行动。让命令成为幂等的，并让调用者可以安全地重试，或者稍后再查询结果。
- **审慎地选择回复通道的范围。** 每个请求者实例一个临时队列是通常的选择。每个请求一个队列很简单，但在大量请求时代价高昂；一个由所有实例共享的回复队列意味着任何一个实例都可能收到本该给另一个实例的回复，所以你需要一个共享的待定请求存储，或者在实例之前增加一个路由步骤。RabbitMQ 的直接回复（direct reply-to）特性完全避免了声明回复队列。
- **对失败也进行回复。** 业务错误和校验失败应当放在回复中。只有无法处理的消息才应当去往一个[死信通道](../死信通道/)。
- **有意地丢弃迟到的回复。** 在一次超时之后，一条带有未知关联标识符的回复是正常的。记录它并计数；一个不断上升的计数意味着你的超时太短，或者回复者太慢。
- **隐藏机制。** 一个[消息网关](../消息网关/)把交换呈现为一个普通的 `async` 函数，就像上面的 `quoteForCheckout` 那样。
- **测试边缘情况。** 模拟一条缺失的回复、一条重复的回复、一条错误回复，以及一条在超时之后才到达的回复。

## 已知应用

- Jakarta Messaging（前身为 JMS）提供了 `JMSReplyTo` 和 `JMSCorrelationID` 消息头、临时队列，以及一个用于同步请求-应答的 `QueueRequestor` 辅助类。
- RabbitMQ 教程中包含一个由回复队列、`reply_to` 以及 `correlation_id` 消息属性构建的远程过程调用示例，并且 RabbitMQ 为同样的目的提供了一个直接回复特性。
- NATS 内置了请求-应答：一个请求携带一个唯一的收件箱主题作为它的回复主题。
- Azure Service Bus 通过 `ReplyTo`、`ReplyToSessionId` 和 `CorrelationId` 消息属性支持请求-应答。
- Spring for Apache Kafka 提供了 `ReplyingKafkaTemplate`，它为 Kafka 记录增加回复主题和关联消息头。

## 相关模式

- [返回地址](../返回地址/)：告诉回复者把回复发送到哪里的请求消息头。
- [关联标识符](../关联标识符/)：告诉请求者它回答的是哪一个请求的回复消息头。
- [命令消息](../命令消息/)：请求的通常形式。
- [文档消息](../文档消息/)：回复的通常形式。
- [远程过程调用](../远程过程调用/)：请求-应答在消息传递之上所模拟的直接的、同步的风格。
- [异步请求-应答](../异步请求-应答/)：目标相似而机制不同的 HTTP 轮询技术。
- [消息网关](../消息网关/)：把交换隐藏在一个普通的方法调用之后。
- [分散-聚集](../分散-聚集/)：把一个请求发送给许多回复者并聚合回复。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Request-Reply”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/RequestReply.html>
- Chris Richardson，*Microservices Patterns*，Manning，2018 年，第 3 章，关于基于消息传递的异步请求/响应。<https://www.manning.com/books/microservices-patterns>
- RabbitMQ，“Remote procedure call (RPC)” 教程（JavaScript）。<https://www.rabbitmq.com/tutorials/tutorial-six-javascript>
- RabbitMQ，“Direct Reply-to”。<https://www.rabbitmq.com/docs/direct-reply-to>
- NATS 文档，“Request-Reply”。<https://docs.nats.io/nats-concepts/core-nats/reqreply>
- Microsoft，“Messages, payloads, and serialization”，Azure Service Bus 文档，包括请求-响应路由属性。<https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-messages-payloads>
- Microsoft，“Asynchronous Request-Reply pattern”，Azure 架构中心。HTTP 中的对应物。<https://learn.microsoft.com/en-us/azure/architecture/patterns/async-request-reply>
- Wikipedia，“Request-response”。<https://en.wikipedia.org/wiki/Request%E2%80%93response>
