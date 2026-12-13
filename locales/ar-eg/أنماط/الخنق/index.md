---
title: الخنق
slug: الخنق
category: resilience
kind: pattern
summary: راقب مدى ثقل الحمل على النظام ونظّم العمل الذي تقبله ليوافقه، بإبطاء العمل الأقل أولوية، أو تأجيله، أو تخفيضه، أو رفضه قبل نفاد السعة.
aliases:
  - الخنق
  - الخنق التكيفي
  - الخنق الواعي بالحمل
  - Throttling
  - Adaptive throttling
  - Load-aware throttling
tags:
  - fault-tolerance
  - overload
  - traffic-management
  - multi-tenancy
related:
  - تحديد-المعدل
  - التخلص-من-الحمل
  - الضغط-العكسي
  - التدهور-الرشيق
  - موازنة-الحمل-عبر-الطوابير
  - طابور-الأولوية
  - التراجع-الأسي-مع-الارتعاش
  - الحاجز-المانع
---
# الخنق

## ملخص

ينظّم الخنق كمية العمل التي يقبلها النظام وفق مدى ثقل حمله الآن. فحين يتصاعد استخدام الموارد نحو حد، يبطئ النظام الاستقبال: يؤجل مهام الخلفية، ويوقف الميزات الاختيارية المكلفة، ويضع الطلبات منخفضة الأولوية في طابور، وأخيرًا يرفض بعضها، مع مواصلة خدمة أهم العمل. وعلى خلاف [تحديد المعدل](../تحديد-المعدل/)، الذي يفرض عقدًا ثابتًا لكل عميل، الخنق حلقة تغذية راجعة تقودها صحة النظام نفسه.

## أسماء أخرى

الخنق التكيفي (Adaptive throttling)، والخنق الواعي بالحمل (load-aware throttling). وتُستخدم الكلمة بتساهل في الصناعة: تسمي بعض المنتجات الحدود الثابتة لكل عميل «خنقًا» (يفعل Amazon API Gateway ذلك)، ويستخدم مهندسو الشبكات [خنق عرض النطاق](https://en.wikipedia.org/wiki/Bandwidth_throttling) لسقوف السرعة المتعمدة. وفي هذا الفهرس، يعني الخنق التنظيم القائم على السعة الحالية، والحصص الثابتة لكل عميل هي [تحديد المعدل](../تحديد-المعدل/).

## الغرض

إبقاء النظام ضمن سعة تشغيله الآمنة تحت طلب متصاعد أو متقطع، حتى يواصل الوفاء بالتزاماته للعمل الحرج، بالتنازل عن العمل الأقل أهمية بطريقة مضبوطة ومرتبة بالأولوية بدلًا من ترك كل شيء يتدهور دفعة واحدة.

## المشكلة

تتيح منصة الجدولة لديك للعيادات حجز المواعيد. وتخدم ثلاثة أنواع من العمل من العنقود وقاعدة البيانات نفسيهما: مرضى يحجزون المواعيد ويلغونها، وموظفون يجرون بحوث إتاحة عبر ممارسين كثيرين، وتصديرات CSV ليلية تستطيع العيادات أيضًا إطلاقها عند الطلب.

في أول اثنين من موسم الإنفلونزا، تتضاعف حركة الحجز ثلاث مرات بحلول الثامنة صباحًا. ويفتح كل مدير عيادة أيضًا لوحة التحكم، التي تجري بحوث إتاحة ثقيلة، وتطلق بضع سلاسل عيادات كبيرة تصديرات كاملة لتسوية عطلة نهاية أسبوعها. وكل طلب مشروع، ولا يتجاوز أي عميل منفرد حد معدله. لكنها معًا تدفع مجمع اتصالات قاعدة البيانات إلى 100 بالمئة وتأخير الاستعلامات من 20 ملّي ثانية إلى ثانيتين. وتنتهي مهلة طلبات الحجز الآن مع كل شيء آخر.

لم يكن حد المعدل ليساعد: بقي كل عميل ضمن حصته. وإضافة خوادم تستغرق دقائق ولا تفعل شيئًا لقاعدة البيانات. ما كان مفقودًا آلية تلاحظ أن النظام قرب حده وتقرر، عمدًا، أن التصديرات تستطيع الانتظار ساعة، وأن البحوث تستطيع إرجاع نتائج مخزنة مؤقتًا بائتة قليلًا، وأن الحجوزات تحصل على ما تبقى من سعة.

## السياق والقوى المؤثرة

- **السعة محدودة وبطيئة التغير.** يستغرق التوسع التلقائي دقائق؛ وكثيرًا ما لا تستطيع قواعد البيانات التوسع إطلاقًا أثناء حادثة.
- **ليس كل عمل متساوي القيمة.** الحجز إيرادات ورعاية مرضى؛ والتصدير يستطيع العمل لاحقًا.
- **الطلب مترابط.** تأتي القفزات من أسباب مشتركة (الموسم، أو بريد تسويقي، أو صباح الاثنين)، فيقفز كل عميل دفعة واحدة.
- **الحمل الزائد غير خطي.** بعد نقطة تشبع، تنمو الطوابير، وينفجر التأخير، وتنخفض الإنتاجية. والبقاء تحت الحد قليلًا أفضل بكثير من تجاوزه قليلًا.
- **تتأخر الإشارات.** تصل قياسات الاستغلال والتأخير بعد الواقعة، فيجب أن تتجنب حلقة التحكم التذبذب.
- **يحتاج العملاء التعاون.** ينبغي أن يعود العمل المرفوض أو المؤجل لاحقًا، لا فورًا.

## الحل

قِس الموارد التي تحد النظام فعلًا، وترجمها إلى مستوى ضغط، واربط كل مستوى ضغط بمجموعة إجراءات خنق مرتبة من الأقل إيلامًا إلى الأكثر.

الإشارات النموذجية:

- استغلال عنق الزجاجة: مجمع الاتصالات، والمعالج، والذاكرة، وعمق الطابور، وتأخير حلقة الأحداث.
- تأخير المسار الحرج، مقارنة بهدف مستوى خدمته.
- الإشارات اللاحقة، مثل استجابات `429` أو `503` من اعتمادية تستدعيها.

الإجراءات النموذجية، بترتيب تصاعدي:

1. **أجّل** عمل الخلفية والدفعات: أوقف المجدولات مؤقتًا، وأبطئ مستهلكي الطوابير، وأرجئ التصديرات.
2. **خفّض** الميزات الاختيارية: قدّم نتائج مخزنة مؤقتًا أو تقريبية، وتخطَّ التوصيات، وقلّص حجم الصفحة. انظر [التدهور الرشيق](../التدهور-الرشيق/).
3. **أخّر** الطلبات منخفضة الأولوية بوضعها في طابور بحد قصير.
4. **ارفض** الطلبات منخفضة الأولوية بـ`503 Service Unavailable` أو `429` مع `Retry-After`، بينما تواصل الطلبات الحرجة التدفق.

المشاركون:

- **المراقبون**: يأخذون عينات إشارات الموارد.
- **المتحكم**: يحوّل الإشارات إلى مستوى ضغط، مع تخلف مغناطيسي (hysteresis) حتى لا يتأرجح.
- **مصنّف الأولوية**: يوسم كل طلب أو مهمة (حرج، أو عادي، أو خلفية).
- **الخانق**: نقطة القبول التي تطبّق الإجراء للمستوى الحالي والأولوية.
- **العملاء**: يحترمون `Retry-After` ويتراجعون.

يمكن أن يعمل الخنق أيضًا في جانب العميل. يصف كتاب Site Reliability Engineering من Google الخنق التكيفي الذي يتتبع فيه كل عميل كم طلبًا أرسل وكم قبلت الخلفية، ويبدأ الرفض محليًا حالما تُظهر النسبة أن الخلفية ترفض العمل. وهذا يمنع الطلبات المرفوضة من الوصول إلى الشبكة أصلًا.

## البنية

```mermaid
flowchart TB
    M[Monitors: pool utilization, p95 latency, queue depth] --> C[Controller with hysteresis]
    C -->|level| T{Throttle}
    R[Incoming request or job] --> K[Priority classifier]
    K --> T
    T -->|normal| A[Admit]
    T -->|elevated| D[Defer background, degrade optional features]
    T -->|high| Q[Queue or refuse normal priority]
    T -->|critical| X[Admit critical only, refuse the rest with 503]
```

يحوّل المتحكم القياسات باستمرار إلى أحد بضعة مستويات ضغط. ويمر كل طلب عبر الخانق، الذي ينظر إلى المستوى الحالي وأولوية الطلب ويقرر إن كان سيقبله، أو يقبل نسخة مخفّضة منه، أو يؤجله، أو يرفضه. ومع انخفاض الضغط، ينزل المتحكم مستوى واحدًا في كل مرة، منتظرًا أن يبقى النظام سليمًا قبل استعادة كل فئة عمل.

## مثال

يقرأ المتحكم إشارات عنق الزجاجة، ويحسب مستوى ضغط، ولا ينزل إلا بعد فترة تهدئة، لتجنب التأرجح.

```typescript
export type Pressure = "normal" | "elevated" | "high" | "critical";
export type Priority = "critical" | "normal" | "background";

const LEVELS: Pressure[] = ["normal", "elevated", "high", "critical"];

export interface Signals {
  dbPoolUtilization: number; // 0..1
  p95LatencyMs: number;
}

export class ThrottleController {
  private level: Pressure = "normal";
  private lastRaisedAt = 0;

  constructor(
    private readonly readSignals: () => Signals,
    private readonly latencyObjectiveMs: number,
    private readonly stepDownAfterMs = 30_000,
    private readonly now: () => number = Date.now,
  ) {}

  get current(): Pressure {
    return this.level;
  }

  /** Call on a short interval, for example every second. */
  evaluate(): Pressure {
    const { dbPoolUtilization, p95LatencyMs } = this.readSignals();
    const latencyRatio = p95LatencyMs / this.latencyObjectiveMs;
    const target: Pressure =
      dbPoolUtilization > 0.95 || latencyRatio > 3 ? "critical"
      : dbPoolUtilization > 0.85 || latencyRatio > 1.5 ? "high"
      : dbPoolUtilization > 0.7 || latencyRatio > 1 ? "elevated"
      : "normal";

    const currentIndex = LEVELS.indexOf(this.level);
    const targetIndex = LEVELS.indexOf(target);
    if (targetIndex > currentIndex) {
      this.level = target; // escalate immediately
      this.lastRaisedAt = this.now();
    } else if (targetIndex < currentIndex && this.now() - this.lastRaisedAt >= this.stepDownAfterMs) {
      this.level = LEVELS[currentIndex - 1]; // recover one step at a time
      this.lastRaisedAt = this.now();
    }
    return this.level;
  }
}

export type Admission =
  | { action: "admit"; degraded: boolean }
  | { action: "defer"; retryAfterSeconds: number }
  | { action: "reject"; retryAfterSeconds: number };

export function admit(level: Pressure, priority: Priority): Admission {
  if (priority === "critical") return { action: "admit", degraded: level !== "normal" };
  switch (level) {
    case "normal":
      return { action: "admit", degraded: false };
    case "elevated":
      return priority === "background"
        ? { action: "defer", retryAfterSeconds: 300 }
        : { action: "admit", degraded: true };
    case "high":
      return priority === "background"
        ? { action: "defer", retryAfterSeconds: 900 }
        : { action: "reject", retryAfterSeconds: 5 };
    case "critical":
      return { action: "reject", retryAfterSeconds: priority === "background" ? 1800 : 15 };
  }
}
```

توصله واجهة الجدولة البرمجية. الحجوزات حرجة، وبحوث الإتاحة عادية وترجع إلى ذاكرة مؤقتة حين تُخفَّض، والتصديرات عمل خلفية يؤجَّل إلى طابور.

```typescript
declare const dbPool: { inUse: number; size: number };
declare const latencyTracker: { p95(): number };
declare function bookAppointment(request: Request): Promise<Response>;
declare function searchAvailability(request: Request, options: { useCache: boolean }): Promise<Response>;
declare function enqueueExport(request: Request, notBefore: Date): Promise<string>;
declare function startExport(request: Request): Promise<Response>;

const controller = new ThrottleController(
  () => ({ dbPoolUtilization: dbPool.inUse / dbPool.size, p95LatencyMs: latencyTracker.p95() }),
  200, // latency objective for the booking path
);
setInterval(() => {
  const before = controller.current;
  const after = controller.evaluate();
  if (before !== after) console.warn(`throttle level ${before} -> ${after}`);
}, 1_000);

function classify(url: URL): Priority {
  if (url.pathname.startsWith("/v1/appointments")) return "critical";
  if (url.pathname.startsWith("/v1/exports")) return "background";
  return "normal";
}

function unavailable(retryAfterSeconds: number): Response {
  return new Response(JSON.stringify({ error: "temporarily_throttled" }), {
    status: 503,
    headers: { "content-type": "application/json", "retry-after": String(retryAfterSeconds) },
  });
}

export async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const decision = admit(controller.current, classify(url));

  switch (decision.action) {
    case "reject":
      return unavailable(decision.retryAfterSeconds);
    case "defer": {
      const notBefore = new Date(Date.now() + decision.retryAfterSeconds * 1000);
      const jobId = await enqueueExport(request, notBefore);
      return Response.json({ jobId, status: "scheduled", notBefore }, { status: 202 });
    }
    case "admit":
      if (url.pathname.startsWith("/v1/appointments")) return bookAppointment(request);
      if (url.pathname.startsWith("/v1/exports")) return startExport(request);
      return searchAvailability(request, { useCache: decision.degraded });
  }
}
```

في اثنين موسم الإنفلونزا، يتجاوز استغلال المجمع 70 بالمئة وينتقل المتحكم إلى «مرتفع». تُقبل التصديرات لكن تُجدول لاحقًا (`202 Accepted` بمعرّف مهمة)، وتتحول البحوث إلى الإتاحة المخزنة مؤقتًا، ما يقلص حمل قاعدة البيانات بحدة. وإن واصل الضغط الارتفاع، تبدأ البحوث ذات الأولوية العادية بتلقي `503` مع `Retry-After` قصيرة، لكن الخانق لا يرفض الحجوزات أبدًا. ومع انخفاض الحمل، ينتظر المتحكم 30 ثانية عند كل مستوى قبل استعادة فئة العمل التالية.

## متى تستخدمه

- حين تتشارك أحمال عمل مختلطة مختلفة الأهمية عنق زجاجة لا تستطيع توسيعه سريعًا، مثل قاعدة بيانات أساسية.
- حين تكون قفزات الطلب مترابطة عبر عملاء كثيرين، فلا تمنع حدود المعدل لكل عميل الحمل الزائد.
- حين يكون لديك عمل يمكن تأجيله، أو تخفيضه، أو تقريبه دون كسر الوعود.
- حين تشير اعتمادية لاحقة إلى أنها مثقلة، وتريد إبطاء استهلاكك ليوافقها.
- للمنصات متعددة المستأجرين التي تحتاج حماية صحة الخدمة الكلية مع احترام أولويات المستأجرين.

## متى لا تستخدمه

- حين يكون الهدف حصة ثابتة موثقة لكل عميل للعدالة أو الفوترة. فذلك [تحديد المعدل](../تحديد-المعدل/).
- حين يكون كل العمل حرجًا بالتساوي ولا شيء يمكن تأجيله أو تخفيضه. فيختزل الخنق حينها إلى رفض الطلبات، وهو [التخلص من الحمل](../التخلص-من-الحمل/).
- حين يمكن إضافة السعة أسرع مما يتطور الحمل الزائد، مثلًا الخدمات عديمة الحالة بتوسع تلقائي سريع وهامش احتياطي.
- حين لا تملك إشارة موثوقة لعنق الزجاجة. فالمتحكم الذي يقوده المقياس الخاطئ يخنق الأنظمة السليمة ويتجاهل المريضة.
- داخل خط معالجة متدفق يستطيع فيه المستهلك إخبار المنتج مباشرة بالإبطاء. فـ[الضغط العكسي](../الضغط-العكسي/) أبسط وأدق هناك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يُبقي النظام تحت نقطة تشبعه أثناء القفزات المترابطة | يحصل المستخدمون والميزات الأقل أولوية على خدمة أسوأ أثناء الذروات |
| يحمي العمل الحرج بالتضحية بالعمل الاختياري عمدًا | يتطلب نموذج أولويات يتفق معه العمل |
| يتكيف تلقائيًا؛ ولا حصة ثابتة يُضبط لكل عميل | قد تتذبذب حلقات التحكم أو تتفاعل متأخرة بلا ضبط حذر |
| يشتري وقتًا للتوسع التلقائي أو المشغّلين لإضافة السعة | يجب بناء المسارات المخفّضة والمؤجلة واختبارها |
| يحوّل الإخفاق عند حافة الهاوية إلى إخفاق تدريجي قابل للرصد | أصعب على العملاء توقعًا من حد معدل منشور |

التوتر المحوري بين الاستجابة والاستقرار. المتحكم الذي يتفاعل فورًا مع كل عثرة يخنق بلا داعٍ ويتأرجح بين المستويات، مربكًا العملاء والمشغّلين. والذي يتفاعل ببطء يدع النظام يعبر نقطة تشبعه قبل التصرف، حين يكون التعافي أصعب بكثير. والحل المعتاد غير متماثل: صعّد سريعًا، وتعافَ ببطء مع التخلف المغناطيسي، وتصرّف بناءً على الإشارات القائدة مثل استغلال المجمع وعمق الطابور بدلًا من معدلات الخطأ، التي لا ترتفع إلا بعد وقوع الضرر.

## ملاحظات التنفيذ

- **اخنق على عنق الزجاجة الحقيقي.** كثيرًا ما يكون المعالج الإشارة الخاطئة؛ وتشبع مجمع الاتصالات، وعمق الطابور، والتأخير مقابل هدف أفضل عادةً.
- **فضّل حالات الرفض الرخيصة.** قرر قبل أداء عمل مكلف، واجعل الرفض نفسه شبه مجاني.
- **أرسل `Retry-After`.** أخبر العملاء متى يعودون، وتوقع أن يستخدموا [التراجع الأسي مع الارتعاش](../التراجع-الأسي-مع-الارتعاش/).
- **اختر رموز الحالة بعناية.** تشير `503` إلى مشكلة سعة في جانب الخادم؛ وتشير `429` إلى أن العميل أرسل أكثر من اللازم. وتستخدم بعض الواجهات البرمجية `429` للاثنين؛ كن متسقًا ووثّق ذلك.
- **اجعل الأولوية صريحة.** مرّر قيمة أولوية أو حرجية مع كل طلب (تمررها بعض الأنظمة عبر استدعاءات الخدمات)، واستخدم [طابور الأولوية](../طابور-الأولوية/) للعمل المؤجل.
- **اختبر الأوضاع المخفّضة.** افرض كل مستوى ضغط في بيئة الاختبار المرحلي وفي أيام التمرين. فالمسارات المخفّضة التي لا تُمارس أبدًا تخفق حين تُحتاج.
- **اجمعه مع العدالة لكل مستأجر.** داخل فئة أولوية، تقاسم السعة المتبقية بعدل حتى لا يستطيع مستأجر واحد المطالبة بها كلها؛ وتفعل API Priority and Fairness في Kubernetes هذا بالضبط.

## استخدامات معروفة

- تصنّف API Priority and Fairness في Kubernetes طلبات خادم الواجهة البرمجية إلى مستويات أولوية وتضعها في طوابير بعدل حين يكون الخادم مشغولًا.
- يصف كتاب Site Reliability Engineering من Google الخنق التكيفي في جانب العميل وحرجية الطلبات لمعالجة الحمل الزائد.
- تخنق خدمات Microsoft Azure مثل Azure Resource Manager وAzure Storage الطلبات وتُرجع إرشادات `Retry-After` حين تُتجاوز الحدود أو السعة.
- يرفض Amazon DynamoDB الطلبات التي تتجاوز السعة المخصصة أو سعة الدفقة باستثناء خنق تعيد حزم تطوير AWS محاولته بتراجع.

## أنماط ذات صلة

- [تحديد المعدل](../تحديد-المعدل/): يفرض حصة ثابتة لكل عميل بغض النظر عن حمل النظام؛ ويستجيب الخنق للحمل.
- [التخلص من الحمل](../التخلص-من-الحمل/): المرحلة الأخيرة من الخنق، إسقاط العمل كليًا للنجاة.
- [الضغط العكسي](../الضغط-العكسي/): مستهلك يشير إلى منتجه بالإبطاء، النظير داخل خط المعالجة للخنق.
- [التدهور الرشيق](../التدهور-الرشيق/): خطوة «خفّض الميزات الاختيارية» في سياسة الخنق.
- [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/): حيث ينتظر العمل المؤجل حتى تعود السعة.
- [طابور الأولوية](../طابور-الأولوية/): يرتّب العمل المؤجل فيعمل الأهم أولًا.
- [التراجع الأسي مع الارتعاش](../التراجع-الأسي-مع-الارتعاش/): كيف ينبغي أن يستجيب العملاء للخنق.
- [الحاجز المانع](../الحاجز-المانع/): يحجز السعة لكل حمل عمل، مكمّل ساكن للخنق الديناميكي.

## المراجع وقراءات إضافية

- Microsoft، «Throttling pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/throttling>
- Microsoft، «Rate Limiting pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/rate-limiting-pattern>
- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 21، «Handling Overload». <https://sre.google/sre-book/handling-overload/>
- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 22، «Addressing Cascading Failures». <https://sre.google/sre-book/addressing-cascading-failures/>
- Amazon Builders' Library، «Using load shedding to avoid overload». <https://aws.amazon.com/builders-library/using-load-shedding-to-avoid-overload/>
- Amazon Builders' Library، «Fairness in multi-tenant systems». <https://aws.amazon.com/builders-library/fairness-in-multi-tenant-systems/>
- توثيق Kubernetes، «API Priority and Fairness». <https://kubernetes.io/docs/concepts/cluster-administration/flow-control/>
- Amazon Web Services، «Throttle requests to your REST APIs for better throughput in API Gateway»، Amazon API Gateway Developer Guide. <https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-request-throttling.html>
- ويكيبيديا، «Bandwidth throttling». <https://en.wikipedia.org/wiki/Bandwidth_throttling>
