---
title: Privilege Separation
slug: privilege-separation
category: security
kind: pattern
summary: Split a program into a small privileged part that does only the operations needing privilege and a larger unprivileged part that handles untrusted input, connected by a narrow, validated interface.
aliases:
  - Privsep
  - Privileged Monitor
  - Process Separation
tags:
  - least-privilege
  - process-isolation
  - attack-surface
  - containment
related:
  - principle-of-least-privilege
  - separation-of-privilege
  - sandbox
  - complete-mediation
  - economy-of-mechanism
  - defense-in-depth
  - capability-based-security
  - secrets-management
---

# Privilege Separation

## Summary

Privilege separation divides one program into at least two processes with different rights. A small, carefully written privileged process (the monitor) holds the keys, the root rights, or the sensitive data. A larger unprivileged process (the worker) talks to the outside world and parses untrusted input. The worker asks the monitor for privileged operations through a narrow interface, and the monitor checks every request. If an attacker exploits the worker, they get a process that can do almost nothing on its own.

## Also known as

Privsep (the OpenSSH term), Privileged Monitor, Process Separation.

## Intent

Reduce the amount of code that runs with privilege to the minimum, so that the large, complex, input-handling bulk of a program can be compromised without giving the attacker the program's privileges.

## Problem

Consider a refunds service at an online store. It receives refund requests from the support tool and webhooks from a payment provider, parses them, and then sends signed refund instructions to the bank. The signing key lives in a file readable by the service, and the service listens on port 443.

All of the service's code runs as one process with one set of rights. That includes the HTTP parser, the JSON parser, a multipart library for attachments, a webhook signature verifier, and a few dozen transitive dependencies. Any memory-safety bug, prototype pollution, deserialization flaw, or malicious dependency anywhere in that stack runs with full access to the signing key. One parser bug, and an attacker can sign arbitrary refunds to their own account.

Auditing every line is hopeless; the dependency tree alone is hundreds of thousands of lines. Yet only two operations in the whole service truly need privilege: reading the key to sign a refund, and binding the network port. The problem is that those two operations share an address space with everything else.

## Context and forces

- **Privilege attracts attackers.** The process holding a key or running as root is the one worth exploiting.
- **Input handling is where bugs live.** Parsers, protocol state machines, and third-party libraries are large, complex, and exposed.
- **Privileged operations are few and simple.** Sign this, open that file, bind that port, switch to that user. They are easy to describe as a small set of requests.
- **Splitting costs something.** Two processes mean [inter-process communication](https://en.wikipedia.org/wiki/Inter-process_communication) (IPC), serialization, more failure modes, and more code to deploy and test.
- **A naive split moves the problem.** If the monitor does whatever the worker asks, the attacker simply asks it; a [confused deputy](https://en.wikipedia.org/wiki/Confused_deputy_problem) is no better than a shared process.
- **Privilege needs change over time.** A server may need root to start, a user's identity after login, and nothing at all while parsing a request.

## Solution

Identify the operations that need privilege. Move them into a small monitor process that keeps the privilege and does nothing else. Run everything else in a worker process that has given up every right it can: a separate, unprivileged user ID, a `chroot` or empty file system view, no access to keys, and ideally a [Sandbox](../sandbox/). Connect the two with a narrow IPC protocol in which each message names one operation with typed parameters.

The monitor treats every request as potentially hostile, because the worker may already be compromised. It validates arguments, enforces its own policy (limits, rates, state), and refuses anything outside the protocol. It never runs a command or evaluates an expression on the worker's behalf.

Provos, Friedl, and Honeyman, who applied this to OpenSSH, describe the monitor as a finite-state machine that permits only the requests valid in the current phase. Before authentication, the worker may ask the monitor to check a password or a public key signature; after successful authentication, the monitor creates a new worker with the authenticated user's identity and no more.

The participants are:

- **Monitor**: the privileged process. Small, audited, and boring by design.
- **Worker**: the unprivileged process. Handles network input and all parsing.
- **IPC channel**: a pipe, socket pair, or message channel carrying typed requests and responses.
- **Request policy**: the monitor's list of permitted operations, with validation and limits for each.

Do not confuse this pattern with [Separation of Privilege](../separation-of-privilege/), the design principle from Saltzer and Schroeder that says a sensitive action should require two independent conditions, such as two keys or two approvals. Privilege separation, in the sense used here, is about splitting a program so that most of it runs without privilege. It is a structural application of the [Principle of Least Privilege](../principle-of-least-privilege/). Unlike a [Sandbox](../sandbox/), which confines code you consider hostile, privilege separation partitions your own program, and its worker is often sandboxed as an extra layer.

## Structure

```mermaid
flowchart LR
    Net((Internet)) -- untrusted requests --> W
    subgraph Worker[Worker: uid refunds-worker, no key, no secrets]
        W[HTTP and JSON parsing, business validation]
    end
    subgraph Monitor[Monitor: holds signing key, no network listener]
        M[Request policy and signer]
    end
    W -->|"sign-refund: orderId, amountCents"| M
    M -- signature or refusal --> W
    M -. bound socket handed over at start-up .-> W
    W -- signed instruction --> Bank((Bank API))
```

At start-up, the monitor reads the signing key and binds port 443, then starts the worker under an unprivileged user and passes it the already-bound listening socket. From then on, only the worker touches the network. When it needs a refund signed, it sends a small, typed request; the monitor checks the amount against its own limits and signs a payload it constructs itself. Even a fully compromised worker can obtain only signatures the monitor's policy allows.

## Example

The example uses Node.js child processes on a POSIX system. The monitor starts as root (or with the needed file permissions), loads an Ed25519 key, binds the port, and forks the worker with a different user and group ID.

```typescript
// monitor.ts: the privileged side. Keep this file small.
import { fork } from "node:child_process";
import { createPrivateKey, sign, type KeyObject } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:net";

export type MonitorRequest = { id: string; op: "sign-refund"; orderId: string; amountCents: number };
export type MonitorResponse =
  | { id: string; ok: true; payload: string; signature: string }
  | { id: string; ok: false; error: string };

const WORKER_UID = 2001;  // refunds-worker
const WORKER_GID = 2001;
const MAX_REFUND_CENTS = 50_000;
const DAILY_BUDGET_CENTS = 2_000_000;

const key: KeyObject = createPrivateKey(readFileSync("/etc/refunds/signing-key.pem")); // root-only file
let spentToday = 0;
let budgetDay = new Date().toISOString().slice(0, 10);
const signedOrders = new Set<string>();

function handle(req: MonitorRequest): MonitorResponse {
  if (req.op !== "sign-refund") return { id: req.id, ok: false, error: "unknown operation" };
  if (typeof req.orderId !== "string" || !/^ord_[a-z0-9]{12}$/.test(req.orderId)) {
    return { id: req.id, ok: false, error: "bad order id" };
  }
  if (!Number.isInteger(req.amountCents) || req.amountCents < 1 || req.amountCents > MAX_REFUND_CENTS) {
    return { id: req.id, ok: false, error: "amount outside limits" };
  }
  const today = new Date().toISOString().slice(0, 10);
  if (today !== budgetDay) { budgetDay = today; spentToday = 0; signedOrders.clear(); }
  if (signedOrders.has(req.orderId)) return { id: req.id, ok: false, error: "already refunded today" };
  if (spentToday + req.amountCents > DAILY_BUDGET_CENTS) return { id: req.id, ok: false, error: "daily budget exhausted" };

  // The monitor builds the payload itself; the worker never supplies bytes to sign.
  const payload = JSON.stringify({ type: "refund", orderId: req.orderId, amountCents: req.amountCents, currency: "USD", issuedAt: new Date().toISOString() });
  spentToday += req.amountCents;
  signedOrders.add(req.orderId);
  return { id: req.id, ok: true, payload, signature: sign(null, Buffer.from(payload), key).toString("base64") };
}

const listener = createServer().listen(443, () => {
  const worker = fork(new URL("./worker.js", import.meta.url), [], {
    uid: WORKER_UID,
    gid: WORKER_GID,
    env: { NODE_ENV: "production", BANK_API_URL: "https://bank.example/refunds" }, // no secrets
    serialization: "json",
  });
  worker.send({ type: "listen" }, listener); // hand over the bound socket
  worker.on("message", (msg) => worker.send(handle(msg as MonitorRequest)));
  worker.on("exit", (code) => {
    console.error(`worker exited with ${code}; shutting down`);
    process.exit(1); // let the supervisor restart both, with fresh state
  });
});
```

The worker owns all the complex code. It never sees the key, and it reaches privileged functionality only through one typed function:

```typescript
// worker.ts: the unprivileged side. Parsers, frameworks, and dependencies live here.
import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { Server } from "node:net";
import type { MonitorRequest, MonitorResponse } from "./monitor.js";

const pending = new Map<string, (res: MonitorResponse) => void>();

process.on("message", (message: unknown, handle: unknown) => {
  const msg = message as MonitorResponse | { type: "listen" };
  if ("type" in msg && msg.type === "listen" && handle) {
    createServer(onRequest).listen(handle as Server);
    return;
  }
  const res = msg as MonitorResponse;
  pending.get(res.id)?.(res);
  pending.delete(res.id);
});

function requestRefundSignature(orderId: string, amountCents: number): Promise<{ payload: string; signature: string }> {
  const req: MonitorRequest = { id: randomUUID(), op: "sign-refund", orderId, amountCents };
  return new Promise((resolve, reject) => {
    pending.set(req.id, (res) => (res.ok ? resolve(res) : reject(new Error(res.error))));
    process.send!(req);
  });
}

async function onRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const body = await readJson(req, 8_192);         // untrusted parsing happens here, unprivileged
    const { orderId, amountCents } = body as { orderId: string; amountCents: number };
    const signed = await requestRefundSignature(orderId, amountCents);
    const bank = await fetch(process.env.BANK_API_URL!, {
      method: "POST",
      headers: { "content-type": "application/json", "x-signature": signed.signature },
      body: signed.payload,
    });
    res.writeHead(bank.ok ? 202 : 502).end();
  } catch (error) {
    res.writeHead(400, { "content-type": "application/json" }).end(JSON.stringify({ error: String(error) }));
  }
}

async function readJson(req: IncomingMessage, limit: number): Promise<unknown> {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > limit) throw new Error("body too large");
  }
  return JSON.parse(raw);
}
```

Suppose the multipart library in the worker has a remote code execution bug. The attacker now runs code as `refunds-worker`. They cannot read the key file. They cannot ask the monitor to sign arbitrary bytes, because the monitor builds the payload. The most they can do is request refunds within the monitor's per-refund cap and daily budget, which are also exactly the numbers your alerting watches. That is a bad day, not a catastrophe.

A production version would also authenticate callers in the worker, check that the order exists and was paid in the monitor or a downstream service, sandbox the worker with seccomp or a container profile, and log every monitor decision to an [Audit Trail](../audit-trail/).

## When to use

- A network-facing program needs a privilege (root, a private key, a database credential with write rights) for a small number of well-defined operations.
- The program parses complex, attacker-controlled input with large or third-party code.
- You can describe the privileged operations as a short list of typed requests that the monitor can validate on its own terms.
- Different phases of a session need different rights, such as before and after authentication.
- Your threat model includes compromised dependencies, and you want them to run without access to secrets.

## When to not use

- The program needs no privilege at all; just run it as an unprivileged user under the [Principle of Least Privilege](../principle-of-least-privilege/).
- The privileged operations are broad and open-ended ("run this query", "read this path"). A monitor that forwards them is a confused deputy; redesign the operations first.
- The whole program is small and simple enough to audit, and the extra process would add more complexity than it removes.
- The privilege can be dropped completely after start-up. Binding a port and then calling `setuid` to an unprivileged user, or receiving sockets from the service manager, may be all you need.
- You can move the privileged operation to a separate service, such as a key management service that signs on request. That is privilege separation across machines, and often a better fit for cloud deployments.

## Trade-offs

| Pros | Cons |
| --- | --- |
| A bug in the large, exposed part does not yield the privileges | More processes, IPC code, and failure modes to handle |
| The privileged code is small enough to review carefully | Designing a narrow, safe request protocol takes real thought |
| Policies in the monitor limit damage even after compromise | IPC adds latency to every privileged operation |
| Works well with sandboxing, chroot, and seccomp for the worker | Platform-specific: user IDs, file descriptor passing, and process APIs vary |
| Makes the security boundary explicit and testable | A sloppy monitor that trusts its worker gives a false sense of safety |

The central tension is between the narrowness of the interface and the convenience of the program. A monitor offering "sign these bytes" is easy to use and nearly worthless; one offering "sign a refund of at most $500 for an order not refunded today" is safer and requires the monitor to understand the domain. Aim for the narrowest interface the worker can live with, push the decisions that limit damage into the monitor, and keep the monitor small enough that one person can read all of it.

## Implementation notes

- **Keep the monitor tiny.** No frameworks, minimal dependencies, no parsing of complex formats. Its size is its security argument, in line with [Economy of Mechanism](../economy-of-mechanism/).
- **Let the monitor construct what it signs or executes.** Accept structured parameters, never opaque blobs to sign or commands to run.
- **Validate every request**, on every call, as [Complete Mediation](../complete-mediation/) requires; the worker may be lying.
- **Drop privileges irrevocably in the worker.** Set the group before the user, verify the switch succeeded, and make sure the worker cannot regain privilege (no saved set-user-ID, no inherited file descriptors to secrets). Passing `uid` and `gid` at fork time avoids ever running worker code as root.
- **Confine the worker further.** An empty, read-only root (OpenSSH uses `/var/empty`), a seccomp filter, and no environment secrets turn the worker into a [Sandbox](../sandbox/).
- **Fail closed.** If the worker dies or misbehaves, restart cleanly rather than trusting its state. If the monitor is unsure, refuse.
- **Test the boundary.** Write tests that send malformed, out-of-order, and out-of-policy requests directly to the monitor, as a compromised worker would.

## Known uses

- OpenSSH has used privilege separation since 2002: an unprivileged, chrooted child handles the network protocol before authentication, and a privileged monitor performs authentication checks.
- Postfix is built from many small processes with distinct privileges, coordinated by a master process; most never run as root.
- qmail separates its components into processes under different user IDs, a design Daniel J. Bernstein reviewed in his 2007 paper on qmail's security.
- Chromium's browser process holds privileges and brokers requests, while renderer processes that parse web content run with very few rights.
- OpenBSD applies privilege separation across many base system daemons, often combined with `pledge` and `unveil`.

## Related patterns

- [Principle of Least Privilege](../principle-of-least-privilege/): the principle; privilege separation is a structural way to apply it within one program.
- [Separation of Privilege](../separation-of-privilege/): a different idea with a similar name, requiring two independent conditions for a sensitive action.
- [Sandbox](../sandbox/): confines code to a box with explicit limits; often applied to the worker.
- [Complete Mediation](../complete-mediation/): the monitor checks every request, every time.
- [Economy of Mechanism](../economy-of-mechanism/): the reason the monitor must stay small and simple.
- [Defense in Depth](../defense-in-depth/): privilege separation is one layer, alongside sandboxing and monitoring.
- [Capability-Based Security](../capability-based-security/): passing a bound socket to the worker is a capability handoff, granting exactly one authority.
- [Secrets Management](../secrets-management/): keeps keys out of the worker's environment entirely.

## References and further reading

- Niels Provos, Markus Friedl, and Peter Honeyman, "Preventing Privilege Escalation", Proceedings of the 12th USENIX Security Symposium, 2003. <https://www.usenix.org/conference/12th-usenix-security-symposium/preventing-privilege-escalation>
- Niels Provos, "Privilege Separated OpenSSH". <http://www.citi.umich.edu/u/provos/ssh/privsep.html>
- Jerome H. Saltzer and Michael D. Schroeder, "The Protection of Information in Computer Systems", Proceedings of the IEEE, volume 63, number 9, 1975. <https://doi.org/10.1109/PROC.1975.9939>
- Daniel J. Bernstein, "Some thoughts on security after ten years of qmail 1.0", 2007. <https://cr.yp.to/qmail/qmailsec-20071101.pdf>
- Postfix documentation, "Postfix Architecture Overview". <https://www.postfix.org/OVERVIEW.html>
- Adam Barth, Collin Jackson, Charles Reis, and the Google Chrome Team, "The Security Architecture of the Chromium Browser", Stanford technical report, 2008. <https://seclab.stanford.edu/websec/chromium/chromium-security-architecture.pdf>
- Wikipedia, "Privilege separation". <https://en.wikipedia.org/wiki/Privilege_separation>
- Wikipedia, "Privilege escalation". <https://en.wikipedia.org/wiki/Privilege_escalation>
