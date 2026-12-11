---
title: 远程外观
slug: 远程外观
category: enterprise-application
kind: pattern
summary: 在细粒度对象之前放一个粗粒度接口，使远程客户端可以用少数几次调用、而不是许多次调用完成有用的工作。
aliases:
  - 粗粒度接口
  - 会话外观
  - Coarse-Grained Interface
  - Session Facade
tags:
  - distributed-systems
  - api-design
  - performance
  - poeaa
related:
  - 数据传输对象
  - 外观模式
  - 服务层
  - api-网关
  - 服务于前端的后端
  - 网关聚合
  - 领域模型
  - 分层架构
---
# 远程外观

## 概要

远程外观是一个位于细粒度对象模型之上的单薄的粗粒度接口，专为跨越进程或网络边界的调用而设计。它的每一个方法都在一次往返中完成一大块有意义的工作，使用[数据传输对象](../数据传输对象/)把成批的数据送进送出。外观不持有任何领域逻辑：它在批量的远程调用与它背后那些小的、分解良好的对象之间进行转换。

## 别名

粗粒度接口（Coarse-Grained Interface）。来自 Core J2EE Patterns 目录的会话外观（Session Facade）是同一思想的 Enterprise JavaBeans 形式。

## 意图

通过用少数几次粗粒度的调用取代许多次细粒度的远程调用来提高网络上的效率，同时为在同一个进程中运行的代码保持细粒度的对象模型完好无损。

## 问题

一个仓储团队构建了一个良好的[领域模型](../领域模型/)：一个 `Order` 拥有若干 `OrderLine`，每一个明细行引用一个 `Product` 和一个 `StockLocation`，而订单有一个带有自己校验规则的 `ShippingAddress` 值。在本地，这是令人愉快的代码：小对象、清晰的职责、许多小方法。

然后一个手持扫描仪应用和一个合作伙伴门户需要通过网络处理订单，于是有人通过一个远程对象框架直接暴露了领域对象。门户的订单屏幕现在要调用 `getOrder`，然后调用 `getLines`，然后为 40 个明细行中的每一行调用 `getProduct`、`getName`、`getLocation` 和 `getQuantity`。为了绘制一个屏幕，要进行超过 160 次往返。在办公室网络上这需要两秒钟；从全国另一端的一个合作伙伴站点访问则需要二十秒。更新一个地址需要四次调用（街道、城市、邮政编码、国家），而如果第三次调用失败了，订单就会留下半个新地址。

领域模型没有做错任何事情。问题在于边界。同一个进程中的一次方法调用耗费的是纳秒；一次[远程过程调用](https://en.wikipedia.org/wiki/Remote_procedure_call)耗费的是毫秒，并且可能会独立地失败。细粒度的接口在本地是良好的设计，在远程则是灾难性的。Fowler 用他所称的分布式对象设计第一定律总结了这个教训：不要分布你的对象。

## 背景与制约因素

- **往返占据主导地位。** 网络[延迟](https://en.wikipedia.org/wiki/Latency_(engineering))、序列化和安全检查让每一次远程调用的代价是一次本地调用的数千倍。
- **细粒度的对象是良好的设计。** 带有专注方法的小对象更容易理解、测试和修改。你并不想放弃这些。
- **远程调用会部分失败。** 一连串的小调用可能会让状态处于半更新的状态；一次调用更容易做到原子性。
- **客户端想要的是屏幕，而不是对象。** 一个远程客户端通常需要一次性获得一项任务的所有东西。
- **跨越边界的接口就是契约。** 远程地暴露内部对象会冻结它们的形态，并把你的设计泄漏给调用者。
- **[分布式计算的谬误](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing)很诱人。** 让远程调用看起来像本地调用的远程对象框架，会诱使你忘记延迟和失败。

## 解决方案

保留细粒度的领域对象，并且不要远程地暴露它们。增加一个外观，它的方法围绕远程客户端需要完成的事情来塑造：“获取订单屏幕所需的一切”、“修改收货地址”、“拣选这些明细行”。每一个外观方法：

1. 以一个数据传输对象或几个简单的值来接受它的输入。
2. 定位相关的领域对象，并调用它们的细粒度方法。
3. 把结果组装成一个数据传输对象并返回它。

外观不应当包含任何业务逻辑。校验规则、计算和不变式都留在领域或一个[服务层](../服务层/)中。外观唯一的工作是在批量的远程形态与细粒度的本地形态之间进行转换，再加上那些属于远程边界的关注点：安全检查、事务划分和序列化。

参与者有：

- **远程外观**：粗粒度的、被远程暴露的接口。
- **数据传输对象**：跨越网络的可序列化的数据包。
- **组装器**：在领域对象与 DTO 之间进行映射；Fowler 把它们放在 DTO 旁边。
- **细粒度的领域对象**或服务：真正的工作发生的地方。
- **远程客户端**：进行少数几次粗粒度的调用，而不是许多次细粒度的调用。

它与相似的条目有何不同？GoF 的[外观模式](../外观模式/)为任何客户端（无论是本地的还是远程的）简化一个复杂的子系统；远程外观则专门为了减少跨越分布式边界的往返而存在。一个[服务层](../服务层/)定义应用程序的操作并协调业务逻辑；它可以是本地的，而一个远程外观常常被分层放置在它之上。一个 [API 网关](../api-网关/)或[服务于前端的后端](../服务于前端的后端/)是位于边缘、位于许多服务之前的一个单独的可部署单元；一个远程外观则住在一个应用程序内部，位于它自己的对象之前。

## 结构

```mermaid
sequenceDiagram
    participant Client as Partner portal
    participant Facade as OrderRemoteFacade
    participant Order
    participant Line as OrderLine
    participant Product
    Client->>Facade: getOrderSummary("SO-1042")
    Facade->>Order: find
    loop each line (local calls)
        Facade->>Line: quantity, product
        Facade->>Product: name, sku
    end
    Facade-->>Client: OrderSummaryDto (one response)
```

唯一跨越网络的调用是第一个和最后一个箭头。循环内部的一切都是进程内的调用，几乎不耗费任何代价。客户端收到单个 DTO，其中恰好包含它的屏幕所需要的东西。

## 示例

领域模型保持细粒度。这是一个精简过的版本。

```typescript
class Product {
  constructor(readonly sku: string, readonly name: string, readonly unitPriceCents: number) {}
}

class ShippingAddress {
  constructor(
    readonly street: string,
    readonly city: string,
    readonly postalCode: string,
    readonly country: string,
  ) {
    if (!/^[A-Z]{2}$/.test(country)) throw new DomainError("Country must be an ISO 3166-1 alpha-2 code");
    if (postalCode.trim() === "") throw new DomainError("Postal code is required");
  }
}

class OrderLine {
  constructor(readonly product: Product, private quantity: number, readonly binLocation: string) {}
  get qty() { return this.quantity; }
  get totalCents() { return this.quantity * this.product.unitPriceCents; }
}

class Order {
  private status: "open" | "picking" | "shipped" = "open";
  constructor(readonly id: string, readonly customerId: string, private address: ShippingAddress, readonly lines: OrderLine[]) {}

  get shippingAddress() { return this.address; }
  get currentStatus() { return this.status; }
  get totalCents() { return this.lines.reduce((sum, l) => sum + l.totalCents, 0); }

  changeShippingAddress(address: ShippingAddress): void {
    if (this.status === "shipped") throw new DomainError("Cannot change the address of a shipped order");
    this.address = address;
  }
}

class DomainError extends Error {}

interface OrderRepository {
  find(id: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
}
```

DTO 是为客户端的任务而设计的普通的、可序列化的形态，而不是领域类的镜像。外观很单薄：它查找对象，调用它们，并组装结果。

```typescript
export interface AddressDto { street: string; city: string; postalCode: string; country: string }

export interface OrderSummaryDto {
  orderId: string;
  status: "open" | "picking" | "shipped";
  shipTo: AddressDto;
  totalCents: number;
  lines: { sku: string; name: string; quantity: number; binLocation: string; totalCents: number }[];
}

export type FacadeResult<T> = { ok: true; value: T } | { ok: false; error: "not_found" | "forbidden" | "invalid"; message: string };

interface Caller { partnerId: string; customerIds: ReadonlySet<string> }

interface UnitOfWork { run<T>(work: () => Promise<T>): Promise<T> }

export class OrderRemoteFacade {
  constructor(private readonly orders: OrderRepository, private readonly tx: UnitOfWork) {}

  async getOrderSummary(caller: Caller, orderId: string): Promise<FacadeResult<OrderSummaryDto>> {
    const order = await this.orders.find(orderId);
    if (!order) return { ok: false, error: "not_found", message: `No order ${orderId}` };
    if (!caller.customerIds.has(order.customerId)) return { ok: false, error: "forbidden", message: "Not your order" };
    return { ok: true, value: toSummaryDto(order) };
  }

  // One remote call replaces four setter calls and is atomic.
  async changeShippingAddress(caller: Caller, orderId: string, dto: AddressDto): Promise<FacadeResult<OrderSummaryDto>> {
    return this.tx.run(async () => {
      const order = await this.orders.find(orderId);
      if (!order) return { ok: false, error: "not_found", message: `No order ${orderId}` };
      if (!caller.customerIds.has(order.customerId)) return { ok: false, error: "forbidden", message: "Not your order" };
      try {
        order.changeShippingAddress(new ShippingAddress(dto.street, dto.city, dto.postalCode, dto.country));
      } catch (error) {
        if (error instanceof DomainError) return { ok: false, error: "invalid", message: error.message };
        throw error;
      }
      await this.orders.save(order);
      return { ok: true, value: toSummaryDto(order) };
    });
  }
}

// Assembler: domain objects to DTO. Kept separate so the domain never knows about the wire format.
function toSummaryDto(order: Order): OrderSummaryDto {
  const a = order.shippingAddress;
  return {
    orderId: order.id,
    status: order.currentStatus,
    shipTo: { street: a.street, city: a.city, postalCode: a.postalCode, country: a.country },
    totalCents: order.totalCents,
    lines: order.lines.map((l) => ({
      sku: l.product.sku,
      name: l.product.name,
      quantity: l.qty,
      binLocation: l.binLocation,
      totalCents: l.totalCents,
    })),
  };
}
```

通过 HTTP 暴露外观是机械性的工作。每一个外观方法成为一个端点，而结果类型干净地映射到状态码上。

```typescript
declare const facade: OrderRemoteFacade;
declare function authenticate(headers: Headers): Promise<Caller | undefined>;

const statusFor = { not_found: 404, forbidden: 403, invalid: 422 } as const;

export async function handle(request: Request): Promise<Response> {
  const caller = await authenticate(request.headers);
  if (!caller) return new Response(null, { status: 401 });

  const url = new URL(request.url);
  const match = /^\/orders\/([^/]+)(\/shipping-address)?$/.exec(url.pathname);
  if (!match) return new Response(null, { status: 404 });
  const orderId = decodeURIComponent(match[1]);

  const result =
    request.method === "GET" && !match[2]
      ? await facade.getOrderSummary(caller, orderId)
      : request.method === "PUT" && match[2]
        ? await facade.changeShippingAddress(caller, orderId, (await request.json()) as AddressDto)
        : undefined;

  if (!result) return new Response(null, { status: 405 });
  return result.ok
    ? Response.json(result.value)
    : Response.json({ error: result.error, message: result.message }, { status: statusFor[result.error] });
}
```

合作伙伴门户现在用一个请求绘制订单屏幕，用一个请求修改一个地址。如果地址无效，什么也不会改变。领域类没有被触及，而在仓储服务内部运行的代码继续直接使用它们。在生产环境中，你还会在构建 DTO 之前根据一个模式校验传入的 JSON，因为上面的类型断言只是一个编译时的声明。

## 何时使用

- 客户端跨越一个进程或网络边界调用你的对象：另一个服务、一个移动应用、一个浏览器或一个合作伙伴系统。
- 你拥有、或者想要保留一个如果被直接暴露就会很啰嗦的细粒度领域模型。
- 一个远程客户端的任务所需要的数据或修改跨越了好几个对象，而你希望每一项任务都是一次原子调用。
- 你需要一份稳定的远程契约，它可以独立于内部的对象设计而演进。
- 性能分析显示每一个用户动作都有许多次小的远程调用，即[啰嗦 I/O](https://learn.microsoft.com/en-us/azure/architecture/antipatterns/chatty-io/) 症状。

## 何时不使用

- 所有的调用者都在同一个进程中运行。一个本地的细粒度接口是更好的设计，而一个外观除了转换之外什么也没有增加。
- 作为存放业务逻辑的地方。如果外观方法开始作出决策，就提取出一个[服务层](../服务层/)，或者把规则移入领域。
- 当外观为每一个客户端的每一个屏幕都长出一个方法时。如果客户端之间分化得很厉害，就给每一个客户端它自己的外观，或者一个[服务于前端的后端](../服务于前端的后端/)层。
- 当调用者需要组合来自许多个单独服务的数据时。那种聚合属于一个 [API 网关](../api-网关/)或[网关聚合](../网关聚合/)，而不是一个服务内部。
- 当诸如 GraphQL 之类的查询语言已经让客户端可以在一次往返中恰好获取它们所需要的东西，而你也能接受它的运维代价时。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一项用户任务只有少数几次往返，所以网络上的延迟要低得多 | 又多了一层，外加需要编写和维护的 DTO 和组装器 |
| 细粒度的领域模型为本地使用保持完好无损 | 粗粒度的方法获取的数据可能比某些调用者所需要的更多 |
| 安全、事务和序列化的天然边界 | 随着客户端需求的分化，外观方法往往会成倍增加 |
| 远程契约与内部的对象设计解耦 | 映射代码是重复性的，并且很容易出现细微的错误 |
| 在一次调用中进行原子性的多对象更新 | 存在把业务逻辑偷偷放进外观的诱惑 |

核心矛盾在于粒度。粗粒度的调用在网络上很高效，但被特定客户端的需求所塑造；细粒度的接口是可复用的，但很啰嗦。远程外观通过拒绝二选一来解决这个矛盾：它在调用廉价的地方保留细粒度的对象，而只在调用昂贵的边界上放置粗粒度的方法。它所要求的纪律是让这条边界保持单薄。一个只负责查找、委托和组装的远程外观，在客户端变化时很容易修改。一个长出了业务规则的远程外观，则是一个乔装打扮的第二个领域模型。

## 实现要点

- **围绕客户端的任务来设计方法。** 从远程调用者的屏幕或工作流出发，而不是从领域类出发。
- **让外观保持无状态。** 无状态的外观可以水平扩展，并能在重启之后幸存下来；Fowler 推荐这样做，而有状态的会话应当是一个有意识的选择。
- **把安全和事务放在这里。** 外观是检查调用者是谁、以及为每一次调用开启和提交一个事务的天然之处。
- **返回显式的错误。** 一个有类型的结果，就像示例中那样，可以干净地映射到 HTTP 状态码或 RPC 错误码上，并防止领域异常泄漏出去。
- **为契约标注版本。** DTO 是一个公共 API。以兼容的方式增加字段，并避免重命名；领域可以在它们背后自由地变化。
- **在两个层次上进行测试。** 针对领域对象对组装器进行单元测试，并用一个内存中的仓储测试外观，以验证授权和事务。

## 已知应用

- Enterprise JavaBeans 应用程序中的会话外观，正是出于这个原因把细粒度的实体 bean 包装在粗粒度的会话 bean 方法之后。
- gRPC 服务通常会被设计为带有粗粒度的请求和响应消息，而 Google 的 API 设计指南偏爱返回完整资源、而不是单个字段的面向资源的方法。
- 带有数据契约的 Windows Communication Foundation（WCF）服务契约，是带有 DTO 的远程外观的一种常见 .NET 形式。
- 许多位于一个丰富的内部领域模型之前的 REST API，在实践中就是远程外观：每一个端点查找领域对象，调用它们，并序列化一份表示。

## 相关模式

- [数据传输对象](../数据传输对象/)：外观发送和接收的数据包；这两个模式几乎总是一起出现。
- [外观模式](../外观模式/)：GoF 中为一个子系统提供更简单接口的一般性模式，没有对分布式的侧重。
- [服务层](../服务层/)：定义应用程序的操作并协调逻辑；一个远程外观常常位于它之上。
- [API 网关](../api-网关/)：一个位于许多服务之前、而不是一个应用程序的对象之前的单独的边缘组件。
- [服务于前端的后端](../服务于前端的后端/)：每种客户端类型一个后端，当一个外观无法服务于分化的客户端时很有用。
- [网关聚合](../网关聚合/)：在网关处而不是一个服务内部，把对好几个服务的调用合并为一次。
- [领域模型](../领域模型/)：外观保护其免受啰嗦的远程使用的细粒度对象模型。
- [分层架构](../分层架构/)：外观标志着远程表现层与应用程序之间的边界。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，第 7 章，“Distribution Strategies”，以及第 15 章，“Distribution Patterns”。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Remote Facade”，PoEAA 目录。<https://martinfowler.com/eaaCatalog/remoteFacade.html>
- Martin Fowler，“Microservices and the First Law of Distributed Objects”，martinfowler.com，2014 年。<https://martinfowler.com/articles/distributed-objects-microservices.html>
- Deepak Alur、John Crupi 和 Dan Malks，*Core J2EE Patterns: Best Practices and Design Strategies*，第 2 版，Prentice Hall，2003 年。
- Oracle，“Core J2EE Patterns: Session Facade”。<https://www.oracle.com/java/technologies/session-facade.html>
- Jim Waldo、Geoff Wyant、Ann Wollrath 和 Sam Kendall，“A Note on Distributed Computing”，Sun Microsystems Laboratories，技术报告 SMLI TR-94-29，1994 年。
- Microsoft，“Chatty I/O antipattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/antipatterns/chatty-io/>
- Martin Fowler，“Data Transfer Object”，PoEAA 目录。<https://martinfowler.com/eaaCatalog/dataTransferObject.html>
- Wikipedia，“Fallacies of distributed computing”。<https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing>
