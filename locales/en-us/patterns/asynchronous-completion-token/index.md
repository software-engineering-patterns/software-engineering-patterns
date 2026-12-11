---
title: Asynchronous Completion Token
slug: asynchronous-completion-token
category: concurrency
kind: pattern
summary: Send an opaque token with each asynchronous request, have the service return it unchanged with the result, and use it to find the exact state and handler that should process that completion.
aliases:
  - Active Demultiplexing
  - ACT
tags:
  - posa2
  - asynchronous-io
  - demultiplexing
  - request-response
related:
  - proactor
  - correlation-identifier
  - future-and-promise
  - return-address
  - asynchronous-request-reply
  - reactor
  - request-reply
---

# Asynchronous Completion Token

## Summary

When a client fires off many asynchronous requests, the results come back later, in any order, often through one shared callback or channel. An Asynchronous Completion Token (ACT) is a small value that the client attaches to each request and the service hands back untouched with the result. The client chose the token so that it leads straight to the state and handler for that request, which makes processing each completion cheap and unambiguous.

## Also known as

Active Demultiplexing, ACT. Operating system APIs use names such as "completion key", "user data", or "cookie" for the same idea.

## Intent

Let a client associate the completion of an asynchronous operation with the context in which it was started, efficiently and without the service needing to understand that context.

## Problem

An online store screens every order with an external fraud scoring service before charging the card. To keep checkout fast, the order service keeps one long-lived, multiplexed connection to the scoring service and sends requests as orders arrive, without waiting for earlier answers. The scoring service runs its models in parallel, so verdicts come back out of order: a simple order may be scored in 40 ms, while one that triggers a device-fingerprint lookup takes 900 ms.

All verdicts arrive through a single "message received" callback. The callback has to answer one question quickly: *which order is this verdict for, and what should happen next?* The first attempt matched on the response's echo of the order total and card fingerprint, which broke the day two orders from the same customer had the same total. The second attempt sent the order ID and looked it up in a map of pending orders, which works but leaks an internal identifier to a third party, does not distinguish two screening attempts for the same order (a retry after a timeout), and fails silently when a late verdict for the first attempt arrives after the second has already been answered.

What the client needs is a value that it controls entirely, that identifies one *attempt*, not one business entity, that the service carries along without interpreting, and that leads to the right continuation in constant time.

## Context and forces

- **Completions are decoupled from initiations.** Results arrive on a different call stack, often through one shared handler, and possibly in a different order.
- **Each request has its own continuation.** The client must resume the right piece of work with the right local state: the order, the customer's session, the retry count.
- **The service should not know client internals.** Exposing internal identifiers or data structures couples the service to the client and can leak information.
- **Demultiplexing must be fast.** A busy client handles thousands of completions per second; searching a list or parsing the response to identify it is too slow and fragile.
- **Stale completions happen.** Timeouts, cancellations, and retries mean a result can arrive for a request the client has already given up on.
- **The token travels across a boundary.** Whatever the client sends, the service, or an attacker, may send back something else.

## Solution

Before initiating an asynchronous operation, the client creates a completion token that identifies the state and action needed to process the result. It passes the token along with the request. The service stores the token alongside the work, never interprets it, and returns it unchanged with the result. When the completion arrives, the client uses the token to locate the state and action directly and runs them.

The participants are:

- **Service**: offers asynchronous operations and promises to return the token with each completion.
- **Client (initiator)**: starts operations, creates a token per operation, and processes completions.
- **Asynchronous completion token**: a value that is opaque to the service. It can be a pointer, an index into a table, a short string, or a structured value with an integrity check.
- **Completion handler**: the client-side state and action the token leads to.

The token is the [opaque](https://en.wikipedia.org/wiki/Opaque_data_type) half of a contract: the client may put anything in it, and the service may do nothing with it except give it back. Contrast this with an [Idempotency Key](../idempotency-key/), which the service *does* interpret to detect duplicates, and with the status URL of [Asynchronous Request-Reply](../asynchronous-request-reply/), which the *service* issues for the client to poll. An ACT flows the other way: the client issues it for its own benefit.

## Structure

```mermaid
sequenceDiagram
    participant C as Client
    participant T as Completion table
    participant S as Service
    C->>T: register(handler for order A) returns token "3.7"
    C->>S: request(payload A, token "3.7")
    C->>T: register(handler for order B) returns token "4.2"
    C->>S: request(payload B, token "4.2")
    S-->>C: result(verdict B, token "4.2")
    C->>T: complete("4.2") runs handler for B
    S-->>C: result(verdict A, token "3.7")
    C->>T: complete("3.7") runs handler for A
```

The client registers a handler before it sends each request and gets back a token. The service answers B before A, but each response carries its token, so the client's single receive path looks each one up and runs the right handler. Nothing in the service depends on what the tokens mean.

## Example

The example encodes each token as a slot index plus a generation number. The index gives constant-time lookup, which is what "active demultiplexing" means. The generation makes a token single-use, so a late reply for an attempt that already timed out cannot complete a newer request that reused the same slot.

```typescript
type Outcome<T> = { ok: true; value: T } | { ok: false; error: Error };
type CompletionHandler<T> = (outcome: Outcome<T>) => void;

interface Slot<T> {
  generation: number;
  handler: CompletionHandler<T> | null;
  timer: ReturnType<typeof setTimeout> | undefined;
}

export class CompletionTable<T> {
  private readonly slots: Slot<T>[] = [];
  private readonly free: number[] = [];

  register(handler: CompletionHandler<T>, timeoutMs: number): string {
    const index = this.free.pop() ?? this.slots.push({ generation: 0, handler: null, timer: undefined }) - 1;
    const slot = this.slots[index]!;
    slot.generation++;
    slot.handler = handler;
    const token = `${index}.${slot.generation}`;
    slot.timer = setTimeout(
      () => this.complete(token, { ok: false, error: new Error(`no reply within ${timeoutMs} ms`) }),
      timeoutMs,
    );
    return token;
  }

  // Returns false for stale, duplicate, or malformed tokens.
  complete(token: string, outcome: Outcome<T>): boolean {
    const match = /^(\d+)\.(\d+)$/.exec(token);
    if (!match) return false;
    const slot = this.slots[Number(match[1])];
    if (!slot || slot.generation !== Number(match[2]) || !slot.handler) return false;

    const handler = slot.handler;
    slot.handler = null;
    clearTimeout(slot.timer);
    this.free.push(Number(match[1]));
    handler(outcome);
    return true;
  }

  get inFlight(): number {
    return this.slots.length - this.free.length;
  }
}
```

The fraud screening client uses the table. The service sees only the token and the scoring payload; the order ID and everything else the client needs stay on the client side, captured in the handler:

```typescript
interface ScoreRequest {
  clientToken: string; // opaque to the service, echoed back verbatim
  amountCents: number;
  currency: string;
  cardFingerprint: string;
  ipAddress: string;
}

interface ScoreResponse {
  clientToken: string;
  status: "scored" | "error";
  riskScore?: number; // 0..1
  reason?: string;
}

export interface ScoringChannel {
  send(request: ScoreRequest): void;
  onResponse(listener: (response: ScoreResponse) => void): void;
}

interface Order {
  id: string;
  amountCents: number;
  currency: string;
  cardFingerprint: string;
  ipAddress: string;
}

export type Verdict = { orderId: string; decision: "approve" | "review" | "decline"; riskScore: number };

export class FraudScreeningClient {
  private readonly pending = new CompletionTable<number>();

  constructor(private readonly channel: ScoringChannel, private readonly timeoutMs = 2_000) {
    channel.onResponse((response) => {
      const outcome: Outcome<number> =
        response.status === "scored" && typeof response.riskScore === "number"
          ? { ok: true, value: response.riskScore }
          : { ok: false, error: new Error(response.reason ?? "scoring failed") };
      if (!this.pending.complete(response.clientToken, outcome)) {
        console.warn(`ignored reply with stale or unknown token ${response.clientToken}`);
      }
    });
  }

  screen(order: Order): Promise<Verdict> {
    return new Promise((resolve, reject) => {
      const token = this.pending.register((outcome) => {
        if (!outcome.ok) return reject(outcome.error);
        const riskScore = outcome.value;
        const decision = riskScore < 0.3 ? "approve" : riskScore < 0.8 ? "review" : "decline";
        resolve({ orderId: order.id, decision, riskScore });
      }, this.timeoutMs);

      this.channel.send({
        clientToken: token,
        amountCents: order.amountCents,
        currency: order.currency,
        cardFingerprint: order.cardFingerprint,
        ipAddress: order.ipAddress,
      });
    });
  }
}
```

To see it work without a network, here is an in-memory channel that answers after a random delay, so replies come back out of order:

```typescript
class SimulatedScoringService implements ScoringChannel {
  private listener: ((response: ScoreResponse) => void) | null = null;

  send(request: ScoreRequest): void {
    const riskScore = Math.min(1, request.amountCents / 200_000);
    setTimeout(
      () => this.listener?.({ clientToken: request.clientToken, status: "scored", riskScore }),
      Math.random() * 300,
    );
  }

  onResponse(listener: (response: ScoreResponse) => void): void {
    this.listener = listener;
  }
}

const client = new FraudScreeningClient(new SimulatedScoringService());
const orders: Order[] = [
  { id: "ord-1001", amountCents: 4_500, currency: "USD", cardFingerprint: "fp-a", ipAddress: "203.0.113.7" },
  { id: "ord-1002", amountCents: 95_000, currency: "USD", cardFingerprint: "fp-b", ipAddress: "198.51.100.4" },
  { id: "ord-1003", amountCents: 180_000, currency: "USD", cardFingerprint: "fp-c", ipAddress: "192.0.2.15" },
];

const verdicts = await Promise.all(orders.map((order) => client.screen(order)));
console.table(verdicts); // each verdict carries the right orderId, whatever the reply order
```

The public `screen` method returns a promise, which is how most TypeScript callers want to consume asynchronous work. Under the promise, the ACT is doing the demultiplexing. That layering is common: [Future and Promise](../future-and-promise/) implementations in RPC libraries almost always keep a table keyed by a request ID that the server echoes back.

## When to use

- A client issues many concurrent asynchronous requests and receives completions through one shared callback, queue, or connection.
- Completions can arrive out of order, or the service multiplexes many requests over a single channel.
- Each completion must resume a specific piece of client state, and finding that state by inspecting the response would be slow or ambiguous.
- You do not want the service to depend on, or see, your internal identifiers and data structures.
- Late or duplicate completions are possible and must be detected and ignored safely.
- You are designing an asynchronous API and want callers to be able to attach their own context to requests.

## When to not use

- Each request already has its own dedicated completion path, such as one promise per HTTP request on its own connection. The runtime is demultiplexing for you.
- Operations complete synchronously or strictly in order, so the next completion always belongs to the oldest pending request.
- The identifier must be meaningful across many systems, for tracing, auditing, or message routing. That is a [Correlation Identifier](../correlation-identifier/), which several parties read, rather than a private token only the initiator interprets.
- The service needs to interpret the value, for example to deduplicate retries. Use an [Idempotency Key](../idempotency-key/), with a contract the service understands.
- The service is untrusted and the token would point at memory. Never let a raw pointer or unchecked index cross a trust boundary.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Constant-time lookup of completion state, no searching or response parsing | The client must manage token lifetime, including timeouts and cleanup |
| The service stays ignorant of client data structures | A buggy or hostile service can return wrong or forged tokens |
| Small tokens can lead to arbitrarily rich client state | Tokens that are raw pointers or indexes are dangerous if not validated |
| One attempt, one token: retries and late replies are distinguishable | Debugging is harder because tokens are meaningless in service logs |
| Works with any transport: system calls, sockets, queues, even paper forms | Tokens tied to in-memory state do not survive a client restart |

The central tension is between efficiency and safety. The fastest token is a pointer straight to the handler, which the original C and C++ implementations used. It is also the most dangerous: if the service corrupts it or a reply arrives after the state was freed, the client follows a dangling pointer. The generation-counter design in the example keeps constant-time lookup while making every token single-use and checkable. When the service is outside your trust boundary, go further and make tokens unguessable or sign them.

## Implementation notes

- **Choose a representation for the trust boundary.** Inside one process or with the kernel, a pointer or index is fine. Across a network, use an index plus generation, a random string, or a signed value, and validate it before use.
- **Make tokens single-use.** Remove or invalidate the entry when the completion is processed, so duplicates and late replies are detected rather than misrouted.
- **Time out every entry.** A service that never replies leaks table entries forever. Pair each registration with a timeout, and treat the timeout as a completion.
- **Capture state in the handler, not the token.** Keep the token small and let it lead to a closure or object that holds the order, the session, and the retry count.
- **Free resources on every path.** Success, error, timeout, and cancellation must all release the slot and any buffers associated with the operation.
- **Log tokens on both sides.** Even though the service does not interpret the token, logging it on both sides makes cross-system debugging possible.
- **Test reorder and loss.** A fake service that answers out of order, twice, late, or never catches most token-handling bugs quickly.

## Known uses

- Windows I/O completion ports return a per-handle completion key and the `OVERLAPPED` pointer that was passed when the operation started; applications commonly embed the `OVERLAPPED` structure in a larger per-operation object.
- Linux io_uring carries a 64-bit `user_data` field from each submission queue entry to its completion queue entry, and `epoll` returns the `epoll_data` value registered with each file descriptor.
- JSON-RPC 2.0 requires the server to return the client-chosen `id` of a request in its response, which lets clients match replies over one connection.
- The TAO CORBA ORB uses request sequence numbers as ACTs to route replies on a multiplexed connection to the waiting client thread.
- Package carriers let senders fill in a free-text reference field that comes back on the invoice; the pattern's authors cite this as a paper-based ACT.

## Related patterns

- [Proactor](../proactor/): completion events in a Proactor are routed to handlers using ACTs.
- [Correlation Identifier](../correlation-identifier/): the messaging counterpart; it matches replies to requests too, but is usually shared and meaningful to several systems, while an ACT is private to the initiator.
- [Future and Promise](../future-and-promise/): the client-side abstraction most often built on a table of ACTs.
- [Return Address](../return-address/): tells the service *where* to send the reply; the ACT tells the client *what* the reply is for.
- [Asynchronous Request-Reply](../asynchronous-request-reply/): the service issues a status token for the client to poll, the reverse direction of an ACT.
- [Reactor](../reactor/): readiness-based dispatchers also carry user data with each registration, a simple form of ACT.
- [Request-Reply](../request-reply/): the messaging exchange in which ACTs or correlation identifiers are needed.

## References and further reading

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. The canonical catalog entry. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Irfan Pyarali, Tim Harrison, and Douglas C. Schmidt, "Asynchronous Completion Token: An Object Behavioral Pattern for Efficient Asynchronous Event Handling", in Robert Martin, Dirk Riehle, and Frank Buschmann (editors), *Pattern Languages of Program Design 3*, Addison-Wesley, 1997. A later version is available from the author. <https://www.dre.vanderbilt.edu/~schmidt/PDF/ACT.pdf>
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. See "Correlation Identifier". <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CorrelationIdentifier.html>
- Microsoft, "I/O Completion Ports", Win32 documentation. <https://learn.microsoft.com/en-us/windows/win32/fileio/i-o-completion-ports>
- Microsoft, "OVERLAPPED structure", Win32 documentation. <https://learn.microsoft.com/en-us/windows/win32/api/minwinbase/ns-minwinbase-overlapped>
- Linux man-pages, "io_uring(7)". <https://man7.org/linux/man-pages/man7/io_uring.7.html>
- JSON-RPC Working Group, "JSON-RPC 2.0 Specification". <https://www.jsonrpc.org/specification>
