---
title: Leaky Abstraction
slug: leaky-abstraction
category: anti-patterns
kind: anti-pattern
summary: An abstraction that claims to hide its underlying details but forces callers to understand them anyway to get correct or acceptable behavior.
aliases:
  - Law of Leaky Abstractions
tags:
  - abstraction
  - api-design
  - distributed-systems
  - performance
related:
  - information-hiding
  - n-1-query-problem
  - chatty-i-o
  - remote-facade
  - repository
  - anti-corruption-layer
  - facade
  - inner-platform-effect
---

# Leaky Abstraction

## Summary

A leaky abstraction is an interface that promises you can ignore what is underneath it, then breaks that promise under load, on failure, or at the edges. Joel Spolsky's 2002 essay "The Law of Leaky Abstractions" stated the general rule: "All non-trivial abstractions, to some degree, are leaky." Leaks are inevitable; the anti-pattern is designing as if they were not, so the leaks surprise callers as outages, performance cliffs, and confusing errors. Good abstractions admit their important costs and failure modes in their interface.

## Also known as

The Law of Leaky Abstractions, after Spolsky's essay. Closely related ideas include the [fallacies of distributed computing](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing), which list the leaks of "the network is just a function call", and Hyrum's Law, which says that with enough users every observable behavior of an interface will be depended on, whatever the contract says.

## Symptoms

- **"You need to know how it works underneath."** Onboarding docs for an [abstraction](https://en.wikipedia.org/wiki/Abstraction_(computer_science)) include a section on its internals, because callers cannot use it well otherwise.
- **Performance that depends on invisible details.** Code that looks like a loop over an in-memory list issues one database query or HTTP (Hypertext Transfer Protocol) request per element.
- **Foreign errors.** A method named `getCustomer` throws `ECONNRESET`, a SQL deadlock code, or an HTTP 429 status, none of which the interface mentioned.
- **Workarounds that reach around the abstraction.** Callers cast to the concrete type, call a "raw" escape hatch, or add sleeps and retries outside the wrapper.
- **Behavior that changes with scale.** The abstraction works on the developer's laptop and fails in production with more data, more latency, or more concurrency.
- **Spolsky's classic examples:** TCP (Transmission Control Protocol) presents a reliable stream until the cable is unplugged; SQL hides the query plan until a query is a thousand times slower than an equivalent one; iterating a two-dimensional array by rows instead of columns changes speed because of caching.

## Causes

- **Hiding things that matter.** Latency, partial failure, ordering, and cost are not details you can abstract away. An interface that hides them hides information callers need.
- **Location transparency as a goal.** Waldo, Wyant, Wollrath, and Kendall's "A Note on Distributed Computing" argued that making remote objects look local is a mistake, because latency, memory access, partial failure, and concurrency differ fundamentally.
- **Designing from the happy path.** The interface was shaped around successful calls; timeouts and retries were bolted on later.
- **Generic wrappers for their own sake.** Wrapping a rich library in a "simpler" one often removes the features you need when things go wrong, and adds a layer that leaks both ways.
- **Object-relational mapping optimism.** Treating tables as object graphs invites lazy loading surprises; Ted Neward called this terrain "the Vietnam of computer science" in his essay on the [object-relational impedance mismatch](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch).

## Consequences

- **Performance cliffs.** The [N+1 Query Problem](../n-1-query-problem/) and [Chatty I/O](../chatty-i-o/) are typical results of an abstraction that makes remote calls look free.
- **Fragile error handling.** Callers either ignore unknown errors or catch them by matching strings from layers they are not supposed to know about.
- **Abstractions that save time while learning but cost time while debugging.** Spolsky's point: the abstraction speeds up writing code, but you still need to understand the layer below when something goes wrong.
- **Coupling through the leak.** Once callers depend on the underlying behavior, you cannot swap the implementation without breaking them, which defeats the purpose of the abstraction.
- **False confidence.** Teams assume a component is interchangeable because the interface says so, then learn otherwise during a migration.

## Example

A storefront team wrapped their customer service's REST (Representational State Transfer) API in a repository so that application code "does not need to know about HTTP":

```typescript
interface Customer { id: string; name: string; tier: "standard" | "gold" }

export interface CustomerRepository {
  get(id: string): Promise<Customer>;
}

export class HttpCustomerRepository implements CustomerRepository {
  constructor(private readonly baseUrl: string) {}

  async get(id: string): Promise<Customer> {
    const response = await fetch(`${this.baseUrl}/customers/${encodeURIComponent(id)}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as Customer;
  }
}

// Application code, written against the "simple" interface.
export async function goldCustomersWithOpenOrders(
  orders: { customerId: string }[],
  customers: CustomerRepository,
): Promise<Customer[]> {
  const result: Customer[] = [];
  for (const order of orders) {
    const customer = await customers.get(order.customerId); // one network round trip per order
    if (customer.tier === "gold") result.push(customer);
  }
  return result;
}
```

The interface looks like a map lookup. In production, a report over 5,000 orders makes 5,000 sequential HTTP calls at 40 ms each: more than three minutes. When the customer service rate-limits the burst, callers see `Error: HTTP 429` and have no idea whether to retry. A missing customer and an unreachable service both surface as generic errors. There is no timeout, so one slow response stalls the whole report. Every one of these behaviors comes from the network the interface claimed to hide.

## Refactored solution

You cannot remove the leaks, so make the important ones part of the contract. Design the interface around the real costs: batch operations where round trips are expensive, explicit timeouts and cancellation, and errors expressed in the caller's terms with enough information to decide what to do.

```typescript
interface Customer { id: string; name: string; tier: "standard" | "gold" }

export type CustomerLookupError =
  | { kind: "not-found"; id: string }
  | { kind: "unavailable"; retryAfterMs?: number }
  | { kind: "timeout"; afterMs: number };

export class CustomerLookupFailed extends Error {
  constructor(readonly detail: CustomerLookupError) { super(`Customer lookup failed: ${detail.kind}`); }
}

export interface CustomerDirectory {
  /** One remote call for up to 500 ids. Missing ids are absent from the map. */
  getMany(ids: readonly string[], options: { timeoutMs: number }): Promise<Map<string, Customer>>;
}

export class HttpCustomerDirectory implements CustomerDirectory {
  static readonly maxBatch = 500;
  constructor(private readonly baseUrl: string) {}

  async getMany(ids: readonly string[], { timeoutMs }: { timeoutMs: number }): Promise<Map<string, Customer>> {
    const unique = [...new Set(ids)];
    const result = new Map<string, Customer>();
    for (let i = 0; i < unique.length; i += HttpCustomerDirectory.maxBatch) {
      const batch = unique.slice(i, i + HttpCustomerDirectory.maxBatch);
      let response: Response;
      try {
        response = await fetch(`${this.baseUrl}/customers:batchGet`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ids: batch }),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        if (error instanceof DOMException && error.name === "TimeoutError") {
          throw new CustomerLookupFailed({ kind: "timeout", afterMs: timeoutMs });
        }
        throw new CustomerLookupFailed({ kind: "unavailable" });
      }
      if (response.status === 429 || response.status >= 500) {
        const retryAfter = Number(response.headers.get("retry-after"));
        throw new CustomerLookupFailed({ kind: "unavailable", retryAfterMs: retryAfter ? retryAfter * 1000 : undefined });
      }
      for (const customer of (await response.json()) as Customer[]) result.set(customer.id, customer);
    }
    return result;
  }
}

// Usage: the caller sees the cost model (batching, timeout) and handles failures in its own terms.
export async function goldCustomersWithOpenOrders(
  orders: { customerId: string }[],
  directory: CustomerDirectory,
): Promise<Customer[]> {
  const customers = await directory.getMany(orders.map((o) => o.customerId), { timeoutMs: 2_000 });
  return [...customers.values()].filter((c) => c.tier === "gold");
}
```

The report now makes ten calls instead of 5,000. The name `CustomerDirectory` and the `getMany` signature with a timeout tell the reader this is a remote lookup, not a collection. Errors are a small, closed set the caller can act on: retry after a delay, report a missing record, or give up. The HTTP details are still hidden, which is the useful part of the abstraction; what is no longer hidden is the cost and the failure behavior, which callers always needed.

Some practical guidelines:

- **Hide mechanism, expose cost.** Callers do not need the wire format; they do need to know a call is remote, slow, or limited.
- **Translate errors at the boundary.** An [Anti-Corruption Layer](../anti-corruption-layer/) or adapter should map foreign errors to domain ones, keeping the original as a cause for debugging.
- **Prefer coarse-grained remote interfaces.** A [Remote Facade](../remote-facade/) exists precisely because fine-grained interfaces leak latency.
- **Know one layer down.** Spolsky's practical advice: you still need to learn what is under the abstraction you use, because you will debug it eventually.
- **Document observable behavior you are willing to support** and test it, because by Hyrum's Law users will depend on the rest anyway.

## When to use

Accepting a known leak is reasonable when:

- **The simple interface covers almost all uses**, and the leak only matters at a scale you will not reach. A local in-memory repository in a command-line tool can safely ignore network concerns.
- **You are prototyping** and want the convenience of a high-level interface, with a plan to revisit it when real workloads arrive.
- **The leak is documented and monitored**, for example an ORM (object-relational mapping) used with query logging and N+1 detection in tests, so the team catches the cost before users do.
- **The alternative is worse.** A perfectly honest interface can be so detailed that it stops being an abstraction, which is the trap of the [Inner-Platform Effect](../inner-platform-effect/).

## When to not use

- **When the abstraction hides a network boundary** behind a local-looking interface and is used in loops or on hot paths.
- **When failures must be handled correctly**, such as payments, inventory reservations, or anything that must not be done twice.
- **When the implementation is expected to change.** Callers coupled to leaked behavior will break on the swap.
- **When latency or cost matter to the user**, because the abstraction will hide exactly the information needed to keep them low.
- **When the abstraction's errors cannot be interpreted** by the caller without knowing the implementation.

## Related patterns

- [Information Hiding](../information-hiding/): the principle abstractions apply; a leaky abstraction hides the wrong things, or claims to hide what it cannot.
- [N+1 Query Problem](../n-1-query-problem/): the most common performance leak of data-access abstractions.
- [Chatty I/O](../chatty-i-o/): many small remote calls, often caused by fine-grained interfaces that look local.
- [Remote Facade](../remote-facade/): a coarse-grained interface designed for remote use instead of hiding remoteness.
- [Repository](../repository/): a useful abstraction over persistence that leaks when it pretends remote stores are in-memory collections.
- [Anti-Corruption Layer](../anti-corruption-layer/): translates another system's model and errors at the boundary so they do not leak inward.
- [Facade](../facade/): simplifies a subsystem; a facade that hides essential costs becomes a leaky abstraction.
- [Inner-Platform Effect](../inner-platform-effect/): the opposite failure, where an abstraction exposes so much that it recreates the platform beneath it.

## References and further reading

- Joel Spolsky, "The Law of Leaky Abstractions", *Joel on Software*, 2002. <https://www.joelonsoftware.com/2002/11/11/the-law-of-leaky-abstractions/>
- Wikipedia, "Leaky abstraction". <https://en.wikipedia.org/wiki/Leaky_abstraction>
- Jim Waldo, Geoff Wyant, Ann Wollrath, and Sam Kendall, "A Note on Distributed Computing", Sun Microsystems Laboratories technical report SMLI TR-94-29, 1994.
- Wikipedia, "Fallacies of distributed computing". <https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing>
- Hyrum Wright, "Hyrum's Law". <https://www.hyrumslaw.com/>
- Titus Winters, Tom Manshreck, and Hyrum Wright (editors), *Software Engineering at Google: Lessons Learned from Programming Over Time*, O'Reilly Media, 2020. Discusses Hyrum's Law and its effect on changing interfaces.
- Ted Neward, "The Vietnam of Computer Science", 2006. An essay on the leaks of object-relational mapping.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Covers Remote Facade, Repository, and the cost of fine-grained remote interfaces.
- David L. Parnas, "On the Criteria to Be Used in Decomposing Systems into Modules", *Communications of the ACM*, 1972. The foundation of information hiding. <https://doi.org/10.1145/361598.361623>
