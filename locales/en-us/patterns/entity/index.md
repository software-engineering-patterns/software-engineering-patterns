---
title: Entity
slug: entity
category: domain-driven-design
kind: pattern
summary: Model a domain object that is defined by a continuous identity through time and state changes, rather than by its attributes.
aliases:
  - Reference Object
tags:
  - domain-modeling
  - tactical-design
  - identity
  - object-oriented-design
related:
  - value-object
  - aggregate
  - identity-field
  - repository
  - domain-model
  - factory
  - identity-map
  - domain-event
---

# Entity

## Summary

An entity is a domain object whose identity matters more than its attributes. A customer who changes their name, email, and address is still the same customer; two customers who happen to have the same name are still two customers. You give an entity a stable identifier, compare entities by that identifier, and let its attributes change over a lifecycle while the identity stays fixed.

## Also known as

Reference Object (Martin Fowler's term in *Patterns of Enterprise Application Architecture*, as opposed to a value object). The word "entity" also appears in [entity-relationship modeling](https://en.wikipedia.org/wiki/Entity%E2%80%93relationship_model) and in object-relational mapping (ORM) frameworks such as Entity Framework, where it means "a class mapped to a table." That is a persistence notion; the domain-driven design (DDD) entity is a modeling decision about identity, and many ORM "entities" are better modeled as value objects.

## Intent

Represent things that the domain tracks as individuals over time, so that the software can follow one thing through all its changes, tell apart things that look alike, and keep the rules about how that thing may change in one place.

## Problem

A loyalty program stores members as plain records keyed by email address. It works until a member changes their email. The support team updates the record, and suddenly the member's points history, which was keyed by the old email, belongs to nobody. Another member signs up with the recycled address of a closed account and inherits that person's points. A data migration merges two "duplicate" members who share a name and birth date, and they are in fact twins.

Every one of those bugs has the same cause: the system confused *what a member looks like* with *which member it is*. Attributes such as email, name, and address can change, and different individuals can share them. The program needs a notion of sameness that survives change and does not depend on coincidence.

A second, quieter problem sits in the same code. Updates to members are scattered across controllers and scripts that set fields directly: `member.tier = "gold"`, `member.status = "closed"`. Nothing stops a closed member from earning points, or a tier from being set without the qualifying spend. The record has identity in the database, but no behavior guarding its lifecycle.

## Context and forces

- **Some things are tracked as individuals.** The domain cares which customer, which shipment, which bank account, not just about the values they hold.
- **Attributes change.** Names, addresses, statuses, and balances change, sometimes often; the thing must remain recognizable throughout.
- **Lookalikes exist.** Two orders for the same items at the same price are still two orders.
- **Identity must be stable across systems and time.** The same member appears in the database, in events, in other [Bounded Contexts](../bounded-context/), and in support tickets years later.
- **Identity is expensive.** Every entity needs ID generation, lookup, lifecycle management, and care about concurrent modification. Making everything an entity multiplies that cost.
- **Lifecycle rules belong somewhere.** "A closed account cannot earn points" is a rule about one individual's state over time.

## Solution

When an object is distinguished by its identity rather than its attributes, make that identity primary in the model. Keep the class definition focused on lifecycle continuity and identity: give it an identifier that is unique within the relevant scope and never changes, define equality in terms of that identifier only, and let the attributes evolve through methods that enforce the domain's rules.

The key decisions are:

- **Where the identity comes from.** The domain may supply one (a passport number, a vehicle identification number), the application may generate one (a [UUID](https://en.wikipedia.org/wiki/Universally_unique_identifier), usually generated early so the entity has its identity before it is saved), or the database may assign one (an auto-increment key, which means the entity has no identity until it is persisted). Prefer IDs that the application controls.
- **What equality means.** Two entity objects are the same entity if and only if they have the same identifier and type. Attribute values are irrelevant to sameness.
- **What may change, and how.** Expose intention-revealing methods (`changeEmail`, `close`, `earnPoints`) rather than setters, and enforce lifecycle rules inside them.
- **What is a value instead.** Move descriptive attributes into [Value Objects](../value-object/) (`EmailAddress`, `PostalAddress`, `Points`) so the entity is a thin identity-and-lifecycle shell around well-behaved values.

The participants are:

- **The entity**: identity, lifecycle state, and behavior.
- **The identifier**: often its own small value type so IDs of different entities cannot be mixed up.
- **Value objects**: the attributes the entity holds.
- **A [Repository](../repository/)**: finds and stores entities by identity.
- **A [Factory](../factory/)** or creation method: assigns identity and establishes the initial valid state.

## Structure

```mermaid
classDiagram
    class Member {
        +MemberId id
        -EmailAddress email
        -Tier tier
        -MemberStatus status
        -Points balance
        +changeEmail(EmailAddress)
        +earn(Points)
        +close(reason)
        +equals(Member) bool
    }
    class MemberId {
        +string value
    }
    class EmailAddress {
        +string value
    }
    class Points {
        +number amount
        +add(Points) Points
    }
    Member --> MemberId : identified by
    Member --> EmailAddress
    Member --> Points
    MemberRepository ..> Member : finds by MemberId
```

The `Member` entity is identified by a `MemberId` that never changes. Its email, tier, and points balance are value objects that are replaced, not mutated, when they change. The repository finds members by ID, never by email, so a changed email cannot orphan anything that references the member.

## Example

```typescript
// Identity as its own type, so a MemberId cannot be passed where an OrderId is expected.
export class MemberId {
  private constructor(readonly value: string) {}
  static generate(): MemberId {
    return new MemberId(crypto.randomUUID());
  }
  static from(value: string): MemberId {
    if (!/^[0-9a-f-]{36}$/.test(value)) throw new Error(`Invalid member id: ${value}`);
    return new MemberId(value);
  }
  equals(other: MemberId): boolean {
    return this.value === other.value;
  }
}

// Value objects: compared by value, immutable.
export class EmailAddress {
  private constructor(readonly value: string) {}
  static parse(raw: string): EmailAddress {
    const normalized = raw.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalized)) throw new Error(`Invalid email: ${raw}`);
    return new EmailAddress(normalized);
  }
}

export class Points {
  constructor(readonly amount: number) {
    if (!Number.isInteger(amount) || amount < 0) throw new Error("Points must be a non-negative integer");
  }
  add(other: Points): Points {
    return new Points(this.amount + other.amount);
  }
}

type Tier = "standard" | "silver" | "gold";
type MemberStatus = "active" | "closed";

export type MemberEvent =
  | { type: "MemberEmailChanged"; memberId: string; from: string; to: string }
  | { type: "PointsEarned"; memberId: string; points: number; balance: number }
  | { type: "MemberPromoted"; memberId: string; tier: Tier }
  | { type: "MemberClosed"; memberId: string; reason: string };

export interface MemberSnapshot {
  id: string;
  email: string;
  tier: Tier;
  status: MemberStatus;
  balance: number;
  lifetimePoints: number;
}

export class Member {
  private readonly pending: MemberEvent[] = [];

  private constructor(
    readonly id: MemberId,
    private email: EmailAddress,
    private tier: Tier,
    private status: MemberStatus,
    private balance: Points,
    private lifetimePoints: Points,
  ) {}

  // Creation: identity is assigned here, before the member is ever saved.
  static enroll(email: EmailAddress): Member {
    return new Member(MemberId.generate(), email, "standard", "active", new Points(0), new Points(0));
  }

  // Reconstitution from storage: no rules re-run, no events raised.
  static fromSnapshot(s: MemberSnapshot): Member {
    return new Member(
      MemberId.from(s.id), EmailAddress.parse(s.email), s.tier, s.status,
      new Points(s.balance), new Points(s.lifetimePoints),
    );
  }

  changeEmail(next: EmailAddress): void {
    this.ensureActive();
    if (next.value === this.email.value) return;
    this.pending.push({ type: "MemberEmailChanged", memberId: this.id.value, from: this.email.value, to: next.value });
    this.email = next;
  }

  earn(points: Points): void {
    this.ensureActive();
    this.balance = this.balance.add(points);
    this.lifetimePoints = this.lifetimePoints.add(points);
    this.pending.push({ type: "PointsEarned", memberId: this.id.value, points: points.amount, balance: this.balance.amount });
    this.promoteIfQualified();
  }

  close(reason: string): void {
    if (this.status === "closed") return;
    this.status = "closed";
    this.pending.push({ type: "MemberClosed", memberId: this.id.value, reason });
  }

  equals(other: Member): boolean {
    return this.id.equals(other.id); // identity, never attributes
  }

  pullEvents(): MemberEvent[] {
    return this.pending.splice(0, this.pending.length);
  }

  toSnapshot(): MemberSnapshot {
    return {
      id: this.id.value, email: this.email.value, tier: this.tier, status: this.status,
      balance: this.balance.amount, lifetimePoints: this.lifetimePoints.amount,
    };
  }

  private promoteIfQualified(): void {
    const next: Tier = this.lifetimePoints.amount >= 50_000 ? "gold"
      : this.lifetimePoints.amount >= 10_000 ? "silver" : "standard";
    if (next !== this.tier && next !== "standard") {
      this.tier = next;
      this.pending.push({ type: "MemberPromoted", memberId: this.id.value, tier: next });
    }
  }

  private ensureActive(): void {
    if (this.status !== "active") throw new Error(`Member ${this.id.value} is closed`);
  }
}
```

Using it shows the identity doing its job. The member changes email and still keeps their points, and two members with identical attributes stay distinct.

```typescript
interface MemberRepository {
  findById(id: MemberId): Promise<Member | undefined>;
  save(member: Member): Promise<void>;
}

async function recordPurchase(members: MemberRepository, memberId: string, spendCents: number): Promise<void> {
  const member = await members.findById(MemberId.from(memberId));
  if (!member) throw new Error(`No member ${memberId}`);
  member.earn(new Points(Math.floor(spendCents / 100)));
  await members.save(member);
}

const ana = Member.enroll(EmailAddress.parse("ana@example.com"));
ana.earn(new Points(12_000));
ana.changeEmail(EmailAddress.parse("ana.lima@example.com"));
console.log(ana.toSnapshot().tier); // "silver": history followed the identity, not the email

const twinA = Member.enroll(EmailAddress.parse("twins@example.com"));
const twinB = Member.enroll(EmailAddress.parse("twins@example.com"));
console.log(twinA.equals(twinB)); // false: same attributes, different individuals

const reloaded = Member.fromSnapshot(ana.toSnapshot());
console.log(reloaded.equals(ana)); // true: different object in memory, same entity
```

Note the separation between `enroll` and `fromSnapshot`. Creating a new member is a domain event with rules; loading an existing one is not, so reconstitution skips validation that only applies to new members and raises no events. And notice that `twinA` and `twinB` share an email here only to make the point; whether email must be unique across members is a separate rule that a single entity cannot enforce on its own, because it spans many members (see [Domain Service](../domain-service/) and [Aggregate](../aggregate/)).

## When to use

- The domain tracks an individual thing over time: customers, accounts, orders, shipments, policies, patients, devices.
- Two objects with identical attributes must still be treated as different.
- Other objects, other contexts, or external parties need to refer to this thing by a stable reference.
- The thing has a lifecycle with states and rules about allowed transitions.
- Changes to it need auditing, versioning, or concurrency control.

## When to not use

- When only the value matters: money amounts, date ranges, addresses as written on a label, colors, measurements. Use a [Value Object](../value-object/).
- Just because the object is stored in its own database table. Persistence shape does not decide identity; an order line can be a value inside an order even if it has its own row.
- When the "identity" is really a natural key that can change, such as an email or a phone number. Use a surrogate identifier and keep the natural key as an attribute.
- For read-only projections and reports. They usually need an ID for lookup but have no lifecycle or behavior; a plain data structure or [Data Transfer Object](../data-transfer-object/) is enough.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Tracks individuals correctly through change | Requires ID generation, lookup, and lifecycle management |
| Lifecycle rules live with the thing they govern | Mutable state invites concurrency conflicts |
| Stable references across contexts and over time | Overuse turns simple values into heavyweight objects |
| Equality is unambiguous and cheap | Identity must be kept consistent across copies and caches |
| Natural home for events about what happened to it | Easy to degrade into a bag of setters with no behavior |

The central tension is between identity and simplicity. Identity is what makes an entity useful, and it is also what makes it costly: mutable, shared, persisted, concurrently edited. The best entity models keep the entity itself thin (an ID, a lifecycle, and the rules that guard transitions) and push descriptive data into immutable value objects. When in doubt, model a concept as a value first and promote it to an entity only when the domain truly tracks it as an individual.

## Implementation notes

- **Generate IDs in the application.** UUIDs or similar let you create an entity, reference it in events, and save it in one step, without a round-trip to the database for an auto-increment key.
- **Type your IDs.** A `MemberId` class or a branded string type prevents passing an order ID where a member ID belongs.
- **Equality by ID, not by reference.** Two in-memory objects loaded separately can represent the same entity. An [Identity Map](../identity-map/) keeps one object per ID within a unit of work, if you need that guarantee.
- **Avoid public setters.** Name operations after domain actions so the [Ubiquitous Language](../ubiquitous-language/) shows up in the API and rules have one home. An entity with only getters and setters is a symptom of an [Anemic Domain Model](../anemic-domain-model/).
- **Separate creation from reconstitution.** Validate and raise events on creation; skip both when loading from storage.
- **Mind the scope of uniqueness.** An order line number is unique only within its order. Such local identities belong to entities inside an [Aggregate](../aggregate/), referenced through the aggregate root.
- **Concurrency.** Add a version number and use [Optimistic Concurrency Control](../optimistic-concurrency-control/) when several users can edit the same entity.
- **Persistence mapping.** An [Identity Field](../identity-field/) stores the entity's ID in its database row; the mapping should not dictate the model.

## Known uses

- Evans's *Domain-Driven Design* uses entities such as cargo, customers, and voyages in its shipping example, and contrasts them with value objects.
- Microsoft's .NET microservices guidance shows entity base classes with identity-based equality in its eShopOnContainers reference application.
- Java Persistence API (JPA) and Entity Framework Core both map objects with identifiers to database rows, and many DDD codebases build domain entities on top of them while keeping persistence concerns at the edges.

## Related patterns

- [Value Object](../value-object/): the counterpart defined by attributes; most attributes of an entity should be value objects.
- [Aggregate](../aggregate/): a cluster of entities and values with one entity as its root and consistency boundary.
- [Repository](../repository/): stores and retrieves entities by identity.
- [Factory](../factory/): creates entities in a valid initial state and assigns identity.
- [Identity Field](../identity-field/): the persistence pattern for saving an entity's ID.
- [Identity Map](../identity-map/): ensures one in-memory object per entity identity within a session.
- [Domain Event](../domain-event/): records what happened to an entity in its lifecycle.
- [Domain Model](../domain-model/): the overall model in which entities live.

## References and further reading

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, chapter 5, "A Model Expressed in Software". <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, chapter 5, "Entities". <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002.
- Martin Fowler, "EvansClassification", martinfowler.com. <https://martinfowler.com/bliki/EvansClassification.html>
- Microsoft, "Design a microservice domain model", .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model>
- Microsoft, "Using tactical DDD to design microservices", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/tactical-ddd>
- Scott Millett and Nick Tune, *Patterns, Principles, and Practices of Domain-Driven Design*, Wrox, 2015. <https://www.wiley.com/en-us/Patterns%2C+Principles%2C+and+Practices+of+Domain+Driven+Design-p-9781118714706>
- Wikipedia, "Identity (object-oriented programming)". <https://en.wikipedia.org/wiki/Identity_(object-oriented_programming)>
