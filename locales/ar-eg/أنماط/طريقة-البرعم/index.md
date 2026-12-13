---
title: طريقة البرعم
slug: طريقة-البرعم
category: testing
kind: pattern
summary: اكتب السلوك الجديد دالةً جديدة مختبرة بالكامل واستدعها من الكود الموروث غير المختبر، بدلًا من مزج المنطق الجديد في الدالة القديمة.
aliases:
  - طريقة البرعم
  - صنف البرعم
  - دالة البرعم
  - Sprout Method
  - Sprout Class
tags:
  - legacy-code
  - testability
  - refactoring
  - unit-testing
related:
  - طريقة-الالتفاف
  - نقطة-الفصل
  - اختبار-التوصيف
  - استخراج-دالة
  - استخراج-صنف
  - الدالة-النقية
  - التطوير-الموجه-بالاختبار
  - قاعدة-الكشافة
---
# طريقة البرعم

## ملخص

حين يجب أن تضيف ميزة إلى دالة بلا اختبارات ولا تستطيع اختبارها بسهولة، اكتب السلوك الجديد دالةً منفصلة، وطوّر تلك الدالة بالاختبارات، وأدرج استدعاءً واحدًا لها من الكود الموروث. يبقى الكود القديم غير مختبر، لكن كل ما أضفته مغطى. وحين لا يمكن حتى إنشاء الصنف المضيف في اختبار، أنبت صنفًا جديدًا كاملًا بدلًا من ذلك.

## أسماء أخرى

صنف البرعم (Sprout Class) هو الخطوة نفسها على مستوى الصنف. ويأتي الاثنان من كتاب Michael Feathers *Working Effectively with Legacy Code*، في فصل «I Don't Have Much Time and I Have to Change It».

## الغرض

إضافة سلوك جديد إلى كود موروث بحيث يكون الجزء الجديد نظيفًا، ومعزولًا، ومختبرًا، دون دفع كلفة وضع الدالة القديمة كاملة تحت الاختبار أولًا.

## المشكلة

لخدمة الطلبات لديك دالة `finalizeOrder` طولها 250 سطرًا. تتحقق من السلة، وتطبق العروض الترويجية، وتحجز المخزون، وتكتب ثلاثة جداول، وتنشر حدثًا، وترسل إيصالًا. كُتبت قبل سنوات، وبلا اختبارات، وبناء `OrderService` في اختبار يتطلب اتصال قاعدة بيانات، وعميل وسيط رسائل، وكائن ضبط بأربعين حقلًا.

يريد التسويق نقاط ولاء: نقطة لكل دولار كامل يُنفق على البنود المؤهلة، باستثناء بطاقات الهدايا، ونقاط مضاعفة لأعضاء الفئة الذهبية، ومكافأة 50 نقطة على أول طلب للعميل. التعديل الواضح إضافة عشرين سطرًا في منتصف `finalizeOrder`، مباشرة بعد تطبيق العروض، باستخدام المتغيرات المحلية الموجودة أصلًا في النطاق. ذلك التعديل سريع، ويتركك بقواعد أعمال جديدة مدفونة في دالة لا يستطيع أحد اختبارها. ولن يملك الشخص التالي الذي يلمس القاعدة طريقة لمعرفة هل قُصد استثناء بطاقات الهدايا أم استُثنيت عرضًا.

والبديل المسؤول، وضع `finalizeOrder` كاملة تحت الاختبار أولًا، قد يستغرق أيامًا. ولديك ظهيرة واحدة.

## السياق والقوى المؤثرة

- **الموعد النهائي حقيقي.** كسر كل اعتمادية للدالة المضيفة قبل تغييرها كثيرًا ما يكون عملًا أكثر من الميزة.
- **يستحق المنطق الجديد اختبارات.** قواعد الولاء جديدة، ومحددة، ومرجحة التغير؛ وهي بالضبط الكود الأحوج إلى الاختبارات.
- **المتغيرات المحلية مغرية.** للدالة القديمة أصلًا المجموع الفرعي، والعميل، والبنود في النطاق، ما يجذب الكود الجديد ليكون مضمنًا.
- **لا يزال الكود القديم غير مختبر.** أيًّا كان ما تفعله، يبقى موضع الاستدعاء في الدالة الموروثة غير محمي، فيجب أن يكون التعديل هناك ضئيلًا.
- **الأصناف والدوال الصغيرة أسهل نقلًا.** الكود المكتوب منفصلًا اليوم أسهل في إعادة الاستخدام أو النقل غدًا من الكود المتشابك مع مضيفه.

## الحل

عامل الميزة الجديدة وحدة كود منفصلة يصادف أن تُستدعى من مكان قديم.

1. حدد أين في الدالة الموروثة يجب أن يحدث السلوك الجديد.
2. قرر ما يحتاجه الكود الجديد مدخلًا وما يعيده. وفضّل القيم العادية الممررة معاملات على الوصول إلى حقول المضيف.
3. اكتب دالة جديدة بذلك التوقيع، باستخدام [التطوير الموجه بالاختبار](https://en.wikipedia.org/wiki/Test-driven_development) أو على الأقل اختبارات مكتوبة بجانبها. وإن أمكن أن تكون ساكنة أو [الدالة النقية](../الدالة-النقية/)، فاجعلها كذلك.
4. أدرج استدعاءً واحدًا للدالة الجديدة في الكود الموروث، ممررًا القيم التي تحتاجها ومستخدمًا نتيجتها.
5. اترك بقية الدالة الموروثة وشأنها الآن.

المشاركون:

- **الدالة المضيفة**: الدالة القائمة غير المختبرة التي تحتاج سلوكًا جديدًا.
- **البرعم**: الدالة (أو الصنف) الجديدة التي تحتوي كل المنطق الجديد، مختبرة وحدها.
- **موضع الاستدعاء**: السطر الوحيد في المضيف الذي يستدعي البرعم.

استخدم **صنف البرعم** حين لا يمكن إنشاء نسخة من الصنف المضيف في حاضنة اختبار إطلاقًا، فتكون حتى دالة جديدة عليه غير قابلة للاختبار. يذهب المنطق الجديد إلى صنف جديد صغير بمُنشئه الخاص، وينشئ المضيف نسخة منه أو يستقبلها. ويعترف Feathers بالكلفة: قد يبدو صنف البرعم غريبًا، حاملًا سلوكًا يمكن القول إنه ينتمي إلى المضيف. عامله خطوة نحو تصميم أفضل لا التصميم نفسه.

## البنية

```mermaid
flowchart TD
    Host["finalizeOrder() (legacy, untested)"] -->|"one new line"| Sprout["calculateLoyaltyPoints() (new, tested)"]
    Tests["Unit tests"] --> Sprout
    Host --> Old1["validate, promotions, stock, persistence (unchanged)"]
```

تحتفظ الدالة المضيفة بخطواتها القديمة كما كانت بالضبط. والتغيير الوحيد داخلها استدعاء للبرعم واستخدام نتيجته. وتمرّن الاختبارات البرعم مباشرة، بأي مدخلات تشاء، ولا تحتاج أبدًا بناء المضيف.

## مثال

هذه الشريحة ذات الصلة من الدالة الموروثة قبل التغيير.

```typescript
// order-service.ts (before, abridged)
export class OrderService {
  constructor(private readonly db: Database, private readonly broker: BrokerClient, private readonly config: AppConfig) {}

  async finalizeOrder(cartId: string): Promise<string> {
    const cart = await this.db.carts.load(cartId);
    const customer = await this.db.customers.load(cart.customerId);
    // ...80 lines of validation and promotions...
    const orderId = await this.db.orders.insert({ cart, customer, totalCents: cart.totalCents });
    // ...60 lines of stock reservation and events...
    return orderId;
  }
}
```

أولًا، البرعم. لا يأخذ إلا بيانات عادية، فيمكن أن يكون دالة ساكنة بلا اعتماديات.

```typescript
// loyalty.ts
export type Tier = "standard" | "gold";

export interface PricedLine {
  sku: string;
  category: "merchandise" | "gift-card" | "shipping";
  lineTotalCents: number; // after promotions
}

export interface LoyaltyInput {
  lines: readonly PricedLine[];
  tier: Tier;
  isFirstOrder: boolean;
}

export const FIRST_ORDER_BONUS = 50;

export function calculateLoyaltyPoints({ lines, tier, isFirstOrder }: LoyaltyInput): number {
  const eligibleCents = lines
    .filter((line) => line.category === "merchandise")
    .reduce((sum, line) => sum + line.lineTotalCents, 0);
  const basePoints = Math.floor(eligibleCents / 100);
  const multiplier = tier === "gold" ? 2 : 1;
  return basePoints * multiplier + (isFirstOrder ? FIRST_ORDER_BONUS : 0);
}
```

ثم الاختبارات، المكتوبة قبل الدالة أو بجانبها. لا يلمس أيٌّ منها قاعدة بيانات.

```typescript
// loyalty.test.ts
import { describe, it, expect } from "vitest";
import { calculateLoyaltyPoints, FIRST_ORDER_BONUS, type PricedLine } from "./loyalty.js";

const shoes: PricedLine = { sku: "SHOE-42", category: "merchandise", lineTotalCents: 8_999 };
const giftCard: PricedLine = { sku: "GIFT-50", category: "gift-card", lineTotalCents: 5_000 };
const shipping: PricedLine = { sku: "SHIP-STD", category: "shipping", lineTotalCents: 599 };

describe("calculateLoyaltyPoints", () => {
  it("awards one point per whole dollar of merchandise", () => {
    expect(calculateLoyaltyPoints({ lines: [shoes], tier: "standard", isFirstOrder: false })).toBe(89);
  });

  it("ignores gift cards and shipping", () => {
    expect(calculateLoyaltyPoints({ lines: [shoes, giftCard, shipping], tier: "standard", isFirstOrder: false })).toBe(89);
  });

  it("doubles points for gold members but not the first-order bonus", () => {
    expect(calculateLoyaltyPoints({ lines: [shoes], tier: "gold", isFirstOrder: true })).toBe(178 + FIRST_ORDER_BONUS);
  });

  it("awards only the bonus on a first order of gift cards", () => {
    expect(calculateLoyaltyPoints({ lines: [giftCard], tier: "standard", isFirstOrder: true })).toBe(FIRST_ORDER_BONUS);
  });
});
```

وأخيرًا، التعديل على الدالة الموروثة: بضعة أسطر، كلها بسيطة بما يكفي للتحقق منها بالقراءة.

```typescript
// order-service.ts (after, abridged)
import { calculateLoyaltyPoints } from "./loyalty.js";

export class OrderService {
  constructor(private readonly db: Database, private readonly broker: BrokerClient, private readonly config: AppConfig) {}

  async finalizeOrder(cartId: string): Promise<string> {
    const cart = await this.db.carts.load(cartId);
    const customer = await this.db.customers.load(cart.customerId);
    // ...80 lines of validation and promotions, unchanged...
    const loyaltyPoints = calculateLoyaltyPoints({
      lines: cart.pricedLines,
      tier: customer.tier,
      isFirstOrder: customer.orderCount === 0,
    });
    const orderId = await this.db.orders.insert({ cart, customer, totalCents: cart.totalCents, loyaltyPoints });
    // ...60 lines of stock reservation and events, unchanged...
    return orderId;
  }
}
```

لاحظ الخيارات. يستقبل البرعم `isFirstOrder` قيمة منطقية بدلًا من `customer` كاملًا، فلا تعتمد القاعدة على شكل سجل العميل. وهو دالة على مستوى الوحدة لا دالة خاصة، لأن دالة خاصة على صنف غير قابل للاختبار ستكون غير قابلة للاختبار أيضًا؛ وهذه فكرة صنف البرعم في أخف صورها في TypeScript. والشيء الوحيد الذي بقي غير مختبر هو التوصيل: أن `finalizeOrder` تمرر البنود الصحيحة وتخزن النتيجة. أبقِ ذلك التوصيل مملًا، وغطّه لاحقًا بـ[اختبار التوصيف](../اختبار-التوصيف/) أو اختبار تكامل حين تفتح المضيف.

## متى تستخدمه

- تحتاج إضافة جزء سلوك متميز قابل للوصف (حساب، أو قاعدة تحقق، أو تحويل) إلى دالة غير مختبرة.
- سيستغرق وضع الدالة أو الصنف المضيف تحت الاختبار أطول بكثير من التغيير نفسه.
- يمكن التعبير عن السلوك الجديد بمدخلات ومخرجات يسهل تمريرها وإعادتها.
- تريد أن تكون القاعدة الجديدة قابلة لإعادة الاستخدام أو سهلة النقل حين يُعاد هيكلة الكود الموروث في النهاية.
- يمكن بناء الصنف المضيف في اختبار لكن الدالة متاهة: أنبت دالة. ولا يمكن بناء الصنف المضيف: أنبت صنفًا.

## متى لا تستخدمه

- للكود المضيف أصلًا اختبارات لائقة. حينها غيّره مباشرة، معيدًا الهيكلة أثناء ذلك.
- التغيير تعديل لسلوك قائم منسوج عبر الدالة (تغيير كيفية تراكب العروض الترويجية مثلًا)، لا إضافة. لا يستطيع الإنبات عزل قاعدة منتشرة عبر أسطر قديمة؛ الجأ إلى [اختبار التوصيف](../اختبار-التوصيف/) وإعادة الهيكلة الحذرة.
- يجب أن يحدث السلوك الجديد قبل دالة قائمة كاملة أو بعدها. تلائم [طريقة الالتفاف](../طريقة-الالتفاف/) تلك الحالة أفضل.
- سيحتاج البرعم دزينة معاملات من حالة المضيف. هذه علامة أنك تقطع في المكان الخطأ؛ ابحث عن قطعة أصغر أو [نقطة الفصل](../نقطة-الفصل/) أفضل.
- ذريعةً لعدم تحسين المضيف أبدًا. الإنبات إلى الأبد ينتج حلقة مرتبة من الدوال المختبرة حول نواة غير مختبرة متنامية باستمرار.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| المنطق الجديد مختبر بالكامل منذ اليوم الأول | تبقى الدالة المضيفة غير مختبرة ولا تزال خطرة |
| فصل واضح بين الكود القديم والجديد | يتوزع السلوك عبر أماكن، ما قد يجعل التدفق الكلي أصعب متابعة |
| تعديل صغير جدًا قابل للمراجعة على الدالة الموروثة | موضع الاستدعاء نفسه (أي القيم تُمرر) غير متحقق منه |
| يميل الكود الجديد إلى الخروج دوالَّ نقية صغيرة، سهلة إعادة الاستخدام | قد تبدو أصناف البرعم خيارات تصميم غريبة حتى يُعاد هيكلة المضيف |
| يدعك تلتزم بموعد نهائي دون الإضافة إلى الكتلة غير المختبرة | يسهل التوقف هنا وعدم سداد دين الكود الموروث أبدًا |

التوتر المحوري بين الأمان الآن والتصميم لاحقًا. يعطيك الإنبات إجابة صادقة على «هل القاعدة الجديدة صحيحة؟» اليوم، ويؤجل سؤال «هل الدالة القديمة صحيحة؟». وذلك التأجيل لا بأس به، بل حكيم، تحت ضغط الوقت، ما دمت تعامل كل برعم موطئ قدم. وحين يتوفر لك الوقت، تكون البراعم التي أنشأتها نقاط بداية طبيعية لـ[استخراج دالة](../استخراج-دالة/) و[استخراج صنف](../استخراج-صنف/) على المضيف.

## ملاحظات التنفيذ

- **مرر القيم، لا المضيف.** إن أخذ البرعم `this` أو كائن المضيف كاملًا، يرث عدم قابلية المضيف للاختبار. مرر الحقول المحددة التي يحتاجها.
- **أعد النتائج بدلًا من التعديل.** البرعم الذي يعيد قيمة أسهل اختبارًا من الذي يكتب في بنية ممررة بالمرجع.
- **سمِّه على قاعدة الأعمال.** تقول `calculateLoyaltyPoints` ما القاعدة؛ وتقول `processStep7` من أين قُطعت.
- **ضع البرعم حيث ينتمي، لا بجوار المضيف.** قاعدة الولاء تنتمي إلى وحدة الولاء، حتى لو لم تستدعها اليوم إلا خدمة الطلبات.
- **راجع موضع الاستدعاء بعناية إضافية.** هو التغيير الوحيد غير المحمي. اعمل عليه بالمزاوجة أو اجعل أحدهم يقرؤه ببطء.
- **يتلاءم الإنبات مع [التطوير الموجه بالاختبار](../التطوير-الموجه-بالاختبار/).** البرعم كود جديد بمدخلات واضحة، أسهل مكان ممكن لكتابة الاختبار أولًا.

## استخدامات معروفة

- يقدم Feathers طريقة البرعم وصنف البرعم اثنتين من التقنيات الأساسية الأربع لتغيير الكود تحت ضغط الوقت، إلى جانب طريقة الالتفاف وصنف الالتفاف.
- تُستخدم تمرينة إعادة الهيكلة Gilded Rose، التي تصونها Emily Bache بلغات كثيرة، عادةً للتدرب على هذا: كثيرًا ما يُنبت متطلب «Conjured items» قبل إعادة هيكلة بقية الكود.

## أنماط ذات صلة

- [طريقة الالتفاف](../طريقة-الالتفاف/): التقنية المرافقة لإضافة سلوك قبل دالة قائمة أو بعدها بدلًا من منتصفها.
- [نقطة الفصل](../نقطة-الفصل/): ما تنشئه حين تحتاج اختبار المضيف نفسه، لا الكود الجديد فقط.
- [اختبار التوصيف](../اختبار-التوصيف/): يثبّت السلوك الحالي للمضيف حين تعيد هيكلته لاحقًا.
- [استخراج دالة](../استخراج-دالة/): إعادة الهيكلة التي تنقل الكود القائم خارج دالة؛ وتنقل طريقة البرعم الكود الجديد خارجها قبل أن يدخلها أصلًا.
- [استخراج صنف](../استخراج-صنف/): حيث ينتهي صنف البرعم كثيرًا بعد إعادة هيكلة المضيف.
- [الدالة النقية](../الدالة-النقية/): الشكل المثالي للبرعم.
- [قاعدة الكشافة](../قاعدة-الكشافة/): الإنبات طريقة لترك الكود أفضل قليلًا مما وجدته دون إعادة كتابة خطرة.

## المراجع وقراءات إضافية

- Michael C. Feathers، *Working Effectively with Legacy Code*، Prentice Hall، 2004. الفصل 6، «I Don't Have Much Time and I Have to Change It». <https://www.informit.com/store/working-effectively-with-legacy-code-9780131177055>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. <https://martinfowler.com/books/refactoring.html>
- Kent Beck، *Test-Driven Development: By Example*، Addison-Wesley، 2002.
- Emily Bache، Gilded Rose Refactoring Kata. <https://github.com/emilybache/GildedRose-Refactoring-Kata>
- Nicolas Carlo، «The key points of Working Effectively with Legacy Code»، Understand Legacy Code. <https://understandlegacycode.com/blog/key-points-of-working-effectively-with-legacy-code/>
- ويكيبيديا، «Legacy code». <https://en.wikipedia.org/wiki/Legacy_code>
