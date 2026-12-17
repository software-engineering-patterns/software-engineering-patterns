---
title: الروح الشريرة
slug: الروح-الشريرة
category: anti-patterns
kind: anti-pattern
summary: صنف قصير العمر بلا حالة أو مسؤولية حقيقية يظهر فقط ليطلق سلوكًا في كائنات أخرى، ثم يختفي، مضيفًا مراوغة دون أن يضيف معنى.
aliases:
  - الروح الشريرة
  - تكاثر الأصناف
  - Poltergeist
  - Proliferation of Classes
tags:
  - object-oriented-design
  - indirection
  - unnecessary-abstraction
  - refactoring
related:
  - الرجل-الوسيط
  - العنصر-الكسول
  - تضمين-صنف
  - إزالة-الرجل-الوسيط
  - كائن-الإله
  - نموذج-النطاق-الهزيل
  - الأمر
  - العمومية-التخمينية
---
# الروح الشريرة

## ملخص

الروح الشريرة (poltergeist) صنف تظهر كائناته إلى الوجود، وتنكز بضعة كائنات أخرى لتتحرك، ثم تختفي. لا تحمل حالة ذات معنى، ولا تملك قاعدة عمل، ولا توجد إلا كي «يستدعي شيءٌ ما» الطرق الحقيقية. وكلٌّ منها يضيف ملفًا، واسمًا، وقفزة إلى كل أثر تقرؤه، بينما يعيش السلوك المهم في مكان آخر. وكالشبح الذي سُميت باسمه، تلاحظها أساسًا بالفوضى التي تخلّفها.

## أسماء أخرى

يصف Brown وآخرون Poltergeists في *AntiPatterns* (1998) ويدرجون «تكاثر الأصناف» (Proliferation of Classes) بين الأسماء البديلة، وهو ما يلتقط الأثر على قاعدة الكود. وتتضمن قائمتهم أيضًا لقبًا أقدم، «gypsy wagon»، يُعدّ اليوم على نطاق واسع لفظًا مهينًا، وتتجنبه معظم الفرق. وفي الحديث ستسمع «أصناف التمرير»، أو «أصناف البدء»، أو «كائنات الانطلاق».

## الأعراض

- **أسماء مبنية من أفعال عن بدء الأشياء.** `OrderProcessingStarter`، و`InvoiceGenerationInitiator`، و`ShipmentLauncher`، و`StartReconciliationProcess`. يصف اسم الصنف لحظة، لا مفهومًا.
- **تُنشأ، وتُستخدم مرة، وتُرمى.** تُبنى المثيلات في سطر وتُستدعى في التالي، ثم تُسقط. ولا أحد يحتفظ بمرجع.
- **لا حالة حقيقية.** الحقول ليست إلا معاملات الباني، مخزنة كي تمررها طريقة واحدة.
- **طريقة واحدة ذات معنى فقط**، عادةً `start` أو `execute` أو `run` أو `process`، تستدعي طرق كائنات أخرى بالتسلسل.
- **تنقّل زائد.** يوجد الكائن للوصول من A إلى C عبر B، بينما يستطيع A استدعاء C مباشرة.
- **ارتباطات عابرة.** تُظهر مخططات الأصناف صنفًا بأسهم إلى كل شيء وبلا أسهم من أي شيء إلا المستدعي الوحيد الذي ينشئه.
- **نادرًا ما يتغير من تلقاء نفسه.** كل تغيير في الروح الشريرة يقوده تغيير في الأصناف التي تستدعيها.

## الأسباب

- **تصميم إجرائي في شكل كائني.** يرجع Brown وآخرون الأرواح الشريرة إلى مطورين يفكرون بالعمليات ويحولون كل خطوة عملية إلى صنف. فتصبح خطوة «ابدأ التنفيذ» `FulfillmentStarter`.
- **سوء فهم «صنف واحد، مهمة واحدة».** يُقرأ [مبدأ المسؤولية الواحدة](../مبدأ-المسؤولية-الواحدة/) على أنه «صنف لكل فعل»، فينتج صنفًا لكل فعل بدلًا من كل مسؤولية متماسكة.
- **معمارية متوقعة لم تصل قط.** توقع أحدهم أن تنمو خطوة البدء (طوابير، وإعادة محاولات، وتدقيق) فبنى لها صنفًا مسبقًا. ولم تنمُ قط. وهذه [العمومية التخمينية](../العمومية-التخمينية/) في شكل محدد.
- **تقليد أنماط حقيقية.** [الأمر](../الأمر/)، والمتحكمات، والمنسقات مشروعة. ونسخ شكلها دون غرضها ينتج أصنافًا تبدو كنمط لكنها لا تفعل شيئًا مما يفعله النمط.
- **قواعد حول أين يعيش الكود.** اصطلاح فريق مثل «لا يجوز للمتحكمات استدعاء خدمات المجال مباشرة» قد يفرض صنفًا عديم الجدوى بينهما.
- **بقايا إعادة الهيكلة.** انتقل السلوك من صنف، لكن الصنف الذي كان يحمله بقي قشرة.

## العواقب

- **قراءة أكثر للسلوك نفسه.** تتبع طلب يعني فتح ملفات إضافية محتواها الوحيد استدعاء تمرير.
- **المسؤولية تضبب.** حين ينقسم السلوك بين صنف حقيقي وشبح «يبدؤه»، يصبح غير واضح أيهما يملك القواعد، فيتسرب المنطق إلى كليهما.
- **تخصيص وإعداد مهدوران.** مهملان عادةً، لكن في المسارات الساخنة، إنشاء كائنات قصيرة العمر بتوصيل اعتمادياتها الخاص يتراكم، ويشير Brown وآخرون إلى هدر الموارد بوصفه كلفة.
- **نموذج مجال أنحف.** السلوك الذي ينتمي إلى كائنات المجال ينتهي في أشباح تنسّقها، دافعًا النموذج نحو [نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/).
- **وثائق تصميم مضللة.** تبدو المخططات غنية وكائنية التوجه بينما التصميم الحقيقي تسلسل استدعاءات إجراءات.

تقع الروح الشريرة بين عدة روائح ذات صلة، والفروق مهمة حين تختار إصلاحًا. [الرجل الوسيط](../الرجل-الوسيط/) صنف طويل العمر يفوّض في الغالب؛ والروح الشريرة قصيرة العمر وعابرة. و[العنصر الكسول](../العنصر-الكسول/) أي عنصر لم يعد يؤدي ما عليه؛ والروح الشريرة نوع محدد قابل للتمييز من العنصر الكسول. وكائن [الأمر](../الأمر/) قصير العمر أيضًا، لكنه تجريد حقيقي: يلتقط طلبًا بيانات حتى يمكن وضعه في طابور، أو تسجيله، أو إعادة محاولته، أو التراجع عنه. فإن لم يفعل كائنك قصير العمر أيًّا من ذلك، فهو على الأرجح روح شريرة. والروح الشريرة بمعنى ما عكس [كائن الإله](../كائن-الإله/): بدلًا من صنف واحد يفعل كل شيء، تحصل على أصناف كثيرة لا تفعل شيئًا.

## مثال

تعالج خدمة مستودع إشعارات «دُفع الطلب». وأعطى فريق حسن النية كل خطوة صنفها الخاص.

```typescript
type OrderStatus = "paid" | "allocated" | "backordered" | "invoiced";

interface OrderLine { sku: string; quantity: number }
interface Order { id: string; customerEmail: string; lines: OrderLine[]; status: OrderStatus }

interface Warehouse { allocate(orderId: string, lines: OrderLine[]): Promise<boolean> }
interface Billing { createInvoice(orderId: string): Promise<string> }
interface Notifier { email(to: string, subject: string): Promise<void> }
interface OrderRepository { get(id: string): Promise<Order>; save(order: Order): Promise<void> }

export class OrderFulfillmentStarter {
  constructor(private readonly order: Order, private readonly warehouse: Warehouse) {}

  async start(): Promise<boolean> {
    return this.warehouse.allocate(this.order.id, this.order.lines);
  }
}

export class OrderStatusUpdater {
  constructor(private readonly order: Order, private readonly repo: OrderRepository) {}

  async update(status: OrderStatus): Promise<void> {
    this.order.status = status;
    await this.repo.save(this.order);
  }
}

export class InvoiceGenerationInitiator {
  constructor(private readonly orderId: string, private readonly billing: Billing, private readonly notifier: Notifier, private readonly email: string) {}

  async initiate(): Promise<void> {
    const invoiceId = await this.billing.createInvoice(this.orderId);
    await this.notifier.email(this.email, `Invoice ${invoiceId} for order ${this.orderId}`);
  }
}

// Handler: three ghosts appear and vanish per message.
export async function onOrderPaid(orderId: string, deps: {
  repo: OrderRepository; warehouse: Warehouse; billing: Billing; notifier: Notifier;
}): Promise<void> {
  const order = await deps.repo.get(orderId);
  const allocated = await new OrderFulfillmentStarter(order, deps.warehouse).start();
  await new OrderStatusUpdater(order, deps.repo).update(allocated ? "allocated" : "backordered");
  if (allocated) {
    await new InvoiceGenerationInitiator(order.id, deps.billing, deps.notifier, order.customerEmail).initiate();
    await new OrderStatusUpdater(order, deps.repo).update("invoiced");
  }
}
```

ثلاثة أصناف، لا سبب لوجود أيٍّ منها بذاته. يمرر `OrderFulfillmentStarter` استدعاءً واحدًا. ويضبط `OrderStatusUpdater` حقلًا من خارج الطلب، فلا شيء يمنع مستدعيًا من القفز مباشرة من «مدفوع» إلى «مُفوتَر» دون تخصيص. ويأخذ `InvoiceGenerationInitiator` أربعة معاملات باني لإجراء استدعاءين. وبقراءة المعالج، ما زال عليك فتح كل صنف لتتأكد أنه لا يفعل شيئًا أكثر، والقاعدة الأهم (أي انتقالات الحالة مشروعة) غير مكتوبة في أي مكان.

## الحل بعد إعادة الهيكلة

طبّق [تضمين صنف](../تضمين-صنف/) أو [إزالة الرجل الوسيط](../إزالة-الرجل-الوسيط/) على كل روح شريرة، واضعًا سلوكها حيث ينتمي. ينتقل المنطق المتعلق بحالة الطلب نفسه إلى الطلب. وينتقل التنسيق بين المتعاونين إلى خدمة تطبيق واحدة باسم واضح. ولا يضيع شيء، لأن الأشباح لم تحمل شيئًا قط.

```typescript
export class PaidOrder {
  private constructor(private readonly data: Order) {}

  static from(order: Order): PaidOrder {
    if (order.status !== "paid") throw new Error(`Order ${order.id} is ${order.status}, expected paid`);
    return new PaidOrder({ ...order, lines: [...order.lines] });
  }

  get id(): string { return this.data.id; }
  get lines(): readonly OrderLine[] { return this.data.lines; }
  get customerEmail(): string { return this.data.customerEmail; }

  // The order owns its transitions; outsiders cannot set arbitrary statuses.
  allocated(): Order { return { ...this.data, status: "allocated" }; }
  backordered(): Order { return { ...this.data, status: "backordered" }; }
}

export class FulfillmentService {
  constructor(
    private readonly repo: OrderRepository,
    private readonly warehouse: Warehouse,
    private readonly billing: Billing,
    private readonly notifier: Notifier,
  ) {}

  async fulfill(orderId: string): Promise<OrderStatus> {
    const order = PaidOrder.from(await this.repo.get(orderId));

    if (!(await this.warehouse.allocate(order.id, [...order.lines]))) {
      await this.repo.save(order.backordered());
      return "backordered";
    }

    const invoiceId = await this.billing.createInvoice(order.id);
    await this.repo.save({ ...order.allocated(), status: "invoiced" });
    await this.notifier.email(order.customerEmail, `Invoice ${invoiceId} for order ${order.id}`);
    return "invoiced";
  }
}

// Usage: one long-lived service, created once at startup and reused for every message.
declare const repo: OrderRepository, warehouse: Warehouse, billing: Billing, notifier: Notifier;
const fulfillment = new FulfillmentService(repo, warehouse, billing, notifier);
export const onOrderPaidRefactored = (orderId: string) => fulfillment.fulfill(orderId);
```

الآن يحرس الطلب انتقالات حالته، خطوة نحو [نموذج النطاق](../نموذج-النطاق/) حقيقي. وتُقرأ الخدمة سير عمل متماسكًا واحدًا في مكان واحد. وتُوصل اعتمادياتها مرة، لا يُعاد بناؤها لكل رسالة. ولاحظ أن إعادة الهيكلة أزالت أكثر من أصناف: أصلحت القاعدة المفقودة أيضًا. فالتنفيذ الآن يرفض العمل لطلب غير مدفوع، وهو شيء لم تستطع الأشباح المبعثرة التعبير عنه لأن أيًّا منها لم يملك الطلب.

خطوات تنجح في كود حقيقي:

1. **جِد المرشحين.** ابحث عن أصناف تُنشأ مثيلاتها وتُستخدم في العبارة نفسها أو التالية، وحقولها ليست إلا معاملات الباني، وأسماؤها تبدأ أو تنتهي بـ«Starter» أو «Initiator» أو «Launcher» أو «Process».
2. **اسأل ماذا سيخسر كلٌّ منها باختفائه.** إن كان الجواب «لا شيء إلا اسمًا»، فضمّنه. وإن كان الجواب «فرصة وضع هذا الطلب في طابور، أو تسجيله، أو التراجع عنه»، فقد يكون لديك [الأمر](../الأمر/) وينبغي جعل ذلك الدور صريحًا.
3. **انقل سلوك المجال إلى كائن المجال.** تغييرات الحالة، والتحققات، والقيم المشتقة تنتمي إلى الكائن الذي تخص حالته. و[أخبر ولا تسأل](../أخبر-ولا-تسأل/) دليل مفيد.
4. **اجمع التنسيق في مكان واحد.** ينبغي أن تُقرأ طريقة خدمة تطبيق أو [طبقة الخدمة](../طبقة-الخدمة/) سيرَ العمل، من الأعلى إلى الأسفل.
5. **لا تبالغ في التصحيح.** تضمين كل صنف صغير قد يتركك مع [كائن الإله](../كائن-الإله/). أبقِ الأصناف التي تمثل مفاهيم حقيقية، حتى الصغيرة منها.

## متى تستخدمه

الكائنات المساعدة قصيرة العمر أحيانًا الأداة الصحيحة، ولهذا يفيد تمييزها عن الأشباح:

- **أوامر حقيقية.** حين يجب تسلسل طلب، أو وضعه في طابور، أو إعادة محاولته، أو تدقيقه، أو التراجع عنه، فالكائن قصير العمر الذي يلتقطه هو نمط [الأمر](../الأمر/)، لا روح شريرة.
- **البناة وكائنات المعاملات.** للكائن المؤقت الذي يجمّع قيمة معقدة أو يجمع معاملات غرض، حتى إن عاش قصيرًا.
- **متطلبات أطر العمل.** تتطلب بعض أطر العمل صنفًا لكل معالج، أو مهمة، أو مسار. أبقِ تلك الأصناف رقيقة وفوّض إلى خدمات حقيقية.
- **حدود بين طبقات تحتاجها فعلًا.** محوّل صغير يترجم بين وسيلة نقل والمجال قد يستحق إن أبقى المجال خاليًا من تفاصيل النقل.

## متى لا تستخدمه

- **حين لا يفعل الصنف إلا تمرير الاستدعاءات.** إن كان حذفه واستدعاء الهدف مباشرة لا يغيّر شيئًا، فاحذفه.
- **حين يضبط حالة كائن آخر من الخارج.** ذلك المنطق ينتمي إلى الكائن نفسه.
- **حين تضيف كل ميزة جديدة صنف «Starter» آخر.** قاعدة الكود تنمّي أصنافًا بدلًا من أن تنمّي مفاهيم.
- **حين يتطلب تتبع طلب فتح ملفات تافهة كثيرة.** المقروئية الكلفة الرئيسية للأرواح الشريرة، وهي تتراكم.
- **حين بُني لمرونة لم يستخدمها أحد.** يجب أن ترحل المراوغة التخمينية؛ وتستطيع إضافة تجريد حقيقي حين تظهر حاجة حقيقية.

## أنماط ذات صلة

- [الرجل الوسيط](../الرجل-الوسيط/): صنف طويل العمر يفوّض في الغالب؛ والروح الشريرة ابن عمه قصير العمر.
- [العنصر الكسول](../العنصر-الكسول/): الرائحة العامة لعنصر لا يستحق مكانه.
- [تضمين صنف](../تضمين-صنف/) و[إزالة الرجل الوسيط](../إزالة-الرجل-الوسيط/): إعادات الهيكلة التي تزيل الأرواح الشريرة.
- [الأمر](../الأمر/): كائن قصير العمر مشروع يلتقط طلبًا؛ والشيء الرئيسي الذي تقلده الروح الشريرة.
- [نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/): النتيجة حين تأخذ أصناف الأشباح السلوك من كائنات المجال.
- [كائن الإله](../كائن-الإله/): عدم التوازن المعاكس، وخطر التضمين بعدوانية مفرطة.
- [العمومية التخمينية](../العمومية-التخمينية/): مراوغة مضافة لمستقبل لا يصل أبدًا، سبب متكرر.

## المراجع وقراءات إضافية

- William J. Brown وRaphael C. Malveau وHays W. McCormick III وThomas J. Mowbray، *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*، Wiley، 1998. الوصف الأصلي لـPoltergeists نمطًا مضادًا في تطوير البرمجيات. <https://www.wiley.com/en-us/shop/general-introductory-computer-science/antipatterns-refactoring-software-architectures-and-projects-in-crisis-p-9780471197133>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. Middle Man وLazy Element وInline Class وRemove Middle Man. <https://refactoring.com/>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. نمط Command، للمقارنة.
- Arthur J. Riel، *Object-Oriented Design Heuristics*، Addison-Wesley، 1996. إرشادات حول نمذجة الأصناف تجريداتٍ لا دوالَّ أو خطوات عمليات.
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. وضع السلوك على كائنات المجال وإبقاء خدمات التطبيق رقيقة.
- Martin Fowler، «Anemic Domain Model»، martinfowler.com، 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Wikipedia، «Poltergeist (computer programming)». <https://en.wikipedia.org/wiki/Poltergeist_(computer_programming)>
