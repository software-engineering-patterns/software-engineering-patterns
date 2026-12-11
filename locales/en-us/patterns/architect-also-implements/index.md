---
title: Architect Also Implements
slug: architect-also-implements
category: organizational
kind: pattern
summary: The people who make architectural decisions also write production code, so their designs stay grounded in what the code actually needs.
aliases:
  - Hands-On Architect
  - Coding Architect
tags:
  - architecture
  - team-structure
  - feedback
  - organizational-patterns
related:
  - architecture-decision-record
  - architecture-fitness-function
  - walking-skeleton
  - pair-programming
  - request-for-comments-process
  - enabling-team
  - big-design-up-front
  - conways-law
---

# Architect Also Implements

## Summary

Architect Also Implements says that whoever shapes a system's architecture should also be writing a meaningful share of its code. Architects who build alongside the team learn quickly where their designs help and where they hurt, and the team learns the architecture by seeing it in working code rather than in diagrams. The pattern comes from James Coplien and Neil Harrison's catalog of organizational patterns.

## Also known as

Hands-On Architect, Coding Architect. Martin Fowler's essay "Who Needs an Architect?" describes a related contrast between an architect who makes all the important decisions from above and one who works closely with developers and helps them grow.

## Intent

Keep architectural decisions connected to the realities of implementation, give the architect fast feedback on the consequences of their choices, and let developers learn the architecture through direct collaboration instead of through handed-down documents.

## Problem

A logistics company has an architecture group of three senior engineers. They produce reference architectures, review designs, and approve technology choices for twelve delivery teams. None of them has committed code in eighteen months.

Their latest standard says every service must publish domain events through a shared event library with a schema registry and an outbox table. It looks clean on the diagram. In practice, the library's retry behavior duplicates events under load, the outbox migration locks a busy table for minutes, and the schema registry client adds 200 milliseconds to cold starts on the serverless functions two teams use. Each team discovers these problems separately and works around them differently. The architects hear about it months later, in a design review, as complaints that sound like resistance to the standard.

From the architects' side, the teams seem undisciplined. From the teams' side, the architects seem out of touch. Both views are partly right, and the root cause is structural: the people deciding never feel the consequences of their decisions, and the people feeling them have no easy channel back. This is the classic [ivory tower](https://en.wikipedia.org/wiki/Ivory_tower) failure.

## Context and forces

- **Architectural decisions are expensive to reverse.** You want the people making them to have the best possible information.
- **Code is where the truth is.** Performance, testability, and the friction of an abstraction only show up when someone builds with it.
- **Architects have broad responsibilities.** Time spent coding is time not spent on cross-team alignment, stakeholder discussions, and long-range planning.
- **Critical paths need reliable people.** An architect who is pulled into meetings is a risky owner for urgent production work.
- **Authority without credibility does not stick.** Teams follow guidance from someone who clearly understands their daily work far more readily than from someone who does not.
- **Skills decay.** A senior engineer who stops coding loses touch with current tools and idioms within a couple of years.

## Solution

Make implementation part of the architect's job. The architect works inside a delivery team (or rotates through teams) and writes production code, especially code that embodies the architecture: the first slice through a new boundary, the shared abstraction everyone will use, the hardest integration. They pair with developers on that work and stay involved long enough to live with the result.

Coplien and Harrison pair this pattern with a companion, *Architect Controls Product*: one person or a small group keeps the architecture coherent. Architect Also Implements keeps that control honest. The architect's authority comes from building, not just from approving.

The participants are:

- **Architect**: makes or facilitates architectural decisions and writes production code, especially foundational pieces.
- **Developers**: build features on top of the architecture, pair with the architect, and feed back problems early.
- **Architectural artifacts**: decision records, fitness functions, and reference implementations that the architect writes as code or alongside it.
- **Feedback loop**: the architect's own experience using the design, plus direct conversation with the developers who use it.

A practical rule many teams adopt: the architect should not own a task on the critical path of a release, because architecture work will interrupt them. They should instead build things that are important but schedule-tolerant, such as the reference implementation of a new integration style, a shared library, or the [Walking Skeleton](../walking-skeleton/) for a new system.

## Structure

```mermaid
flowchart TD
    A[Architect] -->|proposes design| D[Architectural decision]
    A -->|writes first implementation| C[Reference code in the product]
    D --> C
    C -->|friction, defects, performance| A
    Dev[Developers] -->|pair on and extend| C
    Dev -->|feedback in daily work| A
    D --> R[Decision record and fitness functions]
```

The architect's decision becomes code quickly, often code the architect writes personally with developers alongside. What that code reveals flows straight back to the architect, who adjusts the decision before it spreads. Developers learn the design from the code and from pairing, and the decision is recorded so later readers know why it exists.

## Example

Suppose the architect has decided that every command handler in an order platform must be idempotent and must publish events through a transactional outbox. Instead of writing a standards document, the architect implements the first handler and the small helper that makes the decision easy to follow. This TypeScript code is the kind of contribution the pattern produces.

```typescript
export interface Tx {
  query<T = unknown>(sql: string, params?: unknown[]): Promise<T[]>;
}

export interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

export interface DomainEvent {
  type: string;
  aggregateId: string;
  payload: Record<string, unknown>;
}

export interface CommandResult<R> {
  result: R;
  events: DomainEvent[];
}

// The architectural decision, made executable: idempotency plus outbox in one place.
export function defineCommandHandler<C extends { idempotencyKey: string }, R>(
  name: string,
  handle: (tx: Tx, command: C) => Promise<CommandResult<R>>,
) {
  return async (db: Database, command: C): Promise<R> =>
    db.transaction(async (tx) => {
      const prior = await tx.query<{ response: R }>(
        "SELECT response FROM processed_commands WHERE handler = $1 AND idempotency_key = $2",
        [name, command.idempotencyKey],
      );
      if (prior[0]) return prior[0].response;

      const { result, events } = await handle(tx, command);

      for (const event of events) {
        await tx.query(
          "INSERT INTO outbox (event_type, aggregate_id, payload) VALUES ($1, $2, $3)",
          [event.type, event.aggregateId, JSON.stringify(event.payload)],
        );
      }
      await tx.query(
        "INSERT INTO processed_commands (handler, idempotency_key, response) VALUES ($1, $2, $3)",
        [name, command.idempotencyKey, JSON.stringify(result)],
      );
      return result;
    });
}

// The first real handler, written by the architect while pairing with the team.
interface PlaceOrder {
  idempotencyKey: string;
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}

export const placeOrder = defineCommandHandler<PlaceOrder, { orderId: string }>(
  "place-order",
  async (tx, cmd) => {
    if (cmd.lines.length === 0) throw new Error("An order needs at least one line");
    const totalCents = cmd.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
    const orderId = crypto.randomUUID();
    await tx.query(
      "INSERT INTO orders (id, customer_id, total_cents, status) VALUES ($1, $2, $3, 'placed')",
      [orderId, cmd.customerId, totalCents],
    );
    return {
      result: { orderId },
      events: [{ type: "OrderPlaced", aggregateId: orderId, payload: { customerId: cmd.customerId, totalCents } }],
    };
  },
);

// Usage from an HTTP route or message consumer:
// const { orderId } = await placeOrder(db, { idempotencyKey: req.headers["idempotency-key"], ...body });
```

Writing this taught the architect three things a document would have hidden. The `processed_commands` table needs a retention policy or it grows forever. Storing the response as JSON means handlers must return serializable values, which rules out returning class instances. And the idempotency check alone does not stop two concurrent requests with the same key: both can pass the `SELECT` before either inserts. A unique constraint on `(handler, idempotency_key)` makes the second transaction fail and roll back, and the caller retries into the stored response. The final design addressed all three before any other team adopted it.

## When to use

- You are making architectural decisions that will shape how many developers work for years, and you want them tested against real code first.
- Teams are complaining that architectural standards do not fit their reality, or are quietly working around them.
- A new architectural style, platform, or integration approach is being introduced and someone needs to build the first real instance.
- The organization is small enough (one to several teams) that the architect can realistically spend a third or more of their time coding.
- You want to grow architectural skill in developers through pairing rather than through review gates.

## When to not use

- The architect role is mainly about enterprise-wide portfolio, vendor, or compliance decisions that do not map to any one codebase. Coding on a single team would not give them representative feedback.
- The architect would end up owning critical-path delivery work while also being pulled into cross-team meetings, which makes them a bottleneck for both.
- The organization uses the label "architect" for a pure facilitation role and has a strong, trusted engineering staff that already owns design decisions. Adding implementation duties there adds little.
- You are under acute delivery pressure and the architect's coding time would come entirely from overtime. That is a path to burnout, not better design.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Designs are validated against real code before they spread | Less time for cross-team coordination and long-range planning |
| Architects keep current technical skills and credibility | Architects can become a delivery bottleneck if given critical-path work |
| Developers learn the architecture by pairing, not by reading | Risk of the architect favoring their own team's codebase and perspective |
| Feedback on bad decisions arrives in days, not months | Harder to staff: needs people who are strong at both design and coding |
| Architectural decisions arrive as working, reusable code | Architects may drift into "just coding" and neglect the architecture role |

The central tension is between breadth and depth. An architect who never codes has the widest view and the weakest feedback; an architect who only codes has deep feedback and no time to look up. The pattern asks for a deliberate split, and the split has to be protected in both directions: architects should not be pulled entirely into meetings, and they should not retreat entirely into the code.

## Implementation notes

- **Choose the right code.** Foundational pieces, reference implementations, and proofs of concept that become production code are ideal. Feature work with hard deadlines is not.
- **Pair, do not hand off.** The point is shared understanding. If the architect writes the foundation alone and throws it over the wall, you lose half the value.
- **Rotate across teams.** In a multi-team organization, an architect who spends a few months embedded in each team gets broader feedback than one who stays in a single team.
- **Turn decisions into code artifacts.** Record decisions as an [Architecture Decision Record](../architecture-decision-record/), then encode the important ones as an [Architecture Fitness Function](../architecture-fitness-function/) so they are enforced without the architect watching.
- **Mind Conway's law.** The architect's position in the organization shapes the architecture they produce, as [Conway's Law](../conways-law/) predicts. Embedding them in teams makes the communication structure, and so the design, less top-down.
- **Watch the anti-pattern on the other side.** An architect who designs everything up front and then codes it alone is practicing [Big Design Up Front](../big-design-up-front/) with extra steps.

## Known uses

- Coplien and Harrison report the pattern from their studies of software organizations, including highly productive teams they observed while building their pattern language.
- Many organizations that use a staff or principal engineer track (rather than a separate architect job family) expect those engineers to keep writing code, which is this pattern under another name.
- Open source projects routinely work this way: the maintainers who set a project's architecture are usually its most active committers.

## Related patterns

- [Architecture Decision Record](../architecture-decision-record/): captures the reasoning behind decisions the architect validated in code.
- [Architecture Fitness Function](../architecture-fitness-function/): automates the enforcement of decisions so the architect need not police them.
- [Walking Skeleton](../walking-skeleton/): an ideal first coding task for an architect on a new system.
- [Pair Programming](../pair-programming/): the main vehicle for transferring architectural understanding.
- [Request for Comments Process](../request-for-comments-process/): a way to gather wide input before the architect builds the first version.
- [Enabling Team](../enabling-team/): a team shape in which architecture experts help other teams by working alongside them.
- [Big Design Up Front](../big-design-up-front/): the approach this pattern counterbalances.
- [Conway's Law](../conways-law/): explains why where the architect sits shapes the system.

## References and further reading

- James O. Coplien and Neil B. Harrison, *Organizational Patterns of Agile Software Development*, Pearson Prentice Hall, 2004. The source of "Architect Also Implements" and "Architect Controls Product".
- James O. Coplien, "A Generative Development-Process Pattern Language", in *Pattern Languages of Program Design*, edited by James O. Coplien and Douglas C. Schmidt, Addison-Wesley, 1995. An earlier form of these organizational patterns.
- Martin Fowler, "Who Needs an Architect?", *IEEE Software*, 2003. <https://martinfowler.com/ieeeSoftware/whoNeedsArchitect.pdf>
- Gregor Hohpe, *The Software Architect Elevator*, O'Reilly, 2020. On architects moving between the boardroom and the code.
- Joel Spolsky, "Don't Let Architecture Astronauts Scare You", Joel on Software, 2001. <https://www.joelonsoftware.com/2001/04/21/dont-let-architecture-astronauts-scare-you/>
- Andrew Harmel-Law, "Scaling the Practice of Architecture, Conversationally", martinfowler.com, 2021. <https://martinfowler.com/articles/scaling-architecture-conversationally.html>
- Ward Cunningham and contributors, "Architect Also Implements", WikiWikiWeb. <https://wiki.c2.com/?ArchitectAlsoImplements>
- Wikipedia, "Organizational patterns". <https://en.wikipedia.org/wiki/Organizational_patterns>
