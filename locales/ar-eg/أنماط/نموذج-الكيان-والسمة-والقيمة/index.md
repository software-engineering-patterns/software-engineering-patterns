---
title: نموذج الكيان والسمة والقيمة
slug: نموذج-الكيان-والسمة-والقيمة
category: data
kind: pattern
summary: خزّن السمات المتناثرة المفتوحة صفوفًا من (الكيان، والسمة، والقيمة) بدلًا من أعمدة، مقايضًا بساطة الاستعلام والسلامة بمرونة المخطط.
aliases:
  - نموذج الكيان والسمة والقيمة
  - EAV
  - المخطط المفتوح
  - نموذج قاعدة البيانات العمودي
  - نموذج الكائن والسمة والقيمة
  - Entity-Attribute-Value Model
  - Open schema
  - Vertical database model
  - Object-attribute-value model
tags:
  - relational-databases
  - schema-design
  - sparse-data
  - metadata-driven
related:
  - الكائن-الكبير-المتسلسل
  - وراثة-الجدول-الواحد
  - وراثة-جدول-الصنف
  - وراثة-الجدول-الملموس
  - الاستمرارية-متعددة-اللغات
  - إلغاء-التطبيع
---
# نموذج الكيان والسمة والقيمة

## ملخص

يخزّن نموذج الكيان والسمة والقيمة (EAV) البيانات صفوفًا ضيقة من ثلاثة أجزاء: أي كيان، وأي سمة، وما القيمة. وإضافة سمة جديدة تعني إدراج صف في جدول بيانات وصفية، لا تعديل جدول. ويناسب السمات المتناثرة، سريعة التغير، المعرّفة من المستخدم، وهو مشهور بسوء الاستخدام: بوصفه مخططًا عام الغرض يتخلى عن الأنواع، والقيود، والاستعلامات البسيطة، ولهذا يدرجه Bill Karwin بين أنماط SQL المضادة.

## أسماء أخرى

EAV، والمخطط المفتوح (open schema)، ونموذج قاعدة البيانات العمودي (vertical database model)، ونموذج الكائن والسمة والقيمة (object-attribute-value model)، وفي الأنظمة السريرية، «نمذجة الصفوف» للملاحظات. ويُسمى متغير ببيانات وصفية للأصناف والعلاقات EAV/CR.

## الغرض

السماح لقاعدة بيانات علائقية بحمل كيانات مجموعة سماتها كبيرة، ومتناثرة، ومعرّفة وقت التشغيل، بنقل تعريفات السمات من المخطط إلى البيانات، مع الحفاظ على بيانات وصفية كافية (الأنواع، والقيم المسموح بها، وأعلام الإلزام) للتحقق من تلك السمات وعرضها.

## المشكلة

تشغّل سوقًا إلكترونية. للحاسوب المحمول حجم شاشة، وذاكرة RAM، ومعالج، وعمر بطارية. وللقميص مقاس، ولون، وقماش، وقصّة. وللدراجة حجم إطار، وقطر عجلة، وعدد سرعات. ويضيف مديرو الفئات فئات جديدة كل أسبوع ويريدون إضافة سمات («معدل التحديث» للشاشات، و«الجلد النباتي» للأحذية) دون انتظار ترحيل قاعدة بيانات ونشر.

ينتهي التصميم العلائقي الواضح، عمود لكل سمة في جدول `product`، بمئات الأعمدة، كلها تقريبًا فارغة لأي صف معين. وجدول لكل فئة أنظف لكنه يعني ترحيلًا كلما خطرت لمدير فئة فكرة، ويصبح البحث عبر الفئات اتحادًا على عشرات الجداول. وتواجه الأنظمة السريرية الشكل نفسه بنطاق أكبر: توجد عشرات آلاف الفحوص المخبرية والملاحظات الممكنة، وتسجّل أي زيارة مريض واحدة حفنة منها.

تحتاج تخزين سمات لا يعرفها المخطط مسبقًا، ومع ذلك تتيح للناس ترشيح المنتجات بـ«ذاكرة RAM لا تقل عن 16 جيجابايت».

## السياق والقوى المؤثرة

- **التناثر.** فضاء السمات الممكنة كبير؛ ويستخدم كل كيان مجموعة فرعية صغيرة. والجدول بعمود لكل سمة معظمه [قيم فارغة](https://en.wikipedia.org/wiki/Null_(SQL)).
- **معدل التغيير.** تظهر سمات جديدة كثيرًا، يعرّفها خبراء النطاق لا المطورون.
- **البنية التحتية العلائقية.** يعيش باقي النظام (الطلبات، والمخزون، والتقارير) في قاعدة بيانات علائقية بمعاملات، وتريد بيانات المنتجات هناك أيضًا.
- **السلامة.** لا تزال تريد الأنواع، والحقول الإلزامية، والقيم المسموح بها، التي كان تعريف العمود سيعطيك إياها مجانًا.
- **كلفة الاستعلام.** تتطلب إعادة بناء كيان واحد، أو الترشيح على عدة سمات، تدوير الصفوف عائدةً إلى أعمدة.
- **التقارير.** يتوقع المحللون وأدوات ذكاء الأعمال عمودًا واحدًا لكل سمة.

## الحل

قسّم البيانات إلى ثلاثة أنواع من الجداول:

- **جدول الكيانات.** صف لكل شيء (منتج، أو زيارة مريض)، بالسمات التي يملكها كل كيان أعمدةً عادية: المعرّف، والفئة، وتاريخ الإنشاء.
- **جدول السمات (البيانات الوصفية).** صف لكل تعريف سمة: الرمز، والتسمية، ونوع البيانات، والوحدة، والقيم المسموح بها، وهل هي إلزامية، وأي فئة تنطبق عليها.
- **جدول القيم.** صف لكل كيان وسمة لها قيمة: معرّف الكيان، ومعرّف السمة، والقيمة.

القيمة الجزء الصعب. يفقد عمود `TEXT` واحد الأنواع ويجعل `ORDER BY` ومرشحات النطاقات خاطئة. والإصلاح المعتاد عمود ذو نوع لكل نوع بيانات (`value_text` و`value_number` و`value_date` و`value_boolean`) مع فحص أن واحدًا بالضبط مضبوط، أو جدول قيم لكل نوع بيانات.

لا تدع التطبيقات المستخدمين يكتبون أسماء سمات اعتباطية أبدًا؛ تشير كل قيمة إلى سمة معرّفة، ويتحقق التطبيق من القيم مقابل البيانات الوصفية للسمة. وهذا النهج المدفوع بالبيانات الوصفية ما يفصل تصميم EAV منضبطًا، كما في الأنظمة السريرية التي وصفها Prakash Nadkarni وزملاؤه، عن النمط المضاد الذي يحذّر منه Karwin، حيث يحل جدول `(entity, attr_name, value)` بأسماء نصية حرة محل المخطط بهدوء.

أبقِ EAV على الأطراف. فالسمات التي يملكها كل كيان، وأي شيء تربط عليه، أو ترشّح، أو تجمّع باستمرار، تنتمي إلى أعمدة حقيقية.

## البنية

```mermaid
erDiagram
    CATEGORY ||--o{ PRODUCT : classifies
    CATEGORY ||--o{ ATTRIBUTE_DEFINITION : defines
    PRODUCT ||--o{ PRODUCT_ATTRIBUTE_VALUE : has
    ATTRIBUTE_DEFINITION ||--o{ PRODUCT_ATTRIBUTE_VALUE : types
    PRODUCT {
        uuid id PK
        text category_id FK
        text name
        int price_cents
    }
    ATTRIBUTE_DEFINITION {
        int id PK
        text category_id FK
        text code
        text data_type
        bool required
    }
    PRODUCT_ATTRIBUTE_VALUE {
        uuid product_id FK
        int attribute_id FK
        text value_text
        float value_number
        bool value_boolean
        date value_date
    }
```

يحمل `PRODUCT` ما يملكه كل منتج. ويقول `ATTRIBUTE_DEFINITION` أي السمات قد تستخدمها كل فئة وما نوع كلٍّ منها. ويحمل `PRODUCT_ATTRIBUTE_VALUE` صفًا لكل منتج وسمة، بالقيمة في العمود المطابق لنوع السمة. والمفتاح الأساسي لجدول القيم `(product_id, attribute_id)`، فلا يستطيع منتج حمل قيمتين لسمة واحدة.

## مثال

المخطط في PostgreSQL:

```sql
CREATE TABLE attribute_definition (
  id          serial PRIMARY KEY,
  category_id text NOT NULL REFERENCES category(id),
  code        text NOT NULL,
  label       text NOT NULL,
  data_type   text NOT NULL CHECK (data_type IN ('string', 'number', 'boolean', 'date')),
  required    boolean NOT NULL DEFAULT false,
  allowed     text[],
  UNIQUE (category_id, code)
);

CREATE TABLE product_attribute_value (
  product_id    uuid NOT NULL REFERENCES product(id) ON DELETE CASCADE,
  attribute_id  int  NOT NULL REFERENCES attribute_definition(id),
  value_text    text,
  value_number  double precision,
  value_boolean boolean,
  value_date    date,
  PRIMARY KEY (product_id, attribute_id),
  CHECK (num_nonnulls(value_text, value_number, value_boolean, value_date) = 1)
);
CREATE INDEX ON product_attribute_value (attribute_id, value_number);
CREATE INDEX ON product_attribute_value (attribute_id, value_text);
```

تتحقق طبقة التطبيق مقابل البيانات الوصفية، وتكتب قيمًا ذات أنواع، وتعيد تجميع الكيانات، وتبني استعلامات الترشيح. لاحظ أن كل مرشح يضيف ربطًا.

```typescript
type DataType = "string" | "number" | "boolean" | "date";
type AttributeValue = string | number | boolean | Date;

interface AttributeDefinition {
  id: number;
  code: string;
  label: string;
  dataType: DataType;
  required: boolean;
  allowed: string[] | null;
}

interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

const COLUMN: Record<DataType, string> = {
  string: "value_text",
  number: "value_number",
  boolean: "value_boolean",
  date: "value_date",
};

export class AttributeValidationError extends Error {}

export class ProductAttributeStore {
  constructor(private readonly db: Db) {}

  async definitions(categoryId: string): Promise<Map<string, AttributeDefinition>> {
    const rows = await this.db.query<AttributeDefinition>(
      `SELECT id, code, label, data_type AS "dataType", required, allowed
         FROM attribute_definition WHERE category_id = $1`,
      [categoryId],
    );
    return new Map(rows.map((d) => [d.code, d]));
  }

  async setAttributes(productId: string, categoryId: string, values: Record<string, AttributeValue>): Promise<void> {
    const defs = await this.definitions(categoryId);
    for (const def of defs.values()) {
      if (def.required && values[def.code] === undefined) {
        throw new AttributeValidationError(`${def.label} is required`);
      }
    }
    await this.db.transaction(async (tx) => {
      for (const [code, value] of Object.entries(values)) {
        const def = defs.get(code);
        if (!def) throw new AttributeValidationError(`Unknown attribute "${code}" for ${categoryId}`);
        checkType(def, value);
        const column = COLUMN[def.dataType];
        await tx.query(
          `INSERT INTO product_attribute_value (product_id, attribute_id, ${column})
           VALUES ($1, $2, $3)
           ON CONFLICT (product_id, attribute_id) DO UPDATE
             SET value_text = EXCLUDED.value_text, value_number = EXCLUDED.value_number,
                 value_boolean = EXCLUDED.value_boolean, value_date = EXCLUDED.value_date`,
          [productId, def.id, value],
        );
      }
    });
  }

  async getAttributes(productId: string): Promise<Record<string, AttributeValue>> {
    const rows = await this.db.query<{
      code: string;
      value_text: string | null;
      value_number: number | null;
      value_boolean: boolean | null;
      value_date: Date | null;
    }>(
      `SELECT d.code, v.value_text, v.value_number, v.value_boolean, v.value_date
         FROM product_attribute_value v
         JOIN attribute_definition d ON d.id = v.attribute_id
        WHERE v.product_id = $1`,
      [productId],
    );
    const result: Record<string, AttributeValue> = {};
    for (const r of rows) {
      result[r.code] = r.value_text ?? r.value_number ?? r.value_boolean ?? (r.value_date as Date);
    }
    return result;
  }

  /** Every filter becomes one more join against the value table. */
  async findProducts(
    categoryId: string,
    filters: { code: string; op: "=" | "<" | "<=" | ">" | ">="; value: AttributeValue }[],
  ): Promise<string[]> {
    const defs = await this.definitions(categoryId);
    const params: unknown[] = [categoryId];
    const joins = filters.map((f, i) => {
      const def = defs.get(f.code);
      if (!def) throw new AttributeValidationError(`Unknown attribute "${f.code}"`);
      checkType(def, f.value);
      params.push(def.id, f.value);
      const a = params.length - 1;
      return `JOIN product_attribute_value v${i}
                ON v${i}.product_id = p.id AND v${i}.attribute_id = $${a}
               AND v${i}.${COLUMN[def.dataType]} ${f.op} $${a + 1}`;
    });
    const rows = await this.db.query<{ id: string }>(
      `SELECT p.id FROM product p ${joins.join("\n")} WHERE p.category_id = $1`,
      params,
    );
    return rows.map((r) => r.id);
  }
}

function checkType(def: AttributeDefinition, value: AttributeValue): void {
  const ok =
    (def.dataType === "string" && typeof value === "string") ||
    (def.dataType === "number" && typeof value === "number" && Number.isFinite(value)) ||
    (def.dataType === "boolean" && typeof value === "boolean") ||
    (def.dataType === "date" && value instanceof Date);
  if (!ok) throw new AttributeValidationError(`${def.label} must be a ${def.dataType}`);
  if (def.allowed && !def.allowed.includes(String(value))) {
    throw new AttributeValidationError(`${def.label} must be one of ${def.allowed.join(", ")}`);
  }
}
```

استخدامه من خدمة كتالوج:

```typescript
declare const db: Db;
const attributes = new ProductAttributeStore(db);

await attributes.setAttributes("6f1c0e2a-8d4b-4c55-9a51-2d0c1b7e9f10", "laptops", {
  screen_inches: 14,
  ram_gb: 16,
  cpu_family: "arm",
  touchscreen: false,
});

const matches = await attributes.findProducts("laptops", [
  { code: "ram_gb", op: ">=", value: 16 },
  { code: "screen_inches", op: "<=", value: 14 },
]);
```

كود التحقق ثمن EAV وقد صار مرئيًا: كل ما كان نوع العمود، و`NOT NULL`، وقيد `CHECK` سيفرضه صار الآن منطق تطبيق، وأي كاتب يتجاوز هذا الصنف يتجاوز القواعد. واستعلام الترشيح الثمن الآخر: مرشحان يعنيان ربطين مقابل الجدول الكبير نفسه، وعشرة مرشحات تعني عشرة.

## متى تستخدمه

- حين تكون مجموعة السمات كبيرة ومتناثرة، ومعظم الكيانات تستخدم سمات قليلة: مواصفات المنتجات عبر فئات كثيرة، والملاحظات السريرية، ونتائج المختبر، والبيانات الوصفية للحساسات.
- حين يعرّف خبراء النطاق، لا المطورون، السمات الجديدة، ويحتاجون فعل ذلك دون ترحيلات مخطط.
- حين تحتاج بيانات وصفية على مستوى السمات على أي حال (التسميات، والوحدات، والقيم المسموح بها، وترتيب العرض) لقيادة النماذج والمرشحات المولّدة.
- حين تحتاج تدقيقًا أو تاريخًا لكل قيمة، حيث يكون صف لكل قيمة وحدة طبيعية للطوابع الزمنية والتأليف.
- حين تفتقر قاعدة بياناتك لنوع مستندات جيد، أو تتطلب الأنظمة أن تكون السمات صفوفًا قابلة للعنونة والتدقيق فرديًا.

## متى لا تستخدمه

- حين تكون السمات معروفة وقت التصميم وتتغير بضع مرات في السنة. استخدم الأعمدة والترحيلات؛ انظر [ترحيلات قاعدة البيانات ذات الإصدارات](../ترحيلات-قاعدة-البيانات-ذات-الإصدارات/).
- حين يتبع التنوع مجموعة صغيرة مستقرة من الأنواع الفرعية. استخدم [وراثة الجدول الواحد](../وراثة-الجدول-الواحد/) أو [وراثة جدول الصنف](../وراثة-جدول-الصنف/) أو [وراثة الجدول الملموس](../وراثة-الجدول-الملموس/).
- حين يكون لقاعدة بياناتك نوع عمود مستندات جيد مثل `jsonb` في PostgreSQL مع الفهرسة. فـ[الكائن الكبير المتسلسل](../الكائن-الكبير-المتسلسل/) أو عمود JSON بمخطط في كود التطبيق أبسط وأسرع عادةً.
- حين تهم قواعد سلامة البيانات أكثر من المرونة: مفاتيح خارجية من قيم السمات، أو تفرد عبر الكيانات، أو قيود عبر السمات.
- حين يكون عبء العمل الرئيسي تحليليًا. فتدوير بيانات EAV لكل تقرير بطيء ومعرض للأخطاء؛ حمّلها في جدول عريض أو [المخطط النجمي](../المخطط-النجمي/) أولًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| سمات جديدة دون تغييرات مخطط | تنتقل الأنواع، و`NOT NULL`، والمفاتيح الخارجية، وقيود `CHECK` إلى كود التطبيق |
| تخزين متناسب مع القيم الموجودة، لا مع السمات الممكنة | قراءة كيان واحد تعني صفوفًا كثيرة؛ والترشيح على N سمة يعني N ربطًا |
| تستطيع البيانات الوصفية قيادة النماذج، والتحقق، وأوجه البحث | الاستعلامات صعبة الكتابة، والتحسين، والتسليم للمحللين |
| يناسب التدقيق والتاريخ لكل قيمة بشكل طبيعي | لدى مخطط الاستعلامات إحصاءات ضعيفة على جدول يخلط كل سمة |
| يعمل في أي قاعدة بيانات علائقية | سهل الانزلاق إلى النمط المضاد: أسماء سمات نصية حرة، وقيم بلا أنواع، والنطاق كله في جدول واحد |

التوتر المحوري بين مرونة المخطط وكل ما يعطيك المخطط مجانًا. كل ضمان يوفره تعريف عمود (نوع، أو قيد، أو فهرس ذو معنى، أو استعلام مقروء) يجب إعادة بنائه يدويًا في تصميم EAV، وكل مطور يكتب استعلامًا ضده يجب أن يعرف القواعد المعاد بناؤها. وتلك الكلفة تستحق الدفع حين تكون السمات بيانات فعلًا، يعرّفها العمل ويغيّرها وقت التشغيل. ولا تستحق الدفع لتجنب كتابة الترحيلات. واليوم كثيرًا ما يكون عمود JSON ذو أنواع الحل الوسط الأفضل، ويكسب نموذج الكيان والسمة والقيمة مكانه أساسًا حيث تهم البيانات الوصفية لكل قيمة، أو التدقيق، أو قابلية النقل.

## ملاحظات التنفيذ

- **استخدم أعمدة قيم ذات أنواع،** أو جدول قيم لكل نوع. يجعل عمود نصي واحد المقارنات الرقمية والترتيب خاطئة.
- **لا تقبل أسماء السمات من المستخدمين مباشرة أبدًا.** حلّها دائمًا عبر جدول تعريفات السمات، بالمعرّف، كما يفعل المثال.
- **افهرس للمرشحات التي تقدمها:** يتيح `(attribute_id, value_number)` و`(attribute_id, value_text)` لمخطط الاستعلامات إيجاد الكيانات بقيمة سمة واحدة بسرعة.
- **دوّر للقراءات.** ابنِ عرضًا عريضًا مجسّدًا، أو فهرس بحث مثل Elasticsearch أو OpenSearch، لصفحات القوائم والبحث بالأوجه، وأبقِ EAV نظام السجل.
- **التصاميم الهجينة تعمل جيدًا.** السمات الشائعة أعمدةً، والمتناثرة في EAV أو JSON. ويفعل كتالوج Magento هذا بسمات ثابتة على جدول الكيانات.
- **أصدر البيانات الوصفية.** يحتاج تغيير نوع سمة أو قيمها المسموح بها ترحيلًا للقيم الموجودة، تمامًا كما سيحتاج تغيير عمود.
- **اختبر المتحقق كما تختبر مخططًا.** القيم الإلزامية المفقودة، والأنواع الخاطئة، والرموز المجهولة، والقيم خارج القائمة المسموح بها.

## استخدامات معروفة

- يخزّن Magento (Adobe Commerce) سمات الكتالوج والعملاء في جداول EAV مقسّمة حسب نوع البيانات.
- يسجّل OpenMRS، نظام السجلات الطبية مفتوح المصدر، الملاحظات السريرية صفوفَ مفاهيم وقيم.
- تحفظ منصة البحث السريري i2b2 الحقائق في جدول ملاحظات مركزي مفهرس بالمريض، والمفهوم، والزمن.
- يخزّن WordPress البيانات الوصفية الاعتباطية للمنشورات والمستخدمين في جدولي المفاتيح والقيم `wp_postmeta` و`wp_usermeta`.

## أنماط ذات صلة

- [الكائن الكبير المتسلسل](../الكائن-الكبير-المتسلسل/): يخزّن السمات المرنة مستندًا متسلسلًا واحدًا لكل كيان؛ وأعمدة JSON اليوم خليفته والبديل المعتاد عن EAV.
- [وراثة الجدول الواحد](../وراثة-الجدول-الواحد/): تعالج التنوع بين بضعة أنواع فرعية معروفة بأعمدة قابلة للفراغ.
- [وراثة جدول الصنف](../وراثة-جدول-الصنف/): جدول لكل نوع فرعي؛ أفضل حين تكون الأنواع الفرعية مستقرة.
- [وراثة الجدول الملموس](../وراثة-الجدول-الملموس/): جدول كامل لكل نوع فرعي ملموس، خيار حين نادرًا ما تتشارك الأنواع الفرعية الاستعلامات.
- [الاستمرارية متعددة اللغات](../الاستمرارية-متعددة-اللغات/): تضع بيانات السمات المرنة في مخزن مستندات بدلًا من إجبارها على صفوف علائقية.
- [إلغاء التطبيع](../إلغاء-التطبيع/): تدوير صفوف EAV في نماذج قراءة عريضة خطوة إلغاء تطبيع مقصودة.

## المراجع وقراءات إضافية

- Bill Karwin، *SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*، Pragmatic Bookshelf، 2022، فصل «Entity-Attribute-Value». <https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- ويكيبيديا، «Entity-attribute-value model». <https://en.wikipedia.org/wiki/Entity%E2%80%93attribute%E2%80%93value_model>
- Prakash M. Nadkarni، *Metadata-driven Software Systems in Biomedicine: Designing Systems that Can Adapt to Changing Knowledge*، Springer، 2011.
- Valentin Dinu وPrakash Nadkarni، «Guidelines for the effective use of entity-attribute-value modeling for biomedical databases»، *International Journal of Medical Informatics*، 2007.
- Prakash M. Nadkarni وآخرون، «Organization of heterogeneous scientific data using the EAV/CR representation»، *Journal of the American Medical Informatics Association*، 1999.
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، «Serialized LOB» وأنماط تعيين الوراثة، للبدائل.
- توثيق PostgreSQL، «JSON Types». <https://www.postgresql.org/docs/current/datatype-json.html>
- توثيق PostgreSQL، «hstore». <https://www.postgresql.org/docs/current/hstore.html>
