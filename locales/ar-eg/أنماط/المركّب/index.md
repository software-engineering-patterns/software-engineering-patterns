---
title: المركّب
slug: المركّب
category: object-oriented-design
kind: pattern
summary: ركّب الكائنات في بنى شجرية، ودع العملاء يتعاملون مع الكائن المفرد ومع مجموعة الكائنات عبر الواجهة نفسها.
aliases:
  - المركّب
  - شجرة الكائنات
  - Composite
  - Object Tree
tags:
  - gof
  - structural
  - recursion
  - trees
related:
  - المزخرف
  - المكرّر
  - الزائر
  - المفسّر
  - سلسلة-المسؤولية
  - وزن-الذبابة
  - الباني
  - الأمر
---
# المركّب

## ملخص

يمنح المركّب الكائنات المفردة (الأوراق) وحاويات الكائنات (المركّبات) واجهة مشتركة واحدة، ويتيح للحاويات أن تحمل أيًّا من النوعين. يستدعي العملاء عملية على جذر [الشجرة](https://en.wikipedia.org/wiki/Tree_(data_structure))، فتتكرر العملية عبرها، فلا يضطر العميل أبدًا إلى السؤال «هل هذا شيء واحد أم أشياء كثيرة؟». وهو الطريقة القياسية لنمذجة تسلسلات الجزء والكل مثل المستندات والقوائم وأنظمة الملفات وحزم المنتجات والهياكل التنظيمية.

## أسماء أخرى

شجرة الكائنات (Object Tree) اسم غير رسمي. ويوصف النمط أحيانًا بأنه «تسلسل هرمي للجزء والكل»، وهي العبارة التي يستخدمها كتاب Design Patterns في بيان غرضه.

## الغرض

تركيب الكائنات في بنى شجرية لتمثيل تسلسلات الجزء والكل، وتمكين العملاء من التعامل مع الكائنات المفردة وتركيبات الكائنات بطريقة موحدة. والنصف الثاني هو بيت القصيد. فبناء الأشجار سهل؛ أما النمط فيتعلق بألا يكترث العملاء بالفرق بين عقدة وشجرة فرعية.

## المشكلة

يبيع متجر إلكتروني لمعدات القهوة منتجات مفردة (مطحنة، وغلاية، وكيس بُن) وأطقمًا. يحتوي طقم «أساسيات التقطير اليدوي» على غلاية وقمع تقطير وعبوتين من المرشحات. ثم ينشئ قسم التسويق طقم «بداية الباريستا المنزلي» الذي يحتوي على مطحنة وكيسين من البُن وطقم أساسيات التقطير اليدوي بأكمله، مع خصم إضافي بنسبة 10%.

خزّن التطبيق الأول الأطقم قائمةً من رموز SKU (وحدات حفظ المخزون)، وحسب سعر الطقم في خدمة سلة التسوق بحلقة تكرار. وحين بدأت الأطقم تحتوي على أطقم، أضاف أحدهم حلقة ثانية لمستوى واحد من التداخل. والآن يظهر منطق «إن كان طقمًا، فمرّ على أجزائه» نفسه في التسعير، وفي وزن الشحن، وفي فحص توفر المخزون، وفي قسيمة التعبئة، وفي مسار المرتجعات. وكل نسخة تتعامل مع التداخل بطريقة مختلفة قليلًا. فلا يتعمق فحص التوفر إلا مستوى واحدًا، فيبيع الموقع أطقم البداية بسرور حين تنفد المرشحات من المستودع. وكل ميزة جديدة تمس عناصر الفهرس يجب أن تعرف بأمر الأطقم، وكل ميزة كتبها شخص نسي ذلك فيها خطأ.

فحص النوع المتكرر «مفرد أم مجموعة» هو الرائحة. تريد أن يجيب الطقم عن «كم تكلّف؟» و«كم يمكنني أن أبيع منك؟» بالطريقة نفسها التي يجيب بها المنتج المفرد.

## السياق والقوى المؤثرة

- **البنية تكرارية.** تحتوي المجموعات على عناصر وعلى مجموعات أخرى، إلى أي عمق.
- **يريد العملاء مفردات واحدة.** ينبغي ألا تتفرع سلة التسوق ولا حاسبة الشحن ولا قسيمة التعبئة بحسب نوع العنصر.
- **سلوك المجموعة عادةً تجميع لسلوك الأبناء.** السعر مجموع مخصوم، والوزن مجموع، والتوفر حد أدنى على الأجزاء.
- **تظهر أنواع جديدة من الأوراق.** ينبغي أن تندرج بطاقات الهدايا والتنزيلات الرقمية والخدمات في الأطقم دون لمس شيفرة الأطقم.
- **بعض العمليات لا معنى لها إلا للمجموعات.** إضافة ابن إلى منتج مفرد أمر بلا معنى، وهذا يشد عكس وجود واجهة واحدة موحدة.
- **الثوابت تمتد عبر الشجرة.** يجب ألا يحتوي الطقم على نفسه، مباشرة أو بشكل غير مباشر، ويجب أن يُعدّ الجزء المشترك عدًّا صحيحًا.

## الحل

عرّف واجهة مكوّن تصرّح بالعمليات التي يحتاجها العملاء. طبّقها في أصناف الأوراق، التي تؤدي العمل بنفسها، وفي صنف مركّب يحمل قائمة من المكوّنات الأبناء ويطبّق كل عملية بالتفويض إلى أبنائه وجمع النتائج. ولأن المركّب مكوّن بحد ذاته، يمكن للمركّبات أن تحتوي على مركّبات، ويأتي التكرار بشكل طبيعي.

المشاركون هم:

- **المكوّن**: الواجهة المشتركة، مثل `CatalogItem` مع `priceCents()` و`weightGrams()` و`requirements()`.
- **الورقة**: كائن بلا أبناء يطبّق العمليات مباشرة، مثل `Product`.
- **المركّب**: كائن يخزّن الأبناء ويطبّق العمليات بالمرور عليهم، مثل `Bundle`. ويقدّم أيضًا إدارة الأبناء (`add`، وغالبًا `remove`).
- **العميل**: يعمل مع أي `CatalogItem` عبر واجهة المكوّن.

في قلب النمط قرار تصميمي: أين تصرّح بإدارة الأبناء. يناقش كتاب Design Patterns *الشفافية* (التصريح بـ`add` و`remove` على المكوّن، فلا يحتاج العملاء أبدًا إلى معرفة النوع الملموس، على حساب أوراق يجب أن ترفضهما) مقابل *الأمان* (التصريح بهما على المركّب فقط، فيمنع نظام الأنواع إضافة أبناء إلى ورقة، على حساب فحص نوع عند بناء الأشجار). وفي TypeScript يكون الأمان عادةً الخيار الافتراضي الأفضل: فالأشجار تُبنى في أماكن قليلة وتُستخدم في أماكن كثيرة.

## البنية

```mermaid
classDiagram
    class CatalogItem {
        <<interface>>
        +sku: string
        +name: string
        +priceCents() number
        +weightGrams() number
        +requirements(multiplier, into) Map
        +outline(depth) string[]
    }
    class Product {
        +priceCents() number
        +weightGrams() number
    }
    class Bundle {
        -entries: BundleEntry[]
        +add(item, quantity) Bundle
        +priceCents() number
        +weightGrams() number
    }
    CatalogItem <|.. Product
    CatalogItem <|.. Bundle
    Bundle o--> "0..*" CatalogItem : children
```

يطبّق كلٌّ من `Product` و`Bundle` واجهة `CatalogItem`. والتجميع من `Bundle` عائدًا إلى `CatalogItem` (لا إلى `Product`) هو ما يجعل البنية تكرارية: يمكن أن يكون أبناء الحزمة منتجات أو حزمًا أخرى. يستدعي العميل الذي يحمل `CatalogItem` الطريقة `priceCents()`؛ فيعيد المنتج سعره، وتسأل الحزمة كل ابن وتطبّق خصمها.

## مثال

تغطي واجهة المكوّن ما يحتاجه المتجر من أي عنصر قابل للبيع. تسطّح `requirements` العنصر إلى رموز SKU الورقية التي يستهلكها، وهي الطريقة الصحيحة لفحص المخزون حين يظهر الجزء نفسه في عدة فروع.

```typescript
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (cents: number) => usd.format(cents / 100);

interface CatalogItem {
  readonly sku: string;
  readonly name: string;
  priceCents(): number;
  weightGrams(): number;
  /** Adds the leaf SKUs this item consumes, times multiplier, to the map. */
  requirements(multiplier: number, into: Map<string, number>): Map<string, number>;
  outline(depth?: number): string[];
}

class Product implements CatalogItem {
  constructor(
    readonly sku: string,
    readonly name: string,
    private readonly unitPriceCents: number,
    private readonly unitWeightGrams: number,
  ) {}

  priceCents() { return this.unitPriceCents; }
  weightGrams() { return this.unitWeightGrams; }

  requirements(multiplier: number, into: Map<string, number>) {
    return into.set(this.sku, (into.get(this.sku) ?? 0) + multiplier);
  }

  outline(depth = 0) {
    return [`${"  ".repeat(depth)}${this.name} (${this.sku}) ${money(this.unitPriceCents)}`];
  }
}

interface BundleEntry { item: CatalogItem; quantity: number }

class Bundle implements CatalogItem {
  private readonly entries: BundleEntry[] = [];

  constructor(readonly sku: string, readonly name: string, private readonly discountPercent = 0) {}

  add(item: CatalogItem, quantity = 1): this {
    if (!Number.isInteger(quantity) || quantity < 1) throw new RangeError(`Invalid quantity ${quantity}`);
    if (item === this || (item instanceof Bundle && item.contains(this))) {
      throw new Error(`Adding ${item.sku} to ${this.sku} would create a cycle`);
    }
    this.entries.push({ item, quantity });
    return this;
  }

  contains(target: CatalogItem): boolean {
    return this.entries.some(({ item }) => item === target || (item instanceof Bundle && item.contains(target)));
  }

  priceCents() {
    const gross = this.entries.reduce((sum, e) => sum + e.item.priceCents() * e.quantity, 0);
    return Math.round((gross * (100 - this.discountPercent)) / 100);
  }

  weightGrams() {
    return this.entries.reduce((sum, e) => sum + e.item.weightGrams() * e.quantity, 0);
  }

  requirements(multiplier: number, into: Map<string, number>) {
    for (const e of this.entries) e.item.requirements(multiplier * e.quantity, into);
    return into;
  }

  outline(depth = 0) {
    const pad = "  ".repeat(depth);
    const off = this.discountPercent ? `, ${this.discountPercent}% off` : "";
    return [
      `${pad}${this.name} (${this.sku}) ${money(this.priceCents())}${off}`,
      ...this.entries.flatMap((e) =>
        e.item.outline(depth + 1).map((line, i) => (i === 0 && e.quantity > 1 ? `${line} x${e.quantity}` : line)),
      ),
    ];
  }
}
```

يحدث بناء الشجرة في مكان واحد، عادةً من بيانات الفهرس:

```typescript
const grinder = new Product("GRND-200", "Burr grinder", 12_900, 2_300);
const kettle = new Product("KTL-GOOSE", "Gooseneck kettle", 5_900, 1_100);
const dripper = new Product("DRP-02", "Ceramic dripper", 2_400, 450);
const filters = new Product("FLT-100", "Paper filters, 100 pack", 650, 180);
const beans = new Product("BEAN-1KG", "Espresso beans, 1 kg", 2_400, 1_000);

const pourOver = new Bundle("KIT-POUR", "Pour-Over Essentials", 5)
  .add(kettle)
  .add(dripper)
  .add(filters, 2);

const starter = new Bundle("KIT-START", "Home Barista Starter", 10)
  .add(grinder)
  .add(beans, 2)
  .add(pourOver)
  .add(filters); // the same leaf can appear in several branches
```

والآن يتعامل كل عميل مع الطقم تمامًا كما يتعامل مع المنتج. لا تعرف سلة التسوق أيهما أيهما، ويجمع فحص المخزون الطلب عبر الشجرة كلها قبل مقارنته بالمتوفر:

```typescript
interface CartLine { item: CatalogItem; quantity: number }

function cartTotals(lines: readonly CartLine[]) {
  return {
    subtotalCents: lines.reduce((s, l) => s + l.item.priceCents() * l.quantity, 0),
    shippingGrams: lines.reduce((s, l) => s + l.item.weightGrams() * l.quantity, 0),
  };
}

function sellable(item: CatalogItem, onHand: ReadonlyMap<string, number>): number {
  const needed = item.requirements(1, new Map());
  let max = Number.POSITIVE_INFINITY;
  for (const [sku, perUnit] of needed) max = Math.min(max, Math.floor((onHand.get(sku) ?? 0) / perUnit));
  return Number.isFinite(max) ? max : 0;
}

const cart: CartLine[] = [
  { item: starter, quantity: 1 },
  { item: beans, quantity: 3 },
];

const stock = new Map([["GRND-200", 14], ["KTL-GOOSE", 9], ["DRP-02", 30], ["FLT-100", 20], ["BEAN-1KG", 50]]);

console.log(cartTotals(cart));
console.log(sellable(starter, stock)); // 6: filters run out first (3 per kit, 20 on hand)
console.log(starter.outline().join("\n"));
// Home Barista Starter (KIT-START) ... , 10% off
//   Burr grinder (GRND-200) $129.00
//   Espresso beans, 1 kg (BEAN-1KG) $24.00 x2
//   Pour-Over Essentials (KIT-POUR) ... , 5% off
//     Gooseneck kettle (KTL-GOOSE) $59.00
//     ...
```

تصبح بطاقة الهدايا أو الاشتراك أو التنزيل الرقمي صنفًا آخر يطبّق `CatalogItem`، ويمكن وضعه في أي حزمة دون تعديل `Bundle` أو سلة التسوق أو فحص المخزون.

## متى تستخدمه

- حين يكون في مجالك تسلسل هرمي حقيقي للجزء والكل بعمق اعتباطي: أطقم من أطقم، ومجلدات من مجلدات، وأقسام من أقسام، وفرق من فرق.
- حين ينبغي أن يتعامل العملاء مع العنصر المفرد ومجموعة العناصر بالطريقة نفسها، وتجد منطق «إن كان مجموعة، فكرّر» يتكرر عبر الميزات.
- حين يكون سلوك المجموعة تجميعًا طبيعيًا لسلوك الأبناء (مجموع، حد أدنى، الكل، أيٌّ منها، ضم).
- حين تحتاج إلى بناء البنى وقت التشغيل من البيانات، مثل قائمة من التهيئة أو شجرة قواعد من ملف سياسات.
- حين تريد أن تندرج أنواع أوراق جديدة في المجموعات الموجودة دون تغيير شيفرة المجموعات.

## متى لا تستخدمه

- حين يكون للتسلسل الهرمي شكل ثابت وضحل (للطلب دائمًا بنود، والبنود لا تحتوي أبدًا على طلبات). فالأنواع البسيطة ذات الحقول الصريحة أوضح.
- حين تحتاج الأوراق والمجموعات إلى عمليات مختلفة جدًا. فإجبارها على واجهة واحدة ينتج طرقًا ترمي «غير مدعوم» في نصف الأصناف.
- حين تكون البنية مخططًا (graph) بعقد مشتركة ودورات لا شجرة. فالعمليات التكرارية للمركّب تفترض شجرة؛ وعلى المخطط تعدّ مرتين أو لا تنتهي أبدًا.
- حين تتغير العمليات أكثر بكثير من أنواع العقد. إذا كنت تواصل إضافة عمليات جديدة (التصدير، والتدقيق، والضرائب)، ففكّر في [الزائر](../الزائر/) أو في دوال بسيطة على اتحاد مميَّز.
- حين تحتاج إلى قواعد قوية لكل نوع بشأن ما يجوز أن تحتويه المجموعة («قد تحتوي المنصة النقالة على صناديق لكن لا على منصات أخرى»). فواجهة المكوّن الموحدة تجعل التعبير عن هذه القيود بالأنواع أمرًا محرجًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يستخدم العملاء واجهة واحدة لعنصر واحد أو لشجرة كاملة | قد تصبح واجهة المكوّن عامة إلى حد لا تقول معه شيئًا محددًا |
| يعيش التكرار في صنف واحد بدلًا من كل مستدعٍ | تقييد الأبناء الذين يقبلهم المركّب يحتاج إلى فحوص وقت التشغيل |
| تندرج أنواع أوراق ومركّبات جديدة دون تغييرات لدى العملاء | قد تجعل الأشجار العميقة الاستدعاءات البسيطة مكلفة وصعبة التحليل |
| ملاءمة طبيعية للبنى المبنية من البيانات وقت التشغيل | لا يمكن الجمع بين الشفافية (طرق الأبناء على الأوراق) والأمان (طرق الأبناء على المركّبات فقط) |
| تتركب العمليات جيدًا: المجموع والحد الأدنى والمخطط التفصيلي تتبع الشكل نفسه | تحتاج الأبناء المشتركة والدورات إلى معالجة صريحة |

التوتر المحوري بين التوحيد والتحديد. كلما أخفت واجهة المكوّن الفرق بين الأوراق والمركّبات أكثر، أصبح العملاء أبسط، لكن قلّ ما يستطيع نظام الأنواع قوله عمّا هو مسموح وأين. أبقِ واجهة المكوّن مقصورة على العمليات التي لها معنى لكل عقدة، وأبقِ إدارة الأبناء على المركّب، وتحقق من القواعد البنيوية (لا دورات، وأنواع الأبناء المسموح بها) وقت الإنشاء، حتى تستطيع بقية الشيفرة الوثوق بالشجرة.

## ملاحظات التنفيذ

- **احترس من الدورات وقت الإدراج.** الحزمة التي تحتوي على نفسها عبر ابن متداخل تحوّل كل استدعاء تكراري إلى طفح في المكدس. افحص عند `add`، كما يفعل المثال، أو تحقق عند التحميل من البيانات.
- **انتبه للأبناء المشتركين.** إذا ظهرت الورقة نفسها في فرعين، فاجمع قبل أن تقارن. فالنهج الساذج «الحد الأدنى على الأبناء لتوفر كل ابن» يبالغ في تقدير المخزون حين تكون الأجزاء مشتركة، ولهذا يسطّح المثال المتطلبات أولًا.
- **قرّر هل يعرف الأبناء آباءهم.** مرجع الأب يسهّل التنقل صعودًا (مسارات التنقل، والأنماط المتتالية)، لكن يجب إبقاؤه متسقًا حين تتحرك العقد. وكثير من الأشجار، ومنها DOM، تحتفظ بواحد.
- **خزّن مؤقتًا بحذر.** يمكن للمركّبات أن تخزّن مؤقتًا التجميعات المكلفة مثل السعر، لكن كل تغيير تحتها يجب أن يُبطل التخزين المؤقت صعودًا عبر السلسلة. والأشجار غير القابلة للتغيير تتجنب المشكلة: أعد البناء بدلًا من التغيير.
- **فكّر في اتحاد مميَّز في TypeScript.** للأشجار الكثيفة البيانات، يُعدّ `type Item = { kind: "product"; ... } | { kind: "bundle"; children: Item[] }` مع دوال تكرارية تناولًا وظيفيًا للفكرة نفسها. يفرض المترجم المعالجة الشاملة، وإضافة عملية لا تمس أنواع العقد.
- **اجتز بمتكرر.** اكشف مولّدًا (`*walk()`) حين يحتاج العملاء إلى زيارة كل عقدة؛ فذلك [المكرّر](../المكرّر/) على مركّب، وهو يُبقي ترتيب الاجتياز في مكان واحد.
- **اختبر بأشجار صغيرة.** ورقة، ومركّب فارغ، ومركّب من مستوى واحد، ومركّب متداخل، وابن مشترك، تغطي أغلب الأخطاء.

## استخدامات معروفة

- DOM في المتصفح (نموذج كائنات المستند): يمكن أن يكون لكل `Node` عقد أبناء، وتعمل عمليات مثل `textContent` على عقدة نص واحدة أو على شجرة فرعية كاملة.
- Java AWT وSwing: يوسّع `Container` الصنف `Component` ويحمل مكوّنات أبناء، فتُرتَّب اللوحة وتُرسم كأي عنصر واجهة.
- JUnit 3: يطبّق `TestSuite` واجهة `Test` ويحتوي على اختبارات أو مجموعات أخرى، فيستخدم تشغيل اختبار واحد أو المشروع كله الاستدعاء نفسه.
- يعرض React وأطر المكوّنات الأخرى شجرة قد يعيد فيها المكوّن عناصر أولية أو مكوّنات أخرى.
- مخططات المشاهد في محركات الأبعاد الثلاثة، مثل `Object3D` في three.js، حيث تنطبق التحويلات على العقدة وكل أبنائها.
- المثال المحفّز في كتاب Design Patterns: `Graphic`، مع `Line` و`Text` ورقتين و`Picture` مركّبًا.

## أنماط ذات صلة

- [المزخرف](../المزخرف/): غلاف تكراري أيضًا بالواجهة نفسها، لكن للمزخرف ابن واحد بالضبط ويضيف سلوكًا؛ أما المركّب فله أبناء كثيرون ويجمعهم.
- [المكرّر](../المكرّر/): يجتاز المركّب دون كشف بنيته.
- [الزائر](../الزائر/): يضيف عمليات جديدة على بنية مركّبة دون تغيير أصناف العقد.
- [المفسّر](../المفسّر/): يمثّل شجرة الصياغة المجردة لقواعد لغة مركّبًا ويقيّمها تكراريًا.
- [سلسلة المسؤولية](../سلسلة-المسؤولية/): يستخدم كثيرًا روابط الابن بالأب في المركّب لتمرير طلب صعودًا، كما في فقاعات أحداث واجهة المستخدم.
- [وزن الذبابة](../وزن-الذبابة/): يشارك كائنات الأوراق في المركّبات الكبيرة، مثل المحارف في مستند.
- [الباني](../الباني/): يجمّع الأشجار المركّبة المعقدة خطوة بخطوة.
- [الأمر](../الأمر/): الأمر الكلي (macro) مركّب من أوامر.

## المراجع وقراءات إضافية

- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. المدخل الأصلي للمركّب في الفهرس، بما في ذلك نقاش الشفافية والأمان.
- Eric Freeman وElisabeth Robson، *Head First Design Patterns*، الطبعة الثانية، O'Reilly Media، 2020. يتناول المتكرر والمركّب معًا باستخدام قوائم متداخلة.
- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. انظر «Replace Implicit Tree with Composite» و«Replace One/Many Distinctions with Composite».
- MDN Web Docs، «Node». <https://developer.mozilla.org/en-US/docs/Web/API/Node>
- Refactoring.Guru، «Composite». <https://refactoring.guru/design-patterns/composite>
- ويكيبيديا، «Composite pattern». <https://en.wikipedia.org/wiki/Composite_pattern>
