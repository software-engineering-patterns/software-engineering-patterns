---
title: المراسلة
slug: المراسلة
category: enterprise-integration
kind: pattern
summary: ادمج التطبيقات بإرسال رسائل صغيرة مكتفية ذاتيًا عبر قنوات يديرها نظام مراسلة، حتى لا يضطر المرسلون والمستقبِلون أبدًا إلى أن يكونوا متاحين في الوقت نفسه.
aliases:
  - المراسلة
  - البرمجيات الوسيطة الموجهة بالرسائل
  - المراسلة اللاتزامنية
  - Messaging
  - Message-Oriented Middleware
  - Asynchronous Messaging
tags:
  - integration-styles
  - asynchronous
  - eip
  - distributed-systems
related:
  - قناة-الرسائل
  - الرسالة
  - نقطة-نهاية-الرسائل
  - وسيط-الرسائل
  - استدعاء-الإجراء-البعيد
  - نقل-الملفات
  - قاعدة-البيانات-المشتركة
  - المعمارية-الموجهة-بالأحداث
---
# المراسلة

## ملخص

تصل المراسلة بين التطبيقات بجعلها تتبادل حزمًا صغيرة من البيانات، تُسمّى رسائل، عبر قنوات مسماة يوفرها نظام مراسلة. يسلّم المرسل الرسالة إلى نظام المراسلة ويواصل؛ ويخزّنها النظام ويسلّمها إلى المستقبِل متى كان المستقبِل جاهزًا. وهي تجمع فك اقتران نقل الملفات مع سرعة الاستدعاء البعيد، وهي أسلوب التكامل الذي يُبنى عليه بقية فهرس *Enterprise Integration Patterns*.

## أسماء أخرى

[البرمجيات الوسيطة الموجهة بالرسائل](https://en.wikipedia.org/wiki/Message-oriented_middleware) (MOM)، أو المراسلة اللاتزامنية، أو ببساطة «الطوابير». وتُسمّى البنية التحتية كثيرًا وسيط رسائل، أو طابور رسائل، أو منصة بث أحداث، بحسب المنتج.

## الغرض

تمكين التطبيقات من نقل البيانات والطلبات بعضها إلى بعض بتكرار، وفورًا، وبموثوقية، ولا تزامنيًا، باستخدام صيغ متفق عليها، دون اشتراط أن يكون التطبيقان عاملين في الوقت نفسه أو أن يعرف أحدهما مكان الآخر.

## المشكلة

يؤكد متجر إلكتروني الطلبات في خدمة الطلبات، ويحوّل نظام المستودع الطلبات المؤكدة إلى قوائم التقاط. وفي النسخة الأولى كان الدفع يستدعي الواجهة البرمجية للمستودع مباشرة. ونجح ذلك حتى تعطل نظام المستودع لترقية قاعدة بيانات الساعة الثانية صباحًا أثناء تخفيضات خاطفة: أخفق كل دفع حاول إشعار المستودع، ورأى العملاء أخطاء بسبب تعطل في نظام لم يسمعوا به قط. وأضاف الإصلاح إعادات محاولة، جعلت الدفع أبطأ أثناء التعطل ولم تساعد حين تعطل المستودع ساعة.

فكّر الفريق في العودة إلى الملفات الليلية، كما كان يعمل تكامل المستودع القديم. لكن الشحن في اليوم نفسه يحتاج الطلبات على أرضية المستودع خلال دقائق، لا غدًا.

ما يحتاجونه مكان تضع فيه خدمة الطلبات «اشحن الطلب 8812» يحفظه بأمان حتى يجهز المستودع، ويسلّمه حين يعود المستودع، ويفعل ذلك خلال أجزاء من الثانية حين يكون كل شيء سليمًا. ويحتاجون أيضًا أن يستطيع المستودع التباطؤ أثناء التخفيضات دون أن تضطر خدمة الطلبات إلى المعرفة أو الاكتراث.

## السياق والقوى المؤثرة

- **استقلال التوفر.** ينبغي أن يواصل كل تطبيق العمل حين يكون الآخر متعطلًا، أو بطيئًا، أو قيد النشر.
- **التوقيت.** يحتاج العمل أن تتدفق البيانات خلال ثوانٍ، ما يستبعد الملفات الدفعية.
- **الموثوقية.** يجب ألا تضيع البيانات المسلّمة، حتى عبر الانهيارات وإعادات التشغيل.
- **سرعات مختلفة.** قد يندفع المنتجون؛ وقد يعالج المستهلكون بمعدل ثابت. ويجب أن يمتص شيء الفرق.
- **استقلال الموقع.** ينبغي ألا يحتاج المرسلون معرفة أسماء المضيفين، أو أعداد النسخ، أو طوبولوجيا نشر المستقبِلين.
- **اللاتزامن أصعب في التفكير.** لا إجابة فورية، وتكرارات محتملة، وإعادة ترتيب محتملة، وإخفاقات تظهر لاحقًا وفي مكان آخر.
- **بنية تحتية جديدة.** نظام المراسلة شيء آخر للتشغيل، والتأمين، والمراقبة.

## الحل

استخدم نظام مراسلة لنقل البيانات بين التطبيقات [الرسالة](../الرسالة/) مرسلة عبر [قناة الرسائل](../قناة-الرسائل/). يحزم التطبيق المرسل بياناته في رسالة، وحدة مكتفية ذاتيًا بترويسة وجسم، ويكتبها في قناة. ويخزّن نظام المراسلة الرسالة بديمومة ويسلّمها إلى التطبيق المستقبِل، معيدًا المحاولة حتى يقرّ المستقبِل بها. ولا يستدعي أي تطبيق الآخر؛ فكلٌّ يتحدث فقط إلى نظام المراسلة.

يصف Hohpe وWoolf خمس خطوات تمر بها كل رسالة: *ينشئ* المرسل الرسالة، و*يرسلها* إلى قناة، و*يسلّمها* نظام المراسلة إلى آلة المستقبِل، و*يتلقاها* المستقبِل من القناة، وأخيرًا *يعالجها*. وبين «أرسل» و«تلقَّ» تنتمي الرسالة إلى نظام المراسلة، وهذا ما يتيح للطرفين العمل على خطوط زمنية منفصلة. ويُلخَّص هذا كثيرًا بـ«أرسل وانسَ» مقترنًا بـ«خزّن وأعد التوجيه».

المشاركون:

- **نظام المراسلة**: البرمجيات الوسيطة التي تخزّن الرسائل، وتوجّهها، وتسلّمها ([RabbitMQ](https://en.wikipedia.org/wiki/RabbitMQ)، و[Apache Kafka](https://en.wikipedia.org/wiki/Apache_Kafka)، وAmazon SQS، وAzure Service Bus، وIBM MQ، وغيرها كثير).
- **قناة الرسائل**: أنبوب منطقي مسمى يصل المرسلين بالمستقبِلين.
- **الرسالة**: البيانات المنقولة، إضافة إلى ترويسات تصفها.
- **المرسل (المنتج)**: التطبيق الذي ينشئ الرسائل ويرسلها، عبر [نقطة نهاية الرسائل](../نقطة-نهاية-الرسائل/).
- **المستقبِل (المستهلك)**: التطبيق الذي يتلقى الرسائل ويعالجها، عبر نقطة نهاية أيضًا.

المراسلة *أسلوب* تكامل، نظير [نقل الملفات](../نقل-الملفات/)، و[قاعدة البيانات المشتركة](../قاعدة-البيانات-المشتركة/)، و[استدعاء الإجراء البعيد](../استدعاء-الإجراء-البعيد/). وهي متمايزة عن [وسيط الرسائل](../وسيط-الرسائل/)، وهو طوبولوجيا توجيه محددة داخل حل مراسلة، وعن [ناقل الرسائل](../ناقل-الرسائل/)، وهو معمارية لوصل تطبيقات كثيرة عبر قنوات مشتركة ونموذج بيانات مشترك. وهي متمايزة أيضًا عن [المعمارية الموجهة بالأحداث](../المعمارية-الموجهة-بالأحداث/): المراسلة النقل، والأحداث أحد عدة أنواع من الرسائل تستطيع إرسالها عبرها، إلى جانب الأوامر والمستندات.

## البنية

```mermaid
flowchart LR
    subgraph Sender application
        O[Order service] --> SE[Sending endpoint]
    end
    SE -- send --> CH[["Channel: warehouse.ship-order"]]
    subgraph Messaging system
        CH
    end
    CH -- deliver --> RE[Receiving endpoint]
    subgraph Receiver application
        RE --> W[Warehouse service]
    end
    RE -. acknowledge .-> CH
```

تسلّم خدمة الطلبات الرسالة إلى نقطة نهايتها، التي تكتبها في القناة وتعود حالما يخزّنها نظام المراسلة. وتنتظر الرسالة في القناة حتى تتلقاها نقطة نهاية المستودع. ولا تقرّ نقطة النهاية إلا حين يعالجها المستودع، ما يزيلها من القناة. وإن انهار المستودع أولًا، تُسلَّم الرسالة مجددًا. وإعادة التسليم تلك سبب وجوب تحمّل المستقبِلين للتكرارات.

## مثال

ينبغي أن تعتمد شيفرة التطبيق على واجهة مراسلة صغيرة، لا على مكتبة عميل وسيط. تلتقط الواجهة أدناه الأساسيات: الإرسال إلى قناة مسماة، والاستهلاك مع الإقرار بالعودة عاديًا، وإعادة التسليم حين يرمي المعالج استثناءً. ويجعل التطبيق في الذاكرة الدلالات ملموسة ويعمل أيضًا كائنًا مزيّفًا للاختبار؛ وفي الإنتاج يطبّق محوّل الواجهة نفسها فوق RabbitMQ، أو Amazon SQS، أو وسيط آخر.

```typescript
export interface Envelope<T> {
  messageId: string;
  type: string;
  sentAt: string;
  deliveryAttempt: number;
  body: T;
}

export type Handler<T> = (message: Envelope<T>) => Promise<void>;

export interface Messaging {
  send<T>(channel: string, type: string, body: T): Promise<string>;
  consume<T>(channel: string, handler: Handler<T>, options?: { maxAttempts?: number }): () => void;
}

export class InMemoryMessaging implements Messaging {
  private readonly queues = new Map<string, Envelope<unknown>[]>();
  private readonly consumers = new Map<string, { handler: Handler<unknown>; maxAttempts: number }>();
  private readonly draining = new Set<string>();
  readonly deadLetters: Envelope<unknown>[] = [];

  async send<T>(channel: string, type: string, body: T): Promise<string> {
    const message: Envelope<T> = {
      messageId: crypto.randomUUID(),
      type,
      sentAt: new Date().toISOString(),
      deliveryAttempt: 0,
      body: structuredClone(body), // the receiver gets a copy, never the sender's object
    };
    this.queueFor(channel).push(message);
    queueMicrotask(() => void this.drain(channel));
    return message.messageId;
  }

  consume<T>(channel: string, handler: Handler<T>, options: { maxAttempts?: number } = {}): () => void {
    this.consumers.set(channel, { handler: handler as Handler<unknown>, maxAttempts: options.maxAttempts ?? 5 });
    queueMicrotask(() => void this.drain(channel));
    return () => void this.consumers.delete(channel);
  }

  private queueFor(channel: string): Envelope<unknown>[] {
    let queue = this.queues.get(channel);
    if (!queue) this.queues.set(channel, (queue = []));
    return queue;
  }

  private async drain(channel: string): Promise<void> {
    if (this.draining.has(channel)) return;
    this.draining.add(channel);
    try {
      const queue = this.queueFor(channel);
      for (let consumer = this.consumers.get(channel); consumer; consumer = this.consumers.get(channel)) {
        const next = queue.shift();
        if (!next) break;
        const delivery = { ...next, deliveryAttempt: next.deliveryAttempt + 1 };
        try {
          await consumer.handler(delivery); // returning normally acknowledges the message
        } catch (error) {
          console.warn(`delivery ${delivery.deliveryAttempt} of ${delivery.messageId} failed`, error);
          if (delivery.deliveryAttempt >= consumer.maxAttempts) this.deadLetters.push(delivery);
          else queue.push(delivery);
        }
      }
    } finally {
      this.draining.delete(channel);
    }
  }
}
```

ترسل خدمة الطلبات أمرًا وتعود إلى العميل فورًا. ولا تعرف هل المستودع عامل، أو كم نسخة له، أو أين تعيش.

```typescript
interface ShipOrder {
  orderId: string;
  lines: { sku: string; quantity: number }[];
  shipTo: { name: string; line1: string; postalCode: string; country: string };
  serviceLevel: "standard" | "same-day";
}

export class OrderService {
  constructor(private readonly messaging: Messaging) {}

  async confirm(order: ShipOrder): Promise<void> {
    // In production, write the order and this message in one transaction (Transactional Outbox).
    await this.messaging.send<ShipOrder>("warehouse.ship-order", "ShipOrder.v1", order);
  }
}

export function startWarehouse(messaging: Messaging, createPickList: (order: ShipOrder) => Promise<void>) {
  const alreadyPicked = new Set<string>(); // durable storage in production
  return messaging.consume<ShipOrder>("warehouse.ship-order", async (message) => {
    if (alreadyPicked.has(message.body.orderId)) return; // duplicates are normal; ignore them
    await createPickList(message.body);
    alreadyPicked.add(message.body.orderId);
  });
}

// The warehouse is offline when orders arrive. Nothing fails; the messages wait.
const messaging = new InMemoryMessaging();
const orders = new OrderService(messaging);
await orders.confirm({
  orderId: "8812",
  lines: [{ sku: "KETTLE-1", quantity: 2 }],
  shipTo: { name: "R. Alvarez", line1: "12 Elm St", postalCode: "02139", country: "US" },
  serviceLevel: "same-day",
});

// Later, the warehouse comes back and catches up.
startWarehouse(messaging, async (order) => console.info(`pick list created for ${order.orderId}`));
```

الاختبار المهم الأسطر الأخيرة: ينجح المرسل بينما المستقبِل متعطل، ويعالج المستقبِل المتراكم حين يعود. لا إعادات محاولة في الدفع، ولا صفحات أخطاء، ولا معرفة بنشر المستودع في خدمة الطلبات. وتظهر الكلفة في المستهلك، الذي يجب أن يتجاهل التكرارات، وفي قائمة الرسائل الميتة، التي يجب أن يراقبها أحد.

## متى تستخدمه

- حين ينبغي أن تواصل التطبيقات العمل حين يكون شركاء تكاملها متعطلين، أو بطيئين، أو قيد النشر.
- حين لا يحتاج المرسل إجابة فورية، أو يستطيع الحصول عليها لاحقًا عبر رسالة رد.
- حين يجب أن تنتقل البيانات خلال ثوانٍ، أكثر تكرارًا مما يسمح جدول ملفات، وبموثوقية تجعل فقدانها غير مقبول.
- حين يصل الحمل في اندفاعات وينبغي أن يعالج المستقبِل بوتيرته، الفكرة خلف [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/).
- حين يجب أن يصل تغيير واحد إلى عدة تطبيقات، وينبغي ألا يحتاج المرسل معرفة من هي.
- حين تحتاج إضافة مستقبِلين، أو إزالتهم، أو توسيعهم دون تغيير المرسلين.

## متى لا تستخدمه

- حين يحتاج المستدعي حقًا إجابة قبل أن يستطيع المتابعة، والتفاعل قصير. فـ[استدعاء الإجراء البعيد](../استدعاء-الإجراء-البعيد/) المتزامن أبسط.
- حين تنقل مستخرجات كبيرة بالجملة وفق جدول. فـ[نقل الملفات](../نقل-الملفات/) أرخص وأسهل تدقيقًا.
- حين يجب أن ترى عدة تطبيقات قيمة واحدة متسقة بقوة في كل الأوقات. فالمراسلة تعطيك [اتساقًا نهائيًا](https://en.wikipedia.org/wiki/Eventual_consistency).
- حين يكون النظام كله تطبيقًا صغيرًا واحدًا في عملية واحدة. فاستدعاء دالة أو حدث داخل العملية يكفي؛ والوسيط يضيف كلفة تشغيلية بلا مقابل.
- حين لا تملك الفرقة قدرة على تشغيل نظام مراسلة أو دفع ثمنه وبناء تساوي القوى، والمراقبة، ومعالجة الرسائل الميتة التي تتطلبها التدفقات اللاتزامنية.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا يلزم أن يكون المرسل والمستقبِل متاحين في الوقت نفسه | أصعب في الاستدلال: لا إجابة فورية، وتمتد التدفقات عبر الزمن |
| تنجو الرسائل من الانهيارات حالما يقبلها النظام | التكرارات وإعادة الترتيب طبيعية؛ ويجب أن يتكيف المستقبِلون |
| يمتص الاندفاعات ويتيح للمستقبِلين التوسع باستقلال | قطعة بنية تحتية أخرى للتشغيل، والتأمين، والمراقبة |
| لا يعرف المرسلون مواقع المستقبِلين أو أعدادهم | يحتاج التتبع والتصحيح من طرف إلى طرف أدوات إضافية |
| يدعم الاتصال واحد لواحد وواحد لكثير | اتساق نهائي بين التطبيقات |
| تنقل الرسائل الصغيرة البيانات خلال أجزاء من الثانية | تتراكم الرسائل المخفقة بصمت ما لم يراقبها أحد |

التوتر المحوري بين فك الاقتران والفورية. تزيل المراسلة اشتراط أن يكون الطرفان عاملين معًا وتزيل معرفة أحدهما بموقع الآخر، وفي المقابل يتخلى المرسل عن معرفة ما حدث الآن. وأغلب الأنماط الأخرى في الفهرس موجودة لإدارة تلك المقايضة: يعيد [الطلب والرد](../الطلب-والرد/) و[معرّف الارتباط](../معرّف-الارتباط/) الإجابات، ويعالج [التسليم المضمون](../التسليم-المضمون/) و[قناة الرسائل الميتة](../قناة-الرسائل-الميتة/) ما لا يصل، ويعالج [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/) ما يصل مرتين.

## ملاحظات التنفيذ

- **افترض التسليم مرة واحدة على الأقل.** تعيد أغلب الوسطاء التسليم بعد انهيار أو إقرار فائت. اجعل كل معالج [متساوي القوى](https://en.wikipedia.org/wiki/Idempotence)، مفهرسًا بمعرّف عمل أو معرّف الرسالة.
- **أقرّ بعد المعالجة، لا قبلها.** الإقرار عند الاستلام يفقد الرسائل حين ينهار المعالج.
- **أرسل بموثوقية مع قاعدة بياناتك.** الكتابة إلى قاعدة بيانات ثم إلى وسيط قد تترك أحدهما منجزًا والآخر لا. استخدم [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/) حتى تُخزَّن الرسالة في المعاملة نفسها لتغيير الحالة.
- **حدّ إعادات المحاولة.** أعد المحاولة بضع مرات، ثم انقل الرسالة إلى قناة الرسائل الميتة ونبّه. فالرسالة السامة المعادة بلا نهاية تحجب كل ما خلفها.
- **أخفِ الوسيط خلف منفذ.** أبقِ شيفرة عميل الوسيط في المحوّلات، مثل واجهة `Messaging` أعلاه، حتى تبقى شيفرة التطبيق قابلة للاختبار والنقل.
- **أعطِ صيغ الرسائل إصدارات.** ضع نوعًا وإصدارًا في كل رسالة واقبل الإصدارات القديمة أثناء الطرح.
- **تتبّع عبر القفزات.** انشر معرّفات الارتباط والتتبع في الترويسات حتى تستطيع متابعة طلب واحد عبر كل خدمة.
- **قِس المتراكم.** عمق الطابور وعمر أقدم رسالة أنفع إشارات صحة تكامل المراسلة.

## استخدامات معروفة

- اعتمدت أنظمة المصارف والمدفوعات على IBM MQ (سابقًا MQSeries) لعقود لنقل المعاملات بين الحواسيب المركزية والتطبيقات الموزعة.
- وحّد Java Message Service API وAdvanced Message Queuing Protocol (AMQP) المراسلة لـJava ولقابلية التشغيل البيني على مستوى السلك، على التوالي.
- يقدّم مزوّدو السحابة مراسلة مُدارة، مثل Amazon SQS وSNS، وAzure Service Bus، وGoogle Cloud Pub/Sub.
- يُستخدم Apache Kafka على نطاق واسع سجلًا دائمًا قابلًا لإعادة التشغيل للمراسلة بين الخدمات وخطوط البيانات.
- توفر أطر الخدمات المصغرة مثل Spring Cloud Stream، وMassTransit، وNServiceBus تجريدات على مستوى التطبيق فوق هؤلاء الوسطاء.

## أنماط ذات صلة

- [قناة الرسائل](../قناة-الرسائل/): الأنبوب المنطقي الذي تسافر عبره الرسائل.
- [الرسالة](../الرسالة/): وحدة البيانات التي تنقلها المراسلة.
- [نقطة نهاية الرسائل](../نقطة-نهاية-الرسائل/): الشيفرة التي تصل التطبيق بنظام المراسلة.
- [وسيط الرسائل](../وسيط-الرسائل/): محور يوجّه الرسائل بين تطبيقات كثيرة، طريقة لتنظيم حل مراسلة.
- [استدعاء الإجراء البعيد](../استدعاء-الإجراء-البعيد/): البديل المتزامن، الأبسط حين تُطلب إجابة فورية.
- [نقل الملفات](../نقل-الملفات/): البديل الدفعي، بفك اقتران مشابه لكن تأخير أعلى بكثير.
- [قاعدة البيانات المشتركة](../قاعدة-البيانات-المشتركة/): البديل الذي يشارك نسخة واحدة من البيانات بدلًا من نقلها.
- [المعمارية الموجهة بالأحداث](../المعمارية-الموجهة-بالأحداث/): أسلوب معماري يعمل عادةً على المراسلة.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Messaging»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Messaging.html>
- Chris Richardson، «Pattern: Messaging»، microservices.io. <https://microservices.io/patterns/communication-style/messaging.html>
- Gregor Hohpe، «Your Coffee Shop Doesn't Use Two-Phase Commit»، *IEEE Software*، 2005. <https://www.enterpriseintegrationpatterns.com/docs/IEEE_Software_Design_2PC.pdf>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017. يغطي وسطاء الرسائل والمراسلة القائمة على السجلات في الفصل عن معالجة التدفقات. <https://dataintensive.net/>
- Microsoft، «Asynchronous messaging options»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/messaging>
- Martin Fowler، «What do you mean by 'Event-Driven'?»، martinfowler.com، 2017. <https://martinfowler.com/articles/201701-event-driven.html>
- توثيق RabbitMQ، «AMQP 0-9-1 Model Explained». <https://www.rabbitmq.com/tutorials/amqp-concepts>
- ويكيبيديا، «Message-oriented middleware». <https://en.wikipedia.org/wiki/Message-oriented_middleware>
