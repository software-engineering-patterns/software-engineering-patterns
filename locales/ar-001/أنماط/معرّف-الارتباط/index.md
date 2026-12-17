---
title: معرّف الارتباط
slug: معرّف-الارتباط
category: enterprise-integration
kind: pattern
summary: تحمل كل رسالة رد أو متابعة معرّفًا يربطها بالطلب أو المحادثة التي تنتمي إليها، فيستطيع المستقبِل مطابقتهما.
aliases:
  - معرّف الارتباط
  - Correlation Identifier
  - Correlation ID
tags:
  - messaging
  - integration
  - request-reply
  - observability
related:
  - الطلب-والرد
  - عنوان-الرد
  - المُجمِّع
  - مدير-العمليات
  - الملحمة
  - تسلسل-الرسائل
  - مفتاح-عدم-التكرار
  - التتبع-الموزع
---
# معرّف الارتباط

## ملخص

معرّف الارتباط قيمة محمولة في ترويسة رسالة تقول إلى أي رسالة سابقة، أو إلى أي محادثة أكبر، تنتمي هذه الرسالة. وفي شكله الكلاسيكي، يعطي الطالب كل طلب معرّفًا فريدًا وينسخه المجيب إلى الرد، فيستطيع الطالب معرفة أي رد يجيب عن أي طلب. وتتوسع الفكرة نفسها لربط كل رسالة في معاملة عمل معًا، ما يجعل التدفقات اللاتزامنية الطويلة ممكنة المعالجة والتصحيح.

## أسماء أخرى

معرّف الارتباط (Correlation ID). وتسمّيه الواجهات البرمجية للمراسلة مباشرة: `JMSCorrelationID` في Jakarta Messaging، و`correlation-id` في بروتوكول Advanced Message Queuing Protocol (AMQP)، و`CorrelationId` في Azure Service Bus.

## الغرض

تمكين طالب أرسل طلبات كثيرة من مطابقة كل رد بالطلب الذي يجيب عنه، وعمومًا تمكين أي مستقبِل من ربط رسالة بالمحادثة التي هي جزء منها.

## المشكلة

ترسل خدمة الدفع لديك طلبات عروض أسعار إلى خدمة تسعير عبر وسيط رسائل، متبعة [الطلب والرد](../الطلب-والرد/). ولدى نسخة دفع واحدة 300 طلب عرض سعر قيد التنفيذ في الذروة، لـ300 متسوق مختلف. وتصل الردود على طابور رد النسخة بأي ترتيب ينهيها به التسعير، وهو ليس ترتيب إرسالها: سلة بأربعين عنصرًا تستغرق أطول من سلة بعنصر واحد. وتنتهي مهلة بعض الطلبات وتظهر ردودها متأخرة. وبعض الردود مكررة، لأن الوسيط أعاد تسليم طلب بعد أن انهارت نسخة تسعير في المنتصف.

يقول كل رد «الإجمالي: 258.00». لأي متسوق هذا؟ بلا شيء في الرد يشير عائدًا إلى الطلب، لا تستطيع نسخة الدفع المعرفة.

وتنمو المشكلة أبعد من الردود. يمر طلب بالدفع، والسداد، والمخزون، والشحن، اثنتي عشرة رسالة عبر عدة دقائق. وحين يتصل عميل ليقول إن الطلب عالق، يبحث الدعم في سجلات خمس خدمات. وبلا معرّف مشترك على كل رسالة في ذلك التدفق، لا طريقة لجمع القصة معًا.

## السياق والقوى المؤثرة

- **تصل الردود خارج الترتيب.** يعمل المجيبون بالتوازي وبسرعات مختلفة، فترتيب الوصول لا يقول شيئًا.
- **تتشارك محادثات كثيرة قناة واحدة.** يحمل طابور رد أو تدفق أحداث رسائل لطلبات كثيرة في آن.
- **يجب أن ينظّف الطالبون.** يجب التعرف على رد لطلب انتهت مهلته مسبقًا وإسقاطه، لا الخلط بينه وبين إجابة طلب آخر.
- **تمتد المحادثات عبر قفزات كثيرة.** قد تتضمن معاملة عمل واحدة رسائل وخدمات كثيرة، يحتاج كلٌّ منها معرفة أي معاملة يخدم.
- **يجب أن تكون المعرّفات فريدة بما يكفي.** طلبان بالمعرّف نفسه يجعلان متسوقًا يرى عرض سعر آخر.
- **تصحيح التدفقات اللاتزامنية صعب.** بلا مكدس استدعاءات يُتبع، المعرّفات في الرسائل الخيط الوحيد الذي يُسحب.

## الحل

أعطِ كل طلب معرّفًا فريدًا. وينسخ المجيب ذلك المعرّف إلى ترويسة معرّف ارتباط على الرد. وحين يصل رد، يبحث الطالب عن الطلب المعلق بمعرّف الارتباط ويكمله.

يصف Hohpe وWoolf خيارين شائعين للقيمة. يستطيع المجيب نسخ معرّف رسالة الطلب نفسه إلى معرّف ارتباط الرد، أو يستطيع الطالب ضبط معرّف ارتباط صريح على الطلب، ينسخه المجيب عبره. وقد تكون القيمة أيضًا مفتاح عمل، مثل رقم طلب، حين يعرّف ذلك المحادثة طبيعيًا. ويصف كتاب *Microservices Patterns* لـChris Richardson الآلية نفسها للطلب والاستجابة اللاتزامنيين بين الخدمات المصغرة: تحمل رسالة الأمر معرّف رسالة وقناة رد، ويحمل معرّف ارتباط الرد معرّف رسالة الطلب.

أبعد من الردود البسيطة، يستطيع معرّف الارتباط أن ينسلك عبر محادثة كاملة. تنسخ كل رسالة تُنتج أثناء معالجة رسالة معرّف الارتباط الوارد، فتتشاركه كل الرسائل في معاملة العمل. وتضيف فرق كثيرة معرّف سببية أيضًا: معرّف رسالة الرسالة التي سببت هذه مباشرة. ويعطيانك معًا المجموعة (كل شيء للطلب 1042) والسلسلة (حُجزت هذه الشحنة بسبب تلك الدفعة).

المشاركون:

- **الطالب أو البادئ**: يعيّن المعرّف ويتذكر الطلبات أو المحادثات المعلقة تحته.
- **الرسالة**: تحمل معرّف رسالتها الفريد، وحين تتعلق برسالة سابقة، معرّف ارتباط.
- **المجيب أو المعالج**: ينسخ المعرّف إلى الرد أو إلى أي رسائل يرسلها نتيجة لذلك.
- **المُربِط**: الشيفرة التي تبحث عن الحالة بمعرّف الارتباط: خريطة طلبات معلقة، أو [المُجمِّع](../المُجمِّع/)، أو [مدير العمليات](../مدير-العمليات/)، أو نسخة [الملحمة](../الملحمة/).

أبقِ الجيران منفصلين. معرّف الرسالة فريد لرسالة واحدة؛ ومعرّف الارتباط يربط الرسائل. و[مفتاح عدم التكرار](../مفتاح-عدم-التكرار/) يعرّف عملية منطقية واحدة حتى يمكن كشف التكرارات، لا محادثة. و[تسلسل الرسائل](../تسلسل-الرسائل/) يستخدم معرّفًا إضافة إلى موضع لإعادة تجميع أجزاء رسالة كبيرة واحدة. ومعرّف التتبع في [التتبع الموزع](../التتبع-الموزع/) يربط الامتدادات التقنية للمراقبة؛ أما معرّف الارتباط فجزء من عقد رسائل التطبيق نفسه ويقود السلوك.

## البنية

```mermaid
sequenceDiagram
    participant C as Checkout
    participant P as Pricing
    C->>P: request A (messageId=a1)
    C->>P: request B (messageId=b2)
    P-->>C: reply (correlationId=b2)
    Note over C: pending[b2] resolved for shopper B
    P-->>C: reply (correlationId=a1)
    Note over C: pending[a1] resolved for shopper A
    P-->>C: duplicate reply (correlationId=a1)
    Note over C: no pending[a1]: drop and count
```

يرسل الدفع طلبين ويسجّل كلًّا تحت معرّف رسالته. ويرد التسعير على B أولًا، ناسخًا `b2` إلى معرّف الارتباط، فيكمل الدفع طلب المتسوق الصحيح. ثم يصل الرد على A ويكمل A. ولا يجد رد مكرر لـA شيئًا معلقًا، فيسقطه الدفع بدلًا من تطبيقه خطأً.

## مثال

نادرًا ما تحتاج شيفرة جانب المجيب أكثر من قاعدة واحدة: انسخ المعرّف. يبني هذا المساعد الترويسات الصادرة من الرسالة قيد المعالجة، حتى ينشر كل معالج الارتباط باتساق.

```typescript
export interface MessageHeaders {
  messageId: string;      // unique to this message
  correlationId: string;  // shared by the whole conversation
  causationId?: string;   // the message that caused this one
  messageType: string;
  replyTo?: string;
}

export interface Message<T = unknown> {
  headers: MessageHeaders;
  body: T;
}

export interface Broker {
  send(channel: string, message: Message): Promise<void>;
  consume(channel: string, handler: (message: Message) => Promise<void>): void;
}

// Start a new conversation, for example when an HTTP request creates an order.
export function newConversation(messageType: string, correlationId?: string): MessageHeaders {
  const messageId = crypto.randomUUID();
  return { messageId, correlationId: correlationId ?? messageId, messageType };
}

// Continue a conversation: same correlation, new message, causation points at the parent.
export function followUp(parent: MessageHeaders, messageType: string): MessageHeaders {
  return {
    messageId: crypto.randomUUID(),
    correlationId: parent.correlationId,
    causationId: parent.messageId,
    messageType,
  };
}

// Reply to a request: correlate on the request's message id.
export function replyTo(request: MessageHeaders, messageType: string): MessageHeaders {
  return {
    messageId: crypto.randomUUID(),
    correlationId: request.messageId,
    causationId: request.messageId,
    messageType,
  };
}
```

يواصل معالج الدفع محادثة الطلب. يسجّل معرّف الارتباط مع كل سطر ويمرره إلى الرسالة التالية.

```typescript
interface PaymentRequested { orderId: string; amountCents: number; currency: string }
interface PaymentCaptured { orderId: string; paymentId: string; amountCents: number }

interface Logger {
  info(message: string, fields: Record<string, unknown>): void;
}

declare const broker: Broker;
declare const log: Logger;
declare function capture(orderId: string, amountCents: number, currency: string): Promise<string>;

broker.consume("payments.commands", async (message) => {
  const fields = {
    correlationId: message.headers.correlationId,
    causationId: message.headers.causationId,
    messageId: message.headers.messageId,
  };
  const request = message.body as PaymentRequested;
  log.info("capturing payment", { ...fields, orderId: request.orderId });

  const paymentId = await capture(request.orderId, request.amountCents, request.currency);

  const captured: Message<PaymentCaptured> = {
    headers: followUp(message.headers, "payments.PaymentCaptured.v1"),
    body: { orderId: request.orderId, paymentId, amountCents: request.amountCents },
  };
  await broker.send("payments.events", captured);
  log.info("payment captured", { ...fields, paymentId });
});
```

يربط منسّق على مفتاح عمل. هنا رقم الطلب معرّف الارتباط، فيمكن توجيه كل رسالة واردة إلى نسخة الملحمة الصحيحة بلا أي جدول بحث.

```typescript
type OrderSagaState = "awaiting-payment" | "awaiting-stock" | "completed" | "canceled";

interface SagaStore {
  load(correlationId: string): Promise<{ state: OrderSagaState } | undefined>;
  save(correlationId: string, state: OrderSagaState): Promise<void>;
}

declare const sagas: SagaStore;

// Placing an order starts a conversation whose correlation id is the order number.
const start: Message<PaymentRequested> = {
  headers: newConversation("payments.RequestPayment.v1", "ord-1042"),
  body: { orderId: "ord-1042", amountCents: 25_800, currency: "USD" },
};
await sagas.save("ord-1042", "awaiting-payment");
await broker.send("payments.commands", start);

broker.consume("orders.saga-inbox", async (message) => {
  const saga = await sagas.load(message.headers.correlationId);
  if (!saga) {
    log.info("no saga for message; dropping", { correlationId: message.headers.correlationId });
    return;
  }
  if (message.headers.messageType === "payments.PaymentCaptured.v1" && saga.state === "awaiting-payment") {
    await sagas.save(message.headers.correlationId, "awaiting-stock");
    await broker.send("inventory.commands", {
      headers: followUp(message.headers, "inventory.ReserveStock.v1"),
      body: { orderId: message.headers.correlationId },
    });
  }
});
```

يعيد البحث في السجلات عن `ord-1042` الآن كل خطوة لذلك الطلب عبر الخدمات، وتعيد معرّفات السببية بناء السلسلة الدقيقة. وخريطة الطلبات المعلقة في مثال [الطلب والرد](../الطلب-والرد/) المُربِط الشائع الآخر: تتبع قاعدة الرد، حيث معرّف الارتباط معرّف رسالة الطلب.

## متى تستخدمه

- حين يكون لدى طالب أكثر من طلب قيد التنفيذ على قناة رد مشتركة، وهذا دائمًا تقريبًا.
- حين قد تصل الردود خارج الترتيب، أو متأخرة، أو أكثر من مرة.
- حين يجب أن يوجّه [مدير العمليات](../مدير-العمليات/)، أو [الملحمة](../الملحمة/)، أو [المُجمِّع](../المُجمِّع/) الرسائل الواردة إلى النسخة أو المجموعة الصحيحة.
- حين تحتاج تتبع معاملة عمل عبر خدمات ورسائل كثيرة للدعم، أو التدقيق، أو التصحيح.
- حين ينبغي تجميع ردود دفعة من الطلبات لتقرير أو ملخص، كما حين توسم مهمة ليلية كل طلب بمعرّف تشغيلها.

## متى لا تستخدمه

- حين يربط استدعاء متزامن الاستجابة بالطلب مسبقًا عبر الاتصال، كما مع استجابة HTTP. فإضافة ترويسة ارتباط للمطابقة لا تضيف شيئًا (وإن كانت واحدة للتتبع قد تساعد مع ذلك).
- حين تحتاج إزالة تكرار إعادات المحاولة للعملية نفسها. فذلك [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/): مفتاح واحد لكل عملية منطقية، لا لكل محادثة.
- حين تحتاج إعادة تجميع أجزاء رسالة واحدة مقسمة بالترتيب. فاستخدم [تسلسل الرسائل](../تسلسل-الرسائل/)، الذي يضيف موضعًا وحجمًا إلى المعرّف.
- حين يكون الهدف الوحيد تحليل التأخير التقني عبر الخدمات. فسياق التتبع القياسي (مثل ترويسة W3C `traceparent`) وأدوات [التتبع الموزع](../التتبع-الموزع/) تفعل ذلك أفضل من ترويسة محلية الصنع.
- مع الأحداث أحادية الاتجاه التي لا محادثة تنتمي إليها. فمعرّف ارتباط على حدث معزول غير ضار لكنه بلا معنى.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يطابق الطالبون الردود بغض النظر عن الترتيب، أو التأخير، أو التكرار | يجب أن ينشر كل معالج المعرّف؛ ومعالج واحد ناسٍ يكسر السلسلة |
| يتيح للمجمّعات، والملاحم، ومديري العمليات إيجاد حالتهم | قد تتصادم معرّفات مفاتيح العمل عبر محادثات عن الكيان نفسه |
| يجعل التدفقات اللاتزامنية قابلة للبحث في السجلات | المعرّفات العشوائية لا تحمل معنى، فتحتاج التسجيل لتكون مفيدة |
| رخيص: ترويسة واحدة، يدعمها أغلب الوسطاء أصليًا | يتداخل مع التتبع ومفاتيح عدم التكرار، ما يربك الفرق |
| يتيح أن يختلف معالج الرد عن الطالب | تسرّب خرائط الطلبات المعلقة غير المحدودة الذاكرة إن غابت المهل |

التوتر المحوري بين معنى ضيق ومعنى واسع. بضيق، يطابق معرّف الارتباط ردًا واحدًا بطلب واحد، وهذا دقيق وسهل. وباتساع، يوسم محادثة كاملة، وهذا مفيد هائلًا للتنسيق والتصحيح، لكن فقط إن نسخه كل مكوّن بأمانة، وفقط إن اتفق الجميع على ما تعنيه «المحادثة». احسمه صراحة: عرّف في عقد رسائلك أي ترويسة تحمل معرّف المحادثة، وأيها تحمل السبب، وأيها تحمل هوية الرسالة نفسها، وافرض النشر في مساعد مشترك بدلًا من كل معالج.

## ملاحظات التنفيذ

- **استخدم ترويسة الوسيط.** تفهم الأدوات `JMSCorrelationID`، و`correlation-id` في AMQP، و`CorrelationId` في Service Bus، وكذلك ميزات الترشيح مثل مرشحات الارتباط في Service Bus.
- **ولّد المعرّفات كما ينبغي.** استخدم [معرّفًا فريدًا عالميًا](https://en.wikipedia.org/wiki/Universally_unique_identifier) (UUID) أو مخططًا آخر مقاومًا للتصادم. والعدادات لكل نسخة تتصادم بعد إعادات التشغيل.
- **اختر مفاتيح العمل بعناية.** يعمل رقم الطلب معرّف محادثة فقط إن كان لكل طلب محادثة واحدة على الأكثر من ذلك النوع في وقت واحد. وإلا اجمعه مع شيء فريد، مثل `ord-1042:refund-2`.
- **أزل الإدخالات المعلقة على كل مسار.** يجب أن يمسح النجاح، ورد الخطأ، وانتهاء المهلة، وإخفاق الإرسال كلها الإدخال، وإلا تنمو الخريطة إلى الأبد.
- **عامل المعرّفات المجهولة طبيعية.** ستصل ردود متأخرة ومكررة. أسقطها، وسجّلها، وتتبع العدد.
- **انشر في مكان واحد.** المساعد مثل `followUp` أو برمجيات وسيطة للمراسلة أكثر موثوقية من مطالبة كل كاتب معالج بالتذكر.
- **اجسر إلى التتبع.** ضع معرّف الارتباط في حقول السجل وسمات الامتدادات، واحمل سياق التتبع بجانبه، حتى تلتقي الرؤيتان العملية والتقنية.

## استخدامات معروفة

- يعرّف Jakarta Messaging (سابقًا JMS) ترويسة `JMSCorrelationID` لربط رد بطلبه.
- يعرّف AMQP 0-9-1 وAMQP 1.0 خاصيتي `message-id` و`correlation-id`؛ ويستخدم درس الاستدعاء الإجرائي البعيد في RabbitMQ `correlation_id` لمطابقة الردود.
- يقدّم Azure Service Bus خاصية `CorrelationId` ومرشحات ارتباط توجّه الرسائل بها.
- يستخدم تسلسل البريد الإلكتروني ترويسات `Message-ID`، و`In-Reply-To`، و`References` المعرّفة في RFC 5322 لربط الردود بالرسائل التي تجيب عنها.
- تنشر أطر المراسلة مثل NServiceBus وMassTransit معرّفات المحادثة والارتباط تلقائيًا عبر معالجات الرسائل.

## أنماط ذات صلة

- [الطلب والرد](../الطلب-والرد/): التبادل الذي تطابق فيه معرّفات الارتباط الردود بالطلبات.
- [عنوان الرد](../عنوان-الرد/): يخبر المجيب أين يرسل الرد؛ ويخبر الارتباط الطالب أي طلب يجيب عنه.
- [المُجمِّع](../المُجمِّع/): يجمّع الرسائل المترابطة بمعرّف الارتباط قبل دمجها.
- [مدير العمليات](../مدير-العمليات/): يستخدم الارتباط لتوجيه الرسائل إلى نسخة العملية الصحيحة.
- [الملحمة](../الملحمة/): تربط ردود المشاركين وأحداثهم بنسخة الملحمة الصحيحة.
- [تسلسل الرسائل](../تسلسل-الرسائل/): يستخدم معرّفًا إضافة إلى موضع لإعادة تجميع رسالة مقسمة.
- [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/): يعرّف عملية واحدة لإزالة التكرار، مهمة مختلفة عن الارتباط.
- [التتبع الموزع](../التتبع-الموزع/): يربط الامتدادات التقنية عبر الخدمات للمراقبة.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe وBobby Woolf، «Correlation Identifier»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CorrelationIdentifier.html>
- Chris Richardson، *Microservices Patterns*، Manning، 2018، الفصل 3 (الطلب والاستجابة اللاتزامنيان) والفصل 4 (الملاحم). <https://www.manning.com/books/microservices-patterns>
- Chris Richardson، «Pattern: Distributed tracing»، microservices.io. <https://microservices.io/patterns/observability/distributed-tracing.html>
- Gregor Hohpe، «Your Coffee Shop Doesn't Use Two-Phase Commit»، 2005. يبيّن الارتباط في عملية لا تزامنية يومية. <https://www.enterpriseintegrationpatterns.com/ramblings/18_starbucks.html>
- Microsoft، «Messages, payloads, and serialization»، توثيق Azure Service Bus، بما في ذلك توجيه الرسائل والارتباط. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-messages-payloads>
- W3C، «Trace Context»، توصية W3C. <https://www.w3.org/TR/trace-context/>
- RabbitMQ، درس «Remote procedure call (RPC)» (JavaScript). <https://www.rabbitmq.com/tutorials/tutorial-six-javascript>
- P. Resnick (محرر)، RFC 5322، «Internet Message Format»، IETF، 2008. يعرّف `Message-ID`، و`In-Reply-To`، و`References`. <https://www.rfc-editor.org/rfc/rfc5322>
