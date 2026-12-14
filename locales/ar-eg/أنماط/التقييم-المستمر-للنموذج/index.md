---
title: التقييم المستمر للنموذج
slug: التقييم-المستمر-للنموذج
category: ai-and-ml
kind: pattern
summary: واصل قياس النموذج المنشور مقابل حقيقة أرضية حديثة وبيانات مدخلات حالية، حتى تكتشف متى يتوقف عن أن يكون جيدًا بما يكفي وتعرف متى تعيد التدريب.
aliases:
  - التقييم المستمر للنموذج
  - التقييم المستمر
  - مراقبة النماذج
  - Continued Model Evaluation
  - Continuous evaluation
  - Model monitoring
tags:
  - machine-learning
  - monitoring
  - concept-drift
  - mlops
related:
  - خط-أنابيب-تعلم-الآلة
  - إصدارات-النماذج
  - الخدمة-على-دفعات
  - دالة-الخدمة-عديمة-الحالة
  - اختبار-a-b
  - إصدار-الكناري
  - مقاييس-التطبيق
  - إعادة-الموازنة
---
# التقييم المستمر للنموذج

## ملخص

درجة النموذج على مجموعة الاختبار تصف العالم كما كان حين جُمعت البيانات. ويواصل التقييم المستمر للنموذج قياس النموذج المنشور بعد الإطلاق: يسجّل كل تنبؤ، ويربط تلك التنبؤات بالحقيقة الأرضية حين تصل، ويحسب مقاييس الجودة نفسها المستخدمة وقت التدريب، ويراقب في الأثناء توزيعات المدخلات والمخرجات بحثًا عن الانجراف. وحين تنخفض الجودة تحت عتبة متفق عليها، ينبّه النظام ويطلق إعادة التدريب، بدلًا من انتظار أن يلاحظ عميل أو مدير تنفيذي.

## أسماء أخرى

التقييم المستمر (Continuous evaluation)، ومراقبة النماذج (model monitoring)، ومراقبة أداء النماذج (model performance monitoring)، ومراقبة الانجراف (drift monitoring).

## الغرض

اكتشاف متى تتدهور الجودة التنبؤية لنموذج منشور، والتمييز بين الأسباب (انجراف البيانات، أو [انجراف المفهوم](https://en.wikipedia.org/wiki/Concept_drift)، أو خطوط الأنابيب المعطوبة)، وتقرير متى يُعاد التدريب أو يُتراجع، بناءً على الأدلة لا على تقويم.

## المشكلة

نشرت شركة اشتراكات نموذج تسرب في مارس. كانت دقته في التحقق عند عتبة التشغيل 0.71: من العملاء الذين علّمهم، ألغى 71 في المئة فعلًا خلال 30 يومًا. وبنى فريق الاحتفاظ جدول مكالماته حول تلك العلامات.

في سبتمبر أطلقت الشركة خطة سنوية أرخص وغيّرت مسار الإلغاء. ويتصرف عملاء الخطة الجديدة بشكل مختلف، ومسار الإلغاء القديم لم يعد موجودًا، فإحدى أقوى ميزات النموذج (زيارات صفحة الإلغاء) صارت تعني شيئًا آخر. لم يلمس أحد النموذج. ونقطة نهاية التقديم سليمة، وزمن الاستجابة جيد، ومعدل الأخطاء صفر. وبحلول نوفمبر، هبطت الدقة إلى 0.38، ويقضي وكلاء الاحتفاظ معظم مكالماتهم مع عملاء ما كانوا ليغادروا أبدًا. وتظهر المشكلة في مراجعة ربع سنوية بعبارة «برنامج الاحتفاظ لا ينجح».

كل المعلومات اللازمة لالتقاط هذا في أكتوبر كانت موجودة: أُجريت التنبؤات، وبعد 30 يومًا عرف النظام من ألغى فعلًا. لم يربط أحد بين الاثنين.

## السياق والقوى المؤثرة

- **العالم يتغير.** سلوك العملاء، وعروض المنتجات، وتكتيكات الاحتيال، والموسمية كلها تتحول. والنموذج المدرّب على الماضي يتوقف ببطء عن وصف الحاضر.
- **مراقبة البنية التحتية عمياء عن جودة النموذج.** النموذج الذي يعيد هراءً واثقًا له وقت تشغيل وزمن استجابة مثاليان. و[مقاييس التطبيق](../مقاييس-التطبيق/) تخبرك أن الخدمة سليمة، لا أن إجاباتها صحيحة.
- **الحقيقة الأرضية تصل متأخرة.** يُعرف ما إذا كان العميل سيتسرب بعد 30 يومًا؛ وما إذا تعثّر قرض، بعد أشهر؛ وما إذا نُقرت توصية، بعد ثوانٍ. ويجب أن يعمل التقييم مع التأخير.
- **قد تكون الحقيقة الأرضية جزئية أو منحازة.** لا تعرف ما إذا كانت معاملة محظورة احتيالًا إلا إن حقق أحد فيها؛ وأفعال النموذج نفسه تغيّر أي النتائج تراها.
- **البدائل تأتي أبكر.** توزيعات المدخلات وتوزيعات التنبؤات متاحة فورًا وكثيرًا ما تتحول قبل أن تنخفض الجودة بشكل قابل للقياس، لكن التحول لا يعني دائمًا ضررًا.
- **إعادة التدريب تكلف مالًا وتحمل خطرًا.** إعادة التدريب على جدول ثابت تهدر الحساب حين لم يتغير شيء وتكون أبطأ من اللازم حين تغير شيء فجأة.
- **يجب أن تكون التنبيهات موثوقة.** المقاييس الضاجّة على نوافذ صغيرة تنتج إنذارات كاذبة تتعلم الفرق تجاهلها.

## الحل

عامل جودة النموذج إشارة إنتاج بالصرامة نفسها كزمن الاستجابة ومعدل الأخطاء. والحلقة الجوهرية:

1. **سجّل التنبؤات بمعرّفات.** لكل تنبؤ، سجّل معرّف التنبؤ، ومعرّف الكيان، وإصدار النموذج، والطابع الزمني، والدرجة أو الفئة، ويُفضّل الميزات المستخدمة. ويسجّل التقديم الدفعي والمتصل كلاهما.
2. **اجمع الحقيقة الأرضية.** التقط النتائج حين تُعرف: الإلغاءات، واستردادات المبالغ، وقرارات المراجعة البشرية، ونقرات المستخدمين. وخزّنها بمفاتيح تتيح ربطها بالتنبؤات.
3. **اربط وقيّم وفق جدول.** حالما ينقضي تأخير الوسم لنافذة من التنبؤات، اربطها بالنتائج واحسب المقاييس نفسها المستخدمة في التقييم دون اتصال (الدقة، والاستدعاء، والمعايرة، والخطأ)، مقسّمة حسب إصدار النموذج والشرائح المهمة.
4. **راقب المؤشرات الرائدة باستمرار.** بين وصول الوسوم، قارن توزيع المدخلات والتنبؤات بخط أساس وقت التدريب، باستخدام مقاييس مثل مؤشر استقرار المجتمع (PSI) أو الاختبارات الإحصائية. وعامل الانجراف تحذيرًا، لا دليلًا على التدهور.
5. **قرر.** قارن المقاييس بعتبات متفق عليها مع العمل. ضمن الهامش: لا تفعل شيئًا. متدهور: نبّه، وأطلق [خط أنابيب تعلم الآلة](../خط-أنابيب-تعلم-الآلة/) لإعادة التدريب على بيانات حديثة. متدهور بشدة أو معطوب: تراجع إلى إصدار سابق عبر [إصدارات النماذج](../إصدارات-النماذج/).
6. **قيّم المرشح قبل ترقيته.** يجب أن يتفوق النموذج المعاد تدريبه على الحالي على بيانات محجوزة حديثة قبل أن يحل محله.

المشاركون:

- **مسجّل التنبؤات**: يكتب كل تنبؤ وسياقه في تخزين متين.
- **جامع الحقيقة الأرضية**: يستوعب النتائج من أنظمة العمل أو الوسم البشري.
- **المقيِّم**: يربط التنبؤات بالنتائج ويحسب المقاييس لكل نافذة، وإصدار، وشريحة.
- **كاشف الانجراف**: يقارن توزيعات المدخلات والتنبؤات الحالية بخط أساس.
- **السياسة**: عتبات وقواعد تحوّل المقاييس إلى أفعال (لا فعل، أو تنبيه، أو إعادة تدريب، أو تراجع).
- **مُطلِق إعادة التدريب**: يبدأ خط أنابيب التدريب ويعيد مرشحه إلى التقييم.

## البنية

```mermaid
flowchart LR
    Serving[Serving: online or batch] --> Log[(Prediction log)]
    Business[Business systems: cancellations, chargebacks] --> Truth[(Ground truth)]
    Log --> Drift[Drift detector vs training baseline]
    Log --> Evaluator[Evaluator: join after label delay]
    Truth --> Evaluator
    Evaluator --> Metrics[(Metrics by window, version, segment)]
    Drift --> Metrics
    Metrics --> Policy{Policy}
    Policy -->|within tolerance| Nothing[No action]
    Policy -->|degraded| Retrain[Trigger retraining pipeline]
    Policy -->|broken| Rollback[Roll back model version]
    Retrain --> Candidate[Candidate model evaluated on recent data]
    Candidate --> Serving
```

يكتب التقديم في سجل التنبؤات. ويقرأ كشف الانجراف السجل فورًا ويقارنه بخط أساس التدريب. وينتظر المقيِّم تأخير الوسم، ويربط التنبؤات بالنتائج، ويكتب المقاييس. وتحوّل سياسة المقاييس إلى قرار، ولا يصل مرشح معاد تدريبه إلى التقديم إلا بعد أن يتفوق على الحالي.

## مثال

تعمل وحدة TypeScript هذه مهمةً يومية لنموذج التسرب. تقيّم التنبؤات التي أُجريت قبل 30 يومًا أو أكثر مقابل الإلغاءات الفعلية، وتحسب الدقة، والاستدعاء، ودرجة Brier (خطأ حساس للمعايرة)، وتقيس الانجراف في توزيع تنبؤات اليوم بـPSI، وتحوّل النتائج إلى قرار.

```typescript
export interface PredictionRecord {
  predictionId: string;
  customerId: string;
  modelVersion: string;
  predictedAt: Date;
  churnProbability: number;
}

export interface Outcome {
  customerId: string;
  canceledAt?: Date; // absent means still subscribed
}

export interface WindowMetrics {
  modelVersion: string;
  evaluated: number;
  positives: number;
  precision: number;
  recall: number;
  brierScore: number;
}

const LABEL_WINDOW_DAYS = 30;
const DAY_MS = 86_400_000;

export function evaluateWindow(
  predictions: readonly PredictionRecord[],
  outcomes: ReadonlyMap<string, Outcome>,
  threshold: number,
  now: Date,
): WindowMetrics[] {
  const byVersion = new Map<string, { tp: number; fp: number; fn: number; n: number; positives: number; squaredError: number }>();

  for (const p of predictions) {
    const labelKnownAt = p.predictedAt.getTime() + LABEL_WINDOW_DAYS * DAY_MS;
    if (labelKnownAt > now.getTime()) continue; // label not mature yet

    const canceledAt = outcomes.get(p.customerId)?.canceledAt;
    const churned = canceledAt !== undefined && canceledAt.getTime() <= labelKnownAt && canceledAt >= p.predictedAt;
    const flagged = p.churnProbability >= threshold;

    const s = byVersion.get(p.modelVersion) ?? { tp: 0, fp: 0, fn: 0, n: 0, positives: 0, squaredError: 0 };
    s.n++;
    if (churned) s.positives++;
    if (flagged && churned) s.tp++;
    else if (flagged) s.fp++;
    else if (churned) s.fn++;
    s.squaredError += (p.churnProbability - (churned ? 1 : 0)) ** 2;
    byVersion.set(p.modelVersion, s);
  }

  return [...byVersion].map(([modelVersion, s]) => ({
    modelVersion,
    evaluated: s.n,
    positives: s.positives,
    precision: s.tp + s.fp === 0 ? Number.NaN : s.tp / (s.tp + s.fp),
    recall: s.tp + s.fn === 0 ? Number.NaN : s.tp / (s.tp + s.fn),
    brierScore: s.squaredError / s.n,
  }));
}

// Population stability index between a baseline and a current sample of scores.
export function populationStabilityIndex(baseline: readonly number[], current: readonly number[], bins = 10): number {
  const sorted = [...baseline].sort((a, b) => a - b);
  const edges = Array.from({ length: bins - 1 }, (_, i) => sorted[Math.floor(((i + 1) * sorted.length) / bins)]!);
  const share = (values: readonly number[]): number[] => {
    const counts = new Array<number>(bins).fill(0);
    for (const v of values) {
      const bin = edges.findIndex((edge) => v < edge);
      counts[bin === -1 ? bins - 1 : bin]!++;
    }
    return counts.map((c) => Math.max(c / values.length, 1e-4)); // avoid log(0)
  };
  const expected = share(baseline);
  const actual = share(current);
  return expected.reduce((psi, e, i) => psi + (actual[i]! - e) * Math.log(actual[i]! / e), 0);
}

export interface EvaluationPolicy {
  minPrecision: number;
  minRecall: number;
  rollbackPrecision: number;
  maxPsi: number;
  minSamples: number;
}

export type Decision =
  | { action: "none" }
  | { action: "alert"; reason: string }
  | { action: "retrain"; reason: string }
  | { action: "rollback"; reason: string };

export function decide(metrics: WindowMetrics, psi: number, policy: EvaluationPolicy): Decision {
  if (metrics.evaluated < policy.minSamples) return { action: "none" }; // too few labels to judge
  if (metrics.precision < policy.rollbackPrecision) {
    return { action: "rollback", reason: `precision ${metrics.precision.toFixed(2)} below rollback floor` };
  }
  if (metrics.precision < policy.minPrecision || metrics.recall < policy.minRecall) {
    return {
      action: "retrain",
      reason: `precision ${metrics.precision.toFixed(2)}, recall ${metrics.recall.toFixed(2)} below target`,
    };
  }
  if (psi > policy.maxPsi) return { action: "alert", reason: `prediction drift PSI ${psi.toFixed(3)}` };
  return { action: "none" };
}
```

توصل المهمة اليومية هذه القطع بالتخزين، وخط الأنابيب، والتنبيه:

```typescript
declare function loadPredictions(from: Date, to: Date): Promise<PredictionRecord[]>;
declare function loadOutcomes(customerIds: readonly string[]): Promise<Map<string, Outcome>>;
declare function loadTrainingBaselineScores(modelVersion: string): Promise<number[]>;
declare function recordMetrics(metrics: WindowMetrics, psi: number): Promise<void>;
declare function triggerRetraining(reason: string): Promise<void>;
declare function rollBackTo(previousVersion: string, reason: string): Promise<void>;
declare function notifyOnCall(message: string): Promise<void>;
declare const deployment: { currentVersion: string; previousVersion: string; threshold: number };

const now = new Date();
const matured = await loadPredictions(new Date(now.getTime() - 37 * DAY_MS), new Date(now.getTime() - 30 * DAY_MS));
const recent = await loadPredictions(new Date(now.getTime() - DAY_MS), now);
const outcomes = await loadOutcomes(matured.map((p) => p.customerId));

const psi = populationStabilityIndex(
  await loadTrainingBaselineScores(deployment.currentVersion),
  recent.filter((p) => p.modelVersion === deployment.currentVersion).map((p) => p.churnProbability),
);

const policy: EvaluationPolicy = { minPrecision: 0.6, minRecall: 0.5, rollbackPrecision: 0.3, maxPsi: 0.2, minSamples: 2_000 };

for (const metrics of evaluateWindow(matured, outcomes, deployment.threshold, now)) {
  await recordMetrics(metrics, psi);
  if (metrics.modelVersion !== deployment.currentVersion) continue;

  const decision = decide(metrics, psi, policy);
  switch (decision.action) {
    case "retrain":
      await triggerRetraining(decision.reason);
      await notifyOnCall(`Churn model degraded: ${decision.reason}; retraining started`);
      break;
    case "rollback":
      await rollBackTo(deployment.previousVersion, decision.reason);
      await notifyOnCall(`Churn model rolled back: ${decision.reason}`);
      break;
    case "alert":
      await notifyOnCall(`Churn model input drift: ${decision.reason}`);
      break;
    case "none":
      break;
  }
}
```

بعض الخيارات هنا متعمدة. تُحسب المقاييس لكل إصدار نموذج، فلا يُساء فهم أسبوع مختلط أثناء طرح. ولا يستخدم المقيِّم إلا التنبؤات التي أُغلقت نافذتها ذات الثلاثين يومًا؛ فالتقييم أبكر سيعدّ الإلغاءات المستقبلية عدم تسرب ويجعل الاستدعاء يبدو أسوأ مما هو. ولا يرفع الانجراف إلا تنبيهًا، لأن التحول في الدرجات قد يكون تغيرًا حقيقيًا في العملاء يعالجه النموذج بشكل صحيح. وهناك حد أدنى لحجم العينة، فلا يستطيع أسبوع هادئ إطلاق إعادة تدريب على الضجيج.

## متى تستخدمه

- النموذج في الإنتاج وقراراته مهمة بما يكفي ليكلف التدهور الصامت مالًا، أو ثقة، أو سلامة.
- البيئة تتغير عبر الوقت: سلوك المستخدمين، والخصوم، والمنتجات، والمواسم، ومصادر البيانات في المنبع.
- تصبح الحقيقة الأرضية متاحة في النهاية، حتى مع التأخير أو لعينة فقط.
- تريد إعادة التدريب بناءً على الأدلة بدلًا من تقويم ثابت، أو التحقق من أن إعادة التدريب المجدولة تساعد فعلًا.
- تعمل عدة إصدارات نماذج في آن (كناري، وتنويعات إقليمية)، وتحتاج مقارنتها على بيانات حية.

## متى لا تستخدمه

- النموذج تحليل لمرة واحدة لن يُستخدم لقرارات مستمرة.
- العلاقة المنمذَجة مستقرة بالبناء، مثل نموذج يقارب محاكاة فيزيائية ثابتة؛ فقد تكفي الفحوص العشوائية.
- الحقيقة الأرضية لا تصل أبدًا ولا يوجد بديل معقول. ومراقبة الانجراف وحدها ما زالت تستحق، لكن التقييم المستمر الكامل غير ممكن؛ فاستثمر في أخذ العينات والوسم البشري أولًا.
- تريد مقارنة نموذجين مرشحين على نتائج العمل. فذلك [اختبار A/B](../اختبار-a-b/)، الذي يستطيع استخدام التسجيل نفسه لكنه يجيب عن سؤال مختلف.
- لا تحتاج إلا معرفة ما إذا كانت بنية التقديم تعمل. فـ[مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/) ومقاييس التطبيق تغطي ذلك أرخص.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يلتقط فقدان الجودة الصامت الذي لا تراه مراقبة البنية التحتية | يتطلب تسجيل تنبؤات متينًا وخطوط أنابيب حقيقة أرضية موثوقة |
| يعيد التدريب عند الحاجة بدلًا من التخمين | يعني تأخير الوسم أن التدهور يُكتشف بعد أسابيع من بدئه |
| المقاييس لكل إصدار ولكل شريحة تُظهر أين ولماذا يفشل النموذج | حلقات التغذية الراجعة: أفعال النموذج نفسه تحرف أي النتائج تراها |
| تعطي إشارات الانجراف إنذارًا مبكرًا قبل وصول الوسوم | تنبيهات الانجراف ضاجّة ولا تثبت الضرر |
| ينشئ سجلًا قابلًا للتدقيق لجودة النموذج عبر الوقت | تسجيل الميزات والتنبؤات يرفع كلفة التخزين والتزامات الخصوصية |

التوتر المحوري بين السرعة واليقين. مقاييس الحقيقة الأرضية جديرة بالثقة لكنها متأخرة؛ ومقاييس الانجراف مبكرة لكنها غامضة. وانتظار الوسوم يعني أن العملاء يعيشون مع نموذج متدهور طوال نافذة وسم كاملة؛ والتصرف بناءً على الانجراف وحده يعني إعادة التدريب حين لم يكن شيء خاطئًا. استخدم الاثنين، بعواقب مختلفة: يرفع الانجراف تنبيهًا يراجعه إنسان، بينما يطلق انخفاض مقاس في جودة الحقيقة الأرضية إعادة تدريب أو تراجعًا آليًا.

## ملاحظات التنفيذ

- **صمم التسجيل قبل الإطلاق.** تعديل السجلات بأثر رجعي لإضافة معرّفات التنبؤ وإصدارات النماذج بعد حادث مؤلم. اجعل دالة التقديم، سواء كانت [دالة الخدمة عديمة الحالة](../دالة-الخدمة-عديمة-الحالة/) أو [الخدمة على دفعات](../الخدمة-على-دفعات/)، تكتبها من اليوم الأول.
- **انتبه لحلقات التغذية الراجعة.** إن اتصل فريق الاحتفاظ بكل عميل معلَّم وبقي بعضهم بسبب المكالمة، يبدو النموذج مخطئًا حين كان محقًا. احتفظ بمجموعة محجوزة عشوائية صغيرة لا تتلقى أي تدخل لقياس الجودة الحقيقية.
- **قسّم المقاييس.** قد تبقى الدقة الإجمالية ثابتة بينما تنهار منطقة أو خطة واحدة. تتبع المقاييس للشرائح المهمة للعمل.
- **راقب توازن الفئات.** إن تغيرت حصة الإيجابيات، قد لا تعود العتبات المختارة أثناء [إعادة الموازنة](../إعادة-الموازنة/) تعطي الدقة المقصودة.
- **اربط الطرح بالتقييم.** اجمعه مع [إصدار الكناري](../إصدار-الكناري/): أرسل قليلًا من الحركة إلى الإصدار الجديد وقارن مقاييسه بالحالي قبل ترقيته.
- **اختر مقاييس انجراف تناسب البيانات.** PSI ومقاييس التباعد المشابهة شائعة للدرجات والميزات العددية المقسّمة. والاختبارات الإحصائية على المدخلات عالية الأبعاد تحتاج حذرًا مع المقارنات المتعددة.
- **أعطِ السياسة إصدارًا.** العتبات وأحجام العينات قرارات؛ خزّنها مع النموذج وراجعها حين يتغير العمل.

## استخدامات معروفة

- يلتقط Amazon SageMaker Model Monitor بيانات نقاط النهاية، ويقارنها بخط أساس، ويستطيع دمج وسوم الحقيقة الأرضية لحساب مقاييس جودة النموذج.
- تكتشف Vertex AI Model Monitoring في Google Cloud الانحراف والانجراف في توزيعات الميزات والتنبؤات للنماذج المنشورة.
- تتتبع مراقبة النماذج في Azure Machine Learning انجراف البيانات، وانجراف التنبؤات، وأداء النموذج مقابل الحقيقة الأرضية للنماذج المنشورة.
- تحسب TensorFlow Model Analysis، التي يستخدمها مكوّن Evaluator في TFX، مقاييس مقسّمة وتتحقق من النماذج المرشحة مقابل خط أساس قبل دفعها.
- توفر مكتبات مفتوحة المصدر مثل Evidently تقارير انجراف وجودة تشغّلها الفرق في خطوط أنابيبها.

## أنماط ذات صلة

- [خط أنابيب تعلم الآلة](../خط-أنابيب-تعلم-الآلة/): سير عمل إعادة التدريب الذي يطلقه التقييم المستمر، وحيث يُتحقق من النماذج المرشحة.
- [إصدارات النماذج](../إصدارات-النماذج/): تجعل المقاييس لكل إصدار والتراجع السريع ممكنين.
- [الخدمة على دفعات](../الخدمة-على-دفعات/) و[دالة الخدمة عديمة الحالة](../دالة-الخدمة-عديمة-الحالة/): وضعا التقديم اللذان تغذي سجلاتهما المقيِّم.
- [اختبار A/B](../اختبار-a-b/): يقارن التنويعات على نتائج العمل؛ والتقييم المستمر يراقب الجودة التنبؤية لنموذج واحد عبر الوقت.
- [إصدار الكناري](../إصدار-الكناري/): يحد نطاق أثر إصدار جديد بينما تتراكم مقاييسه الحية.
- [مقاييس التطبيق](../مقاييس-التطبيق/): الإشارات التشغيلية (زمن الاستجابة، والأخطاء) التي تكمّل إشارات جودة النموذج.
- [إعادة الموازنة](../إعادة-الموازنة/): عتباتها وافتراضاتها عن الفئات هي بالضبط ما ينبغي أن يتحقق منه التقييم المستمر عبر الوقت.

## المراجع وقراءات إضافية

- Valliappa Lakshmanan وSara Robinson وMichael Munn، *Machine Learning Design Patterns*، O'Reilly Media، 2020، الفصل 5، «Continued Model Evaluation». <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- D. Sculley وزملاؤه، «Hidden Technical Debt in Machine Learning Systems»، NeurIPS 2015. <https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html>
- Eric Breck وShanqing Cai وEric Nielsen وMichael Salib وD. Sculley، «The ML Test Score: A Rubric for ML Production Readiness and Technical Debt Reduction»، IEEE International Conference on Big Data، 2017. <https://research.google/pubs/the-ml-test-score-a-rubric-for-ml-production-readiness-and-technical-debt-reduction/>
- João Gama وIndrė Žliobaitė وAlbert Bifet وMykola Pechenizkiy وAbdelhamid Bouchachia، «A Survey on Concept Drift Adaptation»، *ACM Computing Surveys* 46(4)، 2014. <https://doi.org/10.1145/2523813>
- Stephan Rabanser وStephan Günnemann وZachary C. Lipton، «Failing Loudly: An Empirical Study of Methods for Detecting Dataset Shift»، NeurIPS 2019. <https://arxiv.org/abs/1810.11953>
- Danilo Sato وArif Wider وChristoph Windheuser، «Continuous Delivery for Machine Learning»، martinfowler.com، 2019. <https://martinfowler.com/articles/cd4ml.html>
- Martin Zinkevich، «Rules of Machine Learning: Best Practices for ML Engineering»، Google for Developers. <https://developers.google.com/machine-learning/guides/rules-of-ml>
- Chip Huyen، *Designing Machine Learning Systems*، O'Reilly Media، 2022، الفصل 8، «Data Distribution Shifts and Monitoring». <https://www.oreilly.com/library/view/designing-machine-learning/9781098107956/>
- Microsoft، «Model monitoring in production»، توثيق Azure Machine Learning. <https://learn.microsoft.com/en-us/azure/machine-learning/concept-model-monitoring>
- Amazon Web Services، «Data and model quality monitoring with Amazon SageMaker Model Monitor». <https://docs.aws.amazon.com/sagemaker/latest/dg/model-monitor.html>
