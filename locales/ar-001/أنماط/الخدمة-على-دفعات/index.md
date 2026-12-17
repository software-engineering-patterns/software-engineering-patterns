---
title: الخدمة على دفعات
slug: الخدمة-على-دفعات
category: ai-and-ml
kind: pattern
summary: شغّل نموذجًا على مجموعة بيانات كبيرة وفق جدول، باستخدام بنية تحتية موزعة لمعالجة البيانات، وخزّن التنبؤات حتى تستطيع التطبيقات البحث عنها بدلًا من استدعاء النموذج.
aliases:
  - الخدمة على دفعات
  - التنبؤ الدفعي
  - الاستدلال دون اتصال
  - التنبؤات المحسوبة مسبقًا
  - Batch Serving
  - Batch prediction
  - Offline inference
  - Precomputed predictions
tags:
  - machine-learning
  - model-serving
  - batch-processing
  - data-pipelines
related:
  - دالة-الخدمة-عديمة-الحالة
  - التنبؤات-على-مرحلتين
  - خط-أنابيب-تعلم-الآلة
  - مخزن-الميزات
  - معمارية-لامدا
  - العرض-المجسّد
  - المستهلكون-المتنافسون
  - التقييم-المستمر-للنموذج
---
# الخدمة على دفعات

## ملخص

تمنح الخدمة على دفعات درجات لسجلات كثيرة دفعة واحدة، بشكل غير متزامن، باستخدام البنية التحتية الموزعة نفسها التي تستخدمها لمهام البيانات الكبيرة. فبدلًا من الإجابة عن طلب واحد في كل مرة، تقرأ مهمة مجدولة ملايين المدخلات، وتشغّل النموذج عليها بالتوازي، وتكتب التنبؤات في جدول أو مخزن. ثم تقرأ التطبيقات النتائج المحسوبة مسبقًا ببحث بسيط، سريع ورخيص، على حساب تنبؤات ليست أحدث من آخر تشغيل.

## أسماء أخرى

التنبؤ الدفعي (Batch prediction)، والاستدلال دون اتصال (offline inference)، ومنح الدرجات بالجملة (bulk scoring)، والتنبؤات المحسوبة مسبقًا (precomputed predictions). وتبيعها المنصات السحابية باسم «batch transform»، أو «batch endpoints»، أو «batch prediction jobs».

## الغرض

إنتاج تنبؤات لمجموعة كبيرة من المدخلات بكفاءة واقتصاد حين لا يحتاج أي مستدعٍ إجابة فورية، بتشغيل الاستدلال مهمةَ [معالجة دفعية](https://en.wikipedia.org/wiki/Batch_processing) وتخزين النتائج لاستخدام لاحق.

## المشكلة

تريد شركة اشتراكات درجة تسرب لكل عميل من عملائها الستة ملايين. يستخدم فريق الاحتفاظ الدرجات كل صباح لاختيار من يتلقى مكالمة، وتستخدمها منصة البريد لاختيار تنويعات الحملات، ويبني فريق التحليلات لوحات معلومات أسبوعية منها. والنموذج يعمل أصلًا نقطةَ نهاية متصلة لتطبيق الدعم.

الخطة الأولى المرور على جدول العملاء واستدعاء نقطة النهاية المتصلة مرة لكل عميل. وبـ20 جزءًا من الثانية لكل استدعاء وبضع مئات من الطلبات المتزامنة، يستغرق ذلك ساعات، وينافس الحركة في الوقت الحقيقي من تطبيق الدعم، ويطلق التوسع التلقائي إلى عشرات النسخ في الثانية صباحًا، ويفشل في المنتصف حين تُعاد تشغيل نسخة، بلا سجل لأي العملاء مُنحوا درجات. وفي الأثناء، تستدعي منصة البريد نقطة النهاية بنفسها للعملاء أنفسهم، فتُحسب الدرجة نفسها مرتين يوميًا بلا سبب.

لا أحد هنا يحتاج درجة في أقل من 100 جزء من الثانية. يحتاجون كل الدرجات الستة ملايين بحلول السابعة صباحًا، محسوبة باتساق بإصدار نموذج واحد، بأقل كلفة ممكنة.

## السياق والقوى المؤثرة

- **الإنتاجية أهم من زمن الاستجابة.** الهدف إنهاء ملايين التنبؤات قبل موعد نهائي، لا الإجابة عن أي منها بسرعة.
- **معظم المدخلات تتغير ببطء.** ميزات العملاء، وفهارس المنتجات، وتواريخ المستخدمين تتغير يوميًا، لا كل ثانية، فتنبؤ الأمس ما زال جيدًا عادةً.
- **البنية التحتية المتصلة الأداة الخطأ.** نقاط النهاية بالطلب والاستجابة محسَّنة لزمن الاستجابة، وتحمل كلفة إضافية لكل طلب، وتتشاركها الحركة التفاعلية.
- **منصات البيانات مبنية للعمل بالجملة.** تقرأ المحركات الموزعة الجداول الضخمة، وتقسّمها، وتكتبها بكفاءة وتتعافى من إخفاقات العمّال.
- **الاتساق عبر المستهلكين.** ينبغي أن ترى عدة فرق الدرجة نفسها للعميل نفسه في اليوم نفسه.
- **بعض التنبؤات مطلوبة لمدخلات لم يرها أحد بعد.** لا تستطيع الدفعة منح درجات إلا لما يوجد عند تشغيلها؛ فيسقط العملاء الجدد أو العناصر الجديدة في الفجوات.
- **المهام تفشل في المنتصف.** يجب أن تكون المهمة الطويلة قابلة لإعادة التشغيل دون تكرار النتائج أو إفسادها.

## الحل

عامل الاستدلال خطوة أخرى في خط أنابيب بيانات. وفق جدول، أو حين تصل بيانات جديدة، تقوم مهمة دفعية بما يلي:

1. تقرأ المجموعة الكاملة من المدخلات المراد منحها درجات (أو تلك التي تغيرت فقط) من المستودع أو بحيرة البيانات.
2. تقسّمها وتشغّل النموذج على كل قسم بالتوازي، باستخدام دفعات كبيرة للاستفادة القصوى من كل معالج أو GPU.
3. تكتب التنبؤات مفتاحها معرّف المدخل، موسومة بإصدار النموذج ومعرّف التشغيل، في مخزن.
4. تتحقق من التشغيل (أعداد الصفوف، وتوزيع الدرجات) ثم تنشره، فينتقل المستهلكون إلى النتائج الجديدة ذريًا.

لا يعود المستهلكون يستدعون النموذج. بل يبحثون عن التنبؤ المخزن بالمفتاح، وهو قراءة من قاعدة بيانات. وللمدخلات المفقودة من الدفعة، إما يستخدمون قيمة افتراضية، أو يستدعون نموذجًا متصلًا [بديلًا احتياطيًا](../البديل-الاحتياطي/)، أو ينتظرون التشغيل التالي.

المشاركون:

- **المجدول أو المُطلِق**: يبدأ المهمة يوميًا، أو كل ساعة، أو حين تكون بيانات المنبع جاهزة.
- **قارئ المدخلات**: يقرأ الميزات على نطاق واسع، كثيرًا من الجداول دون اتصال في [مخزن الميزات](../مخزن-الميزات/) للبقاء متسقًا مع التدريب.
- **عمّال منح الدرجات**: يحمّلون النموذج مرة ويمنحون الأقسام درجات بدفعات كبيرة، بالتوازي. وتوزيع الأقسام عبر العمّال تطبيق لـ[المستهلكون المتنافسون](../المستهلكون-المتنافسون/).
- **مخزن التنبؤات**: جدول، أو مخزن مفتاح وقيمة، أو فهرس بحث يحمل النتائج بمفتاح معرّف المدخل.
- **الناشر**: يتحقق من تشغيل مكتمل ويرقّيه ذريًا، فلا يرى القراء أبدًا نتيجة نصف مكتوبة.
- **المستهلكون**: التطبيقات والمحللون الذين يقرأون التنبؤات المخزنة.

مخزن التنبؤات فعليًا [عرض مجسّد](../العرض-المجسّد/) لـ«النموذج مطبّقًا على البيانات الحالية». ومثل أي عرض مجسّد، يقايض الحداثة بسرعة القراءة.

## البنية

```mermaid
flowchart LR
    Scheduler[Scheduler: daily at 02:00] --> Job[Batch scoring job]
    Warehouse[(Data warehouse: customer features)] --> Job
    Registry[(Model registry)] --> Job
    Job --> W1[Worker: partition 1]
    Job --> W2[Worker: partition 2]
    Job --> W3[Worker: partition N]
    W1 --> Staging[(Predictions, staged by run id)]
    W2 --> Staging
    W3 --> Staging
    Staging --> Validate[Validate and publish run]
    Validate --> Current[(Current predictions)]
    Current --> Retention[Retention dashboard]
    Current --> Email[Email platform]
    Current --> Support[Support app lookup]
```

تقرأ المهمة المدخلات وإصدار نموذج مثبّتًا، وتقسّم العمل عبر العمّال، وتكتب إلى منطقة تجهيز تحت معرّف تشغيلها. ولا يوجّه الناشر «الحالي» إلى التشغيل الجديد إلا بعد التحقق. ويقرأ المستهلكون دائمًا من «الحالي»، فيرون إما نتيجة الأمس الكاملة أو نتيجة اليوم الكاملة، لا خليطًا أبدًا.

## مثال

تمنح مهمة TypeScript هذه العملاء درجات في صفحات باستخدام ترقيم بمفتاح المجموعة، وتشغّل الاستدلال بدفعات ثابتة الحجم بتزامن محدود، وتكتب النتائج بشكل متساوي القوة، وتحفظ التقدم حتى تستأنف إعادة التشغيل من حيث توقفت، ولا تنشر التشغيل إلا بعد فحص سلامة. وفي نشر حقيقي يعمل المنطق نفسه كثيرًا داخل محرك موزع (Spark، أو Beam، أو نقطة نهاية دفعية مُدارة)، يعالج فيه كل عامل قسمًا واحدًا.

```typescript
export interface CustomerFeatures {
  tenureMonths: number;
  monthlySpendUsd: number;
  supportTickets90d: number;
  daysSinceLastLogin: number;
}

export interface CustomerRow {
  customerId: string;
  features: CustomerFeatures;
}

export interface PredictionRow {
  customerId: string;
  churnProbability: number;
  modelVersion: string;
  runId: string;
  scoredAt: string;
}

export interface CustomerSource {
  // Keyset pagination: stable under concurrent inserts, unlike OFFSET.
  readPage(afterCustomerId: string | undefined, limit: number): Promise<CustomerRow[]>;
}

export interface BatchModel {
  readonly version: string;
  predictBatch(features: readonly CustomerFeatures[]): Promise<number[]>;
}

export interface PredictionStore {
  upsertStaged(rows: readonly PredictionRow[]): Promise<void>; // keyed by (runId, customerId)
  loadCheckpoint(runId: string): Promise<string | undefined>;
  saveCheckpoint(runId: string, lastCustomerId: string): Promise<void>;
  stagedStats(runId: string): Promise<{ count: number; meanProbability: number }>;
  publish(runId: string): Promise<void>; // atomically repoint "current" to this run
}

export interface BatchOptions {
  runId: string;
  pageSize: number;
  batchSize: number;
  concurrency: number;
  expectedMinRows: number;
  meanProbabilityRange: [number, number];
}

function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

async function mapWithConcurrency<T, R>(items: readonly T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index]!);
    }
  });
  await Promise.all(workers);
  return results;
}

export async function runBatchScoring(
  source: CustomerSource,
  model: BatchModel,
  store: PredictionStore,
  options: BatchOptions,
): Promise<{ scored: number; published: boolean }> {
  let cursor = await store.loadCheckpoint(options.runId); // resume after a crash
  let scored = 0;

  for (;;) {
    const page = await source.readPage(cursor, options.pageSize);
    if (page.length === 0) break;

    const scoredAt = new Date().toISOString();
    await mapWithConcurrency(chunk(page, options.batchSize), options.concurrency, async (batch) => {
      const probabilities = await model.predictBatch(batch.map((row) => row.features));
      await store.upsertStaged(
        batch.map((row, i) => ({
          customerId: row.customerId,
          churnProbability: probabilities[i]!,
          modelVersion: model.version,
          runId: options.runId,
          scoredAt,
        })),
      );
    });

    cursor = page.at(-1)!.customerId;
    await store.saveCheckpoint(options.runId, cursor);
    scored += page.length;
  }

  const stats = await store.stagedStats(options.runId);
  const [low, high] = options.meanProbabilityRange;
  if (stats.count < options.expectedMinRows || stats.meanProbability < low || stats.meanProbability > high) {
    console.error(`Run ${options.runId} failed validation`, stats);
    return { scored, published: false }; // keep serving yesterday's predictions
  }
  await store.publish(options.runId);
  return { scored, published: true };
}
```

تثبّت نقطة الدخول الليلية إصدار النموذج وتشتق معرّف التشغيل من التاريخ، فإعادة تشغيل مهمة الليلة نفسها تحدّث صفوف التجهيز نفسها بدلًا من إنشاء تكرارات.

```typescript
declare const warehouse: CustomerSource;
declare const predictions: PredictionStore;
declare function loadModelFromRegistry(name: string, version: string): Promise<BatchModel>;

const asOf = new Date().toISOString().slice(0, 10);
const model = await loadModelFromRegistry("churn", "2026-11-28");

const result = await runBatchScoring(warehouse, model, predictions, {
  runId: `churn-${asOf}-${model.version}`,
  pageSize: 50_000,
  batchSize: 1_024,
  concurrency: 4,
  expectedMinRows: 5_500_000,
  meanProbabilityRange: [0.02, 0.15],
});
console.log(`Scored ${result.scored} customers; published: ${result.published}`);
```

على جانب القراءة، يُجري المستهلكون بحثًا بالمفتاح ويقررون ما يفعلونه بالنتائج المفقودة أو القديمة:

```typescript
interface CurrentPredictions {
  get(customerId: string): Promise<PredictionRow | undefined>;
}

declare const current: CurrentPredictions;

export async function churnScoreFor(customerId: string): Promise<{ score: number; source: "batch" | "default" }> {
  const row = await current.get(customerId);
  const ageHours = row ? (Date.now() - Date.parse(row.scoredAt)) / 3_600_000 : Infinity;
  if (row && ageHours < 48) return { score: row.churnProbability, source: "batch" };
  return { score: 0.05, source: "default" }; // new or unscored customer: use the base rate
}
```

ثلاث خصائص تجعل هذا متينًا. الكتابات مفتاحها التشغيل والعميل، فإعادات المحاولة [متساوية القوة](https://en.wikipedia.org/wiki/Idempotence). وتتيح نقطة الحفظ لمهمة فاشلة الاستئناف بدلًا من البدء من جديد. وتعني خطوة التحقق ثم النشر أن نموذجًا معطوبًا أو جدول مدخلات نصف فارغ لا يصل أبدًا إلى المستهلكين؛ فيواصلون قراءة تشغيل الأمس.

## متى تستخدمه

- تحتاج تنبؤات لمجموعة كبيرة معروفة من المدخلات (كل العملاء، وكل المنتجات، وكل أزواج المستخدم والعنصر الجديرة بالتوصية).
- يستطيع المستهلكون تحمل تنبؤات عمرها ساعات أو يوم.
- يستخدم عدة مستهلكين التنبؤات نفسها، أو يحتاجها محللون في المستودع.
- النموذج مكلف بما يكفي ليكون منح الدرجات بدفعات كبيرة على عتاد مخصص أرخص بكثير من منحها لكل طلب.
- ينبغي أن تُخدم الطلبات في الوقت الحقيقي ببحث رخيص بدلًا من استدلال النموذج، لإبقاء زمن الاستجابة في الذيل منخفضًا.

## متى لا تستخدمه

- المدخلات لا توجد إلا وقت الطلب: استعلام بحث، أو صورة رُفعت للتو، أو معاملة قيد التفويض. استخدم [دالة الخدمة عديمة الحالة](../دالة-الخدمة-عديمة-الحالة/).
- الحداثة مهمة خلال دقائق. فدرجة احتيال محسوبة الليلة الماضية عديمة الفائدة لبطاقة سُرقت هذا الصباح.
- فضاء المدخلات أكبر من أن يُعدّد، مثل كل زوج ممكن من المستخدم والاستعلام. احسب المرشحين مسبقًا على دفعات وامنحهم درجات متصلًا بدلًا من ذلك.
- جزء ضئيل فقط من التنبؤات المحسوبة مسبقًا يُقرأ أبدًا. فتدفع لمنح درجات لملايين السجلات التي لا ينظر إليها أحد.
- تحتاج تنبؤات تعكس آخر فعل للمستخدم في جلسة، مثل «الأشخاص الذين أضافوا هذا العنصر إلى السلة للتو».

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| إنتاجية عالية جدًا بكلفة منخفضة لكل تنبؤ، باستخدام سعة فورية أو خاملة | التنبؤات قديمة بين التشغيلات |
| القراءات عمليات بحث بسيطة بالمفتاح بزمن استجابة متوقع ومنخفض | لا تستطيع منح درجات لمدخلات لم تكن موجودة وقت التشغيل |
| مجموعة نتائج واحدة متسقة لكل مستهلك وللتحليلات | تحسب تنبؤات قد لا تُقرأ أبدًا |
| الإخفاقات محصورة: التشغيل السيئ لا يُنشر وتبقى نتائج الأمس | المهام الطويلة تحتاج نقاط حفظ، وكتابات متساوية القوة، وتنسيقًا |
| تزيح حمل الاستدلال عن البنية التحتية المتصلة | ينمو تخزين النتائج ويحتاج سياسات احتفاظ لكل تشغيل |

التوتر المحوري بين الحداثة والكلفة. تشغيل المهمة أكثر يبقي التنبؤات حديثة ويضاعف إنفاق الحساب؛ وتشغيلها أقل يوفر المال ويترك التنبؤات تتقادم. وتحسمه أنظمة كثيرة بجمع الوضعين، تمامًا كما تجمع [معمارية لامدا](../معمارية-لامدا/) طبقة دفعية مع طبقة سرعة: امنح كل شيء درجات على دفعات ليلًا، ثم حدّث المجموعة الفرعية التي تغيرت مدخلاتها خلال اليوم بنموذج متصل أو مهمة تزايدية صغيرة.

## ملاحظات التنفيذ

- **ثبّت إصدار النموذج لكل تشغيل.** يجب أن يستخدم التشغيل إصدار نموذج واحدًا بالضبط، مسجلًا مع كل صف. وخلط الإصدارات في منتصف التشغيل يجعل النتائج مستحيلة التفسير.
- **اقرأ الميزات نفسها التي استخدمها التدريب.** القراءة من الجداول دون اتصال في مخزن ميزات، أو استخدام كود التحويل المشترك، يتجنب الانحراف بين التدريب والتقديم.
- **اجمع دفعات بقوة.** الاستدلال على دفعات من المئات أو الآلاف أكفأ بكثير من واحد في كل مرة، خاصة على GPU. واضبط حجم الدفعة مقابل الذاكرة.
- **اجعل الكتابات متساوية القوة والتشغيلات ذرية.** اجعل مفتاح صفوف التجهيز التشغيل ومعرّف المدخل، وانشر بتبديل مؤشر، أو عرض، أو اسم مستعار لجدول.
- **تحقق قبل النشر.** افحص أعداد الصفوف، ومعدلات القيم الفارغة، وتوزيع الدرجات مقابل التشغيل السابق. والقفزة المفاجئة في متوسط الدرجة كثيرًا ما تكون خلل بيانات في المنبع، لا تغيرًا في العالم.
- **امنح درجات لما تغير فقط، حين تستطيع.** منح الدرجات التزايدي للمدخلات التي تغيرت ميزاتها منذ التشغيل الأخير قد يخفض الكلفة بشكل كبير؛ وأعد منح الدرجات كاملًا حين يتغير النموذج.
- **احتفظ بالمدخلات الممنوحة درجات.** تخزين الميزات المستخدمة بجانب كل تنبؤ هو ما يتيح المقارنة اللاحقة بالنتائج لـ[التقييم المستمر للنموذج](../التقييم-المستمر-للنموذج/).
- **نسّق في خط الأنابيب.** مكان منح الدرجات الدفعي [خط أنابيب تعلم الآلة](../خط-أنابيب-تعلم-الآلة/)، بعد التدريب وحساب الميزات، مع إعادات محاولة وتنبيهات.

## استخدامات معروفة

- يشغّل Amazon SageMaker Batch Transform نموذجًا على مجموعة بيانات في Amazon S3 دون نقطة نهاية دائمة.
- تشغّل نقاط النهاية الدفعية في Azure Machine Learning مهام منح الدرجات على بيانات كبيرة بالتوازي على عناقيد حساب.
- تقدم Google Cloud مهام تنبؤ دفعي لنماذج Vertex AI، وتمنح دالة `ML.PREDICT` في BigQuery ML الجداولَ درجات مباشرة بـSQL.
- تطبّق خطوط أنابيب Spark وApache Beam النماذج على جداول كاملة شائعًا، كثيرًا بتحميل النموذج مرة لكل عامل.
- تحسب أنظمة التوصية كثيرًا التوصيات المرشحة لكل مستخدم مسبقًا على دفعات، ثم ترتبها أو تصفيها متصلًا.

## أنماط ذات صلة

- [دالة الخدمة عديمة الحالة](../دالة-الخدمة-عديمة-الحالة/): النظير المتصل؛ استخدمه حين تصل المدخلات وقت الطلب أو تهم الحداثة.
- [التنبؤات على مرحلتين](../التنبؤات-على-مرحلتين/): تستطيع استخدام الخدمة على دفعات مرحلتها الثانية حين تستطيع النتائج المفصّلة الانتظار.
- [معمارية لامدا](../معمارية-لامدا/): تجمع النتائج الدفعية مع طبقة في الوقت الحقيقي، وهي طريقة شائعة لترقيع تقادم الدفعات.
- [العرض المجسّد](../العرض-المجسّد/): الفكرة العامة وراء مخزن للتنبؤات المحسوبة مسبقًا.
- [المستهلكون المتنافسون](../المستهلكون-المتنافسون/): كيف يُوزَّع عمل منح الدرجات عبر عمّال كثيرين.
- [خط أنابيب تعلم الآلة](../خط-أنابيب-تعلم-الآلة/): سير العمل المنسَّق الذي يكون منح الدرجات الدفعي خطوة فيه.
- [مخزن الميزات](../مخزن-الميزات/): المصدر المتسق للميزات لمنح الدرجات الدفعي والمتصل.
- [التقييم المستمر للنموذج](../التقييم-المستمر-للنموذج/): يربط التنبؤات المخزنة بالنتائج اللاحقة لتتبع الدقة.

## المراجع وقراءات إضافية

- Valliappa Lakshmanan وSara Robinson وMichael Munn، *Machine Learning Design Patterns*، O'Reilly Media، 2020، الفصل 5، «Batch Serving». <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Jeffrey Dean وSanjay Ghemawat، «MapReduce: Simplified Data Processing on Large Clusters»، OSDI 2004. <https://www.usenix.org/legacy/events/osdi04/tech/dean.html>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017، الفصل 10، «Batch Processing».
- Nathan Marz وJames Warren، *Big Data: Principles and Best Practices of Scalable Realtime Data Systems*، Manning، 2015.
- Microsoft، «What are batch endpoints?»، توثيق Azure Machine Learning. <https://learn.microsoft.com/en-us/azure/machine-learning/concept-endpoints-batch>
- Amazon Web Services، «Batch transform for inference with Amazon SageMaker AI». <https://docs.aws.amazon.com/sagemaker/latest/dg/batch-transform.html>
- Chip Huyen، *Designing Machine Learning Systems*، O'Reilly Media، 2022، الفصل 7، «Model Deployment and Prediction Service». <https://www.oreilly.com/library/view/designing-machine-learning/9781098107956/>
- Wikipedia، «Batch processing». <https://en.wikipedia.org/wiki/Batch_processing>
