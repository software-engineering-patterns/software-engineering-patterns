---
title: طبقة الخدمة
slug: طبقة-الخدمة
category: enterprise-application
kind: pattern
summary: عرّف حد التطبيق مجموعةً من العمليات التي تنسّق منطق النطاق، والمعاملات، والآثار الجانبية، حتى يحصل كل عميل على السلوك نفسه.
aliases:
  - طبقة الخدمة
  - طبقة التطبيق
  - طبقة خدمات التطبيق
  - Service Layer
  - Application layer
  - Application service layer
tags:
  - poeaa
  - layering
  - transactions
  - application-boundary
related:
  - خدمة-التطبيق
  - خدمة-النطاق
  - نموذج-النطاق
  - نص-المعاملة
  - الواجهة
  - الواجهة-البعيدة
  - المعمارية-الطبقية
  - وحدة-العمل
---
# طبقة الخدمة

## ملخص

طبقة الخدمة مجموعة من عمليات التطبيق، مثل `placeOrder` أو `refundPayment`، تجلس بين العالم الخارجي (متحكمات الويب، ومستهلكي الرسائل، وأدوات سطر الأوامر) ومنطق النطاق. تملك كل عملية المعاملة، وتستدعي منطق النطاق، وتطلق الآثار الجانبية مثل رسائل البريد الإلكتروني والأحداث. ويستدعي كل عميل العمليات نفسها، فيتصرف تطبيق الويب، وواجهة الهاتف البرمجية، والمهمة الليلية كلها بالطريقة نفسها.

## أسماء أخرى

طبقة التطبيق، أو طبقة خدمات التطبيق. وفي [التصميم الموجه بالنطاق](https://en.wikipedia.org/wiki/Domain-driven_design)، كل عملية في هذه الطبقة [خدمة التطبيق](../خدمة-التطبيق/).

## الغرض

تعريف حد التطبيق بطبقة من الخدمات تؤسس مجموعة من العمليات المتاحة وتنسّق استجابة التطبيق في كل عملية. وهذا قريب من صياغة فهرس PoEAA نفسه؛ والمغزى العملي إبقاء التنسيق خارج واجهة المستخدم ونموذج النطاق كليهما.

## المشكلة

بدأ سوق إلكتروني بواجهة متجر على الويب. ونما منطق «تقديم الطلب» داخل متحكم HTTP: حلّل الطلب، وابدأ معاملة، وحمّل السلة، واستدعِ نموذج النطاق لإنشاء طلب، واحجز المخزون، وثبّت، وأرسل بريد تأكيد، وانشر حدثًا للمستودع.

ثم جاءت واجهة برمجية للهاتف. نسخ أحدهم المتحكم وكيّفه، ناسيًا نشر حدث المستودع. ثم جاءت مهمة استيراد جماعي لعملاء الأعمال، استدعت نموذج النطاق مباشرة وتخطت حجز المخزون كليًا. ثم شاشة إدارة. والآن تفعل أربع نقاط دخول الشيء نفسه تقريبًا بطرق مختلفة قليلًا، ويجب تطبيق كل إصلاح خلل أربع مرات.

نموذج النطاق سليم. ما ينقص مكان واحد يقول «هذا ما يعنيه تقديم طلب لهذا التطبيق»: أي الكائنات تُحمّل، وأي معاملة تُفتح، وأي الآثار الجانبية تُطلق، وبأي ترتيب.

## السياق والقوى المؤثرة

- **عملاء كثيرون، سلوك واحد.** يجب أن يطبّق عملاء الويب، والهاتف، والدفعات، والمراسلة، والإدارة كلهم العملية نفسها بالطريقة نفسها.
- **المعاملات تحتاج إلى مالك.** يجب أن يقرر أحد أين تبدأ المعاملة وتنتهي. والمتحكمات المكان الخاطئ، وينبغي ألا تعرف كائنات النطاق شيئًا عن المعاملات.
- **الآثار الجانبية تمتد عبر الأنظمة.** كثيرًا ما تلمس العملية قاعدة البيانات، وسمسار رسائل، والبريد الإلكتروني، ومزوّد دفع. وتنسيقها منطق تطبيق، لا منطق نطاق.
- **الأمن والتحقق يتكرران.** تنتمي فحوص التخويل والتحقق من المدخلات إلى الحد، مرة واحدة.
- **الرقيق جيد، والفارغ هدر.** الطبقة التي لا تفعل إلا تمرير الاستدعاءات تضيف مواربة بلا قيمة.
- **ينبغي أن يبقى منطق النطاق في النطاق.** شيفرة التنسيق التي تبدأ باتخاذ قرارات العمل تقود إلى [نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/).

## الحل

اجمع حالات استخدام التطبيق في أصناف أو وحدات خدمة، عملية عامة واحدة لكل حالة استخدام. كل عملية:

1. تقبل مدخلات عادية (أمرًا أو [كائن نقل البيانات](../كائن-نقل-البيانات/))، لا طلبات HTTP أو أنواع واجهة المستخدم.
2. تفحص التخويل وتتحقق من شكل المدخلات.
3. تفتح معاملة، كثيرًا عبر [وحدة العمل](../وحدة-العمل/).
4. تحمّل كائنات النطاق، وتستدعي سلوكها، وتحفظها؛ أو، للتطبيقات الأبسط، تشغّل [نص المعاملة](../نص-المعاملة/) مباشرة.
5. تثبّت، ثم تطلق الآثار الجانبية مثل الإشعارات وأحداث التكامل.
6. تعيد نتيجة عادية.

يصف فاولر نكهتين. في أسلوب **واجهة النطاق**، طبقة الخدمة [الواجهة](../الواجهة/) رقيقة فوق [نموذج النطاق](../نموذج-النطاق/) غني، ويعيش كل منطق العمل تقريبًا في النموذج. وفي أسلوب **نص العملية**، تحتوي الخدمات منطق التطبيق بنفسها، نصوصَ معاملات، ولا تفوّض إلا قواعد النطاق المشتركة. ويميّز أيضًا *منطق النطاق* (قواعد عن العمل نفسه) من *منطق التطبيق* (التنسيق، والإشعارات، وسير العمل)، وطبقة الخدمة هي حيث ينتمي منطق التطبيق.

المشاركون:

- **العملاء**: المتحكمات، ومعالجات الرسائل، والمجدولات، والاختبارات. يترجمون بروتوكولهم إلى استدعاءات خدمة.
- **عمليات الخدمة**: واحدة لكل حالة استخدام، تملك المعاملة والتنسيق.
- **منطق النطاق**: نموذج نطاق، أو وحدات جداول، أو دوال قواعد مشتركة.
- **منافذ البنية التحتية**: المستودعات، والبوابات، والمُشعِرات، وناشرو الأحداث، تُحقن في الخدمات.

## البنية

```mermaid
flowchart TB
    W[Web controller] --> S
    M[Mobile API] --> S
    B[Batch import job] --> S
    Q[Message consumer] --> S
    subgraph S[Service layer]
      PO[placeOrder]
      CO[cancelOrder]
    end
    PO --> D[Domain model]
    CO --> D
    PO --> R[(Repositories)]
    PO --> N[Notifier and event publisher]
    R --> DB[(Database)]
```

يستدعي العملاء الأربعة كلهم الآن `placeOrder`. وتقرر الخدمة حد المعاملة، وتحمّل التجميعات وتحفظها عبر المستودعات، وتستدعي المُشعِر بعد التثبيت. ولا يعرف نموذج النطاق تحتها شيئًا عمّن استدعى أو كيف ستُعرض النتيجة.

## مثال

```typescript
// Domain (simplified): the rules live here.
export class DomainError extends Error {}

export class Order {
  private constructor(
    readonly id: string,
    readonly customerId: string,
    readonly lines: ReadonlyArray<{ sku: string; quantity: number; unitPriceCents: number }>,
    private status: "placed" | "canceled",
  ) {}
  static place(customerId: string, lines: Order["lines"]): Order {
    if (lines.length === 0) throw new DomainError("Order needs at least one line");
    return new Order(crypto.randomUUID(), customerId, lines, "placed");
  }
  get totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
  cancel(): void {
    if (this.status !== "placed") throw new DomainError(`Order is already ${this.status}`);
    this.status = "canceled";
  }
}

// Ports the service depends on.
export interface Catalog { pricesFor(skus: string[]): Promise<Map<string, number>> }
export interface Inventory { reserve(orderId: string, lines: { sku: string; quantity: number }[]): Promise<void> }
export interface OrderRepository { get(id: string): Promise<Order>; save(order: Order): Promise<void> }
export interface UnitOfWork { run<T>(work: () => Promise<T>): Promise<T> }
export interface Notifier { orderConfirmation(order: Order): Promise<void> }
export interface EventPublisher { publish(type: string, payload: object): Promise<void> }

// Input and output are plain data, not HTTP types.
export interface PlaceOrderCommand {
  actorId: string;
  customerId: string;
  lines: { sku: string; quantity: number }[];
}
export interface PlaceOrderResult { orderId: string; totalCents: number }

export class ForbiddenError extends Error {}

export class OrderService {
  constructor(
    private readonly deps: {
      uow: UnitOfWork;
      orders: OrderRepository;
      catalog: Catalog;
      inventory: Inventory;
      notifier: Notifier;
      events: EventPublisher;
      canActFor: (actorId: string, customerId: string) => Promise<boolean>;
    },
  ) {}

  async placeOrder(command: PlaceOrderCommand): Promise<PlaceOrderResult> {
    if (!(await this.deps.canActFor(command.actorId, command.customerId))) {
      throw new ForbiddenError("Not allowed to order for this customer");
    }

    const order = await this.deps.uow.run(async () => {
      const prices = await this.deps.catalog.pricesFor(command.lines.map((l) => l.sku));
      const priced = command.lines.map((l) => {
        const unitPriceCents = prices.get(l.sku);
        if (unitPriceCents === undefined) throw new DomainError(`Unknown product ${l.sku}`);
        return { ...l, unitPriceCents };
      });
      const placed = Order.place(command.customerId, priced); // domain rule
      await this.deps.inventory.reserve(placed.id, command.lines);
      await this.deps.orders.save(placed);
      return placed;
    });

    // Side effects after commit; failures here must not undo the order.
    await this.deps.events.publish("order.placed", { orderId: order.id, totalCents: order.totalCents });
    await this.deps.notifier.orderConfirmation(order).catch((e) => console.error("email failed", e));

    return { orderId: order.id, totalCents: order.totalCents };
  }

  async cancelOrder(actorId: string, orderId: string): Promise<void> {
    await this.deps.uow.run(async () => {
      const order = await this.deps.orders.get(orderId);
      if (!(await this.deps.canActFor(actorId, order.customerId))) throw new ForbiddenError("Not your order");
      order.cancel();
      await this.deps.orders.save(order);
    });
    await this.deps.events.publish("order.canceled", { orderId });
  }
}
```

عميلان يستخدمان العملية نفسها:

```typescript
declare const orderService: OrderService;
declare function currentUserId(request: Request): string;

// HTTP controller: translate protocol, call service, translate result.
export async function postOrder(request: Request): Promise<Response> {
  const body = (await request.json()) as Omit<PlaceOrderCommand, "actorId">;
  try {
    const result = await orderService.placeOrder({ ...body, actorId: currentUserId(request) });
    return Response.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof ForbiddenError) return new Response(null, { status: 403 });
    if (error instanceof DomainError) return Response.json({ error: error.message }, { status: 422 });
    throw error;
  }
}

// Bulk import job: same operation, same rules, no copy-paste.
export async function importOrders(rows: { customerId: string; sku: string; quantity: number }[]): Promise<void> {
  for (const row of rows) {
    await orderService.placeOrder({
      actorId: "system:bulk-import",
      customerId: row.customerId,
      lines: [{ sku: row.sku, quantity: row.quantity }],
    });
  }
}
```

يعرف المتحكم HTTP ولا شيء عن المعاملات. وتعرف مهمة الاستيراد صفوف CSV ولا شيء عن حجز المخزون. ويحمل `Order.place` و`Order.cancel` قواعد العمل. ويحمل `OrderService` الوصفة: خوّل، وافتح وحدة عمل، واستدعِ النطاق، واحفظ، ثم أشعر. ونشر الأحداث بعد التثبيت بسيط لكنه قد يفقد حدثًا إن انهارت العملية بينهما؛ ويسد نمط [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/) تلك الفجوة.

## متى تستخدمه

- حين يكون للتطبيق أكثر من نوع واحد من العملاء (الويب، والهاتف، والواجهة البرمجية، والدفعات، والمراسلة) ينفّذون العمليات نفسها.
- حين تحتاج العمليات إلى معاملات تمتد عبر عدة كائنات نطاق أو مستودعات.
- حين تطلق العمليات آثارًا جانبية عبر الأنظمة: رسائل بريد، وأحداث، واستدعاءات دفع، وسجلات تدقيق.
- حين تريد قائمة واضحة بما يستطيع التطبيق فعله، مفيدة للتخويل، والتوثيق، والاختبار.
- حين تستخدم [نموذج النطاق](../نموذج-النطاق/) وتحتاج إلى مكان خارجه لتنسيق الاستمرارية والبنية التحتية.
- حين تخطط لكشف العمليات عن بُعد وتريد واجهة محلية تضع أمامها [الواجهة البعيدة](../الواجهة-البعيدة/).

## متى لا تستخدمه

- لتطبيق صغير بعميل واحد ومنطق بسيط، حيث المتحكمات التي تستدعي نصوص المعاملات مباشرة واضحة بما يكفي.
- حين تكون كل طريقة خدمة مجرد تمرير لاستدعاء إلى طريقة نطاق واحدة بلا معاملة، أو تخويل، أو آثار جانبية. فتلك الطبقة عبء خالص.
- مكانًا لوضع قواعد العمل لأنه مريح. فالقواعد التي تنتمي إلى العمل تنتمي إلى النطاق؛ ونقلها لأعلى ينتج [نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/).
- حدًا شبكيًا افتراضيًا. فطبقة الخدمة واجهة برمجية داخل العملية؛ وجعل كل استدعاء بعيدًا يضيف زمن استجابة وأنماط إخفاق. أضف الاستدعاء البعيد عن قصد.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تطبيق واحد لكل حالة استخدام لكل عميل | تضيف طبقة، ومواربتها، إلى كل طلب |
| مالك واضح للمعاملات والآثار الجانبية | خطر أن تصبح مكبًّا لمنطق العمل |
| مكان مركزي للتخويل والتحقق من المدخلات | قد تنمو إلى «خدمات إلهية» كبيرة إن لم تُقسَّم حسب حالة الاستخدام أو المجال |
| يبقى نموذج النطاق خاليًا من شواغل البنية التحتية | قد تبدو الخدمات الرقيقة شيفرة متكررة في التطبيقات البسيطة |
| سهولة اختبار حالات الاستخدام بمستودعات ومُشعِرات زائفة | التمييز بين منطق التطبيق ومنطق النطاق يحتاج حكمًا |
| درز طبيعي للواجهات البعيدة، والواجهات البرمجية، والمراسلة | قد تخفي حدود المعاملات الخشنة مشكلات التنازع |

التوتر المحوري بين التنسيق الرقيق والمنطق الزاحف. طبقة الخدمة الجيدة تُقرأ كوصفة قصيرة: افحص، وحمّل، واستدعِ، واحفظ، وأشعر. ولحظة أن تبدأ بحساب الخصومات أو تقرير هل يمكن إلغاء طلب، تتسرب قواعد العمل من النطاق، وسيخطئ فيها العميل التالي الذي يتجاوز الخدمة. ونصيحة فاولر إبقاء الطبقة أرق ما يمكن، وتذكّر أنه إن كان لديك عميل واحد ولا تعقيد في المعاملات، فقد لا تحتاجها إطلاقًا.

## ملاحظات التنفيذ

- **عملية واحدة لكل حالة استخدام.** سمِّ العمليات بما يريده المستخدم (`placeOrder`، و`requestRefund`)، لا بأفعال CRUD على الجداول.
- **مدخلات ومخرجات عادية.** اقبل أوامر أو كائنات نقل بيانات وأعد نتائج عادية. ولا تدع أبدًا أنواع HTTP، أو واجهة المستخدم، أو مخطِّط الكائنات العلائقي تعبر الحد.
- **امتلك المعاملة.** افتحها وثبّتها في الخدمة، عادةً عبر [وحدة العمل](../وحدة-العمل/). أبقِ المعاملات قصيرة وتجنب الاستدعاءات الشبكية داخلها حين تستطيع.
- **الآثار الجانبية بعد التثبيت.** أرسل رسائل البريد وانشر الأحداث بعد نجاح المعاملة، أو سجّلها في صندوق صادر داخلها.
- **قسّم حسب المجال.** اجمع العمليات حسب النطاق الفرعي (`OrderService`، و`BillingService`) أو استخدم صنفًا واحدًا لكل حالة استخدام لتجنب خدمة واحدة متضخمة.
- **ميّزها عن خدمات النطاق.** تحمل [خدمة النطاق](../خدمة-النطاق/) منطق عمل لا يناسب كيانًا واحدًا وتعيش في طبقة النطاق. وعملية طبقة الخدمة تنسّق؛ وينبغي ألا تكون موطن قواعد العمل.
- **اختبر عند هذه الطبقة.** تمنحك الاختبارات على مستوى الخدمة بمزيفات في الذاكرة تغطية سريعة مركّزة على السلوك لكل حالة استخدام.

## استخدامات معروفة

- تستخدم تطبيقات Spring تقليديًا أصناف `@Service` بطرق `@Transactional` طبقةَ خدمة.
- يصف دليل معمارية الخدمات المصغرة لـ.NET من Microsoft طبقة تطبيق من الأوامر والمعالجات تنسّق نموذج نطاق قائمًا على التصميم الموجه بالنطاق.
- «متفاعلات حالات الاستخدام» في المعمارية النظيفة ونواة التطبيق في المعمارية السداسية تنويعات على الفكرة نفسها.
- يستخدم كتاب PoEAA لفاولر خدمة اعتراف بالإيرادات تنسّق النطاق وترسل الإشعارات، موضحًا أسلوب واجهة النطاق.

## أنماط ذات صلة

- [خدمة التطبيق](../خدمة-التطبيق/): اسم التصميم الموجه بالنطاق لعملية في هذه الطبقة.
- [خدمة النطاق](../خدمة-النطاق/): منطق عمل ينتمي إلى النطاق لكن لا إلى كيان واحد؛ تستدعيه طبقة الخدمة.
- [نموذج النطاق](../نموذج-النطاق/): ما تنسّقه طبقة الخدمة عادةً.
- [نص المعاملة](../نص-المعاملة/): بديل أو لبنة بناء؛ يمكن أن تكون عمليات الخدمة نصوصًا بنفسها.
- [الواجهة](../الواجهة/): النمط العام؛ طبقة الخدمة واجهة فوق النطاق.
- [الواجهة البعيدة](../الواجهة-البعيدة/): واجهة بعيدة خشنة الحبيبات كثيرًا ما توضع أمام طبقة الخدمة.
- [المعمارية الطبقية](../المعمارية-الطبقية/): طبقة الخدمة إحدى الطبقات.
- [وحدة العمل](../وحدة-العمل/): الآلية المعتادة للمعاملة التي تملكها الخدمة.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، الفصل 9 (Service Layer، بمساهمة Randy Stafford). <https://martinfowler.com/books/eaa.html>
- Randy Stafford، «Service Layer»، فهرس PoEAA. <https://martinfowler.com/eaaCatalog/serviceLayer.html>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. طبقة التطبيق والخدمات. <https://www.domainlanguage.com/ddd/>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013، الفصل 14، «Application». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Microsoft، «Design a DDD-oriented microservice»، .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/ddd-oriented-microservice>
- Alistair Cockburn، «Hexagonal Architecture»، 2005. <https://alistair.cockburn.us/hexagonal-architecture/>
- Martin Fowler، «AnemicDomainModel»، martinfowler.com، 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- ويكيبيديا، «Service layer pattern». <https://en.wikipedia.org/wiki/Service_layer_pattern>
