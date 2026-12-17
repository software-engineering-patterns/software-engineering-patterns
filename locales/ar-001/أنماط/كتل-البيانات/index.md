---
title: كتل البيانات
slug: كتل-البيانات
category: code-smells
kind: code-smell
summary: تظل بضعة عناصر البيانات نفسها تنتقل معًا عبر الحقول وقوائم المعاملات دون أن تُجعل أبدًا كائنًا خاصًا بها.
aliases:
  - كتل البيانات
  - Data Clumps
tags:
  - refactoring
  - parameters
  - domain-modeling
  - abstraction
related:
  - قائمة-المعاملات-الطويلة
  - هوس-الأنواع-البدائية
  - إدخال-كائن-معاملات
  - استخراج-صنف
  - الحفاظ-على-الكائن-الكامل
  - كائن-القيمة
  - صنف-البيانات
  - حسد-الميزات
---
# كتل البيانات

## ملخص

كتل البيانات مجموعات من القيم تظل تظهر معًا: الحقول الثلاثة أو الأربعة نفسها في عدة أصناف، وحفنة المعاملات نفسها في تواقيع دوال كثيرة. وقت بداية، ووقت نهاية، ومنطقة زمنية. وشارع، ومدينة، ورمز بريدي، ودولة. ومبلغ وعملة. وهي تنتمي بوضوح معًا، ومع ذلك لا يقول الكود ذلك أبدًا، فيجب على كل دالة قبولها كلها، والتحقق منها، وتمريرها منفصلة. والعلاج إعطاء الكتلة اسمًا ونوعًا، ثم ترك السلوك يتجمع حولها.

## الأعراض

- تظهر المجموعة نفسها من المعاملات، بالترتيب نفسه أو ما يقاربه، في تواقيع دوال كثيرة: `(startsAt, endsAt, timeZone)` في التقويم، وخدمة الحجز، ومدقق التعارض، ومجدول التذكيرات.
- تصرّح عدة أصناف بمجموعة الحقول نفسها ببادئات متطابقة: `billingStreet`، و`billingCity`، و`billingPostalCode` بجانب `shippingStreet`، و`shippingCity`، و`shippingPostalCode`.
- تكرر جداول قواعد البيانات، وحمولات الواجهات البرمجية، ونماذج الاستمارات مجموعات الأعمدة نفسها.
- يتكرر التحقق للمجموعة (النهاية بعد البداية، والرمز البريدي صالح للدولة) حيثما تُستقبل المجموعة، أو يغيب في بعض تلك الأماكن.
- يمرر المستدعون أحيانًا القيم بالترتيب الخطأ ولا يستطيع المترجم المساعدة، لأنها كلها تتشارك نوعًا.
- دوال مساعدة صغيرة تأخذ الكتلة وتحسب منها شيئًا (المدة، والعنوان المنسق)، مبعثرة عبر الوحدات.

يقدم Fowler وBeck اختبارًا حاسمًا: احذف إحدى القيم. فإن لم تعد الأخرى ذات معنى وحدها، فهي تشكّل كتلة وتريد أن تصبح كائنًا. ووقت بداية بلا وقت نهايته نصف فكرة؛ ورمز بريدي بلا دولته ملتبس.

## لماذا يضر

كتلة البيانات مفهوم مفقود. للمجال «فترة زمنية» أو «عنوان»، لكن الكود لا يملك إلا قيمًا سائبة، فكل ما ينبغي أن تملكه تلك الفكرة ينتهي في مكان آخر.

- **تطول التواقيع وتصبح هشة.** كل دالة تلمس المفهوم تأخذ ثلاثة أو أربعة معاملات بدلًا من واحد. وهذا وحده يسبب رائحة [قائمة المعاملات الطويلة](../قائمة-المعاملات-الطويلة/)، وإضافة عضو خامس (منطقة زمنية أُضيفت لاحقًا، مثلًا) تعني تعديل كل توقيع في السلسلة.
- **تتكرر القواعد أو تُنسى.** ينبغي فحص «يجب أن تكون النهاية بعد البداية» مرة، حين تُنشأ فترة. ومع القيم السائبة، إما يفحص كل مستقبِل مجددًا أو يثق بأن أحدًا في الأعلى فعل. وكلاهما سيئ: الأول يكرر الكود، والثاني يُدخل بيانات غير صالحة عبر المسار الوحيد الذي نسي.
- **تُترجم أخطاء خلط الوسائط.** معاملان `Date`، أو معاملان `string`، يمكن تبديلهما دون أي خطأ نوع. وتبديل البداية والنهاية ينتج مددًا سالبة وفحوص تداخل مقلوبة لا تظهر إلا في الحالات الحدية.
- **لا مسكن للسلوك.** المدة، والتداخل، والاحتواء، والتنسيق عمليات طبيعية على فترة زمنية. ودون نوع لوضعها عليه، تصبح دوالًا حرة في وحدات الأدوات، كثيرًا مكتوبة مرتين.
- **يخفي لغة المجال.** يقول الناس في الفريق «فترة». ويقول الكود `startsAt, endsAt, timeZone`. والتباين يجعل الكود أصعب قراءةً ونقاشًا.

## الأسباب

- **النمو التدريجي.** تبدأ دالة بـ`startsAt` و`endsAt`. ثم يضيف أحدهم `timeZone` لإصلاح خطأ. كانت كل خطوة صغيرة، ولم يتوقف أحد ليلاحظ أن الثلاثي أصبح مفهومًا.
- **عكس أشكال التخزين أو النقل.** صفوف قواعد البيانات وحمولات JSON مسطحة، فيبقى الكود الذي يقرؤها مسطحًا، وينتشر التسطح إلى الداخل.
- **نسخ التواقيع ولصقها.** تُكتب دالة جديدة بنسخ جارة لها، فترث قائمة معاملاتها.
- **التردد في إنشاء أنواع صغيرة.** ترى بعض الفرق صنفًا بحقلين تكلفًا. وفي TypeScript، يبدو نوع كائن مضمن رخيصًا لكنه نادرًا ما يحصل على اسم أو سلوك، فلا يصلح المشكلة.
- **[هوس الأنواع البدائية](../هوس-الأنواع-البدائية/).** عادة استخدام الأنواع المدمجة لمفاهيم المجال تميل إلى ترك المفاهيم متعددة القيم كتلًا من البدائيات.

## مثال

يمرر نظام حجز قاعات اجتماعات وقت البداية، ووقت النهاية، والمنطقة الزمنية عبر كل طبقة.

```typescript
interface Booking {
  roomId: string;
  organizerEmail: string;
  startsAt: Date;
  endsAt: Date;
  timeZone: string;
}

function durationMinutes(startsAt: Date, endsAt: Date): number {
  return (endsAt.getTime() - startsAt.getTime()) / 60_000;
}

function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && bStart < aEnd;
}

function formatSlot(startsAt: Date, endsAt: Date, timeZone: string): string {
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone, dateStyle: "medium", timeStyle: "short" });
  return `${fmt.format(startsAt)} to ${fmt.format(endsAt)}`;
}

class BookingService {
  constructor(private readonly bookings: Booking[] = []) {}

  book(roomId: string, organizerEmail: string, startsAt: Date, endsAt: Date, timeZone: string): Booking {
    if (endsAt <= startsAt) throw new Error("Booking must end after it starts");
    if (durationMinutes(startsAt, endsAt) > 240) throw new Error("Bookings are limited to 4 hours");
    const clash = this.bookings.find(
      (b) => b.roomId === roomId && overlaps(b.startsAt, b.endsAt, startsAt, endsAt),
    );
    if (clash) throw new Error(`Room is taken ${formatSlot(clash.startsAt, clash.endsAt, clash.timeZone)}`);
    const booking = { roomId, organizerEmail, startsAt, endsAt, timeZone };
    this.bookings.push(booking);
    return booking;
  }
}

// A call site where the order of arguments is easy to get wrong.
const service = new BookingService();
service.book("room-4b", "dana@example.com", new Date("2026-03-02T15:00:00Z"), new Date("2026-03-02T16:00:00Z"), "America/Chicago");
```

طبّق اختبار الحذف على `startsAt`، و`endsAt`، و`timeZone`: لا أحد منها يعني الكثير دون الآخرين. ويعيش فحص «النهاية بعد البداية» في `book` فقط، فمسار إعادة جدولة يُضاف الربع القادم عليه تذكّر تكراره. وتأخذ `overlaps` أربعة تواريخ متتالية، توقيع يكاد يدعو إلى وسيطة مبدّلة.

تبدأ إعادة الهيكلة بـ[إدخال كائن معاملات](../إدخال-كائن-معاملات/) (أو [استخراج صنف](../استخراج-صنف/) للحقول في `Booking`)، منشئةً `TimeSlot`. ثم تأتي الخطوة التي تدفع ثمن التمرين كله: انقل السلوك الذي يستخدم الكتلة إلى النوع الجديد.

```typescript
export class TimeSlot {
  private constructor(
    readonly startsAt: Date,
    readonly endsAt: Date,
    readonly timeZone: string,
  ) {}

  static of(startsAt: Date, endsAt: Date, timeZone: string): TimeSlot {
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) throw new Error("Invalid date");
    if (endsAt <= startsAt) throw new Error("A time slot must end after it starts");
    // Throws a RangeError for an unknown IANA time zone name.
    new Intl.DateTimeFormat("en-US", { timeZone });
    return new TimeSlot(new Date(startsAt), new Date(endsAt), timeZone);
  }

  get durationMinutes(): number {
    return (this.endsAt.getTime() - this.startsAt.getTime()) / 60_000;
  }

  overlaps(other: TimeSlot): boolean {
    return this.startsAt < other.endsAt && other.startsAt < this.endsAt;
  }

  format(): string {
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: this.timeZone,
      dateStyle: "medium",
      timeStyle: "short",
    });
    return `${fmt.format(this.startsAt)} to ${fmt.format(this.endsAt)}`;
  }
}

interface Booking {
  roomId: string;
  organizerEmail: string;
  slot: TimeSlot;
}

class BookingService {
  static readonly MAX_MINUTES = 240;

  constructor(private readonly bookings: Booking[] = []) {}

  book(roomId: string, organizerEmail: string, slot: TimeSlot): Booking {
    if (slot.durationMinutes > BookingService.MAX_MINUTES) throw new Error("Bookings are limited to 4 hours");
    const clash = this.bookings.find((b) => b.roomId === roomId && b.slot.overlaps(slot));
    if (clash) throw new Error(`Room is taken ${clash.slot.format()}`);
    const booking = { roomId, organizerEmail, slot };
    this.bookings.push(booking);
    return booking;
  }

  reschedule(booking: Booking, slot: TimeSlot): void {
    // Validity of the slot is already guaranteed by TimeSlot.of.
    booking.slot = slot;
  }
}

// Usage
const service = new BookingService();
const standUp = TimeSlot.of(new Date("2026-03-02T15:00:00Z"), new Date("2026-03-02T15:30:00Z"), "America/Chicago");
const booking = service.book("room-4b", "dana@example.com", standUp);
console.log(booking.slot.format(), booking.slot.durationMinutes); // "Mar 2, 2026, 9:00 AM to Mar 2, 2026, 9:30 AM" 30
```

المُنشئ خاص و`TimeSlot.of` يتحقق، فلا يمكن أن توجد فترة غير صالحة في أي مكان من النظام، وتحصل `reschedule` على الفحص مجانًا. وتأخذ `overlaps` الآن وسيطة واحدة من نوع ذي معنى. وللمدة والتنسيق مسكن سيجده الناس. وتنسخ الفترة تواريخها دفاعيًا لأن كائنات `Date` في JavaScript قابلة للتغيير؛ وكشف حقول `readonly` من نوع قابل للتغيير كان سيتيح لمستدعٍ تغيير فترة بعد التحقق.

كلمة تحذير: إن توقفت بعد إدخال كائن المعاملات ولم تنقل السلوك إليه أبدًا، فقد قايضت كتلة بيانات بـ[صنف البيانات](../صنف-البيانات/). وهذا ما زال تقدمًا، لأن التواقيع أقصر وللمفهوم اسم، لكن معظم القيمة تأتي من الخطوة الثانية.

## عمليات إعادة الهيكلة المفيدة

- [إدخال كائن معاملات](../إدخال-كائن-معاملات/): استبدل بمجموعة معاملات متكررة كائنًا واحدًا. وابدأ بالتواقيع الأكثر ظهورًا.
- [استخراج صنف](../استخراج-صنف/): حين تكون الكتلة مجموعة حقول داخل صنف، اسحبها إلى صنفها الخاص واحتفظ بمرجع إليه.
- [الحفاظ على الكائن الكامل](../الحفاظ-على-الكائن-الكامل/): حالما يوجد الكائن، مرّره كاملًا بدلًا من فكّه إلى أجزائه مجددًا عند كل استدعاء.
- [نقل دالة](../نقل-دالة/): انقل الدوال الحرة التي تعمل على الكتلة (المدة، والتداخل، والتنسيق) إلى النوع الجديد. وهنا تُعالج الرائحة فعلًا.
- [استبدال النوع البدائي بكائن](../استبدال-النوع-البدائي-بكائن/): كثيرًا ما يكون مفيدًا في الجولة نفسها، لأعضاء منفردين من الكتلة مثل المنطقة الزمنية.

## متى تستخدمه

هذه المواقف التي يكون فيها تحمّل الرائحة خيارًا معقولًا.

- تظهر القيم معًا في مكان أو مكانين فقط، وليس للمجموعة سلوك خاص بها. زوج إحداثيات يُمرَّر إلى استدعاء رسم واحد لا يحتاج صنفًا.
- أنت عند حد نظام مسطح بطبيعته: معاملات SQL، أو أعمدة CSV، أو مخطط واجهة برمجية خارجية لا تتحكم فيه. أبقِ الشكل المسطح في المحوّل، وحوّل إلى نوع سليم حالما تدخل البيانات مجالك.
- الدالة حرجة الأداء وتعمل في حلقة ضيقة يهم فيها تخصيص الكائنات بشكل قابل للقياس، مثل الكود الرقمي على مصفوفات كبيرة. وحلّل الأداء أولًا؛ فهذا نادرًا ما يكون الاختناق الحقيقي.
- تظهر القيم معًا صدفةً فقط. إن ترك حذف واحدة الأخرى ذات معنى، فهي ليست كتلة، وتجميعها سيربط أفكارًا غير مترابطة.

## متى لا تستخدمه

هذه المواقف التي ينبغي أن تصلح فيها الرائحة بدلًا من التعايش معها.

- تظهر المجموعة نفسها في ثلاثة تواقيع أو أصناف أو أكثر.
- يتكرر التحقق للمجموعة، أو يغيب في بعض المسارات.
- جاء خطأ من تبديل قيم من النوع نفسه.
- تظل تكتب دوالًا مساعدة تأخذ المجموعة كاملة وسائط؛ وتلك المساعدات تريد أن تكون طرقًا.
- أنت على وشك إضافة عضو آخر إلى المجموعة، ما يعني تعديل كل توقيع يحملها.

## أنماط ذات صلة

- [قائمة المعاملات الطويلة](../قائمة-المعاملات-الطويلة/): كتل البيانات من أشيع أسبابها. وقائمة المعاملات الطويلة تتعلق بطول توقيع واحد؛ وكتل البيانات تتعلق بالمجموعة نفسها متكررة عبر تواقيع وأصناف كثيرة.
- [هوس الأنواع البدائية](../هوس-الأنواع-البدائية/): القريب أحادي القيمة. يستخدم هوس الأنواع البدائية نوعًا بدائيًا حيث ينتمي نوع مجال؛ وتستخدم كتل البيانات عدة قيم حيث ينتمي نوع مجال واحد. وكثيرًا ما يحدثان معًا.
- [كائن القيمة](../كائن-القيمة/): الوجهة المعتادة للكتلة: نوع غير قابل للتغيير، ومتحقق منه، ومساواته بالقيمة.
- [صنف البيانات](../صنف-البيانات/): ما تحصل عليه إن جمّعت الكتلة لكن تركت سلوكها في الخارج.
- [حسد الميزات](../حسد-الميزات/): الدوال المساعدة الحرة التي تعمل على كتلة تحسد صنفًا لم يوجد بعد.
- [إدخال كائن معاملات](../إدخال-كائن-معاملات/)، و[استخراج صنف](../استخراج-صنف/)، و[الحفاظ على الكائن الكامل](../الحفاظ-على-الكائن-الكامل/): عمليات إعادة الهيكلة التي تحلها.

## المراجع وقراءات إضافية

- Martin Fowler، بمساهمات من Kent Beck، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018، الفصل 3، «Bad Smells in Code». <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «DataClump»، martinfowler.com. <https://martinfowler.com/bliki/DataClump.html>
- Martin Fowler، «Introduce Parameter Object»، كتالوج عمليات إعادة الهيكلة. <https://refactoring.com/catalog/introduceParameterObject.html>
- Martin Fowler، «Preserve Whole Object»، كتالوج عمليات إعادة الهيكلة. <https://refactoring.com/catalog/preserveWholeObject.html>
- Martin Fowler، «ValueObject»، martinfowler.com. <https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. مصدر لبنة Value Object.
- William C. Wake، *Refactoring Workbook*، Addison-Wesley، 2003. <https://www.informit.com/store/refactoring-workbook-9780321109293>
- Wikipedia، «Data clump». <https://en.wikipedia.org/wiki/Data_clump>
