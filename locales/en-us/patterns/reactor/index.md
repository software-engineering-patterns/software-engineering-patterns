---
title: Reactor
slug: reactor
category: concurrency
kind: pattern
summary: Wait for many event sources with one synchronous demultiplexer, and dispatch each ready event to the handler registered for it, all on a single thread.
aliases:
  - Dispatcher
  - Notifier
tags:
  - concurrency
  - event-driven
  - posa2
  - networking
  - io
related:
  - proactor
  - acceptor-connector
  - event-loop
  - half-sync-half-async
  - leader-followers-concurrency
  - observer
  - command
---

# Reactor

## Summary

A reactor lets one thread serve many connections. Application code registers an event handler for each source it cares about (a listening socket, a client connection, a timer). The reactor waits for any of them to become ready using a single operating system call, then calls the matching handler, which does a small amount of non-blocking work and returns. The loop repeats, so many clients are served concurrently without a thread per client.

## Also known as

Dispatcher and Notifier, both listed in POSA2. In everyday speech, people often just say "the event loop", although an [event loop](https://en.wikipedia.org/wiki/Event_loop) is the broader mechanism and the reactor is a specific way of structuring one.

## Intent

Allow an event-driven application to demultiplex and dispatch service requests that are delivered to it from one or more clients, by waiting for readiness on many handles at once and invoking the handler registered for each ready handle.

## Problem

A warehouse runs a few hundred handheld scanners. Each keeps a TCP connection open to a stock-lookup service and sends short text commands: `STOCK SKU-1042`, `LOC SKU-1042`, `PING`. Most of the time a connection is idle; a picker scans an item every few seconds.

The first version created a thread per connection, and each thread blocked on `read`. With three hundred scanners that meant three hundred threads, each with its own stack, mostly asleep, and a scheduler constantly switching between them. Worse, the lookup table was shared, so every lookup took a lock. When the warehouse added a second shift and more devices, memory use and lock contention climbed with the connection count even though the actual work stayed tiny.

The work per request is microseconds of CPU; the expensive part is waiting. You want something that can wait for all three hundred connections at once, notice which one has data, and run just the code for that one, without dedicating a thread to each.

## Context and forces

- **Many connections, little work each.** Most connections are idle most of the time, so a blocked thread per connection is mostly wasted memory.
- **The operating system can wait on many handles at once.** Calls such as [select](https://en.wikipedia.org/wiki/Select_(Unix)), [epoll](https://en.wikipedia.org/wiki/Epoll), and [kqueue](https://en.wikipedia.org/wiki/Kqueue) report which of many descriptors are ready.
- **Application code should not depend on that low-level API.** Services should be written as handlers for "a line arrived" or "a client connected", and should be easy to add and remove.
- **Single-threaded code is easier to get right.** If all handlers run on one thread, shared state needs no locks.
- **One slow handler blocks everyone.** Whatever runs on the reactor thread must be short and must never block.

## Solution

Separate the generic waiting and dispatching machinery from the application's event handling.

The participants are:

- **Handles**: operating system resources that can produce events, such as sockets, pipes, and timers.
- **Synchronous event demultiplexer**: the OS call that blocks until one or more handles are ready (`select`, `poll`, `epoll_wait`, `kevent`). It reports readiness, meaning "a read would not block now", not completed work.
- **Event handler interface**: a contract with a hook method such as `handleInput` that the reactor calls when the handler's handle is ready.
- **Concrete event handlers**: the application services. An acceptor handler accepts new connections and registers a handler for each; a connection handler reads a command and writes a reply.
- **Reactor** (called the initiation dispatcher in Schmidt's original paper): keeps the table of registered handlers, runs the event loop, calls the demultiplexer, and dispatches each ready handle to its handler.

This is [inversion of control](https://en.wikipedia.org/wiki/Inversion_of_control) applied to I/O: the application does not call `read` and wait; the reactor calls the application when reading will not wait.

## Structure

```mermaid
sequenceDiagram
    participant App as Main program
    participant R as Reactor
    participant D as Demultiplexer (epoll)
    participant A as Acceptor handler
    participant H as Connection handler
    App->>R: register(acceptor, listening socket)
    App->>R: run()
    loop event loop
        R->>D: wait for ready handles
        D-->>R: listening socket ready
        R->>A: handleInput()
        A->>R: register(new connection handler)
        R->>D: wait for ready handles
        D-->>R: client socket ready
        R->>H: handleInput()
        H-->>R: return quickly
    end
```

The main program registers the acceptor and starts the loop. The reactor asks the demultiplexer which handles are ready. When the listening socket is ready, the acceptor accepts the client and registers a connection handler for it. When a client socket is ready, its handler reads what is available, processes complete commands, writes replies, and returns. Everything happens on one thread, one handler at a time.

## Example

Node.js already is a reactor: libuv runs the demultiplexer, and every `'data'` or `'connection'` listener is a concrete event handler. To show the participants explicitly, this example builds an application-level reactor on top of Node's readiness notifications. The demultiplexer collects "ready" signals from sockets that are in paused mode, the reactor dispatches them, and the handlers read only what is already buffered, so none of them ever waits.

```typescript
import { createServer, type Server, type Socket } from "node:net";

type Handle = number;

interface EventHandler {
  readonly handle: Handle;
  handleInput(): void;
  handleClose(): void;
}

type Readiness = { handle: Handle; kind: "input" | "close" };

// The synchronous event demultiplexer: blocks (asynchronously) until something is ready.
class SocketDemultiplexer {
  private ready: Readiness[] = [];
  private wake: (() => void) | undefined;

  watchSocket(handle: Handle, socket: Socket): void {
    socket.pause();
    socket.on("readable", () => this.signal({ handle, kind: "input" }));
    socket.on("close", () => this.signal({ handle, kind: "close" }));
  }

  watchListener(handle: Handle, server: Server, pending: Socket[]): void {
    server.on("connection", (socket) => {
      pending.push(socket);
      this.signal({ handle, kind: "input" });
    });
  }

  async waitForEvents(): Promise<Readiness[]> {
    if (this.ready.length === 0) await new Promise<void>((resolve) => (this.wake = resolve));
    return this.ready.splice(0);
  }

  private signal(event: Readiness): void {
    this.ready.push(event);
    this.wake?.();
    this.wake = undefined;
  }
}

export class Reactor {
  private readonly handlers = new Map<Handle, EventHandler>();
  private nextHandle = 1;
  private running = false;

  constructor(readonly demux = new SocketDemultiplexer()) {}

  allocateHandle(): Handle {
    return this.nextHandle++;
  }

  register(handler: EventHandler): void {
    this.handlers.set(handler.handle, handler);
  }

  remove(handle: Handle): void {
    this.handlers.delete(handle);
  }

  async run(): Promise<void> {
    this.running = true;
    while (this.running) {
      for (const { handle, kind } of await this.demux.waitForEvents()) {
        const handler = this.handlers.get(handle);
        if (!handler) continue; // removed earlier in this batch
        try {
          if (kind === "input") handler.handleInput();
          else handler.handleClose();
        } catch (error) {
          console.error(`handler ${handle} failed`, error);
          this.remove(handle);
        }
      }
    }
  }

  stop(): void {
    this.running = false;
  }
}
```

Now the concrete handlers. The acceptor turns new connections into registered connection handlers. The connection handler parses newline-delimited commands from whatever bytes are buffered, and keeps partial lines for next time.

```typescript
class StockLookupHandler implements EventHandler {
  private partial = "";

  constructor(
    readonly handle: Handle,
    private readonly socket: Socket,
    private readonly reactor: Reactor,
    private readonly stock: ReadonlyMap<string, { onHand: number; bin: string }>,
  ) {}

  handleInput(): void {
    let chunk: Buffer | null;
    while ((chunk = this.socket.read() as Buffer | null) !== null) {
      this.partial += chunk.toString("utf8");
    }
    const lines = this.partial.split("\n");
    this.partial = lines.pop() ?? "";
    for (const line of lines) this.socket.write(this.reply(line.trim()) + "\n");
  }

  handleClose(): void {
    this.reactor.remove(this.handle);
  }

  private reply(command: string): string {
    const [verb, sku] = command.split(/\s+/);
    if (verb === "PING") return "PONG";
    const item = sku ? this.stock.get(sku) : undefined;
    if (!item) return `ERR unknown sku ${sku ?? ""}`.trim();
    if (verb === "STOCK") return `OK ${sku} ${item.onHand}`;
    if (verb === "LOC") return `OK ${sku} ${item.bin}`;
    return `ERR unknown command ${verb}`;
  }
}

class Acceptor implements EventHandler {
  private readonly pending: Socket[] = [];

  constructor(
    readonly handle: Handle,
    server: Server,
    private readonly reactor: Reactor,
    private readonly stock: ReadonlyMap<string, { onHand: number; bin: string }>,
  ) {
    reactor.demux.watchListener(handle, server, this.pending);
  }

  handleInput(): void {
    for (const socket of this.pending.splice(0)) {
      const handle = this.reactor.allocateHandle();
      this.reactor.demux.watchSocket(handle, socket);
      this.reactor.register(new StockLookupHandler(handle, socket, this.reactor, this.stock));
    }
  }

  handleClose(): void {
    this.reactor.remove(this.handle);
  }
}
```

Wiring it up:

```typescript
const stock = new Map([
  ["SKU-1042", { onHand: 37, bin: "A-03-2" }],
  ["SKU-2210", { onHand: 0, bin: "C-11-4" }],
]);

const reactor = new Reactor();
const server = createServer({ pauseOnConnect: true }).listen(7070);
reactor.register(new Acceptor(reactor.allocateHandle(), server, reactor, stock));

process.on("SIGTERM", () => {
  reactor.stop();
  server.close();
});

await reactor.run();
```

Notice that the stock map is shared by every connection without a lock, because every handler runs on the reactor's thread, one at a time. Notice too what the handlers must not do: a synchronous file read, a slow regular expression, or a busy loop inside `handleInput` would freeze every scanner in the warehouse.

## When to use

- A server handles many connections that are idle most of the time, and the work per event is short.
- You want to avoid the memory and scheduling cost of a thread per connection, in the spirit of the [C10k problem](https://en.wikipedia.org/wiki/C10k_problem).
- You want handlers to share state without locks by running them all on one thread.
- The operating system offers an efficient readiness API (`epoll`, `kqueue`) and non-blocking sockets.
- You need to add, remove, and replace services at run time by registering and removing handlers.

## When to not use

- Handlers must do long computations or call blocking libraries. Move that work off the reactor thread with [Half-Sync/Half-Async](../half-sync-half-async/), or the whole server stalls.
- The operating system offers efficient completion-based I/O, as Windows does with I/O completion ports. A [Proactor](../proactor/) fits that model directly instead of emulating readiness.
- You need to use every core for request processing. A single reactor uses one; run one reactor per core, or let several threads share one with [Leader/Followers](../leader-followers-concurrency/).
- The number of connections is small and each does heavy, sequential work. A thread per connection is simpler to write and debug.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One thread serves thousands of mostly idle connections | Any slow or blocking handler stalls every connection |
| No locks needed for state shared between handlers | Uses one core unless you run several reactors |
| Clean separation between generic dispatching and application services | Handlers must be written as non-blocking state machines that keep partial input |
| Handlers can be registered and removed at run time | Control flow is inverted and harder to follow in a debugger |
| Predictable, low per-event overhead | Fairness depends on handlers doing a bounded amount of work per call |

The central tension is between scalability and the discipline it demands. The reactor scales because it never waits on any one client, and it stays correct only as long as no handler ever waits either. Every library call inside a handler has to be checked for hidden blocking. When that discipline is too costly for some of the work, push that work to a separate layer rather than relaxing the rule.

## Implementation notes

- **Read until the socket would block, then return.** With edge-triggered demultiplexers (`EPOLLET`), stopping early means you may not be notified again. The example drains `socket.read()` until it returns `null`.
- **Keep partial input per connection.** Bytes arrive in arbitrary chunks; a command can be split across two events.
- **Bound the work per dispatch.** A client sending a huge burst should not starve the others. Process a limited number of commands, then yield back to the loop.
- **Handle writes too.** The example ignores back-pressure on `socket.write` for brevity. A production handler watches for write readiness (in Node, the `'drain'` event) and stops reading when the output buffer is full.
- **Remove handlers carefully.** A handler can be removed while events for it are still in the current batch; the reactor must skip them, as `run` does.
- **Timers belong in the reactor.** Real reactors also manage timeouts, computing the demultiplexer's wait time from the nearest timer.
- **Test handlers without sockets.** Feed `handleInput` from a fake socket that returns scripted chunks, including split and merged lines.

## Known uses

- Node.js and libuv, where the event loop polls with `epoll`, `kqueue`, or event ports and runs JavaScript callbacks as handlers.
- Nginx, which runs a small number of worker processes, each with its own event loop.
- Redis, which serves clients from a single-threaded event loop built on its own small event library.
- Netty and Java NIO's `Selector`, where an event loop group of reactor threads dispatches to channel handlers.
- Python's `asyncio` and the Twisted framework, whose central loop object is literally named the reactor in Twisted.
- The ACE C++ framework, whose `ACE_Reactor` is the reference implementation from Schmidt's work.

## Related patterns

- [Proactor](../proactor/): the completion-based counterpart; the OS performs the I/O and notifies when it is done, instead of notifying when it can start.
- [Acceptor-Connector](../acceptor-connector/): separates establishing connections from serving them; the acceptor above is a simple instance.
- [Event Loop](../event-loop/): the runtime mechanism a reactor is built around.
- [Half-Sync/Half-Async](../half-sync-half-async/): uses a reactor as its asynchronous layer and hands heavy work to threads.
- [Leader/Followers](../leader-followers-concurrency/): lets several threads take turns running one reactor's demultiplexer.
- [Observer](../observer/): handlers subscribe to events, though a reactor dispatches each event to exactly one handler and owns the waiting.
- [Command](../command/): each registered handler is, in effect, a command bound to a handle.

## References and further reading

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> Chapter 3 covers Reactor.
- Douglas C. Schmidt, "Reactor: An Object Behavioral Pattern for Demultiplexing and Dispatching Handles for Synchronous Events", in *Pattern Languages of Program Design*, edited by James Coplien and Douglas C. Schmidt, Addison-Wesley, 1995. <https://www.dre.vanderbilt.edu/~schmidt/PDF/reactor-siemens.pdf>
- Douglas C. Schmidt and Stephen D. Huston, *C++ Network Programming, Volume 2: Systematic Reuse with ACE and Frameworks*, Addison-Wesley, 2002.
- Dan Kegel, "The C10K problem". <http://www.kegel.com/c10k.html>
- libuv documentation, "Design overview". <https://docs.libuv.org/en/v1.x/design.html>
- Oracle, Java SE 21 API, "Selector". <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/nio/channels/Selector.html>
- Node.js, "The Node.js Event Loop". <https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick>
- Wikipedia, "Reactor pattern". <https://en.wikipedia.org/wiki/Reactor_pattern>
