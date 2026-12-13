---
title: المستهلك بالاستطلاع
slug: المستهلك-بالاستطلاع
category: enterprise-integration
kind: pattern
summary: مستقبِل يطلب من القناة الرسالة التالية حين يكون جاهزًا، فيتحكم المستهلك في وتيرة الاستهلاك.
aliases:
  - المستهلك بالاستطلاع
  - المستقبِل المتزامن
  - مستهلك السحب
  - Polling Consumer
  - Synchronous Receiver
  - Pull Consumer
tags:
  - messaging
  - queues
  - integration
  - eip
  - flow-control
related:
  - المستهلك-الموجّه-بالأحداث
  - المستهلكون-المتنافسون
  - نقطة-نهاية-الرسائل
  - قناة-من-نقطة-إلى-نقطة
  - موازنة-الحمل-عبر-الطوابير
  - الضغط-العكسي
  - المستقبِل-متساوي-القوى
  - العميل-المعاملاتي
---
# المستهلك بالاستطلاع

## ملخص

يسحب المستهلك بالاستطلاع الرسائل من قناة حين يقرر أنه جاهز لواحدة. يستدعي التطبيق «استلم»، ويحجب أو ينتظر وقتًا قصيرًا، ويعالج ما حصل عليه، ثم يطلب مجددًا. ولأن المستهلك يقود الحلقة، لا يتلقى أبدًا عملًا أكثر مما يستطيع معالجته، ويستطيع التوقف، أو الإبطاء، أو التجميع في دفعات متى شاء.

## أسماء أخرى

المستقبِل المتزامن (Synchronous Receiver)، ومستهلك السحب (Pull Consumer). وتسمي أغلب مكتبات عملاء الطوابير هذا ببساطة «receive» أو «poll»، وتسمي الوسطاء السحابية النمط الأساسي «pull».

## الغرض

تمكين المستهلك من التحكم في متى يأخذ الرسالة التالية، حتى تكون وتيرة الاستهلاك بسعة المستهلك نفسه لا بالمعدل الذي يرسل به المنتجون.

## المشكلة

تولّد شركة لوجستيات ملصقات شحن. تضع خدمات الطلبات رسالة «أنشئ ملصقًا» على طابور لكل طرد مُعبأ. ويستدعي إنشاء الملصق واجهة برمجية لناقل تسمح بعدد محدود من الطلبات في الثانية وتستغرق حتى ثانية للرد، ولمحطة عمل طابعة الملصقات بضع عمليات عاملة فقط.

سجّلت النسخة الأولى استدعاءً راجعًا لدى الوسيط، فدفع الرسائل إلى العامل بسرعة وصولها. وفي الثامنة صباحًا، حين عُبئت طلبات الليل، هبطت آلاف الرسائل في بضع دقائق. فدفعها الوسيط كلها إلى العامل، الذي بدأ مئات من استدعاءات الناقل المتزامنة، واصطدم بحد معدل الناقل، ونفدت ذاكرته وهو يحتجز رسائل غير مُقرّة، وانهار. وحين أُعيد تشغيله، أعاد الوسيط تسليم كل شيء وتكررت الدورة.

العمل نفسه كان سليمًا، والطابور كان يؤدي مهمته في امتصاص الدفقة. المشكلة كانت فيمن يقرر متى ينبغي معالجة الرسالة التالية. احتاج العامل أن يقول «أعطني واحدة حين أكون متفرغًا»، لا «أرسل لي كل ما لديك».

## السياق والقوى المؤثرة

- **للمستهلكين سعة محدودة.** تضع الخيوط، والاتصالات، والذاكرة، وحدود المعدل اللاحقة سقفًا لكمية العمل التي يستطيع مستهلك أداءها في آن.
- **المنتجون متقطعون.** تصل الحركة في موجات؛ والطابور موجود بالضبط حتى لا يضطر المستهلكون إلى المواكبة في الوقت الحقيقي.
- **الاستطلاع الخامل يهدر الموارد.** سؤال طابور فارغ كل بضع ملّي ثوانٍ يحرق المعالج، والشبكة، وعلى الوسطاء السحابية المقيسة، المال.
- **التأخير مهم أيضًا.** الاستطلاع النادر جدًا يترك الرسائل منتظرة في الطابور بعد أن يتفرغ المستهلك.
- **قد يحتاج المستهلك إلى التوقف.** النشر، ونوافذ الصيانة، وأعطال الأنظمة اللاحقة أسهل حين يستطيع المستهلك ببساطة التوقف عن السؤال.
- **التجميع في دفعات أرخص.** عمليات كثيرة (إدراجات قاعدة البيانات، ونقاط النهاية المجمّعة للناقل) أكفأ لـ50 عنصرًا منها لـ50 عنصرًا مفردًا.

## الحل

اجعل المستهلك يطلب الرسائل صراحة. يشغّل المستهلك حلقة: اطلب من القناة ما يصل إلى N رسالة، وانتظر وقتًا محدودًا إن لم تتوفر أي منها، وعالج ما وصل، وأقرّ بكل رسالة معالجة، وكرّر. وحين يكون المستهلك مشغولًا، فهو ببساطة لا يسأل، فتبقى الرسائل بأمان على القناة.

هذه [تقنية السحب](https://en.wikipedia.org/wiki/Pull_technology) مطبقة على المراسلة. وفي *Enterprise Integration Patterns*، يصفه Gregor Hohpe وBobby Woolf مستهلكًا «يجري استدعاءً صريحًا حين يريد تلقي رسالة»، على النقيض من [المستهلك الموجّه بالأحداث](../المستهلك-الموجّه-بالأحداث/) الذي يستدعي نظام المراسلة شيفرته حين تصل رسالة.

المشاركون:

- **القناة**: عادةً [قناة من نقطة إلى نقطة](../قناة-من-نقطة-إلى-نقطة/) (طابور)، وإن كانت اشتراكات السحب على المواضيع تعمل بالطريقة نفسها.
- **المستطلِع**: الحلقة التي تستدعي الاستلام، وتقرر كم رسالة تطلب، وكم تنتظر.
- **المعالج**: منطق التطبيق الذي يعالج رسالة واحدة أو دفعة.
- **المُقِرّ**: يؤكد المعالجة الناجحة حتى يستطيع الوسيط حذف الرسالة، أو يحررها لإعادة التسليم عند الإخفاق.

أنفع تحسين منفرد هو [الاستطلاع الطويل](https://en.wikipedia.org/wiki/Push_technology#Long_polling): ينتظر استدعاء الاستلام على جانب الوسيط حتى عدد من الثواني إلى أن تصل رسالة، ثم يعود فورًا. فتحصل على تأخير قريب من الدفع دون طرق طابور فارغ.

## البنية

```mermaid
sequenceDiagram
    participant P as Producer
    participant Q as Queue
    participant C as Polling Consumer
    participant H as Handler
    P->>Q: send(message)
    loop until stopped
        C->>Q: receive(max 10, wait 20s)
        Q-->>C: 0..10 messages
        C->>H: handle(batch)
        H-->>C: results
        C->>Q: acknowledge processed messages
    end
```

يكتب المنتجون إلى الطابور متى شاؤوا. وتطلب حلقة المستهلك دفعة، منتظرةً على جانب الوسيط إن كان الطابور فارغًا. ولا تطلب الحلقة مجددًا إلا بعد أن ينتهي المعالج، فلا يتجاوز عدد الرسائل قيد المعالجة أبدًا ما طلبه المستهلك. والرسائل غير المُقرّة تصبح مرئية مجددًا بعد مهلة ويُعاد تسليمها.

## مثال

يقرأ هذا المستهلك طلبات الملصقات من Amazon Simple Queue Service (SQS) باستخدام AWS SDK for JavaScript v3. يستطلع طويلًا، ويعالج الرسائل بتزامن محدود، ويحذف الناجحة، ويتراجع حين يكون الناقل محملًا فوق طاقته، ويتوقف بنظافة عند الإيقاف.

```typescript
import {
  SQSClient,
  ReceiveMessageCommand,
  DeleteMessageBatchCommand,
  type Message,
} from "@aws-sdk/client-sqs";

interface LabelRequest {
  parcelId: string;
  carrier: "ups" | "dhl" | "fedex";
  weightGrams: number;
  destinationPostcode: string;
}

class CarrierBusyError extends Error {}

interface PollingConsumerOptions {
  queueUrl: string;
  batchSize: number; // SQS allows 1 to 10
  waitTimeSeconds: number; // long polling, up to 20
  visibilityTimeoutSeconds: number;
  backoffMs: number;
}

export class LabelRequestConsumer {
  private stopped = false;
  private readonly abort = new AbortController();

  constructor(
    private readonly sqs: SQSClient,
    private readonly options: PollingConsumerOptions,
    private readonly handle: (request: LabelRequest) => Promise<void>,
  ) {}

  async run(): Promise<void> {
    while (!this.stopped) {
      let messages: Message[];
      try {
        const result = await this.sqs.send(
          new ReceiveMessageCommand({
            QueueUrl: this.options.queueUrl,
            MaxNumberOfMessages: this.options.batchSize,
            WaitTimeSeconds: this.options.waitTimeSeconds,
            VisibilityTimeout: this.options.visibilityTimeoutSeconds,
          }),
          { abortSignal: this.abort.signal },
        );
        messages = result.Messages ?? [];
      } catch (error) {
        if (this.stopped) break;
        console.error("receive failed, retrying", error);
        await sleep(this.options.backoffMs);
        continue;
      }

      if (messages.length === 0) continue; // long poll already waited

      const outcomes = await Promise.allSettled(
        messages.map((m) => this.handle(JSON.parse(m.Body ?? "{}") as LabelRequest)),
      );

      const done = messages.filter((_, i) => outcomes[i].status === "fulfilled");
      if (done.length > 0) {
        await this.sqs.send(
          new DeleteMessageBatchCommand({
            QueueUrl: this.options.queueUrl,
            Entries: done.map((m, i) => ({ Id: String(i), ReceiptHandle: m.ReceiptHandle! })),
          }),
        );
      }

      // Failed messages are left alone; they reappear after the visibility timeout.
      const carrierBusy = outcomes.some(
        (o) => o.status === "rejected" && o.reason instanceof CarrierBusyError,
      );
      if (carrierBusy) await sleep(this.options.backoffMs);
    }
  }

  stop(): void {
    this.stopped = true;
    this.abort.abort(); // cut a pending long poll short
  }
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// Usage
const consumer = new LabelRequestConsumer(
  new SQSClient({ region: "eu-west-1" }),
  {
    queueUrl: "https://sqs.eu-west-1.amazonaws.com/123456789012/label-requests",
    batchSize: 10,
    waitTimeSeconds: 20,
    visibilityTimeoutSeconds: 60,
    backoffMs: 5_000,
  },
  async (request) => {
    const response = await fetch("https://carrier-gateway.internal/labels", {
      method: "POST",
      headers: { "content-type": "application/json", "idempotency-key": request.parcelId },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 429) throw new CarrierBusyError("carrier rate limit");
    if (!response.ok) throw new Error(`label creation failed: ${response.status}`);
  },
);

process.once("SIGTERM", () => consumer.stop());
await consumer.run();
```

بضعة تفاصيل تحمل النمط. يحد حجم الدفعة التزامن بعشرة استدعاءات للناقل لكل عملية، مهما عمق الطابور. وانتظار العشرين ثانية يعني أن المستهلك الخامل يجري نحو ثلاثة طلبات في الدقيقة بدلًا من الآلاف. ويجب أن تتجاوز مهلة الرؤية (60 ثانية) بارتياح زمن معالجة دفعة، وإلا تعاود رسالة بطيئة الظهور وتُعالج مرتين؛ ويجعل مفتاح تساوي القوى ذلك غير ضار. وحين يقول الناقل «أبطئ»، ينتظر المستهلك ببساطة قبل أن يسأل مجددًا، وهذا [الضغط العكسي](../الضغط-العكسي/) في أبسط أشكاله.

## متى تستخدمه

- حين يكون للمستهلك حد سعة صارم (واجهة برمجية محدودة المعدل، أو مجمع اتصالات قاعدة بيانات صغير، أو جهاز أحادي الخيط) ويجب ألا يُغمر.
- حين تريد معالجة بالدفعات: إدراجات مجمّعة، أو استدعاءات واجهات برمجية مجمّعة، أو مهام دورية تفرغ ما تراكم.
- حين ينبغي أن يبدأ الاستهلاك ويتوقف وفق جدول المستهلك، مثل مطابقة ليلية تفرغ طابورًا وتخرج.
- حين يكون الوسيط أو البروتوكول قائمًا على السحب بالتصميم، كما في Apache Kafka، أو Amazon SQS، أو اشتراكات السحب في Google Cloud Pub/Sub.
- حين تشغّل عمالًا قصيري العمر (مهام cron، أو استدعاءات بلا خوادم، أو حاويات دفعات) لا تستطيع الاحتفاظ باشتراك دفع طويل العمر.

## متى لا تستخدمه

- حين يجب أن يكون التأخير منخفضًا جدًا والحركة ثابتة؛ فـ[المستهلك الموجّه بالأحداث](../المستهلك-الموجّه-بالأحداث/) القائم على الدفع يتجنب رحلة الاستطلاع.
- حين ستستطلع بمهل قصيرة لأن الوسيط يفتقد الاستطلاع الطويل. فحلقات الاستطلاع الضيقة تهدر المعالج، وعلى الخدمات المسعّرة لكل طلب، المال.
- حين يقدّم إطار العمل الذي تستخدمه مسبقًا حاوية مستمعين مُدارة بحدود جلب مسبق. فكتابة حلقتك تكرر عملًا يؤديه جيدًا.
- حين لا يكون المصدر قناة رسائل أصلًا، مثل جدول قاعدة بيانات تستطلعه بحثًا عن تغييرات. ففكّر في [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/) بدلًا من استطلاع جدول.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يتحكم المستهلك في الإنتاجية؛ يستحيل أن يُجتاح | يضيف تأخيرًا بين الوصول والمعالجة، حتى فترة الاستطلاع |
| تجميع طبيعي في دفعات وتحكم بسيط في التدفق | تكلّف الاستطلاعات الفارغة طلبات، ومعالجًا، وأحيانًا مالًا |
| سهل الإيقاف المؤقت، أو التوقف، أو التشغيل وفق جدول | منطق الحلقة، والتراجع، والإيقاف مسؤوليتك |
| يعمل مع العمليات قصيرة العمر والدوال بلا خوادم | يربط الاستلام الحاجب خيطًا أو اتصالًا أثناء انتظاره |
| نموذج ذهني بسيط: حلقة واحدة، ومكان واحد للاستدلال على التزامن | تسبب المهل المختارة بسوء معالجة مكررة أو استعادة بطيئة |

التوتر المحوري بين الاستجابة والكفاءة. استطلع كثيرًا فتتفاعل سريعًا لكنك تدفع لطلبات فارغة كثيرة؛ واستطلع نادرًا فتوفر الموارد لكنك تترك الرسائل منتظرة. ويزيل الاستطلاع الطويل أغلب ذلك التوتر، لأن الوسيط يُبقي الطلب مفتوحًا حتى تظهر رسالة، ففضّله حيثما دعمه الوسيط. وما يبقى اختيار حجم الدفعة: الدفعات الأكبر تحسّن الإنتاجية وتوزّع الكلفة الإضافية، بينما الدفعات الأصغر تقلل التأخير ونطاق ضرر الدفعة المخفقة.

## ملاحظات التنفيذ

- **اضبط دائمًا وقت انتظار.** الاستلام بلا انتظار على طابور فارغ يعود فورًا؛ وفي حلقة، يصبح ذلك دورانًا [بانتظار مشغول](https://en.wikipedia.org/wiki/Busy_waiting). وإن لم يكن لدى الوسيط استطلاع طويل، فنم بتراجع بعد الاستطلاعات الفارغة.
- **حدّد مهلة الرؤية أو القفل وفق العمل.** يجب أن تتجاوز المهلة أبطأ دفعة واقعية. وللمهام الطويلة، مدّدها أثناء عملك (`ChangeMessageVisibility` في SQS، وتجديد القفل في Azure Service Bus).
- **أقرّ بعد المعالجة، لا قبلها أبدًا.** الإقرار أولًا يحوّل أي انهيار إلى رسالة ضائعة. والإقرار بعدها يعني تسليمًا مرة واحدة على الأقل، فاقرن المستهلك بـ[المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/).
- **عالج الرسائل السامة.** الرسالة التي تخفق دائمًا ستعاود الظهور إلى الأبد. عُدّ التسليمات وانقلها إلى [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/) بعد بضع محاولات؛ وتستطيع أغلب الوسطاء فعل هذا نيابة عنك.
- **أوقف برشاقة.** توقف عن الاستطلاع، ودع الرسائل قيد المعالجة تنتهي أو حرّرها، ثم اخرج. وأجهض استطلاعًا طويلًا معلقًا بدلًا من الانتظار حتى 20 ثانية.
- **توسّع بإضافة مستطلِعين.** عدة مستهلكين بالاستطلاع على الطابور نفسه يصبحون [المستهلكون المتنافسون](../المستهلكون-المتنافسون/)، ويوازن الطابور العمل بينهم تلقائيًا.
- **اختبر الحلقة بقناة مزيفة.** احقن العميل حتى تستطيع الاختبارات إعادة دفعات مكتوبة مسبقًا، واستطلاعات فارغة، وأخطاء، وتأكيد الإقرارات.

## استخدامات معروفة

- لا يكشف Amazon SQS إلا واجهة برمجية للسحب (`ReceiveMessage` باستطلاع طويل حتى 20 ثانية)؛ وحتى تكامل AWS Lambda مع SQS مستطلِع مُدار يستدعيها نيابة عنك.
- مستهلك Apache Kafka قائم على السحب: تستدعي التطبيقات `poll()` في حلقة، ويشرح توثيق تصميم Kafka لماذا اختير السحب على الدفع.
- يقدّم Google Cloud Pub/Sub اشتراكات سحب بجانب الدفع والسحب المتدفق.
- يوفر Spring Integration نقطة نهاية `PollingConsumer` يقودها مستطلِع قابل للتهيئة.
- تقدّم Jakarta Messaging (سابقًا JMS) `receive()` و`receive(timeout)` المتزامنتين على مستهلكي الرسائل.
- ينفذ Apache Camel النمط عبر دعمه للمستهلك بالاستطلاع.

## أنماط ذات صلة

- [المستهلك الموجّه بالأحداث](../المستهلك-الموجّه-بالأحداث/): البديل القائم على الدفع، حيث يستدعي نظام المراسلة شيفرتك.
- [المستهلكون المتنافسون](../المستهلكون-المتنافسون/): ما تحصل عليه حين يقرأ عدة مستهلكين بالاستطلاع الطابور نفسه.
- [نقطة نهاية الرسائل](../نقطة-نهاية-الرسائل/): الفكرة العامة لاتصال التطبيق بقناة؛ والمستهلك بالاستطلاع نوع منها.
- [قناة من نقطة إلى نقطة](../قناة-من-نقطة-إلى-نقطة/): الطابور الذي يقرؤه المستهلك بالاستطلاع عادةً.
- [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/): يعتمد على مستهلكين يسحبون بوتيرتهم بينما يمتص الطابور الدفقات.
- [الضغط العكسي](../الضغط-العكسي/): يطبّق المستهلك بالاستطلاع الضغط العكسي ضمنيًا بعدم طلب المزيد.
- [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/): يجعل إعادات التسليم التي ينتجها الاستطلاع مرة واحدة على الأقل آمنة.
- [العميل المعاملاتي](../العميل-المعاملاتي/): يلف الاستلام، والمعالجة، والإقرار في معاملة واحدة.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. الفصل 10، «Messaging Endpoints».
- Gregor Hohpe وBobby Woolf، «Polling Consumer»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/PollingConsumer.html>
- Amazon Web Services، «Amazon SQS short and long polling»، دليل مطوري Amazon SQS. <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-short-and-long-polling.html>
- Amazon Web Services، «Amazon SQS visibility timeout»، دليل مطوري Amazon SQS. <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html>
- توثيق Apache Kafka، «Design». <https://kafka.apache.org/documentation/#design>
- Google Cloud، «Pull subscriptions»، توثيق Pub/Sub. <https://cloud.google.com/pubsub/docs/pull>
- توثيق مرجع Spring Integration، «Polling Consumer». <https://docs.spring.io/spring-integration/reference/polling-consumer.html>
- توثيق Apache Camel، «Polling Consumer». <https://camel.apache.org/components/latest/eips/polling-consumer.html>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017. يناقش الفصل 11 وسطاء الرسائل والتحكم في تدفق المستهلك.
- ويكيبيديا، «Polling (computer science)». <https://en.wikipedia.org/wiki/Polling_(computer_science)>
