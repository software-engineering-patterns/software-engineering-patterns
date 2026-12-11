---
title: Snowflake Server
slug: snowflake-server
category: anti-patterns
kind: anti-pattern
summary: A server whose configuration has been hand-tuned over time until nobody can reproduce it, so it is fragile, unique, and frightening to change.
aliases:
  - Snowflake
  - Pet server
  - Fragile artifact
tags:
  - infrastructure
  - operations
  - configuration-management
  - devops
related:
  - phoenix-server
  - immutable-infrastructure
  - infrastructure-as-code
  - gitops
  - externalized-configuration
  - build-once-deploy-many
  - deployment-pipeline
  - hero-developer
---

# Snowflake Server

## Summary

A snowflake server is a machine whose state is the sum of years of manual changes: packages installed by hand, config files edited over [SSH (Secure Shell)](https://en.wikipedia.org/wiki/Secure_Shell), a cron job someone added during an incident, a kernel parameter tuned for a long-forgotten load test. Like a snowflake it is unique, and like a snowflake it is delicate. It works, but nobody can say exactly why, nobody can build another one, and everyone is afraid to touch it. Martin Fowler named the pattern in 2012; the cure is to define servers in code and rebuild them often.

## Also known as

Snowflake, pet server (from the "pets versus cattle" analogy, where pets are named and nursed back to health and cattle are numbered and replaced), or "fragile artifact", the term *The Visible Ops Handbook* uses for the infrastructure that breaks most often and that people fear to change. The underlying process is often called configuration drift.

## Symptoms

- **The server has a name and a personality.** People say "`billing-prod-01` is a bit funny about restarts" as if describing a coworker.
- **Nobody knows how it was built.** There is no script, image, or recipe that produces an identical machine, or the one that exists is years out of date.
- **Staging does not match production.** Bugs appear only in production because the two environments drifted apart.
- **Changes happen by SSH.** Fixes during incidents are applied directly on the box and never written back anywhere.
- **Upgrades are postponed indefinitely.** The operating system is several versions behind because nobody dares to patch it.
- **Disaster recovery is theoretical.** Backups of data exist, but nobody has tested rebuilding the machine from scratch.
- **One person is the server's keeper.** Changes wait for the engineer who "knows that box", a direct path to the [Hero Developer](../hero-developer/) problem.

## Causes

- **Manual operations as the default.** When the fastest way to fix something is to log in and edit a file, that is what happens, especially at 3 a.m.
- **Long-lived machines.** The longer a server lives, the more one-off changes it accumulates. Fowler observes that even servers built by a script drift unless they are rebuilt or continuously synchronized.
- **No single source of truth.** Configuration lives on the box instead of in version control, so there is nothing to compare against.
- **Fear of downtime.** Rebuilding feels risky, so people patch in place, which makes rebuilding riskier still.
- **Tooling gaps.** Teams that adopted automation for new servers often leave the oldest, most critical ones untouched.

## Consequences

- **Slow, risky recovery.** When a snowflake dies, rebuilding it means archaeology: reading shell history, comparing with other machines, and guessing.
- **Unreproducible bugs.** Behavior depends on state that exists only on that machine, so problems cannot be reproduced in test environments.
- **Security exposure.** Unpatched packages and forgotten services accumulate because upgrades are scary.
- **Scaling is blocked.** You cannot add a second instance behind a load balancer if you cannot build the first one again.
- **Audits fail.** Nobody can show what is installed or why, which matters for compliance regimes that require change control.

## Example

The fragility is not only in the operating system. Applications deployed to snowflakes quietly start depending on their quirks. Here is part of an invoicing service that has run on the same virtual machine for five years:

```typescript
import { readFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

// Added during the 2021 tax change. The file was copied onto the box by hand.
const taxOverrides = existsSync("/opt/invoicing/tax-overrides.json")
  ? JSON.parse(readFileSync("/opt/invoicing/tax-overrides.json", "utf8"))
  : {};

export function renderInvoicePdf(invoiceId: string, html: string): Buffer {
  // wkhtmltopdf 0.12.4 was installed manually; 0.12.6 changes page margins.
  return execSync(`wkhtmltopdf --quiet - /tmp/${invoiceId}.pdf && cat /tmp/${invoiceId}.pdf`, { input: html });
}

export function smtpHost(): string {
  // /etc/hosts on this machine maps "mailrelay" to the old relay's private IP address.
  return "mailrelay";
}

export function taxRateFor(region: string): number {
  return taxOverrides[region] ?? defaultRates[region] ?? 0;
}

const defaultRates: Record<string, number> = { "US-CA": 0.0725, "US-NY": 0.04 };
```

Nothing here fails on the current machine. Moved to a fresh one, the service silently loses its tax overrides, renders invoices with different margins, and cannot send email. None of those dependencies appear in the repository, the deployment pipeline, or the documentation, so the move "works" until customers receive wrong invoices.

## Refactored solution

The fix has two halves: make the server reproducible from code, and make the application declare what it needs.

1. **Capture the current state.** Inventory packages, files, users, cron entries, and network settings on the snowflake. Treat surprises as findings, not trivia.
2. **Express it as code.** Use [Infrastructure as Code](../infrastructure-as-code/) to describe the machine or, better, a container or machine image that contains everything the service needs.
3. **Move application dependencies into the application.** Configuration belongs in the deployment, through [Externalized Configuration](../externalized-configuration/), and binaries belong in the image.
4. **Rebuild often.** A [Phoenix Server](../phoenix-server/) is rebuilt from scratch regularly so drift cannot accumulate. Taking it further, [Immutable Infrastructure](../immutable-infrastructure/) never changes a running server at all; changes ship as a new image.
5. **Detect drift.** If some long-lived machines remain, compare their actual state with the declared state continuously, the approach Fowler calls configuration synchronization and that [GitOps](../gitops/) automates for clusters.

On the application side, the invoicing service now validates its environment at startup instead of relying on files that happen to exist:

```typescript
import { readFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

interface InvoicingConfig {
  smtpHost: string;
  taxOverridesPath: string;
  pdfRendererVersion: string;
}

function loadConfig(env: NodeJS.ProcessEnv): InvoicingConfig {
  const missing = ["SMTP_HOST", "TAX_OVERRIDES_PATH", "PDF_RENDERER_VERSION"].filter((k) => !env[k]);
  if (missing.length) throw new Error(`Missing required configuration: ${missing.join(", ")}`);
  return {
    smtpHost: env.SMTP_HOST!,
    taxOverridesPath: env.TAX_OVERRIDES_PATH!,
    pdfRendererVersion: env.PDF_RENDERER_VERSION!,
  };
}

async function verifyEnvironment(config: InvoicingConfig): Promise<Record<string, number>> {
  const { stdout } = await run("wkhtmltopdf", ["--version"]);
  if (!stdout.includes(config.pdfRendererVersion)) {
    throw new Error(`Expected wkhtmltopdf ${config.pdfRendererVersion}, found: ${stdout.trim()}`);
  }
  // Tax overrides ship in the image from version control, never copied by hand.
  return JSON.parse(await readFile(config.taxOverridesPath, "utf8")) as Record<string, number>;
}

// Usage at startup: fail fast on a machine that does not match the declared environment.
const config = loadConfig(process.env);
const taxOverrides = await verifyEnvironment(config);
console.log(`Invoicing ready: smtp=${config.smtpHost}, ${Object.keys(taxOverrides).length} tax overrides`);
```

The image definition pins the renderer version and copies `tax-overrides.json` from the repository; the deployment sets the three environment variables; and the mail relay is a real DNS (Domain Name System) name managed in code rather than an `/etc/hosts` entry. The same image runs in staging and production, following [Build Once, Deploy Many](../build-once-deploy-many/), so environment differences are reduced to the declared configuration. If anything is missing, the service refuses to start, which is far better than running and producing wrong invoices.

The final test is simple: destroy the server in a test environment and rebuild it with no human steps. If that works, it is no longer a snowflake. Repeating it on a schedule keeps it that way.

## When to use

A hand-configured server can be a reasonable, deliberate choice when:

- **It is a short-lived experiment**, such as a spike to evaluate a database, that will be deleted within days and serves no users.
- **The hardware or license is genuinely unique**, for example a lab machine attached to specialized equipment, and automation would cost more than it saves. Even then, document every change in version control.
- **You are learning.** Configuring a server by hand once is a good way to understand what your automation will later do.

## When to not use

- **When the server serves production traffic** or holds data the business depends on.
- **When you need more than one of it**, for scaling, redundancy, or separate environments.
- **When the system has compliance requirements** for change control and audit trails.
- **When the team changes.** A server only one person can maintain is a staffing risk as well as a technical one.
- **When the operating system or runtime needs regular patches**, which is nearly always.

## Related patterns

- [Phoenix Server](../phoenix-server/): the direct remedy; servers are rebuilt from scratch regularly so they cannot drift.
- [Immutable Infrastructure](../immutable-infrastructure/): goes further by never modifying a running server; every change is a new image.
- [Infrastructure as Code](../infrastructure-as-code/): the practice that makes servers reproducible from version-controlled definitions.
- [GitOps](../gitops/): continuously reconciles running systems with the declared state in a repository, catching drift automatically.
- [Externalized Configuration](../externalized-configuration/): moves settings out of the machine and into explicit, versioned configuration.
- [Build Once, Deploy Many](../build-once-deploy-many/): one artifact across environments removes a major source of drift.
- [Deployment Pipeline](../deployment-pipeline/): makes the automated path the only path to production.
- [Hero Developer](../hero-developer/): the human counterpart; a snowflake server usually has a single keeper.

## References and further reading

- Martin Fowler, "SnowflakeServer", martinfowler.com, 2012. <https://martinfowler.com/bliki/SnowflakeServer.html>
- Martin Fowler, "PhoenixServer", martinfowler.com, 2012. <https://martinfowler.com/bliki/PhoenixServer.html>
- Kief Morris, "ImmutableServer", martinfowler.com, 2013. <https://martinfowler.com/bliki/ImmutableServer.html>
- Martin Fowler, "ConfigurationSynchronization", martinfowler.com, 2012. <https://martinfowler.com/bliki/ConfigurationSynchronization.html>
- Kief Morris, *Infrastructure as Code: Dynamic Systems for the Cloud Age*, 2nd edition, O'Reilly Media, 2020.
- Kevin Behr, Gene Kim, and George Spafford, *The Visible Ops Handbook*, IT Process Institute, 2004. Introduces "fragile artifacts" and change control for them.
- Jez Humble and David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. On managing infrastructure and environments as code.
- Wikipedia, "Infrastructure as code". <https://en.wikipedia.org/wiki/Infrastructure_as_code>
