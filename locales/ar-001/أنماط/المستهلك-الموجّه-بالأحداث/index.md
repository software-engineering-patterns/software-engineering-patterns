---
title: المستهلك الموجّه بالأحداث
slug: المستهلك-الموجّه-بالأحداث
category: enterprise-integration
kind: pattern
summary: مستقبِل يستدعيه نظام المراسلة عبر استدعاء راجع بمجرد وصول رسالة، فلا يضطر التطبيق أبدًا إلى السؤال.
aliases:
  - المستهلك القائم على الأحداث
  - المستقبِل اللاتزامني
  - مستهلك الدفع
  - مستمع الرسائل
  - Event-Driven Consumer
  - Asynchronous Receiver
  - Push Consumer
  - Message Listener
tags:
  - messaging
  - integration
  - eip
  - asynchronous
related:
  - المستهلك-بالاستطلاع
  - نقطة-نهاية-الرسائل
  - المستهلكون-المتنافسون
  - مُرسِل-الرسائل
  - مُنشِّط-الخدمة
  - المراقب
  - الضغط-العكسي
  - المستقبِل-متساوي-القوى
---
# المستهلك الموجّه بالأحداث

## ملخص

يسجّل المستهلك القائم على الأحداث استدعاءً راجعًا لدى نظام المراسلة ثم لا يفعل شيئًا حتى تصل رسالة. ويستدعي عميل المراسلة المعالج بكل رسالة حين تُسلَّم، فيتفاعل التطبيق فورًا دون تشغيل حلقة استلام خاصة به. وهو النظير القائم على الدفع لـ[المستهلك بالاستطلاع](../المستهلك-بالاستطلاع/)، والأسلوب الافتراضي لأغلب الواجهات البرمجية لمستمعي الرسائل.

## أسماء أخرى

المستقبِل اللاتزامني (Asynchronous Receiver)، ومستهلك الدفع (Push Consumer). وتسمي Jakarta Messaging (سابقًا JMS) الاستدعاء الراجع `MessageListener`؛ ويسمي Spring المكوّن المستضيف حاوية مستمعي الرسائل.

## الغرض

معالجة الرسائل بمجرد توفرها، بترك نظام المراسلة يسلّم كل رسالة إلى شيفرة التطبيق عبر استدعاء راجع، بدلًا من أن يطلب التطبيق واحدة مرارًا.

## المشكلة

تنشر منصة مدفوعات رسالة «تم تحصيل الدفعة» كلما نجح خصم بطاقة. ويجب أن تعلّم خدمة الطلبات الطلب مدفوعًا وتحرره إلى المستودع خلال ثوانٍ، لأن العملاء يراقبون صفحة الطلب والمستودع يلتقط في وقت شبه حقيقي.

كان التنفيذ الأول حلقة تستدعي `receive()` بمهلة ثانية واحدة. نجح، لكن كل نسخة احتجزت خيطًا محجوبًا في ذلك الاستدعاء طوال اليوم، أغلب الوقت على طابور فارغ. وحين أضاف الفريق طابورًا ثانيًا للمبالغ المستردة وثالثًا لاعتراضات الدفع، صار لديهم ثلاث حلقات لكل نسخة، وثلاث مجموعات من منطق المهلة والإيقاف، ولا يزال تأخير إضافي يصل إلى ثانية كلما وصلت رسالة بعد استسلام استطلاع مباشرة. والشيفرة المهمة فعلًا، «علّم الطلب مدفوعًا»، كانت مدفونة داخل سباكة لا علاقة لها بالطلبات.

ما أراده الفريق أن يقول «حين تصل رسالة تحصيل دفعة، استدعِ هذه الدالة» ويترك عميل المراسلة يهتم بالاتصالات، والخيوط، والانتظار.

## السياق والقوى المؤثرة

- **التأخير.** ينبغي معالجة الرسائل لحظة وصولها، بلا فترة استطلاع في الطريق.
- **كلفة الخمول.** أغلب الوقت لا يوجد ما يُفعل؛ وينبغي ألا يحرق المستهلك خيطًا أو طلب شبكة منتظرًا.
- **فصل الاهتمامات.** ينبغي ألا تحتوي معالجات العمل حلقات استلام، ومهلًا، ومنطق إعادة اتصال.
- **التحكم في التدفق.** يستطيع النظام القائم على الدفع التسليم أسرع مما يستطيع المعالج المعالجة، فيجب أن يحد شيء ما مقدار ما هو قيد المعالجة.
- **التزامن.** قد تصل الاستدعاءات الراجعة على خيوط (أو أدوار حلقة أحداث) لم ينشئها التطبيق، ما يؤثر في الترتيب والحالة المشتركة.
- **معالجة الأخطاء.** حين يستدعيك نظام المراسلة، يحتاج أيضًا أن يعرف هل نجحت، حتى يمكن إعادة محاولة الإخفاقات أو إرسالها إلى الرسائل الميتة.

## الحل

أعطِ عميل المراسلة معالجًا ودعه يستدعيك. يشترك التطبيق في قناة باستدعاء راجع ويعود. وتسلّم مكتبة العميل (أو الوسيط، عبر العميل) كل رسالة باستدعاء الاستدعاء الراجع. وحين يكتمل المعالج، يُقرّ بالرسالة؛ وحين يخفق، يرفضها حتى يستطيع الوسيط إعادة تسليمها أو توجيهها إلى [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/).

يصفه Hohpe وWoolf مستهلكًا «تُسلَّم إليه الرسائل تلقائيًا حين تُسلَّم على القناة». ويلاحظان أيضًا أن كيفية حصول نظام المراسلة على الرسالة تفصيل تنفيذ. وهذا مهم عمليًا: كثير من المستمعين «القائمين على الأحداث» حلقة استطلاع يملكها إطار العمل تستدعي استدعاءك الراجع، وهي لا تزال هذا النمط من وجهة نظر التطبيق. والخاصية المميزة عكس التحكم، أي [الاستدعاء الراجع](https://en.wikipedia.org/wiki/Callback_(computer_programming))، لا بروتوكول السلك.

المشاركون:

- **القناة**: طابور أو اشتراك يحتفظ بالرسائل حتى تُسلَّم.
- **عميل المراسلة أو حاوية المستمعين**: يحافظ على الاتصال، ويتلقى التسليمات، ويجدول الاستدعاءات الراجعة، ويفرض حدًا على الرسائل غير المُقرّة (يُسمى كثيرًا الجلب المسبق prefetch).
- **المعالج**: الاستدعاء الراجع للتطبيق، ومثاليًا محوّل رقيق يحوّل الرسالة إلى استدعاء على خدمة نطاق، وهو نمط [مُنشِّط الخدمة](../مُنشِّط-الخدمة/).
- **الإقرار**: إشارة المعالج عائدةً إلى الوسيط بأن الرسالة عولجت، أو رُفضت، أو ينبغي إعادة محاولتها.

## البنية

```mermaid
sequenceDiagram
    participant B as Broker
    participant C as Messaging client
    participant H as Handler
    participant S as Order service
    H->>C: subscribe(queue, handler, prefetch 20)
    Note over C,H: application code is idle
    B->>C: deliver(message)
    C->>H: handler(message)
    H->>S: markPaid(orderId)
    S-->>H: ok
    H->>C: ack(message)
    C->>B: ack
```

يشترك التطبيق مرة واحدة ثم يخمل. وحين يسلّم الوسيط رسالة، يستدعي العميل المعالج، الذي يستدعي منطق النطاق ويُقرّ. ويخبر حد الجلب المسبق الوسيط بكم رسالة غير مُقرّة يجوز له دفعها إلى هذا المستهلك في آن؛ وحين يكون ذلك العدد قيد المعالجة، ينتظر الوسيط الإقرارات قبل إرسال المزيد.

## مثال

يستخدم مستهلك خدمة الطلبات هذا RabbitMQ عبر مكتبة `amqplib` لـNode.js. والمعالج محوّل رقيق حول خدمة نطاق، ويحد الجلب المسبق العمل قيد المعالجة، ويوقف الإيقاف التسليمات الجديدة قبل التصريف.

```typescript
import amqp from "amqplib";
import type { Channel, ConsumeMessage } from "amqplib";

interface PaymentCaptured {
  paymentId: string;
  orderId: string;
  amountCents: number;
  currency: string;
  capturedAt: string;
}

interface OrderService {
  markPaid(orderId: string, paymentId: string, amountCents: number): Promise<void>;
}

class InvalidMessageError extends Error {}

function parsePaymentCaptured(msg: ConsumeMessage): PaymentCaptured {
  const body = JSON.parse(msg.content.toString("utf8")) as Partial<PaymentCaptured>;
  if (!body.paymentId || !body.orderId || typeof body.amountCents !== "number") {
    throw new InvalidMessageError("payment-captured message is missing fields");
  }
  return body as PaymentCaptured;
}

export class PaymentCapturedConsumer {
  private consumerTag?: string;
  private inFlight = 0;
  private drained?: () => void;

  constructor(
    private readonly channel: Channel,
    private readonly queue: string,
    private readonly orders: OrderService,
  ) {}

  async start(prefetch = 20): Promise<void> {
    await this.channel.assertQueue(this.queue, {
      durable: true,
      deadLetterExchange: "payments.dlx",
    });
    await this.channel.prefetch(prefetch);
    const { consumerTag } = await this.channel.consume(
      this.queue,
      (msg) => {
        if (msg === null) return; // the broker canceled this consumer
        void this.onMessage(msg);
      },
      { noAck: false },
    );
    this.consumerTag = consumerTag;
  }

  private async onMessage(msg: ConsumeMessage): Promise<void> {
    this.inFlight++;
    try {
      const event = parsePaymentCaptured(msg);
      await this.orders.markPaid(event.orderId, event.paymentId, event.amountCents);
      this.channel.ack(msg);
    } catch (error) {
      // Bad data goes straight to the dead-letter exchange; other failures get one more try.
      const retry = !(error instanceof InvalidMessageError) && !msg.fields.redelivered;
      console.error("payment-captured failed", { retry, error });
      this.channel.nack(msg, false, retry);
    } finally {
      this.inFlight--;
      if (this.inFlight === 0) this.drained?.();
    }
  }

  async stop(): Promise<void> {
    if (this.consumerTag) await this.channel.cancel(this.consumerTag);
    if (this.inFlight > 0) await new Promise<void>((resolve) => (this.drained = resolve));
  }
}

// Usage
const connection = await amqp.connect(process.env.AMQP_URL ?? "amqp://localhost");
const channel = await connection.createChannel();

const orders: OrderService = {
  async markPaid(orderId, paymentId, amountCents) {
    // Update the order row only if it is not already paid, so redeliveries are harmless.
    console.log(`order ${orderId} paid by ${paymentId}: ${amountCents}`);
  },
};

const consumer = new PaymentCapturedConsumer(channel, "orders.payment-captured", orders);
await consumer.start();

process.once("SIGTERM", async () => {
  await consumer.stop();
  await channel.close();
  await connection.close();
});
```

لاحظ ما لا يحتويه التطبيق: لا حلقة، ولا مهلة استلام، ولا نوم. يعمل المعالج فقط حين يوجد عمل. واستدعاء `prefetch(20)` السطر الحاسم. فبدونه، يدفع RabbitMQ قدر ما يحمل الطابور من رسائل، وقد تغمر دفقة العملية. ومعه، لا يكون قيد المعالجة أكثر من 20 رسالة غير مُقرّة لكل قناة، ما يعطي مستهلك الدفع [الضغط العكسي](../الضغط-العكسي/) نفسه الذي يحصل عليه المستهلك بالاستطلاع مجانًا. ويلغي الإيقاف الاشتراك أولًا، فيتوقف الوسيط عن التسليم، ثم ينتظر المعالجات قيد التنفيذ حتى تنتهي وتُقرّ.

## متى تستخدمه

- حين ينبغي معالجة الرسائل بأدنى تأخير، والوقت بين الوصول والمعالجة يهم المستخدمين.
- حين تكون الحركة غير منتظمة ولا تريد إنفاق خيوط أو طلبات في انتظار طوابير فارغة.
- حين تريد ألا تحتوي المعالجات إلا منطق العمل، تاركًا إدارة الاتصالات والخيوط لمكتبة عميل أو حاوية.
- حين تستهلك عملية واحدة من عدة قنوات؛ فتسجيل عدة استدعاءات راجعة أبسط من تشغيل عدة حلقات استلام.
- حين تكون بيئة التشغيل قائمة على الأحداث مسبقًا، مثل Node.js بـ[حلقة الأحداث](https://en.wikipedia.org/wiki/Event_loop) لديها، حيث ستكون استدعاءات الاستلام الحاجبة غير طبيعية.

## متى لا تستخدمه

- حين يجب أن يقرر المستهلك متى يعمل، مثل دفعة ليلية، أو مطابقة مجدولة، أو مهمة تفرغ طابورًا وتخرج. فاستخدم [المستهلك بالاستطلاع](../المستهلك-بالاستطلاع/).
- حين لا تعطيك مكتبة العميل طريقة لحد التسليمات غير المُقرّة، ولا يستطيع المعالج مواكبة الدفقات. فبلا حدود جلب مسبق، يتحول التسليم بالدفع إلى استنزاف الذاكرة.
- حين تحتاج تجميع رسائل كثيرة في عملية واحدة. فالمستهلكون بالاستطلاع يجمّعون طبيعيًا؛ والقائمون على الأحداث يحتاجون طبقة تخزين مؤقت إضافية.
- حين يُطلب ترتيب معالجة صارم والعميل يرسل الاستدعاءات الراجعة بتزامن. فإما أن تفرض تسليمًا واحدًا في كل مرة أو تستخدم آلية مرتبة مثل جلسات الرسائل أو الأقسام.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| أدنى تأخير من الوصول إلى المعالجة | تدفق التحكم معكوس؛ والعميل يقرر متى تعمل شيفرتك |
| لا خيوط خاملة ولا استطلاعات فارغة في شيفرة التطبيق | يحتاج تحكمًا صريحًا في التدفق (الجلب المسبق، وحدود التزامن) لتجنب الحمل الزائد |
| تبقى معالجات العمل صغيرة وخالية من السباكة | تعقّد خيوط الاستدعاءات الراجعة أو المعالجات المتزامنة الترتيب والحالة المشتركة |
| يمكن استهلاك قنوات كثيرة بشيفرة قليلة | من السهل ابتلاع الأخطاء في الاستدعاءات الراجعة؛ وقد تُضيّع الرفضات غير المعالجة الإقرارات |
| يناسب بيئات حلقة الأحداث وحاويات المستمعين | أصعب في الإيقاف المؤقت أو التجميع من حلقة تملكها |

التوتر المحوري بين الاستجابة والتحكم. التسليم بالدفع سريع ويُبقي شيفرة التطبيق نظيفة، لكنه يسلّم توقيت شيفرتك إلى غيرك. وتستعيد التحكم عبر التهيئة: يقرر حد الجلب المسبق أو التزامن كم عملًا يمكن أن يكون قيد المعالجة، ويقرر نمط الإقرار متى تُعد الرسالة منجزة، ويقرر الإيقاف بالإلغاء ثم التصريف كيف تتوقف. أصب في هذه الثلاثة ويصبح المستهلك القائم على الأحداث أسهل نوع للتعايش معه؛ واتركها على قيمها الافتراضية ويصبح أسهل نوع لإغراقه.

## ملاحظات التنفيذ

- **اضبط حد جلب مسبق أو تزامن.** في RabbitMQ استخدم `basic.qos` (الجلب المسبق)؛ وفي Azure Service Bus اضبط `maxConcurrentCalls`؛ وفي Spring اضبط تزامن حاوية المستمعين. والدفع غير المحدود أشيع إخفاق لهذا النمط.
- **استخدم الإقرار اليدوي.** الإقرار التلقائي عند التسليم يعني أن انهيارًا في منتصف المعالج يُضيّع الرسالة. أقرّ بعد تثبيت العمل، واجعل المعالج [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/) لأن إعادات التسليم ستحدث.
- **لا تدع معالجًا يخفق بصمت أبدًا.** في Node.js، الاستدعاء الراجع اللاتزامني الذي يرمي ينتج رفضًا غير معالج ولا تُقرّ الرسالة أو تُرفض أبدًا. التقط كل خطأ داخل المعالج وقرّر صراحة.
- **ميّز الرسائل السامة عن الإخفاقات العابرة.** ينبغي أن تذهب البيانات المشوهة إلى وجهة الرسائل الميتة فورًا؛ ومهلة قاعدة بيانات تستحق إعادة محاولة، مثاليًا بتأخير.
- **راقب عمر المستهلك.** تستطيع الوسطاء إلغاء المستهلكين (حذف طابور، أو تحويل احتياطي لعقدة). عالج إشعار الإلغاء وأعد الاتصال، أو دع العملية تخرج ويُعاد تشغيلها.
- **أبقِ المعالجات رقيقة.** حوّل الرسالة، واستدعِ خدمة نطاق، وأقرّ. فهذا يُبقي منطق النطاق قابلًا للاختبار بلا وسيط.
- **اختبر بلا وسيط.** استدعِ المعالج مباشرة برسالة مزيفة وقناة مزيفة، وأكّد استدعاءات `ack` و`nack`.

## استخدامات معروفة

- واجهة `MessageListener` في Jakarta Messaging وحبوب Jakarta EE المقادة بالرسائل الشكل الكلاسيكي للنمط.
- يتلقى مستهلكو RabbitMQ المسجلون بـ`basic.consume` تسليمات مدفوعة؛ ويوصي توثيق RabbitMQ بهذا على الاستطلاع بـ`basic.get`.
- تخفي توصيفات `@JmsListener`، و`@RabbitListener`، و`@KafkaListener` في Spring حلقة الاستلام داخل حاوية مستمعين وتستدعي طريقتك لكل رسالة. ويكشف Spring Integration الفكرة نفسها نقطة نهاية `EventDrivenConsumer`.
- توفر حزم تطوير Azure Service Bus معالِجًا يستدعي معالج رسائل بتزامن قابل للتهيئة.
- يدعم Google Cloud Pub/Sub اشتراكات الدفع، حيث تستدعي الخدمة نقطة نهاية HTTPS لكل رسالة.

## أنماط ذات صلة

- [المستهلك بالاستطلاع](../المستهلك-بالاستطلاع/): البديل القائم على السحب، حيث يقرر التطبيق متى يستلم.
- [نقطة نهاية الرسائل](../نقطة-نهاية-الرسائل/): الاتصال العام بين التطبيق والقناة؛ وهذا أسلوب واحد لنقطة النهاية.
- [مُنشِّط الخدمة](../مُنشِّط-الخدمة/): المعالج الذي يحوّل رسالة إلى استدعاء على خدمة عادية.
- [المستهلكون المتنافسون](../المستهلكون-المتنافسون/): عدة مستهلكين قائمين على الأحداث على طابور واحد يتشاركون الحمل.
- [مُرسِل الرسائل](../مُرسِل-الرسائل/): مستهلك واحد يسلّم كل رسالة إلى مجمع من المؤدين، كثيرًا خلف استدعاء راجع قائم على الأحداث.
- [المراقب](../المراقب/): النمط الكائني داخل العملية الذي يقوم عليه تسجيل الاستدعاءات الراجعة.
- [الضغط العكسي](../الضغط-العكسي/): ما توفره حدود الجلب المسبق لمستهلك الدفع.
- [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/): يجعل إعادات التسليم آمنة.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. الفصل 10، «Messaging Endpoints».
- Gregor Hohpe وBobby Woolf، «Event-Driven Consumer»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/EventDrivenConsumer.html>
- توثيق RabbitMQ، «Consumers». <https://www.rabbitmq.com/docs/consumers>
- توثيق RabbitMQ، «Consumer Prefetch». <https://www.rabbitmq.com/docs/consumer-prefetch>
- توثيق RabbitMQ، «Consumer Acknowledgements and Publisher Confirms». <https://www.rabbitmq.com/docs/confirms>
- توثيق مرجع Spring Integration، «Message Endpoints». <https://docs.spring.io/spring-integration/reference/endpoint.html>
- Jakarta EE، مواصفة «Jakarta Messaging». <https://jakarta.ee/specifications/messaging/>
- Google Cloud، «Subscription overview»، توثيق Pub/Sub. <https://cloud.google.com/pubsub/docs/subscription-overview>
- ويكيبيديا، «Event-driven programming». <https://en.wikipedia.org/wiki/Event-driven_programming>
