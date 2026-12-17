---
title: الاستراتيجية
slug: الاستراتيجية
category: object-oriented-design
kind: pattern
summary: عرّف عائلة من الخوارزميات القابلة للتبادل خلف واجهة واحدة، حتى تختار الشيفرة التي تستخدمها واحدة منها وقت التشغيل دون أن تعرف كيف تعمل.
aliases:
  - الاستراتيجية
  - السياسة
  - Strategy
  - Policy
tags:
  - gof
  - behavioral
  - polymorphism
  - composition
related:
  - الحالة
  - طريقة-القالب
  - الأمر
  - المزخرف
  - مبدأ-المفتوح-المغلق
  - التركيب-بدلًا-من-الوراثة
  - استبدال-المنطق-الشرطي-باستراتيجية
  - الدالة-عالية-الرتبة
---
# الاستراتيجية

## ملخص

تضع الاستراتيجية كل متغير من خوارزمية في كائن خاص به خلف واجهة مشتركة، وتتيح للشيفرة التي تحتاج إلى الخوارزمية (السياق) أن تحمل مرجعًا إلى المتغير المناسب أيًّا كان. ويصبح تبديل السلوك مسألة تمرير كائن مختلف، لا تحرير كتلة `if`/`switch` متنامية. وفي TypeScript كثيرًا ما تكون الاستراتيجية مجرد دالة بنوع مختار جيدًا.

## أسماء أخرى

السياسة (Policy). يأتي الاسم من كتاب [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns)، الذي يذكر Policy اسمًا بديلًا؛ ويعرف مطوّرو C++ أيضًا «التصميم القائم على السياسات»، وهو قريب يعمل وقت الترجمة ومبني على القوالب.

## الغرض

تعريف عائلة من الخوارزميات، وتغليف كل منها، وجعلها قابلة للتبادل، حتى تتغير الخوارزمية باستقلال عن العملاء الذين يستخدمونها. هذا قريب من صياغة الكتاب نفسه، وهو صامد جيدًا بعد ثلاثة عقود.

## المشكلة

تخيّل خدمة إتمام الشراء في متجر إلكتروني. تحتاج إلى عرض سعر شحن لكل سلة. في الإصدار الأول كانت هناك قاعدة واحدة: سعر ثابت قدره 5.99 دولار. ثم أضافت الأعمال شحنًا مجانيًا لما يتجاوز 75 دولارًا. ثم احتاجت السلع الثقيلة إلى تسعير حسب الوزن. ثم احتاجت شركة نقل مميزة إلى عرض سعر حي من واجهتها البرمجية، وأراد فريق السوق أن يختار البائعون قاعدتهم الخاصة.

تبدو الدالة الآن هكذا:

```typescript
async function quoteShipping(cart: Cart, method: string): Promise<number> {
  if (method === "flat") return cart.subtotalCents >= 7_500 ? 0 : 599;
  if (method === "weight") return 300 + Math.ceil(cart.weightGrams / 500) * 150;
  if (method === "express") {
    const res = await fetch(/* carrier API */ "...");
    // 40 lines of request building, parsing, and error handling
  }
  // ...and three more branches, each with its own edge cases
  throw new Error("unknown method");
}
```

كل قاعدة جديدة تعني تحرير هذه الدالة، وإعادة اختبار كل فرع، والدمج حول فرق أخرى تحرّرها أيضًا. ويجر دمج شركة النقل هموم HTTP إلى شيفرة ينبغي أن تتعلق بالأسعار. ويجب على اختبارات الوحدات للسعر الثابت أن تتخطى فرع الشبكة. والأسوأ من ذلك أن سلسلة `method` نفسها يُتفرَّع عليها في بريد تأكيد الطلب ولوحة الإدارة، فتمس كل قاعدة جديدة ثلاثة أماكن. هذه رائحة [التبديلات المتكررة](../التبديلات-المتكررة/)، وهي البوابة الكلاسيكية إلى الاستراتيجية.

## السياق والقوى المؤثرة

- **تتغير الخوارزميات، ولا يتغير سير العمل المحيط بها.** يحتاج إتمام الشراء دائمًا إلى عرض سعر، ثم مجموع، ثم دفع. ولا يتغير إلا قاعدة التسعير.
- **تواصل المتغيرات الجديدة الوصول.** يخترع المنتج والمبيعات والشركاء القواعد أسرع مما تستطيع إصدار الخدمة الأساسية.
- **للمتغيرات تبعيات مختلفة.** يحتاج أحدها إلى جدول أسعار، وآخر إلى عميل HTTP، وآخر إلى لا شيء إطلاقًا. وخلط تلك التبعيات في دالة واحدة يجعل كل شيء صعب البناء والاختبار.
- **يُتخذ الاختيار وقت التشغيل.** تقرر التهيئة أو العميل أو البائع أو تجربةٌ أي قاعدة تنطبق.
- **ينبغي ألا يهتم المستدعون.** لا ينبغي أن يعرف تدفق إتمام الشراء هل جاء السعر من حساب أم من استدعاء بعيد.
- **للاتوجيه كلفة.** كل واجهة شيء إضافي يُسمّى ويُعثر عليه ويُقرأ. ونادرًا ما يبرر فرعان مستقران واجهة.

## الحل

استخرج الخوارزمية المتغيرة خلف واجهة. واكتب تطبيقًا لكل متغير. وامنح السياق مرجعًا إلى تطبيق (عادةً عبر مُنشئه، وهذا [حقن التبعيات](../حقن-التبعيات/) بسيط) واجعله يفوّض الخطوة المتغيرة إلى ذلك المرجع. ويحدث الاختيار مرة واحدة، عند حافة النظام، بدلًا من أن يتكرر في كل فرع من سير العمل.

المشاركون هم:

- **الاستراتيجية**: الواجهة المشتركة بين كل المتغيرات، مثل `ShippingStrategy` مع طريقة `quote(cart)`.
- **الاستراتيجيات الملموسة**: الخوارزميات الفردية، مثل `FlatRateShipping` أو `CarrierApiShipping`.
- **السياق**: الكائن الذي يستخدم استراتيجية، مثل `Checkout`. يملك سير العمل ويستدعي الاستراتيجية للخطوة المتغيرة. وقد يمرر البيانات التي تحتاجها الاستراتيجية أو يمرر نفسه حتى تسحب الاستراتيجية ما تحتاجه.
- **العميل** (أو مصنع أو سجل): يقرر أي استراتيجية ملموسة يحصل عليها السياق.

الآلية الكامنة هي [تعدد الأشكال](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)): يستدعي السياق طريقة واحدة والكائن خلفها يقرر ما يحدث. والاستراتيجية أيضًا الحالة النموذجية لـ[التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/). فبدلًا من اشتقاق `Checkout` إلى `FlatRateCheckout` و`ExpressCheckout`، تركّب `Checkout` واحدًا مع كائنات تسعير مختلفة، ويمكنك تغيير التركيب وقت التشغيل.

## البنية

```mermaid
classDiagram
    class Checkout {
        -shipping: ShippingStrategy
        +total(cart) Promise~Total~
    }
    class ShippingStrategy {
        <<interface>>
        +quote(cart) Promise~Quote~
    }
    class FlatRateShipping {
        +quote(cart) Promise~Quote~
    }
    class WeightBasedShipping {
        +quote(cart) Promise~Quote~
    }
    class CarrierApiShipping {
        +quote(cart) Promise~Quote~
    }
    Checkout o--> ShippingStrategy : delegates to
    ShippingStrategy <|.. FlatRateShipping
    ShippingStrategy <|.. WeightBasedShipping
    ShippingStrategy <|.. CarrierApiShipping
```

يحمل السياق `Checkout` استراتيجية `ShippingStrategy` واحدة. وحين يحسب مجموعًا يطلب من تلك الاستراتيجية عرض سعر ويواصل سير عمله (الضريبة، والتقريب، والمجاميع). وتطبّق كل استراتيجية ملموسة الواجهة بطريقتها وتجلب تبعياتها. والسهم من `Checkout` لا يشير إلا إلى الواجهة، فإضافة استراتيجية رابعة لا تغيّر شيئًا في `Checkout`، وهذا [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/) قيد العمل.

## مثال

يحتفظ المثال بمجال الشحن من المشكلة. واجهة الاستراتيجية صغيرة وغير متزامنة، لأن أحد المتغيرات يحتاج إلى الشبكة ويجب أن تناسب الواجهة أكثر المتغيرات تطلبًا.

```typescript
interface CartLine { sku: string; quantity: number; unitPriceCents: number; weightGrams: number }

interface Cart {
  lines: readonly CartLine[];
  destinationCountry: string;
}

interface ShippingQuote {
  amountCents: number;
  carrier: string;
  estimatedDays: number;
}

interface ShippingStrategy {
  readonly id: string;
  quote(cart: Cart): Promise<ShippingQuote>;
}

const subtotal = (cart: Cart) =>
  cart.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
const weight = (cart: Cart) =>
  cart.lines.reduce((sum, l) => sum + l.weightGrams * l.quantity, 0);

class FlatRateShipping implements ShippingStrategy {
  readonly id = "flat";
  constructor(private readonly feeCents: number, private readonly freeOverCents: number) {}

  async quote(cart: Cart): Promise<ShippingQuote> {
    const free = subtotal(cart) >= this.freeOverCents;
    return { amountCents: free ? 0 : this.feeCents, carrier: "postal", estimatedDays: 5 };
  }
}

class WeightBasedShipping implements ShippingStrategy {
  readonly id = "weight";
  constructor(private readonly baseCents: number, private readonly perHalfKiloCents: number) {}

  async quote(cart: Cart): Promise<ShippingQuote> {
    const units = Math.ceil(weight(cart) / 500);
    return { amountCents: this.baseCents + units * this.perHalfKiloCents, carrier: "ground", estimatedDays: 4 };
  }
}

class CarrierApiShipping implements ShippingStrategy {
  readonly id = "express";
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {}

  async quote(cart: Cart): Promise<ShippingQuote> {
    const response = await fetch(new URL("/v2/rates", this.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ country: cart.destinationCountry, grams: weight(cart) }),
      signal: AbortSignal.timeout(1_500),
    });
    if (!response.ok) throw new Error(`carrier rate request failed: ${response.status}`);
    const body = (await response.json()) as { price_cents: number; transit_days: number };
    return { amountCents: body.price_cents, carrier: "express-co", estimatedDays: body.transit_days };
  }
}
```

يعرف السياق سير العمل ولا يعرف شيئًا عن كيفية صنع عروض الأسعار:

```typescript
interface Total { subtotalCents: number; shippingCents: number; taxCents: number; totalCents: number }

class Checkout {
  constructor(private readonly shipping: ShippingStrategy, private readonly taxRate: number) {}

  async total(cart: Cart): Promise<Total> {
    const subtotalCents = subtotal(cart);
    const { amountCents: shippingCents } = await this.shipping.quote(cart);
    const taxCents = Math.round((subtotalCents + shippingCents) * this.taxRate);
    return { subtotalCents, shippingCents, taxCents, totalCents: subtotalCents + shippingCents + taxCents };
  }
}
```

يحدث الاختيار مرة واحدة، عند الحافة. يربط سجلٌّ اختيار العميل باستراتيجية، فتُفسَّر السلسلة `"express"` في مكان واحد بالضبط:

```typescript
const strategies = new Map<string, ShippingStrategy>(
  [
    new FlatRateShipping(599, 7_500),
    new WeightBasedShipping(300, 150),
    new CarrierApiShipping("https://rates.express-co.example", "secret-from-config"),
  ].map((s) => [s.id, s]),
);

function checkoutFor(methodId: string): Checkout {
  const strategy = strategies.get(methodId);
  if (!strategy) throw new Error(`Unknown shipping method: ${methodId}`);
  return new Checkout(strategy, 0.08);
}

const cart: Cart = {
  destinationCountry: "US",
  lines: [{ sku: "KETTLE-01", quantity: 1, unitPriceCents: 4_999, weightGrams: 1_200 }],
};

const total = await checkoutFor("weight").total(cart);
console.log(total); // { subtotalCents: 4999, shippingCents: 750, taxCents: 460, totalCents: 6209 }
```

لأن دالة TypeScript قيمة، لا تحتاج دائمًا إلى أصناف. فحين لا تكون للاستراتيجية حالة ولها عملية واحدة، يكون نوع الدالة الشكل الأخف من النمط نفسه، وكل [دالة عليا](https://en.wikipedia.org/wiki/Higher-order_function) تأخذ استدعاء رد تستخدمه:

```typescript
type SortStrategy = (a: CartLine, b: CartLine) => number;

const byPrice: SortStrategy = (a, b) => a.unitPriceCents - b.unitPriceCents;
const byWeight: SortStrategy = (a, b) => b.weightGrams - a.weightGrams;

// Pack heaviest items first; show cheapest first on the receipt.
const packingOrder = cart.lines.toSorted(byWeight);
const receiptOrder = cart.lines.toSorted(byPrice);
```

تصبح الاختبارات أبسط أيضًا. يمكن اختبار `Checkout` باستراتيجية مزيّفة من سطرين دون شبكة، ويمكن اختبار كل استراتيجية ملموسة وحدها دون إتمام شراء:

```typescript
const fixed: ShippingStrategy = { id: "test", quote: async () => ({ amountCents: 1_000, carrier: "test", estimatedDays: 1 }) };
const result = await new Checkout(fixed, 0.1).total(cart);
// result.totalCents === Math.round(4_999 + 1_000 + 599.9) === 6599
```

## متى تستخدمه

- حين تكون لديك عدة متغيرات من خوارزمية واحدة (التسعير، والفرز، والتوجيه، وسياسة إعادة المحاولة، والضغط، والمصادقة) والمجموعة تنمو.
- حين يقرر شرط على رمز نوع أو سلسلة وضع الخوارزمية، ويظهر الشرط نفسه في عدة أماكن.
- حين تكون للمتغيرات تبعيات مختلفة، وتريد أن يكون كلٌّ منها قابلًا للبناء والاختبار وحده.
- حين يجب اختيار الخوارزمية أو تبديلها وقت التشغيل، من التهيئة أو مدخلات المستخدم أو إعداد المستأجر أو تجربة.
- حين تريد أن يضيف أطراف ثالثة أو فرق أخرى متغيرات دون تحرير شيفرتك الأساسية (نقطة إضافة).
- حين لا تختلف عائلة من الأصناف المترابطة إلا في سلوك واحد؛ فاطوِها في صنف واحد مع استراتيجيات.

## متى لا تستخدمه

- حين يوجد متغيران ولا أثر لثالث. فـ`if` أوضح من واجهة وصنفين وسجل. انتظر [قاعدة الثلاثة](../قاعدة-الثلاثة/).
- حين تحتاج المتغيرات إلى مدخلات مختلفة جذريًا. فإذا احتاجت `quote` إلى قائمة وسائط مختلفة لكل متغير، فالتجريد زائف وسينتهي المستدعون إلى فحص نوع الاستراتيجية على أي حال.
- حين ينبغي أن يتغير السلوك تلقائيًا مع تغير حالة الكائن نفسه. فتلك [الحالة](../الحالة/)، حيث يبدّل الكائن سلوكه بنفسه؛ أما مع الاستراتيجية، فيختار العميل.
- حين لا تتغير إلا خطوة واحدة من هيكل ثابت وتكون المتغيرات أصنافًا فرعية بطبيعتها. فقد تكون [طريقة القالب](../طريقة-القالب/) أبسط، على حساب الوراثة.
- حين يكون التغيير تخمينيًا. فبناء واجهات استراتيجية لخوارزميات لم يطلب أحد تغييرها هو [العمومية التخمينية](../العمومية-التخمينية/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يزيل الشروط المتكررة؛ ويعيش كل متغير في مكان واحد | أنواع وملفات أكثر؛ ويصعب تتبع التدفق بالقراءة من الأعلى إلى الأسفل |
| تُضاف متغيرات جديدة دون تحرير السياق | يجب أن يعرف العملاء ما يكفي عن المتغيرات ليختاروا أحدها |
| كل متغير صغير ومركّز وقابل لاختبار الوحدة وحده | يجب أن تناسب الواجهة كل متغير، فقد تصبح عريضة جدًا أو مبهمة جدًا |
| يمكن تبديل السلوك وقت التشغيل وتركيبه مع كائنات أخرى | البيانات الممررة إلى استراتيجيات لا تحتاجها، أو الاستراتيجيات التي تمد يدها عائدة إلى السياق، تضيف ترابطًا |
| تستخدم اختبارات السياق كائنات مزيّفة بسيطة بدلًا من تبعيات حقيقية | يجعل اللاتوجيه «اذهب إلى التعريف» يهبط على واجهة بدلًا من الشيفرة التي تعمل |

التوتر المحوري بين المرونة والمباشرة. تُظهر جملة `switch` كل قاعدة في شاشة واحدة، وهذا لطيف حين توجد ثلاث قواعد مستقرة ومؤلم حين توجد اثنتا عشرة تملكها أربعة فرق. وتقايض الاستراتيجية ذلك المكان المقروء الواحد بأماكن صغيرة معزولة كثيرة بينها خط فصل نظيف. أجرِ المقايضة حين يكون التغيير حقيقيًا ومتكررًا، وأبقِ الواجهة ضيقة بقدر ما يسمح به أصعب المتغيرات، وضع منطق الاختيار في مكان واحد واضح حتى يظل القرّاء قادرين على معرفة أي استراتيجية تعمل.

## ملاحظات التنفيذ

- **قرّر كيف تتدفق البيانات.** إما أن يمرر السياق البيانات التي يحتاجها كل استدعاء (بسيط ومنفصل، لكن التوقيع يجب أن يناسب كل متغير)، أو يمرر نفسه حتى تسحب الاستراتيجيات البيانات (مرن، لكنه يربط الاستراتيجيات بالسياق). فضّل تمرير البيانات؛ ولا تلجأ إلى الثاني إلا حين تحتاج المتغيرات إلى مجموعات فرعية مختلفة جدًا.
- **فضّل الدوال للاستراتيجيات عديمة الحالة ذات الطريقة الواحدة.** `type Comparator = (a, b) => number` استراتيجية بلا مراسم. وانتقل إلى الأصناف أو الكائنات حين تحتاج الاستراتيجية إلى تهيئة، أو عدة طرق، أو هوية (مثل `id` أعلاه).
- **اجعل الاستراتيجية اختيارية حين توجد قيمة افتراضية معقولة.** السياق ذو الاستراتيجية الافتراضية سهل الاستخدام ويظل مفتوحًا للاستبدال. وكثيرًا ما تزيل استراتيجية [الكائن الفارغ](../الكائن-الفارغ/) (مثل «لا خصم») فحصًا للقيمة الفارغة.
- **أبقِ الاختيار في مكان واحد.** ينبغي أن يملك سجلٌّ من نوع `Map`، أو مصنع، أو حاوية حقن التبعية لديك، الربط من التهيئة إلى الاستراتيجية. وإن وجدت `instanceof FlatRateShipping` في السياق، فقد تسرّب التجريد.
- **استخدم نظام الأنواع لإبقاء المجموعة مغلقة أو مفتوحة عن قصد.** إذا كانت المتغيرات مجموعة مغلقة تملكها، فاتحاد من السلاسل الحرفية مع `Record<ShippingMethodId, ShippingStrategy>` يجعل المترجم ينبّه إلى استراتيجية ناقصة. وإن كان ينبغي لشيفرة خارجية إضافة متغيرات، فاكشف الواجهة ودالة تسجيل بدلًا من ذلك.
- **يمكن مشاركة الاستراتيجيات عديمة الحالة.** تستطيع نسخة واحدة خدمة كل سياق وكل طلب. أما الاستراتيجيات ذات الحالة القابلة للتغيير فيجب ألا تُشارَك بين الطلبات المتزامنة.
- **اختبر الجانبين.** اختبر كل استراتيجية ملموسة وحدةً خالصة، واختبر السياق باستراتيجية مزيّفة، واحتفظ باختبار تكامل واحد يشغّل الربط الحقيقي.
- **الوصول بإعادة الهيكلة.** نادرًا ما تحتاج إلى البدء بالاستراتيجية. تصف [استبدال المنطق الشرطي باستراتيجية](../استبدال-المنطق-الشرطي-باستراتيجية/) و[استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/) الطريق الآمن التدريجي من `switch` إلى النمط.

## استخدامات معروفة

- يأخذ `Array.prototype.sort` في JavaScript و`Collections.sort` في Java دالة مقارنة أو `Comparator`، وهي أكثر الاستراتيجيات استخدامًا في الممارسة.
- تقبل مجموعات .NET تطبيقات `IComparer<T>` و`IEqualityComparer<T>` لتغيير الترتيب والتساوي.
- يسمّي Passport.js، البرمجية الوسيطة للمصادقة في Node.js، آليات المصادقة لديه «استراتيجيات» ويحمّل واحدة لكل مزوّد (كلمة مرور محلية، وOAuth، وSAML، وهكذا).
- يأخذ `java.util.concurrent.ThreadPoolExecutor` في Java معالج `RejectedExecutionHandler` يقرر ما يحدث حين يتشبّع المجمّع.
- تفوّض حاويات Java AWT وSwing وضع المكوّنات إلى `LayoutManager`، وهو استراتيجية للتخطيط.
- يستشهد كتاب Design Patterns باستراتيجيات تقسيم الأسطر في مجموعتي أدوات ET++ وInterViews مثالًا محفّزًا.

## أنماط ذات صلة

- [الحالة](../الحالة/): البنية نفسها، لكن الكائن يبدّل سلوكه بنفسه مع تغير حالته؛ أما مع الاستراتيجية، فيختار العميل.
- [طريقة القالب](../طريقة-القالب/): تغيّر جزءًا من خوارزمية عبر الوراثة؛ أما الاستراتيجية فتغيّر الخوارزمية كلها عبر التركيب.
- [الأمر](../الأمر/): يغلّف السلوك في كائن أيضًا، لكن لطلب إجراء لاحقًا، أو وضعه في طابور، أو التراجع عنه، لا للاختيار بين خوارزميات.
- [المزخرف](../المزخرف/): يغيّر «جلد» الكائن بتغليفه؛ أما الاستراتيجية فتغيّر «أحشاءه» باستبدال جزء داخلي (وهي مقارنة كتاب Design Patterns نفسه).
- [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/): الاستراتيجية من أكثر الطرق مباشرة لإبقاء الوحدة مفتوحة للتوسيع ومغلقة للتعديل.
- [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/): مبدأ التصميم الذي تضعه الاستراتيجية موضع التطبيق.
- [استبدال المنطق الشرطي باستراتيجية](../استبدال-المنطق-الشرطي-باستراتيجية/): إعادة الهيكلة التي تُدخل النمط في شيفرة موجودة.
- [الدالة عالية الرتبة](../الدالة-عالية-الرتبة/): الشكل الوظيفي للاستراتيجية، حيث الخوارزمية مجرد وسيطة دالة.

## المراجع وقراءات إضافية

- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. المدخل الأصلي للاستراتيجية في الفهرس.
- Eric Freeman وElisabeth Robson، *Head First Design Patterns*، الطبعة الثانية، O'Reilly Media، 2020. يقدّم الفصل الأول أنماط التصميم عبر الاستراتيجية.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. انظر «Replace Conditional with Polymorphism». <https://martinfowler.com/books/refactoring.html>
- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. انظر «Replace Conditional Logic with Strategy».
- Joshua Bloch، *Effective Java*، الطبعة الثانية، Addison-Wesley، 2008، البند 21، «Use function objects to represent strategies».
- Peter Norvig، «Design Patterns in Dynamic Languages»، 1996. يبيّن كيف تجعل الدوال من الدرجة الأولى أنماطًا كثيرة، منها الاستراتيجية، شبه خفية. <https://norvig.com/design-patterns/>
- Refactoring.Guru، «Strategy». <https://refactoring.guru/design-patterns/strategy>
- ويكيبيديا، «Strategy pattern». <https://en.wikipedia.org/wiki/Strategy_pattern>
