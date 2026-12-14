---
title: خط أنابيب تعلم الآلة
slug: خط-أنابيب-تعلم-الآلة
category: ai-and-ml
kind: pattern
summary: عبّر عن إعداد البيانات، والتدريب، والتقييم، والتسجيل رسمًا ذا إصدار من خطوات في حاويات قابلة لإعادة التشغيل باستقلال، حتى يمكن إعادة بناء النموذج تلقائيًا وبشكل قابل لإعادة الإنتاج.
aliases:
  - خط أنابيب تعلم الآلة
  - خط أنابيب سير العمل
  - خط أنابيب التدريب
  - خط أنابيب MLOps
  - ML Pipeline
  - Workflow Pipeline
  - Training Pipeline
  - MLOps Pipeline
tags:
  - mlops
  - orchestration
  - reproducibility
  - automation
related:
  - إصدارات-النماذج
  - مخزن-الميزات
  - التحويل-ml
  - التقييم-المستمر-للنموذج
  - خط-أنابيب-النشر
  - الأنابيب-والمرشحات
  - التنسيق-المركزي
  - نقاط-الحفظ
---
# خط أنابيب تعلم الآلة

## ملخص

يحوّل خط أنابيب تعلم الآلة الخطوات التي تنتج نموذجًا (الاستيعاب، والتحقق، والتحويل، والتدريب، والتقييم، والتسجيل) إلى رسم معلن من خطوات منفصلة، لكلٍّ منها مدخلات ومخرجات ذات أنواع، يشغّله منسِّق. ولأن كل خطوة معزولة، وذات إصدار، وتسجّل نواتجها، تستطيع إعادة تشغيل خطوة واحدة، وتخزين البقية مؤقتًا، وإعادة التدريب على جدول أو عند مُطلِق، ومعرفة بالضبط كيف صُنع أي نموذج. فيصبح خط الأنابيب، لا النموذج، الشيء الذي تطوره وتشحنه.

## أسماء أخرى

خط أنابيب سير العمل (Workflow Pipeline، الاسم الذي يستخدمه Lakshmanan وRobinson وMunn)، وخط أنابيب التدريب (Training Pipeline)، وخط أنابيب MLOps.

## الغرض

جعل إنتاج النماذج قابلًا للتكرار، والأتمتة، والفحص بتقسيمه إلى خطوات محددة جيدًا يمكن تطويرها، واختبارها، وتوسيعها، وإعادة تشغيلها باستقلال، وبربط تلك الخطوات عبر نواتج مسجلة بدلًا من حالة دفتر ملاحظات مشتركة.

## المشكلة

تتنبأ شركة تجزئة بالطلب الأسبوعي على 40,000 منتج حتى تستطيع المستودعات طلب المخزون. جاء النموذج الأول من دفتر ملاحظات عالم بيانات: خلية تستعلم المبيعات، وبضع خلايا لـ[هندسة الميزات](https://en.wikipedia.org/wiki/Feature_engineering)، وخلية تدريب، ورسم للأخطاء، وخلية أخيرة تنسخ ملف النموذج إلى محرك مشترك. وكل يوم اثنين يفتح أحدهم دفتر الملاحظات، ويشغّل الخلايا من الأعلى إلى الأسفل، ويلقي نظرة على الرسم، ويراسل فريق المنصة للنشر.

نجح هذا حتى توقف. ذهب عالم البيانات في إجازة وشغّل البديل الخلايا بترتيب مختلف، فدرّب على ميزات محسوبة من بيانات الأسبوع الماضي. وحوّل تغيير مخطط في المنبع علم الترويج من قيمة منطقية إلى سلسلة نصية، فعامل دفتر الملاحظات بصمت كل منتج «قيد الترويج»، وتضاعفت التنبؤات. ولم يلاحظ أحد حتى امتلأت المستودعات بأثاث الحدائق. وحين حاول الفريق إعادة التدريب أكثر لالتقاط التحولات الموسمية، اكتشفوا أن دفتر الملاحظات كاملًا يستغرق تسع ساعات على آلة واحدة، معظمها في خطوة ميزات لا تحتاج العمل إلا حين تتغير البيانات الخام.

يصف Sculley وزملاؤه هذا الشكل بـ«أدغال خطوط الأنابيب» و«كود الغراء»: نظام تعلم آلة في الإنتاج يكون فيه النموذج صندوقًا صغيرًا محاطًا بسكربتات مرتجلة لجمع البيانات، واستخراجها، والتحقق منها لا يستطيع أحد فهمها. والمشكلة ليست النموذج. بل إن العملية التي تبني النموذج لا توجد إلا تسلسلًا من الأفعال اليدوية.

## السياق والقوى المؤثرة

- **النماذج تتدهور.** يعني [انجراف المفهوم](https://en.wikipedia.org/wiki/Concept_drift) أن النموذج يجب إعادة تدريبه بانتظام، فتعمل عملية البناء مرات كثيرة، لا مرة واحدة.
- **للخطوات أشكال مختلفة جدًا.** التحقق من البيانات رخيص، وحساب الميزات متوازٍ بالبيانات وثقيل، وقد يحتاج التدريب GPU، ويحتاج التقييم خط أساس الإنتاج. ولا يناسب سكربت واحد على آلة واحدة أيًّا منها جيدًا.
- **البيانات مدخل، بقدر الكود.** إعادة البناء بالكود نفسه وبيانات مختلفة تنتج نموذجًا مختلفًا، فقابلية إعادة الإنتاج تتطلب تثبيت الاثنين.
- **الإخفاقات الصامتة هي الخطيرة.** نادرًا ما تُسقط البيانات السيئة التدريب؛ بل تنتج نموذجًا معقولًا لكنه خاطئ.
- **سرعة التجريب مهمة.** يحتاج علماء البيانات التكرار بسرعة، والعملية الثقيلة التي تبطئ التجارب ستُتجاوز.
- **الملكية مقسّمة.** يملك مهندسو البيانات، وعلماء البيانات، ومهندسو المنصات كلٌّ أجزاء من التدفق ويحتاجون واجهات واضحة بينهم.

## الحل

فكّك إنتاج النماذج إلى خطوات متصلة [رسمًا موجهًا غير دوري](https://en.wikipedia.org/wiki/Directed_acyclic_graph) (DAG). كل خطوة وحدة في حاوية بمدخلات ومخرجات معلنة ذات أنواع. ولا تتشارك الخطوات أبدًا الذاكرة أو الملفات المحلية؛ بل تتواصل فقط عبر نواتج مكتوبة في تخزين متين ومسجلة في مخزن بيانات وصفية. ويشغّل منسِّق الرسم، [بالترتيب الطوبولوجي](https://en.wikipedia.org/wiki/Topological_sorting)، على أي حساب تحتاجه كل خطوة.

المشاركون:

- **تعريف خط الأنابيب**: كود يصرّح بالخطوات، واعتمادياتها، ومعاملاتها. ويُعطى إصدارًا في التحكم بالمصدر كأي كود آخر.
- **الخطوات (المكونات)**: برامج مكتفية بذاتها، مثل استيعاب البيانات، والتحقق منها، والتحويل، والتدريب، والتقييم، والتسجيل. وكلٌّ منها [متساوي القوة](https://en.wikipedia.org/wiki/Idempotence): المدخلات نفسها تنتج مخرجات مكافئة.
- **النواتج**: مجموعات البيانات، والإحصاءات، والمخططات، والميزات المحوَّلة، والنماذج المدرّبة، وتقارير التقييم، كلٌّ منها مخزن بشكل غير قابل للتغيير ومعرّف برابط وتجزئة محتوى.
- **مخزن البيانات الوصفية**: يسجّل كل تشغيل، وكل تنفيذ خطوة، وأي النواتج استهلكتها كلٌّ منها وأنتجتها. ومن هنا يأتي النسب والتخزين المؤقت.
- **المنسِّق**: يجدول الخطوات، ويعيد محاولة الإخفاقات، ويخزن مؤقتًا النتائج التي لم تتغير مدخلاتها، ويكشف تاريخ التشغيلات.
- **البوابات**: خطوات عملها إيقاف خط الأنابيب، مثل فحص مخطط يفشل على بيانات غير متوقعة أو خطوة تقييم ترفض تسجيل نموذج أسوأ من الحالي.
- **المُطلِقات**: ما يبدأ تشغيلًا: جدول، أو وصول بيانات جديدة، أو تغيير كود، أو تنبيه من [التقييم المستمر للنموذج](../التقييم-المستمر-للنموذج/).

مخرج التشغيل الناجح إصدار نموذج مسجل بنسب كامل، يُسلَّم إلى [إصدارات النماذج](../إصدارات-النماذج/) للترقية. ولا ينشر خط الأنابيب إلى المستخدمين مباشرة؛ بل ينتج مرشحًا.

## البنية

```mermaid
flowchart LR
    T((Trigger)) --> I[Ingest]
    I --> V{Validate data}
    V -->|schema or stats violation| X[Stop and alert]
    V --> F[Transform features]
    F --> TR[Train]
    TR --> E{Evaluate vs production}
    E -->|worse| X
    E -->|better| RG[Register model version]
    I -. artifacts and lineage .-> M[(Metadata store)]
    F -. artifacts and lineage .-> M
    TR -. artifacts and lineage .-> M
    E -. artifacts and lineage .-> M
```

يبدأ مُطلِق تشغيلًا. ويأخذ الاستيعاب لقطة للبيانات الخام فيُثبَّت التشغيل عليها. ويقارن التحقق مخطط اللقطة وإحصاءاتها بالتوقعات ويوقف التشغيل إن افترقا. ويحسب التحويل الميزات، ويُفضّل بالكود نفسه الذي يستخدمه التقديم (انظر [التحويل (ML)](../التحويل-ml/)). وينتج التدريب ناتج نموذج، ويقارنه التقييم بالنموذج الحالي في الإنتاج على البيانات المحجوزة نفسها. ولا يُسجَّل إلا نموذج يجتاز البوابة. وتسجّل كل خطوة ما قرأته وكتبته، فيستطيع تشغيل لاحق تخطي أي خطوة لم تتغير مدخلاتها.

## مثال

تعمل خطوط الأنابيب الحقيقية على منسِّق مثل Kubeflow Pipelines، أو Apache Airflow، أو خدمة سحابية، بكل خطوة في حاويتها الخاصة. ويُظهر كود TypeScript أدناه الآليات الجوهرية مصغّرة: خطوات ذات أنواع، ومشغّل DAG بتخزين مؤقت بتجزئة المحتوى، وتسجيل النسب، وبوابات. وتستدعي أجسام الخطوات الخدمات التي تؤدي العمل الثقيل.

```typescript
import { createHash } from "node:crypto";

export interface Artifact {
  readonly uri: string;
  readonly sha256: string;
}

export interface StepContext {
  readonly runId: string;
  readonly params: Readonly<Record<string, string | number>>;
}

export interface Step<I extends Record<string, Artifact>, O extends Record<string, Artifact>> {
  readonly name: string;
  readonly version: string; // bump when the step's code changes behavior
  readonly dependsOn: readonly string[];
  run(inputs: I, ctx: StepContext): Promise<O>;
}

export class GateFailure extends Error {
  constructor(public readonly step: string, reason: string) {
    super(`${step} gate failed: ${reason}`);
    this.name = "GateFailure";
  }
}

export interface MetadataStore {
  findCached(cacheKey: string): Promise<Record<string, Artifact> | undefined>;
  record(entry: {
    runId: string; step: string; cacheKey: string;
    inputs: Record<string, Artifact>; outputs: Record<string, Artifact>; cached: boolean;
  }): Promise<void>;
}

type AnyStep = Step<Record<string, Artifact>, Record<string, Artifact>>;

export class PipelineRunner {
  constructor(private readonly steps: readonly AnyStep[], private readonly metadata: MetadataStore) {}

  async run(ctx: StepContext): Promise<Map<string, Record<string, Artifact>>> {
    const outputs = new Map<string, Record<string, Artifact>>();
    for (const step of this.topologicalOrder()) {
      const inputs = Object.assign({}, ...step.dependsOn.map((d) => outputs.get(d)!)) as Record<string, Artifact>;
      const cacheKey = this.cacheKey(step, inputs, ctx);

      const cached = await this.metadata.findCached(cacheKey);
      const produced = cached ?? (await step.run(inputs, ctx));
      await this.metadata.record({ runId: ctx.runId, step: step.name, cacheKey, inputs, outputs: produced, cached: !!cached });
      outputs.set(step.name, produced);
    }
    return outputs;
  }

  // Same step code, same parameters, same input content: reuse the earlier result.
  private cacheKey(step: AnyStep, inputs: Record<string, Artifact>, ctx: StepContext): string {
    const inputHashes = Object.entries(inputs).sort().map(([k, a]) => `${k}=${a.sha256}`);
    return createHash("sha256")
      .update(JSON.stringify([step.name, step.version, inputHashes, ctx.params]))
      .digest("hex");
  }

  private topologicalOrder(): AnyStep[] {
    const byName = new Map(this.steps.map((s) => [s.name, s]));
    const visited = new Set<string>();
    const visiting = new Set<string>();
    const order: AnyStep[] = [];
    const visit = (name: string): void => {
      if (visited.has(name)) return;
      if (visiting.has(name)) throw new Error(`cycle at ${name}`);
      const step = byName.get(name);
      if (!step) throw new Error(`unknown step ${name}`);
      visiting.add(name);
      step.dependsOn.forEach(visit);
      visiting.delete(name);
      visited.add(name);
      order.push(step);
    };
    this.steps.forEach((s) => visit(s.name));
    return order;
  }
}
```

وهذا خط أنابيب التنبؤ بالطلب مبنيًا من تلك الأجزاء. خطوتا التحقق والتقييم بوابتان؛ وخطوة التسجيل تسلّم النتيجة إلى سجل النماذج.

```typescript
declare const warehouse: { snapshotSales(weeks: number): Promise<Artifact> };
declare const dataChecks: { profile(a: Artifact): Promise<{ nullRate: Record<string, number>; schemaMatches: boolean }> };
declare const featureJob: { compute(sales: Artifact, transformVersion: string): Promise<Artifact> };
declare const trainingJob: { fit(features: Artifact, params: Record<string, string | number>): Promise<Artifact> };
declare const evaluator: { mape(model: Artifact | "production", holdout: Artifact): Promise<number> };
declare const modelRegistry: { register(model: Artifact, lineageRunId: string): Promise<string> };
declare const metadataStore: MetadataStore;

const none = {} as Record<string, Artifact>;

const ingest: AnyStep = {
  name: "ingest", version: "1", dependsOn: [],
  run: async (_in, ctx) => ({ sales: await warehouse.snapshotSales(Number(ctx.params.weeks)) }),
};

const validate: AnyStep = {
  name: "validate", version: "3", dependsOn: ["ingest"],
  run: async ({ sales }) => {
    const profile = await dataChecks.profile(sales);
    if (!profile.schemaMatches) throw new GateFailure("validate", "sales schema changed");
    const worst = Object.entries(profile.nullRate).find(([, rate]) => rate > 0.02);
    if (worst) throw new GateFailure("validate", `${worst[0]} is ${(worst[1] * 100).toFixed(1)}% null`);
    return none;
  },
};

const transform: AnyStep = {
  name: "transform", version: "7", dependsOn: ["ingest", "validate"],
  run: async ({ sales }) => ({ features: await featureJob.compute(sales, "demand-features@7") }),
};

const train: AnyStep = {
  name: "train", version: "4", dependsOn: ["transform"],
  run: async ({ features }, ctx) => ({ model: await trainingJob.fit(features, ctx.params) }),
};

const evaluate: AnyStep = {
  name: "evaluate", version: "2", dependsOn: ["train", "transform"],
  run: async ({ model, features }) => {
    const [candidate, production] = await Promise.all([
      evaluator.mape(model, features), evaluator.mape("production", features),
    ]);
    // Require a real improvement, not noise.
    if (candidate > production * 0.98) {
      throw new GateFailure("evaluate", `MAPE ${candidate.toFixed(3)} vs production ${production.toFixed(3)}`);
    }
    return none;
  },
};

const register: AnyStep = {
  name: "register", version: "1", dependsOn: ["train", "evaluate"],
  run: async ({ model }, ctx) => {
    await modelRegistry.register(model, ctx.runId);
    return none;
  },
};

const pipeline = new PipelineRunner([ingest, validate, transform, train, evaluate, register], metadataStore);

try {
  await pipeline.run({ runId: crypto.randomUUID(), params: { weeks: 104, learningRate: 0.05, maxDepth: 8 } });
} catch (error) {
  if (error instanceof GateFailure) console.warn(`pipeline stopped safely: ${error.message}`);
  else throw error;
}
```

تغيير `learningRate` وحده يعيد تشغيل التدريب، والتقييم، والتسجيل، بينما تأتي نتائج الاستيعاب، والتحقق، والتحويل من التخزين المؤقت. وتغيير مخطط علم الترويج يوقف الآن التشغيل عند بوابة التحقق بدلًا من إنتاج تنبؤات مضاعفة، ويشير كل نموذج مسجل عائدًا إلى معرّف تشغيل يسمّي نسبه لقطة المبيعات وكود الميزات بالضبط. (في خطوة التقييم، سيمنح خط أنابيب حقيقي الدرجات مقابل قسمة محجوزة مخصصة بدلًا من ميزات التدريب؛ والاختصار يبقي المثال قصيرًا.)

## متى تستخدمه

- يُعاد تدريب النموذج أكثر من أحيانًا، على جدول أو استجابةً للانجراف.
- يسهم أكثر من شخص أو فريق في الخطوات التي تبني نموذجًا.
- للخطوات احتياجات حساب مختلفة جدًا، مثل حساب الميزات الموزع والتدريب على GPU.
- تحتاج قابلية إعادة الإنتاج والنسب للتدقيق، أو التصحيح، أو القرارات المنظَّمة.
- تريد الانتقال من دفتر ملاحظات إلى التدريب المستمر، أتمتة «المستوى 1» الموصوفة في إرشادات MLOps من Google.
- ينبغي تخزين الخطوات المكلفة مؤقتًا حتى تتكرر التجارب بسرعة.

## متى لا تستخدمه

- البحث الاستكشافي حيث تتغير الخطوات نفسها كل ساعة؛ فإضفاء الطابع الرسمي مبكرًا يجمّد الشكل الخطأ. رقِّ العمل إلى خط أنابيب حالما يستقر.
- نموذج مدرّب مرة ونادرًا ما يُعاد تدريبه، إن حدث، مثل مصنِّف مجمّد مضمّن في إصدار برنامج ثابت لجهاز.
- استدعاء نموذج أساس مستضاف عبر واجهة برمجية دون تدريب أو ضبط دقيق؛ فلا شيء للبناء، وإن ظل التقييم قابلًا للأتمتة.
- حين يستغرق التشغيل كاملًا دقائق على آلة واحدة ويملكه شخص واحد. فسكربت واحد مختبر جيدًا تحت التحكم بالإصدارات، بفحص بيانات في أعلاه، قد يكفي حتى تظهر القوى المذكورة أعلاه.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| نماذج قابلة لإعادة الإنتاج بنسب من البيانات إلى التنبؤ | المنسِّق، ومخزن البيانات الوصفية، والحاويات بنية تحتية حقيقية للتشغيل |
| تلتقط البوابات البيانات السيئة والنماذج الضعيفة قبل الإصدار | التصحيح عبر الحاويات أصعب من التنقل خطوة بخطوة في دفتر ملاحظات |
| التخزين المؤقت والحساب لكل خطوة يجعلان إعادة التدريب أسرع وأرخص | حدود الخطوات تضيف كلفة سلسلة وكلفة تخزين للنواتج |
| الواجهات الواضحة تتيح للفرق امتلاك الخطوات باستقلال | دقة خطوات سيئة الاختيار تنشئ إما كتلًا ضخمة أو سربًا من الخطوات الصغيرة |
| يمكّن التدريب المستمر ومُطلِقات إعادة التدريب الآلية | تحتاج عتبات البوابات ضبطًا؛ فالصارمة جدًا تحجب نماذج جيدة، والمتساهلة جدًا تمرر السيئة |

التوتر المحوري بين الصرامة وسرعة التكرار. كل حد، ومخطط، وبوابة يضيف أمانًا ويكلف مرونة، وسيلتف علماء البيانات حول خط أنابيب يجعل تجربة من سطر واحد تستغرق ساعة. احسمه بترك كود الخطوة نفسه يعمل محليًا على عينات صغيرة وفي المنسِّق بالحجم الكامل، وبالتخزين المؤقت بقوة حتى لا تعيد التشغيل إلا الخطوات المتغيرة، وبالبدء بخطوات قليلة خشنة (الاستيعاب، والتحقق، والتدريب، والتقييم) وعدم تقسيمها إلا حين تفترق احتياجات حساب خطوة أو ملكيتها.

## ملاحظات التنفيذ

- **ميّز هذا عن خط أنابيب النشر.** [خط أنابيب النشر](../خط-أنابيب-النشر/) يبني الكود ويصدره. وخط أنابيب تعلم الآلة نفسه كود ينبغي أن يختبره خط أنابيب نشر ويصدره؛ وتشغيلاته تنتج النماذج. ولدى الإعدادات الناضجة الاثنان، إضافة إلى مسار إصدار للنماذج عبر [إصدارات النماذج](../إصدارات-النماذج/).
- **ميّز هذا عن الأنابيب والمرشحات.** تبث [الأنابيب والمرشحات](../الأنابيب-والمرشحات/) السجلات عبر مراحل داخل العملية أو عبر المراسلة. وتتبادل خطوات خط أنابيب تعلم الآلة نواتج كاملة على دفعات، وتأتي قيمته من التخزين المؤقت، والنسب، والبوابات.
- **شارك كود التحويل مع التقديم.** الانحراف بين التدريب والتقديم هو الإخفاق الكلاسيكي. استخدم [التحويل (ML)](../التحويل-ml/) أو [مخزن الميزات](../مخزن-الميزات/) حتى تشغّل خطوة التحويل ومسار التقديم منطقًا متطابقًا.
- **ثبّت البيانات، لا الكود وحده.** ينبغي أن يأخذ الاستيعاب لقطة لإصدار غير قابل للتغيير من البيانات المصدر أو يشير إليه؛ فالاستعلام على جدول حي غير قابل لإعادة الإنتاج.
- **تحقق من التوزيعات، لا المخططات وحدها.** العمود ذو النوع الصحيح وضعف المتوسط المعتاد هو الإخفاق الأكثر شيوعًا. قارن الإحصاءات بخط أساس.
- **اجعل الخطوات متساوية القوة وقابلة لإعادة المحاولة.** سيعيد المنسِّق محاولتها وتشغيلها. ولخطوات التدريب الطويلة، اكتب [نقاط الحفظ](../نقاط-الحفظ/) حتى تستأنف إعادة المحاولة بدلًا من البدء من جديد.
- **أعطِ كود الخطوات إصدارًا صراحة.** يجب أن تتضمن مفاتيح التخزين المؤقت إصدار كود الخطوة، وإلا تُخطّي إصلاح خلل لأن المدخلات تبدو دون تغيير.
- **اختبر خط الأنابيب نفسه.** شغّله من الطرف إلى الطرف في التكامل المستمر على مجموعة بيانات تجريبية صغيرة، واختبر منطق كل خطوة وحدويًا. وML Test Score لـBreck وزملائه قائمة تحقق مفيدة.
- **فضّل التنسيق المركزي على تصميم الرقصات هنا.** يناسب محرك [التنسيق المركزي](../التنسيق-المركزي/) بتاريخ تشغيلات مرئي عمل تعلم الآلة أفضل بكثير من خطوات تتفاعل مع أحداث بعضها.

## استخدامات معروفة

- تعرّف TensorFlow Extended (TFX) مكونات معيارية (ExampleGen، وStatisticsGen، وSchemaGen، وExampleValidator، وTransform، وTrainer، وEvaluator، وPusher) وتشغّلها على منسِّقات مثل Kubeflow Pipelines أو Apache Airflow.
- يشغّل Kubeflow Pipelines خطوات في حاويات رسمًا موجهًا غير دوري على Kubernetes مع تتبع النواتج والتخزين المؤقت.
- توفر Vertex AI Pipelines وخطوط أنابيب Azure Machine Learning تنفيذ خطوط أنابيب مُدارًا مع النسب وإعادة استخدام الخطوات.
- يُستخدم Apache Airflow على نطاق واسع لجدولة رسوم التدريب ومنح الدرجات الدفعي.
- وحّدت منصة Michelangelo في Uber سير عمل إدارة البيانات، والتدريب، والتقييم، ونشر النماذج عبر فرق Uber.

## أنماط ذات صلة

- [إصدارات النماذج](../إصدارات-النماذج/): تتلقى كل نموذج مسجل وتحكم إصداره للمستهلكين.
- [مخزن الميزات](../مخزن-الميزات/): يوفر ميزات متسقة ذات إصدارات لخطوتي التحويل والتدريب.
- [التحويل (ML)](../التحويل-ml/): يبقي المعالجة المسبقة متطابقة بين خط الأنابيب والتقديم.
- [التقييم المستمر للنموذج](../التقييم-المستمر-للنموذج/): يراقب الإنتاج ويطلق خط الأنابيب حين تنخفض الجودة.
- [خط أنابيب النشر](../خط-أنابيب-النشر/): النظير في إصدار الكود الذي ينبغي أن يختبر تعريف خط الأنابيب نفسه ويشحنه.
- [الأنابيب والمرشحات](../الأنابيب-والمرشحات/): تفكيك ذو صلة لبث السجلات، دون تخزين مؤقت للنواتج أو بوابات.
- [التنسيق المركزي](../التنسيق-المركزي/): أسلوب التنسيق الذي يستخدمه مشغّل خط أنابيب تعلم الآلة.
- [نقاط الحفظ](../نقاط-الحفظ/): تتيح لخطوات التدريب الطويلة الاستئناف بعد الإخفاق.

## المراجع وقراءات إضافية

- Valliappa Lakshmanan وSara Robinson وMichael Munn، *Machine Learning Design Patterns*، O'Reilly Media، 2020، الفصل 6، «Reproducibility Design Patterns»، الذي يغطي Workflow Pipeline. <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- D. Sculley وآخرون، «Hidden Technical Debt in Machine Learning Systems»، Advances in Neural Information Processing Systems 28 (NeurIPS)، 2015. <https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html>
- Denis Baylor وآخرون، «TFX: A TensorFlow-Based Production-Scale Machine Learning Platform»، Proceedings of the 23rd ACM SIGKDD International Conference on Knowledge Discovery and Data Mining، 2017. <https://doi.org/10.1145/3097983.3098021>
- Eric Breck وShanqing Cai وEric Nielsen وMichael Salib وD. Sculley، «The ML Test Score: A Rubric for ML Production Readiness and Technical Debt Reduction»، IEEE International Conference on Big Data، 2017.
- Google Cloud، «MLOps: Continuous delivery and automation pipelines in machine learning»، Cloud Architecture Center. <https://cloud.google.com/architecture/mlops-continuous-delivery-and-automation-pipelines-in-machine-learning>
- Danilo Sato وArif Wider وChristoph Windheuser، «Continuous Delivery for Machine Learning»، martinfowler.com، 2019. <https://martinfowler.com/articles/cd4ml.html>
- توثيق TensorFlow، «TFX: ML Production Pipelines». <https://www.tensorflow.org/tfx>
- توثيق Kubeflow، «Kubeflow Pipelines». <https://www.kubeflow.org/docs/components/pipelines/>
- Microsoft، «What are machine learning pipelines?»، Microsoft Learn. <https://learn.microsoft.com/en-us/azure/machine-learning/concept-ml-pipelines>
- Jeremy Hermann وMike Del Balso، «Meet Michelangelo: Uber's Machine Learning Platform»، مدونة Uber Engineering، 2017. <https://www.uber.com/blog/michelangelo-machine-learning-platform/>
