---
title: القفل الضمني
slug: القفل-الضمني
category: enterprise-application
kind: pattern
summary: دع إطار العمل أو صنفًا أعلى للطبقة يكتسب الأقفال دون اتصال ويفحصها ويحررها تلقائيًا، حتى لا يستطيع مطورو التطبيق نسيان القفل.
aliases:
  - القفل الضمني
  - القفل التلقائي
  - القفل المُدار بإطار العمل
  - Implicit Lock
  - Automatic Locking
  - Framework-Managed Locking
tags:
  - concurrency
  - transactions
  - persistence
  - locking
  - frameworks
related:
  - القفل-المتفائل-دون-اتصال
  - القفل-المتشائم-دون-اتصال
  - القفل-الخشن
  - النوع-الأعلى-للطبقة
  - مُخطِّط-البيانات
  - وحدة-العمل
  - المزخرف
  - القفل-المحدود-النطاق
---
# القفل الضمني

## ملخص

ينقل القفل الضمني عمل القفل من شيفرة التطبيق إلى إطار العمل: المخطِّطات، أو وحدة العمل، أو غلاف المعاملة. يكتب المطورون شيفرة «حمّل هذا، وغيّر ذاك، واحفظ» العادية، وتضيف البنية التحتية فحوص الإصدار لـ[القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/) أو تكتسب أقفال [القفل المتشائم دون اتصال](../القفل-المتشائم-دون-اتصال/) وتحررها. ومخطط القفل جيد فقط بقدر أضعف مسار شيفرة فيه، ويتأكد القفل الضمني من ألا يوجد مسار شيفرة يتخطاه.

## أسماء أخرى

القفل التلقائي، والقفل المُدار بإطار العمل. وتطبّق أغلب مخطِّطات الكائنات العلائقية نصفه المتفائل حين تعلن سمة إصدار.

## الغرض

جعل التحكم في التزامن دون اتصال موثوقًا بأن يطبّق إطار العمل أو صنف أعلى مشترك الأقفال على كل عملية ذات صلة، بدلًا من الوثوق بأن يتذكر كل مطور ذلك في كل مسار شيفرة.

## المشكلة

تبنّى فريق تنفيذ الطلبات [القفل المتشائم دون اتصال](../القفل-المتشائم-دون-اتصال/) لخطط الشحن، التي يعدّلها مخططو المستودع لفترات طويلة. ومدير الأقفال يعمل. والمتاعب في الشيفرة التي تستخدمه. تكتسب شاشة «عدّل الخطة» القفل. ونقطة النهاية «أعد إسناد الناقل»، المكتوبة بعد ستة أشهر بمطور آخر، تحمّل الخطة مباشرة عبر المخطِّط وتحفظها، دون أن تلمس مدير الأقفال أبدًا. ومهمة دفعية تدمج الشحنات تفعل الشيء نفسه. ومسار التحرير هش أيضًا: استثناء بين الاكتساب والتحرير يترك القفل معلقًا حتى تنتهي مهلته، ويتصل المخططون بالدعم ليسألوا لماذا ظلت خطة «مقفلة بواسطة Dana» طوال فترة بعد الظهر.

وللجانب المتفائل الضعف نفسه. عبارة `UPDATE` واحدة مكتوبة يدويًا دون عبارة `AND version = $n`، أُضيفت على عجل لإصلاح خطأ، تعيد فتح ثغرة التحديث الضائع التي أغلقتها بقية قاعدة الشيفرة بعناية.

حجة هذا النمط في PoEAA بسيطة: مخطط القفل الذي يعتمد على تذكر المطورين القفل مخطط بثغرات، وتلك الثغرات تنتج أخطاء فساد البيانات النادرة وصعبة الاستنساخ التي لا يستطيع أحد تتبعها. المشكلة ليست في تصميم القفل؛ بل في أن تطبيق القفل اختياري.

## السياق والقوى المؤثرة

- **يجب أن يكون القفل شاملًا ليعمل.** مسار واحد غير محمي يكفي لفقدان التحديثات أو إدخال كاتبين.
- **المطورون ينسون.** خاصة في نقاط النهاية الجديدة، والمهام الدفعية، وإصلاحات الأخطاء المكتوبة تحت الضغط.
- **شيفرة القفل قالبية.** الاكتساب، والفحص، والتحرير، ومعالجة الإخفاق تبدو نفسها في كل مكان، وهذا بالضبط ما وُجدت أطر العمل لأجله.
- **تبقى بعض القرارات مع التطبيق.** ما يُقفل، وأي نوع قفل، وكيف يُعرض التعارض خيارات عمل.
- **قد يفاجئ السلوك المخفي.** الأقفال التي تظهر دون أن تكون مرئية في الشيفرة قد تربك المطورين الذين لم يتوقعوها.
- **يجب ضمان التحرير.** يجب تحرير الأقفال عند التثبيت، والتراجع، وكل استثناء بينهما.

## الحل

ضع منطق القفل حيث تمر مسبقًا كل عملية ذات صلة، واجعله لا مفر منه هناك.

للقفل **المتفائل**، ذلك المكان طبقة المخطِّطات. يضيف [النوع الأعلى للطبقة](../النوع-الأعلى-للطبقة/) للمخطِّطات (أو البيانات الوصفية لمخطِّط الكائنات العلائقي) الإصدار إلى كل `UPDATE` و`DELETE`، ويزيده، ويرفع استثناء تزامن حين لا يطابق أي صف. وتستطيع [وحدة العمل](../وحدة-العمل/) فوق ذلك فحص إصدارات الكائنات التي قُرئت ولم تتغير. ولا تكتب شيفرة التطبيق فحص إصدار أبدًا.

للقفل **المتشائم**، غلّف المخطِّطات حتى يكتسب تحميل كائن للتعديل القفل أولًا. ومثال فاولر `LockingMapper` يزخرف مخطِّطًا عاديًا ويكتسب قفل قراءة حصريًا في طريقة `find` قبل التفويض. واقرنه بغلاف معاملة عمل يحرر كل قفل تحمله الجلسة حين تنتهي معاملة العمل، أيًا كانت النتيجة. فلا تتطلب الحالة الشائعة حينها أي شيفرة قفل إطلاقًا.

ما يبقى صريحًا التصميم: أي الكائنات قابلة للقفل، وهل يستخدم نوع دلالات القفل المتفائل، أو المتشائم، أو [القفل الخشن](../القفل-الخشن/)، وكيف تصل التعارضات إلى المستخدم. يؤتمت القفل الضمني الآليات، لا السياسة. لكن الضمني لا يعني غير المرئي: ما زال المطورون يحتاجون معرفة أن `find` قد يرمي «مقفل بواسطة شخص آخر» ويجب معالجته.

المشاركون:

- **المخطِّط القافل**: [المزخرف](../المزخرف/) أو صنف أعلى حول الوصول إلى البيانات يكتسب الأقفال أو يفحصها في كل عملية.
- **مدير الأقفال**: مخزن الأقفال دون اتصال الذي يستخدمه القفل المتشائم.
- **غلاف معاملة العمل**: يبدأ معاملة العمل، وعند اكتمالها يحرر كل الأقفال التي تملكها الجلسة.
- **الصنف الأعلى المدرك للإصدار**: يضيف فحوص الإصدار إلى التحديثات والحذوفات للقفل المتفائل.
- **شيفرة التطبيق**: تحمّل الكائنات وتحفظها عاديًا، وتعالج استثناءات القفل.

## البنية

```mermaid
classDiagram
    class Mapper~T~ {
        <<interface>>
        +find(id) Promise~T~
        +update(entity) Promise~void~
    }
    class ShipmentPlanMapper {
        +find(id)
        +update(entity)
    }
    class LockingMapper~T~ {
        -inner Mapper~T~
        -locks LockManager
        -session Session
        +find(id)
        +update(entity)
    }
    class LockManager {
        +acquire(type, id, owner)
        +assertHeld(type, id, owner)
        +releaseAll(owner)
    }
    class BusinessTransaction {
        +run(work)
    }
    Mapper <|.. ShipmentPlanMapper
    Mapper <|.. LockingMapper
    LockingMapper o-- Mapper : decorates
    LockingMapper --> LockManager
    BusinessTransaction --> LockManager : releaseAll on finish
```

يطلب التطبيق من سجل «مخطِّط خطة الشحن» ويتلقى `LockingMapper` ملفوفًا حول الحقيقي. كل `find` يكتسب القفل قبل التحميل؛ وكل `update` يتحقق من أنه ما زال محمولًا. ويضمن `BusinessTransaction.run` التحرير.

## مثال

خدمة تخطيط شحن بأقفال متشائمة دون اتصال مطبقة ضمنيًا بمزخرف مخطِّط، إضافة إلى فحص إصدار متفائل مطبق ضمنيًا بصنف أعلى للمخطِّطات.

```typescript
// locking.ts
export interface Session { id: string; userName: string }

export interface LockManager {
  acquire(itemType: string, itemId: string, ownerId: string, ownerName: string): Promise<void>;
  assertHeld(itemType: string, itemId: string, ownerId: string): Promise<void>;
  releaseAll(ownerId: string): Promise<void>;
}

export interface Mapper<T extends { id: string }> {
  readonly entityType: string;
  find(id: string): Promise<T>;
  update(entity: T): Promise<void>;
}

/** Decorates any mapper so that loading acquires the lock and saving verifies it. */
export class LockingMapper<T extends { id: string }> implements Mapper<T> {
  constructor(
    private readonly inner: Mapper<T>,
    private readonly locks: LockManager,
    private readonly session: Session,
  ) {}

  get entityType(): string {
    return this.inner.entityType;
  }

  async find(id: string): Promise<T> {
    await this.locks.acquire(this.entityType, id, this.session.id, this.session.userName); // lock before load
    return this.inner.find(id);
  }

  async update(entity: T): Promise<void> {
    await this.locks.assertHeld(this.entityType, entity.id, this.session.id);
    await this.inner.update(entity);
  }
}

/** Runs one business transaction; locks are always released at the end. */
export class BusinessTransaction {
  constructor(private readonly locks: LockManager, private readonly session: Session) {}

  async run<R>(work: () => Promise<R>): Promise<R> {
    try {
      return await work();
    } finally {
      await this.locks.releaseAll(this.session.id);
    }
  }
}
```

يعيش الجانب المتفائل في صنف أعلى للمخطِّطات. تصف الأصناف الفرعية الأعمدة؛ ويكتب الصنف الأعلى فحص الإصدار فلا يستطيع أي صنف فرعي نسيانه.

```typescript
// versioned-mapper.ts
import { Mapper } from "./locking.js";

export interface Db {
  query<R = unknown>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}
export class ConcurrencyConflict extends Error {}

export abstract class VersionedMapper<T extends { id: string; version: number }> implements Mapper<T> {
  abstract readonly entityType: string;
  protected abstract readonly table: string;
  protected abstract columns(entity: T): Record<string, unknown>;
  protected abstract fromRow(row: Record<string, unknown>): T;

  constructor(protected readonly db: Db) {}

  async find(id: string): Promise<T> {
    const { rows } = await this.db.query<Record<string, unknown>>(`SELECT * FROM ${this.table} WHERE id = $1`, [id]);
    if (!rows[0]) throw new Error(`${this.entityType} ${id} not found`);
    return this.fromRow(rows[0]);
  }

  async update(entity: T): Promise<void> {
    const cols = Object.entries(this.columns(entity));
    const assignments = cols.map(([name], i) => `${name} = $${i + 1}`).join(", ");
    const n = cols.length;
    const res = await this.db.query(
      `UPDATE ${this.table} SET ${assignments}, version = version + 1 WHERE id = $${n + 1} AND version = $${n + 2}`,
      [...cols.map(([, v]) => v), entity.id, entity.version],
    );
    if (res.rowCount !== 1) throw new ConcurrencyConflict(`${this.entityType} ${entity.id} was changed by someone else`);
    entity.version += 1;
  }
}

// shipment-plan-mapper.ts
import { VersionedMapper } from "./versioned-mapper.js";

export interface ShipmentPlan { id: string; version: number; carrier: string; departureDate: string; palletCount: number }

export class ShipmentPlanMapper extends VersionedMapper<ShipmentPlan> {
  readonly entityType = "shipment_plan";
  protected readonly table = "shipment_plans";

  protected columns(p: ShipmentPlan) {
    return { carrier: p.carrier, departure_date: p.departureDate, pallet_count: p.palletCount };
  }

  protected fromRow(r: Record<string, unknown>): ShipmentPlan {
    return {
      id: String(r.id),
      version: Number(r.version),
      carrier: String(r.carrier),
      departureDate: String(r.departure_date),
      palletCount: Number(r.pallet_count),
    };
  }
}
```

يحدث التوصيل مرة واحدة لكل طلب، ولا تحتوي شيفرة التطبيق أي استدعاءات قفل إطلاقًا:

```typescript
// request-scope.ts
import { BusinessTransaction, LockingMapper, LockManager, Mapper, Session } from "./locking.js";
import { Db } from "./versioned-mapper.js";
import { ShipmentPlan, ShipmentPlanMapper } from "./shipment-plan-mapper.js";

export function createRequestScope(db: Db, locks: LockManager, session: Session) {
  const plans: Mapper<ShipmentPlan> = new LockingMapper(new ShipmentPlanMapper(db), locks, session);
  return { plans, tx: new BusinessTransaction(locks, session) };
}

// reassign-carrier.ts: the endpoint that used to skip locking
export async function reassignCarrier(
  scope: ReturnType<typeof createRequestScope>,
  planId: string,
  carrier: string,
): Promise<ShipmentPlan> {
  return scope.tx.run(async () => {
    const plan = await scope.plans.find(planId); // lock acquired here, implicitly
    plan.carrier = carrier;
    await scope.plans.update(plan); // lock verified and version checked, implicitly
    return plan;
  }); // all locks released here, even on error
}
```

تحصل نقطة النهاية الجديدة والمهمة الدفعية على الحماية نفسها التي لشاشة التعديل الأصلية، لأن الطريقة الوحيدة للوصول إلى `ShipmentPlan` عبر مخطِّط يقفل. فإن حمل مخطط آخر الخطة، يرمي `find` خطأ «مقفل بواسطة» من مدير الأقفال، وتحوّله طبقة HTTP إلى استجابة 409 باسم الحامل.

## متى تستخدمه

- حين تستخدم القفل دون اتصال في أي مكان، ويلمس أكثر من مطور أو مسار شيفرة البيانات المقفلة.
- حين يكون لتطبيقك طبقة وصول إلى البيانات واضحة (مخطِّطات، أو مستودعات، أو مخطِّط كائنات علائقي) يمر عبرها كل تحميل وحفظ.
- حين يجب تحرير الأقفال بموثوقية، بما في ذلك عند الاستثناءات والمهل.
- حين تبني إطار عمل أو منصة تكتب عليها فرق أخرى شيفرة العمل.
- حين وجد تدقيق أو حادثة مسبقًا مسار شيفرة تجاوز القفل.

## متى لا تستخدمه

- حين تتنوع قرارات القفل كثيرًا لكل حالة استخدام بحيث يحتاج غلاف عام علامة لكل استدعاء. فأبقِ الآلية مشتركة لكن استدعها صراحة.
- حين يجب ألا تقفل بعض القراءات (التقارير، ونتائج البحث، ولوحات المعلومات) ولا تستطيع طبقة الوصول إلى البيانات تمييزها عن التعديلات. فقفل كل قراءة للتعديل سيحجب المستخدمين بلا سبب؛ وفّر مخطِّطات أو مسارات استعلام للقراءة فقط أولًا.
- حين لا يوجد مسار وصول واحد إلى البيانات (SQL خام في أماكن كثيرة، وعدة خدمات تكتب الجداول نفسها). فأصلح ذلك أولًا، وإلا سيغطي القفل الضمني جزءًا من النظام فقط.
- في تطبيق صغير جدًا بمطور واحد وشاشة تعديل واحدة، حيث يكون استدعاء قفل صريح أوضح من البنية التحتية.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا يستطيع أي مسار شيفرة نسيان القفل. | يصبح القفل أقل وضوحًا، ما قد يفاجئ المطورين. |
| تُحرَّر الأقفال بموثوقية في كل نتيجة. | قد تقفل الأغلفة العامة أكثر من اللازم، كما في عروض القراءة فقط. |
| يزيل شيفرة القفل القالبية المتكررة. | يتطلب أن يمر كل وصول إلى البيانات عبر إطار العمل. |
| تُعرَّف السياسة مرة وتُطبَّق بتجانس. | تصحيح «لماذا هذا مقفل؟» يعني فهم إطار العمل. |
| نقاط النهاية والمهام الجديدة آمنة افتراضيًا. | لا يقرر ما يُقفل؛ فتصميم القفل السيئ يُؤتمت بالأمانة نفسها. |

التوتر المحوري الأمان افتراضيًا مقابل الوضوح. جعل القفل ضمنيًا يغلق الثغرات الناتجة عن النسيان البشري، وهي أشيع الثغرات عمليًا. والثمن أن القفل يحدث الآن في أماكن لا يستطيع قارئ شيفرة العمل رؤيتها، فالمطور الذي يستدعي `find` في حلقة لتقرير قد يُفاجأ بأنه يحمل مئتي قفل. وتُبقي التطبيقات الجيدة الآلية ضمنية والسياسة صريحة: تُعلَن الأنواع القابلة للقفل، وتنفصل مسارات القراءة فقط بوضوح، وتُوثَّق استثناءات القفل على واجهة الوصول إلى البيانات.

## ملاحظات التنفيذ

- **افصل التحميل للتعديل عن التحميل للعرض.** قدّم `findForEdit` (قافلًا) و`findForView` (غير قافل)، أو مخطِّطات متمايزة، حتى لا تأخذ التقارير أقفالًا.
- **حرّر دائمًا في `finally`.** غلاف معاملة العمل المكان الصحيح، تمامًا كما يربط [القفل المحدود النطاق](../القفل-المحدود-النطاق/) الأقفال داخل العملية بالخروج من النطاق. وحرّر أيضًا عند انتهاء الجلسة وتسجيل الخروج.
- **اقفل قبل التحميل، في كل مرة.** المزخرف الذي يفوّض أولًا ويقفل ثانيًا يعيد إدخال السباق الذي يوجد القفل المتشائم لمنعه.
- **طبّق أقفال المجموعات ضمنيًا أيضًا.** مع [القفل الخشن](../القفل-الخشن/)، ينبغي أن يحلّ المخطِّط القافل أي عضو إلى جذره ويقفل الجذر، فلا يحتاج المستدعون أبدًا معرفة حدود المجموعة.
- **المعترضات تعمل.** في أطر العمل ذات اعتراض الطرق، يستطيع [المعترض](../المعترض/) أو نصيحة [البرمجة جانبية التوجه](https://en.wikipedia.org/wiki/Aspect-oriented_programming) حول طرق المستودع تطبيق القفل. وأبقِ القاعدة بسيطة بما يكفي ليتنبأ الناس بها.
- **اختر الاستراتيجية لكل نوع.** سجل يربط أنواع الكيانات بقفل متفائل، أو متشائم، أو بلا قفل يُبقي السياسة في مكان واحد، قريبًا من فكرة [القفل الاستراتيجي](../القفل-الاستراتيجي/).
- **اختبر التجاوز.** اكتب اختبارًا يحاول تحديث كيان عبر مسار التطبيق العادي دون تحميله للتعديل، وأكّد أنه يخفق.

## استخدامات معروفة

- Jakarta Persistence (JPA) وHibernate: إعلان سمة `@Version` يجعل المزوّد يضيف فحوص الإصدار إلى كل تحديث وحذف دون شيفرة تطبيق.
- Entity Framework Core: تُفحص الخصائص المهيأة رموزَ تزامن تلقائيًا في `SaveChanges`.
- Ruby on Rails: إضافة عمود `lock_version` يفعّل القفل المتفائل لكل حفظ لذلك النموذج.
- يتيح Hibernate وJPA أيضًا لاستعلام أو `find` طلب نمط قفل متشائم، يحوّله المزوّد إلى `SELECT ... FOR UPDATE` (قفل معاملة نظام لا قفل دون اتصال).

## أنماط ذات صلة

- [القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/): آلية فحص الإصدار التي يؤتمتها القفل الضمني غالبًا.
- [القفل المتشائم دون اتصال](../القفل-المتشائم-دون-اتصال/): آلية مدير الأقفال التي يلفها القفل الضمني حول المخطِّطات.
- [القفل الخشن](../القفل-الخشن/): أقفال المجموعات أسهل إتقانًا حين تُطبَّق ضمنيًا.
- [النوع الأعلى للطبقة](../النوع-الأعلى-للطبقة/): صنف أساس مشترك تُكتب فيه فحوص الإصدار مرة واحدة.
- [مُخطِّط البيانات](../مُخطِّط-البيانات/): طبقة الوصول إلى البيانات التي يلفها مزخرف قافل.
- [وحدة العمل](../وحدة-العمل/): تشغّل فحوص الإصدار الضمنية عند التثبيت وتحدد حد معاملة العمل.
- [المزخرف](../المزخرف/): النمط البنيوي خلف المخطِّط القافل.
- [القفل المحدود النطاق](../القفل-المحدود-النطاق/): النظير داخل العملية الذي يضمن التحرير حين ينتهي النطاق.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. الفصل 16، «Offline Concurrency Patterns»، حيث يصف David Rice القفل الضمني. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Implicit Lock»، Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/implicitLock.html>
- Jakarta EE، مواصفة «Jakarta Persistence 3.1»، التي تغطي سمات الإصدار وأنماط الأقفال. <https://jakarta.ee/specifications/persistence/3.1/>
- Hibernate ORM User Guide، «Locking». <https://docs.jboss.org/hibernate/orm/6.4/userguide/html_single/Hibernate_User_Guide.html>
- Microsoft، «Handling Concurrency Conflicts»، توثيق Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/saving/concurrency>
- Ruby on Rails API، «ActiveRecord::Locking::Optimistic». <https://api.rubyonrails.org/classes/ActiveRecord/Locking/Optimistic.html>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. يعرّف المزخرف، بنية المخطِّط القافل.
- Douglas C. Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000. يصف القفل المحدد بالنطاق والقفل المُستَرتَج.
- ويكيبيديا، «Optimistic concurrency control». <https://en.wikipedia.org/wiki/Optimistic_concurrency_control>
