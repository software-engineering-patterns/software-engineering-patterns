---
title: Hard Coding
slug: hard-coding
category: anti-patterns
kind: anti-pattern
summary: Values that should vary by environment, customer, or time, such as URLs, credentials, limits, and business rules, are written directly into source code, so changing them requires a code change and a redeploy.
aliases:
  - Hardcoding
  - Hard-Coded Values
tags:
  - configuration
  - maintainability
  - security
  - deployment
  - secrets
related:
  - magic-number
  - replace-magic-literal
  - externalized-configuration
  - twelve-factor-app
  - secrets-management
  - feature-toggle
  - inner-platform-effect
  - dependency-injection
---

# Hard Coding

## Summary

[Hard coding](https://en.wikipedia.org/wiki/Hard_coding) is embedding data in source code that belongs outside it: database hosts, API endpoints, credentials, file paths, timeouts, tax rates, customer-specific rules. The program works in the one setting the author had in mind and nowhere else. Every change to a value becomes a code change, a review, a build, and a deployment, and the worst case, a hard-coded secret, leaks to everyone who can read the repository.

## Also known as

Hardcoding, hard-coded values, or "baking in" a value. The opposite extreme, moving logic itself into configuration until the configuration becomes a programming language, is sometimes called [softcoding](https://en.wikipedia.org/wiki/Softcoding).

## Symptoms

- **Environment-specific values in code.** `https://api.staging.example.com`, `localhost:5432`, `/home/deploy/uploads`, or a production queue name appears in a source file.
- **Credentials in the repository.** API keys, database passwords, or signing secrets are string literals, perhaps "temporarily". MITRE lists this as CWE-798, "Use of Hard-coded Credentials".
- **Branches on identity.** `if (tenantId === "acme-corp")`, `if (user.email.endsWith("@ourcompany.com"))`, or `if (region === "EU")` scattered through business logic.
- **Business numbers in conditionals.** Tax rates, fee percentages, limits, and thresholds appear as literals in the middle of methods. When the number has no name, this overlaps with the [Magic Number](../magic-number/) smell.
- **Redeploys for non-code changes.** Changing a timeout, a sender address, or a discount needs a pull request and a release.
- **Different builds per environment.** The team maintains branches or build flags for staging and production because the values are compiled in.
- **Dates in code.** `if (new Date() < new Date("2026-12-31"))` for a promotion, which someone must remember to remove.

## Causes

- **It is the fastest way to make it work.** During development there is one environment and one customer, so the literal is the simplest thing that runs.
- **"Temporary" values that stay.** A placeholder key or URL meant for a demo survives into production because nothing forces its removal.
- **No configuration mechanism.** If the codebase has no established way to read configuration, each developer either invents one or skips it.
- **Unclear ownership of values.** Nobody decided whether the free-shipping threshold belongs to engineering or to marketing, so it lives where engineers can edit it.
- **Special cases for important customers.** A one-off rule for a large client is added under deadline pressure, and then a second, and a third.
- **Misunderstanding what varies.** The author did not anticipate that the value would differ between environments, tenants, or over time.

## Consequences

- **Security incidents.** Secrets committed to source control spread to every clone, fork, backup, and CI log, and remain in version history after they are deleted. Rotating them means a code change.
- **Deployment friction.** One artifact cannot be promoted from staging to production if each environment needs different literals. This breaks [Build Once, Deploy Many](../build-once-deploy-many/).
- **Slow response to change.** A regulatory rate change or an incident that needs a shorter timeout waits for the release train.
- **Hidden business rules.** Customer-specific branches are invisible to product owners and support staff, who cannot see or change them.
- **Testing difficulty.** Code that reaches for a fixed URL, path, or clock is hard to run in isolation; tests end up hitting real services or relying on the current date.
- **Duplication.** The same literal ends up in several files; changing it means finding every copy, the [Shotgun Surgery](../shotgun-surgery/) problem.

## Example

A notification service for an online store sends order emails through a mail provider and applies a few business rules.

```typescript
export class OrderNotifier {
  async sendShippedEmail(order: { id: string; tenantId: string; email: string; totalCents: number }) {
    // Customer-specific rule added for a big client.
    if (order.tenantId === "acme-corp") return; // Acme sends its own emails

    const body = {
      from: "orders@shop.example.com",
      to: order.email,
      subject: `Your order ${order.id} has shipped`,
      // Holiday promotion, remove after New Year.
      text: new Date() < new Date("2027-01-01")
        ? "Use code HOLIDAY10 for 10% off your next order."
        : "Thanks for shopping with us.",
    };

    for (let attempt = 1; attempt <= 3; attempt++) {
      const res = await fetch("https://api.mailprovider.example/v3/send", {
        method: "POST",
        headers: {
          Authorization: "Bearer EXAMPLE-SECRET-API-KEY-DO-NOT-COMMIT",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) return;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
    throw new Error(`Could not send shipped email for ${order.id}`);
  }
}

// Usage
await new OrderNotifier().sendShippedEmail({ id: "SO-10442", tenantId: "beta-shop", email: "kim@example.org", totalCents: 8_499 });
```

Count the values that will need to change: the sender address (per tenant, eventually), the provider URL (different in staging, where you do not want real emails sent), the live API key (now in every developer's clone and in version history), the retry count and timeout (tuning during an incident), the promotion text and its end date (owned by marketing), and the Acme exemption (owned by account management). Each one requires an engineer, a review, and a deployment. Testing the class sends real email unless someone patches `fetch` globally.

## Refactored solution

Separate what varies from what does not, and put each kind of value where its owners can change it safely:

- **Environment configuration** (URLs, timeouts, retry counts) comes from the environment at startup, as described in the [Twelve-Factor App](../twelve-factor-app/) and [Externalized Configuration](../externalized-configuration/) entries. Parse and validate it once, and fail fast if it is wrong.
- **Secrets** come from a secret store or injected environment variables, never from source; see [Secrets Management](../secrets-management/).
- **Business data** (promotions, tenant preferences) lives in a database or admin tool owned by the people who change it, or behind a [Feature Toggle](../feature-toggle/) for temporary behavior.
- **True constants** (the number of milliseconds in a second, a protocol version) stay in code, with names, using [Replace Magic Literal](../replace-magic-literal/).

```typescript
// config.ts: read and validate once, at startup.
export interface MailConfig {
  apiUrl: URL;
  apiKey: string;
  defaultSender: string;
  timeoutMs: number;
  maxAttempts: number;
}

function required(env: Record<string, string | undefined>, name: string): string {
  const value = env[name];
  if (!value) throw new Error(`Missing required environment variable ${name}`);
  return value;
}

function positiveInt(env: Record<string, string | undefined>, name: string, fallback: number): number {
  const raw = env[name];
  if (raw === undefined) return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) throw new Error(`${name} must be a positive integer, got "${raw}"`);
  return n;
}

export function loadMailConfig(env: Record<string, string | undefined>): MailConfig {
  return {
    apiUrl: new URL(required(env, "MAIL_API_URL")),
    apiKey: required(env, "MAIL_API_KEY"), // injected from the secret store
    defaultSender: required(env, "MAIL_DEFAULT_SENDER"),
    timeoutMs: positiveInt(env, "MAIL_TIMEOUT_MS", 5_000),
    maxAttempts: positiveInt(env, "MAIL_MAX_ATTEMPTS", 3),
  };
}

// Business settings owned by people, not by code.
export interface TenantSettings { sendShippingEmails: boolean; senderAddress?: string }
export interface TenantSettingsStore { get(tenantId: string): Promise<TenantSettings> }
export interface PromotionService { footerFor(tenantId: string, at: Date): Promise<string> }

export class OrderNotifier {
  constructor(
    private readonly config: MailConfig,
    private readonly tenants: TenantSettingsStore,
    private readonly promotions: PromotionService,
    private readonly http: typeof fetch = fetch,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async sendShippedEmail(order: { id: string; tenantId: string; email: string }): Promise<void> {
    const settings = await this.tenants.get(order.tenantId);
    if (!settings.sendShippingEmails) return;

    const body = {
      from: settings.senderAddress ?? this.config.defaultSender,
      to: order.email,
      subject: `Your order ${order.id} has shipped`,
      text: await this.promotions.footerFor(order.tenantId, this.now()),
    };

    for (let attempt = 1; attempt <= this.config.maxAttempts; attempt++) {
      const res = await this.http(new URL("send", this.config.apiUrl), {
        method: "POST",
        headers: { Authorization: `Bearer ${this.config.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.config.timeoutMs),
      });
      if (res.ok) return;
      if (attempt < this.config.maxAttempts) await new Promise((r) => setTimeout(r, 1_000 * attempt));
    }
    throw new Error(`Could not send shipped email for ${order.id}`);
  }
}

// Composition root
// const notifier = new OrderNotifier(loadMailConfig(process.env), tenantStore, promotionService);
```

The class now has no environment, secret, customer, or calendar baked in. The same build runs in staging against a sandbox mail endpoint and in production against the real one. Rotating the API key is an operations task. Account managers turn off Acme's emails in the tenant settings; marketing schedules promotions without a release. In tests, you pass a fake `http` and a fixed `now`, which is ordinary [Dependency Injection](../dependency-injection/). Note that `MAIL_API_URL` should end in a slash (for example `https://api.mailprovider.example/v3/`) so that `new URL("send", base)` resolves under it.

If a secret has already been committed, removing it from the latest version is not enough: it remains in history and in every clone. Treat it as compromised, rotate it at the provider, and only then clean up. To stop the next one, run a secret scanner (for example gitleaks, or the secret scanning built into your code host) in a pre-commit hook and in continuous integration, and search the codebase for hosts, account ids, and tenant names that look environment-specific.

Two cautions. First, do not leak secrets into logs when you log configuration at startup; log names and presence, not values. Second, do not overcorrect. Moving every literal into configuration produces files nobody understands, values that are never actually changed, and eventually a configuration language that reimplements the programming language badly, which is the [Inner-Platform Effect](../inner-platform-effect/). Externalize a value when someone other than a developer needs to change it, when it differs between deployments, or when it is secret.

## When to use

Hard coding is the right choice more often than its reputation suggests:

- **True constants.** Physical and mathematical constants, unit conversions, protocol identifiers, and HTTP status codes do not vary. Name them and keep them in code.
- **Values that change only with the code.** If changing a value also requires changing the logic around it, a configuration knob only pretends to be flexible.
- **Sensible defaults.** A default timeout or page size in code, overridable by configuration, keeps the system runnable with zero setup.
- **Scripts, prototypes, and tests.** A one-off migration or a test fixture with literal values is clearer than one that reads configuration.
- **Security-critical choices.** Allowed cryptographic algorithms or minimum TLS versions are often safer fixed in code and changed through review, rather than exposed as runtime knobs that can be weakened.

## When to not use

- **Credentials and secrets, always.** Keys, passwords, tokens, and certificates must never be committed to source control.
- **Anything that differs between environments.** Hosts, ports, queue names, bucket names, and feature endpoints belong in deployment configuration.
- **Values operators tune under pressure.** Timeouts, retry counts, pool sizes, and rate limits may need to change during an incident without a release.
- **Business rules owned by non-engineers.** Prices, promotions, thresholds, and tax rates should be data that their owners can see and change.
- **Customer-specific behavior.** Branches on a tenant or customer id belong in tenant settings or entitlements, not in conditionals.
- **Anything with an expiry date.** Time-limited behavior should be a toggle or scheduled data, so it does not linger after the date passes.

## Related patterns

- [Magic Number](../magic-number/): the code smell of an unnamed literal. A magic number can be a true constant that only needs a name; hard coding is about values that should not be in code at all.
- [Replace Magic Literal](../replace-magic-literal/): the refactoring for literals that do belong in code.
- [Externalized Configuration](../externalized-configuration/): the pattern for moving environment-specific values out of the artifact.
- [Twelve-Factor App](../twelve-factor-app/): its "Config" factor states the rule of storing configuration in the environment.
- [Secrets Management](../secrets-management/): where credentials go instead of source code.
- [Feature Toggle](../feature-toggle/): moves time-limited or per-customer behavior out of hard-coded branches.
- [Dependency Injection](../dependency-injection/): passes configuration, clocks, and clients in, which also makes the code testable.
- [Inner-Platform Effect](../inner-platform-effect/): the failure on the other side, when configuration grows into a second programming language.

## References and further reading

- Adam Wiggins, "The Twelve-Factor App: III. Config". <https://12factor.net/config>
- MITRE, "CWE-798: Use of Hard-coded Credentials", Common Weakness Enumeration. <https://cwe.mitre.org/data/definitions/798.html>
- Microsoft, "External Configuration Store pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/external-configuration-store>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Includes the Replace Magic Literal refactoring. <https://refactoring.com/>
- Andrew Hunt and David Thomas, *The Pragmatic Programmer*, 20th anniversary edition, Addison-Wesley, 2019. The topic "Configuration" recommends parameterizing your application with external configuration.
- Jez Humble and David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. On managing configuration separately from the build artifact.
- Wikipedia, "Hard coding". <https://en.wikipedia.org/wiki/Hard_coding>
- Wikipedia, "Softcoding". <https://en.wikipedia.org/wiki/Softcoding>
- Wikipedia, "Magic number (programming)". <https://en.wikipedia.org/wiki/Magic_number_(programming)>
