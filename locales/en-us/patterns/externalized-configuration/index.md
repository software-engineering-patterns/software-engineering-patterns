---
title: Externalized Configuration
slug: externalized-configuration
category: cloud
kind: pattern
summary: Keep settings that vary between environments or change at run time outside the deployable artifact, and have the application read them from its environment or a configuration store.
aliases:
  - External Configuration Store
  - Configuration server
  - Centralized configuration
tags:
  - configuration
  - deployment
  - microservices
  - operations
related:
  - twelve-factor-app
  - secrets-management
  - feature-toggle
  - build-once-deploy-many
  - fail-fast
  - component-configurator
  - immutable-infrastructure
  - convention-over-configuration
---

# Externalized Configuration

## Summary

Externalized Configuration moves settings such as database endpoints, credentials references, timeouts, limits, and feature switches out of the code and out of the build artifact. The application reads them at startup, or at run time, from its environment or from a dedicated configuration store. One artifact can then run unchanged in development, staging, and production, and operators can change behavior without rebuilding.

## Also known as

External Configuration Store (the name in Microsoft's cloud design patterns), configuration server, centralized configuration.

## Intent

Separate what the application does from where and how it is configured to run, so that the same build can be promoted across environments, settings can be changed and audited without redeploying code, and many instances or services can share one consistent source of configuration.

## Problem

A payments team runs a refund service in three environments. The database URL, the payment-provider endpoint, the retry limits, and the maximum refund amount without manager approval live in a `config.production.json` file that is bundled into the container image. Staging has its own file, and each developer keeps a local one that is mostly in sync.

Problems arrive on a schedule. A provider rotates its endpoint, and the team must rebuild and redeploy every service that talks to it, during a change freeze. Someone accidentally builds the staging image with the production file, and staging sends test refunds to the real provider. The finance department wants to lower the approval threshold from 500 to 250 during a fraud spike, today, and is told it needs a release. And when twelve instances run behind a load balancer, there is no easy way to be sure they are all using the same threshold, because two of them were started from an older image.

The settings are not really part of the code. They describe the environment the code runs in, and they change on a different schedule, decided by different people.

## Context and forces

- **Build once, deploy many.** The artifact you tested should be the exact artifact you run in production; rebuilding per environment defeats that. See [Build Once, Deploy Many](../build-once-deploy-many/).
- **Different rates of change.** Code changes with releases; endpoints, limits, and switches change with operations and business decisions.
- **Consistency across instances.** Many instances and services should agree on shared settings.
- **Safety.** A bad configuration value can take down production as surely as a bad deployment, and faster, because it often skips review and testing.
- **Secrets.** Some settings are credentials, which need stricter storage, access control, and rotation than ordinary settings.
- **Availability.** If configuration comes from a remote store, the store becomes a dependency of startup and maybe of every request.
- **Auditability.** People want to know who changed which value, when, and why.

## Solution

Treat configuration as an input supplied by the environment, never as something compiled in. Microservices.io describes this as externalizing all configuration so that the service reads it at startup from an external source. Microsoft's External Configuration Store goes further: it moves configuration into a shared, centralized store that several applications read, with versioning and change notification.

There are two main delivery models, and many systems use both:

- **Push (environment-provided).** The deployment platform injects settings as [environment variables](https://en.wikipedia.org/wiki/Environment_variable), mounted files, or command-line arguments. The [Twelve-Factor App](../twelve-factor-app/) methodology recommends environment variables. Kubernetes ConfigMaps and Secrets work this way.
- **Pull (configuration service).** The application fetches settings from a configuration server or store at startup and, optionally, polls or subscribes for changes. Spring Cloud Config, Azure App Configuration, AWS AppConfig, Consul's key-value store, and etcd are examples.

The participants are:

- **Application**: declares the settings it needs as a typed schema and reads them through one configuration component, never ad hoc from the environment.
- **Configuration sources**: defaults in code, environment variables or files, and a remote store, layered in a defined precedence.
- **Configuration store**: an external, versioned, access-controlled store of settings, often with labels per environment and change history.
- **Secret store**: a separate system for credentials; configuration holds only references to secrets. See [Secrets Management](../secrets-management/).
- **Loader and validator**: merges sources, validates the result, and refuses to start on invalid configuration, as in [Fail Fast](../fail-fast/).
- **Change listener** (optional): applies safe run-time changes without a restart, keeping the last known good values if the store is unreachable.

Externalized configuration is about *where settings live*. [Feature Toggle](../feature-toggle/) is a use of configuration to switch code paths, often delivered through the same store. [Convention over Configuration](../convention-over-configuration/) is about needing fewer settings in the first place.

## Structure

```mermaid
flowchart LR
    subgraph Build
        IMG["One container image"]
    end
    subgraph Environments
        DEV["Dev env vars"]
        PROD["Prod env vars"]
    end
    STORE[("Configuration store (versioned, labeled)")]
    SECRETS[("Secret store")]
    IMG --> APP1["Instance in staging"]
    IMG --> APP2["Instances in production"]
    DEV --> APP1
    PROD --> APP2
    STORE -->|"startup load + change polling"| APP2
    STORE --> APP1
    SECRETS -->|"resolved references"| APP2
```

The same image runs everywhere. Each environment injects a small set of bootstrap values (which store to read, which label, the instance's identity). The application loads its full configuration from the store using that identity, resolves secret references from the secret store, validates everything, and starts. In production it polls the store for changes to settings that are marked safe to change at run time.

## Example

This loader layers defaults, environment variables, and a remote store; validates the result into a typed, frozen object; fails fast at startup; and refreshes dynamic settings in the background while keeping the last known good snapshot.

```typescript
interface RefundServiceConfig {
  databaseUrl: string;
  provider: { baseUrl: string; timeoutMs: number; maxRetries: number };
  refunds: { approvalThresholdCents: number; dailyLimitCents: number };
  features: { instantRefunds: boolean };
}

type FlatConfig = Record<string, string>;

class ConfigError extends Error {
  constructor(public readonly problems: string[]) {
    super(`Invalid configuration:\n  ${problems.join("\n  ")}`);
    this.name = "ConfigError";
  }
}

const defaults: FlatConfig = {
  "provider.timeoutMs": "2000",
  "provider.maxRetries": "2",
  "features.instantRefunds": "false",
};

// REFUNDS__PROVIDER__TIMEOUT_MS=3000 becomes "provider.timeoutMs".
function fromEnvironment(env: Record<string, string | undefined>, prefix = "REFUNDS__"): FlatConfig {
  const result: FlatConfig = {};
  for (const [name, value] of Object.entries(env)) {
    if (!name.startsWith(prefix) || value === undefined) continue;
    const key = name
      .slice(prefix.length)
      .split("__")
      .map((part) => part.toLowerCase().replace(/_([a-z])/g, (_, c: string) => c.toUpperCase()))
      .join(".");
    result[key] = value;
  }
  return result;
}

function parse(flat: FlatConfig): RefundServiceConfig {
  const problems: string[] = [];
  const str = (key: string): string => {
    const v = flat[key];
    if (!v) problems.push(`${key} is required`);
    return v ?? "";
  };
  const int = (key: string, min: number, max: number): number => {
    const n = Number(flat[key]);
    if (!Number.isInteger(n) || n < min || n > max) problems.push(`${key} must be an integer in [${min}, ${max}], got "${flat[key]}"`);
    return n;
  };
  const bool = (key: string): boolean => {
    if (!["true", "false"].includes(flat[key] ?? "")) problems.push(`${key} must be true or false`);
    return flat[key] === "true";
  };

  const config: RefundServiceConfig = {
    databaseUrl: str("databaseUrl"),
    provider: { baseUrl: str("provider.baseUrl"), timeoutMs: int("provider.timeoutMs", 100, 30_000), maxRetries: int("provider.maxRetries", 0, 5) },
    refunds: {
      approvalThresholdCents: int("refunds.approvalThresholdCents", 0, 10_000_000),
      dailyLimitCents: int("refunds.dailyLimitCents", 0, 1_000_000_000),
    },
    features: { instantRefunds: bool("features.instantRefunds") },
  };
  if (config.refunds.approvalThresholdCents > config.refunds.dailyLimitCents) {
    problems.push("refunds.approvalThresholdCents cannot exceed refunds.dailyLimitCents");
  }
  if (problems.length > 0) throw new ConfigError(problems);
  return Object.freeze(config);
}

interface ConfigStoreClient {
  // Returns undefined when nothing changed since the given ETag.
  fetch(label: string, etag?: string): Promise<{ values: FlatConfig; etag: string } | undefined>;
}

class ConfigProvider {
  private current!: RefundServiceConfig;
  private etag?: string;
  private remote: FlatConfig = {};
  private readonly listeners: ((next: RefundServiceConfig, prev: RefundServiceConfig) => void)[] = [];

  constructor(
    private readonly store: ConfigStoreClient,
    private readonly label: string,
    private readonly env: Record<string, string | undefined>,
  ) {}

  // Precedence: defaults < remote store < environment (so operators can override in an emergency).
  private build(): RefundServiceConfig {
    return parse({ ...defaults, ...this.remote, ...fromEnvironment(this.env) });
  }

  async load(): Promise<RefundServiceConfig> {
    const result = await this.store.fetch(this.label);
    if (!result) throw new Error(`Configuration label "${this.label}" not found`);
    this.remote = result.values;
    this.etag = result.etag;
    this.current = this.build(); // throws ConfigError: the process should exit
    return this.current;
  }

  get(): RefundServiceConfig {
    return this.current;
  }

  onChange(listener: (next: RefundServiceConfig, prev: RefundServiceConfig) => void): void {
    this.listeners.push(listener);
  }

  startPolling(intervalMs: number): () => void {
    const timer = setInterval(async () => {
      try {
        const result = await this.store.fetch(this.label, this.etag);
        if (!result) return;
        const previousRemote = this.remote;
        this.remote = result.values;
        let next: RefundServiceConfig;
        try {
          next = this.build();
        } catch (error) {
          this.remote = previousRemote; // keep last known good
          console.error("Rejected configuration update", (error as ConfigError).problems);
          return;
        }
        const prev = this.current;
        this.current = next;
        this.etag = result.etag;
        this.listeners.forEach((l) => l(next, prev));
      } catch (error) {
        console.warn("Configuration store unreachable; keeping current values", error);
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }
}
```

Usage reads configuration through the provider each time a decision is made, so run-time changes take effect without a restart. Settings that cannot change safely at run time, such as the database URL, are read once.

```typescript
declare const storeClient: ConfigStoreClient;
declare function connectDatabase(url: string): Promise<unknown>;
declare const env: Record<string, string | undefined>; // process.env in Node

const config = new ConfigProvider(storeClient, env.CONFIG_LABEL ?? "production", env);

try {
  const initial = await config.load();
  await connectDatabase(initial.databaseUrl); // startup-only setting
} catch (error) {
  console.error(error instanceof ConfigError ? error.message : error);
  throw error; // let the orchestrator restart us; never run on half-valid configuration
}

config.onChange((next, prev) => {
  if (next.databaseUrl !== prev.databaseUrl) {
    console.warn("databaseUrl changed in the store; it takes effect on the next restart");
  }
});
const stopPolling = config.startPolling(30_000);

function requiresApproval(amountCents: number): boolean {
  return amountCents > config.get().refunds.approvalThresholdCents; // dynamic setting
}
```

When finance lowers the threshold to 25,000 cents in the configuration store, every instance picks it up within thirty seconds. If someone types "25k" by mistake, the update is rejected, an error is logged, and the instances keep the previous value instead of crashing or approving everything.

## When to use

- The same build runs in several environments, regions, or tenants that differ only in settings.
- Settings change on a different schedule, or are owned by different people, than the code.
- Many instances or services must share consistent settings, such as endpoints or limits.
- You want an audit trail and rollback for configuration changes.
- Operators need to adjust behavior quickly (throttles, thresholds, kill switches) without a release.
- You run containers or serverless functions, where baking settings into the image or package fights the platform's model.

## When to not use

- For values that are really part of the program's logic and should change only with code review and tests, such as algorithm constants or business rules that need code changes anyway. Externalizing them hides changes from review.
- For secrets stored in plain configuration. Keep credentials in a dedicated secret store and reference them; see [Secrets Management](../secrets-management/).
- For a small tool or a single-environment script, where a local file is simpler and a remote store is a new dependency.
- When there is no validation or change control on the store. An unvalidated central store lets one typo break every service at once.
- For per-request business data. Configuration is for settings, not for tenant records or price lists that belong in a database.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One artifact promoted across all environments | Configuration becomes a deployable thing that can break production |
| Change settings without rebuilding or redeploying | A remote store is another dependency for startup and availability |
| Consistent values across instances and services | Run-time changes are harder to test than code changes |
| Central audit, versioning, and rollback | Behavior now depends on values not visible in the source code |
| Clean separation of code and environment | Dynamic reload adds concurrency and consistency questions |
| Supports emergency operational controls | Sprawl: hundreds of settings nobody dares to remove |

The central tension is flexibility against safety. Every setting you externalize is a control you can turn quickly, and also a way to break things quickly without the protections of code review, tests, and staged rollout. Treat configuration changes with the same discipline as code: typed schemas, validation at load time, review for production changes, staged rollout of risky values, and a fast way back to the previous version.

## Implementation notes

- **Validate at the edge.** Parse configuration into a typed object once, reject invalid values, and fail at startup rather than at the first request that uses a bad value.
- **Separate secrets.** Store secret references (a vault path or secret name) in configuration and resolve them through a secret store with its own access policy and rotation.
- **Decide which settings are dynamic.** Mark settings as startup-only or reloadable. Reloading a connection string under live traffic is a very different operation from changing a threshold.
- **Keep last known good.** If the store is unreachable or returns invalid data, keep running with the current values. Cache the last good snapshot locally so instances can restart during a store outage.
- **Define precedence explicitly.** A common order is defaults, then shared store, then environment-specific store, then environment variables. Document it and log the source of each value at startup (without logging secret values).
- **Version and label.** Use labels or namespaces per environment and per application, keep history, and tie releases to configuration versions when they must change together.
- **Roll out risky changes gradually.** Some stores support staged deployment of configuration with automatic rollback on alarms; AWS AppConfig is one example.
- **Test the configuration.** Run the same validation in the pipeline against each environment's configuration, so a bad value is caught before it reaches the store.

## Known uses

- The Twelve-Factor App methodology prescribes storing configuration in the environment, separate from code.
- Kubernetes ConfigMaps and Secrets inject settings into pods as environment variables or mounted files.
- Spring Cloud Config provides a configuration server backed by Git or other stores, with client-side refresh.
- Azure App Configuration and AWS AppConfig are managed configuration stores with labels, history, and feature flags.
- HashiCorp Consul's key-value store and etcd are frequently used as configuration backends with watch support.

## Related patterns

- [Twelve-Factor App](../twelve-factor-app/): its third factor, "Config", is the most widely cited statement of this pattern.
- [Secrets Management](../secrets-management/): handles the subset of configuration that must be kept confidential and rotated.
- [Feature Toggle](../feature-toggle/): uses externalized settings to switch behavior at run time.
- [Build Once, Deploy Many](../build-once-deploy-many/): depends on configuration being outside the artifact.
- [Fail Fast](../fail-fast/): refuse to start with invalid configuration.
- [Component Configurator](../component-configurator/): reconfigures components at run time, an older, object-level relative of dynamic configuration.
- [Immutable Infrastructure](../immutable-infrastructure/): fixes the artifact and the server, which pushes everything variable into configuration.
- [Convention over Configuration](../convention-over-configuration/): reduces how much configuration you need at all.

## References and further reading

- Microsoft, "External Configuration Store pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/external-configuration-store>
- Chris Richardson, "Pattern: Externalized configuration", microservices.io. <https://microservices.io/patterns/externalized-configuration.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, chapter 11, "Developing production-ready services". <https://www.manning.com/books/microservices-patterns>
- Adam Wiggins, "The Twelve-Factor App: III. Config". <https://12factor.net/config>
- Jez Humble and David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010, chapter 2, "Configuration Management".
- Microsoft, "What is Azure App Configuration?". <https://learn.microsoft.com/en-us/azure/azure-app-configuration/overview>
- AWS, "What is AWS AppConfig?", AWS AppConfig User Guide. <https://docs.aws.amazon.com/appconfig/latest/userguide/what-is-appconfig.html>
- Spring, "Spring Cloud Config" reference documentation. <https://docs.spring.io/spring-cloud-config/reference/>
- Kubernetes documentation, "ConfigMaps". <https://kubernetes.io/docs/concepts/configuration/configmap/>
