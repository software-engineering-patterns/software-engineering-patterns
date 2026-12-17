---
title: الطي
slug: الطي
category: functional
kind: pattern
summary: اطوِ بنية بيانات تكرارية إلى نتيجة واحدة بتوفير دالة لكل حالة وترك اجتياز عام يجمع القطع.
aliases:
  - الطي
  - الاختزال
  - التجميع
  - الحقن
  - التشاكل الهدمي
  - Fold
  - Reduce
  - Accumulate
  - Aggregate
  - Inject
  - Catamorphism
tags:
  - recursion
  - higher-order-functions
  - collections
  - data-processing
related:
  - المُختزِل
  - المونويد
  - الدالة-عالية-الرتبة
  - الزائر
  - نوع-البيانات-الجبري
  - الخريطة-والاختزال
  - استبدال-الحلقة-بخط-أنابيب
  - الترامبولين
---
# الطي

## ملخص

يجتاز الطي بنية بيانات ويجمع عناصرها في نتيجة واحدة، مستخدمًا دالة توفرها لكل نوع من العناصر وقيمة بدء للحالة الفارغة. `Array.prototype.reduce` هو الطي الذي قابله الجميع، لكن الفكرة تنطبق على أي بنية تكرارية: الأشجار، وصياغة التعابير، وسجلات الأحداث. وحالما تكتب طيًا لبنية، تصبح معظم الحلقات عليها اختيارًا لدوال جمع بدلًا من اجتياز مكتوب يدويًا.

## أسماء أخرى

الاختزال (Reduce في JavaScript وPython وتدفقات Java)، والتجميع (Accumulate، `std::accumulate` في C++)، والتكتيل (Aggregate في LINQ لـC#)، والحقن (Inject في Ruby وSmalltalk)، و`foldLeft` و`foldRight` (Scala، و`foldl` و`foldr` في Haskell). وتُسمى الصورة العامة على أي [نوع بيانات جبري](https://en.wikipedia.org/wiki/Algebraic_data_type) [التشاكل الهدمي](https://en.wikipedia.org/wiki/Catamorphism) (catamorphism) في الأدبيات البحثية.

## الغرض

فصل كيفية اجتياز بنية تكرارية عما يُحسب أثناء الاجتياز، حتى يُكتب الاجتياز مرة ويُعبّر عن كل حساب على البنية مجموعةً صغيرة من دوال الجمع.

## المشكلة

تخزّن خدمة مخزون المنتجات في شجرة فئات: تحتوي «المطبخ» «أواني الطهي» و«الأجهزة الصغيرة»، وتحتوي «أواني الطهي» «المقالي» و«القدور»، وتتدلى المنتجات من كل مستوى. ويستمر العمل في طرح أسئلة جديدة عن تلك الشجرة. ما إجمالي قيمة المخزون تحت «المطبخ»؟ أي الفئات بلا منتجات على أي عمق؟ ما عمق الشجرة، حتى يخطط عارض القائمة تخطيطه؟ اعرض الشجرة قائمة تنقل متداخلة. عُدّ المنتجات منخفضة المخزون لكل فئة عليا.

أُجيب عن كل سؤال بدالة تكرارية خاصة به. تعيد كلٌّ منها تنفيذ الاجتياز: التكرار في الأبناء، ومعالجة حالة الورقة، وجمع النتائج. نسيت اثنتان منها أن الفئة قد تكون لها منتجات وأبناء معًا. وتعدّل واحدة عدادًا مشتركًا مصرّحًا به خارج الدالة، فتشغيلها مرتين يعطي جوابًا خاطئًا. وحين أضاف الفريق فئات فرعية «مميزة» مخزنة في مصفوفة ثانية، احتاجت خمس دوال الإصلاح نفسه ولم تحصل عليه إلا ثلاث.

ويحدث الشيء نفسه مع القوائم المسطحة. رصيد حساب مصرفي، وإجمالي الرسوم، وعدد مرات السحب على المكشوف يُحسب كلٌّ منها بحلقة `for` منفصلة على مُدخلات الدفتر نفسها، لكلٍّ منها مراكماتها القابلة للتغيير، ولكلٍّ منها معالجة مختلفة قليلًا لأنواع المُدخلات.

الاجتياز نفسه في كل مرة. ولا تختلف إلا خطوة الجمع. ومع ذلك تخلط الشيفرة الاثنين معًا، فيكرر كل سؤال جديد الاجتياز ويلمس كل تغيير في البنية كل سؤال.

## السياق والقوى المؤثرة

- **البنى التكرارية شائعة.** القوائم، والأشجار، وJSON المتداخل، وأشجار الصياغة، والهياكل التنظيمية تتشارك كلها الشكل «العقدة إما فارغة أو قيمة زائد عقد أصغر».
- **تتكاثر الأسئلة أسرع من البنى.** تضيف حسابات جديدة على شجرة أكثر بكثير مما تغيّر شكل الشجرة.
- **التكرار المكتوب يدويًا عرضة للأخطاء.** نسيان حالة، أو سوء معالجة البنية الفارغة، أو تسريب حالة قابلة للتغيير علل نموذجية.
- **يريد القراء النية، لا الآليات.** ينبغي أن تُقرأ «اجمع قيمة المخزون» هكذا، لا ككومة من متغيرات الفهارس.
- **الأداء وعمق المكدس مهمان.** قد تفيض البنى العميقة [مكدس الاستدعاءات](https://en.wikipedia.org/wiki/Call_stack) لاجتياز تكراري ساذج، وتجعل بعض اللغات اتجاه طي أرخص بكثير من الآخر.
- **يحتاج التوازي بنية جبرية.** تقسيم طي عبر عمال آمن فقط حين تكون خطوة الجمع تجميعية.

## الحل

اكتب دالة عامة واحدة لكل بنية بيانات تعرف كيف تجتازها. تأخذ، لكل حالة من البنية، دالة تصف ما يُفعل بتلك الحالة، بمعطى النتائج المطوية سلفًا لأبنائها. للقائمة، الحالتان «فارغة» (قيمة أولية) و«عنصر زائد البقية» (دالة جمع). وللشجرة، الحالة «عقدة بنتائج أبنائها».

طريقة مفيدة لرؤيته: يستبدل الطي كل منشئ في البيانات بدالة. القائمة المبنية بصورة `cons(1, cons(2, cons(3, empty)))` المطوية بـ`(+)` و`0` تصبح `1 + (2 + (3 + 0))`. ويُظهر درس Graham Hutton عام 1999 إلى أي مدى تصل هذه الفكرة: `sum` و`length` و`map` و`filter` و`reverse` وغيرها كثير كلها طيّات، وتعطي الخاصية الكونية للطي طريقة لإثبات حقائق عنها.

المشاركون:

- **البنية**: البيانات التكرارية، مثل مصفوفة، أو قائمة، أو شجرة فئات.
- **دالة الطي**: الاجتياز العام، مثل `reduce` أو `foldCategory`. تُكتب مرة لكل بنية.
- **الجبر**: الدوال لكل حالة (والقيمة الأولية) التي تصف حسابًا واحدًا. تعطي الجبور المختلفة أجوبة مختلفة من الطي نفسه.
- **النتيجة**: القيمة الواحدة المنتجة، التي قد تكون عددًا، أو سلسلة، أو بنية جديدة، أو سجلًا بعدة ملخصات معًا.

تأتي القوائم بطيّين. يجمع الطي الأيسر (`reduce`) من العنصر الأول فصاعدًا بمراكم، ويناسب الحلقة طبيعيًا. ويجمع الطي الأيمن (`reduceRight`، و`foldr` في Haskell) من النهاية، ويطابق بنية القائمة، وفي اللغات الكسولة يستطيع التوقف مبكرًا أو العمل على قوائم لانهائية.

## البنية

```mermaid
flowchart TB
    subgraph Data[Category tree]
        K[Kitchen] --> C[Cookware]
        K --> A[Small Appliances]
        C --> P[Pans]
        C --> T[Pots]
    end
    Data --> F["foldCategory(tree, algebra)"]
    Alg1["algebra: stock value"] --> F
    Alg2["algebra: max depth"] --> F
    Alg3["algebra: render menu"] --> F
    F --> R["one result per algebra"]
```

يزور الطي الأوراق أولًا، ويحسب نتائجها بالجبر، ثم يسلّم تلك النتائج صعودًا إلى كل أب، الذي يجمعها مع بياناته الخاصة، حتى ينتج الجذر الجواب النهائي. لا يتغير الطي أبدًا؛ تبدّل الجبر لتطرح سؤالًا مختلفًا.

## مثال

ابدأ بدفتر مسطح. يحسب طي أيسر واحد عدة ملخصات في مرور واحد، بلا حالة قابلة للتغيير خارج دالة الخطوة:

```typescript
type LedgerEntry =
  | { kind: "deposit"; amountCents: number; at: string }
  | { kind: "withdrawal"; amountCents: number; at: string }
  | { kind: "fee"; amountCents: number; reason: string; at: string };

interface AccountSummary {
  balanceCents: number;
  feesCents: number;
  overdrafts: number;
}

const emptySummary: AccountSummary = { balanceCents: 0, feesCents: 0, overdrafts: 0 };

function applyEntry(acc: AccountSummary, entry: LedgerEntry): AccountSummary {
  switch (entry.kind) {
    case "deposit":
      return { ...acc, balanceCents: acc.balanceCents + entry.amountCents };
    case "withdrawal": {
      const balanceCents = acc.balanceCents - entry.amountCents;
      const wentNegative = acc.balanceCents >= 0 && balanceCents < 0;
      return { ...acc, balanceCents, overdrafts: acc.overdrafts + (wentNegative ? 1 : 0) };
    }
    case "fee":
      return { ...acc, balanceCents: acc.balanceCents - entry.amountCents, feesCents: acc.feesCents + entry.amountCents };
  }
}

const ledger: LedgerEntry[] = [
  { kind: "deposit", amountCents: 50_000, at: "2026-03-01" },
  { kind: "withdrawal", amountCents: 62_000, at: "2026-03-04" },
  { kind: "fee", amountCents: 3_500, reason: "overdraft", at: "2026-03-04" },
  { kind: "deposit", amountCents: 20_000, at: "2026-03-10" },
];

const summary = ledger.reduce(applyEntry, emptySummary);
// { balanceCents: 4500, feesCents: 3500, overdrafts: 1 }
```

لأن `applyEntry` دالة خطوة نقية، فهي تؤدي دور معالج الأحداث لـ[مصادر الأحداث](../مصادر-الأحداث/) أيضًا: الحالة الحالية لتجميعة طيٌّ على أحداثها.

الآن الشجرة. تُكتب `foldCategory` مرة. تحسب نتائج الأبناء أولًا وتعطيها، مع العقدة، للجبر:

```typescript
interface Product { sku: string; name: string; unitCostCents: number; onHand: number; reorderLevel: number }

interface Category {
  name: string;
  products: readonly Product[];
  children: readonly Category[];
}

function foldCategory<R>(category: Category, algebra: (node: Category, childResults: R[]) => R): R {
  return algebra(category, category.children.map((child) => foldCategory(child, algebra)));
}

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

// Each question is now just an algebra.
const stockValueCents = (tree: Category) =>
  foldCategory<number>(tree, (node, kids) =>
    sum(node.products.map((p) => p.unitCostCents * p.onHand)) + sum(kids));

const depth = (tree: Category) =>
  foldCategory<number>(tree, (_node, kids) => 1 + Math.max(0, ...kids));

const emptyCategories = (tree: Category) =>
  foldCategory<{ hasProducts: boolean; empty: string[] }>(tree, (node, kids) => {
    const hasProducts = node.products.length > 0 || kids.some((k) => k.hasProducts);
    const empty = kids.flatMap((k) => k.empty);
    return { hasProducts, empty: hasProducts ? empty : [...empty, node.name] };
  }).empty;

const renderMenu = (tree: Category) =>
  foldCategory<string>(tree, (node, kids) =>
    kids.length === 0 ? `<li>${node.name}</li>` : `<li>${node.name}<ul>${kids.join("")}</ul></li>`);

const kitchen: Category = {
  name: "Kitchen",
  products: [],
  children: [
    {
      name: "Cookware",
      products: [{ sku: "PAN-28", name: "Skillet 28 cm", unitCostCents: 2_400, onHand: 40, reorderLevel: 10 }],
      children: [
        { name: "Pans", products: [], children: [] },
        { name: "Pots", products: [{ sku: "POT-5L", name: "Stockpot 5 L", unitCostCents: 3_100, onHand: 4, reorderLevel: 8 }], children: [] },
      ],
    },
    { name: "Small Appliances", products: [], children: [] },
  ],
};

console.log(stockValueCents(kitchen)); // 108400
console.log(depth(kitchen));           // 3
console.log(emptyCategories(kitchen)); // ["Pans", "Small Appliances"]
console.log(renderMenu(kitchen));
```

إضافة مصفوفة «الفئات الفرعية المميزة» من المشكلة الآن تغيير بسطر واحد في `foldCategory`، ويلتقطه كل جبر تلقائيًا.

## متى تستخدمه

- حين تحسب ملخصات (المجاميع، والأعداد، والقيم القصوى، والمخرجات المعروضة) على قائمة، أو شجرة، أو بنية تكرارية أخرى.
- حين تجتاز عدة حسابات البنية نفسها، وتريد أن يُكتب الاجتياز ويُختبر مرة.
- حين تريد دوال خطوة نقية قابلة للاختبار بدلًا من حلقات بمراكمات قابلة للتغيير.
- حين تعيد بناء الحالة من تسلسل أحداث أو أوامر، كما في مصادر الأحداث أو [المُختزِل](../المُختزِل/) بأسلوب Redux.
- حين تكون عملية الجمع تجميعية بعنصر محايد، فيمكن تقسيم الطي عبر الخيوط أو الآلات.

## متى لا تستخدمه

- حين تكون حلقة `for...of` بسيطة بـ`break` مبكر أوضح. تزور `reduce` دائمًا كل عنصر؛ وإن احتجت التوقف عند أول تطابق، فاستخدم `find` أو `some` أو حلقة.
- حين ستكون دالة الخطوة كتلة مترامية تحدّث حقولًا كثيرة غير مترابطة. فعدة عمليات مسمّاة (`filter` و`map` و`sum`) أو حلقة عادية كثيرًا ما تُقرأ أفضل من `reduce` واحدة كثيفة.
- حين تبني مصفوفة أو كائنًا كبيرًا بنشر المراكم في كل خطوة (`[...acc, x]`). فذلك تربيعي؛ استخدم `map` أو `flatMap` أو مراكمًا محليًا قابلًا للتغيير داخل دالة تبقى نقية من الخارج.
- حين تكون البنية عميقة جدًا وتفتقر لغتك إلى إزالة الاستدعاءات الذيلية. فقد يفيض طي الشجرة التكراري الساذج المكدس؛ استخدم مكدسًا صريحًا أو [الترامبولين](../الترامبولين/).
- حين يحتاج الاجتياز حقًا إلى تغيير ترتيبه أو تخطي أشجار فرعية بناءً على النتائج حتى الآن. فقد يكون الاجتياز المكتوب يدويًا أو السحّاب (zipper) أصدق من جبر ملتوٍ.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يُكتب الاجتياز ويُختبر مرة لكل بنية | قد تكون استدعاءات `reduce` الكثيفة أصعب قراءة من حلقة مكافئة |
| كل حساب جبر صغير نقي قابل لإعادة الاستخدام | لا خروج مبكر في طي صارم بلا آليات إضافية |
| تُجرى التغييرات على البنية في مكان واحد | قد تفيض الطيّات التكرارية الساذجة المكدس على البيانات العميقة |
| يدعم الاستدلال المعادلاتي والبراهين (الخاصية الكونية) | يختلف الطي الأيسر عن الأيمن في الأداء والكسل عبر اللغات |
| تتوازى الجبور التجميعية طبيعيًا | يحتاج جمع عدة نتائج في مرور واحد مراكم صف أو سجل |

التوتر المحوري بين التجريد والمباشرة. يسمّي الطي نمط تكرار، فيرى القراء الذين يعرفونه النية بنظرة، ويعيش منطق اجتياز البنية في مكان واحد. ويرى القراء الذين لا يعرفونه `reduce` معتمة باستدعاء راجع ذي وسيطين وقيمة أولية في آخر سطر طويل. استخدم الطيّات حيث دالة الخطوة صغيرة ومسمّاة، وأعطِ الجبر تعليق نوع، وفضّل الطيّات المتخصصة (`sum` و`some` و`groupBy`) حين تكون لدى المكتبة القياسية واحدة أصلًا.

## ملاحظات التنفيذ

- **مرر قيمة أولية دائمًا.** في JavaScript، ترمي `[].reduce(fn)` بلا واحدة `TypeError`، ومع الأنواع المختلطة تستخدم بصمت العنصر الأول مراكمًا.
- **سمِّ دالة الخطوة.** تُقرأ `ledger.reduce(applyEntry, emptySummary)` جملةً. والدوال السهمية المضمّنة الأطول من سطر أو اثنين تخفي النية.
- **أيسر أم أيمن.** في اللغات الصارمة مثل JavaScript، فضّل الطي الأيسر. وفي Haskell، تبني `foldl` thunks غير مقيّمة؛ استخدم `foldl'` للمراكمة الصارمة و`foldr` للعمل الكسول ذي الدارة القصيرة، كما تشرح صفحة HaskellWiki عن الموضوع.
- **تحتاج الطيّات المتوازية [المونويد](../المونويد/).** إن كانت الخطوة تجميعية ولها عنصر محايد، تستطيع طي القطع باستقلال وجمعها، وهكذا يعمل [الخريطة والاختزال](../الخريطة-والاختزال/) والتدفقات المتوازية.
- **اجعل طيّات الأشجار آمنة للمكدس عند الحاجة.** للأشجار ذات عشرات آلاف المستويات، أعد كتابة الطي بمكدس صريح، أو استخدم ترامبولين.
- **اختبر الجبور وحدها.** لأن كل جبر دالة من عقدة ونتائج أبنائها، تستطيع اختباره على مدخلات مبنية يدويًا دون بناء شجرة كاملة.

## استخدامات معروفة

- `Array.prototype.reduce` و`reduceRight` في JavaScript.
- فئة الأنواع `Foldable` في Haskell، بـ`foldr` و`foldl'` و`foldMap`.
- `Stream.reduce` في Java، و`Aggregate` في LINQ لـC#، و`Iterator::fold` في Rust، و`foldLeft` و`foldRight` في Scala، و`functools.reduce` في Python.
- تحسب مختزلات Redux حالة التطبيق التالية بطي الأفعال على الحالة الحالية.
- تعيد الأنظمة المبنية على مصادر الأحداث بناء حالة التجميعة بطي الأحداث المخزنة عبر دالة تطبيق.
- تنفذ المترجمات تحليلات كثيرة (المتغيرات الحرة، وطي الثوابت، وفحص الأنواع) طيّات على شجرة صياغة.

## أنماط ذات صلة

- [المُختزِل](../المُختزِل/): دالة الخطوة في الطي، مستخدمة وحدها لمعالجة تدفق أفعال واحدًا تلو الآخر؛ ويطبق الطي مختزلًا على مجموعة كاملة.
- [المونويد](../المونويد/): عملية تجميعية بعنصر محايد، تجعل تقسيم الطي وتوزيعه بالتوازي آمنًا.
- [الدالة عالية الرتبة](../الدالة-عالية-الرتبة/): الطي الدالة عالية الرتبة النموذجية، يأخذ منطق الخطوة وسيطًا.
- [الزائر](../الزائر/): الطريقة الكائنية التوجه لتعريف عمليات على بنية؛ والطي زائر تُرجع توابعه قيمًا بدلًا من تعديل الحالة.
- [نوع البيانات الجبري](../نوع-البيانات-الجبري/): لكل نوع بيانات جبري طي يستبدل كل منشئ بدالة.
- [الخريطة والاختزال](../الخريطة-والاختزال/): طي موزع، بمرحلة تعيين ومرحلة اختزال تجميعية.
- [استبدال الحلقة بخط أنابيب](../استبدال-الحلقة-بخط-أنابيب/): إعادة الهيكلة التي كثيرًا ما تحوّل حلقات المراكمة إلى طيّات وعمليات مجموعات ذات صلة.
- [الترامبولين](../الترامبولين/): يمنع الطيّات التكرارية العميقة من فيض المكدس.

## المراجع وقراءات إضافية

- Graham Hutton، «A tutorial on the universality and expressiveness of fold»، *Journal of Functional Programming*، 9(4)، 1999. <https://doi.org/10.1017/S0956796899003500>
- Erik Meijer وMaarten Fokkinga وRoss Paterson، «Functional Programming with Bananas, Lenses, Envelopes and Barbed Wire»، *Functional Programming Languages and Computer Architecture* (FPCA)، Springer، 1991. الورقة التي نشرت التشاكلات الهدمية في البرمجة.
- Richard Bird، *Introduction to Functional Programming using Haskell*، الطبعة الثانية، Prentice Hall، 1998.
- ويكيبيديا، «Fold (higher-order function)». <https://en.wikipedia.org/wiki/Fold_(higher-order_function)>
- ويكيبيديا، «Catamorphism». <https://en.wikipedia.org/wiki/Catamorphism>
- MDN Web Docs، «Array.prototype.reduce()». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce>
- HaskellWiki، «Foldr Foldl Foldl'». <https://wiki.haskell.org/Foldr_Foldl_Foldl%27>
- توثيق Python، «functools.reduce». <https://docs.python.org/3/library/functools.html#functools.reduce>
