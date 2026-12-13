---
title: المنشئ
slug: المنشئ
category: grasp
kind: pattern
summary: اجعل صنفًا مسؤولًا عن إنشاء نسخ صنف آخر حين يحتويها، أو يجمّعها، أو يسجّلها، أو يستخدمها عن قرب، أو يحمل بيانات تهيئتها.
aliases:
  - المنشئ
  - Creator
tags:
  - grasp
  - responsibility-assignment
  - object-creation
  - object-oriented-design
related:
  - خبير-المعلومات
  - الاقتران-المنخفض
  - المصنع
  - طريقة-المصنع
  - المصنع-المجرد
  - الباني
  - التجميعة
  - حقن-التبعيات
---
# المنشئ

## ملخص

المنشئ هو مبدأ GRASP (General Responsibility Assignment Software Patterns) لتقرير من ينبغي أن يبني كائنًا جديدًا. أعطِ تلك المهمة لصنف يحتوي الكائن الجديد أو يجمّعه، أو يسجّله، أو يعمل معه عن قرب، أو يملك أصلًا البيانات اللازمة لتهيئته. فالمنشئ مقترن عادةً أصلًا بالكائن المُنشأ، فلا يضيف تركه يستدعي `new` أي تبعية إضافية.

## الغرض

إسناد مسؤولية إنشاء كائن إلى صنف متصل به أصلًا، حتى يضيف الإنشاء أقل اقتران ممكن وتعيش قواعد بناء الكائن بجانب قواعد استخدامه.

## المشكلة

تبني نظام جدولة لسلسلة عيادات. يحمل `Schedule` مواعيد ممارس صحي ليوم واحد. في البداية، بنى معالج HTTP لـ«احجز موعدًا» الموعد بنفسه:

```typescript
async function bookAppointment(req: BookingRequest) {
  const schedule = await schedules.load(req.practitionerId, req.date);
  const appt = new Appointment(crypto.randomUUID(), req.patientId, req.start, req.minutes);
  schedule.appointments.push(appt);
  await schedules.save(schedule);
}
```

ثم حصلت الواجهة الخلفية للهاتف على نقطة حجز خاصة بها، ثم تطبيق سطح المكتب لموظفي الاستقبال، ثم مهمة استيراد جماعي. يستدعي كلٌّ منها `new Appointment(...)` ويدفع إلى المصفوفة. وينسى أحدها فحص التداخل. ويحسب آخر وقت الانتهاء بتقريب مختلف. وحين تضيف الأعمال فاصلًا بين المواعيد، تبحث عبر أربعة مستدعين. وتعتمد المعالجات على `Schedule`، وعلى `Appointment`، وعلى المصفوفة الداخلية التي تربطهما، فيقترن كل مستدعٍ بكل تفصيل في البناء.

السؤال الذي لم يطرحه أحد هو: من ينبغي أن ينشئ `Appointment`؟

## السياق والقوى المؤثرة

- **الإنشاء من أكثر الأنشطة شيوعًا في نظام كائني التوجه.** كل `new` تبعية، فلمكان تلك الاستدعاءات أثر كبير على الاقتران.
- **تفرض الحاويات قواعد على محتوياتها.** يجب أن يرفض الجدول المواعيد المتداخلة. وإن أنشأ الغرباء المواعيد وأدرجوها، فلا يستطيع الجدول ضمان ذلك.
- **التهيئة تحتاج إلى بيانات.** يجب أن يعرف المنشئ القيم التي يحتاجها الكائن الجديد. وتمريرها عبر الطبقات لمجرد الوصول إلى مُنشئ بعيد يضيف ضجيجًا.
- **بعض الإنشاء معقد.** اختيار صنف فرعي، أو تجميع النسخ في مجمّع، أو البناء من التهيئة اهتمام منفصل قد لا ينتمي إلى أي صنف مجال.
- **قابلية الاختبار مهمة.** البناء المثبّت للمتعاونين الذين يصلون إلى الشبكة يجعل الصنف صعب الاختبار.

## الحل

قاعدة لارمان: أسند إلى الصنف B مسؤولية إنشاء نسخ الصنف A إن صحّ واحد أو أكثر مما يلي، وفضّل الأسبق:

1. يحتوي B على A أو يجمّعه تجميعًا تركيبيًا.
2. يسجّل B الكائن A.
3. يستخدم B الكائن A عن قرب.
4. يملك B بيانات تهيئة A (وفي هذه الحالة يكون B أيضًا [خبير المعلومات](../خبير-المعلومات/) لإنشاء A).

حين يتأهل عدة أصناف، اختر الذي يحتوي A أو يجمّعه. والمشاركون ببساطة:

- **المنشئ**: الصنف الذي يستدعي المُنشئ (هنا `Schedule`)، ويكشف عادةً طريقة تكشف النية مثل `book()` بدلًا من `add()` عامة.
- **المُنشأ**: الصنف الجاري إنشاء نسخته (هنا `Appointment`)، وقد يُخفى مُنشئه عن الجميع إلا منشئه.
- **العميل**: الشيفرة التي تطلب من المنشئ كائنًا جديدًا وتتلقاه، دون أن تستدعي `new` على الصنف المُنشأ أبدًا.

يتعلق المنشئ ببناء كائنات المجال العادية. وحين يكون الإنشاء معقدًا (الاختيار بين تطبيقات، أو التجميع من أجزاء كثيرة، أو إعادة استخدام النسخ)، سلّمه إلى [المصنع](../المصنع/) مخصص، أو [الباني](../الباني/)، أو [المصنع المجرد](../المصنع-المجرد/)، وهي [الاصطناع الخالص](../الاصطناع-الخالص/) بمصطلحات GRASP.

## البنية

```mermaid
classDiagram
    class BookingService {
        +book(cmd) Promise~Appointment~
    }
    class Schedule {
        -appointments: Appointment[]
        +book(patientId, start, minutes) Appointment
    }
    class Appointment {
        +id: string
        +patientId: string
        +start: Date
        +end: Date
        +overlaps(other) boolean
    }
    BookingService --> Schedule : asks to book
    Schedule "1" *-- "0..*" Appointment : creates and contains
```

تحمّل خدمة الحجز جدولًا وتطلب منه الحجز. والجدول هو الصنف الوحيد الذي يستدعي `new Appointment`. وهو يحتوي المواعيد، فيستطيع فحص التداخلات والفواصل قبل إضافة الجديد. ولا تعتمد الخدمة إلا على `Schedule`، لا على كيفية بناء المواعيد.

## مثال

`Schedule` هو المنشئ لأنه يجمّع المواعيد ويملك أغلب بيانات التهيئة (الممارس، والتاريخ، وقاعدة الفاصل). ولا يوفّر المستدعي إلا ما يعرفه هو وحده.

```typescript
type IdGenerator = () => string;

class Appointment {
  readonly end: Date;

  constructor(
    readonly id: string,
    readonly practitionerId: string,
    readonly patientId: string,
    readonly start: Date,
    readonly minutes: number,
  ) {
    this.end = new Date(start.getTime() + minutes * 60_000);
  }

  overlaps(other: { start: Date; end: Date }, bufferMinutes: number): boolean {
    const buffer = bufferMinutes * 60_000;
    return this.start.getTime() < other.end.getTime() + buffer
      && other.start.getTime() < this.end.getTime() + buffer;
  }
}

class Schedule {
  private readonly appointments: Appointment[] = [];

  constructor(
    readonly practitionerId: string,
    readonly day: string, // ISO date, e.g. "2026-05-14"
    private readonly bufferMinutes: number,
    private readonly newId: IdGenerator,
  ) {}

  // Creator: Schedule contains Appointments and holds most of the initializing data.
  book(patientId: string, start: Date, minutes: number): Appointment {
    if (start.toISOString().slice(0, 10) !== this.day) throw new Error("appointment is not on this day");
    if (minutes < 10 || minutes > 120) throw new Error("appointments last 10 to 120 minutes");

    const candidate = new Appointment(this.newId(), this.practitionerId, patientId, start, minutes);
    const clash = this.appointments.find((a) => a.overlaps(candidate, this.bufferMinutes));
    if (clash) throw new Error(`overlaps appointment ${clash.id}`);

    this.appointments.push(candidate);
    return candidate;
  }

  list(): readonly Appointment[] {
    return this.appointments;
  }
}
```

تنسّق طبقة التطبيق التحميل والحفظ، ولا تبني `Appointment` بنفسها أبدًا:

```typescript
interface ScheduleRepository {
  load(practitionerId: string, day: string): Promise<Schedule>;
  save(schedule: Schedule): Promise<void>;
}

interface BookAppointment {
  practitionerId: string;
  patientId: string;
  start: Date;
  minutes: number;
}

class BookingService {
  constructor(private readonly schedules: ScheduleRepository) {}

  async book(cmd: BookAppointment): Promise<Appointment> {
    const day = cmd.start.toISOString().slice(0, 10);
    const schedule = await this.schedules.load(cmd.practitionerId, day);
    const appointment = schedule.book(cmd.patientId, cmd.start, cmd.minutes);
    await this.schedules.save(schedule);
    return appointment;
  }
}

// Usage in a test, with an in-memory repository and predictable ids.
let next = 0;
const schedule = new Schedule("dr-okafor", "2026-05-14", 5, () => `appt-${++next}`);
schedule.book("pat-17", new Date("2026-05-14T09:00:00Z"), 30);
schedule.book("pat-22", new Date("2026-05-14T09:40:00Z"), 20); // fine: 10 minutes after the first ends
// schedule.book("pat-31", new Date("2026-05-14T09:32:00Z"), 15); // throws: inside the 5-minute buffer
```

يمر كل مستدعٍ (الويب، والهاتف، وسطح المكتب، ومهمة الاستيراد) عبر `schedule.book()`، فتُفرض قواعد التداخل والفاصل مرة واحدة. ويُحقن مولّد المعرّفات فتكون الاختبارات حتمية؛ وهذا [حقن التبعيات](../حقن-التبعيات/) يساعد المنشئ على البقاء قابلًا للاختبار.

إن احتجت إلى حماية أقوى في TypeScript، التي لا تملك رؤية خاصة بالحزمة، يمكنك إبقاء مُنشئ `Appointment` خارج الصادرات العامة للوحدة وتصدير النوع فقط، فلا يستطيع بناءه إلا `Schedule` في الوحدة نفسها.

## متى تستخدمه

- حين توجد علاقة كل وجزء: ينشئ الطلب بنوده، والفاتورة عناصرها، وقائمة التشغيل مدخلاتها، والجدول مواعيده.
- حين يحتفظ صنف بسجل أو يومية للكائنات المُنشأة، مثل دفتر أستاذ ينشئ قيود الدفتر أو مسار تدقيق ينشئ أحداث التدقيق.
- حين يحمل صنف أصلًا أغلب البيانات اللازمة لتهيئة الكائن الجديد، فلن يضيف تمرير تلك البيانات إلى مكان آخر إلا معاملات.
- حين يجب أن تفرض الحاوية ثوابت عبر أجزائها (لا تداخلات، وإجماليات ضمن الحدود، وأسماء فريدة)، فيجب أن تتحكم في الإدراج.
- حين تنمذج [التجميعة](../التجميعة/) في التصميم الموجّه بالمجال: ينبغي أن ينشئ جذر المجموع الكيانات داخل حدوده.

## متى لا تستخدمه

- حين يكون الإنشاء معقدًا أو مشروطًا: اختيار صنف فرعي من التهيئة، أو بناء رسم كائنات عميق، أو إعادة تدوير النسخ. استخدم [طريقة المصنع](../طريقة-المصنع/)، أو المصنع المجرد، أو الباني، أو [مجمّع الكائنات](../مجمّع-الكائنات/).
- حين يكون الكائن المُنشأ متعاون خدمة (بوابة دفع، أو مرسل بريد، أو ساعة). ينبغي أن تتلقى الأصناف المتعاونين، لا أن تبنيهم؛ ودع جذر تركيب أو حاوية ينشئهم.
- حين يجعل اتباع المنشئ صنفًا ينشئ كائنات لا علاقة أخرى له بها، لمجرد أنه صادف أنه يحمل بعض البيانات. فذلك يضيف اقترانًا بدلًا من إعادة استخدامه.
- حين تكون الكائنات المُنشأة [الكيان](../الكيان/) مستقلة بدورة حياة خاصة بها، لا أجزاء من المنشئ. فالعميل لا «يحتوي» الطلبات التي يسجّلها متجر عنه؛ وخدمة تطبيق أو مصنع منفصل أوضح.
- حين تعيد تشكيل الكائنات من التخزين. فالتحميل اهتمام استمرارية، فينبغي أن يعيد مستودع أو [مُخطِّط البيانات](../مُخطِّط-البيانات/) بناء الكائن، لا حاوية المجال.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا اقتران جديد: يعرف المنشئ الصنف المُنشأ أصلًا | قد يربط الحاوية بأصناف ملموسة، فيصعّب الاستبدال |
| تعيش قواعد البناء وثوابت الحاوية معًا | تنمو للحاويات طرق إضافية (`book` و`addLine` و`record`) لكل نوع جزء |
| لا يستطيع المستدعون تجاوز التحقق ببناء الأجزاء وإدراجها بأنفسهم | غير مناسب للإنشاء الذي يتغير حسب التهيئة أو البيئة |
| يدعم حدود المجاميع في التصميم الموجّه بالمجال | قد تكون المُنشئات المخفية محرجة للاختبارات التي تريد بناء الأجزاء مباشرة |
| بسيط: لا أصناف مصانع إضافية للحالات العادية | إن أُفرط في استخدامه، ينشر `new` عبر أصناف المجال لأشياء ينبغي أن تُحقن |

التوتر المحوري بين إعادة استخدام الاقتران الموجود والتحكم في التنوع. يقول المنشئ: أنت تعتمد أصلًا على هذا الصنف، فإنشاؤه لا يكلّف شيئًا إضافيًا. وهذا صحيح لأجزاء الكل. ويتوقف عن الصحة حين يمكن أن يتنوع الشيء الجاري إنشاؤه (تطبيقات مختلفة، وبيئات مختلفة)، لأن المنشئ يصبح حينها مثبّتًا على اختيار ملموس واحد. استخدم المنشئ لأجزاء المجال، وانتقل إلى مصنع أو حقن حين يظهر التنوع أو التعقيد.

## ملاحظات التنفيذ

- **فضّل العلاقة الأقوى.** قائمة لارمان مرتبة. الاحتواء يغلب التسجيل، والتسجيل يغلب الاستخدام القريب، والاستخدام القريب يغلب مجرد حمل البيانات.
- **اكشف أفعالًا، لا مجموعات.** `schedule.book(...)` أفضل من `schedule.appointments.push(...)`. وإعادة عرض للقراءة فقط للأجزاء تمنع تجاوز المنشئ.
- **احقن ما يتغير، وأنشئ ما ينتمي.** ينشئ الجدول المواعيد؛ ويتلقى مولّد معرّفاته وساعته. وهذا يُبقي المجال حتميًا في الاختبارات.
- **أعِد الكائن المُنشأ.** كثيرًا ما يحتاج المستدعون إلى معرّفه لاستجابة أو حدث. وإعادته أبسط من جعلهم يبحثون في الحاوية بعد ذلك.
- **استخدم المنشئ لإعادة البناء بحذر.** حين يعيد مستودع بناء جدول من الصفوف، ينبغي ألا يستدعي `book()` (التي ستعيد تشغيل تحققات مقصودة للحجوزات الجديدة). وفّر مسارًا منفصلًا مسمّى بوضوح لإعادة الترطيب.

## استخدامات معروفة

- في نموذج كائنات المستند (DOM)، تنشئ `Document.createElement()` عناصر تنتمي إلى ذلك المستند، لأن المستند يملك عُقده.
- تجعل دراسة حالة نقاط البيع للارمان `Sale` ينشئ نسخ `SalesLineItem`، وهو التوضيح القانوني للنمط.
- تمنح قواعد شيفرة التصميم الموجّه بالمجال عادةً جذور المجاميع طرقًا مثل `order.addLine(...)` تبني الكيانات الفرعية داخليًا.

## أنماط ذات صلة

- [خبير المعلومات](../خبير-المعلومات/): حين يحمل المنشئ بيانات التهيئة، يكون المنشئ حالة خاصة من الخبير.
- [الاقتران المنخفض](../الاقتران-المنخفض/): الهدف الكامن؛ يختار المنشئ الصنف الذي يضيف الإنشاء له أقل اقتران.
- [المصنع](../المصنع/): البديل حين يكون الإنشاء أعقد أو أكثر تنوعًا من أن يتولاه صنف مجال.
- [طريقة المصنع](../طريقة-المصنع/): يتيح للأصناف الفرعية تقرير أي صنف ملموس ينشئ المنشئ نسخته.
- [المصنع المجرد](../المصنع-المجرد/): ينشئ عائلات من الكائنات المترابطة دون تسمية أصناف ملموسة.
- [الباني](../الباني/): يفصل البناء خطوة بخطوة لكائن معقد عن تمثيله.
- [التجميعة](../التجميعة/): حد التصميم الموجّه بالمجال الذي يعمل الجذر داخله منشئًا.
- [حقن التبعيات](../حقن-التبعيات/): الطريقة الصحيحة للحصول على متعاونين ينبغي أن يستخدمهم صنف لا أن ينشئهم.

## المراجع وقراءات إضافية

- Craig Larman، *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*، الطبعة الثالثة، Prentice Hall، 2004. البيان الأصلي للمنشئ وقائمة شروطه المرتبة.
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. الأنماط الإنشائية المستخدمة حين لا يكفي المنشئ.
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. المجاميع، والمصانع للإنشاء المعقد.
- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. البند 1، «Consider static factory methods instead of constructors».
- Mark Seemann وSteven van Deursen، *Dependency Injection Principles, Practices, and Patterns*، Manning، 2019. عن سبب وجوب حقن الخدمات بدلًا من إنشائها.
- Martin Fowler، «Inversion of Control Containers and the Dependency Injection pattern»، 2004. <https://martinfowler.com/articles/injection.html>
- ويكيبيديا، «GRASP (object-oriented design)». <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
- ويكيبيديا، «Factory (object-oriented programming)». <https://en.wikipedia.org/wiki/Factory_(object-oriented_programming)>
