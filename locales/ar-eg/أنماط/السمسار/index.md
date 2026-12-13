---
title: السمسار
slug: السمسار
category: architecture
kind: pattern
summary: افصل العملاء عن موقع الخدمات البعيدة وتطبيقها بتوجيه كل طلب عبر وسيط يجد الخادم المناسب، ويمرر الاستدعاء، ويعيد النتيجة.
aliases:
  - السمسار
  - معمارية السمسار
  - سمسار طلبات الكائنات
  - Broker
  - Broker architecture
  - Object request broker
tags:
  - architecture-style
  - distributed-systems
  - middleware
  - location-transparency
related:
  - الوكيل
  - استدعاء-الإجراء-البعيد
  - وسيط-الرسائل
  - معمارية-العميل-والخادم
  - سجل-الخدمات
  - الاكتشاف-من-جانب-الخادم
  - شبكة-الخدمات
  - بوابة-واجهة-برمجة-التطبيقات
---
# السمسار

## ملخص

يضع نمط السمسار وسيطًا بين العملاء والخوادم في نظام موزع. تسجّل الخوادم خدماتها لدى السمسار؛ ويستدعي العملاء الخدمات عبر وكلاء محليين كأنها كائنات محلية؛ ويحدد السمسار موقع خادم مناسب، ويمرر الطلب، وينقل الاستجابة. ولا يحتاج العملاء أبدًا إلى معرفة أين تعمل خدمة، أو بأي لغة كُتبت، أو كم نسخة منها موجودة.

## أسماء أخرى

معمارية السمسار، وسمسار طلبات الكائنات (ORB)، المصطلح الذي تستخدمه CORBA (معمارية سمسار طلبات الكائنات المشتركة).

## الغرض

بناء نظام موزع من مكوّنات منفصلة تتفاعل باستدعاءات خدمات بعيدة، وإخفاء موقع الشبكة، والنقل، واختلافات المنصات خلف وسيط موحد، حتى يمكن إضافة المكوّنات، ونقلها، واستبدالها، ونسخها دون تغيير مستدعيها.

## المشكلة

تشغّل شركة لوجستيات تدفق دفع لعملائها من الشركات. ولتسعير شحنة، تحتاج شيفرة الدفع إلى سعر من خدمة التسعير، وموعد من مجدول المستودع، وتقدير جمركي للطرود الدولية. بنى كل خدمة فريق مختلف، بلغة مختلفة، وتعمل على مضيفيها.

اليوم تستدعي شيفرة الدفع كلٌّ منها مباشرة. وتحمل أسماء مضيفين مثبتة، وعميل HTTP مكتوبًا يدويًا لكل خدمة، وصيغة تسلسل مختلفة لخدمة الجمارك، وثلاث حلقات إعادة محاولة مختلفة. وحين انتقل فريق التسعير إلى مركز بيانات جديد، اضطر الدفع إلى إعادة النشر بعناوين جديدة. وحين قُسم المجدول إلى نسختين إقليميتين، اضطر كل مستدعٍ إلى تعلّم أي إقليم يستدعي. وإضافة خدمة رابعة تعني كتابة عميل آخر يدويًا.

المستدعون ممتلئون بسباكة التوزيع التي لا علاقة لها بتسعير الشحنات. وهم يريدون كتابة `rates.quote(shipment)` والحصول على إجابة، أينما تصادف أن تعمل خدمة التسعير اليوم.

## السياق والقوى المؤثرة

- **المكوّنات موزعة ومتنوعة.** تعمل الخدمات على مضيفين، ولغات، ومنصات مختلفة.
- **المواقع تتغير.** تنتقل الخدمات، وتتوسع، وتتحول عند الإخفاق، وتُقسم، وينبغي ألا يبالي المستدعون.
- **ينبغي أن تبدو الاستدعاءات البعيدة بسيطة.** يريد مطورو التطبيقات استدعاء خدمة باستدعاء طريقة، لا بصياغة الطلبات يدويًا.
- **الاستدعاءات البعيدة ليست استدعاءات محلية.** تفشل جزئيًا، وتستغرق وقتًا، وتكلّف عرض نطاق؛ والشفافية المفرطة تخفي ذلك.
- **يجب أن تكون الخدمات قابلة للاكتشاف.** يجب أن يعرف شيء ما أي الخوادم تقدّم أي الخدمات الآن.
- **التشغيل البيني.** تحتاج أنظمة مبنية على سماسرة أو بروتوكولات مختلفة أحيانًا إلى التحدث بعضها إلى بعض.
- **الوسيط في كل مسار.** كل ما يجلس في المنتصف يضيف زمن استجابة ويجب أن يكون عالي التوافر.

## الحل

أدخل مكوّن **سمسار** مسؤولًا عن تنسيق الاتصال: تسجيل الخوادم، وتحديد مواقعها للعملاء، وتمرير الطلبات، وإعادة النتائج والأخطاء. ولا يتحدث العملاء والخوادم إلا إلى السمسار، عبر وكلاء يخفون الآليات البعيدة.

المشاركون، كما يصفهم *Pattern-Oriented Software Architecture* (POSA1):

- **العميل**: شيفرة التطبيق التي تريد خدمة. تستدعي طرقًا على وكيل من جانب العميل.
- **الوكيل من جانب العميل**: بديل محلي بالواجهة نفسها للخدمة البعيدة. يرتّب الاستدعاء (يحوّل اسم الطريقة والمعاملات إلى رسالة)، ويرسله إلى السمسار، وينتظر الرد، ويفك ترتيب النتيجة أو الخطأ. وهذا [الوكيل](../الوكيل/) بعيد.
- **السمسار**: يحتفظ بسجل لأي الخوادم تقدّم أي الخدمات، ويستقبل الطلبات، ويختار خادمًا (وربما يوازن الحمل بين عدة خوادم)، ويمرر الطلب، ويوجّه الرد عائدًا. وقد يوفّر أيضًا خدمات التسمية، والأمن، ودورة الحياة.
- **الوكيل من جانب الخادم** (يُسمّى كثيرًا الهيكل): يستقبل الطلبات الممررة، ويفك ترتيبها، ويستدعي تطبيق الخدمة الحقيقي، ويرتّب الاستجابة.
- **الخادم**: تطبيق الخدمة الفعلي. يسجّل نفسه لدى السمسار عند البدء.
- **الجسر** (اختياري): يصل سمسارين يستخدمان بروتوكولين مختلفين، حتى يستطيع عميل على شبكة الوصول إلى خادم على أخرى.

تُعرَّف الواجهات عادةً مرة واحدة في [لغة وصف واجهات](https://en.wikipedia.org/wiki/Interface_description_language) (CORBA IDL، أو Protocol Buffers، أو Thrift) ويُولَّد الوكلاء منها.

### السمسار مقابل وسيط الرسائل والأنماط المشابهة

يحتوي الفهرس على عدة وسطاء يسهل الخلط بينهم:

- [وسيط الرسائل](../وسيط-الرسائل/) (من *Enterprise Integration Patterns*) محور يستقبل رسائل غير متزامنة ويوجّهها إلى الوجهات. ينشر المرسلون ويمضون. أما سمسار POSA فيتعلق بالاستدعاء البعيد المتزامن: يجري المستدعي ما يبدو استدعاء طريقة وينتظر نتيجة ذات نوع. والمنتجات الحديثة المسمّاة «وسطاء رسائل» (RabbitMQ، وActiveMQ) من النوع الأول.
- [استدعاء الإجراء البعيد](../استدعاء-الإجراء-البعيد/) أسلوب التفاعل الذي يدعمه السمسار؛ ويضيف السمسار شفافية الموقع وسجلًا فوقه. وعملاء RPC العاديون يتصلون عادةً مباشرة بخادم معروف.
- [سجل الخدمات](../سجل-الخدمات/) مع [الاكتشاف من جانب الخادم](../الاكتشاف-من-جانب-الخادم/) تفكيك الخدمات المصغرة للمسؤوليات نفسها: سجل يعرف أين النسخ، وموجّه أو موازن حمل يمرر الطلبات.
- [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/) وسيط حافة للعملاء الخارجيين، يركّز على التوجيه، والتجميع، والأمن عند حدود النظام، لا نسيج استدعاء عام بين المكوّنات الداخلية.
- توزّع [شبكة الخدمات](../شبكة-الخدمات/) واجبات السمسار (الاكتشاف، والتوجيه، وإعادات المحاولة، والتشفير) في حاوية جانبية بجانب كل خدمة، ما يزيل القفزة المركزية الوحيدة.

## البنية

```mermaid
sequenceDiagram
    participant C as Checkout (client)
    participant CP as RatingService proxy
    participant B as Broker
    participant SP as Skeleton
    participant S as Rating server
    S->>B: register("RatingService", endpoint)
    C->>CP: quote(shipment)
    CP->>B: request {service, method, args}
    B->>B: look up a live server
    B->>SP: forward request
    SP->>S: quote(shipment)
    S-->>SP: Quote
    SP-->>B: response
    B-->>CP: response
    CP-->>C: Quote
```

عند البدء يسجّل كل خادم خدماته لدى السمسار. وحين يستدعي العميل طريقة على وكيله، يرتّب الوكيل الاستدعاء في طلب ويسلّمه إلى السمسار. ويبحث السمسار عن خادم يقدّم الخدمة، ويمرر الطلب إلى هيكل ذلك الخادم، وينقل الاستجابة. وبالنسبة للعميل، `quote` طريقة غير متزامنة عادية. فإن انتقلت خدمة التسعير أو اكتسبت نسخة ثانية، لا يتغير إلا سجل السمسار.

## مثال

يصل سمسار TypeScript هذا خدمات تسجّل بالاسم. ويُولَّد الوكيل من جانب العميل وقت التشغيل باستخدام `Proxy` في JavaScript، بنوع واجهة الخدمة، فتُقرأ شيفرة العميل كاستدعاءات محلية. والشبكة مجردة خلف دالة `Endpoint`؛ وفي بيئة الإنتاج ستكون استدعاء HTTP أو gRPC، وسيعمل السمسار عملية مستقلة.

```typescript
// ---- protocol shared by everyone ----
interface BrokerRequest { requestId: string; service: string; method: string; args: unknown[] }
type BrokerResponse =
  | { requestId: string; ok: true; result: unknown }
  | { requestId: string; ok: false; error: { code: string; message: string } };

type Endpoint = (request: string) => Promise<string>; // serialized in, serialized out

export class ServiceUnavailableError extends Error {
  constructor(service: string) {
    super(`No live server for service "${service}"`);
    this.name = "ServiceUnavailableError";
  }
}

export class RemoteError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = "RemoteError";
  }
}

// ---- broker ----
export class Broker {
  private readonly registry = new Map<string, Endpoint[]>();
  private readonly cursor = new Map<string, number>();

  register(service: string, endpoint: Endpoint): () => void {
    this.registry.set(service, [...(this.registry.get(service) ?? []), endpoint]);
    return () => this.registry.set(service, (this.registry.get(service) ?? []).filter((e) => e !== endpoint));
  }

  async forward(raw: string): Promise<string> {
    const request = JSON.parse(raw) as BrokerRequest;
    const endpoints = this.registry.get(request.service) ?? [];
    // Try each registered server once, starting from the next one in round-robin order.
    const start = this.cursor.get(request.service) ?? 0;
    this.cursor.set(request.service, start + 1);
    for (let i = 0; i < endpoints.length; i++) {
      const endpoint = endpoints[(start + i) % endpoints.length]!;
      try {
        return await endpoint(raw);
      } catch {
        // transport failure: try the next server
      }
    }
    const failure: BrokerResponse = {
      requestId: request.requestId,
      ok: false,
      error: { code: "UNAVAILABLE", message: new ServiceUnavailableError(request.service).message },
    };
    return JSON.stringify(failure);
  }
}

// ---- server-side proxy (skeleton) ----
export function skeleton<T extends object>(implementation: T): Endpoint {
  return async (raw) => {
    const { requestId, method, args } = JSON.parse(raw) as BrokerRequest;
    const fn = (implementation as Record<string, unknown>)[method];
    let response: BrokerResponse;
    if (typeof fn !== "function") {
      response = { requestId, ok: false, error: { code: "NO_SUCH_METHOD", message: method } };
    } else {
      try {
        response = { requestId, ok: true, result: await fn.apply(implementation, args) };
      } catch (e) {
        response = { requestId, ok: false, error: { code: "SERVER_ERROR", message: (e as Error).message } };
      }
    }
    return JSON.stringify(response);
  };
}

// ---- client-side proxy ----
type Remote<T> = { [K in keyof T]: T[K] extends (...a: infer A) => infer R ? (...a: A) => Promise<Awaited<R>> : never };

export function clientProxy<T extends object>(service: string, toBroker: Endpoint): Remote<T> {
  return new Proxy({} as Remote<T>, {
    get(_target, method) {
      if (typeof method !== "string" || method === "then") return undefined; // not a thenable
      return async (...args: unknown[]) => {
        const request: BrokerRequest = { requestId: crypto.randomUUID(), service, method, args };
        const response = JSON.parse(await toBroker(JSON.stringify(request))) as BrokerResponse;
        if (!response.ok) {
          if (response.error.code === "UNAVAILABLE") throw new ServiceUnavailableError(service);
          throw new RemoteError(response.error.code, response.error.message);
        }
        return response.result;
      };
    },
  });
}
```

يسجّل خادما تسعير ومجدول لدى السمسار؛ ولا تعرف شيفرة الدفع إلا أسماء الخدمات وواجهاتها.

```typescript
interface Shipment { originZip: string; destinationCountry: string; weightKg: number }
interface Quote { carrier: string; priceCents: number; transitDays: number }

interface RatingService { quote(shipment: Shipment): Promise<Quote> }
interface SchedulerService { nextPickupSlot(warehouseId: string): Promise<string> }

const broker = new Broker();

// Servers register at startup (in production: over the network, with health checks).
const ratingImpl = (carrier: string): RatingService => ({
  async quote({ weightKg, destinationCountry }) {
    const base = destinationCountry === "US" ? 899 : 2_499;
    return { carrier, priceCents: base + Math.ceil(weightKg) * 120, transitDays: destinationCountry === "US" ? 3 : 7 };
  },
});
broker.register("RatingService", skeleton(ratingImpl("rating-east-1")));
const deregisterWest = broker.register("RatingService", skeleton(ratingImpl("rating-west-1")));
broker.register("SchedulerService", skeleton<SchedulerService>({
  async nextPickupSlot(warehouseId) { return `${warehouseId}: 2026-12-12T09:00-11:00`; },
}));

// Client side: the transport to the broker would be an HTTP call in production.
const toBroker: Endpoint = (raw) => broker.forward(raw);
const rates = clientProxy<RatingService>("RatingService", toBroker);
const scheduler = clientProxy<SchedulerService>("SchedulerService", toBroker);

async function quoteCheckout(shipment: Shipment, warehouseId: string) {
  const [quote, slot] = await Promise.all([rates.quote(shipment), scheduler.nextPickupSlot(warehouseId)]);
  return { ...quote, pickup: slot };
}

console.log(await quoteCheckout({ originZip: "60601", destinationCountry: "DE", weightKg: 4.2 }, "wh-chicago"));
deregisterWest(); // the west server is retired; checkout code does not change
console.log(await quoteCheckout({ originZip: "60601", destinationCountry: "US", weightKg: 1.0 }, "wh-chicago"));
```

يستدعي الدفع `rates.quote(shipment)` ويستقبل `Quote`؛ ولا يرى أبدًا أسماء المضيفين، أو التسلسل، أو أي خادمَي التسعير أجاب. وتقاعد خادم، أو إضافة ثالث، أو نقل واحد إلى مركز بيانات آخر لا يغيّر إلا التسجيلات. وما زالت الأخطاء تظهر استثناءات ذات أنواع، لأن إخفاء الإخفاق تمامًا سيجعل الاستدعاء البعيد غير صادق.

## متى تستخدمه

- حين تستدعي عدة خدمات موزعة، ربما بلغات أو منصات مختلفة، بعضها بعضًا بدلالات الطلب والاستجابة.
- حين تتغير مواقع الخدمات، أو أعدادها، أو إصداراتها كثيرًا، وينبغي عزل المستدعين عن ذلك.
- حين تريد أن يستدعي مطورو التطبيقات الوظائف البعيدة عبر واجهات ذات أنواع بدلًا من طلبات مبنية يدويًا.
- حين تحتاج إلى أماكن مركزية لتطبيق سياسات عابرة على الاستدعاءات البعيدة: المصادقة، والحصص، والتدقيق، والتوجيه.
- حين يجب أن تصل أنظمة مبنية على برمجيات وسيطة مختلفة، باستخدام جسور بين السماسرة.

## متى لا تستخدمه

- حين لا يوجد إلا خدمتان أو ثلاث بعناوين مستقرة. فعميل مباشر بمدخل تهيئة أبسط؛ انظر [معمارية العميل والخادم](../معمارية-العميل-والخادم/).
- حين يكون الاتصال غير متزامن بطبيعته ومن نوع «أطلق وانسَ». استخدم [المراسلة](../المراسلة/) مع [وسيط الرسائل](../وسيط-الرسائل/) بدلًا من الاستدعاءات البعيدة الحاجبة.
- حين تكون ميزانيات زمن الاستجابة ضيقة وقفزة شبكة إضافية لكل استدعاء غير مقبولة. فضّل الاكتشاف من جانب العميل أو [شبكة الخدمات](../شبكة-الخدمات/)، اللذين يوجّهان مباشرة بين الخدمات.
- حين لا تستطيع تشغيل مكوّن مركزي عالي التوافر. فتوقف السمسار يوقف كل تفاعل.
- حين تكون الاستدعاءات ثرثارة ودقيقة الحبيبات. فجعل الاستدعاءات البعيدة تبدو محلية يشجع تصاميم تجري مئات رحلات الذهاب والإياب؛ صمّم واجهات خشنة الحبيبات أولًا، كما في [الواجهة البعيدة](../الواجهة-البعيدة/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| شفافية الموقع: تنتقل الخوادم وتتوسع دون تغيير العملاء | يدفع كل استدعاء قفزة إضافية عبر السمسار |
| واجهات ذات أنواع تبدو محلية للخدمات البعيدة | الاستدعاءات التي تبدو محلية تخفي زمن الاستجابة والإخفاق الجزئي |
| يمكّن السجل المركزي موازنة الحمل والتحويل عند الإخفاق | السمسار نقطة إخفاق وحيدة وعنق زجاجة محتمل |
| التشغيل البيني عبر اللغات والمنصات | تضيف الأجزاء المولّدة ولغات الواجهات كلفة أدوات وإصدارات |
| مكان واحد للأمن، والتدقيق، والحصص | يمتد التصحيح عبر عمليات العميل والسمسار والخادم |
| تصل الجسور عوالم برمجيات وسيطة مختلفة | منصات السماسرة الثقيلة كانت تاريخيًا معقدة التشغيل |

التوتر المحوري بين الشفافية والصدق بشأن التوزيع. فوعد السمسار أن الخدمات البعيدة تبدو محلية، ما يجعلها سهلة الاستخدام وسهلة سوء الاستخدام: حلقة تستدعي طريقة بعيدة لكل بند طلب تبدو غير ضارة وتكلّف رحلة شبكة ذهابًا وإيابًا لكل تكرار. والأنظمة الناجحة القائمة على السمسار تحتفظ بشفافية الموقع (لا يعرف المستدعون أين الخوادم) وتُسقط وهم المحلية (يعرف المستدعون أن الاستدعاء بعيد، وغير متزامن، وقابل للفشل). ولهذا تعيد أطر RPC الحديثة وعودًا، وتشترط مهلًا نهائية، وتكشف رموز أخطاء ذات أنواع.

## ملاحظات التنفيذ

- **ولّد الوكلاء من عقد.** استخدم لغة وصف واجهات أو مخططًا (Protocol Buffers، أو OpenAPI، أو Thrift) وولّد أجزاء العميل والخادم، حتى يكون العقد مرقّم الإصدار في مكان واحد.
- **اجعل كل استدعاء يحمل مهلة نهائية.** تمنع [المهلة](../المهلة/) على العميل ونشر المهلة النهائية عبر السمسار خادمًا بطيئًا واحدًا من تقييد كل المستدعين.
- **أبقِ السمسار عالي التوافر.** شغّل عدة نسخ سمسار خلف موازن حمل، مع حالة تسجيل منسوخة أو معاد بناؤها من نبضات الخوادم.
- **استخدم فحوص الصحة، لا التسجيل فقط.** ينبغي أن تجدد الخوادم تسجيلاتها دوريًا، وينبغي أن يطرد السمسار الخوادم التي تتوقف عن التجديد.
- **ميّز أخطاء النقل عن أخطاء التطبيق.** أعد محاولة النوع الأول على خادم آخر حين تكون العملية متساوية القوة؛ ولا تعد محاولة الثاني أبدًا بشكل أعمى.
- **فكّر في إسقاط القفزة المركزية.** تحتفظ أنظمة حديثة كثيرة بسجل السمسار لكنها تدع الوكيل من جانب العميل يستدعي الخوادم مباشرة بعد بحث ([الاكتشاف من جانب العميل](../الاكتشاف-من-جانب-العميل/))، أو تدفع التوجيه إلى حاويات جانبية ([شبكة الخدمات](../شبكة-الخدمات/)).
- **انشر السياق.** احمل معرّف ارتباط، وهوية المستدعي، والمهلة النهائية في كل مغلف طلب، حتى تمتد التتبعات عبر العميل والسمسار والخادم.

## استخدامات معروفة

- عرّفت CORBA، التي وحّدتها Object Management Group، سماسرة طلبات كائنات بأجزاء وهياكل مولّدة من IDL وجسور بين السماسرة عبر IIOP (بروتوكول ما بين سماسرة الإنترنت).
- يستخدم Java RMI (استدعاء الطرق البعيدة) أجزاء العميل وسجل RMI للتسمية؛ وولّدت الإصدارات المبكرة أيضًا هياكل جانب الخادم.
- توسّط Microsoft DCOM (نموذج كائنات المكوّنات الموزع) في الاستدعاءات بين مكوّنات COM على آلات مختلفة.
- تستخدم عمليات نشر gRPC كثيرة وكيلًا أو موازن حمل مثل Envoy سمسارًا بين أجزاء العميل المولّدة والخوادم.
- كثيرًا ما تؤدي نواقل الخدمات المؤسسية ومنصات إدارة الواجهات البرمجية دور السمسار بين المستهلكين والمزوّدين الداخليين.

## أنماط ذات صلة

- [الوكيل](../الوكيل/): الوكلاء من جانب العميل ومن جانب الخادم وكلاء بعيدون.
- [استدعاء الإجراء البعيد](../استدعاء-الإجراء-البعيد/): أسلوب التفاعل الذي يتوسط فيه السمسار.
- [وسيط الرسائل](../وسيط-الرسائل/): محور توجيه رسائل غير متزامن؛ الكلمة نفسها، نمط مختلف.
- [معمارية العميل والخادم](../معمارية-العميل-والخادم/): الترتيب المباشر الأبسط الذي يبني عليه السمسار.
- [سجل الخدمات](../سجل-الخدمات/) و[الاكتشاف من جانب الخادم](../الاكتشاف-من-جانب-الخادم/): واجبا السجل والتمرير في السمسار، بوصفهما نمطَي خدمات مصغرة منفصلين.
- [شبكة الخدمات](../شبكة-الخدمات/): خلف لامركزي ينقل واجبات السمسار إلى حاويات جانبية لكل خدمة.
- [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/): وسيط عند حافة النظام للعملاء الخارجيين.
- [جسر المراسلة](../جسر-المراسلة/): يصل نظامَي مراسلة، كما يصل جسر السمسار سمسارين.

## المراجع وقراءات إضافية

- Frank Buschmann وRegine Meunier وHans Rohnert وPeter Sommerlad وMichael Stal، *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*، Wiley، 1996. نمط «Broker». <https://www.wiley.com/en-us/Pattern-Oriented+Software+Architecture%2C+Volume+1%2C+A+System+of+Patterns-p-9780471958697>
- Douglas Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000.
- Frank Buschmann وKevlin Henney وDouglas C. Schmidt، *Pattern-Oriented Software Architecture, Volume 4: A Pattern Language for Distributed Computing*، Wiley، 2007. يعيد تناول السمسار ضمن لغة أكبر لأنماط التوزيع.
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns*، Addison-Wesley، 2003. «Message Broker»، للمقارنة. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageBroker.html>
- Michi Henning وSteve Vinoski، *Advanced CORBA Programming with C++*، Addison-Wesley، 1999.
- توثيق gRPC، «Introduction to gRPC». <https://grpc.io/docs/what-is-grpc/introduction/>
- ويكيبيديا، «Broker pattern». <https://en.wikipedia.org/wiki/Broker_pattern>
- ويكيبيديا، «Common Object Request Broker Architecture». <https://en.wikipedia.org/wiki/Common_Object_Request_Broker_Architecture>
