---
title: 管道与过滤器
slug: 管道与过滤器
category: architecture
kind: pattern
summary: 把一项处理任务拆分为一系列由通道（管道）连接起来的独立步骤（过滤器），使每一步都转换一个数据流并把它传递下去。
aliases:
  - 管道
  - 流水线
  - 管道-过滤器架构
  - Pipeline
  - Pipes-and-filters architecture
tags:
  - architecture-style
  - data-processing
  - streaming
  - composition
related:
  - 消息通道
  - 责任链模式
  - 拆分器
  - 聚合器
  - 内容扩充器
  - 背压
  - 路由单
  - 竞争消费者
---
# 管道与过滤器

## 概要

管道与过滤器把一个处理数据流的系统组织成一条由小的、独立的处理步骤构成的链。每一个过滤器读取输入，转换它，并写出输出；管道把数据从一个过滤器带到下一个过滤器。因为过滤器之间除了管道上的数据格式之外不共享任何东西，所以你可以一次一个地重新排序、替换、复用、测试和扩展它们。

## 别名

管道、流水线、管道-过滤器架构。在 Unix 中，它就叫“一条[管道](https://en.wikipedia.org/wiki/Pipeline_(Unix))”；在数据工程中，它常常以 ETL（抽取、转换、加载）管道的形式出现。

## 意图

把一项转换数据的任务划分为一系列具有统一接口的自包含步骤，使这些步骤可以被独立地开发、重新组合和部署，并使数据可以增量地流过它们。

## 问题

一家批发商每天晚上都会收到 300 个零售客户的订单文件。每一个文件都是一份 CSV（逗号分隔值）导出，而每个客户的导出都略有不同。一个名为 `importOrders` 的函数把整个文件读进内存，解析它，修正特定于客户的怪癖，校验 SKU（库存单位），查询价格，应用合同折扣，计算税额，并把数据行插入订单数据库。

这个函数现在有 1,400 行长。当一个客户改变了它的日期格式时，有人编辑了它的中间部分，结果破坏了所有人的折扣计算。来自最大客户的一个 2 GB 文件让导入耗尽了内存。价格查询是缓慢的部分，但你无法在不让所有东西都多跑几份的情况下并行地运行更多的价格查询。团队想要在实时订单 API 中复用校验逻辑，但它与文件解析纠缠在一起。而当单独一行格式错误时，整个文件都会失败。

这项工作天然就是一连串的转换。代码却把这个序列藏在了一个整体式的步骤之中。

## 背景与制约因素

- **任务是一系列的转换。** 每一个阶段接收一种形态的数据，并产生另一种形态的数据。
- **各个步骤独立地变化。** 解析规则因客户而异；定价规则因合同而异；税务规则因司法管辖区而异。
- **步骤应当是可复用、可重新组合的。** 同一个校验过滤器既属于每晚的导入，也属于实时 API。
- **数据可能很大，或者是无界的。** 你希望在记录到达时就处理它们，而不是先把所有东西都加载进来。
- **各个阶段的代价不同。** 有些很廉价，受 CPU 限制；另一些很缓慢，受 I/O 限制，而你希望分别扩展它们。
- **错误必须被遏制。** 一条坏记录不应当让整个批次停下来。
- **在步骤之间共享状态很诱人**，却会破坏以上所有的东西。

## 解决方案

把处理拆分为若干**过滤器**，每一个都完成一种转换，并用**管道**把它们连接起来，每一条管道都把数据从一个过滤器的输出带到下一个过滤器的输入。

正如 *Pattern-Oriented Software Architecture*（POSA1）和 *Enterprise Integration Patterns* 中所描述的，参与者有：

- **数据源**：产生输入流（一个文件读取器、一个队列消费者、一个传感器）。
- **过滤器**：从它的输入中读取，转换数据（解析、校验、丰富、转换、聚合、丢弃），并写入它的输出。一个过滤器不知道它前面或后面是哪个过滤器。它可以是无状态的（进来一条记录，出去一条记录），也可以保持局部的状态（排序、分批）。
- **管道**：两个过滤器之间的一个缓冲区或通道。在进程内，它可以是一次函数调用、一个迭代器或一个流；跨越进程时，它是一个队列或[消息通道](../消息通道/)。管道决定数据是通过推还是拉的方式流动，以及它缓冲多少。
- **数据汇**：消费最终的输出（一个数据库、一个文件、一条外发的消息）。
- **管线**：数据源、过滤器和数据汇的组合，通常在一个地方组装起来。

让它能够运转的规则是：过滤器只通过管道、使用一种约定的数据格式进行通信，并且不共享任何其他状态。

它与那些看起来相似的模式有何不同：

- 在[责任链模式](../责任链模式/)中，每一个处理器决定是否处理一个请求，通常只有一个处理器会处理它；在管道与过滤器中，每一个过滤器都会处理到达它的每一个条目。
- 一个[拦截器模式](../拦截器模式/)或中间件栈会把一个请求及其响应包裹在一个核心处理器周围；而一条管线是单向流动的，流向一个数据汇。
- [请求管道](../请求管道/)是一种分布式系统技术，用于在一条连接上发送好几个请求，而无需等待每一个应答。它与本模式只共享了“管线”这个词，除此之外毫无关系。
- [分层架构](../分层架构/)堆叠的是相互调用的抽象层次；管道与过滤器串联起来的是传递数据的对等者。

## 结构

```mermaid
flowchart LR
    S[(Order files)] --> P1[Parse CSV]
    P1 -->|pipe| F2[Normalize customer quirks]
    F2 -->|pipe| F3[Validate]
    F3 -->|pipe| F4[Enrich with prices]
    F4 -->|pipe| F5[Batch]
    F5 -->|pipe| K[(Orders database)]
    F3 -. rejected rows .-> DL[(Rejects file)]
```

记录从左到右流动。每一个方框都是一个过滤器，它只知道到达其输入管道的记录的形态，以及它写入其输出管道的形态。校验器把坏的数据行送进一条侧通道，而不是让整次运行失败。因为各个阶段是并发运行的，所以一条记录可以在同一个文件中后面的记录仍在被解析的时候，就被插入数据库。

## 示例

在 TypeScript 中，异步生成器是天然的过滤器：每一个都接收一个 `AsyncIterable` 作为它的输入管道，并向它的输出管道产出数据。从链的末端拉取数据会驱动整条管线，所以一个缓慢的数据汇自然会让数据源慢下来：这就是内置的[背压](../背压/)。

```typescript
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";

type Filter<In, Out> = (input: AsyncIterable<In>) => AsyncIterable<Out>;

interface RawRow { line: number; fields: string[] }
interface OrderRow { line: number; customerId: string; sku: string; quantity: number; orderedOn: string }
interface PricedRow extends OrderRow { unitPriceCents: number; lineTotalCents: number }

// ---- source ----
async function* readLines(path: string): AsyncIterable<string> {
  const reader = createInterface({ input: createReadStream(path, "utf8"), crlfDelay: Infinity });
  for await (const line of reader) yield line;
}

// ---- filters ----
const parseCsv: Filter<string, RawRow> = async function* (lines) {
  let n = 0;
  for await (const line of lines) {
    n++;
    if (n === 1 || line.trim() === "") continue; // header or blank
    yield { line: n, fields: line.split(",").map((f) => f.trim()) };
  }
};

const normalize = (customerId: string): Filter<RawRow, OrderRow> =>
  async function* (rows) {
    for await (const { line, fields } of rows) {
      const [sku = "", qty = "", date = ""] = fields;
      // This customer exports dates as DD/MM/YYYY; everyone else uses ISO 8601.
      const orderedOn = /^\d{2}\/\d{2}\/\d{4}$/.test(date) ? date.split("/").reverse().join("-") : date;
      yield { line, customerId, sku: sku.toUpperCase(), quantity: Number(qty), orderedOn };
    }
  };

const validate = (reject: (row: OrderRow, reason: string) => void): Filter<OrderRow, OrderRow> =>
  async function* (rows) {
    for await (const row of rows) {
      if (!/^[A-Z0-9-]{3,20}$/.test(row.sku)) reject(row, "bad SKU");
      else if (!Number.isInteger(row.quantity) || row.quantity <= 0) reject(row, "bad quantity");
      else if (Number.isNaN(Date.parse(row.orderedOn))) reject(row, "bad date");
      else yield row;
    }
  };

const enrichWithPrices = (lookup: (skus: string[]) => Promise<Map<string, number>>): Filter<OrderRow, PricedRow> =>
  async function* (rows) {
    for await (const chunk of batch<OrderRow>(100)(rows)) {
      const prices = await lookup([...new Set(chunk.map((r) => r.sku))]); // one call per 100 rows
      for (const row of chunk) {
        const unitPriceCents = prices.get(row.sku);
        if (unitPriceCents === undefined) continue; // no price on file: skip (a real system would reject it)
        yield { ...row, unitPriceCents, lineTotalCents: unitPriceCents * row.quantity };
      }
    }
  };

function batch<T>(size: number): Filter<T, T[]> {
  return async function* (items) {
    let current: T[] = [];
    for await (const item of items) {
      current.push(item);
      if (current.length === size) { yield current; current = []; }
    }
    if (current.length > 0) yield current;
  };
}

// ---- composition ----
function pipe<A, B>(source: AsyncIterable<A>, f1: Filter<A, B>): AsyncIterable<B>;
function pipe<A, B, C>(source: AsyncIterable<A>, f1: Filter<A, B>, f2: Filter<B, C>): AsyncIterable<C>;
function pipe<A, B, C, D>(source: AsyncIterable<A>, f1: Filter<A, B>, f2: Filter<B, C>, f3: Filter<C, D>): AsyncIterable<D>;
function pipe<A, B, C, D, E>(
  source: AsyncIterable<A>, f1: Filter<A, B>, f2: Filter<B, C>, f3: Filter<C, D>, f4: Filter<D, E>,
): AsyncIterable<E>;
function pipe<A, B, C, D, E, F>(
  source: AsyncIterable<A>, f1: Filter<A, B>, f2: Filter<B, C>, f3: Filter<C, D>, f4: Filter<D, E>, f5: Filter<E, F>,
): AsyncIterable<F>;
function pipe(source: AsyncIterable<unknown>, ...filters: Filter<any, any>[]): AsyncIterable<unknown> {
  return filters.reduce((stream, filter) => filter(stream), source);
}
```

组装每晚的导入，现在变成了对这个过程的一段简短、易读的描述。数据汇每一次数据库往返插入 500 行。

```typescript
interface OrderStore { insertMany(rows: PricedRow[]): Promise<void> }
declare const orderStore: OrderStore;
declare function lookupPrices(skus: string[]): Promise<Map<string, number>>;

async function importCustomerFile(path: string, customerId: string): Promise<{ imported: number; rejected: number }> {
  const rejects: string[] = [];
  const onReject = (row: OrderRow, reason: string) => rejects.push(`${path}:${row.line} ${reason}`);

  const batches = pipe(
    readLines(path),
    parseCsv,
    normalize(customerId),
    validate(onReject),
    enrichWithPrices(lookupPrices),
    batch<PricedRow>(500),
  );

  let imported = 0;
  for await (const rows of batches) {
    await orderStore.insertMany(rows); // sink
    imported += rows.length;
  }
  if (rejects.length > 0) console.warn(`${rejects.length} rows rejected`, rejects.slice(0, 5));
  return { imported, rejected: rejects.length };
}

const result = await importCustomerFile("/data/inbound/acme-hardware-2026-12-10.csv", "cust-0042");
console.log(result);
```

实时订单 API 通过向 `validate` 和 `enrichWithPrices` 输入一个只有一个元素的流来复用它们。一个使用不同日期格式的新客户只需要一个不同的 `normalize` 过滤器，其他什么都不需要。每一个过滤器都可以通过传入一个数组（转换为一个异步可迭代对象）并收集输出来进行测试。对于一个 2 GB 的文件，内存占用保持平稳，因为在任何时刻都只有少数几个批次在流转。

## 何时使用

- 这项工作是对一个由记录、消息或事件组成的流的一系列转换。
- 各个步骤以不同的速率或因为不同的原因而变化，而你希望在不触及其他步骤的情况下替换其中一个。
- 同样的步骤应当在好几条管线中被复用（批处理和实时、好几个客户、好几种格式）。
- 数据很大或者是无界的，应当被增量地处理。
- 各个阶段的代价差异很大，而你希望独立地扩展那些缓慢的阶段，例如在阶段之间的一个队列上，以[竞争消费者](../竞争消费者/)的方式运行好几个实例。
- 你在构建编译器、媒体处理、日志处理或 ETL 作业，在那里分阶段的处理是天然的形态。

## 何时不使用

- 各个步骤需要共享大量可变的状态，或者需要根据彼此的中间结果做出决定；考虑一个[黑板模式](../黑板模式/)或者一个普通的领域模型。
- 交互是带有分支逻辑的请求和响应，而不是数据的单向流动。
- 每一个步骤都很琐碎，而管道的开销（序列化、队列、缓冲）会压倒实际的工作。
- 你需要一个跨越所有步骤的事务；一条管线是逐个阶段提交的，部分失败会留下部分的结果。
- 步骤的顺序会因每条消息而以复杂的方式变化；一个[路由单](../路由单/)或一个流程管理器比一条固定的管线更能处理动态的路由。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一个过滤器都小巧、专注，并且可以单独测试 | 在每一条边界上，数据都必须与管道格式进行相互转换 |
| 过滤器可以被重新排序、替换和复用 | 按照设计，在过滤器之间共享状态很别扭 |
| 增量处理让大型输入的内存占用保持平稳 | 跨阶段的错误处理需要有意识的设计 |
| 各个阶段可以并发运行，并独立地扩展 | 许多小的阶段会增加延迟和缓冲的开销 |
| 管线读起来就是对过程的描述 | 调试一条记录在分布式阶段之间的路径需要追踪 |
| 同样自然地适用于流处理和批处理 | 没有一个天然的地方来放置跨越所有步骤的事务 |

核心矛盾在于独立与协调之间。过滤器之所以有价值，恰恰是因为它们彼此一无所知，这让你可以重新排列和扩展它们。同样的无知也让横切性的需求变得更加困难：一个过滤器无法轻易地向前面的过滤器提出一个问题，回滚后面的过滤器所做的事情，或者知道这个流的总大小。当这些需求只是偶尔出现时，就把必要的上下文携带在数据本身之中（随着记录的流动增加字段）。当它们是核心需求时，这个问题很可能就不是一条管线。

## 实现要点

- **先定义管道格式。** 一个稳定的记录类型，或者进程之间消息的一个模式，是让过滤器可以相互替换的东西。
- **决定推还是拉。** 基于拉取的管道（迭代器、异步生成器、带有需求信号的响应式流）可以免费获得背压。基于推送的管道需要有界的缓冲区，否则一个快速的生产者会耗尽内存。
- **把坏数据引到一边，不要崩溃。** 把被拒绝的条目送进一条侧通道、一个拒绝文件或者一个[死信通道](../死信通道/)，并附带足以重新处理它们的上下文。
- **在可能的情况下让过滤器保持无状态。** 无状态的过滤器只需多运行几个副本就能扩展。有状态的过滤器（排序、去重、窗口聚合）在并行化时需要小心。
- **有意识地进行拆分和重新组合。** 一个[拆分器](../拆分器/)把一条消息拆成许多条，一个[聚合器](../聚合器/)把许多条组合成一条，而[内容扩充器](../内容扩充器/)是 EIP 中对 `enrichWithPrices` 这类过滤器的称呼。
- **跨越进程时，管道就是一个队列。** 在作为独立服务运行的阶段之间放置一个持久化的队列，并让每一个过滤器都是幂等的，使重新投递的消息无害。
- **让它可以被观察。** 统计每一个过滤器的输入和输出条目数，并传播一个关联 ID，使你可以看到记录在哪里变慢或消失。

## 已知应用

- Unix shell 用 `|` 连接程序，这是典范式的管道与过滤器系统：`grep ERROR app.log | cut -d' ' -f3 | sort | uniq -c`。
- 编译器在经典上被组织为若干阶段：词法分析、语法分析、语义分析、优化、代码生成。
- Node.js 流以及浏览器中的 WHATWG Streams API 提供了可读流、转换流和可写流，带有 `pipe` 或 `pipeThrough` 组合以及背压。
- GStreamer 和 FFmpeg 的过滤器图把音频和视频作为由元素组成的链来处理。
- Apache Beam、Apache Flink 和 Kafka Streams 把数据处理表达为由转换组成的管线。
- 诸如 Apache Camel 之类的企业集成平台，用由通道连接起来的过滤器来组合消息路由。

## 相关模式

- [消息通道](../消息通道/)：当过滤器运行在不同的进程中时的管道。
- [责任链模式](../责任链模式/)：一条通常由一个处理器处理请求的链；在一条管线中，每一个过滤器都会处理每一个条目。
- [拆分器](../拆分器/)和[聚合器](../聚合器/)：改变流的基数的过滤器。
- [内容扩充器](../内容扩充器/)：一个从外部来源添加数据的过滤器。
- [背压](../背压/)：一个缓慢的下游过滤器如何让上游的过滤器慢下来，而不是被它们压垮。
- [路由单](../路由单/)：一条其过滤器序列按每条消息来选择的管线。
- [竞争消费者](../竞争消费者/)：通过在一个输入通道上运行好几个实例来扩展一个缓慢的过滤器。
- [黑板模式](../黑板模式/)：针对那些步骤无法以固定顺序排列的问题的替代方案。

## 参考文献与延伸阅读

- Frank Buschmann、Regine Meunier、Hans Rohnert、Peter Sommerlad 和 Michael Stal，*Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*，Wiley，1996 年。“Pipes and Filters”模式。<https://www.wiley.com/en-us/Pattern-Oriented+Software+Architecture%2C+Volume+1%2C+A+System+of+Patterns-p-9780471958697>
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns*，Addison-Wesley，2003 年。“Pipes and Filters”。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/PipesAndFilters.html>
- Microsoft，“Pipes and Filters pattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/patterns/pipes-and-filters>
- David Garlan 和 Mary Shaw，“An Introduction to Software Architecture”，卡内基梅隆大学技术报告 CMU-CS-94-166，1994 年。把管道与过滤器作为架构风格的第一个例子。<https://www.cs.cmu.edu/afs/cs/project/able/www/paper_abstracts/intro_softarch.html>
- Node.js 文档，“Stream”。<https://nodejs.org/api/stream.html>
- MDN Web Docs，“Streams API”。<https://developer.mozilla.org/en-US/docs/Web/API/Streams_API>
- Wikipedia，“Pipeline (software)”。<https://en.wikipedia.org/wiki/Pipeline_(software)>
- Wikipedia，“Unix philosophy”。<https://en.wikipedia.org/wiki/Unix_philosophy>
