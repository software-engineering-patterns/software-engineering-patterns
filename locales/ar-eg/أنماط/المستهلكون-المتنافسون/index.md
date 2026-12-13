---
title: المستهلكون المتنافسون
slug: المستهلكون-المتنافسون
category: enterprise-integration
kind: pattern
summary: شغّل عدة مستهلكين على قناة نقطة إلى نقطة نفسها حتى يتشاركوا العمل، فتُعالج كل رسالة بواحد منهم فقط.
aliases:
  - المستهلكون المتنافسون
  - مجمع العمال
  - طابور العمل
  - مجموعة المستهلكين
  - Competing Consumers
  - Worker Pool
  - Work Queue
  - Consumer Group
tags:
  - messaging
  - scalability
  - queues
  - integration
  - eip
related:
  - قناة-من-نقطة-إلى-نقطة
  - المستهلك-بالاستطلاع
  - المستهلك-الموجّه-بالأحداث
  - مُرسِل-الرسائل
  - موازنة-الحمل-عبر-الطوابير
  - المستقبِل-متساوي-القوى
  - القافلة-المتسلسلة
  - طابور-الأولوية
---
# المستهلكون المتنافسون

## ملخص

المستهلكون المتنافسون عدة مستقبِلين مستقلين متصلين بـ[قناة من نقطة إلى نقطة](../قناة-من-نقطة-إلى-نقطة/) واحدة. تسلّم القناة كل رسالة إلى واحد منهم بالضبط، فإضافة مستهلكين تضيف إنتاجية، وفقدان واحد لا يفعل إلا إبطاء النظام. وهي الطريقة المعيارية لتوسيع معالجة الرسائل أفقيًا ولإبقاء المعالجة جارية حين يخفق عمال منفردون.

## أسماء أخرى

مجمع العمال (Worker Pool)، وطابور العمل (Work Queue). والمكافئ في Apache Kafka مجموعة المستهلكين (consumer group)؛ وفي NATS مجموعة الطابور (queue group).

## الغرض

معالجة الرسائل من قناة واحدة بتزامن بواسطة عدة مستهلكين، حتى تتوسع الإنتاجية مع عدد المستهلكين ولا يوقف إخفاق أي مستهلك المعالجة.

## المشكلة

تولّد منصة محاسبة فواتير PDF في نهاية الشهر. وفي آخر يوم عمل، يطلق العملاء نحو 400,000 تصيير فاتورة في بضع ساعات. ويحمّل كل تصيير بنود الحساب، ويخطط المستند، ويرفع ملف PDF إلى تخزين الكائنات، مستغرقًا بين ثانية وخمس ثوانٍ.

تعالج عملية عاملة واحدة على آلة واحدة نحو 1,500 فاتورة في الساعة. وبذلك المعدل، ستستغرق نهاية الشهر أكثر من عشرة أيام. وجعل العامل الوحيد متعدد الخيوط يساعد حتى تنفد معالجات الآلة وذاكرتها، ثم تعود المشكلة، مع خطر إضافي أنه إن ماتت تلك الآلة الوحيدة، توقفت الفوترة كليًا.

يحتاج الفريق أن يلقي بآلات أكثر على العمل أثناء الذروة وأقل أثناء الأسابيع الهادئة، دون أن يعرف المنتجون أو يكترثوا بعدد العمال الموجودين، ودون أن تُصيَّر أي فاتورة مرتين أو تُتخطى.

## السياق والقوى المؤثرة

- **يتفاوت الحمل.** قد تكون الذروات 50 ضعف الأساس، ودفع ثمن سعة الذروة طوال الشهر هدر.
- **ينبغي ألا يعرف المنتجون المستهلكين.** ينبغي أن ترسل خدمة الفوترة «صيّر الفاتورة 2024-11-00042» دون اختيار أي عامل يقوم بذلك.
- **يجب أن تُنجز كل مهمة مرة واحدة.** عاملان يصيّران الفاتورة نفسها ويرسلانها بالبريد علة ظاهرة.
- **يخفق العمال.** تُعاد تشغيل الآلات، وتُطرح عمليات النشر، وتُطرد الحاويات؛ ويجب ألا يضيع العمل الجاري.
- **بعض العمل يجب أن يبقى مرتبًا.** قد تحتاج التحديثات على الحساب نفسه التطبيق بالتتابع، وهو ما يهدده التوازي.
- **للأنظمة اللاحقة حدود.** خمسون عاملًا قد يغمرون قاعدة بيانات كانت مرتاحة مع خمسة.

## الحل

أنشئ عدة مستهلكين على قناة نقطة إلى نقطة واحدة ودع نظام المراسلة يقرر أي مستهلك يتلقى كل رسالة. ويلخصه Hohpe وWoolf هكذا: «أنشئ عدة مستهلكين متنافسين على قناة واحدة حتى يستطيع المستهلكون معالجة رسائل متعددة بتزامن».

تتولى القناة التنسيق. المستهلك الذي يأخذ رسالة يحتجزها تحت قفل أو إيجار (يُسمى مهلة الرؤية، أو peek-lock، أو التسليم غير المُقرّ بحسب الوسيط). فإن أقرّ المستهلك، أُزيلت الرسالة. وإن انهار أو انتهى الإيجار، صارت الرسالة متاحة لمستهلك آخر. ولا يتحدث المستهلكون إلى بعضهم أبدًا؛ إنما يتنافسون عبر القناة فقط.

ملاحظتان تُبقيان الفكرة صادقة. أولًا، لا تعمل إلا على دلالات نقطة إلى نقطة: صل عدة مستهلكين بـ[قناة النشر والاشتراك](../قناة-النشر-والاشتراك/) فيحصل كلٌّ على نسخته، ما يضاعف العمل بدلًا من تقسيمه. ثانيًا، الضمان مرة واحدة على الأقل، لا مرة واحدة بالضبط: قد ينهي مستهلك العمل وينهار قبل الإقرار، فيعيده مستهلك آخر.

المشاركون:

- **المنتج**: يرسل الرسائل إلى القناة، غير مدرك لعدد المستهلكين الموجودين.
- **القناة**: طابور (أو سجل مقسّم) يعيّن كل رسالة لمستهلك واحد ويعيد التسليم عند الإخفاق.
- **المستهلكون**: عمال متطابقون عديمو الحالة، كلٌّ منهم [المستهلك بالاستطلاع](../المستهلك-بالاستطلاع/) أو [المستهلك الموجّه بالأحداث](../المستهلك-الموجّه-بالأحداث/).
- **المُوسِّع** (اختياري): يعدّل عدد المستهلكين بناءً على عمق الطابور أو عمر الرسائل.

## البنية

```mermaid
flowchart LR
    P1[Billing service] --> Q[(invoice-render queue)]
    P2[Admin re-send tool] --> Q
    Q -->|message 1| W1[Worker A]
    Q -->|message 2| W2[Worker B]
    Q -->|message 3| W3[Worker C]
    S[Autoscaler] -. reads queue depth .-> Q
    S -. adds or removes .-> W3
```

يكتب المنتجون إلى طابور واحد. وتذهب كل رسالة إلى أي عامل يطلب أولًا أو لديه سعة متاحة. ويراقب المُوسِّع التلقائي المتأخرات ويغيّر عدد العمال. ولا يتغير شيء في المنتجين حين يأتي العمال ويذهبون.

## مثال

يصيّر العامل أدناه الفواتير. وهو مكتوب مقابل واجهة طابور صغيرة، فتعمل الشيفرة نفسها على Amazon SQS، أو Azure Service Bus، أو RabbitMQ عبر محوّل رقيق. شغّل قدر ما تشاء من النسخ؛ فالطابور يجعلها تتنافس، وهذا شكل من [موازنة الحمل](https://en.wikipedia.org/wiki/Load_balancing_(computing)) لا يحتاج موازن حمل.

```typescript
interface LeasedMessage<T> {
  id: string;
  body: T;
  deliveryCount: number;
  complete(): Promise<void>; // delete from the queue
  abandon(): Promise<void>; // make visible to other consumers again
  deadLetter(reason: string): Promise<void>;
}

interface WorkQueue<T> {
  receive(max: number, waitSeconds: number): Promise<LeasedMessage<T>[]>;
}

interface RenderInvoice {
  invoiceId: string;
  accountId: string;
  period: string; // for example "2024-11"
}

interface ProcessedStore {
  has(key: string): Promise<boolean>;
  mark(key: string, ttlSeconds: number): Promise<void>;
}

const MAX_DELIVERIES = 5;

export class InvoiceRenderWorker {
  private running = true;

  constructor(
    private readonly workerId: string,
    private readonly queue: WorkQueue<RenderInvoice>,
    private readonly processed: ProcessedStore,
    private readonly render: (job: RenderInvoice) => Promise<void>,
    private readonly concurrency = 4,
  ) {}

  async run(): Promise<void> {
    while (this.running) {
      const batch = await this.queue.receive(this.concurrency, 20);
      await Promise.all(batch.map((m) => this.process(m)));
    }
  }

  stop(): void {
    this.running = false;
  }

  private async process(message: LeasedMessage<RenderInvoice>): Promise<void> {
    if (message.deliveryCount > MAX_DELIVERIES) {
      await message.deadLetter("too many failed attempts");
      return;
    }

    // Another worker may already have finished this invoice before crashing.
    const key = `invoice-render:${message.body.invoiceId}`;
    if (await this.processed.has(key)) {
      await message.complete();
      return;
    }

    try {
      await this.render(message.body); // overwrites the same PDF path, so a rare re-render is harmless
      await this.processed.mark(key, 7 * 24 * 3600);
      await message.complete();
      console.log(`${this.workerId} rendered ${message.body.invoiceId}`);
    } catch (error) {
      await message.abandon();
      console.error(`${this.workerId} failed ${message.body.invoiceId}`, error);
    }
  }
}

// How many workers should run? Aim to clear the backlog within a target time.
export function desiredWorkers(params: {
  backlog: number;
  perWorkerPerMinute: number;
  targetMinutes: number;
  min: number;
  max: number;
}): number {
  const needed = Math.ceil(params.backlog / (params.perWorkerPerMinute * params.targetMinutes));
  return Math.min(params.max, Math.max(params.min, needed));
}

// Usage: each container starts one worker.
declare const queue: WorkQueue<RenderInvoice>;
declare const processed: ProcessedStore;
declare function renderAndUpload(job: RenderInvoice): Promise<void>;

const worker = new InvoiceRenderWorker(
  process.env.HOSTNAME ?? "worker-local",
  queue,
  processed,
  renderAndUpload,
);
process.once("SIGTERM", () => worker.stop());
await worker.run();

// 400,000 invoices, 100 per worker per minute, finish within 2 hours, at most 60 workers.
console.log(desiredWorkers({ backlog: 400_000, perWorkerPerMinute: 100, targetMinutes: 120, min: 2, max: 60 }));
// 34
```

لا يحتوي العامل أي شيفرة تنسيق إطلاقًا. لا يسأل أبدًا أي عمال آخرين موجودون، ولا يحتاج إلى ذلك. ويضمن إيجار الطابور ألا يحتجز رسالة إلا عامل واحد في المرة، ويحوّل مخزن المفاتيح المعالجة أغلب التسليمات المكررة إلى بلا أثر. ولا يُكتب المفتاح إلا بعد نجاح التصيير، فيقود الانهيار في منتصف التصيير إلى إعادة محاولة لا إلى فاتورة متخطاة بصمت؛ والنافذة المتبقية (انهيار بين الرفع والتعليم) تكلّف إعادة تصيير واحدة غير ضارة، لأن الرفع يكتب فوق الكائن نفسه. ودالة `desiredWorkers` هي المنطق الذي يطبقه مُوسِّع تلقائي مثل KEDA (Kubernetes Event-driven Autoscaling) أو قاعدة توسيع تلقائي سحابية: وسّع بحسب المتأخرات، واحصر الحد الأقصى لحماية الأنظمة اللاحقة.

## متى تستخدمه

- حين لا يستطيع مستهلك واحد مواكبة معدل الوصول، والعمل لكل رسالة مستقل عن الأخرى.
- حين يكون الحمل متقطعًا وتريد إضافة السعة وإزالتها دون مس المنتجين.
- حين تحتاج التوفر: إن مات عامل، ينبغي أن يواصل الآخرون ويلتقطوا رسائله غير المنتهية.
- حين تكون الرسائل أوامر أو مهامًا (صيّر، وغيّر الحجم، وأرسل، واستورد) ينبغي أن تحدث مرة واحدة، لا إشعارات يحتاجها كل مستمع.
- حين تريد الجمع مع [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/)، تاركًا الطابور يمتص قفزة بينما يصرّفها مجمع محدود من المستهلكين.

## متى لا تستخدمه

- حين يجب معالجة الرسائل بترتيب عام صارم. فالمستهلكون المتوازون يعيدون ترتيب العمل؛ استخدم مستهلكًا واحدًا، أو قسّم بالمفتاح وانظر [القافلة المتسلسلة](../القافلة-المتسلسلة/).
- حين يحتاج كل مستهلك كل رسالة، كما في إبطال الذاكرة المؤقتة أو تغذيات التدقيق. فتلك [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/).
- حين يكون عنق الزجاجة موردًا لاحقًا مشتركًا (قاعدة بيانات واحدة، أو واجهة برمجية واحدة محدودة المعدل). فالمزيد من المستهلكين لا يزيد إلا التنازع؛ أصلح عنق الزجاجة أو طبّق [الخنق](../الخنق/).
- حين يحتاج العمل لأنواع رسائل مختلفة التنسيق داخل عملية واحدة بموارد مشتركة، مثل اتصال واحد أو ذاكرة مؤقتة. فقد يناسب [مُرسِل الرسائل](../مُرسِل-الرسائل/) داخل مستهلك واحد أفضل.
- حين لا يمكن جعل المعالجات متساوية القوى والتكرارات غير مقبولة. فالتسليم مرة واحدة على الأقل سينتج تكرارًا في النهاية.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تتوسع الإنتاجية أفقيًا بإضافة مستهلكين | يضيع ترتيب الرسائل عبر المستهلكين |
| إخفاق مستهلك واحد لا يوقف المعالجة | المعالجة المكررة ممكنة؛ ويجب أن تكون المعالجات متساوية القوى |
| المنتجون غير مدركين لعدد المستهلكين | قد يغمر المستهلكون الكثيرون الأنظمة اللاحقة |
| ملاءمة طبيعية للتوسيع التلقائي بحسب عمق الطابور | قد تُسقط الرسائل السامة العمال مرارًا بلا رسائل ميتة |
| لا شيفرة تنسيق في المستهلكين | أصعب في الاستدلال على أي مستهلك فعل ماذا؛ فيصبح التتبع ومعرّفات الارتباط ضروريين |

التوتر المحوري بين التوازي والترتيب. كل مستهلك تضيفه يزيد الإنتاجية والمرونة، ويزيد أيضًا فرصة معالجة رسالتين مترابطتين في آن أو خارج التسلسل. وتحل أغلب الأنظمة هذا بإبقاء التوازي بين المفاتيح المستقلة والتسلسل داخل المفتاح: يقسّم Kafka بمفتاح الرسالة، ويقدّم Azure Service Bus الجلسات، وتقدّم طوابير Amazon SQS FIFO مجموعات الرسائل. فتقايض قليلًا من التوازي الأقصى بترتيب لكل مفتاح، وهو عادةً الترتيب المهم.

## ملاحظات التنفيذ

- **اجعل المستهلكين متساوي القوى.** استخدم نمط [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/): مخزن رسائل معالجة، أو مفتاح تساوي قوى طبيعي، أو upsert، فتكون إعادة التسليم غير ضارة.
- **اضبط الإيجار.** يجب أن تتجاوز مهلة الرؤية أو القفل زمن المعالجة، وإلا تُسلَّم رسالة عامل بطيء إلى عامل ثانٍ بينما الأول لا يزال مشغولًا. جدّد القفل للمهام الطويلة.
- **احصر الجلب المسبق.** إن جلب كل مستهلك 1,000 رسالة مسبقًا، فقد يكتنز مستهلك واحد الطابور بينما يجلس الآخرون خاملين. أبقِ الجلب المسبق قريبًا من تزامن المستهلك.
- **أرسل الرسائل السامة إلى الرسائل الميتة.** تتبّع عدد التسليمات وانقل الإخفاقات المتكررة إلى [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/) حتى لا تدور رسالة سيئة واحدة عبر كل عامل.
- **اعرف نموذج وسيطك.** في Kafka، يُعيَّن كل قسم لمستهلك واحد في مجموعة، فالموضوع ذو 12 قسمًا يدعم 12 مستهلكًا نشطًا على الأكثر في تلك المجموعة؛ والمستهلكون الإضافيون يجلسون خاملين. والطوابير الكلاسيكية (RabbitMQ، وSQS، وService Bus) بلا سقف كهذا.
- **وسّع بالإشارة الصحيحة.** يعمل عمق الطابور للمهام المتجانسة؛ ويعمل عمر أقدم رسالة أفضل حين تتفاوت أحجام المهام. واضبط حدًا أقصى تتحمله الأنظمة اللاحقة.
- **رتّب الأولوية بطوابير منفصلة.** يخدم المستهلكون المتنافسون الرسائل تقريبًا بترتيب الوصول. وللعمل العاجل، استخدم إعداد [طابور الأولوية](../طابور-الأولوية/) بمستهلكين مخصصين.
- **اختبر بالفوضى.** اقتل العمال في منتصف الرسائل في الاختبارات وتحقق أن كل رسالة تُعالج مرة واحدة على الأقل وأن لا أثر ظاهرًا للتكرارات.

## استخدامات معروفة

- تسلّم Amazon SQS، وطوابير Azure Service Bus، وطوابير RabbitMQ كلها كل رسالة إلى واحد من مستهلكين كثيرين؛ ويعلّم درس «Work Queues» في RabbitMQ هذا الإعداد بالضبط.
- تقسّم مجموعات مستهلكي Apache Kafka أقسام الموضوع بين أعضاء المجموعة.
- توزّع مجموعات الطوابير في NATS كل رسالة على عضو واحد من المجموعة.
- تشغّل أنظمة المهام الخلفية مثل Celery (Python) وSidekiq (Ruby) مجمعات من العمال تتنافس على المهام من وسيط أو Redis.
- يوسّع KEDA عمليات نشر المستهلكين في Kubernetes بناءً على طول الطابور لوسطاء كثيرين.

## أنماط ذات صلة

- [قناة من نقطة إلى نقطة](../قناة-من-نقطة-إلى-نقطة/): دلالات القناة التي تجعل التنافس ممكنًا.
- [المستهلك بالاستطلاع](../المستهلك-بالاستطلاع/) و[المستهلك الموجّه بالأحداث](../المستهلك-الموجّه-بالأحداث/): الطريقتان اللتان يستطيع كل مستهلك متنافس الاستلام بهما.
- [مُرسِل الرسائل](../مُرسِل-الرسائل/): يوزّع الرسائل على المؤدين داخل مستهلك واحد، بدلًا من تنافس مستهلكين منفصلين على القناة.
- [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/): يمتص الطابور القفزات؛ ويصرّفه المستهلكون المتنافسون.
- [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/): الرفيق الذي يجعل التسليمات المكررة آمنة.
- [القافلة المتسلسلة](../القافلة-المتسلسلة/): يستعيد الترتيب لكل مجموعة بين المستهلكين المتنافسين.
- [طابور الأولوية](../طابور-الأولوية/): يعطي الرسائل العاجلة مستهلكيها الخاصين.
- [المستهلك الانتقائي](../المستهلك-الانتقائي/): مستهلكون متنافسون يرشّحون أيضًا الرسائل التي يقبلونها.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. الفصل 10، «Messaging Endpoints».
- Gregor Hohpe وBobby Woolf، «Competing Consumers»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CompetingConsumers.html>
- Microsoft، «Competing Consumers pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/competing-consumers>
- Microsoft، «Queue-Based Load Leveling pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- RabbitMQ، درس «Work Queues» (JavaScript). <https://www.rabbitmq.com/tutorials/tutorial-two-javascript>
- توثيق Apache Kafka، «Introduction: Main Concepts and Terminology». <https://kafka.apache.org/documentation/#intro_concepts_and_terms>
- توثيق NATS، «Queue Groups». <https://docs.nats.io/nats-concepts/core-nats/queue>
- Amazon Web Services، «Amazon SQS visibility timeout»، دليل مطوري Amazon SQS. <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017. يغطي الفصل 11 موازنة الحمل مقابل التوزيع بين المستهلكين.
- ويكيبيديا، «Producer-consumer problem». <https://en.wikipedia.org/wiki/Producer%E2%80%93consumer_problem>
