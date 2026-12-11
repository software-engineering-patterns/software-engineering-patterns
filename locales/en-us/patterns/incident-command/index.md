---
title: Incident Command
slug: incident-command
category: devops
kind: pattern
summary: During a serious incident, give one person the explicit job of coordinating the response, separate that job from hands-on fixing, and assign other clear roles so many responders work as one team.
aliases:
  - Incident Command System
  - Incident Commander
  - Incident Management Roles
tags:
  - incident-management
  - site-reliability-engineering
  - on-call
  - coordination
related:
  - blameless-postmortem
  - runbook
  - game-day
  - service-level-objective
  - golden-signals
  - hero-developer
  - error-budget
---

# Incident Command

## Summary

Incident Command is a lightweight structure for running a serious incident. One person, the incident commander, coordinates: they set priorities, assign work, make decisions, and keep communication flowing, while other people with named roles investigate, fix, and talk to stakeholders. The structure is borrowed from emergency services and scales from a two-person page to an outage involving dozens of engineers across teams.

## Also known as

Incident Command System (ICS), Incident Commander (IC) model, Incident Management Roles. In the SRE literature it is often described simply as "managing incidents".

## Intent

Turn a crowd of well-meaning responders into a coordinated team, so that work is not duplicated, decisions get made, risky actions are not taken in parallel, and stakeholders get regular, accurate updates, all while the people with the deepest technical knowledge stay focused on the problem.

## Problem

At 02:40 the payments API starts returning errors. The on-call engineer is paged, opens a chat channel, and starts digging. Within twenty minutes the channel has thirty people in it. Two engineers independently decide to roll back different services. Someone restarts the database primary to "see if it helps" while someone else is in the middle of reading its logs. A director asks for status every five minutes in the same channel, and the on-call engineer, who is the only person with a working theory, stops debugging to answer. Customer support has no idea what to tell callers. Nobody remembers who already checked the load balancer.

Every person in that channel is competent and trying to help. The failure is coordination. Without explicit roles, the most senior or loudest person drifts into leading, often while also typing commands, and does neither job well. Information is scattered, decisions are implicit, and the outage lasts longer than the technical problem required. Afterward nobody can reconstruct who did what, which makes a useful [Blameless Postmortem](../blameless-postmortem/) much harder.

## Context and forces

- **Debugging and coordinating compete for attention.** The person deepest in the logs is the worst person to also answer status questions and assign work.
- **More responders can mean slower recovery.** Past a handful of people, unstructured groups duplicate work and step on each other. Effective [span of control](https://en.wikipedia.org/wiki/Span_of_control) is limited.
- **Stakeholders need information.** Executives, support, and customers want updates, and if they do not get them on a schedule they will interrupt responders to ask.
- **Changes during an incident are risky.** Two simultaneous mitigations can interact, and nobody can tell which one helped.
- **Incidents vary in size.** A structure that is too heavy will be skipped for small incidents; one that is too light will collapse in big ones.
- **People get tired.** Long incidents need handoffs, and handoffs lose context unless the structure preserves it.

## Solution

Adopt a small set of well-known roles and a simple protocol, derived from the [Incident Command System](https://en.wikipedia.org/wiki/Incident_Command_System) used by firefighters and emergency managers in the United States since the 1970s and later standardized by FEMA (the Federal Emergency Management Agency) as part of its National Incident Management System.

The participants are:

- **Incident Commander (IC)**: owns the incident. They declare it, set severity, assign roles, decide what to try next, approve risky actions, and decide when it is over. Crucially, the IC does not debug or type commands; if they have to, they hand off command first.
- **Operations lead (or subject matter experts)**: the people actually investigating and mitigating. In large incidents an operations lead coordinates several workstreams so the IC talks to one person, not ten.
- **Communications lead**: writes internal updates, status page posts, and messages to support, on a fixed cadence, so stakeholders stop asking responders directly.
- **Scribe**: keeps a timestamped log of observations, decisions, and actions. This becomes the timeline for the postmortem.
- **Liaison** (optional, for big incidents): coordinates with other teams, vendors, or customers.

The protocol is equally short:

1. **Declare early.** Anyone can declare an incident; it is cheap to downgrade and expensive to start late.
2. **Name the IC out loud.** "I am the incident commander" in the channel removes ambiguity.
3. **Assign roles explicitly.** One person per role; in small incidents one person may hold several, but the IC role is never combined with hands-on debugging.
4. **Use clear, closed-loop communication.** The IC assigns a task to a named person with a time box, and that person confirms and reports back.
5. **Mitigate first.** Restore service before finding the full cause; rollbacks and failovers beat elegant fixes at 3 a.m.
6. **Hand off formally.** When the IC changes, the outgoing IC summarizes state, and the new IC announces they have command.
7. **Close deliberately.** The IC declares the incident resolved and kicks off the postmortem.

## Structure

```mermaid
flowchart TB
    IC[Incident Commander] --> OPS[Operations lead]
    IC --> COMMS[Communications lead]
    IC --> SCRIBE[Scribe]
    IC --> LIAISON[Liaison]
    OPS --> SME1[Database engineer]
    OPS --> SME2[Payments engineer]
    OPS --> SME3[Network engineer]
    COMMS --> STATUS[Status page and support]
    COMMS --> EXEC[Leadership updates]
```

The tree is a communication structure, not an org chart. A director who joins the call is a stakeholder, served by the communications lead, not the commander. Subject matter experts report findings to the operations lead, who summarizes for the IC. The scribe hears everything and writes it down. Small incidents collapse the tree: the IC also writes updates, and one or two engineers do operations. Large incidents expand it by adding workstreams under operations, each with its own lead.

## Example

Incident tooling usually lives in a chat bot or a small service. This TypeScript models the core rules: one commander, explicit role assignment, a scribe log fed by every action, a reminder when a status update is overdue, and formal handoff.

```typescript
type Role = "commander" | "operations" | "communications" | "scribe" | "liaison";
type Severity = "SEV1" | "SEV2" | "SEV3";
type Phase = "investigating" | "mitigated" | "resolved";

interface LogEntry {
  at: Date;
  by: string;
  kind: "declared" | "role" | "decision" | "action" | "update" | "handoff" | "phase";
  text: string;
}

export class IncidentError extends Error {}

export class Incident {
  private readonly roles = new Map<Role, string>();
  private readonly log: LogEntry[] = [];
  private phase: Phase = "investigating";
  private lastUpdateAt: Date;

  constructor(
    readonly id: string,
    readonly title: string,
    private severity: Severity,
    declaredBy: string,
    private readonly updateEveryMinutes: Record<Severity, number> = { SEV1: 15, SEV2: 30, SEV3: 60 },
    private readonly now: () => Date = () => new Date(),
  ) {
    this.roles.set("commander", declaredBy);
    this.lastUpdateAt = this.now();
    this.record(declaredBy, "declared", `${severity} declared: ${title}. ${declaredBy} has command.`);
  }

  get commander(): string {
    return this.roles.get("commander")!;
  }

  assign(by: string, role: Exclude<Role, "commander">, person: string): void {
    this.requireCommander(by);
    if (person === this.commander) {
      throw new IncidentError("The commander coordinates; assign hands-on roles to someone else.");
    }
    this.roles.set(role, person);
    this.record(by, "role", `${person} is ${role} lead.`);
  }

  handOff(by: string, to: string, summary: string): void {
    this.requireCommander(by);
    this.record(by, "handoff", `Handing command to ${to}. State: ${summary}`);
    for (const [role, person] of this.roles) if (person === to && role !== "commander") this.roles.delete(role);
    this.roles.set("commander", to);
    this.record(to, "handoff", `${to} has command.`);
  }

  decide(by: string, decision: string): void {
    this.requireCommander(by);
    this.record(by, "decision", decision);
  }

  act(by: string, action: string): void {
    this.record(by, "action", action);
  }

  postUpdate(by: string, text: string): void {
    const allowed = [this.commander, this.roles.get("communications")];
    if (!allowed.includes(by)) throw new IncidentError("Updates go through the communications lead or commander.");
    this.lastUpdateAt = this.now();
    this.record(by, "update", text);
  }

  setPhase(by: string, phase: Phase): void {
    this.requireCommander(by);
    this.phase = phase;
    this.record(by, "phase", `Incident is now ${phase}.`);
  }

  setSeverity(by: string, severity: Severity): void {
    this.requireCommander(by);
    this.severity = severity;
    this.record(by, "decision", `Severity changed to ${severity}.`);
  }

  updateOverdueByMinutes(): number {
    if (this.phase === "resolved") return 0;
    const elapsed = (this.now().getTime() - this.lastUpdateAt.getTime()) / 60_000;
    return Math.max(0, Math.floor(elapsed - this.updateEveryMinutes[this.severity]));
  }

  timeline(): readonly LogEntry[] {
    return this.log;
  }

  private requireCommander(by: string): void {
    if (by !== this.commander) throw new IncidentError(`Only the commander (${this.commander}) can do that.`);
  }

  private record(by: string, kind: LogEntry["kind"], text: string): void {
    this.log.push({ at: this.now(), by, kind, text });
  }
}

// Usage: a payments outage in the small hours
let clock = new Date("2026-05-02T02:40:00Z");
const tick = (minutes: number) => (clock = new Date(clock.getTime() + minutes * 60_000));

const incident = new Incident("INC-3107", "Payments API 5xx errors", "SEV1", "amara", undefined, () => clock);
incident.assign("amara", "operations", "jonas");
incident.assign("amara", "communications", "li");
incident.assign("amara", "scribe", "priya");

incident.act("jonas", "Error rate began at 02:31, same minute as deploy payments-api v412.");
incident.decide("amara", "Roll back payments-api to v411. No other changes until the rollback completes.");
tick(9);
incident.postUpdate("li", "Investigating elevated payment failures. Next update by 03:05.");
tick(12);
incident.act("jonas", "Rollback complete; error rate back under 0.1%.");
incident.setPhase("amara", "mitigated");

tick(20);
if (incident.updateOverdueByMinutes() > 0) console.log("Reminder: stakeholder update is overdue.");

incident.handOff("amara", "sam", "Mitigated by rollback of v412; root cause unknown; monitoring for 30 minutes.");
incident.setPhase("sam", "resolved");
console.table(incident.timeline());
```

The class enforces the habits that matter most: only the commander makes decisions and changes phase, the commander cannot also be assigned a hands-on role, stakeholder updates go through one channel on a cadence that depends on severity, and the handoff is explicit and logged. Everything lands in a timeline the scribe and the postmortem author can use directly.

## When to use

- Any incident with customer impact that needs more than one responder.
- Incidents that cross team boundaries, where nobody naturally has authority over everyone involved.
- Long incidents that will need shift handoffs.
- Security incidents and data loss events, where decisions carry legal or regulatory weight and must be recorded.
- Planned high-risk events such as a large migration or a [Game Day](../game-day/), run as if they were incidents so the roles get practice.

## When to not use

- A single alert that one engineer can resolve in minutes by following a [Runbook](../runbook/); formal roles add ceremony with no benefit.
- Slow-burning problems such as gradual performance decline that are better handled as ordinary prioritized work.
- As a permanent management structure. Command authority lasts for the incident and ends when it closes.
- When nobody has been trained. An untrained IC under pressure often reverts to debugging; practice first, even with tabletop exercises.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One clear decision maker prevents conflicting actions. | Takes a senior or well-trained person away from hands-on work. |
| Responders can focus because stakeholders are served by a dedicated role. | Adds visible process that can feel bureaucratic for small incidents. |
| Scales by adding layers instead of adding chaos. | Requires training and practice to work under real stress. |
| Produces an accurate timeline for the postmortem as a side effect. | A poor IC can slow response by gating every action on approval. |
| Formal handoffs make long incidents survivable. | Authority during incidents can clash with normal team hierarchy. |

The central tension is between expertise and coordination. Your best engineer is often the one who most wants to lead and the one you most need at the keyboard. Incident Command resolves this by making coordination a distinct, respected skill: the IC does not need to be the most senior person or the deepest expert, only the person holding the picture. Teams that adopt the pattern usually find that a calm, practiced IC shortens incidents more than any single expert does.

## Implementation notes

- **Keep a rotation of trained ICs**, separate from or layered over the engineering on-call rotation, so a commander is always available for large incidents.
- **Define severity levels** with concrete criteria tied to customer impact or a [Service Level Objective](../service-level-objective/), and tie update cadence and required roles to severity.
- **Use one incident channel and one call** per incident. Side conversations go in threads or separate workstream channels owned by the operations lead.
- **Ask "Are there any strong objections?"** before risky actions. It is a fast way to surface concerns without opening a debate.
- **Publish role checklists** so a newly assigned scribe or communications lead knows exactly what to do.
- **Prefer reversible mitigations**: rollbacks, feature flags, failover. Record each one with a timestamp so its effect can be judged.
- **Watch the [Golden Signals](../golden-signals/)** on a shared dashboard so everyone reasons from the same data.
- **Practice.** Run tabletop exercises and game days with explicit roles; the first time someone is IC should not be at 3 a.m.

## Known uses

- The Incident Command System, developed after California wildfires in the 1970s, is the standard for emergency response across the United States and is taught through FEMA courses such as IS-100.
- Google's SRE organization describes an incident command structure with incident commander, operations, communications, and planning roles in *Site Reliability Engineering*, chapter 14.
- PagerDuty publishes its incident response process, including incident commander, scribe, and subject matter expert roles, as an open guide.
- Atlassian's Incident Management Handbook describes a similar role structure.

## Related patterns

- [Blameless Postmortem](../blameless-postmortem/): the learning that follows; the scribe's log becomes its timeline.
- [Runbook](../runbook/): gives responders known procedures so the IC can delegate confidently.
- [Game Day](../game-day/): rehearses incidents, including the command roles themselves.
- [Service Level Objective](../service-level-objective/): defines the user impact that sets severity.
- [Error Budget](../error-budget/): helps decide how much risk is acceptable during mitigation and after.
- [Golden Signals](../golden-signals/): the shared view of service health responders watch during the incident.
- [Hero Developer](../hero-developer/): the anti-pattern this replaces, where one person both coordinates and fixes, alone.

## References and further reading

- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 14, "Managing Incidents". <https://sre.google/sre-book/managing-incidents/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara, and Stephen Thorne (editors), *The Site Reliability Workbook*, O'Reilly, 2018, chapter 9, "Incident Response". <https://sre.google/workbook/incident-response/>
- PagerDuty, "Incident Response" documentation, including "Different Roles". <https://docs.pagerduty.com/ops-guides/incident-response-guide/different-roles>
- FEMA, "IS-100.c: Introduction to the Incident Command System", Emergency Management Institute. <https://training.fema.gov/programs/independent-study/courseoverview.aspx?code=IS-100.c&lang=en>
- Atlassian, Incident Management Handbook. <https://www.atlassian.com/incident-management/handbook>
- Wikipedia, "Incident Command System". <https://en.wikipedia.org/wiki/Incident_Command_System>
- Jesse Robbins, Kripa Krishnan, John Allspaw, and Tom Limoncelli, "Resilience Engineering: Learning to Embrace Failure", ACM Queue, volume 10, issue 9, 2012. <https://queue.acm.org/detail.cfm?id=2371297>
