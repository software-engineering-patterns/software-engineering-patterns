---
title: قائمة التجاور
slug: قائمة-التجاور
category: data
kind: pattern
summary: خزّن شجرة في جدول علائقي بإعطاء كل صف مفتاحًا خارجيًا إلى أبيه، واستخدم الاستعلامات التعاودية لاجتيازها.
aliases:
  - قائمة التجاور
  - مرجع الأب
  - جدول الأب والابن
  - الجدول ذاتي المرجعية
  - Adjacency List
  - Parent reference
  - Parent-child table
  - Self-referencing table
tags:
  - relational-databases
  - hierarchical-data
  - trees
  - sql
related:
  - جدول-الإغلاق
  - نموذج-المجموعات-المتداخلة
  - المسار-المجسّد
  - المركّب
  - العرض-المجسّد
  - إلغاء-التطبيع
---
# قائمة التجاور

## ملخص

تخزّن قائمة التجاور تدرجًا في جدول واحد يحمل فيه كل صف مرجعًا إلى صف أبيه. وهي أبسط طريقة وأكثرها تطبيعًا لوضع شجرة في قاعدة بيانات علائقية: تمس عمليات الإدراج والنقل صفًا واحدًا، وتستطيع قاعدة البيانات فرض رابط الأب بمفتاح خارجي. وتحتاج قراءة شجرة فرعية كاملة أو المسار إلى الجذر استعلامًا تعاوديًا، تدعمه الآن كل قواعد بيانات SQL السائدة.

## أسماء أخرى

مرجع الأب (Parent reference)، وجدول الأب والابن (Parent-child table)، والجدول ذاتي المرجعية (Self-referencing table). ويسمي كتاب *SQL Antipatterns* لـBill Karwin النسخة المهملة «الأشجار الساذجة» (Naive Trees): قائمة تجاور يُستعلم عنها بعدد ثابت من الربطات الذاتية. والاسم مستعار من نظرية الرسوم البيانية، حيث [قائمة التجاور](https://en.wikipedia.org/wiki/Adjacency_list) بنية في الذاكرة تسرد جيران كل رأس؛ ويسرد نمط قاعدة البيانات بدلًا من ذلك الأب الوحيد لكل عقدة.

## الغرض

تمثيل [شجرة](https://en.wikipedia.org/wiki/Tree_(data_structure)) بصف لكل عقدة ومرجع أب واحد لكل صف، حتى تكون البنية سهلة التغيير ومستحيلة الإفساد ببيانات مشتقة قديمة، والاعتماد على الاستعلامات التعاودية للإجابة عن الأسئلة حول الأسلاف والأحفاد.

## المشكلة

تبني نظام موارد بشرية. لكل موظف مدير، ما عدا الرئيس التنفيذي. ويريد مديرو الأفراد رؤية خط تقاريرهم كاملًا، لا المرؤوسين المباشرين فقط. وتحتاج الرواتب إجمالي كلفة الرواتب تحت كل نائب رئيس. وتُظهر صفحة ملف الموظف مسار تنقل من الموظف صعودًا إلى الرئيس التنفيذي. وتحدث إعادات التنظيم كل ربع سنة: تنتقل فرق كاملة تحت مدير جديد.

تستطيع إضافة عمود `manager_id` وتنتهي. ثم يكتب أحدهم استعلام «كل المرؤوسين» بثلاث ربطات ذاتية لأن الهيكل التنظيمي بعمق ثلاثة مستويات اليوم، فيفوّت أناسًا بصمت يوم يظهر مستوى رابع. ويقرأ آخر الجدول كله في الذاكرة لاجتيازه في كود التطبيق، وهذا ينجح لـ200 موظف ويخفق عند 200,000. وفي الأثناء يضبط سكربت إعادة تنظيم مدير مديرٍ على أحد مرؤوسيه، منشئًا دورة، فيدور منشئ التقارير التعاودي للأبد.

تحتاج تمثيل شجرة بسيط التغيير، وطريقة موثوقة للاستعلام بعمق اعتباطي.

## السياق والقوى المؤثرة

- **ينبغي أن تكون الكتابات رخيصة وآمنة.** يجب ألا تتطلب إعادات التنظيم، والتعيينات الجديدة، والمغادرات إعادة كتابة أجزاء كبيرة من الجدول.
- **تحتاج القراءات عمقًا اعتباطيًا.** يمكن أن تكون الأشجار الفرعية والمسارات إلى الجذر بأي عمق، ويتغير العمق مع الزمن.
- **السلامة مهمة.** ينبغي أن يوجد كل أب، وأن يكون هناك جذر واحد (أو مجموعة جذور معروفة)، ويجب ألا تكون هناك دورات.
- **التطبيع.** يسرّع تخزين البيانات المشتقة (المسارات، وقوائم الأسلاف، وأرقام الفترات) القراءات لكنه قد ينجرف عن التزامن.
- **تتفاوت قدرات قواعد البيانات.** تعابير الجداول المشتركة التعاودية SQL قياسي (SQL:1999) ومتاحة في PostgreSQL وSQL Server وOracle وSQLite وMySQL 8، لكن الأنظمة الأقدم وبعض أدوات ORM تجعلها محرجة.
- **حجم الشجرة وشكلها.** تجعل الشجرة العميقة الكبيرة الاستعلامات التعاودية أكلف من الضحلة الصغيرة.

## الحل

أعطِ الجدول مفتاحًا خارجيًا ذاتي المرجعية قابلًا للفراغ، `parent_id`، يشير إلى أب العقدة. وللعقد الجذرية أب فارغ. وافهرس `parent_id` حتى يكون «أبناء X» بحثًا في فهرس.

أجب عن الأسئلة هكذا:

- **أبناء عقدة:** `WHERE parent_id = $1`.
- **أب عقدة:** اقرأ الصف.
- **الشجرة الفرعية كاملة:** [تعبير جدول مشترك تعاودي](https://en.wikipedia.org/wiki/Hierarchical_and_recursive_queries_in_SQL) يبدأ من العقدة ويربط الأبناء بالنتيجة مرارًا.
- **المسار إلى الجذر:** التعاود نفسه في الاتجاه الآخر، متبعًا `parent_id` صعودًا.
- **نقل شجرة فرعية:** حدّث `parent_id` لصف واحد، بعد التحقق من أن الأب الجديد ليس داخل الشجرة الفرعية المنقولة.
- **الحذف:** قرر هل يُحذف الأبناء مع العقدة (`ON DELETE CASCADE`)، أو يُعاد ربطهم بالجد، أو يُمنع الحذف (`ON DELETE RESTRICT`).

المشاركون **جدول العقد** بمرجع أبيه، و**المفتاح الخارجي والقيود** التي تبقيه متسقًا، و**الاستعلامات التعاودية** (أو، في بضع قواعد بيانات، صياغة مملوكة مثل `CONNECT BY` في Oracle) التي تجتازه.

## البنية

```mermaid
flowchart TB
    subgraph Table["employee table"]
        direction LR
        R1["id 1, Dana (CEO), parent null"]
        R2["id 2, Lee (VP Eng), parent 1"]
        R3["id 3, Sam (VP Sales), parent 1"]
        R4["id 4, Ari (Director), parent 2"]
        R5["id 5, Kim (Engineer), parent 4"]
    end
    T1((Dana)) --> T2((Lee))
    T1 --> T3((Sam))
    T2 --> T4((Ari))
    T4 --> T5((Kim))
```

لا يخزّن كل صف إلا أباه. والشجرة على اليمين ضمنية في تلك المراجع. ولسرد تنظيم Lee، يبدأ استعلام تعاودي من Lee (المعرّف 2)، ويجد الصفوف التي أبوها 2 (Ari)، ثم الصفوف التي أبوها 4 (Kim)، ويتوقف حين لا تجد خطوة شيئًا. ولبناء مسار تنقل Kim، يبدأ الاستعلام من Kim ويتبع مراجع الأب صعودًا إلى Dana.

## مثال

الجدول، في PostgreSQL:

```sql
CREATE TABLE employee (
  id         bigserial PRIMARY KEY,
  name       text NOT NULL,
  title      text NOT NULL,
  salary     integer NOT NULL,
  manager_id bigint REFERENCES employee(id) ON DELETE RESTRICT,
  CHECK (manager_id IS NULL OR manager_id <> id)
);
CREATE INDEX employee_manager_idx ON employee (manager_id);
```

يغلّف مستودع TypeScript صغير الاستعلامات التعاودية، ويحرس عمليات النقل ضد الدورات، ويجمّع النتيجة المسطحة في بنية متداخلة لواجهة المستخدم.

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export interface EmployeeRow {
  id: number;
  name: string;
  title: string;
  salary: number;
  managerId: number | null;
  depth: number;
}

export interface OrgNode extends EmployeeRow {
  reports: OrgNode[];
}

export class CycleError extends Error {}

export class OrgChart {
  constructor(private readonly db: Db) {}

  async hire(name: string, title: string, salary: number, managerId: number | null): Promise<number> {
    const [row] = await this.db.query<{ id: number }>(
      "INSERT INTO employee (name, title, salary, manager_id) VALUES ($1, $2, $3, $4) RETURNING id",
      [name, title, salary, managerId],
    );
    return row.id;
  }

  /** The employee and everyone below them, at any depth. */
  async organization(rootId: number): Promise<EmployeeRow[]> {
    return this.db.query<EmployeeRow>(
      `WITH RECURSIVE org AS (
         SELECT id, name, title, salary, manager_id, 0 AS depth
           FROM employee WHERE id = $1
         UNION ALL
         SELECT e.id, e.name, e.title, e.salary, e.manager_id, org.depth + 1
           FROM employee e JOIN org ON e.manager_id = org.id
       )
       SELECT id, name, title, salary, manager_id AS "managerId", depth
         FROM org ORDER BY depth, name`,
      [rootId],
    );
  }

  /** Breadcrumb from the top of the company down to this employee. */
  async reportingLine(employeeId: number): Promise<EmployeeRow[]> {
    const rows = await this.db.query<EmployeeRow>(
      `WITH RECURSIVE line AS (
         SELECT id, name, title, salary, manager_id, 0 AS depth
           FROM employee WHERE id = $1
         UNION ALL
         SELECT m.id, m.name, m.title, m.salary, m.manager_id, line.depth + 1
           FROM employee m JOIN line ON m.id = line.manager_id
       )
       SELECT id, name, title, salary, manager_id AS "managerId", depth FROM line`,
      [employeeId],
    );
    return rows.reverse();
  }

  async salaryCost(rootId: number): Promise<number> {
    const org = await this.organization(rootId);
    return org.reduce((sum, e) => sum + e.salary, 0);
  }

  /** Move an employee, and implicitly their whole organization, under a new manager. */
  async reassign(employeeId: number, newManagerId: number): Promise<void> {
    await this.db.transaction(async (tx) => {
      // Serialize structural changes so two concurrent moves cannot create a cycle together.
      await tx.query("LOCK TABLE employee IN SHARE ROW EXCLUSIVE MODE");
      const [hit] = await tx.query<{ found: boolean }>(
        `WITH RECURSIVE up AS (
           SELECT id, manager_id FROM employee WHERE id = $1
           UNION ALL
           SELECT e.id, e.manager_id FROM employee e JOIN up ON e.id = up.manager_id
         )
         SELECT EXISTS (SELECT 1 FROM up WHERE id = $2) AS found`,
        [newManagerId, employeeId],
      );
      if (hit.found) throw new CycleError(`Employee ${newManagerId} reports to ${employeeId}`);
      await tx.query("UPDATE employee SET manager_id = $1 WHERE id = $2", [newManagerId, employeeId]);
    });
  }
}

export function toTree(rows: EmployeeRow[]): OrgNode | undefined {
  const nodes = new Map<number, OrgNode>(rows.map((r) => [r.id, { ...r, reports: [] }]));
  let root: OrgNode | undefined;
  for (const node of nodes.values()) {
    const parent = node.managerId === null ? undefined : nodes.get(node.managerId);
    if (parent && node.depth > 0) parent.reports.push(node);
    else root = node;
  }
  return root;
}
```

استخدامه في إعادة تنظيم:

```typescript
declare const db: Db;
const chart = new OrgChart(db);

const vpEngineering = 2;
const platformDirector = 4;
const dataDirector = 7;

const before = await chart.salaryCost(vpEngineering);
await chart.reassign(dataDirector, vpEngineering); // the data team now reports to engineering
const after = await chart.salaryCost(vpEngineering);
console.log(`Engineering cost changed by ${after - before}`);

const tree = toTree(await chart.organization(vpEngineering));
const crumbs = (await chart.reportingLine(platformDirector)).map((e) => e.name).join(" / ");
console.log(tree?.reports.length, crumbs);

await chart.reassign(vpEngineering, platformDirector).catch((e) => {
  if (e instanceof CycleError) console.warn("Rejected: would create a reporting cycle");
  else throw e;
});
```

أعاد نقل فريق البيانات كتابة صف واحد. ومع [نموذج المجموعات المتداخلة](../نموذج-المجموعات-المتداخلة/) كان سيعيد ترقيم جزء كبير من الجدول؛ ومع [جدول الإغلاق](../جدول-الإغلاق/) كان سيحذف ويدرج صفًا لكل زوج من الأسلاف والأحفاد المتأثرين. تلك قوة قائمة التجاور، والاستعلامات التعاودية ما تكلّفه.

## متى تستخدمه

- حين يتغير التدرج كثيرًا: الهياكل التنظيمية، وأشجار المجلدات، وسلاسل التعليقات، وتقسيمات مهام المشاريع.
- حين تريد أبسط تمثيل صحيح، يفرضه مفتاح خارجي عادي، بلا بيانات مشتقة يجب إبقاؤها متزامنة.
- حين تدعم قاعدة بياناتك تعابير الجداول المشتركة التعاودية، والأشجار متوسطة الحجم أو الاستعلامات محصورة عادةً في شجرة فرعية.
- حين تكون معظم الاستعلامات عن الأبناء أو الآباء المباشرين، مثل توسيع عرض شجرة بكسل مستوى واحدًا في كل مرة.
- حين تبدأ للتو ولا تعرف بعد أنماط قراءتك. فقائمة التجاور سهلة الترحيل إلى نماذج أخرى لاحقًا، لأنها كلها يمكن اشتقاقها منها.

## متى لا تستخدمه

- أعباء العمل كثيفة القراءة التي تطلب أشجارًا فرعية كبيرة باستمرار على أشجار ضخمة، حيث تصبح الاستعلامات التعاودية عنق زجاجة. فكّر في [جدول الإغلاق](../جدول-الإغلاق/) أو [المسار المجسّد](../المسار-المجسّد/) أو [نموذج المجموعات المتداخلة](../نموذج-المجموعات-المتداخلة/).
- حين لا تستطيع قاعدة بياناتك أو أداة ORM لديك تشغيل الاستعلامات التعاودية فتنتهي بإصدار استعلام لكل مستوى من كود التطبيق.
- حين يمكن أن يكون لعقدة عدة آباء، مثل قائمة مواد يظهر فيها جزء واحد في تجميعات كثيرة. فذلك [رسم بياني موجّه لادوري](https://en.wikipedia.org/wiki/Directed_acyclic_graph)، ويحتاج جدول حواف منفصلًا ([تخطيط جدول الارتباط](../تخطيط-جدول-الارتباط/)) بدلًا من عمود أب واحد.
- حين تحتاج الاستعلام عن النسب داخل فهرس بحث أو مخزن مفاتيح وقيم لا يستطيع التعاود. ألغِ تطبيع المسار في المستند بدلًا من ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| أبسط مخطط: عمود واحد ومفتاح خارجي واحد | تحتاج استعلامات الشجرة الفرعية والأسلاف تعاودًا |
| تغيّر عمليات النقل والإدراج صفًا واحدًا | تجعل الأشجار الفرعية العميقة أو الكبيرة الاستعلامات التعاودية مكلفة |
| سلامة مرجعية تفرضها قاعدة البيانات | لا يمنع المفتاح الخارجي الدورات؛ ويجب أن يتحقق التطبيق |
| لا بيانات مشتقة قد تنجرف عن التزامن | تُعاد حساب المجاميع على الأشجار الفرعية (الأعداد، والمجاميع) في كل طلب |
| يمكن اشتقاق كل نموذج شجرة آخر منها | تنكسر التنفيذات الساذجة بربطات ذاتية ثابتة بصمت عند أعماق جديدة |

التوتر المحوري بين بساطة الكتابة وكلفة القراءة. تخزّن قائمة التجاور الحد الأدنى من المعلومات، فكل تغيير رخيص ولا شيء يمكن أن يخرج عن التزامن، لكن كل سؤال عن أكثر من مستوى يجب أن يعيد اكتشاف البنية وقت الاستعلام. ومع الاستعلامات التعاودية، تلك الكلفة مقبولة عادةً: يعمل استعلام تعاودي على بضعة آلاف من الصفوف بفهرس على عمود الأب في مللي ثوانٍ. وحين تتوقف عن كونها مقبولة، أبقِ قائمة التجاور مصدر الحقيقة وأضف بنية مشتقة (جدول إغلاق تصونه المشغّلات، أو مسارًا مخزنًا مؤقتًا، أو [العرض المجسّد](../العرض-المجسّد/)) للقراءات الساخنة، بدلًا من استبدالها.

## ملاحظات التنفيذ

- **افهرس عمود الأب.** دونه، تمسح كل خطوة تعاود الجدول.
- **امنع الدورات صراحة.** يمنع `CHECK` صفًا من أن يكون أبا نفسه، لكن الدورات الأطول تحتاج فحص الأسلاف المعروض في المثال، مُجرًى في معاملة بقفل (أو عزل تسلسلي) حتى لا تتحد عمليات نقل متزامنة في حلقة.
- **احرس الاستعلامات التعاودية.** يدعم PostgreSQL 14 وما بعده عبارة `CYCLE` في الاستعلامات التعاودية؛ وفي أماكن أخرى، تتبّع المسار المزار في مصفوفة أو أضف حد عمق حتى لا تسبب البيانات التالفة حلقة لا نهائية.
- **رتّب الإخوة عن قصد.** إن كان ترتيب العرض مهمًا، فأضف عمود `position`؛ فمرجع الأب وحده بلا ترتيب.
- **قرر دلالات الحذف.** قد تزيل الحذوفات المتتالية قسمًا كاملًا بالخطأ. و`RESTRICT` زائد خطوة «إعادة تعيين المرؤوسين» صريحة أكثر أمانًا عادةً لبيانات العمل.
- **جذر واحد أو كثير.** يفرض فهرس تعبير فريد مثل `CREATE UNIQUE INDEX one_root ON employee ((manager_id IS NULL)) WHERE manager_id IS NULL` جذرًا واحدًا، إن كانت تلك قاعدة في النطاق.
- **اختبر بأشجار عميقة وعريضة،** وبشجرة فرعية منقولة، وبمحاولة دورة.

## استخدامات معروفة

- تدعم PostgreSQL وSQL Server وOracle وSQLite وMySQL 8 كلها تعابير الجداول المشتركة التعاودية، ويستخدم توثيقها جداول مرجع الأب مثالًا قياسيًا.
- دعمت Oracle Database الاستعلامات التدرجية على جداول مرجع الأب بـ`CONNECT BY` لعقود.
- توفر django-treebeard تنفيذًا لقائمة التجاور بجانب المسار المجسّد والمجموعات المتداخلة، فيمكن مقارنة المفاضلات في مكتبة واحدة.
- تنمذج أنظمة الملفات الأدلة بمراجع الأب، ومُدخل `..` في Unix حرفيًا مؤشر إلى الأب.

## أنماط ذات صلة

- [جدول الإغلاق](../جدول-الإغلاق/): يخزّن كل زوج سلف وحفيد، مقايضًا كلفة التخزين والكتابة بقراءات سريعة؛ كثيرًا ما يُصان بجانب قائمة تجاور.
- [نموذج المجموعات المتداخلة](../نموذج-المجموعات-المتداخلة/): يشفّر الشجرة فترات متداخلة لقراءات أشجار فرعية سريعة وكتابات بطيئة، التوازن المعاكس.
- [المسار المجسّد](../المسار-المجسّد/): يخزّن المسار الكامل لكل عقدة سلسلة نصية، معطيًا استعلامات بادئة سريعة بكلفة كتابة متوسطة.
- [المركّب](../المركّب/): النظير كائني التوجه؛ وقائمة التجاور طريقة شائعة لحفظ بنية مركّبة.
- [العرض المجسّد](../العرض-المجسّد/): يستطيع تخزين المجاميع التعاودية المكلفة مثل إجماليات الأشجار الفرعية مؤقتًا.
- [إلغاء التطبيع](../إلغاء-التطبيع/): الحركة العامة وراء كل بديل أسرع قراءة لقائمة التجاور.

## المراجع وقراءات إضافية

- Joe Celko، *Joe Celko's Trees and Hierarchies in SQL for Smarties*، الطبعة الثانية، Morgan Kaufmann، 2012. <https://shop.elsevier.com/books/joe-celkos-trees-and-hierarchies-in-sql-for-smarties/celko/978-0-12-387733-8>
- Bill Karwin، *SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*، Pragmatic Bookshelf، 2022، فصل «Naive Trees». <https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- توثيق PostgreSQL، «WITH Queries (Common Table Expressions)». <https://www.postgresql.org/docs/current/queries-with.html>
- Microsoft، «Hierarchical data (SQL Server)»، توثيق SQL Server. <https://learn.microsoft.com/en-us/sql/relational-databases/hierarchical-data-sql-server>
- ويكيبيديا، «Hierarchical and recursive queries in SQL». <https://en.wikipedia.org/wiki/Hierarchical_and_recursive_queries_in_SQL>
- Vadim Tropashko، *SQL Design Patterns: Expert Guide to SQL Programming*، Rampant TechPress، 2006.
- توثيق django-treebeard. <https://django-treebeard.readthedocs.io/>
