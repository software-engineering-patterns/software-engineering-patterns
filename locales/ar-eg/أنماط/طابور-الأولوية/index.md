---
title: طابور الأولوية
slug: طابور-الأولوية
category: cloud
kind: pattern
summary: عالج الرسائل العاجلة قبل الروتينية بإعطاء الطلبات أولوية وجعل المستهلكين يأخذون العمل الأعلى أولوية أولًا.
aliases:
  - طابور الأولويات
  - الطابور ذو الأولوية
  - حارات الأولوية
  - Priority Queue
  - Prioritized Queue
  - Priority Lanes
tags:
  - messaging
  - scheduling
  - quality-of-service
  - scalability
related:
  - موازنة-الحمل-عبر-الطوابير
  - المستهلكون-المتنافسون
  - الخنق
  - التخلص-من-الحمل
  - الموجّه-القائم-على-المحتوى
  - التوسع-التلقائي
  - القافلة-المتسلسلة
---
# طابور الأولوية

## ملخص

يتيح طابور الأولويات للعمل المهم تخطي الصف. يحمل كل طلب أولوية، ويأخذ المستهلكون الطلبات الأعلى أولوية قبل الأدنى، إما من طابور واحد يُبقيه الوسيط مرتبًا أو من طوابير منفصلة لكل مستوى أولوية. والنتيجة أن دفقة من العمل الروتيني لا تستطيع تأخير الطلبات الأهم.

## أسماء أخرى

الطابور ذو الأولوية (Prioritized queue). وفي تصاميم الطوابير المتعددة، كثيرًا ما تُسمى الطوابير المنفصلة حارات الأولوية (priority lanes) أو الطبقات (tiers).

## الغرض

إعطاء فئات العمل اللاتزامني المختلفة مستويات خدمة مختلفة، حتى تُعالج الطلبات عالية الأولوية سريعًا حتى حين يكون النظام مشغولًا بعمل أدنى أولوية.

## المشكلة

تشغّل شركة لوجستيات خدمة خلفية تولّد ملصقات الشحن. تصل الطلبات على طابور من ثلاثة مصادر: تدفق الدفع، حيث ينتظر عميل تأكيدًا؛ والمستودع، الذي يعيد طباعة الملصقات التالفة لطرود على الحزام الناقل أصلًا؛ ودفعة ليلية تولّد مسبقًا ملصقات 200,000 طلب اشتراك مجدول.

كل ليلة عند الساعة 1 صباحًا تُلقي مهمة الدفعة 200,000 رسالة على الطابور. ويطحنها العمال بنحو 500 في الدقيقة، فيستغرق تصريف التراكم أكثر من ست ساعات. وعند الساعة 2 صباحًا، يمسح عامل مستودع ملصقًا ممزقًا ويطلب إعادة طباعة. فيقبع ذلك الطلب خلف نحو 170,000 رسالة دفعة، ويفوت الطرد الشاحنة. والعميل الذي يدفع عند الساعة 3 صباحًا ينتظر ساعات لتأكيد يستغرق عادةً ثوانٍ.

الطابور العادي [الداخل أولًا يخرج أولًا (FIFO)](https://en.wikipedia.org/wiki/FIFO_(computing_and_electronics)): يعامل كل رسالة عاجلة بالقدر نفسه. وإضافة العمال تساعد، لكنك ستحتاج سعة كافية لتصريف أسوأ دفقة فورًا، وستبقى تلك السعة خاملة معظم اليوم. ما تريده فعلًا أن تتخطى إعادة الطباعة والدفع الدفعة.

## السياق والقوى المؤثرة

- **ليس كل العمل عاجلًا بالقدر نفسه.** لبعض الطلبات شخص ينتظر، أو عقد بموعد نهائي، أو مال مرتبط؛ وأخرى تستطيع الانتظار ساعات.
- **السعة محدودة ومكلفة.** تجهيز أسوأ دفقة بأقصى سرعة لكل فئة عمل هدر.
- **الدفقات غير متساوية.** كثيرًا ما يصل العمل منخفض الأولوية في دفعات كبيرة ستُغرق طابور FIFO مشتركًا.
- **التجويع خطر حقيقي.** إن لم يتوقف العمل عالي الأولوية أبدًا، قد لا يعمل العمل منخفض الأولوية إطلاقًا.
- **تختلف الوسطاء.** بعض وسطاء الرسائل يرتبون بالأولوية أصيلًا؛ وكثير من الطوابير السحابية لا تفعل، ولا توفر إلا FIFO أو ترتيبًا بأفضل جهد.
- **يجب أن تكون الأولوية جديرة بالثقة.** إن استطاع أي منتج تعليم كل شيء عاجلًا، تفقد الأولوية أي معنى.

## الحل

أرفق أولوية بكل رسالة واجعل المستهلكين يفضلون الأولويات الأعلى. هناك تنفيذان شائعان.

**طابور واحد بترتيب الأولوية.** يُبقي الوسيط الرسائل مرتبة بالأولوية، فيتلقى المستهلك دائمًا أعجل رسالة متاحة. وداخليًا هذا هيكل البيانات الكلاسيكي [طابور الأولويات](https://en.wikipedia.org/wiki/Priority_queue)، عادةً كومة. وهو بسيط للمنتجين والمستهلكين، لكنه يتطلب دعم الوسيط، ومعظم الوسطاء لا تقارب الترتيب الصارم إلا تقريبًا تحت التزامن.

**طوابير متعددة، واحد لكل أولوية.** يوجّه المنتجون كل رسالة إلى طابور أولويتها. ثم يعمل المستهلكون إما:

- **مجمعات منفصلة لكل طابور**، بأحجام تجعل لمجمع الأولوية العالية سعة أكبر نسبةً إلى حمله المتوقع؛ أو
- **مجمعًا مشتركًا واحدًا** يفحص طابور الأولوية العالية أولًا وينزل إلى الأدنى فقط حين تكون الأعلى فارغة، أو يقرأ الطوابير بنسبة موزونة.

تعطي المجمعات المنفصلة عزلًا قويًا وسهلة التوسيع باستقلال. ويستخدم المجمع المشترك السعة بكفاءة أكبر لكنه يحتاج سياسة اختيار عادلة لتجنب تجويع الطبقات الأدنى.

المشاركون:

- **المنتج**: ينشئ الطلب ويسند أولويته بناءً على قواعد العمل، لا تفضيل المستدعي.
- **الموجّه**: يضع الرسالة في الطابور الصحيح، أو يعيّن سمة الأولوية التي يرتب بها الوسيط. وهذا كثيرًا [الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/).
- **الطوابير**: طابور مرتب واحد، أو طابور لكل مستوى أولوية.
- **المستهلكون**: يأخذون العمل وفق سياسة اختيار: أولوية صارمة، أو موزونة، أو صارمة مع التقادم.
- **مالك السياسة**: الشخص أو التهيئة التي تقرر ما تعنيه كل أولوية، كثيرًا معبّرًا عنها تأخيرًا مستهدفًا لكل طبقة.

لتجنب [التجويع](https://en.wikipedia.org/wiki/Starvation_(computer_science))، تستخدم معظم تصاميم الإنتاج إحدى ضمانتين: [التقادم](https://en.wikipedia.org/wiki/Aging_(scheduling))، حيث يكتسب العمل المنتظر أولوية تدريجيًا، أو الاختيار الموزون، حيث تُضمن لكل طبقة حصة من انتباه المستهلكين.

## البنية

```mermaid
flowchart LR
    Checkout[Checkout] --> Router
    Warehouse[Warehouse reprints] --> Router
    Batch[Nightly batch] --> Router
    Router{Assign priority} -->|high| QH[[High queue]]
    Router -->|normal| QN[[Normal queue]]
    Router -->|low| QL[[Low queue]]
    QH --> Pool[Shared worker pool]
    QN --> Pool
    QL --> Pool
    QH --> Dedicated[Dedicated high-priority workers]
```

لا يختار المنتجون طابورًا مباشرة أبدًا؛ إنهم يصفون الطلب ويسند الموجّه أولوية من قواعد العمل. ويستطلع مجمع العمال المشترك الطوابير وفق سياسة اختياره، فيصرّف الطابور العالي أولًا مع إعطاء الطابور المنخفض شريحة مضمونة. ويُبقي مجمع مخصص صغير على الطابور العالي حدًا أدنى للتأخير للعمل العاجل حتى حين يكون المجمع المشترك مشغولًا بمهمة منخفضة الأولوية طويلة. وعمق كل طابور وعمر أقدم رسالة فيه إشارتان منفصلتان لـ[التوسع التلقائي](../التوسع-التلقائي/).

## مثال

يقرأ هذا العامل بـTypeScript من ثلاثة طوابير باختيار موزون مع تجاوز صارم: إن انتظر الطابور العالي أطول من هدفه، يخدمه العامل تاليًا بغض النظر عن الأوزان. وعميل الطابور واجهة رقيقة، فيعمل المنطق نفسه مع أي وسيط يوفر عمليات الاستلام، والإتمام، والتخلي.

```typescript
type Priority = "high" | "normal" | "low";

interface QueueMessage<T> {
  id: string;
  body: T;
  enqueuedAt: number; // epoch ms
}

interface QueueClient<T> {
  receive(): Promise<QueueMessage<T> | undefined>; // undefined when empty
  peekOldestEnqueuedAt(): Promise<number | undefined>;
  complete(message: QueueMessage<T>): Promise<void>;
  abandon(message: QueueMessage<T>): Promise<void>; // makes it visible again for retry
}

interface TierConfig<T> {
  priority: Priority;
  queue: QueueClient<T>;
  weight: number;      // share of attention when every tier has work
  maxWaitMs: number;   // latency target; exceeding it forces this tier next
}

export class PriorityWorker<T> {
  private credits = new Map<Priority, number>();

  constructor(
    private readonly tiers: TierConfig<T>[], // ordered from highest to lowest priority
    private readonly handle: (body: T, priority: Priority) => Promise<void>,
    private readonly now: () => number = Date.now,
  ) {
    for (const t of tiers) this.credits.set(t.priority, 0);
  }

  async runOnce(): Promise<boolean> {
    const order = await this.selectionOrder();
    for (const tier of order) {
      const message = await tier.queue.receive();
      if (!message) {
        this.credits.set(tier.priority, 0); // an empty tier forfeits its share this round
        continue;
      }
      this.credits.set(tier.priority, (this.credits.get(tier.priority) ?? 0) - 1);
      try {
        await this.handle(message.body, tier.priority);
        await tier.queue.complete(message);
      } catch (error) {
        await tier.queue.abandon(message);
        console.error(`failed ${tier.priority} message ${message.id}`, error);
      }
      return true;
    }
    return false; // nothing to do anywhere
  }

  private async selectionOrder(): Promise<TierConfig<T>[]> {
    // 1. Any tier past its latency target goes first, highest priority first.
    const now = this.now();
    const overdue: TierConfig<T>[] = [];
    for (const tier of this.tiers) {
      const oldest = await tier.queue.peekOldestEnqueuedAt();
      if (oldest !== undefined && now - oldest > tier.maxWaitMs) overdue.push(tier);
    }

    // 2. Otherwise, weighted round robin: refill credits when all are spent.
    if ([...this.credits.values()].every((c) => c <= 0)) {
      for (const t of this.tiers) this.credits.set(t.priority, t.weight);
    }
    const byCredit = [...this.tiers].sort(
      (a, b) => (this.credits.get(b.priority) ?? 0) - (this.credits.get(a.priority) ?? 0),
    );
    return [...overdue, ...byCredit.filter((t) => !overdue.includes(t))];
  }
}
```

لا يختار المنتجون طبقة بأنفسهم. وتُرمّز دالة توجيه صغيرة قواعد العمل في مكان واحد:

```typescript
interface LabelRequest {
  orderId: string;
  source: "checkout" | "warehouse-reprint" | "subscription-batch";
  carrier: string;
}

function priorityFor(request: LabelRequest): Priority {
  switch (request.source) {
    case "warehouse-reprint": return "high";   // parcel is physically waiting
    case "checkout": return "normal";          // customer is waiting, seconds matter
    case "subscription-batch": return "low";   // due tomorrow
  }
}

declare const queues: Record<Priority, QueueClient<LabelRequest> & { send(body: LabelRequest): Promise<void> }>;
declare function generateLabel(request: LabelRequest): Promise<void>;

export async function requestLabel(request: LabelRequest): Promise<void> {
  await queues[priorityFor(request)].send(request);
}

const worker = new PriorityWorker<LabelRequest>(
  [
    { priority: "high", queue: queues.high, weight: 6, maxWaitMs: 30_000 },
    { priority: "normal", queue: queues.normal, weight: 3, maxWaitMs: 60_000 },
    { priority: "low", queue: queues.low, weight: 1, maxWaitMs: 8 * 60 * 60_000 },
  ],
  (request) => generateLabel(request),
);

export async function runWorker(signal: AbortSignal): Promise<void> {
  while (!signal.aborted) {
    const didWork = await worker.runOnce();
    if (!didWork) await new Promise((resolve) => setTimeout(resolve, 500));
  }
}
```

بأوزان 6 و3 و1، يقضي العامل الذي يرى الطوابير الثلاثة مشغولة نحو 60 و30 و10 بالمئة من وقته على كلٍّ منها، فتتقدم الدفعة ليلًا مع ذلك. ويضيف `maxWaitMs` لكل طبقة ضمانًا صلبًا: إن بدأت إعادات الطباعة بالتراكم أكثر من 30 ثانية، تذهب أولًا مهما قالت الأوزان. ولاحظ أن هدف الطبقة المنخفضة البالغ ثماني ساعات لا يزال يضمن ألا تُجوَّع إلى أجل غير مسمى.

## متى تستخدمه

- حين يكون للطلبات المختلفة إلحاح مختلف حقًا، وتستطيع صياغته قاعدة عمل (عميل ينتظر، أو موعد تعاقدي، أو طبقة مدفوعة، أو طارئ تشغيلي).
- حين تتشارك دفقات كبيرة من العمل قليل الإلحاح البنية التحتية مع عمل حساس للتأخير.
- حين تقدم طبقات خدمة بالتزامات أزمنة استجابة مختلفة وتريد منصة واحدة تخدمها كلها.
- حين يكون تجهيز سعة كافية لخدمة كل طلب بأقصى سرعة أثناء الذرى مكلفًا جدًا.

## متى لا تستخدمه

- حين يكون لكل العمل الإلحاح نفسه. فطابور FIFO عادي مع [المستهلكون المتنافسون](../المستهلكون-المتنافسون/) أبسط وأعدل.
- حين يجب معالجة رسائل الكيان نفسه بالترتيب. فالأولويات تعيد ترتيب الرسائل بالتصميم؛ استخدم [القافلة المتسلسلة](../القافلة-المتسلسلة/) وأبقِ الرسائل المرتبطة في أولوية واحدة.
- حين تكون المشكلة الحقيقية أن الطلب الكلي يتجاوز السعة الكلية. فالأولويات لا تقرر إلا من ينتظر؛ ولا تزال تحتاج [التوسع التلقائي](../التوسع-التلقائي/)، أو [الخنق](../الخنق/)، أو [التخلص من الحمل](../التخلص-من-الحمل/).
- حين يختار الأولويةَ مستدعون غير موثوقين بلا حدود. فسيعلّم الجميع طلباتهم عاجلة.
- حين يكون العمل تزامنيًا والمستدعي ينتظر على الاتصال. فقبول الطلبات و[تحديد المعدل](../تحديد-المعدل/) أدوات أفضل هناك من طابور.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يلبي العمل العاجل هدف تأخيره أثناء الدفقات | قد يُجوَّع العمل منخفض الأولوية بلا تقادم أو أوزان |
| يمكن تحديد السعة للحمل العاجل بدلًا من الذروة الكلية | طوابير أكثر، ومستهلكون أكثر، وتهيئة أكثر للتشغيل |
| يدعم مستويات خدمة متدرجة على بنية تحتية مشتركة | يكسر الترتيب العام؛ قد تُعالج الرسائل المرتبطة خارج الترتيب |
| يجعل أولويات العمل صريحة وقابلة للتدقيق | كثيرًا ما تكون أولويات الوسيط الأصيلة تقريبية تحت التزامن |
| تعطي الطوابير المنفصلة مقاييس وإشارات توسع مستقلة | يُضعف تضخم الأولويات المخطط ما لم يُحكَم المنتجون |

التوتر المحوري بين الاستجابة للعمل العاجل والعدالة لكل ما عداه. تعطي الأولوية الصارمة أفضل تأخير للطبقة العليا لكنها قد تجوّع الطبقة الدنيا إلى الأبد أثناء موجة مستمرة. وتحمي سياسات الأوزان أو التقادم الطبقة الدنيا لكنها تترك بعض العمل منخفض الأولوية يعمل بينما ينتظر العمل العاجل. احسمه بتحديد هدف تأخير لكل طبقة، بما فيها الأدنى، واختيار أوزان تلبي كل الأهداف عند الحمل المتوقع، ومراقبة عمر أقدم رسالة في كل طابور، لا عمق الطابور فقط.

## ملاحظات التنفيذ

- **أبقِ عدد المستويات صغيرًا.** طبقتان أو ثلاث سهلة الاستدلال. وعشرة مستويات تعطي إحساسًا زائفًا بالدقة وتصعّب تخطيط السعة.
- **أسند الأولوية على الجانب الموثوق.** اشتق الأولوية من مصدر الطلب، أو طبقة العميل، أو الموعد النهائي في موجّه تتحكم فيه، وتحقق من أي أولوية يزوّدها المستدعي.
- **راقب المهام منخفضة الأولوية طويلة التشغيل.** العامل المشترك الذي بدأ للتو مهمة منخفضة الأولوية بـ20 دقيقة لا يستطيع استباقها. أبقِ المهام قصيرة، وقسّم الكبيرة، أو احجز عمالًا مخصصين للطبقة العليا.
- **اعرف وسيطك.** يدعم RabbitMQ أولويات لكل طابور حين يُعلن الطابور بأولوية قصوى. ويعرّف JMS مستويات أولوية الرسائل من 0 إلى 9، تحترمها الوسطاء بأفضل جهد. ولا أولوية رسائل في طوابير Amazon SQS وAzure Service Bus، فنهج الطوابير المتعددة (أو مواضيع Service Bus باشتراكات مرشحة لكل أولوية) هو الجواب المعتاد.
- **تحتفظ إعادات المحاولة بأولويتها.** الرسالة عالية الأولوية المخفقة التي تعود إلى الطابور المنخفض ستفوت هدفها. وتحتاج الرسائل المرسلة إلى قناة الرسائل الميتة مسارًا واعيًا بالأولوية أيضًا (انظر [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/)).
- **وسّع الطبقات باستقلال.** استخدم عمق كل طابور وعمر رسائله مدخلات للتوسع التلقائي؛ وتحتاج الطبقة العليا عادةً إلى التوسع أبكر.
- **اختبر بدفقة اصطناعية.** حمّل الطابور المنخفض بدفعة كبيرة، ورشّ رسائل عالية الأولوية، وتحقق من أن تأخير الأولوية العالية يبقى ضمن الهدف بينما تنتهي الدفعة مع ذلك.

## استخدامات معروفة

- طوابير الأولويات في RabbitMQ، المفعّلة عبر وسيط الطابور `x-max-priority`.
- واجهة Java Message Service (JMS) البرمجية، التي تحمل رسائلها أولوية من 0 إلى 9 تستخدمها وسطاء مثل Apache ActiveMQ للترتيب.
- Sidekiq، معالج المهام في Ruby، الذي يدعم قوائم طوابير مرتبة بصرامة وموزونة.
- مجدولات عمليات أنظمة التشغيل، التي استخدمت فئات الأولوية والتقادم لعقود؛ ويطبق النمط السحابي الأفكار نفسها على معالجة الرسائل.

## أنماط ذات صلة

- [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/): يلطّف الدفقات بعازل؛ ويضيف طابور الأولويات رأيًا في أي عمل معزول يذهب أولًا.
- [المستهلكون المتنافسون](../المستهلكون-المتنافسون/): يوسّع استهلاك طابور واحد؛ وكل طبقة أولوية يخدمها عادةً مستهلكون متنافسون.
- [الخنق](../الخنق/): يحد مقدار العمل الذي يجوز لمستأجر أو مستدعٍ تقديمه؛ والأولويات تقرر ترتيب ما قُبل.
- [التخلص من الحمل](../التخلص-من-الحمل/): يُسقط العمل عند الحمل الزائد، عادةً بدءًا من الأولوية الأدنى.
- [الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/): يوجّه كل رسالة إلى طابور أولويتها.
- [التوسع التلقائي](../التوسع-التلقائي/): يضيف مستهلكين حين تتأخر طبقة عن هدف تأخيرها.
- [القافلة المتسلسلة](../القافلة-المتسلسلة/): يحفظ الترتيب داخل مجموعة؛ ويتعارض مع إعادة الترتيب بالأولوية ما لم تبقَ المجموعة في طبقة واحدة.

## المراجع وقراءات إضافية

- Microsoft، «Priority Queue pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/priority-queue>
- Microsoft، «Queue-Based Load Leveling pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. <https://www.enterpriseintegrationpatterns.com/>
- Thomas H. Cormen وCharles E. Leiserson وRonald L. Rivest وClifford Stein، *Introduction to Algorithms*، الطبعة الرابعة، MIT Press، 2022. يغطي الفصل 6 الأكوام وطوابير الأولويات.
- David Yanacek، «Avoiding insurmountable queue backlogs»، Amazon Builders' Library. <https://aws.amazon.com/builders-library/avoiding-insurmountable-queue-backlogs/>
- توثيق RabbitMQ، «Priority Support in Queues». <https://www.rabbitmq.com/docs/priority>
- ويكيبيديا، «Priority queue». <https://en.wikipedia.org/wiki/Priority_queue>
- ويكيبيديا، «Aging (scheduling)». <https://en.wikipedia.org/wiki/Aging_(scheduling)>
