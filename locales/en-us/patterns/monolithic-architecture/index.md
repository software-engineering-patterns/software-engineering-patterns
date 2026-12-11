---
title: Monolithic Architecture
slug: monolithic-architecture
category: architecture
kind: pattern
summary: Build, test, and deploy the whole application as one unit that runs in a single process and usually shares one database.
aliases:
  - Monolith
  - Single Deployable Unit
tags:
  - architecture-style
  - deployment
  - simplicity
related:
  - modular-monolith
  - microservice-architecture
  - layered-architecture
  - big-ball-of-mud
  - strangler-fig-application
  - monolithic-persistence
  - keep-it-simple
  - service-oriented-architecture
---

# Monolithic Architecture

## Summary

A monolithic architecture packages every part of an application, user interface handling, business logic, and data access, into a single deployable unit. Components call each other as ordinary functions in one process and usually share one database. It is the simplest way to build, test, deploy, and debug a system, and it is the right default for most new applications; its costs show up as the codebase and the number of teams grow.

## Also known as

Monolith, single deployable unit. Chris Richardson's microservices.io catalog names the pattern "Monolithic Architecture" as the baseline that microservices are compared against. Do not confuse it with a [monolithic system](https://en.wikipedia.org/wiki/Monolithic_system) in the sense of a mainframe or a monolithic kernel, which are related but older uses of the word.

## Intent

Deliver an application as one cohesive unit so that development, testing, deployment, and operations stay as simple as possible, and so that the components can share memory, types, and transactions directly.

## Problem

A three-person team is building a booking system for a chain of physiotherapy clinics. Patients book appointments online, staff manage schedules, the system sends reminders, and it takes deposits by card. The domain is still being discovered; every week, a clinic manager explains a rule nobody knew about ("initial assessments need a 60-minute slot, but only with senior therapists").

The team could split the system into a scheduling service, a patient service, a payments service, and a notification service from day one. But each split would need its own repository, pipeline, deployment, monitoring, and API contract, and booking an appointment would become a distributed transaction across three of them. Every time the clinic managers reshaped a rule, the team would be renegotiating service boundaries instead of changing a function.

What the team needs is the shortest path from "we learned a new rule" to "it is running in production", with the fewest moving parts that can fail.

## Context and forces

- **Speed of early development.** One codebase, one build, and one deploy let a small team move fast.
- **Unclear boundaries.** In a young domain, you do not yet know where the stable seams are, and the wrong split is expensive.
- **Consistency.** Many business operations naturally want an [ACID](https://en.wikipedia.org/wiki/ACID) transaction across several kinds of data.
- **Operational cost.** Every extra deployable means more infrastructure, monitoring, and on-call burden.
- **Growth.** As code and team size grow, a single codebase can slow builds, tests, and coordination.
- **Scaling profile.** Most applications can scale by running more copies of the whole thing behind a load balancer, which works until one part has needs very different from the rest.

## Solution

Build the application as one deployable artifact (an executable, a container image, a WAR file, a bundle) containing all the code. Run it as one or more identical instances behind a load balancer. Inside, organize the code into components, most commonly with a [Layered Architecture](../layered-architecture/) (presentation, application, domain, data access) or with domain-aligned modules. All components share the process and usually one database.

The participants are:

- **Entry points**: HTTP handlers, background job runners, and command-line tasks, all in the same codebase.
- **Application and domain logic**: ordinary classes and functions that call each other directly.
- **Data access**: a single database, accessed through repositories or an object-relational mapper, with transactions spanning whatever the use case needs.
- **Deployment unit**: the one artifact that is built, tested, and released together.
- **Load balancer**: spreads requests across identical instances for horizontal scaling.

The [Modular Monolith](../modular-monolith/) is a monolith with enforced, domain-aligned internal boundaries; think of it as a well-structured refinement of this pattern rather than a different deployment model. A [Microservice Architecture](../microservice-architecture/) is the opposite choice on deployment: many independently deployed units. The [Big Ball of Mud](../big-ball-of-mud/) is what a monolith becomes when nobody tends its internal structure. That decay is not inherent to the style, but the style does nothing to prevent it.

## Structure

```mermaid
flowchart TB
    Users[Browsers and mobile apps] --> LB[Load balancer]
    LB --> I1
    LB --> I2[Instance 2: same artifact]
    subgraph I1[Instance 1]
        direction TB
        Web[HTTP handlers] --> App[Booking, patients, payments, reminders]
        Jobs[Background jobs] --> App
        App --> DAL[Data access]
    end
    I1 --> DB[(Single database)]
    I2 --> DB
```

Every instance runs the same artifact with the same code. A request enters through an HTTP handler, flows through business logic as plain function calls, and touches the database within one transaction. Background jobs, such as sending reminders, run in the same codebase and share the same domain logic. Scaling means adding instances; deploying means replacing all instances with the new version.

## Example

The booking system, in one TypeScript application. The heart of the example is `bookAppointment`: it checks availability, creates the booking, records the deposit, and schedules a reminder in a single database transaction. In a distributed design this would need a [Saga](../saga/); here it is a function.

```typescript
// domain.ts
export interface Slot { therapistId: string; startsAt: Date; minutes: number }
export interface Booking { id: string; patientId: string; slot: Slot; depositCents: number; status: "confirmed" }

export class SlotUnavailableError extends Error {}

export interface Tx {
  isSlotFree(slot: Slot): Promise<boolean>;
  insertBooking(booking: Booking): Promise<void>;
  insertPayment(row: { bookingId: string; chargeId: string; amountCents: number }): Promise<void>;
  insertReminder(row: { bookingId: string; sendAt: Date; channel: "sms" | "email" }): Promise<void>;
}

export interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>; // serializable isolation for bookings
}

export interface CardGateway {
  authorize(patientId: string, amountCents: number, idempotencyKey: string): Promise<{ chargeId: string }>;
  void(chargeId: string): Promise<void>;
}
```

```typescript
// booking-service.ts
import { randomUUID } from "node:crypto";
import { SlotUnavailableError, type Booking, type CardGateway, type Database, type Slot } from "./domain.js";

const DEPOSIT_CENTS = 2_500;

export class BookingService {
  constructor(private readonly db: Database, private readonly cards: CardGateway) {}

  async bookAppointment(patientId: string, slot: Slot): Promise<Booking> {
    const bookingId = randomUUID();
    const { chargeId } = await this.cards.authorize(patientId, DEPOSIT_CENTS, bookingId);

    try {
      return await this.db.transaction(async (tx) => {
        if (!(await tx.isSlotFree(slot))) throw new SlotUnavailableError("That slot was just taken");

        const booking: Booking = { id: bookingId, patientId, slot, depositCents: DEPOSIT_CENTS, status: "confirmed" };
        await tx.insertBooking(booking);
        await tx.insertPayment({ bookingId, chargeId, amountCents: DEPOSIT_CENTS });
        await tx.insertReminder({
          bookingId,
          sendAt: new Date(slot.startsAt.getTime() - 24 * 60 * 60 * 1000),
          channel: "sms",
        });
        return booking;
      });
    } catch (error) {
      await this.cards.void(chargeId); // the only step outside the transaction needs explicit undo
      throw error;
    }
  }
}
```

The HTTP entry point and the reminder job live in the same process and share the same service objects:

```typescript
// main.ts
import { createServer } from "node:http";
import { BookingService } from "./booking-service.js";
import { SlotUnavailableError } from "./domain.js";
import { database, cardGateway, reminders } from "./infrastructure.js";

const bookings = new BookingService(database, cardGateway);

const server = createServer(async (req, res) => {
  if (req.method === "POST" && req.url === "/bookings") {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw) as { patientId: string; therapistId: string; startsAt: string; minutes: number };

    try {
      const booking = await bookings.bookAppointment(body.patientId, {
        therapistId: body.therapistId,
        startsAt: new Date(body.startsAt),
        minutes: body.minutes,
      });
      res.writeHead(201, { "content-type": "application/json" }).end(JSON.stringify(booking));
    } catch (error) {
      res.writeHead(error instanceof SlotUnavailableError ? 409 : 500).end();
    }
    return;
  }
  res.writeHead(404).end();
});

server.listen(Number(process.env.PORT ?? 3000));

// Background job in the same deployable: send due reminders every minute.
setInterval(() => {
  reminders.sendDue(new Date()).catch((error) => console.error("reminder job failed", error));
}, 60_000);
```

Everything a developer needs to understand a booking is in one repository, navigable with "go to definition", testable with one command, and deployable with one pipeline. When a clinic manager changes the reminder rule, the change is a one-line edit and a deploy. If the reminder job later needs to scale separately, or a second team takes it over, it can be moved out with a [Strangler Fig Application](../strangler-fig-application/) approach. In production with several instances, run the job on one instance only (or use a database lock) so reminders are not sent twice.

## When to use

- You are starting a new product or exploring a new domain and do not yet know where the stable boundaries are.
- A small team, or a few teams that coordinate easily, owns the whole application.
- Business operations frequently need transactional consistency across several kinds of data.
- Load can be handled by running more copies of the whole application.
- You want minimal operational overhead: one pipeline, one deployment, one set of dashboards.
- The system is an internal tool, a line-of-business application, or a product whose scale is modest and predictable.

## When to not use

- Many teams are blocked on one another's releases, and coordination, rather than code, has become the bottleneck. Consider a [Modular Monolith](../modular-monolith/) first, then [Microservice Architecture](../microservice-architecture/) for the parts that need independence.
- One part of the system has radically different scaling, availability, or security needs, for example a video transcoding pipeline next to an admin panel.
- Different parts genuinely need different runtimes or languages.
- A failure in one feature must not be able to take down the others, and process-level isolation is the only acceptable guarantee.
- The build and test cycle has grown so slow that developers wait tens of minutes for feedback and incremental build tooling cannot fix it.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Simplest to develop, test, deploy, and debug | Every change redeploys the whole application |
| In-process calls are fast and cannot partially fail | One failure domain: a leak or crash affects everything |
| Local ACID transactions across the whole domain | Scales only as a whole; cannot size parts independently |
| Easy refactoring across the codebase with IDE support | Without discipline, internal coupling grows into a big ball of mud |
| One set of infrastructure, monitoring, and on-call | Large codebases slow builds, tests, and onboarding |
| Straightforward end-to-end testing | One technology stack, and upgrades must happen all at once |

The central tension is between simplicity now and independence later. A monolith minimizes the number of moving parts, which is exactly what a young product and a small team need. As the organization grows, the same single unit becomes a shared resource that everyone must coordinate around: one release, one test suite, one database schema. The answer is rarely to abandon the monolith early. Invest in internal modularity from the start, so that when a specific part needs independence you can extract it along a seam that already exists. Fowler's "Monolith First" advice and Richardson's catalog both frame the monolith as a legitimate starting point, not a mistake to be corrected.

## Implementation notes

- **Structure the inside.** Organize by business capability, not only by technical layer, and keep dependencies between areas explicit. That keeps the option of a [Modular Monolith](../modular-monolith/) or later extraction open.
- **Keep instances stateless.** Store session and job state in the database or a shared cache so any instance can serve any request and you can scale horizontally (see the [Twelve-Factor App](../twelve-factor-app/)).
- **Guard the database.** One shared schema is a strength until every module reads every table. The [Monolithic Persistence](../monolithic-persistence/) anti-pattern describes what happens when unrelated workloads all hit one store.
- **Coordinate background work.** When several instances run, scheduled jobs need leader election, a lock, or a dedicated worker role, or they will run several times.
- **Deploy safely.** Because everything ships together, use [Feature Toggles](../feature-toggle/), [Blue-Green Deployment](../blue-green-deployment/), or [Canary Releases](../canary-release/) to reduce release risk.
- **Watch build times.** Incremental builds, test parallelization, and a [Monorepo](../monorepo/)-aware build tool can keep feedback fast long after the codebase grows.

## Known uses

- Many large products have run as monoliths for years, including Shopify's Ruby on Rails core application and Stack Overflow, whose team has publicly described serving its traffic from a small number of web servers running one application.
- Basecamp is run as a single Rails application, as described in David Heinemeier Hansson's "The Majestic Monolith".
- Most web frameworks, such as Ruby on Rails, Django, Laravel, ASP.NET Core, and Spring Boot, default to a single deployable application.

## Related patterns

- [Modular Monolith](../modular-monolith/): a monolith with enforced, domain-aligned module boundaries.
- [Microservice Architecture](../microservice-architecture/): the alternative that splits deployment along business capabilities.
- [Layered Architecture](../layered-architecture/): the most common internal structure of a monolith.
- [Big Ball of Mud](../big-ball-of-mud/): the anti-pattern a neglected monolith tends toward.
- [Strangler Fig Application](../strangler-fig-application/): the incremental way to move functionality out of a monolith.
- [Monolithic Persistence](../monolithic-persistence/): the anti-pattern of putting every kind of data in one store regardless of its needs.
- [Keep It Simple](../keep-it-simple/): the principle that favors a monolith until complexity demands otherwise.
- [Service-Oriented Architecture](../service-oriented-architecture/): the enterprise integration style that typically connects several monoliths.

## References and further reading

- Chris Richardson, *Microservices Patterns*, Manning, 2018. Chapter 1 describes the monolithic architecture and its strengths and weaknesses. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: Monolithic Architecture", microservices.io. <https://microservices.io/patterns/monolithic.html>
- Martin Fowler, "MonolithFirst", martinfowler.com, 2015. <https://martinfowler.com/bliki/MonolithFirst.html>
- Martin Fowler, "MicroservicePremium", martinfowler.com, 2015. <https://martinfowler.com/bliki/MicroservicePremium.html>
- David Heinemeier Hansson, "The Majestic Monolith", Signal v. Noise, 2016. <https://signalvnoise.com/svn3/the-majestic-monolith/>
- Sam Newman, *Monolith to Microservices*, O'Reilly Media, 2019. <https://www.oreilly.com/library/view/monolith-to-microservices/9781492047834/>
- Brian Foote and Joseph Yoder, "Big Ball of Mud", Pattern Languages of Program Design 4, 1999. <https://www.laputan.org/mud/>
- Mark Richards and Neal Ford, *Fundamentals of Software Architecture*, O'Reilly Media, 2020. Compares monolithic styles such as layered and microkernel with distributed ones.
- Wikipedia, "Monolithic application". <https://en.wikipedia.org/wiki/Monolithic_application>
