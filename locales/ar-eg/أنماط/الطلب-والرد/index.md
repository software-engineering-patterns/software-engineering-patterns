---
title: الطلب والرد
slug: الطلب-والرد
category: enterprise-integration
kind: pattern
summary: احصل على استجابة عبر مراسلة أحادية الاتجاه بإرسال طلب على قناة وتلقي الرد على قناة رد منفصلة.
aliases:
  - الطلب والرد
  - الطلب والاستجابة
  - RPC المراسلة
  - Request-Reply
  - Request-Response
  - Messaging RPC
tags:
  - messaging
  - integration
  - asynchronous
  - two-way-communication
related:
  - عنوان-الرد
  - معرّف-الارتباط
  - رسالة-الأمر
  - رسالة-المستند
  - استدعاء-الإجراء-البعيد
  - الطلب-والرد-غير-المتزامن
  - بوابة-المراسلة
  - التوزيع-والتجميع
---
# الطلب والرد

## ملخص

قنوات المراسلة أحادية الاتجاه: يضع مرسل رسالة، ويأخذها مستقبِل. ويبني الطلب والرد محادثة ثنائية الاتجاه فوقها. يرسل الطالب رسالة طلب على قناة طلبات ويستمع على قناة رد؛ ويعالج المجيب الطلب ويرسل رسالة رد عائدة. ونمطان مرافقان يجعلانه يعمل على نطاق واسع: يقول [عنوان الرد](../عنوان-الرد/) أين يُرسل الرد، ويقول [معرّف الارتباط](../معرّف-الارتباط/) أي طلب يجيب عنه الرد.

## أسماء أخرى

الطلب والاستجابة، نمط تبادل الرسائل العام [الطلب والاستجابة](https://en.wikipedia.org/wiki/Request%E2%80%93response). وحين يكون الطلب أمرًا وينتظر الطالب النتيجة، يُسمّى كثيرًا RPC المراسلة.

## الغرض

حين يرسل تطبيق رسالة، تمكينه من تلقي استجابة من المستقبِل، دون التخلي عن موثوقية المراسلة وفك اقترانها.

## المشكلة

تطلب خدمة الدفع لديك من خدمة تسعير عرض سعر نهائيًا: الأسعار الأساسية، والعروض الترويجية، والضريبة، والشحن لسلة. وتعمل خدمة التسعير خلف وسيط رسائل لأن حساب العروض مكلف وحركة المرور مندفعة؛ فتتراكم الطلبات في الذروة وتُفرَّغ حين تتحرر السعة. وإرسال السلة [رسالة الأمر](../رسالة-الأمر/) سهل. واستعادة عرض السعر ليس كذلك.

لقناة الرسائل لا مسار عودة. ولا تملك خدمة التسعير اتصالًا عائدًا بالمستدعي، بل فقط طابورًا تقرأ منه. وترسل عدة نسخ دفع طلبات في الوقت نفسه، فحتى إن نشر التسعير إجاباته في مكان ما، تحتاج كل نسخة تلقي إجاباتها فقط، ومطابقة كل إجابة بالعميل المنتظر الصحيح. وفي الأثناء لن تعود بعض العروض أبدًا: قد ينهار التسعير، أو تنتهي صلاحية الطلب، أو يصل الرد بعد أن يستسلم العميل بزمن طويل.

تستطيع التحول إلى استدعاء HTTP متزامن، لكنك حينها تفقد تخزين الطابور المؤقت، وضمانات تسليمه، وقدرة التسعير على التوسع [المستهلكون المتنافسون](../المستهلكون-المتنافسون/). تريد الإجابة والمراسلة معًا.

## السياق والقوى المؤثرة

- **القنوات أحادية الاتجاه.** ليس للرسالة مسار عودة أصيل إلى مرسلها.
- **طالبون كثيرون، ومجيبون كثيرون.** يجب أن تصل الردود إلى نسخة الطالب الصحيحة والمستدعي المنتظر الصحيح داخلها.
- **يريد المستدعي إجابة.** يحجب بعض المستدعين حتى تصل؛ ويواصل آخرون ويعالجون الرد استدعاءً راجعًا.
- **قد تتأخر الردود أو لا تأتي أبدًا.** بلا موعد نهائي، يسرّب الطالب الذاكرة والخيوط منتظرًا إجابات لن تأتي.
- **يجب أن تسافر الإخفاقات عائدة أيضًا.** «تحتوي السلة SKU مجهولًا» إجابة يحتاجها الطالب، لا شيء يُدفن في طابور الرسائل الميتة.
- **الاستدعاءات المتزامنة أبسط.** يجب أن يستحق كل جزء من هذه الآلية مكانه مقابل طلب HTTP عادي.

## الحل

استخدم زوجًا من القنوات: واحدة للطلبات وواحدة للردود. يرسل الطالب رسالة طلب ثم ينتظر رسالة رد على قناة الرد. ويتلقى المجيب الطلب، ويؤدي العمل، ويرسل الرد.

يصف Hohpe وWoolf الطلب بأنه عادةً رسالة أمر والرد بأنه عادةً رسالة مستند تحمل النتيجة، أو خطأ. ويصفان أيضًا نكهات شائعة:

- **RPC المراسلة**: يستدعي الطلب عملية، ويحمل الرد قيمتها المعادة أو إخفاقها.
- **استعلام المراسلة**: يسأل الطلب عن بيانات، والرد مستند يحتويها.
- **الإشعار والإقرار**: الطلب إشعار، والرد يؤكد الاستلام فقط.

يستطيع الطالب استهلاك الردود بطريقتين. يحجب الطالب المتزامن خيطًا حتى يصل الرد، وهو بسيط لكنه يحتجز الموارد. ويسجّل الطالب اللاتزامني استدعاءً راجعًا (أو، في TypeScript، وعدًا معلقًا) ويواصل؛ ويتلقى مستهلك منفصل الردود ويكمل الاستدعاء الراجع الصحيح. والشكل اللاتزامني يتوسع أفضل بكثير وهو الملاءمة الطبيعية لـNode.js.

المشاركون:

- **الطالب**: يرسل الطلب، ويختمه بعنوان إرجاع ومعرّف ارتباط، وينتظر الرد.
- **قناة الطلبات**: عادةً [قناة من نقطة إلى نقطة](../قناة-من-نقطة-إلى-نقطة/) يملكها المجيب.
- **المجيب**: يعالج الطلبات ويرسل الردود إلى العنوان الذي يسمّيه كل طلب، كثيرًا عبر [مُنشِّط الخدمة](../مُنشِّط-الخدمة/).
- **قناة الرد**: طابور يملكه الطالب، كثيرًا واحد لكل نسخة طالب أو طابور مؤقت.
- **عنوان الإرجاع** و**معرّف الارتباط**: الترويستان اللتان تتيحان لمجيب مشترك إجابة طالبين كثيرين بشكل صحيح.

لا تخلط هذا النمط بـ[الطلب والرد غير المتزامن](../الطلب-والرد-غير-المتزامن/)، تقنية HTTP حيث يعيد خادم `202 Accepted` وعنوان URL للحالة يستطلعه العميل. كلاهما يفك اقتران الطلب عن إجابته، لكن ذاك بروتوكول عبر HTTP، بينما يعمل الطلب والرد كليًا عبر قنوات المراسلة. وبخلاف [استدعاء الإجراء البعيد](../استدعاء-الإجراء-البعيد/)، لا يحمل الطالب والمجيب أبدًا اتصالًا مباشرًا أحدهما بالآخر.

## البنية

```mermaid
sequenceDiagram
    participant C as Checkout (requestor)
    participant RQ as pricing.requests
    participant P as Pricing (replier)
    participant RP as checkout-7.replies
    C->>RQ: QuoteCart {cart}, replyTo=checkout-7.replies, correlationId=c1
    Note over C: pending[c1] waits with a 3 s deadline
    RQ-->>P: deliver
    P->>P: compute quote
    P->>RP: Quote {total...}, correlationId=c1
    RP-->>C: deliver
    C->>C: resolve pending[c1]
```

ترسل نسخة الدفع 7 طلب عرض سعر على طابور طلبات التسعير، مسمّيةً طابور ردها ومعرّف ارتباط جديدًا، وتسجّل إدخالًا معلقًا بموعد نهائي. وتلتقط أي نسخة تسعير الطلب، وتحسب العرض، وترسله إلى طابور الرد الذي سمّاه الطلب، ناسخةً معرّف الارتباط. ويبحث مستهلك ردود الدفع عن الإدخال المعلق بمعرّف الارتباط ويكمله. وإن مرّ الموعد النهائي أولًا، يُزال الإدخال ويحصل المستدعي على انتهاء مهلة.

## مثال

يحتفظ الطالب بخريطة من الطلبات المعلقة مفهرسة بمعرّف الارتباط، لكلٍّ مؤقّته. ويكملها مستهلك واحد على طابور رد النسخة.

```typescript
export interface MessageHeaders {
  messageId: string;
  messageType: string;
  replyTo?: string;
  correlationId?: string;
  expiresAt?: string;
}

export interface Message<T = unknown> {
  headers: MessageHeaders;
  body: T;
}

export interface Broker {
  send(queue: string, message: Message): Promise<void>;
  consume(queue: string, handler: (message: Message) => Promise<void>): void;
}

export type Reply<T> =
  | { ok: true; result: T }
  | { ok: false; error: { code: string; message: string } };

export class RequestTimeoutError extends Error {
  constructor(public readonly correlationId: string, timeoutMs: number) {
    super(`No reply for ${correlationId} within ${timeoutMs} ms`);
    this.name = "RequestTimeoutError";
  }
}

export class RemoteError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = "RemoteError";
  }
}

interface Pending {
  resolve: (body: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class Requestor {
  private readonly pending = new Map<string, Pending>();

  constructor(private readonly broker: Broker, private readonly replyQueue: string) {
    broker.consume(replyQueue, async (message) => this.onReply(message));
  }

  request<TReq, TRes>(queue: string, type: string, body: TReq, timeoutMs: number): Promise<TRes> {
    const correlationId = crypto.randomUUID();

    const reply = new Promise<TRes>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(correlationId);
        reject(new RequestTimeoutError(correlationId, timeoutMs));
      }, timeoutMs);
      this.pending.set(correlationId, { resolve: (b) => resolve(b as TRes), reject, timer });
    });

    const message: Message<TReq> = {
      headers: {
        messageId: correlationId,
        messageType: type,
        replyTo: this.replyQueue,
        correlationId,
        expiresAt: new Date(Date.now() + timeoutMs).toISOString(),
      },
      body,
    };
    this.broker.send(queue, message).catch((error: unknown) => {
      const entry = this.pending.get(correlationId);
      if (!entry) return;
      clearTimeout(entry.timer);
      this.pending.delete(correlationId);
      entry.reject(error instanceof Error ? error : new Error(String(error)));
    });

    return reply;
  }

  private async onReply(message: Message): Promise<void> {
    const id = message.headers.correlationId;
    const entry = id ? this.pending.get(id) : undefined;
    if (!id || !entry) return; // late or unknown reply: drop it and count it
    clearTimeout(entry.timer);
    this.pending.delete(id);
    const reply = message.body as Reply<unknown>;
    if (reply.ok) entry.resolve(reply.result);
    else entry.reject(new RemoteError(reply.error.code, reply.error.message));
  }
}
```

المجيب خدمة عادية ملفوفة حتى يحصل كل طلب على رد واحد بالضبط، نجاحًا أو إخفاقًا، مرسل إلى حيث طلب الطلب.

```typescript
export function serveRequests<TReq, TRes>(
  broker: Broker,
  queue: string,
  handle: (body: TReq) => Promise<TRes>,
): void {
  broker.consume(queue, async (request) => {
    const { replyTo, correlationId, expiresAt } = request.headers;
    if (expiresAt && Date.parse(expiresAt) < Date.now()) return; // nobody is waiting anymore

    let reply: Reply<TRes>;
    try {
      reply = { ok: true, result: await handle(request.body as TReq) };
    } catch (error) {
      const code = error instanceof RemoteError ? error.code : "internal";
      reply = { ok: false, error: { code, message: error instanceof Error ? error.message : "unknown" } };
    }

    if (!replyTo) return; // a request without a return address is fire-and-forget
    await broker.send(replyTo, {
      headers: {
        messageId: crypto.randomUUID(),
        messageType: `${request.headers.messageType}.reply`,
        ...(correlationId ? { correlationId } : {}),
      },
      body: reply,
    });
  });
}
```

استخدام الجانبين لعروض أسعار السلال:

```typescript
interface QuoteCart { cartId: string; lines: { sku: string; quantity: number }[]; postalCode: string }
interface Quote { cartId: string; subtotalCents: number; taxCents: number; shippingCents: number; totalCents: number }

declare const broker: Broker;
declare const instanceId: string;
declare function computeQuote(cart: QuoteCart): Promise<Quote>;

// Pricing service
serveRequests<QuoteCart, Quote>(broker, "pricing.requests", computeQuote);

// Checkout service: one reply queue per instance
const requestor = new Requestor(broker, `checkout.${instanceId}.replies`);

async function quoteForCheckout(cart: QuoteCart): Promise<Quote | undefined> {
  try {
    return await requestor.request<QuoteCart, Quote>("pricing.requests", "pricing.QuoteCart.v1", cart, 3_000);
  } catch (error) {
    if (error instanceof RequestTimeoutError) return undefined; // show "calculating..." and retry
    throw error;
  }
}
```

تتيح ترويسة انتهاء الصلاحية لخدمة التسعير تخطي الطلبات التي لم يعد أحد ينتظرها، وهذا مهم بعد تراكم: بدونها، سيقضي التسعير تعافيه حاسبًا آلاف العروض لعملاء غادروا مسبقًا.

## متى تستخدمه

- حين تحتاج إجابة من خدمة تصل إليها عبر المراسلة، لأسباب التخزين المؤقت، أو تسوية الحمل، أو الموثوقية.
- حين يتوسع المجيب مستهلكين متنافسين على طابور مشترك، وتريد أن يبقى الطالبون غير مدركين لعدد النسخ الموجودة.
- حين يرسل منسّق، مثل [الملحمة](../الملحمة/) أو [مدير العمليات](../مدير-العمليات/)، أوامر ويجب أن يعرف كل نتيجة.
- حين تعبر الطلبات والردود حدودًا شبكية أو تنظيمية يكون فيها الاتصال المباشر غير عملي، لكن الوسيط مشترك.
- حين تريد توزيع طلب على عدة مجيبين وجمع الإجابات، كما في [التوزيع والتجميع](../التوزيع-والتجميع/).

## متى لا تستخدمه

- حين يكفي استدعاء HTTP أو gRPC متزامن بمهلة. فـRPC المراسلة يضيف قفزة وسيط، وطوابير رد، وشيفرة ارتباط لإجابة كنت تستطيع جلبها مباشرة.
- حين لا يحتاج الطالب إجابة. فاستخدم [رسالة الأمر](../رسالة-الأمر/) أو [رسالة الحدث](../رسالة-الحدث/) أحادية الاتجاه.
- حين تكون العملية طويلة الأمد (دقائق أو ساعات). فحمل وعد معلق في الذاكرة تلك المدة هش؛ انمذجها أمرًا إضافة إلى حدث لاحق، أو استخدم [مدير العمليات](../مدير-العمليات/) محفوظًا.
- حين تكشف عملًا طويل الأمد لعملاء الويب عبر HTTP. فـ[الطلب والرد غير المتزامن](../الطلب-والرد-غير-المتزامن/) بنقطة نهاية للحالة يناسب المتصفحات أفضل.
- حين لا تستطيع تحمّل تأخير قفزتي وسيط في مسار ساخن.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| اتصال ثنائي الاتجاه بتخزين المراسلة المؤقت وضمانات تسليمها | أجزاء متحركة أكثر من استدعاء مباشر: طوابير رد، وارتباط، ومؤقتات |
| يتوسع المجيبون باستقلال ويبقون غير مدركين للطالبين | تضيف قفزتا الوسيط تأخيرًا لكل تبادل |
| لا يلزم أن يعرف الطالب والمجيب موقع أحدهما الشبكي | انتهاءات المهل ملتبسة: قد يُعالج الطلب بعد أن يستسلم المستدعي |
| تسافر الأخطاء عائدة ردودًا، محافظة على المحادثة | تعيش الحالة المعلقة في ذاكرة الطالب وتضيع عند إعادة التشغيل |
| يدعم الاستدعاءات الراجعة اللاتزامنية التي تتوسع أفضل من الخيوط الحاجبة | أصعب تتبعًا وتصحيحًا من مكدس استدعاءات متزامنة |

التوتر المحوري بين فك الاقتران والبساطة. يعطيك الطلب والرد إجابة دون ربط المستدعي بتوفر المجيب في لحظة الاستدعاء، لكنه يعيد اختراع، فوق المراسلة، الشكل الأساسي لاستدعاء بعيد يعطيك إياه HTTP مجانًا. ويؤتي ثماره حين يستحق الوسيط مكانه مسبقًا (تسوية الحمل، والموثوقية، والتنسيق) وتضيف الردود إليه. ونادرًا ما يؤتيها حين يكون السبب الوحيد للوسيط جعل استعلام متزامن لا تزامنيًا.

## ملاحظات التنفيذ

- **اضبط دائمًا موعدًا نهائيًا.** يحتاج كل طلب معلق مهلة، وينبغي أن يحمل الطلب انتهاء صلاحية حتى يتخطى المجيبون العمل المهجور.
- **عامل انتهاءات المهل «مجهولة»، لا «مخفقة».** قد يتصرف المجيب بناءً على الطلب مع ذلك. اجعل الأوامر متساوية القوى ودع المستدعي يعيد المحاولة بأمان، أو استعلم عن النتيجة لاحقًا.
- **اختر نطاق قناة الرد عمدًا.** طابور مؤقت لكل نسخة طالب الخيار المعتاد. وطابور لكل طلب بسيط لكنه مكلف مع الحجم؛ وطابور رد يتشاركه كل النسخ يعني أن أي نسخة قد تتلقى ردًا مقصودًا لأخرى، فتحتاج مخزنًا مشتركًا للطلبات المعلقة أو خطوة توجيه أمام النسخ. وتتجنب ميزة direct reply-to في RabbitMQ إعلان طوابير الرد كليًا.
- **ردّ على الإخفاقات أيضًا.** أخطاء العمل وإخفاقات التحقق تنتمي إلى الرد. ولا ينبغي أن تذهب إلا الرسائل غير القابلة للمعالجة إلى [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/).
- **أسقط الردود المتأخرة عمدًا.** الرد بمعرّف ارتباط مجهول طبيعي بعد انتهاء مهلة. سجّله وعدّه؛ فالعدد المتزايد يعني أن مهلتك أقصر من اللازم أو المجيب أبطأ من اللازم.
- **أخفِ الآليات.** يقدّم [بوابة المراسلة](../بوابة-المراسلة/) التبادل دالة `async` عادية، كما تفعل `quoteForCheckout` أعلاه.
- **اختبر الحواف.** حاكِ ردًا مفقودًا، وردًا مكررًا، ورد خطأ، وردًا يصل بعد انتهاء المهلة.

## استخدامات معروفة

- يوفر Jakarta Messaging (سابقًا JMS) ترويستي `JMSReplyTo` و`JMSCorrelationID`، وطوابير مؤقتة، ومساعد `QueueRequestor` للطلب والرد المتزامن.
- تتضمن دروس RabbitMQ مثال استدعاء إجرائي بعيد مبنيًا من طابور رد، وخاصيتي الرسالة `reply_to` و`correlation_id`، ويقدّم RabbitMQ ميزة direct reply-to للغرض نفسه.
- لـNATS طلب ورد مدمج: يحمل الطلب موضوع صندوق وارد فريدًا موضوعَ رده.
- يدعم Azure Service Bus الطلب والرد عبر خصائص الرسالة `ReplyTo`، و`ReplyToSessionId`، و`CorrelationId`.
- يقدّم Spring for Apache Kafka `ReplyingKafkaTemplate`، الذي يضيف ترويستي موضوع الرد والارتباط إلى سجلات Kafka.

## أنماط ذات صلة

- [عنوان الرد](../عنوان-الرد/): ترويسة الطلب التي تخبر المجيب أين يرسل الرد.
- [معرّف الارتباط](../معرّف-الارتباط/): ترويسة الرد التي تخبر الطالب أي طلب يجيب عنه.
- [رسالة الأمر](../رسالة-الأمر/): الشكل المعتاد للطلب.
- [رسالة المستند](../رسالة-المستند/): الشكل المعتاد للرد.
- [استدعاء الإجراء البعيد](../استدعاء-الإجراء-البعيد/): الأسلوب المباشر المتزامن الذي يحاكيه الطلب والرد عبر المراسلة.
- [الطلب والرد غير المتزامن](../الطلب-والرد-غير-المتزامن/): تقنية الاستطلاع عبر HTTP بهدف مشابه وآليات مختلفة.
- [بوابة المراسلة](../بوابة-المراسلة/): يخفي التبادل خلف استدعاء طريقة عادي.
- [التوزيع والتجميع](../التوزيع-والتجميع/): يرسل طلبًا واحدًا إلى مجيبين كثيرين ويجمع الردود.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe وBobby Woolf، «Request-Reply»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/RequestReply.html>
- Chris Richardson، *Microservices Patterns*، Manning، 2018، الفصل 3، عن الطلب والاستجابة اللاتزامنيين عبر المراسلة. <https://www.manning.com/books/microservices-patterns>
- RabbitMQ، درس «Remote procedure call (RPC)» (JavaScript). <https://www.rabbitmq.com/tutorials/tutorial-six-javascript>
- RabbitMQ، «Direct Reply-to». <https://www.rabbitmq.com/docs/direct-reply-to>
- توثيق NATS، «Request-Reply». <https://docs.nats.io/nats-concepts/core-nats/reqreply>
- Microsoft، «Messages, payloads, and serialization»، توثيق Azure Service Bus، بما في ذلك خصائص توجيه الطلب والاستجابة. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-messages-payloads>
- Microsoft، «Asynchronous Request-Reply pattern»، Azure Architecture Center. النظير عبر HTTP. <https://learn.microsoft.com/en-us/azure/architecture/patterns/async-request-reply>
- ويكيبيديا، «Request-response». <https://en.wikipedia.org/wiki/Request%E2%80%93response>
