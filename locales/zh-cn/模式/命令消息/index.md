---
title: 命令消息
slug: 命令消息
category: enterprise-integration
kind: pattern
summary: 一条请求某一个特定的接收者执行一项动作的消息，携带着操作名称及其参数。
aliases: []
tags:
  - messaging
  - integration
  - asynchronous
  - distributed-systems
related:
  - 消息
  - 文档消息
  - 事件消息
  - 请求-应答
  - 命令模式
  - 点对点通道
  - 幂等接收者
  - 服务激活器
---
# 命令消息

## 概要

命令消息是一条目的在于让另一个应用程序去做某件事的[消息](../消息/)。它命名一项操作，例如“预留库存”或“发放退款”，并携带那项操作所需要的参数。它通过一个消息通道而不是一次直接调用来传递，所以即使接收者正忙或者离线，发送者也可以可靠地把工作交出去。

## 意图

通过把调用转换为一条消息系统可以存储、投递和重试的消息，可靠地、异步地调用另一个应用程序中的一个过程。

## 问题

你的订单服务需要库存服务在一位客户结账时预留库存。显而易见的做法是一次同步的 HTTP 调用：`POST /reservations`。这一直能用，直到库存服务正在部署、过载或者短暂地无法访问。那时结账会失败，或者挂起，或者（更糟的是）在库存服务实际上已经完成了预留之后超时，而没有人知道是否应该重试。

你可以在 HTTP 调用周围增加重试和超时，如果你保留它，你也应当这样做。但更深层的问题在于，订单服务只需要预留最终并且可靠地发生。它并不需要库存服务在同一时刻处于运行状态。一次[远程过程调用](https://en.wikipedia.org/wiki/Remote_procedure_call)在时间上把两个服务耦合在一起：两者都必须在运行、可以访问并且足够快，请求才能成功。

消息传递消除了这种时间上的耦合，但一个原始的消息通道只是移动字节。如果你把“一些关于订单 1042 的数据”放到一个队列上，接收者就必须猜测你想用它做什么。你需要一种方式，通过一个不要求接收者此刻正在监听的通道，说出“请做这件具体的事情”。

## 背景与制约因素

- **时间上的耦合代价高昂。** 每当被调用者不可用时，同步调用就会失败，而可用性是相乘的：两个各为 99.9% 的服务合在一起会低于 99.9%。
- **有些工作在效果上必须恰好发生一次。** 把库存预留两次或者把一张卡扣款两次是真正的业务错误，而消息系统通常至少投递一次。
- **发送者知道它想要什么。** 与一个事件不同，一个命令表达的是从发送者角度出发的意图，而发送者为那个请求承担责任。
- **接收者拥有决定权。** 库存服务仍然可以拒绝一次预留（缺货、未知的仓库）。一个命令是一个请求，而不是一个保证。
- **常常需要结果。** 许多命令最终都需要一个答案，这就引入了回复通道和关联。
- **命令会过时。** 一个在队列中待了六个小时的“为结账预留库存”命令，到它运行的时候可能已经比毫无用处还要糟糕。

## 解决方案

把请求打包成一条消息，它的消息体（或一个消息头）命名操作，而它的消息体携带参数。通过一个[点对点通道](../点对点通道/)发送它，使每一个命令都恰好由一个消费者处理。接收应用程序读取消息，根据操作名称分派给正确的处理器，然后执行工作。

在 *Enterprise Integration Patterns* 中，Gregor Hohpe 和 Bobby Woolf 把命令消息描述为一次过程调用在消息传递中的对应物，并指出消息系统并没有特殊的“命令”消息类型：一条命令消息就是一条普通的消息，只不过它的内容恰好是一个命令。区别存在于你的设计和命名之中，而不在代理之中。一条 SOAP 请求消息就是一个经典的例子。

参与者有：

- **发送者**：想要执行这项动作的应用程序。它构建命令并把它放到通道上。
- **命令消息**：携带一个类型（操作名称，最好带有版本）、一个唯一的消息标识符、参数，以及诸如一个过期时间和一个[返回地址](../返回地址/)之类的可选元数据。
- **命令通道**：通常是一个由接收者拥有的点对点队列。接收者的好几个实例可以作为[竞争消费者](../竞争消费者/)共享它。
- **接收者**：拥有这项操作的应用程序。常常由一个[服务激活器](../服务激活器/)把消息桥接到一个普通的服务方法。

EIP 目录中有三种消息类型，按照发送者的期望来区分它们会有所帮助：

- 一条命令消息说“做这件事”，并被寄送给一个所有者。
- 一条[文档消息](../文档消息/)说“这里有一些数据”，并把如何使用它留给接收者。
- 一条[事件消息](../事件消息/)说“这件事发生了”，并且不在乎谁（如果有的话）会做出反应。

在对象层面上的同一个思想是四人组的[命令模式](../命令模式/)，它把一个请求变成一个对象。一条命令消息就是那个对象被序列化并跨越一条进程边界发送出去。

## 结构

```mermaid
sequenceDiagram
    participant O as Order service (sender)
    participant Q as inventory.commands queue
    participant I as Inventory service (receiver)
    O->>Q: ReserveStock {orderId, lines} + messageId, type, expiresAt
    Note over O: Checkout continues; no waiting on inventory
    Q-->>I: deliver (at least once)
    I->>I: check expiry, deduplicate by messageId
    I->>I: dispatch on type to ReserveStock handler
    I-->>Q: acknowledge
```

订单服务把一个 `ReserveStock` 命令放到库存服务的命令队列上，然后继续前进。代理保存这条消息，直到一个库存实例取走它。接收者检查命令是否已经过期，如果它已经处理过同一个消息标识符就跳过它，根据消息类型进行分派，运行处理器，并且只在那之后才确认消息。如果接收者在中途崩溃，代理会重新投递。

## 示例

发送者和接收者共享一小组有类型的命令定义。代理客户端被声明为一个接口，因为无论通道是 RabbitMQ、Azure Service Bus、Amazon SQS 还是一个 JMS 队列，这个模式都是相同的。

```typescript
export interface MessageHeaders {
  messageId: string;
  messageType: string; // operation name, versioned
  sentAt: string;      // ISO 8601
  replyTo?: string;
  correlationId?: string;
  expiresAt?: string;
}

export interface Message<TBody = unknown> {
  headers: MessageHeaders;
  body: TBody;
}

export interface MessageProducer {
  send(channel: string, message: Message): Promise<void>;
}

export interface MessageConsumer {
  subscribe(channel: string, handler: (message: Message) => Promise<void>): void;
}

// Commands are named in the imperative and addressed to one owner.
export interface ReserveStock {
  orderId: string;
  warehouseId: string;
  lines: { sku: string; quantity: number }[];
}

export interface ReleaseStock {
  orderId: string;
  reason: "order-canceled" | "payment-failed";
}

export type InventoryCommand =
  | { type: "inventory.ReserveStock.v1"; body: ReserveStock }
  | { type: "inventory.ReleaseStock.v1"; body: ReleaseStock };

type CommandType = InventoryCommand["type"];
type BodyOf<T extends CommandType> = Extract<InventoryCommand, { type: T }>["body"];

const COMMAND_TYPES: ReadonlySet<string> = new Set<CommandType>([
  "inventory.ReserveStock.v1",
  "inventory.ReleaseStock.v1",
]);

function isCommandType(type: string): type is CommandType {
  return COMMAND_TYPES.has(type);
}

export const INVENTORY_COMMANDS = "inventory.commands";
```

发送方把通道包装在一个小的有类型的客户端中，使调用者无法发送一个拼写错误的命令。

```typescript
export class InventoryCommandSender {
  constructor(private readonly producer: MessageProducer) {}

  async send(
    command: InventoryCommand,
    options: { replyTo?: string; ttlMs?: number } = {},
  ): Promise<string> {
    const now = new Date();
    const messageId = crypto.randomUUID();
    await this.producer.send(INVENTORY_COMMANDS, {
      headers: {
        messageId,
        messageType: command.type,
        sentAt: now.toISOString(),
        ...(options.replyTo ? { replyTo: options.replyTo } : {}),
        ...(options.ttlMs
          ? { expiresAt: new Date(now.getTime() + options.ttlMs).toISOString() }
          : {}),
      },
      body: command.body,
    });
    return messageId;
  }
}
```

接收者根据消息类型进行分派。它丢弃过期的命令，把未知的类型路由到一个无效消息通道而不是崩溃，并忽略重复的消息。

```typescript
type HandlerMap = {
  [T in CommandType]: (body: BodyOf<T>, headers: MessageHeaders) => Promise<void>;
};

export interface ProcessedMessageStore {
  has(messageId: string): Promise<boolean>;
  add(messageId: string): Promise<void>;
}

export class InventoryCommandProcessor {
  constructor(
    private readonly handlers: HandlerMap,
    private readonly processed: ProcessedMessageStore,
    private readonly producer: MessageProducer,
    private readonly now: () => number = Date.now,
  ) {}

  async onMessage(message: Message): Promise<void> {
    const { headers } = message;

    if (headers.expiresAt && Date.parse(headers.expiresAt) < this.now()) {
      return; // stale command: acknowledge and drop
    }
    if (!isCommandType(headers.messageType)) {
      await this.producer.send("inventory.invalid", message);
      return;
    }
    if (await this.processed.has(headers.messageId)) {
      return; // redelivery of a command we already handled
    }

    // Validate message.body against the command's schema before this cast in production.
    const handler = this.handlers[headers.messageType] as (
      body: unknown,
      headers: MessageHeaders,
    ) => Promise<void>;
    await handler(message.body, headers);
    await this.processed.add(headers.messageId);
  }
}
```

在每一个服务中把它们连接起来：

```typescript
interface StockLedger {
  reserve(orderId: string, warehouseId: string, lines: ReserveStock["lines"]): Promise<void>;
  release(orderId: string): Promise<void>;
}

declare const broker: MessageProducer & MessageConsumer;
declare const processedStore: ProcessedMessageStore;
declare const stock: StockLedger;

// Inventory service: one owner for these commands.
const processor = new InventoryCommandProcessor(
  {
    "inventory.ReserveStock.v1": (cmd) => stock.reserve(cmd.orderId, cmd.warehouseId, cmd.lines),
    "inventory.ReleaseStock.v1": (cmd) => stock.release(cmd.orderId),
  },
  processedStore,
  broker,
);
broker.subscribe(INVENTORY_COMMANDS, (message) => processor.onMessage(message));

// Order service: ask for a reservation and keep going.
const inventory = new InventoryCommandSender(broker);
await inventory.send(
  {
    type: "inventory.ReserveStock.v1",
    body: { orderId: "ord-1042", warehouseId: "wh-east", lines: [{ sku: "KB-201", quantity: 2 }] },
  },
  { replyTo: "orders.inventory-replies", ttlMs: 15 * 60_000 },
);
```

有两个细节很重要。先 `has` 再 `add` 的序列不是原子的：在生产环境中，在与库存变化相同的数据库事务中记录消息标识符，这就是[幂等接收者](../幂等接收者/)模式。而回复通道是可选的：如果订单服务需要知道预留是否成功，它就提供一个返回地址，而库存服务以一条回复进行应答，正如[请求-应答](../请求-应答/)中所描述的那样。

## 何时使用

- 一个服务需要另一个服务执行一项它所拥有的动作，而这项动作可以在发送者继续前进之后才完成。
- 接收者有时可能不可用或很慢，而你希望工作排队等待，而不是失败。
- 你想要均衡负载：一阵结账流量的突发变成一个由库存服务按照它自己的节奏清空的队列。
- 工作代价高昂或者运行时间很长（报表生成、视频转码、批量电子邮件），不应当占着一个 HTTP 连接不放。
- 你在编排一个多步骤的流程，例如一个[Saga 模式](../saga-模式/)编排器告诉参与者下一步做什么。

## 何时不使用

- 调用者现在就需要答案以继续一次用户交互，而这项操作很快。一次带有超时的直接同步调用更简单，也更容易调试。
- 你想告诉全世界某件事发生了，并让其他人决定做什么。那是一条[事件消息](../事件消息/)；把它伪装成一个命令会把发送者与每一个反应者耦合在一起。
- 你只需要交出数据，而由接收者决定如何使用它。发送一条[文档消息](../文档消息/)。
- 操作无法被做成幂等的，你也无法去重，而代理却至少投递一次。先解决这个问题，否则你会对某人重复扣款。
- 许多接收者都应当对同一个请求采取行动。命令只有一个所有者；把一个命令扇出给好几个处理器，通常表明它其实是一个事件。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 消除了时间上的耦合：在命令被发送时，接收者不必在线 | 发送者不再能立即知道动作是否成功了 |
| 代理会存储并重新投递，所以暂时性的失败不会丢失工作 | 至少一次投递迫使处理器必须是幂等的，或者必须进行去重 |
| 队列吸收突发，并让接收者可以作为竞争消费者进行扩展 | 增加了一个需要运维、监控和保护的代理 |
| 显式的、有类型的操作让服务之间的契约变得清晰 | 发送者和接收者共享一套命令词汇，这是一种耦合 |
| 天然适合编排和长时间运行的工作 | 比来自一次直接调用的堆栈跟踪更难调试 |

核心矛盾在于可靠性与即时性之间。一条命令消息用一个即时的答案换取了请求最终会被处理的保证，即使是在停机期间。当业务可以容忍几秒钟的“预留待定”时，这是一笔好交易；而当一位用户正盯着一个旋转图标等待一个是或否时，这就是一笔坏交易。按操作而不是按系统来做决定：许多团队对查询使用同步调用，而对那些重要的状态变化使用命令消息。

## 实现要点

- **以祈使语气命名命令。** `ReserveStock`、`IssueRefund`、`SendInvoice`。过去时的名称（`StockReserved`）属于事件，把它们混在一起会让每个人都感到困惑。
- **为类型标注版本。** 在消息类型或一个[格式指示符](../格式指示符/)消息头中放入一个版本，使接收者可以在一次发布期间同时支持新旧两种形状。
- **设置一个过期时间。** 与一次用户操作绑定在一起的命令会很快失去价值。一个[消息过期](../消息过期/)消息头让代理或接收者可以丢弃它们。
- **把拒绝当作一种正常的结果。** “缺货”是一个业务结果，而不是一个异常。把它作为一条回复或一个事件发送出去；不要让它把消息永远弹到死信队列中。
- **路由毒消息。** 一个反复失败的命令应当在有限次数的尝试之后落到一个[死信通道](../死信通道/)中，并带有足以诊断它的消息头。
- **可靠地发布。** 如果发送者修改了它自己的数据库并发送了一个命令，就使用一个[事务发件箱](../事务发件箱/)，使两者无法出现分歧。
- **在没有代理的情况下测试处理器。** 因为处理器接受的是一个普通的 `Message`，单元测试可以直接向它喂消息，包括重复的和过期的消息。

## 已知应用

- NServiceBus 在它的 API 中区分命令和事件：命令被发送给一个逻辑端点，事件被发布给订阅者，并且默认情况下框架会拒绝发布一个命令或发送一个事件的尝试。
- MassTransit 出于同样的原因提供了单独的 `Send`（发送到一个特定的队列）和 `Publish`（发布给订阅者）操作。
- Jakarta Messaging（前身为 JMS）没有它自己的命令类型；命令消息是一个队列上的普通消息，常常带有一个命名操作的 `JMSType` 或自定义属性。
- 基于 JMS 的 SOAP 和基于 HTTP 的 SOAP 请求消息都是命令消息：消息体命名了一项操作及其参数。
- 诸如 Eventuate Tram 之类的 Saga 框架从编排器向参与者服务发送命令消息，并在一个回复通道上接收回复。

## 相关模式

- [消息](../消息/)：一般性的模式；一条命令消息是它的意图之一。
- [文档消息](../文档消息/)：携带数据供接收者按照它认为合适的方式使用，不请求任何动作。
- [事件消息](../事件消息/)：向任何感兴趣的订阅者宣告一个事实；发送者不请求任何东西。
- [命令模式](../命令模式/)：一条命令消息跨越网络进行序列化的那个进程内对象模式。
- [请求-应答](../请求-应答/)：当发送者需要一个结果时，把一个命令与一条回复配对。
- [点对点通道](../点对点通道/)：命令的常用通道，使一个接收者执行这项动作。
- [幂等接收者](../幂等接收者/)：让重新投递的命令变得安全。
- [服务激活器](../服务激活器/)：把一个传入的命令连接到一个普通的服务方法。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。这个模式的出处。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Command Message”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/CommandMessage.html>
- Gregor Hohpe，“Message Construction”（对命令消息、文档消息和事件消息的介绍），enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageConstructionIntro.html>
- Chris Richardson，*Microservices Patterns*，Manning，2018 年，第 3 章和第 4 章关于消息传递与 Saga 的内容。<https://www.manning.com/books/microservices-patterns>
- Chris Richardson，“Pattern: Messaging”，microservices.io。<https://microservices.io/patterns/communication-style/messaging.html>
- Martin Fowler，“What do you mean by 'Event-Driven'?”，martinfowler.com，2017 年。有助于把命令与事件通知区分开来。<https://martinfowler.com/articles/201701-event-driven.html>
- Microsoft，“Asynchronous messaging options”，Azure 架构中心。讨论了 Azure 消息服务中的命令与事件。<https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/messaging>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。对象层面的命令模式。
- Wikipedia，“Message-oriented middleware”。<https://en.wikipedia.org/wiki/Message-oriented_middleware>
