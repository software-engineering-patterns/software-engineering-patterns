---
title: 消息映射器
slug: 消息映射器
category: enterprise-integration
kind: pattern
summary: 在一个单独的映射器中，在领域对象与消息之间移动数据，使领域模型和消息基础设施都不知道对方的存在。
aliases:
  - Messaging Mapper
tags:
  - messaging
  - endpoints
  - serialization
  - mapping
related:
  - 数据映射器
  - 消息网关
  - 消息转换器
  - 数据传输对象
  - 文档消息
  - 事件消息
  - 映射器
  - 规范数据模型
---
# 消息映射器

## 概要

消息映射器把领域对象转换为消息，并把消息转换回领域对象。它位于两个世界之间，所以领域类不携带任何序列化代码或代理类型，而消息代码也不携带任何业务规则。它为消息传递所做的事情，就是一个[数据映射器](../数据映射器/)为数据库所做的事情：它处理一个丰富的、相互连接的对象模型与一种扁平的、自包含的传输格式之间的[阻抗失配](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch)。

## 别名

Messaging Mapper。

## 意图

让领域模型与消息基础设施彼此独立，同时仍然在对象与消息之间移动数据，包括对象引用、集合以及计算得出的值。

## 问题

一个电子商务订单服务把订单建模为真正的领域对象。一个 `Order` 有一个 `OrderId` 值对象、一个对 `Customer` 聚合的引用、一个 `OrderLine` 对象的列表（每一个都指向一个 `Product`）、一个根据各行计算出的 `Money` 合计，以及诸如 `confirm()` 和 `cancel()` 之类强制执行业务规则的方法。当一个订单被下达时，服务必须向其他服务发布一个 `OrderPlaced` 事件。

显而易见的捷径是用 `JSON.stringify(order)` 进行[序列化](https://en.wikipedia.org/wiki/Serialization)。它会同时在好几个方面失败：

- 它会序列化这个类恰好拥有的任何字段，包括私有状态、懒加载的缓存，以及带着地址历史和支付方式的整个 `Customer` 对象。其他服务现在依赖于内部字段，而个人数据泄漏到了每一个订阅者那里。
- 对象引用无法保留下来。每一行上的 `Product` 要么被完整地嵌入，要么在各行之间重复，要么在一个指回订单的循环引用上崩溃。
- `Money` 和 `Date` 值会以它们的 `toJSON` 方法恰好产生的任何形式被序列化，而那可能并不是消费者所期望的。
- 从另一个方向回来时，`JSON.parse` 产生的是一个没有方法、也没有检查任何不变量的普通对象。把它当作一个 `Order` 来处理的代码是在对类型系统撒谎。

第二条捷径是给 `Order` 增加 `toMessage()` 和 `fromMessage()` 方法。现在领域类知道了消息头、模式版本以及代理的属性类型。对传输格式的每一次修改都会碰触领域模型，而领域模型在没有消息库的情况下就无法编译或测试。

## 背景与制约因素

- **领域对象是图；消息是文档。** 对象相互引用并共享身份。一条消息必须是自包含的，或者携带接收者可以解析的标识符。
- **消息是一份公共契约。** 即使内部模型在演进，它们的形状也必须保持稳定。
- **领域模型应当是干净的。** 业务类不应当依赖于序列化库、代理 API 或传输格式的版本管理。
- **消息代码应当是“愚笨的”。** 网关和端点应当移动消息，而不是了解业务不变量。
- **有些数据不应当离开。** 内部状态、个人数据和派生的缓存必须被有意地排除在外，而不是靠运气。
- **重建必须遵守不变量。** 把一条消息变回一个领域对象，应当经过与创建它时相同的校验。

## 解决方案

创建一个在两个方向上都负责转换的映射器类（或者一组函数）。它通过领域对象的公共接口读取它，并构建一条恰好带有契约所定义的字段的消息。在接收一侧，它读取消息，校验它，解析引用，并通过领域对象正常的工厂或构造函数来构造它们。

参与者有：

- **领域对象**：对消息传递一无所知。它们通过普通的访问器暴露映射器所需要的数据。
- **消息契约**：消息体及其消息头的类型，由集成边界而不是由领域拥有。
- **消息映射器**：同时了解领域对象和消息契约。它决定要包含什么，如何表示引用（嵌入还是标识），如何格式化值（金额、日期、枚举），以及如何为结果标注版本。
- **消息基础设施**：一个发送和接收映射器的输出而不检查它的[消息网关](../消息网关/)或端点。

对于对象图中的每一个引用，关键的决策是**嵌入**被引用的数据，还是通过标识符**引用**它。嵌入那些接收者无需回调就能采取行动所需要的东西，以及那些代表事件发生那一刻快照的东西（支付的价格、使用的收货地址）。引用那些接收者可以查找的东西、那些很大的东西，或者那些敏感的东西（客户的完整档案）。

把这个模式与两个近邻区分开来。一个[消息转换器](../消息转换器/)把一种消息格式转换为另一种，从消息到消息，通常位于应用程序之间的集成层中。一个消息映射器在对象与消息之间进行转换，位于一个应用程序内部。而一个[数据传输对象](../数据传输对象/)是一个用于跨越边界的被动数据结构；消息映射器中的消息体类型常常就是一个 DTO，而映射器是填充和读取它的代码。Fowler 的通用[映射器](../映射器/)模式描述了在任意两个独立的子系统之间同样的分隔角色。

## 结构

```mermaid
flowchart LR
    subgraph Domain
        O[Order] --> L[OrderLine]
        O --> C[Customer]
        L --> P[Product]
    end
    subgraph Mapper
        M[OrderMessageMapper]
    end
    subgraph Messaging
        G[Messaging Gateway] --> CH[(orders.placed channel)]
    end
    O -. read via public API .-> M
    M -- OrderPlacedMessage --> G
    CH -- OrderPlacedMessage --> M2[OrderMessageMapper in receiver]
    M2 -- builds via factories --> D2[Receiver's domain objects]
```

在发送一侧，映射器遍历对象图中契约所需要的部分，并产生一条扁平的消息：订单 ID 和合计、每一行的快照，以及只有客户的 ID。网关发送它。在接收一侧，一个映射器（可能是另一个服务中、针对另一个领域模型的另一个类）读取消息，并构造接收者自己的对象。

## 示例

下面的领域类是带有不变量的普通 TypeScript。它们不从消息传递中导入任何东西。

```typescript
// domain/order.ts
export class Money {
  private constructor(readonly amountMinor: number, readonly currency: string) {}
  static of(amountMinor: number, currency: string): Money {
    if (!Number.isInteger(amountMinor)) throw new Error("Money must be in whole minor units");
    return new Money(amountMinor, currency);
  }
  times(n: number): Money { return Money.of(this.amountMinor * n, this.currency); }
  plus(other: Money): Money {
    if (other.currency !== this.currency) throw new Error("Currency mismatch");
    return Money.of(this.amountMinor + other.amountMinor, this.currency);
  }
}

export interface Product { readonly sku: string; readonly name: string; readonly weightGrams: number }
export interface Customer { readonly id: string; readonly email: string; readonly loyaltyTier: "none" | "silver" | "gold" }

export class OrderLine {
  constructor(readonly product: Product, readonly quantity: number, readonly unitPrice: Money) {
    if (quantity <= 0) throw new Error("Quantity must be positive");
  }
  get subtotal(): Money { return this.unitPrice.times(this.quantity); }
}

export class Order {
  private constructor(
    readonly id: string,
    readonly customer: Customer,
    readonly lines: readonly OrderLine[],
    readonly placedAt: Date,
  ) {}

  static place(id: string, customer: Customer, lines: OrderLine[], placedAt = new Date()): Order {
    if (lines.length === 0) throw new Error("An order needs at least one line");
    return new Order(id, customer, lines, placedAt);
  }

  get total(): Money {
    return this.lines.map((l) => l.subtotal).reduce((a, b) => a.plus(b));
  }
}
```

消息契约是一个单独的、带版本的类型。映射器在两个方向上负责转换，嵌入订单行的快照，并通过 ID 引用客户。

```typescript
// integration/order-placed.mapper.ts
import { Money, Order, OrderLine, type Customer, type Product } from "../domain/order";

export interface OrderPlacedMessageV1 {
  headers: { "message-type": "OrderPlaced"; "schema-version": "1"; "message-id": string };
  body: {
    orderId: string;
    customerId: string;
    placedAt: string;
    currency: string;
    totalMinor: number;
    lines: { sku: string; name: string; quantity: number; unitPriceMinor: number }[];
  };
}

export interface ReferenceResolver {
  customerById(id: string): Promise<Customer>;
  productBySku(sku: string): Promise<Product>;
}

export class OrderPlacedMapper {
  constructor(private readonly newMessageId: () => string) {}

  toMessage(order: Order): OrderPlacedMessageV1 {
    const total = order.total;
    return {
      headers: { "message-type": "OrderPlaced", "schema-version": "1", "message-id": this.newMessageId() },
      body: {
        orderId: order.id,
        customerId: order.customer.id, // reference, not the whole customer
        placedAt: order.placedAt.toISOString(),
        currency: total.currency,
        totalMinor: total.amountMinor,
        lines: order.lines.map((line) => ({
          sku: line.product.sku,
          name: line.product.name,  // snapshot for display, in case the name changes later
          quantity: line.quantity,
          unitPriceMinor: line.unitPrice.amountMinor,
        })),
      },
    };
  }

  async fromMessage(message: OrderPlacedMessageV1, resolve: ReferenceResolver): Promise<Order> {
    if (message.headers["schema-version"] !== "1") {
      throw new Error(`Unsupported OrderPlaced schema ${message.headers["schema-version"]}`);
    }
    const { body } = message;
    const customer = await resolve.customerById(body.customerId);
    const lines = await Promise.all(
      body.lines.map(async (l) =>
        new OrderLine(await resolve.productBySku(l.sku), l.quantity, Money.of(l.unitPriceMinor, body.currency)),
      ),
    );
    const order = Order.place(body.orderId, customer, lines, new Date(body.placedAt));
    if (order.total.amountMinor !== body.totalMinor) {
      throw new Error(`Total mismatch for order ${body.orderId}`);
    }
    return order;
  }
}
```

发送代码把映射器与一个网关组合起来，而两者都不知道对方的内部：

```typescript
import { randomUUID } from "node:crypto";
import type { Order } from "../domain/order";
import { OrderPlacedMapper, type OrderPlacedMessageV1 } from "./order-placed.mapper";

interface OrderEventsGateway { publish(message: OrderPlacedMessageV1): Promise<void> }

export async function placeOrder(
  order: Order,
  mapper: OrderPlacedMapper,
  events: OrderEventsGateway,
): Promise<void> {
  // ...persist the order first...
  await events.publish(mapper.toMessage(order));
}

const mapper = new OrderPlacedMapper(randomUUID);
```

看看映射器做了哪些决定。客户的电子邮件和会员等级留在订单服务内部。商品名称作为快照被复制下来，因为一张收据应当显示客户当时看到的东西，即使商品目录明天发生了变化。合计是为了方便而发送的，并在回来的路上进行检查，这可以及早地捕获映射缺陷。重建经过 `Order.place` 和 `OrderLine` 构造函数，所以一条格式错误的消息无法产生一个违反领域不变量的订单。

## 何时使用

- 你有一个有意义的领域模型（带有行为和不变量的对象），并需要通过消息传递交换它的数据。
- 当领域模型在演进时，消息契约必须保持稳定，反之亦然。
- 领域对象构成带有引用、集合或计算值的图，而它们无法一对一地映射到一条消息上。
- 出于隐私、大小或契约的原因，你需要精确地控制哪些数据会离开服务。
- 好几种消息类型是从同样的领域对象构建出来的，而你希望把这种知识放在一个可测试的地方。

## 何时不使用

- 应用程序没有真正的领域模型，而它的数据本来就是一条与消息相匹配的普通记录。一个类型加一个校验器就足够了。
- 你在应用程序之间进行消息到消息的转换。那是一个[消息转换器](../消息转换器/)，通常位于应用程序之外。
- 从一个模式（Protocol Buffers、Avro、OpenAPI）生成的代码已经提供了消息类型，而你的领域足够薄，可以直接使用它们而不会带来损害。
- 一个一次性的脚本或原型，其耦合的代价永远不会被兑付。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 领域模型不受消息传递和序列化关注点的干扰 | 每种消息类型都多了一个需要编写并保持同步的类 |
| 对什么离开服务进行显式的控制 | 映射代码是重复性的，并且很容易在细微之处出错 |
| 契约和模型可以独立地演进 | 在接收时解析引用可能需要额外的查找 |
| 重建经过领域工厂和不变量 | 同一个概念的两种表示可能会让新人感到困惑 |
| 映射逻辑很容易单独进行单元测试 | 基于反射的映射减少了样板代码，但重新引入了隐藏的耦合 |

核心矛盾在于解耦与重复之间。一个映射器意味着要逐个字段地写出一个通用序列化器只需一次调用就能完成的转换。这种重复是一个可以在不破坏订阅者的情况下改变的领域模型，以及一份只暴露它应当暴露的东西的契约所付出的代价。在领域丰富而契约被共享的地方付出这个代价；在数据只是一条本来就属于传输层的简单记录的地方则跳过它。

## 实现要点

- **为每一个字段决定是嵌入还是引用**，并把这个决定写进契约文档。对描述事件发生那一刻的值做快照；引用那些接收者可以查找的实体。
- **为契约而不是为领域标注版本。** 在一个消息头中放一个模式版本，让映射器产生当前的版本，并让它在迁移期间读取旧的版本。
- **避免跨越边界的基于反射的映射。** 按名称复制字段的通用映射器会悄无声息地把每一次私有字段的重命名都变成一次破坏性的变化。
- **往返测试能捕获大部分缺陷。** 把一个对象映射为一条消息再映射回来，然后进行比较。加入来自生产环境（去除了个人数据）的测试消息，以捕获偏离。
- **让映射器保持无状态。** 把解析器和 ID 生成器传进来，使映射是确定性的，并且易于测试。
- **与一个网关配对使用。** 一个[消息网关](../消息网关/)处理消息去往哪里以及如何传递；映射器处理它们包含什么。
- **选择正确的消息风格。** 一条[事件消息](../事件消息/)通常携带一个最小的快照；一条[文档消息](../文档消息/)携带一个更完整的表示。映射器应当反映出那种意图。

## 已知应用

- Spring 的消息转换器，例如 Spring JMS 和 Spring Integration 所使用的 `MessageConverter` 实现，在 Java 对象与代理消息之间实现了映射的角色。
- Apache Camel 的类型转换器和数据格式在 Java 对象与诸如 JSON 或 XML 之类的消息体之间进行映射。
- Java 消息服务（JMS）的 `ObjectMessage` 展示了相反的做法，即序列化整个 Java 对象，而这种做法被广泛地劝阻，因为它把接收者与发送者的类耦合在一起。
- 实践领域驱动设计的团队常常编写从聚合到集成事件的显式映射器，往往位于一个六边形架构的基础设施层之中。

## 相关模式

- [数据映射器](../数据映射器/)：数据库中的对应物；在对象与表之间进行映射，同时保持两者的独立。
- [映射器](../映射器/)：Fowler 关于在两个独立的子系统之间进行调解的对象的一般性模式。
- [消息网关](../消息网关/)：发送和接收消息；通常把转换委托给一个映射器。
- [消息转换器](../消息转换器/)：在应用程序之间进行消息到消息的转换，而不是对象到消息的转换。
- [数据传输对象](../数据传输对象/)：常常充当消息体类型的被动结构。
- [文档消息](../文档消息/)：一条携带数据的消息；它的内容通常由一个映射器产生。
- [事件消息](../事件消息/)：一条宣告某件事发生了的消息；映射器决定它携带多少状态。
- [规范数据模型](../规范数据模型/)：当消息契约是规范的时，映射器直接把领域对象转换为它。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。第 10 章“Messaging Endpoints”介绍了 Messaging Mapper。
- Gregor Hohpe 和 Bobby Woolf，“Messaging Mapper”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingMapper.html>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，“Data Mapper”。<https://martinfowler.com/eaaCatalog/dataMapper.html>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，“Mapper”。<https://martinfowler.com/eaaCatalog/mapper.html>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，“Data Transfer Object”。<https://martinfowler.com/eaaCatalog/dataTransferObject.html>
- Apache Camel 文档，“Messaging Mapper”。<https://camel.apache.org/components/latest/eips/messaging-mapper.html>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年。第 13 章讲述了用消息传递集成限界上下文。
- Wikipedia，“Object–relational impedance mismatch”。<https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch>
- Wikipedia，“Serialization”。<https://en.wikipedia.org/wiki/Serialization>
