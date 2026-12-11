---
title: Generic Subdomain
slug: generic-subdomain
category: domain-driven-design
kind: pattern
summary: Identify the parts of your business that every company in your position needs but none competes on, and buy, adopt, or minimally build them instead of modeling them with care.
aliases:
  - Generic Domain
tags:
  - strategic-design
  - distillation
  - build-versus-buy
  - domain-modeling
related:
  - core-domain
  - supporting-subdomain
  - bounded-context
  - anti-corruption-layer
  - context-map
  - conformist
  - decompose-by-subdomain
  - adapter
---

# Generic Subdomain

## Summary

A generic subdomain is a part of the business problem that is real and necessary but not special to you: authentication, invoicing, email delivery, time zones, tax calculation, accounting ledgers. Every serious company needs one, and a good solution already exists. The pattern says to recognize these areas explicitly, keep them out of your core model, and get them as cheaply as possible, usually by buying or adopting an existing solution, so your best people can spend their time on the [Core Domain](../core-domain/).

## Also known as

Generic Domain. Eric Evans writes "Generic Subdomains" in the plural, as the name of a distillation pattern in *Domain-Driven Design*. Later authors sometimes shorten it to "generic domain" or simply "commodity" capability.

## Intent

Separate the cohesive, necessary, but undifferentiating parts of a system from the core, so that they stop consuming design attention and can be satisfied by off-the-shelf products, open-source libraries, published models, or a thin in-house implementation.

## Problem

Picture a startup that schedules home-care nurses. Its competitive edge is a matching engine that pairs nurses with patients by skill, continuity of care, travel time, and labor rules. That is where it wins or loses.

Eighteen months in, the codebase tells a different story. The team has written its own login and password reset flow, with a homegrown multi-factor scheme. It has a custom SMS gateway wrapper with retry logic, a hand-rolled invoice generator that formats PDFs, and an in-house sales-tax calculator that someone updates whenever a customer complains. Each of these started as "it's only a few hours of work". Each now has bugs, on-call pages, and a backlog. The most experienced engineer spends half her week on the invoice generator because she wrote it and nobody else understands its rounding rules.

Meanwhile the matching engine, the reason the company exists, is maintained by a junior developer in between other tasks. Nobody made a bad decision on any single day. The team simply never drew a line between what makes the business distinctive and what every business has to do.

## Context and forces

- **Attention is the scarcest resource.** Deep [domain modeling](https://en.wikipedia.org/wiki/Domain-driven_design) is expensive. You can afford it in a few places, not everywhere.
- **Commodity problems are still hard.** Authentication, tax, and calendaring are full of edge cases. "Generic" means "not differentiating", not "easy".
- **Good solutions exist.** Vendors and open-source projects have already absorbed years of edge cases that you would rediscover one incident at a time.
- **External solutions bring their own model.** A billing product has its own idea of a "customer" and a "subscription". Adopting it means living with that model or translating it.
- **Vendor dependence is a cost.** Pricing changes, outages, and deprecations are now your problem too.
- **Classification changes over time.** A capability that is generic today can become strategic tomorrow, and the reverse.

## Solution

Identify the subdomains of your business and classify each one. A generic subdomain is one that is complex enough to matter, necessary for the business to operate, and identical in essence to what other companies need. Once you have named it, treat it differently from the core:

1. **Pick the cheapest adequate way to get it.** Evans discusses four options: an off-the-shelf solution, a published design or model (a standard such as ISO 4217 currency codes or an accounting pattern), an outsourced implementation, and an in-house implementation. Build in-house only when the others genuinely fail.
2. **Put it in its own [Bounded Context](../bounded-context/).** Keep its concepts out of your core model. The core should talk about "notify the patient's guardian", not about SMS segment lengths.
3. **Integrate deliberately.** Decide on the relationship in your [Context Map](../context-map/). With a big vendor, you are usually downstream. Either adopt its model as a [Conformist](../conformist/) or protect your core with an [Anti-Corruption Layer](../anti-corruption-layer/).
4. **Staff it accordingly.** Do not assign your strongest domain modelers to it. Competent, pragmatic engineering is enough.

The participants are:

- **Core domain**: the differentiating capability that consumes the generic one.
- **Generic subdomain**: the commodity capability, often realized by a product or library.
- **Port**: an interface owned by the core, phrased in the core's language.
- **Adapter or anti-corruption layer**: code that maps the port onto the external solution's model.

## Structure

```mermaid
flowchart LR
    subgraph Core["Core domain: nurse matching"]
        M[Matching service]
        P[[PatientNotifier port]]
    end
    subgraph Generic["Generic subdomains"]
        A[Identity provider]
        S[Messaging vendor]
        T[Tax service]
    end
    M --> P
    P -. implemented by .-> AD[Notifier adapter]
    AD --> S
    M -->|token check| A
    M -->|invoice tax lines| T
```

The matching service owns a small port that speaks the core's language. An adapter implements the port by calling the messaging vendor and translating results back. The identity provider and tax service are reached through equally thin boundaries. Nothing in the core imports vendor types, so a vendor can be swapped without touching matching logic.

## Example

The nurse-scheduling company decides that patient notifications are generic. It buys a messaging service instead of maintaining its own gateway. The core defines what it needs in its own terms.

```typescript
// Core domain: the port, in the language of care coordination.
export type NotificationOutcome =
  | { kind: "delivered"; reference: string }
  | { kind: "rejected"; reason: "invalid-recipient" | "opted-out" }
  | { kind: "deferred"; retryAfterMs: number };

export interface VisitReminder {
  visitId: string;
  recipientPhone: string; // E.164, for example +14155550123
  patientFirstName: string;
  nurseName: string;
  startsAt: Date;
  timeZone: string;       // IANA zone, for example America/Chicago
}

export interface PatientNotifier {
  remindOfVisit(reminder: VisitReminder): Promise<NotificationOutcome>;
}
```

The adapter is the only place that knows about the vendor. Its types and status codes stay here.

```typescript
// Generic subdomain boundary: translation to a vendor's model.
interface VendorSendResponse {
  sid: string;
  status: "queued" | "failed";
  errorCode?: number;
}

interface VendorMessagingClient {
  send(params: { to: string; from: string; body: string }): Promise<VendorSendResponse>;
}

class VendorRateLimitError extends Error {
  constructor(public readonly retryAfterSeconds: number) {
    super("vendor rate limit");
  }
}

// Vendor-specific codes we care about; everything else is a hard failure.
const INVALID_NUMBER = 21211;
const RECIPIENT_UNSUBSCRIBED = 21610;

export class VendorPatientNotifier implements PatientNotifier {
  constructor(
    private readonly client: VendorMessagingClient,
    private readonly senderNumber: string,
  ) {}

  async remindOfVisit(reminder: VisitReminder): Promise<NotificationOutcome> {
    const when = new Intl.DateTimeFormat("en-US", {
      timeZone: reminder.timeZone,
      weekday: "long",
      hour: "numeric",
      minute: "2-digit",
    }).format(reminder.startsAt);

    const body =
      `Hi ${reminder.patientFirstName}, ${reminder.nurseName} will visit you ${when}. ` +
      "Reply C to confirm.";

    try {
      const response = await this.client.send({
        to: reminder.recipientPhone,
        from: this.senderNumber,
        body,
      });
      if (response.status === "queued") return { kind: "delivered", reference: response.sid };
      if (response.errorCode === INVALID_NUMBER) return { kind: "rejected", reason: "invalid-recipient" };
      if (response.errorCode === RECIPIENT_UNSUBSCRIBED) return { kind: "rejected", reason: "opted-out" };
      throw new Error(`Messaging vendor failed with code ${response.errorCode ?? "unknown"}`);
    } catch (error) {
      if (error instanceof VendorRateLimitError) {
        return { kind: "deferred", retryAfterMs: error.retryAfterSeconds * 1_000 };
      }
      throw error;
    }
  }
}
```

The core uses the port and stays focused on its own decisions, such as what to do when a guardian has opted out.

```typescript
interface ScheduledVisit {
  id: string;
  patient: { firstName: string; contactPhone: string; timeZone: string };
  nurse: { displayName: string };
  startsAt: Date;
}

interface CareTeamAlerts {
  flagUnreachablePatient(visitId: string, reason: string): Promise<void>;
}

export class VisitReminderService {
  constructor(
    private readonly notifier: PatientNotifier,
    private readonly alerts: CareTeamAlerts,
  ) {}

  async sendReminder(visit: ScheduledVisit): Promise<void> {
    const outcome = await this.notifier.remindOfVisit({
      visitId: visit.id,
      recipientPhone: visit.patient.contactPhone,
      patientFirstName: visit.patient.firstName,
      nurseName: visit.nurse.displayName,
      startsAt: visit.startsAt,
      timeZone: visit.patient.timeZone,
    });

    switch (outcome.kind) {
      case "delivered":
        return;
      case "rejected":
        // A care decision, not a messaging one: a human calls the patient.
        await this.alerts.flagUnreachablePatient(visit.id, outcome.reason);
        return;
      case "deferred":
        throw new Error(`Reminder for ${visit.id} deferred by ${outcome.retryAfterMs} ms`);
    }
  }
}
```

Notice what was not built: no message queue for SMS, no carrier routing, no delivery receipts database. Those are the vendor's problems. The company wrote about 60 lines of translation, and the interesting rule (escalate unreachable patients to a human) lives in the core where it belongs.

## When to use

- The capability is necessary but customers would never choose you because of it: login, password reset, payroll, invoicing, email, PDF rendering, address validation.
- A mature product, library, or published standard already solves it well enough for your scale.
- Your team is spending senior design time on a capability that has nothing to do with your competitive advantage.
- You are decomposing a system and need to decide where to invest; classifying subdomains is the first step of [Decompose by Subdomain](../decompose-by-subdomain/).
- Regulations or standards (tax rules, accounting, cryptography) make a homegrown solution risky.

## When to not use

- The "generic" capability is in fact how you compete. For a payments company, payment processing is the core. For a tax-software company, tax calculation is the core.
- No adequate solution exists, or every available one bends your core model so badly that the translation costs more than building. Then it is probably a [Supporting Subdomain](../supporting-subdomain/), and you build it simply.
- The capability is trivial (formatting a date, a five-line validation). Pulling in a vendor or a separate context for it adds more overhead than it removes.
- You are prototyping to learn whether the business works at all. Take the quickest path, and classify once you know what the core is.
- Data residency, security, or contractual rules forbid using an external provider and you cannot satisfy them with self-hosted open source.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Frees your best people for the core domain | You adopt someone else's model and its quirks |
| Inherits years of edge cases and fixes from a vendor or community | Vendor lock-in, pricing changes, and deprecations become your risk |
| Usually faster to deliver than building | Integration and translation code still has to be written and tested |
| Clear boundary keeps commodity concepts out of the core model | Customization is limited, and pressure to customize can creep in |
| Often more secure and compliant than a homegrown version | An outage at the provider is now an outage for you |

The central tension is between control and focus. Building gives you full control over a capability that does not differentiate you, at the price of attention you could have spent on the thing that does. Buying gives you focus at the price of control. The pattern resolves it in favor of focus, and the escape hatch is the boundary: because the core talks to a port in its own language, you can change provider, or even bring the capability in-house, without rewriting the core. Keep that boundary honest and the lock-in risk stays manageable.

## Implementation notes

- **Classify with the business, not alone.** Ask "would a customer pick us over a competitor because of this?" Product and business people answer that better than engineers do. Core domain charts, which plot business differentiation against model complexity, are a useful workshop tool.
- **Generic is not the same as unimportant.** An identity provider outage stops your whole business. Choose generic solutions with the same care you give any critical dependency, and wrap remote calls in [Timeout](../timeout/) and [Retry](../retry/) where appropriate.
- **Resist customization creep.** The value of an off-the-shelf solution falls with every fork and plugin you add. If you keep customizing, you may be looking at a supporting or even core subdomain in disguise.
- **Translate at the edge.** Keep vendor identifiers, error codes, and enums inside the adapter. An [Adapter](../adapter/) is enough for a small surface; a full anti-corruption layer pays off when the vendor model is large or confusing.
- **Test the port, not the vendor.** Write contract tests for the adapter against the vendor's sandbox, and use a fake implementation of the port in core tests.
- **Revisit the classification.** Review it when strategy changes. A generic subdomain can become core (a retailer that turns its logistics into a product), and a former core can become generic once the market commoditizes it.

## Known uses

- Identity: products such as Keycloak, Auth0, Okta, and Microsoft Entra ID let teams treat authentication and single sign-on as generic.
- Payments: Stripe, Adyen, and similar processors let most merchants treat card processing as generic.
- Messaging: transactional email and SMS services (for example Amazon SES, SendGrid, Twilio) cover delivery, bounce handling, and carrier rules.
- Accounting and ERP: many companies adopt packaged [commercial off-the-shelf](https://en.wikipedia.org/wiki/Commercial_off-the-shelf) accounting systems instead of modeling ledgers themselves.
- Time zones and calendars: the IANA time zone database is a published model that nearly every system adopts rather than reinvents.

## Related patterns

- [Core Domain](../core-domain/): the differentiating part that generic subdomains are separated from to protect it.
- [Supporting Subdomain](../supporting-subdomain/): specific to your business but not differentiating; you build it, simply, because nobody sells it.
- [Bounded Context](../bounded-context/): the boundary that keeps a generic subdomain's model from leaking into the core.
- [Anti-Corruption Layer](../anti-corruption-layer/): the translation layer that protects the core from a vendor's model.
- [Conformist](../conformist/): the cheaper alternative when the vendor's model is acceptable as it is.
- [Context Map](../context-map/): where you record the relationship between the core and each generic subdomain.
- [Decompose by Subdomain](../decompose-by-subdomain/): uses subdomain classification to shape services.
- [Adapter](../adapter/): the object-level mechanism that implements a core port on top of a vendor API.

## References and further reading

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, chapter 15, "Distillation". The source of the pattern. <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, chapter 2, "Domains, Subdomains, and Bounded Contexts". <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016. <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021, chapter 1, "Analyzing Business Domains". <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Microsoft, "Using domain analysis to model microservices", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- DDD Crew, "Core Domain Charts", GitHub. <https://github.com/ddd-crew/core-domain-charts>
- Martin Fowler, "DomainDrivenDesign", martinfowler.com, 2020. <https://martinfowler.com/bliki/DomainDrivenDesign.html>
- Wikipedia, "Domain-driven design". <https://en.wikipedia.org/wiki/Domain-driven_design>
