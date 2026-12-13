---
title: خدمة التطبيق
slug: خدمة-التطبيق
category: domain-driven-design
kind: pattern
summary: خدمة رقيقة عند طرف نموذج النطاق تشغّل حالة استخدام واحدة في كل مرة، فتحمّل التجميعات، وتخبرها بما تفعل، وتودع النتيجة، مع إبقاء قواعد العمل خارجها.
aliases:
  - خدمة التطبيق
  - معالج حالة الاستخدام
  - معالج الأوامر
  - المتفاعل
  - Application Service
  - Use Case Handler
  - Command Handler
  - Interactor
tags:
  - domain-driven-design
  - application-layer
  - use-cases
  - transactions
related:
  - خدمة-النطاق
  - طبقة-الخدمة
  - التجميعة
  - المستودع
  - وحدة-العمل
  - حدث-النطاق
  - المعمارية-السداسية
  - كائن-نقل-البيانات
---
# خدمة التطبيق

## ملخص

خدمة التطبيق نقطة الدخول لحالة استخدام واحدة في سياق محدود. تتلقى طلبًا من العالم الخارجي، وتحمّل التجميعات المعنية، وتطلب منها أداء العمل، وتخزّن النتيجة داخل معاملة، وتُرجع شيئًا يستطيع المستدعي استخدامه. إنها تنسق؛ ولا تقرر. وتبقى قواعد العمل في نموذج النطاق، فتُقرأ خدمة التطبيق كسكربت قصير لحالة الاستخدام.

## أسماء أخرى

معالج حالة الاستخدام (Use Case Handler)، ومعالج الأوامر (Command Handler، حين تكون كل حالة استخدام كائن أمر بمعالجه الخاص)، والمتفاعل (Interactor) في مفردات Clean Architecture لـRobert C. Martin.

## الغرض

إعطاء كل حالة استخدام موطنًا واحدًا صريحًا يتولى المهام التقنية حول نموذج النطاق (المعاملات، والأمن، والتخزين، ونشر الأحداث، وترجمة المدخلات والمخرجات) حتى تبقى كائنات النطاق خالية منها، وحتى يقود كل محوّل (HTTP، أو مستهلك رسائل، أو أداة سطر أوامر، أو اختبار) النظام عبر المدخل نفسه.

## المشكلة

تخيّل متجرًا إلكترونيًا نما منطق طلباته داخل متحكمات HTTP. يحلل معالج `POST /orders` كود JSON، ويتحقق من أن المستخدم يملك الحساب، ويبحث عن الأسعار، ويتحقق من الكميات، ويحسب المجاميع، ويكتب ثلاثة جداول، وينشر رسالة إلى المستودع. وبعد عام يضيف العمل استيرادًا بالجملة ينشئ طلبات من ملف CSV، وأداة دعم تضع طلبات نيابة عن عميل. وتنسخ كل نقطة دخول جديدة شريحة مختلفة قليلًا من المتحكم. تنسى نسخة فحص العملة. وتنشر أخرى رسالة المستودع قبل إيداع قاعدة البيانات، فيُلتقط طلب متراجع عنه ويُعبأ مع ذلك.

والإخفاق المعاكس شائع بالقدر نفسه. يدفع فريق قرأ عن نماذج النطاق الغنية كل شيء إلى صنف `Order`، بما في ذلك معاملة قاعدة البيانات، وفحص الصلاحيات، وعميل وسيط الرسائل. والآن لا يمكن اختبار الطلب وحدويًا دون قاعدة بيانات، ويعتمد نموذج النطاق على بنية تحتية لا ينبغي أن يعرفها.

ما ينقص طبقة بينهما: مكان يعرف خطوات «ضع طلبًا» حالةَ استخدام، ويملك المعاملة والسباكة، ويفوّض كل قرار عمل فعلي إلى النموذج.

## السياق والقوى المؤثرة

- **حالة استخدام واحدة، ونقاط دخول كثيرة.** تُطلق العملية نفسها من واجهة ويب برمجية، ومستهلك طابور، ومهمة مجدولة، واختبارات. ويجب أن يكون السلوك متطابقًا في كل حالة.
- **تنتمي القواعد إلى النموذج.** يضع التصميم الموجه بالنطاق (انظر [التصميم الموجه بالنطاق](https://en.wikipedia.org/wiki/Domain-driven_design)) ثوابت العمل في الكيانات والتجميعات، حيث يُعبَّر عنها باللغة المشتركة وتُختبر بمعزل.
- **يجب أن يملك أحد المعاملة.** يجب أن تبدأ [معاملة قاعدة البيانات](https://en.wikipedia.org/wiki/Database_transaction) وتنتهي في مكان ما، وينبغي ألا تكون التجميعة من يفعل ذلك.
- **الأمن والتدقيق عابران.** فحص هل يجوز لهذا المستدعي أداء هذه العملية اهتمام تطبيق، لا قاعدة نطاق عادةً.
- **يجب أن تبقى البنية التحتية قابلة للاستبدال.** المستودعات، والساعات، وناشرو الرسائل منافذ؛ ويجب أن يتلقى شيء تنفيذاتها ويربطها بالنموذج.
- **الرقيق جيد، والفارغ مريب.** المنسق الذي ينمو فيه منطق عمل يصبح [نص المعاملة](../نص-المعاملة/)، والنموذج بلا سلوك يصبح [نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/).

## الحل

أنشئ طبقة تطبيق تقع بين المحوّلات ونموذج النطاق. أعطها دالة واحدة (أو صنف معالج واحدًا) لكل حالة استخدام. وتتبع كل دالة إيقاعًا معروفًا:

1. تقبل مدخلًا عاديًا، عادةً أمرًا أو [كائن نقل البيانات](../كائن-نقل-البيانات/) بحقول بدائية.
2. تتحقق من أن المستدعي مسموح له بفعل هذا.
3. تجلب التجميعات التي تحتاجها من [المستودع](../المستودع/)، وأي بيانات خارجية يحتاجها النطاق عبر المنافذ.
4. تستدعي دوالًا كاشفة عن النية على التجميعات (أو على [خدمة النطاق](../خدمة-النطاق/) حين تمتد عملية عبر عدة كائنات).
5. تحفظ التجميعات وتسجّل [حدث النطاق](../حدث-النطاق/) التي أطلقتها، كلها داخل معاملة واحدة.
6. تُرجع نتيجة صغيرة، مثل معرّف أو نموذج قراءة، لا التجميعة الحية أبدًا.

المشاركون:

- **خدمة التطبيق**: المنسق. عديمة الحالة باستثناء المتعاونين المحقونين.
- **كائن الأمر أو الطلب**: المدخل، مشكَّلًا لحالة الاستخدام لا لقاعدة البيانات.
- **التجميعات وخدمات النطاق**: حيث يُتخذ كل قرار عمل.
- **المنافذ**: واجهات للمستودعات، والتحكم في المعاملات، والساعات، وصناديق الصادر، تُنفَّذ في طبقة البنية التحتية.
- **المحوّلات**: المتحكمات، والمستهلكون، والاختبارات التي تترجم عالمها إلى أوامر وتستدعي الخدمة.

اختبار انتماء سطر إلى خدمة التطبيق بسيط: هل سيعرفه خبير نطاق قاعدة عمل؟ إن كان نعم، فادفعه إلى النموذج. وإن كان يتعلق بالتحميل، أو الحفظ، أو التفويض، أو الترجمة، فيبقى.

ويوصي Vaughn Vernon أيضًا بأن تعدّل كل دالة في خدمة التطبيق [التجميعة](../التجميعة/) واحدة لكل معاملة وأن تستخدم أحداث النطاق لأي شيء ينبغي أن يحدث لتجميعات أخرى بعد ذلك. وهذا يبقي المعاملات قصيرة والتنافس منخفضًا.

## البنية

```mermaid
flowchart LR
    HTTP[HTTP controller] --> AS
    Queue[Queue consumer] --> AS
    Test[Test] --> AS
    AS[Application service] -->|load and save| Repo[(Repository port)]
    AS -->|begin and commit| Tx[Transaction port]
    AS -->|tell| Agg[Aggregate]
    AS -->|append events| Outbox[Outbox port]
    Agg -->|raises| Events[Domain events]
```

يحوّل كل محوّل مدخله إلى أمر ويستدعي دالة خدمة التطبيق نفسها. وتفتح الخدمة معاملة، وتحمّل التجميعة عبر مستودع، وتخبر التجميعة بما تفعل، وتحفظها، وتلحق الأحداث التي أطلقتها التجميعة بصندوق صادر في المعاملة نفسها. وتشير الأسهم إلى الداخل: لا يعرف نموذج النطاق شيئًا عن الخدمة، ولا تعرف الخدمة البنية التحتية إلا عبر الواجهات.

## مثال

يعرض سياق الطلبات حالتي استخدام: وضع طلب وإلغاؤه. أولًا، نموذج نطاق مختصر. لاحظ أن قواعد العمل (سطر واحد على الأقل، وكميات صحيحة موجبة، وعملة واحدة) تعيش هنا.

```typescript
// ---- Domain layer (abridged): business rules live here ----
export type Money = { amountCents: number; currency: "USD" | "EUR" };

export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}

export interface OrderLine { sku: string; quantity: number; unitPrice: Money }

export type OrderEvent =
  | { type: "OrderPlaced"; orderId: string; customerId: string; totalCents: number; occurredAt: Date }
  | { type: "OrderCanceled"; orderId: string; reason: string; occurredAt: Date };

export class Order {
  private events: OrderEvent[] = [];

  private constructor(
    readonly id: string,
    readonly customerId: string,
    readonly lines: readonly OrderLine[],
    private status: "placed" | "canceled",
  ) {}

  static place(id: string, customerId: string, lines: OrderLine[], now: Date): Order {
    if (lines.length === 0) throw new DomainError("An order needs at least one line");
    if (lines.some((l) => !Number.isInteger(l.quantity) || l.quantity <= 0)) {
      throw new DomainError("Quantities must be positive whole numbers");
    }
    if (new Set(lines.map((l) => l.unitPrice.currency)).size > 1) {
      throw new DomainError("All lines must use one currency");
    }
    const order = new Order(id, customerId, lines, "placed");
    order.events.push({
      type: "OrderPlaced", orderId: id, customerId,
      totalCents: order.total().amountCents, occurredAt: now,
    });
    return order;
  }

  cancel(reason: string, now: Date): void {
    if (this.status === "canceled") return; // canceling twice is harmless
    this.status = "canceled";
    this.events.push({ type: "OrderCanceled", orderId: this.id, reason, occurredAt: now });
  }

  total(): Money {
    const amountCents = this.lines.reduce((sum, l) => sum + l.unitPrice.amountCents * l.quantity, 0);
    return { amountCents, currency: this.lines[0]!.unitPrice.currency };
  }

  pullEvents(): OrderEvent[] {
    const raised = this.events;
    this.events = [];
    return raised;
  }
}

// Ports, implemented in the infrastructure layer
export interface OrderRepository {
  nextId(): string;
  findById(id: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
}
export interface PriceList { unitPrice(sku: string): Promise<Money | undefined> }
export interface Outbox { append(events: readonly OrderEvent[]): Promise<void> }
export interface TransactionRunner { inTransaction<T>(work: () => Promise<T>): Promise<T> }
export interface Clock { now(): Date }
```

الآن خدمة التطبيق. كل دالة سكربت قصير: فوّض، واجمع، وأخبر، واحفظ، وانشر. ولا يحسب أي سطر فيها مجموعًا أو يقرر هل الطلب صالح.

```typescript
// ---- Application layer: one method per use case ----
export interface PlaceOrderCommand { customerId: string; lines: { sku: string; quantity: number }[] }
export interface CancelOrderCommand { orderId: string; reason: string }
export interface Caller { userId: string; roles: readonly string[] }

export class ForbiddenError extends Error {}
export class NotFoundError extends Error {}
export class UnknownProductError extends Error {}

export class OrderingService {
  constructor(
    private readonly orders: OrderRepository,
    private readonly prices: PriceList,
    private readonly outbox: Outbox,
    private readonly tx: TransactionRunner,
    private readonly clock: Clock,
  ) {}

  async placeOrder(command: PlaceOrderCommand, caller: Caller): Promise<{ orderId: string; totalCents: number }> {
    if (caller.userId !== command.customerId) {
      throw new ForbiddenError("Customers can only place orders for themselves");
    }

    const lines: OrderLine[] = [];
    for (const { sku, quantity } of command.lines) {
      const unitPrice = await this.prices.unitPrice(sku);
      if (!unitPrice) throw new UnknownProductError(sku);
      lines.push({ sku, quantity, unitPrice });
    }

    return this.tx.inTransaction(async () => {
      const order = Order.place(this.orders.nextId(), command.customerId, lines, this.clock.now());
      await this.orders.save(order);
      await this.outbox.append(order.pullEvents());
      return { orderId: order.id, totalCents: order.total().amountCents };
    });
  }

  async cancelOrder(command: CancelOrderCommand, caller: Caller): Promise<void> {
    await this.tx.inTransaction(async () => {
      const order = await this.orders.findById(command.orderId);
      if (!order) throw new NotFoundError(command.orderId);
      const allowed = order.customerId === caller.userId || caller.roles.includes("support");
      if (!allowed) throw new ForbiddenError("Not allowed to cancel this order");

      order.cancel(command.reason, this.clock.now());
      await this.orders.save(order);
      await this.outbox.append(order.pullEvents());
    });
  }
}
```

أخيرًا، محوّلان يقودان حالة الاستخدام نفسها: معالج HTTP يعيّن الأخطاء إلى رموز الحالة، واختبار يربط بدائل في الذاكرة.

```typescript
// ---- Adapter: HTTP (framework-neutral) ----
type HttpResponse = { status: number; body: unknown };

export async function postOrder(body: unknown, caller: Caller, service: OrderingService): Promise<HttpResponse> {
  const command = parsePlaceOrderCommand(body); // shape checks only, no business rules
  try {
    return { status: 201, body: await service.placeOrder(command, caller) };
  } catch (error) {
    if (error instanceof DomainError || error instanceof UnknownProductError) {
      return { status: 422, body: { error: error.message } };
    }
    if (error instanceof ForbiddenError) return { status: 403, body: { error: error.message } };
    throw error;
  }
}
declare function parsePlaceOrderCommand(body: unknown): PlaceOrderCommand;

// ---- Adapter: a test with in-memory fakes ----
class InMemoryOrders implements OrderRepository {
  readonly rows = new Map<string, Order>();
  private sequence = 0;
  nextId(): string { return `ord-${++this.sequence}`; }
  async findById(id: string) { return this.rows.get(id); }
  async save(order: Order) { this.rows.set(order.id, order); }
}

const published: OrderEvent[] = [];
const service = new OrderingService(
  new InMemoryOrders(),
  { unitPrice: async (sku) => (sku === "MUG-01" ? { amountCents: 1200, currency: "USD" } : undefined) },
  { append: async (events) => { published.push(...events); } },
  { inTransaction: (work) => work() },
  { now: () => new Date("2026-03-01T10:00:00Z") },
);

const result = await service.placeOrder(
  { customerId: "c-42", lines: [{ sku: "MUG-01", quantity: 2 }] },
  { userId: "c-42", roles: [] },
);
console.log(result, published.map((e) => e.type)); // { orderId: 'ord-1', totalCents: 2400 } [ 'OrderPlaced' ]
```

يمارس الاختبار حالة الاستخدام كاملة، بما فيها التفويض ونشر الأحداث، في مللي ثوانٍ. وتغطي مجموعة منفصلة من اختبارات الوحدة `Order` مباشرة، وتتحقق بضعة اختبارات تكامل من المستودع الحقيقي ومشغّل المعاملات.

## متى تستخدمه

- حين يكون لسياقك المحدود نموذج نطاق حقيقي (تجميعات بسلوك) وتحتاج مكانًا نظيفًا لتنسيقه.
- حين تُطلق العملية نفسها من أكثر من محوّل: واجهة برمجية، ومستهلك رسائل، ومهمة دفعية، وأداة إدارة.
- حين تريد أن تُعالج المعاملات، والتفويض، ونشر الأحداث باتساق، في طبقة واحدة تستطيع قراءتها من أعلى إلى أسفل.
- حين تستخدم [المعمارية السداسية](../المعمارية-السداسية/) أو أسلوب منافذ ومحوّلات مشابهًا؛ فخدمات التطبيق التنفيذ الطبيعي للمنافذ الداخلة.
- حين تريد اختبارات سريعة لحالات استخدام كاملة ببنية تحتية بديلة.

## متى لا تستخدمه

- لشاشات الإنشاء، والقراءة، والتحديث، والحذف البسيطة فوق جدول، حيث لا يوجد منطق نطاق ذو معنى. فمتحكم رقيق فوق طبقة وصول بيانات صادق وأرخص.
- حين يكون المنطق إجرائيًا في معظمه واخترت عمدًا [نص المعاملة](../نص-المعاملة/). فتغليف السكربتات في «خدمات تطبيق» يضيف أسماء بلا إضافة بنية.
- للاستعلامات الخالصة. تستطيع طلبات جانب القراءة تجاوز نموذج النطاق والذهاب مباشرة إلى خدمة استعلام أو نموذج قراءة، خاصة تحت [فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/).
- موطنًا لقواعد العمل التي لا تلائم كيانًا واحدًا بإحكام. فتلك تنتمي إلى [خدمة النطاق](../خدمة-النطاق/)، لا إلى المنسق.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| مكان صريح واحد لكل حالة استخدام، سهل الإيجاد والقراءة | طبقة أخرى ومجموعة أنواع أخرى لصيانتها |
| يبقى نموذج النطاق خاليًا من المعاملات، والأمن، والبنية التحتية | يسهل ترك منطق العمل يتسرب إليها، فينتج نموذج هزيل |
| يحصل كل محوّل على سلوك متطابق | قد يبدو التعيين بين الأوامر، والتجميعات، والنتائج تكراريًا |
| حالات الاستخدام الكاملة قابلة للاختبار ببدائل في الذاكرة | حدود المعاملات المختارة لكل دالة قد تكون خشنة جدًا أو دقيقة جدًا |
| مكان طبيعي للتفويض، والتدقيق، والمقاييس | قد ينتهي الأمر بالسياقات الكبيرة إلى أصناف خدمات مترامية |

التوتر المحوري بين التنسيق والقرار. تحتاج خدمة التطبيق معرفة كافية لترتيب حالة استخدام، وتلك المعرفة تغريك بإضافة شرط «واحد فقط» هو في الحقيقة قاعدة عمل. كل اختصار من هذا صغير، لكنها معًا تفرّغ نموذج النطاق حتى تصبح الخدمات نصوص معاملات بمراسم إضافية. قاوم ذلك بسؤال هل سيعرف خبير نطاق القاعدة، وبإبقاء دوال الخدمة قصيرة بما يكفي لأن يبرز `if` مضاف في المراجعة.

## ملاحظات التنفيذ

- **خدمة التطبيق مقابل خدمة النطاق.** تعبّر [خدمة النطاق](../خدمة-النطاق/) عن عملية عمل باللغة المشتركة (مثلًا، «حوّل الأموال بين الحسابات») وهي جزء من النموذج. وتعبّر خدمة التطبيق عن حالة استخدام وليس لها مفردات عمل خاصة بها سوى الخطوات. إن استطعت شرح الدالة لخبير نطاق دون ذكر المستودعات أو المعاملات، فهي على الأرجح خدمة نطاق.
- **خدمة التطبيق مقابل طبقة الخدمة.** [طبقة الخدمة](../طبقة-الخدمة/) لـMartin Fowler من *Patterns of Enterprise Application Architecture* الفكرة الأوسع: طبقة تعرّف حد التطبيق ومجموعة عملياته. ويصف Fowler مدى من «واجهة نطاق» رقيقة فوق نموذج غني إلى أسلوب «سكربت عملية» يحتوي منطقًا. وخدمة التطبيق في DDD الطرف الرقيق من ذلك المدى.
- **أرجع نتائج صغيرة.** أرجع معرّفات، أو قيم حالة، أو نماذج قراءة مبنية لغرضها. وإرجاع التجميعة يدعو المستدعين إلى تعديلها خارج المعاملة.
- **أبقِ المعاملات في مكان واحد.** إما تتحكم خدمة التطبيق في المعاملة مباشرة، أو تفوّض إلى [وحدة العمل](../وحدة-العمل/) أو مزخرف. ولا تدع المستودعات تودع وحدها.
- **انشر الأحداث بموثوقية.** كتابة الأحداث إلى صندوق صادر في معاملة التجميعة نفسها (انظر [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/)) تتجنب العلة الكلاسيكية حيث تُرسل رسالة لتغيير تُراجع عنه.
- **الأوامر كائنات.** تنمذج فرق كثيرة كل حالة استخدام نوع أمر زائد صنف معالج. وهذا يجعل السلوك العابر (التسجيل، وإعادة المحاولة، والتحقق) سهل الإضافة بمزخرفات أو [الوسيط](../الوسيط/)، بكلفة ملفات أكثر.
- **تقسيم التحقق.** افحص شكل المدخل (الأنواع، والحقول المطلوبة، وأطوال السلاسل) في المحوّل أو كائن الأمر. وافحص صلاحية العمل في النموذج. وينبغي ألا تفعل خدمة التطبيق أيًّا منهما سوى ما تحتاجه لتحميل البيانات.
- **عدم التأثر بالتكرار.** قد تعمل حالات الاستخدام المطلقة بالرسائل مرتين. اقبل مفتاح عدم تأثر بالتكرار أو معرّفًا يولّده العميل في الأمر ودع الخدمة تكشف التكرارات.

## استخدامات معروفة

- ينظم كود Vaughn Vernon النموذجي لـ*Implementing Domain-Driven Design* (مستودع IDDD_Samples) كل سياق محدود بحزمة `application` من خدمات التطبيق أمام نموذج النطاق.
- ينفذ تطبيق Microsoft المرجعي eShopOnContainers طبقة تطبيق خدمة الطلبات المصغرة معالجاتِ أوامر تُرسل عبر MediatR، كما يُوصف في دليل معمارية الخدمات المصغرة في .NET.
- يبني *Architecture Patterns with Python* (لـPercival وGregory) نظام مثاله حول طبقة خدمة من دوال حالات الاستخدام تصبح لاحقًا معالجات رسائل.

## أنماط ذات صلة

- [خدمة النطاق](../خدمة-النطاق/): تحمل عمليات العمل التي تمتد عبر الكيانات؛ وتستدعيها خدمة التطبيق.
- [طبقة الخدمة](../طبقة-الخدمة/): نمط Fowler الأعم الذي خدمة التطبيق صورة رقيقة منه بنكهة DDD.
- [التجميعة](../التجميعة/): الوحدة التي تحمّلها خدمة التطبيق، وتغيّرها، وتحفظها، واحدة لكل معاملة مثاليًا.
- [المستودع](../المستودع/): كيف تحصل خدمة التطبيق على التجميعات وتخزّنها.
- [وحدة العمل](../وحدة-العمل/): طريقة شائعة لتنفيذ المعاملة التي تتحكم فيها الخدمة.
- [حدث النطاق](../حدث-النطاق/): تطلقه التجميعات وتنشره خدمة التطبيق بعد حفظ التغيير.
- [المعمارية السداسية](../المعمارية-السداسية/): تنفذ خدمات التطبيق المنافذ الداخلة للسداسي.
- [كائن نقل البيانات](../كائن-نقل-البيانات/): شكل الأوامر والنتائج العابرة لحد التطبيق.

## المراجع وقراءات إضافية

- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013، الفصل 14، «Application». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. يقدّم طبقة التطبيق في مناقشة المعمارية الطبقية. <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، «Service Layer». <https://martinfowler.com/eaaCatalog/serviceLayer.html>
- Robert C. Martin، *Clean Architecture: A Craftsman's Guide to Software Structure and Design*، Prentice Hall، 2017. <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Harry Percival وBob Gregory، *Architecture Patterns with Python*، O'Reilly، 2020، الفصل 4، «Our First Use Case: Flask API and Service Layer». <https://www.cosmicpython.com/book/chapter_04_service_layer.html>
- Microsoft، «Designing the microservice application layer and Web API»، .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-application-layer-web-api-design>
- Martin Fowler، «AnemicDomainModel»، martinfowler.com، 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Vaughn Vernon، IDDD_Samples، GitHub. <https://github.com/VaughnVernon/IDDD_Samples>
