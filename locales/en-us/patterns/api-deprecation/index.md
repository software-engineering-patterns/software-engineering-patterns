---
title: API Deprecation
slug: api-deprecation
category: api-design
kind: pattern
summary: Retire an API, version, endpoint, or field through an announced, machine-readable, measured process instead of simply switching it off.
aliases:
  - Deprecation and Sunset
  - API Retirement
  - Sunsetting
tags:
  - http
  - api-lifecycle
  - backward-compatibility
  - evolution
related:
  - api-versioning
  - expand-and-contract
  - strangler-fig-application
  - consumer-driven-contracts
  - tolerant-reader
  - problem-details
  - api-gateway
---

# API Deprecation

## Summary

API deprecation is the managed retirement of part of an API: an endpoint, a field, a parameter, or a whole version. You announce that it is deprecated, signal that in every response with the `Deprecation` and `Sunset` HTTP headers and in your API description, measure who still uses it, help those clients move, and only then remove it on a published date. The goal is to make the removal boring.

## Also known as

Deprecation and Sunset, API Retirement, Sunsetting. *Patterns for API Design* covers related lifecycle patterns such as Aggressive Obsolescence, Limited Lifetime Guarantee, and Two in Production.

## Intent

Remove obsolete parts of an API without surprising the clients that depend on them, by giving those clients advance, machine-readable notice, a migration path, and a firm date, and by basing the final removal on observed usage rather than hope.

## Problem

A logistics company's shipment API has an endpoint, `GET /v1/shipments/{id}/track`, that scrapes a carrier's old web page. The carrier is shutting that page down in six months, and a better endpoint, `GET /v2/shipments/{id}/events`, already exists. The team posts a note on the developer blog and plans to delete the old endpoint in three months.

On removal day, support tickets pour in. A large retailer's warehouse system, built by a contractor who left two years ago, still calls the old endpoint every few minutes. Nobody at the retailer reads the developer blog. Three mobile app versions still in the app stores call it too. The team restores the endpoint in a panic and now has no idea how long it must stay.

The failure was not the decision to remove it. It was that the removal relied on humans reading an announcement, nobody measured who still called the endpoint, and clients had no way to notice the deprecation in their own logs or tooling. [Hyrum's law](https://en.wikipedia.org/wiki/Hyrum%27s_law) applies with full force: with enough users, someone depends on every observable behavior, including the ones you thought were obscure.

## Context and forces

- **APIs must evolve.** Security fixes, new data sources, and better designs make some parts obsolete.
- **Every endpoint has a carrying cost.** Old code paths need tests, security patches, monitoring, and on-call attention.
- **You do not control client release cycles.** Partners deploy quarterly; mobile apps linger on devices for years.
- **Announcements do not reach everyone.** Developers change jobs, integrations are built by contractors, and emails go to unmonitored addresses.
- **Removal is a breaking change.** For [backward compatibility](https://en.wikipedia.org/wiki/Backward_compatibility), the safest change is none at all, which is not an option forever.
- **Trust is an asset.** Providers that remove things abruptly lose integrators; providers that never remove anything accumulate cruft.

## Solution

Treat deprecation as a lifecycle with explicit stages, and make each stage visible to both humans and machines.

1. **Decide and publish a policy.** Commit in advance to minimum notice periods per stability level (for example, 12 months for generally available APIs, 90 days for beta). Clients can plan only if the rules are known before the first deprecation.
2. **Provide the replacement first.** Deprecating something without an alternative just creates anxiety. Ship the successor, often as a new [API version](../api-versioning/), and document the migration.
3. **Mark it deprecated everywhere.**
   - In the API description: OpenAPI's `deprecated: true` on operations, parameters, and schema properties, so generated SDKs (software development kits) and documentation flag it.
   - In responses: the `Deprecation` header (RFC 9745) says the resource is or will be deprecated, as a structured date such as `Deprecation: @1767225599`. The `Sunset` header (RFC 8594) gives the HTTP date after which the resource is expected to stop responding. A `Link` header with `rel="deprecation"` or `rel="sunset"` points to human-readable details.
4. **Measure usage.** Record every call to deprecated features with the client identity (API key, OAuth client ID, or user agent). This tells you who to contact and when removal is actually safe.
5. **Contact the remaining users directly.** Use the usage data to email the owners of active keys, open support tickets, and escalate to account managers for large customers.
6. **Escalate before removal.** Optionally run scheduled **brownouts**: short, announced windows during which the deprecated feature returns errors, so unattended integrations fail loudly while there is still time to fix them.
7. **Remove on the sunset date.** Return `410 Gone` with a [Problem Details](../problem-details/) body that links to the migration guide, rather than a confusing `404` or `500`. Keep that response in place for a while before deleting the route.

The participants are the **API provider**, who owns the policy and timeline; the **deprecation registry**, a single configuration listing deprecated features, dates, and links; the **signaling middleware**, often in an [API Gateway](../api-gateway/), which adds headers and records usage; the **usage analytics** that identify remaining clients; and the **clients**, whose tooling should surface the signals.

## Structure

```mermaid
stateDiagram-v2
    [*] --> Active
    Active --> Deprecated: replacement shipped, policy notice starts
    Deprecated --> Deprecated: Deprecation + Sunset headers, usage tracked, owners contacted
    Deprecated --> Brownout: sunset approaching, usage still above zero
    Brownout --> Deprecated: brownout window ends
    Deprecated --> Retired: sunset date reached
    Retired --> Retired: 410 Gone with migration link
    Retired --> [*]: route deleted after grace period
```

A feature is **Active** until its replacement exists. On deprecation, it keeps working exactly as before, but every response carries `Deprecation`, `Sunset`, and `Link` headers, and every call is counted per client. As the sunset date approaches, the team contacts remaining users and may run brownouts. At the sunset date the feature is **Retired**: requests get a `410 Gone` explaining where to go. Only after that response has been in place long enough is the code deleted.

## Example

The shipment API declares its deprecations in one registry. A middleware function adds the headers, records usage, and enforces brownouts and retirement.

```typescript
interface DeprecationPolicy {
  route: RegExp;
  deprecatedAt: Date;
  sunsetAt: Date;
  migrationGuide: string;
  replacement: string;
  brownouts: { start: Date; end: Date }[];
}

const DEPRECATIONS: DeprecationPolicy[] = [
  {
    route: /^\/v1\/shipments\/[^/]+\/track$/,
    deprecatedAt: new Date("2026-01-15T00:00:00Z"),
    sunsetAt: new Date("2027-01-15T00:00:00Z"),
    migrationGuide: "https://developer.example.com/migrations/tracking-v2",
    replacement: "/v2/shipments/{id}/events",
    brownouts: [
      { start: new Date("2026-11-10T15:00:00Z"), end: new Date("2026-11-10T15:30:00Z") },
      { start: new Date("2026-12-08T15:00:00Z"), end: new Date("2026-12-08T17:00:00Z") },
    ],
  },
];

interface UsageRecorder {
  record(event: { route: string; clientId: string; at: Date; phase: "deprecated" | "brownout" | "retired" }): void;
}

type Handler = (request: Request) => Promise<Response>;

const goneProblem = (policy: DeprecationPolicy, title: string, status: number): Response =>
  Response.json(
    {
      type: "https://api.example.com/problems/endpoint-retired",
      title,
      status,
      detail: `Use ${policy.replacement} instead.`,
      migrationGuide: policy.migrationGuide,
    },
    {
      status,
      headers: {
        "content-type": "application/problem+json",
        link: `<${policy.migrationGuide}>; rel="sunset"; type="text/html"`,
      },
    },
  );

export function withDeprecation(next: Handler, usage: UsageRecorder, now: () => Date = () => new Date()): Handler {
  return async (request) => {
    const path = new URL(request.url).pathname;
    const policy = DEPRECATIONS.find((p) => p.route.test(path));
    if (!policy) return next(request);

    const at = now();
    const clientId = request.headers.get("x-client-id") ?? "unknown";

    if (at >= policy.sunsetAt) {
      usage.record({ route: path, clientId, at, phase: "retired" });
      return goneProblem(policy, "This endpoint has been retired", 410);
    }
    if (policy.brownouts.some((b) => at >= b.start && at < b.end)) {
      usage.record({ route: path, clientId, at, phase: "brownout" });
      return goneProblem(policy, "Scheduled brownout of a deprecated endpoint", 410);
    }

    usage.record({ route: path, clientId, at, phase: "deprecated" });
    const response = await next(request);
    const headers = new Headers(response.headers);
    headers.set("deprecation", `@${Math.floor(policy.deprecatedAt.getTime() / 1000)}`); // RFC 9745
    headers.set("sunset", policy.sunsetAt.toUTCString()); // RFC 8594, HTTP-date
    headers.append("link", `<${policy.migrationGuide}>; rel="deprecation"; type="text/html"`);
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  };
}
```

On the client side, a thin wrapper around `fetch` turns the headers into warnings that show up in the integrator's own logs and dashboards, which is where a busy team will actually notice them.

```typescript
interface DeprecationNotice {
  url: string;
  deprecatedSince?: Date;
  sunset?: Date;
  info?: string;
}

function parseDeprecation(value: string | null): Date | undefined {
  const match = value?.match(/^@(-?\d+)$/); // RFC 9745 structured date
  return match ? new Date(Number(match[1]) * 1000) : undefined;
}

function parseLink(header: string | null, rel: string): string | undefined {
  const pattern = new RegExp(`<([^>]+)>[^,]*rel="?${rel}"?`);
  return header?.match(pattern)?.[1];
}

export function createApiClient(report: (notice: DeprecationNotice) => void) {
  const alreadyReported = new Set<string>();
  return async (input: string, init?: RequestInit): Promise<Response> => {
    const response = await fetch(input, init);
    const deprecation = response.headers.get("deprecation");
    const sunset = response.headers.get("sunset");
    if ((deprecation || sunset) && !alreadyReported.has(new URL(input).pathname)) {
      alreadyReported.add(new URL(input).pathname);
      report({
        url: input,
        deprecatedSince: parseDeprecation(deprecation),
        sunset: sunset ? new Date(sunset) : undefined,
        info: parseLink(response.headers.get("link"), "deprecation"),
      });
    }
    return response;
  };
}

const api = createApiClient((notice) =>
  console.warn(`Deprecated API in use: ${notice.url}; sunset ${notice.sunset?.toISOString() ?? "unannounced"}; see ${notice.info ?? "provider docs"}`),
);
const tracking = await api("https://api.example.com/v1/shipments/SHP-2231/track");
```

With this in place, the retailer from the problem would have seen a warning in its logs for a year, the provider would have known its API key was the last heavy user, and a 30-minute brownout in November would have made the dependency impossible to miss before January.

## When to use

- You need to remove or replace an endpoint, field, parameter, or version that external or cross-team clients may use.
- The API is public or partner-facing, and you cannot coordinate a simultaneous deploy with every client.
- A feature has a real carrying cost: security exposure, an upstream dependency going away, or significant maintenance.
- You maintain several API versions and need to retire the oldest on a schedule.
- You want to build a reputation for predictable change that makes integrators comfortable adopting new features.

## When to not use

- All clients are in one codebase or deploy together. Change the code and the callers in one commit; [Expand and Contract](../expand-and-contract/) covers the safe sequencing.
- The feature is in an explicitly experimental or alpha stage whose policy allows removal without notice. Still announce it, but a long sunset period is not owed.
- An urgent security issue requires immediate removal. Act first, communicate clearly, and accept the breakage; the deprecation process is for planned change.
- You only want to change behavior compatibly, such as adding an optional field. That is not a deprecation; well-behaved [Tolerant Reader](../tolerant-reader/) clients will absorb it.
- You are replacing an entire legacy system incrementally. That is the [Strangler Fig Application](../strangler-fig-application/) at the system level; deprecation is one tool it uses for individual interfaces.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Clients get advance, machine-readable notice | Old and new paths must run side by side for months |
| Removal decisions are based on measured usage | Requires client identification and usage analytics |
| Predictable policy builds trust with integrators | Long notice periods slow down cleanup and redesign |
| Brownouts surface forgotten integrations before it is too late | Brownouts deliberately cause errors and need careful communication |
| `410 Gone` with a migration link turns breakage into guidance | Some clients ignore every signal until the day it breaks |

The central tension is between the provider's need to move on and the clients' need for stability. Short timelines keep the codebase clean but break integrators and erode trust; long timelines protect clients but make every mistake permanent. A published policy resolves most of the argument up front: once everyone knows the rules, each deprecation becomes an execution problem rather than a negotiation. Usage data resolves the rest, because the right moment to remove something is when the remaining callers are known, contacted, and few.

## Implementation notes

- **Keep dates consistent.** The sunset date must come after the deprecation date, and both should match your documentation and the policy you published.
- **Header formats differ.** `Deprecation` (RFC 9745) uses a structured date like `@1767225599`; `Sunset` (RFC 8594) uses an HTTP date. Some providers adopted `Deprecation` from earlier drafts with an HTTP date or a boolean, so tolerant clients should handle more than one form.
- **Identify clients.** Usage tracking is only as good as client identification. Require API keys or OAuth client IDs, and encourage a meaningful `User-Agent`.
- **Deprecate fields, not only endpoints.** Mark properties `deprecated: true` in the schema, log their use, and stop populating them only after the sunset date. [Consumer-Driven Contracts](../consumer-driven-contracts/) tell you exactly which consumers still read a field.
- **Announce through several channels.** Changelogs, email to key owners, dashboard banners, SDK release notes, and the headers themselves. No single channel reaches everyone.
- **Plan brownouts carefully.** Announce them, start short, schedule them during business hours when owners can react, and make the error message point straight to the migration guide.
- **Keep the tombstone.** After retirement, serve `410 Gone` with a link for months before deleting the route, so late callers get guidance rather than a mystery.
- **Make the gateway do the work.** Centralizing headers, metrics, and `410` responses in an [API Gateway](../api-gateway/) keeps services free of lifecycle logic.

## Known uses

- Kubernetes publishes a formal deprecation policy with minimum support periods per stability level and, since version 1.19, returns a warning header when clients call deprecated APIs, which `kubectl` displays.
- The GitHub REST API supports each date-based API version for at least 24 months after a newer one is released, sends `Deprecation` and `Sunset` headers while a version approaches its end, and returns `410 Gone` afterward.
- Google APIs define stability levels and deprecation expectations in AIP-181 and AIP-185.
- Stripe pins each account to a dated API version and documents upgrades between versions, so old behavior remains available until the integrator chooses to move.
- OpenAPI's `deprecated` flag is rendered by documentation tools and honored by many code generators, which mark generated methods as deprecated.

## Related patterns

- [API Versioning](../api-versioning/): creates the successor that clients migrate to; deprecation retires the predecessor.
- [Expand and Contract](../expand-and-contract/): the same expand, migrate, remove rhythm for schemas and internal interfaces where you control all callers.
- [Strangler Fig Application](../strangler-fig-application/): replaces a whole system incrementally, deprecating its interfaces piece by piece.
- [Consumer-Driven Contracts](../consumer-driven-contracts/): reveal which consumers depend on what, which makes removal decisions safe.
- [Tolerant Reader](../tolerant-reader/): clients that ignore unknown fields make additive change painless and reduce the need for deprecations.
- [Problem Details](../problem-details/): the body format for `410 Gone` and brownout responses.
- [API Gateway](../api-gateway/): a natural place to add deprecation headers and collect usage.

## References and further reading

- S. Dalal and E. Wilde, RFC 9745, "The Deprecation HTTP Response Header Field", IETF, 2025. <https://www.rfc-editor.org/rfc/rfc9745>
- E. Wilde, RFC 8594, "The Sunset HTTP Header Field", IETF, 2019. <https://www.rfc-editor.org/rfc/rfc8594>
- Google, "AIP-185: API Versioning", API Improvement Proposals. <https://google.aip.dev/185>
- Google, "AIP-180: Backwards compatibility", API Improvement Proposals. <https://google.aip.dev/180>
- Kubernetes, "Kubernetes Deprecation Policy", Kubernetes documentation. <https://kubernetes.io/docs/reference/deprecation-policy/>
- Kubernetes, "Warning: Helpful Warnings Ahead", Kubernetes blog, 2020. <https://kubernetes.io/blog/2020/09/03/warnings/>
- GitHub, "API Versions", GitHub Docs. <https://docs.github.com/en/rest/about-the-rest-api/api-versions>
- Olaf Zimmermann, Mirko Stocker, Daniel Lübke, Uwe Zdun, and Cesare Pautasso, *Patterns for API Design*, Addison-Wesley, 2022. Covers evolution patterns including Aggressive Obsolescence, Limited Lifetime Guarantee, and Two in Production. <https://www.informit.com/store/patterns-for-api-design-simplifying-integration-with-9780137670109>
- Titus Winters, Tom Manshreck, and Hyrum Wright (editors), *Software Engineering at Google*, O'Reilly Media, 2020. Includes a chapter on deprecation.
- Hyrum Wright, "Hyrum's Law". <https://www.hyrumslaw.com/>
