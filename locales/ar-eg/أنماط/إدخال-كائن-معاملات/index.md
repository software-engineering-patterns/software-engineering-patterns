---
title: إدخال كائن معاملات
slug: إدخال-كائن-معاملات
category: refactorings
kind: refactoring
summary: استبدل بمجموعة معاملات تنتقل دائمًا معًا كائنًا واحدًا، ثم أعطِ ذلك الكائن السلوك الذي ينتمي إلى المجموعة.
aliases:
  - إدخال كائن معاملات
  - Introduce Parameter Object
tags:
  - refactoring
  - functions
  - parameters
  - value-objects
related:
  - الحفاظ-على-الكائن-الكامل
  - كتل-البيانات
  - قائمة-المعاملات-الطويلة
  - تغيير-تصريح-الدالة
  - استبدال-النوع-البدائي-بكائن
  - كائن-القيمة
  - دمج-الدوال-في-صنف
  - استخراج-صنف
---
# إدخال كائن معاملات

## ملخص

يأخذ إدخال كائن معاملات مجموعة من [المعاملات](https://en.wikipedia.org/wiki/Parameter_(computer_programming)) تظل تظهر معًا، مثل تاريخ بداية وتاريخ نهاية، أو مبلغ وعملة، ويستبدل بها كائنًا واحدًا. والمكسب الفوري توقيع أقصر وأصعب إساءة استخدام. والمكسب الأكبر يأتي بعد ذلك: حالما يكون للمجموعة اسم ونوع، يصبح لديك موطن للمنطق الذي كان مبعثرًا عبر كل دالة أخذت تلك القيم، وكثيرًا ما ينمو ذلك الموطن إلى مفهوم مجال حقيقي.

## الدافع

بعض القيم لا معنى لها إلا معًا. الحجز ليس له «بداية» منعزلة؛ له إقامة تمتد من تاريخ إلى آخر. والسعر ليس مجرد رقم؛ إنه رقم بعملة. وحين يمرر الكود هذه القيم وسائط منفصلة، تتسلل ثلاث مشكلات.

أولًا، تصبح التوقيعات طويلة ومتكررة. كل دالة تتعامل مع إقامة تأخذ `from: Date, to: Date`، وعلى كل مستدعٍ تذكّر الترتيب. ومعاملان متجاوران من النوع نفسه دعوة لتبديلهما، ولا يستطيع مدقق الأنواع مساعدتك لأن كليهما `Date`.

ثانيًا، تتكرر القواعد المتعلقة بالمجموعة أو تغيب. هل تاريخ النهاية شامل؟ هل يمكن أن تكون البداية بعد النهاية؟ تجيب كل دالة عن هذه الأسئلة بنفسها، عادةً بعدم الإجابة عنها إطلاقًا.

ثالثًا، يبقى المفهوم غير مرئي. لا يستطيع أحد البحث عن «إقامة» في قاعدة الكود لأنها غير موجودة شيئًا. إنها تعيش فقط في عادة وضع تاريخين متجاورين.

يسمي Fowler هذا العنقود من القيم [كتل البيانات](../كتل-البيانات/): العناصر الثلاثة أو الأربعة نفسها تظهر معًا في الحقول وقوائم المعاملات. واختباره حذف إحدى القيم والسؤال هل ما زال للأخرى معنى وحدها. وإن لم يكن، فهي تريد أن تكون كائنًا. و[قائمة المعاملات الطويلة](../قائمة-المعاملات-الطويلة/) المحفز الشائع الآخر. وتجميع نصف المعاملات في كائن واحد كثيرًا ما يكون أرخص طريقة لتقصير قائمة دون تغيير ما تفعله الدالة.

تؤتي عملية إعادة الهيكلة ثمارها مرتين. الأولى آلية: وسائط أقل، وحقول مسماة، ولا مزيد من أخطاء الترتيب. والثانية تصميمية: حالما يوجد `DateRange`، تنتقل إليه دوال مثل «هل يحتوي هذا النطاق ذلك التاريخ؟» و«كم ليلة هذه؟»، ويصبح المستدعون أبسط مجددًا. ويشير Fowler إلى أن هذه الخطوة الثانية حيث تكمن القيمة الحقيقية. كائن معاملات لا يفعل إلا حزم الحقول بداية؛ والذي يجمع السلوك حول تلك الحقول يغيّر طريقة تنظيم الكود.

## الخطوات

هذه خطوات الطبعة الثانية من *Refactoring*، مكيّفة لـTypeScript. شغّل الاختبارات بعد كل واحدة.

1. **أنشئ بنية مناسبة إن لم توجد أصلًا.** فضّل صنفًا، أو على الأقل واجهة للقراءة فقط، حتى يكون لديك مكان للسلوك لاحقًا. واجعلها غير قابلة للتغيير: [كائن القيمة](../كائن-القيمة/) يُقارن بالمحتوى ويمكن مشاركته بأمان بين المستدعين.
2. **شغّل الاختبارات.** لا شيء يستخدم النوع الجديد بعد، فهذا يتحقق فقط من أنه يُترجم.
3. **أضف معاملًا من النوع الجديد** إلى الدالة باستخدام [تغيير تصريح الدالة](../تغيير-تصريح-الدالة/). أبقِ المعاملات القديمة الآن. وإن كان للدالة مستدعون كثيرون، فاستخدم شكل الترحيل: أنشئ دالة جديدة بالتوقيع الجديد واجعل القديمة تفوّض إليها.
4. **شغّل الاختبارات.**
5. **حدّث كل مستدعٍ ليمرر نسخة من البنية الجديدة.** افعل هذا مستدعيًا تلو الآخر، مشغّلًا الاختبارات بعد كل واحد.
6. **استبدل بكل استخدام لمعامل أصلي داخل الجسم العنصر المقابل من الكائن الجديد.** ثم أزل المعامل الأصلي. واختبر بعد كل إزالة.
7. **ابحث عن سلوك لنقله.** أي منطق في الدالة، أو في مستدعيها، لا يعمل إلا على القيم المجمّعة مرشح لـ[نقل دالة](../نقل-دالة/) إلى الصنف الجديد. وهذه الخطوة التي تحوّل كيس حقول إلى مفهوم.

في TypeScript، الخطوة 3 أسهل منها في لغات كثيرة: تستطيع إضافة معامل اختياري، وترحيل المستدعين، ثم جعله إلزاميًا. ومع محرر يدعم عملية «Convert parameters to destructured object» (يقدمها Visual Studio Code لـTypeScript)، يمكن أتمتة الخطوات من 3 إلى 6 جزئيًا، وإن كانت الأداة تنتج نوع كائن مجهولًا لا صنفًا مسمى. وما زلت تحتاج تسميته.

## مثال

يجيب نظام فندق صغير عن ثلاثة أسئلة عن الحجوزات: أي الحجوزات تقع في فترة، وهل الغرفة متاحة، وكم إيرادًا حققت فترة. وكل دالة تأخذ الفترة تاريخين منفصلين.

```typescript
interface Booking {
  id: string;
  roomId: string;
  checkIn: Date;
  checkOut: Date;
  nightlyRateCents: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function bookingsBetween(bookings: readonly Booking[], from: Date, to: Date): Booking[] {
  return bookings.filter((b) => b.checkIn < to && b.checkOut > from);
}

export function isRoomFree(bookings: readonly Booking[], roomId: string, from: Date, to: Date): boolean {
  return !bookings.some((b) => b.roomId === roomId && b.checkIn < to && b.checkOut > from);
}

export function revenueBetween(bookings: readonly Booking[], from: Date, to: Date): number {
  let total = 0;
  for (const b of bookingsBetween(bookings, from, to)) {
    const start = Math.max(b.checkIn.getTime(), from.getTime());
    const end = Math.min(b.checkOut.getTime(), to.getTime());
    total += Math.round((end - start) / DAY_MS) * b.nightlyRateCents;
  }
  return total;
}

// Somewhere in a controller: the arguments are in the wrong order, and it compiles.
const free = isRoomFree(allBookings, "R-204", requestedCheckOut, requestedCheckIn);
```

يظهر اختبار التداخل `checkIn < to && checkOut > from` مرتين، ومنطق القص يعيش فقط داخل `revenueBetween`، ولا شيء يمنع مستدعيًا من تمرير النهاية قبل البداية.

**الخطوة 1: أنشئ البنية.** اجعلها صنفًا صغيرًا غير قابل للتغيير، وافرض القاعدة الوحيدة التي اعتمد عليها كل مستدعٍ دون التصريح بها.

```typescript
export class DateRange {
  constructor(
    readonly start: Date,
    readonly end: Date,
  ) {
    if (end.getTime() <= start.getTime()) {
      throw new RangeError(`DateRange end (${end.toISOString()}) must be after start (${start.toISOString()})`);
    }
  }
}
```

**الخطوات من 3 إلى 6: غيّر التوقيعات.** أضف معامل `DateRange`، ورحّل المستدعين، ثم أزل `from` و`to`. ومع مستدعين قليلين، تستطيع فعل ذلك بحركة واحدة لكل دالة.

```typescript
export function bookingsBetween(bookings: readonly Booking[], period: DateRange): Booking[] {
  return bookings.filter((b) => b.checkIn < period.end && b.checkOut > period.start);
}
```

**الخطوة 7: انقل السلوك إلى الصنف الجديد.** اختبار التداخل وحساب القص لا يعملان إلا على النطاقات. إنهما ينتميان إلى `DateRange`، وإقامة الحجز نفسها نطاق أيضًا.

```typescript
export class DateRange {
  constructor(
    readonly start: Date,
    readonly end: Date,
  ) {
    if (end.getTime() <= start.getTime()) {
      throw new RangeError(`DateRange end (${end.toISOString()}) must be after start (${start.toISOString()})`);
    }
  }

  overlaps(other: DateRange): boolean {
    return this.start < other.end && this.end > other.start;
  }

  intersection(other: DateRange): DateRange | undefined {
    if (!this.overlaps(other)) return undefined;
    const start = new Date(Math.max(this.start.getTime(), other.start.getTime()));
    const end = new Date(Math.min(this.end.getTime(), other.end.getTime()));
    return new DateRange(start, end);
  }

  get nights(): number {
    return Math.round((this.end.getTime() - this.start.getTime()) / DAY_MS);
  }
}

interface Booking {
  id: string;
  roomId: string;
  stay: DateRange;
  nightlyRateCents: number;
}

export function bookingsBetween(bookings: readonly Booking[], period: DateRange): Booking[] {
  return bookings.filter((b) => b.stay.overlaps(period));
}

export function isRoomFree(bookings: readonly Booking[], roomId: string, period: DateRange): boolean {
  return !bookings.some((b) => b.roomId === roomId && b.stay.overlaps(period));
}

export function revenueBetween(bookings: readonly Booking[], period: DateRange): number {
  return bookings.reduce((total, b) => {
    const billed = b.stay.intersection(period);
    return billed ? total + billed.nights * b.nightlyRateCents : total;
  }, 0);
}
```

يُقرأ الاستخدام الآن بمصطلحات المجال، وتصبح علة الوسائط المبدّلة `RangeError` عند الحد بدلًا من إجابة خاطئة بصمت:

```typescript
const requested = new DateRange(new Date("2026-07-03"), new Date("2026-07-06"));

if (isRoomFree(allBookings, "R-204", requested)) {
  console.log(`Room R-204 is free for ${requested.nights} nights`);
}

const julyRevenue = revenueBetween(
  allBookings,
  new DateRange(new Date("2026-07-01"), new Date("2026-08-01")),
);
```

تغيير `Booking` لتحمل `stay: DateRange` بدلًا من تاريخين كان خطوة منفصلة (تطبيق لـ[استبدال النوع البدائي بكائن](../استبدال-النوع-البدائي-بكائن/) على مستوى الحقل). لا يلزمك فعلها في الوقت نفسه، لكن حالما يوجد كائن المعاملات، فالكتلة نفسها في بنى بياناتك عادةً الشيء التالي الذي تلاحظه.

لاحظ ما صار ممكنًا الآن. يمكن اختبار `DateRange` وحدةً وحده، مع حالات حدية مثل الحجوزات المتتالية (المغادرة في يوم الوصول التالي نفسه) التي كانت مبعثرة سابقًا على ثلاث دوال. وقاعدة مستقبلية، مثل «النطاقات بالمنطقة الزمنية المحلية للفندق»، لها مكان واحد تعيش فيه.

## متى تستخدمه

- **حين تظهر المعاملات نفسها من اثنين إلى أربعة معًا في عدة دوال.** النطاقات (`start`، `end`)، والإحداثيات (`latitude`، `longitude`)، والمال (`amount`، `currency`)، والترقيم (`offset`، `limit`) حالات كلاسيكية.
- **حين يستطيع المستدعون تبديل معاملات متجاورة من النوع نفسه.** الكائن المسمى يزيل الترتيب مصدرًا للعلل، ويستطيع المُنشئ التحقق من العلاقة بين القيم.
- **حين تُكتب القاعدة نفسها عن المجموعة في عدة أماكن.** فحوص التداخل، أو حسابات المسافة، أو تحويلات العملة المكررة عبر الدوال تريد موطنًا واحدًا.
- **حين تقصّر [قائمة المعاملات الطويلة](../قائمة-المعاملات-الطويلة/)** وبعض المعاملات تشكّل مجموعة طبيعية. اجمع تلك؛ واترك غير المترابطة وسائط بسيطة.
- **خطوةً أولى نحو نموذج أغنى.** كائن المعاملات كثيرًا ما يكون الطريقة التي يحصل بها مفهوم مجال مفقود (`Stay`، `Money`، `Coordinate`) على اسم أول مرة.

## متى لا تستخدمه

- **حين يملك المستدعي أصلًا كائنًا يحتوي القيم.** إن كنت تسحب `order.customerId` و`order.region` من `order` فقط لتمريرهما، فاستخدم [الحفاظ على الكائن الكامل](../الحفاظ-على-الكائن-الكامل/) ومرر الطلب بدلًا من اختراع نوع جديد.
- **حين تكون المعاملات غير مترابطة.** تغليف `userId`، و`retryCount`، و`locale` في كائن `ProcessArgs` يخفي قائمة طويلة دون جعلها متماسكة. وإن لم تستطع إعطاء الكائن اسمًا من المجال، فالأرجح أنه ليس مفهومًا. فكّر في تقسيم الدالة بدلًا من ذلك.
- **حين يكون التجميع مجرد راحة لموضع استدعاء واحد.** دالة واحدة بثلاثة معاملات لا تظهر معًا في مكان آخر لا تحتاج نوعًا جديدًا.
- **حين تريد حقًا وسائط مسماة للإعدادات.** كائن خيارات مضمن (`{ timeoutMs, retries }`) بقيم افتراضية عرف معقول في TypeScript للإعدادات الاختيارية. وهذا عرف استدعاء، لا عملية إعادة الهيكلة هذه: لا يحاول التقاط مفهوم مجال أو اجتذاب سلوك.
- **في مسار ساخن حيث يهم التخصيص بشكل قابل للقياس.** إنشاء كائن صغير لكل استدعاء رخيص دائمًا تقريبًا في محركات JavaScript الحديثة، لكن في حلقة رقمية ضيقة تعالج ملايين النقاط، قِس قبل تغليف الإحداثيات في كائنات.
- **عبر واجهة برمجة تطبيقات عامة مستقرة لا تستطيع تغييرها.** استخدم شكل الترحيل من تغيير تصريح الدالة، وأبقِ التوقيع القديم غلافًا مهملًا، أو اترك الواجهة وأدخل الكائن داخليًا فقط.

## أنماط ذات صلة

- [الحفاظ على الكائن الكامل](../الحفاظ-على-الكائن-الكامل/): عملية إعادة الهيكلة الشقيقة لحين توجد المجموعة أصلًا كائنًا؛ مرر ذلك الكائن بدلًا من بناء جديد.
- [كتل البيانات](../كتل-البيانات/): رائحة الكود التي تعالجها عملية إعادة الهيكلة هذه مباشرة أكثر من غيرها.
- [قائمة المعاملات الطويلة](../قائمة-المعاملات-الطويلة/): عرض متكرر يقصّره كائن المعاملات.
- [تغيير تصريح الدالة](../تغيير-تصريح-الدالة/): الخطوة الآلية المستخدمة لتبديل المعاملات بالكائن الجديد.
- [استبدال النوع البدائي بكائن](../استبدال-النوع-البدائي-بكائن/): الفكرة نفسها مطبقة على قيمة واحدة أو حقل بدلًا من مجموعة معاملات.
- [كائن القيمة](../كائن-القيمة/): التصميم الذي يصبحه كائن المعاملات الجيد عادةً: غير قابل للتغيير، يُقارن بالمحتوى، يحمل قواعده الخاصة.
- [دمج الدوال في صنف](../دمج-الدوال-في-صنف/): حين تشكّل الدوال التي تتشارك كائن معاملات عائلة، انقلها إلى صنف مبني حوله.
- [استخراج صنف](../استخراج-صنف/): النظير على مستوى الحقل، يُستخدم حين تعيش الكتلة نفسها داخل صنف بدلًا من قوائم المعاملات.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يغطي الفصل 6 إدخال كائن معاملات، مع الخطوات ومثال لنطاق درجات حرارة. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Introduce Parameter Object»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/introduceParameterObject.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى (مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts)، Addison-Wesley، 1999. المدخل الأصلي، بأمثلة Java.
- Martin Fowler، «DataClump»، martinfowler.com. الرائحة التي تقود إلى عملية إعادة الهيكلة هذه أكثر من غيرها. <https://martinfowler.com/bliki/DataClump.html>
- Martin Fowler، «ValueObject»، martinfowler.com. ما يميل كائن المعاملات إلى النمو إليه. <https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. نقاش كائنات القيمة وجعل المفاهيم الضمنية صريحة.
- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. البند 51، «Design method signatures carefully»، يوصي بأصناف مساعدة لتقصير قوائم المعاملات الطويلة.
- Wikipedia، «Data clump». <https://en.wikipedia.org/wiki/Data_clump>
