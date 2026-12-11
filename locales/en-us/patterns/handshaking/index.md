---
title: Handshaking
slug: handshaking
category: resilience
kind: pattern
summary: Let a server tell its clients, before they send work, whether it can take that work, so callers wait or go elsewhere instead of piling onto a busy server.
aliases:
  - Capacity Handshake
  - Admission Handshake
tags:
  - flow-control
  - overload
  - distributed-systems
  - stability
related:
  - backpressure
  - load-shedding
  - throttling
  - rate-limiting
  - health-endpoint-monitoring
  - circuit-breaker
  - queue-based-load-leveling
  - retry
---

# Handshaking

## Summary

Handshaking adds a short exchange between client and server in which the server signals whether it is ready for more work. A busy server says "not now" cheaply, before the client has committed resources to a request the server would serve slowly or not at all. Michael Nygard describes it in *Release It!* as a stability pattern that lets a server protect itself by throttling its own workload, through cooperation with its callers.

## Also known as

Capacity Handshake or Admission Handshake. The general idea of a [handshake](https://en.wikipedia.org/wiki/Handshake_(computing)) in protocols is much older: serial lines used hardware handshaking (RTS/CTS) for exactly this purpose, so a sender would not overrun a receiver.

## Intent

Give a server a way to refuse or defer work early and cheaply, and give clients a reliable signal they can act on, so that a temporarily saturated server is spared rather than buried, and callers spend their time on servers that can actually help them.

## Problem

A document conversion service turns uploaded office files into PDFs. Each conversion uses a lot of memory, so each worker can safely run four conversions at once. A pool of six workers sits behind a load balancer that distributes requests round robin.

A customer starts a bulk import of 3,000 documents. The load balancer cheerfully keeps sending uploads to every worker, regardless of how busy it is. Each upload is a 20 MB file. A worker that is already running four conversions accepts the fifth upload, buffers it in memory, queues it, then the sixth, then the tenth. Its memory climbs, garbage collection pauses get longer, conversions slow down, and eventually the process is killed for running out of memory, taking its in-progress work with it. The load balancer marks the worker unhealthy, and its share of traffic lands on the remaining five, which are now even busier.

The server had no way to say "I am full" before receiving the 20 MB. The client had no way to ask. The only signals available were timeouts and crashes, which arrive late and expensively. As most services use HTTP, there is no built-in handshake: a server can only refuse a request after it has started receiving it.

## Context and forces

- **Capacity is finite and varies.** A server's real capacity depends on current work, memory, and dependencies, not just on a static configuration.
- **Refusing late is expensive.** By the time a server rejects a request, it has already accepted the connection, read the headers and maybe the body, and spent memory on it.
- **Clients often have alternatives.** Another worker, another region, or simply waiting a few seconds may be fine, if only the client knew.
- **Extra round trips cost latency.** A handshake before every small request doubles the chattiness of a protocol.
- **Signals can be stale.** Between the server saying "yes" and the client sending work, the server may fill up.
- **Clients must cooperate.** A signal is only useful if callers respect it; an uncooperative client can ignore it.

## Solution

Give the server a cheap way to express readiness, and teach clients to consult and respect it. The handshake can take several forms, from strongest to weakest:

- **Explicit reservation.** The client asks for a slot ("may I send a 20 MB conversion job?"). The server grants a short-lived reservation token or refuses with a retry hint. The client then sends the work with the token.
- **Protocol-level negotiation.** HTTP's `Expect: 100-continue` header lets a client send only the headers, wait for the server's interim `100 Continue`, and send the body only if the server agrees. Otherwise the server can reply with an error status, such as `503`, before any body is transferred.
- **Readiness signaling.** The server publishes its state through a readiness endpoint that load balancers and orchestrators poll, removing it from rotation while it is saturated.
- **Refusal with guidance.** When it must refuse, the server responds fast with `503 Service Unavailable` or `429 Too Many Requests`, plus a `Retry-After` header telling the client when to try again.

The participants are:

- **Server (provider)**: knows its own capacity and decides whether to accept work.
- **Admission controller**: inside the server, tracks current load and reservations, and answers handshake requests.
- **Client (caller)**: asks before sending expensive work, and respects refusals and retry hints.
- **Intermediaries**: load balancers and orchestrators that read readiness signals and route accordingly.

Handshaking is a cooperative contract. It does not replace server-side defenses such as [Load Shedding](../load-shedding/), which must still exist for clients that ignore the signal. Its value is that well-behaved clients stop sending work that would be shed, so the server sheds less.

## Structure

```mermaid
sequenceDiagram
    participant C as Import client
    participant W1 as Worker 1 (full)
    participant W2 as Worker 2
    C->>W1: POST /v1/slots {sizeBytes}
    W1-->>C: 503 Retry-After: 5
    C->>W2: POST /v1/slots {sizeBytes}
    W2-->>C: 201 {slotId, expiresInMs: 10000}
    C->>W2: PUT /v1/jobs/{slotId} (20 MB body)
    W2-->>C: 202 Accepted
    Note over W1: readiness probe returns 503 while full
```

The client asks worker 1 for a slot, and worker 1 refuses immediately with a hint to come back in five seconds. No file was uploaded, so the refusal cost almost nothing. The client tries worker 2, which grants a slot that expires in ten seconds, and the client uploads the document to that worker with the slot identifier. Meanwhile, worker 1's readiness endpoint also reports "not ready", so the load balancer stops sending it new traffic until it drains.

## Example

The server side keeps an admission controller that counts running jobs and outstanding reservations. Reservations expire, so a client that asks and never follows through cannot hold capacity hostage.

```typescript
import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

class AdmissionController {
  private running = 0;
  private readonly reservations = new Map<string, number>(); // slotId -> expiresAt

  constructor(private readonly maxConcurrent: number, private readonly reservationTtlMs: number) {}

  private purgeExpired(now: number): void {
    for (const [id, expiresAt] of this.reservations) if (expiresAt <= now) this.reservations.delete(id);
  }

  get committed(): number {
    this.purgeExpired(Date.now());
    return this.running + this.reservations.size;
  }

  reserve(): string | undefined {
    if (this.committed >= this.maxConcurrent) return undefined;
    const id = randomUUID();
    this.reservations.set(id, Date.now() + this.reservationTtlMs);
    return id;
  }

  /** Converts a reservation into a running job; false if it expired or never existed. */
  claim(slotId: string): boolean {
    this.purgeExpired(Date.now());
    if (!this.reservations.delete(slotId)) return false;
    this.running++;
    return true;
  }

  release(): void {
    this.running = Math.max(0, this.running - 1);
  }

  /** Rough wait estimate for Retry-After, in seconds. */
  retryAfterSeconds(averageJobSeconds: number): number {
    return Math.max(1, Math.ceil(averageJobSeconds / this.maxConcurrent));
  }
}

const admission = new AdmissionController(4, 10_000);

function refuse(res: ServerResponse, retryAfter: number): void {
  res.writeHead(503, { "retry-after": String(retryAfter), "content-type": "application/json" });
  res.end(JSON.stringify({ error: "at_capacity" }));
}

createServer(async (req: IncomingMessage, res: ServerResponse) => {
  const url = new URL(req.url ?? "/", "http://localhost");

  if (req.method === "GET" && url.pathname === "/health/ready") {
    const ready = admission.committed < 4;
    res.writeHead(ready ? 200 : 503).end(ready ? "ready" : "busy");
    return;
  }

  if (req.method === "POST" && url.pathname === "/v1/slots") {
    const slotId = admission.reserve();
    if (!slotId) return refuse(res, admission.retryAfterSeconds(12));
    res.writeHead(201, { "content-type": "application/json" });
    res.end(JSON.stringify({ slotId, expiresInMs: 10_000 }));
    return;
  }

  const job = url.pathname.match(/^\/v1\/jobs\/([0-9a-f-]{36})$/);
  if (req.method === "PUT" && job) {
    if (!admission.claim(job[1])) return refuse(res, 1); // stale or missing slot: ask again
    try {
      const document = await readBody(req, 50 * 1024 * 1024);
      const jobId = await enqueueConversion(document); // conversion runs elsewhere and calls release()
      res.writeHead(202, { "content-type": "application/json" });
      res.end(JSON.stringify({ jobId }));
    } catch (error) {
      admission.release();
      res.writeHead(400).end(String(error));
    }
    return;
  }

  res.writeHead(404).end();
}).listen(8080);

async function readBody(req: IncomingMessage, limit: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > limit) throw new Error("document too large");
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}

declare function enqueueConversion(document: Buffer): Promise<string>;
```

The client performs the handshake before every upload. It tries workers in random order, honors `Retry-After` when all of them are busy, and gives up when its own deadline would be exceeded.

```typescript
interface SlotGrant { slotId: string; expiresInMs: number }

export class ConversionClient {
  constructor(private readonly workers: readonly string[]) {}

  async submit(document: ArrayBuffer, deadlineMs = 60_000): Promise<string> {
    const giveUpAt = Date.now() + deadlineMs;

    while (Date.now() < giveUpAt) {
      let shortestWaitSeconds = Number.POSITIVE_INFINITY;

      for (const worker of shuffle(this.workers)) {
        const handshake = await fetch(`${worker}/v1/slots`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ sizeBytes: document.byteLength }),
          signal: AbortSignal.timeout(500),
        }).catch(() => undefined); // unreachable worker: try the next

        if (handshake?.status === 201) {
          const { slotId } = (await handshake.json()) as SlotGrant;
          const upload = await fetch(`${worker}/v1/jobs/${slotId}`, {
            method: "PUT",
            body: document,
            signal: AbortSignal.timeout(30_000),
          });
          if (upload.status === 202) return ((await upload.json()) as { jobId: string }).jobId;
          if (upload.status !== 503) throw new Error(`upload to ${worker} failed: ${upload.status}`);
        }

        const retryAfter = Number(handshake?.headers.get("retry-after") ?? "1");
        shortestWaitSeconds = Math.min(shortestWaitSeconds, Number.isFinite(retryAfter) ? retryAfter : 1);
      }

      const waitMs = Math.min(shortestWaitSeconds * 1_000, giveUpAt - Date.now());
      if (waitMs <= 0) break;
      await new Promise((resolve) => setTimeout(resolve, waitMs * (0.8 + Math.random() * 0.4)));
    }
    throw new Error("all conversion workers are at capacity; try again later");
  }
}

function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const client = new ConversionClient(["http://convert-1.internal:8080", "http://convert-2.internal:8080"]);
const report = await fetch("https://files.example.com/q3-report.docx");
const jobId = await client.submit(await report.arrayBuffer());
console.log(`queued conversion ${jobId}`);
```

The reservation costs one small request. In exchange, a full worker never receives a 20 MB body it cannot process, the client spreads its uploads across workers with room, and the jittered wait keeps many clients from retrying in lockstep.

## When to use

- Expensive requests, in payload size or processing cost, where a late refusal wastes a lot of work on both sides.
- Servers with hard, known concurrency limits: conversion workers, GPU inference servers, batch processors, database connection-bound services.
- Pools of equivalent workers where a client can pick another one if the first says no.
- Internal systems where you control both client and server, so cooperation can be guaranteed.
- Load balancer and orchestrator integration, through readiness endpoints that reflect real saturation.

## When to not use

- Cheap, small requests where the handshake would cost as much as the request itself. Rely on fast `503` or `429` responses instead.
- Public APIs with untrusted clients who may ignore the signal. Enforce limits server-side with [Rate Limiting](../rate-limiting/) and [Load Shedding](../load-shedding/); handshaking can be advisory at most.
- Streaming systems with continuous flow, where [Backpressure](../backpressure/) through credits or demand signals fits better than per-item negotiation.
- Latency-critical paths where one extra round trip breaks the budget.
- When work can simply be queued durably and processed later; [Queue-Based Load Leveling](../queue-based-load-leveling/) decouples rate without negotiation.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Servers refuse work cheaply, before it consumes resources | An extra round trip per unit of work |
| Clients learn quickly to wait or go elsewhere | Signals can be stale by the time work arrives |
| Protects busy servers so they can drain and recover | Requires client cooperation; rogue clients bypass it |
| Gives load balancers a meaningful readiness signal | Reservations add state that must expire correctly |
| Retry hints spread retries over time | Readiness flapping can cause traffic to oscillate between servers |

The central tension is between cooperation and enforcement. Handshaking works because both sides agree to a protocol, and it lets a server say no before the expensive part begins. But any signal can be stale, and any client can ignore it. Treat the handshake as the polite first line of defense, and keep enforcing limits on the server for when politeness fails.

## Implementation notes

- **Expire reservations.** A granted slot must time out, or a client that crashes between handshake and upload leaks capacity. Keep the TTL short, a few seconds to tens of seconds.
- **Re-check on arrival.** Even with a reservation, the server should verify capacity when the work arrives and be ready to refuse.
- **Be careful with readiness.** Readiness checks should report saturation, not failures of downstream dependencies. Otherwise one slow database takes every instance out of rotation at once.
- **Add hysteresis.** Report "not ready" at, say, 100% of capacity and "ready" again only below 75%, so instances do not flap in and out of rotation.
- **Honor `Retry-After` with jitter.** Clients that all retry at exactly the hinted second create a new spike. See [Retry](../retry/) and [Exponential Backoff with Jitter](../exponential-backoff-with-jitter/).
- **Consider `Expect: 100-continue`.** For HTTP uploads it gives a lighter handshake without a separate endpoint, though proxy and server support varies, so test the whole path.
- **Distinguish the neighbors.** [Throttling](../throttling/) limits how much a consumer may use over time; [Rate Limiting](../rate-limiting/) enforces a per-client request rate; [Backpressure](../backpressure/) propagates capacity signals continuously through a stream; [Load Shedding](../load-shedding/) drops work after it arrives. Handshaking is the explicit "may I?" before work is sent.
- **Pair it with a circuit breaker.** A [Circuit Breaker](../circuit-breaker/) on the client reacts to failures; a handshake reacts to capacity. Together they cover the server being broken and the server being merely busy.

## Known uses

- Michael Nygard's *Release It!* describes handshaking as a stability pattern and suggests health checks that load balancers consult as a practical form for HTTP services.
- HTTP's `Expect: 100-continue` mechanism, defined in RFC 9110, lets a server reject a request before the client sends its body.
- TCP and HTTP/2 build receiver-driven flow control into the protocol, with advertised windows that limit how much a sender may transmit.
- Kubernetes readiness probes remove a pod from service endpoints while it reports that it is not ready.
- Serial communication's RTS/CTS hardware handshaking pauses a sender when the receiver's buffer is full.

## Related patterns

- [Backpressure](../backpressure/): continuous, stream-oriented capacity signaling; handshaking is per-request and explicit.
- [Load Shedding](../load-shedding/): the server-side enforcement that remains necessary when clients ignore the handshake.
- [Throttling](../throttling/): limits resource use over time; a handshake asks about capacity right now.
- [Rate Limiting](../rate-limiting/): enforces a fixed request rate per client, regardless of current server load.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): the readiness endpoint is one way a server publishes its handshake signal.
- [Circuit Breaker](../circuit-breaker/): the client-side reaction to failure, complementing the server's capacity signal.
- [Queue-Based Load Leveling](../queue-based-load-leveling/): an alternative that absorbs bursts in a durable queue instead of negotiating.
- [Retry](../retry/): how clients should act on `Retry-After` hints.

## References and further reading

- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018, chapter "Stability Patterns", section "Handshaking". <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- R. Fielding, M. Nottingham, and J. Reschke (editors), "HTTP Semantics", RFC 9110, 2022, sections on `Expect`, `503 Service Unavailable`, and `Retry-After`. <https://www.rfc-editor.org/rfc/rfc9110>
- M. Nottingham and R. Fielding, "Additional HTTP Status Codes", RFC 6585, 2012, which defines `429 Too Many Requests`. <https://www.rfc-editor.org/rfc/rfc6585>
- M. Thomson and C. Benfield (editors), "HTTP/2", RFC 9113, 2022, section on flow control. <https://www.rfc-editor.org/rfc/rfc9113>
- Kubernetes documentation, "Configure Liveness, Readiness and Startup Probes". <https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/>
- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 21, "Handling Overload". <https://sre.google/sre-book/handling-overload/>
- Microsoft, "Throttling pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/throttling>
- Wikipedia, "Flow control (data)". <https://en.wikipedia.org/wiki/Flow_control_(data)>
