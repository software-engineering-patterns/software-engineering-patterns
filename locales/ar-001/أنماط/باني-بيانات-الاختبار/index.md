---
title: باني بيانات الاختبار
slug: باني-بيانات-الاختبار
category: testing
kind: pattern
summary: ابنِ الكائنات التي يحتاجها الاختبار عبر باني صغير يقدم قيمًا افتراضية آمنة، حتى لا يصرّح كل اختبار إلا بالقيم المهمة له.
aliases:
  - باني بيانات الاختبار
  - باني الاختبارات
  - باني الاختبار
  - Test Data Builder
  - Builder for tests
  - Test Builder
tags:
  - test-data
  - unit-testing
  - readability
  - maintainability
related:
  - الكائن-الأم
  - الباني
  - الواجهة-الانسيابية
  - الكائن-غير-القابل-للتغيير
  - الاختبار-رباعي-المراحل
  - التجهيزة-الجديدة
  - التأكيد-المخصص
  - الاختبار-ذو-المعاملات
---
# باني بيانات الاختبار

## ملخص

باني بيانات الاختبار صنف صغير (أو دالة) يعرف كيف يصنع نسخة صالحة من كائن نطاق، بدءًا من قيم افتراضية معقولة. يطلب الاختبار من الباني كائنًا ويتجاوز فقط الحقول المهمة للسلوك قيد الاختبار، فيُقرأ الاختبار تصريحًا بما هو مميز في هذه الحالة. وحين يتغير مُنشئ كائن النطاق، تصلح بانيًا واحدًا بدلًا من مئات الاختبارات.

## أسماء أخرى

باني الاختبارات (Builder for tests)، وباني الاختبار (Test Builder). قدّم Nat Pryce الاسم في مقال عام 2007 عرضه بديلًا لـ[الكائن الأم](../الكائن-الأم/)، وأصبح النمط معروفًا على نطاق واسع عبر كتاب Steve Freeman وNat Pryce *Growing Object-Oriented Software, Guided by Tests*.

## الغرض

جعل إعداد الاختبار قصيرًا، وكاشفًا للنية، ومقاومًا للتغيير، بفصل «كيف أبني كائنًا صالحًا من هذا النوع» (مكتوب مرة، في الباني) عن «ما المختلف في الكائن الذي يحتاجه هذا الاختبار» (مكتوب في كل اختبار).

## المشكلة

تخيّل خدمة الطلبات في متجر إلكتروني. يحمل `Order` عميلًا، وعنوان شحن، وقائمة بنود طلب بأسعار بالسنتات، وعملة، وحالة، وطابعًا زمنيًا للإنشاء. ويتحقق المُنشئ من كل ذلك: يجب أن تطابق العملة كل بند، ويجب أن تكون الكميات موجبة، ويجب أن يكون للعنوان رمز بريدي. هذا كود إنتاج جيد. وهو أيضًا ضريبة على كل اختبار.

يجب على اختبار «الطلبات فوق 100 دولار تُشحن مجانًا» بناء طلب كامل صالح. فيكتب عميلًا ببريد إلكتروني، وعنوانًا بشارع، ومدينة، ورمز بريدي، وبندي طلب برموز منتجات وكميات، وعملة، وحالة، وتاريخًا. ثلاثون سطر إعداد تحيط بحقيقة واحدة مثيرة للاهتمام: المجموع الفرعي فوق 100 دولار. ويجب على القارئ مسح الأسطر الثلاثين كلها ليجدها، ولا يستطيع معرفة أي القيم الأخرى متعمد وأيها حشو.

الآن اضرب ذلك في المئتي اختبار التي تلمس الطلبات. حين يضيف الفريق حقلًا مطلوبًا `channel` («web»، «mobile»، «store»)، يتوقف كل واحد من تلك الاختبارات عن الترجمة. ومعظمها لا يهتم بالقناة إطلاقًا. هذه الهشاشة التي وصفها Nat Pryce: كود الإعداد المكرر عبر الاختبارات يقرن كل اختبار بشكل المُنشئ.

الإصلاح الأول الشائع [دالة أداة اختبار](http://xunitpatterns.com/Test%20Utility%20Method.html) مثل `createOrder()`، أو كائن أم بدوال مصنع مسمّاة: `TestOrders.freeShippingOrder()`، و`TestOrders.canceledByCustomerOrder()`. هذه تساعد، لكن كل تركيبة جديدة من القيم المثيرة تحتاج دالة جديدة، وتخفي الدوال أي القيم تجعل الكائن مميزًا. وبعد ستة أشهر يكون للكائن الأم أربعون دالة شبه مكررة ولا أحد يجرؤ على تغيير واحدة.

## السياق والقوى المؤثرة

- **ينبغي أن تكون كائنات النطاق صالحة عند الإنشاء.** لا تريد إرخاء مُنشئات الإنتاج فقط لتسهيل الاختبارات.
- **ينبغي ألا تقول الاختبارات إلا ما يهم.** التفاصيل غير ذات الصلة في الإعداد تخفي سبب النتيجة المتوقعة؛ ويسمّي Gerard Meszaros هذا اختبارًا غامضًا.
- **يجب أن يكون تغيير الإعداد رخيصًا.** ينبغي ألا يتموج تغيير المُنشئ عبر كل ملف اختبار.
- **يريد كل اختبار كائنًا مختلفًا قليلًا.** لا تتوسع الأمثلة الثابتة المسمّاة مع عدد التركيبات.
- **يجب أن تبقى الاختبارات مستقلة.** تدع كائنات الاختبار المشتركة القابلة للتغيير تغييرات اختبار تتسرب إلى آخر.
- **قد تكذب القيم الافتراضية.** إن كانت قيمة افتراضية تهم اختبارًا بهدوء، ينجح الاختبار لسبب لم يدوّنه أحد.

## الحل

لكل نوع نطاق تبنيه الاختبارات كثيرًا، اكتب بانيًا بثلاث خصائص.

1. **لكل حقل قيمة افتراضية آمنة.** ينتج باني جديد، دون أي تجاوز، كائنًا صالحًا غير لافت: عميلًا يبدو حقيقيًا، وبند طلب واحدًا، وعملة عادية.
2. **يمكن تجاوز كل حقل بدالة كاشفة للنية.** `withShippingCountry("CA")`، و`withLines(...)`، و`placedAt(date)`. وتشكّل هذه الدوال [الواجهة الانسيابية](../الواجهة-الانسيابية/) صغيرة تُقرأ كوصف للكائن.
3. **تستدعي `build()` المُنشئ أو المصنع الحقيقي.** لا يتجاوز الباني التحقق أبدًا، فلا تستطيع الاختبارات إنشاء كائنات لا يستطيع كود الإنتاج إنشاءها أبدًا.

المشاركون:

- **المنتج**: كائن النطاق قيد البناء، مثل `Order`.
- **باني بيانات الاختبار**: يحمل القيمة الحالية لكل حقل، بدءًا من القيم الافتراضية، ويكشف دوال `with...` و`build()`.
- **البناة المتداخلون**: بناة للأجزاء (العميل، والعنوان، وبند الطلب)، يستخدمها الباني الأب لقيمه الافتراضية الخاصة وتستطيع الاختبارات تمريرها.
- **دوال الدخول**: دوال قصيرة مثل `anOrder()` و`aCustomer()` تنشئ بانيًا وتجعل كود الاختبار يُقرأ بشكل طبيعي.

تتركب البناة. يأتي العميل الافتراضي لباني الطلب من `aCustomer().build()`، ويمرر الاختبار الذي يهتم بالعميل `aCustomer().withLoyaltyTier("gold")`. ولا يزال الاختبار لا يقول شيئًا عن العناوين، أو رموز المنتجات، أو الطوابع الزمنية.

اجعل الباني غير قابل للتغيير، أو على الأقل اجعل كل دالة `with...` تعيد نسخة جديدة. حينها يستطيع اختبار اشتقاق متغيرات من قاعدة مشتركة (`const base = anOrder().inCurrency("EUR")`) دون تسرب متغير إلى آخر، وهذا مهم حين تجمع البناة مع [الاختبار ذو المعاملات](../الاختبار-ذو-المعاملات/).

كيف يختلف هذا عن جيرانه:

- يفصل [الباني](../الباني/) لدى عصابة الأربعة بناء كائن معقد عن تمثيله، كثيرًا لبناء الكائنات خطوة بخطوة في كود الإنتاج. ويستعير باني بيانات الاختبار الشكل، لكن غرضه القيم الافتراضية: يوجد حتى تستطيع الاختبارات حذف الأشياء.
- يوزع [الكائن الأم](../الكائن-الأم/) أمثلة جاهزة مسمّاة. ويوزع باني بيانات الاختبار نقطة بداية مع وسيلة لتنويعها. ويتحد الاثنان جيدًا: يمكن أن تكون دالة الكائن الأم غلافًا من سطر واحد حول باني ببضع تجاوزات.

## البنية

```mermaid
classDiagram
    class Test
    class OrderBuilder {
        -customer: CustomerBuilder
        -lines: OrderLineBuilder[]
        -currency: Currency
        +withCustomer(b) OrderBuilder
        +withLines(...b) OrderBuilder
        +inCurrency(c) OrderBuilder
        +build() Order
    }
    class CustomerBuilder {
        +withEmail(e) CustomerBuilder
        +build() Customer
    }
    class OrderLineBuilder {
        +withSku(s) OrderLineBuilder
        +withUnitPrice(c) OrderLineBuilder
        +build() OrderLine
    }
    class Order
    Test --> OrderBuilder : anOrder().with...()
    OrderBuilder --> CustomerBuilder : default and override
    OrderBuilder --> OrderLineBuilder : default and override
    OrderBuilder ..> Order : build() via real constructor
```

يبدأ الاختبار من `anOrder()`، ويتجاوز ما يهمه، ويستدعي `build()`. ويحمل باني الطلب بناة متداخلين لا أجزاء منتهية، فيستطيع بناءها متأخرًا، بعد تطبيق أي تجاوز (مثل عملة). ولا يلمس المُنشئ الحقيقي إلا `build()`، ما يبقي كل التحقق ساريًا.

## مثال

كود النطاق أدناه TypeScript إنتاجي عادي: `Order` بمصنع متحقق وقاعدة شحن.

```typescript
// domain/order.ts
export type Currency = "USD" | "EUR" | "CAD";

export interface Address {
  readonly street: string;
  readonly city: string;
  readonly postalCode: string;
  readonly country: string;
}

export interface Customer {
  readonly id: string;
  readonly email: string;
  readonly loyaltyTier: "standard" | "gold";
}

export interface OrderLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
  readonly currency: Currency;
}

export class Order {
  private constructor(
    readonly id: string,
    readonly customer: Customer,
    readonly shippingAddress: Address,
    readonly lines: readonly OrderLine[],
    readonly currency: Currency,
    readonly placedAt: Date,
  ) {}

  static create(props: {
    id: string;
    customer: Customer;
    shippingAddress: Address;
    lines: readonly OrderLine[];
    currency: Currency;
    placedAt: Date;
  }): Order {
    if (props.lines.length === 0) throw new Error("An order needs at least one line");
    for (const line of props.lines) {
      if (line.quantity <= 0) throw new Error(`Invalid quantity for ${line.sku}`);
      if (line.currency !== props.currency) throw new Error(`Currency mismatch on ${line.sku}`);
    }
    if (!props.shippingAddress.postalCode) throw new Error("Postal code is required");
    return new Order(props.id, props.customer, props.shippingAddress, props.lines,
      props.currency, props.placedAt);
  }

  get subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
}

export function shippingCostCents(order: Order): number {
  if (order.shippingAddress.country !== "US") return 2_500;
  if (order.customer.loyaltyTier === "gold") return 0;
  return order.subtotalCents >= 10_000 ? 0 : 799;
}
```

تعيش البناة مع الاختبارات. تعيد كل دالة `with...` بانيًا جديدًا، فيمكن مشاركة قيمة باني وتوسيعها بأمان.

```typescript
// test/builders.ts
import { Order, type Address, type Currency, type Customer, type OrderLine } from "../domain/order";

let nextId = 1;
const uniqueId = (prefix: string) => `${prefix}-${nextId++}`;

export class CustomerBuilder {
  private constructor(private readonly props: Customer) {}
  static default(): CustomerBuilder {
    return new CustomerBuilder({ id: uniqueId("cust"), email: "pat@example.com", loyaltyTier: "standard" });
  }
  withEmail(email: string) { return new CustomerBuilder({ ...this.props, email }); }
  withLoyaltyTier(loyaltyTier: Customer["loyaltyTier"]) {
    return new CustomerBuilder({ ...this.props, loyaltyTier });
  }
  build(): Customer { return { ...this.props }; }
}

export class OrderLineBuilder {
  private constructor(private readonly props: Omit<OrderLine, "currency">) {}
  static default(): OrderLineBuilder {
    return new OrderLineBuilder({ sku: "SKU-MUG-01", quantity: 1, unitPriceCents: 1_500 });
  }
  withSku(sku: string) { return new OrderLineBuilder({ ...this.props, sku }); }
  withQuantity(quantity: number) { return new OrderLineBuilder({ ...this.props, quantity }); }
  withUnitPrice(unitPriceCents: number) { return new OrderLineBuilder({ ...this.props, unitPriceCents }); }
  // The order decides the currency, so lines always match unless a test says otherwise.
  build(currency: Currency): OrderLine { return { ...this.props, currency }; }
}

interface OrderDraft {
  id: string;
  customer: CustomerBuilder;
  shippingAddress: Address;
  lines: readonly OrderLineBuilder[];
  currency: Currency;
  placedAt: Date;
}

export class OrderBuilder {
  private constructor(private readonly draft: OrderDraft) {}

  static default(): OrderBuilder {
    return new OrderBuilder({
      id: uniqueId("ord"),
      customer: CustomerBuilder.default(),
      shippingAddress: { street: "1 Main St", city: "Springfield", postalCode: "12345", country: "US" },
      lines: [OrderLineBuilder.default()],
      currency: "USD",
      placedAt: new Date("2026-03-01T10:00:00Z"),
    });
  }

  private with(changes: Partial<OrderDraft>) { return new OrderBuilder({ ...this.draft, ...changes }); }

  withCustomer(customer: CustomerBuilder) { return this.with({ customer }); }
  withLines(...lines: OrderLineBuilder[]) { return this.with({ lines }); }
  inCurrency(currency: Currency) { return this.with({ currency }); }
  placedAt(placedAt: Date) { return this.with({ placedAt }); }
  shippingTo(country: string) {
    return this.with({ shippingAddress: { ...this.draft.shippingAddress, country } });
  }
  withSubtotal(cents: number) { return this.withLines(aLine().withUnitPrice(cents)); }

  build(): Order {
    const d = this.draft;
    return Order.create({
      id: d.id,
      customer: d.customer.build(),
      shippingAddress: d.shippingAddress,
      lines: d.lines.map((l) => l.build(d.currency)),
      currency: d.currency,
      placedAt: d.placedAt,
    });
  }
}

export const anOrder = () => OrderBuilder.default();
export const aCustomer = () => CustomerBuilder.default();
export const aLine = () => OrderLineBuilder.default();
```

يصرّح كل اختبار الآن فقط بالحقيقة التي تقود نتيجته.

```typescript
// test/shipping.test.ts
import { describe, expect, it } from "vitest";
import { shippingCostCents } from "../domain/order";
import { aCustomer, aLine, anOrder } from "./builders";

describe("shipping cost", () => {
  it("is free for domestic orders of $100 or more", () => {
    const order = anOrder().withSubtotal(10_000).build();
    expect(shippingCostCents(order)).toBe(0);
  });

  it("charges standard shipping just under the threshold", () => {
    const order = anOrder().withSubtotal(9_999).build();
    expect(shippingCostCents(order)).toBe(799);
  });

  it("is free for gold customers regardless of subtotal", () => {
    const order = anOrder()
      .withCustomer(aCustomer().withLoyaltyTier("gold"))
      .withSubtotal(500)
      .build();
    expect(shippingCostCents(order)).toBe(0);
  });

  it("charges a flat international rate even for large orders", () => {
    const order = anOrder().shippingTo("CA").withSubtotal(50_000).build();
    expect(shippingCostCents(order)).toBe(2_500);
  });

  it("rejects lines with a non-positive quantity", () => {
    const draft = anOrder().withLines(aLine().withSku("SKU-PEN-02").withQuantity(0));
    expect(() => draft.build()).toThrow("Invalid quantity for SKU-PEN-02");
  });
});
```

حين يضيف الفريق لاحقًا حقلًا مطلوبًا `channel` إلى `Order.create`، يهبط التغيير في مكان واحد: تكتسب `OrderBuilder.default()` القيمة `channel: "web"`، إضافة إلى دالة `viaChannel()` للاختبارات القليلة التي تهتم. ولا تتغير الاختبارات الخمسة أعلاه.

## متى تستخدمه

- لكائنات النطاق عدة حقول مطلوبة، أو كائنات قيمة متداخلة، أو تحقق يجعل إنشاءها مملًا.
- تبني اختبارات كثيرة تنويعات من النوع نفسه، يهتم كلٌّ منها بحقل مختلف.
- تتغير المُنشئات أو الحقول المطلوبة كثيرًا، وتعبت من إصلاح عشرات الاختبارات لكل تغيير.
- نما الكائن الأم لديك إلى قائمة طويلة من دوال المصنع شبه المكررة.
- تريد اختبارات تتضاعف توثيقًا: ينبغي أن يُقرأ سطر الإعداد بصفته سبب النتيجة المتوقعة.

## متى لا تستخدمه

- النوع قيمة بسيطة بحقلين أو ثلاثة؛ استدعاء المُنشئ أو الكائن الحرفي واضح أصلًا.
- لا يبني الكائن إلا اختبار أو اثنان. الباني لهما بنية تحتية تخمينية.
- الاختبار عن تحقق المُنشئ نفسه؛ استدعِ المُنشئ مباشرة حتى تكون المعاملات مرئية.
- تقدم لغتك معاملات مسمّاة وافتراضية تعطيك الأثر نفسه أصلًا، والكائن بلا تداخل. (قد تكفي الكائنات الحرفية في TypeScript مع النشر على كائن `defaults` للبيانات المسطحة.)
- تحتاج مجموعات بيانات كبيرة واقعية لاختبار الحمل أو التكامل؛ يلائم مولّد بيانات أو ملف تجهيزات أفضل من البناة المكتوبين يدويًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُظهر الاختبارات فقط القيم المهمة لها | صنف إضافي لكل نوع نطاق مهم للكتابة والصيانة |
| تُصلح تغييرات المُنشئ في باني واحد | قد تخفي القيم الافتراضية قيمًا يعتمد عليها اختبار بصمت |
| يتركب: يغطي البناة المتداخلون رسوم الكائنات البيانية | قد تنجرف البناة إلى نموذج نطاق موازٍ للاختبار فقط |
| يبقي تحقق الإنتاج ساريًا عبر `build()` | تدعو السلاسل السلسة إلى الإفراط، بسلاسل طويلة تحجب النية مجددًا |
| تجعل البناة غير القابلة للتغيير القواعد المشتركة والمتغيرات آمنة | تحتاج القيم الافتراضية للمعرّفات الفريدة والساعة عناية لإبقاء الاختبارات حتمية |

التوتر المحوري بين الإيجاز والصراحة. تجعل القيم الافتراضية الاختبارات قصيرة، والاختبارات القصيرة أسهل قراءة، لكن كل قيمة افتراضية قيمة لم يصرّح بها الاختبار. إن نجح اختبار فقط لأن العملة الافتراضية دولار أمريكي، فذلك الاعتماد غير مرئي. والقاعدة التي تحسمه: يجب أن يضبط الاختبار صراحة كل قيمة يعتمد عليها تأكيده، حتى حين تساوي الافتراضية. `anOrder().shippingTo("US").withSubtotal(10_000)` أطول ببضعة محارف ويصرّح بالسبب الكامل للنتيجة. وأبقِ القيم الافتراضية مملة عمدًا، حتى لا تطلق حالات خاصة عرضًا أبدًا.

## ملاحظات التنفيذ

- **فضّل البناة غير القابلة للتغيير.** الباني الذي تعدّل دوال `with...` فيه `this` أسهل كتابة، لكن مشاركته بين الاختبارات (أو بين حالات اختبار ذي معاملات) تسبب إخفاقات معتمدة على الترتيب.
- **سمِّ الدوال على اسم النطاق.** تقول `shippingTo("CA")` و`withSubtotal(...)` أكثر من `setAddressCountry`. ولا بأس بالدوال الأعلى مستوى التي تضبط عدة حقول معًا إن شرح اسمها النية.
- **دع `build()` تمر عبر المصنع الحقيقي.** إن احتاجت الاختبارات كائنات غير صالحة لاختبار الرفض، فابنِ بيانات الإدخال غير الصالحة، لا كائن نطاق غير صالح.
- **أبقِ القيم الافتراضية صالحة وغير لافتة.** القيمة الافتراضية التي تطلق حالة خاصة (عميل ذهبي، أو عنوان أجنبي) ستجعل اختبارات غير مرتبطة تنجح للسبب الخطأ.
- **اجعل القيم المولّدة حتمية.** استخدم العدادات بدلًا من القيم العشوائية للمعرّفات، والتواريخ الثابتة بدلًا من `new Date()`، حتى تتكرر الإخفاقات.
- **ولّدها إن كانت كثيرة.** للنماذج الكبيرة، تستطيع المكتبات ومولّدات الكود إنتاج البناة من الأنواع، لكن البناة المكتوبين يدويًا يعطونك مفردات نطاق أفضل. ابدأ يدويًا للأنواع الخمسة التي تبنيها أكثر.
- **اقرنه بـ[التأكيد المخصص](../التأكيد-المخصص/).** تقصّر البناة خطوة «الترتيب»؛ ويقصّر التأكيد المخصص خطوة «التأكيد». ومعًا يتركان [الاختبار رباعي المراحل](../الاختبار-رباعي-المراحل/) بالأسطر المثيرة للاهتمام فقط.
- **كائنات جديدة لكل اختبار.** تدعم البناة بشكل طبيعي [التجهيزة الجديدة](../التجهيزة-الجديدة/)، إذ تعيد كل `build()` رسمًا بيانيًا جديدًا للكائنات.

## استخدامات معروفة

- يستخدم *Growing Object-Oriented Software, Guided by Tests* بناة بيانات الاختبار في كل مثاله العملي ويعطي النمط فصلًا خاصًا عن بيانات الاختبار.
- تولّد مكتبات Java مثل Lombok (`@Builder` مع `toBuilder`) وImmutables أصناف بناة تستخدمها الفرق أساسًا لبناة الاختبار.
- في منظومة .NET، يؤتمت AutoFixture جزء «القيم الافتراضية الصالحة» بتوليد قيم مجهولة لأي نوع، ويدعم تخصيصات لكل اختبار.
- في JavaScript وTypeScript، توفر مكتبات المصانع مثل Fishery وfactory.ts أسلوب القيمة الافتراضية مع التجاوز لبيانات الاختبار.

## أنماط ذات صلة

- [الكائن الأم](../الكائن-الأم/): كائنات اختبار مسمّاة مبنية مسبقًا؛ تحل البناة محله أو تشغّله حين تتكاثر التنويعات.
- [الباني](../الباني/): النمط الإنشائي الذي يستعير باني بيانات الاختبار شكله لغرض مختلف.
- [الواجهة الانسيابية](../الواجهة-الانسيابية/): أسلوب الواجهة البرمجية المتسلسل المقروء الذي تستخدمه معظم بناة الاختبار.
- [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/): تمنع البناة والمنتجات غير القابلة للتغيير بيانات الاختبار المشتركة من التسرب بين الاختبارات.
- [الاختبار رباعي المراحل](../الاختبار-رباعي-المراحل/): تقلّص البناة مرحلة الإعداد إلى جوهرها.
- [التجهيزة الجديدة](../التجهيزة-الجديدة/): تجعل البناة تجهيزة جديدة مستقلة لكل اختبار رخيصة.
- [التأكيد المخصص](../التأكيد-المخصص/): التقنية المقابلة لمرحلة التحقق.
- [الاختبار ذو المعاملات](../الاختبار-ذو-المعاملات/): كثيرًا ما تحمل صفوف الجدول تجاوزات بناة بدلًا من كائنات كاملة.

## المراجع وقراءات إضافية

- Nat Pryce، «Test Data Builders: an alternative to the Object Mother pattern»، *Mistaeks I Hav Made* (مدونة)، 2007. <http://natpryce.com/articles/000714.html>
- Steve Freeman وNat Pryce، *Growing Object-Oriented Software, Guided by Tests*، Addison-Wesley، 2009. <http://www.growing-object-oriented-software.com/>
- Gerard Meszaros، *xUnit Test Patterns: Refactoring Test Code*، Addison-Wesley، 2007. انظر Creation Method وObscure Test. <http://xunitpatterns.com/Creation%20Method.html>
- Martin Fowler، «ObjectMother»، martinfowler.com، 2006. <https://martinfowler.com/bliki/ObjectMother.html>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. نمط Builder الأصلي.
- Vladimir Khorikov، *Unit Testing: Principles, Practices, and Patterns*، Manning، 2020. <https://www.manning.com/books/unit-testing>
- ويكيبيديا، «Builder pattern». <https://en.wikipedia.org/wiki/Builder_pattern>
- ويكيبيديا، «Test fixture». <https://en.wikipedia.org/wiki/Test_fixture>
