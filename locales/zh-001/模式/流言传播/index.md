---
title: 流言传播
slug: 流言传播
category: distributed-systems
kind: pattern
summary: 让每一个节点定期地与几个随机选择的对等节点交换它所知道的东西，以此来传播集群状态，使信息无需一个中央广播者就能迅速到达所有节点。
aliases:
  - 流言协议
  - 传染病协议
  - 反熵
  - Gossip Protocol
  - Epidemic Protocol
  - Anti-Entropy
tags:
  - distributed-systems
  - membership
  - failure-detection
  - eventual-consistency
related:
  - 心跳
  - 版本向量
  - 无主复制
  - 涌现领导者
  - 无冲突复制数据类型
  - 一致性哈希
  - 对等架构
  - 发布-订阅通道
---
# 流言传播

## 概要

流言传播在一个集群中传播信息的方式，就像一个传言在一间办公室里传播一样。每隔一个固定的间隔，每一个节点都随机挑选几个对等节点，并与它们交换它所知道的关于集群的信息；那些对等节点中的每一个都会在它的下一轮中做同样的事情。在一个随集群规模的对数增长的轮数之内，每一个节点都听说了每一次更新，而没有任何一个单一的节点需要与所有人对话。

## 别名

流言协议（Gossip Protocol）、传染病协议（Epidemic Protocol）。节点比较完整的状态并修复差异的那种变体常常被称为反熵（anti-entropy），这个术语来自 Demers 及其同事那篇为复制数据库引入这个思想的论文。

## 意图

让一个大型集群中的每一个节点都了解其他每一个节点的状态（成员关系、存活状态、负载、模式版本、令牌归属），每个节点的网络成本是有界的，没有单点故障，并且能够容忍丢失的消息和崩溃的对等节点。

## 问题

设想一个运行在 300 个节点上的库存服务，这些节点在彼此之间对库存数据进行分区。每一个节点都需要知道其他哪些节点是存活的、它们拥有哪些键范围，以及它们运行的是哪一个模式版本，使它可以路由请求，并在一次迁移期间拒绝写入。

显而易见的设计是让每一个节点都把它的状态发送给其他每一个节点。对于 300 个节点，那就是每一轮大约 90,000 条消息，而这个数量随着集群规模的平方增长。下一个想法是把一切都发送给一个中央注册中心，并让节点轮询它。这种方式一直可以工作，直到注册中心变慢、被分区隔开或者宕机，而那时整个集群恰恰在它最需要新鲜信息的时刻变成了瞎子。

你想要介于两者之间的东西：每一个节点每一轮只做少量的、恒定的工作，没有特殊的节点，并且即使有些消息被丢弃、有些节点宕机，一次更新仍然能在几秒之内到达每一个人。

## 背景与制约因素

- **集群规模改变了算术。** 全对全的消息传递对于 5 个节点来说没问题，对于 500 个节点来说则是灾难。
- **中央协调者是脆弱的。** 一个注册中心很容易推理，但它是一个单点故障和一个热点。
- **网络会丢弃消息。** 任何假设每一条消息都会到达的方案都会让一些节点永久地处于过时的状态。
- **新鲜度是相对的。** 节点通常可以容忍晚几秒钟才看到一次变化，只要它们最终会达成一致。
- **故障检测需要来自许多地方的证据。** 一个节点与另一个节点失去联系，可能是它自己的网络问题，而不是另一个节点崩溃了。
- **带宽不是免费的。** 当几乎什么都没有变化时，每一轮都发送完整的状态是在浪费容量。

## 解决方案

每一个节点都保存一个本地映射，记录它对集群中每一个节点（包括它自己）的看法。每一个条目都携带着一个只有它的拥有者才会递增的版本，所以一个条目的任意两份副本都可以在没有时钟的情况下进行比较。在一个定时器上，通常是每秒一次，一个节点会：

1. 递增它自己的心跳计数器，这是一次证明它还活着的版本提升。
2. 随机挑选少量的对等节点（扇出，通常是 1 到 3 个）。
3. 给每一个对等节点发送一个摘要：对于它所知道的每一个节点，它所持有的最新版本。
4. 对等节点用它所持有的、比摘要更新的条目作答，并列出发送者领先的那些条目。
5. 发送者合并它收到的东西，并把对等节点请求的条目推送回去。

这种推拉式的交换意味着每一轮都会迅速缩小未被告知的节点的集合。传播遵循与一个[传染病模型](https://en.wikipedia.org/wiki/Epidemic_model)相同的曲线：一开始很慢，然后爆发式增长，最后扫尾剩下的少数几个节点。到达所有 N 个节点的期望轮数与 log N 成正比。

参与者有：

- **节点状态**：每一个集群成员一个条目，持有一个代（在重启时提升）、一个版本、一个心跳以及应用属性。
- **流言传播者**：由定时器驱动的循环，它选择对等节点并运行交换。
- **摘要**：一个节点所知道的东西的紧凑概括，使交换只发送差异。
- **合并规则**：保留代更高的条目，然后是版本更高的条目。因为只有拥有者才会写入它自己的条目，这条规则永远不会丢失一次更新。
- **种子节点**：一个新节点为了加入集群而首先联系的少数几个众所周知的地址。
- **故障检测器**：当一个节点的心跳有一段时间没有推进时，判定它为可疑的一个本地判断。理论参见[故障检测器](https://en.wikipedia.org/wiki/Failure_detector)。

因为每一个条目都由一个写入者拥有，并通过“最高版本获胜”进行合并，所以状态的行为就像一个简单的[无冲突复制数据类型](../无冲突复制数据类型/)。当好几个节点可能更新同一个键时，更丰富的方案会对每一个值使用一个[版本向量](../版本向量/)。

## 结构

```mermaid
sequenceDiagram
    participant A as Node A
    participant B as Node B (random peer)
    participant C as Node C (random peer)
    Note over A: round tick, heartbeat++
    A->>B: digest {A: v12, B: v7, C: v3}
    B-->>A: newer entries {B: v9}, wants [A]
    A->>B: push {A: v12}
    Note over B: next tick
    B->>C: digest {A: v12, B: v10, C: v3}
    C-->>B: newer entries {C: v5}, wants [A, B]
    B->>C: push {A: v12, B: v10}
```

节点 A 的更新在一次交换中到达 B，并在下一次交换中到达 C，而 A 从未联系过 C。每一次交换都是对称的，所以双方最终都得到了它们的知识的并集。由于每一个节点都运行同样的循环并随机挑选对等节点，没有任何节点是特殊的，失去任何一个节点都不会阻止传播。

## 示例

示例展示了那个库存集群的一个流言传播者的核心。每一个节点都通告它所拥有的键范围和模式版本。传输层是一个接口，所以你可以用 HTTP、gRPC 或 UDP 数据报来支撑它，而测试可以使用一个内存版本。

```typescript
type NodeId = string;

interface Version { generation: number; version: number }

interface NodeState extends Version {
  nodeId: NodeId;
  attributes: Readonly<Record<string, string>>;
}

type Digest = Record<NodeId, Version>;

interface ExchangeReply { newer: NodeState[]; wanted: NodeId[] }

interface GossipTransport {
  exchange(peer: NodeId, digest: Digest): Promise<ExchangeReply>;
  push(peer: NodeId, states: NodeState[]): Promise<void>;
}

interface GossipOptions {
  fanout: number;
  suspectAfterMs: number;
  seeds: NodeId[];
  now?: () => number;
  random?: () => number;
}

const isNewer = (a: Version, b: Version): boolean =>
  a.generation > b.generation || (a.generation === b.generation && a.version > b.version);

export class GossipNode {
  private readonly states = new Map<NodeId, NodeState>();
  private readonly lastAdvancedAt = new Map<NodeId, number>();
  private readonly now: () => number;
  private readonly random: () => number;

  constructor(
    readonly self: NodeId,
    private readonly transport: GossipTransport,
    private readonly options: GossipOptions,
  ) {
    this.now = options.now ?? Date.now;
    this.random = options.random ?? Math.random;
    // A new generation on every start lets peers discard state from a previous incarnation.
    this.states.set(self, { nodeId: self, generation: this.now(), version: 0, attributes: {} });
    this.lastAdvancedAt.set(self, this.now());
  }

  setLocal(key: string, value: string): void {
    const me = this.states.get(this.self)!;
    this.states.set(this.self, { ...me, version: me.version + 1, attributes: { ...me.attributes, [key]: value } });
    this.lastAdvancedAt.set(this.self, this.now());
  }

  digest(): Digest {
    const d: Digest = {};
    for (const [id, s] of this.states) d[id] = { generation: s.generation, version: s.version };
    return d;
  }

  // Called by the transport when a peer starts an exchange with us.
  handleExchange(remote: Digest): ExchangeReply {
    const newer = [...this.states.values()].filter((s) => !remote[s.nodeId] || isNewer(s, remote[s.nodeId]));
    const wanted = Object.entries(remote)
      .filter(([id, v]) => !this.states.has(id) || isNewer(v, this.states.get(id)!))
      .map(([id]) => id);
    return { newer, wanted };
  }

  merge(incoming: NodeState[]): void {
    for (const s of incoming) {
      if (s.nodeId === this.self) continue; // only we write our own entry
      const local = this.states.get(s.nodeId);
      if (!local || isNewer(s, local)) {
        this.states.set(s.nodeId, s);
        this.lastAdvancedAt.set(s.nodeId, this.now());
      }
    }
  }

  async gossipOnce(): Promise<void> {
    this.setLocal("heartbeat", String(this.now())); // proves liveness by advancing our version
    await Promise.allSettled(
      this.pickPeers().map(async (peer) => {
        const reply = await this.transport.exchange(peer, this.digest());
        this.merge(reply.newer);
        const toPush = reply.wanted.flatMap((id) => this.states.get(id) ?? []);
        if (toPush.length > 0) await this.transport.push(peer, toPush);
      }),
    );
  }

  liveMembers(): NodeState[] {
    const cutoff = this.now() - this.options.suspectAfterMs;
    return [...this.states.values()].filter((s) => (this.lastAdvancedAt.get(s.nodeId) ?? 0) >= cutoff);
  }

  private pickPeers(): NodeId[] {
    const known = [...this.states.keys()].filter((id) => id !== this.self);
    const candidates = known.length > 0 ? known : this.options.seeds.filter((id) => id !== this.self);
    // Partial Fisher-Yates shuffle: pick `fanout` distinct peers uniformly.
    const pool = [...candidates];
    const count = Math.min(this.options.fanout, pool.length);
    for (let i = 0; i < count; i++) {
      const j = i + Math.floor(this.random() * (pool.length - i));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, count);
  }
}
```

这里是一个用内存传输层连接起来的小集群，这也是你测试收敛的方式：

```typescript
const nodes = new Map<NodeId, GossipNode>();

const inMemory: GossipTransport = {
  async exchange(peer, digest) {
    return nodes.get(peer)!.handleExchange(digest);
  },
  async push(peer, states) {
    nodes.get(peer)!.merge(states);
  },
};

const ids = Array.from({ length: 50 }, (_, i) => `inventory-${i}`);
for (const id of ids) {
  nodes.set(id, new GossipNode(id, inMemory, { fanout: 2, suspectAfterMs: 10_000, seeds: ["inventory-0"] }));
}

nodes.get("inventory-17")!.setLocal("schemaVersion", "42");

let rounds = 0;
const everyoneKnows = () =>
  [...nodes.values()].every((n) =>
    n.liveMembers().some((s) => s.nodeId === "inventory-17" && s.attributes.schemaVersion === "42"),
  );

while (!everyoneKnows() && rounds < 50) {
  await Promise.all([...nodes.values()].map((n) => n.gossipOnce()));
  rounds++;
}
console.log(`schema change reached all ${ids.length} nodes in ${rounds} rounds`);
```

在生产环境中，每一个节点都会以一秒钟的间隔运行 `gossipOnce`，传输层会带着一个[超时](../超时/)进行网络调用，而节点会通过与一个种子节点进行流言交换来加入，直到它们了解到集群的其余部分。

## 何时使用

- 一个由几十到几千个节点组成的集群需要共享成员关系、存活状态，或者诸如负载、归属或版本之类的小型元数据。
- 你不想要一个其故障会让集群变成瞎子的单一协调者。
- 在几秒钟之内最终达成一致是可以接受的，并且没有任何决定需要所有节点在同一时刻达成一致。
- 消息可能会丢失，或者节点可能会暂时无法访问，而你希望协议能够自行愈合。
- 你需要去中心化的故障检测，其中关于一个节点健康状况的证据来自许多观察者。
- 一个数据库的副本需要对相互分歧的数据进行后台修复（反熵），就像在[无主复制](../无主复制/)中那样。

## 何时不使用

- 你需要一个强一致的决定，例如谁持有一个锁或者哪一次写入获胜。转而使用一个基于共识的核心，例如 [Paxos](../paxos/) 或者一个[复制日志](../复制日志/)。
- 集群很小（只有少数几个节点）。直接给每一个对等节点发送[心跳](../心跳/)消息更简单，而且同样廉价。
- 负载很大，或者在不断变化。流言会把每一次更新复制到每一个节点，所以它适合元数据，而不是批量数据。
- 客户端需要把业务事件有保证地、有序地投递给已知的订阅者。一个基于代理的[发布-订阅通道](../发布-订阅通道/)可以提供这一点；流言提供的是概率性的、无序的传播。
- 你的网络禁止对等流量，例如处于严格的防火墙之后、只能访问一个中央服务的节点。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每个节点每一轮的工作量是恒定的，与集群规模无关 | 收敛是概率性的，并且需要好几轮 |
| 没有单点故障；任何节点都可以失去 | 在一段时间内，节点看到的是集群的不同视图 |
| 天然地容忍消息丢失和缓慢的对等节点 | 调试“谁在什么时候知道了什么”很困难 |
| 故障检测借助于许多观察者 | 除非你使用摘要，否则完整状态的交换会浪费带宽 |
| 加入和离开无需重新配置就能传播开来 | 坏的数据（一个有缺陷的节点的状态）也会迅速传播给每一个人 |

核心矛盾在于去中心化与即时性之间。流言通过放弃任何一个保证所有节点都达成一致的时刻，换来了韧性和规模。对于那些几秒钟的分歧无伤大雅的元数据来说，这是正确的权衡；对于那些必须恰好做出一次的决定来说，这是错误的权衡。许多系统把两者结合起来：用流言处理成员关系和提示，用一个小型的共识组处理那少数几个必须具有权威性的事实。

## 实现要点

- **发送摘要，而不是状态。** 先交换版本，只在它们不同的地方才交换完整的条目，可以让稳态流量保持极小。van Renesse 及其同事的 Scuttlebutt 协议把这一点形式化了。
- **使用代。** 一个重启的节点会把它的版本重置为零。一个代编号（常常是启动时间）让它的新状态可以胜过来自上一个化身的陈旧条目。
- **永远不要因为一次错过的心跳就宣布死亡。** 先把节点标记为可疑的，并让它们驳斥这个怀疑。SWIM 在怀疑任何节点之前，会先通过其他节点加入间接探测。
- **小心地移除死亡的节点。** 如果你立即删除一个条目，一个落后的对等节点会把它重新传播回来。保留一个墓碑一段时间，然后再进行垃圾回收。
- **当拓扑很重要时，让对等节点的选择有所偏向。** 在大多数时候优先选择同一个机架或可用区中的对等节点，偶尔进行跨可用区的交换，以限制昂贵的流量。
- **限定消息大小。** 限制一次交换所携带的条目数量，使一个在长时间缺席之后重新加入的节点不会发送一个巨大的负载。
- **用模拟进行测试。** 在一个真实的网络上信任协议之前，像示例中那样运行数百个带有消息丢失的内存节点，并测量收敛所需的轮数。

## 已知应用

- Apache Cassandra 使用流言来共享成员关系、令牌归属、模式版本和节点状态。
- 如 2007 年 SOSP 论文所描述的，Amazon 的 Dynamo 把流言用于成员关系和故障检测。
- HashiCorp Serf 和 Consul 使用 memberlist 库，即 SWIM 风格流言的一个实现，来进行成员关系管理和故障检测。
- Redis Cluster 的节点通过一个基于流言的集群总线交换集群状态。
- Akka Cluster 用一个流言协议在节点之间传播成员关系状态。

## 相关模式

- [心跳](../心跳/)：发送给一个已知的对等节点或领导者的直接存活消息；流言会捎带心跳，并间接地传播它们。
- [版本向量](../版本向量/)：当好几个节点写入同一个值时追踪并发的更新；带有单一拥有者条目的流言只需要一个每个节点的版本。
- [无主复制](../无主复制/)：常常使用流言风格的反熵在后台修复副本。
- [涌现领导者](../涌现领导者/)：无需选举，就从通过流言传播的成员关系中挑选出一个协调者（例如，最老的成员）。
- [无冲突复制数据类型](../无冲突复制数据类型/)：让通过流言传播的状态无论消息顺序如何都会收敛的合并规则。
- [一致性哈希](../一致性哈希/)：节点常常通过流言了解到的那个环。
- [对等架构](../对等架构/)：流言天然地存在于其中的架构风格。
- [发布-订阅通道](../发布-订阅通道/)：基于代理的、可靠的消息扇出，与流言的概率性的、无代理的传播形成对比。

## 参考文献与延伸阅读

- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。包含 Gossip Dissemination 模式。<https://martinfowler.com/articles/patterns-of-distributed-systems/gossip-dissemination.html>
- Alan Demers、Dan Greene、Carl Hauser、Wes Irish、John Larson、Scott Shenker、Howard Sturgis、Dan Swinehart 和 Doug Terry，“Epidemic Algorithms for Replicated Database Maintenance”，*Proceedings of the Sixth ACM Symposium on Principles of Distributed Computing*（PODC），1987 年。<https://doi.org/10.1145/41840.41841>
- Abhinandan Das、Indranil Gupta 和 Ashish Motivala，“SWIM: Scalable Weakly-consistent Infection-style Process Group Membership Protocol”，*Proceedings of the International Conference on Dependable Systems and Networks*（DSN），2002 年。<https://doi.org/10.1109/DSN.2002.1028914>
- Robbert van Renesse、Dan Dumitriu、Valient Gough 和 Chris Thomas，“Efficient Reconciliation and Flow Control for Anti-Entropy Protocols”，LADIS 研讨会，2008 年。<https://www.cs.cornell.edu/home/rvr/papers/flowgossip.pdf>
- Giuseppe DeCandia 及其同事，“Dynamo: Amazon's Highly Available Key-value Store”，*Proceedings of the 21st ACM Symposium on Operating Systems Principles*（SOSP），2007 年。<https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- HashiCorp，“Gossip protocol”，Consul 文档。<https://developer.hashicorp.com/consul/docs/architecture/gossip>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年。<https://dataintensive.net/>
- Wikipedia，“Gossip protocol”。<https://en.wikipedia.org/wiki/Gossip_protocol>
