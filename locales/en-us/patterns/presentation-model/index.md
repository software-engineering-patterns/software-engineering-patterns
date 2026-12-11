---
title: Presentation Model
slug: presentation-model
category: user-interface
kind: pattern
summary: Represent the state and behavior of a screen in a class that is independent of any user interface toolkit, and keep the actual view as a thin layer that synchronizes with it.
aliases:
  - Application Model
tags:
  - user-interface
  - presentation
  - testability
  - separation-of-concerns
related:
  - model-view-viewmodel
  - model-view-presenter
  - passive-view
  - model-view-controller
  - humble-object
  - observer
  - data-transfer-object
---

# Presentation Model

## Summary

A Presentation Model is an ordinary class that models a screen: the values it displays, which controls are enabled, what is selected, and what happens when the user acts. It knows nothing about widgets. The real view is a thin shell that copies values from the presentation model into widgets and sends user changes back. Because the screen's logic lives in a plain object, you can test it without a user interface.

## Also known as

Application Model, the older VisualWorks Smalltalk name for a similar idea. [Model-View-ViewModel](../model-view-viewmodel/) is the same pattern specialized for platforms with a data-binding engine, and its "view model" is a presentation model under another name.

## Intent

Pull the state and behavior of a view out into a model class that is independent of the toolkit, so that the view becomes a projection of that class onto the screen, and the logic can be tested and reused.

## Problem

Consider an appointment booking dialog in a clinic scheduling system. The receptionist picks a practitioner, which loads that practitioner's free slots for the chosen day. Picking a slot shows its length. A "Send reminder" checkbox enables a dropdown for how long before the appointment to send it, but the dropdown only offers lead times that fit before the slot (no "24 hours before" for an appointment in three hours). The Book button is enabled when a slot is selected and the patient has a phone number on file if a text reminder is requested. The dialog title reads "Book with Dr. Okafor" or "Book appointment" when nobody is chosen.

None of those rules are domain rules; the clinic's scheduling engine does not care whether a dropdown is enabled. They are rules about this screen. Put them in widget event handlers and you get the usual result: the logic for "is Book enabled" is spread across five change handlers, each recomputing it slightly differently, and testing it means driving a real dialog.

[Model-View-Presenter](../model-view-presenter/) solves this by having a presenter push every change into a view interface. That works, but for a screen with this much interdependent state, the presenter turns into a list of "after X changes, call setY, setZ, and setW" statements. You would rather have one object that simply is the state of the screen, which any view can read.

## Context and forces

- **Screen state is richer than domain state.** Selection, enablement, visibility, and display text exist only because of the screen.
- **That state needs tests.** Enablement and filtering rules break often and are cheap to test in isolation.
- **Views must stay in sync.** Something has to copy state between the presentation model and the widgets, and that code has to live somewhere.
- **The model must stay toolkit-free.** The moment it references a widget type, it is no longer testable or reusable.
- **Not every platform binds.** Without a binding engine, synchronization is hand-written; with one, much of it disappears.

## Solution

Create one presentation model per screen (or per significant panel). It holds a copy of all the data the view shows, in display-ready form, plus every flag the view needs (enabled, visible, selected), and it exposes methods for every user action. It talks to the domain model and services to load and save.

The participants are:

- **Domain model**: the scheduling engine, patient records, and so on. Unaware of screens.
- **Presentation model**: an abstraction of the view. It holds screen state as plain properties, derives flags such as `canBook`, and exposes actions such as `selectPractitioner`. It references the domain model, never the view.
- **View**: the widgets plus synchronization code. It writes user input into the presentation model, invokes its actions, and refreshes widgets from its properties.

The interesting design decision is where synchronization code lives. Fowler describes both options. The usual choice is to put it in the view: the view references the presentation model, and after each user event it reads the whole state back (a "refresh everything" approach). The alternative puts it in the presentation model, which then needs a reference to the view; that is rarely worth it, since it reintroduces the coupling the pattern is meant to remove. If your platform has a binding engine, the binder does the synchronization for you, and you have arrived at MVVM.

This is the key difference from MVP. In MVP the view is told what to display; in Presentation Model the view asks. The presentation model has no idea how many views read it, or how.

## Structure

```mermaid
flowchart LR
    User((User)) -- edits, clicks --> View
    View -- writes input, calls actions --> PM[Presentation model]
    View -- reads state on refresh --> PM
    PM -- loads, saves --> Domain[Domain model and services]
```

The view holds a reference to the presentation model and the presentation model holds a reference to the domain. There is no arrow from the presentation model to the view. After each user action the view calls into the presentation model and then refreshes its widgets from it. Optionally, the presentation model raises a single "changed" event (an [Observer](../observer/)) so the view also refreshes after asynchronous loads.

## Example

The presentation model for the booking dialog holds all the screen's state and rules. It formats times, filters reminder options, and decides what is enabled, with no reference to any widget.

```typescript
export interface Practitioner { id: string; name: string }
export interface Slot { start: Date; minutes: number }
export interface Patient { id: string; name: string; phone: string | null }

export interface SchedulingService {
  practitioners(): Promise<Practitioner[]>;
  freeSlots(practitionerId: string, day: Date): Promise<Slot[]>;
  book(request: { practitionerId: string; patientId: string; start: Date; reminderMinutesBefore: number | null }): Promise<{ confirmation: string }>;
}

const REMINDER_OPTIONS = [15, 60, 24 * 60] as const;
const timeFormat = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

export class BookingPresentationModel {
  practitioners: Practitioner[] = [];
  slots: Slot[] = [];
  selectedPractitionerId: string | null = null;
  selectedSlotIndex: number | null = null;
  sendReminder = false;
  reminderMinutesBefore: number = REMINDER_OPTIONS[1];
  isBusy = false;
  message: string | null = null;

  private readonly listeners = new Set<() => void>();

  constructor(private readonly service: SchedulingService, private readonly patient: Patient, private readonly day: Date, private readonly now: () => Date = () => new Date()) {}

  onChange(listener: () => void): void { this.listeners.add(listener); }
  private changed(): void { this.listeners.forEach((l) => l()); }

  // Derived, display-ready state
  get title(): string {
    const p = this.practitioners.find((x) => x.id === this.selectedPractitionerId);
    return p ? `Book with ${p.name}` : "Book appointment";
  }
  get slotLabels(): string[] {
    return this.slots.map((s) => `${timeFormat.format(s.start)} (${s.minutes} min)`);
  }
  get selectedSlot(): Slot | null {
    return this.selectedSlotIndex === null ? null : this.slots[this.selectedSlotIndex] ?? null;
  }
  get reminderOptions(): Array<{ minutes: number; label: string }> {
    const slot = this.selectedSlot;
    const minutesUntil = slot ? (slot.start.getTime() - this.now().getTime()) / 60_000 : Infinity;
    return REMINDER_OPTIONS.filter((m) => m < minutesUntil).map((m) => ({ minutes: m, label: m >= 60 ? `${m / 60} hour(s) before` : `${m} minutes before` }));
  }
  get isReminderPickerEnabled(): boolean {
    return this.sendReminder && this.reminderOptions.length > 0;
  }
  get phoneWarning(): string | null {
    return this.sendReminder && !this.patient.phone ? `${this.patient.name} has no phone number on file.` : null;
  }
  get canBook(): boolean {
    return !this.isBusy && this.selectedSlot !== null && this.phoneWarning === null;
  }

  // Actions
  async load(): Promise<void> {
    this.practitioners = await this.service.practitioners();
    this.changed();
  }

  async selectPractitioner(id: string): Promise<void> {
    this.selectedPractitionerId = id;
    this.selectedSlotIndex = null;
    this.slots = [];
    this.isBusy = true;
    this.changed();
    try {
      const slots = await this.service.freeSlots(id, this.day);
      if (this.selectedPractitionerId === id) this.slots = slots; // ignore stale replies
    } finally {
      this.isBusy = false;
      this.changed();
    }
  }

  selectSlot(index: number | null): void {
    this.selectedSlotIndex = index;
    const allowed = this.reminderOptions.map((o) => o.minutes);
    if (!allowed.includes(this.reminderMinutesBefore)) this.reminderMinutesBefore = allowed.at(-1) ?? REMINDER_OPTIONS[0];
  }

  async book(): Promise<void> {
    const slot = this.selectedSlot;
    if (!this.canBook || !slot || !this.selectedPractitionerId) return;
    this.isBusy = true;
    this.changed();
    try {
      const { confirmation } = await this.service.book({
        practitionerId: this.selectedPractitionerId,
        patientId: this.patient.id,
        start: slot.start,
        reminderMinutesBefore: this.isReminderPickerEnabled ? this.reminderMinutesBefore : null,
      });
      this.message = `Booked. Confirmation ${confirmation}.`;
    } catch {
      this.message = "That slot was just taken. Pick another.";
    } finally {
      this.isBusy = false;
      this.changed();
    }
  }
}
```

The view references the presentation model, writes input into it, and refreshes every widget from it. This "refresh all" approach is simple and hard to get wrong.

```typescript
function queryElements(root: HTMLElement) {
  return {
    title: root.querySelector<HTMLElement>("h2")!,
    practitioner: root.querySelector<HTMLSelectElement>("#practitioner")!,
    slot: root.querySelector<HTMLSelectElement>("#slot")!,
    reminder: root.querySelector<HTMLInputElement>("#send-reminder")!,
    reminderLead: root.querySelector<HTMLSelectElement>("#reminder-lead")!,
    warning: root.querySelector<HTMLElement>(".warning")!,
    message: root.querySelector<HTMLElement>(".message")!,
    book: root.querySelector<HTMLButtonElement>("#book")!,
  };
}

export class BookingDialogView {
  private readonly el: ReturnType<typeof queryElements>;

  constructor(root: HTMLElement, private readonly model: BookingPresentationModel) {
    this.el = queryElements(root);
    model.onChange(() => this.refresh());
    this.el.practitioner.addEventListener("change", () => void model.selectPractitioner(this.el.practitioner.value));
    this.el.slot.addEventListener("change", () => { model.selectSlot(this.el.slot.value === "" ? null : Number(this.el.slot.value)); this.refresh(); });
    this.el.reminder.addEventListener("change", () => { model.sendReminder = this.el.reminder.checked; this.refresh(); });
    this.el.reminderLead.addEventListener("change", () => { model.reminderMinutesBefore = Number(this.el.reminderLead.value); this.refresh(); });
    this.el.book.addEventListener("click", () => void model.book());
    this.refresh();
  }

  private refresh(): void {
    const m = this.model;
    this.el.title.textContent = m.title;
    fillSelect(this.el.practitioner, m.practitioners.map((p) => [p.id, p.name]), m.selectedPractitionerId);
    fillSelect(this.el.slot, m.slotLabels.map((label, i) => [String(i), label]), m.selectedSlotIndex === null ? null : String(m.selectedSlotIndex));
    this.el.reminder.checked = m.sendReminder;
    fillSelect(this.el.reminderLead, m.reminderOptions.map((o) => [String(o.minutes), o.label]), String(m.reminderMinutesBefore));
    this.el.reminderLead.disabled = !m.isReminderPickerEnabled;
    this.el.warning.textContent = m.phoneWarning ?? "";
    this.el.message.textContent = m.message ?? "";
    this.el.book.disabled = !m.canBook;
  }
}

function fillSelect(select: HTMLSelectElement, options: Array<[string, string]>, selected: string | null): void {
  select.replaceChildren(new Option("Choose...", ""), ...options.map(([value, label]) => new Option(label, value)));
  select.value = selected ?? "";
}
```

Tests read the presentation model's properties directly; no view is involved.

```typescript
const fixedNow = new Date("2026-03-02T09:00:00");
const service: SchedulingService = {
  practitioners: async () => [{ id: "p1", name: "Dr. Okafor" }],
  freeSlots: async () => [{ start: new Date("2026-03-02T11:00:00"), minutes: 30 }],
  book: async () => ({ confirmation: "C-42" }),
};
const pmUnderTest = new BookingPresentationModel(service, { id: "pt9", name: "Sam Lee", phone: null }, fixedNow, () => fixedNow);
await pmUnderTest.load();
await pmUnderTest.selectPractitioner("p1");
pmUnderTest.selectSlot(0);
pmUnderTest.sendReminder = true;
console.assert(pmUnderTest.title === "Book with Dr. Okafor");
console.assert(pmUnderTest.reminderOptions.every((o) => o.minutes < 120)); // 24-hour option filtered out
console.assert(!pmUnderTest.canBook && pmUnderTest.phoneWarning !== null);
```

## When to use

- A screen has rich, interdependent state (enablement, filtering, derived labels) that you want to test without a user interface.
- You want a view-independent representation of a screen that several views, or several toolkits, can share.
- Your platform lacks a binding engine but you prefer the view to pull state rather than have a presenter push it.
- You are migrating between user interface toolkits and want the screen logic to survive the move.
- You want to reason about a screen as a single state object, for example to save and restore a half-filled form.

## When to not use

- Your platform has data binding: use [Model-View-ViewModel](../model-view-viewmodel/), which is this pattern plus the platform's binder.
- You need absolute control over every widget update, for example to animate changes. [Passive View](../passive-view/) lets a presenter decide exactly what changes and when.
- The screen is simple. A presentation model that mirrors three fields one for one is pure overhead.
- You render from immutable state (Elm, React with reducers). [Model-View-Update](../model-view-update/) gives the same testability without mutable synchronization.

## Trade-offs

| Pros | Cons |
| --- | --- |
| All screen state and rules are testable in a plain class | Hand-written synchronization code without a binder |
| The view is thin and toolkit-specific | Duplicates domain data in screen form, which must be kept fresh |
| Several views can share one presentation model | "Refresh everything" can be slow for large screens |
| Easy to save, restore, or inspect screen state | Mutable shared state invites accidental coupling between views |
| No view interface to maintain, unlike MVP | Synchronization code in the view is itself untested |

The central tension is where synchronization lives and how much it costs. Presentation Model makes logic testable by moving it out of the view, but something still has to copy state between the presentation model and the widgets. Without a binder, that code sits in the view, untested. Keep it mechanical (no conditions, just "copy property to widget") so that it is obviously correct, and prefer a "refresh everything" approach until profiling says otherwise.

## Implementation notes

- **Model the screen, not the domain.** Properties such as `isReminderPickerEnabled` and `slotLabels` belong here; booking rules belong in the domain model.
- **Use computed properties for derived state.** Getters like `canBook` cannot get out of sync because they are computed on every read.
- **Prefer pull over push.** Let the view ask the presentation model for everything after each event. One coarse "changed" notification is enough for asynchronous updates.
- **Guard asynchronous responses.** The stale-reply check in `selectPractitioner` prevents slots for one practitioner from appearing under another.
- **Do not reference the view.** Fowler allows the alternative of keeping synchronization code in the presentation model, but it brings back the coupling, so treat it as an exception.
- **Inject time and services.** The `now` function in the example makes time-dependent rules testable.

## Known uses

- VisualWorks Smalltalk's Application Model, described in Fowler's "GUI Architectures" as a precursor.
- JGoodies Binding for Java Swing, built around presentation models and value models.
- Model-View-ViewModel in WPF, .NET MAUI, and Android Jetpack, which is Presentation Model plus a binding engine, as John Gossman described when introducing it.

## Related patterns

- [Model-View-ViewModel](../model-view-viewmodel/): Presentation Model specialized for platforms that provide data binding.
- [Model-View-Presenter](../model-view-presenter/): keeps the same logic outside the view, but the presenter pushes updates through a view interface.
- [Passive View](../passive-view/): the opposite choice on synchronization: the presenter does all of it and the view is entirely inert.
- [Model-View-Controller](../model-view-controller/): the ancestor, where views observe the domain model directly and view state stays in the view.
- [Humble Object](../humble-object/): the testing strategy; the hard-to-test view is reduced to mechanical copying.
- [Observer](../observer/): how the presentation model can announce asynchronous changes.
- [Data Transfer Object](../data-transfer-object/): a different kind of "model shaped for a consumer", used across process boundaries rather than for screen behavior.

## References and further reading

- Martin Fowler, "Presentation Model", martinfowler.com, 2004. <https://martinfowler.com/eaaDev/PresentationModel.html>
- Martin Fowler, "GUI Architectures", martinfowler.com, 2006. <https://martinfowler.com/eaaDev/uiArchs.html>
- Martin Fowler, "Separated Presentation", martinfowler.com, 2006. <https://martinfowler.com/eaaDev/SeparatedPresentation.html>
- John Gossman, "Introduction to Model/View/ViewModel pattern for building WPF apps", Microsoft blog, 2005. <https://learn.microsoft.com/en-us/archive/blogs/johngossman/introduction-to-modelviewviewmodel-pattern-for-building-wpf-apps>
- Josh Smith, "WPF Apps With The Model-View-ViewModel Design Pattern", *MSDN Magazine*, February 2009. <https://learn.microsoft.com/en-us/archive/msdn-magazine/2009/february/patterns-wpf-apps-with-the-model-view-viewmodel-design-pattern>
- Martin Fowler, "Passive View", martinfowler.com, 2006. <https://martinfowler.com/eaaDev/PassiveScreen.html>
- JGoodies. <https://www.jgoodies.com/>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007, "Humble Object". <http://xunitpatterns.com/Humble%20Object.html>
