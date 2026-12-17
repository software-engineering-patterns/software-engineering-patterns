---
title: التوسيع والتقليص
slug: التوسيع-والتقليص
category: data
kind: pattern
summary: نفّذ تغيير مخطط أو واجهة كاسرًا في ثلاث خطوات متوافقة مع الإصدارات السابقة (أضف الشكل الجديد، ورحّل كل شيء إليه، ثم أزل الشكل القديم) حتى لا يكسر أي نشر إصدارًا قيد التشغيل.
aliases:
  - التوسيع والتقليص
  - التغيير المتوازي
  - التوسيع والترحيل والتقليص
  - Expand and Contract
  - Parallel Change
  - Expand/Migrate/Contract
tags:
  - schema-evolution
  - zero-downtime
  - continuous-delivery
  - refactoring
related:
  - ترحيلات-قاعدة-البيانات-ذات-الإصدارات
  - التفرع-بالتجريد
  - مفتاح-الميزة
  - النشر-الأزرق-والأخضر
  - النشر-المتدحرج
  - القارئ-المتسامح
  - التشغيل-المتوازي
  - تطبيق-شجرة-التين-الخانقة
---
# التوسيع والتقليص

## ملخص

يقسم التوسيع والتقليص تغييرًا كاسرًا إلى تسلسل من التغييرات [المتوافقة مع الإصدارات السابقة](https://en.wikipedia.org/wiki/Backward_compatibility). أولًا توسّع: أضف العمود، أو الحقل، أو الدالة الجديدة بجوار القديمة. ثم ترحّل: انقل الكتّاب، والبيانات، والقراء، واحدًا تلو الآخر. وأخيرًا تقلّص: احذف الشكل القديم بمجرد ألا يستخدمه شيء. وفي كل نقطة بينها، يستطيع الإصدار القديم والجديد من التطبيق كلاهما العمل مقابل قاعدة البيانات نفسها، وهذا ما يجعل عمليات النشر بلا توقف ممكنة.

## أسماء أخرى

التغيير المتوازي (Parallel Change)، الاسم الذي استخدمه Danilo Sato له على martinfowler.com. ويوضح التوسيع والترحيل والتقليص (Expand/Migrate/Contract) المرحلة الوسطى. وفي *Refactoring Databases*، يصف Scott Ambler وPramod Sadalage الفكرة نفسها بأنها «فترة انتقالية» يتعايش خلالها المخطط القديم والجديد.

## الغرض

تغيير واجهة مشتركة (مخطط قاعدة بيانات، أو واجهة برمجية، أو صيغة رسالة، أو توقيع دالة) دون تنسيق ترقية متزامنة لكل مستهلك، بإبقاء الصورتين القديمة والجديدة متاحتين جنبًا إلى جنب حتى ينتقل آخر مستهلك.

## المشكلة

تخزّن خدمة المدفوعات لديك المبالغ في عمود `payments.amount` من نوع `numeric(10,2)`، بالدولار. وتظل علل التقريب تظهر في التقارير، ويقرر الفريق تخزين سنتات صحيحة في عمود جديد، `amount_cents bigint`، وإسقاط القديم.

التغيير الساذج ترحيل واحد: أضف `amount_cents`، وانسخ البيانات، وأسقط `amount`، وانشر الكود الذي يستخدم `amount_cents`. وفي عالم بخادم واحد ونافذة صيانة، ينجح ذلك. وفي عالمك لا ينجح:

- تشغّل اثنتي عشرة نسخة خلف موازن حمل وتنشر بـ[النشر المتدحرج](../النشر-المتدحرج/). ولعدة دقائق، تخدم النسخ القديمة والجديدة الحركة معًا. إن عمل الترحيل أولًا، تنهار النسخ القديمة على عمود `amount` المفقود. وإن شُحن الكود أولًا، تنهار النسخ الجديدة على `amount_cents` المفقود.
- تقرأ مهمة التسوية التي يملكها فريق المالية `amount` مباشرة. وتُنشر بجدولها الخاص.
- إن كانت في الكود الجديد علة، تريد التراجع. وبعد `DROP COLUMN`، يعني التراجع استعادة نسخة احتياطية.
- للجدول 80 مليون صف. ونسخها في عبارة واحدة يقفله مدة كافية لتسبب انقطاعًا.

التغيير صغير. والمشكلة أن المخطط والكود لا يمكن نشرهما في اللحظة نفسها، وكل مستهلك للمخطط نشر منفصل.

## السياق والقوى المؤثرة

- **عمليات النشر ليست ذرية.** لكل من النشر المتدحرج، والكناري، والأزرق والأخضر نافذة يعمل فيها إصداران معًا.
- **البيانات المشتركة تعيش أطول من الكود.** قد يقابل أي إصدار من الكود أي إصدار من المخطط يبعد خطوة واحدة.
- **يجب أن يبقى التراجع رخيصًا.** الخطوة المدمرة تزيل مخرج طوارئك.
- **المستهلكون مستقلون.** تقرأ خدمات أخرى، وتقارير، ومهام دفعية الجدول نفسه وتتحرك بوتيرتها.
- **لا يمكن نقل البيانات الكبيرة دفعة واحدة.** يجب تقسيم عمليات الملء الرجعي إلى دفعات لتجنب الأقفال الطويلة وتأخر النسخ المتماثل.
- **للتعقيد المؤقت كلفة.** الكتابات المزدوجة وكود التوافق دَين يجب سداده، وإلا تصبح «الفترة الانتقالية» دائمة.

## الحل

قسّم التغيير إلى مراحل. كل مرحلة نشر منفصل، وكلٌّ منها متوافقة مع المرحلة التي قبلها والتي بعدها.

1. **التوسيع.** أضف الشكل الجديد دون إزالة أي شيء. أضف `amount_cents` عمودًا قابلًا للفراغ. ويتجاهله الكود القديم.
2. **الكتابة المزدوجة.** انشر كودًا يكتب `amount` و`amount_cents` كليهما في كل إدراج وتحديث، ولا يزال يقرأ `amount`.
3. **الملء الرجعي.** انسخ البيانات التاريخية إلى الشكل الجديد على دفعات صغيرة حتى يكون لكل صف `amount_cents`. ثم، إن كان مناسبًا، أضف قيد `NOT NULL`.
4. **تحويل القراءات.** انشر كودًا يقرأ `amount_cents`. واستمر في كتابة الاثنين، حتى يكون التراجع إلى الخطوة 2 آمنًا. وانقل المستهلكين الآخرين، مثل مهمة التسوية، في هذه المرحلة أيضًا.
5. **التوقف عن كتابة الشكل القديم.** انشر كودًا يكتب `amount_cents` فقط. واجعل `amount` قابلًا للفراغ أولًا إن لم يكن.
6. **التقليص.** بمجرد ألا يمس أي كود منشور ولا مستهلك خارجي `amount`، أسقطه.

المشاركون:

- **الشكل القديم والشكل الجديد**: الصورتان المتعايشتان للواجهة.
- **سكربتات الترحيل**: تُطبق عادةً عبر [ترحيلات قاعدة البيانات ذات الإصدارات](../ترحيلات-قاعدة-البيانات-ذات-الإصدارات/)، واحد لكل مرحلة مخطط.
- **طبقة التوافق**: كود التطبيق الذي يكتب الاثنين ويقرأ واحدًا، كثيرًا ما يُبدَّل بـ[مفتاح الميزة](../مفتاح-الميزة/).
- **مهمة الملء الرجعي**: تنقل البيانات التاريخية على دفعات.
- **المستهلكون**: كل شيء آخر يقرأ الواجهة أو يكتبها ويجب نقله قبل مرحلة التقليص.

الترحيلات ذات الإصدارات هي الآلية التي تطبق كل خطوة مخطط بالترتيب؛ والتوسيع والتقليص الخطة التي تقرر أي الخطوات تُطبق ومتى. وستستخدم الاثنين دائمًا تقريبًا.

## البنية

```mermaid
sequenceDiagram
    participant DB as Database
    participant App as Application
    participant Job as Backfill job
    Note over DB: Expand
    DB->>DB: ADD COLUMN amount_cents (nullable)
    Note over App: Dual write, read old
    App->>DB: write amount and amount_cents
    Job->>DB: fill amount_cents in batches
    Note over App: Read new, still dual write
    App->>DB: read amount_cents
    Note over App: Write new only
    App->>DB: write amount_cents
    Note over DB: Contract
    DB->>DB: DROP COLUMN amount
```

كل سهم في هذا المخطط نشر منفصل أو تشغيل مهمة. وبين أي اثنين منها، يعمل الإصدار السابق والإصدار اللاحق كلاهما مقابل المخطط الحالي، فلا يقابل نشر متدحرج أو تراجع أبدًا عمودًا لا يتوقعه.

## مثال

يتحكم في المستودع أدناه إعداد مرحلة يقدّمه الفريق نشرًا تلو الآخر. وفي نظام حقيقي تعيش المرحلة في الإعدادات أو خدمة مفاتيح ميزات حتى يمكن تغييرها، والتراجع عنها، بلا تغيير كود.

```typescript
import pg from "pg";

export type AmountMigrationPhase =
  | "dual-write-read-old"
  | "dual-write-read-new"
  | "write-new-read-new";

export interface Payment {
  id: string;
  orderId: string;
  amountCents: number;
  currency: string;
}

type PaymentRow = {
  id: string;
  order_id: string;
  amount: string | null;        // numeric arrives as a string from pg
  amount_cents: string | null;  // bigint arrives as a string from pg
  currency: string;
};

const dollarsToCents = (dollars: string): number => {
  const [whole, fraction = ""] = dollars.split(".");
  const sign = whole.startsWith("-") ? -1 : 1;
  return sign * (Math.abs(Number(whole)) * 100 + Number(fraction.padEnd(2, "0").slice(0, 2)));
};
const centsToDollars = (cents: number): string => (cents / 100).toFixed(2);

export class PaymentRepository {
  constructor(private readonly pool: pg.Pool, private readonly phase: () => AmountMigrationPhase) {}

  async insert(p: Payment): Promise<void> {
    if (this.phase() === "write-new-read-new") {
      await this.pool.query(
        "INSERT INTO payments (id, order_id, amount_cents, currency) VALUES ($1, $2, $3, $4)",
        [p.id, p.orderId, p.amountCents, p.currency],
      );
      return;
    }
    await this.pool.query(
      "INSERT INTO payments (id, order_id, amount, amount_cents, currency) VALUES ($1, $2, $3, $4, $5)",
      [p.id, p.orderId, centsToDollars(p.amountCents), p.amountCents, p.currency],
    );
  }

  async findById(id: string): Promise<Payment | undefined> {
    const { rows } = await this.pool.query<PaymentRow>("SELECT * FROM payments WHERE id = $1", [id]);
    const row = rows[0];
    if (!row) return undefined;
    return { id: row.id, orderId: row.order_id, amountCents: this.readAmount(row), currency: row.currency };
  }

  private readAmount(row: PaymentRow): number {
    if (this.phase() === "dual-write-read-old") {
      if (row.amount === null) throw new Error(`Payment ${row.id} has no legacy amount`);
      return dollarsToCents(row.amount);
    }
    if (row.amount_cents === null) throw new Error(`Payment ${row.id} not backfilled`);
    return Number(row.amount_cents);
  }
}

// Backfill in small batches using keyset pagination, so no long locks.
export async function backfillAmountCents(pool: pg.Pool, batchSize = 5_000): Promise<number> {
  let lastId = "";
  let total = 0;
  for (;;) {
    const { rows, rowCount } = await pool.query<{ id: string }>(
      `UPDATE payments p
          SET amount_cents = round(p.amount * 100)::bigint
         FROM (SELECT id FROM payments
                WHERE id > $1 AND amount_cents IS NULL AND amount IS NOT NULL
                ORDER BY id LIMIT $2) batch
        WHERE p.id = batch.id
        RETURNING p.id`,
      [lastId, batchSize],
    );
    if (!rowCount) return total;
    total += rowCount;
    lastId = rows.reduce((max, r) => (r.id > max ? r.id : max), lastId);
    await new Promise((resolve) => setTimeout(resolve, 50)); // let replicas keep up
  }
}
```

خطوات المخطط ملفات ترحيل عادية تُطبق بالترتيب، معروضة هنا بـSQL الذي تحتويه:

```typescript
export const amountCentsMigrations = [
  { version: 41, name: "expand_add_amount_cents",
    sql: "ALTER TABLE payments ADD COLUMN amount_cents bigint" },
  { version: 42, name: "enforce_amount_cents",
    sql: "ALTER TABLE payments ALTER COLUMN amount_cents SET NOT NULL" },
  { version: 43, name: "relax_legacy_amount",
    sql: "ALTER TABLE payments ALTER COLUMN amount DROP NOT NULL" },
  { version: 44, name: "contract_drop_amount",
    sql: "ALTER TABLE payments DROP COLUMN amount" },
] as const;

// Usage across deploys:
// Deploy A: migration 41, code with phase "dual-write-read-old".
// Job:      await backfillAmountCents(pool); then migration 42.
// Deploy B: phase "dual-write-read-new"; move the reconciliation job to amount_cents.
// Deploy C: migration 43, phase "write-new-read-new".
// Deploy D: after a full release cycle with no reads of amount, migration 44.
```

لاحظ ترتيب الترحيلين 42 و43 بالنسبة للمراحل. لا يكون `NOT NULL` على العمود الجديد آمنًا إلا بعد أن يملأه كل كاتب وينتهي الملء الرجعي. ويجب أن يحدث إسقاط `NOT NULL` على العمود القديم قبل أن يتوقف أي كود عن كتابته. وإتقان ذينك الترتيبين معظم الصنعة. وفي PostgreSQL، إضافة `NOT NULL` إلى جدول كبير تمسحه؛ وإضافة قيد `CHECK (amount_cents IS NOT NULL) NOT VALID` والتحقق منه منفصلًا تتجنب قفلًا حصريًا طويلًا.

## متى تستخدمه

- أي تغيير كاسر في مخطط يستطيع أكثر من إصدار كود قيد التشغيل مسّه: إعادات التسمية، وتغييرات الأنواع، وتقسيم الأعمدة أو الجداول أو دمجها، ونقل البيانات إلى جدول جديد.
- حين تنشر بالتدحرج، أو الكناري، أو [النشر الأزرق والأخضر](../النشر-الأزرق-والأخضر/) وتريد صفر توقف.
- حين تستهلك فرق أو خدمات أخرى الجدول، أو الواجهة البرمجية، أو الحدث نفسه، ولا تستطيع ترقيتها بالتزامن.
- حين يجب أن يبقى التراجع ممكنًا لإصدار واحد على الأقل بعد التغيير.
- داخل قاعدة كود، لتغيير توقيع دالة أو واجهة مستخدمة على نطاق واسع دون إيداع عملاق واحد.

## متى لا تستخدمه

- حين يكون التغيير إضافيًا خالصًا: عمود جديد قابل للفراغ أو حقل اختياري جديد متوافق أصلًا مع الإصدارات السابقة ولا يحتاج مرحلة تقليص.
- حين تملك المستهلك الوحيد وتستطيع تحمل نافذة صيانة قصيرة؛ فترحيل واحد أبسط وينتهي في اليوم نفسه.
- حين تكون البيانات قابلة للتخلص منها (جدول ذاكرة مؤقتة، أو مخطط تدريج) ويمكن إعادة بنائها.
- النماذج الأولية المبكرة جدًا، حيث يتغير المخطط يوميًا ولا توجد بيانات إنتاج بعد.
- حين تحتاج استبدال مكوّن كامل لا واجهة واحدة؛ فلجأ إلى [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/) أو [التفرع بالتجريد](../التفرع-بالتجريد/)، اللذين يطبقان الروح نفسها على نطاق أكبر.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا توقف ولا عمليات نشر متزامنة | يصبح تغيير واحد أربع إلى ست عمليات نشر موزعة على أيام أو أسابيع |
| يمكن التراجع عن كل خطوة | تضيف الكتابات المزدوجة وكود التوافق تعقيدًا مؤقتًا |
| يرحّل المستهلكون بوتيرتهم | من السهل نسيان مرحلة التقليص، تاركًا أعمدة ميتة للأبد |
| تعمل عمليات الملء الرجعي الكبيرة في الخلفية، على دفعات | قد تنجرف البيانات القديمة والجديدة إن تخطى أي كاتب الكتابة المزدوجة |
| يعمل للمخططات، والواجهات البرمجية، والأحداث، وتوقيعات الكود على السواء | يتطلب انضباطًا وتتبعًا عبر الفرق |

التوتر المحوري بين الأمان والسرعة. يحوّل التوسيع والتقليص خطوة خطرة واحدة إلى عدة خطوات آمنة، وهذا يكلّف وقتًا تقويميًا وانتباهًا. ونمط الإخفاق ليس نشرًا مكسورًا؛ بل الترحيل الذي يتعثر بعد مرحلة التوسيع ويترك الشكلين في مكانهما لسنوات. عامل خطوة التقليص جزءًا من العمل، وأعطها تذكرة ومالكًا حين تبدأ، وتحقق بسجلات الاستعلامات أو التدقيق على مستوى الأعمدة من أن لا شيء لا يزال يقرأ الشكل القديم قبل إسقاطه.

## ملاحظات التنفيذ

- **تستطيع مشغّلات قاعدة البيانات أداء الكتابة المزدوجة.** يبقي مشغّل ينسخ `amount` إلى `amount_cents` مسارات الكود القديمة متسقة بلا تغيير كود. وهو يخفي سلوكًا في قاعدة البيانات، فوثّقه وأزله في مرحلة التقليص.
- **تحقق قبل تحويل القراءات.** شغّل استعلام مقارنة (الصفوف التي يختلف فيها العمودان) ونبّه عند أي نتيجة. وللتحويلات الخطرة، اقرأ الاثنين وقارن في الإنتاج، بأسلوب [التشغيل المتوازي](../التشغيل-المتوازي/).
- **إعادات التسمية الحالة الكلاسيكية.** إعادة تسمية عمود أو جدول دائمًا تغيير توسيع وتقليص. وتضيف بعض الفرق عرضًا بالاسم القديم جزءًا من مرحلة التوسيع.
- **تعمل الواجهات البرمجية بالطريقة نفسها.** أضف الحقل الجديد، ودع العملاء ينتقلون إليه بينما تُرجع الخوادم الاثنين، ثم أزل الحقل القديم. ويجعل [القارئ المتسامح](../القارئ-المتسامح/) مرحلة التوسيع غير مرئية للعملاء.
- **أبقِ كل ترحيل صغيرًا ومتصلًا.** استخدم خيارات قاعدة بياناتك لإنشاء الفهارس والتحقق من القيود دون إيقاف؛ فعبارة `ALTER` حاجبة واحدة تلغي الفائدة.
- **تتبّع المراحل في مكان واحد.** تبقي قائمة تحقق قصيرة في طلب السحب أو التذكرة (التوسيع، والكتابة المزدوجة، والملء الرجعي، وتحويل القراءات، والتوقف عن الكتابات القديمة، والتقليص) التسلسل مرئيًا عبر الأسابيع.

## استخدامات معروفة

- يصف مقال «ParallelChange» لـDanilo Sato على martinfowler.com النمط للكود والواجهات.
- يفهرس *Refactoring Databases* عشرات إعادات هيكلة قواعد البيانات (Rename Column، وSplit Table، وReplace Type Code) بفترة انتقالية صريحة يتعايش فيها المخطط القديم والجديد.
- تؤتمت أدوات ترحيل المخططات دون إيقاف مثل gh-ost من GitHub وpt-online-schema-change من Percona صورة ذات صلة بالجدول الظل من تسلسل التوسيع، والنسخ، والانتقال لـMySQL.
- أدوات PostgreSQL مثل pgroll مبنية حول تشغيل ترحيلات التوسيع والتقليص مع تقديم إصداري المخطط القديم والجديد جنبًا إلى جنب.

## أنماط ذات صلة

- [ترحيلات قاعدة البيانات ذات الإصدارات](../ترحيلات-قاعدة-البيانات-ذات-الإصدارات/): الآلية التي تطبق تغيير المخطط لكل مرحلة بالترتيب؛ ويقرر التوسيع والتقليص المراحل.
- [التفرع بالتجريد](../التفرع-بالتجريد/): الفكرة التدريجية نفسها مطبقة على استبدال تنفيذ خلف واجهة.
- [مفتاح الميزة](../مفتاح-الميزة/): يبدّل مراحل القراءة والكتابة وقت التشغيل ويتيح لك التراجع بلا نشر.
- [النشر المتدحرج](../النشر-المتدحرج/): أسلوب النشر الذي يجعل التوافق بين الإصدارات المختلطة إلزاميًا.
- [النشر الأزرق والأخضر](../النشر-الأزرق-والأخضر/): يحتاج التوافق نفسه، لأن البيئتين تتشاركان قاعدة البيانات.
- [القارئ المتسامح](../القارئ-المتسامح/): يتيح لمستهلكي الواجهات البرمجية والرسائل النجاة من مرحلة التوسيع دون مساس.
- [التشغيل المتوازي](../التشغيل-المتوازي/): يشغّل المسارين القديم والجديد معًا ويقارن النتائج لبناء الثقة قبل التحويل.
- [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/): استبدال تدريجي على نطاق نظام كامل.

## المراجع وقراءات إضافية

- Danilo Sato، «ParallelChange»، martinfowler.com، 2014. <https://martinfowler.com/bliki/ParallelChange.html>
- Scott W. Ambler وPramod J. Sadalage، *Refactoring Databases: Evolutionary Database Design*، Addison-Wesley، 2006.
- Pramod Sadalage وMartin Fowler، «Evolutionary Database Design»، martinfowler.com. <https://martinfowler.com/articles/evodb.html>
- Jez Humble وDavid Farley، *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*، Addison-Wesley، 2010، الفصل 12، «Managing Data».
- Pete Hodgson، «Feature Toggles (aka Feature Flags)»، martinfowler.com، 2017. <https://martinfowler.com/articles/feature-toggles.html>
- Martin Fowler، «BranchByAbstraction»، martinfowler.com. <https://martinfowler.com/bliki/BranchByAbstraction.html>
- توثيق PostgreSQL، «ALTER TABLE». <https://www.postgresql.org/docs/current/sql-altertable.html>
- ويكيبيديا، «Schema migration». <https://en.wikipedia.org/wiki/Schema_migration>
