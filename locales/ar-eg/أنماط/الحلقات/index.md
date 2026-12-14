---
title: الحلقات
slug: الحلقات
category: code-smells
kind: code-smell
summary: حلقة مكتوبة يدويًا تصفّي وتحوّل وتراكم في جسم واحد تخفي ما يحسبه الكود؛ وخط أنابيب المجموعات يقوله عادةً بوضوح أكبر.
aliases:
  - الحلقات
  - Loops
tags:
  - refactoring
  - collections
  - functional-programming
  - readability
related:
  - استبدال-الحلقة-بخط-أنابيب
  - تقسيم-الحلقة
  - الدالة-عالية-الرتبة
  - الطي
  - الدالة-الطويلة
  - البيانات-القابلة-للتغيير
  - المكرّر
  - استخراج-دالة
---
# الحلقات

## ملخص

رائحة الحلقات حلقة `for` أو `while` تؤدي عدة مهام معًا: تتخطى بعض العناصر، وتحسب شيئًا من الباقي، وتراكم النتائج في متغيرات مصرّح بها فوقها. تعمل الحلقة، لكن على القارئ محاكاتها في رأسه ليعرف ما تنتجه. وأضاف Martin Fowler هذه الرائحة إلى الطبعة الثانية من *Refactoring* (2018)، محتجًا بأنه حالما تملك لغة دوالًا من الدرجة الأولى، فإن [خط أنابيب المجموعات](https://martinfowler.com/articles/collection-pipeline/) من عمليات مثل filter وmap وreduce يعبّر عادةً عن النية نفسها بشكل أكثر مباشرة.

## الأعراض

- يحتوي جسم الحلقة على خليط من حراسات `continue`، وحسابات، وعبارات `push` أو `+=` إلى عدة متغيرات خارجية.
- تُصرَّح متغيرات التراكم (`let total = 0`، `const result = []`) قبل الحلقة ولا يكون لها معنى إلا بعد انتهاء الحلقة.
- تحسب الحلقة نتيجتين أو ثلاثًا غير مترابطة في مرور واحد «من أجل الكفاءة».
- يظهر حساب الفهارس (`items[i]`، `i < items.length`) حيث لا يُستخدم الفهرس نفسه لشيء سوى الوصول إلى العنصر.
- إزالة تكرار، أو تجميع، أو بحث مصنوع يدويًا (`indexOf(x) === -1`، وحلقات متداخلة لإيجاد تطابق) توفره المكتبة المعيارية أصلًا.
- تعليق فوق الحلقة يشرح ما تحسبه، لأن الكود لا يفعل.

لا شيء من هذه وحده يثبت مشكلة. وتكون الرائحة أقوى حين تكون الحلقة السبب الرئيسي لطول دالة، وحين لا تستطيع تسمية مخرج الحلقة دون قراءة كل سطر منها.

## لماذا يضر

**تُدفن النية في الآليات.** تخبرك الحلقة *كيف* تمشي في مجموعة، خطوة بخطوة. ويخبرك خط الأنابيب *ماذا* تريد: «العناصر المتوقفة مُزالة، والباقي محوّل إلى بنود إعادة طلب، مرتبة حسب الكلفة». حين تقرأ `filter(needsReorder).map(toReorderLine)`، تسمّي كل مرحلة غرضها. وحين تقرأ حلقة من 20 سطرًا، تعيد بناء تلك المراحل بنفسك، كل مرة.

**تتشارك عدة اهتمامات جسمًا واحدًا.** حلقة تحسب قائمة، ومجموعًا، ومجموعة من المفاتيح المتمايزة تشابك ثلاثة حسابات. وتغيير واحد يخاطر بكسر الأخرى، ولا يمكن استخراج أيٍّ منها أو إعادة استخدامه دون فك تشابك الحلقة أولًا. وهنا تعزز الحلقات و[الدالة الطويلة](../الدالة-الطويلة/) بعضهما: الحلقة كثيرًا ما تكون أكبر كتلة في الدالة، وتقاوم [استخراج دالة](../استخراج-دالة/) لأن قطعها كلها تكتب إلى متغيرات مشتركة.

**تدعو المراكمات القابلة للتغيير الأخطاء.** كل مراكم قطعة صغيرة من [البيانات القابلة للتغيير](../البيانات-القابلة-للتغيير/). وأخطاء الفرق بواحد، أو `continue` موضوعة فوق تراكم كان ينبغي أن يظل يعمل، أو إعادة تعيين منسية حين تُغلَّف الحلقة لاحقًا في حلقة أخرى، كلها إخفاقات كلاسيكية. وتستبدل خطوط الأنابيب معظم هذه المتغيرات بقيم محسوبة مرة.

**تخفي كلفة ما تفعله.** ومن المفارقة أن حلقة «المرور الواحد من أجل الكفاءة» كثيرًا ما تحتوي `indexOf` بداخلها، محوّلةً مشيًا خطيًا إلى عمل تربيعي. وحين تكون كل مرحلة عملية مسماة، يسهل رؤية أين ينتمي `Set` أو `Map`.

## الأسباب

- **العادة والتاريخ.** تعلّم مطورون كثيرون البرمجة بلغات كانت الحلقة الصريحة فيها الطريقة الوحيدة لمعالجة مجموعة. وتعيش العادة بعد القيد.
- **النمو التدريجي.** بدأت الحلقة بمهمة واحدة. ثم أُضيف مراكم ثانٍ لحقل تقرير جديد، ثم مرشح لقاعدة عمل جديدة، ولم يتراجع أحد خطوة.
- **القلق المبكر بشأن الأداء.** «حلقة واحدة أسرع من ثلاث» يبدو صحيحًا، ولمعظم المجموعات في الذاكرة من مئات أو آلاف العناصر لا يُحدث فرقًا قابلًا للقياس.
- **دوال مكتبة غير مألوفة.** إن لم يمد أحد في الفريق يده إلى `flatMap`، أو `some`، أو `Object.groupBy`، أو `new Set`، يصبح كل شيء حلقة.
- **قوالب النسخ واللصق.** حلقة منسوخة من مكان آخر تصل ببنيتها، ويُحشر المنطق الجديد فيها.

## مثال

تبني خدمة مخزون تقرير إعادة طلب: كل عنصر مخزون نشط تحت نقطة إعادة طلبه يصبح بندًا، ويحتاج التقرير الكلفة الإجمالية، وتريد المشتريات قائمة المستودعات المعنية.

```typescript
interface StockItem {
  sku: string;
  warehouse: string;
  onHand: number;
  reorderPoint: number;
  unitCostCents: number;
  discontinued: boolean;
}

interface ReorderLine {
  sku: string;
  warehouse: string;
  shortfall: number;
  costCents: number;
}

interface ReorderReport {
  lines: ReorderLine[];
  totalCostCents: number;
  warehouses: string[];
}

function buildReorderReport(items: StockItem[]): ReorderReport {
  const lines: ReorderLine[] = [];
  let totalCostCents = 0;
  const warehouses: string[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.discontinued) continue;
    if (item.onHand >= item.reorderPoint) continue;
    const shortfall = item.reorderPoint - item.onHand;
    const costCents = shortfall * item.unitCostCents;
    lines.push({ sku: item.sku, warehouse: item.warehouse, shortfall, costCents });
    totalCostCents += costCents;
    if (warehouses.indexOf(item.warehouse) === -1) {
      warehouses.push(item.warehouse);
    }
  }

  lines.sort((a, b) => b.costCents - a.costCents);
  return { lines, totalCostCents, warehouses };
}
```

لا شيء هنا خاطئ، لكن الحلقة تحسب ثلاثة أشياء، وتستخدم فهرسًا لا تحتاجه أبدًا، وتزيل تكرار المستودعات ببحث خطي لكل عنصر. ولتعرف قاعدة «يحتاج إعادة طلب» عليك قراءة عبارتي `continue` وعكسهما.

تطبيق [تقسيم الحلقة](../تقسيم-الحلقة/) ثم [استبدال الحلقة بخط أنابيب](../استبدال-الحلقة-بخط-أنابيب/) يعطي كل نتيجة تعبيرها الخاص، وتحصل قاعدة العمل على اسم:

```typescript
const needsReorder = (item: StockItem): boolean =>
  !item.discontinued && item.onHand < item.reorderPoint;

const toReorderLine = (item: StockItem): ReorderLine => {
  const shortfall = item.reorderPoint - item.onHand;
  return {
    sku: item.sku,
    warehouse: item.warehouse,
    shortfall,
    costCents: shortfall * item.unitCostCents,
  };
};

function buildReorderReport(items: readonly StockItem[]): ReorderReport {
  const lines = items
    .filter(needsReorder)
    .map(toReorderLine)
    .toSorted((a, b) => b.costCents - a.costCents); // ES2023

  return {
    lines,
    totalCostCents: lines.reduce((sum, line) => sum + line.costCents, 0),
    warehouses: [...new Set(lines.map((line) => line.warehouse))],
  };
}
```

يُظهر الاستخدام أين تظل الحلقة الأداة الصحيحة. تقديم أوامر الشراء سلسلة من الآثار الجانبية ينبغي أن تعمل واحدة تلو الأخرى، فـ`for...of` مع `await` تُقرأ أفضل من أي حيلة reduce على الوعود:

```typescript
interface InventoryClient {
  listStock(): Promise<StockItem[]>;
}

interface PurchasingClient {
  submitOrder(warehouse: string, lines: ReorderLine[]): Promise<void>;
}

async function submitReorders(inventory: InventoryClient, purchasing: PurchasingClient): Promise<number> {
  const report = buildReorderReport(await inventory.listStock());
  const byWarehouse = Object.groupBy(report.lines, (line) => line.warehouse); // ES2024

  for (const [warehouse, lines = []] of Object.entries(byWarehouse)) {
    await purchasing.submitOrder(warehouse, lines);
  }
  return report.totalCostCents;
}
```

تمشي النسخة المعاد هيكلتها في القائمة بضع مرات بدلًا من مرة. ولبضعة آلاف من عناصر المخزون تلك الكلفة غير مرئية بجانب استدعاءات الشبكة. وإن أظهر تحليل الأداء يومًا خلاف ذلك، تستطيع دمج المراحل معًا مجددًا في ذلك المكان الواحد، مع تعليق يقول السبب.

## عمليات إعادة الهيكلة المفيدة

- [استبدال الحلقة بخط أنابيب](../استبدال-الحلقة-بخط-أنابيب/): العلاج الرئيسي. حوّل كل جزء من جسم الحلقة إلى مرحلة (filter للحراسات، وmap للحسابات، وreduce أو مُنشئ مثل `new Set` للتراكم).
- [تقسيم الحلقة](../تقسيم-الحلقة/): الخطوة الأولى المعتادة حين تحسب حلقة واحدة عدة نتائج. أعطِ كل نتيجة حلقتها الخاصة، ثم حوّل كل حلقة منفصلة.
- [استخراج دالة](../استخراج-دالة/): سمِّ المسند والتحويل (`needsReorder`، `toReorderLine`) حتى يُقرأ خط الأنابيب كجملة.
- [استبدال الخوارزمية](../استبدال-الخوارزمية/): استبدل بالبحث، أو التجميع، أو إزالة التكرار المصنوعة يدويًا استدعاء مكتبة أو بنية بيانات أفضل.
- [إزاحة التعليمات](../إزاحة-التعليمات/): انقل تصريحات المراكمات بجانب الكود الذي يستخدمها، ما يكشف كثيرًا أن الحلقة يمكن تقسيمها.

## متى تستخدمه

تحمّل حلقة صريحة خيار معقول حين:

- تؤدي الحلقة آثارًا جانبية متتابعة، خاصة مع `await`، حيث يهم الترتيب والضغط العكسي. و`for...of` أوضح من سَلسَلة الوعود داخل `reduce`.
- يُظهر تحليل الأداء مسارًا ساخنًا يهم فيه تخصيص مصفوفات وسيطة، مثل تحليل مخازن مؤقتة كبيرة أو كود رقمي ضيق.
- تحمل الخوارزمية حالة معقدة من خطوة إلى التالية (محلل رموز، أو آلة حالات، أو دمج قائمتين مرتبتين)، وسيحتاج خط الأنابيب `reduce` محرجًا بمراكم صفّي.
- تحتاج خروجًا مبكرًا بنتائج جزئية ولا تلائم أي دالة مكتبة (`find`، و`some`، و`every`، و`findIndex`).
- الحلقة قصيرة، وتفعل شيئًا واحدًا بالضبط، وسهلة القراءة أصلًا.

## متى لا تستخدمه

أصلح الحلقة بدلًا من تحمّلها حين:

- تحسب الحلقة أكثر من نتيجة واحدة، أو تحتوي عدة عبارات حراسة يتبعها تراكم.
- تقع داخل دالة تحتاج تغييرها، والحلقة ما يجعل التغيير خطرًا.
- تعيد تنفيذ شيء تفعله المكتبة المعيارية: التجميع، وإزالة التكرار، والبحث، والجمع، والتسطيح.
- ظهرت فيها أخطاء بالفعل، مثل مراكم خاطئ أو إعادة تعيين فائتة.
- شكل الحلقة نفسه منسوخ في عدة أماكن، علامة على [الشيفرة المكررة](../الشيفرة-المكررة/) ستزيلها مرحلة مسماة مشتركة.

## أنماط ذات صلة

- [استبدال الحلقة بخط أنابيب](../استبدال-الحلقة-بخط-أنابيب/): عملية إعادة الهيكلة التي تزيل هذه الرائحة؛ وهذه الصفحة عن التعرف على متى تطبقها.
- [تقسيم الحلقة](../تقسيم-الحلقة/): تفصل اهتمامات حلقة متعددة الأغراض قبل تحويلها.
- [الدالة الطويلة](../الدالة-الطويلة/): حلقة كبيرة كثيرًا ما تكون سبب طول دالة؛ وإصلاح الحلقة يقصّر الدالة.
- [البيانات القابلة للتغيير](../البيانات-القابلة-للتغيير/): مراكمات الحلقة شكل محلي من الحالة القابلة للتغيير.
- [الدالة عالية الرتبة](../الدالة-عالية-الرتبة/): تأخذ `filter`، و`map`، و`reduce` دوالًا وسائطَ، وهذا ما يجعل خطوط الأنابيب ممكنة.
- [الطي](../الطي/): العملية العامة خلف `reduce`؛ وكل حلقة تراكم طيٌّ متنكر.
- [المكرّر](../المكرّر/): النمط الذي يتيح لخطوط الأنابيب و`for...of` المشي في أي مجموعة، بما فيها الكسولة المبنية بالمولّدات.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018، الفصل 3، «Bad Smells in Code» (مع Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Replace Loop with Pipeline»، كتالوج Refactoring. <https://refactoring.com/catalog/replaceLoopWithPipeline.html>
- Martin Fowler، «Split Loop»، كتالوج Refactoring. <https://refactoring.com/catalog/splitLoop.html>
- Martin Fowler، «Refactoring with Loops and Collection Pipelines»، martinfowler.com، 2015. <https://martinfowler.com/articles/refactoring-pipelines.html>
- Martin Fowler، «Collection Pipeline»، martinfowler.com، 2015. <https://martinfowler.com/articles/collection-pipeline/>
- MDN Web Docs، «Object.groupBy()». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/groupBy>
- Wikipedia، «Map (higher-order function)». <https://en.wikipedia.org/wiki/Map_(higher-order_function)>
- Wikipedia، «Fold (higher-order function)». <https://en.wikipedia.org/wiki/Fold_(higher-order_function)>
- Wikipedia، «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
