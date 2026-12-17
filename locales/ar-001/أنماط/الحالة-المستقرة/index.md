---
title: الحالة المستقرة
slug: الحالة-المستقرة
category: resilience
kind: pattern
summary: لكل آلية تراكم موردًا، مثل البيانات، أو السجلات، أو مدخلات الذاكرة المؤقتة، أو الملفات، ابنِ آلية مقابلة تعيد تدويره، حتى يستطيع النظام العمل إلى أجل غير مسمى بلا تنظيف بشري.
aliases:
  - الحالة المستقرة
  - النظام ذاتي التنظيف
  - Steady State
  - Self-Cleaning System
tags:
  - stability
  - operations
  - data-retention
  - capacity
related:
  - الاستقرار-الساكن
  - الحاجز-المانع
  - مراقبة-نقطة-نهاية-الصحة
  - التخزين-المؤقت-الجانبي
  - التخلص-من-الحمل
  - مؤقت-المراقبة
  - مفتاح-عدم-التكرار
---
# الحالة المستقرة

## ملخص

الحالة المستقرة انضباط ضمان أن يستطيع نظام العمل شهورًا دون أن يدخل أحد لترتيبه. فكل مورد ينمو مع الزمن، مثل صفوف قاعدة البيانات، وملفات السجلات، ومدخلات الذاكرة المؤقتة، والملفات المؤقتة، والطوابير، والجلسات، يحصل على آلية تلقائية مقابلة تزيله أو تعيد تدويره بالمعدل الذي يتراكم به. وقد سمّى Michael Nygard النمط في *Release It!*، بجانب Circuit Breaker وBulkhead، أحدَ أنماط الاستقرار الجوهرية.

## أسماء أخرى

لا يوجد اسم بديل واسع الاستخدام. وكثيرًا ما تصف الفرق الممارسة بأجزائها: سياسات الاحتفاظ، وتطهير البيانات، وتدوير السجلات، والذاكرات المؤقتة المحدودة، ومدة الصلاحية (TTL). ويُسمى أحيانًا «النظام ذاتي التنظيف» (Self-Cleaning System).

## الغرض

إبقاء استهلاك الموارد مسطحًا عبر الزمن، حتى يبقى النظام السليم اليوم سليمًا بعد عام من التشغيل، وحتى لا يحتاج المشغّلون التدخل يدويًا لمنعه من الامتلاء.

## المشكلة

عملت خدمة طلبات بسلاسة ثمانية أشهر. وعند 03:12 يوم سبت تتوقف عن قبول الطلبات. فقد امتلأ مجلد قاعدة البيانات.

تجد مراجعة ما بعد الحادثة ثلاثة تسربات بطيئة لم يخطط لها أحد. جدول `idempotency_keys`، الذي يسجل كل مفتاح طلب حتى تكون إعادات محاولة العملاء آمنة، فيه 410 ملايين صف، كلها عديمة الفائدة عدا ما يعادل اليوم الأخير. ويكتب التطبيق سطر سجل تنقيح لكل طلب إلى القرص المحلي ولا شيء يحذف الملفات أبدًا. وخريطة داخل العملية تخزّن ملفات العملاء الشخصية مؤقتًا «للسرعة» بلا حد للحجم، فتنمو ذاكرة العملية قليلًا كل يوم حتى تُقتل الحاوية ويُعاد تشغيلها، وهو ما افترض الجميع أنه مشكلة منصة غامضة.

لم يكن أيٌّ من هذه عللًا بالمعنى المعتاد. فكل ميزة عملت كما صُممت. وما كان مفقودًا هو النصف الثاني من كل تصميم: الجزء الذي يأخذ ما يضيفه النصف الأول. وحتى الآن، غطّى البشر الفجوة. فقد كان أحدهم يدخل عبر SSH ويحذف السجلات القديمة كل بضعة أسابيع، حتى انتقل إلى فريق آخر.

ويضيف Nygard نقطة أخرى هنا: كل تدخل يدوي على خادم إنتاج خطر. فمشغّل متعب يشغّل `rm` في المجلد الخطأ عند الثالثة فجرًا يسبب انقطاعات أيضًا. والنظام الذي يحتاج تنظيفًا بشريًا منتظمًا هش مرتين.

## السياق والقوى المؤثرة

- **التراكم غير مرئي في البداية.** الجدول الذي ينمو بغيغابايت واحد أسبوعيًا يبدو بخير في كل اختبار وكل مراجعة، ولا يخفق إلا في الإنتاج بعد أشهر.
- **تعمل الاختبارات دقائق، ويعمل الإنتاج شهورًا.** نادرًا ما تعمل اختبارات الحمل طويلًا بما يكفي لكشف النمو البطيء.
- **كثيرًا ما تحمل البيانات قيمة عمل أو التزامات قانونية.** لا تستطيع ببساطة حذف كل قديم؛ فبعض السجلات يجب الاحتفاظ بها، وبعضها يجب حذفه قانونًا.
- **للتنظيف كلفته.** حذف 400 مليون صف دفعة واحدة يقفل الجداول ويشبّع الأقراص، فيجب أن يكون التطهير تدريجيًا.
- **تبدو الذاكرات المؤقتة غير المحدودة أداءً مجانيًا.** حتى تصبح [تسرب ذاكرة](https://en.wikipedia.org/wiki/Memory_leak) بنوايا حسنة.
- **البشر آلية إعادة تدوير رديئة.** التنظيف اليدوي يُنسى، وغير متسق، وخطِر على أنظمة الإنتاج.

## الحل

اجرد كل مورد يراكمه النظام، ولكلٍّ منها، قرر كيف ومتى يُعاد تدويره. ثم نفّذ إعادة التدوير تلك جزءًا من التطبيق أو المنصة، تعمل تلقائيًا وباستمرار، بمراقبتها الخاصة.

المراكمات المعتادة ونظائرها:

- **سجلات قاعدة البيانات**: طهّرها أو أرشفها بحسب العمر بمهمة يملكها التطبيق، أو فهرس TTL، أو تقسيم يتيح لك إسقاط نطاقات زمنية كاملة دفعة واحدة.
- **ملفات السجلات**: دوّرها بحسب الحجم والعمر، وسقّف إجمالي استخدام القرص، واشحن السجلات خارج المضيف إلى مخزن مركزي بسياسة احتفاظه. انظر [تدوير السجلات](https://en.wikipedia.org/wiki/Log_rotation).
- **الذاكرات المؤقتة في الذاكرة**: حدّها بعدد المدخلات أو حجم الذاكرة، وأعطِ المدخلات مدة صلاحية.
- **الجلسات، والرموز، والأقفال، والإيجارات**: أعطِ كلًّا منها انتهاءً، حتى تختفي المتروكة من تلقاء نفسها.
- **الملفات المؤقتة والمرفوعات**: نظّفها في كتلة `finally` وشغّل كانسًا لأي شيء تخلّفه الانهيارات.
- **الطوابير وطوابير الرسائل الميتة**: عيّن احتفاظ الرسائل، ونبّه على العمر حتى لا ينتظر شيء إلى الأبد.

المشاركون:

- **المراكِم**: أي ميزة تنشئ حالة دائمة أو طويلة العمر.
- **المدوِّر**: المهمة، أو السياسة، أو بنية البيانات التي تزيل تلك الحالة بمعدل مطابق.
- **سياسة الاحتفاظ**: قاعدة مكتوبة لمدة الاحتفاظ بكل نوع بيانات، متفق عليها مع فرق العمل والقانون.
- **المراقب**: مقاييس وتنبيهات تُظهر إن كان المدوِّر يواكب، مثل حجم الجدول، وعمر أقدم صف، واستخدام القرص، وحجم الذاكرة المؤقتة.

الاختبار المفتاحي سؤال بسيط لكل مورد: «إن عمل هذا النظام عامًا دون أن يلمسه أحد، هل سيواصل هذا النمو؟» فإن كانت الإجابة نعم، فالتصميم لم ينتهِ.

وتتضمن نصيحة Nygard أيضًا قاعدة ثقافية: طهّر البيانات بمنطق التطبيق لا بسكربتات ارتجالية. فالتطبيق يعرف أي الصفوف آمنة الحذف، وأيها لا تزال سجلات أخرى تشير إليها، وأي عمليات الحذف يجب أن تتتالى. أما `DELETE` لمرة واحدة من مدير قاعدة البيانات فلا يعرف.

## البنية

```mermaid
flowchart LR
    subgraph App[Order service]
        W[Request handlers] -->|insert| T[(idempotency_keys)]
        W -->|append| L[Local log files]
        W -->|put| C[Profile cache]
        J[Janitor scheduler] -->|batched DELETE by age| T
        C -->|LRU + TTL eviction| C
    end
    L -->|rotate and ship| S[(Central log store with retention)]
    J -->|rows purged, oldest row age| M[Metrics and alerts]
    C -->|size, evictions| M
```

تضيف معالجات الطلبات صفوفًا، وأسطر سجلات، ومدخلات ذاكرة مؤقتة. ولكل تدفق من هذه نظير: مهمة عامل نظافة تحذف الصفوف المنتهية على دفعات صغيرة، وذاكرة مؤقتة تطرد بحسب الحجم والعمر، وخط سجلات يدوّر الملفات المحلية ويشحنها إلى مخزن باحتفاظه الخاص. ويبلّغ كل مدوِّر إلى المقاييس، فيظهر مدوِّر يتوقف عن العمل بصمت رقمًا متناميًا على لوحة تحكم قبل أن يصبح انقطاعًا.

## مثال

يبيّن مثال TypeScript هذا مدوِّرين لخدمة الطلبات: ذاكرة مؤقتة محدودة بمدة صلاحية للبيانات داخل العملية، وعامل نظافة يشغّل مهام تطهير مجمّعة دون تداخل ويبلّغ عما فعل. ويُترك تدوير السجلات للمنصة، كما هو موصوف بعد الشيفرة.

```typescript
export class BoundedTtlCache<K, V> {
  private readonly entries = new Map<K, { value: V; expiresAt: number }>();

  constructor(
    private readonly maxEntries: number,
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  get(key: K): V | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= this.now()) {
      this.entries.delete(key);
      return undefined;
    }
    this.entries.delete(key); // re-insert to mark as most recently used
    this.entries.set(key, entry);
    return entry.value;
  }

  set(key: K, value: V): void {
    this.entries.delete(key);
    this.entries.set(key, { value, expiresAt: this.now() + this.ttlMs });
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next();
      if (oldest.done) break;
      this.entries.delete(oldest.value);
    }
  }

  get size(): number {
    return this.entries.size;
  }
}

export interface Sweeper {
  name: string;
  intervalMs: number;
  sweep(signal: AbortSignal): Promise<number>; // returns items recycled
}

export class Janitor {
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly controller = new AbortController();

  constructor(
    private readonly sweepers: readonly Sweeper[],
    private readonly report: (name: string, recycled: number, error?: unknown) => void,
  ) {}

  start(): void {
    for (const sweeper of this.sweepers) this.schedule(sweeper, Math.random() * sweeper.intervalMs);
  }

  stop(): void {
    this.controller.abort();
    for (const timer of this.timers.values()) clearTimeout(timer);
  }

  private schedule(sweeper: Sweeper, delayMs: number): void {
    if (this.controller.signal.aborted) return;
    const timer = setTimeout(async () => {
      try {
        const recycled = await sweeper.sweep(this.controller.signal);
        this.report(sweeper.name, recycled);
      } catch (error) {
        this.report(sweeper.name, 0, error);
      } finally {
        this.schedule(sweeper, sweeper.intervalMs); // next run starts after this one ends
      }
    }, delayMs);
    this.timers.set(sweeper.name, timer);
  }
}
```

الآن توصلها خدمة الطلبات. يحذف التطهير مفاتيح عدم التكرار المنتهية على دفعات من 5,000 مع توقف بين الدفعات، فلا ترى قاعدة البيانات أبدًا معاملة هائلة واحدة، ويتوقف مبكرًا حين تُغلق الخدمة.

```typescript
interface Db {
  query(sql: string, params?: unknown[]): Promise<{ rowCount: number }>;
}

interface CustomerProfile { customerId: string; tier: "standard" | "gold"; defaultAddressId: string }

declare const db: Db;
declare const metrics: { gauge(name: string, value: number): void; count(name: string, value: number): void };

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export const profileCache = new BoundedTtlCache<string, CustomerProfile>(50_000, 10 * 60_000);

const purgeIdempotencyKeys: Sweeper = {
  name: "idempotency-keys",
  intervalMs: 5 * 60_000,
  async sweep(signal) {
    const batchSize = 5_000;
    let total = 0;
    while (!signal.aborted) {
      const { rowCount } = await db.query(
        `DELETE FROM idempotency_keys
          WHERE id IN (
            SELECT id FROM idempotency_keys
            WHERE created_at < now() - interval '48 hours'
            ORDER BY created_at
            LIMIT $1)`,
        [batchSize],
      );
      total += rowCount;
      if (rowCount < batchSize) break;
      await sleep(250); // let replication and other queries catch up
    }
    return total;
  },
};

const abandonedCarts: Sweeper = {
  name: "abandoned-carts",
  intervalMs: 60 * 60_000,
  async sweep() {
    // Archive first, then delete: carts feed a marketing report kept for 90 days.
    await db.query(`INSERT INTO cart_archive SELECT * FROM carts WHERE updated_at < now() - interval '30 days' ON CONFLICT DO NOTHING`);
    const { rowCount } = await db.query(`DELETE FROM carts WHERE updated_at < now() - interval '30 days'`);
    return rowCount;
  },
};

const janitor = new Janitor([purgeIdempotencyKeys, abandonedCarts], (name, recycled, error) => {
  metrics.count(`janitor.${name}.recycled`, recycled);
  if (error) console.error(`janitor ${name} failed`, error);
});

janitor.start();
setInterval(() => metrics.gauge("profile_cache.size", profileCache.size), 30_000).unref();
process.once("SIGTERM", () => janitor.stop());
```

تُعالج السجلات خارج الشيفرة. تكتب الخدمة إلى المخرج القياسي، ويسقّف وقت تشغيل الحاويات ملفات السجلات المحلية (مثلًا، مشغّل `json-file` في Docker مع خياري `max-size` و`max-file`)، بينما يمرر شاحن سجلات إياها إلى مخزن مركزي بسياسة احتفاظ 30 يومًا. وعلى مضيف تقليدي، يؤدي `logrotate` أو حدود حجم دفتر systemd الدور نفسه. ومهما كانت الآلية، تُهيأ مرة واحدة، في شيفرة أو تهيئة تحت التحكم بالإصدارات، لا يتذكرها شخص.

## متى تستخدمه

- أي خدمة طويلة التشغيل أو مخزن بيانات. وفي الممارسة، هذا افتراضي، لا خيار.
- الميزات التي تسجل التاريخ: مسارات التدقيق، ومفاتيح عدم التكرار، وسجلات الأحداث، والإشعارات، والجلسات.
- الذاكرات المؤقتة داخل العملية وجداول التذكّر، التي تحتاج حدود حجم وعمر من اليوم الأول.
- الأنظمة التي تكتب الملفات محليًا: السجلات، والمرفوعات، والتصديرات، وملفات العمل المؤقتة.
- الأنظمة التي يجب أن تمتثل لقواعد حماية البيانات، حيث حذف البيانات في وقتها متطلب قانوني كما هو تشغيلي.

## متى لا تستخدمه

- العمليات قصيرة العمر، مثل مهمة دفعات أو استدعاء دالة بلا خوادم، حيث يتخلص وقت التشغيل من كل شيء في النهاية. ولا تزال مخرجاتها الخارجية تحتاج احتفاظًا، مع ذلك.
- البيانات التي يجب الاحتفاظ بها إلى الأبد بالتصميم، مثل دفتر أستاذ غير قابل للتغيير أو مخزن أحداث هو نظام السجل. خطط لنمو السعة ومستويات الأرشفة بدلًا من الحذف.
- حين تفرض خدمة مُدارة الاحتفاظ لك أصلًا (مثلًا، وسيط رسائل بفترة احتفاظ مهيأة). لا تبنِ تطهيرًا ثانيًا متعارضًا؛ راقب الأول فقط.
- النماذج الأولية المبكرة التي ستُرمى. اكتب المراكمات على أي حال، حتى توجد القائمة حين ينجو النموذج الأولي.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يستطيع النظام العمل إلى أجل غير مسمى بلا تنظيف يدوي | تضيف مهام التطهير حملًا وتحتاج ضبطًا لتجنب تنافس الأقفال |
| يزيل فئة من الانقطاعات بطيئة الاشتعال (أقراص ممتلئة، ونمو الذاكرة) | حذف البيانات لا رجعة فيه؛ والقاعدة الخاطئة تفقد معلومات |
| يُبقي الاستعلامات سريعة بإبقاء الجداول صغيرة | تحتاج قواعد الاحتفاظ اتفاقًا من مالكي العمل والقانون |
| يقلل الوصول البشري الخطِر إلى الإنتاج | مهام خلفية أكثر للمراقبة، والاختبار، والإبقاء عاملة |
| يجعل تخطيط السعة متوقعًا | للذاكرات المؤقتة المحدودة معدلات إصابة أقل من غير المحدودة |

التوتر المحوري بين الاحتفاظ بالبيانات والحفاظ على سلامة النظام. كل صف، وسطر سجل، ومدخل ذاكرة مؤقتة احتُفظ به لأن أحدًا قد يحتاجه؛ وكلٌّ منها يكلف أيضًا قرصًا، وذاكرة، ووقت استعلام إلى الأبد. احسمه بسياسات احتفاظ صريحة لكل نوع بيانات، وأرشفة إلى تخزين أرخص حيث يهم التاريخ، ومدوِّرات تُراقب بجدية الميزات التي تنشئ البيانات.

## ملاحظات التنفيذ

- **طهّر على دفعات صغيرة.** قد يقفل `DELETE` هائل واحد جدولًا، وينفخ سجل المعاملات، ويؤخر النسخ المتماثلة. احذف بضعة آلاف صف في كل مرة، وتوقف، وكرر.
- **فضّل إسقاط الأقسام لبيانات السلاسل الزمنية.** التقسيم باليوم أو الشهر يحوّل التطهير إلى إسقاط قسم، وهو فوري تقريبًا. ويدعم التقسيم التصريحي في PostgreSQL هذا مباشرة.
- **استخدم الانتهاء المدمج حيث يتوفر.** تعيد فهارس TTL في MongoDB، و`EXPIRE` في Redis، وقواعد دورة الحياة في تخزين الكائنات تدوير البيانات بلا مهام مخصصة.
- **راقب المدوِّر، لا المورد فقط.** تتبّع عمر أقدم صف وعدد العناصر المطهّرة لكل تشغيل. فعامل النظافة الذي يتوقف عن العمل غير مرئي فيما عدا ذلك حتى يمتلئ القرص.
- **تجنب التشغيلات المتداخلة.** جدول التشغيل التالي بعد انتهاء السابق، كما يفعل المثال، واستخدم قفلًا موزعًا أو [انتخاب القائد](../انتخاب-القائد/) إن تشاركت نسخ كثيرة قاعدة بيانات واحدة.
- **حُدّ كل بنية في الذاكرة.** الخرائط المستخدمة ذاكرات مؤقتة، وطوابير إعادة المحاولة، ومخازن كل عميل كلها تحتاج حدودًا. يسقّف [الحاجز المانع](../الحاجز-المانع/) التزامن؛ وتسقّف الحالة المستقرة النمو.
- **اختبر بالسفر عبر الزمن.** احقن ساعة في الذاكرات المؤقتة وشغّل مهام التطهير على قاعدة بيانات مبذورة بصفوف «قديمة». وتكشف اختبارات التحمل الطويلة بمعدلات متسارعة النمو أيضًا.
- **ميّزه من الاستقرار الساكن.** يعني [الاستقرار الساكن](../الاستقرار-الساكن/) أن النظام يواصل العمل حين تخفق اعتمادية، دون حاجة للتغيير؛ وتعني الحالة المستقرة أنه يواصل العمل مع مرور الزمن، دون حاجة للرعاية. كلاهما يقلل المفاجآت، على محاور مختلفة.

## استخدامات معروفة

- يقدم *Release It!* من Michael Nygard الحالة المستقرة نمطَ استقرار، مع تطهير البيانات، وتدوير السجلات، وحدود الذاكرة المؤقتة أمثلة رئيسية له.
- تشحن منتجات قواعد البيانات آليات احتفاظ: فهارس TTL في MongoDB، وانتهاء المفاتيح في Redis، وTTL لكل صف في Apache Cassandra، وإسقاط الأقسام في PostgreSQL.
- توفر مخازن الكائنات مثل Amazon S3 قواعد دورة حياة تُنهي الكائنات أو تؤرشفها بحسب العمر.
- تشحن توزيعات Linux أداة `logrotate`، ويفرض systemd-journald حدود الحجم والعمر على الدفتر.
- يدوّر Kubernetes سجلات الحاويات على العقد ويجمع مهملات الصور غير المستخدمة والحاويات المنتهية.

## أنماط ذات صلة

- [الاستقرار الساكن](../الاستقرار-الساكن/): الاستقرار تحت إخفاق الاعتمادية، بينما الحالة المستقرة استقرار عبر الزمن.
- [الحاجز المانع](../الحاجز-المانع/): يحد استخدام الموارد المتزامن، مكمّلًا حدود الحالة المستقرة على الموارد المتراكمة.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): تستطيع إظهار صحة المدوِّر، مثل تأخر التطهير أو استخدام القرص.
- [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/): تحتاج الذاكرات المؤقتة التي يقدمها حدود حجم ومدد صلاحية لتبقى مستقرة.
- [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/): يخزّن مفاتيح يجب أن تنتهي، مصدر شائع للنمو غير المحدود.
- [مؤقت المراقبة](../مؤقت-المراقبة/): يلتقط العمليات التي تكف عن إحراز تقدم، إخفاق بطيء مختلف.
- [التخلص من الحمل](../التخلص-من-الحمل/): يحد العمل الوارد، بينما تحد الحالة المستقرة الحالة المحتفظ بها.

## المراجع وقراءات إضافية

- Michael T. Nygard، *Release It! Design and Deploy Production-Ready Software*، الطبعة الثانية، Pragmatic Bookshelf، 2018، فصل «Stability Patterns»، قسم «Steady State». <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Michael T. Nygard، *Release It! Design and Deploy Production-Ready Software*، الطبعة الأولى، Pragmatic Bookshelf، 2007.
- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 5، «Eliminating Toil». <https://sre.google/sre-book/eliminating-toil/>
- Colm MacCárthaigh، «Reliability, constant work, and a good cup of coffee»، Amazon Builders' Library. <https://aws.amazon.com/builders-library/reliability-and-constant-work/>
- توثيق MongoDB، «TTL Indexes». <https://www.mongodb.com/docs/manual/core/index-ttl/>
- توثيق Redis، الأمر `EXPIRE`. <https://redis.io/docs/latest/commands/expire/>
- توثيق PostgreSQL، «Table Partitioning». <https://www.postgresql.org/docs/current/ddl-partitioning.html>
- دليل مستخدم Amazon S3، «Managing the lifecycle of objects». <https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html>
- ويكيبيديا، «Log rotation». <https://en.wikipedia.org/wiki/Log_rotation>
