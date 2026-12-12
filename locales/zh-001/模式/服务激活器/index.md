---
title: 服务激活器
slug: 服务激活器
category: enterprise-integration
kind: pattern
summary: 一个薄的消息端点，它接收一条消息，把它变成对一个应用程序服务的普通调用，并把任何结果作为一条回复发送回去。
aliases:
  - Service Activator
tags:
  - messaging
  - endpoints
  - integration
  - decoupling
related:
  - 消息网关
  - 通道适配器
  - 事件驱动消费者
  - 请求-应答
  - 命令消息
  - 服务层
  - 无效消息通道
  - 返回地址
---
# 服务激活器

## 概要

服务激活器把一个消息通道连接到一个普通的应用程序服务。它接收一条消息，提取数据，以任何其他客户端都会采用的同样方式调用服务，并且如果调用返回了某些东西，就把结果打包成一条回复消息。服务本身永远不知道它是通过消息传递被调用的，所以同样的代码可以服务于 HTTP 请求、批处理作业、测试和队列。

## 别名

Service Activator。

## 意图

让一个应用程序向消息客户端暴露一个服务，而不在服务内部放置任何消息代码，使服务可以被同步地、异步地或者从不同的消息技术中调用。

## 问题

你的库存团队有一个经过充分测试的 `InventoryService.reserve(sku, quantity, orderId)` 方法。店面通过 HTTP 调用它。现在，运行在一个消息代理上的订单管道需要异步地预留库存，而一个仓库系统想要通过另一个队列、用一个略有不同的信封发送预留命令。

诱人的捷径是让 `InventoryService` 自己从队列中读取：在构造函数中订阅，在方法中解析 JSON，在最后进行确认。不出一个月，服务中就混入了代理的导入、重试标志和回复队列名称，与业务逻辑纠缠在一起。单元测试需要一个伪造的代理。HTTP 路径开始携带那些只对消息才有意义的字段。而当仓库集成带着它自己的消息格式到来时，你要么复制业务方法，要么教它理解第二种信封。

真正的需求要狭窄得多：必须有某种东西位于通道与服务之间，承担每一个消息传递方面的关注点，并让服务保持为一个普通的方法调用。

## 背景与制约因素

- **业务逻辑应当与传输无关。** 一个只有在从一个队列中被调用时才能工作的服务更难测试和重用。
- **消息传递有它自己的关注点。** 反序列化、消息头处理、确认、回复寻址、关联、错误路由和事务都需要一个归宿。
- **一个服务，多个入口点。** 同一个操作可能通过 HTTP、一个调度器以及好几个使用不同消息格式的通道被调用。
- **同步的服务，异步的调用者。** 服务可能是一个快速的本地方法调用；调用者可能在另一个大洲，并期望在几分钟之后得到一个答复。
- **错误有不同的含义。** 一条格式错误的消息不同于一次业务拒绝，而两者又都不同于一次暂时性的数据库中断。
- **薄是好的，不可见则是有风险的。** 一个非常通用的、基于反射的激活器可以节省代码，但隐藏了哪些消息调用了哪些方法。

## 解决方案

在通道与服务之间放置一个服务激活器。激活器是一个承担四项工作的[消息端点](../消息端点/)：

1. **接收**来自通道的一条消息，作为一个[事件驱动消费者](../事件驱动消费者/)或一个[轮询消费者](../轮询消费者/)。
2. **转换**消息为服务的参数，校验结构和类型。
3. **调用**服务，就像任何其他客户端一样，通常是调用一个[服务层](../服务层/)对象上的一个方法。
4. **回复**，对于双向的交互，把返回值包裹在一条回复消息中，把它发送到请求的[返回地址](../返回地址/)，并复制请求的[关联标识符](../关联标识符/)。

参与者有：

- **请求通道**：调用者发送[命令消息](../命令消息/)或文档的地方。
- **服务激活器**：承担所有的消息传递细节，包括确认和错误路由。
- **服务**：没有任何消息传递依赖的普通应用程序代码。
- **回复通道**（可选）：结果去往的地方，由请求选择。
- **无效消息通道**：激活器发送它无法解释的消息的地方。

一个激活器可以硬性地连接到一个操作，也可以根据一个消息类型或消息头分派到好几个操作。Hohpe 和 Woolf 指出，它可以是单向的（即发即忘），也可以是双向的（[请求-应答](../请求-应答/)）。

## 结构

```mermaid
flowchart LR
    C[Client] -->|ReserveStock command| Q[(inventory.commands)]
    Q --> A[Service Activator]
    A -->|reserve sku, qty, orderId| S[InventoryService]
    S -->|Reservation| A
    A -->|reply + correlation id| RQ[(reply channel from message)]
    A -->|unparseable| IQ[(invalid messages)]
    H[HTTP controller] -->|same call| S
```

客户端向请求通道发送一个命令，并在一个消息头中指定一个回复通道。激活器消费它，校验负载，并调用 `InventoryService`。它把结果包裹在一条回复中，复制关联 ID，并把它发送到请求所要求的地方。格式错误的消息去往无效消息通道。注意旁边的 HTTP 控制器：它调用的正是同一个服务方法，而这正是全部的要点。

## 示例

服务是普通的 TypeScript，对消息一无所知。

```typescript
export class InsufficientStockError extends Error {
  constructor(public readonly sku: string, public readonly available: number) {
    super(`Only ${available} units of ${sku} available`);
    this.name = "InsufficientStockError";
  }
}

export interface Reservation {
  reservationId: string;
  sku: string;
  quantity: number;
  expiresAt: string;
}

export interface InventoryService {
  reserve(sku: string, quantity: number, orderId: string): Promise<Reservation>;
}
```

激活器负责解析、分派、回复和错误路由。代理客户端是一个小接口，使示例不与某一个产品绑定。

```typescript
interface Message {
  id: string;
  headers: Record<string, string | undefined>;
  body: string;
}

interface Broker {
  consume(queue: string, handler: (m: Message) => Promise<void>): void;
  send(queue: string, message: Omit<Message, "id">): Promise<void>;
}

interface ReserveStockCommand {
  sku: string;
  quantity: number;
  orderId: string;
}

function parseReserveStock(body: string): ReserveStockCommand {
  const data: unknown = JSON.parse(body);
  if (typeof data !== "object" || data === null) throw new TypeError("Body must be an object");
  const { sku, quantity, orderId } = data as Record<string, unknown>;
  if (typeof sku !== "string" || typeof orderId !== "string") throw new TypeError("sku and orderId are required");
  if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity <= 0) {
    throw new TypeError("quantity must be a positive integer");
  }
  return { sku, quantity, orderId };
}

export class ReserveStockActivator {
  constructor(
    private readonly broker: Broker,
    private readonly inventory: InventoryService,
    private readonly invalidChannel = "inventory.invalid",
  ) {}

  start(requestQueue: string): void {
    this.broker.consume(requestQueue, (message) => this.handle(message));
  }

  private async handle(message: Message): Promise<void> {
    let command: ReserveStockCommand;
    try {
      command = parseReserveStock(message.body);
    } catch (error) {
      await this.broker.send(this.invalidChannel, {
        headers: { ...message.headers, "x-invalid-reason": String(error), "x-original-id": message.id },
        body: message.body,
      });
      return; // consumed: retrying a malformed message will never help
    }

    const replyTo = message.headers["reply-to"];
    const correlationId = message.headers["correlation-id"] ?? message.id;

    try {
      const reservation = await this.inventory.reserve(command.sku, command.quantity, command.orderId);
      if (replyTo) await this.reply(replyTo, correlationId, "StockReserved", reservation);
    } catch (error) {
      if (error instanceof InsufficientStockError) {
        // A business outcome, not a failure: tell the caller.
        if (replyTo) {
          await this.reply(replyTo, correlationId, "StockUnavailable", {
            sku: error.sku,
            available: error.available,
            orderId: command.orderId,
          });
        }
        return;
      }
      throw error; // infrastructure failure: let the broker redeliver
    }
  }

  private reply(queue: string, correlationId: string, type: string, payload: unknown): Promise<void> {
    return this.broker.send(queue, {
      headers: { "correlation-id": correlationId, "message-type": type, "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
  }
}

declare const broker: Broker;
declare const inventoryService: InventoryService;

new ReserveStockActivator(broker, inventoryService).start("inventory.commands");
```

激活器把结果分成三类。一条格式错误的消息去往[无效消息通道](../无效消息通道/)并被消费掉，因为重新投递它永远都无济于事。一次业务拒绝，即库存不足，变成一条订单管道可以据此采取行动的普通回复。其他任何情况都会被重新抛出，使代理重新投递它，并在足够多次的尝试之后，把它移到一个[死信通道](../死信通道/)。因为重新投递是可能发生的，所以 `reserve` 应当以 `orderId` 为键，使第二次投递返回已有的预留；参见[幂等接收者](../幂等接收者/)。

测试服务根本不需要代理。测试激活器只需要一个伪造的 `Broker` 和一个桩 `InventoryService`。

## 何时使用

- 你有一个现有的服务，常常位于一个[服务层](../服务层/)中，它还必须能够通过消息传递访问。
- 同一个操作从好几种传输或消息格式中被调用，而你想要业务逻辑只有一个实现。
- 你希望把消息传递的关注点（确认、回复、关联、错误通道）放在一个可测试的地方。
- 你计划以后更换代理，或者在一种不同的托管模型中运行服务，例如一个由队列触发的无服务器函数。
- 消费者需要异步地访问一个在内部是同步的服务。

## 何时不使用

- 你需要连接的应用程序是一个你无法修改其代码的第三方系统。那需要一个[通道适配器](../通道适配器/)，它把一个应用程序现有的 API、文件或数据库连接到消息系统。
- 你的应用程序是调用者，通过消息传递向外发送请求。那是一个[消息网关](../消息网关/)，激活器的镜像。
- 处理器是纯粹的消息管道代码，背后没有可重用的服务，例如管道中的一个[消息转换器](../消息转换器/)步骤。一个单独的服务层只会是繁文缛节。
- 一个通用的、由反射驱动的激活器会让任何消息都可以调用任何方法。那会把队列变成一个没有契约的远程过程调用接口；优先使用显式的映射。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 让业务代码不受消息传递依赖的干扰 | 每个操作又多了一层需要编写和维护 |
| 让一个服务可以服务于 HTTP、队列和批处理调用者 | 界线容易变得模糊：激活器会随着时间积累业务规则 |
| 集中处理确认、回复和错误路由 | 通用的、基于反射的激活器隐藏了哪些消息调用了什么 |
| 让服务和激活器都易于单元测试 | 服务的同步签名可能会助长琐碎的、细粒度的消息 |
| 让代理迁移更顺畅 | 必须仔细地在异常与消息之间映射错误 |

核心矛盾在于薄与职责之间。激活器应当尽可能地薄，使业务行为存在于服务之中，并被每一个入口点共享。然而，它也是唯一能够区分一条格式错误的消息、一次业务拒绝和一次暂时性中断的地方，而把这种分类弄错会导致要么丢失消息，要么无休止地重新投递。把业务决策留在服务中，把消息传递决策留在激活器中；如果你发现自己在激活器内部编写一个关于客户状态的 `if`，就把它移走。

## 实现要点

- **审慎地映射错误。** 决定哪些异常变成回复，哪些去往无效消息通道，哪些触发重新投递。把那个映射写下来并对它进行测试。
- **留意事务。** 如果服务写入一个数据库，而激活器确认消息，就考虑使用一个[事务性客户端](../事务性客户端/)或者一个幂等的服务，使在两者之间的一次崩溃不会把工作应用两次。
- **显式地传递上下文。** 关联 ID、租户 ID 和追踪消息头应当通过一个显式的上下文对象从消息头传入服务，而不是通过全局变量。
- **通过消费者进行扩展。** 在一个队列上运行好几个激活器实例，就免费获得了[竞争消费者](../竞争消费者/)，只要服务能够容忍并发。
- **无服务器平台就是激活器。** 由队列触发的函数，例如带有 Amazon SQS 的 AWS Lambda，或者带有一个 Service Bus 触发器的 Azure Functions，实现了接收的那一半；你的函数体仍然应当委托给一个普通的服务。
- **让消息契约保持独立。** 把 `ReserveStockCommand` 定义为一个消息模式，与服务的方法参数区分开来，使两者可以各自演进。

## 已知应用

- Spring Integration 的 `@ServiceActivator` 注解和 `<service-activator>` 元素为每一条消息调用一个 Bean 方法，并把非空的返回值发送到输出通道或回复通道。
- Apache Camel 记录了 Service Activator EIP，通过路由到一个 Bean 或处理器来实现。
- Jakarta EE（原 Java EE）的[消息驱动 Bean](https://en.wikipedia.org/wiki/Message-driven_bean)接收消息，并通常委托给持有业务逻辑的会话 Bean。
- 用于 Amazon SQS 的 AWS Lambda 事件源映射以及 Azure Functions 的 Service Bus 触发器把消息投递给一个调用应用程序代码的函数。

## 相关模式

- [消息网关](../消息网关/)：出站的镜像；它对发送请求的代码隐藏消息传递，而激活器对接收请求的代码隐藏消息传递。
- [通道适配器](../通道适配器/)：把一个你无法控制的应用程序连接到一个通道；激活器连接的是一个你能控制的服务。
- [事件驱动消费者](../事件驱动消费者/)和[轮询消费者](../轮询消费者/)：一个激活器接收消息的两种方式。
- [请求-应答](../请求-应答/)、[返回地址](../返回地址/)、[关联标识符](../关联标识符/)：一个双向激活器在回复时所遵循的约定。
- [命令消息](../命令消息/)：一个激活器通常会变成一次方法调用的那种消息。
- [服务层](../服务层/)：激活器调用的通常目标。
- [无效消息通道](../无效消息通道/)：激活器发送它无法理解的消息的地方。
- [消息分发器](../消息分发器/)：在好几个执行者之间分发消息，而这些执行者本身可能就是激活器。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。第 10 章“Messaging Endpoints”介绍了 Service Activator。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Service Activator”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingAdapter.html>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，“Service Layer”。<https://martinfowler.com/eaaCatalog/serviceLayer.html>
- Spring Integration 参考文档，“Service Activator”。<https://docs.spring.io/spring-integration/reference/service-activator.html>
- Apache Camel 文档，“Service Activator”。<https://camel.apache.org/components/latest/eips/service-activator.html>
- Amazon Web Services，“Using Lambda with Amazon SQS”，AWS Lambda 开发人员指南。<https://docs.aws.amazon.com/lambda/latest/dg/with-sqs.html>
- Microsoft，“Azure Service Bus trigger for Azure Functions”，Azure Functions 文档。<https://learn.microsoft.com/en-us/azure/azure-functions/functions-bindings-service-bus-trigger>
- Wikipedia，“Message-driven bean”。<https://en.wikipedia.org/wiki/Message-driven_bean>
