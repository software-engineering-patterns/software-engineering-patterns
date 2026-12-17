---
title: نموذج النطاق الهزيل
slug: نموذج-النطاق-الهزيل
category: anti-patterns
kind: anti-pattern
summary: كائنات المجال تحمل البيانات بلا سلوك، بينما تحمل أصناف خدمة منفصلة كل قواعد العمل، فتدفع ثمن نموذج نطاق وتحصل على كود إجرائي.
aliases:
  - نموذج النطاق الهزيل
  - النموذج الهزيل
  - Anemic Domain Model
  - Anemic Model
tags:
  - domain-driven-design
  - object-oriented-design
  - encapsulation
  - business-logic
related:
  - نموذج-النطاق
  - نص-المعاملة
  - طبقة-الخدمة
  - أخبر-ولا-تسأل
  - خبير-المعلومات
  - صنف-البيانات
  - حسد-الميزات
  - كائن-الإله
---
# نموذج النطاق الهزيل

## ملخص

يبدو نموذج النطاق الهزيل من بعيد نموذج نطاق: توجد أصناف مسماة `Order`، و`Customer`، و`Invoice`، موصولة بارتباطات ومربوطة بقاعدة بيانات. ومن قريب، الأصناف أكياس من دوال القراءة والكتابة، وكل قاعدة عمل تعيش في أصناف «خدمة» تقرأ الحقول، وتحسب، وتكتب النتائج عائدةً. سمّاه Martin Fowler عام 2003 ولخّص المشكلة: يتكبد كل كلف نموذج النطاق دون أن يعطي أيًّا من فوائده.

## أسماء أخرى

النموذج الهزيل (Anemic Model). تصف بعض الفرق البنية نفسها بـ«نمط طبقة الخدمة» أو «POJOs زائد خدمات»، في إشارة إلى [كائنات Java البسيطة القديمة](https://en.wikipedia.org/wiki/Plain_old_Java_object). وتلك الأسماء تصف الشكل دون الحكم. ونموذج النطاق الهزيل مشكلة فقط حين قصدت بناء [نموذج النطاق](../نموذج-النطاق/)؛ أما [نص المعاملة](../نص-المعاملة/) المتعمد بسجلات بسيطة فتصميم مشروع.

## الأعراض

- **كيانات بدوال وصول فقط.** لكل حقل دالة قراءة وكتابة عامة، ولا طرق تعبر عن أفعال العمل مثل `submit()`، أو `cancel()`، أو `applyDiscount()`.
- **خدمات مسماة بأسماء الكيانات.** تحتوي `OrderService`، و`OrderManager`، و`OrderHelper`، و`OrderValidator` معًا كل ما يستطيع `Order` فعله، كثيرًا بضعة آلاف سطر بينها.
- **قواعد مكررة عبر الخدمات.** يظهر فحص «لا يمكن تعديل طلب مشحون» في `OrderService`، و`RefundService`، ومتحكم إدارة، كلٌّ مكتوب بشكل مختلف قليلًا.
- **سهولة إنشاء حالات غير صالحة.** يستطيع أي كود استدعاء `order.setStatus("SHIPPED")` على طلب بلا بنود وبلا دفع. ولا شيء في الكائن يمنع ذلك.
- **[حسد الميزات](../حسد-الميزات/) في كل مكان.** تستدعي طرق الخدمة `order.getX()`، و`order.getY()`، و`order.getZ()`، وتحسب شيئًا، وتستدعي `order.setW()`. المنطق عن الطلب لكنه يعيش خارجه.
- **تبني الاختبارات الكائنات حقلًا حقلًا**، ثم تستدعي خدمة، ثم تتأكد من الحقول. ولا يمكن اختبار قواعد العمل دون الخدمة واعتمادياتها.
- **كل صنف [صنف البيانات](../صنف-البيانات/).** صنف بيانات واحد رائحة؛ ونموذج كامل منها هذا النمط المضاد.

## الأسباب

- **افتراضات أطر العمل.** تطلبت كثير من أطر الاستمرارية والتسلسل تاريخيًا بانيًا بلا معاملات ودوال كتابة عامة لكل حقل. فأخذت الفرق تلك المتطلبات قاعدة تصميم وأبقت كل المنطق في مكان آخر.
- **سوء فهم الطبقات.** تُقرأ «أبقِ منطق العمل خارج طبقة الاستمرارية» على أنها «أبقِ منطق العمل خارج الكيانات». ويشير Fowler وEric Evans كلاهما إلى أن [طبقة الخدمة](../طبقة-الخدمة/) الرقيقة فوق نطاق غني سلوكيًا هي الشكل الموصى به؛ طبقة الخدمة تنسّق، والنطاق يقرر.
- **عادات إجرائية.** المطورون المعتادون على الإجراءات المخزنة أو السكربتات يرون البيانات والسلوك منفصلين بطبيعتهما، ويكتبون كودًا إجرائيًا بصياغة كائنية.
- **تصميم يبدأ بالبيانات.** وُلّد النموذج من مخطط قاعدة البيانات، فتعكس الأصناف الجداول، ولا مكان واضحًا يذهب إليه السلوك.
- **الخوف من الكيانات «السمينة».** الفرق التي عانت يومًا من [كائن الإله](../كائن-الإله/) تتأرجح إلى الطرف المعاكس وتمنع المنطق في الكيانات كليًا.
- **مشاركة الكيانات عبر الحدود.** حين تخدم الأصناف نفسها حمولات للواجهات البرمجية، وربطات ORM (الربط الكائني العلائقي)، وكائنات مجال، تبدو إضافة السلوك إليها خاطئة، فلا يفعل ذلك أحد.

## العواقب

- **الثوابت غير محمية.** [التغليف](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) الأداة الرئيسية التي يعطيك إياها الكائن لإبقاء البيانات متسقة. ومع دوال كتابة عامة على كل شيء، يجب على كل مستدعٍ تذكر كل قاعدة، وفي النهاية لن يفعل أحدهم.
- **المنطق مكرر وينجرف.** القاعدة نفسها المنفذة في ثلاث خدمات تصبح ثلاث قواعد مختلفة بدقة.
- **التغيير مبعثر.** قاعدة جديدة عن الطلبات تتطلب إيجاد كل خدمة تلمس الطلبات، وهي رائحة [جراحة البندقية](../جراحة-البندقية/).
- **الخدمات تنمو إلى كائنات إله.** يجب أن يعيش السلوك في مكان ما. ودون موطن على الكيان، يتجمع في بضع خدمات كبيرة تعرف كل شيء.
- **تدفع ثمن الربط ولا تحصل على شيء.** كما يلاحظ Fowler، الكلفة الرئيسية لنموذج النطاق الربط المحرج بين الكائنات وقاعدة بيانات علائقية. وتلك الكلفة تستحق الدفع فقط إن استخدمت تقنيات كائنية التوجه لتنظيم منطق معقد. والنموذج الهزيل يدفعها ثم يكتب [نص المعاملة](../نص-المعاملة/) على أي حال.
- **تختفي لغة العمل من الكود.** تعيش [اللغة الشاملة](https://en.wikipedia.org/wiki/Domain-driven_design) لدى Evans في أسماء طرق مثل `order.submit()`. ومع دوال الكتابة فقط، يتحدث الكود عن الحقول، لا عما يفعله العمل.

## مثال

نظام طلبات لمورّد مطاعم. `Order` سجل بدوال كتابة؛ و`OrderService` يحمل القواعد.

```typescript
type OrderStatus = "draft" | "submitted" | "shipped" | "canceled";

class OrderLine {
  sku = "";
  quantity = 0;
  unitPriceCents = 0;
}

class Order {
  id = "";
  customerId = "";
  status: OrderStatus = "draft";
  lines: OrderLine[] = [];
  discountPercent = 0;
  totalCents = 0;
  submittedAt?: Date;
}

interface OrderRepository {
  get(id: string): Promise<Order>;
  save(order: Order): Promise<void>;
}

class OrderService {
  constructor(private readonly orders: OrderRepository) {}

  async addLine(orderId: string, sku: string, quantity: number, unitPriceCents: number): Promise<void> {
    const order = await this.orders.get(orderId);
    if (order.status !== "draft") throw new Error("Only draft orders can change");
    const existing = order.lines.find((l) => l.sku === sku);
    if (existing) {
      existing.quantity += quantity;
    } else {
      const line = new OrderLine();
      line.sku = sku;
      line.quantity = quantity;
      line.unitPriceCents = unitPriceCents;
      order.lines.push(line);
    }
    order.totalCents = this.computeTotal(order);
    await this.orders.save(order);
  }

  async applyDiscount(orderId: string, percent: number): Promise<void> {
    const order = await this.orders.get(orderId);
    // Forgot the draft check here; nothing stops a discount on a shipped order.
    order.discountPercent = percent;
    order.totalCents = this.computeTotal(order);
    await this.orders.save(order);
  }

  async submit(orderId: string): Promise<void> {
    const order = await this.orders.get(orderId);
    if (order.lines.length === 0) throw new Error("Empty order");
    order.status = "submitted";
    order.submittedAt = new Date();
    await this.orders.save(order);
  }

  private computeTotal(order: Order): number {
    const gross = order.lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
    return Math.round(gross * (1 - order.discountPercent / 100));
  }
}

// Meanwhile, in an admin controller written by another team:
async function forceShip(orders: OrderRepository, id: string): Promise<void> {
  const order = await orders.get(id);
  order.status = "shipped"; // even if it was never submitted
  await orders.save(order);
}
```

كل قاعدة عن الطلبات خارج `Order`. نسيت `applyDiscount` فحص المسودة الذي تملكه `addLine`. وتنقل `forceShip` مسودة مباشرة إلى مشحون. و`totalCents` حقل مخزن يستطيع أي كود ضبطه على أي رقم، وهو صحيح فقط إن تذكر كل كاتب استدعاء `computeTotal`. واختبار «لا يمكن أن تتجاوز الخصومات 30%» يعني بناء مستودع مزيف واستدعاء خدمة، رغم أن القاعدة لا تتضمن أي إدخال وإخراج إطلاقًا. ولا شيء من هذا خلل في سطر واحد؛ إنه تصميم يجعل هذه الأخطاء طبيعية.

## الحل بعد إعادة الهيكلة

انقل السلوك بجانب البيانات التي يستخدمها، باتباع [خبير المعلومات](../خبير-المعلومات/) و[أخبر ولا تسأل](../أخبر-ولا-تسأل/). واستبدل بدوال الكتابة طرقًا كاشفة للنية تفرض الثوابت. وأبقِ خدمة التطبيق، لكن اجعلها رقيقة: حمّل، وأخبر كائن المجال بما يفعل، واحفظ.

```typescript
type OrderStatus = "draft" | "submitted" | "shipped" | "canceled";

class OrderLine {
  constructor(
    readonly sku: string,
    readonly quantity: number,
    readonly unitPriceCents: number,
  ) {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError("Quantity must be a positive integer");
  }
  get subtotalCents(): number { return this.quantity * this.unitPriceCents; }
  withAdded(quantity: number): OrderLine { return new OrderLine(this.sku, this.quantity + quantity, this.unitPriceCents); }
}

class Order {
  private status: OrderStatus = "draft";
  private lines = new Map<string, OrderLine>();
  private discountPercent = 0;
  private submittedAt?: Date;

  constructor(readonly id: string, readonly customerId: string) {}

  addLine(sku: string, quantity: number, unitPriceCents: number): void {
    this.assertDraft();
    const existing = this.lines.get(sku);
    this.lines.set(sku, existing ? existing.withAdded(quantity) : new OrderLine(sku, quantity, unitPriceCents));
  }

  applyDiscount(percent: number): void {
    this.assertDraft();
    if (percent < 0 || percent > 30) throw new RangeError("Discount must be between 0 and 30 percent");
    this.discountPercent = percent;
  }

  submit(now: Date): void {
    this.assertDraft();
    if (this.lines.size === 0) throw new Error("Cannot submit an empty order");
    this.status = "submitted";
    this.submittedAt = now;
  }

  ship(): void {
    if (this.status !== "submitted") throw new Error(`Cannot ship an order that is ${this.status}`);
    this.status = "shipped";
  }

  // Derived, never stored, so it cannot drift.
  get totalCents(): number {
    const gross = [...this.lines.values()].reduce((s, l) => s + l.subtotalCents, 0);
    return Math.round(gross * (1 - this.discountPercent / 100));
  }
  get currentStatus(): OrderStatus { return this.status; }

  private assertDraft(): void {
    if (this.status !== "draft") throw new Error(`Order ${this.id} is ${this.status} and cannot change`);
  }
}

// The application service only coordinates.
class OrderApplicationService {
  constructor(private readonly orders: { get(id: string): Promise<Order>; save(o: Order): Promise<void> }) {}

  async applyDiscount(orderId: string, percent: number): Promise<void> {
    const order = await this.orders.get(orderId);
    order.applyDiscount(percent);
    await this.orders.save(order);
  }
}

// Business rules are now testable with no fakes at all.
const order = new Order("ord-1001", "cust-42");
order.addLine("FLOUR-25KG", 4, 3_250);
order.applyDiscount(10);
order.submit(new Date("2026-12-01T09:00:00Z"));
console.log(order.totalCents); // 11700
try { order.applyDiscount(15); } catch (e) { console.log((e as Error).message); } // "...is submitted and cannot change"
```

تعيش قواعد الحالة في مكان واحد، فلم تعد `forceShip` قادرة على الوجود كما كُتبت: الطريقة الوحيدة للشحن `order.ship()`، التي تفحص الحالة. والإجمالي مشتق، فلا يمكن أن يصبح قديمًا. وسقف الخصم يفرضه الكائن الذي يجب أن يمر عبره كل مستدعٍ. وما زالت الاستمرارية تحدث خارج المجال، عبر [المستودع](../المستودع/) و[مُخطِّط البيانات](../مُخطِّط-البيانات/)، فتحتفظ بالطبقات التي حفّزت التصميم الهزيل أصلًا.

مسار ترحيل آمن لقاعدة كود قائمة:

1. **اختر تجميعًا واحدًا** بأكثر القواعد تكرارًا، عادةً الكيان المركزي مثل `Order`.
2. **جِد كل استدعاء لدالة كتابة** عليه وجمّعها حسب فعل العمل الذي تنفذه.
3. **استخدم [نقل دالة](../نقل-دالة/)** لجلب منطق كل فعل إلى الكيان طريقةً مسمّاة. واترك طريقة الخدمة تفوّض إليها.
4. **استخدم [إزالة طريقة التعيين](../إزالة-طريقة-التعيين/)** و[تغليف المجموعة](../تغليف-المجموعة/) لإغلاق الأبواب الخلفية حالما يمر المستدعون عبر الطرق الجديدة.
5. **استبدل الحقول المشتقة المخزنة** مثل `totalCents` بدوال قراءة محسوبة، باستخدام [استبدال المتغير المشتق باستعلام](../استبدال-المتغير-المشتق-باستعلام/).
6. **كرّر** للتجميع التالي. ولا تحاول تحويل النموذج كله في إصدار واحد.

راقب الإخفاق المعاكس. وضع الاستمرارية، والبريد الإلكتروني، واستدعاءات HTTP داخل `Order` لا يعالج الهزال؛ بل ينشئ [كائن الإله](../كائن-الإله/). وينبغي أن تملك كائنات المجال قواعد المجال (التحققات، والحسابات، وانتقالات الحالة)، لا البنية التحتية.

## متى تستخدمه

نموذج من سجلات بسيطة بمنطق في الخدمات خيار معقول متعمد في هذه المواقف:

- **المنطق بسيط حقًا.** تطبيقات الإنشاء، والقراءة، والتحديث، والحذف بسلوك قليل يتجاوز التحقق يخدمها جيدًا [نص المعاملة](../نص-المعاملة/) أو [السجل النشط](../السجل-النشط/). وتسمية ذلك هزيلًا تفوّت المقصود؛ فلا نطاق غني للنمذجة.
- **البيانات تعبر حدًا.** [كائن نقل البيانات](../كائن-نقل-البيانات/)، وحمولات الواجهات البرمجية، والأحداث، ونماذج القراءة في [فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/) يُفترض أن تكون بيانات بسيطة. والسلوك عليها سيكون في غير موضعه.
- **تعمل بأسلوب وظيفي.** سجلات غير قابلة للتغيير زائد دوال نقية في وحدة تملكها تصميم متماسك. والاختبار هو إن كانت القواعد في مكان متماسك واحد يتحكم في كيفية تغير البيانات، لا إن كانت طرقًا على صنف.
- **نموذج أولي قصير العمر** ما زلت تكتشف فيه ما هو المجال.

## متى لا تستخدمه

- **حين تكون قواعد العمل معقدة وتتغير كثيرًا.** ذلك بالضبط حين يؤتي [نموذج النطاق](../نموذج-النطاق/) ثماره وحين يكلف الهزال أكثر.
- **حين تُفرض القاعدة نفسها في عدة خدمات.** التكرار أوضح إشارة على أن القاعدة تنتمي إلى الكائن.
- **حين تواصل الحالات غير الصالحة الظهور في بيانات الإنتاج.** دوال الكتابة العامة تتيح للمستدعين تجاوز قواعد ينبغي أن يفرضها الكائن.
- **حين تدفع أصلًا ثمن نموذج كائنات مربوط بـORM.** إن حملت كلفة الربط، فخذ فائدة وضع السلوك على الكائنات.
- **حين تمارس التصميم الموجه بالمجال.** توجد التجميعات لحماية الثوابت؛ والتجميع بدوال كتابة عامة لا يحمي شيئًا.

## أنماط ذات صلة

- [نموذج النطاق](../نموذج-النطاق/): النمط الذي يفشل النموذج الهزيل في أن يكونه؛ كائنات تجمع البيانات والسلوك.
- [نص المعاملة](../نص-المعاملة/): البديل الصادق. إن لاءم المنطق الإجرائي المشكلة، فاستخدمه عمدًا وتخطَّ كلفة ربط نموذج النطاق.
- [طبقة الخدمة](../طبقة-الخدمة/): مشروعة حين تكون رقيقة ومنسّقة؛ ويحل الهزال حين تحمل قواعد العمل.
- [أخبر ولا تسأل](../أخبر-ولا-تسأل/): المبدأ الذي يكسره الكود الهزيل بسؤال الكائنات عن البيانات والقرار نيابةً عنها.
- [خبير المعلومات](../خبير-المعلومات/): إرشاد GRASP (أنماط برمجيات إسناد المسؤوليات العامة) الذي يقول إن السلوك ينتمي مع البيانات.
- [صنف البيانات](../صنف-البيانات/): رائحة الكود لصنف واحد بحقول ودوال وصول فقط؛ والنموذج الهزيل نموذج كامل منها.
- [حسد الميزات](../حسد-الميزات/): رائحة طرق الخدمة المهتمة ببيانات كيان أكثر من بياناتها.
- [كائن الإله](../كائن-الإله/): حيث يميل السلوك المنزوع من الكيانات الهزيلة إلى التراكم، والطرف المعاكس الذي يجب تجنبه عند إعادة الهيكلة.

## المراجع وقراءات إضافية

- Martin Fowler، «Anemic Domain Model»، martinfowler.com، 25 نوفمبر 2003. المقال الذي سمّى النمط المضاد. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. يعرّف Domain Model وTransaction Script وService Layer. <https://martinfowler.com/eaaCatalog/domainModel.html>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. المعمارية الطبقية بطبقة تطبيق رقيقة فوق طبقة نطاق غنية.
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013. إرشاد عملي حول التجميعات التي تحمي ثوابتها.
- Martin Fowler، «TellDontAsk»، martinfowler.com. <https://martinfowler.com/bliki/TellDontAsk.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. Data Class وFeature Envy وMove Function وRemove Setting Method. <https://refactoring.com/>
- Craig Larman، *Applying UML and Patterns*، الطبعة الثالثة، Prentice Hall، 2004. أنماط GRASP، ومنها Information Expert.
- Wikipedia، «Anemic domain model». <https://en.wikipedia.org/wiki/Anemic_domain_model>
