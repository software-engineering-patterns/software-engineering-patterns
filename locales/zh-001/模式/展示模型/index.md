---
title: 展示模型
slug: 展示模型
category: user-interface
kind: pattern
summary: 用一个独立于任何用户界面工具包的类来表示一个界面的状态和行为，并让实际的视图保持为一个与它同步的薄层。
aliases:
  - 应用程序模型
  - Application Model
tags:
  - user-interface
  - presentation
  - testability
  - separation-of-concerns
related:
  - 模型-视图-视图模型
  - 模型-视图-展示器
  - 被动视图
  - 模型-视图-控制器
  - 谦卑对象
  - 观察者模式
  - 数据传输对象
---
# 展示模型

## 概要

展示模型是一个对一个界面进行建模的普通类：它所显示的值、哪些控件被启用、选中了什么，以及当用户采取行动时会发生什么。它对控件一无所知。真实的视图是一个薄外壳，它把值从展示模型复制到控件中，并把用户的修改发送回去。因为界面的逻辑位于一个普通的对象中，所以你可以在没有用户界面的情况下测试它。

## 别名

应用程序模型（Application Model），这是 VisualWorks Smalltalk 对一个类似思想的较早称呼。[模型-视图-视图模型](../模型-视图-视图模型/)是针对拥有数据绑定引擎的平台而特化的同一个模式，而它的“视图模型”就是换了一个名字的展示模型。

## 意图

把一个视图的状态和行为提取到一个独立于工具包的模型类中，使视图成为那个类在屏幕上的一个投影，而逻辑可以被测试和复用。

## 问题

考虑一个诊所排班系统中的预约对话框。接待员挑选一位医师，这会加载那位医师在所选日期的空闲时段。挑选一个时段会显示它的时长。一个“发送提醒”复选框会启用一个下拉列表，用于选择在预约之前多久发送提醒，但这个下拉列表只提供能放在时段之前的提前时间（对于一个三小时后的预约，没有“提前 24 小时”）。当选中了一个时段，并且如果请求了短信提醒、患者在档案中有一个电话号码时，“预约”按钮才会被启用。对话框的标题显示为“与 Okafor 医生预约”，或者在没有选择任何人时显示为“预约”。

这些规则都不是领域规则；诊所的排班引擎并不关心一个下拉列表是否被启用。它们是关于这个界面的规则。把它们放在控件的事件处理器中，你就会得到通常的结果：“预约按钮是否被启用”的逻辑分散在五个变化处理器中，每一个都以略有不同的方式重新计算它，而测试它意味着要驱动一个真实的对话框。

[模型-视图-展示器](../模型-视图-展示器/)通过让一个展示器把每一次变化都推送到一个视图接口中来解决这个问题。这行得通，但对于一个有这么多相互依赖状态的界面，展示器会变成一串“在 X 变化之后，调用 setY、setZ 和 setW”的语句。你更希望有一个对象，它本身就是界面的状态，任何视图都可以读取它。

## 背景与制约因素

- **界面状态比领域状态更丰富。** 选择、启用状态、可见性和显示文本只是因为界面而存在。
- **这种状态需要测试。** 启用规则和过滤规则经常出问题，而隔离地测试它们很廉价。
- **视图必须保持同步。** 总得有东西在展示模型和控件之间复制状态，而这段代码必须放在某个地方。
- **模型必须保持不依赖于工具包。** 一旦它引用了一个控件类型，它就不再是可测试或可复用的了。
- **并非每一个平台都有绑定。** 没有绑定引擎时，同步是手写的；有了绑定引擎，其中的大部分就会消失。

## 解决方案

为每一个界面（或每一个重要的面板）创建一个展示模型。它以可以直接显示的形式持有视图所显示的全部数据的一份副本，外加视图所需要的每一个标志（启用、可见、选中），并为每一个用户动作暴露方法。它与领域模型和服务交谈，以进行加载和保存。

参与者有：

- **领域模型**：排班引擎、患者记录等等。对界面一无所知。
- **展示模型**：视图的一个抽象。它把界面状态持有为普通的属性，派生出诸如 `canBook` 之类的标志，并暴露诸如 `selectPractitioner` 之类的动作。它引用领域模型，而从不引用视图。
- **视图**：控件加上同步代码。它把用户输入写入展示模型，调用它的动作，并根据它的属性刷新控件。

有意思的设计决策在于同步代码放在哪里。Fowler 描述了两种选择。通常的选择是把它放在视图中：视图引用展示模型，并在每一个用户事件之后把整个状态读回来（一种“刷新一切”的方法）。另一种选择是把它放在展示模型中，这样展示模型就需要一个对视图的引用；这很少值得，因为它重新引入了这个模式本来要消除的耦合。如果你的平台有一个绑定引擎，绑定器会替你进行同步，而你就来到了 MVVM。

这是与 MVP 的关键区别。在 MVP 中，视图被告知要显示什么；在展示模型中，视图主动询问。展示模型并不知道有多少个视图在读取它，以及它们是如何读取的。

## 结构

```mermaid
flowchart LR
    User((User)) -- edits, clicks --> View
    View -- writes input, calls actions --> PM[Presentation model]
    View -- reads state on refresh --> PM
    PM -- loads, saves --> Domain[Domain model and services]
```

视图持有对展示模型的一个引用，而展示模型持有对领域的一个引用。没有从展示模型指向视图的箭头。在每一个用户动作之后，视图调用展示模型，然后根据它刷新自己的控件。展示模型还可以选择发出一个单独的“已变化”事件（一个[观察者模式](../观察者模式/)），使视图在异步加载之后也会刷新。

## 示例

预约对话框的展示模型持有界面的全部状态和规则。它格式化时间、过滤提醒选项，并决定什么被启用，而不引用任何控件。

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

视图引用展示模型，把输入写入它，并根据它刷新每一个控件。这种“刷新一切”的方法很简单，也很难出错。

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

测试直接读取展示模型的属性；不涉及任何视图。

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

## 何时使用

- 一个界面有丰富的、相互依赖的状态（启用状态、过滤、派生的标签），而你希望在没有用户界面的情况下测试它。
- 你想要一个界面的、独立于视图的表示，可以被好几个视图或好几个工具包共享。
- 你的平台缺少绑定引擎，但你更希望由视图拉取状态，而不是由一个展示器推送状态。
- 你正在不同的用户界面工具包之间迁移，并希望界面逻辑能在迁移中存活下来。
- 你想把一个界面当作一个单一的状态对象来推理，例如为了保存和恢复一个填写了一半的表单。

## 何时不使用

- 你的平台有数据绑定：使用[模型-视图-视图模型](../模型-视图-视图模型/)，它就是这个模式加上平台的绑定器。
- 你需要对每一次控件更新拥有绝对的控制，例如为了让变化带有动画。[被动视图](../被动视图/)让一个展示器能够准确地决定什么发生变化以及何时变化。
- 界面很简单。一个与三个字段一一对应的展示模型纯粹是额外开销。
- 你根据不可变的状态进行渲染（Elm、带有 reducer 的 React）。[模型-视图-更新](../模型-视图-更新/)在没有可变同步的情况下提供了同样的可测试性。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 所有界面状态和规则都可以在一个普通的类中进行测试 | 没有绑定器时需要手写同步代码 |
| 视图很薄，并且是特定于工具包的 | 以界面的形式复制了领域数据，必须让它保持最新 |
| 好几个视图可以共享一个展示模型 | 对于大型界面，“刷新一切”可能会很慢 |
| 很容易保存、恢复或检查界面状态 | 可变的共享状态会招致视图之间意外的耦合 |
| 与 MVP 不同，没有需要维护的视图接口 | 视图中的同步代码本身是未经测试的 |

核心矛盾在于同步位于哪里以及它的代价有多高。展示模型通过把逻辑移出视图让它变得可测试，但仍然得有东西在展示模型和控件之间复制状态。没有绑定器时，那段代码位于视图中，未经测试。让它保持机械性（没有条件，只是“把属性复制到控件”），使它显然是正确的，并且在性能剖析说明需要改变之前，优先使用“刷新一切”的方法。

## 实现要点

- **对界面而不是领域进行建模。** 诸如 `isReminderPickerEnabled` 和 `slotLabels` 之类的属性属于这里；预约规则属于领域模型。
- **对派生的状态使用计算属性。** 像 `canBook` 这样的 getter 不可能失去同步，因为它们在每一次读取时都会被计算。
- **优先拉取而不是推送。** 让视图在每一个事件之后向展示模型询问一切。对于异步更新，一个粗粒度的“已变化”通知就足够了。
- **防范异步响应。** `selectPractitioner` 中的过时答复检查，能防止一位医师的时段出现在另一位医师的名下。
- **不要引用视图。** Fowler 允许把同步代码保留在展示模型中这种替代方案，但它会带回耦合，所以把它当作一个例外。
- **注入时间和服务。** 示例中的 `now` 函数让依赖于时间的规则变得可测试。

## 已知应用

- VisualWorks Smalltalk 的应用程序模型，Fowler 在“GUI Architectures”中把它描述为一个先驱。
- 面向 Java Swing 的 JGoodies Binding，它围绕展示模型和值模型构建。
- WPF、.NET MAUI 和 Android Jetpack 中的模型-视图-视图模型，它就是展示模型加上一个绑定引擎，正如 John Gossman 在引入它时所描述的那样。

## 相关模式

- [模型-视图-视图模型](../模型-视图-视图模型/)：针对提供了数据绑定的平台而特化的展示模型。
- [模型-视图-展示器](../模型-视图-展示器/)：把同样的逻辑保留在视图之外，但展示器通过一个视图接口推送更新。
- [被动视图](../被动视图/)：在同步问题上的相反选择：展示器完成全部的同步，而视图完全是惰性的。
- [模型-视图-控制器](../模型-视图-控制器/)：前身，在那里视图直接观察领域模型，而视图状态留在视图中。
- [谦卑对象](../谦卑对象/)：测试策略；难以测试的视图被缩减为机械性的复制。
- [观察者模式](../观察者模式/)：展示模型宣布异步变化的方式。
- [数据传输对象](../数据传输对象/)：另一种“为一个消费者塑形的模型”，用于跨越进程边界，而不是用于界面行为。

## 参考文献与延伸阅读

- Martin Fowler，“Presentation Model”，martinfowler.com，2004 年。<https://martinfowler.com/eaaDev/PresentationModel.html>
- Martin Fowler，“GUI Architectures”，martinfowler.com，2006 年。<https://martinfowler.com/eaaDev/uiArchs.html>
- Martin Fowler，“Separated Presentation”，martinfowler.com，2006 年。<https://martinfowler.com/eaaDev/SeparatedPresentation.html>
- John Gossman，“Introduction to Model/View/ViewModel pattern for building WPF apps”，Microsoft 博客，2005 年。<https://learn.microsoft.com/en-us/archive/blogs/johngossman/introduction-to-modelviewviewmodel-pattern-for-building-wpf-apps>
- Josh Smith，“WPF Apps With The Model-View-ViewModel Design Pattern”，*MSDN Magazine*，2009 年 2 月。<https://learn.microsoft.com/en-us/archive/msdn-magazine/2009/february/patterns-wpf-apps-with-the-model-view-viewmodel-design-pattern>
- Martin Fowler，“Passive View”，martinfowler.com，2006 年。<https://martinfowler.com/eaaDev/PassiveScreen.html>
- JGoodies。<https://www.jgoodies.com/>
- Gerard Meszaros，*xUnit Test Patterns: Refactoring Test Code*，Addison-Wesley，2007 年，“Humble Object”。<http://xunitpatterns.com/Humble%20Object.html>
