---
title: 对等架构
slug: 对等架构
category: architecture
kind: pattern
summary: 用对等的节点构建一个系统，每一个节点既充当客户端又充当服务器，相互之间直接共享资源，而不是通过一台中心服务器。
aliases:
  - P2P
  - 对等网络
  - 点对点网络
  - Peer-to-peer network
tags:
  - architecture-style
  - distributed-systems
  - decentralization
  - networking
related:
  - 客户端-服务器架构
  - 流言传播
  - 一致性哈希
  - 无主复制
  - 无冲突复制数据类型
  - 心跳
  - 代理者模式
  - 版本向量
---
# 对等架构

## 概要

在[对等网络](https://en.wikipedia.org/wiki/Peer-to-peer)（P2P）架构中，每一个节点都是一个对等方：它从其他对等方那里消费资源，并向它们提供资源，同时扮演客户端和服务器两种角色。对等方相互发现，直接交换数据，并在它们加入和离开的过程中让系统保持运转。容量随着参与的增加而增长，并且没有任何中心服务器会过载、需要付费或者被关闭。

## 别名

P2P、对等网络、点对点网络。覆盖网络（overlay network）指的是对等方在物理网络之上形成的逻辑网络。

## 意图

把存储、带宽和计算分布到许多对等的参与者身上，使系统随着参与者的数量而扩展，能够在失去其中任何一个之后存活下来，并且不依赖于单个的所有者或单点故障。

## 问题

一家零售连锁企业有 900 家门店，每家门店都有十来台自助结账终端和价格显示屏。每周一早上，总部会发布一个 2 GB 的更新：新的商品目录、商品图片和一个软件补丁。每一台设备都通过各家门店并不宽裕的互联网连接，从一台中心更新服务器下载它。

结果是可以预见的。早上 6 点，大约 10,000 台设备一起冲击更新服务器。服务器的带宽饱和了，下载慢如蜗牛。每家门店的上行链路要承载同一个 2 GB 文件的十二份相同的副本，每台终端一份，所以门店的银行卡支付在更新期间变慢了。云端的出口流量账单十分惊人。当更新服务器出现故障时，没有任何一家门店能拿到更新。

一家门店中的终端都位于同一个局域网中，并且一天中的大部分时间都有空闲的磁盘和带宽。如果每一台终端都可以从它的邻居那里获取更新的片段，那么这家门店只需要下载一次更新，而中心服务器只需要承担一小部分流量。

## 背景与制约因素

- **需求随参与者而增长。** 在客户端-服务器中，更多的客户端意味着更多的服务器负载。你希望更多的参与者反而意味着更多的容量。
- **资源位于边缘。** 设备本身有空闲的存储、带宽和 CPU。
- **参与者来来去去。** 对等方会崩溃、休眠、重启和失去连接。人员流动（churn）是常态，而不是例外。
- **没有任何一方被完全信任。** 一个对等方可能有缺陷、版本过时或者心怀恶意，所以数据必须是可以验证的。
- **没有中心，发现就很困难。** 一个新的对等方必须在没有一台众所周知的服务器（或者只有一台最小化的服务器）的情况下找到其他对等方。
- **网络会从中作梗。** 防火墙和 NAT（网络地址转换）设备会阻止入站连接，而对等方需要入站连接。
- **一致性更难实现。** 没有单一的权威，对等方可能会对当前的状态产生分歧。

## 解决方案

给每一个节点相同的软件和相同的职责。每一个对等方：

- **提供**某种资源给其他对等方：文件片段、存储空间、中继带宽、计算。
- **消费**其他对等方的资源，在它需要的时候。
- **维护网络的局部视图**：一份其他某些对等方的列表，随着对等方的来去而刷新。没有任何对等方需要知道所有人。
- **定位资源**，通过覆盖网络，要么询问邻居，要么使用一种结构化的查找方案。
- **验证**它所收到的东西，通常使用密码学哈希，因为它不能信任发送者。

RFC 5694 把 P2P 系统描述为这样一种系统：在其中，共享资源的各个元素既向彼此提供服务，又向彼此请求服务。在这个宽泛的定义之内，各种设计在如何查找东西上有所不同：

- **非结构化覆盖网络**或多或少随机地连接对等方。查找通过邻居进行泛洪或随机游走，就像早期的 [Gnutella](https://en.wikipedia.org/wiki/Gnutella) 那样。简单，对人员流动很稳健，但搜索代价高昂，并且不保证能成功。
- **结构化覆盖网络**对对等方进行排列，使每一个键都有一个确定的归宿，通常是通过一个[分布式哈希表](https://en.wikipedia.org/wiki/Distributed_hash_table)（DHT），例如 Chord 或 [Kademlia](https://en.wikipedia.org/wiki/Kademlia)。任何一个键都可以在对数级的跳数之内被找到。
- **混合设计**为一项工作（索引、引导或协调）保留一个小的中心元素，并以对等的方式完成繁重的工作。Napster 有一个中心索引，传输则是对等进行的；BitTorrent 使用追踪服务器或一个 DHT 来寻找对等方，然后直接交换文件片段。

与[客户端-服务器架构](../客户端-服务器架构/)的决定性差别在于对称性。服务器从不向客户端索要任何东西；而一个对等方会经常向它片刻之前刚刚服务过的同一个对等方提出请求。它也不同于[代理者模式](../代理者模式/)，在那里，一个中介会路由每一个请求：而对等方一旦找到了彼此，就会直接交谈。

## 结构

```mermaid
flowchart LR
    HQ[(Origin seed<br/>HQ update server)]
    subgraph store214 [Store 214 LAN]
      K1[Kiosk 1]
      K2[Kiosk 2]
      K3[Kiosk 3]
      K4[Kiosk 4]
    end
    HQ -. a few pieces .-> K1
    HQ -. a few pieces .-> K3
    K1 <--> K2
    K1 <--> K3
    K2 <--> K4
    K3 <--> K4
    K2 <--> K3
```

每一台终端首先获知更新的清单：一份片段及其哈希的列表。它询问它的邻居持有哪些片段，从持有缺失片段的任何一个邻居那里获取它们，并对照清单验证每一个片段。一旦一台终端持有了某个片段，它就把这个片段提供给其他终端。源头种子只需要把每一个片段大约向这家门店发送一次；在那之后，门店的终端会相互供给。每一条链路都是双向的：每一台终端既上传又下载。

## 示例

这个 TypeScript 对等方共享一个被拆分为固定大小片段的更新。网络传输被抽象在一个接口之后，所以这个示例可以在内存中运行；在生产环境中，它会位于 TCP、QUIC 或 WebRTC 数据通道之上。列出片段哈希的清单来自总部，它是信任锚：对等方是不受信任的，片段是经过验证的。

```typescript
import { createHash } from "node:crypto";

export interface Manifest {
  updateId: string;
  pieceSize: number;
  pieceHashes: string[]; // SHA-256, hex
}

export interface PeerTransport {
  /** Ask a peer which piece indexes it holds. */
  havePieces(peerId: string, updateId: string): Promise<number[]>;
  /** Ask a peer for one piece. Resolves undefined if the peer does not have it. */
  fetchPiece(peerId: string, updateId: string, index: number): Promise<Uint8Array | undefined>;
}

const sha256 = (data: Uint8Array): string => createHash("sha256").update(data).digest("hex");

export class UpdatePeer {
  private readonly pieces = new Map<number, Uint8Array>();
  private readonly neighbors = new Set<string>();

  constructor(public readonly id: string, private readonly manifest: Manifest, private readonly transport: PeerTransport) {}

  // ---- server role: answer other peers ----
  servedPieceIndexes(updateId: string): number[] {
    return updateId === this.manifest.updateId ? [...this.pieces.keys()] : [];
  }

  servePiece(updateId: string, index: number): Uint8Array | undefined {
    return updateId === this.manifest.updateId ? this.pieces.get(index) : undefined;
  }

  // ---- membership: partial view of the network ----
  addNeighbor(peerId: string): void {
    if (peerId !== this.id) this.neighbors.add(peerId);
  }

  removeNeighbor(peerId: string): void {
    this.neighbors.delete(peerId);
  }

  // ---- client role: fetch what we are missing ----
  get isComplete(): boolean {
    return this.pieces.size === this.manifest.pieceHashes.length;
  }

  acceptPiece(index: number, data: Uint8Array): boolean {
    if (sha256(data) !== this.manifest.pieceHashes[index]) return false; // corrupt or malicious
    this.pieces.set(index, data);
    return true;
  }

  async syncRound(): Promise<number> {
    const { updateId } = this.manifest;
    const holders = new Map<number, string[]>();

    for (const peer of this.neighbors) {
      try {
        for (const index of await this.transport.havePieces(peer, updateId)) {
          if (!this.pieces.has(index)) holders.set(index, [...(holders.get(index) ?? []), peer]);
        }
      } catch {
        this.removeNeighbor(peer); // unreachable peers drop out of our view
      }
    }

    // Rarest first: pieces held by few peers are the ones most at risk of disappearing.
    const wanted = [...holders.entries()].sort((a, b) => a[1].length - b[1].length);
    let fetched = 0;
    for (const [index, peers] of wanted) {
      const source = peers[Math.floor(Math.random() * peers.length)]!;
      const data = await this.transport.fetchPiece(source, updateId, index).catch(() => undefined);
      if (data && this.acceptPiece(index, data)) fetched++;
    }
    return fetched;
  }

  assemble(): Uint8Array {
    if (!this.isComplete) throw new Error(`${this.id} is missing pieces`);
    const ordered = this.manifest.pieceHashes.map((_, i) => this.pieces.get(i)!);
    const out = new Uint8Array(ordered.reduce((n, p) => n + p.length, 0));
    let offset = 0;
    for (const piece of ordered) { out.set(piece, offset); offset += piece.length; }
    return out;
  }
}
```

用法：一个内存中的传输连接了一家门店中的四台终端。总部向两台终端各播种两个片段；这些终端在它们之间完成其余的部分。

```typescript
class InMemoryTransport implements PeerTransport {
  readonly peers = new Map<string, UpdatePeer>();
  async havePieces(peerId: string, updateId: string): Promise<number[]> {
    const peer = this.peers.get(peerId);
    if (!peer) throw new Error(`unreachable: ${peerId}`);
    return peer.servedPieceIndexes(updateId);
  }
  async fetchPiece(peerId: string, updateId: string, index: number): Promise<Uint8Array | undefined> {
    return this.peers.get(peerId)?.servePiece(updateId, index);
  }
}

// Headquarters builds the update and its manifest.
const update = new TextEncoder().encode("catalog-2026-w50|prices|images|kiosk-patch-4.2.1".repeat(1_000));
const pieceSize = 8_192;
const rawPieces: Uint8Array[] = [];
for (let o = 0; o < update.length; o += pieceSize) rawPieces.push(update.slice(o, o + pieceSize));
const manifest: Manifest = { updateId: "2026-w50", pieceSize, pieceHashes: rawPieces.map(sha256) };

const transport = new InMemoryTransport();
const kiosks = ["k1", "k2", "k3", "k4"].map((id) => new UpdatePeer(id, manifest, transport));
for (const k of kiosks) {
  transport.peers.set(k.id, k);
  for (const other of kiosks) k.addNeighbor(other.id);
}

// The origin seeds each piece into the store once, split between two kiosks.
rawPieces.forEach((piece, i) => kiosks[i % 2 === 0 ? 0 : 2]!.acceptPiece(i, piece));

let rounds = 0;
while (!kiosks.every((k) => k.isComplete) && rounds < 10) {
  rounds++;
  await Promise.all(kiosks.map((k) => k.syncRound()));
}
console.log(`all kiosks complete after ${rounds} rounds:`, kiosks.every((k) => k.isComplete));
console.log("bytes match:", sha256(kiosks[3]!.assemble()) === sha256(update));
```

源头把每一个片段只发送了一次；门店的上行链路只承载了更新的一份副本，而不是十二份。有三个细节让它成为一个真正的 P2P 设计，而不是一个玩具。每一个对等方都运行相同的代码，并扮演两种角色。对等方对照清单验证每一个片段，所以一台损坏的或怀有敌意的终端无法毒害其他终端。而且无法到达的邻居会悄无声息地从视图中消失，所以人员流动会让系统逐渐降级，而不是让它崩溃。一个生产系统会为成员关系增加[流言传播](../流言传播/)，使终端无需这里硬编码的全连接网状结构就能了解彼此。

## 何时使用

- 对同样内容的需求是突发性的、广泛的，而你希望容量随着消费者的数量而增长：软件更新、媒体分发、大型数据集共享。
- 参与者在边缘拥有空闲的资源，并且彼此之间可以互相到达。
- 不应当由任何单一的一方拥有、控制或者能够关闭这个系统，例如在去中心化账本或抗审查的发布中。
- 相近的参与者之间的低延迟，比一次往返中心服务器更重要：语音和视频通话、多人游戏会话、本地协作。
- 当任何一个单独的节点（包括原始的源头）离线时，系统都必须继续工作。

## 何时不使用

- 你需要一个单一的权威答案、严格的一致性，或者对共享数据的事务。一台带有复制的中心服务器，就像在[客户端-服务器架构](../客户端-服务器架构/)中那样，要简单得多。
- 参与者很少、很稳定，并且资源充足。一台服务器可以轻而易举地处理这样的负载。
- 你必须精确地控制谁能看到什么数据，并审计每一次访问。数据会扩散到你没有选择的对等方那里。
- 设备由电池供电或使用按流量计费的连接，而用户会反对他们的资源被用于他人。
- 你的团队承担不起调试一个状态分散在数千台不由它运营的机器上的系统。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 容量随着参与者的数量而增长 | 发现、路由和 NAT 穿透增加了显著的复杂性 |
| 没有单点故障或单点控制 | 没有单一的权威，所以一致性很弱或者代价高昂 |
| 利用边缘的空闲资源，降低了中心的成本 | 安全更加困难：对等方可能会撒谎、搭便车或者进行泛洪（女巫攻击） |
| 能够在人员流动以及原始源头丢失的情况下存活 | 性能参差不齐，难以预测 |
| 相近的对等方之间路径很短 | 难以监控、调试、升级和治理 |
| 能够抵抗关闭和审查 | 中继数据的参与者面临法律和隐私上的风险 |

核心矛盾在于去中心化与控制之间。移除服务器，就移除了瓶颈、单点故障和成本中心，同时也移除了那个你可以强制执行规则、看到一切并修复问题的地方。许多成功的系统最终选择了一种混合方案：一个用于信任的轻薄中心元素（签名的清单、身份、引导），以及用于大批量工作的对等方。问一问哪项工作真正需要一个中心，并且只保留那一项。

## 实现要点

- **把信任锚定在对等方之外。** 对清单进行签名，或者使用内容寻址的标识符（哈希就是名字），使任何一个对等方都可以验证来自任何其他对等方的数据。
- **为 NAT 和防火墙做好规划。** 使用一种标准的 [NAT 穿透](https://en.wikipedia.org/wiki/NAT_traversal)技术，例如 ICE（交互式连接建立，RFC 8445），并为无法直接连接的对等方提供中继。
- **想办法进行引导。** 一个新的对等方至少需要一个地址才能开始：一份种子节点列表、一个追踪服务器、局域网发现，或者一个 DNS 名称。
- **检测离开。** 使用[心跳](../心跳/)或者在请求失败时进行驱逐，使死掉的对等方离开视图。
- **在需要查找时确定性地放置数据。** [一致性哈希](../一致性哈希/)是 DHT 的基础，它把每一个键分配给相近的对等方，并在对等方加入或离开时限制重新洗牌的范围。
- **当对等方进行写入时，预料到会有冲突。** 对于可变的共享数据，使用带有[版本向量](../版本向量/)的[无主复制](../无主复制/)来检测并发的更新，或者使用一个[无冲突复制数据类型](../无冲突复制数据类型/)来自动合并它们。
- **遏制搭便车。** BitTorrent 的“以牙还牙”阻塞机制奖励那些进行上传的对等方；没有某种激励，许多对等方只会消费。
- **在人员流动的情况下进行测试。** 大规模地模拟对等方的加入、离开和撒谎；在一个稳定的网络下的正确性证明不了多少东西。

## 已知应用

- BitTorrent 通过在对等方之间交换片段来分发文件，使用追踪服务器或一个基于 Kademlia 的 DHT 进行发现。
- IPFS（星际文件系统）使用一个 DHT 在对等方之间存储和检索内容寻址的数据。
- 比特币和许多其他区块链通过一个没有中心服务器的对等网络传播交易和区块。
- WebRTC 让浏览器直接交换音频、视频和数据，只在需要时使用服务器进行信令和中继。
- Windows 传递优化（Delivery Optimization）可以从局域网或互联网上的其他 PC 获取 Windows 更新。
- Amazon 的 Dynamo 和 Apache Cassandra 使用对称的、类似对等方的存储节点，以及基于流言的成员关系。

## 相关模式

- [客户端-服务器架构](../客户端-服务器架构/)：带有一个中心权威的不对称替代方案；大多数 P2P 系统会为了引导或信任借用它的一点东西。
- [流言传播](../流言传播/)：对等方如何在没有中心注册中心的情况下传播成员关系和状态。
- [一致性哈希](../一致性哈希/)：分布式哈希表背后的放置方案。
- [无主复制](../无主复制/)：任何节点都接受写入的对等式复制。
- [无冲突复制数据类型](../无冲突复制数据类型/)：对等方可以独立地更新、并在无需协调的情况下合并的数据类型。
- [版本向量](../版本向量/)：追踪在不同对等方上所做的更新之间的因果关系。
- [心跳](../心跳/)：检测已经离开或出现故障的对等方。
- [代理者模式](../代理者模式/)：通过一个中介路由每一个请求，而对等方一旦找到了彼此就会直接交谈。

## 参考文献与延伸阅读

- G. Camarillo（编）与 IAB，“Peer-to-Peer (P2P) Architecture: Definition, Taxonomies, Examples, and Applicability”，RFC 5694，IETF，2009 年。<https://www.rfc-editor.org/rfc/rfc5694>
- Petar Maymounkov 和 David Mazières，“Kademlia: A Peer-to-peer Information System Based on the XOR Metric”，International Workshop on Peer-to-Peer Systems（IPTPS），2002 年。<https://pdos.csail.mit.edu/~petar/papers/maymounkov-kademlia-lncs.pdf>
- Ion Stoica、Robert Morris、David Karger、M. Frans Kaashoek 和 Hari Balakrishnan，“Chord: A Scalable Peer-to-peer Lookup Service for Internet Applications”，ACM SIGCOMM，2001 年。<https://doi.org/10.1145/383059.383071>
- Bram Cohen，“The BitTorrent Protocol Specification”，BEP 3。<https://www.bittorrent.org/beps/bep_0003.html>
- Satoshi Nakamoto，“Bitcoin: A Peer-to-Peer Electronic Cash System”，2008 年。<https://bitcoin.org/bitcoin.pdf>
- A. Keranen、C. Holmberg 和 J. Rosenberg，“Interactive Connectivity Establishment (ICE): A Protocol for Network Address Translator (NAT) Traversal”，RFC 8445，IETF，2018 年。<https://www.rfc-editor.org/rfc/rfc8445>
- Andrew S. Tanenbaum 和 Maarten van Steen，*Distributed Systems: Principles and Paradigms*，第 2 版，Pearson Prentice Hall，2007 年。第 2 章讲解了结构化、非结构化和混合的对等网络架构。
- Wikipedia，“Peer-to-peer”。<https://en.wikipedia.org/wiki/Peer-to-peer>
