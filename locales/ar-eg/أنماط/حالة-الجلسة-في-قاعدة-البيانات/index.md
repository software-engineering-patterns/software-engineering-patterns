---
title: حالة الجلسة في قاعدة البيانات
slug: حالة-الجلسة-في-قاعدة-البيانات
category: enterprise-application
kind: pattern
summary: خزّن حالة جلسة المستخدم سجلاتٍ عادية في قاعدة بيانات التطبيق، معلَّمة بأنها معلقة حتى تُثبَّت معاملة العمل.
aliases:
  - حالة الجلسة في قاعدة البيانات
  - Database Session State
tags:
  - poeaa
  - session-state
  - persistence
  - scalability
related:
  - حالة-الجلسة-لدى-الخادم
  - حالة-الجلسة-لدى-العميل
  - وحدة-العمل
  - القفل-المتفائل-دون-اتصال
  - القفل-المتشائم-دون-اتصال
  - مُخطِّط-البيانات
  - المستودع
  - معمارية-عدم-المشاركة
---
# حالة الجلسة في قاعدة البيانات

## ملخص

تحتفظ حالة الجلسة في قاعدة البيانات ببيانات المحادثة الجارية في قاعدة بيانات التطبيق نفسها، صفوفًا عادية في جداول عادية، ولا تُبقي لدى العميل إلا معرّف جلسة أو مسودة. يقرأ الخادم ما يحتاجه من قاعدة البيانات عند كل طلب ويكتب التغييرات عائدة قبل الاستجابة، فلا يحمل شيئًا في الذاكرة بين الطلبات. ولأن الجلسة تعيش بجانب البيانات المثبّتة، يجب أن تمنع خلط البيانات المعلقة بسجلات العمل الحقيقية، وأن تنظّف المسودات التي يهجرها المستخدمون.

## الغرض

جعل طبقتي الويب والتطبيق عديمتي الحالة والعمل الجاري دائمًا وقابلًا للاستعلام، بتخزين بيانات الجلسة في قاعدة البيانات نفسها التي ستصبح فيها بيانات عمل في النهاية.

## المشكلة

يتيح مورّد جملة لعملائه من الشركات بناء أوامر شراء على بوابة ويب. يبدأ مشترٍ طلبًا يوم الاثنين، ويضيف أربعين بندًا من الفهرس، ويغادر لاجتماع، ويتابع يوم الثلاثاء من حاسوب محمول مختلف، ويطلب من زميل مراجعته قبل الإرسال يوم الأربعاء. وفي الأثناء يريد فريق مبيعات المورّد رؤية الطلبات الكبيرة التي ما زالت قيد البناء، حتى يتصل بالعميل بشأن خصومات الكمية.

لا تستطيع [حالة الجلسة لدى العميل](../حالة-الجلسة-لدى-العميل/) حمل أربعين بندًا، ولا تتبع المشتري إلى حاسوب آخر، وهي غير مرئية لفريق المبيعات. وتستطيع [حالة الجلسة لدى الخادم](../حالة-الجلسة-لدى-الخادم/) حمل البنود، لكنها تعيش في ذاكرة مؤقتة بمهلة خمول ثلاثين دقيقة وتخزّن المسودة كتلةً معتمة. لا يستطيع الزميل فتحها، ولا يستطيع فريق المبيعات الاستعلام عنها، ويضيّع إخلاء من الذاكرة المؤقتة ليلة الاثنين عمل المشتري.

تبدو مسودة الطلب كثيرًا كطلب حقيقي. لها بنود، ومنتجات، وكميات، وعميل. وموطنها الطبيعي جداول الطلبات. والمتاعب أن المسودة ليست طلبًا: يجب ألا تُلتقط، أو تُفوتر، أو تُحسب في تقارير الإيرادات، أو يُسمح لها بحجز المخزون إلى الأبد.

## السياق والقوى المؤثرة

- **الخوادم عديمة الحالة سهلة التوسّع.** إن قرأ كل طلب حالته من قاعدة البيانات، تستطيع أي نسخة خدمة أي طلب.
- **بعض الجلسات طويلة وقيّمة.** ضياع ساعات من العمل بسبب إخلاء من الذاكرة المؤقتة أو نشر غير مقبول.
- **يحتاج أشخاص آخرون رؤية العمل الجاري.** قد يستعلم الزملاء، والمعتمِدون، وموظفو الدعم، والتحليلات كلهم عن المسودات.
- **يجب عزل البيانات المعلقة.** لسجلات العمل المثبّتة قواعد، وتقارير، ومستهلكون لاحقون يجب ألا تطلقهم المسودات.
- **قاعدة البيانات عنق الزجاجة مسبقًا.** قراءة بيانات الجلسة وكتابتها عند كل طلب تضيف حملًا إلى أغلى طبقة.
- **تتراكم الجلسات المهجورة.** دون تنظيف، تنمو صفوف المسودات بلا حد وتبطئ الاستعلامات على الجداول الحقيقية.

## الحل

عامل بيانات الجلسة بيانات. عند كل طلب، يأخذ الخادم معرّف الجلسة من العميل (كثيرًا معرّف مسودة في عنوان URL أو ملف تعريف ارتباط)، ويحمّل السجلات ذات الصلة من قاعدة البيانات، ويطبّق التغيير، ويكتب السجلات عائدة. ولا ينجو أي كائن في الذاكرة بين الطلبات.

الجزء الصعب الحد بين البيانات المعلقة والمثبّتة. ويصف فاولر نهجين رئيسيين:

- **علامة تعليق على الجداول الحقيقية.** أضف عمود حالة أو `is_pending`، ومعرّف جلسة، إلى الجداول التي تستخدمها المسودة. ويقلب تثبيت [معاملة قاعدة البيانات](https://en.wikipedia.org/wiki/Database_transaction) التي تُنهي معاملة العمل العلامة. ويجب أن يرشّح كل استعلام ينبغي ألا يرى إلا البيانات المثبّتة عليها، وهذا سهل النسيان؛ وتساعد العروض أو سياسات مستوى الصف.
- **جداول معلقة منفصلة.** احتفظ بالمسودات في `draft_orders` و`draft_order_lines`، بالمخطط نفسه أو بمخطط أرخى، وانسخها إلى الجداول الحقيقية عند التثبيت. فتكون استعلامات البيانات المثبّتة آمنة افتراضيًا، بكلفة مخطط مكرر وخطوة نسخ.

المشاركون:

- **معرّف الجلسة أو المسودة**: المفتاح الذي يعيده العميل؛ وقد يكون مفتاحًا أساسيًا في قاعدة البيانات.
- **سجلات الجلسة**: صفوف تحمل الحالة الجارية، مرتبطة بالمعرّف.
- **المخطِّط أو المستودع**: يحمّل السجلات ويحفظها عند كل طلب، كثيرًا [مُخطِّط البيانات](../مُخطِّط-البيانات/) أو [المستودع](../المستودع/).
- **خطوة التثبيت**: تتحقق من المسودة وتحوّلها إلى بيانات عمل مثبّتة في معاملة قاعدة بيانات واحدة.
- **الحاصد**: مهمة مجدولة تحذف المسودات المنتهية أو تؤرشفها.

## البنية

```mermaid
flowchart LR
    B[Browser] -- "draftId" --> W1[Web server A]
    B -- "draftId" --> W2[Web server B]
    W1 -- "load / save draft rows" --> DB[(Database)]
    W2 -- "load / save draft rows" --> DB
    DB --- D["purchase_orders (status = draft)"]
    DB --- C["purchase_orders (status = submitted)"]
    R[Reaper job] -- "delete expired drafts" --> DB
    Rep[Reports and fulfillment] -- "status = submitted only" --> DB
```

يمر كل طلب عبر قاعدة البيانات، فيستطيع أي خادم ويب خدمته. وتتشارك المسودات والطلبات المرسلة الجداول لكنها تنفصل بالحالة، ويرشّح كل مستهلك للبيانات المثبّتة عليها. ويزيل الحاصد المسودات التي لم يلمسها أحد لفترة محددة.

## مثال

يستخدم هذا المثال نهج علامة التعليق: تعيش المسودات في `purchase_orders` بـ`status = 'draft'`. وتقف واجهة `Db` صغيرة مكان عميل PostgreSQL.

```typescript
export interface Db {
  query<Row>(sql: string, params?: unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export interface DraftLine { sku: string; quantity: number; unitPriceCents: number }
export interface DraftOrder {
  id: string;
  customerId: string;
  version: number;
  lines: DraftLine[];
  updatedAt: Date;
}

export class ConcurrentEditError extends Error {}

export class DraftOrderStore {
  constructor(private readonly db: Db, private readonly draftLifetimeDays = 14) {}

  async start(customerId: string, createdBy: string): Promise<string> {
    const [row] = await this.db.query<{ id: string }>(
      `INSERT INTO purchase_orders (customer_id, created_by, status, version, updated_at)
       VALUES ($1, $2, 'draft', 1, now()) RETURNING id`,
      [customerId, createdBy],
    );
    return row.id;
  }

  async load(draftId: string, customerId: string): Promise<DraftOrder | undefined> {
    const [order] = await this.db.query<{ id: string; customer_id: string; version: number; updated_at: Date }>(
      `SELECT id, customer_id, version, updated_at FROM purchase_orders
       WHERE id = $1 AND customer_id = $2 AND status = 'draft'`,
      [draftId, customerId],
    );
    if (!order) return undefined;
    const lines = await this.db.query<{ sku: string; quantity: number; unit_price_cents: number }>(
      `SELECT sku, quantity, unit_price_cents FROM purchase_order_lines WHERE order_id = $1 ORDER BY sku`,
      [draftId],
    );
    return {
      id: order.id,
      customerId: order.customer_id,
      version: order.version,
      updatedAt: order.updated_at,
      lines: lines.map((l) => ({ sku: l.sku, quantity: l.quantity, unitPriceCents: l.unit_price_cents })),
    };
  }

  async setLine(draft: DraftOrder, line: DraftLine): Promise<number> {
    return this.db.transaction(async (tx) => {
      const bumped = await tx.query<{ version: number }>(
        `UPDATE purchase_orders SET version = version + 1, updated_at = now()
         WHERE id = $1 AND status = 'draft' AND version = $2 RETURNING version`,
        [draft.id, draft.version],
      );
      if (bumped.length === 0) throw new ConcurrentEditError(`Draft ${draft.id} changed or was submitted`);
      if (line.quantity === 0) {
        await tx.query(`DELETE FROM purchase_order_lines WHERE order_id = $1 AND sku = $2`, [draft.id, line.sku]);
      } else {
        await tx.query(
          `INSERT INTO purchase_order_lines (order_id, sku, quantity, unit_price_cents)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (order_id, sku) DO UPDATE SET quantity = EXCLUDED.quantity,
             unit_price_cents = EXCLUDED.unit_price_cents`,
          [draft.id, line.sku, line.quantity, line.unitPriceCents],
        );
      }
      return bumped[0].version;
    });
  }

  async submit(draft: DraftOrder): Promise<void> {
    if (draft.lines.length === 0) throw new Error("Cannot submit an empty order");
    await this.db.transaction(async (tx) => {
      const updated = await tx.query<{ id: string }>(
        `UPDATE purchase_orders SET status = 'submitted', submitted_at = now(), version = version + 1
         WHERE id = $1 AND status = 'draft' AND version = $2 RETURNING id`,
        [draft.id, draft.version],
      );
      if (updated.length === 0) throw new ConcurrentEditError(`Draft ${draft.id} changed or was submitted`);
      await tx.query(`INSERT INTO outbox (topic, payload) VALUES ('order-submitted', $1)`, [
        JSON.stringify({ orderId: draft.id }),
      ]);
    });
  }

  async reapExpired(): Promise<number> {
    const removed = await this.db.query<{ id: string }>(
      `DELETE FROM purchase_orders
       WHERE status = 'draft' AND updated_at < now() - make_interval(days => $1)
       RETURNING id`,
      [this.draftLifetimeDays],
    );
    return removed.length; // lines go too, via ON DELETE CASCADE
  }
}
```

يحمّل معالج الطلب المسودة، ويطبّق تغييرًا واحدًا، ويعود. ولا يُحتفظ بشيء في الذاكرة، فيستطيع الطلب التالي الذهاب إلى أي مكان، ويرى الزميل الذي يراجع الطلب بالضبط ما حفظه المشتري.

```typescript
declare const drafts: DraftOrderStore;
declare function currentCustomerId(request: Request): Promise<string>;
declare function priceFor(customerId: string, sku: string): Promise<number>;

export async function handleSetLine(request: Request, draftId: string): Promise<Response> {
  const customerId = await currentCustomerId(request);
  const draft = await drafts.load(draftId, customerId);
  if (!draft) return new Response("Draft not found", { status: 404 });

  const { sku, quantity, expectedVersion } = (await request.json()) as {
    sku: string; quantity: number; expectedVersion: number;
  };
  if (expectedVersion !== draft.version) return new Response("Draft changed; reload", { status: 409 });

  try {
    const version = await drafts.setLine(draft, { sku, quantity, unitPriceCents: await priceFor(customerId, sku) });
    return Response.json({ draftId, version });
  } catch (error) {
    if (error instanceof ConcurrentEditError) return new Response(error.message, { status: 409 });
    throw error;
  }
}

// Run hourly from a scheduler
export async function reapDrafts(): Promise<void> {
  const count = await drafts.reapExpired();
  console.info(`Removed ${count} expired draft orders`);
}
```

ثلاث تفاصيل تحمل التصميم. عمود `version` [القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/)، فلا يستطيع المشتري والمراجع الكتابة فوق بعضهما بصمت. والإرسال معاملة قاعدة بيانات واحدة تقلب الحالة وتكتب رسالة صندوق صادر، فلا تسمع الأنظمة اللاحقة إلا عن الطلبات المثبّتة. ويمنع الحاصد تكدس المسودات المهجورة في الجداول الحقيقية.

## متى تستخدمه

- حين يكون العمل الجاري طويل الأمد وقيّمًا بما يكفي لأن ضياعه سيغضب المستخدمين.
- حين يحتاج عدة أشخاص، أو أجهزة، أو عمليات مكتب خلفي رؤية العمل الجاري نفسه أو متابعته.
- حين تريد خوادم تطبيق عديمة الحالة وليست لديك ذاكرة مؤقتة مشتركة، أو لا تريد الاعتماد على واحدة.
- حين تشبه بيانات الجلسة كثيرًا بيانات العمل المثبّتة التي ستصبحها.
- حين تحتاج التقرير عن النشاط الجاري، مثل السلال المهجورة أو الطلبات قيد البناء.

## متى لا تستخدمه

- حين تكون الجلسة قصيرة، وصغيرة، وخاصة؛ فـ[حالة الجلسة لدى العميل](../حالة-الجلسة-لدى-العميل/) أو [حالة الجلسة لدى الخادم](../حالة-الجلسة-لدى-الخادم/) تكلّف أقل بكثير.
- حين سيضرب كل طلب قاعدة البيانات بكثافة لمجرد إعادة بناء سياق الجلسة، وقاعدة البيانات عنق الزجاجة لديك مسبقًا.
- حين تكون أغلب الجلسات مجهولة وتُهجر خلال دقائق، فتمتلئ قاعدة البيانات بالخردة أسرع مما يستطيع الحاصد إزالته.
- حين تكون استعلامات البيانات المثبّتة لديك كثيرة ومنتشرة عبر الفرق، ولا تستطيع بموثوقية جعلها كلها ترشّح الصفوف المعلقة. فاستخدم جداول معلقة منفصلة بدلًا من ذلك، أو نمطًا آخر.
- حين تكون حالة الجلسة عرضية بحتة، مثل التبويب المختار أو ترتيب الفرز.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا تحمل خوادم التطبيق حالة وتتوسع بحرية | يدفع كل طلب قراءات قاعدة البيانات وكتاباتها |
| تنجو المسودات من إعادات التشغيل، وعمليات النشر، والغياب الطويل | يجب عزل البيانات المعلقة عن المثبّتة في كل مكان |
| العمل الجاري مرئي للزملاء، والدعم، والتقارير | تحتاج الجلسات المهجورة حاصدًا وتضيف انتفاخًا للجداول |
| تعيد استخدام المخطط، والمخطِّطات، والنسخ الاحتياطية الموجودة | يحتاج التزامن بين المحررين قفلًا صريحًا |
| دائمة ومعاملاتية، كأي بيانات عمل أخرى | يجب أن تراعي تغييرات المخطط المسودات بأشكال أقدم |

التوتر المحوري بين الديمومة والكلفة. وضع حالة الجلسة في قاعدة البيانات يجعلها آمنة ومرئية كبيانات عملك، وهذا بالضبط ما يحتاجه العمل الطويل المشترك القيّم. ويجعل أيضًا قاعدة البيانات تدفع ثمن كل ضغطة مفتاح لكل زائر، ويطمس الخط بين «أحدهم يفكر في هذا» و«هذا حدث». ويؤتي النمط ثماره حين تكون الجلسات قليلة، وطويلة، وقيّمة؛ ويصبح عبئًا حين تكون كثيرة، وقصيرة، وقابلة للرمي.

## ملاحظات التنفيذ

- **اجعل عزل المعلق صعب النسيان.** ضع الاستعلامات المقتصرة على المثبّت خلف عروض أو سياسات أمان مستوى الصف، أو استخدم جداول معلقة منفصلة. فـ`WHERE status = 'submitted'` منسيّ سيفوتر مسودة في النهاية.
- **أرخِ القيود للمسودات بحذر.** المسودات كثيرًا غير مكتملة. اسمح بالفراغ حيث تحتاجه المسودة وافرض الاكتمال في خطوة التثبيت وبقيود فحص مفهرسة بالحالة.
- **حدّد نطاق الوصول.** حمّل المسودات بالمعرّف والمالك معًا، كما يفعل `load` بـ`customerId`، حتى لا يستطيع معرّف مخمَّن فتح مسودة غيرك.
- **استخدم القفل المتفائل.** يلتقط عمود الإصدار التعديلات المتزامنة من تبويبين أو شخصين. ولا تستخدم [القفل المتشائم دون اتصال](../القفل-المتشائم-دون-اتصال/) إلا حين تكون التعارضات متكررة وغالية.
- **فهرس للحاصد.** يُبقي فهرس على `(status, updated_at)` التنظيف رخيصًا.
- **لا تحجز الموارد النادرة إلى أجل غير مسمى.** إن حجزت مسودة مخزونًا أو موعدًا، فامنح ذلك الحجز انتهاء صلاحية قصيرًا خاصًا.
- **امزج الأنماط حيث يساعد.** من الشائع إبقاء حالة العرض الصغيرة لدى العميل أو في ذاكرة الخادم، والمسودة القيّمة فقط في قاعدة البيانات.

## استخدامات معروفة

- عملاء البريد وخدمات البريد عبر الويب التي تخزّن مسودات الرسائل على جانب الخادم فتظهر على كل جهاز.
- أنظمة إدارة المحتوى مثل WordPress، التي تخزّن المنشورات غير المنشورة والمراجعات صفوفًا في الجدول نفسه للمنشورات المنشورة، مميَّزة بعمود حالة.
- بوابات الطلب والمشتريات بين الشركات بسلال محفوظة وطلبات شراء بانتظار الاعتماد.
- تخزّن الواجهة الخلفية للجلسات بقاعدة البيانات في Django بيانات الجلسة في جدول، وإن كانت كتلة متسلسلة؛ فهي تقع بين هذا النمط و[حالة الجلسة لدى الخادم](../حالة-الجلسة-لدى-الخادم/).

## أنماط ذات صلة

- [حالة الجلسة لدى الخادم](../حالة-الجلسة-لدى-الخادم/): تحتفظ بالجلسة كائنًا معتمًا على الخادم؛ اخترها حين لا يحتاج أحد آخر الاستعلام عن البيانات.
- [حالة الجلسة لدى العميل](../حالة-الجلسة-لدى-العميل/): تحتفظ بالجلسة لدى العميل؛ الخيار الأرخص للحالة الصغيرة الخاصة.
- [القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/): يكشف التعديلات المتعارضة على المسودة نفسها عبر الطلبات.
- [القفل المتشائم دون اتصال](../القفل-المتشائم-دون-اتصال/): يمنع التعارضات بترك محرر واحد يطالب بالمسودة.
- [وحدة العمل](../وحدة-العمل/): كثيرًا ما تعمل خطوة التثبيت داخل واحدة، محوّلة مسودة إلى سجلات مثبّتة ذريًا.
- [مُخطِّط البيانات](../مُخطِّط-البيانات/): يحمّل سجلات الجلسة ويحفظها كأي كائن نطاق آخر.
- [المستودع](../المستودع/): موطن طبيعي للاستعلامات التي يجب أن تميّز المعلق عن المثبّت.
- [معمارية عدم المشاركة](../معمارية-عدم-المشاركة/): طبقة التطبيق عديمة الحالة التي يمكّنها هذا النمط، بقاعدة البيانات مكوّنًا مشتركًا.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، الفصل 6، «Session State»، والفصل 17، «Session State Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Database Session State»، فهرس *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/databaseSessionState.html>
- Martin Fowler، «Server Session State»، فهرس *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/serverSessionState.html>
- Martin Fowler، «Client Session State»، فهرس *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/clientSessionState.html>
- OWASP، «Session Management Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html>
- توثيق Django، «How to use sessions». <https://docs.djangoproject.com/en/stable/topics/http/sessions/>
- ويكيبيديا، «Session (computer science)». <https://en.wikipedia.org/wiki/Session_(computer_science)>
