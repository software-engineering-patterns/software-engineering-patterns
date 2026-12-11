---
title: Proactor
slug: proactor
category: concurrency
kind: pattern
summary: Start I/O operations asynchronously, let the operating system or runtime perform them, and dispatch a completion handler with the result when each one finishes.
aliases:
  - Completion-based dispatching
tags:
  - posa2
  - asynchronous-io
  - event-handling
  - networking
related:
  - reactor
  - asynchronous-completion-token
  - acceptor-connector
  - event-loop
  - active-object
  - half-sync-half-async
  - leader-followers-concurrency
  - future-and-promise
---

# Proactor

## Summary

Proactor structures an event-driven program around the *completion* of asynchronous operations instead of their *readiness*. The application starts a read, write, accept, or connect, hands over a buffer and a completion handler, and moves on. Something else (the kernel, a driver, or a runtime thread pool) does the actual I/O, queues a completion event when it is done, and a dispatcher calls the handler with the result.

## Also known as

Completion-based dispatching. People who know Windows often say "the IOCP model", after I/O completion ports, which implement the pattern in the operating system.

## Intent

Let a program serve many concurrent I/O operations with few threads by separating three concerns: initiating long-running operations, performing them, and processing their results. The application never blocks on I/O, and it never has to do the I/O itself after being told a handle is ready.

## Problem

Picture a nightly job at a payments company that imports invoice files from regional partners. Each region drops a large CSV file onto a shared volume, and the importer has to parse every line, total the amounts, and flag malformed rows. Some files are a few kilobytes; the European one is several gigabytes on a slow network mount.

The first version reads each file synchronously, one after the other. It is simple and terribly slow: the CPU idles while the disk and network work, and one slow mount holds up every other region. The second version starts a thread per file. That helps, until partners multiply, the thread count climbs into the hundreds, and the shared totals and error lists need locks that nobody tested properly.

A [Reactor](../reactor/) is the usual next step for sockets: wait until a handle is *ready*, then read from it without blocking. Regular files do not fit that model. Operating systems typically report a regular file as always readable, so a readiness check tells you nothing and the read still blocks on the disk. What the importer actually wants is to say "read the next 64 KiB of this file into this buffer and tell me when you are done", and then get on with parsing the chunk that just arrived. That is [asynchronous I/O](https://en.wikipedia.org/wiki/Asynchronous_I/O), and Proactor is the structure for building an application on top of it.

## Context and forces

- **I/O dominates the run time.** The program spends most of its time waiting on disks, networks, or devices, not computing.
- **Threads are not free.** Each thread costs memory for its stack, scheduler time, and [context switch](https://en.wikipedia.org/wiki/Context_switch) overhead, and shared state between threads needs locking.
- **Readiness is not always available or meaningful.** Regular files, some devices, and some platforms offer completion notification but no useful readiness notification.
- **The platform may already do the work.** Windows I/O completion ports, Linux io_uring, and runtime thread pools can perform operations on your behalf and report results.
- **Application logic should stay sequential where it can.** Parsing, validation, and bookkeeping are easier to write when only one handler runs at a time.
- **Inverted control is hard to read.** Splitting one logical task into a chain of completion handlers scatters its state and makes errors and cancellation awkward.

## Solution

Split each I/O-bound task into an *initiation* and a *completion*. The application initiates an asynchronous operation, passing everything the operation needs (handle, buffer, offset) and a completion handler. An asynchronous operation processor performs the operation independently of the application thread. When it finishes, it puts a completion event (result, error, bytes transferred, and the handler or a token that identifies it) on a completion queue. The proactor takes events from that queue and dispatches each to its handler. Handlers usually initiate the next operation before they return, which keeps the pipeline full.

The participants are:

- **Handle**: the file, socket, or device the operation works on.
- **Asynchronous operation**: a read, write, accept, or connect that runs without blocking the caller.
- **Asynchronous operation processor**: the agent that performs operations, usually the kernel or a runtime thread pool.
- **Completion handler**: application code that processes the result of one operation and often starts the next.
- **Completion event queue**: where finished operations wait to be dispatched.
- **Proactor** (the completion dispatcher): runs the loop that takes completion events and calls their handlers.
- **Initiator**: the application code that starts operations. A completion handler is often also an initiator.

The key difference from a Reactor is the moment the application gets control. A Reactor calls you when you *can* do I/O without blocking, and you then do it. A Proactor calls you when the I/O *has been done*, and you only process the result. The [Event Loop](../event-loop/) in a JavaScript runtime is the general dispatching mechanism that either pattern can run on.

## Structure

```mermaid
sequenceDiagram
    participant App as Initiator / Handler
    participant Proc as Async Operation Processor
    participant Q as Completion Queue
    participant P as Proactor
    App->>Proc: read(handle, buffer, offset, handler)
    Note over App: returns immediately
    Proc->>Proc: performs I/O in the background
    Proc->>Q: enqueue completion (bytes, error, handler)
    P->>Q: dequeue next completion
    P->>App: handler(result)
    App->>Proc: read(next offset, handler)
```

The initiator starts an operation and returns at once. The processor does the work on its own time. When the result is ready it lands on the completion queue, and the proactor's loop picks it up and calls the handler on the application's thread. The handler processes the result and typically starts the next operation, so the importer always has one read in flight per file while parsing the chunk it already has.

## Example

Node.js already behaves like a Proactor for file system calls: `fs.read` hands the work to the [libuv](https://en.wikipedia.org/wiki/Libuv) thread pool and calls your callback when the read completes. The example below makes the roles explicit, with its own completion queue and dispatcher, so you can see each participant and add instrumentation or ordering rules at one point. The domain is the invoice importer from the problem.

```typescript
import { open, read, close } from "node:fs";

type OperationResult<T> = { ok: true; value: T } | { ok: false; error: Error };
type CompletionHandler<T> = (result: OperationResult<T>) => void;

// The completion dispatcher: one loop, one handler at a time.
export class Proactor {
  private readonly completions: Array<() => void> = [];
  private outstanding = 0;
  private wake: (() => void) | null = null;

  operationStarted(): void {
    this.outstanding++;
  }

  // Called by the asynchronous operation processor when an operation finishes.
  complete<T>(handler: CompletionHandler<T>, result: OperationResult<T>): void {
    this.outstanding--;
    this.completions.push(() => handler(result));
    this.wake?.();
    this.wake = null;
  }

  async run(): Promise<void> {
    while (this.outstanding > 0 || this.completions.length > 0) {
      const dispatch = this.completions.shift();
      if (!dispatch) {
        await new Promise<void>((resolve) => (this.wake = resolve));
        continue;
      }
      try {
        dispatch();
      } catch (error) {
        console.error("completion handler failed", error);
      }
    }
  }
}

export interface ReadCompletion {
  bytesRead: number;
  buffer: Buffer;
}

// Wraps the handle; every method initiates an operation and returns immediately.
export class AsyncFile {
  private constructor(private readonly fd: number, private readonly proactor: Proactor) {}

  static open(path: string, proactor: Proactor, handler: CompletionHandler<AsyncFile>): void {
    proactor.operationStarted();
    open(path, "r", (error, fd) =>
      proactor.complete(handler, error ? { ok: false, error } : { ok: true, value: new AsyncFile(fd, proactor) }),
    );
  }

  read(buffer: Buffer, position: number, handler: CompletionHandler<ReadCompletion>): void {
    this.proactor.operationStarted();
    read(this.fd, buffer, 0, buffer.length, position, (error, bytesRead) =>
      this.proactor.complete(handler, error ? { ok: false, error } : { ok: true, value: { bytesRead, buffer } }),
    );
  }

  close(handler: CompletionHandler<void>): void {
    this.proactor.operationStarted();
    close(this.fd, (error) => this.proactor.complete(handler, error ? { ok: false, error } : { ok: true, value: undefined }));
  }
}
```

The importer is a set of completion handlers that share one object's state. Each handler processes a result and initiates the next step:

```typescript
export interface ImportSummary {
  path: string;
  invoices: number;
  totalCents: number;
  rejectedLines: number[];
  error?: string;
}

export class InvoiceFileImport {
  private file: AsyncFile | null = null;
  private position = 0;
  private lineNumber = 0;
  private carry = "";
  private readonly decoder = new TextDecoder("utf-8");
  private readonly buffer = Buffer.alloc(64 * 1024);
  private readonly summary: ImportSummary;

  constructor(
    path: string,
    private readonly proactor: Proactor,
    private readonly onDone: (summary: ImportSummary) => void,
  ) {
    this.summary = { path, invoices: 0, totalCents: 0, rejectedLines: [] };
  }

  start(): void {
    AsyncFile.open(this.summary.path, this.proactor, this.opened);
  }

  private readonly opened: CompletionHandler<AsyncFile> = (result) => {
    if (!result.ok) return this.finish(result.error);
    this.file = result.value;
    this.file.read(this.buffer, this.position, this.chunkRead);
  };

  private readonly chunkRead: CompletionHandler<ReadCompletion> = (result) => {
    if (!result.ok) return this.finish(result.error);
    const { bytesRead, buffer } = result.value;
    if (bytesRead === 0) {
      this.consume(this.decoder.decode() + "\n"); // flush the last partial line
      return this.finish();
    }
    this.position += bytesRead;
    // Decode before the next read reuses the buffer.
    this.consume(this.decoder.decode(buffer.subarray(0, bytesRead), { stream: true }));
    this.file?.read(this.buffer, this.position, this.chunkRead);
  };

  private consume(text: string): void {
    const lines = (this.carry + text).split("\n");
    this.carry = lines.pop() ?? "";
    for (const line of lines) {
      this.lineNumber++;
      if (this.lineNumber === 1 || line.trim() === "") continue; // header or blank
      const [invoiceId, customerId, amount] = line.split(",");
      const cents = Number(amount);
      if (!invoiceId || !customerId || !Number.isInteger(cents)) {
        this.summary.rejectedLines.push(this.lineNumber);
        continue;
      }
      this.summary.invoices++;
      this.summary.totalCents += cents;
    }
  }

  private finish(error?: Error): void {
    if (error) this.summary.error = error.message;
    const report = () => this.onDone(this.summary);
    if (this.file) this.file.close(report);
    else report();
  }
}
```

Usage starts one import per regional file and then runs the dispatcher until every operation has completed:

```typescript
const proactor = new Proactor();
const files = ["inbox/invoices-eu.csv", "inbox/invoices-us.csv", "inbox/invoices-apac.csv"];

for (const path of files) {
  new InvoiceFileImport(path, proactor, (summary) => {
    const status = summary.error ? `failed: ${summary.error}` : "ok";
    console.log(`${summary.path}: ${summary.invoices} invoices, ${summary.totalCents} cents, ${status}`);
  }).start();
}

await proactor.run();
```

Three regional files are read concurrently, the disk and network do their work in parallel, and yet every line of parsing code runs on one thread, one handler at a time, with no locks. The small file finishes first; the large one keeps a single 64 KiB read in flight until it is done. Notice also that the handler decodes the buffer before it starts the next read. While an operation is in flight, its buffer belongs to the operation processor, and touching it is a data race.

## When to use

- The program is I/O-bound and must handle many concurrent operations (files, sockets, devices) with a small, fixed number of threads.
- The platform offers efficient completion-based I/O, such as Windows I/O completion ports, Linux io_uring, or a runtime that performs I/O on a background pool.
- You need asynchronous access to regular files, where readiness notification is not meaningful.
- You want the application's own logic to run single-threaded, or on a small pool, while I/O proceeds in parallel.
- You are building a portable networking framework that should use the fastest native mechanism on each operating system.

## When to not use

- The workload is CPU-bound. Asynchronous I/O does not make computation faster; use a [Thread Pool](../thread-pool/) or [Fork-Join](../fork-join/) instead.
- A handful of connections or files, served by straightforward blocking code with a few threads, is fast enough. The blocking version is much easier to read and debug.
- The platform only offers readiness notification for the handles you care about and emulating completion would add a layer with no benefit. A [Reactor](../reactor/) is simpler there.
- Your language already gives you `async`/`await` over a completion-based runtime. Build on the runtime instead of writing your own dispatcher; the pattern is still useful as a mental model.
- Operations must be strictly ordered and tightly coupled. Chaining them through completion handlers buys little over sequential code.

## Trade-offs

| Pros | Cons |
| --- | --- |
| High concurrency with few threads, so less memory and fewer context switches | Control flow is inverted and split across handlers, which is harder to read and debug |
| Application logic can run single-threaded and lock-free | Buffers and handlers must stay alive and untouched until the operation completes |
| Works for regular files and devices where readiness is meaningless | Cancellation and timeouts are awkward: an in-flight operation may complete after you gave up on it |
| Decouples the concurrency mechanism from application code | Operating system support varies, and emulation on top of readiness APIs costs performance |
| One dispatcher is a natural point for metrics, ordering, and priorities | A slow handler delays every other completion behind it |

The central tension is between throughput and comprehensibility. Proactor squeezes the most out of the hardware by never waiting, but it pays by turning a straight-line procedure into a state machine spread across callbacks. Most modern code resolves this by keeping the Proactor at the bottom of the stack and presenting it upward as [Future and Promise](../future-and-promise/) or `async`/`await`, which restores sequential-looking code while the runtime still dispatches completions. Write explicit completion handlers only where you need the control: in frameworks, drivers, and hot paths.

## Implementation notes

- **Own the buffers carefully.** A buffer passed to an asynchronous operation must not be read, written, freed, or reused until the completion arrives. Allocate per operation, or reuse one only after its completion handler has finished with it, as the example does.
- **Identify completions cheaply.** The completion event must lead back to the right handler and state. The [Asynchronous Completion Token](../asynchronous-completion-token/) pattern describes how: the initiator passes an opaque value that the processor returns untouched.
- **Keep handlers short.** The dispatcher runs one handler at a time. Move heavy computation to a worker pool, and post its result back as another completion. [Half-Sync/Half-Async](../half-sync-half-async/) describes that split.
- **Decide on the threading model.** One thread running the dispatcher gives you lock-free handlers. Several threads dequeuing from the same completion port scale better on multicore machines, but then handlers need synchronization, and [Leader/Followers](../leader-followers-concurrency/) becomes relevant.
- **Plan for cancellation.** A canceled operation may still complete, with an error or with data. Handlers must cope with arriving after their owner has given up.
- **Emulation is common.** Libraries such as libuv and Boost.Asio present a Proactor-style interface everywhere, using completion ports on Windows and readiness APIs plus internal work underneath on other systems.
- **Test with a fake processor.** If the operation processor is an interface, tests can complete operations in any order, including out of order and with errors, without touching a real disk.

## Known uses

- Windows I/O completion ports: the kernel is the asynchronous operation processor and the completion port is the queue that threads dequeue from.
- Linux io_uring: applications submit operations to a submission ring and reap results from a completion ring.
- Boost.Asio and the ACE framework's `ACE_Proactor` present the pattern to C++ programs across platforms.
- Java's NIO.2 `AsynchronousSocketChannel` and `AsynchronousFileChannel` take a `CompletionHandler` that is called when an operation completes.
- libuv, the library under Node.js, runs file system operations on a thread pool and reports completions to the event loop; on Windows it uses completion ports for sockets too.

## Related patterns

- [Reactor](../reactor/): the readiness-based sibling; it tells you when you can do I/O, while Proactor tells you when I/O is done.
- [Asynchronous Completion Token](../asynchronous-completion-token/): how a completion finds its way back to the right handler and state.
- [Acceptor-Connector](../acceptor-connector/): establishes connections and creates service handlers, often on top of a Proactor.
- [Event Loop](../event-loop/): the general dispatch loop that a Proactor's completion dispatcher is an instance of.
- [Active Object](../active-object/): also decouples invocation from execution, but for arbitrary method calls on a dedicated thread rather than for I/O.
- [Half-Sync/Half-Async](../half-sync-half-async/): pairs an asynchronous I/O layer like a Proactor with synchronous worker threads.
- [Leader/Followers](../leader-followers-concurrency/): a way to let several threads share one completion source efficiently.
- [Future and Promise](../future-and-promise/): the higher-level abstraction most languages put on top of completion handlers.

## References and further reading

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. The canonical catalog entry for Proactor. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Irfan Pyarali, Tim Harrison, Douglas C. Schmidt, and Thomas D. Jordan, "Proactor: An Object Behavioral Pattern for Demultiplexing and Dispatching Handlers for Asynchronous Events", 4th Pattern Languages of Programming conference (PLoP), 1997. <https://www.dre.vanderbilt.edu/~schmidt/PDF/proactor.pdf>
- Microsoft, "I/O Completion Ports", Win32 documentation. <https://learn.microsoft.com/en-us/windows/win32/fileio/i-o-completion-ports>
- Linux man-pages, "io_uring(7)". <https://man7.org/linux/man-pages/man7/io_uring.7.html>
- libuv documentation, "Design overview". <https://docs.libuv.org/en/v1.x/design.html>
- Boost.Asio documentation, "The Proactor Design Pattern: Concurrency Without Threads". <https://www.boost.org/doc/libs/release/doc/html/boost_asio/overview/core/async.html>
- Oracle, Java SE API, "CompletionHandler". <https://docs.oracle.com/javase/8/docs/api/java/nio/channels/CompletionHandler.html>
- Wikipedia, "Proactor pattern". <https://en.wikipedia.org/wiki/Proactor_pattern>
