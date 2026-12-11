---
title: 单套接字通道
slug: 单套接字通道
category: distributed-systems
kind: pattern
summary: 通过一条长期存活的 TCP 连接发送两台服务器之间的每一个请求，使请求按照它们被发送的顺序到达并被处理。
aliases:
  - Single-Socket Channel
tags:
  - distributed-systems
  - networking
  - ordering
  - replication
related:
  - 请求管道
  - 请求批处理
  - 单一更新队列
  - 领导者与追随者
  - 复制日志
  - 心跳
  - 连接池
  - 幂等接收者
---
# 单套接字通道

## 概要

单套接字通道把从一台服务器到另一台服务器的所有通信都保持在一条单一的、长期存活的 [TCP](https://en.wikipedia.org/wiki/Transmission_Control_Protocol) 连接上。TCP 已经保证了字节按顺序到达，没有缺口也没有重复，所以只要接收者一次一个地读取并处理来自那条连接的请求，请求就会严格按照它们被发送的顺序被处理。你从传输层免费得到了排序和重传，而无需自己构建它们。

## 别名

Single-Socket Channel。

## 意图

通过依赖一条连接上 TCP 的按序投递，而不是依赖跨多条连接的应用层排序，廉价而可靠地保持从一个发送者到一个接收者的请求顺序，例如一个领导者把日志条目复制给一个追随者。

## 问题

一个复制元数据存储中的领导者向每一个追随者发送追加请求：条目 101，然后是 102，然后是 103。第一个实现使用了一个[连接池](../连接池/)和一个 HTTP 客户端，因为这个团队就是这样调用其他每一个服务的。在负载之下，连接池为这三个请求分发了三条不同的连接。条目 103 先在一条新的连接上到达，条目 101 卡在一次缓慢的握手之后，而条目 102 在一次重置之后被重试。追随者看到的是 103、102、101。

追随者的一致性检查会拒绝乱序的追加，所以领导者退避并重发，而吞吐量崩溃了。更糟糕的是，一个携带着新提交索引的心跳可能会超过它所指向的那次追加。这个团队开始在 HTTP 之上添加序列号、重排序缓冲区和缺口检测，这是对 TCP 在一条单一连接之内已经做到的事情的一次缓慢的、充满缺陷的重新实现。

## 背景与制约因素

- **顺序很重要。** 复制、状态变更通知以及许多协议只有在按照发送顺序被处理时才是正确的。
- **TCP 提供顺序，但只是按连接提供。** 两条连接是两个独立的流，它们之间没有任何顺序。
- **打开连接是昂贵的。** TCP 和 TLS 握手会增加往返，所以无论如何你都想重用连接。
- **连接会失败。** 当一条连接断开时，一些请求可能已经被处理了，而另一些还没有；仅凭 TCP，发送者无法分辨是哪些。
- **一个缓慢的请求会阻塞其余的请求。** 在一个流上的严格排序意味着[队头阻塞](https://en.wikipedia.org/wiki/Head-of-line_blocking)。
- **吞吐量仍然很重要。** 在发送下一个请求之前等待每一个响应会浪费连接。

## 解决方案

在每一对需要排序的服务器之间，恰好打开一条连接，并在它上面发送每一个请求。不要把请求交给一个通用的连接池，也不要为每一个请求打开一条新的连接。

在发送方，通道拥有套接字。调用者把请求放入队列；通道按照入队顺序把它们写入套接字，并对它们进行分帧，使接收者可以找到消息的边界（例如，一个长度前缀）。每一个请求都携带着一个关联 ID，使响应可以与调用者相匹配。

在接收方，每一条连接都由一个读取者读取，它严格按顺序处理请求，通常是把它们交给一个[单一更新队列](../单一更新队列/)。响应以同样的顺序在同一条连接上返回。

当连接断开时，通道让每一个待处理的请求失败，打开一条新的连接，并让上层的协议决定要重发什么。那个协议必须容忍重复，因为一个请求可能已经被处理了，即使它的响应丢失了。在一个[复制日志](../复制日志/)中，追随者的日志索引检查自然地做到了这一点；在其他地方，由一个[幂等接收者](../幂等接收者/)来做到。

参与者有：

- **通道**：为每一个对等节点拥有一个套接字，按顺序对请求进行分帧和写入，匹配响应，并处理重新连接。
- **分帧**：一个长度前缀或分隔符，它把 TCP 的字节流变成离散的消息。
- **关联 ID**：让响应找到它们的调用者，并让检测一个丢失的或不匹配的响应成为可能。
- **接收者循环**：从连接中读取帧，并依次处理它们。
- **重试策略**：上层如何处理那些在连接断开时失败了的请求。

## 结构

```mermaid
sequenceDiagram
    participant L as Leader channel
    participant S as TCP connection
    participant F as Follower reader
    participant Q as Singular update queue
    L->>S: frame #1 append(101)
    L->>S: frame #2 append(102)
    L->>S: frame #3 heartbeat(commit=102)
    S->>F: #1, #2, #3 in send order
    F->>Q: handle #1, then #2, then #3
    Q-->>F: results in order
    F-->>L: responses #1, #2, #3 on the same connection
```

发送者写入三个帧，而不等待响应。TCP 按顺序投递它们，而追随者一次一个地处理它们，所以推进提交索引的心跳永远不可能在它所覆盖的追加之前被应用。

## 示例

示例是一个使用内置 `net` 模块的 Node.js 客户端通道。它用一个 4 字节的长度前缀对 JSON 消息进行分帧，在重新连接之后保持发送顺序，并把一个超时的请求当作一个断开的通道来对待，因为在一个有序的流上，一个缺失的响应意味着你再也无法信任它之后的东西。

```typescript
import { createConnection, type Socket } from "node:net";

interface Frame<T = unknown> { id: number; type: string; body: T }

export class ChannelBrokenError extends Error {
  constructor(reason: string) {
    super(`channel broken: ${reason}`);
    this.name = "ChannelBrokenError";
  }
}

interface Pending {
  resolve: (body: unknown) => void;
  reject: (error: Error) => void;
  timer: NodeJS.Timeout;
}

export class SingleSocketChannel {
  private socket?: Socket;
  private connecting?: Promise<Socket>;
  private readonly pending = new Map<number, Pending>();
  private nextId = 1;
  private buffered = Buffer.alloc(0);

  constructor(
    private readonly host: string,
    private readonly port: number,
    private readonly requestTimeoutMs = 5_000,
  ) {}

  async send<Res>(type: string, body: unknown): Promise<Res> {
    // Ids are assigned before any await, so they reflect call order.
    const id = this.nextId++;
    const socket = await this.connect(); // awaiting one shared promise resumes callers in call order
    return new Promise<Res>((resolve, reject) => {
      const timer = setTimeout(() => this.break(`request ${id} timed out`), this.requestTimeoutMs);
      this.pending.set(id, { resolve: resolve as (b: unknown) => void, reject, timer });
      const payload = Buffer.from(JSON.stringify({ id, type, body } satisfies Frame));
      const header = Buffer.alloc(4);
      header.writeUInt32BE(payload.length);
      socket.write(Buffer.concat([header, payload]));
    });
  }

  close(): void {
    this.break("closed by caller");
  }

  private connect(): Promise<Socket> {
    if (this.socket && !this.socket.destroyed) return Promise.resolve(this.socket);
    this.connecting ??= new Promise<Socket>((resolve, reject) => {
      const socket = createConnection({ host: this.host, port: this.port });
      socket.setNoDelay(true); // small frames should not wait for Nagle's algorithm
      socket.setKeepAlive(true, 10_000);
      socket.once("connect", () => {
        this.socket = socket;
        this.connecting = undefined;
        resolve(socket);
      });
      socket.on("data", (chunk) => this.onData(chunk));
      socket.on("error", (err) => {
        this.connecting = undefined;
        reject(new ChannelBrokenError(err.message));
        this.break(err.message);
      });
      socket.on("close", () => this.break("connection closed"));
    });
    return this.connecting;
  }

  private onData(chunk: Buffer): void {
    this.buffered = Buffer.concat([this.buffered, chunk]);
    while (this.buffered.length >= 4) {
      const length = this.buffered.readUInt32BE(0);
      if (this.buffered.length < 4 + length) return;
      const frame = JSON.parse(this.buffered.subarray(4, 4 + length).toString("utf8")) as Frame;
      this.buffered = this.buffered.subarray(4 + length);
      const waiter = this.pending.get(frame.id);
      if (!waiter) continue; // late reply to a request we already failed
      clearTimeout(waiter.timer);
      this.pending.delete(frame.id);
      waiter.resolve(frame.body);
    }
  }

  // Fail everything in flight; the next send opens a fresh connection.
  private break(reason: string): void {
    const socket = this.socket;
    this.socket = undefined;
    this.buffered = Buffer.alloc(0);
    socket?.destroy();
    for (const [id, waiter] of this.pending) {
      clearTimeout(waiter.timer);
      waiter.reject(new ChannelBrokenError(reason));
      this.pending.delete(id);
    }
  }
}
```

一个领导者在它的整个任期内为每一个追随者保持一个通道，并通过它发送追加和心跳。当通道断开时，领导者不会去猜测什么已经被应用了；它让追随者对下一次追加的回复告诉它从哪里恢复。

```typescript
interface AppendEntries { term: number; prevIndex: number; prevTerm: number; entries: unknown[]; leaderCommit: number }
interface AppendResult { term: number; success: boolean; matchIndex: number }

const followers = new Map([
  ["meta-2", new SingleSocketChannel("meta-2.internal", 7_400)],
  ["meta-3", new SingleSocketChannel("meta-3.internal", 7_400)],
]);

async function replicate(follower: string, request: AppendEntries): Promise<AppendResult | undefined> {
  try {
    return await followers.get(follower)!.send<AppendResult>("append", request);
  } catch (error) {
    if (error instanceof ChannelBrokenError) return undefined; // retry on the next heartbeat tick
    throw error;
  }
}
```

接收方同样重要。每一条连接的帧都必须一个接一个地被处理，例如通过在一个每条连接的 promise 上链接处理器（`queue = queue.then(() => handle(frame))`），或者通过把它们推送到一个单线程的更新队列上。并发地处理来自一条连接的帧，会丢掉通道之所以存在就是为了提供的那种排序。

## 何时使用

- 一个领导者向追随者发送日志条目、心跳或状态变更，而乱序地处理它们会是错误的或浪费的。
- 一个客户端会话需要它的请求按照它发出它们的顺序被应用，就像先进先出（[FIFO](https://en.wikipedia.org/wiki/FIFO_(computing_and_electronics))）的客户端顺序保证那样。
- 两台服务器交换一个稳定的消息流，所以一条持久的连接可以分摊握手的成本。
- 你想要传输层的排序和重传，而不是自己维护序列号和重排序缓冲区。

## 何时不使用

- 请求是相互独立的，顺序无关紧要。一个[连接池](../连接池/)或者好几条连接可以提供更多的并行度，并避免队头阻塞。
- 一个缓慢的请求绝不能延迟其他请求。在一个单一的流上排序意味着每一个之后的请求都要等待。
- 流量稀少并且是突发的。在一个大型网格中的每一对服务器之间保持一条连接打开，会消耗文件描述符和保活流量，却收效甚微。
- 你需要跨好几个发送者的排序。一个套接字对一个发送者的请求进行排序；全局顺序需要一个[复制日志](../复制日志/)或者一个代理。
- 路径要经过代理或负载均衡器，它们可能会把每一个请求路由到一个不同的后端，或者在客户端之间重用连接。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 排序和重传免费来自 TCP | 队头阻塞：一个缓慢的请求会延迟之后的所有请求 |
| 没有每个请求的握手；对于稳定的流量延迟很低 | 一条连接可能无法利用所有可用的带宽或核心 |
| 推理简单：发送顺序等于处理顺序 | 在一次断开之后，发送者无法分辨哪些请求已被处理 |
| 天然适合一个单线程的接收者 | 连接故障的检测依赖于超时和保活 |
| 比为每个对等节点准备一个连接池需要更少的套接字 | 一个并发处理帧的缺陷会悄无声息地破坏排序 |

核心矛盾在于排序与并行之间。一条被顺序读取的连接让排序变得简单而廉价，但它把两台服务器之间的一切都串行化了。大多数系统保留单一的通道，并通过不等待每一个响应就发送（[请求管道](../请求管道/)）以及把许多小请求打包到一个帧中（[请求批处理](../请求批处理/)）来恢复吞吐量，而不是把请求分散到多条连接上而失去顺序。

## 实现要点

- **显式地分帧。** TCP 是一个字节流，而不是一个消息流。一个长度前缀是最简单的；限制最大帧大小，使一个损坏的长度不会耗尽内存。
- **对于小的、对延迟敏感的帧，禁用 Nagle。** [Nagle 算法](https://en.wikipedia.org/wiki/Nagle%27s_algorithm)会延迟小的写入；`setNoDelay(true)` 会关闭它。
- **在超时时断开通道。** 如果一个响应缺失了，它之后的一切都是可疑的。关闭连接并重新开始，比跳过去更简单也更安全。
- **让上层的协议是幂等的。** 在一次断开期间处于传输中的请求可能已经被应用了，也可能没有。日志索引、序列号或幂等键让接收者可以忽略重复。
- **使用[心跳](../心跳/)消息。** 一条空闲的 TCP 连接可能已经死了好几分钟，操作系统才会注意到；同一个通道上的应用层心跳可以迅速检测到它，并防止中间设备丢弃它。
- **与背压搭配使用。** 限制待处理请求的数量，使一个缓慢的接收者不会让发送者缓冲无限量的数据。
- **多路复用协议是一种不同的选择。** HTTP/2 和 QUIC 在一条连接上运行许多独立的流；排序在一个流之内成立，而不是跨流成立，而 QUIC 是有意地避免了跨流的队头阻塞。

## 已知应用

- Apache ZooKeeper 客户端通过每个会话一条 TCP 连接与一台服务器对话，这支撑着 ZooKeeper 的 FIFO 客户端顺序保证。
- Apache Kafka 生产者为每一个代理保持一条连接；每个分区的排序依赖于限制那条连接上处于传输中的请求数量（`max.in.flight.requests.per.connection`），或者启用幂等生产者。
- 诸如 etcd 之类的 Raft 实现通过长期存活的流式连接向每一个对等节点发送消息。
- Unmesh Joshi 在 *Patterns of Distributed Systems* 中描述了这个模式，其示例中包括 ZooKeeper 和 Kafka。

## 相关模式

- [请求管道](../请求管道/)：在通道上发送好几个请求而不等待每一个响应，以恢复吞吐量。
- [请求批处理](../请求批处理/)：把许多小请求组合到通道上的一个帧中。
- [单一更新队列](../单一更新队列/)：在接收者上一次一个地处理来自通道的请求。
- [领导者与追随者](../领导者与追随者/)：最常见的场景，从领导者到每一个追随者各有一个通道。
- [复制日志](../复制日志/)：依赖于追加的按序投递，并在一次断开之后使用日志索引进行恢复。
- [心跳](../心跳/)：在同一个通道上发送，以检测死掉的连接和死掉的对等节点。
- [连接池](../连接池/)：相反的选择，为没有排序要求的独立请求准备许多可互换的连接。
- [幂等接收者](../幂等接收者/)：让在一个通道断开之后的重发变得安全。

## 参考文献与延伸阅读

- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。包含 Single-Socket Channel 模式。<https://martinfowler.com/articles/patterns-of-distributed-systems/single-socket-channel.html>
- Wesley Eddy（编），“Transmission Control Protocol (TCP)”，RFC 9293，IETF，2022 年。<https://www.rfc-editor.org/rfc/rfc9293>
- Patrick Hunt、Mahadev Konar、Flavio P. Junqueira 和 Benjamin Reed，“ZooKeeper: Wait-free Coordination for Internet-scale Systems”，*USENIX Annual Technical Conference*，2010 年。<https://www.usenix.org/conference/usenix-atc-10/zookeeper-wait-free-coordination-internet-scale-systems>
- Apache Kafka 文档，生产者配置。<https://kafka.apache.org/documentation/>
- Diego Ongaro 和 John Ousterhout，“In Search of an Understandable Consensus Algorithm”，*USENIX Annual Technical Conference*，2014 年。<https://raft.github.io/raft.pdf>
- Jana Iyengar 和 Martin Thomson（编），“QUIC: A UDP-Based Multiplexed and Secure Transport”，RFC 9000，IETF，2021 年。<https://www.rfc-editor.org/rfc/rfc9000>
- Wikipedia，“Head-of-line blocking”。<https://en.wikipedia.org/wiki/Head-of-line_blocking>
