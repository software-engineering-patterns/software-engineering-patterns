---
title: علامة الحد الأدنى
slug: علامة-الحد-الأدنى
category: distributed-systems
kind: pattern
summary: تتبّع أدنى فهرس سجل لا يزال أحد يحتاجه، وعامل كل ما تحته آمنًا للتجاهل.
aliases:
  - العلامة الدنيا
  - علامة المد المنخفض
  - إزاحة بداية السجل
  - Low-Water Mark
  - Low Watermark
  - Log Start Offset
tags:
  - log-management
  - storage
  - replication
  - distributed-systems
related:
  - سجل-الكتابة-المسبقة
  - السجل-المقطّع
  - علامة-الحد-الأعلى
  - السجل-المنسوخ
  - اللقطة
  - القائد-والأتباع
  - القراءة-من-الأتباع
---
# علامة الحد الأدنى

## ملخص

العلامة الدنيا فهرس في سجل يقول «لا شيء تحت هذه النقطة مطلوب بعد الآن». كل ما تحت العلامة إما تغطيه لقطة، أو تجاوز نافذة احتفاظ، أو استهلكه كل قارئ مهم، فيجوز لمنظّف حذفه. ويحوّل النمط تنظيف السجل من تخمين إلى قاعدة يستطيع النظام كله الاستدلال عليها.

## أسماء أخرى

علامة المد المنخفض (Low Watermark). ويكشفها Apache Kafka لكل قسم باسم إزاحة بداية السجل (log start offset). وفي تنفيذات Raft تظهر عادةً بوصفها آخر فهرس متضمَّن في اللقطة.

## الغرض

تمكين [سجل الكتابة المسبقة](../سجل-الكتابة-المسبقة/) من الانكماش بأمان: احسب، من كل ما لا يزال يعتمد على السجل، أدنى فهرس يجب الاحتفاظ به، ولا تسمح بإزالة إلا الإدخالات تحت ذلك الفهرس.

## المشكلة

تخيّل خدمة مطابقة طلبات من ثلاث عقد تنسخ سجلها من قائد إلى تابعين. وكل 10 دقائق تلتقط كل عقدة لقطة لدفتر طلباتها. ويواصل السجل على القرص النمو، فيضيف مهندس مهمة cron تحذف مقاطع السجل الأقدم من آخر لقطة.

نجح ذلك أسابيع. ثم يُوقف تابع مؤقتًا لترقية نواة تستغرق 25 دقيقة. وأثناء غيابه، يأخذ القائد لقطتين ويحذف السجل خلفهما. وحين يعود التابع ويطلب الإدخالات من الفهرس 1,804,220 فصاعدًا، تكون قد ذهبت. لا يستطيع القائد المساعدة، ولا يستطيع التابع اللحاق، ويضطر مشغّل إلى إعادة بنائه يدويًا في الثالثة فجرًا.

والخطأ المعاكس حقيقي بالقدر نفسه. فتحة نسخ في PostgreSQL لنسخة تحليلات متقاعدة تمنع الخادم الأساسي من إزالة أي WAL لم تستهلكه. ولا يلاحظ أحد حتى يمتلئ قرص الخادم الأساسي وتتوقف قاعدة البيانات عن قبول الكتابات.

ينبع الإخفاقان من الفجوة نفسها: لا قيمة واحدة صريحة تقول إلى أي مدى للخلف يجب أن يصل السجل، محسوبة ممن لا يزال يحتاجه.

## السياق والقوى المؤثرة

- **الأقراص محدودة.** السجل الذي لا يُنظَّف أبدًا يوقف الخدمة في النهاية.
- **تعتمد عدة أطراف على الإدخالات القديمة.** تحتاج الاستعادة الإدخالات بعد آخر لقطة؛ ويحتاج التابعون المتأخرون الإدخالات التي لم يجلبوها؛ ويحتاج المستهلكون الإدخالات التي لم يعالجوها.
- **بعض المعتمدين ينبغي ألا يملكوا حق النقض.** التابع الغائب يومًا ينبغي إعادة بنائه من لقطة، لا السماح له بتثبيت السجل إلى الأبد.
- **ينبغي أن يكون التنظيف رخيصًا.** حذف إدخالات منفردة مكلف؛ وحذف ملفات كاملة ليس كذلك.
- **يجب ألا تتراجع العلامات.** حالما تُحذف الإدخالات لا يمكن أن تعود، فيجب أن تكون أي قيمة محسوبة بعد الحذف مرتفعة على الأقل بقدر سابقتها.

## الحل

حافظ على علامة دنيا لكل سجل. احسبها دوريًا الحد الأدنى للمواضع التي لا تزال مهمة، واحصرها حتى لا تنقص أبدًا، ودع منظّفًا خلفيًا يحذف كل ما تحتها تمامًا.

هناك طريقتان شائعتان لحسابها، وتجمع أنظمة كثيرة بينهما:

- **القائمة على اللقطات.** بعد لقطة تتضمن كل إدخال حتى الفهرس N، لم تعد الاستعادة تحتاج الإدخالات من 1 إلى N، فتكون العلامة المرشحة N + 1. ويعمل Raft، وetcd، وApache ZooKeeper بهذه الطريقة.
- **القائمة على الزمن أو الحجم.** الإدخالات الأقدم من فترة احتفاظ، أو المتجاوزة ميزانية حجم كلية، تحت العلامة بصرف النظر عمن قرأها. ويعمل الاحتفاظ الافتراضي في Kafka بهذه الطريقة، لأن المستهلكين يُتوقع منهم المواكبة أو فقدان البيانات.

وفوق أيٍّ منهما، يخفّض القائد الذي يبث سجله إلى التابعين أو المستهلكين المرشحةَ إلى أقدم موضع لا يزال يُقرأ، لكن فقط للقرّاء النشطين غير المتأخرين كثيرًا. والقرّاء الذين يتجاوزون سقفًا يفقدون حق نقضهم ويجب أن يلحقوا من لقطة.

المشاركون:

- **السجل**: عادةً [السجل المقطّع](../السجل-المقطّع/)، فيزيل التنظيف ملفات كاملة.
- **مخزن اللقطات**: يبلّغ بالفهرس الذي تغطيه أحدث لقطة دائمة.
- **متتبع التقدم**: يبلّغ بالفهرس التالي الذي سيقرؤه كل تابع أو مستهلك، ومتى رُئي آخر مرة.
- **حاسب العلامة الدنيا**: يجمع تلك المدخلات مع السياسة (سقف التأخر، ومهلة القِدم، والاحتفاظ) في فهرس واحد.
- **المنظّف**: يطبّق العلامة على السجل ويبلّغ بما حدّها، حتى يرى المشغّلون لماذا لا ينكمش القرص.

## البنية

```mermaid
flowchart LR
    D["Deleted segments<br/>(below low-water mark)"] --- L["Low-water mark<br/>first index kept"]
    L --- K["Entries kept for recovery<br/>and lagging followers"]
    K --- H["High-water mark<br/>last committed index"]
    H --- U["Uncommitted tail"]
```

اقرأ السجل من اليسار إلى اليمين. كل ما قبل العلامة الدنيا ذهب. وبين العلامة الدنيا و[علامة الحد الأعلى](../علامة-الحد-الأعلى/) إدخالات مثبتة لا تزال محفوظة، إما لأن أحدث لقطة لا تتضمنها أو لأن تابعًا لا يزال يحتاجها. وبعد العلامة العليا إدخالات موجودة على القائد لكنها غير مثبتة بعد. ولا تتحرك العلامتان إلا يمينًا.

## مثال

يعمل المنظّف أدناه على قائد لخدمة مطابقة طلبات. يبدأ من اللقطة، ويخفّض العلامة للتابعين النشطين ضمن سقف التأخر، ولا يحرّك العلامة إلى الخلف أبدًا، ويبلّغ بأي مدخل حدّها.

```typescript
export interface TruncatableLog {
  readonly firstIndex: number;
  readonly lastIndex: number;
  removeSegmentsBelow(lowWaterMark: number): Promise<number>;
}

export interface SnapshotStore {
  latest(): Promise<{ lastIncludedIndex: number } | undefined>;
}

export interface ReaderProgress {
  readerId: string;
  nextIndex: number; // next entry this reader will request
  lastSeenAt: number; // epoch milliseconds
}

export interface CleanerOptions {
  maxLagEntries: number; // readers further behind must use a snapshot
  staleReaderMs: number; // readers silent this long lose their veto
  now?: () => number;
}

export interface CleanResult {
  lowWaterMark: number;
  limitedBy: string;
  segmentsRemoved: number;
}

export class LogCleaner {
  private lowWaterMark: number;
  private readonly now: () => number;

  constructor(
    private readonly log: TruncatableLog,
    private readonly snapshots: SnapshotStore,
    private readonly readers: () => ReaderProgress[],
    private readonly options: CleanerOptions,
  ) {
    this.lowWaterMark = log.firstIndex;
    this.now = options.now ?? Date.now;
  }

  get current(): number {
    return this.lowWaterMark;
  }

  async runOnce(): Promise<CleanResult> {
    const snapshot = await this.snapshots.latest();
    if (!snapshot) {
      return { lowWaterMark: this.lowWaterMark, limitedBy: "no snapshot yet", segmentsRemoved: 0 };
    }

    let candidate = snapshot.lastIncludedIndex + 1;
    let limitedBy = "snapshot";
    const now = this.now();

    for (const reader of this.readers()) {
      const active = now - reader.lastSeenAt <= this.options.staleReaderMs;
      const withinLag = this.log.lastIndex - reader.nextIndex <= this.options.maxLagEntries;
      if (active && withinLag && reader.nextIndex < candidate) {
        candidate = reader.nextIndex;
        limitedBy = "reader " + reader.readerId;
      }
    }

    if (candidate <= this.lowWaterMark) {
      return { lowWaterMark: this.lowWaterMark, limitedBy, segmentsRemoved: 0 };
    }
    this.lowWaterMark = candidate; // monotonic: only ever moves forward
    const segmentsRemoved = await this.log.removeSegmentsBelow(candidate);
    return { lowWaterMark: candidate, limitedBy, segmentsRemoved };
  }

  start(intervalMs: number, onResult: (result: CleanResult) => void): () => void {
    let running = false;
    const timer = setInterval(async () => {
      if (running) return; // skip a tick rather than overlap
      running = true;
      try {
        onResult(await this.runOnce());
      } catch (error) {
        console.error("log cleaner failed", error);
      } finally {
        running = false;
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }
}
```

يصل القائد المنظّف بسجله، ومخزن لقطاته، وتقدم التابعين الذي يتتبعه أصلًا للنسخ. وحين يطلب تابع إدخالًا تحت العلامة الدنيا، يجيب القائد بلقطة بدلًا من ذلك.

```typescript
declare const orderLog: TruncatableLog & { read(from: number, max: number): Promise<unknown[]> };
declare const snapshotStore: SnapshotStore & { open(): Promise<ReadableStream<Uint8Array>> };
declare const followerProgress: Map<string, ReaderProgress>;

const cleaner = new LogCleaner(orderLog, snapshotStore, () => [...followerProgress.values()], {
  maxLagEntries: 5_000_000,
  staleReaderMs: 15 * 60_000,
});

const stopCleaner = cleaner.start(30_000, (result) => {
  if (result.segmentsRemoved > 0 || result.limitedBy.startsWith("reader")) {
    console.info("low-water mark " + result.lowWaterMark + " (limited by " + result.limitedBy + ")");
  }
});

type FetchReply =
  | { kind: "entries"; entries: unknown[] }
  | { kind: "install-snapshot"; stream: ReadableStream<Uint8Array> };

async function handleFetch(followerId: string, fromIndex: number): Promise<FetchReply> {
  followerProgress.set(followerId, { readerId: followerId, nextIndex: fromIndex, lastSeenAt: Date.now() });
  if (fromIndex < cleaner.current) {
    return { kind: "install-snapshot", stream: await snapshotStore.open() };
  }
  return { kind: "entries", entries: await orderLog.read(fromIndex, 1_000) };
}

process.once("SIGTERM", stopCleaner);
```

التابع من قصة المشكلة، العائد بعد 25 دقيقة، إما لا يزال ضمن سقف التأخر (وأمسك موضعه السجل له) أو تجاوزه (ويتلقى لقطة). وفي الحالتين، يتعافى بلا إنسان.

## متى تستخدمه

- حين تحتفظ بـ[سجل الكتابة المسبقة](../سجل-الكتابة-المسبقة/) أو [السجل المنسوخ](../السجل-المنسوخ/) ويجب أن تستعيد المساحة بينما يعمل النظام.
- حين تأخذ لقطات دورية وتريد أن تبدأ الاستعادة منها.
- حين يقرأ التابعون، أو النسخ المتماثلة، أو المستهلكون سجلك بسرعات مختلفة، وقد يغيب بعضهم لفترة.
- حين تحتاج أن تشرح للمشغّلين لماذا ينكمش السجل أو لا ينكمش.
- حين يكون سجلك إلحاقًا فقط ومخزنًا في مقاطع، فتجاهل بادئة رخيص.

## متى لا تستخدمه

- حين يكون السجل السجل الدائم ويجب ألا يُقتطع أبدًا، كما في مخزن [مصادر الأحداث](../مصادر-الأحداث/) أو مسار تدقيق. فاللقطات هناك تسرّع القراءات لكنها لا ترخّص الحذف.
- حين تحتاج تقرير أي الإدخالات يجوز للقرّاء رؤيتها. فتلك [علامة الحد الأعلى](../علامة-الحد-الأعلى/)، التي تعلّم نقطة التثبيت في الطرف الآخر من السجل.
- حين تحتاج إزالة سجلات محددة، لا بادئة: مثل القيم المستبدلة لكل مفتاح. فذلك ضغط السجل بالمفتاح، الذي يعيد كتابة المقاطع.
- حين تتتبع تقدم زمن الأحداث في معالِج تدفقات («العلامة المائية» في Apache Flink أو Apache Beam). فذلك مفهوم مختلف يصادف أن يتشارك الاسم: يقدّر مدى اكتمال الدخل، لا ما يمكن حذفه.
- حين يكون كل قارئ مستهلكًا دائمًا يجب ألا تضيع بياناته أبدًا، ولا تتحمل مسار لقطات. فحينها يجب أن يتبع الاحتفاظ أبطأ مستهلك، وينبغي أن تنبّه على التأخر بدلًا من حصره.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| استخدام القرص محدود وقابل للتنبؤ | التنظيف طازج فقط بقدر أحدث لقطة |
| قيمة واحدة قابلة للشرح تحكم الحذف | القرّاء الذين يتجاوزون السقف يحتاجون نقل لقطة، وهو مكلف |
| يمكن حماية التابعين المتأخرين عمدًا | إمساك العلامة للقرّاء يقايض مساحة القرص براحتهم |
| يعمل طبيعيًا مع السجلات المقطّعة | تتطلب العلامات القائمة على اللقطات لقطات حتمية متسقة |
| العلامات الرتيبة تجعل الاستدلال والاختبار بسيطين | عملية خلفية إضافية للمراقبة والضبط |

التوتر المحوري بين استعادة المساحة وخدمة القرّاء البطيئين. العلامة التي لا تتبع إلا اللقطة تُبقي الأقراص صغيرة لكنها تجبر كل تابع متأخر على نقل لقطة كاملة، قد يكون أكبر بكثير من السجل الذي فاته. والعلامة التي تنتظر كل قارئ لطيفة مع التابعين حتى يموت أحدهم ويمتلئ القرص. ويعطيك سقف التأخر (بالإدخالات، أو البايتات، أو الزمن) ومهلة القِدم قرصًا صريحًا بين الاثنين. وإعداد `max_slot_wal_keep_size` في PostgreSQL موجود لهذا السبب بالضبط.

## ملاحظات التنفيذ

- **اللقطة أولًا، ثم التقدم.** لا ترفع العلامة إلا بعد أن تكون اللقطة دائمة، بما في ذلك إدخال دليل مفرَّغ. فالعلامة التي تسبق لقطة ضائعة تُضيّع البيانات.
- **لا تتراجع أبدًا.** احفظ العلامة، أو اشتقها من أول مقطع متبقٍ عند البدء، واحصر كل مرشحة محسوبة لتكون على الأقل القيمة الحالية.
- **أبلغ عما يحد العلامة.** «محدودة بالقارئ follower-3» على لوحة معلومات توفر كثيرًا من التصحيح حين تنمو الأقراص.
- **احصر نقل اللقطات.** يتنافس تثبيت لقطة مع النسخ العادي على عرض النطاق. ابثها في قطع وحدّ معدلها.
- **اجمعها مع الاحتفاظ.** يعطي الاحتفاظ القائم على الزمن المستهلكين ضمانًا قابلًا للتنبؤ («7 أيام من التاريخ»)، بينما تحمي العلامات القائمة على اللقطات الاستعادة. وتحتفظ أنظمة كثيرة بالأحدث من الاثنين.
- **اختبر الحافة.** حاكِ تابعًا يتوقف تحت السقف مباشرة، وفوقه مباشرة، وآخر يعود تمامًا حين يُحذف مقطعه.

## استخدامات معروفة

- تصف ورقة Raft ضغط السجل عبر اللقطات: حالما تُكتب لقطة، يمكن تجاهل السجل حتى آخر فهرس متضمَّن فيها، ويتلقى التابعون المتأخرون اللقطة عبر استدعاء InstallSnapshot.
- يأخذ etcd لقطات Raft ويحرر ملفات سجل الكتابة المسبقة الأقدم؛ وبشكل منفصل، يضغط مخزن المفاتيح والقيم لديه تاريخ المراجعات تحت مراجعة مختارة.
- يكتب Apache ZooKeeper لقطات دورية وسجلات معاملات، وتزيل إعدادات التطهير لديه القديم منها مع الاحتفاظ بعدد مهيأ من اللقطات الحديثة.
- يقدّم Apache Kafka إزاحة بداية سجل كل قسم عبر الاحتفاظ القائم على الزمن أو الحجم، أو صراحة عبر واجهة DeleteRecords البرمجية.
- يزيل PostgreSQL مقاطع WAL أو يعيد تدويرها بعد نقاط التفتيش، ويحتفظ بـWAL إضافي لفتحات النسخ، ويحد ذلك الاحتفاظ بـ`max_slot_wal_keep_size`.

## أنماط ذات صلة

- [سجل الكتابة المسبقة](../سجل-الكتابة-المسبقة/): السجل الذي تتيح لك العلامة الدنيا تجاهل بادئته.
- [السجل المقطّع](../السجل-المقطّع/): يجعل تجاهل بادئة مسألة حذف ملفات.
- [علامة الحد الأعلى](../علامة-الحد-الأعلى/): نقطة التثبيت في الطرف الآخر؛ والعلامة الدنيا دائمًا عندها أو تحتها.
- [اللقطة](../اللقطة/): نقطة التفتيش التي تجعل الإدخالات القديمة زائدة.
- [السجل المنسوخ](../السجل-المنسوخ/): التابعون المتأخرون في سجل منسوخ السبب الرئيسي لإمساك العلامة.
- [القائد والأتباع](../القائد-والأتباع/): يتتبع القائد تقدم التابعين ويخدم اللقطات لمن تأخروا.
- [القراءة من الأتباع](../القراءة-من-الأتباع/): يجب أن يبقى التابعون الخادمون للقراءات حديثين بشكل معقول، ما يجعل سقوف التأخر مرئية للمستخدمين.

## المراجع وقراءات إضافية

- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. فصل «Low-Water Mark». <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi، «Low-Water Mark»، martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/low-watermark.html>
- Diego Ongaro وJohn Ousterhout، «In Search of an Understandable Consensus Algorithm»، USENIX Annual Technical Conference، 2014، القسم 7 عن ضغط السجل. <https://raft.github.io/raft.pdf>
- Diego Ongaro، *Consensus: Bridging Theory and Practice*، أطروحة دكتوراه، جامعة Stanford، 2014.
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017. <https://dataintensive.net/>
- توثيق etcd، «Maintenance» (ضغط التاريخ وإلغاء التجزئة). <https://etcd.io/docs/v3.5/op-guide/maintenance/>
- توثيق PostgreSQL، تهيئة «Replication»، بما في ذلك `max_slot_wal_keep_size`. <https://www.postgresql.org/docs/current/runtime-config-replication.html>
- توثيق Apache Kafka، إعدادات احتفاظ السجل. <https://kafka.apache.org/documentation/>
