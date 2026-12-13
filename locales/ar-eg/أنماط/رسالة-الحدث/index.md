---
title: رسالة الحدث
slug: رسالة-الحدث
category: enterprise-integration
kind: pattern
summary: رسالة تعلن أن شيئًا حدث، حتى يستطيع أي تطبيق مهتم التفاعل، دون أن يطلب المرسل من أحد فعل أي شيء.
aliases:
  - رسالة الحدث
  - إشعار الحدث
  - Event Message
  - Event Notification
tags:
  - messaging
  - integration
  - events
  - publish-subscribe
related:
  - الرسالة
  - رسالة-الأمر
  - رسالة-المستند
  - قناة-النشر-والاشتراك
  - حدث-النطاق
  - نقل-الحالة-المحمولة-بالأحداث
  - المشترك-الدائم
  - المراقب
---
# رسالة الحدث

## ملخص

رسالة الحدث [الرسالة](../الرسالة/) تخبر تطبيقات أخرى أن شيئًا حدث: التُقطت دفعة، أو غادرت شحنة المستودع، أو تجاوز مستشعر عتبة. يصرّح المرسل بحقيقة ويمضي؛ ولا يعرف ولا يكترث بأي التطبيقات، إن وُجدت، تتفاعل. وتسافر رسائل الأحداث عادةً عبر [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/) حتى يتلقى كل مشترك مهتم نسخته.

## أسماء أخرى

إشعار الحدث، الاسم الذي يستخدمه Martin Fowler للأحداث التي لا تحمل أكثر بكثير من «حدث هذا». ورسائل الأحداث وحدة الاتصال في [المعمارية الموجهة بالأحداث](https://en.wikipedia.org/wiki/Event-driven_architecture).

## الغرض

إشعار التطبيقات الأخرى بتغيير بطريقة موثوقة ولا تزامنية، دون إقران المُشعِر بالتطبيقات التي تستجيب.

## المشكلة

تلتقط خدمة الدفع لديك دفعة بطاقة. ينبغي أن تتبع ذلك عدة أمور. تعلّم خدمة الطلبات الطلب مدفوعًا. وترسل خدمة البريد إيصالًا. ويسجّل نموذج فريق الاحتيال المعاملة. ويسجّل مستودع بيانات المالية الإيراد. وفي الربع القادم، سيريد برنامج الولاء منح نقاط.

يجعل النهج الساذج خدمة الدفع تستدعي كلًّا منها، أو ترسل لكلٍّ [رسالة الأمر](../رسالة-الأمر/): «علّم الطلب مدفوعًا»، و«أرسل إيصالًا»، و«سجّل الإيراد». فتعرف خدمة الدفع الآن كل عملية لاحقة. ويتطلب كل متفاعل جديد تغيير شيفرة ونشرًا في الدفع. وإن تعطلت خدمة البريد، يجب أن تقرر معالجة الدفع هل تخفق، أو تعيد المحاولة، أو تتخطى. ويصبح فريق الدفع عنق زجاجة لميزات لا علاقة لها بالدفع.

اقلب السؤال. خدمة الدفع السلطة على حقيقة واحدة: التُقطت الدفعة P-88 للطلب 1042 الساعة 14:03:07. والجميع يريد معرفة تلك الحقيقة. فإن استطاع الدفع إعلانها مرة واحدة، عبر قناة تسلّمها إلى من يستمع، تشير أسهم التبعية الاتجاه الصحيح: يعتمد المستهلكون على الدفع، لا العكس.

## السياق والقوى المؤثرة

- **ينبغي ألا يعرف المنتج مستهلكيه.** إقران المنتج بقائمة متنامية من التفاعلات يجعله هشًا وبطيء التغير.
- **التوقيت مهم.** كثيرًا ما تكون قيمة الحدث في حداثته: فحص احتيال على دفعة حدثت أمس أقل فائدة.
- **يتنوع المحتوى.** لا يحتاج بعض المستهلكين إلا «حدث ذلك»؛ ويحتاج آخرون بيانات كافية للتصرف دون الاتصال عائدين. وتقرير كم يُضمَّن قرار التصميم الرئيسي.
- **يأتي المستهلكون ويذهبون.** ينبغي أن يستطيع مشترك جديد بدء الاستماع دون أي تغيير في المنتج.
- **التسليم لا تزامني ومرة واحدة على الأقل.** قد يتلقى المشتركون تكرارات وقد يتخلفون؛ ويجب أن يتكيفوا.
- **الأحداث حقائق.** ما حدث مسبقًا لا يستطيع مستقبِل رفضه أو التراجع عنه، ما يغيّر كيف تُعالج الأخطاء.

## الحل

حين يحدث تغيير حالة، انشر رسالة تصفه. سمِّ الحدث بصيغة الماضي (`PaymentCaptured`، `ShipmentDispatched`)، وأعطِه معرّفًا فريدًا وطابعًا زمنيًا، وحدد مصدره، وأرسله إلى قناة نشر واشتراك. ويتلقى كل مشترك نسخته ويتفاعل باستقلال.

يميّز Hohpe وWoolf نوايا الرسائل الثلاث بما يهم أكثر. لـ[رسالة الأمر](../رسالة-الأمر/)، العملية المطلوب استدعاؤها. ولـ[رسالة المستند](../رسالة-المستند/)، المحتوى. ولرسالة الحدث، يهم التوقيت وحقيقة التغيير أكثر، وقد يكون المحتوى أدنى. ويربطان أيضًا أسلوبي الدفع والسحب لنمط [المراقب](../المراقب/) بالمراسلة: في نموذج الدفع، يحمل الحدث الحالة المتغيرة؛ وفي نموذج السحب، لا يقول الحدث إلا أن شيئًا تغيّر، ويطلب المستقبِلون المهتمون التفاصيل، كثيرًا بـ[الطلب والرد](../الطلب-والرد/).

المشاركون:

- **المنتج**: التطبيق الذي يملك تغيير الحالة وينشر الحدث.
- **رسالة الحدث**: تحمل نوعًا، ومعرّفًا فريدًا، والمصدر، ووقت الوقوع، والموضوع (أي كيان تغيّر)، وحمولة اختيارية.
- **قناة النشر والاشتراك**: تسلّم نسخة إلى كل مشترك. ويواصل [المشترك الدائم](../المشترك-الدائم/) تلقي الأحداث حتى وهو غير متصل.
- **المشتركون**: تطبيقات مستقلة تتفاعل، كلٌّ لأسبابه.

يمتد طيف التصميم لحجم الحمولة من الرقيق إلى السمين:

- **إشعار رقيق** (سحب): `{ type: "PaymentCaptured", paymentId: "P-88" }`. صغير ومستقر، لكن المشتركين الذين يحتاجون التفاصيل يجب أن يتصلوا عائدين، ما يعيد إدخال الاقتران الزمني والحمل على المنتج.
- **حدث سمين** (دفع): يحمل الحدث المبلغ، والعملة، ومعرّف الطلب، والطريقة. ويتصرف المشتركون وحدهم، بكلفة عقد أكبر. وفي الطرف الأقصى، يصبح هذا [نقل الحالة المحمولة بالأحداث](../نقل-الحالة-المحمولة-بالأحداث/)، حيث يعمل الحدث مستندًا أيضًا.

## البنية

```mermaid
flowchart LR
    P[Payment service] -->|PaymentCaptured| T((payments.events))
    T --> O[Order service: mark paid]
    T --> E[Email service: send receipt]
    T --> F[Fraud scoring: log transaction]
    T --> W[Finance warehouse: record revenue]
    T -.later.-> L[Loyalty service: award points]
```

تنشر خدمة الدفع حدث `PaymentCaptured` واحدًا. وتسلّم القناة نسخة إلى كل اشتراك. ويقرر كل مشترك ما يفعل. وحين يشحن فريق الولاء خدمته، يشترك في القناة نفسها؛ ولا تُمس خدمة الدفع. وإن تعطلت خدمة البريد، يراكم اشتراكها الدائم الأحداث حتى تتعافى، ولا يلاحظ الدفع أبدًا.

## مثال

يستخدم هذا المثال ظرفًا منمذجًا على مواصفة [CloudEvents](https://cloudevents.io/)، صيغة محايدة تجاه المورّدين للبيانات الوصفية للأحداث تُصان تحت Cloud Native Computing Foundation (CNCF). وسماتها المطلوبة `specversion`، و`id`، و`source`، و`type`.

```typescript
export interface CloudEvent<T> {
  specversion: "1.0";
  id: string;              // unique per source
  source: string;          // URI-reference identifying the producer
  type: string;            // reverse-DNS style event type
  time: string;            // when it happened, ISO 8601
  subject?: string;        // the entity the event is about
  datacontenttype?: string;
  data: T;
}

export interface PaymentCaptured {
  paymentId: string;
  orderId: string;
  amountCents: number;
  currency: string;
  method: "card" | "wallet" | "bank-transfer";
  capturedAt: string;
}

export interface EventPublisher {
  publish(topic: string, event: CloudEvent<unknown>): Promise<void>;
}

export class PaymentEvents {
  constructor(private readonly publisher: EventPublisher) {}

  async paymentCaptured(payment: PaymentCaptured): Promise<void> {
    await this.publisher.publish("payments.events", {
      specversion: "1.0",
      id: crypto.randomUUID(),
      source: "/services/payments",
      type: "com.example.payments.PaymentCaptured.v1",
      time: payment.capturedAt,
      subject: `payments/${payment.paymentId}`,
      datacontenttype: "application/json",
      data: payment,
    });
  }
}
```

يرشح المشترك بالنوع، ويتجاهل الأحداث التي لا يفهمها (يجب ألا تكسر أنواع الأحداث الجديدة المشتركين القدامى أبدًا)، ويزيل التكرار بمعرّف الحدث.

```typescript
export interface Subscription {
  subscribe(
    topic: string,
    subscriptionName: string,
    handler: (event: CloudEvent<unknown>) => Promise<void>,
  ): void;
}

export interface SeenEvents {
  // Returns false if the id was already recorded.
  markSeen(source: string, id: string): Promise<boolean>;
}

type EventHandler = (event: CloudEvent<unknown>) => Promise<void>;

export class EventRouter {
  private readonly handlers = new Map<string, EventHandler>();

  constructor(private readonly seen: SeenEvents) {}

  on<T>(type: string, handler: (data: T, event: CloudEvent<T>) => Promise<void>): this {
    this.handlers.set(type, (event) => handler(event.data as T, event as CloudEvent<T>));
    return this;
  }

  async dispatch(event: CloudEvent<unknown>): Promise<void> {
    const handler = this.handlers.get(event.type);
    if (!handler) return; // not interesting to this subscriber
    if (!(await this.seen.markSeen(event.source, event.id))) return; // duplicate
    await handler(event);
  }
}
```

يتفاعل مشتركان مستقلان مع الحدث نفسه. ولا يعرف أيٌّ منهما الآخر، ولا تعرف خدمة الدفع أيًا منهما.

```typescript
declare const broker: EventPublisher & Subscription;
declare const emailSeen: SeenEvents;
declare const ordersSeen: SeenEvents;
declare function sendReceipt(orderId: string, amountCents: number, currency: string): Promise<void>;
declare function markOrderPaid(orderId: string, paymentId: string, at: string): Promise<void>;

// Email service
const emailRouter = new EventRouter(emailSeen).on<PaymentCaptured>(
  "com.example.payments.PaymentCaptured.v1",
  (p) => sendReceipt(p.orderId, p.amountCents, p.currency),
);
broker.subscribe("payments.events", "email-receipts", (e) => emailRouter.dispatch(e));

// Order service
const orderRouter = new EventRouter(ordersSeen).on<PaymentCaptured>(
  "com.example.payments.PaymentCaptured.v1",
  (p, event) => markOrderPaid(p.orderId, p.paymentId, event.time),
);
broker.subscribe("payments.events", "orders", (e) => orderRouter.dispatch(e));

// Payment service, after the capture is committed
const events = new PaymentEvents(broker);
await events.paymentCaptured({
  paymentId: "P-88",
  orderId: "ord-1042",
  amountCents: 25_800,
  currency: "USD",
  method: "card",
  capturedAt: new Date().toISOString(),
});
```

يحصل كل اسم اشتراك («email-receipts»، «orders») على نسخته من كل حدث. وعدة نسخ من خدمة الطلبات تتشارك اشتراك «orders» تعمل [المستهلكون المتنافسون](../المستهلكون-المتنافسون/)، فيُعالج كل حدث مرة لكل تطبيق مشترك، لا مرة لكل نسخة.

## متى تستخدمه

- حين تحتاج عدة تطبيقات التفاعل مع التغيير نفسه، وتتوقع أن تنمو تلك القائمة.
- حين ينبغي ألا يعتمد المنتج على الأنظمة التي تتفاعل، أو حتى يعرفها.
- حين تريد إضافة سلوك جديد (تحليلات، وتدقيق، وإشعارات) دون تغيير النظام حيث يحدث التغيير.
- حين تستطيع التفاعلات اللاحقة الحدوث متأخرة قليلًا وباستقلال، بدلًا من داخل معاملة المنتج.
- حين تبني تدفقات عمل مصممة رقصيًا، حيث تتفاعل كل خدمة مع أحداث الأخرى بدلًا من أن يُقال لها ما تفعل (انظر [تصميم الرقصات](../تصميم-الرقصات/)).

## متى لا تستخدمه

- حين تحتاج تطبيقًا محددًا لأداء إجراء محدد ومعرفة هل فعل. فذلك [رسالة الأمر](../رسالة-الأمر/)، ربما برد.
- حين يحتاج المنتج إجابة قبل أن يستطيع المتابعة. فالأحداث أحادية الاتجاه.
- حين يكون «الحدث» تعليمة متنكرة فعلًا، مثل `SendWelcomeEmailRequested` تستهلكه خدمة واحدة بالضبط. فتسميته حدثًا تخفي الاقتران بدلًا من إزالته.
- حين يكون لتدفق العمل قواعد ترتيب وتعويض صارمة عبر خطوات كثيرة. فيصبح التصميم الرقصي الخالص للأحداث صعب المتابعة؛ وقد يكون [التنسيق المركزي](../التنسيق-المركزي/) بالأوامر أوضح.
- حين يكون هدفك تكرار سجل كامل إلى أنظمة أخرى. فـ[رسالة المستند](../رسالة-المستند/) أو نقل الحالة المحمولة بالأحداث يصرّح بتلك النية مباشرة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يُفك اقتران المنتج عن المستهلكين؛ ولا يحتاج المشتركون الجدد تغيير المنتج | صعب رؤية التدفق الكلي، إذ لا مكان واحد يدرج من يتفاعل |
| توزيع طبيعي على تفاعلات مستقلة كثيرة | قد يتخلف المشتركون، فيكون النظام متسقًا نهائيًا |
| لا يعتمد توفر المنتج على توفر المشتركين | يعني التسليم مرة واحدة على الأقل أن كل مشترك يجب أن يعالج التكرارات |
| تشكّل الأحداث سجل تدقيق لما حدث ومتى | تصبح مخططات الأحداث عقودًا عامة صعبة التغيير |
| يشجع نمذجة العمل بمصطلحات الحقائق | تسبب الأحداث الرقيقة عواصف اتصالات عائدة؛ وتوسّع السمينة العقد |

التوتر المحوري بين فك الاقتران والوضوح. تتيح رسائل الأحداث للمنتج التوقف عن الاكتراث بالعواقب، ولهذا بالضبط تتوسع تنظيميًا. والخاصية نفسها تعني أن لا أحد يحمل الصورة كاملة لما يحدث بعد التقاط دفعة. واجه ذلك بالأدوات، لا بإعادة إدخال الاقتران: فهرس أحداث يدرج الأنواع والمشتركين، و[التتبع الموزع](../التتبع-الموزع/) عبر قفزات الأحداث، ومعرّفات ارتباط تربط أحداث معاملة عمل معًا.

## ملاحظات التنفيذ

- **سمِّ الأحداث بصيغة الماضي.** `OrderPlaced`، لا `PlaceOrder`. فإن لم تستطع صياغته حقيقةً، فهو على الأرجح أمر.
- **انشر بعد التثبيت، بموثوقية.** النشر قبل تثبيت قاعدة البيانات يعلن أمورًا قد لا تحدث؛ والنشر بعده قد يضيع في انهيار. ويحل [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/) كليهما.
- **ضمّن الهوية والوقت.** يمكّن معرّف حدث فريد إزالة التكرار؛ ويتيح وقت الوقوع (المتمايز عن وقت الإرسال) للمشتركين الاستدلال على الترتيب والقِدم.
- **أبقِ الحمولة متعمدة.** ابدأ بما يحتاجه أغلب المشتركين للتصرف دون الاتصال عائدين، وقاوم إضافة كل حقل «تحسبًا». فكل حقل يصبح جزءًا من عقد عام.
- **تحمّل الأحداث والحقول المجهولة.** يجب أن يتجاهل المشتركون أنواع الأحداث والخصائص التي لا يفهمونها، وإلا يكسر كل تغيير منتج أحدًا.
- **لا تعتمد على الترتيب العام.** لا يرتّب أغلب الوسطاء إلا داخل قسم أو جلسة. افهرس الأحداث بالكيان إن كان الترتيب لكل كيان مهمًا، وافحص الإصدارات أو الطوابع الزمنية في المشتركين.
- **ميّز عن أحداث النطاق.** [حدث النطاق](../حدث-النطاق/) مفهوم نمذجة داخل سياق محدود واحد؛ ورسالة الحدث كيف تنقل بعض تلك الحقائق إلى تطبيقات أخرى. وليس كل حدث نطاق يستحق النشر.

## استخدامات معروفة

- CloudEvents مواصفة CNCF لوصف بيانات الأحداث بطريقة مشتركة، يدعمها Azure Event Grid، وKnative Eventing، ومنصات أخرى.
- توجّه Amazon EventBridge، وAzure Event Grid، وGoogle Cloud Eventarc رسائل الأحداث من الخدمات السحابية والتطبيقات إلى المشتركين.
- يُستخدم Apache Kafka على نطاق واسع سجلَّ أحداث، بمجموعات مستهلكين كثيرة تقرأ كلٌّ الأحداث نفسها باستقلال.
- تسلّم خطافات الويب، كما يقدّمها GitHub وStripe، رسائل الأحداث عبر HTTP إلى عناوين URL يوفرها المشترك.
- ينمذج NServiceBus وMassTransit الأحداث رسائلَ تُنشر إلى كل المشتركين، مقابل الأوامر التي تُرسل إلى نقطة نهاية واحدة.

## أنماط ذات صلة

- [الرسالة](../الرسالة/): النمط العام؛ ورسالة الحدث إحدى نياته.
- [رسالة الأمر](../رسالة-الأمر/): تطلب من مستقبِل واحد التصرف؛ والحدث لا يطلب شيئًا من أحد.
- [رسالة المستند](../رسالة-المستند/): تؤكد المحتوى على التوقيت؛ والحدث السمين يتدرج نحوها.
- [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/): القناة المعتادة للأحداث، تعطي كل مشترك نسخته.
- [المشترك الدائم](../المشترك-الدائم/): يحفظ الأحداث للمشتركين غير المتصلين مؤقتًا.
- [المراقب](../المراقب/): النمط داخل العملية الذي توسّعه رسائل الأحداث عبر التطبيقات.
- [حدث النطاق](../حدث-النطاق/): مفهوم النمذجة الذي تحمله رسائل الأحداث كثيرًا.
- [نقل الحالة المحمولة بالأحداث](../نقل-الحالة-المحمولة-بالأحداث/): أحداث تحمل حالة كافية ليحتفظ المشتركون بنسخ محلية.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe وBobby Woolf، «Event Message»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/EventMessage.html>
- Martin Fowler، «What do you mean by 'Event-Driven'?»، martinfowler.com، 2017. يفصل إشعار الحدث، ونقل الحالة المحمولة بالأحداث، وتوريد الأحداث، وCQRS. <https://martinfowler.com/articles/201701-event-driven.html>
- Martin Fowler، «Event Collaboration»، martinfowler.com. <https://martinfowler.com/eaaDev/EventCollaboration.html>
- CloudEvents، «CloudEvents Specification»، الإصدار 1.0، CNCF. <https://github.com/cloudevents/spec/blob/main/cloudevents/spec.md>
- Chris Richardson، «Pattern: Domain event»، microservices.io. <https://microservices.io/patterns/data/domain-event.html>
- Ben Stopford، *Designing Event-Driven Systems*، O'Reilly، 2018. <https://www.confluent.io/designing-event-driven-systems/>
- Microsoft، «Asynchronous messaging options»، Azure Architecture Center. يناقش الأحداث مقابل الأوامر والرسائل. <https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/messaging>
- ويكيبيديا، «Event-driven architecture». <https://en.wikipedia.org/wiki/Event-driven_architecture>
