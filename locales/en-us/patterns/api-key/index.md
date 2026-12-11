---
title: API Key
slug: api-key
category: security
kind: pattern
summary: Give each calling program a long random secret that identifies it on every request, store only a hash of it, and attach scopes, expiry, and revocation to that identity.
aliases:
  - Application Key
  - Subscription Key
  - Developer Key
tags:
  - authentication
  - api-security
  - credentials
related:
  - access-token
  - delegated-authorization
  - mutual-tls
  - secrets-management
  - rate-limiting
  - api-gateway
  - salted-password-hashing
  - principle-of-least-privilege
---

# API Key

## Summary

An API key is a long, random, opaque string that a program sends with each request so the server can tell which client is calling. The server stores only a hash of the key, looks up the client that owns it, and applies that client's scopes, quotas, and expiry. Done well, it is the simplest credential that is still safe for server-to-server calls; done carelessly, it is a password that never expires and is pasted into every repository.

## Also known as

Application key, subscription key (Azure API Management), developer key, secret key. Vendors often split them into "publishable" keys, which only identify, and "secret" keys, which authenticate.

## Intent

Identify and authenticate a calling application (not a person) with a credential that is easy to use from any HTTP client, cheap to verify, and that you can scope, meter, rotate, and revoke independently for each client.

## Problem

Suppose you run an order-management platform and your merchants want to pull orders into their warehouse systems with a nightly script. The script runs unattended on a server, so nobody is there to type a password or approve a login prompt. The merchant's developer wants something they can drop into an environment variable and send in a header with `curl`.

The first version usually looks like this: one shared token in a config file, compared with `===`, that grants access to everything. Soon you have forty merchants, one of them has committed the token to a public repository, you cannot tell which merchant made the 2 million requests that slowed the database last Tuesday, and revoking the leaked token would break every other integration. You also cannot let a merchant give their analytics vendor read-only access without handing over full write access.

What you need is a separate credential per client and per purpose, which the server can recognize quickly, attribute in logs, restrict to certain operations, limit in volume, and kill on its own without touching anyone else.

## Context and forces

- **Callers are programs.** There is no browser, no user present, and no chance for an interactive login or a second factor.
- **Simplicity drives adoption.** A header with a string works from every language, shell, and no-code tool. Anything heavier raises the cost of integrating with you.
- **Keys leak.** They end up in source control, CI logs, screenshots, support tickets, and mobile app bundles. You must assume some will be exposed and plan for fast, targeted revocation.
- **Verification is on the hot path.** Every request checks the key, so the check must be cheap and must not become a timing oracle.
- **Database contents leak too.** If your key table is exfiltrated, it must not hand the attacker working credentials.
- **Attribution matters.** Quotas, billing, abuse handling, and audit all need to know which client made a call.
- **A key is a bearer credential.** Whoever holds it can use it. Nothing in the key proves the sender is its rightful owner.

## Solution

Issue each client one or more keys generated from a [cryptographically secure random number generator](https://en.wikipedia.org/wiki/Cryptographically_secure_pseudorandom_number_generator), with at least 128 bits (preferably 256) of entropy. Show the full key to the client exactly once, at creation, and store only a hash of its secret part. Give each key a public identifier, embedded in the key itself, so you can find the right record with an indexed lookup and then compare hashes in constant time.

Attach everything you care about to the key record: the owning tenant, a human-readable name ("warehouse sync, production"), a list of scopes, an expiry date, a revocation timestamp, and a last-used timestamp. Clients send the key over TLS in a header, never in a URL, because URLs end up in proxy logs, browser history, and referrer headers.

The participants are:

- **Client application**: holds the key in its own secret store and sends it on every request.
- **Key issuer**: a self-service console or admin API that creates, lists, rotates, and revokes keys.
- **Key store**: the table of key records, holding hashes, never plaintext.
- **Verifier**: middleware (or an [API Gateway](../api-gateway/)) that parses the key, finds the record, checks the hash, expiry, and revocation, and attaches the client identity to the request.
- **Policy checks**: scope checks for authorization and a [Rate Limiting](../rate-limiting/) layer keyed by client.

Because API keys are high-entropy random values rather than human-chosen passwords, a single fast hash such as SHA-256 is enough to protect them at rest. The slow, salted functions described in [Salted Password Hashing](../salted-password-hashing/) exist to resist guessing of low-entropy secrets; a 256-bit random secret cannot be guessed, so the extra cost would only slow every request down.

## Structure

```mermaid
sequenceDiagram
    participant Admin as Merchant developer
    participant Issuer as Key issuer
    participant Store as Key store
    participant Client as Client application
    participant API as API verifier
    Admin->>Issuer: create key (name, scopes, expiry)
    Issuer->>Store: insert id, SHA-256(secret), scopes
    Issuer-->>Admin: full key, shown once
    Admin->>Client: put key in secret store
    Client->>API: GET /orders, Authorization: Bearer prefix_id_secret
    API->>Store: find record by id
    API->>API: constant-time compare hashes, check expiry, revocation, scope
    API-->>Client: 200 orders, or 401 / 403
```

The developer creates a key through the issuer, which persists only the hash and returns the plaintext once. The client keeps the key in its own secret store and presents it with each call. The verifier uses the embedded identifier to fetch one record, compares the hash of the presented secret against the stored hash, then checks lifecycle and scope before the request reaches business logic.

## Example

The service below issues keys in the form `shop_live_<id>_<secret>`. The prefix makes leaked keys easy to recognize for secret scanners, the identifier allows an indexed lookup, and the secret is 32 random bytes.

```typescript
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export type Scope = "orders:read" | "orders:write" | "inventory:read";

export interface ApiKeyRecord {
  id: string;
  tenantId: string;
  name: string;
  secretHash: Buffer;
  scopes: readonly Scope[];
  createdAt: Date;
  expiresAt: Date | null;
  revokedAt: Date | null;
  lastUsedAt: Date | null;
}

export interface ApiKeyRepository {
  insert(record: ApiKeyRecord): Promise<void>;
  findById(id: string): Promise<ApiKeyRecord | undefined>;
  touch(id: string, at: Date): Promise<void>;
  revoke(id: string, at: Date): Promise<void>;
}

const KEY_PATTERN = /^shop_live_(?<id>[0-9a-f]{16})_(?<secret>[A-Za-z0-9_-]{43})$/;
const DAY_MS = 86_400_000;

const sha256 = (value: string): Buffer => createHash("sha256").update(value, "utf8").digest();

export class ApiKeyService {
  constructor(
    private readonly repo: ApiKeyRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async issue(tenantId: string, name: string, scopes: readonly Scope[], ttlDays = 365) {
    const id = randomBytes(8).toString("hex");
    const secret = randomBytes(32).toString("base64url"); // 43 characters
    const createdAt = this.now();
    await this.repo.insert({
      id,
      tenantId,
      name,
      secretHash: sha256(secret),
      scopes,
      createdAt,
      expiresAt: new Date(createdAt.getTime() + ttlDays * DAY_MS),
      revokedAt: null,
      lastUsedAt: null,
    });
    // The only time the plaintext exists on the server side.
    return { id, key: `shop_live_${id}_${secret}` };
  }

  async authenticate(presented: string): Promise<ApiKeyRecord | null> {
    const groups = KEY_PATTERN.exec(presented)?.groups;
    if (!groups?.id || !groups.secret) return null;

    const record = await this.repo.findById(groups.id);
    if (!record) return null;
    if (!timingSafeEqual(record.secretHash, sha256(groups.secret))) return null;

    const now = this.now();
    if (record.revokedAt) return null;
    if (record.expiresAt && record.expiresAt <= now) return null;

    this.repo.touch(record.id, now).catch(() => {}); // best effort, off the hot path
    return record;
  }

  async rotate(old: ApiKeyRecord): Promise<{ id: string; key: string }> {
    // Issue a replacement with the same scopes; the old key stays valid until revoked.
    return this.issue(old.tenantId, `${old.name} (rotated)`, old.scopes);
  }

  revoke(id: string): Promise<void> {
    return this.repo.revoke(id, this.now());
  }
}
```

Here is the verifier in a plain Node.js HTTP handler. It accepts the key in the `Authorization` header, distinguishes "who are you?" (401) from "you may not do that" (403), and hands the tenant identity to the rate limiter and the business logic.

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

declare const apiKeys: ApiKeyService;
declare const rateLimiter: { tryAcquire(clientId: string): boolean };
declare function listOrders(tenantId: string): Promise<unknown[]>;

function presentedKey(req: IncomingMessage): string | null {
  const header = req.headers.authorization;
  return header?.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : null;
}

async function requireKey(req: IncomingMessage, res: ServerResponse, scope: Scope) {
  const key = presentedKey(req);
  const record = key ? await apiKeys.authenticate(key) : null;
  if (!record) {
    res.writeHead(401, { "www-authenticate": 'Bearer realm="orders-api"' }).end();
    return null;
  }
  if (!record.scopes.includes(scope)) {
    res.writeHead(403, { "content-type": "application/json" })
      .end(JSON.stringify({ error: "insufficient_scope", required: scope }));
    return null;
  }
  if (!rateLimiter.tryAcquire(record.id)) {
    res.writeHead(429, { "retry-after": "1" }).end();
    return null;
  }
  return record;
}

createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/v1/orders") {
    const client = await requireKey(req, res, "orders:read");
    if (!client) return;
    const orders = await listOrders(client.tenantId);
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(orders));
    return;
  }
  res.writeHead(404).end();
}).listen(8080);
```

A few details carry the security. The hash comparison uses `timingSafeEqual` so response time does not reveal how many bytes matched (a [timing attack](https://en.wikipedia.org/wiki/Timing_attack)). Both buffers are SHA-256 digests, so they always have equal length, which `timingSafeEqual` requires. The rate limiter is keyed by the key's identifier, which makes quotas per client rather than per IP address. And rotation is two steps: issue the new key, let the client deploy it, then revoke the old one once its last-used timestamp stops moving.

## When to use

- Server-to-server integrations where a partner or customer runs unattended code against your API.
- Public APIs where you need to attribute usage for quotas, billing, analytics, and abuse handling.
- Internal tools and scripts that need a simple, revocable credential with narrow scopes.
- As a client identifier for anonymous, low-risk endpoints (a publishable key for a maps widget), where it meters usage and is restricted by referrer or app, with no claim of secrecy.
- When your consumers vary widely in sophistication and a header-based credential is the only option they can all adopt.

## When to not use

- To act on behalf of an end user. Use [Delegated Authorization](../delegated-authorization/) (for example OAuth 2.0) so the user consents and the resulting [Access Token](../access-token/) carries their identity and expires quickly.
- Inside browser JavaScript or mobile apps for anything sensitive. Anything shipped to a device can be extracted, so a "secret" key there is public.
- For high-assurance service-to-service traffic inside your own platform, where [Mutual TLS](../mutual-tls/) or short-lived workload tokens give you proof of possession and automatic rotation.
- When regulation or your threat model demands proof that the sender holds a private key. A bearer key proves only that the sender has a copy of the string.
- As the only control on a high-value write API. Combine keys with scopes, IP allowlists, request signing, or move to stronger credentials.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Trivial for clients to use from any language or tool | Bearer credential: a leaked key works for anyone until revoked |
| Cheap to verify: one indexed lookup and one hash | Long-lived by default, so exposure windows are long |
| Per-client attribution for quotas, billing, and audit | Identifies an application, not a user, so no per-user consent |
| Independent revocation and scoping per key | Rotation depends on clients redeploying, which many never do |
| Hash-at-rest means a stolen table yields no usable keys | Easy to misuse (keys in URLs, in front-end code, in logs) |

The central tension is convenience against exposure. The property that makes API keys popular (a static string that works anywhere) is the same property that makes them dangerous, because a static string can be copied anywhere. You manage the tension by making leaks survivable: narrow scopes, expiry dates, recognizable prefixes for scanning, last-used tracking so you can see dead keys, and one-click revocation. When the stakes rise beyond what survivable leaks can cover, step up to short-lived tokens or [Mutual TLS](../mutual-tls/).

## Implementation notes

- **Prefix your keys.** A distinctive prefix such as `shop_live_` lets you, your customers, and source-hosting secret scanners spot leaked keys. Separate prefixes for test and live environments prevent test keys from working in production.
- **Never log the full key.** Log the identifier only. Add redaction to your logging pipeline for the key pattern as a backstop.
- **Separate identification from secrecy.** If a key must be embedded in a client app, treat it as public, restrict it by referrer, bundle ID, or API, and enforce quotas. Keep secret keys on servers.
- **Return 401 and 403 correctly.** Missing or invalid keys get 401; valid keys lacking a scope get 403. Do not reveal whether a given identifier exists.
- **Plan rotation as overlap.** Allow at least two active keys per client so they can switch without downtime.
- **Consider request signing.** For higher assurance, keep the secret off the wire entirely and have clients sign each request with an [HMAC](https://en.wikipedia.org/wiki/HMAC) over method, path, timestamp, and body hash. AWS Signature Version 4 is a well-known example.
- **Cache verification results briefly.** A short in-memory cache of recent lookups keeps the database out of the hot path, but keep the TTL short so revocation takes effect quickly.
- **Store keys like any other secret on the client side.** Recommend [Secrets Management](../secrets-management/) to your consumers, not `.env` files committed to Git.

## Known uses

- Stripe issues secret and publishable keys with `sk_live_` and `pk_live_` style prefixes, plus restricted keys with limited permissions.
- Google Cloud supports API keys with application and API restrictions, and recommends other credentials for anything requiring user identity.
- Azure API Management uses subscription keys, sent in a header, to identify consumers and apply products and quotas.
- Amazon API Gateway uses API keys with usage plans for throttling and quotas, and its documentation advises against relying on them alone for authorization.
- GitHub adopted prefixed token formats (such as `ghp_`) so that leaked tokens can be detected by secret scanning.

## Related patterns

- [Access Token](../access-token/): short-lived, often user-bound credential issued by an authorization server; prefer it when a user is involved.
- [Delegated Authorization](../delegated-authorization/): the OAuth-style flow for acting on a user's behalf, which API keys cannot express.
- [Mutual TLS](../mutual-tls/): authenticates the caller with a certificate and private key, giving proof of possession that a bearer key lacks.
- [Salted Password Hashing](../salted-password-hashing/): the right storage for human-chosen secrets; random API keys need only a fast hash.
- [Secrets Management](../secrets-management/): where clients should keep their keys, and how to rotate them.
- [Rate Limiting](../rate-limiting/): keyed by API key identity to enforce per-client quotas.
- [API Gateway](../api-gateway/): a common place to verify keys once for many backend services.
- [Principle of Least Privilege](../principle-of-least-privilege/): the reason every key should carry the narrowest scopes that work.

## References and further reading

- OWASP, "OWASP Top 10 API Security Risks, 2023". <https://owasp.org/API-Security/editions/2023/en/0x11-t10/>
- OWASP, "API2:2023 Broken Authentication". <https://owasp.org/API-Security/editions/2023/en/0xa2-broken-authentication/>
- OWASP Cheat Sheet Series, "REST Security Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html>
- Google Cloud, "Best practices for managing API keys". <https://cloud.google.com/docs/authentication/api-keys-best-practices>
- Microsoft, "Subscriptions in Azure API Management", Microsoft Learn. <https://learn.microsoft.com/en-us/azure/api-management/api-management-subscriptions>
- Amazon Web Services, "Usage plans and API keys for REST APIs in API Gateway". <https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-api-usage-plans.html>
- Stripe, "API keys" documentation. <https://docs.stripe.com/keys>
- GitHub Engineering, "Behind GitHub's new authentication token formats", 2021. <https://github.blog/engineering/platform-security/behind-githubs-new-authentication-token-formats/>
- M. Jones and D. Hardt, "The OAuth 2.0 Authorization Framework: Bearer Token Usage", RFC 6750, IETF, 2012. <https://www.rfc-editor.org/rfc/rfc6750>
- Wikipedia, "API key". <https://en.wikipedia.org/wiki/API_key>
