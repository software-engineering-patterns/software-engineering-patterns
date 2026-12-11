---
title: Poltergeist
slug: poltergeist
category: anti-patterns
kind: anti-pattern
summary: A short-lived class with no real state or responsibility appears only to kick off behavior in other objects, then vanishes, adding indirection without adding meaning.
aliases:
  - Proliferation of Classes
tags:
  - object-oriented-design
  - indirection
  - unnecessary-abstraction
  - refactoring
related:
  - middle-man
  - lazy-element
  - inline-class
  - remove-middle-man
  - god-object
  - anemic-domain-model
  - command
  - speculative-generality
---

# Poltergeist

## Summary

A poltergeist is a class whose objects pop into existence, poke a few other objects into action, and disappear. They hold no meaningful state, own no business rule, and exist only so that "something" calls the real methods. Each one adds a file, a name, and a hop to every trace you read, while the behavior that matters lives elsewhere. Like the ghost it is named after, you notice it mainly by the clutter it leaves behind.

## Also known as

Brown et al. describe Poltergeists in *AntiPatterns* (1998) and list "Proliferation of Classes" among the alternative names, which captures the effect on a codebase. Their list also includes an older nickname, "gypsy wagon", that is now widely considered a slur, and most teams avoid it. In conversation you will hear "pass-through classes", "starter classes", or "kick-off objects".

## Symptoms

- **Names built from verbs about starting things.** `OrderProcessingStarter`, `InvoiceGenerationInitiator`, `ShipmentLauncher`, `StartReconciliationProcess`. The class name describes a moment, not a concept.
- **Created, used once, discarded.** Instances are constructed on one line and invoked on the next, then dropped. Nobody holds a reference.
- **No real state.** Fields are only the constructor arguments, stored so a single method can pass them along.
- **Only one meaningful method**, usually `start`, `execute`, `run`, or `process`, which calls other objects' methods in sequence.
- **Redundant navigation.** The object exists to reach from A to C via B, where A could call C directly.
- **Transient associations.** Class diagrams show a class with arrows to everything and no arrows from anything except the one caller that creates it.
- **Rarely changes on its own.** Every change to a poltergeist is driven by a change to the classes it calls.

## Causes

- **Procedural design in object form.** Brown et al. trace poltergeists to developers who think in processes and turn each process step into a class. The step "start fulfillment" becomes `FulfillmentStarter`.
- **Misunderstood "one class, one job".** The [Single Responsibility Principle](../single-responsibility-principle/) gets read as "one class per action", producing a class for each verb instead of each cohesive responsibility.
- **Anticipated architecture that never arrived.** Someone expected the start-up step to grow (queuing, retries, auditing) and built a class for it in advance. It never grew. This is [Speculative Generality](../speculative-generality/) in a specific shape.
- **Imitation of real patterns.** [Command](../command/), controllers, and coordinators are legitimate. Copying their shape without their purpose yields classes that look like a pattern but do nothing a pattern does.
- **Rules about where code may live.** A team convention such as "controllers may not call domain services directly" can force a pointless class in between.
- **Leftovers from refactoring.** Behavior moved out of a class, but the class that used to hold it stayed as a shell.

## Consequences

- **More to read for the same behavior.** Following a request means opening extra files whose only content is a forwarding call.
- **Responsibility is blurred.** When behavior is split between a real class and a ghost that "starts" it, it is unclear which one owns the rules, so logic leaks into both.
- **Wasted allocation and setup.** Usually negligible, but in hot paths, creating short-lived objects with their own dependency wiring adds up, and Brown et al. point to resource waste as a cost.
- **A thinner domain model.** Behavior that belongs on domain objects ends up in ghosts that orchestrate them, pushing the model toward an [Anemic Domain Model](../anemic-domain-model/).
- **Misleading design documents.** Diagrams look rich and object-oriented while the real design is a sequence of procedure calls.

The poltergeist sits among several related smells, and the distinctions matter when you choose a fix. A [Middle Man](../middle-man/) is a long-lived class that mostly delegates; a poltergeist is short-lived and transient. [Lazy Element](../lazy-element/) is any element that no longer pulls its weight; a poltergeist is a specific, recognizable kind of lazy element. A [Command](../command/) object is also short-lived, but it is a real abstraction: it captures a request as data so it can be queued, logged, retried, or undone. If your short-lived object does none of those things, it is probably a poltergeist. And a poltergeist is in some sense the inverse of a [God Object](../god-object/): instead of one class doing everything, you get many classes doing nothing.

## Example

A warehouse service handles "order paid" notifications. Each step was given its own class by a well-meaning team.

```typescript
type OrderStatus = "paid" | "allocated" | "backordered" | "invoiced";

interface OrderLine { sku: string; quantity: number }
interface Order { id: string; customerEmail: string; lines: OrderLine[]; status: OrderStatus }

interface Warehouse { allocate(orderId: string, lines: OrderLine[]): Promise<boolean> }
interface Billing { createInvoice(orderId: string): Promise<string> }
interface Notifier { email(to: string, subject: string): Promise<void> }
interface OrderRepository { get(id: string): Promise<Order>; save(order: Order): Promise<void> }

export class OrderFulfillmentStarter {
  constructor(private readonly order: Order, private readonly warehouse: Warehouse) {}

  async start(): Promise<boolean> {
    return this.warehouse.allocate(this.order.id, this.order.lines);
  }
}

export class OrderStatusUpdater {
  constructor(private readonly order: Order, private readonly repo: OrderRepository) {}

  async update(status: OrderStatus): Promise<void> {
    this.order.status = status;
    await this.repo.save(this.order);
  }
}

export class InvoiceGenerationInitiator {
  constructor(private readonly orderId: string, private readonly billing: Billing, private readonly notifier: Notifier, private readonly email: string) {}

  async initiate(): Promise<void> {
    const invoiceId = await this.billing.createInvoice(this.orderId);
    await this.notifier.email(this.email, `Invoice ${invoiceId} for order ${this.orderId}`);
  }
}

// Handler: three ghosts appear and vanish per message.
export async function onOrderPaid(orderId: string, deps: {
  repo: OrderRepository; warehouse: Warehouse; billing: Billing; notifier: Notifier;
}): Promise<void> {
  const order = await deps.repo.get(orderId);
  const allocated = await new OrderFulfillmentStarter(order, deps.warehouse).start();
  await new OrderStatusUpdater(order, deps.repo).update(allocated ? "allocated" : "backordered");
  if (allocated) {
    await new InvoiceGenerationInitiator(order.id, deps.billing, deps.notifier, order.customerEmail).initiate();
    await new OrderStatusUpdater(order, deps.repo).update("invoiced");
  }
}
```

Three classes, none with a reason to exist on its own. `OrderFulfillmentStarter` forwards one call. `OrderStatusUpdater` sets a field from outside the order, so nothing stops a caller from jumping straight from "paid" to "invoiced" without allocation. `InvoiceGenerationInitiator` takes four constructor arguments to make two calls. Reading the handler, you still have to open each class to confirm it does nothing more, and the rule that matters most (which status transitions are legal) is not written anywhere.

## Refactored solution

Apply [Inline Class](../inline-class/) or [Remove Middle Man](../remove-middle-man/) to each poltergeist, putting its behavior where it belongs. Logic about the order's own state moves onto the order. Coordination between collaborators moves into one application service with a clear name. Nothing is lost, because the ghosts never held anything.

```typescript
export class PaidOrder {
  private constructor(private readonly data: Order) {}

  static from(order: Order): PaidOrder {
    if (order.status !== "paid") throw new Error(`Order ${order.id} is ${order.status}, expected paid`);
    return new PaidOrder({ ...order, lines: [...order.lines] });
  }

  get id(): string { return this.data.id; }
  get lines(): readonly OrderLine[] { return this.data.lines; }
  get customerEmail(): string { return this.data.customerEmail; }

  // The order owns its transitions; outsiders cannot set arbitrary statuses.
  allocated(): Order { return { ...this.data, status: "allocated" }; }
  backordered(): Order { return { ...this.data, status: "backordered" }; }
}

export class FulfillmentService {
  constructor(
    private readonly repo: OrderRepository,
    private readonly warehouse: Warehouse,
    private readonly billing: Billing,
    private readonly notifier: Notifier,
  ) {}

  async fulfill(orderId: string): Promise<OrderStatus> {
    const order = PaidOrder.from(await this.repo.get(orderId));

    if (!(await this.warehouse.allocate(order.id, [...order.lines]))) {
      await this.repo.save(order.backordered());
      return "backordered";
    }

    const invoiceId = await this.billing.createInvoice(order.id);
    await this.repo.save({ ...order.allocated(), status: "invoiced" });
    await this.notifier.email(order.customerEmail, `Invoice ${invoiceId} for order ${order.id}`);
    return "invoiced";
  }
}

// Usage: one long-lived service, created once at startup and reused for every message.
declare const repo: OrderRepository, warehouse: Warehouse, billing: Billing, notifier: Notifier;
const fulfillment = new FulfillmentService(repo, warehouse, billing, notifier);
export const onOrderPaidRefactored = (orderId: string) => fulfillment.fulfill(orderId);
```

Now the order guards its own state transitions, a step toward a real [Domain Model](../domain-model/). The service reads as one coherent workflow in one place. Its dependencies are wired once, not rebuilt per message. Notice that the refactoring removed more than classes: it also fixed the missing rule. Fulfillment now refuses to run for an order that is not paid, something the scattered ghosts could not express because none of them owned the order.

Steps that work on real code:

1. **Find candidates.** Look for classes whose instances are created and used in the same statement or the next, whose fields are only constructor parameters, and whose names start or end with "Starter", "Initiator", "Launcher", or "Process".
2. **Ask what each one would lose by disappearing.** If the answer is "nothing but a name", inline it. If the answer is "the chance to queue, log, or undo this request", you may have a [Command](../command/) and should make that role explicit.
3. **Move domain behavior to the domain object.** State changes, validations, and derived values belong on the object whose state they concern. [Tell, Don't Ask](../tell-dont-ask/) is a useful guide.
4. **Collect coordination in one place.** An application service or [Service Layer](../service-layer/) method should read as the workflow, top to bottom.
5. **Do not overcorrect.** Inlining every small class can leave you with a [God Object](../god-object/). Keep classes that represent real concepts, even small ones.

## When to use

Short-lived helper objects are sometimes the right tool, which is why it pays to tell them apart from ghosts:

- **Real commands.** When a request must be serialized, queued, retried, audited, or undone, a short-lived object capturing it is the [Command](../command/) pattern, not a poltergeist.
- **Builders and parameter objects.** A temporary object that assembles a complex value or groups arguments has a purpose, even if it lives briefly.
- **Framework requirements.** Some frameworks require a class per handler, job, or route. Keep those classes thin and delegate to real services.
- **Boundaries between layers you genuinely need.** A tiny adapter that translates between a transport and the domain can be worthwhile if it keeps the domain free of transport details.

## When to not use

- **When the class only forwards calls.** If deleting it and calling the target directly changes nothing, delete it.
- **When it sets another object's state from outside.** That logic belongs on the object itself.
- **When every new feature adds another "Starter" class.** The codebase is growing classes instead of growing concepts.
- **When tracing a request requires opening many trivial files.** Readability is the main cost of poltergeists, and it compounds.
- **When it was built for flexibility nobody has used.** Speculative indirection should go; you can add a real abstraction when a real need appears.

## Related patterns

- [Middle Man](../middle-man/): a long-lived class that mostly delegates; the poltergeist is its short-lived cousin.
- [Lazy Element](../lazy-element/): the general smell of an element that does not earn its keep.
- [Inline Class](../inline-class/) and [Remove Middle Man](../remove-middle-man/): the refactorings that remove poltergeists.
- [Command](../command/): a legitimate short-lived object that captures a request; the main thing a poltergeist imitates.
- [Anemic Domain Model](../anemic-domain-model/): the result when ghost classes take behavior away from domain objects.
- [God Object](../god-object/): the opposite imbalance, and the danger of inlining too aggressively.
- [Speculative Generality](../speculative-generality/): indirection added for a future that never arrives, a frequent cause.

## References and further reading

- William J. Brown, Raphael C. Malveau, Hays W. McCormick III, and Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. The original description of Poltergeists as a software development anti-pattern. <https://www.wiley.com/en-us/shop/general-introductory-computer-science/antipatterns-refactoring-software-architectures-and-projects-in-crisis-p-9780471197133>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Middle Man, Lazy Element, Inline Class, and Remove Middle Man. <https://refactoring.com/>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The Command pattern, for contrast.
- Arthur J. Riel, *Object-Oriented Design Heuristics*, Addison-Wesley, 1996. Heuristics on modeling classes as abstractions rather than as functions or process steps.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Putting behavior on domain objects and keeping application services thin.
- Martin Fowler, "Anemic Domain Model", martinfowler.com, 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Wikipedia, "Poltergeist (computer programming)". <https://en.wikipedia.org/wiki/Poltergeist_(computer_programming)>
