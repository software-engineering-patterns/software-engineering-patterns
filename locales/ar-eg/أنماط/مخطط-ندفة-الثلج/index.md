---
title: مخطط ندفة الثلج
slug: مخطط-ندفة-الثلج
category: data
kind: pattern
summary: نموذج بُعدي تُطبَّع جداول أبعاده في سلاسل من جداول بحث أصغر، مقايضًا صيانة أبسط وتكرارًا أقل بربطات أكثر وقت الاستعلام.
aliases:
  - مخطط ندفة الثلج
  - نموذج ندفة الثلج
  - الأبعاد المندفّة
  - Snowflake Schema
  - Snowflake model
  - Snowflaked dimensions
tags:
  - data-warehousing
  - dimensional-modeling
  - analytics
  - normalization
related:
  - المخطط-النجمي
  - البُعد-بطيء-التغير
  - إلغاء-التطبيع
  - قبو-البيانات
  - الاستخراج-والتحويل-والتحميل
  - العرض-المجسّد
  - معمارية-الميداليات
---
# مخطط ندفة الثلج

## ملخص

مخطط ندفة الثلج [المخطط النجمي](../المخطط-النجمي/) طُبّعت جداول أبعاده. فبدلًا من بُعد `product` عريض واحد يكرر الفئة الفرعية والفئة على كل صف، يشير صف المنتج إلى صف فئة فرعية، يشير إلى صف فئة. ومرسومةً على سبورة، تبدو سلاسل الأبعاد المتفرعة حول جدول الحقائق المركزي كندفة ثلج، ومن هنا جاء الاسم.

## أسماء أخرى

نموذج ندفة الثلج؛ والأبعاد المندفّة (snowflaked dimensions). ويسمي Ralph Kimball فعل تطبيع بُعد «التندّف» (snowflaking)، والجدول الجانبي المفرد المطبَّع عمدًا المتدلي من بُعد «المِجداف» (outrigger).

## الغرض

إزالة التكرار من جداول الأبعاد في [نموذج بُعدي](https://en.wikipedia.org/wiki/Dimensional_modeling) حتى تُخزّن كل سمة وصفية، مثل اسم فئة أو مدير منطقة، مرة وتُغيّر في مكان واحد، مع إبقاء جدول الحقائق وحُبيبيته تمامًا كما سيكونان في مخطط نجمي.

## المشكلة

تخيّل سوق مبيعات لبائع تجزئة بـ400,000 منتج، و2,000 متجر، وبضعة مليارات من بنود المبيعات. بُعد المنتج في مخطط نجمي جدول عريض واحد: SKU، واسم المنتج، والعلامة التجارية، والفئة الفرعية، ومشتري الفئة الفرعية، والفئة، وهدف هامش الفئة، والقسم، وهكذا. ويكرر بُعد المتجر المدينة، والولاية، والمنطقة، ومدير المنطقة، والبلد على كل صف متجر.

ينجح ذلك حتى يعيد العمل التنظيم. يدمج التسويق فئتين ويعيد تعيين 60,000 منتج. وتحصل منطقة على مدير جديد. وفي البُعد العريض، كل واحد من تلك التغييرات تحديث جماعي عبر عشرات آلاف الصفوف، وإن حدّثت مهمة التحميل نصفها قبل أن تخفق، تختلف التقارير لفترة وجيزة حول أي فئة ينتمي إليها منتج. وتُنسخ سمات الفئة نفسها في سوق ثانٍ للمخزون، وتنجرف النسختان.

ويأتي ضغط منفصل من جانب المصدر. كتالوج المنتجات في النظام التشغيلي مطبَّع أصلًا: المنتجات، والفئات الفرعية، والفئات، والأقسام جداول منفصلة بمفاتيحها ومالكيها. وتسطيحها في بُعد واحد يعني كتابة منطق تحويل وصيانته، والفريق المسؤول عن المستودع يفضّل عكس تدرج المصدر على إعادة اختراعه.

## السياق والقوى المؤثرة

- **التكرار مقابل كلفة الربط.** يكرر البُعد المسطح سمات التدرج على كل صف؛ ويخزّنها المطبَّع مرة لكنه يكلّف ربطًا لكل مستوى تدرج وقت الاستعلام.
- **شذوذات التحديث.** يوجد [تطبيع قواعد البيانات](https://en.wikipedia.org/wiki/Database_normalization) لمنع حقيقة واحدة من التخزين في عدة أماكن قد تختلف. والأبعاد العريضة تعيد إدخال ذلك الخطر.
- **التخزين رخيص؛ والأبعاد صغيرة.** في معظم المستودعات جدول الحقائق أكبر بمراتب عشرية من كل الأبعاد مجتمعة، فالمساحة الموفرة بتطبيع الأبعاد تافهة عادةً.
- **يريد مستخدمو الأعمال وأدوات ذكاء الأعمال نماذج بسيطة.** يتصرف المحللون الذين يكتبون SQL، والطبقات الدلالية في أدوات مثل Power BI، أفضل حين يكون كل بُعد جدولًا واحدًا مربوطًا مباشرة بالحقائق.
- **التدرجات المشتركة.** يُعاد استخدام بعض التدرجات (الجغرافيا، والتقويم، والتنظيم) عبر عدة أبعاد وأسواق؛ وإبقاؤها في جدول واحد يعطيها مالكًا واحدًا.
- **الأبعاد الكبيرة جدًا أو المتقلبة.** قد يستفيد بُعد عملاء بعشرات ملايين الصفوف وفئة ديموغرافية متكررة التغير من فصل الجزء المتقلب.

## الحل

أبقِ جدول الحقائق تمامًا كما في مخطط نجمي: صف لكل حدث عمل بحُبيبية مصرّح بها، ومقاييس رقمية، ومفاتيح خارجية إلى الأبعاد. ثم طبّع بعض الأبعاد أو كلها، عادةً إلى [الصورة الطبيعية الثالثة](https://en.wikipedia.org/wiki/Third_normal_form)، على طول تدرجاتها الطبيعية. يصبح كل مستوى من التدرج جدوله الخاص بـ[مفتاح بديل](https://en.wikipedia.org/wiki/Surrogate_key)، ويحمل كل مستوى أدنى مفتاحًا خارجيًا إلى المستوى الأعلى.

المشاركون:

- **جدول الحقائق**: مقاييس بحُبيبية ثابتة، بمفاتيح خارجية إلى أدنى مستوى من كل بُعد.
- **جدول البُعد الأساسي**: صف البُعد الذي تشير إليه الحقيقة، مثل `dim_product` أو `dim_store`.
- **جداول التدرج**: جدول لكل مستوى تدرج (`dim_subcategory` و`dim_category` و`dim_city` و`dim_region`)، يشير إليه المستوى الأدنى.
- **المحمّل**: خطوة [الاستخراج والتحويل والتحميل](../الاستخراج-والتحويل-والتحميل/) التي تحل كل صف تدرج أو تنشئه قبل إدراج صف البُعد الأساسي، حتى توجد المفاتيح من الأعلى للأسفل.
- **عروض التقديم** (اختيارية لكن موصى بها): عروض أو [العرض المجسّد](../العرض-المجسّد/) تربط كل سلسلة عائدةً في بُعد مسطح نجمي الشكل للمحللين.

عمليًا، قليل من الفرق يندّف كل شيء. والصورة الشائعة القابلة للدفاع التندّف الجزئي: أبقِ معظم الأبعاد مسطحة وطبّع فقط تدرجًا مشتركًا أو كبيرًا جدًا في مِجداف.

## البنية

```mermaid
erDiagram
    FACT_SALES }o--|| DIM_DATE : "sold on"
    FACT_SALES }o--|| DIM_PRODUCT : "for"
    FACT_SALES }o--|| DIM_STORE : "at"
    DIM_PRODUCT }o--|| DIM_SUBCATEGORY : "belongs to"
    DIM_SUBCATEGORY }o--|| DIM_CATEGORY : "belongs to"
    DIM_STORE }o--|| DIM_CITY : "located in"
    DIM_CITY }o--|| DIM_REGION : "part of"
    FACT_SALES {
        int date_key
        int product_key
        int store_key
        int quantity
        decimal net_amount
    }
    DIM_PRODUCT {
        int product_key
        string sku
        string name
        int subcategory_key
    }
    DIM_CATEGORY {
        int category_key
        string name
        decimal margin_target
    }
```

جدول الحقائق في المركز دون تغيير عن مخطط نجمي. ويبقى بُعد التاريخ مسطحًا لأن سمات التقويم لا تتغير أبدًا ورخيصة التكرار. والمنتج والمتجر مندفّان: يجب أن يمشي استعلام يجمّع المبيعات حسب الفئة من الحقائق إلى المنتج إلى الفئة الفرعية إلى الفئة، ثلاث ربطات حيث سيحتاج مخطط نجمي واحدة. وتغيير هدف هامش فئة تحديث صف واحد.

## مثال

تُظهر TypeScript أدناه الجانبين المهمين: محمّلًا يندّف صفوف المنتجات الواردة من نظام الكتالوج، حالًّا كل مستوى تدرج من الأعلى للأسفل، ومساعد استعلام ينتج سلسلة الربطات لتقرير مبيعات على مستوى الفئة. وتقف واجهة `Sql` مكان أي عميل بأسلوب PostgreSQL.

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
}

interface CatalogProduct {
  sku: string;
  name: string;
  brand: string;
  subcategory: string;
  category: string;
  categoryMarginTarget: number;
}

class ProductDimensionLoader {
  // Caches natural key -> surrogate key for the duration of one load.
  private readonly categoryKeys = new Map<string, number>();
  private readonly subcategoryKeys = new Map<string, number>();

  constructor(private readonly db: Sql) {}

  async load(products: readonly CatalogProduct[]): Promise<number> {
    let loaded = 0;
    for (const p of products) {
      const categoryKey = await this.categoryKey(p.category, p.categoryMarginTarget);
      const subcategoryKey = await this.subcategoryKey(p.subcategory, categoryKey);
      await this.db.query(
        `INSERT INTO dim_product (sku, name, brand, subcategory_key)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (sku) DO UPDATE
           SET name = EXCLUDED.name,
               brand = EXCLUDED.brand,
               subcategory_key = EXCLUDED.subcategory_key`,
        [p.sku, p.name, p.brand, subcategoryKey],
      );
      loaded++;
    }
    return loaded;
  }

  private async categoryKey(name: string, marginTarget: number): Promise<number> {
    const cached = this.categoryKeys.get(name);
    if (cached !== undefined) return cached;
    const [row] = await this.db.query<{ category_key: number }>(
      `INSERT INTO dim_category (name, margin_target) VALUES ($1, $2)
       ON CONFLICT (name) DO UPDATE SET margin_target = EXCLUDED.margin_target
       RETURNING category_key`,
      [name, marginTarget],
    );
    if (!row) throw new Error(`could not resolve category ${name}`);
    this.categoryKeys.set(name, row.category_key);
    return row.category_key;
  }

  private async subcategoryKey(name: string, categoryKey: number): Promise<number> {
    const cacheKey = `${categoryKey}/${name}`;
    const cached = this.subcategoryKeys.get(cacheKey);
    if (cached !== undefined) return cached;
    const [row] = await this.db.query<{ subcategory_key: number }>(
      `INSERT INTO dim_subcategory (name, category_key) VALUES ($1, $2)
       ON CONFLICT (name, category_key) DO UPDATE SET name = EXCLUDED.name
       RETURNING subcategory_key`,
      [name, categoryKey],
    );
    if (!row) throw new Error(`could not resolve subcategory ${name}`);
    this.subcategoryKeys.set(cacheKey, row.subcategory_key);
    return row.subcategory_key;
  }
}

interface CategorySales {
  category: string;
  region: string;
  net_amount: string; // numeric columns arrive as strings from most drivers
}

async function salesByCategoryAndRegion(db: Sql, fromDate: string, toDate: string) {
  return db.query<CategorySales>(
    `SELECT c.name AS category, r.name AS region, SUM(f.net_amount) AS net_amount
     FROM fact_sales f
     JOIN dim_date d         ON d.date_key = f.date_key
     JOIN dim_product p      ON p.product_key = f.product_key
     JOIN dim_subcategory sc ON sc.subcategory_key = p.subcategory_key
     JOIN dim_category c     ON c.category_key = sc.category_key
     JOIN dim_store s        ON s.store_key = f.store_key
     JOIN dim_city ci        ON ci.city_key = s.city_key
     JOIN dim_region r       ON r.region_key = ci.region_key
     WHERE d.calendar_date BETWEEN $1 AND $2
     GROUP BY c.name, r.name
     ORDER BY net_amount DESC`,
    [fromDate, toDate],
  );
}

// Usage: nightly load, then a report.
async function nightly(db: Sql, catalog: () => Promise<CatalogProduct[]>) {
  const loader = new ProductDimensionLoader(db);
  const count = await loader.load(await catalog());
  console.log(`loaded ${count} products`);

  const rows = await salesByCategoryAndRegion(db, "2026-11-01", "2026-11-30");
  for (const r of rows) console.log(r.category, r.region, Number(r.net_amount).toFixed(2));
}
```

لاحظ الكلفة في الجانبين. يجب أن ينشئ المحمّل الآباء قبل الأبناء ويخزّن مفاتيحها مؤقتًا، وهو ما لا يحتاجه البُعد المسطح أبدًا. ويحتاج التقرير سبع ربطات؛ ويحتاج استعلام المخطط النجمي المكافئ ثلاثًا. والفائدة مرئية بالقدر نفسه: حين يغيّر التسويق هدف هامش فئة، يتغير صف واحد في `dim_category` ويرثه كل منتج.

## متى تستخدمه

- حين يتشارك تدرجًا عدة أبعاد أو أسواق (الجغرافيا المستخدمة في أبعاد المتجر، والعميل، والمورد) وتريد مالكًا واحدًا ونسخة واحدة.
- حين يكون بُعد كبيرًا جدًا وتتغير مجموعة صغيرة من سماته كثيرًا؛ ففصل تلك السمات في مِجداف يمنع تاريخ [البُعد بطيء التغير](../البُعد-بطيء-التغير/) من مضاعفة الجدول الكبير.
- حين يكون محرك مستودعك أو أداة OLAP لديك مصممًا حول التدرجات المطبَّعة، ويسطّحها مكعبه أو طبقته الدلالية للمستخدمين على أي حال.
- حين تكشف عروضًا مسطحة للمحللين وتبقي الجداول المندفّة طبقة داخلية صديقة للتكامل.
- حين يحرر الناس سمات التدرج (مثلًا فريق تخطيط يصون أهداف الفئات) ويجب أن تتغير باتساق وفورًا.

## متى لا تستخدمه

- حين يستعلم المحللون وأدوات ذكاء الأعمال الجداول مباشرة. فالربطات الإضافية تجعل SQL أصعب كتابةً، وأسهل خطأً، وأصعب نمذجةً على الأدوات.
- حين يكون الهدف الرئيسي سرعة الاستعلام على مستودع عمودي. تعالج المحركات الحديثة أعمدة الأبعاد العريضة المتكررة بكفاءة عالية جدًا عبر الضغط، فالتكرار الذي تزيله لا يكلّف شيئًا تقريبًا.
- حين يكون الدافع الوحيد توفير المساحة. فالأبعاد صغيرة بجوار الحقائق؛ ونادرًا ما تهم المدخرات.
- حين تكون تدرجاتك ممزقة أو يتغير شكلها (منتجات تتخطى مستوى فئة فرعية). فجداول المستويات الجامدة تناسبها بشكل ضعيف؛ وجدول جسر أو عمود مسار مسطح أفضل عادةً.
- حين تحتاج تاريخًا عبر التدرج كله. فتتبع تغييرات النوع 2 في كل مستوى من ندفة الثلج يجعل الربطات عند نقطة زمنية أصعب بكثير منها في بُعد مسطح.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُخزّن كل سمة تدرج مرة، فالتحديثات أحادية الصف ومتسقة | ربطات أكثر لكل استعلام، وطرق أكثر لكتابة ربط خاطئ |
| يعكس الأنظمة المصدر المطبَّعة، مبسطًا بعض التحميلات |  يجب أن تحترم التحميلات ترتيب الأب قبل الابن وتحل المفاتيح مستوى بمستوى |
| تحصل التدرجات المشتركة على مالك واحد عبر الأسواق | أصعب فهمًا على مستخدمي الأعمال والطبقات الدلالية لذكاء الأعمال |
| جداول أبعاد أصغر | مدخرات المساحة تافهة عادةً بجوار جداول الحقائق |
| يمكن عزل السمات المتقلبة في مجاديف | يتعقد التاريخ عند نقطة زمنية عبر عدة مستويات |

التوتر المحوري بين السلامة التي يشتريها التطبيع وسهولة الاستخدام التي توجد النمذجة البُعدية لتوفيرها. نصيحة Kimball الطويلة الأمد مقاومة التندّف لأن النموذج البُعدي ليستعلمه الناس، وتجعل المحركات العمودية الحديثة حجة الأداء لتطبيع الأبعاد ضعيفة. طبّع حين تكون لتدرج محدد مشكلة ملكية أو إدارة تغيير حقيقية، وأخفِ النتيجة خلف عروض مسطحة حتى يبقى النموذج الذي يراه المستخدمون نجمة.

## ملاحظات التنفيذ

- **اندف جزئيًا.** طبّع التدرج أو التدرجين اللذين يبررانه؛ ودع التاريخ، وجداول الرموز الصغيرة، والأبعاد الخردة مسطحة.
- **انشر عروضًا مسطحة.** أنشئ عرضًا أو عرضًا مجسّدًا لكل بُعد يربط السلسلة عائدةً معًا. ووجّه أدوات ذكاء الأعمال إلى تلك العروض.
- **حمّل من الأعلى للأسفل، وافهرس من الأسفل للأعلى.** أدرج أو حدّث مستويات الآباء أولًا، وخزّن مفاتيحها البديلة مؤقتًا للدفعة، وعندها فقط أدرج الأبناء. اجعل كل خطوة بلا أثر للتكرار حتى تكون إعادة التشغيل بعد إخفاق آمنة.
- **انتبه لدلالات التاريخ.** إن انتقلت فئة فرعية إلى فئة جديدة وأردت تقارير «كما كان»، فقرر هل يعيش التاريخ على البُعد الأساسي (النوع 2 على المنتج) أم على جدول التدرج. والخلط بينهما مصدر شائع للعدّ المزدوج.
- **افحص المحسِّن.** تتعرف معظم المستودعات على الربطات النجمية وتحسّنها؛ افحص خطط الاستعلام لسلاسل ندفة الثلج، خاصة على المحركات بلا إعادة ترتيب جيدة للربطات.
- **اختبر بإجماليات معروفة.** يحوّل صف تدرج مفقود الربط الداخلي إلى حقائق مُسقطة بصمت. سوِّ إجماليات الحقائق بربطات ندفة الثلج وبدونها في اختبارات آلية.

## استخدامات معروفة

- مخطط ندفة الثلج خيار قياسي في محركات OLAP العلائقية (ROLAP)؛ وتدعم النماذج متعددة الأبعاد في Microsoft SQL Server Analysis Services أبعادًا مبنية من عدة جداول ذات صلة.
- تشغّل منصات مستودعات البيانات مثل Snowflake وAmazon Redshift وGoogle BigQuery وAzure Synapse Analytics كلها مخططات ندفة الثلج، مع أن توثيقها يوجّه المستخدمين عمومًا نحو المخططات النجمية لأعباء عمل ذكاء الأعمال.
- تصف إرشادات Microsoft لـPower BI أبعاد ندفة الثلج وتوصي بتسطيحها في جداول نموذج مفردة للتقارير.

## أنماط ذات صلة

- [المخطط النجمي](../المخطط-النجمي/): نقطة البداية غير المطبَّعة؛ وندفة الثلج نجمة بعض أبعادها مطبَّعة.
- [إلغاء التطبيع](../إلغاء-التطبيع/): الحركة المعاكسة، التي تطبقها عروض التقديم لتحويل ندفة الثلج عائدةً إلى نجمة.
- [البُعد بطيء التغير](../البُعد-بطيء-التغير/): تتبع التاريخ الذي يصبح أصعب حين يمتد بُعد عبر عدة جداول.
- [قبو البيانات](../قبو-البيانات/): نموذج مستودع مطبَّع آخر، يهدف إلى التكامل وقابلية التدقيق بدلًا من الاستعلام.
- [الاستخراج والتحويل والتحميل](../الاستخراج-والتحويل-والتحميل/): عملية التحميل التي يجب أن تحل مفاتيح التدرج بالترتيب.
- [العرض المجسّد](../العرض-المجسّد/): طريقة لتقديم أبعاد مسطحة دون التخلي عن التخزين المطبَّع.
- [معمارية الميداليات](../معمارية-الميداليات/): في مستودع بحيرة البيانات، تعيش أسواق النجمة أو ندفة الثلج عادةً في الطبقة الذهبية.

## المراجع وقراءات إضافية

- Ralph Kimball وMargy Ross، *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*، الطبعة الثالثة، Wiley، 2013. <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/books/data-warehouse-dw-toolkit/>
- Kimball Group، «Snowflaked Dimensions»، Dimensional Modeling Techniques. <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/snowflake-dimension/>
- Kimball Group، «Outrigger Dimensions»، Dimensional Modeling Techniques. <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/outrigger-dimension/>
- W. H. Inmon، *Building the Data Warehouse*، الطبعة الرابعة، Wiley، 2005. <https://www.wiley.com/en-us/Building+the+Data+Warehouse%2C+4th+Edition-p-9780764599446>
- Microsoft، «Understand star schema and the importance for Power BI»، Microsoft Learn. <https://learn.microsoft.com/en-us/power-bi/guidance/star-schema>
- ويكيبيديا، «Snowflake schema». <https://en.wikipedia.org/wiki/Snowflake_schema>
- ويكيبيديا، «Star schema». <https://en.wikipedia.org/wiki/Star_schema>
- Joe Reis وMatt Housley، *Fundamentals of Data Engineering*، O'Reilly، 2022. يقارن الفصل 8 نمذجة Inmon وKimball وData Vault.
