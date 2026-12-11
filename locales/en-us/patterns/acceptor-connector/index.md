---
title: Acceptor-Connector
slug: acceptor-connector
category: concurrency
kind: pattern
summary: Separate establishing and initializing network connections from the work done over them, using an acceptor for passive connections, a connector for active ones, and the same service handlers for both.
aliases: []
tags:
  - posa2
  - networking
  - connection-management
  - event-handling
related:
  - reactor
  - proactor
  - half-sync-half-async
  - component-configurator
  - factory-method
  - retry
  - exponential-backoff-with-jitter
  - handshaking
---

# Acceptor-Connector

## Summary

Acceptor-Connector splits networked code into two kinds of objects: the ones that set up connections and the ones that use them. An *acceptor* waits passively for peers to connect, a *connector* actively connects to peers, and both hand each new connection to a freshly created *service handler* that runs the application protocol. The service handler never knows, or cares, which side opened the connection.

## Intent

Decouple the active and passive roles of connection establishment and service initialization from the processing that services perform once a connection exists. This lets you change how connections are made (direction, transport, timeouts, retry policy, encryption) without touching protocol code, and add new services without rewriting connection code.

## Problem

Consider a regional inventory hub for a chain of hardware stores. Point-of-sale terminals in each store connect *to* the hub over [TCP](https://en.wikipedia.org/wiki/Transmission_Control_Protocol) and stream stock changes as they sell items. The hub also connects *out* to two supplier warehouses, whose systems sit behind firewalls that only allow outbound traffic from the hub. Once connected, both kinds of link speak exactly the same line-oriented protocol: a hello message, then stock updates, each acknowledged.

The first implementation grew organically. The server callback that accepts store connections configures the socket, sends the hello, parses incoming lines, updates stock, and logs disconnects. The supplier client was written later by someone else, who copied the parsing code into the `connect` callback, tweaked it, and added retry logic in the middle of it. Now there are two copies of the protocol that have already drifted: the supplier side does not handle split lines correctly, and only the store side validates messages. Adding TLS means editing both. Writing a unit test for the parser means opening a real socket.

The underlying confusion is that three unrelated concerns live in the same functions: *who initiates the connection*, *how the connection is prepared* (socket options, handshake, encryption), and *what the two peers say to each other* once it is ready. The first two change for operational reasons; the third changes for business reasons.

## Context and forces

- **Connection roles are asymmetric, services are not.** One side listens and one side dials, but after the handshake both are peers exchanging messages.
- **Connection setup has its own complexity.** Binding, listening, timeouts, retries with backoff, keepalives, and TLS handshakes deserve one well-tested home.
- **Services change for different reasons than connection logic.** New message types arrive monthly; firewall rules and transports change yearly.
- **Deployment topology changes.** A service that accepted connections yesterday may need to dial out tomorrow when a peer moves behind a firewall or NAT.
- **Many connections are established at once.** A hub may need to connect to hundreds of peers in parallel at startup, without blocking on each handshake.
- **Extra layers cost something.** Every abstraction adds indirection to code that is already hard to debug.

## Solution

Introduce three roles and keep them strictly apart:

- **Service handler**: implements one end of the application protocol over an already established, already configured connection. It has an `open` hook that is called once the connection is ready, after which it reads, writes, and eventually closes.
- **Acceptor**: a factory that passively listens on an endpoint, accepts each incoming connection, prepares it, creates a service handler, and activates it by calling `open`. It then goes back to listening.
- **Connector**: a factory that actively connects to a remote endpoint, synchronously or asynchronously, waits for the connection to complete (with a timeout), prepares it, creates a service handler, and activates it. Failed attempts are reported or retried here, never in the handler.
- **Dispatcher**: the [Reactor](../reactor/) or [Proactor](../proactor/) that notifies the acceptor of incoming connections and the connector of completed connections. In many runtimes this is the event loop under the networking library.
- **Transport endpoint**: the socket or similar handle that the acceptor and connector create and pass to the handler.

Both factories take a handler factory, which is a [Factory Method](../factory-method/) in function form, so the same acceptor and connector can create any kind of service. Initialization of the connection is completely finished before the handler sees it, so a handler can assume the socket is connected, configured, and, if required, encrypted.

## Structure

```mermaid
classDiagram
    class ServiceHandler {
        <<interface>>
        +open(socket)
    }
    class Acceptor {
        -makeHandler: HandlerFactory
        +listen(port)
        -activate(socket)
    }
    class Connector {
        -makeHandler: HandlerFactory
        +connect(peer) Promise~ServiceHandler~
    }
    class StockSyncHandler {
        +open(socket)
    }
    class Dispatcher {
        <<event loop>>
    }
    Acceptor ..> ServiceHandler : creates and opens
    Connector ..> ServiceHandler : creates and opens
    ServiceHandler <|.. StockSyncHandler
    Acceptor --> Dispatcher : notified of new connections
    Connector --> Dispatcher : notified of completed connects
```

The acceptor and connector depend on the dispatcher for events and on the handler interface for activation, but never on a concrete protocol. `StockSyncHandler` depends on neither factory. On the hub, the acceptor creates handlers for store terminals and the connector creates handlers for supplier warehouses, and both end up as identical `StockSyncHandler` objects talking over a ready socket.

## Example

The example uses the Node.js `net` module. The service handler implements the stock protocol and nothing else:

```typescript
import net from "node:net";

export interface PeerAddress {
  host: string;
  port: number;
}

export interface ServiceHandler {
  open(socket: net.Socket): void;
}

export type HandlerFactory = (peer: PeerAddress) => ServiceHandler;

interface StockUpdate {
  type: "stock";
  seq: number;
  warehouse: string;
  sku: string;
  onHand: number;
}

function isStockUpdate(value: unknown): value is StockUpdate {
  const m = value as Partial<StockUpdate> | null;
  return (
    m?.type === "stock" && Number.isInteger(m.seq) && typeof m.warehouse === "string" &&
    typeof m.sku === "string" && Number.isInteger(m.onHand)
  );
}

export class StockLedger {
  private readonly levels = new Map<string, number>();
  constructor(readonly nodeId: string) {}

  apply(update: StockUpdate): void {
    this.levels.set(`${update.warehouse}:${update.sku}`, update.onHand);
  }

  level(warehouse: string, sku: string): number | undefined {
    return this.levels.get(`${warehouse}:${sku}`);
  }
}

// One end of the protocol. Knows nothing about who dialed whom.
export class StockSyncHandler implements ServiceHandler {
  private pending = "";

  constructor(private readonly peer: PeerAddress, private readonly ledger: StockLedger) {}

  open(socket: net.Socket): void {
    socket.setEncoding("utf8");
    socket.on("data", (chunk: string) => this.receive(socket, chunk));
    socket.on("error", (error) => console.warn(`${this.label()}: ${error.message}`));
    socket.on("close", () => console.info(`${this.label()}: disconnected`));
    this.send(socket, { type: "hello", node: this.ledger.nodeId });
  }

  private receive(socket: net.Socket, chunk: string): void {
    this.pending += chunk;
    let newline = this.pending.indexOf("\n");
    while (newline >= 0) {
      const line = this.pending.slice(0, newline).trim();
      this.pending = this.pending.slice(newline + 1);
      if (line) this.handleLine(socket, line);
      newline = this.pending.indexOf("\n");
    }
  }

  private handleLine(socket: net.Socket, line: string): void {
    let message: unknown;
    try {
      message = JSON.parse(line);
    } catch {
      socket.destroy(new Error("malformed frame"));
      return;
    }
    if (isStockUpdate(message)) {
      this.ledger.apply(message);
      this.send(socket, { type: "ack", seq: message.seq });
    }
  }

  private send(socket: net.Socket, message: object): void {
    socket.write(JSON.stringify(message) + "\n");
  }

  private label(): string {
    return `peer ${this.peer.host}:${this.peer.port}`;
  }
}
```

The acceptor and connector own every detail of connection setup: socket options, timeouts, and the moment of activation.

```typescript
function prepare(socket: net.Socket): void {
  socket.setNoDelay(true);
  socket.setKeepAlive(true, 30_000);
}

export class Acceptor {
  private server: net.Server | null = null;

  constructor(private readonly makeHandler: HandlerFactory) {}

  listen(port: number, host = "0.0.0.0"): Promise<void> {
    return new Promise((resolve, reject) => {
      const server = net.createServer((socket) => this.activate(socket));
      server.once("error", reject);
      server.listen(port, host, () => {
        server.off("error", reject);
        server.on("error", (error) => console.error(`acceptor on ${port}: ${error.message}`));
        this.server = server;
        resolve();
      });
    });
  }

  private activate(socket: net.Socket): void {
    prepare(socket);
    const peer = { host: socket.remoteAddress ?? "unknown", port: socket.remotePort ?? 0 };
    this.makeHandler(peer).open(socket);
  }

  close(): Promise<void> {
    return new Promise((resolve) => (this.server ? this.server.close(() => resolve()) : resolve()));
  }
}

export class Connector {
  constructor(
    private readonly makeHandler: HandlerFactory,
    private readonly timeoutMs = 5_000,
  ) {}

  connect(peer: PeerAddress): Promise<ServiceHandler> {
    return new Promise((resolve, reject) => {
      const socket = net.connect({ host: peer.host, port: peer.port });
      const timer = setTimeout(
        () => socket.destroy(new Error(`connect to ${peer.host}:${peer.port} timed out`)),
        this.timeoutMs,
      );
      const onError = (error: Error) => {
        clearTimeout(timer);
        reject(error);
      };
      socket.once("error", onError);
      socket.once("connect", () => {
        clearTimeout(timer);
        socket.off("error", onError);
        prepare(socket);
        const handler = this.makeHandler(peer);
        handler.open(socket);
        resolve(handler);
      });
    });
  }

  async connectWithRetry(peer: PeerAddress, attempts = 5, baseDelayMs = 500): Promise<ServiceHandler> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.connect(peer);
      } catch (error) {
        if (attempt >= attempts) throw error;
        const delay = Math.random() * baseDelayMs * 2 ** attempt; // full jitter
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
}
```

Wiring the hub takes a few lines. One handler factory serves both directions:

```typescript
const ledger = new StockLedger("hub-midwest-1");
const stockSync: HandlerFactory = (peer) => new StockSyncHandler(peer, ledger);

const acceptor = new Acceptor(stockSync);
await acceptor.listen(7400); // store terminals dial in

const connector = new Connector(stockSync, 3_000);
const suppliers: PeerAddress[] = [
  { host: "wh-columbus.supplier.example", port: 7400 },
  { host: "wh-memphis.supplier.example", port: 7400 },
];

// Connect to all suppliers in parallel; one slow handshake does not delay the others.
const outcomes = await Promise.allSettled(suppliers.map((peer) => connector.connectWithRetry(peer)));
outcomes.forEach((outcome, i) => {
  if (outcome.status === "rejected") console.error(`supplier ${suppliers[i]?.host} unreachable`, outcome.reason);
});
```

Now consider the changes that used to hurt. Encrypting the supplier links means a `TlsConnector` that calls `tls.connect` and activates the handler on `secureConnect`; because `tls.TLSSocket` extends `net.Socket`, `StockSyncHandler` is untouched. A supplier that moves outside the firewall and starts dialing in needs no code change at all, only the removal of an entry from `suppliers`. And the protocol can be unit tested by calling `open` with one end of an in-memory duplex stream.

## When to use

- A service must both accept connections from some peers and initiate connections to others, with the same protocol in both directions.
- Connection setup is non-trivial: timeouts, retries, backoff, socket options, TLS, authentication handshakes, or proxy traversal.
- You need to establish many outbound connections concurrently, for example a gateway connecting to hundreds of peers at startup.
- The roles of client and server may flip as deployment topology, firewalls, or NAT rules change.
- You want protocol handlers to be testable without real sockets and reusable across transports.
- You are building a framework or middleware layer where applications plug in services and the framework manages connections.

## When to not use

- A simple client that makes one connection to one server. A direct `connect` call and a function are clearer.
- Request-response HTTP services where a mature server framework already owns accepting connections; your code works at the level of requests, not connections.
- Connectionless protocols such as UDP, where there is no connection to establish and initialize.
- Short-lived scripts and tools, where a separate acceptor, connector, and handler triple is ceremony without payoff.
- When connection pooling is the real problem. An [Object Pool](../object-pool/) of connections reuses established links; Acceptor-Connector creates and initializes them.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Protocol code is written once and works whichever side initiates | More classes and indirection than a plain server callback |
| Connection policies (timeouts, retry, TLS) live in one tested place | The handler's lifecycle is now split across two objects, which complicates debugging |
| Many outbound connections can be established concurrently | Error reporting crosses a boundary: the connector fails, the handler never exists |
| Handlers are easy to unit test with in-memory streams | For single-connection programs, the structure is over-engineering |
| New services plug into existing acceptors and connectors through a factory | Asynchronous connect logic is subtle (timeouts, late completions, cleanup) |

The central tension is between separation and immediacy. Keeping connection setup out of service handlers pays off as soon as there are two directions, two transports, or two teams. Until then, it is one more hop to follow when reading the code. The signal that you need the pattern is duplication: the same protocol parsing living next to both a `listen` call and a `connect` call, or retry logic tangled inside message handling.

## Implementation notes

- **Finish initialization before activation.** Only call the handler's `open` once the connection is fully established and configured. A handler that receives a half-open or not-yet-encrypted socket defeats the purpose.
- **Handle late completions.** An asynchronous connect may complete after its timeout fired. Destroy the socket on timeout, as the example does, so that a late `connect` event never activates a handler.
- **Retry in the connector, with backoff.** Use [Retry](../retry/) with [Exponential Backoff with Jitter](../exponential-backoff-with-jitter/) so that a hub restarting does not hit every supplier in lockstep. Reconnect after a dropped connection through the same connector.
- **Make the handshake part of the protocol or the transport, deliberately.** An application-level [Handshaking](../handshaking/) step (the hello message) belongs in the handler; transport security belongs in the acceptor or connector.
- **Control acceptor back pressure.** Limit concurrent connections (`server.maxConnections` in Node.js) and pause accepting when overloaded rather than creating handlers you cannot serve.
- **Choose the concurrency model separately.** Handlers can run on the event loop, on a [Thread Pool](../thread-pool/), or each in its own thread. [Half-Sync/Half-Async](../half-sync-half-async/) is a common combination: asynchronous accept and connect, synchronous service processing.
- **Configure services at run time if needed.** [Component Configurator](../component-configurator/) can load and link handler factories dynamically, the way the classic `inetd` superserver maps ports to services.

## Known uses

- The Unix `inetd` superserver listens on many ports and, when a connection arrives, starts the service registered for that port; it plays the acceptor role for services that know nothing about listening.
- The ACE framework provides `ACE_Acceptor`, `ACE_Connector`, and `ACE_Svc_Handler` templates that implement the pattern directly.
- The TAO real-time CORBA ORB uses acceptors and connectors in its ORB core to establish connections between clients and servers.
- Netty, the Java networking framework, separates `ServerBootstrap` (accepting) from `Bootstrap` (connecting), while both install the same kind of `ChannelHandler` pipeline on new channels.

## Related patterns

- [Reactor](../reactor/): demultiplexes the "connection arrived" and "connect completed" events that drive acceptors and connectors.
- [Proactor](../proactor/): the completion-based alternative dispatcher, where accept and connect are asynchronous operations.
- [Half-Sync/Half-Async](../half-sync-half-async/): commonly combined so that connection setup is asynchronous and service processing synchronous.
- [Component Configurator](../component-configurator/): configures which service handlers an acceptor or connector creates, without recompiling.
- [Factory Method](../factory-method/): the handler factory passed to acceptor and connector is this pattern in function form.
- [Retry](../retry/) and [Exponential Backoff with Jitter](../exponential-backoff-with-jitter/): policies a connector applies when active connection attempts fail.
- [Handshaking](../handshaking/): the protocol-level greeting a service handler performs once activated.

## References and further reading

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. The canonical catalog entry. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt, "Acceptor-Connector: An Object Creational Pattern for Connecting and Initializing Communication Services". An earlier version appeared in Robert Martin, Dirk Riehle, and Frank Buschmann (editors), *Pattern Languages of Program Design 3*, Addison-Wesley, 1997. <https://www.dre.vanderbilt.edu/~schmidt/PDF/Acc-Con.pdf>
- Douglas C. Schmidt and Stephen D. Huston, *C++ Network Programming, Volume 2: Systematic Reuse with ACE and Frameworks*, Addison-Wesley, 2002. Covers the ACE acceptor-connector framework in depth.
- W. Richard Stevens, Bill Fenner, and Andrew M. Rudoff, *UNIX Network Programming, Volume 1: The Sockets Networking API*, 3rd edition, Addison-Wesley, 2003. The passive `listen`/`accept` and active `connect` primitives the pattern wraps.
- Node.js documentation, "Net". <https://nodejs.org/api/net.html>
- Adaptive Communication Environment (ACE) home page. <https://www.dre.vanderbilt.edu/~schmidt/ACE.html>
- Wikipedia, "Berkeley sockets". <https://en.wikipedia.org/wiki/Berkeley_sockets>
