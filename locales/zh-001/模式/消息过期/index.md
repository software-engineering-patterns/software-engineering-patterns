---
title: 消息过期
slug: 消息过期
category: enterprise-integration
kind: pattern
summary: 给一条消息加盖一个时间，过了这个时间它就不再有用，使消息系统或接收者丢弃它，而不是基于陈旧的数据采取行动。
aliases:
  - 消息存活时间
  - 消息 TTL
  - Message Time-to-Live
  - Message TTL
tags:
  - messaging
  - integration
  - freshness
  - time-to-live
related:
  - 死信通道
  - 消息
  - 超时
  - 截止时间传播
  - 请求-应答
  - 无效消息通道
  - 基于队列的负载均衡
  - 幂等接收者
---
# 消息过期

## 概要

消息过期给一条消息附加一个生命期：要么是一段时长，即消息的[存活时间](https://en.wikipedia.org/wiki/Time_to_live)（TTL），要么是一个绝对的过期时间戳。如果到那时消息还没有被消费，消息系统就会丢弃它，或者把它移到一个[死信通道](../死信通道/)，而一个谨慎的接收者也会拒绝基于它采取行动。要点在于阻止陈旧的消息触发那些已经不再有意义的动作。

## 别名

消息存活时间（Message Time-to-Live）、消息 TTL（Message TTL）、绝对过期时间。

## 意图

让发送者说明一条消息保持有意义的时长，使迟到的投递退化为一次干净的、可观察的丢弃，而不是一个错误的动作。

## 问题

一个网约车平台通过一个队列向一位司机的应用发送一个“行程邀约”命令：两个街区之外的一位乘客想要搭车，请在 20 秒内接受。一天晚上，推送通知服务积压了四分钟。当它恢复时，它全速清空队列，数百位司机收到了一些乘客的邀约，而这些乘客已经坐上了车、取消了订单或者走开了。司机们接受了邀约，开车到了空无一人的街角，而客服队列被塞满了。

什么都没有丢失；这正是问题所在。[面向消息的中间件](https://en.wikipedia.org/wiki/Message-oriented_middleware)是为[可靠投递](../可靠投递/)而构建的：它会持有消息，直到有人取走它们，无论那需要多久。对于许多消息来说，这完全正确。一张发票到了明天仍然是一张发票。但一份报价、一个邀约、一个一次性验证码、一次缓存失效，或者一个“用户正在输入”的指示，都是有保质期的。迟到的投递比根本不投递更糟糕，因为除非消息本身说明，否则接收者无法分辨一条新鲜的消息和一条陈旧的消息。

## 背景与制约因素

- **队列有意地吸收延迟。** 在停机期间进行缓冲是使用消息传递的主要理由之一，而这保证了有些消息在到达时已经是旧的了。
- **价值随时间衰减。** 有些消息逐渐失去价值（一份股票报价），另一些则在一个悬崖处跌到零甚至零以下（一个已经过期的邀约）。
- **只有发送者知道保质期。** 接收者看到的是一条消息，而不是那个说明“这在 20 秒内是重要的”的业务背景。
- **时钟彼此不一致。** 发送者、代理和接收者的时钟会漂移，所以一个绝对的时间戳只和时钟同步一样好。
- **悄无声息的丢弃会掩盖问题。** 如果过期的消息不留痕迹地消失，就没有人会注意到一个消费者整个晚上都落后了四分钟。
- **积压需要缓解。** 在一次停机之后，处理堆积如山的过时消息会延误排在它们后面的新鲜消息。

## 解决方案

让发送者为每一条其价值有时间限制的消息设置一个过期时间，并让基础设施和接收者都遵守它。

- **发送者**：设置一个相对的 TTL（“20 秒内有效”）或者一个绝对的过期时间（“在 18:04:12Z 之前有效”）。接受 TTL 的代理会在消息被发送时把它转换为一个绝对时间。
- **消息系统**：丢弃那些在投递之前就已经过期的消息，或者把它们移到一个死信通道，使有人可以看到它们过期了。
- **接收者**：在收到时再次检查过期时间，因为代理可能不会及时地让每一条消息过期，也因为消息可能在消费者自己的预取缓冲区或进程内队列中等待时过期。
- **死信通道或指标**：记录过期情况，使过期消息的增加变成一个告警，而不是一个谜团。

过期回答的是“这条消息是否仍然值得处理？”它不回答“发送者应当为一条回复等待多久？”；那是发送者一方的一个[超时](../超时/)，常常被设置为同样的值。在一次[请求-应答](../请求-应答/)交换中，两者是相辅相成的：如果请求者在 5 秒之后停止等待，请求也应当在 5 秒之后过期，使回复者不会去做没有人会读取的工作。

## 结构

```mermaid
flowchart LR
    S[Sender] -->|"message, expires 18:04:12Z"| Q[(Channel)]
    Q -->|delivered before expiry| R[Receiver]
    Q -->|expired in channel| DLC[(Dead Letter Channel)]
    R -->|expired on receipt| DROP[Discard and count]
    R -->|still fresh| H[Business handler]
```

发送者加盖一个过期时间。当消息在通道中等待时，代理可能会让它过期，并把它路由到一个死信通道。如果代理投递了它，接收者会在调用业务逻辑之前再检查一次过期时间，并记录任何迟到的丢弃。新鲜的消息则原封不动地流过。

## 示例

调度服务发布带有一个绝对过期时间消息头的司机邀约。通知服务中的消费者在推送到司机的手机之前检查过期时间，并容忍少量的时钟偏差。

```typescript
import { randomUUID } from "node:crypto";

interface MessageHeaders {
  messageId: string;
  type: string;
  createdAt: string; // ISO 8601
  expiresAt?: string; // ISO 8601; absent means "never expires"
}

interface Message<T> {
  headers: MessageHeaders;
  body: T;
}

interface TripOffer {
  offerId: string;
  driverId: string;
  pickup: { lat: number; lng: number };
  fareCents: number;
}

interface Producer {
  send(queue: string, message: Message<unknown>, options?: { ttlMs?: number }): Promise<void>;
}

export async function offerTrip(producer: Producer, offer: TripOffer, validForMs = 20_000): Promise<void> {
  const now = Date.now();
  const message: Message<TripOffer> = {
    headers: {
      messageId: randomUUID(),
      type: "dispatch.trip-offer",
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + validForMs).toISOString(),
    },
    body: offer,
  };
  // Pass the TTL to the broker too, so it can drop the message while it waits in the queue.
  await producer.send("driver-notifications", message, { ttlMs: validForMs });
}
```

消费者一方把业务处理器包裹在一个过期检查之中。它是一个小巧的、可复用的装饰器，所以每一个消费者都应用同样的规则。

```typescript
type Handler<T> = (message: Message<T>) => Promise<void>;

interface ExpiryOptions {
  clockSkewToleranceMs: number;
  now?: () => number;
  onExpired: (message: Message<unknown>, lateByMs: number) => Promise<void>;
}

export function rejectExpired<T>(handler: Handler<T>, options: ExpiryOptions): Handler<T> {
  const now = options.now ?? Date.now;
  return async (message) => {
    const { expiresAt } = message.headers;
    if (expiresAt) {
      const expiry = Date.parse(expiresAt);
      if (Number.isNaN(expiry)) throw new Error(`Unparseable expiresAt: ${expiresAt}`);
      const lateBy = now() - expiry - options.clockSkewToleranceMs;
      if (lateBy > 0) {
        await options.onExpired(message, lateBy);
        return; // acknowledge and drop: retrying an expired message never helps
      }
    }
    await handler(message);
  };
}

// Usage in the notification service
const handleOffer = rejectExpired<TripOffer>(
  async ({ body }) => {
    await pushToDriver(body.driverId, {
      title: "New trip nearby",
      offerId: body.offerId,
      fareCents: body.fareCents,
    });
  },
  {
    clockSkewToleranceMs: 500,
    onExpired: async (message, lateByMs) => {
      metrics.increment("messages.expired", { type: message.headers.type });
      if (lateByMs > 60_000) console.warn(`Offer ${message.headers.messageId} arrived ${lateByMs} ms late`);
      await deadLetters.send("driver-notifications.expired", message);
    },
  },
);

consume("driver-notifications", handleOffer);

declare function pushToDriver(driverId: string, payload: Record<string, unknown>): Promise<void>;
declare function consume<T>(queue: string, handler: Handler<T>): void;
declare const metrics: { increment(name: string, tags: Record<string, string>): void };
declare const deadLetters: { send(queue: string, message: Message<unknown>): Promise<void> };
```

有两个选择值得照搬。过期的消息会被确认，而不是被拒绝以重新投递，因为重新投递它只会让它变得更旧。而过期检查紧挨在副作用之前进行，而不是在消息第一次从代理拉取时进行，因为一个繁忙的消费者可能会把一条预取的消息持有得足够久，以至于它过期了。

## 何时使用

- 消息代表一个带有业务截止期限的邀约、报价、出价或预留保留。
- 消息是一个请求，而它的请求者会在一段已知的时间之后放弃。
- 消息携带着一个快照（一个价格、一个位置、一个状态），它会被更新的消息所取代，所以一份旧的副本只是噪音。
- 在一次停机之后，你希望积压自行缩减，而不是重放过时的工作。
- 消息会触发一个面向用户的通知，如果迟到投递，会让人困惑或者恼火。

## 何时不使用

- 消息记录的是一个始终为真的事实，例如“订单 1182 已下达”或“付款已扣款”。让它过期会丢失其他系统所依赖的数据。
- 消息是一个最终必须运行的命令，例如“发放退款”。转而使用[可靠投递](../可靠投递/)、重试和告警。
- 你在试图修复一个缓慢的消费者。过期掩盖了症状；扩展或修复消费者，并考虑[基于队列的负载均衡](../基于队列的负载均衡/)或背压。
- 发送者和接收者之间的时钟不可靠，而生命期又短到（几十毫秒）让偏差占据了主导。
- 你想为了合规而限制数据被存储的时长。使用通道和存储上的保留策略，它们适用于所有消息，而不是每条消息的 TTL。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 防止基于陈旧数据的动作 | 消息被有意地丢弃；一个错误的 TTL 会丢失真实的工作 |
| 停机之后的积压会自行缩减 | 依赖于大致同步的时钟 |
| 由知道业务截止期限的发送者来设置它 | 不同的代理在何时以及多可靠地让消息过期方面各不相同 |
| 过期的消息可以送入一个死信通道以便查看 | 没有指标的悄无声息的过期会掩盖消费者的滞后 |
| 请求者和回复者可以就同一个截止期限达成一致 | 增加了一个每一个生产者和消费者都必须一致地遵守的消息头 |

核心矛盾在于新鲜性与完整性之间。人们通常选择消息传递，是因为它不会丢失东西；而过期是有意地丢失东西。只有当一条迟到的消息的价值低于没有消息时，这才是正确的。根据业务截止期限而不是对消费者速度的猜测来设置 TTL，并始终对过期进行计数。如果这个计数不再只是偶尔出现，问题就不在 TTL：而是你的消费者太慢了。

## 实现要点

- **在传输中偏爱绝对过期时间。** 一旦一条消息被复制、桥接或重试过，一个相对的 TTL 就是有歧义的，因为没有人知道时钟是从什么时候开始计时的。在发送者处把它转换为一个绝对时间戳。
- **了解你的代理的语义。** 有些代理只在消息到达队列头部时才让它们过期，所以过期的消息可能会在一个缓慢的消费者后面占用空间。有些代理只有在你启用了相应功能时，才会把过期的消息移到一个死信目的地。阅读你的代理的文档，而不是凭空假设。
- **在消费者中再次检查。** 代理的过期是一种尽力而为的优化。消费者中的检查才是保证。
- **容许[时钟偏差](https://en.wikipedia.org/wiki/Clock_skew)。** 用 NTP 让服务器保持同步，并在比较中增加一个以几百毫秒计的小容差。
- **不要重试过期的消息。** 确认它们并记录下来。一条在重试队列和死信队列之间来回弹跳的过期消息纯属浪费。
- **传播截止期限。** 如果处理一条消息需要调用下游服务，就把剩余的时间传递下去，就像在[截止时间传播](../截止时间传播/)中那样，使整条链在消息不再重要时一起停下来。
- **用一个可注入的时钟进行测试。** 示例中的 `now` 选项让“这条消息已经存在了 25 秒”只需一行测试设置。

## 已知应用

- JMS 让一个生产者可以设置一个存活时间；提供者根据它计算 `JMSExpiration` 消息头，并且不应当在那个时间之后投递消息。
- AMQP 1.0 在消息头中定义了一个 `ttl` 字段，并在消息属性中定义了一个 `absolute-expiry-time` 字段。
- RabbitMQ 支持按队列和按消息的 TTL，并可以通过一个死信交换器把过期的消息送入死信。
- Azure Service Bus 给每一条消息一个存活时间，并且在启用了过期时送入死信的功能时，可以把过期的消息移到实体的死信子队列中。
- DNS 记录和 IP 数据包以 TTL 之名使用同样的思想：一个解析器在一条缓存记录的 TTL 到期之后就不再信任它，而路由器会丢弃跳数归零的数据包。

## 相关模式

- [死信通道](../死信通道/)：当你想要检查过期消息时，它们去往的地方。
- [无效消息通道](../无效消息通道/)：用于格式错误的消息，而不仅仅是迟到的消息。
- [超时](../超时/)：发送者一方对等待的限制；过期则是消息一方对有用性的限制。
- [截止时间传播](../截止时间传播/)：通过同步的下游调用携带同一个截止期限。
- [请求-应答](../请求-应答/)：请求应当在请求者停止等待时过期。
- [可靠投递](../可靠投递/)：相反的默认行为，保留消息直到它们被消费。
- [基于队列的负载均衡](../基于队列的负载均衡/)：有意地缓冲工作；过期决定了哪些被缓冲的工作仍然重要。
- [消息](../消息/)：过期时间是一条消息可能携带的标准消息头字段之一。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> 在消息构造模式中介绍了消息过期。
- Gregor Hohpe，“Message Expiration”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageExpiration.html>
- Jakarta Messaging 3.1 规范，Eclipse 基金会。定义了消息存活时间以及 `JMSExpiration` 消息头。<https://jakarta.ee/specifications/messaging/3.1/>
- OASIS，*Advanced Message Queuing Protocol (AMQP) Version 1.0*，第 3 部分：消息传递，2012 年。<https://docs.oasis-open.org/amqp/core/v1.0/os/amqp-core-messaging-v1.0-os.html>
- RabbitMQ 文档，“Time-to-Live and Expiration”。<https://www.rabbitmq.com/docs/ttl>
- RabbitMQ 文档，“Dead Letter Exchanges”。<https://www.rabbitmq.com/docs/dlx>
- Microsoft，“Message expiration (Time to Live)”，Azure Service Bus 文档。<https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-expiration>
- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Wikipedia，“Time to live”。<https://en.wikipedia.org/wiki/Time_to_live>
