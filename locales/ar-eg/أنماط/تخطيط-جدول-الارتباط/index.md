---
title: تخطيط جدول الارتباط
slug: تخطيط-جدول-الارتباط
category: enterprise-application
kind: pattern
summary: خزّن ارتباط متعدد لمتعدد بين الكائنات جدولَ ربط منفصلًا تحمل صفوفه مفتاحًا أجنبيًا لكل جانب.
aliases:
  - تخطيط جدول الارتباط
  - جدول الربط
  - جدول الوصل
  - Association Table Mapping
  - Join Table
  - Link Table
  - Junction Table
tags:
  - object-relational-mapping
  - persistence
  - associations
  - relational-databases
related:
  - تخطيط-المفتاح-الأجنبي
  - حقل-الهوية
  - خريطة-الهوية
  - التحميل-الكسول
  - مُخطِّط-البيانات
  - مشكلة-استعلامات-n+1
  - نموذج-الكيان-والسمة-والقيمة
  - وحدة-العمل
---
# تخطيط جدول الارتباط

## ملخص

يخزّن تخطيط جدول الارتباط علاقة متعدد لمتعدد في جدول خاص بها. يقرن كل صف من جدول الربط ذلك مفتاح كائن بمفتاح كائن آخر، فينتج منتج في ثلاث فئات ثلاثة صفوف. وليس لجدول الربط صنف مقابل في الذاكرة: يقرؤه المخطِّط لملء المجموعات على الجانبين ويكتبه حين تتغير تلك المجموعات.

## أسماء أخرى

جدول الربط، أو جدول الوصل، أو جدول الإسناد المتقاطع. وفي نمذجة البيانات تُسمّى البنية نفسها [الكيان الترابطي](https://en.wikipedia.org/wiki/Associative_entity). وتسمّيه مخطِّطات الكائنات العلائقية عبر توصيفات مثل `@ManyToMany` مع `@JoinTable` في Java Persistence API، و`has_and_belongs_to_many` في Rails، والتنقلات المتخطية في Entity Framework Core.

## الغرض

تمثيل ارتباط [متعدد لمتعدد](https://en.wikipedia.org/wiki/Many-to-many_(data_model)) بين الكائنات في مخطط علائقي دون كسر الصيغة العادية، مع إبقاء النموذج في الذاكرة خاليًا من كائن ربط مصطنع.

## المشكلة

يبيع متجر إلكتروني منتجات، وتنتمي المنتجات إلى فئات. يظهر حذاء جري للمسارات تحت «الجري»، و«الأحذية»، و«تخفيضات الربيع». وتحتوي «تخفيضات الربيع» مئات المنتجات. وفي الذاكرة هذا سهل: لكل `Product` مصفوفة من إشارات `Category`.

لا يستطيع [تخطيط المفتاح الأجنبي](../تخطيط-المفتاح-الأجنبي/) تخزينه. فعمود مفتاح أجنبي على `products` يحمل فئة واحدة، لا ثلاثًا. ووضع المفتاح على `categories` يمنح كل فئة منتجًا واحدًا. يمكنك إضافة أعمدة `category_1`، و`category_2`، و`category_3`، لكن الفئة الرابعة تكسر المخطط ويجب أن يفحص كل استعلام الأعمدة الثلاثة. ويمكنك تخزين قائمة معرّفات مفصولة بفواصل في عمود نصي، وهو ما يسمّيه Bill Karwin النمط المضاد «Jaywalking»: لا قيد يستطيع حماية المعرّفات، ولا فهرس يستطيع إيجاد «كل المنتجات في الفئة 12» بكفاءة، والفئة المعاد تسميتها أو المحذوفة تترك قمامة خلفها.

الإجابة العلائقية جدول ثالث مهمته الوحيدة تسجيل أي الأزواج موجودة. والتحدي للتطبيق أن هذا الجدول ليس له كائن طبيعي. فالشيفرة التي تضيف فئة إلى منتج ينبغي ألا تضطر لبناء «ProductCategoryLink»؛ ويجب أن يخفي المخطِّط الجدول مع إبقائه صحيحًا وإبقاء التحميلات سريعة.

## السياق والقوى المؤثرة

- **لكلا الجانبين شركاء كثيرون.** لا يستطيع أيٌّ من الجدولين حمل الرابط دون تكرار الصفوف أو الأعمدة.
- **النموذج في الذاكرة يريد مجموعات عادية.** فئات المنتج قائمة من كائنات `Category`، وهذا ما ينبغي أن تراه شيفرة النطاق.
- **السلامة مهمة.** الرابط إلى منتج محذوف أو الزوج المكرر خلل تستطيع قاعدة البيانات منعه بالقيود ومفتاح أساسي مركّب.
- **التحميل يكلّف قفزة إضافية.** يجب أن يلمس كل تحميل منتج جدول الربط، وتحميل صفحة منتجات واحدًا تلو الآخر يضاعف الاستعلامات.
- **المجموعات تتغير تدريجيًا.** تضيف شيفرة النطاق الفئات وتزيلها؛ ويجب أن يترجم المخطِّط ذلك إلى إدراجات وحذوفات لصفوف الربط.
- **الروابط تميل إلى اكتساب البيانات.** سرعان ما تطلب فرق المنتجات «الموضع داخل الفئة» أو «مميز منذ»، وجدول الربط الخالص لا مكان فيه لذلك.

## الحل

أنشئ جدول ربط بعمودي مفتاح أجنبي، واحد لكل جانب من الارتباط، واجعل الزوج [المفتاح المركّب](https://en.wikipedia.org/wiki/Composite_key). ويحتاج الصنفان المشار إليهما كلاهما إلى [حقل الهوية](../حقل-الهوية/) لتوفير تلك المفاتيح.

لتحميل مجموعة كائن، اختر من جدول الربط مربوطًا بالجدول البعيد، مصفّى بالمفتاح القريب. ولتحميل مجموعات كائنات كثيرة دفعة واحدة، صفِّ بمجموعة من المفاتيح القريبة واجمع النتيجة في الذاكرة. ومرّر كل صف من الجانب البعيد عبر [خريطة الهوية](../خريطة-الهوية/) حتى تكون «الجري» كائنًا واحدًا مهما كان عدد المنتجات التي تشير إليها.

للحفظ، قارن المجموعة في الذاكرة بالأزواج المخزنة في جدول الربط، ثم احذف الأزواج التي اختفت وأدرج الجديدة. والبديل الذي تستخدمه أدوات كثيرة حذف كل صف ربط للمالك وإعادة إدراج المجموعة كلها. وهذا أبسط وآمن لأن صفوف الربط لا تحمل بيانات خاصة، لكنه يكتب أكثر وقد يخضّ الفهارس.

المشاركون:

- **الصنفان المرتبطان** (`Product` و`Category`)، يحمل كلٌّ منهما مجموعة (أو أحدهما، إن كان الارتباط يُتنقل في اتجاه واحد).
- **جدول الربط** (`product_categories`)، بمفتاحين أجنبيين ومفتاح أساسي مركّب.
- **المخطِّط** الذي يملك الارتباط، يقرأ جدول الربط ويكتبه وليس له صنف في الذاكرة.

## البنية

```mermaid
erDiagram
  PRODUCTS ||--o{ PRODUCT_CATEGORIES : "is listed in"
  CATEGORIES ||--o{ PRODUCT_CATEGORIES : "lists"
  PRODUCTS {
    int id PK
    string sku
    string name
  }
  PRODUCT_CATEGORIES {
    int product_id PK, FK
    int category_id PK, FK
  }
  CATEGORIES {
    int id PK
    string name
  }
```

يعرض المخطط جانب قاعدة البيانات. للمنتج صفر أو أكثر من صفوف الربط، وكذلك للفئة؛ وينتمي كل صف ربط إلى واحد بالضبط من كلٍّ منهما. وفي الذاكرة لا يوجد صنف `ProductCategory`. و`Product.categories` مصفوفة عادية، و`ProductMapper` الشيفرة الوحيدة التي تعرف بوجود جدول الربط.

## مثال

يحمّل المخطِّط صفحة منتجات وفئاتها في استعلامين بغض النظر عن حجم الصفحة، ويحفظ تغييرات الفئات بفرق المجموعات.

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

class Category {
  constructor(readonly id: number, public name: string) {}
}

class Product {
  constructor(
    readonly id: number,
    readonly sku: string,
    public name: string,
    public categories: Category[] = [],
  ) {}

  addCategory(category: Category): void {
    if (!this.categories.some((c) => c.id === category.id)) this.categories.push(category);
  }

  removeCategory(categoryId: number): void {
    this.categories = this.categories.filter((c) => c.id !== categoryId);
  }
}

type ProductRow = { id: number; sku: string; name: string };
type LinkRow = { product_id: number; category_id: number; category_name: string };

class ProductMapper {
  private readonly categoryMap = new Map<number, Category>();

  constructor(private readonly db: Sql) {}

  async findPage(limit: number, offset: number): Promise<Product[]> {
    const rows = await this.db.query<ProductRow>(
      "SELECT id, sku, name FROM products ORDER BY id LIMIT $1 OFFSET $2",
      [limit, offset],
    );
    const products = rows.map((r) => new Product(r.id, r.sku, r.name));
    await this.loadCategories(products);
    return products;
  }

  // One query for the whole page avoids a link-table lookup per product.
  private async loadCategories(products: Product[]): Promise<void> {
    if (products.length === 0) return;
    const byId = new Map(products.map((p) => [p.id, p]));
    const links = await this.db.query<LinkRow>(
      `SELECT pc.product_id, c.id AS category_id, c.name AS category_name
         FROM product_categories pc
         JOIN categories c ON c.id = pc.category_id
        WHERE pc.product_id = ANY($1)
        ORDER BY c.name`,
      [[...byId.keys()]],
    );
    for (const link of links) {
      const category = this.category(link.category_id, link.category_name);
      byId.get(link.product_id)!.categories.push(category);
    }
  }

  private category(id: number, name: string): Category {
    let c = this.categoryMap.get(id);
    if (!c) {
      c = new Category(id, name);
      this.categoryMap.set(id, c);
    }
    return c;
  }

  async saveCategories(product: Product, db: Sql = this.db): Promise<void> {
    const stored = await db.query<{ category_id: number }>(
      "SELECT category_id FROM product_categories WHERE product_id = $1",
      [product.id],
    );
    const before = new Set(stored.map((r) => r.category_id));
    const after = new Set(product.categories.map((c) => c.id));

    const removed = [...before].filter((id) => !after.has(id));
    const added = [...after].filter((id) => !before.has(id));

    if (removed.length > 0) {
      await db.query(
        "DELETE FROM product_categories WHERE product_id = $1 AND category_id = ANY($2)",
        [product.id, removed],
      );
    }
    if (added.length > 0) {
      await db.query(
        `INSERT INTO product_categories (product_id, category_id)
         SELECT $1, unnest($2::int[])
         ON CONFLICT DO NOTHING`,
        [product.id, added],
      );
    }
  }
}

// Usage: move every product in a discontinued category into "Clearance".
export async function retireCategory(db: Sql, retiredId: number, clearance: Category): Promise<number> {
  const mapper = new ProductMapper(db);
  let changed = 0;
  for (let offset = 0; ; offset += 100) {
    const page = await mapper.findPage(100, offset);
    if (page.length === 0) break;
    const affected = page.filter((p) => p.categories.some((c) => c.id === retiredId));
    await db.transaction(async (tx) => {
      for (const product of affected) {
        product.removeCategory(retiredId);
        product.addCategory(clearance);
        await mapper.saveCategories(product, tx);
      }
    });
    changed += affected.length;
  }
  return changed;
}
```

المخطط خلفه:

```sql
CREATE TABLE product_categories (
  product_id  integer NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  category_id integer NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  PRIMARY KEY (product_id, category_id)
);
CREATE INDEX product_categories_by_category ON product_categories (category_id, product_id);
```

يمنع المفتاح الأساسي المركّب الأزواج المكررة ويخدم عمليات البحث بالمنتج. ويخدم الفهرس الثاني السؤال العكسي، «أي المنتجات في هذه الفئة»، الذي لا يستطيع ترتيب أعمدة المفتاح الأساسي الإجابة عنه بكفاءة. و`ON DELETE CASCADE` آمن هنا لأن صف الربط لا يعني شيئًا ما إن يذهب أيٌّ من طرفيه.

## متى تستخدمه

- حين تكون العلاقة متعدد لمتعدد حقًا: المنتجات والفئات، والمستخدمون والأدوار، والطلاب والمقررات، والمقالات والوسوم.
- حين تريد أن تضمن قاعدة البيانات أن كل رابط يشير إلى صفوف حقيقية وألا يُسجَّل أي زوج مرتين.
- حين لا يحمل الرابط بيانات خاصة، أو فقط بيانات ترتاح لمعاملتها جزءًا من التخطيط (مثل موضع الفرز).
- حين تهم الاستعلامات من الاتجاهين، مثلًا «فئات هذا المنتج» و«المنتجات في هذه الفئة».
- حين تحتاج إلى استبدال عمود معرّفات مفصولة بفواصل أو مجموعة أعمدة مرقمة (`tag1`، و`tag2`، و`tag3`) بشيء تستطيع القيود والفهارس العمل معه.

## متى لا تستخدمه

- حين تكون العلاقة واحد لمتعدد. فمفتاح أجنبي واحد على الابن، عبر [تخطيط المفتاح الأجنبي](../تخطيط-المفتاح-الأجنبي/)، يحتاج جدولًا أقل وربطًا أقل.
- حين يكون للرابط بيانات عمل وسلوك حقيقيان، مثل تسجيل بدرجة وتاريخ تسجيل. فرقّه إلى صنف وجدول من الدرجة الأولى، مربوطًا بتخطيطَي مفتاح أجنبي، حتى يستطيع النطاق الحديث عنه.
- حين يكون «الجانب البعيد» مجموعة ثابتة صغيرة من الأعلام. فبضعة أعمدة منطقية، أو عمود مصفوفة في قاعدة بيانات تدعمه، قد يكون أبسط حين لا تستعلم بالعلم أبدًا.
- حين لا تُقرأ المجموعة كلها وتُكتب إلا جزءًا من مالكها ولا تُستعلم أبدًا عبر المالكين. فقد يكفي [الكائن الكبير المتسلسل](../الكائن-الكبير-المتسلسل/)، بكلفة السلامة.
- حين تُغرى بجعل جدول ربط واحد يحمل أزواجًا من أي أنواع بعمود «نوع». فذلك الرابط متعدد الأشكال لا يمكن أن تكون له مفاتيح أجنبية حقيقية؛ ففكر في جداول ربط منفصلة لكل زوج بدلًا من ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يمثّل روابط متعدد لمتعدد بالصيغة العادية بسلامة مرجعية كاملة. | يلمس كل تحميل وحفظ جدولًا إضافيًا وربطًا إضافيًا. |
| تعمل الاستعلامات في الاتجاهين بربطات وفهارس عادية. | يسبب تحميل المجموعات مالكًا تلو مالك [مشكلة استعلامات N+1](../مشكلة-استعلامات-n+1/). |
| يبقى نموذج النطاق نظيفًا: لا صنف ربط، بل مجموعات فقط. | ليس لجدول الربط هوية في الذاكرة، فيتطلب تتبع التغييرات المقارنة. |
| إضافة رابط أو إزالته إدراج أو حذف صغير رخيص. | حين يكتسب الرابط سمات، يجب إعادة صياغة التخطيط إلى كيان حقيقي. |
| تنظّف عمليات الحذف المتتالية الروابط تلقائيًا. | يجب إبقاء المجموعات ثنائية الاتجاه متزامنة يدويًا إن حُمّل الجانبان. |

التوتر المحوري بين نموذج نطاق يريد التظاهر بأن الروابط مجانية وقاعدة بيانات تجعلها جدولًا. يُبقي تخطيط جدول الارتباط التظاهر في الذاكرة ويدفع ثمنه في المخطِّط: استعلامات إضافية، ومنطق مقارنة، وتجميع حذر. وهذا يعمل جيدًا ما دام الرابط بنيويًا خالصًا. ولحظة أن يبدأ العمل بطرح أسئلة عن الرابط نفسه («متى أضيف هذا المنتج إلى التخفيضات؟»)، ينكسر التظاهر، ومن الأفضل نمذجة الرابط صراحةً.

## ملاحظات التنفيذ

- **اختر جانبًا مالكًا واحدًا.** إن كشف `Product` و`Category` كلاهما مجموعات، دع مخطِّطًا واحدًا فقط يكتب جدول الربط. وتجعل Java Persistence API هذا صريحًا بـ`mappedBy` على الجانب العكسي.
- **جمّع الاتجاهين.** حمّل صفوف الربط لمجموعة من المالكين بـ`ANY($1)` أو `IN`، ثم اجمع في الذاكرة. ولا تطبّق [التحميل الكسول](../التحميل-الكسول/) إلا حين تكون المجموعات غير مستخدمة كثيرًا.
- **فهرس الاتجاه العكسي.** يغطي المفتاح الأساسي المركّب اتجاهًا واحدًا؛ فأضف فهرسًا يبدأ بالعمود الآخر.
- **الحذف وإعادة الإدراج اختصار صالح** للمجموعات الصغيرة التي لا تحمل صفوف ربطها بيانات إضافية. وهو أسهل إتقانًا من المقارنة، وتستطيع [وحدة العمل](../وحدة-العمل/) تطبيقه وقت التثبيت.
- **انتبه للمجموعات المرتبة.** إن كان الترتيب مهمًا، أضف عمود `position` إلى جدول الربط وأعد كتابة المواضع عند الحفظ. وعند تلك النقطة يبدأ الرابط بحمل بيانات؛ فراقب هل يستحق صنفًا خاصًا.
- **لا تخلطه بالكيان والسمة والقيمة.** يقرن جدول الربط مفاتيح جدولي كيانات. ويخزّن [نموذج الكيان والسمة والقيمة](../نموذج-الكيان-والسمة-والقيمة/) سمات اعتباطية صفوفًا، وهي مقايضة مختلفة بتحديد أنواع أضعف.

## استخدامات معروفة

- `@ManyToMany` مع `@JoinTable` في Java Persistence API، المطبّق في Hibernate وEclipseLink.
- يستخدم `has_and_belongs_to_many` في Active Record لـRuby on Rails جدول ربط مجردًا، بينما يربط `has_many :through` نموذج ربط حين يحمل الرابط بيانات.
- ينشئ Entity Framework Core كيان ربط ضمنيًا لعلاقات متعدد لمتعدد بتنقلات متخطية، ويتيح لك تهيئة كيان ربط صريح بحمولة.
- ينشئ `ManyToManyField` في Django جدولًا وسيطًا تلقائيًا ويقبل نموذج `through` للروابط ذات الحقول الإضافية.
- يدعم Prisma علاقات متعدد لمتعدد ضمنية مدعومة بجدول علاقة مولَّد، وصريحة بنموذج للرابط.

## أنماط ذات صلة

- [تخطيط المفتاح الأجنبي](../تخطيط-المفتاح-الأجنبي/): التخطيط الأبسط لروابط واحد لواحد وواحد لمتعدد؛ وكل عمود في جدول الربط مفتاح أجنبي بذاته.
- [حقل الهوية](../حقل-الهوية/): يوفّر المفاتيح التي يخزّنها جدول الربط.
- [خريطة الهوية](../خريطة-الهوية/): تُبقي كائنًا واحدًا في الذاكرة لكل صف مشترك، مثل فئة تشير إليها منتجات كثيرة.
- [التحميل الكسول](../التحميل-الكسول/): يؤجل تحميل مجموعة تتطلب الربط الإضافي.
- [مُخطِّط البيانات](../مُخطِّط-البيانات/): الطبقة التي تخفي جدول الربط عن نموذج النطاق.
- [وحدة العمل](../وحدة-العمل/): تستطيع جمع إدراجات الروابط وحذوفاتها وتطبيقها عند التثبيت.
- [مشكلة استعلامات N+1](../مشكلة-استعلامات-n+1/): فخ الأداء لتحميل صفوف الربط مالكًا تلو مالك.
- [نموذج الكيان والسمة والقيمة](../نموذج-الكيان-والسمة-والقيمة/): جدول صفوف مشابه ظاهريًا يحل مشكلة مختلفة.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. مصدر النمط. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Association Table Mapping»، Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/associationTableMapping.html>
- Bill Karwin، *SQL Antipatterns: Avoiding the Pitfalls of Database Programming*، Pragmatic Bookshelf، 2010. يتناول فصل «Jaywalking» البديل المفصول بفواصل ولماذا يتفوق عليه جدول التقاطع. <https://pragprog.com/titles/bksqla/sql-antipatterns/>
- Scott W. Ambler، «Mapping Objects to Relational Databases: O/R Mapping In Detail»، Agile Data. <http://www.agiledata.org/essays/mappingObjects.html>
- Microsoft، «Many-to-many relationships»، توثيق Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/modeling/relationships/many-to-many>
- Ruby on Rails Guides، «Active Record Associations». <https://guides.rubyonrails.org/association_basics.html>
- توثيق Prisma، «Many-to-many relations». <https://www.prisma.io/docs/orm/prisma-schema/data-model/relations/many-to-many-relations>
- ويكيبيديا، «Associative entity». <https://en.wikipedia.org/wiki/Associative_entity>
- ويكيبيديا، «Many-to-many (data model)». <https://en.wikipedia.org/wiki/Many-to-many_(data_model)>
