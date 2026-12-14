---
title: شلل التحليل
slug: شلل-التحليل
category: anti-patterns
kind: anti-pattern
summary: فريق يواصل التحليل، والنمذجة، والجدال سعيًا وراء تصميم كامل وصحيح، ولا يتقدم أبدًا في البناء بما يكفي ليتعلم ما يحتاجه فعلًا.
aliases:
  - شلل التحليل
  - الشلل بالتحليل
  - الإفراط في التحليل
  - Analysis Paralysis
  - Paralysis by analysis
  - Overanalysis
tags:
  - project-management
  - decision-making
  - process
  - agile
related:
  - التصميم-الشامل-المسبق
  - الاستكشاف-السريع
  - تحديد-الوقت
  - الهيكل-العظمي-الماشي
  - المنتج-الأدنى-القابل-للتطبيق
  - سجل-القرارات-المعمارية
  - التصميم-باللجنة
  - جدال-سقيفة-الدراجات
---
# شلل التحليل

## ملخص

[شلل التحليل](https://en.wikipedia.org/wiki/Analysis_paralysis) هو حين يقضي مشروع وقتًا طويلًا في محاولة فهم المشكلة وتحديدها كاملة حتى إنه لا يبدأ حلها أبدًا، أو يبدأ متأخرًا جدًا فيصبح التحليل قديمًا حين يصل الكود. تكبر وثائق المتطلبات، وتصبح النماذج أكثر تجريدًا، ويفتح كل قرار ثلاثة أسئلة جديدة، وتنخفض ثقة الفريق بدلًا من أن ترتفع. ويبدو العمل مسؤولًا، لأنه حذر، لكنه لا ينتج تغذية راجعة، ودون تغذية راجعة يكف التحليل عن التقارب.

يضع Brown وMalveau وMcCormick وMowbray جذره في اعتقاد بأن المشكلة قابلة للمعرفة كاملة مسبقًا: أنك بتحليل كافٍ تستطيع إصابة التصميم قبل كتابة أي كود. وفي معظم البرمجيات، تأتي أهم الأشياء التي تتعلمها من البناء والشحن، فيدور التحليل دون بناء في مكانه في النهاية.

## أسماء أخرى

الشلل بالتحليل (paralysis by analysis)، والإفراط في التحليل (overanalysis)، و«الموت بالتخطيط» في الحديث. والعبارة أقدم من البرمجيات؛ فهي تصف اتخاذ القرار الفردي والتنظيمي عمومًا. وفي البرمجيات ترتبط ارتباطًا وثيقًا بالمراحل المسبقة الثقيلة مثل مرحلة متطلبات أو تصميم مطولة في [نموذج الشلال](https://en.wikipedia.org/wiki/Waterfall_model).

أبقِه منفصلًا عن جيرانه. [التصميم الشامل المسبق](../التصميم-الشامل-المسبق/) *طريقة*: أنجز التصميم قبل البناء. وشلل التحليل *نمط الإخفاق* الذي لا تنتهي فيه مرحلة التصميم تلك أبدًا. و[جدال سقيفة الدراجات](../جدال-سقيفة-الدراجات/) قضاء وقت غير متناسب في قرارات تافهة؛ وقد يتضمن شلل التحليل قرارات مهمة لا تُتخذ ببساطة أبدًا. و[التصميم باللجنة](../التصميم-باللجنة/) يتعلق بكثرة من يشكلون التصميم؛ وكثيرًا ما يسبب شلل التحليل، لكن ساعيًا واحدًا إلى الكمال يستطيع إنتاج الشلل وحده.

## الأعراض

- **مرحلة التحليل تُمدد باستمرار.** تنزلق معالم «اكتمال المتطلبات» أو «اعتماد المعمارية» مرة بعد مرة، بينما لا توجد برمجيات عاملة.
- **الوثائق تكبر، والقرارات لا.** المواصفة مئات الصفحات، لكن الأسئلة الأساسية (أي قاعدة بيانات، وأي العملاء أولًا، وما التدفق الجوهري) تبقى «مفتوحة».
- **النماذج تصبح أكثر تجريدًا مع الوقت.** بدلًا من وصف المشكلة بمصطلحاتها، يتحول التصميم إلى أطر عامة «ستتعامل مع أي حالة». وهذا الانجراف نحو التجريد من أوثق العلامات.
- **الأسئلة الجديدة تصل أسرع من الإجابات.** تثير كل مراجعة حالات حدية تتطلب مزيدًا من التحليل، ولا أحد يملك السلطة أو المعايير ليقول «جيد بما يكفي».
- **الخوف مما لا رجعة فيه.** يُعامل كل قرار على أنه دائم، فيحتاج كل قرار مزيدًا من الأدلة.
- **تُقترح الاستكشافات ولا تُنفذ.** يتجادل الناس فيما سيُظهره نموذج أولي بدلًا من بنائه في عصر واحد.
- **لا يستطيع الفريق عرض أي شيء.** رأى أصحاب المصلحة شرائح ومخططات، لكن لا شيء يعمل.
- **المتطلبات الأصلية قديمة** قبل اعتماد التحليل، فيُعاد التحليل من البداية.

## الأسباب

- **افتراض أن المشكلة قابلة للمعرفة كاملة.** كثيرًا ما تكون مشكلات البرمجيات [مشكلات شريرة](https://en.wikipedia.org/wiki/Wicked_problem) (wicked problems): لا تفهمها إلا بتجربة الحلول. والتحليل وحده لا يستطيع سد تلك الفجوة.
- **الخوف من اللوم.** في المؤسسات التي تعاقب الأخطاء المرئية، التحليل اللانهائي مكان آمن للاختباء. فالتصميم الذي لا يكتمل أبدًا لا يكون خاطئًا أبدًا.
- **لا مالك للقرار.** حين لا يكون أحد مسؤولًا عن حسم قرار، يصبح الإجماع هو المعيار، ونادرًا ما يصل الإجماع على الأسئلة المفتوحة. وديناميكيات [التصميم باللجنة](../التصميم-باللجنة/) تزيد هذا سوءًا.
- **السعي إلى الكمال.** يصبح الهدف أفضل تصميم ممكن بدلًا من تصميم جيد بما يكفي للتعلم منه. وينطبق القول القديم [الكمال عدو الجيد](https://en.wikipedia.org/wiki/Perfect_is_the_enemy_of_good).
- **العقود وبوابات الموافقة.** العقود ثابتة السعر وبوابات المراحل التي تتطلب مواصفة كاملة تدفع الفرق إلى مواصلة التحديد حتى «تُغطى» كل مخاطرة.
- **قلة الخبرة بالتسليم التدريجي.** الفرق التي لم تشحن قط شريحة رقيقة وتكرر قد لا تصدق أنه ينجح، فتعود إلى التحليل.
- **نطاق غير واضح.** إن لم يقرر أحد ما يدخل في الإصدار الأول، فيجب تحليل كل ميزة ممكنة.

## العواقب

- **لا تغذية راجعة، فلا تعلّم.** لا تكتشف أن المستخدمين أرادوا شيئًا مختلفًا، أو أن التقنية المختارة لا تحتمل الحمل، إلا بعد أن تبني. وتأخير البناء يؤخر ذلك الاكتشاف.
- **احتراق الجدول والميزانية بلا منتج.** قد تستهلك مشاريع شلل التحليل كميات كبيرة من الوقت والمال ثم تُلغى قبل تسليم أي شيء.
- **تصاميم مفرطة التعميم.** التحليل الذي يحاول تغطية كل حالة ينتج أطرًا ونقاط توسعة لا يحتاجها أحد، وهي [العمومية التخمينية](../العمومية-التخمينية/) على مستوى معماري.
- **الروح المعنوية تنهار.** يريد المهندسون البناء. وشهور من الاجتماعات بلا كود تسبب الإحباط ودوران الموظفين.
- **تنفيذ متعجل.** حين يفرض الموعد النهائي البدء أخيرًا، تُضغط مرحلة البناء، ويُتخلى عن التحليل الحذر تحت الضغط، فيتحول المشروع أحيانًا إلى [مسيرة الموت](../مسيرة-الموت/).
- **تآكل ثقة أصحاب المصلحة.** الرعاة الذين لم يروا إلا وثائق لعام لن يمنحوا الفريق على الأرجح حسن الظن حين تصل المتاعب.

## مثال

تريد شبكة عيادات حجز مواعيد عبر الإنترنت. وبعد ستة أشهر، تتكون «المعمارية» من واجهات مراجعة بعناية لكل حالة استطاع الفريق تخيلها. ولا شيء ينفذها.

```typescript
// scheduling-core.ts, version 14 of the design. No implementations exist yet.

/** Any schedulable thing: doctors, rooms, equipment, telehealth links, future robots. */
export interface Resource<TAttributes extends Record<string, unknown> = Record<string, unknown>> {
  id: string;
  kind: string;
  attributes: TAttributes;
  calendars: CalendarSource[];
}

/** Pluggable calendar providers, including ones we have not chosen yet. */
export interface CalendarSource {
  provider: string;
  sync(strategy: "push" | "pull" | "hybrid" | "event-sourced"): Promise<void>;
}

/** Rules engine so clinics can configure booking logic without code. */
export interface BookingRule {
  priority: number;
  appliesTo(context: BookingContext): boolean;
  evaluate(context: BookingContext): RuleOutcome;
}

export interface BookingContext {
  tenant: TenantConfig;
  locale: string;
  currency: string;               // for a future paid-booking feature
  timezoneStrategy: "patient" | "clinic" | "resource" | "utc";
  requestedResources: Resource[];
  constraints: Constraint[];      // generic constraint language, still under review
}

export type RuleOutcome = { allow: boolean; reasons: string[]; alternatives?: BookingContext[] };
export interface Constraint { expression: string } // syntax TBD, see open issue #212
export interface TenantConfig { id: string; featureFlags: Record<string, boolean> }
```

كل واجهة هنا قابلة للدفاع عنها وحدها. ومعًا تُظهر المشكلة: يتوقع التصميم تعدد المستأجرين، والمدفوعات، ومزوّدي تقويمات متعددين، ولغة قيود، لكن لم يحجز أحد موعدًا واحدًا. والأسئلة المفتوحة حول المناطق الزمنية وصياغة القيود «قيد المراجعة» منذ أسابيع لأن لا أحد يعرف كيف سيستخدم المرضى وموظفو الاستقبال الحقيقيون النظام. وفي الأثناء، ما زالت العيادات تأخذ الحجوزات بالهاتف.

## الحل بعد إعادة الهيكلة

يوصي Brown وآخرون بالتطوير التدريجي التكراري: حلّل بما يكفي للبدء، وسلّم قطعة صغيرة، ودع ما تتعلمه يقود الجولة التالية من التحليل. وتعطيك الممارسة الحديثة أدوات محددة.

- **ابنِ [الهيكل العظمي الماشي](../الهيكل-العظمي-الماشي/).** تدفق رقيق واحد، من الطرف إلى الطرف، منشور. يحوّل أسئلة التصميم المجردة إلى أسئلة ملموسة.
- **أجرِ [الاستكشاف السريع](../الاستكشاف-السريع/)** لكل مجهول خطر: تجربة قصيرة مؤقتة تجيب عن سؤال واحد.
- **طبّق [تحديد الوقت](../تحديد-الوقت/) على التحليل.** أعطِ كل قرار ميزانية ثابتة. وحين تنفد، قرر بما تعرفه.
- **صنّف القرارات حسب قابلية التراجع.** تميّز رسالة Jeff Bezos عام 2015 إلى مساهمي Amazon بين قرارات النوع 1 (أبواب باتجاه واحد، يصعب التراجع عنها، تستحق تحليلًا حذرًا) وقرارات النوع 2 (أبواب باتجاهين، رخيصة التراجع، تتخذها مجموعات صغيرة بسرعة). ومعظم قرارات البرمجيات من النوع 2.
- **سجّل القرارات** في [سجل القرارات المعمارية](../سجل-القرارات-المعمارية/)، حتى يمكن اتخاذ قرار بافتراضات معروفة ومراجعته لاحقًا دون إعادة فتح كل شيء.
- **اشحن [المنتج الأدنى القابل للتطبيق](../المنتج-الأدنى-القابل-للتطبيق/)** لمستخدمين حقيقيين، ودع سلوكهم يجيب عن الأسئلة التي لم يستطع التحليل الإجابة عنها.

هذا هو الهيكل العظمي الماشي للعيادة: عيادة واحدة، ونوع طبيب واحد، ومنطقة زمنية واحدة، ولا محرك قواعد. يعمل، ويمكن عرضه، ويمكن وضعه أمام موظف استقبال هذا الأسبوع.

```typescript
export interface Slot { doctorId: string; start: Date; durationMinutes: number }
export interface Appointment { id: string; patientId: string; slot: Slot; bookedAt: Date }

export class BookingService {
  private readonly appointments = new Map<string, Appointment>();

  constructor(
    private readonly openingHours: { startHour: number; endHour: number },
    private readonly clock: () => Date = () => new Date(),
  ) {}

  availableSlots(doctorId: string, day: Date, durationMinutes = 20): Slot[] {
    const slots: Slot[] = [];
    for (let h = this.openingHours.startHour; h < this.openingHours.endHour; h++) {
      for (let m = 0; m + durationMinutes <= 60; m += durationMinutes) {
        const start = new Date(day);
        start.setHours(h, m, 0, 0);
        const slot = { doctorId, start, durationMinutes };
        if (start > this.clock() && !this.isTaken(slot)) slots.push(slot);
      }
    }
    return slots;
  }

  book(patientId: string, slot: Slot): Appointment {
    if (this.isTaken(slot)) throw new Error("Slot no longer available");
    const appointment: Appointment = { id: crypto.randomUUID(), patientId, slot, bookedAt: this.clock() };
    this.appointments.set(appointment.id, appointment);
    return appointment;
  }

  private isTaken(slot: Slot): boolean {
    return [...this.appointments.values()].some(
      (a) => a.slot.doctorId === slot.doctorId && a.slot.start.getTime() === slot.start.getTime(),
    );
  }
}

// Decisions are explicit, timeboxed, and marked by how hard they are to undo.
export interface Decision {
  question: string;
  decision: string;
  reversible: boolean;
  revisitWhen: string;
}

export const decisions: Decision[] = [
  { question: "Time zone handling", decision: "Clinic local time only", reversible: true, revisitWhen: "First clinic outside the current time zone" },
  { question: "Rules engine", decision: "None; hard-code the one clinic's rules", reversible: true, revisitWhen: "Three clinics need different rules" },
  { question: "Patient data store", decision: "Managed relational database in-region", reversible: false, revisitWhen: "Compliance review each year" },
];

// Usage
const service = new BookingService({ startHour: 9, endHour: 12 });
const tomorrow = new Date(Date.now() + 86_400_000);
const [first] = service.availableSlots("dr_okafor", tomorrow);
if (first) console.log(service.book("pat_1043", first));
```

الهيكل ساذج، وهذا هو المقصود. وخلال أسبوع من الاستخدام الحقيقي، سيتعلم الفريق إن كان المرضى يلغون أكثر من المتوقع، وإن كان موظفو الاستقبال يحتاجون الحجز الزائد، وإن كانت فترات العشرين دقيقة منطقية. وتلك النتائج تقرر أيّ النسخ الأربع عشرة من التصميم القديم كانت تساوي شيئًا. ولاحظ أن القرار الوحيد من النوع 1، أين تعيش بيانات المرضى، نال تحليلًا حذرًا؛ وكل ما سواه اتُّخذ بسرعة ووُسم بأنه قابل للتراجع.

## متى تستخدمه

التحليل الطويل الحذر قبل البناء القرار الصحيح في بضعة مواقف، وفيها يكون اجتهادًا، لا شللًا:

- **قرارات لا رجعة فيها عالية المخاطر.** إقامة البيانات للبيانات الصحية أو المالية المنظَّمة، وعقود الواجهات البرمجية العامة ذات المستهلكين الخارجيين الكثيرين، والعتاد المادي الذي يُشحن للعملاء تستحق تحليلًا عميقًا.
- **الأنظمة الحرجة للسلامة.** لإلكترونيات الطيران، والأجهزة الطبية، وإشارات السكك الحديدية عمليات تحليل واعتماد لأسباب وجيهة.
- **مشكلات مفهومة جيدًا بمتطلبات ثابتة.** حين تعيد تنفيذ بروتوكول معروف أو تنظيم مكتوب أصلًا، يتقارب التحليل لأن المشكلة قابلة للمعرفة.
- **التجارب الباهظة جدًا.** حين يكلف بناء نموذج أولي أكثر من التفكير، يكون التفكير أولًا أرخص.

وحتى حينئذ، ينبغي أن يكون للتحليل معيار خروج واضح، حتى ينتهي.

## متى لا تستخدمه

- **المنتجات والأسواق الجديدة.** المستخدمون والمتطلبات مجهولون، ولا يكشفهم إلا الشحن.
- **القرارات القابلة للتراجع.** اختيار إطار العمل، وحدود الوحدات الداخلية، ومعظم اختيارات التقنية يمكن تغييرها. قرر بسرعة وأعد النظر بالبيانات.
- **حين لا يعمل شيء بعد أسابيع من العمل.** ذلك وحده علامة على التوقف عن التحليل وبناء هيكل.
- **حين تفوق الأسئلة الجديدة الإجابات عددًا.** التحليل المتباعد لن يتقارب من تلقاء نفسه؛ والاستكشاف أو النموذج الأولي سيفعل.
- **حين يتجادل الفريق فيما سيُظهره نموذج أولي.** ابنِ النموذج الأولي.

## أنماط ذات صلة

- [التصميم الشامل المسبق](../التصميم-الشامل-المسبق/): الطريقة التي هذا نمط إخفاقها.
- [الاستكشاف السريع](../الاستكشاف-السريع/): تجربة قصيرة تستبدل بالجدال دليلًا.
- [تحديد الوقت](../تحديد-الوقت/): ميزانية ثابتة تفرض قرارًا.
- [الهيكل العظمي الماشي](../الهيكل-العظمي-الماشي/): أصغر تنفيذ من الطرف إلى الطرف، يرسّخ التصميم في الواقع.
- [المنتج الأدنى القابل للتطبيق](../المنتج-الأدنى-القابل-للتطبيق/): التعلم من المستخدمين بدلًا من الوثائق.
- [سجل القرارات المعمارية](../سجل-القرارات-المعمارية/): يجعل القرارات صريحة وقابلة للمراجعة، فتبدو أقل نهائية.
- [التصميم باللجنة](../التصميم-باللجنة/): سبب متكرر، حين لا يستطيع أحد القرار وحده.
- [جدال سقيفة الدراجات](../جدال-سقيفة-الدراجات/): الإخفاق ذو الصلة المتمثل في إنفاق جهد التحليل على التوافه.

## المراجع وقراءات إضافية

- William J. Brown وRaphael C. Malveau وHays W. «Skip» McCormick III وThomas J. Mowbray، *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*، Wiley، 1998. مدخل Analysis Paralysis الأصلي.
- Kent Beck مع Cynthia Andres، *Extreme Programming Explained: Embrace Change*، الطبعة الثانية، Addison-Wesley، 2004. التصميم التدريجي وحلقات التغذية الراجعة القصيرة بديلًا عن التحليل المسبق.
- Mary Poppendieck وTom Poppendieck، *Lean Software Development: An Agile Toolkit*، Addison-Wesley، 2003. «قرر في أبعد وقت ممكن» والتفكير بالخيارات.
- Martin Fowler، «Is Design Dead?»، martinfowler.com. <https://martinfowler.com/articles/designDead.html>
- Martin Fowler، «Yagni»، martinfowler.com. <https://martinfowler.com/bliki/Yagni.html>
- Alistair Cockburn، *Crystal Clear: A Human-Powered Methodology for Small Teams*، Addison-Wesley، 2004. يقدم الهيكل العظمي الماشي.
- Jeff Bezos، رسالة 2015 إلى المساهمين، Amazon.com, Inc.، 2016. قرارات النوع 1 والنوع 2.
- Michael Nygard، «Documenting Architecture Decisions»، Cognitect، 2011. <https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions>
- Wikipedia، «Analysis paralysis». <https://en.wikipedia.org/wiki/Analysis_paralysis>
