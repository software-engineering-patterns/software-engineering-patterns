---
title: 兰波特时钟
slug: 兰波特时钟
category: distributed-systems
kind: pattern
summary: 用一个逻辑计数器对跨节点的事件进行排序，每一个节点在每一个事件上递增它，并把它推进到超过它收到的任何更大的值，使原因总是得到比它们的结果更小的时间戳。
aliases:
  - 兰波特时间戳
  - 逻辑时钟
  - Lamport timestamp
  - Logical clock
tags:
  - logical-time
  - causality
  - ordering
  - distributed-systems
related:
  - 混合逻辑时钟
  - 版本向量
  - 代时钟
  - 版本化值
  - 复制日志
  - 法定人数
  - 无主复制
---
# 兰波特时钟

## 概要

兰波特时钟是由每一个节点保存的一个整数计数器。节点为每一个本地事件递增它，随每一条消息发送它，并在收到一条消息时把它的计数器设置为它自己的值与收到的值中较大的那一个再加一。由此得到的时间戳尊重因果关系：如果一个事件可能影响了另一个事件，那么第一个事件得到的数字更小。用节点 ID 打破平局，你就得到了一个所有节点都认同的、所有事件的[全序](https://en.wikipedia.org/wiki/Total_order)，而无需信任任何物理时钟。

## 别名

兰波特时间戳（Lamport timestamp）、标量逻辑时钟（scalar logical clock）。“逻辑时钟”是任何对事件而不是对秒进行计数的时钟的通称；兰波特 1978 年的论文引入了这个思想。

## 意图

只使用计数器以及系统已经在发送的消息，给一个分布式系统中的每一个事件一个与因果关系相一致的时间戳。

## 问题

考虑一个运行在一个负载均衡器之后的两台服务器上的订单服务，每一台服务器都把订单状态存储在它自己的副本中。一位客户支持人员把订单 7731 标记为“暂缓”，而这个请求落在了服务器 1 上。一秒钟之后，这位支持人员点击了“放行”，而负载均衡器把那个请求发送给了服务器 2。在复制期间，两台服务器都得知了这两次更新。哪一个获胜？

如果每一台服务器都用它的挂钟给写入盖上戳记，答案就取决于[时钟同步](https://en.wikipedia.org/wiki/Clock_synchronization)。服务器 2 的时钟比服务器 1 的慢 400 毫秒，所以“放行”得到了一个比“暂缓”更早的时间戳，而系统得出结论说订单应当保持暂缓。支持人员亲眼看着放行发生，而现在却看到它被撤销了。传输中没有丢失任何东西；问题在于挂钟无法表达“这件事因为那件事而发生”。

支持人员的第二次点击是第一次点击的一个结果：支持人员在点击“放行”之前看到了“暂缓”的响应。那种关系就是兰波特所说的[先发生于](https://en.wikipedia.org/wiki/Happened-before)（happened-before）。你需要尊重这种关系的时间戳，而不管石英晶体怎么说。

## 背景与制约因素

- **物理时钟会漂移和跳变。** 即使有 NTP，几毫秒到几秒的偏差也是正常的，而校正可能会让时间倒退。
- **因果关系通过消息流动。** 如果信息从事件 A 传递到了事件 B，B 就必须被排在 A 之后。
- **许多系统需要一个单一的顺序。** 应用写入的副本、被合并的日志以及被授予的锁，都需要每一个节点都认同同一个序列。
- **开销必须很小。** 一个时间戳会被附加到每一条消息和每一个存储的值上。
- **并发的事件是存在的。** 两个之间没有任何信息流动的事件没有“真正的”顺序；任何顺序都是可以接受的，只要每个人都选择同一个顺序。

## 解决方案

每一个节点保存一个初始值为零的整数，并遵循三条规则：

1. **在每一个本地事件之前**（一次写入、一次状态变化），递增计数器，并用新的值给事件盖上戳记。
2. **在发送一条消息时**，包含当前的计数器。
3. **在收到一条带有时间戳 `t` 的消息时**，把计数器设置为 `max(counter, t) + 1`，并用它给接收事件盖上戳记。

这些规则保证了时钟条件：如果事件 `a` 先发生于事件 `b`，那么 `C(a) < C(b)`。为了得到一个全序，比较 `(counter, nodeId)` 这一对：先比较计数器，节点 ID 只用来打破平局。

反过来则不成立。`C(a) < C(b)` 并不能告诉你 `a` 导致了 `b`；这两个事件可能是并发的，只是恰好有那样的数字。这是这个模式决定性的局限，也是[版本向量](../版本向量/)之所以存在的原因。

参与者有：

- **时钟**：每个节点的计数器及其三条规则。
- **时间戳**：附加在事件和存储的值上的计数器与节点 ID 这一对。
- **消息**：在节点之间携带时间戳。客户端也算作节点：一个记住它所看到过的最高时间戳、并随它的下一个请求发送它的客户端，让因果关系可以通过客户端流动，而这正是支持人员的点击所需要的。

## 结构

```mermaid
sequenceDiagram
    participant S1 as Server 1 (clock 6)
    participant Agent as Support agent
    participant S2 as Server 2 (clock 3)
    Agent->>S1: hold order 7731
    Note over S1: clock = 7, write stamped (7, s1)
    S1-->>Agent: ok, timestamp 7
    Agent->>S2: release order 7731, seen 7
    Note over S2: clock = max(3, 7) + 1 = 8, write stamped (8, s2)
    S2-->>Agent: ok, timestamp 8
    Note over S1,S2: replication: (8, s2) > (7, s1), "release" wins everywhere
```

服务器 1 用 7 给暂缓盖上戳记。支持人员的客户端记住了 7，并随放行一起发送它。服务器 2 自己的计数器只有 3，但规则 `max(3, 7) + 1` 把它推进到 8。当副本交换写入时，两者都看到 `(8, s2)` 晚于 `(7, s1)`，所以两者都确定为“已放行”，与支持人员所做的事情相符。

## 示例

时钟本身只有几行代码。有趣的部分在于把它贯穿到服务器和客户端之中，使因果关系真正地传递下去。

```typescript
export interface LamportTimestamp {
  readonly counter: number;
  readonly nodeId: string;
}

export function compareTimestamps(a: LamportTimestamp, b: LamportTimestamp): number {
  if (a.counter !== b.counter) return a.counter - b.counter;
  return a.nodeId < b.nodeId ? -1 : a.nodeId > b.nodeId ? 1 : 0;
}

export class LamportClock {
  private counter = 0;

  constructor(readonly nodeId: string) {}

  /** A local event: a write, or sending a message. */
  tick(): LamportTimestamp {
    this.counter += 1;
    return { counter: this.counter, nodeId: this.nodeId };
  }

  /** An event caused by something stamped elsewhere. */
  receive(remoteCounter: number): LamportTimestamp {
    this.counter = Math.max(this.counter, remoteCounter) + 1;
    return { counter: this.counter, nodeId: this.nodeId };
  }

  get current(): number {
    return this.counter;
  }
}
```

每一台服务器都用它的时钟给写入盖上戳记，并保留时间戳最高的那个版本。被复制的写入经过同样的比较，所以每一个副本都会收敛到同一个获胜者（最后写入者获胜，其中“最后”意味着“在兰波特顺序中最晚”）。

```typescript
type OrderStatus = "placed" | "on-hold" | "released" | "shipped";

interface StatusRecord {
  status: OrderStatus;
  stamp: LamportTimestamp;
}

export class OrderStatusServer {
  private readonly clock: LamportClock;
  private readonly records = new Map<string, StatusRecord>();

  private readonly peers: OrderStatusServer[] = [];

  constructor(nodeId: string) {
    this.clock = new LamportClock(nodeId);
  }

  connect(peer: OrderStatusServer): void {
    this.peers.push(peer);
  }

  /** Client request. `seen` is the highest timestamp the client has observed. */
  setStatus(orderId: string, status: OrderStatus, seen: number): LamportTimestamp {
    const stamp = this.clock.receive(seen);
    this.apply(orderId, { status, stamp });
    for (const peer of this.peers) peer.replicate(orderId, { status, stamp });
    return stamp;
  }

  replicate(orderId: string, record: StatusRecord): void {
    this.clock.receive(record.stamp.counter); // keep our clock ahead of what we have seen
    this.apply(orderId, record);
  }

  getStatus(orderId: string): StatusRecord | undefined {
    return this.records.get(orderId);
  }

  private apply(orderId: string, incoming: StatusRecord): void {
    const existing = this.records.get(orderId);
    if (!existing || compareTimestamps(incoming.stamp, existing.stamp) > 0) {
      this.records.set(orderId, incoming);
    }
  }
}

/** The client session carries causality between servers. */
export class SupportSession {
  private seen = 0;

  async update(server: OrderStatusServer, orderId: string, status: OrderStatus): Promise<void> {
    const stamp = server.setStatus(orderId, status, this.seen);
    this.seen = Math.max(this.seen, stamp.counter);
  }
}
```

重演问题：即使服务器 2 从一个更小的计数器开始，放行最终也会晚于暂缓。

```typescript
const s1 = new OrderStatusServer("s1");
const s2 = new OrderStatusServer("s2");
s1.connect(s2);
s2.connect(s1);

const agent = new SupportSession();
await agent.update(s1, "7731", "on-hold");
await agent.update(s2, "7731", "released");

console.log(s1.getStatus("7731")?.status); // "released"
console.log(s2.getStatus("7731")?.status); // "released"
```

为了让演示保持简短，这里的复制是一个直接的方法调用；在生产环境中，它是一条异步消息，而 `replicate` 中的规则正是让接收方的时钟保持领先的东西。注意示例没有做的事情：如果两位支持人员在同一时刻、在不同的服务器上编辑同一个订单，并且它们之间没有任何消息，其中一次写入会凭借计数器和节点 ID 悄无声息地获胜。兰波特时钟对并发的写入进行排序；它们并不检测并发的写入。

## 何时使用

- 副本必须对写入的一个单一顺序达成一致，而“在因果顺序中最晚”是“最后写入者”的一个可以接受的定义。
- 你在合并来自好几个节点的日志或事件流，并需要一个永远不会把一个结果放在它的原因之前的合并顺序。
- 客户端在服务器之间移动，而一个客户端较晚的请求必须被排在它较早的请求之后。
- 你在实现兰波特的论文所描述的互斥、全序广播或类似的算法。
- 消息很频繁，而你需要一个尽可能廉价的、尊重因果关系的戳记：一个整数。

## 何时不使用

- 你需要知道两次写入是否是并发的，例如为了保留两个购物车版本并合并它们。使用一个[版本向量](../版本向量/)。
- 时间戳必须可以被读作日期，或者为了快照、TTL 或审计而与物理时间进行比较。使用一个[混合逻辑时钟](../混合逻辑时钟/)。
- 你只需要对领导期而不是每一个事件进行排序。一个[代时钟](../代时钟/)更简单。
- 因果关系通过你无法控制的渠道流动（一个用户把一个值从一个应用复制到另一个应用、一通电话）。没有任何逻辑时钟能够看到这些。
- 一个单一的领导者已经为所有的写入分配了序列号，就像在一个[复制日志](../复制日志/)中那样；日志索引就是顺序。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 不依赖于物理时钟或它们的同步 | 无法检测并发：`C(a) < C(b)` 并不意味着因果关系 |
| 每条消息和每个值一个整数；开销微不足道 | 基于兰波特顺序的最后写入者获胜会悄无声息地丢弃并发的写入 |
| 给出一个每一个节点都认同的全序，用节点 ID 打破平局 | 时间戳与挂钟时间毫无关系，所以无法回答“下午 3 点发生了什么” |
| 易于实现和验证 | 只有当每一个参与者，包括客户端，都携带着戳记时，因果关系才能被捕获 |
| 组合性很好：是 HLC、全序广播和互斥的基础 | 繁忙节点上的计数器会远远领先于空闲节点上的计数器，这在日志中可能会让人感到意外 |

核心矛盾在于成本与信息之间。一个单一的整数是你在仍然尊重因果关系的情况下所能发送的最少的东西，而它几乎不需要任何成本就换来了一个一致的顺序。它所放弃的是说出“这两件事是独立发生的”的能力，而这恰恰是一个系统为了检测冲突、而不是任意地解决冲突所需要的东西。如果在并发的写入之间进行任意的解决是可以接受的，兰波特时钟就是理想的选择。如果它会丢失你的用户所关心的数据，就为一个版本向量付出代价。

## 实现要点

- **持久化计数器**，或者在重启时让它从高于节点可能签发过的任何值的地方开始，例如通过定期地存储一个高水位标记并在启动时加上一个余量。一个在重启之后倒退的时钟会破坏这个保证。
- **在发送之前盖上戳记。** 发送是一个事件；在附加时间戳之前先让时钟走一步。
- **让客户端携带戳记。** 在响应中返回时间戳，并让客户端发送它们所看到过的最高时间戳。没有这一点，服务器之间的会话因果关系就是不可见的。
- **使用一个确定性的平局决胜规则。** 节点 ID 必须是唯一的，并且在所有地方都以同样的方式进行比较。
- **留意溢出**，但只是理论上的：一个 64 位整数，或者一个处于 `Number.MAX_SAFE_INTEGER` 之内的 JavaScript 数字，在实践中不会溢出，但不受信任的对等节点可以把计数器推到巨大的值，所以要校验输入。
- **用有偏差的和对抗性的调度进行测试。** 乱序地投递消息，并检查结果永远不会被排在它们的原因之前。

## 已知应用

- Leslie Lamport 1978 年的论文使用这些时钟构建了一个分布式互斥算法，而这个思想是全序广播的基础。
- Joshi 的目录描述了一个键值存储的兰波特时钟版本管理，其中客户端传递它们所看到过的最高时间戳，与上面示例的结构相同。
- 许多 CRDT 和协同编辑的实现使用兰波特时间戳（带有副本 ID）对操作进行排序，例如在序列 CRDT 中，并发的插入需要一个确定性的顺序。
- CockroachDB、MongoDB 和 YugabyteDB 中的混合逻辑时钟就是加上了一个物理时间分量的兰波特时钟。

## 相关模式

- [混合逻辑时钟](../混合逻辑时钟/)：一个保持接近物理时间的兰波特时钟，使时间戳同时也是有意义的日期。
- [版本向量](../版本向量/)：每个节点一个计数器，而不是每个系统一个，这让你可以检测并发的更新。
- [代时钟](../代时钟/)：一个只在领导地位变化时才走动的逻辑计数器。
- [版本化值](../版本化值/)：为每一个值存储一个版本；兰波特时间戳是版本的一种常见选择。
- [复制日志](../复制日志/)：一个由领导者分配的索引无需逻辑时钟就能给出一个全序。
- [法定人数](../法定人数/)：法定人数读取选择最新的响应，这需要诸如兰波特时间戳之类可比较的版本。
- [无主复制](../无主复制/)：常常用基于逻辑或混合时间戳的最后写入者获胜来解决冲突。

## 参考文献与延伸阅读

- Leslie Lamport，“Time, Clocks, and the Ordering of Events in a Distributed System”，*Communications of the ACM* 21(7)，1978 年。<https://lamport.azurewebsites.net/pubs/time-clocks.pdf>
- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。“Lamport Clock”一章。<https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi，“Lamport Clock”，martinfowler.com。<https://martinfowler.com/articles/patterns-of-distributed-systems/lamport-clock.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，第 9 章“Sequence Number Ordering”。<https://dataintensive.net/>
- Colin J. Fidge，“Timestamps in Message-Passing Systems That Preserve the Partial Ordering”，Proceedings of the 11th Australian Computer Science Conference，1988 年。
- Friedemann Mattern，“Virtual Time and Global States of Distributed Systems”，Proceedings of the International Workshop on Parallel and Distributed Algorithms，1989 年。
- Wikipedia，“Lamport timestamp”。<https://en.wikipedia.org/wiki/Lamport_timestamp>
- Wikipedia，“Logical clock”。<https://en.wikipedia.org/wiki/Logical_clock>
