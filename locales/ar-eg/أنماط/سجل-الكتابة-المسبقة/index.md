---
title: سجل الكتابة المسبقة
slug: سجل-الكتابة-المسبقة
category: distributed-systems
kind: pattern
summary: سجّل كل تغيير حالة بشكل دائم في سجل إلحاق فقط قبل تطبيقه، حتى تستطيع عملية منهارة إعادة بناء حالتها بإعادة تشغيل السجل.
aliases:
  - سجل الكتابة المسبقة
  - سجل التثبيت
  - سجل الإعادة
  - WAL
  - Write-Ahead Log
  - Commit Log
  - Redo Log
tags:
  - durability
  - storage
  - recovery
  - distributed-systems
related:
  - السجل-المقطّع
  - علامة-الحد-الأدنى
  - علامة-الحد-الأعلى
  - السجل-المنسوخ
  - مصادر-الأحداث
  - اللقطة
  - التقاط-تغيّر-البيانات
  - القائد-والأتباع
---
# سجل الكتابة المسبقة

## ملخص

سجل الكتابة المسبقة (WAL) ملف إلحاق فقط يسجّل فيه خادم كل تغيير ينوي إجراءه، ويفرض ذلك السجل على تخزين مستقر، قبل أن يلمس بنى بياناته الرئيسية. فإن انهارت العملية، تقرأ السجل عند إعادة التشغيل وتعيد تشغيل التغييرات لتصل إلى الحالة نفسها التي وعدت بها المستدعين. وتقريبًا كل قاعدة بيانات، ووسيط رسائل، ونظام إجماع تعتمد عليه مبني على واحد.

## أسماء أخرى

WAL، وسجل التثبيت (Commit Log، الاسم الذي يستخدمه Apache Cassandra، وApache Kafka بتساهل)، وسجل الإعادة (Redo Log، الاسم الذي يستخدمه محرك التخزين InnoDB في MySQL)، واليومية (Journal، في أنظمة الملفات).

## الغرض

ضمان [الدوام](https://en.wikipedia.org/wiki/Durability_(database_systems)) دون دفع كلفة كتابة بنى بيانات معقدة على القرص مع كل تغيير: اجعل إلحاقًا تتابعيًا رخيصًا واحدًا دائمًا، وأقرّ للعميل، وحدّث البنى المكلفة لاحقًا، عالمًا أنه يمكن دائمًا إعادة بنائها من السجل.

## المشكلة

تخيّل خدمة مخزون تحتفظ بمستويات المخزون في خريطة في الذاكرة، لأن الحجوزات يجب أن تكون سريعة. يحجز عميل آخر ثلاث وحدات من غلاية رائجة. فتحدّث الخدمة الخريطة، وتجيب «محجوز»، وبعد ثانية تفقد الآلة الكهرباء. وعند إعادة التشغيل تكون الخريطة قد ذهبت. وإن كانت الخدمة تكتب الخريطة دوريًا على القرص، فهي تحمل الآن نسخة من قبل 30 ثانية، تقول إن الغلايات لا تزال متاحة. فستبيعها مرتين.

الإصلاح الواضح، كتابة الخريطة كلها (أو صفحة B-tree، أو فهرس) على القرص بعد كل تغيير، بطيء ولا يزال غير آمن. فبنى البيانات على القرص تمتد عبر كتل كثيرة، والانهيار في منتصف تحديث متعدد الكتل يترك بنية ممزقة، نصفها قديم ونصفها جديد، قد لا تُحلَّل أصلًا. والكتابات العشوائية إلى صفحات مبعثرة أبطأ بكثير أيضًا من الكتابات التتابعية، على الأقراص الدوارة والأقراص ذات الحالة الصلبة على السواء.

فتحتاج شيئين يشدان في اتجاهين متعاكسين: يجب أن ينجو كل تغيير مُقرّ من انهيار، ويجب أن تُحدَّث بنية البيانات الرئيسية بكسل وبالجملة. ويوفّق سجل الكتابة المسبقة بينهما.

## السياق والقوى المؤثرة

- **المُقرّ يعني الدائم.** حالما تخبر مستدعيًا «تم»، يجب ألا يلغيه انهيار. وهذا يتطلب [fsync](https://en.wikipedia.org/wiki/Sync_(Unix)) ناجحًا (أو تفريغًا مكافئًا) قبل الرد.
- **الكتابات التتابعية رخيصة؛ والعشوائية ليست كذلك.** الإلحاق بنهاية ملف واحد أسرع كتابة دائمة يقدّمها جهاز تخزين.
- **تحدث الانهيارات في أسوأ لحظة.** قد يقطع انقطاع كهرباء كتابة في منتصفها، تاركًا سجلًا جزئيًا في نهاية ملف.
- **زمن الاستعادة مهم.** السجل الذي ينمو إلى الأبد يستغرق إلى الأبد لإعادة تشغيله.
- **الترتيب مهم.** إعادة تشغيل «احجز 3» قبل «اضبط المخزون إلى 10» تعطي إجابة مختلفة عن العكس. ويجب أن يحفظ السجل الترتيب الذي قُبلت به التغييرات.
- **الإنتاجية مهمة أيضًا.** استدعاء fsync مرة لكل طلب قد يحدّك ببضع مئات أو بضعة آلاف من الكتابات في الثانية، بحسب الجهاز.

## الحل

قبل تغيير الحالة، سلسل التغيير إدخالَ سجل، وألحقه بنهاية ملف واحد، وفرّغ ذلك الملف إلى تخزين مستقر. ولا تطبّق التغيير على الحالة في الذاكرة (أو على الصفحات على القرص) وترد إلا بعد نجاح التفريغ. وعند البدء، اقرأ السجل من البداية، وطبّق كل إدخال مكتمل بالترتيب، وتجاهل أي إدخال غير مكتمل في الذيل، لأنه لم يُقرّ أبدًا.

المشاركون:

- **إدخال السجل**: وصف مكتفٍ ذاتيًا لتغيير واحد، بفهرس متزايد رتيبًا (يُسمى أحيانًا رقم تسلسل السجل، أو LSN) ومجموع اختباري حتى تستطيع الاستعادة كشف كتابة ممزقة.
- **كاتب السجل**: يُلحق الإدخالات بالترتيب، ويفرّغها، ويعيّن الفهارس. وكاتب واحد بالضبط لكل سجل، فيكون الترتيب على القرص ترتيب القبول.
- **آلة الحالة**: الخريطة في الذاكرة، أو B-tree، أو الفهرس الذي يحميه السجل. ويجب أن تطبّق الإدخالات بحتمية: الإدخالات نفسها بالترتيب نفسه تعطي دائمًا الحالة نفسها.
- **قارئ الاستعادة**: عند إعادة التشغيل، يمسح السجل، ويتحقق من المجاميع الاختبارية، ويعيد تشغيل الإدخالات الصالحة في آلة الحالة، ويقتطع الذيل التالف.
- **نقطة التفتيش**: لقطة دورية لآلة الحالة، موسومة بآخر فهرس سجل تتضمنه، حتى تبدأ الاستعادة من اللقطة بدلًا من بداية الزمن.

السجل مصدر الحقيقة لتاريخ الخادم الحديث؛ وبنى البيانات ذاكرة مؤقتة لأثر السجل. وذلك القلب جوهر النمط، وهو البصيرة نفسها التي تجعل [مصادر الأحداث](../مصادر-الأحداث/) يعمل على مستوى التطبيق.

## البنية

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Inventory server
    participant W as Write-ahead log
    participant D as Disk
    participant M as In-memory state
    C->>S: reserve(sku, 3)
    S->>S: validate against current state
    S->>W: append entry #42
    W->>D: write + fsync
    D-->>W: durable
    S->>M: apply entry #42
    S-->>C: reserved
    Note over S,D: After a crash: read log, verify checksums, replay entries 1..42 into M
```

يتحقق الخادم من الطلب مقابل الحالة الحالية، لكنه لا يغيّر تلك الحالة بعد. يُلحق الإدخال وينتظر التفريغ. وعندها فقط يطبّق التغيير ويرد. فإن حدث الانهيار قبل التفريغ، لم يتلقَّ العميل إجابة أبدًا والإدخال إما غائب أو ممزق؛ فتُسقطه الاستعادة. وإن حدث الانهيار بعد التفريغ، تعيد الاستعادة تشغيل الإدخال وتطابق الحالة ما أُخبر به العميل.

## مثال

يؤطّر السجل أدناه كل إدخال بطول من 4 بايتات، و[فحص تكرار دوري](https://en.wikipedia.org/wiki/Cyclic_redundancy_check) من 4 بايتات (CRC-32)، وحمولة JSON. وتتوقف الاستعادة عند أول إطار غير مكتمل أو يُخفق في مجموعه الاختباري وتقتطع الملف هناك. وتُسلسل الإلحاقات عبر سلسلة وعود حتى يتطابق ترتيب الفهارس وترتيب الملف دائمًا.

```typescript
import { open, readFile, truncate, type FileHandle } from "node:fs/promises";

export type InventoryCommand =
  | { type: "set-stock"; sku: string; quantity: number }
  | { type: "reserve"; sku: string; orderId: string; quantity: number };

export interface LogEntry {
  index: number;
  command: InventoryCommand;
}

const HEADER_BYTES = 8;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export class WriteAheadLog {
  private tail: Promise<unknown> = Promise.resolve();

  private constructor(private readonly handle: FileHandle, private nextIndex: number) {}

  /** Replays every valid entry through apply, drops a torn tail, and opens for appending. */
  static async open(path: string, apply: (entry: LogEntry) => void): Promise<WriteAheadLog> {
    let data: Buffer;
    try {
      data = await readFile(path);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      data = Buffer.alloc(0);
    }

    let offset = 0;
    let nextIndex = 1;
    while (offset + HEADER_BYTES <= data.length) {
      const length = data.readUInt32BE(offset);
      const checksum = data.readUInt32BE(offset + 4);
      const end = offset + HEADER_BYTES + length;
      if (end > data.length) break; // partial write at the tail
      const payload = data.subarray(offset + HEADER_BYTES, end);
      if (crc32(payload) !== checksum) break; // torn or corrupt entry
      const entry = JSON.parse(payload.toString("utf8")) as LogEntry;
      apply(entry);
      nextIndex = entry.index + 1;
      offset = end;
    }
    if (offset < data.length) await truncate(path, offset);

    const handle = await open(path, "a");
    return new WriteAheadLog(handle, nextIndex);
  }

  /** Resolves only after the entry is on stable storage. */
  append(command: InventoryCommand): Promise<LogEntry> {
    const result = this.tail.then(async () => {
      const entry: LogEntry = { index: this.nextIndex, command };
      const payload = Buffer.from(JSON.stringify(entry), "utf8");
      const header = Buffer.alloc(HEADER_BYTES);
      header.writeUInt32BE(payload.length, 0);
      header.writeUInt32BE(crc32(payload), 4);
      await this.handle.write(Buffer.concat([header, payload]));
      await this.handle.datasync();
      this.nextIndex++;
      return entry;
    });
    this.tail = result.catch(() => undefined);
    return result;
  }

  close(): Promise<void> {
    return this.handle.close();
  }
}
```

يملك مخزن المخزون الحالة ولا يغيّرها أبدًا دون المرور بالسجل. ولاحظ أن دالة التطبيق تُستخدم في الاستعادة وأثناء التشغيل العادي معًا، وهذا ما يضمن أن الحالة المعاد تشغيلها تساوي الحالة الحية.

```typescript
export class InsufficientStockError extends Error {
  constructor(readonly sku: string, readonly available: number) {
    super("Only " + available + " units of " + sku + " available");
    this.name = "InsufficientStockError";
  }
}

export class InventoryStore {
  private readonly stock = new Map<string, number>();
  private readonly reservations = new Set<string>();
  private log!: WriteAheadLog;

  static async open(logPath: string): Promise<InventoryStore> {
    const store = new InventoryStore();
    store.log = await WriteAheadLog.open(logPath, (entry) => store.apply(entry.command));
    return store;
  }

  available(sku: string): number {
    return this.stock.get(sku) ?? 0;
  }

  async setStock(sku: string, quantity: number): Promise<void> {
    const entry = await this.log.append({ type: "set-stock", sku, quantity });
    this.apply(entry.command);
  }

  async reserve(sku: string, orderId: string, quantity: number): Promise<void> {
    if (this.reservations.has(orderId)) return; // already reserved: idempotent
    const available = this.available(sku);
    if (available < quantity) throw new InsufficientStockError(sku, available);
    const entry = await this.log.append({ type: "reserve", sku, orderId, quantity });
    this.apply(entry.command);
  }

  private apply(command: InventoryCommand): void {
    switch (command.type) {
      case "set-stock":
        this.stock.set(command.sku, command.quantity);
        break;
      case "reserve":
        this.stock.set(command.sku, this.available(command.sku) - command.quantity);
        this.reservations.add(command.orderId);
        break;
    }
  }

  close(): Promise<void> {
    return this.log.close();
  }
}

// Usage
const store = await InventoryStore.open("/var/lib/inventory/wal.log");
await store.setStock("KETTLE-01", 3);
await store.reserve("KETTLE-01", "order-9001", 3);
console.log(store.available("KETTLE-01")); // 0, and still 0 after a crash and restart
await store.close();
```

توجد فجوة دقيقة واحدة: تتحقق `reserve` قبل اكتمال الإلحاق، فقد يجتاز حجزان متزامنان للغلاية نفسها التحقق كلاهما. وتغلق الأنظمة الحقيقية تلك الفجوة بتشغيل كل الأوامر عبر طابور واحد (انظر [طابور التحديث الأحادي](../طابور-التحديث-الأحادي/)) أو بالتحقق مجددًا داخل `apply` وتسجيل إدخال رفض.

## متى تستخدمه

- حين تحتفظ بالحالة في الذاكرة أو في بنى معقدة على القرص ويجب ألا تفقد التغييرات المُقرّة بعد انهيار.
- حين تبني محرك تخزين، أو وسيط رسائل، أو خدمة تنسيق، أو أي خادم يعتمد عملاؤه على «المُقرّ يعني الدائم».
- حين تنسخ الحالة بين العقد: يصبح السجل وحدة النسخ في [القائد والأتباع](../القائد-والأتباع/) و[السجل المنسوخ](../السجل-المنسوخ/).
- حين تريد تغذية المستهلكين اللاحقين بتدفق مرتب من التغييرات، كما يفعل [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/) بقراءة سجل قاعدة بيانات.
- حين تكون الكتابات متكررة وصغيرة، وتريد تجميع العمل المكلف لتحديث الفهارس أو الصفحات.

## متى لا تستخدمه

- حين تعيش حالتك مسبقًا في قاعدة بيانات توفر المعاملات. فلقاعدة البيانات WAL؛ وإضافة واحد خاص بك فوقها لا تفعل إلا مضاعفة الكتابات.
- حين تكون البيانات ذاكرة مؤقتة قابلة للتخلص تستطيع إعادة بنائها من مصدر حقيقة. فالدوام الذي لا تحتاجه تأخير تدفع ثمنه بلا مقابل.
- حين تكون التغييرات نادرة والحالة صغيرة. فكتابة ملف جديد وإعادة تسميته ذريًا فوق القديم أبسط.
- حين تريد فعلًا تاريخًا على مستوى العمل لحقائق النطاق تستعلم عنه وتُسقطه. فذلك [مصادر الأحداث](../مصادر-الأحداث/): الـWAL آلية خاصة منخفضة المستوى تُقتطع بعد نقاط التفتيش، بينما مخزن الأحداث سجل دائم عام.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تنجو التغييرات المُقرّة من الانهيارات | تنتظر كل كتابة تفريغًا، ما يضيف تأخيرًا |
| الإلحاقات التتابعية أسرع كتابة دائمة متاحة | ينمو السجل بلا حد ما لم تُجرِ نقاط تفتيش وتنظيفًا |
| الكتابات الممزقة قابلة للكشف وغير ضارة | ينمو زمن الاستعادة مع مقدار السجل منذ آخر نقطة تفتيش |
| يمكن تحديث بنى البيانات الرئيسية بكسل وبالجملة | يُكتب كل تغيير مرتين على الأقل (السجل والبيانات) |
| يعمل السجل أيضًا تدفق نسخ وتغذية تغييرات | تقيّد إعادة التشغيل الحتمية كيف تكتب الشيفرة المغيّرة للحالة |

التوتر المحوري بين الدوام والتأخير. التفريغ مع كل إلحاق يجعل كل كتابة آمنة قدر الإمكان وبطيئة قدر ما يسمح الجهاز. والتفريغ أقل، أو الإقرار قبل التفريغ، يرفع الإنتاجية لكنه يفتح نافذة قد تضيع فيها كتابات مُقرّة. وتحل أغلب أنظمة الإنتاج ذلك بالتثبيت الجماعي: تتشارك إلحاقات متزامنة كثيرة تفريغًا واحدًا، فيبقى التأخير لكل طلب نحو تفريغ واحد بينما تتوسع الإنتاجية مع التزامن. قرّر صراحة أي نافذة فقدان، إن وُجدت، يتحملها مستدعوك، ووثّقها.

## ملاحظات التنفيذ

- **التفريغ يعني التفريغ.** على Linux، يكفي `fdatasync` عادةً لملف إلحاق فقط مفتوح بنمط الإلحاق، لكن إدخال الدليل يحتاج أيضًا `fsync` أول مرة تنشئ فيها الملف. وبعض الأقراص والآلات الافتراضية تُقرّ تفريغات لم تؤدها؛ اختبر على العتاد الذي تنشر عليه.
- **التثبيت الجماعي.** اجمع الإلحاقات بضع مئات من الميكروثواني، واكتبها في استدعاء واحد، وفرّغ مرة واحدة، ثم احلل كل وعودها. وهذا أكبر مكسب منفرد في الإنتاجية.
- **ضع مجموعًا اختباريًا لكل إدخال.** بلا مجموع اختباري لا تستطيع تمييز ذيل ممزق عن بيانات صالحة، وإعادة تشغيل القمامة أسوأ من فقدانها.
- **أجرِ نقاط التفتيش ونظّف.** خذ لقطات دورية للحالة، وسجّل فهرس السجل الذي تغطيه، واحذف بيانات السجل الأقدم. استخدم [السجل المقطّع](../السجل-المقطّع/) حتى يحذف التنظيف ملفات كاملة، و[علامة الحد الأدنى](../علامة-الحد-الأدنى/) لتقرير ما هو آمن للحذف. ويغطي مدخل [اللقطة](../اللقطة/) في الفهرس الفكرة نفسها للتجميعات القائمة على موارد الأحداث.
- **التطبيق متساوي القوى.** إن أمكن حدوث انهيار بين تطبيق إدخال وتسجيل أنك طبّقته، قد تطبّقه إعادة التشغيل مرتين. اجعل الإدخالات متساوية القوى أو تتبّع آخر فهرس مطبَّق بجانب الحالة.
- **الإعادة مقابل التراجع.** المثال سجل إعادة: تصف الإدخالات القيم الجديدة. وتسجّل قواعد البيانات المبنية على تصميم ARIES معلومات التراجع أيضًا حتى يمكن التراجع عن المعاملات غير المثبتة بعد انهيار.
- **اختبر الانهيارات، لا الشيفرة فقط.** اقتل العملية عند نقاط عشوائية في حلقة، وأعد التشغيل، وقارن الحالة المستعادة بالعمليات المُقرّة. واقتطع ملف السجل عند إزاحات بايتات عشوائية لتمرين معالجة الذيل الممزق.

## استخدامات معروفة

- يكتب PostgreSQL كل تغيير إلى WAL لديه قبل تعديل صفحات البيانات، ويبث الـWAL نفسه إلى النسخ المتماثلة.
- يقدّم SQLite نمط يومية WAL تُلحق فيه التغييرات بملف منفصل وتُدمج في قاعدة البيانات لاحقًا عبر نقاط التفتيش.
- يستخدم محرك التخزين InnoDB في MySQL سجل إعادة للاستعادة من الانهيار.
- يُلحق Apache Cassandra كل كتابة بسجل تثبيت قبل تحديث الـmemtable في الذاكرة.
- يحفظ etcd إدخالات سجل Raft في سجل كتابة مسبقة قبل تطبيقها على مخزن المفاتيح والقيم لديه.
- يأخذ Apache Kafka الفكرة إلى أبعد مدى: سجل القسم لديه هو السجل الدائم والبيانات التي يقرؤها المستهلكون معًا.
- تسجّل أنظمة الملفات ذات اليوميات مثل ext4 وNTFS تغييرات البيانات الوصفية في يومية قبل تطبيقها.

## أنماط ذات صلة

- [السجل المقطّع](../السجل-المقطّع/): يقسم الـWAL إلى ملفات حتى يمكن حذف الأجزاء القديمة برخص.
- [علامة الحد الأدنى](../علامة-الحد-الأدنى/): تعلّم النقطة التي لم تعد إدخالات الـWAL تحتها مطلوبة.
- [علامة الحد الأعلى](../علامة-الحد-الأعلى/): تعلّم النقطة التي تكون إدخالات الـWAL المنسوخة حتى عندها مثبتة.
- [السجل المنسوخ](../السجل-المنسوخ/): WAL منسوخ إلى مجموعة عقد ومُبقى متسقًا بالإجماع.
- [القائد والأتباع](../القائد-والأتباع/): WAL القائد هو التدفق الذي ينسخه التابعون.
- [مصادر الأحداث](../مصادر-الأحداث/): القريب على مستوى التطبيق، حيث سجل أحداث النطاق مصدر الحقيقة الدائم.
- [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/): يقرأ WAL قاعدة بيانات لنشر التغييرات إلى أنظمة أخرى.
- [اللقطة](../اللقطة/): نقطة التفتيش التي تتيح للاستعادة تخطي أغلب السجل.

## المراجع وقراءات إضافية

- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. فصل «Write-Ahead Log». <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi، «Write-Ahead Log»، martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/write-ahead-log.html>
- C. Mohan وDon Haderle وBruce Lindsay وHamid Pirahesh وPeter Schwarz، «ARIES: A Transaction Recovery Method Supporting Fine-Granularity Locking and Partial Rollbacks Using Write-Ahead Logging»، *ACM Transactions on Database Systems* 17(1)، 1992. <https://doi.org/10.1145/128765.128770>
- Jim Gray وAndreas Reuter، *Transaction Processing: Concepts and Techniques*، Morgan Kaufmann، 1993.
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017، الفصلان 3 و5. <https://dataintensive.net/>
- Jay Kreps، «The Log: What every software engineer should know about real-time data's unifying abstraction»، مدونة LinkedIn Engineering، 2013.
- توثيق PostgreSQL، «Write-Ahead Logging (WAL)». <https://www.postgresql.org/docs/current/wal-intro.html>
- توثيق SQLite، «Write-Ahead Logging». <https://www.sqlite.org/wal.html>
- ويكيبيديا، «Write-ahead logging». <https://en.wikipedia.org/wiki/Write-ahead_logging>
