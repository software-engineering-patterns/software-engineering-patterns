---
title: المعمارية السداسية
slug: المعمارية-السداسية
category: architecture
kind: pattern
summary: ضع منطق التطبيق في المركز، ولا تدعه يتحدث إلى العالم الخارجي إلا عبر منافذ يعرّفها، وصِل كل تقنية بمنفذ بمحوّل قابل للاستبدال.
aliases:
  - المعمارية السداسية
  - المنافذ والمحوّلات
  - Hexagonal Architecture
  - Ports and Adapters
tags:
  - architecture-style
  - testability
  - dependency-inversion
  - domain-isolation
related:
  - معمارية-البصلة
  - المعمارية-النظيفة
  - المعمارية-الطبقية
  - المحوّل
  - مبدأ-عكس-التبعية
  - نواة-وظيفية-غلاف-أمري
  - طبقة-مكافحة-الفساد
  - بديل-الاختبار
---
# المعمارية السداسية

## ملخص

تضع المعمارية السداسية، التي سمّاها أليستير كوكبيرن أيضًا المنافذ والمحوّلات، التطبيق في المنتصف وكل شيء آخر (واجهات المستخدم، وقواعد البيانات، ووسطاء الرسائل، والخدمات الأخرى، وأدوات الاختبار) خارجه. يعلن التطبيق منافذ: واجهات، بمفرداته الخاصة، لكل محادثة يجريها مع الخارج. وتترجم المحوّلات بين منفذ وتقنية واحدة محددة. ولأن التطبيق لا يعتمد إلا على منافذه، تستطيع قيادته من اختبار بالسهولة نفسها التي تقوده بها من طلب ويب، وتبديل قاعدة بيانات أو مزوّد دفع دون لمس المنطق.

## أسماء أخرى

المنافذ والمحوّلات. وهو الاسم الذي فضّله كوكبيرن لاحقًا؛ و«السداسية» تشير إلى الرسم فقط، الذي تترك جوانبه الستة مجالًا لإظهار عدة منافذ، ولا علاقة لها بوجود ستة من أي شيء.

## الغرض

السماح بقيادة التطبيق بالتساوي بواسطة المستخدمين، أو البرامج، أو الاختبارات الآلية، أو النصوص الدفعية، وبتطويره واختباره بمعزل عن أجهزته وقواعد بياناته وقت التشغيل النهائية.

## المشكلة

خذ خدمة تقديم طلبات. للنسخة الأولى النموذجية معالج مسار HTTP يحلل الطلب، ويفتح معاملة قاعدة بيانات، ويشغّل بعض SQL لتحميل العميل والمنتجات، ويحسب الإجمالي بخصم، ويستدعي مجموعة تطوير البرمجيات (SDK) لمزوّد الدفع، ويُدرج الطلب، ويرسل بريد تأكيد. إنه نحو 150 سطرًا، ويعمل.

بعد ستة أشهر تظهر المشكلات. اختبار قاعدة الخصم يتطلب قاعدة بيانات عاملة وطبقة HTTP محاكاة، فيكتب الفريق اختبارات قليلة وبطيئة. ويريد العمل أن تصل الطلبات من طابور رسائل لشريك أيضًا، ما يعني نسخ المعالج واستبدال التحليل في أعلاه. وتنتقل الشركة إلى مزوّد دفع جديد، فيتبين أن أنواع SDK منسوجة في منطق الطلبات. وكل تغيير يخاطر بكسر شيء، لأن قواعد العمل والتقنية متشابكة في دالة واحدة.

كان يُفترض أن تمنع [المعمارية الطبقية](../المعمارية-الطبقية/) هذا، لكن الطبقات تميل إلى التسرب: «طبقة العمل» تستورد طبقة قاعدة البيانات، وأنواع قاعدة البيانات تتسلق صعودًا، وواجهة المستخدم تتسلل إليها المنطق. ولاحظ كوكبيرن أن اللاتماثل بين «الأعلى» و«الأسفل» كان الجاني الحقيقي. فواجهة المستخدم وقاعدة البيانات كلتاهما مجرد أشياء خارجية يتحدث إليها التطبيق.

## السياق والقوى المؤثرة

- **ينبغي أن يكون منطق العمل قابلًا للاختبار دون بنية تحتية.** تحتاج الاختبارات السريعة الحتمية إلى أن يعمل المنطق دون قاعدة بيانات، أو شبكة، أو ساعة.
- **هناك أكثر من طريق للدخول.** يُطلق HTTP، وواجهة سطر الأوامر، ومستهلك الرسائل، والمهمة المجدولة، والاختبارات كلها حالات الاستخدام نفسها.
- **هناك أكثر من طريق للخروج.** للتخزين، والمدفوعات، والبريد، والخدمات الأخرى كلٌّ منها نسخ حقيقية وزائفة، وتُستبدل على مر السنين.
- **ينبغي ألا تملي التقنية نموذج المجال.** ينبغي ألا تشكّل تعليقات ORM التوضيحية أو أنواع SDK كيفية نمذجتك للطلب.
- **لعدم المباشرة كلفة.** كل منفذ واجهة مع تطبيقين على الأقل يجب إبقاؤهما متزامنين.
- **يحتاج أعضاء الفريق إلى قاعدة بسيطة.** الحد الذي يتطلب حكمًا على كل ملف يتآكل؛ وقاعدة واحدة عن اتجاه التبعية أسهل حفظًا.

## الحل

قسّم النظام إلى داخل وخارج، واجعل كل التبعيات تشير إلى الداخل.

- **التطبيق (المسدس)**: حالات الاستخدام ومنطق المجال. لا يستورد شيئًا تقنيًا.
- **المنافذ**: واجهات يملكها التطبيق، مسمّاة لغرض المحادثة، لا للتقنية. وهي نوعان:
  - **المنافذ القائدة (الأولية)** ما يستدعيه الخارج ليجعل التطبيق يفعل شيئًا، مثل `PlaceOrder`.
  - **المنافذ المقودة (الثانوية)** ما يستدعيه التطبيق حين يحتاج إلى شيء من الخارج، مثل `OrderRepository` أو `PaymentGateway`.
- **المحوّلات**: واحد لكل تقنية لكل منفذ. **المحوّل القائد** (معالج HTTP، أو مستهلك طابور، أو اختبار) يحوّل حدثًا خارجيًا إلى استدعاء على منفذ قائد. و**المحوّل المقود** (مستودع Postgres، أو بوابة مدعومة بـStripe، أو بديل زائف في الذاكرة) يطبّق منفذًا مقودًا باستخدام تقنية محددة.
- **المهيِّئ**: شيفرة البدء، التي تُسمّى كثيرًا جذر التركيب، التي تختار المحوّلات وتوصلها بالتطبيق.

المنافذ المقودة هي [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/) عمليًا: يعرّف التطبيق الواجهة وتطبّقها البنية التحتية، فتشير تبعية الشيفرة المصدرية من قاعدة البيانات نحو المجال رغم أن التحكم يتدفق من المجال نحو قاعدة البيانات. وكل محوّل نسخة من نمط التصميم [المحوّل](../المحوّل/).

## البنية

```mermaid
flowchart LR
    HTTP[HTTP adapter] --> PO
    Queue[Partner queue adapter] --> PO
    Test[Test harness] --> PO
    subgraph App["Application"]
        PO([Driving port: PlaceOrder]) --> UC[Order placement logic]
        UC --> Repo([Driven port: OrderRepository])
        UC --> Pay([Driven port: PaymentGateway])
    end
    Repo --> PG[Postgres adapter]
    Repo --> Mem[In-memory adapter]
    Pay --> Stripe[Payment provider adapter]
    Pay --> FakePay[Fake payment adapter]
```

على اليسار، يستدعي كل محوّل قائد المنفذ نفسه. وعلى اليمين، لكل منفذ مقود أكثر من محوّل: واحد حقيقي للإنتاج وواحد زائف للاختبارات والتطوير المحلي. والصورة من اليسار إلى اليمين متعمدة. فقد أعاد كوكبيرن رسم الطبقات جانبيًا حتى لا يكون أي شيء خارجي «تحت» التطبيق؛ كلٌّ منها ببساطة خارجه.

## مثال

يعرّف التطبيق منافذه ومنطقه بـTypeScript عادية، دون استيراد من خارج المسدس.

```typescript
// application/ports.ts
export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }
export interface Order { id: string; customerId: string; lines: OrderLine[]; totalCents: number; status: "paid" | "payment-failed" }

export interface PlaceOrder {
  // Driving port
  execute(command: { customerId: string; lines: OrderLine[]; couponCode?: string }): Promise<Order>;
}

export interface OrderRepository {
  // Driven port
  save(order: Order): Promise<void>;
  countPaidOrders(customerId: string): Promise<number>;
}

export interface PaymentGateway {
  // Driven port
  charge(customerId: string, amountCents: number, idempotencyKey: string): Promise<"approved" | "declined">;
}

export interface IdGenerator { next(): string }
```

```typescript
// application/place-order.ts
import type { IdGenerator, Order, OrderRepository, PaymentGateway, PlaceOrder } from "./ports.js";

export class PlaceOrderService implements PlaceOrder {
  constructor(
    private readonly orders: OrderRepository,
    private readonly payments: PaymentGateway,
    private readonly ids: IdGenerator,
  ) {}

  async execute(command: Parameters<PlaceOrder["execute"]>[0]): Promise<Order> {
    if (command.lines.length === 0) throw new Error("An order needs at least one line");
    const subtotal = command.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
    const discount = await this.discountFor(command.customerId, command.couponCode, subtotal);
    const id = this.ids.next();
    const outcome = await this.payments.charge(command.customerId, subtotal - discount, id);
    const order: Order = {
      id,
      customerId: command.customerId,
      lines: command.lines,
      totalCents: subtotal - discount,
      status: outcome === "approved" ? "paid" : "payment-failed",
    };
    await this.orders.save(order);
    return order;
  }

  // Business rule: 10% off a first order with the WELCOME coupon.
  private async discountFor(customerId: string, coupon: string | undefined, subtotal: number): Promise<number> {
    if (coupon !== "WELCOME") return 0;
    return (await this.orders.countPaidOrders(customerId)) === 0 ? Math.round(subtotal * 0.1) : 0;
  }
}
```

تعيش المحوّلات في الخارج. هنا محوّل قائد مبني على أنواع الويب القياسية `Request` و`Response`، ومحوّل مقود فوق واجهة عميل SQL دنيا:

```typescript
// adapters/http-place-order.ts
import type { PlaceOrder } from "../application/ports.js";

export function placeOrderHandler(useCase: PlaceOrder) {
  return async (request: Request): Promise<Response> => {
    const body = (await request.json()) as { customer_id?: string; items?: { sku: string; qty: number; price_cents: number }[]; coupon?: string };
    if (!body.customer_id || !Array.isArray(body.items)) return Response.json({ error: "customer_id and items are required" }, { status: 400 });
    try {
      const order = await useCase.execute({
        customerId: body.customer_id,
        lines: body.items.map((i) => ({ sku: i.sku, quantity: i.qty, unitPriceCents: i.price_cents })),
        couponCode: body.coupon,
      });
      return Response.json({ order_id: order.id, total_cents: order.totalCents, status: order.status }, { status: 201 });
    } catch (error) {
      return Response.json({ error: (error as Error).message }, { status: 422 });
    }
  };
}

// adapters/sql-order-repository.ts
import type { Order, OrderRepository } from "../application/ports.js";

export interface SqlClient { query<R>(sql: string, params: unknown[]): Promise<R[]> }

export class SqlOrderRepository implements OrderRepository {
  constructor(private readonly db: SqlClient) {}

  async save(order: Order): Promise<void> {
    await this.db.query(
      "INSERT INTO orders (id, customer_id, total_cents, status, lines) VALUES ($1, $2, $3, $4, $5)",
      [order.id, order.customerId, order.totalCents, order.status, JSON.stringify(order.lines)],
    );
  }

  async countPaidOrders(customerId: string): Promise<number> {
    const [row] = await this.db.query<{ n: string }>("SELECT count(*) AS n FROM orders WHERE customer_id = $1 AND status = 'paid'", [customerId]);
    return Number(row?.n ?? 0);
  }
}
```

الاختبار مجرد محوّل قائد آخر، بمحوّلات مقودة في الذاكرة خلف المسدس:

```typescript
import { strict as assert } from "node:assert";
import { PlaceOrderService } from "./application/place-order.js";
import type { Order, OrderRepository, PaymentGateway } from "./application/ports.js";

class InMemoryOrders implements OrderRepository {
  readonly saved: Order[] = [];
  async save(order: Order) { this.saved.push(order); }
  async countPaidOrders(customerId: string) { return this.saved.filter((o) => o.customerId === customerId && o.status === "paid").length; }
}
const approveAll: PaymentGateway = { charge: async () => "approved" };
let seq = 0;

const orders = new InMemoryOrders();
const placeOrder = new PlaceOrderService(orders, approveAll, { next: () => `ord_${++seq}` });

const first = await placeOrder.execute({ customerId: "c1", lines: [{ sku: "MUG", quantity: 2, unitPriceCents: 1_500 }], couponCode: "WELCOME" });
assert.equal(first.totalCents, 2_700);
const second = await placeOrder.execute({ customerId: "c1", lines: [{ sku: "MUG", quantity: 2, unitPriceCents: 1_500 }], couponCode: "WELCOME" });
assert.equal(second.totalCents, 3_000);
```

في الإنتاج، يبني جذر التركيب `new PlaceOrderService(new SqlOrderRepository(pool), new ProviderPaymentGateway(apiKey), uuidGenerator)` ويمرره إلى `placeOrderHandler`. ويستقبل مستهلك طابور الشريك نسخة `PlaceOrderService` نفسها. ولا تتغير أي شيفرة عمل لأيٍّ منهما.

## متى تستخدمه

- حين يكون للتطبيق منطق عمل ذو معنى يستحق اختبارات سريعة معزولة.
- حين تُطلق حالات الاستخدام نفسها من عدة قنوات: HTTP، والمراسلة، والمهام المجدولة، وأدوات سطر الأوامر.
- حين يُرجَّح استبدال التبعيات الخارجية (قواعد البيانات، ومزوّدي الدفع، والبريد، والخدمات الأخرى) أو تحتاج إلى بدائل زائفة واقعية.
- حين تريد تأجيل قرارات التقنية وبناء النواة أولًا مقابل محوّلات في الذاكرة.
- حين تعمل عدة فرق على الخدمة نفسها، وتساعدهم قاعدة تبعية واحدة بسيطة على الحفاظ على الحد.

## متى لا تستخدمه

- حين تكون الخدمة في الغالب بيانات تدخل وبيانات تخرج: طبقة رقيقة للإنشاء والقراءة والتحديث والحذف (CRUD) فوق قاعدة بيانات. فالمنافذ ستعكس الجداول ولن تضيف شيئًا.
- حين يكون التطبيق نصًا صغيرًا أو نموذجًا أوليًا قصير العمر، حيث يكلّف عدم المباشرة أكثر مما يوفّر.
- حين يعتمد الأداء على ميزات خاصة بالتقنية (التحميل بالجملة، والحساب في جانب قاعدة البيانات) سيخفيها منفذ عام. وما زلت تستطيع استخدام النمط، بمنافذ مشكّلة حول تلك القدرات.
- حين لا يكون الفريق مستعدًا لصيانة البدائل الزائفة. فالمنفذ المقود بمحوّل واحد فقط ولا اختبارات مقابله طقوس.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| منطق العمل قابل للاختبار دون بنية تحتية | واجهات، وملفات، وشيفرة تخطيط أكثر |
| القنوات الجديدة محوّلات جديدة، لا نسخ للمنطق | التخطيط بين النماذج الخارجية والداخلية متكرر |
| يمكن استبدال التقنية خلف منفذ | المنافذ المصممة بعمومية مفرطة تخفي قدرات مفيدة |
| قاعدة واحدة واضحة: التبعيات تشير إلى الداخل | قد تنحرف البدائل الزائفة عن السلوك الحقيقي ما لم تُختبر مقابل العقد نفسه |
| يشجع النمذجة بمصطلحات العمل لا بمصطلحات الجداول | قد يجد القادمون الجدد عدم المباشرة مربكًا في البداية |

التوتر المحوري بين العزل والمباشرة. فكل منفذ يشتري لك حدًا فاصلًا للاختبار والاستبدال، وكل منفذ طبقة ترجمة يجب أن تكتبها وتُبقيها صحيحة. ضع المنافذ حيث يكون العالم الخارجي متغيرًا أو بطيئًا حقًا (التخزين، والخدمات الخارجية، والساعات، والمراسلة)، وأبقِ الداخل حرًا ليكون شيفرة عادية، دون اختراع منافذ بين قطع منطقك الخاص.

## ملاحظات التنفيذ

- **سمِّ المنافذ حسب الغرض.** يُقرأ `PaymentGateway.charge` نيةَ عمل؛ ويسرّب `StripeClient.createPaymentIntent` اسم مورّد.
- **اكتب اختبارات عقد للمنافذ المقودة.** شغّل مجموعة الاختبارات نفسها مقابل المحوّل الحقيقي والبديل الزائف، فيبقى البديل الزائف صادقًا.
- **أبقِ الترجمة في المحوّلات.** يتوقف JSON بالأحرف الصغيرة والشرطات السفلية، وصفوف قاعدة البيانات، وأنواع SDK عند المحوّل. وفي الداخل، استخدم أنواعك الخاصة.
- **المعاملات شأن خارجي** ما زال الداخل يحتاجه. ونهج شائع منفذ مقود مثل `UnitOfWork`، أو محوّل قائد يغلّف حالة الاستخدام في معاملة.
- **لا تخلطها بالطبقات.** للسداسية منطقتان (داخل وخارج)، لا مكدس. وتحسّن [معمارية البصلة](../معمارية-البصلة/) و[المعمارية النظيفة](../المعمارية-النظيفة/) الداخل إلى حلقات؛ وتترك السداسية بنيتها الداخلية مفتوحة.
- **مكافحة الفساد عند الحافة.** حين يكون نموذج خارجي فوضويًا، قد ينمو محوّل مقود إلى [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/).

## استخدامات معروفة

- طوّر أليستير كوكبيرن الفكرة في التسعينيات ونشرها باسم «Hexagonal Architecture» على موقعه عام 2005.
- يطبّق *Growing Object-Oriented Software, Guided by Tests* لستيف فريمان ونات برايس المنافذ والمحوّلات في مثاله العملي كله.
- يوصي *Implementing Domain-Driven Design* لفون فيرنون بالسداسية موطنًا طبيعيًا لنموذج المجال.
- يصف إرشاد معمارية .NET من Microsoft «المعمارية النظيفة» بأنها تُعرف أيضًا بالسداسية أو المنافذ والمحوّلات، ويعرضها في تطبيق eShopOnWeb المرجعي.

## أنماط ذات صلة

- [معمارية البصلة](../معمارية-البصلة/): تضيف طبقات متحدة المركز داخل المسدس، بنموذج المجال في المركز.
- [المعمارية النظيفة](../المعمارية-النظيفة/): توليف للسداسية، والبصلة، وغيرهما، بحلقات مسمّاة وقاعدة تبعية صارمة.
- [المعمارية الطبقية](../المعمارية-الطبقية/): الأسلوب من الأعلى إلى الأسفل الذي تتفاعل السداسية ضده.
- [المحوّل](../المحوّل/): نمط التصميم الذي يجسّده كل محوّل.
- [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/): المبدأ وراء المنافذ المقودة.
- [نواة وظيفية، غلاف أمري](../نواة-وظيفية-غلاف-أمري/): نظرة وظيفية إلى تقسيم الداخل والخارج نفسه.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): محوّل غني يحمي الداخل من نموذج أجنبي.
- [بديل الاختبار](../بديل-الاختبار/): ما هي المحوّلات المقودة في جانب الاختبار.

## المراجع وقراءات إضافية

- Alistair Cockburn، «Hexagonal architecture»، alistair.cockburn.us، 2005. <https://alistair.cockburn.us/hexagonal-architecture/>
- Alistair Cockburn وJuan Manuel Garrido de Paz، *Hexagonal Architecture Explained*، Humans and Technology، 2024.
- Steve Freeman وNat Pryce، *Growing Object-Oriented Software, Guided by Tests*، Addison-Wesley، 2009. <http://www.growing-object-oriented-software.com/>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013. يناقش الفصل 4 السداسية بين معماريات أخرى.
- Microsoft، «Common web application architectures»، أدلة معمارية .NET. <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures>
- Martin Fowler، «Presentation Domain Data Layering»، martinfowler.com، 2015. <https://martinfowler.com/bliki/PresentationDomainDataLayering.html>
- ويكيبيديا، «Hexagonal architecture (software)». <https://en.wikipedia.org/wiki/Hexagonal_architecture_(software)>
