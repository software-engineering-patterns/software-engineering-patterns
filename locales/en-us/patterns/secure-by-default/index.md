---
title: Secure by Default
slug: secure-by-default
category: security
kind: pattern
summary: Ship software whose out-of-the-box configuration is already safe, so that weakening security takes a deliberate, visible, documented choice instead of strengthening it taking extra work.
aliases:
  - Secure defaults
  - Safe by default
tags:
  - configuration
  - hardening
  - secure-by-design
  - developer-experience
related:
  - fail-safe-defaults
  - psychological-acceptability
  - principle-of-least-privilege
  - defense-in-depth
  - convention-over-configuration
  - secrets-management
  - threat-modeling
  - economy-of-mechanism
---

# Secure by Default

## Summary

Secure by default means the configuration a product ships with is the safe one. Authentication is on, encryption is on, network listeners are closed or bound to localhost, debugging output is off, and there are no shared default passwords. Anyone who wants a less secure setup can have it, but they must ask for it explicitly, and the product makes that choice visible. The burden moves from every customer to the one vendor who builds the product.

## Also known as

Secure defaults, safe by default. Microsoft's Security Development Lifecycle summarized its goals as "SD3+C": secure by design, secure by default, secure in deployment, and communications. In 2023 CISA and partner agencies made secure by default one of the two pillars of their Secure by Design initiative.

## Intent

Make the safe configuration the one people get when they do nothing, so that security does not depend on every operator reading, understanding, and correctly applying a hardening guide.

## Problem

In early 2017, attackers wiped or ransomed tens of thousands of MongoDB databases that were reachable from the internet with no authentication. The databases had not been hacked in any clever sense. Older MongoDB versions, started without a hardened configuration file, listened on all network interfaces and did not require authentication unless the operator turned it on. Many operators never did. Documentation on securing an installation had existed all along, and it did not matter. MongoDB changed the default to bind only to localhost in version 3.6, released later that year.

The same story repeats with routers that ship with `admin/admin`, cloud storage buckets that start public, web frameworks that print stack traces in production, and libraries whose easiest API skips certificate validation. Each time, the product's documentation contains a hardening guide, and each time a large share of installations never apply it.

The CISA guidance puts the problem bluntly: rather than set safer defaults, manufacturers "often opt to produce a hardening guide that customers must implement at their own expense", and "relying on hardening guides simply does not scale." A hardening guide is a list of things the vendor could have done once but instead asks thousands of customers to do individually, correctly, and forever.

## Context and forces

- **Most people never change defaults.** The [default effect](https://en.wikipedia.org/wiki/Default_effect) is one of the most reliable findings in behavioral research, and operators under time pressure are no exception.
- **Convenience sells.** A product that works the moment you install it demos better than one that asks for certificates and passwords first.
- **Backward compatibility pulls the other way.** Changing an insecure default can break existing deployments that relied on it.
- **Some environments need different settings.** Local development, air-gapped networks, and test fixtures have real reasons to relax controls.
- **Every option has a cost.** Each security setting adds a decision for users and a combination for you to test. CISA notes that ideally a setting "should not exist" at all.
- **Responsibility sits with the builder.** The vendor understands the product's risks better than any customer and can fix a default once for everyone.

## Solution

Choose the safest reasonable value for every security-relevant setting and make it the default. Require explicit, named, and visible opt-outs for anything weaker, and refuse the most dangerous opt-outs outright where they never make sense, such as in production. Remove insecure features entirely when you can, rather than defaulting them off. Track every deviation from the safe baseline and report it.

Concretely, a secure-by-default product:

- Requires authentication from the first run, with no universal default password. It either makes the administrator set one during installation or generates a unique one per installation.
- Encrypts network traffic and stored secrets without extra configuration.
- Exposes the smallest [attack surface](https://en.wikipedia.org/wiki/Attack_surface): listeners bound to localhost, optional modules off, administrative endpoints disabled until needed.
- Grants new users and integrations the least privilege that lets them work, following the [Principle of Least Privilege](../principle-of-least-privilege/).
- Names unsafe options so they look unsafe (`dangerouslySetInnerHTML` in React is the famous example) and requires a written reason for using them.
- Replaces the hardening guide with what CISA calls a "loosening guide": documentation of each safe default, why it exists, and what risk you accept by relaxing it.

The participants are:

- **Product or library**: owns the defaults and the configuration resolver.
- **Configuration resolver**: merges user input with safe defaults, validates combinations, and rejects forbidden ones.
- **Unsafe overrides**: explicitly named options, each requiring a reason, that relax one default.
- **Security report**: a startup log entry, metric, or admin page listing every active deviation from the safe baseline.

Keep this distinct from [Fail-Safe Defaults](../fail-safe-defaults/), the 1975 Saltzer and Schroeder principle that access decisions should be based on explicit permission, so that when no rule applies the answer is "deny". Fail-safe defaults governs the logic of an access check. Secure by default governs the configuration a product ships with. A product can implement fail-safe access checks and still ship with an open admin port, and the reverse.

## Structure

```mermaid
flowchart LR
    O[Operator options] --> CR[Configuration resolver]
    D[Safe defaults] --> CR
    CR -->|forbidden in production| X[Startup error]
    CR -->|allowed with reason| W[Security report and warnings]
    CR --> RC[Resolved configuration]
    RC --> S[Running service]
```

The operator supplies only what they want to change. The resolver starts from the safe defaults, applies the operator's options, and checks unsafe overrides against the environment. Forbidden combinations stop the service before it starts. Allowed overrides are recorded and announced, so a deviation never goes unnoticed. The service only ever sees the resolved configuration.

## Example

This configuration resolver belongs to a company's internal HTTP service toolkit. Teams get a safe service with a one-line configuration, and each weakening requires a named override with a reason.

```typescript
export type Environment = "development" | "test" | "production";

interface Justified {
  reason: string;
}

export interface UnsafeOverrides {
  dangerouslyAllowPlaintextHttp?: Justified;    // e.g. TLS terminated by a sidecar
  dangerouslyAllowAnyOrigin?: Justified;
  dangerouslyDisableAuthentication?: Justified;
  dangerouslyExposeErrorDetails?: Justified;
}

export interface ServiceOptions {
  name: string;
  environment: Environment;
  listenHost?: string;
  port?: number;
  tls?: { certFile: string; keyFile: string };
  allowedOrigins?: readonly string[];
  sessionTtlMinutes?: number;
  unsafe?: UnsafeOverrides;
}

export interface ResolvedConfig {
  name: string;
  listenHost: string;
  port: number;
  tls: { certFile: string; keyFile: string } | null;
  allowedOrigins: readonly string[] | "*";
  requireAuthentication: boolean;
  exposeErrorDetails: boolean;
  cookie: { secure: boolean; httpOnly: true; sameSite: "lax" | "strict" };
  sessionTtlMinutes: number;
  securityHeaders: Readonly<Record<string, string>>;
  deviations: readonly string[];
}

const SAFE_HEADERS = {
  "strict-transport-security": "max-age=63072000; includeSubDomains",
  "content-security-policy": "default-src 'self'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
} as const;

const FORBIDDEN_IN_PRODUCTION: ReadonlySet<keyof UnsafeOverrides> = new Set([
  "dangerouslyDisableAuthentication",
  "dangerouslyExposeErrorDetails",
  "dangerouslyAllowAnyOrigin",
]);

export class InsecureConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InsecureConfigurationError";
  }
}

export function resolveServiceConfig(options: ServiceOptions): ResolvedConfig {
  const unsafe = options.unsafe ?? {};
  const deviations: string[] = [];

  for (const [key, value] of Object.entries(unsafe) as [keyof UnsafeOverrides, Justified | undefined][]) {
    if (!value) continue;
    if (value.reason.trim().length < 10) {
      throw new InsecureConfigurationError(`${key} needs a real reason, not "${value.reason}".`);
    }
    if (options.environment === "production" && FORBIDDEN_IN_PRODUCTION.has(key)) {
      throw new InsecureConfigurationError(`${key} is not allowed in production.`);
    }
    deviations.push(`${key}: ${value.reason}`);
  }

  if (!options.tls && !unsafe.dangerouslyAllowPlaintextHttp) {
    throw new InsecureConfigurationError("TLS is required. Provide tls, or justify dangerouslyAllowPlaintextHttp.");
  }

  const plaintext = !options.tls;
  return {
    name: options.name,
    listenHost: options.listenHost ?? "127.0.0.1", // reachable from the network only when you say so
    port: options.port ?? 8443,
    tls: options.tls ?? null,
    allowedOrigins: unsafe.dangerouslyAllowAnyOrigin ? "*" : options.allowedOrigins ?? [],
    requireAuthentication: !unsafe.dangerouslyDisableAuthentication,
    exposeErrorDetails: Boolean(unsafe.dangerouslyExposeErrorDetails),
    cookie: { secure: !plaintext || options.environment === "production", httpOnly: true, sameSite: "lax" },
    sessionTtlMinutes: Math.min(options.sessionTtlMinutes ?? 30, 12 * 60),
    securityHeaders: SAFE_HEADERS,
    deviations,
  };
}
```

Using it looks like this. The production service needs only its name, environment, certificate, and the one host it must accept traffic on. The development service can relax settings, but has to say why, and the toolkit reports it at startup.

```typescript
declare function startService(config: ResolvedConfig): Promise<void>;
declare const metrics: { gauge(name: string, value: number, tags: Record<string, string>): void };

async function boot(options: ServiceOptions): Promise<void> {
  const config = resolveServiceConfig(options);
  for (const deviation of config.deviations) {
    console.warn(`[${config.name}] security default relaxed: ${deviation}`);
  }
  metrics.gauge("security.default_deviations", config.deviations.length, { service: config.name });
  await startService(config);
}

await boot({
  name: "inventory-api",
  environment: "production",
  listenHost: "0.0.0.0",
  tls: { certFile: "/var/run/certs/tls.crt", keyFile: "/var/run/certs/tls.key" },
  allowedOrigins: ["https://inventory.example.com"],
});

await boot({
  name: "inventory-api",
  environment: "development",
  unsafe: {
    dangerouslyAllowPlaintextHttp: { reason: "local laptop only, no TLS proxy" },
    dangerouslyExposeErrorDetails: { reason: "stack traces help during local debugging" },
  },
});
```

Notice what a team gets by doing nothing: authentication on, TLS required, CORS closed, error details hidden, cookies `HttpOnly` and `Secure`, short sessions, and security headers set. A team that wants something weaker can have it, but it shows up in code review as a word starting with "dangerously" next to a sentence explaining why, and on a dashboard that counts deviations per service.

## When to use

- Any product, library, framework, or platform that other people install, configure, or build on.
- Internal platforms and service templates, where one team's defaults become hundreds of services' configuration.
- Devices and appliances that customers rarely reconfigure after installation.
- APIs with both safe and unsafe variants of an operation, such as escaping and raw output.
- New major versions, where you have a chance to fix an insecure default with a documented breaking change.

## When to not use

- As an excuse for defaults that make the product unusable. If the safe default stops people from finishing setup, they will find the least safe workaround. Combine this pattern with [Psychological Acceptability](../psychological-acceptability/).
- To silently change behavior in a patch release that existing users depend on. Change insecure defaults deliberately, with notice and a migration path.
- For settings with no security impact, where a default chosen for performance or convenience is fine.
- As the only control. A safe default protects new installations; it does nothing for an operator who deliberately overrides it, so monitoring and [Defense in Depth](../defense-in-depth/) still matter.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Protects the many users who never change configuration | First-run experience has more steps (certificates, passwords) |
| Shifts security work from every customer to one vendor | Changing an existing default can break deployments |
| Makes deviations explicit, reviewable, and measurable | Safe defaults may not fit unusual environments |
| Shrinks the hardening guide and the room for error | Developers may copy "dangerously" overrides without reading them |
| Reduces the attack surface of a typical installation | More validation code in configuration handling |

The central tension is between safety and convenience at first contact. Insecure defaults make a product quick to try and easy to demo; secure defaults add steps to the first hour and protect every hour after it. Resolve it by automating the secure steps (generate certificates, generate unique credentials, offer a guided setup) so that safe is also fast, and by keeping relaxations possible but conspicuous.

## Implementation notes

- **Prefer removing features to defaulting them off.** A protocol you no longer ship cannot be re-enabled by mistake.
- **Generate, never embed, credentials.** Unique per-installation secrets belong in a store described by [Secrets Management](../secrets-management/), not in your source tree.
- **Fail at startup, not at runtime.** Reject an unsafe production configuration before the process accepts traffic.
- **Make the safe API the short one.** `render(text)` escapes; `renderTrustedHtml(html)` does not. Developers reach for the shorter name.
- **Write a loosening guide.** For each default, document what it protects against and what you accept by relaxing it.
- **Measure deviations.** Count overrides per service and per type; a rising count is a signal that a default is wrong or a guide is missing.
- **Revisit defaults with [Threat Modeling](../threat-modeling/).** New threats change what "safe" means. TLS versions, cipher suites, and session lengths all age.
- **Defaults are conventions.** [Convention over Configuration](../convention-over-configuration/) works for security too: the conventional path should be the safe one.

## Known uses

- MongoDB 3.6 changed the default network binding to localhost after mass exploitation of exposed, unauthenticated databases.
- Amazon S3 began enabling Block Public Access and disabling access control lists by default for new buckets in April 2023.
- OpenBSD has long promoted "secure by default", shipping with services off and claiming very few remote holes in the default install for decades.
- React escapes values rendered in JSX, and the unescaped alternative is named `dangerouslySetInnerHTML`.
- Ruby on Rails enables cross-site request forgery protection for new applications by default.
- CISA's Secure by Design guidance asks manufacturers to eliminate default passwords, make MFA opt-out for administrators, and provide logging and single sign-on at no extra cost.

## Related patterns

- [Fail-Safe Defaults](../fail-safe-defaults/): access checks deny unless permission is granted; secure by default concerns the shipped configuration.
- [Psychological Acceptability](../psychological-acceptability/): safe defaults must also be usable, or people override them.
- [Principle of Least Privilege](../principle-of-least-privilege/): new accounts, tokens, and integrations should start with minimal rights.
- [Defense in Depth](../defense-in-depth/): defaults are one layer; others catch deliberate or mistaken overrides.
- [Convention over Configuration](../convention-over-configuration/): the conventional path is the secure path.
- [Secrets Management](../secrets-management/): where generated, per-installation credentials live.
- [Threat Modeling](../threat-modeling/): tells you which defaults matter and when to change them.
- [Economy of Mechanism](../economy-of-mechanism/): fewer settings mean fewer ways to misconfigure.

## References and further reading

- CISA and partner agencies, *Shifting the Balance of Cybersecurity Risk: Principles and Approaches for Secure by Design Software*, October 2023 (first published April 2023). <https://www.cisa.gov/sites/default/files/2023-10/SecureByDesign_1025_508c.pdf>
- CISA, "Secure by Design". <https://www.cisa.gov/securebydesign>
- Michael Howard and Steve Lipner, *The Security Development Lifecycle*, Microsoft Press, 2006.
- Michael Howard and David LeBlanc, *Writing Secure Code*, 2nd edition, Microsoft Press, 2002.
- UK National Cyber Security Centre, "Secure by default". <https://www.ncsc.gov.uk/information/secure-default>
- OWASP Foundation, "A05:2021 Security Misconfiguration", OWASP Top 10. <https://owasp.org/Top10/A05_2021-Security_Misconfiguration/>
- MongoDB documentation, "IP Binding in Self-Managed Deployments". <https://www.mongodb.com/docs/manual/core/security-mongodb-configuration/>
- AWS News Blog, "Heads-Up: Amazon S3 Security Changes Are Coming in April of 2023". <https://aws.amazon.com/blogs/aws/heads-up-amazon-s3-security-changes-are-coming-in-april-of-2023/>
- Jerome H. Saltzer and Michael D. Schroeder, "The Protection of Information in Computer Systems", *Proceedings of the IEEE*, vol. 63, no. 9, 1975. The source of fail-safe defaults. <https://www.cs.virginia.edu/~evans/cs551/saltzer/>
- Wikipedia, "Secure by design". <https://en.wikipedia.org/wiki/Secure_by_design>
