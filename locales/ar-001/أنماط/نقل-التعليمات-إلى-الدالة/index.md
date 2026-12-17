---
title: نقل التعليمات إلى الدالة
slug: نقل-التعليمات-إلى-الدالة
category: refactorings
kind: refactoring
summary: حين تعمل التعليمات نفسها في كل مرة تُستدعى فيها دالة، انقلها إلى تلك الدالة حتى يعيش الكود المكرر في مكان واحد.
aliases:
  - نقل التعليمات إلى الدالة
  - Move Statements into Function
tags:
  - refactoring
  - duplication
  - functions
related:
  - نقل-التعليمات-إلى-المستدعين
  - استخراج-دالة
  - تضمين-دالة
  - إزاحة-التعليمات
  - تغيير-تصريح-الدالة
  - الشيفرة-المكررة
  - استبدال-الشيفرة-المضمّنة-باستدعاء-دالة
  - جراحة-البندقية
---
# نقل التعليمات إلى الدالة

## ملخص

يأخذ نقل التعليمات إلى الدالة تعليمات تظهر بجانب كل استدعاء لدالة وينقلها إلى داخل تلك الدالة. إن أضاف كل مستدعٍ لـ`renderShipment` سطر التتبع نفسه مباشرة بعد استدعائها، فسطر التتبع حقًا جزء من عرض شحنة، وينبغي أن يعيش هناك. والنتيجة نسخة واحدة من الكود بدلًا من نسخ كثيرة، ودالة يغطي اسمها الآن كل ما يحدث دائمًا معًا. وأُضيف في الطبعة الثانية من *Refactoring* لـMartin Fowler؛ وعكسه [نقل التعليمات إلى المستدعين](../نقل-التعليمات-إلى-المستدعين/).

## الدافع

إزالة [الشيفرة المكررة](../الشيفرة-المكررة/) من أنفع ما تستطيع عملية إعادة هيكلة فعله. وقاعدة Fowler لهذه الحالة بسيطة: إن رأيت الكود نفسه يُنفذ في كل مرة تستدعي فيها دالة معينة، فابحث عن دمج ذلك الكود المتكرر في الدالة نفسها. ثم يحدث أي تغيير مستقبلي في الكود المتكرر في مكان واحد ويلتقطه كل مستدعٍ.

يختلف هذا عن [استخراج دالة](../استخراج-دالة/) في أين تنتهي التعليمات المكررة. ينشئ استخراج دالة دالة جديدة حول قطعة. وينقل نقل التعليمات إلى الدالة القطعة إلى دالة موجودة أصلًا، لأن القطعة حقًا جزء مما تفعله تلك الدالة. وكلاهما يقلل التكرار؛ والسؤال هل تشكّل التعليمات مفهومًا جديدًا (استخرج) أم تكمل مفهومًا موجودًا (انقل إلى الداخل).

علامات أنك تحتاجه:

- **لكل موضع استدعاء التمهيد أو الخاتمة نفسها.** تحقق قبل الاستدعاء، أو سطر سجل بعده، أو ترويسة تُصدر قبل مخرجات الدالة الخاصة.
- **اضطر إصلاح علة للتكرار عند كل موضع استدعاء.** حين تغيرت صيغة رابط التتبع، عدّل أحدهم خمسة ملفات. وهذه [جراحة البندقية](../جراحة-البندقية/)، ونقل التعليمات المشتركة إلى الداخل كان سيجعلها تعديلًا واحدًا.
- **المستدعون الجدد يظلون ينسون الخطوة الإضافية.** إن كان استدعاء `chargeCard` صحيحًا فقط حين تستدعي أيضًا `recordPaymentAttempt` أولًا، فعقد الدالة ناقص. ونقل الخطوة المطلوبة إلى الداخل يزيل فخًا للمطوّر التالي.
- **اسم الدالة يعد أصلًا بالسلوك الإضافي.** دالة تسمى `renderShipment` تُغفل سطر التتبع، الذي يضيفه كل مستدعٍ بعد ذلك، تقصّر في الوفاء باسمها.

الشرط المهم *دائمًا*. إن صاحبت التعليمات كل استدعاء، فهي تنتمي إلى الداخل. وإن صاحبت معظم الاستدعاءات وبعض المستدعين يفعلون شيئًا مختلفًا، فنقلها إلى الداخل سيجبر أولئك المستدعين على التراجع عن العمل أو تمرير علم، ومعامل العلم رائحة بذاته (انظر [إزالة وسيطة العلم](../إزالة-وسيطة-العلم/)). وفي تلك الحالة، اتركها خارجًا، أو استخرج المزيج المشترك إلى دالة جديدة تجلس بجانب القديمة.

ويستحق التكرار أيضًا أن «نفسه» يعني نفسه في المعنى، لا في النص فقط. موضعا استدعاء يكتبان كلاهما `log.info(...)` بعد الاستدعاء، لكنهما يسجلان أحداثًا مختلفة لأسباب مختلفة، ليسا تكرارًا.

## الخطوات

1. **اجلب التعليمات المكررة بجانب الاستدعاء.** إن لم تكن متجاورة مع الاستدعاء في كل مستدعٍ، فاستخدم [إزاحة التعليمات](../إزاحة-التعليمات/) لنقلها هناك، متحققًا من أن لا شيء بينهما يعتمد على ترتيبها.
2. **إن لم يكن للدالة الهدف إلا مستدعٍ واحد،** فاقطع التعليمات من المستدعي، والصقها في الدالة، واختبر. وانتهيت.
3. **وإلا، في مستدعٍ واحد، طبّق [استخراج دالة](../استخراج-دالة/) على الاستدعاء زائد التعليمات التي تريد نقلها.** أعطِ الدالة الجديدة اسمًا مؤقتًا سهل البحث، مثل `zzNewRenderShipment`.
4. **حوّل كل مستدعٍ آخر لاستخدام الدالة الجديدة.** واختبر بعد كل واحد.
5. **حين يستخدم كل المستدعين الدالة الجديدة، ضمّن الدالة الأصلية فيها** بـ[تضمين دالة](../تضمين-دالة/). يجلس جسمها الآن داخل الدالة الجديدة، إلى جانب التعليمات المنقولة.
6. **أعد تسمية الدالة الجديدة إلى الاسم الأصلي** بـ[تغيير تصريح الدالة](../تغيير-تصريح-الدالة/)، أو إلى اسم أفضل إن استحقت المسؤولية الموسّعة واحدًا. واختبر.

يبدو تسلسل الاستخراج، والتضمين، وإعادة التسمية ملتفًا لمثال صغير، لكنه يبقي كل خطوة صغيرة وخضراء دائمًا. وحين يكون المستدعون كثيرين، يتيح لك أيضًا ترحيلهم واحدًا تلو الآخر، عبر عدة إيداعات إن احتجت.

## مثال

ترسل شركة لوجستيات تحديثات الشحن عبر ثلاث قنوات: البريد الإلكتروني، وصفحة ويب للعميل، وقسيمة تعبئة مطبوعة. وكل قناة تستدعي دالة مشتركة لعرض أسطر الشحنة، ثم تضيف كلٌّ منها سطر تتبع.

```typescript
interface Parcel {
  trackingNumber: string;
  weightGrams: number;
}

interface Shipment {
  id: string;
  carrierName: string;
  trackingBaseUrl: string;
  shippedAt: Date;
  parcels: Parcel[];
}

export function renderShipment(shipment: Shipment): string[] {
  return [
    `Shipment ${shipment.id} via ${shipment.carrierName}`,
    `Shipped ${shipment.shippedAt.toISOString().slice(0, 10)}`,
    ...shipment.parcels.map((parcel) => `  Parcel ${parcel.trackingNumber} (${(parcel.weightGrams / 1000).toFixed(1)} kg)`),
  ];
}

export function shipmentEmailBody(customerName: string, shipment: Shipment): string {
  const lines = [`Hi ${customerName}, your order is on its way.`, ""];
  lines.push(...renderShipment(shipment));
  lines.push(`Track it: ${shipment.trackingBaseUrl}${encodeURIComponent(shipment.parcels[0]?.trackingNumber ?? "")}`);
  lines.push("", "Thanks for shopping with us.");
  return lines.join("\n");
}

export function shipmentStatusPage(shipment: Shipment): string {
  const lines = renderShipment(shipment);
  lines.push(`Track it: ${shipment.trackingBaseUrl}${encodeURIComponent(shipment.parcels[0]?.trackingNumber ?? "")}`);
  return lines.join("\n");
}

export function packingSlip(shipment: Shipment, warehouse: string): string {
  const header = `Packed at ${warehouse}`;
  const lines = renderShipment(shipment);
  lines.push(`Track it: ${shipment.trackingBaseUrl}${encodeURIComponent(shipment.parcels[0]?.trackingNumber ?? "")}`);
  return [header, ...lines].join("\n");
}
```

سطر التتبع مطابق في الأماكن الثلاثة، ويتبع الاستدعاء دائمًا، وهو بوضوح جزء من وصف شحنة. ولديه أيضًا علة كامنة: لا يتتبع إلا الطرد الأول. أصلح ذلك في ثلاثة أماكن وستفوّت واحدًا. انقله إلى الداخل أولًا، ثم أصلحه مرة.

**الخطوة 1: أزح.** التعليمات متجاورة أصلًا مع الاستدعاء في كل مستدعٍ. وفي `packingSlip`، يأتي سطر `header` قبل الاستدعاء ولا يتفاعل معه، فلا حاجة للإزاحة.

**الخطوة 2: استخرج الاستدعاء زائد التعليمات في مستدعٍ واحد.** في `shipmentStatusPage`:

```typescript
export function shipmentStatusPage(shipment: Shipment): string {
  return zzNewRenderShipment(shipment).join("\n");
}

function zzNewRenderShipment(shipment: Shipment): string[] {
  const lines = renderShipment(shipment);
  lines.push(`Track it: ${shipment.trackingBaseUrl}${encodeURIComponent(shipment.parcels[0]?.trackingNumber ?? "")}`);
  return lines;
}
```

**الخطوة 3: حوّل المستدعين الآخرين.** واختبر بعد كل واحد.

```typescript
export function shipmentEmailBody(customerName: string, shipment: Shipment): string {
  return [
    `Hi ${customerName}, your order is on its way.`,
    "",
    ...zzNewRenderShipment(shipment),
    "",
    "Thanks for shopping with us.",
  ].join("\n");
}

export function packingSlip(shipment: Shipment, warehouse: string): string {
  return [`Packed at ${warehouse}`, ...zzNewRenderShipment(shipment)].join("\n");
}
```

**الخطوة 4: ضمّن الأصلية في الدالة الجديدة، ثم أعد التسمية.** لا شيء يستدعي `renderShipment` القديمة مباشرة بعد الآن، فينتقل جسمها إلى الدالة الجديدة، وتأخذ الدالة الجديدة الاسم القديم.

```typescript
export function renderShipment(shipment: Shipment): string[] {
  const firstParcel = shipment.parcels[0];
  return [
    `Shipment ${shipment.id} via ${shipment.carrierName}`,
    `Shipped ${shipment.shippedAt.toISOString().slice(0, 10)}`,
    ...shipment.parcels.map((parcel) => `  Parcel ${parcel.trackingNumber} (${(parcel.weightGrams / 1000).toFixed(1)} kg)`),
    `Track it: ${shipment.trackingBaseUrl}${encodeURIComponent(firstParcel?.trackingNumber ?? "")}`,
  ];
}
```

ينتج كل مستدعٍ الآن النص نفسه بالضبط كما كان. وما زالت الاختبارات تنجح، وهذا هو الإيداع.

**الخطوة 5، تغيير منفصل: أصلح العلة مرة.** مع سطر التتبع في مكان واحد، إعطاء كل طرد رابطه الخاص تعديل واحد قابل للمراجعة.

```typescript
export function renderShipment(shipment: Shipment): string[] {
  const trackingUrl = (parcel: Parcel) => `${shipment.trackingBaseUrl}${encodeURIComponent(parcel.trackingNumber)}`;
  return [
    `Shipment ${shipment.id} via ${shipment.carrierName}`,
    `Shipped ${shipment.shippedAt.toISOString().slice(0, 10)}`,
    ...shipment.parcels.map(
      (parcel) => `  Parcel ${parcel.trackingNumber} (${(parcel.weightGrams / 1000).toFixed(1)} kg): ${trackingUrl(parcel)}`,
    ),
  ];
}

const shipment: Shipment = {
  id: "SHP-30051",
  carrierName: "Northwind Freight",
  trackingBaseUrl: "https://track.example.com/?n=",
  shippedAt: new Date("2026-09-02T15:40:00Z"),
  parcels: [
    { trackingNumber: "NW1029384", weightGrams: 2_300 },
    { trackingNumber: "NW1029385", weightGrams: 850 },
  ],
};
console.log(packingSlip(shipment, "Reno DC"));
```

إبقاء عملية إعادة الهيكلة والإصلاح في إيداعين منفصلين يهم. الإيداع الأول حافظ للسلوك بشكل قابل للإثبات: لم تتغير الاختبارات. والثاني يغيّر السلوك عن قصد، وتغييرات الاختبارات فيه توثّق بالضبط ما تغيّر.

## متى تستخدمه

- **حين تصاحب التعليمات نفسها كل استدعاء لدالة.** اطوها إلى الداخل حتى تعيش في مكان واحد.
- **حين يجب على المستدعين تذكر خطوة إضافية لاستخدام دالة بشكل صحيح.** نقل الخطوة إلى الداخل يجعل الاستخدام الصحيح الاستخدام الوحيد.
- **حين يظل تغيير في التعليمات المشتركة يلمس عدة ملفات.** وحّدها قبل التغيير التالي.
- **حين توشك على إصلاح علة في كود مكرر.** انقل النسخ إلى مكان واحد أولًا، ثم أصلحها مرة.
- **حين يصف اسم الدالة أصلًا السلوك الأكبر.** تُكمل التعليمات المنقولة ما وعد به الاسم.

## متى لا تستخدمه

- **حين لا يشغّل التعليمات إلا بعض المستدعين.** نقلها إلى الداخل يجبر الآخرين على الالتفاف حولها، عادةً بعلم. أبقها خارجًا، أو أنشئ دالة ثانية تجمع الاستدعاء والتعليمات للمستدعين الذين يريدون كليهما.
- **حين تتشابه التعليمات لكنها تعني أشياء مختلفة.** التشابه النصي ليس تكرارًا. وإن كان من المعقول أن يتباعد مستدعيان لاحقًا، فاتركهما منفصلين.
- **حين تنتمي التعليمات إلى مستوى تجريد مختلف.** لا ينبغي أن تبدأ دالة تنسيق منخفضة المستوى بكتابة سجلات تدقيق لأن كل مستدعٍ حالي يصادف أنه يسجّل بعدها. استخرج دالة أعلى مستوى تفعل الاثنين بدلًا من ذلك.
- **حين تكون الدالة الهدف أداة مشتركة مستقرة.** نقل تعليمات خاصة بالتطبيق إلى دالة مكتبة واسعة الاستخدام يقرن كل مستخدم آخر لتلك المكتبة باهتمامك.
- **حين يكون للتعليمات آثار جانبية يهم توقيتها للمستدعين.** إن اعتمد مستدعٍ، مثلًا، على كتابة سطر السجل بعد إيداع معاملته، فنقل السطر إلى الدالة يغيّر ذلك الترتيب.

## إعادة الهيكلة العكسية

[نقل التعليمات إلى المستدعين](../نقل-التعليمات-إلى-المستدعين/) العكس الدقيق. استخدمه حين يبدأ مستدعو دالة باحتياج تنويعات مختلفة لبعض التعليمات داخلها. وكثيرًا ما يتناوب الاثنان على مدى حياة قاعدة كود: ينتقل السلوك إلى دالة حين يصبح مشتركًا، ويعود إلى الخارج حين يتوقف عن كونه مشتركًا.

## أنماط ذات صلة

- [نقل التعليمات إلى المستدعين](../نقل-التعليمات-إلى-المستدعين/): العكس، لحين يبدأ السلوك المشترك بالتنوع بين المستدعين.
- [استخراج دالة](../استخراج-دالة/): ينشئ دالة جديدة حول قطعة؛ وتستخدمه عملية إعادة الهيكلة هذه خطوةً وسيطة.
- [تضمين دالة](../تضمين-دالة/): يطوي الدالة الأصلية في الجديدة أثناء الخطوات.
- [إزاحة التعليمات](../إزاحة-التعليمات/): يجلب التعليمات المكررة بجانب الاستدعاء قبل نقلها.
- [تغيير تصريح الدالة](../تغيير-تصريح-الدالة/): يعيد للدالة المدمجة اسمها الأصلي، أو اسمًا أفضل.
- [الشيفرة المكررة](../الشيفرة-المكررة/): الرائحة التي تزيلها عملية إعادة الهيكلة هذه حين يقع التكرار حول استدعاء.
- [استبدال الشيفرة المضمّنة باستدعاء دالة](../استبدال-الشيفرة-المضمّنة-باستدعاء-دالة/): يعالج تكرار جسم دالة في مكان آخر، بدلًا من التكرار حول استدعاءاتها.
- [جراحة البندقية](../جراحة-البندقية/): كود مواضع الاستدعاء المكرر أحد أسباب التعديلات التي تلمس ملفات كثيرة.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يظهر نقل التعليمات إلى الدالة وعكسه في فصل نقل الميزات. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Move Statements into Function»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/moveStatementsIntoFunction.html>
- Martin Fowler، «Changes for the 2nd Edition of Refactoring»، martinfowler.com. يسرد عمليات إعادة الهيكلة الجديدة في الطبعة الثانية. <https://martinfowler.com/articles/refactoring-2nd-changes.html>
- Andrew Hunt وDavid Thomas، *The Pragmatic Programmer: Your Journey to Mastery*، طبعة الذكرى العشرين، Addison-Wesley، 2019. مبدأ DRY، الذي تطبقه عملية إعادة الهيكلة هذه على الكود حول استدعاء.
- Kent Beck، *Implementation Patterns*، Addison-Wesley، 2007. يناقش إبقاء المنطق والبيانات التي يعمل عليها معًا، وكلفة الكود المكرر.
- Michael C. Feathers، *Working Effectively with Legacy Code*، Prentice Hall، 2004. تقنيات لوضع مواضع الاستدعاء تحت الاختبار قبل توحيدها.
- Wikipedia، «Don't repeat yourself». <https://en.wikipedia.org/wiki/Don%27t_repeat_yourself>
