---
title: Gatekeeper
slug: gatekeeper
category: cloud
kind: pattern
summary: Put a dedicated, minimally privileged host in front of your trusted services that validates and sanitizes every request before passing it on, so a compromised edge cannot reach your keys or data directly.
aliases:
  - Gatekeeper host
  - Validating broker
tags:
  - security
  - cloud
  - defense-in-depth
  - distributed-systems
related:
  - valet-key
  - api-gateway
  - gateway-offloading
  - defense-in-depth
  - principle-of-least-privilege
  - zero-trust-architecture
  - input-validation
  - federated-identity
---

# Gatekeeper

## Summary

A gatekeeper is a small, separately deployed host that sits between clients and the services that hold your sensitive data or credentials. It accepts every request, checks and sanitizes it, and forwards only well-formed, authorized requests to the trusted host over a private channel. The gatekeeper itself holds no storage keys and no business logic, so an attacker who breaks into it gains very little.

## Also known as

Gatekeeper host, validating broker. Microsoft's original *Cloud Design Patterns* guidance described the trusted side as the "trusted host" and the gatekeeper as a "broker" between clients and that host.

## Intent

Shrink the [attack surface](https://en.wikipedia.org/wiki/Attack_surface) of the services that matter most by forcing all public traffic through a hardened, minimally privileged intermediary that rejects anything malformed or unauthorized before it gets near secrets or data.

## Problem

Picture an order-management API for a retailer. It runs as a web application exposed to the internet, and the same process holds the connection string for the orders database, the signing key for refund tokens, and a storage account key for invoice PDFs. Every request lands directly on that process.

Now a vulnerability shows up: a deserialization bug in the JSON library, a path traversal in the file download endpoint, or a header-injection flaw in a logging helper. Because the public-facing code and the privileged code are the same process, a single exploit hands the attacker the database credentials and the storage key in one step. There is no second line to cross. The same thing happens with less dramatic problems: a client sends a 200 MB body or deeply nested JSON, and the process that should be serving orders spends its memory parsing garbage.

You could keep patching each endpoint, but the structural issue remains. The component that talks to strangers is the same component that holds the keys.

## Context and forces

- **Public endpoints are attacked constantly.** Any internet-facing process will see malformed input, scanning, and exploit attempts every day.
- **Secrets want to live far from the edge.** Database credentials, signing keys, and storage keys should sit in a process that untrusted input never reaches unfiltered.
- **Validation is repetitive and easy to forget.** Size limits, content-type checks, schema checks, and header hygiene are the same for many endpoints and get skipped when each team writes them by hand.
- **Every hop costs latency and money.** A separate host adds a network round trip, another deployment, and another thing to scale.
- **The gatekeeper is now a choke point.** If it fails or cannot keep up, the whole application is unavailable.
- **Validation in two places drifts.** The gatekeeper and the trusted host must agree on what a valid request looks like, or one will reject what the other accepts.

## Solution

Split the application into two roles that run on different hosts with different privileges.

- **Gatekeeper**: the only component with a public endpoint. It terminates the client connection, authenticates the caller (or verifies a token issued by an identity provider), validates the request shape, enforces size and rate limits, strips or rewrites headers the client should not control, and forwards the cleaned request. It has no access to storage, no secrets beyond what it needs to authenticate itself to the trusted host, and no business logic.
- **Trusted host**: the service that holds data access and secrets. It accepts connections only from the gatekeeper, over an internal network or with [mutual TLS](https://en.wikipedia.org/wiki/Mutual_authentication), and never directly from clients.
- **Private channel**: the network path between the two, locked down with network rules so that nothing else can reach the trusted host.
- **Client**: anything on the outside, trusted or not.

The point is isolation. If the gatekeeper is compromised, the attacker holds a box that can only send the trusted host the same narrow set of requests the gatekeeper was already allowed to send. The trusted host still validates its own inputs (this is [Defense in Depth](../defense-in-depth/), not a replacement for it), but it no longer faces the open internet.

## Structure

```mermaid
flowchart LR
    C[Client] -->|HTTPS, untrusted| G[Gatekeeper<br/>validate, sanitize,<br/>authenticate]
    G -->|rejected| C
    G -->|private network, mTLS| T[Trusted host<br/>business logic]
    T --> DB[(Orders database)]
    T --> S[(Invoice storage)]
    KV[Secrets] -.-> T
```

The client only ever sees the gatekeeper. The gatekeeper either rejects a request with a generic error or forwards a normalized version of it across the private channel. Only the trusted host can read secrets and reach the data stores. Network rules, not just code, enforce that the trusted host accepts traffic from nowhere but the gatekeeper.

## Example

The gatekeeper below uses the web-standard `Request` and `Response` types (available in Node.js 18 and later, Deno, and Bun). It handles a refund endpoint: it checks method and path against an allowlist, caps body size, validates the JSON shape, verifies the caller's token through an injected verifier, and forwards a rebuilt request with its own service credential. It never forwards client headers blindly.

```typescript
type Route = {
  method: "GET" | "POST";
  pattern: RegExp;
  maxBodyBytes: number;
  validate?: (body: unknown) => string | null; // returns an error message or null
  requiredScope: string;
};

interface Caller { subject: string; scopes: readonly string[] }

interface GatekeeperConfig {
  trustedBaseUrl: string;                 // internal address, unreachable from the internet
  serviceToken: () => Promise<string>;    // short-lived credential for gatekeeper -> trusted host
  verifyCaller: (bearer: string) => Promise<Caller | null>;
  routes: readonly Route[];
  log: (event: Record<string, unknown>) => void;
}

const validateRefund = (body: unknown): string | null => {
  if (typeof body !== "object" || body === null) return "body must be an object";
  const { orderId, amountCents, reason } = body as Record<string, unknown>;
  if (typeof orderId !== "string" || !/^ord_[a-z0-9]{12}$/.test(orderId)) return "invalid orderId";
  if (!Number.isInteger(amountCents) || (amountCents as number) <= 0 || (amountCents as number) > 500_000) {
    return "amountCents out of range";
  }
  if (typeof reason !== "string" || reason.length > 500) return "invalid reason";
  return null;
};

export function createGatekeeper(config: GatekeeperConfig) {
  const reject = (status: number, requestId: string) =>
    new Response(JSON.stringify({ error: status === 401 ? "unauthorized" : "bad request", requestId }), {
      status,
      headers: { "content-type": "application/json" },
    });

  return async function handle(request: Request): Promise<Response> {
    const requestId = crypto.randomUUID();
    const url = new URL(request.url);
    const route = config.routes.find((r) => r.method === request.method && r.pattern.test(url.pathname));
    if (!route) return reject(404, requestId);

    const auth = request.headers.get("authorization") ?? "";
    const caller = auth.startsWith("Bearer ") ? await config.verifyCaller(auth.slice(7)) : null;
    if (!caller) return reject(401, requestId);
    if (!caller.scopes.includes(route.requiredScope)) return reject(403, requestId);

    let body: string | undefined;
    if (request.method === "POST") {
      if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return reject(415, requestId);
      const raw = await request.arrayBuffer();
      if (raw.byteLength > route.maxBodyBytes) return reject(413, requestId);
      let parsed: unknown;
      try {
        parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw));
      } catch {
        return reject(400, requestId);
      }
      const problem = route.validate?.(parsed);
      if (problem) {
        config.log({ requestId, subject: caller.subject, rejected: problem });
        return reject(400, requestId);
      }
      body = JSON.stringify(parsed); // re-serialize: forward only what we parsed
    }

    // Build a fresh request. Client headers such as X-Forwarded-For or X-Internal-User are not copied.
    const upstream = await fetch(new URL(url.pathname + url.search, config.trustedBaseUrl), {
      method: request.method,
      body,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${await config.serviceToken()}`,
        "x-request-id": requestId,
        "x-caller-subject": caller.subject,
      },
      signal: AbortSignal.timeout(5_000),
    });

    // Do not leak internal error details to the outside.
    if (upstream.status >= 500) return reject(502, requestId);
    return new Response(upstream.body, {
      status: upstream.status,
      headers: { "content-type": upstream.headers.get("content-type") ?? "application/json", "x-request-id": requestId },
    });
  };
}
```

Wiring it up for the refund service looks like this:

```typescript
declare function verifyJwt(token: string): Promise<Caller | null>;
declare function fetchManagedIdentityToken(audience: string): Promise<string>;

const gatekeeper = createGatekeeper({
  trustedBaseUrl: "https://orders.internal.example:8443",
  serviceToken: () => fetchManagedIdentityToken("api://orders-internal"),
  verifyCaller: verifyJwt,
  log: (event) => console.info(JSON.stringify(event)),
  routes: [
    { method: "GET", pattern: /^\/orders\/ord_[a-z0-9]{12}$/, maxBodyBytes: 0, requiredScope: "orders.read" },
    { method: "POST", pattern: /^\/refunds$/, maxBodyBytes: 4_096, validate: validateRefund, requiredScope: "refunds.write" },
  ],
});

// In Deno or Bun: Deno.serve(gatekeeper) or Bun.serve({ fetch: gatekeeper }).
```

A few choices are deliberate. The route table is an allowlist, so an endpoint nobody registered is unreachable. The body is parsed and re-serialized, so tricks that rely on duplicate keys or odd encodings do not survive the trip. The gatekeeper authenticates to the trusted host with its own short-lived token, and the trusted host still authorizes the action for `x-caller-subject`, which it can believe only because the network lets nobody else set that header.

## When to use

- Your application handles sensitive data or holds high-value secrets (payment, health, identity) and is exposed to the public internet.
- You must meet a compliance or audit requirement that calls for isolating internet-facing components from data stores.
- Many endpoints need the same validation and sanitization rules, and you want them applied consistently in one place.
- You run a distributed system where a single compromised edge node must not be able to reach storage or key vaults directly.
- You accept traffic from partners or devices you do not control and want a hardened buffer between them and your core services.

## When to not use

- Internal tools on a private network with a small, trusted user base, where the extra hop buys little.
- Latency-critical paths where an additional network round trip is unacceptable and the trusted host already validates thoroughly.
- When an existing [API Gateway](../api-gateway/) or web application firewall already enforces the same rules and runs isolated from your secrets. Adding a second gatekeeper behind it only duplicates work.
- When clients need direct access to large binary objects. Hand them a scoped, time-limited token with [Valet Key](../valet-key/) instead of streaming gigabytes through a validator.
- As a substitute for validation inside the trusted host. If you are tempted to remove checks from the trusted host because "the gatekeeper does it", you have lost the defense in depth that justified the pattern.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Secrets and storage are unreachable from the public edge | Extra network hop adds latency to every request |
| Compromising the gatekeeper yields little | Another service to deploy, patch, monitor, and scale |
| Central, consistent request validation and sanitization | Single point of failure unless run redundantly |
| Malformed and oversized requests never consume trusted-host resources | Validation rules can drift from the trusted host's expectations |
| Clear audit point for every external request | Teams may wrongly treat the gatekeeper as the only line of defense |

The central tension is isolation versus cost. Each separation you add (separate process, separate host, separate network, separate identity) makes a breach harder to escalate, and each also adds latency, operational load, and a component that can fail. Decide based on what a compromise of the edge would expose. If the answer is "the payments database", pay for the isolation. If it is "a read-only product catalog", a well-configured gateway is probably enough.

## Implementation notes

- **Enforce isolation in the network, not only in code.** Place the trusted host on a private subnet or behind a private endpoint, and allow inbound traffic only from the gatekeeper's identity or address range. Otherwise an attacker can simply go around it.
- **Run the gatekeeper with the [Principle of Least Privilege](../principle-of-least-privilege/).** No storage keys, no database credentials, no write access to configuration. Use a managed identity or short-lived token to call the trusted host.
- **Prefer allowlists.** Register the routes, methods, content types, and fields you accept. Denylists of "bad" input lose to the next encoding trick.
- **Rebuild requests rather than forwarding them.** Copy only the headers you mean to pass. Strip anything that downstream services might interpret as trusted, such as identity or forwarding headers.
- **Return boring errors.** Map internal failures to generic responses with a correlation ID; log the detail on the inside.
- **Scale and replicate it.** Run several gatekeeper instances behind a load balancer, and watch its latency as closely as the trusted host's.
- **Keep it thin.** The moment business logic creeps into the gatekeeper, it needs data access, and the isolation is gone.
- **Test with hostile input.** Fuzz the gatekeeper with oversized bodies, invalid UTF-8, deeply nested JSON, and unexpected methods, and assert that nothing reaches the trusted host.

## Known uses

- Microsoft documents the Gatekeeper pattern in the Azure Architecture Center and implements the network side with private endpoints, virtual network rules, and managed identities.
- Web application firewalls such as the OWASP ModSecurity Core Rule Set, AWS WAF, and Azure Web Application Firewall perform the request-inspection half of the gatekeeper role in front of applications.
- Many payment systems keep the card data environment behind a separate tokenizing tier, so that only a small, audited component ever sees raw card numbers, which narrows the scope of PCI DSS (Payment Card Industry Data Security Standard) assessments.

## Related patterns

- [Valet Key](../valet-key/): gives clients a narrow, time-limited token for direct storage access; Gatekeeper keeps them away from storage entirely. They often appear together.
- [API Gateway](../api-gateway/): a general single entry point for routing, composition, and cross-cutting concerns; a gatekeeper is narrower and is defined by its isolation from secrets.
- [Gateway Offloading](../gateway-offloading/): moves shared concerns like TLS and authentication to a gateway for convenience; Gatekeeper moves validation to a separate host for security.
- [Defense in Depth](../defense-in-depth/): the principle the gatekeeper serves; it adds one layer and must not replace the others.
- [Principle of Least Privilege](../principle-of-least-privilege/): the gatekeeper holds only the permissions it needs to forward requests.
- [Zero Trust Architecture](../zero-trust-architecture/): treats every hop as untrusted, which pushes you to authenticate the gatekeeper-to-host channel as well.
- [Input Validation](../input-validation/): the core activity the gatekeeper performs on behalf of the trusted host.
- [Federated Identity](../federated-identity/): lets the gatekeeper verify tokens issued by an external identity provider rather than storing credentials.

## References and further reading

- Microsoft, "Gatekeeper pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gatekeeper>
- Alex Homer, John Sharp, Larry Brader, Masashi Narumoto, and Trent Swanson, *Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*, Microsoft patterns & practices, 2014. The original catalog that introduced the pattern.
- Microsoft, "Valet Key pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/valet-key>
- Jerome H. Saltzer and Michael D. Schroeder, "The Protection of Information in Computer Systems", *Proceedings of the IEEE*, 1975. The source of least privilege and related design principles.
- Scott Rose, Oliver Borchert, Stu Mitchell, and Sean Connelly, *Zero Trust Architecture*, NIST Special Publication 800-207, 2020. <https://csrc.nist.gov/pubs/sp/800/207/final>
- OWASP Foundation, "OWASP Top Ten". <https://owasp.org/www-project-top-ten/>
- OWASP Foundation, "Input Validation Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html>
- Wikipedia, "Defense in depth (computing)". <https://en.wikipedia.org/wiki/Defense_in_depth_(computing)>
