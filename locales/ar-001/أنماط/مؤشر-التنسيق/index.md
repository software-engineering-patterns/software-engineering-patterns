---
title: مؤشر التنسيق
slug: مؤشر-التنسيق
category: enterprise-integration
kind: pattern
summary: ضع في كل رسالة حقلًا يقول أي صيغة أو إصدار تستخدم، حتى يستطيع المستقبِلون تحليلها بشكل صحيح بينما تتطور الصيغة.
aliases:
  - مؤشر الصيغة
  - إصدار الرسالة
  - معرّف المخطط
  - Format Indicator
  - Message Version
  - Schema Identifier
tags:
  - messaging
  - integration
  - versioning
  - schema-evolution
related:
  - الرسالة
  - قناة-نوع-البيانات
  - مترجم-الرسائل
  - المُطبِّع
  - القارئ-المتسامح
  - إصدارات-واجهة-برمجة-التطبيقات
  - نموذج-البيانات-القياسي
  - غلاف-المظروف
---
# مؤشر التنسيق

## ملخص

مؤشر الصيغة قطعة بيانات في رسالة تخبر المستقبِل كيف يقرأ بقيتها. وقد يكون رقم إصدار، أو مرجعًا إلى مخطط محفوظ في مكان آخر، أو المخطط نفسه. وبه، يستطيع المنتجون تغيير صيغة رسالة مع الوقت، ويستطيع المستقبِلون معالجة الصيغ القديمة والجديدة جنبًا إلى جنب بدلًا من التخمين.

## أسماء أخرى

إصدار الرسالة، ومعرّف المخطط، ونوع المحتوى (حين يُعبَّر عنه [نوع وسائط](https://en.wikipedia.org/wiki/Media_type)).

## الغرض

السماح لصيغة رسالة بالتغير دون ترقية منسقة دفعة واحدة لكل مرسل ومستقبِل، بجعل كل رسالة تصف صيغتها بنفسها.

## المشكلة

تنشر خدمة طلبات أحداث `OrderPlaced` تستهلكها الفوترة، والشحن، والتحليلات، وبرنامج ولاء. ويحتاج الفريق دعم عملات متعددة، فيتغير الإجمالي من `"total": 49.90` (بالدولار الأمريكي ضمنيًا) إلى `"total": { "amountMinor": 4990, "currency": "USD" }`.

أربعة مستهلكين، تملكهم ثلاثة فرق، لا يستطيعون جميعًا النشر في اللحظة نفسها. وبعض الأحداث تقبع مسبقًا في الطوابير والمواضيع بالصيغة القديمة؛ وتعيد التحليلات تشغيل سنة من التاريخ كل ربع. وتتلقى الفوترة حدثًا فيه `total` كائن، فتحاول معاملته رقمًا، وإما تنهار أو، والأسوأ، تحسب `NaN` وتكتبه بهدوء في فاتورة.

يستطيع المستقبِلون شمّ الشكل («إن كان `total` كائنًا، فلا بد أنها الصيغة الجديدة»)، لكن الشم ينهار سريعًا. فقد يكون لإصدارين الشكل نفسه بمعانٍ مختلفة (سنتات مقابل دولارات)، وقد يبدو إصدار ثالث كالأول، وينتهي كل مستهلك بقواعده التخمينية الهشة. ما يحتاجه المستقبِل أن تقول الرسالة صراحة بأي صيغة هي.

## السياق والقوى المؤثرة

- **تتطور الصيغ.** تغيّر متطلبات العمل معاني الحقول، وتضيف بنى، وتحيل حقولًا إلى التقاعد. و[تطور المخططات](https://en.wikipedia.org/wiki/Schema_evolution) حقيقة من حقائق الحياة.
- **ينشر المرسلون والمستقبِلون باستقلال.** في أي تكامل بأكثر من فريق، ستكون هناك نافذة تتعايش فيها الإصدارات القديمة والجديدة.
- **تعيش الرسائل أطول من الشيفرة.** تنتظر الرسائل في الطوابير، وتقبع في السجلات والمواضيع، ويُعاد تشغيلها بعد أشهر.
- **الشكل ليس المعنى.** قد تكون صيغتان متطابقتين بنيويًا ومختلفتين دلاليًا، فلا يستطيع المستقبِلون استنتاج الصيغة بموثوقية.
- **الوصف الذاتي يكلف بايتات.** شحن مخطط كامل مع كل رسالة مكلف؛ وشحن رقم فقط يحتاج مكانًا للبحث عن الرقم.
- **القنوات المنفصلة لكل صيغة تضاعف البنية التحتية.** [قناة نوع البيانات](../قناة-نوع-البيانات/) لكل إصدار نظيفة لكنها صعبة التوسع لإصدارات كثيرة.

## الحل

أضف مؤشر صيغة إلى كل رسالة، في الترويسة أو في موضع ثابت في الجسم، واجعل المستقبِلين يقرؤونه قبل تفسير أي شيء آخر. ويصف كتاب Enterprise Integration Patterns ثلاثة أشكال:

- **رقم الإصدار**: معرّف بسيط مثل `2` أو `orders.order-placed.v2`. ويتشارك المرسلون والمستقبِلون تعريف كل إصدار عبر التوثيق، أو الشيفرة، أو العقود.
- **المفتاح الأجنبي**: معرّف يشير إلى مستند صيغة محفوظ في مكان آخر، مثل معرّف مخطط في سجل مخططات أو عنوان URL لـJSON Schema. صغير على السلك، لكن المستقبِل يحتاج الوصول إلى السجل.
- **مستند الصيغة**: المخطط نفسه، مضمّنًا في الرسالة. مكتفٍ ذاتيًا كليًا، ومكلف حجمًا؛ ويُستخدم أساسًا للملفات وحاويات الدفعات بدلًا من الرسائل الفردية.

المشاركون:

- **المرسل**: يختم المؤشر على كل رسالة ينتجها، مطابقًا دائمًا الصيغة التي كتبها فعلًا.
- **سجل الصيغ أو العقد**: يعرّف ما تعنيه كل قيمة مؤشر. وقد يكون مكتبة شيفرة مشتركة، أو مستندًا، أو خدمة سجل مخططات.
- **المستقبِل**: يقرأ المؤشر أولًا، ثم يوزّع على المحلل أو المرقّي لتلك الصيغة. وتُرفض الصيغ المجهولة صراحة، مثلًا إلى [قناة الرسائل غير الصالحة](../قناة-الرسائل-غير-الصالحة/).

تقنية مستقبِل شائعة «ترقية» كل إصدار أقدم معروف إلى النموذج الحالي في الذاكرة حالما يُحلل، فلا يرى منطق العمل إلا شكلًا واحدًا. وذلك [مترجم الرسائل](../مترجم-الرسائل/) صغير محلي، وأسطول منها أمام قناة مشتركة [المُطبِّع](../المُطبِّع/).

## البنية

```mermaid
flowchart LR
    P1[Order service v1] -->|"format: order-placed/1"| CH[(orders channel)]
    P2[Order service v2] -->|"format: order-placed/2"| CH
    CH --> R[Receiver]
    R --> D{Read format indicator}
    D -->|order-placed/1| U1[Parse v1, upcast to v2]
    D -->|order-placed/2| U2[Parse v2]
    D -->|unknown| INV[(Invalid message channel)]
    U1 --> B[Business logic on current model]
    U2 --> B
```

يكتب إصدارا المنتج كلاهما إلى القناة نفسها. ولا ينظر المستقبِل إلا إلى المؤشر ليقرر أي محلل يستخدم، ويحوّل الصيغ الأقدم إلى النموذج الحالي، ويرسل أي شيء لا يتعرف عليه إلى قناة رسائل غير صالحة بدلًا من التخمين.

## مثال

توسم خدمة الطلبات كل حدث بترويسة `format`. وتسجّل الفوترة مفكك ترميز واحدًا لكل إصدار وترقّي الإصدار 1 إلى نموذج الإصدار 2.

```typescript
interface Envelope {
  headers: {
    messageId: string;
    format: string; // for example "orders.order-placed/2"
    contentType: "application/json";
  };
  payload: string; // serialized body
}

// The current in-memory model that business logic uses.
interface OrderPlaced {
  orderId: string;
  customerId: string;
  total: { amountMinor: number; currency: string };
  placedAt: Date;
}

// Wire shapes for each published version.
interface OrderPlacedV1 { orderId: string; customerId: string; total: number; placedAt: string }
interface OrderPlacedV2 {
  orderId: string;
  customerId: string;
  total: { amountMinor: number; currency: string };
  placedAt: string;
}

type Decoder<T> = (payload: string) => T;

class UnknownFormatError extends Error {
  constructor(public readonly format: string) {
    super(`No decoder registered for format "${format}"`);
    this.name = "UnknownFormatError";
  }
}

export class FormatDispatcher<T> {
  private readonly decoders = new Map<string, Decoder<T>>();

  register(format: string, decoder: Decoder<T>): this {
    this.decoders.set(format, decoder);
    return this;
  }

  decode(envelope: Envelope): T {
    const decoder = this.decoders.get(envelope.headers.format);
    if (!decoder) throw new UnknownFormatError(envelope.headers.format);
    return decoder(envelope.payload);
  }
}

const orderPlaced = new FormatDispatcher<OrderPlaced>()
  .register("orders.order-placed/1", (payload) => {
    const v1 = JSON.parse(payload) as OrderPlacedV1;
    // Version 1 totals were US dollars as a decimal number.
    return {
      orderId: v1.orderId,
      customerId: v1.customerId,
      total: { amountMinor: Math.round(v1.total * 100), currency: "USD" },
      placedAt: new Date(v1.placedAt),
    };
  })
  .register("orders.order-placed/2", (payload) => {
    const v2 = JSON.parse(payload) as OrderPlacedV2;
    return { ...v2, placedAt: new Date(v2.placedAt) };
  });
```

على جانب الإنتاج، تعيش سلسلة الصيغة بجانب المسلسِل، فلا تستطيع الانجراف عن الشكل المكتوب فعلًا. وعلى جانب الاستهلاك، توجَّه الصيغ المجهولة جانبًا بدلًا من إسقاط حلقة المستهلك.

```typescript
// Producer: one constant per published format, kept next to the serializer.
const ORDER_PLACED_FORMAT = "orders.order-placed/2";

export function serializeOrderPlaced(event: OrderPlaced, messageId: string): Envelope {
  const wire: OrderPlacedV2 = { ...event, placedAt: event.placedAt.toISOString() };
  return {
    headers: { messageId, format: ORDER_PLACED_FORMAT, contentType: "application/json" },
    payload: JSON.stringify(wire),
  };
}

// Consumer: billing.
export async function onOrderMessage(envelope: Envelope): Promise<void> {
  let event: OrderPlaced;
  try {
    event = orderPlaced.decode(envelope);
  } catch (error) {
    if (error instanceof UnknownFormatError) {
      await invalidMessages.send("billing.invalid", envelope, error.message);
      return;
    }
    throw error;
  }
  await createInvoice(event.orderId, event.customerId, event.total);
}

declare const invalidMessages: { send(channel: string, envelope: Envelope, reason: string): Promise<void> };
declare function createInvoice(
  orderId: string,
  customerId: string,
  total: { amountMinor: number; currency: string },
): Promise<void>;
```

ترميز الترقية من الإصدار 1 يرمّز معرفة حقيقية («عنى الإصدار 1 الدولارات»)، وهي بالضبط المعرفة التي ستخطئها قاعدة تخمينية تشم الشكل. وحالما لا تبقى رسائل الإصدار 1 في أي مكان، بما في ذلك التاريخ القابل لإعادة التشغيل، تستطيع حذف ذلك المفكك.

## متى تستخدمه

- حين ستتغير صيغة رسالة بينما لا تزال الرسائل القديمة، أو المنتجون القدامى، أو المستهلكون القدامى موجودين.
- حين تُخزّن الرسائل ويُعاد تشغيلها، كما في سجلات الأحداث أو [مصادر الأحداث](../مصادر-الأحداث/)، فيجب أن تبقى الصيغ القديمة قابلة للقراءة إلى أجل غير مسمى.
- حين تتشارك عدة صيغ قناة واحدة وإنشاء قناة لكل صيغة غير عملي.
- حين ينتمي المنتجون والمستهلكون إلى فرق أو مؤسسات مختلفة بجداول إصدار مستقلة.
- حين تريد رفض الصيغ المجهولة صراحة بدلًا من الإخفاق عميقًا داخل منطق العمل.

## متى لا تستخدمه

- حين يُنشر المنتج والمستهلك معًا وحدةً واحدة ولا تبقى رسائل بين الإصدارات؛ فحقل الصيغة يضيف مراسم بلا فائدة.
- حين تعالج صيغة التسلسل لديك التطور المتوافق مسبقًا ولا تجري إلا تغييرات متوافقة. فإضافة حقول اختيارية إلى [القارئ المتسامح](../القارئ-المتسامح/) لا تحتاج رفع إصدار.
- حين يكون لكل صيغة قناتها الطبيعية، و[قناة نوع البيانات](../قناة-نوع-البيانات/) لكل نوع أبسط لطوبولوجيتك.
- حين تُغرى بإعطاء كل تغيير صغير إصدارًا. فإصدار لكل إضافة حقل ينشئ عشرات المفككات؛ احتفظ بالإصدارات الجديدة للتغييرات الكاسرة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يستطيع المنتجون والمستهلكون الترقية باستقلال | يجب أن يحتفظ المستقبِلون بمفككات لكل إصدار لا يزال متداولًا |
| تبقى الرسائل القديمة في الطوابير والسجلات قابلة للقراءة | قد ينجرف المؤشر والمحتوى الفعلي إن ضُبط يدويًا |
| تخفق الصيغ المجهولة سريعًا وبوضوح | تجعل مؤشرات المفتاح الأجنبي المستقبِلين معتمدين على سجل |
| تستطيع عدة صيغ مشاركة قناة واحدة | تضخّم مستندات الصيغة المضمنة كل رسالة |
| تُبقي الترقية منطق العمل على نموذج واحد | تقرير ما يُعد «تغييرًا كاسرًا» يحتاج انضباط فريق |

التوتر المحوري بين المرونة والكلفة المتراكمة. كل صيغة تنشرها تصبح وعدًا يواصل المستقبِلون احترامه، كثيرًا ما دامت الرسائل محتفظًا بها. ويجعل مؤشر الصيغة التعايش ممكنًا؛ لكنه لا يجعله مجانيًا. اقرنه بقواعد توافق (التغييرات الإضافية تبقى على الإصدار نفسه، والكاسرة تحصل على إصدار جديد)، وبعملية إهمال، وبطريقة لمعرفة متى ذهبت آخر رسالة قديمة.

## ملاحظات التنفيذ

- **ضع المؤشر حيث يمكن قراءته دون تحليل الجسم.** تصلح ترويسة أو بادئة ثابتة. فإن كان المؤشر داخل جسم JSON، يجب أن يحلل المستقبِل قبل أن يعرف كيف يحلل.
- **سمِّ الصيغ، لا الأرقام فقط.** `orders.order-placed/2` ينجو من النسخ إلى السجلات ولوحات المعلومات؛ و`2` لا ينجو.
- **ولّد المؤشر من المسلسِل.** تنجرف سلاسل الإصدار المضبوطة يدويًا. اربط كل ثابت صيغة بالشيفرة أو المخطط الذي ينتجه.
- **استخدم أنواع الوسائط حيث تلائم.** عبر HTTP وفي وسطاء كثيرة، نوع محتوى مثل `application/vnd.example.order-placed.v2+json` مكان قياسي للمؤشر؛ ويغطي [RFC 6838](https://www.rfc-editor.org/rfc/rfc6838) أنواع وسائط المورّدين.
- **افصل الترميز عن الصيغة.** «هذا JSON» و«هذا order-placed الإصدار 2» حقيقتان مختلفتان. احتفظ بكلتيهما إن كانت قناتك تحمل أكثر من تسلسل واحد.
- **رقِّ عند الحافة.** حوّل الصيغ القديمة إلى النموذج الحالي مباشرة بعد فك الترميز، في مكان واحد، حتى لا يتفرع منطق العمل على الإصدارات.
- **اختبر كل مفكك بعينات مسجلة.** احتفظ بأمثلة رسائل حقيقية لكل إصدار في مجموعة الاختبارات؛ وتساعد اختبارات العقود الموجهة بالمستهلك هنا.

## استخدامات معروفة

- يستخدم MIME ترويسة `Content-Type` لوصف صيغة جسم ([RFC 2045](https://www.rfc-editor.org/rfc/rfc2045))، ويعيد HTTP استخدامها للطلبات والاستجابات.
- تعرّف مواصفة CloudEvents `specversion` لصيغة الظرف، و`datacontenttype` لترميز البيانات، وURI اختياريًا `dataschema` يعرّف مخطط البيانات.
- تسبق مسلسِلات Confluent Schema Registry كل سجل Kafka ببايت سحري ومعرّف مخطط، مؤشر صيغة بأسلوب المفتاح الأجنبي يحله المستهلكون مقابل السجل.
- تضمّن ملفات حاويات كائنات Apache Avro مخطط الكاتب في ترويسة الملف، مثالًا على شحن مستند الصيغة نفسه.
- تستخدم مستندات XML عادةً مساحات أسماء تتضمن إصدارًا، حتى يستطيع المستقبِلون التمييز بين إصدارات المخططات.

## أنماط ذات صلة

- [قناة نوع البيانات](../قناة-نوع-البيانات/): بديل فصل الصيغ بالقناة بدلًا من وسمها في الرسالة.
- [مترجم الرسائل](../مترجم-الرسائل/): يحوّل صيغة إلى أخرى؛ والمرقّيات مترجمات صغيرة.
- [المُطبِّع](../المُطبِّع/): يستخدم كشف الصيغة لتوجيه كل رسالة إلى المترجم الصحيح، منتجًا صيغة مشتركة واحدة.
- [نموذج البيانات القياسي](../نموذج-البيانات-القياسي/): يقلل عدد الصيغ في اللعب؛ وإصدارات النموذج القانوني لا تزال تحتاج مؤشرًا.
- [غلاف المظروف](../غلاف-المظروف/): يوفر مساحة الترويسة حيث يعيش المؤشر عادةً.
- [القارئ المتسامح](../القارئ-المتسامح/): يمتص التغييرات المتوافقة فتُحتاج إصدارات أقل.
- [إصدارات واجهة برمجة التطبيقات](../إصدارات-واجهة-برمجة-التطبيقات/): النظير في الواجهات البرمجية المتزامنة للمشكلة نفسها.
- [الرسالة](../الرسالة/): مؤشر الصيغة جزء من ترويسة الرسالة.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> يصف أشكال رقم الإصدار، والمفتاح الأجنبي، ومستند الصيغة.
- Gregor Hohpe، «Format Indicator»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/FormatIndicator.html>
- مواصفة CloudEvents، Cloud Native Computing Foundation. <https://github.com/cloudevents/spec/blob/main/cloudevents/spec.md>
- N. Freed وN. Borenstein، «Multipurpose Internet Mail Extensions (MIME) Part One: Format of Internet Message Bodies»، RFC 2045، IETF، 1996. <https://www.rfc-editor.org/rfc/rfc2045>
- N. Freed وJ. Klensin وT. Hansen، «Media Type Specifications and Registration Procedures»، RFC 6838، IETF، 2013. <https://www.rfc-editor.org/rfc/rfc6838>
- توثيق Confluent، «Formats, Serializers, and Deserializers»، Schema Registry. <https://docs.confluent.io/platform/current/schema-registry/fundamentals/serdes-develop/index.html>
- توثيق Apache Avro. <https://avro.apache.org/docs/>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017. الفصل 4، «Encoding and Evolution».
- Greg Young، *Versioning in an Event Sourced System*، Leanpub، 2017.
- Martin Fowler، «TolerantReader»، martinfowler.com، 2011. <https://martinfowler.com/bliki/TolerantReader.html>
