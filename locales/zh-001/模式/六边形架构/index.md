---
title: 六边形架构
slug: 六边形架构
category: architecture
kind: pattern
summary: 把应用程序的逻辑放在中心，让它只通过它自己定义的端口与外部世界交谈，并用一个可替换的适配器把每一种技术连接到一个端口上。
aliases:
  - 端口与适配器
  - Ports and Adapters
tags:
  - architecture-style
  - testability
  - dependency-inversion
  - domain-isolation
related:
  - 洋葱架构
  - 整洁架构
  - 分层架构
  - 适配器模式
  - 依赖倒置原则
  - 函数式核心-命令式外壳
  - 防腐层
  - 测试替身
---
# 六边形架构

## 概要

六边形架构，Alistair Cockburn 也把它命名为端口与适配器，它把应用程序放在中间，而把其他一切（用户界面、数据库、消息代理、其他服务、测试工具）放在它的外面。应用程序声明端口：用它自己的词汇表达的接口，对应它与外部进行的每一种对话。适配器在一个端口与一种特定的技术之间进行转换。因为应用程序只依赖于它的端口，所以你可以像通过一个网页请求那样轻松地从一个测试中驱动它，并且可以在不触及逻辑的情况下更换一个数据库或支付服务商。

## 别名

端口与适配器（Ports and Adapters）。这是 Cockburn 后来更偏爱的名字；“六边形”只是指那张图，它的六条边留出了展示好几个端口的空间，与有六个什么东西毫无关系。

## 意图

让一个应用程序能够同样地被用户、程序、自动化测试或批处理脚本驱动，并且能够在与其最终的运行时设备和数据库相隔离的情况下进行开发和测试。

## 问题

设想一个下单服务。一个典型的第一版有一个 HTTP 路由处理器，它解析请求，开启一个数据库事务，运行一些 SQL 来加载客户和商品，计算带有折扣的总额，调用支付服务商的软件开发工具包（SDK），插入订单，并发送一封确认邮件。它大约有 150 行，并且能够工作。

六个月之后，问题显现出来了。测试折扣规则需要一个运行中的数据库和一个被模拟的 HTTP 层，所以团队写的测试很少，而且很慢。业务方希望订单也能从一个合作伙伴的消息队列到达，这意味着要复制这个处理器，并替换掉顶部的解析部分。公司更换了一家新的支付服务商，结果发现 SDK 的类型贯穿了整个订单逻辑。每一次改动都有破坏某些东西的风险，因为业务规则和技术纠缠在一个函数之中。

[分层架构](../分层架构/)本应防止这种情况，但层次往往会泄漏：“业务层”导入了数据库层，数据库类型向上攀爬，而用户界面悄悄地混入了逻辑。Cockburn 注意到，“顶部”与“底部”之间的不对称才是真正的罪魁祸首。用户界面和数据库都只不过是应用程序与之交谈的外部事物。

## 背景与制约因素

- **业务逻辑应当无需基础设施就可以测试。** 快速的、确定性的测试需要逻辑在没有数据库、网络或时钟的情况下运行。
- **进入的方式不止一种。** HTTP、一个命令行界面、一个消息消费者、一个定时作业以及测试，都会触发同样的用例。
- **出去的方式也不止一种。** 存储、支付、电子邮件以及其他服务，每一个都有真实的和伪造的版本，并且多年来会被不断替换。
- **技术不应当支配领域模型。** 一个 ORM 的注解或一个 SDK 的类型，不应当塑造你为订单建模的方式。
- **间接是有代价的。** 每一个端口都是一个接口加上至少两个需要保持同步的实现。
- **团队成员需要一条简单的规则。** 一条在每一个文件上都需要判断的边界会被侵蚀；一条关于依赖方向的规则更容易遵守。

## 解决方案

把系统划分为内部和外部，并让所有的依赖都指向内部。

- **应用程序（六边形）**：用例和领域逻辑。它不导入任何技术性的东西。
- **端口**：由应用程序所拥有的接口，以对话的目的、而不是技术来命名。有两种：
  - **驱动（主）端口**是外部为了让应用程序做某件事而调用的东西，例如 `PlaceOrder`。
  - **被驱动（次）端口**是应用程序在需要外部的某样东西时所调用的东西，例如 `OrderRepository` 或 `PaymentGateway`。
- **适配器**：每个端口的每种技术一个。一个**驱动适配器**（HTTP 处理器、队列消费者、测试）把一个外部事件转换为对一个驱动端口的调用。一个**被驱动适配器**（Postgres 仓储、基于 Stripe 的网关、内存中的伪造实现）使用一种特定的技术来实现一个被驱动端口。
- **配置器**：启动代码，常被称为组合根，它挑选适配器并把它们插入应用程序。

被驱动端口就是付诸实践的[依赖倒置原则](../依赖倒置原则/)：应用程序定义接口，由基础设施实现它，所以即使控制流从领域流向数据库，源代码的依赖也是从数据库指向领域。每一个适配器都是[适配器模式](../适配器模式/)这一设计模式的一个实例。

## 结构

```mermaid
flowchart LR
    HTTP[HTTP adapter] --> PO
    Queue[Partner queue adapter] --> PO
    Test[Test harness] --> PO
    subgraph App["Application"]
        PO([Driving port: PlaceOrder]) --> UC[Order placement logic]
        UC --> Repo([Driven port: OrderRepository])
        UC --> Pay([Driven port: PaymentGateway])
    end
    Repo --> PG[Postgres adapter]
    Repo --> Mem[In-memory adapter]
    Pay --> Stripe[Payment provider adapter]
    Pay --> FakePay[Fake payment adapter]
```

在左边，每一个驱动适配器都调用同一个端口。在右边，每一个被驱动端口都有不止一个适配器：一个用于生产环境的真实适配器，以及一个用于测试和本地开发的伪造适配器。左右布局的画法是有意为之的。Cockburn 把层次横过来重新画了一遍，使任何外部事物都不在应用程序的“下面”；每一个都只是在外面而已。

## 示例

应用程序用普通的 TypeScript 定义它的端口和逻辑，不从六边形之外导入任何东西。

```typescript
// application/ports.ts
export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }
export interface Order { id: string; customerId: string; lines: OrderLine[]; totalCents: number; status: "paid" | "payment-failed" }

export interface PlaceOrder {
  // Driving port
  execute(command: { customerId: string; lines: OrderLine[]; couponCode?: string }): Promise<Order>;
}

export interface OrderRepository {
  // Driven port
  save(order: Order): Promise<void>;
  countPaidOrders(customerId: string): Promise<number>;
}

export interface PaymentGateway {
  // Driven port
  charge(customerId: string, amountCents: number, idempotencyKey: string): Promise<"approved" | "declined">;
}

export interface IdGenerator { next(): string }
```

```typescript
// application/place-order.ts
import type { IdGenerator, Order, OrderRepository, PaymentGateway, PlaceOrder } from "./ports.js";

export class PlaceOrderService implements PlaceOrder {
  constructor(
    private readonly orders: OrderRepository,
    private readonly payments: PaymentGateway,
    private readonly ids: IdGenerator,
  ) {}

  async execute(command: Parameters<PlaceOrder["execute"]>[0]): Promise<Order> {
    if (command.lines.length === 0) throw new Error("An order needs at least one line");
    const subtotal = command.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
    const discount = await this.discountFor(command.customerId, command.couponCode, subtotal);
    const id = this.ids.next();
    const outcome = await this.payments.charge(command.customerId, subtotal - discount, id);
    const order: Order = {
      id,
      customerId: command.customerId,
      lines: command.lines,
      totalCents: subtotal - discount,
      status: outcome === "approved" ? "paid" : "payment-failed",
    };
    await this.orders.save(order);
    return order;
  }

  // Business rule: 10% off a first order with the WELCOME coupon.
  private async discountFor(customerId: string, coupon: string | undefined, subtotal: number): Promise<number> {
    if (coupon !== "WELCOME") return 0;
    return (await this.orders.countPaidOrders(customerId)) === 0 ? Math.round(subtotal * 0.1) : 0;
  }
}
```

适配器住在外面。下面是一个基于标准的 `Request` 和 `Response` 网页类型构建的驱动适配器，以及一个基于一个最小化 SQL 客户端接口的被驱动适配器：

```typescript
// adapters/http-place-order.ts
import type { PlaceOrder } from "../application/ports.js";

export function placeOrderHandler(useCase: PlaceOrder) {
  return async (request: Request): Promise<Response> => {
    const body = (await request.json()) as { customer_id?: string; items?: { sku: string; qty: number; price_cents: number }[]; coupon?: string };
    if (!body.customer_id || !Array.isArray(body.items)) return Response.json({ error: "customer_id and items are required" }, { status: 400 });
    try {
      const order = await useCase.execute({
        customerId: body.customer_id,
        lines: body.items.map((i) => ({ sku: i.sku, quantity: i.qty, unitPriceCents: i.price_cents })),
        couponCode: body.coupon,
      });
      return Response.json({ order_id: order.id, total_cents: order.totalCents, status: order.status }, { status: 201 });
    } catch (error) {
      return Response.json({ error: (error as Error).message }, { status: 422 });
    }
  };
}

// adapters/sql-order-repository.ts
import type { Order, OrderRepository } from "../application/ports.js";

export interface SqlClient { query<R>(sql: string, params: unknown[]): Promise<R[]> }

export class SqlOrderRepository implements OrderRepository {
  constructor(private readonly db: SqlClient) {}

  async save(order: Order): Promise<void> {
    await this.db.query(
      "INSERT INTO orders (id, customer_id, total_cents, status, lines) VALUES ($1, $2, $3, $4, $5)",
      [order.id, order.customerId, order.totalCents, order.status, JSON.stringify(order.lines)],
    );
  }

  async countPaidOrders(customerId: string): Promise<number> {
    const [row] = await this.db.query<{ n: string }>("SELECT count(*) AS n FROM orders WHERE customer_id = $1 AND status = 'paid'", [customerId]);
    return Number(row?.n ?? 0);
  }
}
```

测试只是另一个驱动适配器，在六边形之后使用内存中的被驱动适配器：

```typescript
import { strict as assert } from "node:assert";
import { PlaceOrderService } from "./application/place-order.js";
import type { Order, OrderRepository, PaymentGateway } from "./application/ports.js";

class InMemoryOrders implements OrderRepository {
  readonly saved: Order[] = [];
  async save(order: Order) { this.saved.push(order); }
  async countPaidOrders(customerId: string) { return this.saved.filter((o) => o.customerId === customerId && o.status === "paid").length; }
}
const approveAll: PaymentGateway = { charge: async () => "approved" };
let seq = 0;

const orders = new InMemoryOrders();
const placeOrder = new PlaceOrderService(orders, approveAll, { next: () => `ord_${++seq}` });

const first = await placeOrder.execute({ customerId: "c1", lines: [{ sku: "MUG", quantity: 2, unitPriceCents: 1_500 }], couponCode: "WELCOME" });
assert.equal(first.totalCents, 2_700);
const second = await placeOrder.execute({ customerId: "c1", lines: [{ sku: "MUG", quantity: 2, unitPriceCents: 1_500 }], couponCode: "WELCOME" });
assert.equal(second.totalCents, 3_000);
```

在生产环境中，组合根构建出 `new PlaceOrderService(new SqlOrderRepository(pool), new ProviderPaymentGateway(apiKey), uuidGenerator)`，并把它传给 `placeOrderHandler`。一个合作伙伴队列消费者会收到同一个 `PlaceOrderService` 实例。无论哪一种情况，都不需要修改任何业务代码。

## 何时使用

- 应用程序有着值得进行快速、隔离测试的有意义的业务逻辑。
- 同样的用例会从好几个渠道被触发：HTTP、消息传递、定时作业、命令行工具。
- 外部依赖（数据库、支付服务商、电子邮件、其他服务）很可能会被替换，或者需要逼真的伪造实现。
- 你希望推迟技术决策，先针对内存中的适配器构建核心。
- 好几个团队在同一个服务上工作，而一条单一的、简单的依赖规则可以帮助他们守住边界。

## 何时不使用

- 服务主要是数据进、数据出：一个基于数据库的轻薄的创建、读取、更新和删除（CRUD）层。端口只会镜像数据表，不会增加任何东西。
- 应用程序是一个小脚本或短命的原型，在那里间接的代价比它节省的更多。
- 性能依赖于特定于技术的特性（批量加载、数据库端计算），而一个通用的端口会把它们隐藏起来。你仍然可以使用这个模式，只是要围绕这些能力来塑造端口。
- 团队还没有准备好维护伪造实现。一个只有一个适配器、并且没有针对它的测试的被驱动端口，只是仪式。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 业务逻辑无需基础设施就可以测试 | 更多的接口、文件和映射代码 |
| 新的渠道就是新的适配器，而不是逻辑的副本 | 外部模型与内部模型之间的映射是重复性的 |
| 技术可以在一个端口之后被替换 | 被设计得过于通用的端口会隐藏有用的能力 |
| 一条清晰的规则：依赖指向内部 | 除非针对同一份契约进行测试，否则伪造实现可能会偏离真实的行为 |
| 鼓励用业务术语、而不是数据表术语来建模 | 新人一开始可能会觉得这种间接令人困惑 |

核心矛盾在于隔离与直接之间。每一个端口都为你换来了一条用于测试和替换的接缝，而每一个端口都是一个你必须编写并保持正确的转换层。把端口放在外部世界确实多变或缓慢的地方（存储、外部服务、时钟、消息传递），并让内部可以自由地成为普通的代码，而不要在你自己逻辑的各个部分之间发明端口。

## 实现要点

- **按照目的为端口命名。** `PaymentGateway.charge` 读起来是业务意图；`StripeClient.createPaymentIntent` 则泄露了一个供应商。
- **为被驱动端口编写契约测试。** 针对真实的适配器和伪造的适配器运行同一套测试，使伪造实现保持诚实。
- **把转换留在适配器中。** 蛇形命名的 JSON、数据库行和 SDK 类型都止步于适配器。在内部，使用你自己的类型。
- **事务是一个外部的关注点**，但内部仍然需要它。一种常见的做法是使用一个诸如 `UnitOfWork` 的被驱动端口，或者使用一个把用例包裹在一个事务之中的驱动适配器。
- **不要把它与分层混为一谈。** 六边形有两个区域（内部和外部），而不是一个堆叠。[洋葱架构](../洋葱架构/)和[整洁架构](../整洁架构/)把内部细化为若干环；六边形则让它的内部结构保持开放。
- **在边缘进行防腐。** 当一个外部模型很混乱时，一个被驱动适配器可以成长为一个[防腐层](../防腐层/)。

## 已知应用

- Alistair Cockburn 在 1990 年代提出了这个思想，并于 2005 年在他的网站上以“Hexagonal Architecture”为名发表了它。
- Steve Freeman 和 Nat Pryce 的 *Growing Object-Oriented Software, Guided by Tests* 在其完整的示例中自始至终应用了端口与适配器。
- Vaughn Vernon 的 *Implementing Domain-Driven Design* 推荐把六边形作为领域模型的天然归宿。
- Microsoft 的 .NET 架构指南把“整洁架构”描述为又名六边形或端口与适配器，并在 eShopOnWeb 参考应用程序中展示了它。

## 相关模式

- [洋葱架构](../洋葱架构/)：在六边形内部增加了同心层次，领域模型位于中心。
- [整洁架构](../整洁架构/)：对六边形、洋葱以及其他架构的一种综合，有着命名的环和一条严格的依赖规则。
- [分层架构](../分层架构/)：六边形所反对的自上而下的风格。
- [适配器模式](../适配器模式/)：每一个适配器所实例化的设计模式。
- [依赖倒置原则](../依赖倒置原则/)：被驱动端口背后的原则。
- [函数式核心-命令式外壳](../函数式核心-命令式外壳/)：对同样的内部与外部划分的一种函数式诠释。
- [防腐层](../防腐层/)：一个保护内部免受外来模型影响的丰富的适配器。
- [测试替身](../测试替身/)：测试一侧的被驱动适配器就是它。

## 参考文献与延伸阅读

- Alistair Cockburn，“Hexagonal architecture”，alistair.cockburn.us，2005 年。<https://alistair.cockburn.us/hexagonal-architecture/>
- Alistair Cockburn 和 Juan Manuel Garrido de Paz，*Hexagonal Architecture Explained*，Humans and Technology，2024 年。
- Steve Freeman 和 Nat Pryce，*Growing Object-Oriented Software, Guided by Tests*，Addison-Wesley，2009 年。<http://www.growing-object-oriented-software.com/>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年。第 4 章在其他架构之中讨论了六边形。
- Microsoft，“Common web application architectures”，.NET architecture guides。<https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures>
- Martin Fowler，“Presentation Domain Data Layering”，martinfowler.com，2015 年。<https://martinfowler.com/bliki/PresentationDomainDataLayering.html>
- Wikipedia，“Hexagonal architecture (software)”。<https://en.wikipedia.org/wiki/Hexagonal_architecture_(software)>
