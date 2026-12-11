---
title: Rate Limiting
slug: rate-limiting
category: resilience
kind: pattern
summary: Cap how many requests each client may make in a given period, according to a declared policy, and refuse or delay the excess.
aliases:
  - Rate limiter
  - Request quota
tags:
  - fault-tolerance
  - api-design
  - multi-tenancy
  - traffic-management
related:
  - throttling
  - load-shedding
  - exponential-backoff-with-jitter
  - api-gateway
  - bulkhead
  - retry
  - backpressure
  - queue-based-load-leveling
---

# Rate Limiting

## Summary

Rate limiting enforces a fixed policy on how often a client may do something: 100 requests per second per API key, 5 login attempts per minute per account, 1,000 emails per day per tenant. Requests within the limit pass; the excess is rejected (usually with `429 Too Many Requests`) or delayed. The limit is a contract decided in advance, not a reaction to how busy the system is right now, which is what separates it from [Throttling](../throttling/).

## Also known as

Rate limiter, request quota, API quota. The client-side variant, where a caller limits its own outbound rate to stay under someone else's quota, is sometimes described separately, as in the Azure Architecture Center's "Rate Limiting pattern".

## Intent

Protect a shared service from being monopolized by any single client, keep usage fair across clients, enforce commercial or abuse-prevention limits, and give clients a predictable, documented contract for how much they may send.

## Problem

You run a public API for a shipping platform. Most customers send a few requests per second to create labels and track parcels. One Monday, a customer's new integration has a bug: on every webhook it re-fetches all of its 40,000 open shipments, and it does so from 30 worker processes in parallel. Within minutes it is sending 3,000 requests per second, more than every other customer combined.

Your API is not down, but its database is at 95 percent CPU, latency for everyone triples, and your largest retail customer's label printing stalls on a busy warehouse floor. Meanwhile, a credential-stuffing attack is trying thousands of passwords per minute against the login endpoint, and a free-tier user is scraping the tracking endpoint to resell the data.

Adding servers would treat the symptom and charge you for the privilege. The real problem is that nothing says how much any single client is allowed to use, so the heaviest client wins and everyone else loses.

## Context and forces

- **Capacity is shared.** Every client draws on the same servers, databases, and downstream quotas.
- **Clients are unequal and sometimes hostile.** Bugs, aggressive batch jobs, scrapers, and attackers all look like "more requests".
- **Bursts are normal.** A legitimate client may send 50 requests in one second and then nothing for a minute. Punishing all bursts annoys good customers.
- **Limits are part of the product.** Tiers, pricing, and service-level agreements are often expressed as rates.
- **Enforcement must be cheap.** The limiter runs on every request, so it cannot cost more than the work it protects.
- **Distributed enforcement is approximate.** With many API servers, a precise global count needs shared state, which adds latency and a new dependency.
- **Clients need to adapt.** A bare rejection without information leads to blind retries.

## Solution

Identify the client, look up the limit that applies to it, and check the request against a counter that represents recent usage. If the request fits, record it and let it through. If not, reject it with a clear signal, or hold it until it fits.

Choose a counting algorithm:

- **Fixed window**: count requests per calendar interval (per minute). Simple, but allows up to twice the limit across a window boundary.
- **Sliding window log**: store each request's timestamp and count those within the last interval. Exact, but memory grows with the limit.
- **Sliding window counter**: blend the current and previous fixed windows by elapsed fraction. A good approximation with constant memory.
- **[Token bucket](https://en.wikipedia.org/wiki/Token_bucket)**: a bucket holds up to *capacity* tokens and refills at *rate* tokens per second; each request spends one. Allows bursts up to the capacity and a sustained rate equal to the refill rate. The most common choice for APIs.
- **[Leaky bucket](https://en.wikipedia.org/wiki/Leaky_bucket)**: requests enter a queue that drains at a fixed rate. Smooths output completely, at the cost of queuing delay. The generic cell rate algorithm (GCRA) implements the same idea without a queue by tracking a theoretical arrival time.

The participants are:

- **Client identity**: the key the limit applies to (API key, user, tenant, IP address, or a combination with the endpoint).
- **Policy**: the limits per key, often tiered, often several at once (per second and per day).
- **Limiter state**: counters or buckets, in memory or in a shared store.
- **Enforcement point**: an [API Gateway](../api-gateway/), proxy, or middleware that checks every request.
- **Rejection response**: `429 Too Many Requests` with `Retry-After` and limit headers, defined in RFC 6585 and RFC 9110.

## Structure

```mermaid
sequenceDiagram
    participant C as Client
    participant G as Enforcement point
    participant L as Limiter state
    participant A as API handler
    C->>G: request (API key)
    G->>L: take 1 token for key
    alt tokens available
        L-->>G: allowed, 41 left
        G->>A: forward
        A-->>C: 200 OK, RateLimit headers
    else bucket empty
        L-->>G: denied, retry in 350 ms
        G-->>C: 429 Too Many Requests, Retry-After: 1
    end
```

The enforcement point identifies the client, asks the limiter whether the request fits, and either forwards it or rejects it before any expensive work happens. Either way, the response tells the client where it stands, so a well-behaved client can slow down before it hits the wall.

## Example

The limiter below is a token bucket per key, with lazy refill (no timers), an injectable clock, and a result that carries everything the HTTP layer needs for its headers.

```typescript
export interface RateLimitPolicy {
  capacity: number;        // maximum burst
  refillPerSecond: number; // sustained rate
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
  limit: number;
}

interface Bucket {
  tokens: number;
  updatedAt: number;
}

export class TokenBucketLimiter {
  private readonly buckets = new Map<string, Bucket>();

  constructor(private readonly now: () => number = Date.now) {}

  take(key: string, policy: RateLimitPolicy, cost = 1): RateLimitDecision {
    const now = this.now();
    const bucket = this.buckets.get(key) ?? { tokens: policy.capacity, updatedAt: now };

    const elapsedSeconds = (now - bucket.updatedAt) / 1000;
    bucket.tokens = Math.min(policy.capacity, bucket.tokens + elapsedSeconds * policy.refillPerSecond);
    bucket.updatedAt = now;
    this.buckets.set(key, bucket);

    if (bucket.tokens >= cost) {
      bucket.tokens -= cost;
      return { allowed: true, remaining: Math.floor(bucket.tokens), retryAfterMs: 0, limit: policy.capacity };
    }
    const deficit = cost - bucket.tokens;
    return {
      allowed: false,
      remaining: 0,
      retryAfterMs: Math.ceil((deficit / policy.refillPerSecond) * 1000),
      limit: policy.capacity,
    };
  }

  /** Drop buckets that have been full for a while, to bound memory. */
  sweep(idleMs: number): void {
    const cutoff = this.now() - idleMs;
    for (const [key, bucket] of this.buckets) {
      if (bucket.updatedAt < cutoff) this.buckets.delete(key);
    }
  }
}
```

The shipping API applies tiered limits per API key, plus a much stricter limit on login attempts per account, using standard Fetch API `Request` and `Response` objects so the handler runs on any modern JavaScript server runtime.

```typescript
type Tier = "free" | "standard" | "enterprise";

const TIER_POLICIES: Record<Tier, RateLimitPolicy> = {
  free: { capacity: 20, refillPerSecond: 2 },
  standard: { capacity: 100, refillPerSecond: 25 },
  enterprise: { capacity: 500, refillPerSecond: 200 },
};
const LOGIN_POLICY: RateLimitPolicy = { capacity: 5, refillPerSecond: 5 / 60 }; // 5 per minute

declare function lookupApiKey(key: string): Promise<{ accountId: string; tier: Tier } | undefined>;
declare function routeRequest(request: Request, accountId: string): Promise<Response>;

const limiter = new TokenBucketLimiter();
setInterval(() => limiter.sweep(10 * 60_000), 60_000);

function tooManyRequests(decision: RateLimitDecision): Response {
  return new Response(JSON.stringify({ error: "rate_limited", retryAfterMs: decision.retryAfterMs }), {
    status: 429,
    headers: {
      "content-type": "application/json",
      "retry-after": String(Math.ceil(decision.retryAfterMs / 1000)),
      "x-ratelimit-limit": String(decision.limit),
      "x-ratelimit-remaining": "0",
    },
  });
}

export async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url);

  if (url.pathname === "/v1/login" && request.method === "POST") {
    const { email } = (await request.clone().json()) as { email: string };
    const decision = limiter.take(`login:${email.toLowerCase()}`, LOGIN_POLICY);
    if (!decision.allowed) return tooManyRequests(decision);
    return routeRequest(request, "anonymous");
  }

  const apiKey = request.headers.get("authorization")?.replace(/^Bearer /, "");
  const account = apiKey ? await lookupApiKey(apiKey) : undefined;
  if (!account) return new Response("unauthorized", { status: 401 });

  // Bulk endpoints cost more tokens than single lookups.
  const cost = url.pathname.startsWith("/v1/shipments/bulk") ? 10 : 1;
  const decision = limiter.take(`key:${account.accountId}`, TIER_POLICIES[account.tier], cost);
  if (!decision.allowed) return tooManyRequests(decision);

  const upstream = await routeRequest(request, account.accountId);
  const response = new Response(upstream.body, upstream); // copy so headers are mutable
  response.headers.set("x-ratelimit-limit", String(decision.limit));
  response.headers.set("x-ratelimit-remaining", String(decision.remaining));
  return response;
}
```

The buggy integration from the problem now gets its first 100 requests and then a steady 25 per second, with every other request answered by a cheap `429`. Other customers see no change. Costing bulk calls at 10 tokens keeps the limit meaningful when one request does ten times the work.

The in-memory map works for a single instance. With several API servers behind a load balancer, either keep per-instance limits (dividing the policy by the instance count, which is approximate but needs no coordination) or move the bucket into a shared store such as Redis and update it atomically with a script. Many teams combine both: a local limiter for fast protection and a shared one for the contractual quota.

## When to use

- Public or partner APIs, where clients are outside your control and limits are part of the contract.
- Multi-tenant services, to stop one tenant from consuming capacity meant for all.
- Abuse-prone endpoints: login, password reset, signup, search, anything that sends email or SMS.
- Calls you make to someone else's rate-limited API, where a client-side limiter keeps you under their quota instead of discovering it through `429` responses.
- Expensive operations that need a per-user budget, such as report generation or AI inference.

## When to not use

- As your only overload protection. A per-client limit does not stop many well-behaved clients from collectively exceeding capacity; that calls for [Throttling](../throttling/) or [Load Shedding](../load-shedding/).
- To cap how many requests are in flight at once against a slow dependency. That is a concurrency problem; use a [Bulkhead](../bulkhead/).
- Internal service-to-service calls with trusted, well-sized callers, where limits mostly cause surprise outages during legitimate spikes.
- When you cannot identify clients reliably. Limiting by IP address alone punishes everyone behind a shared corporate or mobile carrier address.
- When the work can simply wait. [Queue-Based Load Leveling](../queue-based-load-leveling/) absorbs bursts without rejecting anything.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Prevents any single client from monopolizing capacity | Rejects legitimate traffic during genuine bursts if limits are tight |
| Makes usage fair and predictable across tenants | Accurate global limits need shared state and add latency |
| Cheap rejections protect expensive backends | Clients must handle `429` correctly, and many do not |
| Supports product tiers and abuse prevention | Choosing the identity key is hard (IP, user, tenant, endpoint) |
| Gives clients a documented, testable contract | Static limits do not adapt when the system is healthy or struggling |

The central tension is between fairness and flexibility. A rate limit treats a client the same whether your servers are idle or on fire, which makes it predictable and easy to document, and also means it rejects requests you could have served at 3 a.m. and admits requests you cannot afford during an incident. That is why rate limiting is usually paired with load-aware mechanisms: the rate limit protects tenants from each other, and throttling or load shedding protects the system from everyone.

## Implementation notes

- **Return useful headers.** Send `Retry-After` on every `429`, and remaining and limit headers on every response. The IETF HTTPAPI working group's draft "RateLimit header fields for HTTP" standardizes these; many APIs use `X-RateLimit-*` variants today.
- **Layer limits.** Combine a short-window burst limit (per second) with a long-window quota (per day), and a global limit per endpoint as a backstop.
- **Fail open or closed deliberately.** If the shared limiter store is unreachable, decide whether to allow traffic (risking overload) or deny it (causing an outage). Most APIs fail open with a local fallback limiter.
- **Count cost, not just requests.** Weight expensive endpoints, or meter by rows returned or compute time.
- **Limit before expensive work.** Authenticate cheaply and limit early, ideally at the gateway, so rejected requests cost almost nothing.
- **Watch for clock and boundary effects.** Fixed windows allow double bursts at boundaries; use token buckets or sliding windows when that matters.
- **Help clients.** Document the limits, and recommend [Exponential Backoff with Jitter](../exponential-backoff-with-jitter/) and [Retry](../retry/) on `429`, honoring `Retry-After`.
- **Test with an injected clock.** The example's `now` parameter lets tests advance time and check refill exactly.

## Known uses

- Stripe uses several layers of limiters on its API, including request-rate limiters and concurrent-request limiters, described on its engineering blog.
- GitHub's REST API enforces per-user and per-app hourly limits and reports them in response headers.
- NGINX's `limit_req` module implements leaky-bucket limiting per key.
- Envoy supports local and global rate limiting, the latter through an external rate limit service.
- Amazon API Gateway applies token-bucket throttling per account, stage, and usage plan.

## Related patterns

- [Throttling](../throttling/): adapts to current load and capacity; rate limiting enforces a fixed per-client policy regardless of load.
- [Load Shedding](../load-shedding/): drops work when the server itself is overloaded, whoever sent it.
- [Exponential Backoff with Jitter](../exponential-backoff-with-jitter/): how clients should respond to a `429`.
- [API Gateway](../api-gateway/): the usual enforcement point for API rate limits.
- [Bulkhead](../bulkhead/): caps concurrency instead of rate.
- [Retry](../retry/): clients retry rate-limited requests, ideally only after `Retry-After`.
- [Backpressure](../backpressure/): lets a consumer signal producers to slow down, a cooperative alternative within one system.
- [Queue-Based Load Leveling](../queue-based-load-leveling/): absorbs bursts in a queue instead of rejecting them.

## References and further reading

- Microsoft, "Rate Limiting pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/rate-limiting-pattern>
- Paul Tarjan, "Scaling your API with rate limiters", Stripe blog, 2017. <https://stripe.com/blog/rate-limiters>
- Mark Nottingham and Roy T. Fielding, "Additional HTTP Status Codes", RFC 6585, IETF, 2012. Defines `429 Too Many Requests`. <https://www.rfc-editor.org/rfc/rfc6585>
- Roy T. Fielding, Mark Nottingham, and Julian Reschke (editors), "HTTP Semantics", RFC 9110, IETF, 2022. Defines `Retry-After`. <https://www.rfc-editor.org/rfc/rfc9110>
- IETF HTTPAPI Working Group, "RateLimit header fields for HTTP", Internet-Draft. <https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/>
- Amazon Builders' Library, "Fairness in multi-tenant systems". <https://aws.amazon.com/builders-library/fairness-in-multi-tenant-systems/>
- NGINX documentation, "Module ngx_http_limit_req_module". <https://nginx.org/en/docs/http/ngx_http_limit_req_module.html>
- GitHub Docs, "Rate limits for the REST API". <https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api>
- Envoy documentation, "Global rate limiting". <https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/other_features/global_rate_limiting>
- Wikipedia, "Rate limiting". <https://en.wikipedia.org/wiki/Rate_limiting>
