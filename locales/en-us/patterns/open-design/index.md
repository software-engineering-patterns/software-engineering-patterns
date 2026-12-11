---
title: Open Design
slug: open-design
category: security
kind: pattern
summary: Design a system so that it stays secure even when attackers know exactly how it works, with security resting only on small, replaceable secrets such as keys.
aliases:
  - Kerckhoffs's Principle
  - Shannon's Maxim
  - No Security Through Obscurity
tags:
  - security
  - cryptography
  - design
  - saltzer-schroeder
related:
  - secrets-management
  - economy-of-mechanism
  - threat-modeling
  - defense-in-depth
  - salted-password-hashing
  - envelope-encryption
  - api-key
---

# Open Design

## Summary

Open design says the security of a mechanism should not depend on keeping its design secret. Assume the attacker has your source code, your protocol specification, and your architecture diagrams, and make sure they still cannot get in without a secret key, password, or token. Those secrets are small, easy to protect, and easy to replace when they leak; a secret design is none of these things.

## Also known as

[Kerckhoffs's principle](https://en.wikipedia.org/wiki/Kerckhoffs%27s_principle), after Auguste Kerckhoffs, who stated it for military ciphers in 1883. Shannon's maxim, after Claude Shannon's later restatement that the enemy knows the system. Its negation is usually called [security through obscurity](https://en.wikipedia.org/wiki/Security_through_obscurity).

## Intent

Place all of a system's security in secrets that are small, separable from the design, and cheap to rotate, so that disclosure of the design costs nothing and public review can strengthen it.

## Problem

A ticketing company builds password reset links. A developer, wary of storing tokens, invents a scheme: the link contains the user's email address and an expiry timestamp, "encrypted" with a custom XOR routine using a constant baked into the code, then base64-encoded. The server decrypts the parameter, checks the timestamp, and lets the user set a new password. The scheme has no database table, no key management, and it looks unreadable. The team reasons that nobody will figure out the format.

Someone does, and quickly. A curious user requests two reset links for addresses that differ by one character and compares the outputs. The XOR constant falls out in an afternoon. Now anyone can mint a valid reset link for any account, including the administrator's. Worse, the fix is not a key rotation: the "key" was the algorithm, which is compiled into every deployed version and visible in old builds, mobile apps, and the git history of every developer laptop. The company has to redesign the mechanism, invalidate every outstanding link, and wonder how long the format had been known.

The failure is not that the design leaked; designs always leak, through former employees, decompiled binaries, open-source dependencies, and patient experiments. The failure is that the design was the secret. Saltzer and Schroeder included open design among their 1975 principles for this reason: it is unrealistic to keep a mechanism secret from potential attackers who can study the system, and a mechanism that relies on that secrecy loses all protection the moment it is understood.

## Context and forces

- **Designs leak.** Source code is shared, binaries are reverse engineered, and staff move on. Secrecy of a design decays over time and cannot be restored.
- **Secrets need to be replaceable.** When a secret is exposed, you need to change it in minutes. You cannot redesign a protocol in minutes.
- **Review finds flaws, and attackers review for free.** A secret design is reviewed only by its authors, while motivated attackers analyze it anyway.
- **Obscurity is cheap and feels protective.** Renaming the admin endpoint or hiding version banners costs nothing and does slow down unsophisticated attackers.
- **Publication is not proof.** A published design can still be weak, or deliberately weakened, if nobody qualified examines it.
- **Commercial pressure.** Vendors sometimes treat security mechanisms as proprietary differentiators and resist disclosure.

## Solution

Separate the mechanism from the secret, then treat them differently:

- **The mechanism is public.** Algorithms, protocols, formats, and the code that implements them can be published or assumed known. Prefer standard, publicly analyzed constructions (AES, SHA-256, HMAC, TLS, OAuth 2.0) over anything invented in-house.
- **The secret is small and managed.** Keys, passwords, and random tokens hold all of the security. They are generated with a [cryptographically secure pseudorandom number generator](https://en.wikipedia.org/wiki/Cryptographically_secure_pseudorandom_number_generator), stored outside the code, access-controlled, and rotatable, typically through [Secrets Management](../secrets-management/).
- **Rotation is designed in.** Formats carry a key identifier so a new key can be introduced while old tokens are still verified, and an old key can be retired.
- **Test under full disclosure.** A [threat model](../threat-modeling/) should assume the attacker has read your code. If an attack works with the code and fails only without it, the design is relying on obscurity.

The participants are:

- **Public mechanism**: the algorithm, protocol, or code, assumed known to everyone.
- **Secret parameter**: the key or token, the only thing the attacker must not have.
- **Key custodian**: the secrets manager or key management service that generates, stores, rotates, and audits the secret.
- **Reviewers**: everyone who can examine the mechanism, including outside researchers and, inevitably, attackers.

## Structure

```mermaid
flowchart LR
    subgraph Public["Public: design, code, format"]
        Format["Token format: random 256-bit value, stored as SHA-256 hash"]
        Code["Reset service code"]
    end
    subgraph Secret["Secret: small and rotatable"]
        Token["The random token itself, sent only to the user"]
        Keys["Signing and database keys in a secrets manager"]
    end
    Code --> Format
    Code -->|reads at runtime| Keys
    Code -->|emails once| Token
```

Everything on the left can appear on a public blog. Everything on the right is small, generated randomly, and replaceable. An attacker who knows the format, the code, and the hash function still has to guess a 256-bit random value, which is infeasible.

## Example

Here is the password reset mechanism redesigned under open design. Its security does not depend on anyone being unaware of how it works: the token is random, the server stores only its hash, tokens expire and are single-use, and the code could be published unchanged.

```typescript
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

interface ResetRecord {
  tokenHash: Buffer;      // SHA-256 of the token; the token itself is never stored
  userId: string;
  expiresAt: Date;
  usedAt: Date | null;
}

interface ResetStore {
  insert(record: ResetRecord): Promise<void>;
  findByHash(tokenHash: Buffer): Promise<ResetRecord | null>;
  markUsed(tokenHash: Buffer, at: Date): Promise<boolean>; // atomic: false if already used
  invalidateAllFor(userId: string): Promise<void>;
}

interface Mailer { sendResetLink(email: string, url: string): Promise<void> }
interface Users {
  findByEmail(email: string): Promise<{ id: string; email: string } | null>;
  setPassword(userId: string, newPassword: string): Promise<void>; // hashes with a slow, salted function
}

const TOKEN_BYTES = 32;                 // 256 bits of entropy
const TOKEN_TTL_MS = 30 * 60_000;

const sha256 = (value: string) => createHash("sha256").update(value).digest();

export class PasswordResetService {
  constructor(
    private readonly users: Users,
    private readonly store: ResetStore,
    private readonly mailer: Mailer,
    private readonly baseUrl: string,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async requestReset(email: string): Promise<void> {
    const user = await this.users.findByEmail(email);
    if (!user) return; // same response either way, so the endpoint does not reveal accounts

    const token = randomBytes(TOKEN_BYTES).toString("base64url");
    await this.store.invalidateAllFor(user.id);
    await this.store.insert({
      tokenHash: sha256(token),
      userId: user.id,
      expiresAt: new Date(this.now().getTime() + TOKEN_TTL_MS),
      usedAt: null,
    });
    await this.mailer.sendResetLink(user.email, `${this.baseUrl}/reset?token=${token}`);
  }

  async completeReset(token: string, newPassword: string): Promise<"ok" | "invalid"> {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return "invalid";
    const hash = sha256(token);
    const record = await this.store.findByHash(hash);
    if (!record || !timingSafeEqual(record.tokenHash, hash)) return "invalid";
    if (record.usedAt !== null || record.expiresAt <= this.now()) return "invalid";
    if (!(await this.store.markUsed(hash, this.now()))) return "invalid"; // lost a race with another use

    await this.users.setPassword(record.userId, newPassword);
    await this.store.invalidateAllFor(record.userId);
    return "ok";
  }
}
```

Usage from an HTTP handler is ordinary:

```typescript
declare const resets: PasswordResetService;

export async function postResetRequest(body: { email?: unknown }): Promise<{ status: number }> {
  if (typeof body.email === "string") await resets.requestReset(body.email.trim().toLowerCase());
  return { status: 202 }; // always accepted, whether or not the account exists
}

export async function postResetComplete(body: { token?: unknown; password?: unknown }): Promise<{ status: number }> {
  if (typeof body.token !== "string" || typeof body.password !== "string" || body.password.length < 12) {
    return { status: 400 };
  }
  return (await resets.completeReset(body.token, body.password)) === "ok" ? { status: 204 } : { status: 400 };
}
```

Walk through what an attacker gains from reading this code: nothing that helps. They learn that tokens are 32 random bytes, that only their SHA-256 hashes are stored, and that tokens expire after 30 minutes and work once. To reset someone else's password, they still need to guess a 256-bit value or intercept the victim's email. Even a full copy of the database yields only hashes, from which no usable token can be recovered. And if something does go wrong, say a logging bug writes reset URLs to a log file, the response is operational, not architectural: invalidate outstanding tokens and fix the log. The mechanism does not change.

## When to use

- Any cryptographic design: encryption, signatures, token formats, password storage, key exchange.
- Authentication and session mechanisms, including reset links, magic links, and API keys.
- Software that will be distributed to people you do not control: mobile apps, desktop clients, firmware, browser code. Assume it will be decompiled.
- Open-source projects and internal platforms with many contributors, where the design cannot stay secret.
- Procurement: when evaluating a vendor's security, favor mechanisms that are documented and independently reviewed.

## When to not use

- Do not read it as "publish everything". Keys, credentials, internal hostnames, and incident details are secrets or sensitive operational data, and open design says to protect them carefully.
- Do not use it to reject every form of obscurity. Hiding version banners, using non-default admin paths, or keeping detection rules private can add friction as one layer of [Defense in Depth](../defense-in-depth/). The rule is only that such measures must never be what security depends on.
- Do not treat publication as validation. A design that is public but unreviewed, or reviewed only by its authors, gains little. Use standard, widely analyzed constructions rather than publishing your own and hoping someone checks it.
- Fraud and abuse detection is a partial exception: publishing exact thresholds and signals helps adversaries tune their behavior. Keep scoring details private, while making sure the underlying access controls do not depend on them.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Disclosure of the design costs nothing | Requires real key management, which takes effort |
| Compromise is fixed by rotating a secret, not by redesigning | Public designs give attackers a head start on analysis |
| Benefits from outside review and standard primitives | Publication without competent review gives false comfort |
| Encourages small, well-defined secrets that can be audited | Some defenses (fraud rules, honeypots) lose value when published |
| Works for distributed software that will be reverse engineered | Vendors lose a perceived proprietary advantage |

The central tension is between what disclosure gives attackers and what it gives defenders. A public design lets attackers study it at leisure, but they will study it anyway, through reverse engineering and experiment. What publication adds is review by defenders and the ability to recover by rotating a key. Resolve it by making the mechanism public and the secret private, by using constructions that many experts have already attacked, and by keeping obscurity only as a disposable extra layer whose loss you would barely notice.

## Implementation notes

- **Use standard primitives.** Prefer vetted libraries and constructions over custom ciphers or encodings. Base64 and XOR are encodings, not encryption.
- **Generate secrets properly.** Use `crypto.randomBytes` or the Web Crypto API, never `Math.random`, timestamps, or user data.
- **Store verifiers, not secrets.** Store hashes of tokens and API keys, and slow, salted hashes of passwords (see [Salted Password Hashing](../salted-password-hashing/) and [API Key](../api-key/)).
- **Version your keys.** Include a key identifier in tokens and ciphertexts, so you can rotate without downtime. [Envelope Encryption](../envelope-encryption/) makes rotating data keys practical.
- **Run the disclosure test.** In design review, ask: "If this repository were public tomorrow, what would we have to change?" Anything other than "nothing" points to a secret hiding in the design.
- **Remember economy of mechanism.** Small designs are easier to publish and to review; see [Economy of Mechanism](../economy-of-mechanism/).
- **Invite review.** Security policies with a disclosure contact, and [bug bounty programs](https://en.wikipedia.org/wiki/Bug_bounty_program), turn outside attention into fixes.

## Known uses

- The Advanced Encryption Standard was chosen by NIST through a public competition, with candidate algorithms analyzed openly by the cryptographic community; SHA-3 was selected the same way.
- TLS, SSH, and OAuth 2.0 are specified in public IETF documents and implemented in open-source libraries, and their security rests on keys and credentials.
- The Signal Protocol is publicly documented and has been the subject of published academic analysis.
- The [Content Scramble System](https://en.wikipedia.org/wiki/Content_Scramble_System) for DVDs, the GSM cipher A5/1, and the [Crypto-1](https://en.wikipedia.org/wiki/Crypto-1) cipher in MIFARE Classic cards were all kept secret and were all broken after being reverse engineered, which is the classic argument for open design.
- The [Dual_EC_DRBG](https://en.wikipedia.org/wiki/Dual_EC_DRBG) random number generator was published and standardized, yet widely suspected of containing a backdoor, a reminder that open design needs genuine, skeptical review.

## Related patterns

- [Secrets Management](../secrets-management/): protects and rotates the small secrets that open design depends on.
- [Economy of Mechanism](../economy-of-mechanism/): small, simple mechanisms are easier to publish and to verify.
- [Threat Modeling](../threat-modeling/): should assume an attacker who knows the design.
- [Defense in Depth](../defense-in-depth/): where obscurity can appear as an extra layer, never as the only one.
- [Salted Password Hashing](../salted-password-hashing/): a public, standard mechanism whose security rests on the password and per-user salts.
- [Envelope Encryption](../envelope-encryption/): structures keys so they can be rotated without touching the public design.
- [API Key](../api-key/): a secret credential whose format and verification can be public.

## References and further reading

- Jerome H. Saltzer and Michael D. Schroeder, "The Protection of Information in Computer Systems", *Proceedings of the IEEE*, 63(9), 1975. <https://doi.org/10.1109/PROC.1975.9939>
- Auguste Kerckhoffs, "La cryptographie militaire", *Journal des sciences militaires*, 1883. Fabien Petitcolas maintains scans and a transcription. <https://www.petitcolas.net/kerckhoffs/>
- Claude E. Shannon, "Communication Theory of Secrecy Systems", *Bell System Technical Journal*, 28(4), 1949.
- Bruce Schneier, "Secrecy, Security, and Obscurity", *Crypto-Gram*, May 15, 2002. <https://www.schneier.com/crypto-gram/archives/2002/0515.html>
- James Nechvatal and others, "Report on the Development of the Advanced Encryption Standard (AES)", National Institute of Standards and Technology, 2000. <https://www.nist.gov/publications/report-development-advanced-encryption-standard-aes>
- MITRE, "CWE-656: Reliance on Security Through Obscurity". <https://cwe.mitre.org/data/definitions/656.html>
- Ross Anderson, *Security Engineering: A Guide to Building Dependable Distributed Systems*, 3rd edition, Wiley, 2020. <https://www.cl.cam.ac.uk/~rja14/book.html>
- Eric S. Raymond, *The Cathedral and the Bazaar*, O'Reilly, 1999.
- Wikipedia, "Kerckhoffs's principle". <https://en.wikipedia.org/wiki/Kerckhoffs%27s_principle>
