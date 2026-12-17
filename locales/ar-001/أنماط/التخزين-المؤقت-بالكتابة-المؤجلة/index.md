---
title: التخزين المؤقت بالكتابة المؤجلة
slug: التخزين-المؤقت-بالكتابة-المؤجلة
category: data
kind: pattern
summary: أقرّ بالكتابات حالما تحملها الذاكرة المؤقتة، واحفظها في نظام السجل لاحقًا في دفعات مدموجة.
aliases:
  - التخزين المؤقت بالكتابة المؤجلة
  - الذاكرة المؤقتة بالكتابة الراجعة
  - الكتابة الكسولة
  - Write-Behind Cache
  - Write-back cache
  - Lazy write
tags:
  - caching
  - performance
  - write-optimization
  - durability
related:
  - التخزين-المؤقت-بالكتابة-عبره
  - التخزين-المؤقت-بالقراءة-عبره
  - التخزين-المؤقت-الجانبي
  - موازنة-الحمل-عبر-الطوابير
  - الضغط-العكسي
  - سجل-الكتابة-المسبقة
  - قاعدة-البيانات-المشغولة
---
# التخزين المؤقت بالكتابة المؤجلة

## ملخص

تقبل الذاكرة المؤقتة بالكتابة المؤجلة كتابةً، وتحدّث نسختها في الذاكرة، وتعلّم المُدخل متسخًا، وتعود فورًا. ويكتب مفرِّغ في الخلفية المُدخلات المتسخة لاحقًا إلى نظام السجل، عادةً في دفعات، وتنطوي عدة تحديثات للمفتاح نفسه في كتابة قاعدة بيانات واحدة. فتحصل على كتابات سريعة جدًا وحِمل قاعدة بيانات أقل بكثير، وتقبل أن انهيارًا قد يفقد الكتابات التي لم تُفرّغ بعد.

## أسماء أخرى

الذاكرة المؤقتة بالكتابة الراجعة (write-back cache، المصطلح العتادي)، والكتابة الكسولة (lazy write). وتسمي أنظمة التشغيل الآلية نفسها الكتابة المؤجلة أو الكتابة الراجعة للصفحات المتسخة.

## الغرض

فك ارتباط زمن كتابات التطبيق وحجمها عن سعة المخزن الخلفي، بامتصاص الكتابات في الذاكرة وحفظها لاتزامنيًا، مدموجة ومجمّعة في دفعات، بينما تستمر القراءات في رؤية أحدث قيمة من الذاكرة المؤقتة.

## المشكلة

تتيح خدمة بث فيديو للمشاهدين الاستئناف من حيث توقفوا. يرسل كل مشغّل موضع التشغيل الحالي كل 10 ثوانٍ. ومع 400,000 مشاهد متزامن، هذا 40,000 تحديث في الثانية لجدول `playback_positions`، يكتب كلها تقريبًا فوق صف كُتب قبل 10 ثوانٍ.

تنجح كتابة كل تحديث مباشرة إلى قاعدة البيانات في الاختبار وتنهار في ليلة جمعة. تقضي قاعدة البيانات الأساسية وقتها في عمليات إدراج أو تحديث ضئيلة لصف واحد، وينمو سجل الكتابة المسبقة بسرعة، وتتأخر النسخ المتماثلة، وتبطؤ الاستعلامات المهمة فعلًا (التسجيلات، والمدفوعات). هذا النمط المضاد [قاعدة البيانات المشغولة](../قاعدة-البيانات-المشغولة/) بسبب حجم الكتابات لا القراءات.

لكن انظر إلى ما يحتاجه العمل. إن انهارت الخدمة واستأنف مشاهد قبل حيث توقف بـ20 ثانية، فلن يقدّم أحد تذكرة. وما يهم أن يكون أحدث موضع مرئيًا فورًا للمشاهد نفسه على جهاز آخر، وأن يستقر في النهاية في تخزين متين. وكتابة 40,000 صف في الثانية للحصول على ذلك هدر: تُكتب فوق معظم تلك الكتابات قبل أن يقرأها أحد.

## السياق والقوى المؤثرة

- **الكتابات متكررة ومكررة.** تُحدّث المفاتيح نفسها مرات كثيرة في نافذة قصيرة، فمعظم القيم الوسيطة بلا قيمة.
- **زمن الكتابة مهم للمستدعي.** ينبغي ألا ينتظر العملاء رحلة ذهاب وإياب إلى قاعدة البيانات لكل تحديث صغير.
- **للمخزن سعة كتابة محدودة.** الكتابات المجمّعة أرخص بكثير لكل صف من الفردية.
- **بعض فقدان البيانات مقبول، ومحدود.** فقدان آخر بضع ثوانٍ من التحديثات بعد انهيار محتمل لهذه البيانات.
- **يجب أن ترى القراءات أحدث كتابة.** الذاكرة المؤقتة، لا قاعدة البيانات، هي النسخة الأحدث بينما الكتابات معلقة.
- **يجب ألا تُسقط الإخفاقات في المخزن الكتّاب.** ينبغي امتصاص انقطاع قصير لقاعدة البيانات، ضمن حدود.

## الحل

اجعل الذاكرة المؤقتة أول مكان تهبط فيه الكتابة. عند `set`، حدّث القيمة المخزنة مؤقتًا وسجّل المفتاح في مجموعة متسخة، النسخة البرمجية من [البت المتسخ](https://en.wikipedia.org/wiki/Dirty_bit) في الذاكرة المؤقتة العتادية. ويعمل مفرِّغ على فترات، أو حين تكبر المجموعة المتسخة، فيأخذ دفعة من المُدخلات المتسخة، ويكتبها إلى نظام السجل في عملية واحدة. ولأن المجموعة المتسخة مفهرسة بالمفتاح، تنطوي التحديثات المتعددة لمفتاح بين التفريغات في آخرها.

المشاركون:

- **العميل**: الشيفرة التي تقرأ القيم وتكتبها بالمفتاح.
- **الذاكرة المؤقتة بالكتابة المؤجلة**: تحمل القيم الحالية والمجموعة المتسخة، وتقبل الكتابات، وتخدم القراءات.
- **المفرِّغ**: مهمة خلفية تفرّغ المُدخلات المتسخة في دفعات، وتعيد محاولة الإخفاقات، وتطبق [الضغط العكسي](../الضغط-العكسي/) حين يكبر المتأخر.
- **كاتب الدفعات**: المحوّل الذي يحفظ دفعة في نظام السجل دون أثر للتكرار.
- **نظام السجل**: المخزن المتين، الذي يتأخر عن الذاكرة المؤقتة حتى فترة تفريغ واحدة زائد أي تأخير إعادة محاولة.

الكتابة المؤجلة الشقيق اللاتزامني لـ[التخزين المؤقت بالكتابة عبره](../التخزين-المؤقت-بالكتابة-عبره/). تقرّ الكتابة عبرها بعد التزام قاعدة البيانات، فهي متينة وأبطأ. وتقرّ الكتابة المؤجلة بعد تحديث الذاكرة المؤقتة، فهي سريعة ومتينة فقط بقدر الذاكرة المؤقتة حتى التفريغ. وتختلف أيضًا عن [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/)، الذي يخزّن كل طلب مؤقتًا في طابور متين: يحفظ الطابور كل رسالة، بينما تتخلص الكتابة المؤجلة عمدًا من القيم الوسيطة ولا تحفظ إلا أحدث حالة لكل مفتاح.

## البنية

```mermaid
sequenceDiagram
    participant C as Client
    participant WB as Write-behind cache
    participant F as Flusher
    participant DB as System of record
    C->>WB: set(k1, v1)
    WB-->>C: ok (in memory, k1 dirty)
    C->>WB: set(k1, v2)
    WB-->>C: ok (k1 still dirty, now v2)
    C->>WB: get(k1)
    WB-->>C: v2
    Note over F: flush interval elapses
    F->>WB: take dirty batch
    WB-->>F: [k1 = v2, k7 = ...]
    F->>DB: batched upsert
    DB-->>F: ok
```

تعود الكتابات حالما تُحدّث الذاكرة المؤقتة. وتُرجع القراءات القيمة المخزنة مؤقتًا، الأحدث من قاعدة البيانات بينما المفتاح متسخ. ولا يرسل المفرِّغ إلا `v2` لـ`k1`؛ ولا تصل `v1` أبدًا إلى قاعدة البيانات. وإن أخفقت الكتابة المجمّعة، يعيد المفرِّغ المُدخلات متسخة، ما لم تصل في الأثناء كتابة أحدث للمفتاح نفسه.

## مثال

تدمج هذه الذاكرة المؤقتة الكتابات لكل مفتاح، وتفرّغ في دفعات محدودة، وتتراجع عند إخفاقات المخزن، وتضغط على الكتّاب حين يكون المتأخر كبيرًا جدًا، وتفرّغ عند الإيقاف.

```typescript
export interface BatchWriter<V> {
  writeBatch(entries: ReadonlyArray<{ key: string; value: V }>): Promise<void>;
}

export interface WriteBehindOptions {
  flushIntervalMs: number;
  maxBatchSize: number;
  maxDirtyEntries: number; // backlog limit before writers are pushed back
  maxRetryDelayMs: number;
  onFlushError?: (error: unknown, consecutiveFailures: number) => void;
}

export class WriteBehindBacklogFullError extends Error {
  constructor(readonly dirtyEntries: number) {
    super(`Write-behind backlog full (${dirtyEntries} unflushed entries)`);
    this.name = "WriteBehindBacklogFullError";
  }
}

export class WriteBehindCache<V> {
  private readonly values = new Map<string, V>();
  private readonly dirty = new Map<string, V>();
  private flushing: Promise<void> | undefined;
  private timer: ReturnType<typeof setInterval> | undefined;
  private consecutiveFailures = 0;
  private nextAttemptAt = 0;

  constructor(
    private readonly writer: BatchWriter<V>,
    private readonly options: WriteBehindOptions,
  ) {}

  start(): void {
    this.timer = setInterval(() => {
      if (Date.now() >= this.nextAttemptAt) void this.flush();
    }, this.options.flushIntervalMs);
  }

  get(key: string): V | undefined {
    return this.values.get(key);
  }

  async set(key: string, value: V): Promise<void> {
    if (!this.dirty.has(key) && this.dirty.size >= this.options.maxDirtyEntries) {
      await this.flush();
      if (this.dirty.size >= this.options.maxDirtyEntries) {
        throw new WriteBehindBacklogFullError(this.dirty.size);
      }
    }
    this.values.set(key, value);
    this.dirty.set(key, value); // coalesces: only the latest value per key is kept
  }

  get pendingWrites(): number {
    return this.dirty.size;
  }

  flush(): Promise<void> {
    this.flushing ??= this.drain().finally(() => {
      this.flushing = undefined;
    });
    return this.flushing;
  }

  async close(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    this.nextAttemptAt = 0;
    await this.flush();
    if (this.dirty.size > 0) {
      throw new Error(`${this.dirty.size} writes were not persisted before shutdown`);
    }
  }

  private async drain(): Promise<void> {
    while (this.dirty.size > 0) {
      const batch: { key: string; value: V }[] = [];
      for (const [key, value] of this.dirty) {
        batch.push({ key, value });
        this.dirty.delete(key);
        if (batch.length >= this.options.maxBatchSize) break;
      }
      try {
        await this.writer.writeBatch(batch);
        this.consecutiveFailures = 0;
      } catch (error) {
        this.consecutiveFailures++;
        for (const { key, value } of batch) {
          if (!this.dirty.has(key)) this.dirty.set(key, value); // a newer write wins
        }
        const delay = Math.min(
          this.options.maxRetryDelayMs,
          this.options.flushIntervalMs * 2 ** this.consecutiveFailures,
        );
        this.nextAttemptAt = Date.now() + delay;
        this.options.onFlushError?.(error, this.consecutiveFailures);
        return;
      }
    }
  }
}
```

يحوّل كاتب الدفعات الدفعة إلى عملية إدراج أو تحديث واحدة. ويجعل شرط `WHERE` إعادة تشغيل دفعة أو تلقي الدفعات خارج الترتيب آمنًا، لأن موضعًا أقدم لا يكتب أبدًا فوق أحدث.

```typescript
interface PlaybackPosition {
  profileId: string;
  titleId: string;
  positionSeconds: number;
  recordedAt: Date;
}

interface Sql {
  execute(text: string, params: unknown[]): Promise<void>;
}

class PlaybackPositionWriter implements BatchWriter<PlaybackPosition> {
  constructor(private readonly sql: Sql) {}

  async writeBatch(entries: ReadonlyArray<{ key: string; value: PlaybackPosition }>): Promise<void> {
    const rows = entries.map((e) => e.value);
    await this.sql.execute(
      `INSERT INTO playback_positions (profile_id, title_id, position_seconds, recorded_at)
       SELECT * FROM UNNEST($1::text[], $2::text[], $3::int[], $4::timestamptz[])
       ON CONFLICT (profile_id, title_id) DO UPDATE
         SET position_seconds = EXCLUDED.position_seconds, recorded_at = EXCLUDED.recorded_at
       WHERE playback_positions.recorded_at < EXCLUDED.recorded_at`,
      [
        rows.map((r) => r.profileId),
        rows.map((r) => r.titleId),
        rows.map((r) => r.positionSeconds),
        rows.map((r) => r.recordedAt),
      ],
    );
  }
}

declare const sql: Sql;

const positions = new WriteBehindCache<PlaybackPosition>(new PlaybackPositionWriter(sql), {
  flushIntervalMs: 2_000,
  maxBatchSize: 5_000,
  maxDirtyEntries: 200_000,
  maxRetryDelayMs: 30_000,
  onFlushError: (error, failures) => console.error(`playback flush failed (${failures}x)`, error),
});
positions.start();

export async function recordHeartbeat(profileId: string, titleId: string, positionSeconds: number) {
  await positions.set(`${profileId}:${titleId}`, {
    profileId,
    titleId,
    positionSeconds,
    recordedAt: new Date(),
  });
}

export function resumePosition(profileId: string, titleId: string): number | undefined {
  return positions.get(`${profileId}:${titleId}`)?.positionSeconds;
}

export async function shutdown() {
  await positions.close(); // call from the SIGTERM handler before exiting
}
```

بفترة تفريغ ثانيتين ونبضات كل 10 ثوانٍ، ترى قاعدة البيانات تقريبًا عبارة مجمّعة واحدة كل ثانيتين لكل نسخة بدلًا من آلاف الكتابات أحادية الصف في الثانية. وخريطة `values` في الذاكرة هنا غير محدودة للإيجاز؛ وفي الإنتاج ستحدها وترجع إلى قاعدة البيانات للإخفاقات، كما تفعل [التخزين المؤقت بالقراءة عبره](../التخزين-المؤقت-بالقراءة-عبره/).

## متى تستخدمه

- حين تكون الكتابات كبيرة الحجم وتصيب المفاتيح نفسها مرارًا: العدادات، والمواضع، والحضور، وحالة الجلسة، وحالة اللعبة، وقراءات المستشعرات حيث لا يهم إلا الأحدث.
- حين يكون فقدان نافذة محدودة من الكتابات الأخيرة بعد انهيار مقبولًا للعمل، وتستطيع قول كم حجم تلك النافذة.
- حين يكون المخزن الخلفي عنق الزجاجة، وسيقطع التجميع في دفعات حِمله كثيرًا.
- حين يكون زمن الكتابة مرئيًا للمستخدمين أو لحلقة صاعدة ضيقة، ورحلة ذهاب وإياب إلى قاعدة البيانات لكل كتابة بطيئة جدًا.
- حين تستطيع توجيه كل الكتابات لمفتاح إلى مالك ذاكرة مؤقتة واحد، فتكون هناك قيمة معلقة موثوقة واحدة لكل مفتاح.

## متى لا تستخدمه

- حين تكون البيانات مالية، أو قانونية، أو يجب ألا تُفقد أبدًا حالما يُقرّ بها. استخدم [التخزين المؤقت بالكتابة عبره](../التخزين-المؤقت-بالكتابة-عبره/) أو اكتب إلى قاعدة البيانات مباشرة.
- حين تهم كل قيمة وسيطة (مسارات التدقيق، وتواريخ الأحداث، والطلبات). فسيتخلص الدمج منها؛ استخدم طابورًا متينًا أو سجلًا للإلحاق فقط.
- حين تكتب عدة عمليات مستقلة المفاتيح نفسها بلا تنسيق. فستحمل كلٌّ منها نسختها المتسخة الخاصة، وسيفوز آخر تفريغ اعتباطيًا.
- حين تقرأ أنظمة أخرى قاعدة البيانات مباشرة وتحتاج بيانات حالية. فسترى قيمًا متأخرة بفترة تفريغ أو أكثر.
- حين يكون حجم الكتابات متواضعًا. فستضيف خطر فقدان بيانات وتعقيدًا تشغيليًا لمكسب قليل.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تكتمل الكتابات بسرعة الذاكرة | قد تُفقد الكتابات المُقرّ بها إن مات العملية أو عقدة الذاكرة المؤقتة قبل التفريغ |
| يزيل الدمج الكتابات الزائدة تمامًا | تتأخر قاعدة البيانات عن الذاكرة المؤقتة، فيرى قراء قاعدة البيانات المباشرون بيانات متقادمة |
| يقطع التجميع في دفعات الكلفة لكل صف على المخزن بشكل كبير | سهل الخطأ في معالجة الإخفاقات، وإعادة المحاولات، والترتيب، والتفريغ عند الإيقاف |
| يمتص انقطاعات المخزن القصيرة دون إخفاق الكتّاب | يكبّر الانقطاع الطويل المتأخر حتى يضطر الضغط العكسي إلى رفض الكتابات |
| ينعّم حِمل الكتابات المتدفق إلى دفعات ثابتة | أصعب في الاستدلال: «محفوظ» لم يعد يعني «متين» |

التوتر المحوري بين المتانة والإنتاجية. كل ثانية تنتظرها قبل التفريغ تعطي دمجًا أكثر ودفعات أكبر، وتوسّع نافذة الكتابات التي قد تفقدها. اجعل تلك النافذة رقمًا صريحًا موثقًا متفقًا عليه مع من يملكون البيانات، واختر فترة التفريغ منه، وقِسه في الإنتاج عبر عمر أقدم مُدخل متسخ. وإن لم يستطع أحد الاتفاق على نافذة فقدان مقبولة، فأنت لا تريد الكتابة المؤجلة.

## ملاحظات التنفيذ

- **اجعل التفريغات بلا أثر للتكرار وآمنة الترتيب.** تعيد إعادات المحاولة تشغيل الدفعات، وقد تصل دفعات من تجاوز فشل متأخرة. وتعالج عمليات الإدراج أو التحديث الشرطية على طابع زمني أو إصدار الحالتين.
- **حدّ المتأخر.** بلا حد، يتحول انقطاع قاعدة البيانات إلى انهيار نفاد ذاكرة، يفقد كل شيء. اضغط على الكتّاب أو تخلص من الحِمل بدلًا من ذلك.
- **فرّغ عند الإيقاف.** اربط `close` بمعالج إشارة الإنهاء، وأعطِ المنسّق فترة سماح أطول من أسوأ تفريغ.
- **امتلك كل مفتاح في مكان واحد.** قسّم المفاتيح عبر النسخ بـ[التجزئة المتسقة](../التجزئة-المتسقة/) أو التوجيه اللاصق، أو استخدم منتج ذاكرة مؤقتة موزعة يوفر الكتابة المؤجلة بمُدخلات متسخة متماثلة.
- **قلّص نافذة الفقدان حين يهم.** نسخ المُدخلات المتسخة إلى عقدة ثانية، أو إلحاقها بـ[سجل الكتابة المسبقة](../سجل-الكتابة-المسبقة/) محلي قبل الإقرار، يستعيد بعض المتانة مقابل بعض الزمن.
- **راقب التأخر.** صدّر عدد المتسخ، وعمر أقدم مُدخل متسخ، وزمن الدفعة، والإخفاقات المتتالية. ونبّه على العمر، لا على الأخطاء فقط.
- **اختبر حالة الانهيار.** اقتل العملية بين الكتابات والتفريغات في بيئة اختبار وتأكد أن الفقدان يطابق ما وعدت به.

## استخدامات معروفة

- ذاكرات الصفحات المؤقتة في أنظمة التشغيل: تحفظ Linux صفحات الملفات المعدّلة متسخة في الذاكرة وتكتبها عائدةً إلى القرص لاحقًا، ما لم يفرض تطبيق تفريغًا بـ`fsync`.
- تستخدم ذاكرات المعالج المؤقتة عادةً سياسات الكتابة الراجعة، فلا تكتب سطرًا معدّلًا إلى الذاكرة الرئيسية إلا عند الطرد.
- توفر Ehcache الكتابة المؤجلة بتجميع ودمج قابلين للتهيئة للكتابات فوق `CacheLoaderWriter`.
- تدعم `MapStore` في Hazelcast وضع الكتابة المؤجلة بتأخير كتابة، وحجم دفعة، ودمج قابلة للتهيئة.
- تقرّ متحكمات الأقراص ومصفوفات التخزين ذات ذاكرات الكتابة المؤقتة المدعومة بالبطارية بالكتابات قبل أن تصل إلى الأقراص.

## أنماط ذات صلة

- [التخزين المؤقت بالكتابة عبره](../التخزين-المؤقت-بالكتابة-عبره/): البديل التزامني؛ متين عند الإقرار، وأبطأ لكل كتابة.
- [التخزين المؤقت بالقراءة عبره](../التخزين-المؤقت-بالقراءة-عبره/): الرفيق في جانب القراءة الذي يحمّل الإخفاقات من المخزن.
- [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/): تخزين مؤقت يديره التطبيق يكتب قاعدة البيانات مباشرة ويترك الذاكرة المؤقتة تتبع.
- [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/): يخزّن كل طلب مؤقتًا بمتانة بدلًا من دمج الحالة لكل مفتاح.
- [الضغط العكسي](../الضغط-العكسي/): ما يجب أن تطبقه الذاكرة المؤقتة حين يتجاوز المتأخر سعة المخزن.
- [سجل الكتابة المسبقة](../سجل-الكتابة-المسبقة/): طريقة لتقليص نافذة الفقدان بتسجيل الكتابات بمتانة قبل الإقرار بها.
- [قاعدة البيانات المشغولة](../قاعدة-البيانات-المشغولة/): النمط المضاد الذي كثيرًا ما تخففه الكتابة المؤجلة.

## المراجع وقراءات إضافية

- ويكيبيديا، «Cache (computing)»، قسم سياسات الكتابة (الكتابة عبرها والكتابة الراجعة). <https://en.wikipedia.org/wiki/Cache_(computing)>
- توثيق Ehcache 3.10، «Cache Loaders and Writers»، بما فيه تهيئة الكتابة المؤجلة. <https://www.ehcache.org/documentation/3.10/writers.html>
- توثيق Hazelcast، «Working with External Data» (القراءة عبرها، والكتابة عبرها، والكتابة المؤجلة في MapStore). <https://docs.hazelcast.com/hazelcast/latest/mapstore/working-with-external-data>
- Microsoft، «Caching guidance»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching>
- Amazon Web Services، «Caching Best Practices». <https://aws.amazon.com/caching/best-practices/>
- John L. Hennessy وDavid A. Patterson، *Computer Architecture: A Quantitative Approach*، Morgan Kaufmann. يغطي الذاكرات المؤقتة بالكتابة الراجعة والبتات المتسخة.
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017. <https://dataintensive.net/>
- ويكيبيديا، «Page cache». <https://en.wikipedia.org/wiki/Page_cache>
- ويكيبيديا، «Dirty bit». <https://en.wikipedia.org/wiki/Dirty_bit>
