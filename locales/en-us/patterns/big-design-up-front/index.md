---
title: Big Design Up Front
slug: big-design-up-front
category: anti-patterns
kind: anti-pattern
summary: Trying to complete and freeze the whole design before writing any code, so decisions are made when you know the least.
aliases:
  - BDUF
  - Big Up-Front Design
  - Big Modeling Up Front
tags:
  - software-design
  - process
  - agile
  - architecture
related:
  - you-arent-gonna-need-it
  - analysis-paralysis
  - walking-skeleton
  - spike
  - tracer-bullet
  - speculative-generality
  - architecture-decision-record
  - keep-it-simple
---

# Big Design Up Front

## Summary

Big design up front (BDUF) is the practice of producing a complete, detailed design for a system, often hundreds of pages of models and specifications, and approving it before implementation starts. The appeal is real: thinking is cheaper than coding, and fixing a design on paper costs less than fixing it in production. The trouble is that the detailed design is written at the moment you know least about the problem, and it is then treated as a contract. When reality disagrees with it, which happens within weeks, the team either follows a design it knows is wrong or spends its energy defending the document.

## Also known as

BDUF, big up-front design, big modeling up front. The term was popularized by the [Extreme Programming](https://en.wikipedia.org/wiki/Extreme_programming) (XP) community as the thing XP was reacting against. The contrasting approaches are called incremental, evolutionary, or emergent design, and the middle ground is sometimes called "enough design up front" or "rough design up front".

## Symptoms

- **A long design phase with no running software.** Months pass between project kickoff and the first line of production code.
- **Design documents as deliverables.** Success is measured by sign-off on specifications, class diagrams, and interface definitions rather than by working features.
- **Exhaustive detail in uncertain areas.** The document specifies database columns for a feature whose rules nobody has confirmed with a customer.
- **Change requests against the design.** Developers who discover a better approach must file a formal change, so they often do not.
- **Abstractions for imagined futures.** The design includes plugin systems, generic rule engines, and multi-tenant hooks because "we will need them eventually".
- **A gap between the document and the code.** Six months in, the design document describes a system that does not exist, and nobody updates it.

## Causes

- **Cost-of-change curves from another era.** Early software engineering literature argued that defects cost far more to fix later in a project, which encouraged settling everything early. With automated tests, refactoring tools, and frequent delivery, the cost of changing code later is much lower than those curves assumed.
- **Contracting and governance.** Fixed-price contracts, stage-gate approvals, and procurement processes reward a finished specification because it can be estimated, priced, and audited.
- **The [waterfall model](https://en.wikipedia.org/wiki/Waterfall_model), as commonly misread.** Winston Royce's 1970 paper is often cited as the origin of sequential phases, yet Royce himself described the purely sequential version as risky and argued for iteration and building a pilot first.
- **Separation of designers and implementers.** When architects hand designs to separate teams, the design has to be complete because there will be no conversation later.
- **Fear of rework.** Teams that have been burned by a bad early decision overcorrect by trying to make every decision before starting.
- **Confusing design with documentation.** Thinking carefully is valuable; writing it all down in final form before you have tested any of it is the part that hurts.

## Consequences

- **Decisions are made with the least information.** The design locks in guesses about requirements, load, and technology that a few weeks of building would have tested.
- **Late feedback.** Users see nothing until the system is built, so misunderstandings surface when they are most expensive to fix.
- **Overbuilt systems.** Designing for every anticipated need produces flexibility nobody uses, the code-level result of which is [Speculative Generality](../speculative-generality/). Every unused abstraction still has to be read, tested, and maintained.
- **Rigid plans in a changing world.** Markets, regulations, and priorities change during the design phase itself, so the approved design may be outdated before coding starts.
- **Wasted effort when projects are canceled.** A project that stops after the design phase delivers nothing usable.
- **Erosion of trust.** When the code diverges from the design, the documents become fiction, and people stop reading any documentation at all.

## Example

A retailer wants to email customers when their order ships. The design phase produces a notification platform: channels are plugins, routing is a rule engine, templates are versioned, and delivery is abstracted for SMS, push, and webhooks that nobody has asked for.

```typescript
// Excerpt from the approved design, all written before the first email was sent.
interface NotificationChannel<TPayload> {
  readonly id: string;
  supports(kind: string): boolean;
  validate(payload: TPayload): ValidationResult;
  send(payload: TPayload, ctx: DeliveryContext): Promise<DeliveryReceipt>;
}
interface ChannelRegistry { register<T>(channel: NotificationChannel<T>): void; resolve(kind: string): NotificationChannel<unknown>[] }
interface RoutingRule { priority: number; matches(event: DomainEvent): boolean; channels(event: DomainEvent): string[] }
interface RuleEngine { addRule(rule: RoutingRule): void; evaluate(event: DomainEvent): string[] }
interface TemplateRepository { latest(templateId: string, locale: string, version?: number): Promise<Template> }
interface DeliveryContext { tenantId: string; correlationId: string; retryPolicy: RetryPolicy; quietHours?: QuietHours }

interface ValidationResult { ok: boolean; errors: string[] }
interface DeliveryReceipt { channelId: string; providerMessageId: string; acceptedAt: Date }
interface DomainEvent { type: string; tenantId: string; payload: Record<string, unknown> }
interface Template { id: string; version: number; subject: string; body: string }
interface RetryPolicy { maxAttempts: number; backoffMs: number }
interface QuietHours { startHour: number; endHour: number; timeZone: string }
```

Four months later, the platform has a registry, a rule engine, and a template store, but no shipping emails have been sent. When the first real requirement arrives, it does not fit: customers want one email per shipment, and orders can ship in several shipments, which the design modeled as a single `OrderShipped` event. The multi-tenant `tenantId` threads through every interface, even though the retailer has exactly one tenant: itself.

## Refactored solution

Do enough design to understand the problem and the risky decisions, then build the simplest thing that delivers the first real requirement end to end, and let the design grow as requirements arrive. Kent Beck's XP calls this incremental design; Fowler's "Is Design Dead?" describes how refactoring and automated tests make it practical. The guiding rule is [You Aren't Gonna Need It](../you-arent-gonna-need-it/): build for the needs you have, keep the code clean enough to change, and keep a few seams where change is likely.

```typescript
export interface Shipment {
  orderId: string;
  shipmentId: string;
  customerEmail: string;
  carrier: string;
  trackingNumber: string;
  items: { name: string; quantity: number }[];
}

export interface EmailSender { send(to: string, subject: string, html: string): Promise<void> }

function shipmentEmail(s: Shipment): { subject: string; html: string } {
  const lines = s.items.map((i) => `<li>${i.quantity} x ${i.name}</li>`).join("");
  return {
    subject: `Your order ${s.orderId} is on its way`,
    html: `<p>Shipped with ${s.carrier}, tracking ${s.trackingNumber}.</p><ul>${lines}</ul>`,
  };
}

// The one seam that matters today: the email provider will change, the rest is unknown.
export async function notifyShipment(shipment: Shipment, email: EmailSender): Promise<void> {
  const { subject, html } = shipmentEmail(shipment);
  await email.send(shipment.customerEmail, subject, html);
}

// Usage
const consoleSender: EmailSender = { send: async (to, subject) => console.log(`to=${to} subject=${subject}`) };
await notifyShipment(
  { orderId: "A-1001", shipmentId: "S-1", customerEmail: "pat@example.com", carrier: "UPS", trackingNumber: "1Z999", items: [{ name: "Mug", quantity: 2 }] },
  consoleSender,
);
```

This ships in days and immediately teaches the team that shipments, not orders, are the unit customers care about. When SMS arrives as a real requirement, you add a second sender and a small preference lookup; if a third and fourth channel appear, that is the time to extract a channel interface, following the [Rule of Three](../rule-of-three/). The design is still deliberate, but each decision is made when there is evidence for it.

Practices that replace a big up-front design without abandoning design:

1. **Design the risky parts first, briefly.** Identify the decisions that are expensive to reverse (data ownership, public APIs, security boundaries, core technology) and think hard about those. Record them in [Architecture Decision Records](../architecture-decision-record/).
2. **Build a [Walking Skeleton](../walking-skeleton/)** or a [Tracer Bullet](../tracer-bullet/): a thin, end-to-end slice through every layer, deployed, so architecture choices meet reality early.
3. **Run [spikes](../spike/)** for open technical questions, time-boxed and thrown away.
4. **Defer reversible decisions.** The Poppendiecks call this deciding as late as possible: wait until you have the information, but not so long that the decision is made by default.
5. **Refactor continuously,** backed by tests, so changing the design later is cheap. Without that discipline, "no up-front design" turns into no design at all.

## When to use

Substantial up-front design is the right choice when change is truly expensive or feedback is truly impossible:

- **Safety-critical and regulated systems.** Avionics, medical devices, and railway signaling require documented, reviewed designs before implementation, and certification processes expect them.
- **Hardware and firmware with fixed release points.** When the silicon or the device ships once, you cannot iterate after launch.
- **Public protocols and file formats.** A wire format or public API that third parties will implement is costly to change, so careful design before release pays off.
- **Contractual boundaries between organizations.** When separate companies build the parts, interface specifications must be agreed in advance.
- **Large, irreversible data decisions.** Partitioning strategies or identifiers for systems that will hold billions of records deserve real analysis first.

Even in these cases, prototypes, simulations, and staged releases reduce the amount you must get right purely on paper.

## When to not use

- **When requirements are uncertain or likely to change.** Most business software is in this category.
- **When you can deploy and get feedback quickly.** Feedback from running software is more reliable than any document.
- **When the design covers features nobody has asked for yet.** That is [Gold Plating](../gold-plating/) in design form.
- **When the design phase itself keeps growing.** If you cannot finish the design because each answer raises new questions, you are in [Analysis Paralysis](../analysis-paralysis/).
- **When the team has the skills and tests to refactor safely.** Then the cost of deferring decisions is low.

## Related patterns

- [You Aren't Gonna Need It](../you-arent-gonna-need-it/): the XP principle that counters building for imagined futures.
- [Analysis Paralysis](../analysis-paralysis/): the failure mode where design never finishes; BDUF finishes a design and then follows it past its usefulness.
- [Speculative Generality](../speculative-generality/): the code smell that over-detailed up-front designs leave behind.
- [Gold Plating](../gold-plating/): adding scope nobody requested; BDUF often gold-plates at the design stage.
- [Walking Skeleton](../walking-skeleton/) and [Tracer Bullet](../tracer-bullet/): thin end-to-end slices that test architecture early.
- [Spike](../spike/): a time-boxed experiment that answers a design question with code.
- [Architecture Decision Record](../architecture-decision-record/): a lightweight way to capture the decisions that do deserve early thought.
- [Keep It Simple](../keep-it-simple/): the general preference for the simplest design that works.

## References and further reading

- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999; 2nd edition with Cynthia Andres, 2004. Introduces incremental design as an alternative to big up-front design.
- Martin Fowler, "Is Design Dead?", martinfowler.com, revised 2004. Compares planned and evolutionary design. <https://martinfowler.com/articles/designDead.html>
- Martin Fowler, "Yagni", martinfowler.com, 2015. <https://martinfowler.com/bliki/Yagni.html>
- Martin Fowler, "DesignStaminaHypothesis", martinfowler.com, 2007. <https://martinfowler.com/bliki/DesignStaminaHypothesis.html>
- Winston W. Royce, "Managing the Development of Large Software Systems", Proceedings of IEEE WESCON, 1970.
- Mary Poppendieck and Tom Poppendieck, *Lean Software Development: An Agile Toolkit*, Addison-Wesley, 2003. Discusses deciding as late as possible.
- George Fairbanks, *Just Enough Software Architecture: A Risk-Driven Approach*, Marshall & Brainerd, 2010. Matching the amount of design to the risk.
- Andrew Hunt and David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999. Introduces tracer bullets.
- Wikipedia, "Big design up front". <https://en.wikipedia.org/wiki/Big_design_up_front>
