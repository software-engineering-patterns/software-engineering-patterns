---
title: القفل المتشائم دون اتصال
slug: القفل-المتشائم-دون-اتصال
category: enterprise-application
kind: pattern
summary: امنع التعارضات في معاملة عمل طويلة الأمد بجعل الجلسة تكتسب قفلًا على البيانات قبل أن تبدأ تعديلها، حتى لا تعمل عليها إلا جلسة واحدة في كل مرة.
aliases:
  - القفل المتشائم دون اتصال
  - قفل السحب
  - قفل التعديل
  - Pessimistic Offline Lock
  - Check-out Lock
  - Edit Lock
tags:
  - concurrency
  - transactions
  - persistence
  - locking
related:
  - القفل-المتفائل-دون-اتصال
  - القفل-الخشن
  - القفل-الضمني
  - عقد-الإيجار
  - القفل-الموزع
  - قفل-القراءة-والكتابة
  - حالة-الجلسة-لدى-الخادم
  - رمز-التسييج
---
# القفل المتشائم دون اتصال

## ملخص

يجعل القفل المتشائم دون اتصال معاملة العمل تطالب بالبيانات التي تنوي تغييرها قبل أن تحمّلها. وتُسجَّل الأقفال في جدول أقفال يديره التطبيق ينجو بين الطلبات، فالمستخدم الذي يفتح سجلًا للتعديل يحمله حتى يحفظ، أو يلغي، أو تنتهي مهلة القفل. وأي أحد آخر يحاول تعديله يُرد فورًا، قبل أن يستثمر أي جهد، بدلًا من اكتشاف تعارض وقت الحفظ.

## أسماء أخرى

قفل السحب، وقفل التعديل. إنه النظير دون اتصال لـ[قفل السجلات](https://en.wikipedia.org/wiki/Record_locking) في قاعدة البيانات، الذي لا يدوم إلا معاملة نظام واحدة.

## الغرض

منع التعارضات بين معاملات العمل المتزامنة التي تمتد عبر طلبات كثيرة، بالسماح لمعاملة عمل واحدة فقط في كل مرة بالوصول إلى البيانات، حتى لا تؤدي أي جلسة عملًا لن تستطيع تثبيته.

## المشكلة

يعمل مسوّو المطالبات في شركة تأمين على مطالبات الأضرار في تطبيق ويب. تستغرق مراجعة مطالبة من 30 إلى 90 دقيقة: يقرأ المسوّي تقرير الشرطة، ويفحص الصور، ويُدخل تقديرات بنود الإصلاح، ويطبّق حدود الوثيقة، وأخيرًا يعتمد دفعة. وفي يوم مزدحم بعد عاصفة برَد، يُعاد إسناد المطالبات كثيرًا، ويفتح مسوّيان أحيانًا المطالبة نفسها.

استخدم الفريق أولًا [القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/). وعمل كما صُمم: حين حفظ المسوّي الثاني، أخفق فحص الإصدار ورُفض الحفظ. لكن «كما صُمم» عنى أن مسوّيًا فقد ساعة من التقديرات المفصلة واضطر إلى البدء من جديد من نسخة المسوّي الآخر. وبعد الشكوى الثالثة، طلب مدير المطالبات السلوك البديهي: «إن كان أحد آخر يعمل على مطالبة، أخبرني حين أفتحها، لا حين أحاول الحفظ».

لا تستطيع أقفال قاعدة البيانات توفير ذلك. يعيش قفل `SELECT ... FOR UPDATE` فقط ما عاشت معاملة قاعدة البيانات، ولا تستطيع إبقاء معاملة مفتوحة لساعة بينما ينظر أحدهم إلى الصور. يجب أن يتذكر التطبيق القفل بين الطلبات.

## السياق والقوى المؤثرة

- **التعارضات محتملة أو مكلفة.** يكلّف العمل الضائع وقتًا أو مالًا حقيقيًا، فكشف التعارضات متأخرًا غير مقبول.
- **معاملات العمل طويلة.** تمتد عبر طلبات كثيرة والكثير من وقت التفكير البشري.
- **يجب أن تبقى معاملات قاعدة البيانات قصيرة.** لا يمكن حمل الاتصالات وأقفال قاعدة البيانات عبر الطلبات.
- **تعاني الحيوية.** كل قفل تحمله يحجب شخصًا آخر؛ والقفل المنسي يحجبه إلى أجل غير مسمى.
- **الجلسات تختفي.** تُغلق المتصفحات، وتنام الحواسيب المحمولة، وتُعاد تشغيل الخوادم، ولا أحد يستدعي «حرّر».
- **يجب أن يكون القفل مشتركًا.** في عنقود، يحتاج كل خادم تطبيق رؤية الأقفال نفسها.

## الحل

أدخل مدير أقفال يسجّل أي جلسة تملك أي عنصر قابل للقفل، مخزنًا في مكان يستطيع كل خادم تطبيق رؤيته، عادةً جدولًا في قاعدة البيانات نفسها. وقبل أن تحمّل معاملة عمل بيانات تنوي تعديلها، تطلب من مدير الأقفال قفلًا. فإن كان القفل حرًا، يسجّل المدير المالك وتتابع معاملة العمل. وإن كانت جلسة أخرى تحمله، يخفق الطلب فورًا برسالة واضحة («المطالبة 81723 قيد التعديل بواسطة Priya منذ 14:05»). وحين تثبّت معاملة العمل أو تُهجر، تحرر أقفالها.

يصف PoEAA ثلاثة أنواع أقفال. **قفل الكتابة الحصري** مطلوب فقط للتعديل؛ ويستطيع أي أحد القراءة. و**قفل القراءة الحصري** مطلوب حتى للقراءة، حين تكون رؤية البيانات القديمة ضارة بذاتها. و**قفل القراءة والكتابة** يسمح بقرّاء متزامنين كثيرين أو كاتب واحد، كما في [قفل القراءة والكتابة](../قفل-القراءة-والكتابة/). وتختار أغلب التطبيقات قفل الكتابة الحصري: إنه الأبسط والأقل تقييدًا الذي ما زال يمنع العمل الضائع.

ويؤكد فاولر أيضًا البروتوكول: اكتسب القفل قبل تحميل البيانات (وإلا قد تحمّل نسخة توشك على التغير)، وقرّر ما تقفله (عادةً معرّفًا، أو مجموعة عبر [القفل الخشن](../القفل-الخشن/))، وقرّر متى تُحرر الأقفال. ولأن الجلسات تختفي، تحتاج الأقفال مهلة، ما يحوّل عمليًا كل قفل إلى [عقد الإيجار](../عقد-الإيجار/).

المشاركون:

- **العنصر القابل للقفل**: الشيء المحمي، معرّفًا بالنوع والمعرّف.
- **مدير الأقفال**: يكتسب الأقفال، ويفحصها، ويجددها، ويحررها؛ والشيفرة الوحيدة التي تلمس جدول الأقفال.
- **جدول الأقفال**: تخزين مشترك للمالك، والعنصر، وانتهاء الصلاحية.
- **معاملة العمل**: تكتسب الأقفال قبل تحميل البيانات وتحررها حين تنتهي.
- **هوية المالك**: معرّف جلسة أو مستخدم يربط الأقفال بمعاملة العمل التي تحملها.

## البنية

```mermaid
sequenceDiagram
    participant P as Priya
    participant M as Marco
    participant App as Claims service
    participant LM as Lock manager
    participant DB as Database
    P->>App: open claim 81723 for editing
    App->>LM: acquire(claim:81723, session P)
    LM->>DB: INSERT lock row (expires 14:35)
    LM-->>App: granted
    App-->>P: claim loaded for editing
    M->>App: open claim 81723 for editing
    App->>LM: acquire(claim:81723, session M)
    LM->>DB: INSERT conflicts, holder is P
    LM-->>App: denied (held by Priya)
    App-->>M: read-only view, "Priya is editing"
    P->>App: approve payout
    App->>DB: save claim (checks Priya still holds lock)
    App->>LM: release(claim:81723, session P)
```

يعرف Marco لحظة فتحه المطالبة، لا بعد ساعة. ويتحقق حفظ Priya من أن قفلها ما زال صالحًا (ربما انتهى بينما كانت في الغداء) قبل الكتابة.

## مثال

مدير أقفال مدعوم بـPostgreSQL، يستخدم مفتاحًا أساسيًا على العنصر القابل للقفل حتى يكون اكتساب القفل عبارة ذرية واحدة. وتنتهي صلاحية الأقفال، وتجدد الجلسة النشطة قفلها بنبضة.

```sql
CREATE TABLE edit_locks (
  item_type   text        NOT NULL,
  item_id     text        NOT NULL,
  owner_id    text        NOT NULL,
  owner_name  text        NOT NULL,
  acquired_at timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  PRIMARY KEY (item_type, item_id)
);
```

```typescript
// lock-manager.ts
export interface Db {
  query<R = unknown>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}

export interface LockHolder {
  ownerId: string;
  ownerName: string;
  acquiredAt: Date;
  expiresAt: Date;
}

export class LockUnavailable extends Error {
  constructor(readonly itemType: string, readonly itemId: string, readonly holder: LockHolder) {
    super(`${itemType} ${itemId} is being edited by ${holder.ownerName} since ${holder.acquiredAt.toISOString()}`);
  }
}

export class LockLost extends Error {}

export class PessimisticLockManager {
  constructor(private readonly db: Db, private readonly ttlMs = 30 * 60_000) {}

  /** Acquires or renews an exclusive write lock. Idempotent for the same owner. */
  async acquire(itemType: string, itemId: string, ownerId: string, ownerName: string): Promise<void> {
    const expires = new Date(Date.now() + this.ttlMs);
    // Take the lock if it is free, expired, or already ours; otherwise leave it alone.
    const res = await this.db.query(
      `INSERT INTO edit_locks (item_type, item_id, owner_id, owner_name, expires_at)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (item_type, item_id) DO UPDATE
          SET owner_id = EXCLUDED.owner_id, owner_name = EXCLUDED.owner_name,
              acquired_at = CASE WHEN edit_locks.owner_id = EXCLUDED.owner_id
                                 THEN edit_locks.acquired_at ELSE now() END,
              expires_at = EXCLUDED.expires_at
        WHERE edit_locks.owner_id = EXCLUDED.owner_id OR edit_locks.expires_at < now()`,
      [itemType, itemId, ownerId, ownerName, expires],
    );
    if (res.rowCount === 1) return;

    const holder = await this.holder(itemType, itemId);
    if (!holder) return this.acquire(itemType, itemId, ownerId, ownerName); // released in between; try again
    throw new LockUnavailable(itemType, itemId, holder);
  }

  /** Throws unless `ownerId` holds a live lock. Call inside the commit transaction. */
  async assertHeld(itemType: string, itemId: string, ownerId: string): Promise<void> {
    const res = await this.db.query(
      `SELECT 1 FROM edit_locks
        WHERE item_type = $1 AND item_id = $2 AND owner_id = $3 AND expires_at > now()
        FOR UPDATE`,
      [itemType, itemId, ownerId],
    );
    if (res.rowCount !== 1) throw new LockLost(`lock on ${itemType} ${itemId} expired or was taken over`);
  }

  async release(itemType: string, itemId: string, ownerId: string): Promise<void> {
    await this.db.query("DELETE FROM edit_locks WHERE item_type = $1 AND item_id = $2 AND owner_id = $3", [
      itemType,
      itemId,
      ownerId,
    ]);
  }

  async releaseAll(ownerId: string): Promise<void> {
    await this.db.query("DELETE FROM edit_locks WHERE owner_id = $1", [ownerId]);
  }

  async holder(itemType: string, itemId: string): Promise<LockHolder | undefined> {
    const { rows } = await this.db.query<LockHolder>(
      `SELECT owner_id AS "ownerId", owner_name AS "ownerName", acquired_at AS "acquiredAt", expires_at AS "expiresAt"
         FROM edit_locks WHERE item_type = $1 AND item_id = $2 AND expires_at > now()`,
      [itemType, itemId],
    );
    return rows[0];
  }
}
```

تتبع خدمة المطالبات البروتوكول: اقفل أولًا، ثم حمّل؛ وافحص القفل مجددًا داخل معاملة التثبيت؛ وحرر بعدها.

```typescript
// claim-editing-service.ts
import { LockUnavailable, PessimisticLockManager, Db } from "./lock-manager.js";

export interface Claim { id: string; status: "open" | "approved"; estimateCents: number; notes: string }
export interface User { id: string; name: string; sessionId: string }

export class ClaimEditingService {
  constructor(private readonly db: Db, private readonly locks: PessimisticLockManager) {}

  async openForEdit(claimId: string, user: User): Promise<{ claim: Claim; editable: boolean; lockedBy?: string }> {
    let editable = true;
    let lockedBy: string | undefined;
    try {
      await this.locks.acquire("claim", claimId, user.sessionId, user.name);
    } catch (err) {
      if (!(err instanceof LockUnavailable)) throw err;
      editable = false;
      lockedBy = err.holder.ownerName;
    }
    // Load after acquiring, so we never edit a copy that someone else is about to change.
    const { rows } = await this.db.query<Claim>(
      `SELECT id, status, estimate_cents AS "estimateCents", notes FROM claims WHERE id = $1`,
      [claimId],
    );
    if (!rows[0]) throw new Error(`claim ${claimId} not found`);
    return { claim: rows[0], editable, lockedBy };
  }

  /** Called every few minutes by the editing page while it stays open. */
  async heartbeat(claimId: string, user: User): Promise<void> {
    await this.locks.acquire("claim", claimId, user.sessionId, user.name);
  }

  async approve(claimId: string, estimateCents: number, notes: string, user: User): Promise<void> {
    await this.db.query("BEGIN");
    try {
      await this.locks.assertHeld("claim", claimId, user.sessionId);
      await this.db.query(
        "UPDATE claims SET status = 'approved', estimate_cents = $1, notes = $2, approved_by = $3 WHERE id = $4",
        [estimateCents, notes, user.id, claimId],
      );
      await this.db.query("COMMIT");
    } catch (err) {
      await this.db.query("ROLLBACK");
      throw err;
    }
    await this.locks.release("claim", claimId, user.sessionId);
  }

  async cancel(claimId: string, user: User): Promise<void> {
    await this.locks.release("claim", claimId, user.sessionId);
  }
}
```

اربط `releaseAll(sessionId)` بتسجيل الخروج وانتهاء الجلسة حتى يحرر المستخدم الذي يبتعد كل ما حمله. وتغطي المهلة الحالات التي لا يعمل فيها حتى ذلك.

## متى تستخدمه

- حين تكون التعارضات بين الجلسات المتزامنة متكررة، أو سيرمي تثبيت مخفق عملًا كبيرًا.
- حين تكون معاملات العمل طويلة ومدفوعة بالبشر: معالجة القضايا، وتحرير المستندات، وتسوية المطالبات، وتخطيط الجداول.
- حين يستفيد المستخدمون من معرفة من يعمل على ماذا، وتكون رسالة «قيد التعديل بواسطة» معلومة مفيدة بذاتها.
- حين يكون للسجلات مالك واحد طبيعي في أي لحظة، كما في تدفقات طوابير العمل أو السحب.
- حين جربت القفل المتفائل مسبقًا والتعارضات تؤذي الناس.

## متى لا تستخدمه

- حين تكون التعارضات نادرة. فـ[القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/) أبسط، ولا يستطيع ترك أقفال قديمة، ولا يحجب أحدًا أبدًا.
- حين يتسع التغيير كله في معاملة قاعدة بيانات قصيرة واحدة. فاستخدم أقفال صفوف قاعدة البيانات (`SELECT ... FOR UPDATE`) أو العزل بدلًا من ذلك.
- حين تكون البيانات ساخنة ومشتركة على نطاق واسع، مثل مستوى مخزون منتج يُعدَّل من أماكن كثيرة. فسيسلسل القفل المتشائم الجميع خلف محرر واحد.
- حين يكون العملاء مجهولين، أو مدفوعين آليًا، أو غير موثوقين، فلا تستطيع الاعتماد عليهم لتحرير الأقفال أو تحمّل الحجب.
- حين تحتاج استبعادًا متبادلًا بين العمليات أو العقد في البنية التحتية، لا بين معاملات عمل المستخدمين. فتلك مشكلة [القفل الموزع](../القفل-الموزع/)، بأنماط إخفاق مختلفة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يُبلَّغ عن التعارضات قبل أداء أي عمل. | يقلل التزامن: محرر واحد يحجب كل الآخرين. |
| لا عمل ضائع ولا شاشات دمج. | تحمل الجلسات المهجورة الأقفال حتى تنتهي مهلتها. |
| معلومات «من يعدّل» واضحة ومقروءة للبشر. | يحتاج جدول أقفال، ومهلًا، ونبضات، وتجاوزًا إداريًا. |
| يعمل جيدًا للتعديلات الطويلة المعقدة. | يجب فحص الأقفال عند التثبيت، وإلا يُدخل قفل منتهي المهلة كاتبين. |
| متوقع للمستخدمين في تدفقات العمل القائمة على المالك. | التوقف التام ممكن إن قفلت الجلسات عدة عناصر بترتيبات مختلفة. |

التوتر المحوري الأمان مقابل الحيوية. يضمن القفل المتشائم ألا يهدر أحد جهدًا على تعديل متعارض، ويفعل ذلك بجعل الناس ينتظرون، أحيانًا زميلًا ذهب إلى البيت والمطالبة ما زالت مفتوحة. وكل تفصيل تنفيذي (المهل، والنبضات، وأزرار «اكسر القفل» للمشرفين) تفاوض على كم يُسمح للأمان أن يحجب التقدم. استخدمه حيث العمل الضائع الكلفة الأكبر، وأبقِ الأقفال ضيقة وقصيرة الأمد بقدر ما يسمح تدفق العمل.

## ملاحظات التنفيذ

- **اقفل قبل أن تحمّل.** إن حمّلت ثم قفلت، قد تعدّل بيانات تغيرت بين الخطوتين. ويشدد فاولر على هذه النقطة.
- **اضبط دائمًا مهلة.** القفل بلا انتهاء صلاحية تذكرة لمكالمة دعم. واقرنه بنبضة من صفحة التعديل وعامل القفل [عقد الإيجار](../عقد-الإيجار/).
- **تحقق عند التثبيت.** لأن الأقفال قد تنتهي، يجب أن تفحص معاملة التثبيت أن الجلسة ما زالت تحمل القفل، كما يفعل `assertHeld`. وإضافة فحص إصدار [القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/) أيضًا خط دفاع ثانٍ رخيص.
- **أخفق سريعًا بدلًا من الانتظار.** ينبغي رفض طلبات الأقفال دون اتصال فورًا، لا وضعها في طابور. فمستخدم ينتظر قفلًا لساعة أسوأ من رسالة واضحة.
- **اقفل بترتيب ثابت.** إن احتاجت معاملة عمل عدة أقفال، اكتسبها بترتيب قانوني (بالنوع، ثم المعرّف) لتجنب [التوقف التام](https://en.wikipedia.org/wiki/Deadlock_(computer_science))، أو اقفل المجموعة كاملة بـ[القفل الخشن](../القفل-الخشن/).
- **خزّن الأقفال حيث تعيش البيانات.** يتيح جدول أقفال في قاعدة البيانات نفسها اكتساب القفل وفحصه في المعاملة نفسها لتغيير البيانات. ويُدخل مخزن خارجي (Redis، وZooKeeper) مشكلات التوقيت التي يوجد [رمز التسييج](../رمز-التسييج/) لحلها.
- **وفّر تجاوزًا.** يحتاج المشرفون طريقة لكسر قفل، مع سجل تدقيق.
- **اجعله تلقائيًا.** ينسى المطورون اكتساب الأقفال؛ ويزيل [القفل الضمني](../القفل-الضمني/) في إطار العمل أو طبقة خدمة التطبيق الفرصة.

## استخدامات معروفة

- تحذّرك أنظمة إدارة المحتوى مثل WordPress حين يكون مستخدم آخر يعدّل منشورًا مسبقًا وتعرض خيار الاستيلاء، مدعومة بقفل منشور ينتهي ما لم يواصل المحرر إرسال النبضات.
- تطبّق أنظمة التحكم في الإصدارات ذات السحب الحصري، مثل نوع الملف الحصري في Perforce و`svn lock` في Subversion، النمط على الملفات.
- يمنع سحب المستندات في Microsoft SharePoint الآخرين من تعديل مستند حتى يُعاد إيداعه.
- تقفل أنظمة كثيرة لإدارة القضايا والمطالبات القضية لمعالجها الذي فتحها للتعديل.

## أنماط ذات صلة

- [القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/): يكشف التعارضات عند التثبيت بدلًا من منعها؛ الخيار الأول المعتاد.
- [القفل الخشن](../القفل-الخشن/): يقفل مجموعة من الكائنات المترابطة بقفل واحد، متجنبًا أقفالًا كثيرة ومشكلات ترتيب الأقفال.
- [القفل الضمني](../القفل-الضمني/): يجعل إطار العمل يكتسب الأقفال دون اتصال ويحررها فلا تستطيع شيفرة التطبيق النسيان.
- [عقد الإيجار](../عقد-الإيجار/): المنحة المحدودة زمنيًا التي تمنع الأقفال المهجورة من العيش إلى الأبد.
- [القفل الموزع](../القفل-الموزع/): استبعاد متبادل بين العمليات، قريب أدنى مستوى بضمانات مختلفة.
- [قفل القراءة والكتابة](../قفل-القراءة-والكتابة/): النظير في الذاكرة لقفل القراءة والكتابة دون اتصال في PoEAA.
- [حالة الجلسة لدى الخادم](../حالة-الجلسة-لدى-الخادم/): حيث تعيش عادةً هوية الجلسة التي تملك الأقفال.
- [رمز التسييج](../رمز-التسييج/): يحرس الكتابات حين تعيش الأقفال خارج قاعدة البيانات التي تخزّن البيانات.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. الفصل 5، «Concurrency»، والفصل 16، «Offline Concurrency Patterns»، حيث يصف David Rice القفل المتشائم دون اتصال. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Pessimistic Offline Lock»، Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/pessimisticOfflineLock.html>
- Jim Gray وAndreas Reuter، *Transaction Processing: Concepts and Techniques*، Morgan Kaufmann، 1993. المعالجة القياسية للقفل، وأنماط الأقفال، والتوقف التام.
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017. يغطي الفصل 8 عقود الإيجار، وانتهاء الأقفال، والتسييج.
- Martin Kleppmann، «How to do distributed locking»، 2016. <https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html>
- توثيق PostgreSQL، «Explicit Locking»، بما في ذلك أقفال مستوى الصف والأقفال الاستشارية. <https://www.postgresql.org/docs/current/explicit-locking.html>
- Ruby on Rails API، «ActiveRecord::Locking::Pessimistic»، لشكل معاملة قاعدة البيانات من القفل المتشائم. <https://api.rubyonrails.org/classes/ActiveRecord/Locking/Pessimistic.html>
- ويكيبيديا، «Record locking». <https://en.wikipedia.org/wiki/Record_locking>
- ويكيبيديا، «Lock (computer science)». <https://en.wikipedia.org/wiki/Lock_(computer_science)>
