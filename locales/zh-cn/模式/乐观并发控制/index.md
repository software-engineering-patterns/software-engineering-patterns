---
title: 乐观并发控制
slug: 乐观并发控制
category: concurrency
kind: pattern
summary: 让事务在没有锁的情况下进行，然后在提交时检查它们读取过的东西都没有发生变化，并重试或拒绝那些发生冲突的事务。
aliases:
  - OCC
  - 乐观锁
  - 乐观并发
  - Optimistic locking
  - Optimistic concurrency
tags:
  - concurrency
  - transactions
  - databases
  - versioning
related:
  - 乐观离线锁
  - 悲观离线锁
  - 软件事务内存
  - 版本化值
  - 条件请求
  - 重试
  - 带抖动的指数退避
  - 工作单元
---
# 乐观并发控制

## 概要

乐观并发控制（OCC）假定冲突很罕见，并且在工作进行期间不锁定任何东西。每一个事务读取它所需要的东西，私下计算它的变更，并在提交时检查它读取过的数据仍然是它所看到的那个版本。如果是，变更就会被写入；如果不是，事务就会被中止，然后被重试或者作为一次冲突报告出来。

## 别名

OCC、乐观锁（尽管没有持有任何锁）以及乐观并发。在 HTTP API 中，同样的思想以带有实体标签（ETag）的条件请求的形式出现。

## 意图

通过在提交时检测冲突而不是预先阻止冲突，在不让读取者和写入者相互等待的情况下防止丢失更新和不一致的写入。

## 问题

一个库存服务为每一个商品保存一行：现有数量、已预留数量，等等。两个针对最后三个键盘的结账请求相隔几毫秒到达。每一个都读取这一行，看到有三个可用，预留两个，然后写回 `reserved = 2`。两个都成功了。仓库现在承诺了四个，而货架上只有三个。这是一次[丢失更新](https://en.wikipedia.org/wiki/Lost_update)：第二次写入基于已经陈旧的数据，悄无声息地覆盖了第一次写入。

显而易见的修复方法是一把锁：`SELECT ... FOR UPDATE`，或者在读取-修改-写入周围加一个互斥锁。它是有效的，但现在一个热门商品的每一次结账都要排在其他结账后面，锁等待时间会出现在尾部延迟中，而一个在持有锁时死掉的请求会让所有人停滞，直到一个超时。在大部分时间里，两次结账触及的是不同的商品，所以所有这些等待什么也没换来。

同样的问题也会出现在人身上。一个支持人员打开一个客户的地址表单，去喝了杯咖啡，二十分钟之后保存，覆盖了客户在此期间做出的一次更正。你不可能把一个数据库锁持有二十分钟。

## 背景与制约因素

- **冲突并不常见。** 大多数并发的事务触及的是不同的记录。
- **等待代价很高。** 锁增加了延迟，降低了吞吐量，并带来了[死锁](https://en.wikipedia.org/wiki/Deadlock)和卡住的锁的风险。
- **丢失更新是不可接受的。** 无声的覆盖会破坏库存、余额和文档。
- **有些工作跨越很长的时间。** 用户编辑和多请求的工作流无法持有锁。
- **返工必须是负担得起的。** 一个被中止的事务会重做它的读取和计算，如果这很廉价并且没有副作用，那就没有问题。
- **调用方需要一个清晰的信号。** 一次冲突应当能与其他错误区分开来，使它可以被重试或者展示给一个用户。

## 解决方案

H. T. Kung 和 John T. Robinson 在 1981 年把这个方案描述为三个阶段：

1. **读取阶段。** 事务读取数据，记下每一项的版本，并私下计算它的写入。
2. **校验阶段。** 在提交时，系统检查事务读取过的任何一项是否已被一个在这次读取之后提交的事务改变了。
3. **写入阶段。** 如果校验通过，私下的写入就变得可见。如果不通过，事务就被中止。

在应用程序代码中，最常见的形式是一个**版本列**与一次条件写入的结合。每一行都带有一个版本号（或者一个时间戳、哈希或 ETag）。更新语句说的是：“设置这些值，并提升版本，前提是版本仍然是我读到的那一个”。数据库把校验和写入作为一条原子语句来执行。如果受影响的行数为零，说明有其他人先到了。

参与者有：

- **版本化的记录**：数据加上一个在每一次写入时都会改变的版本。
- **事务**：读取记录并记住它们的版本。
- **校验器**：条件写入、比较并交换操作，或者提交时的检查。
- **冲突处理器**：重试整个读取-计算-写入的循环，进行合并，或者把冲突报告给调用方。

重试必须从一次全新的读取开始。只用同样陈旧的值重试写入，只会再次失败，或者更糟，绕过你跳过的那次版本检查而成功。

OCC 与目录中的好几个条目并列。[乐观离线锁](../乐观离线锁/)是来自 Martin Fowler 的目录的企业应用版本，关注的是跨越好几个请求以及一个用户的思考时间的业务事务。[软件事务内存](../软件事务内存/)把 OCC 应用于内存中的变量。一个[条件请求](../条件请求/)用 `If-Match` 把版本检查带到了 HTTP 之上。[悲观离线锁](../悲观离线锁/)是相反的策略：先加锁，使冲突不可能发生。

## 结构

```mermaid
sequenceDiagram
    participant A as Checkout A
    participant B as Checkout B
    participant DB as Inventory table
    A->>DB: read KB-101 (reserved 0, version 7)
    B->>DB: read KB-101 (reserved 0, version 7)
    A->>DB: update reserved = 2 where version = 7
    DB-->>A: 1 row updated (now version 8)
    B->>DB: update reserved = 2 where version = 7
    DB-->>B: 0 rows updated (conflict)
    B->>DB: re-read KB-101 (reserved 2, version 8)
    B-->>B: only 1 available, reject or reserve less
```

两次结账都读取了版本 7，并在不相互阻塞的情况下继续进行。A 先提交，版本变成了 8。B 的条件更新没有匹配到任何行，所以 B 知道它的视图是陈旧的。它重新读取，针对当前状态重新应用它的业务规则，而这一次它正确地发现库存不够了。

## 示例

下面的仓储使用一个版本列和一条条件 `UPDATE`。`Db` 接口符合常见的 PostgreSQL 客户端的形态，其中 `rowCount` 报告有多少行发生了变化。

```typescript
interface QueryResult<Row> { rows: Row[]; rowCount: number | null }
interface Db { query<Row = unknown>(sql: string, params: unknown[]): Promise<QueryResult<Row>> }

export class ConcurrencyConflictError extends Error {
  constructor(public readonly entity: string, public readonly id: string, public readonly expectedVersion: number) {
    super(`${entity} ${id} changed since version ${expectedVersion}`);
    this.name = "ConcurrencyConflictError";
  }
}

export interface InventoryItem { sku: string; onHand: number; reserved: number; version: number }

export class InventoryRepository {
  constructor(private readonly db: Db) {}

  async get(sku: string): Promise<InventoryItem> {
    const { rows } = await this.db.query<InventoryItem>(
      `SELECT sku, on_hand AS "onHand", reserved, version FROM inventory WHERE sku = $1`,
      [sku],
    );
    const item = rows[0];
    if (!item) throw new Error(`unknown sku ${sku}`);
    return item;
  }

  async save(item: InventoryItem): Promise<InventoryItem> {
    const result = await this.db.query(
      `UPDATE inventory
          SET on_hand = $2, reserved = $3, version = version + 1
        WHERE sku = $1 AND version = $4`,
      [item.sku, item.onHand, item.reserved, item.version],
    );
    if (result.rowCount !== 1) throw new ConcurrencyConflictError("inventory", item.sku, item.version);
    return { ...item, version: item.version + 1 };
  }
}
```

一个小的辅助函数在冲突时重新运行整个读取-校验-写入的循环，带有有上限的指数退避和完全抖动，使相互冲突的请求分散开来，而不是再次冲突。

```typescript
export async function withOptimisticRetry<T>(
  operation: () => Promise<T>,
  { maxAttempts = 5, baseDelayMs = 10, maxDelayMs = 500 } = {},
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!(error instanceof ConcurrencyConflictError) || attempt >= maxAttempts) throw error;
      const ceiling = Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1));
      await new Promise((resolve) => setTimeout(resolve, Math.random() * ceiling));
    }
  }
}

export class InsufficientStockError extends Error {}

export function reserveStock(repo: InventoryRepository, sku: string, quantity: number): Promise<InventoryItem> {
  return withOptimisticRetry(async () => {
    const item = await repo.get(sku); // read phase: always fresh on each attempt
    const available = item.onHand - item.reserved;
    if (available < quantity) throw new InsufficientStockError(`${sku}: ${available} available`);
    return repo.save({ ...item, reserved: item.reserved + quantity }); // validate and write
  });
}
```

当一台机器可以安全地重新计算变更时，自动重试是正确的。当一个人做出了变更时，重试会丢弃他们的判断，所以冲突应当回到他们那里。这个处理器把版本作为一个 ETag 暴露出来，并在更新时要求 `If-Match`，在不匹配时返回 `412 Precondition Failed`。

```typescript
interface Address { line1: string; city: string; postalCode: string; country: string }

export function createAddressHandler(db: Db) {
  return async function updateCustomerAddress(request: Request, customerId: string): Promise<Response> {
    const ifMatch = request.headers.get("if-match");
    const expected = ifMatch?.match(/^"v(\d+)"$/)?.[1];
    if (expected === undefined) return new Response("If-Match header required", { status: 428 });

    const address = (await request.json()) as Address;
    const result = await db.query<{ version: number }>(
      `UPDATE customers SET address = $2, version = version + 1
        WHERE id = $1 AND version = $3 RETURNING version`,
      [customerId, JSON.stringify(address), Number(expected)],
    );
    const updated = result.rows[0];
    if (!updated) {
      return new Response("Customer changed since you loaded it; reload and reapply", { status: 412 });
    }
    return new Response(null, { status: 204, headers: { etag: `"v${updated.version}"` } });
  };
}
```

一个生产环境的处理器还会区分“没有这个客户”（404）与“版本不匹配”（412），例如在没有返回任何行时检查是否存在。

## 何时使用

- 相对于事务的数量，冲突很罕见，例如大多数业务记录、用户资料、文档和配置。
- 工作跨越用户的思考时间或者好几个请求，在那里不可能持有锁。
- 你希望读取者永远不会阻塞，而写入者只在数据库的原子条件写入中短暂地阻塞。
- 存储提供了一个条件写入或者比较并交换：SQL 的 `WHERE version = ?`、DynamoDB 的条件表达式、etcd 和 ZooKeeper 的版本、HTTP 的 `If-Match`。
- 一次重新运行很廉价，并且没有外部的副作用。

## 何时不使用

- 少数几条记录极其热门，例如一个全局计数器，或者一场门票售罄的音乐会的最后一个座位。在激烈的竞争之下，大多数尝试都会失败，而重试会浪费容量；改为使用悲观锁、一个[单一更新队列](../单一更新队列/)或者一次原子的递增。
- 事务在提交点之前有你无法重做的副作用，例如对一张卡扣款或者发送一封邮件。把它们移到提交之后，或者放进一个发件箱。
- 长事务读取许多项。至少有一项发生了变化的可能性会随着读集合而增长，所以长事务会饥饿。
- 必须向用户保证，他们的工作一旦开始就会被保存。悲观锁以让其他人等待为代价给了他们那个承诺。
- 数据库已经给了你所需要的保证，例如一条单独的原子语句 `UPDATE ... SET reserved = reserved + 2 WHERE on_hand - reserved >= 2`。这比一次带有版本检查的读取-修改-写入更简单。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 工作期间不持有锁，所以没有锁等待或死锁 | 冲突的事务会被中止并重做它们的工作 |
| 当冲突很罕见时有着很高的吞吐量 | 在激烈的竞争之下吞吐量会崩溃 |
| 可以跨越请求和用户的思考时间工作 | 每一个写入者都必须遵守版本检查，否则它就毫无意义 |
| 用一个版本列就能简单地实现 | 冲突必须被处理：重试、合并或者展示给用户 |
| 可以干净地映射到 HTTP ETag 和条件写入 | 长的或大的事务可能会饥饿 |

核心矛盾在于等待与重做之间。悲观锁让每个人都为了防范一次冲突而等待；乐观控制让每个人都继续进行，而让失败者重做它们的工作。哪一种更廉价几乎完全取决于冲突率以及重做的代价。按实体类型度量冲突率：对于普通记录的长尾，乐观的做法通常是正确的，而少数几条真正热门的记录值得采用一种不同的设计。

## 实现要点

- **如果可以，使用版本而不是时间戳。** 一个单调递增的整数是没有歧义的。时间戳可能会在时钟分辨率之内发生碰撞，并在服务器之间漂移。
- **每一条写入路径都必须进行检查。** 一个在没有版本谓词的情况下更新行的管理脚本，会重新引入丢失更新。许多对象关系映射器（Hibernate 的 `@Version`、Entity Framework 的并发令牌）会自动添加这个检查。
- **在重试时重新读取并重新决定。** 业务规则必须针对新的状态再次进行评估，就像 `reserveStock` 所做的那样。
- **为重试设定上限并添加抖动。** 把重试循环与[带抖动的指数退避](../带抖动的指数退避/)配对，并在几次尝试之后带着一个清晰的错误放弃。
- **在重要的时候校验整个读集合。** 你写入的那一行上的版本检查，并不能保护基于你读取的其他行做出的决定。把那些版本也包含在检查中，或者使用数据库的可串行化隔离级别。
- **了解你的隔离级别。** 许多数据库实现了[多版本并发控制](https://en.wikipedia.org/wiki/Multiversion_concurrency_control)和[快照隔离](https://en.wikipedia.org/wiki/Snapshot_isolation)，它们本身就是乐观的。PostgreSQL 的可串行化级别会用一个你必须重试的序列化失败来中止冲突的事务。
- **让冲突可被观察。** 按实体对冲突错误进行计数；一个上升的比率就是一条记录变得热门的信号。

## 已知应用

- Hibernate 和 Jakarta Persistence API 通过一个 `@Version` 属性支持乐观锁。
- Entity Framework Core 支持并发令牌和行版本。
- Amazon DynamoDB 支持条件写入，而它的 Java 对象映射器提供了带有一个版本属性的乐观锁。
- Azure Cosmos DB 使用带有 `If-Match` 的 ETag 实现乐观并发。
- Kubernetes 会拒绝 `resourceVersion` 已经陈旧的更新，而 etcd 在修订版本上提供了比较并交换事务。
- 在 RFC 9110 中定义的、带有 `ETag` 和 `If-Match` 的 HTTP 条件请求，可以在 REST API 中防止丢失更新。

## 相关模式

- [乐观离线锁](../乐观离线锁/)：同样的思想，应用于跨越好几个系统事务以及用户思考时间的业务事务。
- [悲观离线锁](../悲观离线锁/)：相反的策略，通过在工作开始之前加锁来防止冲突。
- [软件事务内存](../软件事务内存/)：用于内存中变量的 OCC，带有可组合的事务。
- [版本化值](../版本化值/)：把版本与值一起存储，OCC 用它来进行检查。
- [条件请求](../条件请求/)：用 ETag 把版本检查带到 HTTP 之上。
- [重试](../重试/)：对一次冲突的通常回应，重新运行整个读取-校验-写入的循环。
- [带抖动的指数退避](../带抖动的指数退避/)：防止被重试的事务再次冲突。
- [工作单元](../工作单元/)：跟踪被改变的对象，并可以在提交时对每一个对象应用版本检查。

## 参考文献与延伸阅读

- H. T. Kung 和 John T. Robinson，“On Optimistic Methods for Concurrency Control”，*ACM Transactions on Database Systems*，6(2)，1981 年。<https://doi.org/10.1145/319566.319567>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，“Optimistic Offline Lock”（与 David Rice 合著）。<https://martinfowler.com/eaaCatalog/optimisticOfflineLock.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。第 7 章介绍了丢失更新、比较并设置以及快照隔离。
- Philip A. Bernstein、Vassos Hadzilacos 和 Nathan Goodman，*Concurrency Control and Recovery in Database Systems*，Addison-Wesley，1987 年。
- R. Fielding、M. Nottingham 和 J. Reschke（编），“HTTP Semantics”，RFC 9110，2022 年，第 13 节“Conditional Requests”。<https://www.rfc-editor.org/rfc/rfc9110>
- Microsoft，“Database transactions and optimistic concurrency control”，Azure Cosmos DB 文档。<https://learn.microsoft.com/en-us/azure/cosmos-db/nosql/database-transactions-optimistic-concurrency>
- Amazon Web Services，“DynamoDB and optimistic locking with version number”，Amazon DynamoDB 开发人员指南。<https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBMapper.OptimisticLocking.html>
- Wikipedia，“Optimistic concurrency control”。<https://en.wikipedia.org/wiki/Optimistic_concurrency_control>
