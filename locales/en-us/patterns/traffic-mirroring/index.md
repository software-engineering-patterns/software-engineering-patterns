---
title: Traffic Mirroring
slug: traffic-mirroring
category: devops
kind: pattern
summary: Copy live production requests to a new version of a service, discard its responses, and compare its behavior with the current version so you can test it on real traffic without users ever seeing it.
aliases:
  - Traffic Shadowing
  - Shadow Traffic
  - Request Mirroring
tags:
  - deployment
  - testing-in-production
  - service-mesh
  - risk-reduction
related:
  - dark-launch
  - canary-release
  - blue-green-deployment
  - service-mesh
  - sidecar
  - idempotency-key
  - feature-toggle
  - gateway-routing
---

# Traffic Mirroring

## Summary

Traffic mirroring places a copy of each live request (or a sample of them) onto a second, "shadow" deployment of a service. The primary deployment answers the user as usual; the shadow's answers are thrown away or only compared. You get to watch a new version handle real production traffic, at real volume, with zero user exposure.

## Also known as

Traffic Shadowing, Shadow Traffic, Request Mirroring. The idea mirrors [port mirroring](https://en.wikipedia.org/wiki/Port_mirroring) in networking, where a switch copies packets to a monitoring port, applied one layer up to application requests.

## Intent

Test a new version of a service against the full variety and volume of real production requests, before any user depends on its responses, by duplicating traffic at the infrastructure layer and comparing results out of band.

## Problem

A logistics company is rewriting its shipping-rate service. The old service is a ten-year-old monolith module with hundreds of carrier-specific rules, many undocumented. The new service has thorough unit tests, but the team knows that the tests encode their understanding of the rules, not the rules themselves. The only full specification of correct behavior is the old service's output on real requests.

A [Canary Release](../canary-release/) would let 1 percent of customers see the new rates, and some of them would be wrong, which means mispriced shipments and angry account managers. A [Dark Launch](../dark-launch/) would require modifying the old monolith to call the new service, which the team is trying not to touch. What they want is to replay every real rate request against the new service, compare its answer to the old one, and fix discrepancies until the two agree, all without changing what customers see or editing the legacy code.

## Context and forces

- **Real traffic is the ground truth.** Production requests contain combinations no one thought to test.
- **Users must be untouched.** Wrong answers from the new version must never reach a customer.
- **Writes are the hard part.** Duplicating a read is harmless. Duplicating "create shipment" or "charge card" can create double shipments and double charges.
- **Mirroring costs capacity.** The shadow needs enough resources to handle the mirrored share, and the proxy needs headroom to duplicate requests.
- **The primary path must not slow down.** The mirror must be asynchronous; a slow shadow must never delay the real response.
- **Comparison is noisy.** Timestamps, generated IDs, and nondeterministic ordering differ on every call, even between two copies of the same version.
- **Privacy rules still apply.** Mirrored requests carry real user data into a new component, sometimes a new environment.

## Solution

Configure a proxy in front of the service (a [Service Mesh](../service-mesh/) sidecar, an API gateway, or a reverse proxy) to send each request to the primary as usual and, asynchronously, a copy to the shadow deployment. The proxy returns only the primary's response. Mark mirrored requests (Istio and Envoy append `-shadow` to the Host header; you can add your own header too) so the shadow can recognize them and suppress side effects. To learn whether the shadow is correct, not only healthy, capture both responses and compare them, ignoring fields known to differ.

The participants are:

- **Mirroring proxy**: duplicates requests, sends copies fire-and-forget, never waits for the shadow.
- **Primary**: the current version, whose responses go to users.
- **Shadow**: the candidate version, receiving copies.
- **Side-effect guard**: code in the shadow that turns writes and outbound calls into no-ops, or routes them to isolated test stores, when a request is mirrored.
- **Comparator** (optional): collects primary and shadow responses for the same request and reports differences. Twitter's Diffy adds a second instance of the primary to learn which fields are noisy even between identical versions, and filters those out.

How it differs from its neighbors:

- **[Dark Launch](../dark-launch/)** runs new code from inside the application, which chooses what to call. Mirroring happens at the network layer, needs no application change in the caller, and duplicates whole requests to a whole separate deployment.
- **[Canary Release](../canary-release/)** sends real users to the new version and returns its responses. Mirroring never returns the shadow's responses, so it can detect only what you measure, but it cannot hurt users with a wrong answer.
- **[Blue-Green Deployment](../blue-green-deployment/)** concerns switching which version is live. Mirroring is a way to verify the idle environment with real traffic before the switch.

## Structure

```mermaid
flowchart LR
    Client[Client] --> Proxy{Mirroring proxy}
    Proxy -- request --> Primary[Primary v1]
    Primary -- response --> Proxy
    Proxy -- response --> Client
    Proxy -. copy, fire and forget .-> Shadow[Shadow v2]
    Shadow -. response discarded .-> Comparator[Comparator]
    Primary -. response copy .-> Comparator
    Shadow --> Guard[Side-effect guard]
```

The client sees only the primary. The proxy sends a copy of the request to the shadow without waiting. The shadow processes it with its side-effect guard active, so it computes the same answer it would give a user but writes nothing real. The comparator, if present, receives both responses keyed by a request identifier and reports differences.

## Example

In most systems the mirroring itself is infrastructure configuration. For example, an Istio VirtualService routes 100 percent of `rates` traffic to `v1`, with a `mirror` pointing at `v2` and a `mirrorPercentage` of 10. The application side still has two jobs: the shadow must suppress side effects, and something must compare results. The first block shows a guard in the new rate service.

```typescript
import { AsyncLocalStorage } from "node:async_hooks";

interface RequestContext { requestId: string; shadow: boolean }
const context = new AsyncLocalStorage<RequestContext>();

export function isShadowRequest(headers: Record<string, string | undefined>): boolean {
  // Istio and Envoy append "-shadow" to the host; we also set an explicit header at the gateway.
  return headers["x-shadow-request"] === "true" || (headers.host ?? "").endsWith("-shadow");
}

export function withRequestContext<T>(headers: Record<string, string | undefined>, fn: () => Promise<T>): Promise<T> {
  const requestId = headers["x-request-id"] ?? crypto.randomUUID();
  return context.run({ requestId, shadow: isShadowRequest(headers) }, fn);
}

interface QuoteRepository { save(quote: RateQuote): Promise<void> }
interface RateQuote { requestId: string; carrier: string; service: string; amountCents: number; currency: string }

/** Wraps any repository so shadow requests never write to the real store. */
export class ShadowSafeQuoteRepository implements QuoteRepository {
  constructor(private readonly real: QuoteRepository, private readonly shadowSink: QuoteRepository) {}

  async save(quote: RateQuote): Promise<void> {
    const ctx = context.getStore();
    return ctx?.shadow ? this.shadowSink.save(quote) : this.real.save(quote);
  }
}
```

The second block is a lightweight comparator. Both versions publish their responses for each request ID to a comparison topic; the comparator pairs them up, normalizes noisy fields, and counts mismatches by field so you can fix the biggest categories first.

```typescript
interface CapturedResponse {
  requestId: string;
  role: "primary" | "shadow";
  status: number;
  body: unknown;
}

type Diff = { path: string; primary: unknown; shadow: unknown };

const NOISY_FIELDS = new Set(["quoteId", "generatedAt", "traceId"]);

export function diff(a: unknown, b: unknown, path = "$"): Diff[] {
  if (Object.is(a, b)) return [];
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) {
    return [{ path, primary: a, shadow: b }];
  }
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const out: Diff[] = [];
  for (const key of keys) {
    if (NOISY_FIELDS.has(key)) continue;
    out.push(...diff((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], `${path}.${key}`));
  }
  return out;
}

export class ShadowComparator {
  private readonly pending = new Map<string, CapturedResponse>();
  readonly mismatchesByPath = new Map<string, number>();
  compared = 0;
  matched = 0;

  constructor(private readonly onMismatch: (requestId: string, diffs: Diff[]) => void) {}

  accept(response: CapturedResponse): void {
    const other = this.pending.get(response.requestId);
    if (!other) {
      this.pending.set(response.requestId, response);
      return;
    }
    this.pending.delete(response.requestId);
    const primary = response.role === "primary" ? response : other;
    const shadow = response.role === "shadow" ? response : other;

    this.compared++;
    const diffs = primary.status === shadow.status
      ? diff(primary.body, shadow.body)
      : [{ path: "$status", primary: primary.status, shadow: shadow.status }];
    if (diffs.length === 0) {
      this.matched++;
      return;
    }
    for (const d of diffs) this.mismatchesByPath.set(d.path, (this.mismatchesByPath.get(d.path) ?? 0) + 1);
    this.onMismatch(primary.requestId, diffs);
  }

  matchRate(): number {
    return this.compared === 0 ? 1 : this.matched / this.compared;
  }
}

// Usage: consume captured responses from a queue and report daily.
const comparator = new ShadowComparator((id, diffs) =>
  console.warn(`rate mismatch ${id}`, diffs.slice(0, 5)),
);
declare function subscribe(topic: string, handler: (msg: CapturedResponse) => void): void;
subscribe("rates.responses", (msg) => comparator.accept(msg));
```

A production comparator also expires unpaired entries (the shadow may time out), samples to bound memory, and stores mismatches for later review. The field-level counts are what drive the work: "`$.amountCents` differs on 2.1 percent of requests, mostly for one carrier" is a concrete bug to chase.

## When to use

- You are replacing or rewriting a service and the old one's behavior on real traffic is the best specification you have.
- You need to validate performance and resource use of a new version at full production load before switching.
- The service is mostly reads, or its writes can be redirected or suppressed reliably.
- You have a proxy layer (service mesh, gateway, load balancer) that can duplicate requests, so callers need no code change.
- Pre-production tests keep passing while production keeps surprising you.

## When to not use

- When requests trigger side effects the shadow cannot suppress: payments, emails, calls to third parties that bill per request or are not [idempotent](https://en.wikipedia.org/wiki/Idempotence).
- When the shadow shares a database with the primary and would write to it. Duplicated writes corrupt data; give the shadow its own store or a dry-run mode.
- When you need to learn how users react. They never see the shadow; use [A/B Testing](../a-b-testing/).
- When capacity is tight. Mirroring 100 percent of traffic roughly doubles the load on the service tier and on anything the shadow calls.
- When the new behavior only matters inside a single code path of an existing service. A [Dark Launch](../dark-launch/) or an in-process experiment is simpler.
- When regulations forbid copying personal data into the shadow's environment.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Real production traffic with zero user impact | Side effects must be suppressed or isolated, which takes real work |
| No change to callers; configured in the proxy | Extra infrastructure cost for the shadow and anything it calls |
| Verifies correctness by comparison, not only health | Response comparison is noisy and needs normalization |
| Measures latency and resource use at true load | Cannot reveal problems in user-facing behavior or in suppressed writes |
| Safe to run for days or weeks while you iterate | Stateful flows (session sequences) may not replay meaningfully |

The central tension is between fidelity and isolation. The more the shadow behaves like a real deployment (writing, calling downstream services), the more it tests and the greater the risk that it leaks into the real world. Most teams resolve it by mirroring reads freely, guarding writes with an explicit shadow flag, and accepting that write paths need a different technique, such as a canary, to be verified fully.

## Implementation notes

- **Downstream calls multiply.** A mirrored request to service A may call B, C, and D. Decide whether those calls go to real dependencies (with their load and side effects) or to stubs, and propagate the shadow marker so every hop knows.
- **Sample before you go to 100 percent.** Start at a few percent and size the shadow accordingly.
- **Mirror with bounded resources.** The proxy must drop mirror copies rather than queue them when the shadow is slow; Istio and Envoy send mirrors fire-and-forget for this reason.
- **Exclude mirrored traffic from metrics that matter.** Billing, analytics, and rate limits should ignore shadow requests, or your dashboards will double count.
- **Secure the shadow like production.** It processes production data, so the same access controls, logging rules, and retention apply.
- **Record and replay is a variant.** Tools such as GoReplay capture traffic to replay later against a test environment, trading immediacy for full isolation.

## Known uses

- Istio's VirtualService supports `mirror` and `mirrorPercentage` for shadowing traffic to another subset.
- Envoy's route configuration supports `request_mirror_policies` with runtime-controlled sampling.
- NGINX provides an `ngx_http_mirror_module` that sends mirror subrequests.
- Twitter's Diffy (now maintained as OpenDiffy) compares responses from a candidate against a primary and a secondary instance of the current version to filter out noise.
- AWS VPC Traffic Mirroring copies network packets from elastic network interfaces, the network-layer analog.

## Related patterns

- [Dark Launch](../dark-launch/): in-process invocation of new code with hidden results; mirroring is its infrastructure-level counterpart.
- [Canary Release](../canary-release/): the usual next step, where real users see the new version's responses.
- [Blue-Green Deployment](../blue-green-deployment/): mirroring can verify the idle environment before the cutover.
- [Service Mesh](../service-mesh/): the most common place to configure mirroring.
- [Sidecar](../sidecar/): the proxy that duplicates traffic often runs as a sidecar next to each instance.
- [Gateway Routing](../gateway-routing/): an API gateway can perform mirroring at the edge.
- [Idempotency Key](../idempotency-key/): helps make duplicated writes harmless where they cannot be avoided.
- [Feature Toggle](../feature-toggle/): can switch shadow-side behavior, such as which writes are suppressed.

## References and further reading

- Istio documentation, "Mirroring". <https://istio.io/latest/docs/tasks/traffic-management/mirroring/>
- Envoy documentation, "Route components (proto)", `RouteAction.RequestMirrorPolicy`. <https://www.envoyproxy.io/docs/envoy/latest/api-v3/config/route/v3/route_components.proto>
- NGINX documentation, "Module ngx_http_mirror_module". <https://nginx.org/en/docs/http/ngx_http_mirror_module.html>
- OpenDiffy, Diffy source repository. <https://github.com/opendiffy/diffy>
- GoReplay source repository. <https://github.com/buger/goreplay>
- Alec Warner and Štěpán Davidovič, "Canarying Releases", in *The Site Reliability Workbook*, O'Reilly, 2018. Useful for the evaluation side of comparing two versions. <https://sre.google/workbook/canarying-releases/>
- Martin Fowler, "DarkLaunching", martinfowler.com, 2020. <https://martinfowler.com/bliki/DarkLaunching.html>
- Wikipedia, "Port mirroring". <https://en.wikipedia.org/wiki/Port_mirroring>
