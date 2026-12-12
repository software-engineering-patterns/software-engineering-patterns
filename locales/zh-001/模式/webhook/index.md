---
title: Webhook
slug: webhook
category: api-design
kind: pattern
summary: 让客户端注册一个 URL，每当一个它们关心的事件发生时，就由服务器向它发送一个 HTTP 请求，使它们无需轮询就能得知变化。
aliases:
  - Web 钩子
  - HTTP 回调
  - 反向 API
  - Web hook
  - HTTP callback
  - Reverse API
tags:
  - api
  - events
  - http
  - integration
  - security
related:
  - 长时间运行操作
  - 发布-订阅通道
  - 轮询消费者
  - 幂等接收者
  - 事务发件箱
  - 带抖动的指数退避
  - 死信通道
  - api-版本控制
---
# Webhook

## 概要

一个 webhook 是一个用户定义的 HTTP 回调。一个客户端注册一个 URL 以及它想要的事件类型；当这些事件中的一个发生时，服务器向那个 URL 发送一个描述它的、经过签名的 HTTP `POST`。客户端在几秒钟之内就能得知变化，而无需轮询，而服务器只在确实发生了什么事情时才发送流量。

## 别名

Web 钩子（Web hook）；HTTP 回调（HTTP callback）；通过 HTTP 的推送通知。Standard Webhooks 规范把 webhook 描述为一种“反向 API”，因为是提供方调用消费方，而不是反过来。

## 意图

跨越组织的边界，在事件发生时通知外部系统，只使用双方都已经知道如何运行的 HTTP 端点。

## 问题

一个网上商店使用一个支付服务提供商。当一位客户通过银行转账付款时，钱会在几小时甚至几天之后才到账。商店需要知道它何时到账，以便发出订单。

第一个集成使用轮询。每一分钟，一个作业为商店的 3,000 笔待处理付款中的每一笔调用 `GET /v1/payments?status=pending`。这一天就是 430 万个请求，几乎所有的请求都返回“仍在处理中”。提供商对商店进行了限流，于是作业落在了后面，而客户在付款之后要等上长达一个小时，他们的订单才会发出。再乘以提供商的 200,000 个商户，提供商就把它大部分的 API 容量花在了回答“没有变化”上。

[轮询](https://en.wikipedia.org/wiki/Polling_(computer_science))把发现变化的负担放在了不知道变化何时发生的那一方身上。提供商确切地知道一笔转账结算的时刻；商店则不知道。应当由提供商来说出来。

## 背景与制约因素

- **与轮询相比，事件很少。** 大多数轮询请求都不会返回任何新东西，浪费了双方的容量。
- **延迟很重要。** 当一个订单在付款一个小时之后而不是一分钟之后才发出时，客户会注意到。
- **消费方位于开放的互联网上。** 它是一个不同的组织，位于它自己的防火墙之后，有它自己的正常运行时间，并且无法访问提供商的消息代理。
- **HTTP 是通用的。** 每一个平台都可以接收一个 HTTP 请求；很少有消费方会为它们所使用的每一个提供商运行一个代理客户端。
- **任何人都可以发送一个 HTTP 请求。** 消费方必须能够分辨一个真正的事件与一个伪造的或被重放的事件。
- **消费方会失败。** 端点会宕机、部署、超时并返回错误。投递必须在这些情况下存活下来，既不丢失事件，也不在消费方恢复时淹没它。

## 解决方案

提供商提供一个订阅 API 和一个投递系统。消费方注册一个端点 URL，选择事件类型，并收到一个签名密钥。当一个事件发生时，提供商持久地记录它，然后用一个 HTTP `POST` 把它投递到每一个匹配的端点，对每一次投递进行签名，并按照一个退避时间表重试失败的投递。消费方验证签名，按事件 ID 进行去重，用一个 `2xx` 状态码快速地进行确认，并异步地进行处理。

参与者有：

- **Webhook 订阅**：端点 URL、订阅的事件类型、签名密钥以及状态（活动、禁用）。
- **事件**：一个不可变的记录，带有一个唯一的 ID、一个诸如 `payment.succeeded` 之类的类型、一个时间戳和一个负载。
- **派发器**：读取新的事件，把它们扇出到各个订阅，并安排投递。
- **投递尝试**：一个带有签名头的 HTTP 请求、它的响应状态，以及下一次重试的时间。
- **接收器**：消费方的端点，它进行验证、去重、排队和确认。

Standard Webhooks 规范把当前的实践编纂成文。每一次投递都携带 `webhook-id`（在各次重试之间保持稳定）、`webhook-timestamp`（Unix 秒数）以及 `webhook-signature`，后者是对 `id.timestamp.body` 计算的一个 [HMAC](https://en.wikipedia.org/wiki/HMAC)-SHA256，以 base64 编码，并以一个版本作为前缀，例如 `v1,K5oZ...`。对时间戳进行签名让接收器可以拒绝旧的请求，从而阻止[重放攻击](https://en.wikipedia.org/wiki/Replay_attack)。

Jeff Lindsay 在 2007 年创造了这个术语，从编程中由用户提供的回调这一思想借用了“钩子”（hook）一词。一个 webhook 就是那个回调，只是跨越互联网被调用。

## 结构

```mermaid
sequenceDiagram
    participant Co as Consumer
    participant P as Provider API
    participant O as Event outbox
    participant D as Dispatcher
    participant R as Consumer endpoint
    Co->>P: POST /webhookEndpoints {url, events}
    P-->>Co: {id, secret}
    Note over P,O: later, a payment settles
    P->>O: insert event (same transaction as state change)
    D->>O: read new events
    D->>R: POST signed event (attempt 1)
    R-->>D: 503
    D->>R: POST signed event (attempt 2, after backoff)
    R->>R: verify, dedupe, enqueue
    R-->>D: 204
```

提供商在与状态变化相同的数据库事务中写入事件，使用[事务发件箱](../事务发件箱/)模式，所以一个事件永远不会丢失，也永远不会为一个被回滚的变化而发送。派发器异步地进行投递，并使用[带抖动的指数退避](../带抖动的指数退避/)进行重试。因为一次重试可能跟在一次实际上已经成功、只是超时了的投递之后，所以消费方看到的是至少一次的投递，并且必须是一个[幂等接收者](../幂等接收者/)。

## 示例

提供商一侧进行签名和投递，记录每一次尝试并计算下一次重试。密钥按端点存储，永远不会在消费方之间共享。

```typescript
import { createHmac, timingSafeEqual } from "node:crypto";

interface WebhookEvent {
  id: string; // "evt_..." stable across retries
  type: string; // "payment.succeeded"
  createdAt: Date;
  data: Record<string, unknown>;
}

interface WebhookEndpoint {
  id: string;
  url: string;
  secret: string; // "whsec_" + base64 key
  eventTypes: ReadonlySet<string>;
  disabled: boolean;
}

interface DeliveryResult {
  delivered: boolean;
  status?: number;
  nextAttemptAt?: Date;
  giveUp: boolean;
}

// Roughly 5 s, 5 min, 30 min, 2 h, 5 h, 10 h, 10 h: about 27 hours in total.
const RETRY_SCHEDULE_MS = [5_000, 300_000, 1_800_000, 7_200_000, 18_000_000, 36_000_000, 36_000_000];

function signingKey(secret: string): Buffer {
  return Buffer.from(secret.replace(/^whsec_/, ""), "base64");
}

export function sign(secret: string, id: string, timestamp: number, body: string): string {
  const mac = createHmac("sha256", signingKey(secret)).update(`${id}.${timestamp}.${body}`).digest("base64");
  return `v1,${mac}`;
}

export async function deliver(endpoint: WebhookEndpoint, event: WebhookEvent, attempt: number): Promise<DeliveryResult> {
  const body = JSON.stringify({ type: event.type, timestamp: event.createdAt.toISOString(), data: event.data });
  const timestamp = Math.floor(Date.now() / 1000); // signed per attempt, so retries carry a fresh timestamp

  let status: number | undefined;
  try {
    const response = await fetch(endpoint.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "webhook-id": event.id,
        "webhook-timestamp": String(timestamp),
        "webhook-signature": sign(endpoint.secret, event.id, timestamp, body),
      },
      body,
      redirect: "manual", // never follow redirects to unvetted hosts
      signal: AbortSignal.timeout(15_000),
    });
    status = response.status;
    if (response.ok) return { delivered: true, status, giveUp: false };
  } catch {
    // network error or timeout: fall through to retry
  }

  const baseDelay = RETRY_SCHEDULE_MS[attempt];
  if (baseDelay === undefined) return { delivered: false, status, giveUp: true };
  const jittered = baseDelay * (0.8 + Math.random() * 0.4);
  return { delivered: false, status, giveUp: false, nextAttemptAt: new Date(Date.now() + jittered) };
}
```

消费方在解析之前验证原始的正文，拒绝过时的时间戳，忽略重复项，并在做真正的工作之前进行确认：

```typescript
const TOLERANCE_SECONDS = 5 * 60;

export class WebhookVerificationError extends Error {}

export function verify(secret: string, headers: Headers, rawBody: string, nowSeconds = Math.floor(Date.now() / 1000)): void {
  const id = headers.get("webhook-id");
  const timestamp = Number(headers.get("webhook-timestamp"));
  const signatures = headers.get("webhook-signature");
  if (!id || !Number.isInteger(timestamp) || !signatures) {
    throw new WebhookVerificationError("Missing webhook headers");
  }
  if (Math.abs(nowSeconds - timestamp) > TOLERANCE_SECONDS) {
    throw new WebhookVerificationError("Timestamp outside tolerance");
  }

  const expected = Buffer.from(sign(secret, id, timestamp, rawBody).slice("v1,".length), "base64");
  // The header may carry several signatures during secret rotation: "v1,abc v1,def".
  const matches = signatures.split(" ").some((candidate) => {
    const [version, value] = candidate.split(",", 2);
    if (version !== "v1" || !value) return false;
    const actual = Buffer.from(value, "base64");
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  });
  if (!matches) throw new WebhookVerificationError("No matching signature");
}

interface ProcessedEvents {
  // Returns false if the ID was already recorded.
  recordIfNew(eventId: string): Promise<boolean>;
}

interface JobQueue {
  enqueue(job: { eventId: string; type: string; data: unknown }): Promise<void>;
}

export function createWebhookReceiver(secret: string, processed: ProcessedEvents, queue: JobQueue) {
  return async function receive(request: Request): Promise<Response> {
    const rawBody = await request.text(); // verify the exact bytes that were signed
    try {
      verify(secret, request.headers, rawBody);
    } catch (error) {
      if (error instanceof WebhookVerificationError) return new Response(error.message, { status: 401 });
      throw error;
    }

    const eventId = request.headers.get("webhook-id")!;
    if (!(await processed.recordIfNew(eventId))) return new Response(null, { status: 204 }); // duplicate

    const event = JSON.parse(rawBody) as { type: string; data: unknown };
    await queue.enqueue({ eventId, type: event.type, data: event.data });
    return new Response(null, { status: 204 }); // acknowledge fast; process asynchronously
  };
}

// Usage in the store: ship the order once payment is confirmed.
declare const processedEvents: ProcessedEvents;
declare const jobs: JobQueue;
export const handlePaymentWebhook = createWebhookReceiver(
  process.env.PAYMENTS_WEBHOOK_SECRET ?? "",
  processedEvents,
  jobs,
);
```

有两个细节能防止大多数现实世界中的 webhook 缺陷。接收器验证的是原始文本，因为解析并重新序列化 JSON 会改变空白和键的顺序，从而破坏签名。而接收器在事件被安全地排入队列之后就立即进行确认；内联地完成发货工作会有超时的风险，而超时会触发重试，如果缺少去重，重试就会导致重复的工作。

在一个真实的系统中，记录事件 ID 和把作业排入队列应当原子性地发生（或者消费方应当在工作者中再次进行去重），使两个步骤之间的一次崩溃不会丢失一个事件。

## 何时使用

- 外部的消费方需要近乎实时地对事件作出反应：付款已结算、仓库被推送、工单被更新、文档被签署。
- 与消费方原本会进行轮询的频率相比，事件并不频繁。
- 消费方是能够运行一个 HTTPS 端点、却不会连接到你的消息代理的其他组织。
- 你希望在客户端不进行轮询的情况下宣布一个[长时间运行操作](../长时间运行操作/)的完成。
- 你运营着一个平台，在那里集成和自动化（聊天通知、CI 构建）是一个卖点。

## 何时不使用

- 消费方无法接受入站的 HTTP，例如移动应用、浏览器客户端以及位于严格防火墙之后的系统。使用推送通知、服务器发送事件，或者让它们进行轮询。
- 双方都是你自己的、位于同一个基础设施上的服务。你的代理上的一个[发布-订阅通道](../发布-订阅通道/)能提供 webhook 所缺少的顺序、重放和背压。
- 消费方需要严格的顺序，或者一份完整的、可重放的历史。Webhook 会乱序到达，并在重试耗尽之后过期；改为提供一个消费方可以逐页浏览的事件 API，或者与 webhook 一起提供。
- 事件量非常高（每个消费方每秒数千个）。一个流式连接或一个批量数据源对双方来说都比每个事件一个 HTTP 请求更廉价。
- 消费方无论如何都只会重新获取资源，而延迟又不重要；一个带有条件请求的[轮询消费者](../轮询消费者/)可能更容易运维。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 近乎实时的通知，没有浪费的轮询 | 消费方必须运行、保护并监控一个公开的端点 |
| 适用于任何 HTTP 技术栈，可以跨越组织 | 至少一次的投递迫使消费方进行去重 |
| 提供商的负载随事件而扩展，而不是随消费方数量乘以轮询速率 | 没有顺序保证；事件会延迟或乱序到达 |
| 开始消费很简单 | 提供商必须构建重试、签名、日志记录和端点管理 |
| 自然地适合集成和自动化 | 向用户提供的 URL 发出的出站请求对提供商来说是一个安全风险 |

核心矛盾在于传输的简单性与保证的强度之间。Webhook 之所以吸引人，是因为它们只是 HTTP，但普通的 HTTP 不给你顺序、重放和背压。一个好的 webhook 系统中所有可靠的东西都是在此之上构建的：持久化的发件箱、重试、签名、幂等的接收器，以及一个用于恢复错过的事件的事件 API。把一个 webhook 看作一个去查看的提示，而不是事实的来源。许多健壮的消费方使用一个很薄的负载（事件类型和资源 ID），然后通过 API 获取当前的资源状态，这同时绕开了顺序问题和过时问题。

## 实现要点

- **防范服务器端请求伪造。** 一个由消费方提供的 URL 可能指向你的内部网络。要求使用 HTTPS，在投递时（而不仅仅是在注册时）解析主机并拒绝私有地址、环回地址和链路本地地址，并且不要跟随重定向。参见[服务器端请求伪造](https://en.wikipedia.org/wiki/Server-side_request_forgery)。
- **每个端点使用一个唯一的密钥，并支持轮换。** 在一个轮换窗口期间同时用旧密钥和新密钥进行签名，这就是为什么签名头可能包含好几个值。
- **以恒定时间比较签名。** `timingSafeEqual` 可以避免泄漏有多少字节是匹配的。
- **先重试，然后禁用。** 在重试时间表耗尽之后，把事件停放起来（一个针对投递的[死信通道](../死信通道/)），通知端点的所有者，并禁用连续好几天都失败的端点。
- **给消费方一种恢复的方式。** 一份投递日志、一个“重新发送”按钮以及一个事件 List 端点，能让消费方在一次故障之后填补缺口。
- **为负载加上版本。** Webhook 负载是你的契约的一部分；把它们固定到消费方的 API 版本上，如[API 版本控制](../api-版本控制/)中所描述的那样。
- **让负载保持很小。** Standard Webhooks 建议使用小的负载；把大的数据作为一个链接发送。
- **让本地测试变得容易。** 提供一个测试事件按钮、一个把事件转发到 localhost 的 CLI，以及一个已发布的验证库，因为签名缺陷是最常见的集成故障。
- **了解标准的替代方案。** W3C 的 WebSub 推荐标准使用同样的回调思想，为内容源标准化了订阅和验证。

## 已知应用

- Stripe 向注册的端点发送诸如 `payment_intent.succeeded` 之类的签名事件，重试长达三天，并带有一个 `Stripe-Signature` 头。
- GitHub webhook 投递仓库、议题和拉取请求事件，在 `X-Hub-Signature-256` 头中用 HMAC-SHA256 进行签名。
- Slack 的入站和出站 webhook 把聊天频道连接到外部系统。
- Shopify、Twilio 以及许多其他平台把 webhook 用于订单、消息和通话状态事件。
- Standard Webhooks 规范被采用其请求头和签名方案的提供商所使用，并提供了用多种语言编写的、用于验证的开源库。

## 相关模式

- [长时间运行操作](../长时间运行操作/)：webhook 可以宣布一个操作已经完成，取代或补充轮询。
- [发布-订阅通道](../发布-订阅通道/)：内部的消息传递等价物，用一个代理代替公开的 HTTP 端点。
- [轮询消费者](../轮询消费者/)：webhook 所取代的基于拉取的替代方案。
- [幂等接收者](../幂等接收者/)：在消费方一侧是必需的，因为投递是至少一次的。
- [事务发件箱](../事务发件箱/)：提供商与状态变化一起可靠地记录事件的方式。
- [带抖动的指数退避](../带抖动的指数退避/)：失败投递的重试时间表。
- [死信通道](../死信通道/)：投递在重试耗尽之后的去处。
- [API 版本控制](../api-版本控制/)：负载的形状和响应一样需要版本控制。

## 参考文献与延伸阅读

- Jeff Lindsay，“Web hooks to revolutionize the web”，博客文章，2007 年。引入了这个术语的那篇文章。
- Standard Webhooks，“Standard Webhooks specification”。<https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md>
- Standard Webhooks 网站。<https://www.standardwebhooks.com/>
- Julien Genestoux 和 Aaron Parecki（编），“WebSub”，W3C 推荐标准，2018 年。<https://www.w3.org/TR/websub/>
- H. Krawczyk、M. Bellare 和 R. Canetti，“HMAC: Keyed-Hashing for Message Authentication”，RFC 2104，IETF，1997 年。<https://www.rfc-editor.org/rfc/rfc2104>
- Stripe 文档，“Webhooks”。<https://docs.stripe.com/webhooks>
- GitHub 文档，“Webhooks documentation”。<https://docs.github.com/en/webhooks>
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。关于发布-订阅、幂等接收者和有保证的投递的背景知识。
- Wikipedia，“Webhook”。<https://en.wikipedia.org/wiki/Webhook>
