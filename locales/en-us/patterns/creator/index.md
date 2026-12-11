---
title: Creator
slug: creator
category: grasp
kind: pattern
summary: Make a class responsible for creating instances of another class when it contains, aggregates, records, closely uses, or holds the initializing data for them.
aliases: []
tags:
  - grasp
  - responsibility-assignment
  - object-creation
  - object-oriented-design
related:
  - information-expert
  - low-coupling
  - factory
  - factory-method
  - abstract-factory
  - builder
  - aggregate
  - dependency-injection
---

# Creator

## Summary

Creator is the GRASP (General Responsibility Assignment Software Patterns) principle for deciding who should construct a new object. Give that job to a class that contains or aggregates the new object, records it, works closely with it, or already has the data needed to initialize it. The creator is usually already coupled to the created object, so letting it call `new` adds no extra dependency.

## Intent

Assign the responsibility for creating an object to a class that is already connected to it, so that creation adds as little coupling as possible and the rules for building the object live next to the rules for using it.

## Problem

You are building a scheduling system for a chain of clinics. A `Schedule` holds a practitioner's appointments for a day. Early on, the HTTP handler for "book appointment" built the appointment itself:

```typescript
async function bookAppointment(req: BookingRequest) {
  const schedule = await schedules.load(req.practitionerId, req.date);
  const appt = new Appointment(crypto.randomUUID(), req.patientId, req.start, req.minutes);
  schedule.appointments.push(appt);
  await schedules.save(schedule);
}
```

Then the mobile backend got its own booking endpoint, then the receptionist desktop app, then a bulk import job. Each one calls `new Appointment(...)` and pushes into the array. One of them forgets to check for overlaps. Another calculates the end time with a different rounding. When the business adds a buffer between appointments, you hunt through four callers. The handlers depend on `Schedule`, on `Appointment`, and on the internal array that connects them, so every caller is coupled to every detail of construction.

The question nobody asked was: who should create an `Appointment`?

## Context and forces

- **Creation is one of the most common activities in an object-oriented system.** Every `new` is a dependency, so where those calls live has a big effect on coupling.
- **Containers enforce rules about their contents.** A schedule must reject overlapping appointments. If outsiders create and insert appointments, the schedule cannot guarantee that.
- **Initialization needs data.** The creator must know the values the new object needs. Passing them through layers just to reach a distant constructor adds noise.
- **Some creation is complex.** Choosing a subclass, pooling instances, or building from configuration is a separate concern that may not belong on any domain class.
- **Testability matters.** Hard-coded construction of collaborators that reach the network makes a class hard to test.

## Solution

Larman's rule: assign class B the responsibility to create instances of class A if one or more of the following is true, and prefer the earlier ones:

1. B contains or compositely aggregates A.
2. B records A.
3. B closely uses A.
4. B has the initializing data for A (in which case B is also an [Information Expert](../information-expert/) for creating A).

When several classes qualify, choose the one that contains or aggregates A. The participants are simply:

- **Creator**: the class that calls the constructor (here `Schedule`), usually exposing an intention-revealing method such as `book()` instead of a public `add()`.
- **Created**: the class being instantiated (here `Appointment`), whose constructor may be hidden from everyone except its creator.
- **Client**: the code that asks the creator for a new object and receives it, without ever calling `new` on the created class.

Creator is about ordinary domain object construction. When creation is complicated (choosing among implementations, assembling from many parts, reusing instances), hand it to a dedicated [Factory](../factory/), [Builder](../builder/), or [Abstract Factory](../abstract-factory/), which are [Pure Fabrications](../pure-fabrication/) in GRASP terms.

## Structure

```mermaid
classDiagram
    class BookingService {
        +book(cmd) Promise~Appointment~
    }
    class Schedule {
        -appointments: Appointment[]
        +book(patientId, start, minutes) Appointment
    }
    class Appointment {
        +id: string
        +patientId: string
        +start: Date
        +end: Date
        +overlaps(other) boolean
    }
    BookingService --> Schedule : asks to book
    Schedule "1" *-- "0..*" Appointment : creates and contains
```

The booking service loads a schedule and asks it to book. The schedule is the only class that calls `new Appointment`. It contains the appointments, so it can check overlaps and buffers before adding the new one. The service depends on `Schedule` only, not on how appointments are built.

## Example

`Schedule` is the creator because it aggregates appointments and has most of the initializing data (the practitioner, the date, the buffer rule). The caller supplies only what it uniquely knows.

```typescript
type IdGenerator = () => string;

class Appointment {
  readonly end: Date;

  constructor(
    readonly id: string,
    readonly practitionerId: string,
    readonly patientId: string,
    readonly start: Date,
    readonly minutes: number,
  ) {
    this.end = new Date(start.getTime() + minutes * 60_000);
  }

  overlaps(other: { start: Date; end: Date }, bufferMinutes: number): boolean {
    const buffer = bufferMinutes * 60_000;
    return this.start.getTime() < other.end.getTime() + buffer
      && other.start.getTime() < this.end.getTime() + buffer;
  }
}

class Schedule {
  private readonly appointments: Appointment[] = [];

  constructor(
    readonly practitionerId: string,
    readonly day: string, // ISO date, e.g. "2026-05-14"
    private readonly bufferMinutes: number,
    private readonly newId: IdGenerator,
  ) {}

  // Creator: Schedule contains Appointments and holds most of the initializing data.
  book(patientId: string, start: Date, minutes: number): Appointment {
    if (start.toISOString().slice(0, 10) !== this.day) throw new Error("appointment is not on this day");
    if (minutes < 10 || minutes > 120) throw new Error("appointments last 10 to 120 minutes");

    const candidate = new Appointment(this.newId(), this.practitionerId, patientId, start, minutes);
    const clash = this.appointments.find((a) => a.overlaps(candidate, this.bufferMinutes));
    if (clash) throw new Error(`overlaps appointment ${clash.id}`);

    this.appointments.push(candidate);
    return candidate;
  }

  list(): readonly Appointment[] {
    return this.appointments;
  }
}
```

The application layer coordinates loading and saving, and never constructs an `Appointment` itself:

```typescript
interface ScheduleRepository {
  load(practitionerId: string, day: string): Promise<Schedule>;
  save(schedule: Schedule): Promise<void>;
}

interface BookAppointment {
  practitionerId: string;
  patientId: string;
  start: Date;
  minutes: number;
}

class BookingService {
  constructor(private readonly schedules: ScheduleRepository) {}

  async book(cmd: BookAppointment): Promise<Appointment> {
    const day = cmd.start.toISOString().slice(0, 10);
    const schedule = await this.schedules.load(cmd.practitionerId, day);
    const appointment = schedule.book(cmd.patientId, cmd.start, cmd.minutes);
    await this.schedules.save(schedule);
    return appointment;
  }
}

// Usage in a test, with an in-memory repository and predictable ids.
let next = 0;
const schedule = new Schedule("dr-okafor", "2026-05-14", 5, () => `appt-${++next}`);
schedule.book("pat-17", new Date("2026-05-14T09:00:00Z"), 30);
schedule.book("pat-22", new Date("2026-05-14T09:40:00Z"), 20); // fine: 10 minutes after the first ends
// schedule.book("pat-31", new Date("2026-05-14T09:32:00Z"), 15); // throws: inside the 5-minute buffer
```

Every caller (web, mobile, desktop, import job) goes through `schedule.book()`, so the overlap and buffer rules are enforced once. The ID generator is injected so tests are deterministic; that is [Dependency Injection](../dependency-injection/) helping Creator stay testable.

If you need stronger protection in TypeScript, which has no package-private visibility, you can keep `Appointment`'s constructor out of the public module exports and export only the type, so only `Schedule` in the same module can construct one.

## When to use

- A whole-part relationship exists: an order creates its lines, an invoice its items, a playlist its entries, a schedule its appointments.
- A class keeps a record or log of the created objects, such as a ledger creating ledger entries or an audit trail creating audit events.
- A class already holds most of the data needed to initialize the new object, so passing that data elsewhere would only add parameters.
- The container must enforce invariants across its parts (no overlaps, totals within limits, unique names), so it must control insertion.
- You are modeling an [Aggregate](../aggregate/) in domain-driven design: the aggregate root should create the entities inside its boundary.

## When to not use

- Creation is complex or conditional: choosing a subclass from configuration, building a deep object graph, or recycling instances. Use [Factory Method](../factory-method/), Abstract Factory, Builder, or an [Object Pool](../object-pool/).
- The created object is a service collaborator (a payment gateway, a mailer, a clock). Classes should receive collaborators, not construct them; let a composition root or container create them.
- Following Creator would make a class create objects it has no other relationship with, just because it happens to hold some data. That adds coupling instead of reusing it.
- The created objects are independent [Entities](../entity/) with their own lifecycle, not parts of the creator. A customer does not "contain" the orders a store records about them; a separate application service or factory is clearer.
- You are reconstituting objects from storage. Loading is a persistence concern, so a repository or [Data Mapper](../data-mapper/) should rebuild the object, not the domain container.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No new coupling: the creator already knows the created class | Can tie the container to concrete classes, making substitution harder |
| Construction rules and container invariants live together | Containers grow extra methods (`book`, `addLine`, `record`) for every kind of part |
| Callers cannot bypass validation by constructing and inserting parts themselves | Not suited to creation that varies by configuration or environment |
| Supports aggregate boundaries in domain-driven design | Hidden constructors can be awkward for tests that want to build parts directly |
| Simple: no extra factory classes for ordinary cases | Overused, it spreads `new` across domain classes for things that should be injected |

The central tension is between reusing existing coupling and controlling variation. Creator says: you already depend on this class, so creating it costs nothing extra. That is true for parts of a whole. It stops being true when the thing being created could vary (different implementations, different environments), because then the creator gets hard-wired to one concrete choice. Use Creator for domain parts, and move to a factory or injection when variation or complexity appears.

## Implementation notes

- **Prefer the strongest relationship.** Larman's list is ordered. Containment beats recording, recording beats close use, and close use beats merely holding data.
- **Expose verbs, not collections.** `schedule.book(...)` is better than `schedule.appointments.push(...)`. Returning a read-only view of the parts prevents bypassing the creator.
- **Inject what varies, create what belongs.** A schedule creates appointments; it receives its ID generator and clock. That keeps the domain deterministic in tests.
- **Return the created object.** Callers often need its identifier for a response or an event. Returning it is simpler than making them search the container afterward.
- **Use Creator for reconstruction carefully.** When a repository rebuilds a schedule from rows, it should not call `book()` (which would re-run validations meant for new bookings). Provide a separate, clearly named path for rehydration.

## Known uses

- In the Document Object Model (DOM), `Document.createElement()` creates elements that belong to that document, since the document owns its nodes.
- Larman's point-of-sale case study has the `Sale` create `SalesLineItem` instances, the canonical illustration of the pattern.
- Domain-driven design codebases commonly give aggregate roots methods such as `order.addLine(...)` that construct child entities internally.

## Related patterns

- [Information Expert](../information-expert/): when the creator holds the initializing data, Creator is a special case of Expert.
- [Low Coupling](../low-coupling/): the underlying goal; Creator chooses the class for which creation adds the least coupling.
- [Factory](../factory/): the alternative when creation is too complex or variable for a domain class.
- [Factory Method](../factory-method/): lets subclasses decide which concrete class a creator instantiates.
- [Abstract Factory](../abstract-factory/): creates families of related objects without naming concrete classes.
- [Builder](../builder/): separates step-by-step construction of a complex object from its representation.
- [Aggregate](../aggregate/): the domain-driven design boundary inside which the root acts as Creator.
- [Dependency Injection](../dependency-injection/): the right way to obtain collaborators that a class should use but not create.

## References and further reading

- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, 3rd edition, Prentice Hall, 2004. The original statement of Creator and its ordered list of conditions.
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The creational patterns used when Creator is not enough.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Aggregates, and factories for complex creation.
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. Item 1, "Consider static factory methods instead of constructors".
- Mark Seemann and Steven van Deursen, *Dependency Injection Principles, Practices, and Patterns*, Manning, 2019. On why services should be injected rather than created.
- Martin Fowler, "Inversion of Control Containers and the Dependency Injection pattern", 2004. <https://martinfowler.com/articles/injection.html>
- Wikipedia, "GRASP (object-oriented design)". <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
- Wikipedia, "Factory (object-oriented programming)". <https://en.wikipedia.org/wiki/Factory_(object-oriented_programming)>
