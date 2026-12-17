---
title: إصدارات النماذج
slug: إصدارات-النماذج
category: ai-and-ml
kind: pattern
summary: عامل كل نموذج مدرّب إصدارًا مرقّمًا غير قابل للتغيير بنسب مسجّل، وقدّم الإصدارات جنبًا إلى جنب حتى يستطيع العملاء والمشغّلون الاختيار، والمقارنة، والتراجع.
aliases:
  - إصدارات النماذج
  - نقاط نهاية النماذج ذات الإصدارات
  - سجل النماذج
  - Model Versioning
  - Versioned Model Endpoints
  - Model Registry
tags:
  - mlops
  - deployment
  - reproducibility
  - backward-compatibility
related:
  - خط-أنابيب-تعلم-الآلة
  - التقييم-المستمر-للنموذج
  - دالة-الخدمة-عديمة-الحالة
  - إصدارات-واجهة-برمجة-التطبيقات
  - الإصدار-الدلالي
  - إصدار-الكناري
  - نقاط-الحفظ
  - ابنِ-مرة-انشر-مرات
---
# إصدارات النماذج

## ملخص

تعطي إصدارات النماذج كل نموذج مدرّب معرّفًا غير قابل للتغيير، وتسجّل بالضبط ما أنتجه (الكود، والبيانات، والميزات، والمعاملات الفائقة)، وتنشر الإصدارات نقاط نهاية أو أسماء مستعارة منفصلة قابلة للعنونة. والعملاء الذين يعتمدون على سلوك نموذج يثبّتون إصدارًا؛ ويتبع الجميع غيرهم اسمًا مستعارًا متحركًا مثل `production`. فيصبح استبدال نموذج إصدارًا تستطيع مقارنته، وتجهيزه، والتراجع عنه، بدلًا من كتابة فوق ملف في دلو تخزين.

## أسماء أخرى

نقاط نهاية النماذج ذات الإصدارات (Versioned Model Endpoints)؛ وسجل النماذج (Model Registry؛ والسجل بدقة هو المخزن الذي يجعل النمط عمليًا، لكن فرقًا كثيرة تستخدم الاسمين بالتبادل).

## الغرض

ترك النموذج يتطور عبر إعادة التدريب وإعادة التصميم دون كسر التطبيقات التي تستهلك تنبؤاته، وجعل أي تنبؤ قابلًا للتتبع إلى النموذج بالضبط، ومن ثم إلى البيانات والكود بالضبط، الذي أنتجه.

## المشكلة

تخيّل شركة مدفوعات لديها نموذج منح درجات احتيال. تستدعي خدمة الدفع `POST /fraud/score` وتحظر أي معاملة تتجاوز درجتها 0.8. ويقرأ فريق تحليلات المخاطر الدرجات نفسها في لوحات معلومات، وتستخدمها خدمة استرداد المبالغ لتقرر أي النزاعات تعترض عليها.

يعيد فريق علوم البيانات تدريب النموذج كل أسبوع على معاملات حديثة، ويرفع النتيجة إلى `s3://models/fraud/latest/model.onnx`، ويعيد تشغيل كبسولات التقديم. وفي يوم ثلاثاء يشحنون إعادة تصميم: معمارية جديدة باحتمالات معايَرة. النموذج الجديد أفضل بكل مقياس دون اتصال، لكن درجاته موزعة بشكل مختلف. كانت الدرجة 0.8 تعني «أخطر 0.5 في المئة»؛ والآن تعني «أخطر 3 في المئة». فيبدأ الدفع برفض ستة أضعاف البطاقات المشروعة. لم يغيّر أحد سطرًا من كود الدفع، ولم يتغير شيء في عقد الواجهة البرمجية: الرابط نفسه، وشكل JSON نفسه، والرقم نفسه بين 0 و1.

وتكشف مراجعة الحادث مشكلات أسوأ. لا يستطيع الفريق قول أي نموذج منح الدرجة لمعاملة متنازع عليها محددة الشهر الماضي، لأن `latest` كُتب فوقه أربع مرات منذ ذلك الحين. ولا يستطيعون التراجع، لأن الناتج السابق ذهب. ولا يستطيعون إعادة إنتاج نموذج الشهر الماضي أيضًا، لأن استعلام التدريب قرأ من جدول حُدّث منذ ذلك الحين. ولرسم الاحتيال الشهري لدى فريق التحليلات قفزة لا يستطيع أحد تفسيرها.

السبب الجذري أن نموذج [تعلم الآلة](https://en.wikipedia.org/wiki/Machine_learning) ناتج إصدار سلوكه جزء من عقده، وكان يُدار كملف إعداد قابل للتغيير.

## السياق والقوى المؤثرة

- **النماذج تتغير أكثر بكثير من كود التطبيق.** قد تحدث إعادة التدريب على بيانات جديدة يوميًا أو أسبوعيًا، وكل تشغيل ينتج ناتجًا جديدًا بسلوك مختلف اختلافًا دقيقًا.
- **السلوك هو العقد، لا المخطط وحده.** قد يتشارك نموذجان مخطط مدخل ومخرج بينما يختلفان في معايرة الدرجات، أو مجموعة الوسوم، أو معنى العتبة. وكثيرًا ما يرمّز المستهلكون افتراضات عن ذلك السلوك.
- **المستهلكون يتحركون بسرعات مختلفة.** تستطيع لوحة معلومات تحمل نموذج جديد اليوم؛ وقد يحتاج قرار ائتمان منظَّم موافقة قبل الانتقال.
- **قابلية إعادة الإنتاج والتدقيق.** يحتاج المنظمون، والعملاء، وتصحيحك أنت معرفة أي نموذج اتخذ قرارًا وكيف بُني.
- **التراجع السريع.** حين يسيء نموذج جديد التصرف في الإنتاج، تريد السابق عائدًا في ثوانٍ، لا بعد إعادة تدريب.
- **كلفة تشغيل إصدارات كثيرة.** كل إصدار حي يستهلك ذاكرة، وحسابًا، وانتباهًا تشغيليًا.
- **الانحراف بين التدريب والتقديم.** النموذج لا يصلح إلا مع تحويلات الميزات التي دُرّب بها، فيجب أن ينتقل إصدار النموذج وإصدار كود الميزات معًا.

## الحل

عامل كل نموذج مدرّب كناتج بناء في خط أنابيب [ابنِ مرة، انشر مرات](../ابنِ-مرة-انشر-مرات/). كل تشغيل تدريب ينتج نموذجًا قابلًا للنشر يسجّل إصدارًا جديدًا غير قابل للتغيير، وتستطيع طبقة التقديم تحميل عدة إصدارات في آن.

المشاركون:

- **ناتج النموذج**: النموذج المسلسَل (الأوزان، والرسم، والمعالجة المسبقة)، المخزن بشكل غير قابل للتغيير والمعرّف بتجزئة محتوى.
- **سجل إصدار النموذج**: بيانات وصفية عن ناتج واحد: رقم إصدار، ورابط الناتج وتجزئته، والتزام كود التدريب، ولقطة مجموعة البيانات، وإصدار مخطط الميزات، والمعاملات الفائقة، ومقاييس التقييم، وعقد المخرج (مجموعة الوسوم، ودلالة الدرجات). وهذا [نسب بيانات](https://en.wikipedia.org/wiki/Data_lineage) النموذج.
- **سجل النماذج**: مخزن سجلات الإصدارات، إضافة إلى أسماء مستعارة أو مراحل مسماة (`staging`، و`production`، و`champion`) تشير إلى إصدارات محددة. وتحريك اسم مستعار هو كيف ترقّي أو تتراجع.
- **طبقة التقديم**: تحمّل إصدارًا واحدًا أو أكثر وتكشفها عند نقاط نهاية خاصة بالإصدار (`/fraud/v3/score`) ونقاط نهاية للأسماء المستعارة (`/fraud/production/score`). وتحمل كل استجابة الإصدار الذي أنتجها.
- **المستهلكون**: إما يثبّتون إصدارًا، قابلين مسؤولية الترحيل لاحقًا، أو يتبعون اسمًا مستعارًا، قابلين أن يتغير السلوك تحتهم ضمن وعد توافق متفق عليه.

القرار الحاسم ما الذي يُعد إصدارًا *رئيسيًا* جديدًا. يرسم Lakshmanan وRobinson وMunn الخط تقريبًا هنا: التغيير الذي يبدّل ما يعنيه النموذج لمستهلكيه (صيغة مخرج جديدة، أو مجموعة وسوم مختلفة) يستدعي نموذجًا أو نقطة نهاية جديدة، بينما التحديث الذي يحافظ على العقد، مثل إعادة التدريب على بيانات حديثة، يصبح إصدارًا جديدًا يستطيع العملاء تبنّيه حين يكونون جاهزين. والدرجات المعاد معايرتها تنتمي إلى الجانب الكاسر، كما يُظهر الحادث أعلاه. واستعارة [الإصدار الدلالي](../الإصدار-الدلالي/) تجعل هذا صريحًا: يتتبع الرقم الرئيسي عقد المستهلك، ويتتبع الرقم الفرعي إعادات التدريب، ويسجّل السجل الاثنين.

## البنية

```mermaid
flowchart LR
    P[ML Pipeline run] -->|register artifact + lineage| R[(Model Registry)]
    R -->|production alias: v3.4| S[Serving layer]
    R -->|staging alias: v4.0| S
    S --> V2[fraud v2.9]
    S --> V3[fraud v3.4]
    S --> V4[fraud v4.0]
    C1[Checkout: pinned v3] --> S
    C2[Dashboards: follows production] --> S
    C3[Shadow evaluator: staging] --> S
```

يدرّب تشغيل [خط أنابيب تعلم الآلة](../خط-أنابيب-تعلم-الآلة/) نموذجًا ويقيّمه ويسجّله بنسبه. ويسند السجل إصدارًا ويسجّل الأسماء المستعارة. وتحمّل طبقة التقديم كل إصدار مثبَّت أو ذي اسم مستعار، فيواصل الدفع استدعاء الإصدار الرئيسي 3 بينما تتبع لوحات المعلومات `production`، ويرسل مقيِّم حركة معكوسة إلى المرشح `staging`. والترقية تحديث للسجل، لا إعادة نشر، وكل تنبؤ موسوم بالإصدار الذي صنعه.

## مثال

يُظهر كود TypeScript أدناه جانب التطبيق: سجلًا بسجلات إصدارات غير قابلة للتغيير وأسماء مستعارة، وموجّه منح درجات يحل إصدارًا رئيسيًا مثبتًا أو اسمًا مستعارًا، ويستدعي النموذج المحمّل، ويختم الإصدار على الاستجابة. والتدريب وتخزين النواتج خارج المقتطف.

```typescript
import { createHash } from "node:crypto";

export interface ModelVersion {
  readonly name: string;            // "fraud"
  readonly major: number;           // consumer contract
  readonly minor: number;           // retrain within the contract
  readonly artifactUri: string;     // immutable location, never overwritten
  readonly artifactSha256: string;
  readonly trainingCommit: string;
  readonly datasetSnapshot: string; // for example a table snapshot id
  readonly featureSchema: string;   // must match the serving feature code
  readonly outputContract: string;  // "calibrated-probability", "raw-score", ...
  readonly metrics: Readonly<Record<string, number>>;
  readonly registeredAt: Date;
}

export type Alias = "staging" | "production";

export class ModelRegistry {
  private readonly versions = new Map<string, ModelVersion>();
  private readonly aliases = new Map<string, string>(); // "fraud:production" -> "fraud@3.4"

  register(input: Omit<ModelVersion, "minor" | "registeredAt">, artifact: Uint8Array): ModelVersion {
    const hash = createHash("sha256").update(artifact).digest("hex");
    if (hash !== input.artifactSha256) throw new Error("artifact hash does not match record");

    const sameMajor = [...this.versions.values()].filter(
      (v) => v.name === input.name && v.major === input.major,
    );
    if (sameMajor.some((v) => v.outputContract !== input.outputContract)) {
      throw new Error(`output contract changed: register as major ${input.major + 1}`);
    }
    const minor = sameMajor.reduce((max, v) => Math.max(max, v.minor + 1), 0);
    const version: ModelVersion = Object.freeze({ ...input, minor, registeredAt: new Date() });
    this.versions.set(key(version), version);
    return version;
  }

  setAlias(name: string, alias: Alias, major: number, minor: number): void {
    const target = `${name}@${major}.${minor}`;
    if (!this.versions.has(target)) throw new Error(`unknown version ${target}`);
    this.aliases.set(`${name}:${alias}`, target);
  }

  resolve(name: string, selector: Alias | { major: number }): ModelVersion {
    if (typeof selector === "string") {
      const target = this.aliases.get(`${name}:${selector}`);
      const version = target ? this.versions.get(target) : undefined;
      if (!version) throw new Error(`no ${selector} version for ${name}`);
      return version;
    }
    // A pinned major follows the latest minor inside that contract.
    const candidates = [...this.versions.values()]
      .filter((v) => v.name === name && v.major === selector.major)
      .sort((a, b) => b.minor - a.minor);
    if (candidates.length === 0) throw new Error(`no ${name} v${selector.major}`);
    return candidates[0];
  }
}

const key = (v: Pick<ModelVersion, "name" | "major" | "minor">) => `${v.name}@${v.major}.${v.minor}`;

export interface Transaction {
  id: string;
  amountCents: number;
  merchantCategory: string;
  cardAgeDays: number;
}

export interface LoadedModel {
  predict(features: Float32Array): Promise<number>;
}

export interface ScoreResponse {
  transactionId: string;
  score: number;
  modelVersion: string;  // always returned, always logged
  outputContract: string;
}

export class FraudScoringService {
  constructor(
    private readonly registry: ModelRegistry,
    private readonly loaded: Map<string, LoadedModel>, // keyed by "fraud@3.4"
    private readonly featurize: (schema: string, tx: Transaction) => Float32Array,
  ) {}

  async score(tx: Transaction, selector: Alias | { major: number }): Promise<ScoreResponse> {
    const version = this.registry.resolve("fraud", selector);
    const model = this.loaded.get(key(version));
    if (!model) throw new Error(`${key(version)} is registered but not loaded`);

    const features = this.featurize(version.featureSchema, tx); // features match the model
    const score = await model.predict(features);
    return { transactionId: tx.id, score, modelVersion: key(version), outputContract: version.outputContract };
  }
}
```

يربط الاستخدام عند حافة HTTP مقاطع الرابط بالمحدِّدات، فيثبّت `/fraud/v3/score` عقدًا ويتبع `/fraud/production/score` الاسم المستعار:

```typescript
function parseSelector(segment: string): Alias | { major: number } {
  if (segment === "production" || segment === "staging") return segment;
  const match = /^v(\d+)$/.exec(segment);
  if (!match) throw new Error(`bad model selector "${segment}"`);
  return { major: Number(match[1]) };
}

// Checkout pins v3 because its 0.8 threshold was tuned against v3 scores.
const result = await scoring.score(transaction, parseSelector("v3"));
auditLog.write({ ...result, decidedAt: new Date().toISOString() });

// Promotion after evaluation is an alias move; rollback is the same call with the old version.
registry.setAlias("fraud", "production", 4, 0);

declare const scoring: FraudScoringService;
declare const transaction: Transaction;
declare const auditLog: { write(entry: object): void };
declare const registry: ModelRegistry;
```

ثلاثة تفاصيل مهمة. يرفض السجل تسجيل عقد جديد تحت إصدار رئيسي قائم، وهو بالضبط الخطأ من الحادث. وينتقل مخطط الميزات مع الإصدار، فيُطبَّق التحويل الصحيح دائمًا. ويدخل نص الإصدار في كل استجابة وسجل تدقيق، فيصبح «أي نموذج قرر هذا؟» بحثًا بسيطًا.

## متى تستخدمه

- يستهلك أكثر من تطبيق تنبؤات نموذج، ولا يستطيعون جميعًا الترحيل في اليوم نفسه.
- يرمّز المستهلكون افتراضات عن دلالة الدرجات، مثل العتبات، أو مجموعات الوسوم، أو مواضع الترتيب.
- يجب أن تشرح القرارات السابقة أو تدققها: الائتمان، والاحتيال، والفرز الطبي، والإشراف على المحتوى، والتوظيف.
- تعيد التدريب بانتظام وتحتاج تراجعًا سريعًا حين يقصّر نموذج جديد في الإنتاج.
- تريد مقارنة المرشحين على حركة حية بـ[اختبار A/B](https://en.wikipedia.org/wiki/A/B_testing)، أو حركة الظل، أو [إصدار الكناري](../إصدار-الكناري/).

## متى لا تستخدمه

- تحليل لمرة واحدة أو نموذج دفتر ملاحظات تُستهلك تنبؤاته مرة ولا يُقدَّم أبدًا.
- مستهلك داخلي واحد يُنشر مع النموذج في وحدة إصدار واحدة؛ فوسم إصدار في البناء يكفي، دون نقاط نهاية متوازية.
- نماذج رخيصة إعادة الحساب ولا أحد يحفظ مخرجاتها أو يدققها، مثل ترتيب إكمال تلقائي مؤقت في نموذج أولي.
- بديلًا للمراقبة. فالاحتفاظ بالإصدارات القديمة لا يخبرك متى يتدهور الحالي؛ فذلك [التقييم المستمر للنموذج](../التقييم-المستمر-للنموذج/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يرقّي المستهلكون على جدولهم الخاص | كل إصدار حي يكلف ذاكرة، وحسابًا، وانتباه مناوبة |
| التراجع تحريك اسم مستعار يُقاس بالثواني | تبقى الإصدارات الرئيسية القديمة ما لم تفرض سياسة إيقاف |
| يمكن تتبع أي تنبؤ إلى كوده، وبياناته، وميزاته | التقاط النسب يحتاج انضباطًا عبر أدوات التدريب والبيانات |
| يمكّن مقارنة النماذج بالظل، والكناري، وA/B | تقرير ما هو «كاسر» في سلوك نموذج مسألة تقدير |
| يدعم التدقيق والشرح التنظيمي | قد يتأخر المستهلكون المثبِّتون بصمت عن إصلاحات الدقة والإنصاف |

التوتر المحوري بين الاستقرار للمستهلكين وحداثة النموذج. التثبيت يحمي العتبات وقواعد العمل اللاحقة، لكنه أيضًا يحجب المستهلكين عن التحسينات، ونموذج احتيال قديم حادث من نوع خاص. احسمه بعقد صريح: قل ما يستطيع الإصدار الفرعي تغييره (الدقة على بيانات حديثة، ضمن هامش معايرة موثق) وما يتطلب إصدارًا رئيسيًا جديدًا، وانشر تواريخ إيقاف للإصدارات الرئيسية القديمة، وأعطِ المستهلكين اسمًا مستعارًا للتجهيز حتى يستطيعوا اختبار الإصدار الرئيسي التالي قبل أن يضطروا لتبنيه.

## ملاحظات التنفيذ

- **لا تكتب فوق ناتج أبدًا.** استخدم [التخزين القابل للعنونة بالمحتوى](https://en.wikipedia.org/wiki/Content-addressable_storage) أو مسارات تُكتب مرة واحدة، وتحقق من التجزئة وقت التحميل.
- **أعطِ الحزمة كاملة إصدارًا.** النموذج عديم الفائدة دون معالجته المسبقة، وملفات مفرداته، وتعريفات ميزاته. غلّفها معًا، أو سجّل الإصدارات الدقيقة لكلٍّ منها، ويُفضّل من [مخزن الميزات](../مخزن-الميزات/).
- **ميّز إصدارات النماذج عن إصدارات الواجهات البرمجية.** تحكم [إصدارات واجهة برمجة التطبيقات](../إصدارات-واجهة-برمجة-التطبيقات/) شكل الطلب والاستجابة. وتحكم إصدارات النماذج السلوك خلفها. وكثيرًا ما تحتاج الاثنين، والإصدار الرئيسي الجديد للنموذج لا يتطلب دائمًا إصدار واجهة جديدًا.
- **ميّز الإصدارات عن نقاط الحفظ.** [نقاط الحفظ](../نقاط-الحفظ/) لقطات تدريب وسيطة للاستئناف واختيار الحقب؛ ولا يصبح إصدارًا مسجلًا إلا ما تشحنه.
- **أعد الإصدار وسجّله.** ضعه في ترويسة الاستجابة أو جسمها، وفي كل سجل تنبؤ، حتى تستطيع المراقبة تقسيم المقاييس حسب الإصدار.
- **أتمت التسجيل.** ينبغي أن يسجّل [خط أنابيب تعلم الآلة](../خط-أنابيب-تعلم-الآلة/) الإصدارات مع التقاط النسب تلقائيًا، لا بالرفع اليدوي أبدًا.
- **اربط الترقية بالتقييم.** لا تحرّك الاسم المستعار `production` إلا بعد نجاح المقاييس دون اتصال، وفحوص الإنصاف، ومرحلة ظل أو كناري.
- **تقاعد عمدًا.** تتبع أي المستهلكين يستدعون كل إصدار رئيسي، وحذّرهم، وأفرغ الإصدارات التي لا يستدعيها أحد.

## استخدامات معروفة

- يوفر MLflow Model Registry نماذج مسجلة ذات إصدارات، وأسماء مستعارة، ونسبًا عائدًا إلى تشغيلات التدريب.
- يحمّل TensorFlow Serving عدة إصدارات من نموذج ويتيح للعملاء طلب إصدار محدد أو موسوم.
- يجمع Amazon SageMaker Model Registry إصدارات النماذج في حزم نماذج بحالة موافقة.
- يسجّل Azure Machine Learning النماذج بأرقام إصدارات تلقائية ونسب إلى المهام ومجموعات البيانات.
- تخزن منصة Michelangelo في Uber كل نموذج مدرّب مع إعداده، وبياناته، ونتائج تقييمه، وتتيح للفرق نشر الإصدارات ومقارنتها.

## أنماط ذات صلة

- [خط أنابيب تعلم الآلة](../خط-أنابيب-تعلم-الآلة/): ينتج كل إصدار ويسجّله بنسبه.
- [التقييم المستمر للنموذج](../التقييم-المستمر-للنموذج/): يراقب الإصدارات الحية ويقرر متى يلزم إصدار جديد.
- [دالة الخدمة عديمة الحالة](../دالة-الخدمة-عديمة-الحالة/): شكل التقديم الذي يستضيف نقاط النهاية ذات الإصدارات.
- [إصدارات واجهة برمجة التطبيقات](../إصدارات-واجهة-برمجة-التطبيقات/): تعطي الواجهة إصدارات؛ وإصدارات النماذج تعطي السلوك خلفها إصدارات.
- [الإصدار الدلالي](../الإصدار-الدلالي/): اصطلاح الترقيم المستعار للإشارة إلى تغييرات العقد.
- [إصدار الكناري](../إصدار-الكناري/): كيف يكسب إصدار جديد الاسم المستعار `production` بتعريض محدود.
- [نقاط الحفظ](../نقاط-الحفظ/): لقطات وقت التدريب، متميزة عن الإصدارات المنشورة.
- [ابنِ مرة، انشر مرات](../ابنِ-مرة-انشر-مرات/): انضباط عدم القابلية للتغيير نفسه مطبقًا على نواتج البناء العادية.

## المراجع وقراءات إضافية

- Valliappa Lakshmanan وSara Robinson وMichael Munn، *Machine Learning Design Patterns*، O'Reilly Media، 2020، الفصل 6، «Reproducibility Design Patterns»، الذي يغطي إصدارات النماذج. <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- D. Sculley وآخرون، «Hidden Technical Debt in Machine Learning Systems»، Advances in Neural Information Processing Systems 28 (NeurIPS)، 2015. <https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html>
- Danilo Sato وArif Wider وChristoph Windheuser، «Continuous Delivery for Machine Learning»، martinfowler.com، 2019. <https://martinfowler.com/articles/cd4ml.html>
- Google Cloud، «MLOps: Continuous delivery and automation pipelines in machine learning»، Cloud Architecture Center. <https://cloud.google.com/architecture/mlops-continuous-delivery-and-automation-pipelines-in-machine-learning>
- توثيق MLflow، «MLflow Model Registry». <https://mlflow.org/docs/latest/ml/model-registry/>
- توثيق TensorFlow، «TensorFlow Serving Configuration». <https://www.tensorflow.org/tfx/serving/serving_config>
- Amazon Web Services، «Model Registration Deployment with Model Registry»، Amazon SageMaker AI Developer Guide. <https://docs.aws.amazon.com/sagemaker/latest/dg/model-registry.html>
- Microsoft، «MLOps model management with Azure Machine Learning»، Microsoft Learn. <https://learn.microsoft.com/en-us/azure/machine-learning/concept-model-management-and-deployment>
- Tom Preston-Werner، «Semantic Versioning 2.0.0». <https://semver.org/>
- Wikipedia، «MLOps». <https://en.wikipedia.org/wiki/MLOps>
