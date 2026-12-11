---
title: 消息端点
slug: 消息端点
category: enterprise-integration
kind: pattern
summary: 应用程序中把它连接到一个消息通道的那一部分，使代码的其余部分可以在对消息传递一无所知的情况下发送和接收数据。
aliases:
  - 端点
  - Endpoint
tags:
  - messaging
  - integration
  - encapsulation
  - eip
related:
  - 消息网关
  - 服务激活器
  - 通道适配器
  - 消息映射器
  - 轮询消费者
  - 事件驱动消费者
  - 事务性客户端
  - 消息通道
---
# 消息端点

## 概要

消息端点是位于一个应用程序与消息系统（即[面向消息的中间件](https://en.wikipedia.org/wiki/Message-oriented_middleware)）之间的代码。在发送一方，它把应用数据转换为消息并把它们放到一个通道上；在接收一方，它从一个通道取下消息，并把它们转换回应用程序能理解的调用。关于代理、序列化、消息头、确认和重试的一切都留在端点内部，所以应用程序的其余部分只处理它自己的领域类型。

## 别名

端点（Endpoint）。大多数集成框架用这个词来指代任何连接到一个通道上的组件。

## 意图

通过一个既了解应用程序的接口、又了解消息系统的客户端 API 的专门代码层，把一个应用程序连接到一个消息通道，使任何一方都不必了解另一方。

## 问题

考虑一个库存服务，它必须通过预留库存来对新订单做出反应，并且必须在库存不足时发出通告。第一个实现直接从领域代码中调用代理客户端库。`reserveStock` 函数打开一个通道，解析一个 JSON 缓冲区，检查一个消息头以找出消息版本，调用业务逻辑，确认投递标签，并捕获错误以决定是否重新入队。三个文件之外的 `adjustStock` 函数手工构建一个 JSON 负载，设置一个内容类型，生成一个消息 ID，然后发布到一个硬编码的交换器名称。

六个月之后，团队想要从一个代理迁移到另一个代理。每一个触及库存逻辑的文件都导入了代理库，而每一个单元测试都需要一个伪造的代理。更糟的是，确认逻辑被复制到了四个处理器中，而其中一个在数据库写入提交之前就进行了确认，所以在错误的时刻发生一次崩溃就会悄无声息地丢失一次预留。

领域代码应当关乎库存。消息传递的细节应当住在一个地方，只构建一次，并且构建得正确。

## 背景与制约因素

- **消息 API 是低层次的。** 连接、通道、投递标签、预取计数和确认模式与你的业务毫无关系。
- **应用程序以领域术语来思考。** 一个服务想要调用 `reserve(orderId, lines)`，而不是解码一个字节缓冲区。
- **正确性住在细节之中。** 何时确认、如何处理毒消息，以及如何传播关联 ID，当每一个处理器都手工处理这些事情时，很容易出错。
- **可测试性。** 领域逻辑应当无需代理就能测试。消息传递的行为应当无需领域就能测试。
- **可移植性。** 代理会更换。导入客户端库的文件越少，更换的代价就越低。
- **封装是有代价的。** 一个只是重命名代理 API 的薄包装，只增加了间接性，而没有带来价值。

## 解决方案

在应用程序触及一个通道的每一个地方，编写一个消息端点。端点是应用程序所拥有的代码，它同时为应用程序和消息客户端而定制。Hohpe 和 Woolf 把一个端点描述为要么是一个发送者，要么是一个接收者；一个实例不会两者兼任，并且它被绑定到一个特定的通道。一个在好几个通道上发送和接收的应用程序有好几个端点。

一个发送端点：

1. 从应用程序接受一个领域命令或事件。
2. 把它转换为一条消息：选择一种消息体格式，添加消息头（类型、版本、关联 ID、时间戳），然后进行序列化。转换步骤常常是一个[消息映射器](../消息映射器/)。
3. 把它发布到通道，并以领域术语报告成功或失败。

一个接收端点：

1. 从通道获取消息，要么通过拉取（[轮询消费者](../轮询消费者/)），要么通过被调用（[事件驱动消费者](../事件驱动消费者/)）。
2. 校验并反序列化消息，拒绝它无法处理的东西。
3. 调用应用程序，通常是一个服务方法。做这件事的端点是一个[服务激活器](../服务激活器/)。
4. 根据结果确认、重试或拒绝消息，常常是在一个事务之中（[事务性客户端](../事务性客户端/)）。

消息端点是一个总称。上面提到的大多数模式描述的是一个端点的某一个方面：它如何向应用程序呈现自己（[消息网关](../消息网关/)），它如何消费（[轮询消费者](../轮询消费者/)、[事件驱动消费者](../事件驱动消费者/)、[竞争消费者](../竞争消费者/)、[选择性消费者](../选择性消费者/)），它如何处理事务和重复（[事务性客户端](../事务性客户端/)、[幂等接收者](../幂等接收者/)），以及它如何调用应用程序（[服务激活器](../服务激活器/)）。一个[通道适配器](../通道适配器/)是一个你附加到一个从未为消息传递而设计的应用程序（例如一个数据库或一个遗留系统）上的端点。

## 结构

```mermaid
flowchart LR
    subgraph Inventory service
        D[Domain logic<br/>InventoryService]
        SE[Sending endpoint<br/>StockEventsPublisher]
        RE[Receiving endpoint<br/>OrderPlacedReceiver]
    end
    IN[(orders.placed)] --> RE
    RE -->|reserve| D
    D -->|stockLow| SE
    SE --> OUT[(inventory.stock-low)]
```

中间的领域逻辑不导入任何消息传递代码。接收端点被绑定到 `orders.placed`；它解码消息并调用领域。领域通过一个它所拥有的接口调用发送端点，而端点发布到 `inventory.stock-low`。更换代理意味着重写两个小类。

## 示例

领域拥有它的接口。它以它自己的术语声明它需要发布什么：

```typescript
// Domain layer: no messaging imports.
export interface StockLevelEvents {
  stockLow(event: { sku: string; available: number; threshold: number }): Promise<void>;
}

export class OutOfStockError extends Error {
  constructor(public readonly sku: string) {
    super("Out of stock: " + sku);
  }
}

export class InventoryService {
  constructor(
    private readonly repo: { reserve(orderId: string, sku: string, qty: number): Promise<number> },
    private readonly events: StockLevelEvents,
    private readonly lowStockThreshold = 10,
  ) {}

  async reserve(orderId: string, lines: { sku: string; quantity: number }[]): Promise<void> {
    for (const line of lines) {
      const remaining = await this.repo.reserve(orderId, line.sku, line.quantity);
      if (remaining < this.lowStockThreshold) {
        await this.events.stockLow({ sku: line.sku, available: remaining, threshold: this.lowStockThreshold });
      }
    }
  }
}
```

消息客户端由一个小接口来描述。任何真实的代理库都可以位于它之后：

```typescript
export interface Delivery {
  body: Uint8Array;
  headers: Record<string, string>;
  ack(): Promise<void>;
  reject(requeue: boolean): Promise<void>;
}

export interface BrokerClient {
  publish(channel: string, body: Uint8Array, headers: Record<string, string>): Promise<void>;
  consume(channel: string, onDelivery: (d: Delivery) => Promise<void>): Promise<() => Promise<void>>;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();
```

发送端点实现了领域的接口，并了解通道、消息头和序列化：

```typescript
export class StockEventsPublisher implements StockLevelEvents {
  private static readonly channel = "inventory.stock-low";

  constructor(private readonly broker: BrokerClient, private readonly source = "inventory-service") {}

  async stockLow(event: { sku: string; available: number; threshold: number }): Promise<void> {
    await this.broker.publish(StockEventsPublisher.channel, encoder.encode(JSON.stringify(event)), {
      "message-id": crypto.randomUUID(),
      "message-type": "StockLow",
      "message-version": "1",
      "content-type": "application/json",
      source: this.source,
      "occurred-at": new Date().toISOString(),
    });
  }
}
```

接收端点被绑定到一个通道，进行解码，调用领域，并拥有确认策略：

```typescript
interface OrderPlacedMessage {
  orderId: string;
  lines: { sku: string; quantity: number }[];
}

function parseOrderPlaced(d: Delivery): OrderPlacedMessage | undefined {
  if (d.headers["message-type"] !== "OrderPlaced") return undefined;
  try {
    const value = JSON.parse(decoder.decode(d.body)) as Partial<OrderPlacedMessage>;
    return typeof value.orderId === "string" && Array.isArray(value.lines) ? (value as OrderPlacedMessage) : undefined;
  } catch {
    return undefined;
  }
}

export class OrderPlacedReceiver {
  private static readonly channel = "orders.placed";

  constructor(
    private readonly broker: BrokerClient,
    private readonly inventory: InventoryService,
    private readonly log: Pick<Console, "info" | "warn" | "error">,
  ) {}

  start(): Promise<() => Promise<void>> {
    return this.broker.consume(OrderPlacedReceiver.channel, (d) => this.handle(d));
  }

  private async handle(d: Delivery): Promise<void> {
    const message = parseOrderPlaced(d);
    if (!message) {
      this.log.warn("rejecting malformed message", { id: d.headers["message-id"] });
      await d.reject(false); // broker dead-letters it; retrying will not help
      return;
    }
    try {
      await this.inventory.reserve(message.orderId, message.lines);
      await d.ack(); // only after the reservation is committed
    } catch (error) {
      if (error instanceof OutOfStockError) {
        this.log.info("out of stock, not retrying", { orderId: message.orderId, sku: error.sku });
        await d.ack();
        return;
      }
      this.log.error("transient failure, requeueing", { orderId: message.orderId, error });
      await d.reject(true);
    }
  }
}
```

组装发生在启动时，这是唯一了解双方的地方：

```typescript
declare const broker: BrokerClient;
declare const stockRepository: { reserve(orderId: string, sku: string, qty: number): Promise<number> };

const inventory = new InventoryService(stockRepository, new StockEventsPublisher(broker));
const stopReceiving = await new OrderPlacedReceiver(broker, inventory, console).start();
```

现在 `InventoryService` 可以用一个伪造的 `StockLevelEvents` 和一个内存中的仓储进行单元测试。端点则用一个伪造的 `BrokerClient` 单独进行测试，在那里你可以断言一条格式错误的消息会被拒绝而不会重新入队，以及确认发生在预留之后。

## 何时使用

- 任何发送或接收消息的应用程序。每一个消息客户端都有端点；问题在于你是设计它们，还是任由它们自然形成。
- 你希望领域代码在没有代理概念的情况下可测试、可读。
- 否则好几个处理器就会重复确认、重试、校验和消息头逻辑。
- 你预期会更换代理，在不同的环境中针对不同的代理运行，或者为同一项操作同时支持消息传递和 HTTP。
- 你需要一个地方来强制执行横切的约定：消息 ID、关联、追踪消息头、模式版本。

## 何时不使用

- 一个发布少量消息的简短脚本或一次性工具。一个薄包装的代价可能比它节省的更多。
- 当一个框架已经提供了端点层（例如注解驱动的监听器），而你的代码只是处理器时。不要包装那个包装器；编写一个[服务激活器](../服务激活器/)方法，并配置框架。
- 当应用程序无法被修改时，例如一个套装产品或一个数据库。改为在它之外使用一个[通道适配器](../通道适配器/)。
- 当你想要隐藏这次调用是异步的这一事实时。一个假装一项远程的、最终一致的操作是一次本地同步调用的端点，会招致误用；在接口中把异步性暴露出来。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 领域代码摆脱了代理 API，更容易测试 | 又一层需要编写和维护的代码 |
| 确认、重试和校验规则在每个通道上都住在一个地方 | 一个有泄漏的端点（暴露投递标签或代理错误）带不来任何好处 |
| 更换代理只触及端点 | 最小公分母式的接口可能会隐藏有用的代理特性 |
| 约定的天然归宿：ID、关联、追踪、版本管理 | 许多通道意味着许多端点，这可能会让人感觉重复 |
| 进行契约测试和集成测试的清晰接缝 | 把消息传递隐藏得太好，可能会让异步行为看起来像是同步的 |

核心矛盾在于隔离与保真之间。一个好的端点把领域与消息传递隔离得如此彻底，以至于领域可以改由 HTTP 或一个测试工具来驱动。但消息传递有真实的语义（至少一次投递、顺序、延迟、失败模式），应用程序仍然必须尊重它们。最好的端点隐藏机制而暴露语义：它们处理字节和确认，同时它们的接口让人一眼就能看出，一次调用可能会被投递两次、被延后投递，或者根本不被投递。

## 实现要点

- **在副作用提交之后再确认。** 确认得太早，一次崩溃会丢失消息；确认得太晚，你会处理它两次。把至少一次投递与一个[幂等接收者](../幂等接收者/)配对。
- **区分毒消息与暂时性失败。** 格式错误或永久无效的消息应当立即进入一个[无效消息通道](../无效消息通道/)或[死信通道](../死信通道/)。暂时性的失败值得一次有次数限制的重试。
- **可靠地发布。** 在一次数据库提交之后发布一个事件，如果进程在两者之间崩溃，就可能会丢失这个事件。[事务性发件箱](../事务发件箱/)模式让端点写入数据库，并让一个中继来发布。
- **让领域接口保持异步。** 返回 promise，并避免那些看似同步、阻塞等待回复的请求方法，除非你显式地实现了[请求-回复](../请求-应答/)。
- **一个端点，一个通道，一个方向。** 把发送和接收拆分为单独的类，让每一个都保持小巧并且可测试。
- **传播上下文。** 把关联 ID 和追踪上下文从传入的消息复制到传出的消息。诸如 CloudEvents 和 W3C Trace Context 之类的标准为它们提供了共享的名称。

## 已知应用

- Jakarta Messaging（前身为 Java 消息服务，JMS）把消息生产者和消费者定义为 Java 应用程序的端点 API。
- Spring Integration 把每一个连接到一个通道上的组件都建模为一个端点，并有轮询和事件驱动两种变体。
- Apache Camel 的路由端点是诸如队列、主题或文件之类的 URI，每一个都由一个组件来实现。
- 面向 .NET 的 MassTransit 和 NServiceBus 围绕接收端点和消息处理器来组织应用程序。

## 相关模式

- [消息网关](../消息网关/)：一个向应用程序呈现一个领域特定的接口、并完全隐藏消息传递的端点。
- [服务激活器](../服务激活器/)：一个调用一个现有服务的接收端点，既可以从消息传递中使用，也可以从其他调用者使用。
- [通道适配器](../通道适配器/)：一个用于无法被修改为自己使用消息传递的应用程序的端点。
- [消息映射器](../消息映射器/)：一个端点中在领域对象与消息之间进行转换的那一部分。
- [轮询消费者](../轮询消费者/)和[事件驱动消费者](../事件驱动消费者/)：一个接收端点获取消息的两种方式。
- [事务性客户端](../事务性客户端/)：一个把发送或接收与一个事务绑定在一起的端点。
- [消息通道](../消息通道/)：每一个端点所连接的东西。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。第 3 章介绍了消息端点；第 10 章“Messaging Endpoints”讲述了它的各种变体。
- Gregor Hohpe 和 Bobby Woolf，“Message Endpoint”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageEndpoint.html>
- Spring Integration 参考文档，“Message Endpoints”。<https://docs.spring.io/spring-integration/reference/endpoint.html>
- Spring Integration 参考文档，“Messaging Gateways”。<https://docs.spring.io/spring-integration/reference/gateway.html>
- Jakarta EE，“Jakarta Messaging”规范。<https://jakarta.ee/specifications/messaging/>
- Chris Richardson，*Microservices Patterns*，Manning，2018 年。第 3 章讲述了基于消息传递的进程间通信以及事务性发件箱。
- Chris Richardson，“Pattern: Messaging”，microservices.io。<https://microservices.io/patterns/communication-style/messaging.html>
- CloudEvents 规范。<https://cloudevents.io/>
- Wikipedia，“Message-oriented middleware”。<https://en.wikipedia.org/wiki/Message-oriented_middleware>
