---
title: Keep It Simple
slug: keep-it-simple
category: principles
kind: principle
summary: Prefer the simplest design that fully solves today's problem, because every extra moving part costs understanding, testing, and maintenance for the rest of the system's life.
aliases:
  - KISS
  - Keep It Simple, Stupid
  - Keep It Short and Simple
tags:
  - simplicity
  - design
  - maintainability
  - complexity
related:
  - you-arent-gonna-need-it
  - worse-is-better
  - galls-law
  - principle-of-least-astonishment
  - speculative-generality
  - inner-platform-effect
  - second-system-effect
  - rule-of-three
---

# Keep It Simple

## Summary

Keep It Simple (KISS) says that simplicity is a design goal in its own right, and that unnecessary complexity should be avoided. Given two designs that both meet the requirements, choose the one with fewer concepts, fewer layers, and fewer ways to go wrong. Simple code is easier to read, easier to test, easier to change, and easier to debug at three in the morning.

## Statement

The usual phrasing is the acronym itself: "Keep it simple, stupid." In software, a working statement is:

> Among designs that meet the actual requirements, prefer the one that a competent colleague can understand, verify, and change with the least effort.

Two words in that statement matter. "Actual" rules out requirements you imagine you might have later, which is the territory of [You Aren't Gonna Need It](../you-arent-gonna-need-it/). "Competent colleague" sets the audience: simple does not mean naive, and it does not mean written for someone who has never programmed. It means nothing in the design demands more knowledge than the problem itself does.

C. A. R. Hoare put the stakes memorably in his 1980 Turing Award lecture, "The Emperor's Old Clothes":

> There are two ways of constructing a software design: One way is to make it so simple that there are obviously no deficiencies, and the other way is to make it so complicated that there are no obvious deficiencies.

## Origin

The [KISS principle](https://en.wikipedia.org/wiki/KISS_principle) comes from engineering, not computing. The phrase is associated with Kelly Johnson, lead engineer at Lockheed's Skunk Works, the group that built the U-2 and SR-71 aircraft. The story told about it is that Johnson handed his designers a small set of tools and required that the jet be repairable by an average mechanic in the field, under combat conditions, with only those tools. The "stupid" was never an insult to the engineers; it described the gap between how sophisticated a system is and how sophisticated the people and tools fixing it under pressure will be. The U.S. Navy recorded the phrase around 1960, and it was in wide use by the 1970s.

The idea is much older than the acronym. [Occam's razor](https://en.wikipedia.org/wiki/Occam%27s_razor) asks you not to multiply entities beyond necessity, and Antoine de Saint-Exupéry wrote that perfection is reached not when there is nothing left to add, but when there is nothing left to take away.

In software, the theme runs through the field's classic texts. Fred Brooks, in "No Silver Bullet" (1986), separated essential complexity, which comes from the problem, from accidental complexity, which we add through our tools and choices. KISS is largely a demand to stop adding the accidental kind. Kent Beck's Extreme Programming turned the idea into a practice, "do the simplest thing that could possibly work", and listed simplicity among XP's core values. Rich Hickey's talk "Simple Made Easy" (2011) sharpened the vocabulary: "simple" means having one role and not being intertwined with other things, while "easy" means familiar or close at hand. The two are often confused, and the confusion produces many designs that are easy to start and hard to live with.

## Explanation

Complexity is expensive because it compounds. Every abstraction, configuration option, extension point, and indirection is something the next reader must hold in their head. It doubles the paths a test must cover, it widens the space of states a bug can hide in, and it gives the next change more places to break. A system's complexity is roughly the product of its parts' interactions, not their sum.

Simplicity in code shows up as a handful of concrete properties:

- **Few concepts.** The reader learns a small number of ideas and can then predict the rest.
- **Direct paths.** A request travels through as few layers as the problem requires. You can follow it with "go to definition" rather than a debugger.
- **Explicit over clever.** Plain conditionals and loops beat a reflection-driven registry that does the same thing implicitly.
- **Local reasoning.** You can understand a function by reading it and its direct collaborators, not the whole program.
- **Obvious failure modes.** When it breaks, it breaks in a way that points to the cause.

None of this means "short". A one-line chain of higher-order functions with three nested ternaries is compact and complicated. Ten lines of straightforward code with good names can be simpler. Nor does simple mean "the first thing that came to mind". Finding the simple design is often hard work: you have to understand the problem well enough to see which parts are essential. As the line often attributed to Blaise Pascal goes, the letter is long because there was no time to make it shorter.

KISS is also about the whole system, not each piece in isolation. Adding a message queue to decouple two services can make each service simpler and the system harder to operate. Judge simplicity at the level where people will have to reason about it.

## Example

An online store needs to compute shipping costs. The rules today are: orders of $75 or more ship free within the country; otherwise standard shipping costs $5.99 plus $0.50 per item, and express costs $14.99 flat. International orders cost $24.99 flat and never ship free.

Here is a design that anticipates a "flexible rules engine" nobody asked for:

```typescript
// Over-engineered: a plugin registry, a priority system, and a rule DSL for four rules.
interface ShippingRule {
  readonly id: string;
  readonly priority: number;
  matches(ctx: ShippingContext): boolean;
  apply(ctx: ShippingContext, current: number): number;
}

interface ShippingContext {
  readonly order: Order;
  readonly metadata: Map<string, unknown>;
}

class ShippingRuleRegistry {
  private static instance?: ShippingRuleRegistry;
  private readonly rules = new Map<string, ShippingRule>();

  static get(): ShippingRuleRegistry {
    return (this.instance ??= new ShippingRuleRegistry());
  }

  register(rule: ShippingRule): void {
    this.rules.set(rule.id, rule);
  }

  evaluate(ctx: ShippingContext): number {
    return [...this.rules.values()]
      .sort((a, b) => b.priority - a.priority)
      .reduce((cost, rule) => (rule.matches(ctx) ? rule.apply(ctx, cost) : cost), 0);
  }
}

// Rules registered at import time from four separate files...
```

To learn what an international express order costs, you have to find every file that registers a rule, sort the rules by priority in your head, and remember that each rule sees the running total of the ones before it. The singleton hides global state, so tests leak into each other. The `metadata` map is an untyped escape hatch waiting to be abused.

Here is the simple version:

```typescript
type ShippingMethod = "standard" | "express";

interface Order {
  readonly subtotalCents: number;
  readonly itemCount: number;
  readonly destinationCountry: string;
  readonly method: ShippingMethod;
}

const HOME_COUNTRY = "US";
const FREE_SHIPPING_THRESHOLD_CENTS = 75_00;

export function shippingCostCents(order: Order): number {
  if (order.destinationCountry !== HOME_COUNTRY) {
    return 24_99; // international flat rate, never free
  }
  if (order.subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS) {
    return 0;
  }
  switch (order.method) {
    case "standard":
      return 5_99 + 50 * order.itemCount;
    case "express":
      return 14_99;
  }
}

// Usage
const cost = shippingCostCents({
  subtotalCents: 42_50,
  itemCount: 3,
  destinationCountry: "US",
  method: "standard",
});
console.log(`Shipping: $${(cost / 100).toFixed(2)}`); // Shipping: $7.49
```

The whole policy fits on one screen and reads like the business rule. The `switch` over a union type is exhaustive, so if someone adds an `"overnight"` method, the compiler flags the missing case. Testing is a table of inputs and expected outputs. If the rules really do grow into dozens of country-specific tariffs maintained by a non-engineering team, that is the moment to introduce a data-driven table or a [Strategy](../strategy/), and the refactoring from this starting point is small.

Notice that the simple version is not careless. It uses integer cents to avoid floating-point rounding, names its constants, and leans on the type system. Simplicity is the absence of unneeded parts, not the absence of craft.

## When to use

- When choosing between designs that all meet the current, real requirements.
- When adding a layer, framework, or abstraction, as a check that it pays for itself.
- During code review, when a change introduces new concepts that the problem did not obviously require.
- When code will be maintained by people other than its author, or by the author six months later.
- In operational paths (deployment, incident response, recovery) where the people involved are stressed and short on time.
- When debugging is hard because a system has more indirection than behavior.

## When to not use

- As a reason to ignore essential complexity. Time zones, currency, concurrency, and security have intrinsic difficulty, and a "simple" design that pretends otherwise is wrong.
- As a veto on any abstraction at all. A well-chosen abstraction often makes the whole system simpler even though it adds a concept.
- When a known, near-certain requirement makes a slightly richer design much cheaper now than later, such as a public API or data format that will be expensive to change once clients depend on it.
- As a synonym for "familiar". A team may find a tangle of global state easy because they wrote it; that does not make it simple.
- To justify skipping necessary quality work like validation, error handling, or tests.

## Applying the principle

- **Start from the requirement, not the solution.** Write down what the code must do today. Anything not on that list needs a separate justification.
- **Count the concepts.** For a proposed design, list the new types, layers, and configuration options a newcomer must learn. Compare alternatives by that count.
- **Prefer the standard library and boring technology.** Every dependency and every novel tool adds things to learn, upgrade, and debug.
- **Inline before you abstract.** Write the concrete code first. Extract an abstraction when you see the same shape repeat, as the [Rule of Three](../rule-of-three/) suggests.
- **Delete aggressively.** Remove dead code, unused options, and abandoned feature flags. Less code is the simplest code.
- **Make the simple path the default.** If configurability is required, give it sensible defaults so the common case needs no configuration at all.
- **Ask the "explain it" question.** If you cannot explain how a component works in a few sentences, look for a simpler design before you look for better documentation.

## Misapplication and limits

The most common misuse is mistaking simplistic for simple. Removing error handling makes code shorter and the system more complicated, because now failures show up in confusing places. Likewise, collapsing five well-separated modules into one large function reduces the number of files and increases the amount a reader must keep in mind at once.

Another trap is optimizing for the simplicity of one part at the expense of the whole. Pushing complexity out of your service and into its callers, the database, or the operations team does not remove it; it moves it somewhere less visible. Richard Gabriel's essay on [Worse Is Better](../worse-is-better/) describes this tension well: the New Jersey style keeps the implementation simple even when the interface suffers, while the MIT style keeps the interface simple even when the implementation suffers. Neither is free.

Finally, simplicity is relative to the audience and the domain. A compiler engineer's simple is not a front-end developer's simple. Write for the people who will actually maintain the code, and accept that some domains require specialist knowledge.

[Gall's Law](../galls-law/) adds a historical note: complex systems that work tend to have evolved from simple systems that worked. A simple first version is easier to build, and it is also the most reliable path to a sophisticated system that functions at all. The opposite failure is the [Second-System Effect](../second-system-effect/), where a team's second design collects every feature they held back the first time.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Easier to read, review, and onboard new people | May need restructuring when requirements genuinely grow |
| Fewer paths to test and fewer places for bugs to hide | "Simple" is subjective and can become a rhetorical weapon in design debates |
| Faster to change, because changes touch fewer parts | Can be confused with simplistic designs that ignore real complexity |
| Easier to operate and debug under pressure | Finding the simple design takes time and deep understanding |
| Fewer dependencies to upgrade and secure | May feel unambitious to engineers who enjoy building frameworks |

The central tension is between simplicity now and flexibility later. Every extension point you skip is one you might have to add, and every one you add is one you must carry. KISS bets that, with good tests and a habit of refactoring, adding structure later is cheaper than carrying structure you do not need. That bet usually pays, but not always: data formats, public APIs, and anything other teams depend on are expensive to change, and deserve more up-front thought than internal code.

## Related patterns

- [You Aren't Gonna Need It](../you-arent-gonna-need-it/): the narrower rule about not building features in advance; KISS is about how you build the features you do need.
- [Worse Is Better](../worse-is-better/): an argument that implementation simplicity can beat interface completeness in practice.
- [Gall's Law](../galls-law/): working complex systems grow from working simple ones.
- [Principle of Least Astonishment](../principle-of-least-astonishment/): simple designs behave the way readers expect.
- [Rule of Three](../rule-of-three/): wait for repetition before abstracting, which keeps early code simple.
- [Speculative Generality](../speculative-generality/): the code smell left behind when KISS is ignored.
- [Inner-Platform Effect](../inner-platform-effect/): the anti-pattern of building a configurable mini-platform where plain code would do.
- [Second-System Effect](../second-system-effect/): the tendency to overload a successor system with features.

## References and further reading

- C. A. R. Hoare, "The Emperor's Old Clothes", 1980 ACM Turing Award Lecture, *Communications of the ACM* 24(2), 1981.
- Frederick P. Brooks Jr., "No Silver Bullet: Essence and Accidents of Software Engineering", *IEEE Computer* 20(4), 1987; reprinted in *The Mythical Man-Month*, Anniversary Edition, Addison-Wesley, 1995. <https://en.wikipedia.org/wiki/No_Silver_Bullet>
- Kent Beck and Cynthia Andres, *Extreme Programming Explained: Embrace Change*, 2nd edition, Addison-Wesley, 2004. <https://www.informit.com/store/extreme-programming-explained-embrace-change-9780321278654>
- Rich Hickey, "Simple Made Easy", Strange Loop, 2011. <https://www.infoq.com/presentations/Simple-Made-Easy/>
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018. <https://web.stanford.edu/~ouster/cgi-bin/book.php>
- Andrew Hunt and David Thomas, *The Pragmatic Programmer*, 20th Anniversary Edition, Addison-Wesley, 2019. <https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/>
- Martin Fowler, "Is Design Dead?", martinfowler.com, 2004. <https://martinfowler.com/articles/designDead.html>
- John Gall, *Systemantics: How Systems Work and Especially How They Fail*, Quadrangle/The New York Times Book Company, 1977.
- Wikipedia, "KISS principle". <https://en.wikipedia.org/wiki/KISS_principle>
