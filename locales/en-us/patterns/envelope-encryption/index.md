---
title: Envelope Encryption
slug: envelope-encryption
category: security
kind: pattern
summary: Encrypt data with a fresh data key, encrypt that data key with a master key that never leaves a key management service, and store the wrapped key beside the ciphertext.
aliases:
  - Key Wrapping
  - Two-Tier Key Hierarchy
  - DEK and KEK
tags:
  - cryptography
  - key-management
  - data-protection
  - encryption-at-rest
related:
  - secrets-management
  - tokenization-data-security
  - salted-password-hashing
  - defense-in-depth
  - principle-of-least-privilege
  - audit-trail
  - mutual-tls
---

# Envelope Encryption

## Summary

Envelope encryption uses two layers of keys. Each piece of data is encrypted locally with its own data encryption key (DEK), and that DEK is then encrypted ("wrapped") by a key encryption key (KEK) held in a key management service (KMS) or hardware security module. You store the wrapped DEK next to the ciphertext, like a letter in a sealed envelope, and call the KMS only to unwrap small keys, never to process bulk data.

## Also known as

Key wrapping, two-tier (or multi-tier) key hierarchy, DEK/KEK encryption. Cloud providers use the term "envelope encryption" in their KMS documentation; the underlying primitive is called [key wrap](https://en.wikipedia.org/wiki/Key_Wrap).

## Intent

Encrypt large or numerous data items efficiently and locally, while keeping the root key material inside a hardened, audited service, so that keys can be rotated, access can be controlled and logged centrally, and data can be made unreadable by destroying a single key.

## Problem

Your healthcare scheduling platform stores clinical notes for 300 clinics in a document database and in object storage. A regulator and your largest customers require encryption at rest with keys they can audit and, for some customers, keys they control and can revoke.

The obvious approaches all hurt. Encrypting everything with one key stored in the application's config means anyone who reads the config and a database backup reads everything, and rotating that key means re-encrypting terabytes. Sending every note to the KMS's encrypt API keeps the key safe, but KMS calls have size limits (commonly a few kilobytes), add network latency to every read and write, cost money per request, and are rate limited. A single key for all tenants also means one customer cannot revoke access to their own data without affecting everyone.

You need local, fast encryption of arbitrary amounts of data, with the actual root keys never leaving a hardened service, per-tenant control, and rotation that does not mean rewriting every byte.

## Context and forces

- **Bulk encryption must be local.** Data volume and latency rule out sending payloads to a remote service.
- **Root keys must be protected.** Keys in application memory and config are exposed to anyone who compromises the application host or its backups. A [hardware security module](https://en.wikipedia.org/wiki/Hardware_security_module) (HSM) or cloud KMS keeps them non-exportable.
- **Every key use should be authorized and audited.** You want to know which service decrypted which tenant's data, and to revoke that ability centrally.
- **Keys must rotate.** Policies and standards such as NIST SP 800-57 define cryptoperiods; re-encrypting all data each time is impractical.
- **One key per item limits blast radius.** If a data key leaks, only one item is exposed.
- **KMS calls cost latency and money.** Unwrapping per item can become a bottleneck for hot read paths.

## Solution

Build a key hierarchy with at least two levels:

1. **Key encryption key (KEK).** Lives inside the KMS or HSM and never leaves it. You refer to it by identifier. Access is governed by KMS policy and every use is logged. Typically one per tenant, per data classification, or per service.
2. **Data encryption key (DEK).** A random symmetric key (for example 256-bit AES) generated per object, file, or record. It encrypts the data locally with an [authenticated encryption](https://en.wikipedia.org/wiki/Authenticated_encryption) mode such as AES-GCM.

To encrypt, ask the KMS to generate a DEK under a KEK. The KMS returns the DEK twice: once in plaintext and once wrapped by the KEK. Encrypt the data with the plaintext DEK, erase the plaintext DEK from memory, and store the ciphertext together with the wrapped DEK, the KEK identifier, the nonce, and the authentication tag.

To decrypt, send the wrapped DEK to the KMS, which checks policy, unwraps it with the KEK, logs the call, and returns the plaintext DEK. Decrypt the data locally.

Bind context to both layers. An **encryption context** (for example `{tenantId, recordType}`) passed to the KMS is cryptographically bound to the wrapped DEK, and the same context used as additional authenticated data (AAD) for the data encryption stops an attacker from moving a ciphertext from one tenant's row to another's.

The participants are the **KMS** (holds KEKs, wraps and unwraps), the **encryptor** (application library that does local encryption), the **envelope** (stored record of ciphertext plus metadata), and the **key policy** (who may use which KEK for which context).

Rotation becomes cheap. Rotating a KEK means re-wrapping each small DEK under the new KEK version, or simply letting new data use the new version while KMS keeps old versions for decryption. The bulk data never changes. And [crypto-shredding](https://en.wikipedia.org/wiki/Crypto-shredding) becomes possible: schedule deletion of a tenant's KEK and all their DEKs, and therefore all their data, become unrecoverable, including in backups.

## Structure

```mermaid
flowchart TB
    subgraph KMS["Key management service (HSM-backed)"]
        KEK["KEK: tenant-42 (non-exportable)"]
    end
    subgraph App["Application"]
        GEN["GenerateDataKey(tenant-42, context)"]
        ENC["AES-256-GCM encrypt (AAD = context)"]
    end
    subgraph Store["Database or object storage"]
        ENV["envelope: kekId, wrappedDek, iv, tag, ciphertext"]
    end
    GEN -->|request| KEK
    KEK -->|plaintext DEK + wrapped DEK| GEN
    GEN -->|plaintext DEK, then discard| ENC
    ENC --> ENV
    GEN -->|wrapped DEK| ENV
```

The application asks the KMS for a data key under the tenant's KEK. It uses the plaintext DEK once for local authenticated encryption and then drops it. The stored envelope carries everything needed to decrypt later except the KEK, which never leaves the KMS. Decryption reverses the flow: send the wrapped DEK and context to the KMS, get the DEK back, and open the envelope locally.

## Example

The code depends on a small `KeyManagementService` interface, so the same encryptor works with a cloud KMS in production and an in-memory implementation in tests. Data is encrypted with AES-256-GCM, and the encryption context is bound at both layers.

```typescript
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export type EncryptionContext = Readonly<Record<string, string>>;

export interface KeyManagementService {
  generateDataKey(kekId: string, context: EncryptionContext): Promise<{ plaintext: Buffer; wrapped: Buffer; kekId: string }>;
  unwrap(kekId: string, wrapped: Buffer, context: EncryptionContext): Promise<Buffer>;
  rewrap(kekId: string, wrapped: Buffer, context: EncryptionContext, newKekId: string): Promise<Buffer>;
}

export interface Envelope {
  version: 1;
  kekId: string;
  wrappedDek: string; // base64
  iv: string;         // base64, 12 bytes
  tag: string;        // base64, 16 bytes
  ciphertext: string; // base64
}

// Canonical form so the same context always yields the same AAD bytes.
const aad = (context: EncryptionContext): Buffer =>
  Buffer.from(JSON.stringify(Object.entries(context).sort(([a], [b]) => a.localeCompare(b))));

export class EnvelopeEncryptor {
  constructor(private readonly kms: KeyManagementService) {}

  async encrypt(kekId: string, plaintext: Buffer, context: EncryptionContext): Promise<Envelope> {
    const dek = await this.kms.generateDataKey(kekId, context);
    try {
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", dek.plaintext, iv);
      cipher.setAAD(aad(context));
      const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
      return {
        version: 1,
        kekId: dek.kekId,
        wrappedDek: dek.wrapped.toString("base64"),
        iv: iv.toString("base64"),
        tag: cipher.getAuthTag().toString("base64"),
        ciphertext: ciphertext.toString("base64"),
      };
    } finally {
      dek.plaintext.fill(0); // best effort: do not keep the DEK around
    }
  }

  async decrypt(envelope: Envelope, context: EncryptionContext): Promise<Buffer> {
    const dek = await this.kms.unwrap(envelope.kekId, Buffer.from(envelope.wrappedDek, "base64"), context);
    try {
      const decipher = createDecipheriv("aes-256-gcm", dek, Buffer.from(envelope.iv, "base64"));
      decipher.setAAD(aad(context));
      decipher.setAuthTag(Buffer.from(envelope.tag, "base64"));
      // final() throws if the ciphertext, tag, or context was tampered with.
      return Buffer.concat([decipher.update(Buffer.from(envelope.ciphertext, "base64")), decipher.final()]);
    } finally {
      dek.fill(0);
    }
  }

  // KEK rotation: only the small wrapped key changes; the ciphertext is untouched.
  async rotate(envelope: Envelope, context: EncryptionContext, newKekId: string): Promise<Envelope> {
    const wrapped = await this.kms.rewrap(
      envelope.kekId, Buffer.from(envelope.wrappedDek, "base64"), context, newKekId,
    );
    return { ...envelope, kekId: newKekId, wrappedDek: wrapped.toString("base64") };
  }
}
```

For tests and local development, an in-memory KMS wraps DEKs with AES-GCM under KEKs it holds itself. In production you would replace it with an adapter around your cloud provider's KMS SDK, whose generate-data-key and decrypt operations behave the same way.

```typescript
export class InMemoryKms implements KeyManagementService {
  private readonly keks = new Map<string, Buffer>();

  createKey(kekId: string): void {
    this.keks.set(kekId, randomBytes(32));
  }

  async generateDataKey(kekId: string, context: EncryptionContext) {
    const plaintext = randomBytes(32);
    return { plaintext: Buffer.from(plaintext), wrapped: this.wrap(kekId, plaintext, context), kekId };
  }

  async unwrap(kekId: string, wrapped: Buffer, context: EncryptionContext): Promise<Buffer> {
    const kek = this.kek(kekId);
    const decipher = createDecipheriv("aes-256-gcm", kek, wrapped.subarray(0, 12));
    decipher.setAAD(aad(context));
    decipher.setAuthTag(wrapped.subarray(12, 28));
    return Buffer.concat([decipher.update(wrapped.subarray(28)), decipher.final()]);
  }

  async rewrap(kekId: string, wrapped: Buffer, context: EncryptionContext, newKekId: string) {
    const dek = await this.unwrap(kekId, wrapped, context);
    try {
      return this.wrap(newKekId, dek, context);
    } finally {
      dek.fill(0);
    }
  }

  private wrap(kekId: string, dek: Buffer, context: EncryptionContext): Buffer {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.kek(kekId), iv);
    cipher.setAAD(aad(context));
    const body = Buffer.concat([cipher.update(dek), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), body]);
  }

  private kek(kekId: string): Buffer {
    const key = this.keks.get(kekId);
    if (!key) throw new Error(`unknown or deleted KEK ${kekId}`);
    return key;
  }
}

// Usage: per-tenant KEKs for clinical notes.
const kms = new InMemoryKms();
kms.createKey("tenant-42/v1");
const encryptor = new EnvelopeEncryptor(kms);

const context = { tenantId: "42", recordType: "clinical-note" };
const envelope = await encryptor.encrypt("tenant-42/v1", Buffer.from("Patient reports improvement."), context);
// Persist JSON.stringify(envelope) in the notes table or as object metadata.

const note = await encryptor.decrypt(envelope, context);
console.log(note.toString("utf8"));

kms.createKey("tenant-42/v2");
const rotated = await encryptor.rotate(envelope, context, "tenant-42/v2");
```

The context matters as much as the keys. If someone copies tenant 42's envelope into tenant 7's row, decrypting with tenant 7's context fails at the KMS (wrong context for the wrapped key) and again at GCM (wrong AAD), instead of silently returning another clinic's notes. The fresh 12-byte random IV for each encryption is safe here because each DEK encrypts exactly one message; if you reuse a DEK for many messages, track how many to stay well within [Galois/Counter Mode](https://en.wikipedia.org/wiki/Galois/Counter_Mode) limits.

## When to use

- Encrypting application data at rest (records, files, backups, message payloads) with keys protected by a KMS or HSM.
- Multi-tenant systems where each customer needs a separate key, independent revocation, or customer-managed keys.
- Large objects that exceed KMS request size limits, or high-volume paths where remote encryption per item would be too slow or expensive.
- When you need key rotation without re-encrypting all stored data.
- When you need crypto-shredding: making data unrecoverable everywhere, including backups, by destroying a key.

## When to not use

- For storing user passwords. Passwords should be verified, never decrypted; use [Salted Password Hashing](../salted-password-hashing/).
- When the platform already provides transparent encryption at rest that meets your requirements (managed disk or database encryption, which typically uses envelope encryption internally). Do not add an application layer without a threat it addresses.
- For tiny secrets such as an API key or a password your service needs to read. Store those in [Secrets Management](../secrets-management/) and let it handle encryption.
- When you need to use sensitive values in downstream systems without exposing them, such as card numbers in analytics. [Tokenization](../tokenization-data-security/) replaces the value with a meaningless token rather than encrypting it.
- When you cannot operate key policy, auditing, and backups of the KMS keys. A deleted or inaccessible KEK means permanent data loss.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Bulk data is encrypted locally at full speed, regardless of size | More moving parts: key hierarchy, envelope format, KMS integration |
| Root keys never leave the KMS or HSM | Every decrypt needs a KMS call unless you cache DEKs, which weakens isolation |
| Central policy and audit for every key use | KMS availability becomes a dependency for reads |
| Cheap KEK rotation by re-wrapping small keys | Losing or deleting a KEK destroys data irreversibly |
| Per-tenant KEKs enable separate revocation and crypto-shredding | Encrypted fields cannot be indexed, searched, or sorted by the database |

The central tension is between isolation and cost. The purest design uses a fresh DEK per item and a KMS call for every decrypt, which gives the finest-grained audit and the smallest blast radius at the highest latency and price. Caching unwrapped DEKs for a short time, or reusing one DEK for a batch of items, makes reads cheap but widens what a memory compromise exposes and makes the KMS log less precise. Choose the cache lifetime and reuse limits deliberately, write them down, and make them configurable per data classification.

## Implementation notes

- **Use a vetted library where possible.** The AWS Encryption SDK and Google Tink implement envelope encryption, key commitment, and data-key caching correctly. Write your own only for the thin adapter layer.
- **Version the envelope format.** Include a version field, the KEK identifier, and algorithm details, so you can change algorithms later without guessing how old records were written.
- **Bind context, and make it canonical.** Use stable, non-secret identifiers (tenant, table, record type, record ID) and serialize them deterministically, as the `aad` helper does.
- **Never store plaintext DEKs.** Not in logs, caches on disk, or error messages. Zero buffers after use, accepting that garbage-collected runtimes make this best effort.
- **Protect against KEK deletion.** Enable deletion windows or soft-delete in the KMS, restrict who can schedule key deletion, and alert on it.
- **Rotate KEKs on a schedule.** Most KMS products can rotate automatically by adding a new key version while keeping old versions for decryption. Re-wrap old DEKs in the background if policy requires it.
- **Restrict KMS permissions.** Grant each service decrypt rights only on the KEKs and contexts it needs, following the [Principle of Least Privilege](../principle-of-least-privilege/), and send KMS logs to your [Audit Trail](../audit-trail/).
- **Test tampering.** Unit tests should show that a changed byte in the ciphertext, tag, wrapped key, or context makes decryption fail.

## Known uses

- AWS KMS exposes `GenerateDataKey` and `Decrypt` for envelope encryption, and services such as Amazon S3 and Amazon EBS use it for server-side encryption.
- Google Cloud KMS documents envelope encryption as its recommended approach, and Google Cloud services use it for customer-managed encryption keys.
- Azure Storage client-side encryption wraps a per-blob content encryption key with a key encryption key from Azure Key Vault.
- HashiCorp Vault's transit secrets engine can generate data keys for envelope encryption.
- Kubernetes can encrypt Secrets at rest in etcd using a KMS provider plugin that follows the same DEK and KEK model.

## Related patterns

- [Secrets Management](../secrets-management/): stores small secrets and often protects them with envelope encryption internally.
- [Tokenization](../tokenization-data-security/): replaces sensitive values with surrogates instead of encrypting them in place.
- [Salted Password Hashing](../salted-password-hashing/): the one-way alternative for values you only need to verify.
- [Defense in Depth](../defense-in-depth/): application-level envelope encryption adds a layer beneath disk and database encryption.
- [Principle of Least Privilege](../principle-of-least-privilege/): scopes which services may unwrap which tenants' keys.
- [Audit Trail](../audit-trail/): KMS logs show every unwrap, by whom, and for which context.
- [Mutual TLS](../mutual-tls/): protects the data in transit that envelope encryption protects at rest.

## References and further reading

- Amazon Web Services, "AWS KMS cryptography essentials" (envelope encryption), AWS Key Management Service Developer Guide. <https://docs.aws.amazon.com/kms/latest/developerguide/kms-cryptography.html>
- Amazon Web Services, "Encryption context", AWS Key Management Service Developer Guide. <https://docs.aws.amazon.com/kms/latest/developerguide/encrypt_context.html>
- Google Cloud, "Envelope encryption", Cloud KMS documentation. <https://cloud.google.com/kms/docs/envelope-encryption>
- Microsoft, "Client-side encryption for blobs", Microsoft Learn. <https://learn.microsoft.com/en-us/azure/storage/common/storage-client-side-encryption>
- Elaine Barker, *Recommendation for Key Management: Part 1, General*, NIST SP 800-57 Part 1 Revision 5, 2020. <https://doi.org/10.6028/NIST.SP.800-57pt1r5>
- Morris Dworkin, *Recommendation for Block Cipher Modes of Operation: Galois/Counter Mode (GCM) and GMAC*, NIST SP 800-38D, 2007. <https://doi.org/10.6028/NIST.SP.800-38D>
- J. Schaad and R. Housley, "Advanced Encryption Standard (AES) Key Wrap Algorithm", RFC 3394, IETF, 2002. <https://www.rfc-editor.org/rfc/rfc3394>
- OWASP Cheat Sheet Series, "Cryptographic Storage Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html>
- Amazon Web Services, "What is the AWS Encryption SDK?". <https://docs.aws.amazon.com/encryption-sdk/latest/developer-guide/introduction.html>
- Google, Tink cryptographic library documentation. <https://developers.google.com/tink>
