---
title: معالجة التدفقات
slug: معالجة-التدفقات
category: data
kind: pattern
summary: احسب النتائج باستمرار على تدفقات أحداث غير محدودة عند وصولها، محتفظًا بالحالة بين الأحداث، بدلًا من انتظار معالجة البيانات المخزنة على دفعات.
aliases:
  - معالجة التدفقات
  - معالجة تدفقات الأحداث
  - التدفق
  - معالجة تدفق البيانات
  - Stream Processing
  - Event stream processing
  - Streaming
  - Dataflow processing
tags:
  - streaming
  - real-time
  - event-driven
  - stateful-processing
related:
  - معمارية-كابا
  - معمارية-لامدا
  - النوافذ-الزمنية
  - العلامة-المائية
  - الخريطة-والاختزال
  - المستهلك-الموجّه-بالأحداث
  - التقاط-تغيّر-البيانات
  - الضغط-العكسي
---
# معالجة التدفقات

## ملخص

تعامل معالجة التدفقات البيانات تسلسلًا غير محدود من الأحداث وتحسب عليه باستمرار: ترشيح كل حدث، وإثراؤه، وربطه، وتجميعه بعد لحظات من وقوعه. ويحفظ معالج التدفقات الحالة (الأعداد، والجلسات، وجداول البحث) بين الأحداث، ويقسّم تلك الحالة حسب المفتاح عبر العمّال، ويحفظ نقاط تفتيش لها حتى لا تفقد الأعطال النتائج أو تعدّها مرتين. وتحوّل أسئلة «ماذا حدث أمس» إلى أجوبة «ماذا يحدث الآن».

## أسماء أخرى

معالجة تدفقات الأحداث (Event stream processing)، والتدفق (streaming)، ومعالجة تدفق البيانات (dataflow processing). و[معالجة الأحداث المعقدة](https://en.wikipedia.org/wiki/Complex_event_processing) تخصص قريب يركز على كشف الأنماط عبر الأحداث.

## الغرض

إنتاج نتائج صحيحة منخفضة الكمون من بيانات لا تتوقف عن الوصول، بمعالجة كل حدث تزايديًا وصون حالة متينة مقسّمة، بدلًا من إعادة الحساب المتكررة على البيانات المخزنة.

## المشكلة

تريد شركة مدفوعات منع احتيال اختبار البطاقات: مهاجم سرق قائمة أرقام بطاقات يجرّب كلًّا منها بعملية شراء صغيرة ليرى أيها يعمل. والإشارة واضحة بأثر رجعي: عشرات محاولات التفويض على بطاقة واحدة، أو من جهاز واحد، خلال دقائق قليلة، معظمها مرفوض.

ينسخ الإعداد الحالي سجلات التفويض إلى المستودع كل ساعة، وتعلّم [مهمة دفعية](https://en.wikipedia.org/wiki/Batch_processing) البطاقات المشبوهة. وحين تعمل، يكون المهاجم قد انتهى ورحل. وتشغيل المهمة الدفعية كل دقيقة لا يساعد كثيرًا: تعيد مسح جدول متنامٍ باستمرار، وتكلّف ثروة، ولا تزال تفوّت الهجمات التي تمتد عبر تشغيلين.

المحاولة الأولى لـ«الزمن الحقيقي» مستهلك يقرأ أحداث التفويض من طابور ويحفظ عدادات لكل بطاقة في جدول تجزئة. ينجح في الاختبار. وفي الإنتاج، يعيد نشرٌ تشغيل العملية فيعود كل عداد إلى الصفر. وتصل أحداث من تطبيق جوال متأخرة دقائق بعد انقطاع شبكة وتُعدّ في دلو الدقائق الخمس الخاطئ. ولا تستطيع نسخة واحدة مواكبة حركة الذروة، وتقسيم العمل عبر ثلاث نسخ يكسر الأعداد، لأن أحداث البطاقة نفسها تذهب إلى نسخ مختلفة.

يحتاج الفريق حسابًا مستمرًا بحالة تنجو من إعادات التشغيل، وتتوسع حسب المفتاح، وتحترم متى وقعت الأحداث فعلًا.

## السياق والقوى المؤثرة

- **للكمون قيمة تجارية.** تفقد قرارات الاحتيال، والمخزون، والتسعير، والمراقبة قيمتها مع كل دقيقة.
- **البيانات غير محدودة.** لا توجد «نهاية مدخلات» لحساب جواب نهائي عندها.
- **الحالة ضرورية.** تحتاج التجميعات، والربطات، وكشف الأنماط ذاكرة للأحداث السابقة.
- **تحدث الأعطال في منتصف التدفق.** يجب ألا تفقد إعادات التشغيل الحالة أو تعدّ الأحداث مرتين.
- **تصل الأحداث متأخرة وخارج الترتيب.** يعيد عملاء الجوال، وإعادات المحاولة، والتقسيمات كلها ترتيب الأحداث.
- **تنمو الإنتاجية.** يجب أن يتوسع المعالج أفقيًا دون كسر الصحة لكل مفتاح.
- **قد تحتاج النتائج تصحيحًا.** قد يتغير عدد صدر مبكرًا حين تصل أحداث متأخرة.

## الحل

نمذج المعالجة رسمًا بيانيًا من المشغّلات تستهلك تدفق مدخلات أو أكثر وتنتج تدفقات مخرجات، وشغّل ذلك الرسم باستمرار على إطار يدير الحالة، والتقسيم، والزمن، والاستعادة.

المشاركون:

- **تدفق مدخلات متين**: سجل مرتب، مقسّم، قابل لإعادة التشغيل (Apache Kafka، وAmazon Kinesis، وApache Pulsar)، كثيرًا ما تغذيه التطبيقات مباشرة أو [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/).
- **المشغّلات**: عديمة الحالة (map، وfilter، والإثراء) وذات حالة (التجميع، والربط، وإزالة التكرار، وكشف الأنماط).
- **التقسيم بالمفاتيح**: تُوجَّه الأحداث حسب المفتاح (رقم البطاقة، ومعرّف الطلب) حتى تصل كل أحداث مفتاح واحد إلى نسخة المشغّل نفسها وحالتها.
- **مخزن الحالة**: حالة محلية سريعة لكل مفتاح (في الذاكرة أو مخزن مضمّن مثل RocksDB)، مدعومة بنقاط تفتيش دورية أو سجل تغييرات.
- **معالجة الزمن**: تعمل المشغّلات بـ*زمن الحدث*، الزمن الذي وقع فيه الحدث، بدلًا من *زمن المعالجة*. وتجمّع [النوافذ الزمنية](../النوافذ-الزمنية/) الأحداث في دلاء محدودة، وتقدّر [العلامة المائية](../العلامة-المائية/) متى تكون نافذة مكتملة بما يكفي للإصدار.
- **نقاط التفتيش**: يسجّل المعالج دوريًا وذريًا إزاحات مدخلاته مع حالته، فيستعيد كليهما عند العطل ويعيد التشغيل من الإزاحات المحفوظة. ومع مصارف متساوية القوى أو معاملاتية، ينتج هذا نتائج مرة واحدة فعليًا.
- **المصارف**: قواعد بيانات، أو ذواكر مؤقتة، أو مواضيع، أو أنظمة تنبيه تتلقى النتائج.

الفكرة الأساسية، كما صاغها Tyler Akidau وزملاؤه في نموذج Dataflow، فصل *ماذا* تحسب عن *أين* في زمن الحدث، و*متى* في زمن المعالجة تصدر النتائج، و*كيف* ترتبط التحسينات اللاحقة بالسابقة.

## البنية

```mermaid
flowchart LR
    A[Card authorizations] --> T[(Partitioned log)]
    T -->|partition by card| P1[Operator instance 1]
    T -->|partition by card| P2[Operator instance 2]
    P1 <--> S1[(Local state: counts per card and window)]
    P2 <--> S2[(Local state)]
    S1 -.checkpoint offsets and state.-> CK[(Checkpoint storage)]
    S2 -.-> CK
    P1 --> O[(Alerts topic)]
    P2 --> O
    O --> B[Blocking service]
```

يقسّم السجل التفويضات حسب رقم البطاقة، فترى كل نسخة مشغّل كل حدث لبطاقاتها. وتحدّث كل نسخة الحالة المحلية لكل بطاقة ونافذة وتصدر تنبيهًا حين يُتجاوز حد. ودوريًا، تكتب كل نسخة إزاحات مدخلاتها وحالتها إلى تخزين نقاط التفتيش لقطةً متسقة واحدة. وبعد انهيار، تحمّل نسخة بديلة آخر لقطة وتستأنف القراءة من الإزاحات المسجلة.

## مثال

TypeScript أدناه مشغّل تدفق مفهرس بزمن الحدث لكشف اختبار البطاقات. يستخدم نوافذ متعاقبة من خمس دقائق، وعلامة مائية تتسامح مع دقيقتين من التأخر، ونقاط تفتيش تحفظ الحالة والإزاحات معًا. وستشغّل أنظمة الإنتاج هذا المنطق على Apache Flink أو Kafka Streams أو خدمة مُدارة؛ والبنية نفسها.

```typescript
interface Authorization {
  authId: string;
  cardFingerprint: string;
  merchantId: string;
  amountCents: number;
  approved: boolean;
  occurredAt: number; // epoch ms, event time from the card network
}

interface CardTestingAlert { cardFingerprint: string; windowStart: number; attempts: number; declineRate: number }

interface WindowState { attempts: number; declines: number; alerted: boolean }

interface Checkpoint {
  offsets: Record<number, string>;                   // partition -> next offset to read
  windows: [string, WindowState][];
  watermark: number;
}

const WINDOW_MS = 5 * 60_000;
const ALLOWED_LATENESS_MS = 2 * 60_000;
const MIN_ATTEMPTS = 8;
const MIN_DECLINE_RATE = 0.6;

export class CardTestingDetector {
  private windows = new Map<string, WindowState>();
  private maxEventTime = 0;
  private watermark = 0;
  private offsets: Record<number, string> = {};

  constructor(private readonly emit: (alert: CardTestingAlert) => Promise<void>,
              private readonly onLate: (a: Authorization) => void) {}

  static restore(cp: Checkpoint, emit: (a: CardTestingAlert) => Promise<void>, onLate: (a: Authorization) => void): CardTestingDetector {
    const d = new CardTestingDetector(emit, onLate);
    d.windows = new Map(cp.windows);
    d.watermark = cp.watermark;
    d.maxEventTime = cp.watermark + ALLOWED_LATENESS_MS;
    d.offsets = { ...cp.offsets };
    return d;
  }

  async process(event: Authorization, partition: number, nextOffset: string): Promise<void> {
    this.offsets[partition] = nextOffset;
    const windowStart = event.occurredAt - (event.occurredAt % WINDOW_MS);

    if (windowStart + WINDOW_MS <= this.watermark) {
      this.onLate(event); // window already closed: send to a side output for audit
      return;
    }

    const key = `${event.cardFingerprint}|${windowStart}`;
    const state = this.windows.get(key) ?? { attempts: 0, declines: 0, alerted: false };
    state.attempts += 1;
    if (!event.approved) state.declines += 1;
    this.windows.set(key, state);

    // Emit early, as soon as the pattern is clear; do not wait for the window to close.
    const declineRate = state.declines / state.attempts;
    if (!state.alerted && state.attempts >= MIN_ATTEMPTS && declineRate >= MIN_DECLINE_RATE) {
      state.alerted = true;
      await this.emit({ cardFingerprint: event.cardFingerprint, windowStart, attempts: state.attempts, declineRate });
    }

    this.advanceWatermark(event.occurredAt);
  }

  private advanceWatermark(eventTime: number): void {
    this.maxEventTime = Math.max(this.maxEventTime, eventTime);
    this.watermark = this.maxEventTime - ALLOWED_LATENESS_MS;
    for (const [key] of this.windows) {
      const windowStart = Number(key.slice(key.lastIndexOf("|") + 1));
      if (windowStart + WINDOW_MS <= this.watermark) this.windows.delete(key); // state cleanup
    }
  }

  checkpoint(): Checkpoint {
    return { offsets: { ...this.offsets }, windows: [...this.windows], watermark: this.watermark };
  }
}

// Usage: one detector per assigned set of partitions, checkpointing every 10 seconds.
interface Consumer {
  assign(offsets: Record<number, string>): Promise<void>;
  records(): AsyncIterable<{ partition: number; nextOffset: string; value: Authorization }>;
}
interface CheckpointStore { load(job: string): Promise<Checkpoint | undefined>; save(job: string, cp: Checkpoint): Promise<void> }
declare const consumer: Consumer;
declare const checkpoints: CheckpointStore;
declare function publishAlert(alert: CardTestingAlert): Promise<void>; // idempotent on (card, windowStart)

const saved = await checkpoints.load("card-testing");
const detector = saved
  ? CardTestingDetector.restore(saved, publishAlert, (e) => console.warn(`late event ${e.authId}`))
  : new CardTestingDetector(publishAlert, (e) => console.warn(`late event ${e.authId}`));
await consumer.assign(saved?.offsets ?? {});

let lastCheckpoint = Date.now();
for await (const record of consumer.records()) {
  await detector.process(record.value, record.partition, record.nextOffset);
  if (Date.now() - lastCheckpoint > 10_000) {
    await checkpoints.save("card-testing", detector.checkpoint()); // offsets and state together
    lastCheckpoint = Date.now();
  }
}
```

ثلاثة خيارات تجعل هذا صحيحًا لا سريعًا فحسب. تُفهرس النوافذ بزمن الحدث، فينزل حدث جوال متأخر في دلو الدقائق الخمس حين وقع فعلًا. وتُحفظ الإزاحات والحالة في نقطة تفتيش واحدة، فبعد انهيار يعيد الكاشف تشغيل بالضبط الأحداث التي لم ترها حالته المستعادة. ولأن إعادة التشغيل قد تعيد إطلاق تنبيه صدر قبل الانهيار، فإن `publishAlert` متساوية القوى على البطاقة والنافذة (انظر [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/)). والعلامة المائية هنا استدلال بسيط «أقصى زمن حدث ناقص التأخر المسموح»؛ وتحسبها الأطر الحقيقية لكل قسم وتأخذ الحد الأدنى.

## متى تستخدمه

- حين تفقد النتائج قيمتها بسرعة: كشف الاحتيال، والتنبيه، والتسعير الديناميكي، وحجوزات المخزون، والتخصيص.
- حين تصل البيانات باستمرار وتريد حسابًا تزايديًا بدلًا من إعادة حساب كاملة متكررة.
- حين تحتاج صون عروض مشتقة (فهارس البحث، والذواكر المؤقتة، ونماذج القراءة) متزامنة مع تدفق تغييرات.
- حين تربط أحداثًا من عدة مصادر أو تقرن بينها ضمن نوافذ زمنية.
- حين تبني [معمارية كابا](../معمارية-كابا/)، حيث التدفق مسار المعالجة الوحيد.

## متى لا تستخدمه

- حين تكفي الحداثة كل ساعة أو يومية؛ فمهمة [الاستخراج والتحميل والتحويل](../الاستخراج-والتحميل-والتحويل/) دفعية أبسط بناءً، واختبارًا، وتشغيلًا.
- حين لا يحتاج كل حدث إلا ردّ فعل مستقل بلا حالة عبر الأحداث؛ فـ[المستهلك الموجّه بالأحداث](../المستهلك-الموجّه-بالأحداث/) عادي يكفي.
- حين يكون التحليل استكشافيًا أو مخصصًا على بيانات تاريخية؛ فاستعلام مستودع أو مهمة دفعية بأسلوب [الخريطة والاختزال](../الخريطة-والاختزال/) أنسب.
- حين لا يستطيع فريقك بعد تشغيل سجل متين، ومعالج ذي حالة، وتخزين نقاط تفتيش؛ فالكلفة التشغيلية حقيقية.
- حين يكون الترتيب العام الدقيق عبر كل الأحداث متطلبًا صارمًا؛ فالتدفقات تعطي ترتيبًا لكل قسم، لا ترتيبًا كليًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| نتائج في ثوانٍ بدلًا من ساعات | الأنظمة ذات الحالة الموزعة الدائمة التشغيل صعبة التشغيل |
| العمل التزايدي أرخص من إعادة الحساب المتكررة | يضيف زمن الحدث، والبيانات المتأخرة، والنوافذ تعقيدًا مفاهيميًا |
| يتوسع أفقيًا حسب المفتاح | تنشئ المفاتيح الساخنة انحرافًا لا يستطيع التقسيم وحده إصلاحه |
| تنجو الحالة ذات نقاط التفتيش من الأعطال بنتائج مرة واحدة فعليًا | تتطلب المرة الواحدة فعليًا مصارف متساوية القوى أو معاملاتية من طرف لطرف |
| يتوحد مع الدفعات حين يستطيع المعالج إعادة تشغيل التاريخ | اختبار الأنظمة المستمرة وتصحيحها أصعب من مهام الدفعات |

التوتر المحوري بين الكمون والاكتمال. أصدر مبكرًا فتتصرف بسرعة، لكن على بيانات قد تكون ناقصة؛ وانتظر العلامة المائية فتكون أكثر اكتمالًا، لكن أبطأ، وستظل بعض البيانات متأخرة. والتصاميم الجيدة للتدفقات تجعل تلك المقايضة صريحة لكل مخرج: نتائج مبكرة تخمينية للتنبيهات؛ ونتائج نهائية مصححة للفوترة؛ ومخرج جانبي لأي شيء أكثر تأخرًا مما أنت مستعد لانتظاره.

## ملاحظات التنفيذ

- **اختر المفتاح بعناية.** قسّم حسب الكيان الذي تحتاج حالته. وإعادة التقسيم في منتصف الخط ممكنة لكنها تكلّف خلطًا عبر الشبكة.
- **احصر حالتك.** يحتاج كل مشغّل ذي حالة قاعدة تنظيف (انتهاء صلاحية النافذة، ومدة البقاء)، وإلا تنمو الذاكرة للأبد.
- **احفظ نقاط تفتيش الحالة والإزاحات ذريًا.** حفظ أحدهما دون الآخر يسبب الفقد أو العدّ المزدوج.
- **اجعل المصارف متساوية القوى أو معاملاتية.** ستعيد إعادات التشغيل بعد العطل إصدار المخرجات الحديثة.
- **عالج [الضغط العكسي](../الضغط-العكسي/).** حين تتباطأ المصارف، يجب أن يبطئ المعالج قراءاته بدلًا من التخزين المؤقت بلا حد.
- **وجّه البيانات المتأخرة صراحة.** أرسل الأحداث التي خلف العلامة المائية إلى مخرج جانبي حتى تستطيع قياس التأخر وضبط التأخير المسموح.
- **اختبر بزمن مضبوط.** غذِّ أحداثًا بطوابع زمنية مختارة وقدّم العلامة المائية صراحة، بدلًا من الاعتماد على زمن الساعة الحقيقي.

## استخدامات معروفة

- Apache Flink، معالج تدفقات ذو حالة بنوافذ زمن الحدث، وعلامات مائية، ولقطات موزعة لحالة المرة الواحدة بالضبط.
- Kafka Streams، مكتبة Java تشغّل معالجة التدفقات داخل التطبيقات العادية، بحالة مدعومة بمواضيع سجلات التغيير.
- Google Cloud Dataflow وApache Beam، اللذان ينفذان نموذج Dataflow الذي وصفه Akidau وزملاؤه.
- Apache Spark Structured Streaming، الذي يشغّل استعلامات التدفق على محرك Spark.
- Azure Stream Analytics وAmazon Managed Service for Apache Flink، خدمتان مُدارتان لمهام التدفق.

## أنماط ذات صلة

- [معمارية كابا](../معمارية-كابا/): معمارية تجعل معالجة التدفقات مسار المعالجة الوحيد، معيدةً معالجة التاريخ بإعادة تشغيل السجل.
- [معمارية لامدا](../معمارية-لامدا/): تقرن طبقة سرعة تدفقية بطبقة دفعات.
- [النوافذ الزمنية](../النوافذ-الزمنية/): كيف يجمّع معالج التدفقات الأحداث غير المحدودة في دلاء محدودة للتجميع.
- [العلامة المائية](../العلامة-المائية/): كيف يقرر معالج التدفقات أن نافذة مكتملة بما يكفي للإصدار.
- [الخريطة والاختزال](../الخريطة-والاختزال/): النظير الدفعي؛ وتطبق معالجة التدفقات مشغّلات مفهرسة مشابهة باستمرار.
- [المستهلك الموجّه بالأحداث](../المستهلك-الموجّه-بالأحداث/): يتفاعل مع الرسائل واحدة تلو الأخرى دون آليات الحالة، والزمن، ونقاط التفتيش.
- [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/): يحوّل تغييرات قواعد البيانات إلى تدفقات تستطيع المعالجات استهلاكها.
- [الضغط العكسي](../الضغط-العكسي/): يمنع مصدرًا سريعًا من إغراق مشغّل أو مصرف بطيء.

## المراجع وقراءات إضافية

- Tyler Akidau وSlava Chernyak وReuven Lax، *Streaming Systems: The What, Where, When, and How of Large-Scale Data Processing*، O'Reilly Media، 2018. <https://www.oreilly.com/library/view/streaming-systems/9781491983867/>
- Tyler Akidau وآخرون، «The Dataflow Model: A Practical Approach to Balancing Correctness, Latency, and Cost in Massive-Scale, Unbounded, Out-of-Order Data Processing»، *Proceedings of the VLDB Endowment*، المجلد 8، العدد 12، 2015. <https://www.vldb.org/pvldb/vol8/p1792-Akidau.pdf>
- Tyler Akidau، «The world beyond batch: Streaming 101»، O'Reilly Radar، 2015. <https://www.oreilly.com/radar/the-world-beyond-batch-streaming-101/>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017، الفصل 11، «Stream Processing». <https://dataintensive.net/>
- Jay Kreps، *I Heart Logs: Event Data, Stream Processing, and Data Integration*، O'Reilly Media، 2014. <https://www.oreilly.com/library/view/i-heart-logs/9781491909379/>
- توثيق Apache Flink. <https://nightlies.apache.org/flink/flink-docs-stable/>
- توثيق Apache Kafka، «Kafka Streams». <https://kafka.apache.org/documentation/streams/>
- ويكيبيديا، «Stream processing». <https://en.wikipedia.org/wiki/Stream_processing>
