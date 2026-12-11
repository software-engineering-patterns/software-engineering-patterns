---
title: Gall's Law
slug: galls-law
category: principles
kind: principle
summary: A complex system that works has always grown from a simple system that worked, so start with something small that runs and evolve it.
aliases:
  - Gall's Law of Systems
tags:
  - systems-thinking
  - incremental-development
  - architecture
  - simplicity
related:
  - walking-skeleton
  - keep-it-simple
  - worse-is-better
  - big-bang-rewrite
  - second-system-effect
  - strangler-fig-application
  - big-design-up-front
  - you-arent-gonna-need-it
---

# Gall's Law

## Summary

Gall's Law observes that working complex systems are grown, not designed whole. You cannot specify a large system on paper, build all of it at once, and expect it to work; and when such a system fails, you usually cannot patch it into working order either. What you can do is build a small system that works end to end, then add to it one working step at a time.

## Statement

John Gall wrote, in *Systemantics*:

> A complex system that works is invariably found to have evolved from a simple system that worked. A complex system designed from scratch never works and cannot be patched up to make it work. You have to start over with a working simple system.

The passage makes three claims. Working complex systems have a history of being simpler working systems. Complex systems designed from scratch fail. And failed complex systems are not repaired by more design; you go back to something simple that works.

## Origin

John Gall (1925 to 2014) was an American pediatrician at the University of Michigan who, as a sideline, collected examples of how human-made [systems](https://en.wikipedia.org/wiki/Systems_theory) misbehave. He published them as a tongue-in-cheek treatise, *General Systemantics: An Essay on How Systems Work, and Especially How They Fail*, first self-published in 1975 and reissued in 1977 by Quadrangle/The New York Times Book Company as *Systemantics: How Systems Work and Especially How They Fail*. Later editions appeared as *Systemantics: The Underground Text of Systems Lore* (1986) and *The Systems Bible* (2002).

Gall was writing about governments, railways, and bureaucracies as much as about computers, and he did not call the passage a "law". Software designers picked it up: Ken Orr quoted it in 1981, and Grady Booch quoted it in his object-oriented design books from 1991 onward, which spread it through the software community. The quotation is often cited without its context; in the book it is preceded by the warning that a simple system may or may not work. Simplicity is necessary, not sufficient.

## Explanation

Why would a system designed from scratch never work? Gall's broader argument is that [complex systems](https://en.wikipedia.org/wiki/Complex_system) behave in ways their designers cannot predict. Components interact, feedback loops appear, and the system develops goals of its own. A design on paper captures the designer's model of the system, and the bigger the system, the further the real thing drifts from that model. Every interaction you did not anticipate is a failure you will meet only when everything is assembled, all at once, with no working baseline to compare against.

A simple system that works gives you three things a big design cannot:

- **A baseline.** When you add one thing and the system breaks, you know what broke it.
- **Feedback from reality.** Users, load, data, and operations teach you which of your assumptions were wrong while they are still cheap to change.
- **Something to fall back to.** If an extension fails, you remove it and still have a working system.

This is why the law resonates with [iterative and incremental development](https://en.wikipedia.org/wiki/Iterative_and_incremental_development), with agile methods, and with Fred Brooks's advice in "No Silver Bullet" to grow software rather than build it. It also explains why [Big Bang Rewrites](../big-bang-rewrite/) so often fail: a rewrite is a complex system designed from scratch, built in parallel with a working one it is supposed to replace, and it gets no feedback from reality until cutover day.

Gall's Law is related to several other entries in this catalog, and it helps to be clear about the differences:

- [Keep It Simple](../keep-it-simple/) is about the design of any given piece: prefer the simplest solution that works. Gall's Law is about the *history* of a system: complexity has to be reached by evolution from working simplicity.
- [You Aren't Gonna Need It](../you-arent-gonna-need-it/) says not to build features before you need them. Gall's Law gives a deeper reason: even features you will need should arrive one at a time on top of something that works.
- [Worse Is Better](../worse-is-better/) argues that a simple, incomplete system that ships tends to beat a complete, correct one that does not. It is a claim about adoption; Gall's Law is a claim about whether the complex system works at all.
- The [Second-System Effect](../second-system-effect/) describes designers who, after a successful simple system, overload its successor with everything they held back. It is one common way of violating Gall's Law.
- The [Walking Skeleton](../walking-skeleton/) is a practice that applies it: build the thinnest end-to-end slice that runs in production first.

## Example

A retailer wants a new fulfillment platform. The first design on the whiteboard has an event bus, an order service, an inventory service, a payment service, a saga orchestrator, a notification service, and a data lake, all to launch together in nine months. Gall's Law suggests a different first release: one deployable that takes an order, charges it, and records it, running in production with real orders from one store. Everything else is added one working step at a time.

The first version is a short pipeline of steps. It is deliberately simple, but it has one seam: each step is a named function with a compensation, so later steps can be added and removed independently.

```typescript
interface Order { id: string; customerId: string; lines: { sku: string; quantity: number; unitPriceMinor: number }[] }

interface FulfillmentContext {
  order: Order;
  paymentReference?: string;
  reservationId?: string;
}

interface Step {
  name: string;
  run(ctx: FulfillmentContext): Promise<void>;
  compensate?(ctx: FulfillmentContext): Promise<void>;
}

export class FulfillmentPipeline {
  constructor(private readonly steps: readonly Step[], private readonly log: (msg: string) => void = console.log) {}

  async fulfill(order: Order): Promise<FulfillmentContext> {
    const ctx: FulfillmentContext = { order };
    const done: Step[] = [];
    for (const step of this.steps) {
      try {
        await step.run(ctx);
        done.push(step);
        this.log(`order ${order.id}: ${step.name} ok`);
      } catch (error) {
        this.log(`order ${order.id}: ${step.name} failed, compensating ${done.length} steps`);
        for (const finished of done.reverse()) await finished.compensate?.(ctx);
        throw error;
      }
    }
    return ctx;
  }
}

// Version 1: three steps, one database, one payment provider.
declare const db: { insertOrder(order: Order, paymentRef: string): Promise<void> };
declare const payments: {
  charge(orderId: string, amountMinor: number): Promise<string>;
  refund(reference: string): Promise<void>;
};
declare const mailer: { sendConfirmation(customerId: string, orderId: string): Promise<void> };

const total = (o: Order) => o.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceMinor, 0);

const charge: Step = {
  name: "charge",
  run: async (ctx) => { ctx.paymentReference = await payments.charge(ctx.order.id, total(ctx.order)); },
  compensate: async (ctx) => { if (ctx.paymentReference) await payments.refund(ctx.paymentReference); },
};

const record: Step = {
  name: "record",
  run: async (ctx) => db.insertOrder(ctx.order, ctx.paymentReference!),
};

const confirm: Step = {
  name: "confirm",
  run: async (ctx) => mailer.sendConfirmation(ctx.order.customerId, ctx.order.id),
};

export const fulfillmentV1 = new FulfillmentPipeline([charge, record, confirm]);
```

Version 1 goes live for one store. Within two weeks it reveals something the whiteboard design had wrong: overselling happens because stock counts in stores lag by hours, so a reservation must happen *before* the charge, not after it as the original design assumed. The team adds exactly one step, behind a [Feature Toggle](../feature-toggle/), and watches it in production.

```typescript
declare const inventory: {
  reserve(lines: Order["lines"]): Promise<string>;
  release(reservationId: string): Promise<void>;
};
declare const flags: { isEnabled(flag: string, storeId: string): boolean };

const reserveStock: Step = {
  name: "reserve-stock",
  run: async (ctx) => { ctx.reservationId = await inventory.reserve(ctx.order.lines); },
  compensate: async (ctx) => { if (ctx.reservationId) await inventory.release(ctx.reservationId); },
};

export function pipelineFor(storeId: string): FulfillmentPipeline {
  const steps = flags.isEnabled("reserve-before-charge", storeId)
    ? [reserveStock, charge, record, confirm]
    : [charge, record, confirm];
  return new FulfillmentPipeline(steps);
}
```

Each subsequent change follows the same rhythm. When reservation traffic grows, `inventory` moves out into its own service behind the same interface. When confirmation emails start slowing checkout, the `confirm` step publishes a message instead of sending mail inline, and a queue appears. A year later the system has several services and an event bus, much like the original whiteboard, except that every piece was added to a system that already worked, the order of steps reflects what production taught, and two of the planned services turned out to be unnecessary.

## When to use

- Starting a new product or platform, especially when requirements are uncertain or the domain is new to the team.
- Replacing a legacy system, where the temptation is to design the complete replacement up front.
- Planning a migration to a distributed architecture, such as microservices, from a working monolith.
- Reviewing an architecture proposal that requires many new components to be finished before anything can run.
- Recovering a failed or stalled project: find the smallest part that can be made to work and start from there.

## When to not use

- As an argument against all upfront design. Some decisions (data ownership, security model, regulatory constraints) are expensive to change and deserve thought before the first line of code.
- For systems that cannot be deployed incrementally, such as some embedded, aerospace, or medical devices, where a staged rollout to real users is impossible. Use simulation, prototypes, and formal methods to get the feedback instead.
- When you are building a well-understood system for the second or third time and a known, proven design exists. Reusing a working design is itself evolving from something that worked.
- As an excuse to ship something that does not work. The law requires a simple system that *works*; a broken minimal product teaches you very little.

## Applying the principle

1. **Find the smallest end-to-end slice that delivers real value.** One store, one product type, one payment method. It must run in a production-like environment, not only on a laptop.
2. **Put it in front of reality early.** Real users, real data, real operations. Feedback from production is the whole point.
3. **Add one thing at a time and keep the system working after each.** Use feature toggles, small deployments, and fast rollbacks so each increment can be judged on its own.
4. **Leave seams, not frameworks.** A clear interface between steps or modules makes later extraction cheap. A speculative framework for extensibility you have not needed yet is the complexity Gall warns about.
5. **When replacing a system, grow the new one around the old.** The [Strangler Fig Application](../strangler-fig-application/) lets you move behavior piece by piece while the whole keeps working.
6. **When an increment fails badly, back it out.** Return to the last working state rather than layering fixes onto a broken one.

## Misapplication and limits

Gall's Law is an empirical observation phrased as an absolute. "Never" and "invariably" are rhetorical; some large systems designed carefully up front do work, especially when their designers had built similar systems before. Read it as a strong prior, not a theorem.

It is also easy to use the law to justify accumulated mess. A system that grew one step at a time without anyone stepping back to restructure it becomes a [Big Ball of Mud](../big-ball-of-mud/). Evolution needs refactoring alongside it: each step should leave the structure fit for the next step.

The law does not say how small "simple" should be or how fast to grow. A walking skeleton that takes six months to build is not simple. Conversely, a slice so thin that it exercises none of the hard parts (data volume, integrations, failure handling) gives false confidence.

Finally, the advice to "start over with a working simple system" is not a license for a [Big Bang Rewrite](../big-bang-rewrite/). Starting over, in Gall's sense, means returning to something small that runs and growing again, which in practice often means carving a working core out of the existing system.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Every stage is a working system that delivers value and feedback | Early versions look underwhelming next to the planned design |
| Failures are localized to the latest increment | Without deliberate refactoring, incremental growth drifts into a big ball of mud |
| Surfaces wrong assumptions while they are cheap to fix | Some architectural decisions are costly to reverse once made casually |
| Avoids building components that turn out to be unnecessary | Requires infrastructure for frequent, safe deployment |
| Keeps a fallback state available at all times | Hard to sell to stakeholders who expect a complete plan and date |

The central tension is between foresight and feedback. A complete design promises that every part will fit, but its promise is untested until the end. Incremental growth gives you constant evidence, but each step is taken with limited view of where the system is going. Gall's Law comes down firmly on the side of feedback for complex systems, and the practical answer is to do just enough design to choose good seams, then let the working system tell you what to build next.

## Related patterns

- [Walking Skeleton](../walking-skeleton/): a concrete practice for building the first simple system that works.
- [Keep It Simple](../keep-it-simple/): simplicity in each design decision; Gall's Law is about how a system's complexity should be reached.
- [Worse Is Better](../worse-is-better/): simple systems that ship tend to win; a related argument about adoption.
- [Big Bang Rewrite](../big-bang-rewrite/): the anti-pattern of designing a complete replacement from scratch.
- [Second-System Effect](../second-system-effect/): overloading a successor system, a common way to break the law.
- [Strangler Fig Application](../strangler-fig-application/): replaces a system incrementally while it keeps working.
- [Big Design Up Front](../big-design-up-front/): the anti-pattern of specifying everything before building anything.
- [You Aren't Gonna Need It](../you-arent-gonna-need-it/): defers features until they are needed, so complexity arrives one step at a time.

## References and further reading

- John Gall, *Systemantics: How Systems Work and Especially How They Fail*, Quadrangle/The New York Times Book Company, 1977. First self-published in 1975 as *General Systemantics*.
- John Gall, *The Systems Bible: The Beginner's Guide to Systems Large and Small*, General Systemantics Press, 2002. The third edition of *Systemantics*.
- Grady Booch, Robert A. Maksimchuk, Michael W. Engle, Bobbi J. Young, Jim Conallen, and Kelli A. Houston, *Object-Oriented Analysis and Design with Applications*, 3rd edition, Addison-Wesley, 2007.
- Frederick P. Brooks Jr., "No Silver Bullet: Essence and Accidents of Software Engineering", *Computer*, 20(4), 1987. Reprinted in *The Mythical Man-Month*, anniversary edition, Addison-Wesley, 1995.
- Martin Fowler, "MonolithFirst", martinfowler.com, 2015. <https://martinfowler.com/bliki/MonolithFirst.html>
- Martin Fowler, "Strangler Fig Application", martinfowler.com. <https://martinfowler.com/bliki/StranglerFigApplication.html>
- Alistair Cockburn, *Crystal Clear: A Human-Powered Methodology for Small Teams*, Addison-Wesley, 2004. Describes the Walking Skeleton.
- Wikipedia, "Systemantics". <https://en.wikipedia.org/wiki/Systemantics>
- Wikipedia, "John Gall (author)". <https://en.wikipedia.org/wiki/John_Gall_(author)>
