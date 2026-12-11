---
title: Capability-Based Security
slug: capability-based-security
category: security
kind: pattern
summary: Grant authority by handing out unforgeable references that both designate a resource and carry the right to use it, instead of checking identities against access lists.
aliases:
  - Capabilities
  - Object-capability model
  - Ocap
tags:
  - authorization
  - access-control
  - least-privilege
  - operating-systems
related:
  - principle-of-least-privilege
  - valet-key
  - sandbox
  - access-token
  - proxy
  - dependency-injection
  - delegated-authorization
  - relationship-based-access-control
---

# Capability-Based Security

## Summary

In capability-based security, a capability is an unforgeable token that both names a resource and grants specific rights to it. Code can act only on what it holds capabilities for, and it obtains capabilities only by creation, by being given them at construction, or by receiving them in a message. There is no global namespace to reach into and no "who is asking?" check at the resource: possession is authority. The idea dates to Dennis and Van Horn in 1966 and was developed into the object-capability model by Mark S. Miller and others.

## Also known as

Capabilities, the [object-capability model](https://en.wikipedia.org/wiki/Object-capability_model) (ocap), capability-based addressing. Unix file descriptors, Fuchsia handles, and signed URLs are everyday capabilities, even when nobody calls them that.

## Intent

Make the authority each component holds explicit, minimal, and traceable by tying it to references that are passed deliberately, so that a component cannot misuse authority it was never given and cannot be tricked into using authority on someone else's behalf.

## Problem

A print service in an office network runs with permission to write to the billing directory, because it appends a line to `/billing/usage.log` for every job. Users submit jobs with an output path for an optional job report. One user submits a job whose report path is `/billing/usage.log`. The print service checks nothing special: it has permission to write there, so the open succeeds, and the user has just overwritten the billing records with a job report.

This is the [confused deputy problem](https://en.wikipedia.org/wiki/Confused_deputy_problem), described by Norm Hardy in 1988 about a compiler service with exactly this flaw. The deputy holds authority from two sources (its own, for billing, and the user's, for the report) and the system cannot tell which one it meant to use, because access control looks at who the process is, not why it is opening a file. Every access control list check asks "is this subject allowed?", and the deputy is always allowed.

The same pattern appears in modern code. A server-side image fetcher with access to the internal network fetches a URL that a user supplied, and it turns out to be the cloud metadata endpoint. A build plugin given the process's full file system access reads `~/.ssh`. A third-party npm dependency, imported to format dates, can open sockets and read environment variables because everything in the process shares one pool of [ambient authority](https://en.wikipedia.org/wiki/Ambient_authority).

## Context and forces

- **Least privilege at fine grain.** Each component, even each call, should have only the authority it needs (see [Principle of Least Privilege](../principle-of-least-privilege/)).
- **Ambient authority is convenient.** Global file systems, global network access, and singleton clients are easy to use and give every line of code all the power of the process.
- **Delegation should be easy and narrow.** Granting a collaborator access to one file should not require an administrator or a new role.
- **Designation and authority belong together.** When a request says which object to act on and separately relies on the caller's identity for permission, a deputy can be pointed at the wrong object.
- **Revocation.** Capabilities can be copied and passed on; taking them back requires design.
- **Auditing "who can access X?"** is harder when authority flows through references rather than sitting in a central list.

## Solution

Replace "check the caller's identity against a list" with "the caller must present a reference that already carries the right". The rules of the object-capability model, as summarized by Miller, are:

- **Unforgeable references.** A capability cannot be guessed, constructed from an integer, or cast from another type. In a memory-safe language, an object reference is one. Across a network, a capability is an unguessable token or a cryptographically signed one.
- **Connectivity begets connectivity.** A component can obtain a capability only by creating the object, receiving it at construction (its endowment), receiving it in a message, or being the object itself. No global lookup.
- **No ambient authority.** Nothing in the environment (global file system, global network) is reachable without a capability.
- **Attenuation.** You can wrap a capability in another object that exposes fewer operations (read-only), narrower scope (one directory), or a time limit, and hand out the wrapper.
- **Revocation by indirection.** Hand out a forwarder (a caretaker) instead of the real object; disabling the forwarder revokes every copy.

The participants are:

- **Resource**: the object, file, or service being protected.
- **Capability**: a reference that designates the resource and carries rights to it.
- **Holder**: code that possesses the capability and can invoke it or pass it on.
- **Attenuator**: a wrapper that exposes a subset of a capability's authority.
- **Caretaker**: a revocable forwarder that the grantor can disable.
- **Powerbox or composition root**: the trusted code that creates capabilities and wires them into components at startup, much like a [Dependency Injection](../dependency-injection/) container.

## Structure

```mermaid
flowchart LR
    Root[Composition root holds full authority] -->|creates| Store[(Document store)]
    Root -->|attenuates| RO[Read-only view of /reports]
    Root -->|wraps in| CT[Revocable caretaker]
    RO --> CT
    CT -->|passed at construction| Plugin[Report renderer plugin]
    Root -->|passes own billing log capability| Printer[Print service]
    User[User request] -->|passes capability to output file| Printer
    Root -.->|revoke| CT
```

Only the composition root starts with broad authority. It creates a narrow, read-only, revocable view for the untrusted plugin, which cannot name anything else. The print service receives its billing log capability from the root and receives the output file capability from the user, so it can no longer be confused about which authority to use: it writes the report through the reference the user handed it, and the user cannot hand it a reference to the billing log because the user never had one.

## Example

TypeScript object references are capabilities within the boundaries of what the language enforces. This example builds a small capability layer for a reporting service: a file store capability, an attenuated read-only directory view, a revocable caretaker, and a print service that cannot be confused.

```typescript
export interface ReadableFile {
  readonly name: string;
  read(): Promise<string>;
}

export interface WritableFile extends ReadableFile {
  write(content: string): Promise<void>;
  append(content: string): Promise<void>;
}

export interface Directory {
  list(): Promise<string[]>;
  open(name: string): Promise<WritableFile>;
}

export interface ReadOnlyDirectory {
  list(): Promise<string[]>;
  open(name: string): Promise<ReadableFile>;
}

// The root capability: an in-memory store standing in for a real file system.
export class InMemoryDirectory implements Directory {
  readonly #files = new Map<string, string>();

  async list(): Promise<string[]> {
    return [...this.#files.keys()];
  }

  async open(name: string): Promise<WritableFile> {
    if (name.includes("/") || name.includes("..")) throw new Error("Names are relative to this directory");
    const files = this.#files;
    if (!files.has(name)) files.set(name, "");
    return {
      name,
      read: async () => files.get(name) ?? "",
      write: async (content) => void files.set(name, content),
      append: async (content) => void files.set(name, (files.get(name) ?? "") + content),
    };
  }
}

// Attenuation: expose only reading. The wrapper never leaks the writable object.
export function readOnly(dir: Directory): ReadOnlyDirectory {
  return Object.freeze({
    list: () => dir.list(),
    open: async (name: string): Promise<ReadableFile> => {
      const file = await dir.open(name);
      return Object.freeze({ name: file.name, read: () => file.read() });
    },
  });
}

// Revocation: a caretaker forwards calls until its owner revokes it.
export function revocable(dir: ReadOnlyDirectory): { capability: ReadOnlyDirectory; revoke: () => void } {
  let target: ReadOnlyDirectory | null = dir;
  const live = (): ReadOnlyDirectory => {
    if (!target) throw new Error("Capability revoked");
    return target;
  };
  return {
    capability: Object.freeze({
      list: () => live().list(),
      open: (name: string) => live().open(name),
    }),
    revoke: () => {
      target = null;
    },
  };
}
```

Now the components. The print service holds its own billing capability and receives the report destination as a capability, never as a path. The plugin receives only what it needs.

```typescript
interface PrintJob {
  jobId: string;
  pages: number;
  reportTo?: WritableFile; // the requester's capability, not a path string
}

export class PrintService {
  constructor(private readonly billingLog: WritableFile) {}

  async print(job: PrintJob): Promise<void> {
    // ...send pages to the printer
    await this.billingLog.append(`${new Date().toISOString()} ${job.jobId} ${job.pages}\n`);
    await job.reportTo?.write(`Job ${job.jobId} printed ${job.pages} pages\n`);
  }
}

export class ReportRendererPlugin {
  constructor(private readonly reports: ReadOnlyDirectory) {}

  async renderIndex(): Promise<string> {
    const names = await this.reports.list();
    return names.map((n) => `<li>${n}</li>`).join("");
  }
}

// Composition root: the only place that holds broad authority.
const billingDir = new InMemoryDirectory();
const reportsDir = new InMemoryDirectory();
const userHome = new InMemoryDirectory();

const printer = new PrintService(await billingDir.open("usage.log"));
const { capability: pluginView, revoke: revokePlugin } = revocable(readOnly(reportsDir));
const plugin = new ReportRendererPlugin(pluginView);

// A user can only pass a capability they hold, such as a file in their own home directory.
await printer.print({ jobId: "job-311", pages: 12, reportTo: await userHome.open("job-311.txt") });

console.log(await plugin.renderIndex());
revokePlugin(); // the plugin is being uninstalled
await plugin.renderIndex().catch((e: Error) => console.warn(e.message)); // "Capability revoked"
```

The billing directory is not reachable from any user request, so no request can name it. Private class fields (`#files`) and frozen wrappers keep holders from reaching around an attenuator to the object inside. The guarantee is only as strong as the language boundary, though: any module in the same Node.js process can still `import` the `fs` module and bypass all of this. Hardened JavaScript (SES and its `Compartment` API), WebAssembly with WASI, or process isolation are needed to remove that ambient authority.

## When to use

- You run untrusted or semi-trusted code (plugins, extensions, third-party dependencies, user scripts) and want to give it exactly the resources it needs.
- A service acts on behalf of callers with authority of its own, and confused deputy attacks are a risk (server-side request forgery, path traversal into privileged locations).
- Users need to delegate access to one specific object easily, as with share links, pre-signed upload URLs, or file descriptor passing.
- You design an operating system, runtime, or sandbox, where capabilities give a small, analyzable security kernel.
- You want least privilege expressed in code structure, so that a constructor's parameters document exactly what a component can affect.

## When to not use

- Administrators must answer "who can access this resource?" from a central list, and compliance demands it. Capabilities make that question hard; use [Role-Based Access Control](../role-based-access-control/) or [Relationship-Based Access Control](../relationship-based-access-control/), possibly minting capabilities from their decisions.
- Your platform cannot prevent forging or ambient access (any code can open any file or socket). Capability discipline in such an environment is a useful convention, not an enforced boundary.
- You need immediate, guaranteed revocation of every copy of a bearer token across a network, and cannot add indirection. Leaked capabilities stay valid until they expire.
- The access rules depend heavily on context at use time (time of day, device posture). [Attribute-Based Access Control](../attribute-based-access-control/) evaluates that per request.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Eliminates confused deputy problems by binding designation to authority | "Who can access X?" is hard to answer without tracking every reference |
| Least privilege falls out of code structure and constructor parameters | Requires a platform that prevents forging and removes ambient authority |
| Delegation is easy: pass the reference, or an attenuated wrapper | Revocation needs deliberate indirection (caretakers, expiry) |
| Composes well: untrusted components get exactly what they are handed | Leaked network capabilities (tokens, URLs) are usable by anyone holding them |
| Small, analyzable trusted base in operating systems and runtimes | Unfamiliar to many teams, and existing APIs assume ambient access |

The central tension is between decentralized delegation and centralized oversight. Capabilities make it easy and safe for components and users to share exactly what they intend, with no administrator in the loop, and that same freedom means no central table lists who holds what. Systems that need both usually layer them: a central policy (roles, relationships) decides who may obtain a capability, and capabilities carry that decision to the point of use, with short lifetimes and caretakers for revocation.

## Implementation notes

- **Network capabilities need entropy or signatures.** Use at least 128 bits of randomness for opaque tokens, or sign capabilities with an expiry and the exact rights (as signed URLs in a [Valet Key](../valet-key/) do). Never use sequential identifiers.
- **Do not leak through URLs carelessly.** Capability URLs end up in logs, browser history, and `Referer` headers. Keep lifetimes short and set a restrictive referrer policy.
- **Pass capabilities, not names.** APIs that accept a path string and open it with the service's own authority recreate the confused deputy. Accept an open handle, a scoped client, or a token instead.
- **Attenuate at the boundary.** Hand untrusted code read-only, single-directory, rate-limited, or time-limited views, built as [Proxy](../proxy/) objects that do not expose the underlying object.
- **Plan revocation up front** with caretakers or expiry; it cannot be added to raw references afterward.
- **Use the platform's enforcement.** In Node.js, object references are a convention, since any module can import `fs`. Real boundaries come from Hardened JavaScript compartments, WASI, separate processes with passed file descriptors, or a [Sandbox](../sandbox/).
- **Test authority, not only behavior.** Assert in tests that a component constructed with a read-only view has no method that writes, and that revoked caretakers throw.

## Known uses

- Unix file descriptors are capabilities: once opened, a descriptor can be passed between processes over Unix domain sockets (`SCM_RIGHTS`) and used without further path checks.
- Capsicum, in FreeBSD, adds capability mode and fine-grained rights on file descriptors to sandbox applications.
- The seL4 microkernel and the KeyKOS and EROS systems control all access through capabilities.
- Fuchsia's Zircon kernel represents all access to kernel objects as handles with rights that can be reduced when duplicated.
- WebAssembly System Interface (WASI) gives modules only the directories and sockets the host preopens for them.
- Hardened JavaScript (SES) and the E programming language apply the object-capability model to programming languages.
- Pre-signed URLs in Amazon S3 and shared access signatures in Azure Storage are network capabilities for single objects.

## Related patterns

- [Principle of Least Privilege](../principle-of-least-privilege/): capabilities make least privilege the default by construction.
- [Valet Key](../valet-key/): a signed, scoped, expiring URL is a network capability for one storage object.
- [Sandbox](../sandbox/): the isolation that removes ambient authority so that capabilities become the only path to resources.
- [Access Token](../access-token/): a scoped bearer token is a capability for an API; the same leakage and revocation concerns apply.
- [Proxy](../proxy/): attenuators and caretakers are protection proxies.
- [Dependency Injection](../dependency-injection/): passing collaborators through constructors is the object-capability endowment rule applied to design.
- [Delegated Authorization](../delegated-authorization/): OAuth grants mint capability-like tokens from a user's authority.
- [Relationship-Based Access Control](../relationship-based-access-control/): the list-based alternative; authority is looked up centrally instead of carried.

## References and further reading

- Jack B. Dennis and Earl C. Van Horn, "Programming Semantics for Multiprogrammed Computations", *Communications of the ACM*, vol. 9, no. 3, 1966. <https://doi.org/10.1145/365230.365252>
- Norm Hardy, "The Confused Deputy (or why capabilities might have been invented)", *ACM SIGOPS Operating Systems Review*, vol. 22, no. 4, 1988. <https://doi.org/10.1145/54289.871709>
- Mark S. Miller, "Robust Composition: Towards a Unified Approach to Access Control and Concurrency Control", PhD dissertation, Johns Hopkins University, 2006. <http://www.erights.org/talks/thesis/>
- Mark S. Miller, Ka-Ping Yee, and Jonathan Shapiro, "Capability Myths Demolished", Technical Report SRL2003-02, Johns Hopkins University Systems Research Laboratory, 2003.
- Robert N. M. Watson, Jonathan Anderson, Ben Laurie, and Kris Kennaway, "Capsicum: Practical Capabilities for UNIX", 19th USENIX Security Symposium, 2010. <https://www.usenix.org/legacy/event/sec10/tech/full_papers/Watson.pdf>
- Henry M. Levy, *Capability-Based Computer Systems*, Digital Press, 1984.
- Fuchsia documentation, "Handles". <https://fuchsia.dev/fuchsia-src/concepts/kernel/handles>
- WebAssembly System Interface. <https://wasi.dev/>
- Wikipedia, "Capability-based security". <https://en.wikipedia.org/wiki/Capability-based_security>
