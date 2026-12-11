---
title: Chaos Engineering
slug: chaos-engineering
category: testing
kind: pattern
summary: Run careful, controlled experiments that inject real-world failures into a running system to find out whether it actually withstands them, before an outage finds out for you.
aliases:
  - Chaos Testing
  - Resilience Experimentation
tags:
  - resilience
  - production-testing
  - fault-injection
  - site-reliability-engineering
related:
  - game-day
  - service-level-objective
  - circuit-breaker
  - fallback
  - timeout
  - graceful-degradation
  - service-virtualization
  - canary-release
---

# Chaos Engineering

## Summary

Chaos engineering is the discipline of experimenting on a system to build confidence that it can withstand turbulent conditions in production. You define what "normal" looks like in measurable terms, form a hypothesis that normal will continue while some failure happens, inject that failure into a small, controlled slice of the real system, and look for a difference. A difference is a weakness you found on your own schedule instead of at 3 a.m.

## Also known as

Chaos testing, resilience experimentation, and (for the narrower technique of breaking things on purpose) [fault injection](https://en.wikipedia.org/wiki/Fault_injection). Netflix, where the practice was named, popularized individual tools such as Chaos Monkey that are sometimes mistaken for the whole discipline.

## Intent

Surface systemic weaknesses (missing timeouts, untested fallbacks, hidden dependencies, retry storms, capacity cliffs) by observing how the real system behaves under realistic faults, while limiting the impact on users.

## Problem

Your storefront has done everything the resilience literature recommends. The product page calls the recommendations service through a [Circuit Breaker](../circuit-breaker/) with a [Timeout](../timeout/) and a [Fallback](../fallback/) that shows best-sellers instead of personalized picks. The code was reviewed, the unit tests pass, and an integration test with a simulated slow dependency confirms the fallback fires.

Then the recommendations service degrades in production for real. It turns out that the timeout in the code is 800 milliseconds, but a service mesh sidecar retries timed-out calls three times, so each page waits well over three seconds. The breaker never opens because the sidecar masks the failures. The fallback reads best-sellers from a cache that, it turns out, is warmed by the recommendations service itself. Page latency climbs, the web tier's thread pool saturates, and checkout, which shares that pool, goes down with it.

Every individual component behaved as designed. The failure lived in the interactions between them, in configuration outside the code, and in a dependency nobody had drawn on a diagram. No test that ran in isolation could have found it, because the thing that failed was the system as a whole, under real traffic, in the real environment.

## Context and forces

- **Complex systems fail in emergent ways.** In a distributed system, behavior depends on the interplay of services, infrastructure, configuration, and load. Reasoning about components one at a time misses it.
- **Production is different.** Traffic mix, data volume, network topology, sidecars, and autoscaling policies in production rarely match staging.
- **Experiments cost something.** Injecting failure into a live system risks real user impact, and that risk must be bounded.
- **Confidence needs evidence.** "We have a fallback" is a belief; "we cut off recommendations for 5% of traffic and conversion did not move" is evidence.
- **Organizations resist breaking things on purpose.** Without trust, guardrails, and leadership support, experiments get canceled after the first scare.
- **Faults are cheaper to find early.** A weakness found in a planned experiment with engineers watching costs far less than the same weakness found during a peak-traffic incident.

## Solution

Treat resilience as an empirical question and answer it with the [scientific method](https://en.wikipedia.org/wiki/Scientific_method). The Principles of Chaos Engineering describe the loop:

1. **Define steady state** as a measurable output that reflects user experience, such as orders per minute, successful checkout rate, or p99 page latency. Prefer business-level metrics to CPU graphs.
2. **Hypothesize** that steady state will continue in both a control group and an experimental group.
3. **Introduce variables** that reflect real-world events: instance termination, added latency, dropped packets, a dependency returning errors, a region going dark, a clock skew, a full disk.
4. **Try to disprove the hypothesis** by comparing the experimental group with the control group.

The practice adds guardrails that make the loop safe enough to run on real systems:

- **Minimize the blast radius.** Start with a tiny fraction of traffic, one instance, or internal users, and widen only as confidence grows.
- **Define abort conditions up front.** If an error rate or latency limit tied to your [Service Level Objective](../service-level-objective/) is crossed, stop injecting immediately and automatically.
- **Run in production, eventually.** Start in staging to shake out obvious problems, but recognize that the most valuable findings come from the real environment.
- **Automate and repeat.** A one-off experiment goes stale as the system changes. Continuous experiments catch regressions in resilience the way tests catch regressions in behavior.

The participants are:

- **Experiment definition**: hypothesis, steady-state metric, fault, target scope, duration, and abort conditions.
- **Fault injector**: the mechanism that causes the failure, at the infrastructure level (terminate instances, add network latency) or the application level (a request-scoped hook that delays or fails calls).
- **Steady-state probe**: queries metrics for the control and experimental groups.
- **Experiment controller**: starts the fault, watches the probe, aborts on breach, stops the fault at the end, and records the result.
- **Humans**: the team that designs the experiment, watches it, and turns findings into fixes.

## Structure

```mermaid
sequenceDiagram
    participant C as Experiment controller
    participant M as Metrics
    participant F as Fault injector
    participant S as Production system
    C->>M: Measure steady state (control and experiment groups)
    C->>F: Enable fault for experiment group only
    F->>S: Inject latency or errors in a small slice
    loop Every few seconds until duration ends
        C->>M: Compare experiment group to control
        alt Abort condition breached
            C->>F: Disable fault immediately
        end
    end
    C->>F: Disable fault
    C->>C: Record result, confirm or refute hypothesis
```

The controller never trusts a single snapshot. It compares the experimental group with a control group drawn from the same traffic at the same time, so that a normal daily dip is not mistaken for an effect of the fault. The fault is always reversible and always scoped, and the abort path is tested before the experiment runs.

## Example

Infrastructure-level faults (terminating instances, adding network latency) are usually injected by platform tools and described in configuration. The application-side piece shown here is a request-scoped fault hook, which lets you target a precise cohort of traffic, plus a small controller that runs one experiment with automatic abort.

```typescript
export type Fault =
  | { kind: "latency"; dependency: string; delayMs: number }
  | { kind: "error"; dependency: string; status: number };

export interface ActiveExperiment {
  id: string;
  fault: Fault;
  cohortPercent: number; // share of requests in the experiment group
  endsAt: number;
}

// Shared registry, updated by the controller (for example through a config service).
export const faultRegistry = { active: undefined as ActiveExperiment | undefined };

function inCohort(requestId: string, percent: number): boolean {
  let hash = 0;
  for (const ch of requestId) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return hash % 10_000 < percent * 100;
}

export class FaultInjectedError extends Error {
  constructor(public readonly status: number, dependency: string) {
    super(`chaos experiment: injected ${status} for ${dependency}`);
  }
}

// Wraps every outbound call to a named dependency.
export async function withFaults<T>(dependency: string, requestId: string, call: () => Promise<T>): Promise<T> {
  const exp = faultRegistry.active;
  if (exp && exp.fault.dependency === dependency && Date.now() < exp.endsAt && inCohort(requestId, exp.cohortPercent)) {
    const { fault } = exp;
    if (fault.kind === "error") throw new FaultInjectedError(fault.status, dependency);
    const delayMs = fault.delayMs;
    await new Promise((r) => setTimeout(r, delayMs));
  }
  return call();
}
```

The product page uses the hook around its real call. Nothing else changes, so the experiment exercises the same timeout, breaker, and fallback as production does.

```typescript
interface Product { sku: string; name: string }

async function recommendationsFor(customerId: string, requestId: string): Promise<Product[]> {
  try {
    return await withFaults("recommendations", requestId, async () => {
      const res = await fetch(`https://recs.internal.example.com/v1/customers/${customerId}/picks`, {
        signal: AbortSignal.timeout(800),
      });
      if (!res.ok) throw new Error(`recommendations returned ${res.status}`);
      return (await res.json()) as Product[];
    });
  } catch {
    return bestSellersFromLocalCache(); // fallback that must not depend on recommendations
  }
}

declare function bestSellersFromLocalCache(): Product[];
```

The controller turns the hypothesis into code: compare checkout success between cohorts, abort when the experimental group falls more than an agreed margin below control.

```typescript
interface CohortMetrics { checkoutSuccessRate: number; p99LatencyMs: number; requests: number }

interface MetricsProbe {
  sample(experimentId: string, windowSeconds: number): Promise<{ control: CohortMetrics; experiment: CohortMetrics }>;
}

interface ExperimentPlan {
  id: string;
  hypothesis: string;
  fault: Fault;
  cohortPercent: number;
  durationMs: number;
  maxSuccessRateDrop: number; // abort if experiment is this far below control, for example 0.01
  maxP99LatencyMs: number;
  minRequests: number;        // do not judge on too little traffic
}

type Outcome = "hypothesis-held" | "hypothesis-refuted" | "aborted";

export async function runExperiment(plan: ExperimentPlan, probe: MetricsProbe, log = console.log): Promise<Outcome> {
  const endsAt = Date.now() + plan.durationMs;
  faultRegistry.active = { id: plan.id, fault: plan.fault, cohortPercent: plan.cohortPercent, endsAt };
  log(`[${plan.id}] started: ${plan.hypothesis}`);
  let worstDrop = 0;
  try {
    while (Date.now() < endsAt) {
      await new Promise((r) => setTimeout(r, 10_000));
      const { control, experiment } = await probe.sample(plan.id, 60);
      if (experiment.requests < plan.minRequests) continue;
      const drop = control.checkoutSuccessRate - experiment.checkoutSuccessRate;
      worstDrop = Math.max(worstDrop, drop);
      log(`[${plan.id}] drop=${drop.toFixed(4)} p99=${experiment.p99LatencyMs}ms`);
      // Abort early on a clear breach; a smaller drop just refutes the hypothesis.
      if (drop > plan.maxSuccessRateDrop * 2 || experiment.p99LatencyMs > plan.maxP99LatencyMs) {
        log(`[${plan.id}] abort condition breached, stopping`);
        return "aborted";
      }
    }
    return worstDrop > plan.maxSuccessRateDrop ? "hypothesis-refuted" : "hypothesis-held";
  } finally {
    faultRegistry.active = undefined; // always remove the fault, whatever happened
    log(`[${plan.id}] fault removed`);
  }
}

const outcome = await runExperiment(
  {
    id: "recs-latency-2026-12",
    hypothesis: "Checkout success is unaffected when recommendations add 3 s of latency for 2% of requests",
    fault: { kind: "latency", dependency: "recommendations", delayMs: 3_000 },
    cohortPercent: 2,
    durationMs: 15 * 60_000,
    maxSuccessRateDrop: 0.005,
    maxP99LatencyMs: 2_500,
    minRequests: 500,
  },
  prometheusProbe,
);
console.log(outcome);

declare const prometheusProbe: MetricsProbe;
```

Run against the storefront in the Problem section, this experiment would abort within a minute: the experimental cohort's p99 latency jumps far past 2.5 seconds because the sidecar retries multiply the delay. That is a successful experiment. It found the weakness while affecting 2% of traffic for under a minute, and it tells you exactly what to fix: align the mesh retry policy with the application timeout, and give the fallback a cache that does not depend on the service it replaces.

## When to use

- Your system is distributed enough that failures emerge from interactions you cannot reason about component by component.
- You have built resilience mechanisms (timeouts, breakers, fallbacks, failover, autoscaling) and want evidence that they work in the real environment.
- You have good observability: metrics that reflect user experience, broken down so you can compare cohorts in near real time.
- You have an incident history that shows the same classes of failure recurring, and you want to find the next one before it finds you.
- You are preparing for a known stress event (a sales peak, a region migration) and want to rehearse the failure modes you fear.
- Your organization already practices [Game Day](../game-day/) exercises and wants to make the learning continuous and automated.

## When to not use

- When you already know the system will fall over. Fix the known weakness first; an experiment that confirms what everyone expects teaches nothing and hurts users.
- When you cannot measure steady state. Without user-facing metrics and cohort comparison, you are breaking things without learning anything.
- When you have no fast, tested way to stop the fault. A fault you cannot remove in seconds is an incident, not an experiment.
- For a small monolith with a handful of dependencies, where ordinary integration tests with [Service Virtualization](../service-virtualization/) cover the failure modes that matter.
- In safety-critical or heavily regulated production environments where any induced degradation is unacceptable, unless the experiment design and approvals account for that explicitly.
- When the team or organization does not support it. A first experiment that surprises another team's on-call engineer can end the program.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Finds systemic weaknesses that component tests cannot | Deliberately risks real user impact, however bounded |
| Produces evidence instead of assumptions about resilience | Requires mature observability and cohort-level metrics |
| Exercises fallbacks and failover paths that otherwise only run in incidents | Needs tooling, guardrails, and engineering time to design good experiments |
| Builds team familiarity with failure, improving incident response | Can create organizational friction and fear if introduced carelessly |
| Continuous experiments catch resilience regressions | A held hypothesis proves only that this fault, at this scale, today, was survivable |

The central tension is learning against risk. The most valuable experiments run in production, at realistic scale, with realistic faults, which is exactly where they can hurt the most. Chaos engineering resolves the tension with small blast radii, automated abort conditions, control-group comparison, and gradual widening, so that you buy a large amount of learning for a small, explicit, and agreed amount of risk. If you cannot make the risk small and explicit, do not run the experiment yet.

## Implementation notes

- **Start with known incidents.** Reproduce a fault class that has hurt you before, confirm the fix holds, then move to faults you have not seen.
- **Announce experiments.** Publish what runs, where, and when, and annotate dashboards. On-call engineers should never mistake an experiment for an incident, or the reverse.
- **Test the abort path first.** Trigger the abort condition deliberately in staging and measure how long the fault takes to disappear.
- **Prefer cohort targeting to whole hosts** when you need fine control. Request-level injection, keyed by a stable request or user identifier, gives precise blast radii and clean control groups.
- **Respect the error budget.** Tie abort thresholds to your [Service Level Objective](../service-level-objective/) and pause experiments when the error budget is nearly spent.
- **Keep fault code out of the hot path when inactive.** The hook should be a cheap check that does nothing unless an experiment is active, and it should be impossible to activate from outside your control plane.
- **Distinguish the neighbors.** A [Game Day](../game-day/) is a scheduled, people-centered exercise that often uses chaos tooling; chaos engineering is the ongoing, hypothesis-driven practice. [Service Virtualization](../service-virtualization/) injects faults into a dependency simulation in a test environment, which is cheaper and safer but cannot reveal production-only interactions. Load testing asks how much traffic the system can take; chaos engineering asks what happens when parts of it break.
- **Feed findings into the backlog.** An experiment that refutes its hypothesis is only valuable if someone fixes the weakness and reruns the experiment to confirm.

## Known uses

- Netflix created Chaos Monkey, which randomly terminates production instances, and later built the Simian Army and the Chaos Automation Platform (ChAP) for targeted, cohort-based experiments.
- Amazon Web Services offers AWS Fault Injection Service for running controlled experiments against AWS resources.
- Microsoft offers Azure Chaos Studio for fault experiments against Azure resources and virtual machines.
- Gremlin provides a commercial chaos engineering platform; Chaos Mesh and LitmusChaos are open-source Cloud Native Computing Foundation projects for Kubernetes.
- Google's Disaster Recovery Testing (DiRT) program runs large-scale failure exercises across the company.

## Related patterns

- [Game Day](../game-day/): a planned team exercise of failure response; chaos engineering is the continuous, experimental practice behind it.
- [Service Level Objective](../service-level-objective/): defines the steady state and the abort thresholds.
- [Circuit Breaker](../circuit-breaker/): a common subject of experiments; chaos verifies that it trips when it should.
- [Fallback](../fallback/): experiments check that fallbacks really work and do not share the failing dependency.
- [Timeout](../timeout/): latency injection is the most direct test of timeout configuration across layers.
- [Graceful Degradation](../graceful-degradation/): the behavior a well-designed system shows under the faults chaos engineering injects.
- [Service Virtualization](../service-virtualization/): injects faults into simulated dependencies in tests, a cheaper and safer complement.
- [Canary Release](../canary-release/): shares the idea of exposing a small cohort to change and comparing it with a control group.

## References and further reading

- Ali Basiri, Niosha Behnam, Ruud de Rooij, Lorin Hochstein, Luke Kosewski, Justin Reynolds, and Casey Rosenthal, "Chaos Engineering", *IEEE Software*, vol. 33, no. 3, 2016.
- "Principles of Chaos Engineering". <https://principlesofchaos.org/>
- Casey Rosenthal and Nora Jones, *Chaos Engineering: System Resiliency in Practice*, O'Reilly, 2020.
- Jesse Robbins, Kripa Krishnan, John Allspaw, and Tom Limoncelli, "Resilience Engineering: Learning to Embrace Failure", *ACM Queue*, vol. 10, no. 9, 2012.
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Netflix, Chaos Monkey documentation. <https://netflix.github.io/chaosmonkey/>
- Microsoft, "What is Azure Chaos Studio?", Microsoft Learn. <https://learn.microsoft.com/en-us/azure/chaos-studio/chaos-studio-overview>
- Wikipedia, "Chaos engineering". <https://en.wikipedia.org/wiki/Chaos_engineering>
