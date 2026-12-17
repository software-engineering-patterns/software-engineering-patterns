---
title: الدالة النقية
slug: الدالة-النقية
category: functional
kind: pattern
summary: دالة تعتمد نتيجتها على وسائطها فقط ولا تغيّر شيئًا خارجها، فيعطي المدخل نفسه دائمًا المخرج نفسه.
aliases:
  - الدالة النقية
  - الدالة الخالية من الآثار الجانبية
  - الحساب
  - Pure Function
  - Side-effect-free function
  - Calculation
tags:
  - functional-programming
  - referential-transparency
  - testability
  - side-effects
related:
  - نواة-وظيفية-غلاف-أمري
  - الكائن-غير-القابل-للتغيير
  - التذكّر
  - الدالة-عالية-الرتبة
  - تركيب-الدوال
  - المُختزِل
  - فصل-الأوامر-عن-الاستعلامات
  - البيانات-القابلة-للتغيير
---
# الدالة النقية

## ملخص

تحسب الدالة النقية نتيجتها من وسائطها ولا شيء غيرها، وليس لها أثر ملحوظ على العالم أثناء ذلك: لا كتابات إلى حالة مشتركة، ولا إدخال وإخراج، ولا تعديل لمدخلاتها. استدعها مرتين بالوسائط نفسها وتحصل على الجواب نفسه مرتين. وذلك الضمان الوحيد يجعل الدالة تافهة الاختبار، وآمنة التخزين المؤقت، وآمنة التشغيل بالتوازي، وسهلة الفهم بمعزل.

## أسماء أخرى

الدالة الخالية من الآثار الجانبية (side-effect-free function). ويسمي كتاب *Grokking Simplicity* لـEric Normand الدوال النقية «حسابات» (calculations)، مقابل «الأفعال» (actions، الشيفرة التي تعتمد نتيجتها على متى أو كم مرة تعمل) و«البيانات» (data) المجردة.

## الغرض

فصل الجزء من البرنامج الذي يقرر ما ينبغي أن يحدث عن الجزء الذي يجعله يحدث، حتى يمكن فهم الجزء المقرر، واختباره، وإعادة استخدامه بلا قاعدة بيانات، أو ساعة، أو شبكة، أو ترتيب استدعاءات معين.

## المشكلة

تأمل دالة تسعّر طلبًا لعمل قائم على الاشتراكات. تبدو غير مؤذية:

```typescript
async function priceOrder(order: Order): Promise<number> {
  const customer = await db.customers.find(order.customerId);
  let total = 0;
  for (const line of order.lines) {
    if (new Date().getMonth() === 11) line.unitPriceCents *= 0.9; // December sale
    total += line.unitPriceCents * line.quantity;
  }
  if (customer.loyaltyTier === "gold") total *= 0.95;
  metrics.increment("orders.priced");
  order.totalCents = Math.round(total);
  return order.totalCents;
}
```

قاعدة العمل (خصم ديسمبر، ثم خصم ولاء) نحو ثمانية أسطر. وكل ما عداها تشابك. تعتمد النتيجة على قاعدة البيانات، وعلى ساعة النظام، وعلى ما تركه المستدعي في `order.lines`. وتعدّل أسعار أسطر الطلب، فاستدعاؤها مرتين في ديسمبر يخصم مرتين. وتزيد مقياسًا، فتنفخ الإعادة لوحات معلوماتك. ولاختبار قاعدة ديسمبر تحتاج تجهيزة قاعدة بيانات، وطريقة لتزييف التاريخ، وبديلًا للمقاييس، ولا يزال الاختبار ينكسر لحظة يعيد أحد استخدام كائن الطلب.

حين يقول بلاغ علة «تم تحصيل مبالغ زائدة من العملاء الذهبيين في اليوم 31»، لا تستطيع الإجابة بقراءة الدالة. عليك إعادة بناء حالة العالم في ذلك الوقت.

## السياق والقوى المؤثرة

- **يجب أن تكون للبرامج آثار.** النظام الذي لا يقرأ شيئًا ولا يكتب شيئًا عديم الفائدة. والهدف وضع الآثار في مكانها، لا إلغاؤها.
- **قواعد العمل تتغير أكثر من غيرها.** منطق التسعير، والأهلية، والجدولة هو حيث تقع معظم التعديلات ومعظم العلل، فتلك الشيفرة تستفيد أكثر من سهولة الاختبار.
- **المدخلات المخفية تهزم التفكير.** الدالة التي تقرأ الساعة، أو متغيرًا عامًا، أو كائنًا مفردًا لها مدخلات أكثر مما يعترف به توقيعها.
- **المخرجات المخفية تهزم إعادة الاستخدام.** الدالة التي تعدّل وسائطها أو تكتب إلى سجل لا يمكن استدعاؤها تخمينيًا، أو مرتين، أو بالتوازي بلا عواقب.
- **يضاعف التزامن كلفة الحالة المشتركة.** الشيفرة التي لا تلمس شيئًا مشتركًا لا تحتاج أقفالًا.
- **للنسخ ثمن.** تجنب التعديل يعني بناء قيم جديدة، وهذا يكلف تخصيص ذاكرة، وفي الحلقات الساخنة، وقتًا قابلًا للقياس.

## الحل

اكتب منطق القرار دوالَّ تحقق قاعدتين:

1. **الحتمية.** تعتمد القيمة المُرجعة على الوسائط فقط. لا قراءة للمتغيرات العامة، أو حالة الوحدة القابلة للتغيير، أو الساعة، أو مولدات الأعداد العشوائية، أو متغيرات البيئة، أو الإدخال والإخراج.
2. **لا آثار جانبية.** لا تغيّر الدالة شيئًا ملحوظًا خارج متغيراتها المحلية: لا تعدّل وسائطها، ولا تكتب ملفات، ولا ترسل طلبات، ولا تسجّل، ولا ترمي استثناءات تعتمد على حالة مخفية.

الدالة التي تحقق القاعدتين [شفافة مرجعيًا](https://en.wikipedia.org/wiki/Referential_transparency): تستطيع استبدال أي استدعاء بنتيجته دون تغيير معنى البرنامج. وتلك الخاصية ما يتيح لك تخزينها مؤقتًا ([التذكّر](../التذكّر/))، أو إعادة ترتيبها، أو تشغيلها على خيط آخر، أو حذف استدعاء نتيجته غير مستخدمة.

المشاركون:

- **دوال النواة النقية**: الحسابات، تتلقى كل ما تحتاجه وسائطَ وتُرجع قيمًا جديدة.
- **المدخلات قيمًا**: البيانات الممررة، ويُفضل أن تكون غير قابلة للتغيير (انظر [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/))، بما فيها الأشياء التي كانت مخفية، مثل «الآن» أو بذرة عشوائية.
- **الغلاف غير النقي**: الشيفرة الخارجية الرقيقة التي تجمع المدخلات (الاستعلامات، وقراءات الساعة، والطلبات)، وتستدعي النواة النقية، وتؤدي الآثار الناتجة. وسمّى Gary Bernhardt هذا الترتيب [نواة وظيفية، غلاف أمري](../نواة-وظيفية-غلاف-أمري/).

النقاء خاصية لما يستطيع المستدعي ملاحظته. قد تستخدم الدالة مصفوفة محلية قابلة للتغيير أو حلقة `for` داخليًا وتبقى نقية، ما دام لا شيء في الخارج يستطيع التمييز.

## البنية

```mermaid
flowchart LR
    subgraph Shell["Impure shell"]
        A[Load customer and order] --> B[Read clock]
        E[Save priced order] --> F[Emit metric]
    end
    subgraph Core["Pure core"]
        C["priceOrder(order, customer, now)"]
    end
    B --> C
    A --> C
    C -- "PricedOrder (new value)" --> E
```

يؤدي الغلاف كل القراءة أولًا، ويسلّم قيمًا عادية للدالة النقية، ويتلقى قيمة جديدة عائدة، ثم يؤدي كل الكتابة. وتحمل الأسهم الداخلة إلى النواة كل مدخل يحتاجه الحساب، بما فيه الوقت. ولا شيء داخل النواة يشير إلى الخارج سوى قيمتها المُرجعة.

## مثال

تصبح قواعد التسعير مجموعة دوال نقية صغيرة تأخذ وسيطًا `now` بدلًا من استدعاء `new Date()` وتُرجع طلبًا مسعّرًا جديدًا بدلًا من تعديل المدخل.

```typescript
type LoyaltyTier = "none" | "silver" | "gold";

interface OrderLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
}

interface Order {
  readonly id: string;
  readonly customerId: string;
  readonly lines: readonly OrderLine[];
}

interface Customer {
  readonly id: string;
  readonly loyaltyTier: LoyaltyTier;
}

interface PricedLine extends OrderLine {
  readonly discountedUnitCents: number;
  readonly lineTotalCents: number;
}

interface PricedOrder {
  readonly orderId: string;
  readonly lines: readonly PricedLine[];
  readonly subtotalCents: number;
  readonly loyaltyDiscountCents: number;
  readonly totalCents: number;
}

const LOYALTY_RATE: Readonly<Record<LoyaltyTier, number>> = { none: 0, silver: 0.02, gold: 0.05 };

export function seasonalRate(now: Date): number {
  return now.getUTCMonth() === 11 ? 0.1 : 0;
}

export function priceLine(line: OrderLine, seasonal: number): PricedLine {
  const discountedUnitCents = Math.round(line.unitPriceCents * (1 - seasonal));
  return { ...line, discountedUnitCents, lineTotalCents: discountedUnitCents * line.quantity };
}

export function priceOrder(order: Order, customer: Customer, now: Date): PricedOrder {
  const seasonal = seasonalRate(now);
  const lines = order.lines.map((line) => priceLine(line, seasonal));
  const subtotalCents = lines.reduce((sum, l) => sum + l.lineTotalCents, 0);
  const loyaltyDiscountCents = Math.round(subtotalCents * LOYALTY_RATE[customer.loyaltyTier]);
  return {
    orderId: order.id,
    lines,
    subtotalCents,
    loyaltyDiscountCents,
    totalCents: subtotalCents - loyaltyDiscountCents,
  };
}
```

`LOYALTY_RATE` ثابت على مستوى الوحدة، وهذا مقبول: النقاء يمنع الاعتماد على حالة قد تتغير، لا على قيم ثابتة. ويملك الغلاف كل أثر ويشغّلها بترتيب واضح:

```typescript
interface Deps {
  loadOrder(id: string): Promise<Order>;
  loadCustomer(id: string): Promise<Customer>;
  savePricing(priced: PricedOrder): Promise<void>;
  clock(): Date;
  metrics: { increment(name: string): void };
}

export async function handlePriceOrder(orderId: string, deps: Deps): Promise<PricedOrder> {
  const order = await deps.loadOrder(orderId);
  const customer = await deps.loadCustomer(order.customerId);
  const priced = priceOrder(order, customer, deps.clock()); // the only line with business rules
  await deps.savePricing(priced);
  deps.metrics.increment("orders.priced");
  return priced;
}
```

لا يحتاج اختبار القواعد الآن تجهيزات، أو تزييفات، أو شيفرة لاتزامنية. جدول مدخلات ومخرجات متوقعة هو الاختبار كله:

```typescript
import assert from "node:assert/strict";

const order: Order = {
  id: "ord-1001",
  customerId: "cus-7",
  lines: [
    { sku: "TEA-OOLONG", quantity: 2, unitPriceCents: 1_250 },
    { sku: "MUG-STONE", quantity: 1, unitPriceCents: 1_800 },
  ],
};
const gold: Customer = { id: "cus-7", loyaltyTier: "gold" };

const december = priceOrder(order, gold, new Date("2026-12-31T23:00:00Z"));
assert.equal(december.subtotalCents, 3_870); // 1125*2 + 1620
assert.equal(december.loyaltyDiscountCents, 194);
assert.equal(december.totalCents, 3_676);

const june = priceOrder(order, gold, new Date("2026-06-15T12:00:00Z"));
assert.equal(june.totalCents, 4_085);

// Calling it again changes nothing: same inputs, same output, input untouched.
assert.deepEqual(priceOrder(order, gold, new Date("2026-06-15T12:00:00Z")), june);
assert.equal(order.lines[0].unitPriceCents, 1_250);
```

أصبح بلاغ علة «المبالغ الزائدة في اليوم 31» الآن اختبارًا من سطر واحد: مرر العميل، والطلب، والطابع الزمني من السجل. ولاحظ أيضًا أن الاختبار يكشف سؤالًا حقيقيًا أخفته الشيفرة القديمة: هل ينبغي أن يستخدم فحص ديسمبر UTC أم المنطقة الزمنية للعميل؟ لأن `now` وسيط صريح، يظهر القرار في التوقيع بدلًا من أن يُدفن في استدعاء `new Date()`.

## متى تستخدمه

- قواعد العمل: التسعير، والضرائب، والخصومات، والأهلية، والجدولة، والتوجيه، والتحقق، وفحوص الأذونات.
- تحويل البيانات: ربط حمولات الواجهات البرمجية بكائنات المجال، والتنسيق، والتحليل، والتجميع، وبناء التقارير.
- انتقالات الحالة، مثل [المُختزِل](../المُختزِل/) يحسب حالة التطبيق التالية من الحالة الحالية وحدث.
- أي شيء تريد تخزينه مؤقتًا، أو إعادته، أو تشغيله تخمينيًا، أو تشغيله بالتوازي.
- الشيفرة الصعبة الاختبار لأنها تقرأ الساعة، أو الأعداد العشوائية، أو التهيئة؛ مررها بدلًا من ذلك.
- رسم واجهة المستخدم في المكتبات التي تفترض النقاء، مثل مكونات React، التي يطلب توثيق React إبقاءها نقية.

## متى لا تستخدمه

- حين تكون المهمة هي الأثر نفسه: الكتابة إلى قاعدة بيانات، أو إرسال بريد، أو نشر رسالة. فتغليف مثل هذه الشيفرة في نقاء زائف لا يفعل سوى نقل الأثر إلى مكان أصعب رؤية. أبقها في الغلاف، صغيرة وواضحة.
- الحلقات الساخنة على بيانات كبيرة حيث يهيمن تخصيص مصفوفات أو كائنات جديدة في كل خطوة على وقت التشغيل ويثبت التنميط ذلك. فالتعديل المحلي المحتوى داخل دالة تبقى نقية عند حدها هو الحل الوسط الصحيح عادةً.
- شيفرة الربط الرقيقة بلا قرارات فيها. فتقسيم معالج من ثلاثة أسطر إلى جزء نقي وجزء غير نقي يضيف أسماء دون إضافة وضوح.
- حين يشوّه تمرير قيمة عبر طبقات كثيرة (ساعة، أو مسجّل) كل توقيع. احقن تبعية عند الغلاف، أو استخدم [الإغلاق](../الإغلاق/) أو [التطبيق الجزئي](../التطبيق-الجزئي/) لربطها مرة واحدة، بدلًا من تمريرها عبر عشرين دالة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| الاختبارات جداول مدخلات ومخرجات، بلا بدائل وهمية أو تجهيزات | يجب أن تصبح المدخلات المخفية (الوقت، والتهيئة، والعشوائية) معاملات صريحة |
| آمنة التخزين المؤقت، والإعادة، وإعادة الترتيب، والتوازي | بناء قيم جديدة بدلًا من التعديل يكلف تخصيصات |
| تتكرر العلل من المدخلات المسجلة وحدها | يتطلب انضباطًا: `console.log` شارد واحد أو قراءة عامة تكسر الضمان، ولن تخبرك TypeScript |
| سهلة التركيب في دوال أكبر بسلوك متوقع | دفع الآثار إلى الحواف قد يعني إعادة هيكلة الشيفرة الموجودة كثيرًا |
| يستطيع القراء فهم الدالة من توقيعها وجسمها وحدهما | تصبح التحديثات غير القابلة للتغيير المتداخلة بعمق مسهبة بلا مساعدات مثل [العدسة](../العدسة/) |

التوتر المحوري بين الصدق والراحة. قراءة `new Date()` أو تهيئة عامة في عمق دالة مريحة: سطر واحد، بلا تمديدات. وجعل تلك المدخلات صريحة صادق: يقول التوقيع الآن الحقيقة عما تعتمد عليه الدالة، ويدفع كل مستدعٍ كلفة صغيرة لتوفيرها. ادفع تلك الكلفة حيث تعيش القواعد، لأن هناك ستصحح العلل، ودع الغلاف الخارجي يبقى غير نقي علنًا.

## ملاحظات التنفيذ

- **لا تفرض TypeScript النقاء.** استخدم خصائص `readonly` و`ReadonlyArray` لجعل التعديل العرضي خطأ ترجمة، وقواعد الفحص (مثلًا قواعد ESLint ضد إعادة إسناد المعاملات) لالتقاط الباقي.
- **يختبئ عدم النقاء المخفي في الاستدعاءات العادية.** `Date.now()` و`Math.random()` و`crypto.randomUUID()` و`process.env` و`Array.prototype.sort` (الذي يرتب في المكان) وقراءة متغير وحدة قابل للتغيير كلها تكسر النقاء. فضّل `toSorted` و`toReversed` ونسخ الانتشار.
- **الاستثناءات منطقة رمادية.** رمي خطأ برمجي (حالة مستحيلة) مقبول عادةً. وللإخفاقات المتوقعة، إرجاع قيمة مثل [نوع النتيجة](../نوع-النتيجة/) يبقي نتيجة الدالة مرئية في نوعها.
- **التسجيل أثر.** إن احتجت تشخيصات من دالة نقية، فأرجعها جزءًا من النتيجة، أو سجّل في الغلاف قبل الاستدعاء وبعده.
- **النقاء متعلق بالملاحظة.** ذواكر التخزين المؤقت الداخلية والمجمّعات المحلية القابلة للتغيير مقبولة حين لا يستطيع أي مستدعٍ ملاحظتها.
- **تقترن الدوال النقية بـ[فصل الأوامر عن الاستعلامات](../فصل-الأوامر-عن-الاستعلامات/).** الاستعلامات التي تُرجع قيمًا دون تغيير الحالة مرشحة طبيعية للنقاء؛ والأوامر مكانها الغلاف.
- **اختبر بالخصائص.** لأن الدوال النقية حتمية، تستطيع أدوات الاختبار القائم على الخصائص استدعاءها آلاف المرات بمدخلات مولّدة وفحص ثوابت مثل «المجموع لا يكون سالبًا أبدًا».

## استخدامات معروفة

- تفرض Haskell النقاء في نظام الأنواع: يجب أن تقول الدوال التي تؤدي إدخالًا وإخراجًا ذلك في نوعها عبر النوع `IO`.
- يتطلب Redux أن تكون المختزلات دوالَّ نقية للحالة السابقة وفعل؛ وتنص صفحة «Three Principles» على ذلك صراحة.
- تطلب React أن تكون المكونات والدوال الممررة لمحدّثي الحالة نقية، ويستدعي Strict Mode فيها بعضها مرتين في التطوير لإظهار عدم النقاء.
- تجعل Elm كل دالة نقية وتدفع الآثار إلى أوامر واشتراكات تعالجها بيئة التشغيل.
- تعتمد أنظمة البناء مثل Bazel على أفعال بناء حتمية ومحكمة حتى تستطيع تخزين المخرجات مؤقتًا وإعادة استخدامها.

## أنماط ذات صلة

- [نواة وظيفية، غلاف أمري](../نواة-وظيفية-غلاف-أمري/): المعمارية التي تبقي الدوال النقية في الوسط والآثار عند الحافة.
- [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/): تجعل المدخلات غير القابلة للتغيير من الصعب على الدالة تعديل ما أُعطيته.
- [التذكّر](../التذكّر/): آمن للدوال النقية فقط، لأنه يفترض أن المدخل نفسه يعطي المخرج نفسه.
- [الدالة عالية الرتبة](../الدالة-عالية-الرتبة/): تبقى الدوال عالية الرتبة النقية مثل `map` نقية فقط حين تكون الدوال الممررة إليها كذلك.
- [تركيب الدوال](../تركيب-الدوال/): تركيب الدوال النقية يعطي دالة نقية يتبع سلوكها من أجزائها.
- [المُختزِل](../المُختزِل/): دالة نقية تحسب الحالة التالية من الحالية.
- [فصل الأوامر عن الاستعلامات](../فصل-الأوامر-عن-الاستعلامات/): القريب الكائني التوجه الذي يفصل السؤال عن التغيير.
- [البيانات القابلة للتغيير](../البيانات-القابلة-للتغيير/): رائحة الشيفرة التي تساعد الدوال النقية في إزالتها.

## المراجع وقراءات إضافية

- ويكيبيديا، «Pure function». <https://en.wikipedia.org/wiki/Pure_function>
- ويكيبيديا، «Side effect (computer science)». <https://en.wikipedia.org/wiki/Side_effect_(computer_science)>
- Eric Normand، *Grokking Simplicity: Taming Complex Software with Functional Thinking*، Manning، 2021. ينظم الشيفرة في أفعال، وحسابات، وبيانات. <https://www.manning.com/books/grokking-simplicity>
- John Hughes، «Why Functional Programming Matters»، *The Computer Journal* 32(2)، 1989. <https://doi.org/10.1093/comjnl/32.2.98>
- Harold Abelson وGerald Jay Sussman مع Julie Sussman، *Structure and Interpretation of Computer Programs*، الطبعة الثانية، MIT Press، 1996. يناقش الفصل 3 ما يكلفه الإسناد والحالة المحلية في التفكير.
- Gary Bernhardt، «Boundaries»، محاضرة، 2012. يقدم النواة الوظيفية والغلاف الأمري. <https://www.destroyallsoftware.com/talks/boundaries>
- Scott Wlaschin، *Domain Modeling Made Functional*، Pragmatic Bookshelf، 2018. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- توثيق React، «Keeping Components Pure». <https://react.dev/learn/keeping-components-pure>
- توثيق Redux، «Three Principles». <https://redux.js.org/understanding/thinking-in-redux/three-principles>
- Brian Lonsdorf، *Professor Frisby's Mostly Adequate Guide to Functional Programming*، الفصل 3، «Pure Happiness with Pure Functions». <https://github.com/MostlyAdequate/mostly-adequate-guide>
