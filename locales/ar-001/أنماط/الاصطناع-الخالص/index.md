---
title: الاصطناع الخالص
slug: الاصطناع-الخالص
category: grasp
kind: pattern
summary: اخترع صنفًا لا يمثّل أي مفهوم من المجال حتى تمنحه مسؤولية كانت ستضر بالتماسك أو الاقتران في أي مكان آخر.
aliases:
  - الاصطناع الخالص
  - الصنف المصطنع
  - Pure Fabrication
  - Fabricated Class
tags:
  - grasp
  - responsibility-assignment
  - object-oriented-design
  - cohesion
related:
  - خبير-المعلومات
  - التماسك-العالي
  - الاقتران-المنخفض
  - اللاتوجيه-المباشر
  - المستودع
  - خدمة-النطاق
  - نموذج-النطاق-الهزيل
  - التغيرات-المحمية
---
# الاصطناع الخالص

## ملخص

يقول الاصطناع الخالص إنه حين لا يستطيع أي صنف من مجال المشكلة تولي مسؤولية دون أن يتضخم أو يتشابك، فينبغي أن تختلق صنفًا يستطيع. والصنف الجديد «مصطنع» لأنه لا يقابل شيئًا يسمّيه خبير المجال، و«خالص» لأنه لا يوجد إلا لإبقاء التصميم نظيفًا. والمستودعات، والبوابات، والحاسبات، والمجدولات هي النتائج اليومية.

## أسماء أخرى

الصنف المصطنع (Fabricated Class). لا يستخدم كريغ لارمان، الذي فهرس النمط واحدًا من مبادئ [GRASP](https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)) (General Responsibility Assignment Software Patterns) التسعة، إلا اسم الاصطناع الخالص؛ و«الصنف المصطنع» اختصار شائع في المواد التعليمية.

## الغرض

إسناد مجموعة متماسكة من المسؤوليات إلى صنف اصطناعي للملاءمة حين يكون إعطاؤها لصنف مجال انتهاكًا لـ[التماسك العالي](../التماسك-العالي/) أو [الاقتران المنخفض](../الاقتران-المنخفض/)، حتى تبقى أصناف المجال مركّزة ويبقى العمل التقني قابلًا لإعادة الاستخدام.

## المشكلة

ابدأ من [خبير المعلومات](../خبير-المعلومات/)، قاعدة GRASP الأولى: أعطِ المسؤولية للصنف الذي يملك المعلومات اللازمة للوفاء بها. يعرف `Order` بنوده، وعميله، وحالته، فبتلك القاعدة ينبغي أن يعرف `Order` كيف يحفظ نفسه. فهو يملك كل البيانات.

اتبع القاعدة حرفيًا، وسرعان ما يصير لصنف `Order` في متجر إلكتروني طريقة `save()` تبني SQL، وطريقة ساكنة `load(id)` تحلّل الصفوف، وتبعية على مشغّل قاعدة بيانات، ومعرفة بمخطط جدول `order_lines`. ثم يضيف أحدهم `Customer.save()` و`Product.save()` و`Shipment.save()`، لكلٍّ منها نسخته من معالجة الاتصال، وإعادة المحاولة، ومنطق المعاملات. ويلمس تغيير في عميل قاعدة البيانات كل صنف مجال. ويحتاج اختبار وحدة لقواعد الخصم على `Order` الآن إلى قاعدة بيانات، أو محاكاة لها، لأن الصنف لا يمكن بناؤه دون مشغّله. لقد صار نموذج المجال طبقة استمرارية ببعض قواعد الأعمال المخفية داخلها.

الاستمرارية هي الحالة الكلاسيكية، لكنها ليست الوحيدة. أين يذهب المنطق الذي يخصص رقم الفاتورة التالي دون فجوات؟ يحتاج ذلك إلى تسلسل مشترك عبر كل الفواتير، لا تملكه أي `Invoice` منفردة. وأين تذهب الشيفرة التي تحوّل طلبًا إلى PDF؟ وأين تذهب الخوارزمية التي تجمع بنود الطلب في طرود حسب المستودع والوزن؟ كل إجابة من نموذج المجال قابلة للدفاع على أسس خبير المعلومات ومضرة على كل أساس آخر.

## السياق والقوى المؤثرة

- **يجذب خبير المعلومات المسؤوليات نحو البيانات.** هذه الغريزة صحيحة عادةً، وتنتج كائنات تفعل أشياء بدلًا من أكياس بيانات فقيرة.
- **بعض المسؤوليات تقنية، لا مفاهيمية.** الحفظ، والإرسال، والعرض، والتخزين المؤقت تخص الآلة، لا الأعمال. وخلطها في أصناف المجال يخفض التماسك.
- **يميل العمل التقني إلى العمومية.** الشيفرة التي تربط الكائنات بالصفوف أو تعيد محاولة استدعاء HTTP يمكن أن تخدم أصناف مجال كثيرة. وتكرارها في كلٍّ منها يرفع الاقتران بالبنية التحتية.
- **بعض المسؤوليات تمتد عبر كائنات كثيرة.** تخصيص الأرقام، والجدولة، والتسعير الدفعي تحتاج إلى رؤية لا يملكها أي كائن مجال منفرد.
- **الاختبارات والتغيير تريد أصنافًا صغيرة مركّزة.** الصنف ذو السبب الواحد للتغيير أسهل اختبارًا وأأمن تحريرًا، وهذا [مبدأ المسؤولية الواحدة](../مبدأ-المسؤولية-الواحدة/) بمفردات أخرى.
- **كل صنف مخترع يبعد التصميم عن المجال.** اصطناعات كثيرة جدًا وتُقرأ الشيفرة كقائمة من المديرين والمساعدين بدلًا من نموذج للأعمال.

## الحل

حين يضع خبير المعلومات مسؤولية في صنف مجال ويكون فعل ذلك ضارًا بالتماسك، أو الاقتران، أو إعادة الاستخدام، أنشئ صنفًا جديدًا سبب وجوده الوحيد تلك المسؤولية. سمّه بما يفعله (`OrderRepository` و`InvoiceNumberAllocator` و`ParcelPlanner`)، وامنحه واجهة ضيقة، ودع أصناف المجال تعتمد عليه أو يعالجها هو.

يصوغ لارمان هذا اختيارًا بين نوعين من التفكيك. التفكيك التمثيلي يعكس المجال: يوجد `Order` لأن الأعمال تتحدث عن الطلبات. والتفكيك السلوكي يجمع الشيفرة حسب ما تفعله: يوجد `ParcelPlanner` لأن تخطيط الطرود مهمة متماسكة. وأغلب الكائنات في التصميم الجيد تأتي من النوع الأول. والاصطناع الخالص هو الرخصة لاستخدام النوع الثاني حين يفشل الأول.

المشاركون هم:

- **أصناف المجال**: الكائنات التي تنمذج الأعمال، مثل `Order` و`Customer`. تحتفظ بقواعد الأعمال وتفقد العمل التقني أو العابر.
- **الاصطناع**: الصنف المخترع، مثل `OrderRepository`. يحمل مسؤولية متماسكة واحدة وليس له عادةً نظير في مفردات المجال.
- **العملاء**: حالة الاستخدام أو [المتحكم](../المتحكم/) الذي ينسّق أصناف المجال والاصطناعات للوفاء بطلب.

كثيرًا ما يكون الاصطناع أيضًا [اللاتوجيه المباشر](../اللاتوجيه-المباشر/): وضع مستودع بين المجال وقاعدة البيانات يفصلهما. لكن النمطين يجيبان عن سؤالين مختلفين. يسأل الاصطناع الخالص «من ينبغي أن يقوم بهذا العمل؟» ويجيب «صنف نخترعه». ويسأل اللاتوجيه المباشر «كيف أُبقي هذين الشيئين منفصلين؟» ويجيب «ضع شيئًا بينهما». وكثير من الاصطناعات يخدم الغرضين، وكثير من الوسطاء اصطناعات، لكن لا أحدهما يضمن الآخر.

## البنية

```mermaid
classDiagram
    class ConfirmOrder {
        +execute(orderId) Promise~string~
    }
    class Order {
        +addLine(product, qty)
        +totalCents() number
        +confirm(invoiceNumber)
    }
    class OrderRepository {
        <<interface>>
        +findById(id) Promise~Order~
        +save(order) Promise~void~
    }
    class SqlOrderRepository {
        +findById(id) Promise~Order~
        +save(order) Promise~void~
    }
    class InvoiceNumberAllocator {
        +next(year) Promise~string~
    }
    ConfirmOrder --> Order : confirms
    ConfirmOrder --> OrderRepository : loads and saves through
    ConfirmOrder --> InvoiceNumberAllocator : asks for a number
    OrderRepository <|.. SqlOrderRepository
    SqlOrderRepository ..> Order : maps to rows
```

`ConfirmOrder` هي حالة الاستخدام. تطلب من `Order` تطبيق قواعد الأعمال، وهو الخبير فيها. وتسلّم الاستمرارية إلى `OrderRepository` وتخصيص الأرقام إلى `InvoiceNumberAllocator`، صنفين لن يتعرف عليهما أحد في قسم المبيعات. وليس لـ`Order` سهم إلى أي منهما: لا يعرف أنه مخزّن، ولا يعرف كيف تُختار الأرقام.

## مثال

يحتفظ صنف المجال بقواعده ولا شيء غيرها:

```typescript
type OrderStatus = "draft" | "confirmed" | "canceled";

interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

class Order {
  #lines: OrderLine[] = [];
  #status: OrderStatus = "draft";
  #invoiceNumber: string | null = null;

  constructor(readonly id: string, readonly customerId: string) {}

  addLine(line: OrderLine): void {
    if (this.#status !== "draft") throw new Error("Only draft orders can change");
    if (line.quantity <= 0) throw new Error("Quantity must be positive");
    this.#lines.push(line);
  }

  totalCents(): number {
    return this.#lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  confirm(invoiceNumber: string): void {
    if (this.#lines.length === 0) throw new Error("Cannot confirm an empty order");
    this.#status = "confirmed";
    this.#invoiceNumber = invoiceNumber;
  }

  snapshot() {
    return { id: this.id, customerId: this.customerId, status: this.#status,
             invoiceNumber: this.#invoiceNumber, lines: [...this.#lines] };
  }

  static restore(s: ReturnType<Order["snapshot"]>): Order {
    const order = new Order(s.id, s.customerId);
    order.#lines = [...s.lines];
    order.#status = s.status;
    order.#invoiceNumber = s.invoiceNumber;
    return order;
  }
}
```

تحمل الاصطناعات العمل الذي كان سيضخّم `Order`. ويُعرَّف المستودع واجهةً أولًا، فتعتمد شيفرة المجال على فكرة التخزين لا على SQL. ونوع `Db` صغير يقوم مقام أي عميل قاعدة بيانات تستخدمه:

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

interface OrderRepository {
  findById(id: string): Promise<Order | null>;
  save(order: Order): Promise<void>;
}

class SqlOrderRepository implements OrderRepository {
  constructor(private readonly db: Db) {}

  async findById(id: string): Promise<Order | null> {
    const [row] = await this.db.query<{ id: string; customer_id: string; status: OrderStatus; invoice_number: string | null }>(
      "SELECT id, customer_id, status, invoice_number FROM orders WHERE id = $1", [id]);
    if (!row) return null;
    const lines = await this.db.query<{ sku: string; quantity: number; unit_price_cents: number }>(
      "SELECT sku, quantity, unit_price_cents FROM order_lines WHERE order_id = $1", [id]);
    return Order.restore({
      id: row.id, customerId: row.customer_id, status: row.status, invoiceNumber: row.invoice_number,
      lines: lines.map((l) => ({ sku: l.sku, quantity: l.quantity, unitPriceCents: l.unit_price_cents })),
    });
  }

  async save(order: Order): Promise<void> {
    const s = order.snapshot();
    await this.db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO orders (id, customer_id, status, invoice_number) VALUES ($1, $2, $3, $4)
         ON CONFLICT (id) DO UPDATE SET status = $3, invoice_number = $4`,
        [s.id, s.customerId, s.status, s.invoiceNumber]);
      await tx.query("DELETE FROM order_lines WHERE order_id = $1", [s.id]);
      for (const l of s.lines) {
        await tx.query("INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
          [s.id, l.sku, l.quantity, l.unitPriceCents]);
      }
    });
  }
}

class InvoiceNumberAllocator {
  constructor(private readonly db: Db) {}

  // Gap-free per-year sequence; the row lock serializes concurrent callers.
  async next(year: number): Promise<string> {
    const [row] = await this.db.query<{ value: number }>(
      `INSERT INTO invoice_sequences (year, value) VALUES ($1, 1)
       ON CONFLICT (year) DO UPDATE SET value = invoice_sequences.value + 1
       RETURNING value`, [year]);
    return `INV-${year}-${String(row.value).padStart(6, "0")}`;
  }
}
```

تنسّقها حالة الاستخدام. لاحظ أن لكل صنف مهمة واحدة تستطيع صياغتها في جملة:

```typescript
interface InvoiceNumberSource { next(year: number): Promise<string> }

class ConfirmOrder {
  constructor(
    private readonly orders: OrderRepository,
    private readonly invoiceNumbers: InvoiceNumberSource,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async execute(orderId: string): Promise<string> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);
    const number = await this.invoiceNumbers.next(this.clock().getUTCFullYear());
    order.confirm(number);
    await this.orders.save(order);
    return number;
  }
}
```

تظهر الثمرة في الاختبارات. لا تحتاج قواعد الأعمال على `Order` إلى قاعدة بيانات إطلاقًا، وتعمل حالة الاستخدام مقابل اصطناع في الذاكرة:

```typescript
class InMemoryOrderRepository implements OrderRepository {
  readonly #rows = new Map<string, ReturnType<Order["snapshot"]>>();
  async findById(id: string) { const s = this.#rows.get(id); return s ? Order.restore(s) : null; }
  async save(order: Order) { this.#rows.set(order.id, order.snapshot()); }
}

const repo = new InMemoryOrderRepository();
const draft = new Order("ord-42", "cust-7");
draft.addLine({ sku: "KETTLE-01", quantity: 2, unitPriceCents: 4_999 });
await repo.save(draft);

const fakeNumbers: InvoiceNumberSource = { next: async (year) => `INV-${year}-000001` };
const invoice = await new ConfirmOrder(repo, fakeNumbers, () => new Date("2026-03-01")).execute("ord-42");
console.log(invoice); // "INV-2026-000001"
```

## متى تستخدمه

- حين تكون المسؤولية تقنية (الاستمرارية، أو المراسلة، أو العرض، أو التسلسل، أو التخزين المؤقت) ووضعها في صنف مجال سيجرّ البنية التحتية إلى النموذج.
- حين سيتكرر العمل التقني نفسه في عدة أصناف مجال لولا ذلك؛ فاصطناع واحد يستطيع خدمتها كلها.
- حين تحتاج المسؤولية إلى معلومات موزعة عبر كائنات كثيرة، مثل تخصيص أرقام التسلسل، أو جدولة النوبات، أو تحسين مسار توصيل.
- حين يصبح بناء صنف مجال في الاختبارات صعبًا بسبب تبعيات لا تخدم إلا واحدة من مهامه الكثيرة.
- حين تكون خوارزمية كبيرة ومتماسكة بما يكفي لتستحق اسمها واختباراتها، ومع ذلك لا تنتمي إلى أي كيان منفرد (محرك ضرائب، أو معبّئ طرود، أو مقيّم احتيال).

## متى لا تستخدمه

- حين يحمل صنف مجال أصلًا البيانات ويلائم السلوك غرضه. طبّق [خبير المعلومات](../خبير-المعلومات/) أولًا؛ فاختراع `OrderTotalCalculator` لجمع بنود طلب لا يفعل إلا تجريد `Order` من سلوكه الطبيعي.
- حين سيكون الاصطناع ممرًا رقيقًا بلا منطق خاص به. فذلك [الرجل الوسيط](../الرجل-الوسيط/)، وتدفع ثمن اللاتوجيه بلا أي مكسب.
- حين تصطنع أصناف «خدمات» لكل عملية بحكم العادة. فالنتيجة [نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/): أصناف بيانات بلا سلوك وخدمات إجرائية تقوم بكل العمل.
- حين سيجمع الصنف المصطنع مهامًا غير مترابطة («OrderManager» و«OrderHelper»). فالاصطناع بلا مسؤولية واحدة بداية [كائن الإله](../كائن-الإله/).
- حين يكون البرنامج سكربتًا صغيرًا أو تصميم [نص المعاملة](../نص-المعاملة/) لا نموذج مجال فيه يُحمى.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تبقى أصناف المجال متماسكة وخالية من البنية التحتية | يضيف أصنافًا لا يتعرف عليها خبير المجال |
| تُكتب الشيفرة التقنية مرة واحدة وتُعاد استخدامًا عبر أصناف مجال كثيرة | الإفراط في الاستخدام يستنزف السلوك من كائنات المجال وينتج نموذجًا فقيرًا |
| يمكن أن تجلس الاصطناعات خلف واجهات، ما يسهّل الاختبار والاستبدال | يجب أن ينظر القرّاء في أماكن أكثر لتتبع حالة استخدام واحدة |
| تحصل الخوارزميات العابرة للكائنات على موطن واحد مسمّى | الاصطناعات المسمّاة «Manager» أو «Helper» تجذب مسؤوليات غير مترابطة |
| يتسق مع التصاميم الطبقية والسداسية التي تفصل المجال عن البنية التحتية | الاختيار بين الخبير والاصطناع حكم تقديري تتجادل فيه الفرق |

التوتر المحوري بين خبير المعلومات والتماسك العالي. يقول الخبير «ضع السلوك مع البيانات»، وهذا يُبقي التصميم كائني التوجه. ويقول التماسك «أبقِ كل صنف عن شيء واحد»، وهذا يعني أحيانًا سحب السلوك بعيدًا عن البيانات التي يلمسها. ويحل الاصطناع الخالص التعارض للمسؤوليات التقنية والعابرة، ولها فقط. واختبار مفيد: إن وصف خبير المجال السلوك بأنه شيء يفعله الكائن نفسه («يُؤكَّد الطلب»، «يستحق القرض فائدة»)، فأبقِه على كائن المجال. وإن وصفه بأنه شيء يُفعل بكائنات كثيرة أو يفعله النظام («تُخزَّن الطلبات»، «تُرقَّم الفواتير»)، فاصطنع.

## ملاحظات التنفيذ

- **سمِّ الاصطناعات بمهامها.** `OrderRepository` و`ParcelPlanner` و`InvoiceNumberAllocator` تقول ما تفعله. أما `OrderService` و`OrderManager` فلا تقول شيئًا وتدعو إلى الفوضى.
- **أبقِ المجال غير مدرك للاصطناع حيث تستطيع.** لا يستورد `Order` أعلاه المستودع أبدًا. وكائنات المجال التي تستدعي الاصطناعات مباشرة (`order.save()` تفوّض إلى مستودع) تعيد الاقتران بشكل جديد.
- **ضع واجهة على الاصطناعات التي تلمس البنية التحتية.** فهذا يحوّل الاصطناع إلى نقطة [التغيرات المحمية](../التغيرات-المحمية/) ويجعل البدائل في الذاكرة بديهية. ويسمّي فاولر ترتيب الواجهة في حزمة والتطبيق في أخرى [الواجهة المنفصلة](../الواجهة-المنفصلة/).
- **ميّز خدمات المجال عن الاصطناعات التقنية.** في التصميم الموجّه بالمجال، [خدمة النطاق](../خدمة-النطاق/) عملية جزء من مفردات الأعمال لكنها لا تنتمي إلى أي كيان («حوّل الأموال بين الحسابات»). وهي اصطناع بمعنى GRASP، لكنها تتحدث لغة المجال. والمستودع يتحدث لغة التخزين. أبقِهما في وحدات منفصلة.
- **راقب النسبة.** إن عاش أغلب سلوكك في الاصطناعات وكانت كياناتك طرق قراءة وتعيين، فادفع السلوك عائدًا نحو الخبراء.
- **اختبر الاصطناع عند حده.** شغّل اختبارات المستودع مقابل قاعدة بيانات حقيقية في حاوية، وشغّل كل ما فوقه مقابل نسخة في الذاكرة.

## استخدامات معروفة

- تشمل أمثلة لارمان نفسه في *Applying UML and Patterns* صنف `PersistentStorage` لحفظ المبيعات والكأس `Cup` الذي يرمي النرد في دراسة حالة Monopoly لديه.
- نمطا [المستودع](../المستودع/) و[مُخطِّط البيانات](../مُخطِّط-البيانات/)، كما تطبّقهما أدوات الربط الكائني العلائقي مثل Hibernate وEntity Framework Core وTypeORM، اصطناعات تُبقي الكيانات خالية من SQL.
- تفصل تطبيقات Spring وASP.NET Core عادةً المتحكمات، وخدمات التطبيق، والمستودعات، وكلٌّ منها دور مصطنع بلا نظير في مجال الأعمال.
- `java.util.concurrent.ScheduledExecutorService` في Java ومجدولات المهام المشابهة اصطناعات لـ«شغّل هذا لاحقًا»، وهي مسؤولية لا يملكها أي كائن أعمال.
- تُخرج محركات القوالب والمسلسِلات مثل `ObjectMapper` في Jackson العرض والتسلسل من الكائنات الجاري عرضها.

## أنماط ذات صلة

- [خبير المعلومات](../خبير-المعلومات/): القاعدة الافتراضية التي يتغلب عليها الاصطناع الخالص حين يضر اتباعها بالتماسك أو الاقتران.
- [التماسك العالي](../التماسك-العالي/): السبب الرئيسي للاصطناع؛ يُبقي الاصطناع نفسه وصنف المجال كليهما مركّزين.
- [الاقتران المنخفض](../الاقتران-المنخفض/): تعزل الاصطناعات تبعيات البنية التحتية في مكان واحد بدلًا من نشرها عبر النموذج.
- [اللاتوجيه المباشر](../اللاتوجيه-المباشر/): كثيرًا ما يكون الصنف المصطنع الوسيط الذي يفصل جزأين؛ واللاتوجيه المباشر يخص الموضع، والاصطناع الخالص يخص الاختراع.
- [التغيرات المحمية](../التغيرات-المحمية/): وضع اصطناع خلف واجهة يحمي المجال من تغييرات البنية التحتية.
- [المستودع](../المستودع/): الاصطناع الملموس الأكثر شيوعًا في تطبيقات الأعمال.
- [خدمة النطاق](../خدمة-النطاق/): اصطناع جزء من لغة المجال لا من الطبقة التقنية.
- [نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/): نمط الإخفاق الناتج عن الاصطناع بحماس مفرط.

## المراجع وقراءات إضافية

- Craig Larman، *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*، الطبعة الثالثة، Prentice Hall، 2004. يقدّم فصل «GRASP: More Objects with Responsibilities» الاصطناع الخالص إلى جانب اللاتوجيه المباشر والتغيرات المحمية.
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. المستودع، ومخطط البيانات، والبوابة، والواجهة المفصولة كلها اصطناعات. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Repository»، في Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/repository.html>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. تصف مناقشاته للخدمات والمستودعات كائنات تنمذج العمليات والتخزين لا الأشياء.
- Martin Fowler، «AnemicDomainModel»، 2003. التحذير من نقل كل السلوك إلى أصناف الخدمات. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Rebecca Wirfs-Brock وAlan McKean، *Object Design: Roles, Responsibilities, and Collaborations*، Addison-Wesley، 2002. التصميم الموجّه بالمسؤوليات، التقليد الذي تبني عليه GRASP.
- ويكيبيديا، «GRASP (object-oriented design)». <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
