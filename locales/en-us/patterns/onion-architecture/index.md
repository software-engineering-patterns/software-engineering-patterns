---
title: Onion Architecture
slug: onion-architecture
category: architecture
kind: pattern
summary: Arrange an application in concentric rings with the domain model at the center, where every ring may depend only on rings closer to the center and infrastructure lives on the outside.
aliases: []
tags:
  - architecture-style
  - domain-driven-design
  - dependency-inversion
  - testability
related:
  - hexagonal-architecture
  - clean-architecture
  - layered-architecture
  - domain-model
  - repository
  - application-service
  - domain-service
  - dependency-inversion-principle
---

# Onion Architecture

## Summary

Onion Architecture, described by Jeffrey Palermo in 2008, places the domain model at the center of the application and wraps it in rings: domain services, then application services, then the outer ring of user interface, infrastructure, and tests. The rule is that code may depend only on rings closer to the center. Interfaces for data access and other infrastructure are declared in the inner rings and implemented in the outer one, so the database is a detail at the edge rather than the foundation everything sits on.

## Intent

Control coupling in long-lived business applications by making the domain model independent of infrastructure, so that business rules can be tested and changed without touching data access, user interface, or third-party code, and so that infrastructure can be replaced without touching business rules.

## Problem

Picture a clinic scheduling system built in the classic three layers: user interface on top, business logic in the middle, data access at the bottom. The business layer references the data access layer directly, because it needs to load and save appointments. Over time, the business layer's `Appointment` class became the ORM's generated entity, with lazy-loaded collections and database annotations. The rule "a practitioner cannot have overlapping appointments" is enforced partly in a stored procedure and partly in a service method, and the service method opens a database transaction to do it.

Now the clinic wants online booking through a partner's API, a switch to a different database, and a reliable test suite for the scheduling rules. None of those are easy. The business logic cannot be compiled without the data access project. The tests need a database. Moving to the new database means rewriting the business layer, since it is shaped around the old ORM.

Palermo's diagnosis was that traditional layering gets the direction of one dependency wrong. The business layer should not depend on data access; data access should depend on the business layer.

## Context and forces

- **The domain is the long-lived asset.** Frameworks, databases, and user interface technology turn over every few years; the scheduling rules stay.
- **Business rules need fast, isolated tests.** Running a database for every rule check is slow and brittle.
- **Infrastructure still has to be reached.** The application must load and save data, send messages, and call external services.
- **Teams need a simple, checkable rule.** "Only depend inward" can be enforced by project references or lint rules.
- **More structure, more code.** Interfaces, mappings, and dependency injection setup cost effort that a simple application may not repay.

## Solution

Arrange the code in concentric rings and enforce one rule: **all coupling is toward the center**.

Palermo's original rings, from inside out, are:

- **Domain Model**: the entities and value objects that represent business state and behavior. It depends on nothing else in the application. See [Domain Model](../domain-model/).
- **Domain Services**: domain logic that does not belong to a single entity, plus the interfaces the domain needs from outside, such as [Repository](../repository/) interfaces. See [Domain Service](../domain-service/).
- **Application Services**: use cases that orchestrate the domain: load aggregates through repository interfaces, call domain logic, save results. See [Application Service](../application-service/).
- **Outer ring: User Interface, Infrastructure, Tests**: everything that touches the outside world. Repository implementations, web controllers, message handlers, file and email adapters, and the test suite all live here, side by side.

In the third part of his series, Palermo listed four key tenets: the application is built around an independent object model; inner layers define interfaces and outer layers implement them; the direction of coupling is toward the center; and all application core code can be compiled and run separately from infrastructure.

The mechanism is the [Dependency Inversion Principle](../dependency-inversion-principle/): an inner ring defines the abstraction it needs, the outer ring provides the implementation, and a composition root connects them at startup through [dependency injection](https://en.wikipedia.org/wiki/Dependency_injection).

One difference from traditional layering is easy to miss: an outer ring may call any ring inside it, not only the next one in. A controller can use a domain value object directly; what it can never do is make the domain depend on the controller.

## Structure

```mermaid
flowchart TB
    subgraph Outer["Outer ring: UI, infrastructure, tests"]
        UI[HTTP controllers]
        Infra[SQL repositories, email sender]
        Tests[Test suite]
        subgraph AppSvc["Application services"]
            Book[BookAppointment]
            subgraph DomSvc["Domain services"]
                Policy[SchedulingPolicy]
                RepoI[[AppointmentRepository interface]]
                subgraph Core["Domain model"]
                    Appt[Appointment, TimeSlot]
                end
            end
        end
    end
    UI --> Book
    Tests --> Book
    Book --> Policy
    Book --> RepoI
    Policy --> Appt
    Infra -. implements .-> RepoI
```

Each nested box may refer only to boxes inside it. The SQL repository in the outer ring implements an interface from the domain services ring; nothing inside knows the SQL repository exists. Tests sit in the outer ring with the user interface because, like the user interface, they drive the application from outside.

## Example

The domain model is plain TypeScript with no imports outside itself.

```typescript
// domain/model.ts
export class TimeSlot {
  constructor(readonly start: Date, readonly end: Date) {
    if (end <= start) throw new Error("A time slot must end after it starts");
  }
  overlaps(other: TimeSlot): boolean {
    return this.start < other.end && other.start < this.end;
  }
  get minutes(): number {
    return (this.end.getTime() - this.start.getTime()) / 60_000;
  }
}

export class Appointment {
  private constructor(
    readonly id: string,
    readonly practitionerId: string,
    readonly patientId: string,
    readonly slot: TimeSlot,
    private _status: "booked" | "canceled",
  ) {}

  static book(id: string, practitionerId: string, patientId: string, slot: TimeSlot): Appointment {
    return new Appointment(id, practitionerId, patientId, slot, "booked");
  }

  static restore(id: string, practitionerId: string, patientId: string, slot: TimeSlot, status: "booked" | "canceled"): Appointment {
    return new Appointment(id, practitionerId, patientId, slot, status);
  }

  get status() { return this._status; }

  cancel(now: Date): void {
    if (this.slot.start.getTime() - now.getTime() < 24 * 3_600_000) throw new Error("Cancellations need 24 hours' notice");
    this._status = "canceled";
  }
}
```

The domain services ring holds the scheduling policy and the interfaces the domain needs:

```typescript
// domain/services.ts
import { type Appointment, TimeSlot } from "./model.js";

export interface AppointmentRepository {
  findForPractitioner(practitionerId: string, day: Date): Promise<Appointment[]>;
  add(appointment: Appointment): Promise<void>;
}

export class SchedulingPolicy {
  constructor(private readonly openingHour = 8, private readonly closingHour = 18) {}

  check(slot: TimeSlot, existing: readonly Appointment[]): void {
    if (slot.minutes < 15 || slot.minutes > 120) throw new Error("Appointments last 15 to 120 minutes");
    if (slot.start.getUTCHours() < this.openingHour || slot.end.getUTCHours() > this.closingHour) throw new Error("Outside clinic hours");
    const clash = existing.find((a) => a.status === "booked" && a.slot.overlaps(slot));
    if (clash) throw new Error(`Practitioner already booked (appointment ${clash.id})`);
  }
}
```

The application services ring orchestrates a use case. It defines its own outward-facing needs (notifications, ID generation) as interfaces too:

```typescript
// application/book-appointment.ts
import { Appointment, TimeSlot } from "../domain/model.js";
import { type AppointmentRepository, SchedulingPolicy } from "../domain/services.js";

export interface Notifier { appointmentBooked(appointment: Appointment): Promise<void> }

export class BookAppointment {
  constructor(
    private readonly appointments: AppointmentRepository,
    private readonly policy: SchedulingPolicy,
    private readonly notifier: Notifier,
    private readonly newId: () => string,
  ) {}

  async execute(input: { practitionerId: string; patientId: string; start: string; durationMinutes: number }): Promise<string> {
    const start = new Date(input.start);
    const slot = new TimeSlot(start, new Date(start.getTime() + input.durationMinutes * 60_000));
    const existing = await this.appointments.findForPractitioner(input.practitionerId, start);
    this.policy.check(slot, existing);
    const appointment = Appointment.book(this.newId(), input.practitionerId, input.patientId, slot);
    await this.appointments.add(appointment);
    await this.notifier.appointmentBooked(appointment);
    return appointment.id;
  }
}
```

The outer ring implements the interfaces and wires everything together:

```typescript
// infrastructure/sql-appointment-repository.ts
import { Appointment, TimeSlot } from "../domain/model.js";
import type { AppointmentRepository } from "../domain/services.js";

interface Row { id: string; practitioner_id: string; patient_id: string; starts_at: Date; ends_at: Date; status: "booked" | "canceled" }
export interface Db { query<R>(sql: string, params: unknown[]): Promise<R[]> }

export class SqlAppointmentRepository implements AppointmentRepository {
  constructor(private readonly db: Db) {}

  async findForPractitioner(practitionerId: string, day: Date): Promise<Appointment[]> {
    const rows = await this.db.query<Row>(
      "SELECT * FROM appointments WHERE practitioner_id = $1 AND starts_at::date = $2::date",
      [practitionerId, day.toISOString()],
    );
    return rows.map((r) => Appointment.restore(r.id, r.practitioner_id, r.patient_id, new TimeSlot(r.starts_at, r.ends_at), r.status));
  }

  async add(a: Appointment): Promise<void> {
    await this.db.query(
      "INSERT INTO appointments (id, practitioner_id, patient_id, starts_at, ends_at, status) VALUES ($1, $2, $3, $4, $5, $6)",
      [a.id, a.practitionerId, a.patientId, a.slot.start, a.slot.end, a.status],
    );
  }
}

// main.ts (composition root, also in the outer ring)
declare const db: Db;
const bookAppointment = new BookAppointment(
  new SqlAppointmentRepository(db),
  new SchedulingPolicy(8, 18),
  { appointmentBooked: async (a) => console.log(`email patient ${a.patientId} about ${a.id}`) },
  () => crypto.randomUUID(),
);

const id = await bookAppointment.execute({ practitionerId: "dr-okafor", patientId: "p-311", start: "2027-03-02T09:30:00Z", durationMinutes: 30 });
```

(The composition root imports `BookAppointment` from the application ring; the imports are omitted to keep the snippet short.) A unit test of `SchedulingPolicy` needs no setup at all, and a test of `BookAppointment` needs only an in-memory `AppointmentRepository` of a dozen lines.

## When to use

- A long-lived business application with real domain rules, where the domain will outlive the current framework and database.
- Teams practicing domain-driven design who want the domain model to stay free of persistence concerns.
- Projects where you can enforce ring boundaries mechanically, for example with separate packages or projects and lint rules on imports.
- Systems where the database or external providers are likely to be replaced, or where tests need to run without them.

## When to not use

- Data-centric CRUD applications with little behavior. The rings would wrap getters and setters, and mapping between rings would be most of the code.
- Short-lived tools and prototypes.
- When the team treats the rings as folders without enforcing the dependency rule. That produces the cost of the structure with none of the protection.
- When you only need the inside and outside split. [Hexagonal Architecture](../hexagonal-architecture/) gives you that with fewer prescribed layers.

## Trade-offs

| Pros | Cons |
| --- | --- |
| The domain compiles and runs without infrastructure | More projects, interfaces, and mapping code |
| Infrastructure is replaceable behind inner-ring interfaces | Mapping between persistence rows and domain objects is repetitive |
| Clear, enforceable dependency rule | The line between domain services and application services is often debated |
| Tests of rules are fast and need no database | Repository interfaces can become generic and leaky if designed carelessly |
| Keeps the ORM out of the domain model | Overkill for simple CRUD |

The central tension is purity against pragmatism. Keeping the domain model free of infrastructure buys longevity and testability, and it costs mapping code and indirection every day. Spend that cost where the domain is rich; let simple parts of the system be simple, even inside an onion-shaped codebase.

## Implementation notes

- **Enforce the rule mechanically.** Put each ring in its own package or project, or add an import-boundary lint rule. Code review alone will not hold.
- **Repository interfaces belong to the domain.** Shape them around aggregates and domain questions (`findForPractitioner`), not around tables.
- **Keep ORM types in the outer ring.** Map rows to domain objects in the repository implementation, using a restore-style factory as in the example.
- **Tests are in the outer ring** but should mostly exercise the inner rings through their public interfaces.
- **Distinguish the three cousins.** Onion prescribes the inner rings (domain model, domain services, application services). [Hexagonal](../hexagonal-architecture/) prescribes only an inside and an outside, with ports. [Clean Architecture](../clean-architecture/) names entities, use cases, interface adapters, and frameworks, and adds explicit input and output boundaries. All three share the inward dependency rule.

## Known uses

- Jeffrey Palermo introduced the term in a three-part blog series in 2008 and followed it with a fourth part, a retrospective, in 2013.
- Microsoft's .NET architecture guidance presents Onion alongside Hexagonal and Clean Architecture as one family, with the eShopOnWeb reference application as an example.
- Many .NET and Java domain-driven design project templates organize solutions into Domain, Application, and Infrastructure projects following this layout.

## Related patterns

- [Hexagonal Architecture](../hexagonal-architecture/): the inside and outside split with ports and adapters; Onion adds named rings inside.
- [Clean Architecture](../clean-architecture/): a later synthesis that generalizes Onion's rings and dependency rule.
- [Layered Architecture](../layered-architecture/): the traditional style whose data access dependency Onion inverts.
- [Domain Model](../domain-model/): the center of the onion.
- [Repository](../repository/): the interface the domain declares and infrastructure implements.
- [Application Service](../application-service/): the ring that orchestrates use cases.
- [Domain Service](../domain-service/): holds domain logic that spans entities.
- [Dependency Inversion Principle](../dependency-inversion-principle/): the principle that makes inward coupling possible.

## References and further reading

- Jeffrey Palermo, "The Onion Architecture: part 1", jeffreypalermo.com, 2008. <https://jeffreypalermo.com/2008/07/the-onion-architecture-part-1/>
- Jeffrey Palermo, "The Onion Architecture: part 2", jeffreypalermo.com, 2008. <https://jeffreypalermo.com/2008/07/the-onion-architecture-part-2/>
- Jeffrey Palermo, "The Onion Architecture: part 3", jeffreypalermo.com, 2008. <https://jeffreypalermo.com/2008/08/the-onion-architecture-part-3/>
- Jeffrey Palermo, "Onion Architecture: Part 4 – After Four Years", jeffreypalermo.com, 2013. <https://jeffreypalermo.com/2013/08/onion-architecture-part-4-after-four-years/>
- Microsoft, "Common web application architectures", .NET architecture guides. <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003.
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017. <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Wikipedia, "Hexagonal architecture (software)". Covers Onion and Clean Architecture as variants. <https://en.wikipedia.org/wiki/Hexagonal_architecture_(software)>
