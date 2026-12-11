---
title: Blue-Green Deployment
slug: blue-green-deployment
category: devops
kind: pattern
summary: Run two identical production environments, deploy the new version to the idle one, and switch all traffic to it at once, keeping the old one ready for instant rollback.
aliases:
  - Blue/Green Release
  - Red-Black Deployment
tags:
  - deployment
  - release-engineering
  - zero-downtime
  - rollback
related:
  - canary-release
  - rolling-deployment
  - feature-toggle
  - continuous-delivery
  - immutable-infrastructure
  - health-endpoint-monitoring
  - dark-launch
  - deployment-pipeline
---

# Blue-Green Deployment

## Summary

Blue-green deployment keeps two production environments that are as identical as you can make them. One (say blue) serves all live traffic while the other (green) receives the new release, gets tested in place, and then takes over all traffic in a single router switch. If anything goes wrong, you switch back, and the old version is still there, warm and untouched.

## Also known as

Blue/Green Release. Netflix popularized the name "red/black" for the same idea in its Spinnaker tooling; some teams also say "A/B environments", which is easy to confuse with [A/B Testing](../a-b-testing/) and best avoided.

## Intent

Make the moment of release a cheap, fast, reversible routing change instead of a slow, in-place upgrade, so that you get near-zero [downtime](https://en.wikipedia.org/wiki/Downtime) and a rollback that takes seconds rather than a redeploy.

## Problem

Picture an online grocery service that deploys on Tuesday nights. The deploy script stops the order service on each server, copies new files, runs a [schema migration](https://en.wikipedia.org/wiki/Schema_migration), and starts the service again. For ten minutes customers see errors. Then one Tuesday the new build has a bug in the checkout total that only shows up with real carts. The team decides to roll back, which means running the same slow procedure in reverse: stop, copy old files, start. The rollback takes another fifteen minutes, during which half the servers run one version and half the other, and nobody is quite sure which.

Two things hurt here. The release itself causes an outage, and the release cannot be undone quickly. Both come from the same root: the new version is installed on top of the old one, in the place where customers are being served. There is never a moment where the new version is fully running and verified before customers depend on it, and never a moment after the switch where the old version is still intact.

## Context and forces

- **Users expect the service to stay up.** Maintenance windows at 2 a.m. are increasingly unacceptable for global products.
- **Rollback speed matters more than rollback elegance.** When the checkout is broken, every minute costs money. "Redeploy the previous version" is too slow.
- **Production is the only real test.** Staging never quite matches production configuration, data, or network, so you want to test the new build in the real environment before customers hit it.
- **Infrastructure costs money.** Two full production environments roughly double the compute bill during a release, or permanently if you keep both running.
- **State does not duplicate easily.** Stateless application servers are easy to clone. Databases, caches, queues, and user sessions are shared by both environments and must work with both versions at once.
- **Mixed versions are confusing.** An in-place upgrade leaves a period where some servers run the old code and some the new; many teams prefer a single, atomic cutover.

## Solution

Provision two complete environments for the stateless part of the system: application servers, workers, and their configuration. Put a router in front of them: a [load balancer](https://en.wikipedia.org/wiki/Load_balancing_(computing)), a [reverse proxy](https://en.wikipedia.org/wiki/Reverse_proxy), a DNS record, or a service mesh route. At any moment exactly one environment is live.

A release goes like this:

1. Deploy the new version to the idle environment (green). No customer traffic reaches it.
2. Warm it up and verify it: health checks, smoke tests, perhaps internal users routed to it by a header.
3. Switch the router so all new traffic goes to green. Blue stops receiving new requests and finishes the ones in flight.
4. Watch the metrics. If something is wrong, switch the router back to blue.
5. Once you are confident, blue becomes the idle environment and the target of the next release.

The participants are:

- **Two environments**: interchangeable stacks, built from the same images and configuration, differing only in version.
- **Router**: the single switch that decides which environment is live.
- **Cutover controller**: the automation (usually a [Deployment Pipeline](../deployment-pipeline/) stage) that verifies the idle environment and flips the router.
- **Shared state**: databases and other stores that both environments use, kept compatible with both versions.

The key difference from a [Rolling Deployment](../rolling-deployment/) is that the new version is complete and verified before any customer sees it, and the switch is all at once. The key difference from a [Canary Release](../canary-release/) is that blue-green moves 100 percent of traffic in one step; a canary moves a small slice first and watches. Many teams combine them: deploy to green, send 5 percent there, then flip the rest.

## Structure

```mermaid
flowchart LR
    Users[Users] --> Router{Router}
    Router -- live --> Blue[Blue environment v1]
    Router -. idle .-> Green[Green environment v2]
    Pipeline[Cutover controller] -- deploy and verify --> Green
    Pipeline -- flip --> Router
    Blue --> DB[(Shared database)]
    Green --> DB
```

Users always talk to the router. The cutover controller deploys v2 to green while blue serves traffic, verifies green directly (bypassing the router or using a private route), then flips the router. Both environments read and write the same database, which is why schema changes must be compatible with both versions. After the flip, blue is idle and becomes the rollback target and later the next release target.

## Example

The application side needs two things: a readiness endpoint that reports its version and refuses traffic until it is warm, and graceful shutdown so in-flight requests finish when the router moves away. The cutover controller is a small TypeScript program that a pipeline runs.

```typescript
import { createServer } from "node:http";

const version = process.env.APP_VERSION ?? "unknown";
const color = process.env.ENV_COLOR ?? "unknown"; // "blue" or "green"
let ready = false;
let draining = false;

async function warmUp(): Promise<void> {
  await loadPriceCatalogIntoCache(); // avoid cold-cache latency right after cutover
  await openDatabasePool();
  ready = true;
}

const server = createServer((req, res) => {
  if (req.url === "/healthz/ready") {
    const ok = ready && !draining;
    res.writeHead(ok ? 200 : 503, { "content-type": "application/json" });
    res.end(JSON.stringify({ version, color, ready: ok }));
    return;
  }
  handleOrderRequest(req, res);
});

process.on("SIGTERM", () => {
  draining = true; // router health checks now fail, so no new requests arrive
  server.close(() => process.exit(0)); // in-flight requests finish first
  setTimeout(() => process.exit(1), 30_000).unref();
});

server.listen(8080, () => void warmUp());

declare function loadPriceCatalogIntoCache(): Promise<void>;
declare function openDatabasePool(): Promise<void>;
declare function handleOrderRequest(req: unknown, res: unknown): void;
```

The controller verifies the idle environment, flips the router, watches the error rate for a few minutes, and flips back automatically if it climbs.

```typescript
type Color = "blue" | "green";

interface Router {
  liveColor(): Promise<Color>;
  pointTo(color: Color): Promise<void>; // for example, swap a load balancer target group
}

interface Metrics {
  errorRate(color: Color, windowSeconds: number): Promise<number>; // 0..1
}

interface CutoverOptions {
  expectedVersion: string;
  baseUrl: Record<Color, string>; // private URLs that bypass the router
  smokeTests: Array<(baseUrl: string) => Promise<void>>;
  maxErrorRate: number;
  watchMinutes: number;
}

const other = (c: Color): Color => (c === "blue" ? "green" : "blue");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function blueGreenCutover(router: Router, metrics: Metrics, opts: CutoverOptions): Promise<Color> {
  const live = await router.liveColor();
  const idle = other(live);
  const idleUrl = opts.baseUrl[idle];

  const health = await fetch(`${idleUrl}/healthz/ready`, { signal: AbortSignal.timeout(5_000) });
  const body = (await health.json()) as { version: string; ready: boolean };
  if (!health.ok || !body.ready || body.version !== opts.expectedVersion) {
    throw new Error(`${idle} is not ready with ${opts.expectedVersion} (reports ${body.version})`);
  }
  for (const test of opts.smokeTests) await test(idleUrl);

  await router.pointTo(idle);
  console.info(`cutover: ${live} -> ${idle} (${opts.expectedVersion})`);

  for (let minute = 0; minute < opts.watchMinutes; minute++) {
    await sleep(60_000);
    const rate = await metrics.errorRate(idle, 60);
    if (rate > opts.maxErrorRate) {
      await router.pointTo(live); // the old version is still running, so this is instant
      throw new Error(`rolled back to ${live}: error rate ${(rate * 100).toFixed(2)}%`);
    }
  }
  return idle;
}

// Usage in a pipeline step
const smokeTests = [
  async (url: string) => {
    const res = await fetch(`${url}/api/catalog/items?limit=1`);
    if (!res.ok) throw new Error(`catalog smoke test failed: ${res.status}`);
  },
  async (url: string) => {
    const res = await fetch(`${url}/api/carts/quote`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-synthetic": "true" },
      body: JSON.stringify({ items: [{ sku: "APPLE-1KG", quantity: 2 }] }),
    });
    if (!res.ok) throw new Error(`quote smoke test failed: ${res.status}`);
  },
];

declare const loadBalancerRouter: Router;
declare const prometheusMetrics: Metrics;

await blueGreenCutover(loadBalancerRouter, prometheusMetrics, {
  expectedVersion: "2026.12.11-3",
  baseUrl: { blue: "http://orders-blue.internal", green: "http://orders-green.internal" },
  smokeTests,
  maxErrorRate: 0.01,
  watchMinutes: 10,
});
```

The infrastructure behind `Router` varies. On a cloud load balancer it is usually a listener rule that swaps target groups. In Kubernetes it can be a Service whose label selector changes from `color: blue` to `color: green`. With DNS it is a record change, which is the slowest option because clients and resolvers cache answers for the record's time to live.

## When to use

- You need releases with near-zero downtime and a rollback measured in seconds.
- Your application tier is stateless, or its state lives in shared stores that can serve two versions at once.
- You want to run smoke tests against the real production environment before customers arrive.
- You prefer an all-at-once switch to a period of mixed versions, for example because two versions disagree on a protocol detail you cannot make compatible.
- You can afford (or temporarily rent) a second copy of the application tier.

## When to not use

- When a schema or data change cannot be made backward compatible. Both environments share the database, so the old version must keep working after the migration, or rollback is a fiction.
- When the system is mostly stateful: large in-memory state, sticky long-lived connections, or local disks that cannot be cloned quickly.
- When doubling capacity is unaffordable and there is no elastic capacity to borrow. A [Rolling Deployment](../rolling-deployment/) upgrades in place with little spare capacity.
- When you need to limit the blast radius of a bad release to a small share of users. Blue-green exposes everyone at once; use a [Canary Release](../canary-release/).
- When the risk is in a feature, not in the binary. Turning a feature on and off is the job of a [Feature Toggle](../feature-toggle/), with no environment switch at all.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Near-zero downtime cutover | Up to twice the infrastructure during releases |
| Rollback is a router flip, not a redeploy | Database and other shared state must support both versions |
| New version is verified in production before users arrive | Every user hits a bad release at once if verification misses it |
| No period of mixed versions serving users | Long-lived connections and sessions must be drained or migrated |
| Simple mental model: one switch, two states | Idle environment can drift from live if not rebuilt each time |

The central tension is between the speed of rollback and the scope of exposure. Blue-green gives you the fastest possible undo, but the switch exposes all users to the new version simultaneously, so a defect that smoke tests miss hits everyone until someone notices. The answer is usually to shorten the time to notice: automated metric watching after the flip, as in the example, and in higher-risk systems a brief canary phase on green before the full switch.

## Implementation notes

- **Treat the database separately.** Use the expand-and-contract approach that Danilo Sato calls [parallel change](https://martinfowler.com/bliki/ParallelChange.html): add new columns and tables first, deploy code that works with both shapes, flip, and remove old structures only in a later release once rollback is no longer needed.
- **Drain connections.** After the flip, the old environment should fail its readiness check, stop accepting new connections, and finish in-flight work. WebSockets and long polls need an explicit reconnect strategy.
- **Do not let the idle environment rot.** Rebuild it from the same images for each release (see [Immutable Infrastructure](../immutable-infrastructure/)). An environment that sat idle for a month with manual tweaks is not a safe rollback target.
- **Keep sessions outside the environments.** Store sessions in a shared store or signed tokens; otherwise the flip logs everyone out.
- **Watch for background workers.** Queue consumers in both environments will happily process the same queue. Either stop the idle environment's workers until the flip, or make sure both versions handle messages the same way.
- **Avoid DNS for the switch when you can.** Clients that ignore the time to live keep hitting the old environment for minutes or hours.
- **Test the rollback path.** Flip back and forth in a staging rehearsal; a rollback that has never been exercised fails exactly when you need it.

## Known uses

- AWS publishes a whitepaper on blue/green deployments, and AWS CodeDeploy and Elastic Beanstalk support blue/green deployment types.
- Azure App Service deployment slots let you deploy to a staging slot and swap it with production.
- Spinnaker's "red/black" deployment strategy implements the pattern for cloud server groups.
- Argo Rollouts provides a blue-green strategy for Kubernetes with preview and active Services.
- Cloud Foundry documentation describes blue-green deployment using route mapping between two applications.

## Related patterns

- [Canary Release](../canary-release/): moves a small share of traffic first instead of all at once; often combined with blue-green.
- [Rolling Deployment](../rolling-deployment/): replaces instances in place, batch by batch, with less spare capacity and slower rollback.
- [Feature Toggle](../feature-toggle/): separates releasing a feature from deploying code; blue-green separates deploying code from exposing it.
- [Dark Launch](../dark-launch/): exercises new code paths in production without users seeing results.
- [Immutable Infrastructure](../immutable-infrastructure/): makes each environment a fresh, reproducible build, which keeps blue and green truly identical.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): supplies the readiness signal the cutover depends on.
- [Continuous Delivery](../continuous-delivery/): the practice in which blue-green was described as a core release technique.
- [Deployment Pipeline](../deployment-pipeline/): hosts the cutover and rollback automation.

## References and further reading

- Jez Humble and David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. Its discussion of deploying and releasing applications introduced the pattern to a wide audience. <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Martin Fowler, "BlueGreenDeployment", martinfowler.com, 2010. <https://martinfowler.com/bliki/BlueGreenDeployment.html>
- Danilo Sato, "ParallelChange", martinfowler.com, 2014. <https://martinfowler.com/bliki/ParallelChange.html>
- Amazon Web Services, "Blue/Green Deployments on AWS", AWS whitepaper. <https://docs.aws.amazon.com/whitepapers/latest/blue-green-deployments/welcome.html>
- Microsoft, "Set up staging environments in Azure App Service". <https://learn.microsoft.com/en-us/azure/app-service/deploy-staging-slots>
- Argo Rollouts documentation. <https://argo-rollouts.readthedocs.io/en/stable/>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018. Discusses zero-downtime deployment and schema compatibility. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Wikipedia, "Blue–green deployment". <https://en.wikipedia.org/wiki/Blue-green_deployment>
