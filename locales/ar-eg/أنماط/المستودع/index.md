---
title: المستودع
slug: المستودع
category: enterprise-application
kind: pattern
summary: امنح النطاق واجهة شبيهة بالمجموعة لإيجاد التجميعات وتخزينها، وأخفِ شيفرة الربط والاستعلام خلفها.
aliases:
  - المستودع
  - Repository
tags:
  - persistence
  - domain-driven-design
  - object-relational-mapping
  - testing
related:
  - مُخطِّط-البيانات
  - كائن-الاستعلام
  - وحدة-العمل
  - التجميعة
  - المواصفة
  - بوابة-بيانات-الجدول
  - طبقة-الخدمة
  - خريطة-الهوية
---
# المستودع

## ملخص

يجلس المستودع بين نموذج النطاق وطبقة ربط البيانات ويقدّم الكائنات المخزنة كأنها مجموعة في الذاكرة. تطلب منه شيفرة النطاق والتطبيق إضافة كائنات نطاق كاملة، وإيجادها، وإزالتها بلغة النطاق («الطلبات بانتظار الشحن»)، ويتولى الاستعلامات، والربط، والتخزين خلف واجهة يملكها النطاق. وفي [التصميم الموجه بالنطاق](https://en.wikipedia.org/wiki/Domain-driven_design)، هناك مستودع واحد لكل جذر تجميعة.

## الغرض

فك اقتران نموذج النطاق عن تقنية الاستمرارية بمنحه واجهة بشكل مجموعة من كائنات النطاق، حتى تعبّر شيفرة العمل عما تحتاجه ولا تعبّر أبدًا عن كيف يُجلب أو يُحفظ.

## المشكلة

فكّر في خدمة تنفيذ طلبات. تحمّل حالة استخدام `ShipOrder` طلبًا، وتفحص أنه مدفوع، وتميّزه مشحونًا برقم تتبع، وتحفظه. وتلغي حالة استخدام ثانية الطلبات غير المدفوعة القديمة. وتعرض ثالثة تاريخ طلبات عميل.

في النسخة الأولى، تتحدث كل حالة استخدام إلى قاعدة البيانات مباشرة. تشغّل `ShipOrder` `SELECT * FROM orders WHERE id = $1`، ثم استعلامًا ثانيًا لـ`order_lines`، ثم تبني كائن `Order` حقلًا بحقل، وأخيرًا تشغّل عبارتَي `UPDATE`. وتفعل مهمة الإلغاء التحميل نفسه بعبارة `WHERE` مختلفة، وتنسخ البناء حقلًا بحقل، لكنها تنسى البنود. وتفعله شاشة التاريخ بطريقة ثالثة.

والآن تظهر ثلاث مشكلات. قواعد العمل في `ShipOrder` مدفونة في SQL ومعالجة الصفوف، فلا يستطيع المراجع رؤيتها بلمحة. واختبار قاعدة «لا تستطيع شحن طلب غير مدفوع» يتطلب قاعدة بيانات، ما يجعل الاختبار بطيئًا ومزعجًا. وحين يضيف الفريق جدول خصومات يحتاجه الطلب ليكتمل، هناك ثلاثة أماكن للإصلاح، وسيُنسى أحدها. ما تريده حالات الاستخدام حقًا «أعطني الطلب 42»، و«أعطني الطلبات غير المدفوعة منذ الاثنين»، و«احتفظ بهذا الطلب»، بمفرداتها الخاصة، مع تفاصيل الكيف في مكان واحد.

## السياق والقوى المؤثرة

- **ينبغي أن تعبّر شيفرة النطاق عن نية العمل.** تحجب تفاصيل الاستمرارية القواعد المهمة.
- **تحميل تجميعة بشكل صحيح دقيق.** الطلب بلا بنوده، أو ببنود قديمة، كائن مكسور. وذلك المنطق ينتمي إلى مكان واحد.
- **ينبغي ألا تحتاج الاختبارات قاعدة بيانات لقواعد العمل.** يتيح مخزن مزيف تشغيل اختبارات القواعد في أجزاء من الثانية.
- **منطق الاستعلام يميل إلى التكرار.** تظهر عبارات `WHERE` متشابهة في حالات استخدام كثيرة ما لم يكن لها موطن.
- **التجريد قد يخفي الكلفة.** تدعو واجهة شبيهة بالمجموعة إلى استدعاءات في حلقات يضرب كلٌّ منها قاعدة البيانات.
- **تقنية الاستمرارية تتغير.** تتغير مخطِّطات الكائنات العلائقية، وقواعد البيانات، واستراتيجيات التخزين المؤقت على مدى حياة النظام أكثر من قواعد عمله.

## الحل

عرّف، في طبقة النطاق، واجهة تبدو كمجموعة من نوع واحد من كائنات النطاق: أضف كائنًا، واحصل على واحد بالهوية، وأوجد تلك المطابقة لمعايير ما، وأزل واحدًا. تتحدث الطرق بمصطلحات النطاق وتعيد كائنات نطاق مكتملة التشكيل، لا صفوفًا أبدًا. وطبّق تلك الواجهة في طبقة البنية التحتية باستخدام أي آلية استمرارية لديك: [مُخطِّط البيانات](../مُخطِّط-البيانات/)، أو مخطِّط كائنات علائقي، أو مخزن مستندات، أو واجهة برمجية بعيدة.

اتباعًا للتصميم الموجه بالنطاق، أنشئ مستودعًا فقط لكل جذر تجميعة (نقطة الدخول لعنقود من الكائنات التي تتغير معًا، مثل طلب وبنوده). وتصل الشيفرة إلى الكائنات الداخلية عبر الجذر، لا عبر مستودع منفصل أبدًا، ما يُبقي كل [التجميعة](../التجميعة/) متسقة.

هناك نكهتان، ويسمّيهما Vaughn Vernon جيدًا:

- **موجه بالمجموعة**: يحاكي المستودع مجموعة. تُجري `add` للكائنات الجديدة مرة واحدة؛ وتُتتبع التغييرات على الكائنات المسترجعة مسبقًا وتُكتب تلقائيًا، عادةً بـ[وحدة العمل](../وحدة-العمل/).
- **موجه بالاستمرارية**: تُجري `save` صراحةً لكائن بعد تغييره. وهذا أبسط تطبيقًا دون مخطِّط كائنات علائقي يتتبع التغييرات، وهو ما يفعله المثال أدناه.

المشاركون:

- **واجهة المستودع**: يملكها النطاق، مصاغة بلغة النطاق، واحدة لكل جذر تجميعة.
- **تطبيق المستودع**: في البنية التحتية، يستخدم المخطِّطات، أو كائنات الاستعلام، أو مخطِّط كائنات علائقيًا لتلبية الواجهة.
- **جذر التجميعة**: كائن النطاق الذي يخزّنه المستودع ويعيده، مكتملًا دائمًا.
- **المعايير**: طرق باحث مسمّاة، أو [كائن الاستعلام](../كائن-الاستعلام/)، أو [المواصفة](../المواصفة/) تصف أي الكائنات تُعاد.
- **العميل**: عادةً خدمة تطبيق في [طبقة الخدمة](../طبقة-الخدمة/)، تنسّق حالة استخدام باستخدام مستودع واحد أو أكثر.

## البنية

```mermaid
classDiagram
    direction LR
    class ShipOrderService {
        +ship(orderId, trackingNumber)
    }
    class OrderRepository {
        <<interface>>
        +nextId() OrderId
        +findById(id) Order
        +findUnpaidSince(cutoff) Order[]
        +save(order)
    }
    class PostgresOrderRepository {
        -db: Sql
    }
    class InMemoryOrderRepository {
        -orders: Map
    }
    class Order {
        +ship(trackingNumber)
        +cancel(reason)
    }
    ShipOrderService --> OrderRepository
    OrderRepository <|.. PostgresOrderRepository
    OrderRepository <|.. InMemoryOrderRepository
    OrderRepository ..> Order : stores and returns
```

لا تعتمد خدمة التطبيق إلا على واجهة `OrderRepository`، التي تعيش بجانب `Order` في النطاق. وفي الإنتاج، يحمّل `PostgresOrderRepository` الطلبات ويحفظها مع بنودها. وفي الاختبارات، يخزّن `InMemoryOrderRepository` الطلبات في `Map`. ولا تستطيع الخدمة ولا `Order` معرفة أيهما لديها، وهذا هو المغزى. وهذا [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/) عند حد الاستمرارية.

## مثال

تحمل طبقة النطاق التجميعة وواجهة المستودع:

```typescript
// domain/order.ts
export type OrderStatus = "pending_payment" | "paid" | "shipped" | "cancelled";

export interface OrderLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

export class Order {
  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly lines: readonly OrderLine[],
    private _status: OrderStatus,
    readonly placedAt: Date,
    private _trackingNumber: string | null = null,
    readonly version = 0,
  ) {}

  get status(): OrderStatus { return this._status; }
  get trackingNumber(): string | null { return this._trackingNumber; }
  get totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  markPaid(): void {
    if (this._status !== "pending_payment") throw new Error(`Order ${this.id} is ${this._status}`);
    this._status = "paid";
  }

  ship(trackingNumber: string): void {
    if (this._status !== "paid") throw new Error(`Order ${this.id} cannot ship while ${this._status}`);
    this._status = "shipped";
    this._trackingNumber = trackingNumber;
  }

  cancel(): void {
    if (this._status === "shipped") throw new Error(`Order ${this.id} has already shipped`);
    this._status = "cancelled";
  }
}

export class ConcurrentModificationError extends Error {}

// domain/order-repository.ts
export interface OrderRepository {
  nextId(): string;
  findById(id: string): Promise<Order | undefined>;
  findByCustomer(customerId: string): Promise<Order[]>;
  findUnpaidSince(cutoff: Date): Promise<Order[]>;
  save(order: Order): Promise<void>;
}
```

خدمة التطبيق تنسيق عمل خالص. لا تستطيع معرفة هل تعيش الطلبات في PostgreSQL أم `Map`:

```typescript
// application/fulfillment.ts
export class FulfillmentService {
  constructor(private readonly orders: OrderRepository) {}

  async ship(orderId: string, trackingNumber: string): Promise<void> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);
    order.ship(trackingNumber);
    await this.orders.save(order);
  }

  async cancelStaleOrders(now: Date): Promise<number> {
    const cutoff = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);
    const stale = await this.orders.findUnpaidSince(cutoff);
    for (const order of stale) {
      order.cancel();
      await this.orders.save(order);
    }
    return stale.length;
  }
}
```

يحمّل تطبيق الإنتاج التجميعة كاملة (الطلب مع البنود) ويحفظها في معاملة واحدة مع فحص إصدار متفائل، فلا يستطيع تحديثان متزامنان الكتابة فوق بعضهما بصمت:

```typescript
// infrastructure/postgres-order-repository.ts
export interface Sql {
  query<Row>(text: string, params?: readonly unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

interface OrderRow {
  id: string;
  customer_id: string;
  status: OrderStatus;
  placed_at: Date;
  tracking_number: string | null;
  version: number;
}
interface LineRow {
  order_id: string;
  sku: string;
  quantity: number;
  unit_price_cents: number;
}

export class PostgresOrderRepository implements OrderRepository {
  constructor(private readonly db: Sql) {}

  nextId(): string {
    return crypto.randomUUID();
  }

  async findById(id: string): Promise<Order | undefined> {
    const [order] = await this.loadWhere("id = $1", [id]);
    return order;
  }

  findByCustomer(customerId: string): Promise<Order[]> {
    return this.loadWhere("customer_id = $1 ORDER BY placed_at DESC", [customerId]);
  }

  findUnpaidSince(cutoff: Date): Promise<Order[]> {
    return this.loadWhere("status = 'pending_payment' AND placed_at < $1", [cutoff]);
  }

  async save(order: Order): Promise<void> {
    await this.db.transaction(async (tx) => {
      const updated = await tx.query<{ id: string }>(
        `INSERT INTO orders (id, customer_id, status, placed_at, tracking_number, version)
         VALUES ($1, $2, $3, $4, $5, $6 + 1)
         ON CONFLICT (id) DO UPDATE
           SET status = EXCLUDED.status, tracking_number = EXCLUDED.tracking_number,
               version = orders.version + 1
           WHERE orders.version = $6
         RETURNING id`,
        [order.id, order.customerId, order.status, order.placedAt, order.trackingNumber, order.version],
      );
      if (updated.length === 0) {
        throw new ConcurrentModificationError(`Order ${order.id} was changed by someone else`);
      }
      await tx.query("DELETE FROM order_lines WHERE order_id = $1", [order.id]);
      for (const line of order.lines) {
        await tx.query(
          "INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
          [order.id, line.sku, line.quantity, line.unitPriceCents],
        );
      }
    });
  }

  // Two queries per call, regardless of how many orders match: no N+1.
  private async loadWhere(condition: string, params: unknown[]): Promise<Order[]> {
    const orderRows = await this.db.query<OrderRow>(`SELECT * FROM orders WHERE ${condition}`, params);
    if (orderRows.length === 0) return [];
    const lineRows = await this.db.query<LineRow>(
      "SELECT * FROM order_lines WHERE order_id = ANY($1)",
      [orderRows.map((r) => r.id)],
    );
    const linesByOrder = Map.groupBy(lineRows, (l) => l.order_id);
    return orderRows.map(
      (r) =>
        new Order(
          r.id,
          r.customer_id,
          (linesByOrder.get(r.id) ?? []).map((l) => ({
            sku: l.sku,
            quantity: l.quantity,
            unitPriceCents: l.unit_price_cents,
          })),
          r.status,
          r.placed_at,
          r.tracking_number,
          r.version,
        ),
    );
  }
}
```

سلاسل `condition` ثوابت خاصة داخل المستودع، لا مدخلات مستدعين أبدًا. ويحتفظ كائن `Order` بالإصدار الذي حُمّل به؛ ويرفع المستودع الإصدار المخزن عند كل حفظ، فيخفق الحفظ التالي لنسخة قديمة. والمستدعي الذي يريد الحفظ مرتين يعيد التحميل أولًا.

للاختبارات، يحترم تطبيق في الذاكرة الواجهة نفسها. ويعيد نسخًا حتى تتصرف الاختبارات كقاعدة البيانات الحقيقية، حيث تغيير كائن محمّل لا يفعل شيئًا حتى `save`:

```typescript
// test/in-memory-order-repository.ts
export class InMemoryOrderRepository implements OrderRepository {
  private readonly orders = new Map<string, Order>();
  private seq = 0;

  nextId(): string { return `order-${++this.seq}`; }
  async findById(id: string) { const o = this.orders.get(id); return o && clone(o); }
  async findByCustomer(customerId: string) {
    return [...this.orders.values()].filter((o) => o.customerId === customerId).map(clone);
  }
  async findUnpaidSince(cutoff: Date) {
    return [...this.orders.values()]
      .filter((o) => o.status === "pending_payment" && o.placedAt < cutoff)
      .map(clone);
  }
  async save(order: Order) { this.orders.set(order.id, clone(order)); }
}

const clone = (o: Order) =>
  new Order(o.id, o.customerId, o.lines.map((l) => ({ ...l })), o.status, o.placedAt, o.trackingNumber, o.version);

// A fast rule test, no database:
const repo = new InMemoryOrderRepository();
const order = new Order(repo.nextId(), "cust-7", [{ sku: "MUG-BLUE-12", quantity: 2, unitPriceCents: 1_800 }],
  "pending_payment", new Date("2026-03-01"));
await repo.save(order);

const fulfillment = new FulfillmentService(repo);
await fulfillment.ship(order.id, "1Z999").catch((e: Error) => console.log(e.message));
// "Order order-1 cannot ship while pending_payment"
console.log(await fulfillment.cancelStaleOrders(new Date("2026-03-10"))); // 1
```

لا تفحص نسخة الذاكرة الإصدارات؛ فاحتفظ بمجموعة اختبارات تكامل صغيرة تشغّل السيناريوهات نفسها على `PostgresOrderRepository` وقاعدة بيانات حقيقية.

## متى تستخدمه

- حين يكون لديك [نموذج النطاق](../نموذج-النطاق/) غني بتجميعات ينبغي أن تعيش قواعد تحميلها وحفظها في مكان واحد.
- حين ينبغي أن يكون منطق العمل قابلًا للاختبار دون قاعدة بيانات، عبر تطبيق في الذاكرة للواجهة نفسها.
- حين يتكرر منطق الاستعلام لتجميعة عبر حالات الاستخدام ويحتاج موطنًا واحدًا مسمّى.
- حين تريد أن يملك النطاق واجهة الاستمرارية حتى تتغير البنية التحتية (ترقية مخطِّط الكائنات العلائقي، أو قاعدة بيانات جديدة، أو ذاكرة مؤقتة مضافة) دون لمس شيفرة العمل.
- حين تخدم عدة آليات تخزين الكائنات نفسها، مثل قاعدة بيانات أساسية مع ذاكرة مؤقتة أو خدمة بعيدة، وينبغي ألا يهتم المستدعون أيها يجيب.

## متى لا تستخدمه

- حين يكون التطبيق في الغالب CRUD (إنشاء، وقراءة، وتحديث، وحذف) على جداول بمنطق نطاق قليل. فـ[بوابة بيانات الجدول](../بوابة-بيانات-الجدول/) أو [السجل النشط](../السجل-النشط/) أبسط، ويضيف المستودع طبقة بلا شيء تخفيه.
- حين تكون جلسة أو سياق مخطِّط الكائنات العلائقي لديك مستودعًا ووحدة عمل مسبقًا، وتغليفه في `Repository<T>` عام رقيق بـ`getAll` و`update` لا يفعل إلا إخفاء ميزات مفيدة. فلا تغلّفه إلا حين تكسب واجهة بشكل النطاق.
- حين تحتاج الشاشات كثيفة القراءة إسقاطات، وربطات، وتجميعات مرنة عبر جداول كثيرة. فاستعلم تلك عبر نموذج قراءة مخصص أو SQL عادي، بروح [فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/)، بدلًا من تحميل تجميعات كاملة.
- حين تحتاج عمليات جماعية («أعد تسعير مليوني منتج»). فتحميل التجميعات واحدة تلو الأخرى عبر واجهة مجموعة الأداة الخاطئة؛ اكتب عبارة قائمة على المجموعات.
- حين لا يوجد حد تجميعة. فالمستودعات لكل جدول، بما فيها الكيانات الفرعية، تقوّض الاتساق الذي يُفترض أن تحميه.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تعبّر شيفرة النطاق عن النية؛ وتعيش تفاصيل الاستمرارية في مكان واحد | طبقة وواجهة أخرى للكتابة والصيانة |
| قواعد العمل قابلة للاختبار بتطبيق في الذاكرة | قد تنحرف المزيفات في الذاكرة عن سلوك قاعدة البيانات (المعاملات، والإصدارات، والترتيب) |
| قواعد تحميل التجميعات وحفظها مركزية ومتسقة | تخفي الواجهة الشبيهة بالمجموعة الكلفة وتدعو استعلامات N+1 |
| يمكن أن تتغير تقنية الاستمرارية خلف واجهة مستقرة | تحميل تجميعات كاملة هدر لشاشات القراءة فقط التي تحتاج حقولًا قليلة |
| يحصل منطق الاستعلام على طرق مسمّاة قابلة لإعادة الاستخدام بلغة النطاق | تتكاثر طرق البحث ما لم تُدخل كائنات استعلام أو مواصفات |
| يملك النطاق الواجهة، فارضًا اتجاه تبعية نظيفًا | كثيرًا ما تضيف المستودعات العامة فوق مخطِّطات الكائنات العلائقية مراسم بمكسب قليل |

التوتر المحوري بين نموذج نطاق نظيف والاستخدام الكامل لقاعدة البيانات. يتيح المستودع لشيفرة العمل التظاهر بأن التجميعات تعيش في الذاكرة، ما يجعل القواعد سهلة القراءة والاختبار. لكن قاعدة البيانات لا تختفي، والتظاهر بأنها اختفت قد ينتج شيفرة بطيئة، خاصة للقراءات. استخدم المستودعات لجانب الكتابة في نطاق غني، حيث تحميل تجميعة كاملة متسقة بالضبط ما تحتاجه، ودع الشاشات كثيفة القراءة تتجاوزها باستعلامات مشكّلة للشاشة.

## ملاحظات التنفيذ

- **مستودع واحد لكل جذر تجميعة.** يُوصل إلى بنود الطلب عبر الطلب، لا عبر `OrderLineRepository`.
- **سمِّ الباحثات بلغة النطاق.** `findUnpaidSince(cutoff)` أفضل من `findByStatusAndPlacedAtLessThan`. وحين تتكاثر الباحثات، اقبل [كائن الاستعلام](../كائن-الاستعلام/) أو [المواصفة](../المواصفة/) في طريقة `matching` واحدة.
- **أعد تجميعات كاملة.** حمّل الكائنات الفرعية بتلهف في عدد ثابت من الاستعلامات، كما يفعل `loadWhere`، أو استخدم [التحميل الكسول](../التحميل-الكسول/) عن قصد مع وعي بكلفته.
- **قرّر موجهًا بالمجموعة أو موجهًا بالاستمرارية.** مع مخطِّط كائنات علائقي يتتبع التغييرات، تبدو المستودعات الموجهة بالمجموعة مع [وحدة العمل](../وحدة-العمل/) طبيعية. ودونه، `save` الصريح أبسط وأصدق.
- **تعامل مع التزامن.** استخدم فحص إصدار متفائلًا، كما أعلاه، أو استراتيجية قفل أخرى حتى لا يفقد مستخدمان يعدّلان التجميعة نفسها تغييرات بعضهما.
- **أبقِ المعاملات في خدمة التطبيق حين تمتد حالة استخدام عبر تجميعات.** يحفظ المستودع تجميعة واحدة؛ وتقرر الخدمة حد المعاملة. وفضّل تغيير تجميعة واحدة لكل معاملة حيث تستطيع.
- **استخدم [خريطة الهوية](../خريطة-الهوية/) إن حُمّلت الكائنات مرارًا في طلب واحد**، حتى ينتج الصف نفسه الكائن نفسه.
- **تجنب تسريب مخطِّط الكائنات العلائقي.** إعادة `IQueryable` أو باني استعلامات مخطِّط من مستودع تعيد الاستمرارية إلى يدي النطاق.
- **شغّل اختبارات العقد على كل تطبيق.** تلتقط مجموعة الاختبارات نفسها، معلَّمةً بالمستودع، الانحراف بين المزيف في الذاكرة والمخزن الحقيقي.

## استخدامات معروفة

- يولّد Spring Data تطبيقات المستودعات من واجهات مثل `CrudRepository` ويدعم طرق الاستعلام المشتقة، والاستعلام بالمثال، والمواصفات.
- يستخدم دليل معمارية الخدمات المصغرة لـ.NET من Microsoft (eShopOnContainers) مستودعًا واحدًا لكل تجميعة فوق Entity Framework Core، مدموجًا بوحدة عمل.
- يوفّر Doctrine ORM لـPHP مستودعات الكيانات الطريقةَ القياسية لإيجاد الكيانات.
- يكشف TypeORM `Repository` لكل كيان، وتغلّفه تطبيقات Node.js كثيرة في مستودعات خاصة بالنطاق.

## أنماط ذات صلة

- [مُخطِّط البيانات](../مُخطِّط-البيانات/): الطبقة التي يفوّض إليها المستودع عادةً؛ ينقل المخطِّط البيانات، ويقدّم المستودع مجموعة للنطاق.
- [كائن الاستعلام](../كائن-الاستعلام/): طريقة لتمرير المعايير إلى مستودع بدلًا من إضافة باحث لكل سؤال.
- [المواصفة](../المواصفة/): قواعد عمل كائناتٍ يستطيع المستودع قبولها معاييرَ اختيار.
- [وحدة العمل](../وحدة-العمل/): تتتبع التغييرات على الكائنات المسترجعة من المستودعات وتثبّتها معًا.
- [التجميعة](../التجميعة/): حد الاتساق الذي يقرر أي الكائنات تحصل على مستودع.
- [بوابة بيانات الجدول](../بوابة-بيانات-الجدول/): كائن وصول إلى البيانات بشكل الجدول يعيد صفوفًا؛ ويعيد المستودع كائنات نطاق ويتحدث لغة النطاق.
- [طبقة الخدمة](../طبقة-الخدمة/): العميل المعتاد للمستودعات، تنسّق حالات الاستخدام والمعاملات.
- [خريطة الهوية](../خريطة-الهوية/): تضمن تحميل كل سجل في كائن واحد لكل جلسة، كثيرًا ما تُستخدم داخل المستودعات.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. مدخل الفهرس الأصلي، مع Edward Hieatt وRob Mee. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Repository»، Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/repository.html>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. يقدّم الفصل 6 المستودعات بجانب التجميعات والمصانع. <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013. يقارن الفصل 12 المستودعات الموجهة بالمجموعة والموجهة بالاستمرارية. <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Jimmy Nilsson، *Applying Domain-Driven Design and Patterns: With Examples in C# and .NET*، Addison-Wesley، 2006.
- Microsoft، «Designing the infrastructure persistence layer»، .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-design>
- مرجع Spring Data Commons، «Core concepts» للمستودعات. <https://docs.spring.io/spring-data/commons/reference/repositories/core-concepts.html>
- Martin Fowler، «DDD_Aggregate»، martinfowler.com bliki. <https://martinfowler.com/bliki/DDD_Aggregate.html>
