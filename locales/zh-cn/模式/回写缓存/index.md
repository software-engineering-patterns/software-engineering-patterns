---
title: 回写缓存
slug: 回写缓存
category: data
kind: pattern
summary: 一旦缓存持有了写入就确认它们，并在之后以合并后的批次把它们持久化到记录系统。
aliases:
  - 回写式缓存
  - 延迟写入
  - Write-back cache
  - Lazy write
tags:
  - caching
  - performance
  - write-optimization
  - durability
related:
  - 直写缓存
  - 直读缓存
  - 旁路缓存
  - 基于队列的负载均衡
  - 背压
  - 预写日志
  - 繁忙数据库
---
# 回写缓存

## 概要

一个回写缓存接受一次写入，更新它在内存中的副本，把条目标记为脏的，并立即返回。一个后台的刷写器在之后把脏条目写入记录系统，通常是成批地写入，而对同一个键的好几次更新会合并为一次数据库写入。你得到了非常快的写入和少得多的数据库负载，并接受一次崩溃可能会丢失尚未被刷写的写入。

## 别名

回写式缓存（write-back cache，硬件术语）、延迟写入（lazy write）。操作系统把同样的机制称为延迟写（delayed write）或脏页的回写（writeback）。

## 意图

通过在内存中吸收写入并以合并和成批的方式异步地持久化它们，把应用程序写入的延迟和数量与后端存储的容量解耦，同时读取继续从缓存中看到最新的值。

## 问题

一个视频流媒体服务让观众可以从他们离开的地方继续观看。每一个播放器每 10 秒发送一次当前的播放位置。有 400,000 名并发观众时，那就是每秒 40,000 次对一张 `playback_positions` 表的更新，而它们几乎全部是在覆盖一行 10 秒之前刚被写入的数据。

把每一次更新都直接写入数据库，在测试中是可行的，而在一个周五晚上就崩溃了。主数据库把它的时间花在了微小的单行 upsert 上，预写日志迅速增长，副本落后了，而真正重要的查询（注册、支付）变慢了。这是由写入量而不是读取所导致的[繁忙数据库](../繁忙数据库/)反模式。

不过，看看业务需要什么。如果服务崩溃了，而一名观众从比他们停下来的地方早 20 秒的位置继续观看，没有人会提交一张工单。重要的是，最新的位置对同一名观众在另一台设备上立即可见，并且它最终会落入持久的存储之中。为了得到这一点而每秒写入 40,000 行是浪费的：这些写入中的大多数在有人读取它们之前就被覆盖了。

## 背景与制约因素

- **写入频繁而重复。** 同样的键在一个短的时间窗口内被更新许多次，所以大多数中间值都毫无价值。
- **写入延迟对调用方很重要。** 客户端不应当为每一次小的更新等待一次数据库往返。
- **存储的写入容量是有限的。** 成批的写入在每一行上的代价远远低于单独的写入。
- **一些数据丢失是可以接受的，并且是有界的。** 对于这种数据，在一次崩溃之后丢失最后几秒的更新是可以容忍的。
- **读取必须看到最新的写入。** 在写入挂起期间，缓存而不是数据库是最新鲜的副本。
- **存储中的故障不能拖垮写入者。** 一次短暂的数据库中断应当在一定限度内被吸收。

## 解决方案

让缓存成为一次写入落脚的第一个地方。在 `set` 时，更新被缓存的值，并把键记录在一个脏集合之中，这是硬件缓存的[脏位](https://en.wikipedia.org/wiki/Dirty_bit)的软件版本。一个刷写器按一个时间间隔运行，或者在脏集合变大时运行，取出一批脏条目，并在一次操作中把它们写入记录系统。因为脏集合是按键组织的，所以在两次刷写之间对一个键的多次更新会合并为最后一次。

参与者有：

- **客户端**：按键读取和写入值的代码。
- **回写缓存**：持有当前的值和脏集合，接受写入，并为读取提供服务。
- **刷写器**：一个后台任务，它成批地排空脏条目，重试失败，并在积压增长时施加[背压](../背压/)。
- **批量写入器**：以幂等的方式把一个批次持久化到记录系统的适配器。
- **记录系统**：持久的存储，它落后于缓存最多一个刷写间隔，再加上任何重试延迟。

回写是[直写缓存](../直写缓存/)的异步兄弟。直写在数据库提交之后进行确认，所以它是持久的，并且更慢。回写在缓存更新之后进行确认，所以它很快，而在刷写之前，它的持久性只与缓存相当。它也不同于[基于队列的负载均衡](../基于队列的负载均衡/)，后者把每一个请求缓冲在一个持久的队列之中：一个队列会保留每一条消息，而回写有意地丢弃中间值，只保留每个键的最新状态。

## 结构

```mermaid
sequenceDiagram
    participant C as Client
    participant WB as Write-behind cache
    participant F as Flusher
    participant DB as System of record
    C->>WB: set(k1, v1)
    WB-->>C: ok (in memory, k1 dirty)
    C->>WB: set(k1, v2)
    WB-->>C: ok (k1 still dirty, now v2)
    C->>WB: get(k1)
    WB-->>C: v2
    Note over F: flush interval elapses
    F->>WB: take dirty batch
    WB-->>F: [k1 = v2, k7 = ...]
    F->>DB: batched upsert
    DB-->>F: ok
```

写入在缓存被更新之后就立即返回。读取返回被缓存的值，在键是脏的期间，它比数据库更新。刷写器只为 `k1` 发送 `v2`；`v1` 永远不会到达数据库。如果成批的写入失败，刷写器会把条目重新放回为脏的，除非在此期间已经到达了一次对同一个键的更新的写入。

## 示例

这个缓存按键合并写入，以有界的批次进行刷写，在存储失败时进行退避，在积压太大时对写入者进行反压，并在关闭时进行刷写。

```typescript
export interface BatchWriter<V> {
  writeBatch(entries: ReadonlyArray<{ key: string; value: V }>): Promise<void>;
}

export interface WriteBehindOptions {
  flushIntervalMs: number;
  maxBatchSize: number;
  maxDirtyEntries: number; // backlog limit before writers are pushed back
  maxRetryDelayMs: number;
  onFlushError?: (error: unknown, consecutiveFailures: number) => void;
}

export class WriteBehindBacklogFullError extends Error {
  constructor(readonly dirtyEntries: number) {
    super(`Write-behind backlog full (${dirtyEntries} unflushed entries)`);
    this.name = "WriteBehindBacklogFullError";
  }
}

export class WriteBehindCache<V> {
  private readonly values = new Map<string, V>();
  private readonly dirty = new Map<string, V>();
  private flushing: Promise<void> | undefined;
  private timer: ReturnType<typeof setInterval> | undefined;
  private consecutiveFailures = 0;
  private nextAttemptAt = 0;

  constructor(
    private readonly writer: BatchWriter<V>,
    private readonly options: WriteBehindOptions,
  ) {}

  start(): void {
    this.timer = setInterval(() => {
      if (Date.now() >= this.nextAttemptAt) void this.flush();
    }, this.options.flushIntervalMs);
  }

  get(key: string): V | undefined {
    return this.values.get(key);
  }

  async set(key: string, value: V): Promise<void> {
    if (!this.dirty.has(key) && this.dirty.size >= this.options.maxDirtyEntries) {
      await this.flush();
      if (this.dirty.size >= this.options.maxDirtyEntries) {
        throw new WriteBehindBacklogFullError(this.dirty.size);
      }
    }
    this.values.set(key, value);
    this.dirty.set(key, value); // coalesces: only the latest value per key is kept
  }

  get pendingWrites(): number {
    return this.dirty.size;
  }

  flush(): Promise<void> {
    this.flushing ??= this.drain().finally(() => {
      this.flushing = undefined;
    });
    return this.flushing;
  }

  async close(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    this.nextAttemptAt = 0;
    await this.flush();
    if (this.dirty.size > 0) {
      throw new Error(`${this.dirty.size} writes were not persisted before shutdown`);
    }
  }

  private async drain(): Promise<void> {
    while (this.dirty.size > 0) {
      const batch: { key: string; value: V }[] = [];
      for (const [key, value] of this.dirty) {
        batch.push({ key, value });
        this.dirty.delete(key);
        if (batch.length >= this.options.maxBatchSize) break;
      }
      try {
        await this.writer.writeBatch(batch);
        this.consecutiveFailures = 0;
      } catch (error) {
        this.consecutiveFailures++;
        for (const { key, value } of batch) {
          if (!this.dirty.has(key)) this.dirty.set(key, value); // a newer write wins
        }
        const delay = Math.min(
          this.options.maxRetryDelayMs,
          this.options.flushIntervalMs * 2 ** this.consecutiveFailures,
        );
        this.nextAttemptAt = Date.now() + delay;
        this.options.onFlushError?.(error, this.consecutiveFailures);
        return;
      }
    }
  }
}
```

批量写入器把一个批次变成一次 upsert。`WHERE` 子句让重放一个批次或者乱序地接收批次变得安全，因为一个更旧的位置永远不会覆盖一个更新的位置。

```typescript
interface PlaybackPosition {
  profileId: string;
  titleId: string;
  positionSeconds: number;
  recordedAt: Date;
}

interface Sql {
  execute(text: string, params: unknown[]): Promise<void>;
}

class PlaybackPositionWriter implements BatchWriter<PlaybackPosition> {
  constructor(private readonly sql: Sql) {}

  async writeBatch(entries: ReadonlyArray<{ key: string; value: PlaybackPosition }>): Promise<void> {
    const rows = entries.map((e) => e.value);
    await this.sql.execute(
      `INSERT INTO playback_positions (profile_id, title_id, position_seconds, recorded_at)
       SELECT * FROM UNNEST($1::text[], $2::text[], $3::int[], $4::timestamptz[])
       ON CONFLICT (profile_id, title_id) DO UPDATE
         SET position_seconds = EXCLUDED.position_seconds, recorded_at = EXCLUDED.recorded_at
       WHERE playback_positions.recorded_at < EXCLUDED.recorded_at`,
      [
        rows.map((r) => r.profileId),
        rows.map((r) => r.titleId),
        rows.map((r) => r.positionSeconds),
        rows.map((r) => r.recordedAt),
      ],
    );
  }
}

declare const sql: Sql;

const positions = new WriteBehindCache<PlaybackPosition>(new PlaybackPositionWriter(sql), {
  flushIntervalMs: 2_000,
  maxBatchSize: 5_000,
  maxDirtyEntries: 200_000,
  maxRetryDelayMs: 30_000,
  onFlushError: (error, failures) => console.error(`playback flush failed (${failures}x)`, error),
});
positions.start();

export async function recordHeartbeat(profileId: string, titleId: string, positionSeconds: number) {
  await positions.set(`${profileId}:${titleId}`, {
    profileId,
    titleId,
    positionSeconds,
    recordedAt: new Date(),
  });
}

export function resumePosition(profileId: string, titleId: string): number | undefined {
  return positions.get(`${profileId}:${titleId}`)?.positionSeconds;
}

export async function shutdown() {
  await positions.close(); // call from the SIGTERM handler before exiting
}
```

在一个 2 秒的刷写间隔以及每 10 秒一次心跳的情况下，数据库在每个实例上大约每 2 秒看到一条成批的语句，而不是每秒数千次单行写入。为了简洁起见，这里内存中的 `values` 映射是无界的；在生产环境中，你会限定它，并在未命中时回退到数据库，就像一个[直读缓存](../直读缓存/)所做的那样。

## 何时使用

- 写入量很大，并且反复命中同样的键：计数器、位置、在线状态、会话状态、游戏状态、只有最新值才重要的传感器读数。
- 在一次崩溃之后丢失一个有界的最近写入窗口对业务来说是可以接受的，而你可以说出那个窗口有多大。
- 后端存储是瓶颈，而成批处理会大幅削减它的负载。
- 写入延迟对用户或者一个紧密的上游循环是可见的，而每一次写入一次数据库往返太慢了。
- 你可以把对一个键的所有写入都路由到一个缓存所有者，使每个键有一个权威的挂起值。

## 何时不使用

- 数据是财务的、法律的，或者在其他方面一旦被确认就绝不能丢失。使用[直写缓存](../直写缓存/)或者直接写入数据库。
- 每一个中间值都很重要（审计轨迹、事件历史、订单）。合并会把它们丢弃；使用一个持久的队列或者一个只追加的日志。
- 好几个独立的进程在没有协调的情况下写入同样的键。每一个都会持有它自己的脏副本，而最后一次刷写会任意地胜出。
- 其他系统直接读取数据库，并且需要当前的数据。它们会看到落后一个刷写间隔或更多的值。
- 写入量不大。你会为了很少的收益而增加数据丢失的风险和运维的复杂性。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 写入以内存的速度完成 | 如果进程或缓存节点在刷写之前死掉，已被确认的写入可能会丢失 |
| 合并完全消除了冗余的写入 | 数据库落后于缓存，所以直接读取数据库的读者会看到陈旧的数据 |
| 成批处理大幅削减了存储上每一行的代价 | 故障处理、重试、排序以及关闭时的刷写很容易出错 |
| 吸收短暂的存储中断而不让写入者失败 | 一次长时间的中断会让积压不断增长，直到反压不得不拒绝写入 |
| 把突发的写入负载平滑为稳定的批次 | 更难以推理：“已保存”不再意味着“已持久化” |

核心矛盾在于持久性与吞吐量之间。在刷写之前你多等待的每一秒，都会带来更多的合并和更大的批次，同时也会扩大你可能丢失的写入的窗口。让那个窗口成为一个显式的、有文档记录的、与数据所有者商定的数字，根据它挑选刷写间隔，并在生产环境中通过最旧的脏条目的年龄来测量它。如果没有人能就一个可以接受的丢失窗口达成一致，你就不需要回写。

## 实现要点

- **让刷写是幂等的并且对顺序安全。** 重试会重放批次，而来自一次故障转移的批次可能会延迟到达。基于一个时间戳或版本的条件 upsert 可以同时处理这两种情况。
- **限定积压。** 没有一个限制，一次数据库中断就会变成一次内存耗尽的崩溃，而那会丢失一切。改为对写入者进行反压或者减载。
- **在关闭时进行刷写。** 把 `close` 挂接到你的终止信号处理器上，并给编排器一个比最坏情况下的一次刷写更长的宽限期。
- **让每一个键在一个地方被拥有。** 用[一致性哈希](../一致性哈希/)或粘性路由在实例之间对键进行分区，或者使用一个提供带有被复制的脏条目的回写功能的分布式缓存产品。
- **在重要的时候缩小丢失窗口。** 把脏条目复制到第二个节点，或者在确认之前把它们追加到一个本地的[预写日志](../预写日志/)之中，用一些延迟换回持久性。
- **监控滞后。** 导出脏条目的数量、最旧的脏条目的年龄、批次延迟以及连续失败的次数。针对年龄发出告警，而不只是针对错误。
- **测试崩溃的情况。** 在一个测试环境中，在写入和刷写之间杀死进程，并确认丢失与你所承诺的相符。

## 已知应用

- 操作系统的页缓存：Linux 把被修改的文件页作为脏页保留在内存中，并在之后把它们写回磁盘，除非一个应用程序用 `fsync` 强制进行一次刷写。
- CPU 缓存通常使用回写策略，只在逐出时才把一个被修改的缓存行写入主内存。
- Ehcache 在一个 `CacheLoaderWriter` 之上提供了带有可配置的成批处理和写入合并的回写功能。
- Hazelcast 的 `MapStore` 支持带有可配置的写入延迟、批次大小和合并的回写模式。
- 带有电池供电的写缓存的磁盘控制器和存储阵列，会在写入到达盘片之前确认它们。

## 相关模式

- [直写缓存](../直写缓存/)：同步的替代方案；在确认时就是持久的，每一次写入更慢。
- [直读缓存](../直读缓存/)：从存储中加载未命中数据的读取一侧的伙伴。
- [旁路缓存](../旁路缓存/)：由应用程序管理的缓存，它直接写入数据库，并让缓存跟随其后。
- [基于队列的负载均衡](../基于队列的负载均衡/)：以持久的方式缓冲每一个请求，而不是按键合并状态。
- [背压](../背压/)：当积压超出存储的容量时，缓存必须施加的东西。
- [预写日志](../预写日志/)：通过在确认之前以持久的方式记录写入来缩小丢失窗口的一种方式。
- [繁忙数据库](../繁忙数据库/)：回写常常能够缓解的反模式。

## 参考文献与延伸阅读

- Wikipedia，“Cache (computing)”，关于写入策略（直写和回写）的一节。<https://en.wikipedia.org/wiki/Cache_(computing)>
- Ehcache 3.10 文档，“Cache Loaders and Writers”，包括回写配置。<https://www.ehcache.org/documentation/3.10/writers.html>
- Hazelcast 文档，“Working with External Data”（MapStore 的直读、直写和回写）。<https://docs.hazelcast.com/hazelcast/latest/mapstore/working-with-external-data>
- Microsoft，“Caching guidance”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching>
- Amazon Web Services，“Caching Best Practices”。<https://aws.amazon.com/caching/best-practices/>
- John L. Hennessy 和 David A. Patterson，*Computer Architecture: A Quantitative Approach*，Morgan Kaufmann。介绍了回写缓存和脏位。
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。<https://dataintensive.net/>
- Wikipedia，“Page cache”。<https://en.wikipedia.org/wiki/Page_cache>
- Wikipedia，“Dirty bit”。<https://en.wikipedia.org/wiki/Dirty_bit>
