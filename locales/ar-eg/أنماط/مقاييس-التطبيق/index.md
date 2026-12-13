---
title: مقاييس التطبيق
slug: مقاييس-التطبيق
category: devops
kind: pattern
summary: جهّز الخدمات بالقياس لتسجّل قياسات رقمية مثل أعداد الطلبات، وتوزيعات الكمون، ونتائج الأعمال، واجمعها سلاسل زمنية للوحات والإنذارات.
aliases:
  - مقاييس التطبيق
  - مقاييس الخدمة
  - القياس البرمجي
  - Application Metrics
  - Service metrics
  - Instrumentation
tags:
  - observability
  - monitoring
  - prometheus
  - alerting
related:
  - الإشارات-الذهبية
  - هدف-مستوى-الخدمة
  - ميزانية-الأخطاء
  - التتبع-الموزع
  - تجميع-السجلات
  - التسجيل-المهيكل
  - مراقبة-نقطة-نهاية-الصحة
  - المراقبة-الاصطناعية
---
# مقاييس التطبيق

## ملخص

مقاييس التطبيق قياسات رقمية تسجّلها الخدمة عن سلوكها هي، مثل عدد الطلبات التي عالجتها، وكم استغرقت، وكم فشل منها، وكم طلب شراء أنشأت، تُجمّع في الذاكرة وتُصدّر [سلاسل زمنية](https://en.wikipedia.org/wiki/Time_series_database). ولأن المقياس يلخص آلاف الأحداث في بضعة أرقام لكل فترة، فهو رخيص التخزين، وسريع الاستعلام، ومثالي للوحات والإنذارات. تخبرك المقاييس أن شيئًا تغيّر وبكم؛ ثم تخبرك السجلات والآثار لماذا.

## أسماء أخرى

مقاييس الخدمة (Service metrics)، والقياس البرمجي (Instrumentation)، أو مقاييس القياس عن بعد (telemetry metrics). وتدرجه كتالوجات أنماط الخدمات المصغرة باسم «Application metrics».

## الغرض

إعطاء المشغّلين والمطورين رؤية كمية مستمرة ومنخفضة الكلفة لصحة كل خدمة وسلوكها التجاري، صالحة لتحليل الاتجاهات، وتخطيط السعة، والإنذار.

## المشكلة

تعالج خدمة مدفوعات 1,500 طلب في الثانية عبر 12 نسخة. ويعرف الفريق بالمشكلات من العملاء: يوم الثلاثاء الماضي، تسبب تغيير مزوّد في ارتفاع رفض البطاقات من 4% إلى 19% لثلاث ساعات قبل أن يلاحظ أحد. وقد سجّلت الخدمة كل رفض، لكن لا أحد يراقب تيار سجلات يمر، وحساب نسبة الرفض من السجلات يعني مسح ملايين الأسطر.

وحين حقق أحدهم، لم يستطع الإجابة عن أسئلة أساسية بسرعة. هل كان الكمون أسوأ من الأسبوع الماضي؟ أي مسار كان بطيئًا؟ هل تأثرت كل النسخ أم واحدة فقط؟ هل كان مجمّع الخيوط مشبعًا؟ وكل سؤال عنى استعلام سجلات بطيئًا ومكلفًا، وبعضها (مثل تشبع المجمّع) لم يُسجّل أصلًا.

ما افتقده الفريق مجموعة من الأرقام المحدّثة باستمرار، رخيصة بما يكفي لإبقائها لكل نسخة في كل لحظة، تستطيع قاعدة إنذار مراقبتها.

## السياق والقوى المؤثرة

- **الحجم.** تسجيل كل حدث بالتفصيل مكلف؛ وتلخيصها داخل العملية رخيص.
- **الأسئلة في معظمها عن المعدلات والتوزيعات.** «الطلبات في الثانية»، و«نسبة الأخطاء»، و«كمون المئين 99» تقود معظم القرارات التشغيلية.
- **الإنذار يحتاج استعلامات سريعة وموثوقة.** لا تستطيع قاعدة إنذار تُقيّم كل 30 ثانية مسح السجلات الخام.
- **المتوسطات تكذب.** يخفي متوسط الكمون الذيل البطيء الذي يشعر به المستخدمون فعلًا؛ فتحتاج توزيعات.
- **الأبعاد تفيد حتى تنفجر.** تقسيم المقاييس حسب المسار، والحالة، والمنطقة قيّم؛ وتقسيمها حسب معرّف المستخدم ينشئ ملايين السلاسل وقد يُسقط نظام المراقبة.
- **النسخ تأتي وتذهب.** يجب أن تُجمّع المقاييس عبر النسخ وأن تنجو من إعادات التشغيل بسلاسة.

## الحل

جهّز التطبيق بالقياس ليحتفظ بمجموعة صغيرة من كائنات المقاييس في الذاكرة ويكشف قيمها الحالية أو يدفعها دوريًا إلى خلفية مقاييس، تخزنها سلاسل زمنية وتدعم الاستعلامات، واللوحات، وقواعد الإنذار.

استخدم أنواع المقاييس القياسية:

- **العدّاد (Counter)**: قيمة لا تزيد إلا، مثل الطلبات المعالجة أو المدفوعات المرفوضة. وتشتق الخلفية المعدلات منه. وتُصفّر العدادات عند إعادة التشغيل، وتأخذ دوال المعدل ذلك في الحسبان.
- **المؤشر (Gauge)**: قيمة تصعد وتهبط، مثل الطلبات الجارية، أو عمق الطابور، أو اتصالات المجمّع المستخدمة.
- **المدرج التكراري (Histogram)**: أعداد الملاحظات في دلاء قابلة للضبط، زائد مجموعها وعددها، مثل مدد الطلبات. ويمكن تجميع المدرجات التكرارية عبر النسخ واستخدامها لتقدير [المئينات](https://en.wikipedia.org/wiki/Percentile).
- **الملخص (Summary)**: كمّيات يحسبها العميل. أرخص في الاستعلام، لكن لا يمكن دمج الكمّيات من نسخ مختلفة دمجًا ذا معنى، ففضّل المدرجات التكرارية للخدمات التي تتوسع أفقيًا.

لكل مقياس اسم ومجموعة من **التسميات** (labels، وتسمى أيضًا سمات أو أبعادًا) بمجموعات قيم محدودة، مثل `route`، أو `method`، أو `status_code`، أو `outcome`. وكل تركيبة فريدة من قيم التسميات سلسلة زمنية منفصلة، فعدد التركيبات الممكنة، أي التعدد (cardinality)، هو المحرك الرئيسي للكلفة.

جهّز القياس على ثلاثة مستويات:

1. **مستوى الطلب**: المعدل، والأخطاء، والمدة لكل نقطة نهاية ولكل اعتمادية صادرة (طريقة RED).
2. **مستوى الموارد**: الاستخدام، والتشبع، والأخطاء للمجمّعات، والطوابير، وبيئات التشغيل (طريقة USE)، زائد مقاييس بيئة التشغيل مثل توقفات جمع المهملات وتأخر حلقة الأحداث.
3. **مستوى الأعمال**: المدفوعات المحصّلة، والرفض حسب السبب، والطلبات المنشأة، والتسجيلات. وكثيرًا ما تكتشف هذه مشكلات تفوّتها المقاييس التقنية.

المشاركون هم **الكود المجهّز بالقياس**، و**مكتبة المقاييس** (التي تملك السجل داخل الذاكرة وأنواع المقاييس)، و**آلية الكشف أو التصدير** (نقطة نهاية سحب تكشطها الخلفية، أو دفع إلى مجمّع)، و**خلفية السلاسل الزمنية**، و**اللوحات وقواعد الإنذار** التي تستهلكها.

## البنية

```mermaid
flowchart LR
    subgraph Instance1[payment-service instance]
        C1[Handlers and clients] -->|inc, observe, set| REG1[Metrics registry]
        REG1 --> EP1["/metrics endpoint"]
    end
    subgraph Instance2[payment-service instance]
        C2[Handlers and clients] -->|inc, observe, set| REG2[Metrics registry]
        REG2 --> EP2["/metrics endpoint"]
    end
    TSDB[(Time-series backend)] -->|scrape every 15 s| EP1
    TSDB -->|scrape every 15 s| EP2
    TSDB --> DASH[Dashboards]
    TSDB --> ALERT[Alert rules]
    ALERT --> PAGE[On-call notification]
```

يحدّث كود التطبيق كائنات المقاييس في سجل محلي، وهو ما يكلف بضع نانوثوانٍ لكل تحديث ولا يتعطل أبدًا على الشبكة. وفي نموذج السحب المبين هنا، تكتشف الخلفية النسخ وتكشط نقطة نهاية كلٍّ منها على فترة ثابتة، مخزّنة عينة لكل سلسلة في كل كشط. وتجمّع الاستعلامات عبر النسخ، وتقيّم قواعد الإنذار تلك الاستعلامات باستمرار. وفي نموذج الدفع، يرسل التطبيق أو مجمّع محلي البيانات نفسها إلى الخلفية بدلًا من ذلك؛ ويدعم OpenTelemetry الاثنين.

## مثال

تستخدم خدمة المدفوعات هذه في Node.js الحزمة `prom-client`، وهي عميل Prometheus الواسع الاستخدام لـNode.js. وتسجّل مقاييس RED لطلبات HTTP، ومؤشرًا للطلبات الجارية لقياس التشبع، ومقاييس أعمال لنتائج الدفع، وتحمي الخلفية من انفجارات التعدد باستخدام قوالب المسارات ومجموعة ثابتة من أسباب الرفض.

```typescript
import { createServer, type IncomingMessage } from "node:http";
import { Counter, Gauge, Histogram, Registry, collectDefaultMetrics } from "prom-client";

const registry = new Registry();
registry.setDefaultLabels({ service: "payment-service" });
collectDefaultMetrics({ register: registry }); // process CPU, memory, event-loop lag, GC

const httpDuration = new Histogram({
  name: "http_server_request_duration_seconds",
  help: "Duration of HTTP requests handled by this service.",
  labelNames: ["method", "route", "status_code"] as const,
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [registry],
});

const inFlight = new Gauge({
  name: "http_server_requests_in_flight",
  help: "HTTP requests currently being handled.",
  registers: [registry],
});

const paymentsTotal = new Counter({
  name: "payments_total",
  help: "Payment attempts by outcome and provider.",
  labelNames: ["outcome", "provider"] as const,
  registers: [registry],
});

const declinesTotal = new Counter({
  name: "payment_declines_total",
  help: "Declined payments by normalized reason.",
  labelNames: ["reason", "provider"] as const,
  registers: [registry],
});

const capturedAmount = new Counter({
  name: "payment_captured_amount_cents_total",
  help: "Sum of captured payment amounts in minor currency units.",
  labelNames: ["currency"] as const,
  registers: [registry],
});

interface PaymentInput { orderId: string; amountCents: number; currency: string; cardToken: string }
type PaymentResult =
  | { kind: "captured"; paymentId: string; provider: string }
  | { kind: "declined"; declineCode: string; provider: string };

declare function capturePayment(input: PaymentInput): Promise<PaymentResult>;
declare function readJson(request: IncomingMessage): Promise<PaymentInput>;

// Bounded label values: unknown provider codes collapse into "other".
const KNOWN_DECLINE_REASONS = new Set(["insufficient_funds", "expired_card", "do_not_honor", "fraud_suspected"]);

async function handlePayment(input: PaymentInput): Promise<{ status: number; body: unknown }> {
  const result = await capturePayment(input);
  if (result.kind === "captured") {
    paymentsTotal.inc({ outcome: "captured", provider: result.provider });
    capturedAmount.inc({ currency: input.currency }, input.amountCents);
    return { status: 201, body: { paymentId: result.paymentId } };
  }
  const reason = KNOWN_DECLINE_REASONS.has(result.declineCode) ? result.declineCode : "other";
  paymentsTotal.inc({ outcome: "declined", provider: result.provider });
  declinesTotal.inc({ reason, provider: result.provider });
  return { status: 402, body: { declined: true, reason } };
}

const server = createServer(async (request, response) => {
  if (request.method === "GET" && request.url === "/metrics") {
    response.writeHead(200, { "content-type": registry.contentType });
    response.end(await registry.metrics());
    return;
  }

  // Label with the route template and a bounded method, never the raw URL.
  const method = request.method === "GET" || request.method === "POST" ? request.method : "OTHER";
  const route = method === "POST" && request.url === "/payments" ? "/payments" : "unmatched";
  const stopTimer = httpDuration.startTimer({ method, route });
  inFlight.inc();
  let status = 500;

  try {
    if (route === "unmatched") {
      status = 404;
      response.writeHead(status).end();
      return;
    }
    const result = await handlePayment(await readJson(request));
    status = result.status;
    response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(result.body));
  } catch {
    paymentsTotal.inc({ outcome: "error", provider: "unknown" });
    status = 500;
    response.writeHead(status).end();
  } finally {
    inFlight.dec();
    stopTimer({ status_code: String(status) });
  }
});

server.listen(8080);
```

مع كشط هذه المقاييس إلى Prometheus، تصبح أسئلة المشكلة استعلامات PromQL قصيرة تستطيع قيادة اللوحات والإنذارات:

```text
# 99th-percentile latency per route over 5 minutes, across all instances
histogram_quantile(0.99, sum by (le, route) (rate(http_server_request_duration_seconds_bucket[5m])))

# Decline ratio, the number that went from 4% to 19% unnoticed
sum(rate(payments_total{outcome="declined"}[5m])) / sum(rate(payments_total[5m]))

# Saturation: in-flight requests per instance
max by (instance) (http_server_requests_in_flight)
```

إنذار على تجاوز نسبة الرفض، لنقل، ضعف مستواها الأسبوعي المعتاد لعشر دقائق كان سيستدعي أحدهم في غضون دقائق من تغيير المزوّد يوم الثلاثاء الماضي. ثم يُظهر تقسيم `declinesTotal` حسب السبب فورًا هل الارتفاع `do_not_honor` من مزوّد واحد أم `insufficient_funds` عبر كل المزوّدين.

## متى تستخدمه

- تشغّل أي خدمة في الإنتاج وتحتاج أن تعرف هل هي سليمة دون انتظار أن يخبرك المستخدمون.
- تريد إنذارات على المعدلات، والنسب، ومئينات الكمون، بما فيها إنذارات مربوطة بـ[هدف مستوى الخدمة](../هدف-مستوى-الخدمة/).
- تحتاج تخطيط السعة وبيانات الاتجاهات على مدى أسابيع وأشهر، برخص.
- تريد مراقبة نتائج الأعمال (المدفوعات المحصّلة، والتسجيلات، والرفض) بجانب الصحة التقنية.
- تشغّل نسخًا كثيرة وتحتاج رؤية على مستوى الأسطول تجمّعها بشكل صحيح.

## متى لا تستخدمه

- للتحقيق في طلبات أو مستخدمين أفراد. المقاييس مجاميع بالتصميم؛ استخدم [التتبع الموزع](../التتبع-الموزع/) و[التسجيل المهيكل](../التسجيل-المهيكل/) لتفاصيل كل طلب.
- لأبعاد بقيم غير محدودة مثل معرّفات المستخدمين، أو معرّفات الطلبات، أو عناوين البريد الإلكتروني، أو عناوين URL الخام. ضع تلك على الامتدادات وأحداث السجل بدلًا من ذلك.
- للمحاسبة الدقيقة. تُصفّر العدادات عند إعادة التشغيل، وقد تُفوّت عمليات الكشط، والمعدلات تقديرات؛ وتحتاج الفوترة والتسوية المالية سجلًا معاملاتيًا.
- بديلًا عن فحص الخدمة من الخارج. قد تبدو المقاييس الداخلية مثالية بينما DNS أو موازن الأحمال معطّل؛ فأكملها بـ[المراقبة الاصطناعية](../المراقبة-الاصطناعية/) و[مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| رخيص جدًا لكل حدث؛ الكلفة لكل سلسلة، لا لكل طلب | يتجاهل التجميع تفاصيل الأحداث الفردية |
| تجعل الاستعلامات السريعة الإنذار الموثوق منخفض الكمون ممكنًا | يجب إدارة التعدد وإلا عانت الخلفية |
| احتفاظ طويل للاتجاهات وتخطيط السعة | المئينات من المدرجات التكرارية تقديرات تحدها اختيارات الدلاء |
| يجمّع بشكل صحيح عبر نسخ كثيرة (العدادات، والمدرجات التكرارية) | تحتاج نماذج السحب اكتشاف الخدمات؛ وتحتاج نماذج الدفع مجمّعات |
| الصحة التجارية والتقنية على لوحة واحدة | يجب تصميم القياس مسبقًا ليجيب عن أسئلة المستقبل |

التوتر المحوري بين عدد الأبعاد والكلفة. كل تسمية تضيفها تجعل المقاييس أنفع للتقسيم والتشخيص، وتضاعف عدد السلاسل التي تخزنها الخلفية وتستعلم عنها. ومقياس بتسميات لـ20 مسارًا، و5 طرق، و40 رمز حالة عبر 50 نسخة قد يعني بالفعل عشرات الآلاف من السلاسل. أبقِ قيم التسميات محدودة وذات معنى، وادفع السياق عالي التعدد إلى الآثار والسجلات، واستخدم الأمثلة النموذجية (exemplars، وهي معرّفات أثر مرفقة بعينات المدرج التكراري) لتعبر من قفزة مجمّعة إلى طلب نموذجي.

## ملاحظات التنفيذ

- **فضّل المدرجات التكرارية على الملخصات** حين تتوسع النسخ أفقيًا، لأن دلاء المدرجات التكرارية يمكن جمعها عبر النسخ قبل حساب الكمّيات.
- **اختر الدلاء حول أهدافك.** إن كان هدف الكمون لديك 300 ملي ثانية، فتأكد من وجود حد دلو قريب منه، وإلا كان تقدير المئين خشنًا بالضبط حيث يهم.
- **سمِّ المقاييس باتساق.** تستخدم اصطلاحات Prometheus الوحدات الأساسية (`_seconds`، و`_bytes`) واللاحقة `_total` للعدادات. وتعرّف الاصطلاحات الدلالية لـOpenTelemetry أسماء قياسية مثل `http.server.request.duration`.
- **هيّئ تركيبات التسميات التي تنذر عليها.** العداد الذي لم يُزد قط لا ينتج سلسلة، فلا يستطيع إنذار مبني على المعدل أن ينطلق. وتتيح لك بعض المكتبات إنشاء السلاسل مسبقًا بقيم صفرية.
- **جهّز الاعتماديات بالقياس أيضًا.** سجّل المدة والأخطاء لكل استدعاء صادر؛ فالاعتمادية البطيئة تظهر هناك قبل أن تظهر في كمون نقطة نهايتك.
- **استخدم طريقتي RED وUSE قوائم تحقق**، و[الإشارات الذهبية](../الإشارات-الذهبية/) (الكمون، وحركة المرور، والأخطاء، والتشبع) مجموعةً أساسية ينبغي أن تكشفها كل خدمة.
- **أنذر على الأعراض، لا الأسباب.** استدعِ المناوب على نسب الأخطاء والكمون التي يواجهها المستخدم مقابل [ميزانية الأخطاء](../ميزانية-الأخطاء/)؛ واستخدم مقاييس الموارد للتشخيص بدلًا من الاستدعاء.
- **أبقِ نقطة نهاية المقاييس رخيصة، وبلا مصادقة على الشبكات الداخلية فقط.** فهي تكشف تفاصيل تشغيلية، فاحمها كأي واجهة داخلية.

## استخدامات معروفة

- نشر Prometheus، الذي طُوّر أصلًا في SoundCloud وكان ثاني مشروع ينضم إلى Cloud Native Computing Foundation بعد Kubernetes، مقاييس التطبيق القائمة على السحب والمتمحورة حول التسميات.
- عرّف StatsD، الذي أصدرته Etsy، وGraphite فرقًا كثيرة بالعدادات والمؤقتات القائمة على الدفع.
- توفر Dropwizard Metrics لـJava وMicrometer (الذي يستخدمه Spring Boot) سجلات مقاييس بخلفيات قابلة للتبديل.
- يوفر OpenTelemetry Metrics أدوات محايدة تجاه المورّدين (عدادات، وعدادات صاعدة هابطة، ومدرجات تكرارية، ومؤشرات) وبروتوكول التصدير OTLP.
- من الخلفيات المُدارة المعروفة لتخزين المقاييس والاستعلام عنها: Amazon CloudWatch، وAzure Monitor Metrics، وGoogle Cloud Monitoring، وDatadog، وGrafana Cloud.

## أنماط ذات صلة

- [الإشارات الذهبية](../الإشارات-الذهبية/): تقرر أي المقاييس أهم؛ وهذا النمط هو كيف تنتجها.
- [هدف مستوى الخدمة](../هدف-مستوى-الخدمة/): يحوّل المقاييس إلى أهداف موثوقية صريحة.
- [ميزانية الأخطاء](../ميزانية-الأخطاء/): تستخدم مقاييس SLO للاختيار بين شحن الميزات والاستثمار في الموثوقية.
- [التتبع الموزع](../التتبع-الموزع/): يفسر القيم الشاذة الفردية التي تكشفها المقاييس؛ وتربط الأمثلة النموذجية بين الاثنين.
- [تجميع السجلات](../تجميع-السجلات/): يخزن الأحداث المفصلة التي تلخصها المقاييس.
- [التسجيل المهيكل](../التسجيل-المهيكل/): المكان الصحيح للحقول عالية التعدد التي يجب ألا تصبح تسميات مقاييس.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): فحص ثنائي للحيوية أو الجاهزية، مكمّل للقياسات المستمرة.
- [المراقبة الاصطناعية](../المراقبة-الاصطناعية/): تقيس الخدمة من الخارج، ملتقطة إخفاقات لا تستطيع المقاييس الداخلية رؤيتها.

## المراجع وقراءات إضافية

- Chris Richardson، «Pattern: Application metrics»، microservices.io. <https://microservices.io/patterns/observability/application-metrics.html>
- Chris Richardson، *Microservices Patterns*، Manning، 2018، الفصل 11، «Developing production-ready services». <https://www.manning.com/books/microservices-patterns>
- توثيق Prometheus، «Metric types». <https://prometheus.io/docs/concepts/metric_types/>
- توثيق Prometheus، أفضل ممارسات «Instrumentation». <https://prometheus.io/docs/practices/instrumentation/>
- توثيق Prometheus، «Histograms and summaries». <https://prometheus.io/docs/practices/histograms/>
- توثيق Prometheus، «Metric and label naming». <https://prometheus.io/docs/practices/naming/>
- OpenTelemetry، «Metrics». <https://opentelemetry.io/docs/concepts/signals/metrics/>
- Rob Ewaschuk، «Monitoring Distributed Systems»، في Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 6. <https://sre.google/sre-book/monitoring-distributed-systems/>
- Tom Wilkie، «The RED Method: How to Instrument Your Services»، مدونة Grafana Labs، 2018. <https://grafana.com/blog/the-red-method-how-to-instrument-your-services/>
- Brendan Gregg، «The USE Method». <https://www.brendangregg.com/usemethod.html>
- Brian Brazil، *Prometheus: Up & Running*، O'Reilly، 2018.
- `prom-client`، عميل Prometheus لـNode.js. <https://github.com/siimon/prom-client>
