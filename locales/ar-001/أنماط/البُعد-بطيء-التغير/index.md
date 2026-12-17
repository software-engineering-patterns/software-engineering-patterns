---
title: البُعد بطيء التغير
slug: البُعد-بطيء-التغير
category: data
kind: pattern
summary: قرر، سمةً سمة، كيف يعالج بُعد في مستودع البيانات التغييرات في البيانات الوصفية، من الكتابة فوق القيمة إلى حفظ صف جديد ذي إصدار بتواريخ نفاذ.
aliases:
  - البُعد بطيء التغير
  - SCD
  - بُعد النوع 2
  - Slowly Changing Dimension
  - Type 2 Dimension
tags:
  - data-warehousing
  - dimensional-modeling
  - analytics
  - history
related:
  - المخطط-النجمي
  - مخطط-ندفة-الثلج
  - الجدول-الزمني
  - البيانات-ثنائية-الزمن
  - التقاط-تغيّر-البيانات
  - قبو-البيانات
  - مستودع-بحيرة-البيانات
---
# البُعد بطيء التغير

## ملخص

في مستودع بيانات بُعدي، توصف الحقائق (المبيعات، والشحنات، والنقرات) بالأبعاد (العميل، والمنتج، والمتجر). وتتغير تلك الأوصاف: ينتقل العملاء، وتُعاد تصنيف المنتجات، ويتغير مديرو المتاجر. والبُعد بطيء التغير (SCD) بُعد صُممت صفوفه عمدًا لمعالجة مثل هذه التغييرات بطريقة مختارة. وأشهر التقنيات النوع 1 (الكتابة فوق السمة)، والنوع 2 (إضافة إصدار صف جديد بتواريخ نفاذ ومفتاح بديل جديد)، والنوع 3 (حفظ القيمة السابقة في عمود إضافي).

## أسماء أخرى

SCD. وعمليًا كثيرًا ما يقول الناس «بُعد النوع 2» قاصدين بُعدًا يحفظ التاريخ كاملًا، لأن النوع 2 أشيع تقنية تاريخية بفارق كبير.

## الغرض

جعل النتائج التحليلية صادقة بشأن الزمن، حتى يُبلغ عن كل حقيقة مقابل السياق الوصفي الذي كان صحيحًا حين حدثت الحقيقة، أو مقابل سياق اليوم، وفق خيار مقصود لكل سمة.

## المشكلة

لمستودع بائع تجزئة [جدول حقائق](https://en.wikipedia.org/wiki/Fact_table) للمبيعات و[بُعد](https://en.wikipedia.org/wiki/Dimension_(data_warehouse)) للعملاء بسمات مثل الاسم، والبريد الإلكتروني، والمدينة، ومنطقة المبيعات، وفئة الولاء. ويطرح مدير إقليمي سؤالًا بسيطًا: «كم باعت منطقة الغرب العام الماضي؟»

عاش العميل 8812 في دنفر (منطقة الغرب) حتى يوليو ثم انتقل إلى شيكاغو (المنطقة الوسطى). وكتب التحميل الليلي من نظام إدارة علاقات العملاء (CRM) ببساطة فوق مدينته ومنطقته. والآن تظهر كل مشترياته، بما فيها الأشهر الثمانية التي قضاها في دنفر، تحت المنطقة الوسطى. وتنخفض أرقام منطقة الغرب للعام الماضي كلما انتقل عميل بعيدًا، وتنمو أرقام الوسطى. وتتغير أرقام العام الماضي حسب وقت تشغيل التقرير، ولا يستطيع أحد إعادة إنتاج الأرقام التي عُرضت في اجتماع مجلس الإدارة.

والخطأ المقابل حقيقي بالقدر نفسه. حين يصلح عميل خطأً إملائيًا في بريده الإلكتروني، لا أحد يريد إصدارًا جديدًا من تاريخه؛ كان دائمًا العميل نفسه بالبريد نفسه. وحين يعيد التسويق تسمية فئة الولاء «Gold» إلى «Premier»، فهم على الأرجح يريدون أن يُظهر كل التاريخ الاسم الجديد.

فالسؤال ليس هل تحفظ التاريخ، بل أي التغييرات مهمة تاريخيًا، وكيف.

## السياق والقوى المؤثرة

- **الحقائق غير قابلة للتغيير، والأوصاف ليست كذلك.** حدثت عملية بيع في وقت واحد؛ وقد تتغير سمات العميل مرات كثيرة بعدها.
- **تحتاج السمات المختلفة معاملة مختلفة.** تصل التصحيحات، وإعادات التسمية، والتغييرات في العالم الحقيقي كلها إشارةً واحدة «القيمة مختلفة» من المصدر.
- **يجب أن تكون التقارير قابلة لإعادة الإنتاج.** تحتاج المالية والإدارة أن تبقى أرقام العام الماضي مستقرة.
- **تريد بعض الأسئلة منظور اليوم.** «المبيعات حسب المنطقة الحالية للعملاء» سؤال مشروع أيضًا.
- **يجب أن تبقى الربطات بسيطة.** المقصود من [المخطط النجمي](../المخطط-النجمي/) أن يربط المحللون الحقائق بالأبعاد على مفتاح واحد.
- **حجم البُعد مهم.** تتبع التاريخ على سمة متكررة التغير قد يضاعف الصفوف في بُعد كبير.

## الحل

افصل معرّف العمل لكيان (المفتاح الطبيعي، مثل معرّف عميل CRM) عن معرّف المستودع لإصدار واحد منه ([مفتاح بديل](https://en.wikipedia.org/wiki/Surrogate_key)، عادةً عدد صحيح). تشير الحقائق إلى المفتاح البديل للإصدار الذي كان حاليًا حين حدثت الحقيقة. ثم اختر نوع معالجة التغيير لكل سمة:

- **النوع 0، احتفظ بالأصلي.** لا تتغير القيمة أبدًا بعد التحميل الأول، مثلًا التصنيف الائتماني الأصلي أو تاريخ أول شراء.
- **النوع 1، اكتب فوقه.** استبدل القيمة في كل إصدار من الكيان. يُعاد بيان التاريخ بالقيمة الجديدة. استخدمه للتصحيحات وللسمات التي لا يحللها أحد تاريخيًا.
- **النوع 2، أضف صفًا جديدًا.** أنهِ صلاحية الصف الحالي (اضبط تاريخ نهايته وامحُ علمه الحالي) وأدرج صفًا جديدًا بمفتاح بديل جديد، والقيم الجديدة، وتاريخ نفاذ. تظل الحقائق القديمة تشير إلى الصف القديم؛ وتشير الحقائق الجديدة إلى الجديد.
- **النوع 3، أضف سمة جديدة.** احفظ عمود «قيمة سابقة» بجوار القيمة الحالية، مثلًا `current_region` و`previous_region`. يدعم مستوى واحدًا بالضبط من مقارنة «قبل وبعد»، عادةً حول إعادة تنظيم مخططة.
- **النوع 4، البُعد المصغّر.** انقل السمات سريعة التغير، مثل فئة العمر أو فئة الدخل، إلى بُعد صغير منفصل، حتى لا ينفجر البُعد الرئيسي.
- **النوع 6، الهجين.** اجمع 1 و2 و3: صفوف النوع 2، زائد عمود «قيمة حالية» من النوع 1 على كل صف، فتستطيع الإبلاغ حسب المنطقة التاريخية أو الحالية بربط واحد.

وتسمّي كتابات Kimball اللاحقة أيضًا النوعين 5 و7، اللذين يجمعان بُعدًا مصغرًا أو مسار ربط مزدوجًا مع الأنواع الأخرى.

المشاركون:

- **النظام المصدر**: يوفر الحالة الحالية لكل كيان، عادةً استخراجًا كاملًا أو سجلات تغيير من [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/).
- **جدول البُعد**: صفوف مفهرسة بالمفتاح البديل، بالمفتاح الطبيعي، والسمات، و`valid_from` و`valid_to` و`is_current`.
- **محمّل البُعد**: يقارن السجلات الواردة بالصفوف الحالية ويطبق النوع المختار لكل سمة.
- **محمّل الحقائق**: يبحث عن المفتاح البديل الذي تغطي صلاحيته تاريخ حدث الحقيقة.

مقارنةً بـ[الجدول الزمني](../الجدول-الزمني/) تشغيلي، تصونه قاعدة البيانات باستخدام زمن المعاملة، تصون عمليةُ التحميل بُعدَ النوع 2 وتأتي تواريخ نفاذه مما تقرره عملية التحميل، كثيرًا تاريخ التحميل أو تاريخ نفاذ عمل من المصدر. ويسجّل عادةً خطًا زمنيًا واحدًا. وإن احتجت التمييز بين متى كان تغيير صحيحًا ومتى علم به المستودع، فذلك [البيانات ثنائية الزمن](../البيانات-ثنائية-الزمن/).

## البنية

```mermaid
erDiagram
    DIM_CUSTOMER ||--o{ FACT_SALES : "customer_key"
    DIM_CUSTOMER {
        int customer_key PK "surrogate"
        string customer_id "natural key"
        string email "Type 1"
        string city "Type 2"
        string region "Type 2"
        string current_region "Type 1 on all rows (Type 6)"
        date valid_from
        date valid_to
        boolean is_current
    }
    FACT_SALES {
        int date_key
        int customer_key FK
        int product_key
        int amount_cents
    }
```

قد تكون لكل عميل عدة صفوف بُعد، واحد لكل إصدار، تتشارك كلها المفتاح الطبيعي. وتشير كل عملية بيع إلى إصدار واحد بالضبط. وتجميع المبيعات حسب `region` يعطي المنظور التاريخي (أين كان العميل وقت البيع)؛ وتجميعها حسب `current_region` يعطي منظور اليوم، بلا أي تغيير في جدول الحقائق.

## مثال

يعمل محمّل الأبعاد هذا بـTypeScript في مهمة استخراج وتحويل وتحميل ([ETL](https://en.wikipedia.org/wiki/Extract,_transform,_load)) ليلية. المدينة والمنطقة من النوع 2، والاسم والبريد الإلكتروني من النوع 1، و`currentRegion` غطاء النوع 6. ويبقي المخزن في الذاكرة المثال مكتفيًا بذاته؛ وفي الإنتاج يصبح المنطق نفسه `MERGE` في SQL أو لقطة dbt.

```typescript
type IsoDate = string; // "YYYY-MM-DD"
const OPEN_END: IsoDate = "9999-12-31";

interface CustomerSource {
  customerId: string;
  name: string;
  email: string;
  city: string;
  region: string;
}

interface CustomerDimRow extends CustomerSource {
  customerKey: number;
  currentRegion: string;
  validFrom: IsoDate;
  validTo: IsoDate;
  isCurrent: boolean;
}

const TYPE_2_ATTRIBUTES = ["city", "region"] as const;
const TYPE_1_ATTRIBUTES = ["name", "email"] as const;

export class CustomerDimension {
  private rows: CustomerDimRow[] = [];
  private nextKey = 1;

  /** Apply one day's extract. Returns counts for the load audit log. */
  load(extract: CustomerSource[], loadDate: IsoDate): { inserted: number; versioned: number; overwritten: number } {
    let inserted = 0, versioned = 0, overwritten = 0;

    for (const incoming of extract) {
      const current = this.rows.find((r) => r.customerId === incoming.customerId && r.isCurrent);

      if (!current) {
        this.insertVersion(incoming, loadDate);
        inserted++;
        continue;
      }

      const type2Changed = TYPE_2_ATTRIBUTES.some((a) => current[a] !== incoming[a]);
      const type1Changed = TYPE_1_ATTRIBUTES.some((a) => current[a] !== incoming[a]);

      if (type1Changed) {
        // Type 1: correct every version of this customer.
        for (const row of this.versionsOf(incoming.customerId)) {
          for (const a of TYPE_1_ATTRIBUTES) row[a] = incoming[a];
        }
        overwritten++;
      }

      if (type2Changed) {
        current.validTo = loadDate;
        current.isCurrent = false;
        this.insertVersion(incoming, loadDate);
        // Type 6 overlay: every version learns the latest region.
        for (const row of this.versionsOf(incoming.customerId)) row.currentRegion = incoming.region;
        versioned++;
      }
    }
    return { inserted, versioned, overwritten };
  }

  /** Surrogate key for the version in effect on the fact's date. */
  keyFor(customerId: string, eventDate: IsoDate): number {
    const row = this.rows.find(
      (r) => r.customerId === customerId && r.validFrom <= eventDate && eventDate < r.validTo,
    );
    if (!row) throw new Error(`No customer version for ${customerId} on ${eventDate}`);
    return row.customerKey;
  }

  byKey(customerKey: number): CustomerDimRow | undefined {
    return this.rows.find((r) => r.customerKey === customerKey);
  }

  private versionsOf(customerId: string): CustomerDimRow[] {
    return this.rows.filter((r) => r.customerId === customerId);
  }

  private insertVersion(source: CustomerSource, from: IsoDate): void {
    this.rows.push({
      ...source,
      customerKey: this.nextKey++,
      currentRegion: source.region,
      validFrom: from,
      validTo: OPEN_END,
      isCurrent: true,
    });
  }
}
```

يحل محمّل الحقائق المفاتيح البديلة بتاريخ الحدث، ثم تستطيع التقارير اختيار المنظور التاريخي أو الحالي.

```typescript
interface SaleFact { customerKey: number; saleDate: IsoDate; amountCents: number }

const customers = new CustomerDimension();
customers.load(
  [{ customerId: "C-8812", name: "Ana Ruiz", email: "ana@example.com", city: "Denver", region: "West" }],
  "2025-01-01",
);
customers.load(
  [{ customerId: "C-8812", name: "Ana Ruiz", email: "ana.ruiz@example.com", city: "Chicago", region: "Central" }],
  "2025-07-15",
);

const sales: SaleFact[] = [
  { saleDate: "2025-03-02", amountCents: 12_000 },
  { saleDate: "2025-09-18", amountCents: 8_500 },
].map((s) => ({ ...s, customerKey: customers.keyFor("C-8812", s.saleDate) }));

function totalsBy(view: "region" | "currentRegion"): Map<string, number> {
  const totals = new Map<string, number>();
  for (const sale of sales) {
    const region = customers.byKey(sale.customerKey)![view];
    totals.set(region, (totals.get(region) ?? 0) + sale.amountCents);
  }
  return totals;
}

console.log(totalsBy("region"));        // Map { "West" => 12000, "Central" => 8500 }
console.log(totalsBy("currentRegion")); // Map { "Central" => 20500 }
console.log(customers.byKey(1)?.email); // "ana.ruiz@example.com": Type 1 corrected history too
```

تبقى عملية بيع مارس في منطقة الغرب إلى الأبد، فيبقى تقرير المناطق للعام الماضي مستقرًا. ولم ينشئ تغيير البريد الإلكتروني إصدارًا جديدًا؛ بل صحّح الصفين ببساطة. ويتيح عمود النوع 6 لجدول الحقائق نفسه الإجابة عن «أين عملاؤنا الآن؟» بلا نموذج ثانٍ.

## متى تستخدمه

- حين يقطّع المحللون الحقائق بسمات وصفية تتغير مع الزمن، ويغيّر السياق التاريخي الجواب.
- حين يجب أن تكون التقارير قابلة لإعادة الإنتاج بعد أن يمضي النظام المصدر.
- حين تبني [المخطط النجمي](../المخطط-النجمي/) أو نموذجًا بُعديًا مشابهًا وتحتاج طريقة قياسية مفهومة على نطاق واسع لإصدار صفوف الأبعاد.
- حين لا تحفظ الأنظمة المصدر إلا الحالة الحالية، فيكون المستودع المكان الوحيد الذي يستطيع التاريخ العيش فيه.
- حين تحتاج تجميعي «كما كان» و«كما هو الآن» كليهما من الحقائق نفسها (النوع 6).

## متى لا تستخدمه

- حين لا يحلل أحد السمة تاريخيًا. فالكتابة فوقها بالنوع 1 أبسط وتبقي البُعد صغيرًا.
- حين تتغير السمة بتكرار عالٍ جدًا، مثل رصيد حساب جارٍ أو صفحة جلسة ويب. فتلك حقيقة أو بُعد مصغر (النوع 4)، لا سمة نوع 2.
- حين تحتاج التطبيقات التشغيلية تاريخًا للمعاملات، أو التدقيقات، أو النزاعات. استخدم [الجدول الزمني](../الجدول-الزمني/) أو [البيانات ثنائية الزمن](../البيانات-ثنائية-الزمن/) في قاعدة البيانات التشغيلية بدلًا من ذلك.
- حين تحتاج تسجيل تصحيحات التاريخ منفصلة عن التغييرات الحقيقية، مع تقارير «كما عُرف في». لا يستطيع النوع 2 وحده التعبير عن ذلك؛ ويستطيع النموذج ثنائي الزمن.
- حين يجب أن تحفظ طبقة التكامل الخام كل تغيير في المصدر للتدقيق قبل تطبيق أي قواعد عمل. فقمر [قبو البيانات](../قبو-البيانات/) أو سجل تغييرات خام أنسب، مع بناء الأبعاد بطيئة التغير فوقه.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يُبلغ عن الحقائق في السياق الذي كان صحيحًا حين حدثت | تنمو أبعاد النوع 2 مع كل تغيير متتبع |
| تبقى التقارير التاريخية مستقرة وقابلة لإعادة الإنتاج | تحتاج تحميلات الحقائق بحثًا بنطاق تواريخ بدلًا من تطابق مفتاح بسيط |
| تبقى الربطات بسيطة: مفتاح بديل واحد لكل حقيقة | يتطلب عدّ الكيانات المتميزة المفتاح الطبيعي، لا البديل |
| يطابق الاختيار لكل سمة معنى العمل | اختيار الأنواع خطأً يعيد بيان التاريخ بصمت أو يضخّم الجدول |
| تقنية معروفة تدعمها الأدوات السائدة | تعقّد الحقائق المتأخرة الوصول والتغييرات المؤرخة بأثر رجعي تواريخ النفاذ |

التوتر المحوري بين الدقة التاريخية والبساطة. كل سمة نوع 2 تضيفها تجعل تقريرًا ما أصدق وكل استعلام أصعب قليلًا: يجب أن تستخدم الأعداد المفتاح الطبيعي، ويجب أن تفهم الربطات الأعلام الحالية، وينمو البُعد. قرر النوع لكل سمة مع مالكي العمل الذين سيقرؤون التقارير، ودوّن تلك القرارات، وقاوم تتبع التاريخ على سمات لم يسأل عنها أحد.

## ملاحظات التنفيذ

- **استخدم تجزئة تغيير.** مقارنة تجزئة لسمات النوع 2، مخزنة على كل صف، أسرع وأقل عرضة للأخطاء من مقارنة الأعمدة واحدًا تلو الآخر في التحميلات الكبيرة.
- **اختر تواريخ النفاذ عن قصد.** تاريخ التحميل بسيط لكنه قد ينسب خطأً حقائق حدثت بين التغيير الحقيقي والتحميل. فضّل تاريخ نفاذ عمل من المصدر حين يوجد.
- **عالج الحقائق المتأخرة الوصول.** يجب أن تبحث حقيقة مؤرخة قبل الإصدار الحالي عن الإصدار الصالح في تاريخ حدثها، ولهذا تستخدم عمليات البحث نطاقات تواريخ بدلًا من `is_current`.
- **عالج أعضاء الأبعاد المتأخرين الوصول.** إن وصلت حقيقة لعميل لم يره البُعد، أدرج صفًا نائبًا «مستنتجًا» وحدّثه في مكانه حين تصل التفاصيل.
- **أبقِ اصطلاحي النهاية متسقين.** استخدم نطاقات نصف مفتوحة (`valid_from <= d < valid_to`) وتاريخ نهاية ثابتًا في المستقبل البعيد، لا `NULL` أبدًا، لإبقاء ربطات النطاقات بسيطة.
- **عُدّ بالمفتاح الطبيعي.** يجب أن يعدّ «كم عميلًا اشترى في 2025» `customer_id` المتميزة، لا `customer_key`.
- **دع الأدوات تؤدي التمديدات.** تنفذ أدوات تحويل كثيرة النوع 2 مباشرة، ما يقلل منطق الدمج المكتوب يدويًا.

## استخدامات معروفة

- تنفذ لقطات dbt تاريخ النوع 2 على الجداول المصدر القابلة للتغيير، مضيفةً أعمدة الصلاحية تلقائيًا.
- شحنت SQL Server Integration Services (SSIS) منذ زمن طويل تحويل Slowly Changing Dimension.
- تناقش إرشادات Microsoft لـPower BI عن المخططات النجمية الأبعاد بطيئة التغير من النوعين 1 و2.
- تستخدم المستودعات بأسلوب Kimball في التجزئة، والمصارف، والتأمين، والرعاية الصحية أبعاد العملاء، والمنتجات، والمزوّدين من النوع 2 روتينيًا.

## أنماط ذات صلة

- [المخطط النجمي](../المخطط-النجمي/): النموذج البُعدي الذي تصون تقنيات SCD أبعاده.
- [مخطط ندفة الثلج](../مخطط-ندفة-الثلج/): أبعاد مطبَّعة، حيث يجب تنسيق الإصدارات عبر عدة جداول.
- [الجدول الزمني](../الجدول-الزمني/): تاريخ تشغيلي تصونه قاعدة البيانات بزمن المعاملة، بدلًا من تواريخ نفاذ تصونها عملية التحميل.
- [البيانات ثنائية الزمن](../البيانات-ثنائية-الزمن/): خطان زمنيان، حين يجب تمييز التصحيحات عن التغييرات الحقيقية.
- [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/): تغذية دقيقة لتغييرات المصدر تجعل تواريخ نفاذ النوع 2 أدق.
- [قبو البيانات](../قبو-البيانات/): يحفظ تاريخًا خامًا للإدراج فقط في الأقمار، تُشتق منه أبعاد SCD كثيرًا.
- [مستودع بحيرة البيانات](../مستودع-بحيرة-البيانات/): موطن حديث شائع للنماذج البُعدية وتاريخها.

## المراجع وقراءات إضافية

- Ralph Kimball وMargy Ross، *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*، الطبعة الثالثة، Wiley، 2013. المرجع القياسي لأنواع SCD من 0 إلى 7. <https://www.wiley.com/en-us/The+Data+Warehouse+Toolkit%3A+The+Definitive+Guide+to+Dimensional+Modeling%2C+3rd+Edition-p-9781118530801>
- Ralph Kimball، «Slowly Changing Dimensions»، Kimball Group، 2008. <https://www.kimballgroup.com/2008/08/slowly-changing-dimensions/>
- Kimball Group، «Type 2: Add New Row»، Kimball Dimensional Modeling Techniques. <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/type-2/>
- Kimball Group، «Dimensional Modeling Techniques». <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/>
- توثيق dbt، «Snapshots». <https://docs.getdbt.com/docs/build/snapshots>
- Microsoft، «Understand star schema and the importance for Power BI». <https://learn.microsoft.com/en-us/power-bi/guidance/star-schema>
- ويكيبيديا، «Slowly changing dimension». <https://en.wikipedia.org/wiki/Slowly_changing_dimension>
