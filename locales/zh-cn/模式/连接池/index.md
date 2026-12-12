---
title: 连接池
slug: 连接池
category: data
kind: pattern
summary: 保持一个有界的、已打开的数据库或网络连接集合，并把它们借给请求，而不是为每一个工作单元都打开和关闭一个连接。
aliases:
  - 数据库连接池
  - 连接池化
  - Database Connection Pool
  - Connection Pooling
tags:
  - performance
  - resource-management
  - databases
  - concurrency
related:
  - 对象池模式
  - 线程池
  - 舱壁
  - 超时
  - 资源获取即初始化
  - 背压
  - 断路器
  - 租约
---
# 连接池

## 概要

连接池持有少量已经打开的、到一个数据库或其他服务器的连接，并在一个工作单元的期间内把它们借给调用者。当调用者完成之后，连接会回到池中，而不是被关闭。池限定了存在多少个连接，在所有连接都忙时让调用者等待（带有一个超时），并悄悄地替换已经失效的连接。

## 别名

数据库连接池（database connection pool）、连接池化（connection pooling）。存在于一个单独进程中的池，例如用于 PostgreSQL 的 PgBouncer 或用于 MySQL 的 ProxySQL，被称为外部连接池或连接代理。

## 意图

分摊建立连接的高昂代价，并限制一个客户端可以打开的并发连接数量，使服务器免于过载，而每一个请求只为它运行的查询付出代价。

## 问题

你的订单服务运行在 Node.js 上，并与 PostgreSQL 通信。第一个版本在每一个 HTTP 请求开始时打开一个连接，并在结束时关闭它。在轻负载下没有人注意到这一点。

然后一次营销活动让流量增加了两倍。每一个新的 PostgreSQL 连接都意味着一次 TCP 握手、一次 TLS 握手、身份验证，以及服务器派生一个新的后端进程：轻轻松松就要好几毫秒，跨区域时更多。需要一次 1 毫秒查询的请求现在把大部分时间都花在了连接上。更糟糕的是，没有任何限制。在 800 个并发请求时，服务试图持有 800 个连接；数据库的 `max_connections` 是 200，所以其余的连接都以“too many clients”失败。八个服务实例中的每一个都有同样的行为，并且它们争夺同样的 200 个名额。数据库现在运行着数百个大部分时间都在等待的进程，对每个人都变慢了，包括那些与这次营销活动毫无关系的报表作业。

这里纠缠着两个问题：连接是昂贵的，而无界的连接是危险的。连接池同时解决了这两个问题。

## 背景与制约因素

- **创建连接的代价很高。** 网络往返、加密、身份验证以及服务器端的进程或内存分配加在一起。
- **持有连接的代价也很高。** 每一个打开的连接都会消耗服务器上的内存；PostgreSQL 为每一个连接分配一个专门的进程。
- **服务器有硬性限制。** 数据库会拒绝超出其配置的最大值的连接，并且远在那之前就会性能下降。
- **需求是突发性的。** 流量高峰应当短暂地排队，而不是立即失败或者让连接成倍增加。
- **连接会变得陈旧。** 防火墙会丢弃空闲的连接，服务器会重启，而故障转移会移动主库。
- **连接携带着状态。** 会话设置、临时表、打开的事务和预处理语句可能会从一个借用者泄漏到下一个借用者。

## 解决方案

提前创建连接（或者延迟地创建，直到一个限制），并把它们保存在一个池中。调用者**获取**一个连接，使用它，然后**释放**它。池强制执行：

- **一个最大大小。** 同一时间存在的连接不超过 `max` 个。
- **一个带有超时的等待队列。** 当所有连接都忙时，调用者按照先进先出的顺序等待；如果在 `acquireTimeoutMs` 之内没有连接被释放，调用者会得到一个错误，而不是永远等待下去。
- **验证。** 在借出之前或者定期地，池会检查一个连接是否仍然存活，如果不是就丢弃它。
- **空闲驱逐和最大生命周期。** 空闲时间过长或者比设定的生命周期更老的连接会被关闭并替换，使池在突发之后收缩，并能感知 DNS 或故障转移的变化。
- **归还时重置。** 连接被恢复到一个干净的状态，例如通过回滚一个打开的事务。

参与者有：

- **池**：拥有连接、限制和等待队列。
- **连接工厂**：创建、验证和销毁连接。
- **池化的连接**：真正的连接，再加上诸如创建时间和最后使用时间之类的元数据。
- **借用者**：为一个工作单元需要一个连接的请求处理器或作业。

连接池是[对象池模式](../对象池模式/)针对一种具有特定属性的对象的特化：创建代价高昂、脆弱、有状态，并受到一个远程服务器的限制。它也是某种[舱壁](../舱壁/)，因为它的最大大小限制了任何一个服务可以消耗多少数据库资源。它不同于[线程池](../线程池/)，后者池化的是执行任务的工作者；连接池池化的是那些工作者用来通信的通道。

## 结构

```mermaid
sequenceDiagram
    participant H as Request handler
    participant P as Pool
    participant F as Connection factory
    participant DB as Database
    H->>P: acquire()
    alt idle connection available
        P-->>H: connection
    else below max size
        P->>F: create()
        F->>DB: connect, authenticate
        F-->>P: new connection
        P-->>H: connection
    else pool exhausted
        P-->>P: enqueue waiter (with timeout)
    end
    H->>DB: query
    H->>P: release(connection)
    P-->>P: hand to next waiter or mark idle
```

处理器从不直接打开或关闭一个连接。如果存在一个空闲的连接，它几乎不需要任何代价就能得到它。如果池低于它的限制，池会创建一个新的连接。如果池已满，处理器会排队等待，然后要么得到下一个被释放的连接，要么超时。释放要么把连接直接交给下一个等待者，要么把它标记为空闲。

## 示例

大多数驱动程序都自带一个池，而你应当使用它。编写一个小的池可以展示重要的决策在哪里。这个通用的池通过一个工厂可以与任何连接类型一起工作。

```typescript
export interface ConnectionFactory<C> {
  create(): Promise<C>;
  destroy(conn: C): Promise<void>;
  validate(conn: C): Promise<boolean>;
}

export interface PoolOptions {
  max: number;
  acquireTimeoutMs: number;
  idleTimeoutMs: number;
  maxLifetimeMs: number;
}

export class PoolTimeoutError extends Error {
  constructor(waitedMs: number) {
    super(`Timed out after ${waitedMs} ms waiting for a connection`);
    this.name = "PoolTimeoutError";
  }
}

interface Entry<C> { conn: C; createdAt: number; lastUsedAt: number }
interface Waiter<C> { resolve: (e: Entry<C>) => void; reject: (err: Error) => void; timer: ReturnType<typeof setTimeout> }

export class ConnectionPool<C> {
  private readonly idle: Entry<C>[] = [];
  private readonly waiters: Waiter<C>[] = [];
  private total = 0; // idle + in use + being created
  private readonly reaper: ReturnType<typeof setInterval>;

  constructor(private readonly factory: ConnectionFactory<C>, private readonly options: PoolOptions) {
    this.reaper = setInterval(() => void this.evictIdle(), Math.min(options.idleTimeoutMs, 30_000));
    this.reaper.unref?.();
  }

  async use<T>(work: (conn: C) => Promise<T>): Promise<T> {
    const entry = await this.acquire();
    let healthy = true;
    try {
      return await work(entry.conn);
    } catch (error) {
      healthy = await this.factory.validate(entry.conn).catch(() => false);
      throw error;
    } finally {
      if (healthy) this.release(entry);
      else void this.discard(entry);
    }
  }

  private async acquire(): Promise<Entry<C>> {
    while (this.idle.length > 0) {
      const entry = this.idle.pop()!; // most recently used first keeps hot connections warm
      if (this.expired(entry)) { void this.discard(entry); continue; }
      return entry;
    }
    if (this.total < this.options.max) {
      this.total++;
      try {
        const now = Date.now();
        return { conn: await this.factory.create(), createdAt: now, lastUsedAt: now };
      } catch (error) {
        this.total--;
        throw error;
      }
    }
    return new Promise<Entry<C>>((resolve, reject) => {
      const waiter: Waiter<C> = {
        resolve,
        reject,
        timer: setTimeout(() => {
          const index = this.waiters.indexOf(waiter);
          if (index < 0) return; // already served
          this.waiters.splice(index, 1);
          reject(new PoolTimeoutError(this.options.acquireTimeoutMs));
        }, this.options.acquireTimeoutMs),
      };
      this.waiters.push(waiter);
    });
  }

  private release(entry: Entry<C>): void {
    entry.lastUsedAt = Date.now();
    const waiter = this.waiters.shift();
    if (waiter) {
      clearTimeout(waiter.timer);
      waiter.resolve(entry);
    } else {
      this.idle.push(entry);
    }
  }

  private async discard(entry: Entry<C>): Promise<void> {
    this.total--;
    await this.factory.destroy(entry.conn).catch(() => undefined);
    if (this.waiters.length > 0 && this.total < this.options.max) {
      // Capacity freed while callers wait: create a replacement and hand it over.
      this.total++;
      this.factory.create().then(
        (conn) => { const now = Date.now(); this.release({ conn, createdAt: now, lastUsedAt: now }); },
        () => { this.total--; },
      );
    }
  }

  private expired(entry: Entry<C>): boolean {
    const now = Date.now();
    return now - entry.createdAt > this.options.maxLifetimeMs || now - entry.lastUsedAt > this.options.idleTimeoutMs;
  }

  private async evictIdle(): Promise<void> {
    const keep = this.idle.filter((e) => !this.expired(e));
    const drop = this.idle.filter((e) => this.expired(e));
    this.idle.splice(0, this.idle.length, ...keep);
    await Promise.all(drop.map((e) => this.discard(e)));
  }

  async close(): Promise<void> {
    clearInterval(this.reaper);
    for (const w of this.waiters.splice(0)) { clearTimeout(w.timer); w.reject(new Error("Pool closed")); }
    await Promise.all(this.idle.splice(0).map((e) => this.discard(e)));
  }
}
```

这里它在一个订单服务中封装了一个数据库驱动程序的原始连接。`use` 辅助函数保证即使工作抛出了异常也会进行释放，这是任何池 API 最重要的单一属性。

```typescript
interface DbConnection {
  query<R>(sql: string, params?: unknown[]): Promise<{ rows: R[] }>;
  end(): Promise<void>;
}
declare function openConnection(url: string): Promise<DbConnection>;

const pool = new ConnectionPool<DbConnection>(
  {
    create: () => openConnection(process.env.DATABASE_URL!),
    destroy: (c) => c.end(),
    validate: async (c) => {
      try { await c.query("SELECT 1"); return true; } catch { return false; }
    },
  },
  { max: 10, acquireTimeoutMs: 2_000, idleTimeoutMs: 60_000, maxLifetimeMs: 30 * 60_000 },
);

export async function getOrderTotal(orderId: string): Promise<number> {
  return pool.use(async (db) => {
    const { rows } = await db.query<{ total_cents: string }>(
      "SELECT sum(quantity * unit_price_cents) AS total_cents FROM order_lines WHERE order_id = $1",
      [orderId],
    );
    return Number(rows[0]?.total_cents ?? 0);
  });
}

export async function placeOrder(orderId: string, customerId: string): Promise<void> {
  await pool.use(async (db) => {
    await db.query("BEGIN");
    try {
      await db.query("INSERT INTO orders (id, customer_id) VALUES ($1, $2)", [orderId, customerId]);
      await db.query("COMMIT");
    } catch (error) {
      await db.query("ROLLBACK"); // never return a connection mid-transaction
      throw error;
    }
  });
}
```

注意大小：10，而不是 100。有八个实例时，那是 80 个连接，轻松地低于数据库的限制，并且足以让一个核心数适中的数据库满负荷运转。两秒钟的获取超时把池耗尽变成了一个快速的、可见的错误，调用者可以把它映射为一个“503 Service Unavailable”响应，而不是让请求无限期地堆积起来。

## 何时使用

- 任何在并发负载下与一个关系型数据库、一个缓存服务器或另一种连接建立代价高昂的协议进行通信的服务。
- 你需要限制每一个实例打开多少个连接，使所有实例的总数保持在服务器的限制之下。
- 请求延迟很重要，而连接建立占据了其中显著的一部分。
- 许多短小的工作单元（Web 请求、队列消息）各自都需要短暂地使用一个连接。
- 作为一个外部连接池，位于一个被许多客户端共享的数据库前面，把数千个客户端连接多路复用到几百个服务器连接之上。

## 何时不使用

- 运行一个查询就退出的短生命周期脚本和命令行工具；一个单一的连接更简单。
- 有着许多短生命周期实例的无服务器函数：每个实例一个进程内池会让连接成倍增加；改为使用一个外部连接池或者一个数据 API。
- 在一个连接上多路复用许多请求的协议，例如 HTTP/2 或 gRPC；一个或少数几个长生命周期的连接通常就足够了，而客户端库会管理它们。
- 长时间需要专用会话状态的工作负载，例如一次长时间运行的迁移或一个 `LISTEN` 订阅；在池之外使用一个专用的连接。
- 作为对缓慢查询的修复。在一个已经饱和的数据库前面放一个更大的池会让一切都变得更慢；修复查询或者扩展数据库。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 把连接建立从请求路径中移除 | 空闲的连接即使不被使用也会持有服务器资源 |
| 按每个客户端实例限制服务器上的负载 | 一个大小不当的池要么让调用者饥饿，要么让服务器过载 |
| 让突发短暂地排队，而不是让它们失败 | 等待会增加延迟，而没有指标时这很难被看到 |
| 透明地替换损坏的连接 | 如果不进行重置，会话状态可能会在借用者之间泄漏 |
| 为指标和背压提供了一个自然的位置 | 泄漏的（从未被释放的）连接会缓慢而悄无声息地耗尽池 |

核心矛盾在于池的大小。太小，请求会在数据库空闲时排队；太大，数据库会把它的时间花在数百个大部分时间都在等待的会话之间进行上下文切换，这会让每一个查询都变得更慢。HikariCP 项目的“About Pool Sizing”一文很好地解释了一个违反直觉的教训：一个数据库受到它的 CPU 核心和磁盘的限制，所以活跃连接的最优总数很小，常常是核心数的几倍。使用[利特尔定律](https://en.wikipedia.org/wiki/Little%27s_law)进行初步估算（所需的连接数大致等于请求速率乘以每一个请求持有一个连接的平均时间），然后测量获取等待时间和数据库负载并进行调整。

## 实现要点

- **总是在一个 `finally` 中释放。** 一个 `use(fn)` 或者回调风格的 API，秉承[资源获取即初始化](../资源获取即初始化/)的精神，比裸露的 `acquire` 和 `release` 能更好地防止泄漏。在开发中启用泄漏检测（当一个连接被持有的时间超过一个阈值时发出警告）。
- **设置一个获取超时。** 永远等待下去会把数据库的问题转化为你的服务中的线程或内存耗尽。把它与一个查询[超时](../超时/)配对使用。
- **在全局范围内为连接做预算。** 把所有实例、工作者和后台作业的 `max` 加起来，并让它保持在服务器的限制之下，为管理和迁移留出余量。
- **设置一个比基础设施超时更短的最大生命周期。** 负载均衡器、NAT 网关和防火墙会悄无声息地丢弃空闲的连接。在那之前以及在故障转移之后让连接退役，可以避免在第一个查询时出现“connection reset”错误。
- **重置会话状态。** 在归还时回滚打开的事务并重置会话设置。事务模式下的外部连接池无法保留诸如会话级预处理语句或咨询锁之类的会话特性，这让许多团队感到意外。
- **关注指标。** 跟踪活跃、空闲和待处理的数量、获取等待时间以及超时。在数据库空闲的情况下等待时间上升意味着池太小；在数据库繁忙的情况下等待时间上升则意味着问题不在池。
- **保护池免受一个缓慢的依赖的影响。** 为不同的数据库或工作负载使用单独的池可以起到舱壁的作用；一个[断路器](../断路器/)可以阻止调用者为一个已经宕机的数据库排队。
- **把池用作一个背压信号。** 当获取超时时，在上游卸载负载，而不是立即重试，如[背压](../背压/)中所述。

## 已知应用

- HikariCP 是 Spring Boot 中 JDBC 的默认连接池。
- node-postgres 提供了带有 `max`、空闲超时和连接超时设置的 `pg.Pool`。
- ADO.NET 在 SQL Server 和其他提供程序中按连接字符串自动池化连接。
- PgBouncer 和 Amazon RDS Proxy 在应用程序之外池化并多路复用 PostgreSQL 连接。
- Go 的 `database/sql` 包在每一个 `sql.DB` 句柄之内管理一个池，用 `SetMaxOpenConns` 和 `SetConnMaxLifetime` 进行配置。

## 相关模式

- [对象池模式](../对象池模式/)：一般性的模式；连接池增加了验证、生命周期和服务器端的限制。
- [线程池](../线程池/)：池化的是工作者而不是连接；把两者放在一起确定大小，因为每一个忙碌的工作者都可能持有一个连接。
- [舱壁](../舱壁/)：每个工作负载使用单独的池可以隔离故障和争用。
- [超时](../超时/)：同时限定了对一个连接的等待以及在它上面运行的查询。
- [资源获取即初始化](../资源获取即初始化/)：把连接的释放与作用域绑定在一起，防止泄漏。
- [背压](../背压/)：一个耗尽的池是让生产者放慢速度的一个信号。
- [断路器](../断路器/)：停止等待一个正在出故障的数据库。
- [租约](../租约/)：一次有时间限制的借出，这正是一个带有泄漏检测的被借出连接实际上会变成的东西。

## 参考文献与延伸阅读

- Brian Goetz、Tim Peierls、Joshua Bloch、Joseph Bowbeer、David Holmes 和 Doug Lea，*Java Concurrency in Practice*，Addison-Wesley，2006 年。第 5 章展示了计数信号量如何限定诸如连接池之类的资源池。
- Brett Wooldridge，“About Pool Sizing”，HikariCP wiki。<https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing>
- node-postgres 文档，“Pooling”。<https://node-postgres.com/features/pooling>
- PgBouncer 文档。<https://www.pgbouncer.org/>
- Microsoft，“SQL Server connection pooling (ADO.NET)”。<https://learn.microsoft.com/en-us/dotnet/framework/data/adonet/sql-server-connection-pooling>
- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年。把阻塞的线程和资源池耗尽作为稳定性反模式进行了讨论。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
- PostgreSQL 文档，“Connections and Authentication”（`max_connections`）。<https://www.postgresql.org/docs/current/runtime-config-connection.html>
- Wikipedia，“Connection pool”。<https://en.wikipedia.org/wiki/Connection_pool>
