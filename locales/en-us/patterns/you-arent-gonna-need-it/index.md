---
title: You Aren't Gonna Need It
slug: you-arent-gonna-need-it
category: principles
kind: principle
summary: Do not build a capability until a real, current requirement calls for it, because presumptive features cost effort now, delay real value, and burden every later change.
aliases:
  - YAGNI
  - You Ain't Gonna Need It
  - You Aren't Going to Need It
tags:
  - extreme-programming
  - agile
  - evolutionary-design
  - simplicity
related:
  - keep-it-simple
  - rule-of-three
  - speculative-generality
  - gold-plating
  - galls-law
  - open-closed-principle
  - walking-skeleton
  - branch-by-abstraction
---

# You Aren't Gonna Need It

## Summary

You Aren't Gonna Need It (YAGNI) tells you to build only what the current requirement needs, and to defer every capability you merely expect to need. Martin Fowler calls such anticipated capabilities "presumptive features". They are often wrong, and even when they are right, building them early costs you time you could have spent delivering something real, plus extra code you must maintain while you wait. YAGNI works only alongside practices that keep the code easy to change: automated tests, refactoring, and continuous integration.

## Statement

Ron Jeffries, one of the founders of [Extreme Programming](https://en.wikipedia.org/wiki/Extreme_programming) (XP), gave the canonical statement in his 1998 article "You're NOT gonna need it!":

> Always implement things when you actually need them, never when you just foresee that you need them.

The principle targets capabilities: features, options, extension points, and generality built for a future that has not arrived. It does not tell you to skip work that makes the code easier to change. Fowler draws this line explicitly in his 2015 essay: YAGNI argues against building presumptive features, and in favor of keeping the code clean enough that adding them later is cheap.

## Origin

[YAGNI](https://en.wikipedia.org/wiki/You_aren%27t_gonna_need_it) grew out of the Chrysler Comprehensive Compensation (C3) project in the late 1990s, where XP took shape. According to Fowler, the phrase came from conversations between Kent Beck and Chet Hendrickson: Hendrickson would bring Beck a series of capabilities the system would "soon need", and Beck answered each one with "you aren't going to need it".

Beck's *Extreme Programming Explained* (1999) built the idea into the practice of Simple Design and the motto "do the simplest thing that could possibly work". The second edition (2004) reframed it as incremental design. Jeffries's article popularized the acronym, and the Portland Pattern Repository wiki (the original wiki, c2.com) collected years of argument about it.

The principle was a deliberate reaction against the dominant advice of the time, which said that changes get exponentially more expensive as a project progresses and that you should therefore anticipate as much as possible up front. XP's counterclaim was that disciplined teams with good tests can keep the cost of change low, which makes deferring decisions the better bet.

## Explanation

Fowler's essay breaks the cost of a presumptive feature into four parts, which are worth learning by name:

- **Cost of build.** The effort to analyze, program, and test the feature. If the feature turns out to be unneeded, this is wasted outright. Fowler cites research by Ron Kohavi and colleagues at Microsoft suggesting that only about a third of carefully planned features improved the metrics they were designed to improve.
- **Cost of delay.** Even when the feature is eventually needed, the time spent on it was not spent on something needed now. Revenue or learning from the real feature arrives later.
- **Cost of carry.** The presumptive code makes every other change harder in the meantime. It must be read, compiled, tested, and worked around.
- **Cost of repair.** When the need finally arrives, you usually understand it better than you did when you guessed, and the early design has to be reworked to match.

Put together, building early only wins when you are confident the feature is needed, confident you understand it, and confident it will be much more expensive to add later. With good tests and a habit of refactoring, that last condition is rarer than it feels.

YAGNI is a decision rule, not a mood. When you catch yourself saying "we're going to need...", stop and ask three questions. Is there a current, concrete requirement? If not, what would it cost to add this later? And what does it cost to carry it until then? Usually the honest answer is that the later cost is modest and the carrying cost is real.

## Example

A subscription service needs to email customers when a payment fails. The developer, anticipating SMS, push notifications, localization, and a template engine, starts with this:

```typescript
// Presumptive: channels, priorities, locales, and pluggable templates, for one email.
interface NotificationChannel {
  readonly name: "email" | "sms" | "push" | "webhook";
  supports(locale: string): boolean;
  send(recipient: Recipient, message: RenderedMessage, priority: Priority): Promise<void>;
}

type Priority = "low" | "normal" | "high" | "critical";

interface TemplateEngine {
  render(templateId: string, locale: string, data: Record<string, unknown>): RenderedMessage;
}

interface Recipient {
  readonly customerId: string;
  readonly email?: string;
  readonly phone?: string;
  readonly deviceTokens?: readonly string[];
  readonly preferredChannels: readonly NotificationChannel["name"][];
  readonly locale: string;
}

interface RenderedMessage {
  readonly subject?: string;
  readonly body: string;
}
```

None of the other channels exist. There is one locale. Yet every caller must now build a `Recipient` with optional fields, choose a `Priority` that nothing reads, and go through a template engine that has one template. Tests must stub interfaces whose behavior was never specified.

Here is the YAGNI version, which does exactly what is required:

```typescript
interface EmailSender {
  send(message: { to: string; subject: string; text: string }): Promise<void>;
}

interface FailedPayment {
  readonly customerEmail: string;
  readonly customerName: string;
  readonly amountCents: number;
  readonly currency: string;
  readonly retryDate: Date;
}

export class PaymentFailureNotifier {
  constructor(private readonly email: EmailSender) {}

  async notify(payment: FailedPayment): Promise<void> {
    const amount = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: payment.currency,
    }).format(payment.amountCents / 100);

    await this.email.send({
      to: payment.customerEmail,
      subject: "We couldn't process your payment",
      text:
        `Hi ${payment.customerName}, your payment of ${amount} failed. ` +
        `We'll try again on ${payment.retryDate.toDateString()}. ` +
        `You can update your card in your account settings.`,
    });
  }
}

// Usage
const notifier = new PaymentFailureNotifier({
  async send(message) {
    console.log(`to=${message.to} subject="${message.subject}"`);
  },
});

await notifier.notify({
  customerEmail: "ana@example.com",
  customerName: "Ana",
  amountCents: 19_00,
  currency: "USD",
  retryDate: new Date("2026-12-14"),
});
```

Notice that YAGNI did not forbid good structure. The `EmailSender` interface is there because the notifier needs a test double today, not because of a future SMS channel. It also happens to make the future change easy.

Six months later, product asks for SMS for customers who opted in. Now you know the real requirement: SMS only, opt-in, a 160-character limit, and no subject line. The change is a small refactoring:

```typescript
interface SmsSender {
  send(message: { to: string; text: string }): Promise<void>;
}

interface FailedPaymentWithContact extends FailedPayment {
  readonly smsOptInPhone?: string;
}

export class PaymentFailureNotifierV2 {
  constructor(
    private readonly email: EmailSender,
    private readonly sms: SmsSender,
  ) {}

  async notify(payment: FailedPaymentWithContact): Promise<void> {
    await new PaymentFailureNotifier(this.email).notify(payment);
    if (payment.smsOptInPhone) {
      await this.sms.send({
        to: payment.smsOptInPhone,
        text: "Your payment failed. Update your card in the app to keep your plan.",
      });
    }
  }
}
```

The real SMS requirement looks nothing like the presumptive `NotificationChannel`: there are no priorities, no per-channel locale support, and no fallback ordering. Had the team built the general design first, they would have paid to build it, paid to carry it for six months, and then paid again to bend it into the shape the business actually wanted.

## When to use

- When you hear "we'll probably need..." or "while we're in here..." during planning or coding.
- When adding configuration options, plugin points, or generic type parameters that no current caller uses.
- When a feature's requirements are uncertain, contested, or dependent on market feedback.
- In codebases with good automated tests and a refactoring habit, where adding things later is cheap.
- When the team is behind on delivering features users have asked for.
- In internal code that you own end to end, where every caller can be updated in the same change.

## When to not use

- For decisions that are expensive or impossible to reverse: public API shapes, wire formats, persisted data schemas, and security models. Think ahead on these.
- For work that makes the code easier to change: refactoring, tests, clear naming, and modest decoupling. YAGNI never argues against these.
- For known, scheduled, near-term requirements with a high likelihood of shipping, when building them together is clearly cheaper.
- For non-functional baselines you will certainly need, such as logging, input validation, and basic observability.
- In a codebase with no tests and no refactoring discipline. There, "add it later" really is expensive, and the fix is to restore the supporting practices rather than to build speculatively.

## Applying the principle

- **Tie every capability to a story.** If you cannot name the current requirement a piece of code serves, it is a candidate for deletion.
- **Run the refactoring thought experiment.** Imagine the change you would make later to add the feature. Fowler notes this usually shows that adding it later is not much harder.
- **Keep the seams cheap.** Small interfaces at real boundaries (I/O, third-party services) make future change easy without speculating about what the change will be.
- **Wait for the third case.** The [Rule of Three](../rule-of-three/) is YAGNI applied to abstraction: one case is concrete, two is a coincidence, three shows the real pattern.
- **Delete presumptive code you find.** Unused parameters, never-called methods, and configuration that is always set to its default are cost of carry with no return.
- **Ship thin slices.** A [Walking Skeleton](../walking-skeleton/) delivers an end-to-end path early and lets real requirements emerge from use.

## Misapplication and limits

YAGNI is easy to misread as "never design". Teams that drop the supporting practices (tests, refactoring, integration) and keep only the slogan end up with code that is hard to change, and then every new requirement really is expensive. That is a misuse of the principle, not a consequence of it. Jeffries and Beck always presented YAGNI as one part of a set of practices.

It is also misapplied to quality attributes. Skipping input validation, error handling, or security checks because "we aren't gonna need it" confuses features with correctness.

YAGNI has least force where change is costly. Once a mobile app ships an API client, you cannot update every installed copy. Once a database holds a billion rows, a schema change is a project. In those places, a modest amount of foresight (versioning, extensible formats, optional fields) is cheap insurance, and [Open-Closed Principle](../open-closed-principle/) thinking pays off. Even then, YAGNI pushes you to add the smallest hook that keeps options open, not the full speculative feature.

Finally, YAGNI does not mean ignoring what you know. If a contract is signed and the second customer goes live next sprint, that requirement is real.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Avoids wasted effort on features that never ship | Some later changes cost more than doing them up front would have |
| Delivers real value sooner by spending effort on current needs | Depends on tests and refactoring discipline to stay cheap |
| Keeps the codebase smaller, so every change is easier | Can be used as an excuse to skip design thinking entirely |
| Designs fit real requirements, learned from use, instead of guesses | Hard to apply to irreversible decisions like public APIs and data formats |
| Reduces cost of carry for tests, builds, and onboarding | Stakeholders may perceive deferral as lack of planning |

The central tension is between the cost of change later and the cost of speculation now. YAGNI bets that disciplined teams can keep the cost of later change low, so speculation rarely pays. Where that bet holds (internal code, good tests, owned callers), defer aggressively. Where it fails (published interfaces, stored data, regulated processes), invest in foresight, but only the minimum needed to keep your options open.

## Related patterns

- [Keep It Simple](../keep-it-simple/): the broader preference for fewer moving parts; YAGNI is its specific application to features you have not been asked for.
- [Rule of Three](../rule-of-three/): wait for repeated evidence before abstracting.
- [Speculative Generality](../speculative-generality/): the code smell produced by ignoring YAGNI.
- [Gold Plating](../gold-plating/): the project-level anti-pattern of adding unrequested features and polish.
- [Gall's Law](../galls-law/): complex working systems evolve from simple working ones.
- [Open-Closed Principle](../open-closed-principle/): the opposing pressure to design for extension; use it at stable, proven variation points.
- [Walking Skeleton](../walking-skeleton/): a thin end-to-end slice that lets real requirements emerge.
- [Branch by Abstraction](../branch-by-abstraction/): a way to introduce a new capability incrementally when it is actually needed.

## References and further reading

- Ron Jeffries, "You're NOT gonna need it!", ronjeffries.com, 1998. <https://ronjeffries.com/xprog/articles/practices/pracnotneed/>
- Martin Fowler, "Yagni", martinfowler.com, 2015. <https://martinfowler.com/bliki/Yagni.html>
- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999.
- Kent Beck and Cynthia Andres, *Extreme Programming Explained: Embrace Change*, 2nd edition, Addison-Wesley, 2004. <https://www.informit.com/store/extreme-programming-explained-embrace-change-9780321278654>
- Ron Jeffries, Ann Anderson, and Chet Hendrickson, *Extreme Programming Installed*, Addison-Wesley, 2000.
- Martin Fowler, "Is Design Dead?", martinfowler.com, 2004. <https://martinfowler.com/articles/designDead.html>
- Martin Fowler, "Design Stamina Hypothesis", martinfowler.com, 2007. <https://martinfowler.com/bliki/DesignStaminaHypothesis.html>
- Portland Pattern Repository, "You Arent Gonna Need It", wiki.c2.com. <https://wiki.c2.com/?YouArentGonnaNeedIt>
- Wikipedia, "You aren't gonna need it". <https://en.wikipedia.org/wiki/You_aren%27t_gonna_need_it>
