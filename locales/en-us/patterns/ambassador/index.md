---
title: Ambassador
slug: ambassador
category: cloud
kind: pattern
summary: Run a helper process beside your service that proxies its outbound calls to a remote dependency, handling connection details such as retries, timeouts, routing, and credentials so the application does not have to.
aliases:
  - Ambassador container
  - Outbound proxy sidecar
tags:
  - containers
  - distributed-systems
  - networking
  - kubernetes
related:
  - sidecar
  - adapter-container
  - service-mesh
  - proxy
  - retry
  - circuit-breaker
  - api-gateway
  - anti-corruption-layer
---

# Ambassador

## Summary

An ambassador is a helper process, usually a second container deployed next to your service, that stands between the service and a remote dependency. The service talks to the ambassador on `localhost` as if the dependency were local, and the ambassador takes care of the messy parts of the conversation: finding the right endpoint, retrying, timing out, attaching credentials, and recording what happened. It is a specialized [Sidecar](../sidecar/) whose only job is outbound connectivity.

## Also known as

Ambassador container, outbound proxy sidecar. Brendan Burns and David Oppenheimer named it in their 2016 paper on container design patterns, alongside the sidecar and the [Adapter Container](../adapter-container/).

## Intent

Move client-side connectivity concerns out of the application and into a separate, independently deployable process that represents the remote service locally, so that the application stays simple and the connectivity logic can be shared, upgraded, and configured without touching application code.

## Problem

Picture an order service written in TypeScript five years ago, and a newer fulfillment service written in Go. Both call the same inventory service. The inventory team has just moved to a sharded, multi-region deployment: reads should go to the nearest replica, every request needs a short-lived bearer token from a file the platform rotates every hour, and calls must carry a W3C trace header so the operations team can follow a request end to end.

Each calling team now has a backlog item. The TypeScript team writes token rotation, retry logic, and failover in Node.js. The Go team writes the same thing in Go. A third team, maintaining a legacy Java batch job that also reads inventory, cannot ship a change for months. Six weeks later the inventory team changes its retry guidance, and the three implementations drift further apart. When an incident happens, nobody is sure which client retried what, because each logs differently.

The connectivity logic is real work, and it belongs to the relationship with the inventory service, not to any one caller's business domain. Duplicating it in every language is expensive, inconsistent, and slow to change.

## Context and forces

- **Connectivity logic is generic but subtle.** Retries, [timeouts](../timeout/), [circuit breakers](../circuit-breaker/), endpoint discovery, and credential refresh are easy to get wrong and tedious to rewrite.
- **Services are polyglot.** A shared library only helps callers written in the language it targets.
- **Some code cannot change.** Legacy or third-party applications may be impossible to modify, yet they still need the new behavior.
- **Ownership is split.** The team that owns a dependency often knows best how to call it, but does not own the callers' code.
- **Every hop costs.** An extra process adds latency, memory, and another thing to deploy and monitor.
- **Locality matters.** A helper that runs on the same host as the caller adds microseconds over the [loopback](https://en.wikipedia.org/wiki/Loopback) interface; a shared, remote proxy adds a network round trip and a shared point of failure.

## Solution

Deploy a small proxy process next to each instance of the client application, in the same failure and scheduling unit. In [Kubernetes](https://en.wikipedia.org/wiki/Kubernetes) this is a second container in the same pod; on virtual machines it is a second process or daemon on the same host. The containers share a network namespace, so the application reaches the ambassador at `127.0.0.1` and never sees the real topology.

The participants are:

- **Client application**: your service. It makes plain, unauthenticated calls to a local address and handles business-level outcomes.
- **Ambassador**: a local [proxy server](https://en.wikipedia.org/wiki/Proxy_server) that owns how the remote service is reached. It applies routing, retries, timeouts, authentication, and telemetry.
- **Remote service**: the dependency, which may be a sharded database, a third-party API, or another team's service.
- **Configuration source**: environment variables, mounted files, or a control plane that tells the ambassador where upstreams live and how to treat them.

The key move is that the ambassador represents the remote service *to* the client. It is client-side and per-instance, which separates it from an [API Gateway](../api-gateway/), a shared entry point that represents a group of services to external clients. It is also distinct from the object-level [Proxy](../proxy/): an ambassador lives in its own process, so it can be written in a different language, deployed on its own schedule, and reused by any application regardless of its stack.

## Structure

```mermaid
flowchart LR
    subgraph Pod["Pod or host (shared network namespace)"]
        App["Order service"] -- "HTTP to 127.0.0.1:9000" --> Amb["Inventory ambassador"]
    end
    Cfg[("Config and rotated token")] -.-> Amb
    Amb -- "TLS, auth, retries, trace headers" --> R1["Inventory replica, region A"]
    Amb -. "failover" .-> R2["Inventory replica, region B"]
```

The order service sends a plain HTTP request to the ambassador's local port. The ambassador reads its configuration and the current credential, picks an upstream, forwards the request with authentication and tracing headers, and retries on a different replica if the first one fails in a retryable way. The order service gets back either the upstream response or a clear `503` when every attempt has failed. Because the ambassador shares the pod's lifecycle, it scales up and down with the application automatically.

## Example

The ambassador below is a small Node.js proxy for the inventory service. It reads a rotated token from disk on each request, retries only idempotent methods, uses a per-attempt timeout, spreads retries across replicas with jittered backoff, and adds a `traceparent` header if the caller did not send one.

```typescript
// inventory-ambassador.ts: runs as a second container in the order service's pod.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";

const config = {
  listenPort: Number(process.env.LISTEN_PORT ?? 9000),
  upstreams: (process.env.UPSTREAMS ?? "https://inventory-a.internal.example.com").split(","),
  attemptTimeoutMs: Number(process.env.ATTEMPT_TIMEOUT_MS ?? 800),
  maxAttempts: Number(process.env.MAX_ATTEMPTS ?? 3),
  tokenPath: process.env.TOKEN_PATH ?? "/var/run/secrets/inventory/token",
};

const IDEMPOTENT_METHODS = new Set(["GET", "HEAD", "PUT", "DELETE", "OPTIONS"]);
const RETRYABLE_STATUS = new Set([502, 503, 504]);
const STRIP_REQUEST = new Set(["connection", "keep-alive", "transfer-encoding", "upgrade", "te", "trailer", "host", "content-length"]);
const STRIP_RESPONSE = new Set([...STRIP_REQUEST, "content-encoding"]); // fetch already decoded the body

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function readBody(req: IncomingMessage): Promise<Uint8Array<ArrayBuffer> | undefined> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return chunks.length > 0 ? new Uint8Array(Buffer.concat(chunks)) : undefined;
}

function upstreamHeaders(req: IncomingMessage, token: string): Headers {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === undefined || STRIP_REQUEST.has(name)) continue;
    headers.set(name, Array.isArray(value) ? value.join(", ") : value);
  }
  headers.set("authorization", `Bearer ${token}`);
  if (!headers.has("traceparent")) {
    headers.set("traceparent", `00-${randomBytes(16).toString("hex")}-${randomBytes(8).toString("hex")}-01`);
  }
  return headers;
}

async function forward(req: IncomingMessage, body: Uint8Array<ArrayBuffer> | undefined): Promise<Response> {
  const method = req.method ?? "GET";
  const attempts = IDEMPOTENT_METHODS.has(method) ? config.maxAttempts : 1;
  const token = (await readFile(config.tokenPath, "utf-8")).trim(); // picks up rotation
  let lastError: unknown = new Error("no attempt made");

  for (let attempt = 0; attempt < attempts; attempt++) {
    const upstream = config.upstreams[attempt % config.upstreams.length]!;
    try {
      const response = await fetch(new URL(req.url ?? "/", upstream), {
        method,
        headers: upstreamHeaders(req, token),
        body,
        signal: AbortSignal.timeout(config.attemptTimeoutMs),
      });
      if (!RETRYABLE_STATUS.has(response.status) || attempt === attempts - 1) return response;
      await response.body?.cancel();
      lastError = new Error(`${upstream} answered ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    if (attempt < attempts - 1) await sleep(Math.random() * 100 * 2 ** attempt); // full jitter
  }
  throw lastError;
}

async function relay(res: ServerResponse, upstream: Response): Promise<void> {
  const headers: Record<string, string> = {};
  upstream.headers.forEach((value, name) => {
    if (!STRIP_RESPONSE.has(name)) headers[name] = value;
  });
  res.writeHead(upstream.status, headers);
  res.end(Buffer.from(await upstream.arrayBuffer()));
}

createServer(async (req, res) => {
  const started = performance.now();
  try {
    const response = await forward(req, await readBody(req));
    await relay(res, response);
    console.log(JSON.stringify({ method: req.method, path: req.url, status: response.status, ms: Math.round(performance.now() - started) }));
  } catch (error) {
    console.error(JSON.stringify({ method: req.method, path: req.url, error: String(error) }));
    res.writeHead(503, { "content-type": "application/problem+json", "retry-after": "2" });
    res.end(JSON.stringify({ title: "Inventory service unavailable", status: 503 }));
  }
}).listen(config.listenPort, "127.0.0.1"); // never reachable from outside the pod
```

The application code is now pleasantly boring. It knows one local URL and the business meaning of the responses. Reservations are keyed by order ID with `PUT`, so the ambassador's retries are safe (see [Idempotency Key](../idempotency-key/)).

```typescript
// inventory-client.ts, inside the order service
const INVENTORY_URL = process.env.INVENTORY_URL ?? "http://127.0.0.1:9000";

export type ReservationResult = "reserved" | "insufficient-stock";

export async function reserveStock(orderId: string, sku: string, quantity: number): Promise<ReservationResult> {
  const response = await fetch(`${INVENTORY_URL}/v1/reservations/${encodeURIComponent(orderId)}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ sku, quantity }),
  });
  if (response.status === 409) return "insufficient-stock";
  if (!response.ok) throw new Error(`Inventory reservation failed with ${response.status}`);
  return "reserved";
}

const result = await reserveStock("ord_7Q2K", "SKU-1042", 3);
console.log(`Order ord_7Q2K: ${result}`);
```

On the infrastructure side, the pod specification lists two containers: the order service image and the ambassador image. The ambassador gets the upstream list from environment variables and the token from a mounted secret volume that the platform refreshes. The order service gets `INVENTORY_URL=http://127.0.0.1:9000` and nothing else about inventory.

## When to use

- Several services, possibly in different languages, need the same non-trivial client behavior toward one dependency.
- You must add retries, timeouts, TLS, or authentication to a legacy or third-party application you cannot modify.
- The team that owns a dependency wants to ship and update the client-side logic for it independently of its callers.
- Connection details (shard maps, regional endpoints, failover order) change more often than the application does.
- You want uniform telemetry for one kind of outbound traffic regardless of which service generated it.

## When to not use

- Latency is so tight that even a loopback hop and an extra copy of the payload matter, as in some trading or real-time control paths.
- Only one service in one language calls the dependency; a well-tested client library is simpler to build, test, and debug.
- The client needs rich, typed interaction with the dependency (streaming cursors, transactions, driver-specific features) that a generic proxy would flatten.
- You already run a [Service Mesh](../service-mesh/) whose data-plane proxies provide the same retries, mutual TLS, and telemetry for all traffic. A hand-written ambassador would duplicate it.
- The application must make fine-grained decisions based on failure details that a proxy would hide behind a generic `503`.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Connectivity logic is written once and reused across languages | Extra latency and an extra copy of every request and response |
| Legacy applications gain resilience and security without code changes | Another process per instance consumes memory and CPU |
| Dependency owners can ship client behavior independently | Two components to version, deploy, monitor, and debug together |
| The application code stays focused on business outcomes | Retries in the ambassador can stack with retries in the app or upstream |
| Uniform logging, metrics, and tracing for outbound calls | Error detail is easy to lose at the proxy boundary |

The central tension is between separation and transparency. Pulling connectivity into a separate process makes it reusable and independently deployable, and it also hides it: the application no longer sees which replica answered, how many attempts were made, or why a call failed. Keep that tension in check by having the ambassador emit precise telemetry, return meaningful status codes and headers, and document its retry policy so application developers do not add their own on top.

## Implementation notes

- **Bind to loopback only.** An ambassador listening on `0.0.0.0` lets other workloads use its credentials. Bind to `127.0.0.1` or a Unix domain socket.
- **Retry only what is safe.** Retry idempotent methods and requests that carry an idempotency key. Count total attempts across layers so that app, ambassador, and gateway retries do not multiply into a [Retry Storm](../retry-storm/).
- **Respect deadlines.** If the caller sends a deadline or timeout header, the ambassador should spend at most that budget across all attempts (see [Deadline Propagation](../deadline-propagation/)).
- **Coordinate startup and shutdown.** The application may start sending requests before the ambassador listens. Use native sidecar ordering where the platform offers it, or have the app retry its first connection briefly. On shutdown, the ambassador should drain after the app stops.
- **Prefer off-the-shelf proxies.** Envoy, HAProxy, and NGINX can be configured as ambassadors and are faster than anything you will write. Write your own only when the logic is specific, such as custom shard routing.
- **Test it as a unit.** Run the ambassador against a stub upstream that fails on demand and assert on attempts, timeouts, and headers, independently of the application.

## Known uses

- Burns and Oppenheimer describe a twemproxy ambassador: the application talks to what it believes is a single memcache on `localhost`, while twemproxy shards the requests across many memcache instances. Burns's book adds ambassadors for service brokering and for splitting requests between production and experimental versions of a service.
- Envoy is frequently deployed as a per-pod outbound proxy; service meshes such as Istio automate that deployment for every pod, generalizing the ambassador into mesh-wide infrastructure.
- Dapr runs a sidecar that applications call on `localhost` to reach state stores, pub/sub brokers, and other services through a uniform API.
- Cloud SQL Auth Proxy runs beside an application and handles authentication and encrypted connections to managed databases on Google Cloud.

## Related patterns

- [Sidecar](../sidecar/): the general pattern of a helper process sharing a lifecycle with the application; an ambassador is a sidecar specialized for outbound calls.
- [Adapter Container](../adapter-container/): the mirror image. An ambassador presents the outside world to the app; an adapter presents the app to the outside world in a standard shape.
- [Service Mesh](../service-mesh/): ambassadors for every service, configured from a central control plane.
- [Proxy](../proxy/): the object-level ancestor, a stand-in that controls access to another object within one process.
- [API Gateway](../api-gateway/): a shared, server-side entry point for inbound traffic, where an ambassador is a per-client helper for outbound traffic.
- [Retry](../retry/) and [Circuit Breaker](../circuit-breaker/): typical policies that an ambassador applies on the application's behalf.
- [Anti-Corruption Layer](../anti-corruption-layer/): translates a foreign model at the semantic level; an ambassador handles transport and connectivity, and can host a thin translation when needed.

## References and further reading

- Brendan Burns and David Oppenheimer, "Design patterns for container-based distributed systems", 8th USENIX Workshop on Hot Topics in Cloud Computing (HotCloud 16), 2016. <https://www.usenix.org/conference/hotcloud16/workshop-program/presentation/burns>
- Brendan Burns, *Designing Distributed Systems: Patterns and Paradigms for Scalable, Reliable Services*, O'Reilly Media, 2018, chapter 3, "Ambassadors".
- Microsoft, "Ambassador pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/ambassador>
- Brendan Burns, "The Distributed System ToolKit: Patterns for Composite Containers", Kubernetes blog, 2015. <https://kubernetes.io/blog/2015/06/the-distributed-system-toolkit-patterns/>
- Kubernetes documentation, "Sidecar Containers". <https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/>
- Envoy documentation, "What is Envoy". <https://www.envoyproxy.io/docs/envoy/latest/intro/what_is_envoy>
- Chris Richardson, "Pattern: Sidecar", microservices.io. <https://microservices.io/patterns/deployment/sidecar.html>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
