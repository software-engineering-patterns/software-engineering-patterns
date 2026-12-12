---
title: 分布式锁
slug: 分布式锁
category: distributed-systems
kind: pattern
summary: 使用一个共享的、具备容错能力的锁服务，使跨越许多台机器的进程中，在任何时候都只有一个进程执行一项给定的工作。
aliases:
  - 分布式互斥锁
  - 集群锁
  - Distributed Mutex
  - Cluster Lock
tags:
  - coordination
  - concurrency
  - mutual-exclusion
  - leases
related:
  - 租约
  - 防护令牌
  - 领导者选举
  - 悲观离线锁
  - 乐观并发控制
  - 心跳
  - 法定人数
---
# 分布式锁

## 概要

分布式锁在不同机器上的进程之间提供[互斥](https://en.wikipedia.org/wiki/Mutual_exclusion)。一个进程在接触一个共享资源之前从一个共享的锁服务获取锁，并在之后释放它。因为持有者可能会崩溃或停滞，所以锁会在一个存活时间之后到期，这意味着它实际上是一个租约，而这时正确性还需要一个[防护令牌](../防护令牌/)。

## 别名

分布式互斥锁（Distributed mutex）、集群锁（cluster lock）。锁服务通常用一个[租约](../租约/)来实现它。

## 意图

确保在任何时候最多只有一个进程执行一个绝不能并发运行的操作，即使这些进程运行在不同的机器上，并且它们之中的任何一个都可能发生故障。

## 问题

一个计费平台为了冗余，在六个相同的工作者实例上运行它的夜间账单作业。每一个工作者在 02:00 醒来，为计费周期已经结束的客户生成账单。在第一个晚上，六个工作者都这样做了：每一位客户都收到了六张账单，他们的卡上被扣了六次费。

一个进程内的互斥锁无济于事，因为这六个工作者不共享任何内存。一个在一个数据库事务中被持有、贯穿整个运行过程的行锁是可行的，直到运行要花四十分钟，而这个事务阻塞了 vacuum、复制以及对那张表的其他每一个写入者。工作者们需要的是一个位于它们所有人之外、它们每一个都能看到、并且在持有它的工作者中途崩溃时不会永远保持锁定的锁。

同样形态的问题无处不在：只应当有一个实例运行一次模式迁移、重建一个缓存、轮换一个凭据，或者处理来自一个共享存储桶的文件。

## 背景与制约因素

- **没有共享内存。** 进程只能通过消息或一个共享存储进行协调。
- **持有者会故障。** 一个进程可能会在持有锁时崩溃，所以锁最终必须释放自己。
- **持有者会停滞。** 一次垃圾回收停顿、一个被换出的页面或者一台冻结的虚拟机，可能会让一个进程停止好几秒钟，而它自己毫无察觉。当它恢复时，它可能相信自己仍然持有一个已经到期的锁。
- **时钟是不可靠的。** 到期依赖于时间，而机器之间的[时钟偏差](https://en.wikipedia.org/wiki/Clock_skew)会破坏朴素的到期逻辑。
- **效率与正确性的对比。** 有时一个锁只是防止重复的工作（令人烦恼但无害）；有时它防止的是损坏（不可接受）。两者需要的强度截然不同。
- **锁服务也会故障。** 一个存储在单一节点上的锁会随之消失，或者在故障转移到一个陈旧的副本之后，可能会被授予两次。

## 解决方案

把锁状态存储在一个共享服务中，并用一次原子的条件写入来获取它：“只有当这个键不存在时，才把它设置为我的唯一拥有者 ID”，并带有一个存活时间（TTL）。持有者完成它的工作，如果工作很长就定期地续期 TTL，并用另一个条件操作释放锁：“只有当这个键仍然持有我的拥有者 ID 时，才删除它”。拥有者 ID 检查可以阻止一个锁已经到期的进程删除其他人的锁。

Martin Kleppmann 的分析区分了两种目的，而你应当知道你是哪一种：

- **效率。** 锁阻止重复的工作。如果它偶尔失效而有两个进程运行，你要付出的是一些被浪费的计算或者一封重复的电子邮件。一个单一的 Redis 节点或一个数据库行通常就足够了。
- **正确性。** 两个并发的持有者会损坏数据或者向一位客户重复扣费。这时你需要一个建立在共识之上的锁服务（ZooKeeper、etcd、Consul 或 Chubby），并且你需要对被保护资源的每一次写入都携带一个由资源进行检查的[防护令牌](../防护令牌/)。一个仅仅基于 TTL 的锁不可能是正确的，因为一个被暂停的持有者无法知道它的租约已经到期了。

参与者有：

- **锁服务**：持有锁状态，强制执行原子的获取和释放，并让被放弃的锁到期。理想情况下通过共识进行复制。
- **锁客户端**：生成一个唯一的拥有者 ID，进行获取、续期和释放。
- **被保护的资源**：被守护的数据库、文件存储或外部 API；为了正确性，它必须校验防护令牌。
- **租约**：限定一个死掉的持有者可以阻塞其他人多长时间的 TTL。

## 结构

```mermaid
sequenceDiagram
    participant W1 as Worker 1
    participant L as Lock service
    participant W2 as Worker 2
    W1->>L: SET lock:invoices owner=w1 NX PX 30000
    L-->>W1: OK
    W2->>L: SET lock:invoices owner=w2 NX PX 30000
    L-->>W2: nil (held)
    loop every 10 s while working
        W1->>L: extend if owner=w1
    end
    W1->>L: delete if owner=w1
    L-->>W1: released
    W2->>L: SET lock:invoices owner=w2 NX PX 30000
    L-->>W2: OK
```

工作者 1 原子地获取了锁；工作者 2 的尝试失败了，因为键已经存在。工作者 1 在工作时进行续期，并且只在检查过它仍然拥有这个键之后才删除它。在下一次尝试时，工作者 2 获取了锁。如果工作者 1 崩溃了，键会在 30 秒之后到期，而工作者 2 那时就会获取它。

## 示例

这个 TypeScript 锁通过一个小的客户端接口使用 Redis 命令：用 `SET key value NX PX ttl` 来获取，并用 Lua 脚本只在调用者仍然是拥有者时才进行续期和释放。它适用于效率锁。用法部分展示了一个正确性锁会在哪里加上防护。

```typescript
export interface RedisLike {
  set(key: string, value: string, mode: "NX", expiry: "PX", ttlMs: number): Promise<"OK" | null>;
  eval(script: string, keys: string[], args: (string | number)[]): Promise<number>;
}

const EXTEND_IF_OWNER = `
  if redis.call("GET", KEYS[1]) == ARGV[1] then
    return redis.call("PEXPIRE", KEYS[1], ARGV[2])
  end
  return 0
`;

const RELEASE_IF_OWNER = `
  if redis.call("GET", KEYS[1]) == ARGV[1] then
    return redis.call("DEL", KEYS[1])
  end
  return 0
`;

export class LockLostError extends Error {}

export class DistributedLock {
  constructor(
    private readonly redis: RedisLike,
    private readonly ttlMs = 30_000,
  ) {}

  /** Runs work while holding the lock; returns undefined if another process holds it. */
  async withLock<T>(name: string, work: (signal: AbortSignal) => Promise<T>): Promise<T | undefined> {
    const key = `lock:${name}`;
    const owner = crypto.randomUUID();

    const acquired = await this.redis.set(key, owner, "NX", "PX", this.ttlMs);
    if (acquired !== "OK") return undefined;

    const lost = new AbortController();
    const renew = setInterval(async () => {
      try {
        const extended = await this.redis.eval(EXTEND_IF_OWNER, [key], [owner, this.ttlMs]);
        if (extended !== 1) lost.abort(new LockLostError(`lost lock ${name}`));
      } catch (error) {
        lost.abort(error); // cannot confirm ownership: assume it is gone
      }
    }, Math.floor(this.ttlMs / 3));

    try {
      return await work(lost.signal);
    } finally {
      clearInterval(renew);
      await this.redis.eval(RELEASE_IF_OWNER, [key], [owner]).catch(() => 0); // expiry cleans up anyway
    }
  }
}
```

夜间账单作业使用它，使六个工作者中只有一个执行这次运行。工作在客户之间检查中止信号，所以一个失去了它的锁的工作者会迅速停止，而不是盲目地继续下去。

```typescript
interface Customer { id: string }

declare const redis: RedisLike;
declare function customersDueForInvoice(): AsyncIterable<Customer>;
declare function generateInvoice(customerId: string, period: string): Promise<void>;

const locks = new DistributedLock(redis, 30_000);

export async function runNightlyInvoicing(period: string): Promise<void> {
  const result = await locks.withLock(`invoicing:${period}`, async (signal) => {
    let count = 0;
    for await (const customer of customersDueForInvoice()) {
      signal.throwIfAborted();
      // generateInvoice is idempotent per (customer, period), so a rare double run is harmless.
      await generateInvoice(customer.id, period);
      count++;
    }
    return count;
  });

  if (result === undefined) console.info(`invoicing ${period}: another worker holds the lock`);
  else console.info(`invoicing ${period}: ${result} invoices generated`);
}
```

注意 `generateInvoice` 上的注释。中止检查缩小了两个工作者相互重叠的窗口，但无法关闭它：一个工作者可能会在 `throwIfAborted` 返回之后立即暂停，它的锁可能会到期，而另一个工作者可能会开始。这就是为什么这个锁要与一个幂等的操作（客户和周期上的一个唯一约束）搭配使用。如果你无法让操作是幂等的，就在获取时签发一个防护令牌，并让数据库拒绝陈旧的令牌；参见[防护令牌](../防护令牌/)。

## 何时使用

- 一个服务的好几个实例都可能运行同一个计划作业，而你想让其中一个来做。
- 在任何时候都应当恰好有一个进程执行一次迁移、一次缓存重建、一次凭据轮换或者一次压缩。
- 一个共享的外部资源（一个文件、一个第三方账户、一个遗留系统）无法处理并发的写入者，并且它自己不提供事务。
- 你需要一个跨服务的短临界区，并且你也可以对它所保护的写入进行防护或者让它们是幂等的。

## 何时不使用

- 资源是一个支持事务或条件写入的数据库。转而使用[乐观并发控制](../乐观并发控制/)、一个唯一约束，或者一个短事务中的行锁。
- 你需要一个长期存在的单一活跃实例，例如一个调度器或主节点。[领导者选举](../领导者选举/)是专门为此构建的模式，尽管它通常依赖于同样的租约机制。
- 你在一位用户花几分钟或几小时编辑一条业务记录时锁定它；那是一个[悲观离线锁](../悲观离线锁/)，一个不同的、应用层面的问题。
- 你需要正确性，但你的锁服务是一个单一节点或者一个没有共识的复制存储，而你无法加上防护。
- 可以转而进行分区的高吞吐量工作：给每一个工作者它自己的键分片，完全避免使用锁。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 简单的心智模型：获取、工作、释放 | 本身无法保证互斥；停顿和时钟问题会破坏它 |
| 可以跨语言、主机和服务工作 | 增加了对锁服务可用性的依赖 |
| 到期防止崩溃的持有者永远阻塞 | TTL 的调优是恢复时间与错误到期之间的一种权衡 |
| 基于共识的服务提供强保证 | 基于共识的服务会增加延迟和运维成本 |
| 对于效率用例来说添加起来很廉价 | 很容易把一个效率锁误当作一个正确性锁 |

核心矛盾在于活性与安全性之间。一个永不到期的锁在它的持有者存活时是安全的，而在持有者死掉时会永远阻塞系统。一个会到期的锁让系统保持运转，但在罕见的时序之下会允许出现两个持有者。没有任何 TTL 值可以消除那个窗口，因为一个进程无法检测到它自己的停顿。诚实的解决办法是决定你需要哪一种锁：接受罕见的重叠并让工作是幂等的，或者让被保护的资源用防护令牌来强制执行互斥。

## 实现要点

- **每一次获取都有一个唯一的拥有者。** 每一次获取都使用一个随机值，而不是一个主机名，使一个重启的进程无法释放一个它已不再持有的锁。
- **只有拥有者才能释放。** 在到期之后使用普通的 `DEL` 会删除另一个进程的锁。总是原子地进行比较和删除。
- **在 TTL 的一个分数处续期。** 在三分之一处续期为一次错过的续期留出了空间。在续期失败时停止工作。
- **审慎地挑选 TTL。** 它是你在一次崩溃之后的最坏情况恢复时间，也是导致重叠的最小停顿。
- **了解你的锁服务的故障模型。** 带有异步复制的 Redis 可能会在故障转移时丢失一个锁。Redlock 算法会获取多个独立 Redis 节点中的一个多数，Kleppmann 和 Redis 的作者 Salvatore Sanfilippo 对它进行了长篇的争论；在依赖它来保证正确性之前，阅读双方的观点。
- **为了正确性优先使用共识服务。** ZooKeeper 的临时顺序节点、带有 `Lock` API 的 etcd 租约，以及 Consul 会话都是为此构建的，并且它们暴露了单调递增的修订，你可以把它们用作防护令牌。
- **在可能的时候避免在缓慢的 I/O 期间持有锁**；更短的临界区给停顿留下的空间更少。

## 已知应用

- Google 的 Chubby 锁服务，Bigtable 和 GFS 把它用于领导者选举和粗粒度的加锁。
- Apache ZooKeeper，它的锁方案使用临时顺序 znode。
- etcd，它的并发 API 提供了绑定到一个租约上的 `Lock` 和 `Unlock`。
- HashiCorp Consul 会话以及 `consul lock` 命令。
- Redis 的 `SET NX PX` 锁以及 Redlock 算法。
- PostgreSQL 咨询锁，适用于已经共享一个数据库的进程。

## 相关模式

- [租约](../租约/)：一种有时间限制的授予；大多数分布式锁都是租约，而租约的到期正是安全缺口的来源。
- [防护令牌](../防护令牌/)：让被保护的资源可以拒绝一个陈旧的锁持有者的那个单调递增的编号；正确性需要它。
- [领导者选举](../领导者选举/)：一个让一个实例成为领导者的长期存在的锁；同样的机制，不同的生命期和目的。
- [悲观离线锁](../悲观离线锁/)：在一个应用程序的数据库之内跨用户会话锁定业务记录。
- [乐观并发控制](../乐观并发控制/)：在提交时检测相互冲突的写入，而不是预防它们；当资源是一个数据库时常常更合适。
- [心跳](../心跳/)：锁服务得知一个持有者仍然活着并保持它的租约的方式。
- [法定人数](../法定人数/)：让基于共识的锁服务在节点故障时保持安全的多数一致。

## 参考文献与延伸阅读

- Martin Kleppmann，“How to do distributed locking”，2016 年。<https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html>
- Salvatore Sanfilippo，“Is Redlock safe?”，antirez.com，2016 年。<http://antirez.com/news/101>
- Mike Burrows，“The Chubby lock service for loosely-coupled distributed systems”，7th USENIX Symposium on Operating Systems Design and Implementation（OSDI），2006 年。<https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/>
- Patrick Hunt、Mahadev Konar、Flavio P. Junqueira 和 Benjamin Reed，“ZooKeeper: Wait-free coordination for Internet-scale systems”，USENIX Annual Technical Conference，2010 年。<https://www.usenix.org/conference/usenix-atc-10/zookeeper-wait-free-coordination-internet-scale-systems>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，第 8 章“The Trouble with Distributed Systems”。<https://dataintensive.net/>
- Redis，“Distributed Locks with Redis”，Redis 文档。<https://redis.io/docs/latest/develop/clients/patterns/distributed-locks/>
- etcd，“API reference: concurrency”，etcd 文档。<https://etcd.io/docs/v3.5/dev-guide/api_concurrency_reference_v3/>
- Cary G. Gray 和 David R. Cheriton，“Leases: An Efficient Fault-Tolerant Mechanism for Distributed File Cache Consistency”，Proceedings of the 12th ACM Symposium on Operating Systems Principles（SOSP），1989 年。
- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年；“Lease”模式可以在 martinfowler.com 上在线阅读。<https://martinfowler.com/articles/patterns-of-distributed-systems/time-bound-lease.html>
- Wikipedia，“Distributed lock manager”。<https://en.wikipedia.org/wiki/Distributed_lock_manager>
