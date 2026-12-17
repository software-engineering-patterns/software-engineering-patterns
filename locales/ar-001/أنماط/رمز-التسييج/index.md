---
title: رمز التسييج
slug: رمز-التسييج
category: distributed-systems
kind: pattern
summary: أصدر رقمًا متزايدًا رتيبًا مع كل منحة قفل أو إيجار، واجعل المورد المحمي يرفض أي طلب يحمل رقمًا أدنى من رقم رآه سابقًا.
aliases:
  - رمز التسييج
  - رقم التسييج
  - مُسلسِل القفل
  - Fencing Token
  - Fencing Number
  - Lock Sequencer
tags:
  - coordination
  - leases
  - split-brain
  - safety
related:
  - القفل-الموزع
  - عقد-الإيجار
  - ساعة-الجيل
  - انتخاب-القائد
  - التحكم-المتفائل-في-التزامن
  - النسخ-المتماثل-الأساسي-والنسخة
  - المستقبِل-متساوي-القوى
---
# رمز التسييج

## ملخص

رمز التسييج رقم توزعه خدمة الأقفال مع كل قفل أو إيجار، يزداد في كل مرة. يرسل الحامل الرمز مع كل كتابة إلى المورد المحمي، ويتذكر المورد أعلى رمز قبله ويرفض أي شيء أقدم. والعملية التي فقدت قفلها دون أن تعلم، لأنها توقفت أو انقطعت بانقسام، تُعزل بذلك «خلف السياج» ولا تستطيع إتلاف البيانات.

## أسماء أخرى

رقم التسييج (Fencing number). ويسمي Chubby من Google المكافئ «مُسلسِلًا» (sequencer). وتستخدم بروتوكولات الإجماع و[ساعة الجيل](../ساعة-الجيل/) لدى Joshi الفكرة نفسها تحت أسماء الحقبة، أو الفترة، أو الجيل.

## الغرض

جعل الاستبعاد المتبادل آمنًا حتى حين يستطيع حاملو الأقفال التوقف، وفقدان إيجارهم، والاستئناف دون ملاحظة، بنقل الفحص الأخير من العميل، الذي لا يستطيع معرفة أنه توقف، إلى المورد، الذي يرى كل كتابة.

## المشكلة

تشغّل شركة مدفوعات مصدّر تسويات: عملية تحمل، مرة كل ساعة، [القفل الموزع](../القفل-الموزع/) وتكتب ملف تسويات الساعة في مخزن مشترك يجمعه منه البنك. تعمل نسختان للتكرار الاحتياطي؛ ويضمن القفل ألا تكتب إلا واحدة.

ذات يوم، تكتسب النسخة A القفل بإيجار 30 ثانية وتبدأ الكتابة. وفي منتصف الطريق، يؤدي وقت تشغيلها توقف [جمع قمامة](https://en.wikipedia.org/wiki/Tracing_garbage_collection) طويلًا، وتُرحَّل آلتها الافتراضية حيًّا، فتتجمد 40 ثانية. ينتهي الإيجار. تكتسب النسخة B القفل، وتكتب ملفًا كاملًا صحيحًا، وتنتهي. ثم تستيقظ A. ومن وجهة نظر A لم يمر وقت؛ فهي لا تزال «تحمل» القفل، فتكتب صفوف تسوياتها نصف المنتهية البائتة الآن فوق ملف B. فيجمع البنك ملفًا تالفًا.

فحصت A القفل قبل الكتابة، وجددت إيجارها في موعده. ولم يساعد شيء من ذلك، لأن التوقف حدث بين الفحص والكتابة. ولا يغلق أي قدر من الفحص في جانب العميل تلك النافذة: لا تستطيع العملية كشف توقفها في لحظة توقفها. وهذه الفجوة التي أبرزها Martin Kleppmann في تحليله للأقفال الموزعة عام 2016.

## السياق والقوى المؤثرة

- **تتوقف العمليات بلا إنذار.** جمع القمامة، وتعليق الآلات الافتراضية، والمبادلة، والإدخال والإخراج المحجوب قد توقف عملية لثوانٍ أو دقائق.
- **تؤخر الشبكات الرسائل.** كتابة أُرسلت قبل انتهاء الإيجار قد تصل بعد انتهائه.
- **يجب أن تنتهي الإيجارات.** بلا انتهاء يحجب حامل منهار الجميع إلى الأبد؛ ومع الانتهاء، قد تعتقد عمليتان أنهما تحملان القفل.
- **لا يرى الحقيقة إلا المورد.** يرى نظام التخزين الكتابات بالترتيب الذي يطبّقها به، بغض النظر عما يعتقده كل عميل.
- **تتفاوت الموارد في قدراتها.** بعضها يستطيع تخزين رمز ومقارنته؛ وبعض الواجهات البرمجية لأطراف ثالثة لا تستطيع.
- **يجب أن تكون الرموز مرتبة ترتيبًا كليًا.** يحتاج المورد أن يقرر «أحدث أم أقدم» دون استشارة خدمة الأقفال.

## الحل

اجعل خدمة الأقفال ترفق رقمًا متزايدًا رتيبًا مع كل منحة. فكل اكتساب ناجح يحصل على رقم أعلى من أي اكتساب سابق لذلك القفل. ولخدمات الأقفال القائمة على الإجماع أرقام كهذه أصلًا: معرّف معاملة ZooKeeper (zxid) أو إصدار znode، ومراجعة etcd، وفترة Raft، وتسلسل قاعدة بيانات.

يضمّن العميل رمزه في كل طلب إلى المورد المحمي. ويحتفظ المورد، لكل كائن محمي، بأعلى رمز قبله. ولا يطبّق طلبًا إلا إن كان رمز الطلب أكبر من تلك القيمة المخزنة أو يساويها، محدّثًا القيمة المخزنة في الطريق، ويرفض الطلب في غير ذلك. ويجب أن يكون الفحص والكتابة خطوة ذرية واحدة، عادةً تحديثًا شرطيًا.

أعد الآن تشغيل المشكلة. تكتسب A الرمز 33. وتكتسب B لاحقًا الرمز 34 وتكتب به؛ فيسجل المخزن 34. تستيقظ A وتكتب بالرمز 33. يرى المخزن 33 < 34 ويرفض الكتابة. فتعرف A أنها فقدت القفل وتتوقف. وملف B سليم.

المشاركون:

- **مُصدِر الرموز**: خدمة القفل أو الإيجار؛ تضمن رموزًا متزايدة تمامًا لكل قفل.
- **العميل**: يكتسب القفل، ويتلقى الرمز، ويرسله مع كل كتابة.
- **المورد المحمي**: يخزّن أعلى رمز رآه لكل كائن ويرفض الرموز الأقدم ذريًا.
- **الرمز**: عدد صحيح، أو صف مثل (الفترة، التسلسل)، بترتيب كلي.

## البنية

```mermaid
sequenceDiagram
    participant A as Exporter A
    participant L as Lock service
    participant B as Exporter B
    participant S as Settlement store
    A->>L: acquire lock
    L-->>A: granted, token 33
    Note over A: long pause, lease expires
    B->>L: acquire lock
    L-->>B: granted, token 34
    B->>S: write file, token 34
    S-->>B: ok (highest = 34)
    A->>S: write file, token 33
    S-->>A: rejected, 33 < 34
```

خدمة الأقفال الطرف الوحيد الذي يُصدر الرموز، ولا تفعل إلا زيادتها. والمخزن الطرف الوحيد الذي يفرضها. ولا يعتمد أيٌّ منهما على الساعات، ولا يحتاج أيٌّ منهما معرفة إن كانت A متوقفة، أو منقطعة بانقسام، أو بطيئة فحسب: يُرفض الرمز الأقدم دائمًا حالما يُستخدم رمز أحدث.

## مثال

تستخدم شيفرة TypeScript التالية PostgreSQL للدورين، وهذا واقعي لفرق كثيرة: جدول `locks` بتسلسل يُصدر الرموز، وجدول `settlement_files` يفرضها. وتنجح البنية نفسها مع مراجعات etcd أو zxids في ZooKeeper رموزًا وأي مخزن يدعم الكتابات الشرطية.

```typescript
export interface SqlClient {
  query<Row>(sql: string, params?: unknown[]): Promise<Row[]>;
}

export interface Grant { name: string; owner: string; token: bigint }

export class StaleTokenError extends Error {
  constructor(public readonly fileId: string, public readonly token: bigint) {
    super(`write to ${fileId} rejected: token ${token} is older than the latest accepted`);
    this.name = "StaleTokenError";
  }
}

// Schema:
//   CREATE SEQUENCE lock_tokens;
//   CREATE TABLE locks (name text PRIMARY KEY, owner text NOT NULL, token bigint NOT NULL, expires_at timestamptz NOT NULL);
//   CREATE TABLE settlement_files (id text PRIMARY KEY, body text NOT NULL, fencing_token bigint NOT NULL);

export class LeaseLockService {
  constructor(private readonly db: SqlClient) {}

  /** Grants the lock with a fresh, strictly higher token, or returns undefined if it is held. */
  async acquire(name: string, ttlMs: number): Promise<Grant | undefined> {
    const owner = crypto.randomUUID();
    const rows = await this.db.query<{ token: string }>(
      `INSERT INTO locks (name, owner, token, expires_at)
       VALUES ($1, $2, nextval('lock_tokens'), now() + $3 * interval '1 millisecond')
       ON CONFLICT (name) DO UPDATE
         SET owner = EXCLUDED.owner, token = EXCLUDED.token, expires_at = EXCLUDED.expires_at
         WHERE locks.expires_at < now()
       RETURNING token::text AS token`,
      [name, owner, ttlMs],
    );
    return rows[0] ? { name, owner, token: BigInt(rows[0].token) } : undefined;
  }
}

export class SettlementStore {
  constructor(private readonly db: SqlClient) {}

  /** Writes only if no newer token has already written this file. */
  async writeFile(fileId: string, body: string, token: bigint): Promise<void> {
    const rows = await this.db.query<{ id: string }>(
      `INSERT INTO settlement_files (id, body, fencing_token)
       VALUES ($1, $2, $3)
       ON CONFLICT (id) DO UPDATE
         SET body = EXCLUDED.body, fencing_token = EXCLUDED.fencing_token
         WHERE settlement_files.fencing_token <= EXCLUDED.fencing_token
       RETURNING id`,
      [fileId, body, token.toString()],
    );
    if (rows.length === 0) throw new StaleTokenError(fileId, token);
  }
}
```

يكتسب المصدّر منحة ويمرر رمزه مع كل كتابة. فإن رُفضت الكتابة، يعرف المصدّر يقينًا أن أحدًا آخر يحمل قفلًا أحدث، فيتوقف.

```typescript
declare const db: SqlClient;
declare function buildSettlementFile(hour: string): Promise<string>;

const lockService = new LeaseLockService(db);
const store = new SettlementStore(db);

export async function exportSettlement(hour: string): Promise<"written" | "skipped" | "fenced"> {
  const grant = await lockService.acquire(`settlement:${hour}`, 30_000);
  if (!grant) return "skipped";

  const body = await buildSettlementFile(hour); // may take a while; we might pause here

  try {
    await store.writeFile(`settlement-${hour}`, body, grant.token);
    return "written";
  } catch (error) {
    if (error instanceof StaleTokenError) {
      console.warn(`exporter fenced off for ${hour}: a newer holder has written`);
      return "fenced";
    }
    throw error;
  }
}
```

يستخدم المخزن `<=` بدلًا من `<` حتى يستطيع حامل واحد كتابة الملف نفسه عدة مرات برمزه، مثلًا على دفعات أو عند إعادة المحاولة. ولأن المقارنة والتحديث يحدثان في عبارة واحدة، لا توجد نافذة بين الفحص والكتابة، وهي بالضبط النافذة التي كسرت التصميم القائم على القفل وحده.

## متى تستخدمه

- حين يحمي [القفل الموزع](../القفل-الموزع/) أو [عقد الإيجار](../عقد-الإيجار/) بيانات سيكون إتلافها غير مقبول، لا مجرد عمل مكرر.
- بعد التحويل الاحتياطي في [النسخ المتماثل الأساسي والنسخة](../النسخ-المتماثل-الأساسي-والنسخة/)، لمنع أساسية مخلوعة من قبول الكتابات أو شحنها.
- حين يكتب قائد منتخب عبر [انتخاب القائد](../انتخاب-القائد/) إلى تخزين مشترك، وقد يكون قائد قديم لا يزال يعمل.
- حين يكون المورد المحمي تحت سيطرتك ويستطيع تخزين رقم ومقارنته ذريًا.
- حين يستطيع الكتّاب التوقف لفترات غير متوقعة: أوقات التشغيل بجمع القمامة، والآلات الافتراضية، والحاويات على مضيفات مشغولة.

## متى لا تستخدمه

- حين لا يمنع القفل إلا العمل المكرر، والعمل متساوي القوى. اجعل العملية [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/) بدلًا من ذلك وتخطَّ تمديدات الرمز.
- حين لا يستطيع المورد فحص الرموز، مثل واجهة برمجية لطرف ثالث لا تتحكم فيها. لا يستطيع التسييج المساعدة هناك؛ تحتاج مفاتيح عدم التكرار، أو التسوية، أو تصميمًا مختلفًا.
- حين تُسلسل قاعدة بيانات واحدة الكتّاب أصلًا. فـ[التحكم المتفائل في التزامن](../التحكم-المتفائل-في-التزامن/) بعمود إصدار يعطي الحماية نفسها لكل صف بلا خدمة أقفال منفصلة.
- حين لا يكون مُصدِر الرموز نفسه آمنًا. فالرموز من خدمة أقفال قد تمنح القفل نفسه مرتين، مثل عقدة واحدة بتحويل احتياطي لاتزامني، ليست مضمونة أن تتزايد.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يجعل الاستبعاد القائم على الأقفال آمنًا رغم التوقفات والتأخيرات | يجب أن يخزّن كل مورد محمي الرموز ويفحصها |
| لا يحتاج ساعات متزامنة | لا يستطيع حماية الموارد خارج سيطرتك |
| فحص بسيط ومحلي عند المورد | يتطلب خدمة أقفال تُصدر أرقامًا متزايدة تمامًا |
| يعرف الحاملون البائتون بشكل قاطع أنهم فقدوا القفل | يجب أن تتدفق الرموز عبر كل طبقة بين العميل والتخزين |
| تحمي الآلية نفسها البيانات بعد التحويل الاحتياطي للقائد | يُهدر العمل الذي أداه الحامل البائت قبل الرفض |

التوتر المحوري حول أين يعيش الأمان. القفل وعد في جانب العميل: «أعتقد أنني أحمله». ورمز التسييج يحوّل ذلك الوعد إلى فحص في جانب الخادم: «لن أقبل إلا أحدث حامل». وذلك التحول هو ما يجعله صحيحًا، وهو أيضًا ما يجعله متطفلًا، لأن كل مورد في المسار المحمي يجب أن يشارك. وفي الممارسة يعني ذلك تطبيق التسييج على الموارد القليلة التي تكون فيها الكتابة البائتة كارثة، والاعتماد على تساوي القوى للباقي.

## ملاحظات التنفيذ

- **استخدم عدّاد خدمة الأقفال نفسها.** مراجعة etcd لمفتاح القفل، وzxid أو إصدار znode في ZooKeeper، وفترة Raft تتزايد رتيبًا أصلًا تحت الإجماع. لا تولّد الرموز من ساعة جدارية.
- **اجعل نطاق الرموز لكل قفل.** مقارنة الرموز عبر أقفال غير مترابطة بلا معنى؛ خزّن أعلى رمز مرئي لكل كائن محمي.
- **اجعل الفحص والكتابة ذريين.** قراءة منفصلة للرمز المخزن متبوعة بكتابة تعيد إدخال السباق.
- **مرّره عبر كل قفزة.** إن كتب العميل عبر طابور أو خدمة أخرى، يجب أن ينتقل الرمز مع الرسالة ويُفحص عند المخزن النهائي.
- **اجمعه مع معالجة الانتهاء.** ينبغي أن يظل العملاء يوقفون العمل حين يخفق التجديد؛ فالتسييج شبكة الأمان، لا بديل عن حسن السلوك.
- **التسييج للنسخ المتماثلة.** في التحويل الاحتياطي، تعمل فترة الأساسية الجديدة أو حقبتها رمزًا، وترفض النسخ المتماثلة أو عقد التخزين الكتابات من الفترات الأقدم. وهذا ما يصفه [ساعة الجيل](../ساعة-الجيل/).
- **اختبر بتوقفات محقونة.** جمّد عميلًا (مثلًا بـSIGSTOP)، ودع إيجاره ينتهي، واستأنفه، وتأكد من أن المخزن يرفض كتاباته.

## استخدامات معروفة

- تُصدر خدمة الأقفال Chubby من Google مُسلسِلات يمررها العملاء إلى الخوادم، التي تفحصها قبل التصرف.
- تُستخدم zxid وإصدارات znode في Apache ZooKeeper شائعًا رموز تسييج، كما يصف Kleppmann.
- تعمل مراجعات etcd رموز تسييج لإيجاراته وأقفاله.
- يستخدم Quorum Journal Manager للإتاحة العالية لـNameNode في HDFS أرقام حقب حتى ترفض عقد السجل الكتابات من NameNode نشط سابق.
- يستخدم Apache Kafka حقب المتحكم والقائد لرفض الطلبات من المتحكمات وقادة الأقسام البائتين.

## أنماط ذات صلة

- [القفل الموزع](../القفل-الموزع/): يوفر الاستبعاد المتبادل في الظروف العادية؛ ويجعله التسييج آمنًا تحت التوقفات والتأخيرات.
- [عقد الإيجار](../عقد-الإيجار/): المنحة محدودة الزمن التي يُنشئ انتهاؤها الفجوة التي يغلقها التسييج.
- [ساعة الجيل](../ساعة-الجيل/): المكافئ على مستوى العنقود، حقبة متزايدة رتيبًا تعلّم كل قائد جديد.
- [انتخاب القائد](../انتخاب-القائد/): تعمل فترة القائد الجديد رمز تسييج له.
- [التحكم المتفائل في التزامن](../التحكم-المتفائل-في-التزامن/): فحص إصدار لكل سجل؛ آليات مماثلة، لكنه يكشف أي تغيير متزامن بدلًا من ترتيب حاملي الأقفال.
- [النسخ المتماثل الأساسي والنسخة](../النسخ-المتماثل-الأساسي-والنسخة/): يستخدم التسييج لإيقاف أساسية مخلوعة بعد التحويل الاحتياطي.
- [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/): البديل الأرخص حين يكون التنفيذ المكرر غير ضار.

## المراجع وقراءات إضافية

- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017، الفصل 8، «The Trouble with Distributed Systems»، قسم «The Truth Is Defined by the Majority». <https://dataintensive.net/>
- Martin Kleppmann، «How to do distributed locking»، 2016. <https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html>
- Mike Burrows، «The Chubby lock service for loosely-coupled distributed systems»، 7th USENIX Symposium on Operating Systems Design and Implementation (OSDI)، 2006. <https://www.usenix.org/legacy/event/osdi06/tech/burrows.html>
- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023؛ ونمط «Generation Clock» متاح على martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/generation.html>
- Unmesh Joshi، «Lease»، Patterns of Distributed Systems، martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/time-bound-lease.html>
- Salvatore Sanfilippo، «Is Redlock safe?»، antirez.com، 2016. رأي مقابل حول مقدار التسييج الذي تحتاجه خدمة أقفال. <http://antirez.com/news/101>
- etcd، «API reference: concurrency»، توثيق etcd. <https://etcd.io/docs/v3.5/dev-guide/api_concurrency_reference_v3/>
- ويكيبيديا، «Fencing (computing)». <https://en.wikipedia.org/wiki/Fencing_(computing)>
