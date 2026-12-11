---
title: Component Configurator
slug: component-configurator
category: object-oriented-design
kind: pattern
summary: Let an application link, initialize, suspend, resume, and unlink component implementations at run time, driven by configuration, without stopping or rebuilding the application.
aliases:
  - Service Configurator
tags:
  - posa
  - dynamic-loading
  - runtime-reconfiguration
  - lifecycle
related:
  - plugin
  - microkernel-architecture
  - extension-interface
  - feature-toggle
  - registry
  - dependency-injection
  - strategy
---

# Component Configurator

## Summary

Component Configurator gives every replaceable piece of an application a uniform lifecycle interface (initialize, finalize, suspend, resume, report) and puts a configurator in charge of loading, starting, stopping, and unloading those pieces at run time according to a configuration script. Operators can add a new protocol handler, swap a pricing engine, or pause a misbehaving integration while the process keeps serving traffic. It is about the lifecycle of running components, which is what sets it apart from patterns that only choose an implementation once at startup.

## Also known as

Service Configurator, the name used in earlier papers by Douglas Schmidt and in the ACE toolkit's `ACE_Service_Config` framework.

## Intent

Allow an application to link and unlink its component implementations at run time without having to modify, recompile, or statically relink the application, and allow components to be reconfigured into different processes without shutting down and restarting running processes. This paraphrases the intent stated in *Pattern-Oriented Software Architecture, Volume 2* (POSA2).

## Problem

Picture a notification gateway that sends order confirmations, shipping updates, and password resets for a retail platform. It talks to an email provider, an SMS (Short Message Service) aggregator, and a mobile push service. The gateway runs as a long-lived process holding thousands of open connections and an in-memory queue of messages waiting to be retried.

The SMS aggregator announces a new API version, and the business wants to add a second aggregator for a new market. Under the current design, channels are imported and constructed in `main.ts`. Every change means a code edit, a build, a deployment, and a restart. The restart drops the in-memory retry queue unless someone remembers to drain it first, and during peak season the operations team has a change freeze anyway, so the new market launches two weeks late.

Then, one evening, the push service starts returning errors and its client library leaks memory while retrying. Operations wants to pause just the push channel, letting email and SMS continue, and resume it when the vendor recovers. There is no way to do that short of a deployment with the channel commented out.

The underlying problem is that the decision "which components run in this process, and in what state" is fixed at build time, while the people who need to change it work at run time.

## Context and forces

- **Long-running processes are expensive to restart.** They hold connections, caches, and in-flight work; restarts cost availability and sometimes data.
- **Which components run, and with what settings, changes after deployment.** New markets, vendor changes, incidents, and experiments all demand it.
- **Components should be developed and shipped independently.** A new channel should not require rebuilding the gateway.
- **Operators need control without code.** A configuration file, an administrative command, or a signal should be enough.
- **Components hold resources.** Loading one must initialize it properly; unloading one must release its connections, timers, and memory.
- **Uniform management needs a uniform interface.** The configurator cannot know every component's quirks.
- **Dynamism has risks.** Run-time changes can leave a process in a state nobody tested, and dynamic loading can introduce code that was never reviewed together.

## Solution

Define a component interface with lifecycle methods that the configurator can call on any component. Package each concrete component so it can be loaded dynamically (a shared library, a JavaScript module, a bundle). Keep loaded components in a repository. A component configurator reads configuration directives, compares them with what is running, and loads, initializes, suspends, resumes, finalizes, and unloads components to match.

The participants are:

- **Component**: the uniform interface, typically `init(args)`, `fini()`, `suspend()`, `resume()`, and `info()`.
- **Concrete components**: the implementations, each packaged for dynamic loading and unaware of how it was loaded.
- **Component repository**: tracks loaded components and their state so they can be found, managed, and reported on.
- **Component configurator**: interprets configuration directives (load this module with these arguments, remove that one, suspend another) and drives the lifecycle through the repository.
- **Configuration source**: a script or file of directives, plus a trigger for re-reading it (a signal, a file watcher, an admin endpoint).

The mechanism underneath is [dynamic loading](https://en.wikipedia.org/wiki/Dynamic_loading): the ability to bring new code into a running process and, ideally, remove it again. The pattern adds the lifecycle discipline that makes dynamic loading safe enough to use.

## Structure

```mermaid
classDiagram
    class Component {
        <<interface>>
        +init(args) Promise
        +fini() Promise
        +suspend() Promise
        +resume() Promise
        +info() string
    }
    class EmailChannel
    class SmsChannel
    class PushChannel
    class ComponentRepository {
        +insert(name, component)
        +remove(name)
        +find(name) Component
        +all()
    }
    class ComponentConfigurator {
        +apply(directives) Promise
        +reload() Promise
    }
    Component <|.. EmailChannel
    Component <|.. SmsChannel
    Component <|.. PushChannel
    ComponentConfigurator --> ComponentRepository : manages
    ComponentRepository o--> Component : holds
    ComponentConfigurator ..> Component : loads dynamically and drives lifecycle
```

At startup and on every reload signal, the configurator reads the directives, computes the difference from the repository's current contents, and applies it: it imports new modules and calls `init`, calls `fini` on removed ones, and calls `suspend` or `resume` where only the state changed. The rest of the application looks components up in the repository and never imports them directly.

## Example

The notification gateway defines a channel component with the five lifecycle methods. The configuration file lists which channels to run, from which module, with what arguments, and whether each is active.

```typescript
// component.ts
export interface Component {
  init(args: Record<string, string>): Promise<void>;
  fini(): Promise<void>;
  suspend(): Promise<void>;
  resume(): Promise<void>;
  info(): string;
}

export interface NotificationChannel extends Component {
  send(to: string, subject: string, body: string): Promise<void>;
}

export type ComponentState = "active" | "suspended";

export interface Directive {
  name: string;
  module: string;                  // path or package specifier to import
  args: Record<string, string>;
  state: ComponentState;
}
```

A concrete component is an ordinary module whose default export is a factory. It owns its resources and releases them in `fini`:

```typescript
// channels/sms-aggregator.ts
import type { NotificationChannel } from "../component.js";

export default function create(): NotificationChannel {
  let endpoint = "";
  let apiKey = "";
  let paused = false;
  let controller = new AbortController();

  return {
    async init(args) {
      endpoint = args.endpoint ?? "";
      apiKey = args.apiKey ?? "";
      if (!endpoint || !apiKey) throw new Error("sms-aggregator requires endpoint and apiKey");
    },
    async fini() {
      controller.abort(); // cancel in-flight requests
    },
    async suspend() {
      paused = true;
    },
    async resume() {
      paused = false;
      controller = new AbortController();
    },
    info() {
      return `SMS via ${new URL(endpoint).host}${paused ? " (suspended)" : ""}`;
    },
    async send(to, _subject, body) {
      if (paused) throw new Error("sms channel is suspended");
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({ to, text: body }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`sms send failed: ${response.status}`);
    },
  };
}
```

The repository and configurator manage any component through the interface. The configurator computes the difference between the desired configuration and what is running, so reloading an unchanged file is a no-op:

```typescript
// configurator.ts
import { readFile } from "node:fs/promises";
import type { Component, ComponentState, Directive } from "./component.js";

interface Entry { component: Component; directive: Directive; state: ComponentState }

export class ComponentRepository<C extends Component = Component> {
  private readonly entries = new Map<string, Entry>();

  find(name: string): C | undefined {
    const entry = this.entries.get(name);
    return entry?.state === "active" ? (entry.component as C) : undefined;
  }
  get(name: string): Entry | undefined { return this.entries.get(name); }
  set(name: string, entry: Entry): void { this.entries.set(name, entry); }
  delete(name: string): void { this.entries.delete(name); }
  names(): string[] { return [...this.entries.keys()]; }
  report(): string[] { return [...this.entries.values()].map((e) => e.component.info()); }
}

export class ComponentConfigurator {
  constructor(private readonly repository: ComponentRepository, private readonly configPath: string) {}

  async reload(): Promise<void> {
    const directives = JSON.parse(await readFile(this.configPath, "utf8")) as Directive[];
    await this.apply(directives);
  }

  async apply(directives: readonly Directive[]): Promise<void> {
    const wanted = new Map(directives.map((d) => [d.name, d]));

    for (const name of this.repository.names()) {
      const current = this.repository.get(name)!;
      const next = wanted.get(name);
      const changed = !next || next.module !== current.directive.module ||
        JSON.stringify(next.args) !== JSON.stringify(current.directive.args);
      if (changed) {
        await current.component.fini();
        this.repository.delete(name);
      }
    }

    for (const directive of directives) {
      const existing = this.repository.get(directive.name);
      if (!existing) {
        const loaded = (await import(directive.module)) as { default: () => Component };
        const component = loaded.default();
        await component.init(directive.args);
        if (directive.state === "suspended") await component.suspend();
        this.repository.set(directive.name, { component, directive, state: directive.state });
      } else if (existing.state !== directive.state) {
        await (directive.state === "suspended" ? existing.component.suspend() : existing.component.resume());
        this.repository.set(directive.name, { ...existing, directive, state: directive.state });
      }
    }
  }
}
```

Wiring it up: the gateway reloads its configuration on `SIGHUP`, the traditional Unix signal for "re-read your configuration", and looks channels up by name for each message.

```typescript
// main.ts
import type { NotificationChannel } from "./component.js";
import { ComponentConfigurator, ComponentRepository } from "./configurator.js";

const channels = new ComponentRepository<NotificationChannel>();
const configurator = new ComponentConfigurator(channels, "/etc/notify/components.json");

await configurator.reload();
process.on("SIGHUP", () => {
  configurator.reload()
    .then(() => console.info("reconfigured:", channels.report()))
    .catch((error) => console.error("reconfiguration failed; keeping previous components", error));
});

export async function notify(channelName: string, to: string, subject: string, body: string): Promise<void> {
  const channel = channels.find(channelName);
  if (!channel) throw new Error(`channel ${channelName} is not active`);
  await channel.send(to, subject, body);
}
```

The configuration file is plain data. To pause push notifications during a vendor incident, an operator changes `"state": "active"` to `"suspended"` and sends `SIGHUP`; to add a second SMS aggregator, they add an entry pointing at a newly installed module.

```json
[
  { "name": "email", "module": "./channels/email-provider.js", "args": { "region": "us-east" }, "state": "active" },
  { "name": "sms", "module": "./channels/sms-aggregator.js", "args": { "endpoint": "https://sms.example.com/v2/messages", "apiKey": "from-secret-store" }, "state": "active" },
  { "name": "push", "module": "./channels/push-service.js", "args": {}, "state": "suspended" }
]
```

One honest caveat: JavaScript runtimes cache imported modules, so "unlinking" here means finalizing the component and dropping references to it. Loading a changed version of the same module file usually requires a new specifier (for example, a versioned path). Native environments that use `dlclose` or OSGi's class loaders can truly unload code; most JavaScript hosts cannot.

## When to use

- A long-running process must change which components it runs, or their settings, without a restart.
- Operators need to pause and resume individual integrations during incidents.
- Components are developed, versioned, and shipped separately from the host application.
- The same host binary is deployed in different configurations (different sites, customers, or hardware), and each should load only what it needs.
- You are building a server framework or platform that third parties extend with services.

## When to not use

- The implementation is chosen once at startup and never changes. The simpler [Plugin](../plugin/) pattern (or plain [Dependency Injection](../dependency-injection/)) is enough.
- Your deployment platform already makes restarts cheap and safe (rolling deployments behind a load balancer, stateless services). Redeploying is often simpler and better tested than live reconfiguration.
- You only need to switch code paths on and off. A [Feature Toggle](../feature-toggle/) flips behavior without loading or unloading code.
- Security rules forbid loading code that was not part of the reviewed, signed release.
- Components share so much state that finalizing one safely would require coordinating all of them.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Change running components without restarting the process | Run-time configurations multiply the combinations you must test |
| Uniform lifecycle makes management and reporting generic | Every component must implement the lifecycle correctly, including resource cleanup |
| Components can be developed and shipped independently | Dynamic loading weakens compile-time checks and complicates debugging |
| Operators gain fine-grained control during incidents | Unloading code is unreliable on some platforms (module caches, lingering references) |
| Deployments can be tailored per site without rebuilding | A bad configuration can break a healthy process; you need validation and rollback |

The central tension is between run-time flexibility and predictability. Every reconfiguration produces a process state that no build pipeline ever saw. The pattern pays off when restarts are truly costly and changes truly frequent; otherwise, immutable deployments are easier to reason about. If you adopt it, validate configuration before applying it, apply changes atomically where you can, and log every lifecycle transition.

## Implementation notes

- **Validate before applying.** Parse and validate the whole configuration first, and load new modules before finalizing old ones, so a typo cannot leave you with no SMS channel at all.
- **Quiesce before finalizing.** A component being removed may have in-flight work. Suspend it, wait for in-flight operations to drain, then call `fini`.
- **Serialize reconfiguration.** Two overlapping reloads can race; queue them or reject the second.
- **Keep `info` useful.** A one-line status per component, exposed through an admin endpoint, is how operators learn what is actually running.
- **Version module paths.** Because JavaScript caches modules, load new versions from versioned paths and treat old ones as garbage once unreferenced.
- **Decide whether components may depend on each other.** If they do, the configurator must order initialization and finalization; POSA2 discusses this as a hard part of the pattern.
- **Test the lifecycle, not only the behavior.** For each component, test `init` with bad arguments, `suspend` during a send, and `fini` followed by garbage collection.

## Known uses

- ACE's Service Configurator framework (`ACE_Service_Config`), which reads `svc.conf` files with `dynamic`, `remove`, `suspend`, and `resume` directives; POSA2 bases the pattern on it.
- The OSGi framework, where bundles move through install, start, stop, update, and uninstall at run time.
- Linux loadable kernel modules, loaded and removed with `modprobe` and `rmmod` while the kernel runs.
- Windows service control, where the Service Control Manager starts, stops, pauses, and continues services through a uniform control interface; POSA2 cites it as a known use.
- The Unix `inetd` superserver, which reads its configuration on `SIGHUP` and starts services on demand.

## Related patterns

- [Plugin](../plugin/): chooses an implementation from configuration, usually once at startup; Component Configurator adds run-time lifecycle control.
- [Microkernel Architecture](../microkernel-architecture/): a minimal core extended by internal and external servers; Component Configurator is a natural way to manage those servers.
- [Extension Interface](../extension-interface/): lets a loaded component expose several interfaces, so clients can discover what a newly configured component offers.
- [Feature Toggle](../feature-toggle/): switches behavior at run time without loading code; often a lighter alternative.
- [Registry](../registry/): the component repository is a registry of running components.
- [Dependency Injection](../dependency-injection/): wires implementations at startup; Component Configurator rewires them while running.
- [Strategy](../strategy/): a configured component often plays the strategy role for the code that uses it.

## References and further reading

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. The canonical Component Configurator description. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt and Stephen D. Huston, *C++ Network Programming, Volume 2: Systematic Reuse with ACE and Frameworks*, Addison-Wesley, 2003. Covers the ACE Service Configurator framework in depth.
- The ADAPTIVE Communication Environment (ACE). <https://www.dre.vanderbilt.edu/~schmidt/ACE.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. For the simpler, startup-time Plugin pattern. <https://martinfowler.com/eaaCatalog/plugin.html>
- Wikipedia, "Dynamic loading". <https://en.wikipedia.org/wiki/Dynamic_loading>
- Wikipedia, "OSGi". <https://en.wikipedia.org/wiki/OSGi>
- Wikipedia, "Loadable kernel module". <https://en.wikipedia.org/wiki/Loadable_kernel_module>
