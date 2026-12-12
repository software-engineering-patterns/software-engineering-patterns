---
title: 乐观离线锁
slug: 乐观离线锁
category: enterprise-application
kind: pattern
summary: 在一个长时间运行的业务事务中，通过在提交时检查数据自你读取以来没有发生变化来检测相互冲突的编辑，如果发生了变化就回滚。
aliases:
  - 乐观锁
  - 乐观并发
  - 版本检查
  - Optimistic Locking
  - Optimistic Concurrency
  - Version Check
tags:
  - concurrency
  - transactions
  - persistence
  - locking
related:
  - 悲观离线锁
  - 粗粒度锁
  - 隐式锁
  - 工作单元
  - 条件请求
  - 数据映射器
  - 层超类型
  - 记录集
---
# 乐观离线锁

## 概要

乐观离线锁让许多用户可以同时读取和编辑同一份数据，只在有人试图保存时才捕获冲突。每一条记录都携带一个版本号。当一个会话提交时，它只在版本仍然是它最初读到的那个版本时才更新记录；如果另一个会话抢先一步，更新就不会匹配到任何东西，而这个会话的修改会被拒绝。它是在 Web 应用程序中阻止丢失更新的默认方式，在那里一个业务事务跨越好几个请求，而没有任何数据库事务能在它们之间保持打开。

## 别名

乐观锁、乐观并发、版本检查。在 HTTP 层面，同样的思想以带有 `ETag` 和 `If-Match` 的条件请求的形式出现。

## 意图

通过在提交时校验没有其他会话修改过数据，同时允许所有人在此期间自由地读取和编辑，来防止跨越多个系统事务的并发业务事务之间的冲突。

## 问题

两位客服人员在 10:00 于一个管理工具中打开了同一条客户记录。Alice 更新了送货地址，因为客户搬家了。Bob 根据一张较早的工单，修正了客户姓名中的一个拼写错误。Alice 在 10:03 保存。Bob 在 10:05 保存，而因为他的表单仍然持有旧地址，他的保存把旧地址写了回去。Alice 的修改消失了，没有任何人收到错误，而下周的货物被送到了错误的城市。

这就是[丢失更新](https://en.wikipedia.org/wiki/Write%E2%80%93write_conflict)问题，而在这里数据库事务无法阻止它。每一次保存都在它自己的短事务中运行，就其本身而言是正确并且隔离的。麻烦在于业务事务：“加载客户，让一个人思考几分钟，然后保存”。它跨越了两个 HTTP 请求和两个独立的数据库事务，没有任何东西把它们联系在一起。在一个人编辑表单期间保持一个数据库事务（及其锁）打开，会耗尽连接并阻塞其他用户，所以这不是一个选项。

你需要的是一种方法，能在 Bob 保存的那一刻得知，他将要覆盖的那条记录并不是他当时所看到的那条记录。

## 背景与制约因素

- **业务事务比系统事务活得更久。** 一个用户的编辑跨越多个请求、几分钟，有时甚至几个小时；数据库事务则必须保持短暂。
- **冲突通常是罕见的。** 大多数记录一次只由一个人编辑，所以为每一次编辑都付出加锁的代价是一种浪费。
- **丢失更新是不可接受的。** 悄悄地丢弃一位同事的修改，比任何错误消息都更糟糕。
- **活性很重要。** 用户不应当被某个别人忘记释放的锁所阻塞。
- **迟到的失败代价高昂。** 如果冲突只在保存时才被检测出来，用户可能会失去他们花了很长时间完成的工作。
- **一致的读取也很重要。** 一个基于好几条记录做出的决定，如果其中一条在下面发生了变化，即使你从未写入它，这个决定也可能是错误的。

## 解决方案

给每一条可加锁的记录一个版本（一个整数计数器是最稳健的选择；一个最后修改时间戳或者内容的一个哈希值也可以）。当一个会话加载一条记录时，它会记住它所看到的版本。当它保存时，它在一个短的数据库事务中运行更新，把版本放在 `WHERE` 子句中，并在 `SET` 子句中递增它：

```sql
UPDATE customers SET name = $1, address = $2, version = version + 1
 WHERE id = $3 AND version = $4
```

如果行数是 1，就没有其他人修改过这条记录，保存成功。如果是 0，要么是另一个会话修改了它，要么它已被删除，而这个业务事务必须失败：回滚系统事务并告诉用户。删除使用同样的检查。

版本必须在请求之间随会话一起传递。把它放在一个隐藏的表单字段中、API 资源的一个字段中，或者一个 `ETag` 头部中（参见[条件请求](../条件请求/)），或者把它保存在服务器端的会话状态中。

对于不一致的读取，检查你读取了但没有修改的那些记录的版本。Fowler 的 PoEAA 建议，要么把它们包含在更新集合中（递增它们的版本，这比较粗暴），要么在提交事务中，在一个能保证它们在提交之前保持不变的隔离级别下重新读取它们的版本。

参与者：

- **带版本的记录**：一个带有版本列的数据行。
- **会话**：记住它所读到的版本的业务事务。
- **映射器或仓储**：发出带有版本检查的更新和删除，并报告冲突。
- **冲突处理器**：把一次失败的检查转化为一个有用的响应（重新加载、合并、重试）的应用代码。

## 结构

```mermaid
sequenceDiagram
    participant A as Alice
    participant B as Bob
    participant S as Customer service
    participant DB as Database
    A->>S: GET /customers/42
    S->>DB: SELECT ... (version 7)
    S-->>A: customer, ETag "7"
    B->>S: GET /customers/42
    S-->>B: customer, ETag "7"
    A->>S: PUT /customers/42, If-Match "7"
    S->>DB: UPDATE ... WHERE id=42 AND version=7
    DB-->>S: 1 row (now version 8)
    S-->>A: 200 OK, ETag "8"
    B->>S: PUT /customers/42, If-Match "7"
    S->>DB: UPDATE ... WHERE id=42 AND version=7
    DB-->>S: 0 rows
    S-->>B: 412 Precondition Failed
```

两位用户都读到了版本 7。Alice 的更新把它提升到 8，所以 Bob 的更新找不到版本为 7 的数据行，因而失败。Bob 的客户端重新加载，向他展示当前的数据，并让他在 Alice 的新地址之上重新应用他的拼写修正。

## 示例

一个客户 API，它把版本作为一个 `ETag` 暴露出来，要求更新时带上 `If-Match`，并在仓储中强制执行检查。它使用标准的 Fetch API 的 `Request` 和 `Response` 类型，所以它可以在 Node.js 18+、Deno、Bun 或任何边缘运行时上运行。

```typescript
// customer-repository.ts
export interface Db {
  query<R = unknown>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  shippingAddress: string;
  version: number;
}

export class ConcurrencyConflict extends Error {
  constructor(readonly entity: string, readonly id: string, readonly expectedVersion: number) {
    super(`${entity} ${id} was modified by another session (expected version ${expectedVersion})`);
  }
}

export class CustomerRepository {
  constructor(private readonly db: Db) {}

  async find(id: string): Promise<Customer | undefined> {
    const { rows } = await this.db.query<Customer>(
      `SELECT id, name, email, shipping_address AS "shippingAddress", version
         FROM customers WHERE id = $1`,
      [id],
    );
    return rows[0];
  }

  /** Saves the customer if, and only if, nobody changed it since `expectedVersion`. */
  async update(customer: Omit<Customer, "version">, expectedVersion: number): Promise<number> {
    const res = await this.db.query<{ version: number }>(
      `UPDATE customers
          SET name = $1, email = $2, shipping_address = $3, version = version + 1, updated_at = now()
        WHERE id = $4 AND version = $5
      RETURNING version`,
      [customer.name, customer.email, customer.shippingAddress, customer.id, expectedVersion],
    );
    if (res.rowCount !== 1) throw new ConcurrencyConflict("customer", customer.id, expectedVersion);
    return res.rows[0]!.version;
  }

  async remove(id: string, expectedVersion: number): Promise<void> {
    const res = await this.db.query("DELETE FROM customers WHERE id = $1 AND version = $2", [id, expectedVersion]);
    if (res.rowCount !== 1) throw new ConcurrencyConflict("customer", id, expectedVersion);
  }
}
```

HTTP 层在请求之间携带版本：

```typescript
// customer-routes.ts
import { ConcurrencyConflict, CustomerRepository } from "./customer-repository.js";

const etag = (version: number) => `"${version}"`;
const parseEtag = (header: string | null): number | undefined => {
  const match = header?.match(/^"(\d+)"$/);
  return match ? Number(match[1]) : undefined;
};

export function customerRoutes(repo: CustomerRepository) {
  return {
    async get(id: string): Promise<Response> {
      const customer = await repo.find(id);
      if (!customer) return new Response(null, { status: 404 });
      const { version, ...body } = customer;
      return Response.json(body, { headers: { ETag: etag(version) } });
    },

    async put(id: string, req: Request): Promise<Response> {
      const expected = parseEtag(req.headers.get("If-Match"));
      if (expected === undefined) {
        // RFC 6585: require a precondition so clients cannot skip the check
        return new Response("If-Match header required", { status: 428 });
      }
      const input = (await req.json()) as { name: string; email: string; shippingAddress: string };
      try {
        const newVersion = await repo.update({ id, ...input }, expected);
        return new Response(null, { status: 204, headers: { ETag: etag(newVersion) } });
      } catch (err) {
        if (err instanceof ConcurrencyConflict) {
          const current = await repo.find(id);
          if (!current) return new Response(null, { status: 404 });
          const { version, ...body } = current;
          // Give the client the current state so it can show a merge view.
          return Response.json({ error: "conflict", current: body }, { status: 412, headers: { ETag: etag(version) } });
        }
        throw err;
      }
    },
  };
}
```

一个通过只重新应用用户实际改动过的字段来处理冲突的客户端：

```typescript
// admin-client.ts
type Editable = { name: string; email: string; shippingAddress: string };

export async function saveCustomerEdits(
  baseUrl: string,
  id: string,
  original: Editable,
  edited: Editable,
  etag: string,
): Promise<"saved" | "needs-review"> {
  const changed = (Object.keys(edited) as (keyof Editable)[]).filter((k) => edited[k] !== original[k]);

  const put = (body: Editable, tag: string) =>
    fetch(`${baseUrl}/customers/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "If-Match": tag },
      body: JSON.stringify(body),
    });

  const first = await put(edited, etag);
  if (first.ok) return "saved";
  if (first.status !== 412) throw new Error(`save failed: ${first.status}`);

  const { current } = (await first.json()) as { current: Editable };
  const theirChanges = (Object.keys(current) as (keyof Editable)[]).filter((k) => current[k] !== original[k]);
  if (changed.some((k) => theirChanges.includes(k))) return "needs-review"; // same field edited twice

  const merged = { ...current };
  for (const k of changed) merged[k] = edited[k];
  const second = await put(merged, first.headers.get("ETag")!);
  return second.ok ? "saved" : "needs-review";
}
```

在客服人员的故事中，Bob 的保存以 412 失败，他的客户端发现 Alice 只修改了 `shippingAddress`，而他只修改了 `name`，于是它在她的地址之上重新提交了他的姓名修正。如果两人都编辑了地址，客户端就会请 Bob 进行审阅。

## 何时使用

- 业务事务跨越好几个请求或用户的思考时间，而会话之间的冲突并不常见。
- 你需要在不在请求之间持有锁的情况下防止丢失更新。
- 数据通过无状态的 API 进行编辑，在那里一个 `ETag` 或一个版本字段很自然地契合。
- 冲突可以被低成本地解决：通过重新加载、合并或自动重试。
- 你想要一种不会因为一个崩溃的客户端或一个被遗弃的浏览器标签页而悬而未决的锁。

## 何时不使用

- 冲突频繁，而一次失败的提交所丢失的工作代价高昂（一份冗长的核保表单、一份复杂的日程）。使用[悲观离线锁](../悲观离线锁/)，让用户在开始之前就能知道。
- 整个修改发生在一个短的数据库事务之内。数据库隔离和行锁已经处理了它。
- 操作是一次可交换的更新，例如递增一个计数器或向一个日志追加内容。一个原子的 `UPDATE ... SET stock = stock - 1` 可以完全避免冲突。
- 好几条记录必须作为一个单元一起检查；按记录的版本会变得很繁琐。在这一组上加一个[粗粒度锁](../粗粒度锁/)。
- 你无法修改模式或 API 来携带一个版本，并且没有任何字段会在每一次更新时可靠地发生变化。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在请求之间不持有任何锁；所有人都可以读取和编辑。 | 冲突被检测出来得晚，可能是在用户做了大量工作之后。 |
| 不会死锁，也不会留下陈旧的锁。 | 每一次更新和删除都必须包含版本检查，否则保护就会有漏洞。 |
| 廉价：一个额外的列和一个 `WHERE` 子句。 | 检测不一致的读取需要额外的功夫。 |
| 通过 `ETag` 和 `If-Match` 很好地契合无状态的 HTTP。 | 在激烈的争用下，用户会反复失败并重试。 |
| 随读者数量以及应用服务器集群而扩展。 | 冲突解决的用户体验（合并、重新加载）需要进行设计。 |

核心矛盾在于活性与失败的代价之间。乐观锁让系统保持完全可用，从不让任何人等待，代价是在事后告诉某人，他们的工作无法按原样保存。当冲突罕见并且解决起来成本低廉时，这笔交易是极好的，这就是为什么它在大多数框架中是默认的做法。当冲突常见或令人痛苦时，迟到的失败就会变成一个可用性问题，而悲观锁那更早、更直白的“有其他人正在编辑这个”就成了更友善的回答。

## 实现要点

- **偏爱整数版本。** 时间戳在粗糙的时钟分辨率下可能会发生碰撞，并且依赖于各台服务器的时钟保持一致。计数器是精确的。
- **删除也要检查。** 一次没有版本检查的删除可能会移除一条刚刚被别人更新过的记录。
- **让检查不可能被遗忘。** 把它放在映射器的一个[层超类型](../层超类型/)中，或者让框架作为一个[隐式锁](../隐式锁/)来完成它。散落在各处的手写更新，正是丢失更新卷土重来的地方。
- **让版本与用户所看到的数据待在一起。** 永远不要在保存时重新读取版本；那会让整个检查失去意义。
- **记录是谁修改了它。** 存储 `modified_by` 和 `modified_at` 让冲突消息可以说“Alice 在 10:03 修改了这个”，用户会发现这容易处理得多。
- **不一致的读取。** 如果一个决定依赖于你只读取了的记录（一份用于给订单报价的价格表），就在提交事务中重新检查它们的版本，或者用一个[粗粒度锁](../粗粒度锁/)给这一组一个共享的版本。
- **使用工作单元。** 一个[工作单元](../工作单元/)可以在提交时运行每一项版本检查，并在任何一项失败时原子性地让整个业务事务失败。
- **测试。** 编写一个测试，它加载同一条记录两次，保存第一个副本，然后断言保存第二个副本会引发一个冲突。这是你所能编写的、能捕获一个真实的数据丢失缺陷的最廉价的测试。

## 已知应用

- Jakarta Persistence（JPA）和 Hibernate：一个 `@Version` 属性让每一次更新和删除都经过版本检查，并在发生冲突时引发 `OptimisticLockException`。
- Entity Framework Core：当一次更新没有影响任何数据行时，并发令牌和行版本会抛出 `DbUpdateConcurrencyException`。
- Ruby on Rails：一个 `lock_version` 列会开启乐观锁，引发 `ActiveRecord::StaleObjectError`。
- Kubernetes：每一个对象都有一个 `resourceVersion`，而带有一个陈旧版本的更新会以冲突为由被拒绝。
- Azure Cosmos DB 和许多 HTTP API：用 `ETag` 加 `If-Match` 进行条件写入。
- Amazon DynamoDB：条件写入，以及 Java 映射器中的 `@DynamoDBVersionAttribute` 注解。

## 相关模式

- [悲观离线锁](../悲观离线锁/)：预先防止冲突，而不是在提交时检测它们；在冲突频繁或代价高昂的地方使用它。
- [粗粒度锁](../粗粒度锁/)：为一组相关对象使用一个共享的版本，使检查这一组只需一次检查。
- [隐式锁](../隐式锁/)：让框架自动应用版本检查，使开发者无法忘记。
- [工作单元](../工作单元/)：在提交时运行每一项版本检查的自然场所。
- [条件请求](../条件请求/)：同一检查的 HTTP 形式，使用 `ETag` 和 `If-Match`。
- [数据映射器](../数据映射器/)：带有版本检查的 SQL 通常所在的地方。
- [层超类型](../层超类型/)：版本字段和检查的一个共同基类。
- [记录集](../记录集/)：保留原始值，这可以在保存时驱动版本检查。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。第 5 章“Concurrency”以及第 16 章“Offline Concurrency Patterns”，David Rice 和 Fowler 在其中描述了乐观离线锁。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Optimistic Offline Lock”，Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/optimisticOfflineLock.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年。第 7 章讨论了丢失更新和比较并设置。
- R. Fielding、M. Nottingham 和 J. Reschke（编），RFC 9110，“HTTP Semantics”，2022 年，第 13 节，“Conditional Requests”。<https://www.rfc-editor.org/rfc/rfc9110#name-conditional-requests>
- M. Nottingham 和 R. Fielding，RFC 6585，“Additional HTTP Status Codes”，2012 年，其中定义了 428 Precondition Required。<https://www.rfc-editor.org/rfc/rfc6585>
- Microsoft，“Handling Concurrency Conflicts”，Entity Framework Core 文档。<https://learn.microsoft.com/en-us/ef/core/saving/concurrency>
- Ruby on Rails API，“ActiveRecord::Locking::Optimistic”。<https://api.rubyonrails.org/classes/ActiveRecord/Locking/Optimistic.html>
- Kubernetes 文档，“Kubernetes API Concepts”，关于资源版本和冲突。<https://kubernetes.io/docs/reference/using-api/api-concepts/>
- H. T. Kung 和 John T. Robinson，“On Optimistic Methods for Concurrency Control”，*ACM Transactions on Database Systems* 6(2)，1981 年。乐观并发控制的起源。
- Wikipedia，“Optimistic concurrency control”。<https://en.wikipedia.org/wiki/Optimistic_concurrency_control>
