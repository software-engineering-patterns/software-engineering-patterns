---
title: Smoke Test
slug: smoke-test
category: testing
kind: pattern
summary: Run a small, fast set of checks right after a build or deployment that answers one question, "is this fundamentally working?", before anyone spends more time on it.
aliases:
  - Build Verification Test
  - Deployment Verification Test
  - Confidence Test
tags:
  - deployment
  - continuous-delivery
  - release-engineering
  - verification
related:
  - deployment-pipeline
  - continuous-delivery
  - synthetic-monitoring
  - health-endpoint-monitoring
  - canary-release
  - blue-green-deployment
  - test-pyramid
  - continuous-integration
---

# Smoke Test

## Summary

A smoke test is a short, shallow suite that exercises the most important paths of a freshly built or freshly deployed system and stops everything if they fail. It does not try to find subtle bugs. It tries to find, within a minute or two, the catastrophic ones (the app will not start, the database password is wrong, the login page returns `500`). Passing a smoke test earns the build the right to deeper testing or to real traffic.

## Also known as

Build verification test (BVT), deployment verification test, confidence test, and post-deployment check. "Sanity test" is often used interchangeably, although many testers reserve it for a narrow check of one recently changed area.

## Intent

Detect gross, show-stopping failures as early and cheaply as possible, so that broken builds never reach longer test stages and broken deployments never receive (or keep receiving) user traffic.

## Problem

Your team deploys the order service to production through a [continuous delivery](https://en.wikipedia.org/wiki/Continuous_delivery) pipeline that runs unit tests, then a 40-minute end-to-end suite in staging, then a rolling deployment to production. On Tuesday, a configuration change renames an environment variable. Every test passes, because the test environments set the variable through a different mechanism. The deployment completes, the process starts, and the readiness probe (which only checks that the HTTP server is listening) reports healthy. The service then answers every order request with `500` because it cannot reach the payments database. Customers notice before your monitoring does.

A week earlier, a different failure: a dependency upgrade broke application startup in a way that only showed up after the build was packaged. The 40-minute staging suite ran anyway, and every one of its 600 tests failed with the same connection error. Forty minutes of compute and a confusing wall of red told you what a ten-second check would have told you.

Both problems have the same shape. The system was broken in a basic way, nothing checked the basics in the real environment, and the expensive machinery ran on a build that was never going to work.

## Context and forces

- **Speed matters more than depth.** The check runs on every build or every deployment, often while users wait or a rollout is paused. Minutes count.
- **Environment-specific failures are common.** Configuration, secrets, network policy, certificates, migrations, and feature flags differ by environment, and unit tests cannot see them.
- **Every check you add slows the gate.** A smoke suite that grows into a regression suite loses the reason it exists.
- **Production checks must be safe.** Smoke tests against production cannot place real orders, charge real cards, or pollute analytics.
- **False alarms erode trust.** A flaky smoke test that blocks deployments gets disabled or ignored.
- **The test must speak for the user.** "Process is running" is not the same as "a customer can check out".

## Solution

Choose a handful of checks that, together, prove the system is basically alive and wired up correctly. Run them as an automated, blocking step at two points: right after a build is packaged (before longer test stages), and right after each deployment to each environment (before or as traffic shifts). If any check fails, stop: fail the pipeline, halt the rollout, or roll back.

Good smoke checks share traits:

- **Broad and shallow.** Touch each major component once: the web tier answers, the API authenticates, the database is reachable with the deployed credentials, the queue accepts a message, a critical third-party integration responds.
- **End to end through real entry points.** Call the system the way a user or client does, through the public URL and load balancer, not by poking internal functions.
- **Read-mostly and side-effect-safe.** Prefer reads. Where a write is essential, use a dedicated test tenant or a dry-run flag, and clean up.
- **Fast, with tight timeouts.** The whole suite should finish in seconds to a couple of minutes.
- **Clear output.** A failure names the check, the URL, and what went wrong, so the on-call engineer does not need to dig.

The participants are:

- **Smoke suite**: the checks, versioned with the application.
- **Runner**: a small program in the pipeline that executes the suite against a target environment and returns a pass or fail exit code.
- **Gate**: the pipeline step or deployment controller that blocks promotion or triggers rollback on failure.
- **Target environment**: the newly built artifact or newly deployed instances.

## Structure

```mermaid
flowchart LR
    B[Build and package] --> S1{Build smoke test}
    S1 -->|fail| X1[Stop pipeline]
    S1 -->|pass| T[Full test stages]
    T --> D[Deploy to environment]
    D --> S2{Deployment smoke test}
    S2 -->|fail| X2[Halt rollout or roll back]
    S2 -->|pass| L[Shift traffic, continue]
```

The first gate catches builds that cannot start or are wired wrongly, before slow test stages waste time on them. The second gate catches environment-specific failures: missing secrets, failed migrations, broken network routes. In a [Blue-Green Deployment](../blue-green-deployment/), the second gate runs against the idle environment before the router switches. In a [Canary Release](../canary-release/), it runs against the canary before any real users reach it, and the canary analysis then takes over.

## Example

This runner executes a list of checks against a base URL with per-check timeouts, runs them concurrently, and exits non-zero on any failure. It is meant to be called from a pipeline step right after deployment.

```typescript
interface SmokeCheck {
  name: string;
  run: (ctx: SmokeContext) => Promise<void>; // throw to fail
  timeoutMs?: number;
}

interface SmokeContext {
  baseUrl: string;
  token: string;
  request: (path: string, init?: RequestInit) => Promise<Response>;
}

interface CheckResult { name: string; ok: boolean; ms: number; error?: string }

class SmokeFailure extends Error {}

function expectStatus(response: Response, expected: number, what: string): void {
  if (response.status !== expected) {
    throw new SmokeFailure(`${what}: expected ${expected}, got ${response.status}`);
  }
}

async function runCheck(check: SmokeCheck, ctx: SmokeContext): Promise<CheckResult> {
  const started = performance.now();
  const timeoutMs = check.timeoutMs ?? 5_000;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      check.run(ctx),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new SmokeFailure(`timed out after ${timeoutMs} ms`)), timeoutMs);
      }),
    ]);
    return { name: check.name, ok: true, ms: Math.round(performance.now() - started) };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { name: check.name, ok: false, ms: Math.round(performance.now() - started), error: message };
  } finally {
    clearTimeout(timer);
  }
}

export async function runSmokeSuite(baseUrl: string, token: string, checks: SmokeCheck[]): Promise<boolean> {
  const ctx: SmokeContext = {
    baseUrl,
    token,
    request: (path, init) =>
      fetch(new URL(path, baseUrl), {
        ...init,
        headers: { authorization: `Bearer ${token}`, "x-smoke-test": "true", ...init?.headers },
        signal: AbortSignal.timeout(4_000),
      }),
  };
  const results = await Promise.all(checks.map((check) => runCheck(check, ctx)));
  for (const r of results) {
    console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name.padEnd(36)} ${String(r.ms).padStart(5)} ms${r.error ? `  ${r.error}` : ""}`);
  }
  return results.every((r) => r.ok);
}
```

The checks themselves are specific to the order service. Each touches one critical part of the system through the public entry point. The order check uses a dedicated smoke-test tenant and a dry-run flag so it validates the whole write path without creating a real order.

```typescript
const orderServiceChecks: SmokeCheck[] = [
  {
    name: "storefront home page renders",
    run: async ({ request }) => {
      const response = await request("/");
      expectStatus(response, 200, "GET /");
      if (!(await response.text()).includes('data-app="storefront"')) {
        throw new SmokeFailure("home page did not contain the storefront root element");
      }
    },
  },
  {
    name: "deployed version matches expected",
    run: async ({ request }) => {
      const response = await request("/meta/version");
      expectStatus(response, 200, "GET /meta/version");
      const { commit } = (await response.json()) as { commit: string };
      const expected = process.env.EXPECTED_COMMIT;
      if (expected && commit !== expected) throw new SmokeFailure(`serving ${commit}, expected ${expected}`);
    },
  },
  {
    name: "catalog reads from the database",
    run: async ({ request }) => {
      const response = await request("/api/products?limit=1");
      expectStatus(response, 200, "GET /api/products");
      const body = (await response.json()) as { items: unknown[] };
      if (body.items.length === 0) throw new SmokeFailure("catalog returned no products");
    },
  },
  {
    name: "order placement path validates (dry run)",
    timeoutMs: 8_000,
    run: async ({ request }) => {
      const response = await request("/api/orders?dryRun=true", {
        method: "POST",
        headers: { "content-type": "application/json", "x-tenant": "smoke-test" },
        body: JSON.stringify({ items: [{ sku: "SMOKE-001", quantity: 1 }], paymentMethod: "test-card" }),
      });
      expectStatus(response, 200, "POST /api/orders?dryRun=true");
    },
  },
];

const baseUrl = process.env.SMOKE_BASE_URL ?? "https://orders.staging.example.com";
const token = process.env.SMOKE_TOKEN ?? "";
const passed = await runSmokeSuite(baseUrl, token, orderServiceChecks);
process.exitCode = passed ? 0 : 1;
```

Two details matter. The version check proves that the load balancer is routing to the new build, not to a stale instance, which is a surprisingly common way for a "successful" deployment to be a lie. And the `x-smoke-test` header lets the service exclude these requests from business analytics and rate limits.

## When to use

- After every build, before slow integration or end-to-end stages, to avoid wasting time on builds that cannot even start.
- After every deployment to every environment, including production, as an automated gate on promotion or traffic shifting.
- Before switching traffic in a blue-green deployment or before exposing a canary to users.
- After infrastructure changes (certificate rotation, network policy, database failover) that do not involve a code change but can break the basics.
- When handing a build to a manual testing team, so they do not lose a day to a build that was dead on arrival.

## When to not use

- As a replacement for a real regression suite. A smoke test that passes tells you the system is alive, not that it is correct.
- As your production monitoring. A smoke test runs once per deployment; continuous checks from outside belong to [Synthetic Monitoring](../synthetic-monitoring/).
- As a liveness or readiness probe. Orchestrators call those every few seconds; they must be cheap and must not depend on downstream services the way a smoke test should. See [Health Endpoint Monitoring](../health-endpoint-monitoring/).
- When the only way to exercise a critical path is a write with real-world side effects (shipping, payment, email) and you have no test tenant or dry-run mode. Build that capability first rather than running unsafe smoke tests.
- When the suite has grown past a few minutes. At that point it is a regression suite in disguise: split it.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Catches catastrophic, environment-specific failures in seconds | Shallow by design, so it misses most real bugs |
| Saves the cost of running long test stages on dead builds | Needs test tenants, dry-run flags, or safe endpoints in production |
| Gives a clear, automated go or no-go for rollouts and rollbacks | Flaky checks block deployments and erode trust quickly |
| Verifies real configuration, secrets, and network routes | Constant pressure to add "just one more" check until it is slow |
| Cheap to write and easy to understand | Can create false confidence if teams mistake it for full coverage |

The central tension is breadth against speed. Every check you add makes the gate more informative and slower, and smoke tests only earn their place by being fast enough to run on every deployment without anyone resenting them. Keep the suite to the failures that would make the release pointless (cannot start, cannot reach data, cannot authenticate, cannot take the core action) and push everything else to the [regression testing](https://en.wikipedia.org/wiki/Regression_testing) suite or to monitoring.

## Implementation notes

- **Version the suite with the application.** New critical features bring their own smoke check in the same change.
- **Run against the public entry point.** Going through DNS, TLS, the load balancer, and the gateway is the point; that is where environment-specific breakage lives.
- **Check the version.** Expose the commit or build number and assert on it, so you know the new code is what answered.
- **Use dedicated identities.** A smoke-test user and tenant, with permissions limited to what the checks need, keeps production data clean and limits damage if the token leaks.
- **Retry once, at most.** One retry absorbs a cold-start blip. More retries hide real problems and slow the gate.
- **Wire failures to action.** A failed post-deployment smoke test should halt or reverse the rollout automatically, not merely post a message.
- **Distinguish from sanity tests.** In common usage, a smoke test is broad and shallow across the whole system, while a sanity test is narrow and checks one area after a specific fix. Both are quick; they answer different questions.
- **Reuse the checks.** The same scripted journeys often make good [Synthetic Monitoring](../synthetic-monitoring/) probes. Share the code, but run monitoring on a schedule with its own alerting rather than piggybacking on deployments.
- **Mind the pyramid.** In the [Test Pyramid](../test-pyramid/), smoke tests are a thin slice at the top: few in number, end to end, and deliberately not where you try to get coverage.

## Known uses

- Steve McConnell described the "daily build and smoke test" practice at Microsoft and elsewhere in the 1990s, where each day's build had to pass a smoke test before it was considered usable.
- Jez Humble and David Farley's deployment pipeline includes smoke tests run against every environment after deployment as a standard step.
- Kubernetes Helm supports chart tests (`helm test`), which are commonly used to run post-install smoke checks against a release.
- Spinnaker and Argo Rollouts let a deployment run verification jobs or analysis steps and roll back automatically when they fail.
- Azure Pipelines and GitHub Actions deployment workflows commonly include a post-deployment verification job that gates later environments.

## Related patterns

- [Deployment Pipeline](../deployment-pipeline/): smoke tests are the cheap gates between its stages.
- [Continuous Delivery](../continuous-delivery/): relies on automated post-deployment checks to make frequent releases safe.
- [Continuous Integration](../continuous-integration/): a build smoke test keeps the mainline build trustworthy.
- [Synthetic Monitoring](../synthetic-monitoring/): runs similar scripted checks continuously against production; smoke tests run once per deployment.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): an endpoint the platform polls constantly; a smoke test exercises real user paths once.
- [Canary Release](../canary-release/): a smoke test is the first gate on a canary, before statistical canary analysis.
- [Blue-Green Deployment](../blue-green-deployment/): smoke-test the idle environment before switching traffic to it.
- [Test Pyramid](../test-pyramid/): smoke tests are a small, deliberate part of the top layer.

## References and further reading

- Wikipedia, "Smoke testing (software)". <https://en.wikipedia.org/wiki/Smoke_testing_(software)>
- Steve McConnell, "Daily Build and Smoke Test", *IEEE Software*, vol. 13, no. 4, 1996.
- Steve McConnell, *Rapid Development: Taming Wild Software Schedules*, Microsoft Press, 1996. Includes the daily build and smoke test as a best practice.
- Steve McConnell, *Code Complete*, 2nd edition, Microsoft Press, 2004.
- Jez Humble and David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010.
- Martin Fowler, "Continuous Integration", martinfowler.com. <https://martinfowler.com/articles/continuousIntegration.html>
- Ham Vocke, "The Practical Test Pyramid", martinfowler.com, 2018. <https://martinfowler.com/articles/practical-test-pyramid.html>
- Microsoft, "Health Endpoint Monitoring pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/health-endpoint-monitoring>
- Danilo Sato, "CanaryRelease", martinfowler.com, 2014. <https://martinfowler.com/bliki/CanaryRelease.html>
