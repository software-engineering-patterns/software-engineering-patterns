---
title: Pipes and Filters
slug: pipes-and-filters
category: architecture
kind: pattern
summary: Break a processing task into a sequence of independent steps (filters) connected by channels (pipes), so each step transforms a stream of data and passes it on.
aliases:
  - Pipeline
  - Pipes-and-filters architecture
tags:
  - architecture-style
  - data-processing
  - streaming
  - composition
related:
  - message-channel
  - chain-of-responsibility
  - splitter
  - aggregator
  - content-enricher
  - backpressure
  - routing-slip
  - competing-consumers
---

# Pipes and Filters

## Summary

Pipes and Filters structures a system that processes a stream of data as a chain of small, independent processing steps. Each filter reads input, transforms it, and writes output; pipes carry data from one filter to the next. Because filters share nothing but the data format on the pipe, you can reorder, replace, reuse, test, and scale them one at a time.

## Also known as

Pipeline, pipes-and-filters architecture. In Unix it is simply "a [pipeline](https://en.wikipedia.org/wiki/Pipeline_(Unix))"; in data engineering it often appears as an ETL (extract, transform, load) pipeline.

## Intent

Divide a task that transforms data into a sequence of self-contained steps with a uniform interface, so that the steps can be developed, recombined, and deployed independently, and so that data can flow through them incrementally.

## Problem

A wholesale distributor receives order files from 300 retail customers every night. Each file is a CSV (comma-separated values) export, and each customer's export is slightly different. One function, `importOrders`, reads a whole file into memory, parses it, fixes the customer-specific quirks, validates SKUs (stock keeping units), looks up prices, applies contract discounts, computes tax, and inserts rows into the order database.

That function is now 1,400 lines long. When one customer changes its date format, someone edits the middle of it and breaks the discount calculation for everyone. A 2 GB file from the largest customer runs the import out of memory. Price lookups are the slow part, but you cannot run more of them in parallel without running more of everything. The team wants to reuse the validation logic in the real-time order API, but it is tangled with file parsing. And when a single row is malformed, the whole file fails.

The work is naturally a sequence of transformations. The code has hidden that sequence inside one monolithic step.

## Context and forces

- **The task is a series of transformations.** Each stage takes data in one shape and produces data in another.
- **Steps change independently.** Parsing rules change per customer; pricing rules change per contract; tax rules change per jurisdiction.
- **Steps should be reusable and recombinable.** The same validation filter belongs in the nightly import and in the real-time API.
- **Data may be large or unbounded.** You want to process records as they arrive instead of loading everything first.
- **Stages have different costs.** Some are cheap and CPU-bound, others slow and I/O-bound, and you want to scale them separately.
- **Errors must be contained.** One bad record should not stop the whole batch.
- **Sharing state across steps is tempting** and undermines all of the above.

## Solution

Split the processing into **filters**, each of which does one transformation, and connect them with **pipes**, each of which carries data from one filter's output to the next filter's input.

The participants, as described in *Pattern-Oriented Software Architecture* (POSA1) and *Enterprise Integration Patterns*, are:

- **Data source**: produces the input stream (a file reader, a queue consumer, a sensor).
- **Filter**: reads from its input, transforms the data (parse, validate, enrich, convert, aggregate, discard), and writes to its output. A filter does not know which filter sits before or after it. It may be stateless (one record in, one record out) or keep local state (sorting, batching).
- **Pipe**: a buffer or channel between two filters. In-process it can be a function call, an iterator, or a stream; across processes it is a queue or [Message Channel](../message-channel/). The pipe decides whether data flows by push or pull and how much it buffers.
- **Data sink**: consumes the final output (a database, a file, an outgoing message).
- **Pipeline**: the composition of source, filters, and sink, usually assembled in one place.

The rule that makes it work: filters communicate only through pipes, using an agreed data format, and share no other state.

How this differs from look-alike patterns:

- In [Chain of Responsibility](../chain-of-responsibility/), each handler decides whether to handle a request and usually one handler does; in Pipes and Filters every filter processes every item that reaches it.
- An [Interceptor](../interceptor/) or middleware stack wraps a request and its response around a core handler; a pipeline flows one way, toward a sink.
- [Request Pipeline](../request-pipeline/) is a distributed-systems technique for sending several requests on one connection without waiting for each reply. It shares the word "pipeline" and nothing else.
- [Layered Architecture](../layered-architecture/) stacks levels of abstraction that call each other; pipes and filters chains peers that hand data along.

## Structure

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

Records stream left to right. Each box is a filter that knows only the shape of the record arriving on its input pipe and the shape it writes to its output pipe. The validator sends bad rows down a side channel instead of failing the run. Because the stages run concurrently, a record can be inserted into the database while later records in the same file are still being parsed.

## Example

In TypeScript, async generators make natural filters: each takes an `AsyncIterable` as its input pipe and yields to its output pipe. Pulling from the end of the chain drives the whole pipeline, so a slow sink naturally slows down the source: built-in [Backpressure](../backpressure/).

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

Assembling the nightly import is now a short, readable description of the process. The sink inserts 500 rows per database round trip.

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

The real-time order API reuses `validate` and `enrichWithPrices` by feeding them a one-element stream. A new customer with a different date format needs a different `normalize` filter and nothing else. Each filter can be tested by passing an array (converted to an async iterable) and collecting the output. Memory stays flat for a 2 GB file, because only a few batches are in flight at any time.

## When to use

- The work is a sequence of transformations on a stream of records, messages, or events.
- Steps change at different rates or for different reasons, and you want to swap one without touching the others.
- The same steps should be reused in several pipelines (batch and real-time, several customers, several formats).
- Data is large or unbounded and should be processed incrementally.
- Stages have very different costs, and you want to scale the slow ones independently, for example by running several instances as [Competing Consumers](../competing-consumers/) on a queue between stages.
- You build compilers, media processing, log processing, or ETL jobs, where staged processing is the natural shape.

## When to not use

- The steps need to share a lot of mutable state or make decisions based on each other's intermediate results; consider a [Blackboard](../blackboard/) or a plain domain model.
- The interaction is request and response with branching logic, not a one-way flow of data.
- Each step is trivial and the overhead of pipes (serialization, queues, buffering) would dominate the actual work.
- You need a transaction across all steps; a pipeline commits stage by stage, and partial failure leaves partial results.
- The order of steps changes per message in complex ways; a [Routing Slip](../routing-slip/) or a process manager handles dynamic routes better than a fixed pipeline.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Each filter is small, focused, and testable in isolation | Data must be converted to and from the pipe format at every boundary |
| Filters can be reordered, replaced, and reused | Sharing state between filters is awkward by design |
| Incremental processing keeps memory flat for large inputs | Error handling across stages needs deliberate design |
| Stages can run concurrently and scale independently | Many small stages add latency and buffering overhead |
| Pipelines read as a description of the process | Debugging a record's path across distributed stages needs tracing |
| Natural fit for streaming and batch alike | No natural place for a transaction spanning all steps |

The central tension is between independence and coordination. Filters are valuable precisely because they know nothing about each other, which is what lets you rearrange and scale them. The same ignorance makes cross-cutting needs harder: a filter cannot easily ask an earlier one a question, roll back what a later one did, or know the total size of the stream. When those needs are occasional, carry the necessary context inside the data itself (add fields as records flow). When they are central, the problem is probably not a pipeline.

## Implementation notes

- **Define the pipe format first.** A stable record type, or a schema for messages between processes, is what makes filters interchangeable.
- **Decide push or pull.** Pull-based pipes (iterators, async generators, reactive streams with demand) give backpressure for free. Push-based pipes need bounded buffers, or a fast producer will exhaust memory.
- **Route bad data aside, do not crash.** Send rejected items to a side channel, a rejects file, or a [Dead Letter Channel](../dead-letter-channel/), with enough context to reprocess them.
- **Keep filters stateless when you can.** Stateless filters scale by simply running more copies. Stateful ones (sorting, deduplication, windowed aggregation) need care when parallelized.
- **Split and recombine deliberately.** A [Splitter](../splitter/) breaks one message into many, an [Aggregator](../aggregator/) combines many into one, and a [Content Enricher](../content-enricher/) is the EIP name for filters like `enrichWithPrices`.
- **Across processes, the pipe is a queue.** Put a durable queue between stages that run as separate services, and make each filter idempotent so redelivered messages are harmless.
- **Make it observable.** Count items in and out of each filter and propagate a correlation ID, so you can see where records slow down or disappear.

## Known uses

- Unix shells connect programs with `|`, the canonical pipes-and-filters system: `grep ERROR app.log | cut -d' ' -f3 | sort | uniq -c`.
- Compilers are classically structured as phases: lexical analysis, parsing, semantic analysis, optimization, code generation.
- Node.js streams and the WHATWG Streams API in browsers provide readable, transform, and writable streams with `pipe` or `pipeThrough` composition and backpressure.
- GStreamer and FFmpeg's filter graphs process audio and video as chains of elements.
- Apache Beam, Apache Flink, and Kafka Streams express data processing as pipelines of transforms.
- Enterprise integration platforms such as Apache Camel compose message routes from filters connected by channels.

## Related patterns

- [Message Channel](../message-channel/): the pipe when filters run in separate processes.
- [Chain of Responsibility](../chain-of-responsibility/): a chain where one handler typically handles the request; in a pipeline every filter processes every item.
- [Splitter](../splitter/) and [Aggregator](../aggregator/): filters that change the cardinality of the stream.
- [Content Enricher](../content-enricher/): a filter that adds data from an external source.
- [Backpressure](../backpressure/): how a slow downstream filter slows the upstream ones instead of being overwhelmed.
- [Routing Slip](../routing-slip/): a pipeline whose sequence of filters is chosen per message.
- [Competing Consumers](../competing-consumers/): scales a slow filter by running several instances on one input channel.
- [Blackboard](../blackboard/): an alternative for problems where steps cannot be arranged in a fixed order.

## References and further reading

- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad, and Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996. The "Pipes and Filters" pattern. <https://www.wiley.com/en-us/Pattern-Oriented+Software+Architecture%2C+Volume+1%2C+A+System+of+Patterns-p-9780471958697>
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. "Pipes and Filters". <https://www.enterpriseintegrationpatterns.com/patterns/messaging/PipesAndFilters.html>
- Microsoft, "Pipes and Filters pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/pipes-and-filters>
- David Garlan and Mary Shaw, "An Introduction to Software Architecture", Carnegie Mellon University technical report CMU-CS-94-166, 1994. Uses pipes and filters as a first example of an architectural style. <https://www.cs.cmu.edu/afs/cs/project/able/www/paper_abstracts/intro_softarch.html>
- Node.js documentation, "Stream". <https://nodejs.org/api/stream.html>
- MDN Web Docs, "Streams API". <https://developer.mozilla.org/en-US/docs/Web/API/Streams_API>
- Wikipedia, "Pipeline (software)". <https://en.wikipedia.org/wiki/Pipeline_(software)>
- Wikipedia, "Unix philosophy". <https://en.wikipedia.org/wiki/Unix_philosophy>
