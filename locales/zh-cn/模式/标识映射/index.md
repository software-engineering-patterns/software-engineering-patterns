---
title: 标识映射
slug: 标识映射
category: enterprise-application
kind: pattern
summary: 为每个会话保留一张从数据库身份到已加载对象的映射表，使每一行恰好被加载为一个对象，并且每一次查找都返回同一个对象。
aliases: []
tags:
  - persistence
  - object-relational-mapping
  - consistency
  - orm
related:
  - 工作单元
  - 数据映射器
  - 标识字段
  - 延迟加载
  - 仓储
  - 旁路缓存
  - 注册表
---
# 标识映射

## 概要

标识映射记录一个会话期间从数据库加载的每一个对象，以它的类型和主键作为键。在从一行数据构建一个新对象之前，数据访问代码会先检查这张映射表；如果对象已经在那里，它就返回现有的实例。其结果是，在一个会话之内，一条数据库数据行恰好对应于内存中的一个对象，所以通过一个引用所做的修改，通过其他每一个引用都是可见的。

## 意图

确保每一条数据库记录在每个会话中只被加载一次，使内存中的对象身份与数据库中的数据行身份相一致，并使代码的不同部分永远不会处理同一份数据的不一致副本。

## 问题

一个订单审批请求做两件事。信用服务加载客户 17，以便在她的信用额度上为订单总额进行预留；而从同一个请求中被调用的积分服务也加载客户 17，以便增加积分。每一个服务都调用 `customerMapper.findById("17")`，并得到它自己的一个全新的 `Customer` 对象。

信用服务在它的副本上降低了 `availableCreditCents`。积分服务在它的副本上提高了 `loyaltyPoints`。两份副本都在请求结束时被保存。后运行的那一次保存会写入它对另一个字段的过时看法，于是信用预留或者积分会悄无声息地消失。没有任何东西抛出错误；两个对象都声称自己是同一位客户，而它们之间意见不一。

同一个问题还有一个更隐蔽的版本。信用服务修改了客户，然后调用一个校验例程，而这个例程为了检查一条规则又一次加载了这位客户。校验看到的是数据库中的版本，而不是内存中的修改，并批准了它本应拒绝的东西。还有一个成本上的版本：一个列出了 50 个订单的页面，而这些订单全都属于 3 位客户，结果把同样的 3 位客户加载了 50 次。

## 背景与制约因素

- **对象身份与数据行身份是不同的。** 在内存中，只有当两个对象是同一个引用时，它们才是同一个。在数据库中，如果两行有着相同的[主键](https://en.wikipedia.org/wiki/Primary_key)，它们就是同一行。映射代码必须调和这两者。
- **代码是模块化的。** 不同的服务和辅助函数独立地加载数据；它们不应当仅仅为了保持一致而不得不把对象传来传去。
- **修改在被保存之前是在内存中进行的。** 有了一个[工作单元](../工作单元/)，写入会被推迟，所以在提交之前，内存中的状态就是事实。
- **重复的读取浪费时间。** 在一个请求中多次加载同一行数据要付出往返的代价。
- **过时的数据是一种危险。** 一张存在得太久的映射表会提供过时的对象，并且会无限地增长。
- **并发边界很重要。** 在请求或线程之间共享的对象需要加锁；限定在一个会话之内的对象则不需要。

## 解决方案

给每一个会话（通常是一个请求、消息或命令）一个标识映射。它是一个以类型和主键为键的字典，或者是一组字典，每个类型一个。所有的数据访问代码都遵循两条规则：

1. **在按 ID 查找时**，先检查映射表。如果对象在那里，就直接返回它，而不进行查询。
2. **在加载任何一行数据时**，无论是按 ID 还是按一个更宽泛的查询，都要检查映射表中是否有该行的键。如果已经存在一个对象，就返回现有的对象，并忽略刚刚读取到的数据行；否则就构建一个新对象，把它加入映射表，并返回它。

第 2 条规则是人们会忘记的那一条。一个像“西部地区的所有客户”这样的查询仍然必须发往数据库，因为映射表无法知道哪些行是匹配的，但它所返回的每一行都要通过映射表来解析，所以你永远不会为一行数据得到两个对象。

参与者有：

- **标识映射**：每个会话一个的字典。
- **映射器或仓储**：在每一次加载时都会查阅映射表的数据访问代码。
- **标识字段**：键，通常是存储在每一个对象上的主键（参见[标识字段](../标识字段/)）。
- **会话**：拥有映射表、并定义其生命周期的任何东西，常常与工作单元是同一个对象。

标识映射很容易与缓存相混淆，而两者的区别很重要。一个缓存，例如[旁路缓存](../旁路缓存/)，是为了性能而存在的，通常在请求之间共享，并且能够容忍一定程度的过时。一个标识映射是为了正确性而存在的，被限定在一个会话之内，并且对于同一行数据绝不能返回一个不同的对象。它确实能节省一些查询，但那只是一个副作用。它也不同于一个[注册表](../注册表/)或一个全局的带键单例：它们是进程范围的，而一个标识映射是有意地随着它的会话一起消亡的。

## 结构

```mermaid
flowchart TD
    A[findById type, id] --> B{In identity map?}
    B -- yes --> C[Return existing object]
    B -- no --> D[SELECT row from database]
    D --> E{Row found?}
    E -- no --> F[Return null]
    E -- yes --> G[Build object from row]
    G --> H[Add to identity map]
    H --> I[Return new object]
    Q[Query by criteria] --> R[SELECT rows]
    R --> S{For each row: in map?}
    S -- yes --> C2[Use existing object]
    S -- no --> G
```

一次按 ID 的查找可能会完全跳过数据库。一次按条件的查找总是会进行查询，然后通过映射表解析每一行，所以已经加载过的对象会被复用，而它们在内存中的修改会被保留下来。

## 示例

一个小小的、带类型的、以类和 ID 为键的标识映射：

```typescript
type EntityClass<T> = abstract new (...args: never[]) => T;

export class IdentityMap {
  private readonly byType = new Map<EntityClass<unknown>, Map<string, unknown>>();

  get<T>(type: EntityClass<T>, id: string): T | undefined {
    return this.byType.get(type)?.get(id) as T | undefined;
  }

  add<T>(type: EntityClass<T>, id: string, entity: T): void {
    let objects = this.byType.get(type);
    if (!objects) {
      objects = new Map();
      this.byType.set(type, objects);
    }
    if (objects.has(id)) throw new Error(`${type.name} ${id} is already mapped`);
    objects.set(id, entity);
  }

  remove<T>(type: EntityClass<T>, id: string): void {
    this.byType.get(type)?.delete(id);
  }

  clear(): void {
    this.byType.clear();
  }
}
```

客户映射器在每一条加载路径上都会查阅映射表：

```typescript
export interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
}

export class Customer {
  constructor(
    readonly id: string,
    public name: string,
    public availableCreditCents: number,
    public loyaltyPoints: number,
  ) {}

  reserveCredit(amountCents: number): void {
    if (amountCents > this.availableCreditCents) throw new Error("Credit limit exceeded");
    this.availableCreditCents -= amountCents;
  }

  addPoints(points: number): void {
    this.loyaltyPoints += points;
  }
}

interface CustomerRow {
  id: string;
  name: string;
  available_credit_cents: number;
  loyalty_points: number;
}

const COLUMNS = "id, name, available_credit_cents, loyalty_points";

export class CustomerMapper {
  constructor(private readonly db: Database, private readonly identityMap: IdentityMap) {}

  async findById(id: string): Promise<Customer | null> {
    const known = this.identityMap.get(Customer, id);
    if (known) return known; // no query at all

    const [row] = await this.db.query<CustomerRow>(`SELECT ${COLUMNS} FROM customers WHERE id = $1`, [id]);
    return row ? this.resolve(row) : null;
  }

  async findByRegion(region: string): Promise<Customer[]> {
    // Criteria queries always hit the database; each row is resolved through the map.
    const rows = await this.db.query<CustomerRow>(
      `SELECT ${COLUMNS} FROM customers WHERE region = $1 ORDER BY name`,
      [region],
    );
    return rows.map((row) => this.resolve(row));
  }

  private resolve(row: CustomerRow): Customer {
    const known = this.identityMap.get(Customer, row.id);
    if (known) return known; // keep in-memory changes; ignore the fresh row
    const customer = new Customer(row.id, row.name, row.available_credit_cents, row.loyalty_points);
    this.identityMap.add(Customer, row.id, customer);
    return customer;
  }
}
```

每一个请求都得到一张全新的映射表，所以两个服务看到的是同一个 `Customer` 对象：

```typescript
async function approveOrder(db: Database, customerId: string, orderTotalCents: number) {
  const identityMap = new IdentityMap(); // one per request
  const customers = new CustomerMapper(db, identityMap);

  const forCredit = await customers.findById(customerId);
  const forLoyalty = await customers.findById(customerId);
  if (!forCredit || !forLoyalty) throw new Error("Unknown customer");

  console.assert(forCredit === forLoyalty); // same object, not just equal data

  forCredit.reserveCredit(orderTotalCents);
  forLoyalty.addPoints(Math.floor(orderTotalCents / 100));
  // Both changes live on one object; a unit of work saves it once.
}
```

没有映射表的话，`forCredit` 和 `forLoyalty` 会是两个对象，而保存两者会丢失其中一项修改。

## 何时使用

- 你使用一个[数据映射器](../数据映射器/)或一个手写的持久化层，而同样的数据行在一次操作中可能会从好几个地方被加载。
- 你用一个[工作单元](../工作单元/)推迟写入，所以在提交之前，内存中的对象就是权威的版本。
- 对象图中包含共享的引用（许多订单指向同一位客户），而你希望它们在内存中也是共享的。
- 领域逻辑通过引用来比较实体，或者依赖于修改对每一个持有引用的人都是可见的。
- 你希望在一个请求之内避免对同一行数据的冗余加载。

## 何时不使用

- 作为一个跨请求的性能缓存。使用一个带有过期和失效机制的真正的缓存；标识映射两者都没有。
- 在流式处理数百万行数据的长时间运行的进程或批处理作业中。映射表会无限地增长；定期清空它，或者关闭追踪。
- 对于构建视图模型或报表的只读查询。追踪每一个对象要耗费内存和时间，却没有任何好处；大多数 ORM 为此提供了一种“不追踪”模式。
- 对于不可变的[值对象](../值对象/)，它们没有需要保留的身份。
- 对于有意把每一次加载都当作一个独立快照、并用[乐观离线锁](../乐观离线锁/)来解决冲突的[活动记录](../活动记录/)代码。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每个会话中每一行一个对象，所以内存中没有相互冲突的副本 | 每一条加载路径都必须经过映射表；一次绕过就会破坏这项保证 |
| 内存中的修改在会话中的各处都是可见的 | 如果会话存在得太久，可能会提供过时的数据 |
| 为按 ID 的查找省去了重复的查询 | 按条件的查询仍然会访问数据库，这会让人感到意外 |
| 让加载循环的和共享的对象图成为可能 | 内存会随着会话中加载的每一个对象而增长 |
| 支持工作单元追踪和保存变更 | 会话期间由他人对数据库所做的修改会被忽略 |

核心矛盾在于会话内部的一致性与来自会话外部的新鲜度之间。标识映射有意地偏爱它自己的副本：一旦一行数据被加载了，该行的新数据就会被忽略，使内存中的修改不会被覆盖。在一个简短的会话中，这恰恰是正确的。在一个漫长的会话中，这意味着你是在根据数据库已经改变了的数据采取行动。让会话保持简短，每一个请求或命令使用一张映射表，并依靠提交时的乐观锁来捕获在此期间有别人修改了这一行的情况。

## 实现要点

- **按会话限定范围。** 与工作单元一起创建映射表，并在结束时丢弃它。永远不要让它成为全局的，也不要在并发的请求之间共享它。
- **以类型和 ID 为键。** 在有继承的情况下，以根类型为键，使加载一个 `Customer` 和一个 ID 相同的 `PremiumCustomer` 会解析为同一个对象。
- **解析每一条加载路径。** 按 ID 的查找方法、按条件的查询以及通过[延迟加载](../延迟加载/)加载的关联，全都必须经过映射表。
- **决定一行新数据意味着什么。** 返回现有的对象是常态。有些 ORM 提供了一个显式的“刷新”操作，用数据库的状态覆盖它；要有意识地使用它。
- **使用显式的键。** ID 必须在对象被加入之前就已知；[标识字段](../标识字段/)讲解了键的选择以及它何时被分配。
- **很少需要弱引用。** 一个按请求的映射表会随着请求一起被回收。只有长期存在的会话才可能需要 `WeakRef`，而那些会话通常最好被拆分为更短的会话。

## 已知应用

- Hibernate 的持久化上下文（一个 `Session` 或 `EntityManager` 的一级缓存）保证每个会话中每一行只有一个实例。
- Entity Framework Core 的 `DbContext` 会追踪实体，使一个追踪查询对同一个键返回同一个实例；`AsNoTracking` 会关闭这一点。
- SQLAlchemy 的 `Session` 保留了一个标识映射，并以这个名字记录在文档中。
- 面向 TypeScript 的 MikroORM 为每一个请求上下文设置一个标识映射。
- Doctrine ORM 在它的工作单元内部保留了一个标识映射。

## 相关模式

- [工作单元](../工作单元/)：追踪要写入什么；标识映射确保每一行只有一个对象需要写入。它们通常住在同一个会话中。
- [数据映射器](../数据映射器/)：查阅映射表的数据访问代码。
- [标识字段](../标识字段/)：提供映射表进行索引所用的键。
- [延迟加载](../延迟加载/)：按需加载的关联也必须经过映射表，否则它们会造成重复。
- [仓储](../仓储/)：建立在映射器之上的仓储继承了映射表的保证。
- [旁路缓存](../旁路缓存/)：一个共享的性能缓存，而不是一项按会话的身份保证。
- [注册表](../注册表/)：一个进程范围的查找，与按会话限定范围的映射表形成对比。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。第 11 章定义了标识映射。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Identity Map”，Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/identityMap.html>
- SQLAlchemy 文档，“Session Basics”，包括标识映射能做什么和不能做什么。<https://docs.sqlalchemy.org/en/20/orm/session_basics.html>
- Microsoft，“Tracking vs. No-Tracking Queries”，Entity Framework Core 文档。<https://learn.microsoft.com/en-us/ef/core/querying/tracking>
- MikroORM 文档，“Identity Map”。<https://mikro-orm.io/docs/identity-map>
- Doctrine ORM 文档，“Doctrine Internals explained”。<https://www.doctrine-project.org/projects/doctrine-orm/en/latest/reference/unitofwork.html>
- Hibernate ORM 用户指南。<https://docs.hibernate.org/orm/current/userguide/html_single/>
- Wikipedia，“Identity map pattern”。<https://en.wikipedia.org/wiki/Identity_map_pattern>
