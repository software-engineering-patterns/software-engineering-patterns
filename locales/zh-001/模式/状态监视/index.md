---
title: 状态监视
slug: 状态监视
category: distributed-systems
kind: pattern
summary: 让客户端在一个协调服务器上登记对某些键的关注，并通过一条连接接收变更事件，在断开连接之后从最后看到的修订处恢复，而不是进行轮询。
aliases:
  - 监视
  - 变更通知
  - 先列出再监视
  - Watch
  - Change Notification
  - List-Then-Watch
tags:
  - coordination
  - notifications
  - service-discovery
  - distributed-systems
related:
  - 租约
  - 复制日志
  - 版本化值
  - 心跳
  - 变更数据捕获
  - 事件携带状态转移
  - 领导者选举
  - 单套接字通道
---
# 状态监视

## 概要

状态监视让一个客户端告诉一台服务器“当这些键发生变化时通知我”，然后在一条打开的连接上把每一次变更作为一个事件接收。每一个事件都携带着一个修订号，所以一个断开连接的客户端可以重新连接，并恰好从它离开的地方恢复。它用一个既更廉价又更快速的推送流取代了对一个协调存储的轮询。

## 别名

监视（Watch）、变更通知（change notification），或者先列出再监视（list-then-watch，Kubernetes 用于指先进行一次完整读取、再进行一次监视的术语）。

## 意图

通过在变更发生时把它们推送给许多客户端，让它们对共享的集群状态（例如成员关系、配置或锁持有者）保持一个最新的视图，而不会在重新连接之间丢失变更，也不会用轮询猛烈冲击服务器。

## 问题

一个订单服务需要知道当前健康的库存服务实例的集合。每一个库存实例都在一个协调存储中的 `/services/inventory/<instance-id>` 之下注册自己，并附加到一个[租约](../租约/)上，使条目在实例死掉时消失。

第一个版本进行轮询：每一个订单服务实例每两秒读取一次整个前缀。在有 300 个订单实例的情况下，无论有没有任何变化，存储每秒都要回答 150 次完整读取，而在一个库存实例消失之后，订单服务仍然会在长达两秒的时间里把请求路由到那个死掉的实例。缩短间隔，负载就会增长；延长间隔，陈旧性就会增长。更糟糕的是，轮询可能会完全错过短暂存在的状态，例如一个在两次读取之间被释放又被重新获取的锁，而当一个客户端想对每一次转换都作出反应时，这一点很重要。

你希望存储一有变化就告诉客户端什么发生了变化，并且你希望这在连接断开时仍然保持正确，而连接一定会断开。

## 背景与制约因素

- **读取的数量远远超过变更。** 成员关系和配置很少变化，但会被不断地读取。
- **陈旧性是有代价的。** 路由到一个死掉的节点，或者根据一份旧的配置行事，都会导致错误。
- **连接会失败。** 客户端和服务器会重启，负载均衡器会丢弃空闲的连接，网络会分区。在一个客户端断开连接期间发送的事件绝不能悄无声息地消失。
- **服务器的内存是有限的。** 服务器无法为每一个缓慢的客户端永远保留每一个过去的事件。
- **客户端需要一个一致的起点。** 一个变更流如果没有一个可以应用它的快照，就毫无意义。
- **顺序很重要。** 一个在它所跟随的放入之前到达的删除，会让客户端处于错误的状态。

## 解决方案

把监视建立在一个存储之上，这个存储的每一次变更都会得到一个单调递增的修订，当存储应用来自一个[复制日志](../复制日志/)的变更并保存[版本化值](../版本化值/)时，这是很自然的。然后：

1. **列出。** 客户端读取它所关心的键的当前状态，并记下那次读取时的存储修订。
2. **监视。** 客户端从那个修订加一开始，在同一个键或前缀上打开一个监视。服务器针对这条连接登记这个监视。
3. **推流。** 每当一个匹配的键发生变化时，服务器都按修订顺序发送一个事件（放入或删除、键、值、修订）。客户端把它应用到它的本地视图上，并记录修订。
4. **恢复。** 如果连接断开了，客户端会重新连接，可能是连接到另一台服务器，并请求从它最后看到的修订加一开始进行监视。服务器从历史中重放保留下来的事件。
5. **当历史已经消失时重新列出。** 服务器保存一段有界的历史，并压缩更老的事件。如果请求的修订比压缩点更老，服务器就会这样说明，而客户端回到第 1 步。

服务器应当只在变更被提交（从日志中被应用）之后才发送事件，永远不要在一次试探性的写入上发送，否则客户端会对之后会消失的变更作出反应。

参与者有：

- **监视注册表**：在服务器上，把键前缀映射到活跃的监视者及其连接。
- **事件历史**：保留下来的、按修订排序的变更，用于重放错过的事件；在达到一个限制之后被压缩。
- **监视客户端**：列出、监视、把事件应用到一个本地缓存、追踪最后的修订，并处理恢复和重新列出。
- **本地视图**：被监视状态的客户端副本，供应用程序读取。

这就是被拉伸到一个网络之上的[观察者模式](https://en.wikipedia.org/wiki/Observer_pattern)，并加上了修订号来应对网络。

## 结构

```mermaid
sequenceDiagram
    participant O as Order service
    participant S as Coordination store
    participant I as Inventory instance
    O->>S: range("/services/inventory/")
    S-->>O: 3 instances at revision 120
    O->>S: watch(prefix, fromRevision 121)
    I->>S: lease expires, key deleted
    S-->>O: delete inv-2, revision 125
    Note over O,S: connection drops
    O->>S: watch(prefix, fromRevision 126)
    S-->>O: put inv-4, revision 131
    O->>S: watch(prefix, fromRevision 90) after long outage
    S-->>O: compacted, relist required
```

订单服务从修订 120 处的一个一致快照开始，然后从 121 开始监视。当一个库存实例的租约到期时，存储删除它的键，并在修订 125 处推送这次删除。在一次短暂的断开之后，客户端从 126 恢复，并收到它错过的东西。在一次长时间的中断之后，请求的修订比服务器的历史更老，所以客户端必须重新列出。

## 示例

存储接口对应着 etcd 的范围和监视操作。客户端保存一个本地映射，按顺序应用事件，忽略重复的事件，并在被告知它的修订已被压缩时重新列出。

```typescript
import { setTimeout as sleep } from "node:timers/promises";

export type WatchEvent =
  | { type: "put"; key: string; value: string; revision: number }
  | { type: "delete"; key: string; revision: number };

export class CompactedError extends Error {
  constructor(public readonly compactRevision: number) {
    super(`requested revision is older than compacted revision ${compactRevision}`);
  }
}

export interface CoordinationStore {
  range(prefix: string): Promise<{ entries: Map<string, string>; revision: number }>;
  /** Streams events with revision >= fromRevision until the signal aborts. */
  watch(prefix: string, fromRevision: number, signal: AbortSignal): AsyncIterable<WatchEvent>;
}

export class WatchedPrefix {
  private view = new Map<string, string>();
  private lastRevision = 0;
  private readonly controller = new AbortController();

  constructor(
    private readonly store: CoordinationStore,
    private readonly prefix: string,
    private readonly onChange: (view: ReadonlyMap<string, string>) => void,
  ) {}

  snapshot(): ReadonlyMap<string, string> {
    return this.view;
  }

  async start(): Promise<void> {
    await this.relist();
    void this.loop();
  }

  stop(): void {
    this.controller.abort();
  }

  private async relist(): Promise<void> {
    const { entries, revision } = await this.store.range(this.prefix);
    this.view = new Map(entries);
    this.lastRevision = revision;
    this.onChange(this.view);
  }

  private async loop(): Promise<void> {
    let backoffMs = 100;
    while (!this.controller.signal.aborted) {
      try {
        const events = this.store.watch(this.prefix, this.lastRevision + 1, this.controller.signal);
        for await (const event of events) {
          this.apply(event);
          backoffMs = 100;
        }
      } catch (error) {
        if (this.controller.signal.aborted) return;
        if (error instanceof CompactedError) {
          await this.relist(); // history is gone: start from a fresh snapshot
          continue;
        }
        await sleep(backoffMs); // connection lost: resume from lastRevision + 1
        backoffMs = Math.min(backoffMs * 2, 5_000);
      }
    }
  }

  private apply(event: WatchEvent): void {
    if (event.revision <= this.lastRevision) return; // duplicate after a resume
    if (event.type === "put") this.view.set(event.key, event.value);
    else this.view.delete(event.key);
    this.lastRevision = event.revision;
    this.onChange(this.view);
  }
}
```

一个内存存储展示了服务器端：一个带有压缩的修订化历史，以及先从历史、再从实时流中获得供给的监视者。

```typescript
type Listener = (event: WatchEvent) => void;

export class InMemoryStore implements CoordinationStore {
  private readonly data = new Map<string, string>();
  private readonly history: WatchEvent[] = [];
  private readonly listeners = new Set<Listener>();
  private revision = 0;
  private compactedThrough = 0;

  put(key: string, value: string): void {
    this.data.set(key, value);
    this.publish({ type: "put", key, value, revision: ++this.revision });
  }

  delete(key: string): void {
    if (this.data.delete(key)) this.publish({ type: "delete", key, revision: ++this.revision });
  }

  compact(throughRevision: number): void {
    this.compactedThrough = throughRevision;
    while (this.history.length && this.history[0].revision <= throughRevision) this.history.shift();
  }

  async range(prefix: string) {
    const entries = new Map([...this.data].filter(([k]) => k.startsWith(prefix)));
    return { entries, revision: this.revision };
  }

  async *watch(prefix: string, fromRevision: number, signal: AbortSignal): AsyncIterable<WatchEvent> {
    if (fromRevision <= this.compactedThrough) throw new CompactedError(this.compactedThrough);
    const queue: WatchEvent[] = this.history.filter((e) => e.revision >= fromRevision);
    let wake: (() => void) | undefined;
    const listener: Listener = (e) => { queue.push(e); wake?.(); };
    this.listeners.add(listener);
    signal.addEventListener("abort", () => wake?.());
    try {
      while (!signal.aborted) {
        const next = queue.shift();
        if (next) {
          if (next.key.startsWith(prefix)) yield next;
          continue;
        }
        await new Promise<void>((resolve) => (wake = resolve));
      }
    } finally {
      this.listeners.delete(listener);
    }
  }

  private publish(event: WatchEvent): void {
    this.history.push(event);
    for (const listener of this.listeners) listener(event);
  }
}

// Usage: an order service tracking inventory instances.
const store = new InMemoryStore();
store.put("/services/inventory/inv-1", "10.0.1.11:8080");
store.put("/services/inventory/inv-2", "10.0.1.12:8080");

const inventory = new WatchedPrefix(store, "/services/inventory/", (view) =>
  console.log("inventory instances:", [...view.values()]),
);
await inventory.start();

store.put("/services/inventory/inv-3", "10.0.1.13:8080");
store.delete("/services/inventory/inv-1"); // its lease expired
store.put("/services/payments/pay-1", "10.0.2.21:8080"); // other prefix: not delivered
await sleep(10);
inventory.stop();
```

应用程序在每一个请求上都读取 `inventory.snapshot()`；它从不等待网络。保持最新的代价是每一次实际变更一个事件，而不是每个客户端每个轮询间隔一次完整读取。

## 何时使用

- 许多客户端需要追踪一小组缓慢变化的共享状态：服务成员关系、领导者身份、配置、功能标志、锁持有者。
- 客户端必须对变更迅速作出反应，例如停止路由到一个死掉的实例，或者在一个锁被释放后立即尝试获取它。
- 你的协调存储已经为变更分配了修订（etcd、ZooKeeper、Kubernetes API 服务器、Consul）。
- 在所要求的新鲜度之下，轮询要么代价太高，要么会错过短暂存在的中间状态。
- 你在构建对期望状态与实际状态进行协调的控制器，并需要一个针对键的一个子集的可靠变更源。

## 何时不使用

- 状态不断地变化（每请求计数器、指标）。监视流会把几乎每一次写入都带给每一个监视者；使用一个专门构建的数据管道。
- 数据很大，或者属于一个业务数据库而不是一个协调存储。把业务变更以流的方式传送给其他服务是[变更数据捕获](../变更数据捕获/)或[事件携带状态转移](../事件携带状态转移/)。
- 几秒钟的陈旧性没有问题，而客户端很少。一次简单的定期读取更容易运维和推理。
- 你无法承受来自每一个客户端的长期存活连接（某些无服务器环境、没有代理层的超大规模客户端群）。
- 客户端需要对每一次变更进行恰好一次的业务处理。一个监视告诉你的是状态现在是什么；它不是一个持久的工作队列。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 变更在几毫秒之内到达客户端 | 每一个监视者都持有一条连接和一个服务器端的登记 |
| 负载随变更的速率而伸缩，而不是随客户端数量乘以轮询速率 | 有界的历史意味着长时间断开连接的客户端必须重新列出 |
| 修订让断开之后的恢复变得无损而有序 | 客户端逻辑很微妙：列出、监视、去重、恢复、重新列出 |
| 捕获每一次已提交的转换，而这是轮询可能会错过的 | 一阵突发的变更会同时扇出给每一个监视者 |
| 天然地与用于临时注册的租约相结合 | 如果服务器合并事件，客户端可能会错过中间状态 |

核心矛盾在于服务器内存与客户端恢复成本之间。一段长的保留历史让客户端在长时间的中断之后无需重新列出就能恢复，但服务器要在内存和磁盘上为之付出代价。一段短的历史让服务器保持精简，但会迫使更多的完整重新列出，而这恰恰在一次中断之后许多客户端同时重新连接时伤害最大。根据你的典型断开时长来设定历史的大小，并让重新列出变得廉价，例如通过对大的范围进行分页。

## 实现要点

- **永远不要跳过列出。** 一个没有从同一个修订开始的快照的监视会留下缺口。Kubernetes 的 informer 和 etcd 客户端都是出于这个原因遵循先列出再监视的方式。
- **按修订去重。** 在一次恢复之后，服务器可能会重放客户端已经应用过的事件。忽略任何位于最后应用的修订或以下的事件，可以让客户端是幂等的。
- **显式地处理压缩。** etcd 会返回一个已压缩修订的错误，而 Kubernetes API 会返回带有“expired”原因的 HTTP 410 Gone；两者的意思都是“立即重新列出”。
- **发送进度通知。** 如果一个客户端监视的是一个安静的前缀，它的最后修订会落后于存储的修订，并很快被压缩掉。etcd 的进度通知和 Kubernetes 的书签可以在没有真实变更的情况下推进客户端的修订。
- **了解你的服务器的监视语义。** 经典的 ZooKeeper 监视是一次性的：它们只触发一次，并且必须被重新登记，所以客户端要重新读取，以避免错过两者之间的变更。更新的 ZooKeeper 版本增加了持久监视。
- **谨慎地从追随者进行监视。** 从追随者副本提供监视可以分散负载，但一个滞后的追随者会延迟投递事件。确保事件只在副本应用了它们之后才被投递。
- **检测死掉的流。** 一条半开的 TCP 连接看起来可能还是活着的。在监视流上使用一个[心跳](../心跳/)或保活，并在它停止时重新连接。
- **分散重新连接。** 在一次服务器重启之后，成千上万个监视者会同时重新连接。加上带有抖动的退避，就像示例中翻倍的延迟开始做的那样。

## 已知应用

- etcd 在 gRPC 流之上提供了一个监视 API，带有修订、前缀监视、压缩错误和进度通知。
- Kubernetes API 服务器使用 `resourceVersion` 在每一种资源类型上暴露监视；client-go 的 informer 用本地缓存实现了先列出再监视。
- Apache ZooKeeper 支持对 znode 的监视，Hunt 及其同事把这描述为无需轮询就能构建协调方案的核心。
- Google 的 Chubby 为文件内容变更、锁获取和主节点故障转移向客户端投递事件通知。
- HashiCorp Consul 支持以一个索引为键的阻塞查询，这是同一个思想的一种长轮询形式。

## 相关模式

- [租约](../租约/)：被监视的注册通常附加在租约上，所以一个死掉的客户端的键会被删除，而监视者会听说这件事。
- [复制日志](../复制日志/)：监视事件所据以构建的、已提交的有序变更的来源。
- [版本化值](../版本化值/)：存储让恢复和去重成为可能的修订。
- [心跳](../心跳/)：检测断开的监视流和死掉的客户端。
- [领导者选举](../领导者选举/)：追随者监视领导者键，以迅速得知领导地位的变化。
- [单套接字通道](../单套接字通道/)：一个客户端的监视事件通常在一条有序的连接上传输。
- [变更数据捕获](../变更数据捕获/)：面向业务数据库的类似思想，为下游系统而不是协调客户端提供数据。
- [事件携带状态转移](../事件携带状态转移/)：服务把状态变更作为事件发布；状态监视则是让客户端订阅一个共享的存储。

## 参考文献与延伸阅读

- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。<https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi，“State Watch”，martinfowler.com。<https://martinfowler.com/articles/patterns-of-distributed-systems/state-watch.html>
- Patrick Hunt、Mahadev Konar、Flavio P. Junqueira 和 Benjamin Reed，“ZooKeeper: Wait-free coordination for Internet-scale systems”，USENIX ATC 2010。<https://www.usenix.org/legacy/event/atc10/tech/full_papers/Hunt.pdf>
- Mike Burrows，“The Chubby lock service for loosely-coupled distributed systems”，OSDI 2006。<https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/>
- etcd 文档，“etcd API”（监视 API）。<https://etcd.io/docs/v3.5/learning/api/>
- Kubernetes 文档，“Kubernetes API Concepts”（高效地检测变更）。<https://kubernetes.io/docs/reference/using-api/api-concepts/>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年（观察者模式）。
- Wikipedia，“Observer pattern”。<https://en.wikipedia.org/wiki/Observer_pattern>
