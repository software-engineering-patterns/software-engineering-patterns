---
title: نقاط الحفظ
slug: نقاط-الحفظ
category: ai-and-ml
kind: pattern
summary: احفظ حالة التدريب الكاملة لنموذج دوريًا حتى يمكن استئناف التدريب بعد إخفاق، وحتى يمكن تقييم النماذج الوسيطة، ومقارنتها، وإعادة استخدامها.
aliases:
  - نقاط الحفظ
  - نقاط حفظ التدريب
  - حفظ نقاط النموذج
  - Checkpoints
  - Training Checkpoints
  - Model Checkpointing
tags:
  - machine-learning
  - model-training
  - fault-tolerance
  - reproducibility
related:
  - إصدارات-النماذج
  - التعلم-بالنقل
  - خط-أنابيب-تعلم-الآلة
  - اللقطة
  - التذكار
  - التقييم-المستمر-للنموذج
---
# نقاط الحفظ

## ملخص

نقطة الحفظ لقطة لكل ما يلزم لمواصلة التدريب بالضبط من حيث توقف: أوزان النموذج، وحالة المحسِّن، وعدّادا الخطوة والحقبة، وجدول معدل التعلم، وحالة مولّد الأعداد العشوائية. وحفظ واحدة على فترات منتظمة يحوّل انهيارًا بعد 40 ساعة من التدريب إلى خسارة دقائق، ويتيح لك اختيار أفضل نموذج من أي نقطة في التدريب لا الأخير فقط، ويعطيك نقاط بداية للضبط الدقيق والتجريب.

## أسماء أخرى

نقاط حفظ التدريب (Training checkpoints)، وحفظ نقاط النموذج (model checkpointing). والتقنية العامة خارج تعلم الآلة هي [حفظ نقاط التطبيقات](https://en.wikipedia.org/wiki/Application_checkpointing).

## الغرض

جعل تشغيلات التدريب الطويلة مرنة أمام الانقطاع، وجعل الحالات الوسيطة للنموذج متينة وقابلة للعنونة حتى تستطيع الاستئناف منها، والتراجع إليها، والاختيار منها، والتفرع عنها.

## المشكلة

يدرّب فريقك نموذج تنبؤ بالطلب لـ2,000 متجر على عنقود من آلات GPU مخفّضة قابلة للاستباق. يستغرق التشغيل الكامل ثلاثة أيام. وفي الليلة الثانية يستعيد مزود السحابة آلتين، فتموت المهمة، والناتج الوحيد هو ما كتبه سكربت التدريب في النهاية، أي لا شيء. فيبدأ التشغيل من جديد. ويحدث ذلك مجددًا في اليوم الثاني من إعادة التشغيل.

في الأثناء، تظهر مشكلة ثانية في التشغيلات التي تكتمل. بلغت خسارة التحقق أدناها نحو الحقبة 14، ثم زحفت صعودًا مع بدء النموذج في [الإفراط في التخصيص](https://en.wikipedia.org/wiki/Overfitting). وحفظ السكربت أوزان الحقبة 30، أسوأ الحقب المتأخرة. وللحصول على نموذج الحقبة 14، سيلزمك إعادة التدريب والتوقف في اللحظة المناسبة، وهو ما لا تعرفه إلا بأثر رجعي.

ويريد فريق ثالث ضبط نموذج التنبؤ ضبطًا دقيقًا لمنطقة جديدة. ويحتاجون نقطة بداية مدرّبة جيدًا، لا المعمارية الخام. وحين يسأل أحدهم «ما الذي تغير بين نموذج الشهر الماضي وهذا؟»، فالشيئان الوحيدان للمقارنة ملفا أوزان نهائيان بلا تاريخ بينهما.

تتشارك المشكلات الثلاث سببًا جذريًا واحدًا: حالة التدريب تعيش في الذاكرة فقط، والذاكرة لا تنجو.

## السياق والقوى المؤثرة

- **التدريب طويل ومكلف.** من ساعات إلى أسابيع من الحساب؛ وفقدانه يكلف مالًا حقيقيًا ووقتًا تقويميًا.
- **الإخفاقات روتينية على نطاق واسع.** الآلات القابلة للاستباق، وأعطال العتاد، وأخطاء نفاد الذاكرة، وعمليات النشر التي تعيد تشغيل العقد، كلها تقاطع المهام.
- **أفضل نموذج نادرًا ما يكون الأخير.** الإفراط في التخصيص، ومعدلات التعلم غير المستقرة، ومنحنيات التحقق الضاجّة تعني أن الأمثل كثيرًا ما يقع في منتصف التدريب.
- **الأوزان وحدها لا تكفي للاستئناف.** المحسِّنات التكيفية مثل Adam تحتفظ بحالة لكل معامل؛ والجداول تعتمد على عدد الخطوات؛ والخلط يعتمد على البذرة العشوائية. واستعادة الأوزان فقط تستأنف تشغيلًا مختلفًا اختلافًا دقيقًا.
- **نقاط الحفظ كبيرة.** قد تبلغ الحالة الكاملة لنموذج كبير أضعاف حجم أوزانه، فالتخزين وزمن الكتابة كلفتان حقيقيتان.
- **الكتابات قد تنقطع أيضًا.** المهمة المقتولة في منتصف الحفظ قد تترك ملفًا تالفًا يبدو صالحًا.

## الحل

حدد حالة التدريب الكاملة، وسلسِلها على فترات منتظمة إلى تخزين متين، واجعل سكربت التدريب يستعيد من أحدث نقطة حفظ صالحة عند البدء.

تتضمن حالة التدريب:

- معاملات النموذج (الأوزان والانحيازات).
- حالة المحسِّن (مخازن الزخم، وتقديرات العزوم التكيفية).
- العدّادات: الخطوة الكلية، والحقبة، والموضع داخل الحقبة.
- حالة مجدول معدل التعلم.
- حالة مولّد الأعداد العشوائية للخلط، والإسقاط (dropout)، والتعزيز.
- المقاييس وقت الحفظ، خاصة خسارة التحقق، حتى تستطيع الاختيار بين نقاط الحفظ لاحقًا.

احفظ على جدول (كل N خطوة أو دقيقة) وأيضًا عند الطلب، مثلًا حين ترسل المنصة إشارة استباق. واكتب إلى موقع مؤقت ثم أعد التسمية ذريًا، حتى لا تصبح كتابة جزئية أبدًا «الأحدث». واحتفظ بعدد محدود من نقاط الحفظ الحديثة إضافة إلى الأفضل بمقياس التحقق، واحذف البقية.

المشاركون:

- **المدرِّب**: الحلقة التي تحدّث النموذج وتقرر متى تحفظ نقطة.
- **حالة التدريب**: المجموعة الكاملة القابلة للسلسلة من القيم المذكورة أعلاه.
- **مخزن نقاط الحفظ**: تخزين متين بكتابات ذرية، وسرد، واحتفاظ.
- **المنتقي**: يختار نقطة الحفظ للاستئناف منها (الأحدث) أو لتصديرها (الأفضل).

## البنية

```mermaid
sequenceDiagram
  participant J as Training job
  participant S as Checkpoint store
  J->>S: latest()
  S-->>J: checkpoint at step 4,000 (or none)
  J->>J: restore weights, optimizer, RNG, step
  loop every 500 steps
    J->>J: train
    J->>J: evaluate on validation set
    J->>S: save(state, metrics) via temp file and rename
    S->>S: keep last 3 and best
  end
  Note over J: preempted at step 5,320
  J->>S: latest()
  S-->>J: checkpoint at step 5,000
```

في كل بدء تسأل المهمة المخزن عن أحدث نقطة حفظ وتستعيد منها إن وُجدت. وأثناء التدريب تحفظ دوريًا؛ ويفرض المخزن الاحتفاظ. وبعد الاستباق، يُفقد على الأكثر 500 خطوة من العمل. وفي النهاية، يصدّر المنتقي أفضل نقطة حفظ، لا الأخيرة بالضرورة.

## مثال

يوفّق المدرِّب أدناه نموذج تسرب العملاء بـ[انحدار لوجستي](https://en.wikipedia.org/wiki/Logistic_regression) مع [انحدار تدرجي عشوائي](https://en.wikipedia.org/wiki/Stochastic_gradient_descent) بالزخم. ويحفظ الحالة الكاملة، بما فيها مولّد الأعداد العشوائية المبذور، فينتج التشغيل المستأنف النتيجة نفسها التي ينتجها تشغيل غير منقطع. والمخزن واجهة؛ والإصدار في الذاكرة يقوم مقام تخزين الكائنات.

```typescript
type TrainingState = {
  step: number;
  epoch: number;
  weights: number[];
  velocity: number[]; // momentum optimizer state
  rngState: number;
  learningRate: number;
};

type Checkpoint = {
  id: string;
  state: TrainingState;
  validationLoss: number;
  savedAt: string;
};

interface CheckpointStore {
  save(checkpoint: Checkpoint): Promise<void>;
  latest(): Promise<Checkpoint | undefined>;
  best(): Promise<Checkpoint | undefined>;
}

class InMemoryCheckpointStore implements CheckpointStore {
  private readonly checkpoints: Checkpoint[] = [];
  constructor(private readonly keepLast = 3) {}

  async save(checkpoint: Checkpoint): Promise<void> {
    // Deep copy emulates serialization; a real store writes a temp object, then renames.
    this.checkpoints.push(structuredClone(checkpoint));
    const best = await this.best();
    const recent = this.checkpoints.slice(-this.keepLast);
    const keep = new Set([...recent, ...(best ? [best] : [])]);
    this.checkpoints.splice(0, this.checkpoints.length, ...this.checkpoints.filter((c) => keep.has(c)));
  }
  async latest() {
    return this.checkpoints.at(-1);
  }
  async best() {
    return [...this.checkpoints].sort((a, b) => a.validationLoss - b.validationLoss)[0];
  }
}

// Mulberry32: tiny seeded PRNG whose whole state is one integer.
function nextRandom(state: number): [value: number, nextState: number] {
  const s = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, s];
}

type Example = { features: number[]; churned: 0 | 1 };

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));
const dot = (a: number[], b: number[]) => a.reduce((sum, v, i) => sum + v * b[i], 0);

function logLoss(weights: number[], data: readonly Example[]): number {
  const total = data.reduce((sum, ex) => {
    const p = Math.min(Math.max(sigmoid(dot(weights, ex.features)), 1e-7), 1 - 1e-7);
    return sum - (ex.churned * Math.log(p) + (1 - ex.churned) * Math.log(1 - p));
  }, 0);
  return total / data.length;
}

async function train(
  store: CheckpointStore,
  trainSet: readonly Example[],
  validationSet: readonly Example[],
  options: { epochs: number; checkpointEvery: number; stopAtStep?: number },
): Promise<TrainingState> {
  const dims = trainSet[0].features.length;
  const resumed = await store.latest();
  const state: TrainingState = resumed
    ? structuredClone(resumed.state)
    : { step: 0, epoch: 0, weights: Array(dims).fill(0), velocity: Array(dims).fill(0), rngState: 42, learningRate: 0.1 };
  if (resumed) console.log(`resuming from ${resumed.id}`);

  const stepsPerEpoch = trainSet.length;
  const totalSteps = options.epochs * stepsPerEpoch;
  while (state.step < totalSteps) {
    const [r, next] = nextRandom(state.rngState);
    state.rngState = next;
    const ex = trainSet[Math.floor(r * trainSet.length)];

    const error = sigmoid(dot(state.weights, ex.features)) - ex.churned;
    for (let d = 0; d < dims; d++) {
      state.velocity[d] = 0.9 * state.velocity[d] + error * ex.features[d];
      state.weights[d] -= state.learningRate * state.velocity[d];
    }
    state.step++;
    if (state.step % stepsPerEpoch === 0) {
      state.epoch++;
      state.learningRate *= 0.95; // schedule state lives in the checkpoint too
    }

    if (state.step % options.checkpointEvery === 0) {
      await store.save({
        id: `step-${state.step}`,
        state: structuredClone(state),
        validationLoss: logLoss(state.weights, validationSet),
        savedAt: new Date().toISOString(),
      });
    }
    if (state.step === options.stopAtStep) throw new Error('preempted');
  }
  return state;
}

// Usage: simulate a preemption, then resume and export the best checkpoint.
const customers: Example[] = Array.from({ length: 200 }, (_, i) => {
  const tenureYears = (i % 10) / 2;
  const supportTickets = (i * 7) % 5;
  return { features: [1, tenureYears, supportTickets], churned: supportTickets > tenureYears ? 1 : 0 };
});
const store = new InMemoryCheckpointStore();

try {
  await train(store, customers.slice(0, 160), customers.slice(160), { epochs: 5, checkpointEvery: 100, stopAtStep: 430 });
} catch (err) {
  console.log((err as Error).message, 'at step 430');
}
await train(store, customers.slice(0, 160), customers.slice(160), { epochs: 5, checkpointEvery: 100 });

const best = await store.best();
console.log('export', best?.id, 'validation loss', best?.validationLoss.toFixed(4));
```

ثلاثة تفاصيل تجعل هذا ينجح. تحمل نقطة الحفظ `velocity` الخاص بالمحسِّن، ومعدل التعلم، وحالة مولّد الأعداد العشوائية، فيواصل التشغيل المستأنف المسار نفسه لا مسارًا مشابهًا. ويحتفظ المخزن بأفضل نقطة حفظ حتى بعد خروجها من نافذة «الثلاث الأخيرة»، وهو ما يتيح لك تصدير نموذج الحقبة 14 من قسم المشكلة. ويعمل منطق الاستئناف دون شرط عند البدء، فالأمر نفسه يبدأ المهمة ويعيد تشغيلها، وهو ما تتوقعه المنسِّقات.

## متى تستخدمه

- تشغيلات تدريب أطول مما ترضى بفقدانه، وهو عمليًا أي شيء يتجاوز بضع دقائق على بنية تحتية مشتركة أو قابلة للاستباق.
- تريد [الإيقاف المبكر](https://en.wikipedia.org/wiki/Early_stopping) دون تخمين مسبق لموعد التوقف: درّب متجاوزًا الأمثل، ثم اختر أفضل نقطة حفظ.
- تعمل على مثيلات فورية (spot) أو قابلة للاستباق لتوفير المال.
- سيبدأ عمل آخر من هذا النموذج: الضبط الدقيق، و[التعلم بالنقل](../التعلم-بالنقل/)، والتقطير، أو البدء الدافئ لإعادة تدريب ببيانات جديدة.
- تحتاج إلى تصحيح ديناميكيات التدريب، مثل قفزة خسارة عند الخطوة 80,000، بإعادة تحميل الحالة قبلها مباشرة.

## متى لا تستخدمه

- يستغرق التدريب ثوانٍ أو دقائق على حاسوب محمول وإعادة تشغيله أرخص من كتابة منطق الحفظ والاستئناف.
- تحتاج النموذج النهائي فقط للتقديم؛ فنشره هو [إصدارات النماذج](../إصدارات-النماذج/)، لا حفظ النقاط، ولا يحتاج حالة المحسِّن.
- لا يمكن تخزين نقاط الحفظ بأمان، مثلًا حين تحفظ أوزان النموذج بيانات تدريب حساسة وسيخالف التخزين قواعد معالجة البيانات.
- ستهيمن كتابات نقاط الحفظ على زمن التشغيل (حفظ متكرر جدًا لنماذج كبيرة جدًا) ومعدل الإخفاق منخفض؛ فاحفظ بتواتر أقل أو احفظ بشكل غير متزامن بدلًا من ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تكلف الإخفاقات دقائق، لا أيامًا | تنمو كلفة التخزين مع حجم النموذج والاحتفاظ |
| يمكّن حسابًا أرخص قابلًا للاستباق | يوقف زمن الحفظ التدريب ما لم يتم بشكل غير متزامن |
| اختر أفضل نموذج بعد الحدث | من السهل أن يُخطئ منطق الاستئناف خطأً دقيقًا (حالة مولّد عشوائي أو محسِّن مفقودة) |
| نقاط بداية للضبط الدقيق والتجارب | قد لا تُحمَّل نقاط الحفظ القديمة بعد تغييرات الكود أو المكتبات |
| تاريخ لتصحيح ديناميكيات التدريب | قد تحتوي نقاط الحفظ بيانات حساسة حفظها النموذج |

التوتر المحوري بين تواتر نقاط الحفظ وكلفتها الإضافية. الحفظ الأكثر تواترًا يقلل العمل المفقود ويعطي اختيارًا أدق لأفضل نموذج، لكنه يكلف التخزين، وعرض نطاق الإدخال والإخراج، وإنتاجية التدريب. وتقدير مفيد: اختر الفترة بحيث يكون العمل المتوقع فقدانه لكل إخفاق (نحو نصف الفترة) مماثلًا للوقت التراكمي المستغرق في الحفظ بين الإخفاقات. وحفظ النقاط غير المتزامن، حيث تُكتب نسخة من الحالة في الخلفية بينما يستمر التدريب، يغيّر هذا التوازن كثيرًا للنماذج الكبيرة.

## ملاحظات التنفيذ

- **احفظ الحالة كاملة.** الأوزان وحدها تكفي للاستدلال ولـ[التعلم بالنقل](../التعلم-بالنقل/)؛ واستئناف التدريب يحتاج المحسِّن، والمجدول، والعدّادات، ومولّد الأعداد العشوائية أيضًا.
- **اكتب ذريًا.** اكتب إلى مسار مؤقت، وتحقق، ثم أعد التسمية أو حدّث مؤشر «الأحدث». ولا تكتب أبدًا فوق نقطة الحفظ الجيدة الوحيدة في مكانها.
- **عالج إشارات الاستباق.** ترسل منصات كثيرة إشعار إنهاء قبل استعادة الآلة. التقطه واحفظ فورًا.
- **احتفظ عمدًا.** احتفظ بالقليلة الأخيرة، والقليلة الأفضل بمقياس التحقق، وربما واحدة لكل حقبة للتحليل. واحذف البقية تلقائيًا.
- **سجّل السياق.** خزّن إصدار الكود، ومعرّف لقطة البيانات، والمعاملات الفائقة بجانب كل نقطة حفظ، حتى تستطيع إعادة إنتاجها أو شرحها لاحقًا.
- **اختبر تكافؤ الاستئناف.** اختبار قيّم: درّب N خطوة دون انقطاع؛ ودرّب N/2، واستعد، ودرّب N/2 أخرى؛ وتأكد من تطابق الأوزان النهائية (أو تطابقها ضمن هامش على عتاد غير حتمي).
- **التدريب الموزع.** قد يحمل كل عامل جزءًا من الحالة. نسّق الحفظ حتى تأتي كل الأجزاء من الخطوة نفسها، وفضّل دعم إطار العمل لنقاط الحفظ المجزأة على دعم مخصص.
- **ليست مثل لقطات مصادر الأحداث.** [اللقطة](../اللقطة/) في مصادر الأحداث تخزن مؤقتًا حالة قابلة للاشتقاق من سجل أحداث. ونقطة حفظ التدريب هي السجل الوحيد لحالة لا يمكن إعادة حسابها دون إعادة تشغيل التدريب. ونمط [التذكار](../التذكار/) هو النسخة على مستوى الكائنات من الفكرة نفسها.

## استخدامات معروفة

- توثّق PyTorch حفظ قاموس من `model.state_dict()`، و`optimizer.state_dict()`، والحقبة، والخسارة لاستئناف التدريب.
- يحفظ `tf.train.Checkpoint` و`tf.train.CheckpointManager` في TensorFlow رسوم الكائنات ويديران الاحتفاظ.
- تقدم Keras استدعاء `ModelCheckpoint` الراجع، مع خيار لحفظ أفضل نموذج فقط بمقياس مراقَب.
- يحفظ `Trainer` في Hugging Face Transformers نقاط الحفظ على فترات خطوات قابلة للضبط ويقبل `resume_from_checkpoint`.
- توثّق خدمات التدريب السحابية مثل Amazon SageMaker حفظ النقاط متطلبًا للتدريب الفوري المُدار.

## أنماط ذات صلة

- [إصدارات النماذج](../إصدارات-النماذج/): تنشر نقاط الحفظ المختارة إصداراتِ نماذج مسماة قابلة للنشر.
- [التعلم بالنقل](../التعلم-بالنقل/): يبدأ مهمة جديدة من نقطة حفظ لنموذج مدرّب على مهمة ذات صلة.
- [خط أنابيب تعلم الآلة](../خط-أنابيب-تعلم-الآلة/): ينسّق خطوات التدريب ويسجّل أي نقطة حفظ استهلكتها كل خطوة لاحقة.
- [التقييم المستمر للنموذج](../التقييم-المستمر-للنموذج/): يقيّم النماذج المنشورة عبر الوقت؛ وتتيح لك نقاط الحفظ المقارنة بحالات سابقة.
- [اللقطة](../اللقطة/): فكرة حفظ واستعادة مشابهة للمجمّعات القائمة على مصادر الأحداث، حيث الحالة قابلة للاشتقاق لا فريدة.
- [التذكار](../التذكار/): يلتقط الحالة الداخلية لكائن حتى يمكن استعادتها لاحقًا، النظير داخل العملية.

## المراجع وقراءات إضافية

- Valliappa Lakshmanan وSara Robinson وMichael Munn، *Machine Learning Design Patterns*، O'Reilly Media، 2020. يصف نقاط الحفظ ضمن الأنماط التي تعدّل تدريب النماذج. <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- PyTorch، «Saving and Loading Models»، دروس PyTorch. <https://pytorch.org/tutorials/beginner/saving_loading_models.html>
- TensorFlow، «Training checkpoints»، دليل TensorFlow Core. <https://www.tensorflow.org/guide/checkpoint>
- Lutz Prechelt، «Early Stopping - But When?»، في *Neural Networks: Tricks of the Trade*، Springer، 1998.
- Ian Goodfellow وYoshua Bengio وAaron Courville، *Deep Learning*، MIT Press، 2016، القسم 7.8 عن الإيقاف المبكر. <https://www.deeplearningbook.org/>
- Wikipedia، «Application checkpointing». <https://en.wikipedia.org/wiki/Application_checkpointing>
- Wikipedia، «Early stopping». <https://en.wikipedia.org/wiki/Early_stopping>
