---
title: 事务脚本
slug: 事务脚本
category: enterprise-application
kind: pattern
summary: 把业务逻辑组织为每个用户请求一个过程，每一个过程在单个事务之内读取数据、应用规则并写入结果。
aliases:
  - 脚本
  - 过程式业务逻辑
  - Script
  - Procedural business logic
tags:
  - poeaa
  - domain-logic
  - procedural
  - persistence
related:
  - 领域模型
  - 表模块
  - 服务层
  - 表数据入口
  - 行数据入口
  - 贫血领域模型
  - 重复代码
  - 工作单元
---
# 事务脚本

## 概要

一个事务脚本是一个从头到尾处理一个请求的单一过程：它校验输入，从数据库中读取它所需要的东西，应用业务规则，并写入结果，通常是在一个[数据库事务](https://en.wikipedia.org/wiki/Database_transaction)之内。应用程序是这样一些脚本的集合，用户可以执行的每一个动作对应一个脚本。它是组织领域逻辑最简单的方式，而对于数量惊人的系统来说，它也是正确的方式。

## 别名

脚本，或者简单地称为过程式业务逻辑。Martin Fowler 在 *Patterns of Enterprise Application Architecture*（PoEAA）中命名了它，把它作为组织领域逻辑的三种方式中的第一种，与[领域模型](../领域模型/)和[表模块](../表模块/)并列。

## 意图

把每一项业务操作保持在一个可读的地方，写成一个直截了当的步骤序列，使任何人都能理解当一个用户点击“下订单”时发生了什么，而无需在一张由相互协作的对象构成的网中追逐行为。

## 问题

你在为一家小型网上商店构建后台。业务需要少数几项操作：下订单、取消订单、退款、在一次到货之后调整库存，以及运行一份每晚的报表。每一项操作都是几项校验检查、几个查询、一两次计算，以及几次插入或更新。

你可以设计一个丰富的对象模型，带有 `Order`、`OrderLine`、`Product`、`StockLevel` 和 `Customer` 类，用一个对象关系映射器把它们映射到数据表，并把规则分散到这些类的方法上。但规则很单薄。下订单意味着“检查库存，如果折扣码有效就应用它，插入订单及其明细行，扣减库存”。几乎没有可以放到对象上的共享行为，而映射层的构建和学习成本会比它所支撑的逻辑还要高。

你需要的是这样一种方式：每一项操作都写得显然正确，以原子的方式运行，并且下一位开发者可以从上到下地读懂它。

## 背景与制约因素

- **逻辑主要是排序。** 每一项操作都是一份由步骤构成的配方，很少有相互作用的规则。
- **原子性很重要。** 库存和订单必须一起变化，否则就都不变，所以每一项操作都天然地对应一个事务。
- **在早期，可读性胜过抽象。** 一个你可以在一屏之内读完的过程，比分散在十个类中的行为更容易审查和调试。
- **重复会悄悄出现。** 好几项操作需要同一条规则（这个折扣码有效吗？），而最便宜的做法是把它复制过去。
- **复杂性往往会增长。** 今天简单的规则集，会变成明年一团乱麻般的特殊情况，而过程无法优雅地随着这种增长而扩展。
- **团队的熟悉程度。** 几乎每一位开发者在第一天就能上手针对 SQL 编写的过程式代码。

## 解决方案

为每一个业务事务编写一个过程（一个函数，或者一个无状态类上的一个方法）。这个过程接收请求的输入，开启一个事务，按顺序执行每一个步骤，然后提交。共享的步骤变成普通的辅助函数。数据访问要么内联地写成 SQL，要么委托给一个轻薄的网关，例如一个[表数据入口](../表数据入口/)或一个[行数据入口](../行数据入口/)。

参与者有：

- **事务脚本**：一项操作的过程，例如 `placeOrder` 或 `cancelOrder`。脚本可以作为单独的函数存在，也可以按主题领域被分组到一个带有多个方法的类中。
- **辅助函数**：用于多个脚本都需要的规则的小函数，例如计算一个折扣。
- **数据访问**：返回普通记录的 SQL 或网关。脚本并不拥有数据；它读取数据行，作出决定，然后写入数据行。
- **调用者**：一个把外部输入转换为一次脚本调用的控制器、消息处理器或命令行工具。

Fowler 描述了两种打包脚本的方式：每个脚本一个类（更接近[命令模式](../命令模式/)，当脚本需要被排队或记录时很方便），或者把好几个脚本作为一个按主题分组的类的方法。两者都可以。重要的是，组织的单位是操作，而不是概念。

## 结构

```mermaid
flowchart LR
    C[Controller or handler] --> S1[placeOrder script]
    C --> S2[cancelOrder script]
    C --> S3[recordDelivery script]
    S1 --> H[discount helper]
    S2 --> H
    S1 --> G[(Gateways or SQL)]
    S2 --> G
    S3 --> G
    G --> DB[(Database)]
```

每一个控制器动作都恰好调用一个脚本。脚本拥有事务边界，并为共享的规则调用辅助函数，为数据调用网关（或原始的 SQL）。在两次调用之间没有任何东西会被保留下来：数据库是唯一的状态。当你阅读 `placeOrder` 这个方框时，你读到的就是下订单的完整故事。

## 示例

下面的脚本使用了一个最小化的数据库客户端接口，使示例不依赖于任何框架。在实践中，它会是 `pg`、`mysql2`、Knex 或 Kysely。

```typescript
// Minimal database client, as provided by any SQL driver wrapper.
interface Tx {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  execute(sql: string, params?: unknown[]): Promise<{ rowCount: number }>;
}
interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

export class BusinessRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BusinessRuleError";
  }
}

export interface PlaceOrderInput {
  customerId: string;
  lines: { sku: string; quantity: number }[];
  discountCode?: string;
}

interface ProductRow { sku: string; price_cents: number; stock: number }
interface DiscountRow { code: string; percent_off: number; expires_at: Date; min_subtotal_cents: number }

// Shared helper: used by placeOrder and by the quote endpoint.
async function discountFor(tx: Tx, code: string | undefined, subtotalCents: number): Promise<number> {
  if (!code) return 0;
  const [discount] = await tx.query<DiscountRow>(
    "SELECT code, percent_off, expires_at, min_subtotal_cents FROM discount_codes WHERE code = $1",
    [code],
  );
  if (!discount || discount.expires_at < new Date()) throw new BusinessRuleError("Discount code is not valid");
  if (subtotalCents < discount.min_subtotal_cents) throw new BusinessRuleError("Order is below the discount minimum");
  return Math.round((subtotalCents * discount.percent_off) / 100);
}

export async function placeOrder(db: Database, input: PlaceOrderInput): Promise<{ orderId: string; totalCents: number }> {
  if (input.lines.length === 0) throw new BusinessRuleError("An order needs at least one line");

  return db.transaction(async (tx) => {
    // 1. Load and lock the products so concurrent orders cannot oversell.
    const skus = input.lines.map((l) => l.sku);
    const products = await tx.query<ProductRow>(
      "SELECT sku, price_cents, stock FROM products WHERE sku = ANY($1) FOR UPDATE",
      [skus],
    );
    const bySku = new Map(products.map((p) => [p.sku, p]));

    // 2. Check stock and price each line.
    let subtotalCents = 0;
    for (const line of input.lines) {
      const product = bySku.get(line.sku);
      if (!product) throw new BusinessRuleError(`Unknown product ${line.sku}`);
      if (line.quantity <= 0) throw new BusinessRuleError(`Invalid quantity for ${line.sku}`);
      if (product.stock < line.quantity) throw new BusinessRuleError(`Only ${product.stock} of ${line.sku} left`);
      subtotalCents += product.price_cents * line.quantity;
    }

    // 3. Apply discount and compute the total.
    const discountCents = await discountFor(tx, input.discountCode, subtotalCents);
    const totalCents = subtotalCents - discountCents;

    // 4. Write the order, its lines, and the stock changes.
    const orderId = crypto.randomUUID();
    await tx.execute(
      "INSERT INTO orders (id, customer_id, subtotal_cents, discount_cents, total_cents, status) VALUES ($1, $2, $3, $4, $5, 'placed')",
      [orderId, input.customerId, subtotalCents, discountCents, totalCents],
    );
    for (const line of input.lines) {
      const product = bySku.get(line.sku)!;
      await tx.execute(
        "INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
        [orderId, line.sku, line.quantity, product.price_cents],
      );
      await tx.execute("UPDATE products SET stock = stock - $1 WHERE sku = $2", [line.quantity, line.sku]);
    }

    return { orderId, totalCents };
  });
}

export async function cancelOrder(db: Database, orderId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [order] = await tx.query<{ status: string }>("SELECT status FROM orders WHERE id = $1 FOR UPDATE", [orderId]);
    if (!order) throw new BusinessRuleError("Order not found");
    if (order.status !== "placed") throw new BusinessRuleError(`Cannot cancel an order that is ${order.status}`);

    const lines = await tx.query<{ sku: string; quantity: number }>(
      "SELECT sku, quantity FROM order_lines WHERE order_id = $1",
      [orderId],
    );
    for (const line of lines) {
      await tx.execute("UPDATE products SET stock = stock + $1 WHERE sku = $2", [line.quantity, line.sku]);
    }
    await tx.execute("UPDATE orders SET status = 'canceled', canceled_at = now() WHERE id = $1", [orderId]);
  });
}
```

还有调用者，一个把错误映射为状态码的轻薄 HTTP 处理器：

```typescript
declare const db: Database;

export async function handlePlaceOrder(request: Request): Promise<Response> {
  const input = (await request.json()) as PlaceOrderInput;
  try {
    const result = await placeOrder(db, input);
    return Response.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof BusinessRuleError) return Response.json({ error: error.message }, { status: 422 });
    throw error;
  }
}
```

读一遍 `placeOrder`，你就会按顺序知道下一个订单时发生的一切。`FOR UPDATE` 锁、事务以及库存更新全都是可见的。这种可见性是这个模式最主要的卖点。也要注意它会在哪里让你吃苦头：当第二种折扣（买二送一）到来时，`discountFor` 会长出一个分支，而当报价端点和结账在舍入上出现分歧时，你会以惨痛的方式发现同一条规则被复制进了两个脚本。

## 何时使用

- 业务规则很简单：校验、查找、算术以及少数几个条件分支。
- 每一项操作大多是独立的，它们之间几乎没有共享的行为。
- 你在构建一个小型应用程序、一个内部工具、一个原型或一个批处理作业，在那里交付速度比长期的灵活性更重要。
- 团队对 SQL 和过程式代码得心应手，而一个对象关系映射层带来的摩擦会多于价值。
- 对性能敏感的操作需要精确控制所运行的 SQL。
- 你在向一个系统增加少数几项操作，而这个系统的数据大多住在报表或集成数据表中，本身几乎没有行为。

## 何时不使用

- 领域中有许多相互作用的规则（定价层级、资格认定、状态转换、策略），而好几项操作都必须一致地应用它们。一个[领域模型](../领域模型/)能好得多地应对这种增长。
- 你注意到同样的条件逻辑出现在许多脚本中。这就是[重复代码](../重复代码/)坏味道，它在提示某种行为想要在一个对象上安家。
- 脚本在成长为带有嵌套分支的、上百行的过程：这是在架构尺度上的[过长函数](../过长函数/)坏味道。
- 你的平台提供了围绕记录集的强大工具（例如 .NET 的 `DataSet`），而你想要依靠它；[表模块](../表模块/)更适合那种环境。
- 你已经在使用一个丰富的领域模型，却忍不住想增加“仅仅一个”绕过它的脚本。这会把规则拆分到两个地方。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 非常容易阅读：一项操作，一个过程，从上到下 | 共享的规则往往会在各个脚本中重复 |
| 事务边界是显式的、显而易见的 | 随着规则的增多和相互作用，扩展性很差 |
| 可以使用普通的 SQL 和最少的基础设施 | 除了辅助函数之外，几乎没有复用 |
| 编写很快，新开发者上手也很快 | 随着时间的推移，往往会变成冗长的、充满分支的过程 |
| 精确地控制查询和性能 | 很难在没有数据库的情况下测试规则，因为逻辑和数据访问交织在一起 |
| 以后很容易逐个脚本地重构为一个领域模型 | 业务概念在代码中永远没有一个统一的归宿 |

核心矛盾在于眼前的简单与长期的增长之间。事务脚本是起步成本最低的模式，也是延展成本最高的模式。Fowler 自己的建议是，只有当逻辑复杂到一定程度时，一个领域模型的代价才值得付出，而这个交叉点很难事先看清。当规则确实很简单时，从脚本开始，留意重复和条件逻辑的蔓延，并在某一个概念带着同样的规则一再出现在好几个脚本中时，朝着[领域模型](../领域模型/)的方向重构。

## 实现要点

- **把事务保留在脚本内部。** 脚本应当开启并提交它自己的事务，或者从一个这样做的[服务层](../服务层/)那里接收一个事务。避免使用会开启它们自己事务的辅助函数。
- **提取规则，而不是步骤。** 当重复出现时，把共享的规则提取到一个接收数据并返回一个决定的纯函数中。纯函数很容易在没有数据库的情况下进行单元测试。
- **有意识地加锁。** 诸如库存检查之类的先读后写的脚本，需要一个行锁（`SELECT ... FOR UPDATE`）或一次乐观的版本检查；关于后者，参见[乐观离线锁](../乐观离线锁/)。
- **当 SQL 变得嘈杂时把它分离出来。** 一个[表数据入口](../表数据入口/)让 SQL 字符串远离脚本，同时让脚本保持过程式。
- **在脚本层面进行测试。** 针对一个真实的、用完即弃的数据库（例如在一个容器中）调用 `placeOrder` 的集成测试，能为这个模式提供最好的信心。
- **警惕贫血陷阱。** 如果你构建了只有 getter 和 setter 的实体类，却把所有的逻辑都保留在脚本中，那么你得到的就是带有额外仪式的事务脚本。当它被误当作一个领域模型时，这就是[贫血领域模型](../贫血领域模型/)反模式。

## 已知应用

- 用 PHP、Perl CGI 或 Active Server Pages 编写的经典服务器端网页应用程序，在那里每一个页面都用内联的 SQL 处理一个请求。
- 许多企业数据库中的[存储过程](https://en.wikipedia.org/wiki/Stored_procedure)就是恰好运行在数据库引擎内部的事务脚本。
- 无服务器函数和小型 HTTP 处理器常常默认遵循这个模式：一个函数，一项操作，一个事务。
- Fowler 的 PoEAA 使用一个收入确认的例子，把事务脚本与领域模型和表模块并排展示。

## 相关模式

- [领域模型](../领域模型/)：面向对象的替代方案，更适合复杂的逻辑，搭建起来更昂贵。
- [表模块](../表模块/)：折中的方案，每张表一个类，对记录集进行操作。
- [服务层](../服务层/)：常常实现为一组事务脚本，或者实现为一个协调一个领域模型的轻薄层。
- [表数据入口](../表数据入口/)：一个天然的数据访问伙伴，让 SQL 远离脚本。
- [行数据入口](../行数据入口/)：另一种数据访问风格，每一行返回一个对象。
- [命令模式](../命令模式/)：每个脚本一个类，把每一项操作都变成一个命令对象。
- [贫血领域模型](../贫血领域模型/)：当事务脚本位于只有数据的实体类之上、却自称是一个领域模型时，你所得到的东西。
- [工作单元](../工作单元/)：在这里通常是不必要的，因为每一个脚本都直接写入它的变更。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，第 9 章，“Domain Logic Patterns”。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Transaction Script”，PoEAA 目录。<https://martinfowler.com/eaaCatalog/transactionScript.html>
- Martin Fowler，“AnemicDomainModel”，martinfowler.com，2003 年。<https://martinfowler.com/bliki/AnemicDomainModel.html>
- Dino Esposito 和 Andrea Saltarello，*Microsoft .NET: Architecting Applications for the Enterprise*，第 2 版，Microsoft Press，2014 年。在 .NET 环境中比较了事务脚本、表模块和领域模型。
- Microsoft，“Design a DDD-oriented microservice”，.NET Microservices: Architecture for Containerized .NET Applications。讨论了何时更简单的、数据驱动的方法比领域模型更可取。<https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/ddd-oriented-microservice>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。反方观点：何时以及为何要超越过程式逻辑。<https://www.domainlanguage.com/ddd/>
- Wikipedia，“Stored procedure”。<https://en.wikipedia.org/wiki/Stored_procedure>
