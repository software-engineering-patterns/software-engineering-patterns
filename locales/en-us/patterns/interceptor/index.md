---
title: Interceptor
slug: interceptor
category: object-oriented-design
kind: pattern
summary: Let a framework call out to registered extensions at well-defined points in its processing, passing them a context object, so new services can be added without changing the framework.
aliases: []
tags:
  - posa
  - frameworks
  - extensibility
  - cross-cutting-concerns
related:
  - chain-of-responsibility
  - decorator
  - request-pipeline
  - proxy
  - observer
  - plugin
  - microkernel-architecture
  - open-closed-principle
---

# Interceptor

## Summary

An interceptor is a piece of code that a framework calls automatically when a certain event happens inside it: a request arrives, a message is about to be sent, a call has returned. The framework defines the interception points and the interface, hands each registered interceptor a context object describing the event, and lets it observe or change what happens next. Authentication, auditing, metrics, and tracing get added to the framework without anyone editing the framework's code.

## Intent

Allow services to be added to a framework transparently and triggered automatically when certain events occur, by defining interception points, an interceptor interface, and a dispatcher that invokes registered interceptors with a context object. This is the intent given in *Pattern-Oriented Software Architecture, Volume 2* (POSA2), in slightly shorter words.

## Problem

Suppose you maintain the internal command bus that every service in an order-management platform uses. Teams send commands such as `PlaceOrder`, `CancelOrder`, and `IssueRefund`, and your bus routes each one to its handler. It works, and teams like it.

Then the requests start. The security team wants every command checked against the caller's permissions. Finance wants an audit record of every refund, including who issued it and whether it succeeded. The platform team wants latency histograms per command type. The observability team wants a trace span around each handler. One product team wants to reject commands during a maintenance window.

You could add each of these to the bus's `dispatch` method. Within a quarter, `dispatch` is 300 lines of conditionals, every release of the bus carries five teams' concerns, and the product team that wanted a maintenance switch has to wait for your release train. Worse, the next request is one you cannot predict, and the only way to satisfy it is to change the framework again.

The bus's own job is routing. These are [cross-cutting concerns](https://en.wikipedia.org/wiki/Cross-cutting_concern): they apply to every command, yet belong to none. What the teams actually need is a sanctioned way to hook into the bus at specific moments, see what is happening, and occasionally change it, without forking or editing it.

## Context and forces

- **Frameworks outlive their requirements.** A framework is reused by many applications whose needs its authors cannot foresee.
- **The core should stay small and stable.** Every concern added to the core is a concern every user pays for and every release must carry.
- **Extensions need real information.** An audit hook is useless if it cannot see the command, the caller, and the outcome.
- **Some extensions must be able to intervene.** Authorization must be able to stop a command; a tenant filter may need to rewrite it.
- **Extensions must not be able to break everything.** An interceptor with full access to the framework's internals can corrupt it; access has to be controlled.
- **Order matters.** Authorization should run before auditing records "attempted", and tracing should wrap everything.
- **Overhead matters.** Interception points sit on the hot path; when nobody is listening, they should cost almost nothing.

## Solution

Identify the events in the framework that extensions will care about, and turn each into an interception point. For each point, define an interceptor interface with a callback method, and a context object that exposes the event's data plus a controlled set of operations (read the command, replace the payload, veto the call). Provide a dispatcher at each point through which applications register and remove interceptors. When the framework reaches the point, it builds the context and asks the dispatcher to call every registered interceptor.

The participants are:

- **Concrete framework**: the reusable infrastructure (a command bus, an object request broker, an HTTP server) that runs the core flow.
- **Interception points**: well-defined moments in the flow, such as "before dispatch", "after dispatch", and "on error".
- **Interceptor**: the interface an extension implements, one callback per interception point it supports.
- **Concrete interceptors**: the services themselves: authorization, auditing, metrics.
- **Context object**: the information and operations available at an interception point. Giving interceptors a context, rather than the framework itself, is what keeps them from reaching into internals.
- **Dispatcher**: holds the registered interceptors for a point, orders them, and invokes them.
- **Application**: registers interceptors with the dispatchers, often at startup, sometimes at run time.

The key difference from a simple callback is design: the framework author decides in advance where extension is allowed, what an extension may see, and what it may change. That makes interception a planned extension mechanism rather than an afterthought, and it keeps the framework closed for modification while staying open for extension, which is the [Open-Closed Principle](../open-closed-principle/) applied to infrastructure.

## Structure

```mermaid
sequenceDiagram
    participant App as Application
    participant Bus as CommandBus (framework)
    participant D as Dispatcher
    participant Auth as AuthorizationInterceptor
    participant Audit as AuditInterceptor
    participant H as Handler
    App->>D: register(Auth), register(Audit)
    App->>Bus: send(IssueRefund)
    Bus->>D: beforeDispatch(context)
    D->>Auth: beforeDispatch(context)
    Auth-->>D: ok (or context.reject)
    D->>Audit: beforeDispatch(context)
    Bus->>H: handle(command)
    H-->>Bus: result
    Bus->>D: afterDispatch(context with result)
    D->>Audit: afterDispatch(context)
    Bus-->>App: result
```

The application registers interceptors once. On each command, the bus reaches its "before dispatch" interception point, builds a context, and hands it to the dispatcher, which calls each interceptor in order. Any interceptor may veto the command through the context. If none does, the bus calls the handler, then reaches the "after dispatch" point and repeats the process with the result attached. The handler never knows that interceptors exist.

## Example

The command bus below has three interception points and a dispatcher that orders interceptors by priority. Interceptors receive a context that exposes the command and caller, lets them attach attributes for later interceptors, and offers a single controlled way to stop processing.

```typescript
interface Command {
  readonly type: string;
  readonly payload: Record<string, unknown>;
}

interface Caller {
  userId: string;
  roles: readonly string[];
}

export class CommandRejectedError extends Error {
  constructor(public readonly commandType: string, public readonly reason: string) {
    super(`${commandType} rejected: ${reason}`);
    this.name = "CommandRejectedError";
  }
}

export class DispatchContext {
  readonly startedAt = performance.now();
  readonly attributes = new Map<string, unknown>();
  result?: unknown;
  error?: unknown;

  constructor(readonly command: Command, readonly caller: Caller) {}

  reject(reason: string): never {
    throw new CommandRejectedError(this.command.type, reason);
  }
}

export interface CommandInterceptor {
  readonly name: string;
  readonly priority?: number; // lower runs first
  beforeDispatch?(context: DispatchContext): void | Promise<void>;
  afterDispatch?(context: DispatchContext): void | Promise<void>;
  onError?(context: DispatchContext): void | Promise<void>;
}

type InterceptionPoint = "beforeDispatch" | "afterDispatch" | "onError";

class InterceptorDispatcher {
  private interceptors: CommandInterceptor[] = [];

  register(interceptor: CommandInterceptor): () => void {
    this.interceptors = [...this.interceptors, interceptor].sort(
      (a, b) => (a.priority ?? 100) - (b.priority ?? 100),
    );
    return () => {
      this.interceptors = this.interceptors.filter((i) => i !== interceptor);
    };
  }

  async fire(point: InterceptionPoint, context: DispatchContext): Promise<void> {
    // "after" and "error" run in reverse order so outer interceptors see the final outcome.
    const ordered = point === "beforeDispatch" ? this.interceptors : this.interceptors.toReversed();
    for (const interceptor of ordered) {
      await interceptor[point]?.(context);
    }
  }
}

type Handler = (command: Command, caller: Caller) => Promise<unknown>;

export class CommandBus {
  private readonly handlers = new Map<string, Handler>();
  readonly interceptors = new InterceptorDispatcher();

  handle(type: string, handler: Handler): void {
    this.handlers.set(type, handler);
  }

  async send<T = unknown>(command: Command, caller: Caller): Promise<T> {
    const handler = this.handlers.get(command.type);
    if (!handler) throw new Error(`No handler for ${command.type}`);

    const context = new DispatchContext(command, caller);
    try {
      await this.interceptors.fire("beforeDispatch", context);
      context.result = await handler(command, caller);
      await this.interceptors.fire("afterDispatch", context);
      return context.result as T;
    } catch (error) {
      context.error = error;
      await this.interceptors.fire("onError", context);
      throw error;
    }
  }
}
```

Now the concrete interceptors. Each is a small object focused on one concern, and none of them touches the bus's internals:

```typescript
const permissions: Record<string, string> = {
  IssueRefund: "finance",
  CancelOrder: "support",
};

const authorization: CommandInterceptor = {
  name: "authorization",
  priority: 10,
  beforeDispatch(context) {
    const required = permissions[context.command.type];
    if (required && !context.caller.roles.includes(required)) {
      context.reject(`caller lacks role "${required}"`);
    }
  },
};

const audit = (log: AuditLog): CommandInterceptor => ({
  name: "audit",
  priority: 20,
  async afterDispatch(context) {
    await log.append({ type: context.command.type, userId: context.caller.userId, outcome: "succeeded" });
  },
  async onError(context) {
    const outcome = context.error instanceof CommandRejectedError ? "rejected" : "failed";
    await log.append({ type: context.command.type, userId: context.caller.userId, outcome });
  },
});

const metrics = (histogram: Histogram): CommandInterceptor => ({
  name: "metrics",
  priority: 0,
  afterDispatch: (context) => histogram.observe(context.command.type, performance.now() - context.startedAt),
  onError: (context) => histogram.observe(`${context.command.type}:error`, performance.now() - context.startedAt),
});

interface AuditLog { append(entry: { type: string; userId: string; outcome: string }): Promise<void> }
interface Histogram { observe(label: string, ms: number): void }
declare const auditLog: AuditLog;
declare const commandLatency: Histogram;

// Application wiring
const bus = new CommandBus();
bus.handle("IssueRefund", async (command) => ({ refundId: `rf_${command.payload.orderId}` }));

bus.interceptors.register(metrics(commandLatency));
bus.interceptors.register(authorization);
bus.interceptors.register(audit(auditLog));

// A maintenance window can be switched on and off at run time.
const stopMaintenance = bus.interceptors.register({
  name: "maintenance",
  priority: 5,
  beforeDispatch: (context) => context.reject("platform is in a maintenance window"),
});
stopMaintenance();

const refund = await bus.send<{ refundId: string }>(
  { type: "IssueRefund", payload: { orderId: "ord_1042", amountCents: 2_500 } },
  { userId: "u_17", roles: ["finance"] },
);
console.log(refund.refundId); // rf_ord_1042
```

The bus knows nothing about roles, audit logs, or histograms. Adding a tracing interceptor next month is a new object and one `register` call. The context object is the gatekeeper: interceptors can read the command, record attributes, and reject, but they cannot swap handlers or clear the registry.

## When to use

- You are building a framework, middleware, or platform used by many applications whose cross-cutting needs you cannot predict.
- Several independent concerns (security, auditing, metrics, tracing, tenancy) need to observe or influence the same core flow.
- Extensions must be added, removed, or reordered without recompiling or redeploying the framework, sometimes at run time.
- You want to control precisely what extensions can see and do, rather than letting them subclass or patch the core.
- You already have a natural event structure (request in, response out, error) that maps to a handful of interception points.

## When to not use

- You are writing application code with one flow and one or two concerns. Call the functions directly.
- You need to wrap a single object, not a framework. A [Decorator](../decorator/) or [Proxy](../proxy/) is simpler and does not need registration, priorities, or a context type.
- Each step should decide whether to pass control to the next and may short-circuit freely. That is a [Chain of Responsibility](../chain-of-responsibility/) or a middleware [Request Pipeline](../request-pipeline/), where each element calls `next()` explicitly.
- Listeners only need to be told that something happened and must never influence it. Plain [Observer](../observer/) notifications are enough.
- The interception points would be so fine-grained (every method call) that you really want aspect-oriented programming or a language-level proxy, with all the debuggability costs that implies.

## Trade-offs

| Pros | Cons |
| --- | --- |
| New services are added without changing the framework | Control flow becomes implicit; reading the bus does not tell you what runs |
| Concerns are separated into small, independently testable objects | Interceptor ordering is a source of subtle bugs |
| Interceptors can be registered and removed at run time | Every interception point adds overhead, even when it is rarely used |
| The context object limits what extensions may touch | Designing the right points and context up front is hard; too few is useless, too many is a maintenance burden |
| Frameworks gain a stable, documented extension surface | A misbehaving interceptor (slow, throwing, mutating) degrades every request |

The central tension is between openness and control. Every interception point and every field on the context is a promise to extension authors, and promises are hard to take back. Too few points and people fork your framework; too many and you can never refactor it. Start from the concerns people actually ask for, expose the narrowest context that serves them, and add points only when a real interceptor needs one.

## Implementation notes

- **Define ordering explicitly.** Use priorities or named phases rather than registration order. Run "after" callbacks in reverse so that the first interceptor in wraps all the others, as the example does.
- **Decide how errors propagate.** Should a failing audit interceptor fail the command? Usually not; wrap non-critical interceptors so their errors are logged and swallowed, and let only gatekeepers like authorization throw.
- **Keep contexts narrow.** Expose data and a few operations, not the framework instance. A context that exposes everything turns the pattern into monkey patching.
- **Make the empty case cheap.** Skip building contexts or iterating when no interceptor is registered for a point.
- **Consider one interface or many.** POSA2 discusses both a single interceptor interface with many callbacks and one interface per interception point. Optional methods in TypeScript make the single-interface form convenient.
- **Avoid reentrancy surprises.** An interceptor that sends another command through the same bus can trigger itself recursively; detect or forbid this.
- **Test interceptors alone.** Each concrete interceptor can be tested by constructing a context by hand; test the framework once with a recording interceptor that asserts the points fire in order.

## Known uses

- CORBA Portable Interceptors, which let ORBs (object request brokers) invoke request interceptors on the client and server sides; POSA2 draws heavily on this lineage.
- Jakarta EE (formerly Java EE) Interceptors, applied to managed beans with `@AroundInvoke` and related annotations.
- gRPC interceptors for unary and streaming calls, on both client and server, in most language implementations.
- Axios request and response interceptors in JavaScript HTTP clients.
- Spring MVC's `HandlerInterceptor`, with `preHandle`, `postHandle`, and `afterCompletion` callbacks.
- Apache CXF and many enterprise service buses build their whole processing chain from interceptors organized into phases.

## Related patterns

- [Chain of Responsibility](../chain-of-responsibility/): each handler explicitly passes control onward; interceptors are called by a dispatcher at fixed points and do not drive the flow themselves.
- [Request Pipeline](../request-pipeline/): middleware that wraps a request with `next()` calls; many frameworks call their middleware "interceptors", and the two blur in practice.
- [Decorator](../decorator/): wraps one object to add behavior; Interceptor adds behavior to a framework's events, for every request it handles.
- [Proxy](../proxy/): a surrogate that can intercept calls to one object; dynamic proxies are a common way to implement interception points.
- [Observer](../observer/): notification without influence; an interceptor may also veto or modify.
- [Plugin](../plugin/) and [Microkernel Architecture](../microkernel-architecture/): broader extensibility approaches in which interceptors are often the hook mechanism.
- [Open-Closed Principle](../open-closed-principle/): the principle that interception points put into practice for frameworks.

## References and further reading

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. The original Interceptor pattern description. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Frank Buschmann, Kevlin Henney, and Douglas C. Schmidt, *Pattern-Oriented Software Architecture, Volume 4: A Pattern Language for Distributed Computing*, Wiley, 2007. Places Interceptor within a larger pattern language for middleware.
- Jakarta EE, "Jakarta Interceptors" specification. <https://jakarta.ee/specifications/interceptors/>
- gRPC documentation, "Interceptors". <https://grpc.io/docs/guides/interceptors/>
- Axios documentation, "Interceptors". <https://axios-http.com/docs/interceptors>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. For Chain of Responsibility, Decorator, and Proxy, the patterns Interceptor is most often compared with.
- Wikipedia, "Interceptor pattern". <https://en.wikipedia.org/wiki/Interceptor_pattern>
