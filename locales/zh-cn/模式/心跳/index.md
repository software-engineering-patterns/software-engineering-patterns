---
title: 心跳
slug: 心跳
category: distributed-systems
kind: pattern
summary: 让每一个节点定期向它的对等节点发送一条小消息，使它们可以根据一个节点沉默了多久来分辨一个活着的节点与一个已死或不可达的节点。
aliases:
  - 保活
  - 存活探测
  - Keepalive
  - Liveness ping
tags:
  - failure-detection
  - distributed-systems
  - cluster-membership
  - liveness
related:
  - 租约
  - 领导者与追随者
  - 流言传播
  - 代时钟
  - 超时
  - 健康端点监控
  - 看门狗定时器
  - 涌现领导者
---
# 心跳

## 概要

心跳是一个节点以固定的间隔发送给它的对等节点的一条小消息，它所说的不过是“我还在这里”。每一个接收者都记录它最后一次收到每一个发送者消息的时间，而当一个发送者沉默的时间超过一个超时时，接收者就会怀疑它已经失败，并采取行动：选举一个新的领导者、重新分配工作，或者把这个节点从一份成员列表中移除。心跳是最简单的实用[故障检测器](https://en.wikipedia.org/wiki/Failure_detector)，几乎位于你将要运维的每一个集群系统之下。

## 别名

保活（Keepalive）、存活探测（Liveness ping）。在 TCP 中，“keepalive”也是一个探测空闲连接的特定套接字选项的名称；这里的模式工作在应用程序层面，它所说明的是进程的情况，而不只是连接的情况。

## 意图

让一个集群中的每一个节点都能在一段有限的时间内得知一个对等节点已经停止取得进展，使集群可以绕过这个故障，而不是永远地等待它。

## 问题

设想一个带有一个协调者和二十个工作者的作业调度器。协调者把一批发票渲染作业交给每一个工作者，并期待结果。一天晚上，一个工作者的主机断电了。从协调者的角度看，什么也没有发生：没有错误，没有关闭的连接，没有消息。一个崩溃了的进程无法宣布它已经崩溃了。

协调者可以等待作业超时，但作业的持续时间从几秒钟到一个小时不等，所以任何作业超时对于长作业来说要么太短，对于故障来说要么太长。与此同时，客户在等待那些永远不会到来的发票，而没有人重新分配这些工作。

更深层的问题在于，在一个异步网络中，一个缓慢的节点和一个死亡的节点看起来是一样的。消息可能会被任意地延迟，所以没有任何观察者能够确定一个节点已经失败了。你能做的是决定，一个已经沉默了“足够长时间”的节点应当被视为已经失败，并让这种沉默可以被廉价地观察、被迅速地检测到。

## 背景与制约因素

- **崩溃了的进程是沉默的。** 检测必须由消息的缺失来驱动，这意味着必须有人在期待消息。
- **网络会延迟和丢弃数据包。** 单独一条错过的消息证明不了任何事情；一连串的缺失才是证据。
- **快速的检测与准确的检测相互拉扯。** 一个短的超时可以迅速地注意到崩溃，但也会把健康却缓慢的节点宣布为死亡。一个长的超时可以避免误报，却会让工作搁浅。
- **停顿是会发生的。** [垃圾回收](https://en.wikipedia.org/wiki/Garbage_collection_(computer_science))停顿、虚拟机迁移以及过载的主机都可能让一个健康的进程冻结几秒钟。
- **心跳流量是开销。** 在节点很多的情况下，全对全的心跳会随着集群大小的平方增长。
- **时钟会不一致。** 发送者和接收者的挂钟会漂移，所以接收者无法信任发送者放在消息中的时间戳。

## 解决方案

每一个必须被监视的节点都运行一个以固定间隔发出心跳的发送者。每一个进行监视的节点都运行一个监控器，它记录每一次心跳到达时的本地时间，并定期检查每一个发送者已经沉默了多久。如果沉默超过了一个阈值，监控器就会改变它对那个节点的看法，并通知关心此事的任何人。

把阈值选为间隔的一个倍数：一条常见的经验法则是，超时应当覆盖好几次错过的心跳再加上预期的网络延迟，使一个丢失的数据包不会触发故障转移。许多系统使用两个阈值，一个“怀疑”级别，它停止向这个节点分派新的工作；以及一个“死亡”级别，它触发代价高昂的恢复。

参与者有：

- **发送者**：按照一个定时器发送心跳。一个心跳携带着发送者的身份，并且通常还有一个化身编号（incarnation number）和序列号，使陈旧的或重复的消息可以被忽略。
- **监控器**：维护一张用它自己的单调时钟测量的最后看到时间的表，按照一个定时器评估它，并发出状态变化。
- **成员关系或恢复逻辑**：通过选举一个领导者、重新分配分区或者更新路由来对状态变化做出反应。
- **传输**：常常是一个专用的通道，或者搭载在现有的流量之上。来自一个节点的任何真实请求都可以算作存活的证据，所以繁忙的系统可以在有流量流动时跳过显式的心跳。

心跳可以沿任意一个方向流动。在诸如 Raft 之类的[领导者与追随者](../领导者与追随者/)系统中，领导者向追随者发送心跳，而一个不再收到心跳的追随者会发起一次选举。在工作者池中，工作者向一个协调者发送心跳。在大型集群中，节点通过[流言传播](../流言传播/)交换心跳计数器，使任何节点都不必联系其他每一个节点。

## 结构

```mermaid
sequenceDiagram
    participant W as Worker (sender)
    participant C as Coordinator (monitor)
    loop every interval (1 s)
        W->>C: heartbeat {from, incarnation, sequence}
        C->>C: lastSeen[W] = now (monotonic)
    end
    Note over W: worker crashes
    C->>C: silence > 3 s: mark suspect, stop assigning
    C->>C: silence > 10 s: mark dead
    C->>C: reassign the worker's jobs
```

工作者每秒发送一次心跳。协调者从不读取工作者的时间戳来决定存活状态；它在自己的时钟上测量沉默。在三秒钟没有心跳之后，它停止给这个工作者新的作业。在十秒钟之后，它放弃这个工作者并重新分配它的作业。如果工作者之后又出现了，它的下一次心跳会把它移回存活状态，而化身编号会告诉协调者它是同一个进程还是一个已重启的进程。

## 示例

示例为作业调度器构建了一个发送者和一个监控器。监控器使用一个可注入的时钟，使测试可以在不休眠的情况下推进时间。

```typescript
type NodeId = string;
type Liveness = "alive" | "suspect" | "dead";

interface HeartbeatMessage {
  from: NodeId;
  incarnation: number; // changes every time the process restarts
  sequence: number;    // increases with every heartbeat from one incarnation
}

interface HeartbeatTransport {
  send(to: NodeId, message: HeartbeatMessage): Promise<void>;
}

export class HeartbeatSender {
  private sequence = 0;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly self: NodeId,
    private readonly incarnation: number,
    private readonly coordinator: NodeId,
    private readonly transport: HeartbeatTransport,
    private readonly intervalMs: number,
  ) {}

  start(): void {
    this.timer = setInterval(() => {
      const message = { from: this.self, incarnation: this.incarnation, sequence: ++this.sequence };
      // A lost heartbeat is information for the monitor, not an error to retry.
      this.transport.send(this.coordinator, message).catch(() => undefined);
    }, this.intervalMs);
  }

  stop(): void {
    clearInterval(this.timer);
  }
}

interface MonitorOptions {
  suspectAfterMs: number;
  deadAfterMs: number;
  checkEveryMs: number;
  now?: () => number; // must be monotonic
  onChange?: (node: NodeId, from: Liveness, to: Liveness, incarnation: number) => void;
}

interface PeerRecord {
  lastSeen: number;
  incarnation: number;
  sequence: number;
  status: Liveness;
}

export class HeartbeatMonitor {
  private readonly peers = new Map<NodeId, PeerRecord>();
  private readonly now: () => number;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(private readonly options: MonitorOptions) {
    if (options.deadAfterMs <= options.suspectAfterMs) {
      throw new Error("deadAfterMs must be greater than suspectAfterMs");
    }
    this.now = options.now ?? (() => performance.now());
  }

  receive(message: HeartbeatMessage): void {
    const peer = this.peers.get(message.from);
    if (peer) {
      const older =
        message.incarnation < peer.incarnation ||
        (message.incarnation === peer.incarnation && message.sequence <= peer.sequence);
      if (older) return; // delayed or duplicated packet
    }
    const previous = peer?.status ?? "dead";
    this.peers.set(message.from, {
      lastSeen: this.now(),
      incarnation: message.incarnation,
      sequence: message.sequence,
      status: "alive",
    });
    if (previous !== "alive") this.options.onChange?.(message.from, previous, "alive", message.incarnation);
  }

  statusOf(node: NodeId): Liveness {
    return this.peers.get(node)?.status ?? "dead";
  }

  start(): void {
    this.timer = setInterval(() => this.evaluate(), this.options.checkEveryMs);
  }

  stop(): void {
    clearInterval(this.timer);
  }

  evaluate(): void {
    const now = this.now();
    for (const [node, peer] of this.peers) {
      const silence = now - peer.lastSeen;
      const next: Liveness =
        silence >= this.options.deadAfterMs ? "dead"
        : silence >= this.options.suspectAfterMs ? "suspect"
        : "alive";
      if (next !== peer.status) {
        const from = peer.status;
        peer.status = next;
        this.options.onChange?.(node, from, next, peer.incarnation);
      }
    }
  }
}
```

协调者把监控器连接到它的作业表上。被怀疑的工作者停止接收新的作业；死亡的工作者会失去它们所持有的作业。

```typescript
interface JobTable {
  jobsHeldBy(worker: NodeId): Promise<string[]>;
  requeue(jobIds: string[], reason: string): Promise<void>;
}

declare const jobs: JobTable;
const assignable = new Set<NodeId>();

const monitor = new HeartbeatMonitor({
  suspectAfterMs: 3_000,
  deadAfterMs: 10_000,
  checkEveryMs: 500,
  onChange: async (worker, from, to, incarnation) => {
    console.info(`worker ${worker} (incarnation ${incarnation}): ${from} -> ${to}`);
    if (to === "alive") assignable.add(worker);
    else assignable.delete(worker);
    if (to === "dead") {
      const held = await jobs.jobsHeldBy(worker);
      await jobs.requeue(held, `worker ${worker} missed heartbeats for 10 s`);
    }
  },
});
monitor.start();

// Called by the RPC layer for every heartbeat that arrives.
export function onHeartbeat(message: HeartbeatMessage): void {
  monitor.receive(message);
}

// On each worker:
// new HeartbeatSender("worker-07", Date.now(), "coordinator", transport, 1_000).start();
```

有三个细节很重要。存活状态是用协调者上的 `performance.now()` 来测量的，所以时间同步造成的挂钟跳变无法伪造一次故障。化身编号让协调者可以忽略一个来自之前进程的延迟心跳，并注意到一个“回来了”的工作者实际上是一个已经丢失了它的内存状态的新进程。而从一个死亡的工作者那里重新排队工作，只有在这个工作者（如果它最终被证明仍然活着的话）无法再提交结果时才是安全的；那是一个[租约](../租约/)或一个[防护令牌](../防护令牌/)的职责，而不是心跳的职责。

## 何时使用

- 一个集群必须注意到崩溃或被分区的节点，并在无需人工的情况下做出反应：领导者故障转移、分区重新分配、作业重新排队。
- 追随者需要知道它们的领导者是活着的，以便在它不在时发起一次选举。
- 一个协调者分派长时间运行的工作，并且必须从消失的工作者那里收回它。
- 客户端在一个服务器上持有会话或锁，而服务器必须在客户端消失时让它们过期。
- 连接经过那些会丢弃空闲流的防火墙或负载均衡器，而一条周期性的消息可以让路径保持开放。

## 何时不使用

- 单次请求的交互，在那里一个按请求的[超时](../超时/)已经告诉了你一个心跳会告诉你的一切。
- 由一个负载均衡器或编排器进行的外部健康检查；那是[健康端点监控](../健康端点监控/)，一种对一个服务的就绪状态进行的、基于拉取的探测，而不是对等节点之间的存活检测。
- 作为你对独占所有权的唯一安全机制。一个心跳可以告诉你一个节点很可能已经死了；它无法阻止一个被暂停的节点醒来并采取行动。使用一个带有防护的租约。
- 带有全对全心跳的、非常大的扁平集群。流量会以平方级增长；转而使用流言传播或层级结构。
- 从同一个进程内部检测一个卡住的进程；一个[看门狗定时器](../看门狗定时器/)更合适。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 易于实现，也易于推理 | 无法区分一个死亡的节点与一个缓慢或被分区的节点 |
| 有界的检测时间，由配置设定 | 超时是一种猜测；错误的猜测会导致错误的故障转移或缓慢的恢复 |
| 每条消息都很廉价，并且真实的流量可以代替它 | 消息数量随集群大小而增长，如果是全对全的话则是平方级增长 |
| 同样适用于领导者、工作者、客户端和会话 | 一个节点可能活着到足以发送心跳，却无法完成真正的工作 |
| 状态变化是一个有价值的运维信号 | 由错误的怀疑所触发的故障转移可能比原来的故障造成更大的伤害 |

核心矛盾在于速度与准确性之间。你从超时中削减的每一毫秒都会让恢复更快，也会让误报更频繁，而一次误报并不是免费的：它会触发选举、数据移动和重复的工作，恰恰在系统已经承受压力的时刻增加负载。从一个好几个间隔长、宽裕地超过你所观察到的最差停顿的超时开始，测量你看到错误怀疑的频率，然后再收紧它。在你需要自适应阈值的地方，一个输出怀疑级别而不是是或否答案的累积检测器比一个固定的数字效果更好。

## 实现要点

- **在接收者上用一个单调时钟测量沉默。** 绝不要把发送者的时间戳与接收者的挂钟进行比较。
- **让心跳远离关键路径。** 如果心跳与繁重的请求共享一个单线程队列，一个繁忙却健康的节点看起来就像死了一样。有些系统给它们一个专用的连接或优先级。
- **在重要的时候，让心跳反映真实的健康状况：** 一个在主事件循环卡死时仍然在运行的心跳线程报告的是一个谎言。从完成工作的同一个循环中发送常常更诚实。
- **使用两个阈值。** 对“怀疑”采取行动是廉价的（停止发送新的工作）；“死亡”会触发代价高昂的恢复。
- **Phi 累积检测**，来自 Hayashibara 及其同事，对到达间隔时间的分布进行建模，并输出一个怀疑级别。Apache Cassandra 和 Akka 使用了它的变体。
- **用流言传播或层级结构进行扩展。** SWIM 风格的协议每一轮探测几个随机的对等节点，并通过流言传播成员关系的变化，使每个节点的负载保持恒定。
- **用一个可注入的时钟和一个有损的伪造传输进行测试。** 每三条消息丢弃一条，加上抖动，并检查没有任何节点被宣布为死亡。
- **携带身份。** 包含一个化身编号或者[代时钟](../代时钟/)值，可以区分一个已重启的节点与一个只是沉默了的节点。

## 已知应用

- Raft 的领导者发送空的 `AppendEntries` 消息作为心跳；在一个随机化的选举超时之内什么也没有听到的追随者会发起一次选举。etcd 和 Consul 都建立在 Raft 之上。
- Apache ZooKeeper 的客户端发送 ping 来保持会话存活；当一个会话超时时，它的临时节点会被删除。
- Kubernetes 节点在 `kube-node-lease` 命名空间中续期 `Lease` 对象作为心跳，而节点控制器会把停止续期的节点标记为未就绪。
- Apache Kafka 消费者向组协调者发送心跳，后者在一个消费者停止时重新平衡分区。
- Apache Cassandra 通过流言传播交换心跳状态，并应用一个 phi 累积故障检测器。
- Apache Hadoop HDFS 的 DataNode 向 NameNode 发送心跳，后者会从它认为已经死亡的 DataNode 那里重新复制数据块。

## 相关模式

- [租约](../租约/)：一种由类似心跳的消息续期的、有时间限制的授权；让所有权变得安全的是租约，而不是心跳。
- [领导者与追随者](../领导者与追随者/)：领导者的心跳告诉追随者何时发起一次选举。
- [流言传播](../流言传播/)：在大型集群中传播心跳计数器，而无需全对全的流量。
- [代时钟](../代时钟/)：给心跳和领导地位标注一个纪元，使陈旧的领导者和已重启的节点可以被识别出来。
- [涌现领导者](../涌现领导者/)：依赖基于心跳的成员关系，选择最老的存活节点作为领导者。
- [超时](../超时/)：按请求的对应物；一个心跳超时是对沉默而不是对一次调用设置的超时。
- [健康端点监控](../健康端点监控/)：外部的、基于拉取的健康检查，而不是对等节点之间的存活消息。
- [看门狗定时器](../看门狗定时器/)：在本地检测一个挂起的进程；心跳从其他节点检测它。

## 参考文献与延伸阅读

- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。“Heartbeat”一章。<https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi，“Heartbeat”，martinfowler.com。<https://martinfowler.com/articles/patterns-of-distributed-systems/heartbeat.html>
- Tushar Deepak Chandra 和 Sam Toueg，“Unreliable Failure Detectors for Reliable Distributed Systems”，*Journal of the ACM* 43(2)，1996 年。
- Naohiro Hayashibara、Xavier Défago、Rami Yared 和 Takuya Katayama，“The φ Accrual Failure Detector”，Proceedings of the 23rd IEEE Symposium on Reliable Distributed Systems（SRDS），2004 年。
- Abhinandan Das、Indranil Gupta 和 Ashish Motivala，“SWIM: Scalable Weakly-consistent Infection-style Process Group Membership Protocol”，Proceedings of the International Conference on Dependable Systems and Networks（DSN），2002 年。
- Diego Ongaro 和 John Ousterhout，“In Search of an Understandable Consensus Algorithm”，USENIX Annual Technical Conference，2014 年。<https://raft.github.io/raft.pdf>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，第 8 章“The Trouble with Distributed Systems”。<https://dataintensive.net/>
- Kubernetes 文档，“Leases”。<https://kubernetes.io/docs/concepts/architecture/leases/>
- Wikipedia，“Heartbeat (computing)”。<https://en.wikipedia.org/wiki/Heartbeat_(computing)>
