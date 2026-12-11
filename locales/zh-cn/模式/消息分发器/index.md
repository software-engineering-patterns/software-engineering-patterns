---
title: 消息分发器
slug: 消息分发器
category: enterprise-integration
kind: pattern
summary: 一个消费者从一个通道接收消息，并把每一条消息交给一个执行者，使许多执行者可以在单个端点之后协同工作。
aliases:
  - 分发器与执行者
  - Dispatcher and Performers
tags:
  - messaging
  - concurrency
  - integration
  - eip
related:
  - 竞争消费者
  - 事件驱动消费者
  - 基于内容的路由器
  - 选择性消费者
  - 线程池
  - 服务激活器
  - 顺序车队
  - 反应器
---
# 消息分发器

## 概要

消息分发器是一个通道上的单个消费者，它自己并不处理消息。它接收每一条消息，并把它传给一个执行者：一个从池中取出的工作者，或者一个按消息类型选择的处理器。因为有一个组件能看到每一条消息，所以它可以用独立的消费者所无法做到的方式协调执行者，例如让同一个订单的消息保持顺序，或者给每一种消息类型配备它自己的处理器。

## 别名

分发器与执行者（Dispatcher and Performers）。在框架内部，分发器常常是不可见的：一个监听器容器、一个执行器通道，或者一个“并行消费者”库。

## 意图

让多个执行者并发地处理来自一个通道的消息，同时由单个分发器控制每一条消息交给哪一个执行者以及何时交给它。

## 问题

一个仓库管理系统消费一个单一的订单事件流：`OrderPlaced`、`OrderAmended`、`OrderCanceled` 和 `StockReserved`。吞吐量超出了一个处理器线程的能力，所以团队尝试了[竞争消费者](../竞争消费者/)，在队列上启动了八个消费者进程。

吞吐量上去了，一种新的缺陷也随之而来。当一位客户下了一个订单并在两秒钟之后取消它时，这两个事件常常落到不同的消费者上。有时取消先被处理，找不到订单，于是被丢弃了；然后下单又为一个已经不存在的订单创建了一张拣货单。拣货员在货架之间穿行，寻找没有人想要的商品。

团队还发现，每一个消费者都打开了它自己的代理连接和数据库连接池，而他们想要的“每个处理器一种事件类型”的结构需要每种类型一个单独的队列和消费者，而上游团队并不愿意发布这些队列。

他们需要的是不同订单之间的并行性、同一个订单之内的严格顺序，以及一个把每一种事件类型路由到正确代码的地方，并且所有这些都不需要修改通道。

## 背景与制约因素

- **吞吐量。** 处理必须是并发的；一次只用一个处理器太慢了。
- **按键的顺序。** 关于同一个实体的消息必须按照到达的顺序处理，而不相关的实体可以并行进行。
- **共享资源。** 代理连接、会话和缓存代价高昂或者不是线程安全的，所以并不是每一个工作者都可以拥有它自己的一份。
- **专门化的处理。** 不同的消息类型需要不同的代码，但它们是在一个通道上到达的。
- **控制。** 必须有人来决定有多少工作处于处理中，以及何时停止接收消息。
- **简单性。** 协调逻辑很容易在细微之处出错，而每一个进程内的队列都是又一个让消息等待或丢失的地方。

## 解决方案

在通道上放一个分发器，并给它一组执行者。Hohpe 和 Woolf 把这个解决方案描述为一个“从一个通道消费消息并把它们分发给执行者”的分发器。分发器是代理看到的唯一消费者。对于每一条消息，它获取一个执行者，要么从一个池中取出任意一个空闲的执行者，要么根据消息的属性选择一个专门化的执行者，然后把消息交过去。执行者并发地处理消息，通常是在它们自己的线程或异步任务上。

这与竞争消费者的不同之处在于做出决定的地方。在竞争消费者中，由代理决定哪一个消费者得到一条消息，而消费者彼此之间一无所知。在消息分发器中，由你的代码在一个进程之内做出决定，所以它可以应用代理所不知道的规则：按键的顺序、基于类型的路由、优先级，或者一个由所有执行者共享的并发限制。

它也不同于一个[基于内容的路由器](../基于内容的路由器/)。一个路由器把消息发送到其他通道；一个分发器把它们交给同一个进程中的对象，中间没有额外的通道。它还不同于一个[选择性消费者](../选择性消费者/)，后者由消息系统在投递之前过滤消息；分发器接收所有的东西，然后再做决定。

参与者有：

- **分发器**：从通道消费，选择一个执行者，强制执行并发限制，并在执行者完成时确认或拒绝消息。
- **执行者**：完成工作的对象。它们可能是来自一个[线程池](../线程池/)的相同的工作者，也可能是按消息类型注册的专门化处理器。
- **分发策略**：选择一个执行者（任意空闲的、按类型、按键）以及对工作进行排序的规则。

## 结构

```mermaid
flowchart LR
    Q[(order-events queue)] --> D{Dispatcher}
    D -->|OrderPlaced| P1[Placement performer]
    D -->|OrderAmended| P2[Amendment performer]
    D -->|OrderCanceled| P3[Cancellation performer]
    D -->|StockReserved| P4[Reservation performer]
```

代理把每一条消息投递给分发器。分发器查看消息类型来选择一个执行者，并查看订单 ID 来选择一条通道（lane）。同一条通道中的消息一个接一个地运行；不同的通道并行运行，直到一个全局的限制。当一个执行者完成时，分发器向代理确认这条消息。

## 示例

这个分发器按类型路由订单事件，通过通道（以订单 ID 为键的 Promise 链）保持每个订单内的顺序，并为总的并发度设置上限。它的 `dispatch` 方法只在有一个空闲槽位时才会兑现，所以调用它的消费者在执行者忙碌时会自然地减速。

```typescript
interface InboundMessage {
  type: string;
  key: string; // the entity whose messages must stay in order
  body: unknown;
  ack(): Promise<void>;
  reject(requeue: boolean): Promise<void>;
}

type Performer = (body: unknown) => Promise<void>;

export class MessageDispatcher {
  private readonly performers = new Map<string, Performer>();
  private readonly lanes = new Map<string, Promise<void>>();
  private readonly waiting: Array<() => void> = [];
  private active = 0;

  constructor(private readonly maxInFlight: number) {}

  register<T>(type: string, parse: (raw: unknown) => T, perform: (msg: T) => Promise<void>): this {
    this.performers.set(type, (raw) => perform(parse(raw)));
    return this;
  }

  async dispatch(message: InboundMessage): Promise<void> {
    const performer = this.performers.get(message.type);
    if (!performer) {
      await message.reject(false); // unknown type: let the broker dead-letter it
      return;
    }

    await this.acquire();
    const previous = this.lanes.get(message.key) ?? Promise.resolve();
    const current = previous.then(async () => {
      try {
        await performer(message.body);
        await message.ack();
      } catch (error) {
        console.error(`${message.type} for ${message.key} failed`, error);
        await message.reject(false);
      } finally {
        this.release();
      }
    });
    this.lanes.set(message.key, current);
    void current.then(() => {
      if (this.lanes.get(message.key) === current) this.lanes.delete(message.key);
    });
  }

  async drain(): Promise<void> {
    await Promise.all([...this.lanes.values()]);
  }

  private acquire(): Promise<void> {
    if (this.active < this.maxInFlight) {
      this.active++;
      return Promise.resolve();
    }
    return new Promise((resolve) => this.waiting.push(resolve));
  }

  private release(): void {
    const next = this.waiting.shift();
    if (next) next(); // hand the slot straight to the next waiter
    else this.active--;
  }
}

// Usage
interface OrderPlaced { orderId: string; lines: Array<{ sku: string; quantity: number }> }
interface OrderCanceled { orderId: string; reason: string }

declare const pickLists: {
  create(orderId: string, lines: OrderPlaced["lines"]): Promise<void>;
  cancel(orderId: string): Promise<void>;
};
declare function subscribe(queue: string, onMessage: (m: InboundMessage) => Promise<void>): Promise<void>;

const dispatcher = new MessageDispatcher(16)
  .register("OrderPlaced", (raw) => raw as OrderPlaced, (e) => pickLists.create(e.orderId, e.lines))
  .register("OrderCanceled", (raw) => raw as OrderCanceled, (e) => pickLists.cancel(e.orderId));

// The consumer awaits dispatch, so it stops taking messages when all 16 slots are busy.
await subscribe("warehouse.order-events", (message) => dispatcher.dispatch(message));
```

有两个设计选择值得特别指出。通道无需锁就提供了每个订单内的顺序：订单 7781 的每一条消息都被链接到前一条消息之后，所以取消不可能超越下单，而订单 7782 则独立地进行。而槽位是在消息加入它的通道之前获取的，这让内存保持有界，但意味着一条在它的通道中排在一个缓慢的前驱之后等待的消息会占用一个槽位。在有许多热点键的情况下，可以考虑转而在通道内部获取槽位，代价是在内存中进行无界的排队。两种选择都不是免费的；选择你更能接受其失败模式的那一种。

## 何时使用

- 你需要并发，但有些消息（同一个客户、同一个订单、同一个账户）必须按顺序处理。
- 一个通道承载着好几种消息类型，而你希望每一种类型都由它自己的执行者来处理，而不引入更多的通道。
- 代理连接或会话代价高昂或者是单线程的，就像 Jakarta Messaging 的会话那样，所以你想要一个接收者为许多工作者提供消息。
- 你想要在一个进程中，对所有消息类型的处理中工作设置一个全局的限制。
- 代理无法很好地支持竞争消费者（例如，一个分区的日志，其中一个分区对应一个消费者），而你需要比分区数量更多的并行性。

## 何时不使用

- 消息是独立的、无序的。普通的[竞争消费者](../竞争消费者/)可以跨机器扩展，而不需要进程内的协调代码。
- 不同的消息类型应当有不同的部署、扩缩或所有权。用一个[基于内容的路由器](../基于内容的路由器/)或一个[数据类型通道](../数据类型通道/)把它们路由到单独的通道。
- 代理可以替你过滤。[选择性消费者](../选择性消费者/)让消息系统完成路由，这避免了接收消息只是为了丢弃它们。
- 你需要跨机器的按键顺序。一个进程内的分发器只在一个进程之内排序；使用分区或会话，参见[顺序车队](../顺序车队/)。
- 你的监听器框架已经提供了并发和按键的顺序。不要在它之上再构建第二个分发器。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 按键的顺序，加上跨键的并行性 | 顺序只在一个进程之内成立；一次再平衡或重启仍然可能重新排序 |
| 一个连接或会话为许多执行者提供消息 | 在那个进程中，分发器是唯一的吞吐量节点 |
| 无需额外的通道就能基于类型进行路由 | 消息在进程内存中等待，对代理的指标不可见 |
| 单个并发限制保护下游系统 | 确认成为你的责任，并且很容易出错 |
| 执行者保持简单，并且不知道消息传递的存在 | 如果在等待期间持有槽位，热点键可能会饿死其他工作 |

核心矛盾在于协调与简单性之间。竞争消费者免费给了你并行性，但对谁得到什么没有任何控制。一个分发器给了你那种控制，而作为交换，你拥有了一个进程内的调度器：它的队列、它的限制、它的确认逻辑以及它的关闭顺序。当按键的顺序或基于类型的路由是一项真正的需求时，这是值得的。当它不是时，就让代理来完成分发。

## 实现要点

- **根据执行者的结果进行确认，而不是在分发时确认。** 在消息被交出时就进行确认，如果进程在执行者完成之前死亡，消息就会丢失。
- **限制处理中的工作，并在接收时施加这个限制。** 让接收路径在执行者忙碌时等待，使积压保留在代理中，而不是保留在进程内存中。
- **留意确认的顺序。** 有些代理是累积确认的（Kafka 提交的是一个偏移量，而不是单独的消息）。在按键并行的情况下，只提交到已完成的最低偏移量为止，否则一次崩溃会跳过未完成的消息。诸如 Confluent 的 Parallel Consumer 之类的库为 Kafka 处理这种簿记工作。
- **留意[饥饿](https://en.wikipedia.org/wiki/Starvation_(computer_science))。** 单个热点键可能会无限期地占据它的通道；监控通道的长度，并考虑一个按键的限制。
- **在关闭时排空。** 停止接收，等待通道完成，然后关闭连接。
- **显式地测试顺序。** 为几个键输入交错的事件，并让执行者带有随机的延迟，然后断言每一个键的事件都是按顺序处理的。

## 已知应用

- Jakarta Messaging 定义了可选的应用服务器设施（`ConnectionConsumer` 和 `ServerSessionPool`），服务器通过它们接收消息并把它们交给一个会话池，这就是消息驱动 Bean 池背后的机制。
- Spring Integration 通过一个 `MessageDispatcher` 接口显式地对分发进行建模；执行器通道和负载均衡分发器把消息交给已订阅的处理器。
- Confluent 的 Parallel Consumer 库在一个消费者之内并发地处理 Kafka 记录，支持按键或按分区排序以及偏移量追踪。
- Apache Camel 记录了它的路由和选择器如何实现消息分发器模式。

## 相关模式

- [竞争消费者](../竞争消费者/)：由代理在独立的消费者之间分发消息；分发器在进程内完成这件事。
- [事件驱动消费者](../事件驱动消费者/)：分发器自身接收消息的常见方式。
- [基于内容的路由器](../基于内容的路由器/)：路由到通道，而不是路由到进程内的执行者。
- [选择性消费者](../选择性消费者/)：转而让消息系统为每个消费者选择消息。
- [线程池](../线程池/)：通用执行者的典型来源。
- [服务激活器](../服务激活器/)：执行者的一种常见形态，把消息变成一次服务调用。
- [顺序车队](../顺序车队/)：代理层面的按组顺序。
- [反应器](../反应器/)：一个相关的多路分解模式，针对的是 I/O 事件而不是消息。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。第 10 章“Messaging Endpoints”。
- Gregor Hohpe 和 Bobby Woolf，“Message Dispatcher”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageDispatcher.html>
- Apache Camel 文档，“Message Dispatcher”。<https://camel.apache.org/components/latest/eips/message-dispatcher.html>
- Spring Integration 参考文档，“Message Channel Implementations”。<https://docs.spring.io/spring-integration/reference/channel/implementations.html>
- Confluent，Parallel Consumer for Apache Kafka。<https://github.com/confluentinc/parallel-consumer>
- Jakarta EE，“Jakarta Messaging”规范。<https://jakarta.ee/specifications/messaging/>
- Douglas Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。
- Brian Goetz 等，*Java Concurrency in Practice*，Addison-Wesley，2006 年。第 6 章和第 8 章讲述了任务执行和线程池。
- Microsoft，“Sequential Convoy pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/sequential-convoy>
- Wikipedia，“Thread pool”。<https://en.wikipedia.org/wiki/Thread_pool>
