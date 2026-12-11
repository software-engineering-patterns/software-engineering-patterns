---
title: Multi-Factor Authentication
slug: multi-factor-authentication
category: security
kind: pattern
summary: Require proof from at least two independent kinds of evidence (something you know, have, or are) before treating a login as authenticated.
aliases:
  - MFA
  - Two-Factor Authentication
  - 2FA
  - Step-Up Authentication
tags:
  - authentication
  - identity
  - account-security
related:
  - salted-password-hashing
  - single-sign-on
  - federated-identity
  - zero-trust-architecture
  - defense-in-depth
  - rate-limiting
  - audit-trail
  - api-key
---

# Multi-Factor Authentication

## Summary

Multi-factor authentication (MFA) asks a person to prove who they are with two or more independent kinds of evidence: something they know (a password), something they have (a phone, a security key), or something they are (a fingerprint). An attacker who steals one factor, such as a password from a breach, still cannot log in. The strongest forms also bind the proof to the real website, which defeats phishing.

## Also known as

Two-factor authentication (2FA) when exactly two factors are used. Step-up authentication when a second factor is requested only for sensitive actions. Two-step verification is a related term, but two steps of the same kind (two passwords) are not multi-factor.

## Intent

Make account takeover require compromising several independent things at once, so that the most common failure (a stolen or guessed password) is no longer enough to impersonate a user.

## Problem

You run a payroll platform. Each customer's administrator logs in with an email address and password and can change bank account details for every employee. One Monday, three administrators report that salaries went to unfamiliar accounts. Your logs show successful logins from new countries using the correct passwords. None of your systems were breached: the administrators reused passwords that leaked from an unrelated shopping site, and attackers tried those pairs against your login page. This is [credential stuffing](https://en.wikipedia.org/wiki/Credential_stuffing), and it works because a password is a single, copyable secret.

Better password rules do not fix this. Users reuse passwords, get phished, and type them into fake login pages. Rate limiting slows guessing, but a correct password on the first try sails through. You need the login to depend on something an attacker who holds only the password does not have.

## Context and forces

- **Passwords leak at scale.** Breach corpora contain billions of credentials, and reuse is common. You cannot control what users do on other sites.
- **Phishing is cheap.** A convincing fake login page captures a password, and often a one-time code too, and relays both in real time.
- **Friction costs logins.** Every extra step loses some users and creates support tickets, especially recovery requests.
- **Devices get lost.** Phones are replaced, security keys are misplaced, and recovery is where many MFA schemes are weakest.
- **Factors differ in strength.** SMS codes can be intercepted or redirected by [SIM swap](https://en.wikipedia.org/wiki/SIM_swap_scam) attacks. App-generated codes resist that but can still be phished. Public-key authenticators bound to the site's origin resist phishing.
- **Not every action carries the same risk.** Reading a payslip and changing bank details deserve different assurance levels.

## Solution

Treat authentication as collecting evidence until the session reaches the required assurance level. After the first factor (usually the password, checked against a hash as in [Salted Password Hashing](../salted-password-hashing/)), the server does not issue a full session. It issues a short-lived, limited "pending" state that can only be used to complete a second factor. Only when a second, independent factor is verified does the server issue a session marked with the factors used and the time of authentication.

Common second factors, from weaker to stronger:

- **SMS or voice one-time codes.** Widely available, but vulnerable to interception and SIM swaps. NIST SP 800-63B classifies them as a restricted authenticator.
- **Time-based one-time passwords (TOTP).** An authenticator app derives a six-digit code from a shared secret and the current time, as defined in RFC 6238. Works offline and resists SIM swap, but a phishing site can relay the code.
- **Push approval.** The server sends a prompt to a registered app. Convenient, but users can be worn down by repeated prompts ("MFA fatigue"), so add number matching.
- **Public-key authenticators.** Security keys and platform authenticators using [WebAuthn](https://en.wikipedia.org/wiki/WebAuthn) (FIDO2, including passkeys) sign a server challenge with a private key that is scoped to the site's origin. A phishing domain receives a signature it cannot use, which makes these phishing resistant.

The participants are:

- **User and authenticators**: the person plus the devices or secrets that produce evidence.
- **Verifier**: the login service that checks each factor and tracks which ones have been satisfied.
- **Enrollment service**: registers authenticators and generates recovery codes, behind a fresh authentication.
- **Session issuer**: issues sessions that record the authentication methods and time, so downstream code can require step-up.
- **Recovery process**: the path for users who lose a factor, which must be at least as strong as the factors it bypasses.

## Structure

```mermaid
stateDiagram-v2
    [*] --> Anonymous
    Anonymous --> PasswordVerified: correct password
    Anonymous --> Anonymous: wrong password (rate limited)
    PasswordVerified --> Authenticated: valid second factor
    PasswordVerified --> Anonymous: timeout or too many failures
    Authenticated --> StepUpRequired: sensitive action, auth too old
    StepUpRequired --> Authenticated: fresh second factor
```

A user starts anonymous. A correct password moves them to an intermediate state that grants nothing except the right to present a second factor, and that state expires within minutes. A valid second factor produces a full session that records which factors were used and when. Later, a sensitive operation such as changing bank details checks how fresh the authentication is and, if it is too old, sends the user through a step-up that asks for a factor again.

## Example

This example implements TOTP as the second factor with Node.js built-ins. It derives codes per RFC 6238, accepts one time step of clock drift in either direction, and refuses to accept the same code twice, which RFC 6238 recommends.

```typescript
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const STEP_SECONDS = 30;
const DIGITS = 6;

function hotp(secret: Buffer, counter: bigint): string {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(counter);
  const digest = createHmac("sha1", secret).update(message).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary = digest.readUInt32BE(offset) & 0x7fffffff;
  return (binary % 10 ** DIGITS).toString().padStart(DIGITS, "0");
}

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function base32(bytes: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
  return out;
}

export interface TotpEnrollment {
  secret: Buffer;     // store encrypted at rest
  lastUsedStep: bigint;
}

export function enrollTotp(issuer: string, account: string) {
  const secret = randomBytes(20);
  const label = encodeURIComponent(`${issuer}:${account}`);
  const uri = `otpauth://totp/${label}?secret=${base32(secret)}&issuer=${encodeURIComponent(issuer)}`;
  return { enrollment: { secret, lastUsedStep: -1n } satisfies TotpEnrollment, provisioningUri: uri };
}

export function verifyTotp(enrollment: TotpEnrollment, code: string, nowMs = Date.now()): bigint | null {
  if (!/^\d{6}$/.test(code)) return null;
  const current = BigInt(Math.floor(nowMs / 1000 / STEP_SECONDS));
  for (const drift of [0n, -1n, 1n]) {
    const step = current + drift;
    if (step <= enrollment.lastUsedStep) continue; // replay protection
    const expected = Buffer.from(hotp(enrollment.secret, step));
    if (timingSafeEqual(expected, Buffer.from(code))) return step;
  }
  return null;
}
```

The login flow keeps the password step and the second-factor step separate, limits attempts on the pending state, and records how the session was authenticated so that sensitive operations can demand a recent second factor.

```typescript
interface PendingLogin { userId: string; expiresAt: number; attempts: number }
interface Session { userId: string; methods: ("pwd" | "otp")[]; authTime: number }

declare const users: {
  verifyPassword(email: string, password: string): Promise<string | null>;
  totpFor(userId: string): Promise<TotpEnrollment | null>;
  saveLastUsedStep(userId: string, step: bigint): Promise<void>;
};
declare const pending: Map<string, PendingLogin>;
declare const audit: (event: string, userId: string) => void;

const PENDING_TTL_MS = 5 * 60_000;
const MAX_OTP_ATTEMPTS = 5;
const STEP_UP_MAX_AGE_MS = 10 * 60_000;

export async function startLogin(email: string, password: string) {
  const userId = await users.verifyPassword(email, password);
  if (!userId) return { ok: false as const };
  const loginId = randomBytes(16).toString("base64url");
  pending.set(loginId, { userId, expiresAt: Date.now() + PENDING_TTL_MS, attempts: 0 });
  return { ok: true as const, loginId, next: "totp" as const };
}

export async function completeLogin(loginId: string, code: string): Promise<Session | null> {
  const state = pending.get(loginId);
  if (!state || state.expiresAt < Date.now()) return null;
  if (++state.attempts > MAX_OTP_ATTEMPTS) {
    pending.delete(loginId);
    audit("mfa.locked", state.userId);
    return null;
  }
  const enrollment = await users.totpFor(state.userId);
  const step = enrollment ? verifyTotp(enrollment, code) : null;
  if (step === null) return null;

  await users.saveLastUsedStep(state.userId, step);
  pending.delete(loginId);
  audit("mfa.success", state.userId);
  return { userId: state.userId, methods: ["pwd", "otp"], authTime: Date.now() };
}

export function requireRecentMfa(session: Session): void {
  const fresh = Date.now() - session.authTime <= STEP_UP_MAX_AGE_MS;
  if (!session.methods.includes("otp") || !fresh) {
    throw new Error("step_up_required"); // client re-prompts for a code
  }
}

// Usage: changing payout details requires a recent second factor.
export async function updateBankAccount(session: Session, iban: string) {
  requireRecentMfa(session);
  // ...persist the new IBAN and notify the user through a separate channel
}
```

Note what the pending state does not do: it is not a session, it cannot read data, and it dies after five minutes or five wrong codes. Saving `lastUsedStep` stops an attacker who shoulder-surfs a code from reusing it within the same 30-second window. For phishing resistance, you would add WebAuthn alongside TOTP; its server side verifies signatures over a challenge and the origin, which is best done with a maintained library rather than by hand.

## When to use

- Any account that can move money, change payouts, read sensitive personal data, or administer other accounts.
- Workforce access to email, source control, cloud consoles, VPNs, and production systems.
- Consumer applications where credential stuffing is a known risk, offered at least as an option and encouraged with incentives.
- As step-up authentication before high-risk actions such as changing passwords, adding payees, or exporting data.
- When compliance frameworks require it, such as PCI DSS for administrative access to cardholder data environments.

## When to not use

- For machine-to-machine calls. Programs cannot carry a phone; use [Mutual TLS](../mutual-tls/), workload identity, or scoped [API Keys](../api-key/) instead.
- When you already delegate login to an identity provider through [Single Sign-On](../single-sign-on/) or [Federated Identity](../federated-identity/). Enforce MFA at the provider rather than adding a second, separate prompt in each application.
- On every request of an already strongly authenticated session. Repeated prompts train users to approve without thinking.
- As SMS-only MFA for high-value accounts, where SIM swap and interception make it too weak. Offer app-based or phishing-resistant factors instead.
- Before you have a sound recovery process. MFA with a weak "email me a reset link" bypass is mostly theater.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Stolen or reused passwords alone no longer take over accounts | Extra friction at login and enrollment, with measurable drop-off |
| Phishing-resistant factors defeat real-time relay attacks | Account recovery becomes harder and becomes the new attack target |
| Step-up lets you match assurance to risk per action | More moving parts: enrollment, device management, backup codes |
| Widely recognized by regulators, insurers, and customers | SMS and push factors have known weaknesses that users may not appreciate |
| Authentication method and time become auditable session facts | Support cost rises with lost devices and locked-out users |

The central tension is between assurance and usability, and it surfaces most sharply in recovery. Every factor a user can lose needs a way back in, and whatever that way is becomes the effective strength of the whole scheme. Strong MFA therefore means designing enrollment of multiple authenticators, single-use recovery codes stored with [Salted Password Hashing](../salted-password-hashing/), and a human-verified fallback for the rest, while keeping the everyday path short enough that people do not look for ways around it.

## Implementation notes

- **Rate limit both factors.** Six-digit codes have only a million values. Cap attempts per pending login and per account, and apply [Rate Limiting](../rate-limiting/) at the edge.
- **Prefer phishing-resistant factors.** Offer WebAuthn security keys and passkeys first, TOTP second, and SMS only as a fallback.
- **Protect TOTP secrets.** They are shared secrets, so encrypt them at rest, for example with [Envelope Encryption](../envelope-encryption/), and never show them again after enrollment.
- **Require re-authentication to change factors.** Adding or removing an authenticator is itself a sensitive action that needs a fresh second factor and a notification to the user.
- **Use number matching for push.** Make the user type the number shown on the login screen into the app, which defeats blind approval.
- **Record the methods.** Put the authentication methods and time in the session (OpenID Connect uses the `amr` and `auth_time` claims) so services can enforce step-up.
- **Test with an injectable clock.** TOTP depends on time, so pass `nowMs` in tests rather than sleeping across 30-second steps.
- **Log every factor event** into an [Audit Trail](../audit-trail/): enrollments, removals, failures, and lockouts.

## Known uses

- Google, Microsoft, Apple, and GitHub accounts support TOTP apps, security keys, and passkeys as second factors.
- GitHub required two-factor authentication for contributors who publish code on the platform, rolling it out from 2023.
- Identity providers such as Microsoft Entra ID, Okta, and Auth0 offer conditional access policies that require MFA based on risk and resource.
- AWS lets administrators require MFA for console sign-in and for specific API actions through policy conditions.

## Related patterns

- [Salted Password Hashing](../salted-password-hashing/): protects the first factor at rest; MFA protects against its theft in use.
- [Single Sign-On](../single-sign-on/): centralizes login so MFA is enforced once, at the identity provider.
- [Federated Identity](../federated-identity/): delegates authentication, including MFA, to a trusted external provider.
- [Zero Trust Architecture](../zero-trust-architecture/): requires strong, continuously evaluated authentication for every access.
- [Defense in Depth](../defense-in-depth/): MFA is one layer; it does not replace monitoring, rate limits, or least privilege.
- [Rate Limiting](../rate-limiting/): bounds guessing against short one-time codes.
- [Audit Trail](../audit-trail/): records enrollment and authentication events for investigation.
- [API Key](../api-key/): the machine-credential counterpart, which cannot use human factors.

## References and further reading

- National Institute of Standards and Technology, *Digital Identity Guidelines: Authentication and Authenticator Management*, NIST SP 800-63B-4, 2025. <https://doi.org/10.6028/NIST.SP.800-63B-4>
- National Institute of Standards and Technology, *Digital Identity Guidelines: Authentication and Lifecycle Management*, NIST SP 800-63B, 2017. <https://pages.nist.gov/800-63-3/sp800-63b.html>
- OWASP Cheat Sheet Series, "Multifactor Authentication Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html>
- OWASP Cheat Sheet Series, "Authentication Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html>
- D. M'Raihi, S. Machani, M. Pei, and J. Rydell, "TOTP: Time-Based One-Time Password Algorithm", RFC 6238, IETF, 2011. <https://www.rfc-editor.org/rfc/rfc6238>
- D. M'Raihi, M. Bellare, F. Hoornaert, D. Naccache, and O. Ranen, "HOTP: An HMAC-Based One-Time Password Algorithm", RFC 4226, IETF, 2005. <https://www.rfc-editor.org/rfc/rfc4226>
- W3C, "Web Authentication: An API for accessing Public Key Credentials, Level 2", W3C Recommendation, 2021. <https://www.w3.org/TR/webauthn-2/>
- CISA, "Implementing Phishing-Resistant MFA", fact sheet, 2022. <https://www.cisa.gov/sites/default/files/publications/fact-sheet-implementing-phishing-resistant-mfa-508c.pdf>
- Wikipedia, "Multi-factor authentication". <https://en.wikipedia.org/wiki/Multi-factor_authentication>
