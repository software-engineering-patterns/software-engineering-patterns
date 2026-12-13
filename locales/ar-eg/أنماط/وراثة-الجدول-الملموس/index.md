---
title: وراثة الجدول الملموس
slug: وراثة-الجدول-الملموس
category: enterprise-application
kind: pattern
summary: اربط هرم وراثة بجداول علائقية بجدول واحد مكتفٍ بذاته لكل صنف ملموس، يحمل كلٌّ منها كل حقل لذلك الصنف، بما فيها الموروثة.
aliases:
  - وراثة الجدول الملموس
  - جدول لكل صنف ملموس
  - جدول لكل نوع ملموس
  - وراثة جداول الأوراق
  - Concrete Table Inheritance
  - Table per Concrete Class
  - Table per Concrete Type
  - Leaf Table Inheritance
tags:
  - object-relational-mapping
  - persistence
  - inheritance
  - database-design
related:
  - وراثة-جدول-الصنف
  - وراثة-الجدول-الواحد
  - مُخطِّط-البيانات
  - حقل-الهوية
  - تخطيط-المفتاح-الأجنبي
  - تخطيط-البيانات-الوصفية
  - كائن-الاستعلام
---
# وراثة الجدول الملموس

## ملخص

تخزّن وراثة الجدول الملموس كل صنف ملموس في هرم وراثة في جدوله الخاص، ويحمل كل جدول من تلك كل عمود يحتاجه الصنف، بما في ذلك الحقول التي يرثها. ولا تحصل الأصناف العليا المجردة على جدول إطلاقًا. وقراءة كائن واحد أو كتابته تلمس جدولًا واحدًا بالضبط، ما يجعل الوصول إلى صنف واحد سريعًا وبسيطًا، بينما تحتاج الأسئلة الممتدة عبر الهرم كله `UNION` وتحتاج القواعد عبر الجداول مثل المفاتيح الفريدة عناية إضافية.

## أسماء أخرى

جدول لكل صنف ملموس في Hibernate (`InheritanceType.TABLE_PER_CLASS`)، وجدول لكل نوع ملموس (TPC) في Entity Framework Core، ووراثة جداول الأوراق في بعض الكتابات. ويسمّيها SQLAlchemy وراثة الجدول الملموس.

## الغرض

تمثيل كل صنف ملموس جدولًا واحدًا كاملًا مستقلًا، حتى يعيش كل كائن في صف واحد بالضبط ولا تحتاج الحالة الشائعة للعمل بنوع واحد معروف إلى ربطات ولا أعمدة غير مستخدمة.

## المشكلة

تخيّل متجرًا يبيع نوعين مختلفين جدًا من المنتجات. للمنتجات المادية وزن، وأبعاد طرد، وفئة شحن، وصندوق في المستودع. وللمنتجات الرقمية رابط تنزيل، وحجم ملف، وعدد مقاعد ترخيص. ويتشارك الاثنان SKU (وحدة حفظ المخزون)، واسمًا، وسعرًا، وعلامة نشاط، فتنمذج في الشيفرة `Product` مجردًا تحته `PhysicalProduct` و`DigitalProduct`.

لا تتعامل خدمة التنفيذ إلا مع المنتجات المادية: تلتقطها، وتعبئها، وتزنها، آلاف المرات في الساعة. ولا تتعامل خدمة الترخيص إلا مع المنتجات الرقمية. ولا تريد أيٌّ منهما رؤية صفوف الأخرى أو أعمدتها.

مع وراثة الجدول الواحد، تقرأ الخدمتان جدول `products` عريضًا واحدًا مليئًا بأعمدة فارغة لنصف الصفوف، ولا تستطيع جعل `weight_grams` `NOT NULL`. ومع وراثة جدول الصنف، يربط كل بحث تنفيذ `products` بـ`physical_products`، ويلمس كل إدراج جدولين. وكلاهما يدفع كلفة [تعدد أشكال](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)) لا تستخدمه هاتان الخدمتان أبدًا.

ما تريده أن يكون «المنتج المادي» صفًا واحدًا في جدول واحد، بكل عمود ذي معنى ومقيد، وأن يوجد `Product` المجرد في الشيفرة دون فرض جدول خاص به.

## السياق والقوى المؤثرة

- **أغلب الوصول بنوع ملموس معروف.** تعمل كل ميزة، أو شاشة، أو خدمة بنوع واحد من الكائنات.
- **ينبغي أن يكون كل جدول واصفًا لنفسه.** ينطبق كل عمود على كل صف، فتكون قيود `NOT NULL` و`CHECK` صادقة.
- **تضيف الربطات والكتابات متعددة الجداول زمن استجابة وتنازعًا على الأقفال.** وتجنبها يساعد المسارات الساخنة.
- **ما زالت بعض الأسئلة تمتد عبر الهرم.** يحتاج البحث بالاسم، و«هل هذا SKU مأخوذ»، أو تقرير أسعار على مستوى الموقع كل المنتجات.
- **يجب أن تكون الهوية فريدة عبر الهرم.** يجب أن يعني بند طلب يقول «المنتج 9f3c...» منتجًا واحدًا، في أي جدول عاش.
- **تغييرات الصنف الأعلى تتموج.** يجب إضافة حقل يُضاف إلى الصنف المجرد إلى كل جدول ملموس.

## الحل

امنح كل صنف ملموس جدوله الخاص. وفي ذلك الجدول تذهب أعمدة حقول الصنف الخاصة ولكل حقل يرثه من أصنافه العليا. وليس للأصناف المجردة جدول؛ وتظهر حقولها، مكررة، في كل جدول ملموس تحتها. والكائن الواحد صف واحد في جدول واحد.

لتحميل كائن تعرف صنفه، اقرأ الجدول الواحد. ولتحميل كائن لا تعرف صنفه، إما استعلم كل جدول ملموس (عادةً بـ`UNION ALL` على الأعمدة المشتركة)، أو احتفظ بمعلومات كافية في مكان آخر، مثل الصف المشير، لمعرفة أي جدول تبحث فيه.

ولأنه لا يوجد جدول مشترك، لا تستطيع قاعدة البيانات وحدها ضمان أن معرّفًا أو SKU فريد عبر الجداول. وتحل ذلك بمفاتيح فريدة بالبناء (UUID أو تسلسل مشترك)، وبفحوص في التطبيق أو جدول مفاتيح مشترك صغير لمفاتيح العمل.

المشاركون:

- **الجداول الملموسة**: واحد لكل صنف ملموس، كلٌّ منها كامل ومستقل.
- **الأصناف المجردة**: لا توجد إلا في الشيفرة؛ وتتكرر حقولها في كل جدول ملموس.
- **مخطِّطات لكل صنف**: عادةً [مُخطِّط البيانات](../مُخطِّط-البيانات/) واحد لكل صنف ملموس، كلٌّ منها بسيط بشكل تافه.
- **الباحث متعدد الأشكال**: مكوّن يجيب عن الأسئلة على مستوى الهرم باستعلام كل الجداول الملموسة ودمج النتائج.
- **مولّد المفاتيح**: مصدر المعرّفات الفريدة عبر كل الجداول (انظر [حقل الهوية](../حقل-الهوية/)).

## البنية

```mermaid
flowchart LR
    subgraph Code
        Product["Product (abstract)<br/>id, sku, name, priceCents, active"]
        Physical["PhysicalProduct<br/>weightGrams, shippingClass"]
        Digital["DigitalProduct<br/>downloadUrl, fileSizeBytes, licenseSeats"]
        Product --> Physical
        Product --> Digital
    end
    subgraph Database
        PT[("physical_products<br/>id, sku, name, price_cents, active,<br/>weight_grams, shipping_class")]
        DT[("digital_products<br/>id, sku, name, price_cents, active,<br/>download_url, file_size_bytes, license_seats")]
    end
    Physical -. "one row" .-> PT
    Digital -. "one row" .-> DT
```

ليس لـ`Product` جدول. يرتبط `PhysicalProduct` بـ`physical_products`، الذي يكرر الأعمدة المشتركة (`id`، و`sku`، و`name`، و`price_cents`، و`active`) بجانب أعمدته. ويفعل `DigitalProduct` الشيء نفسه في `digital_products`. ويقرأ استعلام التنفيذ جدولًا واحدًا بلا ربطات. ويقرأ بحث على مستوى الفهرس الجدولين ويدمجهما، ولا تتصف عبر ذلك الدمج إلا الأعمدة المشتركة.

## مثال

يكرر المخطط الأعمدة المشتركة في كل جدول. ويفرض جدول `product_skus` صغير تفرد SKU عبر الهرم، لأن أيًّا من الجدولين الملموسين لا يستطيع ذلك وحده.

```sql
CREATE TABLE product_skus (
  sku  text PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('physical', 'digital'))
);

CREATE TABLE physical_products (
  id             uuid PRIMARY KEY,
  sku            text NOT NULL UNIQUE REFERENCES product_skus (sku),
  name           text NOT NULL,
  price_cents    integer NOT NULL CHECK (price_cents >= 0),
  active         boolean NOT NULL,
  weight_grams   integer NOT NULL CHECK (weight_grams > 0),
  shipping_class text NOT NULL
);

CREATE TABLE digital_products (
  id              uuid PRIMARY KEY,
  sku             text NOT NULL UNIQUE REFERENCES product_skus (sku),
  name            text NOT NULL,
  price_cents     integer NOT NULL CHECK (price_cents >= 0),
  active          boolean NOT NULL,
  download_url    text NOT NULL,
  file_size_bytes bigint NOT NULL,
  license_seats   integer NOT NULL CHECK (license_seats > 0)
);
```

أصناف النطاق:

```typescript
export type ProductKind = "physical" | "digital";
export type ShippingClass = "letter" | "parcel" | "freight";

export interface ProductFields {
  id: string;
  sku: string;
  name: string;
  priceCents: number;
  active: boolean;
}

export abstract class Product {
  abstract readonly kind: ProductKind;
  constructor(readonly fields: ProductFields) {}
}

export class PhysicalProduct extends Product {
  readonly kind = "physical";
  constructor(fields: ProductFields, readonly weightGrams: number, readonly shippingClass: ShippingClass) {
    super(fields);
  }
}

export class DigitalProduct extends Product {
  readonly kind = "digital";
  constructor(
    fields: ProductFields,
    readonly downloadUrl: string,
    readonly fileSizeBytes: number,
    readonly licenseSeats: number,
  ) {
    super(fields);
  }
}
```

لكل صنف ملموس مخطِّط جدول واحد عادي. ويعالج صنف أساسي مشترك الأعمدة الموروثة حتى لا تُكتب مرتين.

```typescript
export interface Sql {
  query<Row>(text: string, params?: readonly unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

interface ProductRow {
  id: string;
  sku: string;
  name: string;
  price_cents: number;
  active: boolean;
}

const fieldsFrom = (row: ProductRow): ProductFields => ({
  id: row.id,
  sku: row.sku,
  name: row.name,
  priceCents: row.price_cents,
  active: row.active,
});

abstract class ConcreteProductMapper<T extends Product, Row extends ProductRow> {
  protected abstract readonly table: string;
  protected abstract readonly kind: ProductKind;
  protected abstract ownColumns(product: T): Record<string, unknown>;
  protected abstract load(row: Row): T;

  constructor(protected readonly db: Sql) {}

  async insert(product: T): Promise<void> {
    const f = product.fields;
    const columns: Record<string, unknown> = {
      id: f.id, sku: f.sku, name: f.name, price_cents: f.priceCents, active: f.active,
      ...this.ownColumns(product),
    };
    const names = Object.keys(columns);
    const placeholders = names.map((_, i) => `$${i + 1}`).join(", ");
    await this.db.transaction(async (tx) => {
      await tx.query("INSERT INTO product_skus (sku, kind) VALUES ($1, $2)", [f.sku, this.kind]);
      await tx.query(
        `INSERT INTO ${this.table} (${names.join(", ")}) VALUES (${placeholders})`,
        Object.values(columns),
      );
    });
  }

  async findById(id: string): Promise<T | undefined> {
    const [row] = await this.db.query<Row>(`SELECT * FROM ${this.table} WHERE id = $1`, [id]);
    return row ? this.load(row) : undefined;
  }

  async findActive(): Promise<T[]> {
    const rows = await this.db.query<Row>(`SELECT * FROM ${this.table} WHERE active ORDER BY name`);
    return rows.map((row) => this.load(row));
  }
}

interface PhysicalRow extends ProductRow {
  weight_grams: number;
  shipping_class: ShippingClass;
}

export class PhysicalProductMapper extends ConcreteProductMapper<PhysicalProduct, PhysicalRow> {
  protected readonly table = "physical_products";
  protected readonly kind = "physical";
  protected ownColumns(p: PhysicalProduct) {
    return { weight_grams: p.weightGrams, shipping_class: p.shippingClass };
  }
  protected load(row: PhysicalRow) {
    return new PhysicalProduct(fieldsFrom(row), row.weight_grams, row.shipping_class);
  }
}

interface DigitalRow extends ProductRow {
  download_url: string;
  file_size_bytes: string; // bigint arrives as a string from most drivers
  license_seats: number;
}

export class DigitalProductMapper extends ConcreteProductMapper<DigitalProduct, DigitalRow> {
  protected readonly table = "digital_products";
  protected readonly kind = "digital";
  protected ownColumns(p: DigitalProduct) {
    return { download_url: p.downloadUrl, file_size_bytes: p.fileSizeBytes, license_seats: p.licenseSeats };
  }
  protected load(row: DigitalRow) {
    return new DigitalProduct(fieldsFrom(row), row.download_url, Number(row.file_size_bytes), row.license_seats);
  }
}
```

تمر الأسئلة على مستوى الهرم عبر باحث منفصل يوحّد الأعمدة المشتركة ثم، عند الحاجة، يفوّض إلى المخطِّط الملموس الصحيح:

```typescript
export interface ProductSummary extends ProductFields {
  kind: ProductKind;
}

export class ProductCatalog {
  constructor(
    private readonly db: Sql,
    private readonly physical: PhysicalProductMapper,
    private readonly digital: DigitalProductMapper,
  ) {}

  async search(term: string, limit = 20): Promise<ProductSummary[]> {
    const rows = await this.db.query<ProductRow & { kind: ProductKind }>(
      `SELECT id, sku, name, price_cents, active, 'physical' AS kind FROM physical_products
         WHERE active AND name ILIKE $1
       UNION ALL
       SELECT id, sku, name, price_cents, active, 'digital' AS kind FROM digital_products
         WHERE active AND name ILIKE $1
       ORDER BY name
       LIMIT $2`,
      [`%${term}%`, limit],
    );
    return rows.map((row) => ({ ...fieldsFrom(row), kind: row.kind }));
  }

  async load(summary: ProductSummary): Promise<Product | undefined> {
    return summary.kind === "physical"
      ? this.physical.findById(summary.id)
      : this.digital.findById(summary.id);
  }
}
```

عند الاستخدام، تلمس خدمة التنفيذ جدولًا واحدًا لا غير، بينما يدفع بحث واجهة المتجر ثمن الاتحاد:

```typescript
const physical = new PhysicalProductMapper(db);
const digital = new DigitalProductMapper(db);
const catalog = new ProductCatalog(db, physical, digital);

await physical.insert(
  new PhysicalProduct(
    { id: crypto.randomUUID(), sku: "MUG-BLUE-12", name: "Blue mug", priceCents: 1_800, active: true },
    420,
    "parcel",
  ),
);

const shippable = await physical.findActive(); // one table, no joins
const hits = await catalog.search("mug");      // both tables, shared columns only
const first = hits[0] ? await catalog.load(hits[0]) : undefined;
console.log(shippable.length, first?.kind);
```

يأتي اسم الجدول في المخطِّط من ثابت، لا من مدخلات المستخدم أبدًا، فإدراج السلسلة آمن؛ وما زالت كل قيمة تمر عبر معامل مربوط لتجنب [حقن SQL](https://en.wikipedia.org/wiki/SQL_injection).

## متى تستخدمه

- حين تستهدف تقريبًا كل القراءات والكتابات صنفًا ملموسًا واحدًا معروفًا، وتكون الاستعلامات على مستوى الهرم نادرة أو يمكن أن تكون أبطأ.
- حين تتشارك الأصناف الملموسة حقولًا قليلة ولها حقول خاصة كثيرة، فيكون جدول واحد في الغالب فارغًا.
- حين تملك فرق أو خدمات مختلفة أنواعًا ملموسة مختلفة وتريد جداول مستقلة تستطيع فهرستها، وتقسيمها، وترحيلها وفق جدولها الزمني.
- حين يكون الصنف الأعلى وسيلة لإعادة استخدام الشيفرة لا مفهومًا تحتاج جداول أخرى الإشارة إليه.
- حين تريد أقل الأجزاء المتحركة لكل كائن: صف واحد، وجدول واحد، ومخطِّط بسيط واحد.

## متى لا تستخدمه

- حين تحتاج جداول أخرى إلى مفتاح أجنبي إلى «أي منتج» (بنود الطلبات، والمراجعات، وقوائم الأمنيات). فدون جدول مشترك لا شيء للإشارة إليه؛ وتمنحك [وراثة جدول الصنف](../وراثة-جدول-الصنف/) واحدًا.
- حين تكون الاستعلامات متعددة الأشكال شائعة، مثل سرد مجموعات مختلطة في تغذية واحدة مرتبة ومقسمة إلى صفحات. فالاتحادات على جداول كثيرة بطيئة الكتابة، وصعبة الفهرسة، ومؤلمة التقسيم إلى صفحات.
- حين يتغير الصنف الأعلى كثيرًا. فكل حقل مشترك جديد ترحيل على كل جدول ملموس، وهذا سهل الخطأ.
- حين يكون الهرم صغيرًا وتختلف الأصناف الفرعية بعمود أو اثنين. فـ[وراثة الجدول الواحد](../وراثة-الجدول-الواحد/) أبسط وتدعم الاستعلامات متعددة الأشكال مجانًا.
- حين تغيّر الكائنات صنفها الملموس خلال حياتها، وهذا يعني هنا نقل صف من جدول إلى آخر.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| الكائن الواحد صف واحد في جدول واحد؛ لا ربطات للوصول إلى صنف واحد | تحتاج الاستعلامات على مستوى الهرم `UNION ALL` عبر كل جدول ملموس |
| ينطبق كل عمود على كل صف، فتكون القيود صادقة | لا جدول واحد للإشارة إليه، فلا تمكن المفاتيح الأجنبية إلى النوع الأساسي |
| يمكن فهرسة كل جدول، وتقسيمه، وضبطه لحمل عمله | يجب إبقاء المعرّفات ومفاتيح العمل فريدة عبر الجداول بوسائل أخرى |
| مخطِّطات بسيطة، وإدراجات بسيطة، ولا معاملات متعددة الجداول لكائن واحد | تتكرر الأعمدة المشتركة؛ وتغيير الصنف الأعلى ترحيل على كل جدول |
| إضافة صنف ملموس تضيف جدولًا دون لمس غيره | نقل كائن إلى صنف آخر يعني نقل صفه بين الجداول |
| الجداول سهلة الفهم للقرّاء الخارجيين | يجب أن تعرف التقارير على «كل المنتجات» كل جدول وتواكب إضافة الجداول |

التوتر المحوري بين الوصول السريع المستقل إلى كل نوع ملموس والقدرة على معاملة الهرم شيئًا واحدًا. تحسّن وراثة الجدول الملموس بقوة للأول: إنها أبسط تخطيط ممكن حين تعمل الشيفرة بصنف واحد في كل مرة. وتتخلى عن الهوية المشتركة التي تجعل الإشارات والاستعلامات عبر الأنواع سهلة. فإن وجدت نفسك تكتب `UNION` نفسه في عدة أماكن، أو تتمنى مفتاحًا أجنبيًا إلى الصنف الأساسي، فالهرم يُستخدم بتعدد أشكال أكثر مما يتوقع هذا النمط، وستخدمك وراثة جدول الصنف أو وراثة الجدول الواحد أفضل.

## ملاحظات التنفيذ

- **اجعل المفاتيح الأساسية فريدة عبر الجداول.** استخدم UUID أو تسلسل قاعدة بيانات مشتركًا واحدًا لكل الجداول الملموسة. فعدادات الزيادة التلقائية المنفصلة لكل جدول ستوزع `id` نفسه مرتين، وستخلط حينها [خريطة الهوية](../خريطة-الهوية/) المفهرسة بـ`id` فقط بين كائنين.
- **احرس مفاتيح العمل صراحةً.** يُحتاج جدول مفاتيح صغير (مثل `product_skus` أعلاه)، أو مُطلِق، أو فحص في خدمة واحدة لإبقاء قيم مثل SKU فريدة عبر الجداول.
- **تعامل مع الإشارات إلى النوع الأساسي عن قصد.** الخيارات الشائعة زوج أعمدة (`product_kind`، و`product_id`) بلا مفتاح أجنبي مفروض من قاعدة البيانات، أو عمود مفتاح أجنبي قابل للفراغ لكل جدول ملموس مع `CHECK` بأن واحدًا بالضبط معيّن. وكلاهما التفاف، فعدّ كم تحتاج منها قبل اختيار هذا النمط.
- **أبقِ الاتحاد في مكان واحد.** ضع الاستعلامات على مستوى الهرم في باحث واحد أو عرض قاعدة بيانات حتى يُضاف جدول ملموس جديد في موضع واحد. اختر الأعمدة المشتركة فقط، محشوة بـ`NULL` لأي شيء آخر، واسرد الأعمدة صراحةً بدلًا من الاعتماد على ترتيب أعمدة `SELECT *`.
- **أتمت الأعمدة المشتركة.** يجب أن يضرب تغيير حقل في الصنف الأعلى كل جدول؛ ولّد الترحيلات من تعريفات الأصناف أو [تخطيط البيانات الوصفية](../تخطيط-البيانات-الوصفية/) بدلًا من تعديل كلٍّ يدويًا.
- **اعرف الميزات المدمجة في قاعدة بياناتك.** تتيح وراثة الجداول في PostgreSQL لجدول أب استعلام أبنائه تلقائيًا، وهذا يشبه هذا النمط، لكن توثيقها يحذّر من أن قيود التفرد والمفاتيح الأجنبية لا تمتد عبر الأب والأبناء.
- **اختبر الثوابت عبر الجداول.** اكتب اختبارات تحاول إدراج معرّفات وSKU مكررة عبر الجداول، إذ لا قيد منفرد يحميك.

## استخدامات معروفة

- يدعم Hibernate وJakarta Persistence API هذا التخطيط بـ`@Inheritance(strategy = InheritanceType.TABLE_PER_CLASS)`، مستخدمين استعلامات `UNION` للتحميلات متعددة الأشكال.
- يدعمه Entity Framework Core استراتيجيةَ جدول لكل نوع ملموس (TPC) منذ EF Core 7.0، ويوصي توثيقه بتوليد مفاتيح فريد عبر الجداول، مثل التسلسلات أو GUID.
- يدعم SQLAlchemy وراثة الجدول الملموس، بما في ذلك التحميل متعدد الأشكال عبر اتحاد.
- تنتج الأصناف الأساسية المجردة في Django تخطيط الجداول نفسه: يحصل كل نموذج ابن على جدول بالحقول الموروثة، ولا يحصل الأب المجرد على شيء، رغم أن Django لا يقدّم استعلامات متعددة الأشكال عبرها.
- يوثّق TypeORM هذا التخطيط باسم «Concrete Table Inheritance» باستخدام كيان أساسي مجرد.

## أنماط ذات صلة

- [وراثة جدول الصنف](../وراثة-جدول-الصنف/): جدول واحد لكل صنف بمفاتيح مشتركة؛ تدعم الإشارات إلى النوع الأساسي بكلفة الربطات.
- [وراثة الجدول الواحد](../وراثة-الجدول-الواحد/): الهرم كله في جدول واحد؛ استعلامات متعددة الأشكال رخيصة، وأعمدة فارغة كثيرة.
- [مُخطِّط البيانات](../مُخطِّط-البيانات/): الطبقة التي تطبّق التخطيط؛ هنا، عادةً مخطِّط صغير واحد لكل صنف ملموس.
- [حقل الهوية](../حقل-الهوية/): يجب أن تكون الهوية فريدة عبر كل الجداول الملموسة، ما يشكّل كيف تولّدها.
- [تخطيط المفتاح الأجنبي](../تخطيط-المفتاح-الأجنبي/): أصعب هنا، لأنه لا يوجد جدول هدف واحد للإشارات إلى النوع الأساسي.
- [تخطيط البيانات الوصفية](../تخطيط-البيانات-الوصفية/): يتيح لمخطِّط كائنات علائقي توليد الأعمدة المكررة واستعلامات الاتحاد من إعلان واحد.
- [كائن الاستعلام](../كائن-الاستعلام/): موطن جيد للاتحاد على مستوى الهرم حتى لا يكرره المستدعون.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. مدخل الفهرس الأصلي، بما في ذلك نقاش المفاتيح التي يجب أن تكون فريدة عبر الجداول. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Concrete Table Inheritance»، Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/concreteTableInheritance.html>
- Scott W. Ambler، «Mapping Objects to Relational Databases: O/R Mapping In Detail»، agiledata.org. <http://www.agiledata.org/essays/mappingObjects.html>
- Microsoft، «Inheritance»، توثيق Entity Framework Core. يتناول استراتيجية TPC ومتطلبات توليد مفاتيحها. <https://learn.microsoft.com/en-us/ef/core/modeling/inheritance>
- Hibernate ORM User Guide، قسم «Inheritance». <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- توثيق SQLAlchemy، «Mapping Class Inheritance Hierarchies». <https://docs.sqlalchemy.org/en/20/orm/inheritance.html>
- توثيق PostgreSQL، «Inheritance». يتضمن التحذيرات بشأن قيود التفرد والمفاتيح الأجنبية عبر الجداول الوارثة. <https://www.postgresql.org/docs/current/ddl-inherit.html>
- ويكيبيديا، «Object-relational mapping». <https://en.wikipedia.org/wiki/Object%E2%80%93relational_mapping>
