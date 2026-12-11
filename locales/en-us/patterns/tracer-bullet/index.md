---
title: Tracer Bullet
slug: tracer-bullet
category: organizational
kind: pattern
summary: Build a thin, production-quality path through every layer of the system first, see where it lands, and adjust your aim by growing that real code.
aliases:
  - Tracer Code
  - Tracer Bullet Development
tags:
  - agile
  - incremental-delivery
  - architecture
  - risk-reduction
related:
  - walking-skeleton
  - spike
  - minimum-viable-product
  - vertical-slice-architecture
  - continuous-integration
  - big-design-up-front
  - you-arent-gonna-need-it
---

# Tracer Bullet

## Summary

A tracer bullet is a thin piece of real, production-quality code that runs end to end through every layer of a new system: user interface, API, domain logic, storage, and the external integrations. It does very little, but it does it for real, so you can see immediately whether the architecture hits the target. You then keep the code and thicken it, feature by feature, instead of throwing it away.

## Also known as

Tracer code, tracer bullet development. Andrew Hunt and David Thomas introduced the term in *The Pragmatic Programmer*. The idea overlaps heavily with Alistair Cockburn's [Walking Skeleton](../walking-skeleton/); the differences are covered below.

## Intent

Get fast, concrete feedback on whether the pieces of a new system fit together and whether the result is what users want, by building one narrow but genuine path through the whole system before building any layer in depth.

## Problem

Your team is starting a shipment-tracking feature for an online store. Customers should be able to open an order page and see where their parcel is. The work touches a React page, a new REST endpoint, an orders database, a carrier's tracking API, a message queue for status updates, and a deployment to a new cluster.

The natural plan is to divide the work by layer. One person designs the full database schema, another writes a complete carrier client that covers every endpoint the carrier offers, a third builds the UI with mocked data. After six weeks you integrate. That is when you discover the carrier returns timestamps without time zones, the queue delivers updates out of order, the UI expects a field the API never provides, and the cluster's network policy blocks outbound calls to the carrier. Each layer was finished; the system does not work. Worse, nobody showed a customer anything for six weeks, so you also do not know whether "where is my parcel" was even the right question.

The core difficulty is that you are firing in the dark. Requirements are vague, the technologies are new to the team, and the interactions between components are where the real risk lives. Specifying everything up front does not remove that uncertainty; it only delays the moment you discover it.

## Context and forces

- **Integration risk is the biggest unknown.** Individual components are usually understood. How they behave together, under real network conditions, with real data formats, is not.
- **Requirements are fuzzy.** Users often cannot say what they want until they see something running.
- **Throwaway work is expensive.** Prototypes teach you things, then get discarded. If the learning could live in code you keep, you save the rework.
- **Stakeholders want visible progress.** A running end-to-end path is far more convincing than a finished schema.
- **Thin code can still be good code.** Production quality means tests, error handling, and logging, not completeness. You want all of the former and almost none of the latter at first.
- **The first path will be wrong in places.** The approach only works if the team accepts adjusting aim as normal, not as failure.

## Solution

Hunt and Thomas borrow the image from gunnery. Tracer rounds are loaded among ordinary ammunition and glow as they fly, so a gunner sees where shots actually land and corrects in real time, instead of calculating everything beforehand (see [tracer ammunition](https://en.wikipedia.org/wiki/Tracer_ammunition)). In software, the tracer is the first piece of code that connects every major component, using the real technologies and the real deployment target.

Build that path with these rules:

- **Touch every layer.** The tracer goes from the user's click to the database and the external service and back. Skipping a layer defeats the purpose, because that layer is where the surprise is waiting.
- **Keep it lean, not fake.** Implement one scenario with one happy path, minimal fields, and simple algorithms. Hard-code what you must, but put the hard-coding behind the real interfaces.
- **Write it to production standards.** Tests, error handling, structured logging, and a real build pipeline. This code is the skeleton you will grow, not a sketch.
- **Show it and measure it.** Demo the path to users, watch it in a real environment, and collect what you learn.
- **Adjust and thicken.** Change the parts that missed. Then add the next feature by extending the path, never by building a parallel one.

The participants are:

- **The tracer path**: the minimal end-to-end slice through all components.
- **Component boundaries**: the interfaces between layers, which the tracer exercises and which stay in place as the implementations grow.
- **The feedback loop**: demos, automated end-to-end tests, and production telemetry that tell you where the shot landed.
- **The team**: they choose what the next round should hit, based on what the last one revealed.

### How it differs from its neighbors

A [Spike](../spike/) is research code written to answer one question and then thrown away. A tracer bullet is kept. A [Walking Skeleton](../walking-skeleton/) is the first tracer bullet seen through an architecture and deployment lens: Cockburn emphasizes a tiny end-to-end function plus the build and deploy machinery around it. Tracer bullet development is the ongoing habit of growing the system along such paths and correcting aim after each one. A [Minimum Viable Product](../minimum-viable-product/) tests a business hypothesis with customers and may involve no code at all; a tracer bullet tests a technical and functional hypothesis and always involves real code. Finally, *The Pragmatic Programmer* itself warns against confusing tracer code with prototyping: a prototype explores one aspect of a system and is disposable, while tracer code is a real, if incomplete, part of the final product.

## Structure

```mermaid
flowchart LR
    UI[Order page] --> API[GET /orders/:id/tracking]
    API --> SVC[TrackingService]
    SVC --> DB[(Orders table)]
    SVC --> CARRIER[Carrier API adapter]
    CARRIER --> EXT[Carrier sandbox]
    TEST[End-to-end test] -. fires through .-> UI
    SVC -. logs and metrics .-> OBS[Observability]
```

The end-to-end test fires a request through the order page and the endpoint, which reads one order from the real database and asks the carrier sandbox for a status. Every arrow is a real call over the real transport. Behind each box sits the thinnest implementation that works: one carrier, one status field, no caching. Logs and metrics show where it hits and where it misses, and the next iteration thickens whichever box proved weakest.

## Example

This TypeScript tracer delivers shipment tracking for one carrier, end to end, using Node's built-in HTTP server and `fetch`. The interfaces are the ones the team expects to keep; the implementations are deliberately thin.

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

// Domain types: start with the fields the first screen needs, nothing more.
export interface TrackingStatus {
  orderId: string;
  carrier: "acme-parcel";
  state: "label-created" | "in-transit" | "delivered" | "unknown";
  lastUpdatedAt: string; // ISO 8601, always UTC
}

export interface OrderRepository {
  findTrackingNumber(orderId: string): Promise<string | undefined>;
}

export interface CarrierClient {
  fetchStatus(trackingNumber: string): Promise<Omit<TrackingStatus, "orderId">>;
}

// Thin but real: talks to the actual database through a pooled client.
export class PgOrderRepository implements OrderRepository {
  constructor(private readonly db: { query(sql: string, args: unknown[]): Promise<{ rows: any[] }> }) {}

  async findTrackingNumber(orderId: string): Promise<string | undefined> {
    const { rows } = await this.db.query(
      "select tracking_number from orders where id = $1",
      [orderId],
    );
    return rows[0]?.tracking_number ?? undefined;
  }
}

// Thin but real: one carrier, one endpoint, explicit time zone handling.
export class AcmeParcelClient implements CarrierClient {
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {}

  async fetchStatus(trackingNumber: string): Promise<Omit<TrackingStatus, "orderId">> {
    const response = await fetch(`${this.baseUrl}/v2/shipments/${encodeURIComponent(trackingNumber)}`, {
      headers: { authorization: `Bearer ${this.apiKey}` },
      signal: AbortSignal.timeout(3_000),
    });
    if (!response.ok) throw new Error(`carrier responded ${response.status}`);
    const body = (await response.json()) as { status: string; updated: string; tz_offset: string };
    return {
      carrier: "acme-parcel",
      state: mapAcmeState(body.status),
      // The tracer revealed that the carrier sends local time plus a separate offset.
      lastUpdatedAt: new Date(`${body.updated}${body.tz_offset}`).toISOString(),
    };
  }
}

function mapAcmeState(raw: string): TrackingStatus["state"] {
  switch (raw) {
    case "LBL": return "label-created";
    case "TRN": return "in-transit";
    case "DLV": return "delivered";
    default: return "unknown";
  }
}

export class TrackingService {
  constructor(private readonly orders: OrderRepository, private readonly carrier: CarrierClient) {}

  async statusFor(orderId: string): Promise<TrackingStatus | undefined> {
    const trackingNumber = await this.orders.findTrackingNumber(orderId);
    if (!trackingNumber) return undefined;
    const status = await this.carrier.fetchStatus(trackingNumber);
    return { orderId, ...status };
  }
}

export function trackingHandler(service: TrackingService) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const match = /^\/orders\/([\w-]+)\/tracking$/.exec(req.url ?? "");
    if (req.method !== "GET" || !match) {
      res.writeHead(404).end();
      return;
    }
    try {
      const status = await service.statusFor(match[1]);
      if (!status) {
        res.writeHead(404, { "content-type": "application/json" }).end('{"error":"no shipment"}');
        return;
      }
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(status));
    } catch (error) {
      console.error(JSON.stringify({ event: "tracking.failed", orderId: match[1], error: String(error) }));
      res.writeHead(502, { "content-type": "application/json" }).end('{"error":"carrier unavailable"}');
    }
  };
}
```

The wiring and the end-to-end test are part of the tracer too. The test runs in the pipeline against a seeded database and the carrier's sandbox, so every commit fires the bullet again.

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

test("an order with a shipment shows its tracking status end to end", async () => {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  await pool.query(
    "insert into orders (id, tracking_number) values ($1, $2) on conflict (id) do nothing",
    ["ord-1001", process.env.SANDBOX_TRACKING_NUMBER],
  );

  const service = new TrackingService(
    new PgOrderRepository(pool),
    new AcmeParcelClient(process.env.CARRIER_SANDBOX_URL!, process.env.CARRIER_API_KEY!),
  );
  const server = createServer(trackingHandler(service)).listen(0);
  const { port } = server.address() as { port: number };

  try {
    const response = await fetch(`http://localhost:${port}/orders/ord-1001/tracking`);
    assert.equal(response.status, 200);
    const body = (await response.json()) as TrackingStatus;
    assert.equal(body.orderId, "ord-1001");
    assert.match(body.lastUpdatedAt, /Z$/);
  } finally {
    server.close();
    await pool.end();
  }
});
```

Notice what the tracer leaves out: a second carrier, caching, push updates over the queue, retries, and pagination. Each of those becomes a later round, added to this path. Notice also what it already caught: the time zone quirk in the carrier's payload, which a mocked client would have hidden until integration week.

## When to use

- You are building something new where the requirements are vague and users need to see it running before they can react.
- The system spans several technologies or teams, and the riskiest part is how the pieces connect.
- You are adopting an unfamiliar framework, platform, or third-party API and want to find its sharp edges inside real code.
- Stakeholders need early, honest evidence of progress rather than percentage-complete reports per layer.
- You want the build, test, and deployment pipeline to exist from the first week instead of the last.

## When to not use

- You need to answer one narrow technical question, such as whether a library can parse a format. Write a [Spike](../spike/) and throw it away.
- The architecture is well trodden and the team has built the same kind of system many times. A tracer adds little that the team does not already know.
- You are exploring look and feel or a business idea with users and do not intend to keep the code. A paper prototype or a [Minimum Viable Product](../minimum-viable-product/) experiment is cheaper.
- An external constraint, such as a regulator, forces a fully specified design before any code is written. You can still build tracers inside that design, but they will not shape it.
- The team cannot resist treating the tracer as "done". If a thin path will be shipped as the final product with no time to thicken it, you are building technical debt, not a tracer.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Surfaces integration problems in days instead of months | Early code is shaped by guesses that may need painful revision |
| Users see and react to something real early | A visible demo can be mistaken for a nearly finished product |
| Learning lives in code you keep, so less work is discarded | Requires production standards from day one, which feels slower at first |
| Pipeline, deployment, and observability exist from the start | Hard to divide among specialists who prefer to own one layer |
| Each feature extends a working path, so the system is always integrated | The first path's interfaces can harden too early if the team stops questioning them |

The central tension is between keeping code and staying flexible. Because you keep the tracer, its early decisions carry weight, yet those decisions were made with the least information you will ever have. The practice resolves this by keeping the tracer thin enough that changing it is cheap, and by treating every round as a chance to correct aim. Teams get into trouble at both extremes: they either polish the first path into a rigid frame that later features must contort around, or they treat it like a throwaway prototype and never bring it up to production standards.

## Implementation notes

- **Choose the riskiest path first.** The first tracer should cross the integration you are least sure about, not the one that demos best.
- **Use real infrastructure.** Deploy the tracer to an environment that resembles production. Many integration surprises are network policies, secrets, and certificates.
- **Hard-code behind interfaces.** If you need a fixed exchange rate or a single carrier, put that inside an implementation of the real interface so replacing it later touches one class.
- **Keep an end-to-end test.** The test that proves the tracer works becomes the regression test for the whole path, and it runs in [Continuous Integration](../continuous-integration/).
- **Grow vertically.** Organize later work as further end-to-end slices; [Vertical Slice Architecture](../vertical-slice-architecture/) is a natural code structure for this.
- **Resist speculative layers.** Do not add a caching tier or plugin system to the tracer "because we will need it". That is the opposite of the idea; see [You Aren't Gonna Need It](../you-arent-gonna-need-it/).

## Related patterns

- [Walking Skeleton](../walking-skeleton/): the first tracer, with special attention to build and deployment; the two terms are often used interchangeably.
- [Spike](../spike/): disposable research code; use it to answer a question the tracer cannot answer cheaply.
- [Minimum Viable Product](../minimum-viable-product/): tests a business hypothesis with customers; a tracer tests whether the system hangs together.
- [Vertical Slice Architecture](../vertical-slice-architecture/): a code organization that suits growing a system one end-to-end path at a time.
- [Continuous Integration](../continuous-integration/): keeps the tracer path green on every commit.
- [Big Design Up Front](../big-design-up-front/): the approach tracer bullets push against, where every layer is specified before anything runs.
- [You Aren't Gonna Need It](../you-arent-gonna-need-it/): keeps the tracer lean.

## References and further reading

- Andrew Hunt and David Thomas, *The Pragmatic Programmer: From Journeyman to Master*, Addison-Wesley, 1999. The original "Tracer Bullets" section.
- David Thomas and Andrew Hunt, *The Pragmatic Programmer: Your Journey to Mastery*, 20th Anniversary Edition, Addison-Wesley, 2019. Revised discussion of tracer bullets and prototypes. <https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/>
- Alistair Cockburn, *Crystal Clear: A Human-Powered Methodology for Small Teams*, Addison-Wesley, 2004. Describes the Walking Skeleton strategy.
- Steve Freeman and Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. Starts every project with an end-to-end walking skeleton driven by acceptance tests.
- Jez Humble and David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010.
- Wikipedia, "Iterative and incremental development". <https://en.wikipedia.org/wiki/Iterative_and_incremental_development>
- Wikipedia, "Software prototyping", for the contrast between throwaway and evolutionary prototypes. <https://en.wikipedia.org/wiki/Software_prototyping>
