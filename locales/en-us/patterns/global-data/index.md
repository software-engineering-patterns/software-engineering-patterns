---
title: Global Data
slug: global-data
category: code-smells
kind: code-smell
summary: Data that any code anywhere in the program can read and change, so you cannot tell who modified it, when, or why.
aliases:
  - Global Variables
  - Global State
tags:
  - coupling
  - state
  - refactoring
  - testability
related:
  - encapsulate-variable
  - mutable-data
  - singleton
  - dependency-injection
  - thread-local-storage
  - service-locator
  - replace-query-with-parameter
  - long-parameter-list
---

# Global Data

## Summary

Global Data is state reachable from anywhere: a [global variable](https://en.wikipedia.org/wiki/Global_variable), a mutable module-level export, a class static field, or a [Singleton](../singleton/) that exposes writable fields. Any line of code can change it, and nothing in the language helps you find which line did. In *Refactoring*, Fowler and Beck describe global data as one of the most pungent smells, and the warnings are old: William Wulf and Mary Shaw published "Global Variable Considered Harmful" in 1973. Fowler's framing is about dose: a little global data does little harm, but the harm grows much faster than the amount.

## Symptoms

- Module-level `let` declarations, or exported objects whose properties are reassigned at runtime.
- Static mutable fields on classes, such as `static current: User`.
- A `config`, `context`, `state`, or `store` object imported everywhere and written to from several places.
- Functions whose results depend on something not in their parameter list. Reading the signature does not tell you what they need.
- Tests that pass alone but fail when run together or in a different order, because one test left the global in a changed state.
- Setup code in tests that resets a dozen globals in `beforeEach`.
- Concurrency bugs that appear only under load: two requests overwrite each other's "current" value.
- "Find all references" on one variable returns dozens of files across unrelated modules.

## Why it hurts

The core problem is that global data breaks the link between cause and effect. When a function receives a value as a parameter, you can follow the call stack to see where it came from. When it reads a global, the value might have been set by any code that ran earlier, in any module, on any path. Debugging becomes archaeology.

- **Hidden coupling.** Every reader and writer of a global is coupled to every other one, and the coupling is invisible in the signatures. You cannot reason about a module in isolation.
- **Order dependence.** Code works only if some other code ran first to initialize the global. Reorder startup, or call the function from a new entry point, and it breaks.
- **Concurrency hazards.** In multithreaded runtimes, unsynchronized globals cause [race conditions](https://en.wikipedia.org/wiki/Race_condition). Single-threaded JavaScript is not immune: an `await` yields control, and another request can change the global before the first one resumes.
- **Testing pain.** Tests share the global, so they leak into each other. Running tests in parallel becomes impossible or flaky, and every test must remember to reset state it did not obviously touch.
- **Resistance to change.** Because anyone can depend on a global, removing or reshaping it means auditing the whole codebase.

Constants are different. A global that never changes after startup, such as a frozen configuration object or a lookup table, carries much less risk, which is why the [Mutable Data](../mutable-data/) smell is the other half of this story. Global and mutable together is the dangerous combination.

## Causes

- **Convenience.** A value many functions need, such as the current user, tenant, locale, or database connection, is easier to stash globally than to pass around.
- **Escaping long parameter lists.** Developers tired of threading the same five values through every layer put them somewhere global instead. This trades one smell, [Long Parameter List](../long-parameter-list/), for a worse one.
- **Singletons used as service registries.** The [Singleton](../singleton/) pattern guarantees one instance; in practice it often becomes a global access point with mutable state.
- **Framework and language defaults.** Module systems make top-level state trivially easy to create. Some older frameworks encouraged static "current context" objects.
- **Code that grew from scripts.** A short script with a few top-level variables becomes a service, and the variables stay.

## Example

A multitenant invoicing service stores the current tenant in a module-level variable. A middleware sets it at the start of each request, and repositories read it to scope their queries.

```typescript
// tenant.ts
export let currentTenantId: string | null = null;

export function setCurrentTenant(tenantId: string): void {
  currentTenantId = tenantId;
}

// invoice-repository.ts
import { currentTenantId } from "./tenant";

export async function listOpenInvoices(db: Db): Promise<Invoice[]> {
  return db.query<Invoice>(
    "SELECT * FROM invoices WHERE tenant_id = $1 AND status = 'open'",
    [currentTenantId],
  );
}

// handler.ts
export async function handleListInvoices(request: Request, db: Db): Promise<Response> {
  setCurrentTenant(request.headers.get("x-tenant-id") ?? "");
  await auditLog.record("invoices.list", request); // awaits network I/O
  const invoices = await listOpenInvoices(db);
  return Response.json(invoices);
}
```

Under light traffic this works. Under real traffic, it leaks data between customers. Request A sets the tenant to `acme` and awaits the audit log write. While it waits, request B arrives and sets the tenant to `globex`. Request A resumes and lists Globex's invoices. Node.js runs JavaScript on one thread, but every `await` is a point where other requests run, so a module-level "current" value is shared by every in-flight request.

The safest fix is to make the dependency explicit: the repository takes the tenant as a parameter, so its signature says what it needs and no request can see another's value. This is [Replace Query with Parameter](../replace-query-with-parameter/) applied to a global read.

```typescript
// invoice-repository.ts
export type TenantId = string & { readonly __brand: "TenantId" };

export class InvoiceRepository {
  constructor(private readonly db: Db) {}

  listOpen(tenantId: TenantId): Promise<Invoice[]> {
    return this.db.query<Invoice>(
      "SELECT * FROM invoices WHERE tenant_id = $1 AND status = 'open'",
      [tenantId],
    );
  }
}

// handler.ts
export function makeListInvoicesHandler(invoices: InvoiceRepository, audit: AuditLog) {
  return async (request: Request): Promise<Response> => {
    const tenantId = parseTenantId(request.headers.get("x-tenant-id"));
    if (!tenantId) return new Response("Missing tenant", { status: 400 });

    await audit.record("invoices.list", tenantId);
    return Response.json(await invoices.listOpen(tenantId));
  };
}

function parseTenantId(raw: string | null): TenantId | null {
  return raw && /^[a-z0-9-]{3,40}$/.test(raw) ? (raw as TenantId) : null;
}
```

The database connection, which used to be passed around loosely, now arrives through the constructor, which is [Dependency Injection](../dependency-injection/) in its simplest form. Tests construct an `InvoiceRepository` with a fake `Db` and need no global setup.

Some context really is cross-cutting: a request ID that every log line should carry, or a trace context. For those, Node.js offers `AsyncLocalStorage`, which keeps a separate value per asynchronous call chain. Wrap it so that the rest of the code sees a read-only accessor, not a variable, which is the [Encapsulate Variable](../encapsulate-variable/) refactoring.

```typescript
import { AsyncLocalStorage } from "node:async_hooks";

interface RequestContext {
  readonly requestId: string;
  readonly tenantId: TenantId;
}

const storage = new AsyncLocalStorage<RequestContext>();

export function runInRequestContext<T>(context: RequestContext, work: () => Promise<T>): Promise<T> {
  return storage.run(context, work);
}

export function currentRequestId(): string {
  return storage.getStore()?.requestId ?? "no-request";
}
```

This is the [Thread-Local Storage](../thread-local-storage/) pattern adapted to asynchronous code. It is still ambient state, so keep it for diagnostics. Business logic such as tenant scoping should keep taking the tenant as a parameter, where a reader and a type checker can see it.

## Refactorings that help

- [Encapsulate Variable](../encapsulate-variable/): Fowler's first move for global data. Replace direct access with functions, so you can find every reader and writer, add validation, make writes impossible, or log them while you work out who depends on what.
- [Replace Query with Parameter](../replace-query-with-parameter/): turn a function's hidden read of a global into an explicit parameter.
- [Move Function](../move-function/) and [Move Field](../move-field/): move the data and the code that uses it into one module or class, so the scope shrinks from global to local.
- [Combine Functions into Class](../combine-functions-into-class/): group functions that share a global into a class that owns the data as a private field.
- [Remove Setting Method](../remove-setting-method/): if the value only needs to be set once at startup, remove the ability to change it afterward.

## When to use

Tolerating global data is reasonable when:

- It is truly constant after startup: frozen configuration loaded once, a lookup table, a compiled regular expression. Make that explicit with `as const`, `readonly`, or `Object.freeze`.
- It is a process-wide resource that genuinely has one instance and no mutable state visible to callers, such as a logger or a metrics registry, and tests can substitute it.
- It is a small, short-lived script or command-line tool where the entire program fits in your head.
- A platform convention requires it, such as environment variables, which are global by nature. Read them once at the edge and pass the values inward.
- It is a deliberate, encapsulated per-request context ([Thread-Local Storage](../thread-local-storage/) or its asynchronous equivalent) used for cross-cutting concerns like tracing.

## When to not use

Remove or encapsulate the global when:

- It is mutable and written from more than one place.
- It holds per-request, per-user, or per-tenant values in a server that handles concurrent requests.
- Tests interfere with each other through it, or cannot run in parallel because of it.
- Correctness depends on initialization order.
- It is a security boundary, such as the current user, tenant, or permission set.
- You cannot say, without searching, which modules write to it.

## Related patterns

- [Mutable Data](../mutable-data/): global data that never changes is mostly harmless; the danger comes from combining global scope with mutation.
- [Singleton](../singleton/): a pattern that frequently becomes global data with a class around it.
- [Service Locator](../service-locator/) and [Registry](../registry/): global lookup points for services; they carry the same hidden-dependency cost in milder form.
- [Dependency Injection](../dependency-injection/): the usual alternative, passing collaborators in explicitly.
- [Thread-Local Storage](../thread-local-storage/): scoped ambient state, a controlled replacement for globals that must be per thread or per request.
- [Long Parameter List](../long-parameter-list/): the smell people often trade global data for; a parameter object or a class resolves both.
- [Encapsulate Variable](../encapsulate-variable/): the first step in taming any widely used data.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018, chapter 3, "Bad Smells in Code" (written with Kent Beck). <https://martinfowler.com/books/refactoring.html>
- W. Wulf and Mary Shaw, "Global Variable Considered Harmful", *ACM SIGPLAN Notices*, 1973.
- Martin Fowler, "Inversion of Control Containers and the Dependency Injection pattern", martinfowler.com, 2004. <https://martinfowler.com/articles/injection.html>
- Michael Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Covers breaking dependencies on global and static state to get code under test.
- Steve McConnell, *Code Complete*, 2nd edition, Microsoft Press, 2004.
- Node.js documentation, "Asynchronous context tracking" (`AsyncLocalStorage`). <https://nodejs.org/api/async_context.html>
- Martin Fowler, online catalog of refactorings. <https://refactoring.com/catalog/>
- Wikipedia, "Global variable". <https://en.wikipedia.org/wiki/Global_variable>
- Wikipedia, "Code smell". <https://en.wikipedia.org/wiki/Code_smell>
