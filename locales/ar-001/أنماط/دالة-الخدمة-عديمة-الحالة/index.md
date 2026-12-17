---
title: دالة الخدمة عديمة الحالة
slug: دالة-الخدمة-عديمة-الحالة
category: ai-and-ml
kind: pattern
summary: صدّر نموذجًا مدرّبًا دالةً تربط الطلب بتنبؤ دون حالة لكل طلب، وقدّمها خلف نقطة نهاية ويب تستطيع التوسع أفقيًا بحرية.
aliases:
  - دالة الخدمة عديمة الحالة
  - نقطة نهاية التنبؤ المتصل
  - النموذج كخدمة
  - Stateless Serving Function
  - Online prediction endpoint
  - Model-as-a-service
tags:
  - machine-learning
  - model-serving
  - inference
  - scalability
related:
  - الخدمة-على-دفعات
  - التنبؤات-على-مرحلتين
  - إصدارات-النماذج
  - التحويل-ml
  - مخزن-الميزات
  - التوسع-التلقائي
  - المعمارية-عديمة-الخوادم
  - مراقبة-نقطة-نهاية-الصحة
---
# دالة الخدمة عديمة الحالة

## ملخص

تحوّل دالة الخدمة عديمة الحالة نموذجًا مدرّبًا إلى دالة نقية من ميزات المدخل إلى تنبؤ، مصدّرة بصيغة محايدة للغة ومستضافة خلف نقطة نهاية HTTP أو gRPC. وتُحمَّل أوزان النموذج مرة واحدة ولا تتغير أبدًا أثناء التقديم، ولا يعتمد أي طلب على طلب سابق. وهذا يتيح لك تشغيل ما تحتاجه الحركة من النسخ المتطابقة، ووضعها خلف موازن حمل، واستدعاء النموذج من أي لغة.

## أسماء أخرى

نقطة نهاية التنبؤ المتصل (Online prediction endpoint)، ونقطة نهاية الاستدلال في الوقت الحقيقي (real-time inference endpoint)، والنموذج كخدمة (model-as-a-service). وتنفّذها أنظمة تقديم مثل TensorFlow Serving وTorchServe وKServe منتجًا.

## الغرض

جعل نموذج مدرّب قابلًا للاستدعاء من عملاء كثيرين، بأي لغة، بزمن استجابة منخفض وقابلية توسع أفقية، بتغليفه دالةً [عديمة الحالة](https://en.wikipedia.org/wiki/Stateless_protocol) خلف واجهة شبكية.

## المشكلة

درّب فريق علوم بيانات نموذج تسرب عملاء بـPython. يعيش في دفتر ملاحظات: حمّل كائنًا مخلَّلًا، واستدعِ `predict` على إطار بيانات، واحصل على احتمالات. والآن يريده ثلاثة مستهلكين. يريد تطبيق ويب دعم العملاء (TypeScript) درجة تسرب حين يفتح وكيل حسابًا. وتريدها خدمة بريد الاحتفاظ (Go) قبل إرسال العروض. وتريدها الواجهة الخلفية للجوال لتقرر هل تعرض شريط خصم.

المحاولة الأولى تضمّن نموذج Python في كل خدمة. وتفشل فورًا: خدمتان ليستا بـPython، وتتعارض اعتماديات النموذج مع اعتماديات تطبيق الويب، وكل تحديث للنموذج يتطلب الآن إعادة نشر ثلاث خدمات. والمحاولة الثانية تطبيق Flask صغير كتبه عالم بيانات، يحتفظ بإطار بيانات عام للطلبات الحديثة «للتصحيح»، ويحمّل النموذج بكسل عند أول طلب، وينهار عند 50 طلبًا في الثانية لأن كل عملية لا تستطيع معالجة إلا استدعاء واحد في كل مرة.

ما تحتاجه النموذج كخدمة: ناتج واحد، تقدمه عملية مصممة للاستدلال، تتوسع باستقلال عن مستدعيها، وتُحدَّث دون لمسهم.

## السياق والقوى المؤثرة

- **للتدريب والتقديم احتياجات مختلفة.** يريد التدريب دفاتر ملاحظات، وآلات كبيرة، ومكتبات مرنة. ويريد التقديم زمن استجابة منخفضًا، وصورًا صغيرة، وسلوكًا متوقعًا.
- **المستهلكون متعددو اللغات.** يحتاج عملاء مكتوبون بلغات كثيرة التنبؤات نفسها؛ واستدعاء الشبكة هو القاسم المشترك.
- **الحركة تتفاوت.** ترتفع الطلبات مع ساعات العمل والحملات؛ وتريد إضافة النسخ وإزالتها بحرية.
- **يجب أن يكون الاستدلال قابلًا لإعادة الإنتاج.** ينبغي أن ينتج المدخل نفسه المخرج نفسه، بغض النظر عن أي نسخة تعالجه أو ما سبقه.
- **يجب أن تطابق المعالجة المسبقة التدريب.** إن حسب التقديم الميزات بشكل مختلف عن التدريب، تنهار الدقة بصمت. وهذا هو الانحراف بين التدريب والتقديم.
- **النماذج تتغير.** ستعيد التدريب والنشر كثيرًا، وينبغي ألا يحتاج العملاء إلى التغيير حين تفعل.
- **التحميل مكلف.** قد يستغرق تحميل أوزان النموذج ثوانٍ أو دقائق، فتحمّلها مرة لكل عملية، لا لكل طلب.

## الحل

صدّر النموذج، مع معالجته المسبقة، دالةً واحدة بتوقيع مدخل ومخرج معلن. واستضف تلك الدالة في عملية تقديم تحمّلها عند البدء، وتكشفها عبر HTTP أو gRPC، ولا تحتفظ بحالة قابلة للتغيير بين الطلبات. وشغّل عدة نسخ متطابقة خلف موازن حمل ووسّعها حسب الطلب.

يشير «عديم الحالة» إلى حالة معالجة الطلبات. فالعملية تحمل حالة: أوزان النموذج وأي جداول بحث. لكن تلك الحالة للقراءة فقط بعد البدء، ومتطابقة عبر النسخ، ولا تُستبدل إلا بنشر إصدار جديد. ولا شيء يفعله طلب يؤثر في الطلب التالي. وتلك الخاصية هي ما يجعل النسخ قابلة للتبادل والخدمة سهلة التوسع، والتخزين المؤقت، وإعادة المحاولة، والتراجع.

المشاركون:

- **ناتج النموذج المصدَّر**: النموذج المدرّب بصيغة قابلة للنقل (TensorFlow SavedModel، أو ONNX، أو TorchScript) بتوقيع معلن: مدخلات مسماة، وأنواع، وأشكال، ومخرجات.
- **المعالجة المسبقة**: تحويلات الميزات، ويُفضّل تصديرها داخل الناتج أو مشاركتها مع كود التدريب، كما في نمط [التحويل (ML)](../التحويل-ml/).
- **دالة التقديم**: الكود الذي يتحقق من الطلب، ويحوّله إلى موترات، ويستدعي النموذج، وينسّق الاستجابة.
- **بيئة تشغيل التقديم ونقطة النهاية**: خادم HTTP أو gRPC، بفحوص صحة ومقاييس، مغلّف حاويةً أو منشور على منصة عديمة الخوادم.
- **موازن الحمل والموسّع التلقائي**: يوزّعان الطلبات ويضبطان عدد النسخ.
- **العملاء**: أي خدمة ترسل ميزات وتتلقى تنبؤات.

فكرتان مرافقتان تكمّلان النمط. ينبغي أن يستطيع العملاء إرسال دفعة من المثيلات في طلب واحد، لأن النماذج أكفأ بكثير على الدفعات. وينبغي أن تتضمن الاستجابات إصدار النموذج، حتى يمكن تتبع كل تنبؤ إلى الناتج الذي صنعه.

## البنية

```mermaid
flowchart LR
    subgraph Training
        Train[Training job] --> Export[Export model plus preprocessing with signature]
    end
    Export --> Registry[(Model registry)]
    Registry --> R1[Replica 1: serving function]
    Registry --> R2[Replica 2: serving function]
    Registry --> R3[Replica N: serving function]
    ClientA[Support web app] --> LB[Load balancer]
    ClientB[Email service] --> LB
    ClientC[Mobile backend] --> LB
    LB --> R1
    LB --> R2
    LB --> R3
```

ينتج التدريب ناتجًا بتوقيع ثابت وينشره في سجل. وتحمّل كل نسخة تقديم الناتج عند البدء وتكون جاهزة حين يكتمل التحميل. ولا يعرف العملاء إلا رابط نقطة النهاية ومخطط الطلب. ولأن كل نسخة متطابقة وعديمة الحالة، يستطيع موازن الحمل إرسال أي طلب إلى أي مكان، ويستطيع الموسّع التلقائي إضافة النسخ أو إزالتها في أي وقت.

## مثال

تقدم خدمة TypeScript هذه نموذج التسرب المصدَّر إلى ONNX، باستخدام حزمة `onnxruntime-node` وخادم HTTP المدمج في Node. وتعيش المعالجة المسبقة في وحدة واحدة يستخدمها خط أنابيب التدريب أيضًا لبناء متجهات ميزاته، فيحسب الجانبان الميزات بالطريقة نفسها.

```typescript
// features.ts: shared by the training pipeline and the serving function.
export const PLANS = ["basic", "plus", "pro"] as const;
export type Plan = (typeof PLANS)[number];

export interface CustomerFeatures {
  tenureMonths: number;
  monthlySpendUsd: number;
  supportTickets90d: number;
  daysSinceLastLogin: number;
  plan: Plan;
}

export const FEATURE_WIDTH = 4 + PLANS.length;

export function parseFeatures(value: unknown): CustomerFeatures {
  if (typeof value !== "object" || value === null) throw new TypeError("instance must be an object");
  const v = value as Record<string, unknown>;
  const num = (key: string): number => {
    const n = v[key];
    if (typeof n !== "number" || !Number.isFinite(n) || n < 0) throw new TypeError(`${key} must be a non-negative number`);
    return n;
  };
  if (!PLANS.includes(v.plan as Plan)) throw new TypeError(`plan must be one of ${PLANS.join(", ")}`);
  return {
    tenureMonths: num("tenureMonths"),
    monthlySpendUsd: num("monthlySpendUsd"),
    supportTickets90d: num("supportTickets90d"),
    daysSinceLastLogin: num("daysSinceLastLogin"),
    plan: v.plan as Plan,
  };
}

export function toVector(f: CustomerFeatures): number[] {
  return [
    Math.min(f.tenureMonths, 120) / 120,
    Math.log1p(f.monthlySpendUsd),
    Math.min(f.supportTickets90d, 20),
    Math.min(f.daysSinceLastLogin, 365) / 365,
    ...PLANS.map((p) => (p === f.plan ? 1 : 0)),
  ];
}
```

```typescript
// server.ts: the stateless serving function.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import * as ort from "onnxruntime-node";
import { FEATURE_WIDTH, parseFeatures, toVector, type CustomerFeatures } from "./features.js";

const MAX_INSTANCES = 256;
const MAX_BODY_BYTES = 1_000_000;

class ChurnModel {
  private constructor(
    private readonly session: ort.InferenceSession,
    readonly version: string,
  ) {}

  static async load(path: string, version: string): Promise<ChurnModel> {
    return new ChurnModel(await ort.InferenceSession.create(path), version);
  }

  async predict(instances: readonly CustomerFeatures[]): Promise<number[]> {
    const data = new Float32Array(instances.length * FEATURE_WIDTH);
    instances.forEach((instance, row) => data.set(toVector(instance), row * FEATURE_WIDTH));
    const input = new ort.Tensor("float32", data, [instances.length, FEATURE_WIDTH]);
    const outputs = await this.session.run({ [this.session.inputNames[0]!]: input });
    const probabilities = outputs[this.session.outputNames[0]!]!.data as Float32Array;
    return Array.from(probabilities, (p) => Math.round(p * 10_000) / 10_000);
  }
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY_BYTES) throw new RangeError("request body too large");
    chunks.push(chunk as Buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

// Loaded once per process; read-only afterward.
const model = await ChurnModel.load(
  process.env.MODEL_PATH ?? "/models/churn/model.onnx",
  process.env.MODEL_VERSION ?? "churn-2026-11-28",
);

const server = createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/healthz") return send(res, 200, { status: "ok", modelVersion: model.version });
  if (req.method !== "POST" || req.url !== "/v1/models/churn:predict") return send(res, 404, { error: "not found" });

  let instances: CustomerFeatures[];
  try {
    const body = (await readJson(req)) as { instances?: unknown };
    if (!Array.isArray(body.instances) || body.instances.length === 0 || body.instances.length > MAX_INSTANCES) {
      return send(res, 400, { error: `instances must be an array of 1 to ${MAX_INSTANCES} items` });
    }
    instances = body.instances.map(parseFeatures);
  } catch (error) {
    return send(res, 400, { error: error instanceof Error ? error.message : "invalid request" });
  }

  try {
    const probabilities = await model.predict(instances);
    send(res, 200, {
      modelVersion: model.version,
      predictions: probabilities.map((churnProbability) => ({ churnProbability })),
    });
  } catch (error) {
    console.error("inference failed", error);
    send(res, 500, { error: "inference failed" });
  }
});

server.listen(Number(process.env.PORT ?? 8080));
process.on("SIGTERM", () => server.close(() => process.exit(0)));
```

يستطيع أي عميل الآن استدعاء النموذج، بأي لغة:

```typescript
const response = await fetch("https://ml.internal.example.com/v1/models/churn:predict", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    instances: [
      { tenureMonths: 7, monthlySpendUsd: 49, supportTickets90d: 3, daysSinceLastLogin: 21, plan: "plus" },
    ],
  }),
  signal: AbortSignal.timeout(500),
});
const { modelVersion, predictions } = (await response.json()) as {
  modelVersion: string;
  predictions: { churnProbability: number }[];
};
console.log(modelVersion, predictions[0]?.churnProbability);
```

لا تحتفظ الخدمة بتاريخ للطلبات، وتحمّل النموذج قبل أن تبدأ الاستماع، وتتحقق من المدخل بصرامة (المدخل السيئ 400، لا تنبؤ غريب)، وتحد حجم الدفعة، وتبلّغ عن إصدار النموذج في كل استجابة. وصيغة المدخل بمصفوفة `instances` تحاكي الاصطلاح المستخدم في واجهة REST لـTensorFlow Serving وبروتوكول V1 لـKServe، وهو ما يبقي العملاء قابلين للنقل عبر حزم التقديم.

## متى تستخدمه

- تحتاج عدة تطبيقات، ربما بلغات مختلفة، تنبؤات من النموذج نفسه.
- التنبؤات مطلوبة بشكل متزامن، ضمن تفاعل مستخدم أو مسار طلب، عادةً في عشرات إلى مئات أجزاء الثانية.
- تتفاوت الحركة بما يكفي لتريد توسيع النسخ وتقليصها باستقلال عن الخدمات المستدعية.
- تعيد تدريب النموذج ونشره كثيرًا وتريد العملاء غير متأثرين بتلك عمليات النشر.
- المدخلات اللازمة للتنبؤ متاحة وقت الطلب، إما في الطلب أو من [مخزن الميزات](../مخزن-الميزات/) منخفض زمن الاستجابة.

## متى لا تستخدمه

- تحتاج تنبؤات لملايين السجلات على جدول، ولا أحد ينتظر أيًّا منها منفردًا. فـ[الخدمة على دفعات](../الخدمة-على-دفعات/) أرخص بكثير.
- يجب أن يعمل النموذج حيث لا شبكة موثوقة، مثل على جهاز. ضمّنه هناك، ربما مرحلةً أولى من [التنبؤات على مرحلتين](../التنبؤات-على-مرحلتين/).
- يعتمد التنبؤ على حالة متراكمة لجلسة، مثل نموذج تدفقي يحمل حالة خفية عبر الأحداث. احتفظ بالحالة في العميل أو في مخزن خارجي ومرّرها، أو استخدم معالج تدفق ذا حالة.
- نموذج صغير واحد تستدعيه خدمة واحدة باللغة نفسها بمعدلات عالية جدًا. فاستدعاء مكتبة داخل العملية قد يكون أبسط وأسرع من قفزة شبكة.
- المدخلات ضخمة (فيديوهات طويلة، ووثائق كبيرة) والاستدعاء المتزامن سينتهي بانتهاء المهلة. استخدم واجهة برمجية لمهام غير متزامنة بدلًا من ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| وصول محايد للغة لكل عميل عبر واجهة برمجية مستقرة | تضيف قفزة شبكة وكلفة سلسلة لكل تنبؤ |
| النسخ قابلة للتبادل، فالتوسع، وإعادة المحاولة، والتراجع بسيطة | البدء البارد بطيء حين يجب تحميل نماذج كبيرة قبل التقديم |
| عمليات نشر النموذج مستقلة عن عمليات نشر العملاء | يصبح التحقق من المدخلات وإصدارات المخطط عقدًا عامًا يجب صيانته |
| التوقيعات المصدَّرة مع المعالجة المسبقة تقلل الانحراف بين التدريب والتقديم | المعالجة المسبقة التي تحتاج بيانات خارجية (مجمّعات، وتاريخ) لا تتسع داخل الدالة |
| تناسب البنية التحتية المعيارية: الحاويات، وموازنات الحمل، والموسّعات التلقائية، وعديمة الخوادم | النسخ الخاملة، خاصة مع GPU، تكلف مالًا حتى حين تكون الحركة منخفضة |

التوتر المحوري بين البساطة والحالة التي يحتاجها النموذج فعلًا. الدالة النقية من الطلب إلى التنبؤ سهلة التوسع والفهم، لكن الميزات المفيدة كثيرًا ما تعتمد على التاريخ (آخر 30 يومًا من نشاط العميل) الذي لا يحتويه الطلب. ودفع تلك الحالة إلى الدالة يكسر انعدام الحالة؛ وجعل العميل يحسبها يبعثر منطق الميزات عبر الخدمات. والحل المعتاد إبقاء دالة التقديم عديمة الحالة وجلب الميزات القائمة على التاريخ من مخزن مشترك محسَّن للقراءة، فيرى كل العملاء وخط أنابيب التدريب القيم نفسها.

## ملاحظات التنفيذ

- **حمّل قبل الاستماع.** لا تبلّغ عن الجاهزية إلا بعد تحميل النموذج وتشغيل استدلال تسخين، واربط ذلك بـ[مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/) حتى لا يوجّه موازن الحمل أبدًا إلى نسخة باردة.
- **ضع المعالجة المسبقة داخل الناتج المصدَّر حيث أمكن.** وإلا فشارك وحدة معالجة مسبقة واحدة بين التدريب والتقديم، كما في المثال، واختبر أن كليهما ينتج متجهات متطابقة للمدخل نفسه.
- **اقبل الدفعات وفعّل التجميع على جانب الخادم.** تستطيع بيئات تشغيل كثيرة تجميع الطلبات المتزامنة في دفعة موترات واحدة لإنتاجية أفضل على المسرّعات، بكلفة زمن استجابة صغيرة.
- **أعطِ كل شيء إصدارًا.** أعد إصدار النموذج في كل استجابة، وأبقِ الإصدارات القديمة قابلة للنشر، ووجّه حسب الإصدار أثناء الطرح؛ انظر [إصدارات النماذج](../إصدارات-النماذج/).
- **اختر إشارة التوسع الصحيحة.** استخدام المعالج بديل ضعيف للاستدلال المقيد بـGPU. توسّع على تزامن الطلبات أو زمن الاستجابة بـ[التوسع التلقائي](../التوسع-التلقائي/)، واحتفظ بحد أدنى لعدد النسخ لتجنب [البدء البارد](https://en.wikipedia.org/wiki/Cold_start_(computing)).
- **عديمة الخوادم تناسب النماذج الصغيرة.** تعمل [المعمارية عديمة الخوادم](../المعمارية-عديمة-الخوادم/) جيدًا للنماذج التي تُحمَّل في ثانية أو اثنتين وترى حركة متقطعة؛ والنماذج الكبيرة أفضل على نسخ تعمل دائمًا.
- **مرّر مفاتيح العملاء.** دع العملاء يلحقون معرّفًا بكل مثيل وأعده إليهم، حتى يستطيعوا مطابقة النتائج بالمدخلات حتى لو تغير الترتيب أو أُعيدت محاولة الطلب.
- **سجّل المدخلات والمخرجات.** عينة من الطلبات والتنبؤات، مفتاحها معرّف، هي ما يتيح لك لاحقًا ربط التنبؤات بالحقيقة الأرضية لـ[التقييم المستمر للنموذج](../التقييم-المستمر-للنموذج/).

## استخدامات معروفة

- يحمّل TensorFlow Serving نواتج SavedModel ويكشفها عبر واجهات REST وgRPC، بنقطة نهاية `:predict` تقبل مصفوفة `instances`.
- يوفر KServe بروتوكول استدلال معياريًا وتوسعًا تلقائيًا (بما فيه التقليص إلى الصفر) للنماذج على Kubernetes.
- تستضيف نقاط النهاية المُدارة مثل نقاط النهاية المتصلة في Azure Machine Learning، ونقاط النهاية في الوقت الحقيقي في Amazon SageMaker، ونقاط نهاية Google Cloud Vertex AI النماذجَ المصدَّرة خدماتٍ قابلة للتوسع عديمة الحالة.
- ONNX Runtime وNVIDIA Triton Inference Server بيئتا تشغيل مستخدمتان على نطاق واسع خلف مثل هذه نقاط النهاية.
- استكشف Clipper، نظام بحثي من UC Berkeley، التجميع التكيفي للدفعات واختيار النماذج فوق حاويات نماذج عديمة الحالة.

## أنماط ذات صلة

- [الخدمة على دفعات](../الخدمة-على-دفعات/): النظير دون اتصال، يمنح درجات لمجموعات بيانات كبيرة على جدول بدلًا من الإجابة عن الطلبات واحدًا واحدًا.
- [التنبؤات على مرحلتين](../التنبؤات-على-مرحلتين/): تستخدم عادةً دالة خدمة عديمة الحالة مرحلتَها السحابية.
- [إصدارات النماذج](../إصدارات-النماذج/): تتيح لعدة إصدارات من الدالة العمل جنبًا إلى جنب للطرح والتوافق.
- [التحويل (ML)](../التحويل-ml/): يبقي المعالجة المسبقة متطابقة بين التدريب والتقديم بتغليفها مع النموذج.
- [مخزن الميزات](../مخزن-الميزات/): يوفر الميزات القائمة على التاريخ وقت الطلب، فتستطيع الدالة نفسها البقاء عديمة الحالة.
- [التوسع التلقائي](../التوسع-التلقائي/): يضبط عدد النسخ، وهو ما يجعله انعدام الحالة آمنًا.
- [المعمارية عديمة الخوادم](../المعمارية-عديمة-الخوادم/): خيار استضافة لدوال التقديم الخفيفة.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): لا تبلّغ عن الجاهزية إلا بعد تحميل النموذج.

## المراجع وقراءات إضافية

- Valliappa Lakshmanan وSara Robinson وMichael Munn، *Machine Learning Design Patterns*، O'Reilly Media، 2020، الفصل 5، «Stateless Serving Function». <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Christopher Olston وزملاؤه، «TensorFlow-Serving: Flexible, High-Performance ML Serving»، 2017. <https://arxiv.org/abs/1712.06139>
- Daniel Crankshaw وزملاؤه، «Clipper: A Low-Latency Online Prediction Serving System»، USENIX NSDI 2017. <https://www.usenix.org/conference/nsdi17/technical-sessions/presentation/crankshaw>
- TensorFlow، «Serving models» (دليل TFX). <https://www.tensorflow.org/tfx/guide/serving>
- توثيق KServe. <https://kserve.github.io/website/>
- توثيق ONNX Runtime. <https://onnxruntime.ai/>
- Microsoft، «Online endpoints for real-time inference»، توثيق Azure Machine Learning. <https://learn.microsoft.com/en-us/azure/machine-learning/concept-endpoints-online>
- Chip Huyen، *Designing Machine Learning Systems*، O'Reilly Media، 2022. <https://www.oreilly.com/library/view/designing-machine-learning/9781098107956/>
