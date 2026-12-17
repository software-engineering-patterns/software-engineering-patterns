---
title: نموذج المجموعات المتداخلة
slug: نموذج-المجموعات-المتداخلة
category: data
kind: pattern
summary: رقّم عقد شجرة في اجتياز بالعمق أولًا حتى تحمل كل عقدة قيمة يسرى ويمنى تحيطان بكل أحفادها، فتصبح قراءات الشجرة الفرعية استعلام نطاق واحدًا.
aliases:
  - نموذج المجموعات المتداخلة
  - المجموعات المتداخلة
  - اجتياز الشجرة المسبق المعدّل
  - MPTT
  - أشجار Celko
  - Nested Set Model
  - Nested sets
  - Modified preorder tree traversal
  - Celko trees
tags:
  - relational-databases
  - hierarchical-data
  - trees
  - sql
related:
  - قائمة-التجاور
  - جدول-الإغلاق
  - المسار-المجسّد
  - المركّب
  - العرض-المجسّد
  - إلغاء-التطبيع
---
# نموذج المجموعات المتداخلة

## ملخص

يخزّن نموذج المجموعات المتداخلة شجرة باجتيازها بالعمق أولًا وإعطاء كل عقدة رقمين: `lft`، يُسند حين يدخل الاجتياز العقدة، و`rgt`، يُسند حين يغادرها. وأحفاد العقدة هم بالضبط العقد التي تقع أرقامها بين رقميها، فيكون «كل ما تحت X» استعلام نطاق واحدًا، بترتيب العرض أصلًا. ونشر Joe Celko النموذج لـSQL. وهو يقرأ بجمال ويكتب بسوء: إدراج عقدة أو نقلها يعيد ترقيم نصف الجدول في المتوسط.

## أسماء أخرى

المجموعات المتداخلة (Nested sets)، واجتياز الشجرة المسبق المعدّل (MPTT)، وأشجار Celko. والترقيم [اجتياز مسبق للشجرة](https://en.wikipedia.org/wiki/Tree_traversal) يسجّل الدخول والخروج كليهما.

## الغرض

تشفير بنية [شجرة](https://en.wikipedia.org/wiki/Tree_(data_structure)) فتراتٍ رقمية متداخلة، حتى يمكن الإجابة عن عضوية الشجرة الفرعية، وسلاسل الأسلاف، وأعداد الأحفاد، والاجتياز المرتب كلها بمقارنات بسيطة يخدمها فهرس B-tree جيدًا، بلا تعاود.

## المشكلة

تشغّل متجرًا إلكترونيًا بتصنيف منتجات من نحو 8,000 فئة: المنزل، ثم المطبخ، ثم أواني الطهي، ثم المقالي، ثم الحديد الزهر، وهكذا، حتى ثمانية مستويات عمقًا. تُظهر كل صفحة قائمة تنقل، وتسرد كل صفحة فئة منتجات من الفئة وكل فئاتها الفرعية، وتُظهر كل صفحة منتج مسار تنقل. وتعمل هذه الطلبات ملايين المرات يوميًا.

ومن جهة أخرى، يحرر التصنيفَ فريقُ تسويق بضع مرات أسبوعيًا، كثيرًا في أداة مكتب خلفي تنشر التغييرات دفعةً.

مع [قائمة التجاور](../قائمة-التجاور/)، يحتاج «كل المنتجات في المطبخ وما تحته» استعلامًا تعاوديًا في كل مشاهدة صفحة. ويساعد التخزين المؤقت لكن الإبطال دقيق، ولا تملك خدمة بحث المنتجات، التي تستعلم قاعدة البيانات مباشرة، طريقة جيدة للتعبير عن التعاود. تريد أن تكون عضوية الشجرة الفرعية رخيصة كـ`BETWEEN`، وأنت مستعد لدفع المزيد حين يتغير التصنيف.

## السياق والقوى المؤثرة

- **تفوق القراءات الكتابات عددًا بكثير،** وتريد القراءات عادةً أشجارًا فرعية كاملة أو مسارات كاملة.
- **المخرجات المرتبة مهمة.** تحتاج القوائم وخرائط المواقع الشجرة بترتيب العرض، بالعمق أولًا.
- **التعاود غير متاح أو مكلف** في بعض مسارات الكود (أدوات التقارير، ومرشحات البحث، وقواعد البيانات الأقدم).
- **الكتابات نادرة ويمكن جمعها في دفعات،** أو تحدث في أداة مكتب خلفي يكون فيها قفل قصير مقبولًا.
- **السلامة مهمة،** لكن أرقام الفترات لا يمكن حمايتها بمفاتيح خارجية، بل بكود حذر وفحوص فقط.
- **التزامن.** تمس كل كتابة بنيوية صفوفًا كثيرة، فيجب سلسلة التحريرات المتزامنة.

## الحل

اجتز الشجرة بالعمق أولًا، زائرًا الأبناء بترتيب العرض، بعداد يبدأ من 1. حين تدخل عقدة، أسند العداد إلى `lft` وزِده. وحين تغادرها، بعد كل أحفادها، أسند العداد إلى `rgt` وزِده. فتحتوي فترة كل عقدة `[lft, rgt]` فترات كل أحفادها ولا غيرها.

يجيب ذلك الثابت الوحيد عن معظم الأسئلة:

- **الشجرة الفرعية لـX:** `WHERE lft BETWEEN X.lft AND X.rgt`، مرتبة حسب `lft` لترتيب العرض.
- **أسلاف X (مسار التنقل):** `WHERE lft < X.lft AND rgt > X.rgt`، مرتبة حسب `lft`.
- **عدد الأحفاد:** `(rgt - lft - 1) / 2`، بلا استعلام على الإطلاق.
- **هل X ورقة؟** `rgt = lft + 1`.
- **هل A سلف لـB؟** `A.lft < B.lft AND B.rgt < A.rgt`.

الكتابات هي الكلفة. يفسح إدراج عقدة ابنًا أخيرًا لـP مكانًا بإضافة 2 إلى كل `lft` و`rgt` على يمين نقطة الإدراج، ثم يستخدم الفجوة. ويغلق حذف شجرة فرعية الفجوة. ونقل شجرة فرعية حذف وإدراج لفترة، يُجرى بحساب على صفوف كثيرة. وتضيف تنفيذات كثيرة عمود `depth` و`parent_id` أيضًا، حتى يكون «الأبناء المباشرون» سهلًا ويمكن إعادة بناء الشجرة من مراجع الأب إن فسدت الأرقام يومًا.

## البنية

```mermaid
flowchart TB
    H["Home<br/>1, 12"] --> K["Kitchen<br/>2, 9"]
    H --> G["Garden<br/>10, 11"]
    K --> C["Cookware<br/>3, 6"]
    K --> T["Tableware<br/>7, 8"]
    C --> F["Frying Pans<br/>4, 5"]
```

يدخل الاجتياز المنزل (1)، والمطبخ (2)، وأواني الطهي (3)، والمقالي (4)، ويغادر المقالي (5)، ويغادر أواني الطهي (6)، ويدخل أدوات المائدة ويغادرها (7، 8)، ويغادر المطبخ (9)، ويدخل الحديقة ويغادرها (10، 11)، ويغادر المنزل (12). وفترة المطبخ، من 2 إلى 9، تحتوي أواني الطهي، والمقالي، وأدوات المائدة ولا شيء غيرها. وأسلاف المقالي هي العقد التي تحيط فترتها بـ4 إلى 5: المنزل، والمطبخ، وأواني الطهي. وللمطبخ (9 - 2 - 1) / 2 = 3 أحفاد.

## مثال

الجدول، في PostgreSQL:

```sql
CREATE TABLE category (
  id        bigserial PRIMARY KEY,
  parent_id bigint REFERENCES category(id),
  name      text NOT NULL,
  slug      text NOT NULL UNIQUE,
  lft       integer NOT NULL,
  rgt       integer NOT NULL,
  depth     integer NOT NULL,
  CHECK (lft < rgt)
);
CREATE INDEX category_lft_rgt_idx ON category (lft, rgt);
```

تغطي TypeScript أدناه مسارات القراءة الساخنة، وإدراجًا، وحذف شجرة فرعية، وإعادة بناء كاملة من مراجع الأب، يستخدمها نشر المكتب الخلفي بعد التحريرات الجماعية.

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export interface Category {
  id: number;
  parentId: number | null;
  name: string;
  slug: string;
  lft: number;
  rgt: number;
  depth: number;
}

const COLUMNS = `id, parent_id AS "parentId", name, slug, lft, rgt, depth`;

export class Taxonomy {
  constructor(private readonly db: Db) {}

  private async bySlug(db: Db, slug: string): Promise<Category> {
    const [row] = await db.query<Category>(`SELECT ${COLUMNS} FROM category WHERE slug = $1`, [slug]);
    if (!row) throw new Error(`Unknown category ${slug}`);
    return row;
  }

  /** The category and everything under it, in menu order. */
  async subtree(slug: string): Promise<Category[]> {
    return this.db.query<Category>(
      `SELECT ${COLUMNS.split(", ").map((c) => "c." + c).join(", ")}
         FROM category c JOIN category root ON c.lft BETWEEN root.lft AND root.rgt
        WHERE root.slug = $1
        ORDER BY c.lft`,
      [slug],
    );
  }

  async breadcrumb(slug: string): Promise<Category[]> {
    return this.db.query<Category>(
      `SELECT ${COLUMNS.split(", ").map((c) => "a." + c).join(", ")}
         FROM category a JOIN category node ON a.lft <= node.lft AND a.rgt >= node.rgt
        WHERE node.slug = $1
        ORDER BY a.lft`,
      [slug],
    );
  }

  /** Products in the category or any subcategory: one range join, no recursion. */
  async productIds(slug: string): Promise<number[]> {
    const rows = await this.db.query<{ id: number }>(
      `SELECT p.id
         FROM product p
         JOIN category c ON c.id = p.category_id
         JOIN category root ON c.lft BETWEEN root.lft AND root.rgt
        WHERE root.slug = $1`,
      [slug],
    );
    return rows.map((r) => r.id);
  }

  /** Add a category as the last child of a parent. Shifts every node to the right. */
  async addChild(parentSlug: string, name: string, slug: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query("LOCK TABLE category IN EXCLUSIVE MODE");
      const parent = await this.bySlug(tx, parentSlug);
      await tx.query("UPDATE category SET rgt = rgt + 2 WHERE rgt >= $1", [parent.rgt]);
      await tx.query("UPDATE category SET lft = lft + 2 WHERE lft > $1", [parent.rgt]);
      await tx.query(
        "INSERT INTO category (parent_id, name, slug, lft, rgt, depth) VALUES ($1, $2, $3, $4, $5, $6)",
        [parent.id, name, slug, parent.rgt, parent.rgt + 1, parent.depth + 1],
      );
    });
  }

  async removeSubtree(slug: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query("LOCK TABLE category IN EXCLUSIVE MODE");
      const node = await this.bySlug(tx, slug);
      const width = node.rgt - node.lft + 1;
      await tx.query("DELETE FROM category WHERE lft BETWEEN $1 AND $2", [node.lft, node.rgt]);
      await tx.query("UPDATE category SET rgt = rgt - $1 WHERE rgt > $2", [width, node.rgt]);
      await tx.query("UPDATE category SET lft = lft - $1 WHERE lft > $2", [width, node.rgt]);
    });
  }

  /** Renumber the whole tree from parent references, for example after a batch of edits. */
  async rebuild(): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query("LOCK TABLE category IN EXCLUSIVE MODE");
      const rows = await tx.query<{ id: number; parentId: number | null; name: string }>(
        `SELECT id, parent_id AS "parentId", name FROM category`,
      );
      for (const n of numberTree(rows)) {
        await tx.query("UPDATE category SET lft = $1, rgt = $2, depth = $3 WHERE id = $4", [
          n.lft,
          n.rgt,
          n.depth,
          n.id,
        ]);
      }
    });
  }
}

/** Depth-first numbering; children are visited in name order. */
export function numberTree(
  rows: { id: number; parentId: number | null; name: string }[],
): { id: number; lft: number; rgt: number; depth: number }[] {
  const children = new Map<number | null, typeof rows>();
  for (const r of rows) children.set(r.parentId, [...(children.get(r.parentId) ?? []), r]);
  for (const list of children.values()) list.sort((a, b) => a.name.localeCompare(b.name));

  const out: { id: number; lft: number; rgt: number; depth: number }[] = [];
  let counter = 1;
  const visit = (id: number, depth: number): void => {
    const entry = { id, lft: counter++, rgt: 0, depth };
    out.push(entry);
    for (const child of children.get(id) ?? []) visit(child.id, depth + 1);
    entry.rgt = counter++;
  };
  for (const root of children.get(null) ?? []) visit(root.id, 0);
  if (out.length !== rows.length) throw new Error("Tree has orphans or a cycle");
  return out;
}
```

تستخدم واجهة المتجر القراءات؛ ويستخدم المكتب الخلفي الكتابات:

```typescript
declare const db: Db;
const taxonomy = new Taxonomy(db);

// Storefront: one range query each, no recursion.
const menu = await taxonomy.subtree("kitchen");
const crumbs = (await taxonomy.breadcrumb("cast-iron-pans")).map((c) => c.name).join(" > ");
const products = await taxonomy.productIds("cookware");
const leafCount = menu.filter((c) => c.rgt === c.lft + 1).length;
console.log(crumbs, products.length, `${leafCount} leaf categories under Kitchen`);

// Back office: structural edits lock the table and shift numbers.
await taxonomy.addChild("cookware", "Carbon Steel Pans", "carbon-steel-pans");
await taxonomy.removeSubtree("seasonal-clearance");
await taxonomy.rebuild(); // after a bulk import edited parent_id directly
```

انظر إلى `addChild`: لإضافة فئة واحدة تحدّث كل عقدة تقع أرقامها على يمين نقطة الإدراج، وهي لعقدة قرب بداية الشجرة الجدول كله تقريبًا. وهذا مقبول لتصنيف يُحرر بضع مرات أسبوعيًا. وسيكون مدمرًا لسلسلة تعليقات تتلقى ردًا كل ثانية، ولهذا تستخدم أنظمة التعليقات [جدول الإغلاق](../جدول-الإغلاق/) أو قائمة تجاور بدلًا من ذلك.

## متى تستخدمه

- حين تُقرأ الشجرة أكثر بكثير مما تتغير: تصنيفات المنتجات، وقوائم التنقل، والتدرجات الجغرافية، ومخططات المستندات، ومخططات التصنيف المنشورة.
- حين تحتاج أشجارًا فرعية كاملة بترتيب العرض بالعمق أولًا، أو أعداد الأحفاد، برخص شديد.
- حين تكون الاستعلامات التعاودية غير متاحة، أو بطيئة، أو صعبة التعبير في الأدوات التي تقرأ البيانات.
- حين يمكن سلسلة التغييرات البنيوية أو جمعها في دفعات، مثلًا منشورة من أداة مكتب خلفي.
- حين تحتاج فحوص «هل A سلف لـB» سريعة، مثلًا للأذونات الموروثة في تدرج قراءته غالبة.

## متى لا تستخدمه

- حين تتغير الشجرة كثيرًا أو بالتزامن: سلاسل التعليقات، وردود الدردشة، وأشجار المجلدات الحية. فكل إدراج يقفل أجزاء كبيرة من الجدول ويعيد كتابتها.
- حين تحتاج سلامة مرجعية على البنية نفسها. لا يمكن حماية الفترات بمفاتيح خارجية، وتحديث سيئ واحد يفسد الشجرة كلها بصمت.
- حين تحتاج الأبناء المباشرين كثيرًا ولا تخزّن `parent_id` أو `depth`: فإيجاد الأبناء المباشرين من الفترات وحدها محرج.
- حين يمكن أن يكون لعقدة عدة آباء. فالفترات المتداخلة تصف الأشجار فقط.
- حين تكون [قائمة التجاور](../قائمة-التجاور/) مع الاستعلامات التعاودية سريعة بما يكفي أصلًا. فقد جعلت قواعد البيانات الحديثة ذلك الافتراضي الأبسط لمعظم التطبيقات.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا تحتاج استعلامات الشجرة الفرعية، والأسلاف، والعدّ تعاودًا | تحدّث الإدراجات، والحذوفات، وعمليات النقل نصف الصفوف في المتوسط |
| تخرج النتائج بترتيب العمق أولًا بالترتيب حسب `lft` | تحتاج الكتابات البنيوية قفلًا على مستوى الجدول أو تنفيذًا تسلسليًا |
| لا يحتاج عدد الأحفاد واختبار الورقة استعلامًا | لا مفتاح خارجي يحمي الفترات؛ والفساد صامت |
| يعمل على أي قاعدة بيانات SQL، بما فيها القديمة | استعلامات الأبناء المباشرين محرجة دون أعمدة إضافية |
| اختبارات أسلاف سريعة لفحوص الأذونات | صعب على القادمين الجدد قراءته، وتصحيحه، وتعديله يدويًا |

التوتر المحوري بين كلفة القراءة وكلفة الكتابة، مدفوعًا إلى أقصاه. يجعل نموذج المجموعات المتداخلة كل قراءة تقريبًا مقارنة نطاق بتشفير شكل الشجرة كلها أرقامًا، والتشفير نفسه يعني أن أي تغيير في الشكل ينقل الأرقام عبر الشجرة. وهو مناسب ممتاز للتدرجات التي هي فعليًا مستندات منشورة ومناسب ضعيف لأي شيء يحرره المستخدمون حيًّا. وقبل اختياره، تحقق هل يعطيك [المسار المجسّد](../المسار-المجسّد/) أو [جدول الإغلاق](../جدول-الإغلاق/) قراءات سريعة بما يكفي بكتابات أرخص بكثير؛ فكثيرًا ما يفعلان.

## ملاحظات التنفيذ

- **احتفظ بـ`parent_id` أيضًا.** يجعل استعلامات الأبناء المباشرين تافهة، ويتيح لك إعادة بناء الترقيم (كما تفعل `rebuild`) حين يحدث خطأ.
- **اقفل للتغييرات البنيوية.** ستفسد الإدراجات المتزامنة التي يزيح كلٌّ منها الأرقام الشجرة. وينجح قفل جدول، أو قفل استشاري، أو عملية كاتب واحدة.
- **تحقق بانتظام.** تحقق من أن `lft < rgt`، وأن كل رقم من 1 إلى ضعف عدد العقد يظهر مرة واحدة بالضبط، وأن فترة كل عقدة تقع داخل فترة أبيها. شغّل ذلك في الاختبارات ومهمةً مجدولة.
- **اترك فجوات أو استخدم الأعداد النسبية لتقليل إعادة الترقيم.** يجعل الترقيم المتباعد (10، 20، 30) أو الفترات المتداخلة بالكسور، كما وصفها Vadim Tropashko، إدراجات كثيرة رخيصة، بكلفة حساب أعقد.
- **فضّل إعادات البناء الدفعية على التحريرات التزايدية** حين تأتي التحريرات من أداة مكتب خلفي. إعادة ترقيم 8,000 صف مرة أرخص وأكثر أمانًا من إزاحة الأرقام عشرات المرات.
- **ترتيب الإخوة ترتيب الاجتياز.** قرر ما يحدده (الاسم، أو موضع صريح) واستخدمه باتساق في الإدراجات وإعادات البناء.
- **تحتاج عدة أشجار في جدول واحد** عمود `tree_id` في كل استعلام وفهرس، كما تفعل django-mptt.

## استخدامات معروفة

- تنفذ django-mptt اجتياز الشجرة المسبق المعدّل لنماذج Django وتُستخدم على نطاق واسع لأشجار الفئات والقوائم.
- توفر django-treebeard تنفيذًا للمجموعات المتداخلة بجانب قائمة التجاور والمسار المجسّد، ما يجعلها مفيدة لمقارنة الثلاثة.
- توفر awesome_nested_set المجموعات المتداخلة لنماذج Ruby on Rails.
- تدعم Doctrine Extensions لـPHP استراتيجية المجموعات المتداخلة لكيانات الأشجار.
- تقدّم كتب Joe Celko المجموعات المتداخلة بوصفها التقنية الجوهرية للتدرجات في SQL، واعتمدتها أنظمة إدارة محتوى كثيرة لأشجار الصفحات.

## أنماط ذات صلة

- [قائمة التجاور](../قائمة-التجاور/): التوازن المعاكس، بكتابات رخيصة وقراءات تعاودية؛ وتُحفظ عادةً بجانب المجموعات المتداخلة مصدرًا للحقيقة.
- [جدول الإغلاق](../جدول-الإغلاق/): قراءات غير تعاودية كالمجموعات المتداخلة، بإدراجات رخيصة ومفاتيح خارجية، بكلفة جدول إضافي.
- [المسار المجسّد](../المسار-المجسّد/): يخزّن سلسلة الأسلاف سلسلةً نصية؛ تصبح استعلامات الشجرة الفرعية مطابقات بادئة، وتمس الإدراجات صفًا واحدًا.
- [المركّب](../المركّب/): النموذج الكائني الذي تُحمّل فيه هذه الأشجار عادةً.
- [العرض المجسّد](../العرض-المجسّد/): طريقة أخرى لحساب قراءات التدرج المكلفة مسبقًا حين تكون الكتابات نادرة.
- [إلغاء التطبيع](../إلغاء-التطبيع/): المجموعات المتداخلة إلغاء تطبيع متطرف لشكل الشجرة إلى أرقام.

## المراجع وقراءات إضافية

- Joe Celko، *Joe Celko's Trees and Hierarchies in SQL for Smarties*، الطبعة الثانية، Morgan Kaufmann، 2012. <https://shop.elsevier.com/books/joe-celkos-trees-and-hierarchies-in-sql-for-smarties/celko/978-0-12-387733-8>
- Joe Celko، *Joe Celko's SQL for Smarties: Advanced SQL Programming*، الطبعة الخامسة، Morgan Kaufmann، 2014، فصول التدرجات.
- Bill Karwin، *SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*، Pragmatic Bookshelf، 2022، فصل «Naive Trees»، الذي يقارن المجموعات المتداخلة بالبدائل. <https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- Vadim Tropashko، «Nested Intervals Tree Encoding in SQL»، *ACM SIGMOD Record*، المجلد 34، العدد 2، 2005. <https://doi.org/10.1145/1083784.1083793>
- ويكيبيديا، «Nested set model». <https://en.wikipedia.org/wiki/Nested_set_model>
- Mike Hillyer، «Managing Hierarchical Data in MySQL»، درس واسع الاستشهاد يقارن قوائم التجاور والمجموعات المتداخلة.
- توثيق django-mptt. <https://django-mptt.readthedocs.io/>
- awesome_nested_set، مصدر جوهرة Ruby وتوثيقها. <https://github.com/collectiveidea/awesome_nested_set>
