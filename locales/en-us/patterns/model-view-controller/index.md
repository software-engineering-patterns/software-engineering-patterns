---
title: Model-View-Controller
slug: model-view-controller
category: user-interface
kind: pattern
summary: Split an interactive application into a model that holds data and rules, views that display it, and controllers that turn user input into operations on the model.
aliases:
  - MVC
tags:
  - user-interface
  - separation-of-concerns
  - presentation
  - smalltalk
related:
  - model-view-presenter
  - model-view-viewmodel
  - model-view-update
  - observer
  - front-controller
  - page-controller
  - presentation-abstraction-control
  - separation-of-concerns
---

# Model-View-Controller

## Summary

Model-View-Controller (MVC) divides an interactive program into three roles. The model holds the domain data and rules and knows nothing about screens. Views render the model and refresh when it changes. Controllers receive user input and translate it into operations on the model. The result is that you can change how something looks, or add a second way of looking at it, without touching the rules underneath.

## Also known as

MVC. On the server side, the request-handling variant is often called "Web MVC" or "Model 2", after the second JavaServer Pages architecture that popularized it.

## Intent

Keep domain logic independent of presentation, so that several views can show the same data consistently, the user interface can change without rewriting the rules, and the rules can be tested without a screen.

## Problem

Picture a warehouse inventory tool. A stock screen shows each product's quantity on hand, a low-stock banner appears when anything drops below its reorder point, and a sidebar shows a total value for the warehouse. A clerk can adjust a quantity by typing into a field or by scanning a barcode.

The first version puts everything in one class per screen. The click handler for the "Adjust" button parses the text box, checks that the result is not negative, updates an array, recomputes the total, decides whether to show the banner, and rewrites three pieces of the page. The barcode handler copies half of that logic, slightly differently. When someone adds a second window that shows the same products as a chart, it has its own copy of the array, and the two windows disagree after the first adjustment.

Three problems are tangled together. The rules (quantities cannot go negative, low stock means below the reorder point) live inside event handlers, so you cannot test them without simulating clicks. Every screen that shows the same data owns its own copy, so screens drift apart. And input handling is welded to rendering, so adding a new input method (the barcode scanner) means touching display code.

## Context and forces

- **Domain rules outlive screens.** The reorder logic will survive three redesigns of the stock page. It should not be rewritten each time.
- **The same data appears in several places at once.** A table, a chart, and a summary must agree after every change, with no manual syncing.
- **Input arrives in many forms.** Keyboard, mouse, scanner, and keyboard shortcuts all express the same intent ("set quantity to 12").
- **Presentation code is hard to test.** Anything that needs a real window or browser to run is slow and fragile to test, so you want as little logic there as possible.
- **Three roles cost more than one.** For a single small dialog, splitting into model, view, and controller adds files and indirection with little payoff.

## Solution

Separate the program along two lines. The first and most important line runs between the model and everything presentational: this is [Separation of Concerns](../separation-of-concerns/) applied to user interfaces, and Martin Fowler calls it Separated Presentation. The second line runs between output (views) and input (controllers).

The participants are:

- **Model**: the domain objects and their rules. It exposes operations (`adjustQuantity`) and queries (`lowStockItems`), and it announces changes to anyone who subscribed, using the [Observer](../observer/) pattern. It has no reference to any view or controller type.
- **View**: renders some part of the model. It subscribes to the model and redraws itself when notified, reading whatever it needs directly from the model. Several views can watch one model.
- **Controller**: receives user gestures for a view, interprets them, and calls model operations. It does not redraw anything; the change notification takes care of that.

The crucial property is the flow. Input goes into the controller, the controller changes the model, the model notifies every view, and each view pulls fresh data. No view updates another view, and no controller pokes at a view's widgets to "keep it in sync". This is why two windows showing the same products can never disagree: neither holds its own copy.

The pattern originated with Trygve Reenskaug at Xerox PARC in 1979, during work on [Smalltalk](https://en.wikipedia.org/wiki/Smalltalk), and was described in detail for Smalltalk-80 by Glenn Krasner and Stephen Pope in 1988. In that original form, each view had its own controller, and controllers dealt with low-level mouse and keyboard events. Modern widget toolkits handle low-level events themselves, which is why later patterns such as [Model-View-Presenter](../model-view-presenter/) reshaped the controller role.

## Structure

```mermaid
flowchart LR
    User((User)) -- gestures --> Controller
    Controller -- calls operations --> Model
    Model -- change notification --> View
    Model -- change notification --> ChartView[Second view]
    View -- reads state --> Model
    ChartView -- reads state --> Model
    View -- renders for --> User
```

The user acts on a view; the toolkit routes the gesture to that view's controller. The controller calls an operation on the model. The model updates itself and notifies its observers. Each view, including views the controller has never heard of, re-reads the model and re-renders. Dependencies point inward: views and controllers know the model, and the model knows only an abstract list of listeners.

## Example

The model owns stock levels, enforces the rules, and notifies listeners. It has no idea a browser exists.

```typescript
export interface StockItem {
  readonly sku: string;
  readonly name: string;
  readonly quantity: number;
  readonly reorderPoint: number;
  readonly unitCostCents: number;
}

type Listener = () => void;

export class InventoryModel {
  private readonly items = new Map<string, StockItem>();
  private readonly listeners = new Set<Listener>();

  constructor(initial: StockItem[]) {
    for (const item of initial) this.items.set(item.sku, item);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  all(): StockItem[] {
    return [...this.items.values()];
  }

  lowStockItems(): StockItem[] {
    return this.all().filter((item) => item.quantity < item.reorderPoint);
  }

  totalValueCents(): number {
    return this.all().reduce((sum, item) => sum + item.quantity * item.unitCostCents, 0);
  }

  adjustQuantity(sku: string, delta: number): void {
    const item = this.items.get(sku);
    if (!item) throw new Error(`Unknown SKU ${sku}`);
    const quantity = item.quantity + delta;
    if (quantity < 0) throw new RangeError(`${item.name} cannot go below zero`);
    this.items.set(sku, { ...item, quantity });
    this.notify();
  }

  private notify(): void {
    for (const listener of this.listeners) listener();
  }
}
```

Two independent views observe the same model. Each pulls what it needs when notified.

```typescript
const formatMoney = (cents: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);

export class StockTableView {
  constructor(private readonly root: HTMLElement, private readonly model: InventoryModel) {
    model.subscribe(() => this.render());
    this.render();
  }

  render(): void {
    const rows = this.model.all().map((item) => {
      const low = item.quantity < item.reorderPoint ? " class=\"low\"" : "";
      return `<tr${low} data-sku="${item.sku}"><td>${item.name}</td><td>${item.quantity}</td>` +
        `<td><button data-delta="-1">-</button><button data-delta="1">+</button></td></tr>`;
    });
    this.root.innerHTML = `<table><tbody>${rows.join("")}</tbody></table>`;
  }
}

export class StockSummaryView {
  constructor(private readonly root: HTMLElement, private readonly model: InventoryModel) {
    model.subscribe(() => this.render());
    this.render();
  }

  render(): void {
    const low = this.model.lowStockItems();
    const banner = low.length > 0 ? `<p class="warning">${low.length} item(s) below reorder point</p>` : "";
    this.root.innerHTML = `${banner}<p>Total value: ${formatMoney(this.model.totalValueCents())}</p>`;
  }
}
```

The controller interprets gestures (button clicks and barcode scans) and calls the model. It never renders.

```typescript
export class StockController {
  constructor(
    private readonly model: InventoryModel,
    private readonly reportError: (message: string) => void,
  ) {}

  attachTo(tableRoot: HTMLElement): void {
    tableRoot.addEventListener("click", (event) => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-delta]");
      const row = button?.closest<HTMLTableRowElement>("tr[data-sku]");
      if (!button || !row) return;
      this.adjust(row.dataset.sku!, Number(button.dataset.delta));
    });
  }

  onBarcodeScanned(sku: string, receivedCount: number): void {
    this.adjust(sku, receivedCount);
  }

  private adjust(sku: string, delta: number): void {
    try {
      this.model.adjustQuantity(sku, delta);
    } catch (error) {
      this.reportError(error instanceof Error ? error.message : String(error));
    }
  }
}

// Wiring it together
declare const scanner: { on(event: "scan", handler: (e: { sku: string; count: number }) => void): void };

const model = new InventoryModel([
  { sku: "WID-100", name: "Widget", quantity: 14, reorderPoint: 10, unitCostCents: 250 },
  { sku: "GAD-200", name: "Gadget", quantity: 3, reorderPoint: 5, unitCostCents: 1_800 },
]);
const table = document.querySelector<HTMLElement>("#stock-table")!;
new StockTableView(table, model);
new StockSummaryView(document.querySelector<HTMLElement>("#stock-summary")!, model);

const controller = new StockController(model, (message) => alert(message));
controller.attachTo(table);
scanner.on("scan", ({ sku, count }) => controller.onBarcodeScanned(sku, count));
```

Notice what is absent. The barcode path never mentions the table or the summary, yet both refresh. The rules sit in `InventoryModel`, which you can test with plain function calls. And a third view, a chart, would need only a new class that subscribes; nothing existing changes.

## When to use

- Several views must show the same data and stay consistent (a table, a chart, and a summary of one dataset).
- Domain rules are substantial enough that you want to test them without a user interface.
- You expect the presentation to change more often than the rules, or to support more than one presentation (desktop and web, for example).
- The same intent can arrive through several input channels (pointer, keyboard, scanner, voice).
- You are building a server-side web application, where Web MVC maps naturally onto request, controller action, model, and rendered template.

## When to not use

- A small, single-view dialog or script where the three roles would each contain a few lines. One well-organized component is clearer.
- Your view logic is substantial and you need to test it: original MVC leaves formatting and state such as "is this button enabled" inside views, which are hard to test. Prefer [Model-View-Presenter](../model-view-presenter/), [Passive View](../passive-view/), or [Presentation Model](../presentation-model/).
- Your framework already supplies data binding or a render-from-state model. Fighting it to impose classic controllers adds ceremony; follow [Model-View-ViewModel](../model-view-viewmodel/) or [Model-View-Update](../model-view-update/) instead.
- The model changes very frequently and views are expensive to redraw. Naive "notify everything, redraw everything" can be slow; you will need finer-grained notifications or a different update strategy.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Domain rules are testable without a screen | Views still hold presentation logic that is hard to test |
| Multiple views stay consistent automatically | Observer chains make it harder to trace why a view redrew |
| New views or input channels need no changes to the model | Three roles add indirection for simple screens |
| Presentation can be redesigned without touching rules | The term is overloaded; "MVC" means different things in Smalltalk, Cocoa, and web frameworks |
| Clear vocabulary for dividing work between developers | Cascading notifications can cause redundant or out-of-order redraws |

The central tension is between decoupling and traceability. Observer-based updates are what make several views stay in sync for free, and they are also what make it hard to answer "why did this redraw happen, and in what order?" Keep the model's notifications coarse and predictable, avoid models that notify during their own notifications, and push complex view-specific state into a separate presentation object rather than into the view.

## Implementation notes

- **Know which MVC you mean.** In Smalltalk MVC, views observe the model directly. In Apple's Cocoa MVC, the controller mediates between model and view and views do not observe the model. In Web MVC, the "view" is a template rendered once per request, so there is no observation at all; the controller picks a model and a view per request, often behind a [Front Controller](../front-controller/) or [Page Controller](../page-controller/). Say which variant you use in design discussions.
- **Keep the model ignorant.** If the model imports a view type, a DOM type, or a formatting library, the separation has already leaked.
- **Unsubscribe.** Views that observe a long-lived model must remove their listener when they are destroyed, or you leak memory and redraw invisible views.
- **Do not let controllers render.** The moment a controller writes to a widget after calling the model, you have two update paths and they will disagree.
- **Batch notifications** when an operation changes many items, so views redraw once per user action instead of once per item.
- **Testing.** Test the model with plain unit tests. Test controllers with a real model and a fake input source. Keep views thin enough that a few end-to-end tests cover them.

## Known uses

- Smalltalk-80 at Xerox PARC, where the pattern was first applied, and its descendants such as VisualWorks.
- Apple's Cocoa and Cocoa Touch frameworks, which document their own controller-mediated MVC variant.
- Server-side web frameworks: Ruby on Rails, ASP.NET Core MVC, and Spring Web MVC. Django follows the same separation but calls its variant "MTV" (model, template, view).

## Related patterns

- [Observer](../observer/): the mechanism by which views learn that the model changed.
- [Model-View-Presenter](../model-view-presenter/): replaces the controller with a presenter that also handles presentation logic and talks to the view through an interface.
- [Model-View-ViewModel](../model-view-viewmodel/): replaces controller and view logic with a bindable view model, for frameworks with data binding.
- [Model-View-Update](../model-view-update/): replaces mutable models and observers with immutable state, messages, and a pure update function.
- [Presentation-Abstraction-Control](../presentation-abstraction-control/): organizes an interface as a hierarchy of cooperating agents, each with its own presentation and control.
- [Front Controller](../front-controller/) and [Page Controller](../page-controller/): the input-controller patterns behind Web MVC.
- [Template View](../template-view/): the usual way a Web MVC view is rendered.
- [Separation of Concerns](../separation-of-concerns/): the principle MVC applies to interactive software.

## References and further reading

- Trygve Reenskaug, "Thing-Model-View-Editor: an Example from a planningsystem" and "Models-Views-Controllers", Xerox PARC technical notes, 1979. The original descriptions.
- Glenn E. Krasner and Stephen T. Pope, "A Cookbook for Using the Model-View-Controller User Interface Paradigm in Smalltalk-80", *Journal of Object-Oriented Programming*, 1(3), 1988.
- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad, and Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996. <https://www.wiley.com/en-us/Pattern+Oriented+Software+Architecture+Volume+1+A+System+of+Patterns-p-9780471958697>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Section 1.2 uses MVC to introduce Observer, Composite, and Strategy.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. <https://martinfowler.com/eaaCatalog/modelViewController.html>
- Martin Fowler, "GUI Architectures", martinfowler.com, 2006. <https://martinfowler.com/eaaDev/uiArchs.html>
- Apple, "Model-View-Controller", Cocoa Core Competencies (archived). <https://developer.apple.com/library/archive/documentation/General/Conceptual/DevPedia-CocoaCore/MVC.html>
- Microsoft, "Overview of ASP.NET Core MVC", Microsoft Learn. <https://learn.microsoft.com/en-us/aspnet/core/mvc/overview>
- Wikipedia, "Model–view–controller". <https://en.wikipedia.org/wiki/Model%E2%80%93view%E2%80%93controller>
