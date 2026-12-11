---
title: 主从复制
slug: 主从复制
category: distributed-systems
kind: pattern
summary: 把每一次写入都发送给一个主节点，由它把它的变更以流的方式传送给只读的副本，这些副本提供读取，并为故障转移做好准备。
aliases:
  - 基于领导者的复制
  - 主从复制
  - 主备复制
  - 单主复制
  - Leader-Based Replication
  - Master-Slave Replication
  - Active-Passive Replication
  - Single-Leader Replication
tags:
  - replication
  - databases
  - high-availability
  - read-scaling
related:
  - 领导者与追随者
  - 领导者选举
  - 追随者读取
  - 预写日志
  - 复制日志
  - 多主复制
  - 无主复制
  - 防护令牌
---
# 主从复制

## 概要

一个节点，即主节点，接受所有的写入，并把它们记录在一个有序的变更日志中。副本复制那个日志，并以同样的顺序应用它，所以它们会稍晚一些持有同样的数据。客户端向主节点写入，可以从任何副本读取，而当主节点死掉时，一个副本会被提升来接替它的位置。

## 别名

基于领导者的复制（leader-based replication）、单主复制（single-leader replication）、主备复制（active-passive replication），以及（在较老的文档中）master-slave 复制。Kleppmann 的 *Designing Data-Intensive Applications* 使用“leader”和“follower”；大多数数据库产品现在说“primary”和“replica”或“standby”。

## 意图

以一个单一的、明确的写入顺序让一个数据集的好几份副本保持同步，使你可以扩展读取、挺过一台机器的丢失，并把数据放在靠近读取者的地方，而永远不必解决相互冲突的写入。

## 问题

设想一家运行在一台 PostgreSQL 服务器上的在线书店。目录页面、搜索和订单历史都从它读取，而结账向它写入。随着业务的增长，有两件事情出了问题。

第一，读取淹没了服务器。百分之九十五的查询是读取，而在一次促销期间，CPU 一直处于 100%，而结账写入排在目录查找之后。你可以买一台更大的机器，但存在一个上限，而在接近那个上限时价格曲线会变得陡峭。

第二，服务器是一个单点故障。当它的磁盘控制器在凌晨 3 点发生故障时，商店会一直宕机，直到有人把昨晚的备份恢复到新的硬件上，而自那次备份以来接受的每一个订单都消失了。

你想要数据的更多副本，既为了分散读取，也为了挺过一次崩溃。然而，一旦你有了不止一份副本，你就必须回答一个困难的问题：如果两份副本都接受写入，当它们意见不一时会发生什么？最简单的答案是确保它们永远不可能意见不一。

## 背景与制约因素

- **读取的数量超过写入。** 大多数业务应用程序的读取远多于写入，所以读取容量是首先被耗尽的东西。
- **写入需要一个顺序。** 诸如“库存不能低于零”或唯一的电子邮件地址之类的约束，在一个节点按顺序看到每一次写入时很容易强制执行，否则就很困难。
- **针对硬件丢失的持久性。** 在另一台机器上，理想情况下是在另一个故障域中的一份副本，把一次磁盘故障变成一次故障转移，而不是一次恢复。
- **复制的延迟。** 为每一次写入等待副本的确认会让写入变慢；不等待则意味着一个副本可能会落后。
- **故障转移是有风险的。** 提升一个副本听起来很简单，但判定主节点真的已经死了，并确保它停止接受写入，是[分布式计算](https://en.wikipedia.org/wiki/Distributed_computing)中经典的难题之一。
- **应用程序的期望。** 用户期望看到他们刚刚写入的东西。一个陈旧的副本可能会打破这种期望。

## 解决方案

指定一个节点作为主节点。每一次写入都去往它。主节点在本地应用写入，并把它追加到一个变更流中，通常是它的[预写日志](https://en.wikipedia.org/wiki/Write-ahead_logging)或者一个逻辑的行变更日志。副本连接到主节点，接收那个流，并严格按照主节点产生它的顺序应用它。因为只有一个节点决定顺序，所以所有的副本都会经历同样的状态序列，没有需要解决的写入冲突。

复制可以是：

- **同步的**：主节点在确认提交之前，等待一个或多个副本的确认。如果主节点死掉了，你不会丢失任何已确认的写入，代价是写入延迟，以及在那个副本不可用时会被阻塞。
- **异步的**：主节点立即确认，而副本随后追上。写入很快，但一次故障转移可能会丢失最近的写入。
- **半同步的**：一个副本是同步的，其余的是异步的，所以至少有两个节点总是持有每一次已确认的写入。

参与者有：

- **主节点**：接受写入，定义它们的顺序，并发布变更流。
- **副本**：应用流，在被允许的情况下提供读取，并且是被提升的候选者。
- **变更流**：变更的有序日志，由一个诸如日志序列号（LSN）之类的位置来标识。
- **路由器**：把写入发送给主节点、把读取发送给副本的客户端库、代理或连接字符串逻辑。
- **故障转移协调者**：一份人工运行手册、一个集群管理器或者一个共识服务，它检测主节点的故障，提升一个副本，并让客户端重新指向。参见[领导者选举](../领导者选举/)。

## 结构

```mermaid
flowchart LR
    App[Application] -->|writes| Router
    App -->|reads| Router
    Router -->|INSERT, UPDATE, DELETE| Primary[(Primary)]
    Router -->|SELECT| R1[(Replica 1)]
    Router -->|SELECT| R2[(Replica 2)]
    Primary -->|change log, sync| R1
    Primary -->|change log, async| R2
    Coord[Failover coordinator] -.->|health checks| Primary
    Coord -.->|promote on failure| R1
```

应用程序与一个路由器对话。写入去往主节点，主节点把它的变更日志传送给两个副本；在这里，副本 1 是同步的，而副本 2 是异步的。读取去往副本。故障转移协调者监视主节点，并且如果它消失了，就提升同步的副本（它持有每一次已确认的写入），并把新的拓扑告诉路由器。

## 示例

使用异步副本时，应用层面最困难的问题是[复制滞后](https://en.wikipedia.org/wiki/Replication_(computing))：一位客户更新了他们的收货地址，页面从一个副本重新加载，而旧的地址出现了。下面的路由器通过在一次写入之后记住主节点的日志位置，并只从一个已经重放到至少那么远的副本读取，来给每一个会话提供读己之写的一致性。SQL 使用了 PostgreSQL 的 LSN 函数；客户端接口被有意地保持在最小限度。

```typescript
export interface SqlClient {
  query<Row>(sql: string, params?: unknown[]): Promise<Row[]>;
}

export interface Session {
  id: string;
  lastWriteLsn?: string; // primary log position after this session's latest write
}

export class ReplicationAwareRouter {
  private nextReplica = 0;

  constructor(
    private readonly primary: SqlClient,
    private readonly replicas: SqlClient[],
  ) {}

  async write<Row>(session: Session, sql: string, params: unknown[] = []): Promise<Row[]> {
    const rows = await this.primary.query<Row>(sql, params);
    const [{ lsn }] = await this.primary.query<{ lsn: string }>("SELECT pg_current_wal_lsn()::text AS lsn");
    session.lastWriteLsn = lsn;
    return rows;
  }

  async read<Row>(session: Session, sql: string, params: unknown[] = []): Promise<Row[]> {
    for (let attempt = 0; attempt < this.replicas.length; attempt++) {
      const replica = this.pickReplica();
      if (await this.hasCaughtUp(replica, session.lastWriteLsn)) {
        return replica.query<Row>(sql, params);
      }
    }
    // No replica has our writes yet: fall back to the primary rather than show stale data.
    return this.primary.query<Row>(sql, params);
  }

  private pickReplica(): SqlClient {
    const replica = this.replicas[this.nextReplica % this.replicas.length];
    this.nextReplica++;
    return replica;
  }

  private async hasCaughtUp(replica: SqlClient, lsn: string | undefined): Promise<boolean> {
    if (lsn === undefined) return true; // session has not written anything
    try {
      const [row] = await replica.query<{ ok: boolean }>(
        "SELECT pg_last_wal_replay_lsn() >= $1::pg_lsn AS ok",
        [lsn],
      );
      return row?.ok === true;
    } catch {
      return false; // treat an unreachable replica as not caught up
    }
  }
}
```

在一个账户服务中使用它：

```typescript
interface Address { line1: string; city: string; postalCode: string }

declare const primaryClient: SqlClient;
declare const replicaClients: SqlClient[];

const router = new ReplicationAwareRouter(primaryClient, replicaClients);

async function updateShippingAddress(session: Session, customerId: string, address: Address) {
  await router.write(
    session,
    "UPDATE customers SET line1 = $2, city = $3, postal_code = $4 WHERE id = $1",
    [customerId, address.line1, address.city, address.postalCode],
  );
}

async function loadAccountPage(session: Session, customerId: string) {
  // Guaranteed to include the address this session just saved.
  const [customer] = await router.read<{ line1: string; city: string }>(
    session,
    "SELECT line1, city FROM customers WHERE id = $1",
    [customerId],
  );
  return customer;
}
```

在一个 Web 应用程序中，会话的 `lastWriteLsn` 存放在一个 cookie 或服务器端的会话存储中，所以它可以跨请求、甚至跨应用程序实例保留下来。额外的 LSN 检查只需要一次廉价的查询；一个生产环境的路由器会把每一个副本的重放位置缓存几百毫秒，而不是在每一次读取时都去询问。

## 何时使用

- 你的工作负载以读取为主，而一个单一节点的读取容量是瓶颈。
- 你需要一个热备，使丢失一台服务器只需要几分钟的故障转移，而不是几个小时的恢复。
- 你需要强的不变式（唯一性、余额、库存水平），而用一个有序的写入流来强制执行它们是最简单的。
- 你希望分析、报告或备份针对一份副本运行，而不减慢生产环境的写入。
- 你的写入者集中在一个区域，或者你可以容忍写入的跨区域延迟。

## 何时不使用

- 写入吞吐量是瓶颈。副本只增加读取容量；每一次写入仍然落在一个节点上。转而对数据进行分区（参见[固定分区](../固定分区/)和[键范围分区](../键范围分区/)），每个分区一个主节点。
- 好几个区域中的用户必须以低延迟进行写入，或者必须在断开连接时继续写入。考虑[多主复制](../多主复制/)。
- 你无法接受在故障转移期间有任何写入不可用。考虑[无主复制](../无主复制/)，并接受它更弱的一致性。
- 你的读取必须总是最新的，而你无法绕开滞后进行路由。从主节点读取，或者使用同步复制，而这会削弱收益。
- 数据集很小，而一个托管数据库已经提供了满足你的恢复目标的备份和时间点恢复。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 没有写入冲突：一个节点对所有的写入进行排序 | 写入吞吐量受限于一个主节点所能处理的程度 |
| 简单的心智模型，几乎每一个数据库都支持 | 异步副本会提供陈旧的读取 |
| 读取容量通过增加副本来扩展 | 当复制是异步的时候，故障转移可能会丢失最近的写入 |
| 热备极大地缩短了恢复时间 | 故障转移很难安全地自动化；脑裂是一个真实的风险 |
| 副本可以承载备份、分析和报告 | 同步复制会增加延迟，并可能阻塞写入 |

核心矛盾在于写入路径上的持久性与延迟之间。同步复制保证一个被提升的副本拥有每一次已确认的写入，但每一次提交都要等待一次网络往返，而一个缓慢的副本会拖慢所有人。异步复制让写入保持快速，但最后几秒钟的写入可能会在一次故障转移中消失，并且从副本进行的读取可能是陈旧的。大多数团队会选定在一个区域之内使用半同步复制、在区域之间使用异步复制，然后用诸如上面的读己之写路由器之类的技术让应用程序能够容忍滞后。

## 实现要点

- **故障转移需要防护。** 一个只是变慢了而不是死掉了的主节点，可能会在一个副本被提升之后醒来并继续接受写入。那就是[脑裂](https://en.wikipedia.org/wiki/Split-brain_(computing))。通过让旧的主节点因为一个租约而失去它的角色、通过关闭它（STONITH，“shoot the other node in the head”），或者通过用一个[防护令牌](../防护令牌/)拒绝它的写入，来防止这种情况。
- **不要单独信任超时。** 一个在两秒钟停顿时就触发的故障检测器，会在垃圾回收停顿或网络抖动期间进行故障转移。根据一次不必要的故障转移的代价来调整超时。
- **监控滞后。** 以秒和字节为单位暴露副本的滞后，对它发出告警，并把严重滞后的副本移出读取池。
- **了解其他的一致性异常。** 除了读己之写之外，如果连续的读取打到了滞后程度不同的副本上，用户可能会看到时间倒流。把一个会话固定到一个副本上可以提供单调读。
- **语句复制与行复制的对比。** 复制 SQL 语句会在诸如 `now()` 或随机值之类的非确定性函数上出错；传送物理日志或逻辑行变更可以避免这一点。
- **重建副本。** 一个新的副本从一个标记了一个日志位置的一致快照开始，然后从那个位置开始以流的方式接收变更。
- **定期测试故障转移。** 一条从未在生产环境中运行过的故障转移路径，会在你需要它的时候失败。

## 已知应用

- 带有热备副本的 PostgreSQL 流复制。
- MySQL 的源-副本复制，包括半同步复制。
- MongoDB 副本集，它会自动选举一个主节点。
- Redis 复制，常常与用于故障转移的 Redis Sentinel 结合使用。
- Apache Kafka，其中每一个分区都有一个领导者副本和追随者副本。
- Microsoft SQL Server Always On 可用性组。

## 相关模式

- [领导者与追随者](../领导者与追随者/)：同一个思想的集群协调版本，通常建立在共识之上，使领导地位的变化是安全的；这个条目描述的是数据库复制拓扑。
- [领导者选举](../领导者选举/)：一个集群就哪一个副本成为新的主节点达成一致的方式。
- [追随者读取](../追随者读取/)：从副本提供读取，以及让这样做变得安全的一致性规则。
- [预写日志](../预写日志/)：大多数主节点传送给它们的副本的变更流。
- [复制日志](../复制日志/)：一个通过共识复制的日志，它消除了异步故障转移的数据丢失窗口。
- [多主复制](../多主复制/)：好几个节点接受写入，用冲突处理换取写入可用性。
- [无主复制](../无主复制/)：根本没有主节点；客户端向一个法定人数的副本写入。
- [防护令牌](../防护令牌/)：阻止一个被废黜的主节点在故障转移之后损坏数据。

## 参考文献与延伸阅读

- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，第 5 章“Replication”。<https://dataintensive.net/>
- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年；“Leader and Followers”模式可以在 martinfowler.com 上在线阅读。<https://martinfowler.com/articles/patterns-of-distributed-systems/leader-follower.html>
- PostgreSQL Global Development Group，“High Availability, Load Balancing, and Replication”，PostgreSQL 文档。<https://www.postgresql.org/docs/current/high-availability.html>
- PostgreSQL Global Development Group，“Log-Shipping Standby Servers”，PostgreSQL 文档。<https://www.postgresql.org/docs/current/warm-standby.html>
- MongoDB，“Replication”，MongoDB 手册。<https://www.mongodb.com/docs/manual/replication/>
- Redis，“Redis replication”，Redis 文档。<https://redis.io/docs/latest/operate/oss_and_stack/management/replication/>
- Douglas B. Terry、Alan J. Demers、Karin Petersen、Mike J. Spreitzer、Marvin M. Theimer 和 Brent B. Welch，“Session Guarantees for Weakly Consistent Replicated Data”，Proceedings of the Third International Conference on Parallel and Distributed Information Systems，1994 年。读己之写和单调读的起源。
- Microsoft，“Leader Election pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/leader-election>
- Wikipedia，“Replication (computing)”。<https://en.wikipedia.org/wiki/Replication_(computing)>
