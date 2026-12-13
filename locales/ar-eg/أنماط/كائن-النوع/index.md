---
title: كائن النوع
slug: كائن-النوع
category: object-oriented-design
kind: pattern
summary: نمذج أنواع الشيء نسخًا من صنف «نوع» بدلًا من أصناف فرعية، حتى يمكن تعريف أنواع جديدة بيانات وقت التشغيل دون كتابة شيفرة أو نشرها.
aliases:
  - كائن النوع
  - واصف العنصر
  - الكائن الوصفي
  - Type Object
  - Item Descriptor
  - Metaobject
tags:
  - data-driven
  - modeling
  - extensibility
  - runtime-configuration
related:
  - وزن-الذبابة
  - النموذج-الأولي
  - الاستراتيجية
  - نموذج-الكيان-والسمة-والقيمة
  - استبدال-رمز-النوع-بأصناف-فرعية
  - تخطيط-البيانات-الوصفية
  - محرك-القواعد
  - التركيب-بدلًا-من-الوراثة
---
# كائن النوع

## ملخص

يستبدل كائن النوع تسلسلًا هرميًا من الأصناف الفرعية بصنفين: واحد للأشياء نفسها وواحد لأنواعها. يحمل كل شيء مرجعًا إلى كائن نوعه، الذي يحمل البيانات والسلوك المشتركين بين كل أشياء ذلك النوع. ولأن الأنواع صارت كائنات، يمكنك تحميلها من قاعدة بيانات أو ملف وإضافة نوع جديد دون تغيير شيفرة أو نشر.

## أسماء أخرى

واصف العنصر (Item Descriptor)، وبشكل فضفاض الكائن الوصفي (Metaobject). كتب النمطَ رالف جونسون (Ralph Johnson) وبوبي وولف (Bobby Woolf) في *Pattern Languages of Program Design 3*؛ وأشاعه كتاب *Game Programming Patterns* لروبرت نيستروم في تطوير الألعاب، حيث يعرّف كائن «السلالة» ما يشترك فيه كل وحش من تلك السلالة.

## الغرض

تمكين التطبيق من إنشاء فئات جديدة من الكائنات وقت التشغيل بتمثيل كل فئة نسخةً من صنف نوع، وجعل كل كائن يفوّض خصائص فئته وسلوكها إلى نوعه.

## المشكلة

بدأ متجرك الإلكتروني بثلاثة أنواع من المنتجات، فنمذجها المطورون أصنافًا:

```typescript
abstract class Product { abstract taxCode(): string; abstract returnWindowDays(): number }
class Book extends Product { /* taxCode "BOOK", 30 days, needs ISBN */ }
class Electronics extends Product { /* taxCode "GENERAL", 15 days, needs warranty months */ }
class Grocery extends Product { /* taxCode "FOOD", no returns, needs expiry date */ }
```

ثم أراد فريق التسويق التجاري النبيذ (التحقق من العمر، ورمز ضريبي مختلف، ولا مرتجعات)، ثم بطاقات الهدايا (لا شحن، ولا ضريبة عند الشراء)، ثم الأثاث (فئة شحن ثقيل، ومرتجعات خلال 60 يومًا، وخيار التركيب)، ثم «إلكترونيات مجددة» بضمان أقصر. كل نوع جديد صنف فرعي جديد، ومراجعة شيفرة، وإصدار، وترحيل منسّق للفهرس. ولدى فريق التسويق التجاري أربعون فئة أخرى في جدول بيانات. وفي الوقت نفسه، تختلف الأصناف الفرعية بالكامل تقريبًا في *البيانات* (رمز ضريبي، ونافذة مرتجعات، وقائمة بالسمات المطلوبة، وفئة شحن)، والفروق القليلة في السلوك تنويعات على القواعد نفسها بمعاملات مختلفة.

صار تسلسل الأصناف الهرمي ملف تهيئة لا يستطيع تحريره إلا المطورون.

## السياق والقوى المؤثرة

- **عدد الأنواع كبير ويتزايد.** تصل الأنواع الجديدة وفق جدول زمني للأعمال، لا جدول الإصدارات.
- **تختلف الأنواع غالبًا في البيانات.** تتفاوت الرموز الضريبية والحدود والمدد والحقول المطلوبة وإعدادات العرض؛ ولا تتفاوت الخوارزميات التي تستخدمها.
- **غير المطورين يملكون الأنواع.** ينبغي أن يستطيع موظفو التسويق التجاري أو مصممو الألعاب أو موظفو العمليات إضافتها وضبطها.
- **نسخ كثيرة تتشارك كل نوع.** آلاف المنتجات «كتب»؛ وتخزين البيانات المشتركة مرة واحدة يوفّر المساحة ويحافظ على اتساقها.
- **المترجم شبكة أمان ستتخلى عنها.** تحصل الأصناف الفرعية على فحص الأنواع؛ أما الأنواع المعرّفة بالبيانات فيجب التحقق منها وقت التشغيل.
- **بعض الأنواع تتصرف بشكل مختلف حقًا.** لا يستطيع نموذج البيانات التعبير إلا عن السلوك الذي توقعته معاملاتٍ قابلة للتهيئة.

## الحل

قسّم المفهوم إلى صنفين:

- **صنف كائن النوع** (`ProductType` و`Breed` و`AccountType`): تمثّل كل نسخة منه نوعًا واحدًا وتحمل كل ما يشترك فيه أعضاؤه، مثل الرمز الضريبي، وسياسة المرتجعات، ومخطط السمات. وكثيرًا ما يعمل أيضًا مصنعًا لنسخه.
- **صنف الكائن المنمَّط** (`Product` و`Monster` و`Account`): تمثّل كل نسخة منه شيئًا واحدًا وتحمل مرجعًا إلى كائن نوعها مع بياناتها الخاصة بالنسخة.

تفوّض الكائنات المنمَّطة الأسئلة على مستوى النوع إلى نوعها: `product.returnWindowDays()` تعيد `this.type.returnWindowDays`. وتُنشأ الأنواع الجديدة ببناء كائنات نوع جديدة، عادةً من صفوف في قاعدة بيانات أو مدخلات في ملف JSON.

امتدادان شائعان يجعلان النمط عمليًا. الأول، **وراثة الأنواع**: قد يكون لكائن النوع نوع أب ويرث أي قيمة لا يعيد تعريفها، فلا يذكر «الإلكترونيات المجددة» إلا ما يختلف عن «الإلكترونيات». والثاني، **اختيار السلوك**: حيث تحتاج الأنواع فعلًا إلى سلوك مختلف، يحمل كائن النوع مفتاحًا يختار [الاستراتيجية](../الاستراتيجية/)، فتختار البيانات بين سلوكيات توفّرها الشيفرة.

هذا [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/) مطبّقًا على التصنيف. بدلًا من «الكتاب *هو* منتج»، تقول «هذا المنتج *لديه* نوع، ونوعه كتاب».

## البنية

```mermaid
classDiagram
    class ProductType {
        +id: string
        +name: string
        +parent: ProductType
        +taxCode: string
        +returnWindowDays: number
        +attributes: AttributeSpec[]
        +createProduct(sku, attrs) Product
    }
    class Product {
        +sku: string
        +type: ProductType
        +attributes: Record
        +returnWindowDays() number
    }
    class ProductTypeCatalog {
        +load(rows)
        +get(id) ProductType
    }
    Product --> ProductType : type
    ProductType --> ProductType : parent
    ProductTypeCatalog o-- ProductType : owns
```

يحمّل `ProductTypeCatalog` تعريفات الأنواع من التخزين ويربط كلًّا منها بأبيه. وينشئ `ProductType` نسخ `Product` بعد التحقق من سماتها مقابل مخططه. ويجيب كل `Product` عن الأسئلة على مستوى النوع بسؤال نوعه، الذي يصعد إلى أبيه حين لا تكون لديه قيمة خاصة.

## مثال

تصل تعريفات الأنواع بيانات. وفي الإنتاج ستأتي من جدول يحرّره موظفو التسويق التجاري عبر شاشة إدارية.

```typescript
type AttributeKind = "string" | "number" | "date";

interface AttributeSpec { name: string; kind: AttributeKind; required: boolean }

interface ProductTypeRow {
  id: string;
  name: string;
  parentId?: string;
  taxCode?: string;
  returnWindowDays?: number;
  shippingClass?: "parcel" | "freight" | "digital";
  ageRestricted?: boolean;
  attributes?: AttributeSpec[];
}

const rows: ProductTypeRow[] = [
  { id: "physical", name: "Physical goods", taxCode: "GENERAL", returnWindowDays: 30, shippingClass: "parcel", ageRestricted: false, attributes: [] },
  { id: "electronics", name: "Electronics", parentId: "physical", returnWindowDays: 15,
    attributes: [{ name: "warrantyMonths", kind: "number", required: true }] },
  { id: "electronics-refurb", name: "Refurbished electronics", parentId: "electronics",
    attributes: [{ name: "conditionGrade", kind: "string", required: true }] },
  { id: "wine", name: "Wine", parentId: "physical", taxCode: "ALCOHOL", returnWindowDays: 0, ageRestricted: true,
    attributes: [{ name: "vintage", kind: "number", required: false }] },
  { id: "gift-card", name: "Gift card", taxCode: "EXEMPT", returnWindowDays: 0, shippingClass: "digital", ageRestricted: false },
];
```

يحل كائن النوع القيم الموروثة عبر أبيه، ويتحقق من السمات، ويعمل مصنعًا لمنتجات نوعه:

```typescript
type Attrs = Record<string, string | number>;

export class ProductType {
  constructor(private readonly row: ProductTypeRow, readonly parent?: ProductType) {}

  get id() { return this.row.id; }
  get name() { return this.row.name; }

  #inherit<K extends keyof ProductTypeRow>(key: K): NonNullable<ProductTypeRow[K]> {
    const own = this.row[key];
    if (own !== undefined) return own as NonNullable<ProductTypeRow[K]>;
    if (this.parent) return this.parent.#inherit(key);
    throw new Error(`Product type ${this.id} has no ${String(key)}`);
  }

  get taxCode() { return this.#inherit("taxCode"); }
  get returnWindowDays() { return this.#inherit("returnWindowDays"); }
  get shippingClass() { return this.#inherit("shippingClass"); }
  get ageRestricted() { return this.#inherit("ageRestricted"); }

  // Attribute specs accumulate down the hierarchy.
  get attributes(): AttributeSpec[] {
    return [...(this.parent?.attributes ?? []), ...(this.row.attributes ?? [])];
  }

  isA(ancestorId: string): boolean {
    return this.id === ancestorId || (this.parent?.isA(ancestorId) ?? false);
  }

  createProduct(sku: string, title: string, priceCents: number, attrs: Attrs): Product {
    for (const spec of this.attributes) {
      const value = attrs[spec.name];
      if (value === undefined) {
        if (spec.required) throw new Error(`${this.name} requires attribute "${spec.name}"`);
        continue;
      }
      const ok = spec.kind === "number" ? typeof value === "number" : typeof value === "string";
      if (!ok) throw new Error(`Attribute "${spec.name}" must be a ${spec.kind}`);
    }
    return new Product(sku, title, priceCents, this, attrs);
  }
}

export class Product {
  constructor(
    readonly sku: string,
    readonly title: string,
    readonly priceCents: number,
    readonly type: ProductType,
    readonly attributes: Readonly<Attrs>,
  ) {}

  canReturn(daysSincePurchase: number): boolean {
    return daysSincePurchase <= this.type.returnWindowDays;
  }

  needsAgeCheck(): boolean {
    return this.type.ageRestricted;
  }
}
```

يبني الفهرس الأنواع مرة واحدة ويربط الآباء، رافضًا الدورات والآباء غير المعروفين وقت التحميل لا عند إتمام الشراء:

```typescript
export class ProductTypeCatalog {
  readonly #types = new Map<string, ProductType>();

  constructor(rows: readonly ProductTypeRow[]) {
    const byId = new Map(rows.map((r) => [r.id, r]));
    const build = (id: string, seen: Set<string>): ProductType => {
      const existing = this.#types.get(id);
      if (existing) return existing;
      const row = byId.get(id);
      if (!row) throw new Error(`Unknown product type ${id}`);
      if (seen.has(id)) throw new Error(`Cycle in product types at ${id}`);
      seen.add(id);
      const parent = row.parentId ? build(row.parentId, seen) : undefined;
      const type = new ProductType(row, parent);
      this.#types.set(id, type);
      return type;
    };
    for (const row of rows) build(row.id, new Set());
  }

  get(id: string): ProductType {
    const type = this.#types.get(id);
    if (!type) throw new Error(`Unknown product type ${id}`);
    return type;
  }
}

const catalog = new ProductTypeCatalog(rows);

const laptop = catalog.get("electronics-refurb").createProduct(
  "LAP-REF-0042", "14-inch laptop, refurbished", 54_900,
  { warrantyMonths: 6, conditionGrade: "A" },
);
console.log(laptop.type.taxCode);         // "GENERAL", inherited from physical
console.log(laptop.canReturn(20));        // false: 15-day window from electronics
console.log(laptop.type.isA("physical")); // true

const rioja = catalog.get("wine").createProduct("WINE-RIO-2019", "Rioja Reserva 2019", 2_400, { vintage: 2019 });
console.log(rioja.needsAgeCheck());       // true
```

صارت إضافة «الأثاث» بشحن ثقيل ونافذة مرتجعات 60 يومًا صفًا جديدًا، لا صنفًا جديدًا. وما زال *السلوك* الجديد حقًا يتطلب شيفرة، مثل خطوة جدولة تركيب خاصة بالأثاث. ولذلك، أضف مفتاح `fulfillmentStrategy` اختياريًا إلى الصف واربطه بـ[الاستراتيجية](../الاستراتيجية/) في الشيفرة، فتختار البيانات بين سلوكيات كتبها المطورون واختبروها.

## متى تستخدمه

- حين تملك أنواعًا كثيرة من شيء وتختلف أساسًا في البيانات: الحدود، والمعدلات، والمدد، والأعلام، والحقول المطلوبة.
- حين يجب إضافة أنواع جديدة أو ضبطها دون إصدار شيفرة، على يد أشخاص ليسوا مطورين.
- حين تشكّل الأنواع تسلسلًا هرميًا طبيعيًا تُورث فيه أغلب القيم وتُعاد تعريف قلة منها.
- حين تتشارك نسخ كثيرة كل نوع، وتريد تخزين تلك البيانات المشتركة وتغييرها في مكان واحد.
- حين تبني لعبة، أو فهرسًا، أو أداة سير عمل، أو نظام منتجات تأمينية أو مصرفية يهيّئ فيه المصممون أو المحللون «منتجات» أو «سلالات».

## متى لا تستخدمه

- حين توجد أنواع قليلة ونادرًا ما تتغير. فالأصناف الفرعية، أو الاتحاد المميَّز مع `switch`، تحتفظ بالفحص وقت الترجمة وأسهل في القراءة؛ انظر [استبدال رمز النوع بأصناف فرعية](../استبدال-رمز-النوع-بأصناف-فرعية/).
- حين تختلف الأنواع أساسًا في *السلوك*، لا البيانات. لا تستطيع البيانات التعبير عن خوارزميات جديدة اعتباطية؛ وستنتهي ببناء مفسّر. استخدم الأصناف الفرعية أو [الاستراتيجية](../الاستراتيجية/)، أو إن كان يجب حقًا أن تكون القواعد قابلة للتهيئة، [محرك القواعد](../محرك-القواعد/) مقصودًا.
- حين تحتاج كل نسخة، لا كل نوع، إلى سمات اعتباطية. فتلك مشكلة [نموذج الكيان والسمة والقيمة](../نموذج-الكيان-والسمة-والقيمة/)، بكلفها الخاصة.
- حين تريد كائنات جديدة بنسخ مثال مهيأ. فذلك [النموذج الأولي](../النموذج-الأولي/)، الذي يستنسخ نسخة بدلًا من الإشارة إلى نوع مشترك.
- حين يكون الهدف مجرد توفير الذاكرة بمشاركة حالة غير قابلة للتغيير بين كائنات صغيرة كثيرة، دون مفهوم الأنواع التي يعرّفها المستخدم. فذلك [وزن الذبابة](../وزن-الذبابة/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| الأنواع الجديدة بيانات: لا تغيير في الشيفرة، ولا نشر | لم يعد المترجم يفحص الأنواع؛ وينتقل التحقق إلى وقت التحميل ووقت التشغيل |
| يستطيع غير المطورين تعريف الأنواع وضبطها | السلوك الذي يتجاوز المعاملات القابلة للتهيئة ما زال يحتاج إلى شيفرة، وقد يكون الحد غير واضح |
| تُخزَّن البيانات المشتركة مرة واحدة وتُغيَّر في مكان واحد | كائنان لكل مفهوم (النوع والنسخة) يجعلان النموذج أقل وضوحًا في القراءة |
| يمكن إعادة تشكيل تسلسلات الأنواع دون إعادة هيكلة الأصناف | البيانات السيئة (دورة، أو قيمة مفقودة) قد تكسر الإنتاج إن لم يُتحقق منها |
| يتسع لمئات الأنواع دون انفجار الأصناف | يميل إلى النمو منصةً داخلية إن صار كل سلوك قابلًا للتهيئة |

التوتر المحوري بين المرونة لمن يعرّفون الأنواع والأمان لمن يصونون الشيفرة. نقل الأنواع من نظام الأنواع إلى البيانات يسلّم التحكم للأعمال ويزيل إصدارًا من كل تغيير، لكنه يزيل أيضًا المترجم من الحلقة ويستدعي انجرافًا بطيئًا نحو لغة برمجة منزلية الصنع. ارسم الحد صراحةً: تختار البيانات القيم وتنتقي بين سلوكيات مسمّاة؛ وتعرّف الشيفرة ما هي تلك السلوكيات. وحين يبدأ الناس بطلب شروط وحلقات في جدول الأنواع، توقف وأعد النظر، لأن ذلك الطريق يقود إلى [تأثير المنصة الداخلية](../تأثير-المنصة-الداخلية/).

## ملاحظات التنفيذ

- **تحقق من الفهرس كله وقت التحميل.** افحص أن الآباء موجودون، وأنه لا توجد دورات، وأن القيم الموروثة المطلوبة تُحل، وأن مفاتيح الاستراتيجيات تقابل شيفرة معروفة. وارفض الفهرس السيئ قبل أن يصل إلى إتمام الشراء.
- **اجعل كائنات النوع غير قابلة للتغيير.** حمّلها مرة واحدة، وشاركها، وأعد تحميل الفهرس كله ذريًا حين تتغير التعريفات. وتغيير نوع بينما تستخدمه النسخ يسبب قراءات غير متسقة.
- **قرّر كيف تعمل الوراثة.** يناقش نيستروم نسخ القيم الموروثة إلى الأسفل حين تُحمَّل الأنواع مقابل التفويض إلى الأب عند كل وصول. النسخ إلى الأسفل أسرع وأبسط في الاستدلال؛ والتفويض يعكس تعديلات الأب دون إعادة تحميل.
- **خزّن مرجع النوع، لا بيانات النوع.** احفظ `typeId` على كل صف منتج. فنسخ الرموز الضريبية إلى كل منتج يُبطل النمط ويجعل التغييرات غير متسقة.
- **أصدر نسخًا من تعريفات الأنواع حين يهم التاريخ.** ينبغي أن يحتفظ طلب قُدّم تحت سياسة مرتجعات 30 يومًا بتلك السياسة حتى لو تغير النوع لاحقًا؛ التقط القيم ذات الصلة على الطلب.
- **احتفظ بمخرج محدد الأنواع.** حيث تتصرف الأنواع بشكل مختلف حقًا، اربط حقل نوع بـ[الاستراتيجية](../الاستراتيجية/) مسجّلة في الشيفرة، بدلًا من ترميز السلوك سلاسل نصية تُفسَّر.
- **اختبر ببيانات فهرس حقيقية.** شغّل التحقق من فهرسك في التكامل المستمر على نسخة من تعريفات الإنتاج حتى تُلتقط البيانات السيئة قبل ترقيتها.

## استخدامات معروفة

- تعرّف محركات الألعاب والألعاب عادةً الوحوش والعناصر والأسلحة ملفات بيانات مدخلاتها كائنات نوع، كما يصف فصل «Type Object» لدى نيستروم.
- تتيح متتبعات المشكلات مثل Jira للمسؤولين تعريف أنواع المشكلات وحقولها تهيئةً لا شيفرة.
- تنمذج منصات التجارة الإلكترونية عادةً أنواع منتجات أو قوالب منتجات تعرّف السمات التي يجب أن يملكها المنتج.
- تجعل Smalltalk واللغات الانعكاسية الأخرى الأصناف نفسها كائنات وقت التشغيل، وهذا الشكل على مستوى اللغة من الفكرة نفسها؛ انظر [الصنف الوصفي](https://en.wikipedia.org/wiki/Metaclass).

## أنماط ذات صلة

- [وزن الذبابة](../وزن-الذبابة/): يشارك البيانات بين كائنات كثيرة أيضًا؛ تشبه البيانات المشتركة لكائن النوع الحالة الجوهرية لوزن الذبابة، لكن كائن النوع يتعلق بتعريف الأنواع وقت التشغيل.
- [النموذج الأولي](../النموذج-الأولي/): ينشئ الكائنات باستنساخ مثال مهيأ بدلًا من الإشارة إلى نوع مشترك.
- [الاستراتيجية](../الاستراتيجية/): الطريقة المعتادة لتمكين نوع معرّف بالبيانات من الاختيار بين سلوكيات مكتوبة في الشيفرة.
- [نموذج الكيان والسمة والقيمة](../نموذج-الكيان-والسمة-والقيمة/): يخزّن سمات اعتباطية لكل نسخة صفوفًا؛ وكثيرًا ما يُستخدم مع كائن النوع لتعريف السمات التي يتطلبها كل نوع.
- [استبدال رمز النوع بأصناف فرعية](../استبدال-رمز-النوع-بأصناف-فرعية/): الخطوة المعاكسة، المناسبة حين تكون الأنواع قليلة وتختلف في السلوك.
- [تخطيط البيانات الوصفية](../تخطيط-البيانات-الوصفية/): طريقة أخرى لنقل البنية من الشيفرة إلى البيانات.
- [محرك القواعد](../محرك-القواعد/): حيث تنتهي إن كان يجب أن تحمل الأنواع منطقًا قابلًا للتهيئة بدلًا من قيم قابلة للتهيئة.
- [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/): المبدأ الذي يطبّقه كائن النوع على التصنيف.

## المراجع وقراءات إضافية

- Ralph Johnson وBobby Woolf، «Type Object»، في Robert C. Martin وDirk Riehle وFrank Buschmann (محررون)، *Pattern Languages of Program Design 3*، Addison-Wesley، 1998. الوصف الأصلي للنمط.
- Robert Nystrom، *Game Programming Patterns*، Genever Benning، 2014، «Type Object». <https://gameprogrammingpatterns.com/type-object.html>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. انظر وزن الذبابة والنموذج الأولي والاستراتيجية للأنماط المجاورة.
- Martin Fowler، *Analysis Patterns: Reusable Object Models*، Addison-Wesley، 1997. يناقش الفصل بين مستوى المعرفة والمستوى التشغيلي، وهي فكرة نمذجة وثيقة الصلة.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. انظر «Replace Type Code with Subclasses» للاتجاه المعاكس. <https://martinfowler.com/books/refactoring.html>
- ويكيبيديا، «Metaobject». <https://en.wikipedia.org/wiki/Metaobject>
- ويكيبيديا، «Data-driven programming». <https://en.wikipedia.org/wiki/Data-driven_programming>
