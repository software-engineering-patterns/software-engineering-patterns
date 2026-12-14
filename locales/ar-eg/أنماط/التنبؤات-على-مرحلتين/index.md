---
title: التنبؤات على مرحلتين
slug: التنبؤات-على-مرحلتين
category: ai-and-ml
kind: pattern
summary: قسّم التنبؤ إلى نموذج صغير سريع يعمل على الجهاز ويقرر ما إذا حدث شيء مثير للاهتمام، ونموذج أكبر في السحابة لا يعمل إلا حين يقول الأول نعم.
aliases:
  - التنبؤات على مرحلتين
  - الاستدلال المقسوم بين الطرف والسحابة
  - الاستدلال على مرحلتين
  - Two-Phase Predictions
  - Edge-cloud split inference
  - Two-stage inference
tags:
  - machine-learning
  - edge-computing
  - model-serving
  - mobile
related:
  - التتالي
  - دالة-الخدمة-عديمة-الحالة
  - الخدمة-على-دفعات
  - البديل-الاحتياطي
  - التدهور-الرشيق
  - التقييم-المستمر-للنموذج
  - إصدارات-النماذج
---
# التنبؤات على مرحلتين

## ملخص

تقسّم التنبؤات على مرحلتين مهمة تنبؤ واحدة عبر نموذجين في مكانين. يعالج نموذج مدمج على الجهاز (هاتف، أو كاميرا، أو مستشعر) السؤال المتكرر البسيط، مثل «هل في هذا الإطار شخص؟»، ويفعل ذلك دون اتصال وبرخص. ولا يرسل الجهاز المدخل إلى نموذج أكبر وأدق في السحابة للسؤال المفصّل إلا حين يقول نعم. فتحصل على استجابة الاستدلال على الجهاز وخصوصيته ودقة نموذج كبير، دون دفع كلفة السحابة لكل مدخل.

## أسماء أخرى

الاستدلال المقسوم بين الطرف والسحابة (Edge-cloud split inference)، والاستدلال على مرحلتين (two-stage inference)، والفرز على الجهاز (on-device triage). ورصد الكلمات المفتاحية متبوعًا بالتعرف على الكلام في السحابة أشهر مثيل.

## الغرض

تقديم التنبؤات في البيئات المقيدة بتشغيل نموذج صغير عند الطرف لقرار خشن، وتأجيل التنبؤ المكلف المفصّل إلى نموذج أكبر للمدخلات التي تحتاجه فقط.

## المشكلة

تبني جرس باب ذكيًا بالفيديو. يريد العملاء إشعارًا يقول ما حدث: «سُلّم طرد»، و«Alex عند الباب»، و«شخص مجهول». والنموذج الذي يستطيع التمييز بين تلك بحجم بضع مئات من الميغابايتات، ويحتاج GPU ليعمل في أقل من ثانية، ويُعاد تدريبه كل بضعة أسابيع مع وسم وجوه وأنواع طرود جديدة.

لجرس الباب معالج ARM منخفض الطاقة، وذاكرة محدودة، واتصال Wi-Fi منزلي ينقطع بين حين وآخر. يلتقط إطارًا عدة مرات في الثانية، طوال اليوم. وبث كل إطار إلى السحابة سيكلف ثروة في عرض النطاق والاستدلال، ويثير مخاوف خصوصية واضحة، ويفشل مع ذلك كلما رمش الـWi-Fi. وتشغيل النموذج الكبير على الجهاز مستحيل. وتقليصه ليتسع سيكلف دقة كثيرة في السؤال الدقيق.

معظم الإطارات تُظهر شرفة فارغة. والسؤال المكلف لا يحتاج إجابة إلا للجزء الصغير من الإطارات حيث يوجد أحد فعلًا.

## السياق والقوى المؤثرة

- **الأجهزة الطرفية مقيدة.** حدود الذاكرة، والحساب، والبطارية، والحرارة تستبعد النماذج الكبيرة.
- **الاتصال متقطع.** يجب أن يستمر الجهاز في العمل، جزئيًا على الأقل، حين لا يستطيع الوصول إلى السحابة.
- **معظم المدخلات غير مثيرة للاهتمام.** تُنطق كلمة التنبيه بضع مرات يوميًا؛ ويسمع الميكروفون الصوت باستمرار. والتصفية محليًا تزيل معظم الحركة.
- **بعض الأسئلة تحتاج نموذجًا كبيرًا.** التصنيف الدقيق، والتعرف بمفردات مفتوحة، والنتائج المخصصة تستفيد من حجم النموذج ومن بيانات حديثة لا تملكها إلا السحابة.
- **الخصوصية تفضّل المعالجة المحلية.** إرسال الإطارات أو المقاطع المهمة فقط يقلل البيانات التي تغادر المنزل.
- **زمن الاستجابة مهم لرد الفعل الأول.** ينبغي ألا ينتظر تشغيل ضوء أو رنين جرس رحلة ذهاب وعودة عبر الشبكة.
- **النموذجان يفترقان.** يُشحن النموذج الطرفي مع البرنامج الثابت ويُحدَّث ببطء؛ ونموذج السحابة قد يتغير أسبوعيًا.

## الحل

قسّم المسألة إلى سؤال خشن وآخر مفصّل، وضع كلًّا حيث يناسب.

- **المرحلة 1 (الطرف)** تجيب عن سؤال بسيط، ثنائي عادةً، باستدعاء (recall) عالٍ: كلمة تنبيه أم لا، شخص أم لا، شذوذ أم لا. ابنها من معمارية صغيرة، وقلّصها بـ[التكميم](https://en.wikipedia.org/wiki/Quantization_(signal_processing))، أو التقليم، أو [تقطير المعرفة](https://en.wikipedia.org/wiki/Knowledge_distillation)، وشغّلها ببيئة تشغيل على الجهاز. واضبط عتبتها لتفوّت الإيجابيات نادرًا؛ فالإيجابيات الكاذبة لا تكلف إلا استدعاء سحابة.
- **المرحلة 2 (السحابة)** تجيب عن السؤال المفصّل للمدخلات التي تمررها المرحلة 1. وهي نموذج كامل الحجم خلف نقطة نهاية متصلة، عادةً [دالة الخدمة عديمة الحالة](../دالة-الخدمة-عديمة-الحالة/)، ويمكن إعادة تدريبها ونشرها باستقلال.
- **الجهاز** يقرر متى يستدعي المرحلة 2، ويحد معدل تلك الاستدعاءات، ويعالج المهل المنتهية، ويعود إلى نتيجة المرحلة 1 وحدها حين تتعذر السحابة.

تنويعة تشغّل المرحلتين على الجهاز، مع تحميل النموذج الثاني عند الطلب فقط، أو تستبدل بنموذج السحابة نموذجًا دون اتصال يعالج البيانات المرفوعة لاحقًا عبر [الخدمة على دفعات](../الخدمة-على-دفعات/).

المشاركون:

- **النموذج الطرفي**: كاشف صغير، وسريع، عالي الاستدعاء يعمل على الجهاز.
- **البوابة**: منطق العتبة وحد المعدل الذي يقرر أي المدخلات تذهب إلى المرحلة 2.
- **نموذج السحابة**: نموذج كبير ودقيق يقدم تنبؤات مفصّلة عبر الشبكة.
- **معالج البديل**: ينتج نتيجة مفيدة متدهورة حين تكون المرحلة 2 غير متاحة.
- **القياس عن بعد**: يسجّل درجات المرحلة 1 ونتائج المرحلة 2، حتى يمكن تقييم النموذجين وإعادة تدريبهما.

يختلف هذا عن [التتالي](../التتالي/)، الذي يربط نماذج مدرّبة معًا لتوجيه الحالات غير العادية داخل بيئة تقديم واحدة. ففي التنبؤات على مرحلتين، يقود التقسيمَ المكانُ الذي تستطيع النماذج العمل فيه، وتُدرَّب المرحلتان، وتُنشران، وتُعطيان إصدارات منفصلة عادةً.

## البنية

```mermaid
sequenceDiagram
    participant Camera
    participant Edge as Edge model (device)
    participant Gate
    participant Cloud as Cloud model (endpoint)
    participant App as User notification
    Camera->>Edge: frame
    Edge->>Gate: person score
    alt score below threshold
        Gate-->>Camera: discard frame
    else score above threshold and not rate-limited
        Gate->>Cloud: frame (JPEG) with edge model version
        alt cloud answers in time
            Cloud-->>Gate: detailed label and confidence
            Gate->>App: "Package delivered"
        else timeout or offline
            Gate->>App: "Someone is at your door" (fallback)
        end
    end
```

يمر كل إطار عبر المرحلة 1، وهي رخيصة. وتُسقط البوابة معظمها. والإطار النادر الذي يمر يُرسل إلى المرحلة 2، مع بيانات وصفية مثل إصدار النموذج الطرفي. فإن أجابت المرحلة 2، يحصل المستخدم على إشعار دقيق؛ وإن لم تجب، يحصل المستخدم مع ذلك على إشعار خشن، لأن النموذج الطرفي يعرف أصلًا أن شيئًا حدث.

## مثال

يعمل كود TypeScript هذا على معالج تطبيقات جرس الباب. والنموذج الطرفي مخفي خلف واجهة؛ وعمليًا يغلّف بيئة تشغيل على الجهاز مثل LiteRT (سابقًا TensorFlow Lite) أو ONNX Runtime بنموذج مكمَّم. ويستخدم استدعاء السحابة `fetch` بمهلة.

```typescript
export interface Frame {
  capturedAt: Date;
  jpeg: ArrayBuffer;
}

export interface EdgeDetector {
  readonly version: string;
  personScore(frame: Frame): Promise<number>; // 0..1, high recall by design
}

export type DoorEvent = "package_delivery" | "known_visitor" | "unknown_person" | "no_person";

export interface CloudPrediction {
  event: DoorEvent;
  visitorName?: string;
  confidence: number;
  modelVersion: string;
}

export interface Notifier {
  send(message: string, frame: Frame): Promise<void>;
}

export class CloudClassifier {
  constructor(
    private readonly endpoint: string,
    private readonly deviceToken: string,
  ) {}

  async classify(frame: Frame, edgeVersion: string, timeoutMs: number): Promise<CloudPrediction> {
    const response = await fetch(this.endpoint, {
      method: "POST",
      headers: {
        "content-type": "image/jpeg",
        authorization: `Bearer ${this.deviceToken}`,
        "x-edge-model-version": edgeVersion,
        "x-captured-at": frame.capturedAt.toISOString(),
      },
      body: frame.jpeg,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`Cloud classifier returned ${response.status}`);
    return (await response.json()) as CloudPrediction;
  }
}

export interface TwoPhaseOptions {
  triggerThreshold: number; // low on purpose: phase 1 must not miss people
  cooldownMs: number;       // at most one cloud call per visit
  cloudTimeoutMs: number;
  now?: () => number;
}

export type FrameOutcome =
  | { phase: 1; action: "ignored" | "suppressed"; score: number }
  | { phase: 2; action: "notified"; prediction: CloudPrediction }
  | { phase: 2; action: "fallback"; reason: string };

export class TwoPhaseDoorbell {
  private lastCloudCallAt = Number.NEGATIVE_INFINITY;
  private readonly now: () => number;

  constructor(
    private readonly edge: EdgeDetector,
    private readonly cloud: CloudClassifier,
    private readonly notifier: Notifier,
    private readonly options: TwoPhaseOptions,
  ) {
    this.now = options.now ?? Date.now;
  }

  async onFrame(frame: Frame): Promise<FrameOutcome> {
    const score = await this.edge.personScore(frame);
    if (score < this.options.triggerThreshold) return { phase: 1, action: "ignored", score };
    if (this.now() - this.lastCloudCallAt < this.options.cooldownMs) {
      return { phase: 1, action: "suppressed", score };
    }
    this.lastCloudCallAt = this.now();

    try {
      const prediction = await this.cloud.classify(frame, this.edge.version, this.options.cloudTimeoutMs);
      if (prediction.event !== "no_person") {
        await this.notifier.send(describe(prediction), frame);
      }
      return { phase: 2, action: "notified", prediction };
    } catch (error) {
      // Phase 1 already knows someone is there; say so rather than say nothing.
      await this.notifier.send("Someone is at your door", frame);
      return { phase: 2, action: "fallback", reason: error instanceof Error ? error.message : String(error) };
    }
  }
}

function describe(prediction: CloudPrediction): string {
  switch (prediction.event) {
    case "package_delivery":
      return "A package was delivered";
    case "known_visitor":
      return `${prediction.visitorName ?? "A familiar visitor"} is at your door`;
    case "unknown_person":
      return "Someone you don't know is at your door";
    case "no_person":
      return "";
  }
}
```

توصيل ذلك معًا على الجهاز:

```typescript
declare function loadQuantizedDetector(path: string): Promise<EdgeDetector>;
declare function frames(): AsyncIterable<Frame>;
declare const pushNotifier: Notifier;
declare function recordTelemetry(outcome: FrameOutcome): void;

const doorbell = new TwoPhaseDoorbell(
  await loadQuantizedDetector("/opt/models/person-detector-int8.tflite"),
  new CloudClassifier("https://inference.example.com/v1/doorbell:classify", "device-token-from-provisioning"),
  pushNotifier,
  { triggerThreshold: 0.35, cooldownMs: 60_000, cloudTimeoutMs: 3_000 },
);

for await (const frame of frames()) {
  const outcome = await doorbell.onFrame(frame);
  if (outcome.phase === 2) recordTelemetry(outcome); // feeds evaluation of both models
}
```

لاحظ ما حُسّنت له كل مرحلة. عتبة الطرف 0.35 منخفضة عمدًا، تقايض استدعاءات سحابة إضافية بشبه انعدام الزوار المفوَّتين. وفترة التهدئة تمنع زيارة واحدة من إنتاج عشرات عمليات الرفع. وتتضمن استجابة نموذج السحابة إصداره حتى يستطيع التحليل اللاحق نسب الأخطاء بشكل صحيح، ويضمن البديل أن يعلم العميل مع ذلك بزائر أثناء انقطاع الـWi-Fi.

## متى تستخدمه

- تصل المدخلات باستمرار على جهاز مقيد، ولا يحتاج إلا جزء صغير منها تنبؤًا مفصّلًا.
- يحتاج التنبؤ المفصّل نموذجًا أكبر من أن يتسع في الجهاز، أو بيانات (ملفات المستخدمين، والوسوم الحديثة) لا يملكها إلا الخادم.
- يجب أن يبقى الجهاز مفيدًا جزئيًا حين يكون دون اتصال.
- عرض النطاق، أو كلفة الاستدلال السحابي، أو الخصوصية تجعل إرسال كل مدخل إلى الخادم غير مقبول.
- يجب أن يحدث رد الفعل الأول (الرنين، أو الضوء، أو صوت التنبيه) خلال أجزاء من الثانية، بينما تستطيع الإجابة المفصّلة أن تستغرق ثانية.

## متى لا تستخدمه

- نموذج مدمج واحد على الجهاز يحقق أصلًا هدف دقتك. فنموذج واحد أبسط بناءً، واختبارًا، وتحديثًا.
- الجهاز متصل دائمًا بعرض نطاق وفير، والمدخلات غير متكررة. أرسل كل شيء إلى نموذج واحد على جانب الخادم.
- لا تستطيع المرحلة 1 بلوغ استدعاء عالٍ برخص. فإن فوّت النموذج الطرفي إيجابيات كثيرة، لن تراها المرحلة 2 أبدًا ولا تستطيع أي دقة سحابية استعادتها.
- لوائح صارمة تمنع إرسال أي مدخل خام خارج الجهاز. فيجب حينها أن تعمل المرحلتان محليًا، أو تحتاج تصميمًا مختلفًا مثل التعلم الاتحادي.
- السؤالان الخشن والمفصّل في الحقيقة السؤال نفسه؛ والتقسيم يضيف نموذجًا ثانيًا دون تصفية أي شيء.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تخفض عرض النطاق وكلفة الاستدلال السحابي بتصفية معظم المدخلات على الجهاز | نموذجان للتدريب، والإصدارات، والنشر، والمراقبة بدلًا من واحد |
| رد فعل محلي سريع وتشغيل جزئي دون اتصال | إخفاقات المرحلة 1 غير مرئية للمرحلة 2 وصعبة القياس |
| نموذج كبير يُعاد تدريبه كثيرًا حيث تهم الدقة | تحديثات النموذج الطرفي تركب دورات إصدار البرنامج الثابت وتتأخر |
| بيانات خام أقل تغادر الجهاز | قد ينتج انحراف الإصدارات بين نموذجي الطرف والسحابة تركيبات غريبة |
| يمكن تحسين كل مرحلة باستقلال لبيئتها | يتضمن زمن الاستجابة الكلي للنتائج المفصّلة رحلة ذهاب وعودة عبر الشبكة |

التوتر المحوري بين استدعاء المرحلة 1 والكلفة. خفض عتبة الطرف يلتقط أحداثًا حقيقية أكثر ويرسل إيجابيات كاذبة أكثر إلى السحابة؛ ورفعها يوفر المال ويُسقط بصمت أحداثًا لن يراها أحد أبدًا. ولأن المرحلة 2 لا تستطيع تقييم ما لا تتلقاه أبدًا، تحتاج قياسًا متعمدًا لإخفاقات المرحلة 1: خذ عينة من جزء صغير من المدخلات المرفوضة (بموافقة المستخدم) للوسم، أو شغّل تدقيقات دورية دون اتصال ببيانات مسجلة.

## ملاحظات التنفيذ

- **صمم المرحلة 1 للاستدعاء، لا للدقة.** اختر عتبتها من منحنى الدقة والاستدعاء على بيانات أجهزة ممثِّلة، بهدف استدعاء مثل 99 في المئة.
- **أرسل السياق مع الحمولة.** ضمّن إصدار النموذج الطرفي، ودرجة المرحلة 1، وزمن الالتقاط حتى تستطيع المرحلة 2 تسجيلها ويستطيع التقييم التقسيم حسب الإصدار الطرفي.
- **اجعل المرحلة 2 مستقلة عن إصدار المرحلة 1.** نموذج السحابة الذي يفترض بصمت خطوة معالجة مسبقة طرفية معينة ينكسر حين تبقى أجهزة قديمة. أعطِ العقد إصدارًا، واختبر مقابل كل إصدار طرفي ما زال في الميدان؛ انظر [إصدارات النماذج](../إصدارات-النماذج/).
- **خطّط للمسار دون اتصال.** قرر ما يحصل عليه المستخدم حين تتعذر المرحلة 2: نتيجة خشنة، أو رفعًا مؤجلًا لاحقًا، أو كليهما. واستخدم تفكير [البديل الاحتياطي](../البديل-الاحتياطي/) و[التدهور الرشيق](../التدهور-الرشيق/) صراحة.
- **قلّص النماذج بحذر.** يقلل التكميم والتقطير الحجم وزمن الاستجابة لكنهما يحرّكان توزيعات الدرجات، فأعد معايرة العتبات بعد كل تحويل واختبر على العتاد المستهدف.
- **قِس المرحلتين في الإنتاج.** تتبع معدلات «لا حدث» في المرحلة 2 بديلًا للإيجابيات الكاذبة في المرحلة 1، وخذ عينات من المدخلات المتجاهَلة لتقدير إخفاقات المرحلة 1. وينطبق [التقييم المستمر للنموذج](../التقييم-المستمر-للنموذج/) على النموذجين.
- **حدّ المعدل عند الطرف.** قد تُغرق مرحلة 1 سيئة السلوك (مثلًا، غصن شجرة يتحرك في الريح) السحابة. وتمنع فترات التهدئة والحصص لكل جهاز جهازًا واحدًا من أن يصبح اختبار حمل.

## استخدامات معروفة

- تكتشف المساعدات الصوتية كلمة تنبيهها بنموذج صغير على الجهاز لـ[رصد الكلمات المفتاحية](https://en.wikipedia.org/wiki/Keyword_spotting) ولا تبث الصوت إلى التعرف على الكلام السحابي إلا بعد ذلك.
- تُجري كاميرات أمن استهلاكية كثيرة كشف الحركة أو الأشخاص على الجهاز وترسل المقاطع إلى خدمات سحابية لتصنيف أغنى.
- يقدم Lakshmanan وRobinson وMunn النمط بنموذج على الجهاز يكتشف فئة من الأصوات ونموذج سحابي يصنّفها بالتفصيل.
- توجد بيئات التشغيل على الجهاز مثل LiteRT (سابقًا TensorFlow Lite)، وCore ML، وONNX Runtime Mobile إلى حد كبير لتشغيل جانب المرحلة 1 من مثل هذه الأنظمة.

## أنماط ذات صلة

- [التتالي](../التتالي/): يربط النماذج أيضًا، لكن داخل بيئة واحدة ومدرّبة معًا عادةً لمعالجة الحالات النادرة؛ والتنبؤات على مرحلتين تقسّم حسب موقع النشر وحدود الموارد.
- [دالة الخدمة عديمة الحالة](../دالة-الخدمة-عديمة-الحالة/): الطريقة المعتادة لاستضافة نموذج السحابة في المرحلة 2.
- [الخدمة على دفعات](../الخدمة-على-دفعات/): مرحلة 2 بديلة حين تستطيع النتائج المفصّلة انتظار تشغيل دون اتصال.
- [البديل الاحتياطي](../البديل-الاحتياطي/): ما يفعله الجهاز حين تنتهي مهلة المرحلة 2 أو تتعطل الشبكة.
- [التدهور الرشيق](../التدهور-الرشيق/): الموقف التصميمي الأوسع الذي تضعه نتائج المرحلة 1 وحدها موضع التطبيق.
- [التقييم المستمر للنموذج](../التقييم-المستمر-للنموذج/): يقيس المرحلتين، بما في ذلك الإخفاقات التي لا تراها المرحلة 2 أبدًا.
- [إصدارات النماذج](../إصدارات-النماذج/): تبقي نموذجي الطرف والسحابة متوافقين بينما يتحدثان على جداول مختلفة.

## المراجع وقراءات إضافية

- Valliappa Lakshmanan وSara Robinson وMichael Munn، *Machine Learning Design Patterns*، O'Reilly Media، 2020، الفصل 5، «Two-Phase Predictions». <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Andrew G. Howard وزملاؤه، «MobileNets: Efficient Convolutional Neural Networks for Mobile Vision Applications»، 2017. <https://arxiv.org/abs/1704.04861>
- Geoffrey Hinton وOriol Vinyals وJeff Dean، «Distilling the Knowledge in a Neural Network»، 2015. <https://arxiv.org/abs/1503.02531>
- Benoit Jacob وزملاؤه، «Quantization and Training of Neural Networks for Efficient Integer-Arithmetic-Only Inference»، CVPR 2018. <https://arxiv.org/abs/1712.05877>
- Google AI Edge، توثيق «LiteRT». <https://ai.google.dev/edge/litert>
- توثيق ONNX Runtime. <https://onnxruntime.ai/>
- Wikipedia، «Edge computing». <https://en.wikipedia.org/wiki/Edge_computing>
- Wikipedia، «Keyword spotting». <https://en.wikipedia.org/wiki/Keyword_spotting>
