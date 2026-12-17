---
title: نموذج العرض التقديمي
slug: نموذج-العرض-التقديمي
category: user-interface
kind: pattern
summary: مثّل حالة الشاشة وسلوكها في صنف مستقل عن أي أداة واجهة مستخدم، وأبقِ العرض الفعلي طبقة رقيقة تتزامن معه.
aliases:
  - نموذج العرض التقديمي
  - نموذج التطبيق
  - Presentation Model
  - Application Model
tags:
  - user-interface
  - presentation
  - testability
  - separation-of-concerns
related:
  - النموذج-والعرض-ونموذج-العرض
  - النموذج-والعرض-والمقدِّم
  - العرض-السلبي
  - النموذج-والعرض-والمتحكم
  - الكائن-المتواضع
  - المراقب
  - كائن-نقل-البيانات
---
# نموذج العرض التقديمي

## ملخص

نموذج العرض التقديمي صنف عادي يمذج شاشة: القيم التي تعرضها، وأي عناصر التحكم مفعّلة، وما المحدد، وما يحدث حين يتصرف المستخدم. لا يعرف شيئًا عن عناصر الواجهة. والعرض الحقيقي غلاف رقيق ينسخ القيم من نموذج العرض التقديمي إلى عناصر الواجهة ويرسل تغييرات المستخدم عائدة. ولأن منطق الشاشة يعيش في كائن عادي، تستطيع اختباره دون واجهة مستخدم.

## أسماء أخرى

نموذج التطبيق (Application Model)، الاسم الأقدم في VisualWorks Smalltalk لفكرة مماثلة. و[النموذج والعرض ونموذج العرض](../النموذج-والعرض-ونموذج-العرض/) هو النمط نفسه مخصصًا للمنصات ذات محرك ربط بيانات، و«نموذج العرض» فيه نموذج عرض تقديمي باسم آخر.

## الغرض

سحب حالة العرض وسلوكه إلى صنف نموذج مستقل عن أداة الواجهة، حتى يصبح العرض إسقاطًا لذلك الصنف على الشاشة، ويمكن اختبار المنطق وإعادة استخدامه.

## المشكلة

تأمل مربع حوار حجز مواعيد في نظام جدولة عيادة. تختار موظفة الاستقبال ممارسًا، ما يحمّل الفترات المتاحة لذلك الممارس في اليوم المختار. ويُظهر اختيار فترة مدتها. ويفعّل مربع اختيار «أرسل تذكيرًا» قائمة منسدلة لمدى قبل الموعد يُرسل فيه، لكن القائمة لا تعرض إلا الفترات المسبقة التي تتسع قبل الموعد (لا «قبل 24 ساعة» لموعد بعد ثلاث ساعات). ويُفعَّل زر الحجز حين تُختار فترة ويكون للمريض رقم هاتف مسجل إن طُلب تذكير نصي. ويقرأ عنوان مربع الحوار «احجز مع د. أوكافور» أو «احجز موعدًا» حين لا يُختار أحد.

لا شيء من هذه القواعد قواعد نطاق؛ فمحرك الجدولة في العيادة لا يهتم هل قائمة منسدلة مفعّلة. إنها قواعد عن هذه الشاشة. ضعها في معالجات أحداث عناصر الواجهة فتحصل على النتيجة المعتادة: يتوزع منطق «هل الحجز مفعّل» عبر خمسة معالجات تغيير، يعيد كلٌّ منها حسابه بشكل مختلف قليلًا، واختباره يعني قيادة مربع حوار حقيقي.

يحل [النموذج والعرض والمقدِّم](../النموذج-والعرض-والمقدِّم/) هذا بجعل مقدّم يدفع كل تغيير إلى واجهة عرض. ذلك يعمل، لكن لشاشة بهذا القدر من الحالة المترابطة، يتحول المقدّم إلى قائمة عبارات «بعد تغير X، استدعِ setY، وsetZ، وsetW». وتفضّل امتلاك كائن واحد هو ببساطة حالة الشاشة، يستطيع أي عرض قراءته.

## السياق والقوى المؤثرة

- **حالة الشاشة أغنى من حالة النطاق.** الاختيار، والتفعيل، والظهور، ونص العرض موجودة فقط بسبب الشاشة.
- **تحتاج تلك الحالة اختبارات.** تنكسر قواعد التفعيل والتصفية كثيرًا ورخيصة الاختبار بمعزل.
- **يجب أن تبقى العروض متزامنة.** شيء ما يجب أن ينسخ الحالة بين نموذج العرض التقديمي وعناصر الواجهة، ويجب أن يعيش ذلك الكود في مكان ما.
- **يجب أن يبقى النموذج خاليًا من أداة الواجهة.** لحظة يشير إلى نوع عنصر واجهة، لا يعود قابلًا للاختبار أو إعادة الاستخدام.
- **ليست كل منصة تربط.** دون محرك ربط، تُكتب المزامنة يدويًا؛ ومع واحد، يختفي معظمها.

## الحل

أنشئ نموذج عرض تقديمي واحدًا لكل شاشة (أو لكل لوحة مهمة). يحمل نسخة من كل البيانات التي يُظهرها العرض، بصيغة جاهزة للإظهار، إضافة إلى كل علم يحتاجه العرض (مفعّل، وظاهر، ومحدد)، ويكشف دوال لكل إجراء مستخدم. ويتحدث إلى نموذج النطاق والخدمات للتحميل والحفظ.

المشاركون:

- **نموذج النطاق**: محرك الجدولة، وسجلات المرضى، وهكذا. غير واعٍ بالشاشات.
- **نموذج العرض التقديمي**: تجريد للعرض. يحمل حالة الشاشة خصائص عادية، ويشتق أعلامًا مثل `canBook`، ويكشف إجراءات مثل `selectPractitioner`. يشير إلى نموذج النطاق، لا إلى العرض أبدًا.
- **العرض**: عناصر الواجهة زائد كود المزامنة. يكتب مدخلات المستخدم في نموذج العرض التقديمي، ويستدعي إجراءاته، ويحدّث عناصر الواجهة من خصائصه.

قرار التصميم المثير للاهتمام هو مكان عيش كود المزامنة. يصف Fowler الخيارين. الخيار المعتاد وضعه في العرض: يشير العرض إلى نموذج العرض التقديمي، وبعد كل حدث مستخدم يقرأ الحالة كاملة عائدة (مقاربة «حدّث كل شيء»). ويضعه البديل في نموذج العرض التقديمي، الذي يحتاج حينها مرجعًا للعرض؛ ونادرًا ما يستحق ذلك، إذ يعيد الاقتران الذي يُقصد بالنمط إزالته. وإن كان لمنصتك محرك ربط، يقوم الرابط بالمزامنة نيابة عنك، وتكون قد وصلت إلى MVVM.

هذا الفرق المفتاحي عن MVP. في MVP يُقال للعرض ما يُظهره؛ وفي نموذج العرض التقديمي يسأل العرض. ولا يعرف نموذج العرض التقديمي كم عرضًا يقرؤه، أو كيف.

## البنية

```mermaid
flowchart LR
    User((User)) -- edits, clicks --> View
    View -- writes input, calls actions --> PM[Presentation model]
    View -- reads state on refresh --> PM
    PM -- loads, saves --> Domain[Domain model and services]
```

يحمل العرض مرجعًا لنموذج العرض التقديمي ويحمل نموذج العرض التقديمي مرجعًا للنطاق. ولا يوجد سهم من نموذج العرض التقديمي إلى العرض. وبعد كل إجراء مستخدم يستدعي العرض نموذج العرض التقديمي ثم يحدّث عناصر واجهته منه. واختياريًا، يطلق نموذج العرض التقديمي حدث «تغيّر» واحدًا ([المراقب](../المراقب/)) فيتحدث العرض أيضًا بعد التحميلات غير المتزامنة.

## مثال

يحمل نموذج العرض التقديمي لمربع حوار الحجز كل حالة الشاشة وقواعدها. ينسق الأوقات، ويصفّي خيارات التذكير، ويقرر ما هو مفعّل، دون مرجع لأي عنصر واجهة.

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

يشير العرض إلى نموذج العرض التقديمي، ويكتب المدخلات فيه، ويحدّث كل عنصر واجهة منه. ومقاربة «حدّث الكل» هذه بسيطة وصعبة الخطأ.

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

تقرأ الاختبارات خصائص نموذج العرض التقديمي مباشرة؛ ولا يشارك أي عرض.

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

## متى تستخدمه

- للشاشة حالة غنية مترابطة (التفعيل، والتصفية، والملصقات المشتقة) تريد اختبارها دون واجهة مستخدم.
- تريد تمثيلًا للشاشة مستقلًا عن العرض تستطيع عدة عروض، أو عدة أدوات واجهة، مشاركته.
- تفتقر منصتك إلى محرك ربط لكنك تفضّل أن يسحب العرض الحالة على أن يدفعها مقدّم.
- تنتقل بين أدوات واجهات المستخدم وتريد أن ينجو منطق الشاشة من الانتقال.
- تريد الاستدلال على الشاشة كائن حالة واحدًا، مثلًا لحفظ نموذج نصف مملوء واستعادته.

## متى لا تستخدمه

- لمنصتك ربط بيانات: استخدم [النموذج والعرض ونموذج العرض](../النموذج-والعرض-ونموذج-العرض/)، الذي هو هذا النمط زائد رابط المنصة.
- تحتاج تحكمًا مطلقًا في كل تحديث لعنصر واجهة، مثلًا لتحريك التغييرات. يدع [العرض السلبي](../العرض-السلبي/) مقدّمًا يقرر بالضبط ما يتغير ومتى.
- الشاشة بسيطة. نموذج العرض التقديمي الذي يعكس ثلاثة حقول واحدًا بواحد عبء محض.
- تعرض من حالة غير قابلة للتغيير (Elm، وReact مع المختزِلات). يعطي [النموذج والعرض والتحديث](../النموذج-والعرض-والتحديث/) قابلية الاختبار نفسها دون مزامنة قابلة للتغيير.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| كل حالة الشاشة وقواعدها قابلة للاختبار في صنف عادي | كود مزامنة مكتوب يدويًا دون رابط |
| العرض رقيق وخاص بأداة الواجهة | يكرر بيانات النطاق بصيغة الشاشة، ويجب إبقاؤها حديثة |
| تستطيع عدة عروض مشاركة نموذج عرض تقديمي واحد | قد يكون «حدّث كل شيء» بطيئًا للشاشات الكبيرة |
| سهل حفظ حالة الشاشة، أو استعادتها، أو فحصها | تدعو الحالة المشتركة القابلة للتغيير إلى اقتران عرضي بين العروض |
| لا واجهة عرض للصيانة، بخلاف MVP | كود المزامنة في العرض هو نفسه غير مختبر |

التوتر المحوري في مكان عيش المزامنة وكلفتها. يجعل نموذج العرض التقديمي المنطق قابلًا للاختبار بنقله خارج العرض، لكن شيئًا ما لا يزال يجب أن ينسخ الحالة بين نموذج العرض التقديمي وعناصر الواجهة. دون رابط، يجلس ذلك الكود في العرض، غير مختبر. أبقِه آليًا (بلا شروط، فقط «انسخ الخاصية إلى عنصر الواجهة») حتى يكون صحيحًا بوضوح، وفضّل مقاربة «حدّث كل شيء» حتى يقول التحليل خلاف ذلك.

## ملاحظات التنفيذ

- **مذج الشاشة، لا النطاق.** خصائص مثل `isReminderPickerEnabled` و`slotLabels` تنتمي هنا؛ وقواعد الحجز تنتمي إلى نموذج النطاق.
- **استخدم الخصائص المحسوبة للحالة المشتقة.** لا تستطيع دوال القراءة مثل `canBook` الخروج عن التزامن لأنها تُحسب مع كل قراءة.
- **فضّل السحب على الدفع.** دع العرض يسأل نموذج العرض التقديمي عن كل شيء بعد كل حدث. ويكفي إخطار «تغيّر» خشن واحد للتحديثات غير المتزامنة.
- **احرس الاستجابات غير المتزامنة.** يمنع فحص الإجابة القديمة في `selectPractitioner` فترات ممارس من الظهور تحت آخر.
- **لا تشر إلى العرض.** يسمح Fowler ببديل إبقاء كود المزامنة في نموذج العرض التقديمي، لكنه يعيد الاقتران، فعامله استثناءً.
- **احقن الوقت والخدمات.** تجعل دالة `now` في المثال القواعد المعتمدة على الوقت قابلة للاختبار.

## استخدامات معروفة

- نموذج التطبيق في VisualWorks Smalltalk، الموصوف في «GUI Architectures» لـFowler سلفًا.
- JGoodies Binding لـJava Swing، المبنية حول نماذج العرض التقديمي ونماذج القيم.
- النموذج-العرض-نموذج العرض في WPF، و.NET MAUI، وAndroid Jetpack، وهو نموذج العرض التقديمي زائد محرك ربط، كما وصفه John Gossman عند تقديمه.

## أنماط ذات صلة

- [النموذج والعرض ونموذج العرض](../النموذج-والعرض-ونموذج-العرض/): نموذج العرض التقديمي مخصصًا للمنصات التي توفر ربط البيانات.
- [النموذج والعرض والمقدِّم](../النموذج-والعرض-والمقدِّم/): يبقي المنطق نفسه خارج العرض، لكن المقدّم يدفع التحديثات عبر واجهة عرض.
- [العرض السلبي](../العرض-السلبي/): الخيار المعاكس في المزامنة: يقوم المقدّم بها كلها والعرض خامل تمامًا.
- [النموذج والعرض والمتحكم](../النموذج-والعرض-والمتحكم/): السلف، حيث تراقب العروض نموذج النطاق مباشرة وتبقى حالة العرض في العرض.
- [الكائن المتواضع](../الكائن-المتواضع/): استراتيجية الاختبار؛ يُختزل العرض الصعب الاختبار إلى نسخ آلي.
- [المراقب](../المراقب/): كيف يستطيع نموذج العرض التقديمي إعلان التغييرات غير المتزامنة.
- [كائن نقل البيانات](../كائن-نقل-البيانات/): نوع مختلف من «النموذج المشكّل لمستهلك»، يُستخدم عبر حدود العمليات لا لسلوك الشاشة.

## المراجع وقراءات إضافية

- Martin Fowler، «Presentation Model»، martinfowler.com، 2004. <https://martinfowler.com/eaaDev/PresentationModel.html>
- Martin Fowler، «GUI Architectures»، martinfowler.com، 2006. <https://martinfowler.com/eaaDev/uiArchs.html>
- Martin Fowler، «Separated Presentation»، martinfowler.com، 2006. <https://martinfowler.com/eaaDev/SeparatedPresentation.html>
- John Gossman، «Introduction to Model/View/ViewModel pattern for building WPF apps»، مدونة Microsoft، 2005. <https://learn.microsoft.com/en-us/archive/blogs/johngossman/introduction-to-modelviewviewmodel-pattern-for-building-wpf-apps>
- Josh Smith، «WPF Apps With The Model-View-ViewModel Design Pattern»، *MSDN Magazine*، فبراير 2009. <https://learn.microsoft.com/en-us/archive/msdn-magazine/2009/february/patterns-wpf-apps-with-the-model-view-viewmodel-design-pattern>
- Martin Fowler، «Passive View»، martinfowler.com، 2006. <https://martinfowler.com/eaaDev/PassiveScreen.html>
- JGoodies. <https://www.jgoodies.com/>
- Gerard Meszaros، *xUnit Test Patterns: Refactoring Test Code*، Addison-Wesley، 2007، «Humble Object». <http://xunitpatterns.com/Humble%20Object.html>
