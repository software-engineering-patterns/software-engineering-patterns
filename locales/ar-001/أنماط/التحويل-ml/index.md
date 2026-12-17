---
title: التحويل (ML)
slug: التحويل-ml
category: ai-and-ml
kind: pattern
summary: أبقِ تحويلات ميزات النموذج ناتجًا صريحًا ذا إصدار، يُوفَّق مرة واحدة على بيانات التدريب ويُطبَّق بشكل متطابق أثناء التدريب والتقديم.
aliases:
  - التحويل
  - ناتج المعالجة المسبقة
  - دالة التحويل
  - خط أنابيب المعالجة المسبقة الموفَّق
  - Transform
  - Preprocessing Artifact
  - Transform Function
  - Fitted Preprocessing Pipeline
tags:
  - machine-learning
  - mlops
  - reproducibility
  - training-serving-skew
related:
  - مخزن-الميزات
  - خط-أنابيب-تعلم-الآلة
  - دالة-الخدمة-عديمة-الحالة
  - تقاطع-الميزات
  - الميزة-المجزّأة
  - إصدارات-النماذج
  - التقييم-المستمر-للنموذج
---
# التحويل (ML)

## ملخص

يفصل نمط التحويل المدخلات الخام التي يرسلها المستدعي عن الميزات المهندَسة التي يستهلكها النموذج، ويلتقط الربط بينهما ناتجًا من الدرجة الأولى. والإحصاءات التي يحتاجها الربط (المتوسطات، والمفردات، وحدود الفئات) تُحسب مرة واحدة من بيانات التدريب، وتُحفظ مع النموذج، ويُعاد استخدامها حرفيًا وقت التنبؤ. ويُنشر النموذج وتحويله وحدةً واحدة، فلا يستطيع مسار التقديم الانجراف عن مسار التدريب.

## أسماء أخرى

ناتج المعالجة المسبقة (Preprocessing artifact)، أو خط أنابيب المعالجة المسبقة الموفَّق (fitted preprocessing pipeline)، أو دالة التحويل (transform function). وتسمي TensorFlow Extended (TFX) تنفيذها tf.Transform؛ وتكشفه BigQuery ML عبارةَ `TRANSFORM` في `CREATE MODEL`.

## الغرض

إزالة [الانحراف بين التدريب والتقديم](https://developers.google.com/machine-learning/guides/rules-of-ml) الناتج عن معالجة مسبقة تختلف بين المكان الذي يُدرَّب فيه النموذج والمكان الذي يُستخدم فيه، وجعل كل نموذج قابلًا لإعادة الإنتاج من مدخلاته الخام.

## المشكلة

يدرّب فريق المدفوعات لديك نموذج احتيال بـPython. ويفعل دفتر ملاحظات التدريب اثني عشر شيئًا بالمعاملة الخام قبل أن يراها النموذج: يطبّق تحويلًا لوغاريتميًا على المبلغ، ويوحّده بمتوسط مجموعة التدريب وانحرافها المعياري، ويربط رمز فئة التاجر عبر مفردات من أكثر 500 رمز شيوعًا، ويقسّم عمر حساب العميل إلى فئات، ويشتق «ساعة اليوم في المنطقة الزمنية المحلية للعميل».

يُشحن النموذج إلى خدمة TypeScript تمنح المعاملات درجات عند الدفع. ويعيد مهندس واجهة خلفية تنفيذ المعالجة المسبقة بقراءة دفتر الملاحظات. وبعد ثلاثة أشهر، تنخفض الدقة ولا أحد يستطيع قول السبب. ويكشف التحقيق أن الخدمة تحسب الساعة بالتوقيت العالمي المنسق لا بالتوقيت المحلي، وأن المفردات أُعيد توليدها من بيانات الأسبوع الماضي وصارت تربط الرموز بفهارس مختلفة، وأن التوحيد يستخدم متوسطًا ثبّته أحدهم في الكود من تشغيل تدريب سابق. كل خلل صغير. ومجتمعةً تعني أن النموذج يرى وقت التقديم مدخلات لا تشبه أبدًا ما تدرّب عليه.

هذا ابن العم الأهدأ لـ[انجراف المفهوم](https://en.wikipedia.org/wiki/Concept_drift): لم يتغير العالم، بل تغير كودك. ويدرجه Sculley وزملاؤه ضمن الديون التقنية الخفية لأنظمة تعلم الآلة، وهو من أشيع أسباب النموذج الممتاز دون اتصال والمتواضع في الإنتاج.

## السياق والقوى المؤثرة

- **المدخلات الخام ليست ميزات.** يرسل المستدعون معاملات، لا درجات معيارية. ويجب أن يسد أحد الفجوة بينهما، في كل مرة.
- **بعض التحويلات ذات حالة.** يحتاج التوحيد متوسطًا؛ ويحتاج الترميز الأحادي الساخن مفردات؛ ويحتاج التقسيم بالكميات حدودًا. وتأتي تلك الحالة من بيانات التدريب ويجب تجميدها مع النموذج.
- **كثيرًا ما يعمل التدريب والتقديم بلغات وبيئات مختلفة.** مهمة دفعية بـPython، وخدمة منخفضة زمن الاستجابة بـTypeScript أو Go، وتطبيق جوال على هاتف.
- **النماذج يُعاد تدريبها.** قد تحسب كل إعادة تدريب إحصاءات جديدة. وخلط النموذج الجديد بالإحصاءات القديمة، أو العكس، إخفاق صامت.
- **ينبغي أن يبقى العملاء بسطاء.** إن اضطر كل مستدعٍ إلى المعالجة المسبقة، استطاع كل مستدعٍ أن يخطئ فيها.
- **بعض الميزات تحتاج سياقًا لا يملكه النموذج.** إنفاق العميل في 30 يومًا يأتي من قاعدة بيانات، لا من الطلب؛ وتلك مسألة استرجاع ميزات، لا تحويل.

## الحل

قسّم المعالجة المسبقة إلى مرحلتين وغلّف النتيجة.

1. **التحليل**: تمريرة كاملة على بيانات التدريب تحسب الحالة التي يحتاجها كل تحويل (الإحصاءات، والمفردات، والحدود). وتعمل مرة واحدة لكل تشغيل تدريب.
2. **التحويل**: دالة نقية تربط مدخلًا خامًا واحدًا إضافة إلى تلك الحالة المجمّدة بمتجه ميزات النموذج. ويشغّلها خط أنابيب التدريب على كل مثال؛ ويشغّلها مسار التقديم على كل طلب.

تُحفظ الحالة المجمّدة ومنطق التحويل ناتجًا، ذا إصدار مع أوزان النموذج، ويُحمَّلان معًا وقت التقديم. ويرسل المستدعون مدخلات خامًا؛ وتفعل حزمة النموذج البقية.

المشاركون:

- **مخطط المدخل الخام**: ما يرسله المستدعون، يُتحقق منه عند الحد.
- **المحلِّل**: يحسب حالة التحويل من مجموعة التدريب.
- **حالة التحويل**: المخرج المسلسَل للمحلِّل، غير قابل للتغيير بعد كتابته.
- **دالة التحويل**: نقية، وحتمية، يتشاركها التدريب والتقديم.
- **حزمة النموذج**: حالة التحويل، وإصدار دالة التحويل، وأوزان النموذج، تُنشر وحدةً واحدة.

## البنية

```mermaid
flowchart TB
  subgraph Training
    D[(raw training data)] --> A[analyze: compute stats, vocab, boundaries]
    A --> S[transform state v42]
    D --> T1[transform]
    S --> T1
    T1 --> TR[train model]
    TR --> W[weights v42]
  end
  S --> B[[model bundle v42]]
  W --> B
  subgraph Serving
    R[raw request] --> T2[transform]
    B --> T2
    T2 --> M[model v42]
    B --> M
    M --> O[prediction]
  end
```

لا يعمل المحلِّل إلا أثناء التدريب. ويعمل كود التحويل نفسه في الرسمين الفرعيين، قارئًا الحالة نفسها من الحزمة. ولأن الحالة والأوزان تتشاركان إصدارًا، لا يستطيع نشر أبدًا أن يقرن نموذجًا بإحصاءات غيره.

## مثال

تحمّل خدمة الاحتيال أدناه حزمة تحتوي حالة التحويل وأوزان النموذج. ويعيش المحلِّل والتحويل في حزمة مشتركة تستخدمها مهمة التدريب (المكتوبة هنا أيضًا بـTypeScript للتوضيح) وخدمة الدفع.

```typescript
type RawTransaction = {
  amountCents: number;
  merchantCategoryCode: string;
  accountOpenedAt: string; // ISO 8601
  occurredAt: string; // ISO 8601
  customerTimeZone: string; // IANA name, for example "America/Chicago"
};

type TransformState = {
  version: string;
  logAmountMean: number;
  logAmountStd: number;
  mccVocabulary: string[]; // index 0 is reserved for out-of-vocabulary
  accountAgeBoundariesDays: number[];
};

// Analyze phase: runs once, over the training set.
function analyze(rows: readonly RawTransaction[], version: string): TransformState {
  const logAmounts = rows.map((r) => Math.log1p(r.amountCents / 100));
  const mean = logAmounts.reduce((a, b) => a + b, 0) / logAmounts.length;
  const variance = logAmounts.reduce((a, b) => a + (b - mean) ** 2, 0) / logAmounts.length;

  const counts = new Map<string, number>();
  for (const r of rows) counts.set(r.merchantCategoryCode, (counts.get(r.merchantCategoryCode) ?? 0) + 1);
  const topCodes = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 500)
    .map(([code]) => code);

  return {
    version,
    logAmountMean: mean,
    logAmountStd: Math.sqrt(variance) || 1,
    mccVocabulary: ['<oov>', ...topCodes],
    accountAgeBoundariesDays: [7, 30, 90, 365, 1825],
  };
}

function localHour(isoInstant: string, timeZone: string): number {
  const formatted = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    hourCycle: 'h23',
    timeZone,
  }).format(new Date(isoInstant));
  return Number(formatted);
}

// Transform phase: pure and deterministic, shared by training and serving.
function transform(raw: RawTransaction, state: TransformState): Float32Array {
  const z = (Math.log1p(raw.amountCents / 100) - state.logAmountMean) / state.logAmountStd;

  const mccIndex = Math.max(0, state.mccVocabulary.indexOf(raw.merchantCategoryCode));

  const ageDays = (Date.parse(raw.occurredAt) - Date.parse(raw.accountOpenedAt)) / 86_400_000;
  const ageBucket = state.accountAgeBoundariesDays.findIndex((b) => ageDays < b);

  const hour = localHour(raw.occurredAt, raw.customerTimeZone);
  const angle = (2 * Math.PI * hour) / 24;

  return Float32Array.from([
    z,
    mccIndex,
    ageBucket === -1 ? state.accountAgeBoundariesDays.length : ageBucket,
    Math.sin(angle),
    Math.cos(angle),
  ]);
}

// Serving: the bundle travels as one artifact.
type ModelBundle = {
  transform: TransformState;
  predict: (features: Float32Array) => number; // returns fraud probability
};

class FraudScorer {
  constructor(private readonly bundle: ModelBundle) {}

  score(raw: RawTransaction): { probability: number; modelVersion: string } {
    const features = transform(raw, this.bundle.transform);
    return {
      probability: this.bundle.predict(features),
      modelVersion: this.bundle.transform.version,
    };
  }
}

// Usage with a stand-in model; in production, predict wraps the trained weights.
const trainingRows: RawTransaction[] = [
  { amountCents: 4_250, merchantCategoryCode: '5411', accountOpenedAt: '2023-01-04T00:00:00Z', occurredAt: '2026-02-10T17:30:00Z', customerTimeZone: 'America/Chicago' },
  { amountCents: 129_900, merchantCategoryCode: '5732', accountOpenedAt: '2026-02-01T00:00:00Z', occurredAt: '2026-02-10T03:12:00Z', customerTimeZone: 'America/Chicago' },
];
const state = analyze(trainingRows, 'fraud-2026-02-14');
const scorer = new FraudScorer({
  transform: state,
  predict: (f) => 1 / (1 + Math.exp(-(0.8 * f[0] - 0.3 * f[2] - 2))),
});

console.log(scorer.score({
  amountCents: 89_000,
  merchantCategoryCode: '5732',
  accountOpenedAt: '2026-02-08T00:00:00Z',
  occurredAt: '2026-02-12T09:45:00Z',
  customerTimeZone: 'America/New_York',
}));
```

لاحظ ما لا تحتويه خدمة الدفع: لا متوسطات، ولا مفردات، ولا منطق مناطق زمنية خاص بها. إنها تحمّل حزمة واحدة وتستدعي `score`. وحين يضيف فريق التدريب ميزة، يغيّرون `transform`، ويعيدون التدريب، ويشحنون حزمة جديدة؛ ولا يتغير كود الخدمة. وفي بيئة متعددة اللغات، يأتي الأثر نفسه من تصدير التحويل إلى رسم النموذج نفسه (tf.Transform، أو عوامل المعالجة المسبقة في ONNX) أو من تغليف النموذج والتحويل في حاوية تقديم واحدة.

## متى تستخدمه

- أي نموذج تحتاج مدخلاته معالجة مسبقة تتجاوز «مرّر الرقم الخام كما هو»، وهو عمليًا كل نموذج تقريبًا.
- يعمل التدريب والتقديم في قواعد كود، أو لغات، أو فرق مختلفة.
- تعتمد المعالجة المسبقة على إحصاءات محسوبة من بيانات التدريب، مثل التوحيد، أو المفردات، أو فئات الكميات.
- تعيد التدريب على جدول وتحتاج أن يحمل كل نموذج بالضبط الإحصاءات التي دُرّب بها.
- يستدعي عدة عملاء (ويب، وجوال، ودفعي) النموذج نفسه وتريدهم أن يرسلوا مدخلات خامًا فقط.

## متى لا تستخدمه

- تعتمد الميزة على بيانات خارج الطلب، مثل إنفاق العميل مدى الحياة؛ فمكانها [مخزن الميزات](../مخزن-الميزات/)، ويستهلك التحويل مخرجه.
- التحويل مكلف ومشترك بين نماذج كثيرة (مثل مرمِّز نصوص كبير)؛ فحسابه مرة واحدة في المنبع وتخزين النتيجة قد يكون أرخص من تضمينه في كل نموذج.
- تحليل مؤقت لا يغادر فيه النموذج دفتر الملاحظات أبدًا. أبقه بسيطًا حتى يعتمد عليه شيء.
- تنظيف بيانات خالص ينطبق على كل مستهلكي مجموعة بيانات، مثل إصلاح السجلات المشوهة. فمكانه خط أنابيب البيانات، لا التحويل الخاص بنموذج.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يزيل مصدرًا رئيسيًا للانحراف بين التدريب والتقديم | يجب أن يعمل كود التحويل في بيئة التقديم، وهو ما قد يقيّد اللغة أو المكتبات |
| النموذج والمعالجة المسبقة يتشاركان الإصدار؛ والتراجعات ذرية | يتضمن زمن استجابة التقديم كلفة التحويل |
| يرسل العملاء بيانات خامًا ويبقون بسطاء | تضيف تمريرة التحليل مسحًا كاملًا لبيانات التدريب |
| قابل لإعادة الإنتاج: يمكن إعادة بناء أي نموذج من البيانات الخام | التحويلات الثقيلة المكررة عبر النماذج تهدر الحساب |
| يجعل عقد الميزات صريحًا وقابلًا للاختبار | يحتاج التصحيح أدوات تعرض المدخل الخام، والميزات، والتنبؤ معًا |

التوتر المحوري بين وضع المنطق قريبًا من النموذج ومشاركته على نطاق واسع. ربط التحويل بالنموذج يعطيك الاتساق والإصدارات الذرية. ودفع التحويلات إلى المنبع في خطوط أنابيب مشتركة أو مخزن ميزات يعطيك إعادة الاستخدام وزمن استجابة أقل في التقديم، على حساب ناتج ثانٍ يجب أن يتطابق إصداره. وقاعدة جيدة: التحويلات التي تعتمد على بيانات تدريب النموذج (الإحصاءات، والمفردات) مكانها تحويل النموذج؛ والميزات التي تعتمد على العالم (المجمّعات، وعمليات البحث) مكانها مخزن مشترك.

## ملاحظات التنفيذ

- **اجعل التحويل نقيًا.** لا قراءات للساعة، ولا عشوائية، ولا استدعاءات شبكة. مرّر الوقت الحالي في المدخل الخام إن احتجته.
- **جمّد الترتيب وفك التعادل.** يجب أن يكون ترتيب المفردات حتميًا، كما في فك التعادل بـ`localeCompare` أعلاه، وإلا أنتج تحليلان للبيانات نفسها فهارس مختلفة.
- **احجز خانة لما هو خارج المفردات.** الفئات المجهولة وقت التقديم يقين، لا حالة حدية.
- **الاختبارات الذهبية.** شغّل تحويل جانب التدريب على عينة ثابتة، وخزّن المخرجات، وتأكد من أن تحويل جانب التقديم ينتج متجهات متطابقة. وشغّل ذلك في التكامل المستمر لكل تغيير في أي من الجانبين.
- **سجّل المدخلات الخام والميزات.** تسجيل الميزات المحسوبة عند التقديم يتيح لـ[التقييم المستمر للنموذج](../التقييم-المستمر-للنموذج/) مقارنة توزيعات التقديم بتوزيعات التدريب والتقاط الانحراف مبكرًا.
- **أعطِ الحالة إصدارًا مع الأوزان.** خزّنهما في المجلد نفسه أو مدخل السجل نفسه؛ انظر [إصدارات النماذج](../إصدارات-النماذج/).
- **التنويعات.** ضمّن التحويل في رسم النموذج (طبقات المعالجة المسبقة في Keras، أو tf.Transform)، أو استخدم كائن خط أنابيب موفَّقًا (`Pipeline` في scikit-learn مع `ColumnTransformer`)، أو صرّح به في SQL (`TRANSFORM` في BigQuery ML).

## استخدامات معروفة

- يقسّم tf.Transform في TensorFlow Extended المعالجة المسبقة إلى مرحلتي تحليل وتحويل ويصدّر النتيجة جزءًا من رسم التقديم.
- تخزن عبارة `CREATE MODEL ... TRANSFORM` في BigQuery ML المعالجة المسبقة مع النموذج وتعيد تطبيقها تلقائيًا وقت التنبؤ.
- يحزم `Pipeline` و`ColumnTransformer` في scikit-learn المعالجة المسبقة الموفَّقة مع مقدِّر حتى يعالج كائن واحد مخلَّل (pickled) الاثنين.
- لطبقات المعالجة المسبقة في Keras مثل `Normalization` و`StringLookup` طريقة `adapt` تحسب الحالة من البيانات وتحفظها داخل النموذج.

## أنماط ذات صلة

- [مخزن الميزات](../مخزن-الميزات/): يخزن الميزات التي تعتمد على بيانات خارجية ويقدمها؛ ويكمّل التحويل، الذي يعالج المعالجة المسبقة المحلية للطلب.
- [خط أنابيب تعلم الآلة](../خط-أنابيب-تعلم-الآلة/): ينسّق خطوات التحليل، والتحويل، والتدريب ويسجّل نواتجها.
- [دالة الخدمة عديمة الحالة](../دالة-الخدمة-عديمة-الحالة/): غلاف التقديم الذي يقبل مدخلًا خامًا ويشغّل التحويل والنموذج المحزومين.
- [تقاطع الميزات](../تقاطع-الميزات/) و[الميزة المجزّأة](../الميزة-المجزّأة/): تحويلات نموذجية يجب أن يتطابق تعريفها الدقيق بين التدريب والتقديم.
- [إصدارات النماذج](../إصدارات-النماذج/): تعامل حالة التحويل والأوزان وحدةً واحدة ذات إصدار.
- [التقييم المستمر للنموذج](../التقييم-المستمر-للنموذج/): يكشف الانحراف الذي يسببه تحويل مفقود أو غير متطابق.

## المراجع وقراءات إضافية

- Valliappa Lakshmanan وSara Robinson وMichael Munn، *Machine Learning Design Patterns*، O'Reilly Media، 2020. يصف التحويل ضمن أنماط قابلية إعادة الإنتاج. <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- D. Sculley وآخرون، «Hidden Technical Debt in Machine Learning Systems»، Advances in Neural Information Processing Systems 28، 2015. <https://papers.nips.cc/paper/5656-hidden-technical-debt-in-machine-learning-systems>
- Martin Zinkevich، «Rules of Machine Learning: Best Practices for ML Engineering»، Google for Developers. <https://developers.google.com/machine-learning/guides/rules-of-ml>
- TensorFlow، «Get started with TensorFlow Transform». <https://www.tensorflow.org/tfx/transform/get_started>
- توثيق scikit-learn، «Pipelines and composite estimators». <https://scikit-learn.org/stable/modules/compose.html>
- Google Cloud، «Feature preprocessing with the TRANSFORM clause»، توثيق BigQuery ML. <https://cloud.google.com/bigquery/docs/bigqueryml-transform>
- Wikipedia، «Data preprocessing». <https://en.wikipedia.org/wiki/Data_preprocessing>
- Wikipedia، «Feature scaling». <https://en.wikipedia.org/wiki/Feature_scaling>
