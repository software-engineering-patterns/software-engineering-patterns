---
title: التتبع الموزع
slug: التتبع-الموزع
category: devops
kind: pattern
summary: تتبّع كل طلب عبر حدود الخدمات شجرةً من الامتدادات الموقوتة تتشارك معرّف أثر واحدًا، حتى ترى أين ذهب الوقت وأين فشل.
aliases:
  - التتبع الموزع
  - تتبع الطلبات
  - التتبع من الطرف إلى الطرف
  - Distributed Tracing
  - Request tracing
  - End-to-end tracing
tags:
  - observability
  - microservices
  - latency
  - opentelemetry
related:
  - معرّف-الارتباط
  - تجميع-السجلات
  - التسجيل-المهيكل
  - مقاييس-التطبيق
  - تتبع-الاستثناءات
  - معمارية-الخدمات-المصغرة
  - نشر-المواعيد-النهائية
  - الحاوية-الجانبية
---
# التتبع الموزع

## ملخص

يسجّل التتبع الموزع مسار طلب واحد عبر كل خدمة، وطابور، وقاعدة بيانات يمسها. تصبح كل وحدة عمل امتدادًا (span) بوقت بدء، ومدة، وسمات، ومؤشر إلى أبيه؛ وتتشارك كل امتدادات طلب واحد معرّف أثر يسافر مع الطلب في الترويسات. وحين تُجمّع، تشكّل الامتدادات خطًا زمنيًا يُظهر بالضبط أي قفزة كانت بطيئة أو فشلت، وهو شيء لا تستطيع سجلات أي خدمة منفردة أو مقاييسها إظهاره لك.

## أسماء أخرى

تتبع الطلبات (Request tracing)، والتتبع من الطرف إلى الطرف (End-to-end tracing). وفي لغة أنماط الخدمات المصغرة يظهر باسم «Distributed tracing»؛ وسمّت الأنظمة الأقدم المعرّف المنتشر «معرّف الطلب» أو «معرّف المعاملة».

## الغرض

جعل المسار السببي وتوقيت كل طلب عبر نظام موزع قابلين للرصد، حتى تستطيع تفسير الكمون والأخطاء التي تنشأ من تفاعل الخدمات لا من أي واحدة منها.

## المشكلة

يبلّغ عميل أن الدفع يستغرق أحيانًا ثماني ثوانٍ. تُظهر مقاييس واجهة الدفع البرمجية كمونًا عند المئين 95 قدره 7.9 ثانية، فالأمر حقيقي. لكن واجهة الدفع تستدعي خدمة السلة، التي تستدعي التسعير، الذي يستدعي خدمة العروض الترويجية، ويستدعي الدفع أيضًا المخزون والمدفوعات بالتتابع. ولكل من تلك الخدمات لوحاتها، وكلٌّ منها تبدو سليمة: لا خدمة لها p95 فوق 900 ملي ثانية.

يعيش البطء في التركيبة. ربما يستدعي التسعير العروض مرة لكل بند في السلة، فتجري السلال ذات الأربعين صنفًا أربعين استدعاءً متتابعًا. وربما يعيد المخزون محاولة مهلة قفل ثلاث مرات قبل أن ينجح. وتُذيب المقاييس لكل خدمة هذه الآثار في المتوسطات، والبحث في السجلات عبر سبع خدمات عن طلب بطيء واحد بطيء ومليء بالتخمين ما لم يحمل كل سطر معرّفًا مشتركًا وطابعًا زمنيًا تثق به.

ما تحتاجه صورة لطلب بطيء واحد: كل استدعاء أجراه، بالترتيب، مع المدد، والتداخل، والأخطاء.

## السياق والقوى المؤثرة

- **الكمون تركيبي.** الوقت من الطرف إلى الطرف لطلب مجموع قفزاته (أو أقصاها، للعمل المتوازي)، زائد الانتظار بينها.
- **لا خدمة ترى المسار كله.** يجهّز كل فريق خدمته بالقياس؛ ولا يظهر الشكل الكلي إلا حين تُربط القطع.
- **يجب أن يعبر السياق حدود العمليات.** تحتاج HTTP، وgRPC، وطوابير الرسائل كلها حمل هوية الأثر، بما في ذلك عبر خدمات لا تملكها.
- **يجب أن يبقى العبء منخفضًا.** لا يستطيع القياس على المسار الساخن إضافة كمون ذي معنى، وتخزين كل امتداد لكل طلب مكلف.
- **يجب أن يكون تبني القياس رخيصًا.** إن تطلب التتبع تحرير كل موقع استدعاء يدويًا، ستكون التغطية مرقّعة والآثار مثقوبة.
- **البيانات عالية الأبعاد.** تحتاج الأسئلة المفيدة («بطيء فقط للمستأجر 42، وفقط على عنقود الاتحاد الأوروبي») سمات غنية على الامتدادات.

## الحل

أسند لكل طلب وارد **معرّف أثر** فريدًا عالميًا. ومثّل كل عملية داخله **امتدادًا**: سجلًا مسمى موقوتًا بمعرّف امتداد خاص، ومعرّف الأثر، ومعرّف امتداد أبيه، ونوع (خادم، أو عميل، أو منتج، أو مستهلك، أو داخلي)، وحالة، وسمات مفتاح وقيمة. وانشر معرّف الأثر ومعرّف الامتداد الحالي إلى كل استدعاء لاحق، حتى تنشئ الخدمة المستقبِلة امتداداتها أبناءً. وتصدّر كل عملية الامتدادات المنتهية لا تزامنيًا إلى مجمّع، يمررها إلى خلفية تتبع تجمعها أشجارًا وتقدم البحث والتصوير.

المشاركون:

- **القياس**: مكتبات تنشئ الامتدادات، إما آليًا (خوادم وعملاء HTTP، ومشغلات قواعد البيانات، وعملاء الطوابير) أو يدويًا حول عمليات الأعمال.
- **السياق**: «الامتداد الحالي» داخل العملية، محمول ضمنيًا عبر الكود اللاتزامني حتى تجد الامتدادات الجديدة أباها.
- **الناشر**: يسلسل السياق في الترويسات الصادرة ويقرؤه من الواردة. ويعرّف معيار W3C Trace Context ترويسة `traceparent` لهذا.
- **المُعايِن**: يقرر أي الآثار تُسجّل، إما في بداية الأثر (معاينة الرأس) أو بعد اكتماله (معاينة الذيل).
- **المصدّر والمجمّع**: يجمّعان الامتدادات دفعات ويشحنانها خارج العملية، كثيرًا إلى وكيل محلي أو [الحاوية الجانبية](../الحاوية-الجانبية/).
- **الخلفية**: تخزن الآثار، وتفهرسها، وتصورها، عادةً مخطط شلال.

يختلف التتبع عن [معرّف الارتباط](../معرّف-الارتباط/) في النوع، لا في الدرجة فقط. يخبرك معرّف الارتباط أي أسطر السجل والرسائل تنتمي معًا. ويضيف الأثر السببية (أي استدعاء سبّب أيًّا)، والتوقيت (كم استغرق كلٌّ)، والبنية (ما جرى بالتوازي)، ويفعل ذلك بصيغة معيارية تفهمها الأدوات.

## البنية

```mermaid
sequenceDiagram
    participant Client
    participant Checkout as checkout-api
    participant Inventory as inventory
    participant Payments as payments
    participant Collector
    Client->>Checkout: POST /checkout
    Note over Checkout: span A (server)<br/>new trace T
    Checkout->>Inventory: reserve, traceparent T/B
    Note over Inventory: span C, parent B
    Inventory-->>Checkout: 200 OK
    Checkout->>Payments: charge, traceparent T/D
    Note over Payments: span E, parent D
    Payments-->>Checkout: 201 Created
    Checkout-->>Client: 200 OK
    Checkout-)Collector: spans A, B, D
    Inventory-)Collector: span C
    Payments-)Collector: span E
```

تبدأ واجهة الدفع الأثر T بامتداد خادم A. ولكل استدعاء صادر تفتح امتداد عميل (B، ثم D) وترسل معرّف الأثر ومعرّف ذلك الامتداد في ترويسة `traceparent`. ويقرأ المخزون والمدفوعات الترويسة ويفتحان امتدادي خادمهما (C وE) أبناءً. وتصدّر كل عملية امتداداتها الخاصة باستقلال ولا تزامنيًا؛ وتربطها الخلفية بمعرّف الأثر ومعرّف الأب في الشجرة A → {B → C, D → E}. ومعروضًا شلالًا، سيبرز C بطيء تحت A سريع فورًا.

## مثال

عمليًا، ينبغي ألا تكتب متتبّعًا بنفسك. يوفر OpenTelemetry واجهة برمجية محايدة تجاه المورّدين، وقياسًا آليًا للمكتبات الشائعة، ومصدّرات لكل خلفية رئيسية. يستخدم الكود أدناه حزمة `@opentelemetry/api` في خدمة دفع. ويفترض أن SDK الخاص بـOpenTelemetry لـNode.js بدأ عند إقلاع العملية بناشر W3C Trace Context ومصدّر OTLP؛ وذلك الإعداد ضبط، لا كود تطبيق.

```typescript
import {
  context,
  propagation,
  trace,
  SpanKind,
  SpanStatusCode,
  type Attributes,
  type Span,
  type SpanOptions,
} from "@opentelemetry/api";

const tracer = trace.getTracer("checkout-service", "1.8.0");

interface OrderLine { sku: string; quantity: number }
interface Order { id: string; customerId: string; lines: OrderLine[]; totalCents: number; currency: string }
interface Receipt { orderId: string; reservationId: string; chargeId: string }

function recordFailure(span: Span, error: unknown): void {
  if (error instanceof Error) span.recordException(error);
  span.setStatus({ code: SpanStatusCode.ERROR, message: error instanceof Error ? error.message : String(error) });
}

// Run work inside a child of the current span, ending it on every path.
async function inSpan<T>(name: string, options: SpanOptions, work: (span: Span) => Promise<T>): Promise<T> {
  return tracer.startActiveSpan(name, options, async (span) => {
    try {
      return await work(span);
    } catch (error) {
      recordFailure(span, error);
      throw error;
    } finally {
      span.end();
    }
  });
}

// Outbound HTTP with the trace context injected into the headers.
async function tracedPost<T>(service: string, url: string, body: unknown): Promise<T> {
  const attributes: Attributes = { "peer.service": service, "http.request.method": "POST", "url.full": url };
  return inSpan(`POST ${service}`, { kind: SpanKind.CLIENT, attributes }, async (span) => {
    const headers: Record<string, string> = { "content-type": "application/json" };
    propagation.inject(context.active(), headers); // adds traceparent (and tracestate if present)
    const response = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
    span.setAttribute("http.response.status_code", response.status);
    if (!response.ok) throw new Error(`${service} responded ${response.status}`);
    return (await response.json()) as T;
  });
}

async function reserveStock(order: Order): Promise<{ id: string }> {
  return tracedPost("inventory", "https://inventory.internal/reservations", {
    orderId: order.id,
    lines: order.lines,
  });
}

async function chargePayment(order: Order): Promise<{ id: string }> {
  return tracedPost("payments", "https://payments.internal/charges", {
    orderId: order.id,
    amountCents: order.totalCents,
    currency: order.currency,
  });
}

// Server entry point: continue the caller's trace, or start a new one.
export async function handleCheckout(incomingHeaders: Record<string, string>, order: Order): Promise<Receipt> {
  const parentContext = propagation.extract(context.active(), incomingHeaders);
  const options: SpanOptions = {
    kind: SpanKind.SERVER,
    attributes: { "http.request.method": "POST", "http.route": "/checkout", "order.id": order.id },
  };

  return tracer.startActiveSpan("POST /checkout", options, parentContext, async (span) => {
    try {
      span.setAttribute("order.line_count", order.lines.length);
      const reservation = await reserveStock(order);
      const charge = await inSpan("charge-with-fraud-check", { kind: SpanKind.INTERNAL }, async (inner) => {
        inner.setAttribute("customer.id", order.customerId);
        return chargePayment(order);
      });
      return { orderId: order.id, reservationId: reservation.id, chargeId: charge.id };
    } catch (error) {
      recordFailure(span, error);
      throw error;
    } finally {
      span.end();
    }
  });
}
```

حين يستدعي عميل `handleCheckout` بترويسة مثل `traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01`، ينضم امتداد الخادم إلى الأثر `4bf92f35...` ابنًا للامتداد `00f067aa...`. ويحمل الطلبان الصادران قيم `traceparent` جديدة بمعرّف الأثر نفسه ومعرّفي امتدادي عميلهما الخاصين، فتلحق خدمتا المخزون والمدفوعات، المجهزتان بالطريقة نفسها، عملهما تحتهما. والقيمة الأخيرة `01` علم المعاينة، الذي يخبر الخدمات اللاحقة بأن هذا الأثر يُسجّل فينبغي أن تسجّل امتداداتها أيضًا.

لاحظ ثلاثة اختيارات. ينتهي كل امتداد في كتلة `finally`، لأن الامتداد غير المنتهي لا يُصدّر أبدًا. وتُسجّل الأخطاء على الامتداد الذي حدثت فيه ويُعاد رميها، فيُظهر الشلال القفزة الفاشلة وانتشار الإخفاق معًا. وتتبع السمات الاصطلاحات الدلالية لـOpenTelemetry (`http.request.method`، و`http.response.status_code`)، فتستطيع الخلفيات بناء عروض عامة دون معرفة خدمتك.

## متى تستخدمه

- تعبر الطلبات روتينيًا ثلاث خدمات، أو طوابير، أو مخازن بيانات أو أكثر، والكمون أو الأخطاء صعبة النسبة.
- تشغّل [معمارية الخدمات المصغرة](../معمارية-الخدمات-المصغرة/) تملك فيها الفرق قفزات مختلفة من رحلة المستخدم نفسها.
- تحتاج إيجاد مشكلات الانتشار (N+1 استدعاءات بعيدة)، أو تسلسل عمل كان يمكن أن يكون متوازيًا، أو إعادات محاولة مخفية داخل الاعتماديات.
- تريد قياس المسار الحرج لعملية يواجهها المستخدم، لا المتوسطات لكل خدمة فقط.
- تريد أن ترتبط السجلات والمقاييس عودةً بطلبات نموذجية ملموسة.

## متى لا تستخدمه

- لعملية واحدة أو متجانس بقاعدة بيانات واحدة، حيث يجيب محلل أداء و[التسجيل المهيكل](../التسجيل-المهيكل/) جيد عن الأسئلة نفسها بآليات أقل.
- بديلًا عن [مقاييس التطبيق](../مقاييس-التطبيق/). الآثار المعاينة ضعيفة في العد؛ استخدم المقاييس للمعدلات، والنسب، والإنذار.
- سجلًا للتدقيق. تُسقط المعاينة الآثار بالتصميم، فلا تعتمد أبدًا على الآثار لبيانات الامتثال أو الفوترة؛ استخدم [مسار التدقيق](../مسار-التدقيق/).
- حين لا تستطيع نشر السياق عبر قفزات رئيسية (نظام طرف ثالث يجرّد الترويسات، أو نقل ملفات دفعي). توقع آثارًا مجزأة وقرر هل القيمة الجزئية كافية.
- لمسارات عالية الإنتاجية جدًا ومنخفضة الكمون حيث حتى إنشاء الامتداد مكلف جدًا، ما لم تعاين بشراسة عند الرأس.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يُظهر أين يُقضى الوقت عبر الخدمات لطلب واحد | يتطلب نشر السياق عبر كل قفزة، بما فيها اللاتزامنية والطوابير |
| يكشف السببية، والتوازي، وإعادات المحاولة، والانتشار | يضيف القياس، والمجمّعات، والتخزين كلفة |
| يحدد القفزة الفاشلة في تتالٍ | تعني المعاينة أن طلبًا محددًا ربما لم يُسجّل |
| تتجنب الصيغ المعيارية (W3C Trace Context، وOTLP) الارتهان | قد تسرّب السمات عالية التعدد بيانات شخصية إن لم تُفحص |
| تسمح السمات الغنية بأسئلة ارتجالية عالية الأبعاد | تظهر فجوات حيثما يقع مكون غير مجهز في المسار |

التوتر المحوري بين الاكتمال والكلفة. تسجيل كل امتداد لكل طلب يعطي إجابات مثالية وفاتورة هائلة؛ ومعاينة الرأس بمعدل منخفض رخيصة لكنها كثيرًا ما تفوّت الطلب البطيء أو الفاشل النادر الذي يهمك فعلًا. وتحل معاينة الذيل، حيث يخزن مجمّع آثارًا كاملة ويحتفظ بالبطيئة، أو الخاطئة، أو المثيرة بطريقة أخرى، كثيرًا من هذا، بثمن تشغيل بنية مجمّعات ذات حالة. واقرن الآثار بالمقاييس للعد والإنذار، وبالسجلات الحاملة لمعرّف الأثر للتفاصيل، حتى تفعل كل إشارة ما تجيده.

## ملاحظات التنفيذ

- **استخدم القياس الآلي أولًا.** تنتج مكتبات HTTP، وgRPC، وقواعد البيانات، والمراسلة معظم الامتدادات المفيدة دون تغييرات في الكود. وأضف امتدادات يدوية لعمليات الأعمال المهمة.
- **انشر عبر المراسلة.** ضع `traceparent` في ترويسات الرسائل أو خصائصها، وقرر هل امتداد المستهلك ابن للمنتج (أثر واحد) أم مرتبط به (أثر منفصل بوصلة امتداد). يفضّل المستهلكون الدفعيون طويلو العمر عادةً الوصلات.
- **احمل السياق عبر الكود اللاتزامني.** في Node.js، يستخدم OpenTelemetry `AsyncLocalStorage` حتى ينجو الامتداد النشط من `await`. وقد يحتاج الكود الذي يجدول العمل عبر استدعاءات راجعة لا يملكها `context.bind` أو `context.with` صريحين.
- **ضع معرّف الأثر في كل سطر سجل.** يحوّل ذلك [تجميع السجلات](../تجميع-السجلات/) إلى تعمق من أثر، والعكس.
- **انتبه للتعدد والخصوصية.** السمات مثل معرّفات المستخدمين مقبولة على الامتدادات (فهي لكل طلب) لكن يجب ألا تصبح تسميات مقاييس. ولا تضع أبدًا أسرارًا، أو رموزًا، أو أرقام بطاقات كاملة في السمات.
- **احترم علم المعاينة.** ينبغي أن تحترم الخدمات اللاحقة قرار الخدمة السابقة حتى تكون الآثار كاملة بدلًا من أن تكون مليئة بالثقوب.
- **انشر المواعيد النهائية بجانب الآثار.** تحمل أنظمة كثيرة ميزانية الوقت المتبقية في السياق نفسه؛ انظر [نشر المواعيد النهائية](../نشر-المواعيد-النهائية/).
- **اختبر النشر.** اختبار تكامل يؤكد أن الخدمة اللاحقة استلمت `traceparent` بمعرّف الأثر المتوقع يلتقط الكسر الأكثر شيوعًا.

## استخدامات معروفة

- تتبّع Dapper من Google، الموصوف في تقرير تقني عام 2010، الطلبات عبر خدمات إنتاج Google بعبء منخفض وألهم معظم الأنظمة اللاحقة.
- Zipkin، الذي فتحت Twitter مصدره، وJaeger، الذي أُنشئ في Uber وهو الآن مشروع في Cloud Native Computing Foundation (CNCF)، خلفيات تتبع مفتوحة المصدر واسعة الاستخدام.
- OpenTelemetry، مشروع في CNCF تشكّل من اندماج OpenTracing وOpenCensus، المعيار المشترك لواجهات التتبع البرمجية، وحزم SDK، وبروتوكول OTLP.
- يجمع نظام Canopy من Meta، الموصوف في SOSP 2017، آثار أداء من الطرف إلى الطرف عبر حزمة Facebook.
- تقدم AWS X-Ray، وAzure Monitor Application Insights، وGoogle Cloud Trace خلفيات تتبع مُدارة.

## أنماط ذات صلة

- [معرّف الارتباط](../معرّف-الارتباط/): السلف الأبسط؛ معرّف مشترك واحد بلا توقيت أو بنية سببية.
- [تجميع السجلات](../تجميع-السجلات/): يمركز السجلات؛ ومع معرّفات الأثر في كل سطر، تستطيع القفز بين أثر وسجلاته.
- [التسجيل المهيكل](../التسجيل-المهيكل/): يجعل معرّف الأثر حقلًا قابلًا للاستعلام بدلًا من نص داخل رسالة.
- [مقاييس التطبيق](../مقاييس-التطبيق/): تعد وتجمّع؛ وتفسر الآثار القيم الشاذة الفردية التي تكشفها المقاييس.
- [تتبع الاستثناءات](../تتبع-الاستثناءات/): يجمّع الأخطاء؛ وربط كلٍّ بأثر يُظهر الطلب الذي أنتجه.
- [معمارية الخدمات المصغرة](../معمارية-الخدمات-المصغرة/): السياق الذي يصبح فيه التتبع ضروريًا.
- [نشر المواعيد النهائية](../نشر-المواعيد-النهائية/): يسافر في سياق الطلب نفسه عبر القفزات.
- [الحاوية الجانبية](../الحاوية-الجانبية/): كثيرًا ما يستضيف وكيل المجمّع أو الوكيل الذي يصدر امتدادات على مستوى الشبكة.

## المراجع وقراءات إضافية

- Benjamin H. Sigelman وLuiz André Barroso وMike Burrows وPat Stephenson وManoj Plakal وDonald Beaver وSaul Jaspan وChandan Shanbhag، «Dapper, a Large-Scale Distributed Systems Tracing Infrastructure»، تقرير Google التقني dapper-2010-1، 2010. <https://research.google/pubs/dapper-a-large-scale-distributed-systems-tracing-infrastructure/>
- W3C، «Trace Context»، توصية W3C. <https://www.w3.org/TR/trace-context/>
- OpenTelemetry، «Traces». <https://opentelemetry.io/docs/concepts/signals/traces/>
- OpenTelemetry، «Context propagation». <https://opentelemetry.io/docs/concepts/context-propagation/>
- OpenTelemetry، «Sampling». <https://opentelemetry.io/docs/concepts/sampling/>
- Chris Richardson، «Pattern: Distributed tracing»، microservices.io. <https://microservices.io/patterns/observability/distributed-tracing.html>
- Chris Richardson، *Microservices Patterns*، Manning، 2018، الفصل 11، «Developing production-ready services». <https://www.manning.com/books/microservices-patterns>
- Jonathan Kaldor ومساهمون، «Canopy: An End-to-End Performance Tracing and Analysis System»، SOSP 2017. <https://research.facebook.com/publications/canopy-an-end-to-end-performance-tracing-and-analysis-system/>
- Charity Majors وLiz Fong-Jones وGeorge Miranda، *Observability Engineering*، O'Reilly، 2022.
- Cindy Sridharan، *Distributed Systems Observability*، O'Reilly، 2018.
- ويكيبيديا، «Tracing (software)». <https://en.wikipedia.org/wiki/Tracing_(software)>
