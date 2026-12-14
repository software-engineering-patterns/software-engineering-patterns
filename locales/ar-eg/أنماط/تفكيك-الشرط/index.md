---
title: تفكيك الشرط
slug: تفكيك-الشرط
category: refactorings
kind: refactoring
summary: استخرج الشرط وكل فرع من عبارة if معقدة إلى دوال مسماة بنيتها، حتى يُقرأ الشرط بيانًا لقاعدة العمل.
aliases:
  - تفكيك الشرط
  - Decompose Conditional
tags:
  - refactoring
  - conditionals
  - readability
  - functions
related:
  - استخراج-دالة
  - توحيد-التعبير-الشرطي
  - استبدال-الشرط-المتداخل-بعبارات-الحراسة
  - استبدال-الشرط-بتعدد-الأشكال
  - استخراج-متغير
  - التعقيد-الشرطي
  - الدالة-الطويلة
  - التعليقات
---
# تفكيك الشرط

## ملخص

يأخذ تفكيك الشرط عبارة `if` يصعب قراءة شرطها وفروعها، ويطبّق [استخراج دالة](../استخراج-دالة/) على كل جزء: يصبح الشرط دالة مثل `isPeakPeriod(start)`، ويصبح كل فرع دالة مثل `peakCharge(session)`. والشرط الذي يبقى قصير ويقول ما هي القاعدة لا كيف تُحسب. ويضعه Martin Fowler أولًا في فصل تبسيط المنطق الشرطي في *Refactoring*، وكثيرًا ما يكون الحركة الأولى على أي [شرط](https://en.wikipedia.org/wiki/Conditional_(computer_programming)) متشابك.

## الدافع

المنطق الشرطي أحد أشيع مصادر التعقيد في البرنامج. الدالة التي تحسب سعرًا، أو تقرر هل ترسل إشعارًا، أو توجّه طلبًا تقضي عادةً معظم أسطرها في الفحوص والعمل الذي يطلقه كل فحص. ويخبرك الكود بدقة ما يحدث في كل حالة، لكنه نادرًا ما يخبرك لماذا.

قارن هذين السطرين:

```typescript
if (start.getUTCDay() !== 0 && start.getUTCDay() !== 6 && start.getUTCHours() >= 16 && start.getUTCHours() < 21) {
```

```typescript
if (isPeakPeriod(start)) {
```

الأول صحيح، ويمكنك استنتاج معناه في بضع ثوانٍ. والثاني يخبرك فورًا، وحين تغيّر شركة الكهرباء تعريف ساعات الذروة، يوجد مكان واحد مسمى بوضوح لتغييره. وهذه حجة عملية إعادة الهيكلة كلها: الشرط الطويل يخلط النية («هل هذا وقت ذروة؟») بالتنفيذ (أي الأيام والساعات)، وتسميته تفصل الاثنين.

ينطبق الاستدلال نفسه على الفروع. حين تكون كل ساق من `if` عدة أسطر من الحساب، فعلى القارئ فهم الساقين ليرى شكل القرار. واستخراج كل ساق إلى دالة مسماة بغرضها، مثل `peakCharge` و`offPeakCharge`، يترك هيكلًا تستطيع قراءته بنظرة.

إشارات نموذجية:

- شرط يمتد على عدة أسطر أو يجمع أكثر من بندين أو ثلاثة بـ`&&` و`||`.
- تعليق فوق `if` يشرح ما يعنيه الشرط («بعد ظهر أيام الأسبوع ذروة»). التعليق هو الاسم الذي ينبغي أن تحمله الدالة (انظر [التعليقات](../التعليقات/)).
- فروع طويلة بما يكفي لأنك لا تستطيع رؤية `else` و`if` على شاشة واحدة.
- الشرط نفسه مكرر في عدة أماكن، أحيانًا باختلافات طفيفة قد تكون عللًا.
- [دالة طويلة](../الدالة-الطويلة/) تشكّل الشروط معظم طولها.

يجلس تفكيك الشرط بين عدة عمليات إعادة هيكلة للمنطق الشرطي في كتالوج Fowler، ومن المفيد معرفة أيها تمد يدك إليه. يحتفظ تفكيك الشرط ببنية القرار كما هي بالضبط ولا يضيف إلا أسماء: شرط واحد، وفرعان، والشكل نفسه. ويغيّر [توحيد التعبير الشرطي](../توحيد-التعبير-الشرطي/) البنية بدمج عدة فحوص منفصلة تقود إلى النتيجة نفسها في واحد. ويغيّر [استبدال الشرط المتداخل بعبارات الحراسة](../استبدال-الشرط-المتداخل-بعبارات-الحراسة/) البنية بسحب الحالات الخاصة إلى الأعلى عودات مبكرة. ويزيل [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/) الشرط كليًا بنقل كل فرع إلى صنف. وكثيرًا ما تعمل هذه متتابعة: سطّح بعبارات الحراسة، وادمج ما ينتمي معًا، ثم فكّك ما يبقى حتى يكون لكل شرط باقٍ اسم. وتفكيك الشرط أكثر الأربعة تحفظًا، ولهذا هو عادةً آمن للبدء به ولهذا نادرًا ما يحتاج أي تغيير في الاختبارات.

اختبار مفيد لنجاح التفكيك أن تقرأ الشرط الباقي بصوت عالٍ لشخص يعرف العمل لا الكود. «إن بدأت الجلسة أثناء فترة الذروة، فاحسب سعر الذروة؛ وإلا فاحسب سعر خارج الذروة» ينبغي أن يبدو شيئًا سيقولونه. وإن كنت ما زلت تحتاج الترجمة، فالأسماء ليست صحيحة بعد.

## الخطوات

1. **طبّق [استخراج دالة](../استخراج-دالة/) على الشرط.** سمِّ الدالة سؤالًا أو مسندًا بلغة المجال: `isPeakPeriod`، `isEligibleForFreeShipping`، `requiresManualReview`. والدالة التي تعيد قيمة منطقية [مسند](https://en.wikipedia.org/wiki/Predicate_(mathematical_logic))، وينبغي أن يُقرأ اسمها طبيعيًا بعد «if».
2. **شغّل الاختبارات.**
3. **طبّق استخراج دالة على كل فرع من الشرط.** سمِّ كلًّا منها بما ينتجه أو يفعله، لا بموقعه («thenBranch» ليس اسمًا).
4. **شغّل الاختبارات.**
5. **رتّب النتيجة.** مع فروع قصيرة، كثيرًا ما تصبح عبارة `if` تعبيرًا [ثلاثيًا](https://en.wikipedia.org/wiki/Ternary_conditional_operator) أو عودة واحدة. افعل هذا فقط إن قُرئ أفضل.
6. **أودع.**

إن كان الشرط طويلًا لكنه مستخدم مرة واحدة ومحليًا فقط، فـ[استخراج متغير](../استخراج-متغير/) بديل أخف من استخراج دالة للخطوة 1: `const isPeak = ...;` يسمّي الشرط دون إنشاء دالة جديدة. وفضّل دالة حين يُعاد استخدام الشرط، أو حين يستحق اختباراته الخاصة، أو حين ينتمي إلى كائن آخر.

## مثال

تحاسب شبكة شحن مركبات كهربائية كل جلسة شحن بالكيلوواط ساعة. وخلال ساعات الذروة (أيام الأسبوع من 16:00 إلى 21:00 UTC) ينطبق سعر أعلى ولا رسم خمول؛ وتستخدم جلسات خارج الذروة سعرًا أدنى زائد رسم بالدقيقة للبقاء موصولًا بعد امتلاء البطارية.

```typescript
interface Tariff {
  peakRatePerKwh: number; // in cents
  offPeakRatePerKwh: number;
  idleFeePerMinute: number;
  idleGraceMinutes: number;
}

interface ChargingSession {
  stationId: string;
  start: Date;
  energyKwh: number;
  idleMinutes: number;
}

export function sessionCharge(session: ChargingSession, tariff: Tariff): number {
  let charge: number;
  const day = session.start.getUTCDay();
  const hour = session.start.getUTCHours();
  if (day !== 0 && day !== 6 && hour >= 16 && hour < 21) {
    charge = Math.round(session.energyKwh * tariff.peakRatePerKwh);
  } else {
    const billableIdle = Math.max(0, session.idleMinutes - tariff.idleGraceMinutes);
    charge =
      Math.round(session.energyKwh * tariff.offPeakRatePerKwh) +
      billableIdle * tariff.idleFeePerMinute;
  }
  return charge;
}
```

ليست دالة فظيعة. لكن الشرط لغز (ما اليومان 0 و6؟)، وقاعدة العمل «ذروة مقابل خارج الذروة» مدفونة في الحساب.

**الخطوة 1: استخرج الشرط.** يحصل المسند على اسم من المجال. ونقل الساعات إلى ثوابت مسماة مكافأة صغيرة تأتي طبيعيًا.

```typescript
const PEAK_START_HOUR_UTC = 16;
const PEAK_END_HOUR_UTC = 21;

function isWeekend(date: Date): boolean {
  const day = date.getUTCDay();
  return day === 0 || day === 6;
}

function isPeakPeriod(start: Date): boolean {
  const hour = start.getUTCHours();
  return !isWeekend(start) && hour >= PEAK_START_HOUR_UTC && hour < PEAK_END_HOUR_UTC;
}
```

**الخطوة 3: استخرج كل فرع.** تصبح كل ساق دالة تحسب نوعًا واحدًا من الرسوم.

```typescript
function peakCharge(session: ChargingSession, tariff: Tariff): number {
  return Math.round(session.energyKwh * tariff.peakRatePerKwh);
}

function offPeakCharge(session: ChargingSession, tariff: Tariff): number {
  const billableIdle = Math.max(0, session.idleMinutes - tariff.idleGraceMinutes);
  return Math.round(session.energyKwh * tariff.offPeakRatePerKwh) + billableIdle * tariff.idleFeePerMinute;
}
```

**الخطوة 5: رتّب.** مع اختزال الفرعين كليهما إلى استدعاء، لم يعد للمتغير القابل للتغيير `charge` سبب للوجود، ويذكر تعبير ثلاثي القاعدة في سطر واحد.

```typescript
export function sessionCharge(session: ChargingSession, tariff: Tariff): number {
  return isPeakPeriod(session.start) ? peakCharge(session, tariff) : offPeakCharge(session, tariff);
}

// Usage
const tariff: Tariff = { peakRatePerKwh: 45, offPeakRatePerKwh: 28, idleFeePerMinute: 40, idleGraceMinutes: 10 };

const commuterEvening: ChargingSession = {
  stationId: "SEA-0042",
  start: new Date("2026-05-13T17:30:00Z"), // Wednesday
  energyKwh: 32.5,
  idleMinutes: 25,
};
const saturdayMorning: ChargingSession = { ...commuterEvening, start: new Date("2026-05-16T09:00:00Z") };

console.log(sessionCharge(commuterEvening, tariff)); // 1463 (peak, no idle fee)
console.log(sessionCharge(saturdayMorning, tariff)); // 1510 (910 energy + 15 idle minutes x 40)
```

تُقرأ الدالة العليا الآن قاعدةَ العمل. وكل قطعة أيضًا قابلة للاختبار باستقلال: يمكنك كتابة جدول تواريخ لـ`isPeakPeriod` دون إنشاء تعريفات أسعار، واختبار حساب رسم الخمول دون الاهتمام بأي يوم هو. وحين تضيف شركة الكهرباء فترة «كتف» بين الذروة وخارجها، تكون البنية الشرطية مرئية بما يكفي لتلاحظ الحركة التالية الصحيحة، التي قد تكون فرعًا ثالثًا أو بحثًا في فترات الأسعار.

## متى تستخدمه

- **حين يتطلب الشرط جهدًا لقراءته.** إن اضطررت لمحاكاته في رأسك لفهمه، فأعطه اسمًا.
- **حين يشرح تعليق شرطًا أو فرعًا.** حوّل التعليق إلى اسم دالة واحذف التعليق.
- **حين تكون الفروع طويلة بما يكفي لإخفاء شكل القرار.** استخراجها يحوّل الشرط إلى مخطط مقروء.
- **حين يظهر الشرط نفسه في عدة أماكن.** مسند واحد مسمى يزيل التكرار وخطر تباعد النسخ.
- **حين تريد اختبار القرار بمعزل عن العمل.** يمكن أن يحصل كلٌّ من المسندات ودوال الفروع على اختبارات وحدة مركّزة.
- **تحضيرًا لتغيير أكبر،** مثل [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/)، الذي يصبح أسهل حالما يكون كل فرع دالة أصلًا.

## متى لا تستخدمه

- **حين يكون الشرط واضحًا أصلًا.** لا تحتاج `if (cart.items.length === 0)` أن تصبح `if (isCartEmpty(cart))` ما لم يتكرر الفحص أو تكن فيه دقائق. وللاستخراج كلفة صغيرة في المراوغة؛ أنفقها حيث تشتري فهمًا.
- **حين تكون المشكلة الحقيقية عدة شروط تقود كلها إلى النتيجة نفسها.** ادمجها أولًا بـ[توحيد التعبير الشرطي](../توحيد-التعبير-الشرطي/)، ثم فكّك الشرط المدمج إن ظل صعب القراءة.
- **حين تكون المشكلة الحقيقية التداخل.** عبارات `if` المتداخلة بعمق الموجودة لمعالجة حالات خاصة تُقرأ أفضل عودات مبكرة. استخدم [استبدال الشرط المتداخل بعبارات الحراسة](../استبدال-الشرط-المتداخل-بعبارات-الحراسة/) أولًا.
- **حين يظهر التبديل نفسه على رمز نوع في كل أنحاء قاعدة الكود.** تسمية كل شرط وفرع تساعد محليًا، لكن الإصلاح الدائم [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/). انظر [التبديلات المتكررة](../التبديلات-المتكررة/).
- **حين لا تستطيع إيجاد أسماء صادقة.** `checkCondition1` و`handleCaseA` تخفي الكود دون شرحه. وإن لم تفهم القاعدة بما يكفي لتسميتها، فاسأل من يفهمها قبل أن تعيد الهيكلة.

## أنماط ذات صلة

- [استخراج دالة](../استخراج-دالة/): عملية إعادة الهيكلة الأساسية؛ تفكيك الشرط هو استخراج دالة مطبقًا على أجزاء شرط.
- [استخراج متغير](../استخراج-متغير/): طريقة أخف لتسمية شرط مستخدم مرة واحدة.
- [توحيد التعبير الشرطي](../توحيد-التعبير-الشرطي/): يدمج عدة فحوص بالنتيجة نفسها في شرط واحد، تفكّكه بعد ذلك كثيرًا.
- [استبدال الشرط المتداخل بعبارات الحراسة](../استبدال-الشرط-المتداخل-بعبارات-الحراسة/): يسطّح التداخل حتى يبرز المسار الرئيسي؛ ويكمّل التفكيك.
- [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/): الخطوة التالية حين تتنوع الفروع حسب النوع وتتكرر عبر الكود.
- [التعقيد الشرطي](../التعقيد-الشرطي/): رائحة الكود التي تعالجها عملية إعادة الهيكلة هذه بشكل مباشر أكثر من غيرها.
- [الدالة الطويلة](../الدالة-الطويلة/): الشروط الطويلة سبب متكرر للدوال الطويلة.
- [التعليقات](../التعليقات/): التعليق الذي يشرح شرطًا اسم دالة متنكر.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يبدأ الفصل 10، «Simplifying Conditional Logic»، بتفكيك الشرط. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Decompose Conditional»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/decomposeConditional.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى (مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts)، Addison-Wesley، 1999. الوصف الأصلي لعملية إعادة الهيكلة.
- Kent Beck، *Smalltalk Best Practice Patterns*، Prentice Hall، 1997. نمطا Composed Method وIntention Revealing Selector اللذان يحفّزان تسمية الشروط والفروع.
- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. عمليات إعادة هيكلة أكبر للمنطق الشرطي، منها Replace Conditional Logic with Strategy.
- Steve McConnell، *Code Complete*، الطبعة الثانية، Microsoft Press، 2004. يغطي الفصل 19، «General Control Issues»، التعبيرات المنطقية وترويض الشروط المعقدة.
- Robert C. Martin، *Clean Code: A Handbook of Agile Software Craftsmanship*، Prentice Hall، 2008. نصائح حول تغليف الشروط في دوال حسنة التسمية.
- Wikipedia، «Cyclomatic complexity». مقياس لمسارات القرار التي تضيفها الشروط. <https://en.wikipedia.org/wiki/Cyclomatic_complexity>
