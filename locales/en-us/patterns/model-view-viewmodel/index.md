---
title: Model-View-ViewModel
slug: model-view-viewmodel
category: user-interface
kind: pattern
summary: Put a screen's state and behavior in a view model that knows nothing about the view, and let a data-binding mechanism keep the view and the view model in sync.
aliases:
  - MVVM
  - Model-View-Binder
tags:
  - user-interface
  - data-binding
  - presentation
  - testability
related:
  - presentation-model
  - model-view-presenter
  - model-view-controller
  - model-view-update
  - observer
  - command
  - signals
---

# Model-View-ViewModel

## Summary

Model-View-ViewModel (MVVM) gives each screen a view model: an ordinary object that exposes the screen's state as observable properties and its actions as commands. The view declares bindings to those properties and commands, and a [data binding](https://en.wikipedia.org/wiki/Data_binding) mechanism keeps both sides in sync. The view model never references the view, so it is easy to test, and the view contains almost no code.

## Also known as

MVVM. Some writers use Model-View-Binder (MVB), which emphasizes that the binder is the part that makes the pattern work. MVVM is a specialization of Martin Fowler's [Presentation Model](../presentation-model/) for platforms with a binding engine.

## Intent

Remove the hand-written synchronization code between a screen and its logic. Let designers own the view as markup, let developers own behavior as a testable class, and let a framework-level binder connect them.

## Problem

You are building a checkout payment form. It has fields for cardholder name, card number, expiry, and amount. The card number field formats itself in groups of four. Each field shows its own error after the user leaves it. The Pay button is enabled only when every field is valid and no payment is in progress. While paying, a spinner shows and the fields become read-only. After success, a receipt number appears.

With [Model-View-Presenter](../model-view-presenter/), you would write a view interface with a dozen methods (`setCardNumberText`, `setCardNumberError`, `setPayEnabled`, `setFieldsReadOnly`, and so on), and the presenter would call them at exactly the right moments. Miss one call in one branch and the Pay button stays disabled forever. Most of the code is plumbing that copies values from one place to another and back.

What you want is to describe the relationship once ("the Pay button is enabled when `canPay` is true") and have the platform keep it true. That is what data binding offers, and MVVM is the pattern that gives binding a well-shaped target.

## Context and forces

- **Synchronization code is boring and buggy.** Copying values between widgets and objects on every change is where "the label did not update" bugs come from.
- **Presentation logic still needs tests.** Validation messages, enablement, and in-progress states should be testable without a running user interface.
- **Designers and developers want different tools.** Markup-based views (XAML, HTML templates) let designers work without touching behavior code.
- **Binding is implicit.** Behavior that lives in binding expressions is harder to trace and debug than an explicit method call.
- **Granularity matters.** Too many fine-grained observable properties make a view model noisy; too few force the view to compute things itself.

## Solution

Introduce a view model between the view and the model, and give it a shape a binder can consume.

The participants are:

- **Model**: domain objects and services, such as a payment gateway client and card validation rules.
- **View model**: an abstraction of the view. It exposes state as observable properties (`cardNumber`, `cardNumberError`, `isPaying`), derived state as computed properties (`canPay`), and actions as commands (`pay`) that know whether they can currently execute. It calls the model and updates its own properties. It holds no reference to the view or to any widget type.
- **View**: markup or thin code that declares bindings: "this text box is two-way bound to `cardNumber`", "this button runs `pay` and is enabled when `pay.canExecute`".
- **Binder**: the framework mechanism that subscribes to property-change notifications, updates widgets, and writes user input back to the view model. In WPF this is the binding engine driven by `INotifyPropertyChanged`; in web libraries it is usually built on [Observer](../observer/) or [Signals](../signals/).

The direction of knowledge is the key. In MVP, the presenter knows the view through an interface and pushes to it. In MVVM, the view model knows nothing about the view; the view pulls state through bindings. That is why one view model can drive several views, and why tests need no fake view at all: they read the view model's properties directly.

John Gossman, an architect on Microsoft's Windows Presentation Foundation (WPF) team, introduced the name in 2005, describing it as a variation of Presentation Model tailored to WPF.

## Structure

```mermaid
flowchart LR
    View -- two-way bindings --> Binder
    Binder -- reads properties, runs commands --> ViewModel
    ViewModel -- property changed --> Binder
    Binder -- updates widgets --> View
    ViewModel -- calls --> Model
    Model -- results --> ViewModel
```

The view never calls the view model directly in code; it declares bindings, and the binder does the work. When the user types, the binder writes to a view model property. The view model recomputes derived properties and raises change notifications. The binder hears them and refreshes every bound widget. When the user presses Pay, the binder invokes the `pay` command, which calls the model and updates properties as the payment progresses.

## Example

Platforms such as WPF and .NET MAUI ship a binder. To keep this example framework-free, here is a minimal observable and binder in TypeScript, about what a small library would give you.

```typescript
type Listener = () => void;

export class Observable<T> {
  private readonly listeners = new Set<Listener>();
  constructor(private current: T) {}
  get value(): T { return this.current; }
  set value(next: T) {
    if (Object.is(next, this.current)) return;
    this.current = next;
    for (const listener of this.listeners) listener();
  }
  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

export class Computed<T> {
  private readonly listeners = new Set<Listener>();
  constructor(private readonly compute: () => T, sources: Array<Observable<unknown>>) {
    for (const source of sources) source.subscribe(() => this.listeners.forEach((l) => l()));
  }
  get value(): T { return this.compute(); }
  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

export class AsyncCommand {
  constructor(private readonly run: () => Promise<void>, readonly canExecute: Computed<boolean>) {}
  async execute(): Promise<void> {
    if (this.canExecute.value) await this.run();
  }
}
```

The view model holds every bit of screen behavior. Note that it imports nothing from the DOM.

```typescript
export interface PaymentGateway {
  charge(request: { cardholder: string; cardNumber: string; expiry: string; amountCents: number }): Promise<{ receipt: string }>;
}

const digitsOnly = (s: string) => s.replace(/\D/g, "");

function luhnValid(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return digits.length >= 13 && sum % 10 === 0;
}

export class PaymentViewModel {
  readonly cardholder = new Observable("");
  readonly cardNumber = new Observable("");
  readonly expiry = new Observable("");
  readonly isPaying = new Observable(false);
  readonly receipt = new Observable<string | null>(null);
  readonly failure = new Observable<string | null>(null);

  readonly cardNumberError = new Computed(() => {
    const digits = digitsOnly(this.cardNumber.value);
    return digits.length === 0 || luhnValid(digits) ? null : "That card number does not look right.";
  }, [this.cardNumber]);

  readonly expiryError = new Computed(() => {
    const match = /^(\d{2})\/(\d{2})$/.exec(this.expiry.value);
    if (this.expiry.value === "") return null;
    if (!match) return "Use MM/YY.";
    const expiresAt = new Date(2000 + Number(match[2]), Number(match[1]));
    return expiresAt > new Date() ? null : "This card has expired.";
  }, [this.expiry]);

  readonly canPay = new Computed(
    () =>
      !this.isPaying.value &&
      this.receipt.value === null &&
      this.cardholder.value.trim() !== "" &&
      digitsOnly(this.cardNumber.value) !== "" &&
      this.expiry.value !== "" &&
      this.cardNumberError.value === null &&
      this.expiryError.value === null,
    [this.isPaying, this.receipt, this.cardholder, this.cardNumber, this.expiry],
  );

  readonly pay = new AsyncCommand(() => this.submit(), this.canPay);

  constructor(private readonly gateway: PaymentGateway, readonly amountCents: number) {}

  formatCardNumber(): void {
    this.cardNumber.value = digitsOnly(this.cardNumber.value).replace(/(\d{4})(?=\d)/g, "$1 ");
  }

  private async submit(): Promise<void> {
    this.isPaying.value = true;
    this.failure.value = null;
    try {
      const { receipt } = await this.gateway.charge({
        cardholder: this.cardholder.value.trim(),
        cardNumber: digitsOnly(this.cardNumber.value),
        expiry: this.expiry.value,
        amountCents: this.amountCents,
      });
      this.receipt.value = receipt;
    } catch {
      this.failure.value = "The payment was declined. No money was taken.";
    } finally {
      this.isPaying.value = false;
    }
  }
}
```

The view is a set of one-line bindings. In WPF or MAUI these would be XAML attributes; here they are small helper calls.

```typescript
type Readable<T> = { readonly value: T; subscribe(listener: () => void): () => void };

function bindText(el: HTMLElement, source: Readable<string | null>): void {
  const update = () => { el.textContent = source.value ?? ""; };
  source.subscribe(update);
  update();
}

function bindValue(input: HTMLInputElement, source: Observable<string>, onBlur?: () => void): void {
  source.subscribe(() => { if (input.value !== source.value) input.value = source.value; });
  input.addEventListener("input", () => { source.value = input.value; });
  if (onBlur) input.addEventListener("blur", onBlur);
  input.value = source.value;
}

function bindCommand(button: HTMLButtonElement, command: AsyncCommand): void {
  const update = () => { button.disabled = !command.canExecute.value; };
  command.canExecute.subscribe(update);
  button.addEventListener("click", () => void command.execute());
  update();
}

declare const gateway: PaymentGateway;

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const vm = new PaymentViewModel(gateway, 4_999);

bindValue($<HTMLInputElement>("#cardholder"), vm.cardholder);
bindValue($<HTMLInputElement>("#card-number"), vm.cardNumber, () => vm.formatCardNumber());
bindValue($<HTMLInputElement>("#expiry"), vm.expiry);
bindText($("#card-number-error"), vm.cardNumberError);
bindText($("#expiry-error"), vm.expiryError);
bindText($("#receipt"), vm.receipt);
bindText($("#failure"), vm.failure);
bindCommand($<HTMLButtonElement>("#pay"), vm.pay);
```

Testing needs no view at all: set properties, run the command, read properties.

```typescript
const testVm = new PaymentViewModel({ charge: async () => ({ receipt: "R-1001" }) }, 1_500);
testVm.cardholder.value = "Ada Lovelace";
testVm.cardNumber.value = "4242 4242 4242 4242";
testVm.expiry.value = "12/39";
console.assert(testVm.canPay.value === true);
await testVm.pay.execute();
console.assert(testVm.receipt.value === "R-1001" && testVm.canPay.value === false);
```

## When to use

- Your platform has a first-class binding engine: WPF, .NET MAUI, Avalonia, Jetpack Compose with Android ViewModel, Knockout, or a signals-based web library.
- Screens have rich, interdependent state (validation, enablement, progress) that would otherwise need a lot of manual synchronization.
- You want presentation logic covered by fast tests without any fake view.
- Designers maintain views in markup and should not need to edit behavior code.
- One view model should drive several views, such as a phone and a tablet layout of the same screen.

## When to not use

- Your platform has no binding engine. Writing your own binder for one screen is more work than [Model-View-Presenter](../model-view-presenter/).
- Your user interface framework re-renders from immutable state (Elm, React with a reducer). [Model-View-Update](../model-view-update/) fits that model better than mutable observable properties.
- The screen is simple and read-only; a template rendered from a plain object is enough.
- Performance is critical and the binding engine's overhead (reflection, many fine-grained subscriptions) shows up in profiles, for example in very large grids.
- Your team cannot debug bindings. Silent binding failures (a misspelled property path that binds to nothing) are a real cost on some platforms.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Little or no synchronization code | Binding behavior is implicit and harder to debug |
| View model is testable without any view | Requires a binding engine or library |
| View model does not know the view, so it can serve several | View models can bloat into "god objects" for complex screens |
| Designers and developers work on separate files | Fine-grained observables can cost memory and performance |
| Commands centralize "can I do this now?" logic | Two-way binding can create update loops if not guarded |

The central tension is explicit versus implicit flow. Binding removes boilerplate precisely by hiding the "copy this value there" step, and hidden steps are harder to reason about when something goes wrong. Keep view models small and focused, keep binding expressions trivial (no logic in markup), and put every decision in a view model property you can test.

## Implementation notes

- **No view types in the view model.** If a view model imports a widget, a color, or a navigation controller, it has stopped being testable. Expose a boolean `isOverdue` and let the view choose the color.
- **Expose display-ready values.** Formatted strings and booleans bind cleanly; raw domain objects push formatting logic into the view or into converters.
- **Guard two-way bindings.** Only notify when the value actually changes (the `Object.is` check above), or a formatter that rewrites the input can loop forever.
- **Commands carry their own enablement.** A command with a `canExecute` check keeps "is the button enabled" in one place instead of scattered across the view.
- **Lifetime matters.** Subscriptions from the view to a longer-lived view model must be disposed, or the view leaks. Android's ViewModel exists largely to survive configuration changes while views come and go.
- **Compose view models.** Split a large screen into child view models (one per panel) rather than one class with 60 properties.
- **Use the platform toolkit.** On .NET, the CommunityToolkit.Mvvm package generates property-change and command boilerplate; on the web, signals libraries play the binder role.

## Known uses

- Windows Presentation Foundation (WPF), Silverlight, and .NET MAUI, where MVVM is the recommended pattern, supported by `INotifyPropertyChanged`, `ICommand`, and XAML bindings.
- Microsoft's Prism library and the CommunityToolkit.Mvvm package for .NET.
- Knockout.js, built around observables and declarative bindings in HTML.
- Android Jetpack's `ViewModel` class, used with LiveData, Kotlin flows, or Jetpack Compose.
- Vue.js, whose documentation noted that its design was partly inspired by MVVM.

## Related patterns

- [Presentation Model](../presentation-model/): the general pattern MVVM specializes; MVVM adds the assumption of a binding engine.
- [Model-View-Presenter](../model-view-presenter/): the presenter pushes to a view interface; the view model is pulled from by bindings and never sees the view.
- [Model-View-Controller](../model-view-controller/): the ancestor in which views observe the model directly.
- [Model-View-Update](../model-view-update/): replaces mutable observable properties with immutable state and messages.
- [Observer](../observer/): the change-notification mechanism under most binders.
- [Signals](../signals/): a modern fine-grained reactivity primitive often used to build view models on the web.
- [Command](../command/): the shape of view model actions, including the "can execute" check.

## References and further reading

- John Gossman, "Introduction to Model/View/ViewModel pattern for building WPF apps", Microsoft blog, 2005. <https://learn.microsoft.com/en-us/archive/blogs/johngossman/introduction-to-modelviewviewmodel-pattern-for-building-wpf-apps>
- Josh Smith, "WPF Apps With The Model-View-ViewModel Design Pattern", *MSDN Magazine*, February 2009. <https://learn.microsoft.com/en-us/archive/msdn-magazine/2009/february/patterns-wpf-apps-with-the-model-view-viewmodel-design-pattern>
- Martin Fowler, "Presentation Model", martinfowler.com, 2004. <https://martinfowler.com/eaaDev/PresentationModel.html>
- Microsoft, "Model-View-ViewModel", in *Enterprise Application Patterns Using .NET MAUI*, Microsoft Learn. <https://learn.microsoft.com/en-us/dotnet/architecture/maui/mvvm>
- Microsoft, "Introduction to the MVVM Toolkit", .NET Community Toolkit documentation. <https://learn.microsoft.com/en-us/dotnet/communitytoolkit/mvvm/>
- Android Developers, "ViewModel overview". <https://developer.android.com/topic/libraries/architecture/viewmodel>
- Knockout.js documentation, "Observables". <https://knockoutjs.com/documentation/observables.html>
- Wikipedia, "Model–view–viewmodel". <https://en.wikipedia.org/wiki/Model%E2%80%93view%E2%80%93viewmodel>
