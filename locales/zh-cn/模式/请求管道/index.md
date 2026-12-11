---
title: 请求管道
slug: 请求管道
category: distributed-systems
kind: pattern
summary: 在一条连接上发送好几个请求而不等待每一个响应，使网络往返相互重叠，而不是累加起来。
aliases:
  - 流水线
  - 流水线化请求
  - Pipelining
  - Pipelined requests
tags:
  - distributed-systems
  - networking
  - latency
  - throughput
related:
  - 单套接字通道
  - 请求批处理
  - 单一更新队列
  - 请求等待列表
  - 关联标识符
  - 背压
  - 复制日志
  - 领导者与追随者
---
# 请求管道

## 概要

请求管道让一个客户端在前一个请求的响应到达之前就把下一个请求放到线路上。请求和响应仍然在一条有序的连接上传输，但往返相互重叠，所以吞吐量受限于带宽和服务器速度，而不是网络延迟。对处于传输中的请求数量设置一个上限，可以防止客户端压垮服务器。

## 别名

流水线（Pipelining）、流水线化请求（pipelined requests）。HTTP/1.1 把同样的思想称为 [HTTP 流水线](https://en.wikipedia.org/wiki/HTTP_pipelining)；Redis 把它记录为“pipelining”。

## 意图

通过同时让好几个请求处于传输中，在一条往返时间很长的连接上提高吞吐量并降低端到端延迟，同时保持它们被发送的顺序，并限制可以堆积起来的未确认工作的数量。

## 问题

设想一个复制的订单数据库。领导者把每一个被接受的订单追加到它的[预写日志](../预写日志/)中，然后把新的条目发送给每一个追随者。最简单的复制循环发送一批条目，等待追随者确认它，然后才发送下一批。

领导者和一个追随者位于不同的可用区，[往返时间](https://en.wikipedia.org/wiki/Round-trip_delay)为 2 毫秒。追随者把一批条目追加到它自己的日志中大约需要 0.2 毫秒。在严格的请求与响应之下，领导者每秒最多只能向那个追随者发送 500 批，而连接大约 90% 的时间都处于空闲状态，等待数据包穿越网络。在一阵订单突发之下，条目在领导者上排起了队，提交延迟不断攀升，而没有人能在 CPU、磁盘或带宽中找到瓶颈。瓶颈就是等待。

打开更多的连接可以隐藏延迟，但追随者必须按照日志顺序应用条目。好几条连接会乱序地投递它们，迫使追随者进行重排序、缓冲和缺口检测。你想要的是保持一条有序的连接（一个[单套接字通道](../单套接字通道/)），并停止在每一次发送之后进行等待。

## 背景与制约因素

- **延迟占主导地位。** 当往返时间远大于服务器在每一个请求上花费的时间时，在严格的请求与响应之下，连接大部分时间都是空闲的。
- **顺序很重要。** 复制、日志传送以及许多有状态的协议需要请求按照它们被发出的顺序被处理。一条单一的连接免费为你提供这种顺序。
- **服务器的内存是有限的。** 每一个处于传输中的请求都会占用两端的缓冲区。无限制的流水线化会把一台缓慢的服务器变成一个内存问题。
- **故障更难归因。** 当有十个请求处于传输中而连接断开时，客户端必须决定其中哪些已经生效了。
- **队头阻塞。** 在一条有序的连接上，一个缓慢的请求会延迟它之后的每一个响应。参见[队头阻塞](https://en.wikipedia.org/wiki/Head-of-line_blocking)。
- **调用代码的简洁性。** 调用者想写 `await send(request)`，而不想去思考窗口和序列号。

## 解决方案

把发送与接收分离开来。只要未应答请求的数量保持在一个限制之下，即**最大传输中请求数**，客户端就会在请求一准备好时就把它们写入连接。一个单独的读取者在响应到达时消费它们，并完成相匹配的待处理请求。当达到限制时，新的请求会在一个本地队列中等待，直到一个响应释放出一个槽位。

参与者有：

- **调用者**：发出请求并等待它们结果的代码。
- **流水线化客户端**：拥有连接、传输中请求表和等待队列。它为每一个请求分配一个[关联标识符](../关联标识符/)，使响应即使在协议允许它们乱序的情况下也能被匹配。
- **发送者**：在传输中的数量低于限制时把请求写入连接。
- **接收者**：读取响应，把每一个响应与它的待处理请求相匹配，完成它，并释放一个槽位。
- **服务器**：按照到达顺序处理来自连接的请求，并以同样的顺序写入响应。在服务器端，一个[单一更新队列](../单一更新队列/)是很自然的选择，因为它按顺序一次一个地处理请求。

传输中的限制是一个滑动窗口，与 TCP 用于它的拥塞窗口的思想相同。把它设置为大约是服务器在一次往返期间能够完成的请求数量。根据[利特尔法则](https://en.wikipedia.org/wiki/Little%27s_law)，吞吐量等于处于传输中的请求数量除以每一个请求在系统中花费的时间，所以在 2 毫秒的往返上，一个大小为 10 的窗口每秒最多可以处理 5,000 个请求，而没有流水线化时是 500 个。

## 结构

```mermaid
sequenceDiagram
    participant C as Pipelined client
    participant S as Server
    C->>S: request 1
    C->>S: request 2
    C->>S: request 3
    Note over C: window of 3 is full, request 4 waits locally
    S-->>C: response 1
    C->>S: request 4
    S-->>C: response 2
    S-->>C: response 3
    S-->>C: response 4
```

客户端背靠背地发送三个请求。当窗口填满时，请求 4 在客户端的队列中等待。一旦响应 1 到达，一个槽位就会打开，请求 4 就会被发出，而响应 2 和 3 仍在穿越网络。服务器从这个客户端那里看到的未应答请求永远不会超过三个，并且它按照它们到达的顺序处理它们。

## 示例

下面的客户端可以在任何有序的、分帧的传输层之上工作（一个带有长度前缀帧的 TCP 套接字、一个 WebSocket，或者一个测试替身）。它用一个关联 ID 标记每一个请求，最多保持 `maxInFlight` 个未完成的请求，把其余的放入队列，并在连接关闭时让所有待处理的请求失败。

```typescript
export interface Frame {
  correlationId: number;
  payload: unknown;
}

export interface FramedTransport {
  send(frame: Frame): void;
  onFrame(handler: (frame: Frame) => void): void;
  onClose(handler: (reason: Error) => void): void;
}

interface Pending {
  resolve: (payload: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

interface Queued {
  payload: unknown;
  resolve: (payload: unknown) => void;
  reject: (error: Error) => void;
}

export class PipelinedClient {
  private nextId = 1;
  private readonly inFlight = new Map<number, Pending>();
  private readonly waiting: Queued[] = [];
  private closedWith: Error | undefined;

  constructor(
    private readonly transport: FramedTransport,
    private readonly maxInFlight = 16,
    private readonly maxQueued = 1_000,
    private readonly timeoutMs = 5_000,
  ) {
    transport.onFrame((frame) => this.handleResponse(frame));
    transport.onClose((reason) => this.failAll(reason));
  }

  request<T>(payload: unknown): Promise<T> {
    if (this.closedWith) return Promise.reject(this.closedWith);
    if (this.waiting.length >= this.maxQueued) {
      return Promise.reject(new Error("pipeline queue full; slow down"));
    }
    return new Promise<T>((resolve, reject) => {
      this.waiting.push({ payload, resolve: resolve as (p: unknown) => void, reject });
      this.drain();
    });
  }

  get outstanding(): number {
    return this.inFlight.size;
  }

  private drain(): void {
    while (this.inFlight.size < this.maxInFlight && this.waiting.length > 0) {
      const next = this.waiting.shift()!;
      const correlationId = this.nextId++;
      const timer = setTimeout(
        () => this.failAll(new Error(`request ${correlationId} timed out`)),
        this.timeoutMs,
      );
      this.inFlight.set(correlationId, { resolve: next.resolve, reject: next.reject, timer });
      this.transport.send({ correlationId, payload: next.payload });
    }
  }

  private handleResponse(frame: Frame): void {
    const pending = this.inFlight.get(frame.correlationId);
    if (!pending) return; // late response after a timeout; ignore
    this.inFlight.delete(frame.correlationId);
    clearTimeout(pending.timer);
    pending.resolve(frame.payload);
    this.drain();
  }

  // On an ordered channel, one lost response means the stream is unreliable:
  // fail everything and let the caller reconnect and resend.
  private failAll(reason: Error): void {
    this.closedWith = reason;
    for (const pending of this.inFlight.values()) {
      clearTimeout(pending.timer);
      pending.reject(reason);
    }
    this.inFlight.clear();
    for (const queued of this.waiting.splice(0)) queued.reject(reason);
  }
}
```

这里一个领导者把订单日志条目复制给一个追随者。它不再在发送下一批之前等待每一个确认，然而条目仍然按照日志顺序到达，因为它们共享同一条连接。

```typescript
interface LogEntry { index: number; term: number; command: { type: "PlaceOrder"; orderId: string } }
interface AppendRequest { kind: "append"; leaderTerm: number; entries: LogEntry[] }
interface AppendResponse { success: boolean; matchIndex: number }

class FollowerReplicator {
  private matchIndex = 0;

  constructor(private readonly client: PipelinedClient, private readonly term: number) {}

  async replicate(entries: LogEntry[]): Promise<void> {
    const response = await this.client.request<AppendResponse>({
      kind: "append",
      leaderTerm: this.term,
      entries,
    } satisfies AppendRequest);
    if (!response.success) throw new Error(`follower rejected entries at ${entries[0]?.index}`);
    this.matchIndex = Math.max(this.matchIndex, response.matchIndex);
  }

  get acknowledgedUpTo(): number {
    return this.matchIndex;
  }
}

declare const transport: FramedTransport;
declare function nextEntriesFromLog(): AsyncIterable<LogEntry[]>;

const replicator = new FollowerReplicator(new PipelinedClient(transport, 8), 42);
const inFlight: Promise<void>[] = [];
for await (const batch of nextEntriesFromLog()) {
  inFlight.push(replicator.replicate(batch)); // do not await here: that would undo the pipeline
}
await Promise.all(inFlight);
console.log(`follower acknowledged up to index ${replicator.acknowledgedUpTo}`);
```

循环有意地不等待每一个调用。决定有多少批处于未完成状态的是客户端中大小为 8 的窗口，而不是循环。`maxQueued` 限制就是[背压](../背压/)信号：当追随者远远落后时，`request` 会拒绝，而领导者可以减缓它的摄入速度，或者把追随者标记为滞后。

## 何时使用

- 客户端与服务器之间的往返时间与服务器处理每个请求的时间相比很大，例如在跨可用区或跨区域的链路上。
- 一条连接上的请求必须按顺序被处理，所以打开并行的连接会破坏正确性。
- 一个领导者把一个日志复制给追随者，并想要在不放弃排序的情况下获得高吞吐量。
- 一个客户端向一个能快速处理它们的服务器发出许多小的、独立的命令，例如一个键值存储或缓存。
- 你已经在使用一个[单套接字通道](../单套接字通道/)，并且想阻止它处于空闲状态。

## 何时不使用

- 每一个请求都依赖于前一个请求的结果（读取一个值，然后决定写入什么）。在答案到达之前，什么都不能处于传输中。
- 服务器不保证在一条连接上按序处理，而协议也没有关联标识符。这时流水线化会产生不匹配的响应。
- 请求的代价差异很大，所以排在前面的一个缓慢的请求会拖住它后面许多快速的请求。转而使用一个带有独立流的多路复用协议。
- 请求不是[幂等的](https://en.wikipedia.org/wiki/Idempotence)，而你在一次连接故障之后无法分辨它们之中哪些已被应用。
- 往返时间非常小（同一台主机、同一个机架），而额外的状态并不值得。
- 你需要的是更少的消息，而不是更少的等待。把请求组合到一条消息中是一个[请求批处理](../请求批处理/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 吞吐量不再受限于每次往返一个请求 | 更多的客户端状态：传输中请求表、等待队列、定时器 |
| 在一条连接上保持请求顺序 | 队头阻塞：一个缓慢的响应会延迟它之后的每一个响应 |
| 当服务器按序处理时，可以与现有的请求与响应协议一起工作 | 在一次连接故障之后，好几个传输中请求的结果是未知的 |
| 一个可调的窗口提供了天然的流量控制 | 一个过大的窗口会浪费服务器内存并延长恢复时间 |
| 可以很好地与批处理结合，获得更高的吞吐量 | 错误处理更粗粒度：一个丢失的响应通常会让整个流水线失败 |

核心矛盾在于吞吐量与影响范围之间。一个更大的窗口让链路保持更忙碌并吸收更多的延迟，但它也意味着当出现问题时有更多的请求处于悬而未决的状态，有更多的内存停留在缓冲区中，并且一个单一的缓慢请求会拖住它后面更多的工作。从一个接近你的链路以请求数表示的带宽时延积的窗口开始，进行测量，如果尾部延迟增长就降低它。用幂等的处理器或序列号让重试的请求变得安全，使“重发最后一个已确认请求之后的一切”始终是一种正确的恢复方式。

## 实现要点

- **请求管道与请求批处理的对比。** 一个[请求批处理](../请求批处理/)把许多请求打包到一条网络消息中，削减每条消息的开销。一个管道发送单独的消息而在它们之间不等待，削减空闲时间。它们是互补的：Kafka 生产者按分区对记录进行批处理，同时也在每条连接上保持好几批处于传输中。
- **请求管道与请求合并的对比。** [请求合并](../请求合并/)把相同的并发请求合并为一个。流水线化让每一个请求保持独立。
- **重试时的排序。** 如果客户端在之后的请求已经成功的情况下重试一个失败的请求，顺序就会丢失。Kafka 通过限制 `max.in.flight.requests.per.connection` 来解决这个问题，并且在启用幂等生产者时，使用每个分区的序列号，使代理可以拒绝重复的和乱序的写入。
- **故障处理。** 在一个有序的通道上，最简单而正确的行为就是示例中的那种：当任何请求超时时，把连接当作已断开，让所有传输中的请求失败，重新连接，并从最后一个已确认的位置开始重发。
- **服务器端。** 服务器必须在前一个响应仍在被写入时读取下一个请求，并且它必须按顺序作答。为状态变更搭配一个[单一更新队列](../单一更新队列/)，并在响应依赖于其他节点时搭配一个[请求等待列表](../请求等待列表/)。
- **测试。** 使用一个以可控的时长延迟响应的内存传输层。断言处于未完成状态的帧永远不会超过 `maxInFlight` 个，响应会兑现正确的 promise，并且关闭传输层会拒绝每一个待处理的和排队中的调用。

## 已知应用

- HTTP/1.1 定义了流水线（RFC 9112 保留了响应按照请求顺序返回的规则）。由于队头阻塞和有缺陷的代理，浏览器大多禁用了它，而 HTTP/2 用多路复用的流取代了它。
- Redis 客户端支持流水线，在读取回复之前发送许多命令。
- Apache Kafka 生产者在每条代理连接上最多保持 `max.in.flight.requests.per.connection` 个未确认的请求。
- 诸如 etcd 之类的 Raft 实现会把发往追随者的 AppendEntries 消息流水线化，而 Raft 的博士论文把流水线描述为一种优化。
- Apache ZooKeeper 的领导者通过每个追随者一条连接把提案以流的方式发送给追随者，而不等待每一个确认。

## 相关模式

- [单套接字通道](../单套接字通道/)：提供管道在其上运行的有序连接。
- [请求批处理](../请求批处理/)：把请求分组到一条消息中；流水线化则让单独的消息相互重叠。两者常常一起使用。
- [单一更新队列](../单一更新队列/)：在服务器上按顺序一次一个地处理流水线化的请求。
- [请求等待列表](../请求等待列表/)：让一台服务器可以持有一个流水线化的请求，直到其他节点作出响应，而不阻塞连接的读取者。
- [关联标识符](../关联标识符/)：当有不止一个请求处于未完成状态时，把响应与请求相匹配。
- [背压](../背压/)：窗口和队列的限制就是一种背压机制。
- [复制日志](../复制日志/)和[领导者与追随者](../领导者与追随者/)：流水线化复制最常见的场景。

## 参考文献与延伸阅读

- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。<https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi，“Request Pipeline”，martinfowler.com。<https://martinfowler.com/articles/patterns-of-distributed-systems/request-pipeline.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。<https://dataintensive.net/>
- Diego Ongaro 和 John Ousterhout，“In Search of an Understandable Consensus Algorithm”，USENIX Annual Technical Conference，2014 年。<https://raft.github.io/raft.pdf>
- R. Fielding、M. Nottingham 和 J. Reschke（编），RFC 9112，“HTTP/1.1”，IETF，2022 年。<https://www.rfc-editor.org/rfc/rfc9112>
- Redis 文档，“Redis pipelining”。<https://redis.io/docs/latest/develop/using-commands/pipelining/>
- Apache Kafka 文档，生产者配置（`max.in.flight.requests.per.connection`、`enable.idempotence`）。<https://kafka.apache.org/documentation/>
- Wikipedia，“HTTP pipelining”。<https://en.wikipedia.org/wiki/HTTP_pipelining>
