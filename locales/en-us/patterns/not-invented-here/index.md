---
title: Not Invented Here
slug: not-invented-here
category: anti-patterns
kind: anti-pattern
summary: A team rejects external products, libraries, or ideas because they came from outside, and builds or keeps its own instead, at extra cost and risk.
aliases:
  - NIH Syndrome
  - Not-Invented-Here Syndrome
tags:
  - organizational-culture
  - reuse
  - build-versus-buy
  - dependencies
  - security
related:
  - reinventing-the-wheel
  - inner-platform-effect
  - vendor-lock-in
  - stovepipe-system
  - golden-hammer
  - inner-source
  - anti-corruption-layer
  - generic-subdomain
---

# Not Invented Here

## Summary

Not Invented Here (NIH) is an organizational bias against things that originate elsewhere: third-party libraries, open standards, commercial services, other teams' code, and even other teams' ideas. Under NIH, outside solutions are judged by a stricter standard than in-house ones, and "we could build that ourselves" ends most discussions. The result is a portfolio of homemade components that duplicate the industry, absorb engineering time, and usually lag behind what the team rejected.

## Also known as

NIH syndrome or not-invented-here syndrome. The term comes from research and development management; Ralph Katz and Thomas J. Allen's 1982 study of R&D project groups is the classic empirical work on it. [Not invented here](https://en.wikipedia.org/wiki/Not_invented_here) also applies within a company, when one team refuses to use a platform or library built by another.

## Symptoms

- **In-house versions of commodity tools.** A custom logging framework, a custom HTTP client, an internal message queue, a homegrown authentication service, each roughly parallel to a well-known open-source or managed option.
- **Asymmetric scrutiny.** External libraries must pass a long review for license, security, and maintenance, while internal code of similar size ships without any of that.
- **Dismissive language.** "Their API is ugly", "we'd have to change too much", "we don't trust it", "we can do better". Specific objections are rare; general ones are common.
- **Evaluations that end before they start.** The decision to build was made before anyone compared options, and the comparison, if any, was written afterward to justify it.
- **Rejecting other teams' platforms.** A product team builds its own deployment tooling instead of using the platform team's, and the company ends up with several of everything.
- **Outdated forks.** A library was adopted once, then forked and modified so heavily that it can no longer take upstream fixes. In effect, it was absorbed and became "ours".
- **Resistance to outside ideas.** Practices from other companies or communities are rejected because "we're different", without saying how.

## Causes

- **Identity and pride.** Engineers define themselves by what they build. Adopting someone else's work can feel like admitting that you could not do it, and building your own is more interesting work.
- **Incentives that reward building.** Promotions, performance reviews, and conference talks favor launching new systems over integrating existing ones. Nobody gets promoted for choosing a library well.
- **Real past pain.** A vendor went out of business, an open-source project was abandoned, or a dependency introduced a security incident. The lesson generalizes into "never depend on anyone".
- **Control.** Owning the code means owning the roadmap, the bug fixes, and the release schedule. That is valuable for core capabilities and costly for everything else.
- **Group tenure.** Katz and Allen found that as R&D project groups stayed together longer, they communicated less with outside colleagues and sources, and their performance declined. Insular teams see less of what exists elsewhere.
- **Organizational silos.** Separate budgets, reporting lines, and goals make teams reluctant to depend on one another. The result is a set of [Stovepipe Systems](../stovepipe-system/) that each solve the same problem their own way.

## Consequences

- **Duplicated effort.** Engineering time goes into commodity infrastructure instead of the product. NIH is the most common cause of [Reinventing the Wheel](../reinventing-the-wheel/).
- **Inferior results.** A small team's internal tool rarely matches a project that thousands of organizations use, test, and patch.
- **Security exposure.** Homemade authentication, cryptography, and parsing are frequent sources of vulnerabilities. Well-reviewed libraries carry a long history of fixes your version does not have.
- **Maintenance forever.** Every in-house component needs upgrades, documentation, on-call support, and a person who understands it. When that person leaves, the component becomes a liability.
- **Hiring and onboarding friction.** New engineers already know the industry-standard tools; they have to learn yours, and the skills they build do not transfer.
- **Isolation.** The organization drifts away from the wider ecosystem: integrations, tutorials, and hiring pools assume the common tools.
- **Platform sprawl.** Taken far enough, an NIH culture builds its own versions of the database, the workflow engine, and the configuration language, the [Inner-Platform Effect](../inner-platform-effect/) at company scale.

## Example

A team needs to verify JSON Web Tokens issued by the company's identity provider. A well-maintained library exists, but the team lead's position is "we don't add dependencies for security code; we write it ourselves so we know what it does". This is what got written.

```typescript
import { createVerify } from "node:crypto";

interface Claims { sub: string; iss: string; aud: string; exp: number; roles: string[] }

// In-house JWT verification, "so we control it".
export function verifyToken(token: string, publicKeyPem: string): Claims {
  const [headerB64, payloadB64, signatureB64] = token.split(".");
  if (!headerB64 || !payloadB64 || signatureB64 === undefined) throw new Error("Malformed token");

  const header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8")) as { alg: string };
  const claims = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as Claims;

  if (header.alg === "none") return claims; // "for internal test tokens"

  const verifier = createVerify("RSA-SHA256");
  verifier.update(`${headerB64}.${payloadB64}`);
  if (!verifier.verify(publicKeyPem, signatureB64, "base64url")) throw new Error("Bad signature");

  return claims; // expiry, issuer, and audience are "checked by the caller"
}

// Usage in a request handler
// const claims = verifyToken(req.headers.authorization!.slice(7), IDP_PUBLIC_KEY);
```

The code is short, readable, and broken in ways a well-reviewed library would not be. It trusts the token's own `alg` header and accepts unsigned tokens, a well-known class of [JSON Web Token](https://en.wikipedia.org/wiki/JSON_Web_Token) vulnerability, so anyone can forge an admin token by setting `alg` to `none`. It ignores `exp`, `iss`, and `aud`, leaving every caller to remember. It hard-wires one public key, so the identity provider's routine key rotation will cause an outage. None of these were deliberate choices; they were the cost of rejecting an implementation that had already met these problems.

## Refactored solution

Replace the bias with a decision process. Evaluate outside options on the same criteria you apply to your own code, build only where you have a real reason, and keep external dependencies behind an interface you own so that the legitimate concern (control) is met without paying for a rewrite.

```typescript
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";

export interface Principal { userId: string; roles: string[] }

// Our interface: the rest of the codebase depends on this, not on the library.
export interface TokenVerifier { verify(token: string): Promise<Principal> }

export class JoseTokenVerifier implements TokenVerifier {
  private readonly keys: ReturnType<typeof createRemoteJWKSet>;

  constructor(private readonly issuer: string, private readonly audience: string, jwksUrl: string) {
    this.keys = createRemoteJWKSet(new URL(jwksUrl)); // fetches and caches keys, handles rotation
  }

  async verify(token: string): Promise<Principal> {
    const { payload } = await jwtVerify(token, this.keys, {
      issuer: this.issuer,
      audience: this.audience,
      algorithms: ["RS256"], // never taken from the token itself
    });
    return toPrincipal(payload);
  }
}

function toPrincipal(payload: JWTPayload): Principal {
  const roles = Array.isArray(payload.roles) ? payload.roles.filter((r): r is string => typeof r === "string") : [];
  if (!payload.sub) throw new Error("Token has no subject");
  return { userId: payload.sub, roles };
}

// Usage
const verifier: TokenVerifier = new JoseTokenVerifier(
  "https://id.example.com/",
  "orders-api",
  "https://id.example.com/.well-known/jwks.json",
);
// const principal = await verifier.verify(bearerToken);
```

The library enforces the algorithm allow list, checks expiry, issuer, and audience, and fetches rotating keys. The team still owns the `TokenVerifier` interface and the mapping to its own `Principal` type, so swapping libraries later touches one class. This is the same idea as an [Anti-Corruption Layer](../anti-corruption-layer/), applied to a dependency rather than a whole system.

Organizational fixes matter more than any single refactoring:

1. **Write the build-versus-buy case down.** For any new internal component, record the alternatives considered and why they were rejected, in an [Architecture Decision Record](../architecture-decision-record/).
2. **Apply symmetric standards.** If an external library must have tests, a security review, and a maintainer, so must the internal replacement.
3. **Decide where you differentiate.** Domain-driven design separates the core domain from [Generic Subdomains](../generic-subdomain/). Build the core; buy, borrow, or adopt the rest.
4. **Reward integration.** Recognize engineers who retire internal systems in favor of standard ones as much as those who launch new ones.
5. **Share internally.** [Inner Source](../inner-source/) lowers the barrier to using other teams' code by letting you contribute to it instead of forking or rebuilding it.

Procter and Gamble's Connect and Develop program, described by Huston and Sakkab in the *Harvard Business Review* (2006), is a well-known case of a company deliberately reversing an NIH culture by seeking outside innovation as policy.

## When to use

Preferring in-house work is sometimes right, and those cases are worth naming so that NIH is not confused with judgment:

- **It is your core business.** Joel Spolsky's essay "In Defense of Not-Invented-Here Syndrome" argues that if a function is a core business function, you should do it yourself, whatever it takes. A search company should own its ranking; a game studio, its engine if the engine is the product.
- **No external option meets a hard requirement.** Real constraints on latency, memory, licensing, data residency, or certification, verified rather than assumed.
- **The dependency risk is larger than the build cost.** A tiny, stable function may not be worth a package with a large transitive tree and supply-chain exposure.
- **Strategic independence.** Avoiding deep [Vendor Lock-In](../vendor-lock-in/) to a single provider for a critical capability can justify building or self-hosting, if the cost is understood.

## When to not use

- **For security primitives.** Cryptography, token handling, and password hashing should come from widely reviewed implementations.
- **For commodity infrastructure.** Logging, HTTP clients, queues, configuration, and CI tooling are rarely where a business differentiates.
- **When the objection is vague.** "We don't trust it" without a specific defect, license issue, or maintenance concern is bias, not analysis.
- **When another team already built it.** Rebuilding an internal platform because it belongs to a different department wastes the company's money twice.
- **When you cannot staff the maintenance.** Building is the cheap part; owning it for years is the expensive part.

## Related patterns

- [Reinventing the Wheel](../reinventing-the-wheel/): the act NIH most often produces. NIH is the attitude; reinventing the wheel is the outcome, which can also happen through simple ignorance of what exists.
- [Inner-Platform Effect](../inner-platform-effect/): NIH at its extreme, rebuilding the platform inside the application.
- [Vendor Lock-In](../vendor-lock-in/): the opposite risk, depending so heavily on an outside supplier that you cannot leave. Good decisions weigh both.
- [Stovepipe System](../stovepipe-system/): isolated systems that each solve shared problems their own way, often a product of organizational NIH.
- [Golden Hammer](../golden-hammer/): NIH teams frequently apply their own in-house tool to every problem.
- [Inner Source](../inner-source/): an organizational practice that reduces internal NIH by making shared code open to contribution.
- [Anti-Corruption Layer](../anti-corruption-layer/): lets you adopt an external solution while keeping your own model and interfaces.
- [Generic Subdomain](../generic-subdomain/): the parts of a system where adopting existing solutions is the default.

## References and further reading

- Ralph Katz and Thomas J. Allen, "Investigating the Not Invented Here (NIH) Syndrome: A Look at the Performance, Tenure, and Communication Patterns of 50 R&D Project Groups", *R&D Management* 12(1), 1982.
- Joel Spolsky, "In Defense of Not-Invented-Here Syndrome", *Joel on Software*, 2001. <https://www.joelonsoftware.com/2001/10/14/in-defense-of-not-invented-here-syndrome/>
- Larry Huston and Nabil Sakkab, "Connect and Develop: Inside Procter & Gamble's New Model for Innovation", *Harvard Business Review*, March 2006. <https://hbr.org/2006/03/connect-and-develop-inside-procter-gambles-new-model-for-innovation>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Core domain versus generic subdomains, and the case for buying the latter.
- William J. Brown, Raphael C. Malveau, Hays W. "Skip" McCormick III, and Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. Covers Reinvent the Wheel and related architecture anti-patterns.
- M. Jones, J. Bradley, and N. Sakimura, "JSON Web Token (JWT)", RFC 7519, IETF, 2015. <https://www.rfc-editor.org/rfc/rfc7519>
- Y. Sheffer, D. Hardt, and M. Jones, "JSON Web Token Best Current Practices", RFC 8725, IETF, 2020. Documents algorithm-confusion and "none" attacks. <https://www.rfc-editor.org/rfc/rfc8725>
- Wikipedia, "Not invented here". <https://en.wikipedia.org/wiki/Not_invented_here>
