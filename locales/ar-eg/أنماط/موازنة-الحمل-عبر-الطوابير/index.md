---
title: موازنة الحمل عبر الطوابير
slug: موازنة-الحمل-عبر-الطوابير
category: resilience
kind: pattern
summary: ضع طابورًا دائمًا بين منتجي العمل والخدمة التي تؤديه، فتتكدس الدفقات في الطابور وتصرّفها الخدمة بمعدل ثابت تستطيع تحمّله.
aliases:
  - تسوية الحمل القائمة على الطابور
  - تسوية الحمل
  - التخزين المؤقت بالطابور
  - Queue-Based Load Leveling
  - Load Leveling
  - Queue Buffering
tags:
  - messaging
  - scalability
  - availability
  - cloud
related:
  - المستهلكون-المتنافسون
  - الخنق
  - الضغط-العكسي
  - التخلص-من-الحمل
  - طابور-الأولوية
  - الطلب-والرد-غير-المتزامن
  - قناة-الرسائل-الميتة
  - المستقبِل-متساوي-القوى
---
# موازنة الحمل عبر الطوابير

## ملخص

تضع تسوية الحمل القائمة على الطابور طابورًا دائمًا بين الشيفرة التي تنشئ العمل والخدمة التي تؤديه. يصفّ المنتجون المهام بأسرع ما تصل؛ وتسحبها الخدمة بالمعدل الذي تستطيع معالجته. فتتحول قفزات الحركة إلى طابور أطول مؤقتًا بدلًا من خدمة مثقلة مخفقة.

## أسماء أخرى

تسوية الحمل (Load leveling)، والتخزين المؤقت بالطابور (queue buffering). وفي فهرس مركز معمارية Azure من Microsoft يُسمى النمط «Queue-Based Load Leveling»، وهو الاسم الذي شاع بعد ذلك في الكتب والمقالات التي تتناول أنماط الأنظمة السحابية.

## الغرض

فصل معدل وصول العمل عن معدل معالجته، حتى تنجو خدمة محجّمة للحمل المتوسط من حمل الذروة دون إخفاق أو إسقاط طلبات.

## المشكلة

يحجز متجر إلكتروني المخزون في نظام تخطيط موارد مؤسسة (ERP) قديم في كل مرة يضع فيها عميل طلبًا. وتعالج واجهة ERP البرمجية نحو 40 حجزًا في الثانية قبل أن ترتفع أزمنة استجابتها وتبدأ بإرجاع أخطاء. وفي يوم عادي يرسل المتجر 10 في الثانية. وأثناء تخفيضات خاطفة يرسل 400 في الثانية لعشرين دقيقة.

حين تستدعي خدمة الدفع نظام ERP تزامنيًا، تسوء التخفيضات الخاطفة. يتباطأ ERP، وتنتظره طلبات الدفع، ويمتلئ مجمع اتصالات خدمة الدفع، ويرى العملاء انتهاء مهل، وينقر كثير منهم «ضع الطلب» مجددًا، مضيفين حملًا. وينهار ERP تمامًا، والطلبات التي وصلته صارت في حالة مجهولة. وشراء ERP كبير بما يكفي لـ400 في الثانية سيكلف أكثر بكثير مما تبرره عشرون دقيقة في الشهر، وقد لا يوفره مورّد ERP أصلًا.

والطلبات نفسها لا تحتاج أن تُحجز في الثانية نفسها التي تُوضع فيها. تحتاج أن تُقبل بموثوقية، وتُحجز قريبًا. وتلك الفجوة بين «اقبل» و«نفّذ» هي ما يستغله هذا النمط.

## السياق والقوى المؤثرة

- **الطلب متقطع، والسعة ليست كذلك.** كثيرًا ما يكون للخدمات اللاحقة حدود صلبة: إنتاجية مرخصة، وسقوف اتصالات، وحصص أطراف ثالثة، ونظام قديم أحادي الخيط.
- **التجهيز الزائد للذروة مكلف.** السعة المحجّمة لأسوأ خمس دقائق تبقى خاملة بقية الشهر، وبعض الأنظمة لا تستطيع التوسع أصلًا.
- **الاقتران التزامني ينشر الحمل الزائد.** حين ينتظر المستدعي، يصبح بطء المستدعى بطء المستدعي، ثم بطء مستدعي المستدعي.
- **بعض العمل يمكن تأجيله.** مهام كثيرة (الحجوزات، والبريد، والتقارير، والصور المصغرة) مقبولة بعد ثوانٍ أو دقائق، طالما لا تُفقد.
- **تُخفي الطوابير المشكلات.** الطابور الذي ينمو إلى الأبد انقطاع بالحركة البطيئة؛ ولا يزال يجب أن يقل معدل الوصول عن معدل الخدمة في المتوسط.
- **يغيّر اللاتزامن الواجهة.** لم يعد المستدعي يحصل على النتيجة في استجابته ويحتاج طريقة أخرى لمعرفة النتيجة.

## الحل

أدخل [طابور رسائل](https://en.wikipedia.org/wiki/Message_queue) بين منتجي المهام والخدمة. يرسل المنتجون رسالة تصف كل مهمة ويعودون فورًا. ويقرأ مستهلك الرسائل بمعدل مضبوط، محدود عادةً بتزامن ثابت أو ميزانية طلبات في الثانية تطابق السعة المستدامة للخدمة، ويستدعي الخدمة. ويمتص الطابور الفرق بين معدلي الوصول والمعالجة.

المشاركون:

- **المنتج**: يقبل العمل، ويتحقق منه، ويكتب رسالة إلى الطابور، ويُقرّ بالاستلام لمستدعيه (كثيرًا بـ`202 Accepted` في HTTP وموقع للحالة).
- **الطابور**: تخزين دائم يحمل الرسائل حتى يُقرّ بها مستهلك. ويوفر تسليمًا مرة واحدة على الأقل، ومهلة رؤية حتى تُعاد رسالة مستهلك منهار، ووجهة رسائل ميتة للرسائل التي تواصل الإخفاق.
- **المستهلك**: يسحب الرسائل، ويستدعي الخدمة، ويُقرّ بالنجاح. وتزامنه هو مقبض التسوية.
- **الخدمة**: المورد المقيد المحمي.
- **مخزن الحالة** (اختياري): يسجل نتائج المهام حتى يستطيع مستدعو المنتجين استطلاع النتائج، كما في [الطلب والرد غير المتزامن](../الطلب-والرد-غير-المتزامن/).

كيف يختلف هذا عن جيرانه مهم، لأنها كثيرًا ما تُجمع:

- يضيف [المستهلكون المتنافسون](../المستهلكون-المتنافسون/) مستهلكين لتصريف طابور *أسرع*. وتسقّف تسوية الحمل الاستهلاك لتصريفه *لا أسرع مما تتحمل الخدمة*. ويستطيع الطابور نفسه فعل الاثنين، مع موسّع تلقائي محدود بحد الخدمة.
- يرفض [الخنق](../الخنق/) و[تحديد المعدل](../تحديد-المعدل/) الطلبات الزائدة أو يؤخرانها عند الباب الأمامي. وتقبلها تسوية الحمل وتؤجل العمل.
- يبطئ [الضغط العكسي](../الضغط-العكسي/) المنتج. ولا تفعل تسوية الحمل ذلك عمدًا، حتى حدود الطابور.
- يُسقط [التخلص من الحمل](../التخلص-من-الحمل/) العمل تحت الحمل الزائد. وتخزنه تسوية الحمل، ولا تُسقط إلا حين يكبر المتراكم نفسه جدًا.

## البنية

```mermaid
flowchart LR
    C1[Checkout instance 1] -->|enqueue| Q[(Reservation queue)]
    C2[Checkout instance 2] -->|enqueue| Q
    C3[Checkout instance 3] -->|enqueue| Q
    Q -->|"at most 4 in flight"| W[Reservation consumer]
    W -->|"~40 req/s"| E[ERP system]
    Q -.->|after 5 failed receives| D[(Dead-letter queue)]
    W -->|outcome| S[(Status store)]
```

تصفّ نسخ خدمة الدفع رسالة واحدة لكل طلب، بأي معدل ينتجه العملاء. ويُبقي المستهلك عددًا ثابتًا من الحجوزات قيد التنفيذ، ما يسقّف الحمل على ERP. وأثناء التخفيضات الخاطفة ينمو الطابور؛ وبعدها يشق المستهلك طريقه عبره. وتنتقل الرسائل التي تخفق مرارًا إلى [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/) للفحص بدلًا من سد الطابور.

## مثال

تعتمد شيفرة التطبيق على واجهة طابور صغيرة. وتوفر خدمات الطوابير المُدارة (Amazon SQS، وAzure Queue Storage، وAzure Service Bus، وGoogle Cloud Pub/Sub) والوسطاء (RabbitMQ) كلها العمليات التي تحتاجها: الإرسال، والاستلام بمهلة رؤية، والإقرار، وإعادة التسليم المؤجلة. ويُهيأ حد إعادة التسليم وطابور الرسائل الميتة على الطابور نفسه.

```typescript
export interface QueueMessage<T> {
  id: string;
  body: T;
  sentAt: number;       // epoch ms, set by the queue
  receiveCount: number; // 1 on first delivery
}

export interface WorkQueue<T> {
  send(body: T): Promise<void>;
  receive(waitMs: number): Promise<QueueMessage<T> | undefined>;
  ack(message: QueueMessage<T>): Promise<void>;
  retryLater(message: QueueMessage<T>, delayMs: number): Promise<void>;
  approximateDepth(): Promise<number>;
}

export interface ReserveStock {
  orderId: string;
  lines: { sku: string; quantity: number }[];
}

type ReservationStatus = "pending" | "reserved" | "rejected" | "expired";

export interface StatusStore {
  set(orderId: string, status: ReservationStatus): Promise<void>;
}
```

يتحقق جانب المنتج، ويسجل حالة معلّقة، ويصفّ. ولا يرفض عملًا جديدًا إلا حين يكون المتراكم عميقًا لدرجة لا يمكن تصريفه في وقت معقول، وهذه صورة متعمدة صريحة من [التخلص من الحمل](../التخلص-من-الحمل/) عند حافة الطابور.

```typescript
type SubmitResult =
  | { accepted: true; statusUrl: string }
  | { accepted: false; retryAfterSeconds: number };

export class ReservationIntake {
  constructor(
    private readonly queue: WorkQueue<ReserveStock>,
    private readonly statuses: StatusStore,
    private readonly maxBacklog: number,
  ) {}

  async submit(command: ReserveStock): Promise<SubmitResult> {
    if (command.lines.length === 0) throw new Error("order has no lines");
    if ((await this.queue.approximateDepth()) >= this.maxBacklog) {
      return { accepted: false, retryAfterSeconds: 30 };
    }
    await this.statuses.set(command.orderId, "pending");
    await this.queue.send(command);
    return { accepted: true, statusUrl: `/orders/${command.orderId}/reservation` };
  }
}
```

يشغّل المستهلك عددًا ثابتًا من الحلقات. وذلك العدد، لا معدل الوصول، هو ما يحدد شدة ضرب ERP. وتُنهى الرسائل الأقدم من الموعد النهائي للعمل بدلًا من معالجتها، حتى لا يسبب متراكم ضخم حجوزات بائتة بعد ساعات.

```typescript
export class TransientError extends Error {}

export interface LevelingConsumerOptions {
  concurrency: number; // the leveling knob: matches what the service sustains
  maxAgeMs: number;    // work older than this is no longer useful
  pollWaitMs: number;
}

export class LevelingConsumer<T> {
  constructor(
    private readonly queue: WorkQueue<T>,
    private readonly handle: (body: T) => Promise<void>,
    private readonly onExpired: (body: T) => Promise<void>,
    private readonly options: LevelingConsumerOptions,
  ) {}

  async run(signal: AbortSignal): Promise<void> {
    const loops = Array.from({ length: this.options.concurrency }, () => this.loop(signal));
    await Promise.all(loops);
  }

  private async loop(signal: AbortSignal): Promise<void> {
    while (!signal.aborted) {
      const message = await this.queue.receive(this.options.pollWaitMs);
      if (!message) continue;

      if (Date.now() - message.sentAt > this.options.maxAgeMs) {
        await this.onExpired(message.body);
        await this.queue.ack(message);
        continue;
      }

      try {
        await this.handle(message.body);
        await this.queue.ack(message);
      } catch (error) {
        if (error instanceof TransientError) {
          const delayMs = Math.min(1_000 * 2 ** message.receiveCount, 60_000);
          await this.queue.retryLater(message, delayMs);
        }
        // Other errors: do not ack. The visibility timeout redelivers the message,
        // and the queue moves it to the dead-letter queue after maxReceiveCount.
        console.error(`reservation ${message.id} failed (attempt ${message.receiveCount})`, error);
      }
    }
  }
}
```

التوصيل معًا: تستدعي خدمة الدفع الاستقبال، ويشغّل نشر منفصل المستهلك بتزامن يُبقي ERP عند معدله المستدام تقريبًا. ولأن الرسائل قد تُسلَّم أكثر من مرة، يستخدم استدعاء ERP معرّف الطلب مفتاح عدم تكرار.

```typescript
interface ErpClient {
  reserve(orderId: string, lines: ReserveStock["lines"], idempotencyKey: string): Promise<"ok" | "insufficient-stock">;
}
declare const reservationQueue: WorkQueue<ReserveStock>;
declare const statusStore: StatusStore;
declare const erp: ErpClient;

// In the checkout service:
const intake = new ReservationIntake(reservationQueue, statusStore, 600_000);

export async function placeOrder(orderId: string, lines: ReserveStock["lines"]) {
  return intake.submit({ orderId, lines });
}

// In the reservation worker deployment:
const consumer = new LevelingConsumer<ReserveStock>(
  reservationQueue,
  async ({ orderId, lines }) => {
    const result = await erp.reserve(orderId, lines, orderId);
    await statusStore.set(orderId, result === "ok" ? "reserved" : "rejected");
  },
  async ({ orderId }) => statusStore.set(orderId, "expired"),
  { concurrency: 4, maxAgeMs: 6 * 60 * 60 * 1_000, pollWaitMs: 20_000 },
);

const shutdown = new AbortController();
process.once("SIGTERM", () => shutdown.abort());
await consumer.run(shutdown.signal);
```

مع استغراق كل استدعاء ERP نحو 100 ميلي ثانية، تُبقي أربع حلقات نحو 40 طلبًا في الثانية متدفقة. وتصل طلبات التخفيضات الخاطفة البالغة 480,000 في عشرين دقيقة وتُصرَّف في ما يزيد قليلًا على ثلاث ساعات، مع بقاء ERP عند حمل ثابت سليم طوال الوقت. ويبلغ المتراكم ذروته عند نحو 430,000 رسالة، تحت حد الاستقبال البالغ 600,000، ولا يقترب أي طلب من انتهاء الساعات الست. وإن كان ذلك التأخير غير مقبول للعمل، فقد أخبرك النمط بشيء قيّم: تحتاج سعة ERP أكبر، لا تكاملًا أذكى.

## متى تستخدمه

- حين يكون لخدمة لاحقة حد سعة صلب أو مكلف، والحمل الوارد متقطع.
- حين يمكن إكمال العمل لاتزامنيًا: يحتاج المستدعي معرفة أنه قُبل، لا أنه انتهى.
- حين يكون فقدان مهمة غير مقبول، فإسقاط الحمل الزائد ليس خيارًا.
- حين تريد تحجيم خدمة للحمل المتوسط وامتصاص الذرى برخص في التخزين.
- حين يتطور المنتجون والخدمة، أو يُنشرون، أو يخفقون باستقلال، وتريد أن يواصل أحدهما العمل بينما الآخر معطل لبعض الوقت.

## متى لا تستخدمه

- حين يحتاج المستدعي النتيجة تزامنيًا وسريعًا، مثل عرض سعر أو قرار تفويض. فالطابور يضيف تأخيرًا وتعقيدًا دون مساعدة.
- حين يتجاوز معدل الوصول معدل الخدمة في المتوسط، لا في الذرى فقط. فسينمو الطابور بلا حد؛ وتحتاج سعة أكبر، أو [الخنق](../الخنق/)، أو [التخلص من الحمل](../التخلص-من-الحمل/).
- حين يفقد العمل قيمته سريعًا (تحديثات الموقع الحية، والمزايدات في الوقت الحقيقي). فتصريف متراكم من المهام البائتة جهد مهدر؛ أسقط أو ادمج بدلًا من ذلك.
- حين يُشترط ترتيب عام صارم عبر كل المهام ويجب لذلك أن يكون المستهلك أحادي الخيط. لا تزال التسوية تنجح، لكن كن صادقًا بأن الإنتاجية مسقوفة عند واحد.
- حين يكون النظام صغيرًا والحمل مسطحًا. فاستدعاء مباشر مع [المهلة](../المهلة/) و[إعادة المحاولة](../إعادة-المحاولة/) أبسط.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تحمي الخدمات المقيدة من الدفقات وتُبقي حملها ثابتًا | تضيف تأخيرًا: تنتظر المهام في الطابور أثناء الذرى |
| تحجّم السعة للحمل المتوسط لا للذروة | تغيّر الواجهة إلى لاتزامنية؛ ويحتاج المستدعون استطلاع حالة أو إشعارات |
| يبقى المنتجون مستجيبين ومتاحين بينما الخدمة بطيئة أو معطلة | تتطلب معالجة متساوية القوى لأن التسليم مرة واحدة على الأقل |
| الطابور الدائم يعني أن العمل المقبول لا يُفقد | مكوّن إضافي للتشغيل، والمراقبة، والدفع |
| تفصل نشر المنتجين والمستهلكين وإخفاقهم | قد يُخفي متراكم متنامٍ انقطاعًا حتى تتأخر النتائج ساعات |

التوتر المحوري بين امتصاص الحمل وإخفاء الحمل الزائد. يجعل الطابور الخدمة تبدو سليمة من الخارج حتى حين تتأخر بلا أمل. ويعطي [قانون ليتل](https://en.wikipedia.org/wiki/Little%27s_law) الرؤية الصادقة: متوسط الانتظار يساوي المتراكم مقسومًا على الإنتاجية. راقب عمر أقدم رسالة، لا عمق الطابور فقط، وقرر مسبقًا كم يجوز أن يقدم العمل قبل أن تُنهيه أو تكف عن قبول المزيد. فالطابور مخزن للذرى، لا بديل عن السعة.

## ملاحظات التنفيذ

- **نبّه على عمر الرسائل.** يخبرك العمق كم من العمل ينتظر؛ ويخبرك عمر أقدم رسالة كم أنت متأخر. استدعِ المناوب بناءً على العمر.
- **صمّم للتسليم مرة واحدة على الأقل.** سيرى المستهلكون تكرارات بعد الانهيارات ومهل الرؤية. استخدم [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/) أو مفاتيح عدم تكرار على الاستدعاءات اللاحقة.
- **هيّئ طابور رسائل ميتة.** بدونه، تُعاد محاولة الرسالة السامة إلى الأبد وتهدر حصة من سعتك المحدودة بعناية. وجّهها إلى [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/) بعد بضع محاولات.
- **حُدّ المتراكم وأنهِ العمل البائت.** تصف مقالة Amazon Builders' Library عن متراكمات الطوابير كيف يحوّل متراكم يستغرق ساعات لتصريفه انقطاعًا قصيرًا إلى طويل. فمدة صلاحية لكل رسالة، وحد أقصى للمتراكم عند الاستقبال، يُبقيان الاستعادة محدودة.
- **اختر آلية تسوية.** يتكيف التزامن الثابت تلقائيًا مع تأخير الخدمة. ويعطي حد المعدل بدلو الرموز معدل طلبات دقيقًا. وتستخدم فرق كثيرة الاثنين: التزامن حدًا أساسيًا وسقف المعدل حارسًا.
- **وسّع المستهلكين تلقائيًا ضمن حدود.** توسيع المستهلكين على عمق الطابور جيد، طالما يطابق الحد الأقصى حد الخدمة اللاحقة. وإلا تكون قد أعدت بناء الحمل الزائد الأصلي بخطوات إضافية.
- **استخدم الأولويات حين لا يتساوى كل العمل.** إن كان يجب أن تقفز بعض المهام الطابور، استخدم [طابور الأولوية](../طابور-الأولوية/) أو طوابير منفصلة لكل فئة.
- **مهلة رؤية أطول من زمن المعالجة.** إن كانت قصيرة جدًا، تُعاد رسالة مستهلك بطيء لكن سليم إلى مستهلك آخر وهي لا تزال قيد التنفيذ.

## استخدامات معروفة

- Amazon SQS أمام دوال AWS Lambda أو أساطيل العمال، مع إعداد التزامن الأقصى لمصدر الأحداث مقبضًا للتسوية.
- طوابير Azure Queue Storage وAzure Service Bus أمام Azure Functions أو أدوار العمال، كما يصف نمط Azure Architecture Center.
- طوابير العمل في RabbitMQ بحد جلب مسبق للمستهلك، يسقّف كم رسالة غير مُقرّ بها يحمل كل مستهلك.
- أنظمة المهام الخلفية مثل Sidekiq وCelery وBullMQ، التي تحفظ المهام وتشغّلها عبر مجمعات عمال ثابتة الحجم.
- خطوط المدفوعات والطلبات عمومًا، حيث يُفصل قبول الطلب عن خطوات التنفيذ التي تستدعي أنظمة شركاء أبطأ.

## أنماط ذات صلة

- [المستهلكون المتنافسون](../المستهلكون-المتنافسون/): مستهلكون متعددون على طابور واحد لزيادة الإنتاجية؛ اقرنه بالتسوية بتسقيف عدد المستهلكين.
- [الخنق](../الخنق/): يضبط كم يجوز لمستهلك أو مستأجر أن يستخدم؛ وتؤجل التسوية العمل بدلًا من رفضه.
- [الضغط العكسي](../الضغط-العكسي/): يدفع الإبطاء صعودًا؛ البديل حين لا يمكن تأجيل العمل إلى أجل غير مسمى.
- [التخلص من الحمل](../التخلص-من-الحمل/): ما يُفعل حين يكبر المتراكم نفسه جدًا.
- [طابور الأولوية](../طابور-الأولوية/): يتيح للمهام العاجلة تجاوز متراكم طويل.
- [الطلب والرد غير المتزامن](../الطلب-والرد-غير-المتزامن/): كيف يعرف المستدعون نتيجة العمل المصفوف.
- [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/): حيث تذهب الرسائل حين تواصل المعالجة الإخفاق.
- [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/): يجعل التسليم مرة واحدة على الأقل آمنًا.

## المراجع وقراءات إضافية

- Microsoft، «Queue-Based Load Leveling pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- Microsoft، «Competing Consumers pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/competing-consumers>
- Microsoft، «Priority Queue pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/priority-queue>
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. <https://www.enterpriseintegrationpatterns.com/>
- David Yanacek، «Avoiding insurmountable queue backlogs»، Amazon Builders' Library. <https://aws.amazon.com/builders-library/avoiding-insurmountable-queue-backlogs/>
- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 21، «Handling Overload». <https://sre.google/sre-book/handling-overload/>
- Amazon Web Services، «Using Lambda with Amazon SQS»، AWS Lambda Developer Guide. <https://docs.aws.amazon.com/lambda/latest/dg/with-sqs.html>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017، الفصل 11، «Stream Processing». <https://dataintensive.net/>
