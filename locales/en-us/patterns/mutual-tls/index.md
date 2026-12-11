---
title: Mutual TLS
slug: mutual-tls
category: security
kind: pattern
summary: Have both ends of a TLS connection present and verify X.509 certificates, so the server knows which workload is calling before it reads a single byte of the request.
aliases:
  - mTLS
  - Two-Way TLS
  - TLS Client Authentication
  - Mutual Authentication
tags:
  - authentication
  - transport-security
  - zero-trust
  - service-to-service
related:
  - zero-trust-architecture
  - service-mesh
  - sidecar
  - api-key
  - access-token
  - secrets-management
  - gateway-offloading
  - principle-of-least-privilege
---

# Mutual TLS

## Summary

In ordinary [Transport Layer Security](https://en.wikipedia.org/wiki/Transport_Layer_Security) (TLS), only the server proves its identity with a certificate. In mutual TLS (mTLS), the client also presents a certificate and proves it holds the matching private key during the handshake. The server can then authenticate and authorize the calling workload from a cryptographic identity, with no shared secret crossing the wire.

## Also known as

mTLS, two-way TLS, TLS client authentication, client certificate authentication. It is a specific case of [mutual authentication](https://en.wikipedia.org/wiki/Mutual_authentication).

## Intent

Authenticate both parties of a connection with keys that never leave their owners, so that only known workloads can talk to each other, and the identity used for authorization is bound to the encrypted channel itself.

## Problem

Your payments service runs in a cluster alongside forty other services. Today it trusts any request that arrives on the internal network, because "only our services can reach it". Then a vulnerability in a marketing analytics container gives an attacker a shell inside the cluster. From there, they call the payments service's internal refund endpoint directly. Nothing stops them, because the network was the only check.

You try adding shared API keys between services. Now there are hundreds of long-lived secrets in environment variables, every service that holds a key can impersonate the owner of that key, keys are rarely rotated because rotation means coordinated redeploys, and a key captured from a log works from anywhere. You still have no strong answer to "which workload is this, really?"

What you want is for each workload to have its own identity, proven with a private key it never sends anywhere, automatically rotated, and checked on every connection.

## Context and forces

- **The network is not a trust boundary.** Lateral movement after one compromised workload is the common path in real breaches. [Zero Trust Architecture](../zero-trust-architecture/) assumes the attacker is already inside.
- **Bearer secrets can be replayed.** A token or key that is sent on every request can be stolen in transit, from logs, or from memory dumps, and then used elsewhere.
- **Encryption is already needed.** Traffic between services carries personal and payment data, so you are deploying TLS anyway.
- **Certificates expire and must rotate.** Short lifetimes limit damage from a stolen key but demand fully automated issuance and reload.
- **Operating a PKI is hard.** A [public key infrastructure](https://en.wikipedia.org/wiki/Public_key_infrastructure) needs a protected root, issuance, revocation or short lifetimes, and monitoring.
- **Some hops break end-to-end TLS.** Load balancers and gateways that terminate TLS see the client certificate; services behind them do not, unless identity is forwarded securely.

## Solution

Give each workload an [X.509](https://en.wikipedia.org/wiki/X.509) certificate issued by a private [certificate authority](https://en.wikipedia.org/wiki/Certificate_authority) (CA) you control. The certificate names the workload, for example with a SPIFFE ID in the subject alternative name such as `spiffe://prod.example.com/ns/payments/sa/refund-worker`. Configure every server to request a client certificate, to reject connections whose certificate does not chain to your CA, and then to authorize the peer by the identity in its certificate. Configure every client to present its certificate and to verify the server's in the usual way.

During the TLS 1.3 handshake (RFC 8446), the server sends a CertificateRequest; the client replies with its certificate and a CertificateVerify message, a signature over the handshake transcript made with its private key. That signature proves possession of the key for this specific connection, so a captured certificate alone is useless.

The participants are:

- **Certificate authority**: issues short-lived workload certificates after verifying the workload's identity (through platform attestation such as a Kubernetes service account).
- **Workload identity agent**: fetches, renews, and delivers certificates and keys to the workload, so private keys are generated locally and never copied around.
- **Client workload**: presents its certificate and verifies the server's.
- **Server workload**: requires a client certificate, validates the chain, extracts the identity, and applies an authorization policy.
- **Authorization policy**: maps client identities to what they may call, following the [Principle of Least Privilege](../principle-of-least-privilege/).

mTLS answers "which workload is this?" It does not, by itself, answer "on behalf of which user?" For that, carry an [Access Token](../access-token/) inside the mTLS channel. RFC 8705 goes further and binds OAuth access tokens to the client certificate, so a stolen token cannot be used without the matching private key.

## Structure

```mermaid
sequenceDiagram
    participant CA as Internal CA
    participant Agent as Identity agent
    participant Client as refund-worker
    participant Server as payments-api
    Agent->>CA: attest workload, request certificate
    CA-->>Agent: short-lived certificate (24 h)
    Agent-->>Client: certificate and key
    Client->>Server: ClientHello
    Server-->>Client: server certificate, CertificateRequest
    Client->>Server: client certificate, CertificateVerify (signature)
    Server->>Server: verify chain to CA, extract SPIFFE ID, check policy
    Client->>Server: POST /refunds (encrypted)
    Server-->>Client: 201 or 403
```

An identity agent obtains a short-lived certificate for each workload from the internal CA. When the refund worker connects, both sides exchange certificates and prove key possession inside the handshake. The payments API validates the client's chain, reads the workload identity from the certificate, and only then decides whether this identity may call this endpoint.

## Example

This TypeScript server requires client certificates from the internal CA, maps the SPIFFE ID in the certificate to an allowlist per route, and reloads certificates from disk when the identity agent rotates them.

```typescript
import { readFileSync, watch } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:https";
import type { TLSSocket } from "node:tls";

const CERT_DIR = "/var/run/identity";

function tlsMaterial() {
  return {
    key: readFileSync(`${CERT_DIR}/svc.key`),
    cert: readFileSync(`${CERT_DIR}/svc.crt`),
    ca: readFileSync(`${CERT_DIR}/bundle.crt`), // internal CA only, not public roots
  };
}

// Which workload identities may call which routes.
const POLICY: Record<string, readonly string[]> = {
  "POST /v1/refunds": ["spiffe://prod.example.com/ns/payments/sa/refund-worker"],
  "GET /v1/payments": [
    "spiffe://prod.example.com/ns/payments/sa/refund-worker",
    "spiffe://prod.example.com/ns/orders/sa/checkout",
  ],
};

function peerIdentity(req: IncomingMessage): string | null {
  const socket = req.socket as TLSSocket;
  if (!socket.authorized) return null;
  const san = socket.getPeerCertificate().subjectaltname ?? "";
  const uris = san.split(", ").filter((entry) => entry.startsWith("URI:spiffe://"));
  return uris.length === 1 ? uris[0].slice("URI:".length) : null; // exactly one identity
}

function handle(req: IncomingMessage, res: ServerResponse) {
  const caller = peerIdentity(req);
  const route = `${req.method} ${req.url?.split("?")[0]}`;
  const allowed = POLICY[route];

  if (!caller) {
    res.writeHead(401).end();
    return;
  }
  if (!allowed?.includes(caller)) {
    console.warn(JSON.stringify({ event: "authz.denied", caller, route }));
    res.writeHead(403).end();
    return;
  }
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify({ ok: true, caller }));
}

const server = createServer(
  {
    ...tlsMaterial(),
    requestCert: true,         // ask every client for a certificate
    rejectUnauthorized: true,  // fail the handshake if it does not chain to our CA
    minVersion: "TLSv1.3",
  },
  handle,
);

// Certificates live for hours; pick up renewed files without restarting.
let reloadTimer: NodeJS.Timeout | undefined;
watch(CERT_DIR, () => {
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => server.setSecureContext(tlsMaterial()), 500);
});

server.listen(8443);
```

The calling side presents its own certificate through an agent and verifies the server against the same internal CA bundle. Pinning `servername` makes hostname verification explicit.

```typescript
import { Agent, request } from "node:https";
import { readFileSync } from "node:fs";

const agent = new Agent({
  key: readFileSync("/var/run/identity/svc.key"),
  cert: readFileSync("/var/run/identity/svc.crt"),
  ca: readFileSync("/var/run/identity/bundle.crt"),
  minVersion: "TLSv1.3",
  keepAlive: true,
});

export function requestRefund(paymentId: string, amountCents: number): Promise<number> {
  const body = JSON.stringify({ paymentId, amountCents });
  return new Promise((resolve, reject) => {
    const req = request(
      {
        host: "payments-api.payments.svc",
        servername: "payments-api.payments.svc",
        port: 8443,
        path: "/v1/refunds",
        method: "POST",
        agent,
        headers: { "content-type": "application/json", "content-length": Buffer.byteLength(body) },
      },
      (res) => {
        res.resume();
        res.on("end", () => resolve(res.statusCode ?? 0));
      },
    );
    req.on("error", reject);
    req.end(body);
  });
}
```

Two choices matter. The server trusts only the internal CA bundle, never the public web roots; otherwise anyone with a certificate from a public CA could connect. And authorization uses the full workload identity from the subject alternative name rather than the common name, which is ambiguous and deprecated for this purpose. In production, a long-lived client agent also needs to be rebuilt when its certificate rotates; a [Service Mesh](../service-mesh/) sidecar removes that concern from application code entirely.

## When to use

- Service-to-service traffic inside a platform where you want workload identity and encryption on every hop, as part of a zero trust posture.
- Business-to-business APIs where partners can manage certificates, for example open banking and payment networks.
- Devices in the field (IoT sensors, point-of-sale terminals) that receive a certificate at manufacturing or enrollment.
- OAuth deployments that need sender-constrained tokens, using RFC 8705 to bind tokens to a client certificate.
- Connections to databases, message brokers, and caches that support certificate-based client authentication.

## When to not use

- For browser-based applications with ordinary users. Client certificates in browsers have poor usability; use sessions with [Multi-Factor Authentication](../multi-factor-authentication/) instead.
- For public APIs with many small, independent consumers who cannot run certificate lifecycle tooling. [API Keys](../api-key/) or OAuth client credentials are far easier to adopt.
- When you have no automation for issuance and rotation. Hand-managed certificates with one-year lifetimes cause outages when they expire and offer weak protection when stolen.
- As the only authorization layer when calls act for end users. mTLS identifies the calling service, not the person; add tokens that carry user context.
- When TLS is terminated at an intermediary you cannot configure to verify and forward client identity safely.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Proof of possession: a stolen certificate is useless without the private key | Requires a PKI: CA protection, issuance, rotation, trust bundle distribution |
| No shared secrets sent on the wire or stored in configuration | Certificate expiry is a classic cause of outages |
| Encryption and authentication in one mechanism | Debugging handshake failures is harder than reading a 401 |
| Identity is checked before any request bytes reach application code | TLS-terminating proxies break end-to-end identity unless carefully configured |
| Short-lived certificates limit the blast radius of key theft | Identifies workloads, not users; still needs tokens for user context |

The central tension is strength against operational burden. mTLS gives you about the strongest practical service identity available, but only if certificates are short-lived and rotated automatically, and that automation is a real system to build or adopt. Teams that adopt mTLS without it end up with long-lived certificates copied around like passwords, which gives them the cost of a PKI with the security of an API key. If you cannot automate, start with a mesh or a platform identity system that does it for you.

## Implementation notes

- **Automate the lifecycle.** Use a workload identity system such as SPIFFE/SPIRE, cert-manager, or a service mesh's built-in CA. Aim for certificate lifetimes measured in hours or days.
- **Use a dedicated trust bundle.** Trust only your internal CA (and its rotation successor) for client certificates. Publish both old and new roots during CA rotation.
- **Authorize on the subject alternative name.** Match exact URI or DNS SANs. Reject certificates with zero or multiple workload identities.
- **Handle termination deliberately.** If a gateway terminates mTLS, have it forward the verified identity in a header it overwrites on every request, and make the backend accept that header only from the gateway, ideally over another mTLS hop. This is a form of [Gateway Offloading](../gateway-offloading/).
- **Protect the private keys.** Generate them on the workload, keep them in memory or a tmpfs volume, and never put them in images or Git. Long-lived CA keys belong in a hardware security module, managed through [Secrets Management](../secrets-management/).
- **Watch expiry.** Export the remaining lifetime of every certificate as a metric and alert well before it hits zero.
- **Test failure paths.** Integration tests should prove that no certificate, an expired certificate, a certificate from another CA, and a valid but unauthorized identity are all rejected.

## Known uses

- Istio and Linkerd enable mTLS between meshed workloads automatically, issuing and rotating workload certificates through their own CAs.
- SPIFFE defines a standard workload identity format (SPIFFE IDs and SVIDs), and SPIRE is its reference implementation.
- Envoy proxy supports client certificate validation, SAN matching, and forwarding client certificate details to upstreams.
- Amazon API Gateway and Azure API Management support mutual TLS for client authentication on public APIs.
- Kubernetes itself uses client certificates for kubelet and administrator authentication to the API server.

## Related patterns

- [Zero Trust Architecture](../zero-trust-architecture/): the broader model; mTLS is its usual mechanism for workload authentication.
- [Service Mesh](../service-mesh/): moves mTLS, certificate rotation, and identity-based policy out of application code.
- [Sidecar](../sidecar/): the deployment shape a mesh uses to terminate and originate mTLS beside each workload.
- [API Key](../api-key/): a simpler bearer credential without proof of possession; good for public consumers, weaker for internal trust.
- [Access Token](../access-token/): carries user and scope context through an mTLS channel, optionally bound to the certificate per RFC 8705.
- [Gateway Offloading](../gateway-offloading/): terminating client mTLS at the edge and forwarding verified identity.
- [Secrets Management](../secrets-management/): protects CA keys and the rare long-lived private keys you cannot avoid.
- [Principle of Least Privilege](../principle-of-least-privilege/): the reason policy maps each identity to the narrowest set of routes.

## References and further reading

- B. Campbell, J. Bradley, N. Sakimura, and T. Lodderstedt, "OAuth 2.0 Mutual-TLS Client Authentication and Certificate-Bound Access Tokens", RFC 8705, IETF, 2020. <https://www.rfc-editor.org/rfc/rfc8705>
- E. Rescorla, "The Transport Layer Security (TLS) Protocol Version 1.3", RFC 8446, IETF, 2018. <https://www.rfc-editor.org/rfc/rfc8446>
- D. Cooper and others, "Internet X.509 Public Key Infrastructure Certificate and Certificate Revocation List (CRL) Profile", RFC 5280, IETF, 2008. <https://www.rfc-editor.org/rfc/rfc5280>
- Scott Rose, Oliver Borchert, Stu Mitchell, and Sean Connelly, *Zero Trust Architecture*, NIST SP 800-207, 2020. <https://doi.org/10.6028/NIST.SP.800-207>
- SPIFFE project, "SPIFFE Overview". <https://spiffe.io/docs/latest/spiffe-about/overview/>
- Istio documentation, "Security" concepts. <https://istio.io/latest/docs/concepts/security/>
- OWASP Cheat Sheet Series, "Transport Layer Security Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/Transport_Layer_Security_Cheat_Sheet.html>
- Amazon Web Services, "Mutual TLS authentication for REST APIs in API Gateway". <https://docs.aws.amazon.com/apigateway/latest/developerguide/rest-api-mutual-tls.html>
- Envoy documentation, "TLS" architecture overview. <https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/security/ssl>
- Wikipedia, "Mutual authentication". <https://en.wikipedia.org/wiki/Mutual_authentication>
