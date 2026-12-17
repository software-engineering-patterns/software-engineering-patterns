---
title: مستودع بحيرة البيانات
slug: مستودع-بحيرة-البيانات
category: data
kind: pattern
summary: ضع طبقة جداول معاملاتية وميزات المستودع (المخططات، وإيداعات ACID، والفهرسة، والحوكمة) مباشرة على ملفات مفتوحة في تخزين كائنات رخيص، حتى تخدم نسخة واحدة من البيانات ذكاء الأعمال وتعلم الآلة كليهما.
aliases:
  - مستودع بحيرة البيانات
  - مستودع البحيرة
  - Data Lakehouse
  - Lakehouse
tags:
  - analytics
  - object-storage
  - table-formats
  - data-engineering
related:
  - بحيرة-البيانات
  - معمارية-الميداليات
  - المخطط-النجمي
  - معمارية-لامدا
  - معمارية-كابا
  - التقاط-تغيّر-البيانات
  - سجل-الكتابة-المسبقة
  - شبكة-البيانات
---
# مستودع بحيرة البيانات

## ملخص

يخزّن مستودع بحيرة البيانات البيانات ملفاتٍ عمودية مفتوحة في تخزين كائنات منخفض الكلفة، مثل [بحيرة البيانات](../بحيرة-البيانات/)، ويضيف طبقة بيانات وصفية تحوّل مجموعات الملفات إلى جداول حقيقية بمعاملات [ACID](https://en.wikipedia.org/wiki/ACID)، ومخططات مفروضة، وإصدارات، وإحصاءات لاستعلامات سريعة. وتقرأ لوحات ذكاء الأعمال، ومحللو SQL، ومهام التدفق، وكود تعلم الآلة كلها الجداول نفسها وتكتبها، ما يزيل نسخة المستودع المنفصلة التي تصونها المعماريات ثنائية الطبقة.

## أسماء أخرى

مستودع البحيرة (Lakehouse). نشرت Databricks المصطلح في 2020 وصيغ رسميًا في ورقة CIDR 2021 لـArmbrust وGhodsi وXin وZaharia.

## الغرض

الحصول على موثوقية مستودع البيانات، وأدائه، وحوكمته دون التخلي عن التخزين الرخيص المفتوح القابل للتوسع لبحيرة البيانات، حتى تحفظ المؤسسة نسخة مرجعية واحدة من بياناتها التحليلية بصيغة مفتوحة.

## المشكلة

تشغّل شركة وسائط تدفقية الإعداد الشائع ثنائي الطبقة. تنزل الأحداث الخام ومستخرجات قواعد البيانات في بحيرة على تخزين الكائنات بصيغة Parquet. وكل ليلة، تنسخ مهمة [الاستخراج والتحويل والتحميل](../الاستخراج-والتحويل-والتحميل/) مجموعة فرعية منسقة إلى مستودع سحابي للوحات. ويدرّب فريق علم البيانات نماذج التوصية مباشرة على ملفات البحيرة.

تظهر الشقوق بسرعة. تخفق مهمة Spark تعيد كتابة قسم في منتصفها، ولست ساعات يرى القراء خليطًا من الملفات القديمة والجديدة. وتُلحق مهمتان بالجدول نفسه بالتزامن وتكتب إحداهما بصمت فوق مخرجات الأخرى. ويتطلب طلب خصوصية حذف صفوف مستخدم، ما يعني إعادة كتابة مئات الملفات يدويًا. ونسخة المستودع متأخرة يومًا، فتختلف اللوحات والنماذج حول أرقام مشاهدة الليلة الماضية. وتدفع الشركة لتخزين البيانات نفسها وحوكمتها مرتين، بمجموعتي قواعد وصول تتباعدان.

البحيرة رخيصة ومفتوحة لكن غير موثوقة؛ والمستودع موثوق لكن مكلف، ومغلق، ومتأخر دائمًا. لم يختر أحد صيانة نظامين؛ حدث ذلك فحسب.

## السياق والقوى المؤثرة

- **الموثوقية على تخزين الكائنات.** توفر مخازن الكائنات كتابات متينة لكائنات مفردة، لكن لا معاملات متعددة الكائنات، فالجدول المكوّن من ملفات كثيرة ليس له تحديث ذري.
- **نسخة واحدة مقابل نسخ متخصصة.** كل نسخة إضافية تكلّف تخزينًا، وخطوط معالجة، وتقادمًا، وجهد حوكمة.
- **الصيغ المفتوحة.** تريد الفرق الاستعلام عن البيانات نفسها من Spark، ومحركات SQL، وPython، والأدوات المستقبلية دون حبس لدى مورد.
- **أداء ذكاء الأعمال.** تحتاج اللوحات سرعة شبيهة بالمستودع، ما يحتاج إحصاءات، وتقليم ملفات، وتخزينًا مؤقتًا، وملفات منظمة جيدًا.
- **التعديلات.** يجب أن تكون عمليات الإدراج أو التحديث من [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/)، والتصحيحات المتأخرة، وحذوفات الخصوصية عمليات من الدرجة الأولى.
- **التدفق والدفعات معًا.** ينبغي أن يقبل الجدول نفسه إلحاقات التدفق ويخدم استعلامات الدفعات.

## الحل

أبقِ البيانات في ملفات عمودية مفتوحة ([Apache Parquet](https://en.wikipedia.org/wiki/Apache_Parquet) عمليًا) على تخزين الكائنات، وعرّف كل جدول بسجل معاملات أو شجرة بيانات وصفية مخزنة بجوار الملفات. يسجّل السجل أي الملفات تكوّن كل إصدار من الجدول. ويكتب الإيداع ملفات البيانات الجديدة أولًا، ثم يضيف ذريًا مُدخل سجل جديدًا يشير إليها. ويختار القراء إصدارًا من السجل ولا يقرؤون إلا الملفات التي يسردها، فلا يرون أبدًا كتابة نصف منتهية. وهذا [التحكم في التزامن متعدد الإصدارات](https://en.wikipedia.org/wiki/Multiversion_concurrency_control) مبنيًا على الملفات.

وفوق تلك الطبقة يضيف مستودع البحيرة قدرات المستودع: فرض المخطط وتطوره، والسفر عبر الزمن إلى إصدارات سابقة، وإحصاءات لكل ملف لتخطي البيانات، والدمج والتجميع، والتحكم الدقيق في الوصول عبر فهرس، ومحركات محسّنة لـSQL على هذه الجداول.

المشاركون:

- **تخزين الكائنات**: تخزين رخيص متين لملفات البيانات والسجلات.
- **صيغة الجداول المفتوحة**: [Delta Lake](https://en.wikipedia.org/wiki/Delta_Lake) أو [Apache Iceberg](https://en.wikipedia.org/wiki/Apache_Iceberg) أو Apache Hudi؛ تعرّف بروتوكول السجل، واللقطة، والإيداع.
- **الفهرس**: يسمّي الجداول، ويعيّنها إلى بياناتها الوصفية الحالية، ويفرض الأذونات (Unity Catalog، وAWS Glue، وApache Polaris، وHive Metastore).
- **المحركات**: Spark وTrino وFlink، ومحركات المستودعات، ومكتبات Python التي تقرأ وتكتب عبر صيغة الجداول.
- **خدمات الجداول**: الدمج في الخلفية، وتنظيف الملفات غير المشار إليها، وجمع الإحصاءات.

## البنية

```mermaid
flowchart TB
    subgraph Engines
        BI[SQL and BI engine]
        SP[Spark batch jobs]
        ST[Streaming writer]
        ML[ML and Python]
    end
    CAT[[Catalog and access control]]
    subgraph Storage["Object storage"]
        LOG[(Transaction log: versions 0..n)]
        F1[(Parquet data files)]
    end
    BI --> CAT
    SP --> CAT
    ST --> CAT
    ML --> CAT
    CAT --> LOG
    LOG -->|lists files per version| F1
    TS[Table services: compaction, vacuum] --> LOG
```

يحل كل محرك اسم جدول عبر الفهرس، ويقرأ أحدث إصدار (أو إصدارًا مطلوبًا) من السجل، ثم لا يقرأ إلا ملفات البيانات التي يسردها ذلك الإصدار. ويضيف الكتّاب الملفات ثم يتسابقون لإنشاء مُدخل السجل التالي؛ يفوز واحد بالضبط بكل رقم إصدار، ويعيد الخاسر المحاولة مقابل الحالة الجديدة. وتعيد خدمات الجداول كتابة الملفات الصغيرة في ملفات كبيرة عبر إيداعات عادية، فلا يُزعج القراء أبدًا.

## مثال

صيغ الجداول الحقيقية كبيرة، لكن نواتها صغيرة بما يكفي لعرضها. تنفذ TypeScript أدناه جدولًا معاملاتيًا مصغرًا على مخزن كائنات: سجل للإلحاق فقط من ملفات إيداع JSON حيث يُنشأ كل إصدار بـ«ضع إن لم يوجد» مشروطة، وإعادات محاولة متفائلة عند التعارض، وقراءات لقطات، وسفر عبر الزمن. وتوفر معظم مخازن الكائنات، بما فيها Amazon S3 وAzure Blob Storage وGoogle Cloud Storage، الآن هذا النوع من الكتابة المشروطة.

```typescript
import { randomUUID } from "node:crypto";

interface ObjectStore {
  /** Resolves false if the key already exists; the write is atomic. */
  putIfAbsent(key: string, body: string): Promise<boolean>;
  put(key: string, body: string): Promise<void>;
  get(key: string): Promise<string | undefined>;
  list(prefix: string): Promise<string[]>;
}

type Action =
  | { kind: "add"; path: string; rows: number; minDate: string; maxDate: string }
  | { kind: "remove"; path: string };

interface Commit {
  version: number;
  timestamp: string;
  operation: "append" | "overwrite" | "delete";
  actions: Action[];
}

interface Snapshot {
  version: number;
  files: Map<string, Extract<Action, { kind: "add" }>>;
}

class ConcurrentCommitError extends Error {}

class LakehouseTable {
  constructor(private readonly store: ObjectStore, private readonly root: string) {}

  private logKey(version: number): string {
    return `${this.root}/_log/${String(version).padStart(20, "0")}.json`;
  }

  async snapshot(asOfVersion?: number): Promise<Snapshot> {
    const keys = (await this.store.list(`${this.root}/_log/`)).sort();
    const files: Snapshot["files"] = new Map();
    let version = -1;
    for (const key of keys) {
      const body = await this.store.get(key);
      if (!body) continue;
      const commit = JSON.parse(body) as Commit;
      if (asOfVersion !== undefined && commit.version > asOfVersion) break;
      for (const a of commit.actions) {
        if (a.kind === "add") files.set(a.path, a);
        else files.delete(a.path);
      }
      version = commit.version;
    }
    return { version, files };
  }

  /** Data files are written first; the commit makes them visible atomically. */
  async commit(
    operation: Commit["operation"],
    build: (current: Snapshot) => Action[],
    maxAttempts = 5,
  ): Promise<number> {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const current = await this.snapshot();
      const next: Commit = {
        version: current.version + 1,
        timestamp: new Date().toISOString(),
        operation,
        actions: build(current),
      };
      if (await this.store.putIfAbsent(this.logKey(next.version), JSON.stringify(next))) {
        return next.version;
      }
      // Another writer took this version. Rebuild actions against the new snapshot.
    }
    throw new ConcurrentCommitError(`gave up after ${maxAttempts} attempts on ${this.root}`);
  }

  async writeDataFile(rowsAsParquet: string): Promise<string> {
    const path = `${this.root}/data/${randomUUID()}.parquet`;
    await this.store.put(path, rowsAsParquet);
    return path;
  }
}

// Usage: append a day of viewing events, then read with data skipping and time travel.
async function nightlyAppend(store: ObjectStore, encodedParquet: string) {
  const table = new LakehouseTable(store, "s3://media-lake/tables/viewing_events");
  const path = await table.writeDataFile(encodedParquet);

  const version = await table.commit("append", () => [
    { kind: "add", path, rows: 1_250_000, minDate: "2026-12-10", maxDate: "2026-12-10" },
  ]);

  const latest = await table.snapshot();
  const filesForDay = [...latest.files.values()].filter(
    (f) => f.minDate <= "2026-12-10" && f.maxDate >= "2026-12-10",
  );
  console.log(`v${version}: ${filesForDay.length} files to scan for 2026-12-10`);

  const yesterday = await table.snapshot(version - 1); // time travel
  console.log(`previous version had ${yesterday.files.size} files`);
}
```

تنتج أربع خصائص لمستودع البحيرة عن هذا التصميم الصغير. الكتابات ذرية لأن الإصدار لا يوجد إلا حين يوجد مُدخل سجله. ويُسلسل الكتّاب المتزامنون بالكتابة المشروطة، ويعيد الخاسر البناء مقابل حالة طازجة. ويحصل القراء على لقطات متسقة ويستطيعون السفر عبر الزمن بالتوقف مبكرًا في السجل. وتتيح إحصاءات الحد الأدنى والأقصى لكل ملف لاستعلام تخطي الملفات دون فتحها. وتضيف صيغ الإنتاج نقاط تفتيش حتى لا يحتاج القراء إعادة تشغيل السجل كله، وكشف تعارضات يتيح لكاتبين غير متداخلين أن ينجحا كلاهما، وبيانات المخطط الوصفية، والكثير غيرها.

## متى تستخدمه

- حين تشغّل، أو توشك أن تبني، بحيرة بيانات ومستودعًا معًا، ويؤلم النسخ، والتقادم، والحوكمة المزدوجة بينهما.
- حين يحتاج ذكاء الأعمال، وتحليلات SQL، والتدفق، وتعلم الآلة البيانات نفسها، وتريد نسخة واحدة بصيغة مفتوحة تستطيع محركات كثيرة قراءتها.
- حين تحتاج تحديثات، ودمجًا، وحذوفات على جداول تحليلية كبيرة، مثلًا تطبيق تدفقات CDC أو تلبية طلبات حذف الخصوصية.
- حين تهم قابلية إعادة الإنتاج: تريد إعادة تشغيل تقرير أو إعادة تدريب نموذج مقابل إصدار الجدول نفسه المستخدم من قبل.
- حين تريد تجنب حبس بياناتك التحليلية في تخزين مملوك لمورد واحد.

## متى لا تستخدمه

- حين تناسب بياناتك مستودعًا مُدارًا براحة ويكتب الفريق في الغالب SQL للوحات. فالمستودع وحده أبسط، وكثير من المستودعات تقرأ الآن صيغ الجداول المفتوحة على أي حال.
- حين تحتاج تحديثات معاملاتية عالية المعدل على مستوى الصفوف بكمون بالمللي ثانية. فذلك عبء عمل قاعدة بيانات تشغيلية؛ وإيداعات مستودع البحيرة خشنة وتقاس بالثواني.
- حين لا تملك قدرة على تشغيل صيانة الجداول (الدمج، والتنظيف، والإحصاءات). فدونها، تجعل الملفات الصغيرة واللقطات القديمة الأداء والكلفة يتدهوران باطراد.
- حين تكون أعباء عملك غير منظمة كليًا تقريبًا (صور، وصوت) بلا استعلام جدولي؛ فـ[بحيرة البيانات](../بحيرة-البيانات/) عادية بفهرسة جيدة تكفي.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| نسخة واحدة من البيانات لذكاء الأعمال، وSQL، والتدفق، وتعلم الآلة | يتطلب انضباطًا في صيانة الجداول ليبقى سريعًا |
| إيداعات ACID، ولقطات، وسفر عبر الزمن على تخزين رخيص | إنتاجية الإيداع محدودة؛ وتتعارض كتابات متزامنة صغيرة كثيرة |
| صيغ مفتوحة تقرؤها محركات كثيرة | لا تزال منظومات الصيغ والفهارس تتقارب؛ ويحتاج التشغيل البيني اختبارًا |
| تحديثات، ودمج، وحذوفات على جداول كبيرة | الحذوفات منطقية حتى تُنظف الملفات القديمة، وهذا مهم لمواعيد الخصوصية النهائية |
| يتوسع التخزين والحوسبة باستقلال | قد يتأخر أداء ذكاء الأعمال عن مستودع مضبوط للاستعلامات الصغيرة عالية التزامن |

التوتر المحوري بين التوحيد والتخصص. يراهن مستودع البحيرة على أن طبقة تخزين مفتوحة واحدة، صارت معاملاتية، تستطيع خدمة كل عبء عمل تحليلي تقريبًا جيدًا بما يكفي لئلا تستحق نسخة ثانية متخصصة كلفتها. وذلك الرهان يؤتي ثماره عادةً لأعباء العمل الكبيرة المختلطة. ويؤتيها أقل حين يهيمن عبء عمل واحد ويخدمه نظام متخصص أفضل بكثير، وهناك قد يكون الجواب الصادق مستودع بحيرة زائد مخزن تقديم صغير.

## ملاحظات التنفيذ

- **نظّم الجداول في طبقات.** تعتمد معظم مستودعات البحيرات [معمارية الميداليات](../معمارية-الميداليات/): جداول برونزية خام، وجداول فضية منظفة، وجداول ذهبية جاهزة للعمل، كثيرًا ما تُنمذج [المخطط النجمي](../المخطط-النجمي/).
- **حارب الملفات الصغيرة.** ينشئ التدفق والإلحاقات المتكررة ملفات صغيرة كثيرة. جدول الدمج، واستخدم التجميع أو ترتيب Z على أعمدة الترشيح الشائعة.
- **نظّف بعناية.** إزالة الملفات التي لم تعد تشير إليها الإصدارات الحديثة تستعيد المساحة وتنهي الحذوفات، وتنهي أيضًا السفر عبر الزمن إلى تلك الإصدارات. اضبط الاحتفاظ ليغطي أطول استعلاماتك تشغيلًا واحتياجات التدقيق.
- **اختر التقسيم بتحفظ.** يُنشئ الإفراط في التقسيم حسب أعمدة عالية الكاردينالية ملفات صغيرة جدًا. فضّل أقسامًا خشنة زائد إحصاءات الملفات أو ميزات التجميع الخاصة بالصيغة.
- **اختر فهرسًا واحدًا.** ينتمي التحكم في الوصول، والنسب، والاكتشاف إلى فهرس واحد يستخدمه كل محرك؛ وإلا تعيد بناء فجوة الحوكمة التي كنت تحاول سدها.
- **اختبر الكتّاب المتزامنين.** حاكِ مهمتين تودعان في الجدول نفسه وتأكد أن صيغتك وإعداداتك تنتج إعادات محاولة، لا تحديثات ضائعة.

## استخدامات معروفة

- Delta Lake، التي أنشأتها Databricks وهي الآن مشروع في Linux Foundation، صيغة الجداول تحت منصة Databricks.
- يدعم Apache Iceberg، الذي طُوّر أصلًا في Netflix، كلٌّ من Snowflake وAWS (Athena وEMR وS3 Tables) وGoogle BigQuery وTrino وSpark وFlink.
- يركز Apache Hudi، الذي طُوّر أصلًا في Uber، على عمليات الإدراج أو التحديث التزايدية وتدفقات التغيير على جداول البحيرة.
- تخزّن Microsoft Fabric جداول OneLake بصيغة Delta Lake.

## أنماط ذات صلة

- [بحيرة البيانات](../بحيرة-البيانات/): السلف؛ مستودع البحيرة بحيرة أضيفت إليها طبقة جداول معاملاتية وميزات المستودع.
- [معمارية الميداليات](../معمارية-الميداليات/): الطريقة المعتادة لترتيب الجداول في طبقات داخل مستودع بحيرة.
- [المخطط النجمي](../المخطط-النجمي/): النموذج الشائع لجداول الطبقة الذهبية التي تخدم ذكاء الأعمال.
- [معمارية لامدا](../معمارية-لامدا/) و[معمارية كابا](../معمارية-كابا/): تصاميم تدفق يبسّطها مستودع البحيرة، لأن جدولًا واحدًا يستطيع قبول كتابات التدفق وخدمة قراءات الدفعات.
- [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/): يغذي التغييرات التشغيلية في جداول مستودع البحيرة عبر الدمج.
- [سجل الكتابة المسبقة](../سجل-الكتابة-المسبقة/): الفكرة نفسها على مستوى قاعدة البيانات؛ سجل معاملات صيغة الجداول سجل لتغييرات الملفات المقصودة.
- [شبكة البيانات](../شبكة-البيانات/): نموذج تنظيمي كثيرًا ما يستخدم منصة مستودع بحيرة مشتركة لمنتجات بيانات النطاقات.

## المراجع وقراءات إضافية

- Michael Armbrust وAli Ghodsi وReynold Xin وMatei Zaharia، «Lakehouse: A New Generation of Open Platforms that Unify Data Warehousing and Advanced Analytics»، Conference on Innovative Data Systems Research (CIDR)، 2021. <https://www.cidrdb.org/cidr2021/papers/cidr2021_paper17.pdf>
- Michael Armbrust وآخرون، «Delta Lake: High-Performance ACID Table Storage over Cloud Object Stores»، *Proceedings of the VLDB Endowment*، المجلد 13، العدد 12، 2020. <https://www.vldb.org/pvldb/vol13/p3411-armbrust.pdf>
- Databricks، «What is a data lakehouse?»، المسرد. <https://www.databricks.com/glossary/data-lakehouse>
- Microsoft، «What is a data lakehouse?»، توثيق Azure Databricks. <https://learn.microsoft.com/en-us/azure/databricks/lakehouse/>
- توثيق Apache Iceberg. <https://iceberg.apache.org/>
- توثيق Delta Lake. <https://delta.io/>
- توثيق Apache Hudi. <https://hudi.apache.org/>
- Joe Reis وMatt Housley، *Fundamentals of Data Engineering*، O'Reilly، 2022.
- ويكيبيديا، «Data lakehouse». <https://en.wikipedia.org/wiki/Data_lakehouse>
