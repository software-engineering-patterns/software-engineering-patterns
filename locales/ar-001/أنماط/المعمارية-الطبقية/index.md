---
title: المعمارية الطبقية
slug: المعمارية-الطبقية
category: architecture
kind: pattern
summary: نظّم النظام في طبقات أفقية، تقدّم كلٌّ منها خدمات للطبقة التي فوقها ولا تعتمد إلا على الطبقة التي تحتها.
aliases:
  - المعمارية الطبقية
  - الطبقات
  - معمارية الطبقات المتعددة
  - Layered Architecture
  - Layers
  - N-layer architecture
  - Multilayered architecture
tags:
  - architecture-style
  - modularity
  - separation-of-concerns
  - monolith
related:
  - فصل-الاهتمامات
  - المعمارية-السداسية
  - المعمارية-النظيفة
  - معمارية-البصلة
  - طبقة-الخدمة
  - مبدأ-عكس-التبعية
  - معمارية-العميل-والخادم
  - الكتلة-الأحادية-المعيارية
---
# المعمارية الطبقية

## ملخص

تقسم المعمارية الطبقية النظام إلى شرائح أفقية، كلٌّ منها على مستوى تجريد مختلف: مثل العرض، والتطبيق، والمجال، والوصول إلى البيانات. وتقدّم كل طبقة خدمات للطبقة التي فوقها ولا تستخدم إلا الطبقة التي تحتها مباشرة. والنتيجة نظام تستطيع فهمه طبقة في كل مرة، حيث يبقى تغيير طريقة تخزين البيانات أو عرض الصفحات داخل طبقة واحدة.

## أسماء أخرى

الطبقات (Layers، الاسم المستخدم في *Pattern-Oriented Software Architecture*)، ومعمارية الطبقات المتعددة (n-layer)، والمعمارية متعددة الطبقات. وحين تعمل الطبقات على آلات منفصلة، يسمّيها الناس عادةً n-tier أو [المعمارية متعددة المستويات](https://en.wikipedia.org/wiki/Multitier_architecture).

## الغرض

بناء نظام يخلط اهتمامات منخفضة المستوى وعالية المستوى بحيث يعيش كل اهتمام على مستوى تجريد واحد، وتشير التبعيات في اتجاه واحد، ويمكن فهم كل طبقة واختبارها واستبدالها دون لمس الطبقات التي لا تعتمد عليها.

## المشكلة

تخيّل تطبيق إدارة طلبات بدأ حفنة من معالجات HTTP. كل معالج يحلل الطلب، ويفحص حد ائتمان العميل، ويحسب الضريبة، ويكتب SQL، وينسّق استجابة JSON، كل ذلك في دالة واحدة. نجح ذلك لأول عشر نقاط نهاية. والآن هناك ثمانون.

تغيّرت قاعدة الضريبة في الربع الماضي، واضطر أحدهم إلى إيجادها وتحريرها في أحد عشر معالجًا؛ ففوّت اثنين. ويريد الفريق إضافة مهمة دفعية ليلية تقدّم طلبات إعادة التموين، لكن منطق الطلبات ملحوم بكائنات طلبات HTTP، فلا تستطيع المهمة الدفعية إعادة استخدامه. وترحيل قاعدة بيانات من لهجة SQL إلى أخرى يلمس كل ملف في المستودع. وتحتاج اختبارات الوحدات إلى قاعدة بيانات عاملة وخادم HTTP مزيف، فلا يكتبها أحد.

المشكلة الجوهرية أن اهتمامات على مستويات تجريد مختلفة جدًا (صيغ النقل، وقواعد الأعمال، وتفاصيل التخزين) متشابكة معًا. فكل تغيير يلمس كل شيء، ولا شيء يمكن إعادة استخدامه في سياق جديد.

## السياق والقوى المؤثرة

- **أجزاء مختلفة تتغير لأسباب مختلفة.** موضات واجهات المستخدم تتغير شهريًا، وقواعد الأعمال ربع سنويًا، وتقنية التخزين نادرًا لكن بألم.
- **الناس يتخصصون.** يريد مطورو الواجهات الأمامية، وخبراء المجال، ومتخصصو قواعد البيانات العمل دون أن يدوس بعضهم على بعض.
- **إعادة الاستخدام تتطلب العزل.** منطق الأعمال الذي تريد استدعاءه من معالج ويب، ومهمة دفعية، ومستهلك رسائل لا يمكن أن يعتمد على أي منها.
- **اللاتوجيه يكلّف شيئًا.** كل حد يضيف استدعاءً، وربطًا، ونوعًا، والحدود الكثيرة جدًا تجعل الميزات البسيطة بطيئة البناء.
- **الصرامة مقابل الراحة.** تخطي طبقة مغرٍ حين لا تفعل الطبقة الوسطى إلا تمرير البيانات، لكن كل تخطٍّ يُضعف البنية.
- **الأداء.** البيانات التي تعبر عدة طبقات قد تُنسخ وتُحوَّل عدة مرات.

## الحل

قسّم النظام إلى طبقات مرتبة من الأكثر تجريدًا والأقرب إلى المستخدم إلى الأكثر واقعية والأقرب إلى البنية التحتية. ولكل طبقة واجهة محددة جيدًا واتجاه تبعية واحد: نزولًا. يجوز للطبقة استدعاء الطبقة التي تحتها، ولا تعرف شيئًا عن الطبقات التي فوقها. وهذا [فصل الاهتمامات](../فصل-الاهتمامات/) مطبّقًا على مقياس النظام كله.

يبدأ تقسيم شائع لتطبيقات الأعمال من الطبقات الرئيسية الثلاث التي يصفها مارتن فاولر (العرض، والمجال، ومصدر البيانات) ويضيف طبقة تطبيق بين العرض والمجال:

- **طبقة العرض**: تقبل المدخلات وتعرض المخرجات. متحكمات HTTP، ومحللات سطر الأوامر، وعروض واجهة المستخدم. تترجم صيغة العالم الخارجي إلى استدعاءات على الطبقة التي تحتها.
- **طبقة التطبيق (الخدمة)**: تنسّق حالات الاستخدام. تفتح المعاملات، وتحمّل كائنات المجال، وتستدعي سلوك المجال، وتحفظ النتائج. ولا تحمل قواعد أعمال خاصة بها.
- **طبقة المجال (الأعمال)**: تحمل قواعد الأعمال والنموذج: الطلبات، وحدود الائتمان، وسياسات الضرائب.
- **طبقة الوصول إلى البيانات (الاستمرارية)**: تتحدث إلى قواعد البيانات، والملفات، والأنظمة الخارجية، وتخفي تفاصيلها خلف المستودعات أو البوابات.

متغيران مهمان عمليًا:

- **الطبقية الصارمة (المغلقة)**: لا يجوز للطبقة استدعاء إلا الطبقة التي تحتها مباشرة. وهذا يعظّم العزل.
- **الطبقية المرخاة (المفتوحة)**: يجوز للطبقة استدعاء أي طبقة تحتها. وهذا يقلل شيفرة التمرير لكنه يربط الطبقات العليا بجزء أكبر من النظام. ويقترح ريتشاردز وفورد تعليم طبقات محددة «مفتوحة» عمدًا، مثل طبقة أدوات مساعدة مشتركة، بدلًا من ترك كل طبقة تنفتح مصادفة.

الفكرة أقدم من برمجيات الأعمال. فقد بنى إدسخر دايكسترا نظام THE متعدد البرمجة تسلسلًا هرميًا من الطبقات عام 1968، ومكدسات بروتوكولات الشبكات مثل [نموذج OSI](https://en.wikipedia.org/wiki/OSI_model) أشهر التصاميم الطبقية على الإطلاق.

## البنية

```mermaid
flowchart TD
    Client([HTTP client / batch job]) --> P
    P[Presentation layer<br/>controllers, views] --> A
    A[Application layer<br/>use cases, transactions] --> D
    D[Domain layer<br/>entities, business rules] --> DA
    DA[Data access layer<br/>repositories, gateways] --> DB[(Database)]
```

يدخل الطلب من الأعلى. تتحقق طبقة العرض منه وتترجمه إلى استدعاء حالة استخدام. وتنسّق طبقة التطبيق حالة الاستخدام: تحمّل كائنات المجال عبر طبقة الوصول إلى البيانات، وتطلب منها تطبيق قواعد الأعمال، وتحفظ النتيجة. وتتدفق الاستجابات صعودًا عبر المسار نفسه. ولا يشير أي سهم إلى الأعلى: الطبقة الأدنى لا تستورد أبدًا من طبقة أعلى، وإن احتاجت إلى إخطار واحدة، فإنها تفعل ذلك عبر واجهة استدعاء رد أو حدث تملكها.

## مثال

يستخدم نظام الطلبات هذا أربع طبقات. تعيش كلٌّ منها في وحدتها الخاصة، ولا تستورد كلٌّ منها إلا من الطبقة التي تحتها. ولاحظ أن طبقة المجال TypeScript خالصة بلا إدخال وإخراج، ما يجعل اختبارها تافهًا.

```typescript
// ---- domain layer (no I/O, no framework) ----
export class CreditLimitExceededError extends Error {
  constructor(public readonly customerId: string) {
    super(`Customer ${customerId} has exceeded their credit limit`);
    this.name = "CreditLimitExceededError";
  }
}

export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

export class Order {
  constructor(
    public readonly id: string,
    public readonly customerId: string,
    public readonly lines: readonly OrderLine[],
  ) {
    if (lines.length === 0) throw new Error("An order needs at least one line");
  }

  get subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  totalWithTaxCents(taxRate: number): number {
    return Math.round(this.subtotalCents * (1 + taxRate));
  }
}

export interface Customer { id: string; creditLimitCents: number; openBalanceCents: number; region: string }

export function assertWithinCredit(customer: Customer, orderTotalCents: number): void {
  if (customer.openBalanceCents + orderTotalCents > customer.creditLimitCents) {
    throw new CreditLimitExceededError(customer.id);
  }
}

// ---- data access layer ----
export interface Db {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export class CustomerRepository {
  constructor(private readonly db: Db) {}
  async findById(id: string): Promise<Customer | undefined> {
    const rows = await this.db.query<Customer>(
      "SELECT id, credit_limit_cents AS \"creditLimitCents\", open_balance_cents AS \"openBalanceCents\", region FROM customers WHERE id = $1",
      [id],
    );
    return rows[0];
  }
  async addToBalance(id: string, cents: number): Promise<void> {
    await this.db.query("UPDATE customers SET open_balance_cents = open_balance_cents + $1 WHERE id = $2", [cents, id]);
  }
}

export class OrderRepository {
  constructor(private readonly db: Db) {}
  async save(order: Order, totalCents: number): Promise<void> {
    await this.db.query("INSERT INTO orders (id, customer_id, total_cents) VALUES ($1, $2, $3)", [order.id, order.customerId, totalCents]);
    for (const line of order.lines) {
      await this.db.query(
        "INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
        [order.id, line.sku, line.quantity, line.unitPriceCents],
      );
    }
  }
}

// ---- application layer ----
const TAX_RATES: Record<string, number> = { "US-CA": 0.0725, "US-OR": 0, "US-NY": 0.04 };

export interface PlaceOrderCommand { customerId: string; lines: OrderLine[] }
export interface PlaceOrderResult { orderId: string; totalCents: number }

export class OrderService {
  constructor(private readonly db: Db) {}

  async placeOrder(command: PlaceOrderCommand): Promise<PlaceOrderResult> {
    return this.db.transaction(async (tx) => {
      const customers = new CustomerRepository(tx);
      const orders = new OrderRepository(tx);

      const customer = await customers.findById(command.customerId);
      if (!customer) throw new Error(`Unknown customer ${command.customerId}`);

      const order = new Order(crypto.randomUUID(), customer.id, command.lines);
      const total = order.totalWithTaxCents(TAX_RATES[customer.region] ?? 0);
      assertWithinCredit(customer, total);

      await orders.save(order, total);
      await customers.addToBalance(customer.id, total);
      return { orderId: order.id, totalCents: total };
    });
  }
}

// ---- presentation layer ----
interface HttpRequest { body: unknown }
interface HttpResponse { status: number; body: unknown }

export class OrderController {
  constructor(private readonly orders: OrderService) {}

  async post(request: HttpRequest): Promise<HttpResponse> {
    const command = parsePlaceOrder(request.body);
    if (!command) return { status: 400, body: { error: "Invalid order payload" } };
    try {
      const result = await this.orders.placeOrder(command);
      return { status: 201, body: result };
    } catch (error) {
      if (error instanceof CreditLimitExceededError) return { status: 422, body: { error: error.message } };
      throw error;
    }
  }
}

function parsePlaceOrder(body: unknown): PlaceOrderCommand | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  const { customerId, lines } = body as Record<string, unknown>;
  if (typeof customerId !== "string" || !Array.isArray(lines)) return undefined;
  return { customerId, lines: lines as OrderLine[] };
}
```

يحدث التوصيل مرة واحدة عند البدء، وتخدم طبقة التطبيق نفسها متحكم HTTP ومهمة دفعية معًا:

```typescript
declare const db: Db; // a pooled PostgreSQL client adapted to the Db interface

const orderService = new OrderService(db);
const controller = new OrderController(orderService);

// HTTP entry point
const response = await controller.post({
  body: { customerId: "c-1042", lines: [{ sku: "WIDGET-9", quantity: 3, unitPriceCents: 1_250 }] },
});
console.log(response.status, response.body);

// Nightly reorder job: a second presentation-layer client, same use case
async function runNightlyReorders(reorders: PlaceOrderCommand[]): Promise<void> {
  for (const command of reorders) {
    const { orderId } = await orderService.placeOrder(command);
    console.log(`reorder placed: ${orderId}`);
  }
}
```

تعيد المهمة الدفعية استخدام قواعد الأعمال دون أي أنواع HTTP، وتعيش قواعد الضريبة والائتمان في مكان واحد بالضبط. ولاختبار فحص الائتمان تستدعي `assertWithinCredit` مباشرة؛ ولاختبار حالة الاستخدام تمرر `Db` مزيفًا.

## متى تستخدمه

- حين تبني تطبيق أعمال نموذجيًا بواجهة مستخدم، وقواعد أعمال، وقاعدة بيانات، وتريد بنية يعرفها كل عضو جديد في الفريق مسبقًا.
- حين يجب أن يكون منطق الأعمال نفسه قابلًا للوصول من عدة نقاط دخول: الويب، والواجهات البرمجية، والدفعات، ومستهلكي الرسائل.
- حين تُنظَّم الفرق حسب التخصص التقني وتريد عمليات تسليم نظيفة بينها.
- حين تبدأ مشروعًا ولا تعرف بعدُ أين حدود المجال؛ فالطبقات تمنحك نظامًا دون فرض تفكيك مبكر.
- حين تبني بنية تحتية ذات مستويات تجريد طبيعية، مثل مكدسات البروتوكولات، وأنظمة التشغيل، والمشغّلات.

## متى لا تستخدمه

- حين يكون التطبيق غلافًا رقيقًا من عمليات CRUD (الإنشاء، والقراءة، والتحديث، والحذف) فوق قاعدة بيانات. فأربع طبقات من شيفرة التمرير تضيف مراسم بلا قيمة.
- حين تكون أغلب التغييرات على شكل ميزات تقطع كل طبقة. فإن لمست كل تذكرة المتحكم، والخدمة، والمجال، والمستودع، ففكّر في [معمارية الشرائح العمودية](../معمارية-الشرائح-العمودية/) أو [الكتلة الأحادية المعيارية](../الكتلة-الأحادية-المعيارية/) منظمة حسب قدرة الأعمال.
- حين يجب أن يبقى المجال مستقلًا عن قاعدة البيانات. فالطبقية الكلاسيكية تجعل المجال يعتمد على الوصول إلى البيانات؛ و[المعمارية السداسية](../المعمارية-السداسية/) أو [المعمارية النظيفة](../المعمارية-النظيفة/) تعكسان تلك التبعية.
- حين تكون ميزانيات الإنتاجية أو زمن الاستجابة ضيقة وستُنسخ البيانات عبر عدة تمثيلات في كل طلب.
- حين يكون النظام تيار تحويلات على البيانات لا مكدس تجريدات؛ فـ[الأنابيب والمرشحات](../الأنابيب-والمرشحات/) يلائم ذلك الشكل أفضل.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| سهلة الفهم؛ أغلب المطورين يعرفون الشكل مسبقًا | كثيرًا ما تتموج تغييرات الميزات عبر كل طبقة |
| الاهتمامات على مستويات تجريد مختلفة معزولة | طبقات التمرير (استدعاءات «البالوعة») تضيف شيفرة متكررة بلا منطق |
| يمكن أن تعيد عدة طبقات عليا استخدام الطبقات الدنيا | الشكل الكلاسيكي يجعل قواعد الأعمال تعتمد على الاستمرارية |
| يمكن اختبار كل طبقة وحدها مع بدائل مزيفة تحتها | الربط والاستدعاءات الإضافية قد تكلّف أداءً |
| يمكن استبدال الطبقات الدنيا خلف واجهة مستقرة | تشجع تنظيم الشيفرة حسب الدور التقني بدلًا من قدرة الأعمال |
| تدعم فرقًا متخصصة لكل طبقة | تتآكل الصرامة سريعًا دون فحوص تبعيات آلية |

التوتر المحوري بين التقسيم التقني والتقسيم حسب المجال. فالطبقات تجمع الشيفرة حسب نوع العمل الذي تقوم به (العرض، والتنسيق، والتخزين)، ما يجعل التغييرات التقنية رخيصة ومحلية. لكن أغلب تغييرات الأعمال تتعلق بقدرة واحدة (المرتجعات، والخصومات، والشحن) وتقطع كل الطبقات. فإن أظهر تاريخ تغييراتك أن التبديلات التقنية نادرة وأن عمل الميزات يهيمن، فأبقِ الطبقات لكن ضعها داخل وحدات الأعمال، أو انتقل إلى أسلوب مقسّم حسب المجال. ويسمّي ريتشاردز وفورد نمط الإخفاق النمط المضاد «بالوعة المعمارية»: حين تمر أغلب الطلبات عبر طبقات لا تفعل شيئًا، فالطبقات تدفع إيجارًا دون أن تكسبه.

## ملاحظات التنفيذ

- **افرض الاتجاه آليًا.** استخدم قاعدة تبعيات في أداة الفحص أو البناء لديك (مثل قيود الاستيراد في ESLint أو أداة مثل dependency-cruiser) حتى يُفشل استيراد وحدة مجال لمتحكم البناء. فدون فرض، تتحلل الطبقات خلال أشهر.
- **أبقِ المجال خاليًا من الإدخال والإخراج.** حتى في الطبقية الكلاسيكية، أبقِ SQL وHTTP خارج طبقة المجال. مرّر البيانات للداخل، واحصل على القرارات للخارج.
- **اعكس التبعية الوحيدة المؤلمة.** إن أردت أن يملك المجال واجهات مستودعاته، فطبّق [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/): يعلن المجال الواجهة ويطبّقها الوصول إلى البيانات. وعند تلك النقطة تكون قد تحركت نحو [معمارية البصلة](../معمارية-البصلة/).
- **راقب طبقة التطبيق.** ينبغي أن تنسّق [طبقة الخدمة](../طبقة-الخدمة/)، لا أن تقرر. فحين تتسلل قواعد الأعمال إلى الخدمات، تصبح طبقة المجال فقيرة.
- **استخدم كائنات نقل البيانات عند الحد العلوي فقط.** فالربط عند كل حد طبقة يضاعف الشيفرة. اربط حيث يتغير التمثيل فعلًا، وعادةً عند حافة العرض.
- **الطبقات ليست مستويات نشر.** الطبقة المنطقية حد شيفرة؛ والمستوى حد نشر. تستطيع تشغيل الطبقات الأربع في عملية واحدة، أو فصل العرض على خادم منفصل في [معمارية العميل والخادم](../معمارية-العميل-والخادم/). وعامل القرارين منفصلين.
- **اختبر عند كل درز.** اختبر المجال بوحدات دون بدائل مزيفة، واختبر طبقة التطبيق بطبقة بيانات في الذاكرة، وأبقِ بضعة اختبارات من طرف إلى طرف عبر كل الطبقات.

## استخدامات معروفة

- نموذج OSI المرجعي ومكدس TCP/IP طبقيان: كل طبقة بروتوكول تستخدم خدمات الطبقة التي تحتها.
- نظّم نظام THE متعدد البرمجة لدايكسترا (1968) نظام تشغيل تسلسلًا هرميًا صارمًا من الطبقات.
- توجّه أطر عمل مؤسسية كثيرة التطبيقات إلى طبقات المتحكم، والخدمة، والمستودع، مثل تطبيقات Spring المبنية بالقوالب النمطية `@Controller` و`@Service` و`@Repository`.
- يصف إرشاد Microsoft لتطبيقات ASP.NET Core المعمارية التقليدية متعددة الطبقات قبل تقديم المعمارية النظيفة بديلًا.

## أنماط ذات صلة

- [فصل الاهتمامات](../فصل-الاهتمامات/): المبدأ الذي تطبّقه الطبقية على مقياس النظام.
- [المعمارية السداسية](../المعمارية-السداسية/): تستبدل المكدس الرأسي بنواة محاطة بالمنافذ والمحوّلات، فلا يعتمد المجال على شيء.
- [معمارية البصلة](../معمارية-البصلة/) و[المعمارية النظيفة](../المعمارية-النظيفة/): طبقات متحدة المركز بتبعيات تشير إلى الداخل، إجابة مباشرة عن اعتماد المجال على قاعدة البيانات في الطبقية الكلاسيكية.
- [طبقة الخدمة](../طبقة-الخدمة/): طبقة التطبيق في هذا النمط، موصوفة بالتفصيل.
- [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/): أداة عكس تبعية طبقة واحدة دون التخلي عن البنية.
- [معمارية العميل والخادم](../معمارية-العميل-والخادم/): كثيرًا ما تكون النشر المادي للطبقة العليا على آلة مختلفة عن البقية.
- [الكتلة الأحادية المعيارية](../الكتلة-الأحادية-المعيارية/): تقسّم حسب قدرة الأعمال أولًا، وكثيرًا بطبقات داخل كل وحدة.
- [الأنابيب والمرشحات](../الأنابيب-والمرشحات/): نمط بنيوي آخر من POSA1، منظم حول تدفق البيانات بدلًا من مستويات التجريد.

## المراجع وقراءات إضافية

- Frank Buschmann وRegine Meunier وHans Rohnert وPeter Sommerlad وMichael Stal، *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*، Wiley، 1996. نمط «Layers». <https://www.wiley.com/en-us/Pattern-Oriented+Software+Architecture%2C+Volume+1%2C+A+System+of+Patterns-p-9780471958697>
- Mark Richards وNeal Ford، *Fundamentals of Software Architecture: An Engineering Approach*، O'Reilly Media، 2020. فصل عن أسلوب المعمارية الطبقية، بما في ذلك الطبقات المفتوحة والمغلقة والنمط المضاد للبالوعة.
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. الفصل 1، «Layering». <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «PresentationDomainDataLayering»، martinfowler.com، 2015. <https://martinfowler.com/bliki/PresentationDomainDataLayering.html>
- Edsger W. Dijkstra، «The structure of the 'THE'-multiprogramming system»، *Communications of the ACM* 11(5)، 1968. <https://doi.org/10.1145/363095.363143>
- David Garlan وMary Shaw، «An Introduction to Software Architecture»، التقرير التقني لجامعة كارنيغي ميلون CMU-CS-94-166، 1994. يناقش الأنظمة الطبقية أسلوبًا معماريًا. <https://www.cs.cmu.edu/afs/cs/project/able/www/paper_abstracts/intro_softarch.html>
- Microsoft، «N-tier architecture style»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/n-tier>
- Microsoft، «Common web application architectures»، أدلة معمارية .NET. <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures>
- ويكيبيديا، «Multitier architecture». <https://en.wikipedia.org/wiki/Multitier_architecture>
