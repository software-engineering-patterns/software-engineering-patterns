---
title: جدول الإغلاق
slug: جدول-الإغلاق
category: data
kind: pattern
summary: خزّن شجرة جدولًا منفصلًا يحمل كل زوج سلف وحفيد، فتصبح استعلامات الشجرة الفرعية والأسلاف ربطات بسيطة بلا تعاود.
aliases:
  - جدول الإغلاق
  - جدول الإغلاق المتعدي
  - جدول الأسلاف
  - جدول الجسر (للتدرجات)
  - Closure Table
  - Transitive closure table
  - Ancestor table
  - Bridge table (for hierarchies)
tags:
  - relational-databases
  - hierarchical-data
  - trees
  - sql
related:
  - قائمة-التجاور
  - نموذج-المجموعات-المتداخلة
  - المسار-المجسّد
  - تخطيط-جدول-الارتباط
  - إلغاء-التطبيع
  - جدول-الفهرس
---
# جدول الإغلاق

## ملخص

يخزّن جدول الإغلاق تدرجًا مجموعةً من المسارات: صف لكل زوج عقد يكون أحدهما سلفًا للآخر، بما فيه صف يربط كل عقدة بنفسها، عادةً مع المسافة بينهما. ويصبح طلب شجرة فرعية كاملة أو المسار الكامل إلى الجذر ربطًا مفهرسًا واحدًا بلا تعاود. ونشر Bill Karwin الاسم ويوصي به في *SQL Antipatterns* بوصفه أكثر نماذج الأشجار العلائقية تنوعًا، بكلفة تخزين إضافي وكتابات متعددة الصفوف.

## أسماء أخرى

جدول الإغلاق المتعدي (Transitive closure table)، وجدول الأسلاف (ancestor table)، وجدول المسارات (path table). وفي النمذجة البُعدية تُسمى بنية مشابهة جدول جسر التدرج. ويأتي الاسم من [الإغلاق المتعدي](https://en.wikipedia.org/wiki/Transitive_closure) لعلاقة الأب: كل زوج يمكن الوصول إليه باتباع روابط الأب.

## الغرض

حساب قابلية الوصول في شجرة مسبقًا في جدول حتى تكون استعلامات الأسلاف، والأحفاد، والعمق ربطات عادية تستطيع أي قاعدة بيانات علائقية فهرستها، مع الحفاظ على السلامة المرجعية عبر مفاتيح خارجية عادية.

## المشكلة

تشغّل منتدى نقاش. يمكن أن تتداخل الردود في السلاسل بأي عمق. وتُظهر صفحة السلسلة تعليقًا وكل ردوده، بالترتيب. وتحتاج أداة الإشراف «احذف هذا التعليق وكل ما تحته». وتحتاج خدمة الإشعارات كل سلف لرد جديد، حتى تخبر كل مؤلف في الأعلى أن أحدًا ردّ في سلسلته الفرعية. ويريد فريق التحليلات أعداد الردود لكل تعليق، بكل الأعماق، للترتيب.

مع [قائمة التجاور](../قائمة-التجاور/) (`parent_id` لكل تعليق)، كل واحد من هذه استعلام تعاودي. وهذا ينجح، لكن صفحة السلسلة أسخن صفحة في الموقع ويمكن أن تبلغ السلاسل آلاف التعليقات؛ وتشغيل استعلام تعاودي لكل مشاهدة صفحة، زائد آخر لكل إشعار، يضع حملًا حقيقيًا على قاعدة البيانات. وكان [نموذج المجموعات المتداخلة](../نموذج-المجموعات-المتداخلة/) سيجعل القراءات سريعة، لكن التعليقات تُدرج باستمرار، وكل إدراج في المجموعات المتداخلة يعيد ترقيم جزء كبير من الجدول.

تحتاج قراءات رخيصة كربط وإدراجات تبقى رخيصة مع نمو المنتدى.

## السياق والقوى المؤثرة

- **تهيمن القراءات،** لكن الكتابات متكررة أيضًا: تصل تعليقات جديدة طوال الوقت.
- **تذهب الاستعلامات في الاتجاهين:** نزولًا (الشجرة الفرعية) وصعودًا (الأسلاف)، كثيرًا مرشّحة بالعمق.
- **التعاود مكلف على نطاق واسع** أو غير متاح في بعض مسارات الاستعلام (أداة ORM لا تستطيع التعبير عنه، أو أداة تقارير).
- **ينبغي أن تكون السلامة قابلة للفرض** بمفاتيح خارجية، وهو ما لا تستطيع النماذج المبنية على الفترات توفيره.
- **التخزين رخيص،** لكن ليس مجانيًا: ينمو عدد صفوف المسارات مع العمق.
- **عمليات النقل نادرة** في معظم النطاقات (التعليقات لا تنتقل تقريبًا أبدًا)، لكن بعض النطاقات (الفئات، والمجلدات) تحتاجها.

## الحل

أبقِ العقد في جدولها الخاص وأضف جدولًا ثانيًا، جدول الإغلاق، بثلاثة أعمدة:

- `ancestor`: معرّف عقدة.
- `descendant`: معرّف عقدة تحت `ancestor` في الشجرة، أو مساوية له.
- `depth`: كم مستوى يفصل بينهما (0 للصف الذاتي، و1 للابن المباشر).

عمودا المعرّف كلاهما مفتاحان خارجيان إلى جدول العقد، و`(ancestor, descendant)` المفتاح الأساسي. ثم:

- **الشجرة الفرعية لـX:** اربط العقد بالمسارات `WHERE ancestor = X`.
- **أسلاف X:** `WHERE descendant = X`، مرتبة حسب العمق تنازليًا لمسار تنقل.
- **أبناء X:** `WHERE ancestor = X AND depth = 1`.
- **إدراج ورقة تحت P:** انسخ كل مسار ينتهي عند P، موجّهًا إياه إلى العقدة الجديدة بالعمق زائد واحد، وأضف الصف الذاتي.
- **حذف شجرة فرعية:** احذف كل مسار حفيده في الشجرة الفرعية، ثم العقد.
- **نقل شجرة فرعية:** احذف المسارات التي تربط الشجرة الفرعية بأسلافها القدامى، ثم أدرج الضرب الديكارتي لأسلاف الأب الجديد مع عقد الشجرة الفرعية.

تحفظ تنفيذات كثيرة أيضًا عمود `parent_id` في جدول العقد. فتكون قائمة التجاور حينها مصدر الحقيقة للبنية، وجدول الإغلاق فهرسًا مشتقًا يمكن إعادة بنائه منها في أي وقت.

## البنية

```mermaid
flowchart LR
    subgraph Tree["Comment tree"]
        C1((1)) --> C2((2))
        C2 --> C3((3))
        C1 --> C4((4))
    end
    subgraph Paths["comment_path (ancestor, descendant, depth)"]
        direction TB
        P1["1,1,0 . 1,2,1 . 1,3,2 . 1,4,1"]
        P2["2,2,0 . 2,3,1"]
        P3["3,3,0"]
        P4["4,4,0"]
    end
    Tree -.->|"every reachable pair"| Paths
```

لشجرة من أربعة تعليقات، يحمل جدول الإغلاق تسعة صفوف: أربعة صفوف ذاتية وصف لكل زوج سلف وحفيد. والشجرة الفرعية للتعليق 2 هي الصفوف بالسلف 2 (التعليقان 2 و3). وأسلاف التعليق 3 هي الصفوف بالحفيد 3 (التعليقات 1 و2 و3). ولا يحتاج أي من الاستعلامين معرفة عمق الشجرة.

## مثال

الجداول، في PostgreSQL:

```sql
CREATE TABLE comment (
  id         bigserial PRIMARY KEY,
  thread_id  bigint NOT NULL,
  parent_id  bigint REFERENCES comment(id),
  author_id  bigint NOT NULL,
  body       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE comment_path (
  ancestor   bigint NOT NULL REFERENCES comment(id) ON DELETE CASCADE,
  descendant bigint NOT NULL REFERENCES comment(id) ON DELETE CASCADE,
  depth      integer NOT NULL CHECK (depth >= 0),
  PRIMARY KEY (ancestor, descendant)
);
CREATE INDEX comment_path_descendant_idx ON comment_path (descendant, ancestor);
```

يبقي المستودع الجدولين متسقين داخل المعاملات:

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export interface CommentRow {
  id: number;
  parentId: number | null;
  authorId: number;
  body: string;
  depth: number;
}

export class InvalidMoveError extends Error {}

export class CommentTree {
  constructor(private readonly db: Db) {}

  async reply(threadId: number, parentId: number | null, authorId: number, body: string): Promise<number> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx.query<{ id: number }>(
        "INSERT INTO comment (thread_id, parent_id, author_id, body) VALUES ($1, $2, $3, $4) RETURNING id",
        [threadId, parentId, authorId, body],
      );
      await tx.query(
        `INSERT INTO comment_path (ancestor, descendant, depth)
         SELECT ancestor, $1, depth + 1 FROM comment_path WHERE descendant = $2
         UNION ALL
         SELECT $1, $1, 0`,
        [row.id, parentId],
      );
      return row.id;
    });
  }

  /** The comment and every reply beneath it, with depth relative to the comment. */
  async subtree(commentId: number): Promise<CommentRow[]> {
    return this.db.query<CommentRow>(
      `SELECT c.id, c.parent_id AS "parentId", c.author_id AS "authorId", c.body, p.depth
         FROM comment_path p JOIN comment c ON c.id = p.descendant
        WHERE p.ancestor = $1
        ORDER BY p.depth, c.created_at`,
      [commentId],
    );
  }

  /** Authors of every comment above this one, nearest first, for reply notifications. */
  async upstreamAuthors(commentId: number): Promise<number[]> {
    const rows = await this.db.query<{ authorId: number }>(
      `SELECT c.author_id AS "authorId"
         FROM comment_path p JOIN comment c ON c.id = p.ancestor
        WHERE p.descendant = $1 AND p.depth > 0
        ORDER BY p.depth`,
      [commentId],
    );
    return [...new Set(rows.map((r) => r.authorId))];
  }

  async replyCounts(threadId: number): Promise<Map<number, number>> {
    const rows = await this.db.query<{ id: number; replies: number }>(
      `SELECT p.ancestor AS id, count(*)::int - 1 AS replies
         FROM comment_path p JOIN comment c ON c.id = p.ancestor
        WHERE c.thread_id = $1
        GROUP BY p.ancestor`,
      [threadId],
    );
    return new Map(rows.map((r) => [r.id, r.replies]));
  }

  async deleteSubtree(commentId: number): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query(
        `DELETE FROM comment WHERE id IN (
           SELECT descendant FROM comment_path WHERE ancestor = $1
         )`,
        [commentId],
      ); // path rows go with them through ON DELETE CASCADE
    });
  }

  /** Re-parent a comment and its replies, for example when a moderator fixes a misplaced reply. */
  async move(commentId: number, newParentId: number): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query("LOCK TABLE comment_path IN SHARE ROW EXCLUSIVE MODE");
      const inside = await tx.query(
        "SELECT 1 FROM comment_path WHERE ancestor = $1 AND descendant = $2",
        [commentId, newParentId],
      );
      if (inside.length > 0) throw new InvalidMoveError("Cannot move a comment beneath its own reply");

      // Disconnect the subtree from its old ancestors (keep paths inside the subtree).
      await tx.query(
        `DELETE FROM comment_path
          WHERE descendant IN (SELECT descendant FROM comment_path WHERE ancestor = $1)
            AND ancestor IN (SELECT ancestor FROM comment_path WHERE descendant = $1 AND ancestor <> $1)`,
        [commentId],
      );
      // Connect every new ancestor to every node in the subtree.
      await tx.query(
        `INSERT INTO comment_path (ancestor, descendant, depth)
         SELECT up.ancestor, down.descendant, up.depth + down.depth + 1
           FROM comment_path up CROSS JOIN comment_path down
          WHERE up.descendant = $2 AND down.ancestor = $1`,
        [commentId, newParentId],
      );
      await tx.query("UPDATE comment SET parent_id = $1 WHERE id = $2", [newParentId, commentId]);
    });
  }
}
```

يستخدم معالج طلب لنشر رد جدول الإغلاق مرتين: مرة للإدراج، ومرة لإيجاد من يُشعَر.

```typescript
declare const db: Db;
declare function notify(userIds: number[], message: string): Promise<void>;

const comments = new CommentTree(db);

export async function postReply(threadId: number, parentId: number, authorId: number, body: string) {
  const id = await comments.reply(threadId, parentId, authorId, body);
  const upstream = (await comments.upstreamAuthors(id)).filter((a) => a !== authorId);
  await notify(upstream, `New reply in a discussion you joined (comment ${id})`);
  return { id, notified: upstream.length };
}

const thread = await comments.subtree(1001);
const counts = await comments.replyCounts(42);
console.log(thread.length, counts.get(1001));
```

كل قراءة ربط على عمود مفهرس. وينسخ الإدراج صفوف مسارات بعدد أسلاف التعليق الجديد، فيكتب رد عند العمق 6 سبعة صفوف: عدد صغير، ومتوقع، ومستقل عن حجم السلسلة.

## متى تستخدمه

- التدرجات كثيفة القراءة حيث تستعلم عن أشجار فرعية كاملة وسلاسل أسلاف كثيرًا: سلاسل التعليقات، وفئات المنتجات، والوحدات التنظيمية، ووراثة الأذونات.
- حين تحتاج الاتجاهين (صعودًا ونزولًا) ومرشحات العمق، بكفاءة.
- حين تريد سلامة مرجعية على التدرج عبر مفاتيح خارجية حقيقية.
- حين تكون الاستعلامات التعاودية بطيئة جدًا، أو غير متاحة في مسار الكود الذي يحتاجها.
- حين تكون الإدراجات متكررة وعمليات النقل نادرة، أو تمس عمليات النقل أشجارًا فرعية صغيرة.

## متى لا تستخدمه

- الأشجار الصغيرة، أو أعباء العمل التي تكون فيها الاستعلامات التعاودية على [قائمة التجاور](../قائمة-التجاور/) سريعة بما يكفي أصلًا. فالجدول الإضافي حينها تعقيد محض.
- الأشجار العميقة جدًا مع عمليات نقل متكررة لأشجار فرعية كبيرة. فالنقل يعيد كتابة صفوف متناسبة مع حجم الشجرة الفرعية مضروبًا في عدد الأسلاف.
- حين تحتاج اجتيازًا مرتبًا سريعًا للشجرة كلها (قائمة متداخلة كاملة بترتيب العرض). فـ[نموذج المجموعات المتداخلة](../نموذج-المجموعات-المتداخلة/) أو [المسار المجسّد](../المسار-المجسّد/) يرتب بشكل أكثر طبيعية.
- حين يكون التخزين ضيقًا والأشجار عميقة: تحتاج سلسلة واحدة من *d* عقدة نحو *d* تربيع مقسومًا على اثنين من صفوف المسارات.
- حين تكون البنية رسمًا بيانيًا عامًا بدورات. يفترض جدول الإغلاق شجرة أو، على الأكثر، [رسمًا بيانيًا موجّهًا لادوريًا](https://en.wikipedia.org/wiki/Directed_acyclic_graph).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| استعلامات الشجرة الفرعية والأسلاف ربطات مفردة غير تعاودية | جدول إضافي، عادةً بحجم جدول العقد عدة مرات |
| كلفة الإدراج تعتمد فقط على عمق العقدة الجديدة | تعيد عمليات النقل كتابة صفوف مسارات كثيرة |
| تبقي المفاتيح الخارجية المسارات متسقة مع العقد | يجب أن يبقى جدولان متزامنين؛ وتنشئ العلل تناقضات صامتة |
| مرشحات العمق («الأحفاد من الدرجة الثانية فقط») تافهة | يحتاج ترتيب الإخوة عمودًا إضافيًا، كما في النماذج الأخرى |
| يمتد طبيعيًا إلى عقد بآباء متعددين (رسوم موجّهة لادورية) | تحتاج كل كتابة معاملة تمتد عبر الجدولين |

التوتر المحوري بين بساطة القراءة وكلفة صون البيانات المشتقة. جدول الإغلاق جواب محسوب مسبقًا عن «من فوق أو تحت من»، وككل حساب مسبق يجب إبقاؤه صحيحًا مع تغير الشجرة. ويفوز بوضوح حين تكون القراءات متكررة وعمليات النقل نادرة. وأفضل حماية من الانجراف حفظ `parent_id` مصدرًا للحقيقة، وصون جدول الإغلاق في المعاملة نفسها (في كود التطبيق أو مشغّل)، ووجود مهمة تستطيع إعادة بنائه من مراجع الأب والمقارنة.

## ملاحظات التنفيذ

- **ضمّن دائمًا الصف الذاتي** (العمق 0). يجعل استعلامات الشجرة الفرعية تتضمن الجذر بلا حالات خاصة ويجعل عبارات الإدراج والنقل تعمل.
- **افهرس الاتجاهين:** يخدم المفتاح الأساسي على `(ancestor, descendant)` استعلامات الشجرة الفرعية؛ ويخدم فهرس ثانٍ على `(descendant, ancestor)` استعلامات الأسلاف.
- **خزّن العمق.** يكلّف عددًا صحيحًا واحدًا ويتيح استعلامات الأبناء فقط، ومسارات التنقل بالترتيب، والإزاحة البادئة.
- **سلسل التغييرات البنيوية** بقفل أو معاملات تسلسلية. وإلا قد تنشئ عمليتا نقل متزامنتان دورة أو مسارات مكررة.
- **أعد البناء من الصفر عند الشك.** يستطيع استعلام تعاودي على `parent_id` إعادة توليد جدول الإغلاق كله؛ شغّله في الاختبارات وفي فحص اتساق دوري.
- **المشغّلات أو كود التطبيق.** تبقي المشغّلات كل كاتب أمينًا؛ وكود التطبيق أسهل اختبارًا وقراءة. اختر واحدًا ولا تخلطهما.
- **تحتاج الرسوم الموجّهة اللادورية أعداد المسارات.** حين يمكن أن يكون لعقدة عدة آباء، قد يكون الزوج نفسه قابلًا للوصول بعدة مسارات؛ خزّن عدد المسارات حتى لا يزيل حذف حافة واحدة أزواجًا لا تزال قابلة للوصول بطريق آخر.

## استخدامات معروفة

- تصون جوهرة `closure_tree` لـRuby on Rails جدول إغلاق (تسميه جدول التدرج) بجانب مرجع أب.
- تستخدم مستودعات البيانات بأسلوب Kimball جداول جسور التدرج، البنية نفسها، لتجميع الحقائق على تدرجات تنظيمية ممزقة.
- يستخدم كتاب *SQL Antipatterns* لـBill Karwin سلسلة تعليقات بجدول إغلاق حلًّا موصى به للأشجار.
- توفر Doctrine Extensions لـPHP استراتيجية جدول إغلاق لكيانات الأشجار.

## أنماط ذات صلة

- [قائمة التجاور](../قائمة-التجاور/): النموذج الأدنى ومصدر الحقيقة المعتاد؛ وكثيرًا ما يُشتق جدول الإغلاق منها.
- [نموذج المجموعات المتداخلة](../نموذج-المجموعات-المتداخلة/): يعطي أيضًا قراءات أشجار فرعية غير تعاودية، لكن بلا مفاتيح خارجية وبإدراجات مكلفة.
- [المسار المجسّد](../المسار-المجسّد/): يخزّن سلسلة الأسلاف في عمود نصي واحد بدلًا من صفوف كثيرة.
- [تخطيط جدول الارتباط](../تخطيط-جدول-الارتباط/): جدول الإغلاق بنيويًا جدول ربط متعدد إلى متعدد بين جدول عقد ونفسه.
- [جدول الفهرس](../جدول-الفهرس/): مثل جدول الفهرس، بنية ثانوية توجد لتسريع استعلامات محددة.
- [إلغاء التطبيع](../إلغاء-التطبيع/): جدول الإغلاق صورة منضبطة من إلغاء التطبيع تفحصها القيود.

## المراجع وقراءات إضافية

- Bill Karwin، *SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*، Pragmatic Bookshelf، 2022، فصل «Naive Trees»، الذي يقدّم جدول الإغلاق حلًّا. <https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- Joe Celko، *Joe Celko's Trees and Hierarchies in SQL for Smarties*، الطبعة الثانية، Morgan Kaufmann، 2012. <https://shop.elsevier.com/books/joe-celkos-trees-and-hierarchies-in-sql-for-smarties/celko/978-0-12-387733-8>
- Ralph Kimball وMargy Ross، *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*، الطبعة الثالثة، Wiley، 2013، عن جداول جسور التدرج.
- Vadim Tropashko، *SQL Design Patterns: Expert Guide to SQL Programming*، Rampant TechPress، 2006.
- ويكيبيديا، «Transitive closure». <https://en.wikipedia.org/wiki/Transitive_closure>
- توثيق PostgreSQL، «WITH Queries (Common Table Expressions)»، لإعادة بناء جدول إغلاق من مراجع الأب. <https://www.postgresql.org/docs/current/queries-with.html>
- closure_tree، مصدر جوهرة Ruby وتوثيقها. <https://github.com/ClosureTree/closure_tree>
