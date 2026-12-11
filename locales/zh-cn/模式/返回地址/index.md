---
title: 返回地址
slug: 返回地址
category: enterprise-integration
kind: pattern
summary: 请求消息携带着回复应当去往的通道的地址，使一个回复者可以回答任何一个请求者，而无需事先知道它。
aliases:
  - 回复地址
  - Reply-To
tags:
  - messaging
  - integration
  - routing
  - request-reply
related:
  - 请求-应答
  - 关联标识符
  - 路由单
  - 服务激活器
  - 消息网关
  - 无效消息通道
  - 死信通道
  - 消息路由器
---
# 返回地址

## 概要

返回地址是一条请求消息上的一个消息头，它指明了回复应当被发送到的通道。回复者读取它，并把它的回复发送到那里，而不是发送到一个固定的、硬编码的回复通道。这让一个回复者可以为许多请求者服务，让每一个请求者可以选择它的答案落在哪里，甚至让一个请求者可以把回复引导到一个完全不同的组件。

## 别名

回复地址（Reply-To），这是大多数消息 API 所使用的名称（Jakarta Messaging 中的 `JMSReplyTo`、高级消息队列协议（AMQP）中的 `reply_to`、Azure Service Bus 中的 `ReplyTo`），也是电子邮件中 `Reply-To` 消息头的名称。

## 意图

告诉回复者把回复发送到哪里，使回复者保持独立于调用它们的应用程序。

## 问题

你的信用检查服务回答一个问题：这个企业客户可以赊账下一笔这么大的订单吗？有三个不同的应用程序会问它。

- 在线订购服务在结账期间询问。它运行着十个实例，每一个都需要它自己的回复，因为每一个都在内存中持有正在等待的客户。
- 销售代表的客户关系管理（CRM）工具在一位代表起草一份大额报价时询问。它的回复应当落在 CRM 自己的队列上。
- 一个夜间账户审查作业询问每一个活跃账户的情况。它希望回复不是发给它自己，而是发给一个构建报表的结果聚合器。

信用服务的第一个版本把每一条回复都发送到 `credit.replies`。现在订购实例会收到彼此的回复以及 CRM 的回复，并且必须过滤或转发它们。增加 CRM 意味着要在信用服务中进行一次代码修改，根据对谁在询问的某种猜测，把它的回复发送到别处。如果没有又一个特例，夜间作业就是不可能实现的。

信用服务不应当需要知道它的调用者是谁，或者它们是如何部署的。它的工作是回答问题，并把答案放到询问者想要它去的任何地方。

## 背景与制约因素

- **回复者应当是可复用的。** 一个把调用者的回复通道硬编码进去的服务，每当出现一个新的调用者时都必须修改。
- **请求者了解它们自己的拓扑。** 只有调用者知道回复应当去往一个实例队列、一个共享队列，还是另一个组件。
- **消息没有固有的来源。** 与一条 TCP 连接不同，一条从队列上取下的消息没有内置的、回到发送者的路径。
- **回复通道可以是临时的。** 许多请求者会为每个实例或每个会话创建一个短暂存在的队列，它的名称事先是未知的。
- **一个由调用者提供的地址是一种输入。** 如果一个攻击者或一个缺陷可以设置它，回复者就可能把数据发送到错误的地方。
- **有些请求不需要回复。** 当没有给出地址时，回复者必须做出合理的行为。

## 解决方案

请求者把它所选择的回复通道的地址放进请求消息的一个消息头中。当回复者有了一个结果时，它读取那个消息头，并把回复发送到所指明的通道。回复者不包含任何关于回复去往何处的知识；它只是遵循每一个请求上的指示。

这个名称来自纸质信件上的回信地址：回复这封信的人不需要事先认识发信人，因为信封上写明了往哪里回信。这个地址也不一定是请求者自己的。一个请求者可以把回复引导到另一个将会处理它们的应用程序，这把提出问题的组件与处理答案的组件分离开来。

参与者有：

- **请求者**：选择回复通道，并把它的地址加盖到请求上。
- **请求消息**：在一个消息头中携带返回地址，通常与一个[关联标识符](../关联标识符/)放在一起。
- **回复者**：读取返回地址并把回复发送到那里。它通常是一个[服务激活器](../服务激活器/)，或者是包裹在一个服务外面的一个通用回复包装器。
- **回复通道**：消息头中所指明的目的地。它可能属于请求者，也可能属于一个第三方。

返回地址回答的是“回复应当去往哪里？”关联标识符回答的是“这条回复是针对哪一个请求的？”大多数[请求-应答](../请求-应答/)设计都同时需要这两者。

它也不同于路由模式。一个[路由单](../路由单/)携带着一整套处理步骤的行程，而每一个步骤把消息转发给下一个。一个[消息路由器](../消息路由器/)根据规则或内容来决定目的地。返回地址是最简单的情形：一个目的地，由发送者选择，为回复使用一次。

## 结构

```mermaid
flowchart LR
    O[Ordering instance 4] -->|replyTo=ordering.4.replies| Q((credit.requests))
    C[CRM tool] -->|replyTo=crm.credit-replies| Q
    N[Nightly review job] -->|replyTo=accounts.review-results| Q
    Q --> S[Credit check service]
    S -->|reply| R1((ordering.4.replies))
    S -->|reply| R2((crm.credit-replies))
    S -->|reply| R3((accounts.review-results))
    R3 --> A[Review results aggregator]
```

所有三个请求者都发送到同一个请求队列。信用服务以同样的方式处理每一个请求，然后把回复发送到请求所指明的任何通道。订购实例 4 只收到它自己的回复。CRM 在它的队列上收到它的回复。夜间作业的回复去往一个聚合器，而作业从未直接收到它们。

## 示例

回复者一方读取返回地址，对照一项策略检查它，并把回复发送到那里。带有无效地址的请求会被转移，而不会得到回答。

```typescript
export interface MessageHeaders {
  messageId: string;
  messageType: string;
  replyTo?: string;
  correlationId?: string;
}

export interface Message<T = unknown> {
  headers: MessageHeaders;
  body: T;
}

export interface Broker {
  send(channel: string, message: Message): Promise<void>;
  consume(channel: string, handler: (message: Message) => Promise<void>): void;
}

// A caller-supplied destination is untrusted input.
export interface ReturnAddressPolicy {
  allows(address: string): boolean;
}

export class PrefixPolicy implements ReturnAddressPolicy {
  constructor(private readonly allowedPrefixes: readonly string[]) {}
  allows(address: string): boolean {
    return /^[a-z0-9.-]+$/.test(address) && this.allowedPrefixes.some((p) => address.startsWith(p));
  }
}

export interface CreditCheckRequest {
  customerId: string;
  amountCents: number;
  currency: string;
}

export interface CreditDecision {
  customerId: string;
  approved: boolean;
  availableCreditCents: number;
  reason?: string;
}

export class CreditCheckReplier {
  constructor(
    private readonly broker: Broker,
    private readonly policy: ReturnAddressPolicy,
    private readonly decide: (request: CreditCheckRequest) => Promise<CreditDecision>,
  ) {}

  start(requestChannel: string): void {
    this.broker.consume(requestChannel, (message) => this.onRequest(message));
  }

  private async onRequest(request: Message): Promise<void> {
    const { replyTo, messageId, correlationId } = request.headers;

    if (replyTo === undefined) {
      // No return address: nobody wants an answer. Decide anyway if it has side effects; here it does not.
      return;
    }
    if (!this.policy.allows(replyTo)) {
      await this.broker.send("credit.invalid-requests", request);
      return;
    }

    const decision = await this.decide(request.body as CreditCheckRequest);
    await this.broker.send(replyTo, {
      headers: {
        messageId: crypto.randomUUID(),
        messageType: "credit.CreditDecision.v1",
        correlationId: correlationId ?? messageId,
      },
      body: decision,
    });
  }
}
```

请求者选择它们自己的地址。注意夜间作业把回复发送到了另一个应用程序。

```typescript
declare const broker: Broker;
declare const instanceId: string;
declare function evaluateCredit(request: CreditCheckRequest): Promise<CreditDecision>;
declare function activeAccounts(): AsyncIterable<{ customerId: string; exposureCents: number }>;

// Credit service: knows nothing about its callers.
new CreditCheckReplier(
  broker,
  new PrefixPolicy(["ordering.", "crm.", "accounts."]),
  evaluateCredit,
).start("credit.requests");

// Ordering service instance: replies come back to this instance only.
async function requestCreditCheck(customerId: string, amountCents: number): Promise<string> {
  const messageId = crypto.randomUUID();
  await broker.send("credit.requests", {
    headers: {
      messageId,
      messageType: "credit.CheckCredit.v1",
      replyTo: `ordering.${instanceId}.replies`,
      correlationId: messageId,
    },
    body: { customerId, amountCents, currency: "USD" } satisfies CreditCheckRequest,
  });
  return messageId; // the caller waits for a reply with this correlation id
}

// Nightly review job: fire the requests, let the aggregator handle the answers.
async function runNightlyReview(runId: string): Promise<void> {
  for await (const account of activeAccounts()) {
    await broker.send("credit.requests", {
      headers: {
        messageId: crypto.randomUUID(),
        messageType: "credit.CheckCredit.v1",
        replyTo: "accounts.review-results",
        correlationId: `${runId}:${account.customerId}`,
      },
      body: { customerId: account.customerId, amountCents: account.exposureCents, currency: "USD" },
    });
  }
}
```

信用服务从未为了支持 CRM 或夜间作业而修改过。夜间作业甚至不监听回复；`accounts.review-results` 上的聚合器消费它们，并使用关联标识符中的运行标识符把它们分组成一份报表。把提问与处理答案分离开来，正是团队最常忽视的这个模式的那一部分。

## 何时使用

- 一个回复者为好几个请求者服务，或者将来会这样。
- 请求者作为好几个实例运行，每一个都需要它自己的回复，或者使用名称事先未知的临时回复队列。
- 应当处理回复的组件与发送请求的组件不同，例如一个为一个[聚合器](../聚合器/)提供数据的批处理作业。
- 你希望回复者在不了解调用者拓扑的情况下就可以部署和测试。
- 你在构建一个由许多服务共享的通用请求-应答层，例如一个[消息网关](../消息网关/)。

## 何时不使用

- 恰好只有一个请求者和一个固定的回复通道，而这不会改变。一个配置好的回复通道更简单，并且避免了校验调用者的输入。
- 交互是单向的。不期望答案的命令和事件不应当携带返回地址，使回复者不会白白地发送没有人读的回复。
- 消息在到达一个最终目的地之前必须经过好几个处理步骤。使用一个[路由单](../路由单/)或一个[流程管理器](../流程管理器/)。
- 回复的目的地必须由中央策略（合规、数据驻留）而不是由调用者来决定。通过一个由平台团队控制的[消息路由器](../消息路由器/)来路由回复。
- 传输方式已经提供了一条返回路径，就像 HTTP 或 gRPC 的响应那样。在那里增加一个回复地址消息头会重复连接本身所做的事情。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 回复者无需修改代码就能为任意数量的请求者服务 | 回复的目的地是由调用者提供的输入，必须进行校验 |
| 请求者可以选择实例队列、共享队列或第三方处理者 | 发往已删除或临时队列的回复会失败，需要一个后备方案 |
| 把提问的组件与处理答案的组件分离开来 | 由于目的地在运行时才决定，流程更难追踪 |
| 适用于临时的和动态命名的回复通道 | 回复者需要向许多目的地发送的权限 |
| 一个小巧的、得到大多数代理支持的标准消息头 | 如果没有关联标识符，请求者仍然无法匹配回复 |

核心矛盾在于灵活性与控制之间。让每一个请求说明它的回复去往哪里，会让回复者可复用，让请求者可以自由地安排它们自己的拓扑，但这把一个路由决策交给了调用者。在一个可信的内部系统中，这几乎总是正确的交易。跨越信任边界时，就要对它加以约束：只允许一组已知的目的地，限定回复者的发送权限范围，并把带有无效地址的请求路由到一个[无效消息通道](../无效消息通道/)。

## 实现要点

- **使用代理的标准消息头。** 优先使用 `JMSReplyTo`、AMQP 的 `reply-to` 属性或 Service Bus 的 `ReplyTo`，而不是一个自定义字段，使工具和框架能够识别它。
- **校验地址。** 检查语法和一份允许列表，并只给回复者它所需要的发送权限。否则一个格式错误的或恶意的请求可以让回复者把数据发送到它所能触及的任何地方。
- **处理无法投递的回复。** 一个临时回复队列会在它的请求者死亡时消失。捕获发送失败，连同关联标识符一起记录下来，然后继续前进；不要无休止地重试，也不要阻塞请求队列。有些团队会把这样的回复发送到一个[死信通道](../死信通道/)。
- **决定缺失的地址意味着什么。** 通常它意味着“不需要回复”。把这一点写进文档，并且如果请求是一个带有副作用的命令，仍然要执行这项工作。
- **把它与关联配对使用。** 把请求的关联标识符（或消息标识符）复制到回复中，使请求者可以匹配它。
- **考虑直接回复机制。** RabbitMQ 的直接回复和 NATS 的收件箱主题都是无需创建真实队列的返回地址。
- **用多种地址进行测试。** 用有效的、无效的和缺失的地址，以及一个让回复发送失败的代理桩，对回复者进行单元测试。

## 已知应用

- Jakarta Messaging（前身为 JMS）定义了 `JMSReplyTo` 消息头，它持有一个 `Destination`，常常是一个由请求者创建的 `TemporaryQueue`。
- AMQP 0-9-1（RabbitMQ 所使用的）和 AMQP 1.0 定义了一个 `reply-to` 消息属性。RabbitMQ 的直接回复使用特殊的地址 `amq.rabbitmq.reply-to`。
- NATS 的请求-应答把一个唯一的收件箱主题设置为每一个请求的回复主题。
- Azure Service Bus 消息具有用于路由回复的 `ReplyTo` 和 `ReplyToSessionId` 属性。
- 电子邮件有 RFC 5322 中定义的 `Reply-To` 消息头，它告诉邮件客户端回复应当去往哪里，独立于 `From` 地址。SMTP 的反向路径（退信地址）对投递失败起着类似的作用。

## 相关模式

- [请求-应答](../请求-应答/)：使用返回地址的那种对话。
- [关联标识符](../关联标识符/)：把回复与请求匹配起来的配套消息头。
- [路由单](../路由单/)：携带一个多步骤的行程，而一个返回地址只携带一个目的地。
- [消息路由器](../消息路由器/)：按规则而不是按发送者的指示来决定目的地。
- [服务激活器](../服务激活器/)：常常代表一个服务读取返回地址并发送回复。
- [消息网关](../消息网关/)：设置返回地址，使应用程序代码永远看不到它。
- [无效消息通道](../无效消息通道/)：带有无法使用的返回地址的请求所去往的地方。
- [死信通道](../死信通道/)：存放无法投递的回复的地方。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Return Address”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/ReturnAddress.html>
- Eclipse 基金会，*Jakarta Messaging 3.1* 规范，包括 `JMSReplyTo` 消息头。<https://jakarta.ee/specifications/messaging/3.1/>
- OASIS，*Advanced Message Queuing Protocol (AMQP) Version 1.0*，第 3 部分：消息传递，消息属性。<https://docs.oasis-open.org/amqp/core/v1.0/os/amqp-core-messaging-v1.0-os.html>
- RabbitMQ，“Direct Reply-to”。<https://www.rabbitmq.com/docs/direct-reply-to>
- Microsoft，“Messages, payloads, and serialization”，Azure Service Bus 文档。<https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-messages-payloads>
- P. Resnick（编），RFC 5322，“Internet Message Format”，IETF，2008 年。定义了 `Reply-To` 消息头。<https://www.rfc-editor.org/rfc/rfc5322>
- Chris Richardson，*Microservices Patterns*，Manning，2018 年，第 3 章。<https://www.manning.com/books/microservices-patterns>
- Wikipedia，“Bounce address”。<https://en.wikipedia.org/wiki/Bounce_address>
