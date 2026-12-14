---
title: استبدال الحلقة بخط أنابيب
slug: استبدال-الحلقة-بخط-أنابيب
category: refactorings
kind: refactoring
summary: أعد كتابة حلقة ترشّح مجموعة وتحوّلها وتراكمها سلسلةً من عمليات المجموعات مثل filter وmap وreduce.
aliases:
  - استبدال الحلقة بخط أنابيب
  - استبدال الحلقة بخط أنابيب مجموعات
  - Replace Loop with Pipeline
  - Replace Loop with Collection Pipeline
tags:
  - refactoring
  - loops
  - functional-programming
  - collections
related:
  - تقسيم-الحلقة
  - الحلقات
  - الدالة-عالية-الرتبة
  - الدالة-النقية
  - استخراج-دالة
  - التقييم-الكسول
  - الأنابيب-والمرشحات
  - البيانات-القابلة-للتغيير
---
# استبدال الحلقة بخط أنابيب

## ملخص

يحوّل استبدال الحلقة بخط أنابيب حلقة أمرية على مجموعة إلى سلسلة عمليات، تأخذ كلٌّ منها مجموعة وتعيد مجموعة جديدة: `filter` لإسقاط العناصر، و`map` لتحويلها، و`flatMap` لتوسيعها، و`reduce` لطيّها في قيمة واحدة. ويسمي Martin Fowler مثل هذه السلسلة خط أنابيب مجموعات. ويُقرأ خط الأنابيب من الأعلى إلى الأسفل وصفًا لما يحدث للبيانات، بدلًا من وصف كيف يمشي فهرس عبرها. وفي TypeScript، تجعل دوال المصفوفات و[الدوال عالية الرتبة](https://en.wikipedia.org/wiki/Higher-order_function) المدمجة في اللغة عملية إعادة الهيكلة هذه رخيصة ومألوفة.

## الدافع

الحلقات أقدم طريقة لمعالجة المجموعات، وهي مرنة: أي شيء يمكن أن يحدث داخل الجسم. وتلك المرونة هي المشكلة. لفهم حلقة، تقرأ الجسم كله، وتتتبع كل متغير يلمسه، وتستنتج أي `continue` يتخطى أي العناصر. تقول الحلقة كيف؛ وعليك إعادة بناء ماذا.

يضع خط الأنابيب «ماذا» على السطح. قارن «لكل طلب، تخطَّه إن كان ملغى، تخطَّه إن كان تحت العتبة، وإلا فادفع معرّف عميله إلى قائمة» مع `orders.filter(isActive).filter(isLarge).map(o => o.customerId)`. لكل مرحلة مهمة واحدة، ويقول اسمها ما تلك المهمة، وتتدفق البيانات في اتجاه واحد. وتسرد الطبعة الثانية لـFowler [الحلقات](../الحلقات/) رائحة كود لهذا السبب: في لغة بدوال من الدرجة الأولى، كثيرًا ما تكون الحلقة البسيطة فرصة ضائعة لقول ما تعنيه.

هناك فوائد عملية تتجاوز القراءة:

- **متغيرات قابلة للتغيير أقل.** تحتاج الحلقة عادةً مراكمًا مصرّحًا به بـ`let` أو مصفوفة تدفع إليها. وينتج خط الأنابيب نتيجته تعبيرًا، فيمكن أن تكون النتيجة `const`. وهذا يزيل مصدرًا للعلل الموصوفة تحت [البيانات القابلة للتغيير](../البيانات-القابلة-للتغيير/).
- **مراحل قابلة للتركيب.** كل مسند أو تحويل دالة صغيرة يمكنك تسميتها، واختبارها، وإعادة استخدامها. يمكن أن تستخدم مهمة إعادة الطلب ولوحة المعلومات كلتاهما `isLowOnStock`.
- **تغيير أسهل.** إضافة مرحلة، مثل «استبعد أيضًا العناصر المتوقفة»، إدراج سطر واحد بدلًا من `if` أخرى مدفونة في الجسم.
- **استنتاج الأنواع.** تتبع TypeScript نوع العنصر عبر كل مرحلة، ومسندات حراسة الأنواع الممررة إلى `filter` تضيّق نوع العنصر للمراحل التي تليها.

استكشف Fowler هذا في مقاله عام 2015 «Refactoring with Loops and Collection Pipelines» قبل أن يصبح عملية إعادة هيكلة مسماة في الطبعة الثانية من *Refactoring*. والفكرة أقدم من كليهما: [خطوط أنابيب](https://en.wikipedia.org/wiki/Pipeline_(software)) صدفة Unix، وبروتوكول المجموعات في Smalltalk، ودوال التسلسلات في Lisp كلها تعبّر عن الحساب سلسلة تحويلات على تدفق قيم.

لا تخلط هذا بـ[الأنابيب والمرشحات](../الأنابيب-والمرشحات/)، وهو نمط معماري لربط مكونات معالجة مستقلة، كثيرًا عبر العمليات، بطوابير أو تدفقات بينها. ويعمل استبدال الحلقة بخط أنابيب داخل دالة واحدة على مجموعة في الذاكرة.

## الخطوات

1. **تأكد من أن الحلقة تؤدي شيئًا واحدًا.** إن كانت تراكم عدة نتائج، فطبّق [تقسيم الحلقة](../تقسيم-الحلقة/) أولًا. خط الأنابيب يعبّر عن حساب واحد.
2. **أنشئ متغيرًا لمدخل خط الأنابيب.** عادةً هذا المجموعة التي تمر عليها الحلقة. وإن مرت الحلقة على شيء آخر، مثل نطاق فهارس أو أسطر نص، فابدأ من تعبير ينتج مصفوفة (`text.split("\n")`، `Array.from({ length: n }, (_, i) => i)`).
3. **انقل كل جزء من جسم الحلقة إلى مرحلة في خط الأنابيب، بدءًا من الأعلى.** يصبح الحارس مع `continue` `filter` بالشرط المعكوس. ويصبح حساب قيمة جديدة `map`. وتصبح الحلقة المتداخلة التي تنتج عدة قيم لكل عنصر `flatMap`. وشغّل الاختبارات بعد كل مرحلة.
4. **استبدل المراكمة.** يختفي `result.push(x)` حالما ينتج `map` القيم. ويصبح المجموع الجاري `reduce`، أو عملية مخصصة مثل `some`، أو `every`، أو `find`، أو `length` حين تناسب إحداها.
5. **أسند خط الأنابيب إلى متغير النتيجة واحذف الحلقة.** اجعل النتيجة `const`.
6. **استخرج المراحل غير الواضحة وسمّها.** ينبغي أن تصبح الدالة المجهولة الأطول من سطر أو اثنين دالة مسماة. وشغّل الاختبارات.

## مثال

تبني خدمة مستودع قائمة إعادة طلب: وحدات SKU (وحدات حفظ المخزون) في مستودع معين انخفضت تحت نقطة إعادة طلبها، متجاهلة المنتجات المتوقفة، مع الكمية المطلوبة، مرتبة حسب الإلحاح. إليك نسخة الحلقة:

```typescript
interface StockRecord {
  sku: string;
  warehouseId: string;
  onHand: number;
  reorderPoint: number;
  targetLevel: number;
  discontinued: boolean;
  supplierIds: string[];
}

interface ReorderLine {
  sku: string;
  quantity: number;
  coverage: number; // fraction of the reorder point still on hand
  supplierId: string;
}

export function buildReorderList(stock: readonly StockRecord[], warehouseId: string): ReorderLine[] {
  const result: ReorderLine[] = [];
  for (let i = 0; i < stock.length; i++) {
    const record = stock[i];
    if (record.warehouseId !== warehouseId) continue;
    if (record.discontinued) continue;
    if (record.onHand >= record.reorderPoint) continue;
    if (record.supplierIds.length === 0) continue;
    result.push({
      sku: record.sku,
      quantity: record.targetLevel - record.onHand,
      coverage: record.onHand / record.reorderPoint,
      supplierId: record.supplierIds[0],
    });
  }
  result.sort((a, b) => a.coverage - b.coverage);
  return result;
}
```

مع تفعيل `noUncheckedIndexedAccess` في `tsconfig.json`، سيكون لـ`stock[i]` و`record.supplierIds[0]` أيضًا النوع `... | undefined`، وهذا سبب صغير آخر لتفضيل التكرار على الفهرسة.

تؤدي الحلقة شيئًا واحدًا، فلا شيء للتقسيم. حوّلها مرحلة مرحلة.

**الخطوة 1: ابدأ خط الأنابيب وحوّل الحارس الأول.** يصبح `continue` حين يختلف المستودع `filter` حين يطابق.

```typescript
const candidates = stock.filter((r) => r.warehouseId === warehouseId);
for (const record of candidates) {
  // remaining guards and push unchanged
}
```

**الخطوة 2: حوّل الحراس الباقين.** يصبح كل `continue` `filter` آخر. وشغّل الاختبارات بعد كل واحد.

**الخطوة 3: استبدل `push` بـ`map`، والفرز.** المصفوفة التي ينتجها `map` جديدة، ففرزها لا يؤثر على بيانات المستدعي. ومع إعداد `lib` بـES2023، تجعل `toSorted` ذلك صريحًا.

بعد تسمية المسندات التي تحمل قواعد المجال، تكون النتيجة:

```typescript
const isAt = (warehouseId: string) => (r: StockRecord) => r.warehouseId === warehouseId;
const isActive = (r: StockRecord) => !r.discontinued;
const isBelowReorderPoint = (r: StockRecord) => r.onHand < r.reorderPoint;

type SourcedStock = StockRecord & { supplierIds: [string, ...string[]] };
const hasSupplier = (r: StockRecord): r is SourcedStock => r.supplierIds.length > 0;

const toReorderLine = (r: SourcedStock): ReorderLine => ({
  sku: r.sku,
  quantity: r.targetLevel - r.onHand,
  coverage: r.onHand / r.reorderPoint,
  supplierId: r.supplierIds[0],
});

export function buildReorderList(stock: readonly StockRecord[], warehouseId: string): ReorderLine[] {
  return stock
    .filter(isAt(warehouseId))
    .filter(isActive)
    .filter(isBelowReorderPoint)
    .filter(hasSupplier)
    .map(toReorderLine)
    .toSorted((a, b) => a.coverage - b.coverage);
}

// Usage
const lines = buildReorderList(
  [
    { sku: "TEA-07", warehouseId: "BER-1", onHand: 4, reorderPoint: 20, targetLevel: 60, discontinued: false, supplierIds: ["SUP-3"] },
    { sku: "MUG-02", warehouseId: "BER-1", onHand: 15, reorderPoint: 25, targetLevel: 80, discontinued: false, supplierIds: ["SUP-1"] },
    { sku: "OLD-99", warehouseId: "BER-1", onHand: 0, reorderPoint: 10, targetLevel: 10, discontinued: true, supplierIds: ["SUP-1"] },
  ],
  "BER-1",
);
console.log(lines.map((l) => `${l.sku}: ${l.quantity}`)); // ["TEA-07: 56", "MUG-02: 65"]
```

يذكر جسم الدالة الآن قاعدة العمل بالترتيب الذي سيشرحها به شخص. وتستحق تفصيلتان الإشارة. `hasSupplier` حارس نوع، فبعد تلك المرحلة تعرف TypeScript أن لكل سجل موردًا واحدًا على الأقل، وتستطيع `toReorderLine` قراءة `supplierIds[0]` بوصفه `string` حتى مع تفعيل `noUncheckedIndexedAccess`. وكل مسند [دالة نقية](../الدالة-النقية/)، فيمكن اختبار قاعدة «تحت نقطة إعادة الطلب» بكائن حرفي واحد.

كل واحد من استدعاءات `filter` الأربعة المنفصلة ينشئ مصفوفة وسيطة. ولبضعة آلاف من سجلات المخزون تلك الكلفة لا تُذكر. وإن عمل هذا على ملايين الصفوف في مسار ساخن، فيمكنك جمع المسندات في `filter` واحد، أو استخدام مساعدات المتكررات المعيارية في ECMAScript 2025 (`stock.values().filter(...).map(...)`)، التي تعالج العناصر بكسل واحدًا تلو الآخر دون مصفوفات وسيطة. قِس قبل أن تمد يدك إلى أيٍّ منهما.

## متى تستخدمه

- **حين ترشّح حلقة مجموعة أو تحوّلها أو تراكمها، والجسم في معظمه حراس ودفعات.** هذا الشكل الكلاسيكي، ويتحول تقريبًا سطرًا بسطر.
- **حين تُبنى نتيجة حلقة في مراكم قابل للتغيير.** تحويلها إلى تعبير يتيح أن تكون النتيجة `const` ويزيل صنفًا من علل الترتيب.
- **حين يظهر منطق الترشيح أو التحويل نفسه في عدة حلقات.** سمِّ المسند مرة واستخدمه في كل خط أنابيب.
- **حين يصعب تغيير حلقة لأن شروطًا جديدة تظل تتراكم في الجسم.** يجعل خط الأنابيب كل شرط مرحلة منفصلة قابلة للإدراج.
- **حين تريد أن يتدفق تضييق الأنواع عبر الحساب.** مسندات حراسة الأنواع في `filter` تضيّق نوع العنصر لكل مرحلة لاحقة.
- **بعد تقسيم الحلقة.** حالما تحسب كل حلقة قيمة واحدة، يصبح معظمها خطوط أنابيب من مرحلة أو اثنتين.

## متى لا تستخدمه

- **حين تحتاج الحلقة خروجًا مبكرًا مع حالة معقدة.** إيجاد أول عنصر يحقق شرطًا سهل (`find`، `some`). أما التوقف حين يتجاوز مجموع جارٍ عتبة، أو حين يتفاعل شرطان عبر التكرارات، فمربك خط أنابيب وكثيرًا أوضح حلقة.
- **حين يؤدي كل تكرار عملًا غير متزامن متتابعًا.** `for (const x of xs) await process(x)` تعمل واحدًا تلو الآخر. و`xs.map(async ...)` تبدأ كل شيء دفعة واحدة، و`forEach` مع استدعاء راجع غير متزامن لا تنتظر إطلاقًا. والحلقة الطريقة الصادقة للتعبير عن الانتظارات المتتابعة؛ وللتزامن المتحكم فيه استخدم مساعدًا مخصصًا، لا خط أنابيب مجردًا.
- **حين يكون `reduce` أصعب قراءة من الحلقة.** `reduce` بكائن مراكم معقد وعدة فروع داخل الاستدعاء الراجع حلقة متنكرة. أبقِ الحلقة، أو قسّم الحساب أكثر.
- **حين يُظهر التحليل أن المصفوفات الوسيطة مهمة.** في المسارات الضيقة على مصفوفات كبيرة جدًا، قد تكون حلقة واحدة أسرع بشكل مقيس وتخصص أقل. أبقِ الحلقة، وسمّها جيدًا، واترك تعليقًا يشير إلى القياس.
- **حين يوجد الجسم أساسًا من أجل الآثار الجانبية.** إرسال بريد لكل عميل حلقة، لا خط أنابيب. واستخدام `map` للآثار وتجاهل النتيجة يربك القراء. أبقِ التكرار ذا الآثار `for...of`، ويُفضّل بعد أن يكون خط أنابيب قد اختار العناصر التي يُتصرف بشأنها.
- **حين لا يقرأ فريقك خطوط الأنابيب بطلاقة.** نادرًا ما يكون هذا سببًا دائمًا، لأن دوال المصفوفات JavaScript معيارية، لكن سلسلة طويلة من المراحل الذكية الخالية من النقاط قد تفقد قراءً كانوا سيتابعون حلقة. فضّل المسندات المسماة على الدوال المجهولة الكثيفة المضمنة.

## إعادة الهيكلة العكسية

لا يسمّي Fowler عكسًا، مع أنك تستطيع دائمًا استبدال خط أنابيب بحلقة. افعل ذلك للأسباب المذكورة أعلاه: أداء مقيس، أو خروج مبكر معقد، أو عمل غير متزامن متتابع. وحين تفعل، أبقِ المسندات دوالَّ مسماة واستدعها من جسم الحلقة.

## أنماط ذات صلة

- [تقسيم الحلقة](../تقسيم-الحلقة/): الخطوة الأولى المعتادة، حتى تحسب كل حلقة نتيجة واحدة قبل أن تحوّلها.
- [الحلقات](../الحلقات/): رائحة الكود التي تعالجها عملية إعادة الهيكلة هذه.
- [الدالة عالية الرتبة](../الدالة-عالية-الرتبة/): ميزة اللغة التي تُبنى عليها مراحل خط الأنابيب.
- [الدالة النقية](../الدالة-النقية/): تعمل مراحل خط الأنابيب أفضل حين لا يكون للمسندات والتحويلات آثار جانبية.
- [استخراج دالة](../استخراج-دالة/): سمِّ المراحل غير البديهية حتى يُقرأ خط الأنابيب جملة.
- [التقييم الكسول](../التقييم-الكسول/): خطوط الأنابيب القائمة على المتكررات تعالج العناصر عند الطلب بدلًا من بناء مصفوفات وسيطة.
- [الأنابيب والمرشحات](../الأنابيب-والمرشحات/): النمط المعماري بالشكل نفسه على مستوى المكونات والعمليات.
- [البيانات القابلة للتغيير](../البيانات-القابلة-للتغيير/): تزيل خطوط الأنابيب المراكمات القابلة للتغيير التي تحتاجها الحلقات عادةً.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يصف الفصل 8، «Moving Features»، استبدال الحلقة بخط أنابيب. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Replace Loop with Pipeline»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/replaceLoopWithPipeline.html>
- Martin Fowler، «Collection Pipeline»، martinfowler.com، 2015. يعرّف خط أنابيب المجموعات ويستعرضه عبر اللغات. <https://martinfowler.com/articles/collection-pipeline/>
- Martin Fowler، «Refactoring with Loops and Collection Pipelines»، martinfowler.com، 2015. سلسلة تحويلات عملية من الحلقات إلى خطوط الأنابيب. <https://martinfowler.com/articles/refactoring-pipelines.html>
- MDN Web Docs، «Array». مرجع لـ`filter`، و`map`، و`flatMap`، و`reduce`، و`toSorted`، والدوال ذات الصلة. <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array>
- MDN Web Docs، «Iterator». مرجع لدوال مساعدات المتكررات التي تتيح خطوط أنابيب كسولة. <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Iterator>
- Harold Abelson وGerald Jay Sussman مع Julie Sussman، *Structure and Interpretation of Computer Programs*، الطبعة الثانية، MIT Press، 1996. يقدم القسم 2.2.3 التسلسلات بوصفها واجهات تقليدية، الفكرة وراء خطوط أنابيب المجموعات.
- Wikipedia، «Pipeline (software)». <https://en.wikipedia.org/wiki/Pipeline_(software)>
