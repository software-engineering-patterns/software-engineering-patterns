---
title: Change Value to Reference
slug: change-value-to-reference
category: refactorings
kind: refactoring
summary: When many copies of a data object really stand for one real-world thing, replace the copies with references to a single shared instance obtained from a repository.
aliases: []
tags:
  - refactoring
  - identity
  - data
  - repository
related:
  - change-reference-to-value
  - entity
  - repository
  - identity-map
  - value-object
  - registry
  - flyweight
  - global-data
---

# Change Value to Reference

## Summary

Change Value to Reference replaces several copies of the same logical object with one shared instance. Instead of each order building its own `Customer` object from the customer's data, every order asks a repository for "customer C-17" and gets the same object back. An update to that customer is then visible everywhere it is used, because there is only one of it. This is the inverse of [Change Reference to Value](../change-reference-to-value/), and Martin Fowler describes both in the chapter on organizing data in *Refactoring*.

## Motivation

A data structure often contains several records that refer to the same logical thing. Ten orders placed by the same customer each carry customer data. You can represent that customer in two ways. Each order can hold its own copy, as a value. Or every order can point at one shared customer object, as a reference.

Copies are perfectly fine as long as the data never changes, or changes never need to propagate. The moment you need to update the shared data, copies turn into a consistency problem. You must find every copy and update each one, and if you miss one, different parts of the program disagree about the same customer. One order says the customer is on the gold tier with free shipping; another order from the same customer, loaded through a different code path, still says bronze.

Fowler's rule of thumb is to switch to a reference when you need to update shared data and the copies are becoming a burden. Behind that rule is a modeling question: does this object have [identity](https://en.wikipedia.org/wiki/Identity_(object-oriented_programming))? A customer with an ID, an account, a product in a catalog, or a warehouse location exists independently of the orders that mention it. In [domain-driven design](https://en.wikipedia.org/wiki/Domain-driven_design) terms it is an [Entity](../entity/), and the code should represent it with one object per identity.

Typical signals:

- Objects constructed from the same source data in several places, each ending up as a separate instance with the same ID.
- Update code that loops over a collection looking for "every copy of customer C-17" to change them all.
- Bugs where two screens or reports show different attributes for the same thing.
- Comparisons by ID (`a.id === b.id`) everywhere, because identity comparison (`a === b`) would give the wrong answer.
- Memory pressure from thousands of identical copies of a large object, although that alone is often better solved with a [Flyweight](../flyweight/).

## Mechanics

1. **Create a [repository](../repository/) for instances of the related object, if one does not already exist.** In its simplest form this is an in-memory map from ID to instance, with a way to register an instance and a way to look one up. Decide how it is reached: passed in as a dependency (preferred) or as a module-level singleton.
2. **Make sure the constructor of the host object has a way to look up the correct instance.** The host usually already knows the ID of the related object, so it can ask the repository instead of constructing a new one.
3. **Change the constructors of the host object to use the repository to obtain the related object.** Run the tests after each change.
4. **Load or register the shared instances before the hosts are created,** or have the repository create them on first request. Make that policy explicit; silent creation can hide typos in IDs.
5. **Replace update loops** that changed every copy with a single update to the shared instance. Run the tests and commit.

The step people skip is deciding the lifetime of the repository. An in-memory map that is never cleared holds every instance forever, which is a memory leak in a long-running server. Scope the repository to a request, a batch job, or a unit of work, or use an eviction policy.

## Example

A subscription billing service loads a batch of invoices from a JSON export. Each invoice record includes the customer's ID and some customer attributes, and each `Invoice` builds its own `Customer`.

```typescript
interface InvoiceRecord {
  invoiceId: string;
  amountCents: number;
  customer: { id: string; name: string; discountRate: number };
}

export class Customer {
  constructor(
    readonly id: string,
    readonly name: string,
    public discountRate: number,
  ) {}
}

export class Invoice {
  readonly customer: Customer;

  constructor(readonly id: string, private readonly amountCents: number, customerData: InvoiceRecord["customer"]) {
    this.customer = new Customer(customerData.id, customerData.name, customerData.discountRate);
  }

  get dueCents(): number {
    return Math.round(this.amountCents * (1 - this.customer.discountRate));
  }
}

// Usage
const records: InvoiceRecord[] = [
  { invoiceId: "INV-1", amountCents: 10_000, customer: { id: "C-17", name: "Northwind", discountRate: 0.05 } },
  { invoiceId: "INV-2", amountCents: 25_000, customer: { id: "C-17", name: "Northwind", discountRate: 0.05 } },
  { invoiceId: "INV-3", amountCents: 8_000, customer: { id: "C-42", name: "Contoso", discountRate: 0 } },
];
const invoices = records.map((r) => new Invoice(r.invoiceId, r.amountCents, r.customer));

// Account manager grants Northwind a 10% discount for this billing run.
invoices[0].customer.discountRate = 0.1;

console.log(invoices.map((i) => i.dueCents)); // [9000, 23750, 8000]: INV-2 missed the change
```

The two Northwind invoices hold two distinct `Customer` objects. Updating the discount through one leaves the other stale. The obvious "fix" is to loop over all invoices and update every customer with ID `C-17`, which works until someone adds a third place that holds customers.

**Step 1: create a repository.** Keep it small and explicit, and pass it in rather than making it global, so tests can create a fresh one.

```typescript
export class CustomerRepository {
  private readonly byId = new Map<string, Customer>();

  register(customer: Customer): Customer {
    const existing = this.byId.get(customer.id);
    if (existing) return existing;
    this.byId.set(customer.id, customer);
    return customer;
  }

  find(id: string): Customer {
    const customer = this.byId.get(id);
    if (!customer) throw new Error(`Unknown customer ${id}`);
    return customer;
  }
}
```

**Steps 2 and 3: have the invoice look up its customer.** The invoice now receives a customer ID and the repository.

```typescript
export class Invoice {
  readonly customer: Customer;

  constructor(
    readonly id: string,
    private readonly amountCents: number,
    customerId: string,
    customers: CustomerRepository,
  ) {
    this.customer = customers.find(customerId);
  }

  get dueCents(): number {
    return Math.round(this.amountCents * (1 - this.customer.discountRate));
  }
}
```

**Step 4: register customers before building invoices.** The loader does this once per distinct customer. If two records disagree about the same customer's attributes, this is the place to detect it, instead of letting the disagreement leak into the model.

```typescript
export function loadInvoices(records: readonly InvoiceRecord[], customers: CustomerRepository): Invoice[] {
  for (const { customer: c } of records) {
    const registered = customers.register(new Customer(c.id, c.name, c.discountRate));
    if (registered.discountRate !== c.discountRate) {
      throw new Error(`Conflicting discount rates for customer ${c.id}`);
    }
  }
  return records.map((r) => new Invoice(r.invoiceId, r.amountCents, r.customer.id, customers));
}

// Usage
const customers = new CustomerRepository();
const invoices = loadInvoices(records, customers);

customers.find("C-17").discountRate = 0.1;

console.log(invoices.map((i) => i.dueCents)); // [9000, 22500, 8000]
console.log(invoices[0].customer === invoices[1].customer); // true
```

**Step 5: remove the update loops.** Any code that used to walk the invoices to update each copy of a customer now makes one change through the repository.

There is a lighter alternative worth knowing. Instead of holding a `Customer` object, the invoice could hold just `customerId` and look the customer up whenever it needs one. That avoids the question of when the shared instance was loaded, at the cost of passing the repository to every method that needs customer data. Holding the reference, as above, is simpler when the batch is short-lived and loaded all at once.

## When to use

- **When several copies represent the same real-world thing and you need to update it.** The update should happen once and be seen everywhere.
- **When the object has an identity in the domain,** such as a customer number, account ID, or SKU, and two instances with the same identity should never disagree.
- **When you are writing update loops that hunt for every copy** of an object by ID to keep them in sync.
- **When reports or screens show inconsistent data** for the same entity because different code paths built their own copies.
- **When many large, identical copies waste memory** and the objects are mutable, so a [Flyweight](../flyweight/) of immutable values is not an option.

## When to not use

- **When the object is a description, not a thing.** Money amounts, addresses captured on an order, date ranges, and measurements should be values. Sharing them as references brings back aliasing bugs. See [Change Reference to Value](../change-reference-to-value/) and [Value Object](../value-object/).
- **When you need a snapshot.** An invoice should usually record the discount rate that applied when it was issued, not a live link to whatever the rate is today. Copy the relevant attributes onto the invoice as values instead.
- **When the copies cross a process or service boundary.** Two services each have their own copy of customer data by design. Shared references do not exist across a network; use events, an authoritative service, or caching with explicit invalidation instead.
- **When the repository would become hidden [Global Data](../global-data/).** A module-level map that any code can reach and mutate is a new problem. If you cannot pass the repository explicitly or scope its lifetime, think twice.
- **When the data is immutable.** If nobody ever updates the customer during the program's run, copies cannot disagree, and the shared instance buys you little except memory.

## Inverse refactoring

[Change Reference to Value](../change-reference-to-value/) is the inverse. Use it when the shared object turns out to be plain data with no meaningful identity, and the sharing causes surprising side effects instead of useful propagation.

## Related patterns

- [Change Reference to Value](../change-reference-to-value/): the inverse refactoring, toward immutable values.
- [Entity](../entity/): the domain concept that justifies a reference; an object defined by its identity.
- [Repository](../repository/): the collection-like object that hands out the shared instances.
- [Identity Map](../identity-map/): the persistence-layer pattern that guarantees one in-memory object per database row, which is this refactoring applied inside a data access layer.
- [Value Object](../value-object/): what the object should stay if it has no identity.
- [Registry](../registry/): a well-known object for finding shared services or instances; useful, but watch for it becoming global state.
- [Flyweight](../flyweight/): shares immutable instances to save memory, a different goal from sharing mutable state for consistency.
- [Global Data](../global-data/): the smell a careless, application-wide repository can introduce.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 9, "Organizing Data", covers Change Value to Reference and its inverse. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Change Value to Reference", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/changeValueToReference.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Identity Map and Repository. <https://martinfowler.com/eaaCatalog/identityMap.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Chapter 5 on Entities and Value Objects, and chapter 6 on Repositories. <https://www.domainlanguage.com/ddd/>
- Martin Fowler, "EvansClassification", martinfowler.com bliki. A short summary of entities, values, and services. <https://martinfowler.com/bliki/EvansClassification.html>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The Flyweight pattern.
- Wikipedia, "Identity (object-oriented programming)". <https://en.wikipedia.org/wiki/Identity_(object-oriented_programming)>
- Wikipedia, "Identity map pattern". <https://en.wikipedia.org/wiki/Identity_map_pattern>
