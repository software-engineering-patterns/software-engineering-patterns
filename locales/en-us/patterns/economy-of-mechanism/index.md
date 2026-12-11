---
title: Economy of Mechanism
slug: economy-of-mechanism
category: security
kind: pattern
summary: Keep security mechanisms as small and simple as possible, so that they can be reviewed, tested, and trusted.
aliases:
  - Keep the Security Mechanism Simple
  - Minimize the Trusted Computing Base
tags:
  - security
  - simplicity
  - design
  - saltzer-schroeder
related:
  - keep-it-simple
  - complete-mediation
  - defense-in-depth
  - open-design
  - fail-safe-defaults
  - galls-law
  - privilege-separation
---

# Economy of Mechanism

## Summary

Economy of mechanism asks you to keep the design of security-relevant code as small and simple as possible. Security flaws are usually in paths nobody exercises in normal use, so they are found only by careful review and testing, and those work only on code small enough to understand completely. Every option, legacy mode, and clever generalization in a security mechanism is another place for an attacker to look.

## Also known as

Keep the Security Mechanism Simple. Minimize the [trusted computing base](https://en.wikipedia.org/wiki/Trusted_computing_base) (TCB), which is the same idea applied to the set of components whose correctness security depends on.

## Intent

Make security mechanisms small enough to inspect line by line, test exhaustively, and reason about with confidence, by removing every feature and path that the protection does not strictly need.

## Problem

A payments platform sends webhooks to merchants and receives webhooks from its card processor. The verification code for incoming webhooks started small: compute an HMAC (hash-based message authentication code) of the body and compare it with a header. Then requirements arrived one by one. A processor that sent signatures in a different header. A second hash algorithm "for flexibility". A base64 variant as well as hex. A legacy mode for one old partner that skipped verification when a `X-Legacy-Partner` header was present. A feature flag to disable verification in staging, read from an environment variable that also exists in production. Retry logic that re-parsed the body after a JSON normalization step, so the bytes verified were not the bytes signed.

Each addition was reasonable in isolation. Together they produced 400 lines with a dozen paths, most of which run only in rare circumstances. A tester checking "valid signature accepted, invalid rejected" exercises two of them. An attacker needs to find just one path where verification is skipped or weakened, and the legacy header, the staging flag, and the normalization step each offer one.

Saltzer and Schroeder named this principle in 1975 for exactly this reason. Ordinary use of a system exercises the paths that grant legitimate access; it does not exercise the paths that should refuse illegitimate access. Errors in those paths stay invisible until someone looks for them, and line-by-line inspection is practical only when there are few lines.

## Context and forces

- **Requirements accumulate.** Every partner, edge case, and migration asks for one more option.
- **Generality feels like quality.** Configurable algorithms, pluggable formats, and fallbacks look like good engineering in feature code.
- **Rare paths are untested paths.** Code that runs once a month is the code nobody has looked at recently.
- **Complexity hides interactions.** Two individually safe options can combine into an unsafe one.
- **Some complexity is necessary.** Key rotation, algorithm migration, and backward compatibility are real needs, and pretending otherwise pushes complexity elsewhere.
- **Simplicity takes effort.** Saying no to an option, or deleting a legacy mode, costs negotiation time.

## Solution

Treat the security mechanism as a separate, small component and defend its smallness actively:

- **Isolate it.** Put the security-critical logic (authentication, authorization, signature checks, sandbox boundaries) in a small module with a narrow interface, separate from the feature code around it.
- **Support one way.** One algorithm, one format, one header, one code path. Add a second only when a concrete requirement demands it, and remove the first when the migration ends.
- **Delete options instead of defaulting them off.** A disabled insecure mode is still a mode, reachable by a misconfiguration.
- **Prefer well-understood primitives.** Use a standard library's constant-time comparison and HMAC rather than writing your own.
- **Make it testable completely.** The mechanism should be small enough that you can enumerate its paths and test each one, including every refusal.

The participants are:

- **Security mechanism**: the small module that makes the protection decision.
- **Interface**: the narrow surface through which the rest of the system uses it.
- **Feature code**: everything else, which may be as rich as it needs, because it is outside the trusted base.

## Structure

```mermaid
flowchart LR
    subgraph Untrusted["Feature code (large, changes often)"]
        Handler["Webhook handler"]
        Parsing["JSON parsing and business logic"]
    end
    subgraph TCB["Security mechanism (small, changes rarely)"]
        Verify["verifyWebhook(rawBody, headers, now)"]
    end
    Handler -->|raw bytes, headers| Verify
    Verify -->|verified or rejected| Handler
    Handler -->|only after verification| Parsing
```

The handler passes raw bytes and headers to a single verification function and acts on a yes or no. Parsing, routing, and business logic happen only after verification succeeds, so none of their complexity sits inside the trusted base.

## Example

Here is the webhook verifier after the team applied economy of mechanism. It supports one algorithm, one header, one encoding, and two secrets only during rotation. It verifies the raw bytes received, before any parsing.

```typescript
import { createHmac, timingSafeEqual } from "node:crypto";

export type VerifyResult = { ok: true } | { ok: false; reason: "missing-header" | "malformed-header" | "stale" | "bad-signature" };

const HEADER = "x-signature";        // format: t=<unix seconds>,v1=<hex sha256 hmac>
const TOLERANCE_SECONDS = 300;

export function verifyWebhook(
  rawBody: Uint8Array,
  headers: Readonly<Record<string, string | undefined>>,
  secrets: readonly string[],         // current secret, plus the previous one during rotation
  nowSeconds: number,
): VerifyResult {
  const header = headers[HEADER];
  if (!header) return { ok: false, reason: "missing-header" };

  const match = /^t=(\d{1,12}),v1=([0-9a-f]{64})$/.exec(header);
  if (!match) return { ok: false, reason: "malformed-header" };

  const timestamp = Number(match[1]);
  if (Math.abs(nowSeconds - timestamp) > TOLERANCE_SECONDS) return { ok: false, reason: "stale" };

  const received = Buffer.from(match[2], "hex");
  for (const secret of secrets) {
    const expected = createHmac("sha256", secret).update(`${timestamp}.`).update(rawBody).digest();
    if (timingSafeEqual(expected, received)) return { ok: true };
  }
  return { ok: false, reason: "bad-signature" };
}
```

The handler uses it as a gate before anything else touches the payload.

```typescript
interface IncomingRequest { rawBody: Uint8Array; headers: Record<string, string | undefined> }
interface PaymentEvent { id: string; type: "charge.succeeded" | "charge.refunded"; chargeId: string }

declare function loadWebhookSecrets(): readonly string[];
declare function handlePaymentEvent(event: PaymentEvent): Promise<void>;

export async function onProcessorWebhook(req: IncomingRequest): Promise<{ status: number }> {
  const result = verifyWebhook(req.rawBody, req.headers, loadWebhookSecrets(), Math.floor(Date.now() / 1000));
  if (!result.ok) {
    console.warn("webhook rejected", { reason: result.reason });
    return { status: 401 };
  }
  const event = JSON.parse(new TextDecoder().decode(req.rawBody)) as PaymentEvent;
  await handlePaymentEvent(event);
  return { status: 200 };
}
```

Because the mechanism is a pure function of four inputs, its tests can cover every path, each refusal included:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

const body = new TextEncoder().encode('{"id":"evt_1","type":"charge.succeeded","chargeId":"ch_9"}');
const sign = (secret: string, t: number) =>
  `t=${t},v1=${createHmac("sha256", secret).update(`${t}.`).update(body).digest("hex")}`;

test("every path of verifyWebhook", () => {
  const now = 1_765_400_000;
  assert.deepEqual(verifyWebhook(body, {}, ["s1"], now), { ok: false, reason: "missing-header" });
  assert.deepEqual(verifyWebhook(body, { "x-signature": "v1=abc" }, ["s1"], now), { ok: false, reason: "malformed-header" });
  assert.deepEqual(verifyWebhook(body, { "x-signature": sign("s1", now - 301) }, ["s1"], now), { ok: false, reason: "stale" });
  assert.deepEqual(verifyWebhook(body, { "x-signature": sign("other", now) }, ["s1"], now), { ok: false, reason: "bad-signature" });
  assert.deepEqual(verifyWebhook(body, { "x-signature": sign("s1", now) }, ["s1"], now), { ok: true });
  assert.deepEqual(verifyWebhook(body, { "x-signature": sign("old", now) }, ["new", "old"], now), { ok: true }); // rotation
});
```

Compare this with the 400-line version. There is no legacy bypass, because the old partner was migrated and the mode deleted. There is no algorithm choice, so no attacker can pick a weaker one. There is no environment flag, so staging and production run the same code, and staging gets its own secret instead. Verification runs on the raw bytes, so no normalization step can make the verified data differ from the signed data. The entire trusted base for webhook authenticity is about 25 lines that a reviewer can read in two minutes.

## When to use

- Authentication, authorization, signature verification, session handling, and any code that decides whether to trust input.
- Sandboxes, parsers at trust boundaries, and anything that handles untrusted data in a privileged context.
- Cryptographic protocol design and configuration, where each extra option has historically been a source of downgrade attacks.
- When reviewing a security component that has grown options, modes, or flags over time.
- When choosing between building a security feature and adopting a small, well-reviewed library.

## When to not use

- Do not apply it to the whole application with the same strictness. Feature code can be as rich as the product needs; the point is to keep it out of the trusted base.
- Do not remove necessary resilience. Key rotation (the two-secret list above) and algorithm migration are real requirements; support them with the smallest mechanism that works, and remove the old path when the migration is done.
- Do not confuse simple with naive. A tiny mechanism that skips replay protection or uses a non-constant-time comparison is small and wrong.
- Do not sacrifice independent layers for minimalism. [Defense in Depth](../defense-in-depth/) adds mechanisms on purpose; keep each layer simple rather than removing layers.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Small mechanisms can be fully reviewed and tested | Some partners and legacy clients lose support |
| Fewer options means fewer downgrade and confusion attacks | Saying no to features needs organizational backing |
| Rare paths disappear instead of hiding bugs | Less flexibility can mean disruptive migrations later |
| Easier to explain, audit, and formally verify | Pushing complexity out of the mechanism can move it to callers |
| Faster incident response: fewer places to look | Simplicity can tempt teams to write their own primitives |

The central tension is between flexibility and assurance. Every option you add to a security mechanism makes it useful to one more caller and harder to trust for all of them. Resolve it by drawing a hard line between the trusted base and everything else: the trusted base stays small and boring, flexibility lives outside it, and any change that grows the trusted base gets a security review with the explicit question "can we meet this need without adding a path?"

## Implementation notes

- **Count paths, not lines.** A short function with six flags is more complex than a longer function with one path.
- **Delete legacy modes on a schedule.** Every compatibility mode should have an owner and an end date.
- **Avoid "disable security" switches.** Use separate credentials per environment instead of a flag that turns checks off.
- **Verify before parsing.** Run the security mechanism on raw input, then parse. Parsers are large and are not part of the trusted base.
- **Reuse standard primitives.** `timingSafeEqual` and `createHmac` are small, reviewed, and maintained. Custom cryptography is the opposite of economy.
- **Relate it to the general principle.** [Keep It Simple](../keep-it-simple/) applies everywhere; economy of mechanism applies it with special force to the code that protects everything else. [Gall's Law](../galls-law/) explains why simple mechanisms that work tend to come first.
- **Split privileged code out.** [Privilege Separation](../privilege-separation/) shrinks the part of a program that runs with authority, which is economy of mechanism at the process level.

## Known uses

- WireGuard was designed with a deliberately small codebase and a single fixed set of cryptographic primitives, in contrast to the configurable cipher suites of IPsec and OpenVPN; its paper cites reviewability as a goal.
- The seL4 microkernel keeps its trusted kernel small enough that its implementation has been formally verified against a specification.
- Daniel J. Bernstein's qmail mail server was structured to minimize the code that handles untrusted input with privilege, and his retrospective on its security argues for eliminating code rather than adding defenses.
- TLS 1.3 removed many options present in earlier versions, including static RSA key exchange and renegotiation, reducing the protocol's attack surface.
- The [Heartbleed](https://en.wikipedia.org/wiki/Heartbleed) vulnerability in OpenSSL was in the implementation of the TLS heartbeat extension, a rarely needed feature, and is often cited as an argument for smaller security mechanisms.

## Related patterns

- [Keep It Simple](../keep-it-simple/): the general design principle; economy of mechanism is its security-critical form.
- [Complete Mediation](../complete-mediation/): the reference monitor that mediates every access must be small enough to verify.
- [Defense in Depth](../defense-in-depth/): the counterweight that adds layers; keep each one economical.
- [Open Design](../open-design/): small mechanisms are easier to publish and for others to review.
- [Fail-Safe Defaults](../fail-safe-defaults/): a small allow path with everything else denied is economy of mechanism in decision logic.
- [Privilege Separation](../privilege-separation/): shrinks the trusted base by splitting a program.
- [Gall's Law](../galls-law/): complex systems that work evolve from simple ones that worked.

## References and further reading

- Jerome H. Saltzer and Michael D. Schroeder, "The Protection of Information in Computer Systems", *Proceedings of the IEEE*, 63(9), 1975. <https://doi.org/10.1109/PROC.1975.9939>
- Bruce Schneier, "A Plea for Simplicity", *Information Security*, November 1999. <https://www.schneier.com/essays/archives/1999/11/a_plea_for_simplicit.html>
- Daniel J. Bernstein, "Some thoughts on security after ten years of qmail 1.0", 2007. <https://cr.yp.to/qmail/qmailsec-20071101.pdf>
- Jason A. Donenfeld, "WireGuard: Next Generation Kernel Network Tunnel", Network and Distributed System Security Symposium (NDSS), 2017. <https://www.wireguard.com/papers/wireguard.pdf>
- Gerwin Klein and others, "seL4: Formal Verification of an OS Kernel", Proceedings of the 22nd ACM Symposium on Operating Systems Principles (SOSP), 2009.
- Eric Rescorla, "The Transport Layer Security (TLS) Protocol Version 1.3", RFC 8446, 2018. <https://www.rfc-editor.org/rfc/rfc8446>
- MITRE, "CWE-637: Unnecessary Complexity in Protection Mechanism (Not Using 'Economy of Mechanism')". <https://cwe.mitre.org/data/definitions/637.html>
- Ross Anderson, *Security Engineering: A Guide to Building Dependable Distributed Systems*, 3rd edition, Wiley, 2020. <https://www.cl.cam.ac.uk/~rja14/book.html>
- Wikipedia, "Trusted computing base". <https://en.wikipedia.org/wiki/Trusted_computing_base>
