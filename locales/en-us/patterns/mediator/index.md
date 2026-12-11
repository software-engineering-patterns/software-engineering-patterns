---
title: Mediator
slug: mediator
category: object-oriented-design
kind: pattern
summary: Route the interactions among a group of objects through one coordinating object, so the objects stop referring to each other directly.
aliases:
  - Director
  - Coordinator
tags:
  - gof
  - behavioral
  - decoupling
  - user-interface
related:
  - observer
  - facade
  - orchestration
  - message-broker
  - process-manager
  - model-view-presenter
  - command
  - god-object
---

# Mediator

## Summary

Mediator replaces a tangle of objects that all know about each other with a star: each object (a colleague) talks only to one mediator, and the mediator decides who else needs to react. The interaction rules, which were scattered across every participant, now live in one place you can read and change. The classic case is a form whose fields depend on one another; the same idea scales up to message brokers and service orchestrators.

## Also known as

Director, from the dialog "director" example in the [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) book. Coordinator and controller are common informal names. Several .NET libraries use "mediator" for an in-process dispatcher of requests to handlers, which is a related but narrower idea discussed below.

## Intent

Define an object that encapsulates how a set of objects interact. Mediator promotes loose [coupling](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) by keeping objects from referring to each other explicitly, and it lets you vary their interaction independently. The book's wording, and still the clearest statement of the goal: the colleagues stay reusable because the knowledge of how they cooperate lives elsewhere.

## Problem

Consider the checkout form of an online store. It has a country selector, a region selector, a shipping method selector, a promo code field, a "this is a gift" checkbox with a gift message field, and a Pay button. The fields are not independent:

- Changing the country reloads the list of regions, clears the region if it no longer applies, and disables the region selector for countries without regions.
- The country also decides which shipping methods exist. Express is not offered everywhere, and an existing selection may become invalid.
- The gift message field is enabled only while the gift checkbox is checked, and cleared when it is unchecked.
- An unknown promo code shows an error.
- Pay is enabled only when every required field is valid.

The first version put this logic in the widgets' change handlers. The country selector held references to the region selector, the shipping selector, and the Pay button. The promo field held a reference to the Pay button. The gift checkbox held a reference to the message field and the Pay button. Every new rule added another reference. With six widgets, there are up to thirty possible directed links between them, and the team had wired a dozen.

The consequences were predictable. The country selector could not be reused on the account settings page, because it insisted on talking to a shipping selector that page did not have. The "is the form complete?" logic was duplicated in four handlers and disagreed in one of them, so Pay was occasionally enabled with no shipping method. To understand what happens when a customer changes the country, you had to read every handler.

## Context and forces

- **Objects must cooperate in complex, well-defined ways.** Changes in one ripple to several others.
- **Direct references make each object hard to reuse.** A widget that knows its neighbors only works with those neighbors.
- **Interaction rules change more often than the objects do.** The fields are stable; the business rules about them are not.
- **The cooperation logic should be readable in one place.** Questions like "when is Pay enabled?" deserve one answer.
- **Centralizing logic concentrates complexity.** A coordinator that knows everything can grow into the largest, most fragile class in the system.

## Solution

Introduce a mediator object that knows all the colleagues. Each colleague holds a reference to the mediator only. When something happens to a colleague (a value changes, a button is clicked), it tells the mediator. The mediator decides what that means and calls the colleagues that need to respond. Colleagues never call each other.

The participants are:

- **Mediator**: the interface colleagues use to report events, such as `notify(sender, event)`.
- **Concrete mediator**: implements the cooperation rules and holds references to the colleagues, such as `CheckoutForm`.
- **Colleagues**: the participating objects, such as `SelectField`, `TextField`, `Checkbox`, and `Button`. Each knows its mediator and nothing about its peers.

The number of relationships drops from potentially n times (n minus 1) peer links to n links to the mediator. The interaction protocol moves from many small fragments into one object. That object can be replaced or subclassed to give the same colleagues different behavior, and each colleague can be reused anywhere a different mediator is provided.

Mediator is often confused with [Observer](../observer/), and the two frequently work together. In Observer, a subject broadcasts changes to whoever subscribed, and the subject does not know or care what subscribers do. In Mediator, the coordinator knows exactly who participates and actively directs them. Colleagues commonly notify the mediator using an observer-style event, and the mediator then makes direct calls.

## Structure

```mermaid
classDiagram
    class Mediator {
        <<interface>>
        +notify(sender, event)
    }
    class CheckoutForm {
        +country: SelectField
        +region: SelectField
        +shipping: SelectField
        +promo: TextField
        +pay: Button
        +notify(sender, event)
    }
    class Widget {
        <<abstract>>
        -mediator: Mediator
        #emit(event)
    }
    class SelectField
    class TextField
    class Checkbox
    class Button
    Mediator <|.. CheckoutForm
    Widget <|-- SelectField
    Widget <|-- TextField
    Widget <|-- Checkbox
    Widget <|-- Button
    Widget --> Mediator : reports to
    CheckoutForm --> SelectField : directs
    CheckoutForm --> TextField : directs
    CheckoutForm --> Checkbox : directs
    CheckoutForm --> Button : directs
```

Every widget extends a small base class that holds a reference to a `Mediator` and emits events to it. `CheckoutForm` implements the mediator, owns the widgets, and contains every rule about how they affect each other. The arrows from the widgets point only at the mediator interface, which is what keeps them reusable.

## Example

The colleagues are generic widgets with no knowledge of checkout. They are plain objects here so the example runs anywhere; in a browser they would wrap DOM elements.

```typescript
type UiEvent = "change" | "click";

interface Mediator {
  notify(sender: Widget, event: UiEvent): void;
}

abstract class Widget {
  enabled = true;
  private mediator?: Mediator;

  constructor(readonly name: string) {}

  attach(mediator: Mediator): void {
    this.mediator = mediator;
  }

  protected emit(event: UiEvent): void {
    this.mediator?.notify(this, event);
  }
}

class SelectField extends Widget {
  private current: string | null = null;
  private choices: readonly string[] = [];

  get value(): string | null { return this.current; }
  get options(): readonly string[] { return this.choices; }

  setOptions(options: readonly string[]): void {
    this.choices = options;
    if (this.current !== null && !options.includes(this.current)) this.current = null;
  }

  select(value: string): void {
    if (!this.enabled || !this.choices.includes(value)) throw new Error(`cannot select ${value} in ${this.name}`);
    this.current = value;
    this.emit("change");
  }
}

class TextField extends Widget {
  value = "";
  error: string | null = null;

  type(text: string): void {
    if (!this.enabled) return;
    this.value = text;
    this.emit("change");
  }
}

class Checkbox extends Widget {
  checked = false;

  toggle(): void {
    this.checked = !this.checked;
    this.emit("change");
  }
}

class Button extends Widget {
  click(): void {
    if (this.enabled) this.emit("click");
  }
}
```

All the checkout knowledge lives in the mediator. Reading `notify` and `refresh` tells you everything the form does:

```typescript
const REGIONS: Readonly<Record<string, readonly string[]>> = {
  US: ["CA", "NY", "TX", "WA"],
  CA: ["BC", "ON", "QC"],
  DE: [],
};
const SHIPPING: Readonly<Record<string, readonly string[]>> = {
  US: ["ground", "express", "overnight"],
  CA: ["ground", "express"],
  DE: ["international"],
};
const PROMO_CODES = new Set(["WINTER10", "FREESHIP"]);

interface CheckoutSelection {
  country: string;
  region: string | null;
  shipping: string;
  promoCode: string | null;
  giftMessage: string | null;
}

class CheckoutForm implements Mediator {
  readonly country = new SelectField("country");
  readonly region = new SelectField("region");
  readonly shipping = new SelectField("shipping");
  readonly promo = new TextField("promo");
  readonly gift = new Checkbox("gift");
  readonly giftMessage = new TextField("giftMessage");
  readonly pay = new Button("pay");

  constructor(private readonly onSubmit: (selection: CheckoutSelection) => void) {
    for (const widget of [this.country, this.region, this.shipping, this.promo, this.gift, this.giftMessage, this.pay]) {
      widget.attach(this);
    }
    this.country.setOptions(Object.keys(REGIONS));
    this.refresh();
  }

  notify(sender: Widget, event: UiEvent): void {
    switch (sender) {
      case this.country: {
        const code = this.country.value ?? "";
        this.region.setOptions(REGIONS[code] ?? []);
        this.shipping.setOptions(SHIPPING[code] ?? []);
        break;
      }
      case this.promo: {
        const code = this.promo.value.trim().toUpperCase();
        this.promo.error = code === "" || PROMO_CODES.has(code) ? null : "Unknown promo code";
        break;
      }
      case this.gift:
        if (!this.gift.checked) this.giftMessage.value = "";
        break;
      case this.pay:
        if (event === "click") this.onSubmit(this.selection());
        return;
    }
    this.refresh();
  }

  private refresh(): void {
    this.region.enabled = this.region.options.length > 0;
    this.shipping.enabled = this.shipping.options.length > 0;
    this.giftMessage.enabled = this.gift.checked;
    this.pay.enabled = this.isComplete();
  }

  private isComplete(): boolean {
    return (
      this.country.value !== null &&
      (!this.region.enabled || this.region.value !== null) &&
      this.shipping.value !== null &&
      this.promo.error === null &&
      this.giftMessage.value.length <= 200
    );
  }

  private selection(): CheckoutSelection {
    const country = this.country.value;
    const shipping = this.shipping.value;
    if (country === null || shipping === null) throw new Error("form is incomplete");
    return {
      country,
      region: this.region.value,
      shipping,
      promoCode: this.promo.value.trim().toUpperCase() || null,
      giftMessage: this.gift.checked ? this.giftMessage.value : null,
    };
  }
}
```

Driving the form shows the ripple effects, all orchestrated by one object:

```typescript
const form = new CheckoutForm((selection) => console.log("submitting", selection));

form.pay.enabled;                 // false
form.country.select("CA");
form.region.options;              // ["BC", "ON", "QC"]
form.region.select("ON");
form.shipping.select("express");
form.pay.enabled;                 // true

form.promo.type("WINTER1");
form.promo.error;                 // "Unknown promo code"
form.pay.enabled;                 // false
form.promo.type("winter10");

form.country.select("DE");        // region cleared and disabled; "express" not offered, so shipping cleared
form.pay.enabled;                 // false
form.shipping.select("international");

form.gift.toggle();
form.giftMessage.type("Happy holidays, Sam!");
form.pay.click();
// submitting { country: "DE", region: null, shipping: "international", promoCode: "WINTER10", giftMessage: "Happy holidays, Sam!" }
```

`SelectField` can now be reused on the account settings page with a different mediator, and the rule "Pay requires a shipping method" exists exactly once. Testing the rules means driving the widgets and checking state, with no rendering needed.

## When to use

- A set of objects communicates in well-defined but complex ways, and the resulting web of references is hard to understand. Forms, dialogs, and dashboards with interdependent controls are the classic case.
- You want to reuse components that currently cannot be separated from their neighbors.
- Behavior that is spread across several classes should be customizable without subclassing each of them; you replace the mediator instead.
- Several services or modules must be coordinated through a multistep workflow, and you want that workflow defined in one place (the service-level version is [Orchestration](../orchestration/) or a [Process Manager](../process-manager/)).
- Components should be added or removed without every other component being edited.

## When to not use

- Two or three objects interact simply. A direct call or a callback is easier to follow than an extra coordinating class.
- The publisher does not need to know who reacts or how. A plain [Observer](../observer/) or event bus keeps the participants more independent than a mediator that knows them all.
- You only want a simpler entry point to a subsystem whose parts do not need to coordinate with each other. That is a [Facade](../facade/), where communication flows one way and the subsystem does not know the facade exists.
- The mediator would absorb domain logic that belongs in the colleagues. If the coordinator starts computing prices and validating addresses, it is becoming a [God Object](../god-object/).
- Teams own the participating components independently and deploy them separately. A central coordinator becomes a shared bottleneck; consider [Choreography](../choreography/) with events instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Colleagues are decoupled from each other and can be reused | The mediator concentrates complexity and can become a monolith |
| Interaction rules live in one place you can read, test, and change | Every new interaction touches the same class, which can cause merge conflicts |
| Many-to-many relationships become one-to-many, which is easier to reason about | Indirection: following what happens after a click means reading the mediator |
| Replacing the mediator changes behavior without touching colleagues | The mediator is tightly coupled to every colleague it coordinates |
| Simplifies testing of cooperation logic in isolation | Event loops are possible if the mediator's reactions trigger new notifications |

The central tension is between distributed and centralized control. Spreading interaction logic across the participants keeps each one simple to write but makes the whole impossible to see. Centralizing it in a mediator makes the whole visible but puts all the complexity in one place. A mediator is worth it when the interactions are the hard part; keep it about coordination only, and push real domain logic down into the colleagues or into separate services.

## Implementation notes

- **Keep the mediator about coordination.** It should decide who reacts and in what order, not compute business results. Delegate validation and calculation to domain objects or functions.
- **Guard against reentrancy.** If the mediator sets a value that causes a colleague to emit another event, you may loop. Have programmatic updates skip notifications (as `setOptions` does above) or track an "updating" flag.
- **Prefer recomputing derived state.** A single `refresh()` that recalculates every enabled flag from current values is easier to get right than incremental updates for each event.
- **Omit the abstract mediator when there is only one.** The GoF book notes the interface is unnecessary if colleagues only ever work with one concrete mediator. In TypeScript, a small interface is cheap and helps testing, so it is usually worth keeping.
- **Split large mediators by concern.** If one mediator coordinates address, payment, and shipping sections, give each section its own mediator and let a parent coordinate the sections.
- **In UI frameworks, the mediator is often the parent component, a presenter, or a view model.** [Model-View-Presenter](../model-view-presenter/) and [Model-View-ViewModel](../model-view-viewmodel/) put coordination logic in exactly that role.
- **Be precise about "mediator" libraries.** In-process request dispatchers such as .NET's MediatR route a request object to one handler, which decouples senders from handlers but does not coordinate a group of colleagues. They resemble [Command](../command/) dispatch more than the GoF Mediator.
- **At service scale, the mediator becomes infrastructure.** A [Message Broker](../message-broker/) decouples senders from receivers by routing every message through one hub, and an orchestrator coordinates a workflow across services. Both inherit the same risk of a central bottleneck.

## Known uses

- Java Swing's `ButtonGroup` coordinates a set of radio buttons so that selecting one deselects the others, without the buttons knowing each other.
- The Design Patterns book describes dialog "directors" in the ET++ and THINK C class libraries, which coordinate the widgets in a dialog box.
- Air traffic control is the standard real-world analogy: aircraft talk to the tower, not to each other, and the tower sequences takeoffs and landings.
- Message brokers such as RabbitMQ act as a hub between producers and consumers, the integration-level form described in *Enterprise Integration Patterns*.
- Workflow orchestrators such as AWS Step Functions and Temporal coordinate calls among services from one central definition.

## Related patterns

- [Observer](../observer/): distributes notifications to unknown subscribers; Mediator knows its colleagues and directs them. Colleagues often notify a mediator through observer-style events.
- [Facade](../facade/): simplifies access to a subsystem in one direction; a mediator coordinates two-way cooperation among peers.
- [Orchestration](../orchestration/): Mediator applied to services, with a central coordinator directing a workflow.
- [Message Broker](../message-broker/): an infrastructure mediator that routes messages between decoupled applications.
- [Process Manager](../process-manager/): a stateful mediator for multistep message flows.
- [Model-View-Presenter](../model-view-presenter/): the presenter mediates between view widgets and the model.
- [Command](../command/): colleagues can send command objects to the mediator, and in-process "mediator" libraries are essentially command dispatchers.
- [God Object](../god-object/): what a mediator becomes when it accumulates domain logic as well as coordination.

## References and further reading

- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The original catalog entry for Mediator, with the font dialog example.
- Eric Freeman and Elisabeth Robson, *Head First Design Patterns*, 2nd edition, O'Reilly Media, 2020. Covers Mediator in the appendix of leftover patterns.
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. See "Message Broker" and "Process Manager". <https://www.enterpriseintegrationpatterns.com/>
- Martin Fowler, "GUI Architectures", 2006. Traces how forms, controllers, and presenters coordinate widgets. <https://martinfowler.com/eaaDev/uiArchs.html>
- Martin Fowler, "Presentation Model", 2004. <https://martinfowler.com/eaaDev/PresentationModel.html>
- Jimmy Bogard, MediatR, an in-process mediator library for .NET. <https://github.com/jbogard/MediatR>
- Refactoring.Guru, "Mediator". <https://refactoring.guru/design-patterns/mediator>
- Wikipedia, "Mediator pattern". <https://en.wikipedia.org/wiki/Mediator_pattern>
