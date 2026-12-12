---
title: 粗粒度锁
slug: 粗粒度锁
category: enterprise-application
kind: pattern
summary: 用一把锁锁定一整组相关的对象，使修改该组中的任何成员都意味着获取或检查这一把锁。
aliases:
  - 聚合锁
  - 根锁
  - 共享版本
  - Aggregate Lock
  - Root Lock
  - Shared Version
tags:
  - concurrency
  - transactions
  - persistence
  - locking
  - domain-driven-design
related:
  - 乐观离线锁
  - 悲观离线锁
  - 隐式锁
  - 聚合
  - 工作单元
  - 依赖映射
  - 标识映射
---
# 粗粒度锁

## 概要

粗粒度锁把一簇一起变化的对象当作一个可加锁的单元来对待。这一组对象不是在每一行上都有一个版本或一把锁，而是共享一个单一的版本（用于乐观锁），或者在它的根上共享一把锁（用于悲观锁）。修改这一组中的任何部分，无论是订单头还是它的五十个明细行之一，都要经过这一把锁，这让加锁变得更简单、更廉价，并且对于跨越这一组的不变量来说是正确的。

## 别名

聚合锁、根锁、共享版本（乐观形式）、共享锁（悲观形式）。数据库引擎以[多粒度锁定](https://en.wikipedia.org/wiki/Multiple_granularity_locking)的名义应用了一个相关的思想。

## 意图

把一组相关的对象作为一个单一的单元来加锁，使一个业务事务为整组获取或检查一把锁，而不是每个对象一把，并使并发控制与业务不变量的边界相吻合。

## 问题

一个 B2B 订货系统把一份采购订单存储为一个 `orders` 数据行，带有许多 `order_lines` 以及一个 `shipping_addresses` 数据行。业务规则是，一份订单的总额不得超过客户为这份订单获批的信用额度。正如[乐观离线锁](../乐观离线锁/)所建议的，每一个数据行都有它自己的版本列。

客户公司的两位采购员编辑同一份草稿订单。Lin 提高了第 3 行的数量。Sam 增加了新的第 12 行。每一项修改，对照它加载时订单的总额进行检查，都在信用额度之内。每一项修改触及的是不同的数据行，所以两项版本检查都成功了。合在一起，它们把订单推过了额度，而没有任何东西捕获到这一点。

还有一些较小的问题。为了用悲观锁加载订单进行编辑，你需要在订单头、地址和每一个明细行上都加一把锁，这是许多锁记录，并且如果两个会话以不同的顺序锁定它们，还会有死锁的风险。使用乐观锁时，你必须记得检查你所读取的每一个明细行的版本，即使是你没有修改的那些，否则你会得到不一致的读取。而当一个新的明细行被插入时，根本就没有已存在的数据行可以加锁。

这里真正的一致性单元是订单，而不是数据行。加锁方式应当体现这一点。

## 背景与制约因素

- **不变量跨越多个对象。** 诸如“总额在信用额度之内”之类的规则同时依赖于好几个数据行。
- **对象是一起被编辑的。** 用户加载、修改并保存的是一整份订单，而不是单个明细行。
- **许多细粒度的锁代价高昂。** 每一把锁都是一个数据行、一次检查，以及一次遗忘的机会。
- **加锁顺序会导致死锁。** 一个接一个地锁定许多条目，会招致会话之间的交叉。
- **插入没有东西可以加锁。** 一个新的子数据行没有可以检查的版本。
- **更粗的锁会降低并发性。** 锁定一整组会阻塞那些触及不相关成员的编辑，或者使它们失败。

## 解决方案

选择一组应当被一起加锁的对象，并给这一组一个单一的控制点。PoEAA 描述了两种机制。

**共享版本（乐观）。** 组中的每一个对象都引用同一个版本值，通常是组的根上的版本列。对任何成员的任何修改，包括插入或删除一个子对象，都会递增根的版本，同时检查它仍然等于所读到的版本。如果两个会话修改了不同的明细行，两者都会尝试递增同一个版本，而第二个会失败。组内不一致的读取也消失了，因为读取这一组就意味着读取它唯一的那个版本。

**共享锁（悲观）。** 这一组有一把锁，通常在它的根对象上。一个想要编辑任何成员的会话会把这个成员解析到它的根，并锁定根。Fowler 称之为根锁，并指出它要求能从任何成员导航到根，而如果子对象持有一个指向它们的根的引用或外键，这是很廉价的。

组的自然选择是领域驱动设计中的一个[聚合](../聚合/)：一个带有根实体、一致性边界，以及外部只能引用根这条规则的对象簇。Eric Evans 关于不变量在一个聚合之内被强制执行、以及每一个事务只修改一个聚合的指导，与粗粒度锁恰好吻合。

参与者：

- **组（聚合）**：作为一个整体被加锁的对象集合。
- **根**：拥有共享版本或锁的那个成员。
- **成员**：在被修改之前解析到根的子对象。
- **锁或版本存储**：根的版本列，或者以根 ID 为键的离线锁表。
- **映射器或仓储**：每当任何成员被写入时，递增或检查根的版本。

## 结构

```mermaid
classDiagram
    class PurchaseOrder {
        +id
        +version
        +customerId
        +creditLimitCents
        +lines
        +addLine()
        +changeQuantity()
        +totalCents()
    }
    class OrderLine {
        +id
        +orderId
        +sku
        +quantity
        +unitPriceCents
    }
    class ShippingAddress {
        +orderId
        +street
        +city
    }
    class PurchaseOrderRepository {
        +load(orderId)
        +save(order)
    }
    PurchaseOrder "1" *-- "many" OrderLine
    PurchaseOrder "1" *-- "1" ShippingAddress
    PurchaseOrderRepository ..> PurchaseOrder : checks and bumps root version
```

`PurchaseOrder` 是根，并拥有唯一的版本。`OrderLine` 和 `ShippingAddress` 没有它们自己的版本。仓储在一个事务中保存整个组，从对根进行一次带版本检查的更新开始，所以对订单任何部分的任何并发修改都会使保存失败。

## 示例

一个以共享版本保存的订单聚合。仓储首先提升根的版本，这也会在事务的剩余部分对根加上一把数据库行锁，然后写入明细行。

```typescript
// purchase-order.ts
export interface OrderLine {
  id: string;
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

export class CreditLimitExceeded extends Error {}

export class PurchaseOrder {
  private constructor(
    readonly id: string,
    readonly version: number,
    readonly creditLimitCents: number,
    private lines: OrderLine[],
  ) {}

  static rehydrate(id: string, version: number, creditLimitCents: number, lines: OrderLine[]): PurchaseOrder {
    return new PurchaseOrder(id, version, creditLimitCents, lines.map((l) => ({ ...l })));
  }

  get orderLines(): readonly OrderLine[] {
    return this.lines;
  }

  totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  addLine(line: OrderLine): void {
    this.lines = [...this.lines, line];
    this.assertWithinCredit();
  }

  changeQuantity(lineId: string, quantity: number): void {
    if (quantity <= 0) throw new Error("quantity must be positive");
    this.lines = this.lines.map((l) => (l.id === lineId ? { ...l, quantity } : l));
    this.assertWithinCredit();
  }

  removeLine(lineId: string): void {
    this.lines = this.lines.filter((l) => l.id !== lineId);
  }

  private assertWithinCredit(): void {
    if (this.totalCents() > this.creditLimitCents) {
      throw new CreditLimitExceeded(`order ${this.id} would exceed its credit limit`);
    }
  }
}
```

```typescript
// purchase-order-repository.ts
import { PurchaseOrder, OrderLine } from "./purchase-order.js";

export interface Tx {
  query<R = unknown>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}
export interface Db extends Tx {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

export class ConcurrencyConflict extends Error {}

export class PurchaseOrderRepository {
  constructor(private readonly db: Db) {}

  async load(orderId: string): Promise<PurchaseOrder> {
    const head = await this.db.query<{ version: number; creditLimitCents: number }>(
      `SELECT version, credit_limit_cents AS "creditLimitCents" FROM orders WHERE id = $1`,
      [orderId],
    );
    if (!head.rows[0]) throw new Error(`order ${orderId} not found`);
    const lines = await this.db.query<OrderLine>(
      `SELECT id, sku, quantity, unit_price_cents AS "unitPriceCents"
         FROM order_lines WHERE order_id = $1 ORDER BY id`,
      [orderId],
    );
    return PurchaseOrder.rehydrate(orderId, head.rows[0].version, head.rows[0].creditLimitCents, lines.rows);
  }

  /** Saves the whole aggregate. One version guards the header and every line. */
  async save(order: PurchaseOrder): Promise<number> {
    return this.db.transaction(async (tx) => {
      // 1. Check and bump the shared version. This also row-locks the root until commit.
      const bumped = await tx.query<{ version: number }>(
        "UPDATE orders SET version = version + 1, updated_at = now() WHERE id = $1 AND version = $2 RETURNING version",
        [order.id, order.version],
      );
      if (bumped.rowCount !== 1) {
        throw new ConcurrencyConflict(`order ${order.id} changed since version ${order.version}`);
      }

      // 2. Members have no versions of their own: replace the line set wholesale.
      const ids = order.orderLines.map((l) => l.id);
      await tx.query("DELETE FROM order_lines WHERE order_id = $1 AND NOT (id = ANY($2::text[]))", [order.id, ids]);
      for (const l of order.orderLines) {
        await tx.query(
          `INSERT INTO order_lines (id, order_id, sku, quantity, unit_price_cents)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (id) DO UPDATE SET quantity = EXCLUDED.quantity, unit_price_cents = EXCLUDED.unit_price_cents`,
          [l.id, order.id, l.sku, l.quantity, l.unitPriceCents],
        );
      }
      return bumped.rows[0]!.version;
    });
  }
}
```

在问题一节中的场景里的用法：

```typescript
// two buyers editing draft order PO-1001 (credit limit $10,000, current total $9,200)
import { ConcurrencyConflict, Db, PurchaseOrderRepository } from "./purchase-order-repository.js";

declare const db: Db; // your connection pool wrapper
const repo = new PurchaseOrderRepository(db);

const linsCopy = await repo.load("PO-1001"); // version 14
const samsCopy = await repo.load("PO-1001"); // version 14

linsCopy.changeQuantity("line-3", 12); // +$500, total $9,700: fine on its own
samsCopy.addLine({ id: "line-12", sku: "TONER-XL", quantity: 1, unitPriceCents: 60_000 }); // +$600, total $9,800

await repo.save(linsCopy); // version 14 -> 15
try {
  await repo.save(samsCopy); // expects 14, finds 15
} catch (err) {
  if (!(err instanceof ConcurrencyConflict)) throw err;
  const fresh = await repo.load("PO-1001"); // total $9,700
  // Reapplying Sam's line now throws CreditLimitExceeded, which is the correct outcome.
}
```

如果使用按行的版本，两次保存都会成功，而订单会停在 10,300 美元。使用一个共享版本，第二次保存会失败，而不变量会对照真实的当前状态被重新检查。

对于悲观形式，把任何成员解析到它的根，并通过你的[悲观离线锁](../悲观离线锁/)管理器锁定根：

```typescript
import type { Tx } from "./purchase-order-repository.js";

async function lockOrderForLine(db: Tx, locks: { acquire(type: string, id: string, owner: string, name: string): Promise<void> }, lineId: string, user: { sessionId: string; name: string }) {
  const { rows } = await db.query<{ orderId: string }>(`SELECT order_id AS "orderId" FROM order_lines WHERE id = $1`, [lineId]);
  if (!rows[0]) throw new Error(`line ${lineId} not found`);
  await locks.acquire("order", rows[0].orderId, user.sessionId, user.name); // one lock covers the whole order
  return rows[0].orderId;
}
```

## 何时使用

- 对象构成一个被一起加载、编辑和保存的簇，例如一份订单及其明细行，或者一份保单及其保障项目。
- 业务不变量跨越簇中的好几个对象，并且必须对照一个一致的状态来检查。
- 否则你每个业务事务都会需要许多细粒度的锁，以及随之而来的代价和死锁风险。
- 子对象被频繁地创建和删除，所以在行级别上没有任何稳定的东西可以加锁。
- 你的领域模型已经定义了带有清晰的根的[聚合](../聚合/)。

## 何时不使用

- 组中的成员通常由不同的人独立地编辑，并且这些编辑之间并不相互影响。一把粗粒度的锁会把无害的并行工作变成冲突。
- 组非常大或者是开放式的（一位客户及其有史以来的所有订单）。这把锁会成为一个把不相关的工作串行化的热点。
- 没有一个清晰的根，或者对象属于好几个组。强行指定一个唯一的所有者会扭曲模型。
- 每一个对象都是一条完全独立的记录，没有共享的不变量。普通的按行[乐观离线锁](../乐观离线锁/)更简单。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每个业务事务一把锁或一个版本，而不是许多。 | 更少的并发性：组内不相关的编辑现在会发生冲突。 |
| 跨越整组的不变量受到了保护。 | 对一个成员的每一次写入都必须触及根，增加了一次写入。 |
| 组内没有因加锁顺序导致的死锁。 | 成员需要一种廉价的方式来找到它们的根。 |
| 子对象的插入和删除都被覆盖了。 | 选择组的边界是一项很容易出错的设计决策。 |
| 与 DDD 的聚合边界相吻合。 | 一个大的组会成为一个争用热点。 |

核心矛盾在于粒度。细粒度的锁提供最大的并发性，却会漏掉那些只在跨对象时才显现的冲突；粗粒度的锁能捕获这些冲突，却会把并不需要串行化的工作串行化。正确的粒度就是业务规则的一致性边界。如果一个不变量跨越了边界，这个组就太小了；如果用户不断地在不相关的成员上发生冲突，它就太大了。聚合设计和锁设计是同一个决定。

## 实现要点

- **在每一次成员修改时提升根的版本。** 最常见的缺陷是一条直接更新一个明细行而不触及根的版本的代码路径。让所有的写入都经过聚合的仓储，或者在一个[隐式锁](../隐式锁/)中强制执行这一点。
- **共享版本对象。** PoEAA 对乐观形式的处理使用一个被每一个成员引用的共享版本对象，通过一个[标识映射](../标识映射/)每个会话加载一次。根数据行上的一个版本列是最简单的关系型等价物。
- **即使什么都没有改变也要检查版本？** 如果业务事务基于这一组做出了一个决定却没有写入它，无论如何都要递增根的版本（JPA 称之为强制递增），或者在提交事务中重新读取它，以检测不一致的读取。
- **让组保持小巧。** Evans 和 Vernon 都建议使用小的聚合。一个更小的组给你更细的锁，而不必放弃不变量。
- **把子对象作为从属对象来映射。** [依赖映射](../依赖映射/)适合那些在组之外没有身份的成员，并让“在保存时替换子对象”变得简单直接。
- **测试。** 编写一个测试，用同一个聚合的两个副本修改不同的成员，并断言第二次保存会失败。

## 已知应用

- 诸如 Hibernate 之类的 Jakarta Persistence（JPA）提供者提供了 `OPTIMISTIC_FORCE_INCREMENT` 锁模式，用于在只有子对象发生变化时提升根实体的版本。
- 领域驱动设计的实现通常在聚合根上放置一个单一的版本，并把子实体视为由它所覆盖，这就是这个模式的共享版本形式。
- 诸如 Azure Cosmos DB 之类的文档数据库把一个聚合存储为一份带有一个 `ETag` 的文档，这使得对它任何部分的每一次写入都是一次粗粒度的乐观检查。
- 关系数据库引擎在行锁之上的数据表和页面上使用意向锁，这是多粒度锁定的系统事务形式。

## 相关模式

- [乐观离线锁](../乐观离线锁/)：按记录的机制；粗粒度锁把它扩展为一个共享版本。
- [悲观离线锁](../悲观离线锁/)：按记录的机制；粗粒度锁把它扩展为一把根锁。
- [隐式锁](../隐式锁/)：确保每一次成员写入都经过组的锁。
- [聚合](../聚合/)：定义了自然的加锁组的领域驱动设计概念。
- [工作单元](../工作单元/)：在一个事务中提交整个组，并运行根的版本检查。
- [依赖映射](../依赖映射/)：映射那些与它们的根同生共死的子对象。
- [标识映射](../标识映射/)：确保每一个成员看到的都是同一个共享版本对象。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。第 16 章“Offline Concurrency Patterns”，David Rice 和 Matt Foemmel 在其中描述了粗粒度锁。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Coarse Grained Lock”，Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/coarseGrainedLock.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。第 6 章介绍了聚合及其一致性边界。
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年。第 10 章“Aggregates”讲述了小聚合与并发。
- Jim Gray、Raymond A. Lorie、Gianfranco R. Putzolu 和 Irving L. Traiger，“Granularity of Locks and Degrees of Consistency in a Shared Data Base”，1976 年。多粒度锁定的起源。
- Hibernate ORM 用户指南，“Locking”。<https://docs.jboss.org/hibernate/orm/6.4/userguide/html_single/Hibernate_User_Guide.html>
- Microsoft，“Handling Concurrency Conflicts”，Entity Framework Core 文档。<https://learn.microsoft.com/en-us/ef/core/saving/concurrency>
- Wikipedia，“Multiple granularity locking”。<https://en.wikipedia.org/wiki/Multiple_granularity_locking>
