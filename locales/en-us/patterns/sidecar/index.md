---
title: Sidecar
slug: sidecar
category: cloud
kind: pattern
summary: Deploy a supporting process alongside each instance of an application, sharing its lifecycle, host, and resources, so that cross-cutting capabilities can be added without changing the application itself.
aliases:
  - Sidecar container
  - Sidekick
tags:
  - containers
  - kubernetes
  - distributed-systems
  - cross-cutting-concerns
related:
  - ambassador
  - adapter-container
  - service-mesh
  - externalized-configuration
  - log-aggregation
  - microservice-chassis
  - decorator
  - separation-of-concerns
---

# Sidecar

## Summary

A sidecar is a helper process that runs next to your application, one helper per application instance, in the same scheduling unit. It shares the application's host, network, and storage, starts and stops with it, and adds a capability the application does not want to own: shipping logs, syncing configuration, terminating TLS, refreshing credentials. The application stays focused on its job, and the helper can be written in another language, owned by another team, and upgraded on its own schedule.

## Also known as

Sidecar container, sidekick. The name comes from a motorcycle sidecar: attached to the bike, traveling wherever it goes, but a separate seat.

## Intent

Extend and enhance an application with supporting features by placing them in a separate process or container that is co-located with the application and shares its lifecycle, keeping those features isolated, reusable, and independently deployable.

## Problem

Say your pricing service needs its configuration: tax rates per region, active discount codes, currency rounding rules. The values live in a central configuration service, change several times a day, and must reach every running instance within a minute. The pricing team writes polling code, caching, validation, and reload logic into the service. Then the search service, written in Python, needs the same thing, and its team writes it again. The checkout service in Java does it a third time, with a subtle bug that leaves half-written files on disk when the process is killed mid-update.

Meanwhile, the operations team wants every service to ship logs to the central store in the same format and wants to rotate TLS certificates without redeploying. Each of these is a cross-cutting concern that every service needs and no service's business logic cares about. Putting them inside each application ties them to that application's language, release cycle, and resource budget, and means that a fix to the configuration loader requires a release of every service in the company.

Moving them to a shared, central server does not work either: configuration loading and log collection need local access to the instance's files and network, and a central component would become a bottleneck and a shared point of failure.

## Context and forces

- **Cross-cutting concerns repeat.** Logging, configuration, certificates, and proxying look the same across services but get reimplemented per language.
- **Locality is required.** Many helpers need the application's local disk, loopback network, or process namespace, so they must run on the same host.
- **Teams and release cycles differ.** The platform team owns log shipping; the product team owns pricing. Coupling their releases slows both.
- **Resources should be accounted separately.** You want the helper's CPU and memory limited so it cannot starve the application, and vice versa.
- **Failures should be contained.** A crashed log shipper should not take the web server down with it.
- **Every helper costs.** One extra process per instance multiplies across hundreds of pods into real memory, CPU, and operational overhead.

## Solution

Package the supporting capability as its own process (in practice, its own container image) and deploy one copy of it beside every instance of the application, inside the same atomic scheduling group. In [Kubernetes](https://en.wikipedia.org/wiki/Kubernetes) that group is a pod; on virtual machines it is a co-installed daemon. Containers in a pod share a network namespace, so they reach each other over `localhost`, and they can share volumes, so they can exchange files.

The participants are:

- **Main application**: the service that delivers business value. It reads files, listens on ports, and writes logs as it normally would.
- **Sidecar**: the helper. It reads or writes the shared volume, proxies local traffic, or watches the application, and talks to the outside world for it.
- **Shared resources**: the network namespace, shared volumes, and sometimes the process namespace, which are the channels between the two.
- **Scheduling unit**: the pod or host group that ensures the pair is placed, started, and stopped together.

Brendan Burns and David Oppenheimer, who described the pattern for containers in 2016, list five benefits of putting the helper in its own container: it is a separate unit of resource accounting, a separate unit of packaging (so a different team can own it), a unit of reuse (one log shipper serves any application that writes logs), a failure containment boundary, and a unit of deployment that can be upgraded and rolled back independently. They also name the cost of that last benefit: the test matrix must cover every combination of versions that can appear in production.

Sidecar is the general pattern. Two specializations get their own names: the [Ambassador](../ambassador/) proxies the application's outbound calls to the world, and the [Adapter Container](../adapter-container/) translates the application's outputs into a standard shape for the world. Anything else that augments the application, such as configuration sync, certificate rotation, or log shipping, is simply a sidecar.

## Structure

```mermaid
flowchart LR
    Src[("Configuration service")]
    subgraph Pod["Pod (shared network and volumes)"]
        Side["Config-sync sidecar"] -- "atomic write" --> Vol[("Shared volume /shared/config")]
        Vol -- "watch and reload" --> App["Pricing service"]
    end
    Src -- "poll with ETag" --> Side
    Client["Callers"] --> App
```

The sidecar polls the configuration service, validates what it receives, and writes it atomically into a volume that both containers mount. The pricing service watches that file and reloads its in-memory settings when it changes. The service never talks to the configuration service, never handles its authentication, and never needs to know how it is polled. If the sidecar fails, the application keeps running on the last good file, and the platform restarts the sidecar.

## Example

The sidecar below syncs a JSON configuration document from a central service to a shared volume. It uses HTTP conditional requests (`If-None-Match` with an `ETag`) to avoid re-downloading unchanged data, refuses to publish malformed JSON, and writes through a temporary file plus `rename` so the application never reads a half-written file.

```typescript
// config-sync-sidecar.ts: a reusable sidecar, configured per application through environment variables.
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

const SOURCE_URL = process.env.CONFIG_SOURCE_URL ?? "https://config.internal.example.com/v1/apps/pricing";
const TARGET_FILE = process.env.CONFIG_TARGET_FILE ?? "/shared/config/pricing.json";
const INTERVAL_MS = Number(process.env.SYNC_INTERVAL_MS ?? 15_000);

let lastEtag: string | undefined;

async function syncOnce(): Promise<"updated" | "unchanged"> {
  const response = await fetch(SOURCE_URL, {
    headers: lastEtag ? { "if-none-match": lastEtag } : {},
    signal: AbortSignal.timeout(5_000),
  });
  if (response.status === 304) return "unchanged";
  if (!response.ok) throw new Error(`Config source answered ${response.status}`);

  const text = await response.text();
  JSON.parse(text); // never publish a document the application cannot parse

  await mkdir(path.dirname(TARGET_FILE), { recursive: true });
  const tempFile = `${TARGET_FILE}.${process.pid}.tmp`;
  await writeFile(tempFile, text, "utf-8");
  await rename(tempFile, TARGET_FILE); // atomic within one filesystem
  lastEtag = response.headers.get("etag") ?? undefined;
  return "updated";
}

for (;;) {
  try {
    if ((await syncOnce()) === "updated") console.log(JSON.stringify({ event: "config-updated", file: TARGET_FILE }));
  } catch (error) {
    // Keep the last good file; the application keeps serving.
    console.error(JSON.stringify({ event: "config-sync-failed", error: String(error) }));
  }
  await new Promise((resolve) => setTimeout(resolve, INTERVAL_MS));
}
```

The pricing service only knows that its configuration is a file. It validates the content itself (the sidecar checks syntax; only the application knows the schema) and keeps the previous version if a new one is invalid.

```typescript
// pricing-config.ts, inside the pricing service
import { watch } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";

export interface PricingConfig {
  currency: string;
  vatRateByRegion: Record<string, number>;
  discountPercentByCode: Record<string, number>;
}

function parsePricingConfig(text: string): PricingConfig {
  const value = JSON.parse(text) as Partial<PricingConfig>;
  if (typeof value.currency !== "string" || !value.vatRateByRegion || !value.discountPercentByCode) {
    throw new Error("Pricing config is missing required fields");
  }
  return value as PricingConfig;
}

export class PricingConfigStore {
  private constructor(private readonly filePath: string, private current: PricingConfig) {}

  static async open(filePath: string): Promise<PricingConfigStore> {
    const store = new PricingConfigStore(filePath, parsePricingConfig(await readFile(filePath, "utf-8")));
    // Watch the directory: rename swaps the file, which ends a watch on the old one.
    watch(path.dirname(filePath), (_event, name) => {
      if (name === path.basename(filePath)) void store.reload();
    });
    return store;
  }

  get config(): PricingConfig {
    return this.current;
  }

  private async reload(): Promise<void> {
    try {
      this.current = parsePricingConfig(await readFile(this.filePath, "utf-8"));
      console.log("Pricing config reloaded");
    } catch (error) {
      console.error("Rejected new pricing config, keeping previous version", error);
    }
  }
}

const store = await PricingConfigStore.open("/shared/config/pricing.json");

export function priceWithVat(netCents: number, region: string, discountCode?: string): number {
  const { vatRateByRegion, discountPercentByCode } = store.config;
  const discount = discountCode ? (discountPercentByCode[discountCode] ?? 0) : 0;
  const discounted = Math.round(netCents * (1 - discount / 100));
  return Math.round(discounted * (1 + (vatRateByRegion[region] ?? 0)));
}
```

In the deployment, the pod lists both containers and an `emptyDir` volume mounted at `/shared/config` in each. The sidecar gets the configuration service URL and credentials; the pricing service gets neither. Declaring the sidecar as a native sidecar container (an init container with `restartPolicy: Always`, introduced in Kubernetes 1.28 and enabled by default from 1.29) guarantees it starts before the pricing service, so the first file exists when `PricingConfigStore.open` runs. On older clusters, add a readiness gate or have the application wait briefly for the file.

## When to use

- Several services in different languages need the same supporting capability, and you want one implementation.
- The capability needs local access to the application: its files, its loopback network, or its processes.
- A different team owns the capability and wants to release it independently.
- You need to add behavior to an application you cannot modify, such as a third-party binary or a legacy service.
- You want the helper's resource use and failures isolated from the application's.

## When to not use

- The capability is tightly bound to application logic or needs in-process data; a library or framework module is simpler and faster.
- Interprocess communication would add latency the application cannot afford on a hot path.
- The application is small, single-language, and maintained by one team; a shared library or a [Microservice Chassis](../microservice-chassis/) gives the same reuse with less moving machinery.
- The helper must scale independently of the application (for example, a heavy batch translator). Run it as its own service instead.
- You would be running dozens of sidecars per pod. At that point the memory overhead and startup coordination usually call for a node-level agent (a DaemonSet in Kubernetes) or a [Service Mesh](../service-mesh/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Cross-cutting features are written once and reused across languages | One extra process per instance, multiplied across the fleet |
| Independent release, rollback, and ownership | Version combinations of app and sidecar multiply the test matrix |
| Resource limits and failures are isolated per container | Startup and shutdown ordering needs explicit handling |
| Works for applications you cannot change | Communication through files or loopback is slower than a function call |
| Keeps application code focused on business logic | Debugging spans two processes, two log streams, and two images |

The central tension is between isolation and overhead. Each sidecar buys you a clean seam: separate code, separate team, separate deployment, separate failure. Each seam also costs memory, latency, and coordination, and those costs multiply by the number of pods. Choose sidecars for concerns that truly cut across many services and need locality, and keep the interface between application and sidecar narrow and stable: a file format, a local port, a log path.

## Implementation notes

- **Design a narrow contract.** The shared volume path, file format, or local port is an API. Version it like one.
- **Handle lifecycle explicitly.** Use native sidecar support where available so sidecars start first and stop last. For batch jobs, make sure a long-running sidecar does not keep the job from completing.
- **Set resource requests and limits for each container.** A greedy sidecar can starve the application, and its limits should reflect its real peak, not a guess.
- **Degrade gracefully.** The application should keep running on the last good state when the sidecar fails, as in the example above.
- **Prefer node-level agents for node-wide work.** Collecting logs from every container on a host is often cheaper with one agent per node than one sidecar per pod.
- **Test both alone and together.** Test the sidecar against a stub source and the application against a static file, then run a combined smoke test for the version pair you will deploy.

## Known uses

- Burns and Oppenheimer describe two sidecars common at Google: a "logsaver" that streams a web server's local logs to cluster storage, and a content syncer that populates a web server's disk from a git repository or content management system. The Kubernetes project's git-sync image is a public example of the second.
- Fluent Bit and Fluentd are often deployed as logging sidecars when node-level collection is not possible.
- Istio and Linkerd inject a proxy sidecar into each pod to form a [Service Mesh](../service-mesh/).
- Dapr runs a sidecar per application that exposes state management, pub/sub, and service invocation over local HTTP and gRPC.
- The OpenTelemetry Collector can run as a sidecar to receive telemetry from the application locally and export it.

## Related patterns

- [Ambassador](../ambassador/): a sidecar specialized in proxying outbound connections to remote services.
- [Adapter Container](../adapter-container/): a sidecar specialized in presenting the application's outputs in a standard format.
- [Service Mesh](../service-mesh/): proxy sidecars in every pod, managed by a central control plane.
- [Externalized Configuration](../externalized-configuration/): keeps configuration outside the build; a config-sync sidecar is one way to deliver it.
- [Log Aggregation](../log-aggregation/): the destination that a log-shipping sidecar feeds.
- [Microservice Chassis](../microservice-chassis/): the in-process alternative, a shared framework that provides the same cross-cutting features inside each service.
- [Decorator](../decorator/): the object-level analog, wrapping a component to add behavior without changing it.
- [Separation of Concerns](../separation-of-concerns/): the principle a sidecar applies at the process level.

## References and further reading

- Brendan Burns and David Oppenheimer, "Design patterns for container-based distributed systems", 8th USENIX Workshop on Hot Topics in Cloud Computing (HotCloud 16), 2016. <https://www.usenix.org/conference/hotcloud16/workshop-program/presentation/burns>
- Brendan Burns, *Designing Distributed Systems: Patterns and Paradigms for Scalable, Reliable Services*, O'Reilly Media, 2018, chapter 2, "The Sidecar Pattern".
- Microsoft, "Sidecar pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/sidecar>
- Brendan Burns, "The Distributed System ToolKit: Patterns for Composite Containers", Kubernetes blog, 2015. <https://kubernetes.io/blog/2015/06/the-distributed-system-toolkit-patterns/>
- Kubernetes documentation, "Sidecar Containers". <https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/>
- Kubernetes documentation, "Pods". <https://kubernetes.io/docs/concepts/workloads/pods/>
- Chris Richardson, "Pattern: Sidecar", microservices.io. <https://microservices.io/patterns/deployment/sidecar.html>
- Istio documentation, "Architecture". <https://istio.io/latest/docs/ops/deployment/architecture/>
