---
title: Secrets Management
slug: secrets-management
category: security
kind: pattern
summary: Keep credentials, keys, and tokens out of code and configuration by storing them in a dedicated, access-controlled, audited service that hands them to authorized workloads at runtime and rotates them.
aliases:
  - Secret Store
  - Secrets Vault
  - Credential Management
tags:
  - credentials
  - configuration
  - key-management
  - operations
related:
  - externalized-configuration
  - envelope-encryption
  - api-key
  - mutual-tls
  - principle-of-least-privilege
  - audit-trail
  - sidecar
  - salted-password-hashing
---

# Secrets Management

## Summary

Secrets management treats credentials (database passwords, API keys, signing keys, certificates) as a distinct kind of data with its own lifecycle. A central secret store holds them encrypted, authenticates each workload by its platform identity, grants each one only the secrets it needs, logs every access, and rotates or generates secrets so that none lives long. Application code asks for a secret at runtime instead of finding it in a file.

## Also known as

Secret store, secrets vault, credential management. Products are often called vaults or key vaults; the pattern is independent of any product.

## Intent

Ensure that every secret has a single authoritative home, reaches only the workloads that need it, is never written into source code, images, or logs, can be rotated without a release, and leaves an audit record every time it is read.

## Problem

Your inventory service connects to PostgreSQL, a payment provider, and a message broker. The database password started life in `config/production.json`, which is in Git. Later it moved to an environment variable set in the deployment manifest, which is also in Git, base64-encoded. The payment provider key is pasted into the CI system, three developers' `.env` files, and a wiki page titled "prod creds".

A contractor leaves. Nobody knows which secrets they saw. Rotating the database password means editing four places, redeploying six services in the right order, and hoping nobody's laptop script breaks. So nobody rotates it, and the password is now five years old. When a CI log accidentally prints the environment during a failed build, the key is exposed to everyone with access to build logs, and you cannot tell whether it was used.

The underlying problem is that secrets were treated as configuration. Configuration is meant to be copied, versioned, reviewed, and read freely. Secrets need the opposite on almost every axis.

## Context and forces

- **Secrets sprawl.** Without a home, credentials accumulate in repositories, images, CI variables, chat, and documentation. Each copy is a leak waiting to happen.
- **Static secrets age badly.** A credential that never changes stays valid for every person and system that ever saw it.
- **Rotation is risky.** Changing a secret that several services share requires coordination, so teams avoid it.
- **Bootstrapping is unavoidable.** A workload needs some initial credential to fetch secrets. The trick is to make that first credential something the platform provides, not another static secret.
- **Availability matters.** If the secret store is down at startup, nothing starts. If secrets are cached, revocation is slower.
- **Auditors ask who accessed what.** Regulations and incident response both need a record of every read.
- **Developers need a low-friction path.** If the secure path is harder than pasting a password into a file, people will paste.

## Solution

Introduce a dedicated secret store and make it the only authoritative source of secrets. Its responsibilities:

- **Encrypted storage.** Secrets are encrypted at rest, usually with [Envelope Encryption](../envelope-encryption/) under a root key held in a hardware security module or a cloud key management service.
- **Identity-based access.** Workloads authenticate with an identity the platform already guarantees (a Kubernetes service account token, a cloud instance identity, an [mTLS](../mutual-tls/) certificate), not with a static password.
- **Fine-grained policy.** Each identity may read only specific paths, following the [Principle of Least Privilege](../principle-of-least-privilege/).
- **Audit.** Every read, write, and policy change is logged with the caller's identity into an [Audit Trail](../audit-trail/).
- **Lifecycle.** Secrets have versions, expiry, and rotation. Where the target system allows it, the store generates **dynamic secrets**: unique, short-lived credentials created on demand (for example a database user that exists for one hour) and revoked when the lease expires.

The participants are the **secret store**, the **identity provider** that vouches for workloads, the **policy** that maps identities to secret paths, the **consumer** (application or a [Sidecar](../sidecar/) agent that fetches on its behalf), and the **target systems** whose credentials the store issues or rotates.

This is different from [Externalized Configuration](../externalized-configuration/). Externalized configuration moves settings out of the build so one artifact runs in many environments; it is fine for those settings to be visible to operators. Secrets management adds confidentiality, least-privilege access, audit, and rotation. Many teams use both: configuration says *which* secret path to read, and the secret store supplies the value.

## Structure

```mermaid
sequenceDiagram
    participant App as inventory-service
    participant Platform as Platform identity
    participant Store as Secret store
    participant DB as PostgreSQL
    Platform-->>App: service account token (mounted)
    App->>Store: login with platform token
    Store->>Platform: verify token
    Store-->>App: store token (TTL 1 h)
    App->>Store: read database/creds/inventory-rw
    Store->>DB: CREATE ROLE v-inventory-x7k2 VALID UNTIL +1 h
    Store-->>App: username, password, lease 1 h
    App->>DB: connect with dynamic credentials
    Note over App,Store: before lease expiry: renew, or fetch new credentials and reconnect
    Store->>DB: DROP ROLE when lease ends
```

The application starts with only the identity token its platform mounts for it. It exchanges that token for a short-lived store token, then requests database credentials. The store creates a unique database role with an expiry and returns it with a lease. Before the lease runs out, the application renews it or rotates to fresh credentials; when the lease ends, the store removes the role. No long-lived database password exists anywhere.

## Example

This TypeScript client talks to a HashiCorp Vault-style HTTP API. It logs in with a Kubernetes service account token, fetches dynamic database credentials, and refreshes them before the lease expires. A connection pool rebuilds itself when credentials change.

```typescript
import { readFile } from "node:fs/promises";

interface DatabaseCredentials { username: string; password: string }
interface Lease<T> { value: T; leaseId: string; expiresAt: number }

export class SecretStoreClient {
  private token: { value: string; expiresAt: number } | null = null;

  constructor(
    private readonly address: string,
    private readonly role: string,
    private readonly jwtPath = "/var/run/secrets/kubernetes.io/serviceaccount/token",
  ) {}

  private async login(): Promise<string> {
    if (this.token && this.token.expiresAt - Date.now() > 60_000) return this.token.value;
    const jwt = (await readFile(this.jwtPath, "utf8")).trim();
    const body = await this.call<{ auth: { client_token: string; lease_duration: number } }>(
      "POST", "/v1/auth/kubernetes/login", { role: this.role, jwt }, null,
    );
    this.token = {
      value: body.auth.client_token,
      expiresAt: Date.now() + body.auth.lease_duration * 1000,
    };
    return this.token.value;
  }

  async databaseCredentials(dbRole: string): Promise<Lease<DatabaseCredentials>> {
    const token = await this.login();
    const body = await this.call<{
      lease_id: string;
      lease_duration: number;
      data: DatabaseCredentials;
    }>("GET", `/v1/database/creds/${encodeURIComponent(dbRole)}`, undefined, token);
    return {
      value: { username: body.data.username, password: body.data.password },
      leaseId: body.lease_id,
      expiresAt: Date.now() + body.lease_duration * 1000,
    };
  }

  private async call<T>(method: string, path: string, json: unknown, token: string | null): Promise<T> {
    const response = await fetch(`${this.address}${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        ...(token ? { "x-vault-token": token } : {}),
      },
      body: json === undefined ? undefined : JSON.stringify(json),
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error(`secret store ${method} ${path} failed: ${response.status}`);
    return (await response.json()) as T;
  }
}
```

The refresher keeps a current lease, fetches new credentials at two thirds of the lease lifetime, and tells the pool to swap. Failures are retried while the old credentials are still valid, so a brief store outage does not take the service down.

```typescript
interface Pool { end(): Promise<void> }
declare function createPool(credentials: DatabaseCredentials): Pool;

export class RotatingDatabase {
  private pool: Pool | null = null;
  private timer: NodeJS.Timeout | undefined;

  constructor(private readonly secrets: SecretStoreClient, private readonly dbRole: string) {}

  async start(): Promise<void> {
    await this.refresh();
  }

  current(): Pool {
    if (!this.pool) throw new Error("database not started");
    return this.pool;
  }

  private async refresh(): Promise<void> {
    try {
      const lease = await this.secrets.databaseCredentials(this.dbRole);
      const previous = this.pool;
      this.pool = createPool(lease.value);
      previous?.end().catch(() => {}); // drain old connections; the old role expires on its own
      this.schedule(((lease.expiresAt - Date.now()) * 2) / 3);
    } catch (error) {
      console.error(JSON.stringify({ event: "secrets.refresh_failed", message: String(error) }));
      if (!this.pool) throw error; // cannot start without credentials
      this.schedule(15_000);       // keep using current credentials and retry soon
    }
  }

  private schedule(delayMs: number): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.refresh(), Math.max(1_000, delayMs));
    this.timer.unref();
  }
}

// Usage at startup: the only input is non-secret configuration.
const secrets = new SecretStoreClient(process.env.SECRET_STORE_ADDR!, "inventory-service");
const database = new RotatingDatabase(secrets, "inventory-rw");
await database.start();
```

Notice what is absent: no password in an environment variable, no password in a file, nothing to rotate by hand. The only things in configuration are the store's address and role names, which are safe to commit.
## When to use

- Any production system that holds credentials for databases, third-party APIs, signing keys, or certificates.
- When several services, teams, or environments share infrastructure and you need to separate who can read which secrets.
- When compliance (PCI DSS, SOC 2, ISO 27001, HIPAA) requires access control, audit, and rotation of credentials.
- When you want short-lived or dynamic credentials, so that a leaked value expires on its own.
- When incident response must be able to answer "which workloads read this secret, and when?"

## When to not use

- For non-sensitive configuration such as feature flags, timeouts, and service URLs. Keep those in [Externalized Configuration](../externalized-configuration/) where they are easy to read and review.
- For storing user passwords you only need to verify. Those should be hashed with [Salted Password Hashing](../salted-password-hashing/), never stored retrievably.
- For bulk data encryption. Store keys, not terabytes; encrypt data with [Envelope Encryption](../envelope-encryption/) and keep only the key-encrypting key in the managed service.
- For a single-developer prototype with no real data, where an untracked local file is proportionate. Plan the move before the first real credential arrives.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One authoritative, encrypted home for every secret | The store becomes critical infrastructure; its outage can block deployments and startups |
| Identity-based, least-privilege access per workload | Bootstrapping identity and policies takes real platform work |
| Full audit trail of reads and changes | Applications need code or a sidecar to fetch and refresh secrets |
| Rotation and dynamic secrets shrink the useful life of a leak | Dynamic credentials add churn on target systems (many short-lived database roles) |
| Removes secrets from repositories, images, and CI logs | Caching for resilience delays revocation; no caching couples you tightly to store uptime |

The central tension is between control and availability. The more tightly you centralize secrets, and the shorter you make their lives, the more your systems depend on the secret store being reachable at the moment they need it. Resolve it by running the store with high availability, caching secrets in memory for no longer than their lease, renewing well before expiry, and making sure a running service keeps working through a brief store outage, as the refresher above does.

## Implementation notes

- **Start with discovery.** Scan repositories and their history for existing secrets (tools such as gitleaks or platform secret scanning). Rotate anything found, since deleting it from the latest commit does not remove it from history.
- **Avoid environment variables for secrets where you can.** They leak into crash dumps, child processes, and debug endpoints. Prefer in-memory fetch, or files on a memory-backed volume with tight permissions.
- **Prefer dynamic over static, short over long.** Where the target system supports it, generate per-workload credentials with leases. Where it does not, automate rotation with two valid versions overlapping.
- **Know what Kubernetes Secrets are.** They are base64-encoded objects, not encrypted by default. Enable encryption at rest for etcd, restrict RBAC, or sync from an external store with tools like the External Secrets Operator.
- **Lock down the break-glass path.** Root tokens and unseal keys should be split among several people and used only in audited emergencies.
- **Keep secrets out of logs.** Wrap secret values in a type whose `toString` and `toJSON` return a placeholder, so accidental logging prints nothing useful.
- **Plan for the store being down.** Decide explicitly how long a service may run on cached credentials, and test that path.

## Known uses

- HashiCorp Vault (and its fork OpenBao) provides KV secrets, dynamic database and cloud credentials, PKI issuance, and a transit encryption service.
- AWS Secrets Manager stores secrets with automatic rotation through Lambda functions, alongside AWS Systems Manager Parameter Store for simpler cases.
- Azure Key Vault and Google Cloud Secret Manager provide managed secret storage tied to their platforms' identity systems.
- Kubernetes Secrets, with encryption at rest and the Secrets Store CSI Driver, mount secrets from external stores into pods.
- CyberArk Conjur and Doppler offer secrets management focused on applications and developer workflows.

## Related patterns

- [Externalized Configuration](../externalized-configuration/): moves non-secret settings out of the build; secrets management adds confidentiality, audit, and rotation.
- [Envelope Encryption](../envelope-encryption/): how secret stores encrypt their contents, and how applications encrypt data with keys the store protects.
- [API Key](../api-key/): one of the most common secrets clients must store and rotate.
- [Mutual TLS](../mutual-tls/): a workload identity that can authenticate to the store, and certificates the store can issue.
- [Principle of Least Privilege](../principle-of-least-privilege/): drives per-workload policies on secret paths.
- [Audit Trail](../audit-trail/): records every secret access for compliance and incident response.
- [Sidecar](../sidecar/): an agent beside the application that fetches and renews secrets so the code only reads a file.
- [Salted Password Hashing](../salted-password-hashing/): for user passwords, which should be verified, not stored as retrievable secrets.

## References and further reading

- OWASP Cheat Sheet Series, "Secrets Management Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html>
- OWASP Cheat Sheet Series, "Key Management Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/Key_Management_Cheat_Sheet.html>
- Elaine Barker, *Recommendation for Key Management: Part 1, General*, NIST SP 800-57 Part 1 Revision 5, 2020. <https://doi.org/10.6028/NIST.SP.800-57pt1r5>
- MITRE, "CWE-798: Use of Hard-coded Credentials". <https://cwe.mitre.org/data/definitions/798.html>
- Adam Wiggins, "The Twelve-Factor App: III. Config". <https://12factor.net/config>
- HashiCorp, "Database secrets engine", Vault documentation. <https://developer.hashicorp.com/vault/docs/secrets/databases>
- Amazon Web Services, "What is AWS Secrets Manager?". <https://docs.aws.amazon.com/secretsmanager/latest/userguide/intro.html>
- Microsoft, "About Azure Key Vault", Microsoft Learn. <https://learn.microsoft.com/en-us/azure/key-vault/general/overview>
- Kubernetes documentation, "Secrets". <https://kubernetes.io/docs/concepts/configuration/secret/>
- External Secrets Operator documentation. <https://external-secrets.io/latest/>
