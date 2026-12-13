---
title: الاستخراج والتحميل والتحويل
slug: الاستخراج-والتحميل-والتحويل
category: data
kind: pattern
summary: انسخ بيانات المصدر الخام إلى المنصة الهدف أولًا، ثم حوّلها هناك، باستخدام حوسبة الهدف نفسه وكود تحويل ذي إصدارات.
aliases:
  - الاستخراج والتحميل والتحويل
  - ELT
  - Extract
  - Load
  - Transform
tags:
  - data-pipelines
  - data-warehousing
  - analytics-engineering
  - cloud
related:
  - الاستخراج-والتحويل-والتحميل
  - بحيرة-البيانات
  - مستودع-بحيرة-البيانات
  - معمارية-الميداليات
  - التقاط-تغيّر-البيانات
  - المخطط-النجمي
  - العرض-المجسّد
  - معالجة-التدفقات
---
# الاستخراج والتحميل والتحويل

## ملخص

يعيد الاستخراج والتحميل والتحويل (ELT) ترتيب خط المعالجة الكلاسيكي: تستخرج البيانات من المصادر وتحمّلها في الهدف كما هي إلى حد كبير، ثم تشغّل التحويلات داخل الهدف، عادةً بـSQL، لبناء جداول منظفة ومنمذجة فوق الخام. وتبقى البيانات الخام متاحة، فتستطيع تغيير النماذج أو إضافتها لاحقًا دون العودة إلى المصادر. وصار ELT الافتراضي للمستودعات السحابية ومستودعات البحيرات لأن تخزينها رخيص وحوسبتها مرنة.

## أسماء أخرى

ELT. وتسمي بعض الفرق عمل التحويل داخل المستودع «هندسة التحليلات» (analytics engineering)، نسبةً إلى الدور الذي نشأ حول أدوات مثل dbt.

## الغرض

فصل إدخال البيانات عن تقرير ما تعنيه، حتى يكون الاستيعاب بسيطًا وعامًا ويعيش كل منطق العمل تحويلاتٍ ذات إصدارات قابلة للاختبار تعمل حيث توجد البيانات أصلًا.

## المشكلة

تشغّل شركة برمجيات اشتراكات مهمة [الاستخراج والتحويل والتحميل](../الاستخراج-والتحويل-والتحميل/) ليلية. تستخرج خدمة Python العملاء، والاشتراكات، والفواتير من نظام الفوترة وقاعدة بيانات المنتج، وتربطها وتنظفها على خادم مخصص، وتحمّل جدول `monthly_recurring_revenue` مكتملًا في المستودع.

نجح ذلك لفترة. ثم أراد فريق النمو الإيرادات الشهرية المتكررة (MRR) مقسّمة حسب قناة الاستحواذ، التي تعيش في أداة التسويق ولم تُستخرج قط. ووجد فريق المالية أن المهمة كانت تعامل الاشتراكات المعلقة على أنها ملغاة لستة أشهر وأراد تصحيح التاريخ. وكلا الطلبين عنى تغيير كود Python لا يفهمه إلا مهندس واحد، وإضافة استخراج جديد، والملء الرجعي بإعادة قراءة نصف عام من البيانات من واجهة الفوترة، التي تحدّ المعدل بشدة. والمحللون الذين عرفوا بالضبط ما يريدون كانوا يستطيعون كتابة SQL في ظهيرة، لكن لم تكن لديهم بيانات خام لتشغيله عليها: لم يحمل المستودع إلا الجدول النهائي.

كانت لدى المستودع حوسبة أكثر من كافية لأداء الربطات. والقيد أن البيانات الخام لم تصل إليه قط، وعاش المنطق في مكان لا يستطيع المحللون لمسه.

## السياق والقوى المؤثرة

- **حوسبة الهدف مرنة ورخيصة بما يكفي.** تتوسع المستودعات العمودية الحديثة ومستودعات البحيرات أفقيًا لـSQL الثقيل.
- **التخزين غير مكلف.** حفظ نسخ خام من كل جدول مصدر ميسور.
- **تتغير المتطلبات أسرع من الخطوط.** تحتاج الأسئلة الجديدة بيانات لم ينمذجها أحد بعد.
- **يعرف المحللون SQL والعمل.** وتركهم يملكون التحويلات يزيل عملية تسليم.
- **الحوكمة لا تزال مهمة.** تتضمن البيانات الخام في الهدف بيانات شخصية ويجب التحكم في الوصول إليها.
- **ينتشر SQL غير المضبوط.** دون بنية، تعتمد مئات العروض المخصصة على بعضها بطرق غير موثقة.

## الحل

قسّم خط المعالجة إلى جزأين ضعيفي الاقتران.

- **الاستخراج والتحميل (EL).** تنسخ موصلات عامة جداول المصادر، أو استجابات الواجهات البرمجية، أو تدفقات الأحداث إلى منطقة خام في الهدف، بأدنى تغيير: لا منطق عمل، فقط تعيين أنواع وبيانات وصفية مثل زمن التحميل والمصدر. والتحميلات للإلحاق فقط أو دمج على مفتاح أساسي، كثيرًا ما يغذيها [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/).
- **التحويل (T).** مجموعة نماذج تحويل، كلٌّ منها استعلام SQL (أو كود إطارات بيانات) يقرأ الخام أو نماذج سابقة ويجسّد جدولًا أو عرضًا. وتشكّل النماذج [رسمًا بيانيًا موجّهًا لادوريًا](https://en.wikipedia.org/wiki/Directed_acyclic_graph). وهي تحت التحكم في الإصدارات، ومراجَعة الكود، ومختبرة بتأكيدات على البيانات، ويشغّلها منسّق داخل الهدف.

تُرتّب النماذج عادةً في طبقات: نماذج *التدريج* تعيد تسمية الأعمدة الخام وتحدد أنواعها واحدًا لواحد مع المصادر؛ والنماذج *الوسيطة* تربط وتطبق قواعد العمل؛ ونماذج *الأسواق* تقدّم حقائق وأبعادًا مكتملة، كثيرًا بصورة [المخطط النجمي](../المخطط-النجمي/). ويُسمى ترتيب الطبقات نفسه برونزيًا وفضيًا وذهبيًا في [معمارية الميداليات](../معمارية-الميداليات/).

المشاركون موصلات المصادر، والمنطقة الخام، ونماذج التحويل، واختبارات البيانات، والمنسّق الذي يشغّل النماذج بترتيب الاعتماد، والمستهلكون الذين يقرؤون الأسواق. ولأن البيانات الخام محفوظة، يكون تغيير المنطق تغيير كود تتبعه إعادة بناء النماذج المتأثرة، لا إعادة استخراج.

## البنية

```mermaid
flowchart LR
    B[Billing API] --> EL[Extract and load connectors]
    P[(Product DB)] --> EL
    M[Marketing tool] --> EL
    subgraph Warehouse
        EL --> RAW[(raw.*)]
        RAW --> STG[staging models]
        STG --> INT[intermediate models]
        INT --> MART[(marts: fct_mrr, dim_customer)]
        TEST[data tests] -.assert.-> STG
        TEST -.assert.-> MART
    end
    MART --> BI[Dashboards and notebooks]
```

تنزل الموصلات البيانات الخام بلا منطق عمل. وكل ما بعد ذلك الخط يحدث في المستودع: توحّد نماذج التدريج الأسماء والأنواع، وتطبق النماذج الوسيطة القواعد، وتخدم الأسواق المستهلكين. وتعمل الاختبارات بعد كل طبقة، ويمنع إخفاقٌ النماذجَ اللاحقة من إعادة البناء على بيانات سيئة.

## مثال

تُظهر TypeScript أدناه النصفين. ينزل محمّل عام صفوف JSON خامًا ببيانات تحميل وصفية. ثم ينفذ مشغّل صغير نماذج SQL بترتيب الاعتماد داخل المستودع ويشغّل اختبارات البيانات بعد كلٍّ منها. وكثيرًا ما تستخدم الفرق الحقيقية أداة مثل dbt للنصف الثاني؛ ويُظهر الكود ما تفعله مثل تلك الأداة.

```typescript
interface Warehouse {
  execute(sql: string, params?: unknown[]): Promise<void>;
  queryScalar<T>(sql: string): Promise<T>;
}

// Extract and load: no business logic, only metadata.
export async function loadRaw(wh: Warehouse, source: string, table: string, records: object[]): Promise<number> {
  if (records.length === 0) return 0;
  const loadedAt = new Date().toISOString();
  const rows = records.map((r) => [JSON.stringify(r), source, loadedAt]);
  await wh.execute(
    `insert into raw.${table} (payload, _source, _loaded_at)
     select parse_json(column1), column2, column3::timestamp_tz
     from values ${rows.map(() => "(?, ?, ?)").join(", ")}`,
    rows.flat(),
  );
  return rows.length;
}

interface Model {
  name: string;               // schema-qualified target, for example "marts.fct_mrr"
  dependsOn: string[];
  sql: string;                // a select statement
  tests: { description: string; failingRowsSql: string }[];
}

const models: Model[] = [
  {
    name: "staging.stg_subscriptions",
    dependsOn: [],
    sql: `select payload:id::string as subscription_id,
                  payload:customer::string as customer_id,
                  payload:status::string as status,
                  payload:plan_amount_cents::int as amount_cents,
                  payload:interval::string as billing_interval,
                  _loaded_at
           from raw.billing_subscriptions
           qualify row_number() over (partition by payload:id order by _loaded_at desc) = 1`,
    tests: [{ description: "subscription_id is unique and not null",
      failingRowsSql: "select subscription_id from staging.stg_subscriptions group by 1 having count(*) > 1 or subscription_id is null" }],
  },
  {
    name: "marts.fct_mrr",
    dependsOn: ["staging.stg_subscriptions"],
    // Paused subscriptions are not churned: fixed here, and history rebuilds from raw.
    sql: `select customer_id,
                  sum(case billing_interval when 'year' then amount_cents / 12 else amount_cents end) as mrr_cents
           from staging.stg_subscriptions
           where status in ('active', 'past_due', 'paused')
           group by customer_id`,
    tests: [{ description: "mrr is never negative",
      failingRowsSql: "select * from marts.fct_mrr where mrr_cents < 0" }],
  },
];

function topologicalOrder(all: Model[]): Model[] {
  const byName = new Map(all.map((m) => [m.name, m]));
  const done = new Set<string>();
  const visiting = new Set<string>();
  const order: Model[] = [];
  const visit = (m: Model): void => {
    if (done.has(m.name)) return;
    if (visiting.has(m.name)) throw new Error(`cycle at ${m.name}`);
    visiting.add(m.name);
    for (const dep of m.dependsOn) {
      const d = byName.get(dep);
      if (!d) throw new Error(`${m.name} depends on unknown model ${dep}`);
      visit(d);
    }
    visiting.delete(m.name);
    done.add(m.name);
    order.push(m);
  };
  all.forEach(visit);
  return order;
}

export async function runTransformations(wh: Warehouse, all: Model[]): Promise<void> {
  for (const model of topologicalOrder(all)) {
    // Build in a temporary table, test it, then swap, so readers never see a broken model.
    const tmp = `${model.name}__next`;
    await wh.execute(`create or replace table ${tmp} as ${model.sql}`);
    for (const test of model.tests) {
      const failing = await wh.queryScalar<number>(
        `select count(*) from (${test.failingRowsSql.replaceAll(model.name, tmp)})`);
      if (failing > 0) throw new Error(`${model.name}: test failed (${test.description}), ${failing} rows`);
    }
    await wh.execute(`create table if not exists ${model.name} like ${tmp}`); // first run
    await wh.execute(`alter table ${tmp} swap with ${model.name}`);
  }
}

// Usage in a scheduled job
declare const warehouse: Warehouse;
declare function fetchSubscriptionsChangedSince(since: string): Promise<object[]>;

const changed = await fetchSubscriptionsChangedSince("2026-12-10T00:00:00Z");
await loadRaw(warehouse, "billing-api", "billing_subscriptions", changed);
await runTransformations(warehouse, models);
```

لا يعرف المحمّل شيئًا عن الاشتراكات، ولهذا يستطيع موصل واحد خدمة عشرات المصادر. ويعيش كل المعنى في النماذج: إصلاح الاشتراكات المعلقة تغيير سطر واحد في `marts.fct_mrr`، يُراجع ككل كود، ويعيد التشغيل التالي بناء التاريخ من بيانات خام موجودة أصلًا في المستودع. ولهجة SQL المعروضة تشبه لهجة Snowflake؛ والشكل نفسه على BigQuery وRedshift وDatabricks SQL وDuckDB. ويبدّل مشغّل الاختبارات اسم النموذج بجدوله المؤقت، تبسيط تعالجه الأداة الحقيقية بمراجع صحيحة.

## متى تستخدمه

- حين يكون هدفك مستودعًا سحابيًا أو مستودع بحيرة يستطيع تخزين البيانات الخام برخص وتوسيع الحوسبة للتحويلات.
- حين تتغير المتطلبات كثيرًا، وتريد الإجابة عن أسئلة جديدة من بيانات محمّلة أصلًا بدلًا من بناء مستخرجات جديدة.
- حين ينبغي أن يملك المحللون أو مهندسو التحليلات الذين يعرفون SQL منطق العمل، بمراجعة كود واختبارات.
- حين تحتاج إعادة بناء التاريخ بعد تغييرات المنطق دون إعادة قراءة مصادر محدودة المعدل أو بطيئة.
- حين تستوعب مصادر كثيرة بموصلات جاهزة وتريد أن يبقى الاستيعاب عامًا.

## متى لا تستخدمه

- حين تمنع الأنظمة أو العقود تخزين بيانات خام معينة في المنصة التحليلية؛ فأخفها أو أسقطها قبل التحميل، وهذا [الاستخراج والتحويل والتحميل](../الاستخراج-والتحويل-والتحميل/)، على الأقل لتلك الحقول.
- حين لا يستطيع الهدف تحويل البيانات، أو تكون حوسبته شحيحة ومشتركة مع أعباء عمل حساسة للكمون.
- حين تحتاج التحويلات منطقًا يعبّر عنه SQL بشكل ضعيف، مثل تحليل الصيغ الثنائية أو استدعاء نماذج تعلم الآلة صفًا بصف؛ فافعل ذلك قبل التحميل أو في محرك منفصل.
- حين تحتاج حداثة دون الثانية على البيانات المشتقة؛ استخدم [معالجة التدفقات](../معالجة-التدفقات/)، ربما بتحميل مخرجها في المستودع.
- حين تكون أحجام البيانات ضئيلة وتكفي بضعة عروض على نسخة تشغيلية متماثلة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُحفظ البيانات الخام، فلا تحتاج النماذج الجديدة والملء الرجعي إعادة استخراج | تعيش البيانات الخام، بما فيها الشخصية، الآن في الهدف ويجب حوكمتها |
| الاستيعاب عام وبسيط؛ ويعيش المنطق في مكان واحد | قد تنمو فواتير حوسبة المستودع بسرعة مع نماذج مهملة |
| التحويلات SQL، ذات إصدارات، ومراجَعة، ومختبرة | تصبح رسوم النماذج البيانية الكبيرة صعبة الفهم دون أدوات النسب |
| يستخدم محرك الهدف القابل للتوسع بدلًا من خادم منفصل | يربط كود التحويل بلهجة SQL لمنصة واحدة |
| يستطيع المحللون امتلاك منطق العمل وتغييره مباشرة | تنزل البيانات السيئة قبل فحصها، فيجب أن تحرس الاختبارات الأسواق |

التوتر المحوري بين المرونة والتحكم. يُبقي ELT كل الخيارات مفتوحة: البيانات الخام موجودة، ويستطيع أي أحد يعرف SQL البناء عليها. وذلك الانفتاح نفسه يعني أن بيانات خامًا، غير مُتحقق منها، وربما حساسة تجلس في منصتك التحليلية، وأن كود التحويل قد ينتشر. والجواب حفظ مرونة ELT مع إضافة بنية: وصول مقيد إلى المخططات الخام، ورسم نماذج بياني بطبقات، واختبارات تمنع الترقية، ومراقبة الكلفة لكل نموذج.

## ملاحظات التنفيذ

- **أبقِ المحمّلات بسيطة.** في اللحظة التي يبدأ فيها موصل بتطبيق قواعد العمل، يصبح لديك مكانان للبحث عن المنطق.
- **سجّل بيانات التحميل الوصفية.** يجعل عمودا `_source` و`_loaded_at` إزالة التكرار، وتصحيح الأخطاء، والنماذج التزايدية ممكنة.
- **أزل التكرار في التدريج.** كثيرًا ما تكون التحميلات مرة على الأقل؛ اختر أحدث إصدار لكل مفتاح في طبقة التدريج.
- **قيّد المخططات الخام.** لا ينبغي أن يقرأ `raw.*` إلا خط المعالجة وبضعة مهندسين؛ ويقرأ المستهلكون الأسواق.
- **استخدم النماذج التزايدية للجداول الكبيرة.** إعادة بناء جدول حقائق بمليار صف ليليًا إهدار؛ عالج الأقسام الجديدة فقط، وجدول إعادات بناء كاملة دورية.
- **اختبر قبل أن تبدّل.** ينبغي أن تمنع اختبارات التفرد، وعدم الفراغ، والمرجعية، والقيم المقبولة نموذجًا من استبدال الإصدار الحالي.
- **راقب الفاتورة.** وسم الاستعلامات لكل نموذج وراجع الأغلى بانتظام.

## استخدامات معروفة

- نشرت dbt (data build tool) نماذج ELT المبنية على SQL والخاضعة للتحكم في الإصدارات مع الاختبارات والتوثيق.
- تنفذ الموصلات المُدارة مثل Fivetran وAirbyte نصف الاستخراج والتحميل لمئات المصادر.
- المستودعات السحابية ومنها Snowflake وGoogle BigQuery وAmazon Redshift وDatabricks SQL أهداف ELT شائعة.
- توثّق Microsoft Fabric وAzure Synapse Analytics خطوط ELT تحمّل في بحيرة أو مستودع وتحوّل بـSQL أو Spark.

## أنماط ذات صلة

- [الاستخراج والتحويل والتحميل](../الاستخراج-والتحويل-والتحميل/): الترتيب الأصلي، الذي يحوّل قبل التحميل؛ اختره حين يجب ألا تصل البيانات الخام إلى الهدف.
- [معمارية الميداليات](../معمارية-الميداليات/): اصطلاح طبقات (برونزية، وفضية، وذهبية) لـELT على مستودعات البحيرات.
- [بحيرة البيانات](../بحيرة-البيانات/) و[مستودع بحيرة البيانات](../مستودع-بحيرة-البيانات/): أهداف ELT شائعة تخزّن البيانات الخام برخص.
- [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/): طريقة منخفضة الأثر لتغذية خطوة التحميل باستمرار.
- [المخطط النجمي](../المخطط-النجمي/): شكل شائع لنماذج أسواق ELT.
- [العرض المجسّد](../العرض-المجسّد/): ما يكونه كل نموذج ELT فعليًا، مجسّدًا داخل المستودع.
- [معالجة التدفقات](../معالجة-التدفقات/): البديل حين لا تكفي حداثة ELT الدفعي.

## المراجع وقراءات إضافية

- Joe Reis وMatt Housley، *Fundamentals of Data Engineering*، O'Reilly Media، 2022، الذي يقارن ETL وELT بعمق. <https://www.oreilly.com/library/view/fundamentals-of-data-engineering/9781098108298/>
- dbt Labs، «What is dbt?»، توثيق dbt. <https://docs.getdbt.com/docs/introduction>
- Microsoft، «Extract, transform, load (ETL)»، Azure Architecture Center، الذي يغطي ELT أيضًا. <https://learn.microsoft.com/en-us/azure/architecture/data-guide/relational-data/etl>
- Ralph Kimball وMargy Ross، *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*، الطبعة الثالثة، Wiley، 2013، لنمذجة طبقة الأسواق التي لا يزال ELT يعتمد عليها. <https://www.wiley.com/en-us/The+Data+Warehouse+Toolkit%3A+The+Definitive+Guide+to+Dimensional+Modeling%2C+3rd+Edition-p-9781118530801>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017، الفصل 10، «Batch Processing». <https://dataintensive.net/>
- ويكيبيديا، «Extract, load, transform». <https://en.wikipedia.org/wiki/Extract,_load,_transform>
- ويكيبيديا، «Extract, transform, load». <https://en.wikipedia.org/wiki/Extract,_transform,_load>
