---
title: عنوان الرد
slug: عنوان-الرد
category: enterprise-integration
kind: pattern
summary: تحمل رسالة الطلب عنوان القناة التي ينبغي أن يذهب إليها الرد، فيستطيع المجيب إجابة أي طالب دون معرفته مسبقًا.
aliases:
  - عنوان الإرجاع
  - الرد إلى
  - Return Address
  - Reply-To
tags:
  - messaging
  - integration
  - routing
  - request-reply
related:
  - الطلب-والرد
  - معرّف-الارتباط
  - قسيمة-التوجيه
  - مُنشِّط-الخدمة
  - بوابة-المراسلة
  - قناة-الرسائل-غير-الصالحة
  - قناة-الرسائل-الميتة
  - موجّه-الرسائل
---
# عنوان الرد

## ملخص

عنوان الإرجاع ترويسة على رسالة طلب تسمّي القناة التي ينبغي أن يُرسل إليها الرد. يقرؤها المجيب ويرسل رده إلى هناك، بدلًا من قناة رد ثابتة مكتوبة في الشيفرة. وهذا يتيح لمجيب واحد خدمة طالبين كثيرين، ويتيح لكل طالب اختيار أين تهبط إجاباته، بل يتيح لطالب توجيه الرد إلى مكوّن مختلف كليًا.

## أسماء أخرى

الرد إلى (Reply-To)، الاسم الذي تستخدمه أغلب الواجهات البرمجية للمراسلة (`JMSReplyTo` في Jakarta Messaging، و`reply_to` في بروتوكول Advanced Message Queuing Protocol (AMQP)، و`ReplyTo` في Azure Service Bus) وترويسة `Reply-To` في البريد الإلكتروني.

## الغرض

إخبار المجيب أين يرسل الرد، حتى يبقى المجيبون مستقلين عن التطبيقات التي تستدعيهم.

## المشكلة

تجيب خدمة فحص الائتمان لديك عن سؤال واحد: هل يجوز لعميل الأعمال هذا وضع طلب بهذا الحجم بالائتمان؟ وتسألها ثلاثة تطبيقات مختلفة.

- تسأل خدمة الطلب عبر الإنترنت أثناء الدفع. وتشغّل عشر نسخ، تحتاج كلٌّ منها ردودها، لأن كلًّا تحمل العميل المنتظر في الذاكرة.
- تسأل أداة إدارة علاقات العملاء (CRM) لمندوبي المبيعات حين يصوغ مندوب عرض سعر كبيرًا. وينبغي أن تهبط ردودها على طابور CRM نفسه.
- تسأل مهمة مراجعة حسابات ليلية عن كل حساب نشط. وتريد أن تذهب الردود لا إليها بل إلى مجمّع نتائج يبني تقريرًا.

ترسل النسخة الأولى من خدمة الائتمان كل رد إلى `credit.replies`. فتتلقى الآن نسخ الطلب ردود بعضها وردود CRM، ويجب أن ترشحها أو تحوّلها. وعنت إضافة CRM تغيير شيفرة في خدمة الائتمان لإرسال ردودها إلى مكان آخر، بناءً على تخمين ما عمّن سأل. والمهمة الليلية مستحيلة دون حالة خاصة أخرى أيضًا.

ينبغي ألا تحتاج خدمة الائتمان معرفة من مستدعوها أو كيف يُنشرون. فمهمتها الإجابة عن السؤال ووضع الإجابة حيث يريدها السائل.

## السياق والقوى المؤثرة

- **ينبغي أن يكون المجيبون قابلين لإعادة الاستخدام.** الخدمة التي تكتب قنوات رد مستدعيها في الشيفرة يجب أن تتغير كلما ظهر مستدعٍ جديد.
- **يعرف الطالبون طوبولوجيتهم.** المستدعي وحده يعرف هل ينبغي أن تذهب الردود إلى طابور نسخة، أو طابور مشترك، أو مكوّن آخر.
- **لا تحمل الرسائل أصلًا متأصلًا.** بخلاف اتصال TCP، الرسالة المسحوبة من طابور لا مسار عودة مدمجًا لها إلى المرسل.
- **قد تكون قنوات الرد مؤقتة.** ينشئ طالبون كثيرون طابورًا قصير العمر لكل نسخة أو لكل جلسة، لا يُعرف اسمه مسبقًا.
- **العنوان الذي يوفره المستدعي مُدخل.** إن استطاع مهاجم أو علّة ضبطه، قد يرسل المجيب البيانات إلى المكان الخطأ.
- **بعض الطلبات لا تحتاج ردًا.** يجب أن يتصرف المجيب بمعقولية حين لا يُعطى عنوان.

## الحل

يضع الطالب عنوان قناة الرد التي اختارها في ترويسة رسالة الطلب. ويقرأ المجيب، حين تكون لديه نتيجة، تلك الترويسة ويرسل الرد إلى القناة المسماة. ولا يحتوي المجيب أي معرفة بأين تذهب الردود؛ بل يتبع ببساطة التعليمات على كل طلب.

يأتي الاسم من عنوان الإرجاع على رسالة ورقية: من يجيب عن الرسالة لا يحتاج معرفة المرسل مسبقًا، لأن الظرف يقول أين يكتب عائدًا. ولا يلزم أيضًا أن يكون العنوان عنوان الطالب نفسه. يستطيع طالب توجيه الردود إلى تطبيق آخر سيعالجها، ما يفصل المكوّن الذي يسأل عن المكوّن الذي يعالج الإجابة.

المشاركون:

- **الطالب**: يختار قناة الرد ويختم عنوانها على الطلب.
- **رسالة الطلب**: تحمل عنوان الإرجاع في ترويسة، عادةً بجانب [معرّف الارتباط](../معرّف-الارتباط/).
- **المجيب**: يقرأ عنوان الإرجاع ويرسل الرد إلى هناك. وهو عادةً [مُنشِّط الخدمة](../مُنشِّط-الخدمة/) أو غلاف رد عام حول خدمة.
- **قناة الرد**: الوجهة المسماة في الترويسة. وقد تنتمي إلى الطالب أو إلى طرف ثالث.

يجيب عنوان الإرجاع عن «أين ينبغي أن يذهب الرد؟». ويجيب معرّف الارتباط عن «لأي طلب هذا الرد؟». وتحتاج أغلب تصاميم [الطلب والرد](../الطلب-والرد/) كليهما.

ويختلف أيضًا عن أنماط التوجيه. تحمل [قسيمة التوجيه](../قسيمة-التوجيه/) خط سير كاملًا من خطوات المعالجة، وتحوّل كل خطوة الرسالة إلى التالية. ويقرر [موجّه الرسائل](../موجّه-الرسائل/) الوجهات من القواعد أو المحتوى. وعنوان الإرجاع الحالة الأبسط: وجهة واحدة، يختارها المرسل، تُستخدم مرة واحدة للرد.

## البنية

```mermaid
flowchart LR
    O[Ordering instance 4] -->|replyTo=ordering.4.replies| Q((credit.requests))
    C[CRM tool] -->|replyTo=crm.credit-replies| Q
    N[Nightly review job] -->|replyTo=accounts.review-results| Q
    Q --> S[Credit check service]
    S -->|reply| R1((ordering.4.replies))
    S -->|reply| R2((crm.credit-replies))
    S -->|reply| R3((accounts.review-results))
    R3 --> A[Review results aggregator]
```

ترسل الطالبون الثلاثة كلهم إلى طابور الطلبات نفسه. وتعالج خدمة الائتمان كل طلب بالطريقة نفسها، ثم ترسل الرد إلى أي قناة سمّاها الطلب. وتحصل نسخة الطلب 4 على ردودها فقط. ويحصل CRM على ردوده على طابوره. وتذهب ردود المهمة الليلية إلى مجمّع، لا تسمع منه المهمة مباشرة أبدًا.

## مثال

يقرأ جانب المجيب عنوان الإرجاع، ويفحصه مقابل سياسة، ويرسل الرد إلى هناك. وتُحوَّل الطلبات ذات العنوان غير الصالح، ولا يُجاب عنها.

```typescript
export interface MessageHeaders {
  messageId: string;
  messageType: string;
  replyTo?: string;
  correlationId?: string;
}

export interface Message<T = unknown> {
  headers: MessageHeaders;
  body: T;
}

export interface Broker {
  send(channel: string, message: Message): Promise<void>;
  consume(channel: string, handler: (message: Message) => Promise<void>): void;
}

// A caller-supplied destination is untrusted input.
export interface ReturnAddressPolicy {
  allows(address: string): boolean;
}

export class PrefixPolicy implements ReturnAddressPolicy {
  constructor(private readonly allowedPrefixes: readonly string[]) {}
  allows(address: string): boolean {
    return /^[a-z0-9.-]+$/.test(address) && this.allowedPrefixes.some((p) => address.startsWith(p));
  }
}

export interface CreditCheckRequest {
  customerId: string;
  amountCents: number;
  currency: string;
}

export interface CreditDecision {
  customerId: string;
  approved: boolean;
  availableCreditCents: number;
  reason?: string;
}

export class CreditCheckReplier {
  constructor(
    private readonly broker: Broker,
    private readonly policy: ReturnAddressPolicy,
    private readonly decide: (request: CreditCheckRequest) => Promise<CreditDecision>,
  ) {}

  start(requestChannel: string): void {
    this.broker.consume(requestChannel, (message) => this.onRequest(message));
  }

  private async onRequest(request: Message): Promise<void> {
    const { replyTo, messageId, correlationId } = request.headers;

    if (replyTo === undefined) {
      // No return address: nobody wants an answer. Decide anyway if it has side effects; here it does not.
      return;
    }
    if (!this.policy.allows(replyTo)) {
      await this.broker.send("credit.invalid-requests", request);
      return;
    }

    const decision = await this.decide(request.body as CreditCheckRequest);
    await this.broker.send(replyTo, {
      headers: {
        messageId: crypto.randomUUID(),
        messageType: "credit.CreditDecision.v1",
        correlationId: correlationId ?? messageId,
      },
      body: decision,
    });
  }
}
```

يختار الطالبون عناوينهم. لاحظ أن المهمة الليلية ترسل الردود إلى تطبيق مختلف.

```typescript
declare const broker: Broker;
declare const instanceId: string;
declare function evaluateCredit(request: CreditCheckRequest): Promise<CreditDecision>;
declare function activeAccounts(): AsyncIterable<{ customerId: string; exposureCents: number }>;

// Credit service: knows nothing about its callers.
new CreditCheckReplier(
  broker,
  new PrefixPolicy(["ordering.", "crm.", "accounts."]),
  evaluateCredit,
).start("credit.requests");

// Ordering service instance: replies come back to this instance only.
async function requestCreditCheck(customerId: string, amountCents: number): Promise<string> {
  const messageId = crypto.randomUUID();
  await broker.send("credit.requests", {
    headers: {
      messageId,
      messageType: "credit.CheckCredit.v1",
      replyTo: `ordering.${instanceId}.replies`,
      correlationId: messageId,
    },
    body: { customerId, amountCents, currency: "USD" } satisfies CreditCheckRequest,
  });
  return messageId; // the caller waits for a reply with this correlation id
}

// Nightly review job: fire the requests, let the aggregator handle the answers.
async function runNightlyReview(runId: string): Promise<void> {
  for await (const account of activeAccounts()) {
    await broker.send("credit.requests", {
      headers: {
        messageId: crypto.randomUUID(),
        messageType: "credit.CheckCredit.v1",
        replyTo: "accounts.review-results",
        correlationId: `${runId}:${account.customerId}`,
      },
      body: { customerId: account.customerId, amountCents: account.exposureCents, currency: "USD" },
    });
  }
}
```

لم تتغير خدمة الائتمان أبدًا لدعم CRM أو المهمة الليلية. ولا تستمع المهمة الليلية حتى للردود؛ بل يستهلكها المجمّع على `accounts.review-results` ويستخدم معرّف التشغيل في معرّف الارتباط لتجميعها في تقرير. وذلك الفصل بين السؤال والمعالجة الجزء من هذا النمط الذي تغفله الفرق أكثر من غيره.

## متى تستخدمه

- حين يخدم مجيب واحد عدة طالبين، أو سيفعل مستقبلًا.
- حين يعمل الطالبون عدة نسخ، تحتاج كلٌّ ردودها، أو يستخدمون طوابير رد مؤقتة لا تُعرف أسماؤها مسبقًا.
- حين يختلف المكوّن الذي ينبغي أن يعالج الرد عن الذي يرسل الطلب، مثل مهمة دفعية تغذي [المُجمِّع](../المُجمِّع/).
- حين تريد أن يكون المجيب قابلًا للنشر والاختبار دون معرفة طوبولوجيا مستدعيه.
- حين تبني طبقة طلب ورد عامة، مثل [بوابة المراسلة](../بوابة-المراسلة/)، تتشاركها خدمات كثيرة.

## متى لا تستخدمه

- حين يوجد طالب واحد بالضبط وقناة رد ثابتة واحدة، ولن يتغير ذلك. فقناة رد مهيأة أبسط وتتجنب التحقق من مُدخل المستدعي.
- حين يكون التفاعل أحادي الاتجاه. فالأوامر والأحداث التي لا تتوقع إجابة ينبغي ألا تحمل عنوان إرجاع، حتى لا يهدر المجيبون العمل مرسلين ردودًا لا يقرؤها أحد.
- حين يجب أن تمر الرسالة بعدة خطوات معالجة قبل وجهة نهائية. فاستخدم [قسيمة التوجيه](../قسيمة-التوجيه/) أو [مدير العمليات](../مدير-العمليات/).
- حين يجب أن تُقرر وجهات الرد بسياسة مركزية (الامتثال، وإقامة البيانات) لا بالمستدعين. فوجّه الردود عبر [موجّه الرسائل](../موجّه-الرسائل/) يتحكم فيه فريق المنصة.
- حين يوفر النقل مسار عودة مسبقًا، كما مع استجابات HTTP أو gRPC. فإضافة ترويسة رد إلى هناك تكرر ما يفعله الاتصال.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يخدم المجيبون أي عدد من الطالبين بلا تغييرات شيفرة | وجهة الرد مُدخل يوفره المستدعي ويجب التحقق منه |
| يختار الطالبون طوابير النسخ، أو الطوابير المشتركة، أو معالجات الطرف الثالث | تخفق الردود إلى الطوابير المحذوفة أو المؤقتة وتحتاج بديلًا |
| يفصل المكوّن الذي يسأل عن الذي يعالج الإجابة | التدفقات أصعب تتبعًا لأن الوجهات تُقرر وقت التشغيل |
| يعمل مع قنوات الرد المؤقتة والمسماة ديناميكيًا | يحتاج المجيب إذن إرسال إلى وجهات كثيرة |
| ترويسة صغيرة قياسية يدعمها أغلب الوسطاء | بلا معرّف ارتباط، لا يزال الطالب عاجزًا عن مطابقة الردود |

التوتر المحوري بين المرونة والتحكم. ترك كل طلب يقول أين يذهب رده يجعل المجيبين قابلين لإعادة الاستخدام والطالبين أحرارًا في ترتيب طوبولوجيتهم، لكنه يسلّم قرار توجيه إلى المستدعي. وفي نظام داخلي موثوق تلك دائمًا تقريبًا المقايضة الصحيحة. وعبر حدود الثقة، قيّده: اسمح فقط بمجموعة معروفة من الوجهات، وحدّد نطاق أذونات إرسال المجيب، ووجّه الطلبات ذات العناوين غير الصالحة إلى [قناة الرسائل غير الصالحة](../قناة-الرسائل-غير-الصالحة/).

## ملاحظات التنفيذ

- **استخدم الترويسة القياسية للوسيط.** فضّل `JMSReplyTo`، أو خاصية AMQP `reply-to`، أو `ReplyTo` في Service Bus على حقل مخصص، حتى تتعرف عليها الأدوات وأطر العمل.
- **تحقق من العنوان.** افحص الصياغة وقائمة سماح، وأعطِ المجيب فقط أذونات الإرسال التي يحتاجها. وإلا يستطيع طلب مشوّه أو خبيث جعل المجيب يرسل البيانات إلى أي مكان يستطيع الوصول إليه.
- **عالج الردود غير القابلة للتسليم.** يختفي طابور الرد المؤقت حين يموت طالبه. التقط إخفاق الإرسال، وسجّله مع معرّف الارتباط، وامضِ؛ لا تُعد المحاولة إلى الأبد ولا تحجب طابور الطلبات. وترسل بعض الفرق تلك الردود إلى [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/).
- **قرّر ما يعنيه العنوان المفقود.** يعني عادةً «لا رد مطلوب». وثّق ذلك، وأدِّ العمل مع ذلك إن كان الطلب أمرًا ذا آثار جانبية.
- **اقرنه بالارتباط.** انسخ معرّف ارتباط الطلب (أو معرّف الرسالة) إلى الرد حتى يستطيع الطالب مطابقته.
- **فكّر في آليات الرد المباشر.** ميزة direct reply-to في RabbitMQ ومواضيع صناديق الوارد في NATS عناوين إرجاع تتجنب إنشاء طوابير حقيقية.
- **اختبر بعدة عناوين.** اختبر المجيب وحدويًا بعناوين صالحة، وغير صالحة، ومفقودة، وبكعب وسيط يُخفق إرسال الرد.

## استخدامات معروفة

- يعرّف Jakarta Messaging (سابقًا JMS) ترويسة `JMSReplyTo`، التي تحمل `Destination`، كثيرًا `TemporaryQueue` ينشئه الطالب.
- يعرّف AMQP 0-9-1 (المستخدم في RabbitMQ) وAMQP 1.0 خاصية الرسالة `reply-to`. وتستخدم ميزة direct reply-to في RabbitMQ العنوان الخاص `amq.rabbitmq.reply-to`.
- يضبط الطلب والرد في NATS موضوع صندوق وارد فريدًا موضوعَ رد لكل طلب.
- لرسائل Azure Service Bus خاصيتا `ReplyTo` و`ReplyToSessionId` لتوجيه الردود.
- للبريد الإلكتروني ترويسة `Reply-To` المعرّفة في RFC 5322، التي تخبر عميل البريد أين ينبغي أن تذهب الردود، بمعزل عن عنوان `From`. ويؤدي المسار العكسي في SMTP (عنوان الارتداد) دورًا مشابهًا لإخفاقات التسليم.

## أنماط ذات صلة

- [الطلب والرد](../الطلب-والرد/): المحادثة التي يُستخدم فيها عنوان الإرجاع.
- [معرّف الارتباط](../معرّف-الارتباط/): الترويسة المرافقة التي تطابق الردود بالطلبات.
- [قسيمة التوجيه](../قسيمة-التوجيه/): تحمل خط سير متعدد الخطوات، حيث يحمل عنوان الإرجاع وجهة واحدة.
- [موجّه الرسائل](../موجّه-الرسائل/): يقرر الوجهات بالقواعد بدلًا من تعليمات المرسل.
- [مُنشِّط الخدمة](../مُنشِّط-الخدمة/): يقرأ عادةً عنوان الإرجاع ويرسل الرد نيابة عن خدمة.
- [بوابة المراسلة](../بوابة-المراسلة/): يضبط عنوان الإرجاع حتى لا تراه شيفرة التطبيق أبدًا.
- [قناة الرسائل غير الصالحة](../قناة-الرسائل-غير-الصالحة/): حيث تذهب الطلبات ذات عناوين الإرجاع غير القابلة للاستخدام.
- [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/): مكان للردود التي لا يمكن تسليمها.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe وBobby Woolf، «Return Address»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ReturnAddress.html>
- Eclipse Foundation، مواصفة *Jakarta Messaging 3.1*، بما في ذلك ترويسة `JMSReplyTo`. <https://jakarta.ee/specifications/messaging/3.1/>
- OASIS، *Advanced Message Queuing Protocol (AMQP) Version 1.0*، الجزء 3: المراسلة، خصائص الرسالة. <https://docs.oasis-open.org/amqp/core/v1.0/os/amqp-core-messaging-v1.0-os.html>
- RabbitMQ، «Direct Reply-to». <https://www.rabbitmq.com/docs/direct-reply-to>
- Microsoft، «Messages, payloads, and serialization»، توثيق Azure Service Bus. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-messages-payloads>
- P. Resnick (محرر)، RFC 5322، «Internet Message Format»، IETF، 2008. يعرّف ترويسة `Reply-To`. <https://www.rfc-editor.org/rfc/rfc5322>
- Chris Richardson، *Microservices Patterns*، Manning، 2018، الفصل 3. <https://www.manning.com/books/microservices-patterns>
- ويكيبيديا، «Bounce address». <https://en.wikipedia.org/wiki/Bounce_address>
