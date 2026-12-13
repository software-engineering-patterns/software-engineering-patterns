---
title: قبو البيانات
slug: قبو-البيانات
category: data
kind: pattern
summary: طريقة نمذجة مستودعات تفصل مفاتيح العمل (المحاور)، والعلاقات (الروابط)، والتاريخ الوصفي (الأقمار) في جداول للإدراج فقط، حتى يمكن تكامل مصادر كثيرة وتدقيقها دون إعادة النمذجة.
aliases:
  - قبو البيانات
  - نمذجة قبو البيانات
  - قبو البيانات 2.0
  - Data Vault
  - Data Vault modeling
  - Data Vault 2.0
tags:
  - data-warehousing
  - data-modeling
  - auditability
  - integration
related:
  - المخطط-النجمي
  - مخطط-ندفة-الثلج
  - البُعد-بطيء-التغير
  - البيانات-ثنائية-الزمن
  - الاستخراج-والتحميل-والتحويل
  - التقاط-تغيّر-البيانات
  - معمارية-الميداليات
  - مستودع-بحيرة-البيانات
---
# قبو البيانات

## ملخص

قبو البيانات (Data Vault) طريقة لنمذجة طبقة التكامل في [مستودع بيانات](https://en.wikipedia.org/wiki/Data_warehouse) مؤسسي. يقسم كل مفهوم عمل إلى ثلاثة أنواع من الجداول: محاور (hubs) تحمل مفاتيح العمل، وروابط (links) تحمل العلاقات بين المفاتيح، وأقمار (satellites) تحمل السمات الوصفية بتاريخ تغييراتها الكامل. والثلاثة كلها للإدراج فقط، فيحفظ القبو كل إصدار من كل سجل من كل مصدر، وإضافة مصدر جديد تعني إضافة جداول بدلًا من تغيير الموجود.

## أسماء أخرى

نمذجة قبو البيانات (Data Vault modeling)؛ وقبو البيانات 2.0 للطريقة المنقحة التي تضيف مفاتيح التجزئة، والفصل بين القبو الخام وقبو العمل، وممارسات تحميل ومشاريع مقررة.

## الغرض

تكامل البيانات من أنظمة مصدر كثيرة متغيرة في مخزن واحد مؤرَّخ قابل للتدقيق يستطيع امتصاص مصادر جديدة وقواعد عمل متغيرة دون إعادة كتابة ما حُمّل بالفعل، ويمكن منه إعادة بناء أسواق صديقة للاستعلام في أي وقت.

## المشكلة

لدى شركة تأمين وثائق في نظام حاسوب مركزي، ومطالبات في حزمة مطالبات تجارية، وعملاء في نظامي CRM موروثين من استحواذ، ومدفوعات في خدمة فوترة سحابية. وبنى فريق التحليلات [المخطط النجمي](../المخطط-النجمي/) مباشرة من هذه المصادر. وكلما تغير مصدر (يضيف مورد المطالبات نوع تغطية، أو يُرحّل نظام CRM الثاني، أو تعيد المالية تعريف «الوثيقة النشطة»)، يجب إعادة تصميم جداول الأبعاد والحقائق وإعادة تحميلها. ويختفي التاريخ كلما اختيرت كتابة فوقية من النوع 1 لتوفير الجهد. وحين يسأل مدقق «ماذا قال المستودع إن قسط هذه الوثيقة كان في 3 مارس، وأي نظام قال ذلك؟»، لا يستطيع أحد الإجابة.

القضية الكامنة أن المخطط النجمي يخلط ثلاثة أشياء تتغير بمعدلات مختلفة: هوية كيانات العمل (نادرًا ما يتغير معنى رقم الوثيقة)، والعلاقات بينها (تنتمي الوثيقة إلى عميل)، والسمات الوصفية وقواعد العمل المطبقة عليها (القسط، والحالة، وفئة المخاطر). وجمعها في جدول واحد يعني أن تغييرًا في أي منها يمس كل شيء.

## السياق والقوى المؤثرة

- **مصادر كثيرة، وكيانات متداخلة.** يظهر العميل نفسه في عدة أنظمة بمفاتيح مختلفة وسمات متعارضة.
- **تتغير المصادر والقواعد باستمرار.** تصل أنظمة جديدة، وتتقاعد القديمة، ويتحول تعريف مقاييس العمل.
- **قابلية التدقيق.** يجب أن تُظهر الصناعات الخاضعة للتنظيم ما حُمّل، ومتى، ومن أين، ويجب أن تستطيع إعادة إنتاج التقارير السابقة.
- **توازي التحميل.** تدفع الأحجام الكبيرة والمصادر الكثيرة نحو تحميلات تعمل باستقلال، دون انتظار بعضها للمفاتيح البديلة.
- **سهولة الاستعلام.** يحتاج المحللون بنى بسيطة سريعة، ونموذج التكامل عالي التطبيع ليس كذلك.
- **كلفة الفريق.** تحتاج جداول أكثر وقواعد نمذجة أكثر أدوات، وأتمتة، وتدريبًا لتبقى قابلة للإدارة.

## الحل

نمذج طبقة التكامل بثلاثة أنواع جداول، لكلٍّ منها مهمة واحدة، ولا تحدّث الصفوف فيها أو تحذفها أبدًا.

- **المحور**: صف لكل مفتاح عمل فريد لمفهوم جوهري (رقم العميل، ورقم الوثيقة، ورقم الطلب). الأعمدة: مفتاح العمل، وتجزئة له بوصفها مفتاح المحور، وطابع زمني للتحميل، ومصدر السجل. تجيب المحاور عن «أي الكيانات موجودة؟»
- **الرابط**: صف لكل اقتران فريد لمفاتيح محاور (عميل يحمل وثيقة، ومطالبة على وثيقة). الأعمدة: مفتاح تجزئة محسوب من مفاتيح العمل المشاركة، ومفاتيح تجزئة المحاور، وطابع زمني للتحميل، ومصدر السجل. تجيب الروابط عن «أي الكيانات مرتبطة؟» وهي دائمًا متعدد إلى متعدد، فلا يجبر تغيير في الكاردينالية على إعادة نمذجة أبدًا.
- **القمر**: سمات وصفية لمحور أو رابط واحد بالضبط، بالتاريخ. الأعمدة: مفتاح التجزئة الأب، والطابع الزمني للتحميل (معًا المفتاح الأساسي)، و«فرق تجزئة» على السمات، ومصدر السجل، والسمات. ولا يُدرج صف جديد إلا حين يتغير فرق التجزئة. وعادةً قمر لكل نظام مصدر ومعدل تغيير، فتضيف المصادر الجديدة أقمارًا بدلًا من تعديل الموجودة.

يحسب قبو البيانات 2.0 المفاتيح بـ[تجزئة](https://en.wikipedia.org/wiki/Hash_function) مفاتيح العمل المطبَّعة بدلًا من سحب [مفاتيح بديلة](https://en.wikipedia.org/wiki/Surrogate_key) من التسلسلات. ولأن أي محمّل يستطيع حساب مفتاح بنفسه، تستطيع المحاور، والروابط، والأقمار لمصادر مختلفة التحميل بالتوازي.

يُقسم القبو عادةً إلى **قبو خام**، يخزّن بيانات المصدر بلا قواعد عمل مطبقة، و**قبو عمل**، يضيف أقمارًا مشتقة، وروابط «مثل» (same-as) للعملاء المزالة تكراراتهم، وجداول نقطة زمنية وجداول جسور تجعل الاستعلام أرخص. ولاحقًا، تُبنى **أسواق المعلومات** (كثيرًا مخططات نجمية أو [مخطط ندفة الثلج](../مخطط-ندفة-الثلج/)) عروضًا أو جداول فوق القبو ويمكن إسقاطها وإعادة بنائها كلما تغيرت احتياجات التقارير.

## البنية

```mermaid
erDiagram
    HUB_CUSTOMER ||--o{ LNK_CUSTOMER_POLICY : "participates in"
    HUB_POLICY ||--o{ LNK_CUSTOMER_POLICY : "participates in"
    HUB_CUSTOMER ||--o{ SAT_CUSTOMER_CRM : "described by"
    HUB_POLICY ||--o{ SAT_POLICY_MAINFRAME : "described by"
    LNK_CUSTOMER_POLICY ||--o{ SAT_CUSTOMER_POLICY_ROLE : "described by"
    HUB_CUSTOMER {
        char customer_hk
        string customer_number
        timestamp load_ts
        string record_source
    }
    LNK_CUSTOMER_POLICY {
        char customer_policy_hk
        char customer_hk
        char policy_hk
        timestamp load_ts
        string record_source
    }
    SAT_POLICY_MAINFRAME {
        char policy_hk
        timestamp load_ts
        char hash_diff
        string status
        decimal annual_premium
    }
```

تجلس المحاور في مركز كل مفهوم عمل ولا تحتوي إلا الهوية. وتربط الروابط المحاور ولا تحتوي إلا الاقتران. وتتدلى الأقمار من المحاور أو الروابط وتحمل كل ما هو وصفي، صف مؤرَّخ واحد لكل تغيير. وقراءة القسط الحالي لوثيقة تعني ربط محور الوثيقة بقمره واختيار أحدث طابع زمني للتحميل؛ وقراءته «كما في 3 مارس» تعني اختيار أحدث صف عند ذلك الوقت أو قبله.

## مثال

يأخذ محمّل TypeScript هذا الصفوف المرحلية من نظام إدارة الوثائق ويكتبها في محور، ورابط، وقمر. يحسب مفاتيح التجزئة وفروق التجزئة، ويدرج المحاور والروابط فقط حين يكون المفتاح جديدًا، ويدرج صف قمر فقط حين تكون السمات قد تغيرت منذ أحدث إصدار. وكل عبارة إدراج: لا يُحدّث شيء.

```typescript
import { createHash } from "node:crypto";

interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
}

interface StagedPolicy {
  policyNumber: string;
  customerNumber: string;
  status: "quoted" | "active" | "lapsed" | "canceled";
  annualPremium: number;
  currency: string;
}

const RECORD_SOURCE = "policy-admin.mainframe";

// Normalize business keys before hashing so " p-001 " and "P-001" match.
const normalizeKey = (key: string): string => key.trim().toUpperCase();

function hashKey(...businessKeys: string[]): string {
  return createHash("sha256").update(businessKeys.map(normalizeKey).join("||")).digest("hex");
}

function hashDiff(attributes: Record<string, string | number>): string {
  const canonical = Object.keys(attributes)
    .sort()
    .map((k) => `${k}=${String(attributes[k]).trim()}`)
    .join("||");
  return createHash("sha256").update(canonical).digest("hex");
}

class PolicyVaultLoader {
  constructor(private readonly db: Sql) {}

  async load(batch: readonly StagedPolicy[], loadTs: Date): Promise<void> {
    for (const row of batch) {
      const policyHk = hashKey(row.policyNumber);
      const customerHk = hashKey(row.customerNumber);
      const linkHk = hashKey(row.customerNumber, row.policyNumber);

      await this.insertHub("hub_policy", "policy_hk", "policy_number", policyHk, row.policyNumber, loadTs);
      await this.insertHub("hub_customer", "customer_hk", "customer_number", customerHk, row.customerNumber, loadTs);

      await this.db.query(
        `INSERT INTO lnk_customer_policy (customer_policy_hk, customer_hk, policy_hk, load_ts, record_source)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (customer_policy_hk) DO NOTHING`,
        [linkHk, customerHk, policyHk, loadTs, RECORD_SOURCE],
      );

      await this.insertSatelliteIfChanged(policyHk, row, loadTs);
    }
  }

  private async insertHub(
    table: "hub_policy" | "hub_customer",
    hkColumn: string,
    bkColumn: string,
    hk: string,
    businessKey: string,
    loadTs: Date,
  ): Promise<void> {
    await this.db.query(
      `INSERT INTO ${table} (${hkColumn}, ${bkColumn}, load_ts, record_source)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (${hkColumn}) DO NOTHING`,
      [hk, normalizeKey(businessKey), loadTs, RECORD_SOURCE],
    );
  }

  private async insertSatelliteIfChanged(policyHk: string, row: StagedPolicy, loadTs: Date) {
    const diff = hashDiff({
      status: row.status,
      annual_premium: row.annualPremium.toFixed(2),
      currency: row.currency,
    });
    // Insert only if the latest version differs; the vault keeps every change.
    await this.db.query(
      `INSERT INTO sat_policy_mainframe
         (policy_hk, load_ts, hash_diff, record_source, status, annual_premium, currency)
       SELECT $1, $2, $3, $4, $5, $6, $7
       WHERE NOT EXISTS (
         SELECT 1 FROM (
           SELECT hash_diff FROM sat_policy_mainframe
           WHERE policy_hk = $1
           ORDER BY load_ts DESC
           LIMIT 1
         ) latest
         WHERE latest.hash_diff = $3
       )`,
      [policyHk, loadTs, diff, RECORD_SOURCE, row.status, row.annualPremium, row.currency],
    );
  }
}

// Usage: an hourly job over the staging area.
async function loadPolicies(db: Sql, staged: readonly StagedPolicy[]) {
  const loader = new PolicyVaultLoader(db);
  await loader.load(staged, new Date());

  // An information mart is just a query over the vault, here "premium as of" a date.
  return db.query<{ policy_number: string; status: string; annual_premium: string }>(
    `SELECT h.policy_number, s.status, s.annual_premium
     FROM hub_policy h
     JOIN LATERAL (
       SELECT status, annual_premium FROM sat_policy_mainframe
       WHERE policy_hk = h.policy_hk AND load_ts <= $1
       ORDER BY load_ts DESC LIMIT 1
     ) s ON true`,
    [new Date("2026-03-03T23:59:59Z")],
  );
}
```

ثلاث خصائص في الكود تحمل النمط. تأتي المفاتيح من التجزئة، فليس لإدراجات المحور، والرابط، والقمر اعتماد ترتيب على التسلسلات ويمكن تشغيلها مهامَّ متوازية منفصلة. ولكل جدول نوع محتوى واحد بالضبط. وإعادات التشغيل آمنة: تحميل الدفعة نفسها مرتين لا يدرج شيئًا جديدًا، ما يجعل المحمّل [بلا أثر للتكرار](https://en.wikipedia.org/wiki/Idempotence).

## متى تستخدمه

- حين تُكامل مصادر تشغيلية كثيرة، بكيانات متداخلة وتغييرات مصدر متكررة، في مستودع مؤسسي واحد.
- حين يتطلب التنظيم أو التدقيق الداخلي تاريخًا كاملًا بنسب يعود إلى سجل المصدر وزمن التحميل.
- حين تكون قواعد العمل غير مستقرة أو متنازعًا عليها، وتريد تخزين التاريخ الخام قبل أن يقرر أحد كيف يفسّره.
- حين تحمّل عدة فرق مصادر مختلفة بالتوازي ويجب ألا يعيق بعضها بعضًا على تسلسلات مفاتيح بديلة مشتركة.
- حين تستطيع الاستثمار في الأتمتة (توليد الكود من البيانات الوصفية) لأن كتابة مئات محمّلات المحاور، والروابط، والأقمار يدويًا غير مستدامة.

## متى لا تستخدمه

- حين يكون لديك مصدر أو اثنان مستقران وحفنة تقارير. فـ[المخطط النجمي](../المخطط-النجمي/) مبني مباشرة من المصادر أرخص بكثير.
- حين لا يعرف أحد في الفريق الطريقة ولا توجد أدوات. فقبو مطبق نصف تطبيق، تتسلل إليه التحديثات وأقمار بحُبيبية مختلطة، أسوأ من قبو أو نموذج بُعدي عادي.
- حين يحتاج المستخدمون الاستعلام عن طبقة التكامل مباشرة. فاستعلامات القبو تحتاج ربطات كثيرة ومنطق نقطة زمنية؛ ابنِ الأسواق أولًا.
- حين تعطيك منصتك أصلًا تاريخًا رخيصًا غير قابل للتغيير (مثلًا لقطات الجداول في [مستودع بحيرة البيانات](../مستودع-بحيرة-البيانات/)) ويرضى مدققوك بنسخ المصادر الخام زائد سجلات [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/).
- حين تكون أهداف زمن الاستجابة ثوانيَ. فتحميل القبو وبناء الأسواق دفعي أو دفعي مصغر عادةً.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تضيف المصادر الجديدة جداول دون تغيير الموجودة | جداول أكثر بكثير من نموذج بُعدي، وربطات أكثر بكثير |
| يعطي التاريخ للإدراج فقط مسار تدقيق كاملًا | ليس صديقًا للاستعلام؛ يتطلب أسواقًا، أو جداول نقطة زمنية، أو جسورًا فوقه |
| تتيح مفاتيح التجزئة تحميلات متوازية مستقلة | تحتاج تصادمات التجزئة، وتطبيع المفاتيح، وتصميم فرق التجزئة عناية |
| ينجو التاريخ الخام من تغييرات قواعد العمل، فيمكن إعادة بناء الأسواق | ينمو التخزين مع كل تغيير؛ وتحتاج الأقمار تقسيمًا حسب معدل التغيير |
| تصلح البنية المنتظمة جدًا لتوليد الكود | منحنى تعلم حاد؛ وتعتمد الفوائد على الانضباط والأتمتة |

التوتر المحوري بين القابلية للتكيف والمباشرة. يؤجل قبو البيانات كل تفسير، ويحفظ كل إصدار، ويعزل كل اهتمام، ما يجعل المستودع مرنًا أمام التغيير وسهل التدقيق. والثمن طبقة نمذجة إضافية لا يستعلمها أحد مباشرة وتحتاج أدواتها الخاصة. اختره حين تكون كلفة إعادة عمل مستودع لكل مصدر جديد أو تغيير قاعدة أعلى بوضوح من كلفة تلك الطبقة.

## ملاحظات التنفيذ

- **ولّد، لا تكتب يدويًا.** تتبع المحاور، والروابط، والأقمار قوالب صارمة. قُد المحمّلات وDDL من البيانات الوصفية فيكون المصدر الجديد إعدادًا، لا كودًا.
- **طبّع المفاتيح قبل التجزئة.** قصّ المسافات، وحوّل إلى أحرف كبيرة، واستخدم فاصلًا بين الأجزاء المركبة. فالتطبيع غير المتسق ينشئ محاور مكررة تبدو صحيحة.
- **قسّم الأقمار حسب المصدر ومعدل التغيير.** القمر الذي يخلط رصيدًا يتغير يوميًا مع اسم نادر التغير يخزّن الاسم مجددًا مع كل تغيير في الرصيد.
- **استخدم جداول النقطة الزمنية (PIT) والجسور.** تحسب مسبقًا «أي صف قمر كان حاليًا في الزمن T» لكل مفتاح محور، ما يحوّل استعلامات القبو عائدةً إلى ربطات تساوٍ بسيطة.
- **عامل البيانات المتأخرة أو المصححة صراحة.** يسجّل التحميل للإدراج فقط بطوابع زمنية للتحميل متى علم المستودع شيئًا. وإن احتجت أيضًا متى كان صحيحًا في العمل، فأضف عمود زمن نفاذ واقرأ [البيانات ثنائية الزمن](../البيانات-ثنائية-الزمن/).
- **اختبر المحمّلات بإعادة التشغيل.** حمّل الدفعة المرحلية نفسها مرتين وتحقق من صفر صفوف جديدة؛ وحمّل دفعة متغيرة وتحقق من صف قمر جديد واحد لكل مفتاح تغيّر.

## استخدامات معروفة

- طوّر Dan Linstedt الطريقة في التسعينيات ونشرها في سلسلة مقالات بدءًا من 2000؛ وتلاها قبو البيانات 2.0 في العقد الثاني من الألفية.
- تولّد أدوات الأتمتة مثل حزم dbt (مثلًا AutomateDV) وWhereScape وVaultSpeed بنى قبو البيانات ومحمّلاته.
- ينشر موردو مستودعات البيانات ومنهم Snowflake وDatabricks إرشادات حول تنفيذ قبو البيانات على منصاتهم، كثيرًا بتعيين القبو الخام إلى طبقة فضية في [معمارية الميداليات](../معمارية-الميداليات/).

## أنماط ذات صلة

- [المخطط النجمي](../المخطط-النجمي/): الشكل المعتاد لأسواق المعلومات المبنية فوق قبو؛ محسّن للاستعلامات، لا التكامل.
- [مخطط ندفة الثلج](../مخطط-ندفة-الثلج/): يطبّع الأبعاد للصيانة، بينما يطبّع قبو البيانات النموذج كله للتكامل والتاريخ.
- [البُعد بطيء التغير](../البُعد-بطيء-التغير/): تاريخ الأبعاد داخل سوق؛ وقمر القبو فعليًا تاريخ من النوع 2 لكل شيء.
- [البيانات ثنائية الزمن](../البيانات-ثنائية-الزمن/): يضيف زمن النفاذ في العمل إلى تاريخ زمن التحميل في القبو.
- [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/): تغذية شائعة لمنطقة التدريج التي يحمّل منها القبو.
- [الاستخراج والتحميل والتحويل](../الاستخراج-والتحميل-والتحويل/): يناسب القبو الخام تدفق ELT، مع تطبيق قواعد العمل لاحقًا داخل المستودع.
- [معمارية الميداليات](../معمارية-الميداليات/) و[مستودع بحيرة البيانات](../مستودع-بحيرة-البيانات/): منصات وطبقات كثيرًا ما يوضع فيها القبو.

## المراجع وقراءات إضافية

- Dan Linstedt وMichael Olschimke، *Building a Scalable Data Warehouse with Data Vault 2.0*، Morgan Kaufmann، 2015.
- Hans Hultgren، *Modeling the Agile Data Warehouse with Data Vault*، 2012.
- Ralph Kimball وMargy Ross، *The Data Warehouse Toolkit*، الطبعة الثالثة، Wiley، 2013. <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/books/data-warehouse-dw-toolkit/>
- W. H. Inmon، *Building the Data Warehouse*، الطبعة الرابعة، Wiley، 2005. <https://www.wiley.com/en-us/Building+the+Data+Warehouse%2C+4th+Edition-p-9780764599446>
- Joe Reis وMatt Housley، *Fundamentals of Data Engineering*، O'Reilly، 2022. يقارن الفصل 8 بين Inmon وKimball وData Vault.
- Data Vault Alliance، منظمة التدريب والمجتمع التي أسسها Dan Linstedt. <https://datavaultalliance.com/>
- ويكيبيديا، «Data vault modeling». <https://en.wikipedia.org/wiki/Data_vault_modeling>
