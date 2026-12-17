---
title: الخادم
slug: الخادم
category: object-oriented-design
kind: pattern
summary: ضع عملية تتشاركها عدة أصناف غير مترابطة في كائن مساعد واحد يتلقى الكائنات التي يخدمها معاملاتٍ، بدلًا من نسخ العملية في كل صنف.
aliases:
  - الخادم
  - الكائن المساعد
  - Servant
  - Helper object
tags:
  - behavioral
  - reuse
  - interfaces
related:
  - الاستراتيجية
  - الزائر
  - التفويض
  - خدمة-النطاق
  - المزيج
  - الأمر
  - كائن-الإله
---
# الخادم

## ملخص

الخادم كائن يقدّم قطعة سلوك متماسكة واحدة لمجموعة كاملة من الأصناف. تطبّق الأصناف المخدومة واجهة صغيرة تكشف فقط ما يحتاجه الخادم، وتأخذ طرق الخادم كائنًا مخدومًا معاملًا وتعمل عليه. ويُكتب السلوك مرة واحدة، وتبقى الأصناف المخدومة مركّزة على عملها، وتنضم أصناف جديدة إلى المجموعة بتطبيق الواجهة.

## أسماء أخرى

الكائن المساعد (Helper object). وانتبه للاسم في الأنظمة الموزعة: في CORBA (Common Object Request Broker Architecture) وخلفائها، «الخادم» (servant) هو كائن لغة البرمجة الذي يطبّق واجهة كائن بعيد، وهي فكرة غير ذات صلة.

## الغرض

تعريف وظيفة مشتركة لمجموعة من الأصناف في مكان واحد، دون وضعها في كل صنف ودون إجبار تلك الأصناف على تسلسل وراثة مشترك.

## المشكلة

في وحدة الجدولة لدى شركة خدمات ميدانية ثلاثة أنواع من الأشياء على التقويم: مواعيد العملاء، وفترات توصيل القطع، ونوافذ صيانة الأنظمة الداخلية. تأتي من فرق مختلفة ولا تشترك في الكثير سوى أن لها بداية ونهاية. ولكل صنف حقوله الخاصة (اسم العميل، والعنوان، والنظام المتأثر) وقواعده الخاصة.

تحتاج الثلاثة كلها إلى حفنة العمليات نفسها: الإزاحة ببعض الدقائق، والنقل إلى بداية جديدة مع الحفاظ على المدة، والانطباق على ساعات العمل حين يسقطها مخطط في عطلة نهاية الأسبوع أو بعد وقت الإغلاق. كتب الفريق الأول `postpone` على `Appointment`. ونسخها الفريق الثاني إلى `DeliverySlot` وأصلح خطأ في التوقيت الصيفي في الطريق. ونسخ الفريق الثالث الأصل، دون الإصلاح، إلى `MaintenanceWindow`. والآن تتغير ساعات العمل من 9:00 إلى 8:00، ويجب أن يجد أحدهم ثلاث نسخ مختلفة قليلًا ويحرّرها.

والبديل البديهي، صنف أساسي مشترك `CalendarItem`، لا يناسب أيضًا. `DeliverySlot` توسّع أصلًا صنفًا أساسيًا لوجستيًا، و`MaintenanceWindow` تأتي من مكتبة، وإجبار كل شيء على تسلسل واحد لمشاركة أربع طرق سيربط نماذج ثلاثة فرق معًا.

## السياق والقوى المؤثرة

- **سلوك مشترك، وأصناف غير مترابطة.** العملية متطابقة عبر أصناف لا صنف أب مشتركًا طبيعيًا لها.
- **الوراثة الأحادية.** تسمح TypeScript وJava وC# بصنف أساسي واحد، وكثيرًا ما يكون مشغولًا أصلًا.
- **للسلوك تبعياته الخاصة.** الانطباق على ساعات العمل يحتاج إلى تقويم وقواعد مناطق زمنية ينبغي ألا تضطر الأصناف المخدومة إلى معرفتها.
- **ينبغي أن تبقى الأصناف المخدومة صغيرة.** إضافة الطرق الأربع نفسها إلى كل صنف تجعل كلًّا منها أكبر وأصعب قراءة، وتكرر الاختبارات.
- **يجب أن يكون العقد ضيقًا.** المنطق المشترك لا يحتاج إلا إلى بداية ونهاية. وكشف المزيد يدعو المنطق إلى النمو في أماكن لا ينتمي إليها.
- **قابلية الاكتشاف مهمة.** إن عاش السلوك خارج الصنف، فيجب أن يعرف القرّاء أين يبحثون عنه.

## الحل

حدّد البيانات والعمليات الدنيا التي يحتاجها السلوك المشترك وعبّر عنها واجهةً (هنا `Schedulable`، بالطريقتين `getWindow` و`setWindow`). يطبّق كل صنف مخدوم تلك الواجهة. واكتب صنف خادم تأخذ طرقه معامل `Schedulable` وتطبّق السلوك بالكامل بدلالة الواجهة.

هناك طريقتان لاستخدامه:

1. **يستدعي العميل الخادم مباشرة**، ممررًا الكائن المخدوم: `scheduler.snapToBusinessHours(slot)`. والكائن المخدوم سلبي.
2. **يطلب الكائن المخدوم من الخادم**، ممررًا نفسه: `appointment.postpone(30, scheduler)` تستدعي داخليًا `scheduler.shiftBy(this, 30)`. فيحتفظ العملاء بطريقة مألوفة على كائن المجال، ويظل المنطق في مكان واحد.

المشاركون:

- **الخادم** (`SchedulingServant`): يطبّق السلوك المشترك؛ ويحمل أي تهيئة يحتاجها، مثل ساعات العمل.
- **الواجهة المخدومة** (`Schedulable`): تصرّح بما يحتاجه الخادم من الكائنات التي يخدمها.
- **الأصناف المخدومة** (`Appointment` و`DeliverySlot` و`MaintenanceWindow`): تطبّق الواجهة وتمضي في شؤونها فيما عدا ذلك.
- **العميل**: يقرر متى يعمل السلوك، إما عبر الخادم أو عبر كائن مخدوم.

بماذا يختلف هذا عن [الاستراتيجية](../الاستراتيجية/)؟ الاستراتيجية واحدة من عدة خوارزميات قابلة للتبادل يفوّض إليها سياق واحد. والخادم عادةً تطبيق واحد يخدم أصنافًا مختلفة كثيرة؛ فالتنوع في من يُخدم، لا في كيفية أداء العمل. ويمكن تبديل الخادم أيضًا، لكن ذلك ليس غايته.

## البنية

```mermaid
classDiagram
    class Schedulable {
        <<interface>>
        +id string
        +getWindow() TimeWindow
        +setWindow(window) void
    }
    class SchedulingServant {
        -hours: BusinessHours
        +shiftBy(item, minutes) void
        +moveTo(item, start) void
        +snapToBusinessHours(item) void
        +overlaps(a, b) boolean
    }
    class Appointment
    class DeliverySlot
    class MaintenanceWindow
    class Planner
    Schedulable <|.. Appointment
    Schedulable <|.. DeliverySlot
    Schedulable <|.. MaintenanceWindow
    SchedulingServant ..> Schedulable : operates on
    Planner --> SchedulingServant : calls
    Appointment ..> SchedulingServant : may delegate to
```

لا يعتمد الخادم إلا على الواجهة. ولا تعتمد الأصناف المخدومة الثلاثة على شيء جديد إلا، في أسلوب الاستخدام الثاني، الخادم نفسه. ويستخدم المخطط (العميل) الخادم للعمل على أي خليط من عناصر التقويم. وإضافة نوع رابع من العناصر تعني تطبيق طريقتين، لا نسخ عائلة من الخوارزميات.

## مثال

```typescript
interface TimeWindow { readonly start: Date; readonly end: Date }

interface Schedulable {
  readonly id: string;
  getWindow(): TimeWindow;
  setWindow(window: TimeWindow): void;
}

class Appointment implements Schedulable {
  #window: TimeWindow;
  constructor(readonly id: string, readonly customerName: string, window: TimeWindow) {
    this.#window = window;
  }
  getWindow(): TimeWindow { return this.#window; }
  setWindow(window: TimeWindow): void { this.#window = window; }

  // Usage style 2: the served object delegates to the servant.
  postpone(minutes: number, servant: SchedulingServant): void {
    servant.shiftBy(this, minutes);
  }
}

class DeliverySlot implements Schedulable {
  #window: TimeWindow;
  constructor(readonly id: string, readonly address: string, window: TimeWindow) {
    this.#window = window;
  }
  getWindow(): TimeWindow { return this.#window; }
  setWindow(window: TimeWindow): void { this.#window = window; }
}

class MaintenanceWindow implements Schedulable {
  #window: TimeWindow;
  constructor(readonly id: string, readonly system: string, window: TimeWindow) {
    this.#window = window;
  }
  getWindow(): TimeWindow { return this.#window; }
  setWindow(window: TimeWindow): void { this.#window = window; }
}
```

يحمل الخادم قواعد الأعمال والتهيئة التي تحتاجها. ولا يسأل أبدًا أي صنف ملموس أُعطي:

```typescript
interface BusinessHours {
  openHour: number;  // UTC hour, inclusive
  closeHour: number; // UTC hour, exclusive
  closedWeekdays: readonly number[]; // 0 = Sunday
}

const MINUTE = 60_000;

class SchedulingServant {
  constructor(private readonly hours: BusinessHours) {}

  shiftBy(item: Schedulable, minutes: number): void {
    const { start, end } = item.getWindow();
    item.setWindow({
      start: new Date(start.getTime() + minutes * MINUTE),
      end: new Date(end.getTime() + minutes * MINUTE),
    });
  }

  moveTo(item: Schedulable, newStart: Date): void {
    const { start, end } = item.getWindow();
    const duration = end.getTime() - start.getTime();
    item.setWindow({ start: newStart, end: new Date(newStart.getTime() + duration) });
  }

  snapToBusinessHours(item: Schedulable): void {
    const { start, end } = item.getWindow();
    const duration = end.getTime() - start.getTime();
    const openMs = (this.hours.closeHour - this.hours.openHour) * 60 * MINUTE;
    if (duration > openMs) throw new RangeError(`${item.id} is longer than a business day`);

    let candidate = this.nextOpenInstant(start);
    if (candidate.getTime() + duration > this.closingOf(candidate).getTime()) {
      const nextDay = new Date(Date.UTC(candidate.getUTCFullYear(), candidate.getUTCMonth(), candidate.getUTCDate() + 1));
      candidate = this.nextOpenInstant(nextDay);
    }
    this.moveTo(item, candidate);
  }

  overlaps(a: Schedulable, b: Schedulable): boolean {
    const x = a.getWindow();
    const y = b.getWindow();
    return x.start < y.end && y.start < x.end;
  }

  private closingOf(day: Date): Date {
    return new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), this.hours.closeHour));
  }

  private nextOpenInstant(from: Date): Date {
    let cursor = new Date(from);
    for (let i = 0; i < 14; i++) {
      if (!this.hours.closedWeekdays.includes(cursor.getUTCDay())) {
        const opening = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), cursor.getUTCDate(), this.hours.openHour));
        if (cursor < opening) return opening;
        if (cursor < this.closingOf(cursor)) return cursor;
      }
      cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), cursor.getUTCDate() + 1));
    }
    throw new Error("no business hours in the next two weeks");
  }
}
```

يستخدم المخطط خادمًا واحدًا عبر الأنواع الثلاثة من العناصر:

```typescript
const scheduler = new SchedulingServant({ openHour: 8, closeHour: 17, closedWeekdays: [0, 6] });
const at = (iso: string) => new Date(iso);

const visit = new Appointment("apt-311", "R. Okafor", { start: at("2026-12-11T09:00Z"), end: at("2026-12-11T10:00Z") });
const parts = new DeliverySlot("dlv-88", "14 Mill Lane", { start: at("2026-12-12T10:00Z"), end: at("2026-12-12T12:00Z") });
const patch = new MaintenanceWindow("mnt-7", "billing-db", { start: at("2026-12-11T16:00Z"), end: at("2026-12-11T18:00Z") });

// Usage style 1: the client calls the servant.
for (const item of [visit, parts, patch]) scheduler.snapToBusinessHours(item);

// Usage style 2: the served object delegates.
visit.postpone(30, scheduler);

console.log(parts.getWindow().start.toISOString()); // 2026-12-14T08:00:00.000Z (Saturday moved to Monday)
console.log(patch.getWindow().start.toISOString()); // 2026-12-14T08:00:00.000Z (did not fit before Friday's close)
console.log(scheduler.overlaps(parts, patch));       // true: the planner should resolve the clash
```

حين تتغير ساعات العمل، يتغير وسيط مُنشئ واحد. وحين تتغير قواعد التوقيت الصيفي أو العطلات، يتغير صنف واحد وتغطي مجموعة اختبارات واحدة كل أنواع العناصر.

## متى تستخدمه

- حين تحتاج عدة أصناف بلا سلف مشترك مفيد إلى العملية نفسها، وأنت تنسخها بينها.
- حين لا تحتاج العملية المشتركة إلا إلى شريحة صغيرة مستقرة من كل صنف (موقع، أو نافذة زمنية، أو سعر، أو عنوان).
- حين يكون للعملية تبعيات أو تهيئة (تقاويم، وجداول ضرائب، وساعة) ينبغي ألا تحملها الأصناف المخدومة.
- حين تريد إبقاء أصناف المجال صغيرة ومركّزة، مع الحساب العابر في مكان واحد مختبَر.
- حين تكون الوراثة غير متاحة أو غير مرغوبة لأن الأصناف توسّع شيئًا آخر أصلًا أو تنتمي إلى فرق مختلفة.

## متى لا تستخدمه

- حين ينتمي السلوك إلى صنف واحد ويستخدم أغلب بياناته. ضعه على ذلك الصنف؛ فنقله إلى الخارج يدعو [حسد الميزات](../حسد-الميزات/) و[نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/).
- حين تحتاج إلى عدة خوارزميات قابلة للتبادل للمهمة نفسها. فتلك [الاستراتيجية](../الاستراتيجية/).
- حين يجب أن تتصرف العملية بشكل مختلف لكل صنف ملموس. فالخادم الذي يتفرع حسب النوع صار [الزائر](../الزائر/) رديئًا؛ استخدم الزائر أو تعدد الأشكال بدلًا من ذلك.
- حين سيحتاج الخادم إلى رؤية التفاصيل الخاصة لكل صنف مخدوم. فالواجهة المخدومة العريضة تسرّب التغليف؛ أعد النظر في الحد.
- حين تعطيك اللغة أداة أخف، مثل دالة عادية على واجهة، أو [المزيج](../المزيج/)، أو طرق امتداد، والخادم بلا حالة. وفي TypeScript، كثيرًا ما تكفي وحدة من الدوال على `Schedulable`.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يُكتب السلوك المشترك ويُختبر مرة واحدة | يعيش السلوك بعيدًا عن البيانات، فيجب أن يعرف القرّاء أن الخادم موجود |
| يعمل عبر تسلسلات أصناف غير مترابطة | قد تنمو الواجهة المخدومة حتى تكشف الكثير |
| تبقى الأصناف المخدومة صغيرة ومركّزة | يسهل الانجراف إلى صنف «أدوات» إجرائي يعرف كل شيء |
| يستطيع الخادم حمل التهيئة والتبعيات | يجب أن تُسلَّم الكائنات المخدومة التي تفوّض خادمًا، ما يضيف معاملًا أو تبعية |
| تنضم أصناف جديدة بتطبيق واجهة ضيقة | قد تُضعف دوال القراءة والضبط على الواجهة ثوابت الأصناف المخدومة |

التوتر المحوري بين إعادة الاستخدام والتماسك. يزيل الخادم التكرار دون وراثة، لكنه يسحب السلوك بعيدًا عن الكائنات التي يغيّرها. وهذه المقايضة الصحيحة حين يكون السلوك عامًا حقًا (حساب الوقت، والهندسة، والتنسيق) والواجهة صغيرة جدًا. وهي المقايضة الخاطئة حين يكون السلوك فعلًا جزءًا من مسؤوليات صنف واحد، لأن الخادم ينمو حينها إلى [كائن الإله](../كائن-الإله/) يعالج حاملي بيانات سلبيين.

## ملاحظات التنفيذ

- **صمّم الواجهة من حاجات الخادم.** اسرد بالضبط ما يقرأه الخادم ويكتبه، ولا تكشف أكثر. وطريقتان حجم جيد.
- **فضّل إعادة قيم جديدة على ضبط الحقول.** إن أمكن أن تكون الكائنات المخدومة غير قابلة للتغيير، فامنح الخادم دوال مثل `shifted(window, minutes)` ودع كل صنف يقرر كيف يطبّق النتيجة. فهذا يُبقي الثوابت داخل الأصناف المخدومة.
- **أبقِ الخوادم عديمة الحالة أو للتهيئة فقط.** الخادم الذي يراكم حالة لكل استدعاء لا يمكن مشاركته بأمان.
- **احقن الخادم.** عامله كأي متعاون آخر ومرّره عبر المُنشئات أو [حقن التبعيات](../حقن-التبعيات/)، خاصة حين تفوّض إليه الكائنات المخدومة.
- **سمّه باسم الخدمة.** `SchedulingServant` أو `MoveServant` أو ببساطة `Scheduler` لا بأس بها؛ وتجنّب `Helper` أو `Utils`، اللتين تجتذبان شيفرة غير ذات صلة.
- **الاختبار.** اختبر الخادم على بديل مزيف أدنى يطبّق الواجهة. ثم لا يحتاج كل صنف مخدوم إلا إلى اختبار أن تطبيقه للواجهة صحيح.

## استخدامات معروفة

- تستخدم مقالة ويكيبيديا عن النمط أشكالًا هندسية و`MoveServant` يحرّك أي شكل `Movable`، مع أسلوبي الاستخدام الموصوفين أعلاه.
- استخدم بيتسينوفسكي (Pecinovský) وبافليتشكوفا (Pavlíčková) وبافليتشيك (Pavlíček) الخادم نمطًا مبكرًا بسيطًا في نهجهم «الأنماط التصميمية أولًا» لتعليم البرمجة.
- يوفّر صنف `java.util.Collections` في Java خوارزميات مثل `sort` و`shuffle` و`reverse` تعمل على أي `List`: الشكل الساكن عديم الحالة من الخادم.
- في [التصميم الموجه بالمجال](https://en.wikipedia.org/wiki/Domain-driven_design)، [خدمة النطاق](../خدمة-النطاق/) التي تعمل على عدة كيانات عبر واجهاتها خادم باسم من المجال.

## أنماط ذات صلة

- [الاستراتيجية](../الاستراتيجية/): سياق واحد، وخوارزميات قابلة للتبادل كثيرة؛ أما الخادم فخوارزمية واحدة تخدم أصنافًا كثيرة.
- [الزائر](../الزائر/): يُبقي العمليات أيضًا خارج الأصناف التي تعمل عليها، لكنه يوزّع حسب الصنف الملموس؛ والخادم يتجاهله.
- [التفويض](../التفويض/): تسليم الكائن المخدوم العمل إلى الخادم تفويض يكون فيه الخادم مفوَّضًا.
- [خدمة النطاق](../خدمة-النطاق/): الاسم في التصميم الموجه بالمجال لسلوك المجال عديم الحالة الذي لا ينتمي إلى كيان واحد.
- [المزيج](../المزيج/): يشارك السلوك بتركيبه في كل صنف بدلًا من إبقائه في كائن منفصل.
- [الأمر](../الأمر/): يغلّف طلبًا واحدًا كائنًا؛ أما الخادم فيغلّف عائلة من العمليات المترابطة على نوع.
- [كائن الإله](../كائن-الإله/): ما يصير إليه الخادم حين تنمو واجهته ومسؤولياته دون ضابط.

## المراجع وقراءات إضافية

- Rudolf Pecinovský وJarmila Pavlíčková وLuboš Pavlíček، «Let's Modify the Objects-First Approach into Design-Patterns-First»، *Proceedings of the 11th Annual Conference on Innovation and Technology in Computer Science Education (ITiCSE)*، ACM، 2006.
- Wolfgang Pree، *Design Patterns for Object-Oriented Software Development*، Addison-Wesley، 1995. يحلل كيف تفصل أطر العمل السلوك المشترك عن الأصناف التي يخدمها عبر طرق القوالب ونقاط الارتكاز.
- ويكيبيديا، «Servant (design pattern)». <https://en.wikipedia.org/wiki/Servant_(design_pattern)>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. للمقارنة مع الاستراتيجية والزائر.
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. انظر نقاش الخدمات.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. انظر «Move Function» و«Extract Class» لنقل السلوك المشترك. <https://martinfowler.com/books/refactoring.html>
- Michi Henning وSteve Vinoski، *Advanced CORBA Programming with C++*، Addison-Wesley، 1999. للمعنى غير ذي الصلة لـ«servant» في CORBA.
