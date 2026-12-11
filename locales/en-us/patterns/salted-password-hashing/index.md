---
title: Salted Password Hashing
slug: salted-password-hashing
category: security
kind: pattern
summary: Store passwords as the output of a slow, memory-hard hash function computed over the password plus a unique random salt, never as plaintext or reversible ciphertext.
aliases:
  - Password Hashing
  - Adaptive Password Hashing
  - Password Storage
tags:
  - authentication
  - cryptography
  - credentials
related:
  - multi-factor-authentication
  - api-key
  - secrets-management
  - envelope-encryption
  - defense-in-depth
  - rate-limiting
  - secure-by-default
---

# Salted Password Hashing

## Summary

Never store a user's password. Store a value derived from it by a deliberately slow, salted one-way function (Argon2id, scrypt, bcrypt, or PBKDF2), together with the salt and the cost parameters. At login, recompute the function over the submitted password and compare. If the database leaks, attackers get no passwords directly and must spend real computing time on every guess for every account separately.

## Also known as

Password hashing, adaptive password hashing, password storage. The functions involved are often called password hashing functions or password-based [key derivation functions](https://en.wikipedia.org/wiki/Key_derivation_function) (KDFs).

## Intent

Make a stolen credential database as useless as possible: no plaintext to read, no shared work an attacker can reuse across users, and a per-guess cost high enough that only weak passwords fall, and only slowly.

## Problem

Your bookings platform has 4 million customer accounts. A backup of the `users` table is accidentally exposed in a public storage bucket. What happens next depends entirely on one column.

If it holds plaintext, every account is compromised instantly, along with every other site where those customers reused the password. If it holds passwords encrypted with a key that sits in the same config repository, the result is the same after one more step. If it holds unsalted SHA-256 hashes, attackers look them up in precomputed [rainbow tables](https://en.wikipedia.org/wiki/Rainbow_table) and crack the common ones in minutes; worse, every user with `Summer2024!` has the same hash, so cracking one cracks thousands. Even with a salt, SHA-256 is designed to be fast, and a single modern GPU computes billions of SHA-256 hashes per second, so a [brute-force](https://en.wikipedia.org/wiki/Brute-force_attack) dictionary run gets through a large share of human-chosen passwords overnight.

The problem is that passwords are low-entropy secrets chosen by people. The defense cannot depend on the secret being hard to guess; it has to make each guess expensive and make sure no guess helps with more than one account.

## Context and forces

- **Breaches happen.** SQL injection, leaked backups, insider access, and misconfigured replicas all expose tables. Plan for the hash column to be public someday.
- **Human passwords are guessable.** Dictionaries, leaked-password lists, and mangling rules cover most of what people choose.
- **Attackers have parallel hardware.** GPUs and custom chips make cheap, fast hash functions trivial to attack at scale.
- **Login must stay fast enough.** Each login runs the hash once. A quarter of a second is acceptable; ten seconds is not, and expensive hashing on an unauthenticated endpoint is a denial-of-service surface.
- **Hardware gets faster every year.** A cost that was adequate in 2015 is weak today, so parameters must be adjustable without forcing password resets.
- **Encryption is reversible.** Anything that can be decrypted can be decrypted by whoever steals the key along with the data.

## Solution

Hash each password with a dedicated password hashing function, using a fresh random salt per password, and store the result in a self-describing format.

- **Salt.** A [salt](https://en.wikipedia.org/wiki/Salt_(cryptography)) is a random value (16 bytes is plenty) generated per password and stored next to the hash. It is not secret. Its job is to make identical passwords produce different hashes and to make precomputed tables useless, so attackers must attack each account on its own.
- **Slow, memory-hard function.** Use Argon2id (RFC 9106) where available, scrypt (RFC 7914) as a strong alternative, bcrypt for legacy compatibility, or PBKDF2 (RFC 8018) with a high iteration count where only FIPS-validated primitives are allowed. These functions take a tunable work factor, and Argon2id and scrypt also require a configurable amount of memory, which blunts GPU and ASIC attacks.
- **Self-describing storage.** Store algorithm, parameters, salt, and hash together in one string, for example in the PHC string format (`$argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>`). This lets you raise parameters later and still verify old hashes.
- **Rehash on login.** When a user logs in successfully with a hash that uses outdated parameters, you have the plaintext in memory for a moment; compute and store a new hash with current parameters.
- **Optional pepper.** A [pepper](https://en.wikipedia.org/wiki/Pepper_(cryptography)) is a secret key, kept outside the database (in a secrets manager or a hardware security module), applied with HMAC before or after hashing. A database-only leak then yields nothing crackable.

The participants are the **password hasher** (the function and its parameters), the **credential store** (one row per user with the encoded hash), the **verifier** (login code that recomputes and compares in constant time), and the **policy** (current target parameters and the rehash rule).

## Structure

```mermaid
flowchart LR
    subgraph Registration
        P1[password] --> H1[scrypt or Argon2id]
        S1[random 16-byte salt] --> H1
        H1 --> E1["$scrypt$ln=17,r=8,p=1$salt$hash"]
        E1 --> DB[(users.password_hash)]
    end
    subgraph Login
        P2[submitted password] --> H2[same function, stored salt and params]
        DB --> H2
        H2 --> C{constant-time equal?}
        C -->|yes, params outdated| R[rehash with current params]
        C -->|yes| OK[authenticated]
        C -->|no| NO[reject]
    end
```

At registration, a new salt and the current parameters produce a hash, and the encoded string goes into the database. At login, the verifier parses the stored string, reruns the same function with the stored salt and parameters over the submitted password, and compares the outputs in constant time. If the match succeeds and the stored parameters are below current policy, it upgrades the hash on the spot.

## Example

Node.js ships scrypt in `node:crypto`, so this example needs no dependencies. It follows the OWASP Password Storage Cheat Sheet's scrypt guidance (N = 2^17, r = 8, p = 1), which needs about 128 MiB of memory per hash, so it raises `maxmem` above the default.

```typescript
import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

interface ScryptParams { logN: number; r: number; p: number }

const CURRENT: ScryptParams = { logN: 17, r: 8, p: 1 };
const KEY_LENGTH = 32;
const SALT_LENGTH = 16;

function derive(password: string, salt: Buffer, params: ScryptParams): Promise<Buffer> {
  const options: ScryptOptions = {
    N: 2 ** params.logN,
    r: params.r,
    p: params.p,
    maxmem: 256 * 1024 * 1024, // must exceed 128 * N * r bytes
  };
  return new Promise((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, KEY_LENGTH, options, (err, key) =>
      err ? reject(err) : resolve(key),
    );
  });
}

function encode(params: ScryptParams, salt: Buffer, hash: Buffer): string {
  return `$scrypt$ln=${params.logN},r=${params.r},p=${params.p}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

function decode(stored: string): { params: ScryptParams; salt: Buffer; hash: Buffer } | null {
  const m = /^\$scrypt\$ln=(\d+),r=(\d+),p=(\d+)\$([A-Za-z0-9+/=]+)\$([A-Za-z0-9+/=]+)$/.exec(stored);
  if (!m) return null;
  return {
    params: { logN: Number(m[1]), r: Number(m[2]), p: Number(m[3]) },
    salt: Buffer.from(m[4], "base64"),
    hash: Buffer.from(m[5], "base64"),
  };
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  return encode(CURRENT, salt, await derive(password, salt, CURRENT));
}

export async function verifyPassword(
  password: string,
  stored: string,
): Promise<{ valid: boolean; upgradedHash?: string }> {
  const parsed = decode(stored);
  if (!parsed) return { valid: false };
  const candidate = await derive(password, parsed.salt, parsed.params);
  const valid = candidate.length === parsed.hash.length && timingSafeEqual(candidate, parsed.hash);
  if (!valid) return { valid: false };

  const outdated =
    parsed.params.logN < CURRENT.logN || parsed.params.r !== CURRENT.r || parsed.params.p !== CURRENT.p;
  return outdated ? { valid: true, upgradedHash: await hashPassword(password) } : { valid: true };
}
```

The login service uses it like this. Note the dummy verification when the email is unknown, so response timing does not reveal which emails have accounts, and the length cap, which bounds the work an attacker can force per request.

```typescript
interface UserRow { id: string; email: string; passwordHash: string }

declare const db: {
  findUserByEmail(email: string): Promise<UserRow | undefined>;
  updatePasswordHash(userId: string, hash: string): Promise<void>;
};

const MAX_PASSWORD_LENGTH = 256;
const DUMMY_HASH = await hashPassword(randomBytes(16).toString("hex"));

export async function register(email: string, password: string): Promise<string> {
  if (password.length < 12 || password.length > MAX_PASSWORD_LENGTH) {
    throw new Error("Password must be 12 to 256 characters");
  }
  return hashPassword(password); // persist this string, never the password
}

export async function login(email: string, password: string): Promise<string | null> {
  if (password.length > MAX_PASSWORD_LENGTH) return null;
  const user = await db.findUserByEmail(email.trim().toLowerCase());
  const result = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !result.valid) return null;

  if (result.upgradedHash) await db.updatePasswordHash(user.id, result.upgradedHash);
  return user.id;
}
```

Three choices here are deliberate. The password is Unicode-normalized before hashing so the same password typed on different keyboards hashes identically. Comparison uses `timingSafeEqual` after a length check, since that function throws on unequal lengths. And `verifyPassword` returns an upgraded hash instead of writing it, keeping the hashing module free of database concerns and easy to test.

## When to use

- Any time your system stores a secret that a human chose or memorized: account passwords, PINs used as passwords, passphrases.
- Recovery codes and backup codes for [Multi-Factor Authentication](../multi-factor-authentication/), which are short enough to be worth protecting the same way.
- When migrating away from a legacy scheme (unsalted MD5 or SHA-1, or reversible encryption), as the target format.
- When you must derive an encryption key from a passphrase, using the same functions as a KDF.

## When to not use

- For high-entropy random credentials such as [API Keys](../api-key/) or session tokens. A single SHA-256 is enough because they cannot be guessed, and a slow hash would only add latency to every request.
- When you need the original value back, for example a database password your service must present to a server. That is a job for [Secrets Management](../secrets-management/) or [Envelope Encryption](../envelope-encryption/), not hashing.
- When you can avoid storing passwords entirely by delegating login to an identity provider through single sign-on, or by using passkeys. The safest password database is the one you do not have.
- For general data integrity or checksums, where fast hashes like SHA-256 are the right tool.

## Trade-offs

| Pros | Cons |
| --- | --- |
| A leaked table reveals no passwords directly | Every login costs tens to hundreds of milliseconds of CPU and real memory |
| Salts force per-account attacks and defeat rainbow tables | Expensive hashing on a public endpoint can be abused for denial of service |
| Tunable cost keeps pace with hardware through rehash on login | Weak passwords still fall to targeted guessing, only more slowly |
| Self-describing format allows gradual algorithm migration | Users who never log in keep old, weaker hashes until forced reset |
| Well understood, with mature library support in every language | Parameter choice needs benchmarking on your production hardware |

The central tension is between the cost you impose on attackers and the cost you pay on every legitimate login. You buy safety in CPU time and memory, and you buy it on the servers that also have to stay responsive under load. The usual resolution is to benchmark your hardware, pick the highest parameters that keep a single verification under roughly a quarter of a second, protect the login endpoint with [Rate Limiting](../rate-limiting/), and revisit the numbers every year or two.

## Implementation notes

- **Use a library or the platform.** Do not invent a construction such as `sha256(salt + password)` repeated a few times. Use Argon2id, scrypt, bcrypt, or PBKDF2 from a maintained implementation.
- **Know bcrypt's limits.** bcrypt uses only the first 72 bytes of input. Either cap passwords at 72 bytes or prehash carefully (HMAC with a pepper, encoded as base64), since raw binary prehashes can contain null bytes that some implementations truncate.
- **Upgrade legacy hashes without waiting.** Wrap old hashes: store `scrypt(md5_hash)` for every user now, mark the row as wrapped, and replace it with a direct hash at next login. That closes the exposure immediately.
- **Keep peppers out of the database.** If you use one, keep it in a secrets manager or hardware security module and plan how to rotate it, since rotation needs either a reset or a versioned pepper.
- **Hash off the event loop.** In Node.js the async `scrypt` runs on the libuv thread pool; size the pool (`UV_THREADPOOL_SIZE`) for concurrent logins.
- **Never log passwords.** Strip them from request logs, error reports, and analytics, including failed attempts, which often contain a password typed into the username field.
- **Check against breached passwords.** NIST SP 800-63B recommends rejecting passwords found in known breach corpora at registration and change.
- **Test with low parameters.** Inject parameters so unit tests run with a tiny cost while an integration test pins the production values.

## Known uses

- Unix systems have stored salted password hashes since the late 1970s; modern Linux distributions use yescrypt or SHA-512-based crypt in `/etc/shadow`.
- Django defaults to PBKDF2 with SHA-256 and supports Argon2 and bcrypt, upgrading hashes on login when settings change.
- Spring Security's `DelegatingPasswordEncoder` stores an algorithm identifier prefix so applications can migrate between encoders.
- Argon2 won the Password Hashing Competition in 2015 and is now standardized in RFC 9106.
- bcrypt, introduced by OpenBSD in 1999, remains the default in many frameworks, including Ruby on Rails' `has_secure_password`.

## Related patterns

- [Multi-Factor Authentication](../multi-factor-authentication/): adds a factor that a stolen or cracked password cannot provide.
- [API Key](../api-key/): high-entropy machine credentials, stored with a fast hash instead of a slow one.
- [Secrets Management](../secrets-management/): the right home for a pepper, and for secrets your service must read back.
- [Envelope Encryption](../envelope-encryption/): the reversible counterpart, for data you must decrypt later; passwords should never be encrypted instead of hashed.
- [Rate Limiting](../rate-limiting/): limits online guessing and the CPU an attacker can force you to spend.
- [Defense in Depth](../defense-in-depth/): hashing limits the damage of a breach; it does not prevent the breach.
- [Secure by Default](../secure-by-default/): frameworks that hash passwords correctly out of the box spare every team from getting it right alone.

## References and further reading

- OWASP Cheat Sheet Series, "Password Storage Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html>
- National Institute of Standards and Technology, *Digital Identity Guidelines: Authentication and Authenticator Management*, NIST SP 800-63B-4, 2025. <https://doi.org/10.6028/NIST.SP.800-63B-4>
- Robert Morris and Ken Thompson, "Password Security: A Case History", *Communications of the ACM* 22(11), 1979.
- Niels Provos and David Mazières, "A Future-Adaptable Password Scheme", USENIX Annual Technical Conference, 1999. <https://www.usenix.org/legacy/events/usenix99/provos/provos.pdf>
- A. Biryukov, D. Dinu, D. Khovratovich, and S. Josefsson, "Argon2 Memory-Hard Function for Password Hashing and Proof-of-Work Applications", RFC 9106, IETF, 2021. <https://www.rfc-editor.org/rfc/rfc9106>
- C. Percival and S. Josefsson, "The scrypt Password-Based Key Derivation Function", RFC 7914, IETF, 2016. <https://www.rfc-editor.org/rfc/rfc7914>
- K. Moriarty, B. Kaliski, and A. Rusch, "PKCS #5: Password-Based Cryptography Specification Version 2.1", RFC 8018, IETF, 2017. <https://www.rfc-editor.org/rfc/rfc8018>
- Password Hashing Competition. <https://www.password-hashing.net/>
- Node.js documentation, "Crypto". <https://nodejs.org/api/crypto.html>
- Wikipedia, "Salt (cryptography)". <https://en.wikipedia.org/wiki/Salt_(cryptography)>
