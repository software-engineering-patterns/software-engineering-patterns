---
title: كائن القيمة
slug: كائن-القيمة
category: enterprise-application
kind: pattern
summary: كائن صغير، غير قابل للتغيير عادةً، تقوم مساواته على القيم التي يحملها لا على الهوية، مثل نطاق تواريخ، أو عنوان بريد إلكتروني، أو مبلغ مالي.
aliases:
  - كائن القيمة
  - نوع القيمة
  - Value Object
  - Value Type
tags:
  - poeaa
  - domain-driven-design
  - immutability
  - modeling
related:
  - المال
  - الكيان
  - الكائن-غير-القابل-للتغيير
  - القيمة-المضمّنة
  - هوس-الأنواع-البدائية
  - استبدال-النوع-البدائي-بكائن
  - تحويل-المرجع-إلى-قيمة
  - المُنشئ-الذكي
---
# كائن القيمة

## ملخص

ينمذج كائن القيمة مفهومًا وصفيًا، مثل نطاق تواريخ، أو عنوان بريد إلكتروني، أو كمية، أو مبلغ مالي، كائنًا ليست هويته أكثر من قيمه. وكائنا قيمة بالقيم نفسها قابلان للتبادل، فتقارن المساواة القيم، لا الإشارات. ولأنهما قابلان للتبادل، ينبغي أن تكون كائنات القيمة غير قابلة للتغيير: تستبدل واحدًا، ولا تعدّله أبدًا. إنها لبنات البناء الصغيرة الحادة التي تُبقي نموذج النطاق صادقًا.

## أسماء أخرى

نوع القيمة. ويصف نمط «Whole Value» الأقدم لـWard Cunningham الغريزة نفسها: مثّل كمية من النطاق كائنًا واحدًا يحمل معناه، بدلًا من رقم أو سلسلة عارية.

## الغرض

تمثيل مفهوم نطاق تعرّفه سماته كائنًا يتحقق من ذاته، وغير قابل للتغيير، بمساواة قائمة على القيمة، حتى يمكن مشاركته، ونسخه، ومقارنته، وتمريره بحرية دون أخطاء التسمية المستعارة، وحتى تعيش القواعد عن ذلك المفهوم في مكان واحد.

## المشكلة

تخيّل خدمة الحجز لسلسلة فنادق صغيرة. للحجز بريد إلكتروني للنزيل وتاريخا وصول ومغادرة. وفي النسخة الأولى هي حقول عادية:

```typescript
interface Booking {
  roomId: string;
  guestEmail: string;
  checkIn: Date;
  checkOut: Date;
}
```

على مدى عام، تهبط الأخطاء التالية في متتبع المشكلات:

- **التسمية المستعارة.** تنسخ أداة موظفين حجزًا لإنشاء حجز مشابه لغرفة ثانية: `{ ...original, roomId: "204" }`. ينسخ النشر الإشارة إلى كائنات `Date` نفسها. وحين يمدد الموظف الإقامة الثانية بـ`copy.checkOut.setDate(copy.checkOut.getDate() + 1)`، تتحرك مغادرة الحجز الأول أيضًا. ويسمّي فاولر هذا [خطأ التسمية المستعارة](https://martinfowler.com/bliki/AliasingBug.html)، ولا يوجد إلا لأن كائنًا قابلًا للتغيير يُعامل قيمةً.
- **قواعد مبعثرة.** يُفرض «يجب أن تكون المغادرة بعد الوصول» في نموذج الويب، ومعالج الواجهة البرمجية، ومهمة الاستيراد، كلٌّ بشكل مختلف قليلًا. وتقبل مهمة الاستيراد إقامات بصفر ليالٍ.
- **مساواة خاطئة.** يُجري كشف التكرار `a.checkIn === b.checkIn`، الذي يقارن الإشارات ويكون دائمًا خاطئًا لتاريخين محلَّلين منفصلين.
- **تطبيع غير متسق.** ينتج `Pat@Example.COM` و`Pat@example.com` ملفّي نزيل لأن أحدًا لم يتفق على أين يُطبَّع البريد.
- **حسابات مكررة.** يُحسب عدد الليالي في أربعة أماكن، أحدها يخطئ في التوقيت الصيفي لأنه يقسم أجزاء الثانية بالتوقيت المحلي على 24 ساعة.

كل خطأ صغير. ومعًا هي رائحة [هوس الأنواع البدائية](../هوس-الأنواع-البدائية/): مفهوم نطاق بقواعد يمثّله نوع عام الغرض لا يعرف أيًّا منها.

## السياق والقوى المؤثرة

- **بعض المفاهيم بلا هوية.** للنزيل هوية (يستطيع النزيل نفسه تغيير بريده). ولنطاق التواريخ لا: نطاقان يغطيان الليالي نفسها النطاق نفسه.
- **الإشارات رخيصة المشاركة وخطرة التعديل.** مشاركة كائن فعالة حتى يغيّره أحدهم في مكانه.
- **يريد التحقق موطنًا واحدًا.** إن تحقق كل مستدعٍ، يتحقق كل مستدعٍ بشكل مختلف.
- **تتخذ اللغات مساواة الإشارة افتراضيًا.** في JavaScript، تقارن `===`، ومفاتيح `Map`، وعضوية `Set` كلها الإشارات للكائنات.
- **للأنواع الصغيرة كلفة.** يحتاج كل نوع جديد إنشاءً، وتسلسلًا، وربط استمرارية، واسمًا يتفق عليه الناس.
- **تفضّل الاستمرارية الأعمدة المسطحة.** تخزّن قواعد البيانات نطاق التواريخ عمودين، لا كائنًا.

## الحل

غلّف المفهوم في صنف صغير:

1. **يتحقق عند الإنشاء.** يضمن مُنشئ خاص ومصنع ثابت ([المُنشئ الذكي](../المُنشئ-الذكي/)) ألا توجد نسخة غير صالحة. فحالما تمسك `DateRange`، فهو نطاق صالح.
2. **غير قابل للتغيير.** كل الحقول للقراءة فقط، والعمليات «المغيِّرة» تعيد نسخة جديدة. وهذا يزيل أخطاء التسمية المستعارة كليًا: مشاركة قيمة غير قابلة للتغيير آمنة دائمًا. (انظر [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/).)
3. **يقارن بالقيمة.** تقارن طريقة `equals` السمات. وحين تتيح اللغة، تجاوز المساواة والتجزئة أيضًا؛ وفي TypeScript توفّر `equals` وحين تحتاج مجموعات مجزأة، `key` سلسلة قانونية.
4. **يملك سلوكه.** تعيش طرق مثل `nights`، و`overlaps`، و`extendBy` على القيمة، لا في دوال مساعدة مبعثرة حول قاعدة الشيفرة.

المشاركون ببساطة:

- **كائن القيمة**: النوع غير القابل للتغيير بمساواة القيمة وسلوك النطاق.
- **المالك**: عادةً [الكيان](../الكيان/) أو كائن قيمة آخر يحمل القيم سماتٍ ويستبدلها بدلًا من تعديلها.

كائنات القيمة محورية في [التصميم الموجه بالنطاق](https://en.wikipedia.org/wiki/Domain-driven_design)، حيث يقابلها Eric Evans بالكيانات: يُعرَّف الكيان بخيط هوية يستمر عبر التغيير، ويُعرَّف كائن القيمة بسماته وحدها. وفي *Patterns of Enterprise Application Architecture* (PoEAA)، يقدّم فاولر كائن القيمة نمطًا أساسيًا ويشير إلى أن السؤال الحاسم هل المساواة قائمة على الهوية أم على القيم. و[المال](../المال/) أشهر كائنات القيمة على الإطلاق وله مدخله الخاص.

## البنية

```mermaid
classDiagram
    class Booking {
        +id: string
        +roomId: string
        +guest: EmailAddress
        +stay: DateRange
        +extend(nights)
    }
    class DateRange {
        <<value object>>
        +checkIn: string
        +checkOut: string
        +nights: number
        +overlaps(other) boolean
        +extendBy(nights) DateRange
        +equals(other) boolean
    }
    class EmailAddress {
        <<value object>>
        +value: string
        +domain: string
        +equals(other) boolean
    }
    Booking *-- DateRange
    Booking *-- EmailAddress
```

`Booking` كيان: له معرّف وتتغير حالته مع الوقت. وسماته `stay` و`guest` قيم. وحين تُمدد إقامة، يستبدل الحجز `DateRange` بآخر جديد يعيده `extendBy`؛ ولا يُعدَّل النطاق القديم أبدًا، فلا تتأثر أي شيفرة أخرى تمسكه.

## مثال

نوع خطأ مشترك وكائنا قيمة. تُخزَّن التواريخ أرقام أيام منذ عصر Unix بتوقيت UTC، ما يتجنب المناطق الزمنية والتوقيت الصيفي لمفاهيم الأيام الكاملة مثل ليالي الفندق.

```typescript
export class InvalidValueError extends Error {
  constructor(kind: string, raw: string) {
    super(`Invalid ${kind}: "${raw}"`);
    this.name = "InvalidValueError";
  }
}

const DAY_MS = 86_400_000;

function toEpochDay(iso: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) throw new InvalidValueError("date", iso);
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) throw new InvalidValueError("date", iso);
  return ms / DAY_MS;
}

const toIso = (epochDay: number): string => new Date(epochDay * DAY_MS).toISOString().slice(0, 10);

export class DateRange {
  private constructor(private readonly start: number, private readonly end: number) {
    Object.freeze(this);
  }

  static of(checkIn: string, checkOut: string): DateRange {
    const start = toEpochDay(checkIn);
    const end = toEpochDay(checkOut);
    if (end <= start) throw new InvalidValueError("date range", `${checkIn}..${checkOut}`);
    return new DateRange(start, end);
  }

  get checkIn(): string { return toIso(this.start); }
  get checkOut(): string { return toIso(this.end); }
  get nights(): number { return this.end - this.start; }

  overlaps(other: DateRange): boolean {
    return this.start < other.end && other.start < this.end;
  }

  includesNightOf(date: string): boolean {
    const day = toEpochDay(date);
    return day >= this.start && day < this.end;
  }

  extendBy(nights: number): DateRange {
    if (!Number.isInteger(nights) || this.end + nights <= this.start) {
      throw new InvalidValueError("extension", String(nights));
    }
    return new DateRange(this.start, this.end + nights);
  }

  equals(other: DateRange): boolean {
    return this.start === other.start && this.end === other.end;
  }

  get key(): string { return `${this.checkIn}/${this.checkOut}`; }
  toString(): string { return this.key; }
  toJSON(): { checkIn: string; checkOut: string } { return { checkIn: this.checkIn, checkOut: this.checkOut }; }
}

export class EmailAddress {
  private constructor(readonly value: string) {
    Object.freeze(this);
  }

  static parse(raw: string): EmailAddress {
    const trimmed = raw.trim();
    const at = trimmed.lastIndexOf("@");
    if (at < 1 || at === trimmed.length - 1 || /\s/.test(trimmed)) throw new InvalidValueError("email", raw);
    // The domain part is case-insensitive; the local part is kept as entered.
    return new EmailAddress(`${trimmed.slice(0, at)}@${trimmed.slice(at + 1).toLowerCase()}`);
  }

  get domain(): string { return this.value.slice(this.value.lastIndexOf("@") + 1); }
  equals(other: EmailAddress): boolean { return this.value === other.value; }
  toString(): string { return this.value; }
  toJSON(): string { return this.value; }
}
```

يحمل الكيان القيم ويستبدلها. ولا يمد يده داخل واحدة لتغييرها أبدًا:

```typescript
export class Booking {
  constructor(
    readonly id: string,
    readonly roomId: string,
    private guestEmail: EmailAddress,
    private dates: DateRange,
  ) {}

  get guest(): EmailAddress { return this.guestEmail; }
  get stay(): DateRange { return this.dates; }

  extend(nights: number): void {
    this.dates = this.dates.extendBy(nights); // replace, never mutate
  }

  changeGuestEmail(email: EmailAddress): void {
    this.guestEmail = email;
  }

  conflictsWith(other: Booking): boolean {
    return this.roomId === other.roomId && this.id !== other.id && this.stay.overlaps(other.stay);
  }
}

// Usage
const stay = DateRange.of("2026-07-10", "2026-07-13");
const first = new Booking("b-1", "203", EmailAddress.parse(" Pat@Example.COM "), stay);
const second = new Booking("b-2", "204", EmailAddress.parse("pat@example.com"), stay); // sharing is safe

second.extend(1);
console.log(first.stay.toString(), second.stay.toString()); // 2026-07-10/2026-07-13 2026-07-10/2026-07-14
console.log(first.guest.equals(second.guest));              // false: local part case is preserved
console.log(stay.equals(DateRange.of("2026-07-10", "2026-07-13"))); // true
console.log(stay === DateRange.of("2026-07-10", "2026-07-13"));      // false: never use === for values

// JavaScript collections compare object references, so key by the canonical string.
const nightsByRange = new Map<string, number>();
nightsByRange.set(stay.key, stay.nights);
console.log(nightsByRange.get(DateRange.of("2026-07-10", "2026-07-13").key)); // 3

DateRange.of("2026-02-30", "2026-03-02"); // throws InvalidValueError: Invalid date: "2026-02-30"
```

لاحظ ما اختفى. توجد قاعدة «المغادرة بعد الوصول»، وعدد الليالي، وفحص التداخل، وتطبيع البريد كلٌّ مرة واحدة بالضبط. ولا يمكن أن يحدث خطأ التسمية المستعارة من المشكلة، لأن `extend` يبدّل نطاقًا جديدًا والمشترك مجمّد. وأي دالة تستقبل `DateRange` تستطيع تخطي التحقق، لأن غير الصالح لا يمكن إنشاؤه.

## متى تستخدمه

- حين يُعرَّف مفهوم بالكامل بسماته: المبالغ، والكميات، والقياسات، والنطاقات، والإحداثيات، والعناوين، والمعرّفات مثل SKU أو ISBN، وعناوين البريد، والألوان.
- حين يحمل نوع بدائي (`string`، و`number`، و`Date`) قواعد تُفحص حاليًا في عدة أماكن.
- حين تسافر عدة حقول معًا دائمًا (بداية ونهاية، ومبلغ وعملة، وخط عرض وخط طول)؛ هذه رائحة [كتل البيانات](../كتل-البيانات/).
- حين تشارك كائنًا بين عدة مالكين وتحتاج استبعاد أخطاء التسمية المستعارة.
- حين تريد أن تقول تواقيع الدوال ما تعنيه: `reserve(room: RoomNumber, stay: DateRange)` بدلًا من `reserve(room: string, from: Date, to: Date)`.

## متى لا تستخدمه

- حين يكون للشيء هوية تستمر بينما تتغير سماته، مثل عميل، أو طلب، أو حساب مصرفي. فنمذجه [الكيان](../الكيان/).
- حين تكون البيانات حاملًا عابرًا يعبر حدًا بلا سلوك، مثل حمولة طلب. فـ[كائن نقل البيانات](../كائن-نقل-البيانات/) يكفي؛ وحوّله إلى كائنات قيمة عند الحافة.
- حين لا يضيف النوع الإضافي شيئًا: `number` عادي لعداد حلقة أو علامة `boolean` مقبول.
- حين لا تحتاج إلا أن يتوقف المترجم عن الخلط بين سلسلتين، بلا سلوك أو تحقق. فـ[النوع الموسوم](../النوع-الموسوم/) أخف.
- في حلقة رقمية ضيقة حيث تخصيص ملايين الكائنات الصغيرة بطيء جدًا بشكل قابل للقياس. أبقِ الأنواع البدائية داخل الحلقة الساخنة وغلّف النتائج.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يعيش التحقق وقواعد النطاق في مكان واحد | أنواع أكثر للتسمية، والإنشاء، والتسلسل، والربط بالتخزين |
| القيم غير القابلة للتغيير آمنة المشاركة، والتخزين المؤقت، والاستخدام عبر الخيوط | كل «تغيير» يخصص كائنًا جديدًا |
| تطابق مساواة القيمة كيف يتحدث النطاق عن المفهوم | لا تعطي JavaScript مساواة قيمة أصلية؛ ويجب أن تستخدم `equals` والمفاتيح باتساق |
| تصبح التواقيع موثّقة ذاتيًا ومفحوصة الأنواع | تحتاج الاستمرارية والتسلسل شيفرة ربط صريحة |
| يزيل أخطاء التسمية المستعارة بالبناء | قد تغلّف الفرق الجديدة على الفكرة كل شيء، بما فيه المفاهيم ذات الهوية |

التوتر المحوري بين التعبيرية والمراسم. النوع البدائي بلا جهد في الإنشاء ولا يكلّف شيئًا حتى تبدأ قواعده في التسرب إلى كل مكان؛ ويكلّف كائن القيمة صنفًا، ومصنعًا، وبعض الربط، ثم يردّ الثمن في كل مرة يستطيع مستدعٍ الوثوق به دون فحص. أنشئ كائنات قيمة للمفاهيم التي تحمل قواعد أو تسافر في مجموعات، ودع البيانات الخالية حقًا من القواعد تبقى بدائية. وعدم القابلية للتغيير الجزء الذي لا يُتنازل عنه: «كائن القيمة» القابل للتغيير أسوأ ما في العالمين، بكلفة صنف وأخطاء التسمية المستعارة لإشارة مشتركة.

## ملاحظات التنفيذ

- **جمّد، واجعل الحقول للقراءة فقط.** لا يفرض المترجم `readonly` إلا؛ ويوقف `Object.freeze(this)` أيضًا التعديل وقت التشغيل. والتجميد سطحي، فينبغي ألا يحمل كائن القيمة إلا أنواعًا بدائية أو قيمًا أخرى غير قابلة للتغيير.
- **لا تكشف الداخلية القابلة للتغيير أبدًا.** إعادة `Date` أو مصفوفة مخزنة تتيح للمستدعين تعديلها. خزّن أنواعًا بدائية (كما يفعل المثال بأرقام الأيام) أو أعد نسخًا.
- **وفّر مفتاحًا قانونيًا للمجموعات.** تقارن `Map` و`Set` الكائنات بالإشارة. وسلسلة `key`، أو ذاكرة تدويل مؤقتة تعيد النسخة نفسها للقيم المتساوية، تجعل القيم قابلة للاستخدام مفاتيح.
- **سلسل بتعمد.** يتحكم `toJSON` في صيغة السلك؛ وتستعيد دالة تحليل ثابتة مقابلة القيمة. ولا تدع مسلسِلًا عامًا يعيد بناء النسخ متجاوزًا المصنع وتحققه.
- **احفظ أعمدةً، لا جداول.** اربط القيمة في جدول مالكها بـ[القيمة المضمّنة](../القيمة-المضمّنة/)، أو في عمود واحد بـ[الكائن الكبير المتسلسل](../الكائن-الكبير-المتسلسل/) حين تكون معقدة. ونادرًا ما تستحق القيم جدولها ولا تستحق أبدًا عمود هويتها في النطاق.
- **صل إليها بإعادة الهيكلة.** يُدخل [استبدال النوع البدائي بكائن](../استبدال-النوع-البدائي-بكائن/) كائن قيمة لنوع بدائي؛ ويحوّل [تحويل المرجع إلى قيمة](../تحويل-المرجع-إلى-قيمة/) كائنًا مشتركًا قابلًا للتغيير إلى قيمة غير قابلة للتغيير.
- **اختبرها دوالَّ خالصة.** ليس لكائنات القيمة تبعيات، فاختباراتها سريعة وشاملة: قواعد الإنشاء، والمساواة، وكل عملية.
- **استخدم دعم اللغة حين يوجد.** توفر records في Java، وأنواع record في C#، وdata classes في Kotlin مساواة القيمة جاهزة؛ ولا تفعل TypeScript، فأبقِ طريقة `equals` قريبة من الحقول التي تقارنها.

## استخدامات معروفة

- أنواع `java.time` في منصة Java (`LocalDate`، و`Duration`، و`Instant`) قيم غير قابلة للتغيير بمساواة القيمة، رد فعل مباشر على `java.util.Date` القابل للتغيير.
- `java.math.BigDecimal` و`decimal.Decimal` في Python قيم رقمية غير قابلة للتغيير.
- أنواع `record` في C# وأصناف `record` في Java ميزات لغوية مصممة لأنواع شبيهة بالقيم بمساواة بنيوية.
- يُظهر إرشاد معمارية الخدمات المصغرة لـ.NET من Microsoft صنفًا أساسيًا `ValueObject` بمثال `Address` في فصول التصميم الموجه بالنطاق.
- السلاسل في Java، وC#، وPython، وJavaScript قيم غير قابلة للتغيير، ولهذا يمكن مشاركتها واستخدامها مفاتيح دون نسخ دفاعية.

## أنماط ذات صلة

- [المال](../المال/): كائن قيمة للمبالغ والعملات، بقواعد الحساب، والتقريب، والتوزيع.
- [الكيان](../الكيان/): النظير ذو الهوية ودورة الحياة؛ تحمل الكيانات كائنات القيمة سماتٍ.
- [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/): التقنية العامة؛ وتضيف كائنات القيمة مساواة القيمة وسلوك النطاق فوقها.
- [القيمة المضمّنة](../القيمة-المضمّنة/): كيف تخزّن حقول كائن قيمة داخل جدول مالكه.
- [هوس الأنواع البدائية](../هوس-الأنواع-البدائية/): الرائحة التي تعالجها كائنات القيمة.
- [استبدال النوع البدائي بكائن](../استبدال-النوع-البدائي-بكائن/): إعادة الهيكلة التي تُدخل كائن قيمة.
- [تحويل المرجع إلى قيمة](../تحويل-المرجع-إلى-قيمة/): إعادة الهيكلة التي تحوّل كائنًا مشتركًا قابلًا للتغيير إلى قيمة.
- [المُنشئ الذكي](../المُنشئ-الذكي/): تقنية الإنشاء التي تضمن صلاحية كل نسخة.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. مدخلا الفهرس «Value Object» و«Money». <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Value Object»، ملخص الفهرس على martinfowler.com. <https://martinfowler.com/eaaCatalog/valueObject.html>
- Martin Fowler، «ValueObject»، martinfowler.com bliki، 2016. <https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. يقابل الفصل 5 بين الكيانات وكائنات القيمة.
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013. فصل كامل عن تصميم كائنات القيمة.
- Dan Bergh Johnsson وDaniel Deogun وDaniel Sawano، *Secure by Design*، Manning، 2019. يقدّم «domain primitives»، كائنات قيمة مستخدمة تدبيرًا أمنيًا. <https://www.manning.com/books/secure-by-design>
- Ward Cunningham، «The CHECKS Pattern Language of Information Integrity»، في James O. Coplien وDouglas C. Schmidt (محرران)، *Pattern Languages of Program Design*، Addison-Wesley، 1995. يتضمن نمط «Whole Value».
- Microsoft، «Implement value objects»، .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/implement-value-objects>
- ويكيبيديا، «Value object». <https://en.wikipedia.org/wiki/Value_object>
