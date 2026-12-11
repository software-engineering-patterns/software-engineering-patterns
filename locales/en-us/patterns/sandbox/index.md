---
title: Sandbox
slug: sandbox
category: security
kind: pattern
summary: Run untrusted or risky code inside a confined environment whose access to files, network, system calls, memory, and time is limited, so that whatever it does, the damage stays inside the box.
aliases:
  - Sandboxing
  - Confinement
  - Jail
tags:
  - isolation
  - untrusted-code
  - containment
  - least-privilege
related:
  - privilege-separation
  - principle-of-least-privilege
  - capability-based-security
  - defense-in-depth
  - bulkhead
  - fail-safe-defaults
  - plugin
  - output-encoding
---

# Sandbox

## Summary

A sandbox runs code you do not fully trust (a customer's script, a document parser, a browser tab, a third-party plugin) inside an environment that restricts what it can touch. The sandbox decides which files, network endpoints, system calls, and amounts of CPU and memory the code may use, and it enforces that decision from outside the code. If the code is malicious or gets exploited, the attacker gains control of the box, not of your system.

## Also known as

Sandboxing, Confinement, Jail (from FreeBSD jails and the older `chroot` "jail").

## Intent

Contain the effects of code that might be hostile or buggy by executing it with an explicitly bounded set of resources and permissions, enforced by a mechanism the code cannot switch off.

## Problem

Picture a marketplace platform where sellers write small JavaScript functions to customize pricing: "10% off when the cart has three or more items from my shop", "free shipping to Canada on Tuesdays". Sellers love it. The first implementation runs their code with `new Function(source)` inside the pricing service.

Within weeks, the pricing service has problems. One seller's rule contains an accidental infinite loop, and every checkout that touches their products hangs until the pod is killed. Another rule allocates a huge array and the process runs out of memory, taking every other seller's checkouts down with it. A security researcher then submits a rule that reads `process.env`, finds the database password and the payment provider's API key, and posts them back to a server they control with `fetch`.

The team tries Node's `vm` module next, which runs code in a separate global context. The Node.js documentation says plainly that the `vm` module is not a security mechanism, and a few well-known tricks through constructor chains reach the host's `process` object anyway. The code is in the same process, with the same memory and the same operating system rights, so a language-level fence is all that stands between a seller and the payment keys.

## Context and forces

- **The code must run.** Turning off the feature or reviewing every script by hand does not scale, and the business value is in running customer code.
- **Isolation must hold against intent.** Accidental bugs are easy to contain; a determined attacker probes for the weakest layer, including bugs in the language runtime itself.
- **Strong boundaries cost overhead.** A virtual machine per execution is very safe and slow to start. Running in-process is fast and nearly impossible to secure.
- **The sandboxed code needs some capabilities.** A pricing rule needs the cart; a PDF renderer needs the input file and a place to write output. Too little access makes it useless.
- **Resources are part of security.** A box that cannot read your secrets but can eat every CPU core still takes you down.
- **Each layer has bugs.** Kernels, runtimes, and hypervisors all have had escape vulnerabilities, which argues for stacking more than one.

## Solution

Execute the untrusted code in a separate protection domain whose permissions are set before the code starts and enforced by something the code cannot reach. Give it an explicit, minimal set of inputs, collect a constrained output, and treat everything that comes back as untrusted data.

A sandbox has several dimensions, and a real one addresses all of them:

- **Isolation boundary**: what separates the code from the host. Options range from language runtimes (a WebAssembly module, a V8 isolate) through operating system processes with namespaces and [seccomp](https://en.wikipedia.org/wiki/Seccomp) system call filters, to containers with user-space kernels (gVisor) and lightweight virtual machines (Firecracker).
- **Capabilities**: the specific files, network destinations, environment variables, and APIs the code may use. Deny by default, grant explicitly.
- **Resource limits**: CPU time, wall-clock time, memory, file size, process count, and output size.
- **Communication channel**: a narrow, structured interface between host and sandbox, such as JSON over standard input and output, with the host validating what comes back.
- **Lifecycle**: a fresh sandbox per execution, or at least per tenant, so one run cannot leave traps for the next.

The participants are:

- **Host**: your trusted application, which prepares inputs, launches the sandbox, enforces deadlines, and validates outputs.
- **Sandbox**: the confined environment and the mechanism that enforces its limits.
- **Guest**: the untrusted code.
- **Broker** (optional): a trusted component that performs specific privileged actions on the guest's behalf after checking each request.

A sandbox is related to, and distinct from, [Privilege Separation](../privilege-separation/). Privilege separation splits your own program into a privileged part and an unprivileged part so that a bug in the exposed code cannot use the privileges. A sandbox confines code, often someone else's, to a box with explicit limits. They combine naturally: Chromium's renderer process is a privilege-separated child that also runs inside an operating system sandbox. A [Bulkhead](../bulkhead/) isolates resource pools for resilience, not security; a sandbox expects the code inside to attack.

## Structure

```mermaid
flowchart LR
    subgraph Host[Pricing service: trusted]
        H[Rule executor]
    end
    subgraph Box[Sandbox: fresh per run]
        G[Seller rule]
    end
    H -- JSON input on stdin --> G
    G -- JSON result on stdout --> H
    H -. deadline, kill .-> Box
    Box -. no network, read-only fs, no secrets, CPU and memory caps .-> Limits[(Kernel enforcement)]
```

The pricing service writes the cart as JSON to the sandbox, starts a timer, and reads at most a few kilobytes of output. The sandbox has no network namespace, sees only a read-only copy of the runtime and the runner script, has an empty environment, and runs under CPU and memory limits. If the rule loops forever, the host kills the box when the deadline passes. If the rule is malicious, it finds nothing worth stealing and no way to send it anywhere.

## Example

This TypeScript code is the host side. It launches a Node.js runner inside bubblewrap (a small Linux tool that builds a sandbox from namespaces), with `prlimit` for CPU and file-size limits, a wall-clock deadline, an output cap, and validation of the result. It assumes a merged-`/usr` Linux distribution.

```typescript
import { spawn } from "node:child_process";

export interface Cart { lines: { sku: string; sellerId: string; quantity: number; unitPriceCents: number }[]; country: string }
export interface Adjustment { sku: string; discountCents: number; reason: string }

export class SandboxError extends Error {
  constructor(message: string, public readonly kind: "timeout" | "crash" | "output") {
    super(message);
    this.name = "SandboxError";
  }
}

const RUNNER_DIR = "/opt/rules-runner"; // contains runner.mjs, owned by root, read-only

function sandboxArgs(): string[] {
  return [
    "--cpu=2", "--fsize=1048576", "--nofile=32", "--", // prlimit: CPU seconds, max file size, open files
    "bwrap",
    "--unshare-all",               // new user, PID, network, IPC, UTS, and cgroup namespaces
    "--die-with-parent", "--new-session", "--cap-drop", "ALL",
    "--ro-bind", "/usr", "/usr",
    "--symlink", "usr/lib", "/lib", "--symlink", "usr/lib64", "/lib64", "--symlink", "usr/bin", "/bin",
    "--ro-bind", RUNNER_DIR, "/runner",
    "--proc", "/proc", "--dev", "/dev", "--tmpfs", "/tmp",
    "--chdir", "/tmp",
    "/usr/bin/node", "--max-old-space-size=64", "/runner/runner.mjs",
  ];
}

export async function runPricingRule(ruleSource: string, cart: Cart, timeoutMs = 1_000): Promise<Adjustment[]> {
  const child = spawn("prlimit", sandboxArgs(), {
    env: {},                         // no secrets cross the boundary
    stdio: ["pipe", "pipe", "pipe"],
  });

  const MAX_OUTPUT = 16_384;
  let stdout = "";
  let overflow = false;
  child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
    stdout += chunk;
    if (stdout.length > MAX_OUTPUT) { overflow = true; child.kill("SIGKILL"); }
  });
  child.stderr.resume(); // drain; a real system would keep a bounded tail for diagnostics

  const timer = setTimeout(() => child.kill("SIGKILL"), timeoutMs);
  child.stdin.end(JSON.stringify({ ruleSource, cart }));

  const exitCode = await new Promise<number | null>((resolve, reject) => {
    child.once("error", reject);
    child.once("close", (code) => resolve(code));
  }).finally(() => clearTimeout(timer));

  if (overflow) throw new SandboxError("Rule produced too much output", "output");
  if (exitCode === null) throw new SandboxError(`Rule exceeded ${timeoutMs} ms`, "timeout");
  if (exitCode !== 0) throw new SandboxError(`Rule exited with code ${exitCode}`, "crash");
  return parseAdjustments(stdout, cart);
}

// Output from the box is untrusted input: validate shape and business limits.
function parseAdjustments(raw: string, cart: Cart): Adjustment[] {
  let data: unknown;
  try { data = JSON.parse(raw); } catch { throw new SandboxError("Rule returned invalid JSON", "output"); }
  if (!Array.isArray(data) || data.length > cart.lines.length) throw new SandboxError("Unexpected result shape", "output");

  return data.map((item: unknown): Adjustment => {
    const a = item as Partial<Adjustment>;
    const line = cart.lines.find((l) => l.sku === a.sku);
    if (!line || typeof a.discountCents !== "number" || !Number.isInteger(a.discountCents)) {
      throw new SandboxError("Invalid adjustment", "output");
    }
    const maxDiscount = line.unitPriceCents * line.quantity;
    return {
      sku: line.sku,
      discountCents: Math.min(Math.max(0, a.discountCents), maxDiscount),
      reason: typeof a.reason === "string" ? a.reason.slice(0, 80) : "Seller promotion",
    };
  });
}
```

The checkout code treats a sandbox failure as "no seller discount" and moves on, so one broken rule cannot block a purchase:

```typescript
declare function loadRule(sellerId: string): Promise<string | undefined>;
declare const log: { warn(msg: string, data: object): void };

export async function sellerAdjustments(cart: Cart): Promise<Adjustment[]> {
  const sellers = [...new Set(cart.lines.map((l) => l.sellerId))];
  const results = await Promise.all(sellers.map(async (sellerId) => {
    const source = await loadRule(sellerId);
    if (!source) return [];
    const ownLines = { ...cart, lines: cart.lines.filter((l) => l.sellerId === sellerId) }; // each seller sees only its own items
    try {
      return await runPricingRule(source, ownLines);
    } catch (error) {
      if (error instanceof SandboxError) {
        log.warn("seller rule failed", { sellerId, kind: error.kind });
        return []; // fail safe: no discount
      }
      throw error;
    }
  }));
  return results.flat();
}
```

Infrastructure adds the outer layers. The pricing service itself runs in a container with a memory limit enforced by control groups (cgroups), so a runaway V8 heap is capped twice. On a platform with stricter needs, you would replace bubblewrap with a microVM such as Firecracker or a user-space kernel such as gVisor, at a higher start-up cost, and keep the same host-side code.

## When to use

- You run code written by customers, tenants, or the public: plugins, scripting features, notebooks, serverless functions, continuous integration jobs.
- You parse complex, attacker-controlled formats (images, fonts, PDFs, office documents, archives), where memory-corruption bugs in parsers are common.
- You render untrusted content in a browser, such as user HTML in an iframe with the `sandbox` attribute, or third-party widgets.
- You run third-party dependencies or tools whose supply chain you cannot fully vouch for, and can confine them to a narrow job.
- You need hard per-tenant resource limits so one tenant's workload cannot starve others.

## When to not use

- When the code is your own, trusted, and simply needs fewer rights. Drop privileges or split the program with [Privilege Separation](../privilege-separation/) instead of building a full sandbox.
- When the guest legitimately needs broad access to sensitive data. A box with the keys inside protects nothing; redesign so a broker does the sensitive part.
- When per-call latency budgets are tighter than the sandbox's start-up cost and you cannot pool or reuse sandboxes safely.
- As a replacement for patching and reviewing your own code. A sandbox limits damage; it does not make vulnerable code correct.
- When a language-level mechanism such as Node's `vm` module or a homemade expression evaluator is the only boundary. Use a real isolation layer or a deliberately tiny, non-Turing-complete rule language.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Contains exploits and bugs to a box with no valuable access | Start-up, memory, and communication overhead per execution |
| Lets you offer powerful extensibility to untrusted users | Building a correct sandbox is hard; escapes are found regularly in every layer |
| Enforces resource limits, protecting other tenants | Restrictions break legitimate use cases and need careful tuning |
| Stacks well with other layers for defense in depth | Debugging inside a sandbox is harder: no network, few tools, limited logs |
| Narrow host interface is easy to audit | Operational complexity: kernel features, images, and runtimes to maintain |

The central tension is between isolation strength and cost. In-process isolation is fast and fragile; virtual machines are strong and heavy; processes and containers sit between. Pick the boundary that matches how hostile the code may be and how valuable the host is, then stack a second layer, because every sandbox technology has a history of escape bugs. Always assume the guest is already compromised, and design the interface so that a compromised guest can do nothing worse than return a bad answer.

## Implementation notes

- **Deny by default.** Start from nothing (no network, no files, no environment) and add only what the guest needs. Every granted capability is a potential escape route.
- **Never pass secrets in.** No environment variables, no mounted credentials, no tokens in the input. If the guest needs to call an API, a broker on the host side should make the call after checking the request.
- **Bound everything.** CPU, wall-clock time, memory, disk, output size, process count, and file descriptors. A sandbox without a deadline is a denial-of-service vector.
- **Treat output as hostile.** Validate the result's shape and enforce business limits, as `parseAdjustments` does. Escape it when rendering; see [Output Encoding](../output-encoding/).
- **Prefer fresh instances.** Reusing a sandbox across tenants lets one tenant leave state (files, globals, poisoned caches) for the next. If you pool for speed, reset thoroughly and never share across tenants.
- **Layer mechanisms.** Combine namespaces with seccomp filters, an unprivileged user, read-only file systems, and resource limits. Chromium, for example, layers several operating system mechanisms per platform.
- **Fail safe.** When the sandbox fails or times out, take the conservative path (no discount, render nothing, reject the file), as [Fail-Safe Defaults](../fail-safe-defaults/) recommends.
- **Monitor escapes and anomalies.** Log kills, timeouts, and denied system calls per tenant; a spike is either a bug or an attack.

## Known uses

- Web browsers isolate renderer processes in operating system sandboxes; Chromium's design documents describe its broker and target processes in detail.
- The HTML `iframe` `sandbox` attribute and Content Security Policy confine untrusted web content inside a page.
- WebAssembly runs modules in a memory-safe sandbox with no ambient access to the host; WASI grants system capabilities explicitly.
- Cloudflare Workers run customer code in V8 isolates, layered with additional process-level defenses.
- AWS Lambda runs functions in Firecracker microVMs; Google's gVisor provides a user-space kernel for containers.
- Deno denies file, network, and environment access unless granted with flags such as `--allow-net`.
- OpenBSD's `pledge` and `unveil` and Linux's seccomp let a program sandbox itself after start-up.
- Java's Security Manager, once used to sandbox applets, was deprecated for removal by JEP 411, a reminder of how hard in-language sandboxes are to get right.

## Related patterns

- [Privilege Separation](../privilege-separation/): splits your own program so the exposed part runs without privileges; the unprivileged part is often sandboxed too.
- [Principle of Least Privilege](../principle-of-least-privilege/): the principle a sandbox enforces mechanically.
- [Capability-Based Security](../capability-based-security/): a model where code can only use the authorities it is explicitly handed, which is how WASI and Deno grant access.
- [Defense in Depth](../defense-in-depth/): sandboxes are designed to be one of several layers.
- [Bulkhead](../bulkhead/): isolates resources for resilience against overload rather than against attackers.
- [Fail-Safe Defaults](../fail-safe-defaults/): what the host does when the sandbox fails.
- [Plugin](../plugin/): an extension mechanism whose plugins, when untrusted, should run in a sandbox.
- [Output Encoding](../output-encoding/): handles what comes out of the box when it is rendered.

## References and further reading

- Ian Goldberg, David Wagner, Randi Thomas, and Eric A. Brewer, "A Secure Environment for Untrusted Helper Applications: Confining the Wily Hacker", Proceedings of the 6th USENIX UNIX Security Symposium, 1996. <https://www.usenix.org/legacy/publications/library/proceedings/sec96/goldberg.html>
- Robert Wahbe, Steven Lucco, Thomas E. Anderson, and Susan L. Graham, "Efficient Software-Based Fault Isolation", Proceedings of the 14th ACM Symposium on Operating Systems Principles (SOSP), 1993.
- Adam Barth, Collin Jackson, Charles Reis, and the Google Chrome Team, "The Security Architecture of the Chromium Browser", Stanford technical report, 2008. <https://seclab.stanford.edu/websec/chromium/chromium-security-architecture.pdf>
- The Chromium Projects, "Sandbox" design document. <https://chromium.googlesource.com/chromium/src/+/main/docs/design/sandbox.md>
- Linux kernel documentation, "Seccomp BPF (SECure COMPuting with filters)". <https://www.kernel.org/doc/html/latest/userspace-api/seccomp_filter.html>
- Node.js documentation, "VM (executing JavaScript)". <https://nodejs.org/api/vm.html>
- Deno documentation, "Security and permissions". <https://docs.deno.com/runtime/fundamentals/security/>
- Poul-Henning Kamp and Robert N. M. Watson, "Jails: Confining the omnipotent root", Proceedings of the 2nd International System Administration and Networking Conference (SANE), 2000.
- Wikipedia, "Sandbox (computer security)". <https://en.wikipedia.org/wiki/Sandbox_(computer_security)>
