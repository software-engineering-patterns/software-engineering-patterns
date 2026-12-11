---
title: Cargo Cult Programming
slug: cargo-cult-programming
category: anti-patterns
kind: anti-pattern
summary: Code, tools, or processes are copied for their outward form, without understanding why they worked where they came from, so they do nothing useful or cause harm.
aliases:
  - Cargo Cult Software Engineering
  - Programming by Coincidence
tags:
  - craftsmanship
  - understanding
  - code-quality
  - process
  - technical-debt
related:
  - copy-and-paste-programming
  - golden-hammer
  - lava-flow
  - dead-code
  - characterization-test
  - spike
  - keep-it-simple
  - nanoservices
---

# Cargo Cult Programming

## Summary

Cargo cult programming is the ritual inclusion of code, configuration, tools, or process steps that serve no real purpose in the place they are used. The author copied them because they appeared in a working system, a popular blog post, or a senior colleague's code, and assumed the form would bring the results. Because nobody understands why the ritual is there, nobody dares remove it, and the codebase fills with lines that are at best noise and at worst bugs.

## Also known as

Steve McConnell applied the idea to whole organizations in "Cargo Cult Software Engineering" (2000). Andrew Hunt and David Thomas describe the individual habit as "programming by coincidence" in *The Pragmatic Programmer*: code that works for reasons the author does not know, so it can stop working for reasons the author will not understand. Some teams say "voodoo code" or "magic incantations".

## Symptoms

The metaphor comes from Richard Feynman's 1974 Caltech commencement address, "Cargo Cult Science". Feynman described [cargo cults](https://en.wikipedia.org/wiki/Cargo_cult) in the South Pacific that, after the Second World War, built imitation runways and control towers in the hope that cargo planes would land again. Everything looked right; the planes did not come. In code, the equivalent looks like this:

- **Lines nobody can explain.** Ask "why is this here?" and the answer is "it was in the example", "it fixed something once", or "don't touch that".
- **Defensive rituals.** Redundant null checks after a type already guarantees a value, `try`/`catch` blocks that catch and rethrow the same error, deep clones of data nobody mutates.
- **Sleeps and retries as fixes.** A `sleep(500)` that "solved the race condition" or a retry wrapped around an operation that fails deterministically.
- **Patterns without the problem.** A factory for a class that has one implementation and never will, an event bus inside a 400-line service, a repository wrapping another repository.
- **Configuration copied wholesale.** Build settings, compiler flags, or Kubernetes manifests pasted from another project, including options for features this project does not use.
- **Process theater.** Stand-ups where nobody listens, story points that nobody uses for decisions, a microservice split because a well-known company did it. McConnell's point is that imitating the visible practices of successful organizations without their underlying discipline produces the form and none of the results.
- **Superstition in reviews.** Reviewers ask for a construct "because it's best practice" and cannot say which problem it prevents here.

## Causes

- **Time pressure.** Copying a snippet that works is faster than understanding it. Under deadline, "it works" is enough to merge.
- **Learning from examples without explanations.** Tutorials, answers on Q&A sites, and generated code show what to type, not why. The context that made the snippet correct is invisible.
- **Authority and imitation.** "Google does it", "the framework's sample app does it", or "our principal engineer always writes it this way" stand in for reasoning.
- **Fear of breaking things.** In a codebase without tests, nobody removes a strange line in case it matters. The ritual survives indefinitely and becomes [Lava Flow](../lava-flow/).
- **Debugging by permutation.** A developer changes things until the symptom disappears, then keeps every change, including the ones that had no effect.
- **Outdated advice.** Some rituals were once correct: workarounds for old browser bugs, for a library version long since upgraded, or for language features that did not exist yet. The reason expired; the code did not.

## Consequences

- **Hidden bugs.** Rituals are not neutral. A JSON round-trip used as a deep clone silently turns `Date` objects into strings. A retry around a non-idempotent payment call can charge a customer twice.
- **Masked root causes.** A `sleep` that hides a race condition makes it rarer, not gone. It returns in production, under load, where it is hardest to diagnose.
- **Reading cost.** Every line a reader must evaluate and then dismiss is a tax on comprehension. Rituals also train readers to skim, so real logic gets missed.
- **Spreading superstition.** Cargo cult code is itself copied. One unexplained workaround in a template becomes forty in a fleet of services.
- **Expensive architecture.** At the system level, adopting microservices, event sourcing, or a service mesh without the problem they solve adds operational cost with no benefit; the extreme case is [Nanoservices](../nanoservices/).
- **Stalled learning.** A team that copies without understanding does not build the judgment it needs when the copied answer stops fitting.

## Example

Here is a payment webhook handler assembled over two years from tutorials, a vendor sample, and a few late-night incident fixes. Every line looked reasonable to whoever added it.

```typescript
"use strict"; // copied from an old script; ES modules are already strict

interface PaymentEvent {
  id: string;
  type: "payment.succeeded" | "payment.failed";
  orderId: string;
  amountCents: number;
  occurredAt: Date;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export class PaymentWebhookHandler {
  constructor(private readonly orders: OrderStore, private readonly mailer: Mailer) {}

  async handle(raw: unknown): Promise<void> {
    const self = this; // "for callbacks"; arrow functions already bind this
    try {
      const event = JSON.parse(JSON.stringify(raw)) as PaymentEvent; // "defensive copy"
      if (event !== null && event !== undefined && typeof event === "object" && event) {
        await sleep(500); // fixed the duplicate-email bug in March

        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            if (event.type === "payment.succeeded") {
              await self.orders.markPaid(event.orderId, event.amountCents);
              await self.mailer.sendReceipt(event.orderId);
            }
            break;
          } catch (err) {
            if (attempt === 2) throw err;
          }
        }
      }
    } catch (e) {
      throw e; // "always handle errors"
    }
  }
}

declare interface OrderStore { markPaid(orderId: string, cents: number): Promise<void> }
declare interface Mailer { sendReceipt(orderId: string): Promise<void> }
```

Walk through it. The JSON round-trip is a cast, not validation: `raw` can be any shape and the type assertion pretends otherwise, while `occurredAt` would become a string if it were ever a `Date`. The four-part null check repeats itself. The outer `try`/`catch` does nothing. The `sleep(500)` "fixed" duplicate receipts because the payment provider retries webhooks quickly and the delay made two deliveries less likely to overlap, so the real problem, a handler that is not idempotent, is still there. The retry loop makes it worse: if `sendReceipt` fails after `markPaid` succeeds, the loop marks the order paid again and sends the receipt again. And nothing verifies that the request came from the payment provider at all.

## Refactored solution

The cure is understanding, applied line by line. For every construct, ask what problem it solves in this code, today. Keep what has an answer, replace what solves a real problem badly, and delete the rest. When you do not know, find out with an experiment or a [Characterization Test](../characterization-test/) rather than leaving the line in "just in case". A short [Spike](../spike/) is often the cheapest way to learn what a library or platform actually requires.

```typescript
import { createHmac, timingSafeEqual } from "node:crypto";

type PaymentEvent =
  | { id: string; type: "payment.succeeded"; orderId: string; amountCents: number }
  | { id: string; type: "payment.failed"; orderId: string; reason: string };

// Parse once at the boundary; after this, the type is true.
function parsePaymentEvent(body: string): PaymentEvent {
  const data: unknown = JSON.parse(body);
  if (typeof data !== "object" || data === null) throw new Error("Event must be an object");
  const { id, type, orderId, amountCents, reason } = data as Record<string, unknown>;
  if (typeof id !== "string" || typeof orderId !== "string") throw new Error("Missing ids");
  if (type === "payment.succeeded" && typeof amountCents === "number" && Number.isInteger(amountCents)) {
    return { id, type, orderId, amountCents };
  }
  if (type === "payment.failed" && typeof reason === "string") {
    return { id, type, orderId, reason };
  }
  throw new Error(`Unsupported event: ${String(type)}`);
}

export class PaymentWebhookHandler {
  constructor(
    private readonly secret: string,
    private readonly processed: ProcessedEventStore,
    private readonly orders: OrderStore,
    private readonly mailer: Mailer,
  ) {}

  async handle(body: string, signatureHex: string): Promise<"processed" | "duplicate"> {
    this.verifySignature(body, signatureHex);
    const event = parsePaymentEvent(body);

    // Idempotency replaces the sleep: a redelivered event is a no-op.
    const firstTime = await this.processed.claim(event.id);
    if (!firstTime) return "duplicate";

    if (event.type === "payment.succeeded") {
      await this.orders.markPaid(event.orderId, event.amountCents);
      await this.mailer.sendReceipt(event.orderId);
    } else {
      await this.orders.markPaymentFailed(event.orderId, event.reason);
    }
    return "processed";
  }

  private verifySignature(body: string, signatureHex: string): void {
    const expected = createHmac("sha256", this.secret).update(body).digest();
    const given = Buffer.from(signatureHex, "hex");
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
      throw new Error("Invalid webhook signature");
    }
  }
}

interface ProcessedEventStore { claim(eventId: string): Promise<boolean> } // atomic insert-if-absent
interface OrderStore {
  markPaid(orderId: string, cents: number): Promise<void>;
  markPaymentFailed(orderId: string, reason: string): Promise<void>;
}
interface Mailer { sendReceipt(orderId: string): Promise<void> }

// Usage in an HTTP route:
// const result = await handler.handle(rawBody, request.headers["x-signature"]);
```

Each remaining line has a reason you can state. The signature check exists because webhooks arrive from the public internet. Parsing at the boundary replaces both the fake clone and the null checks. The idempotent `claim` replaces the sleep because the real problem was duplicate delivery. The retry loop is gone; the provider already retries failed webhooks, so the handler should fail loudly and let it. (A production version would also record whether the receipt was sent, so a crash between the two calls can be recovered; see [Idempotency Key](../idempotency-key/).)

The same method works for process and architecture. Before adopting a practice, write down the problem it solves and how you will know it is working. If a daily stand-up, a microservice boundary, or a code-review checklist cannot answer that, it is a ritual. Prefer the simplest thing that solves a problem you actually have, in the spirit of [Keep It Simple](../keep-it-simple/).

## When to use

Copying without full understanding is sometimes a sensible, temporary choice, as long as you know that is what you are doing:

- **Following a vendor's documented integration exactly.** For security-sensitive setups such as OAuth flows or TLS configuration, copying the official recipe is often safer than improvising. Mark it as such and link the source.
- **Getting a prototype running.** In a throwaway [Spike](../spike/), pasting a working example to see whether an approach is viable is fine. The ritual must not survive into production code.
- **Adopting a practice on trial.** Trying a process from another team "as written" for a fixed period, then reviewing whether it helped, is an experiment, not a cult.
- **Preserving behavior in legacy code you cannot yet test.** Leaving a strange line in place until a characterization test proves it is safe to remove is prudence. Leave a comment saying so.

## When to not use

- **When the code will be maintained.** Every unexplained line becomes someone else's mystery and, eventually, [Dead Code](../dead-code/) or Lava Flow.
- **When the copied construct changes behavior.** Retries, sleeps, clones, and catch-all handlers all alter semantics; never add them without knowing what they do here.
- **When it is a fix for a symptom.** If a sleep, a retry, or a cache "made the bug go away", you have not found the bug.
- **When choosing architecture.** Adopting a large-company architecture because it worked for them is a cargo cult unless you share their problem. This is how teams end up with a [Golden Hammer](../golden-hammer/) they did not even choose.
- **When reviewers cannot explain the rule.** "Best practice" without a stated reason should be challenged in review, politely and every time.

## Related patterns

- [Copy-and-Paste Programming](../copy-and-paste-programming/): about duplication; cargo cult programming is about missing understanding. Pasted code is a common carrier of cargo cult rituals.
- [Golden Hammer](../golden-hammer/): applying a familiar tool everywhere because you know it; cargo cult applies an unfamiliar one because someone else used it.
- [Lava Flow](../lava-flow/): what cargo cult code becomes once nobody remembers it and everyone is afraid to delete it.
- [Dead Code](../dead-code/): many rituals do nothing at all and should simply be removed.
- [Characterization Test](../characterization-test/): the safe way to find out whether a mysterious line matters.
- [Spike](../spike/): a timeboxed experiment that builds the understanding cargo cult code lacks.
- [Keep It Simple](../keep-it-simple/): the principle that makes every line justify its place.
- [Nanoservices](../nanoservices/): an architectural cargo cult, splitting services because splitting is fashionable.

## References and further reading

- Richard P. Feynman, "Cargo Cult Science", Caltech commencement address, 1974, published in *Engineering and Science* 37(7), June 1974. Reprinted in *"Surely You're Joking, Mr. Feynman!"*, W. W. Norton, 1985. <https://calteches.library.caltech.edu/51/2/CargoCult.htm>
- Steve McConnell, "Cargo Cult Software Engineering", *IEEE Software* 17(2), March/April 2000. Applies the metaphor to organizations that copy the visible practices of successful teams.
- Andrew Hunt and David Thomas, *The Pragmatic Programmer: From Journeyman to Master*, Addison-Wesley, 1999; 20th anniversary edition, 2019. See the topic "Programming by Coincidence".
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Characterization tests and other ways to learn what existing code actually does.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Removing dead code and speculative generality safely. <https://refactoring.com/>
- Wikipedia, "Cargo cult programming". <https://en.wikipedia.org/wiki/Cargo_cult_programming>
- Wikipedia, "Cargo cult science". <https://en.wikipedia.org/wiki/Cargo_cult_science>
- Wikipedia, "Cargo cult". <https://en.wikipedia.org/wiki/Cargo_cult>
