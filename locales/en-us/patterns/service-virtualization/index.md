---
title: Service Virtualization
slug: service-virtualization
category: testing
kind: pattern
summary: Replace a real dependency with a network-level simulation that speaks its protocol, so you can test against it when the real thing is unavailable, costly, or impossible to steer.
aliases:
  - API Simulation
  - Virtual Service
  - Over-the-wire Stub
tags:
  - integration-testing
  - test-environments
  - microservices
  - http
related:
  - test-double
  - test-stub
  - fake-object
  - consumer-driven-contracts
  - hermetic-test
  - mock-object
  - chaos-engineering
  - deployment-pipeline
---

# Service Virtualization

## Summary

Service virtualization stands up a stand-in for a real dependency that listens on a real network port and answers real protocol requests (HTTP, gRPC, messaging) with recorded or scripted responses. Your system under test cannot tell the difference without looking closely. You use it to test against dependencies that are unavailable, shared, slow, expensive per call, or impossible to push into the awkward states your tests need.

## Also known as

API simulation, virtual service, over-the-wire stub, and (in tool documentation) "HTTP mock server" or "stub server". Older enterprise literature also uses "service virtualization" for commercial products that simulate mainframes and message brokers.

## Intent

Decouple your tests and your development environment from the availability and behavior of real downstream services, while still exercising your real network code, serialization, timeouts, and error handling.

## Problem

Your order service calls three things over the network: a payment provider that charges a fee per sandbox transaction and rate-limits test accounts, a warehouse inventory system owned by another team that is up only during business hours in their shared staging environment, and a shipping-rate API whose sandbox returns the same three rates no matter what you send.

Your integration tests fail every night because staging inventory is down. Nobody can test what happens when the payment provider takes eight seconds to answer, because the sandbox always answers in 200 milliseconds. Nobody can test a `409 Conflict` from inventory, because you cannot make the other team's system return one on demand. Developers on a train cannot run the app at all.

You could replace each client with an in-process [Test Double](../test-double/). That fixes speed and determinism, but it skips the HTTP client, the JSON parsing, the retry policy, the timeout configuration, and the TLS settings: exactly the code that breaks in production. You want something in between: the real client code talking over a real socket to something you control.

## Context and forces

- **Fidelity versus control.** The real dependency is the most faithful test partner and the least controllable one. An in-process stub is the most controllable and skips the network layer entirely.
- **Environment contention.** Shared staging environments are scarce, flaky, and full of other teams' data.
- **Cost and quotas.** Some third-party sandboxes charge per call, throttle test keys, or forbid load testing.
- **Hard-to-reach states.** Timeouts, `5xx` errors, malformed payloads, slow trickling responses, and rare business states (card declined for fraud, item discontinued) are what you most need to test and what real systems least want to produce.
- **Drift.** A simulation is only as good as its last update. When the real API changes, the simulation keeps lying confidently.
- **Parallel development.** Teams often need to build against an API that does not exist yet.

## Solution

Run a process that impersonates the dependency at the protocol level. Point your system under test at it by configuration (a base URL, a hostname, a broker address), never by changing code. The virtual service matches incoming requests against a set of rules and returns scripted responses, optionally with delays, faults, or state changes.

The participants are:

- **System under test**: your service, unchanged, configured with the virtual service's address.
- **Virtual service**: a server that speaks the dependency's protocol. It holds request matchers, response templates, optional state, and a request journal.
- **Simulation definitions**: the data that describes behavior, ideally kept in version control. They come from three sources: hand-written stubs, recordings of real traffic, or generation from an API specification such as OpenAPI.
- **Control interface**: an admin API that tests use to load scenarios, set state ("this SKU is now out of stock"), inject faults, and read the journal of received requests for verification.
- **Recorder** (optional): a proxy mode that forwards traffic to the real dependency once and saves the exchanges as new simulation definitions.

The key move is that the boundary sits on the wire, not in your object graph. Everything on your side of the wire, including connection pooling, serialization, and timeout handling, runs for real.

## Structure

```mermaid
flowchart LR
    T[Test or developer] -->|load scenario, set state| A[Control API]
    T -->|drives| S[System under test]
    S -->|real HTTP| V[Virtual service]
    A --> V
    V --> M{Match request}
    M -->|matched| R[Scripted response, delay, or fault]
    M -->|no match| E[Explicit 501 and journal entry]
    V -. record mode .-> D[(Real dependency)]
    D -. saved exchanges .-> V
```

A test first tells the virtual service which scenario to play. It then exercises the system under test normally. Each outgoing request reaches the virtual service, which matches it against rules and replies. Unmatched requests get a loud, distinctive error instead of a silent default, so gaps in the simulation show up as failures rather than as confusing behavior. After the test, the journal lets you assert on what your service actually sent. In record mode, the virtual service forwards to the real dependency and captures the exchange for later replay.

## Example

This is a small but complete virtual inventory service built on Node's `http` module. It supports matching on method and path, per-scenario state, latency, fault injection, and a journal. Real tools such as WireMock or Mountebank do much more, but the shape is the same.

```typescript
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";

interface RecordedRequest { method: string; path: string; body: unknown; at: number }

interface StubRule {
  method: "GET" | "POST" | "PUT" | "DELETE";
  path: RegExp;
  respond: (match: RegExpMatchArray, body: unknown, state: Map<string, number>) => {
    status: number;
    body?: unknown;
    delayMs?: number;
    fault?: "reset"; // drop the connection without a response
  };
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : undefined;
}

export class VirtualService {
  readonly journal: RecordedRequest[] = [];
  readonly state = new Map<string, number>();
  private rules: StubRule[] = [];
  private server?: Server;

  use(rules: StubRule[]): this {
    this.rules = rules;
    return this;
  }

  async start(port = 0): Promise<string> {
    this.server = createServer(async (req, res) => {
      const body = await readJson(req);
      const path = new URL(req.url ?? "/", "http://localhost").pathname;
      this.journal.push({ method: req.method ?? "GET", path, body, at: Date.now() });

      for (const rule of this.rules) {
        const match = req.method === rule.method ? path.match(rule.path) : null;
        if (!match) continue;
        const reply = rule.respond(match, body, this.state);
        if (reply.delayMs) await new Promise((r) => setTimeout(r, reply.delayMs));
        if (reply.fault === "reset") return req.socket.destroy();
        res.writeHead(reply.status, { "content-type": "application/json" });
        return res.end(reply.body === undefined ? "" : JSON.stringify(reply.body));
      }
      // Unmatched requests fail loudly so gaps in the simulation are visible.
      res.writeHead(501, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "no stub matched", method: req.method, path }));
    });
    await new Promise<void>((resolve) => this.server!.listen(port, resolve));
    const { port: bound } = this.server.address() as AddressInfo;
    return `http://127.0.0.1:${bound}`;
  }

  async stop(): Promise<void> {
    await new Promise<void>((resolve, reject) => this.server?.close((e) => (e ? reject(e) : resolve())));
  }
}
```

A scenario is a reusable set of rules. This one models stock levels with state, so a reservation actually decrements stock and a second reservation for the last unit gets a `409`.

```typescript
export function inventoryScenario(): StubRule[] {
  return [
    {
      method: "GET",
      path: /^\/v2\/stock\/([A-Z0-9-]+)$/,
      respond: ([, sku], _body, state) =>
        state.has(sku) ? { status: 200, body: { sku, available: state.get(sku) } } : { status: 404 },
    },
    {
      method: "POST",
      path: /^\/v2\/reservations$/,
      respond: (_m, body, state) => {
        const { sku, quantity } = body as { sku: string; quantity: number };
        const available = state.get(sku) ?? 0;
        if (quantity > available) return { status: 409, body: { code: "INSUFFICIENT_STOCK", available } };
        state.set(sku, available - quantity);
        return { status: 201, body: { reservationId: `res-${sku}-${available}`, sku, quantity } };
      },
    },
  ];
}

export function slowInventoryScenario(delayMs: number): StubRule[] {
  return inventoryScenario().map((rule) => ({
    ...rule,
    respond: (m, b, s) => ({ ...rule.respond(m, b, s), delayMs }),
  }));
}
```

The test drives the real `InventoryClient`, with its real `fetch` call and real timeout, against the virtual service.

```typescript
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";

class InventoryUnavailableError extends Error {}

class InventoryClient {
  constructor(private readonly baseUrl: string, private readonly timeoutMs = 1_000) {}

  async reserve(sku: string, quantity: number): Promise<{ reservationId: string } | { outOfStock: true }> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/v2/reservations`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sku, quantity }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (cause) {
      throw new InventoryUnavailableError("inventory did not answer", { cause });
    }
    if (response.status === 409) return { outOfStock: true };
    if (!response.ok) throw new InventoryUnavailableError(`inventory returned ${response.status}`);
    return (await response.json()) as { reservationId: string };
  }
}

const inventory = new VirtualService();
let baseUrl = "";

before(async () => { baseUrl = await inventory.start(); });
after(async () => { await inventory.stop(); });
beforeEach(() => {
  inventory.journal.length = 0;
  inventory.state.clear();
  inventory.state.set("LAMP-042", 1);
  inventory.use(inventoryScenario());
});

test("second reservation for the last unit reports out of stock", async () => {
  const client = new InventoryClient(baseUrl);
  assert.ok("reservationId" in (await client.reserve("LAMP-042", 1)));
  assert.deepEqual(await client.reserve("LAMP-042", 1), { outOfStock: true });
  assert.equal(inventory.journal.length, 2);
});

test("a slow inventory system surfaces as InventoryUnavailableError", async () => {
  inventory.use(slowInventoryScenario(1_500));
  const client = new InventoryClient(baseUrl, 300);
  await assert.rejects(client.reserve("LAMP-042", 1), InventoryUnavailableError);
});
```

The second test is the one you cannot write against a real staging system: it proves that the client's timeout really fires over a real socket. An in-process stub of `InventoryClient` would never exercise that code.

## When to use

- A dependency is owned by another team or a third party and is often unavailable, shared, or slow to reset in test environments.
- Calls to the real dependency cost money, hit quotas, or have side effects you cannot undo (sending email, charging cards, filing shipments).
- You need to test timeouts, connection resets, `5xx` responses, malformed payloads, or rare business states on demand.
- You want developers to run the full service locally or offline without a dozen other services.
- You are building against an API that is specified but not yet implemented.
- You run performance tests and need a dependency that responds with predictable latency, or that will not fall over under your load.

## When to not use

- For unit tests of your own logic. An in-process [Test Stub](../test-stub/) or [Fake Object](../fake-object/) is faster, simpler, and has no ports to manage.
- As your only check that you and the provider agree. A simulation encodes your assumptions; use [Consumer-Driven Contracts](../consumer-driven-contracts/) or a periodic run against the real thing to catch drift.
- When the real dependency is cheap, fast, and easy to run in a container (a database, a cache, a broker). Run the real thing; simulating PostgreSQL is a losing game.
- When the dependency's behavior is complex and stateful enough that the simulation would become a second implementation of it that you must maintain.
- When nobody will own updating the simulations as the real API evolves.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Exercises your real network, serialization, and timeout code | Simulations drift from the real API and can give false confidence |
| Makes failures and rare states reproducible on demand | Another process, port, and set of definitions to run and maintain |
| Removes dependence on shared, flaky environments | Stateful behavior is easy to get subtly wrong |
| Avoids per-call costs, quotas, and irreversible side effects | Recorded traffic can capture secrets or personal data |
| Lets teams build against APIs that do not exist yet | Slower than in-process doubles, so less suited to large unit suites |

The central tension is fidelity against maintenance. A thin simulation with a handful of canned responses is cheap and stays roughly correct; a rich, stateful simulation lets you test more but becomes software you have to keep in sync with someone else's system. Keep simulations as thin as the tests need, generate them from the provider's specification or recordings where you can, and pair them with contract tests so drift becomes a failing build rather than a production incident.

## Implementation notes

- **Fail loudly on unmatched requests.** Return a distinctive status such as `501` with the request details, and fail the test. A permissive default (`200` with an empty body) hides bugs.
- **Keep definitions in version control** next to the tests that use them, and review changes to them like code.
- **Scrub recordings.** Recorded traffic often contains tokens, card numbers, and personal data. Redact before committing, and never record against production with real customer accounts.
- **Re-record or re-verify on a schedule.** A nightly job that replays requests against the real sandbox and diffs the responses catches drift early.
- **Isolate per test.** Reset state and journal between tests, or start one virtual service per test file on a random port (`listen(0)`), so tests can run in parallel. This is how you keep suites [hermetic](../hermetic-test/).
- **Verify sparingly.** The journal lets you assert on outgoing calls, which is useful for "we never charged twice" checks. Asserting on every header couples tests to incidental details, the same trap as overusing a [Mock Object](../mock-object/).
- **Simulate faults deliberately.** Latency, resets, and partial responses are cheap to add and test the resilience code (timeouts, [Circuit Breaker](../circuit-breaker/), [Retry](../retry/)) that otherwise only runs during incidents. Running similar faults against production is [Chaos Engineering](../chaos-engineering/), a different and riskier activity with a different goal.
- **Mind the distinction from test doubles.** Gerard Meszaros's [Test Double](../test-double/) vocabulary (stub, fake, mock, spy) describes roles; a virtual service plays those roles over the network instead of inside the process. A virtual service that only returns canned data is an out-of-process stub; one with stateful behavior is an out-of-process fake.

## Known uses

- WireMock, originally a Java library, runs as a standalone HTTP simulation server with request matching, templating, stateful scenarios, fault injection, and record-and-playback.
- Mountebank provides "imposters" for HTTP, HTTPS, TCP, and SMTP, configured through a REST API.
- Hoverfly is a proxy-based simulation tool written in Go with capture and simulate modes.
- Mock Service Worker intercepts requests in browsers and Node.js; it virtualizes at the request-interception level rather than on a separate port.
- Commercial products from vendors such as Broadcom (formerly CA Technologies), Parasoft, and Tricentis brought the term "service virtualization" into enterprise testing, especially for mainframe and messaging dependencies.

## Related patterns

- [Test Double](../test-double/): the general idea; service virtualization is a test double that lives on the far side of a network connection.
- [Test Stub](../test-stub/): the in-process equivalent of a virtual service that returns canned responses.
- [Fake Object](../fake-object/): the in-process equivalent of a stateful virtual service.
- [Mock Object](../mock-object/): verifies interactions; a virtual service's journal offers similar verification after the fact.
- [Consumer-Driven Contracts](../consumer-driven-contracts/): keeps simulations honest by checking the provider against the consumer's expectations.
- [Hermetic Test](../hermetic-test/): virtual services are a common way to make tests hermetic without giving up real network code.
- [Chaos Engineering](../chaos-engineering/): injects faults into real production systems, while service virtualization injects them into a controlled test.
- [Deployment Pipeline](../deployment-pipeline/): virtual services let early pipeline stages run integration tests without shared environments.

## References and further reading

- Wikipedia, "Service virtualization". <https://en.wikipedia.org/wiki/Service_virtualization>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. The source of the test double vocabulary. <http://xunitpatterns.com/>
- Martin Fowler, "TestDouble", martinfowler.com, 2006. <https://martinfowler.com/bliki/TestDouble.html>
- Martin Fowler, "SelfInitializingFake", martinfowler.com, 2009. Describes the record-then-replay approach. <https://martinfowler.com/bliki/SelfInitializingFake.html>
- Toby Clemson, "Testing Strategies in a Microservice Architecture", martinfowler.com, 2014. <https://martinfowler.com/articles/microservice-testing/>
- Ian Robinson, "Consumer-Driven Contracts: A Service Evolution Pattern", martinfowler.com, 2006. <https://martinfowler.com/articles/consumerDrivenContracts.html>
- Jez Humble and David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. Discusses test doubles for external systems in acceptance testing.
- WireMock documentation. <https://wiremock.org/docs/>
- Mock Service Worker documentation. <https://mswjs.io/>
