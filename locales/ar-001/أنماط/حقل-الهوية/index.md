---
title: حقل الهوية
slug: حقل-الهوية
category: enterprise-application
kind: pattern
summary: خزّن المفتاح الأساسي من قاعدة البيانات داخل كل كائن في الذاكرة، حتى يعرف الكائن دائمًا إلى أي صف ينتمي.
aliases:
  - حقل الهوية
  - حقل المفتاح الأساسي
  - Identity Field
  - Primary Key Field
tags:
  - persistence
  - object-relational-mapping
  - identity
  - databases
  - orm
related:
  - خريطة-الهوية
  - تخطيط-المفتاح-الأجنبي
  - الكيان
  - كائن-القيمة
  - القيمة-المضمّنة
  - مُخطِّط-البيانات
  - النوع-الأعلى-للطبقة
  - وحدة-العمل
---
# حقل الهوية

## ملخص

حقل الهوية حقل على كائن نطاق يحمل [المفتاح الأساسي](https://en.wikipedia.org/wiki/Primary_key) لصف قاعدة البيانات الذي جاء منه الكائن أو سيُحفظ فيه. وهو الجسر بين مفهومي الهوية: هوية الإشارة في الذاكرة وهوية المفتاح في قاعدة البيانات. والنمط صغير جدًا؛ والقرارات حوله (أي مفتاح، وأي نوع، ومن يولّده، ومتى) تشكّل بقية طبقة الاستمرارية لديك.

## أسماء أخرى

حقل المفتاح الأساسي. وتسمّيه مكتبات ربط الكائنات العلائقي (ORM) عادةً «خاصية المعرّف» أو «خاصية المفتاح».

## الغرض

ترك كل كائن مستمر يحمل معلومات كافية لإيجاد صفه، وتحديثه، والإشارة إليه، حتى يكون حفظ الكائنات، وتحميلها، وربطها خاليًا من الالتباس.

## المشكلة

يُعرَّف الكائن في الذاكرة بإشارته: إما أن يشير متغيران إلى الكائن نفسه أو لا. ويُعرَّف الصف في قاعدة بيانات علائقية بمفتاحه. وحين تحمّل صفًا في كائن، وتغيّر الكائن، وتحفظه، يجب أن يعرف الحفظ أي صف يحدّث. وحين يشير طلب إلى عميل في الذاكرة، يجب أن يعرف حفظ الطلب أي مفتاح يكتب في `orders.customer_id`. ودون تخزين المفتاح في مكان ما، لا يملك شيفرة الاستمرارية ما تستند إليه.

تخزينه سهل. واختياره ليس كذلك. فكّر في متجر جعل مفتاح العملاء عنوان البريد الإلكتروني لأن «البريد الإلكتروني فريد». ثم يغيّر عميل بريده. فيجب تحديث كل طلب، وجلسة، ومراجعة، وحدث تحليلات خزّن البريد القديم، والتصدير إلى نظام المستودع استخدم القديم مسبقًا. أو فكّر في متجر يعتمد على قاعدة البيانات لتوليد المفاتيح عند الإدراج: الطلب المنشأ في الذاكرة ليس له معرّف حتى يُحفظ، فلا يمكن وضعه في [خريطة الهوية](../خريطة-الهوية/)، ولا يمكن أن تشير إليه بنود الطلب المنشأة معه، ولا تستطيع الواجهة البرمجية إعادة معرّفه إلا بعد رحلة.

## السياق والقوى المؤثرة

- **تحتاج الصفوف إلى مفاتيح مستقرة.** المفتاح الذي يتغير يفرض تحديثات متتالية في كل جدول ونظام يشير إليه.
- **المفاتيح ذات المعنى مغرية.** أرقام الطلبات، وعناوين البريد، ورموز المنتجات تبدو فريدة مسبقًا، لكن معنى العمل يميل إلى التغير.
- **يجب أن يحدث التوليد في مكان ما.** قاعدة البيانات (الزيادة التلقائية، والتسلسلات)، أو التطبيق ([المعرّفات الفريدة عالميًا](https://en.wikipedia.org/wiki/Universally_unique_identifier)، أو UUID)، أو مخطط هجين.
- **تحتاج الكائنات الجديدة إلى هوية مبكرًا.** تعمل [وحدة العمل](../وحدة-العمل/) وخريطة الهوية أفضل حين توجد المعرّفات قبل الإدراج.
- **حجم المفتاح وترتيبه يؤثران في الأداء.** تجزّئ المفاتيح العشوائية ذات 128 بتًا فهارس B-tree؛ والأعداد الصحيحة المتسلسلة ذات 64 بتًا مضغوطة لكنها تكشف أعداد الصفوف وتحتاج إلى تنسيق.
- **لبعض الجداول مفاتيح مركّبة.** كثيرًا ما تُفهرس جداول الربط والصفوف التابعة بعمودين أو أكثر.

## الحل

أضف حقلًا إلى كل صنف مستمر يحمل المفتاح الأساسي للصف. يقرأه المخطِّط عند التحميل، ويكتبه عند الإدراج، ويستخدمه في عبارة `WHERE` عند التحديث أو الحذف. ثم اتخذ أربعة قرارات عن قصد:

1. **مفتاح ذو معنى أو بلا معنى.** يحمل [المفتاح الطبيعي](https://en.wikipedia.org/wiki/Natural_key) معنى عمل (بريد إلكتروني، أو ISBN). وليس لـ[المفتاح البديل](https://en.wikipedia.org/wiki/Surrogate_key) أي معنى ولا يوجد إلا لتعريف الصف. فضّل المفاتيح البديلة للهوية وافرض التفرد الطبيعي بقيود تفرد منفصلة، حتى تتغير بيانات العمل دون لمس الهوية.
2. **مفتاح بسيط أو مركّب.** العمود الواحد أسهل للمخطِّطات، وخرائط الهوية، والمفاتيح الأجنبية. وتناسب المفاتيح المركّبة جداول الربط والصفوف التي لا توجد إلا داخل أب، مثل بند الطلب 3 من الطلب 42؛ مثّلها بكائن مفتاح صغير.
3. **نوع المفتاح.** الأعداد الصحيحة ذات 64 بتًا مضغوطة وسريعة. ويمكن توليد UUID في أي مكان دون تنسيق. وتحتفظ UUID المرتبة زمنيًا (الإصدار 7 في RFC 9562) بأغلب محلية الفهرس للأعداد الصحيحة.
4. **من يولّده، ومتى.** تصل المفاتيح المولَّدة في قاعدة البيانات بعد الإدراج فقط. وتوجد المفاتيح المولَّدة في التطبيق منذ الإنشاء. و[خوارزمية Hi/Lo](https://en.wikipedia.org/wiki/Hi/Lo_algorithm) هجين: يحجز التطبيق كتلة من الأعداد الصحيحة من قاعدة البيانات ويوزعها محليًا.

المشاركون:

- **الكيان**: كائن النطاق ذو حقل الهوية. وبمصطلحات التصميم الموجه بالنطاق، هذا ما يجعله [الكيان](../الكيان/) لا [كائن القيمة](../كائن-القيمة/).
- **المفتاح**: نوع بدائي، أو نوع موسوم، أو كائن مفتاح للمفاتيح المركّبة.
- **مولّد المفاتيح**: قاعدة البيانات، أو تسلسل، أو دالة UUID، أو مخصِّص hi/lo.
- **المخطِّط**: يقرأ المفتاح ويكتبه ويستخدمه للتحديثات، والحذوفات، وعمليات البحث في خريطة الهوية.

حقل الهوية أساس عدة أنماط مجاورة. يخزّن [تخطيط المفتاح الأجنبي](../تخطيط-المفتاح-الأجنبي/) حقل هوية كائن آخر لتمثيل إشارة. وتفهرس [خريطة الهوية](../خريطة-الهوية/) الكائنات المحمّلة به. و[القيمة المضمّنة](../القيمة-المضمّنة/) الحالة المعاكسة: كائن مخزن في صف مالكه بلا حقل هوية خاص.

## البنية

```mermaid
classDiagram
    class Entity~TId~ {
        <<abstract>>
        +id: TId
        +equals(other) boolean
    }
    class Order {
        +id: OrderId
        +customerId: CustomerId
        +lines: OrderLine[]
    }
    class OrderLine {
        +key: OrderLineKey
        +sku: string
        +quantity: number
    }
    class OrderLineKey {
        +orderId: OrderId
        +lineNo: number
    }
    Entity <|-- Order
    Order *-- OrderLine
    OrderLine --> OrderLineKey
```

يحمل [النوع الأعلى للطبقة](../النوع-الأعلى-للطبقة/) حقل الهوية والمساواة القائمة على الهوية لكل كيان. ويستخدم `Order` مفتاحًا بديلًا بسيطًا مولَّدًا في التطبيق. و`OrderLine` صف تابع بمفتاح مركّب من معرّف أبيه ورقم بند. والحقل `customerId` تخطيط مفتاح أجنبي يشير إلى حقل هوية كيان آخر.

## مثال

تمنع أنواع السلاسل الموسومة تمرير `OrderId` حيث يُتوقع `CustomerId`، بلا كلفة وقت تشغيل. وتُولَّد المفاتيح في التطبيق UUID مرتبة زمنيًا، فيكون لكل كائن معرّفه من لحظة إنشائه.

```typescript
// ids.ts
declare const brand: unique symbol;
type Id<Tag extends string> = string & { readonly [brand]: Tag };

export type OrderId = Id<"Order">;
export type CustomerId = Id<"Customer">;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Time-ordered UUID (version 7, RFC 9562): 48-bit Unix milliseconds, then random bits.
export function uuidv7(nowMs: number = Date.now()): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let ts = BigInt(nowMs);
  for (let i = 5; i >= 0; i--) {
    bytes[i] = Number(ts & 0xffn);
    ts >>= 8n;
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x70; // version 7
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // RFC variant
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function parseId<T extends string>(kind: string, raw: string): T {
  if (!UUID_PATTERN.test(raw)) throw new Error(`Invalid ${kind} id: ${raw}`);
  return raw as T;
}

export const OrderId = {
  next: (): OrderId => uuidv7() as OrderId,
  parse: (raw: string): OrderId => parseId<OrderId>("order", raw),
};

export const CustomerId = {
  parse: (raw: string): CustomerId => parseId<CustomerId>("customer", raw),
};
```

يمنح النوع الأعلى للطبقة كل كيان حقل هويته ومساواة قائمة على الهوية. ولبند الطلب مفتاح مركّب ممثّل بكائن قيمة صغير.

```typescript
// domain.ts
import { OrderId, type CustomerId } from "./ids";

export abstract class Entity<TId> {
  protected constructor(readonly id: TId) {}

  equals(other: Entity<TId>): boolean {
    return other.constructor === this.constructor && this.idEquals(other.id);
  }

  protected idEquals(otherId: TId): boolean {
    return this.id === otherId;
  }
}

export class OrderLineKey {
  constructor(readonly orderId: OrderId, readonly lineNo: number) {}
  equals(other: OrderLineKey): boolean {
    return this.orderId === other.orderId && this.lineNo === other.lineNo;
  }
  toString(): string {
    return `${this.orderId}#${this.lineNo}`; // handy as an identity map key
  }
}

export class OrderLine extends Entity<OrderLineKey> {
  constructor(key: OrderLineKey, readonly sku: string, readonly quantity: number) {
    super(key);
  }
  protected override idEquals(otherId: OrderLineKey): boolean {
    return this.id.equals(otherId);
  }
}

export class Order extends Entity<OrderId> {
  private readonly lines: OrderLine[] = [];

  private constructor(id: OrderId, readonly customerId: CustomerId) {
    super(id);
  }

  static create(customerId: CustomerId): Order {
    return new Order(OrderId.next(), customerId); // id exists before any insert
  }

  static load(id: OrderId, customerId: CustomerId, lines: OrderLine[]): Order {
    const order = new Order(id, customerId);
    order.lines.push(...lines);
    return order;
  }

  addLine(sku: string, quantity: number): OrderLine {
    const line = new OrderLine(new OrderLineKey(this.id, this.lines.length + 1), sku, quantity);
    this.lines.push(line);
    return line;
  }

  get orderLines(): readonly OrderLine[] {
    return this.lines;
  }
}
```

يكتب المخطِّط المفاتيح صراحةً. ولأن المعرّفات موجودة مسبقًا، يمكن إدراج الطلب وبنوده في دفعة واحدة دون قراءة القيم المولَّدة عائدة.

```typescript
// order-mapper.ts
import { CustomerId, OrderId } from "./ids";
import { Order, OrderLine, OrderLineKey } from "./domain";

interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
}

export class OrderMapper {
  constructor(private readonly db: Database) {}

  async insert(order: Order): Promise<void> {
    await this.db.query("INSERT INTO orders (id, customer_id) VALUES ($1, $2)", [order.id, order.customerId]);
    for (const line of order.orderLines) {
      await this.db.query(
        "INSERT INTO order_lines (order_id, line_no, sku, quantity) VALUES ($1, $2, $3, $4)",
        [line.id.orderId, line.id.lineNo, line.sku, line.quantity],
      );
    }
  }

  async findById(id: OrderId): Promise<Order | null> {
    const [row] = await this.db.query<{ customer_id: string }>("SELECT customer_id FROM orders WHERE id = $1", [id]);
    if (!row) return null;
    const lineRows = await this.db.query<{ line_no: number; sku: string; quantity: number }>(
      "SELECT line_no, sku, quantity FROM order_lines WHERE order_id = $1 ORDER BY line_no",
      [id],
    );
    const lines = lineRows.map((l) => new OrderLine(new OrderLineKey(id, l.line_no), l.sku, l.quantity));
    return Order.load(id, CustomerId.parse(row.customer_id), lines);
  }
}

// Usage
async function placeOrder(mapper: OrderMapper, rawCustomerId: string) {
  const order = Order.create(CustomerId.parse(rawCustomerId));
  order.addLine("SKU-BLUE-KETTLE", 1);
  order.addLine("SKU-TEA-SAMPLER", 3);
  await mapper.insert(order);
  return order.id; // known before the insert, safe to return to the client
}
```

جانب المخطط بسيط: `orders.id` مفتاح أساسي من نوع `uuid`، ولـ`order_lines` المفتاح الأساسي المركّب `(order_id, line_no)` مع مفتاح أجنبي إلى `orders`، ويحصل أي معرّف طبيعي مثل رقم الطلب الموجه للعميل على قيد تفرد خاص به.

## متى تستخدمه

- لكل كائن مستمر هو كيان: أي شيء تحدّثه، أو تحذفه، أو تشير إليه بالهوية.
- حين تستخدم [مُخطِّط البيانات](../مُخطِّط-البيانات/) أو [وحدة العمل](../وحدة-العمل/) وتحتاج إلى طريقة موثوقة لمطابقة الكائنات بالصفوف.
- حين تصون [خريطة الهوية](../خريطة-الهوية/)، التي تحتاج مفتاحًا لفهرسة الكائنات.
- حين يُشار إلى الكائنات عبر الجداول، أو الخدمات، أو الروابط، أو الرسائل، ويجب أن تبقى تلك الإشارات صالحة لسنوات.

## متى لا تستخدمه

- لكائنات القيمة مثل المال، أو العناوين، أو نطاقات التواريخ. فهي معرّفة بسماتها؛ خزّنها بـ[القيمة المضمّنة](../القيمة-المضمّنة/) أو [الكائن الكبير المتسلسل](../الكائن-الكبير-المتسلسل/) ولا تمنحها معرّفًا.
- لا تكشف مفتاحًا طبيعيًا ذا معنى حقلَ هوية حين يمكن أن تتغير قيمة العمل (عناوين البريد، وأرقام الهواتف، ورموز المنتجات). أبقه سمة عادية بقيد تفرد.
- لا تستخدم معرّفات أعداد صحيحة متسلسلة في الروابط العامة حين تسرّب حجم العمل أو تتيح تعداد سجلات عملاء آخرين. فاستخدم معرّفًا عامًا عشوائيًا أو معتمًا.
- في نماذج القراءة والتقارير الخالصة التي لا تحدّث الصفوف أبدًا. قد يبقى عمود المعرّف مفيدًا، لكن لا هوية لإدارتها.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| رابط خالٍ من الالتباس بين الكائن والصف للتحديثات والحذوفات | يضع مفهوم قاعدة بيانات في كل كائن نطاق |
| يتيح خرائط الهوية، وتخطيطات المفاتيح الأجنبية، والذاكرات المؤقتة | خيارات المفاتيح السيئة (ذات المعنى، والقابلة للتغير) مكلفة التراجع عنها |
| تمنح المفاتيح المولَّدة في التطبيق الكائنات هوية قبل الإدراج | UUID العشوائية أكبر وقد تجزّئ الفهارس |
| تتيح المفاتيح البديلة لبيانات العمل التغير بحرية | تحتاج المفاتيح البديلة إلى قيود تفرد منفصلة للتفرد الطبيعي |
| تنمذج كائنات المفاتيح المركّبة الصفوف التابعة بأمانة | تعقّد المفاتيح المركّبة المخطِّطات، والمفاتيح الأجنبية، وخرائط الهوية |

التوتر المحوري بين المعنى والاستقرار. المفاتيح التي تعني شيئًا مريحة الآن: مقروءة، وتعمل أيضًا معرّفات عمل، ولا تحتاج مولّدًا. وهي أيضًا تربط الهوية بحقائق عمل تتغير في النهاية. وتكلّف المفاتيح البديلة بلا معنى أكثر قليلًا مقدمًا (مولّد، وقيد تفرد إضافي) ولا تحتاج أبدًا إلى التغير. والتوتر الثاني بين المفاتيح المولَّدة في قاعدة البيانات والمولَّدة في التطبيق: تضمن قاعدة البيانات التفرد بلا تفكير، بينما يحصل التطبيق على الهوية أبكر ويتجنب الرحلات. ولأغلب الأنظمة الجديدة، المفتاح البديل المولَّد في التطبيق والمرتب زمنيًا الافتراضي العملي.

## ملاحظات التنفيذ

- **عامل المعرّفات غير قابلة للتغيير.** اجعل الحقل للقراءة فقط بعد الإنشاء. فتغيير المعرّف كائن جديد.
- **استخدم معرّفات محددة الأنواع.** تلتقط الأنواع الموسومة أو أصناف الأغلفة الصغيرة «مرّرت معرّف عميل حيث ينتمي معرّف طلب» وقت الترجمة.
- **قرّر كيف يُكتشف «الجديد».** مع المفاتيح المولَّدة في قاعدة البيانات، كثيرًا ما يعني المعرّف الفارغ «لم يُدرج بعد». ومع مفاتيح التطبيق، تتبّع الجدة منفصلًا، مثلًا عبر [وحدة العمل](../وحدة-العمل/).
- **انتبه لمحلية الفهرس.** تبعثر UUID العشوائية من الإصدار 4 الإدراجات عبر B-tree؛ وتُبقي المخططات المرتبة زمنيًا مثل UUID الإصدار 7 أو [معرّفات Snowflake](https://en.wikipedia.org/wiki/Snowflake_ID) الإدراجات الحديثة معًا.
- **نطاق تفرد المفتاح.** المفاتيح الفريدة لكل جدول هي القاعدة. والمفاتيح الفريدة عبر قاعدة البيانات كلها (أو النظام) تبسّط خرائط الهوية، وسجلات التدقيق، ودمج البيانات من مصادر متعددة.
- **أبقِ المساواة صادقة.** الكيانان بالنوع والمعرّف نفسيهما هما الكيان نفسه. والكيانات غير المحفوظة ذات المفاتيح المولَّدة في قاعدة البيانات ليس لها معرّف بعد، فقارنها بالإشارة.

## استخدامات معروفة

- يميّز JPA وHibernate حقل الهوية بـ`@Id`، ويدعمان استراتيجيات توليد مثل أعمدة الهوية، والتسلسلات، والمخصِّصات القائمة على الجداول، وينمذجان المفاتيح المركّبة بـ`@EmbeddedId` أو `@IdClass`.
- يعامل Entity Framework Core خاصية اسمها `Id` (أو `<Type>Id`) مفتاحًا بالعرف ويدعم المفاتيح المركّبة واستراتيجيات توليد القيم، بما فيها hi/lo على SQL Server.
- يستخدم Active Record في Ruby on Rails عمود `id` افتراضيًا ويدعم المفاتيح الأساسية المركّبة في الإصدارات الحديثة.
- توفّر PostgreSQL أعمدة الهوية والتسلسلات للمفاتيح المولَّدة في قاعدة البيانات، ونوع `uuid` للمولَّدة في التطبيق.

## أنماط ذات صلة

- [خريطة الهوية](../خريطة-الهوية/): تفهرس الكائنات المحمّلة بحقل الهوية لضمان كائن واحد لكل صف.
- [تخطيط المفتاح الأجنبي](../تخطيط-المفتاح-الأجنبي/): يمثّل إشارة بتخزين حقل هوية كائن آخر.
- [الكيان](../الكيان/): مفهوم التصميم الموجه بالنطاق الذي تطبّقه حقول الهوية في الاستمرارية.
- [كائن القيمة](../كائن-القيمة/): النوع المعاكس من الكائنات، معرّف بالسمات ومخزن بلا حقل هوية.
- [القيمة المضمّنة](../القيمة-المضمّنة/): تربط كائن قيمة في صف مالكه، بلا مفتاح خاص.
- [النوع الأعلى للطبقة](../النوع-الأعلى-للطبقة/): موطن طبيعي لحقل الهوية والمساواة القائمة على الهوية.
- [مُخطِّط البيانات](../مُخطِّط-البيانات/): يقرأ المفتاح ويكتبه ويستخدمه لاستهداف التحديثات والحذوفات.
- [وحدة العمل](../وحدة-العمل/): تستفيد من المفاتيح الموجودة قبل الإدراج، حتى تشير الكائنات الجديدة بعضها إلى بعض.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. يعرّف الفصل 12 حقل الهوية ويناقش المفاتيح ذات المعنى مقابل التي بلا معنى، والمفاتيح المركّبة، وتوليد المفاتيح. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Identity Field»، Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/identityField.html>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. الكيانات والهوية. <https://www.domainlanguage.com/ddd/>
- K. Davis وB. Peabody وP. Leach، «Universally Unique IDentifiers (UUIDs)»، RFC 9562، IETF، 2024. يعرّف UUID الإصدار 7. <https://www.rfc-editor.org/rfc/rfc9562>
- Microsoft، «Keys»، توثيق Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/modeling/keys>
- Microsoft، «Generated Values»، توثيق Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/modeling/generated-properties>
- Hibernate ORM User Guide، أقسام المعرّفات والمولّدات. <https://docs.hibernate.org/orm/current/userguide/html_single/>
- ويكيبيديا، «Surrogate key». <https://en.wikipedia.org/wiki/Surrogate_key>
- ويكيبيديا، «Hi/Lo algorithm». <https://en.wikipedia.org/wiki/Hi/Lo_algorithm>
