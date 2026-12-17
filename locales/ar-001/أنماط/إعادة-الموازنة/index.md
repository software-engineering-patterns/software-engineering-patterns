---
title: إعادة الموازنة
slug: إعادة-الموازنة
category: ai-and-ml
kind: pattern
summary: درّب مصنِّفًا مفيدًا على بيانات شديدة عدم التوازن بتغيير مزيج الفئات الذي يراه النموذج، أو الوزن الذي تحمله كل فئة في الخسارة، أو طريقة صياغة المسألة.
aliases:
  - إعادة الموازنة
  - إعادة التوازن
  - إعادة توازن الفئات
  - معالجة البيانات غير المتوازنة
  - Rebalancing
  - Class rebalancing
  - Imbalanced-data handling
tags:
  - machine-learning
  - classification
  - imbalanced-data
  - training-data
related:
  - إعادة-الصياغة
  - المجموعات-التجميعية
  - التتالي
  - التقييم-المستمر-للنموذج
  - خط-أنابيب-تعلم-الآلة
  - مخزن-الميزات
---
# إعادة الموازنة

## ملخص

إعادة الموازنة عائلة من التقنيات لتدريب المصنِّفات حين تكون فئة نادرة: الاحتيال، والعيوب، والتسرب، والأمراض النادرة. تقلّل عينات الفئة الشائعة، أو تزيد عينات الفئة النادرة أو تصطنعها، أو تثقّل الفئة النادرة أكثر في الخسارة، أو تعيد صياغة المسألة كليًا، ثم تقيّم بمقاييس لا يمكن التحايل عليها بالتنبؤ الدائم بالأغلبية. وإن أُحسن ذلك، يتعلم النموذج كيف تبدو الفئة النادرة بدلًا من أن يتعلم أن تجاهلها آمن.

## أسماء أخرى

إعادة توازن الفئات (Class rebalancing)، ومعالجة البيانات غير المتوازنة (imbalanced-data handling)، وإعادة أخذ العينات (resampling). وللتقنيات المنفردة أسماؤها: تقليل العينات (undersampling أو downsampling)، وزيادة العينات (oversampling أو upsampling)، وSMOTE، وترجيح الفئات، والتعلم الحساس للكلفة.

## الغرض

إعطاء النموذج إشارة كافية عن فئة نادرة لكنها مهمة حتى يتعلم التعرف عليها، مع إبقاء تنبؤاته صادقة بشأن مدى ندرة تلك الفئة فعلًا في الإنتاج.

## المشكلة

تبني نموذج احتيال بطاقات لشركة مدفوعات. تسحب شهرًا من المعاملات: 4.2 مليون مشروعة، و2,900 احتيالية. أي نحو 0.07 في المئة احتيال. تدرّب مصنِّفًا معززًا بالتدرج، فيقول تقرير التحقق دقة 99.93 في المئة. ويسعد الجميع نحو عشر دقائق، حتى يلاحظ أحدهم أن النموذج لا يُعلِّم شيئًا. فالتنبؤ بـ«مشروعة» لكل معاملة يعطي بالضبط تلك الدقة. وهذه مفارقة الدقة، وقد وجد النموذج أكسل طريق إلى خسارة منخفضة.

المشكلة أعمق من مقياس سيئ. فأثناء التدريب، تقود المعاملات المشروعة كل خطوة تدرج تقريبًا. وتسهم حفنة أمثلة الاحتيال بقدر ضئيل في الخسارة الكلية فلا يجد النموذج سببًا لاقتطاع منطقة لها في فضاء الميزات. وحتى حين يتعلم شيئًا، تتجمع درجاته للاحتيال قرب الصفر، ولا تنطلق أبدًا عتبة افتراضية عند 0.5.

تحتاج أن ينتبه النموذج إلى الفئة النادرة، وتحتاج طريقة لقياس ما إذا كان يفعل، وتحتاج أن تعني الدرجات النهائية شيئًا حين يضع فريق المخاطر قاعدة حظر.

## السياق والقوى المؤثرة

- **الفئة النادرة هي المهمة.** تفويت رسم احتيالي يكلف مالًا حقيقيًا؛ وتعليم رسم مشروع يكلف مكالمة دعم وبعض رضا العميل. والكلف غير متناظرة ومعروفة تقريبًا عادةً.
- **البيانات رخيصة في اتجاه واحد فقط.** لديك ملايين أمثلة الأغلبية ولا تستطيع بسهولة الحصول على مزيد من أمثلة الأقلية دون انتظار أشهر.
- **الخسائر المعيارية تعامل كل مثال بالتساوي.** [الإنتروبيا المتقاطعة](https://en.wikipedia.org/wiki/Cross-entropy) المتوسطة على مجموعة بيانات تهيمن عليها الفئة الأكثر شيوعًا.
- **الدقة تكذب.** مع عدم التوازن الشديد، تكافئ الدقة النموذج التافه. و[الدقة والاستدعاء](https://en.wikipedia.org/wiki/Precision_and_recall) (precision and recall)، و[درجة F](https://en.wikipedia.org/wiki/F-score)، والمساحة تحت منحنى الدقة والاستدعاء تقول الحقيقة.
- **إعادة أخذ العينات تشوّه الاحتمالات.** النموذج المدرّب على مزيج 50/50 يعتقد أن الاحتيال شائع، وتبالغ درجاته الخام في الخطر ما لم تصححها.
- **الأمثلة الاصطناعية قد تضلل.** قد تقع عينات الأقلية المستوفاة في مناطق لا يحدث فيها احتيال حقيقي أبدًا، خاصة مع الميزات الفئوية أو عالية الأبعاد.
- **التخلص من البيانات يبدو خاطئًا.** تقليل العينات يتخلص من معظم ما جمعته، وهو ما يكلف معلومات ويستدعي سؤال أي مجموعة فرعية صادف أنك احتفظت بها.

## الحل

غيّر ما يتعلم منه النموذج، أو كم يكلف كل خطأ، أو أي سؤال يجيب عنه. ثم قِس بمقاييس تناسب الأحداث النادرة واختر عتبة التشغيل عمدًا.

الروافع الرئيسية، تقريبًا بالترتيب الذي ينبغي أن تجربها به:

1. **اختر مقياس التقييم الصحيح أولًا.** استخدم الدقة، والاستدعاء، وF1، والمساحة تحت منحنى الدقة والاستدعاء (PR AUC) على مجموعة اختبار تحتفظ بالتوزيع الطبيعي للفئات. ولا تعِد أبدًا توازن مجموعة الاختبار أو التحقق؛ يجب أن تشبه الإنتاج.
2. **ترجيح الفئات.** اضرب خسارة أمثلة الأقلية في وزن، شائعًا `total / (classes * classCount)`. لا شيء يُرمى ولا تظهر بيانات مزيفة. وتدعم معظم المكتبات هذا مباشرة.
3. **تقليل عينات الأغلبية.** احتفظ بكل أمثلة الأقلية وبجزء عشوائي من أمثلة الأغلبية، فتحتوي مجموعة التدريب، مثلًا، 10 في المئة احتيالًا. فيصبح التدريب أسرع ويرى النموذج الاحتيال كثيرًا. ولاستخدام كل البيانات المتخلص منها، درّب عدة نماذج على مجموعات فرعية مختلفة من الأغلبية واجمعها، وهو ما يناسب [المجموعات التجميعية](../المجموعات-التجميعية/) بشكل طبيعي.
4. **زيادة عينات الأقلية.** كرر أمثلة الأقلية، أو اصطنع جديدة. وتنشئ SMOTE (تقنية زيادة عينات الأقلية الاصطناعية) نقاطًا على الخط بين مثال أقلية وأحد جيرانه من الأقلية. واستخدمها بحذر على البيانات الجدولية التي تمزج ميزات فئوية وعددية.
5. **الخسائر البؤرية أو الحساسة للكلفة.** خسائر مثل الخسارة البؤرية (focal loss) تخفض وزن الأمثلة السهلة تلقائيًا، وهو ما يساعد حين تكون فئة الأغلبية سهلة بشكل ساحق.
6. **إعادة الصياغة.** إن كانت الفئة النادرة نادرة للغاية، أو سيئة التعريف، فعاملها [كشفًا للشذوذ](https://en.wikipedia.org/wiki/Anomaly_detection)، أو تنبأ بكمية متصلة (الخسارة المتوقعة بالدولار) وضع عليها عتبة. انظر [إعادة الصياغة](../إعادة-الصياغة/).

المشاركون:

- **أخّاذ العينات**: يبني مجموعة التدريب بتقليل العينات، أو زيادتها، أو كليهما، ويسجّل معدلات أخذ العينات.
- **سياسة الترجيح**: تحسب أوزانًا لكل فئة أو لكل مثال للخسارة.
- **المدرِّب**: يوفّق النموذج على البيانات المعاد توازنها.
- **المعايِر**: يربط الدرجات الخام عائدًا باحتمالات العالم الحقيقي، ملغيًا تحوّل الاحتمال المسبق الذي أدخلته إعادة أخذ العينات.
- **منتقي العتبة**: يختار عتبة القرار على مجموعة تحقق بالتوزيع الطبيعي، باستخدام كلف العمل أو هدف دقة.

## البنية

```mermaid
flowchart LR
    Raw[Raw labeled data, natural class mix] --> Split[Stratified split]
    Split --> Train[Training set]
    Split --> Holdout[Validation and test sets, natural mix]
    Train --> Sampler[Sampler: downsample or upsample]
    Sampler --> Trainer[Trainer with class weights]
    Trainer --> Model[Model]
    Model --> Calibrator[Calibrator: undo prior shift]
    Holdout --> Threshold[Threshold selector]
    Calibrator --> Threshold
    Threshold --> Deploy[Model plus operating threshold]
```

يأتي التقسيم أولًا، وهو طبقي بحيث تحصل كل قسمة على نصيبها العادل من الفئة النادرة. ولا يُعاد أخذ عينات إلا قسمة التدريب. وتُصحَّح درجات النموذج لمعدل أخذ العينات، ثم تُختار العتبة مقابل بيانات محجوزة تشبه الإنتاج. وما يُشحن هو النموذج مع معايرته وعتبته، لأن النموذج بلا عتبته نصف قرار فقط.

## مثال

تعالج وحدة TypeScript هذه عمل جانب البيانات لنموذج الاحتيال: تقسيمًا طبقيًا قابلًا لإعادة الإنتاج، وتقليل عينات المعاملات المشروعة، وأوزان فئات متوازنة، وتصحيح الاحتمال المسبق للدرجات بعد تقليل العينات، واختيار العتبة مقابل هدف دقة. ويُفوَّض التدريب نفسه إلى أي مكتبة تستخدمها.

```typescript
export interface Transaction {
  id: string;
  features: number[];
  isFraud: boolean;
}

export interface ScoredExample {
  score: number;
  isFraud: boolean;
}

// Small seeded PRNG so every experiment can be reproduced exactly.
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], rand: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

// Each class is split separately so the rare class is represented in both parts.
export function stratifiedSplit<T>(
  rows: readonly T[],
  isPositive: (row: T) => boolean,
  testFraction: number,
  rand: () => number,
): { train: T[]; test: T[] } {
  const train: T[] = [];
  const test: T[] = [];
  for (const group of [rows.filter(isPositive), rows.filter((r) => !isPositive(r))]) {
    const shuffled = shuffle(group, rand);
    const cut = Math.round(shuffled.length * testFraction);
    test.push(...shuffled.slice(0, cut));
    train.push(...shuffled.slice(cut));
  }
  return { train: shuffle(train, rand), test };
}

export function downsampleNegatives<T>(
  rows: readonly T[],
  isPositive: (row: T) => boolean,
  targetPositiveShare: number,
  rand: () => number,
): { rows: T[]; negativeKeepRate: number } {
  const positives = rows.filter(isPositive);
  const negatives = rows.filter((r) => !isPositive(r));
  const wantedNegatives = (positives.length * (1 - targetPositiveShare)) / targetPositiveShare;
  const negativeKeepRate = Math.min(1, wantedNegatives / negatives.length);
  const kept = negatives.filter(() => rand() < negativeKeepRate);
  return { rows: shuffle([...positives, ...kept], rand), negativeKeepRate };
}

// The "balanced" heuristic: rarer classes get proportionally larger weights.
export function balancedClassWeights(positives: number, negatives: number): Record<"fraud" | "legit", number> {
  const total = positives + negatives;
  return { fraud: total / (2 * positives), legit: total / (2 * negatives) };
}

// Undo the prior shift: downsampling negatives by rate r inflates the odds by 1/r.
export function correctForDownsampling(score: number, negativeKeepRate: number): number {
  const scaled = score * negativeKeepRate;
  return scaled / (scaled + (1 - score));
}

// Highest-recall threshold that still meets the precision the risk team asked for.
export function chooseThreshold(
  scored: readonly ScoredExample[],
  minPrecision: number,
): { threshold: number; precision: number; recall: number } | undefined {
  const sorted = [...scored].sort((a, b) => b.score - a.score);
  const totalPositives = sorted.filter((s) => s.isFraud).length;
  if (totalPositives === 0) return undefined;

  let truePositives = 0;
  let falsePositives = 0;
  let best: { threshold: number; precision: number; recall: number } | undefined;
  for (const example of sorted) {
    if (example.isFraud) truePositives++;
    else falsePositives++;
    const precision = truePositives / (truePositives + falsePositives);
    const recall = truePositives / totalPositives;
    if (precision >= minPrecision && (best === undefined || recall > best.recall)) {
      best = { threshold: example.score, precision, recall };
    }
  }
  return best;
}
```

وهذه الوحدة في سكربت تدريب. تحتفظ مجموعة الاختبار بمعدل الاحتيال الطبيعي 0.07 في المئة، فالدقة والاستدعاء اللذان تبلّغ عنهما هما ما سيراه فريق المخاطر.

```typescript
interface FraudModel {
  predict(features: number[]): number; // probability of fraud on the training distribution
}

declare function loadTransactions(month: string): Promise<Transaction[]>;
declare function trainGradientBoosting(
  rows: Transaction[],
  options: { classWeights?: Record<"fraud" | "legit", number> },
): Promise<FraudModel>;

const rand = mulberry32(20261101);
const transactions = await loadTransactions("2026-10");
const { train, test } = stratifiedSplit(transactions, (t) => t.isFraud, 0.2, rand);

// Downsample to 10 percent fraud, then weight what imbalance remains.
const { rows: balanced, negativeKeepRate } = downsampleNegatives(train, (t) => t.isFraud, 0.1, rand);
const fraudCount = balanced.filter((t) => t.isFraud).length;
const model = await trainGradientBoosting(balanced, {
  classWeights: balancedClassWeights(fraudCount, balanced.length - fraudCount),
});

// Weighting also shifts scores, so production systems usually fit a
// calibration curve on held-out data instead of relying on the formula alone.
const scored = test.map((t) => ({
  score: correctForDownsampling(model.predict(t.features), negativeKeepRate),
  isFraud: t.isFraud,
}));

const operatingPoint = chooseThreshold(scored, 0.8);
if (!operatingPoint) throw new Error("No threshold reaches 80 percent precision; revisit features");
console.log(
  `Block above ${operatingPoint.threshold.toFixed(4)}: ` +
    `precision ${(operatingPoint.precision * 100).toFixed(1)}%, recall ${(operatingPoint.recall * 100).toFixed(1)}%`,
);
```

التفاصيل المهمة هي التي يسهل الخطأ فيها. يحدث التقسيم قبل أي إعادة أخذ عينات، فلا يتسرب أي مثال احتيال مكرر أو اصطناعي إلى مجموعة الاختبار. ويُعاد معدل أخذ العينات ويُستخدم لاحقًا، لأن درجة من نموذج مدرّب على 10 في المئة احتيال ليست احتمالًا في عالم فيه 0.07 في المئة احتيال. وتأتي العتبة من متطلب عمل («ينبغي أن يكون 80 في المئة على الأقل من المعاملات المحظورة احتيالًا فعلًا») بدلًا من 0.5 الافتراضية.

## متى تستخدمه

- الفئة التي تهمك تشكل بضعة في المئة من البيانات أو أقل، ونموذج خط الأساس يتجاهلها في الغالب.
- تختلف كلف السلبيات الكاذبة والإيجابيات الكاذبة، وتستطيع التعبير عن ذلك الاختلاف أوزانًا أو هدف دقة أو استدعاء.
- التدريب على مجموعة البيانات الكاملة بطيء، وتقليل عينات الأغلبية سيسرّع التجارب دون فقدان كثير من الإشارة.
- تستطيع الاحتفاظ بمجموعة تحقق واختبار بالتوزيع الطبيعي للفئات لقياس الأثر بصدق.
- يحتاج المستهلكون اللاحقون احتمالات معايَرة، وأنت مستعد لتصحيح الدرجات بعد إعادة أخذ العينات.

## متى لا تستخدمه

- عدم التوازن خفيف (مثلًا 30/70) ونموذج بسيط يبلغ أصلًا الاستدعاء المطلوب. فإعادة التوازن تضيف حينها تعقيدًا وسوء معايرة لمكسب قليل.
- لديك أمثلة أقلية قليلة جدًا (بضع عشرات) فلا تستطيع أي إعادة أخذ عينات تعليم النموذج كيف تبدو. اجمع مزيدًا من الوسوم، أو استخدم القواعد، أو أعد الصياغة كشفًا للشذوذ.
- يحتاج مستهلك الدرجات احتمالات خامًا وليس لديك طريقة لمعايرتها بعد ذلك.
- أمثلة الأقلية في معظمها ضجيج وسوم. وزيادة عينات الضجيج تجعل النموذج يتعلم الضجيج.
- تحتاج ترتيبًا فقط (مثلًا، أعلى 100 حالة للمراجعة اليدوية كل يوم). فمقياس ترتيب وميزانية مراجعة ثابتة قد يكفيان دون تغيير مزيج التدريب.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تجعل النموذج يتعلم فعلًا الفئة النادرة بدلًا من تجاهلها | تحوّل الاحتمال المسبق للنموذج، فتبالغ الدرجات الخام في الفئة النادرة حتى تُصحَّح |
| يقلّص تقليل العينات مجموعات التدريب ويسرّع التكرار | يتخلص تقليل العينات من المعلومات ما لم يُجمع مع المجموعات التجميعية |
| أوزان الفئات لا تغيّر شيئًا في البيانات ورخيصة التجربة | الأوزان الكبيرة تجعل التدريب أكثر ضجيجًا وقد تزعزع التحسين |
| زيادة العينات وSMOTE تحفظان كل مثال أغلبية | أمثلة الأقلية المكررة أو الاصطناعية تشجع الإفراط في التخصيص وقد تنشئ نقاطًا غير واقعية |
| تجبرك على اختيار مقاييس وعتبات تعكس الكلف الحقيقية | تضيف معدلات أخذ العينات، والأوزان، والمعايرة إعدادًا يجب أن ينتقل مع النموذج |

التوتر المحوري بين إعطاء الفئة النادرة صوتًا أعلى وإبقاء رؤية النموذج للعالم دقيقة. فكل تقنية إعادة توازن تقول للنموذج كذبة صغيرة عن مدى شيوع الفئة النادرة، وتلك الكذبة تحسّن ما يتعلمه عن الحد بين الفئات. ثم عليك سحب الكذبة وقت الاستدلال، عبر تصحيح الاحتمال المسبق، أو المعايرة، أو عتبة مختارة على بيانات طبيعية. والفرق التي تتخطى تلك الخطوة الثانية تنتهي بنماذج تطلق الإنذار أكثر من اللازم بكثير في الإنتاج.

## ملاحظات التنفيذ

- **قسّم أولًا، وأعد أخذ العينات ثانيًا.** لا تعِد أخذ عينات إلا قسمة التدريب. فإن كان لمثال مكرر أو مولَّد بـSMOTE توأم قريب في مجموعة الاختبار، ستكون مقاييسك متفائلة بشكل جامح.
- **اجعل كل تقسيم طبقيًا.** مع 0.07 في المئة إيجابيات، قد تحتوي قسمة تحقق عشوائية بـ10 في المئة حالات احتيال قليلة جدًا. وتبقي التقسيمات الطبقية، أو التحقق المتقاطع الطبقي، الأعداد مستقرة.
- **فضّل PR AUC على ROC AUC للفئات النادرة.** قد يبدو منحنى [خاصية تشغيل المستقبِل](https://en.wikipedia.org/wiki/Receiver_operating_characteristic) ممتازًا حتى حين تكون الدقة عند العتبات المفيدة ضعيفة، لأن الأغلبية الضخمة تخفف معدل الإيجابيات الكاذبة.
- **سجّل بيانات أخذ العينات الوصفية مع النموذج.** خزّن معدل الاحتفاظ بالسلبيات، وأوزان الفئات، وربط المعايرة بجانب ناتج النموذج حتى يطبّق كود التقديم التصحيح نفسه.
- **تقليل العينات مع المجموعة التجميعية.** درّب N نموذجًا على N مجموعة فرعية منفصلة من الأغلبية، كلٌّ منها مع كل أمثلة الأقلية، وخذ متوسطها. فتستخدم كل البيانات بينما يتدرب كل نموذج بسرعة.
- **اجمعه مع الوعي بالزمن.** أنماط الاحتيال تنجرف. قسّم حسب الزمن (درّب على سبتمبر، واختبر على أكتوبر) وحسب الفئة أيضًا، وراقب نسبة الفئات في الإنتاج بـ[التقييم المستمر للنموذج](../التقييم-المستمر-للنموذج/).
- **اخبزه في خط الأنابيب.** أخذ العينات جزء من التدريب، فمكانه [خط أنابيب تعلم الآلة](../خط-أنابيب-تعلم-الآلة/) القابل لإعادة الإنتاج، ببذرة ثابتة.

## استخدامات معروفة

- تكشف scikit-learn `class_weight="balanced"` في مقدِّرات كثيرة، باستخدام صيغة الترجيح نفسها كما في المثال أعلاه.
- توفر مكتبة imbalanced-learn تقليل العينات وزيادتها عشوائيًا، وSMOTE وتنويعاتها، ومصنِّفات تجميعية متوازنة تتصل بخطوط أنابيب scikit-learn.
- تقبل Keras وسيط `class_weight` في `Model.fit`، وتقدم XGBoost `scale_pos_weight` لعدم التوازن الثنائي.
- قُدّمت الخسارة البؤرية لكشف الكائنات الكثيف، حيث تفوق مناطق الخلفية الكائنات عددًا بفارق هائل، وهي الآن شائعة في مكتبات الكشف.
- توصي Machine Learning Crash Course من Google بتقليل العينات مع رفع الوزن لمجموعات البيانات غير المتوازنة.

## أنماط ذات صلة

- [إعادة الصياغة](../إعادة-الصياغة/): حين لا تستطيع إعادة التوازن المساعدة، حوّل مصنِّف الفئة النادرة إلى كشف شذوذ أو انحدار على الكلفة المتوقعة.
- [المجموعات التجميعية](../المجموعات-التجميعية/): تقترن بشكل طبيعي مع تقليل العينات، فيرى كل عضو مجموعة فرعية مختلفة من الأغلبية.
- [التتالي](../التتالي/): إجابة أخرى عن الحالات النادرة، يوجّه المدخلات غير العادية إلى نموذج متخصص بدلًا من إعادة ترجيح نموذج واحد.
- [التقييم المستمر للنموذج](../التقييم-المستمر-للنموذج/): يراقب ما إذا كانت نسبة الفئات والاستدعاء في الإنتاج ما زالا يطابقان ما دربت عليه.
- [خط أنابيب تعلم الآلة](../خط-أنابيب-تعلم-الآلة/): حيث يعمل أخذ العينات، والترجيح، والمعايرة بشكل قابل لإعادة الإنتاج في كل إعادة تدريب.
- [مخزن الميزات](../مخزن-الميزات/): يوفر ميزات متسقة للتدريب والتقديم، وهو ما يهم أكثر حين تكون إشارة الفئة النادرة شحيحة.

## المراجع وقراءات إضافية

- Valliappa Lakshmanan وSara Robinson وMichael Munn، *Machine Learning Design Patterns*، O'Reilly Media، 2020، الفصل 3، «Rebalancing». <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Nitesh V. Chawla وKevin W. Bowyer وLawrence O. Hall وW. Philip Kegelmeyer، «SMOTE: Synthetic Minority Over-sampling Technique»، *Journal of Artificial Intelligence Research* 16، 2002. <https://doi.org/10.1613/jair.953>
- Haibo He وEdwardo A. Garcia، «Learning from Imbalanced Data»، *IEEE Transactions on Knowledge and Data Engineering* 21(9)، 2009. <https://doi.org/10.1109/TKDE.2008.239>
- Tsung-Yi Lin وPriya Goyal وRoss Girshick وKaiming He وPiotr Dollár، «Focal Loss for Dense Object Detection»، ICCV 2017. <https://arxiv.org/abs/1708.02002>
- Gary King وLangche Zeng، «Logistic Regression in Rare Events Data»، *Political Analysis* 9(2)، 2001.
- Google، Machine Learning Crash Course، «Imbalanced datasets». <https://developers.google.com/machine-learning/crash-course/overfitting/imbalanced-datasets>
- Guillaume Lemaître وFernando Nogueira وChristos K. Aridas، «Imbalanced-learn: A Python Toolbox to Tackle the Curse of Imbalanced Datasets in Machine Learning»، *Journal of Machine Learning Research* 18، 2017. التوثيق: <https://imbalanced-learn.org/stable/>
- Wikipedia، «Oversampling and undersampling in data analysis». <https://en.wikipedia.org/wiki/Oversampling_and_undersampling_in_data_analysis>
