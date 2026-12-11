---
title: Design by Committee
slug: design-by-committee
category: anti-patterns
kind: anti-pattern
summary: A design is shaped by a large group with no single owner, so it absorbs every member's wishes, loses conceptual integrity, and ends up complex, inconsistent, and late.
aliases:
  - Too many cooks
  - Camel design
tags:
  - architecture
  - decision-making
  - governance
  - api-design
related:
  - architect-also-implements
  - architecture-decision-record
  - request-for-comments-process
  - analysis-paralysis
  - bikeshedding
  - second-system-effect
  - gold-plating
  - conways-law
---

# Design by Committee

## Summary

[Design by committee](https://en.wikipedia.org/wiki/Design_by_committee) is what happens when a large group designs something together and nobody has the authority to say no. Every participant brings requirements, and the cheapest way to reach agreement is to include them all. The result is a design that is complex, internally inconsistent, and full of options that exist to keep someone happy rather than to serve users. It also tends to be late, because each meeting reopens decisions made at the last one.

The old quip says a camel is a horse designed by a committee. Unfair to camels, but accurate about committees. Brown, Malveau, McCormick, and Mowbray include it as an architecture anti-pattern in *AntiPatterns* (1998), describing designs and standards so overloaded and so slow to produce that they are hard to implement and hard to use.

## Also known as

"Too many cooks" and "camel design" in everyday speech. Standards work has its own jokes about specifications that contain every vendor's pet feature. The underlying failure is a loss of what Fred Brooks, in *The Mythical Man-Month*, calls conceptual integrity: a design that reflects one coherent set of ideas, even if that means leaving some good ideas out.

Distinguish it from related entries. [Bikeshedding](../bikeshedding/) is a committee spending its time on trivia it can easily grasp; design by committee is the committee's output being incoherent. [Gold Plating](../gold-plating/) is a team adding features nobody asked for; design by committee is adding features *everybody* asked for, without priority. [Second-System Effect](../second-system-effect/) is one designer's overconfidence after a first success; the committee version needs no overconfidence, only an inability to refuse. [Analysis Paralysis](../analysis-paralysis/) is often the schedule symptom of the same group dynamics.

## Symptoms

- **Options for everything.** Configuration flags, modes, and optional fields multiply. Many exist because one stakeholder insisted, and some contradict each other.
- **Inconsistent style.** Different parts of the API or product follow different conventions, because each was designed by a different faction. Errors are codes in one place and exceptions in another; dates are strings here and epochs there.
- **No one can explain the whole.** Ask why a feature exists and the answer is a person's name or a meeting date, not a user need.
- **Meetings that reopen settled questions.** Decisions are relitigated when a new member joins or an absent member returns, because no decision record and no decider exist.
- **"Make everybody happy" compromises.** Two incompatible proposals are both adopted, with a switch between them.
- **Large attendance, few contributors.** Meetings with fifteen people where three talk and the rest represent interests. Brown et al. point to poorly run meetings, with no agenda and no clear way to reach a decision, as a large part of the problem.
- **Specifications too large to implement.** Implementations support different subsets, so interoperability, the point of the standard, suffers.

## Causes

- **No designated design owner.** Responsibility is shared, so authority is shared, and no single person can cut scope.
- **Politics.** Each group needs to be seen influencing the outcome. Including their feature is cheaper than winning an argument with them.
- **Consensus as the decision rule.** When unanimous agreement is required, the only way to reach it is to accept everyone's proposals. The [IETF](https://en.wikipedia.org/wiki/Internet_Engineering_Task_Force) addresses this directly with [rough consensus](https://en.wikipedia.org/wiki/Rough_consensus), where objections must be addressed but not every preference must be satisfied.
- **Fear of exclusion.** Leaving a stakeholder out of a design review feels risky, so every review includes everyone, and the group grows.
- **Unclear priorities.** Without an agreed ranking of goals, there is no principled way to reject a request.
- **Organizational structure.** By [Conway's law](https://en.wikipedia.org/wiki/Conway%27s_law), a design produced by a committee of departments mirrors the departments: one module per faction, joined by compromise.
- **Poor facilitation.** Meetings with no agenda, no timekeeper, and no record turn into open-ended discussions.

## Consequences

- **Complexity without purpose.** Users face options they do not understand, and implementers support combinations nobody tested.
- **Lost conceptual integrity.** Brooks argues that conceptual integrity is the most important property of a system design, because it is what lets users and maintainers predict how unfamiliar parts behave. Committee designs lack it.
- **Late delivery.** Every decision requires a meeting, and every meeting requires a quorum.
- **Weak ownership afterward.** When something goes wrong, everyone contributed, so nobody is responsible.
- **Diffusion of responsibility.** In large groups, individuals assume someone else will raise the problem, a social effect known as [diffusion of responsibility](https://en.wikipedia.org/wiki/Diffusion_of_responsibility). Real flaws pass review because each member trusted the others.
- **Implementation drift.** The specification is so large that teams implement the parts they need and ignore the rest, which creates de facto dialects.

## Example

Four teams (mobile, web, marketing, and compliance) jointly designed the request type for a company-wide notification service. Each team got its features in.

```typescript
export interface SendNotificationRequest {
  userId?: string;
  userIds?: string[];                  // web wanted batching
  segmentQuery?: string;               // marketing wanted segments
  channel?: "email" | "sms" | "push" | "in_app";
  channels?: ("email" | "sms" | "push" | "in_app")[]; // mobile wanted multi-channel
  fallbackChannel?: "email" | "sms";
  template?: string;
  templateId?: number;                 // legacy marketing templates use numbers
  body?: string;
  html?: string;
  markdown?: string;
  priority?: 1 | 2 | 3 | "high" | "normal" | "low";
  sendAt?: string;                     // ISO 8601 date string
  sendAtEpochMs?: number;              // mobile prefers epoch
  respectQuietHours?: boolean;
  ignoreQuietHours?: boolean;          // compliance asked for an override
  trackOpens?: boolean;
  disableTracking?: boolean;           // compliance again
  dedupeWindowSeconds?: number;
  dedupeKey?: string;
  legacyMode?: boolean;                // nobody remembers why
  metadata?: Record<string, unknown>;
}

// The service must now resolve every contradiction at run time.
export function validate(req: SendNotificationRequest): string[] {
  const errors: string[] = [];
  const targets = [req.userId, req.userIds, req.segmentQuery].filter((t) => t !== undefined);
  if (targets.length !== 1) errors.push("Exactly one of userId, userIds, segmentQuery is required");
  if (req.channel && req.channels) errors.push("Use channel or channels, not both");
  if (req.sendAt && req.sendAtEpochMs !== undefined) errors.push("Use sendAt or sendAtEpochMs, not both");
  if (req.respectQuietHours && req.ignoreQuietHours) errors.push("Quiet hours flags conflict");
  if (req.trackOpens && req.disableTracking) errors.push("Tracking flags conflict");
  if ([req.template, req.templateId, req.body, req.html, req.markdown].filter((c) => c !== undefined).length !== 1) {
    errors.push("Exactly one content field is required");
  }
  return errors;
}
```

Every field has a sponsor. Together they make a type that accepts a staggering number of invalid combinations, which the service has to reject at run time with errors callers only see in production. Three ways to express a priority, two ways to express a time, two flags that mean the same thing inverted, and `legacyMode`, whose meaning nobody remembers. Each team uses a different subset, so the service has effectively four dialects to support forever.

## Refactored solution

The cure is not to stop asking people for input. It is to separate *input* from *decision*: gather requirements widely, then give one person, or a very small group, the authority and the responsibility to shape a coherent design. Brooks recommends exactly that: a chief architect who holds the design's conceptual integrity and who is free to say no. Brown et al. emphasize well-run meetings with clear roles and an explicit decision process.

Concretely:

- **Name an owner.** One person decides, after hearing everyone. Others advise. The [Architect Also Implements](../architect-also-implements/) pattern keeps that person grounded in the cost of their decisions.
- **Write it down and invite comment.** A [Request for Comments Process](../request-for-comments-process/) gives every stakeholder a voice in writing, with a deadline, and the owner records how each objection was handled.
- **Record decisions.** An [Architecture Decision Record](../architecture-decision-record/) names who decided, what alternatives were considered, and why, so settled questions stay settled.
- **Rank goals before designing.** Agree on what the design optimizes for. A request that does not serve a top goal can be declined on principle, not on politics.
- **Keep the room small.** Two or three designers can hold a coherent idea; fifteen cannot.
- **Design for extension instead of inclusion.** Give minority needs a well-defined extension point rather than a flag in the core.

Here is the notification request after one owner reworked it, using types to rule out the contradictions instead of checking for them at run time.

```typescript
type Channel = "email" | "sms" | "push" | "in_app";

export type Audience =
  | { kind: "user"; userId: string }
  | { kind: "users"; userIds: readonly string[] }
  | { kind: "segment"; segmentId: string };

export type Content =
  | { kind: "template"; templateId: string; variables: Readonly<Record<string, string>> }
  | { kind: "text"; subject?: string; body: string };

export interface Delivery {
  channels: readonly [Channel, ...Channel[]];   // tried in order; first success wins
  sendAt?: Date;
  urgency: "normal" | "urgent";                 // urgent bypasses quiet hours; audited
}

export interface SendNotification {
  audience: Audience;
  content: Content;
  delivery: Delivery;
  idempotencyKey: string;
  tracking: "default" | "none";
}

// Team-specific needs go through a narrow, owned extension point.
export interface NotificationExtension {
  name: string;
  beforeSend?(req: SendNotification): SendNotification | Promise<SendNotification>;
}

export class NotificationService {
  constructor(private readonly extensions: readonly NotificationExtension[] = []) {}

  async send(req: SendNotification): Promise<{ accepted: true; key: string }> {
    let current = req;
    for (const ext of this.extensions) {
      current = (await ext.beforeSend?.(current)) ?? current;
    }
    // ...resolve audience, render content, enqueue per channel...
    return { accepted: true, key: current.idempotencyKey };
  }
}

// Usage: compliance's rule is an extension, not two contradictory flags.
const complianceTracking: NotificationExtension = {
  name: "segment-tracking-policy",
  beforeSend: (req) => (req.audience.kind === "segment" ? { ...req, tracking: "none" } : req),
};

const notifications = new NotificationService([complianceTracking]);
await notifications.send({
  audience: { kind: "user", userId: "usr_2231" },
  content: { kind: "template", templateId: "order-shipped", variables: { orderId: "ORD-9912" } },
  delivery: { channels: ["push", "email"], urgency: "normal" },
  idempotencyKey: "order-shipped:ORD-9912",
  tracking: "default",
});
```

Every team's real need is still met. Mobile gets multiple channels as an ordered fallback list. Web gets batches through `users`. Marketing gets segments by identifier, not a free-form query string. Compliance's rule lives in one owned extension. What is gone is every way of expressing the same thing twice, and every contradiction the old `validate` function existed to catch. The owner's decisions, including dropping `legacyMode` and numeric priorities, go into a decision record with the reasoning, so the debate does not restart next quarter.

## When to use

Broad, committee-style participation is the right choice when legitimacy and coverage matter more than elegance:

- **Industry standards with competing implementers.** A standard that one vendor designed alone may never be adopted. Even then, processes like rough consensus and editors with real authority keep the committee from becoming the designer.
- **Policies that bind many groups.** Security policies, data retention rules, and coding standards need buy-in from the people who must follow them.
- **Reviews, not designs.** A committee is good at finding flaws in a proposal. Let a committee review; let an owner design.
- **Cross-cutting decisions with no natural owner,** such as a company-wide identifier format, where the cost of incompatibility is higher than the cost of compromise.

## When to not use

- **Product and API design.** Users feel inconsistency directly. One owner with wide consultation produces a better result.
- **Architecture of a single system.** Conceptual integrity matters more than coverage of every preference.
- **When decisions keep being reopened.** That signals the absence of a decider; appoint one instead of holding another meeting.
- **When the group is large.** Past a handful of people, design discussions turn into negotiation.
- **Time-critical decisions.** Committees are slow by construction.

## Related patterns

- [Architect Also Implements](../architect-also-implements/): keeps the design owner close to the consequences of their choices.
- [Request for Comments Process](../request-for-comments-process/): structured, written input from many people, with a single decider.
- [Architecture Decision Record](../architecture-decision-record/): makes decisions and deciders explicit, so they stay made.
- [Analysis Paralysis](../analysis-paralysis/): the schedule consequence when a committee cannot converge.
- [Bikeshedding](../bikeshedding/): committee attention drifting to trivia.
- [Second-System Effect](../second-system-effect/): a different route to the same overloaded design.
- [Gold Plating](../gold-plating/): adding unrequested features, where the committee adds every requested one.
- [Conway's Law](../conways-law/): why committee designs mirror the committee's structure.

## References and further reading

- William J. Brown, Raphael C. Malveau, Hays W. "Skip" McCormick III, and Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. The original Design by Committee entry.
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, Anniversary edition, Addison-Wesley, 1995. Chapters on aristocracy, democracy, and system design, and on conceptual integrity.
- Frederick P. Brooks Jr., *The Design of Design: Essays from a Computer Scientist*, Addison-Wesley, 2010. Argues for a chief designer and discusses collaboration in design.
- Pete Resnick, RFC 7282, "On Consensus and Humming in the IETF", 2014. <https://www.rfc-editor.org/rfc/rfc7282>
- Michael Nygard, "Documenting Architecture Decisions", Cognitect, 2011. <https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions>
- Martin Fowler, "Who Needs an Architect?", *IEEE Software*, 2003. <https://martinfowler.com/ieeeSoftware/whoNeedsArchitect.pdf>
- Martin Fowler, "ConwaysLaw", martinfowler.com. <https://martinfowler.com/bliki/ConwaysLaw.html>
- Wikipedia, "Design by committee". <https://en.wikipedia.org/wiki/Design_by_committee>
- Wikipedia, "Law of triviality". <https://en.wikipedia.org/wiki/Law_of_triviality>
