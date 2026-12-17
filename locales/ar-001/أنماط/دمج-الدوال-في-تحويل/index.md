---
title: دمج الدوال في تحويل
slug: دمج-الدوال-في-تحويل
category: refactorings
kind: refactoring
summary: اجمع الحسابات التي تشتق قيمًا من سجل في دالة واحدة تأخذ السجل وتعيد نسخة مُثراة بكل الحقول المشتقة.
aliases:
  - دمج الدوال في تحويل
  - Combine Functions into Transform
tags:
  - refactoring
  - functions
  - data-transformation
  - immutability
related:
  - دمج-الدوال-في-صنف
  - تقسيم-المرحلة
  - استخراج-دالة
  - استبدال-المتغير-المشتق-باستعلام
  - الدالة-النقية
  - مُثري-المحتوى
  - الشيفرة-المكررة
---
# دمج الدوال في تحويل

## ملخص

يأخذ دمج الدوال في تحويل الحسابات المبعثرة التي تشتق قيمًا من سجل (سعر عرض، أو حالة توفر، أو مبلغ ضريبة) ويجمعها في دالة واحدة، هي التحويل. يستقبل التحويل السجل المصدر ويعيد سجلًا جديدًا: نسخة من الأصل زائد كل حقل مشتق. ويقرأ العملاء الحقول المحسوبة مسبقًا بدلًا من أن يعيد كلٌّ منهم حسابها. وهو التوأم الموجه بالبيانات لـ[دمج الدوال في صنف](../دمج-الدوال-في-صنف/)، وقدّمهما Martin Fowler كليهما في الطبعة الثانية من *Refactoring*.

## الدافع

كثيرًا ما تأخذ البرمجيات بيانات، وتحسب منها أشياء، وتدفع النتائج إلى قوالب، أو استجابات واجهات برمجة، أو تقارير، أو أنظمة أخرى. وتميل الاشتقاقات إلى الظهور حيثما احتيج إليها أول مرة. تحسب صفحة المنتج سعر التخفيض، وتحسبه نتائج البحث مجددًا، ويحسبه التصدير الليلي إلى موقع مقارنة تسوق مرة ثالثة بفرق تقريب لم يلاحظه أحد بعد.

نقطة Fowler أن من المفيد أن تكون كل هذه الاشتقاقات في مكان واحد، حتى تستطيع إيجادها، وتحديثها باتساق، وتجنب [الشيفرة المكررة](../الشيفرة-المكررة/). ويعطي طريقتين للوصول إلى هناك. إحداهما تغليف البيانات في صنف وجعل الاشتقاقات طرقًا. والأخرى تحويل: دالة واحدة تحسب كل قيمة مشتقة دفعة واحدة وتُلحق النتائج بنسخة من البيانات.

لماذا تختار تحويلًا على صنف؟ يبقي التحويل البيانات بيانات بسيطة. وهذا يهم حين:

- تتدفق البيانات إلى مستهلكين يتوقعون كائنات بسيطة: قوالب العرض، و`JSON.stringify`، والتسجيل، وطوابير الرسائل، وواجهة أمامية تستقبلها عبر HTTP.
- تفضّل قاعدة الكود أصلًا [الدالة النقية](../الدالة-النقية/) والسجلات [غير القابلة للتغيير](https://en.wikipedia.org/wiki/Immutable_object) على الكائنات ذات السلوك.
- تريد حساب كل شيء مرة واحدة، عند نقطة معروفة في التدفق، بدلًا من الحساب الكسول عند كل وصول.

السؤال الحاسم، بحسب Fowler، هل تُحدَّث بيانات المصدر. التحويل يأخذ لقطة. فإن غيّر كود ما لاحقًا سعر السجل الأصلي، تظل النسخة المُثراة تحمل سعر التخفيض القديم، ويصبح لديك مصدرا حقيقة يختلفان. وحين تتغير البيانات بعد وصولها، استخدم صنفًا بدلًا من ذلك، لأن الصنف يحسب القيم المشتقة من الحالة الحالية.

وعملية إعادة الهيكلة هذه قريبة أيضًا من [تقسيم المرحلة](../تقسيم-المرحلة/). التحويل الذي ينتج بنية بيانات جديدة، مصممة خصيصًا للمرحلة التالية من المعالجة، هو الحد بين مرحلتين. وتقسيم المرحلة الحركة البنيوية الأكبر؛ ودمج الدوال في تحويل كثيرًا ما يكون كيف تبدأ مرحلته الأولى.

ولا تخلط بينه وبين نمط المراسلة [مُثري المحتوى](../مُثري-المحتوى/). يضيف مُثري المحتوى بيانات مجلوبة من مصدر خارجي (البحث عن عنوان عميل بمعرّفه) إلى رسالة في الطريق. أما التحويل في عملية إعادة الهيكلة هذه فلا يشتق قيمًا إلا مما يحمله السجل أصلًا.

## الخطوات

1. **أنشئ دالة تحويل تأخذ السجل وتعيد نسخة منه.** استخدم نسخًا عميقًا (للبيانات البسيطة، يعمل [`structuredClone`](https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone) جيدًا) حتى لا يتسرب شيء تضيفه إلى الأصل. واكتب اختبارًا يتحقق من أن التحويل لا يعدّل مدخله.
2. **اختر حسابًا مشتقًا واحدًا وانقل منطقه إلى التحويل حقلًا جديدًا على النتيجة.** إن كان الحساب طويلًا، فطبّق أولًا [استخراج دالة](../استخراج-دالة/) واجعل التحويل يستدعي الدالة المستخرجة.
3. **غيّر كود العميل ليقرأ الحقل الجديد** بدلًا من حساب القيمة بنفسه.
4. **شغّل الاختبارات.**
5. **كرر لكل حساب متبقٍ.** واحذف كل مساعد قديم حين يتحول آخر مستدعٍ له إلى الحقل.

سمِّ التحويل باسم ما يفعله. عرف Fowler `enrichX` حين يكون المخرج النوع نفسه من السجل بمعلومات أكثر، و`transformX` حين يكون المخرج شيئًا مختلفًا.

في TypeScript، أعطِ التحويل نوع إرجاع متمايزًا. نوع السجل المُثرى (`ListedProduct`) يختلف عن الخام (`ProductRecord`)، فيخبر المترجم كل دالة هل سُلّمت بيانات خامًا أم مُثراة. وهذا التمييز الواحد في النوع يمنع معظم العلل التي يقرأ فيها كود حقلًا مشتقًا لم يُحسب أبدًا.

## مثال

يحمّل متجر إلكتروني المنتجات من خدمة المخزون. وثلاث ميزات تحتاج قيمًا مشتقة من تلك السجلات.

```typescript
export interface ProductRecord {
  sku: string;
  name: string;
  listPriceCents: number;
  salePriceCents?: number;
  stockOnHand: number;
  reservedUnits: number;
}

// product-page.ts
export function renderPrice(p: ProductRecord): string {
  const price = p.salePriceCents !== undefined && p.salePriceCents < p.listPriceCents ? p.salePriceCents : p.listPriceCents;
  return `$${(price / 100).toFixed(2)}`;
}

// search-results.ts
export function availabilityBadge(p: ProductRecord): string {
  const available = p.stockOnHand - p.reservedUnits;
  if (available <= 0) return "Sold out";
  return available < 5 ? "Only a few left" : "In stock";
}

// feed-export.ts
export function feedRow(p: ProductRecord): string {
  const price = p.salePriceCents ?? p.listPriceCents; // differs from the product page
  const inStock = p.stockOnHand > 0; // ignores reservations
  return [p.sku, p.name, (price / 100).toFixed(2), inStock ? "in stock" : "out of stock"].join("\t");
}
```

يختلف التصدير مع صفحة المنتج بطريقتين: يثق بسعر التخفيض حتى حين يكون أعلى من سعر القائمة، ويتجاهل الوحدات المحجوزة. فيرى العملاء «متوفر» على موقع المقارنة و«نفد» في المتجر.

**الخطوة 1: أنشئ التحويل.** يبدأ نسخة عميقة بنوع خاص به.

```typescript
export type Availability = "in-stock" | "low-stock" | "sold-out";

export interface ListedProduct extends Readonly<ProductRecord> {
  readonly effectivePriceCents: number;
  readonly discountPercent: number;
  readonly availableUnits: number;
  readonly availability: Availability;
}

export function enrichProduct(record: ProductRecord): ProductRecord {
  return structuredClone(record);
}
```

**الخطوات من 2 إلى 5: انقل كل اشتقاق إلى الداخل.** السعر أولًا، ثم التوفر، محوّلًا العملاء مع ظهور كل حقل. التحويل المكتمل:

```typescript
const LOW_STOCK_THRESHOLD = 5;

export function enrichProduct(record: ProductRecord): ListedProduct {
  const result = structuredClone(record);
  const effectivePriceCents = effectivePrice(result);
  const availableUnits = Math.max(result.stockOnHand - result.reservedUnits, 0);

  return {
    ...result,
    effectivePriceCents,
    discountPercent: Math.round((1 - effectivePriceCents / result.listPriceCents) * 100),
    availableUnits,
    availability: availableUnits === 0 ? "sold-out" : availableUnits < LOW_STOCK_THRESHOLD ? "low-stock" : "in-stock",
  };
}

function effectivePrice(p: ProductRecord): number {
  return p.salePriceCents !== undefined && p.salePriceCents < p.listPriceCents ? p.salePriceCents : p.listPriceCents;
}
```

يأخذ العملاء الآن `ListedProduct` ويصبحون للعرض فقط:

```typescript
const formatMoney = (cents: number): string => `$${(cents / 100).toFixed(2)}`;

const BADGE: Record<Availability, string> = {
  "in-stock": "In stock",
  "low-stock": "Only a few left",
  "sold-out": "Sold out",
};

export const renderPrice = (p: ListedProduct): string =>
  p.discountPercent > 0 ? `${formatMoney(p.effectivePriceCents)} (${p.discountPercent}% off)` : formatMoney(p.effectivePriceCents);

export const availabilityBadge = (p: ListedProduct): string => BADGE[p.availability];

export const feedRow = (p: ListedProduct): string =>
  [p.sku, p.name, formatMoney(p.effectivePriceCents), p.availability === "sold-out" ? "out of stock" : "in stock"].join("\t");

// At the boundary: enrich once, then hand plain data to every consumer.
const listed = (await inventory.fetchProducts()).map(enrichProduct);
response.json(listed.filter((p) => p.availability !== "sold-out"));
```

(`inventory` و`response` يمثلان عميل المخزون وإطار HTTP لديك.) يتفق التصدير وصفحة المنتج الآن بحكم البناء. وتتسلسل المنتجات المُثراة مباشرة إلى JSON للواجهة الأمامية، وهذا كان سبب تفضيل تحويل هنا: هذه السجلات لقطات للقراءة فقط للعرض، ولا أحد يغيّر مستويات المخزون عبرها.

اختبار التحويل قصير ولا يحتاج كائنات وهمية:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

test("enrichProduct derives fields without mutating its input", () => {
  const record: ProductRecord = { sku: "MUG-01", name: "Mug", listPriceCents: 2_000, salePriceCents: 1_500, stockOnHand: 6, reservedUnits: 3 };
  const before = structuredClone(record);
  const listed = enrichProduct(record);

  assert.equal(listed.effectivePriceCents, 1_500);
  assert.equal(listed.discountPercent, 25);
  assert.equal(listed.availability, "low-stock");
  assert.deepEqual(record, before);
});
```

## متى تستخدمه

- **حين تشتق عدة وحدات القيم نفسها من سجل المدخلات نفسه**، وتريد تعريفًا واحدًا متسقًا.
- **حين تكون البيانات للقراءة فقط بعد وصولها.** السجلات المستوردة، واستجابات واجهات البرمجة، ونتائج الاستعلامات، والأحداث نموذجية: تُنتج مرة وتُستهلك مرات كثيرة.
- **حين يذهب المخرج إلى مستهلكين يريدون بيانات بسيطة**: قوالب، أو مسلسلات، أو خدمات أخرى، أو واجهة أمامية.
- **حين تفضّل قاعدة الكود الأسلوب الوظيفي.** التحويل دالة نقية من نوع سجل إلى آخر، سهلة الاختبار، والتركيب، والتشغيل في خط أنابيب.
- **حين تحضّر لـ[تقسيم المرحلة](../تقسيم-المرحلة/).** إثراء المدخل إلى بنية وسيطة كثيرًا ما يكون النصف الأول من فصل الحساب عن العرض.

## متى لا تستخدمه

- **حين تُعدَّل بيانات المصدر بعد الإثراء.** تصبح الحقول المشتقة متقادمة وخاطئة بصمت. استخدم [دمج الدوال في صنف](../دمج-الدوال-في-صنف/)، أو أعد الحساب عند الطلب بـ[استبدال المتغير المشتق باستعلام](../استبدال-المتغير-المشتق-باستعلام/).
- **حين تكون القيم المشتقة مكلفة ولا يحتاج معظم المستهلكين إلا واحدة منها.** التحويل يحسب كل شيء مقدمًا. وإن تطلب حقل واحد حسابًا مكلفًا لا تستخدمه إلا شاشة واحدة، فاحسب ذلك الحقل كسولًا بدلًا من ذلك.
- **حين يحتاج الاشتقاق بيانات خارجية.** البحث عن أسعار الصرف أو فئات العملاء يحوّل تحويلًا نقيًا إلى واحد بإدخال وإخراج وأنماط فشل. أبقِ البحث منفصلًا (خطوة [مُثري المحتوى](../مُثري-المحتوى/)، أو معاملًا للتحويل) حتى يبقى التحويل نقيًا.
- **حين سينمو التحويل إلى مكب.** خمسون حقلًا مشتقًا لاثني عشر مستهلكًا، معظمهم يستخدم اثنين، علامة على أنك تحتاج عدة تحويلات أصغر محددة الغرض أو نموذجًا مختلفًا.
- **حين لا تستطيع منع تعديل المصدر.** في كود تُعدَّل فيه السجلات في مكانها روتينيًا، تكون لقطة القيم المشتقة فخًا. أصلح قصة التعديل أولًا، ربما بـ[تغليف السجل](../تغليف-السجل/).

## أنماط ذات صلة

- [دمج الدوال في صنف](../دمج-الدوال-في-صنف/): البديل للرائحة نفسها؛ فضّل الصنف حين تتغير البيانات بعد إنشائها.
- [تقسيم المرحلة](../تقسيم-المرحلة/): التحويل الذي ينتج بنية وسيطة جديدة كثيرًا ما يكون الخط بين مرحلتين.
- [استخراج دالة](../استخراج-دالة/): يُستخدم لسحب حساب طويل قبل أن يستدعيه التحويل.
- [استبدال المتغير المشتق باستعلام](../استبدال-المتغير-المشتق-باستعلام/): المقايضة المعاكسة، حساب قيمة عند الطلب بدلًا من تخزينها؛ الجأ إليه إن ظلت الحقول المشتقة المخزنة تتقادم.
- [الدالة النقية](../الدالة-النقية/): التحويل حسن التكوين دالة نقية، وهذا ما يجعله سهل الاختبار وإعادة الاستخدام.
- [مُثري المحتوى](../مُثري-المحتوى/): نمط تكامل يضيف بيانات من مصادر خارجية إلى رسالة، بخلاف اشتقاقها من السجل نفسه.
- [الشيفرة المكررة](../الشيفرة-المكررة/): الرائحة التي تزيلها عملية إعادة الهيكلة هذه أكثر من غيرها.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يقدم الفصل 6 دمج الدوال في تحويل ويناقش متى تفضّله على صنف. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Combine Functions into Transform»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/combineFunctionsIntoTransform.html>
- Martin Fowler، «Combine Functions into Class»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/combineFunctionsIntoClass.html>
- Martin Fowler، «Collection Pipeline»، martinfowler.com، 2015. خطوط أنابيب التحويلات على البيانات البسيطة، الأسلوب الذي تنسجم معه عملية إعادة الهيكلة هذه. <https://martinfowler.com/articles/collection-pipeline/>
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns*، Addison-Wesley، 2003. نمط Content Enricher، للمقارنة.
- توثيق Redux، «Deriving Data with Selectors». تناول من جهة الواجهة الأمامية لحساب القيم المشتقة من حالة بسيطة. <https://redux.js.org/usage/deriving-data-selectors>
- MDN Web Docs، «structuredClone()». <https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone>
