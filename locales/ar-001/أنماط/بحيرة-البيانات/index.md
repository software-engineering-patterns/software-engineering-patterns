---
title: بحيرة البيانات
slug: بحيرة-البيانات
category: data
kind: pattern
summary: أنزل البيانات الخام من مصادر كثيرة في تخزين رخيص قابل للتوسع بصيغتها الأصلية، ولا تطبق البنية إلا حين يقرؤها أحد.
aliases:
  - بحيرة البيانات
  - مخزن المخطط عند القراءة
  - بحيرة بيانات المؤسسة
  - Data Lake
  - Schema-on-read store
  - Enterprise data lake
tags:
  - analytics
  - big-data
  - object-storage
  - data-engineering
related:
  - مستودع-بحيرة-البيانات
  - معمارية-الميداليات
  - الاستخراج-والتحميل-والتحويل
  - الاستخراج-والتحويل-والتحميل
  - المخطط-النجمي
  - شبكة-البيانات
  - معمارية-لامدا
  - التقاط-تغيّر-البيانات
---
# بحيرة البيانات

## ملخص

بحيرة البيانات مستودع مركزي يخزّن البيانات الخام من مصادر كثيرة، منظمة أو غير منظمة، بصيغتها الأصلية على تخزين رخيص قابل للتوسع مثل نظام ملفات موزع أو [تخزين الكائنات](https://en.wikipedia.org/wiki/Object_storage). تُكتب البيانات أولًا وتُفسّر لاحقًا: يطبق كل مستهلك مخططه الخاص حين يقرأ («المخطط عند القراءة»). وتقايض البحيرة النمذجة المسبقة لمستودع البيانات بالمرونة وكلفة استيعاب منخفضة، وتحتاج فهرسة وحوكمة مقصودتين لتبقى مفيدة.

## أسماء أخرى

مخزن المخطط عند القراءة (Schema-on-read store)؛ وبحيرة بيانات المؤسسة (Enterprise data lake). والبحيرة التي فقدت فهرسها وملكيتها كثيرًا ما تُسمى [مستنقع بيانات](https://en.wikipedia.org/wiki/Data_swamp).

## الغرض

التقاط كل البيانات المفيدة المحتملة برخص واكتمال، دون أن تقرر أولًا كل سؤال ستجيب عنه، حتى يستطيع المحللون، وعلماء البيانات، وخطوط المعالجة اللاحقة استكشافها، وإعادة معالجتها، ونمذجتها لاحقًا.

## المشكلة

تشغّل شركة نقل تشاركي [مستودع بيانات](https://en.wikipedia.org/wiki/Data_warehouse) كلاسيكيًا. تمر كل مجموعة بيانات جديدة عبر طلب: يصمم مهندس الجداول، ويكتب مهمة [الاستخراج والتحويل والتحميل](../الاستخراج-والتحويل-والتحميل/)، ويُسقط كل ما لا مكان له في المخطط الهدف. ونبضات GPS من تطبيق السائق (مليارات يوميًا)، وJSON تدفق النقرات الخام، ونصوص محادثات الدعم، وملفات CSV اليومية من مزود الدفع، كلها إما مرفوضة بوصفها «ليست بيانات تقارير» أو محشورة في أعمدة تفقد التفاصيل.

ثم يريد فريق علم البيانات تدريب نموذج تسعير على مسارات GPS ثانيةً بثانية من العام الماضي. جُمّعت المسارات إلى صف واحد لكل رحلة قبل التحميل، وحُذفت النبضات الخام. لا يمكن الإجابة عن السؤال، ولا يعيد أي قدر من SQL التفاصيل.

والمستودع أيضًا مكلف جدًا لحمل ذلك الحجم. فتخزينه وحوسبته مقترنان ومسعّران للاستعلامات التفاعلية على البيانات المنمذجة، لا لحفظ بيتابايتات من الملفات شبه المنظمة التي قد تُقرأ مرة كل ربع سنة.

## السياق والقوى المؤثرة

- **أسئلة مستقبلية مجهولة.** كثيرًا ما تُكتشف التحليلات المفيدة بعد جمع البيانات. وإسقاط التفاصيل وقت التحميل يغلق الأبواب نهائيًا.
- **التنوع.** لا تناسب أحداث JSON، وصادرات CSV، والصور، والسجلات، وتدفقات تغييرات قواعد البيانات مخططًا علائقيًا واحدًا.
- **الحجم والكلفة.** حفظ سنوات من التاريخ الخام في مستودع مكلف؛ وتخزين الكائنات أرخص بمرتبة عشرية لكل تيرابايت.
- **سرعة الاستيعاب.** تريد الفرق البدء في جمع مصدر جديد اليوم، لا بعد مشروع نمذجة.
- **قابلية العثور والثقة.** تصبح الملفات الخام بلا فهرس، أو مالك، أو توثيق غير قابلة للاستخدام وغير آمنة بسرعة.
- **الأمن والخصوصية.** تركّز نسخة مركزية من كل شيء البيانات الحساسة ويجب حوكمتها وفقًا لذلك.

## الحل

افصل تخزين البيانات عن نمذجتها. استوعب كل مصدر كما هو في تخزين متين رخيص، منظم حسب المصدر وزمن الوصول، وسجّل ما أُنزل في فهرس. ودع كل مستهلك يقرأ الملفات الخام بالمخطط الذي يحتاجه، باستخدام محركات تستطيع الاستعلام عن الملفات مباشرة. وابنِ مجموعات بيانات منسقة منمذجة (بما فيها جداول المستودع) لاحقًا للبحيرة، حتى يمكن دائمًا إعادة بنائها من النسخة الخام.

المشاركون:

- **طبقة التخزين**: تخزين كائنات (Amazon S3، وAzure Data Lake Storage، وGoogle Cloud Storage) أو نظام ملفات موزع مثل HDFS من [Apache Hadoop](https://en.wikipedia.org/wiki/Apache_Hadoop). رخيصة، ومتينة، وغير محدودة فعليًا، ومنفصلة عن الحوسبة.
- **الاستيعاب**: إسقاطات ملفات دفعية، ومصارف تدفق، وتغذيات [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/) تنزل البيانات دون تعديل، عادةً بعقلية [الاستخراج والتحميل والتحويل](../الاستخراج-والتحميل-والتحويل/).
- **المناطق**: مساحات منفصلة للبيانات الخام (إنزال غير قابل للتغيير)، والمنظفة أو الموحّدة، والمنسقة. تختلف التسميات؛ و[معمارية الميداليات](../معمارية-الميداليات/) اصطلاح شائع.
- **الفهرس والبيانات الوصفية**: سجل لمجموعات البيانات، والمخططات، والمالكين، والأقسام، والنسب (Hive Metastore، وAWS Glue Data Catalog، وUnity Catalog). ودونه، البحيرة كومة ملفات.
- **محركات المعالجة والاستعلام**: [Apache Spark](https://en.wikipedia.org/wiki/Apache_Spark) وTrino وPresto وHive، وخدمات استعلام بلا خوادم تقرأ الملفات في مكانها.
- **الحوكمة**: التحكم في الوصول، والتشفير، وقواعد الاحتفاظ، وتصنيف البيانات.

## البنية

```mermaid
flowchart LR
    subgraph Sources
        A[App events]
        B[Database CDC]
        C[Partner CSV files]
        D[Logs and images]
    end
    subgraph Lake["Object storage"]
        R[(raw zone)]
        S[(standardized zone)]
        K[(curated zone)]
    end
    CAT[[Catalog and lineage]]
    A --> R
    B --> R
    C --> R
    D --> R
    R --> S --> K
    R -.registers.-> CAT
    S -.registers.-> CAT
    K -.registers.-> CAT
    K --> WH[Warehouse and BI]
    S --> DS[Data science notebooks]
    R --> RE[Reprocessing jobs]
```

يدخل كل شيء عبر المنطقة الخام دون مساس ولا يُحرّر هناك أبدًا. تقرأ المهام البيانات الخام، وتصلح الأنواع والصيغ، وتكتب المنطقة الموحّدة، عادةً بصيغة عمودية مثل [Apache Parquet](https://en.wikipedia.org/wiki/Apache_Parquet). وتخدم مجموعات البيانات المنسقة استخدامات محددة. وتُسجّل كل كتابة في الفهرس. ولأن المنطقة الخام محفوظة، يمكن إعادة بناء أي مجموعة بيانات لاحقة حين يتغير المنطق.

## مثال

تُظهر TypeScript أدناه جانب التطبيق من بحيرة: مُنزِلًا يكتب دفعات أحداث خام إلى تخزين الكائنات تحت مسار متوقع مقسّم ويسجّلها في فهرس، ومستهلكًا بالمخطط عند القراءة يطبق قواعد تحليله الخاصة حين يقرأ. وتقف واجهتا `ObjectStore` و`Catalog` مكان عميل متوافق مع S3 ومخزن بيانات وصفية.

```typescript
import { createHash, randomUUID } from "node:crypto";

interface ObjectStore {
  put(key: string, body: Uint8Array, metadata: Record<string, string>): Promise<void>;
  get(key: string): Promise<Uint8Array>;
  list(prefix: string): Promise<string[]>;
}

interface DatasetRegistration {
  dataset: string;
  zone: "raw" | "standardized" | "curated";
  path: string;
  format: "jsonl" | "csv" | "parquet";
  owner: string;
  containsPersonalData: boolean;
  sourceSystem: string;
  recordCount: number;
  checksum: string;
  ingestedAt: string;
}

interface Catalog {
  register(entry: DatasetRegistration): Promise<void>;
}

class RawLander {
  private readonly encoder = new TextEncoder();

  constructor(
    private readonly store: ObjectStore,
    private readonly catalog: Catalog,
    private readonly owner: string,
  ) {}

  // Writes records exactly as received; no parsing, no dropped fields.
  async land(source: string, dataset: string, records: readonly unknown[], personal: boolean) {
    const now = new Date();
    const day = now.toISOString().slice(0, 10);
    const key = `raw/${source}/${dataset}/ingest_date=${day}/${now.getTime()}-${randomUUID()}.jsonl`;
    const body = this.encoder.encode(records.map((r) => JSON.stringify(r)).join("\n"));
    const checksum = createHash("sha256").update(body).digest("hex");

    await this.store.put(key, body, { source, dataset, checksum });
    await this.catalog.register({
      dataset: `${source}.${dataset}`,
      zone: "raw",
      path: key,
      format: "jsonl",
      owner: this.owner,
      containsPersonalData: personal,
      sourceSystem: source,
      recordCount: records.length,
      checksum,
      ingestedAt: now.toISOString(),
    });
    return key;
  }
}

// One consumer's view of the raw GPS data. Another team may read the same files differently.
interface GpsPing {
  driverId: string;
  at: Date;
  lat: number;
  lon: number;
}

function parsePing(line: string): GpsPing | undefined {
  const raw: unknown = JSON.parse(line);
  if (typeof raw !== "object" || raw === null) return undefined;
  const r = raw as Record<string, unknown>;
  // Old app versions sent "ts" in seconds; newer ones send "timestamp" in ISO format.
  const at =
    typeof r.timestamp === "string" ? new Date(r.timestamp)
    : typeof r.ts === "number" ? new Date(r.ts * 1000)
    : undefined;
  const lat = Number(r.lat);
  const lon = Number(r.lon ?? r.lng);
  if (!at || typeof r.driver_id !== "string" || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return undefined;
  }
  return { driverId: r.driver_id, at, lat, lon };
}

async function readPings(store: ObjectStore, day: string): Promise<GpsPing[]> {
  const decoder = new TextDecoder();
  const keys = await store.list(`raw/driver-app/gps/ingest_date=${day}/`);
  const pings: GpsPing[] = [];
  for (const key of keys) {
    const text = decoder.decode(await store.get(key));
    for (const line of text.split("\n")) {
      if (!line) continue;
      const ping = parsePing(line);
      if (ping) pings.push(ping);
    }
  }
  return pings;
}

// Usage
async function demo(store: ObjectStore, catalog: Catalog, incoming: unknown[]) {
  const lander = new RawLander(store, catalog, "mobility-data-team");
  await lander.land("driver-app", "gps", incoming, true);

  const pings = await readPings(store, new Date().toISOString().slice(0, 10));
  console.log(`parsed ${pings.length} pings`);
}
```

لا يتخذ المُنزِل أي قرارات بشأن المعنى، وهذا هو المقصود: يحمل الملف الخام ما أرسله التطبيق أيًا كان، بما فيه حقول لا يستخدمها أحد بعد. ويحمل المستهلك المخطط، بما فيه معرفة صيغتي حمولة تاريخيتين. وتلك المرونة هي الخطر أيضًا: إن كتب خمسة فرق كلٌّ منها `parsePing` خاصًا به، فسيختلفون. ارفع التحليل المشترك إلى مجموعة بيانات في المنطقة الموحّدة بمجرد أن يحتاجه أكثر من مستهلك.

## متى تستخدمه

- حين تحتاج حفظ بيانات عالية الحجم، أو شبه منظمة، أو غير منظمة (أحداث، وسجلات، وقراءات حساسات، ومستندات، وصور) بكلفة منخفضة.
- حين تكون الاستخدامات المستقبلية للبيانات مجهولة، وحفظ التفاصيل الخام يحفظ خيار الإجابة عن أسئلة جديدة.
- حين تحتاج فرق علم البيانات وتعلم الآلة بيانات خامًا دقيقة كان مستودع منمذج سيجمّعها ويضيعها.
- حين تريد نسخة خامًا قابلة لإعادة التشغيل حتى يمكن إعادة بناء النماذج اللاحقة، بما فيها جداول المستودع، حين يتغير المنطق.
- حين يجب ضم مصادر كثيرة بسرعة، ويمكن أن تتبع النمذجة لاحقًا.

## متى لا تستخدمه

- حين تكون بياناتك علائقية في معظمها، ومتوسطة الحجم، ومستخدمة لتقارير مفهومة جيدًا. فمستودع بـ[المخطط النجمي](../المخطط-النجمي/) يخدم ذلك أفضل وبعمل تشغيلي أقل.
- حين لا تستطيع توفير أفراد للفهرسة، والملكية، والتحكم في الوصول. فالبحيرة غير المحوكمة تصبح مستنقعًا، وخطر امتثال إن حملت بيانات شخصية.
- حين يحتاج المستخدمون تحديثات، وحذوفات معاملاتية، وقراءات متزامنة متسقة على الجداول نفسها. فبحيرة الملفات العادية تفتقر لضمانات [ACID](https://en.wikipedia.org/wiki/ACID)؛ فكّر في [مستودع بحيرة البيانات](../مستودع-بحيرة-البيانات/).
- حين يحتاج المستهلكون عمليات بحث نقطية منخفضة الكمون أو لوحات تفاعلية باستجابة دون الثانية. فالملفات الخام غير مفهرسة لذلك.
- حين يتعارض «خزّن كل شيء تحسبًا» مع التزامات تقليل البيانات بموجب قانون الخصوصية للبيانات المعنية.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تخزين رخيص جدًا للأحجام الكبيرة والاحتفاظ الطويل | دون فهرس ومالكين، تصبح البيانات غير قابلة للعثور وغير موثوقة |
| تقبل أي صيغة؛ وضم مصدر سريع | يجب أن يفهم كل مستهلك الصيغ الخام؛ ويتكرر منطق المخطط |
| يتيح التاريخ الخام إعادة معالجة كاملة | لا معاملات، أو تحديثات، أو حذوفات مدمجة على الملفات العادية |
| يتوسع التخزين والحوسبة باستقلال | يعتمد أداء الاستعلام على تخطيط الملفات، والصيغ، وانضباط التقسيم |
| تخدم علم البيانات وتعلم الآلة مباشرة | تركّز البيانات الحساسة؛ والتحكم في الوصول على مستوى الملفات خشن |

التوتر المحوري بين تأجيل القرارات وجعل البيانات قابلة للاستخدام. المخطط عند القراءة محرِّر وقت الكتابة ومكلف وقت القراءة: كل سؤال يعيد دفع كلفة تفسير البيانات الخام، وكل فريق يستطيع تفسيرها بشكل مختلف. والبحيرات الناجحة تحفظ المنطقة الخام أرشيفًا غير قابل للتغيير وتدفع بسرعة نحو عدد صغير من مجموعات البيانات الموحّدة الموثقة المملوكة التي يقرؤها معظم الناس بدلًا منها.

## ملاحظات التنفيذ

- **اجعل المنطقة الخام للإلحاق فقط.** لا تحرر الملفات المنزلة أبدًا. تنزل التصحيحات ملفاتٍ جديدة؛ وتقرر المهام اللاحقة أي إصدار يفوز.
- **صمّم المسارات للتقليم.** قسّم حسب التاريخ والمصدر (`ingest_date=2026-12-11`) حتى تستطيع المحركات تخطي الملفات غير ذات الصلة. وتجنب ملايين الملفات الصغيرة؛ وادمجها في المناطق اللاحقة.
- **حوّل إلى الصيغ العمودية مبكرًا.** تقلّص Parquet أو ORC في المنطقة الموحّدة كلفة التخزين والمسح بشكل كبير مقارنة بـJSON أو CSV.
- **سجّل كل شيء.** تنشئ الكتابات التي تتجاوز الفهرس بيانات يتيمة. اجعل التسجيل جزءًا من كود الإنزال، كما في المثال، وسجّل [نسب البيانات](https://en.wikipedia.org/wiki/Data_lineage).
- **صنّف البيانات الحساسة عند الإنزال.** وسم البيانات الشخصية عند الوصول، وشفّرها، وخطط كيف ستلبي طلبات الحذف في تخزين غير قابل للتغيير (مثلًا بحفظ الحقول الشخصية في ملفات منفصلة قابلة للحذف أو بالتمزيق التشفيري).
- **اضبط الاحتفاظ لكل منطقة.** قد تُحفظ البيانات الخام لسنوات في طبقة تخزين أرشيفية؛ ويمكن أن تكون المناطق الوسيطة أقصر.

## استخدامات معروفة

- صاغ James Dixon، المدير التقني لـPentaho حينها، مصطلح «بحيرة البيانات» في تدوينة عام 2010 مقارنًا إياها بـ«سوق البيانات»، الذي شبّهه بالمياه المعبأة.
- كانت عناقيد Hadoop مع HDFS وHive الموجة الأولى من بحيرات بيانات المؤسسات؛ وانتقل معظمها منذ ذلك الحين إلى تخزين الكائنات السحابي.
- لبنات البناء السحابية الشائعة هي خدمة Amazon S3 مع خدمتي AWS Lake Formation وGlue، وخدمة Azure Data Lake Storage Gen2، وخدمة Google Cloud Storage مع خدمة BigLake، وكلها تُستخدم اليوم أساسًا للبحيرات.

## أنماط ذات صلة

- [مستودع بحيرة البيانات](../مستودع-بحيرة-البيانات/): يضيف صيغ جداول معاملاتية وميزات المستودع فوق تخزين البحيرة، مصلحًا أضعف نقاط البحيرة.
- [معمارية الميداليات](../معمارية-الميداليات/): اصطلاح تسمية وطبقات للمناطق داخل بحيرة أو مستودع بحيرة.
- [الاستخراج والتحميل والتحويل](../الاستخراج-والتحميل-والتحويل/): أسلوب التحميل الذي تقتضيه البحيرة، حيث تنزل البيانات الخام أولًا وتُحوّل لاحقًا.
- [الاستخراج والتحويل والتحميل](../الاستخراج-والتحويل-والتحميل/): البديل بأسلوب المستودع الذي يشكّل البيانات قبل تخزينها.
- [المخطط النجمي](../المخطط-النجمي/): شكل شائع لمجموعات البيانات المنسقة الجاهزة للاستعلام المبنية من البحيرة.
- [شبكة البيانات](../شبكة-البيانات/): جواب تنظيمي على تحوّل فريق البحيرة المركزي إلى عنق زجاجة، بتوزيع الملكية حسب النطاق.
- [معمارية لامدا](../معمارية-لامدا/): كثيرًا ما تستخدم البحيرة مجموعة بياناتها الرئيسية غير القابلة للتغيير لطبقة الدفعات.
- [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/): طريقة قياسية لتغذية تغييرات قواعد البيانات التشغيلية في المنطقة الخام.

## المراجع وقراءات إضافية

- James Dixon، «Pentaho, Hadoop, and Data Lakes»، 2010. <https://jamesdixon.wordpress.com/2010/10/14/pentaho-hadoop-and-data-lakes/>
- Martin Fowler، «DataLake»، martinfowler.com، 2015. <https://martinfowler.com/bliki/DataLake.html>
- Microsoft، «What is a data lake?»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/data-guide/scenarios/data-lake>
- Amazon Web Services، «What is a data lake?». <https://aws.amazon.com/what-is/data-lake/>
- Joe Reis وMatt Housley، *Fundamentals of Data Engineering*، O'Reilly، 2022.
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017. يناقش الفصل 10 تخزين البيانات الخام في أنظمة الملفات الموزعة وتفسيرها لاحقًا. <https://dataintensive.net/>
- Michael Armbrust وAli Ghodsi وReynold Xin وMatei Zaharia، «Lakehouse: A New Generation of Open Platforms that Unify Data Warehousing and Advanced Analytics»، CIDR 2021. يصف مشكلات الإعدادات ثنائية الطبقة من بحيرة ومستودع. <https://www.cidrdb.org/cidr2021/papers/cidr2021_paper17.pdf>
- ويكيبيديا، «Data lake». <https://en.wikipedia.org/wiki/Data_lake>
