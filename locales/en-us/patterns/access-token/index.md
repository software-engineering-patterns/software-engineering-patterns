---
title: Access Token
slug: access-token
category: microservices
kind: pattern
summary: Have the edge authenticate each request once and pass a signed token describing the caller to downstream services, which verify it and make their own authorization decisions.
aliases:
  - Bearer Token Propagation
  - Identity Propagation
tags:
  - microservices
  - security
  - authentication
  - authorization
related:
  - api-gateway
  - federated-identity
  - gateway-offloading
  - gatekeeper
  - valet-key
  - microservice-chassis
  - service-mesh
---

# Access Token

## Summary

In the Access Token pattern, the [API Gateway](../api-gateway/) authenticates the client and then passes an [access token](https://en.wikipedia.org/wiki/Access_token) with every request it forwards. The token, typically a signed [JSON Web Token](https://en.wikipedia.org/wiki/JSON_Web_Token) (JWT), states who the caller is and what they may do. Each service verifies the token locally and makes its own authorization decisions, without calling back to an identity service on every request.

## Also known as

Bearer Token Propagation, Identity Propagation. In OAuth 2.0 vocabulary, the services act as resource servers validating access tokens.

## Intent

Securely tell every service in a request's path who the original caller is, so each service can enforce its own access rules, while authentication itself happens once, at the edge.

## Problem

A customer opens your mobile app and asks for order 8841. The request enters through the API gateway and reaches the Order service, which calls the Payment service to show the charge. Each of those services has its own access rules. The Order service must only return orders that belong to the customer, unless the caller is a support agent. The Payment service must never reveal full card details to anyone but the billing back office.

In a monolith, a session object in memory told every module who the user was. Now there is no shared memory. You could let every service authenticate the user itself, but then each one needs the user's credentials or session store, and a password or session cookie ends up flowing through internal systems. You could let the gateway do all authorization, but the gateway does not know that order 8841 belongs to customer c-77; only the Order service knows that. You could have services trust an `X-User-Id` header from the gateway, but then anything that can reach the internal network can claim to be anyone.

## Context and forces

- **Authentication belongs in one place.** Login flows, multi-factor authentication, and session management are hard to get right and should not be reimplemented per service.
- **Authorization is often domain-specific.** Ownership checks need data that only the owning service has.
- **Services must not trust the network.** A [zero trust](https://en.wikipedia.org/wiki/Zero_trust_security_model) posture assumes an attacker may already be inside.
- **Per-request calls to an identity service are costly.** They add latency and make the identity service a single point of failure for every request.
- **Revocation must still work.** A user who logs out or is disabled should lose access reasonably quickly.
- **Tokens leak.** Logs, error reports, and debugging tools capture headers; whatever you put in a token, assume someone will eventually read it.

## Solution

Authenticate at the edge, then propagate identity as a verifiable token.

1. The client authenticates with an identity provider (for example, through [OpenID Connect](https://en.wikipedia.org/wiki/OpenID_Connect)) or with the gateway itself.
2. The gateway validates the client's credential (session cookie, opaque token, or external JWT) and attaches an access token to each request it forwards. Often it exchanges the external credential for a short-lived internal token with only the claims services need.
3. Each service verifies the token's signature against the issuer's published public keys, checks the issuer, audience, and expiry, and extracts the caller's identity, scopes, and roles.
4. The service applies its own authorization rules, combining token claims with its own data.
5. When a service calls another service on the user's behalf, it forwards the token, or exchanges it for a narrower one.

The participants are:

- **Identity provider or token issuer**: signs tokens and publishes its public keys, usually as a JSON Web Key Set (JWKS).
- **API gateway**: authenticates the external caller and attaches the internal access token.
- **Resource services**: verify tokens and authorize requests.
- **Access token**: a signed, short-lived set of claims, such as subject, issuer, audience, expiry, and scopes.

Using a signed, self-contained token keeps verification local: no network call per request. The alternative is an opaque token that services check through token introspection (RFC 7662); it is easier to revoke and harder to scale.

## Structure

```mermaid
sequenceDiagram
    participant App as Mobile app
    participant IdP as Identity provider
    participant GW as API gateway
    participant O as Order service
    participant P as Payment service
    App->>IdP: Sign in (OpenID Connect)
    IdP-->>App: Tokens
    App->>GW: GET /orders/8841 (external token)
    GW->>GW: Validate, mint 5-minute internal JWT
    GW->>O: GET /orders/8841 + Authorization: Bearer JWT
    O->>O: Verify signature, iss, aud, exp; check ownership
    O->>P: GET /payments?orderId=8841 + Bearer JWT
    P->>P: Verify token; check scope payments:read
    P-->>O: Payment summary
    O-->>GW: Order with payment
    GW-->>App: 200 OK
```

The gateway is the only component that handles external credentials. Every internal hop carries a signed token. Each service verifies it independently using cached public keys, so no service has to trust the network or the previous hop's word.

## Example

The verifier below checks RS256-signed JWTs using only Node's `crypto` module. It pins the algorithm, caches the issuer's keys, refreshes them when it sees an unknown key ID (keys rotate), and validates the standard claims with a small allowance for clock skew. In production you would normally use a maintained library; the point here is to show what such a library must check.

```typescript
import { createPublicKey, verify, type KeyObject } from "node:crypto";

type Jwk = { kty: string; kid?: string; use?: string; n?: string; e?: string };

export interface Principal {
  subject: string;
  scopes: Set<string>;
  roles: string[];
  token: string; // kept so it can be forwarded downstream
}

export class UnauthorizedError extends Error {
  constructor(reason: string) {
    super(`Unauthorized: ${reason}`);
    this.name = "UnauthorizedError";
  }
}

interface VerifierOptions {
  issuer: string;
  audience: string;
  jwksUrl: string;
  clockSkewSeconds?: number;
}

export class AccessTokenVerifier {
  private keys = new Map<string, KeyObject>();
  private lastRefresh = 0;

  constructor(private readonly options: VerifierOptions) {}

  async verify(authorizationHeader: string | undefined): Promise<Principal> {
    const token = authorizationHeader?.match(/^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/)?.[1];
    if (!token) throw new UnauthorizedError("missing bearer token");
    const [headerB64, payloadB64, signatureB64] = token.split(".");

    const header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8")) as { alg?: string; kid?: string };
    if (header.alg !== "RS256") throw new UnauthorizedError("unexpected algorithm"); // never accept "none"
    if (!header.kid) throw new UnauthorizedError("missing key id");

    const key = await this.keyFor(header.kid);
    const signedData = Buffer.from(`${headerB64}.${payloadB64}`);
    if (!verify("sha256", signedData, key, Buffer.from(signatureB64, "base64url"))) {
      throw new UnauthorizedError("bad signature");
    }

    const claims = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as {
      iss?: string; sub?: string; aud?: string | string[]; exp?: number; nbf?: number; scope?: string; roles?: string[];
    };
    const now = Math.floor(Date.now() / 1000);
    const skew = this.options.clockSkewSeconds ?? 30;
    const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];

    if (claims.iss !== this.options.issuer) throw new UnauthorizedError("wrong issuer");
    if (!audiences.includes(this.options.audience)) throw new UnauthorizedError("wrong audience");
    if (typeof claims.exp !== "number" || claims.exp + skew < now) throw new UnauthorizedError("expired");
    if (typeof claims.nbf === "number" && claims.nbf - skew > now) throw new UnauthorizedError("not yet valid");
    if (!claims.sub) throw new UnauthorizedError("missing subject");

    return {
      subject: claims.sub,
      scopes: new Set((claims.scope ?? "").split(" ").filter(Boolean)),
      roles: claims.roles ?? [],
      token,
    };
  }

  private async keyFor(kid: string): Promise<KeyObject> {
    const cached = this.keys.get(kid);
    if (cached) return cached;
    // Refresh on unknown kid, but at most once a minute to resist abuse.
    if (Date.now() - this.lastRefresh > 60_000) {
      this.lastRefresh = Date.now();
      const response = await fetch(this.options.jwksUrl, { signal: AbortSignal.timeout(2_000) });
      if (!response.ok) throw new Error(`JWKS fetch failed: ${response.status}`);
      const { keys } = (await response.json()) as { keys: Jwk[] };
      this.keys = new Map(
        keys
          .filter((k) => k.kid && k.kty === "RSA" && (k.use ?? "sig") === "sig")
          .map((k) => [k.kid as string, createPublicKey({ key: k, format: "jwk" })]),
      );
    }
    const key = this.keys.get(kid);
    if (!key) throw new UnauthorizedError("unknown signing key");
    return key;
  }
}
```

The Order service uses the principal for both coarse checks (scope) and fine-grained, data-dependent checks (ownership), and forwards the token when it calls the Payment service:

```typescript
interface Order { id: string; customerId: string; totalCents: number }
declare function loadOrder(id: string): Promise<Order | null>;

const verifier = new AccessTokenVerifier({
  issuer: "https://auth.shop.example.com",
  audience: "shop-internal",
  jwksUrl: "https://auth.shop.example.com/.well-known/jwks.json",
});

export async function getOrder(orderId: string, authorization: string | undefined) {
  let principal: Principal;
  try {
    principal = await verifier.verify(authorization);
  } catch (error) {
    if (error instanceof UnauthorizedError) return { status: 401, body: { error: error.message } };
    throw error;
  }
  if (!principal.scopes.has("orders:read")) return { status: 403, body: { error: "insufficient scope" } };

  const order = await loadOrder(orderId);
  const isOwner = order?.customerId === principal.subject;
  const isSupport = principal.roles.includes("support-agent");
  // Same answer for "not yours" and "does not exist", so IDs cannot be probed.
  if (!order || (!isOwner && !isSupport)) return { status: 404, body: { error: "order not found" } };

  const paymentResponse = await fetch(`http://payments.internal/payments?orderId=${encodeURIComponent(order.id)}`, {
    headers: { authorization: `Bearer ${principal.token}` },
    signal: AbortSignal.timeout(1_000),
  });
  const payment = paymentResponse.ok ? await paymentResponse.json() : null;
  return { status: 200, body: { ...order, payment } };
}
```

In a real system, the verification call lives in your [Microservice Chassis](../microservice-chassis/) as middleware, so no service can forget it.

## When to use

- Requests pass through several services and each needs to know the original caller.
- Authorization depends on data owned by individual services, such as resource ownership or tenant membership.
- You want authentication (login, multi-factor, session handling) implemented once, at the edge or in an identity provider.
- Per-request calls to a central session store would be a latency or availability bottleneck.
- You are adopting OAuth 2.0 and OpenID Connect and want internal services to act as standard resource servers.

## When to not use

- A single service sits behind the gateway. Its own session handling is simpler.
- You need instant revocation on every request (for example, high-value financial operations). Use opaque tokens with introspection, very short lifetimes, or an additional check for those operations.
- You want to grant direct, time-limited access to one specific resource such as a file in storage. That is the [Valet Key](../valet-key/) pattern, not identity propagation.
- The caller is another service acting on its own behalf, not a user. Use service credentials (mutual TLS, client credentials) rather than forwarding a user token.
- You plan to put sensitive personal data into the token. JWT payloads are encoded, not encrypted.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Authentication happens once; services never see passwords or sessions | Self-contained tokens are hard to revoke before they expire |
| Local verification: no identity service call per request | Every service must verify correctly; one lax service is a hole |
| Each service enforces its own domain-specific rules | Token size grows with claims and travels on every hop |
| Standard formats and libraries (OAuth 2.0, JWT, JWKS) | Key rotation and clock skew need operational care |
| Works naturally with zero trust networking | Forwarded tokens carry broad authority deep into the system |

The central tension is between autonomy and control. Signed tokens let services verify callers independently and quickly, which is what makes the pattern scale. That same independence means revocation and policy changes do not take effect until tokens expire. Short lifetimes (minutes), refresh at the edge, and narrow audiences are how you buy back control without losing the speed.

## Implementation notes

- **Pin the algorithm.** Accept only the algorithms you issue. The "none" algorithm and HMAC-with-public-key confusion attacks have bitten many JWT libraries; RFC 8725 lists the pitfalls.
- **Check audience.** A token minted for one system should not work on another. Use specific audiences per service or service group.
- **Keep internal tokens short-lived** and mint them at the gateway, so external token lifetimes do not leak inward.
- **Narrow tokens as they travel.** OAuth 2.0 Token Exchange (RFC 8693) lets a service trade a broad token for one scoped to the downstream call, limiting the damage of a [confused deputy](https://en.wikipedia.org/wiki/Confused_deputy_problem).
- **Consider sender-constrained tokens.** Mutual TLS binding (RFC 8705) or DPoP (RFC 9449) make a stolen token useless without the matching key.
- **Never log tokens.** Redact the `Authorization` header in the chassis logger.
- **Authenticate services too.** User tokens say who asked; mutual TLS, often provided by a [Service Mesh](../service-mesh/), says which workload is calling.

## Known uses

- OAuth 2.0 resource servers in Spring Security, ASP.NET Core, and similar frameworks validate JWT access tokens against an issuer's JWKS in exactly this way.
- Cloud identity providers such as Microsoft Entra ID, Auth0, Okta, and Keycloak issue JWT access tokens intended for this kind of local validation.
- Istio's `RequestAuthentication` policy validates JWTs at each workload's sidecar, moving verification out of application code.

## Related patterns

- [API Gateway](../api-gateway/): the component that authenticates clients and attaches the token.
- [Gateway Offloading](../gateway-offloading/): moves shared concerns such as TLS termination and authentication to the gateway; Access Token is how the result of that authentication reaches the services.
- [Federated Identity](../federated-identity/): delegates authentication to an external identity provider, which typically issues the tokens this pattern propagates.
- [Gatekeeper](../gatekeeper/): a dedicated host that validates and sanitizes requests before they reach services; it guards the perimeter, whereas Access Token carries identity past it.
- [Valet Key](../valet-key/): a token that grants a client direct, restricted access to a single resource, not a statement of the caller's identity.
- [Microservice Chassis](../microservice-chassis/): the natural home for token verification middleware.
- [Service Mesh](../service-mesh/): adds workload identity with mutual TLS and can validate tokens at the sidecar.

## References and further reading

- Chris Richardson, "Pattern: Access token", microservices.io. <https://microservices.io/patterns/security/access-token.html>
- Chris Richardson, *Microservices Patterns: With examples in Java*, Manning, 2018, chapter 11, section on security. <https://www.manning.com/books/microservices-patterns>
- D. Hardt (editor), "The OAuth 2.0 Authorization Framework", RFC 6749, IETF, 2012. <https://www.rfc-editor.org/rfc/rfc6749>
- M. Jones, J. Bradley, and N. Sakimura, "JSON Web Token (JWT)", RFC 7519, IETF, 2015. <https://www.rfc-editor.org/rfc/rfc7519>
- V. Bertocci, "JSON Web Token (JWT) Profile for OAuth 2.0 Access Tokens", RFC 9068, IETF, 2021. <https://www.rfc-editor.org/rfc/rfc9068>
- Y. Sheffer, D. Hardt, and M. Jones, "JSON Web Token Best Current Practices", RFC 8725, IETF, 2020. <https://www.rfc-editor.org/rfc/rfc8725>
- M. Jones and others, "OAuth 2.0 Token Exchange", RFC 8693, IETF, 2020. <https://www.rfc-editor.org/rfc/rfc8693>
- J. Richer (editor), "OAuth 2.0 Token Introspection", RFC 7662, IETF, 2015. <https://www.rfc-editor.org/rfc/rfc7662>
- OWASP, "Microservices Security Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/Microservices_Security_Cheat_Sheet.html>
- Microsoft, "Federated Identity pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/federated-identity>
