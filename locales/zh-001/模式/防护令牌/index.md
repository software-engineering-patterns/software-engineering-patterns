---
title: 防护令牌
slug: 防护令牌
category: distributed-systems
kind: pattern
summary: 在每一次锁或租约授予时签发一个单调递增的编号，并让被保护的资源拒绝任何携带着一个低于它已经见过的编号的请求。
aliases:
  - 防护编号
  - 锁定序器
  - Fencing Number
  - Lock Sequencer
tags:
  - coordination
  - leases
  - split-brain
  - safety
related:
  - 分布式锁
  - 租约
  - 代时钟
  - 领导者选举
  - 乐观并发控制
  - 主从复制
  - 幂等接收者
---
# 防护令牌

## 概要

防护令牌是一个由锁服务随每一个锁或租约分发的编号，它每一次都会增加。持有者在对被保护资源的每一次写入中都发送这个令牌，而资源会记住它已经接受过的最高令牌，并拒绝任何更旧的令牌。一个在不知情的情况下失去了它的锁的进程，因为它暂停了或者被分区了，就这样被“隔离在外”，无法损坏数据。

## 别名

防护编号（Fencing number）。Google 的 Chubby 把与之相当的东西称为“定序器”（sequencer）。共识协议和 Joshi 的[代时钟](../代时钟/)以纪元、任期或代的名义使用了同样的思想。

## 意图

通过把最终的检查从无法知道自己被暂停过的客户端，转移到能够看到每一次写入的资源上，让互斥即使在锁持有者可能停滞、失去它们的租约、并在毫无察觉的情况下恢复时也是安全的。

## 问题

一家支付公司运行着一个结算导出器：一个每小时持有一次[分布式锁](../分布式锁/)、并把这一个小时的结算文件写入一个共享存储的进程，银行从那个存储中收取它。为了冗余，有两个实例在运行；锁确保只有一个实例进行写入。

有一天，实例 A 获取了一个带有 30 秒租约的锁，并开始写入。在写入过程中，它的运行时执行了一次长时间的[垃圾回收](https://en.wikipedia.org/wiki/Tracing_garbage_collection)停顿，它的虚拟机被实时迁移，它冻结了 40 秒。租约到期了。实例 B 获取了锁，写入了一个完整的、正确的文件，并完成了工作。然后 A 醒来了。从 A 的角度看，没有任何时间流逝；它仍然“持有”这个锁，于是它把它写了一半的、现在已经陈旧的结算行写在了 B 的文件之上。银行收取了一个损坏的文件。

A 在写入之前检查了锁，并且它按计划续约了它的租约。这些都没有帮助，因为停顿发生在检查与写入之间。任何数量的客户端检查都无法关闭那个窗口：一个进程无法在它被暂停的那一刻检测到它自己的停顿。这就是 Martin Kleppmann 在他 2016 年对分布式加锁的分析中所强调的那个缺口。

## 背景与制约因素

- **进程会毫无征兆地暂停。** 垃圾回收、虚拟机挂起、交换以及被阻塞的 I/O 可能会让一个进程停止好几秒甚至好几分钟。
- **网络会延迟消息。** 一次在租约到期之前发送的写入，可能会在租约到期之后才到达。
- **租约必须到期。** 没有到期，一个崩溃的持有者会永远阻塞所有人；有了到期，两个进程可能都相信自己持有锁。
- **只有资源才能看到真相。** 存储系统按照它应用写入的顺序看到写入，而不管每一个客户端相信什么。
- **资源的能力各不相同。** 有些资源可以存储并比较一个令牌；有些第三方 API 则不能。
- **令牌必须是全序的。** 资源需要在不查询锁服务的情况下判定“更新还是更旧”。

## 解决方案

让锁服务给每一次授予附加一个单调递增的编号。每一次成功的获取都会得到一个比那个锁之前的任何获取都更高的编号。基于共识的锁服务已经拥有这样的编号：ZooKeeper 的事务 ID（zxid）或一个 znode 的版本、etcd 的修订、一个 Raft 任期、一个数据库序列。

客户端在对被保护资源的每一个请求中都包含它的令牌。资源为每一个被保护的对象保存它已经接受过的最高令牌。只有当请求的令牌大于或等于那个存储的值时，它才会应用这个请求，并在此过程中更新存储的值，否则它就拒绝这个请求。检查和写入必须是一个原子的步骤，通常是一次条件更新。

现在重演这个问题。A 获取了令牌 33。B 之后获取了令牌 34，并用它进行写入；存储记录了 34。A 醒来并用令牌 33 进行写入。存储看到 33 < 34，于是拒绝了这次写入。A 得知它已经失去了锁，并停止下来。B 的文件完好无损。

参与者有：

- **令牌签发者**：锁或租约服务；保证每一个锁的令牌都严格递增。
- **客户端**：获取锁，收到令牌，并在每一次写入时发送它。
- **被保护的资源**：为每一个对象存储见过的最高令牌，并原子地拒绝更旧的令牌。
- **令牌**：一个整数，或者一个诸如（任期，序列）之类的元组，带有一个全序。

## 结构

```mermaid
sequenceDiagram
    participant A as Exporter A
    participant L as Lock service
    participant B as Exporter B
    participant S as Settlement store
    A->>L: acquire lock
    L-->>A: granted, token 33
    Note over A: long pause, lease expires
    B->>L: acquire lock
    L-->>B: granted, token 34
    B->>S: write file, token 34
    S-->>B: ok (highest = 34)
    A->>S: write file, token 33
    S-->>A: rejected, 33 < 34
```

锁服务是唯一签发令牌的一方，并且它只会增加令牌。存储是唯一强制执行令牌的一方。两者都不依赖于时钟，也都不需要知道 A 是被暂停了、被分区了还是仅仅很慢：一旦一个更新的令牌被使用过，一个更旧的令牌总是会被拒绝。

## 示例

下面的 TypeScript 让 PostgreSQL 同时扮演两个角色，这对许多团队来说是现实的：一张带有一个序列的 `locks` 表签发令牌，而 `settlement_files` 表强制执行它们。同样的结构也适用于把 etcd 修订或 ZooKeeper zxid 作为令牌，以及任何支持条件写入的存储。

```typescript
export interface SqlClient {
  query<Row>(sql: string, params?: unknown[]): Promise<Row[]>;
}

export interface Grant { name: string; owner: string; token: bigint }

export class StaleTokenError extends Error {
  constructor(public readonly fileId: string, public readonly token: bigint) {
    super(`write to ${fileId} rejected: token ${token} is older than the latest accepted`);
    this.name = "StaleTokenError";
  }
}

// Schema:
//   CREATE SEQUENCE lock_tokens;
//   CREATE TABLE locks (name text PRIMARY KEY, owner text NOT NULL, token bigint NOT NULL, expires_at timestamptz NOT NULL);
//   CREATE TABLE settlement_files (id text PRIMARY KEY, body text NOT NULL, fencing_token bigint NOT NULL);

export class LeaseLockService {
  constructor(private readonly db: SqlClient) {}

  /** Grants the lock with a fresh, strictly higher token, or returns undefined if it is held. */
  async acquire(name: string, ttlMs: number): Promise<Grant | undefined> {
    const owner = crypto.randomUUID();
    const rows = await this.db.query<{ token: string }>(
      `INSERT INTO locks (name, owner, token, expires_at)
       VALUES ($1, $2, nextval('lock_tokens'), now() + $3 * interval '1 millisecond')
       ON CONFLICT (name) DO UPDATE
         SET owner = EXCLUDED.owner, token = EXCLUDED.token, expires_at = EXCLUDED.expires_at
         WHERE locks.expires_at < now()
       RETURNING token::text AS token`,
      [name, owner, ttlMs],
    );
    return rows[0] ? { name, owner, token: BigInt(rows[0].token) } : undefined;
  }
}

export class SettlementStore {
  constructor(private readonly db: SqlClient) {}

  /** Writes only if no newer token has already written this file. */
  async writeFile(fileId: string, body: string, token: bigint): Promise<void> {
    const rows = await this.db.query<{ id: string }>(
      `INSERT INTO settlement_files (id, body, fencing_token)
       VALUES ($1, $2, $3)
       ON CONFLICT (id) DO UPDATE
         SET body = EXCLUDED.body, fencing_token = EXCLUDED.fencing_token
         WHERE settlement_files.fencing_token <= EXCLUDED.fencing_token
       RETURNING id`,
      [fileId, body, token.toString()],
    );
    if (rows.length === 0) throw new StaleTokenError(fileId, token);
  }
}
```

导出器获取一次授予，并在每一次写入时传递它的令牌。如果写入被拒绝，导出器就可以确定其他人持有一个更新的锁，并停止下来。

```typescript
declare const db: SqlClient;
declare function buildSettlementFile(hour: string): Promise<string>;

const lockService = new LeaseLockService(db);
const store = new SettlementStore(db);

export async function exportSettlement(hour: string): Promise<"written" | "skipped" | "fenced"> {
  const grant = await lockService.acquire(`settlement:${hour}`, 30_000);
  if (!grant) return "skipped";

  const body = await buildSettlementFile(hour); // may take a while; we might pause here

  try {
    await store.writeFile(`settlement-${hour}`, body, grant.token);
    return "written";
  } catch (error) {
    if (error instanceof StaleTokenError) {
      console.warn(`exporter fenced off for ${hour}: a newer holder has written`);
      return "fenced";
    }
    throw error;
  }
}
```

存储使用 `<=` 而不是 `<`，使一个持有者可以用它自己的令牌多次写入同一个文件，例如分块写入或者在重试时。因为比较和更新发生在一条语句之中，所以在检查与写入之间没有窗口，而这恰恰是破坏了只有锁的设计的那个窗口。

## 何时使用

- 一个[分布式锁](../分布式锁/)或[租约](../租约/)保护着那些损坏是不可接受的数据，而不仅仅是重复的工作。
- 在[主从复制](../主从复制/)中的故障转移之后，阻止一个被废黜的主节点接受或传送写入。
- 一个通过[领导者选举](../领导者选举/)选出的领导者向共享存储写入，而一个旧的领导者可能仍在运行。
- 被保护的资源在你的控制之下，并且可以存储一个编号并原子地比较它。
- 写入者可能会暂停不可预测的时长：带垃圾回收的运行时、虚拟机、繁忙主机上的容器。

## 何时不使用

- 锁只是防止重复的工作，而工作是幂等的。转而让操作成为一个[幂等接收者](../幂等接收者/)，并省去令牌的管道工作。
- 资源无法检查令牌，例如一个你无法控制的第三方 API。防护在那里帮不上忙；你需要幂等键、对账或者一种不同的设计。
- 一个单一的数据库已经让写入者串行化了。带有一个版本列的[乐观并发控制](../乐观并发控制/)无需一个单独的锁服务就能为每一行提供同样的保护。
- 令牌签发者本身是不安全的。来自一个可能把同一个锁授予两次的锁服务（例如一个带有异步故障转移的单一节点）的令牌，并不保证会递增。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 让基于锁的互斥在存在停顿和延迟的情况下变得安全 | 每一个被保护的资源都必须存储并检查令牌 |
| 不需要同步的时钟 | 无法保护你控制范围之外的资源 |
| 在资源处进行简单的本地检查 | 需要一个签发严格递增编号的锁服务 |
| 陈旧的持有者会确定地得知它们失去了锁 | 令牌必须流经客户端与存储之间的每一层 |
| 同样的机制在领导者故障转移之后保护数据 | 陈旧的持有者在被拒绝之前所做的工作被浪费了 |

核心矛盾在于安全性存在于哪里。一个锁是一个客户端的承诺：“我相信我持有它”。一个防护令牌把那个承诺变成了一次服务器端的检查：“我只接受最新的持有者”。这种转变正是让它变得正确的原因，也正是让它具有侵入性的原因，因为被保护路径中的每一个资源都必须参与其中。在实践中，这意味着把防护应用于那少数几个一次陈旧写入就是一场灾难的资源，而对其余的资源依赖幂等性。

## 实现要点

- **使用锁服务自己的计数器。** etcd 中锁键的修订、ZooKeeper 的 zxid 或 znode 版本，以及一个 Raft 任期，已经在共识之下单调递增了。不要从一个挂钟生成令牌。
- **按锁划定令牌的范围。** 在不相关的锁之间比较令牌是没有意义的；为每一个被保护的对象存储见过的最高令牌。
- **让检查并写入是原子的。** 先单独读取存储的令牌再进行写入，会重新引入竞争。
- **让令牌贯穿每一跳。** 如果客户端通过一个队列或另一个服务进行写入，令牌必须随消息一起传递，并在最终的存储处被检查。
- **与到期处理结合起来。** 客户端仍然应当在续约失败时停止工作；防护是安全网，而不是良好行为的替代品。
- **针对副本的防护。** 在故障转移中，新主节点的任期或纪元充当令牌，而副本或存储节点会拒绝来自更旧任期的写入。这正是[代时钟](../代时钟/)所描述的。
- **用注入的停顿进行测试。** 冻结一个客户端（例如用 SIGSTOP），让它的租约到期，恢复它，并断言存储会拒绝它的写入。

## 已知应用

- Google 的 Chubby 锁服务签发定序器，客户端把它们传递给服务器，服务器在采取行动之前检查它们。
- 正如 Kleppmann 所描述的，Apache ZooKeeper 的 zxid 和 znode 版本常常被用作防护令牌。
- etcd 修订充当它的租约和锁的防护令牌。
- HDFS NameNode 高可用的 Quorum Journal Manager 使用纪元编号，使日志节点拒绝来自前一个活跃 NameNode 的写入。
- Apache Kafka 使用控制器纪元和领导者纪元来拒绝来自陈旧的控制器和分区领导者的请求。

## 相关模式

- [分布式锁](../分布式锁/)：在正常条件下提供互斥；防护让它在停顿和延迟之下变得安全。
- [租约](../租约/)：一种有时间限制的授予，它的到期制造了防护所要关闭的缺口。
- [代时钟](../代时钟/)：集群层面的等价物，一个标记每一个新领导者的单调递增的纪元。
- [领导者选举](../领导者选举/)：一个新领导者的任期充当它的防护令牌。
- [乐观并发控制](../乐观并发控制/)：一次每条记录的版本检查；机制类似，但它检测的是任何并发的变更，而不是对锁持有者进行排序。
- [主从复制](../主从复制/)：在故障转移之后使用防护来阻止一个被废黜的主节点。
- [幂等接收者](../幂等接收者/)：当重复执行无害时更廉价的替代方案。

## 参考文献与延伸阅读

- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，第 8 章“The Trouble with Distributed Systems”，“The Truth Is Defined by the Majority”一节。<https://dataintensive.net/>
- Martin Kleppmann，“How to do distributed locking”，2016 年。<https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html>
- Mike Burrows，“The Chubby lock service for loosely-coupled distributed systems”，7th USENIX Symposium on Operating Systems Design and Implementation（OSDI），2006 年。<https://www.usenix.org/legacy/event/osdi06/tech/burrows.html>
- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年；“Generation Clock”模式可以在 martinfowler.com 上在线阅读。<https://martinfowler.com/articles/patterns-of-distributed-systems/generation.html>
- Unmesh Joshi，“Lease”，Patterns of Distributed Systems，martinfowler.com。<https://martinfowler.com/articles/patterns-of-distributed-systems/time-bound-lease.html>
- Salvatore Sanfilippo，“Is Redlock safe?”，antirez.com，2016 年。关于一个锁服务需要多少防护的反方观点。<http://antirez.com/news/101>
- etcd，“API reference: concurrency”，etcd 文档。<https://etcd.io/docs/v3.5/dev-guide/api_concurrency_reference_v3/>
- Wikipedia，“Fencing (computing)”。<https://en.wikipedia.org/wiki/Fencing_(computing)>
