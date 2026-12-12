---
title: 悲观离线锁
slug: 悲观离线锁
category: enterprise-application
kind: pattern
summary: 在一个长时间运行的业务事务中，通过让一个会话在开始编辑之前先获取数据上的一把锁来防止冲突，使同一时间只有一个会话可以处理这些数据。
aliases:
  - 签出锁
  - 编辑锁
  - Check-out Lock
  - Edit Lock
tags:
  - concurrency
  - transactions
  - persistence
  - locking
related:
  - 乐观离线锁
  - 粗粒度锁
  - 隐式锁
  - 租约
  - 分布式锁
  - 读写锁
  - 服务器会话状态
  - 防护令牌
---
# 悲观离线锁

## 概要

悲观离线锁让一个业务事务在加载它打算修改的数据之前先认领这些数据。锁被记录在一个由应用程序管理的锁表中，它在请求之间持续存在，所以一个打开某条记录进行编辑的用户会一直持有它，直到他们保存、取消或锁超时。任何其他试图编辑它的人都会被立即拒绝，在他们投入任何精力之前，而不是在保存时才发现冲突。

## 别名

签出锁、编辑锁。它是数据库[记录锁定](https://en.wikipedia.org/wiki/Record_locking)的离线对应物，而后者只能持续一个系统事务。

## 意图

通过同一时间只允许一个业务事务访问数据，来防止跨越许多请求的并发业务事务之间的冲突，使任何会话都不会做它将无法提交的工作。

## 问题

一家保险公司的理赔员在一个 Web 应用程序中处理损失理赔。审核一份理赔需要 30 到 90 分钟：理赔员阅读警方报告，查看照片，为维修录入逐项的估价，应用保单限额，最后批准一笔赔付。在一场冰雹之后的繁忙日子里，理赔会被频繁地重新分配，而两位理赔员有时会打开同一份理赔。

团队最初使用的是[乐观离线锁](../乐观离线锁/)。它按照设计工作：当第二位理赔员保存时，版本检查失败，保存被拒绝。但是“按照设计”意味着一位理赔员丢失了一个小时的详细估价，不得不从另一位理赔员的版本重新开始。在第三次投诉之后，理赔经理提出了那个显而易见的要求：“如果有其他人正在处理一份理赔，在我打开它时就告诉我，而不是在我试图保存时。”

数据库锁无法提供这一点。一个 `SELECT ... FOR UPDATE` 锁只能存活到数据库事务结束，而你无法在某人看照片的一个小时里一直保持一个事务打开。这把锁必须由应用程序在请求之间记住。

## 背景与制约因素

- **冲突很可能发生或者代价高昂。** 丢失的工作会耗费真实的时间或金钱，所以迟到的冲突检测是不可接受的。
- **业务事务很长。** 它们跨越许多请求以及大量的人工思考时间。
- **数据库事务必须保持短暂。** 连接和数据库锁无法在请求之间持有。
- **活性会受到损害。** 你持有的每一把锁都会阻塞其他人；一把被遗忘的锁会无限期地阻塞他们。
- **会话会消失。** 浏览器会关闭，笔记本电脑会休眠，服务器会重启，而没有人会调用“释放”。
- **锁必须被共享。** 在一个集群中，每一台应用服务器都需要看到同样的锁。

## 解决方案

引入一个锁管理器，它记录哪个会话拥有哪个可加锁的条目，存储在每一台应用服务器都能看到的地方，通常是同一个数据库中的一个数据表。在一个业务事务加载它打算编辑的数据之前，它向锁管理器请求一把锁。如果锁是空闲的，管理器会记录所有者，业务事务继续进行。如果另一个会话持有它，请求会立即失败，并给出一条清晰的消息（“理赔 81723 自 14:05 起正在由 Priya 编辑”）。当业务事务提交或被放弃时，它会释放它的锁。

PoEAA 描述了三种锁类型。一个**排他写锁**只在编辑时需要；任何人仍然可以读取。一个**排他读锁**甚至在读取时也需要，用于看到陈旧数据本身就有害的场合。一个**读写锁**允许许多并发的读者或一个写者，就像一个[读写锁](../读写锁/)那样。大多数应用程序选择排他写锁：它是仍然能防止工作丢失的、最简单并且限制最少的一种。

Fowler 还强调了协议：在加载数据之前获取锁（否则你可能会加载一个即将改变的版本），决定你要锁定什么（通常是一个 ID，或者通过[粗粒度锁](../粗粒度锁/)锁定一组），并决定何时释放锁。因为会话会消失，锁需要一个超时，而这在实践中把每一把锁都变成了一份[租约](../租约/)。

参与者：

- **可加锁的条目**：被保护的东西，由类型和 ID 来标识。
- **锁管理器**：获取、检查、续期和释放锁；唯一接触锁表的代码。
- **锁表**：所有者、条目和到期时间的共享存储。
- **业务事务**：在加载数据之前获取锁，并在完成时释放它们。
- **所有者身份**：一个会话 ID 或用户 ID，它把锁与持有它们的业务事务联系在一起。

## 结构

```mermaid
sequenceDiagram
    participant P as Priya
    participant M as Marco
    participant App as Claims service
    participant LM as Lock manager
    participant DB as Database
    P->>App: open claim 81723 for editing
    App->>LM: acquire(claim:81723, session P)
    LM->>DB: INSERT lock row (expires 14:35)
    LM-->>App: granted
    App-->>P: claim loaded for editing
    M->>App: open claim 81723 for editing
    App->>LM: acquire(claim:81723, session M)
    LM->>DB: INSERT conflicts, holder is P
    LM-->>App: denied (held by Priya)
    App-->>M: read-only view, "Priya is editing"
    P->>App: approve payout
    App->>DB: save claim (checks Priya still holds lock)
    App->>LM: release(claim:81723, session P)
```

Marco 在打开理赔的那一刻就发现了，而不是一个小时之后。Priya 的保存在写入之前会验证她的锁仍然有效（它可能在她去吃午饭时就已经过期了）。

## 示例

一个由 PostgreSQL 支撑的锁管理器，在可加锁的条目上使用一个主键，使获取一把锁成为一条单一的原子语句。锁会过期，而一个活跃的会话会用一个心跳来为它的锁续期。

```sql
CREATE TABLE edit_locks (
  item_type   text        NOT NULL,
  item_id     text        NOT NULL,
  owner_id    text        NOT NULL,
  owner_name  text        NOT NULL,
  acquired_at timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  PRIMARY KEY (item_type, item_id)
);
```

```typescript
// lock-manager.ts
export interface Db {
  query<R = unknown>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}

export interface LockHolder {
  ownerId: string;
  ownerName: string;
  acquiredAt: Date;
  expiresAt: Date;
}

export class LockUnavailable extends Error {
  constructor(readonly itemType: string, readonly itemId: string, readonly holder: LockHolder) {
    super(`${itemType} ${itemId} is being edited by ${holder.ownerName} since ${holder.acquiredAt.toISOString()}`);
  }
}

export class LockLost extends Error {}

export class PessimisticLockManager {
  constructor(private readonly db: Db, private readonly ttlMs = 30 * 60_000) {}

  /** Acquires or renews an exclusive write lock. Idempotent for the same owner. */
  async acquire(itemType: string, itemId: string, ownerId: string, ownerName: string): Promise<void> {
    const expires = new Date(Date.now() + this.ttlMs);
    // Take the lock if it is free, expired, or already ours; otherwise leave it alone.
    const res = await this.db.query(
      `INSERT INTO edit_locks (item_type, item_id, owner_id, owner_name, expires_at)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (item_type, item_id) DO UPDATE
          SET owner_id = EXCLUDED.owner_id, owner_name = EXCLUDED.owner_name,
              acquired_at = CASE WHEN edit_locks.owner_id = EXCLUDED.owner_id
                                 THEN edit_locks.acquired_at ELSE now() END,
              expires_at = EXCLUDED.expires_at
        WHERE edit_locks.owner_id = EXCLUDED.owner_id OR edit_locks.expires_at < now()`,
      [itemType, itemId, ownerId, ownerName, expires],
    );
    if (res.rowCount === 1) return;

    const holder = await this.holder(itemType, itemId);
    if (!holder) return this.acquire(itemType, itemId, ownerId, ownerName); // released in between; try again
    throw new LockUnavailable(itemType, itemId, holder);
  }

  /** Throws unless `ownerId` holds a live lock. Call inside the commit transaction. */
  async assertHeld(itemType: string, itemId: string, ownerId: string): Promise<void> {
    const res = await this.db.query(
      `SELECT 1 FROM edit_locks
        WHERE item_type = $1 AND item_id = $2 AND owner_id = $3 AND expires_at > now()
        FOR UPDATE`,
      [itemType, itemId, ownerId],
    );
    if (res.rowCount !== 1) throw new LockLost(`lock on ${itemType} ${itemId} expired or was taken over`);
  }

  async release(itemType: string, itemId: string, ownerId: string): Promise<void> {
    await this.db.query("DELETE FROM edit_locks WHERE item_type = $1 AND item_id = $2 AND owner_id = $3", [
      itemType,
      itemId,
      ownerId,
    ]);
  }

  async releaseAll(ownerId: string): Promise<void> {
    await this.db.query("DELETE FROM edit_locks WHERE owner_id = $1", [ownerId]);
  }

  async holder(itemType: string, itemId: string): Promise<LockHolder | undefined> {
    const { rows } = await this.db.query<LockHolder>(
      `SELECT owner_id AS "ownerId", owner_name AS "ownerName", acquired_at AS "acquiredAt", expires_at AS "expiresAt"
         FROM edit_locks WHERE item_type = $1 AND item_id = $2 AND expires_at > now()`,
      [itemType, itemId],
    );
    return rows[0];
  }
}
```

理赔服务遵循这个协议：先加锁，再加载；在提交事务中再次检查锁；之后释放。

```typescript
// claim-editing-service.ts
import { LockUnavailable, PessimisticLockManager, Db } from "./lock-manager.js";

export interface Claim { id: string; status: "open" | "approved"; estimateCents: number; notes: string }
export interface User { id: string; name: string; sessionId: string }

export class ClaimEditingService {
  constructor(private readonly db: Db, private readonly locks: PessimisticLockManager) {}

  async openForEdit(claimId: string, user: User): Promise<{ claim: Claim; editable: boolean; lockedBy?: string }> {
    let editable = true;
    let lockedBy: string | undefined;
    try {
      await this.locks.acquire("claim", claimId, user.sessionId, user.name);
    } catch (err) {
      if (!(err instanceof LockUnavailable)) throw err;
      editable = false;
      lockedBy = err.holder.ownerName;
    }
    // Load after acquiring, so we never edit a copy that someone else is about to change.
    const { rows } = await this.db.query<Claim>(
      `SELECT id, status, estimate_cents AS "estimateCents", notes FROM claims WHERE id = $1`,
      [claimId],
    );
    if (!rows[0]) throw new Error(`claim ${claimId} not found`);
    return { claim: rows[0], editable, lockedBy };
  }

  /** Called every few minutes by the editing page while it stays open. */
  async heartbeat(claimId: string, user: User): Promise<void> {
    await this.locks.acquire("claim", claimId, user.sessionId, user.name);
  }

  async approve(claimId: string, estimateCents: number, notes: string, user: User): Promise<void> {
    await this.db.query("BEGIN");
    try {
      await this.locks.assertHeld("claim", claimId, user.sessionId);
      await this.db.query(
        "UPDATE claims SET status = 'approved', estimate_cents = $1, notes = $2, approved_by = $3 WHERE id = $4",
        [estimateCents, notes, user.id, claimId],
      );
      await this.db.query("COMMIT");
    } catch (err) {
      await this.db.query("ROLLBACK");
      throw err;
    }
    await this.locks.release("claim", claimId, user.sessionId);
  }

  async cancel(claimId: string, user: User): Promise<void> {
    await this.locks.release("claim", claimId, user.sessionId);
  }
}
```

把 `releaseAll(sessionId)` 挂接到登出和会话过期上，使一个离开的用户释放他们所持有的一切。超时则覆盖了连这一步都从未运行的情况。

## 何时使用

- 并发会话之间的冲突很频繁，或者一次失败的提交会丢弃大量的工作。
- 业务事务很长，并且由人来驱动：案件处理、文档编辑、理赔理算、日程规划。
- 用户能从知道谁在处理什么中受益，而“正在由某人编辑”这条消息本身就是有用的信息。
- 记录在任何时刻都有一个天然的唯一所有者，就像在工作队列或签出式工作流程中那样。
- 你已经尝试过乐观锁，而冲突正在伤害人们。

## 何时不使用

- 冲突是罕见的。[乐观离线锁](../乐观离线锁/)更简单，不会留下陈旧的锁，也从不阻塞任何人。
- 整个修改可以放进一个短的数据库事务中。改用数据库行锁（`SELECT ... FOR UPDATE`）或隔离。
- 数据是热点数据并被广泛共享，例如一个从许多地方编辑的商品库存水平。悲观锁会让所有人都排在一个编辑者后面串行化。
- 客户端是匿名的、由机器驱动的或不受信任的，所以你无法依靠它们释放锁或者容忍被阻塞。
- 你需要的是基础设施中进程或节点之间的互斥，而不是用户的业务事务之间的互斥。那是一个[分布式锁](../分布式锁/)问题，有着不同的失败模式。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在做任何工作之前就报告冲突。 | 降低了并发性：一个编辑者会阻塞其他所有人。 |
| 没有丢失的工作，也没有合并界面。 | 被放弃的会话会持有锁，直到它们超时。 |
| 清晰的、人类可读的“谁在编辑”信息。 | 需要一个锁表、超时、心跳以及一个管理员覆盖机制。 |
| 很适合冗长而复杂的编辑。 | 必须在提交时检查锁，否则一把超时的锁会让两个写者都进来。 |
| 在基于所有者的工作流程中对用户来说是可预测的。 | 如果会话以不同的顺序锁定多个条目，就可能发生死锁。 |

核心矛盾在于安全性与活性之间。一把悲观锁保证没有人会在一次相互冲突的编辑上浪费精力，而它做到这一点的方式是让人们等待，有时是在等一位带着仍然打开的理赔回了家的同事。每一个实现细节（超时、心跳、主管的“打破锁”按钮）都是一场关于安全性被允许阻碍进展多久的谈判。在丢失的工作是更大代价的地方使用它，并让锁保持在工作流程所允许的最窄范围和最短时间。

## 实现要点

- **先加锁，再加载。** 如果你先加载再加锁，你可能正在编辑在这两步之间发生了变化的数据。Fowler 在这一点上非常坚决。
- **总是设置一个超时。** 一把没有到期时间的锁，就是一张客服电话的门票。把它与来自编辑页面的心跳配对，并把锁当作一份[租约](../租约/)。
- **在提交时验证。** 因为锁可能会过期，提交事务必须检查会话是否仍然持有这把锁，就像 `assertHeld` 所做的那样。再增加一项[乐观离线锁](../乐观离线锁/)的版本检查，是一道廉价的第二道防线。
- **快速失败而不是等待。** 离线锁请求应当被立即拒绝，而不是排队。一个等待一把长达一小时的锁的用户，比一条清晰的消息更糟糕。
- **以固定的顺序加锁。** 如果一个业务事务需要好几把锁，就以一个规范的顺序（先按类型，再按 ID）获取它们，以避免[死锁](https://en.wikipedia.org/wiki/Deadlock_(computer_science))，或者用一个[粗粒度锁](../粗粒度锁/)锁定整个组。
- **把锁存储在数据所在的地方。** 同一个数据库中的一个锁表，让你可以在与数据修改相同的事务中获取并检查锁。一个外部存储（Redis、ZooKeeper）会引入那些[防护令牌](../防护令牌/)正是为了解决而存在的时序问题。
- **提供一个覆盖机制。** 主管需要一种打破锁的方式，并留下审计轨迹。
- **让它自动化。** 开发者会忘记获取锁；框架或应用服务层中的一个[隐式锁](../隐式锁/)消除了这种可能。

## 已知应用

- 诸如 WordPress 之类的内容管理系统会在另一个用户已经在编辑一篇文章时警告你，并提供一个接管选项，其背后是一把除非编辑者持续发送心跳否则就会过期的文章锁。
- 带有排他签出的版本控制系统，例如 Perforce 的排他文件类型和 Subversion 的 `svn lock`，把这个模式应用于文件。
- Microsoft SharePoint 的文档签出会阻止其他人编辑一份文档，直到它被签入。
- 许多案件管理和理赔系统会把一个案件锁定给打开它进行编辑的那位处理人。

## 相关模式

- [乐观离线锁](../乐观离线锁/)：在提交时检测冲突，而不是防止冲突；通常的首选。
- [粗粒度锁](../粗粒度锁/)：用一把锁锁定一组相关的对象，避免了许多把锁以及加锁顺序的问题。
- [隐式锁](../隐式锁/)：让框架获取和释放离线锁，使应用代码无法忘记。
- [租约](../租约/)：有时间限制的授权，防止被放弃的锁永远存在下去。
- [分布式锁](../分布式锁/)：进程之间的互斥，一个有着不同保证的更低层的近亲。
- [读写锁](../读写锁/)：PoEAA 的读写离线锁在内存中的对应物。
- [服务器会话状态](../服务器会话状态/)：拥有锁的会话身份通常所在的地方。
- [防护令牌](../防护令牌/)：当锁位于存储数据的数据库之外时，保护写入。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。第 5 章“Concurrency”以及第 16 章“Offline Concurrency Patterns”，David Rice 在其中描述了悲观离线锁。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Pessimistic Offline Lock”，Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/pessimisticOfflineLock.html>
- Jim Gray 和 Andreas Reuter，*Transaction Processing: Concepts and Techniques*，Morgan Kaufmann，1993 年。关于加锁、锁模式和死锁的标准论述。
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年。第 8 章讲述了租约、锁过期和防护。
- Martin Kleppmann，“How to do distributed locking”，2016 年。<https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html>
- PostgreSQL 文档，“Explicit Locking”，包括行级锁和咨询锁。<https://www.postgresql.org/docs/current/explicit-locking.html>
- Ruby on Rails API，“ActiveRecord::Locking::Pessimistic”，关于悲观锁的数据库事务形式。<https://api.rubyonrails.org/classes/ActiveRecord/Locking/Pessimistic.html>
- Wikipedia，“Record locking”。<https://en.wikipedia.org/wiki/Record_locking>
- Wikipedia，“Lock (computer science)”。<https://en.wikipedia.org/wiki/Lock_(computer_science)>
