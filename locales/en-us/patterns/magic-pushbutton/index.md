---
title: Magic Pushbutton
slug: magic-pushbutton
category: anti-patterns
kind: anti-pattern
summary: All of a screen's business logic runs inside a single button's click handler, so the user gets no help until they press it and the logic cannot be reused or tested without the user interface.
aliases:
  - Smart UI
  - Logic in the click handler
tags:
  - user-interface
  - separation-of-concerns
  - coupling
  - usability
  - testability
related:
  - model-view-presenter
  - model-view-controller
  - presentation-model
  - passive-view
  - service-layer
  - separation-of-concerns
  - god-object
  - optimistic-ui
---

# Magic Pushbutton

## Summary

A magic pushbutton is a user interface where the form is a passive grid of inputs and all the real work happens in one event handler attached to a "Save" or "Submit" button. Validation, calculation, persistence, and navigation are written inline in that handler, so the screen and the [business logic](https://en.wikipedia.org/wiki/Business_logic) touch at exactly one point in time: the click. The user fills in everything blind, and the code that decides whether their input is acceptable cannot run anywhere except inside that button.

## Also known as

The name comes from the Wikipedia article on the anti-pattern, which describes a system split into user interface and business logic that are coupled through a single point. Eric Evans describes the architectural version as the Smart UI in *Domain-Driven Design* (2003): putting all the business logic into the user interface, which he presents as a deliberate, limited choice that rules out a rich domain model. People also say "logic in the click handler", "code-behind soup", or "form-driven design".

## Symptoms

- **One handler, hundreds of lines.** `submitButton_Click`, `onSubmit`, or `handleSave` reads input fields, parses them, checks rules, computes totals, writes to storage, and shows messages, all in sequence.
- **Errors appear only after submit.** The user types for three minutes, clicks the button, and gets back "Postal code invalid" for a field they finished long ago. Nothing reacts while they type.
- **No guidance between fields.** A choice in an early field cannot narrow the options in a later one, because the rules that know about the relationship live in the submit handler and have not run yet.
- **Business rules read the screen.** Code that decides a discount refers to `document.querySelector("#qty").value` or `Edit1.Text` rather than to a typed value.
- **Duplicated logic across screens.** The same validation is copied into the "new order" button, the "edit order" button, and the bulk import button, with small differences that nobody intended.
- **Tests drive the browser.** The only way to check that a discount rule works is an end-to-end test that fills the form and clicks, because there is no function to call.
- **The handler is the most edited code in the module.** Every new field or rule lands in the same place, much like a [God Object](../god-object/) that happens to be a function.

## Causes

- **Tooling that rewards it.** Visual designers in the [rapid application development](https://en.wikipedia.org/wiki/Rapid_application_development) tradition (Visual Basic, Delphi, WinForms, early ASP.NET Web Forms) let you double-click a button and land in an empty handler. The path of least resistance is to start typing there, and the Wikipedia article's own example is a Delphi click handler that writes straight to the registry.
- **Thinking of the form as a paper document.** A [form](https://en.wikipedia.org/wiki/Form_(document)) on paper is filled out completely and then handed in. Copying that mental model to software produces a screen that only "does something" at the end.
- **Schedule pressure and low weight on user experience.** One handler looks simple. The complexity is hidden inside it, and the cost lands on users who have to retype data after a late rejection.
- **No place for logic to live.** If the project has no model, presenter, or [Service Layer](../service-layer/), the handler is the only home available.
- **Server-centric request handling.** Classic request and response web apps naturally validated on POST. Teams that moved to rich clients kept the same shape and added a JavaScript handler that does the POST's work in the browser.

## Consequences

- **Poor usability.** Users learn about mistakes late and far from where they made them, which violates the guidance in Jakob Nielsen's usability heuristics on error prevention and on helping users recognize and recover from errors. Novice and occasional users suffer most, because experts and the system's own developers rarely make the mistakes the form punishes.
- **Temporal coupling.** Everything in the user interface must happen before the click, and every rule must happen after it. You cannot run a rule early to help the user, or late to batch it, without restructuring the handler.
- **Low cohesion.** Unrelated features share the handler only because there is nowhere else to put them. A change to tax rules can break navigation.
- **Untestable rules.** Business rules are tangled with DOM access and network calls, so unit tests are impractical. Coverage of the important logic is thin even when end-to-end tests are numerous.
- **No reuse.** Another channel (a mobile app, a public API, a batch import) needs the same rules and gets a copy, which drifts.
- **Hard-to-change screens.** Redesigning the layout means editing the same code that computes prices, so visual changes carry business risk.

## Example

A small business app lets staff create a shipping quote. The form has a destination country, a weight, a declared value, and an insurance checkbox. Everything happens when the "Get quote and save" button is clicked.

```typescript
// quote-form.ts (browser, compiled with lib: ["dom", "es2022"])
const form = document.querySelector<HTMLFormElement>("#quote-form")!;
const saveButton = document.querySelector<HTMLButtonElement>("#save-quote")!;
const message = document.querySelector<HTMLParagraphElement>("#message")!;

saveButton.addEventListener("click", async (event) => {
  event.preventDefault();
  const country = (form.elements.namedItem("country") as HTMLSelectElement).value;
  const weightText = (form.elements.namedItem("weightKg") as HTMLInputElement).value;
  const valueText = (form.elements.namedItem("declaredValue") as HTMLInputElement).value;
  const insured = (form.elements.namedItem("insured") as HTMLInputElement).checked;

  // Validation, discovered only now
  const weight = Number(weightText);
  if (!country) { message.textContent = "Choose a destination."; return; }
  if (!Number.isFinite(weight) || weight <= 0) { message.textContent = "Weight must be positive."; return; }
  if (weight > 30 && country !== "US") { message.textContent = "International parcels are limited to 30 kg."; return; }
  const declared = Number(valueText);
  if (insured && (!Number.isFinite(declared) || declared <= 0)) {
    message.textContent = "Insured parcels need a declared value."; return;
  }

  // Pricing rules, inline
  let cents = country === "US" ? 899 : 2_499;
  cents += Math.ceil(weight) * (country === "US" ? 120 : 450);
  if (insured) cents += Math.max(300, Math.round(declared * 100 * 0.015));

  // Persistence and navigation
  const response = await fetch("/api/quotes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ country, weight, declared, insured, cents }),
  });
  if (!response.ok) { message.textContent = "Could not save the quote."; return; }
  const { id } = (await response.json()) as { id: string };
  window.location.assign(`/quotes/${id}`);
});
```

Look at what the user experiences. They choose Canada, type 35 kg, tick insurance, and only after clicking learn that the weight limit applies. They never see the price until it is saved. The pricing rule lives in the browser where anyone can edit the `cents` value before it is posted, and the back-office import tool has its own copy of the same rules, slightly different. To test "international parcels over 30 kg are rejected", you need a browser.

## Refactored solution

The fix is to [separate the concerns](https://en.wikipedia.org/wiki/Separation_of_concerns): give the rules a home that does not know about the screen, give the screen a thin layer that turns user events into calls on that home, and run the rules as early as they can be useful. Martin Fowler calls the general idea Separated Presentation; [Model-View-Presenter](../model-view-presenter/), [Presentation Model](../presentation-model/), and [Passive View](../passive-view/) are concrete ways to do it.

```typescript
// quote-rules.ts: pure, shared by the browser and the server.
export type Country = "US" | "CA" | "MX" | "GB";
export interface QuoteInput { country?: Country; weightKg?: number; declaredValue?: number; insured: boolean }
export type FieldErrors = Partial<Record<"country" | "weightKg" | "declaredValue", string>>;

export function validateQuote(input: QuoteInput): FieldErrors {
  const errors: FieldErrors = {};
  if (!input.country) errors.country = "Choose a destination.";
  if (input.weightKg !== undefined) {
    if (!(input.weightKg > 0)) errors.weightKg = "Weight must be positive.";
    else if (input.country && input.country !== "US" && input.weightKg > 30) {
      errors.weightKg = "International parcels are limited to 30 kg.";
    }
  }
  if (input.insured && !(input.declaredValue !== undefined && input.declaredValue > 0)) {
    errors.declaredValue = "Insured parcels need a declared value.";
  }
  return errors;
}

export function priceQuoteCents(input: Required<QuoteInput>): number {
  const domestic = input.country === "US";
  let cents = domestic ? 899 : 2_499;
  cents += Math.ceil(input.weightKg) * (domestic ? 120 : 450);
  if (input.insured) cents += Math.max(300, Math.round(input.declaredValue * 100 * 0.015));
  return cents;
}

// quote-presenter.ts: owns screen state, knows nothing about the DOM.
export interface QuoteView {
  showErrors(errors: FieldErrors): void;
  showPrice(cents: number | null): void;
  setSaveEnabled(enabled: boolean): void;
  goToQuote(id: string): void;
  showMessage(text: string): void;
}

export class QuotePresenter {
  private input: QuoteInput = { insured: false };

  constructor(
    private readonly view: QuoteView,
    private readonly saveQuote: (input: Required<QuoteInput>) => Promise<{ id: string }>,
  ) {}

  change(patch: Partial<QuoteInput>): void {
    this.input = { ...this.input, ...patch };
    const errors = validateQuote(this.input);
    this.view.showErrors(errors);
    const complete = this.completeInput();
    const ok = complete !== null && Object.keys(errors).length === 0;
    this.view.showPrice(ok ? priceQuoteCents(complete) : null);
    this.view.setSaveEnabled(ok);
  }

  async save(): Promise<void> {
    const complete = this.completeInput();
    if (!complete || Object.keys(validateQuote(complete)).length > 0) return;
    try {
      const { id } = await this.saveQuote(complete);
      this.view.goToQuote(id);
    } catch {
      this.view.showMessage("Could not save the quote. Your entries are kept; try again.");
    }
  }

  private completeInput(): Required<QuoteInput> | null {
    const { country, weightKg, insured } = this.input;
    if (!country || weightKg === undefined) return null;
    return { country, weightKg, insured, declaredValue: this.input.declaredValue ?? 0 };
  }
}

// quote-form.ts: the view only forwards events and renders.
const presenter = new QuotePresenter(domQuoteView(), async (input) => {
  const res = await fetch("/api/quotes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input), // the server recomputes the price with the same rules
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as { id: string };
});

const field = <T extends HTMLElement>(name: string) => document.querySelector<T>(`[name="${name}"]`)!;
field<HTMLSelectElement>("country").addEventListener("change", (e) =>
  presenter.change({ country: (e.target as HTMLSelectElement).value as Country }));
field<HTMLInputElement>("weightKg").addEventListener("input", (e) =>
  presenter.change({ weightKg: (e.target as HTMLInputElement).valueAsNumber }));
field<HTMLInputElement>("declaredValue").addEventListener("input", (e) =>
  presenter.change({ declaredValue: (e.target as HTMLInputElement).valueAsNumber }));
field<HTMLInputElement>("insured").addEventListener("change", (e) =>
  presenter.change({ insured: (e.target as HTMLInputElement).checked }));
document.querySelector("#save-quote")!.addEventListener("click", () => void presenter.save());

declare function domQuoteView(): QuoteView; // sets textContent, aria-invalid, disabled, location
```

Now the user sees the weight limit the moment they type 35 after choosing Canada, and the live price updates as they go. The rules are plain functions, so a unit test is one line: `validateQuote({ country: "CA", weightKg: 35, insured: false })`. The presenter is testable with a fake view and a fake save function, no browser needed. The server imports `priceQuoteCents` and recomputes the price instead of trusting the client, so the import tool and the API share one implementation.

A safe migration path for an existing screen:

1. **Extract the rules first.** Pull each validation and calculation out of the handler into pure functions that take typed values, using [Extract Function](../extract-function/). Keep the handler calling them, so behavior is unchanged.
2. **Move rules to where every channel can reach them.** Put them in a shared module or behind a [Service Layer](../service-layer/) on the server. The server must always re-validate: early feedback in the browser is a convenience, never a security boundary.
3. **Introduce a presenter or view model** that owns the screen's state and calls the rules on every change.
4. **Wire field events** to the presenter, then shrink the button handler to "call save".
5. **Delete duplicates** in other screens and tools once they call the shared rules.

Do not swing to validating every keystroke with a server round trip. Run cheap checks locally on each change, run expensive or authoritative checks (stock, credit, address lookup) on blur or with a debounce, and keep the final submit as the authority.

## When to use

- **Throwaway tools and prototypes.** An internal admin page used by two developers for a month does not need a presenter. Evans makes the same point for Smart UI: for simple applications with little logic, it delivers quickly.
- **Genuinely one-shot forms.** A login form or a single search box has one input and one action. There is nothing to guide between fields.
- **Thin handlers that only call something else.** A click handler that gathers values and calls one well-tested service method is fine. The anti-pattern is the logic in the handler, not the button.
- **Forms where the server must decide everything at once.** Some decisions (fraud checks, seat reservations) legitimately happen only at submission. Even then, keep the rule on the server and the handler thin.

## When to not use

- **Long or multi-step forms.** Checkout, insurance claims, onboarding, and tax forms need early feedback and dependent fields.
- **Rules shared across channels.** If a mobile app, an API, or an import job needs the same validation or pricing, the logic must live outside any one screen.
- **Public-facing or occasional users.** People who do not use the system daily make more mistakes and give up sooner after a late rejection.
- **Rules that change often.** Pricing and eligibility change with the business; they need unit tests, which a click handler cannot easily have.
- **Anything security-relevant.** Computing prices, permissions, or limits only in a browser handler lets the user change the result.

## Related patterns

- [Model-View-Presenter](../model-view-presenter/): the most direct cure; the presenter takes the logic out of the handler and the view becomes thin.
- [Presentation Model](../presentation-model/) and [Model-View-ViewModel](../model-view-viewmodel/): keep screen state and behavior in a testable object the view binds to.
- [Passive View](../passive-view/): the extreme form of thinning the view, useful when you want almost no untested code in the user interface.
- [Model-View-Controller](../model-view-controller/): the original separation of presentation from domain logic.
- [Service Layer](../service-layer/): gives business operations a single home that every screen and channel calls.
- [Separation of Concerns](../separation-of-concerns/): the principle the magic pushbutton violates.
- [God Object](../god-object/): the class-level relative; a magic pushbutton handler is often the god object's front door.
- [Optimistic UI](../optimistic-ui/): a different user interface technique about responsiveness after an action; it does not fix logic trapped in a handler, but it pairs well with a presenter.

## References and further reading

- Wikipedia, "Magic pushbutton". <https://en.wikipedia.org/wiki/Magic_pushbutton>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Describes the Smart UI approach, when it is acceptable, and why it excludes a model-driven design. <https://www.domainlanguage.com/ddd/>
- Martin Fowler, "GUI Architectures", 2006. Traces forms and controls, MVC, and MVP, and why logic in widgets is hard to test. <https://martinfowler.com/eaaDev/uiArchs.html>
- Martin Fowler, "Separated Presentation". <https://martinfowler.com/eaaDev/SeparatedPresentation.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Covers Service Layer and the separation of presentation from domain logic. <https://martinfowler.com/books/eaa.html>
- Michael Feathers, "The Humble Dialog Box", Object Mentor, 2002. An early article on moving logic out of dialogs so it can be tested.
- Jakob Nielsen, "10 Usability Heuristics for User Interface Design", Nielsen Norman Group. <https://www.nngroup.com/articles/ten-usability-heuristics/>
- Alan Cooper, Robert Reimann, David Cronin, and Christopher Noessel, *About Face: The Essentials of Interaction Design*, 4th edition, Wiley, 2014. Guidance on forms, feedback, and avoiding modal error messages.
- Wikipedia, "Anti-pattern". <https://en.wikipedia.org/wiki/Anti-pattern>
