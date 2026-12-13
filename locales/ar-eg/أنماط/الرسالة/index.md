---
title: الرسالة
slug: الرسالة
category: enterprise-integration
kind: pattern
summary: احزم البيانات التي يرسلها تطبيق إلى آخر سجلًا مكتفيًا ذاتيًا بترويسة يفهمها نظام المراسلة والمستقبِلون وجسم يفسّره المستقبِل.
aliases:
  - الرسالة
  - الظرف
  - Message
  - Envelope
tags:
  - messaging
  - eip
  - message-construction
  - data-exchange
related:
  - المراسلة
  - قناة-الرسائل
  - رسالة-الأمر
  - رسالة-المستند
  - رسالة-الحدث
  - غلاف-المظروف
  - معرّف-الارتباط
  - مؤشر-التنسيق
---
# الرسالة

## ملخص

الرسالة وحدة البيانات التي تسافر عبر نظام مراسلة: ترويسة ببيانات وصفية مثل معرّف، ونوع، وطوابع زمنية، إضافة إلى جسم ببيانات التطبيق. ولا تدفع التطبيقات أبدًا كائنات أو تستدعي دوال بعضها عبر قناة؛ بل تتفق على أشكال الرسائل، وتحوّل بياناتها إلى رسائل، وتحوّل الرسائل المستقبَلة عائدة إلى بيانات. وإتقان تصميم الرسالة (ما يدخل في الترويسة، وما يدخل في الجسم، وكيف يتطور) يقرر مدى متانة التكامل كله.

## أسماء أخرى

الظرف، لبنية الترويسة والجسم. وتستخدم منتجات محددة مصطلحاتها: سجل في Kafka، وحدث في CloudEvents، ومخطط بيانات في بروتوكولات الشبكة.

## الغرض

نقل المعلومات بين تطبيقات موصولة بقناة رسائل بحزمها في سجل منفصل يصف نفسه يستطيع نظام المراسلة تخزينه وتسليمه ويستطيع المستقبِل فهمه دون سؤال المرسل أي شيء.

## المشكلة

خدمة الطلبات وخدمة المستودع موصولتان بقناة. ويبدأ مطورو خدمة الطلبات، المعتادون على استدعاء الدوال، بتسلسل كائن `Order` في الذاكرة بـ`JSON.stringify` وكتابته إلى القناة.

ينجح ذلك أسبوعًا. ثم يعيد فريق الطلبات تسمية `shipping` إلى `shipTo`، فينهار المستودع عند كل رسالة. ويسأل الدعم أي رسالة أنشأت قائمة التقاط مكررة؛ ولا معرّف للبحث عنه. ويتلقى المستودع رسالة مسلّمة مرتين ولا طريقة له لمعرفة ذلك. ويصل إلغاء قبل الطلب الذي يلغيه، ولا أحد يستطيع قول أيهما حدث أولًا لأنه لا طابع زمني. وحين تهبط رسالة مشوهة في قناة الرسائل الميتة، لا أحد يستطيع معرفة أي نوع رسالة كان مقصودًا أن تكون أو أي نظام أرسلها.

لكل هذه المشكلات السبب نفسه: عوملت الحمولة على أنها الرسالة. تستطيع وسيطة الدالة الاعتماد على أن المستدعي والمستدعى يتشاركان عملية، وإصدارًا، ولحظة زمنية. والرسالة لا تستطيع. يجب أن تحمل كل ما يحتاجه المستقبِل لتفسيرها، بعد أيام، في قاعدة شيفرة مختلفة، ربما بعد تخزينها، وإعادة محاولتها، وتوجيهها عبر عدة وسطاء.

## السياق والقوى المؤثرة

- **لا يملك المستقبِل إلا الرسالة.** لا يستطيع سؤال المرسل ماذا عنى حقل أو أي إصدار كان يستخدم.
- **تحتاج البنية التحتية بيانات وصفية ينبغي ألا تحللها من الجسم.** يجب أن يعمل التوجيه، وانتهاء الصلاحية، وإزالة التكرار، والتتبع دون فهم بيانات العمل.
- **تعيش الرسائل أطول من الشيفرة.** رسالة مكتوبة اليوم قد يُعاد تشغيلها من سجل العام القادم، بعد أن يتغير التطبيقان كلاهما.
- **الحجم مهم.** للوسطاء حدود حجم ونقاط أداء مثلى؛ والحمولات الكبيرة تبطئ كل قفزة.
- **الحياد تجاه المنصات.** قد يستخدم المرسل والمستقبِل لغات مختلفة، فيجب أن تكون الصيغة مستقلة عن اللغة.
- **النية مهمة.** قد تعني البيانات نفسها «افعل هذا»، أو «حدث هذا»، أو «هذه الحالة الراهنة»، ويجب أن يعرف المستقبِل أيها.

## الحل

أرسل البيانات رسائلَ مكونة من جزأين:

- **الترويسة**: معلومات *عن* الرسالة، يستخدمها نظام المراسلة وشيفرة الاستقبال العامة. والحقول النموذجية معرّف رسالة فريد، ونوع رسالة وإصدارها، ووقت إنشائها، ونوع المحتوى، و[معرّف الارتباط](../معرّف-الارتباط/)، و[عنوان الرد](../عنوان-الرد/) للردود، ووقت انتهاء الصلاحية.
- **الجسم (الحمولة)**: بيانات التطبيق، بصيغة يتفق عليها الطرفان، عادةً JSON، أو Avro، أو Protocol Buffers، أو XML. ويعاملها نظام المراسلة بايتات معتمة.

يبني التطبيق المرسل الرسائل عبر خطوة متعمدة تربط نموذجه الداخلي بصيغة الرسالة المتفق عليها، ويفعل التطبيق المستقبِل العكس، متحققًا أثناء ذلك. وصيغة الرسالة عقد عام؛ والنموذج الداخلي ليس كذلك.

ولكل رسالة أيضًا نية، ويسمّي Hohpe وWoolf ثلاثة أنواع شائعة:

- **[رسالة الأمر](../رسالة-الأمر/)**: تطلب من المستقبِل فعل شيء («ShipOrder»).
- **[رسالة الحدث](../رسالة-الحدث/)**: تخبر المستقبِلين أن شيئًا حدث («OrderPlaced»).
- **[رسالة المستند](../رسالة-المستند/)**: تنقل بنية بيانات وتترك ما يُفعل بها للمستقبِل («CustomerProfile»).

المشاركون:

- **المرسل**: يربط بياناته برسالة ويرسلها.
- **الرسالة**: ترويسة وجسم، غير قابلة للتغيير حالما تُرسل.
- **نظام المراسلة**: يخزّن الرسالة ويسلّمها، قارئًا الترويسة فقط.
- **المستقبِل**: يتحقق من الرسالة ويربطها عائدة بنموذجه.

الرسالة المفهوم العام؛ وتنقّحها أنماط الأمر، والحدث، والمستند بالنية، ويغطي [غلاف المظروف](../غلاف-المظروف/) لفّ صيغة رسالة داخل صيغة أخرى لنقل بعينه. و[حدث النطاق](../حدث-النطاق/) مفهوم نمذجة داخل سياق محدود واحد؛ وحين تنشره لتطبيقات أخرى، يصبح جسم رسالة حدث.

## البنية

```mermaid
classDiagram
    class Message~T~ {
        +MessageHeaders headers
        +T body
    }
    class MessageHeaders {
        +string messageId
        +string type
        +number version
        +string occurredAt
        +string source
        +string contentType
        +string correlationId
        +string causationId
        +string replyTo
        +string expiresAt
    }
    Message *-- MessageHeaders
    Message <|-- CommandMessage
    Message <|-- EventMessage
    Message <|-- DocumentMessage
```

لكل رسالة شكل الترويسة نفسه، فتستطيع الشيفرة العامة (إزالة التكرار، والتسجيل، والتتبع، وانتهاء الصلاحية، والتوجيه) العمل على أي رسالة. ولا يختلف إلا الجسم و`type`. وتتمايز تخصيصات الأمر، والحدث، والمستند باصطلاحات التسمية والمعالجة لا بصيغة سلك مختلفة.

## مثال

تعرّف الأنواع أدناه ظرف رسالة مستخدمًا عبر نطاق طلبات، ومصانع تبني الأوامر والأحداث بترويسات متسقة، والتسلسل من السلك وإليه، والتحقق على جانب المستقبِل الذي يرفض أي شيء لا يفهمه. ويتبع تخطيط الترويسة روح مواصفة CloudEvents دون الاعتماد عليها.

```typescript
export interface MessageHeaders {
  messageId: string;       // unique per message; receivers deduplicate on it
  type: string;            // what the body is, e.g. "sales.order-placed"
  version: number;         // body schema version
  occurredAt: string;      // ISO 8601, set by the sender
  source: string;          // sending application
  contentType: "application/json";
  correlationId: string;   // ties together all messages of one business flow
  causationId?: string;    // the message that caused this one
  replyTo?: string;        // channel for a reply, if one is expected
  expiresAt?: string;      // after this, the message is worthless
}

export interface Message<T> {
  readonly headers: Readonly<MessageHeaders>;
  readonly body: Readonly<T>;
}

type HeaderInput = Pick<MessageHeaders, "type" | "version"> &
  Partial<Pick<MessageHeaders, "correlationId" | "replyTo" | "expiresAt">>;

export function createMessage<T>(source: string, header: HeaderInput, body: T, cause?: Message<unknown>): Message<T> {
  const messageId = crypto.randomUUID();
  return Object.freeze({
    headers: Object.freeze({
      ...header,
      messageId,
      occurredAt: new Date().toISOString(),
      source,
      contentType: "application/json" as const,
      correlationId: header.correlationId ?? cause?.headers.correlationId ?? messageId,
      causationId: cause?.headers.messageId,
    }),
    body: Object.freeze(structuredClone(body)),
  });
}

// Body contracts, versioned independently of the services' internal models.
export interface OrderPlacedV2 {
  orderId: string;
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
  currency: string;
}

export interface ShipOrderV1 {
  orderId: string;
  lines: { sku: string; quantity: number }[];
  shipTo: { name: string; line1: string; postalCode: string; country: string };
}
```

يُبقي التسلسل الترويسات والجسم منفصلة على السلك، وهكذا تحملها أغلب الوسطاء (خصائص AMQP وترويساته، وترويسات سجلات Kafka، وترويسات HTTP). ويعامل فك التسلسل البايتات مدخلًا غير موثوق:

```typescript
export interface WireMessage {
  headers: Record<string, string>;
  payload: Buffer;
}

export function toWire<T>(message: Message<T>): WireMessage {
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(message.headers)) {
    if (value !== undefined) headers[key] = String(value);
  }
  return { headers, payload: Buffer.from(JSON.stringify(message.body), "utf8") };
}

export class InvalidMessageError extends Error {
  constructor(message: string, public readonly wire: WireMessage) {
    super(message);
    this.name = "InvalidMessageError";
  }
}

type BodyParser<T> = (raw: unknown) => T;

export function fromWire<T>(wire: WireMessage, expectedType: string, parsers: Record<number, BodyParser<T>>): Message<T> {
  const h = wire.headers;
  if (!h.messageId || !h.type || !h.version || !h.occurredAt || !h.source || !h.correlationId) {
    throw new InvalidMessageError("missing required header", wire);
  }
  if (h.type !== expectedType) throw new InvalidMessageError(`expected ${expectedType}, got ${h.type}`, wire);
  if (h.expiresAt && Date.parse(h.expiresAt) < Date.now()) throw new InvalidMessageError("message expired", wire);

  const parse = parsers[Number(h.version)];
  if (!parse) throw new InvalidMessageError(`unsupported version ${h.version} of ${h.type}`, wire);

  return {
    headers: {
      messageId: h.messageId,
      type: h.type,
      version: Number(h.version),
      occurredAt: h.occurredAt,
      source: h.source,
      contentType: "application/json",
      correlationId: h.correlationId,
      causationId: h.causationId,
      replyTo: h.replyTo,
      expiresAt: h.expiresAt,
    },
    body: parse(JSON.parse(wire.payload.toString("utf8"))),
  };
}
```

المستقبِل الذي يقبل الإصدار الحالي والسابق من رسالة يرقّي الأجسام القديمة عند الدخول، فلا ترى بقية شيفرته إلا شكلًا واحدًا:

```typescript
interface OrderPlacedV1 { orderId: string; customerId: string; skus: string[]; totalCents: number }

const asRecord = (raw: unknown): Record<string, unknown> => {
  if (typeof raw !== "object" || raw === null) throw new TypeError("body is not an object");
  return raw as Record<string, unknown>;
};

const orderPlacedParsers: Record<number, BodyParser<OrderPlacedV2>> = {
  1: (raw) => {
    const v1 = asRecord(raw) as unknown as OrderPlacedV1;
    // V1 had no per-line quantities or prices; treat each SKU as one unit at an unknown price.
    return { orderId: v1.orderId, customerId: v1.customerId, currency: "USD",
      lines: v1.skus.map((sku) => ({ sku, quantity: 1, unitPriceCents: 0 })) };
  },
  2: (raw) => asRecord(raw) as unknown as OrderPlacedV2,
};

// Sender: the order service publishes an event, and the warehouse command it causes.
const placed = createMessage<OrderPlacedV2>("order-service", { type: "sales.order-placed", version: 2 }, {
  orderId: "8812", customerId: "c-1042", currency: "USD",
  lines: [{ sku: "KETTLE-1", quantity: 2, unitPriceCents: 4_499 }],
});
const ship = createMessage<ShipOrderV1>("order-service", {
  type: "warehouse.ship-order", version: 1,
  expiresAt: new Date(Date.now() + 24 * 3_600_000).toISOString(),
}, {
  orderId: "8812", lines: [{ sku: "KETTLE-1", quantity: 2 }],
  shipTo: { name: "R. Alvarez", line1: "12 Elm St", postalCode: "02139", country: "US" },
}, placed);

// Receiver: billing reads the event from the wire.
const received = fromWire(toWire(placed), "sales.order-placed", orderPlacedParsers);
console.info(received.headers.messageId, received.body.lines.length);
console.info(ship.headers.correlationId === placed.headers.correlationId); // true: same business flow
```

لا تفحص المحللات في المثال إلا أن الجسم كائن؛ ويتحقق مستقبِل الإنتاج من كل حقل، عادةً بمكتبة مخططات أو شيفرة مولّدة. والبنية ما يهم: ترويسة مستقرة تستطيع أي بنية تحتية قراءتها، وجسم ذو إصدار لا يفسّره إلا المستقبِل، وحد صريح تصبح عنده البايتات غير الموثوقة بيانات موثوقة.

## متى تستخدمه

- في كل مرة تستخدم [المراسلة](../المراسلة/). فالسؤال ليس هل تستخدم الرسائل، بل كيف تصممها.
- حين يجب أن تعالج البنية التحتية (الموجّهات، ومزيلات التكرار، والمتتبعات، وفحوص انتهاء الصلاحية) الرسائل دون فهم أجسامها.
- حين قد تُخزَّن الرسائل، أو يُعاد تشغيلها، أو تُقرأ بعد إرسالها بزمن طويل، فيجب أن تصف نفسها.
- حين يجب أن تتفق عدة فرق، أو لغات، أو إصدارات على ما يتدفق عبر قناة.
- حين تحتاج تتبع تدفق عمل واحد عبر رسائل وخدمات كثيرة.

## متى لا تستخدمه

- حين تكون البيانات أكبر من أن تسافر بارتياح عبر نظام المراسلة (صور، ومستندات، ومستخرجات كبيرة). فخزّنها في مكان آخر وأرسل مرجعًا بـ[إيصال الاستلام](../إيصال-الاستلام/).
- حين ينتمي تسلسل من البيانات حقًا معًا وحدةً واحدة، مثل مستند متعدد الأجزاء. فاستخدم [تسلسل الرسائل](../تسلسل-الرسائل/) بدلًا من اختراع تقطيع مرتجل في الجسم.
- لا تستخدم تصميم ترويسة كاملًا عامًا داخل عملية واحدة حيث تتشارك المكونات الأنواع والذاكرة مسبقًا. فاستدعاء دالة عادي أو كائن حدث في الذاكرة يكفي.
- لا تستخدم الرسالة كائنًا بعيدًا: تحمل الرسائل بيانات، لا سلوكًا أو مراجع عائدة إلى ذاكرة المرسل.
- لا تسلسل كائنات النطاق الداخلية مباشرة أجسامَ رسائل. فاربطها بعقد صريح، وإلا تصبح إعادة هيكلتك الداخلية تغييرًا كاسرًا لكل مستقبِل.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| مكتفية ذاتيًا: لا يحتاج المستقبِل إلا الرسالة | تضيف البيانات الوصفية بايتات وجهد تصميم لكل رسالة |
| تعمل البنية التحتية العامة من الترويسات وحدها | يجب الاتفاق على اصطلاحات الترويسة وفرضها عبر الفرق |
| تفك العقود الصريحة اقتران النماذج الداخلية عن السلك | شيفرة ربط على جانبي كل قناة |
| تتيح الأجسام ذات الإصدارات النشر المستقل | دعم الإصدارات القديمة يراكم شيفرة الترقية |
| تمكّن المعرّفات إزالة التكرار، والتتبع، والتدقيق | الرسائل الأكبر أو الأغنى تكلّف عرض نطاق وتخزينًا |

التوتر المحوري بين الاكتفاء الذاتي والحجم. كلما حملت الرسالة أكثر (حالة كاملة، وبيانات وصفية غنية، وتاريخ)، قل اعتماد المستقبِل على أي شيء آخر، وصارت كل رسالة أثقل وأكثر اقترانًا بنموذج المرسل. والرسائل الرقيقة التي لا تحمل إلا المعرّفات تجبر المستقبِلين على الاتصال عائدين للتفاصيل، ما يعيد إدخال الاقتران الزمني الذي انطلقت [المراسلة](../المراسلة/) لإزالته. وتستقر أغلب التصاميم على ترويسة متسقة ومدمجة إضافة إلى جسم بما يحتاجه المستقبِلون المعروفون بالضبط، وتنمّيه عمدًا عبر الإصدارات.

## ملاحظات التنفيذ

- **ولّد معرّفات الرسائل عند المرسل.** استخدم [UUID](https://en.wikipedia.org/wiki/Universally_unique_identifier) أو مفتاحًا فريدًا آخر، واجعل المستقبِلين يزيلون التكرار عليه أو على مفتاح عمل.
- **اجعل الرسائل غير قابلة للتغيير.** حالما تُرسل، الرسالة حقيقة عن الماضي. لا تعدّلها أبدًا؛ أرسل واحدة جديدة.
- **أعطِ كل جسم إصدارًا.** ضع الإصدار في الترويسة، وأضف الحقول بتوافق، واحتفظ بمحللات للإصدار السابق على الأقل أثناء الطرح. و[مؤشر التنسيق](../مؤشر-التنسيق/) النمط لهذا.
- **انشر الارتباط والسببية.** انسخ معرّف الارتباط من الرسالة الواردة إلى كل رسالة تسببها، وسجّل معرّف الرسالة الواردة معرّفَ سببية.
- **سمِّ الأنواع بالنية.** `OrderPlaced` حدث، و`ShipOrder` أمر. وخلط القواعد النحوية يربك الجميع حول من يملك القرار.
- **اضبط انتهاء الصلاحية للرسائل الحساسة للوقت.** قد يكون عرض سعر أو أمر شحن في اليوم نفسه ضارًا إن عولج متأخرًا. انظر [انتهاء صلاحية الرسالة](../انتهاء-صلاحية-الرسالة/).
- **تحقق عند الحد.** حلّل البايتات غير الموثوقة إلى بيانات محددة الأنواع في مكان واحد ووجّه الإخفاقات إلى قناة رسائل غير صالحة.
- **فكّر في ظرف قياسي.** تعرّف CloudEvents سمات ترويسة مشتركة وروابط لنواقل كثيرة، ما يساعد حين تتشارك فرق أو مورّدون كثيرون القنوات.

## استخدامات معروفة

- يعرّف Java Message Service API الرسائل ترويساتٍ، وخصائص، وجسمًا، بأنواع رسائل متمايزة للنص، والبايتات، والخرائط، والكائنات.
- تحمل رسائل AMQP 0-9-1 مجموعة خصائص قياسية (مثل معرّف الرسالة، ومعرّف الارتباط، وreply-to، ونوع المحتوى، وانتهاء الصلاحية) إلى جانب جسم معتم.
- تحمل سجلات Apache Kafka مفتاحًا، وقيمة، وطابعًا زمنيًا، وترويسات اختيارية.
- توحّد مواصفة CloudEvents، مشروع Cloud Native Computing Foundation، البيانات الوصفية للأحداث مثل `id`، و`source`، و`type`، و`time` عبر النواقل.
- يتبع البريد الإلكتروني البنية نفسها: ترويسات للتوجيه والبيانات الوصفية، وجسم للمحتوى، كما تحدد Internet Message Format.

## أنماط ذات صلة

- [المراسلة](../المراسلة/): أسلوب التكامل الذي تكون فيه الرسائل وحدة التبادل.
- [قناة الرسائل](../قناة-الرسائل/): الأنبوب الذي تسافر عبره الرسائل.
- [رسالة الأمر](../رسالة-الأمر/): رسالة تطلب من المستقبِل التصرف.
- [رسالة الحدث](../رسالة-الحدث/): رسالة تعلن شيئًا حدث.
- [رسالة المستند](../رسالة-المستند/): رسالة تنقل بيانات وتترك القرار للمستقبِل.
- [غلاف المظروف](../غلاف-المظروف/): يلف رسالة داخل صيغة أخرى للنقل عبر نظام بعينه.
- [معرّف الارتباط](../معرّف-الارتباط/): ترويسة تربط رسائل مترابطة، مثل طلب ورده.
- [مؤشر التنسيق](../مؤشر-التنسيق/): ترويسة أو حقل يخبر المستقبِل أي إصدار من الصيغة يقرأ.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Message»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Message.html>
- Gregor Hohpe وBobby Woolf، «Introduction to Message Construction»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageConstructionIntro.html>
- مواصفة CloudEvents، Cloud Native Computing Foundation. <https://github.com/cloudevents/spec/blob/main/cloudevents/spec.md>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017. يغطي الفصل عن الترميز والتطور تطور المخططات للبيانات في الرسائل. <https://dataintensive.net/>
- Martin Fowler، «What do you mean by 'Event-Driven'?»، martinfowler.com، 2017. <https://martinfowler.com/articles/201701-event-driven.html>
- P. Resnick (محرر)، «Internet Message Format»، RFC 5322، 2008. <https://www.rfc-editor.org/rfc/rfc5322>
- توثيق RabbitMQ، «AMQP 0-9-1 Model Explained». <https://www.rabbitmq.com/tutorials/amqp-concepts>
- ويكيبيديا، «Message passing». <https://en.wikipedia.org/wiki/Message_passing>
