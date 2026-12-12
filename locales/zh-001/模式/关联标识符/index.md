---
title: 关联标识符
slug: 关联标识符
category: enterprise-integration
kind: pattern
summary: 每一条回复或后续消息都携带着一个标识符，把它与它所属的请求或对话联系在一起，使接收者可以把它们匹配起来。
aliases:
  - 关联 ID
  - Correlation ID
tags:
  - messaging
  - integration
  - request-reply
  - observability
related:
  - 请求-应答
  - 返回地址
  - 聚合器
  - 流程管理器
  - saga-模式
  - 消息序列
  - 幂等键
  - 分布式追踪
---
# 关联标识符

## 概要

关联标识符是一个携带在消息头中的值，它说明这条消息属于哪一条更早的消息，或者属于哪一场更大的对话。在它的经典形式中，请求者给每一个请求一个唯一的标识符，而回复者把它复制到回复中，使请求者可以分辨哪一条回复回答的是哪一个请求。同样的思想可以扩展到把一次业务交易中的每一条消息都联系在一起，这让漫长的异步流程变得可以处理，也可以调试。

## 别名

关联 ID（Correlation ID）。消息 API 直接为它命名：Jakarta Messaging 中的 `JMSCorrelationID`、高级消息队列协议（AMQP）中的 `correlation-id`、Azure Service Bus 中的 `CorrelationId`。

## 意图

让一个已经发送了许多请求的请求者，可以把每一条回复与它所回答的请求匹配起来，并且更一般地，让任何接收者都可以把一条消息与它所属的对话联系起来。

## 问题

你的结账服务按照[请求-应答](../请求-应答/)，通过一个消息代理向一个定价服务发送报价请求。在高峰期，单个结账实例有 300 个正在进行中的报价请求，对应 300 位不同的购物者。回复按照定价服务完成它们的任意顺序到达实例的回复队列，而这并不是它们被发送的顺序：一个有四十件商品的购物车比一个只有一件商品的购物车需要更长的时间。有些请求超时了，而它们的回复迟迟才出现。有少数回复是重复的，因为在一个定价实例中途崩溃之后，代理重新投递了一个请求。

每一条回复都说“合计：258.00”。这是给哪一位购物者的？如果回复中没有某样指回请求的东西，结账实例就无从知晓。

这个问题超出了回复的范围。一个订单要经过结账、支付、库存和发货，在几分钟内产生十几条消息。当一位客户打电话来说订单卡住了时，客服要在五个服务的日志中进行搜索。如果那个流程中的每一条消息上都没有一个共享的标识符，就没有办法把整个经过拼凑起来。

## 背景与制约因素

- **回复会乱序到达。** 回复者并行地、以不同的速度工作，所以到达的顺序说明不了任何问题。
- **许多对话共享一个通道。** 一个回复队列或事件流同时承载着许多请求的消息。
- **请求者必须进行清理。** 一个针对已经超时的请求的回复必须被识别出来并丢弃，而不能被误认为是另一个请求的答案。
- **对话跨越许多跳。** 一次业务交易可能涉及许多消息和服务，其中的每一个都需要知道它服务于哪一次交易。
- **标识符必须足够唯一。** 两个具有相同标识符的请求会让一位购物者看到另一位购物者的报价。
- **调试异步流程是困难的。** 没有可以跟踪的调用栈，消息中的标识符就是唯一可以拉动的线头。

## 解决方案

给每一个请求一个唯一的标识符。回复者把那个标识符复制到回复上的一个关联标识符消息头中。当一条回复到达时，请求者按照关联标识符查找未完成的请求并完成它。

Hohpe 和 Woolf 描述了这个值的两种常见选择。回复者可以把请求自己的消息标识符复制到回复的关联标识符中，或者请求者可以在请求上设置一个显式的关联标识符，由回复者原样复制过去。当一个业务键（例如一个订单号）能够自然地标识这场对话时，这个值也可以是那个业务键。Chris Richardson 的 *Microservices Patterns* 为微服务之间的异步请求/响应描述了同样的机制：命令消息携带一个消息标识符和一个回复通道，而回复的关联标识符持有请求的消息标识符。

在简单的回复之外，一个关联标识符可以贯穿一整场对话。在处理一条消息时所产生的每一条消息都复制传入的关联标识符，所以业务交易中的所有消息都共享它。许多团队还会增加一个因果标识符：直接导致这条消息的那条消息的消息标识符。它们合在一起，既给了你分组（订单 1042 的所有东西），也给了你链条（这次发货之所以被预订，是因为那次付款）。

参与者有：

- **请求者或发起者**：分配标识符，并以它为键记住未完成的请求或对话。
- **消息**：携带它自己唯一的消息标识符，并且当它与一条更早的消息有关时，携带一个关联标识符。
- **回复者或处理器**：把标识符复制到回复中，或者复制到它因此而发送的任何消息中。
- **关联器**：按照关联标识符查找状态的代码：一个待定请求映射、一个[聚合器](../聚合器/)、一个[流程管理器](../流程管理器/)，或者一个 [Saga 模式](../saga-模式/) 实例。

把相邻的概念区分开来。一个消息标识符对一条消息是唯一的；一个关联标识符把消息联系起来。一个[幂等键](../幂等键/)标识一项逻辑操作，使重复可以被检测出来，而不是标识一场对话。一个[消息序列](../消息序列/)使用一个标识符加上一个位置，来重新组装一条大消息的各个部分。[分布式追踪](../分布式追踪/)中的追踪标识符为了可观测性而关联技术性的跨度；一个关联标识符是应用程序自身消息契约的一部分，并驱动行为。

## 结构

```mermaid
sequenceDiagram
    participant C as Checkout
    participant P as Pricing
    C->>P: request A (messageId=a1)
    C->>P: request B (messageId=b2)
    P-->>C: reply (correlationId=b2)
    Note over C: pending[b2] resolved for shopper B
    P-->>C: reply (correlationId=a1)
    Note over C: pending[a1] resolved for shopper A
    P-->>C: duplicate reply (correlationId=a1)
    Note over C: no pending[a1]: drop and count
```

结账服务发送了两个请求，并以各自的消息标识符为键记录它们。定价服务先回复 B，把 `b2` 复制到关联标识符中，而结账服务完成了正确的那位购物者的请求。对 A 的回复接着到达并完成了 A。一条对 A 的重复回复找不到任何待定的东西，所以结账服务丢弃它，而不是错误地应用它。

## 示例

回复者一方的代码很少需要多于一条规则：复制标识符。这个辅助函数根据正在处理的消息构建传出的消息头，使每一个处理器都一致地传播关联。

```typescript
export interface MessageHeaders {
  messageId: string;      // unique to this message
  correlationId: string;  // shared by the whole conversation
  causationId?: string;   // the message that caused this one
  messageType: string;
  replyTo?: string;
}

export interface Message<T = unknown> {
  headers: MessageHeaders;
  body: T;
}

export interface Broker {
  send(channel: string, message: Message): Promise<void>;
  consume(channel: string, handler: (message: Message) => Promise<void>): void;
}

// Start a new conversation, for example when an HTTP request creates an order.
export function newConversation(messageType: string, correlationId?: string): MessageHeaders {
  const messageId = crypto.randomUUID();
  return { messageId, correlationId: correlationId ?? messageId, messageType };
}

// Continue a conversation: same correlation, new message, causation points at the parent.
export function followUp(parent: MessageHeaders, messageType: string): MessageHeaders {
  return {
    messageId: crypto.randomUUID(),
    correlationId: parent.correlationId,
    causationId: parent.messageId,
    messageType,
  };
}

// Reply to a request: correlate on the request's message id.
export function replyTo(request: MessageHeaders, messageType: string): MessageHeaders {
  return {
    messageId: crypto.randomUUID(),
    correlationId: request.messageId,
    causationId: request.messageId,
    messageType,
  };
}
```

一个支付处理器延续订单对话。它在每一行日志中都记录关联标识符，并把它传递给下一条消息。

```typescript
interface PaymentRequested { orderId: string; amountCents: number; currency: string }
interface PaymentCaptured { orderId: string; paymentId: string; amountCents: number }

interface Logger {
  info(message: string, fields: Record<string, unknown>): void;
}

declare const broker: Broker;
declare const log: Logger;
declare function capture(orderId: string, amountCents: number, currency: string): Promise<string>;

broker.consume("payments.commands", async (message) => {
  const fields = {
    correlationId: message.headers.correlationId,
    causationId: message.headers.causationId,
    messageId: message.headers.messageId,
  };
  const request = message.body as PaymentRequested;
  log.info("capturing payment", { ...fields, orderId: request.orderId });

  const paymentId = await capture(request.orderId, request.amountCents, request.currency);

  const captured: Message<PaymentCaptured> = {
    headers: followUp(message.headers, "payments.PaymentCaptured.v1"),
    body: { orderId: request.orderId, paymentId, amountCents: request.amountCents },
  };
  await broker.send("payments.events", captured);
  log.info("payment captured", { ...fields, paymentId });
});
```

一个编排器基于一个业务键进行关联。这里订单号就是关联标识符，所以每一条传入的消息都可以被路由到正确的 Saga 实例，而无需任何查找表。

```typescript
type OrderSagaState = "awaiting-payment" | "awaiting-stock" | "completed" | "canceled";

interface SagaStore {
  load(correlationId: string): Promise<{ state: OrderSagaState } | undefined>;
  save(correlationId: string, state: OrderSagaState): Promise<void>;
}

declare const sagas: SagaStore;

// Placing an order starts a conversation whose correlation id is the order number.
const start: Message<PaymentRequested> = {
  headers: newConversation("payments.RequestPayment.v1", "ord-1042"),
  body: { orderId: "ord-1042", amountCents: 25_800, currency: "USD" },
};
await sagas.save("ord-1042", "awaiting-payment");
await broker.send("payments.commands", start);

broker.consume("orders.saga-inbox", async (message) => {
  const saga = await sagas.load(message.headers.correlationId);
  if (!saga) {
    log.info("no saga for message; dropping", { correlationId: message.headers.correlationId });
    return;
  }
  if (message.headers.messageType === "payments.PaymentCaptured.v1" && saga.state === "awaiting-payment") {
    await sagas.save(message.headers.correlationId, "awaiting-stock");
    await broker.send("inventory.commands", {
      headers: followUp(message.headers, "inventory.ReserveStock.v1"),
      body: { orderId: message.headers.correlationId },
    });
  }
});
```

现在在日志中搜索 `ord-1042`，就能返回那个订单跨越各个服务的每一个步骤，而因果标识符则重建出确切的链条。[请求-应答](../请求-应答/)示例中的待定请求映射是另一种常见的关联器：它遵循回复规则，其中关联标识符就是请求的消息标识符。

## 何时使用

- 一个请求者在一个共享的回复通道上有不止一个正在进行中的请求，而这几乎总是如此。
- 回复可能会乱序、迟到或者不止一次地到达。
- 一个[流程管理器](../流程管理器/)、[Saga 模式](../saga-模式/) 或[聚合器](../聚合器/)必须把传入的消息路由到正确的实例或分组。
- 为了客服、审计或调试，你需要跨越许多服务和消息追踪一次业务交易。
- 一批请求的回复应当被分组用于一份报表或一份摘要，就像一个夜间作业给每一个请求打上它的运行标识符那样。

## 何时不使用

- 一次同步调用已经通过连接把响应与请求联系在了一起，就像一个 HTTP 响应那样。为了匹配而增加一个关联消息头没有任何益处（尽管为了追踪而增加一个可能仍然有帮助）。
- 你需要对同一项操作的重试进行去重。那是一个[幂等键](../幂等键/)：每项逻辑操作一个键，而不是每场对话一个。
- 你需要按顺序重新组装一条被拆分的消息的各个部分。使用[消息序列](../消息序列/)，它在标识符之外增加了一个位置和一个大小。
- 唯一的目标是跨越服务的技术性延迟分析。标准的追踪上下文（例如 W3C 的 `traceparent` 消息头）以及[分布式追踪](../分布式追踪/)工具在这方面比一个自制的消息头做得更好。
- 不属于任何对话的单向事件。一个孤立事件上的关联标识符是无害的，但也是没有意义的。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 无论顺序、延迟或重复，请求者都能匹配回复 | 每一个处理器都必须传播标识符；一个健忘的处理器就会打断链条 |
| 让聚合器、Saga 和流程管理器可以找到它们的状态 | 业务键标识符可能会在关于同一个实体的不同对话之间发生冲突 |
| 让异步流程可以在日志中被搜索 | 随机的标识符不承载任何含义，所以需要日志记录才能发挥作用 |
| 代价低廉：一个消息头，并得到大多数代理的原生支持 | 与追踪和幂等键有所重叠，会让团队感到困惑 |
| 允许回复处理器不同于请求者 | 如果缺少超时，无界的待定请求映射会泄漏内存 |

核心矛盾在于狭义和广义的含义之间。从狭义上说，一个关联标识符把一条回复与一个请求匹配起来，这既精确又容易。从广义上说，它为一整场对话打上标签，这对于编排和调试极其有用，但前提是每一个组件都忠实地复制它，并且每个人都同意“对话”意味着什么。明确地解决这个问题：在你的消息契约中定义哪一个消息头携带对话标识符，哪一个携带原因，哪一个携带消息自身的身份，并在一个共享的辅助函数中而不是在每一个处理器中强制执行传播。

## 实现要点

- **使用代理的消息头。** `JMSCorrelationID`、AMQP 的 `correlation-id` 以及 Service Bus 的 `CorrelationId` 能被工具以及诸如 Service Bus 关联过滤器之类的过滤功能所理解。
- **恰当地生成标识符。** 使用一个[通用唯一识别码](https://en.wikipedia.org/wiki/Universally_unique_identifier)（UUID）或者另一种抗冲突的方案。按实例计数的计数器会在重启之后发生冲突。
- **谨慎地选择业务键。** 只有当每一个订单在同一时间最多只有一场该类型的对话时，一个订单号才能用作一个对话标识符。否则就把它与某样唯一的东西组合起来，例如 `ord-1042:refund-2`。
- **在每一条路径上都移除待定条目。** 成功、错误回复、超时以及发送失败都必须清除条目，否则映射会无休止地增长。
- **把未知的标识符当作正常情况。** 迟到的和重复的回复会到来。丢弃它们，记录它们，并追踪其数量。
- **在一个地方进行传播。** 一个诸如 `followUp` 之类的辅助函数或者一个消息中间件，比要求每一位处理器作者都记住这件事更可靠。
- **与追踪衔接起来。** 把关联标识符放进日志字段和跨度属性中，并在它旁边携带追踪上下文，使业务视图和技术视图能够连接起来。

## 已知应用

- Jakarta Messaging（前身为 JMS）定义了 `JMSCorrelationID` 消息头，用于把一条回复与它的请求联系起来。
- AMQP 0-9-1 和 AMQP 1.0 定义了 `message-id` 和 `correlation-id` 属性；RabbitMQ 的远程过程调用教程使用 `correlation_id` 来匹配回复。
- Azure Service Bus 提供了一个 `CorrelationId` 属性，以及按照它来路由消息的关联过滤器。
- 电子邮件的会话线索使用 RFC 5322 中定义的 `Message-ID`、`In-Reply-To` 和 `References` 消息头，把回复与它们所回答的消息联系起来。
- 诸如 NServiceBus 和 MassTransit 之类的消息框架会跨越消息处理器自动传播对话标识符和关联标识符。

## 相关模式

- [请求-应答](../请求-应答/)：在其中由关联标识符把回复与请求匹配起来的交换。
- [返回地址](../返回地址/)：告诉回复者把回复发送到哪里；关联则告诉请求者它回答的是哪一个请求。
- [聚合器](../聚合器/)：在组合相关消息之前按关联标识符对它们进行分组。
- [流程管理器](../流程管理器/)：使用关联把消息路由到正确的流程实例。
- [Saga 模式](../saga-模式/)：把参与者的回复和事件关联到正确的 Saga 实例。
- [消息序列](../消息序列/)：使用一个标识符加上一个位置来重新组装一条被拆分的消息。
- [幂等键](../幂等键/)：为了去重而标识一项操作，这与关联是不同的工作。
- [分布式追踪](../分布式追踪/)：为了可观测性而跨越服务关联技术性的跨度。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Correlation Identifier”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/CorrelationIdentifier.html>
- Chris Richardson，*Microservices Patterns*，Manning，2018 年，第 3 章（异步请求/响应）和第 4 章（Saga）。<https://www.manning.com/books/microservices-patterns>
- Chris Richardson，“Pattern: Distributed tracing”，microservices.io。<https://microservices.io/patterns/observability/distributed-tracing.html>
- Gregor Hohpe，“Your Coffee Shop Doesn't Use Two-Phase Commit”，2005 年。展示了一个日常异步流程中的关联。<https://www.enterpriseintegrationpatterns.com/ramblings/18_starbucks.html>
- Microsoft，“Messages, payloads, and serialization”，Azure Service Bus 文档，包括消息路由和关联。<https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-messages-payloads>
- W3C，“Trace Context”，W3C 推荐标准。<https://www.w3.org/TR/trace-context/>
- RabbitMQ，“Remote procedure call (RPC)” 教程（JavaScript）。<https://www.rabbitmq.com/tutorials/tutorial-six-javascript>
- P. Resnick（编），RFC 5322，“Internet Message Format”，IETF，2008 年。定义了 `Message-ID`、`In-Reply-To` 和 `References`。<https://www.rfc-editor.org/rfc/rfc5322>
