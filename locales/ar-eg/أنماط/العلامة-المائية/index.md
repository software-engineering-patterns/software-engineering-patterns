---
title: العلامة المائية
slug: العلامة-المائية
category: data
kind: pattern
summary: تتبّع إلى أي مدى تقدّم زمن الحدث في تدفق، حتى تعرف المشغّلات متى تكون نافذة زمنية مكتملة بما يكفي للإصدار وأي البيانات تُعد متأخرة.
aliases:
  - العلامة المائية
  - علامة زمن الحدث المائية
  - العلامة المائية الدنيا
  - Watermark
  - Event-time watermark
  - Low watermark
tags:
  - stream-processing
  - event-time
  - late-data
  - data-engineering
related:
  - النوافذ-الزمنية
  - معالجة-التدفقات
  - معمارية-كابا
  - معمارية-لامدا
  - التقاط-تغيّر-البيانات
  - الضغط-العكسي
---
# العلامة المائية

## ملخص

العلامة المائية طابع زمني يتدفق عبر خط معالجة تدفقات بجانب البيانات ويؤكد «لا يُتوقع مزيد من الأحداث بزمن حدث أبكر من هذا». وتستخدمها المشغّلات لتقرير متى يمكن إغلاق نافذة زمن حدث وإصدار نتيجتها، ولتصنيف أي شيء يصل خلفها متأخرًا. والعلامة المائية حكم على الاكتمال، لا ضمان، فيقرنها التصميم الجيد بسياسة صريحة للمتخلفين الذين تخطئ بشأنهم.

## أسماء أخرى

علامة زمن الحدث المائية (Event-time watermark)، والعلامة المائية الدنيا (Low watermark). ولا علاقة لها بـ«علامة المد العالي» المستخدمة في تحميلات الدفعات التزايدية (أكبر مفتاح أو طابع زمني نُسخ حتى الآن)، مع أن الفكرتين متناغمتان: كلتاهما تلخص التقدم في قيمة واحدة.

## الغرض

إعطاء كل مشغّل في خط معالجة تقديرًا مشتركًا متزايدًا رتيبًا لتقدم زمن الحدث، حتى تستطيع الحسابات المبنية على الزمن إنتاج النتائج في لحظة متوقعة بدلًا من الانتظار للأبد، وحتى تُكشف البيانات المتأخرة وتُعالج عن قصد بدلًا من خلطها بصمت أو فقدانها.

## المشكلة

تبث شركة مرافق القراءات من مليوني عداد كهرباء ذكي إلى Kafka. وتحمل كل قراءة الزمن الذي أخذها فيه العداد. ويريد فريق الفوترة الاستهلاك لكل عداد لكل فترة 15 دقيقة، ويريد مشغّلو الشبكة الإجماليات نفسها لكل محطة فرعية خلال دقيقة من انتهاء كل فترة.

يستخدم الخط نوافذ متعاقبة من 15 دقيقة على طابع العداد الزمني (انظر [النوافذ الزمنية](../النوافذ-الزمنية/)). والسؤال متى تُصدر إجمالي الفترة من 12:00 إلى 12:15. ليس عند 12:15 حسب ساعة الخادم: تجمّع العدادات رفعاتها، وتنقطع الروابط الخلوية، ويتأخر أحد أقسام Kafka عن الآخرين، وقراءة أُخذت عند 12:14:58 قد تصل عند 12:16 أو، من عداد في قبو باستقبال ضعيف، عند 13:40. أصدِر مبكرًا جدًا فتكون الإجماليات خاطئة. وانتظر «كل» البيانات فتنتظر للأبد، لأنك على تدفق غير محدود لا تستطيع أن تعرف أن آخر قراءة لـ12:14 قد وصلت.

والأسوأ، أثناء إعادة تشغيل بيانات الشهر الماضي بعد إصلاح علة، لا تقول ساعة الخادم شيئًا على الإطلاق عن زمن الحدث: يتدفق يوم كامل من القراءات في بضع دقائق. تحتاج مفهومًا لـ«الزمن» يأتي من البيانات نفسها.

## السياق والقوى المؤثرة

- **يتباعد زمن الحدث وزمن المعالجة.** تتفاوت الفجوة (الانحراف) بينهما حسب المصدر، وحسب القسم، وعلى مدار اليوم.
- **الاكتمال غير قابل للمعرفة عمومًا.** تتيح بعض المدخلات، مثل ملف سجل بطوابع زمنية مرتبة، تقديرًا مثاليًا. ومعظم المصادر الحقيقية لا تتيح.
- **للحداثة قيمة.** يفضّل مشغّل الشبكة جوابًا بنسبة 99.5 في المئة الآن على جواب بنسبة 100 في المئة غدًا.
- **للصحة قيمة أيضًا.** يجب أن تتضمن الفوترة في النهاية كل قراءة.
- **تتقدم الأقسام بشكل غير متساوٍ.** قد يعيق قسم بطيء أو خامل كل ما بعده إن عولج بسذاجة.
- **يجب تحرير الحالة.** كل نافذة تُبقى مفتوحة انتظارًا للمتخلفين تكلّف ذاكرة.
- **يجب أن تتصرف إعادات التشغيل كالتشغيلات الحية.** يتصرف المنطق المرتبط بزمن الساعة الحقيقي بشكل مختلف أثناء إعادة التشغيل.

## الحل

ولّد علامة مائية قرب المصدر ومرّرها عبر رسم [تدفق البيانات](https://en.wikipedia.org/wiki/Dataflow_programming) البياني. العلامة المائية ذات القيمة *W* وعد، مثالي أو استدلالي، بأن المشغّل لن يرى أحداثًا أخرى بطوابع زمنية أبكر من *W*. وتطلق المشغّلات نوافذ زمن الحدث التي تقع نهايتها عند *W* أو قبلها، وتعامل أي شيء يصل لاحقًا بطابع زمني أدنى من *W* على أنه متأخر.

هناك نوعان:

- **العلامات المائية المثالية** ممكنة حين يعطيك المصدر معرفة كاملة، مثلًا سجل مرتب واحد أو مصدر مقسّم يكون كل قسم فيه بترتيب الطوابع الزمنية. لا شيء متأخر أبدًا.
- **العلامات المائية الاستدلالية** تقديرات. وأشيعها *الخروج المحدود عن الترتيب*: تتخلف العلامة المائية عن أكبر زمن حدث رُئي حتى الآن بتأخير ثابت، مثل 30 ثانية. وتستخدم المصادر الأذكى معرفة بمدخلاتها، مثل أقدم ملف غير معالج في دليل أو التراكم في طابور. وقد تكون العلامات المائية الاستدلالية سريعة جدًا (تصل الأحداث خلفها فتكون متأخرة) أو بطيئة جدًا (تتأخر النتائج).

المشاركون:

- **مولّد العلامة المائية**: عند المصدر، لكل قسم، يحسب العلامة المائية من الطوابع الزمنية المرصودة والبيانات الوصفية للمصدر.
- **جامع العلامات المائية**: حيثما تندمج التدفقات (أقسام متعددة، أو ربط، أو اتحاد)، تكون العلامة المائية المجمّعة *الحد الأدنى* للمدخلات، لأن أبطأ مدخل يحدّ ما يمكن الوعد به.
- **كاشف الخمول**: يعلّم قسمًا لم ينتج شيئًا لفترة على أنه خامل، فيتوقف عن إعاقة الحد الأدنى.
- **مشغّلات زمن الحدث ومُطلِقاتها**: تطلق النوافذ والمؤقتات حين تتجاوزها العلامة المائية.
- **سياسة التأخر**: أفق تأخر مسموح تحدّث خلاله الأحداث المتأخرة النتائج المُطلقة بالفعل، ومخرج جانبي لأي شيء أكثر تأخرًا.

يجب ألا تتحرك العلامات المائية إلى الخلف أبدًا. ويتجاهل المشغّل الذي يتلقى قيمة أدنى مما رآه بالفعل تلك القيمة.

## البنية

```mermaid
flowchart LR
    P0["Partition 0<br/>wm = max(ts) - delay"] --> C["Combiner<br/>min over active partitions"]
    P1["Partition 1<br/>wm = max(ts) - delay"] --> C
    P2["Partition 2 (idle)<br/>excluded"] -.-> C
    C -->|"watermark W"| Op["Window operator"]
    Op -->|"window ended by W: on-time result"| Out["Results"]
    Op -->|"late, within allowed lateness: updated result"| Out
    Op -->|"later than allowed lateness"| Side["Late side output"]
```

يشتق كل قارئ قسم علامته المائية الخاصة من الطوابع الزمنية التي يراها. ويأخذ الجامع الحد الأدنى على الأقسام التي لا تزال نشطة، فيؤخر قسم بطيء واحد النتائج (بشكل صحيح) بينما لا يوقفها قسم فارغ واحد للأبد. ويصدر مشغّل النوافذ كل نافذة مرة حين تتجاوز العلامة المائية نهايتها، ويحفظ حالة النافذة فترة أطول قليلًا لامتصاص الأحداث المتأخرة وإصدار التصحيحات، ثم يُسقطها ويوجّه أي شيء أكثر تأخرًا إلى مخرج جانبي للتدقيق أو الإصلاح الدفعي.

## مثال

تنفذ TypeScript أدناه علامات مائية بالخروج المحدود عن الترتيب لكل قسم مع كشف الخمول، ومشغّل نوافذ من 15 دقيقة بتأخر مسموح. وتوفر الأطر كليهما؛ والمقصود إظهار القواعد التي تتبعها.

```typescript
export class BoundedOutOfOrderness {
  private maxTimestamp = Number.NEGATIVE_INFINITY;

  constructor(private readonly maxDelayMs: number) {}

  observe(eventTime: number): void {
    this.maxTimestamp = Math.max(this.maxTimestamp, eventTime);
  }

  /** Events at or below this time are not expected any more. */
  current(): number {
    return this.maxTimestamp - this.maxDelayMs - 1;
  }
}

interface PartitionState {
  generator: BoundedOutOfOrderness;
  lastActivity: number; // processing time
}

export class PartitionedWatermark {
  private readonly partitions = new Map<number, PartitionState>();
  private emitted = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly maxDelayMs: number,
    private readonly idleTimeoutMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  observe(partition: number, eventTime: number): void {
    let state = this.partitions.get(partition);
    if (!state) {
      state = { generator: new BoundedOutOfOrderness(this.maxDelayMs), lastActivity: 0 };
      this.partitions.set(partition, state);
    }
    state.generator.observe(eventTime);
    state.lastActivity = this.now();
  }

  /** Minimum over active partitions; never moves backward. */
  current(): number {
    const active = [...this.partitions.values()].filter(
      (p) => this.now() - p.lastActivity < this.idleTimeoutMs,
    );
    if (active.length > 0) {
      const candidate = Math.min(...active.map((p) => p.generator.current()));
      this.emitted = Math.max(this.emitted, candidate);
    }
    return this.emitted; // all idle: hold the watermark where it is
  }
}

export type WindowOutput =
  | { kind: "on-time" | "late-update"; meterId: string; windowStart: number; kwh: number }
  | { kind: "dropped"; meterId: string; eventTime: number; kwh: number };

export class MeterIntervalTotals {
  private readonly totals = new Map<string, { meterId: string; windowStart: number; kwh: number; fired: boolean }>();
  private watermark = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly windowMs: number,
    private readonly allowedLatenessMs: number,
    private readonly output: (result: WindowOutput) => void,
  ) {}

  add(meterId: string, eventTime: number, kwh: number): void {
    const windowStart = eventTime - (eventTime % this.windowMs);
    const windowEnd = windowStart + this.windowMs;
    if (windowEnd + this.allowedLatenessMs <= this.watermark) {
      this.output({ kind: "dropped", meterId, eventTime, kwh }); // state is gone; send to repair job
      return;
    }
    const id = `${meterId}|${windowStart}`;
    const entry = this.totals.get(id) ?? { meterId, windowStart, kwh: 0, fired: false };
    entry.kwh += kwh;
    this.totals.set(id, entry);
    if (entry.fired) this.output({ kind: "late-update", meterId, windowStart, kwh: entry.kwh });
  }

  onWatermark(watermark: number): void {
    if (watermark <= this.watermark) return;
    this.watermark = watermark;
    for (const [id, entry] of this.totals) {
      const windowEnd = entry.windowStart + this.windowMs;
      if (!entry.fired && windowEnd <= watermark) {
        entry.fired = true;
        this.output({ kind: "on-time", meterId: entry.meterId, windowStart: entry.windowStart, kwh: entry.kwh });
      }
      if (windowEnd + this.allowedLatenessMs <= watermark) this.totals.delete(id); // free state
    }
  }
}
```

يبدو وصلها بمصدر مقسّم هكذا. يُدرج المصرف أو يحدّث على العداد والنافذة، فيكتب `late-update` ببساطة فوق الإجمالي السابق.

```typescript
interface MeterReading {
  meterId: string;
  takenAt: number; // event time, set by the meter
  kwh: number;
}

const MINUTE = 60_000;
const watermarks = new PartitionedWatermark(2 * MINUTE, 5 * MINUTE);
const totals = new MeterIntervalTotals(15 * MINUTE, 60 * MINUTE, (result) => {
  if (result.kind === "dropped") void sendToRepairQueue(result);
  else void upsertIntervalTotal(result.meterId, result.windowStart, result.kwh, result.kind);
});

export function onRecord(partition: number, reading: MeterReading): void {
  watermarks.observe(partition, reading.takenAt);
  totals.add(reading.meterId, reading.takenAt, reading.kwh);
}

// Called after each poll batch and on a periodic timer, so idle partitions are noticed.
export function onTick(): void {
  totals.onWatermark(watermarks.current());
}

declare function upsertIntervalTotal(meterId: string, windowStart: number, kwh: number, kind: string): Promise<void>;
declare function sendToRepairQueue(result: WindowOutput): Promise<void>;
```

ينتج حد الدقيقتين نتائج سريعة مكتملة عادةً للوحة الشبكة. ويتيح التأخر المسموح لساعة للفوترة امتصاص قراءات العدادات ذات الاتصالات المتقطعة. وأي شيء أكثر تأخرًا من ذلك يذهب إلى طابور إصلاح، حيث تعيد مهمة دفعية حساب الفترة المتأثرة من الأرشيف الخام. وكل رقم من الأرقام الثلاثة قرار عمل معبّر عنه في الكود.

## متى تستخدمه

- حين تحسب نوافذ زمن الحدث، أو المؤقتات، أو الربطات على تدفق قد تصل أحداثه خارج الترتيب.
- حين يجب إصدار النتائج عند نقطة متوقعة بدلًا من «حين تنتهي المهمة»، لأن المهمة لا تنتهي أبدًا.
- حين تعيد تشغيل البيانات التاريخية عبر الخط نفسه وتحتاجه أن يتصرف كما يتصرف حيًّا.
- حين يكون لمصدرك عدة أقسام أو مدخلات تتقدم بسرعات مختلفة.
- حين تحتاج معرفة كم من البيانات يصل متأخرًا، وقياسه.

## متى لا تستخدمه

- حين لا تحتاج إلا سلوك زمن المعالجة، مثل عدادات الإنتاجية أو التنبيهات على مدى تأخر مستهلك. استخدم ساعة الحائط.
- حين تكون البيانات محدودة وتُعالج دفعةً. فنهاية المدخلات علامة مائية مثالية، ولا تحتاج شيئًا أكثر.
- حين تكون الدقة مطلوبة والتأخر غير محدود، مثلًا التسوية المالية حيث قد يصل تصحيح متأخر بعد أسابيع. استخدم تسوية دفعية (أو طبقة دفعات [معمارية لامدا](../معمارية-لامدا/)) مصدرًا للحقيقة وعامل نتائج التدفق مؤقتة.
- حين يحتاج كل مفتاح مفهومه الخاص للتقدم، مثلًا أجهزة ساعاتها خاطئة بشدة. فلا تستطيع علامة مائية واحدة التعبير عن ذلك؛ وقد تخدم المؤقتات لكل مفتاح أو مُطلِقات زمن المعالجة أفضل.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تتيح لنوافذ زمن الحدث الإطلاق في لحظة معرّفة جيدًا | العلامات المائية الاستدلالية تخمينات وستخطئ أحيانًا |
| النتائج نفسها حيًّا وأثناء إعادة التشغيل | يؤخر قسم بطيء واحد مخرجات الخط كله |
| تحصر الحالة بإعطاء النوافذ نقطة يمكن تحريرها بعدها | قد تعلن معالجة الأقسام الخاملة بيانات متأخرة كانت هادئة فقط |
| تجعل التأخر قابلًا للقياس وصريحًا | يعني التأخر المسموح أن المستهلكين اللاحقين يجب أن يقبلوا التحديثات |
| تفصل «أين في الزمن» عن «متى تُصدر» بوضوح | يتطلب ضبط التأخير والتأخر معرفة بتوزيع انحراف البيانات |

التوتر المحوري بين الكمون والاكتمال. العلامة المائية التي تتخلف عن البيانات بقرب تصدر نتائج طازجة وتعلن مزيدًا من البيانات متأخرًا؛ والتي تتخلف بعيدًا نادرًا ما تخطئ لكنها تجعل الجميع ينتظرون. وجواب نموذج Dataflow، والقيمة الافتراضية الصحيحة، التوقف عن معاملة هذا مقبضًا واحدًا: استخدم العلامة المائية للنتيجة الرئيسية في الموعد، وأضف مُطلِقات مبكرة إن احتجت أرقامًا تخمينية أبكر، وأضف تأخرًا مسموحًا زائد تحديثات (أو مسار إصلاح دفعي) للصحة. قِس توزيع التأخير الفعلي لمصادرك واختر الحد من البيانات، لا الحدس.

## ملاحظات التنفيذ

- **ولّد العلامات المائية لكل قسم، داخل المصدر.** العلامة المائية المولّدة بعد دمج الأقسام ترى طوابع زمنية متشابكة وتصبح إما عدوانية جدًا أو بلا معنى.
- **خذ دائمًا الحد الأدنى عند الاندماجات.** تجمع الربطات، والاتحادات، وإعادة التقسيم (الخلط) المدخلات؛ وعلامة مخرجها المائية الحد الأدنى لمدخلاتها.
- **عالج الخمول صراحة.** دونه، يوقف قسم Kafka لا يتلقى حركة كل نافذة. ومعه، قد يسلّم قسم يستأنف بعد فترة هدوء بيانات يعتبرها الخط متأخرة بالفعل. حدد مهلة الخمول وفقًا لذلك.
- **احترس من انحراف الساعات لدى المنتجين.** جهاز واحد بساعة مضبوطة على العام القادم سيدفع أقصى طابع زمني، وبالتالي العلامة المائية، بعيدًا في المستقبل، جاعلًا كل شيء آخر متأخرًا. اقصر الطوابع الزمنية غير المعقولة أو ارفضها عند الاستيعاب.
- **راقب العلامة المائية.** ارسم تأخر العلامة المائية (زمن المعالجة ناقص العلامة المائية) وعدد الأحداث المتأخرة والمُسقطة. فالعلامة المائية العالقة المكافئ في معالجة التدفقات للجمود، وهي صامتة ما لم تراقبها.
- **اجعل المصارف متساوية القوى.** تعني التحديثات المتأخرة وإعادات التشغيل أن النافذة نفسها قد تُكتب أكثر من مرة؛ أدرج أو حدّث حسب المفتاح والنافذة.
- **اختبر باضطراب صناعي.** اخلط الطوابع الزمنية، وأخّر قسمًا، وأوقف آخر مؤقتًا في الاختبارات، ثم تحقق من أعداد ما في الموعد، والمتأخر، والمُسقط.

## استخدامات معروفة

- قدّم Google MillWheel العلامات المائية الدنيا في الإنتاج لدى Google، ويحمل Google Cloud Dataflow وApache Beam المفهوم قُدمًا.
- يولّد Apache Flink العلامات المائية عبر `WatermarkStrategy`، بما فيها الخروج المحدود عن الترتيب وكشف الخمول، ويدعم التأخر المسموح والمخرجات الجانبية للبيانات المتأخرة.
- يستخدم Spark Structured Streaming الدالة `withWatermark` لحصر الحالة لتجميعات زمن الحدث وربطاته.
- يطبق Azure Stream Analytics سياسات تسامح مع الخروج عن الترتيب والوصول المتأخر، تعمل علامةً مائية.
- يتتبع Kafka Streams زمن التدفق لكل مهمة ويطبق فترة سماح للنوافذ، وهي آلية وثيقة الصلة.

## أنماط ذات صلة

- [النوافذ الزمنية](../النوافذ-الزمنية/): تعرّف إلى أي نافذة زمن حدث ينتمي الحدث؛ وتقرر العلامة المائية متى تنتهي تلك النافذة.
- [معالجة التدفقات](../معالجة-التدفقات/): النمط الأوسع الذي تجعله العلامات المائية صحيحًا للبيانات خارج الترتيب.
- [معمارية كابا](../معمارية-كابا/): تعتمد على تقدم زمن الحدث حتى تعيد إعادة تشغيل السجل إنتاج النتائج السابقة.
- [معمارية لامدا](../معمارية-لامدا/): بديل يقبل نتائج تدفق غير كاملة ويصححها بإعادة حساب دفعية.
- [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/): مصدر تستطيع مواضع سجله المرتبة دعم علامات مائية شبه مثالية.
- [الضغط العكسي](../الضغط-العكسي/): يبطئ المنتجين حين تتأخر المشغّلات، ما يبطئ أيضًا تقدم العلامة المائية.

## المراجع وقراءات إضافية

- Tyler Akidau وSlava Chernyak وReuven Lax، *Streaming Systems: The What, Where, When, and How of Large-Scale Data Processing*، O'Reilly Media، 2018. الفصل 3 مخصص للعلامات المائية.
- Tyler Akidau وآخرون، «The Dataflow Model: A Practical Approach to Balancing Correctness, Latency, and Cost in Massive-Scale, Unbounded, Out-of-Order Data Processing»، *Proceedings of the VLDB Endowment*، المجلد 8، العدد 12، 2015. <https://doi.org/10.14778/2824032.2824076>
- Tyler Akidau وآخرون، «Watermarks in Stream Processing Systems: Semantics and Comparative Analysis of Apache Flink and Google Cloud Dataflow»، *Proceedings of the VLDB Endowment*، المجلد 14، العدد 12، 2021. <https://doi.org/10.14778/3476311.3476389>
- Tyler Akidau وآخرون، «MillWheel: Fault-Tolerant Stream Processing at Internet Scale»، *Proceedings of the VLDB Endowment*، المجلد 6، العدد 11، 2013.
- Tyler Akidau، «The world beyond batch: Streaming 102»، O'Reilly Radar، 2016. <https://www.oreilly.com/radar/the-world-beyond-batch-streaming-102/>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017، الفصل 11، «Stream Processing». <https://dataintensive.net/>
- توثيق Apache Flink، «Timely Stream Processing». <https://nightlies.apache.org/flink/flink-docs-stable/docs/concepts/time/>
- توثيق Apache Beam، «Beam Programming Guide»، قسم العلامات المائية والبيانات المتأخرة. <https://beam.apache.org/documentation/programming-guide/>
- Microsoft، «Understand time handling in Azure Stream Analytics»، توثيق Azure. <https://learn.microsoft.com/en-us/azure/stream-analytics/stream-analytics-time-handling>
