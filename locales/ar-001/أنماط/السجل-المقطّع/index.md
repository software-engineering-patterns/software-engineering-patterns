---
title: السجل المقطّع
slug: السجل-المقطّع
category: distributed-systems
kind: pattern
summary: قسّم سجلًا واحدًا نامياً إلى الأبد إلى تسلسل من ملفات مقاطع محدودة، حتى يمكن حذف البيانات القديمة ملفًا ملفًا ولا يمسح البدء إلا أحدث مقطع.
aliases:
  - السجل المقطّع
  - مقاطع السجل
  - السجل الدوّار
  - Segmented Log
  - Log Segments
  - Rolling Log
tags:
  - storage
  - log-management
  - recovery
  - distributed-systems
related:
  - سجل-الكتابة-المسبقة
  - علامة-الحد-الأدنى
  - علامة-الحد-الأعلى
  - السجل-المنسوخ
  - اللقطة
  - مصادر-الأحداث
  - الأقسام-الثابتة
---
# السجل المقطّع

## ملخص

يخزّن السجل المقطّع سجلًا منطقيًا واحدًا سلسلةً من الملفات الفعلية، يحمل كلٌّ نطاقًا متصلًا من الإدخالات. تذهب الإدخالات الجديدة إلى أحدث مقطع، النشط؛ وحين يبلغ حد حجم أو عمر، يُغلق ويبدأ واحد جديد. ولأن البيانات القديمة تعيش في ملفات مغلقة غير قابلة للتغيير، يعني التنظيف حذف ملفات كاملة، ولا تحتاج الاستعادة إلا مسح النشط.

## أسماء أخرى

مقاطع السجل (Log Segments)، والسجل الدوّار (Rolling Log). ويسمي Apache Kafka فعل بدء مقطع جديد «تدوير» السجل (rolling).

## الغرض

إبقاء [سجل الكتابة المسبقة](../سجل-الكتابة-المسبقة/) قابلًا للإدارة مع نموه: اجعل التنظيف رخيصًا، والاستعادة سريعة، والملفات المنفردة صغيرة بما يكفي لنسخها، وحساب مجاميعها الاختبارية، والاستدلال عليها.

## المشكلة

افترض أن خدمة دفتر مدفوعات تُلحق كل تحويل بملف سجل كتابة مسبقة واحد. بعد شهر يبلغ الملف 400 غيغابايت. فتؤلم ثلاثة أشياء الآن.

أولًا، التنظيف. تلتقط لقطة ليلية أرصدة الدفتر، فكل ما في السجل قبل تلك اللقطة زائد. لكنك لا تستطيع إزالة أول 390 غيغابايت من ملف برخص. فأنظمة التشغيل تدعم اقتطاع نهاية ملف، لا بدايته، فستضطر إلى نسخ آخر 10 غيغابايت إلى ملف جديد وتبديله، بينما تواصل الكتابات الوصول.

ثانيًا، البدء. يجب أن يجد الخادم نهاية السجل وآخر إدخال صالح. ومع ملف عملاق واحد، يعني إيجاد مكان فهرس معين المسح من البداية أو الحفاظ على فهرس منفصل هو نفسه مكلف إبقاؤه صحيحًا.

ثالثًا، العمليات. النسخ الاحتياطي، أو النسخ إلى تابع جديد، أو التحقق من المجاميع الاختبارية على ملف هائل واحد بطيء وكل شيء أو لا شيء. وكتلة تالفة واحدة تلوّث الملف كله.

## السياق والقوى المؤثرة

- **لا تنمو السجلات إلا عند النهاية.** الإلحاقات تتابعية؛ والحذف يحدث عند البداية. ويدعم الملف الواحد الأول جيدًا والثاني بشكل سيئ.
- **حذف ملف رخيص وذري.** وإعادة كتابة بداية ملف كبير ليست كذلك.
- **يحتاج القرّاء وصولًا عشوائيًا بالفهرس.** يجب أن يجد التابعون اللاحقون والمستهلكون المعيدون للتشغيل من إزاحة «الإدخال 1,250,000» بسرعة.
- **للملفات الصغيرة الكثيرة كلفة أيضًا.** كل ملف مفتوح يستخدم واصفًا وبعض الذاكرة؛ والمقاطع الكثيرة جدًا تبطئ سرد الدليل وعمليات البحث.
- **يجب أن تبقى الاستعادة صحيحة.** لا يمكن أن يكون لغير المقطع النشط ذيل ممزق؛ فالمقاطع المغلقة مكتملة بالبناء.

## الحل

قسّم السجل إلى مقاطع. كل مقطع ملف يُسمى بفهرس أول إدخال فيه (فهرسه الأساسي)، مُبطَّن بالأصفار حتى يساوي الترتيب المعجمي الترتيب العددي. ومقطع واحد بالضبط، الأخير، نشط ويقبل الإلحاقات. وحين يتجاوز المقطع النشط حجمًا (أو عمرًا) مهيأً، يغلقه الكاتب ويفتح مقطعًا جديدًا فهرسه الأساسي الفهرس التالي المراد كتابته.

المشاركون:

- **المقطع**: ملف غير قابل للتغيير (حالما يُغلق) يحمل الإدخالات من فهرسه الأساسي حتى الإدخال قبل الفهرس الأساسي للمقطع التالي.
- **المقطع النشط**: المقطع الوحيد المفتوح للكتابة.
- **دليل المقاطع**: القائمة المرتبة للمقاطع، يُعاد بناؤها عند البدء من أسماء الملفات وحدها.
- **البحث**: يربط فهرس سجل بالمقطع الذي يحتويه، ببحث ثنائي على الفهارس الأساسية.
- **المنظّف**: يحذف المقاطع الكاملة التي آخر فهرس فيها أدنى من [علامة الحد الأدنى](../علامة-الحد-الأدنى/).

يصبح البدء رخيصًا: اسرد الدليل، وحلّل الفهارس الأساسية من الأسماء، وامسح المقطع النشط فقط لإيجاد آخر إدخال واقتطاع أي ذيل ممزق. وآخر فهرس لكل مقطع مغلق هو ببساطة الفهرس الأساسي للمقطع التالي ناقص واحد.

## البنية

```mermaid
flowchart LR
    W[Log writer] -->|append| A
    subgraph Log directory
      S1["00000000000000000001.log<br/>entries 1 to 48,211"]
      S2["00000000000000048212.log<br/>entries 48,212 to 97,530"]
      A["00000000000000097531.log<br/>active segment"]
    end
    R[Reader at index 60,000] -->|binary search on base index| S2
    C[Cleaner] -->|delete when below low-water mark| S1
```

لا يلمس الكاتب أبدًا إلا المقطع النشط. والقارئ الذي يطلب الفهرس 60,000 يجد آخر مقطع فهرسه الأساسي 60,000 على الأكثر (الملف الثاني) ويقرأ إلى الأمام من هناك، عابرًا إلى المقاطع اللاحقة عند الحاجة. ويقارن المنظّف آخر فهرس لكل مقطع مغلق بالعلامة الدنيا ويزيل الملفات التي تقع كليًا تحتها. وتبقى المقاطع التي تمتد فوق العلامة، فيكون التنظيف محافظًا قليلًا لكنه لا يحتاج أبدًا إعادة كتابة ملف.

## مثال

يخزّن المثال إدخالات الدفتر JSON مفصولًا بأسطر جديدة لإبقاء التركيز على التقطيع. وفي الإنتاج ستؤطّر الإدخالات بأطوال ومجاميع اختبارية وتفرّغها تمامًا كما يبيّن مدخل [سجل الكتابة المسبقة](../سجل-الكتابة-المسبقة/).

```typescript
import { appendFile, mkdir, readdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";

export interface Entry<T> {
  index: number;
  data: T;
}

interface Segment {
  baseIndex: number;
  lastIndex: number; // baseIndex - 1 when empty
  sizeBytes: number;
  path: string;
}

const SUFFIX = ".log";
const segmentName = (baseIndex: number): string => String(baseIndex).padStart(20, "0") + SUFFIX;

async function readSegment<T>(path: string): Promise<{ entries: Entry<T>[]; validBytes: number }> {
  const text = await readFile(path, "utf8");
  const entries: Entry<T>[] = [];
  let validBytes = 0;
  for (const line of text.split("\n")) {
    if (line === "") break;
    try {
      entries.push(JSON.parse(line) as Entry<T>);
      validBytes += Buffer.byteLength(line, "utf8") + 1;
    } catch {
      break; // torn tail from a crash mid-append
    }
  }
  return { entries, validBytes };
}

export class SegmentedLog<T> {
  private segments: Segment[] = [];

  private constructor(private readonly dir: string, private readonly maxSegmentBytes: number) {}

  static async open<T>(dir: string, maxSegmentBytes = 64 * 1024 * 1024): Promise<SegmentedLog<T>> {
    await mkdir(dir, { recursive: true });
    const log = new SegmentedLog<T>(dir, maxSegmentBytes);
    const bases = (await readdir(dir))
      .filter((name) => name.endsWith(SUFFIX))
      .map((name) => Number(name.slice(0, -SUFFIX.length)))
      .sort((a, b) => a - b);

    for (const [i, baseIndex] of bases.entries()) {
      const path = join(dir, segmentName(baseIndex));
      const next = bases[i + 1];
      if (next !== undefined) {
        // Closed segment: its range follows from the file names alone.
        const { size } = await stat(path);
        log.segments.push({ baseIndex, lastIndex: next - 1, sizeBytes: size, path });
      } else {
        // Active segment: the only one that needs a scan.
        const { entries, validBytes } = await readSegment<T>(path);
        const { size } = await stat(path);
        if (validBytes < size) {
          const valid = (await readFile(path)).subarray(0, validBytes);
          await writeFile(path, valid);
        }
        log.segments.push({ baseIndex, lastIndex: entries.at(-1)?.index ?? baseIndex - 1, sizeBytes: validBytes, path });
      }
    }
    return log;
  }

  get firstIndex(): number {
    return this.segments[0]?.baseIndex ?? 1;
  }

  get lastIndex(): number {
    return this.segments.at(-1)?.lastIndex ?? 0;
  }

  async append(data: T): Promise<Entry<T>> {
    let active = this.segments.at(-1);
    if (!active || active.sizeBytes >= this.maxSegmentBytes) active = this.roll();
    const entry: Entry<T> = { index: this.lastIndex + 1, data };
    const line = JSON.stringify(entry) + "\n";
    await appendFile(active.path, line, "utf8"); // flush omitted; see Write-Ahead Log
    active.lastIndex = entry.index;
    active.sizeBytes += Buffer.byteLength(line, "utf8");
    return entry;
  }

  /** Reads up to maxEntries starting at fromIndex, crossing segment boundaries. */
  async read(fromIndex: number, maxEntries: number): Promise<Entry<T>[]> {
    const result: Entry<T>[] = [];
    for (let i = this.findSegment(fromIndex); i >= 0 && i < this.segments.length; i++) {
      const { entries } = await readSegment<T>(this.segments[i]!.path);
      for (const entry of entries) {
        if (entry.index < fromIndex) continue;
        result.push(entry);
        if (result.length === maxEntries) return result;
      }
    }
    return result;
  }

  /** Deletes closed segments whose entries are all below lowWaterMark. */
  async removeSegmentsBelow(lowWaterMark: number): Promise<number> {
    let removed = 0;
    while (this.segments.length > 1 && this.segments[0]!.lastIndex < lowWaterMark) {
      const [oldest] = this.segments.splice(0, 1);
      await unlink(oldest!.path);
      removed++;
    }
    return removed;
  }

  private roll(): Segment {
    const segment: Segment = {
      baseIndex: this.lastIndex + 1,
      lastIndex: this.lastIndex,
      sizeBytes: 0,
      path: join(this.dir, segmentName(this.lastIndex + 1)),
    };
    this.segments.push(segment);
    return segment;
  }

  private findSegment(index: number): number {
    let lo = 0;
    let hi = this.segments.length - 1;
    let found = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (this.segments[mid]!.baseIndex <= index) {
        found = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return found === -1 && this.segments.length > 0 ? 0 : found;
  }
}
```

هنا يُلحق الدفتر التحويلات، وتُؤخذ لقطة في نقطة ما، ثم يزيل المنظّف كل مقطع جعلته اللقطة زائدًا.

```typescript
interface Transfer {
  transferId: string;
  fromAccount: string;
  toAccount: string;
  amountCents: number;
}

declare function saveBalancesSnapshot(upToIndex: number): Promise<void>;

const ledgerLog = await SegmentedLog.open<Transfer>("/var/lib/ledger/log", 16 * 1024 * 1024);

await ledgerLog.append({ transferId: "t-1001", fromAccount: "acc-17", toAccount: "acc-42", amountCents: 12_500 });
await ledgerLog.append({ transferId: "t-1002", fromAccount: "acc-42", toAccount: "acc-08", amountCents: 3_000 });

// A follower that is behind asks for entries from its last known index.
const batch = await ledgerLog.read(1, 500);
console.log("sending " + batch.length + " entries to follower");

// After a snapshot covers everything up to lastIndex, older segments are redundant.
const snapshotIndex = ledgerLog.lastIndex;
await saveBalancesSnapshot(snapshotIndex);
const removed = await ledgerLog.removeSegmentsBelow(snapshotIndex + 1);
console.log("removed " + removed + " segments; log now starts at " + ledgerLog.firstIndex);
```

لاحظ أن `removeSegmentsBelow` لا تلمس أبدًا المقطع النشط، ولا تحذف أبدًا مقطعًا لا يزال يحتوي إدخالًا عند العلامة أو فوقها. فإن غطت اللقطة الفهرس 97,600 وبدأ المقطع النشط عند 97,531، تبقى الإدخالات من 97,531 إلى 97,600 على القرص حتى يُغلق ذلك المقطع ويزيله تنظيف لاحق.

## متى تستخدمه

- حين تشغّل [سجل الكتابة المسبقة](../سجل-الكتابة-المسبقة/) أو [السجل المنسوخ](../السجل-المنسوخ/) يعيش أطول من فترة نقطة تفتيش واحدة.
- حين تحتاج تجاهل بيانات السجل القديمة بانتظام، بلقطة، أو زمن احتفاظ، أو حد حجم.
- حين يجب أن ينتقل القرّاء (التابعون، والمستهلكون، والاستعادة) إلى فهارس تعسفية بكفاءة.
- حين تريد شحن بيانات السجل، أو أرشفتها، أو التحقق منها في قطع مستقلة محدودة، مثل رفع المقاطع المغلقة إلى تخزين الكائنات.
- حين يكون زمن البدء مهمًا، وتريد أن تفحص الاستعادة أحدث ملف فقط.

## متى لا تستخدمه

- حين يكون السجل قصير العمر وصغيرًا دائمًا، مثل سجل يُعاد تشغيله كليًا ويُحذف بعد كل مهمة دفعات. فملف واحد أبسط.
- حين تريد تقسيم البيانات بالمفتاح حتى يعمل كتّاب وقرّاء مختلفون باستقلال. فذلك التقسيم، كما في [الأقسام الثابتة](../الأقسام-الثابتة/) أو [أقسام نطاقات المفاتيح](../أقسام-نطاقات-المفاتيح/)؛ ولكل قسم حينها سجله المقطّع.
- حين تحتاج إزالة إدخالات منفردة من منتصف السجل، مثل نسيان بيانات عميل واحد. فالتقطيع يحذف نطاقات من الأمام؛ والإزالة على مستوى السجل تحتاج ضغط السجل (إعادة كتابة المقاطع بلا مفاتيح متقادمة) أو تشفيرًا بمفاتيح قابلة للحذف.
- حين لا تحتاج إلا ملفات سجلات نصية دوّارة لتشخيصات التطبيق. فأدوات [تدوير السجلات](https://en.wikipedia.org/wiki/Log_rotation) المعيارية تحل ذلك بلا آلية الفهرسة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُزال البيانات القديمة بحذف الملفات، وهو رخيص وذري | ملفات أكثر للفتح، والسرد، والإدارة |
| لا تمسح الاستعادة إلا المقطع النشط | دقة التنظيف مقطع كامل، فتبقى بعض البيانات الزائدة |
| البحث بالفهرس بحث ثنائي على قائمة قصيرة | القراءات الممتدة عبر المقاطع يجب أن تعبر حدود الملفات |
| المقاطع المغلقة غير قابلة للتغيير، سهلة النسخ، والتخزين المؤقت، والأرشفة | حجم المقطع معامل إضافي للضبط |
| يُحصر التلف في مقطع واحد | يضيف التدوير توقفًا صغيرًا وتحديث دليل إلى مسار الكتابة |

التوتر المحوري حجم المقطع. المقاطع الصغيرة تجعل التنظيف دقيقًا والاستعادة سريعة، لكنها تضاعف مقابض الملفات وعمليات البحث. والمقاطع الكبيرة تُبقي أعداد الملفات منخفضة لكنها تحتفظ بالبيانات الزائدة أطول وتجعل المقطع النشط أبطأ مسحًا عند البدء. ونقطة بداية شائعة بين عشرات الميغابايتات وغيغابايت واحد، مختارة بحيث يزيل تنظيف يوم حفنة من الملفات، لا آلافًا. وأضف حد عمر أيضًا، حتى يدور السجل الهادئ ويمكن لبياناته القديمة أن تذهب في النهاية.

## ملاحظات التنفيذ

- **سمِّ المقاطع بالفهرس الأساسي.** تجعل الفهارس الأساسية المبطنة بالأصفار سرد الدليل خريطة كاملة مرتبة للسجل بلا ملف بيانات وصفية منفصل يجب إبقاؤه متسقًا.
- **احتفظ بفهرس إزاحات لكل مقطع.** يخزّن Kafka ملف فهرس متفرق بجانب كل مقطع يربط بعض إزاحات الإدخالات بمواضع البايتات، فيستطيع القارئ القفز إلى منتصف مقطع بدلًا من مسحه.
- **فرّغ الدليل عند التدوير.** إنشاء ملف مقطع جديد يغيّر الدليل؛ وعلى Linux، استدعِ `fsync` على الدليل حتى ينجو الملف الجديد من انهيار.
- **خصّص مسبقًا إن استطعت.** تنشئ بعض الأنظمة ملفات المقاطع بحجمها الكامل مسبقًا (ملفات WAL في PostgreSQL ثابتة الحجم)، ما يتجنب تحديثات البيانات الوصفية لنظام الملفات مع كل إلحاق.
- **لا تدع المنظّف يتسابق مع القارئ أبدًا.** قد يقرأ تابع مقطعًا بينما يحذفه المنظّف. وعلى أنظمة POSIX يبقى الملف المفتوح قابلًا للقراءة بعد فك ربطه، لكن القارئ الذي يفتح بالاسم بعد الحذف سيخفق. نسّق عبر [علامة الحد الأدنى](../علامة-الحد-الأدنى/): يجب أن يتحول القرّاء تحتها إلى لقطة.
- **اختبر الحدود.** مرّن القراءات التي تبدأ عند فهرس أساسي بالضبط، وعند آخر إدخال في مقطع، وعبر عدة مقاطع؛ وانهَر فور تدوير.

## استخدامات معروفة

- يخزّن Apache Kafka كل قسم ملفات مقاطع مسماة بالإزاحة الأساسية، تتحكم فيها إعدادات مثل `log.segment.bytes` و`log.roll.ms`، ويحذف المقاطع الكاملة أو يضغطها وفق سياسة الاحتفاظ.
- يقسم PostgreSQL الـWAL لديه إلى ملفات مقاطع ثابتة الحجم، 16 ميغابايت افتراضيًا، ويعيد تدويرها أو يزيلها بعد نقاط التفتيش.
- يتكون سجل التثبيت في Apache Cassandra من مقاطع تُتجاهل حالما تُفرَّغ كل البيانات التي تحتويها إلى SSTables.
- سجل الكتابة المسبقة في etcd تسلسل من الملفات، وتُحرَّر الملفات الأقدم حالما تغطيها لقطة.

## أنماط ذات صلة

- [سجل الكتابة المسبقة](../سجل-الكتابة-المسبقة/): السجل الذي يجعله التقطيع قابلًا للإدارة.
- [علامة الحد الأدنى](../علامة-الحد-الأدنى/): تقرر أي المقاطع آمن للحذف.
- [علامة الحد الأعلى](../علامة-الحد-الأعلى/): تحد ما يجوز للقرّاء رؤيته، عادةً داخل المقطع النشط.
- [السجل المنسوخ](../السجل-المنسوخ/): يجلب التابعون من سجلات مقطّعة ويحتفظون بخاصتهم.
- [اللقطة](../اللقطة/): نقطة التفتيش التي تجعل المقاطع القديمة زائدة.
- [مصادر الأحداث](../مصادر-الأحداث/): كثيرًا ما تستخدم مخازن الأحداث تخزينًا مقطّعًا تحتها.
- [الأقسام الثابتة](../الأقسام-الثابتة/): تقسم البيانات بالمفتاح عبر السجلات، وهو محور مختلف عن تقسيم سجل واحد بالموضع.

## المراجع وقراءات إضافية

- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. فصل «Segmented Log». <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi، «Segmented Log»، martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/segmented-log.html>
- توثيق Apache Kafka، خاصة الأقسام عن تهيئة السجل وتنفيذ السجل. <https://kafka.apache.org/documentation/>
- Jay Kreps، *I Heart Logs: Event Data, Stream Processing, and Data Integration*، O'Reilly، 2014.
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017، الفصل 3 (مقاطع السجل والضغط). <https://dataintensive.net/>
- توثيق PostgreSQL، «WAL Configuration». <https://www.postgresql.org/docs/current/wal-configuration.html>
- توثيق Apache Cassandra، «Storage Engine». <https://cassandra.apache.org/doc/latest/cassandra/architecture/storage-engine.html>
- الشيفرة المصدرية لـetcd، حزمة `wal`. <https://github.com/etcd-io/etcd/tree/main/server/storage/wal>
