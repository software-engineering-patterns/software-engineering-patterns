---
title: القفل الخشن
slug: القفل-الخشن
category: enterprise-application
kind: pattern
summary: اقفل مجموعة كاملة من الكائنات المترابطة بقفل واحد، حتى يعني تغيير أي عضو في المجموعة اكتساب ذلك القفل الواحد أو فحصه.
aliases:
  - القفل الخشن
  - قفل التجميعة
  - قفل الجذر
  - الإصدار المشترك
  - Coarse-Grained Lock
  - Aggregate Lock
  - Root Lock
  - Shared Version
tags:
  - concurrency
  - transactions
  - persistence
  - locking
  - domain-driven-design
related:
  - القفل-المتفائل-دون-اتصال
  - القفل-المتشائم-دون-اتصال
  - القفل-الضمني
  - التجميعة
  - وحدة-العمل
  - التخطيط-التابع
  - خريطة-الهوية
---
# القفل الخشن

## ملخص

يعامل القفل الخشن عنقودًا من الكائنات التي تتغير معًا وحدةً واحدة قابلة للقفل. فبدلًا من إصدار أو قفل على كل صف، تتشارك المجموعة إصدارًا واحدًا (للقفل المتفائل) أو قفلًا واحدًا على جذرها (للقفل المتشائم). وتغيير أي جزء من المجموعة، سواء ترويسة الطلب أو أحد بنوده الخمسين، يمر عبر ذلك القفل الواحد، ما يجعل القفل أبسط، وأرخص، وصحيحًا للثوابت التي تمتد عبر المجموعة.

## أسماء أخرى

قفل التجميعة، وقفل الجذر، والإصدار المشترك (الشكل المتفائل)، والقفل المشترك (الشكل المتشائم). وتطبّق محركات قواعد البيانات فكرة ذات صلة باسم [القفل متعدد الحبيبات](https://en.wikipedia.org/wiki/Multiple_granularity_locking).

## الغرض

قفل مجموعة من الكائنات المترابطة وحدةً واحدة، حتى تكتسب معاملة العمل قفلًا واحدًا للمجموعة كلها أو تفحصه بدلًا من واحد لكل كائن، وحتى يطابق التحكم في التزامن حدود ثوابت العمل.

## المشكلة

يخزّن نظام طلبات بين الشركات أمر شراء صفًا في `orders` ببنود `order_lines` كثيرة وصف `shipping_addresses`. وقاعدة العمل أن إجمالي الطلب لا يجوز أن يتجاوز الائتمان المعتمد للعميل لذلك الطلب. ولكل صف عمود إصداره، كما يقترح [القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/).

يعدّل مشتريان في شركة العميل مسودة الطلب نفسها. ترفع Lin الكمية في البند 3. ويضيف Sam بندًا جديدًا 12. وكل تغيير، مفحوصًا مقابل إجمالي الطلب وقت تحميله، يتسع ضمن حد الائتمان. ويلمس كل تغيير صفوفًا مختلفة، فينجح فحصا الإصدار. ومعًا يدفعان الطلب فوق الحد، ولم يلتقطه شيء.

وهناك مشكلات أصغر أيضًا. لتحميل الطلب للتعديل بقفل متشائم، تحتاج قفلًا على الترويسة، والعنوان، وكل بند، وهذا صفوف أقفال كثيرة وخطر توقف تام إن قفلتها جلستان بترتيبات مختلفة. ومع القفل المتفائل، يجب أن تتذكر فحص إصدار كل بند قرأته، حتى التي لم تغيّرها، وإلا تحصل على قراءات غير متسقة. وحين يُدرج بند جديد، لا صف موجود لقفله إطلاقًا.

وحدة الاتساق الحقيقية هنا الطلب، لا الصف. وينبغي أن يقول القفل ذلك.

## السياق والقوى المؤثرة

- **تمتد الثوابت عبر الكائنات.** تعتمد قواعد مثل «الإجمالي ضمن الائتمان» على عدة صفوف دفعة واحدة.
- **تُعدَّل الكائنات معًا.** يحمّل المستخدمون طلبًا كاملًا ويغيّرونه ويحفظونه، لا بندًا واحدًا.
- **الأقفال الدقيقة الكثيرة مكلفة.** كل قفل صف، وفحص، وفرصة لنسيان واحد.
- **يسبب ترتيب الأقفال التوقف التام.** قفل عناصر كثيرة واحدًا تلو الآخر يدعو الجلسات إلى التقاطع.
- **ليس للإدراجات ما تقفله.** ليس لصف ابن جديد إصدار لفحصه.
- **تقلل الأقفال الأخشن التزامن.** قفل مجموعة كاملة يحجب تعديلات تلمس أعضاء غير مرتبطين أو يُخفقها.

## الحل

اختر مجموعة من الكائنات ينبغي أن تُقفل معًا، وامنح المجموعة نقطة تحكم واحدة. ويصف PoEAA آليتين.

**الإصدار المشترك (متفائل).** يشير كل كائن في المجموعة إلى قيمة إصدار واحدة، عادةً عمود الإصدار على جذر المجموعة. وأي تغيير على أي عضو، بما فيه إدراج ابن أو حذفه، يزيد إصدار الجذر مع فحص أنه ما زال يساوي الإصدار المقروء. فإن غيّرت جلستان بندين مختلفين، تحاول كلتاهما زيادة الإصدار نفسه، وتخفق الثانية. وتختفي القراءات غير المتسقة داخل المجموعة أيضًا، لأن قراءة المجموعة تعني قراءة إصدارها الواحد.

**القفل المشترك (متشائم).** للمجموعة قفل واحد، عادةً على كائنها الجذر. والجلسة التي تريد تعديل أي عضو تحلّ العضو إلى جذره وتقفل الجذر. ويسمّي فاولر هذا قفل الجذر ويشير إلى أنه يتطلب التنقل من أي عضو إلى الجذر، وهو رخيص إن حمل الأبناء إشارة أو مفتاحًا أجنبيًا إلى جذرهم.

الخيار الطبيعي للمجموعة [التجميعة](../التجميعة/) من التصميم الموجه بالنطاق: عنقود بكيان جذر، وحد اتساق، وقاعدة بأن الخارجيين لا يشيرون إلا إلى الجذر. وإرشاد Eric Evans بأن الثوابت تُفرض داخل التجميعة وأن كل معاملة تعدّل تجميعة واحدة يتطابق تمامًا مع القفل الخشن.

المشاركون:

- **المجموعة (التجميعة)**: مجموعة الكائنات المقفلة كواحد.
- **الجذر**: العضو الذي يملك الإصدار المشترك أو القفل.
- **الأعضاء**: أبناء يُحلّون إلى الجذر قبل تغييرهم.
- **مخزن القفل أو الإصدار**: عمود إصدار الجذر، أو جدول الأقفال دون اتصال المفهرس بمعرّف الجذر.
- **المخطِّط أو المستودع**: يزيد إصدار الجذر أو يفحصه كلما كُتب أي عضو.

## البنية

```mermaid
classDiagram
    class PurchaseOrder {
        +id
        +version
        +customerId
        +creditLimitCents
        +lines
        +addLine()
        +changeQuantity()
        +totalCents()
    }
    class OrderLine {
        +id
        +orderId
        +sku
        +quantity
        +unitPriceCents
    }
    class ShippingAddress {
        +orderId
        +street
        +city
    }
    class PurchaseOrderRepository {
        +load(orderId)
        +save(order)
    }
    PurchaseOrder "1" *-- "many" OrderLine
    PurchaseOrder "1" *-- "1" ShippingAddress
    PurchaseOrderRepository ..> PurchaseOrder : checks and bumps root version
```

`PurchaseOrder` الجذر ويملك الإصدار الوحيد. وليس لـ`OrderLine` و`ShippingAddress` إصدارات خاصة. ويحفظ المستودع المجموعة كاملة في معاملة واحدة، بدءًا بتحديث مفحوص الإصدار للجذر، فيجعل أي تغيير متزامن على أي جزء من الطلب الحفظ يخفق.

## مثال

تجميعة طلب محفوظة بإصدار مشترك. يرفع المستودع إصدار الجذر أولًا، ما يأخذ أيضًا قفل صف في قاعدة البيانات على الجذر لبقية المعاملة، ثم يكتب البنود.

```typescript
// purchase-order.ts
export interface OrderLine {
  id: string;
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

export class CreditLimitExceeded extends Error {}

export class PurchaseOrder {
  private constructor(
    readonly id: string,
    readonly version: number,
    readonly creditLimitCents: number,
    private lines: OrderLine[],
  ) {}

  static rehydrate(id: string, version: number, creditLimitCents: number, lines: OrderLine[]): PurchaseOrder {
    return new PurchaseOrder(id, version, creditLimitCents, lines.map((l) => ({ ...l })));
  }

  get orderLines(): readonly OrderLine[] {
    return this.lines;
  }

  totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  addLine(line: OrderLine): void {
    this.lines = [...this.lines, line];
    this.assertWithinCredit();
  }

  changeQuantity(lineId: string, quantity: number): void {
    if (quantity <= 0) throw new Error("quantity must be positive");
    this.lines = this.lines.map((l) => (l.id === lineId ? { ...l, quantity } : l));
    this.assertWithinCredit();
  }

  removeLine(lineId: string): void {
    this.lines = this.lines.filter((l) => l.id !== lineId);
  }

  private assertWithinCredit(): void {
    if (this.totalCents() > this.creditLimitCents) {
      throw new CreditLimitExceeded(`order ${this.id} would exceed its credit limit`);
    }
  }
}
```

```typescript
// purchase-order-repository.ts
import { PurchaseOrder, OrderLine } from "./purchase-order.js";

export interface Tx {
  query<R = unknown>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}
export interface Db extends Tx {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

export class ConcurrencyConflict extends Error {}

export class PurchaseOrderRepository {
  constructor(private readonly db: Db) {}

  async load(orderId: string): Promise<PurchaseOrder> {
    const head = await this.db.query<{ version: number; creditLimitCents: number }>(
      `SELECT version, credit_limit_cents AS "creditLimitCents" FROM orders WHERE id = $1`,
      [orderId],
    );
    if (!head.rows[0]) throw new Error(`order ${orderId} not found`);
    const lines = await this.db.query<OrderLine>(
      `SELECT id, sku, quantity, unit_price_cents AS "unitPriceCents"
         FROM order_lines WHERE order_id = $1 ORDER BY id`,
      [orderId],
    );
    return PurchaseOrder.rehydrate(orderId, head.rows[0].version, head.rows[0].creditLimitCents, lines.rows);
  }

  /** Saves the whole aggregate. One version guards the header and every line. */
  async save(order: PurchaseOrder): Promise<number> {
    return this.db.transaction(async (tx) => {
      // 1. Check and bump the shared version. This also row-locks the root until commit.
      const bumped = await tx.query<{ version: number }>(
        "UPDATE orders SET version = version + 1, updated_at = now() WHERE id = $1 AND version = $2 RETURNING version",
        [order.id, order.version],
      );
      if (bumped.rowCount !== 1) {
        throw new ConcurrencyConflict(`order ${order.id} changed since version ${order.version}`);
      }

      // 2. Members have no versions of their own: replace the line set wholesale.
      const ids = order.orderLines.map((l) => l.id);
      await tx.query("DELETE FROM order_lines WHERE order_id = $1 AND NOT (id = ANY($2::text[]))", [order.id, ids]);
      for (const l of order.orderLines) {
        await tx.query(
          `INSERT INTO order_lines (id, order_id, sku, quantity, unit_price_cents)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (id) DO UPDATE SET quantity = EXCLUDED.quantity, unit_price_cents = EXCLUDED.unit_price_cents`,
          [l.id, order.id, l.sku, l.quantity, l.unitPriceCents],
        );
      }
      return bumped.rows[0]!.version;
    });
  }
}
```

الاستخدام في السيناريو من قسم المشكلة:

```typescript
// two buyers editing draft order PO-1001 (credit limit $10,000, current total $9,200)
import { ConcurrencyConflict, Db, PurchaseOrderRepository } from "./purchase-order-repository.js";

declare const db: Db; // your connection pool wrapper
const repo = new PurchaseOrderRepository(db);

const linsCopy = await repo.load("PO-1001"); // version 14
const samsCopy = await repo.load("PO-1001"); // version 14

linsCopy.changeQuantity("line-3", 12); // +$500, total $9,700: fine on its own
samsCopy.addLine({ id: "line-12", sku: "TONER-XL", quantity: 1, unitPriceCents: 60_000 }); // +$600, total $9,800

await repo.save(linsCopy); // version 14 -> 15
try {
  await repo.save(samsCopy); // expects 14, finds 15
} catch (err) {
  if (!(err instanceof ConcurrencyConflict)) throw err;
  const fresh = await repo.load("PO-1001"); // total $9,700
  // Reapplying Sam's line now throws CreditLimitExceeded, which is the correct outcome.
}
```

مع الإصدارات لكل صف، كان الحفظان سينجحان والطلب سيقف عند $10,300. ومع إصدار مشترك واحد، يخفق الحفظ الثاني، ويُعاد فحص الثابت مقابل الحالة الراهنة الحقيقية.

للشكل المتشائم، حلّ أي عضو إلى جذره واقفل الجذر عبر مدير [القفل المتشائم دون اتصال](../القفل-المتشائم-دون-اتصال/) لديك:

```typescript
import type { Tx } from "./purchase-order-repository.js";

async function lockOrderForLine(db: Tx, locks: { acquire(type: string, id: string, owner: string, name: string): Promise<void> }, lineId: string, user: { sessionId: string; name: string }) {
  const { rows } = await db.query<{ orderId: string }>(`SELECT order_id AS "orderId" FROM order_lines WHERE id = $1`, [lineId]);
  if (!rows[0]) throw new Error(`line ${lineId} not found`);
  await locks.acquire("order", rows[0].orderId, user.sessionId, user.name); // one lock covers the whole order
  return rows[0].orderId;
}
```

## متى تستخدمه

- حين تشكّل الكائنات عنقودًا يُحمَّل، ويُعدَّل، ويُحفظ معًا، مثل طلب وبنوده أو وثيقة وتغطياتها.
- حين تمتد ثوابت العمل عبر عدة كائنات في العنقود ويجب فحصها مقابل حالة متسقة.
- حين كنت ستحتاج لولا ذلك أقفالًا دقيقة كثيرة لكل معاملة عمل، بالكلفة وخطر التوقف التام الذي يجلبه ذلك.
- حين تُنشأ الكائنات الأبناء وتُحذف كثيرًا، فلا شيء مستقر لقفله على مستوى الصف.
- حين يعرّف نموذج نطاقك مسبقًا [التجميعة](../التجميعة/) بجذور واضحة.

## متى لا تستخدمه

- حين يُعدَّل أعضاء المجموعة روتينيًا باستقلال بأشخاص مختلفين، وتلك التعديلات لا تتفاعل. فالقفل الخشن يحوّل العمل المتوازي غير المؤذي إلى تعارضات.
- حين تكون المجموعة كبيرة جدًا أو مفتوحة النهاية (عميل وكل طلباته على الإطلاق). فيصبح القفل نقطة ساخنة تسلسل عملًا غير مرتبط.
- حين لا يوجد جذر واضح أو تنتمي الكائنات إلى عدة مجموعات. ففرض مالك واحد يشوّه النموذج.
- حين يكون كل كائن سجلًا مستقلًا كليًا بلا ثوابت مشتركة. فـ[القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/) العادي لكل صف أبسط.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| قفل أو إصدار واحد لكل معاملة عمل بدلًا من كثير. | تزامن أقل: التعديلات غير المرتبطة داخل المجموعة تتعارض الآن. |
| الثوابت عبر المجموعة محمية. | يجب أن تلمس كل كتابة إلى عضو الجذر، ما يضيف كتابة. |
| لا توقف تام من ترتيب الأقفال داخل المجموعة. | يحتاج الأعضاء طريقة رخيصة لإيجاد جذرهم. |
| تُغطّى إدراجات الأبناء وحذوفاتهم. | اختيار حدود المجموعة قرار تصميم سهل الخطأ. |
| يطابق حدود تجميعات التصميم الموجه بالنطاق. | تصبح المجموعة الكبيرة نقطة تنافس ساخنة. |

التوتر المحوري دقة الحبيبات. تعطي الأقفال الدقيقة أقصى تزامن وتفوّت تعارضات لا تظهر إلا عبر الكائنات؛ وتلتقط الأقفال الخشنة تلك التعارضات وتسلسل عملًا لم يحتج ذلك. والحبيبة الصحيحة حد اتساق قواعد العمل. فإن عبر ثابت الحد، فالمجموعة أصغر من اللازم؛ وإن تصادم المستخدمون باستمرار على أعضاء غير مرتبطين، فهي أكبر من اللازم. تصميم التجميعة وتصميم القفل القرار نفسه.

## ملاحظات التنفيذ

- **ارفع الجذر عند كل تغيير عضو.** أشيع خطأ مسار شيفرة يحدّث بندًا مباشرة دون لمس إصدار الجذر. وجّه كل الكتابات عبر مستودع التجميعة، أو افرضه في [القفل الضمني](../القفل-الضمني/).
- **كائن الإصدار المشترك.** تستخدم نسخة PoEAA من الشكل المتفائل كائن إصدار مشتركًا يشير إليه كل عضو، محمّلًا مرة واحدة لكل جلسة عبر [خريطة الهوية](../خريطة-الهوية/). وعمود إصدار على صف الجذر أبسط مكافئ علائقي.
- **افحص الإصدار حتى حين لم يتغير شيء؟** إن اتخذت معاملة العمل قرارًا بناءً على المجموعة دون كتابتها، زِد إصدار الجذر على أي حال (تسمّي JPA هذا زيادة قسرية) أو أعد قراءته في معاملة التثبيت لكشف القراءات غير المتسقة.
- **أبقِ المجموعات صغيرة.** ينصح Evans وVernon كلاهما بتجميعات صغيرة. والمجموعة الأصغر تعطيك أقفالًا أدق دون التخلي عن الثوابت.
- **اربط الأبناء تابعين.** يناسب [التخطيط التابع](../التخطيط-التابع/) الأعضاء الذين لا هوية لهم خارج المجموعة، ويجعل «استبدل الأبناء عند الحفظ» مباشرًا.
- **الاختبار.** اكتب اختبارًا بنسختين من التجميعة نفسها تغيّران أعضاء مختلفين، وأكّد أن الحفظ الثاني يخفق.

## استخدامات معروفة

- يقدّم مزوّدو Jakarta Persistence (JPA) مثل Hibernate نمط القفل `OPTIMISTIC_FORCE_INCREMENT`، المستخدم لرفع إصدار كيان جذر حين لم يتغير إلا أبناؤه.
- تضع تطبيقات التصميم الموجه بالنطاق عادةً إصدارًا واحدًا على جذر التجميعة وتعامل الكيانات الأبناء مغطاة به، وهو شكل الإصدار المشترك لهذا النمط.
- تخزّن قواعد بيانات المستندات مثل Azure Cosmos DB التجميعة مستندًا واحدًا بـ`ETag` واحد، ما يجعل كل كتابة إلى أي جزء منها فحصًا متفائلًا خشنًا.
- تستخدم محركات قواعد البيانات العلائقية أقفال النية على الجداول والصفحات فوق أقفال الصفوف، شكل معاملة النظام من القفل متعدد الحبيبات.

## أنماط ذات صلة

- [القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/): الآلية لكل سجل؛ ويوسّعها القفل الخشن إلى إصدار مشترك.
- [القفل المتشائم دون اتصال](../القفل-المتشائم-دون-اتصال/): الآلية لكل سجل؛ ويوسّعها القفل الخشن إلى قفل جذر.
- [القفل الضمني](../القفل-الضمني/): يتأكد من أن كل كتابة عضو تمر عبر قفل المجموعة.
- [التجميعة](../التجميعة/): مفهوم التصميم الموجه بالنطاق الذي يعرّف مجموعة القفل الطبيعية.
- [وحدة العمل](../وحدة-العمل/): تثبّت المجموعة كاملة في معاملة واحدة وتشغّل فحص إصدار الجذر.
- [التخطيط التابع](../التخطيط-التابع/): يربط الأبناء الذين يعيشون ويموتون مع جذرهم.
- [خريطة الهوية](../خريطة-الهوية/): تضمن أن يرى كل عضو كائن الإصدار المشترك نفسه.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. الفصل 16، «Offline Concurrency Patterns»، حيث يصف David Rice وMatt Foemmel القفل الخشن. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Coarse Grained Lock»، Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/coarseGrainedLock.html>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. يقدّم الفصل 6 التجميعات وحدود اتساقها.
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013. يغطي الفصل 10، «Aggregates»، التجميعات الصغيرة والتزامن.
- Jim Gray وRaymond A. Lorie وGianfranco R. Putzolu وIrving L. Traiger، «Granularity of Locks and Degrees of Consistency in a Shared Data Base»، 1976. أصل القفل متعدد الحبيبات.
- Hibernate ORM User Guide، «Locking». <https://docs.jboss.org/hibernate/orm/6.4/userguide/html_single/Hibernate_User_Guide.html>
- Microsoft، «Handling Concurrency Conflicts»، توثيق Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/saving/concurrency>
- ويكيبيديا، «Multiple granularity locking». <https://en.wikipedia.org/wiki/Multiple_granularity_locking>
