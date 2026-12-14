---
title: توحيد التعبير الشرطي
slug: توحيد-التعبير-الشرطي
category: refactorings
kind: refactoring
summary: حين تقود سلسلة فحوص منفصلة كلها إلى النتيجة نفسها، اجمعها في شرط واحد وأعطه اسمًا.
aliases:
  - توحيد التعبير الشرطي
  - Consolidate Conditional Expression
tags:
  - refactoring
  - conditionals
  - readability
  - boolean-logic
related:
  - تفكيك-الشرط
  - استبدال-الشرط-المتداخل-بعبارات-الحراسة
  - استخراج-دالة
  - فصل-الاستعلام-عن-المعدِّل
  - الشيفرة-المكررة
  - التعقيد-الشرطي
  - شيفرة-السهم
---
# توحيد التعبير الشرطي

## ملخص

يأخذ توحيد التعبير الشرطي عدة فحوص شرطية مكتوبة منفصلة لكنها تنتج النتيجة نفسها، ويجمعها في شرط واحد بـ`||` أو `&&`، ثم عادةً يستخرج ذلك الشرط إلى دالة حسنة التسمية. أربع عبارات `if` تعيد كلٌّ منها صفرًا تصبح `if (isIneligibleForRefund(booking)) return 0;` واحدة. ويذكر الكود حينها قاعدة واحدة («الحجوزات غير المؤهلة لا تحصل على شيء») بدلًا من أربعة فحوص تبدو غير مترابطة. وهو جزء من فصل تبسيط المنطق الشرطي في *Refactoring* لـMartin Fowler.

## الدافع

كثيرًا ما ينمو الكود فحصًا تلو فحص. تبدأ دالة استرداد بـ«لا استرداد للأسعار غير القابلة للاسترداد». وبعد شهر يضيف أحدهم «لا استرداد بعد المغادرة». ثم «لا استرداد إن استُرد أصلًا»، ثم «لا استرداد للحجوزات الموسومة لمراجعة الاحتيال». كتب كل فحص شخص مختلف لتذكرة مختلفة، فيجلس كلٌّ منها في `if` خاصة به مع `return 0` خاصة به. والنتيجة صحيحة، لكنها تضلل القارئ بطريقتين.

أولًا، تخفي أن الفحوص قاعدة واحدة. يرى القارئ أربعة قرارات منفصلة وعليه أن يلاحظ أنها كلها تفعل الشيء نفسه بالضبط. ثانيًا، تجعل الفحوص تبدو مستقلة، وكأن الترتيب قد يهم أو كأن كلًّا منها قد ينمّي معالجة خاصة لاحقًا. ودمجها يقول بوضوح: هذه كلها أسباب للنتيجة نفسها، والنتيجة هي المغزى.

التوحيد يمهّد أيضًا لـ[استخراج دالة](../استخراج-دالة/)، ومنه تأتي معظم القيمة. حالما تصبح الفحوص تعبيرًا واحدًا، يمكنك إعطاء ذلك التعبير اسمًا يشرح لماذا تنتمي معًا، مثل `isIneligibleForRefund`. ويحوّل الاسم قائمة شروط إلى بيان سياسة، وهذا بالضبط ما يفعله [تفكيك الشرط](../تفكيك-الشرط/) لشرط واحد.

لعملية إعادة الهيكلة شكلان، وهما يطابقان العاملين المنطقيين:

- **سلسلة فحوص بالنتيجة نفسها** تُجمع بـ`||` (أو المنطقية). إن صح أيٌّ منها، تتبع النتيجة.
- **الفحوص المتداخلة** تُجمع بـ`&&` (و المنطقية). `if (a) { if (b) { ... } }` دون شيء آخر في الكتلة الخارجية مثل `if (a && b) { ... }`.

لأن JavaScript وTypeScript تستخدمان [التقييم المختصر](https://en.wikipedia.org/wiki/Short-circuit_evaluation)، يقيّم التعبير المدمج الشروط بالترتيب نفسه كالعبارات الأصلية ويتوقف عند أول شرط يحسم النتيجة. وهذا يحفظ السلوك للشروط التي تحرس اللاحقة، مثل فحص null قبل الوصول إلى خاصية.

إشارات نموذجية:

- عدة عبارات `if` متتالية تعيد القيمة نفسها، أو ترميها، أو تسندها.
- عبارات `if` متداخلة لا تحتوي الكتلة الخارجية فيها شيئًا عدا `if` الداخلية.
- تعليق فوق مجموعة فحوص، مثل «أسباب عدم قدرتنا على الاسترداد»، يصفها بأنها شيء واحد.
- [الشيفرة المكررة](../الشيفرة-المكررة/) في شكل العودة المبكرة نفسها مكررة ثلاث أو أربع مرات.

## الخطوات

1. **تأكد من أن لا شرط له آثار جانبية.** الشرط الذي يسجّل، أو يزيد عدادًا، أو يعدّل حالة يتغير معناه حين يُدمج، لأن الاختصار قد يتخطاه. وإن كان لأحدها، فطبّق [فصل الاستعلام عن المعدِّل](../فصل-الاستعلام-عن-المعدِّل/) أولًا، حتى يكون كل شرط استعلامًا نقيًا.
2. **خذ اثنتين من العبارات الشرطية واجمع شرطيهما بعامل منطقي.** الفحوص المتتابعة تُجمع بـ`||`؛ والمتداخلة بـ`&&`. واحتفظ بالترتيب الأصلي.
3. **شغّل الاختبارات.**
4. **كرر** للشروط الباقية حتى يبقى شرط واحد.
5. **فكّر في تطبيق [استخراج دالة](../استخراج-دالة/) على الشرط الناتج،** وسمّه بما تعنيه الشروط معًا.
6. **شغّل الاختبارات وأودع.**

بضع نصائح عملية. ينبغي وضع أقواس حول التعبيرات المختلطة من `&&` و`||` حتى حين تجعل أولوية العوامل الأقواس غير ضرورية؛ ولا ينبغي أن يضطر القراء لتذكر جدول الأولويات. وإن قُرئ شرط مدمج نفيًا مزدوجًا، فإن [قانوني De Morgan](https://en.wikipedia.org/wiki/De_Morgan%27s_laws) يتيحان لك قلبه: `!(a || b)` هي `!a && !b`. وإن كانت الشروط كثيرة، فمصفوفة مسندات مسماة مع `.some()` أو `.every()` قد تكون أوضح من تعبير واحد طويل جدًا.

## مثال

تحسب خدمة حجز لشركة طيران مقدار الاسترداد حين يلغي مسافر. ومع الوقت، تراكمت عدة قواعد لمتى يكون الاسترداد صفرًا.

```typescript
type FareClass = "basic" | "standard" | "flexible";

interface Booking {
  reference: string;
  fareClass: FareClass;
  departure: Date;
  paidCents: number;
  refundedCents: number;
  fraudHold: boolean;
}

export function refundAmount(booking: Booking, canceledAt: Date): number {
  if (booking.fareClass === "basic") return 0;
  if (canceledAt >= booking.departure) return 0;
  if (booking.refundedCents >= booking.paidCents) return 0;
  if (booking.fraudHold) return 0;

  const hoursBeforeDeparture = (booking.departure.getTime() - canceledAt.getTime()) / 3_600_000;
  const rate = booking.fareClass === "flexible" || hoursBeforeDeparture >= 72 ? 1 : 0.5;
  return Math.round((booking.paidCents - booking.refundedCents) * rate);
}
```

**الخطوة 1: افحص الآثار الجانبية.** تقرأ الشروط الأربعة كلها حقولًا وتقارن قيمًا. لا يعدّل أيٌّ منها شيئًا، فدمجها آمن.

**الخطوات من 2 إلى 4: ادمج الشروط.** الفحوص متتابعة وتتشارك نتيجة، فتنضم بـ`||`، بالترتيب نفسه.

```typescript
export function refundAmount(booking: Booking, canceledAt: Date): number {
  if (
    booking.fareClass === "basic" ||
    canceledAt >= booking.departure ||
    booking.refundedCents >= booking.paidCents ||
    booking.fraudHold
  ) {
    return 0;
  }

  const hoursBeforeDeparture = (booking.departure.getTime() - canceledAt.getTime()) / 3_600_000;
  const rate = booking.fareClass === "flexible" || hoursBeforeDeparture >= 72 ? 1 : 0.5;
  return Math.round((booking.paidCents - booking.refundedCents) * rate);
}
```

**الخطوة 5: استخرج الشرط وسمّه.** الشرط المدمج تعريف شركة الطيران للحجز غير المؤهل. وهذا يستحق اسمًا، وقد يكون مطلوبًا في مكان آخر: تستطيع شاشة «إلغاء الحجز» استخدام المسند نفسه لإخبار المسافر مسبقًا بأن لا استرداد ينطبق.

```typescript
export function isIneligibleForRefund(booking: Booking, canceledAt: Date): boolean {
  return (
    booking.fareClass === "basic" ||
    canceledAt >= booking.departure ||
    booking.refundedCents >= booking.paidCents ||
    booking.fraudHold
  );
}

function refundRate(booking: Booking, canceledAt: Date): number {
  const hoursBeforeDeparture = (booking.departure.getTime() - canceledAt.getTime()) / 3_600_000;
  return booking.fareClass === "flexible" || hoursBeforeDeparture >= 72 ? 1 : 0.5;
}

export function refundAmount(booking: Booking, canceledAt: Date): number {
  if (isIneligibleForRefund(booking, canceledAt)) return 0;
  return Math.round((booking.paidCents - booking.refundedCents) * refundRate(booking, canceledAt));
}

// Usage
const booking: Booking = {
  reference: "QX7P2L",
  fareClass: "standard",
  departure: new Date("2026-09-20T08:15:00Z"),
  paidCents: 42_000,
  refundedCents: 0,
  fraudHold: false,
};

console.log(refundAmount(booking, new Date("2026-09-10T12:00:00Z"))); // 42000 (more than 72 hours out)
console.log(refundAmount(booking, new Date("2026-09-19T12:00:00Z"))); // 21000 (inside 72 hours)
console.log(refundAmount({ ...booking, fareClass: "basic" }, new Date("2026-09-10T12:00:00Z"))); // 0
```

يُقرأ حساب الاسترداد الآن خطوتين: استبعد الحجوزات غير المؤهلة، ثم طبّق النسبة. واستخراج `refundRate` كان [تفكيك الشرط](../تفكيك-الشرط/) مطبقًا على الشرط الثاني ما دمت هناك.

### الشكل المتداخل

يظهر شكل `&&` حين توجد `if` فقط لتحمل `if` أخرى. إليك برنامج ولاء يمنح تصريح دخول إلى صالة:

```typescript
interface Member {
  tier: "silver" | "gold" | "platinum";
  suspended: boolean;
}

function grantsLoungePass(member: Member, isInternational: boolean): boolean {
  if (member.tier !== "silver") {
    if (!member.suspended) {
      if (isInternational) {
        return true;
      }
    }
  }
  return false;
}
```

ثلاثة مستويات من التداخل، بلا فروع `else`، ولا شيء في الكتل الخارجية عدا `if` الداخلية. هذا شرط واحد مكتوب ثلاثة:

```typescript
function grantsLoungePass(member: Member, isInternational: boolean): boolean {
  return member.tier !== "silver" && !member.suspended && isInternational;
}
```

لو احتوت أي كتلة خارجية عبارات أخرى، أو `else`، لما عاد الدمج مكافئًا. وتلك حالة [استبدال الشرط المتداخل بعبارات الحراسة](../استبدال-الشرط-المتداخل-بعبارات-الحراسة/) بدلًا من ذلك.

## متى تستخدمه

- **حين تقود عدة فحوص إلى النتيجة نفسها بالضبط** وتعبّر معًا عن قاعدة واحدة، مثل كل أسباب رفض طلب أو كون مبلغ صفرًا.
- **حين لا يكون لعبارات `if` المتداخلة كود آخر في الكتل الخارجية** ولا فروع `else`.
- **حين يكون شرط مدمج مسمى مفيدًا في مكان آخر،** مثلًا لتعطيل زر أو إظهار رسالة قبل أن يحاول المستخدم الإجراء.
- **حين توشك على إضافة فحص آخر من النوع نفسه.** التوحيد أولًا يعني أن الفحص الجديد يذهب إلى قاعدة مسماة بدلًا من أن يصبح `if` خامسة مبعثرة.
- **بعد أن ينتج [استبدال الشرط المتداخل بعبارات الحراسة](../استبدال-الشرط-المتداخل-بعبارات-الحراسة/)** عدة عبارات حراسة بنتائج متطابقة.

## متى لا تستخدمه

- **حين تكون الفحوص أسبابًا مستقلة حقًا يصادف أنها تتشارك نتيجة اليوم.** إن كان «لا استرداد للأسعار الأساسية» و«لا استرداد تحت تعليق الاحتيال» مرجّحين للتباعد (قد يعيد أحدهما قريبًا رصيدًا جزئيًا، والآخر خطأ)، فدمجهما يقرن قواعد سيتعين فصلها مجددًا. ويطرح Fowler هذه النقطة أيضًا: عملية إعادة الهيكلة تذكر أن الفحوص شيء واحد، فلا تستخدمها إلا حين تكون كذلك.
- **حين يحتاج كل فحص رسالة أو خطأ مختلفًا.** إن احتاج المستدعي معرفة لماذا الاسترداد صفر، فالفحوص المنفصلة التي يعيد كلٌّ منها أو يرمي شيئًا محددًا هي البنية الصحيحة. والتحقق الذي يبلّغ المستخدم عن كل إخفاق المثال الكلاسيكي.
- **حين يكون لشرط آثار جانبية لا تستطيع فصلها،** مثل فحص يسجّل أيضًا حدث تدقيق. سيتخطى الاختصار الأثر الجانبي للشروط اللاحقة.
- **حين يصبح التعبير المدمج أصعب قراءة من الفحوص المنفصلة.** عشرة شروط مجموعة بـ`||` عبر اهتمامات مختلطة ليست تحسينًا. جمّعها في مسندين أو ثلاثة مسماة أولًا، ثم ادمج تلك.
- **حين تؤدي الكتلة الخارجية لشرط متداخل عملًا آخر.** دمجها في الشرط الداخلي بـ`&&` سيغيّر السلوك.

## إعادة الهيكلة العكسية

لا يسمّي Fowler عكسًا. وعمليًا، تقسيم شرط مدمج عائدًا إلى فحوص منفصلة هو ما تفعله حين تبدأ الأسباب باحتياج نتائج مختلفة، وهذا عمل ميزات عادي لا عملية إعادة هيكلة من الكتالوج.

## أنماط ذات صلة

- [تفكيك الشرط](../تفكيك-الشرط/): يسمّي شرطًا معقدًا واحدًا وفروعه؛ كثيرًا ما يُطبّق مباشرة بعد التوحيد.
- [استبدال الشرط المتداخل بعبارات الحراسة](../استبدال-الشرط-المتداخل-بعبارات-الحراسة/): يسطّح التداخل حيث تؤدي الكتل الخارجية عملًا حقيقيًا؛ وعبارات حراسته مرشحات متكررة للتوحيد.
- [استخراج دالة](../استخراج-دالة/): الخطوة التي تحوّل الشرط المدمج إلى قاعدة مسماة.
- [فصل الاستعلام عن المعدِّل](../فصل-الاستعلام-عن-المعدِّل/): يزيل الآثار الجانبية من الشروط حتى يمكن دمجها بأمان.
- [الشيفرة المكررة](../الشيفرة-المكررة/): العودات المبكرة المتطابقة المكررة شكل صغير من التكرار.
- [التعقيد الشرطي](../التعقيد-الشرطي/): الرائحة الأوسع لمنطق القرار المتشابك.
- [شيفرة السهم](../شيفرة-السهم/): الشكل المتداخل بعمق الذي يستطيع شكل `&&` من عملية إعادة الهيكلة هذه تسطيحه.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. الفصل 10، «Simplifying Conditional Logic». <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Consolidate Conditional Expression»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/consolidateConditionalExpression.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى (مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts)، Addison-Wesley، 1999. المدخل الأصلي، إلى جانب Consolidate Duplicate Conditional Fragments الذي تقاعد الآن.
- Steve McConnell، *Code Complete*، الطبعة الثانية، Microsoft Press، 2004. الفصل 19، «General Control Issues»، عن تبسيط التعبيرات المنطقية.
- Robert C. Martin، *Clean Code: A Handbook of Agile Software Craftsmanship*، Prentice Hall، 2008. عن تغليف الشروط خلف أسماء وصفية.
- Wikipedia، «Short-circuit evaluation». <https://en.wikipedia.org/wiki/Short-circuit_evaluation>
- Wikipedia، «De Morgan's laws». <https://en.wikipedia.org/wiki/De_Morgan%27s_laws>
- MDN Web Docs، «Logical OR (||)». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Logical_OR>
