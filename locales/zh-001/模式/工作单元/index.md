---
title: 工作单元
slug: 工作单元
category: enterprise-application
kind: pattern
summary: 保存一个业务事务所创建、修改和删除的对象的列表，然后一次性地把所有这些变更一起写入数据库。
aliases: []
tags:
  - persistence
  - transactions
  - object-relational-mapping
  - databases
  - orm
related:
  - 标识映射
  - 数据映射器
  - 仓储
  - 乐观离线锁
  - 事务发件箱
  - 活动记录
  - 服务层
---
# 工作单元

## 概要

工作单元追踪一项业务操作所加载、创建、修改或移除的每一个对象。代码不是在每次有东西变化时都写入数据库，而是在内存中处理对象，并在最后请工作单元进行提交。然后，工作单元开启一个[数据库事务](https://en.wikipedia.org/wiki/Database_transaction)，以一个合理的顺序发出插入、更新和删除，并提交，所以这项操作要么完整地落地，要么完全不落地。

## 意图

协调一个业务事务期间所做的所有变更的写入，使它们以原子的方式、以正确的顺序、以尽可能少的往返到达数据库，而无需每一个领域对象或服务都自己管理持久化。

## 问题

一位客户结算一个有三件商品的购物车。对于每一件商品，库存服务都必须找到最近仓库中的库存记录，预留所需数量，并创建一条与订单相关联的预留记录。结果第三件商品库存不足。

如果每一步都边做边写入数据库，那么当第三步失败时，已经有两条预留被保存了。现在你需要清理代码来撤销它们，而在写入和清理之间，另一次结账可能会看到实际上并不可用的库存。你可以从一开始就把整个方法包裹在一个数据库事务中，但那样的话，事务在代码作出决定、调用一个定价服务以及记录日志的整个过程中都保持开启，这会让锁被持有的时间远远超过必要的长度。

还有一些需要做对的簿记工作。哪些对象发生了变化？一个被加载了但从未被修改的对象不应当被写入。一个在同一次操作中被创建、然后又被移除的对象永远不应当到达数据库。子数据行必须在其父数据行之后插入、并在其之前删除，以满足[参照完整性](https://en.wikipedia.org/wiki/Referential_integrity)。把这些逻辑分散到各个服务中，意味着每一个服务都会把它弄错一点点。

## 背景与制约因素

- **业务事务比单条语句更大。** 一个用户动作常常会修改跨越好几张表的好几个对象。
- **原子性是被期望的。** 用户和其他系统都假定一个动作要么发生了，要么没有发生。
- **短的数据库事务更健康。** 在运行业务逻辑或远程调用期间持有锁，会损害吞吐量并招致死锁。
- **往返是要花时间的。** 立即写入每一次字段变化，会让网络往来成倍增加。
- **领域对象不应当管理持久化。** 尤其是在使用一个[数据映射器](../数据映射器/)时，对象并不知道如何保存自己，所以必须有别的东西记得去保存它们。
- **顺序很重要。** 外键和唯一约束要求插入、更新和删除按照特定的顺序进行。

## 解决方案

创建一个在一个业务事务（通常是一个请求或一个命令）期间存在的对象，它在三个列表中记录变更：

- **新对象**，在创建时登记，将被插入。
- **脏对象**，在修改时登记，将被更新。
- **被移除的对象**，在删除时登记，将被删除。

当业务逻辑完成时，调用者调用 `commit`。工作单元开启一个数据库事务，以一个安全的顺序请相应的映射器插入、更新或删除每一个登记过的对象，然后提交这个事务。如果任何地方失败了，它就会回滚，什么也不会被写入。如果业务逻辑在提交之前抛出了异常，那么从来就没有任何东西被写入过。

工作单元有三种了解变更的方式：

- **调用者登记**：修改一个对象的代码同时调用 `registerDirty`。明确，但容易被遗忘。
- **对象登记**：领域对象在它自己的 setter 或方法内部登记自己。可靠，但把领域与工作单元耦合在了一起。
- **快照比较**：工作单元保留每一个被加载对象的原始状态的一份副本，并在提交时进行比较。这是大多数现代对象关系映射器（ORM）的做法；它不需要任何登记调用，代价是提交时的内存和 CPU。

参与者有：

- **工作单元**：变更列表、提交逻辑以及事务边界。
- **映射器**：每个类型一个的对象，知道如何插入、更新和删除。
- **领域对象**：被修改的东西。
- **应用代码**：一个定义业务事务在哪里开始和结束的[服务层](../服务层/)或命令处理器。

工作单元常常与两个邻居相混淆。数据库事务是工作单元在提交时所使用的底层原子边界；而工作单元本身还跨越了操作在内存中的那一部分。一个[标识映射](../标识映射/)确保每一行被加载为一个对象；它回答的是“我是不是已经有这个了？”，而工作单元回答的是“我需要写入什么？”。两者通常住在同一个会话对象中，但它们解决的是不同的问题。

## 结构

```mermaid
sequenceDiagram
    participant S as Service
    participant U as UnitOfWork
    participant M as Mappers
    participant D as Database
    S->>M: find stock items
    M->>D: SELECT
    S->>S: item.reserve(qty)
    S->>U: registerDirty(item)
    S->>U: registerNew(reservation)
    S->>U: commit()
    U->>D: BEGIN
    U->>M: insert new, update dirty, delete removed
    M->>D: INSERT, UPDATE, DELETE
    U->>D: COMMIT
```

服务读取它所需要的东西，并在内存中自由地修改对象，同时告诉工作单元发生了什么。在 `commit` 之前不会发生任何写入。然后，在一个简短的数据库事务之内，工作单元把每一项变更分派给正确的映射器，并提交。如果服务在提交之前抛出了异常，工作单元就会被丢弃，而数据库对此一无所知。

## 示例

下面的工作单元使用调用者登记，把 SQL 委托给每个类型一个的映射器，并且只在提交时才开启一个数据库事务。

```typescript
export interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Database) => Promise<T>): Promise<T>;
}

export interface Entity {
  readonly id: string;
}

export interface Mapper<T extends Entity> {
  insert(entity: T, tx: Database): Promise<void>;
  update(entity: T, tx: Database): Promise<void>;
  delete(entity: T, tx: Database): Promise<void>;
}

type EntityClass<T extends Entity> = abstract new (...args: never[]) => T;

export class UnitOfWork {
  private readonly newObjects = new Set<Entity>();
  private readonly dirtyObjects = new Set<Entity>();
  private readonly removedObjects = new Set<Entity>();
  private readonly mappers = new Map<object, Mapper<Entity>>();
  // Insert parents before children; delete in reverse.
  private readonly order: object[] = [];

  constructor(private readonly db: Database) {}

  registerMapper<T extends Entity>(type: EntityClass<T>, mapper: Mapper<T>): this {
    this.mappers.set(type, mapper as Mapper<Entity>);
    this.order.push(type);
    return this;
  }

  registerNew(entity: Entity): void {
    if (this.dirtyObjects.has(entity) || this.removedObjects.has(entity)) {
      throw new Error(`Entity ${entity.id} is already tracked`);
    }
    this.newObjects.add(entity);
  }

  registerDirty(entity: Entity): void {
    if (this.removedObjects.has(entity)) throw new Error(`Entity ${entity.id} was removed`);
    if (!this.newObjects.has(entity)) this.dirtyObjects.add(entity);
  }

  registerRemoved(entity: Entity): void {
    if (this.newObjects.delete(entity)) return; // never persisted, nothing to delete
    this.dirtyObjects.delete(entity);
    this.removedObjects.add(entity);
  }

  async commit(): Promise<void> {
    await this.db.transaction(async (tx) => {
      for (const e of this.sorted(this.newObjects)) await this.mapperFor(e).insert(e, tx);
      for (const e of this.sorted(this.dirtyObjects)) await this.mapperFor(e).update(e, tx);
      for (const e of this.sorted(this.removedObjects).reverse()) await this.mapperFor(e).delete(e, tx);
    });
    this.newObjects.clear();
    this.dirtyObjects.clear();
    this.removedObjects.clear();
  }

  private sorted(entities: Set<Entity>): Entity[] {
    return [...entities].sort(
      (a, b) => this.order.indexOf(a.constructor) - this.order.indexOf(b.constructor),
    );
  }

  private mapperFor(entity: Entity): Mapper<Entity> {
    const mapper = this.mappers.get(entity.constructor);
    if (!mapper) throw new Error(`No mapper for ${entity.constructor.name}`);
    return mapper;
  }
}
```

库存领域及其映射器。库存映射器使用一个版本列，所以一次修改了同一行的并发结账会让整个提交回滚（参见[乐观离线锁](../乐观离线锁/)）。

```typescript
export class StockItem implements Entity {
  constructor(
    readonly id: string,
    readonly sku: string,
    public onHand: number,
    public reserved: number,
    public version: number,
  ) {}

  get available(): number {
    return this.onHand - this.reserved;
  }

  reserve(quantity: number): void {
    if (quantity > this.available) {
      throw new Error(`Insufficient stock for ${this.sku}: wanted ${quantity}, have ${this.available}`);
    }
    this.reserved += quantity;
  }
}

export class Reservation implements Entity {
  readonly id = crypto.randomUUID();
  constructor(readonly orderId: string, readonly stockItemId: string, readonly quantity: number) {}
}

export class StockItemMapper implements Mapper<StockItem> {
  constructor(private readonly db: Database) {}

  async findBySku(sku: string): Promise<StockItem> {
    const [row] = await this.db.query<{ id: string; on_hand: number; reserved: number; version: number }>(
      "SELECT id, on_hand, reserved, version FROM stock_items WHERE sku = $1",
      [sku],
    );
    if (!row) throw new Error(`Unknown SKU ${sku}`);
    return new StockItem(row.id, sku, row.on_hand, row.reserved, row.version);
  }

  async insert(item: StockItem, tx: Database): Promise<void> {
    await tx.query(
      "INSERT INTO stock_items (id, sku, on_hand, reserved, version) VALUES ($1, $2, $3, $4, 1)",
      [item.id, item.sku, item.onHand, item.reserved],
    );
  }

  async update(item: StockItem, tx: Database): Promise<void> {
    const rows = await tx.query(
      "UPDATE stock_items SET on_hand = $2, reserved = $3, version = version + 1 " +
        "WHERE id = $1 AND version = $4 RETURNING id",
      [item.id, item.onHand, item.reserved, item.version],
    );
    if (rows.length === 0) throw new Error(`Stock item ${item.sku} was changed concurrently`);
    item.version += 1;
  }

  async delete(item: StockItem, tx: Database): Promise<void> {
    await tx.query("DELETE FROM stock_items WHERE id = $1", [item.id]);
  }
}

export const reservationMapper: Mapper<Reservation> = {
  async insert(r, tx) {
    await tx.query(
      "INSERT INTO reservations (id, order_id, stock_item_id, quantity) VALUES ($1, $2, $3, $4)",
      [r.id, r.orderId, r.stockItemId, r.quantity],
    );
  },
  async update() {
    throw new Error("Reservations are immutable");
  },
  async delete(r, tx) {
    await tx.query("DELETE FROM reservations WHERE id = $1", [r.id]);
  },
};
```

结账服务从不直接进行写入。如果第三件商品库存不足，`reserve` 会抛出异常，`commit` 永远不会被调用，也不会存在任何预留。

```typescript
async function reserveForOrder(
  db: Database,
  orderId: string,
  lines: { sku: string; quantity: number }[],
): Promise<void> {
  const stockItems = new StockItemMapper(db);
  const uow = new UnitOfWork(db)
    .registerMapper(StockItem, stockItems)
    .registerMapper(Reservation, reservationMapper);

  for (const line of lines) {
    const item = await stockItems.findBySku(line.sku);
    item.reserve(line.quantity); // may throw: nothing has been written yet
    uow.registerDirty(item);
    uow.registerNew(new Reservation(orderId, item.id, line.quantity));
  }

  await uow.commit(); // one short transaction: updates and inserts together
}
```

映射器的注册顺序兼作依赖顺序：库存条目在引用它们的预留之前被写入，而删除则以相反的顺序进行。

## 何时使用

- 单个业务操作会修改好几个对象或数据表，并且必须是原子的。
- 你使用一个[数据映射器](../数据映射器/)或[仓储](../仓储/)，所以领域对象无法保存自己，而必须有某样东西记住要写入什么。
- 你希望数据库事务很短，只在决定作出之后才开启。
- 你希望批量写入以减少往返，或者对写入进行排序以满足外键。
- 你需要一个地方来增加横切性的提交行为：乐观锁检查、审计记录或发件箱消息。

## 何时不使用

- 每一项操作都只修改一行。一次直接的更新，或者一次[活动记录](../活动记录/)的 `save`，会更清晰。
- 工作跨越好几个服务或数据库。工作单元无法让它们变成原子的；改为使用一个 [Saga 模式](../saga-模式/) 或一个[事务发件箱](../事务发件箱/)。
- 长时间运行的会话，用户在几分钟或几小时内进行编辑。跨越多个请求保持一个工作单元开启会持有过时的对象；使用[乐观离线锁](../乐观离线锁/)，并为每一个请求使用一个新的工作单元。
- 针对成千上万行的批量数据操作。在内存中追踪每一个对象是一种浪费；使用基于集合的 SQL。
- 你的 ORM 已经提供了一个（大多数都提供了）。只有在你自己构建持久化层时才自己编写一个。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 业务操作通过一个简短的事务以原子的方式提交 | 又多了一个需要在服务之间传递、或者按请求限定范围的对象 |
| 领域和服务代码不包含持久化调用 | 在提交之前，变更对数据库是不可见的，这会让人感到意外 |
| 写入可以被批量处理，并为约束进行排序 | 调用者登记容易被遗忘；快照比较要耗费内存和 CPU |
| 用于加锁、审计和事件的单一挂接点 | 长期存在的工作单元会积累过时的对象和内存 |
| 如果业务逻辑中途失败，什么也不会被写入 | 错误在提交时才暴露出来，远离引发它们的代码 |

核心矛盾在于推迟写入与即时性之间。把所有的写入推迟到一次提交，带来了原子性、简短的事务和干净的领域代码。同样的推迟也意味着，一次约束违反或并发冲突会在提交时才出现，远离引发它的那一行代码，并且在提交之前运行的查询看不到待处理的变更，除非工作单元先进行一次刷新（flush）。大多数团队接受这种交换：为每一个请求或命令限定一个工作单元，在最后提交一次，并把提交失败当作调用者需要处理的一种正常结果。

## 实现要点

- **把它的范围限定在一个业务事务。** 每一个 HTTP 请求、消息或命令处理器一个。不要在线程之间共享一个工作单元，也不要把它放在一个全局变量中。
- **把它与一个标识映射配对。** 如果同一行可以被加载为两个对象，工作单元就可能写入相互冲突的更新。大多数 ORM 把两者结合在一个“会话”或“上下文”中。
- **对写入进行排序。** 先插入父数据行，再插入子数据行；先删除子数据行，再删除父数据行。真实的 ORM 会根据映射的外键计算出这个顺序。
- **在需要时于查询之前进行刷新。** 如果代码在修改对象之后查询数据库，ORM 可能会先在开启的事务中“自动刷新”待处理的变更。了解你的 ORM 是否会这样做。
- **让提交成为产生副作用的地方。** 在同一个事务中记录领域事件或发件箱数据行（参见[事务发件箱](../事务发件箱/)），并且只在提交成功之后才进行发布。
- **用一个伪造实现进行测试。** 一个记录登记情况的伪造工作单元，可以让服务测试保持快速，并且不需要数据库。

## 已知应用

- Hibernate 的 `Session` 和 JPA 的 `EntityManager` 充当工作单元：受管理的实体会被进行脏检查，并在提交时被刷新。
- Entity Framework Core 的 `DbContext` 追踪变更，并在 `SaveChanges` 时写入它们。
- SQLAlchemy 的 `Session` 在文档中被明确描述为一个工作单元，带有 `flush` 和 `commit`。
- Doctrine ORM 的 `EntityManager` 由一个名字就叫 `UnitOfWork` 的类作为支撑。
- 面向 TypeScript 的 MikroORM 实现了这个模式，并以这个名字记录了它。

## 相关模式

- [标识映射](../标识映射/)：保证每一行一个对象；工作单元依靠它来避免相互冲突的写入。
- [数据映射器](../数据映射器/)：在提交时为每一个对象执行实际的 SQL。
- [仓储](../仓储/)：一个用于加载和添加聚合的类似集合的接口；仓储常常会向一个工作单元登记它们的对象。
- [乐观离线锁](../乐观离线锁/)：工作单元在提交时运行的版本检查，用于检测并发的编辑。
- [事务发件箱](../事务发件箱/)：在同一次提交中写入外发消息，使事件与状态永远不会出现分歧。
- [服务层](../服务层/)：定义每一个工作单元在哪里开始和结束。
- [活动记录](../活动记录/)：每一个对象保存自己、没有中央追踪的替代方案。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。第 11 章定义了工作单元，包括调用者登记和对象登记。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Unit of Work”，Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/unitOfWork.html>
- Harry Percival 和 Bob Gregory，*Architecture Patterns with Python*，O'Reilly Media，2020 年。第 6 章，“Unit of Work Pattern”。<https://www.cosmicpython.com/book/chapter_06_uow.html>
- SQLAlchemy 文档，“Session Basics”。<https://docs.sqlalchemy.org/en/20/orm/session_basics.html>
- Microsoft，“Change Tracking in EF Core”。<https://learn.microsoft.com/en-us/ef/core/change-tracking/>
- Doctrine ORM 文档，“Doctrine Internals explained”，讲解了它的 UnitOfWork。<https://www.doctrine-project.org/projects/doctrine-orm/en/latest/reference/unitofwork.html>
- MikroORM 文档，“Unit of Work”。<https://mikro-orm.io/docs/unit-of-work>
- Microsoft，“Design the infrastructure persistence layer”，.NET Microservices: Architecture for Containerized .NET Applications。<https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-design>
- Wikipedia，“Unit of work”。<https://en.wikipedia.org/wiki/Unit_of_work>
