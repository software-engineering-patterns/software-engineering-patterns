---
title: خطاف الويب
slug: خطاف-الويب
category: api-design
kind: pattern
summary: دع العملاء يسجلون رابطًا، واجعل الخادم يرسل طلب HTTP إليه كلما حدث حدث يهمهم، حتى يعرفوا بالتغييرات دون استطلاع.
aliases:
  - خطاف الويب
  - الخطاف الشبكي
  - استدعاء HTTP الراجع
  - الواجهة البرمجية المعكوسة
  - Webhook
  - Web hook
  - HTTP callback
  - Reverse API
tags:
  - api
  - events
  - http
  - integration
  - security
related:
  - العملية-طويلة-الأمد
  - قناة-النشر-والاشتراك
  - المستهلك-بالاستطلاع
  - المستقبِل-متساوي-القوى
  - صندوق-الصادر-المعاملاتي
  - التراجع-الأسي-مع-الارتعاش
  - قناة-الرسائل-الميتة
  - إصدارات-واجهة-برمجة-التطبيقات
---
# خطاف الويب

## ملخص

خطاف الويب استدعاء HTTP راجع يعرّفه المستخدم. يسجّل عميل رابطًا وأنواع الأحداث التي يريدها؛ وحين يحدث أحد تلك الأحداث، يرسل الخادم طلب HTTP `POST` موقّعًا يصفه إلى ذلك الرابط. ويعرف العميل بالتغييرات خلال ثوانٍ دون استطلاع، ولا يرسل الخادم حركة إلا حين يحدث شيء فعلًا.

## أسماء أخرى

الخطاف الشبكي (Web hook)؛ واستدعاء HTTP الراجع؛ وإشعار الدفع عبر HTTP. وتصف مواصفة Standard Webhooks خطافات الويب نوعًا من «الواجهة البرمجية المعكوسة»، لأن المزوّد يستدعي المستهلك بدلًا من العكس.

## الغرض

إخطار الأنظمة الخارجية بالأحداث حين وقوعها، عبر الحدود التنظيمية، دون استخدام أكثر من نقاط HTTP يعرف الجانبان أصلًا كيف يشغّلانها.

## المشكلة

يستخدم متجر إلكتروني مزوّد دفع. حين يدفع عميل بتحويل مصرفي، يصل المال بعد ساعات أو أيام. ويحتاج المتجر معرفة متى يصل، حتى يشحن الطلب.

يستطلع التكامل الأول. كل دقيقة تستدعي مهمة `GET /v1/payments?status=pending` لكل من مدفوعات المتجر المعلقة البالغة 3,000. هذه 4.3 مليون طلب يوميًا، يعيد كلها تقريبًا «لا يزال معلقًا». ويحدّ المزوّد معدل المتجر، فتتأخر المهمة، وينتظر العملاء حتى ساعة بعد الدفع قبل شحن طلبهم. واضرب في تجار المزوّد البالغين 200,000 فيكون المزوّد ينفق معظم سعة واجهته البرمجية في الإجابة بـ«لا تغيير».

يضع [الاستطلاع](https://en.wikipedia.org/wiki/Polling_(computer_science)) عبء اكتشاف التغيير على الطرف الذي لا يعرف متى يحدث التغيير. يعرف المزوّد اللحظة الدقيقة التي يستقر فيها تحويل؛ ولا يعرفها المتجر. فينبغي أن يقولها المزوّد.

## السياق والقوى المؤثرة

- **الأحداث نادرة مقارنة بالاستطلاعات.** يعيد معظم طلبات الاستطلاع لا شيء جديدًا، مهدرًا السعة على الجانبين.
- **الكمون مهم.** يلاحظ العملاء حين يُشحن طلب بعد ساعة من الدفع بدلًا من دقيقة.
- **المستهلك على الإنترنت المفتوح.** إنه منظمة مختلفة، خلف جدار حمايتها الخاص، بوقت تشغيلها الخاص، وبلا وصول إلى وسيط رسائل المزوّد.
- **HTTP عالمي.** تستطيع كل منصة استقبال طلب HTTP؛ وقليل من المستهلكين سيشغّلون عميل وسيط لكل مزوّد يستخدمونه.
- **يستطيع أي أحد إرسال طلب HTTP.** يجب أن يستطيع المستهلك تمييز حدث أصيل عن آخر مزوّر أو معاد تشغيله.
- **يفشل المستهلكون.** تتعطل النقاط، وتُنشر، وتنتهي مهلتها، وتعيد أخطاء. ويجب أن ينجو التسليم من ذلك دون فقد الأحداث أو إغراق المستهلك حين يعود.

## الحل

يقدم المزوّد واجهة اشتراك برمجية ونظام تسليم. يسجّل المستهلكون رابط نقطة، ويختارون أنواع الأحداث، ويستلمون سر توقيع. وحين يقع حدث، يسجّله المزوّد بدوام، ثم يسلّمه إلى كل نقطة مطابقة بطلب HTTP `POST`، ويوقّع كل تسليم، ويعيد محاولة الإخفاقات وفق جدول تراجع. ويتحقق المستهلكون من التوقيع، ويزيلون التكرار بمعرّف الحدث، ويقرّون بسرعة برمز حالة `2xx`، ويعالجون بلا تزامن.

المشاركون:

- **اشتراك خطاف الويب**: رابط النقطة، وأنواع الأحداث المشترك فيها، وسر التوقيع، والحالة (نشط، أو معطّل).
- **الحدث**: سجل غير قابل للتغيير بمعرّف فريد، ونوع مثل `payment.succeeded`، وطابع زمني، وحمولة.
- **المرسل**: يقرأ الأحداث الجديدة، ويوزعها على الاشتراكات، ويجدول التسليمات.
- **محاولة التسليم**: طلب HTTP واحد بترويسات التوقيع، ورمز حالة استجابته، ووقت إعادة المحاولة التالية.
- **المستقبِل**: نقطة المستهلك، التي تتحقق، وتزيل التكرار، وتضع في طابور، وتقرّ.

تقنّن مواصفة Standard Webhooks الممارسة الحالية. يحمل كل تسليم `webhook-id` (مستقرًا عبر إعادات المحاولة)، و`webhook-timestamp` (ثواني Unix)، و`webhook-signature`، وهو [HMAC](https://en.wikipedia.org/wiki/HMAC)-SHA256 فوق `id.timestamp.body` مرمّزًا بـbase64 ومسبوقًا بإصدار، كما في `v1,K5oZ...`. ويدع توقيع الطابع الزمني المستقبِلين يرفضون الطلبات القديمة فيحجب [هجمات إعادة التشغيل](https://en.wikipedia.org/wiki/Replay_attack).

صاغ Jeff Lindsay المصطلح عام 2007، مستعيرًا «الخطاف» من فكرة البرمجة عن استدعاء راجع يوفره المستخدم. وخطاف الويب ببساطة ذلك الاستدعاء الراجع، مستدعى عبر الإنترنت.

## البنية

```mermaid
sequenceDiagram
    participant Co as Consumer
    participant P as Provider API
    participant O as Event outbox
    participant D as Dispatcher
    participant R as Consumer endpoint
    Co->>P: POST /webhookEndpoints {url, events}
    P-->>Co: {id, secret}
    Note over P,O: later, a payment settles
    P->>O: insert event (same transaction as state change)
    D->>O: read new events
    D->>R: POST signed event (attempt 1)
    R-->>D: 503
    D->>R: POST signed event (attempt 2, after backoff)
    R->>R: verify, dedupe, enqueue
    R-->>D: 204
```

يكتب المزوّد الحدث في معاملة قاعدة البيانات نفسها مع تغيير الحالة، مستخدمًا نمط [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/)، فلا يضيع حدث أبدًا ولا يُرسل أبدًا لتغيير تراجع. ويسلّم المرسل بلا تزامن ويعيد المحاولة بـ[التراجع الأسي مع الارتعاش](../التراجع-الأسي-مع-الارتعاش/). ولأن إعادة المحاولة قد تلي تسليمًا نجح فعلًا لكن انتهت مهلته، يرى المستهلك تسليمًا مرة واحدة على الأقل ويجب أن يكون [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/).

## مثال

يوقّع جانب المزوّد ويسلّم، مسجّلًا كل محاولة وحاسبًا إعادة المحاولة التالية. ويُخزّن السر لكل نقطة، ولا يُشارك أبدًا عبر المستهلكين.

```typescript
import { createHmac, timingSafeEqual } from "node:crypto";

interface WebhookEvent {
  id: string; // "evt_..." stable across retries
  type: string; // "payment.succeeded"
  createdAt: Date;
  data: Record<string, unknown>;
}

interface WebhookEndpoint {
  id: string;
  url: string;
  secret: string; // "whsec_" + base64 key
  eventTypes: ReadonlySet<string>;
  disabled: boolean;
}

interface DeliveryResult {
  delivered: boolean;
  status?: number;
  nextAttemptAt?: Date;
  giveUp: boolean;
}

// Roughly 5 s, 5 min, 30 min, 2 h, 5 h, 10 h, 10 h: about 27 hours in total.
const RETRY_SCHEDULE_MS = [5_000, 300_000, 1_800_000, 7_200_000, 18_000_000, 36_000_000, 36_000_000];

function signingKey(secret: string): Buffer {
  return Buffer.from(secret.replace(/^whsec_/, ""), "base64");
}

export function sign(secret: string, id: string, timestamp: number, body: string): string {
  const mac = createHmac("sha256", signingKey(secret)).update(`${id}.${timestamp}.${body}`).digest("base64");
  return `v1,${mac}`;
}

export async function deliver(endpoint: WebhookEndpoint, event: WebhookEvent, attempt: number): Promise<DeliveryResult> {
  const body = JSON.stringify({ type: event.type, timestamp: event.createdAt.toISOString(), data: event.data });
  const timestamp = Math.floor(Date.now() / 1000); // signed per attempt, so retries carry a fresh timestamp

  let status: number | undefined;
  try {
    const response = await fetch(endpoint.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "webhook-id": event.id,
        "webhook-timestamp": String(timestamp),
        "webhook-signature": sign(endpoint.secret, event.id, timestamp, body),
      },
      body,
      redirect: "manual", // never follow redirects to unvetted hosts
      signal: AbortSignal.timeout(15_000),
    });
    status = response.status;
    if (response.ok) return { delivered: true, status, giveUp: false };
  } catch {
    // network error or timeout: fall through to retry
  }

  const baseDelay = RETRY_SCHEDULE_MS[attempt];
  if (baseDelay === undefined) return { delivered: false, status, giveUp: true };
  const jittered = baseDelay * (0.8 + Math.random() * 0.4);
  return { delivered: false, status, giveUp: false, nextAttemptAt: new Date(Date.now() + jittered) };
}
```

يتحقق المستهلك من الجسم الخام قبل تحليله، ويرفض الطوابع الزمنية القديمة، ويتجاهل المكررات، ويقرّ قبل القيام بالعمل الحقيقي:

```typescript
const TOLERANCE_SECONDS = 5 * 60;

export class WebhookVerificationError extends Error {}

export function verify(secret: string, headers: Headers, rawBody: string, nowSeconds = Math.floor(Date.now() / 1000)): void {
  const id = headers.get("webhook-id");
  const timestamp = Number(headers.get("webhook-timestamp"));
  const signatures = headers.get("webhook-signature");
  if (!id || !Number.isInteger(timestamp) || !signatures) {
    throw new WebhookVerificationError("Missing webhook headers");
  }
  if (Math.abs(nowSeconds - timestamp) > TOLERANCE_SECONDS) {
    throw new WebhookVerificationError("Timestamp outside tolerance");
  }

  const expected = Buffer.from(sign(secret, id, timestamp, rawBody).slice("v1,".length), "base64");
  // The header may carry several signatures during secret rotation: "v1,abc v1,def".
  const matches = signatures.split(" ").some((candidate) => {
    const [version, value] = candidate.split(",", 2);
    if (version !== "v1" || !value) return false;
    const actual = Buffer.from(value, "base64");
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  });
  if (!matches) throw new WebhookVerificationError("No matching signature");
}

interface ProcessedEvents {
  // Returns false if the ID was already recorded.
  recordIfNew(eventId: string): Promise<boolean>;
}

interface JobQueue {
  enqueue(job: { eventId: string; type: string; data: unknown }): Promise<void>;
}

export function createWebhookReceiver(secret: string, processed: ProcessedEvents, queue: JobQueue) {
  return async function receive(request: Request): Promise<Response> {
    const rawBody = await request.text(); // verify the exact bytes that were signed
    try {
      verify(secret, request.headers, rawBody);
    } catch (error) {
      if (error instanceof WebhookVerificationError) return new Response(error.message, { status: 401 });
      throw error;
    }

    const eventId = request.headers.get("webhook-id")!;
    if (!(await processed.recordIfNew(eventId))) return new Response(null, { status: 204 }); // duplicate

    const event = JSON.parse(rawBody) as { type: string; data: unknown };
    await queue.enqueue({ eventId, type: event.type, data: event.data });
    return new Response(null, { status: 204 }); // acknowledge fast; process asynchronously
  };
}

// Usage in the store: ship the order once payment is confirmed.
declare const processedEvents: ProcessedEvents;
declare const jobs: JobQueue;
export const handlePaymentWebhook = createWebhookReceiver(
  process.env.PAYMENTS_WEBHOOK_SECRET ?? "",
  processedEvents,
  jobs,
);
```

تفصيلان يمنعان معظم علل خطافات الويب في الواقع. يتحقق المستقبِل من النص الخام، لأن تحليل JSON وإعادة تسلسله يغيران المسافات البيضاء وترتيب المفاتيح ويكسران التوقيع. ويقرّ المستقبِل حالما يوضع الحدث بأمان في الطابور؛ وأداء عمل الشحن مضمّنًا سيخاطر بانتهاء المهلات، التي تطلق إعادات المحاولة، التي تسبب عملًا مكررًا لو كانت إزالة التكرار مفقودة.

في نظام حقيقي، ينبغي أن يحدث تسجيل معرّف الحدث ووضع المهمة في الطابور ذريًا (أو ينبغي أن يزيل المستهلك التكرار مجددًا في العامل)، حتى لا يُسقط انهيار بين الخطوتين حدثًا.

## متى تستخدمه

- يحتاج مستهلكون خارجيون التفاعل مع الأحداث في شبه الوقت الحقيقي: استقرار المدفوعات، ودفع المستودعات، وتحديث التذاكر، وتوقيع المستندات.
- الأحداث نادرة مقارنة بعدد مرات استطلاع المستهلكين خلاف ذلك.
- المستهلكون منظمات أخرى تستطيع تشغيل نقطة HTTPS لكنها لن تتصل بوسيط رسائلك.
- تريد إعلان إكمال [العملية طويلة الأمد](../العملية-طويلة-الأمد/) دون استطلاع العملاء لها.
- تشغّل منصة حيث التكاملات والأتمتة (إشعارات الدردشة، وعمليات بناء التكامل المستمر) نقطة بيع.

## متى لا تستخدمه

- لا يستطيع المستهلكون قبول HTTP وارد، مثل تطبيقات الهاتف، وعملاء المتصفح، والأنظمة خلف جدران حماية صارمة. استخدم إشعارات الدفع، أو الأحداث المرسلة من الخادم، أو دعهم يستطلعون.
- الجانبان خدماتك الخاصة على البنية التحتية نفسها. تعطي [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/) على وسيطك الترتيب، وإعادة التشغيل، والضغط العكسي التي تفتقر إليها خطافات الويب.
- يحتاج المستهلكون ترتيبًا صارمًا أو تاريخًا كاملًا قابلًا لإعادة التشغيل. تصل خطافات الويب بغير ترتيب وتنتهي بعد استنفاد إعادات المحاولة؛ قدّم واجهة أحداث برمجية يستطيع المستهلكون الترقيم عبرها بدلًا من ذلك، أو إلى جانبها.
- حجم الأحداث عالٍ جدًا (آلاف في الثانية لكل مستهلك). الاتصال المتدفق أو التغذية الدفعية أرخص للجانبين من طلب HTTP واحد لكل حدث.
- لن يفعل المستهلك إلا إعادة جلب المورد على أي حال والكمون غير مهم؛ قد يكون [المستهلك بالاستطلاع](../المستهلك-بالاستطلاع/) بطلبات شرطية أبسط تشغيلًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| إخطار شبه فوري بلا استطلاع مهدر | يجب أن يشغّل المستهلكون نقطة عامة، ويؤمّنوها، ويراقبوها |
| يعمل مع أي حزمة HTTP، عبر المنظمات | يجبر التسليم مرة واحدة على الأقل المستهلك على إزالة التكرار |
| يتدرج حمل المزوّد مع الأحداث، لا مع المستهلكين مضروبين في معدل الاستطلاع | لا ضمان ترتيب؛ تصل الأحداث متأخرة أو بغير ترتيب |
| بسيط لبدء الاستهلاك | يجب أن يبني المزوّدون إعادات المحاولة، والتوقيع، والتسجيل، وإدارة النقاط |
| ملاءمة طبيعية للتكاملات والأتمتة | الطلبات الصادرة إلى روابط يوفرها المستخدم خطر أمني على المزوّد |

التوتر المحوري بين بساطة النقل وقوة الضمانات. خطافات الويب جذابة لأنها مجرد HTTP، لكن HTTP العادي لا يعطيك ترتيبًا، ولا إعادة تشغيل، ولا ضغطًا عكسيًا. وكل ما هو موثوق في نظام خطافات ويب جيد مبني فوقه: صناديق صادر دائمة، وإعادات محاولة، وتواقيع، ومستقبِلون عديمو التكرار، وواجهة أحداث برمجية لاستعادة الأحداث الفائتة. عامل خطاف الويب دعوة للنظر، لا مصدر الحقيقة. ويستخدم مستهلكون متينون كثيرون حمولة رقيقة (نوع الحدث ومعرّف المورد)، ثم يجلبون حالة المورد الحالية عبر الواجهة البرمجية، ما يتجاوز الترتيب والقدم معًا.

## ملاحظات التنفيذ

- **احمِ من تزوير الطلبات على جانب الخادم.** قد يشير رابط يوفره المستهلك إلى شبكتك الداخلية. اطلب HTTPS، وحلّ المضيف وارفض العناوين الخاصة، والاسترجاعية، والمحلية للرابط وقت التسليم (لا وقت التسجيل فقط)، ولا تتبع إعادات التوجيه. انظر [تزوير الطلبات على جانب الخادم](https://en.wikipedia.org/wiki/Server-side_request_forgery).
- **استخدم سرًا فريدًا لكل نقطة وادعم التدوير.** وقّع بالسرين القديم والجديد كليهما أثناء نافذة تدوير، ولهذا قد تحتوي ترويسة التوقيع عدة قيم.
- **قارن التواقيع في وقت ثابت.** يتجنب `timingSafeEqual` تسريب عدد البايتات المتطابقة.
- **أعد المحاولة، ثم عطّل.** بعد استنفاد جدول إعادة المحاولة، اركن الحدث ([قناة الرسائل الميتة](../قناة-الرسائل-الميتة/) للتسليمات)، وأخطر مالك النقطة، وعطّل النقاط التي تفشل لأيام.
- **أعطِ المستهلكين طريقة للتعافي.** يدع سجل تسليم، وزر «أعد الإرسال»، ونقطة سرد أحداث المستهلكين يملؤون الفجوات بعد انقطاع.
- **أعطِ الحمولات إصدارات.** حمولات خطافات الويب جزء من عقدك؛ ثبّتها على إصدار الواجهة البرمجية للمستهلك، كما يُوصف في [إصدارات واجهة برمجة التطبيقات](../إصدارات-واجهة-برمجة-التطبيقات/).
- **أبقِ الحمولات صغيرة.** توصي Standard Webhooks بحمولات صغيرة؛ أرسل البيانات الكبيرة رابطًا.
- **اجعل الاختبار المحلي سهلًا.** قدّم زر حدث اختباري، وأداة سطر أوامر تمرر الأحداث إلى localhost، ومكتبة تحقق منشورة، لأن علل التوقيع أشيع إخفاق تكامل.
- **اعرف البدائل القياسية.** توحّد توصية W3C WebSub الاشتراك والتحقق لتغذيات المحتوى باستخدام فكرة الاستدعاء الراجع نفسها.

## استخدامات معروفة

- ترسل Stripe أحداثًا موقّعة مثل `payment_intent.succeeded` إلى النقاط المسجلة، بإعادات محاولة حتى ثلاثة أيام وترويسة `Stripe-Signature`.
- تسلّم خطافات ويب GitHub أحداث المستودعات، والمسائل، وطلبات السحب، موقّعة بـHMAC-SHA256 في ترويسة `X-Hub-Signature-256`.
- تصل خطافات ويب Slack الواردة والصادرة قنوات الدردشة بأنظمة خارجية.
- تستخدم Shopify، وTwilio، ومنصات كثيرة أخرى خطافات الويب لأحداث حالة الطلبات، والرسائل، والمكالمات.
- يستخدم المزوّدون الذين يتبنون ترويسات مواصفة Standard Webhooks ومخطط توقيعها المواصفة، وتشحن مكتبات مفتوحة المصدر للتحقق بعدة لغات.

## أنماط ذات صلة

- [العملية طويلة الأمد](../العملية-طويلة-الأمد/): تستطيع خطافات الويب إعلان انتهاء عملية، مستبدلةً الاستطلاع أو مكمّلةً له.
- [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/): المكافئ الداخلي للمراسلة، بوسيط بدلًا من نقاط HTTP عامة.
- [المستهلك بالاستطلاع](../المستهلك-بالاستطلاع/): البديل القائم على السحب الذي تستبدله خطافات الويب.
- [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/): مطلوب على جانب المستهلك لأن التسليم مرة واحدة على الأقل.
- [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/): كيف يسجّل المزوّد الأحداث بموثوقية مع تغييرات الحالة.
- [التراجع الأسي مع الارتعاش](../التراجع-الأسي-مع-الارتعاش/): جدول إعادة المحاولة للتسليمات الفاشلة.
- [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/): حيث تذهب التسليمات بعد استنفاد إعادات المحاولة.
- [إصدارات واجهة برمجة التطبيقات](../إصدارات-واجهة-برمجة-التطبيقات/): تحتاج أشكال الحمولات إصدارات تمامًا مثل الاستجابات.

## المراجع وقراءات إضافية

- Jeff Lindsay، «Web hooks to revolutionize the web»، منشور مدونة، 2007. المنشور الذي قدّم المصطلح.
- Standard Webhooks، «Standard Webhooks specification». <https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md>
- موقع Standard Webhooks. <https://www.standardwebhooks.com/>
- Julien Genestoux وAaron Parecki (محررون)، «WebSub»، توصية W3C، 2018. <https://www.w3.org/TR/websub/>
- H. Krawczyk وM. Bellare وR. Canetti، «HMAC: Keyed-Hashing for Message Authentication»، RFC 2104، IETF، 1997. <https://www.rfc-editor.org/rfc/rfc2104>
- توثيق Stripe، «Webhooks». <https://docs.stripe.com/webhooks>
- GitHub Docs، «Webhooks documentation». <https://docs.github.com/en/webhooks>
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. خلفية عن النشر والاشتراك، والمستقبِلين عديمي التكرار، والتسليم المضمون.
- ويكيبيديا، «Webhook». <https://en.wikipedia.org/wiki/Webhook>
