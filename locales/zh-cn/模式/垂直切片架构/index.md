---
title: 垂直切片架构
slug: 垂直切片架构
category: architecture
kind: pattern
summary: 围绕单个的特性或请求来组织一个应用程序，每一个特性或请求都是一个切片，拥有从端点一直到数据访问的一切，而不是围绕水平的技术层次来组织。
aliases:
  - 特性切片
  - 特性文件夹
  - Feature slices
  - Feature folders
tags:
  - code-organization
  - cohesion
  - coupling
  - cqrs
related:
  - 分层架构
  - 整洁架构
  - 命令查询职责分离
  - 事务脚本
  - 中介者模式
  - 模块化单体
  - 领域模型
  - 高内聚
---
# 垂直切片架构

## 概要

垂直切片架构按特性、而不是按技术层次来组织一个应用程序。系统所处理的每一个请求，例如“下订单”或“获取订单摘要”，都是一个切片，包含它自己的输入模型、校验、逻辑、数据访问和响应，通常放在一个文件夹中，甚至一个文件中。切片之间尽可能少地共享东西，所以增加或修改一个特性意味着只触及一个切片，而不是编辑每一个层次。

## 别名

特性切片、特性文件夹。Jimmy Bogard 在他 2018 年的文章“Vertical Slice Architecture”中命名并描述了这种方法，这建立在他多年使用自己的 MediatR 库的经验之上。它与“按特性打包”相关，但比后者更窄。

## 意图

最大化一个特性之内的[内聚](https://en.wikipedia.org/wiki/Cohesion_(computer_science))，并最小化特性之间的耦合，使每一次修改都是局部的，并且每一个切片都可以使用适合它自身需要的最简单的实现。

## 问题

设想一个典型的分层订单系统：控制器、服务、仓储和实体，每一种都在它自己的文件夹或项目中。你被要求增加“让客户在结账时使用一张礼品卡”。你给 `OrdersController` 增加了一个端点，给 `OrderService` 增加了一个方法，给 `IOrderRepository` 及其实现增加了一个方法，给 `Order` 实体增加了一个属性，给 `OrderDto` 增加了一个字段。五个文件夹中的五个文件，其中大多数都已经有几百行长了，因为多年来订单领域的每一个特性都一直在往它们里面添加东西。

层次让每一种代码都很容易找到，却把每一个特性分散到了整个代码库中。共享的服务成长为一个个装满了松散相关方法的大杂烩。为了支持礼品卡而对 `OrderService` 进行的一次修改，有破坏退款的风险，因为两者使用了同一个带有一个新标志的方法。只需要三个列的读取，与复杂的写入一样要经过同一个仓储和丰富的领域对象，所以你仅仅为了显示一个列表，就要加载一个聚合并映射两次。而[分层架构](../分层架构/)中每一个请求都必须经过每一层的规则，给最简单的操作也增加了仪式。

## 背景与制约因素

- **修改通常是特性形态的。** 产品需求以“增加这项能力”的形式到来，而不是“修改数据访问层”。
- **特性的复杂度各不相同。** 一个查询屏幕和一个定价引擎不应该得到同样的结构。
- **共享的抽象会招来耦合。** 一个被每一个特性使用的通用仓储或服务，会让每一个特性都依赖于其他每一个特性的需要。
- **重复也是一种风险。** 没有共享代码，同样的校验或计算可能会在切片之间出现偏差。
- **团队需要惯例。** 在每一个切片内部的完全自由，可能会让代码库变得不一致。
- **横切关注点仍然存在。** 日志记录、授权、事务和校验适用于每一个请求。

## 解决方案

把每一个请求当作一个设计单位。为每一个命令（一次变更）和每一个查询（一次读取）创建一个切片，它拥有从系统边缘到数据存储再返回的完整路径。把切片的文件放在一起，并以特性来命名。在一个切片内部，使用任何适合它的方法：对于一个简单的查询，几行 SQL；对于一个规则繁多的命令，一个丰富的[领域模型](../领域模型/)；对于其他东西，调用一个外部服务。

参与者有：

- **请求**：一个操作的输入类型，例如 `PlaceOrder` 或 `GetOrderSummary`。
- **处理器**：履行请求的代码。它可以是单个函数。它可以直接与数据库交谈，调用领域对象，或者两者兼而有之。
- **响应**：输出类型，按照调用者、而不是数据库来塑造。
- **校验器**（可选）：该请求的输入规则，放在它的旁边。
- **管道**（可选）：应用在每一个处理器周围的横切行为（日志记录、校验、授权、事务），常常通过一个[中介者模式](../中介者模式/)或中间件来实现。
- **共享的领域代码**：当好几个切片确实需要同样的业务规则时被提取出来的领域对象和服务。它是从重构中成长起来的，而不是来自预先的分层。

这种方法天然地契合[命令查询职责分离](../命令查询职责分离/)，因为命令和查询本来就是带有各自模型的独立切片。Bogard 的指导是，让每一个切片一开始都很简单，采用[事务脚本](../事务脚本/)的风格，并在出现诸如重复的业务逻辑之类的代码坏味道时，朝着领域模型的方向重构。

## 结构

```mermaid
flowchart LR
    subgraph PlaceOrder[Place order slice]
      PO1[Endpoint] --> PO2[Validator] --> PO3[Handler] --> PO4[Domain model + repository]
    end
    subgraph GetSummary[Get order summary slice]
      GS1[Endpoint] --> GS2[Handler] --> GS3[Direct SQL query]
    end
    subgraph CancelOrder[Cancel order slice]
      CO1[Endpoint] --> CO2[Handler] --> CO3[Domain model + repository]
    end
    PO4 --> DB[(Database)]
    GS3 --> DB
    CO3 --> DB
```

按列、而不是按行来阅读这张图。在一个分层的设计中，你会看到每一个请求都要穿过的水平带（展示、业务、数据）。在这里，每一个请求都是一列，有它自己通往数据库的路径。下订单和取消订单两个切片都使用同一个领域模型，因为它们共享业务规则；摘要切片则跳过了它，只读取它所需要的那些列。

## 示例

下面是一个按切片组织的订单特性领域。目录布局承载了大部分的设计：

```text
src/features/orders/
  place-order.ts
  get-order-summary.ts
  cancel-order.ts
  order.ts          // shared domain rules, extracted once two slices needed them
src/infrastructure/
  db.ts
  http.ts
```

命令切片校验输入，使用领域对象来处理它的规则，并在一个事务中进行写入。它所需要的一切都在一个文件中。

```typescript
// src/features/orders/place-order.ts
import type { Db } from "../../infrastructure/db.js";
import { DomainError, Order } from "./order.js";

export interface PlaceOrderRequest {
  customerId: string;
  lines: { sku: string; quantity: number }[];
}

export interface PlaceOrderResponse {
  orderId: string;
  totalCents: number;
}

export async function placeOrder(db: Db, input: unknown): Promise<PlaceOrderResponse> {
  const request = validate(input);

  return db.transaction(async (tx) => {
    const skus = request.lines.map((l) => l.sku);
    const prices = await tx.query<{ sku: string; price_cents: number }>(
      "select sku, price_cents from products where sku = any($1) and active",
      [skus],
    );
    const order = Order.place(request.customerId, request.lines, new Map(prices.map((p) => [p.sku, p.price_cents] as const)));

    await tx.execute(
      "insert into orders (id, customer_id, status, total_cents) values ($1, $2, $3, $4)",
      [order.id, order.customerId, order.status, order.totalCents],
    );
    for (const line of order.lines) {
      await tx.execute(
        "insert into order_lines (order_id, sku, quantity, unit_price_cents) values ($1, $2, $3, $4)",
        [order.id, line.sku, line.quantity, line.unitPriceCents],
      );
    }
    return { orderId: order.id, totalCents: order.totalCents };
  });
}

// Validation lives with the slice that needs it.
function validate(input: unknown): PlaceOrderRequest {
  const body = input as Partial<PlaceOrderRequest> | null;
  if (typeof body?.customerId !== "string" || body.customerId.length === 0) throw new DomainError("customerId is required");
  if (!Array.isArray(body.lines) || body.lines.length === 0) throw new DomainError("at least one line is required");
  for (const line of body.lines) {
    if (typeof line?.sku !== "string" || !Number.isInteger(line.quantity) || line.quantity <= 0) {
      throw new DomainError("each line needs a sku and a positive integer quantity");
    }
  }
  return { customerId: body.customerId, lines: body.lines.map((l) => ({ sku: l.sku, quantity: l.quantity })) };
}
```

查询切片则有意地不同。它没有领域对象，没有仓储，并且只返回屏幕所显示的内容。

```typescript
// src/features/orders/get-order-summary.ts
import type { Db } from "../../infrastructure/db.js";

export interface OrderSummary {
  orderId: string;
  status: string;
  totalCents: number;
  itemCount: number;
  placedAt: string;
}

export async function getOrderSummary(db: Db, orderId: string, customerId: string): Promise<OrderSummary | null> {
  const rows = await db.query<OrderSummary>(
    `select o.id as "orderId", o.status, o.total_cents as "totalCents",
            coalesce(sum(l.quantity), 0)::int as "itemCount", o.created_at as "placedAt"
       from orders o left join order_lines l on l.order_id = o.id
      where o.id = $1 and o.customer_id = $2
      group by o.id`,
    [orderId, customerId],
  );
  return rows[0] ?? null;
}
```

共享的领域对象只持有多于一个切片所需要的规则，而 HTTP 的连接只是一个轻薄的路由列表，每一条路由都指向一个切片。

```typescript
// src/features/orders/order.ts
import { randomUUID } from "node:crypto";

export class DomainError extends Error {}

interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

export class Order {
  private constructor(
    readonly id: string,
    readonly customerId: string,
    readonly lines: readonly OrderLine[],
    readonly status: "placed" | "canceled",
  ) {}

  get totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  static place(customerId: string, lines: { sku: string; quantity: number }[], prices: Map<string, number>): Order {
    const priced = lines.map((l) => {
      const unitPriceCents = prices.get(l.sku);
      if (unitPriceCents === undefined) throw new DomainError("Unknown or inactive SKU " + l.sku);
      return { ...l, unitPriceCents };
    });
    return new Order(randomUUID(), customerId, priced, "placed");
  }
}

// src/infrastructure/http.ts (excerpt)
import { placeOrder } from "../features/orders/place-order.js";
import { getOrderSummary } from "../features/orders/get-order-summary.js";
import type { Db } from "./db.js";

export function routes(db: Db) {
  return {
    "POST /orders": (body: unknown) => placeOrder(db, body),
    "GET /orders/:id": (params: { id: string }, user: { customerId: string }) =>
      getOrderSummary(db, params.id, user.customerId),
  } as const;
}
```

现在，增加礼品卡意味着在这些文件旁边增加一个 `apply-gift-card.ts`，外加一条路由。`get-order-summary.ts` 中的任何东西都不会改变，而订单文件夹之外的任何东西都不需要知道这件事。

## 何时使用

- 大多数工作以新的或修改过的特性的形式到来，而你希望每一次修改都触及尽可能少的文件。
- 各个特性的复杂度差异很大，而你希望简单的特性保持简单。
- 你已经把命令与查询分开了，或者想要这样做，而一个同时服务于两者的单一共享模型已经变得很别扭。
- 一个分层的代码库已经长出了每一个特性都依赖的“上帝服务”和通用仓储。
- 团队能够自如地识别重复，并在重复出现时把共享的逻辑重构出来。

## 何时不使用

- 应用程序主要是一个基于数据库的轻薄的创建-读取-更新-删除（CRUD）层，各个操作几乎完全相同；一种通用的方法可能更简短。
- 团队在重构上缺乏经验，会让重复的业务规则在切片之间出现偏差。
- 领域被复杂的、相互关联的不变式所主导，而大多数操作都会触及它们；一个强大的中央领域模型可能是更好的组织原则，切片只出现在应用的边缘。
- 出于监管或组织上的原因，你需要严格的、被强制执行的技术分层，例如由不同的团队分别拥有用户界面和数据层。
- 代码库是一个可复用的库，而不是一个处理请求的应用程序；没有可供切分的天然“请求”。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 修改是局部的：一个特性，一个文件夹 | 在被重构出来之前，切片之间会有一些重复 |
| 每一个切片都可以使用最简单的合适方法 | 如果惯例不够有力，切片之间会不一致 |
| 没有会成长为上帝对象的共享服务 | 共享的业务规则可能会被遗漏并出现偏差 |
| 天然地契合 CQRS；查询可以绕过领域模型 | 横切关注点需要一个管道或中间件来保持一致 |
| 很容易删除一个特性：移除它的切片即可 | 习惯于分层的开发者必须学会何时提取共享代码 |
| 新的团队成员可以端到端地理解一个特性 | 更难整体替换基础设施，因为切片直接使用了它 |

核心矛盾在于局部性与复用之间。分层架构和整洁架构推动你预先定义可复用的抽象，这让代码保持一致，却通过这些抽象把特性耦合在了一起。垂直切片推动你把一切都保持在局部，这让特性之间解耦，却有出现重复的风险。切片的方法通过推迟复用来解决这个矛盾：平实地编写每一个切片，然后在真正的重复出现时提取共享的领域逻辑（[三次法则](../三次法则/)是一个有用的经验法则）。只有当你真的去做重构时，这才行得通。

## 实现要点

- **以行为来命名切片。** `place-order`、`cancel-order`、`get-order-summary`，而不是 `order-service`。
- **把横切关注点放在一个管道中。** 授权、校验、日志记录和事务属于中间件或中介者行为，使切片不必各自重新发明它们。
- **按特性领域分组。** 每一个业务领域（订单、计费、商品目录）一个文件夹，切片放在其中，这让目录树保持可以浏览。这些领域常常会变成一个[模块化单体](../模块化单体/)的模块。
- **有意识地提取领域代码。** 当两个切片需要同一个不变式时，把它移到一个领域对象或函数中，就像上面的 `Order.place` 那样。
- **在切片层面进行测试。** 向一个处理器发送一个请求并检查数据库的集成测试，只需很少的模拟就能给出很高的信心，因为切片就是行为的单位。
- **垂直切片与端口和适配器是兼容的。** 在值得的地方，你仍然可以把基础设施放在接口之后；区别在于代码首先是按特性组织的。

## 已知应用

- MediatR，Jimmy Bogard 的 .NET 库，被广泛用来以一个请求、一个处理器和若干管道行为的形式实现垂直切片。
- Bogard 在 GitHub 上的 ContosoUniversity 示例应用程序，在 ASP.NET Core 中展示了这种方法。
- 许多团队在 Node.js 和 Java 代码库中以特性文件夹的形式应用同样的组织方式，有时使用一个中介者，有时就像上面的示例那样使用普通的函数。

## 相关模式

- [分层架构](../分层架构/)：垂直切片所反对的水平组织方式。
- [整洁架构](../整洁架构/)：同样以用例为中心，但在它们周围强制执行同心的层次和抽象；垂直切片在每一个特性内部放宽了这些规则。
- [命令查询职责分离](../命令查询职责分离/)：命令和查询变成了带有各自模型的独立切片。
- [事务脚本](../事务脚本/)：许多切片的简单起点。
- [领域模型](../领域模型/)：当切片需要共享的业务规则时，这些规则被移往的地方。
- [中介者模式](../中介者模式/)：一种把请求分派给切片处理器、并带有一个共享管道的常见机制。
- [模块化单体](../模块化单体/)：把切片分组为带有被强制执行的边界的模块。
- [自包含系统](../自包含系统/)：同样的“为一个关注点拥有整个技术栈”的思想，在整个应用程序的尺度上。

## 参考文献与延伸阅读

- Jimmy Bogard，“Vertical Slice Architecture”，jimmybogard.com，2018 年。<https://www.jimmybogard.com/vertical-slice-architecture/>
- Jimmy Bogard，使用 Razor Pages 和垂直切片的 ContosoUniversity 示例，GitHub。<https://github.com/jbogard/ContosoUniversityDotNetCore-Pages>
- Martin Fowler，“PresentationDomainDataLayering”，martinfowler.com，2015 年。<https://martinfowler.com/bliki/PresentationDomainDataLayering.html>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，关于事务脚本和领域模型。
- Robert C. Martin，*Clean Architecture: A Craftsman's Guide to Software Structure and Design*，Prentice Hall，2017 年。
- Greg Young，“CQRS Documents”，2010 年。<https://cqrs.files.wordpress.com/2010/11/cqrs_documents.pdf>
- Martin Fowler，“CQRS”，martinfowler.com，2011 年。<https://martinfowler.com/bliki/CQRS.html>
