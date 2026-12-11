---
title: Chain of Responsibility
slug: chain-of-responsibility
category: object-oriented-design
kind: pattern
summary: Pass a request along a chain of handler objects until one of them decides it, so the sender never needs to know which handler will act.
aliases:
  - Chain of Command
  - Middleware chain
tags:
  - gof
  - behavioral
  - decoupling
  - middleware
related:
  - decorator
  - composite
  - command
  - interceptor
  - pipes-and-filters
  - routing-slip
  - content-based-router
  - strategy
---

# Chain of Responsibility

## Summary

Chain of Responsibility lines up a series of handler objects that share one interface. A request enters at the head of the chain, and each handler either deals with it or hands it to the next one. The sender talks to the first handler only, so you can add, remove, and reorder the rules that decide a request without touching the code that sends it.

## Also known as

Chain of Command is an older informal name. In web frameworks the same idea goes by middleware, a middleware chain, or a filter chain, though those variants usually let every handler do some work rather than stopping at the first one that claims the request.

## Intent

Avoid coupling the sender of a request to its receiver by giving more than one object a chance to handle the request. Chain the receiving objects and pass the request along the chain until an object handles it. That is close to the wording in the [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) book, and it captures the two ideas that matter: the sender does not pick the receiver, and the receivers are arranged in an order that expresses priority.

## Problem

Picture the refund service of an online store. A customer asks for money back, and someone or something has to decide. The first version was a single rule: refunds under $25 are approved automatically, everything else goes to a support agent. Then the business grew.

- Refunds for "changed my mind" are rejected after the 30-day return window, but damaged goods are refundable any time.
- Customers flagged by the fraud team must be held for the finance queue, whatever the amount.
- Support agents can approve up to $150 on their own. Above that, a manager signs off.
- During the holiday season, the return window stretches to 60 days.

The code that grew out of this is one function with a dozen nested conditions:

```typescript
async function decideRefund(req: RefundRequest): Promise<Decision> {
  if (req.reason === "changed-mind" && req.daysSinceDelivery > returnWindowDays()) {
    return { outcome: "rejected", by: "policy", note: "outside return window" };
  }
  const risk = await riskService.score(req.customerId);
  if (risk > 0.8) return { outcome: "escalated", queue: "finance", note: "risk hold" };
  if (req.amountCents <= 2_500 && req.reason !== "not-received") return { outcome: "approved", by: "auto" };
  if (req.amountCents <= 15_000) return { outcome: "approved", by: "support-agent" };
  // ...and the manager rules, the seasonal rules, the marketplace-seller rules
  return { outcome: "escalated", queue: "manager", note: "over agent limit" };
}
```

Each rule is simple, but the function is not. The order of the checks is business policy (fraud must run before auto-approval), yet it is buried in control flow. The marketplace team wants sellers to configure their own first step. Testing the agent limit means stubbing the risk service. A product manager asks "what happens to a $200 damaged-item refund from a flagged customer in December?" and nobody can answer without reading the whole thing.

## Context and forces

- **Several objects could handle a request, and which one should is decided at run time.** The amount, the reason, the customer, and the season all matter.
- **Order expresses policy.** Some rules must run before others, and the business changes that order.
- **The sender should not know the receivers.** The refund endpoint should not care whether a rule lives in-process, calls a risk service, or will be replaced next quarter.
- **Rules come and go independently.** A seasonal rule should be added in December and removed in January without editing the others.
- **Some requests might not be handled at all.** You need an explicit answer for "nobody claimed this".
- **Indirection hides the path.** When a decision is spread across objects, finding out which one decided becomes a debugging task of its own.

## Solution

Give every rule its own handler object behind a common interface with one method, such as `handle(request)`. Each handler holds a reference to its successor. When a request arrives, the handler checks whether it is responsible. If so, it returns a result. If not, it forwards the request to its successor. The client builds the chain once, at startup or from configuration, and sends every request to the head.

The participants are:

- **Handler**: the interface for handling requests, plus (optionally) the link to the successor.
- **Concrete handlers**: individual rules. Each one handles the requests it is responsible for and forwards the rest.
- **Client**: assembles the chain and submits requests to its first handler.

The chain is a [linked list](https://en.wikipedia.org/wiki/Linked_list) of decision makers, and the pattern trades one big conditional for many small ones that each know only their own business. The [coupling](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) between sender and receiver drops to a single reference to the head of the chain.

Two shapes are common in practice. In the **classic** shape, the first handler that claims the request ends the walk, as in the refund example. In the **pipeline** shape, used by HTTP [middleware](https://en.wikipedia.org/wiki/Middleware), every handler may do some work and then call the next one, and any handler may stop early (for example, an authentication check that rejects a request). Both are the same pattern; they differ in whether forwarding is the exception or the rule.

## Structure

```mermaid
classDiagram
    class Client
    class RefundHandler {
        <<interface>>
        +setNext(handler) RefundHandler
        +handle(request) Promise~Decision~
    }
    class BaseRefundHandler {
        <<abstract>>
        -next: RefundHandler
        #passOn(request) Promise~Decision~
    }
    class ReturnWindowPolicy
    class FraudScreen
    class AutoApprove
    class AgentApproval
    class ManagerEscalation
    Client --> RefundHandler : sends to head
    RefundHandler <|.. BaseRefundHandler
    BaseRefundHandler <|-- ReturnWindowPolicy
    BaseRefundHandler <|-- FraudScreen
    BaseRefundHandler <|-- AutoApprove
    BaseRefundHandler <|-- AgentApproval
    BaseRefundHandler <|-- ManagerEscalation
    BaseRefundHandler o--> RefundHandler : next
```

The client holds a reference to the first handler only. Every concrete handler extends a small base class that stores the successor and offers a `passOn` helper. A request travels from `ReturnWindowPolicy` to `FraudScreen` to `AutoApprove` and so on until one of them returns a decision. `ManagerEscalation` sits at the end as a catch-all, so every request gets an answer.

## Example

The domain types come first. A discriminated union makes every possible outcome explicit:

```typescript
type RefundReason = "damaged" | "late" | "changed-mind" | "not-received";

interface RefundRequest {
  id: string;
  orderId: string;
  customerId: string;
  amountCents: number;
  reason: RefundReason;
  daysSinceDelivery: number;
}

type Decision =
  | { outcome: "approved"; by: string }
  | { outcome: "rejected"; by: string; note: string }
  | { outcome: "escalated"; queue: "manager" | "finance"; note: string };

interface RefundHandler {
  setNext(next: RefundHandler): RefundHandler;
  handle(request: RefundRequest): Promise<Decision>;
}

abstract class BaseRefundHandler implements RefundHandler {
  private next?: RefundHandler;

  setNext(next: RefundHandler): RefundHandler {
    this.next = next;
    return next; // returning the successor allows a.setNext(b).setNext(c)
  }

  protected passOn(request: RefundRequest): Promise<Decision> {
    if (this.next) return this.next.handle(request);
    return Promise.resolve({ outcome: "escalated", queue: "manager", note: "no rule matched" });
  }

  abstract handle(request: RefundRequest): Promise<Decision>;
}
```

Each rule is a small class that knows only its own condition:

```typescript
class ReturnWindowPolicy extends BaseRefundHandler {
  constructor(private readonly windowDays: number) { super(); }

  async handle(req: RefundRequest): Promise<Decision> {
    if (req.reason === "changed-mind" && req.daysSinceDelivery > this.windowDays) {
      return { outcome: "rejected", by: "policy", note: `outside ${this.windowDays}-day return window` };
    }
    return this.passOn(req);
  }
}

interface RiskService { score(customerId: string): Promise<number> }

class FraudScreen extends BaseRefundHandler {
  constructor(private readonly risk: RiskService, private readonly threshold: number) { super(); }

  async handle(req: RefundRequest): Promise<Decision> {
    const score = await this.risk.score(req.customerId);
    if (score >= this.threshold) {
      return { outcome: "escalated", queue: "finance", note: `risk score ${score.toFixed(2)}` };
    }
    return this.passOn(req);
  }
}

class AutoApprove extends BaseRefundHandler {
  constructor(private readonly limitCents: number) { super(); }

  async handle(req: RefundRequest): Promise<Decision> {
    // "Not received" needs a carrier check, so it never auto-approves.
    if (req.amountCents <= this.limitCents && req.reason !== "not-received") {
      return { outcome: "approved", by: "auto" };
    }
    return this.passOn(req);
  }
}

class AgentApproval extends BaseRefundHandler {
  constructor(private readonly limitCents: number) { super(); }

  async handle(req: RefundRequest): Promise<Decision> {
    if (req.amountCents <= this.limitCents) return { outcome: "approved", by: "support-agent" };
    return this.passOn(req);
  }
}

class ManagerEscalation extends BaseRefundHandler {
  async handle(req: RefundRequest): Promise<Decision> {
    return { outcome: "escalated", queue: "manager", note: `${req.amountCents / 100} USD needs sign-off` };
  }
}
```

The client assembles the chain once. The order in this code is the policy, and it reads top to bottom:

```typescript
const risk: RiskService = {
  score: async (customerId) => (customerId.startsWith("watch-") ? 0.93 : 0.12),
};

function buildRefundChain(season: "regular" | "holiday"): RefundHandler {
  const head = new ReturnWindowPolicy(season === "holiday" ? 60 : 30);
  head
    .setNext(new FraudScreen(risk, 0.8))
    .setNext(new AutoApprove(2_500))
    .setNext(new AgentApproval(15_000))
    .setNext(new ManagerEscalation());
  return head;
}

const refunds = buildRefundChain("regular");

console.log(await refunds.handle({
  id: "rf-1001", orderId: "ord-77", customerId: "c-42",
  amountCents: 1_899, reason: "damaged", daysSinceDelivery: 3,
})); // { outcome: "approved", by: "auto" }

console.log(await refunds.handle({
  id: "rf-1002", orderId: "ord-78", customerId: "watch-9",
  amountCents: 9_000, reason: "late", daysSinceDelivery: 1,
})); // { outcome: "escalated", queue: "finance", note: "risk score 0.93" }
```

Switching to the holiday policy is a different chain, not a different set of `if` statements. The answer to the product manager's question is now in one place: walk the list.

In TypeScript you often do not need classes at all. A function that receives the request and a `next` callback is the pipeline shape of the same pattern, and it is how Express, Koa, and similar frameworks work:

```typescript
type Next<Req, Res> = (req: Req) => Promise<Res>;
type Middleware<Req, Res> = (req: Req, next: Next<Req, Res>) => Promise<Res>;

function compose<Req, Res>(handlers: Middleware<Req, Res>[], last: Next<Req, Res>): Next<Req, Res> {
  return handlers.reduceRight<Next<Req, Res>>((next, handler) => (req) => handler(req, next), last);
}

const timing: Middleware<RefundRequest, Decision> = async (req, next) => {
  const started = performance.now();
  const decision = await next(req);
  console.log(`refund ${req.id}: ${decision.outcome} in ${(performance.now() - started).toFixed(1)} ms`);
  return decision;
};

const autoApprove = (limitCents: number): Middleware<RefundRequest, Decision> =>
  async (req, next) => (req.amountCents <= limitCents ? { outcome: "approved", by: "auto" } : next(req));

const decide = compose<RefundRequest, Decision>(
  [timing, autoApprove(2_500)],
  async (req) => ({ outcome: "escalated", queue: "manager", note: `review ${req.id}` }),
);
```

`timing` always forwards and wraps the result, while `autoApprove` stops the walk when it can decide. Both fit the same signature, which is what makes middleware so easy to mix and reorder.

## When to use

- More than one object may handle a request, and the right one depends on the request's content or on run-time conditions.
- The order in which rules are tried is itself policy that changes, such as approval limits, discount precedence, or support ticket triage.
- You want to add or remove rules (seasonal, per tenant, per feature flag) without editing the sender or the other rules.
- You are building a request pipeline where cross-cutting steps (authentication, logging, rate checks, compression) wrap a core handler, as in HTTP middleware.
- Events should bubble from a specific object to more general ones until something handles them, like a UI click that travels from a button to its panel to its window.

## When to not use

- One field selects exactly one handler. A lookup table or a [Content-Based Router](../content-based-router/) picks the receiver directly, without asking each candidate in turn.
- Every request must be processed by every step in a fixed order and none may stop early. That is [Pipes and Filters](../pipes-and-filters/), and modeling it as a chain adds forwarding boilerplate with no benefit.
- The sequence of steps differs per message and should travel with it. A [Routing Slip](../routing-slip/) attaches the itinerary to the message instead of fixing it in the wiring.
- There are two or three stable rules. A short `if`/`else` sequence is clearer, easier to debug, and shows the whole policy on one screen.
- You need a guaranteed answer and cannot afford "fell off the end". If you cannot design a terminal handler or a default, the pattern's main risk becomes your main risk.
- Latency matters and the chain is long. Walking twenty handlers, some of which call remote services, adds up; precompute or index instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Sender knows only the head of the chain, not the receivers | No guarantee a request is handled unless you add a terminal handler |
| Each rule lives in its own small, testable unit | The decision path is spread across objects and hard to see in a debugger |
| Rules can be added, removed, or reordered by changing the wiring | Order bugs are subtle: a broad rule placed early silently shadows later ones |
| Chains can be built from configuration, per tenant or per season | Long chains add latency and stack depth |
| The pipeline variant composes cross-cutting concerns cleanly | Handlers that mutate the request make the chain order-dependent in ways that are hard to reason about |

The central tension is between flexibility of arrangement and visibility of outcome. A single function shows every rule and its order at once; a chain lets each rule evolve independently but makes "who decided this?" a question you have to answer with logging or tracing. The pattern pays off when rules change more often than people need to read the whole policy, and when you make the chain's assembly code the readable place where policy order lives.

## Implementation notes

- **Always have a terminal handler.** A catch-all at the end (escalate, reject, or return a "not handled" result) prevents requests from disappearing. If you prefer a sentinel, use a [Null Object](../null-object/) as the default successor.
- **Record who decided.** Include the handler's name in the result, as the `by` and `queue` fields do above, or emit a log line or tracing span per handler. Debugging a chain without this is guesswork.
- **Keep assembly in one place.** Build chains in a factory function or from configuration. A chain whose links are set in many modules is impossible to read.
- **Decide whether handlers may mutate the request.** Read-only requests make handlers independent. If later handlers need data computed by earlier ones, attach it explicitly (for example, a context object with typed fields) rather than mutating shared state.
- **Watch for cycles.** Building a chain with `setNext` makes it possible to link a handler to itself or an earlier one, which loops forever. Building from an array, as `compose` does, avoids that.
- **Use the parent as the successor.** In tree-shaped structures, the GoF book suggests that a component's parent act as its successor, which is how UI event bubbling and help systems work. This pairs the pattern with [Composite](../composite/).
- **Test each handler alone and the chain as a whole.** A handler can be tested with a fake successor that records whether it was called. Keep a few table-driven tests over the assembled chain to pin down ordering.
- **Distinguish it from Decorator.** A [Decorator](../decorator/) always delegates and adds behavior around the call; a chain handler may decide not to delegate. Middleware sits in between, which is why it is often described with both names.

## Known uses

- Express and Koa, the Node.js web frameworks, structure request handling as a chain of middleware functions that receive a `next` callback.
- ASP.NET Core builds its request pipeline from middleware components, each of which can pass the request on or short-circuit it.
- The Jakarta (formerly Java) Servlet API defines `Filter` and `FilterChain`, where each filter calls `chain.doFilter` to continue.
- [DOM events](https://en.wikipedia.org/wiki/DOM_events) bubble from the target element up through its ancestors until a listener stops propagation.
- [Exception handling](https://en.wikipedia.org/wiki/Exception_handling) in most languages walks up the call stack until a matching handler catches the exception, a chain built by the runtime.
- The Design Patterns book cites context-sensitive help in user interface toolkits, where a help request travels from a widget to its containers until one has help to show.

## Related patterns

- [Decorator](../decorator/): structurally similar, but a decorator always forwards and adds behavior; a chain handler may stop the request.
- [Composite](../composite/): a component's parent often serves as its successor, giving bubbling behavior through a tree.
- [Command](../command/): requests passed along a chain are often command objects, which makes them easy to log, queue, or retry.
- [Interceptor](../interceptor/): frameworks expose interception points that are usually implemented as a chain of handlers.
- [Pipes and Filters](../pipes-and-filters/): every filter processes every item in sequence; a chain usually lets one handler claim the request.
- [Routing Slip](../routing-slip/): the message carries its own list of steps, instead of the steps being wired into the system.
- [Content-Based Router](../content-based-router/): inspects the message once and sends it straight to one receiver, rather than offering it to each handler in turn.
- [Strategy](../strategy/): a client picks one algorithm up front; a chain lets the candidates decide among themselves.

## References and further reading

- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The original catalog entry for Chain of Responsibility.
- Eric Freeman and Elisabeth Robson, *Head First Design Patterns*, 2nd edition, O'Reilly Media, 2020. Covers Chain of Responsibility in the appendix of leftover patterns.
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. Routing Slip and Content-Based Router, the messaging cousins of this pattern. <https://www.enterpriseintegrationpatterns.com/>
- Microsoft, "ASP.NET Core Middleware", Microsoft Learn. <https://learn.microsoft.com/en-us/aspnet/core/fundamentals/middleware/>
- Express, "Using middleware". <https://expressjs.com/en/guide/using-middleware.html>
- Refactoring.Guru, "Chain of Responsibility". <https://refactoring.guru/design-patterns/chain-of-responsibility>
- Wikipedia, "Chain-of-responsibility pattern". <https://en.wikipedia.org/wiki/Chain-of-responsibility_pattern>
