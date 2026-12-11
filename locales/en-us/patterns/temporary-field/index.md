---
title: Temporary Field
slug: temporary-field
category: code-smells
kind: code-smell
summary: A field that holds a meaningful value only some of the time, such as during one algorithm or in one state, leaving readers to guess when it can be trusted.
aliases: []
tags:
  - refactoring
  - object-oriented-design
  - state
  - class-design
related:
  - extract-class
  - replace-function-with-command
  - introduce-special-case
  - make-illegal-states-unrepresentable
  - large-class
  - long-parameter-list
  - null-object
  - mutable-data
---

# Temporary Field

## Summary

A Temporary Field is an instance field that is set only in certain circumstances and is empty, stale, or meaningless the rest of the time. You expect an object to need all of its fields; when some of them matter only during one method call, or only when the object is in one particular state, readers must work out when the field is valid, and the type system cannot help them. Martin Fowler and Kent Beck describe the smell in *Refactoring* and recommend giving the orphaned fields a home of their own, usually a new class whose fields are always valid.

## Symptoms

- Fields declared optional (`field?: T`) or initialized to `null`, empty arrays, or sentinel values, then filled at the start of one method and ignored by every other method.
- Non-null assertions (`this.currentPosition!`) or defensive `if (!this.x) throw` checks scattered through private helpers.
- A comment like "only valid during `planRoute()`" or "set when status is delivered".
- A public method that begins by resetting several fields, because the previous call left them dirty.
- Groups of optional fields that are all present or all absent together, depending on a status flag.
- Methods that produce different results depending on whether some other method was called first.

## Why it hurts

**The object lies about its own shape.** A field declaration promises that the value is part of the object's state. A temporary field breaks that promise. A reader looking at `DispatchService` sees `route` and `currentPosition` and reasonably assumes they describe the service. They describe one call in progress.

**It weakens invariants.** A [class invariant](https://en.wikipedia.org/wiki/Class_invariant) is a condition that holds for an object throughout its life. Temporary fields make simple invariants impossible to state: "`currentPosition` is set" is true only between two lines of one method. Every helper must either trust that it was called at the right moment or check again.

**It defeats the type checker.** In TypeScript, a field that is sometimes undefined must be typed as optional, so every read needs a check or an assertion. Assertions are claims the compiler cannot verify; when someone calls a helper from a new place, the claim silently becomes false.

**It breaks under reentrancy and concurrency.** If the algorithm becomes asynchronous (say, it starts awaiting a travel-time API), two overlapping calls on the same instance will overwrite each other's temporary fields. Shared services in a web server are exactly the objects that receive overlapping calls.

**It hides a missing concept.** The fields that travel together usually belong to something with a name: a route being built, a delivery record, a payment attempt. Leaving them scattered on a host class keeps that concept invisible and pushes the host toward [Large Class](../large-class/).

## Causes

- **Avoiding a long parameter list.** A complex algorithm needs to share many values among its helper methods. Rather than pass them all around (a [Long Parameter List](../long-parameter-list/)), the author stores them in fields. Fowler identifies this as the classic cause.
- **Modeling states with optional fields.** An entity moves through a lifecycle, and each stage adds data. The easiest change is one more optional field on the existing type.
- **Caching mid-computation.** A field holds an intermediate result "so we don't recompute it", and nobody clears it reliably.
- **Converting procedural code to classes.** Local variables become fields when a long function is split into methods without introducing a new object to own them.

## Example

A dispatch service plans a delivery van's route with a simple nearest-neighbor heuristic. To avoid passing state between helpers, the author used fields.

```typescript
interface Position {
  lat: number;
  lng: number;
}

interface Stop extends Position {
  id: string;
  address: string;
}

interface Vehicle {
  id: string;
  depot: Position;
  capacity: number;
}

interface TravelTimeEstimator {
  minutes(from: Position, to: Position): number;
}

class DispatchService {
  // Only meaningful while planRoute() is running.
  private remaining: Stop[] = [];
  private route: Stop[] = [];
  private currentPosition?: Position;

  constructor(private readonly travel: TravelTimeEstimator) {}

  planRoute(vehicle: Vehicle, stops: Stop[]): Stop[] {
    this.remaining = [...stops];
    this.route = [];
    this.currentPosition = vehicle.depot;

    while (this.remaining.length > 0 && this.route.length < vehicle.capacity) {
      const next = this.nearestStop();
      this.route.push(next);
      this.remaining = this.remaining.filter((stop) => stop.id !== next.id);
      this.currentPosition = next;
    }
    return this.route;
  }

  private nearestStop(): Stop {
    const from = this.currentPosition!; // trust that planRoute set it
    return this.remaining.reduce((best, stop) =>
      this.travel.minutes(from, stop) < this.travel.minutes(from, best) ? stop : best,
    );
  }
}
```

Three of the class's four fields are temporary. `DispatchService` is probably a long-lived singleton, so `route` even survives the call and is returned by reference: a later call clears and refills the same array the previous caller is still holding.

The fix is [Replace Function with Command](../replace-function-with-command/), a variant of [Extract Class](../extract-class/) for algorithms: create an object whose whole life is one route calculation, so every field is valid from construction to the end.

```typescript
class NearestNeighborRoute {
  private readonly remaining: Map<string, Stop>;
  private readonly route: Stop[] = [];
  private position: Position;

  constructor(
    private readonly vehicle: Vehicle,
    stops: readonly Stop[],
    private readonly travel: TravelTimeEstimator,
  ) {
    this.remaining = new Map(stops.map((stop) => [stop.id, stop]));
    this.position = vehicle.depot;
  }

  build(): Stop[] {
    while (this.remaining.size > 0 && this.route.length < this.vehicle.capacity) {
      const next = this.nearestStop();
      this.route.push(next);
      this.remaining.delete(next.id);
      this.position = next;
    }
    return this.route;
  }

  private nearestStop(): Stop {
    let best: Stop | undefined;
    let bestMinutes = Infinity;
    for (const stop of this.remaining.values()) {
      const minutes = this.travel.minutes(this.position, stop);
      if (minutes < bestMinutes) {
        best = stop;
        bestMinutes = minutes;
      }
    }
    if (!best) throw new Error("nearestStop called with no remaining stops");
    return best;
  }
}

class DispatchService {
  constructor(private readonly travel: TravelTimeEstimator) {}

  planRoute(vehicle: Vehicle, stops: readonly Stop[]): Stop[] {
    return new NearestNeighborRoute(vehicle, stops, this.travel).build();
  }
}

// Usage
declare const travelTimes: TravelTimeEstimator;
declare const van: Vehicle;
declare const todaysStops: Stop[];

const dispatch = new DispatchService(travelTimes);
const route = dispatch.planRoute(van, todaysStops);
console.log(route.map((stop) => stop.address).join(" -> "));
```

`DispatchService` is now stateless apart from its dependency, so concurrent calls are safe, and `position` needs no assertion because the constructor always sets it.

The second common form of the smell is state-dependent fields on an entity. A shipment record grows optional fields as it moves through its lifecycle:

```typescript
interface ShipmentRecord {
  id: string;
  status: "pending" | "in_transit" | "delivered";
  carrierTrackingId?: string; // set once in transit
  deliveredAt?: Date;         // set once delivered
  signedBy?: string;          // set once delivered
}
```

Nothing stops a `"pending"` shipment from carrying a `signedBy` value, or a `"delivered"` one from lacking it. A [tagged union](https://en.wikipedia.org/wiki/Tagged_union) makes each field exist exactly when it is meaningful:

```typescript
type Shipment =
  | { id: string; status: "pending" }
  | { id: string; status: "in_transit"; carrierTrackingId: string }
  | { id: string; status: "delivered"; carrierTrackingId: string; deliveredAt: Date; signedBy: string };

function describeShipment(shipment: Shipment): string {
  switch (shipment.status) {
    case "pending":
      return "Awaiting pickup";
    case "in_transit":
      return `In transit, tracking ${shipment.carrierTrackingId}`;
    case "delivered":
      return `Delivered ${shipment.deliveredAt.toLocaleDateString("en-US")}, signed by ${shipment.signedBy}`;
  }
}
```

The compiler now narrows the type in each branch, so no field is ever read when it might be missing.

## Refactorings that help

- [Extract Class](../extract-class/): give the temporary fields, and the methods that use them, a class of their own whose instances are always fully initialized.
- [Replace Function with Command](../replace-function-with-command/): when the fields exist to serve one algorithm, turn the algorithm into a command object that lives for one run.
- [Move Function](../move-function/): after extracting the class, move every method that touches the fields into it.
- [Introduce Special Case](../introduce-special-case/): when code branches on whether the fields are set, provide a special-case object for the "not set" situation instead of checking for empty values everywhere.
- [Make Illegal States Unrepresentable](../make-illegal-states-unrepresentable/): for state-dependent fields, model each state as its own variant so invalid combinations cannot be constructed.

## When to use

Tolerating a temporary field is reasonable when:

- It is a lazily computed cache that is always valid when read, because a single private getter fills it on first access. That is [Lazy Initialization](../lazy-initialization/), not a temporary field.
- The object is a short-lived, private helper that already lives for exactly one operation, so "temporary" and "lifetime" coincide.
- A framework requires fields to be assigned in a lifecycle method (for example, a UI component's mount callback) and the framework guarantees the ordering.
- Profiling shows that allocating a command object per call matters in a hot loop, which is rare in practice.

## When to not use

Fix the smell rather than tolerating it when:

- The host object is shared or long-lived, such as a service, controller, or repository that can receive overlapping calls.
- Helper methods need non-null assertions or defensive checks to read the fields.
- Bugs have appeared from stale values left by a previous call.
- Several optional fields depend on a status flag, so invalid combinations are possible.
- The fields form a coherent group that you can name, which means a missing class is waiting to be extracted.

## Related patterns

- [Extract Class](../extract-class/) and [Replace Function with Command](../replace-function-with-command/): the main cures.
- [Long Parameter List](../long-parameter-list/): the smell authors often try to avoid by introducing temporary fields; a command object solves both.
- [Make Illegal States Unrepresentable](../make-illegal-states-unrepresentable/): the type-driven fix for fields that depend on state.
- [Introduce Special Case](../introduce-special-case/) and [Null Object](../null-object/): replace "is this field set?" checks with an object that behaves correctly when it is not.
- [Large Class](../large-class/): temporary fields are a common way a class accumulates unrelated responsibilities.
- [Mutable Data](../mutable-data/): temporary fields are mutable state whose validity depends on timing.
- [Data Clumps](../data-clumps/): temporary fields that always appear together are often a clump in disguise.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018, chapter 3, "Bad Smells in Code" (with Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Extract Class", Refactoring catalog. <https://refactoring.com/catalog/extractClass.html>
- Martin Fowler, "Introduce Special Case", Refactoring catalog. <https://refactoring.com/catalog/introduceSpecialCase.html>
- Kent Beck, *Smalltalk Best Practice Patterns*, Prentice Hall, 1997. Describes the Method Object pattern, the earlier name for turning a method with shared temporaries into an object.
- Yaron Minsky, "Effective ML Revisited", Jane Street Tech Blog, 2011. Popularized the advice to "make illegal states unrepresentable".
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. Models lifecycle states as separate types rather than optional fields.
- Mika Mäntylä, Jari Vanhanen, and Casper Lassenius, "A Taxonomy and an Initial Empirical Study of Bad Smells in Code", Proceedings of the International Conference on Software Maintenance (ICSM), IEEE, 2003.
- Wikipedia, "Class invariant". <https://en.wikipedia.org/wiki/Class_invariant>
- Wikipedia, "Code smell". <https://en.wikipedia.org/wiki/Code_smell>
