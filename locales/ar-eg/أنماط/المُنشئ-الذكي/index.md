---
title: المُنشئ الذكي
slug: المُنشئ-الذكي
category: functional
kind: pattern
summary: أخفِ المنشئ الخام لنوع واكشف دالة تفحص المدخل وتُرجع قيمة صالحة أو إخفاقًا صريحًا، فلا يمكن إنشاء نسخ غير صالحة أبدًا.
aliases:
  - المُنشئ الذكي
  - المنشئ المتحقِّق
  - المصنع المفحوص
  - Smart Constructor
  - Validating Constructor
  - Checked Factory
tags:
  - type-safety
  - validation
  - domain-modeling
  - invariants
related:
  - النوع-الموسوم
  - حلّل-لا-تتحقق
  - كائن-القيمة
  - نوع-النتيجة
  - نوع-الخيار
  - اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل
  - استبدال-المُنشئ-بدالة-مصنع
  - التحقق-من-المدخلات
---
# المُنشئ الذكي

## ملخص

المنشئ الذكي هو الطريقة العامة الوحيدة لإنشاء قيمة من نوع ما. يفحص المدخل مقابل قواعد النوع ويُرجع إما قيمة صالحة أو إخفاقًا صريحًا، عادةً [نوع النتيجة](../نوع-النتيجة/) أو [نوع الخيار](../نوع-الخيار/). ولأن المنشئ الخام مخفي، فكل قيمة من النوع في برنامجك معروف أنها تستوفي قواعده، والشيفرة التي تتلقى واحدة لا تحتاج أبدًا إلى الفحص ثانيةً.

## أسماء أخرى

المنشئ المتحقِّق (Validating Constructor)، والمصنع المفحوص (Checked Factory). وفي الشيفرة الكائنية التوجه تظهر الفكرة نفسها تابعَ مصنع ساكنًا بمنشئ خاص.

## الغرض

فرض [ثوابت](https://en.wikipedia.org/wiki/Class_invariant) النوع عند نقطة الإنشاء الوحيدة، حتى يكون وجود قيمة دليلًا على صلاحها، وجعل إمكانية الإخفاق مرئية في نوع إرجاع المنشئ.

## المشكلة

يمثّل نظام حجز في عيادة فترات المواعيد كائنات عادية:

```typescript
interface TimeSlot { start: Date; end: Date }
```

القواعد بسيطة: يجب أن تبدأ الفترة قبل أن تنتهي، وأن تبدأ وتنتهي على حد 15 دقيقة، وألا تدوم أكثر من أربع ساعات، وأن تقع ضمن ساعات العمل. وتُفحص القواعد في معالج نموذج الحجز. ثم تُضاف الواجهة البرمجية للجوال وينسخ أحدهم نصف الفحوص. ثم تنشئ مهمة استيراد جماعي فترات من جدول بيانات ولا تفحص شيئًا. ثم تبني ميزة إعادة الجدولة فترات جديدة بإضافة دقائق إلى القديمة، ولا يعيد أحد فحص المحاذاة على 15 دقيقة.

بعد ستة أشهر، ينهار عارض التقويم على فترة تسبق نهايتها بدايتها، وتحاسب مهمة الفوترة على موعد مدته 26 ساعة، ونمت لكل دالة تلمس `TimeSlot` `if (slot.end <= slot.start)` دفاعيتها الخاصة لأن أحدًا لا يثق بالبيانات. الفحوص ليست مفقودة؛ إنها مبعثرة، ومكررة، وغير متسقة. وكل مسار جديد ينشئ فترة فرصة جديدة لتخطيها.

السبب الجذري أن أي أحد يستطيع إنشاء `TimeSlot`، من أي شيء. يقول النوع «تاريخان»، بينما يقول المجال «نافذة موعد صالحة». والفجوة بين هاتين العبارتين حيث تعيش العلل.

## السياق والقوى المؤثرة

- **تنتمي الثوابت إلى النوع، لا المستدعي.** لا تتغير قواعد الفترة الصالحة حسب مجيئها من نموذج، أو واجهة برمجية، أو استيراد.
- **يحدث الإنشاء في أماكن كثيرة.** كل نقطة دخول جديدة فرصة لنسيان فحص.
- **الإخفاق طبيعي.** مدخلات المستخدمين كثيرًا ما تكون غير صالحة. ورمي الاستثناءات للحالات المتوقعة يخفي الإخفاق عن نظام الأنواع ويجعل المستدعين يخمّنون.
- **تريد الشيفرة اللاحقة اليقين.** ينبغي أن تستطيع شيفرة الفوترة، والعرض، والإشعارات افتراض الصلاح، لا إعادة التحقق منه.
- **تحتاج بعض القواعد سياقًا.** «ضمن ساعات العمل» يعتمد على تهيئة العيادة، فلا يناسب كل فحص منشئًا عاديًا.
- **حدود اللغة.** TypeScript بنيوية، فإخفاء منشئ يتطلب تقنية مقصودة: صنفًا بمنشئ `private`، أو وحدة لا تصدّر مصنعًا، أو [النوع الموسوم](../النوع-الموسوم/).

## الحل

اجعل المنشئ الخام غير قابل للوصول، وصدّر دالة تأخذ مدخلًا غير متحقق منه، وتفحص كل قاعدة، وتُرجع نوعًا يجعل الإخفاق صريحًا. المنشئ الذكي بوابة النوع الوحيدة. إن وُجدت قيمة، فقد مرت عبر البوابة.

المشاركون:

- **النوع المحمي**: النوع الذي يجب أن تصمد ثوابته، مثل `TimeSlot`. منشئه الخام خاص، أو نوعه موسوم حتى لا تستطيع الكائنات الحرفية استيفاءه.
- **المنشئ الذكي**: دالة مثل `TimeSlot.create(start, end)` تفحص القواعد وتُرجع `Result<TimeSlot, SlotError>` (أو `TimeSlot | undefined` حين لا يهم السبب).
- **نوع الخطأ**: وصف لسبب إخفاق الإنشاء، ويُفضل أن يكون اتحادًا مميَّزًا، حتى يستطيع المستدعون التفاعل مع إخفاقات محددة.
- **العمليات المشتقة**: دوال تنتج قيمًا جديدة من الصالحة (`slot.extendBy(minutes)`). إما تحافظ على الثابت بالبناء أو تعود عبر المنشئ الذكي.

تأتي الفكرة من مجتمع Haskell، حيث تصدّر وحدة نوعًا بلا منشئ بياناته وتصدّر دالة فحص مكانه. ويصف مدخل HaskellWiki هذا بالضبط: أبقِ المنشئ خاصًا، وصدّر دالة تفرض القاعدة وقت التشغيل. وينتقل النمط جيدًا إلى أي لغة بصورة ما من [التغليف](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)).

## البنية

```mermaid
flowchart LR
    Form[booking form] --> SC["TimeSlot.create(start, end)"]
    Api[mobile API] --> SC
    Import[bulk import] --> SC
    SC -->|ok| Slot[TimeSlot: always valid]
    SC -->|error| Err["SlotError: reversed, misaligned, too long"]
    Slot --> Billing[billing]
    Slot --> Calendar[calendar]
    Slot --> Ext["slot.extendBy(m)"] --> SC
```

تمر كل نقطة دخول عبر دالة واحدة. تصبح النجاحات قيم `TimeSlot` يقبلها المستهلكون اللاحقون بلا إعادة فحص. وتعود الإخفاقات بيانات، فتقرر كل نقطة دخول كيف تبلغ عنها: يعرض النموذج رسالة حقل، وتُرجع الواجهة البرمجية 422، وتكتب مهمة الاستيراد صفًا في تقرير أخطاء. وتعود العمليات التي تشتق فترات جديدة عبر البوابة نفسها.

## مثال

يبقي نوع `Result` صغير الإخفاق صريحًا:

```typescript
type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });
```

للنوع المحمي منشئ خاص، فلا تُترجم `new TimeSlot(...)` خارج الصنف، وحقوله للقراءة فقط:

```typescript
type SlotError =
  | { kind: "invalid-date"; field: "start" | "end" }
  | { kind: "reversed" }
  | { kind: "misaligned"; minutes: number }
  | { kind: "too-long"; maxMinutes: number };

const SLOT_GRANULARITY_MIN = 15;
const MAX_SLOT_MIN = 240;
const MINUTE_MS = 60_000;

export class TimeSlot {
  private constructor(readonly start: Date, readonly end: Date) {}

  static create(start: Date, end: Date): Result<TimeSlot, SlotError> {
    if (Number.isNaN(start.getTime())) return err({ kind: "invalid-date", field: "start" });
    if (Number.isNaN(end.getTime())) return err({ kind: "invalid-date", field: "end" });
    if (end <= start) return err({ kind: "reversed" });

    for (const d of [start, end]) {
      const minutes = d.getUTCMinutes();
      if (minutes % SLOT_GRANULARITY_MIN !== 0 || d.getUTCSeconds() !== 0 || d.getUTCMilliseconds() !== 0) {
        return err({ kind: "misaligned", minutes });
      }
    }
    if (end.getTime() - start.getTime() > MAX_SLOT_MIN * MINUTE_MS) {
      return err({ kind: "too-long", maxMinutes: MAX_SLOT_MIN });
    }
    // Defensive copies: callers cannot mutate our dates later.
    return ok(new TimeSlot(new Date(start), new Date(end)));
  }

  get durationMinutes(): number {
    return (this.end.getTime() - this.start.getTime()) / MINUTE_MS;
  }

  // Derived values go back through the gate.
  extendBy(minutes: number): Result<TimeSlot, SlotError> {
    return TimeSlot.create(this.start, new Date(this.end.getTime() + minutes * MINUTE_MS));
  }

  overlaps(other: TimeSlot): boolean {
    return this.start < other.end && other.start < this.end;
  }
}
```

تحصل القواعد التي تحتاج سياقًا خارجيًا على منشئها الذكي الخاص مطبَّقًا فوقه. تختلف ساعات العمل لكل عيادة، فتأخذ دالة ثانية التهيئة وتُرجع نوعًا أضيق:

```typescript
interface OpeningHours { opensAtHourUtc: number; closesAtHourUtc: number }

declare const bookable: unique symbol;
export type BookableSlot = TimeSlot & { readonly [bookable]: true };

type BookingError = SlotError | { kind: "outside-hours" };

export function toBookableSlot(slot: TimeSlot, hours: OpeningHours): Result<BookableSlot, BookingError> {
  const startHour = slot.start.getUTCHours();
  const endHour = slot.end.getUTCHours() + slot.end.getUTCMinutes() / 60;
  const sameDay = slot.start.toISOString().slice(0, 10) === slot.end.toISOString().slice(0, 10);
  if (!sameDay || startHour < hours.opensAtHourUtc || endHour > hours.closesAtHourUtc) {
    return err({ kind: "outside-hours" });
  }
  return ok(slot as BookableSlot);
}
```

الآن تحلل نقاط الدخول مرة ويثق المنطق الجوهري بمدخلاته. لاحظ أن `bookAppointment` لا تحتوي أي فحوص إطلاقًا:

```typescript
declare function saveAppointment(patientId: string, slot: BookableSlot): Promise<string>;

async function bookAppointment(patientId: string, slot: BookableSlot): Promise<string> {
  // No validation here: the type guarantees it already happened.
  return saveAppointment(patientId, slot);
}

const messages: Record<BookingError["kind"], string> = {
  "invalid-date": "Please enter a valid date and time.",
  reversed: "The appointment must end after it starts.",
  misaligned: "Appointments start and end on the quarter hour.",
  "too-long": "Appointments can be at most four hours.",
  "outside-hours": "That time is outside opening hours.",
};

export async function handleBookingForm(form: { patientId: string; start: string; end: string }) {
  const hours: OpeningHours = { opensAtHourUtc: 8, closesAtHourUtc: 18 };
  const slot = TimeSlot.create(new Date(form.start), new Date(form.end));
  if (!slot.ok) return { status: 422, message: messages[slot.error.kind] };

  const bookableSlot = toBookableSlot(slot.value, hours);
  if (!bookableSlot.ok) return { status: 422, message: messages[bookableSlot.error.kind] };

  const id = await bookAppointment(form.patientId, bookableSlot.value);
  return { status: 201, message: `Booked ${id}` };
}

// @ts-expect-error: the constructor is private
const forged = new TimeSlot(new Date(), new Date(0));
```

جدول `Record<BookingError["kind"], string>` مكافأة صغيرة لنمذجة الأخطاء اتحادًا: أضف نوع إخفاق جديدًا فيشير المترجم إلى كل مكان يجب أن يصفه.

## متى تستخدمه

- حين تكون لنوع قواعد تتجاوز شكله: النطاقات، والصيغ، والترتيب بين الحقول، وعدم الفراغ، أو الاتساق بين الأجزاء.
- حين تُنشأ قيم النوع من مدخلات غير موثوقة في أكثر من مكان.
- حين تجد التحقق نفسه مكررًا في عدة دوال، أو فحوصًا دفاعية في عمق منطق العمل.
- حين يكون الإخفاق في الإنشاء مآلًا متوقعًا (مدخلات المستخدمين، والاستيرادات) ويجب أن يعالجه المستدعون عن قصد.
- حين تريد [كائن القيمة](../كائن-القيمة/) صلاحه مضمون لا مأمول.

## متى لا تستخدمه

- حين لا تكون للنوع ثوابت تتجاوز ما يصرّح به نظام الأنواع أصلًا. فـ`{ name: string; quantity: number }` الذي يقبل أي قيم لا يحتاج بوابة.
- حين يكون المدخل غير الصالح خطأً برمجيًا، لا خطأ مستخدم، وينبغي أن ينهار بصخب. فالمنشئ العادي الذي يرمي (أو التأكيد) أبسط.
- حين تستطيع اللغة التصريح بالقاعدة في النوع مباشرة. فضّل اتحادًا من الحرفيات أو نوع صف غير فارغ على فحص وقت التشغيل حين يستطيع نظام الأنواع التعبير عنه؛ انظر [اجعل الحالات غير القانونية غير قابلة للتمثيل](../اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل/).
- حين تعتمد القاعدة على حالة خارجية قابلة للتغيير قد تتغير بعد الإنشاء (مستويات المخزون، وأرصدة الحسابات). فالقيمة المنشأة لا تستطيع البقاء صالحة مقابل بيانات تتحرك؛ افحص تلك القواعد لحظة الاستخدام.
- حين يكون النوع كائن نقل بيانات عاديًا عند حد النظام وظيفته الوحيدة حمل المدخل الخام إلى محلل.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُفرض الثوابت في مكان واحد، لكل مسار إنشاء | يجب أن يعالج كل موضع إنشاء نتيجة إخفاق |
| تستطيع الشيفرة اللاحقة الوثوق بمدخلاتها والتخلي عن الفحوص الدفاعية | تعقّد المنشئات الخاصة فك التسلسل، وأدوات ORM، وتجهيزات الاختبار |
| الإخفاق صريح في نوع الإرجاع، لا استثناء مفاجئ | يحتاج التحقق المركب (جمع كل الأخطاء) آليات إضافية |
| توثّق أنواع الأخطاء القواعد وتقود الرسائل الموجهة للمستخدم | القواعد التي تحتاج سياقًا خارجيًا لا تناسب منشئًا بلا سياق |
| تبقى القيم المشتقة صالحة حين تمر العمليات عبر البوابة | سهل التجاوز بتحويل أو انعكاس إن كان الفريق مهملًا |

التوتر المحوري بين الصرامة عند الحواف والراحة في كل مكان آخر. ينقل المنشئ الذكي كلفة التحقق إلى لحظة الإنشاء، حيث تُدفع مرة ويدفعها الجميع. وفي المقابل، يصبح بقية الشيفرة أبسط وأجدر بالثقة. وتظهر الكلفة في الأماكن التي تنشئ القيم بالجملة أو من مصادر موثوقة (صفوف قاعدة البيانات، وبيانات الاختبار)، والجواب المعتاد إبقاء تلك المسارات تمر عبر البوابة نفسها على أي حال، حتى لا يكون للضمان استثناءات.

## ملاحظات التنفيذ

- **أرجع نتيجة، لا ترمِ، للإخفاقات المتوقعة.** احتفظ بالاستثناءات للعلل الحقيقية. و`Result` باتحاد أخطاء مميَّز يتيح للمستدعين معالجة كل إخفاق بلا `try`/`catch`.
- **راكم الأخطاء حين يحتاجها المستخدمون كلها.** ينبغي أن يعرض نموذج بخمسة حقول غير صالحة خمس رسائل. تحقق من الحقول باستقلال واجمع النتائج، وهذه مهمة لأسلوب تركيب [الدالّي التطبيقي](../الدالّي-التطبيقي/).
- **انسخ المدخلات القابلة للتغيير.** ينسخ المثال كائنات `Date`؛ وإلا فقد يعدّلها مستدعٍ بعد الفحص ويكسر الثابت.
- **وحّد أثناء الفحص.** قص السلاسل، وحوّل البريد الإلكتروني إلى أحرف صغيرة، وقرّب إلى الدقة الصحيحة. ينبغي أن تكون القيمة المنشأة قياسية حتى تعمل مقارنات المساواة.
- **الترطيب من التخزين.** كانت الصفوف المحمّلة من قاعدة بياناتك صالحة حين كُتبت، لكن القواعد تتغير. فإما مررها عبر المنشئ الذكي وعالج الإخفاقات (عادةً بالتسجيل والعزل)، أو وفّر `unsafeFromTrusted` مسمّاة بوضوح لا يستخدمها إلا المستودع.
- **اختبر المنشئ بشمول.** إنه المكان الوحيد الذي تعيش فيه القواعد، فتؤتي الاختبارات القائمة على الخصائص وحالات الحدود ثمارها هنا أكثر من أي مكان آخر.
- **اختر تقنية الإخفاء للغتك.** في TypeScript: صنف بـ`private constructor`، أو نوع موسوم لا يعيش تحويله الوحيد إلا في وحدة المنشئ، أو وحدة تصدّر النوع لا شكل الكائن الحرفي. وفي Haskell: صدّر النوع بلا منشئ بياناته.

## استخدامات معروفة

- تأخذ `Data.List.NonEmpty.nonEmpty` في Haskell قائمة عادية وتُرجع `Maybe (NonEmpty a)`، المنشئ الذكي النموذجي.
- تُرجع `NonZero::new` في Rust (مثلًا `NonZeroU32::new`) `Option`، و`None` للصفر.
- تُرجع `URL.parse()` في منصة الويب `null` للمدخل المشوّه، بينما ترمي `new URL()`؛ وكلتاهما ترفض إنشاء كائن URL غير صالح.
- ترفض `java.time.LocalDate.of(year, month, day)` في Java التواريخ المستحيلة مثل 30 فبراير بـ`DateTimeException`.
- تنتج مكتبات المخططات مثل Zod (`safeParse`) وEffect Schema قيمًا متحققًا منها، موسومة كثيرًا، من مدخلات مجهولة، عاملةً منشئات ذكية مولّدة من مخطط.

## أنماط ذات صلة

- [النوع الموسوم](../النوع-الموسوم/): يعطي القيمة المتحقق منها نوعًا متميزًا في اللغات ذات الأنواع البنيوية؛ يصنع الوسم النوع، ويحرسه المنشئ الذكي.
- [حلّل، لا تتحقق](../حلّل-لا-تتحقق/): المبدأ القائل إن الفحص ينبغي أن ينتج نوعًا أدق؛ والمنشئات الذكية أداته الرئيسية.
- [كائن القيمة](../كائن-القيمة/): المنشئ الذكي الطريقة الطبيعية لإنشاء كائن قيمة صالح دائمًا.
- [نوع النتيجة](../نوع-النتيجة/) و[نوع الخيار](../نوع-الخيار/): أنواع الإرجاع التي تجعل الإخفاق صريحًا.
- [اجعل الحالات غير القانونية غير قابلة للتمثيل](../اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل/): فضّل ترميز القاعدة في النوع نفسه؛ واستخدم منشئًا ذكيًا للقواعد التي لا يستطيع نظام الأنواع التعبير عنها.
- [استبدال المُنشئ بدالة مصنع](../استبدال-المُنشئ-بدالة-مصنع/): إعادة الهيكلة التي تنشئ الدالة التي يحتاجها المنشئ الذكي.
- [التحقق من المدخلات](../التحقق-من-المدخلات/): الممارسة الأمنية عند حدود النظام؛ ويحمل المنشئ الذكي نتيجتها إلى المجال نوعًا.

## المراجع وقراءات إضافية

- HaskellWiki، «Smart constructors». <https://wiki.haskell.org/Smart_constructors>
- Alexis King، «Parse, don't validate»، 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Scott Wlaschin، *Domain Modeling Made Functional*، Pragmatic Bookshelf، 2018. يغطي الأنواع المقيدة ومنشئاتها في F#. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Yaron Minsky، «Effective ML Revisited»، Jane Street Tech Blog، 2011. مصدر عبارة «make illegal states unrepresentable». <https://blog.janestreet.com/effective-ml-revisited/>
- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018، البند 1، «Consider static factory methods instead of constructors».
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. انظر الفصل عن المصانع والثوابت. <https://www.domainlanguage.com/ddd/>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. انظر «Replace Constructor with Factory Function». <https://martinfowler.com/books/refactoring.html>
- توثيق `base` في Haskell، «Data.List.NonEmpty». <https://hackage.haskell.org/package/base/docs/Data-List-NonEmpty.html>
- توثيق المكتبة القياسية في Rust، «NonZero». <https://doc.rust-lang.org/std/num/struct.NonZero.html>
