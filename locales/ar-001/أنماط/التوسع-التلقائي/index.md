---
title: التوسع التلقائي
slug: التوسع-التلقائي
category: cloud
kind: pattern
summary: أضف سعة الحوسبة وأزلها تلقائيًا استجابةً للطلب المقيس أو المتوقع، ضمن حدود تعيّنها، حتى يبقى النظام مستجيبًا دون دفع ثمن سعة ذروة خاملة.
aliases:
  - التوسع التلقائي
  - التحجيم التلقائي
  - التوسع المرن
  - Autoscaling
  - Auto Scaling
  - Elastic Scaling
tags:
  - cloud
  - scalability
  - elasticity
  - cost
  - operations
related:
  - موازنة-الحمل-عبر-الطوابير
  - التخلص-من-الحمل
  - الخنق
  - الاستقرار-الساكن
  - مراقبة-نقطة-نهاية-الصحة
  - دمج-موارد-الحوسبة
  - طوابع-النشر
  - تطبيق-العوامل-الاثني-عشر
---
# التوسع التلقائي

## ملخص

[التوسع التلقائي](https://en.wikipedia.org/wiki/Autoscaling) حلقة تحكم تراقب إشارة مثل استغلال المعالج، أو معدل الطلبات، أو عمق الطابور، وتقارنها بهدف، وتغيّر عدد (أو حجم) النسخ التي تشغّل عبء عملك. وإن أُحسن، يُبقي التأخير مستويًا مع ارتفاع الطلب ويعيد السعة حين ينخفض الطلب. وإن أُهمل، يتذبذب، أو يتفاعل متأخرًا جدًا، أو يوسّع عنق زجاجة موجودًا في مكان آخر، أو يرفع الفاتورة بهدوء.

## أسماء أخرى

Auto Scaling، والتوسع المرن (elastic scaling)، والمرونة (elasticity). ويُسمى التوسع التلقائي الأفقي (إضافة نسخ) أيضًا التوسع للخارج وللداخل (scaling out and in)؛ والتوسع التلقائي العمودي (نسخ أكبر) هو التوسع للأعلى وللأسفل (scaling up and down).

## الغرض

مطابقة السعة المجهزة مع الطلب باستمرار وتلقائيًا، حتى يلبي النظام أهداف أدائه بأدنى تكلفة معقولة ودون بشر يراقبون لوحات المعلومات.

## المشكلة

تشغّل شركة تذاكر أسطولًا من عمال معالجة الطلبات يقرؤون من طابور. وفي معظم اليوم، يواكب 4 عمال نحو 50 طلبًا في الثانية. وحين تُطرح تذاكر حفل شهير للبيع، يقفز الطلب إلى 2,000 طلب في الثانية خلال دقيقة ويبقى هناك 20 دقيقة. ثم ينهار.

حدّد الفريق الحجم أولًا للذروة: 160 عاملًا على مدار الساعة. وكانوا خاملين أكثر من 95 بالمئة من الوقت، وأظهرت الفاتورة ذلك. ثم حدّدوا الحجم للمتوسط وجعلوا مهندسًا يوسّع يدويًا قبل المبيعات المعلنة. ونجح ذلك حتى قُدّم موعد بيع ساعة ولم يُخبَر أحد؛ فتراكم الطابور إلى 900,000 رسالة، واستغرقت الطلبات 40 دقيقة لتتأكد، واشترى العملاء تذاكر مكررة بعد تحديث الصفحة.

ما يحتاجونه سعة تتبع الطلب خلال دقيقة أو اثنتين، ولا تنخفض أبدًا تحت أرضية آمنة، ولا تنمو أبدًا فيما وراء ما تتحمله قاعدة البيانات خلف العمال.

## السياق والقوى المؤثرة

- **يتفاوت الطلب.** تغيّر الدورات اليومية، والدورات الأسبوعية، والإطلاقات، والحملات، والحوادث كلها الحمل، أحيانًا بشكل متوقع وأحيانًا لا.
- **تستغرق السعة وقتًا لتصل.** قد تستغرق آلة افتراضية جديدة دقائق؛ وحاوية على عقدة موجودة، ثوانٍ؛ ودالة بلا خوادم باردة، أقل من ثانية زائد التهيئة. انظر [البدء البارد](https://en.wikipedia.org/wiki/Cold_start_(computing)).
- **تتأخر المقاييس.** يُحسب متوسط الاستغلال على نافذة، وحين يرتفع، يكون المستخدمون ينتظرون أصلًا.
- **التجهيز الزائد يكلف مالًا؛ والتجهيز الناقص يكلف المستخدمين.** يعتمد التوازن الصحيح على أهداف مستوى خدمتك.
- **التذبذب سهل.** الحلقة التي تتفاعل بلهفة زائدة تضيف سعة، فترى الاستغلال ينخفض، فتزيلها، وتبدأ من جديد.
- **لا تتوسع الحدود اللاحقة.** قاعدة البيانات، أو خادم التراخيص، أو حصة واجهة برمجية لطرف ثالث تحد ما تستطيع النسخ الإضافية تحقيقه.
- **يجب أن تكون النسخ قابلة للرمي.** التوسع للداخل يقتل النسخ، فيجب ألا تحمل حالة مهمة.

## الحل

شغّل عبء العمل مجمعًا من نسخ متطابقة بلا حالة خلف موازن حمل أو طابور مشترك. واختر مقياسًا يتتبع الحمل الذي تعانيه كل نسخة، وعيّن قيمة مستهدفة له، ودع متحكمًا يعدّل عدد النسخ لإبقاء المقياس قرب الهدف. واحصر العدد بحد أدنى (للإتاحة والحركة الأساسية) وحد أقصى (للتكلفة وحماية الاعتماديات اللاحقة). وتوسّع للخارج سريعًا وللداخل ببطء. وأضف توسعًا مجدولًا أو تنبئيًا للطلب الذي تراه قادمًا.

المشاركون:

- **نسخ عبء العمل**: بلا حالة، وتبدأ سريعًا، وتبلّغ الجاهزية، وتغلق برشاقة.
- **مصدر المقاييس**: يُصدر الإشارة، مثل المعالج، أو الطلبات في الثانية لكل نسخة، أو تراكم الطابور لكل نسخة، أو مقياس عمل مخصص.
- **الموسِّع التلقائي (المتحكم)**: يحسب السعة المرغوبة من المقياس، والهدف، والحدود، والتاريخ القريب.
- **مزوّد السعة**: ينشئ النسخ ويدمرها فعلًا (مجموعة توسع سحابية، أو منسّق حاويات، أو منصة بلا خوادم).
- **موزّع الحمل**: موازن حمل أو طابور يوزع العمل على أي نسخ موجودة.

السياسات الشائعة:

- **تتبع الهدف**: إبقاء مقياس عند هدف، مثلًا 60 بالمئة معالج. الافتراضي المعتاد.
- **التوسع بالخطوات**: إضافة كميات ثابتة أو إزالتها حين تُعبر عتبات.
- **التوسع المجدول**: رفع الأرضية قبل الأحداث المعروفة.
- **التوسع التنبئي**: التنبؤ بالطلب من التاريخ والتجهيز قبله.

## البنية

```mermaid
flowchart LR
    Users[Clients] --> Q[Queue or load balancer]
    Q --> I1[Instance]
    Q --> I2[Instance]
    Q --> I3[Instance]
    I1 & I2 & I3 -->|metrics| M[Metrics source]
    Q -->|backlog| M
    M --> A[Autoscaler]
    A -->|desired count, within min and max| P[Capacity provider]
    P -->|create or drain instances| Q
```

الموسِّع التلقائي حلقة تغذية راجعة بمعنى [نظرية التحكم](https://en.wikipedia.org/wiki/Control_theory). يقرأ المقياس، ويحسب السعة المرغوبة، ويطلب من مزوّد السعة التقارب. ولا تُسجَّل النسخ الجديدة لدى موزّع الحمل إلا بعد اجتياز فحص جاهزيتها. وتُصرَّف النسخ المختارة للإزالة أولًا، منهيةً العمل الجاري قبل أن تتوقف. وتتكرر الحلقة كل 15 إلى 60 ثانية، بقواعد تثبيت حتى لا تحرك عينة صاخبة واحدة الأسطول.

## مثال

تستخدم معظم الفرق موسِّعًا تلقائيًا من المنصة بدلًا من كتابة واحد، لكن المنطق يستحق الرؤية لأنك لا تزال تختار المقياس، والهدف، والحدود. ويحدد هذا المتحكم بـTypeScript حجم مجمع عمال طابور بحسب التراكم لكل عامل، المقياس الذي يتتبع الحمل المدفوع بالطوابير أفضل. ويستخدم القاعدة التناسبية التي يوثقها Horizontal Pod Autoscaler في Kubernetes (المرغوب يساوي الحالي مضروبًا في المرصود على الهدف)، ويتوسع للخارج فورًا، ولا يتوسع للداخل إلا إلى أعلى توصية شوهدت أثناء نافذة التثبيت.

```typescript
export interface ScalingPolicy {
  minWorkers: number;
  maxWorkers: number;          // set from what the database can sustain, not from the budget alone
  targetBacklogPerWorker: number;
  tolerance: number;           // ignore changes within this ratio, for example 0.1
  maxScaleOutStep: number;     // at most this many new workers per decision
  scaleInWindowMs: number;     // remember recommendations this long before shrinking
}

export interface PoolMetrics {
  readyWorkers: number;
  queueBacklog: number;
}

export class BacklogAutoscaler {
  private recommendations: { at: number; desired: number }[] = [];

  constructor(private readonly policy: ScalingPolicy, private readonly now: () => number = Date.now) {}

  decide(metrics: PoolMetrics): number {
    const { minWorkers, maxWorkers, targetBacklogPerWorker, tolerance, maxScaleOutStep } = this.policy;
    const current = Math.max(metrics.readyWorkers, 1);
    const perWorker = metrics.queueBacklog / current;
    const ratio = perWorker / targetBacklogPerWorker;

    let raw = Math.abs(ratio - 1) <= tolerance ? metrics.readyWorkers : Math.ceil(current * ratio);
    raw = Math.min(raw, metrics.readyWorkers + maxScaleOutStep);
    const desired = clamp(raw, minWorkers, maxWorkers);

    const t = this.now();
    this.recommendations.push({ at: t, desired });
    this.recommendations = this.recommendations.filter((r) => t - r.at <= this.policy.scaleInWindowMs);

    if (desired >= metrics.readyWorkers) return desired;           // scale out (or hold) right away
    return Math.max(...this.recommendations.map((r) => r.desired)); // scale in conservatively
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
```

يعمل المتحكم على مؤقت، ويقرأ المقاييس، ويطلب من المنصة حجمًا جديدًا. وتترك الأخطاء في الحلقة السعة حيث هي؛ فالموسِّع التلقائي الذي يخفق ينبغي أن يخفق ثابتًا.

```typescript
export interface WorkerPlatform {
  readyWorkerCount(): Promise<number>;
  setDesiredWorkers(count: number): Promise<void>;
}
export interface QueueStats {
  approximateBacklog(queue: string): Promise<number>;
}

export function startAutoscaling(platform: WorkerPlatform, stats: QueueStats, autoscaler: BacklogAutoscaler, intervalMs = 30_000) {
  let lastDesired: number | undefined;
  const tick = async () => {
    try {
      const [readyWorkers, queueBacklog] = await Promise.all([platform.readyWorkerCount(), stats.approximateBacklog("orders")]);
      const desired = autoscaler.decide({ readyWorkers, queueBacklog });
      if (desired !== lastDesired) {
        console.info(JSON.stringify({ event: "autoscale", readyWorkers, queueBacklog, desired }));
        await platform.setDesiredWorkers(desired);
        lastDesired = desired;
      }
    } catch (error) {
      console.error(JSON.stringify({ event: "autoscale-error", message: String(error) }));
    }
  };
  const handle = setInterval(() => void tick(), intervalMs);
  return () => clearInterval(handle);
}

const autoscaler = new BacklogAutoscaler({
  minWorkers: 4,
  maxWorkers: 120,
  targetBacklogPerWorker: 500,
  tolerance: 0.1,
  maxScaleOutStep: 40,
  scaleInWindowMs: 5 * 60_000,
});
```

للعمال نصيبهم من الصفقة: يجب أن يتوقفوا بنظافة حين يُقلَّصون. فعند `SIGTERM`، يتوقف العامل عن أخذ رسائل جديدة، وينهي الحالية أو يحررها، ويخرج قبل انتهاء فترة سماح المنصة.

```typescript
export async function runWorker(receive: () => Promise<{ body: string; ack(): Promise<void>; release(): Promise<void> } | undefined>, handle: (body: string) => Promise<void>) {
  let stopping = false;
  process.once("SIGTERM", () => { stopping = true; });

  while (!stopping) {
    const message = await receive(); // long-polls, returns undefined after a few seconds of silence
    if (!message) continue;
    try {
      await handle(message.body);
      await message.ack();
    } catch {
      await message.release(); // another worker will pick it up
    }
  }
}
```

## متى تستخدمه

- حين يتفاوت الحمل بعامل معتبر على مدى ساعات أو أيام، ودفع ثمن سعة الذروة طوال الوقت هدر.
- حين تكون القفزات غير متوقعة، ولا يستطيع البشر التفاعل بسرعة كافية أو بموثوقية كافية.
- حين يكون عبء العمل بلا حالة، أو تعيش حالته في خدمة داعمة، فتستطيع النسخ المجيء والذهاب.
- حين يصل العمل عبر طابور، حيث يعطيك التراكم إشارة نظيفة سبّاقة.
- حين تشغّل خدمات كثيرة، ولا تتوسع إدارة السعة اليدوية لكلٍّ منها مع فريقك.

## متى لا تستخدمه

- حين يكون الحمل مستويًا ومتوقعًا؛ فحجم ثابت مختار جيدًا أبسط وأرخص استدلالًا.
- حين يكون عنق الزجاجة اعتمادية مشتركة (قاعدة بيانات واحدة، أو واجهة شريك محدودة المعدل) لن تفعل النسخ الإضافية إلا ضربها أشد.
- حين تحمل النسخ حالة مهمة في الذاكرة أو تستغرق دقائق كثيرة لتسخن، فتصل السعة الجديدة بعد انتهاء القفزة.
- حين تدوم القفزات ثوانٍ؛ فالتوسع لا يستطيع التفاعل في الوقت، فامتصها بـ[موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/) أو ارفض الفائض بـ[التخلص من الحمل](../التخلص-من-الحمل/).
- حين تكون لديك سقوف تكلفة صلبة ولا حد أقصى موثوق؛ فالموسِّع التلقائي تحت هجوم أو علة سينفق كل ما يُسمح له به.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يدفع ثمن السعة تقريبًا بتناسب مع الطلب | يتفاعل بعد الحدث؛ والقفزات الأسرع من زمن البدء لا تزال تؤذي |
| يعالج القفزات غير المخططة بلا تدخل بشري | المقاييس أو الأهداف الرديئة تسبب تذبذبًا أو نقص تجهيز مزمنًا |
| يستبدل النسخ المخفقة أثرًا جانبيًا | قد يضخّم الإخفاقات، فيوسّع عاصفة إعادات محاولة أو نشرًا سيئًا |
| يحرر الفرق من تخطيط السعة اليدوي لكل خدمة | يتطلب نسخًا بلا حالة، وسريعة البدء، ورشيقة التوقف |
| يعمل بسياسات مجدولة وتنبئية للأحداث المعروفة | قد لا تتوسع الأنظمة اللاحقة معك، فينتقل عنق الزجاجة |

التوتر المحوري بين الاستجابة والاستقرار. الحلقة التي تتفاعل مع كل حركة تُبقي التأخير منخفضًا لكنها ترفرف، وتقلب النسخ، وتكلف مالًا في عبء البدء. والحلقة بنوافذ طويلة وتسامحات كبيرة هادئة، لكنها تلاقي القفزة متأخرة. والحل الوسط العملي غير متماثل: توسّع للخارج سريعًا على مقياس سبّاق، وللداخل ببطء بعد نافذة تثبيت، واحتفظ بأرضية عالية بما يكفي لامتصاص الدقائق الأولى من قفزة بينما تصل السعة. والخيار الهندسي هو تطبيق [التخلف](https://en.wikipedia.org/wiki/Hysteresis) (hysteresis) عمدًا.

## ملاحظات التنفيذ

- **اختر مقياسًا سبّاقًا.** المعالج افتراضي جيد لخوادم الويب المقيدة بالحوسبة. ولمستهلكي الطوابير، استخدم التراكم لكل نسخة أو الوقت المقدّر للتصريف. وللخدمات المقيدة بالإدخال والإخراج، كثيرًا ما تتفوق الطلبات الجارية لكل نسخة على المعالج.
- **عيّن الحد الأقصى من الحدود اللاحقة.** احسب كم نسخة يسمح بها مجمع اتصالات قاعدة البيانات، وحصص الشركاء، والتراخيص. ثم احمِ تلك الاعتماديات على أي حال بـ[الخنق](../الخنق/) على جانبك.
- **التوسع ليس حماية من الحمل الزائد.** بينما تصل السعة، لا تزال تحتاج [التخلص من الحمل](../التخلص-من-الحمل/) أو [تحديد المعدل](../تحديد-المعدل/) لإبقاء النسخ التي لديك سليمة.
- **اجعل الجاهزية صادقة.** يجب ألا تجتاز النسخ فحوص جاهزية [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/) إلا حين تسخن الذاكرات المؤقتة وتُفتح الاتصالات، وإلا يرسل موازن الحمل حركة إلى نسخ لا تستطيع خدمتها.
- **صرّف عند التقليص.** عالج `SIGTERM`، وألغِ التسجيل من موازن الحمل، وأنهِ العمل الجاري، واخرج داخل فترة السماح.
- **لا تعتمد على التوسع أثناء انقطاع.** إن تعطل مستوى التحكم الذي يطلق النسخ، فالتصميم الذي يحتاج نسخًا جديدة للنجاة سيخفق. ويدعو [الاستقرار الساكن](../الاستقرار-الساكن/) إلى إبقاء سعة كافية عاملة أصلًا.
- **وسّع المنصة أيضًا.** تضيف موسِّعات الحاويات التلقائية حجيرات؛ ويضيف موسِّع العنقود التلقائي عقدًا لتحط عليها. اضبط الاثنين، لأن توسع الحجيرات يتعطل حين تمتلئ العقد.
- **احذر تضخيم النشر السيئ.** الإصدار الذي يجعل كل طلب أبطأ يرفع المعالج ويطلق التوسع للخارج للإصدار المعطوب. نبّه على أحداث التوسع بجانب أحداث النشر.
- **اختبر بالحمل.** أعد تشغيل منحدر على شكل الإنتاج في بيئة تجهيز وراقب كم يستغرق النظام لبلوغ الحالة المستقرة.

## استخدامات معروفة

- Amazon EC2 Auto Scaling، بسياسات تتبع الهدف، والخطوات، والمجدولة، والتنبئية.
- Azure Virtual Machine Scale Sets وAzure Monitor autoscale؛ وقواعد التوسع التلقائي في Azure App Service.
- التوسع التلقائي لمجموعات النسخ المُدارة في Google Compute Engine.
- Horizontal Pod Autoscaler وVertical Pod Autoscaler وCluster Autoscaler في Kubernetes.
- KEDA (Kubernetes Event-driven Autoscaling)، الذي يتوسع بحسب طول الطابور ومصادر أحداث أخرى، بما فيها حتى الصفر.
- المنصات بلا خوادم مثل AWS Lambda وAzure Functions وGoogle Cloud Run، التي تتوسع لكل طلب أو لكل حدث بلا سياسات صريحة.

## أنماط ذات صلة

- [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/): يعزل الدفقات حتى يكون للموسِّع التلقائي وقت للتفاعل، ويزوّد إشارة التراكم.
- [التخلص من الحمل](../التخلص-من-الحمل/): يرفض العمل الفائض الآن؛ ويصلح التوسع التلقائي السعة بعد بضع دقائق. تحتاج الاثنين.
- [الخنق](../الخنق/): يحد الاستهلاك ضمن السعة الحالية، ويحمي الأنظمة اللاحقة من أسطول موسَّع.
- [الاستقرار الساكن](../الاستقرار-الساكن/): يُبقي سعة مجهزة كافية حتى ينجو النظام حين يكون التوسع نفسه غير متاح.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): تقرر فحوص الجاهزية والحيوية متى تأخذ النسخ الجديدة الحركة ومتى تُستبدل المخفقة.
- [دمج موارد الحوسبة](../دمج-موارد-الحوسبة/): يحزم الأعباء بكثافة، ما يتفاعل مع كيف وماذا توسّع.
- [طوابع النشر](../طوابع-النشر/): يتوسع بإضافة نسخ كاملة من النظام حين يبلغ نشر واحد حدوده.
- [تطبيق العوامل الاثني عشر](../تطبيق-العوامل-الاثني-عشر/): عاملا العمليات بلا حالة وقابلية الرمي فيه شرطان مسبقان للتوسع للخارج وللداخل بأمان.

## المراجع وقراءات إضافية

- Microsoft، «Autoscaling»، أفضل الممارسات في Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/auto-scaling>
- توثيق Kubernetes، «Horizontal Pod Autoscaling». <https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/>
- Amazon Web Services، «Target tracking scaling policies for Amazon EC2 Auto Scaling»، Amazon EC2 Auto Scaling User Guide. <https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-scaling-target-tracking.html>
- Kubernetes، Cluster Autoscaler، مستودع kubernetes/autoscaler. <https://github.com/kubernetes/autoscaler/tree/master/cluster-autoscaler>
- KEDA، Kubernetes Event-driven Autoscaling. <https://keda.sh/>
- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 21، «Handling Overload». <https://sre.google/sre-book/handling-overload/>
- Adam Wiggins، «The Twelve-Factor App»، 2011. <https://12factor.net/>
- ويكيبيديا، «Autoscaling». <https://en.wikipedia.org/wiki/Autoscaling>
