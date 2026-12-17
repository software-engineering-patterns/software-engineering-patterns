---
title: المتحكم
slug: المتحكم
category: grasp
kind: pattern
summary: وجّه كل عملية نظام من واجهة المستخدم إلى كائن خارج الواجهة يمثّل النظام أو حالة استخدام، وهو بدوره ينسّق كائنات المجال التي تقوم بالعمل.
aliases:
  - المتحكم
  - متحكم حالة الاستخدام
  - متحكم الواجهة
  - معالج حالة الاستخدام
  - Controller
  - Use Case Controller
  - Facade Controller
  - Use Case Handler
tags:
  - grasp
  - responsibility-assignment
  - layering
  - use-cases
related:
  - النموذج-والعرض-والمتحكم
  - المتحكم-الأمامي
  - متحكم-التطبيق
  - طبقة-الخدمة
  - الواجهة
  - التماسك-العالي
  - الاصطناع-الخالص
  - خبير-المعلومات
---
# المتحكم

## ملخص

يجيب المتحكم في GRASP (General Responsibility Assignment Software Patterns) عن سؤال واحد: أي كائن، بعد طبقة واجهة المستخدم، يتلقى أولًا عملية نظام مثل «قدّم طلبًا» أو «أرجع منتجًا» وينسّقها؟ وإجابة لارمان كائن يمثّل إما النظام كله (متحكم واجهة) أو حالة استخدام واحدة (متحكم حالة استخدام). يتلقى الطلب، ويفوّض العمل الحقيقي إلى كائنات المجال، ويُبقي منطق الأعمال خارج الشاشات والمسارات ومستمعي الرسائل.

## أسماء أخرى

متحكم حالة الاستخدام (Use Case Controller)، ومتحكم الواجهة (Facade Controller)، ومعالج حالة الاستخدام (Use Case Handler). وفي الشيفرة الحديثة يُعرف الدور نفسه بخدمة التطبيق، أو معالج الأوامر، أو المتفاعل. ويتصادم الاسم مع المتحكم في [النموذج والعرض والمتحكم](../النموذج-والعرض-والمتحكم/)، وهو شيء مختلف؛ انظر الفروق أدناه.

## الغرض

فصل واجهة المستخدم (أو أي آلية توصيل أخرى) عن منطق التطبيق بمنح عمليات النظام متلقيًا مخصصًا خارج الواجهة. ينسّق ذلك المتلقي المجال، فيمكن أن تقود العملية نفسها صفحة ويب، أو تطبيق هاتف، أو أداة سطر أوامر، أو مستهلك طابور، أو اختبار.

## المشكلة

يعالج بائع تجزئة للسلع الرياضية مرتجعات العملاء. عاش التطبيق الأول في مسار ويب:

```typescript
app.post("/returns/:orderId", async (req, res) => {
  const order = await db.orders.find(req.params.orderId);
  if (!order) return res.status(404).send();
  const daysSince = (Date.now() - order.deliveredAt.getTime()) / 86_400_000;
  if (daysSince > 30) return res.status(422).json({ error: "Return window closed" });
  // ... compute refund, restock items, call the payment provider, send an email
});
```

ثم احتاجت محطة نقاط البيع في المتجر إلى المرتجعات. نسخ مطوّروها المنطق، بنافذة 30 يومًا محسوبة من تاريخ الشراء بدلًا من التسليم. ثم طلب دعم العملاء أداة جماعية لمعالجة المرتجعات من جدول بيانات، فظهرت نسخة ثالثة. وصار تغيير قاعدة («للإلكترونيات نافذة 14 يومًا») يعني ثلاثة تحريرات في ثلاث قواعد شيفرة لا تشبه إحداها الأخرى، ولا يمكن اختبار أي منها دون تشغيل خادم HTTP أو محاكي محطة.

المشكلة الأعمق أن عملية النظام «عالج مرتجعًا» بلا موطن. إنها ملطّخة عبر أي واجهة مستخدم صادف أنها تحتاجها.

## السياق والقوى المؤثرة

- **عمليات النظام هي الواجهة الحقيقية للتطبيق.** حالات الاستخدام وخطواتها (ابدأ مرتجعًا، وأضف عنصرًا، وأكمل المرتجع) مستقرة؛ والشاشات التي تطلقها تتغير كثيرًا.
- **تطلق عدة آليات توصيل العمليات نفسها.** الويب، والهاتف، والأكشاك، والمهام الدفعية، ومستهلكو الرسائل كلهم يحتاجون إلى سلوك متطابق.
- **شيفرة واجهة المستخدم صعبة الاختبار وقصيرة العمر.** المنطق المدفون في معالجات الأحداث أو المسارات مكلف التحقق ويُعاد كتابته مع كل إعادة تصميم.
- **يجب أن ينسّق أحدٌ.** يلمس المرتجع الطلبات، والمخزون، والمدفوعات، والإشعارات. وينبغي ألا تعرف كائنات المجال البنية التحتية لبعضها، فيُحتاج إلى منسّق.
- **المنسّقون يجذبون المنطق.** الكائن الذي يرى كل طلب أسهل مكان لإضافة «قاعدة واحدة أخرى فقط»، وقد يتضخم إلى [كائن الإله](../كائن-الإله/).

## الحل

أسند مسؤولية تلقي عملية نظام إلى كائن في طبقة التطبيق يمثّل واحدًا مما يلي:

- **النظام العام، أو كائنًا جذرًا، أو جهازًا، أو نظامًا فرعيًا رئيسيًا** (متحكم واجهة). أمثلة: `StoreSystem` و`PosTerminal`. جيد حين تكون العمليات قليلة.
- **سيناريو حالة استخدام** تقع فيه العملية (متحكم حالة استخدام أو جلسة)، يُسمّى عادةً `<UseCase>Handler` أو `<UseCase>Session`. جيد حين تكون العمليات كثيرة، لأنه يُبقي كل متحكم متماسكًا.

مهمة المتحكم ضيقة:

- **يتلقى** حدث النظام بيانات عادية، دون أنواع HTTP، أو عناصر واجهة، أو إطار عمل.
- **يحمّل** كائنات المجال المعنية، عادةً عبر المستودعات.
- **يفوّض** القرارات والحسابات إلى تلك الكائنات، متبعًا [خبير المعلومات](../خبير-المعلومات/).
- **ينسّق** الآثار الجانبية، مثل الحفظ، ونشر الأحداث، واستدعاء البوابات، ويتتبع حالة حالة استخدام متعددة الخطوات إن وجدت.
- **يعيد** نتيجة تستطيع واجهة المستخدم عرضها.

المشاركون هم واجهة المستخدم (أي محوّل)، والمتحكم، وكائنات المجال، ومنافذ البنية التحتية مثل المستودعات والبوابات. والمتحكم [الاصطناع الخالص](../الاصطناع-الخالص/): لا ينمذج مفهوم أعمال، بل يوجد لإبقاء واجهة المستخدم رقيقة والمجال نظيفًا.

## البنية

```mermaid
sequenceDiagram
    participant UI as Web route / POS terminal / CLI
    participant C as ProcessReturnHandler
    participant O as Order
    participant I as Inventory
    participant P as PaymentGateway
    UI->>C: completeReturn(orderId, items)
    C->>O: createReturn(items, today)
    O-->>C: ReturnAuthorization
    C->>I: restock(items)
    C->>P: refund(paymentId, amount)
    C-->>UI: ReturnReceipt
```

تترجم كل آلية توصيل مدخلاتها إلى استدعاء واحد على المتحكم. ويطلب المتحكم من `Order` (الخبير في أهلية المرتجع ومبالغ الاسترداد) أن يأذن بالمرتجع، ثم ينسّق المخزون والدفع. ولا تتحدث واجهة المستخدم أبدًا إلى كائنات المجال أو البوابات مباشرة.

## مثال

يملك كائن المجال القواعد. النافذة، والاستثناءات لكل فئة، ومبلغ الاسترداد كلها أشياء يعرفها الطلب.

```typescript
type Category = "apparel" | "footwear" | "electronics";

interface OrderLine { sku: string; category: Category; quantity: number; unitPriceCents: number }
interface ReturnItem { sku: string; quantity: number }
interface ReturnAuthorization { orderId: string; items: ReturnItem[]; refundCents: number }

class Order {
  constructor(
    readonly id: string,
    readonly paymentId: string,
    private readonly deliveredAt: Date,
    private readonly lines: readonly OrderLine[],
  ) {}

  createReturn(items: ReturnItem[], today: Date): ReturnAuthorization {
    let refundCents = 0;
    for (const item of items) {
      const line = this.lines.find((l) => l.sku === item.sku);
      if (!line || item.quantity > line.quantity) throw new Error(`cannot return ${item.quantity} x ${item.sku}`);
      const windowDays = line.category === "electronics" ? 14 : 30;
      const daysSince = (today.getTime() - this.deliveredAt.getTime()) / 86_400_000;
      if (daysSince > windowDays) throw new Error(`return window closed for ${item.sku}`);
      refundCents += line.unitPriceCents * item.quantity;
    }
    return { orderId: this.id, items, refundCents };
  }
}
```

المتحكم معالج حالة استخدام. مدخلاته ومخرجاته بيانات عادية، ومتعاونوه واجهات:

```typescript
interface OrderRepository { find(id: string): Promise<Order | undefined> }
interface Inventory { restock(items: ReturnItem[]): Promise<void> }
interface PaymentGateway { refund(paymentId: string, amountCents: number, idempotencyKey: string): Promise<string> }
interface Clock { now(): Date }

interface CompleteReturn { orderId: string; items: ReturnItem[]; requestId: string }
interface ReturnReceipt { orderId: string; refundCents: number; refundReference: string }

class ProcessReturnHandler {
  constructor(
    private readonly orders: OrderRepository,
    private readonly inventory: Inventory,
    private readonly payments: PaymentGateway,
    private readonly clock: Clock,
  ) {}

  async completeReturn(cmd: CompleteReturn): Promise<ReturnReceipt> {
    const order = await this.orders.find(cmd.orderId);
    if (!order) throw new NotFoundError(`order ${cmd.orderId}`);

    const auth = order.createReturn(cmd.items, this.clock.now());
    await this.inventory.restock(auth.items);
    const refundReference = await this.payments.refund(order.paymentId, auth.refundCents, cmd.requestId);

    return { orderId: auth.orderId, refundCents: auth.refundCents, refundReference };
  }
}

class NotFoundError extends Error {}
```

تصبح كل واجهة مستخدم محوّلًا رقيقًا. إليك معالج ويب مكتوبًا مقابل نوعي `Request` و`Response` القياسيين في Fetch API، ونقطة دخول سطر أوامر لموظفي الدعم:

```typescript
// Web adapter
async function handleReturnRequest(req: Request, handler: ProcessReturnHandler): Promise<Response> {
  const body = (await req.json()) as { orderId: string; items: ReturnItem[] };
  try {
    const receipt = await handler.completeReturn({ ...body, requestId: req.headers.get("idempotency-key") ?? crypto.randomUUID() });
    return Response.json(receipt, { status: 201 });
  } catch (err) {
    if (err instanceof NotFoundError) return new Response(null, { status: 404 });
    return Response.json({ error: (err as Error).message }, { status: 422 });
  }
}

// CLI adapter for bulk returns, e.g. from a CSV export
async function processReturnsFromRows(rows: { orderId: string; sku: string; qty: number }[], handler: ProcessReturnHandler) {
  for (const row of rows) {
    const receipt = await handler.completeReturn({
      orderId: row.orderId,
      items: [{ sku: row.sku, quantity: row.qty }],
      requestId: `bulk-${row.orderId}-${row.sku}`,
    });
    console.log(`${receipt.orderId}: refunded ${(receipt.refundCents / 100).toFixed(2)}`);
  }
}
```

صارت قاعدة الإلكترونيات ذات الأربعة عشر يومًا تعيش في مكان واحد بالضبط، `Order.createReturn`. ويمكن اختبار المتحكم بمزيفات في الذاكرة للمستودع، والمخزون، والمدفوعات، والساعة، دون أي خادم ويب.

سيجعل النظام الحقيقي خطوتي إعادة التخزين والاسترداد موثوقتين معًا (مثلًا بصندوق صادر أو ملحمة)، لكن ذلك اهتمام منفصل عن مكان تلقي العملية.

## متى تستخدمه

- حين تُطلق عملية النظام نفسها من أكثر من آلية توصيل، أو ستُطلق.
- حين يزحف منطق الأعمال إلى معالجات المسارات، أو معالجات نقرات الأزرار، أو مستمعي الرسائل.
- حين تمتد حالة استخدام عبر عدة خطوات أو جلسات (ابدأ، وأضف عناصر، وأكمل) وتحتاج إلى مكان لحفظ تلك الحالة الحوارية.
- حين تريد اختبار حالات الاستخدام دون واجهة مستخدم، أو إطار ويب، أو وسيط رسائل.
- حين ترسم حدود طبقة تطبيق، كما في [طبقة الخدمة](../طبقة-الخدمة/) أو [المعمارية السداسية](../المعمارية-السداسية/).

## متى لا تستخدمه

- حين يكون التطبيق طبقة رقيقة للإنشاء والقراءة والتحديث والحذف فوق قاعدة بيانات تكاد تخلو من القواعد. فمسار يتحقق ويحفظ يكفي؛ ومتحكم إضافي يضيف مراسم.
- حين ستنشئ متحكم واجهة واحدًا لنظام كبير. فمع عشرات العمليات يصبح متضخمًا وغير متماسك. قسّم حسب حالة الاستخدام بدلًا من ذلك.
- حين لن يفعل المتحكم إلا تمرير كل استدعاء دون تغيير إلى كائن مجال واحد. إن لم يكن هناك ما يُنسّق، فدع المحوّل يستدعي المجال أو خدمة موجودة مباشرة.
- حين يغريك وضع قواعد الأعمال في المتحكم لأن كل الكائنات في متناوله أصلًا. فذلك يقود إلى [نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/)؛ ادفع القواعد إلى الخبراء.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تصبح واجهات المستخدم محوّلات رقيقة قابلة للاستبدال | طبقة إضافية وصنف لكل حالة استخدام للتسمية والصيانة |
| لكل عملية نظام نقطة دخول واحدة بديهية | قد تتضخم المتحكمات إلى كائنات إلهية تحمل كل المنطق |
| حالات الاستخدام قابلة للاختبار دون واجهة مستخدم أو إطار عمل | يربك اسم «المتحكم» القرّاء الذين يعرفون MVC أو أطر الويب |
| مكان طبيعي للمعاملات، والتفويض، والحالة الحوارية | يضيف لاتوجيهًا حين تكون العملية تافهة |
| يدعم عدة قنوات توصيل بسلوك متسق | المتحكمات المفرطة في الدقة تبعثر سير عمل عبر أصناف صغيرة كثيرة |

التوتر المحوري بين حد نظيف ووسط فقير متضخم. يجب أن يكون المتحكم قريبًا بما يكفي من حالة الاستخدام لتنسيقها، وبعيدًا بما يكفي عن القواعد حتى لا يصبح المكان الذي تعيش فيه. والمتحكم الجيد يُقرأ كوصفة قصيرة: حمّل، واسأل المجال، واحفظ، وأخطر. وإن احتوى شروطًا عن سياسة الأعمال، فتلك تنتمي إلى كائنات المجال.

## ملاحظات التنفيذ

- **المتحكم مقابل متحكم MVC.** متحكم GRASP في طبقة التطبيق ولا يعرف شيئًا عن العروض. أما متحكم MVC (أو صنف المتحكم في إطار ويب) فجزء من طبقة واجهة المستخدم: يعالج المدخلات، ويختار عرضًا، وينبغي أن يفوّض إلى متحكم أو خدمة على طريقة GRASP. وكثير من قواعد الشيفرة تخلط بين الاثنين، وهكذا تنتهي المسارات مليئة بقواعد الأعمال.
- **المتحكم مقابل [المتحكم الأمامي](../المتحكم-الأمامي/) و[متحكم الصفحة](../متحكم-الصفحة/).** تلك أنماط عرض ويب لتوزيع طلبات HTTP. قد يوجّه المتحكم الأمامي `POST /returns` إلى محوّل، يستدعي بعدها متحكم GRASP.
- **المتحكم مقابل [متحكم التطبيق](../متحكم-التطبيق/).** يقرر متحكم التطبيق لدى فاولر تدفق الشاشات والتنقل. ولا يقرر متحكم GRASP شيئًا عن الشاشات.
- **المتحكم مقابل [الواجهة](../الواجهة/).** متحكم الواجهة واجهة فوق المجال. ونوع حالة الاستخدام أقرب إلى معالج أوامر.
- **فضّل متحكمات حالات الاستخدام مع نمو النظام.** معالج واحد لكل حالة استخدام يُبقي كل صنف متماسكًا، انظر [التماسك العالي](../التماسك-العالي/)، ويقابل كائنات الأوامر جيدًا.
- **أبقِ أنواع النقل خارجًا.** لا `Request`، ولا `Response`، ولا أحداث عناصر واجهة، ولا مزخرفات إطار عمل في توقيع المتحكم. اقبل بيانات عادية وأعِدها.
- **ضع الاهتمامات العابرة حوله، لا داخله.** يمكن أن تغلّف فحوص التفويض، والمعاملات، والتسجيل المتحكم مزخرفاتٍ أو برمجيات وسيطة.

## استخدامات معروفة

- تؤدي خدمات التطبيق في التصميم الموجّه بالمجال و«المتفاعلون» في المعمارية النظيفة لروبرت سي. مارتن هذا الدور بالضبط.
- توزّع مكتبات معالجات الأوامر مثل MediatR في .NET كل نوع طلب إلى صنف معالج مخصص، أي متحكم حالة استخدام.
- يستخدم منهج Object-Oriented Software Engineering لجاكوبسون كائنات تحكم إلى جانب كائنات الحدود والكيانات، وهي سلف مباشر لمتحكم GRASP.
- تستخدم دراسة حالة نقاط البيع للارمان متحكم واجهة `Register` لتلقي عمليات مثل `enterItem` و`endSale`.

## أنماط ذات صلة

- [النموذج والعرض والمتحكم](../النموذج-والعرض-والمتحكم/): نمط واجهة مستخدم يعالج متحكمه المدخلات؛ وينبغي أن يفوّض إلى متحكم GRASP لا أن يحل محله.
- [المتحكم الأمامي](../المتحكم-الأمامي/): نقطة دخول ويب واحدة توزّع الطلبات، في طبقة العرض فوق متحكم GRASP.
- [متحكم الصفحة](../متحكم-الصفحة/): معالج ويب واحد لكل صفحة أو إجراء، في طبقة العرض أيضًا.
- [متحكم التطبيق](../متحكم-التطبيق/): يدير التنقل بين الشاشات وتدفقها، وهي مسؤولية مختلفة عن تنسيق حالات الاستخدام.
- [طبقة الخدمة](../طبقة-الخدمة/): حد تطبيق مبني من عمليات كثيرًا ما تكون متحكمات GRASP في كل شيء إلا الاسم.
- [الواجهة](../الواجهة/): النمط البنيوي خلف متحكمات الواجهة.
- [الاصطناع الخالص](../الاصطناع-الخالص/): المتحكم صنف مصطنع، اختُرع لإبقاء التماسك عاليًا والاقتران منخفضًا.
- [خبير المعلومات](../خبير-المعلومات/): المبدأ الذي يخبر المتحكم إلى أين يفوّض.

## المراجع وقراءات إضافية

- Craig Larman، *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*، الطبعة الثالثة، Prentice Hall، 2004. مصدر متحكم GRASP، بما في ذلك نوعا الواجهة وحالة الاستخدام والتحذير من المتحكم المتضخم.
- Ivar Jacobson وMagnus Christerson وPatrik Jonsson وGunnar Overgaard، *Object-Oriented Software Engineering: A Use Case Driven Approach*، Addison-Wesley، 1992. كائنات الحدود والتحكم والكيانات.
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. طبقة الخدمات، والمتحكم الأمامي، ومتحكم الصفحة، ومتحكم التطبيق. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Service Layer»، في Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/serviceLayer.html>
- Alistair Cockburn، «Hexagonal Architecture»، 2005. <https://alistair.cockburn.us/hexagonal-architecture/>
- Robert C. Martin، *Clean Architecture: A Craftsman's Guide to Software Structure and Design*، Prentice Hall، 2017.
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. خدمات التطبيق مقابل خدمات المجال.
- ويكيبيديا، «Entity-control-boundary». <https://en.wikipedia.org/wiki/Entity-control-boundary>
- ويكيبيديا، «GRASP (object-oriented design)». <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
