---
title: الحذف الناعم
slug: الحذف-الناعم
category: data
kind: pattern
summary: علّم سجلًا محذوفًا بعلم أو طابع زمني بدلًا من إزالته، فيختفي من الاستخدام العادي لكن يظل ممكنًا استعادته، أو تدقيقه، أو تطهيره لاحقًا.
aliases:
  - الحذف الناعم
  - الحذف المنطقي
  - شواهد القبور
  - Soft Delete
  - Logical Delete
  - Logical Deletion
  - Tombstoning
tags:
  - persistence
  - databases
  - data-retention
  - auditing
related:
  - الجدول-الزمني
  - مسار-التدقيق
  - المستودع
  - مصادر-الأحداث
  - التقاط-تغيّر-البيانات
  - البيانات-ثنائية-الزمن
  - العرض-المجسّد
---
# الحذف الناعم

## ملخص

يستبدل الحذف الناعم `DELETE` بتحديث يعلّم الصف محذوفًا، عادةً بضبط طابع زمني `deleted_at`. ثم يرشّح كل استعلام عادي الصفوف المعلّمة، فبالنسبة للمستخدمين السجل ذهب، بينما تبقى البيانات متاحة للتراجع، وتحقيقات الدعم، والاتساق المرجعي. وتزيل عملية منفصلة مقصودة البيانات حقًا حين تقول قواعد الاحتفاظ إنها يجب أن تذهب.

## أسماء أخرى

الحذف المنطقي (Logical Delete وLogical Deletion)، وشواهد القبور (Tombstoning). و«شاهد القبر» أيضًا اسم العلامة ذات الصلة التي تكتبها المخازن الموزعة مثل Cassandra حتى تنتشر الحذوفات بين النسخ المتماثلة؛ انظر [شواهد القبور](https://en.wikipedia.org/wiki/Tombstone_(data_store)). وتلك العلامة موجودة للتماثل، لا للتراجع.

## الغرض

السماح للمستخدمين والأنظمة «بحذف» السجلات دون تدمير البيانات فورًا وبلا رجعة، مع إبقاء السجلات المحذوفة خارج القراءات اليومية.

## المشكلة

تتيح أداة إدارة مشاريع للعملاء حذف المشاريع. للمشروع مهام، وتعليقات، ومرفقات، ومُدخلات وقت، وتشير الفواتير إلى مُدخلات الوقت تلك. ذات يوم اثنين يحذف مسؤول عميل المشروع الخاطئ، الذي يحمل ستة أشهر من العمل، ويقدّم تذكرة عاجلة. ومع `DELETE ... CASCADE` صلب، ذهبت الصفوف. والطريق الوحيد للعودة استعادة النسخة الاحتياطية لقاعدة البيانات من الليلة الماضية في بيئة مؤقتة، واستخراج صفوف مستأجر واحد، وإعادة تشغيلها في الإنتاج، مع الأمل ألا يشير شيء إلى معرّفات أُعيد استخدامها منذ ذلك الحين. ويستغرق ذلك مهندسًا معظم اليوم، وتضيع التعليقات المنشورة بين النسخة الاحتياطية والحذف على أي حال.

وتتراكم ضغوط أخرى. تحتاج المالية أن تظل الفواتير تشير إلى مُدخلات الوقت التي فوترتها، حتى بعد إغلاق مشروع. ويريد الدعم الإجابة عن «من حذف هذا، ومتى؟» وتريد التحليلات عدّ المشاريع التي أُنشئت ثم هُجرت. ولا يجيب الحذف الصلب عن أي من هذه الأسئلة، لأن الدليل هو الشيء الذي حُذف.

## السياق والقوى المؤثرة

- **تحدث الأخطاء.** يحذف المستخدمون الشيء الخاطئ، و«التراجع» أو سلة المهملات ميزة يتوقعها الناس.
- **تشير سجلات أخرى إلى هذا.** تعتمد [السلامة المرجعية](https://en.wikipedia.org/wiki/Referential_integrity) وتاريخ العمل (الفواتير، وسجلات التدقيق، والطلبات المشحونة) على استمرار وجود الصف المشار إليه.
- **يجب أن يبدو المحذوف محذوفًا.** يجب أن تتفق كل قائمة، وبحث، وعدّ، وقاعدة تفرد، واستجابة واجهة برمجية على أن السجل ذهب، وإلا يرى المستخدمون أشباحًا.
- **يتطلب قانون الخصوصية أحيانًا محوًا حقيقيًا.** تعطي لوائح مثل اللائحة العامة لحماية البيانات في الاتحاد الأوروبي (GDPR) الناس [حق المحو](https://en.wikipedia.org/wiki/Right_to_be_forgotten). وإبقاء البيانات الشخصية «المحذوفة» إلى الأبد قد يكون إخفاقًا في الامتثال.
- **تنمو الجداول والفهارس.** تبطئ الصفوف التي لا تُزال أبدًا الاستعلامات وتكلّف تخزينًا.
- **ينسى المطورون المرشحات.** كل استعلام مكتوب يدويًا فرصة لتسريب صفوف محذوفة.

## الحل

أضف طابعًا زمنيًا `deleted_at` قابلًا لأن يكون فارغًا (وكثيرًا `deleted_by`) إلى الجدول. يضبط حذف سجل تلك الأعمدة؛ وتمحوها الاستعادة. وتمر كل قراءات التطبيق عبر طبقة تضيف `deleted_at IS NULL` تلقائيًا، فيكون نسيان المرشح صعبًا. وتُعاد كتابة قيود التفرد فهارسَ جزئية لا تغطي إلا الصفوف الحية. وتحذف مهمة تطهير مجدولة حذفًا صلبًا، أو تجهّل، الصفوف المحذوفة ناعمًا لمدة أطول من فترة الاحتفاظ.

المشاركون:

- **الكيان القابل للحذف الناعم**: جدول بأعمدة علامة الحذف.
- **طبقة الوصول إلى البيانات**: [المستودع](../المستودع/)، أو نطاق ORM، أو مرشح استعلام عام، أو عرض قاعدة بيانات يخفي الصفوف المحذوفة افتراضيًا ويوفر توابع صريحة لتضمينها.
- **عمليتا الحذف والاستعادة**: تحديثات تضبط العلامة أو تمحوها، متسلسلة إلى الأبناء حيث يتطلب المجال.
- **عملية التطهير**: تزيل الصفوف المنتهية أو تجهّلها، حتى يعني «محذوف» في النهاية محذوفًا.

الطابع الزمني أفضل من علم منطقي. يسجّل متى حدث الحذف، وهو ما تحتاجه مهمة التطهير، ولا يكلّف شيئًا إضافيًا.

يجيب الحذف الناعم عن سؤال ضيق واحد: «هل هذا السجل محذوف حاليًا؟» ولا يسجّل كيف بدا السجل قبل آخر تحرير له. إن احتجت تاريخًا كاملًا لكل تغيير، فاستخدم [الجدول الزمني](../الجدول-الزمني/) أو [مسار التدقيق](../مسار-التدقيق/)؛ وإن احتجت معرفة ما كان صحيحًا في تاريخ سابق وما كنت تعرفه حينها، فانظر [البيانات ثنائية الزمن](../البيانات-ثنائية-الزمن/). كثيرًا ما يُجمع الحذف الناعم معها، لكنه ليس بديلًا عنها.

## البنية

```mermaid
stateDiagram-v2
    [*] --> Active: create
    Active --> Active: update
    Active --> SoftDeleted: delete (set deleted_at)
    SoftDeleted --> Active: restore (clear deleted_at)
    SoftDeleted --> Purged: retention period elapsed
    Purged --> [*]
```

يبدأ السجل نشطًا (Active). ينقله حذف المستخدم إلى محذوف ناعمًا (SoftDeleted)، حيث يكون غير مرئي للقراءات العادية لكنه لا يزال موجودًا. وضمن نافذة الاحتفاظ يمكن استعادته. وحالما تمر النافذة، تزيله عملية التطهير (أو تنزع بياناته الشخصية)، وعندها فقط يذهب إلى الأبد.

## مثال

يستخدم المخطط فهرس تفرد جزئيًا حتى لا يمنع مشروع محذوف مشروعًا جديدًا بالاسم نفسه. هذه صياغة PostgreSQL؛ وتوفر معظم قواعد البيانات فهرسًا مرشّحًا مكافئًا.

```sql
ALTER TABLE projects
  ADD COLUMN deleted_at timestamptz,
  ADD COLUMN deleted_by uuid;

CREATE UNIQUE INDEX projects_tenant_name_live
  ON projects (tenant_id, lower(name))
  WHERE deleted_at IS NULL;
```

يجعل المستودع المرشح الافتراضي والقراءة غير المرشحة تابعًا صريحًا مسمّى بشكل منفصل.

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export interface Project {
  id: string;
  tenantId: string;
  name: string;
  deletedAt: Date | null;
  deletedBy: string | null;
}

const COLUMNS = `id, tenant_id AS "tenantId", name, deleted_at AS "deletedAt", deleted_by AS "deletedBy"`;

export class ProjectRepository {
  constructor(private readonly db: Db) {}

  async findById(tenantId: string, id: string): Promise<Project | undefined> {
    const rows = await this.db.query<Project>(
      `SELECT ${COLUMNS} FROM projects WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NULL`,
      [tenantId, id],
    );
    return rows[0];
  }

  async list(tenantId: string): Promise<Project[]> {
    return this.db.query<Project>(
      `SELECT ${COLUMNS} FROM projects WHERE tenant_id = $1 AND deleted_at IS NULL ORDER BY name`,
      [tenantId],
    );
  }

  /** For the trash view and support tools only. */
  async listDeleted(tenantId: string): Promise<Project[]> {
    return this.db.query<Project>(
      `SELECT ${COLUMNS} FROM projects WHERE tenant_id = $1 AND deleted_at IS NOT NULL ORDER BY deleted_at DESC`,
      [tenantId],
    );
  }

  async softDelete(tenantId: string, id: string, actorId: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const now = new Date();
      const updated = await tx.query<{ id: string }>(
        `UPDATE projects SET deleted_at = $3, deleted_by = $4
         WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NULL RETURNING id`,
        [tenantId, id, now, actorId],
      );
      if (updated.length === 0) throw new Error(`Project ${id} not found`);
      // Children share the parent's timestamp so a restore brings back exactly this cascade.
      await tx.query(
        `UPDATE tasks SET deleted_at = $2, deleted_by = $3 WHERE project_id = $1 AND deleted_at IS NULL`,
        [id, now, actorId],
      );
    });
  }

  async restore(tenantId: string, id: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const rows = await tx.query<{ deletedAt: Date }>(
        `UPDATE projects p SET deleted_at = NULL, deleted_by = NULL
         FROM (SELECT deleted_at FROM projects WHERE tenant_id = $1 AND id = $2) old
         WHERE p.tenant_id = $1 AND p.id = $2 AND p.deleted_at IS NOT NULL
         RETURNING old.deleted_at AS "deletedAt"`,
        [tenantId, id],
      );
      const deletedAt = rows[0]?.deletedAt;
      if (!deletedAt) throw new Error(`Project ${id} is not in the trash`);
      await tx.query(
        `UPDATE tasks SET deleted_at = NULL, deleted_by = NULL WHERE project_id = $1 AND deleted_at = $2`,
        [id, deletedAt],
      );
    });
  }
}
```

لا تحيي الاستعادة إلا المهام التي حُذفت بالتسلسل نفسه، المحددة بالطابع الزمني المشترك. وتبقى في سلة المهملات مهمة حذفها المستخدم وحدها قبل أسبوع.

تجعل مهمة التطهير سياسة الاحتفاظ حقيقية. هنا تعمل ليليًا، على دفعات، حتى لا تمسك أقفالًا طويلة أبدًا.

```typescript
const RETENTION_DAYS = 30;

export async function purgeExpiredProjects(db: Db, batchSize = 500): Promise<number> {
  const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000);
  let total = 0;
  for (;;) {
    const purged = await db.query<{ id: string }>(
      `DELETE FROM projects WHERE id IN (
         SELECT id FROM projects WHERE deleted_at < $1 ORDER BY deleted_at LIMIT $2
       ) RETURNING id`,
      [cutoff, batchSize],
    );
    total += purged.length;
    if (purged.length < batchSize) return total;
  }
}
```

يعتمد `DELETE` الصلب هنا على `ON DELETE CASCADE` للمهام والتعليقات. وينبغي ألا تتسلسل الفواتير: إن كان مُدخل وقت لا يزال مفوترًا، فينبغي أن يمنع المفتاح الخارجي من `invoice_lines` التطهير، أو ينبغي أن يجهّل التطهير المشروع بدلًا من حذفه.

## متى تستخدمه

- حين يحتاج المستخدمون تراجعًا، أو سلة مهملات، أو فترة سماح قبل اختفاء البيانات.
- حين يجب أن تظل سجلات أخرى، خاصة المالية أو القانونية، تشير إلى السجل المحذوف.
- حين يحتاج موظفو الدعم والعمليات بانتظام الإجابة عن «ماذا حدث لهذا السجل؟»
- حين يكون الحذف نادرًا نسبيًا مقارنةً بالقراءات، فيكلّف المرشح الإضافي قليلًا.
- حين تستطيع فرض المرشح مركزيًا عبر مرشح ORM عام، أو مستودع، أو عرض.

## متى لا تستخدمه

- حين تكون البيانات شخصية ويجب محوها عند الطلب. فالحذف الناعم وحده يحفظها؛ تحتاج خطوة تطهير أو تجهيل بموعد نهائي محدد.
- حين تحتاج تاريخًا كاملًا للتغييرات، لا الحذف فقط. يلتقط [الجدول الزمني](../الجدول-الزمني/) أو [مصادر الأحداث](../مصادر-الأحداث/) كل إصدار؛ ويلتقط الحذف الناعم بتًا واحدًا.
- الجداول عالية التقلب، مثل الجلسات، أو عناصر الطوابير، أو السلال، حيث ستفوق الصفوف المحذوفة الحية عددًا بكثير.
- حين تقرأ استعلامات كثيرة مكتوبة يدويًا وأدوات تقارير الجدول مباشرة ولا يمكن جعلها ترشّح باتساق.
- حين سيعامل مستهلكو [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/) اللاحقون الحذف تحديثًا عاديًا ويستمرون في عرض السجل. أصلحهم أولًا، أو أصدر حدث حذف صريحًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| الحذوفات العرضية رخيصة العكس | يجب أن يرشّح كل استعلام، ومرشح واحد منسي يسرّب بيانات محذوفة |
| تبقى المفاتيح الخارجية والوثائق التاريخية صالحة | تحتاج قيود التفرد فهارس جزئية أو مفاتيح مركبة |
| يُسجّل من حذف ومتى | تستمر الجداول والفهارس في النمو حتى يعمل تطهير |
| سهل الإضافة إلى مخطط موجود | قد تظل البيانات «المحذوفة» تنتهك التزامات الخصوصية |
| يدعم سلال المهملات وفترات السماح ميزاتٍ في المنتج | يصبح الحذف والاستعادة المتسلسلان منطق تطبيق |

التوتر المحوري بين قابلية الاسترداد ومعنى «محذوف». كلما حفظت أكثر، كانت الأخطاء أكثر أمانًا، وكان على كل استعلام، وقيد، ولائحة فهم حالة ثالثة بين الموجود والذاهب. أبقِ النمط صادقًا بثلاث عادات: أخفِ الصفوف المحذوفة افتراضيًا في مكان مركزي واحد، وأعطِ الصفوف المحذوفة ناعمًا عمرًا محدودًا تفرضه مهمة تطهير، ولا تستخدم الحذف الناعم جدول تاريخ للفقراء حين ما تحتاجه فعلًا هو الإصدارات.

## ملاحظات التنفيذ

- **مركز المرشح.** تبقي مرشحات الاستعلام العامة في Entity Framework Core، وسمة `SoftDeletes` في Laravel، و`@SoftDelete` في Hibernate، وعروض قاعدة البيانات على الجدول الأساسي كلها المرشح في مكان واحد. فضّلها على عبارات `WHERE` المكتوبة يدويًا.
- **استخدم الأمن على مستوى الصفوف للدفاع المتعمق.** في PostgreSQL، تلتقط سياسة تخفي الصفوف المحذوفة عن دور التطبيق الاستعلامات التي تتجاوز ORM.
- **فهرس للمجموعة الحية.** تبقى الفهارس الجزئية بـ`WHERE deleted_at IS NULL` صغيرة وسريعة مع تراكم الصفوف المحذوفة.
- **قرر قواعد التسلسل صراحةً.** دوّن أي الأبناء يُحذف مع الأب، وأيها يُستعاد معه، وأيها يمنع الحذف.
- **فكّر في جدول أرشيف بدلًا من ذلك.** نقل الصفوف المحذوفة إلى جدول `projects_deleted` منفصل يبقي الجدول الحي نظيفًا ويجعل القراءات العرضية مستحيلة، بكلفة استعادة أعقد.
- **أخبر الأنظمة اللاحقة.** تحتاج فهارس البحث، والذاكرات المؤقتة، وخطوط التحليلات إشارة «محذوف» صريحة، وإلا ستستمر في تقديم السجل.
- **اختبر التسريب.** اختبار تكامل يحذف سجلًا حذفًا ناعمًا ثم يمرّن كل نقطة نهاية قائمة وبحث تأمين رخيص.

## استخدامات معروفة

- يوفر Eloquent ORM في Laravel سمة `SoftDeletes` تضبط `deleted_at` وترشّح الاستعلامات تلقائيًا.
- يوثّق Entity Framework Core الحذف الناعم استخدامًا رئيسيًا لمرشحات الاستعلام العامة.
- أضاف Hibernate ORM 6.4 تعليق `@SoftDelete`.
- تستخدم تطبيقات Ruby on Rails عادةً gem ‏`discard` أو `paranoia`.
- تكشف منتجات برمجيات خدمية كثيرة، بما فيها عملاء البريد الإلكتروني وخدمات تخزين الملفات، الحذف الناعم للمستخدمين مجلد مهملات يُفرّغ بعد عدد ثابت من الأيام.

## أنماط ذات صلة

- [الجدول الزمني](../الجدول-الزمني/): يحفظ كل إصدار سابق لكل صف، ما يغطي الحذف حالةً واحدة من التغيير.
- [مسار التدقيق](../مسار-التدقيق/): يسجّل من فعل ماذا ومتى، بما فيه الحذوفات، دون إبقاء الصفوف المحذوفة قابلة للاستعلام.
- [البيانات ثنائية الزمن](../البيانات-ثنائية-الزمن/): يميز متى كانت حقيقة صحيحة عن متى سُجّلت، نموذج أغنى بكثير من علامة حذف.
- [المستودع](../المستودع/): المكان الطبيعي لتطبيق المرشح الافتراضي.
- [مصادر الأحداث](../مصادر-الأحداث/): ينمذج الحذف حدثًا آخر فحسب، فلا يُزال شيء أبدًا من السجل.
- [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/): يجب تعليمه أن تحديث `deleted_at` حذف منطقي.
- [العرض المجسّد](../العرض-المجسّد/): العرض على الصفوف الحية فقط طريقة واحدة لفرض المرشح على القراء.

## المراجع وقراءات إضافية

- Brandur Leach، «Soft Deletion Probably Isn't Worth It»، brandur.org، 2022. نظرة نقدية ببدائل ملموسة. <https://brandur.org/soft-deletion>
- Microsoft، «Global Query Filters»، توثيق Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/querying/filters>
- توثيق Laravel، «Eloquent: Getting Started»، قسم «Soft Deleting». <https://laravel.com/docs/eloquent#soft-deleting>
- Hibernate ORM 6.4 User Guide، «Soft Delete». <https://docs.jboss.org/hibernate/orm/6.4/userguide/html_single/Hibernate_User_Guide.html>
- gem ‏discard لـRuby on Rails، README. <https://github.com/jhawthorn/discard>
- ويكيبيديا، «Tombstone (data store)». <https://en.wikipedia.org/wiki/Tombstone_(data_store)>
- ويكيبيديا، «Right to be forgotten». <https://en.wikipedia.org/wiki/Right_to_be_forgotten>
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. خلفية عن المستودع وطبقات تعيين البيانات حيث يعيش المرشح عادةً.
