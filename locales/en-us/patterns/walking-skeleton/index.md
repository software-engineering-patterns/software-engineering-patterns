---
title: Walking Skeleton
slug: walking-skeleton
category: organizational
kind: pattern
summary: Build and deploy the thinnest possible end-to-end slice of a new system first, connecting all its main architectural parts, before adding real features.
aliases:
  - Steel Thread
  - Hello World in Production
tags:
  - architecture
  - delivery
  - risk-reduction
  - continuous-delivery
related:
  - tracer-bullet
  - spike
  - minimum-viable-product
  - deployment-pipeline
  - continuous-delivery
  - smoke-test
  - architect-also-implements
  - architecture-fitness-function
---

# Walking Skeleton

## Summary

A walking skeleton is a tiny implementation of a new system that performs one trivial function end to end, passing through every major architectural component, and that is built, tested, and deployed automatically to a production-like environment. It has almost no features, but every bone is connected and it can walk. Alistair Cockburn named it, and Steve Freeman and Nat Pryce made it the starting point of test-driven development for whole systems.

## Also known as

Steel Thread (a term used in some organizations for a similar thin end-to-end slice), Hello World in Production. It is closely related to, but not the same as, a [Tracer Bullet](../tracer-bullet/); see the related patterns below.

## Intent

Surface integration, infrastructure, and deployment risks at the very start of a project, when they are cheapest to fix, and give the team an automated path to production that every later feature can travel along.

## Problem

A team starts building a new appointment scheduling system for a chain of clinics. The plan is sensible: a web front end, an API service, a PostgreSQL database, a message queue that sends reminders through an SMS provider, and deployment to the company's Kubernetes cluster. They split the work by layer. Two developers build a rich domain model for appointments and availability. One builds the front end against mocked responses. One writes the reminder worker. Infrastructure is scheduled for "later, once there is something to deploy."

Ten weeks in, they try to put it together. The database the platform team provides runs an older major version that lacks a feature the schema depends on. The cluster's network policies block the worker from reaching the SMS provider, and changing them needs a security review with a three-week queue. The front end's assumptions about authentication do not match the company's identity provider. Nothing ever ran end to end in a real environment, so every one of these problems is discovered at once, at the end, when the schedule has no room left.

None of the code was bad. The risk was in the connections between components and in the path to production, and that is exactly the part the team left for last.

## Context and forces

- **Integration is where surprises live.** Components that each work in isolation often fail together.
- **Infrastructure has lead times.** Environments, credentials, firewall rules, and approvals can take weeks to arrange.
- **Architecture is a hypothesis.** Until data flows through all the parts, you do not know the design works.
- **Features are what stakeholders want.** Spending the first weeks on plumbing can look like a lack of progress.
- **Automation is easiest at the start.** Adding a build and deployment pipeline to a large existing codebase is much harder than growing one from day one.
- **Early structure shapes everything after it.** Whatever the first slice looks like becomes the template other developers copy.

## Solution

Before building any real features, build the smallest piece of functionality that exercises the whole architecture end to end, and automate its build, test, and deployment. For the scheduling system that might be: a page that lets you submit an appointment request, an API endpoint that stores it in the real database, a message on the real queue, and a worker that logs (or sends) a reminder. Deploy it to a production-like environment through an automated pipeline, with one [end-to-end test](https://en.wikipedia.org/wiki/End-to-end_testing) proving the whole chain works.

The skeleton is production code, not a prototype. You keep it and grow it, feature by feature, adding flesh to the bones. Cockburn notes that the skeleton need not use the final architecture in every detail, but it should link the main architectural components together; as the system grows, the architecture and the functionality evolve in parallel.

The participants are:

- **Thin end-to-end feature**: deliberately trivial, chosen to touch every component.
- **Architectural components**: user interface, services, datastore, messaging, external integrations; each present in its simplest real form.
- **Automated build and [Deployment Pipeline](../deployment-pipeline/)**: compiles, tests, and deploys on every commit.
- **End-to-end acceptance test**: exercises the feature through the deployed system and fails if any connection breaks.
- **Target environment**: as close to production as you can get, ideally production itself behind a flag or with no public traffic.

Freeman and Pryce, in *Growing Object-Oriented Software, Guided by Tests*, start every new system this way: the first acceptance test runs against the deployed system, so it cannot pass until the walking skeleton exists. Writing that test first forces the infrastructure questions into the open on day one.

## Structure

```mermaid
flowchart LR
    Dev[Commit] --> Pipe[Build, unit test, package]
    Pipe --> Deploy[Deploy to production-like environment]
    Deploy --> E2E[End-to-end test]
    subgraph Skeleton["Walking skeleton: one trivial request"]
        UI[Web page] --> API[API service]
        API --> DB[(Database)]
        API --> Q[[Message queue]]
        Q --> W[Reminder worker]
        W --> SMS[SMS provider sandbox]
    end
    E2E --> UI
    E2E -->|asserts reminder sent| W
```

Every commit flows through the pipeline into a real environment. The end-to-end test drives one trivial request through every component and checks the far end. Later features reuse the same path; the skeleton gains flesh, but the bones and the pipeline stay in place.

## Example

Here is the API side of the scheduling skeleton in TypeScript. It accepts an appointment request, stores it in PostgreSQL, publishes a reminder message, and exposes a health endpoint that checks its real dependencies. The domain logic is deliberately trivial; the point is that every connection is real.

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import pg from "pg";

interface Queue {
  publish(topic: string, message: object): Promise<void>;
  ping(): Promise<boolean>;
}

interface AppointmentRequest {
  clinicId: string;
  patientPhone: string;
  startsAt: string; // ISO 8601
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function isAppointmentRequest(body: unknown): body is AppointmentRequest {
  const b = body as Partial<AppointmentRequest> | null;
  return typeof b?.clinicId === "string" && typeof b.patientPhone === "string" && !Number.isNaN(Date.parse(b.startsAt ?? ""));
}

function send(res: ServerResponse, status: number, body: object): void {
  res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
}

export function startSkeleton(db: pg.Pool, queue: Queue, port: number) {
  const server = createServer(async (req, res) => {
    try {
      if (req.method === "GET" && req.url === "/health") {
        const [dbOk, queueOk] = await Promise.all([
          db.query("SELECT 1").then(() => true, () => false),
          queue.ping(),
        ]);
        return send(res, dbOk && queueOk ? 200 : 503, { db: dbOk, queue: queueOk, version: process.env.GIT_SHA ?? "dev" });
      }

      if (req.method === "POST" && req.url === "/appointments") {
        const body = await readJson(req);
        if (!isAppointmentRequest(body)) return send(res, 400, { error: "invalid appointment request" });

        const { rows } = await db.query<{ id: string }>(
          "INSERT INTO appointments (clinic_id, patient_phone, starts_at) VALUES ($1, $2, $3) RETURNING id",
          [body.clinicId, body.patientPhone, body.startsAt],
        );
        const id = rows[0]!.id;
        await queue.publish("appointment-reminders", { appointmentId: id, phone: body.patientPhone, startsAt: body.startsAt });
        return send(res, 201, { id });
      }

      send(res, 404, { error: "not found" });
    } catch (err) {
      console.error(err);
      send(res, 500, { error: "internal error" });
    }
  });
  server.listen(port);
  return server;
}
```

The pipeline's last stage runs an end-to-end test against the deployed environment. It is the first test the team writes, and it stays in the suite for the life of the system as a [Smoke Test](../smoke-test/).

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const BASE_URL = process.env.SKELETON_URL ?? "http://localhost:8080";
const SMS_SANDBOX_URL = process.env.SMS_SANDBOX_URL ?? "http://localhost:9090";

async function waitFor<T>(probe: () => Promise<T | undefined>, timeoutMs: number): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = await probe();
    if (value !== undefined) return value;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Condition not met within ${timeoutMs} ms`);
}

test("an appointment request travels all the way to an SMS reminder", async () => {
  const health = await fetch(`${BASE_URL}/health`);
  assert.equal(health.status, 200, "deployed service and its dependencies are healthy");

  const phone = `+1555${Math.floor(Math.random() * 1e7).toString().padStart(7, "0")}`;
  const created = await fetch(`${BASE_URL}/appointments`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ clinicId: "clinic-001", patientPhone: phone, startsAt: "2027-01-15T09:30:00Z" }),
  });
  assert.equal(created.status, 201);

  const message = await waitFor(async () => {
    const res = await fetch(`${SMS_SANDBOX_URL}/messages?to=${encodeURIComponent(phone)}`);
    const messages = (await res.json()) as { to: string; body: string }[];
    return messages[0];
  }, 30_000);
  assert.match(message.body, /reminder/i);
});
```

The first time this test passes against the real environment, the team has proven that the database version works, the network policies allow the worker to reach the SMS sandbox, credentials are wired up, and the pipeline deploys. Each of those was a project-killing surprise in the version of the story above.

## When to use

- You are starting a new system, or a new major component, with several architectural parts that must work together.
- Deployment, environments, or integrations involve other teams or long lead times.
- The architecture is new to the team or the organization and needs early validation.
- You want continuous delivery from day one rather than retrofitting it later.
- Several developers or teams will build features in parallel and need a working, shared foundation to build on.

## When to not use

- You are adding a feature to a mature system that already has a working pipeline and established architecture. The skeleton already exists.
- You do not yet know what to build or whether the core technology works at all. Run a [Spike](../spike/) to answer that question first; a skeleton assumes you have a credible architecture to connect.
- The work is a throwaway experiment or one-off script that will never be deployed and maintained.
- The question is whether users want the product, not whether the system works. That calls for a [Minimum Viable Product](../minimum-viable-product/), which may be far less technical than a skeleton.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Integration and deployment risks surface in the first days | Early weeks show little visible feature progress |
| An automated path to production exists from the start | Requires access to environments and infrastructure early |
| Every later feature is delivered through a proven route | The first slice's structure gets copied, so early shortcuts spread |
| Architecture is validated with real code, not diagrams | End-to-end tests are slower and can be harder to stabilize |
| Parallel teams share a working baseline | Can tempt teams to stop at the skeleton and over-engineer the plumbing |

The central tension is between visible progress and invisible risk. Stakeholders see features; the skeleton delivers almost none. But a project that has features and no proven path to production is carrying hidden risk that comes due at the worst time. The skeleton trades a little early visible progress for retiring that risk first, and the trade almost always pays off when the architecture has more than one or two moving parts.

## Implementation notes

- **Keep the feature trivial.** If the first slice needs real business rules, you are building a feature, not a skeleton. "Store a request and send a message" is plenty.
- **Make it real.** Use the real database engine, the real queue, the real identity provider, the real deployment target. A skeleton built on mocks proves nothing about integration.
- **Automate deployment immediately.** A skeleton deployed by hand is half a skeleton. The pipeline is part of it, ideally aligned with [Continuous Delivery](../continuous-delivery/) practices.
- **Treat it as production code.** It is the template others will copy. An architect who builds it alongside the team, as in [Architect Also Implements](../architect-also-implements/), sets good conventions early.
- **Add guardrails early.** A first [Architecture Fitness Function](../architecture-fitness-function/) or two (module boundaries, a latency budget) are cheap to add while the code is tiny.
- **Know how it differs from its neighbors.** A [Spike](../spike/) is throwaway research. A [Tracer Bullet](../tracer-bullet/), from *The Pragmatic Programmer*, is also kept and also end to end, but its emphasis is on aiming: firing a working slice to see how close you are to the target and adjusting. The walking skeleton's emphasis is on connecting every architectural component and the deployment path before features. In practice, a walking skeleton is often the first tracer bullet.
- **Timebox it.** A few days to two weeks is typical. If it takes much longer, the infrastructure is telling you something important.

## Known uses

- Alistair Cockburn describes the walking skeleton as a core strategy in *Crystal Clear* and his other writing on Crystal methods.
- Steve Freeman and Nat Pryce build their worked example in *Growing Object-Oriented Software, Guided by Tests* by starting with a walking skeleton and its first end-to-end test.
- Many teams starting new services from a platform's [Golden Path](../golden-path/) templates effectively get a walking skeleton generated for them: a deployable service with a pipeline, health checks, and observability wired in.

## Related patterns

- [Tracer Bullet](../tracer-bullet/): a kept, end-to-end slice used to steer development; a walking skeleton is often the first one.
- [Spike](../spike/): throwaway exploration to answer a question; do it before the skeleton when the technology is unproven.
- [Minimum Viable Product](../minimum-viable-product/): tests market demand; the skeleton tests technical feasibility.
- [Deployment Pipeline](../deployment-pipeline/): built as part of the skeleton and used for everything after.
- [Continuous Delivery](../continuous-delivery/): the skeleton makes it possible from the first commit.
- [Smoke Test](../smoke-test/): the skeleton's end-to-end test usually becomes the system's smoke test.
- [Architect Also Implements](../architect-also-implements/): building the skeleton is a natural hands-on task for an architect.
- [Architecture Fitness Function](../architecture-fitness-function/): guardrails worth adding while the skeleton is small.

## References and further reading

- Alistair Cockburn, *Crystal Clear: A Human-Powered Methodology for Small Teams*, Addison-Wesley, 2004. Describes the walking skeleton strategy.
- Steve Freeman and Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. Chapters on starting with a walking skeleton. <https://growing-object-oriented-software.com/>
- David Thomas and Andrew Hunt, *The Pragmatic Programmer: Your Journey to Mastery*, 20th anniversary edition, Addison-Wesley, 2019. Describes tracer bullets. <https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/>
- Jez Humble and David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010.
- Ward Cunningham and contributors, "Walking Skeleton", WikiWikiWeb. <https://wiki.c2.com/?WalkingSkeleton>
- Wikipedia, "Alistair Cockburn". <https://en.wikipedia.org/wiki/Alistair_Cockburn>
