---
title: تركيب الدوال
slug: تركيب-الدوال
category: functional
kind: pattern
summary: ابنِ دالة جديدة بتغذية مخرج دالة في مدخل التالية، فتتجمع الخطوات الصغيرة في خط معالجة.
aliases:
  - تركيب الدوال
  - التركيب
  - الأنبوب
  - خط معالجة الدوال
  - Function Composition
  - Compose
  - Pipe
  - Function pipeline
tags:
  - functional-programming
  - pipelines
  - modularity
  - reuse
related:
  - الدالة-النقية
  - الدالة-عالية-الرتبة
  - أسلوب-عدم-ذكر-الوسائط
  - الأنابيب-والمرشحات
  - البرمجة-الموجهة-بالسكك
  - المزخرف
  - استبدال-الحلقة-بخط-أنابيب
  - المونويد
---
# تركيب الدوال

## ملخص

يجمع تركيب الدوال دالتين في ثالثة: طبّق الأولى، ثم مرر نتيجتها إلى الثانية. كرر ذلك وتحصل على خط معالجة كل خطوة فيه دالة صغيرة قابلة للاختبار منفصلةً والكل معرّف بسرد الخطوات بالترتيب. وفي TypeScript تركّب بمساعد `pipe` أو `flow`، أو بكتابة استدعاءات متداخلة، ويؤكد مدقق الأنواع أن مخرج كل خطوة يناسب مدخل التالية.

## أسماء أخرى

التركيب (compose)، والأنبوب (pipe)، والتدفق (flow)، وخط معالجة الدوال (function pipeline). يكتب الرياضيون تركيب `f` و`g` بالصورة `g ∘ f`. وتختلف المكتبات في الاتجاه: يطبّق `compose(g, f)` من اليمين إلى اليسار، كما في الرياضيات، بينما يطبّق `pipe(f, g)` و`flow(f, g)` من اليسار إلى اليمين، بترتيب القراءة.

## الغرض

التعبير عن تحويل معقد تسلسلًا مرتبًا من تحويلات بسيطة، حتى يمكن تسمية كل خطوة، واختبارها، وإعادة استخدامها، وإعادة ترتيبها باستقلال، ويكون التحويل الكلي مرئيًا بنظرة.

## المشكلة

يقبل عمل جملة طلبات كبيرة ملفاتِ CSV مرفوعة من تجار التجزئة. يجب تحليل كل صف، وتشذيبه وتطبيعه (SKU بأحرف كبيرة، والكميات أعدادًا صحيحة)، وفحصه مقابل قواعد أساسية، وإثراؤه بأسعار الكتالوج، وتحويله إلى الشكل الذي تتوقعه خدمة الطلبات. فعلت النسخة الأولى ذلك في دالة واحدة:

```typescript
function importRow(raw: string): OrderLineInput {
  const cols = raw.split(",");
  const sku = cols[0].trim().toUpperCase();
  const qty = parseInt(cols[1], 10);
  if (!sku || Number.isNaN(qty) || qty <= 0) throw new Error("bad row");
  const price = catalog[sku];
  if (price === undefined) throw new Error("unknown SKU");
  return { sku, quantity: qty, unitPriceCents: price, requestedBy: cols[2]?.trim() ?? "" };
}
```

ثم نمت المتطلبات. يرسل تاجر فواصل منقوطة بدلًا من الفواصل. ويرسل آخر SKU بمسافات. وتحتاج الكميات فوق 500 علم موافقة يدوية. ويلزم التطبيع نفسه للطلبات المُدخلة في نموذج الويب، الذي يتخطى خطوة تحليل CSV. ويدخل كل تغيير في منتصف دالة تؤدي خمس مهام، وإعادة استخدام «طبّع، ثم تحقق، ثم سعّر» لنموذج الويب يعني نسخ أسطر منها. ولا سبيل لاختبار التطبيع دون كتابة CSV أيضًا.

كانت الخطوات دائمًا أفكارًا منفصلة. لم يكن للشيفرة ببساطة طريقة لقول «هذا، ثم هذا، ثم هذا» سوى كتابتها واحدة تلو الأخرى في جسم واحد.

## السياق والقوى المؤثرة

- **تتفكك التحويلات طبيعيًا إلى خطوات.** التحليل، والتطبيع، والتحقق، والإثراء، والتنسيق اهتمامات منفصلة بأسباب تغيير منفصلة.
- **تُعاد استخدام الخطوات بتركيبات مختلفة.** يتشارك نموذج الويب واستيراد CSV معظم الخطوات لا كلها.
- **ترتيب القراءة مهم.** خط المعالجة المقروء من الأعلى للأسفل أسهل تتبعًا من الاستدعاءات المتداخلة المقروءة من الداخل للخارج.
- **يجب أن تتطابق الأنواع.** يجب أن يكون مخرج كل خطوة مدخلًا صالحًا للتالية، وتريد أن يفحص المترجم ذلك، لا خطأ وقت تشغيل.
- **ليست كل خطوة دالة بسيطة من قيمة إلى قيمة.** بعضها قد يخفق، وبعضها لاتزامني، وبعضها يحتاج تهيئة.
- **الإفراط في التفكيك يضر.** اثنتا عشرة دالة من سطر واحد بأسماء ذكية قد تكون أصعب قراءة من ستة أسطر صادقة.

## الحل

اكتب كل خطوة دالةً بمدخل واحد ومخرج واحد. ثم اجمعها بمساعد تركيب يُرجع دالة جديدة:

- يُرجع `compose(g, f)` الدالة `(x) => g(f(x))`.
- يُرجع `pipe(f, g, h)` الدالة `(x) => h(g(f(x)))`، سارِدًا الخطوات بالترتيب الذي تعمل به.

يعمل التركيب أفضل مع [الدالة النقية](../الدالة-النقية/): إن كانت كل خطوة نقية، فالدالة المركبة نقية، وسلوكها مجموع أجزائها. وهو أيضًا [تجميعي](https://en.wikipedia.org/wiki/Associative_property): يتصرف `pipe(pipe(f, g), h)` كما يتصرف `pipe(f, pipe(g, h))`. وهذا يعني أنك تستطيع تجميع الخطوات في خطوط معالجة فرعية مسماة (`normalize` و`validate`) دون تغيير السلوك، وهذا ما يجعل التركيب أداة تصميم لا مجرد صياغة. والدوال من نوع إلى نفسه، تحت التركيب ومع دالة الهوية عنصرًا محايدًا، تشكّل [المونويد](../المونويد/)، الاسم الجبري لـ«قابل للجمع، بعنصر محايد».

المشاركون:

- **الخطوات**: دوال أحادية، تؤدي كلٌّ منها تحويلًا واحدًا.
- **مؤثر التركيب**: `pipe` أو `flow` أو `compose`، [الدالة عالية الرتبة](../الدالة-عالية-الرتبة/) تأخذ دوالَّ وتُرجع تركيبها.
- **الدالة المركبة**: الدالة الجديدة، التي تسميها وتستدعيها كأي أخرى.
- **المحوّلات**: دوال صغيرة تعيد تشكيل المخرجات أو تثبّت الوسائط الإضافية (كثيرًا عبر [التطبيق الجزئي](../التطبيق-الجزئي/) أو [الكاري](../الكاري/)) حتى تتلاءم الخطوات.

يختلف التركيب عن [الأنابيب والمرشحات](../الأنابيب-والمرشحات/)، النمط المعماري، في الحجم والآلية: يربط Pipes and Filters مكونات مستقلة، كثيرًا عمليات، عبر تدفقات أو طوابير، بينما يحدث تركيب الدوال داخل عملية واحدة عبر استدعاءات دوال عادية. الفكرة واحدة؛ والكلفة وأنماط الإخفاق مختلفة جدًا.

## البنية

```mermaid
flowchart LR
    In["raw CSV line"] --> P[parseCsvLine]
    P --> N[normalize]
    N --> V[validate]
    V --> E["enrichWith(catalog)"]
    E --> Out["Result&lt;OrderLineInput&gt;"]
    subgraph importRow ["importRow = pipe(parseCsvLine, normalize, validate, enrichWith(catalog))"]
        P
        N
        V
        E
    end
```

تتدفق البيانات من اليسار إلى اليمين عبر أربع خطوات. والصندوق هو الدالة المركبة: يرى المستدعون دالة واحدة، `importRow`، من سطر خام إلى نتيجة. ويعيد نموذج الويب استخدام `normalize` و`validate` و`enrichWith(catalog)` في خط معالجة ثانٍ يبدأ من حقول النموذج بدلًا من CSV.

## مثال

أولًا، مساعد `pipe` ذو أنواع. لا تستطيع TypeScript التعبير عن «أي عدد من الدوال تتسلسل أنواعها» في توقيع واحد، فتستخدم المكتبات التحميل الزائد. خمس خطوات تكفي لهذا المثال؛ والمكتبات الحقيقية تذهب أبعد.

```typescript
export function pipe<A, B>(ab: (a: A) => B): (a: A) => B;
export function pipe<A, B, C>(ab: (a: A) => B, bc: (b: B) => C): (a: A) => C;
export function pipe<A, B, C, D>(ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D): (a: A) => D;
export function pipe<A, B, C, D, E>(
  ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E,
): (a: A) => E;
export function pipe<A, B, C, D, E, F>(
  ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E, ef: (e: E) => F,
): (a: A) => F;
export function pipe(...fns: Array<(x: any) => unknown>): (x: unknown) => unknown {
  return (x) => fns.reduce((acc, fn) => fn(acc), x);
}
```

بعض الخطوات قد تخفق. بدلًا من الرمي، تُرجع كل خطوة `Result`، ويرفع مساعد صغير `andThen` خطوة قابلة للإخفاق حتى تتخطى العمل حين تكون خطوة سابقة قد أخفقت. هذه الفكرة وراء [البرمجة الموجهة بالسكك](../البرمجة-الموجهة-بالسكك/).

```typescript
type Result<T> = { ok: true; value: T } | { ok: false; error: string };
const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = <T = never>(error: string): Result<T> => ({ ok: false, error });

const andThen =
  <A, B>(step: (a: A) => Result<B>) =>
  (input: Result<A>): Result<B> =>
    input.ok ? step(input.value) : input;

interface RawLine { sku: string; quantity: string; requestedBy: string }
interface NormalizedLine { sku: string; quantity: number; requestedBy: string }
interface OrderLineInput extends NormalizedLine { unitPriceCents: number; needsApproval: boolean }

const parseCsvLine = (line: string): Result<RawLine> => {
  const cols = line.split(/[,;]/).map((c) => c.trim());
  return cols.length < 2 ? fail(`expected at least 2 columns, got ${cols.length}`)
    : ok({ sku: cols[0], quantity: cols[1], requestedBy: cols[2] ?? "" });
};

const normalize = (raw: RawLine): NormalizedLine => ({
  sku: raw.sku.replace(/\s+/g, "").toUpperCase(),
  quantity: Number(raw.quantity),
  requestedBy: raw.requestedBy.trim(),
});

const validate = (line: NormalizedLine): Result<NormalizedLine> =>
  !/^[A-Z0-9-]{3,20}$/.test(line.sku) ? fail(`invalid SKU "${line.sku}"`)
    : !Number.isInteger(line.quantity) || line.quantity <= 0 ? fail(`invalid quantity for ${line.sku}`)
    : ok(line);

const enrichWith =
  (catalog: ReadonlyMap<string, number>) =>
  (line: NormalizedLine): Result<OrderLineInput> => {
    const unitPriceCents = catalog.get(line.sku);
    return unitPriceCents === undefined
      ? fail(`unknown SKU ${line.sku}`)
      : ok({ ...line, unitPriceCents, needsApproval: line.quantity > 500 });
  };

const map =
  <A, B>(fn: (a: A) => B) =>
  (input: Result<A>): Result<B> =>
    input.ok ? ok(fn(input.value)) : input;
```

الآن كل خط معالجة تعريف، لا إجراء. يتشارك استيراد CSV ونموذج الويب الوسط، ويفحص المترجم كل وصلة:

```typescript
const catalog = new Map<string, number>([["TEA-OOLONG", 1_250], ["MUG-STONE", 1_800]]);

const checkAndPrice = pipe(validate, andThen(enrichWith(catalog)));

const importCsvLine = pipe(parseCsvLine, map(normalize), andThen(checkAndPrice));

const importFormLine = pipe(normalize, checkAndPrice);

console.log(importCsvLine("tea-oolong; 12; Dana"));
// { ok: true, value: { sku: "TEA-OOLONG", quantity: 12, requestedBy: "Dana", unitPriceCents: 1250, needsApproval: false } }
console.log(importCsvLine("MUG STONE,600"));
// { ok: false, error: "unknown SKU MUGSTONE" }
console.log(importFormLine({ sku: "mug-stone", quantity: "2.5", requestedBy: "Lee" }));
// { ok: false, error: "invalid quantity for MUG-STONE" }
```

إن نسيت `map(normalize)` في خط معالجة CSV، يخفق `pipe` في فحص الأنواع، لأن الخطوة التالية تتوقع `Result<NormalizedLine>` و`parseCsvLine` ينتج `Result<RawLine>`. ويُظهر المخرج الثاني أيضًا لماذا تساعد الخطوات المنفصلة: علة «MUG STONE» (هل ينبغي أن تصبح المسافات شرطات بدلًا من أن تختفي؟) سؤال عن `normalize` وحدها، واختبارها لا يحتاج CSV ولا كتالوجًا.

## متى تستخدمه

- حين يكون التحويل طبيعيًا تسلسل خطوات: التحليل، والتطبيع، والتحقق، والإثراء، والتنسيق، والتسلسل.
- حين تظهر الخطوات نفسها في عدة تدفقات بتركيبات مختلفة.
- حين تريد كل خطوة قابلة للاختبار [الدالة النقية](../الدالة-النقية/) صغيرةً والتدفق الكلي مقروءًا قائمةً.
- معالجة البيانات على المجموعات، حيث تستبدل سلسلة `map` و`filter` و`reduce` حلقة بمجمّعات متشابكة (انظر [استبدال الحلقة بخط أنابيب](../استبدال-الحلقة-بخط-أنابيب/)).
- تغليف الدوال بسلوك شامل: `pipe` على دوال مغلفة يطبّق عدة طبقات بأسلوب [المزخرف](../المزخرف/) بترتيب واضح.

## متى لا تستخدمه

- حين تتشارك الخطوات حالة وسيطة كثيرة. فإن احتاجت الخطوة الرابعة مخرجات الخطوات الأولى والثانية والثالثة، فتمرير صف أو كائن متنامٍ عبر خط معالجة أخرق من دالة بمتغيرات محلية.
- حين يتفرع التدفق كثيرًا على النتائج الوسيطة. فخط المعالجة خط؛ وشجرة القرار تُكتب أفضل شيفرةً بعبارات `if`.
- حين يتطلب التركيب دوال محوّلة كثيرة فقط لجعل الأشكال تتلاءم. حين تفوق المحوّلات الخطوات عددًا، فالتجريد يقاومك.
- حين يكون الفريق غير مألوف بالأسلوب ولا يضيف خط المعالجة شيئًا على ثلاثة تصريحات `const` متتالية، وهي تركيب أيضًا ولا تحتاج مساعدًا.
- سلاسل خالية من النقاط مقتضبة لدرجة أن لا أحد يستطيع معرفة ما يتدفق بين الخطوات. انظر [أسلوب عدم ذكر الوسائط](../أسلوب-عدم-ذكر-الوسائط/) لمعرفة أين ذلك الحد.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| كل خطوة صغيرة، ومسماة، وقابلة للاختبار وحدها | تحويل غير مباشر: التدفق في قائمة، والمنطق في مكان آخر |
| خطوط المعالجة سهلة القراءة، وإعادة الترتيب، وإعادة الاستخدام | يعاني استنتاج الأنواع مع الخطوات العامة؛ وقد تحتاج تعليقات أنواع |
| تتيح التجميعية تجميع الخطوات في خطوط فرعية مسماة بحرية | التصحيح أصعب: لا متغيرات محلية للفحص بين الخطوات |
| يفحص المترجم كل اتصال بين الخطوات | تحتاج الأخطاء والخطوات اللاتزامنية آليات إضافية (`Result`، وأنبوب لاتزامني) |
| يشجع على دوال نقية أحادية الغرض | تحد توقيعات `pipe` المحملة زائدًا عدد الخطوات لكل استدعاء |

التوتر المحوري بين الوضوح التصريحي والشفافية التشغيلية. يخبرك خط المعالجة بما يحدث وبأي ترتيب، وهذا ممتاز لفهم التصميم وتغييره. ويخفي القيم الوسيطة، وهذا مزعج حين تصحح العلل في الثانية صباحًا. احتفظ بالاثنين: سمِّ خطوط معالجتك الوسيطة حتى يعني أثر المكدس شيئًا، وأضف خطوة `tap` (دالة تسجّل مدخلها وتُرجعه دون تغيير) حين تحتاج الرؤية بالداخل، وارجع إلى عبارات `const` العادية حين يكون في التدفق قرارات أكثر من الخطوات.

## ملاحظات التنفيذ

- **فضّل من اليسار إلى اليمين.** يُقرأ `pipe` و`flow` بترتيب التنفيذ، وهذا ما تجده معظم الفرق أسهل من `compose` الرياضي.
- **أبقِ الخطوات أحادية.** يعمل التركيب على دوال الوسيط الواحد. استخدم [التطبيق الجزئي](../التطبيق-الجزئي/) أو مصنعًا مثل `enrichWith(catalog)` لتثبيت التهيئة مسبقًا.
- **التركيب اللاتزامني.** للخطوات التي تُرجع وعودًا، اكتب أنبوبًا لاتزامنيًا ينتظر كل خطوة، أو استخدم مكتبة مثل Effect أو fp-ts تنمذج الآثار صراحةً. وخلط الخطوات التزامنية واللاتزامنية في `pipe` تزامني يمرر الوعود بصمت.
- **معالجة الأخطاء.** إما دع الاستثناءات تنتشر (بسيط، لكن كل خطوة قد ترمي) أو استخدم `Result` ومساعدات مثل `andThen` و`map` حتى تكون الإخفاقات قيمًا. ولا تخلط الاثنين داخل خط معالجة واحد.
- **راقب مؤثر الأنبوب.** سيجعل مقترح مؤثر الأنبوب في TC39 (`|>`) التركيب صياغةً بدلًا من شيفرة مكتبة. ليس جزءًا من اللغة بعد، فلا تعتمد عليه بلا مترجم مصدري.
- **صحّح بـ`tap`.** `const tap = <T>(fn: (x: T) => void) => (x: T): T => { fn(x); return x; };` يتيح لك التسجيل بين الخطوات دون كسر السلسلة.

## استخدامات معروفة

- خطوط أنابيب صدفة Unix، حيث يركّب `|` برامج تقرأ الإدخال القياسي وتكتب الإخراج القياسي، أقدم تركيب واسع الاستخدام في البرمجيات.
- `pipe` و`compose` في Ramda، و`flow` و`flowRight` في Lodash، و`pipe` و`flow` في fp-ts.
- أداة `compose` في Redux، المستخدمة لجمع محسّنات المخزن والبرمجيات الوسيطة.
- مؤثر `.` في Haskell ومؤثرا `>>` و`|>` في F#، التي تجعل التركيب جزءًا من الصياغة اليومية.
- تابع `pipe` في RxJS، الذي يركّب المؤثرات على تدفقات قابلة للرصد.

## أنماط ذات صلة

- [الدالة النقية](../الدالة-النقية/): التركيب أكثر أمانًا وقابلية للتوقع حين تكون كل خطوة نقية.
- [الدالة عالية الرتبة](../الدالة-عالية-الرتبة/): `pipe` و`compose` دوالُّ عالية الرتبة.
- [أسلوب عدم ذكر الوسائط](../أسلوب-عدم-ذكر-الوسائط/): تعريف الدوال تركيباتٍ خالصة، دون تسمية وسائطها.
- [الأنابيب والمرشحات](../الأنابيب-والمرشحات/): النظير المعماري، يركّب مكونات مستقلة عبر تدفقات.
- [البرمجة الموجهة بالسكك](../البرمجة-الموجهة-بالسكك/): تركيب خطوات قد تخفق بتوجيه الأخطاء حول الخطوات المتبقية.
- [المزخرف](../المزخرف/): تركيب المغلفات الطريقة الوظيفية لتكديس المزخرفات.
- [استبدال الحلقة بخط أنابيب](../استبدال-الحلقة-بخط-أنابيب/): إعادة الهيكلة التي تحوّل الحلقات إلى عمليات مجموعات مركبة.
- [المونويد](../المونويد/): الجبر الذي يفسر لماذا لا يغيّر تجميع الخطوات المركبة السلوك.

## المراجع وقراءات إضافية

- ويكيبيديا، «Function composition (computer science)». <https://en.wikipedia.org/wiki/Function_composition_(computer_science)>
- ويكيبيديا، «Function composition» (العملية الرياضية). <https://en.wikipedia.org/wiki/Function_composition>
- John Hughes، «Why Functional Programming Matters»، *The Computer Journal* 32(2)، 1989. <https://doi.org/10.1093/comjnl/32.2.98>
- Brian Lonsdorf، *Professor Frisby's Mostly Adequate Guide to Functional Programming*، الفصل 5، «Coding by Composing». <https://github.com/MostlyAdequate/mostly-adequate-guide>
- Scott Wlaschin، «Function composition»، F# for Fun and Profit. <https://fsharpforfunandprofit.com/posts/function-composition/>
- Scott Wlaschin، *Domain Modeling Made Functional*، Pragmatic Bookshelf، 2018. يبني سير عمل استلام طلبات كاملًا بتركيب خطوات ذات أنواع. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Martin Fowler، «Replace Loop with Pipeline»، فهرس Refactoring. <https://refactoring.com/catalog/replaceLoopWithPipeline.html>
- TC39، مقترح «Pipe Operator (|>) for JavaScript». <https://github.com/tc39/proposal-pipeline-operator>
- Kyle Simpson، *Functional-Light JavaScript*، 2017، الفصل 4، «Composing Functions». <https://github.com/getify/Functional-Light-JS>
