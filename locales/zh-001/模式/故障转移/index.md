---
title: 故障转移
slug: 故障转移
category: resilience
kind: pattern
summary: 让一个关键组件的冗余副本保持就绪，检测活跃的那一个何时失败，并把工作切换到副本上，同时确保旧的那一个无法继续像仍在掌权那样行事。
aliases:
  - 主动-被动故障转移
  - 主备故障转移
  - 切换
  - Active-Passive Failover
  - Primary-Standby Failover
  - Switchover
tags:
  - availability
  - redundancy
  - disaster-recovery
  - distributed-systems
related:
  - 领导者选举
  - 主从复制
  - 防护令牌
  - 心跳
  - 静态稳定性
  - 健康端点监控
  - 回退
  - 租约
---
# 故障转移

## 概要

故障转移是把工作从一个失败的组件切换到一个能够完成同样工作的冗余备用组件上。一次完整的故障转移有四个步骤：检测出活跃的组件已经失败，决定切换是正确的应对，提升备用组件并把客户端重定向到它，以及隔离旧的组件，使它无法继续接受工作。大部分的困难，以及大部分由故障转移本身引起的中断，都存在于检测和隔离这两个步骤之中。

## 别名

主动-被动故障转移（Active-passive failover）、主备故障转移（primary-standby failover）。一次计划好的、有意的切换（为了维护或演练）常常被称为*切换*（switchover）；在原来的组件恢复之后再切换回去则是*故障回切*（failback）。

## 意图

在失去一个无法简单地被重试的组件（例如一个主数据库、一个负载均衡器或一整个数据中心）之后，通过把它的角色转移到一个事先准备好的等价组件上，迅速地恢复服务。

## 问题

一家在线商店把它的订单保存在一个单一的主数据库中。另一个可用区中的一台备用服务器通过[主从复制](../主从复制/)从主数据库接收一个连续的变更流。凌晨 2:13，主数据库的磁盘控制器失败了。每一次写入都失败了，结账停止了，而值班工程师被呼叫了。

接下来发生的事情决定了中断的时长。如果提升备用节点是一份四十个步骤的运维手册，商店就会宕机一个小时。如果提升是自动的，商店可能会在三十秒之内恢复，而这正是微妙的问题开始的地方。主数据库真的死了吗，还是监视器的网络链路不稳定？如果旧的主数据库仍然活着，而一些应用服务器仍在向它写入，你现在就有了两个都在接受订单的主数据库，这种情况被称为[脑裂](https://en.wikipedia.org/wiki/Split-brain_(computing))（split-brain）。如果复制是异步的，在旧的主数据库上确认的最后几秒钟的订单永远没有到达备用节点；在提升之后，那些订单就丢失了，或者更糟糕的是，它们之后会回来并产生冲突。

GitHub 2018 年 10 月的事故显示了其中的利害。一次 43 秒的网络中断导致它的数据库工具提升了另一个区域中的副本；有些写入只落在了原来的主数据库上，而对两组数据进行调和导致了超过 24 小时的服务降级。故障转移是必不可少的，而一次草率的故障转移可能会把一次短暂的抖动变成一次漫长的中断。

## 背景与制约因素

- **有些组件无法被做成无状态的。** 一个数据库主节点、一个消息代理领导者或者一个支付硬件安全模块持有状态；你不能从零开始直接再启动一个。
- **检测是不确定的。** 在一个分布式系统中，一个缓慢的节点和一个死掉的节点从外部看起来是一样的。每一个检测器都在用速度换取误报。
- **复制是有滞后的。** 有了异步复制，备用节点会稍微落后一些；提升它会丢失其中的差异。同步复制避免了这一点，但会给每一次写入增加延迟。
- **两个领导者比没有领导者更糟。** 脑裂会以可能需要好几天才能理清的方式损坏数据。
- **恢复时间和恢复点都很重要。** [恢复时间目标](https://en.wikipedia.org/wiki/Recovery_time_objective)（RTO）限制了你可以宕机多久；[恢复点目标](https://en.wikipedia.org/wiki/Recovery_point_objective)（RPO）限制了你可以丢失多少数据。
- **备用节点要花钱，而且会腐化。** 一个从不服务流量的备用节点每天都要付费，并且可能在需要时无法工作。

## 解决方案

运行一个与活跃组件保持得足够接近、能够接管的备用节点，并把切换自动化（或者至少脚本化）。显式地设计这四个步骤中的每一个。

1. **检测。** 用一个[心跳](../心跳/)或从不止一个观察点进行的健康检查来监控活跃的组件。在宣布它死亡之前要求好几次连续的失败，使一个被丢弃的数据包不会触发一次故障转移。
2. **决定。** 通过一个单一的权威选出新的活跃组件：候选者之间的一次[领导者选举](../领导者选举/)、一个由共识支撑的协调存储，或者一个人。优先选择复制滞后最小的备用节点，并且如果数据丢失会超出你的 RPO，就拒绝提升一个落后太多的备用节点。
3. **提升并重定向。** 让备用节点变为可写的，然后把客户端指向它：更新一条 DNS 记录、移动一个虚拟 IP 地址、改变一个服务注册表中的值，或者让客户端自己发现当前的主节点。
4. **隔离。** 确保旧的活跃组件无法接受工作，即使它恢复回来。技术的范围从撤销它所持有的一个[租约](../租约/)，到让存储拒绝带有一个旧的[防护令牌](../防护令牌/)的写入，再到切断它的电源（STONITH：“shoot the other node in the head”，爆掉另一个节点的头）。

参与者有：

- **活跃（主）组件**：服务流量。
- **备用组件**：热备（正在运行、被复制、可以立即就绪）、温备（正在运行、需要一些准备）或冷备（按需从备份中配置出来）。越热越快，也越昂贵。
- **故障检测器**：看守着活跃的组件。
- **故障转移协调者**：做出单一的、权威的决定并记录下来，通常带有一个单调递增的纪元编号。
- **重定向机制**：客户端如何找到新的活跃组件。
- **隔离机制**：如何阻止旧的活跃组件采取行动。

故障转移位于好几个相关的模式之间。[主从复制](../主从复制/)产生了备用节点；故障转移使用它。[领导者选举](../领导者选举/)是让“决定”这一步变得安全的一种方式。[回退](../回退/)切换到一种*不同的*、通常是降级的行为（一个缓存的价格、一个默认值）；故障转移则切换到同一个组件的一个*等价的*副本上。[静态稳定性](../静态稳定性/)主张这样的设计：在其中故障转移无足轻重，因为每一个副本都已经在服务流量（主-主），并且容量已经被预先配置。诸如[蓝绿部署](../蓝绿部署/)之类的计划好的流量切换，为了发布而不是为了失败而使用同样的重定向机制。

## 结构

```mermaid
sequenceDiagram
    participant App as Order service
    participant Coord as Coordination store
    participant Ctl as Failover controller
    participant P as Primary (epoch 7)
    participant S as Standby
    App->>Coord: who is primary?
    Coord-->>App: P, epoch 7
    App->>P: write order (epoch 7)
    Ctl->>P: health check
    Note over P: disk controller fails
    Ctl->>P: health check (fails 3 times)
    Ctl->>S: check health and replication lag
    Ctl->>Coord: compare-and-set epoch 7 to 8, primary = S
    Ctl->>P: fence (best effort)
    Ctl->>S: promote with epoch 8
    Coord-->>App: change: S, epoch 8
    App->>S: write order (epoch 8)
```

协调存储是唯一的事实来源。控制器只在反复的失败之后才宣布主节点死亡，用一次会增加纪元的比较并设置记录下这个决定（使两个控制器无法都获胜），隔离旧的主节点，并提升备用节点。应用程序监视着存储并进行切换。纪元随每一次写入一起传递，所以一个醒过来的陈旧主节点可以被识别出来并被拒绝。

## 示例

这个 TypeScript 故障转移控制器管理着一对订单数据库。协调存储（etcd、ZooKeeper、Consul，或者一张带有条件更新的数据库表）提供比较并设置；数据库管理客户端包装了供应商的提升和隔离操作。

```typescript
export interface DbNode {
  id: string;
  host: string;
}

export interface ClusterState {
  primaryId: string;
  epoch: number; // increases on every failover; doubles as a fencing token
}

export interface CoordinationStore {
  read(): Promise<ClusterState>;
  compareAndSet(expectedEpoch: number, next: ClusterState): Promise<boolean>;
  watch(listener: (state: ClusterState) => void): void;
}

export interface DatabaseAdmin {
  ping(node: DbNode, signal: AbortSignal): Promise<void>;
  replicationLagBytes(node: DbNode): Promise<number>;
  promote(node: DbNode, epoch: number): Promise<void>;
  fence(node: DbNode, epoch: number, signal: AbortSignal): Promise<void>;
}

export interface FailoverOptions {
  failureThreshold: number;  // consecutive failed checks before acting
  checkTimeoutMs: number;
  maxLagBytes: number;       // refuse promotions that would lose more than this (the RPO)
  cooldownMs: number;        // minimum time between failovers, to prevent flapping
}

export class FailoverController {
  private consecutiveFailures = 0;
  private lastFailoverAt = 0;

  constructor(
    private readonly nodes: Map<string, DbNode>,
    private readonly store: CoordinationStore,
    private readonly admin: DatabaseAdmin,
    private readonly options: FailoverOptions,
    private readonly alert: (message: string) => void,
  ) {}

  async check(): Promise<void> {
    const state = await this.store.read();
    const primary = this.nodes.get(state.primaryId);
    if (!primary) throw new Error(`unknown primary ${state.primaryId}`);

    try {
      await this.admin.ping(primary, AbortSignal.timeout(this.options.checkTimeoutMs));
      this.consecutiveFailures = 0;
      return;
    } catch {
      this.consecutiveFailures++;
    }
    if (this.consecutiveFailures < this.options.failureThreshold) return;
    if (Date.now() - this.lastFailoverAt < this.options.cooldownMs) {
      this.alert("primary unhealthy but failover is in cooldown; human decision needed");
      return;
    }
    await this.failOver(state, primary);
  }

  private async failOver(state: ClusterState, oldPrimary: DbNode): Promise<void> {
    const candidate = await this.pickCandidate(oldPrimary.id);
    if (!candidate) {
      this.alert("primary down and no standby is healthy and caught up; not failing over");
      return;
    }

    const next: ClusterState = { primaryId: candidate.id, epoch: state.epoch + 1 };
    if (!(await this.store.compareAndSet(state.epoch, next))) return; // another controller acted

    try {
      await this.admin.fence(oldPrimary, next.epoch, AbortSignal.timeout(this.options.checkTimeoutMs));
    } catch {
      // Unreachable nodes cannot be fenced directly; the epoch check on writes still protects us.
    }
    await this.admin.promote(candidate, next.epoch);
    this.consecutiveFailures = 0;
    this.lastFailoverAt = Date.now();
    this.alert(`failed over from ${oldPrimary.id} to ${candidate.id} (epoch ${next.epoch})`);
  }

  private async pickCandidate(excludeId: string): Promise<DbNode | undefined> {
    let best: { node: DbNode; lag: number } | undefined;
    for (const node of this.nodes.values()) {
      if (node.id === excludeId) continue;
      try {
        await this.admin.ping(node, AbortSignal.timeout(this.options.checkTimeoutMs));
        const lag = await this.admin.replicationLagBytes(node);
        if (lag <= this.options.maxLagBytes && (!best || lag < best.lag)) best = { node, lag };
      } catch {
        // unhealthy standby; skip it
      }
    }
    return best?.node;
  }
}
```

应用程序一侧跟随协调存储，并随每一次写入发送纪元。数据库（或者它前面的一个轻量代理）会拒绝那些纪元低于它见过的最高纪元的写入，而这正是阻止一个复活的旧主节点接受订单的东西。

```typescript
export interface Order {
  id: string;
  customerId: string;
  totalCents: number;
}

export class StaleEpochError extends Error {}

export interface OrdersConnection {
  insertOrder(order: Order, epoch: number): Promise<void>; // throws StaleEpochError if fenced
}

export class OrderRepository {
  private state: ClusterState;

  constructor(
    initial: ClusterState,
    store: CoordinationStore,
    private readonly connect: (nodeId: string) => OrdersConnection,
  ) {
    this.state = initial;
    store.watch((next) => {
      if (next.epoch > this.state.epoch) this.state = next;
    });
  }

  async save(order: Order): Promise<void> {
    const { primaryId, epoch } = this.state;
    try {
      await this.connect(primaryId).insertOrder(order, epoch);
    } catch (error) {
      if (error instanceof StaleEpochError && this.state.epoch > epoch) {
        // A failover happened while we were writing; retry once on the new primary.
        await this.connect(this.state.primaryId).insertOrder(order, this.state.epoch);
        return;
      }
      throw error;
    }
  }
}

declare const nodes: Map<string, DbNode>;
declare const store: CoordinationStore;
declare const admin: DatabaseAdmin;
declare const pager: { page(message: string): void };
declare function openConnection(nodeId: string): OrdersConnection;

const controller = new FailoverController(nodes, store, admin, {
  failureThreshold: 3,
  checkTimeoutMs: 2_000,
  maxLagBytes: 1_048_576,
  cooldownMs: 15 * 60_000,
}, (message) => pager.page(message));
setInterval(() => void controller.check().catch((e: unknown) => pager.page(String(e))), 5_000);

const orders = new OrderRepository(await store.read(), store, openConnection);
await orders.save({ id: "ord_8812", customerId: "cus_42", totalCents: 12_500 });
```

这段代码中的三个选择承担了大部分的安全性。失败阈值和超时意味着一次真正的故障转移大约需要十五秒，这比它可能达到的速度更慢，但在一次抖动上触发的可能性要小得多。冷却期意味着控制器不会来回摆动；十五分钟之内的第二次失败会交给一个人处理。而通过比较并设置记录下来、并在每一次写入时被检查的纪元，让脑裂变得可以被检测出来并且无害，即使旧的主节点无法被触及以对它进行隔离。`save` 中的重试之所以是安全的，只是因为插入一个有着固定 ID 的订单是幂等的。

## 何时使用

- 一个有状态的组件（数据库主节点、代理领导者、单例调度器）是一个[单点故障](https://en.wikipedia.org/wiki/Single_point_of_failure)，并且无法被廉价地做成主-主的。
- 你的 RTO 比修复或重建失败的组件所需的时间更短。
- 你可以通过同步的或低滞后的异步复制，让一个备用节点在状态上保持得足够接近，以满足你的 RPO。
- 作为一个[灾难恢复](https://en.wikipedia.org/wiki/Disaster_recovery)计划的一部分，你需要对一整个站点或区域失败的韧性。
- 你有一个可靠的权威来做出决定（一个共识存储、一个云托管服务，或者一个值班的人）。

## 何时不使用

- 组件是无状态的。转而在一个负载均衡器后面运行好几个实例；没有什么需要故障转移的。
- 你可以用预先配置的容量运行主-主。[静态稳定性](../静态稳定性/)完全避免了失败时的模式切换。
- 你无法隔离旧的主节点，也无法检测出陈旧的写入。没有隔离的自动故障转移有着脑裂的风险；在你能做到之前，让故障转移保持手动。
- 数据丢失是不可接受的，而复制是异步的。要么转向同步复制，要么让故障转移成为一个明确接受数据丢失的人工决定。
- 所谓的“失败”实际上是负载下的缓慢。故障转移到一个相同的备用节点只会转移过载；使用[减载](../减载/)或容量变更。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在几秒或几分钟而不是几小时之内恢复服务 | 备用容量要付费，并且常常闲置 |
| 能在硬件、可用区或区域丢失中存活下来 | 错误的检测会导致不必要的故障转移，每一次都带有风险以及可能的数据丢失 |
| 得到托管数据库、DNS 服务和集群管理器的良好支持 | 没有仔细的隔离，脑裂是可能发生的 |
| 通过计划好的切换让维护变得更容易 | 异步复制意味着最近的写入可能会丢失 |
| 可以针对 RTO 和 RPO 进行演练和度量 | 很少被演练的路径会坏掉；未经测试的故障转移常常在需要时失败 |

核心矛盾在于速度与确定性之间。一个快速的检测器会缩短中断，但会在暂时的抖动上进行故障转移，而每一次故障转移都带有风险：丢失的写入、冷的缓存、重新连接缓慢的客户端。一个谨慎的检测器会避免误报，但会拉长真正的中断。根据你的 RTO 调整阈值，不管速度如何都用纪元和隔离来保护正确性，并定期演练故障转移，使这条路径被确认是可以工作的。许多团队在一个可用区之内（那里风险较低）把检测和提升自动化，而让跨区域的故障转移保持为一个人工决定。

## 实现要点

- **用令牌进行隔离，而不是寄希望于运气。** 杀死旧的进程只是尽力而为。一个由存储层检查的单调递增的纪元才是真正防止脑裂的东西。参见[防护令牌](../防护令牌/)。
- **用一个法定人数来做出决定。** 一个位于网络分区一侧的单一监视器会在主节点正常的情况下欣然提升一个备用节点。从多个观察点进行检测，并通过一个由共识支撑的存储来做出决定。
- **防止来回摆动。** 要求好几次连续的失败，强制执行一个冷却期，并且不要自动地进行故障回切；故障回切是一次计划好的切换。
- **注意客户端的缓存。** 基于 DNS 的重定向受到存活时间值以及那些会永远缓存地址的客户端的限制。让 TTL 保持很短，或者让客户端通过一个注册表或托管端点查找主节点。
- **预热备用节点。** 一个有着冷缓存的被提升的备用节点可能会在满负载之下崩溃。给它发送一些读取流量，或者预热缓存，使它做好准备。
- **定期演练。** 运行计划好的切换、[演练日](../演练日/)和[混沌工程](../混沌工程/)实验。度量实际的 RTO 和 RPO，而不是设计文档中的数字。
- **记录决定。** 为每一次故障转移记录纪元、原因以及度量出的复制滞后，使事后的数据调和成为可能。

## 已知应用

- Amazon RDS 多可用区部署在另一个可用区中保持一个同步的备用节点，并自动进行故障转移，更新数据库端点的 DNS 记录。
- Patroni 使用一个分布式配置存储（etcd、Consul、ZooKeeper 或 Kubernetes）作为领导权的事实来源，来管理 PostgreSQL 的高可用性。
- Redis Sentinel 监控 Redis 主节点，通过一个哨兵的法定人数就失败达成一致，并提升一个副本。
- Amazon Route 53 的 DNS 故障转移会在主端点上的健康检查失败时把流量路由到一个次要端点。
- keepalived 使用 VRRP（虚拟路由器冗余协议，RFC 5798）在主机之间移动一个虚拟 IP 地址。
- Pacemaker 集群在移动一个失败节点的资源之前，使用 STONITH 隔离设备关闭它的电源。

## 相关模式

- [领导者选举](../领导者选举/)：决定哪个节点成为活跃节点的一种安全方式。
- [主从复制](../主从复制/)：让备用节点的数据保持最新；它的滞后决定了你的 RPO。
- [防护令牌](../防护令牌/)：拒绝来自一个被废黜的主节点的工作，是防御脑裂的关键。
- [租约](../租约/)：有时间限制的权力，如果持有者沉默了，它会自行过期。
- [心跳](../心跳/)：触发故障转移的常用故障检测器。
- [静态稳定性](../静态稳定性/)：偏好那种没有故障转移步骤可能出错的主-主设计。
- [健康端点监控](../健康端点监控/)：DNS 和负载均衡器用来进行故障转移的健康检查。
- [回退](../回退/)：切换到不同的、降级的行为，而不是一个等价的副本。

## 参考文献与延伸阅读

- Wikipedia，“Failover”。<https://en.wikipedia.org/wiki/Failover>
- Microsoft，“Architecture strategies for disaster recovery”，Azure Well-Architected Framework。<https://learn.microsoft.com/en-us/azure/well-architected/reliability/disaster-recovery>
- Microsoft，“Architecture strategies for designing for redundancy”，Azure Well-Architected Framework。<https://learn.microsoft.com/en-us/azure/well-architected/reliability/redundancy>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年，第 5 章“Replication”（参见“Handling Node Outages”）。<https://dataintensive.net/>
- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。介绍了领导者选举、代时钟和租约。<https://martinfowler.com/articles/patterns-of-distributed-systems/>
- GitHub，“October 21 post-incident analysis”，The GitHub Blog，2018 年。<https://github.blog/2018-10-30-oct21-post-incident-analysis/>
- PostgreSQL 文档，“Failover”。<https://www.postgresql.org/docs/current/warm-standby-failover.html>
- Amazon Web Services，“Creating Amazon Route 53 health checks”（包括 DNS 故障转移），Amazon Route 53 开发人员指南。<https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/dns-failover.html>
- S. Nadas（编），“Virtual Router Redundancy Protocol (VRRP) Version 3 for IPv4 and IPv6”，RFC 5798，IETF，2010 年。<https://www.rfc-editor.org/rfc/rfc5798>
