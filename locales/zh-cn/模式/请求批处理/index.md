---
title: 请求批处理
slug: 请求批处理
category: distributed-systems
kind: pattern
summary: 把许多小请求组合到一条网络消息中，使每条消息的开销按每一批支付一次，而不是按每一个请求支付一次。
aliases:
  - 批处理
  - 请求批处理
  - Batching
  - Request batching
tags:
  - distributed-systems
  - networking
  - throughput
  - performance
related:
  - 请求管道
  - 单套接字通道
  - 单一更新队列
  - 预写日志
  - 请求合并
  - 背压
  - 复制日志
---
# 请求批处理

## 概要

请求批处理在客户端收集好几个请求，并把它们作为一条消息发送给服务器。服务器处理整个批次，并返回一个响应，其中包含每一个请求的单独结果。因为网络、序列化和磁盘的开销是按每条消息而不是按每个请求支付的，所以同样的硬件每秒可以处理多得多的请求，代价是在批次填满期间有一个小的、有界的延迟。

## 别名

批处理（Batching）、请求批处理（request batching）。Kafka 把等待的时间称为“linger”；数据库把存储端的版本称为组提交（group commit）。

## 意图

通过一起发送许多请求来提高吞吐量并降低每个请求的成本，同时限制每一个请求在等待批次填满时可能遭受的额外延迟。

## 问题

一个库存服务从结账那里接收库存预留。每一次预留都很小：一个 SKU、一个数量和一个订单 ID，负载大约 80 字节。库存服务是一个复制的集群，每一次写入都要经过它的领导者，领导者把它追加到一个[预写日志](../预写日志/)中，强制把日志刷写到磁盘，并复制它。

在一次闪购期间，结账每秒发送 20,000 次预留。每一次都变成它自己的网络消息，带有它自己的头部、两端各自的系统调用、它自己的序列化过程，并且在领导者上还有它自己的磁盘刷写。即使在快速的存储上，一次刷写也要花费大约一毫秒，所以一个按请求刷写的领导者的上限是每秒大约 1,000 次写入，无论每一次写入有多小。网络也是低效的：TCP 和分帧的开销可能比 80 字节的负载还要大。集群在它的磁盘和链路所能传输的一小部分处就饱和了，而增加更多的结账实例只会让队列变得更长。

这些单独的成本没有一个在很大程度上取决于消息中有多少数据。一次 64 KB 的刷写与一次 80 字节的刷写成本大致相同。浪费在于把那些固定成本支付了成千上万次。

## 背景与制约因素

- **每条消息的固定成本占主导地位。** 头部、系统调用、上下文切换、确认和磁盘刷写的成本大致相同，无论消息携带的是一个请求还是一百个请求。
- **延迟预算是真实存在的。** 等待填满一个批次会给其中的每一个请求增加延迟。调用者不会接受无限期的等待。
- **负载是不均匀的。** 在重负载之下，批次会瞬间填满。在轻负载之下，一个批次可能永远不会填满，所以时间也必须能够触发一次发送。
- **部分失败。** 一个批次中的一个请求可能验证失败，而其他请求成功了。调用者需要单独的结果。
- **消息大小限制。** 服务器、代理和代理服务器会限制消息的大小。一个无限增长的批次会被拒绝。
- **公平性与内存。** 一个在缓冲区中持有请求的客户端必须限制那个缓冲区，否则一台缓慢的服务器会变成客户端的内存压力。

## 解决方案

在调用者与连接之间放置一个批处理器。调用者提交单独的请求，并得到一个代表它们单独结果的 promise。批处理器积累待处理的请求，并在满足以下任一条件时把它们作为一条消息刷出：

1. 批次达到一个大小限制（一个数量、一个字节大小，或者两者）。
2. 批次中最老的请求已经等待了**逗留时间**，一个配置的小延迟，例如 5 毫秒。

服务器解开批次，处理每一个请求（理想情况下用一次日志追加和一次刷写来应用它们），并用一个按照同样顺序或者按请求 ID 作为键的结果列表作答。然后，批处理器用每一个调用者自己的结果或错误来完成它的 promise。

参与者有：

- **调用者**：提交一个请求并等待一个结果。它不知道批处理的发生。
- **批处理器**：缓冲请求，决定何时刷出，并把结果映射回调用者。
- **批次消息**：携带许多请求，并在返回途中携带许多结果的线路格式。
- **服务器**：为了效率把批次作为一个单元来处理，但按每一个请求报告成功或失败。

批次是一个关于传输和效率的问题，而不是一个事务。除非你的协议另有规定，否则一个批次之内的请求是相互独立的：一些可能失败，而其他的成功。

## 结构

```mermaid
sequenceDiagram
    participant A as Caller A
    participant B as Caller B
    participant C as Caller C
    participant Bt as Batcher
    participant S as Server
    A->>Bt: reserve SKU-1
    B->>Bt: reserve SKU-2
    C->>Bt: reserve SKU-3
    Note over Bt: size limit reached or linger time elapsed
    Bt->>S: batch [SKU-1, SKU-2, SKU-3]
    Note over S: one log append, one flush
    S-->>Bt: results [ok, out of stock, ok]
    Bt-->>A: ok
    Bt-->>B: out of stock
    Bt-->>C: ok
```

三个调用者独立地提交。批处理器持有它们的请求，直到其中一个刷出条件触发，然后发送一条单一的消息。服务器用一次刷写把三个请求都写入它的日志，并返回三个结果。批处理器把每一个结果路由回它的调用者。

## 示例

这个批处理器在数量、估计大小或逗留时间之后刷出，以先到者为准。它限制被缓冲的请求数量，并报告单独的结果。

```typescript
export type BatchResult<R> = { ok: true; value: R } | { ok: false; error: string };

export interface BatcherOptions<Q, R> {
  maxBatchSize: number;   // requests per batch
  maxBatchBytes: number;  // estimated payload bytes per batch
  lingerMs: number;       // longest a request waits for company
  maxBuffered: number;    // backpressure limit
  sizeOf: (request: Q) => number;
  sendBatch: (requests: Q[]) => Promise<BatchResult<R>[]>;
}

interface Entry<Q, R> {
  request: Q;
  resolve: (value: R) => void;
  reject: (error: Error) => void;
}

export class RequestBatcher<Q, R> {
  private buffer: Entry<Q, R>[] = [];
  private bufferBytes = 0;
  private lingerTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly options: BatcherOptions<Q, R>) {}

  submit(request: Q): Promise<R> {
    if (this.buffer.length >= this.options.maxBuffered) {
      return Promise.reject(new Error("batcher full; retry later"));
    }
    return new Promise<R>((resolve, reject) => {
      this.buffer.push({ request, resolve, reject });
      this.bufferBytes += this.options.sizeOf(request);

      if (
        this.buffer.length >= this.options.maxBatchSize ||
        this.bufferBytes >= this.options.maxBatchBytes
      ) {
        this.flush();
      } else if (this.lingerTimer === undefined) {
        this.lingerTimer = setTimeout(() => this.flush(), this.options.lingerMs);
      }
    });
  }

  flush(): void {
    if (this.lingerTimer !== undefined) {
      clearTimeout(this.lingerTimer);
      this.lingerTimer = undefined;
    }
    if (this.buffer.length === 0) return;

    const batch = this.buffer.splice(0, this.options.maxBatchSize);
    this.bufferBytes = this.buffer.reduce((sum, e) => sum + this.options.sizeOf(e.request), 0);
    if (this.buffer.length > 0) {
      this.lingerTimer = setTimeout(() => this.flush(), this.options.lingerMs);
    }

    this.options
      .sendBatch(batch.map((e) => e.request))
      .then((results) => {
        if (results.length !== batch.length) {
          throw new Error(`expected ${batch.length} results, got ${results.length}`);
        }
        results.forEach((result, i) => {
          const entry = batch[i]!;
          if (result.ok) entry.resolve(result.value);
          else entry.reject(new Error(result.error));
        });
      })
      .catch((error: unknown) => {
        const reason = error instanceof Error ? error : new Error(String(error));
        for (const entry of batch) entry.reject(reason);
      });
  }
}
```

结账代码一次一个订单地预留库存，并且从不会看到批次。

```typescript
interface Reservation { orderId: string; sku: string; quantity: number }
interface ReservationConfirmed { reservationId: string; expiresAt: string }

const reservations = new RequestBatcher<Reservation, ReservationConfirmed>({
  maxBatchSize: 200,
  maxBatchBytes: 64 * 1024,
  lingerMs: 5,
  maxBuffered: 10_000,
  sizeOf: (r) => r.orderId.length + r.sku.length + 16,
  sendBatch: async (requests) => {
    const response = await fetch("https://inventory.internal/v1/reservations:batch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ requests }),
      signal: AbortSignal.timeout(2_000),
    });
    if (!response.ok) throw new Error(`inventory returned ${response.status}`);
    const body = (await response.json()) as { results: BatchResult<ReservationConfirmed>[] };
    return body.results;
  },
});

export async function reserveStock(orderId: string, sku: string, quantity: number) {
  try {
    const confirmed = await reservations.submit({ orderId, sku, quantity });
    return { status: "reserved" as const, reservationId: confirmed.reservationId };
  } catch (error) {
    return { status: "failed" as const, reason: (error as Error).message };
  }
}
```

在服务器上，相应的处理器验证每一次预留，在一次单一的写入中把每一个有效的预留追加到日志中，刷写一次，并按照请求顺序构建结果列表。一个针对未知 SKU 的预留会单独失败；批次中其他 199 个会成功。

## 何时使用

- 请求很小并且数量众多，而每条消息的固定成本（网络往返、系统调用、磁盘刷写）在它们的处理成本中占主导地位。
- 服务器处理一组请求的成本比一次一个地处理同样的请求更低，例如用一次日志追加和一次刷写。
- 调用者可以容忍几毫秒的额外延迟，以换取高得多的吞吐量。
- 你在复制一个日志，并想在每一条复制消息中传送许多条目。
- 一个客户端进行许多独立的查找，而服务器可以用一次查询来回答它们，例如按 ID 加载 50 条产品记录。

## 何时不使用

- 延迟比吞吐量更重要，而流量很轻，所以批次很少会填满，而每一个请求都要付出完整的逗留时间。
- 请求本身已经很大了。对大的负载进行批处理主要只会增加内存压力，并让一次失败影响更多的工作。
- 服务器独立地处理每一个请求，没有可以分摊的共享成本；这时批处理只会增加一次等待。
- 调用者需要一个批次中的请求一起成功或失败。那是一个事务；使用一个提供事务的协议，而不是假设一个批次是原子的。
- 目标是移除重复的相同请求。那是[请求合并](../请求合并/)。
- 目标是停止在请求之间等待响应。那是一个[请求管道](../请求管道/)，你可以把它与批处理结合起来。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 对于小请求有高得多的吞吐量 | 每个请求最多增加一个逗留时间的延迟 |
| 更少的消息、系统调用和磁盘刷写 | 更复杂的客户端：缓冲、定时器、结果路由 |
| 在更大的负载上有更好的压缩和序列化效率 | 一次传输故障会让批次中的每一个请求失败 |
| 服务器可以优化批量工作（一次刷写、批量查询） | 按请求的错误报告需要一种更丰富的线路格式 |
| 通过缓冲区限制，提供了一个施加背压的天然位置 | 大的批次会增加内存使用和尾部延迟 |

核心矛盾在于延迟与吞吐量之间。一个更长的逗留时间和更大的批次会分摊更多的开销，但会让每一个请求等待更长的时间，并在一个批次失败时让更多的工作面临风险。一个为零的逗留时间在轻负载之下给出最低的延迟，并且在重负载之下仍然会自然地进行批处理，因为在前一个批次处于传输中时到达的请求会自行积累起来。许多系统正是使用这种自适应的行为：空闲时立即发送，繁忙时自动批处理。根据你的延迟预算来调整逗留时间，而不是只根据峰值吞吐量。

## 实现要点

- **以先到者为准进行刷出。** 数量、字节和时间限制都很重要。只用数量会在轻负载之下停滞；只用时间会在重负载之下产生过大的批次。
- **自适应批处理。** 与其使用一个固定的逗留时间，不如只在前一个批次处于传输中时才让请求积累。许多日志复制器就是这样工作的：下一个批次就是自从上一个批次被发送以来到达的一切。
- **按请求的结果。** 为每一个请求返回一个结果，可以按位置，也可以按一个[关联标识符](../关联标识符/)作为键。除非批次真正是原子的，否则永远不要把一个批次压缩成一个单一的成功或失败标志。
- **重试。** 如果整个批次在传输中失败了，重试它可能会让一些请求被应用两次。让服务器处理器是[幂等的](https://en.wikipedia.org/wiki/Idempotence)，例如为每一个请求使用一个[幂等键](../幂等键/)。
- **服务器上的组提交。** 服务器端的对应物会把来自许多连接的日志写入批处理成一次刷写。一个[单一更新队列](../单一更新队列/)让这一点变得容易：排空所有已排队的东西，写入它，刷写一次，然后完成所有正在等待的请求。
- **与 Nagle 算法的关系。** TCP 的 [Nagle 算法](https://en.wikipedia.org/wiki/Nagle%27s_algorithm)在字节层面对小的写入进行批处理。应用层的批处理通常更好，因为它知道请求的边界，而许多系统会禁用 Nagle，使它们自己的批处理决定不会被进一步延迟。
- **测试。** 注入 `sendBatch` 和一个假的定时器。断言批次会在大小限制处刷出，一个单独的请求会在逗留时间之后刷出，以及一次失败的传输会拒绝批次中的每一个调用者。

## 已知应用

- Apache Kafka 生产者按分区对记录进行分组，由 `batch.size` 和 `linger.ms` 控制。
- PostgreSQL 提供了 `commit_delay` 和 `commit_siblings`，把来自并发事务的提交分组到更少的 WAL 刷写中。
- GraphQL 服务器的 DataLoader 库会收集在同一个 tick 中发出的单独的键加载，并只调用一次批量加载函数。
- Raft 和 ZooKeeper 的实现在每一条复制消息中发送许多日志条目。
- 许多云 API 都暴露了批量端点。Amazon SQS 的 `SendMessageBatch` 按每一个条目报告成功或失败，而 Amazon DynamoDB 的 `BatchWriteItem` 会返回它无法处理的项目，使调用者可以重试它们。

## 相关模式

- [请求管道](../请求管道/)：让往返相互重叠，而不是合并消息；两者可以很好地结合。
- [单套接字通道](../单套接字通道/)：批次通常在其上传输的有序连接。
- [单一更新队列](../单一更新队列/)：让服务器可以用一次日志写入排空并应用许多请求。
- [预写日志](../预写日志/)：批处理节省最多的地方，通过让许多条目共享一次刷写。
- [请求合并](../请求合并/)：合并重复的请求；批处理则让每一个请求保持独立。
- [背压](../背压/)：缓冲区限制就是一个批处理器向调用者施加反压的方式。
- [复制日志](../复制日志/)：领导者把条目批处理到复制消息中。

## 参考文献与延伸阅读

- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。<https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi，“Request Batch”，martinfowler.com。<https://martinfowler.com/articles/patterns-of-distributed-systems/request-batch.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。<https://dataintensive.net/>
- Apache Kafka 文档，生产者配置（`batch.size`、`linger.ms`）。<https://kafka.apache.org/documentation/>
- PostgreSQL 文档，“WAL Configuration”。<https://www.postgresql.org/docs/current/wal-configuration.html>
- GraphQL Foundation，DataLoader。<https://github.com/graphql/dataloader>
- Martin Thompson，“Smart Batching”，Mechanical Sympathy 博客，2011 年。
- Wikipedia，“Nagle's algorithm”。<https://en.wikipedia.org/wiki/Nagle%27s_algorithm>
