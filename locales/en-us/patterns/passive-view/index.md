---
title: Passive View
slug: passive-view
category: user-interface
kind: pattern
summary: Make the view a set of widgets with no logic at all, and let a presenter read input from it and write every value and state into it, so the whole screen's behavior can be tested without the view.
aliases: []
tags:
  - user-interface
  - presentation
  - testability
  - test-doubles
related:
  - model-view-presenter
  - presentation-model
  - model-view-viewmodel
  - humble-object
  - test-double
  - model-view-controller
---

# Passive View

## Summary

Passive View is the strictest form of [Model-View-Presenter](../model-view-presenter/). The view contains no logic and does not know the model; it only exposes simple getters and setters for its widgets and forwards user events. A presenter (sometimes called a controller) handles every event, reads values from the view, talks to the model, and writes every field, label, and enabled flag back into the view. Since the view is too simple to break, you can test the whole screen by replacing it with a fake.

## Intent

Maximize the testable surface of a user interface by moving every decision out of the view, including the synchronization between view and model, so that the only untested code is a layer of trivial assignments.

## Problem

Picture the refund screen in a customer support tool. An agent opens an order, sees the customer, the order total, and what has already been refunded. They type a refund amount and pick a reason. The screen shows how much will remain refundable. If the amount exceeds 200 dollars or the reason is "Goodwill", a "Manager approval required" notice appears and the button label changes from "Refund" to "Request approval". An amount above the refundable balance shows an error and disables the button. Typing "12.5" is fine; typing "12.555" or "abc" is not.

This is a lot of behavior, and every bit of it has caused an incident at some point. Someone once refunded an order twice because the remaining balance did not refresh. With [Model-View-Presenter](../model-view-presenter/) in its Supervising Controller form, you might bind the order total and refunded amount directly from the view to the model, and only route complex behavior through the presenter. That leaves the "remaining balance" display, which is exactly what failed, in untested binding code. You need tests that can assert "after typing 50, the remaining label reads $30.00 and the button is enabled", without starting a browser or a desktop runtime.

## Context and forces

- **The view is the hardest thing to test.** Widget toolkits need a display, an event loop, or a browser, and tests against them are slow and brittle.
- **Synchronization bugs are real bugs.** "The label did not refresh" is a common category of user interface defect, and binding code is not exempt.
- **You want full control.** Some screens need precise ordering of updates, or need to work on toolkits without data binding.
- **Indirection costs.** Every visible element needs a setter, and every input needs a getter or an event, which means more code than binding would.
- **Simplicity of the view is the whole bet.** If the view grows any logic, it becomes untested logic again.

## Solution

Reduce the view to a [Humble Object](../humble-object/): something so simple you can trust it without tests. Put everything else in a presenter.

The participants are:

- **Model**: domain objects and services (orders, the refund policy, the payments API).
- **View**: the widgets. It implements a view interface made only of primitive operations: set this text, set this flag, read this input, and "tell the presenter when the user does X". It has no conditionals and no reference to the model.
- **View interface**: the contract the presenter programs against. Tests implement it with a [Test Double](../test-double/) that records state.
- **Presenter**: handles every user event, reads input from the view, validates and parses it, calls the model, computes every display value, and writes each one into the view.

The difference from the general MVP pattern is a matter of degree with a sharp consequence. In Supervising Controller, the view may bind simple values to the model itself and the presenter only steps in for complex logic. In Passive View, the view never sees the model, so there is no binding to test and no path from model to screen that bypasses the presenter. The difference from [Presentation Model](../presentation-model/) is direction: there, the view pulls state from a model of the screen; here, the presenter pushes state into the view.

Martin Fowler named Passive View in 2006, when he split MVP into Passive View and Supervising Controller. The idea is older: Michael Feathers' 2002 article "The Humble Dialog Box" described making dialogs "humble" so that their logic could be tested, and the word later gave its name to the more general Humble Object pattern.

## Structure

```mermaid
sequenceDiagram
    actor Agent
    participant View
    participant Presenter
    participant Model
    Agent->>View: types "50"
    View->>Presenter: amountChanged()
    Presenter->>View: getAmountText()
    View-->>Presenter: "50"
    Presenter->>Model: check refund policy
    Model-->>Presenter: allowed, no approval needed
    Presenter->>View: setRemainingText("$30.00")
    Presenter->>View: setAmountError(null)
    Presenter->>View: setSubmitEnabled(true)
```

Every arrow that reaches the view is a primitive setter, and every arrow from the view is a bare notification or a getter. The presenter does all the thinking. In a test, the view lifeline is a fake object, and the assertions check the values it received.

## Example

The view interface is deliberately low-level. It speaks in widgets, not in domain terms, because the view must not interpret anything.

```typescript
export type RefundReason = "damaged" | "late" | "wrong-item" | "goodwill";

export interface RefundView {
  // Inputs
  getAmountText(): string;
  getReason(): RefundReason | "";
  // Outputs
  setCustomerText(text: string): void;
  setOrderTotalText(text: string): void;
  setRemainingText(text: string): void;
  setAmountError(text: string | null): void;
  setApprovalNoticeVisible(visible: boolean): void;
  setSubmitLabel(text: string): void;
  setSubmitEnabled(enabled: boolean): void;
  setBusy(busy: boolean): void;
  showResult(text: string): void;
  // Event wiring
  onAmountChanged(handler: () => void): void;
  onReasonChanged(handler: () => void): void;
  onSubmit(handler: () => void): void;
}
```

The presenter owns parsing, policy checks, formatting, and every enable or visible flag.

```typescript
export interface Order { id: string; customerName: string; totalCents: number; refundedCents: number }

export interface RefundService {
  refund(orderId: string, amountCents: number, reason: RefundReason): Promise<{ reference: string }>;
  requestApproval(orderId: string, amountCents: number, reason: RefundReason): Promise<{ ticket: string }>;
}

const APPROVAL_THRESHOLD_CENTS = 200_00;
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const fmt = (cents: number) => money.format(cents / 100);

function parseAmount(text: string): number | null {
  const match = /^\s*\$?(\d{1,7})(?:\.(\d{1,2}))?\s*$/.exec(text);
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "0").padEnd(2, "0"));
}

export class RefundPresenter {
  private busy = false;

  constructor(private readonly view: RefundView, private order: Order, private readonly service: RefundService) {
    view.onAmountChanged(() => this.refresh());
    view.onReasonChanged(() => this.refresh());
    view.onSubmit(() => void this.submit());
    view.setCustomerText(order.customerName);
    view.setOrderTotalText(`${fmt(order.totalCents)} (refunded so far: ${fmt(order.refundedCents)})`);
    this.refresh();
  }

  private get refundableCents(): number {
    return this.order.totalCents - this.order.refundedCents;
  }

  private evaluate(): { amount: number | null; error: string | null; needsApproval: boolean } {
    const text = this.view.getAmountText();
    if (text.trim() === "") return { amount: null, error: null, needsApproval: false };
    const amount = parseAmount(text);
    if (amount === null) return { amount: null, error: "Enter an amount like 12.50.", needsApproval: false };
    if (amount === 0) return { amount: null, error: "The amount must be more than zero.", needsApproval: false };
    if (amount > this.refundableCents) return { amount: null, error: `At most ${fmt(this.refundableCents)} can be refunded.`, needsApproval: false };
    const needsApproval = amount > APPROVAL_THRESHOLD_CENTS || this.view.getReason() === "goodwill";
    return { amount, error: null, needsApproval };
  }

  private refresh(): void {
    const { amount, error, needsApproval } = this.evaluate();
    this.view.setAmountError(error);
    this.view.setRemainingText(fmt(this.refundableCents - (amount ?? 0)));
    this.view.setApprovalNoticeVisible(needsApproval);
    this.view.setSubmitLabel(needsApproval ? "Request approval" : "Refund");
    this.view.setSubmitEnabled(!this.busy && amount !== null && this.view.getReason() !== "");
    this.view.setBusy(this.busy);
  }

  private async submit(): Promise<void> {
    const { amount, needsApproval } = this.evaluate();
    const reason = this.view.getReason();
    if (this.busy || amount === null || reason === "") return;
    this.busy = true;
    this.refresh();
    try {
      if (needsApproval) {
        const { ticket } = await this.service.requestApproval(this.order.id, amount, reason);
        this.view.showResult(`Sent for approval (ticket ${ticket}).`);
      } else {
        const { reference } = await this.service.refund(this.order.id, amount, reason);
        this.order = { ...this.order, refundedCents: this.order.refundedCents + amount };
        this.view.setOrderTotalText(`${fmt(this.order.totalCents)} (refunded so far: ${fmt(this.order.refundedCents)})`);
        this.view.showResult(`Refunded ${fmt(amount)} (reference ${reference}).`);
      }
    } catch {
      this.view.showResult("The refund failed. Nothing was charged back; try again.");
    } finally {
      this.busy = false;
      this.refresh();
    }
  }
}
```

The real view is nothing but assignments and event forwarding. There is not a single `if` that makes a business decision.

```typescript
export class DomRefundView implements RefundView {
  constructor(private readonly root: HTMLElement) {}
  private q<T extends HTMLElement>(selector: string): T { return this.root.querySelector<T>(selector)!; }

  getAmountText() { return this.q<HTMLInputElement>("#amount").value; }
  getReason() { return this.q<HTMLSelectElement>("#reason").value as RefundReason | ""; }
  setCustomerText(text: string) { this.q("#customer").textContent = text; }
  setOrderTotalText(text: string) { this.q("#order-total").textContent = text; }
  setRemainingText(text: string) { this.q("#remaining").textContent = text; }
  setAmountError(text: string | null) { this.q("#amount-error").textContent = text ?? ""; }
  setApprovalNoticeVisible(visible: boolean) { this.q("#approval-notice").hidden = !visible; }
  setSubmitLabel(text: string) { this.q("#submit").textContent = text; }
  setSubmitEnabled(enabled: boolean) { this.q<HTMLButtonElement>("#submit").disabled = !enabled; }
  setBusy(busy: boolean) { this.root.toggleAttribute("aria-busy", busy); }
  showResult(text: string) { this.q("#result").textContent = text; }
  onAmountChanged(handler: () => void) { this.q("#amount").addEventListener("input", handler); }
  onReasonChanged(handler: () => void) { this.q("#reason").addEventListener("change", handler); }
  onSubmit(handler: () => void) { this.q("#submit").addEventListener("click", handler); }
}

declare const refundService: RefundService;

new RefundPresenter(
  new DomRefundView(document.getElementById("refund")!),
  { id: "ORD-104233", customerName: "Priya Natarajan", totalCents: 80_00, refundedCents: 0 },
  refundService,
);
```

The fake view holds state in fields and lets the test "type". The test checks exactly what the agent would see.

```typescript
class FakeRefundView implements RefundView {
  amountText = ""; reason: RefundReason | "" = "";
  remaining = ""; amountError: string | null = null; approvalVisible = false;
  submitLabel = ""; submitEnabled = false; result = "";
  private handlers: Record<"amount" | "reason" | "submit", () => void> = { amount: () => {}, reason: () => {}, submit: () => {} };

  getAmountText() { return this.amountText; }
  getReason() { return this.reason; }
  setCustomerText() {}
  setOrderTotalText() {}
  setRemainingText(text: string) { this.remaining = text; }
  setAmountError(text: string | null) { this.amountError = text; }
  setApprovalNoticeVisible(visible: boolean) { this.approvalVisible = visible; }
  setSubmitLabel(text: string) { this.submitLabel = text; }
  setSubmitEnabled(enabled: boolean) { this.submitEnabled = enabled; }
  setBusy() {}
  showResult(text: string) { this.result = text; }
  onAmountChanged(h: () => void) { this.handlers.amount = h; }
  onReasonChanged(h: () => void) { this.handlers.reason = h; }
  onSubmit(h: () => void) { this.handlers.submit = h; }

  type(amount: string) { this.amountText = amount; this.handlers.amount(); }
  choose(reason: RefundReason) { this.reason = reason; this.handlers.reason(); }
}

const fake = new FakeRefundView();
new RefundPresenter(fake, { id: "ORD-1", customerName: "Test", totalCents: 80_00, refundedCents: 0 }, {
  refund: async () => ({ reference: "RF-9" }),
  requestApproval: async () => ({ ticket: "AP-3" }),
});
fake.type("50");
fake.choose("damaged");
console.assert(fake.remaining === "$30.00" && fake.submitEnabled && fake.submitLabel === "Refund");
fake.choose("goodwill");
console.assert(fake.approvalVisible && fake.submitLabel === "Request approval");
fake.type("95");
console.assert(fake.amountError === "At most $80.00 can be refunded." && !fake.submitEnabled);
```

## When to use

- The screen carries risk (money, medical data, permissions) and you want every visible value and state covered by fast tests.
- Your toolkit has no data binding, or its binding is unreliable or hard to test.
- You need precise control over the order and timing of widget updates.
- You want the view to be replaceable by a designer, or by a different toolkit, without touching any behavior.
- You are retrofitting tests onto a legacy form: extracting a Passive View presenter is a mechanical, low-risk refactoring.

## When to not use

- Your platform has good data binding; [Model-View-ViewModel](../model-view-viewmodel/) gives similar testability with far less glue code.
- The screen mostly displays data with little behavior. A setter per field is pure ceremony; a template rendered from a plain object, or Supervising Controller, is enough.
- You render declaratively from state (React, SwiftUI, Elm). Imperative setters fight the framework; use [Model-View-Update](../model-view-update/) or a view model instead.
- Very large or highly dynamic views (grids with thousands of cells, canvases). A setter-per-element interface becomes unwieldy and slow.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Nearly all screen behavior is unit-testable | Verbose: a setter for every output, a getter or event for every input |
| View is trivial, so untested code is minimal | Presenters can become large for complex screens |
| No hidden binding paths from model to screen | View interface is tied to the layout and changes with it |
| Works on any toolkit, including ones without binding | Fine-grained setter calls can cause redundant redraws |
| Precise control over update order | More code to maintain than Supervising Controller or MVVM |

The central tension is testability versus verbosity. Passive View buys the largest possible tested surface by refusing to let the view do anything, and pays for it in boilerplate: every label is a method on an interface, a method on the real view, and a method on the fake. Use it where defects are expensive, and accept Supervising Controller or MVVM where the screen is mostly display.

## Implementation notes

- **No conditionals in the view.** If you find yourself writing `if` in the view, move the decision to the presenter and pass the result as a flag or string.
- **Keep the presenter free of toolkit types.** It should compile and run in a test runner with no DOM or windowing library.
- **One refresh method.** Recomputing and pushing all derived state in one place, as `refresh` does above, prevents the "forgot to update the label in this branch" bug that Passive View is meant to eliminate.
- **State-based fakes beat call-recording mocks.** A fake view that stores the last value of each field makes tests read like what the user sees, and survives refactorings that reorder setter calls.
- **Reading from the view is fine.** The presenter may pull input values on demand (`getAmountText`) rather than caching them; it keeps the view as the single source of what the user typed.
- **Group setters when the interface grows.** For big screens, split the view interface by panel and give each panel its own presenter.

## Known uses

- Michael Feathers' Humble Dialog Box, the 2002 technique of extracting dialog logic into a testable "smart object" behind a humble view interface, which Passive View formalizes.
- Many Windows Forms, Swing, and pre-Jetpack Android applications used Passive View presenters to unit test screens on platforms with weak or no binding support. These are mostly in-house codebases, so treat this as a widespread practice rather than a named product.

## Related patterns

- [Model-View-Presenter](../model-view-presenter/): the family Passive View belongs to; Supervising Controller is the looser sibling that lets the view bind simple data itself.
- [Presentation Model](../presentation-model/): keeps the same logic outside the view but lets the view pull state instead of having it pushed.
- [Model-View-ViewModel](../model-view-viewmodel/): replaces hand-written setters with a binding engine.
- [Humble Object](../humble-object/): the general testing pattern; the passive view is the humble object.
- [Test Double](../test-double/): the fake view that makes presenter tests possible.
- [Model-View-Controller](../model-view-controller/): the ancestor in which views observe the model and keep presentation logic.

## References and further reading

- Martin Fowler, "Passive View", martinfowler.com, 2006. <https://martinfowler.com/eaaDev/PassiveScreen.html>
- Martin Fowler, "Supervising Controller", martinfowler.com, 2006. <https://martinfowler.com/eaaDev/SupervisingPresenter.html>
- Martin Fowler, "GUI Architectures", martinfowler.com, 2006. <https://martinfowler.com/eaaDev/uiArchs.html>
- Martin Fowler, "Retirement note for Model View Presenter Pattern", martinfowler.com, 2006. <https://martinfowler.com/eaaDev/ModelViewPresenter.html>
- Michael Feathers, "The Humble Dialog Box", Object Mentor, 2002.
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007, "Humble Object". <http://xunitpatterns.com/Humble%20Object.html>
- Martin Fowler, "Humble Object", martinfowler.com bliki. <https://martinfowler.com/bliki/HumbleObject.html>
- Mike Potel, "MVP: Model-View-Presenter, The Taligent Programming Model for C++ and Java", Taligent, Inc., 1996.
