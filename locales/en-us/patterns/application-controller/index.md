---
title: Application Controller
slug: application-controller
category: enterprise-application
kind: pattern
summary: Centralize screen navigation and application flow in one object that decides which domain logic to run and which view to show next, based on the request and the current state of the interaction.
aliases:
  - Flow Controller
tags:
  - web
  - presentation
  - navigation
  - workflow
  - poeaa
related:
  - front-controller
  - page-controller
  - state
  - finite-state-machine
  - command
  - model-view-controller
  - service-layer
  - template-view
---

# Application Controller

## Summary

An Application Controller is a presentation-layer object that owns the flow of an interaction: given what the user just did and where they are in a process, it decides which piece of domain logic to run and which screen to show next. Input controllers (a [Front Controller](../front-controller/) or [Page Controllers](../page-controller/)) handle the HTTP details and then ask the application controller "what now?". Navigation rules stop being scattered across handlers and templates and become one model you can read, test, and change.

## Also known as

Flow Controller. Frameworks often call the same thing a flow, a wizard, a conversation, or a process definition.

## Intent

Separate the logic that decides the order of screens and actions from the code that parses requests and from the code that renders views, so that complex or state-dependent navigation lives in one place.

## Problem

Consider a returns portal for an online retailer. A customer starts a return, picks the items, and gives a reason. If the reason is "damaged", they must upload photos before going on. Then they choose a refund or an exchange. An exchange leads to a screen for picking the replacement size or color; a refund for an order paid by gift card skips the payment-method screen; orders over a certain value need a confirmation screen with the return shipping label options. Customers can go back, and a support agent using the same flow on the phone can skip the photo step.

In the first version, each page handler contains its own "where next?" logic: the reason handler checks for "damaged" and redirects to photos, the photo handler redirects to the resolution page, the resolution handler checks the payment type, and so on. Templates contain "Back" links with hard-coded URLs. Now the business adds a rule: hazardous items (batteries, aerosols) cannot be shipped back and need a disposal confirmation instead. To implement it you touch five handlers and three templates, and you still are not sure every path through the flow is valid, because the flow exists nowhere as a whole. It is an emergent property of redirects.

## Context and forces

- **The order of screens depends on state.** Earlier answers, the user's role, and the domain objects involved all change what comes next.
- **Flow logic is neither HTTP nor domain logic.** It does not belong in request parsing, and the domain model should not know about screens.
- **Flows change often.** Product teams add steps, reorder them, and introduce branches; you want those changes to be local.
- **Visibility helps.** A flow you can print as a table or diagram is one you can review with the business and test exhaustively.
- **Indirection has a cost.** For linear or trivial navigation, an extra controller layer is pure overhead.
- **The same flow may have several front ends.** A web wizard and an agent console might share navigation rules while rendering differently.

## Solution

Introduce an application controller that holds two kinds of knowledge: which domain command to run in response to an event, and which view to present afterward. Input controllers translate a request into an event (for example "reason submitted") plus data, then delegate to the application controller. It consults its current state, runs the appropriate command, picks the next state, and returns the view to render. The input controller then renders that view.

The participants are:

- **Input controller**: a front controller or page controller that handles the request and response mechanics.
- **Application controller**: holds the flow definition and the current interaction state, and decides the next command and view.
- **Domain commands**: operations against the domain or [Service Layer](../service-layer/) (record a reason, attach photos, create an exchange). They follow the [Command](../command/) pattern.
- **Views**: what the user sees next, identified by name so that the controller does not depend on rendering technology.
- **Flow state**: where the user is in the interaction, stored in the session, a database, or a token.

Flows like this are naturally modeled as a [finite-state machine](https://en.wikipedia.org/wiki/Finite-state_machine): states are screens, events are user actions, and guards pick between branches. The flow definition can be ordinary code or metadata interpreted at run time, and a large application usually has several application controllers, one per use case, rather than one giant one.

How does this differ from its neighbors? A front controller answers "which handler receives this request?"; an application controller answers "given what just happened, what comes next?". The [State](../state/) pattern lets an object change its own behavior with its state; an application controller may use State or a state table internally, but its job is navigation at the presentation layer.

## Structure

```mermaid
flowchart LR
    U[Browser] --> IC[Input controller]
    IC -->|event + data| AC[Application controller]
    AC -->|lookup state + event| FD[(Flow definition)]
    AC -->|run| CMD[Domain command]
    CMD --> SVC[Service layer]
    AC -->|next view name| IC
    IC -->|render| V[View]
    V --> U
```

The input controller never decides navigation. It turns HTTP into an event and hands it over. The application controller looks up the transition for the current state and event, runs the guarded command, records the new state, and returns a view name with a model. The flow definition is data the controller interprets, so it can be listed, diagrammed, and tested without a browser.

## Example

The returns flow is defined as a table of states. Each state names its view and, for each event, an optional domain action plus an ordered list of guarded transitions. The controller is generic and knows nothing about returns.

```typescript
type ReturnState =
  | "selectItems" | "reason" | "photos" | "resolution"
  | "exchangeOptions" | "hazardousDisposal" | "confirm" | "done";

type ReturnEvent = "submit" | "back";

interface ReturnDraft {
  returnId: string;
  orderTotalCents: number;
  items: { sku: string; quantity: number; hazardous: boolean }[];
  reason?: "damaged" | "wrongSize" | "changedMind";
  resolution?: "refund" | "exchange";
  actorRole: "customer" | "agent";
}

interface Transition<S extends string, M> {
  to: S;
  when?: (model: M) => boolean; // first matching transition wins
}

interface EventHandler<S extends string, M> {
  action?: (model: M, input: unknown) => Promise<M>; // domain command
  next: Transition<S, M>[];
}

interface StateDef<S extends string, E extends string, M> {
  view: string;
  on: Partial<Record<E, EventHandler<S, M>>>;
}

type FlowDefinition<S extends string, E extends string, M> = Record<S, StateDef<S, E, M>>;

class ApplicationController<S extends string, E extends string, M> {
  constructor(private readonly flow: FlowDefinition<S, E, M>) {}

  async handle(current: S, event: E, model: M, input: unknown): Promise<{ state: S; view: string; model: M }> {
    const handler = this.flow[current].on[event];
    if (!handler) throw new Error(`Event "${event}" is not allowed in state "${current}"`);

    const updated = handler.action ? await handler.action(model, input) : model;
    const transition = handler.next.find((t) => t.when?.(updated) ?? true);
    if (!transition) throw new Error(`No transition from "${current}" on "${event}"`);

    return { state: transition.to, view: this.flow[transition.to].view, model: updated };
  }
}
```

The guards run after the action, so they see the answer the user just gave. The returns flow itself reads almost like the business description, and each action delegates to a service that does the real work.

```typescript
declare const returns: {
  recordItems(id: string, input: unknown): Promise<ReturnDraft>;
  recordReason(id: string, input: unknown): Promise<ReturnDraft>;
  attachPhotos(id: string, input: unknown): Promise<ReturnDraft>;
  recordResolution(id: string, input: unknown): Promise<ReturnDraft>;
  chooseReplacement(id: string, input: unknown): Promise<ReturnDraft>;
  acknowledgeDisposal(id: string, input: unknown): Promise<ReturnDraft>;
  submit(id: string): Promise<ReturnDraft>;
};

const hasHazardous = (m: ReturnDraft) => m.items.some((i) => i.hazardous);
const needsPhotos = (m: ReturnDraft) => m.reason === "damaged" && m.actorRole === "customer";
const wantsExchange = (m: ReturnDraft) => m.resolution === "exchange";

const returnsFlow: FlowDefinition<ReturnState, ReturnEvent, ReturnDraft> = {
  selectItems: {
    view: "returns/select-items",
    on: { submit: { action: (m, i) => returns.recordItems(m.returnId, i), next: [{ to: "reason" }] } },
  },
  reason: {
    view: "returns/reason",
    on: {
      submit: {
        action: (m, i) => returns.recordReason(m.returnId, i),
        next: [{ to: "photos", when: needsPhotos }, { to: "resolution" }],
      },
      back: { next: [{ to: "selectItems" }] },
    },
  },
  photos: {
    view: "returns/photos",
    on: {
      submit: { action: (m, i) => returns.attachPhotos(m.returnId, i), next: [{ to: "resolution" }] },
      back: { next: [{ to: "reason" }] },
    },
  },
  resolution: {
    view: "returns/resolution",
    on: {
      submit: {
        action: (m, i) => returns.recordResolution(m.returnId, i),
        next: [
          { to: "hazardousDisposal", when: hasHazardous },
          { to: "exchangeOptions", when: wantsExchange },
          { to: "confirm" },
        ],
      },
      back: { next: [{ to: "photos", when: needsPhotos }, { to: "reason" }] },
    },
  },
  hazardousDisposal: {
    view: "returns/hazardous-disposal",
    on: {
      submit: {
        action: (m, i) => returns.acknowledgeDisposal(m.returnId, i),
        next: [{ to: "exchangeOptions", when: wantsExchange }, { to: "confirm" }],
      },
      back: { next: [{ to: "resolution" }] },
    },
  },
  exchangeOptions: {
    view: "returns/exchange-options",
    on: {
      submit: { action: (m, i) => returns.chooseReplacement(m.returnId, i), next: [{ to: "confirm" }] },
      back: { next: [{ to: "resolution" }] },
    },
  },
  confirm: {
    view: "returns/confirm",
    on: {
      submit: { action: (m) => returns.submit(m.returnId), next: [{ to: "done" }] },
      back: { next: [{ to: "resolution" }] },
    },
  },
  done: { view: "returns/done", on: {} },
};

export const returnsController = new ApplicationController(returnsFlow);
```

The input controller, here a command registered with a front controller, only translates HTTP into an event and renders the result. Flow state lives in server-side storage keyed by return ID.

```typescript
declare const flowSessions: {
  load(returnId: string): Promise<{ state: ReturnState; model: ReturnDraft }>;
  save(returnId: string, state: ReturnState, model: ReturnDraft): Promise<void>;
};
declare function render(view: string, model: ReturnDraft): string;

async function postReturnStep(returnId: string, form: Record<string, unknown>): Promise<string> {
  const session = await flowSessions.load(returnId);
  const event: ReturnEvent = form.action === "back" ? "back" : "submit";
  const next = await returnsController.handle(session.state, event, session.model, form);
  await flowSessions.save(returnId, next.state, next.model);
  return render(next.view, next.model);
}
```

Adding the hazardous-item rule touched two transition lists and added one state. The handler and the existing templates did not change. Better still, you can write a test that walks every state and event in `returnsFlow` and asserts that `done` is reachable from `selectItems` along every combination of guards, and that no state is a dead end. Notice also that "back" from the resolution screen is a guarded transition too: an agent who skipped the photo step does not get sent back to it.

## When to use

- The next screen depends on domain state, earlier answers, or user role, and those rules are changing.
- The same multi-step process is reachable from several entry points or user interfaces (customer web, agent console, mobile).
- You need to support "back", "resume later", or deep links into the middle of a process without breaking invariants.
- You want navigation rules reviewable by non-developers, as a table or a generated diagram.
- Page handlers have grown redirect logic that duplicates conditions found in other handlers.

## When to not use

- Navigation is simple and mostly static, such as a list page linking to detail pages. Hyperlinks are already a perfectly good flow mechanism.
- Single-page applications where the client owns navigation; put the flow logic in the client router or a client-side state machine instead of a server-side controller.
- The "flow" is really a long-running business process involving several systems and days of elapsed time. That is a workflow or [Saga](../saga/) concern, not presentation navigation.
- As a substitute for domain logic. If guards start encoding pricing or eligibility rules, move those into the domain and let the guard ask the domain.
- When a [Front Controller](../front-controller/) alone suffices because each request maps to one action and one view with no branching.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Navigation logic is in one place and can be reviewed as a whole | Another layer between the request and the domain |
| Flows are testable without HTTP or rendering | Flow definitions in metadata can drift from code and lose type safety |
| Input controllers and views stay simple and reusable | Server-held flow state complicates scaling, back buttons, and multiple tabs |
| Several front ends can share the same flow rules | Generic flow engines tempt teams into building a programming language in configuration |
| Supports back, resume, and role-specific shortcuts cleanly | Overkill for linear or hyperlink-driven navigation |

The central tension is between explicit, centralized flow and the natural, decentralized navigation of the web. Hypertext already lets each page link to the next, and that is often enough. An application controller pays off when the links stop being static: when they depend on state and when getting them wrong has a cost. Keep the definition in typed code, keep guards as simple questions to the domain, and resist turning the controller into a general workflow engine.

## Implementation notes

- **Choose where flow state lives.** Server session storage is simple but breaks under multiple tabs; putting the state in the URL or a signed form field makes the flow survive restarts and tolerate the back button.
- **Validate the current state on every request.** A user can replay an old form. Reject events that are not valid from the stored state instead of trusting hidden fields.
- **Prefer typed code over XML or YAML.** Typed flow definitions catch missing views and misspelled states at compile time.
- **Generate a diagram.** Walking the definition to emit a Mermaid or Graphviz diagram keeps documentation honest.
- **Test exhaustively.** Flows are small graphs; a test can enumerate every state and event and assert reachability and termination.
- **Attach actions to events, not to states.** A state can be entered from several screens; running the action on the event that submitted the data keeps each action tied to the form that produced its input.

## Known uses

- Spring Web Flow defines multi-step web conversations as flows of states and transitions, separate from Spring MVC controllers.
- Struts 1 used an `ActionMapping` configuration with named forwards to decide which view followed each action, a lightweight form of application controller.
- JavaServer Faces navigation rules and its Faces Flows feature map action outcomes to the next view.
- XState and similar state-chart libraries are often used as client-side application controllers for wizards and checkout flows.

## Related patterns

- [Front Controller](../front-controller/): the single entry point that often delegates navigation decisions to an application controller.
- [Page Controller](../page-controller/): an alternative input controller that can also delegate to an application controller.
- [State](../state/): one way to implement state-dependent behavior inside the controller.
- [Finite-State Machine](../finite-state-machine/): the model most flow definitions follow.
- [Command](../command/): the shape of the domain actions the controller triggers.
- [Model-View-Controller](../model-view-controller/): the application controller refines the "controller" role into input handling and flow.
- [Service Layer](../service-layer/): where the commands should send their real work.
- [Template View](../template-view/): a common way to render the view the controller selects.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, chapter 14, "Web Presentation Patterns". <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Application Controller", PoEAA catalog. <https://martinfowler.com/eaaCatalog/applicationController.html>
- Deepak Alur, John Crupi, and Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, 2nd edition, Prentice Hall, 2003, which includes an Application Controller pattern for J2EE.
- Martin Fowler, "GUI Architectures", martinfowler.com, 2006. <https://martinfowler.com/eaaDev/uiArchs.html>
- Spring Web Flow project page. <https://spring.io/projects/spring-webflow>
- Stately, XState documentation. <https://stately.ai/docs>
- David Harel, "Statecharts: A Visual Formalism for Complex Systems", *Science of Computer Programming*, 8(3), 1987.
- Wikipedia, "Finite-state machine". <https://en.wikipedia.org/wiki/Finite-state_machine>
