---
title: النوافذ الزمنية
slug: النوافذ-الزمنية
category: data
kind: pattern
summary: قطّع تدفقًا غير محدود من الأحداث إلى مجموعات محدودة مبنية على الزمن حتى تستطيع التجميع، والربط، وإصدار النتائج باستمرار.
aliases:
  - النوافذ الزمنية
  - نوافذ التدفق
  - التجميع بالنوافذ
  - Windowing
  - Stream windowing
  - Windowed aggregation
tags:
  - stream-processing
  - event-time
  - aggregation
  - data-engineering
related:
  - معالجة-التدفقات
  - العلامة-المائية
  - معمارية-كابا
  - معمارية-لامدا
  - العرض-المجسّد
  - التقاط-تغيّر-البيانات
  - الضغط-العكسي
---
# النوافذ الزمنية

## ملخص

تجمّع النوافذ الزمنية أحداث تدفق غير محدود في قطع محدودة، عادةً حسب الزمن، حتى يكون للعمليات التي تحتاج بداية ونهاية (المجاميع، والأعداد، والمتوسطات، والربطات، وأعلى N) شيء محدود تعمل عليه. والأشكال الثلاثة الأساسية النوافذ المتعاقبة، والنوافذ القافزة (المنزلقة)، ونوافذ الجلسات. وتجمع كل نافذة الأحداث، وتحمل المجاميع الجزئية في الحالة، وتصدر نتيجة حين يقرر النظام أن النافذة مكتملة.

## أسماء أخرى

نوافذ التدفق (Stream windowing)، والتجميع بالنوافذ (Windowed aggregation). وتقول بعض المنتجات «نافذة منزلقة» لما تسميه هذه الصفحة نافذة قافزة، وتحتفظ بـ«المنزلقة» لنافذة تتحرك مع كل حدث.

## الغرض

جعل التجميع على تدفق لا ينتهي معرّفًا جيدًا بحصره في الزمن (أو العدد)، وإسناد كل حدث إلى النوافذ حسب زمن وقوع الحدث لا زمن وصوله، حتى تكون النتائج صحيحة وقابلة لإعادة الإنتاج حتى حين تظهر البيانات متأخرة أو خارج الترتيب.

## المشكلة

افترض أنك تشغّل منصة مدفوعات بطاقات ويطلب فريق الاحتيال قاعدة بسيطة: علّم أي بطاقة تجري أكثر من خمس عمليات شراء في عشر دقائق. ويريد فريق آخر الإيرادات لكل تاجر لكل دقيقة على لوحة حية. ويريد ثالث معرفة كم يتصفح المتسوقون قبل أن يشتروا.

في مهمة دفعية هذه سهلة: حمّل بيانات أمس، وجمّع حسب البطاقة ودلو العشر دقائق، وعُدّ. وعلى تدفق لا توجد «بيانات أمس». لا تتوقف الأحداث عن الوصول أبدًا، فليس لـ«عُدّ المشتريات لكل بطاقة» جواب، بل جواب حتى الآن فقط. وإن حفظت إجماليًا جاريًا للأبد، ينمو الرقم بلا حد ولا يخبرك أبدًا بشيء عن آخر عشر دقائق. وإن استخدمت ساعة جهاز المعالجة («عُدّ ما وصل في آخر عشر دقائق»)، يتغير الجواب حسب تأخيرات الشبكة، وتأخر المستهلك، وهل تعيد تشغيل بيانات الأسبوع الماضي بعد إصلاح علة. وهاتف خزّن ثلاث عمليات شراء مؤقتًا أثناء انقطاعه في نفق يسلّمها متأخرة عشرين دقيقة، فتضعها نافذة زمن المعالجة في الدلو الخاطئ أو تفوّت نمط الاحتيال كليًا.

تحتاج طريقة لقول «هذه الأحداث تنتمي معًا» دقيقة، ومحدودة، ومبنية على متى حدثت الأشياء فعلًا.

## السياق والقوى المؤثرة

- **مدخلات غير محدودة.** ليس لـ[التدفق](https://en.wikipedia.org/wiki/Stream_processing) نهاية، فيجب أن يُحصر أي تجميع في قطعة محدودة منه.
- **زمن الحدث يختلف عن زمن المعالجة.** تحمل الأحداث زمن وقوعها؛ وتصل لاحقًا، أحيانًا لاحقًا بكثير، وليس بالترتيب.
- **الكمون مهم.** تريد اللوحات وقواعد الاحتيال النتائج خلال ثوانٍ، لا بعد دفعة ليلية.
- **الصحة مهمة أيضًا.** تريد المالية أن تطابق الإيرادات لكل دقيقة دفتر الأستاذ، بما فيها الأحداث المتأخرة.
- **الحالة تكلّف ذاكرة.** تحمل كل نافذة مفتوحة مجاميع جزئية لكل مفتاح، وتضاعف النوافذ الطويلة أو المتداخلة تلك الحالة.
- **يجب أن تتفق إعادات التشغيل مع التشغيلات الحية.** حين تعيد معالجة التاريخ بعد إصلاح علة، تريد الأجوبة نفسها التي كنت ستحصل عليها حيًّا.
- **تأتي أسئلة العمل بأشكال مختلفة.** تحتاج فترات التقارير الثابتة، والمقاييس المتدحرجة المنعّمة، ودفقات النشاط المفصولة بفترات خمول كلٌّ منها شكل نافذة مختلفًا.

## الحل

قسّم التدفق بـ**مُسنِد نوافذ**، واحمل حالة لكل نافذة، وأطلق كل نافذة حين يقول **مُطلِق** إنها جاهزة. وابنِ الإسناد على **زمن الحدث**، الطابع الزمني داخل الحدث، حتى ينزل المدخل نفسه دائمًا في النوافذ نفسها بغض النظر عن وقت معالجته.

أشكال النوافذ الشائعة:

- **النوافذ المتعاقبة (Tumbling).** حجم ثابت، بلا تداخل، بلا فجوات: من 12:00 إلى 12:01، ومن 12:01 إلى 12:02. ينتمي كل حدث إلى نافذة واحدة بالضبط. استخدمها لفترات التقارير مثل الإيرادات لكل دقيقة.
- **النوافذ القافزة (Hopping).** حجم ثابت، تتقدم بخطوة أصغر: طولها عشر دقائق، تبدأ كل دقيقة. ينتمي كل حدث إلى عدد من النوافذ يساوي الحجم مقسومًا على الخطوة (عشر هنا). استخدمها للمقاييس المتدحرجة مثل «المشتريات في آخر عشر دقائق، محدثة كل دقيقة». وتسميها Apache Beam وApache Flink نوافذ منزلقة.
- **نوافذ الجلسات (Session).** حجم متغير، لكل مفتاح، تُغلق بفجوة خمول: تنتهي جلسة حين لا يفعل مستخدم شيئًا لثلاثين دقيقة. وتندمج الجلسات حين يربط حدث جديد اثنتين منها.
- **النافذة العامة بمُطلِقات مخصصة.** نافذة واحدة لكل الزمن لكل مفتاح، تُطلق على عدد أو مؤقت. مفيدة مخرجَ طوارئ، ونادرًا ما تكون الخيار الأول.
- **نوافذ العدد.** «كل 100 حدث» بدلًا من مدة زمنية. بسيطة، لكن النتائج تعتمد على ترتيب الوصول وأصعب في التفكير.

المشاركون:

- **مُسنِد النوافذ**: يعيّن الطابع الزمني لحدث إلى صفر أو أكثر من النوافذ.
- **حالة النافذة**: لكل مفتاح ونافذة، مجموع جزئي (مجموع جارٍ بدلًا من قائمة أحداث، حيث أمكن).
- **دالة التجميع**: طيّ تزايدي بـ`init` و`add`، و`merge` للجلسات.
- **المُطلِق**: يقرر متى يصدر. عادةً «تجاوزت [العلامة المائية](../العلامة-المائية/) نهاية النافذة»، أحيانًا مع نتائج تخمينية مبكرة أو تحديثات متأخرة.
- **سياسة التأخر**: ماذا تفعل بحدث أُطلقت نافذته بالفعل: أسقطه، أو أرسله إلى مخرج جانبي، أو حدّث النتيجة.

تجيب النوافذ الزمنية عن *أين* في زمن الحدث تُحسب كل نتيجة. وتجيب العلامة المائية عن *متى* في زمن المعالجة يكون إصدارها آمنًا. وتحتاج الاثنين، ولهذا هما مُدخلان منفصلان في الفهرس.

## البنية

```mermaid
flowchart LR
    Source["Event source<br/>(Kafka topic, Kinesis stream)"] --> Assign["Window assigner<br/>tumbling / hopping / session"]
    Assign --> State["Per-key, per-window state<br/>(partial aggregates)"]
    WM["Watermark<br/>(event-time progress)"] --> Trigger["Trigger"]
    State --> Trigger
    Trigger -->|"window complete"| Sink["Results sink<br/>(table, topic, dashboard)"]
    Trigger -->|"late event"| Late["Side output or update"]
```

تدخل الأحداث مفهرسة بشيء ذي معنى (البطاقة، والتاجر، والمستخدم). يقرأ المُسنِد الطابع الزمني للحدث ويضع الحدث في نافذة واحدة (متعاقبة)، أو عدة (قافزة)، أو جلسة جديدة قد تندمج مع الموجودة. ولا يُخزّن إلا المجموع الجزئي. ويراقب المُطلِق تقدم زمن الحدث، وحين تتجاوز العلامة المائية نهاية نافذة يصدر النتيجة ويحرر الحالة. والأحداث التي تصل بعد إطلاق نافذتها تذهب إلى سياسة تأخر بدلًا من أن تضيع بصمت.

## مثال

تنفذ TypeScript التالية مُسنِدات نوافذ بزمن الحدث، ومجمّعًا تزايديًا بالنوافذ، ومنشئ نوافذ جلسات. وهو المنطق الذي توفره أطر مثل Flink وBeam وKafka Streams؛ وكتابته تُظهر بالضبط ما تحفظه تلك الأطر في الحالة.

```typescript
/** A half-open event-time interval [start, end), in epoch milliseconds. */
export interface TimeWindow {
  readonly start: number;
  readonly end: number;
}

export interface WindowAssigner {
  assign(timestamp: number): TimeWindow[];
}

const floorTo = (ts: number, step: number, offset = 0): number =>
  ts - ((((ts - offset) % step) + step) % step);

export class TumblingWindows implements WindowAssigner {
  constructor(private readonly sizeMs: number, private readonly offsetMs = 0) {}

  assign(timestamp: number): TimeWindow[] {
    const start = floorTo(timestamp, this.sizeMs, this.offsetMs);
    return [{ start, end: start + this.sizeMs }];
  }
}

export class HoppingWindows implements WindowAssigner {
  constructor(private readonly sizeMs: number, private readonly advanceMs: number) {
    if (sizeMs % advanceMs !== 0) throw new Error("size must be a multiple of advance");
  }

  assign(timestamp: number): TimeWindow[] {
    const windows: TimeWindow[] = [];
    for (let start = floorTo(timestamp, this.advanceMs); start > timestamp - this.sizeMs; start -= this.advanceMs) {
      windows.push({ start, end: start + this.sizeMs });
    }
    return windows;
  }
}

export interface Aggregation<E, A> {
  init(): A;
  add(acc: A, event: E): A;
  merge(a: A, b: A): A;
}

export interface WindowResult<A> {
  key: string;
  window: TimeWindow;
  value: A;
}

interface Pane<A> {
  window: TimeWindow;
  acc: A;
}

export class WindowedAggregator<E, A> {
  private readonly panes = new Map<string, Pane<A>>(); // "key|start|end" -> pane
  private watermark = Number.NEGATIVE_INFINITY;
  lateEvents = 0;

  constructor(
    private readonly assigner: WindowAssigner,
    private readonly keyOf: (event: E) => string,
    private readonly timeOf: (event: E) => number,
    private readonly aggregation: Aggregation<E, A>,
    private readonly emit: (result: WindowResult<A>) => void,
  ) {}

  add(event: E): void {
    const key = this.keyOf(event);
    for (const window of this.assigner.assign(this.timeOf(event))) {
      if (window.end <= this.watermark) {
        this.lateEvents++; // window already fired; a real system might route this to a side output
        continue;
      }
      const id = `${key}|${window.start}|${window.end}`;
      const pane = this.panes.get(id) ?? { window, acc: this.aggregation.init() };
      pane.acc = this.aggregation.add(pane.acc, event);
      this.panes.set(id, pane);
    }
  }

  /** Called when the watermark advances: fire and discard every window that is now complete. */
  advanceWatermark(watermark: number): void {
    if (watermark <= this.watermark) return;
    this.watermark = watermark;
    const ready = [...this.panes.entries()]
      .filter(([, pane]) => pane.window.end <= watermark)
      .sort(([, a], [, b]) => a.window.end - b.window.end);
    for (const [id, pane] of ready) {
      this.panes.delete(id);
      this.emit({ key: id.split("|")[0], window: pane.window, value: pane.acc });
    }
  }
}

export class SessionWindower<E, A> {
  private readonly sessions = new Map<string, Pane<A>[]>();
  private watermark = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly gapMs: number,
    private readonly keyOf: (event: E) => string,
    private readonly timeOf: (event: E) => number,
    private readonly aggregation: Aggregation<E, A>,
    private readonly emit: (result: WindowResult<A>) => void,
  ) {}

  add(event: E): void {
    const key = this.keyOf(event);
    const ts = this.timeOf(event);
    if (ts + this.gapMs <= this.watermark) return; // too late to open or extend a session

    let merged: Pane<A> = {
      window: { start: ts, end: ts + this.gapMs },
      acc: this.aggregation.add(this.aggregation.init(), event),
    };
    const keep: Pane<A>[] = [];
    for (const s of this.sessions.get(key) ?? []) {
      const overlaps = s.window.start < merged.window.end && merged.window.start < s.window.end;
      if (!overlaps) {
        keep.push(s);
        continue;
      }
      merged = {
        window: {
          start: Math.min(s.window.start, merged.window.start),
          end: Math.max(s.window.end, merged.window.end),
        },
        acc: this.aggregation.merge(s.acc, merged.acc),
      };
    }
    keep.push(merged);
    this.sessions.set(key, keep);
  }

  advanceWatermark(watermark: number): void {
    this.watermark = Math.max(this.watermark, watermark);
    for (const [key, list] of this.sessions) {
      const open = list.filter((s) => s.window.end > this.watermark);
      for (const s of list) if (s.window.end <= this.watermark) this.emit({ key, window: s.window, value: s.acc });
      if (open.length) this.sessions.set(key, open);
      else this.sessions.delete(key);
    }
  }
}
```

إليك قاعدة الاحتيال ومقياس جلسة تصفح موصولين. في الإنتاج تأتي العلامة المائية من المصدر (انظر [العلامة المائية](../العلامة-المائية/))؛ وهنا تُقدَّم يدويًا لإبقاء المثال مكتفيًا بذاته.

```typescript
interface CardPayment {
  cardId: string;
  merchantId: string;
  amountCents: number;
  occurredAt: number; // event time from the terminal, not arrival time
}

interface PageView {
  userId: string;
  path: string;
  occurredAt: number;
}

const MINUTE = 60_000;

const countPayments: Aggregation<CardPayment, number> = {
  init: () => 0,
  add: (n) => n + 1,
  merge: (a, b) => a + b,
};

const fraudCheck = new WindowedAggregator<CardPayment, number>(
  new HoppingWindows(10 * MINUTE, MINUTE),
  (p) => p.cardId,
  (p) => p.occurredAt,
  countPayments,
  ({ key, window, value }) => {
    if (value > 5) console.warn(`card ${key}: ${value} payments in [${new Date(window.start).toISOString()}, +10m)`);
  },
);

const sessions = new SessionWindower<PageView, { views: number; paths: Set<string> }>(
  30 * MINUTE,
  (v) => v.userId,
  (v) => v.occurredAt,
  {
    init: () => ({ views: 0, paths: new Set<string>() }),
    add: (acc, v) => ({ views: acc.views + 1, paths: new Set([...acc.paths, v.path]) }),
    merge: (a, b) => ({ views: a.views + b.views, paths: new Set([...a.paths, ...b.paths]) }),
  },
  ({ key, window, value }) =>
    console.log(`user ${key}: ${value.views} views over ${(window.end - window.start) / MINUTE} min`),
);

const t0 = Date.UTC(2026, 5, 1, 12, 0);
for (let i = 0; i < 7; i++) {
  fraudCheck.add({ cardId: "card-42", merchantId: "m-9", amountCents: 1_999, occurredAt: t0 + i * 45_000 });
}
sessions.add({ userId: "u-7", path: "/shoes", occurredAt: t0 });
sessions.add({ userId: "u-7", path: "/cart", occurredAt: t0 + 20 * MINUTE });

fraudCheck.advanceWatermark(t0 + 11 * MINUTE); // fires the windows that ended by 12:11
sessions.advanceWatermark(t0 + 51 * MINUTE);   // session ended at 12:50, so it fires
```

ثلاث تفاصيل مهمة. تأتي الطوابع الزمنية من طرفية الدفع، فتعطي إعادة تشغيل الأحداث نفسها الأسبوع القادم النوافذ نفسها. والحالة لكل نافذة رقم، لا قائمة مدفوعات، ما يبقي الذاكرة متناسبة مع المفاتيح مضروبة في النوافذ المفتوحة لا مع حجم الأحداث. ويدمج منشئ نوافذ الجلسات الجلسات المتداخلة، ولهذا يحتاج تجميعه دالة `merge`.

## متى تستخدمه

- حين تجمّع أو تربط على تدفق غير محدود ولسؤال العمل نطاق زمني طبيعي: لكل دقيقة، ولكل ساعة، وآخر عشر دقائق، ولكل زيارة.
- حين يمكن أن تصل الأحداث متأخرة أو خارج الترتيب، وتريد نتائج مبنية على متى حدثت الأشياء.
- حين تحتاج مقاييس شبه آنية للوحات، أو التنبيه، أو قواعد الاحتيال، أو قياسات إنترنت الأشياء (IoT).
- حين تريد أن تنتج إعادة معالجة البيانات التاريخية النتائج نفسها التي ينتجها الخط الحي، كما في [معمارية كابا](../معمارية-كابا/).
- حين تربط تدفقين (النقرات مع الظهورات، والطلبات مع الشحنات) وتحتاج حصر مدة انتظارك لتطابق.

## متى لا تستخدمه

- حين يكون السؤال عن كل التاريخ، مثل إنفاق عميل مدى الحياة. احفظ مجموعًا جاريًا أو [العرض المجسّد](../العرض-المجسّد/) بدلًا من ذلك.
- حين تكون البيانات محدودة وتصل على دفعات تستطيع معالجتها لاحقًا. فـ`GROUP BY` عادي على جدول أبسط.
- حين تحتاج القيمة الحالية لكيان (رصيد حساب، وعدد مخزون)، لا ملخصًا محصورًا زمنيًا. فذلك جدول أو مخزن حالة، لا نافذة.
- حين يكون الترتيب حسب الوصول هو ما يعنيه العمل فعلًا، مثلًا تحديد معدل الطلبات كما يتلقاها الخادم. فمنطق زمن المعالجة أبسط وصحيح هناك.
- حين ستنشئ نوافذ قافزة بخطوة صغيرة جدًا على حجم طويل (نافذة 24 ساعة تتقدم كل ثانية) عشرات آلاف النوافذ لكل حدث. استخدم بنية مختلفة، مثل دلاء مجمّعة مسبقًا تُجمع عند القراءة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تحوّل تدفقًا لا ينتهي إلى أسئلة محدودة قابلة للإجابة | تضيف حالة لكل مفتاح ونافذة يجب حفظ نقاط تفتيش لها واستعادتها |
| تعطي نوافذ زمن الحدث نتائج قابلة لإعادة الإنتاج عبر إعادات التشغيل | تتطلب استراتيجية علامة مائية وسياسة تأخر، وكلتاهما صعبة الضبط |
| يبقي التجميع التزايدي الذاكرة صغيرة | بعض المجاميع (الأعداد المتميزة الدقيقة، والوسيطات) لا تختزل إلى مُراكِم صغير |
| تُعيَّن أشكال النوافذ مباشرة إلى أسئلة العمل | تضاعف النوافذ القافزة العمل بنسبة الحجم إلى الخطوة |
| تلتقط نوافذ الجلسات سلوك المستخدم بلا حدود ثابتة | تعقّد عمليات دمج الجلسات الحالة وتجعل النتائج أصعب تفسيرًا |

التوتر المحوري بين الكمون، والاكتمال، والكلفة، المقايضة الثلاثية نفسها التي تضعها ورقة نموذج Dataflow في مركزها. تعطي النوافذ القصيرة والإطلاق المبكر أرقامًا طازجة قد تُراجع لاحقًا. ويعطي الانتظار أطول للمتخلفين أرقامًا كاملة تصل متأخرة. وإبقاء النوافذ مفتوحة أطول، أو حفظ كثير من المتداخلة، يكلّف ذاكرة. اختر شكل النافذة من السؤال المطروح، ثم قرر كم أنت مستعد للتأخر، واجعل ذلك الخيار صريحًا في المُطلِق وسياسة التأخر بدلًا من الأمل في أن تصل البيانات بالترتيب.

## ملاحظات التنفيذ

- **فضّل التجميع التزايدي.** خزّن مُراكِمًا، لا الأحداث. وحين لا يمكن أن يكون التجميع تزايديًا (مئين، أو عدد متميز)، فكّر في رسم تقريبي مثل HyperLogLog أو t-digest.
- **حاذِ النوافذ عن قصد.** تضع النوافذ المتعاقبة المحاذاة إلى بداية الحقبة نوافذ كل مفتاح على الحدود نفسها، ما ينتج دفقات مخرجات عند كل حد. وتقبل معظم الأطر إزاحة للمناطق الزمنية (نافذة يومية محاذاة إلى منتصف الليل المحلي).
- **عامل النوافذ فترات نصف مفتوحة.** تتجنب `[start, end)` العدّ المزدوج لحدث ينزل بالضبط على حد.
- **قرر بشأن البيانات المتأخرة مسبقًا.** الخيارات الإسقاط، أو العدّ ثم الإسقاط، أو المخرج الجانبي، أو التأخر المسموح الذي يعيد إطلاق نتيجة محدثة. ويجب أن يعالج المستهلكون اللاحقون التحديثات إن اخترت الأخير، عادةً بالإدراج أو التحديث على المفتاح والنافذة.
- **راقب نمو الحالة.** قد تستنفد جلسات ملايين المستخدمين، أو النوافذ القافزة الطويلة، الذاكرة. استخدم واجهة حالة خلفية تفيض إلى القرص (يستخدم Flink مكتبة RocksDB لهذا) وراقب حجم الحالة.
- **اختبر بساعة قابلة للتحكم.** غذِّ أحداثًا بطوابع زمنية صريحة وقدّم العلامة المائية يدويًا، كما يفعل المثال. وضمّن أحداثًا خارج الترتيب ومتأخرة في كل اختبار.
- **استخدم نوافذ زمن المعالجة عن قصد فقط.** فهي مناسبة للمقاييس التشغيلية مثل «الرسائل المستهلكة في الثانية»، حيث الوصول هو ما تعنيه.

## استخدامات معروفة

- يوفر Apache Flink نوافذ متعاقبة، ومنزلقة، وجلسات، وعامة على التدفقات المفهرسة، بمُطلِقات، ومُخرِجات، وتأخر مسموح.
- يقدّم Apache Beam، وGoogle Cloud Dataflow الذي يشغّله، نوافذ ثابتة، ومنزلقة، وجلسات مبنية على نموذج Dataflow.
- يدعم Kafka Streams نوافذ متعاقبة، وقافزة، ومنزلقة، وجلسات، بفترة سماح للسجلات المتأخرة.
- يكشف Azure Stream Analytics نوافذ متعاقبة، وقافزة، ومنزلقة، وجلسات، ولقطات دوالَّ SQL.
- يجمّع Spark Structured Streaming حسب `window()` و`session_window()` على أعمدة زمن الحدث بعلامات مائية.

## أنماط ذات صلة

- [معالجة التدفقات](../معالجة-التدفقات/): النمط الأوسع؛ والنوافذ الزمنية هي الطريقة التي تجعل بها معالجات التدفقات التجميع محدودًا.
- [العلامة المائية](../العلامة-المائية/): تقرر متى تكون نافذة زمن الحدث مكتملة بما يكفي للإطلاق؛ وتقرر النوافذ الزمنية إلى أي نافذة ينتمي الحدث.
- [معمارية كابا](../معمارية-كابا/): تعتمد على نوافذ زمن الحدث حتى تعيد إعادة تشغيل السجل إنتاج النتائج السابقة.
- [معمارية لامدا](../معمارية-لامدا/): تقرن طبقة سرعة بنوافذ بطبقة دفعات تصححها لاحقًا.
- [العرض المجسّد](../العرض-المجسّد/): مصرف شائع لنتائج النوافذ، والبديل حين تحتاج مجاميع لكل الزمن.
- [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/): مصدر متكرر لتدفقات الأحداث التي تُقسّم إلى نوافذ.
- [الضغط العكسي](../الضغط-العكسي/): يمنع تجميعًا بطيئًا بالنوافذ من الإغراق حين يتجاوزه المدخل.

## المراجع وقراءات إضافية

- Tyler Akidau وSlava Chernyak وReuven Lax، *Streaming Systems: The What, Where, When, and How of Large-Scale Data Processing*، O'Reilly Media، 2018. يغطي الفصلان 2 و4 النوافذ الزمنية بعمق.
- Tyler Akidau وآخرون، «The Dataflow Model: A Practical Approach to Balancing Correctness, Latency, and Cost in Massive-Scale, Unbounded, Out-of-Order Data Processing»، *Proceedings of the VLDB Endowment*، المجلد 8، العدد 12، 2015. <https://doi.org/10.14778/2824032.2824076>
- Tyler Akidau، «The world beyond batch: Streaming 101»، O'Reilly Radar، 2015. <https://www.oreilly.com/radar/the-world-beyond-batch-streaming-101/>
- Tyler Akidau، «The world beyond batch: Streaming 102»، O'Reilly Radar، 2016. <https://www.oreilly.com/radar/the-world-beyond-batch-streaming-102/>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017، الفصل 11، «Stream Processing». <https://dataintensive.net/>
- توثيق Apache Flink، «Windows». <https://nightlies.apache.org/flink/flink-docs-stable/docs/dev/datastream/operators/windows/>
- توثيق Apache Beam، «Beam Programming Guide»، قسم النوافذ. <https://beam.apache.org/documentation/programming-guide/>
- توثيق Apache Kafka، «Streams DSL»، قسم النوافذ. <https://kafka.apache.org/documentation/streams/developer-guide/dsl-api.html>
- Microsoft، «Introduction to Stream Analytics windowing functions»، توثيق Azure. <https://learn.microsoft.com/en-us/azure/stream-analytics/stream-analytics-window-functions>
