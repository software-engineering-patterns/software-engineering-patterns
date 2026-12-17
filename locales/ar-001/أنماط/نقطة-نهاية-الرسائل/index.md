---
title: نقطة نهاية الرسائل
slug: نقطة-نهاية-الرسائل
category: enterprise-integration
kind: pattern
summary: جزء التطبيق الذي يصله بقناة مراسلة، حتى ترسل بقية الشيفرة البيانات وتتلقاها دون معرفة أي شيء عن المراسلة.
aliases:
  - نقطة نهاية الرسائل
  - نقطة النهاية
  - Message Endpoint
  - Endpoint
tags:
  - messaging
  - integration
  - encapsulation
  - eip
related:
  - بوابة-المراسلة
  - مُنشِّط-الخدمة
  - محوّل-القناة
  - مُخطِّط-المراسلة
  - المستهلك-بالاستطلاع
  - المستهلك-الموجّه-بالأحداث
  - العميل-المعاملاتي
  - قناة-الرسائل
---
# نقطة نهاية الرسائل

## ملخص

نقطة نهاية الرسائل الشيفرة التي تجلس بين التطبيق ونظام المراسلة ([البرمجيات الوسيطة الموجهة بالرسائل](https://en.wikipedia.org/wiki/Message-oriented_middleware)). على جانب الإرسال تحوّل بيانات التطبيق إلى رسائل وتضعها على قناة؛ وعلى جانب الاستقبال تأخذ الرسائل من قناة وتحوّلها عائدة إلى استدعاءات يفهمها التطبيق. وكل ما يتعلق بالوسطاء، والتسلسل، والترويسات، والإقرارات، وإعادات المحاولة يبقى داخل نقطة النهاية، فلا تتعامل بقية التطبيق إلا بأنواع نطاقها.

## أسماء أخرى

نقطة النهاية. وتستخدم أغلب أطر التكامل الكلمة لأي مكوّن مرتبط بقناة.

## الغرض

وصل التطبيق بقناة مراسلة عبر طبقة شيفرة مخصصة تعرف واجهة التطبيق وواجهة عميل نظام المراسلة البرمجية كلتيهما، حتى لا يضطر أيٌّ منهما إلى معرفة الآخر.

## المشكلة

فكّر في خدمة مخزون يجب أن تتفاعل مع الطلبات الجديدة بحجز المخزون، ويجب أن تعلن حين ينخفض المخزون. يستدعي التطبيق الأول مكتبة عميل الوسيط مباشرة من شيفرة النطاق. تفتح دالة `reserveStock` قناة، وتحلل مخزنًا مؤقتًا بصيغة JSON، وتفحص ترويسة لإيجاد إصدار الرسالة، وتستدعي منطق العمل، وتقرّ بوسم التسليم، وتلتقط الأخطاء لتقرر هل تعيد الإدراج في الطابور. ودالة `adjustStock`، على بعد ثلاثة ملفات، تبني حمولة JSON يدويًا، وتضبط نوع محتوى، وتولّد معرّف رسالة، وتنشر إلى اسم مبادل مرمّز صراحة.

بعد ستة أشهر يريد الفريق الانتقال من وسيط إلى آخر. كل ملف يلمس منطق المخزون يستورد مكتبة الوسيط، وكل اختبار وحدة يحتاج وسيطًا مزيّفًا. والأسوأ، أن منطق الإقرار نُسخ إلى أربعة معالجات، وأحدها يقرّ قبل أن تُثبَّت كتابة قاعدة البيانات، فيفقد انهيار في اللحظة الخاطئة حجزًا بصمت.

ينبغي أن تكون شيفرة النطاق عن المخزون. وينبغي أن تعيش تفاصيل المراسلة في مكان واحد، مبنية مرة ومبنية بشكل صحيح.

## السياق والقوى المؤثرة

- **واجهات المراسلة البرمجية منخفضة المستوى.** الاتصالات، والقنوات، ووسوم التسليم، وأعداد الجلب المسبق، وأنماط الإقرار لا علاقة لها بعملك.
- **تفكر التطبيقات بمصطلحات النطاق.** تريد الخدمة استدعاء `reserve(orderId, lines)`، لا فك ترميز مخزن بايتات مؤقت.
- **الصحة تعيش في التفاصيل.** متى تقرّ، وكيف تعالج الرسائل السامة، وكيف تنشر معرّفات الارتباط أمور سهلة الخطأ حين يفعلها كل معالج يدويًا.
- **قابلية الاختبار.** ينبغي أن يكون منطق النطاق قابلًا للاختبار دون وسيط. وينبغي أن يكون سلوك المراسلة قابلًا للاختبار دون النطاق.
- **قابلية النقل.** الوسطاء يتغيرون. وكلما قل عدد الملفات التي تستورد مكتبة العميل، رخص التغيير.
- **للتغليف كلفة.** الغلاف الرقيق الذي لا يفعل إلا إعادة تسمية واجهة الوسيط البرمجية يضيف توجيهًا غير مباشر بلا قيمة.

## الحل

اكتب نقطة نهاية رسائل لكل نقطة يلمس فيها التطبيق قناة. نقطة النهاية شيفرة يملكها التطبيق ومخصصة للتطبيق ولعميل المراسلة كليهما. ويصف Hohpe وWoolf نقطة النهاية بأنها إما مرسل أو مستقبِل؛ فالنسخة الواحدة لا تفعل الاثنين، وهي مربوطة بقناة بعينها. والتطبيق الذي يرسل ويستقبل على عدة قنوات له عدة نقاط نهاية.

نقطة نهاية الإرسال:

1. تقبل أمر نطاق أو حدثًا من التطبيق.
2. تحوّله إلى رسالة: تختار صيغة جسم، وتضيف ترويسات (النوع، والإصدار، ومعرّف الارتباط، والطابع الزمني)، وتسلسل. وخطوة التحويل كثيرًا ما تكون [مُخطِّط المراسلة](../مُخطِّط-المراسلة/).
3. تنشرها إلى القناة وتبلغ عن النجاح أو الإخفاق بمصطلحات النطاق.

نقطة نهاية الاستقبال:

1. تأخذ الرسائل من القناة، إما بالسحب ([المستهلك بالاستطلاع](../المستهلك-بالاستطلاع/)) أو بأن تُستدعى ([المستهلك الموجّه بالأحداث](../المستهلك-الموجّه-بالأحداث/)).
2. تتحقق من الرسالة وتفك تسلسلها، رافضة ما لا تستطيع معالجته.
3. تستدعي التطبيق، عادةً طريقة خدمة. ونقطة النهاية التي تفعل هذا [مُنشِّط الخدمة](../مُنشِّط-الخدمة/).
4. تقرّ بالرسالة، أو تعيد محاولتها، أو ترفضها وفق النتيجة، كثيرًا داخل معاملة ([العميل المعاملاتي](../العميل-المعاملاتي/)).

نقطة نهاية الرسائل المصطلح الجامع. وأغلب الأنماط المذكورة أعلاه تصف جانبًا واحدًا من نقطة النهاية: كيف تقدّم نفسها للتطبيق ([بوابة المراسلة](../بوابة-المراسلة/))، وكيف تستهلك ([المستهلك بالاستطلاع](../المستهلك-بالاستطلاع/)، و[المستهلك الموجّه بالأحداث](../المستهلك-الموجّه-بالأحداث/)، و[المستهلكون المتنافسون](../المستهلكون-المتنافسون/)، و[المستهلك الانتقائي](../المستهلك-الانتقائي/))، وكيف تعالج المعاملات والتكرارات ([العميل المعاملاتي](../العميل-المعاملاتي/)، و[المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/))، وكيف تستدعي التطبيق ([مُنشِّط الخدمة](../مُنشِّط-الخدمة/)). و[محوّل القناة](../محوّل-القناة/) نقطة نهاية ترفقها بتطبيق لم يُصمم قط للمراسلة، مثل قاعدة بيانات أو نظام قديم.

## البنية

```mermaid
flowchart LR
    subgraph Inventory service
        D[Domain logic<br/>InventoryService]
        SE[Sending endpoint<br/>StockEventsPublisher]
        RE[Receiving endpoint<br/>OrderPlacedReceiver]
    end
    IN[(orders.placed)] --> RE
    RE -->|reserve| D
    D -->|stockLow| SE
    SE --> OUT[(inventory.stock-low)]
```

لا يستورد منطق النطاق في المنتصف أي شيفرة مراسلة. ونقطة نهاية الاستقبال مربوطة بـ`orders.placed`؛ تفك ترميز الرسائل وتستدعي النطاق. ويستدعي النطاق نقطة نهاية الإرسال عبر واجهة يملكها، وتنشر نقطة النهاية إلى `inventory.stock-low`. واستبدال الوسطاء يعني إعادة كتابة صنفين صغيرين.

## مثال

يملك النطاق واجهاته. يعلن ما يحتاج نشره، بمصطلحاته:

```typescript
// Domain layer: no messaging imports.
export interface StockLevelEvents {
  stockLow(event: { sku: string; available: number; threshold: number }): Promise<void>;
}

export class OutOfStockError extends Error {
  constructor(public readonly sku: string) {
    super("Out of stock: " + sku);
  }
}

export class InventoryService {
  constructor(
    private readonly repo: { reserve(orderId: string, sku: string, qty: number): Promise<number> },
    private readonly events: StockLevelEvents,
    private readonly lowStockThreshold = 10,
  ) {}

  async reserve(orderId: string, lines: { sku: string; quantity: number }[]): Promise<void> {
    for (const line of lines) {
      const remaining = await this.repo.reserve(orderId, line.sku, line.quantity);
      if (remaining < this.lowStockThreshold) {
        await this.events.stockLow({ sku: line.sku, available: remaining, threshold: this.lowStockThreshold });
      }
    }
  }
}
```

يُوصف عميل المراسلة بواجهة صغيرة. ويمكن أن تجلس أي مكتبة وسيط حقيقية خلفها:

```typescript
export interface Delivery {
  body: Uint8Array;
  headers: Record<string, string>;
  ack(): Promise<void>;
  reject(requeue: boolean): Promise<void>;
}

export interface BrokerClient {
  publish(channel: string, body: Uint8Array, headers: Record<string, string>): Promise<void>;
  consume(channel: string, onDelivery: (d: Delivery) => Promise<void>): Promise<() => Promise<void>>;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();
```

تطبّق نقطة نهاية الإرسال واجهة النطاق وتعرف القنوات، والترويسات، والتسلسل:

```typescript
export class StockEventsPublisher implements StockLevelEvents {
  private static readonly channel = "inventory.stock-low";

  constructor(private readonly broker: BrokerClient, private readonly source = "inventory-service") {}

  async stockLow(event: { sku: string; available: number; threshold: number }): Promise<void> {
    await this.broker.publish(StockEventsPublisher.channel, encoder.encode(JSON.stringify(event)), {
      "message-id": crypto.randomUUID(),
      "message-type": "StockLow",
      "message-version": "1",
      "content-type": "application/json",
      source: this.source,
      "occurred-at": new Date().toISOString(),
    });
  }
}
```

نقطة نهاية الاستقبال مربوطة بقناة واحدة، تفك الترميز، وتستدعي النطاق، وتملك سياسة الإقرار:

```typescript
interface OrderPlacedMessage {
  orderId: string;
  lines: { sku: string; quantity: number }[];
}

function parseOrderPlaced(d: Delivery): OrderPlacedMessage | undefined {
  if (d.headers["message-type"] !== "OrderPlaced") return undefined;
  try {
    const value = JSON.parse(decoder.decode(d.body)) as Partial<OrderPlacedMessage>;
    return typeof value.orderId === "string" && Array.isArray(value.lines) ? (value as OrderPlacedMessage) : undefined;
  } catch {
    return undefined;
  }
}

export class OrderPlacedReceiver {
  private static readonly channel = "orders.placed";

  constructor(
    private readonly broker: BrokerClient,
    private readonly inventory: InventoryService,
    private readonly log: Pick<Console, "info" | "warn" | "error">,
  ) {}

  start(): Promise<() => Promise<void>> {
    return this.broker.consume(OrderPlacedReceiver.channel, (d) => this.handle(d));
  }

  private async handle(d: Delivery): Promise<void> {
    const message = parseOrderPlaced(d);
    if (!message) {
      this.log.warn("rejecting malformed message", { id: d.headers["message-id"] });
      await d.reject(false); // broker dead-letters it; retrying will not help
      return;
    }
    try {
      await this.inventory.reserve(message.orderId, message.lines);
      await d.ack(); // only after the reservation is committed
    } catch (error) {
      if (error instanceof OutOfStockError) {
        this.log.info("out of stock, not retrying", { orderId: message.orderId, sku: error.sku });
        await d.ack();
        return;
      }
      this.log.error("transient failure, requeueing", { orderId: message.orderId, error });
      await d.reject(true);
    }
  }
}
```

يحدث التركيب عند البدء، المكان الوحيد الذي يعرف الجانبين:

```typescript
declare const broker: BrokerClient;
declare const stockRepository: { reserve(orderId: string, sku: string, qty: number): Promise<number> };

const inventory = new InventoryService(stockRepository, new StockEventsPublisher(broker));
const stopReceiving = await new OrderPlacedReceiver(broker, inventory, console).start();
```

يمكن الآن اختبار `InventoryService` بالوحدة بـ`StockLevelEvents` مزيّف ومستودع في الذاكرة. وتُختبر نقاط النهاية منفصلة بـ`BrokerClient` مزيّف، وهناك تؤكد أن الرسالة المشوهة تُرفض دون إعادة إدراج وأن الإقرار يحدث بعد الحجز.

## متى تستخدمه

- في أي تطبيق يرسل الرسائل أو يتلقاها. لكل عميل مراسلة نقاط نهاية؛ والسؤال هل تصممها أم تتركها تحدث.
- حين تريد أن تكون شيفرة النطاق قابلة للاختبار والقراءة دون مفاهيم الوسيط.
- حين كانت عدة معالجات ستكرر لولا ذلك منطق الإقرار، وإعادة المحاولة، والتحقق، والترويسات.
- حين تتوقع تغيير الوسطاء، أو التشغيل مقابل وسطاء مختلفين في بيئات مختلفة، أو دعم المراسلة وHTTP كليهما للعملية نفسها.
- حين تحتاج مكانًا واحدًا لفرض الاصطلاحات الشاملة: معرّفات الرسائل، والارتباط، وترويسات التتبع، وإصدارات المخططات.

## متى لا تستخدمه

- في نص برمجي قصير أو أداة لمرة واحدة تنشر حفنة رسائل. فقد يكلّف الغلاف الرقيق أكثر مما يوفر.
- حين يوفر إطار عمل مسبقًا طبقة نقاط النهاية (مثلًا المستمعون المدفوعون بالتوصيفات) وشيفرتك المعالج فقط. فلا تغلّف الغلاف؛ اكتب طريقة [مُنشِّط الخدمة](../مُنشِّط-الخدمة/) وهيّئ إطار العمل.
- حين لا يمكن تعديل التطبيق، مثل منتج جاهز أو قاعدة بيانات. فاستخدم [محوّل القناة](../محوّل-القناة/) خارجه بدلًا من ذلك.
- حين تُغرى بإخفاء أن الاستدعاء لا تزامني. فنقطة النهاية التي تتظاهر بأن عملية بعيدة متسقة نهائيًا استدعاء محلي متزامن تدعو إلى سوء الاستخدام؛ اكشف اللاتزامن في الواجهة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| شيفرة النطاق خالية من واجهات الوسيط البرمجية وأسهل اختبارًا | طبقة شيفرة أخرى للكتابة والصيانة |
| تعيش قواعد الإقرار، وإعادة المحاولة، والتحقق في مكان واحد لكل قناة | نقطة النهاية المتسربة (التي تكشف وسوم التسليم أو أخطاء الوسيط) لا تعطي أيًا من الفوائد |
| تغيير الوسطاء لا يلمس إلا نقاط النهاية | قد تخفي واجهات القاسم المشترك الأدنى ميزات وسيط مفيدة |
| موطن طبيعي للاصطلاحات: المعرّفات، والارتباط، والتتبع، والإصدارات | قنوات كثيرة تعني نقاط نهاية كثيرة، ما قد يبدو تكرارًا |
| درز واضح لاختبار العقود والتكامل | إخفاء المراسلة جيدًا جدًا قد يجعل السلوك اللاتزامني يبدو متزامنًا |

التوتر المحوري بين العزل والأمانة. تعزل نقطة النهاية الجيدة النطاق عن المراسلة بشمول يجعل النطاق قابلًا للقيادة بـHTTP أو حاضنة اختبار بدلًا من ذلك. لكن للمراسلة دلالات حقيقية (التسليم مرة واحدة على الأقل، والترتيب، والتأخير، وأنماط الإخفاق) يجب أن يحترمها التطبيق مع ذلك. وأفضل نقاط النهاية تخفي الآليات وتكشف الدلالات: تعتني بالبايتات والإقرارات، بينما تجعل واجهاتها واضحًا أن الاستدعاء قد يُسلَّم مرتين، أو لاحقًا، أو لا يُسلَّم إطلاقًا.

## ملاحظات التنفيذ

- **أقرّ بعد أن يُثبَّت الأثر الجانبي.** أقرّ مبكرًا جدًا فيفقد انهيار الرسالة؛ ومتأخرًا جدًا فتعالجها مرتين. واقرن التسليم مرة واحدة على الأقل بـ[المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/).
- **ميّز السام من الإخفاقات العابرة.** ينبغي أن تذهب الرسائل المشوهة أو غير الصالحة دائمًا إلى [قناة الرسائل غير الصالحة](../قناة-الرسائل-غير-الصالحة/) أو [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/) فورًا. والإخفاقات العابرة تستحق إعادة محاولة، بحد.
- **انشر بموثوقية.** نشر حدث بعد تثبيت قاعدة البيانات قد يفقد الحدث إن انهارت العملية بينهما. ويجعل نمط [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/) نقطة النهاية تكتب إلى قاعدة البيانات وتدع مرحِّلًا ينشر.
- **أبقِ واجهة النطاق لا تزامنية.** أعِد الوعود وتجنب طرق الطلب التي تبدو متزامنة وتحجب بانتظار رد ما لم تطبّق [الطلب والرد](../الطلب-والرد/) صراحة.
- **نقطة نهاية واحدة، قناة واحدة، اتجاه واحد.** تقسيم الإرسال والاستقبال إلى أصناف منفصلة يُبقي كلًّا صغيرًا وقابلًا للاختبار.
- **انشر السياق.** انسخ معرّفات الارتباط وسياق التتبع من الرسائل الواردة إلى الصادرة. وتعطيك معايير مثل CloudEvents وW3C Trace Context أسماء مشتركة لها.

## استخدامات معروفة

- يعرّف Jakarta Messaging (سابقًا Java Message Service، JMS) منتجي الرسائل ومستهلكيها واجهةً برمجية لنقاط النهاية لتطبيقات Java.
- ينمذج Spring Integration كل مكوّن مرتبط بقناة نقطةَ نهاية، بمتغيرات استطلاعية ومدفوعة بالأحداث.
- نقاط نهاية مسارات Apache Camel معرّفات URI مثل طابور، أو موضوع، أو ملف، يطبّق كلًّا منها مكوّن.
- يبني MassTransit وNServiceBus لـ.NET التطبيقات حول نقاط نهاية استقبال ومعالجات رسائل.

## أنماط ذات صلة

- [بوابة المراسلة](../بوابة-المراسلة/): نقطة نهاية تقدّم واجهة خاصة بالنطاق للتطبيق وتخفي المراسلة كليًا.
- [مُنشِّط الخدمة](../مُنشِّط-الخدمة/): نقطة نهاية استقبال تستدعي خدمة موجودة، قابلة للاستخدام من المراسلة ومن مستدعين آخرين.
- [محوّل القناة](../محوّل-القناة/): نقطة نهاية لتطبيق لا يمكن تغييره ليستخدم المراسلة بنفسه.
- [مُخطِّط المراسلة](../مُخطِّط-المراسلة/): جزء نقطة النهاية الذي يحوّل بين كائنات النطاق والرسائل.
- [المستهلك بالاستطلاع](../المستهلك-بالاستطلاع/) و[المستهلك الموجّه بالأحداث](../المستهلك-الموجّه-بالأحداث/): الطريقتان اللتان تحصل بهما نقطة نهاية الاستقبال على الرسائل.
- [العميل المعاملاتي](../العميل-المعاملاتي/): نقطة نهاية تربط الإرسال أو الاستقبال بمعاملة.
- [قناة الرسائل](../قناة-الرسائل/): الشيء الذي تتصل به كل نقطة نهاية.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. يقدّم الفصل 3 نقطة نهاية الرسائل؛ ويغطي الفصل 10، «Messaging Endpoints»، متغيراتها.
- Gregor Hohpe وBobby Woolf، «Message Endpoint»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageEndpoint.html>
- التوثيق المرجعي لـSpring Integration، «Message Endpoints». <https://docs.spring.io/spring-integration/reference/endpoint.html>
- التوثيق المرجعي لـSpring Integration، «Messaging Gateways». <https://docs.spring.io/spring-integration/reference/gateway.html>
- Jakarta EE، مواصفة «Jakarta Messaging». <https://jakarta.ee/specifications/messaging/>
- Chris Richardson، *Microservices Patterns*، Manning، 2018. يغطي الفصل 3 الاتصال بين العمليات القائم على المراسلة وصندوق الصادر المعاملاتي.
- Chris Richardson، «Pattern: Messaging»، microservices.io. <https://microservices.io/patterns/communication-style/messaging.html>
- مواصفة CloudEvents. <https://cloudevents.io/>
- ويكيبيديا، «Message-oriented middleware». <https://en.wikipedia.org/wiki/Message-oriented_middleware>
