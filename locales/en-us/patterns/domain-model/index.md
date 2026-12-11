---
title: Domain Model
slug: domain-model
category: enterprise-application
kind: pattern
summary: Represent the business as a web of objects that hold both data and the rules that govern it, so complex logic lives with the concepts it belongs to.
aliases:
  - Rich domain model
tags:
  - poeaa
  - domain-logic
  - object-oriented
  - domain-driven-design
related:
  - transaction-script
  - table-module
  - service-layer
  - data-mapper
  - active-record
  - anemic-domain-model
  - aggregate
  - value-object
---

# Domain Model

## Summary

A domain model is an object model of the business in which each object carries both its data and the behavior that applies to it. Instead of procedures that fetch rows and make decisions, you have `Subscription`, `Plan`, and `Invoice` objects that know how to upgrade, prorate, and settle themselves. It is the pattern to reach for when business rules are numerous, interacting, and changing, and it is the foundation that [domain-driven design](https://en.wikipedia.org/wiki/Domain-driven_design) builds on.

## Also known as

Rich domain model, to contrast it with the [Anemic Domain Model](../anemic-domain-model/) anti-pattern, where objects hold data but no behavior.

## Intent

Put each business rule on the object that owns the data it needs, so that rules are defined once, compose through ordinary method calls and polymorphism, and can be tested in memory without a database.

## Problem

You run billing for a software-as-a-service product. A customer's subscription can be on a monthly or annual plan, can be upgraded or downgraded mid-cycle, can be paused, and can carry a coupon. Upgrades are prorated by the day. Downgrades take effect at the next renewal. Paused subscriptions cannot be upgraded. Annual plans get two months free. Coupons apply to some plans and not others, and some expire after three billing cycles.

You started with procedures: `upgradeSubscription`, `renewSubscription`, `applyCoupon`. Each one loads rows, checks status, computes money, and writes rows. Now the proration rule appears in three procedures, written slightly differently in each. The "paused subscriptions cannot change plan" rule is enforced in `upgradeSubscription` and forgotten in the admin tool. A bug report says an annual customer was charged a monthly proration, and fixing it means finding every place that computes a daily rate.

The rules are not hard individually. They are hard because they interact, and procedural code gives them no single home.

## Context and forces

- **Rules interact.** Proration depends on the plan, the billing interval, the coupon, and the subscription's status. Changing one affects the others.
- **Rules change often.** The pricing team will add a plan type or a promotion every quarter.
- **Consistency matters.** Every path that changes a subscription must apply the same rules, including the admin tool and the batch renewal job.
- **Testability.** You want to test "upgrade on day 10 of a 30-day cycle" in milliseconds, without a database.
- **Persistence is a separate concern.** A relational schema optimized for storage and reporting rarely matches the shape that makes behavior easy to express. That gap is the [object-relational impedance mismatch](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch).
- **Cost of entry.** A domain model needs mapping infrastructure, design skill, and a shared understanding of the business. It is overkill for simple data entry.

## Solution

Model the business concepts as classes. Give each class the data it owns and the operations that change or interpret that data. Let objects collaborate: a `Subscription` asks its `Plan` for a price and asks a `Money` value to prorate itself. Enforce invariants inside the objects, so an invalid state cannot be reached through any path. Keep persistence out of the model: load and save objects through a [Data Mapper](../data-mapper/) or [Repository](../repository/), or, for models that closely match the tables, use [Active Record](../active-record/).

The participants are:

- **Entities**: objects with identity and a life cycle, such as `Subscription` and `Customer`. See [Entity](../entity/).
- **Value objects**: immutable values compared by content, such as `Money` or `BillingPeriod`. See [Value Object](../value-object/) and [Money](../money/).
- **Policies and strategies**: interchangeable rules, such as different proration policies per plan, often implemented with [Strategy](../strategy/).
- **Persistence boundary**: mappers or repositories that load and store objects, so the model does not know about SQL.
- **Coordinating layer**: a [Service Layer](../service-layer/) or application service that loads objects, calls their methods, and commits the transaction.

The model is the place where a business expert's vocabulary appears directly in code. When the pricing team says "a paused subscription cannot change plan", there is a `changePlan` method on `Subscription` that refuses when paused.

## Structure

```mermaid
classDiagram
    class Subscription {
      +id
      +status
      +changePlan(plan, on) Money
      +pause()
      +renew(on) Invoice
    }
    class Plan {
      +code
      +interval
      +price: Money
      +rank
    }
    class Money {
      +amountCents
      +currency
      +add(Money) Money
      +multiply(ratio) Money
    }
    class BillingPeriod {
      +start
      +end
      +fractionRemaining(on) number
    }
    class Invoice
    Subscription --> Plan : current
    Subscription --> BillingPeriod : period
    Plan --> Money
    Subscription ..> Invoice : creates
```

`Subscription` is the entity that owns the rules about its own life cycle. It delegates price questions to `Plan`, time arithmetic to `BillingPeriod`, and currency arithmetic to `Money`. Each class is small and focused, and the interesting behavior emerges from their collaboration. No class in the diagram knows about the database.

## Example

```typescript
export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}

export class Money {
  private constructor(readonly amountCents: number, readonly currency: string) {}
  static of(amountCents: number, currency: string): Money {
    if (!Number.isInteger(amountCents)) throw new DomainError("Money must be whole cents");
    return new Money(amountCents, currency);
  }
  subtract(other: Money): Money {
    this.assertSameCurrency(other);
    return Money.of(this.amountCents - other.amountCents, this.currency);
  }
  multiply(ratio: number): Money {
    return Money.of(Math.round(this.amountCents * ratio), this.currency);
  }
  isPositive(): boolean {
    return this.amountCents > 0;
  }
  private assertSameCurrency(other: Money): void {
    if (other.currency !== this.currency) throw new DomainError("Currency mismatch");
  }
}

const DAY_MS = 86_400_000;

export class BillingPeriod {
  constructor(readonly start: Date, readonly end: Date) {
    if (end <= start) throw new DomainError("Billing period must end after it starts");
  }
  fractionRemaining(on: Date): number {
    const total = (this.end.getTime() - this.start.getTime()) / DAY_MS;
    const left = Math.max(0, (this.end.getTime() - on.getTime()) / DAY_MS);
    return Math.ceil(left) / Math.round(total);
  }
  next(interval: "month" | "year"): BillingPeriod {
    const end = new Date(this.end);
    if (interval === "month") end.setUTCMonth(end.getUTCMonth() + 1);
    else end.setUTCFullYear(end.getUTCFullYear() + 1);
    return new BillingPeriod(this.end, end);
  }
}

export class Plan {
  constructor(
    readonly code: string,
    readonly interval: "month" | "year",
    readonly price: Money,
    readonly rank: number, // higher rank = more expensive tier
  ) {}
  isUpgradeFrom(other: Plan): boolean {
    return this.rank > other.rank;
  }
}

export interface InvoiceLine { description: string; amount: Money }

export class Subscription {
  private pendingPlan: Plan | null = null;

  constructor(
    readonly id: string,
    readonly customerId: string,
    private plan: Plan,
    private period: BillingPeriod,
    private status: "active" | "paused" | "canceled",
  ) {}

  get currentPlan(): Plan { return this.plan; }
  get scheduledPlan(): Plan | null { return this.pendingPlan; }

  /** Upgrades apply now and return the prorated charge; downgrades wait for renewal. */
  changePlan(newPlan: Plan, on: Date): InvoiceLine | null {
    if (this.status !== "active") throw new DomainError(`Cannot change plan while ${this.status}`);
    if (newPlan.code === this.plan.code) throw new DomainError("Already on this plan");
    if (newPlan.interval !== this.plan.interval) throw new DomainError("Switch billing interval at renewal");

    if (!newPlan.isUpgradeFrom(this.plan)) {
      this.pendingPlan = newPlan;
      return null;
    }
    const remaining = this.period.fractionRemaining(on);
    const charge = newPlan.price.subtract(this.plan.price).multiply(remaining);
    this.plan = newPlan;
    this.pendingPlan = null;
    return charge.isPositive()
      ? { description: `Upgrade to ${newPlan.code}, prorated`, amount: charge }
      : null;
  }

  pause(): void {
    if (this.status !== "active") throw new DomainError(`Cannot pause while ${this.status}`);
    this.status = "paused";
  }

  renew(on: Date): InvoiceLine {
    if (this.status !== "active") throw new DomainError(`Cannot renew while ${this.status}`);
    if (on < this.period.end) throw new DomainError("Period has not ended yet");
    if (this.pendingPlan) {
      this.plan = this.pendingPlan;
      this.pendingPlan = null;
    }
    this.period = this.period.next(this.plan.interval);
    return { description: `${this.plan.code} renewal`, amount: this.plan.price };
  }
}
```

The model in use, first from a [Service Layer](../service-layer/) operation and then from a plain unit test:

```typescript
interface SubscriptionRepository {
  get(id: string): Promise<Subscription>;
  save(subscription: Subscription): Promise<void>;
}
interface PlanCatalog { byCode(code: string): Promise<Plan> }
interface Billing { charge(customerId: string, line: InvoiceLine): Promise<void> }

export async function changePlan(
  deps: { subscriptions: SubscriptionRepository; plans: PlanCatalog; billing: Billing },
  subscriptionId: string,
  planCode: string,
): Promise<void> {
  const subscription = await deps.subscriptions.get(subscriptionId);
  const plan = await deps.plans.byCode(planCode);
  const charge = subscription.changePlan(plan, new Date()); // all the rules live here
  await deps.subscriptions.save(subscription);
  if (charge) await deps.billing.charge(subscription.customerId, charge);
}

// In-memory test, no database involved.
const usd = (cents: number) => Money.of(cents, "USD");
const basic = new Plan("basic", "month", usd(1_000), 1);
const pro = new Plan("pro", "month", usd(4_000), 2);
const sub = new Subscription(
  "sub_1", "cus_1", basic,
  new BillingPeriod(new Date("2026-03-01T00:00:00Z"), new Date("2026-03-31T00:00:00Z")),
  "active",
);
const line = sub.changePlan(pro, new Date("2026-03-16T00:00:00Z"));
console.assert(line?.amount.amountCents === 1_500, "half a cycle of a $30 difference");
```

Every path that changes a plan, whether the customer portal, the admin tool, or a support script, goes through `Subscription.changePlan`. The rule that paused subscriptions cannot change plan exists in exactly one place, and the test for proration runs in microseconds. The service function is short because the model does the thinking.

## When to use

- The business rules are complex, numerous, and interact with each other: pricing, eligibility, scheduling, underwriting, claims, billing.
- The same rules must be enforced consistently from many entry points.
- Rules change frequently and you want each change to land in one place.
- You want fast, database-free unit tests for business behavior.
- The team can invest in modeling and has access to people who understand the business.
- The system is expected to live and grow for years.

## When to not use

- The application is mostly forms over data: create, read, update, delete with light validation. A [Transaction Script](../transaction-script/) or [Table Module](../table-module/) is cheaper and clearer.
- The work is dominated by reporting, bulk set-based updates, or analytics, where SQL is the natural language and loading objects one by one is slow.
- The team lacks object-oriented design experience and there is no time to build it; a poorly designed domain model is worse than good procedural code.
- Your "domain model" would be classes with getters and setters while the logic stays in services. That is an [Anemic Domain Model](../anemic-domain-model/): pay for the mapping and get none of the benefit.
- A short-lived prototype or integration glue where the rules will never be revisited.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Each rule lives in one place, next to the data it uses | Higher upfront cost in design, mapping, and infrastructure |
| Handles growing and interacting complexity gracefully | Requires object-oriented design skill and domain knowledge |
| Business behavior is testable in memory | Object-relational mapping adds complexity and performance traps (N+1 queries, lazy loading surprises) |
| Polymorphism and value objects remove conditional sprawl | Set-based operations and reports fit awkwardly |
| Code speaks the business vocabulary | Easy to over-engineer for simple domains |
| Invariants cannot be bypassed by forgetful callers | Object graphs can grow large and slow to load if boundaries are not drawn |

The central tension is complexity against cost. Fowler presents the three domain logic patterns as points on a curve: Transaction Script is cheapest for simple logic, but its effort climbs steeply as complexity grows, while Domain Model costs more to start and grows much more slowly. The hard part is knowing where you are on the curve. If you see rules duplicated across procedures, conditionals switching on the same type code in many places, or bugs from rules applied inconsistently, the domain has outgrown procedures.

## Implementation notes

- **Keep persistence out.** Use a [Data Mapper](../data-mapper/) (most object-relational mappers, such as Hibernate, Entity Framework Core, or TypeORM's data mapper mode) so the model can be tested without a database. [Active Record](../active-record/) is acceptable when the model mirrors the tables closely.
- **Draw boundaries.** Group objects that must change together into an [Aggregate](../aggregate/) with a single root, and load or save the aggregate as a unit. This keeps object graphs small and transactions short.
- **Use value objects generously.** `Money`, `BillingPeriod`, and `EmailAddress` remove whole categories of bugs and make methods read like the business language.
- **Avoid exposing setters.** Public setters invite callers to bypass rules. Expose intention-revealing methods such as `pause()` and `changePlan()` instead.
- **Keep the service layer thin.** Application services should load, call, and save. If they contain `if` statements about business rules, those rules probably belong in the model.
- **Watch query performance.** Use [Lazy Load](../lazy-load/) carefully, and write read-only queries for screens and reports directly, bypassing the model. That split is the starting point of [Command Query Responsibility Segregation](../command-query-responsibility-segregation/).

## Known uses

- Fowler's PoEAA describes the pattern and contrasts it with Transaction Script and Table Module using a revenue recognition example.
- Eric Evans's *Domain-Driven Design* builds an entire design approach on a rich domain model, with a shipping and cargo routing example.
- Microsoft's eShopOnContainers reference application implements its ordering microservice with a DDD-style domain model, documented in the .NET microservices architecture guide.
- Ruby on Rails applications that put behavior on their Active Record models are a lightweight form of the pattern.

## Related patterns

- [Transaction Script](../transaction-script/): the procedural alternative; simpler for simple logic, harder to grow.
- [Table Module](../table-module/): one class per table over record sets; a middle ground between the two.
- [Anemic Domain Model](../anemic-domain-model/): the anti-pattern of domain classes stripped of behavior.
- [Service Layer](../service-layer/): the coordinating layer that defines operations and transaction boundaries around the model.
- [Data Mapper](../data-mapper/): keeps the model independent of the database.
- [Active Record](../active-record/): simpler persistence for models that mirror the schema.
- [Repository](../repository/): a collection-like interface for loading and saving aggregates.
- [Aggregate](../aggregate/), [Entity](../entity/), [Value Object](../value-object/): the building blocks domain-driven design uses to structure a domain model.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, chapters 2 and 9. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Domain Model", PoEAA catalog. <https://martinfowler.com/eaaCatalog/domainModel.html>
- Martin Fowler, "AnemicDomainModel", martinfowler.com, 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. <https://www.domainlanguage.com/ddd/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013. <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Microsoft, "Design a microservice domain model", .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. A functional take on the same goals. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Wikipedia, "Domain model". <https://en.wikipedia.org/wiki/Domain_model>
