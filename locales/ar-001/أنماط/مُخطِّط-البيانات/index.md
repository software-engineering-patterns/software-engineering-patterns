---
title: مُخطِّط البيانات
slug: مُخطِّط-البيانات
category: enterprise-application
kind: pattern
summary: طبقة من كائنات المخطِّط تنقل البيانات بين كائنات النطاق وقاعدة البيانات مع إبقاء كلٍّ منهما غير مدرك للآخر.
aliases:
  - مُخطِّط البيانات
  - Data Mapper
tags:
  - persistence
  - object-relational-mapping
  - databases
  - orm
  - layering
related:
  - السجل-النشط
  - المستودع
  - وحدة-العمل
  - خريطة-الهوية
  - نموذج-النطاق
  - تخطيط-البيانات-الوصفية
  - المُخطِّط
  - بوابة-بيانات-الجدول
---
# مُخطِّط البيانات

## ملخص

مخطِّط البيانات كائن منفصل مهمته الوحيدة نقل البيانات بين كائنات النطاق في الذاكرة وجداول قاعدة البيانات. تحتوي كائنات النطاق منطق العمل ولا تعرف شيئًا عن SQL؛ ولا يعرف مخطط قاعدة البيانات شيئًا عن الكائنات؛ ويترجم المخطِّط بين الاثنين. ويكلّف شيفرة أكثر من وضع الاستمرارية على الكائنات نفسها، وفي المقابل يتيح لنموذج النطاق والمخطط أن يتخذ كلٌّ منهما الشكل الذي يناسبه.

## الغرض

فصل نموذج الكائنات في الذاكرة عن مخطط قاعدة البيانات، حتى يتطور كلٌّ منهما باستقلال ويمكن كتابة منطق النطاق واختباره دون أي معرفة بالاستمرارية.

## المشكلة

تجاوز نطاق الطلبات لديك جداوله. للطلب بنود؛ ولكل بند SKU (وحدة حفظ المخزون)، وكمية، وسعر وحدة؛ والأسعار قيم مالية بعملة، لا أرقام مجردة أبدًا؛ ويُشتق إجمالي الطلب من بنوده؛ ويفرض تقديم الطلب قواعد تنظر إلى البنود كلها معًا. وفي الشيفرة تريد كائن `Order` يحمل قائمة من كائنات `OrderLine` ويستخدم [كائن القيمة](../كائن-القيمة/) `Money`.

في الأثناء، لقاعدة البيانات جدول `orders` وجدول `order_lines`، والأسعار مخزنة عمودين (`unit_price_cents` و`currency`)، وعمود موضع لإبقاء البنود مرتبة. وتقرأ مهام تقارير أخرى الجداول نفسها، فلا تستطيع إعادة تشكيلها لتناسب أصنافك.

مع [السجل النشط](../السجل-النشط/)، يجب أن يعكس كل صنف جدولًا، فلا يمكن أن يوجد `Money` كائنًا حقيقيًا، ولا يستطيع `Order` ببساطة امتلاك بنوده، ويحتاج كل اختبار لقاعدة «الطلب يحتاج إلى بند واحد على الأقل» إلى قاعدة بيانات. لم تعد الأشكال متطابقة. وعدم التطابق هذا بين رسوم الكائنات ومجموعات الصفوف هو [عدم التوافق بين الكائنات والنموذج العلائقي](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch)، وتحتاج إلى مكان لحله ليس داخل كائنات النطاق.

## السياق والقوى المؤثرة

- **منطق النطاق الغني يستحق كائنات عادية.** ينبغي أن تكون قواعد الطلبات قابلة للتعبير بأصناف، ومجموعات، وكائنات قيمة عادية، وقابلة للاختبار في أجزاء من الثانية.
- **للمخطط قيوده الخاصة.** يشكّل التطبيع، والأعمدة الموروثة، وحاجات التقارير، والمستهلكون الآخرون لقاعدة البيانات نفسها الجداول.
- **الترجمة عمل حقيقي.** يجب أن يحدث تقسيم كائنات القيمة إلى أعمدة، وتجميع المجموعات الفرعية، وتحويل الأنواع في مكان ما.
- **طبقات أكثر تعني شيفرة أكثر.** مخطِّط لكل تجميعة أكثر للكتابة والصيانة من طرق على الكائنات.
- **شواغل الاستمرارية لا تختفي.** ما زال يجب التعامل مع تتبع التغييرات، والهوية، والتحميل الكسول، والمعاملات، الآن خارج الكائنات.
- **ينبغي أن تشير التبعيات إلى الداخل.** ينبغي ألا تستورد شيفرة العمل شيفرة قاعدة البيانات؛ ويجوز لطبقة الاستمرارية الاعتماد على النطاق، لا العكس.

## الحل

أدخل مخطِّطًا لكل صنف نطاق أو [التجميعة](../التجميعة/). المخطِّط:

- **يحمّل**: يشغّل الاستعلامات، ويقرأ الصفوف، ويبني كائنات نطاق مكتملة التشكيل، بما فيها المجموعات الفرعية وكائنات القيمة.
- **يحفظ**: يقرأ حالة كائن نطاق ويكتبها إدراجات، وتحديثات، وحذوفات عبر أي عدد من الجداول يمتد عليها.
- **يبحث**: يقدّم طرق استعلام مثل `findById` أو `findPlacedBetween` تعيد كائنات نطاق، لا صفوفًا.

المشاركون:

- **كائنات النطاق**: أصناف عادية بحالة وسلوك، دون إشارة إلى المخطِّط أو قاعدة البيانات. تحتاج إلى طريقة لإعادة بنائها من الحالة المخزنة دون تشغيل قواعد الإنشاء مجددًا، مثل مصنع `reconstitute`.
- **مخطِّط البيانات**: المترجم. يعتمد على أصناف النطاق وقاعدة البيانات كليهما، ولا يعتمد عليه أيٌّ منهما.
- **قاعدة البيانات**: الجداول، والاتصال، والمعاملات.
- **الأنماط الداعمة**، التي تضيفها أغلب المخطِّطات الحقيقية: [خريطة الهوية](../خريطة-الهوية/) حتى لا يُحمّل كل صف إلا مرة لكل جلسة، و[وحدة العمل](../وحدة-العمل/) لتتبع ما تغير وكتابته في معاملة واحدة، و[التحميل الكسول](../التحميل-الكسول/) للارتباطات، و[حقل الهوية](../حقل-الهوية/) لربط كل كائن بصفه.

الفرق عن جيرانه يستحق التوضيح. تخفي [بوابة بيانات الجدول](../بوابة-بيانات-الجدول/) أو [بوابة بيانات الصف](../بوابة-بيانات-الصف/) أيضًا SQL، لكنها تعيد سجلات بشكل الجدول، وما زال المستدعي يبني كائنات النطاق منها. ويعيد مخطِّط البيانات كائنات نطاق. ويجلس [المستودع](../المستودع/) مستوى أعلى: يقدّم واجهة شبيهة بالمجموعة بمصطلحات النطاق («كل الطلبات المتأخرة») ويُطبَّق عادةً بمخطِّط بيانات واحد أو أكثر تحته. ومخطِّط البيانات تخصيص لنمط [المُخطِّط](../المُخطِّط/) العام، الذي يربط أي نظامين فرعيين يجب أن يبقيا جاهلين أحدهما بالآخر.

## البنية

```mermaid
classDiagram
    class Order {
        +id: string
        +customerId: string
        +lines: OrderLine[]
        +total: Money
        +addLine(sku, price, qty)
        +place(now)
        +reconstitute(state)$ Order
    }
    class OrderLine {
        +sku: string
        +unitPrice: Money
        +quantity: number
    }
    class OrderMapper {
        +findById(id) Order
        +save(order)
        -toDomain(orderRow, lineRows) Order
    }
    class Database {
        +query(sql, params)
        +transaction(work)
    }
    Order *-- OrderLine
    OrderMapper ..> Order : builds and reads
    OrderMapper --> Database : SQL
```

يطلب التطبيق من المخطِّط طلبًا. يستعلم المخطِّط `orders` و`order_lines`، ثم يستدعي `Order.reconstitute` لإعادة بناء رسم الكائنات. ويستدعي التطبيق طرق النطاق على الطلب، التي لا تلمس قاعدة البيانات أبدًا. وحين ينتهي، يسلّم الطلب عائدًا إلى `save` الخاص بالمخطِّط، الذي يكتب صف الطلب وبنوده في معاملة واحدة. وتشير الأسهم من المخطِّط إلى النطاق وقاعدة البيانات، لا من النطاق إلى الخارج أبدًا.

## مثال

لا تستورد وحدة النطاق شيئًا من الاستمرارية.

```typescript
// domain/order.ts
export class Money {
  constructor(readonly cents: number, readonly currency: string) {
    if (!Number.isInteger(cents)) throw new Error("Money must be whole cents");
  }
  static zero(currency: string): Money {
    return new Money(0, currency);
  }
  add(other: Money): Money {
    if (other.currency !== this.currency) throw new Error("Currency mismatch");
    return new Money(this.cents + other.cents, this.currency);
  }
  times(quantity: number): Money {
    return new Money(this.cents * quantity, this.currency);
  }
}

export class OrderLine {
  constructor(readonly sku: string, readonly unitPrice: Money, readonly quantity: number) {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Quantity must be positive");
  }
  get total(): Money {
    return this.unitPrice.times(this.quantity);
  }
}

export type OrderStatus = "draft" | "placed";

export interface OrderState {
  id: string;
  customerId: string;
  currency: string;
  status: OrderStatus;
  placedAt: Date | null;
  lines: OrderLine[];
}

export class Order {
  private constructor(private state: OrderState) {}

  static create(customerId: string, currency: string): Order {
    return new Order({ id: crypto.randomUUID(), customerId, currency, status: "draft", placedAt: null, lines: [] });
  }

  // For mappers only: rebuild from storage without re-running creation rules.
  static reconstitute(state: OrderState): Order {
    return new Order({ ...state, lines: [...state.lines] });
  }

  get id(): string { return this.state.id; }
  get customerId(): string { return this.state.customerId; }
  get currency(): string { return this.state.currency; }
  get status(): OrderStatus { return this.state.status; }
  get placedAt(): Date | null { return this.state.placedAt; }
  get lines(): readonly OrderLine[] { return this.state.lines; }

  get total(): Money {
    return this.state.lines.reduce((sum, line) => sum.add(line.total), Money.zero(this.currency));
  }

  addLine(sku: string, unitPrice: Money, quantity: number): void {
    if (this.status !== "draft") throw new Error("Order is no longer editable");
    if (unitPrice.currency !== this.currency) throw new Error("Currency mismatch");
    this.state.lines.push(new OrderLine(sku, unitPrice, quantity));
  }

  place(now: Date): void {
    if (this.status !== "draft") throw new Error("Order already placed");
    if (this.state.lines.length === 0) throw new Error("Order has no lines");
    this.state.status = "placed";
    this.state.placedAt = now;
  }
}
```

يعيش المخطِّط في طبقة الاستمرارية ويعرف الجانبين.

```typescript
// persistence/order-mapper.ts
import { Money, Order, OrderLine, type OrderStatus } from "../domain/order";

export interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Database) => Promise<T>): Promise<T>;
}

interface OrderRow {
  id: string;
  customer_id: string;
  currency: string;
  status: OrderStatus;
  placed_at: Date | null;
}

interface OrderLineRow {
  sku: string;
  unit_price_cents: number;
  currency: string;
  quantity: number;
}

export class OrderMapper {
  constructor(private readonly db: Database) {}

  async findById(id: string): Promise<Order | null> {
    const [orderRow] = await this.db.query<OrderRow>(
      "SELECT id, customer_id, currency, status, placed_at FROM orders WHERE id = $1",
      [id],
    );
    if (!orderRow) return null;
    const lineRows = await this.db.query<OrderLineRow>(
      "SELECT sku, unit_price_cents, currency, quantity FROM order_lines WHERE order_id = $1 ORDER BY position",
      [id],
    );
    return this.toDomain(orderRow, lineRows);
  }

  async save(order: Order): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO orders (id, customer_id, currency, status, placed_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, placed_at = EXCLUDED.placed_at`,
        [order.id, order.customerId, order.currency, order.status, order.placedAt],
      );
      // Lines are owned by the order, so replace them wholesale.
      await tx.query("DELETE FROM order_lines WHERE order_id = $1", [order.id]);
      for (const [position, line] of order.lines.entries()) {
        await tx.query(
          "INSERT INTO order_lines (order_id, position, sku, unit_price_cents, currency, quantity) " +
            "VALUES ($1, $2, $3, $4, $5, $6)",
          [order.id, position, line.sku, line.unitPrice.cents, line.unitPrice.currency, line.quantity],
        );
      }
    });
  }

  private toDomain(row: OrderRow, lineRows: OrderLineRow[]): Order {
    return Order.reconstitute({
      id: row.id,
      customerId: row.customer_id,
      currency: row.currency,
      status: row.status,
      placedAt: row.placed_at,
      lines: lineRows.map(
        (l) => new OrderLine(l.sku, new Money(l.unit_price_cents, l.currency), l.quantity),
      ),
    });
  }
}
```

تربط خدمة تطبيق بينهما، ولا يحتاج اختبار وحدة للنطاق إلى قاعدة بيانات إطلاقًا:

```typescript
async function placeOrder(mapper: OrderMapper, orderId: string): Promise<void> {
  const order = await mapper.findById(orderId);
  if (!order) throw new Error(`Order ${orderId} not found`);
  order.place(new Date());
  await mapper.save(order);
}

// In a test: pure domain, no mapper, no SQL.
const order = Order.create("cust-17", "USD");
order.addLine("SKU-RED-MUG", new Money(1_250, "USD"), 2);
order.place(new Date("2026-03-01T10:00:00Z"));
console.assert(order.total.cents === 2_500);
```

حذف البنود وإعادة إدراجها يُبقي المخطِّط قصيرًا. وسيقارن مخطِّط إنتاج عادةً البنود، أو يعتمد على [وحدة العمل](../وحدة-العمل/) تعرف بالضبط أيها تغير.

## متى تستخدمه

- حين يكون نموذج النطاق غنيًا بما يكفي لأن يختلف شكله عن المخطط: كائنات قيمة، وتجميعات بمجموعات فرعية، ووراثة، أو حالة محسوبة.
- حين تريد اختبار قواعد العمل وحدويًا بسرعة ودون قاعدة بيانات.
- حين يكون المخطط مشتركًا، أو موروثًا، أو مضبوطًا لمستهلكين آخرين، ويجب ألا تكون كائناتك رهينة له.
- حين تتبع معمارية طبقية أو سداسية يجب ألا يعتمد فيها النطاق على البنية التحتية.
- حين تستخدم مكتبة ربط كائنات علائقي (ORM) تطبّق النمط مسبقًا، فتُدفع كلفة الطبقة الإضافية في الغالب عنك.

## متى لا تستخدمه

- حين تتطابق الكائنات والجداول واحدًا لواحد ويكون المنطق رقيقًا. فـ[السجل النشط](../السجل-النشط/) يمنحك النتيجة نفسها بجزء من الشيفرة.
- حين لا يوجد نموذج نطاق إطلاقًا، بل تقارير أو خطوط بيانات فقط. فاستخدم SQL مباشرة، أو [بوابة بيانات الجدول](../بوابة-بيانات-الجدول/).
- حين يكون الفريق صغيرًا، والموعد النهائي قصيرًا، ولن يصون أحد طبقة ربط مكتوبة يدويًا. فمخطِّط بيانات نصف مبني أسوأ من سجل نشط نظيف.
- حين تحتاج القراءات الحرجة للأداء إلى SQL مضبوط يدويًا يعيد بالضبط ما تعرضه الشاشة. فنماذج القراءة التي تتخطى النطاق كليًا (انظر [فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/)) تناسب أكثر.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| كائنات النطاق عادية، ومركّزة، وقابلة للاختبار دون قاعدة بيانات | طبقة شيفرة إضافية، كثيرًا مخطِّط واحد لكل تجميعة |
| يتطور نموذج الكائنات والمخطط باستقلال | شيفرة الربط متكررة ومصدر لأخطاء دقيقة |
| لا يعتمد النطاق على البنية التحتية | يُجهد التغليف: تحتاج المخطِّطات إلى قراءة الحالة الخاصة وإعادة بنائها |
| يستطيع ربط مخططات محرجة أو موروثة | تحتاج التطبيقات الحقيقية إلى خرائط هوية، ووحدات عمل، وتحميل كسول |
| يمكن أن تتغير تقنية الاستمرارية خلف المخطِّط | أصعب استدلالًا على أي SQL يعمل متى، خاصة مع مخطِّط كائنات علائقي |

التوتر المحوري بين الاستقلال والكلفة. يشتري لك مخطِّط البيانات نموذج نطاق لا يدين بشيء لقاعدة البيانات، ويؤتي ذلك الاستقلال ثماره بالضبط حين يكون النطاق معقدًا وطويل العمر. وللتطبيقات البسيطة، الاستقلال نفسه عبء: تدفع ثمن الترجمة بين شكلين كانا متطابقين طوال الوقت. وتوتر ثانٍ أهدأ هو التغليف. يجب أن يقرأ المخطِّط كل حقل ويعيد بناء الكائنات دون تشغيل قواعد العمل في المُنشئات، فتحتاج إلى باب خلفي متعمد مثل `reconstitute`، أو تذكار، أو الانعكاس. اختر واحدًا، ووثّقه، وأبقه خارج شيفرة التطبيق.

## ملاحظات التنفيذ

- **اربط التجميعات، لا الجداول.** اكتب مخطِّطًا واحدًا لكل جذر تجميعة ودعه يعالج الجداول الفرعية. فربط `order_lines` منفصلًا يدعو إلى حفظ جزئي.
- **امنح النطاق مسار إعادة تكوين.** يتجنب مصنع ساكن يقبل الحالة المخزنة، أو [التذكار](../التذكار/)، تشغيل قواعد الإنشاء (مثل «تبدأ الطلبات الجديدة مسودات») على البيانات المحمّلة.
- **أضف خريطة هوية مبكرًا.** دونها، يعطي تحميل الطلب نفسه مرتين كائنين وكتابات متعارضة لاحقًا.
- **فضّل الربط المولَّد للنماذج الكبيرة.** المخطِّطات المكتوبة يدويًا واضحة لحفنة من الأصناف؛ وبعد ذلك، استخدم [تخطيط البيانات الوصفية](../تخطيط-البيانات-الوصفية/) عبر مخطِّط كائنات علائقي أو مولّد شيفرة.
- **كن صريحًا في التحميل.** قرّر لكل استعلام هل تُحمّل الارتباطات بتلهف أم عبر [التحميل الكسول](../التحميل-الكسول/)، واختبر شاشات القوائم بحثًا عن استعلامات N+1.
- **اختبر المخطِّطات على قاعدة بيانات حقيقية.** تلتقط اختبارات الذهاب والإياب (احفظ، وحمّل، وقارن) خلط الأعمدة الذي لا تستطيعه فحوص الأنواع.

## استخدامات معروفة

- يربط Hibernate وJakarta Persistence API (JPA) في Java أصناف الكيانات العادية عبر مدير كيانات، يعمل مخطِّطًا، وخريطة هوية، ووحدة عمل.
- يربط Entity Framework Core في .NET الأصناف العادية عبر `DbContext`.
- يربط ORM في SQLAlchemy لـPython الأصناف العادية بالجداول ويُبقيها خالية من طرق الاستمرارية.
- Doctrine ORM لـPHP مخطِّط بيانات صريح، على النقيض من Eloquent بأسلوب السجل النشط في Laravel.
- يدعم TypeORM وMikroORM لـTypeScript أسلوب مخطِّط البيانات عبر المستودعات ومدير الكيانات.

## أنماط ذات صلة

- [السجل النشط](../السجل-النشط/): البديل الرئيسي، يضع الاستمرارية على كائن النطاق؛ أبسط حين تتطابق الأشكال.
- [المستودع](../المستودع/): واجهة شبيهة بالمجموعة موجهة للنطاق تُبنى عادةً فوق مخطِّطات البيانات.
- [وحدة العمل](../وحدة-العمل/): تتتبع الكائنات المتغيرة حتى تكتبها المخطِّطات في معاملة واحدة.
- [خريطة الهوية](../خريطة-الهوية/): تضمن أن يصبح كل صف كائنًا واحدًا بالضبط لكل جلسة.
- [التحميل الكسول](../التحميل-الكسول/): يتيح للمخطِّطات تأجيل تحميل الارتباطات حتى تُستخدم.
- [تخطيط البيانات الوصفية](../تخطيط-البيانات-الوصفية/): يصف الربط بيانات حتى تحل المخطِّطات العامة محل المكتوبة يدويًا.
- [نموذج النطاق](../نموذج-النطاق/): نوع نموذج الكائنات الذي يبرر مخطِّط بيانات.
- [المُخطِّط](../المُخطِّط/): النمط العام الذي يمثّل مخطِّط البيانات حالته الخاصة بالاستمرارية.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. يعرّف الفصل 10 مخطِّط البيانات؛ ويتناول الفصلان 11 و12 الأنماط السلوكية والبنيوية التي تدعمه. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Data Mapper»، Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/dataMapper.html>
- Martin Fowler، «OrmHate»، martinfowler.com، 2012. <https://martinfowler.com/bliki/OrmHate.html>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. التجميعات والمستودعات بوصفها الحدود التي يخدمها المخطِّط. <https://www.domainlanguage.com/ddd/>
- Harry Percival وBob Gregory، *Architecture Patterns with Python*، O'Reilly Media، 2020. يعكس الفصل 2 تبعية مخطِّط الكائنات العلائقي حتى يبقى النطاق جاهلًا بالاستمرارية. <https://www.cosmicpython.com/book/chapter_02_repository.html>
- توثيق SQLAlchemy، «ORM Mapped Class Overview». <https://docs.sqlalchemy.org/en/20/orm/mapping_styles.html>
- Microsoft، «Design the infrastructure persistence layer»، .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-design>
- توثيق TypeORM، «Active Record vs Data Mapper». <https://typeorm.io/docs/guides/active-record-data-mapper/>
- ويكيبيديا، «Data mapper pattern». <https://en.wikipedia.org/wiki/Data_mapper_pattern>
