---
title: Specification
slug: specification
category: object-oriented-design
kind: pattern
summary: Wrap a business rule that answers "does this object qualify?" in its own object, so the rule can be named, combined with and, or, and not, and reused for checking, querying, and building.
aliases:
  - Specification object
  - Criteria
tags:
  - domain-driven-design
  - business-rules
  - predicates
  - composition
related:
  - composite
  - interpreter
  - query-object
  - repository
  - strategy
  - value-object
  - rules-engine
  - visitor
---

# Specification

## Summary

A specification is a small object with one question to answer: does this candidate satisfy the rule? It turns a business rule such as "orders eligible for same-day dispatch" into a named, testable thing, instead of a boolean expression copied across services, queries, and screens. Specifications combine with `and`, `or`, and `not`, so complex rules are built from simple ones, and the same rule can validate an object in memory, select matching objects from storage, or describe what a new object must look like.

## Also known as

Specification object. Many libraries and query APIs call the same idea Criteria (for example Hibernate's Criteria API and Doctrine's `Criteria` class), although those are usually closer to [Query Object](../query-object/) because they describe database queries rather than domain rules.

## Intent

Separate the statement of how to match a candidate from the candidate itself and from the code that uses the match. Give each business rule a name from the domain, make it a first-class value that can be passed around and combined, and use one definition of the rule everywhere it applies.

## Problem

Picture a warehouse management system for an online retailer. The business promises same-day dispatch for orders that are paid, placed before the 2 p.m. cutoff, shipping to the United States or Canada, and free of hazardous items (which need special handling and go out on a separate truck).

That rule shows up in at least four places. The checkout page shows a "ships today" badge. A scheduled job pulls all qualifying orders from the database at 2:05 p.m. and hands them to the picking team. The packing station double-checks an order before printing a label, because an order can be canceled or edited after it was picked. And the customer support dashboard filters orders the same way so agents can answer "why didn't mine ship today?"

In the first version, each place has its own copy:

```typescript
// checkout badge
const shipsToday = order.status === "paid" && order.placedAt < cutoff && ["US", "CA"].includes(order.shippingCountry) && !order.hasHazardousItems;

// nightly job
const rows = await db.query("SELECT * FROM orders WHERE status = 'paid' AND placed_at < ? AND shipping_country IN ('US','CA')", [cutoff]);
```

Spot the bug: the SQL version forgot the hazardous-items condition. Nobody noticed until a pallet of lithium batteries showed up on the wrong truck. Then marketing adds a rule that gold-tier customers get same-day dispatch until 4 p.m., and the change has to be made in four files written by three teams, with the SQL copy in a different language from the rest. The rule exists in the business, everyone talks about it by name, and yet the code has no single place that says what it is.

## Context and forces

- **Rules have names in the domain.** People say "same-day eligible", "overdue invoice", or "high-risk payment". Code that only has anonymous boolean expressions loses that vocabulary, which [Domain-Driven Design](https://en.wikipedia.org/wiki/Domain-driven_design) calls the ubiquitous language.
- **Rules are reused in different roles.** The same rule validates one object, selects many objects from storage, and sometimes guides the creation of a new object.
- **Rules change independently of the entities they judge.** The `Order` class should not grow a new method every time someone invents a new way to classify orders.
- **Rules are built from smaller rules.** "Same-day eligible" is a conjunction of four simpler conditions, each useful on its own.
- **Storage needs a different form than memory.** A database cannot run your TypeScript predicate; loading every row to filter in memory does not scale.
- **Indirection costs readability.** A one-off `if` on two fields is clearer than a class hierarchy, and many conditions never get reused.

## Solution

Create an object for each rule with a single predicate method, conventionally `isSatisfiedBy(candidate)`, that returns `true` or `false`. The method is a [predicate](https://en.wikipedia.org/wiki/Predicate_(mathematical_logic)) in the logician's sense: a statement about a candidate that is either true or false. Give each specification a name from the domain. Add combinators (`and`, `or`, `not`) that build composite specifications from simpler ones, following the laws of [Boolean algebra](https://en.wikipedia.org/wiki/Boolean_algebra).

Eric Evans and Martin Fowler, who first described the pattern, identify three uses:

1. **Validation**: check whether a single object meets a rule ("is this order still eligible?").
2. **Selection**: find all objects in a collection or store that meet a rule ("give me every eligible order").
3. **Building to order**: describe what a new object must satisfy, and let a generator or planner create one that fits ("assemble a shipment that satisfies these constraints").

The participants are:

- **Specification**: the interface with `isSatisfiedBy` and the combinator methods.
- **Leaf specifications**: concrete rules such as `IsPaid` or `ShipsTo`, each holding its own parameters (the cutoff time, the allowed countries).
- **Composite specifications**: `And`, `Or`, and `Not`, which hold other specifications and combine their answers. This is the [Composite](../composite/) pattern applied to rules.
- **Candidate**: the domain object being judged, which knows nothing about the specifications.
- **Clients**: services, [Repository](../repository/) implementations, and validators that receive a specification and ask it questions.

A specification is a natural [Value Object](../value-object/): immutable, defined by its parameters, safe to share.

## Structure

```mermaid
classDiagram
    class Specification~T~ {
        <<abstract>>
        +isSatisfiedBy(candidate) boolean
        +toSql() SqlFragment
        +and(other) Specification~T~
        +or(other) Specification~T~
        +not() Specification~T~
    }
    class IsPaid
    class PlacedBefore {
        -cutoff: Date
    }
    class ShipsTo {
        -countries: string[]
    }
    class AndSpecification {
        -left: Specification~T~
        -right: Specification~T~
    }
    class OrSpecification
    class NotSpecification {
        -inner: Specification~T~
    }
    Specification <|-- IsPaid
    Specification <|-- PlacedBefore
    Specification <|-- ShipsTo
    Specification <|-- AndSpecification
    Specification <|-- OrSpecification
    Specification <|-- NotSpecification
    AndSpecification o--> Specification : left, right
    OrSpecification o--> Specification : left, right
    NotSpecification o--> Specification : inner
    OrderRepository ..> Specification : findMatching(spec)
```

Leaf specifications hold parameters and evaluate one condition. Composite specifications hold other specifications and combine their results, so a rule like "paid and placed before the cutoff and not hazardous" becomes a small tree. Each node can answer two questions: "does this in-memory object satisfy you?" and "what SQL condition expresses you?" The repository takes any specification and turns it into a query, so the rule lives in exactly one place.

## Example

The base class supplies the combinators. Each specification implements an in-memory check and a translation to a parameterized SQL condition, so the same object serves validation and selection.

```typescript
export interface SqlFragment {
  text: string;
  params: readonly unknown[];
}

export abstract class Specification<T> {
  abstract isSatisfiedBy(candidate: T): boolean;
  abstract toSql(): SqlFragment;

  and(other: Specification<T>): Specification<T> {
    return new AndSpecification(this, other);
  }
  or(other: Specification<T>): Specification<T> {
    return new OrSpecification(this, other);
  }
  not(): Specification<T> {
    return new NotSpecification(this);
  }
}

class AndSpecification<T> extends Specification<T> {
  constructor(private readonly left: Specification<T>, private readonly right: Specification<T>) {
    super();
  }
  isSatisfiedBy(candidate: T): boolean {
    return this.left.isSatisfiedBy(candidate) && this.right.isSatisfiedBy(candidate);
  }
  toSql(): SqlFragment {
    const l = this.left.toSql();
    const r = this.right.toSql();
    return { text: `(${l.text} AND ${r.text})`, params: [...l.params, ...r.params] };
  }
}

class OrSpecification<T> extends Specification<T> {
  constructor(private readonly left: Specification<T>, private readonly right: Specification<T>) {
    super();
  }
  isSatisfiedBy(candidate: T): boolean {
    return this.left.isSatisfiedBy(candidate) || this.right.isSatisfiedBy(candidate);
  }
  toSql(): SqlFragment {
    const l = this.left.toSql();
    const r = this.right.toSql();
    return { text: `(${l.text} OR ${r.text})`, params: [...l.params, ...r.params] };
  }
}

class NotSpecification<T> extends Specification<T> {
  constructor(private readonly inner: Specification<T>) {
    super();
  }
  isSatisfiedBy(candidate: T): boolean {
    return !this.inner.isSatisfiedBy(candidate);
  }
  toSql(): SqlFragment {
    const i = this.inner.toSql();
    return { text: `(NOT ${i.text})`, params: i.params };
  }
}
```

The domain-specific rules are small, named, and parameterized. Each one knows its own column, so SQL details stay out of the services that use them.

```typescript
export type OrderStatus = "pending" | "paid" | "shipped" | "canceled";
export type CustomerTier = "standard" | "gold";

export interface Order {
  id: string;
  status: OrderStatus;
  placedAt: Date;
  shippingCountry: string;
  hasHazardousItems: boolean;
  customerTier: CustomerTier;
}

export class IsPaid extends Specification<Order> {
  isSatisfiedBy(order: Order): boolean {
    return order.status === "paid";
  }
  toSql(): SqlFragment {
    return { text: "status = ?", params: ["paid"] };
  }
}

export class PlacedBefore extends Specification<Order> {
  constructor(private readonly cutoff: Date) {
    super();
  }
  isSatisfiedBy(order: Order): boolean {
    return order.placedAt.getTime() < this.cutoff.getTime();
  }
  toSql(): SqlFragment {
    return { text: "placed_at < ?", params: [this.cutoff] };
  }
}

export class ShipsTo extends Specification<Order> {
  private readonly countries: ReadonlySet<string>;
  constructor(countries: readonly string[]) {
    super();
    if (countries.length === 0) throw new Error("ShipsTo needs at least one country");
    this.countries = new Set(countries);
  }
  isSatisfiedBy(order: Order): boolean {
    return this.countries.has(order.shippingCountry);
  }
  toSql(): SqlFragment {
    const list = [...this.countries];
    return { text: `shipping_country IN (${list.map(() => "?").join(", ")})`, params: list };
  }
}

export class ContainsHazardousItems extends Specification<Order> {
  isSatisfiedBy(order: Order): boolean {
    return order.hasHazardousItems;
  }
  toSql(): SqlFragment {
    return { text: "has_hazardous_items = TRUE", params: [] };
  }
}

export class IsTier extends Specification<Order> {
  constructor(private readonly tier: CustomerTier) {
    super();
  }
  isSatisfiedBy(order: Order): boolean {
    return order.customerTier === this.tier;
  }
  toSql(): SqlFragment {
    return { text: "customer_tier = ?", params: [this.tier] };
  }
}
```

The business rule now reads almost like the sentence the operations team would use. A factory function builds it for a given day, which keeps the clock out of the specifications themselves:

```typescript
export function sameDayDispatch(day: { standardCutoff: Date; goldCutoff: Date }): Specification<Order> {
  const beforeCutoff = new PlacedBefore(day.standardCutoff).or(
    new IsTier("gold").and(new PlacedBefore(day.goldCutoff)),
  );
  return new IsPaid()
    .and(beforeCutoff)
    .and(new ShipsTo(["US", "CA"]))
    .and(new ContainsHazardousItems().not());
}
```

The repository accepts any order specification and turns it into a query. It never needs a new method like `findPaidUnshippedNonHazardousOrdersBefore`:

```typescript
interface Database {
  query<R>(sql: string, params: readonly unknown[]): Promise<R[]>;
}

interface OrderRow {
  id: string;
  status: OrderStatus;
  placed_at: Date;
  shipping_country: string;
  has_hazardous_items: boolean;
  customer_tier: CustomerTier;
}

export class OrderRepository {
  constructor(private readonly db: Database) {}

  async findMatching(spec: Specification<Order>, limit = 500): Promise<Order[]> {
    const where = spec.toSql();
    const rows = await this.db.query<OrderRow>(
      `SELECT id, status, placed_at, shipping_country, has_hazardous_items, customer_tier
       FROM orders WHERE ${where.text} ORDER BY placed_at LIMIT ?`,
      [...where.params, limit],
    );
    return rows.map((r) => ({
      id: r.id,
      status: r.status,
      placedAt: r.placed_at,
      shippingCountry: r.shipping_country,
      hasHazardousItems: r.has_hazardous_items,
      customerTier: r.customer_tier,
    }));
  }
}
```

Here is the same specification used for selection by the dispatch job and for validation at the packing station:

```typescript
declare const db: Database;
declare function printLabel(order: Order): Promise<void>;
declare function moveToNextDayQueue(order: Order): Promise<void>;

const today = {
  standardCutoff: new Date("2026-12-11T14:00:00-05:00"),
  goldCutoff: new Date("2026-12-11T16:00:00-05:00"),
};
const eligible = sameDayDispatch(today);
const orders = new OrderRepository(db);

// Selection: the 2:05 p.m. job pulls every qualifying order in one query.
const batch = await orders.findMatching(eligible);

// Validation: the packing station rechecks each order, which may have changed since it was picked.
for (const order of batch) {
  if (eligible.isSatisfiedBy(order)) await printLabel(order);
  else await moveToNextDayQueue(order);
}
```

The bug from the problem section cannot recur: the hazardous-items condition exists once, and both the SQL and the in-memory check come from the same tree. Testing is direct too. Each leaf gets a handful of table-driven tests, and `sameDayDispatch` gets tests that read like the business rule ("a gold order placed at 3 p.m. to Canada qualifies"), with no database involved.

## When to use

- A business rule that classifies objects has a name in the domain and appears in more than one place, such as a UI badge, a batch job, and a validator.
- You need the same rule both to check one object and to select many from storage, and you want one definition to drive both.
- Rules are assembled from smaller conditions that are useful on their own, and users or configuration combine them (saved searches, eligibility rules, promotion targeting).
- A [Repository](../repository/) is sprouting a `findBy...` method for every combination of conditions.
- You want to test eligibility or validation rules as plain units without spinning up storage or a service.
- You need to describe the constraints for building a new object, for example the requirements a generated shipment, schedule, or container assignment must meet.

## When to not use

- The condition appears once and is two fields long. An inline `if` or a well-named method on the entity says the same thing with no extra types.
- The rule naturally belongs to the entity and depends only on its own state, like `order.isCanceled()`. A method on the [Domain Model](../domain-model/) object is simpler and keeps behavior with data.
- You mostly need flexible ad hoc database queries (sorting, joins, projections, paging). A [Query Object](../query-object/) or your query builder fits better; a specification describes a domain rule, not a whole query.
- Rules must be edited by nonprogrammers at run time or number in the hundreds with priorities and conflict resolution. That points toward a [Rules Engine](../rules-engine/).
- The algorithm returns something richer than a yes or no (a price, a route, a score). That is a [Strategy](../strategy/), not a specification.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Business rules get names and a single home, matching the language of the domain | More classes for what used to be one boolean expression |
| Rules compose with `and`, `or`, `not` into new rules without new code paths | In-memory and storage translations can drift apart unless both are tested |
| One definition serves validation, selection, and construction | Not every predicate translates to SQL; some force in-memory filtering |
| Repositories shrink to one `findMatching` method instead of a method per combination | Deep composite trees are harder to debug than a flat condition |
| Leaf rules are trivial to unit test and easy to reuse | Passing specifications into the persistence layer couples it to domain rule types |

The central tension is between expressiveness and directness. A flat boolean expression is easy to read once and hard to keep consistent across a codebase; a specification tree is consistent by construction and slightly harder to read in a debugger. The pattern earns its keep when a rule is named, reused, and changing. Keep leaf specifications tiny and obvious, give composites names through factory functions like `sameDayDispatch`, and make sure every specification that claims to translate to storage has a test proving the two forms agree.

## Implementation notes

- **Keep specifications pure.** `isSatisfiedBy` should read the candidate and its own parameters, nothing else. Pass the clock, the cutoff, or the tenant in through the constructor or a factory so that results are repeatable and tests need no mocking.
- **Test the translations against each other.** For each specification, run a set of fixture objects through `isSatisfiedBy` and through the SQL against a real test database, and assert that both return the same set. This catches drift such as time zone or `NULL` handling differences.
- **Decide what to do with untranslatable rules.** Some rules, like "the address passes the carrier's validation API", cannot become SQL. Either split the specification into a storage part and an in-memory part, or have `toSql` throw so a caller cannot silently get wrong results.
- **Consider a visitor instead of `toSql` on every class.** Putting the SQL inside each specification couples domain rules to one storage technology. Exposing the tree to a [Visitor](../visitor/), or to a translator that walks it, lets you add translations (SQL, a search index filter, a REST query string) without editing every rule. Entity Framework users often get this for free by having specifications expose LINQ expression trees.
- **Explain failures when users ask "why not?".** A variant returns a list of unsatisfied leaf names instead of a bare boolean. It is cheap to add to `And` and invaluable for support dashboards and validation messages.
- **Use functions for the lightweight form.** In TypeScript, `type Spec<T> = (candidate: T) => boolean` plus small `and`/`or`/`not` helpers gives you composable in-memory rules with almost no ceremony. Move to objects when you need translation, names for logging, or parameters you can inspect.
- **Subsumption is an advanced option.** Evans and Fowler describe asking whether one specification is more general than another ("does every order satisfying A also satisfy B?"). It is useful for caching and for comparing requirements, and real implementations restrict it to simple leaf types because the general case is hard.
- **Watch the tree's shape.** A specification tree is a tiny [Interpreter](../interpreter/) for a Boolean language. If users can build arbitrary trees, cap the depth and validate the leaf types you accept before translating them into queries.

## Known uses

- Spring Data JPA provides a `Specification<T>` interface with `and`, `or`, `not`, and `where` combinators, which repositories accept through `JpaSpecificationExecutor`.
- Ardalis.Specification is a widely used .NET library that implements the pattern on top of Entity Framework Core; Microsoft's eShopOnWeb reference application uses it.
- Microsoft's guide to .NET microservices architecture describes implementing the Specification pattern with Entity Framework Core repositories.
- Evans's *Domain-Driven Design* builds its main examples around shipping and cargo routing, where specifications describe routing requirements that generated itineraries must satisfy.

## Related patterns

- [Composite](../composite/): the structure behind `And`, `Or`, and `Not`; a specification tree is a composite of predicates.
- [Interpreter](../interpreter/): a specification tree is a small interpreter for Boolean expressions over domain objects.
- [Query Object](../query-object/): represents a database query as an object; a specification represents a domain rule that may be translated into a query.
- [Repository](../repository/): the most common consumer, accepting a specification instead of a growing list of finder methods.
- [Strategy](../strategy/): also an object holding behavior, but it chooses among algorithms that compute results; a specification only answers yes or no.
- [Value Object](../value-object/): specifications should be immutable values defined by their parameters.
- [Visitor](../visitor/): a clean way to translate a specification tree to SQL or other query languages without putting storage code in every rule.
- [Rules Engine](../rules-engine/): the heavier alternative when rules are many, externally edited, or need conflict resolution.

## References and further reading

- Eric Evans and Martin Fowler, "Specifications", 1997. The paper that first described the pattern, including validation, selection, building to order, and subsumption. <https://martinfowler.com/apsupp/spec.pdf>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Presents Specification in the chapter "Making Implicit Concepts Explicit" and develops combinable specifications in the discussion of supple design. <https://www.domainlanguage.com/ddd/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. See "Query Object" and "Repository". <https://martinfowler.com/eaaCatalog/queryObject.html>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. See "Composite" and "Interpreter".
- Microsoft, "Implement the infrastructure persistence layer with Entity Framework Core", .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-implementation-entity-framework-core>
- Spring Data JPA reference documentation, "Specifications". <https://docs.spring.io/spring-data/jpa/reference/jpa/specifications.html>
- Steve Smith and contributors, Ardalis.Specification. <https://github.com/ardalis/Specification>
- Wikipedia, "Specification pattern". <https://en.wikipedia.org/wiki/Specification_pattern>
