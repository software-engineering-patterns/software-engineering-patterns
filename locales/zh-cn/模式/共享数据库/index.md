---
title: 共享数据库
slug: 共享数据库
category: enterprise-integration
kind: pattern
summary: 通过让应用程序读写同一个数据库来集成它们，使每一个应用程序看到的都是同一份一致的数据。
aliases:
  - 集成数据库
  - Integration Database
tags:
  - integration-styles
  - databases
  - eip
  - microservices
related:
  - 每服务一个数据库
  - 文件传输
  - 远程过程调用
  - 消息传递
  - 事务发件箱
  - 规范数据模型
  - 共享内核
  - 事件携带状态转移
---
# 共享数据库

## 概要

共享数据库通过让应用程序指向同一个数据库来集成它们。没有任何东西需要同步，因为只有一份副本：当订单应用程序写入一个数据行时，仓库应用程序在下一毫秒就可以读到它，并且两者可以在一个事务中修改相关的数据。代价是[数据库模式](https://en.wikipedia.org/wiki/Database_schema)变成了一个每个应用程序都依赖的公共接口，这让它难以修改，也难以确定归属。

## 别名

集成数据库，这是 Martin Fowler 用来指称一个被设计为服务于好几个应用程序的数据库的名称，与之相对的是只服务于一个应用程序的应用数据库。

## 意图

通过把数据只存储一次，存放在一个地方，置于一套事务保证之下，让好几个应用程序可以即时地、一致地访问同一份数据。

## 问题

一家中等规模的零售商运营着三个应用程序：一个订单系统、一个仓库系统和一个计费系统。它们由不同的团队编写，但都位于同一台关系数据库服务器上。订单系统在接受一个订单之前需要知道库存水平。仓库系统需要看到新的订单以便拣货。计费系统需要看到已发货的订单以便开具发票。

团队尝试过每晚导出文件，结果客户订购了几个小时前就已售罄的商品。他们考虑过在系统之间构建 API，但那意味着三个新的服务、网络故障处理，以及一种在一次调用中途失败时保持库存和订单一致的方法。与此同时，数据就摆在那里，在同一台服务器的数据表中。

于是订单系统直接读取 `stock_levels`，并在插入订单的同一个事务中递减它。没有任何订单能在库存并不存在的情况下被接受，因为数据库的 [ACID](https://en.wikipedia.org/wiki/ACID) 保证让这两次写入成为一体。有一段时间，这非常美妙。

然后仓库团队为了支持“网上下单、门店取货”，把 `stock_levels.on_hand` 拆分成了 `on_hand` 和 `reserved`。仓库团队中没有人知道订单系统正在写入那个列，于是订单系统开始超卖。计费团队增加了一个索引，导致仓库的夜间盘点把这张数据表锁定了二十分钟。现在每一次模式变化都需要与三个团队开一次会，而没有人能确定是哪个应用程序在 `orders` 中写入了那个错误的数据行。

## 背景与制约因素

- **一致性是有价值的。** 绝不能相互矛盾的数据（库存与订单、余额与付款），在一个事务内部保护起来，远比跨越网络保护要容易得多。
- **新鲜度是免费的。** 一张共享的数据表没有同步延迟，没有陈旧的副本，也没有对账作业。
- **模式变成了一个 API。** 任何应用程序读取的每一个列，都是一份没有人写下来、也没有人能为其标注版本的契约的一部分。
- **归属变得模糊。** 当好几个应用程序写入同一张数据表时，没有任何一个团队拥有它的不变量，而业务规则最终会在每一个应用程序中被重复（或者相互矛盾）。
- **运行时的耦合。** 应用程序在一台服务器上争夺锁、连接和 I/O。一个团队的重型查询就是所有人的停机事故。
- **部署上的耦合。** 一次模式迁移必须与每一个应用程序的当前版本和下一个版本兼容，所以发布需要协调。
- **不同的需求，一个模型。** 每一个应用程序都想要它自己形状的数据；一个单一的模式是一种它们谁都不会选择的折中。

## 解决方案

把好几个应用程序所需要的数据存储在一个数据库中，使用一个模式，并让每一个应用程序用普通的查询和事务直接访问它。数据库的事务管理器成为了集成机制：它把相互冲突的写入串行化，强制执行约束，并让每一项已提交的修改同时对每一个应用程序可见。

如果使用得草率，这是一个[耦合](https://en.wikipedia.org/wiki/Coupling_(computer_programming))陷阱。如果有意识地使用，它在配合几项纪律时效果最好，这些纪律把共享的模式变成某种更接近于一个经过设计的接口的东西：

- **有归属的数据表。** 每一张数据表都有一个写入它的所属应用程序。其他应用程序只读取，或者通过所有者提供的一个例程来写入。
- **集成模式。** 其他应用程序不直接查询有归属的数据表。它们使用一个单独的模式中的[数据库视图](https://en.wikipedia.org/wiki/Database_view)和存储例程，所属团队把它们当作一份已发布的、带版本的契约来对待。
- **约束放在数据库中。** 每一个应用程序都必须遵守的不变量（非负的库存、有效的状态转换、外键）作为数据库约束存在，而不是放在一个第四个应用程序可能会跳过的应用代码中。

参与者有：

- **共享数据库**：一个持有集成数据的逻辑数据库。
- **所属应用程序**：负责一张数据表的内容和不变量的应用程序。
- **客户端应用程序**：读取数据，或者通过所有者的契约修改数据的应用程序。
- **契约对象**：定义了每一个客户端可以看到什么、可以做什么的视图、函数和权限。

## 结构

```mermaid
flowchart LR
    subgraph DB[Shared database]
        S[(sales schema)]
        I[(inventory schema)]
        API[integration schema: views and functions]
    end
    O[Order application] -- owns --> S
    W[Warehouse application] -- owns --> I
    O -- reserve_stock() --> API
    W -- orders_to_pick view --> API
    B[Billing application] -- shipped_orders view --> API
    API --> S
    API --> I
```

每一个应用程序只写入它自己的模式。跨应用程序的访问经过集成模式，而所属团队把它作为一份契约来维护：只要视图和函数保持它们已发布的形状，他们就可以自由地重命名内部的列。所有这些仍然运行在一个数据库中，所以一个单一的事务仍然可以同时涵盖一次订单插入和一次库存预留。

## 示例

仓库团队拥有 `inventory` 模式。它没有让订单系统直接更新 `inventory.stock_levels`，而是在 `integration` 模式中发布了一个函数，并授予订单系统调用它的权限，除此之外别无其他。

```sql
-- Owned by the warehouse team. Internal columns may change; this contract may not.
CREATE FUNCTION integration.reserve_stock(p_sku text, p_quantity int)
RETURNS boolean LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE inventory.stock_levels
     SET reserved = reserved + p_quantity
   WHERE sku = p_sku AND on_hand - reserved >= p_quantity
  RETURNING true;
$$;

-- Owned by the sales team, read by the warehouse.
CREATE VIEW integration.orders_to_pick AS
  SELECT o.id AS order_id, l.sku, l.quantity, o.placed_at
    FROM sales.orders o JOIN sales.order_lines l ON l.order_id = o.id
   WHERE o.status = 'placed';

GRANT EXECUTE ON FUNCTION integration.reserve_stock(text, int) TO order_app;
GRANT SELECT ON integration.orders_to_pick TO warehouse_app;
```

订单应用程序在一个事务中下单并预留库存。如果有任何一个明细行无法被预留，整个订单都会回滚，并且不会占用任何库存。

```typescript
import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.ORDERS_DATABASE_URL, max: 10 });

export interface NewOrder {
  customerId: string;
  lines: { sku: string; quantity: number }[];
}

export class OutOfStockError extends Error {
  constructor(public readonly sku: string) {
    super(`insufficient stock for ${sku}`);
    this.name = "OutOfStockError";
  }
}

export async function placeOrder(order: NewOrder): Promise<string> {
  // Reserve in a stable order so two concurrent orders cannot deadlock on the same SKUs.
  const lines = [...order.lines].sort((a, b) => a.sku.localeCompare(b.sku));
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    for (const line of lines) {
      const result = await client.query<{ reserved: boolean | null }>(
        "SELECT integration.reserve_stock($1, $2) AS reserved",
        [line.sku, line.quantity],
      );
      if (result.rows[0]?.reserved !== true) throw new OutOfStockError(line.sku);
    }

    const inserted = await client.query<{ id: string }>(
      "INSERT INTO sales.orders (customer_id, status, placed_at) VALUES ($1, 'placed', now()) RETURNING id",
      [order.customerId],
    );
    const orderId = inserted.rows[0]?.id;
    if (!orderId) throw new Error("order insert returned no id");

    for (const line of lines) {
      await client.query(
        "INSERT INTO sales.order_lines (order_id, sku, quantity) VALUES ($1, $2, $3)",
        [orderId, line.sku, line.quantity],
      );
    }

    await client.query("COMMIT");
    return orderId;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
```

仓库应用程序通过视图读取它的工作队列，从不直接接触 `sales.orders`：

```typescript
interface PickTask {
  order_id: string;
  sku: string;
  quantity: number;
  placed_at: Date;
}

export async function nextPickTasks(warehousePool: pg.Pool, limit = 100): Promise<PickTask[]> {
  const { rows } = await warehousePool.query<PickTask>(
    "SELECT order_id, sku, quantity, placed_at FROM integration.orders_to_pick ORDER BY placed_at LIMIT $1",
    [limit],
  );
  return rows;
}

try {
  const orderId = await placeOrder({ customerId: "c-1042", lines: [{ sku: "KETTLE-1", quantity: 2 }] });
  console.info(`order ${orderId} placed`);
} catch (error) {
  if (error instanceof OutOfStockError) console.warn(`rejected: ${error.sku} is out of stock`);
  else throw error;
}
```

这个模式的价值在 `placeOrder` 中清晰可见：一个订单及其库存预留要么一起提交，要么都不提交，没有补偿逻辑，没有重试，也没有它们相互矛盾的时间窗口。纪律则在 SQL 中清晰可见：现在仓库团队可以拆分、重命名 `stock_levels` 或为其重建索引，而不会破坏订单系统，只要 `reserve_stock` 保持它的签名和含义。

## 何时使用

- 少数几个由同一个组织、最好是同样那几个团队拥有的应用程序，需要对同一份数据进行强一致的访问。
- 跨应用程序的不变量比独立的可部署性更重要：库存与订单、分类账与付款、座位库存与预订。
- 你在集成那些已经共享一个数据库、并且无法被修改的套装应用程序或遗留应用程序。
- 诸如报表工具之类的只读消费者需要当前的运营数据，并且可以使用专门的视图或一个只读副本。
- 你正在拆分一个单体应用的半途中，需要一座临时的桥梁，同时归属权一个服务接一个服务地迁移。

## 何时不使用

- 团队需要独立地部署和演进他们的应用程序。使用[每服务一个数据库](../每服务一个数据库/)，并通过 API 或[消息传递](../消息传递/)进行集成。
- 这些应用程序属于不同的组织或信任边界。共享一个数据库授予的访问权限远远超过任何接口应当授予的。
- 一个应用程序的工作负载会让其他应用程序陷入饥饿（在一个运营数据库上进行的重型分析）。改为向一个单独的存储提供数据。
- 这些应用程序对同一个概念有着确实不同的模型，而强行给它们套上一个模式会产生一个最小公分母式的设计。
- 规模要求不同的数据位于不同的技术之上或者不同的地域之中。
- 没有人能为每一张共享的数据表说出一个所有者。没有归属，这个模式就会退化为数据库规模的[共享可变状态](../共享可变状态/)问题。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 数据只有一份副本；没有同步延迟 | 模式变成了一个隐藏的、没有版本的 API |
| 在本来会是彼此独立的系统之间实现 ACID 事务 | 模式的变化需要在每一个客户端之间进行协调 |
| 熟悉的技术；不需要新的中间件 | 应用程序会争夺锁、连接和 I/O |
| 数据库约束为每一个应用程序强制执行共享的不变量 | 业务逻辑往往会在每一个应用程序中被重复 |
| 易于跨领域进行临时查询和报表 | 很难分辨是哪个应用程序写入了什么，以及为什么 |
| 对于少数几个位于同一处的应用程序来说构建很快 | 一个单点故障和一个单一的扩展上限 |

核心矛盾在于一致性与自主性之间。一个共享数据库免费地给了你所能获得的最强的一致性，同时夺走了每个团队修改自己的数据的自由。Fowler 对集成数据库和应用数据库的区分抓住了这一点：前者为达成一致而优化，后者为变化而优化。大多数从一个共享数据库起步的组织，最终都会转向通过消息集成的、每个应用程序一个的数据库，接受[最终一致性](https://en.wikipedia.org/wiki/Eventual_consistency)，以换回独立的发布。上面的那些纪律（有归属的数据表、一个集成模式、放在数据库中的约束）减缓了这种衰败，并让最终的拆分变得更廉价。

## 实现要点

- **写下归属。** 维护一份数据表到所有者的映射，并用数据库角色来强制执行它：每一个应用程序都用它自己的凭据进行连接，并且只拥有它所需要的授权。
- **使用先扩展后收缩的迁移。** 先增加新的列或视图，迁移每一个客户端，然后再移除旧的。永远不要就地重命名。
- **留意事务的范围。** 跨应用程序的事务是这个模式的超能力，也是它最大的争用风险。让它们保持短小，并以一致的顺序获取数据行，以避免死锁。
- **偏爱视图和例程，而不是原始的数据表。** 它们让所有者可以在一个稳定的形状之后重构内部，并且它们在数据库本身中记录了契约。
- **把报表负载分离出去。** 让重型的读者指向一个只读副本，或者一个由[变更数据捕获](https://en.wikipedia.org/wiki/Change_data_capture)提供数据的数据仓库。
- **规划退出路线。** 如果服务最终将要拆分，就把变化作为事件发布出去（例如借助一个[事务发件箱](../事务发件箱/)），使消费者可以在共享的数据表消失之前开始构建它们自己的副本。
- **避免把触发器当作集成的胶水。** 一个团队为了通知另一个团队而添加的[数据库触发器](https://en.wikipedia.org/wiki/Database_trigger)，会把行为隐藏在一个没有人会预料到的共享资源之中。

## 已知应用

- 企业资源计划套件，其中财务、采购、库存和销售模块在一个共享的数据库上运作，使一次收货可以同时更新库存和应付账款。
- 许多组织早期的微服务迁移，在过渡期间新的服务继续读取单体应用的数据库；Sam Newman 的 *Monolith to Microservices* 把它作为一个带有明确告诫的模式进行了讨论。
- 直接查询运营数据库的商业智能和报表工具，常常是通过报表视图进行的。

## 相关模式

- [每服务一个数据库](../每服务一个数据库/)：相反的选择，每一个服务私有地拥有它的数据；Chris Richardson 对两者都进行了编目。
- [文件传输](../文件传输/)：通过导出的副本进行集成，用新鲜度换取解耦。
- [远程过程调用](../远程过程调用/)：把数据隐藏在一个所有者的 API 之后，而不是暴露数据表。
- [消息传递](../消息传递/)：异步地传播变化，使每一个应用程序可以保留它自己的存储。
- [事务发件箱](../事务发件箱/)：从一个数据库可靠地发布变化，这是摆脱共享数据表的常见一步。
- [事件携带状态转移](../事件携带状态转移/)：让消费者保留本地副本，而不是读取所有者的数据表。
- [规范数据模型](../规范数据模型/)：消息世界中与一个共享模式相当的东西，有着相似的好处和治理成本。
- [共享内核](../共享内核/)：在团队之间有意地共享一个模型的一小部分的领域驱动设计模式。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Shared Database”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/SharedDataBaseIntegration.html>
- Chris Richardson，“Pattern: Shared database”，microservices.io。<https://microservices.io/patterns/data/shared-database.html>
- Chris Richardson，“Pattern: Database per service”，microservices.io。<https://microservices.io/patterns/data/database-per-service.html>
- Martin Fowler，“IntegrationDatabase”，martinfowler.com。<https://martinfowler.com/bliki/IntegrationDatabase.html>
- Martin Fowler，“ApplicationDatabase”，martinfowler.com。<https://martinfowler.com/bliki/ApplicationDatabase.html>
- Sam Newman，*Monolith to Microservices*，O'Reilly，2019 年。<https://samnewman.io/books/monolith-to-microservices/>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。<https://dataintensive.net/>
- PostgreSQL 文档，“CREATE VIEW”。<https://www.postgresql.org/docs/current/sql-createview.html>
