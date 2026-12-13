---
title: تصميم الرقصات
slug: تصميم-الرقصات
category: cloud
kind: pattern
summary: دع كل خدمة تتفاعل مع أحداث الأخريات وتنشر أحداثها، فتنبثق عملية عمل من قرارات محلية بلا منسّق مركزي.
aliases:
  - تصميم الرقصات
  - تنسيق الأحداث الذاتي
  - التنسيق الذاتي للخدمات
  - ملحمة قائمة على تصميم الرقصات
  - Choreography
  - Event choreography
  - Service choreography
  - Choreography-based saga
tags:
  - microservices
  - event-driven
  - distributed-systems
  - messaging
related:
  - التنسيق-المركزي
  - الملحمة
  - المعمارية-الموجهة-بالأحداث
  - قناة-النشر-والاشتراك
  - مدير-العمليات
  - صندوق-الصادر-المعاملاتي
  - المستقبِل-متساوي-القوى
  - معرّف-الارتباط
---
# تصميم الرقصات

## ملخص

في تصميم الرقصات، لا قائد لعملية العمل متعددة الخطوات. تشترك كل خدمة في الأحداث التي تهمها، وتؤدي قطعتها من العمل، وتنشر حدثًا يصف ما حدث. والتدفق الكلي مجموع هذه التفاعلات المحلية، ولا يحمل أي مكوّن واحد الخطة كلها.

## أسماء أخرى

تنسيق الأحداث الذاتي (Event choreography)، والتنسيق الذاتي للخدمات (service choreography). وحين تكون العملية معاملة موزعة بتعويضات، تُسمى كثيرًا ملحمة قائمة على تصميم الرقصات (choreography-based saga).

## الغرض

تنسيق العمل عبر خدمات منشورة باستقلال بلا منسّق مركزي، حتى تبقى كل خدمة مستقلة، ويستطيع مشاركون جدد الانضمام بالاشتراك، ولا يصبح أي مكوّن واحد عنق زجاجة أو نقطة إخفاق وحيدة للعملية.

## المشكلة

تخيّل متجرًا إلكترونيًا مقسمًا إلى خدمة الطلبات، وخدمة المخزون، وخدمة الدفع، وخدمة الشحن. ووضع طلب يلمس الأربع كلها: حجز المخزون، وتحصيل البطاقة، وحجز مندوب، وتأكيد الطلب. وإن أخفق أي شيء، تحتاج الخطوات الأسبق إلى التراجع: تحرير المخزون، ورد التحصيل.

النسخة الأولى عادةً سلسلة استدعاءات تزامنية. تستدعي خدمة الطلبات المخزون، ثم الدفع، ثم الشحن، وتنتظر كلًّا منها. وينجح ذلك حتى يكون الدفع بطيئًا لعشر دقائق فيتوقف وضع الطلبات كليًا، لأن كل طلب مركون ينتظره. ويعني أيضًا أن خدمة الطلبات تعرف الواجهة البرمجية لكل خدمة أخرى، فيحتاج تغيير في عقد الشحن إصدارًا منسقًا للطلبات. وحين يطلب التسويق خدمة نقاط ولاء تمنح نقاطًا بعد الدفع، على أحد تعديل خدمة الطلبات مجددًا، مع أن الطلبات لا علاقة لها بنقاط الولاء.

يريد الفريق خدمات يمكن نشرها، وتوسيعها، وإيقافها باستقلال، وعملية تتحمل كون مشارك واحد غير متاح مؤقتًا. ويريد أيضًا إضافة تفاعلات جديدة لأحداث عمل موجودة دون لمس الخدمات التي تنتجها.

## السياق والقوى المؤثرة

- **الاستقلالية.** يريد كل فريق امتلاك خدمته من طرف إلى طرف وإصدارها على جدوله الخاص.
- **الفصل الزمني.** المشارك المعطل لبضع دقائق ينبغي أن يؤخر العملية، لا أن يكسرها.
- **القابلية للتوسيع.** ينبغي أن يكون ممكنًا إضافة مستهلكين جدد لحقيقة عمل («حُصّل الدفع») دون تغيير المنتج.
- **الرؤية.** لا يزال العمل يحتاج الإجابة عن «أين الطلب 4711، ولماذا هو عالق؟»
- **الاتساق.** لا قاعدة بيانات مشتركة ولا [الإيداع على مرحلتين](../الإيداع-على-مرحلتين/)، فيجب أن تتعايش العملية مع [الاتساق النهائي](https://en.wikipedia.org/wiki/Eventual_consistency) وتتراجع عن العمل عبر التعويضات.
- **ميزانية التعقيد.** العملية ذات الخطوات الثلاث سهلة الاستدلال بأي أسلوب؛ أما ذات الخمس عشرة خطوة والفروع الكثيرة فلا.

## الحل

استبدل الأوامر بالأحداث. فبدلًا من أن تقول خدمة الطلبات للدفع «حصّل هذه البطاقة»، تعلن «وُضع الطلب» وتتوقف. وتقرر خدمة الدفع بنفسها أن وضع طلب يعني أن عليها تحصيل البطاقة، وحين تنتهي تعلن «حُصّل الدفع» أو «رُفض الدفع». وكل خطوة أخرى تتبع الإيقاع نفسه: استمع، وتصرّف محليًا، وانشر النتيجة.

ويُعالج الإخفاق بالطريقة نفسها. فحين ينشر الدفع «رُفض الدفع»، تتفاعل خدمة المخزون، التي حجزت المخزون سابقًا، بتحرير الحجز، وتتفاعل خدمة الطلبات بتعليم الطلب مرفوضًا. وكل خدمة تعرف كيف تعوّض عن عملها؛ لا أحد يخبرها بذلك.

المشاركون:

- **منتجو الأحداث ومستهلكوها**: الخدمات. معظمها الاثنان. وكلٌّ منها يملك بياناته ومعاملته المحلية.
- **قناة الأحداث**: وسيط أو سجل يوفر [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/)، مثل موضوع Kafka أو ناقل أحداث سحابي. يفصل المنتجين عن المستهلكين زمنيًا وهويةً.
- **الأحداث**: حقائق غير قابلة للتغيير بصيغة الماضي («OrderPlaced»، «StockReserved»)، يحمل كلٌّ منها [معرّف الارتباط](../معرّف-الارتباط/) يربطه بنسخة عملية عمل واحدة.
- **آلات الحالة المحلية**: تتتبع كل خدمة أين يقف جزؤها من كل عملية، فتستطيع تجاهل التكرارات ومعرفة ما تعوّض عنه.

الخاصية المعرّفة هي أين تعيش المعرفة. ففي [التنسيق المركزي](../التنسيق-المركزي/)، يحمل مكوّن واحد تعريف العملية ويرسل الأوامر. وفي تصميم الرقصات، ينتشر تعريف العملية عبر اشتراكات ومعالجات كل مشارك.

## البنية

```mermaid
sequenceDiagram
    participant O as Order service
    participant B as Event channel
    participant I as Inventory service
    participant P as Payment service
    participant S as Shipping service
    O->>B: OrderPlaced
    B->>I: OrderPlaced
    I->>B: StockReserved
    B->>P: StockReserved
    P->>B: PaymentCaptured
    B->>S: PaymentCaptured
    B->>O: PaymentCaptured
    S->>B: ShipmentBooked
    B->>O: ShipmentBooked
    Note over P,I: On PaymentDeclined, Inventory releases stock and Order rejects the order
```

تبدأ خدمة الطلبات العملية بنشر حقيقة. ويتفاعل المخزون مع تلك الحقيقة، ويتفاعل الدفع مع حقيقة المخزون، ويتفاعل الشحن مع حقيقة الدفع. وتستمع خدمة الطلبات إلى الأحداث اللاحقة لتحديث الحالة التي تعرضها للعميل. لا أحد يستدعي أحدًا؛ كل سهم يمر عبر القناة. ومسار الإخفاق مجرد اشتراكات إضافية: الخدمات التي أدت عملًا سابقًا تستمع للأحداث التي تعني «تراجع».

## مثال

يستخدم المثال واجهة ناقل أحداث صغيرة حتى يمكن عرض الخدمات بلا وسيط محدد. وفي الإنتاج سيكون الناقل Kafka، أو RabbitMQ، أو خدمة أحداث مُدارة، وسيمر النشر عبر [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/) حتى لا يخرج تغيير الحالة وحدثه عن التزامن أبدًا.

```typescript
type OrderEvent =
  | { type: "OrderPlaced"; orderId: string; customerId: string; lines: { sku: string; quantity: number }[]; totalCents: number }
  | { type: "StockReserved"; orderId: string; reservationId: string; totalCents: number; customerId: string }
  | { type: "StockUnavailable"; orderId: string; sku: string }
  | { type: "PaymentCaptured"; orderId: string; paymentId: string }
  | { type: "PaymentDeclined"; orderId: string; reason: string };

interface Envelope<E> {
  eventId: string;       // unique per event, used for deduplication
  correlationId: string; // the order id ties one process instance together
  occurredAt: string;
  payload: E;
}

type Handler = (event: Envelope<OrderEvent>) => Promise<void>;

interface EventBus {
  publish(event: OrderEvent): Promise<void>;
  subscribe<T extends OrderEvent["type"]>(
    type: T,
    consumer: string,
    handler: (event: Envelope<Extract<OrderEvent, { type: T }>>) => Promise<void>,
  ): void;
}

// In-memory bus for tests and local runs. Delivery is at-least-once in spirit:
// handlers must tolerate seeing the same event twice.
class InMemoryEventBus implements EventBus {
  private readonly handlers = new Map<string, Handler[]>();

  async publish(event: OrderEvent): Promise<void> {
    const envelope: Envelope<OrderEvent> = {
      eventId: crypto.randomUUID(),
      correlationId: event.orderId,
      occurredAt: new Date().toISOString(),
      payload: event,
    };
    for (const handler of this.handlers.get(event.type) ?? []) {
      queueMicrotask(() => void handler(envelope).catch((err) => console.error(event.type, err)));
    }
  }

  subscribe<T extends OrderEvent["type"]>(
    type: T,
    _consumer: string,
    handler: (event: Envelope<Extract<OrderEvent, { type: T }>>) => Promise<void>,
  ): void {
    const list = this.handlers.get(type) ?? [];
    list.push(handler as Handler);
    this.handlers.set(type, list);
  }
}

// Each service remembers which events it has processed (an idempotent receiver).
class ProcessedEvents {
  private readonly seen = new Set<string>();
  firstTime(eventId: string): boolean {
    if (this.seen.has(eventId)) return false;
    this.seen.add(eventId);
    return true;
  }
}
```

الآن الخدمات. لاحظ أن أيًّا منها لا يستورد أخرى أو يستدعيها؛ كلٌّ منها لا يعرف إلا الأحداث.

```typescript
class InventoryService {
  private readonly reservations = new Map<string, string>(); // orderId -> reservationId
  private readonly processed = new ProcessedEvents();

  constructor(private readonly bus: EventBus, private readonly stock: Map<string, number>) {
    bus.subscribe("OrderPlaced", "inventory", async ({ eventId, payload }) => {
      if (!this.processed.firstTime(eventId)) return;
      const missing = payload.lines.find((l) => (this.stock.get(l.sku) ?? 0) < l.quantity);
      if (missing) {
        await bus.publish({ type: "StockUnavailable", orderId: payload.orderId, sku: missing.sku });
        return;
      }
      for (const l of payload.lines) this.stock.set(l.sku, this.stock.get(l.sku)! - l.quantity);
      const reservationId = `res-${payload.orderId}`;
      this.reservations.set(payload.orderId, reservationId);
      await bus.publish({
        type: "StockReserved",
        orderId: payload.orderId,
        reservationId,
        totalCents: payload.totalCents,
        customerId: payload.customerId,
      });
    });

    // Compensation: Inventory undoes its own work when it hears payment failed.
    bus.subscribe("PaymentDeclined", "inventory", async ({ eventId, payload }) => {
      if (!this.processed.firstTime(eventId)) return;
      if (this.reservations.delete(payload.orderId)) {
        console.log(`inventory: released reservation for ${payload.orderId}`);
        // Restoring quantities is omitted for brevity.
      }
    });
  }
}

class PaymentService {
  private readonly processed = new ProcessedEvents();

  constructor(private readonly bus: EventBus, private readonly charge: (customerId: string, cents: number) => Promise<string | null>) {
    bus.subscribe("StockReserved", "payment", async ({ eventId, payload }) => {
      if (!this.processed.firstTime(eventId)) return;
      const paymentId = await this.charge(payload.customerId, payload.totalCents);
      await bus.publish(
        paymentId
          ? { type: "PaymentCaptured", orderId: payload.orderId, paymentId }
          : { type: "PaymentDeclined", orderId: payload.orderId, reason: "card_declined" },
      );
    });
  }
}

type OrderStatus = "pending" | "confirmed" | "rejected";

class OrderService {
  readonly statuses = new Map<string, OrderStatus>();

  constructor(private readonly bus: EventBus) {
    bus.subscribe("PaymentCaptured", "orders", async ({ payload }) => this.setStatus(payload.orderId, "confirmed"));
    bus.subscribe("PaymentDeclined", "orders", async ({ payload }) => this.setStatus(payload.orderId, "rejected"));
    bus.subscribe("StockUnavailable", "orders", async ({ payload }) => this.setStatus(payload.orderId, "rejected"));
  }

  async placeOrder(orderId: string, customerId: string, lines: { sku: string; quantity: number }[], totalCents: number) {
    this.statuses.set(orderId, "pending");
    await this.bus.publish({ type: "OrderPlaced", orderId, customerId, lines, totalCents });
  }

  private setStatus(orderId: string, status: OrderStatus): void {
    // Only move forward from pending; late or duplicate events cannot flip a final status.
    if (this.statuses.get(orderId) === "pending") this.statuses.set(orderId, status);
  }
}

// Wiring it together.
const bus = new InMemoryEventBus();
const orders = new OrderService(bus);
new InventoryService(bus, new Map([["KB-101", 5]]));
new PaymentService(bus, async (_customer, cents) => (cents <= 50_000 ? `pay-${crypto.randomUUID()}` : null));

await orders.placeOrder("ord-4711", "cust-9", [{ sku: "KB-101", quantity: 1 }], 12_900);
await new Promise((resolve) => setTimeout(resolve, 10));
console.log(orders.statuses.get("ord-4711")); // "confirmed"
```

إضافة خدمة ولاء لاحقًا مشترك جديد واحد في `PaymentCaptured`. لا تتغير أي خدمة موجودة، ولا حاجة إلى نشر الطلبات، أو المخزون، أو الدفع. وهذه هي الثمرة الرئيسية لتصميم الرقصات.

ويبيّن المثال أيضًا الكلفة الرئيسية. فلمعرفة ما يحدث بعد وضع طلب، عليك قراءة ثلاث فئات وربط اشتراكاتها ذهنيًا. ومع أربع خدمات هذا مقبول. ومع اثنتي عشرة، تحتاج أدوات.

## متى تستخدمه

- حين تكون العملية قصيرة وخطية في الغالب، بفروع قليلة، مثلًا من ثلاث إلى خمس خطوات.
- حين تكون كل خطوة تفاعلًا طبيعيًا مع حقيقة عمل قد تهتم بها أجزاء أخرى من المؤسسة أيضًا.
- حين تملك الفرق خدماتها باستقلال وتريد تجنب مكوّن مشترك يجب أن تغيّره كلها.
- حين يظهر مستهلكون جدد للأحداث الموجودة بانتظام (التحليلات، والإشعارات، والولاء، وفحوص الاحتيال).
- حين تشغّل أصلًا وسيط أحداث ولديك ممارسات لـ[المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/)، والصناديق الصادرة، وتطور المخططات.
- حين يجب أن يواصل المشاركون العمل حين يكون أحدهم غير متاح لفترة وجيزة.

## متى لا تستخدمه

- حين تكون للعملية خطوات كثيرة، أو فروع شرطية، أو مهل، أو موافقات بشرية. ضع ذلك المنطق في [التنسيق المركزي](../التنسيق-المركزي/) بدلًا من ذلك، حيث يمكن قراءته في مكان واحد.
- حين يحتاج العمل حالة دقيقة قابلة للاستعلام لكل نسخة عملية ومكانًا واحدًا لتغيير ترتيب الخطوات.
- حين يجب أن تعمل الخطوات بتسلسل صارم يتغير كثيرًا. فكل تغيير سيتموج عبر اشتراكات عدة خدمات.
- حين لا تملك بعد مراسلة موثوقة، وربطًا، و[التتبع الموزع](../التتبع-الموزع/). فتصميم الرقصات بلا قابلية رصد تخمين.
- حين تستدعي خدمتان أو ثلاث تحت سيطرة فريق واحد بعضها تزامنيًا وهي سعيدة بذلك. فإضافة وسيط ستضيف أجزاء متحركة دون شراء استقلالية.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا منسّق مركزي للبناء، أو التوسيع، أو الإبقاء متاحًا | لا توجد العملية إلا ضمنيًا، منتشرة عبر معالجات كثيرة |
| تبقى الخدمات مقترنة بشكل فضفاض؛ لا يعرف المنتجون المستهلكين | يصعب الإجابة عن «في أي حالة هذا الطلب؟» بلا أدوات إضافية |
| يمكن إضافة سلوك جديد بالاشتراك، دون لمس المنتجين | قد تظهر اعتماديات دورية بين الأحداث دون ملاحظة |
| يتحمل عدم الإتاحة المؤقت للمشاركين | منطق التعويض مبعثر وسهل الخطأ |
| يملك كل فريق منطقه ويصدره | تغيير ترتيب الخطوات يعني تغييرات منسقة في عدة خدمات |
| يتوسع طبيعيًا مع الوسيط | اختبار التدفق من طرف إلى طرف يحتاج بيئات تكامل أو اختبارات عقود |

التوتر المحوري بين الاستقلالية والمقروئية. يعظّم تصميم الرقصات استقلال كل خدمة، ويدفع ثمن ذلك بجعل العملية الكلية غير مرئية في الشيفرة. وقاعدة Sam Newman العامة في *Building Microservices* نقطة بداية جيدة: يميل تصميم الرقصات إلى ملاءمة العمليات التي تملكها عدة فرق، بينما كثيرًا ما يكون التنسيق المركزي أسهل حين يملك فريق واحد التدفق كله. وحين ينمو تصميم رقصات إلى ما يتجاوز قدرة أي أحد على شرحه من الذاكرة، أدخل منسّقًا لتلك العملية بدلًا من تكديس مزيد من الأحداث.

## ملاحظات التنفيذ

- **انشر حقائق، لا أوامر متنكرة.** الحدث المسمى `ChargeCustomer` أمر موجَّه عبر وسيط؛ يربط المنتج بمستهلك واحد. سمِّ الأحداث بما حدث.
- **استخدم صندوقًا صادرًا.** الكتابة إلى قاعدة بياناتك والنشر إلى الوسيط عمليتان. استخدم [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/) حتى لا تنجح إحداهما بلا الأخرى.
- **توقّع التكرارات وإعادة الترتيب.** تسلّم الوسطاء مرة واحدة على الأقل، وقد تصل الأحداث من منتجين مختلفين بأي ترتيب. أزل التكرار بمعرّف الحدث واحرس انتقالات الحالة، كما تفعل `OrderService` بقاعدة «فقط من حالة المعلّق».
- **احمل معرّف ربط في كل مكان.** ينبغي أن تتشاركه كل الأحداث في نسخة عملية واحدة، وينبغي أن تفهرسه سجلاتك وتتبعاتك.
- **اجعل التدفق مرئيًا بعد الحدث.** ابنِ نموذج قراءة يستمع لكل أحداث العملية ويسجل الخط الزمني لكل معرّف ربط. وتسميه بعض الفرق مراقب العملية؛ يرصد ولا يأمر أبدًا.
- **راقب دورات الأحداث.** إن تفاعلت A مع حدث B وتفاعلت B مع حدث A، قد تنتج علة حلقة لا نهائية. احتفظ بمخطط تدفق الأحداث في المستودع وراجع التغييرات عليه.
- **أصدِر مخططات الأحداث.** يعتمد مستهلكون لم تلتقهم قط على شكل أحداثك. أضف حقولًا؛ ولا تعد تسميتها أو تزيلها بلا خطة ترحيل. ويساعد [القارئ المتسامح](../القارئ-المتسامح/) على جانب المستهلك.

## استخدامات معروفة

- الملاحم القائمة على تصميم الرقصات أحد أسلوبي الملاحم الموصوفين في *Microservices Patterns* لـChris Richardson، بأمثلة مبنية على إطاره Eventuate Tram.
- Amazon EventBridge وAzure Event Grid وGoogle Cloud Eventarc موجّهات أحداث مُدارة تُستخدم كثيرًا لبناء سير عمل بتصميم الرقصات بين الدوال بلا خوادم والخدمات.
- يُستخدم Apache Kafka على نطاق واسع عمودًا فقريًا للأحداث للخدمات المصغرة بتصميم الرقصات، مع استهلاك كل خدمة للمواضيع في مجموعة مستهلكيها.
- يوثق Microsoft Azure Architecture Center تصميم الرقصات نمطَ تصميم سحابي، بسيناريو مرجعي لتوصيل الطائرات المسيّرة.

## أنماط ذات صلة

- [التنسيق المركزي](../التنسيق-المركزي/): البديل، بمنسّق مركزي يملك العملية ويصدر الأوامر.
- [الملحمة](../الملحمة/): تسلسل من المعاملات المحلية بتعويضات؛ يمكن تنفيذه بتصميم الرقصات أو بالتنسيق المركزي.
- [المعمارية الموجهة بالأحداث](../المعمارية-الموجهة-بالأحداث/): الأسلوب المعماري الأوسع الذي يعيش فيه تصميم الرقصات.
- [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/): قناة المراسلة التي تتيح لحدث واحد الوصول إلى مستهلكين مستقلين كثيرين.
- [مدير العمليات](../مدير-العمليات/): اسم Enterprise Integration Patterns لمنسّق مركزي، نقيض تصميم الرقصات.
- [قسيمة التوجيه](../قسيمة-التوجيه/): أرضية وسطى تحمل فيها الرسالة خط سيرها، فتوجد خطة لكن لا منسّق عامل.
- [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/): يجعل تغييرات الحالة ونشر الأحداث ذريين.
- [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/): يتيح للمعالجات النجاة من التسليمات المكررة التي ينتجها الوسطاء.
- [نقل الحالة المحمولة بالأحداث](../نقل-الحالة-المحمولة-بالأحداث/): يُثري الأحداث فلا يحتاج المستهلكون الاتصال بالمنتج مجددًا.

## المراجع وقراءات إضافية

- Microsoft، «Choreography pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/choreography>
- Microsoft، «Saga distributed transactions pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Chris Richardson، *Microservices Patterns*، Manning، 2018، الفصل 4، «Managing transactions with sagas». <https://www.manning.com/books/microservices-patterns>
- Chris Richardson، «Pattern: Saga»، microservices.io. <https://microservices.io/patterns/data/saga.html>
- Sam Newman، *Building Microservices: Designing Fine-Grained Systems*، الطبعة الثانية، O'Reilly، 2021، الفصل 6، «Workflow».
- Martin Fowler، «What do you mean by 'Event-Driven'?»، martinfowler.com، 2017. <https://martinfowler.com/articles/201701-event-driven.html>
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns*، Addison-Wesley، 2003. <https://www.enterpriseintegrationpatterns.com/>
- Gregor Hohpe، «Starbucks Does Not Use Two-Phase Commit»، 2004. <https://www.enterpriseintegrationpatterns.com/ramblings/18_starbucks.html>
- Bernd Ruecker، *Practical Process Automation*، O'Reilly، 2021.
- ويكيبيديا، «Service choreography». <https://en.wikipedia.org/wiki/Service_choreography>
