---
title: كائن الإله
slug: كائن-الإله
category: anti-patterns
kind: anti-pattern
summary: صنف واحد يعرف أكثر من اللازم ويفعل أكثر من اللازم، فيجب أن يمر كل تغيير في النظام عبره.
aliases:
  - كائن الإله
  - الكتلة
  - صنف الإله
  - Winnebago
  - God Object
  - The Blob
  - God Class
tags:
  - object-oriented-design
  - cohesion
  - coupling
  - maintainability
  - refactoring
related:
  - الصنف-الكبير
  - استخراج-صنف
  - مبدأ-المسؤولية-الواحدة
  - التماسك-العالي
  - الاقتران-المنخفض
  - التغيير-المتشعب
  - كرة-الطين-الكبيرة
  - نموذج-النطاق-الهزيل
---
# كائن الإله

## ملخص

كائن الإله صنف واحد جمع معظم بيانات النظام وسلوكه، بينما تنكمش الأصناف من حوله إلى حاويات بيانات سلبية أو مساعدات رقيقة. يعرف كل جدول، ويتحدث إلى كل خدمة، ويحمل كل قاعدة عمل، فينتهي أي طلب ميزة تقريبًا بعبارة «ثم نغيّر OrderManager». والنتيجة صنف لا يفهمه أحد تمامًا، تحرّره كل الفرق في آن، ومن الصعب جدًا اختباره أو تغييره بأمان.

## أسماء أخرى

الكتلة (The Blob)، الاسم الذي يستخدمه Brown وMalveau وMcCormick وMowbray في *AntiPatterns* (1998). وصنف الإله (God Class) الاسم الشائع في أدبيات المقاييس، حيث يعرّف Lanza وMarinescu قواعد كشفه. ويذكر Brown وآخرون أيضًا «Winnebago» اسمًا بديلًا. وفي الحديث اليومي ستسمع «صنف المدير»، و«صنف الأدوات الذي التهم قاعدة الكود»، أو ببساطة اسم الصنف الذي يخشى الجميع فتحه.

## الأعراض

تستطيع عادةً ملاحظة كائن الإله دون أي أدوات، لكن العلامات تستحق التسمية حتى يتفق الفريق عليها:

- **حجم خارج عن المألوف مقارنة بجيرانه.** صنف بآلاف الأسطر وعشرات الطرق العامة بجانب أصناف بحفنة منها. وهذا يتداخل مع رائحة الكود [الصنف الكبير](../الصنف-الكبير/)، التي كثيرًا ما تكون أول عرض مرئي.
- **اسم مبهم شامل.** `Manager`، أو `Controller`، أو `System`، أو `Engine`، أو `Processor`، أو `Service`، أو اسم التطبيق نفسه. وإن لم تستطع قول مسؤوليته في جملة واحدة دون «و»، فله عدة مسؤوليات.
- **[تماسك](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) منخفض.** مجموعات من الحقول تستخدمها مجموعات من الطرق لا تلمس المجموعات الأخرى أبدًا. تستخدم طرق التسعير جدول الضرائب؛ وتستخدم طرق الشحن عميل شركة النقل؛ ولا شيء يستخدم الاثنين.
- **دخول وخروج عاليان.** أصناف كثيرة تعتمد عليه، ويعتمد على أصناف كثيرة: قاعدة البيانات، والمُرسِل البريدي، وبوابة الدفع، والمسجّل، وأعلام الميزات. وبلغة المقاييس، [اقترانه](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) ببقية النظام متطرف.
- **أصناف بيانات تدور حوله.** «الكائنات» الأخرى أكياس من دوال القراءة والكتابة. يمد كائن الإله يده إليها، ويحسب أشياء، ويكتب النتائج عائدًا، وهو نمط يسميه Riel شكلًا سلوكيًا من مشكلة صنف الإله.
- **تعارضات دمج مركزة في ملف واحد.** يُظهر تاريخ التحكم بالإصدارات الملف نفسه في كل طلب سحب تقريبًا، من كل فريق. وهذه رائحة [التغيير المتشعب](../التغيير-المتشعب/) بكامل حجمها.
- **اختبارات تحتاج العالم.** إنشاء مثيل واحد يتطلب اتصال قاعدة بيانات، وعميل SMTP (بروتوكول نقل البريد البسيط)، وساعة، وكائن إعداد، فيُختبر الصنف في الغالب من الطرف إلى الطرف أو لا يُختبر إطلاقًا.

## الأسباب

لا أحد يشرع في كتابة كائن إله. بل ينمو، قرارًا معقولًا في كل مرة:

- **تفكير إجرائي في ثياب كائنية.** يرجع Brown وآخرون الكتلة إلى مطورين معتادين على التصميم الإجرائي يضعون «البرنامج الرئيسي» في صنف واحد والبيانات في أصناف أخرى. وتسمّي إرشادات Riel الإخفاق نفسه: التصميم بصنف متحكم واحد وأصناف بيانات كثيرة تصميم إجرائي يرتدي زيًّا كائني التوجه.
- **طريق المقاومة الأقل.** الصنف الذي يملك أصلًا مقبض قاعدة البيانات، والمستخدم المسجل دخوله، والإعداد هو أسهل مكان لإضافة الطريقة التالية. وكل إضافة صغيرة ومعقولة محليًا.
- **لا وقت مخصص للتصميم.** تحت ضغط المواعيد النهائية، تستغرق إضافة طريقة إلى الصنف القائم عشر دقائق؛ ويستغرق إيجاد المكان الصحيح أو إنشاؤه ساعة ونقاشًا. ويتراكم الاختصار [دينًا تقنيًا](https://en.wikipedia.org/wiki/Technical_debt).
- **حدود مجال غير واضحة.** حين لم يسمِّ الفريق مفاهيم المجال (التسعير، والتنفيذ، وإشعار العملاء)، لا مكان آخر يذهب إليه الكود.
- **الخوف من الصنف نفسه.** حالما يكبر صنف ويضعف اختباره، يتجنب الناس إعادة هيكلته ولا يفعلون إلا الإضافة إليه، وهو ما يجعله أكبر وأكثر إخافة.
- **سوء فهم اصطلاحات أطر العمل.** قد يتحول «نموذج سمين، ومتحكم نحيف» أو خدمة تطبيق واحدة لكل ميزة إلى نموذج واحد أو خدمة واحدة تملك كل شيء.

## العواقب

- **كل تغيير خطر.** لأن الصنف يحمل حالة مشتركة قابلة للتغيير تستخدمها ميزات غير مترابطة، قد يكسر إصلاح للاستردادات الفوترة. ونطاق أثر أي تعديل هو الصنف كله.
- **كلفة الفهم عالية.** لتغيير سلوك واحد يجب أن تقرأ وتفهم كودًا لسلوكيات كثيرة غير مترابطة، لأنها تتشارك الحقول والمساعدات الخاصة.
- **الاختبار بطيء وسطحي.** تتطلب اختبارات الوحدات إعدادًا مفصلًا أو تُتخطى كليًا. وتبدو التغطية جيدة بينما تبقى الحالات الحدية دون تمرين.
- **إعادة الاستخدام مستحيلة.** لا تستطيع أخذ حساب الضريبة إلى خدمة أخرى دون جلب عميل البريد وجلسة ORM (الربط الكائني العلائقي) معه.
- **تنازع الفرق.** تحرير عدة فرق الملف نفسه ينشئ تعارضات دمج ويسلسل العمل. وبحسب [قانون Conway](https://en.wikipedia.org/wiki/Conway%27s_law)، كثيرًا ما يعكس كائن الإله مؤسسة لا يملك فيها أحد المجال الجوهري بوضوح.
- **مشكلات الأداء والموارد.** يلاحظ Brown وآخرون أن أصناف الكتلة كثيرًا ما تحمّل بيانات أكثر بكثير مما تحتاجه عملية معينة، لأن باني الصنف أو مهيئه يجهّز كل شيء للجميع.
- **يجذب المزيد من نفسه.** كلما كبر، صار أكثر المكان الطبيعي للميزة التالية، فتتراكم المشكلة.

## مثال

هذا صنف معالجة طلبات من متجر إلكتروني. بدأ بوصفه «الشيء الذي يضع الطلبات» وصار الآن يتولى التسعير، والضريبة، والمخزون، والدفع، والشحن، والبريد، والتقارير.

```typescript
interface LineItem { sku: string; quantity: number; unitPriceCents: number }
interface Order {
  id: string;
  customerId: string;
  items: LineItem[];
  shippingAddress: { country: string; region: string; postalCode: string };
  status: "pending" | "paid" | "shipped" | "canceled";
  totalCents?: number;
}

export class OrderManager {
  private taxRates = new Map<string, number>([["US-CA", 0.0725], ["US-NY", 0.04]]);
  private stock = new Map<string, number>();
  private dailyRevenueCents = 0;

  constructor(
    private readonly db: Database,
    private readonly paymentGateway: PaymentGateway,
    private readonly mailer: Mailer,
    private readonly carrier: CarrierApi,
  ) {}

  async placeOrder(order: Order, cardToken: string): Promise<Order> {
    // Inventory
    for (const item of order.items) {
      const available = this.stock.get(item.sku) ?? (await this.db.stockFor(item.sku));
      if (available < item.quantity) throw new Error(`Out of stock: ${item.sku}`);
    }

    // Pricing and promotions
    let subtotal = order.items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0);
    const customer = await this.db.customer(order.customerId);
    if (customer.loyaltyTier === "gold") subtotal = Math.round(subtotal * 0.9);
    if (subtotal > 10_000) subtotal -= 500;

    // Tax
    const regionKey = `${order.shippingAddress.country}-${order.shippingAddress.region}`;
    const tax = Math.round(subtotal * (this.taxRates.get(regionKey) ?? 0));

    // Shipping
    const quote = await this.carrier.quote(order.shippingAddress, order.items.length);
    const total = subtotal + tax + quote.cents;

    // Payment
    const charge = await this.paymentGateway.charge(cardToken, total, order.id);
    if (!charge.ok) throw new Error(`Payment declined: ${charge.reason}`);

    // Persistence and inventory update
    for (const item of order.items) {
      const left = (this.stock.get(item.sku) ?? 0) - item.quantity;
      this.stock.set(item.sku, left);
      await this.db.setStock(item.sku, left);
    }
    const saved = { ...order, status: "paid" as const, totalCents: total };
    await this.db.saveOrder(saved);

    // Notification and reporting
    await this.mailer.send(customer.email, "Order confirmed", `Total: ${total / 100}`);
    this.dailyRevenueCents += total;
    return saved;
  }

  async cancelOrder(orderId: string): Promise<void> { /* refunds, restock, email, revenue... */ }
  async shipOrder(orderId: string): Promise<void> { /* carrier label, email, status... */ }
  dailyRevenueReport(): string { return `Revenue today: ${this.dailyRevenueCents / 100}`; }
  updateTaxRate(region: string, rate: number): void { this.taxRates.set(region, rate); }
  // ...plus 40 more methods for returns, gift cards, invoices, CSV exports
}

declare interface Database {
  stockFor(sku: string): Promise<number>;
  setStock(sku: string, qty: number): Promise<void>;
  customer(id: string): Promise<{ email: string; loyaltyTier: "standard" | "gold" }>;
  saveOrder(order: Order): Promise<void>;
}
declare interface PaymentGateway { charge(token: string, cents: number, ref: string): Promise<{ ok: boolean; reason?: string }> }
declare interface Mailer { send(to: string, subject: string, body: string): Promise<void> }
declare interface CarrierApi { quote(addr: Order["shippingAddress"], parcels: number): Promise<{ cents: number }> }
```

انظر ما يكلفه التغيير هنا. يريد فريق المالية قاعدة ضريبة جديدة للسلع الرقمية: يجب أن يحرّروا الطريقة نفسها التي يحرّرها فريق المستودع لحجوزات المخزون ويحرّرها فريق التسويق للعروض. واختبار خصم الفئة الذهبية يتطلب شركة نقل مزيفة، وبوابة دفع مزيفة، ومُرسِلًا بريديًا مزيفًا، لا علاقة لأيٍّ منها بالخصم. ويعيش `dailyRevenueCents` في الذاكرة على أي مثيل خدم الطلب، وهو خلل لا يلاحظه أحد لأن التقارير مدفونة داخل الدفع.

## الحل بعد إعادة الهيكلة

العلاج إيجاد المسؤوليات المنفصلة المختبئة داخل الصنف وإعطاء كلٍّ منها مكانًا، بتطبيق [مبدأ المسؤولية الواحدة](../مبدأ-المسؤولية-الواحدة/) و[استخراج صنف](../استخراج-صنف/) مرارًا. وينبغي أن يكون لكل صنف مستخرج [التماسك العالي](../التماسك-العالي/) داخليًا و[الاقتران المنخفض](../الاقتران-المنخفض/) مع الآخرين. وينتقل السلوك بجانب البيانات التي يستخدمها، باتباع [خبير المعلومات](../خبير-المعلومات/).

```typescript
// Pricing: pure, no I/O, trivially testable.
export class PricingPolicy {
  subtotalFor(items: LineItem[], tier: "standard" | "gold"): number {
    let subtotal = items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0);
    if (tier === "gold") subtotal = Math.round(subtotal * 0.9);
    if (subtotal > 10_000) subtotal -= 500;
    return subtotal;
  }
}

export class TaxCalculator {
  constructor(private readonly rates: ReadonlyMap<string, number>) {}
  taxFor(subtotalCents: number, address: Order["shippingAddress"]): number {
    const rate = this.rates.get(`${address.country}-${address.region}`) ?? 0;
    return Math.round(subtotalCents * rate);
  }
}

export class Inventory {
  constructor(private readonly db: Pick<Database, "stockFor" | "setStock">) {}
  async ensureAvailable(items: LineItem[]): Promise<void> {
    for (const item of items) {
      if ((await this.db.stockFor(item.sku)) < item.quantity) {
        throw new Error(`Out of stock: ${item.sku}`);
      }
    }
  }
  async reserve(items: LineItem[]): Promise<void> {
    for (const item of items) {
      await this.db.setStock(item.sku, (await this.db.stockFor(item.sku)) - item.quantity);
    }
  }
}

export type OrderEvent = { type: "order-paid"; order: Order; email: string };

// Checkout only coordinates. It owns no business rules of its own.
export class CheckoutService {
  constructor(
    private readonly inventory: Inventory,
    private readonly pricing: PricingPolicy,
    private readonly tax: TaxCalculator,
    private readonly carrier: CarrierApi,
    private readonly payments: PaymentGateway,
    private readonly orders: Pick<Database, "customer" | "saveOrder">,
    private readonly publish: (event: OrderEvent) => Promise<void>,
  ) {}

  async placeOrder(order: Order, cardToken: string): Promise<Order> {
    await this.inventory.ensureAvailable(order.items);
    const customer = await this.orders.customer(order.customerId);
    const subtotal = this.pricing.subtotalFor(order.items, customer.loyaltyTier);
    const tax = this.tax.taxFor(subtotal, order.shippingAddress);
    const shipping = await this.carrier.quote(order.shippingAddress, order.items.length);
    const total = subtotal + tax + shipping.cents;

    const charge = await this.payments.charge(cardToken, total, order.id);
    if (!charge.ok) throw new Error(`Payment declined: ${charge.reason}`);

    await this.inventory.reserve(order.items);
    const paid: Order = { ...order, status: "paid", totalCents: total };
    await this.orders.saveOrder(paid);
    await this.publish({ type: "order-paid", order: paid, email: customer.email });
    return paid;
  }
}

// Usage: confirmation email and revenue reporting subscribe to events instead
// of living inside checkout.
const pricing = new PricingPolicy();
console.assert(pricing.subtotalFor([{ sku: "MUG-01", quantity: 2, unitPriceCents: 1_500 }], "gold") === 2_700);
```

الآن لكل سياسة سبب واحد للتغيير ومالك واحد. تُختبر قواعد التسعير بقيم بسيطة في أجزاء من الألف من الثانية. ويتفاعل الإشعار وتقارير الإيرادات مع حدث `order-paid` (انظر [المراقب](../المراقب/))، فلا يلمس مشترك جديد الدفع أبدًا. وما زال `CheckoutService` أكثر الأصناف انشغالًا، لكنه ينسّق بدلًا من أن يقرر، وهو العمل الذي يُقصد أن تؤديه [طبقة الخدمة](../طبقة-الخدمة/).

في قاعدة كود حقيقية نادرًا ما تفعل هذا في التزام واحد. وتسلسل آمن، باتباع Feathers وFowler:

1. **ثبّت السلوك الحالي** باختبارات توصيف حول الطرق العامة لكائن الإله، حتى الخشنة منها.
2. **ارسم خريطة العناقيد.** اسرد كل حقل والطرق التي تستخدمه. ومجموعات الطرق التي تتشارك الحقول فيما بينها لا مع غيرها هي أصنافك المرشحة.
3. **استخرج أنقى عنقود أولًا**، عادةً الحسابات مثل التسعير أو الضريبة، باستخدام [استخراج دالة](../استخراج-دالة/)، و[نقل دالة](../نقل-دالة/)، و[نقل حقل](../نقل-حقل/).
4. **اترك طريقة مفوِّضة** على كائن الإله حتى يواصل المستدعون العمل، ثم رحّل المستدعين واحذف المفوِّض.
5. **كرّر** للعناقيد كثيفة الإدخال والإخراج، بحقن واجهات ضيقة (`Pick<Database, ...>`) بدلًا من الاعتمادية كاملة.
6. **توقف حين يكون جيدًا بما يكفي.** الهدف أصناف يستطيع شخص حملها في رأسه، لا أكبر عدد من الأصناف.

احذر التأرجح إلى الإخفاق المعاكس. استخراج كل طريقة في صنف خاص بها، أو ترك كل البيانات في سجلات بينما يعيش المنطق في أصناف «خدمة»، ينتج [نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/) أو سربًا من أصناف [الروح الشريرة](../الروح-الشريرة/). والهدف كائنات تملك بياناتها والسلوك عليها معًا.

## متى تستخدمه

كائن الإله ليس هدفًا أبدًا، لكن بضعة مواقف تجعل صنفًا مركزيًا عريضًا خيارًا معقولًا متعمدًا:

- **السكربتات الصغيرة والنماذج الأولية.** أداة سطر أوامر من 300 سطر بصنف واحد لا بأس بها. والنمط المضاد يتعلق بالنمو والتغيير المشترك، لا بمجرد وجود صنف واحد.
- **واجهة حقيقية.** تقدم [الواجهة](../الواجهة/) واجهة عريضة فوق نظام فرعي، لكنها تفوّض بدلًا من أن تنفّذ. والطرق الكثيرة مقبولة إن كانت كل واحدة تمريرًا من سطر واحد.
- **جذور التركيب والإعداد.** المكان الذي يربط فيه التطبيق اعتمادياته يعرف عن كل شيء بشكل مشروع. وينبغي أن يبني الكائنات فقط، لا أن يشغّل منطق العمل.
- **الكود المولَّد.** قد تكون أرومات البروتوكولات أو عملاء ORM المولَّدة من مخطط ضخمة دون كلفة الصيانة، لأن لا أحد يحرّرها يدويًا.
- **كود قديم أنت على وشك تقاعده.** إن كانت وحدة تُستبدل عبر [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/)، قد تكون إعادة هيكلة صنف الإله فيها جهدًا مهدورًا. احتوِه، واختبر حوافه، وامضِ.

## متى لا تستخدمه

- **حين يغيّر أكثر من فريق أو شخص الصنف بانتظام.** تنمو تعارضات الدمج وكلف التنسيق مع كل مساهم، ويصبح الصنف عنق زجاجة للتسليم.
- **حين يخلط الصنف قواعد المجال بالبنية التحتية.** منطق التسعير بجانب SQL واستدعاءات HTTP لا يمكن اختباره أو تغييره بمعزل.
- **حين يُتوقع أن يعيش الكود وينمو.** كل ميزة جديدة تجعل الصنف أصعب تقسيمًا لاحقًا، فابدأ فصل المسؤوليات بينما الكلفة منخفضة.
- **حين تحتاج اختبارات الوحدات إعدادًا مفصلًا.** إن كان اختبار سلوك واحد يعني بناء العالم كله، فالصنف يملك أكثر من اللازم.
- **حين يواصل تغيير في ميزة كسر أخرى.** ذلك [التغيير المتشعب](../التغيير-المتشعب/) داخل صنف واحد، وأوضح إشارة لتقسيمه.

## أنماط ذات صلة

- [الصنف الكبير](../الصنف-الكبير/): رائحة الكود التي تشير عادةً إلى كائن إله؛ وكائن الإله صنف كبير ركّز التحكم أيضًا.
- [استخراج صنف](../استخراج-صنف/): إعادة الهيكلة الأساسية لتفكيكه.
- [مبدأ المسؤولية الواحدة](../مبدأ-المسؤولية-الواحدة/): المبدأ الذي ينتهكه كائن الإله بشكل مباشر أكثر.
- [التماسك العالي](../التماسك-العالي/) و[الاقتران المنخفض](../الاقتران-المنخفض/): أهداف GRASP (أنماط برمجيات إسناد المسؤوليات العامة) التي يسعى إليها التصميم المعاد هيكلته.
- [التغيير المتشعب](../التغيير-المتشعب/): الرائحة التي تشعر بها حين تحط تغييرات غير مترابطة كلها في الصنف نفسه.
- [كرة الطين الكبيرة](../كرة-الطين-الكبيرة/): القريب على مستوى النظام؛ وكثيرًا ما يكون كائن الإله المركز الكثيف للطين.
- [نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/): جانب أصناف البيانات من عدم التوازن نفسه، والفخ الذي يجب تجنبه عند إعادة الهيكلة.
- [حسد الميزات](../حسد-الميزات/): طرق في كائن الإله تستخدم بيانات صنف آخر أكثر من بياناتها، وينبغي أن تنتقل إليه.

## المراجع وقراءات إضافية

- William J. Brown وRaphael C. Malveau وHays W. «Skip» McCormick III وThomas J. Mowbray، *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*، Wiley، 1998. الفصل عن «The Blob» هو الوصف المرجعي لهذا النمط المضاد.
- Arthur J. Riel، *Object-Oriented Design Heuristics*، Addison-Wesley، 1996. إرشادات حول توزيع ذكاء النظام بالتساوي وتجنب أصناف الإله.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يغطي رائحتي Large Class وDivergent Change وإعادة الهيكلة Extract Class. <https://refactoring.com/>
- Michele Lanza وRadu Marinescu، *Object-Oriented Metrics in Practice*، Springer، 2006. يعرّف استراتيجية كشف قائمة على المقاييس لـGod Class.
- Michael C. Feathers، *Working Effectively with Legacy Code*، Prentice Hall، 2004. تقنيات لوضع الأصناف المتضخمة تحت الاختبار قبل تقسيمها.
- Robert C. Martin، *Agile Software Development, Principles, Patterns, and Practices*، Prentice Hall، 2002. المعالجة الأصلية بطول كتاب لمبدأ المسؤولية الواحدة.
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. كيف تعطي تسمية مفاهيم المجال السلوكَ مكانًا يعيش فيه.
- Wikipedia، «God object». <https://en.wikipedia.org/wiki/God_object>
- Wikipedia، «Anti-pattern». <https://en.wikipedia.org/wiki/Anti-pattern>
