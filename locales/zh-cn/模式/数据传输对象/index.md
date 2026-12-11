---
title: 数据传输对象
slug: 数据传输对象
category: enterprise-application
kind: pattern
summary: 用一个普通的、可序列化的对象在进程之间携带数据，使远程调用者在一次调用中获得它所需要的一切。
aliases:
  - DTO
  - 传输对象
  - Transfer Object
tags:
  - poeaa
  - distribution
  - serialization
  - api-design
related:
  - 远程外观
  - 服务层
  - 值对象
  - 映射器
  - 数据映射器
  - 防腐层
  - 领域模型
  - api-网关
---
# 数据传输对象

## 概要

数据传输对象（DTO）是一个为一次远程调用持有数据的简单对象，除了把数据放进和取出网络传输格式之外，它没有任何行为。你不必通过三次往返先向一个远程服务请求一位客户的姓名，再请求他们的地址，再请求他们最近的五个订单，而是只请求一次，然后得到一个持有所有这些内容的对象。一段单独的代码，通常被称为组装器，在你的领域对象与 DTO 之间复制数据，使双方都不必知道对方的形态。

## 别名

DTO。*Core J2EE Patterns* 称之为传输对象（Transfer Object）；它的第一版使用的名字是值对象（Value Object），这造成了它与毫不相干的[值对象](../值对象/)模式之间多年的混淆，而第二版对它进行了重命名。

## 意图

通过把一次交互的数据捆绑到单个可序列化的对象中，减少跨越进程边界的调用次数，并让这些数据的形态独立于两边任何一方的内部模型。

## 问题

设想一个带有丰富的[领域模型](../领域模型/)的订单管理服务：一个 `Order` 持有若干 `OrderLine` 对象，每一个明细行指向一个 `Product`，订单引用一个 `Customer`，而客户有一个 `ShippingAddress`。在进程内部，在这个对象图中导航是廉价的。你调用 `order.customer.address.city`，答案在几纳秒内就会返回。

现在一个移动应用需要一个订单屏幕。如果服务器通过一个[远程过程调用](https://en.wikipedia.org/wiki/Remote_procedure_call)接口一次一个 getter 地暴露这些对象，应用就要为订单调用一次，为客户调用一次，为地址调用一次，并为每一个明细行调用一次以获取商品名称。在一部延迟为 200 毫秒的手机上，一个十行的订单需要好几秒钟才能渲染出来。这就是啰嗦接口问题，它是[分布式计算的谬误](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing)之一的直接后果：延迟并不为零。

相反的捷径同样糟糕。如果服务器直接序列化 `Order` 实体，响应会泄漏内部字段（成本价、欺诈评分、供应商的内部 SKU），拖入客户端从未请求过的对象图，可能会在循环引用上失败，并把每一个客户端都与当前的数据库模式耦合在一起。重命名一个列，移动应用就会崩溃。

## 背景与制约因素

- **往返是昂贵的。** 一次远程调用耗费的是毫秒；一次本地调用耗费的是纳秒。在进程内表现良好的接口，在网络上会变得无法使用。
- **领域对象是有意设计为细粒度的。** 良好的对象设计偏爱带有专注行为的小对象，而这恰恰是一次网络调用的错误形态。
- **序列化需要普通的数据。** 行为、延迟加载的关联、数据库句柄和循环都不适合传输。
- **客户端和服务器以不同的速度演进。** 一份已发布的契约必须保持稳定，而内部模型在不断变化。
- **暴露是一个安全问题。** 任何你序列化的东西，都会有人能读到。字段必须是被有意地包含进来的，而不是意外地。
- **映射是要花功夫的。** 每一个 DTO 都需要填充它的代码和读取它的代码，而这些代码必须与两边保持同步。

## 解决方案

定义一个类或类型，它唯一的工作就是携带一次交互的数据跨越边界。它持有字段，可能还有嵌套的 DTO 或它们的数组，除此之外别无他物：没有业务规则，没有对活动领域对象的引用，没有数据库访问。它是围绕调用者在一个用例中的需要而设计的，所以它通常比任何单个领域对象都更粗粒度，并且常常会把好几个领域对象展平。

参与者有：

- **数据传输对象**：一个普通的、可序列化的结构。它在构建之后常常是不可变的。
- **组装器**：从领域对象构建一个 DTO 的代码，以及对于传入的数据，把一个 DTO 应用到领域上的代码。Fowler 把组装器描述为一个[映射器](../映射器/)，让领域模型和 DTO 对彼此保持无知。
- **[远程外观](../远程外观/)**：接受和返回 DTO 的粗粒度远程接口，然后委托给领域或一个[服务层](../服务层/)。
- **序列化器**：把 DTO 转换为字节、再转换回来的代码（JSON、Protocol Buffers、XML）。

关键的一步是分离。领域模型可以自由地保持细粒度和富含行为；DTO 可以自由地保持扁平和稳定；而组装器吸收了两者之间的差异。

## 结构

```mermaid
flowchart LR
    Client -- "1 call: getOrder(id)" --> Facade[Remote Facade]
    Facade --> Assembler
    Assembler -- reads --> Order
    Order --> Customer
    Order --> OrderLine
    OrderLine --> Product
    Assembler -- builds --> DTO[OrderDetailsDto]
    Facade -- "serialized DTO" --> Client
```

客户端进行一次调用。远程外观加载订单，请组装器构建一个 `OrderDetailsDto`，并返回它。组装器是唯一同时看到领域对象和 DTO 的代码。只要组装器仍然产生同样的 DTO，外观右侧的一切都可以被自由地重构。

## 示例

一个订单服务向一个店面暴露订单详情，并接受地址的修改。领域对象保持在内部；DTO 是已发布的契约。

```typescript
// Domain model (internal; never serialized directly)
class Product {
  constructor(
    readonly sku: string,
    readonly name: string,
    readonly costPriceCents: number, // confidential
  ) {}
}

class OrderLine {
  constructor(readonly product: Product, readonly quantity: number, readonly unitPriceCents: number) {}
  get totalCents(): number {
    return this.quantity * this.unitPriceCents;
  }
}

class Address {
  constructor(readonly street: string, readonly city: string, readonly postalCode: string, readonly country: string) {}
}

class Customer {
  constructor(readonly id: string, readonly name: string, public address: Address, readonly riskScore: number) {}
}

class Order {
  constructor(
    readonly id: string,
    readonly customer: Customer,
    readonly lines: OrderLine[],
    readonly placedAt: Date,
    private status: "placed" | "shipped" | "canceled" = "placed",
  ) {}
  get statusLabel() { return this.status; }
  get totalCents(): number {
    return this.lines.reduce((sum, line) => sum + line.totalCents, 0);
  }
  changeShippingAddress(address: Address): void {
    if (this.status !== "placed") throw new Error(`Order ${this.id} is already ${this.status}`);
    this.customer.address = address;
  }
}

// Data Transfer Objects (the published contract)
export interface OrderLineDto {
  readonly sku: string;
  readonly productName: string;
  readonly quantity: number;
  readonly lineTotalCents: number;
}

export interface OrderDetailsDto {
  readonly orderId: string;
  readonly customerName: string;
  readonly shipTo: string;
  readonly status: string;
  readonly placedAt: string; // ISO 8601, not a Date, so it survives JSON
  readonly totalCents: number;
  readonly lines: readonly OrderLineDto[];
}

export interface ChangeAddressDto {
  readonly street: string;
  readonly city: string;
  readonly postalCode: string;
  readonly country: string;
}

// Assembler: the only code that knows both shapes
export const orderAssembler = {
  toDetails(order: Order): OrderDetailsDto {
    const a = order.customer.address;
    return {
      orderId: order.id,
      customerName: order.customer.name,
      shipTo: `${a.street}, ${a.postalCode} ${a.city}, ${a.country}`,
      status: order.statusLabel,
      placedAt: order.placedAt.toISOString(),
      totalCents: order.totalCents,
      lines: order.lines.map((line) => ({
        sku: line.product.sku,
        productName: line.product.name,
        quantity: line.quantity,
        lineTotalCents: line.totalCents,
      })),
    };
  },

  parseChangeAddress(input: unknown): ChangeAddressDto {
    if (typeof input !== "object" || input === null) throw new TypeError("Expected an object");
    const record = input as Record<string, unknown>;
    const field = (name: keyof ChangeAddressDto): string => {
      const value = record[name];
      if (typeof value !== "string" || value.trim() === "") throw new TypeError(`${name} is required`);
      return value.trim();
    };
    return { street: field("street"), city: field("city"), postalCode: field("postalCode"), country: field("country") };
  },

  toAddress(dto: ChangeAddressDto): Address {
    return new Address(dto.street, dto.city, dto.postalCode, dto.country.toUpperCase());
  },
};

// Remote facade: coarse-grained, speaks only DTOs
interface OrderRepository {
  findById(id: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
}

export class OrderFacade {
  constructor(private readonly orders: OrderRepository) {}

  async getOrderDetails(orderId: string): Promise<OrderDetailsDto> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);
    return orderAssembler.toDetails(order);
  }

  async changeShippingAddress(orderId: string, body: unknown): Promise<OrderDetailsDto> {
    const dto = orderAssembler.parseChangeAddress(body);
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);
    order.changeShippingAddress(orderAssembler.toAddress(dto));
    await this.orders.save(order);
    return orderAssembler.toDetails(order);
  }
}
```

在一个 HTTP 处理器中使用它只是一层薄薄的包装。一个请求返回订单屏幕所需要的一切，而一次写入会返回更新后的视图，使客户端不需要第二次调用：

```typescript
const facade = new OrderFacade(orderRepository);

async function handleGetOrder(orderId: string): Promise<Response> {
  const dto = await facade.getOrderDetails(orderId);
  return Response.json(dto);
}

async function handleChangeAddress(orderId: string, request: Request): Promise<Response> {
  try {
    const dto = await facade.changeShippingAddress(orderId, await request.json());
    return Response.json(dto);
  } catch (error) {
    if (error instanceof TypeError) return Response.json({ error: error.message }, { status: 400 });
    throw error;
  }
}

declare const orderRepository: OrderRepository;
```

注意响应中缺少了什么：商品的成本价和客户的风险评分从未进入组装器的输出，所以它们不可能泄漏。日期被显式地转换为一个字符串，所以契约不依赖于一个序列化器恰好如何处理 `Date`。而传入的数据在边缘就被解析为一个 DTO，在任何领域对象看到它之前。

## 何时使用

- 一个客户端跨越一个进程或网络边界调用你的代码，否则它就需要许多次细粒度的调用。
- 你发布了一个 API，它的契约必须在内部模型变化的同时保持稳定。
- 内部模型包含绝不能离开进程的字段（机密、内部标识符、成本、评分）。
- 领域对象持有不能或不应被序列化的延迟关联、循环或行为。
- 不同的客户端需要同一份数据的不同视图（一个列表行、一个详情屏幕、一次导出），每一种都为它的用途而塑造。
- 你需要一个显式的地方，在来自外部的数据触及领域之前对它进行校验和规范化。

## 何时不使用

- 在单个进程内部的各层之间，在那里调用是廉价的。Fowler 的“LocalDTO”一文认为，在本地映射为 DTO 增加了代价，却收效甚微；改为传递领域对象或一个读模型。
- 当这个“DTO”会是一个数据库数据行的逐字段副本，而你又把这个数据行作为领域模型暴露出来时。你有了同一种形态的两份副本，以及一个什么也不做的映射层。
- 在一个客户端和服务器一起部署、并由一个团队拥有的小型内部工具中，一个共享的类型更简单。
- 作为存放业务逻辑的地方。一旦一个 DTO 长出了执行规则的方法，它就变成了第二个、更弱的领域模型。
- 当一个查询形态的接口（例如 GraphQL）已经让每一个客户端可以恰好选择它所需要的字段，并且解析器充当了组装器时。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 把许多次往返变成一次，大幅削减了延迟 | 增加了一组需要维护的平行类型 |
| 把已发布的契约与内部模型解耦 | 组装器代码是重复性的，并且很容易出现细微的错误 |
| 精确地控制哪些字段离开进程 | 粗粒度的 DTO 可能携带某些调用者从不使用的数据 |
| 提供了一个校验和规范化传入数据的地方 | 为一个被广泛使用的 DTO 进行版本管理很缓慢，并且需要谨慎 |
| 序列化起来很干净：没有行为、循环或延迟加载 | 会诱使团队走向一个贫血的、DTO 形态的领域模型 |

核心矛盾在于耦合与重复之间。直接暴露领域对象，可以避免编写和维护第二组类型，但它把你的客户端焊死在了你的内部实现上。DTO 切断了这种耦合，并为你换来了一份稳定的契约，代价是随着每一个字段而增长的映射代码。正确的答案取决于谁拥有客户端：如果是另一个团队、另一家公司，或者一个用户按照自己的节奏更新的移动应用在消费你的数据，就为 DTO 付出代价。如果客户端与服务器在同一次部署中发布，这种重复可能就得不偿失。

## 实现要点

- **按用例而不是按实体设计 DTO。** 用于列表的 `OrderSummaryDto` 和用于详情屏幕的 `OrderDetailsDto`，胜过一个一切皆可选的巨大 `OrderDto`。
- **让它们保持普通。** 字段、嵌套的 DTO、数组和基本类型。显式地表示日期、金额和枚举（ISO 字符串、带有币种代码的以分为单位的整数、字符串字面量）。
- **在进入时进行校验。** 把一个传入的 DTO 当作不可信的输入。一个模式库或者像 `parseChangeAddress` 这样的手写解析器属于边界。
- **偏爱显式的映射，而不是反射。** 生成的或基于反射的映射器节省了打字，却隐藏了哪些字段跨越了边界。如果你使用了一个，就测试机密字段是否不存在。
- **有意识地进行版本管理。** 自由地增加字段，永远不要改变一个字段的用途，并把删除视为破坏性的变更。客户端一侧的容错读取者让增量的变更变得安全。
- **测试组装器。** 一个往返测试（在适用的情况下，从领域到 DTO 再返回）以及一个序列化形式的快照，能捕获意外的契约变化。
- **留意与值对象之间的界限。** 一个[值对象](../值对象/)通过值来确定身份，并且有真正的行为（`Money.add`）。一个 DTO 两者都没有；它是一个用于传输的数据包。

## 已知应用

- Sun 的 *Core J2EE Patterns* 目录推广了传输对象，以避免对 Enterprise JavaBeans 实体 bean 进行细粒度的远程调用。
- 微软的 ASP.NET Web API 教程包含一个“创建数据传输对象（DTO）”的步骤，它把 Entity Framework 实体映射为 DTO，以避免过度提交和循环引用。
- gRPC 服务中的 Protocol Buffers 消息类型就是从一个模式生成的 DTO。
- 诸如 MapStruct 之类的 Java 映射库以及 .NET 的 AutoMapper，主要就是为了生成 DTO 组装器而存在的。

## 相关模式

- [远程外观](../远程外观/)：发送和接收 DTO 的粗粒度接口；这两个模式几乎总是一起使用。
- [服务层](../服务层/)：常常是远程外观所暴露的那些操作所在的层，其结果会变成 DTO。
- [映射器](../映射器/)：在领域对象与 DTO 之间复制数据的组装器背后的一般性模式。
- [数据映射器](../数据映射器/)：把领域对象映射到数据库数据行；组装器为网络传输格式做同样的工作。
- [值对象](../值对象/)：一个按值进行比较的小型不可变领域概念；由于旧的 J2EE 命名，常常与 DTO 相混淆。
- [防腐层](../防腐层/)：把另一个系统的 DTO 翻译为你的模型，使它们的形态不会蔓延到你的代码中。
- [领域模型](../领域模型/)：DTO 为其挡住远程调用者的细粒度模型。
- [API 网关](../api-网关/)：可能会把好几个服务的 DTO 聚合为给一个客户端的一个响应。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，第 15 章，“Distribution Patterns”。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Data Transfer Object”，*Patterns of Enterprise Application Architecture* 目录。<https://martinfowler.com/eaaCatalog/dataTransferObject.html>
- Martin Fowler，“LocalDTO”，martinfowler.com。<https://martinfowler.com/bliki/LocalDTO.html>
- Deepak Alur、John Crupi 和 Dan Malks，*Core J2EE Patterns: Best Practices and Design Strategies*，第 2 版，Prentice Hall，2003 年。<https://www.informit.com/store/core-j2ee-patterns-best-practices-and-design-strategies-9780131422469>
- Oracle，“Core J2EE Patterns: Transfer Object”。<https://www.oracle.com/java/technologies/transfer-object.html>
- Microsoft，“Create Data Transfer Objects (DTOs)”，ASP.NET Web API 文档。<https://learn.microsoft.com/en-us/aspnet/web-api/overview/data/using-web-api-with-entity-framework/part-5>
- Microsoft，“Web API design best practices”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
- Wikipedia，“Data transfer object”。<https://en.wikipedia.org/wiki/Data_transfer_object>
