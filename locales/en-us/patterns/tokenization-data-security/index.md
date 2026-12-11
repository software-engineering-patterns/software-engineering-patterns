---
title: Tokenization
slug: tokenization-data-security
category: security
kind: pattern
summary: Replace a sensitive value such as a card number with a meaningless surrogate token, and keep the real value in one tightly guarded vault that only a few callers may query.
aliases:
  - Data Tokenization
  - Token Vault
tags:
  - data-protection
  - pci-dss
  - privacy
  - compliance
related:
  - envelope-encryption
  - secrets-management
  - principle-of-least-privilege
  - defense-in-depth
  - audit-trail
  - complete-mediation
  - zero-trust-architecture
---

# Tokenization

## Summary

Tokenization swaps a sensitive value (a card number, a national ID, a bank account) for a random surrogate called a token. The token flows through your databases, logs, queues, and analytics while the real value lives only in a small, heavily protected token vault. Systems that hold only tokens hold nothing worth stealing, which shrinks both your risk and your compliance scope.

## Also known as

Data Tokenization, Token Vault. Do not confuse it with tokenization in compilers or natural language processing (splitting text into lexical units), or with bearer tokens used for authentication, which the catalog covers under [Access Token](../access-token/).

## Intent

Remove sensitive data from as many systems as possible by replacing it with a value that has no exploitable meaning, while keeping a controlled, audited path back to the original for the few processes that genuinely need it.

## Problem

Picture a subscription business that charges customers every month. The first version of the billing code stored the [primary account number](https://en.wikipedia.org/wiki/Payment_card_number) (PAN) in the `customers` table so the renewal job could charge it. Then customer support wanted to see the card on file, so the PAN went into the support tool's read replica. The data warehouse copied the table nightly. A debugging session added request bodies to the logs, and now card numbers sit in the log index too.

Every one of those systems is now in scope for the [Payment Card Industry Data Security Standard](https://en.wikipedia.org/wiki/Payment_Card_Industry_Data_Security_Standard) (PCI DSS). Each needs network segmentation, access reviews, encryption at rest, quarterly scans, and an auditor's attention. Worse, a breach of any of them (a leaked warehouse credential, a misconfigured log bucket) exposes real cards.

Encrypting the column helps, but only a little. Every service that reads the column needs the key, so the key spreads as widely as the data did, and an attacker who compromises one of those services gets both.

## Context and forces

- **Most systems need a reference, not the value.** Billing needs "the card for customer 42", analytics needs "the same card was used twice", support needs "Visa ending 4242". Almost nothing needs the full PAN.
- **Compliance scope follows the data.** Under PCI DSS, any system that stores, processes, or transmits cardholder data, or can affect its security, is in scope. Fewer systems touching PANs means a smaller, cheaper audit.
- **Formats are baked in.** Legacy schemas, validation rules, and partner files expect a 16-digit number. Changing every column to an opaque blob is expensive.
- **Some processes must recover the original.** Charging a card, issuing a refund, or meeting a legal request needs the real value.
- **Joins and deduplication matter.** Analysts want to know whether two orders used the same card without seeing it.
- **The vault becomes a target.** Concentrating all the secrets in one place makes that place the most valuable system you run.

## Solution

Put a tokenization service in front of a vault. When sensitive data enters your system, send it straight to the service, which stores it (encrypted) and returns a token. Everything downstream stores and passes the token. Only a short list of authorized callers may detokenize, and every detokenization is logged.

The token has no mathematical relationship to the original. That is what separates tokenization from encryption: a ciphertext can be decrypted by anyone who obtains the key, while a random token can only be resolved by asking the vault. Some products use [format-preserving encryption](https://en.wikipedia.org/wiki/Format-preserving_encryption) to produce tokens without a lookup table ("vaultless tokenization"); those tokens are really ciphertexts, and their security rests on the key, so treat them with the care you would give encrypted data.

The participants are:

- **Capture point**: the form, terminal, or API endpoint where the sensitive value first arrives. Ideally it sends the value directly to the tokenization service (for example, a payment provider's hosted field), so your own servers never see it.
- **Tokenization service**: issues tokens, enforces who may detokenize, and records every request in an [Audit Trail](../audit-trail/).
- **Vault**: the store mapping tokens to encrypted originals, plus a keyed fingerprint index for deduplication.
- **Token consumers**: every other system. They store and compare tokens and never see originals.
- **Detokenizing callers**: the few processes (the payment gateway connector, say) with explicit permission to resolve a token.

## Structure

```mermaid
flowchart LR
    Browser[Checkout form] -- PAN --> TS[Tokenization service]
    TS -- encrypted PAN --> V[(Vault)]
    TS -- token --> Browser
    Browser -- token --> Orders[Order service]
    Orders -- token --> DB[(Orders DB)]
    Orders -- token --> WH[(Warehouse)]
    Billing[Billing job] -- token --> PG[Payment connector]
    PG -- detokenize token --> TS
    PG -- PAN --> Acquirer[Card network]
```

The card number takes one short path: from the browser to the tokenization service, and later from the vault, through the payment connector, to the card network. The order service, its database, the warehouse, and the billing job see only tokens. Only the tokenization service, the vault, and the payment connector sit inside the cardholder data environment; the rest can be argued out of scope, subject to your assessor's agreement.

## Example

This TypeScript tokenization service issues random, format-preserving tokens that keep the last four digits for display, encrypts originals with AES-256-GCM, deduplicates with a keyed fingerprint, and restricts detokenization by caller.

```typescript
import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomInt } from "node:crypto";

export interface VaultRecord {
  token: string;
  fingerprint: string;   // HMAC of the PAN, for dedup and joins
  ciphertext: Buffer;
  iv: Buffer;
  authTag: Buffer;
  createdAt: Date;
}

export interface VaultStore {
  findByFingerprint(fingerprint: string): Promise<VaultRecord | undefined>;
  findByToken(token: string): Promise<VaultRecord | undefined>;
  insert(record: VaultRecord): Promise<void>; // must fail on duplicate token
}

export interface AuditLog {
  record(event: { action: "tokenize" | "detokenize" | "denied"; caller: string; token: string; at: Date }): Promise<void>;
}

export class DetokenizeDeniedError extends Error {
  constructor(caller: string) {
    super(`Caller "${caller}" may not detokenize`);
    this.name = "DetokenizeDeniedError";
  }
}

function luhnValid(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}

export class CardTokenizer {
  constructor(
    private readonly store: VaultStore,
    private readonly audit: AuditLog,
    private readonly dataKey: Buffer,        // 32 bytes, from a KMS, never from config files
    private readonly fingerprintKey: Buffer, // separate key for the HMAC index
    private readonly detokenizers: ReadonlySet<string>,
  ) {}

  async tokenize(pan: string, caller: string): Promise<string> {
    const digits = pan.replace(/[\s-]/g, "");
    if (!/^\d{13,19}$/.test(digits) || !luhnValid(digits)) throw new Error("Not a valid card number");

    const fingerprint = createHmac("sha256", this.fingerprintKey).update(digits).digest("hex");
    const existing = await this.store.findByFingerprint(fingerprint);
    if (existing) return existing.token; // same card, same token

    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.dataKey, iv);
    const ciphertext = Buffer.concat([cipher.update(digits, "utf8"), cipher.final()]);
    const record: VaultRecord = {
      token: this.newToken(digits),
      fingerprint, ciphertext, iv, authTag: cipher.getAuthTag(), createdAt: new Date(),
    };
    await this.store.insert(record);
    await this.audit.record({ action: "tokenize", caller, token: record.token, at: new Date() });
    return record.token;
  }

  async detokenize(token: string, caller: string): Promise<string> {
    if (!this.detokenizers.has(caller)) {
      await this.audit.record({ action: "denied", caller, token, at: new Date() });
      throw new DetokenizeDeniedError(caller);
    }
    const record = await this.store.findByToken(token);
    if (!record) throw new Error("Unknown token");
    const decipher = createDecipheriv("aes-256-gcm", this.dataKey, record.iv);
    decipher.setAuthTag(record.authTag);
    const pan = Buffer.concat([decipher.update(record.ciphertext), decipher.final()]).toString("utf8");
    await this.audit.record({ action: "detokenize", caller, token, at: new Date() });
    return pan;
  }

  // Same length, same last four, random middle, and deliberately Luhn-invalid
  // so a token can never be mistaken for (or charged as) a real card.
  private newToken(pan: string): string {
    for (;;) {
      const lastFour = pan.slice(-4);
      let middle = "";
      for (let i = 0; i < pan.length - 4; i++) middle += String(randomInt(10));
      const candidate = middle + lastFour;
      if (!luhnValid(candidate)) return candidate;
    }
  }
}
```

The token keeps the last four digits because receipts and support screens need them, and PCI DSS permits displaying them. Making tokens fail the [Luhn check](https://en.wikipedia.org/wiki/Luhn_algorithm) is a common safeguard so that a token leaking into a card field gets rejected instead of charged. A production vault would also retry on a token collision, which the store's unique constraint reports.

Here is how the rest of the system uses it. The order service never holds the card number after the first call, and only the payment connector is on the detokenize list.

```typescript
declare const tokenizer: CardTokenizer;
declare const orders: { save(order: { id: string; customerId: string; cardToken: string; amountCents: number }): Promise<void> };
declare const acquirer: { charge(pan: string, amountCents: number, reference: string): Promise<{ approved: boolean }> };

// Order service: receives the PAN once, keeps only the token.
async function placeOrder(customerId: string, pan: string, amountCents: number): Promise<string> {
  const cardToken = await tokenizer.tokenize(pan, "order-service");
  const id = crypto.randomUUID();
  await orders.save({ id, customerId, cardToken, amountCents });
  return id;
}

// Payment connector: the one place allowed to turn a token back into a PAN.
async function chargeOrder(orderId: string, cardToken: string, amountCents: number): Promise<boolean> {
  const pan = await tokenizer.detokenize(cardToken, "payment-connector");
  const { approved } = await acquirer.charge(pan, amountCents, orderId);
  return approved;
}

// Analytics: repeat-card detection works on tokens alone.
function repeatCards(rows: { cardToken: string }[]): Set<string> {
  const seen = new Set<string>();
  const repeats = new Set<string>();
  for (const { cardToken } of rows) (seen.has(cardToken) ? repeats : seen).add(cardToken);
  return repeats;
}

// Construction: three callers, one allowed to detokenize.
// new CardTokenizer(store, audit, dataKey, fingerprintKey, new Set(["payment-connector"]));
```

Even better than this design is never receiving the PAN at all. Most payment providers offer hosted fields or client-side libraries that send the card straight from the browser to the provider and hand your page a token. Then the provider runs the vault, and your servers stay out of the cardholder data path entirely.

## When to use

- You handle payment card data and want to shrink PCI DSS scope to the fewest possible systems.
- Sensitive identifiers (Social Security numbers, bank accounts, health record numbers) need to be stored, joined, and displayed in partial form across many systems, but only a few need the full value.
- Data must flow into analytics, test environments, or third-party processors that should never see the original.
- Existing schemas and partner formats require values that look like the original, so format-preserving tokens avoid a costly migration.
- You need a single choke point to audit and revoke access to a class of sensitive data.

## When to not use

- Only one system ever touches the data, and it needs the plaintext for most operations. Encrypting the field with a well-managed key, as in [Envelope Encryption](../envelope-encryption/), is simpler.
- You need to compute on the value itself (range queries on salaries, fuzzy matching on names). Random tokens destroy that structure.
- The data is a secret your own software uses, such as an API key or database password. That is [Secrets Management](../secrets-management/).
- Passwords. Store those with [Salted Password Hashing](../salted-password-hashing/); you should never be able to recover them.
- You cannot operate a highly available, well-defended vault. A third-party tokenization provider is then the better choice than a homemade one.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Most systems hold nothing sensitive, so a breach there exposes only tokens | The vault concentrates risk and must be the best-defended system you run |
| Can sharply reduce compliance scope and audit cost | Every detokenization adds a network call and a dependency on vault availability |
| Format-preserving tokens fit existing schemas, validators, and files | Format preservation leaks some information (length, last four, sometimes the issuer prefix) |
| Detokenization is centralized, so access is easy to audit and revoke | Deterministic tokens enable joins, and with them frequency analysis |
| Tokens can be scoped per merchant, per environment, or per partner | Migrating away from a provider's tokens means a coordinated bulk export |

The central tension is between reducing exposure and keeping data useful. Every property you preserve in the token (format, last four digits, determinism for joins) makes it easier to use and gives an attacker a little more to work with. Decide per data class which properties downstream systems really need, keep the rest out of the token, and spend your defensive budget on the vault and its detokenization path, because that is where an attacker will go.

## Implementation notes

- **Tokenize at the edge.** The earlier a value becomes a token, the fewer systems ever see it. Strip sensitive fields from request logs before they are written.
- **Separate keys by purpose.** Use one key to encrypt originals and another for the fingerprint HMAC, and keep both in a key management service or [hardware security module](https://en.wikipedia.org/wiki/Hardware_security_module) (HSM). A plain SHA-256 of a card number is not a safe fingerprint: the space of valid PANs is small enough to brute force.
- **Choose determinism deliberately.** Deterministic tokens (same input, same token) support joins and deduplication. Random tokens per use are safer when no join is needed. Some systems issue both.
- **Scope detokenization tightly.** Authenticate callers with something stronger than a shared secret, such as [Mutual TLS](../mutual-tls/), and check permissions on every request ([Complete Mediation](../complete-mediation/)).
- **Watch for detokenization anomalies.** A caller resolving thousands of tokens it never resolved before is a breach in progress. Rate limit and alert on it.
- **Plan for availability.** If checkout depends on the vault, the vault needs the same redundancy as your database. Consider whether tokenization can continue while detokenization is degraded.
- **Test with tokens, not real data.** Copy production tokens into staging and point staging at a test vault that holds fake cards, so test environments never contain real values.

## Known uses

- Payment providers such as Stripe, Braintree, and Adyen return tokens or payment method IDs for stored cards, so merchants never store PANs.
- Card networks issue network tokens through services such as Visa Token Service and Mastercard Digital Enablement Service; mobile wallets like Apple Pay and Google Pay rely on them.
- HashiCorp Vault Enterprise offers a Transform secrets engine with tokenization and format-preserving encryption modes.
- Google Cloud Sensitive Data Protection supports pseudonymization transformations, including format-preserving encryption and cryptographic hashing, for de-identifying datasets.

## Related patterns

- [Envelope Encryption](../envelope-encryption/): protects data where it is stored; tokenization removes it from most places instead. A vault commonly uses envelope encryption internally.
- [Secrets Management](../secrets-management/): stores the keys the vault depends on; it protects your credentials, while tokenization protects your customers' data.
- [Principle of Least Privilege](../principle-of-least-privilege/): the reasoning behind limiting detokenization to a few callers.
- [Defense in Depth](../defense-in-depth/): tokenization is one layer; network segmentation, access control, and monitoring around the vault are others.
- [Audit Trail](../audit-trail/): every detokenization should leave a record.
- [Complete Mediation](../complete-mediation/): check the caller's permission on every detokenize call, not once per session.
- [Zero Trust Architecture](../zero-trust-architecture/): treats the vault's callers as untrusted until each request is authenticated and authorized.

## References and further reading

- PCI Security Standards Council, *Information Supplement: PCI DSS Tokenization Guidelines*, 2011. <https://www.pcisecuritystandards.org/documents/Tokenization_Guidelines_Info_Supplement.pdf>
- PCI Security Standards Council, *Payment Card Industry Data Security Standard*, version 4.0, 2022. <https://www.pcisecuritystandards.org/document_library/>
- Morris Dworkin, *Recommendation for Block Cipher Modes of Operation: Methods for Format-Preserving Encryption*, NIST Special Publication 800-38G, National Institute of Standards and Technology, 2016.
- Ross Anderson, *Security Engineering: A Guide to Building Dependable Distributed Systems*, 3rd edition, Wiley, 2020. See the chapter on banking and bookkeeping.
- Wikipedia, "Tokenization (data security)". <https://en.wikipedia.org/wiki/Tokenization_(data_security)>
- Wikipedia, "Format-preserving encryption". <https://en.wikipedia.org/wiki/Format-preserving_encryption>
- Wikipedia, "Payment Card Industry Data Security Standard". <https://en.wikipedia.org/wiki/Payment_Card_Industry_Data_Security_Standard>
