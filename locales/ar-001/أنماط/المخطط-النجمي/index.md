---
title: المخطط النجمي
slug: المخطط-النجمي
category: data
kind: pattern
summary: نمذج البيانات التحليلية جدولَ حقائق مركزيًا من القياسات الرقمية تحيط به جداول أبعاد غير مطبَّعة تصفها، فتكون الاستعلامات ربطات بسيطة وتجميعات سريعة.
aliases:
  - المخطط النجمي
  - مخطط الربط النجمي
  - النموذج البُعدي
  - Star Schema
  - Star Join Schema
  - Dimensional Model
tags:
  - data-warehousing
  - dimensional-modeling
  - analytics
  - sql
related:
  - مخطط-ندفة-الثلج
  - البُعد-بطيء-التغير
  - إلغاء-التطبيع
  - قبو-البيانات
  - مستودع-بحيرة-البيانات
  - العرض-المجسّد
  - بحيرة-البيانات
---
# المخطط النجمي

## ملخص

ينظم المخطط النجمي البيانات التحليلية حول عمليات العمل. تحصل كل عملية، مثل مبيعات التجزئة أو الشحنات، على جدول حقائق صفوفه قياسات (الكمية، والمبلغ، والمدة) بحُبيبية مصرّح بها، زائد مفاتيح خارجية إلى جداول الأبعاد. وكل جدول بُعد (التاريخ، والمنتج، والمتجر، والعميل) عريض، ومسطح، وغير مطبَّع، يحمل السمات الوصفية التي يرشّح الناس بها ويجمّعون. ومرسومًا على سبورة، يجلس جدول الحقائق في الوسط والأبعاد حوله، كنجمة.

## أسماء أخرى

مخطط الربط النجمي (Star Join Schema)، والنموذج البُعدي (Dimensional Model). والنموذج البُعدي النهج الأوسع؛ والمخطط النجمي صورته المادية في قاعدة بيانات علائقية.

## الغرض

جعل البيانات التحليلية سهلة الفهم وسريعة الاستعلام بفصل القياسات عن السياق، وبتسطيح السياق في عدد صغير من الجداول العريضة المتوقعة.

## المشكلة

يستعلم محللو بائع تجزئة قاعدة بيانات الطلبات التشغيلية مباشرة. وللإجابة عن «الوحدات المباعة حسب فئة المنتج والمنطقة لكل أسبوع من الربع الماضي»، يربطون `orders` و`order_lines` و`products` و`product_subcategories` و`product_categories` و`stores` و`addresses` و`cities` و`regions` وتقويمًا محلي الصنع، أحد عشر جدولًا إجمالًا. ويكتب كل محلل الربطات بشكل مختلف قليلًا. ينسى أحدهم أن الطلبات الملغاة تبقى في `orders` بعلم حالة؛ ويعدّ آخر العناصر المرتجعة مرتين. وتنافس الاستعلامات حركة الدفع على قاعدة البيانات نفسها وتبطئها. ولوحتان ينبغي أن تتفقا تعرضان إيرادات مختلفة للأسبوع نفسه، ولا يستطيع أحد قول أيهما الصحيحة.

المخطط التشغيلي ليس خاطئًا. إنه في [الصورة الطبيعية الثالثة](https://en.wikipedia.org/wiki/Third_normal_form)، محسّن لكتابات صغيرة كثيرة متسقة. ويحتاج التحليل العكس: كتابات قليلة، ومسوح ضخمة، وبنية يستطيع مستخدم أعمال قراءتها.

## السياق والقوى المؤثرة

- **تمسح الاستعلامات التحليلية وتجمّع.** تقرأ ملايين الصفوف وتجمّعها حسب حفنة سمات.
- **يحتاج الناس فهم النموذج.** يؤدي المحللون، وأدوات ذكاء الأعمال (BI)، والآن مساعدو النماذج اللغوية أفضل مع بضعة جداول واضحة منها مع عشرات المطبَّعة.
- **الاتساق عبر التقارير مهم.** يجب أن تعني الإيرادات الشيء نفسه في كل لوحة.
- **لعمليات العمل قياسات وسياق طبيعيان.** للمبيعات مبالغ؛ وتحدث في تاريخ، وفي متجر، لمنتج، لعميل.
- **التخزين رخيص، والربطات والارتباك مكلفان.** تكرار «المشروبات» على كل صف منتج يكلّف قليلًا؛ والربط بخمسة جداول لإيجادها يكلّف كثيرًا.
- **يجب معالجة التاريخ.** تتغير السمات الوصفية مع الزمن.

## الحل

نمذج كل عملية عمل جدول حقائق واحدًا زائد الأبعاد التي تعطيه السياق.

- **صرّح بالحُبيبية أولًا.** قل بالضبط ما يمثله صف حقائق واحد، مثل «بند منتج واحد على إيصال مبيعات واحد». ويجب أن يكون كل قياس وبُعد صادقًا لتلك الحُبيبية.
- **جدول الحقائق**: ضيق وطويل. يحمل مفاتيح خارجية إلى كل بُعد ومقاييس رقمية، تجميعية جمعًا يُفضّل، مثل الكمية وصافي المبلغ. وقد يحمل أيضًا أبعادًا منحلّة، معرّفات مثل رقم الإيصال ليست لها سمات خاصة.
- **جداول الأبعاد**: عريضة وقصيرة. لكلٍّ منها [مفتاح بديل](https://en.wikipedia.org/wiki/Surrogate_key)، والمفتاح الطبيعي من المصدر، وكل سمة وصفية مسطحة في جدول واحد: اسم المنتج، والعلامة التجارية، والفئة الفرعية، والفئة، والقسم.
- **بُعد التاريخ**: صف بُعد لكل يوم تقويمي، يحمل الفترات المالية، والعطلات، وأسماء أيام الأسبوع، وأي شيء آخر يرشّح العمل به. يستبدل حساب التواريخ في كل استعلام.
- **الأبعاد الموحّدة**: أبعاد مشتركة عبر جداول الحقائق (جداول المنتج والتاريخ نفسها للمبيعات، والمخزون، والمرتجعات)، حتى يمكن مقارنة العمليات المختلفة بموثوقية.

تتبع الاستعلامات شكلًا واحدًا، الربط النجمي: رشّح الأبعاد، واربطها بالحقائق على المفاتيح البديلة، وجمّع حسب سمات الأبعاد، واجمع مقاييس الحقائق. وتتعرف قواعد بيانات كثيرة على هذا الشكل وتحسّنه.

تتغير الأبعاد مع الزمن؛ وكيف تسجّل ذلك مهمة تقنيات [البُعد بطيء التغير](../البُعد-بطيء-التغير/). وإن طبّعت الأبعاد بدلًا من ذلك في جداول فرعية (منتج إلى فئة فرعية إلى فئة)، فلديك [مخطط ندفة الثلج](../مخطط-ندفة-الثلج/): تكرار أقل، وربطات أكثر. والمخطط النجمي [إلغاء التطبيع](../إلغاء-التطبيع/) مقصود مطبق على جداول السياق فقط؛ وتبقى جداول الحقائق نحيلة.

## البنية

```mermaid
erDiagram
    FACT_SALES }o--|| DIM_DATE : date_key
    FACT_SALES }o--|| DIM_PRODUCT : product_key
    FACT_SALES }o--|| DIM_STORE : store_key
    FACT_SALES }o--|| DIM_CUSTOMER : customer_key
    FACT_SALES {
        int date_key FK
        int product_key FK
        int store_key FK
        int customer_key FK
        string receipt_number "degenerate dimension"
        int quantity
        int net_amount_cents
        int discount_cents
    }
    DIM_DATE {
        int date_key PK
        date full_date
        string day_of_week
        string fiscal_quarter
        boolean is_holiday
    }
    DIM_PRODUCT {
        int product_key PK
        string sku
        string product_name
        string brand
        string category
        string department
    }
    DIM_STORE {
        int store_key PK
        string store_code
        string city
        string region
    }
    DIM_CUSTOMER {
        int customer_key PK
        string customer_id
        string loyalty_tier
        string region
    }
```

يشير جدول الحقائق إلى كل بُعد بمفتاح عدد صحيح واحد. ولا تشير الأبعاد إلى بعضها. وكل سؤال بصورة «مقياس حسب سمة، مرشّح بسمة» يصبح جدول حقائق واحدًا زائد الأبعاد التي يحتاجها، لا سلسلة ربطات أبدًا.

## مثال

تحوّل مهمة ETL (الاستخراج والتحويل والتحميل) بنود الطلبات التشغيلية إلى صفوف حقائق. وعملها الرئيسي حل المفاتيح الطبيعية إلى مفاتيح بديلة وتعيين المراجع المفقودة إلى عضو «مجهول» حتى لا تُسقط أي حقيقة بصمت.

```typescript
interface OrderLine {
  receiptNumber: string;
  soldAt: Date;
  sku: string;
  storeCode: string;
  customerId: string | null; // anonymous checkouts have none
  quantity: number;
  unitPriceCents: number;
  discountCents: number;
}

interface SalesFact {
  dateKey: number;
  productKey: number;
  storeKey: number;
  customerKey: number;
  receiptNumber: string;
  quantity: number;
  netAmountCents: number;
  discountCents: number;
}

const UNKNOWN_MEMBER = -1; // every dimension has a row with this key

/** Date keys are yyyymmdd integers: readable, sortable, and stable. */
export function toDateKey(d: Date): number {
  return d.getUTCFullYear() * 10_000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
}

export class SalesFactBuilder {
  constructor(
    private readonly productKeys: ReadonlyMap<string, number>,
    private readonly storeKeys: ReadonlyMap<string, number>,
    private readonly customerKeys: ReadonlyMap<string, number>,
    private readonly onUnknown: (dimension: string, naturalKey: string) => void,
  ) {}

  build(line: OrderLine): SalesFact {
    return {
      dateKey: toDateKey(line.soldAt),
      productKey: this.lookup("product", this.productKeys, line.sku),
      storeKey: this.lookup("store", this.storeKeys, line.storeCode),
      customerKey: line.customerId
        ? this.lookup("customer", this.customerKeys, line.customerId)
        : UNKNOWN_MEMBER,
      receiptNumber: line.receiptNumber,
      quantity: line.quantity,
      netAmountCents: line.quantity * line.unitPriceCents - line.discountCents,
      discountCents: line.discountCents,
    };
  }

  private lookup(dimension: string, keys: ReadonlyMap<string, number>, naturalKey: string): number {
    const key = keys.get(naturalKey);
    if (key === undefined) {
      this.onUnknown(dimension, naturalKey); // flag for a data-quality report, do not drop the sale
      return UNKNOWN_MEMBER;
    }
    return key;
  }
}
```

في جانب القراءة، لكل تقرير الشكل نفسه. تبقي دالة استعلام صغيرة ذات أنواع الربط النجمي في مكان واحد وتتيح للمستدعين اختيار سمات التجميع من قائمة مسموح بها، ما يبقي أيضًا مدخلات المستخدمين خارج نص SQL.

```typescript
interface Db {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

const GROUPABLE = {
  category: "p.category",
  brand: "p.brand",
  region: "s.region",
  fiscalQuarter: "d.fiscal_quarter",
  dayOfWeek: "d.day_of_week",
  loyaltyTier: "c.loyalty_tier",
} as const;

type GroupBy = keyof typeof GROUPABLE;

export async function salesReport(
  db: Db,
  groupBy: GroupBy[],
  fromDate: Date,
  toDate: Date,
): Promise<Record<string, string | number>[]> {
  if (groupBy.length === 0) throw new Error("Choose at least one grouping");
  const select = groupBy.map((g) => `${GROUPABLE[g]} AS "${g}"`).join(", ");
  const group = groupBy.map((g) => GROUPABLE[g]).join(", ");

  return db.query(
    `SELECT ${select},
            SUM(f.quantity)          AS "units",
            SUM(f.net_amount_cents)  AS "netAmountCents",
            COUNT(DISTINCT f.receipt_number) AS "receipts"
     FROM fact_sales f
     JOIN dim_date d     ON d.date_key = f.date_key
     JOIN dim_product p  ON p.product_key = f.product_key
     JOIN dim_store s    ON s.store_key = f.store_key
     JOIN dim_customer c ON c.customer_key = f.customer_key
     WHERE d.full_date >= $1 AND d.full_date < $2
     GROUP BY ${group}
     ORDER BY ${group}`,
    [fromDate, toDate],
  );
}

// "Units and revenue by category and region for each fiscal quarter of 2025"
declare const warehouse: Db;
const rows = await salesReport(
  warehouse,
  ["fiscalQuarter", "category", "region"],
  new Date("2025-01-01"),
  new Date("2026-01-01"),
);
console.table(rows);
```

السؤال الأصلي ذو الأحد عشر جدولًا الآن أربع ربطات يكتبها كل محلل بالطريقة نفسها. وتُعالج الطلبات الملغاة والمرتجعات مرة، في مهمة ETL، بتعريف حُبيبية جدول الحقائق ومقاييسه، بدلًا من كل استعلام.

## متى تستخدمه

- حين تبني مستودع بيانات، أو سوق بيانات، أو طبقة دلالية للتقارير والتحليل.
- حين يقطّع المستخدمون القياسات نفسها بسمات وصفية كثيرة ويحتاجون أن تكون الأجوبة متسقة عبر الأدوات.
- حين ستستعلم أدوات ذكاء الأعمال، مثل Power BI أو Tableau أو Looker، البيانات؛ فهي مصممة حول جداول الحقائق والأبعاد.
- حين تتشارك عدة عمليات عمل السياق (المنتج، والعميل، والتاريخ) وينبغي أن تكون قابلة للمقارنة عبر الأبعاد الموحّدة.
- حين تريد أداء الاستعلام من محرك عمودي: الربطات النجمية على جدول حقائق [عمودي التوجه](https://en.wikipedia.org/wiki/Column-oriented_DBMS) أفضل ما تفعله هذه المحركات.

## متى لا تستخدمه

- لنظام السجل التشغيلي. تحتاج معالجة المعاملات جداول مطبَّعة، وقيودًا، وكتابات صغيرة، لا أبعادًا عريضة غير مطبَّعة.
- حين تحتاج طبقة تكامل قابلة للتدقيق وفية للمصدر تمتص تغييرات المصدر المتكررة. فـ[قبو البيانات](../قبو-البيانات/) أو منطقة خام في [بحيرة البيانات](../بحيرة-البيانات/) أنسب، مع بناء النجوم لاحقًا.
- حين تكون الأبعاد ضخمة، وعميقة التدرج، ومشتركة عبر فرق كثيرة بضغط تخزين. فقد يكون [مخطط ندفة الثلج](../مخطط-ندفة-الثلج/) أسهل صيانة، بكلفة ربطات أكثر.
- حين يكون عبء العمل علم بيانات استكشافيًا على أحداث خام، ولا توجد بعد عملية عمل أو حُبيبية مستقرة.
- حين يكون جواب واحد محسوب مسبقًا كل ما تحتاجه. فقد يكون [العرض المجسّد](../العرض-المجسّد/) على المصدر أرخص من نموذج بُعدي كامل.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| استعلامات بسيطة متوقعة: ترتبط الحقائق بالأبعاد على مفتاح واحد لكلٍّ منها | قيم سمات زائدة في الأبعاد، وETL لإبقائها متسقة |
| سهل الفهم لمستخدمي الأعمال وأدوات ذكاء الأعمال | عمل نمذجة مسبق: يجب الاتفاق على الحُبيبية، والمقاييس، والأبعاد الموحّدة |
| تجميع سريع، خاصة على المحركات العمودية | أقل مرونة للأسئلة خارج العمليات المنمذجة |
| تعريف واحد لكل مقياس، يُطبق مرة في التحميل | تحتاج علاقات متعدد إلى متعدد جداول جسور، تعقّد النجمة |
| تتيح الأبعاد الموحّدة مقارنة العمليات المختلفة | يتطلب التاريخ في الأبعاد تقنيات الأبعاد بطيئة التغير |

التوتر المحوري بين سهولة الاستخدام والمرونة. يخبز المخطط النجمي معنى العمل في بنيته: الحُبيبية، والمقاييس، وتدرجات السمات. وهذا بالضبط ما يجعله سهل الاستعلام وصعب سوء الاستخدام، وأيضًا ما يجعله أبطأ في التغيير حين يطرح العمل سؤالًا لم يتوقعه النموذج. احسمه بنمذجة عملية عمل واحدة في كل مرة، بأدق حُبيبية تستطيع تحملها، حتى تكون الأسئلة الجديدة عادةً تجميعات جديدة على حقائق موجودة لا نماذج جديدة.

## ملاحظات التنفيذ

- **اختر أدق حُبيبية.** تستطيع دائمًا تجميع جدول حقائق مفصّل؛ ولا تستطيع أبدًا تفكيك مجمّع.
- **فضّل المقاييس التجميعية جمعًا.** خزّن الكميات والمبالغ التي تُجمع عبر كل الأبعاد. وخزّن النسب بسطًا ومقامًا، واحسب النسبة وقت الاستعلام.
- **ضمّن دائمًا عضوًا مجهولًا.** يمنع مفتاح مثل -1 بسمات «Unknown» في كل بُعد الحقائق من الاختفاء في الربطات الداخلية.
- **ابنِ بُعد تاريخ حقيقيًا.** ولّد صفًا لكل يوم لعقود، بالتقاويم المالية والعطلات. إنه صغير ويسدد ثمنه في كل تقرير.
- **استخدم مفاتيح بديلة.** تعزل المستودع عن تغييرات المفاتيح الطبيعية وتجعل النوع 2 من [البُعد بطيء التغير](../البُعد-بطيء-التغير/) ممكنًا.
- **وحّد الأبعاد مبكرًا.** الاتفاق على بُعد منتج واحد عبر المبيعات، والمخزون، والمرتجعات محادثة حوكمة؛ أجرِها قبل أن تبني ثلاثة فرق ثلاث نسخ.
- **خطط للمجاميع.** للحقائق الكبيرة جدًا، تجيب جداول المجاميع أو العروض المجسّدة بحُبيبيات أخشن (أسبوع حسب فئة حسب منطقة) عن الأسئلة الشائعة فورًا.

## استخدامات معروفة

- توصي Microsoft بالمخططات النجمية أساسًا للنماذج الدلالية في Power BI.
- تقنيات النمذجة البُعدية لدى Kimball Group، المبنية على المخططات النجمية، أساس حصة كبيرة من مستودعات بيانات المؤسسات.
- تُنمذج قواعد البيانات التحليلية مثل Snowflake وAmazon Redshift وGoogle BigQuery وMicrosoft Fabric عادةً بمخططات نجمية لأعباء عمل ذكاء الأعمال.
- يستخدم معيار دعم القرار TPC-DS مخططًا بُعديًا بأسلوب ندفة الثلج بعدة جداول حقائق، قريب وثيق.

## أنماط ذات صلة

- [مخطط ندفة الثلج](../مخطط-ندفة-الثلج/): يطبّع الأبعاد في تدرجات؛ قيم زائدة أقل، وربطات أكثر.
- [البُعد بطيء التغير](../البُعد-بطيء-التغير/): تقنيات لمعالجة التغييرات في سمات الأبعاد مع الزمن.
- [إلغاء التطبيع](../إلغاء-التطبيع/): التقنية العامة التي يطبقها المخطط النجمي على أبعاده.
- [قبو البيانات](../قبو-البيانات/): نموذج طبقة تكامل كثيرًا ما يغذي المخططات النجمية لاحقًا.
- [مستودع بحيرة البيانات](../مستودع-بحيرة-البيانات/): منصة حديثة شائعة تُبنى عليها المخططات النجمية فوق صيغ الجداول المفتوحة.
- [بحيرة البيانات](../بحيرة-البيانات/): تخزين خام كثيرًا ما تُشتق منه المخططات النجمية.
- [العرض المجسّد](../العرض-المجسّد/): مجاميع محسوبة مسبقًا على مخطط نجمي، أو بديل أخف عنه.

## المراجع وقراءات إضافية

- Ralph Kimball وMargy Ross، *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*، الطبعة الثالثة، Wiley، 2013. <https://www.wiley.com/en-us/The+Data+Warehouse+Toolkit%3A+The+Definitive+Guide+to+Dimensional+Modeling%2C+3rd+Edition-p-9781118530801>
- Kimball Group، «Star Schema OLAP Cube»، Kimball Dimensional Modeling Techniques. <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/star-schema-olap-cube/>
- Kimball Group، «Dimensional Modeling Techniques». <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/>
- Microsoft، «Understand star schema and the importance for Power BI». <https://learn.microsoft.com/en-us/power-bi/guidance/star-schema>
- Ralph Kimball وMargy Ross وWarren Thornthwaite وJoy Mundy وBob Becker، *The Data Warehouse Lifecycle Toolkit*، الطبعة الثانية، Wiley، 2008.
- Christopher Adamson، *Star Schema: The Complete Reference*، McGraw-Hill، 2010.
- ويكيبيديا، «Star schema». <https://en.wikipedia.org/wiki/Star_schema>
- ويكيبيديا، «Dimensional modeling». <https://en.wikipedia.org/wiki/Dimensional_modeling>
