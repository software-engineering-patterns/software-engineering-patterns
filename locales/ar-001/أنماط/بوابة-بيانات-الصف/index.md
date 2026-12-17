---
title: بوابة بيانات الصف
slug: بوابة-بيانات-الصف
category: enterprise-application
kind: pattern
summary: مثّل كل صف في قاعدة البيانات كائنًا تعكس حقوله الأعمدة ويعرف كيف يدرج نفسه ويحدّثها ويحذفها، مع وضع الباحثات في صنف منفصل.
aliases:
  - بوابة بيانات الصف
  - Row Data Gateway
tags:
  - poeaa
  - data-source
  - persistence
  - sql
related:
  - بوابة-بيانات-الجدول
  - السجل-النشط
  - مُخطِّط-البيانات
  - نص-المعاملة
  - خريطة-الهوية
  - البوابة
  - نموذج-النطاق
---
# بوابة بيانات الصف

## ملخص

بوابة بيانات الصف كائن يمثّل [صفًا](https://en.wikipedia.org/wiki/Row_%28database%29) واحدًا بالضبط من جدول قاعدة بيانات. تعكس حقوله أعمدة الصف، وله طرق لـ`insert` و`update` و`delete` نفسه. وإيجاد الصفوف مهمة صنف باحث منفصل يعيد كائنات بوابة. ولا تحمل البوابة أي منطق عمل: إنها مقبض محدد الأنواع على شكل كائن لسجل، فتستطيع الشيفرة فوقها العمل بـ`member.email` بدلًا من `row["email"]` ولا تكتب SQL أبدًا.

## الغرض

منح كل سجل واجهة كائن تخفي SQL وربط الأعمدة، حتى تستطيع الشيفرة الإجرائية تحميل الصفوف المنفردة وتعديلها وحفظها بشكل طبيعي، مع إبقاء الوصول إلى البيانات منفصلًا عن منطق العمل.

## المشكلة

تصون نظام عضويات لسلسلة صالات رياضية، مكتوبًا [نص المعاملة](../نص-المعاملة/). تعمل أغلب العمليات على سجل واحد في كل مرة: تجميد عضوية، وتغيير النادي الأساسي لعضو، وتجديد عقد، وتحديث عنوان بريد إلكتروني. ويجلب كل نص صفًا بـSQL مضمّن، ويعبث بالحقول في نتيجة غير محددة الأنواع، ويكتب عبارة `UPDATE` تسرد الأعمدة التي تذكّر تضمينها.

تظهر الكلفة في أخطاء صغيرة مزعجة. يحدّث أحد النصوص `home_club_id` لكن `UPDATE` الخاص به يعيد ضبط `frozen_until` بصمت لأنه يعيد كتابة كل عمود من قراءة قديمة. ويقرأ آخر `row.homeClubId` بينما يعيد برنامج التشغيل `home_club_id`، فتكون القيمة `undefined` حتى يشتكي عميل. ويكرر كل نص قوائم الأعمدة نفسها. ستمركز [بوابة بيانات الجدول](../بوابة-بيانات-الجدول/) SQL، لكن النصوص تفكر بمنطق «هذا العضو»، وتمرير كيس من الحقول إلى `updateMember(id, fields)` لا يبدو أفضل كثيرًا من SQL الذي استبدله.

تريد كائنًا لكل سجل تستطيع تحميله، وتغييره، وحفظه، دون التزام [نموذج النطاق](../نموذج-النطاق/) كامل.

## السياق والقوى المؤثرة

- **العمليات لكل سجل.** يحمّل أغلب المنطق صفًا واحدًا، ويغيّر بضعة حقول، ويحفظه.
- **الأنواع والتسمية مهمة.** ينبغي أن ترى الشيفرة حقولًا محددة الأنواع حسنة التسمية، مع إجراء ترجمة الأعمدة مرة واحدة.
- **ينبغي عزل SQL.** ينبغي ألا تبني النصوص عبارات `INSERT` و`UPDATE`.
- **ينبغي أن يبقى منطق العمل خارج الوصول إلى البيانات.** خلط القواعد في كائن الاستمرارية يجعل اختباره وتغيير أيٍّ من الجانبين أصعب.
- **المخطط يقود الشكل.** يعكس الكائن الجدول واحدًا لواحد؛ ولا توجد بنية نطاق منفصلة للربط بها.
- **التحميل المكرر خطر.** بوابتان للصف نفسه في الطلب نفسه قد تكتب إحداهما فوق تغييرات الأخرى.

## الحل

أنشئ صنف بوابة لكل جدول تمثّل كل نسخة منه صفًا واحدًا. لكل نسخة حقل واحد لكل عمود، محوّل مسبقًا إلى أنواع التطبيق (تواريخ، وأرقام، وقيم منطقية)، إضافة إلى `insert()`، و`update()`، و`delete()`. وضع الاستعلامات التي تحدد مواقع الصفوف في صنف باحث منفصل بطرق مثل `findById` و`findByClub`، تعيد كلٌّ منها نسخ بوابة. وتعيش قواعد العمل في المستدعين: نصوص المعاملات أو [طبقة الخدمة](../طبقة-الخدمة/) رقيقة.

المشاركون:

- **بوابة بيانات الصف**: `MembershipGateway`، نسخة واحدة لكل صف، تحمل قيم الأعمدة وتحفظ نفسها.
- **الباحث**: `MembershipFinder`، عديم الحالة، يحمل عبارات `SELECT` ويبني البوابات من صفوف النتائج.
- **اتصال قاعدة البيانات**: يُحقن حتى يتحكم المستدعون في المعاملات.
- **المستدعون**: نصوص معاملات تحمّل البوابات، وتطبّق القواعد، وتستدعي `update()`.

يفصل فاولر الباحثات عن البوابة حتى يمكن استبدال الباحثات بنسخ في الذاكرة في الاختبارات، ولأن طرق البحث الساكنة على صنف البوابة تجعل الاستبدال محرجًا.

كيف تختلف عن الجيران القريبين:

- [بوابة بيانات الجدول](../بوابة-بيانات-الجدول/): كائن واحد لكل جدول، يعيد بيانات عادية؛ وتمنحك بوابة بيانات الصف كائنًا واحدًا لكل صف.
- [السجل النشط](../السجل-النشط/): أيضًا كائن واحد لكل صف، لكن بمنطق عمل عليه. ولحظة أن تضيف `canFreeze()` إلى `MembershipGateway`، تكون قد أصبحت سجلًا نشطًا.
- [مُخطِّط البيانات](../مُخطِّط-البيانات/): ينقل البيانات بين كائنات نطاق مستقلة وقاعدة البيانات؛ وبوابة بيانات الصف هي شكل قاعدة البيانات نفسه.

## البنية

```mermaid
classDiagram
    class MembershipFinder {
      +findById(id) MembershipGateway
      +findByMember(memberId) MembershipGateway[]
    }
    class MembershipGateway {
      +id
      +memberId
      +homeClubId
      +plan
      +status
      +frozenUntil
      +insert()
      +update()
      +delete()
    }
    class FreezeMembershipScript
    FreezeMembershipScript --> MembershipFinder : finds
    FreezeMembershipScript --> MembershipGateway : changes, saves
    MembershipFinder ..> MembershipGateway : creates
    MembershipGateway --> Database
    MembershipFinder --> Database
```

يطلب النص من الباحث بوابة، ويقرأ حقولها ويغيّرها وفق قواعد العمل التي يملكها النص، ويستدعي `update()`. ولا يعرف أسماء الجدول والأعمدة إلا الباحث والبوابة.

## مثال

```typescript
export interface SqlClient {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
}

type MembershipStatus = "active" | "frozen" | "canceled";

interface MembershipRecord {
  id: string;
  member_id: string;
  home_club_id: string;
  plan: string;
  status: MembershipStatus;
  frozen_until: Date | null;
  version: number;
}

export class StaleRowError extends Error {}

export class MembershipGateway {
  id: string;
  memberId: string;
  homeClubId: string;
  plan: string;
  status: MembershipStatus;
  frozenUntil: Date | null;
  private version: number;

  constructor(private readonly db: SqlClient, record: MembershipRecord) {
    this.id = record.id;
    this.memberId = record.member_id;
    this.homeClubId = record.home_club_id;
    this.plan = record.plan;
    this.status = record.status;
    this.frozenUntil = record.frozen_until;
    this.version = record.version;
  }

  async insert(): Promise<void> {
    await this.db.query(
      `INSERT INTO memberships (id, member_id, home_club_id, plan, status, frozen_until, version)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [this.id, this.memberId, this.homeClubId, this.plan, this.status, this.frozenUntil, this.version],
    );
  }

  /** Optimistic check: fails if someone else saved this row since we loaded it. */
  async update(): Promise<void> {
    const { rowCount } = await this.db.query(
      `UPDATE memberships
          SET home_club_id = $2, plan = $3, status = $4, frozen_until = $5, version = version + 1
        WHERE id = $1 AND version = $6`,
      [this.id, this.homeClubId, this.plan, this.status, this.frozenUntil, this.version],
    );
    if (rowCount !== 1) throw new StaleRowError(`Membership ${this.id} was changed by someone else`);
    this.version++;
  }

  async delete(): Promise<void> {
    await this.db.query("DELETE FROM memberships WHERE id = $1", [this.id]);
  }
}

const SELECT = "SELECT id, member_id, home_club_id, plan, status, frozen_until, version FROM memberships";

export class MembershipFinder {
  constructor(private readonly db: SqlClient) {}

  async findById(id: string): Promise<MembershipGateway | null> {
    const { rows } = await this.db.query<MembershipRecord>(`${SELECT} WHERE id = $1`, [id]);
    return rows[0] ? new MembershipGateway(this.db, rows[0]) : null;
  }

  async findActiveByClub(clubId: string): Promise<MembershipGateway[]> {
    const { rows } = await this.db.query<MembershipRecord>(
      `${SELECT} WHERE home_club_id = $1 AND status = 'active' ORDER BY id`,
      [clubId],
    );
    return rows.map((r) => new MembershipGateway(this.db, r));
  }
}
```

تعيش قواعد العمل في نصوص معاملات تستخدم البوابة:

```typescript
export class RuleViolation extends Error {}

const MAX_FREEZE_DAYS = 90;

export async function freezeMembership(
  finder: MembershipFinder,
  membershipId: string,
  until: Date,
  today = new Date(),
): Promise<void> {
  const membership = await finder.findById(membershipId);
  if (!membership) throw new RuleViolation("Membership not found");
  if (membership.status !== "active") throw new RuleViolation(`Cannot freeze a ${membership.status} membership`);

  const days = Math.ceil((until.getTime() - today.getTime()) / 86_400_000);
  if (days < 7 || days > MAX_FREEZE_DAYS) throw new RuleViolation("Freeze must last 7 to 90 days");

  membership.status = "frozen";
  membership.frozenUntil = until;
  await membership.update(); // only this row, only these columns, with a version check
}

export async function closeClub(finder: MembershipFinder, closingClubId: string, newClubId: string): Promise<number> {
  const memberships = await finder.findActiveByClub(closingClubId);
  for (const membership of memberships) {
    membership.homeClubId = newClubId;
    await membership.update();
  }
  return memberships.length;
}
```

صارت النصوص تُقرأ كعملية العمل: أوجد العضوية، وافحص القواعد، وغيّر حقلين، واحفظ. وتعالج البوابة أسماء الأعمدة، وتحويل الأنواع، وفحص الإصدار الذي يمنع خلل التحديث المفقود الموصوف سابقًا. وإن نقلت لاحقًا قواعد `freezeMembership` إلى البوابة نفسها، ستكون قد حوّلتها إلى [السجل النشط](../السجل-النشط/)، وهي خطوة تالية مشروعة حين يكون المنطق بسيطًا ولكل صف.

## متى تستخدمه

- حين يكون منطق العمل لديك مكتوبًا [نص المعاملة](../نص-المعاملة/) ويعمل في الغالب على سجل واحد في كل مرة.
- حين تريد حقولًا محددة الأنواع ومسمّاة ومكانًا واحدًا لربط الأعمدة وSQL لكل جدول، بإحساس كائن لكل سجل.
- حين تريد إبقاء قواعد العمل خارج شيفرة الاستمرارية (وإلا فـ[السجل النشط](../السجل-النشط/) أبسط).
- حين يلائم مخطط قاعدة البيانات جيدًا كيف تفكر الشيفرة في البيانات، فلا يكون عكسه عبئًا.
- حين تولّد شيفرة الوصول إلى البيانات من المخطط وتريد شكلًا آليًا قابلًا للتنبؤ.

## متى لا تستخدمه

- حين تعمل شيفرتك على مجموعات من الصفوف (الإجماليات، والتخصيصات، والتحديثات الدفعية)؛ فـ[بوابة بيانات الجدول](../بوابة-بيانات-الجدول/) التي تعيد مجموعات سجلات تناسب أكثر.
- حين يكون لديك [نموذج النطاق](../نموذج-النطاق/) تختلف بنيته عن الجداول. استخدم [مُخطِّط البيانات](../مُخطِّط-البيانات/)؛ فاستخدام بوابات الصفوف تحت نموذج نطاق يعني كتابة طبقة ربط ثانية يدويًا.
- حين يكون المنطق لكل سجل بسيطًا وأنت راضٍ بوضعه على كائن الاستمرارية؛ فـ[السجل النشط](../السجل-النشط/) يزيل صنفًا.
- حين تحمّل العمليات الجماعية الحساسة للأداء آلاف الكائنات فقط لإصدار آلاف التحديثات أحادية الصف؛ فاكتب `UPDATE` قائمًا على المجموعة بدلًا من ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| واجهة كائن لكل سجل بحقول محددة الأنواع ومسمّاة | تعكس المخطط، فتتموج تغييرات المخطط إلى المستدعين |
| SQL وربط الأعمدة معزولان لكل جدول | تحمّل صفوفًا كاملة حتى حين تحتاج عمودًا واحدًا |
| تُبقي منطق العمل منفصلًا عن الاستمرارية | صنفان لكل جدول (البوابة والباحث) للصيانة |
| سهلة التوليد من البيانات الوصفية لقاعدة البيانات | الحفظ لكل صف غير كفء للعمل الجماعي |
| مكان طبيعي لفحوص الإصدار المتفائلة | دون [خريطة الهوية](../خريطة-الهوية/)، قد يُحمّل الصف نفسه مرتين ويُحدَّث بشكل غير متسق |

التوتر المحوري بين راحة الكائنات وشكل قاعدة البيانات. تمنح بوابة بيانات الصف الشيفرة الإجرائية راحة الكائنات دون التظاهر بأن تلك الكائنات نموذج نطاق. وتلك قوتها في قواعد الشيفرة القائمة على النصوص وضعفها في كل مكان آخر: لحظة أن تريد سلوكًا على الكائن، تنجرف نحو السجل النشط، ولحظة أن تريد أن يختلف شكل الكائن عن الجدول، تحتاج إلى مخطِّط بيانات. عاملها الأداة الصحيحة للنصوص التي تعمل سجلًا سجلًا على مخطط أنت راضٍ بعكسه.

## ملاحظات التنفيذ

- **أبقِ الباحثات منفصلة.** صنف (أو وحدة) باحث منفصل أسهل استبدالًا بمزيف في الذاكرة من طرق ساكنة على البوابة.
- **حوّل الأنواع عند الحد.** ينبغي تحويل التواريخ، والأعداد العشرية، والتعدادات، والقيم المنطقية حين تُبنى البوابة وحين تُحفظ، لا في المستدعين أبدًا.
- **استخدم القفل المتفائل.** عمود إصدار يُفحص في `update()`، كما في المثال، يمنع التحديثات المفقودة؛ انظر [القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/).
- **فكر في خريطة هوية.** إن كان طلب واحد قد يحمّل الصف نفسه عبر مسارين، تضمن [خريطة الهوية](../خريطة-الهوية/) في الباحث حصول المسارين على نسخة البوابة نفسها.
- **حدّث ما تغير فقط، إن كان ذلك مهمًا.** تتبع الحقول المتسخة وتحديثها وحدها يقلل تعارضات الكتابة على الجداول العريضة.
- **ولّدها.** بوابات الصفوف آلية، ما يجعلها مرشحة جيدة لتوليد الشيفرة من المخطط.
- **قاوم إضافة المنطق.** إن احتجت إلى سلوك على السجل، قرّر بوعي التحول إلى السجل النشط بدلًا من ترك القواعد تتراكم.

## استخدامات معروفة

- يعرض كتاب PoEAA لفاولر النمط بمثال جدول أشخاص ويوصي به بجانب نص المعاملة.
- أنتجت مولّدات شيفرة كثيرة لـJava و.NET وPHP صنفًا واحدًا لكل جدول بحقول لكل عمود مع طرق حفظ وحذف، مستخدمة مع أصناف باحث أو «نظير» منفصلة. واستخدمت الإصدارات المبكرة من مكتبة Propel لـPHP هذا النوع من الفصل بين الكائن والنظير.
- شحن Zend Framework 1 الصنف `Zend_Db_Table_Row` بوابةَ صف مقرونة بـ`Zend_Db_Table` بوابةَ جدول.

## أنماط ذات صلة

- [بوابة بيانات الجدول](../بوابة-بيانات-الجدول/): كائن واحد لكل جدول بدلًا من كل صف؛ أفضل للعمل القائم على المجموعات.
- [السجل النشط](../السجل-النشط/): بوابة بيانات صف أضيف إليها منطق العمل.
- [مُخطِّط البيانات](../مُخطِّط-البيانات/): الخيار الصحيح حين تختلف كائنات النطاق عن شكل الجدول.
- [نص المعاملة](../نص-المعاملة/): المستدعي المعتاد، يحمل قواعد العمل.
- [خريطة الهوية](../خريطة-الهوية/): تضمن نسخة بوابة واحدة لكل صف داخل جلسة.
- [البوابة](../البوابة/): النمط العام لتغليف مورد خارجي.
- [نموذج النطاق](../نموذج-النطاق/): حين لا تعود بوابات الصفوف كافية.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، الفصل 10، «Data Source Architectural Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Row Data Gateway»، فهرس PoEAA. <https://martinfowler.com/eaaCatalog/rowDataGateway.html>
- Martin Fowler، «Active Record»، فهرس PoEAA. <https://martinfowler.com/eaaCatalog/activeRecord.html>
- Martin Fowler، «Gateway»، martinfowler.com، 2021. <https://martinfowler.com/articles/gateway-pattern.html>
- Deepak Alur وJohn Crupi وDan Malks، *Core J2EE Patterns: Best Practices and Design Strategies*، الطبعة الثانية، Prentice Hall، 2003. نمطا Data Access Object وTransfer Object.
- ويكيبيديا، «Row data gateway». <https://en.wikipedia.org/wiki/Row_data_gateway>
- ويكيبيديا، «Optimistic concurrency control». <https://en.wikipedia.org/wiki/Optimistic_concurrency_control>
