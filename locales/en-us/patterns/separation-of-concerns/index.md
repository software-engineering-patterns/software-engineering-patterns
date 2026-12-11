---
title: Separation of Concerns
slug: separation-of-concerns
category: principles
kind: principle
summary: Divide a system so that each part deals with one concern, letting you reason about, change, and test that concern without holding all the others in your head.
aliases:
  - SoC
tags:
  - modularity
  - architecture
  - design
  - maintainability
related:
  - single-responsibility-principle
  - information-hiding
  - layered-architecture
  - model-view-controller
  - hexagonal-architecture
  - high-cohesion
  - module
  - god-object
---

# Separation of Concerns

## Summary

Separation of Concerns (SoC) says that a complex problem should be split into distinct concerns, aspects or issues that can each be understood and handled on its own. In software, that usually means keeping things like business rules, persistence, presentation, transport, and security in separate parts of the code, connected through narrow interfaces. The payoff is that you can think about one thing at a time, which is the only way people manage large systems.

## Statement

A working statement, following Dijkstra:

> Study and address each aspect of a problem in isolation, for the sake of its own consistency, while knowing that it is only one of the aspects; then structure the system so that each concern lives in a place of its own.

A "concern" is any distinct reason someone has to care about part of a system: what discount a loyal customer gets, how an order is stored, how a price is shown, who may see it, how fast the page loads. The principle asks you to arrange code so that these reasons are not tangled together in the same lines.

## Origin

Edsger W. Dijkstra introduced the phrase in his 1974 essay "On the Role of Scientific Thought" (EWD 447). Quoting a letter he had written to a colleague, he described intelligent thinking as the willingness to "study in depth an aspect of one's subject matter in isolation for the sake of its own consistency, all the time knowing that one is occupying oneself only with one of the aspects." He continued:

> We know that a program must be correct and we can study it from that viewpoint only; we also know that it should be efficient and we can study its efficiency on another day, so to speak.

He called this "the separation of concerns", which, "even if not perfectly possible, is yet the only available technique for effective ordering of one's thoughts" that he knew of.

Notice that Dijkstra's original sense was about thinking, not about files and folders. The concerns he separated were qualities like correctness and efficiency. Software engineering soon applied the idea to program structure. David Parnas's 1972 paper on decomposing systems into modules, which introduced [Information Hiding](../information-hiding/), gave a concrete criterion for where module boundaries should go. Layered operating systems, the [Model-View-Controller](../model-view-controller/) pattern from Smalltalk-80, and the separation of HTML structure from CSS presentation on the web are all applications of the same idea.

In the 1990s, researchers at Xerox PARC led by Gregor Kiczales noticed that some concerns, such as logging, transactions, and security, refuse to stay in one module: they cut across many. Their 1997 paper "Aspect-Oriented Programming" named these [cross-cutting concerns](https://en.wikipedia.org/wiki/Cross-cutting_concern) and proposed language support for separating them, which shaped tools such as AspectJ.

## Explanation

[Separation of concerns](https://en.wikipedia.org/wiki/Separation_of_concerns) works because human working memory is small. If a function mixes tax calculation, SQL, HTTP status codes, and HTML escaping, you cannot change the tax rule without reading the other three, and you cannot test the tax rule without a database and a web server. Separate them, and each piece becomes small enough to understand completely.

Concerns can be separated along several axes:

- **By technical layer.** Presentation, application logic, domain rules, and data access, as in a [Layered Architecture](../layered-architecture/).
- **By business capability.** Billing, shipping, and catalog each own their own code and data.
- **By quality or aspect.** Correctness, performance, security, and observability handled in different places or passes. Middleware and decorators are common tools here.
- **By time.** Parsing, validation, computation, and output as separate phases in a pipeline.
- **By viewpoint.** Different documents or models for different stakeholders, as in architecture view models.

The axis matters. Separating by layer makes it easy to swap the database and hard to change a feature end to end, because each feature touches every layer. Separating by capability does the reverse. Most mature systems combine both: capabilities at the top level, layers inside each.

SoC is the parent of several more specific principles. The [Single Responsibility Principle](../single-responsibility-principle/) applies it to classes and modules, defining a concern as a source of change requests. Information Hiding applies it to design decisions, putting each likely-to-change decision behind an interface. [High Cohesion](../high-cohesion/) measures how well a module keeps to its concern.

## Example

An online store has an endpoint that places an order. Here is a version in which every concern is woven into one handler:

```typescript
// Everything in one place: HTTP, validation, pricing, persistence, and email.
async function placeOrderHandler(req: Request): Promise<Response> {
  const body = await req.json() as { customerId?: string; items?: { sku: string; qty: number }[] };
  if (!body.customerId || !body.items?.length) {
    return new Response(JSON.stringify({ error: "invalid order" }), { status: 400 });
  }
  let total = 0;
  for (const item of body.items) {
    const row = await db.query("SELECT price_cents FROM products WHERE sku = $1", [item.sku]);
    total += row.price_cents * item.qty;
  }
  const loyal = (await db.query("SELECT tier FROM customers WHERE id = $1", [body.customerId])).tier === "gold";
  if (loyal) total = Math.round(total * 0.9);
  const { id } = await db.query("INSERT INTO orders (customer_id, total_cents) VALUES ($1, $2) RETURNING id", [body.customerId, total]);
  await smtp.send(body.customerId, `Order ${id} confirmed: $${(total / 100).toFixed(2)}`);
  return new Response(JSON.stringify({ id, total }), { status: 201 });
}

declare const db: { query(sql: string, params: unknown[]): Promise<any> };
declare const smtp: { send(customerId: string, text: string): Promise<void> };
```

To test the gold-tier discount, you need a database with products and customers and an SMTP stub. To switch to a different database, you must edit pricing code. To add a second entry point, say a message queue consumer that places orders from a partner, you have to copy the whole thing.

Here is the same behavior with the concerns separated:

```typescript
// Domain: pure pricing rules, no I/O.
export type LoyaltyTier = "standard" | "gold";
export interface PricedLine { readonly sku: string; readonly qty: number; readonly unitPriceCents: number }

export function orderTotalCents(lines: readonly PricedLine[], tier: LoyaltyTier): number {
  const subtotal = lines.reduce((sum, line) => sum + line.unitPriceCents * line.qty, 0);
  return tier === "gold" ? Math.round(subtotal * 0.9) : subtotal;
}

// Ports: what the application needs from the outside world.
export interface Catalog { unitPriceCents(sku: string): Promise<number> }
export interface Customers { tierOf(customerId: string): Promise<LoyaltyTier> }
export interface Orders { save(customerId: string, totalCents: number): Promise<string> }
export interface Notifier { orderConfirmed(customerId: string, orderId: string, totalCents: number): Promise<void> }

// Application: orchestrates one use case.
export interface PlaceOrder { customerId: string; items: readonly { sku: string; qty: number }[] }

export class OrderService {
  constructor(
    private readonly catalog: Catalog,
    private readonly customers: Customers,
    private readonly orders: Orders,
    private readonly notifier: Notifier,
  ) {}

  async place(command: PlaceOrder): Promise<{ id: string; totalCents: number }> {
    const lines = await Promise.all(
      command.items.map(async (item) => ({ ...item, unitPriceCents: await this.catalog.unitPriceCents(item.sku) })),
    );
    const totalCents = orderTotalCents(lines, await this.customers.tierOf(command.customerId));
    const id = await this.orders.save(command.customerId, totalCents);
    await this.notifier.orderConfirmed(command.customerId, id, totalCents);
    return { id, totalCents };
  }
}

// Transport: HTTP parsing and status codes only.
export function placeOrderHttp(service: OrderService) {
  return async (req: Request): Promise<Response> => {
    const body = (await req.json()) as Partial<PlaceOrder>;
    if (!body.customerId || !body.items?.length) {
      return Response.json({ error: "invalid order" }, { status: 400 });
    }
    const result = await service.place({ customerId: body.customerId, items: body.items });
    return Response.json(result, { status: 201 });
  };
}

// Usage in a test: the pricing rule needs nothing but numbers.
console.log(orderTotalCents([{ sku: "MUG-01", qty: 2, unitPriceCents: 12_50 }], "gold")); // 2250
```

There is more code, and that is a real cost. In exchange, each part answers to one concern. The discount rule is a pure function you can test in a millisecond. The database and email adapters (not shown) implement `Catalog`, `Customers`, `Orders`, and `Notifier` and can be replaced independently. A queue consumer can call `OrderService.place` without touching HTTP. This arrangement is the core of [Hexagonal Architecture](../hexagonal-architecture/), which is one systematic way to separate application logic from its technical surroundings.

## When to use

- When a single function or module mixes business rules with I/O such as databases, HTTP, files, or messaging.
- When you cannot test a rule without standing up infrastructure.
- When different people or teams own different aspects of the same feature, such as design, backend, and data.
- When one aspect changes on a different schedule from others, for example pricing rules that change monthly while storage changes yearly.
- When the same logic must be reachable from several entry points: an API, a command-line tool, a queue consumer, a scheduled job.
- When cross-cutting needs like logging, authorization, or retries are copy-pasted into many handlers.

## When to not use

- In small scripts and prototypes, where the separation would outweigh the code it organizes.
- When the "concerns" are not actually independent, so splitting them only produces chatty interfaces and shotgun changes across files.
- To create layers that merely pass data through without adding decisions, which adds indirection without separation.
- When separating along one axis (technical layers) would scatter every feature change across the whole codebase and a split by business capability would serve better.
- When performance demands that concerns be fused, such as a hot loop where validation, computation, and output must happen in one pass. Isolate that fusion and document it.

## Applying the principle

- **Name the concerns first.** Before writing code, list the distinct reasons the code exists. Each name is a candidate module or function.
- **Keep the core pure.** Push I/O to the edges and keep business rules in functions that take values and return values. This is the single most effective separation in most applications.
- **Define narrow interfaces between concerns.** A concern should see another only through a small, purpose-shaped interface, as with the ports in the example.
- **Choose the primary axis deliberately.** Decide whether your top-level structure follows business capabilities or technical layers, and be consistent.
- **Handle cross-cutting concerns centrally.** Use middleware, decorators, or interceptors for logging, authentication, metrics, and retries rather than repeating them in each handler.
- **Check with a change.** Pick a plausible change ("we switch email providers", "gold tier discount becomes 15%") and count the files it touches. If the answer is "many", the concerns are tangled.

## Misapplication and limits

The most common misapplication is ceremony without separation: a controller that calls a service that calls a manager that calls a repository, each just forwarding the same data. The layers exist, but the concerns are still mixed inside whichever one does the real work. Separation is measured by which decisions live where, not by how many layers there are.

A second failure is separating things that change together. If every new field must be added to a database entity, a domain object, a data transfer object, a view model, and a validation schema, the system is separated by technology but coupled by feature. Sometimes the cure is to merge layers, or to slice by feature instead.

Some concerns resist separation. Kiczales and colleagues showed that logging, transactions, and security tend to cut across any modular structure, and Dijkstra himself noted that separation is "not perfectly possible". Tools such as middleware and decorators help; full aspect-oriented programming can help more, at the cost of making control flow harder to follow. Accept that some tangling remains, and keep it visible.

Finally, separation has a performance and coordination cost. Every boundary is a place where data is copied, translated, or sent over a network. Inside one process that cost is small; across services it can dominate. Do not turn a concern boundary into a network boundary unless you have another reason to.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Each part can be understood, tested, and changed on its own | More files, types, and interfaces to navigate |
| Business rules become testable without infrastructure | Thin pass-through layers can appear when separation is overdone |
| Concerns can evolve and be replaced independently | Feature changes may span several modules when split by technical layer |
| Work can be divided among people and teams | Some concerns cross-cut and never separate cleanly |
| The same logic can serve multiple entry points | Boundaries add translation and, across networks, latency |

The central tension is between separation and cohesion of change. Every split helps the changes that stay within one part and hurts the changes that cross parts. Choose your boundaries around the changes you expect most often: if pricing rules change weekly, isolate them; if every feature touches storage and display together, keep those close. Good separation is less about the number of parts than about drawing the lines where the system actually bends.

## Related patterns

- [Single Responsibility Principle](../single-responsibility-principle/): SoC applied to classes and modules, with "concern" defined as one source of change.
- [Information Hiding](../information-hiding/): the criterion for drawing module boundaries: hide each changeable decision behind an interface.
- [Layered Architecture](../layered-architecture/): separation by technical layer at the system scale.
- [Hexagonal Architecture](../hexagonal-architecture/): separates application logic from all I/O through ports and adapters.
- [Model-View-Controller](../model-view-controller/): the classic separation of user interface concerns.
- [High Cohesion](../high-cohesion/): a measure of how well a module stays within its concern.
- [Module](../module/): the unit that encloses a separated concern.
- [God Object](../god-object/): the anti-pattern that results when concerns pile up in one class.

## References and further reading

- Edsger W. Dijkstra, "On the Role of Scientific Thought" (EWD 447), 1974; published in *Selected Writings on Computing: A Personal Perspective*, Springer-Verlag, 1982. <https://www.cs.utexas.edu/~EWD/transcriptions/EWD04xx/EWD447.html>
- David L. Parnas, "On the Criteria To Be Used in Decomposing Systems into Modules", *Communications of the ACM* 15(12), 1972. <https://doi.org/10.1145/361598.361623>
- Gregor Kiczales, John Lamping, Anurag Mendhekar, Chris Maeda, Cristina Lopes, Jean-Marc Loingtier, and John Irwin, "Aspect-Oriented Programming", *ECOOP '97*, Lecture Notes in Computer Science, Springer, 1997. <https://doi.org/10.1007/BFb0053381>
- Carlo Ghezzi, Mehdi Jazayeri, and Dino Mandrioli, *Fundamentals of Software Engineering*, 2nd edition, Prentice Hall, 2003.
- Martin Fowler, "PresentationDomainDataLayering", martinfowler.com, 2015. <https://martinfowler.com/bliki/PresentationDomainDataLayering.html>
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017.
- Alistair Cockburn, "Hexagonal Architecture", 2005. <https://alistair.cockburn.us/hexagonal-architecture/>
- Wikipedia, "Separation of concerns". <https://en.wikipedia.org/wiki/Separation_of_concerns>
- Wikipedia, "Separation of presentation and content". <https://en.wikipedia.org/wiki/Separation_of_presentation_and_content>
