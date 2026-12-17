---
title: المسار المجسّد
slug: المسار-المجسّد
category: data
kind: pattern
summary: خزّن السلسلة الكاملة لأسلاف كل عقدة شجرة عمودًا نصيًا، فتصبح استعلامات الشجرة الفرعية والأسلاف مطابقات بادئة بسيطة.
aliases:
  - المسار المجسّد
  - تعداد المسارات
  - عمود النسب
  - Materialized Path
  - Path Enumeration
  - Lineage Column
tags:
  - hierarchical-data
  - sql
  - trees
  - schema-design
related:
  - قائمة-التجاور
  - جدول-الإغلاق
  - نموذج-المجموعات-المتداخلة
  - إلغاء-التطبيع
  - جدول-الفهرس
  - العرض-المجسّد
---
# المسار المجسّد

## ملخص

يخزّن المسار المجسّد، على كل صف من شجرة، تسلسل المفاتيح من الجذر نزولًا إلى ذلك الصف، مثلًا `/1/4/9/`. ويصبح إيجاد كل أحفاد عقدة مطابقة بادئة على ذلك العمود، وإيجاد كل الأسلاف مسألة تقسيم السلسلة. وهو إحدى الطرق الكلاسيكية الأربع لوضع شجرة في جدول علائقي، والأكثر إصابةً للنقطة المثلى بين البساطة وقوة الاستعلام.

## أسماء أخرى

تعداد المسارات (Path Enumeration، الاسم الذي يستخدمه Bill Karwin في *SQL Antipatterns*)، وعمود النسب (lineage column)، وعمود المسار (path column). وامتداد `ltree` في PostgreSQL تنفيذ مدمج للفكرة نفسها.

## الغرض

جعل الاستعلامات التدرجية الشائعة (الشجرة الفرعية كاملة، وكل الأسلاف، والعمق، ومسار التنقل) قابلة للإجابة باستعلام مفهرس واحد، بلا تعاود، بتسجيل موضع كل عقدة في الشجرة مباشرة على العقدة.

## المشكلة

تشغّل كتالوج المنتجات لمتجر إلكتروني. تتداخل الفئات: تحتوي الإلكترونيات الصوتيات، التي تحتوي السماعات، التي تحتوي اللاسلكية والسلكية. ويضيف التسويق مستويات جديدة متى شاء، فالعمق غير ثابت.

المخطط الأول هو الواضح: جدول `categories` بعمود `parent_id`، أي [قائمة التجاور](../قائمة-التجاور/). سهل الإدراج وسهل الفهم. ثم تحتاج صفحة قائمة المنتجات «كل المنتجات في الصوتيات، بما فيها كل فئة فرعية بأي عمق». ويحتاج مسار التنقل أعلى كل صفحة منتج «الإلكترونيات > الصوتيات > السماعات > اللاسلكية». وتحتاج أوجه البحث «كم منتجًا تحت كل فئة عليا».

مع `parent_id` وحده، يحتاج كلٌّ من هذه إما حلقة في كود التطبيق (استعلام لكل مستوى، الشكل الكلاسيكي «N+1 استعلامًا») أو تعبير جدول مشتركًا تعاوديًا. وتعابير الجداول المشتركة التعاودية تعمل، لكنها صعبة الفهرسة جيدًا، وصعبة القراءة، وتتصرف بشكل مختلف عبر قواعد البيانات، وتعمل في كل مشاهدة صفحة لبيانات تتغير ربما مرتين أسبوعيًا. والصفحة التي تسرد منتجات الصوتيات تكلّف الآن عشرة أضعاف قائمة مسطحة، وتنمو الكلفة مع عمق الشجرة.

ما تريده طريقة لطلب «كل ما تحت الصوتيات» برخص طلب «كل ما فئته 4».

## السياق والقوى المؤثرة

- **تفوق القراءات الكتابات عددًا بكثير.** تُقرأ أشجار الفئات، والهياكل التنظيمية، وبنى المجلدات، والتعليقات المتسلسلة في كل طلب ويُعاد هيكلتها نادرًا.
- **العمق غير محدود.** لا تستطيع إضافة عمود لكل مستوى.
- **تهيمن استعلامات الشجرة الفرعية.** «كل ما تحت X» و«المسار إلى X» أكثر سؤالين يُطرحان.
- **السلامة المرجعية مهمة.** يتيح مفتاح خارجي `parent_id` عادي لقاعدة البيانات ضمان وجود كل أب. والتشفيرات غير المطبَّعة تتخلى عن بعض ذلك.
- **تحدث عمليات النقل.** سينقل أحدهم يومًا السماعات من الصوتيات إلى الإكسسوارات، ويجب أن تتبعها الشجرة الفرعية كلها.
- **الفهارس هي الميزانية.** أيًّا كان التشفير الذي تختاره يجب أن يحوّل الاستعلامات الساخنة إلى مسوح نطاقات في الفهارس، وإلا فلا يشتري شيئًا.

## الحل

أضف عمود `path` إلى كل صف. قيمته قائمة المفاتيح من الجذر إلى الصف نفسه، موصولة بفاصل، ومحاطة اصطلاحًا بفواصل حتى يبدأ كل مسار وينتهي بواحد: الإلكترونيات `/1/`، والصوتيات `/1/4/`، والسماعات `/1/4/9/`.

تنتج العمليات من ذلك التشفير:

- **إدراج ابن**: اقرأ مسار الأب وألحق مفتاح العقدة الجديدة.
- **أحفاد X**: كل صف يبدأ مساره بمسار X. ومع الفاصل اللاحق، لا يستطيع `/1/4/` مطابقة `/1/40/` خطأً.
- **أسلاف X**: قسّم مسار X إلى مفاتيحه واجلبها بالمفتاح الأساسي، أو اطلب كل صف مساره بادئة لمسار X.
- **العمق**: عُدّ الفواصل.
- **نقل شجرة فرعية**: `UPDATE` واحد يستبدل البادئة القديمة بالجديدة في كل صف يبدأ بها.
- **الترتيب بالعمق أولًا**: رتّب حسب المسار، بشرط أن تترتب المفاتيح بشكل صحيح سلاسلَ (احشُها إلى عرض ثابت).

المشاركون:

- **جدول العقد**: صفوف الشجرة، لكلٍّ منها مفتاحه، ومسار، وعادةً `parent_id` يُحفظ بجانبه للسلامة والراحة.
- **عمود المسار**: النسب [إلغاء التطبيع](../إلغاء-التطبيع/)، مفهرسًا حتى تصبح عمليات البحث بالبادئة مسوح نطاقات.
- **خدمة الشجرة**: الكود الوحيد المسموح له بكتابة المسارات، حتى تبقي الإدراجات وعمليات النقل كل مسار متسقًا.

## البنية

```mermaid
flowchart TD
    E["Electronics<br/>path /1/"] --> A["Audio<br/>path /1/4/"]
    E --> C["Cameras<br/>path /1/5/"]
    A --> H["Headphones<br/>path /1/4/9/"]
    A --> S["Speakers<br/>path /1/4/12/"]
    H --> W["Wireless<br/>path /1/4/9/20/"]
    H --> D["Wired<br/>path /1/4/9/21/"]
```

تحمل كل عقدة نسبها كاملًا. والشجرة الفرعية للصوتيات هي بالضبط مجموعة الصفوف التي يبدأ مسارها بـ`/1/4/`: الصوتيات نفسها، والسماعات، ومكبرات الصوت، واللاسلكية، والسلكية. ومسار تنقل السلكية مسارها مقروءًا من اليسار إلى اليمين: 1، و4، و9، و21. ولا يحتاج أي استعلام زيارة العقد الوسيطة للإجابة عن أي من السؤالين.

## مثال

تحفظ الخدمة أدناه شجرة فئات في PostgreSQL باستخدام مشغّل `pg`. يحفظ الجدول `parent_id` للسلامة و`path` للاستعلامات. وتجعل فئة المشغّلات `text_pattern_ops` عبارة `LIKE 'prefix%'` تستخدم فهرس B-tree بغض النظر عن ترتيب المقارنة.

```typescript
import pg from "pg";

// CREATE TABLE categories (
//   id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
//   parent_id bigint REFERENCES categories(id),
//   name      text NOT NULL,
//   path      text NOT NULL UNIQUE
// );
// CREATE INDEX categories_path_prefix ON categories (path text_pattern_ops);

export interface Category {
  id: number;
  parentId: number | null;
  name: string;
  path: string;
}

type Row = { id: string; parent_id: string | null; name: string; path: string };

const toCategory = (r: Row): Category => ({
  id: Number(r.id),
  parentId: r.parent_id === null ? null : Number(r.parent_id),
  name: r.name,
  path: r.path,
});

export class CategoryTree {
  constructor(private readonly pool: pg.Pool) {}

  async create(name: string, parentId: number | null): Promise<Category> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const parentPath = parentId === null ? "/" : await this.pathOf(client, parentId, true);
      // Insert first to obtain the generated id, then set the final path.
      const inserted = await client.query<{ id: string }>(
        "INSERT INTO categories (parent_id, name, path) VALUES ($1, $2, $3) RETURNING id",
        [parentId, name, `pending:${crypto.randomUUID()}`],
      );
      const id = inserted.rows[0].id;
      const result = await client.query<Row>(
        "UPDATE categories SET path = $1 WHERE id = $2 RETURNING *",
        [`${parentPath}${id}/`, id],
      );
      await client.query("COMMIT");
      return toCategory(result.rows[0]);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async subtree(id: number): Promise<Category[]> {
    const path = await this.pathOf(this.pool, id, false);
    // A constant prefix pattern lets the planner use the text_pattern_ops index.
    const { rows } = await this.pool.query<Row>(
      "SELECT * FROM categories WHERE path LIKE $1 ORDER BY path",
      [`${path}%`],
    );
    return rows.map(toCategory);
  }

  async breadcrumb(id: number): Promise<Category[]> {
    const path = await this.pathOf(this.pool, id, false);
    const ancestorIds = path.split("/").filter(Boolean).map(Number);
    const { rows } = await this.pool.query<Row>(
      "SELECT * FROM categories WHERE id = ANY($1::bigint[])",
      [ancestorIds],
    );
    const byId = new Map(rows.map((r) => [Number(r.id), toCategory(r)]));
    return ancestorIds.map((a) => byId.get(a)).filter((c): c is Category => c !== undefined);
  }

  async move(id: number, newParentId: number): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const oldPath = await this.pathOf(client, id, true);
      const parentPath = await this.pathOf(client, newParentId, true);
      if (parentPath.startsWith(oldPath)) {
        throw new Error(`Cannot move category ${id} under its own descendant ${newParentId}`);
      }
      const newPath = `${parentPath}${id}/`;
      await client.query(
        `UPDATE categories
            SET path = $2 || substring(path FROM length($1) + 1),
                parent_id = CASE WHEN id = $3 THEN $4 ELSE parent_id END
          WHERE path LIKE $1 || '%'`,
        [oldPath, newPath, id, newParentId],
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  private async pathOf(db: pg.Pool | pg.PoolClient, id: number, lock: boolean): Promise<string> {
    const sql = `SELECT path FROM categories WHERE id = $1${lock ? " FOR UPDATE" : ""}`;
    const { rows } = await db.query<{ path: string }>(sql, [id]);
    if (rows.length === 0) throw new Error(`Category ${id} not found`);
    return rows[0].path;
  }
}
```

يبدو استخدامها من نقطة نهاية لقائمة المنتجات هكذا:

```typescript
const tree = new CategoryTree(new pg.Pool({ connectionString: process.env.DATABASE_URL }));

const electronics = await tree.create("Electronics", null);
const audio = await tree.create("Audio", electronics.id);
const headphones = await tree.create("Headphones", audio.id);
await tree.create("Wireless", headphones.id);

// "All products in Audio, at any depth" is now one indexed query.
const audioIds = (await tree.subtree(audio.id)).map((c) => c.id);
console.log("Category ids under Audio:", audioIds);

const crumbs = await tree.breadcrumb(headphones.id);
console.log(crumbs.map((c) => c.name).join(" > ")); // Electronics > Audio > Headphones

const accessories = await tree.create("Accessories", null);
await tree.move(headphones.id, accessories.id); // Headphones and Wireless follow
```

تحمل ثلاث تفاصيل التصميم. تبقي الشرطة المائلة اللاحقة البادئات غير ملتبسة. وتسلسل `FOR UPDATE` على الصفوف المقروءة عمليات النقل المتزامنة للشجرة الفرعية نفسها. ويرفض الحارس في `move` جعل عقدة سلفًا لنفسها، وهو ما لا يستطيع عمود المسار وحده منعه.

## متى تستخدمه

- التدرجات التي تُقرأ أكثر بكثير مما يُعاد هيكلتها: فئات المنتجات، وأشجار المجلدات، والهياكل التنظيمية، والمناطق الجغرافية، والتعليقات المتسلسلة.
- حين تكون الاستعلامات الساخنة «كل ما تحت X» و«المسار إلى X»، وتريدها مسوح فهارس مفردة.
- حين يكون عمق الشجرة غير محدود لكن متواضعًا عمليًا (عشرات المستويات، لا آلاف).
- حين تكون على مخزن مستندات مثل MongoDB، حيث الربطات التعاودية محرجة أو غائبة واستعلام البادئة النصية رخيص.
- حين تريد نسبًا مقروءًا للبشر لتصحيح الأخطاء، أو التسجيل، أو معرّفات عناوين URL.

## متى لا تستخدمه

- حين يُعاد هيكلة الشجرة باستمرار. فكل نقل يعيد كتابة كل صف في الشجرة الفرعية المنقولة؛ ويعالج [جدول الإغلاق](../جدول-الإغلاق/) أو [قائمة التجاور](../قائمة-التجاور/) عادية التقلب أفضل.
- حين تحتاج سلامة مرجعية صارمة على كل رابط سلف. لا تستطيع قاعدة البيانات التحقق من أن `/1/4/9/` يسمّي صفوفًا حقيقية؛ ويستطيع جدول الإغلاق.
- حين لا يكون الرسم البياني شجرة. فالعقدة ذات الأبوين (منتج في فئتين، أو شخص بمديرين) تحتاج جدول ارتباط منفصلًا، لا مسارين.
- حين تكون استعلاماتك في معظمها «الأبناء المباشرون لـX». فعمود `parent_id` مفهرس يجيب عن ذلك بالقدر نفسه بلا آليات إضافية.
- حين تقدّم قاعدة البيانات أصلًا استعلامات تعاودية جيدة والشجرة صغيرة. فتعبير جدول مشترك تعاودي على بضع مئات من الصفوف سريع بما يكفي ويبقي المخطط مطبَّعًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| استعلامات الشجرة الفرعية والأسلاف استعلامات مفردة قابلة للفهرسة | المسارات غير مطبَّعة؛ ولا تستطيع قاعدة البيانات فرض صحتها |
| سهل الفهم والفحص بالعين | يعيد نقل شجرة فرعية كتابة كل صف فيها |
| يأتي العمق، ومسارات التنقل، والترتيب بالعمق أولًا شبه مجانًا | ينمو طول المسار مع العمق؛ وتحدّ بعض قواعد البيانات طول السلاسل المفهرسة |
| يعمل في SQL ومخازن المستندات على السواء | يحتاج الترتيب النصي مفاتيح محشوة بالأصفار ليطابق الترتيب الرقمي |
| تمس الإدراجات الصف الجديد فقط | تحتاج عمليات النقل المتزامنة قفلًا لتجنب البادئات التالفة |

التوتر المحوري بين سرعة القراءة وسلامة الكتابة. عمود المسار جواب مخزن مؤقتًا عن «أين هذه العقدة؟»، وككل ذاكرة مؤقتة قد يتقادم إن كتبه شيء غير خدمة الشجرة. اقبل ذلك بتوجيه كل كتابة عبر مسار كود واحد، وحفظ `parent_id` مصدرًا مطبَّعًا للحقيقة، وإضافة فحص اتساق دوري يعيد حساب المسارات من `parent_id` ويُبلغ عن الانجراف.

## ملاحظات التنفيذ

- **اختر بين نماذج التدرج الأربعة عن قصد.** [قائمة التجاور](../قائمة-التجاور/) الأبسط والأفضل للكتابات. ويعطي [نموذج المجموعات المتداخلة](../نموذج-المجموعات-المتداخلة/) قراءات أشجار فرعية سريعة جدًا لكنه يجعل كل إدراج يعيد ترقيم جزء كبير من الشجرة. ويخزّن [جدول الإغلاق](../جدول-الإغلاق/) كل زوج سلف وحفيد في جدول منفصل، ما يعطي السلامة والمرونة بكلفة تخزين تربيعي في أسوأ الحالات. ويجلس المسار المجسّد بينها: إدراجات رخيصة، وقراءات رخيصة، وعمليات نقل مكلفة باعتدال.
- **استخدم النوع الأصلي حين يتوفر.** يخزّن `ltree` في PostgreSQL تسميات مثل `Electronics.Audio.Headphones`، ويدعم فهارس GiST، وله مشغّلا السلف (`@>`) والحفيد (`<@`). ونوع `hierarchyid` في SQL Server مسار مجسّد ثنائي مضغوط بدوال مدمجة مثل `IsDescendantOf`.
- **استخدم مفاتيح مستقرة، لا أسماء.** ينكسر مسار مبني من أسماء العرض أول مرة يعيد فيها أحدهم تسمية فئة. والمفاتيح البديلة لا تتغير أبدًا.
- **احشُ للترتيب.** إن احتجت `ORDER BY path` لإنتاج ترتيب الإخوة، فخزّن مقاطع ثابتة العرض (`/0001/0004/`) أو مفتاح ترتيب لكل مستوى.
- **اهرب أحرف البدل.** إن كان يمكن أن تحتوي المقاطع `%` أو `_`، فاهربها قبل بناء نمط `LIKE`. والمفاتيح الرقمية تتجنب المشكلة كليًا.
- **انتبه لترتيب المقارنة.** تتجاهل بعض ترتيبات المقارنة علامات الترقيم أو تقارن بغير البايتات، ما يكسر مسوح نطاقات البادئات؛ استخدم ترتيب مقارنة ثنائيًا أو C، أو فئة مشغّلات مثل `text_pattern_ops`.
- **اختبر مسار النقل بأشد ما يكون.** تلتقط الاختبارات المبنية على الخصائص التي تنشئ العقد وتنقلها عشوائيًا، ثم تعيد حساب كل مسار من `parent_id` وتقارن، كل علة تقريبًا.

## استخدامات معروفة

- ينفذ امتداد `ltree` في PostgreSQL مسارات مجسّدة ذات تسميات بمشغّلات مخصصة ودعم فهارس.
- يشفّر نوع البيانات `hierarchyid` في SQL Server موضع عقدة من الجذر بصورة ثنائية مضغوطة.
- يصف توثيق نمذجة البيانات في MongoDB المسارات المجسّدة بوصفها أحد أنماط الأشجار لديها.
- توفر Django Treebeard شجرة مسار مجسّد (`MP_Node`) بجانب تنفيذات المجموعات المتداخلة وقائمة التجاور.
- تكشف أنظمة الملفات الفكرة نفسها على مستوى الواجهة البرمجية: المسار المطلق لملف نسبه المجسّد.

## أنماط ذات صلة

- [قائمة التجاور](../قائمة-التجاور/): الأساس المطبَّع؛ احتفظ بـ`parent_id` منها بجانب المسار مصدرًا للحقيقة.
- [جدول الإغلاق](../جدول-الإغلاق/): يخزّن كل علاقة سلف صفًا مستقلًا، مقايضًا التخزين بالسلامة وعمليات نقل رخيصة.
- [نموذج المجموعات المتداخلة](../نموذج-المجموعات-المتداخلة/): يشفّر الشجرة أرقامًا يسرى ويمنى؛ أسرع لبعض القراءات، وأسوأ بكثير للإدراجات.
- [إلغاء التطبيع](../إلغاء-التطبيع/): التقنية العامة التي يطبقها هذا النمط على التدرجات.
- [جدول الفهرس](../جدول-الفهرس/): طريقة أخرى لإضافة بنية ثانوية مشكّلة حسب الاستعلام بجانب البيانات الأساسية.
- [العرض المجسّد](../العرض-المجسّد/): يحسب نتائج الاستعلامات مسبقًا على مستوى العرض بدلًا من كل صف.

## المراجع وقراءات إضافية

- Joe Celko، *Joe Celko's Trees and Hierarchies in SQL for Smarties*، الطبعة الثانية، Morgan Kaufmann، 2012. المسح القياسي لتشفيرات الأشجار في SQL، بما فيها تعداد المسارات.
- Bill Karwin، *SQL Antipatterns: Avoiding the Pitfalls of Database Programming*، Pragmatic Bookshelf، 2010، فصل «Naive Trees». يقارن قائمة التجاور، وتعداد المسارات، والمجموعات المتداخلة، وجدول الإغلاق.
- توثيق PostgreSQL، «ltree: hierarchical tree-like data type». <https://www.postgresql.org/docs/current/ltree.html>
- Microsoft، «Hierarchical data (SQL Server)»، توثيق SQL Server. <https://learn.microsoft.com/en-us/sql/relational-databases/hierarchical-data-sql-server>
- توثيق MongoDB، «Model Tree Structures with Materialized Paths». <https://www.mongodb.com/docs/manual/tutorial/model-tree-structures-with-materialized-paths/>
- ويكيبيديا، «Tree (abstract data type)». <https://en.wikipedia.org/wiki/Tree_(abstract_data_type)>
