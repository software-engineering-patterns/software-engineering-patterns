---
title: الموناد
slug: الموناد
category: functional
kind: pattern
summary: نوع بطريقة لتغليف قيمة عادية وعملية flatMap تسلسل الخطوات، حيث تتلقى كل خطوة النتيجة السابقة وتُرجع قيمة مغلفة جديدة، فيُعالج السياق (الإخفاق، أو الغياب، أو التسجيل، أو اللاتزامن، أو النتائج الكثيرة) مرة واحدة بدلًا من كل خطوة.
aliases:
  - الموناد
  - باني الحسابات
  - سير العمل
  - Monad
  - Computation builder
  - Workflow
tags:
  - functional-programming
  - type-classes
  - effects
  - composition
related:
  - الدالّي
  - الدالّي-التطبيقي
  - المونويد
  - نوع-الخيار
  - نوع-النتيجة
  - البرمجة-الموجهة-بالسكك
  - المستقبل-والوعد
  - الموناد-الحر
---
# الموناد

## ملخص

الموناد نوع `M<A>` بعمليتين: تضع `of` قيمة عادية في السياق، وتشغّل `flatMap` (وتُسمى أيضًا `bind` أو `chain` أو `andThen` أو `then` أو `>>=`) خطوة تأخذ القيمة الحالية وتُرجع `M<B>` جديدًا. تتولى `flatMap` ما يعنيه السياق، مثل التوقف عند الإخفاق، أو التخطي عند الغياب، أو الإلحاق بسجل، أو انتظار نتيجة لاتزامنية، أو تجربة كل تركيبة، فيمكن كتابة كل خطوة كأن السياق غير موجود. والوعود مع `await`، و`Array.prototype.flatMap`، والتسلسل الاختياري كلها أقارب قريبون تستخدمهم أصلًا.

## أسماء أخرى

باني الحسابات (computation builder، مصطلح F# للصياغة التي تستهلك المونادات)، وسير العمل (workflow). وصيغة `do` في Haskell، واستيعابات `for` في Scala، وصياغة استعلامات LINQ في C#، و`async`/`await` في JavaScript كلها صياغة للتسلسل الموناديّ.

## الغرض

تسلسل حسابات ينتج كلٌّ منها قيمة في سياق ما، حيث تعتمد الخطوات اللاحقة على قيم السابقة، مع كتابة منطق معالجة السياق مرة واحدة بالضبط في `flatMap` بدلًا من تكراره بين كل زوج من الخطوات.

## المشكلة

خذ حاسبة أسعار متجر إلكتروني. تمر العربة بخصومات الأعضاء، ثم قسيمة، ثم ضريبة المبيعات. ويواصل خدمة العملاء السؤال عن سبب دفع العميل ما دفعه، فيريد العمل شرحًا مفصلًا في كل فاتورة: سطر واحد لكل تعديل، بالترتيب.

محاولة أولى طبيعية تمرر مصفوفة عبر كل خطوة يدويًا:

```typescript
function price(cart: Cart, trail: string[]): number {
  let cents = cart.subtotalCents;
  trail.push(`Subtotal: ${fmt(cents)}`);
  const discount = memberDiscount(cart.tier, cents);
  cents = discount.cents;
  if (discount.note) trail.push(discount.note);
  const coupon = applyCoupon(cart.couponCode, cents); // depends on the discounted amount
  cents = coupon.cents;
  if (coupon.note) trail.push(coupon.note);
  // ...and the same three lines again for tax, shipping, gift cards
  return cents;
}
```

تُرجع كل خطوة شيئين، مبلغًا وربما ملاحظة، وتفك شيفرة الربط بين الخطوات كليهما، وتمرر المبلغ، وتلحق الملاحظة. والربط متطابق في كل مرة وسهل الخطأ: انسَ `push` واحدًا ولن تشرح الفاتورة المجموع بعد الآن. وتعدّل الخطوات أيضًا مصفوفة مشتركة، فلا تستطيع اختبار شرح خطوة واحدة بمعزل أو إعادة استخدام خطوة بترتيب مختلف.

لاحظ أن كل خطوة تحتاج نتيجة الخطوة السابقة. ينطبق حد القسيمة على المبلغ بعد خصم العضو، وتنطبق الضريبة بعد القسيمة. وتلك التبعية ما يستبعد `map` [الدالّي](../الدالّي/) العادية (التي لا تستطيع إضافة ملاحظات) أو [الدالّي التطبيقي](../الدالّي-التطبيقي/) (الذي يجمع قيمًا مستقلة)، وهي بالضبط المهمة التي يؤديها الموناد.

## السياق والقوى المؤثرة

- **تعتمد الخطوات على نتائج سابقة.** لا يمكن حتى اختيار الخطوة التالية حتى تُعرف القيمة السابقة.
- **تحمل كل خطوة سياقًا إضافيًا.** ملاحظة، أو إخفاقًا محتملًا، أو غيابًا محتملًا، أو قيمة لاتزامنية معلقة، أو مجموعة بدائل.
- **الربط بين الخطوات دائمًا نفسه.** فك، وفحص السياق أو دمجه، وتمرير القيمة.
- **ينبغي أن تبقى الخطوات صغيرة ونقية.** الخطوة التي تُرجع سياقها بدلًا من تعديل حالة مشتركة تافهة الاختبار وإعادة الترتيب.
- **يريد القراء شيفرة خطية مستقيمة.** تحجب الاستدعاءات الراجعة أو الفحوص المتداخلة بعمق تدفق العمل.
- **للتجريد سمعة.** كلمة «موناد» تخيف الناس؛ ويجب أن يستحق النمط مكانه في شيفرة عادية.

## الحل

عرّف نوع غلاف `M<A>` ودالتين:

- `of<A>(a: A): M<A>` تغلّف قيمة بسياق فارغ: بلا ملاحظات، وبلا إخفاق، ومحلولة أصلًا.
- `flatMap<A, B>(ma: M<A>, f: (a: A) => M<B>): M<B>` تستخرج القيمة من `ma` (إن وُجدت)، وتمررها إلى `f`، وتدمج سياق `ma` مع سياق `M<B>` الذي أرجعته `f`.

يشرح اسم `flatMap` نفسه. تعيين خطوة تُرجع `M<B>` على `M<A>` يعطي `M<M<B>>` متداخلًا؛ ويدمج التسطيح طبقتي السياق في واحدة. وكل موناد دالّي، لأن `map(ma, f)` تساوي `flatMap(ma, a => of(f(a)))`.

ثلاثة قوانين تجعل السلاسل متوقعة:

1. **الهوية اليسرى.** `flatMap(of(a), f)` تساوي `f(a)`. التغليف ثم التسلسل لا يضيف شيئًا.
2. **الهوية اليمنى.** `flatMap(ma, of)` تساوي `ma`. تسلسل تغليف مجرد لا يغيّر شيئًا.
3. **التجميعية.** `flatMap(flatMap(ma, f), g)` تساوي `flatMap(ma, a => flatMap(f(a), g))`. تستطيع تجميع الخطوات في دوال مساعدة بأي طريقة تشاء.

المشاركون:

- **النوع الموناديّ** `M<A>`، الذي يقرن قيمة بسياقها.
- **`of`**، التغليف المحايد.
- **`flatMap`**، المكان الوحيد الذي يُدمج فيه السياق أو يُتصرف بناءً عليه.
- **الخطوات**، دوال عادية `A => M<B>` (تُسمى أحيانًا أسهم Kleisli)، تهتم كلٌّ منها بعملها فقط.

قدّم Eugenio Moggi المونادات طريقةً لنمذجة «مفاهيم الحساب» مثل الحالة، والاستثناءات، واللاحتمية في دلالات لغات البرمجة. ثم أظهر Philip Wadler كيف تُستخدم لهيكلة البرامج الوظيفية، وتبنتها Haskell للإدخال والإخراج. لا تحتاج أيًّا من تلك النظرية لاستخدام النمط؛ تحتاج `flatMap` والقوانين الثلاثة.

## البنية

```mermaid
flowchart LR
    S["of(subtotal)"] --> F1{"flatMap"}
    F1 -- "value" --> D["memberDiscount: number to M of number"]
    D --> F2{"flatMap"}
    F2 -- "value" --> C["coupon: number to M of number"]
    C --> F3{"flatMap"}
    F3 -- "value" --> T["salesTax: number to M of number"]
    T --> R["M of total, with merged context"]
```

السلسلة خط: تسلّم كل `flatMap` القيمة الحالية للخطوة التالية وتدمج السياق الذي تُرجعه تلك الخطوة. ولا ترى الخطوات السياق أبدًا، بل القيمة فقط. وما يعنيه «الدمج» خيار الموناد: ألحق الملاحظات (موناد الكاتب)، أو توقف عند أول خطأ ([نوع النتيجة](../نوع-النتيجة/))، أو توقف عند الغياب ([نوع الخيار](../نوع-الخيار/))، أو انتظر الإتمام ([المستقبل والوعد](../المستقبل-والوعد/))، أو جرّب كل بديل (المصفوفات).

## مثال

تستدعي مشكلة التسعير المشروح موناد كاتب: تحمل كل قيمة أثرًا من أسطر الشرح، وتصل `flatMap` الآثار. والوصل [المونويد](../المونويد/)، وهو بالضبط ما يحتاجه الكاتب.

```typescript
interface Explained<A> {
  readonly value: A;
  readonly trail: readonly string[];
}

const Explained = {
  of: <A>(value: A): Explained<A> => ({ value, trail: [] }),
  note: <A>(value: A, line: string): Explained<A> => ({ value, trail: [line] }),
  map: <A, B>(ea: Explained<A>, f: (a: A) => B): Explained<B> => ({ value: f(ea.value), trail: ea.trail }),
  flatMap: <A, B>(ea: Explained<A>, f: (a: A) => Explained<B>): Explained<B> => {
    const eb = f(ea.value);
    return { value: eb.value, trail: [...ea.trail, ...eb.trail] };
  },
};
```

كل خطوة تسعير دالة نقية صغيرة تُرجع مبلغًا وشرحها الخاص. لا تعرف أيٌّ منها عن الأخرى أو عن الأثر حتى الآن:

```typescript
type Tier = "standard" | "silver" | "gold";

interface Cart {
  subtotalCents: number;
  tier: Tier;
  couponCode?: string;
  shipToState: string;
}

const fmt = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const TAX_RATES: Record<string, number> = { CA: 0.0725, NY: 0.04, OR: 0 };
type Step = (cents: number) => Explained<number>;

const memberDiscount = (tier: Tier): Step => (cents) => {
  const rate = { standard: 0, silver: 0.05, gold: 0.1 }[tier];
  if (rate === 0) return Explained.of(cents);
  const off = Math.round(cents * rate);
  return Explained.note(cents - off, `${tier} member discount: -${fmt(off)}`);
};

const coupon = (code: string | undefined): Step => (cents) => {
  if (code !== "SAVE10") return Explained.of(cents);
  if (cents < 5_000) return Explained.note(cents, "Coupon SAVE10 not applied: needs $50.00 after discounts");
  return Explained.note(cents - 1_000, "Coupon SAVE10: -$10.00");
};

const salesTax = (state: string): Step => (cents) => {
  const rate = TAX_RATES[state] ?? 0;
  const tax = Math.round(cents * rate);
  return Explained.note(cents + tax, `Sales tax ${state} (${(rate * 100).toFixed(2)}%): +${fmt(tax)}`);
};
```

الحاسبة الآن قائمة خطوات مطوية معًا بـ`flatMap`. وإضافة الشحن أو بطاقات الهدايا تعني إضافة دالة واحدة إلى القائمة:

```typescript
function price(cart: Cart): Explained<number> {
  const steps: Step[] = [memberDiscount(cart.tier), coupon(cart.couponCode), salesTax(cart.shipToState)];
  const start = Explained.note(cart.subtotalCents, `Subtotal: ${fmt(cart.subtotalCents)}`);
  return steps.reduce(Explained.flatMap, start);
}

const invoice = price({ subtotalCents: 6_000, tier: "gold", couponCode: "SAVE10", shipToState: "CA" });
console.log(fmt(invoice.value)); // $47.19
console.log(invoice.trail.join("\n"));
// Subtotal: $60.00
// gold member discount: -$6.00
// Coupon SAVE10: -$10.00
// Sales tax CA (7.25%): +$3.19
```

رأت خطوة القسيمة 54.00$، لا 60.00$، لأن `flatMap` مررت لها المبلغ المخصوم. وتلك التبعية هي الجزء الموناديّ.

تعرف أصلًا مونادات أخرى بأشكالها. تسطّح المصفوفات نتائج «صفر أو أكثر»، وتسطّح الوعود نتائج «لاحقًا»، مع `await` صيغةَ do مدمجة:

```typescript
interface Order { id: string; lines: { sku: string; warehouse: string }[] }
interface Shipment { orderId: string; warehouse: string }
declare const orders: Order[];
declare function findCart(id: string): Promise<{ id: string; total: number }>;
declare function reserveStock(cart: { id: string }): Promise<{ reservationId: string }>;

// Array: each order becomes one shipment per warehouse.
const shipments: Shipment[] = orders.flatMap((order) =>
  [...new Set(order.lines.map((l) => l.warehouse))].map((warehouse) => ({ orderId: order.id, warehouse })),
);

// Promise: the second call needs the first call's result.
async function reserve(cartId: string) {
  const cart = await findCart(cartId);
  return reserveStock(cart);
}
```

أخيرًا، تصنع القوانين اختبارات وحدة جيدة لأي موناد تكتبه:

```typescript
import assert from "node:assert/strict";

const f: Step = memberDiscount("silver");
const g: Step = salesTax("NY");
const m = Explained.note(8_000, "Subtotal: $80.00");

assert.deepEqual(Explained.flatMap(Explained.of(8_000), f), f(8_000)); // left identity
assert.deepEqual(Explained.flatMap(m, Explained.of), m); // right identity
assert.deepEqual(
  Explained.flatMap(Explained.flatMap(m, f), g),
  Explained.flatMap(m, (x) => Explained.flatMap(f(x), g)),
); // associativity
```

## متى تستخدمه

- تسلسل خطوات تحتاج كلٌّ منها النتيجة السابقة، وقد تخفق كل خطوة، أو تغيب، أو تصدر ملاحظات، أو تعمل لاتزامنيًا.
- حين يظهر ربط الفك والفحص والتمرير نفسه بين خطوات كثيرة وتريده مكتوبًا مرة.
- حين تريد الخطوات دوالَّ نقية صغيرة يمكن اختبارها، وإعادة ترتيبها، وإعادة استخدامها في سير عمل أخرى.
- حين تقدم اللغة أو المكتبة صياغة موناديّة أصلًا (`async`/`await`، واستيعابات `for`، وLINQ، وصيغة `do`) وتريد أن تندمج أنواعك في العادات نفسها.
- حين تحتاج نمذجة الآثار قيمًا، مثلًا لوصف سير عمل أولًا وتشغيله لاحقًا، كما يفعل [الموناد الحر](../الموناد-الحر/) وأنظمة الآثار.

## متى لا تستخدمه

- حين تكون الخطوات مستقلة. استخدم [الدالّي التطبيقي](../الدالّي-التطبيقي/) حتى تستطيع جمع كل خطأ أو تشغيل العمل بالتزامن؛ فالسلسلة الموناديّة ستسلسل وتقصر الدائرة بلا سبب.
- حين لا تحوّل إلا قيمة مغلفة واحدة بدوال عادية. فـ`map` [الدالّي](../الدالّي/) أبسط.
- حين ستحتاج تكديس عدة مونادات (لاتزامن زائد إخفاق زائد تسجيل زائد تهيئة). تثقل محوّلات المونادات في TypeScript بسرعة؛ ومكتبة آثار أو شيفرة `async` عادية مع [نوع النتيجة](../نوع-النتيجة/) أوضح عادةً.
- حين لا يقرأ الفريق الأسلوب. فسلاسل `flatMap` المكتوبة يدويًا في قاعدة شيفرة مبنية حول الاستثناءات والحلقات قد تكلف ارتباكًا أكثر مما توفر.
- الحلقات الداخلية الحرجة للأداء، حيث يظهر تخصيص غلاف لكل خطوة في التنميط.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| معالجة السياق مكتوبة مرة، في `flatMap` | مفردات غير مألوفة وسمعة بالصعوبة |
| تصبح الخطوات دوالَّ صغيرة نقية قابلة للاختبار باستقلال | بلا صياغة لغوية، تصبح السلاسل الطويلة من الاستدعاءات الراجعة مزعجة |
| يُقرأ التسلسل التابع شيفرةً خطية مستقيمة بالصياغة المناسبة | لا تتركب المونادات المختلفة مباشرة؛ ويحتاج التكديس محوّلات أو نظام آثار |
| تسمح القوانين بإعادة هيكلة الخطوات وإعادة تجميعها بأمان | تتوقف المونادات قصيرة الدائرة عند أول خطأ، وهذا خاطئ للتحقق |
| نموذج ذهني واحد يغطي الإخفاق، والغياب، واللاتزامن، والتسجيل، والقوائم | لا تستطيع TypeScript التجريد فوق كل المونادات بلا ترميزات على مستوى الأنواع |

التوتر المحوري بين القوة وقابلية التوقع. تتيح `flatMap` لكل خطوة اختيار ما يحدث بعدها، ما يجعل المونادات الأكثر مرونة في عائلة الدالّي والملاءمة الطبيعية لسير العمل الحقيقي. والقوة نفسها تعني أن لا شيء يمكن معرفته عن سلسلة حتى تعمل: لا تراكم أخطاء، ولا توازي تلقائي، ولا فحص ساكن. استخدم مونادًا حيث تعتمد الخطوات حقًا على بعضها، وفضّل [الدالّي](../الدالّي/) أو [الدالّي التطبيقي](../الدالّي-التطبيقي/) الأبسط في كل مكان آخر.

## ملاحظات التنفيذ

- **سمّه بما يفهمه فريقك.** `andThen` أو `chain` أو `flatMap` تعمل أفضل في معظم قواعد الشيفرة من `bind`. النمط هو المهم، لا الكلمة.
- **الوعود شبيهة بالمونادات لكنها غير ملتزمة بالقوانين.** تعيّن `then` وتسطّح معًا، وتسطّح أي كائن له تابع `then`، فلا يمكن أن يكون لديك `Promise<Promise<A>>`. عمليًا نادرًا ما يهم هذا، لكنه يعني أن شيفرة الوعود ليست ساحة اختبار مثالية للقوانين.
- **استخدم المولّدات لصيغة do.** تستخدم بعض مكتبات TypeScript، ومنها Effect، دوال المولّدات و`yield*` لإعطاء أي موناد صياغة شبيهة بـ`await`.
- **أبقِ الآثار خارج الخطوات.** الخطوة التي تسجّل في وحدة التحكم أو تكتب إلى قاعدة بيانات تهزم الغرض؛ أرجع الأثر بيانات (ملاحظة، أو حدثًا، أو أمرًا) ودع المستدعي يشغّله.
- **راقب عمق المكدس.** قد تفيض السلاسل الطويلة جدًا من استدعاءات `flatMap` التزامنية المكدس في بعض الترميزات؛ ويصلح [الترامبولين](../الترامبولين/) ذلك.
- **اعرف نسخك.** Option وResult وArray وPromise والكاتب (السجل) والقارئ (التهيئة) والحالة هي التي تقابلها أكثر.

## استخدامات معروفة

- فئة الأنواع `Monad` وصيغة `do` في Haskell، المستخدمة لـ`IO` و`Maybe` و`Either` والقوائم والمحللات والحالة.
- استيعابات `for` في Scala، التي تُفك إلى `flatMap` و`map`، ومكتبتا Cats وZIO.
- تعابير الحسابات في F#، بما فيها `async` و`task` و`seq`.
- LINQ في C#، التي `SelectMany` فيها هي `flatMap` وتعمل صياغة استعلاماتها مع أي نوع يوفرها.
- وعود JavaScript مع `async`/`await`، و`Array.prototype.flatMap`.
- `Optional.flatMap` و`Stream.flatMap` في Java؛ و`Option::and_then` و`Result::and_then` في Rust، مع المؤثر `?` اختصارًا.

## أنماط ذات صلة

- [الدالّي](../الدالّي/): `map` بلا القدرة على إضافة سياق؛ وكل موناد دالّي.
- [الدالّي التطبيقي](../الدالّي-التطبيقي/): يجمع قيمًا مستقلة؛ أضعف من الموناد، ولذلك قادر على مراكمة الأخطاء والعمل بالتوازي.
- [المونويد](../المونويد/): يحتاج موناد الكاتب مونويدًا لدمج سجلاته.
- [نوع الخيار](../نوع-الخيار/) و[نوع النتيجة](../نوع-النتيجة/): المونادان الأشيع في الشيفرة اليومية.
- [البرمجة الموجهة بالسكك](../البرمجة-الموجهة-بالسكك/): عرض مرئي عملي لموناد Result.
- [المستقبل والوعد](../المستقبل-والوعد/): قيم لاتزامنية تتصرف `then` فيها كـ`flatMap`.
- [الموناد الحر](../الموناد-الحر/): يبني برنامجًا موناديًّا بيانات، ليُفسَّر لاحقًا.

## المراجع وقراءات إضافية

- Eugenio Moggi، «Notions of computation and monads»، *Information and Computation*، 93(1)، 1991. الورقة التي جلبت المونادات إلى دلالات لغات البرمجة.
- Philip Wadler، «Comprehending Monads»، *Mathematical Structures in Computer Science*، 2(4)، 1992.
- Philip Wadler، «The essence of functional programming»، *Proceedings of the 19th ACM Symposium on Principles of Programming Languages* (POPL)، 1992.
- Philip Wadler، «Monads for functional programming»، في *Advanced Functional Programming*، Lecture Notes in Computer Science 925، Springer، 1995. أودّ أوراق Wadler عن المونادات. <https://homepages.inf.ed.ac.uk/wadler/topics/monads.html>
- Simon Peyton Jones وPhilip Wadler، «Imperative functional programming»، *Proceedings of the 20th ACM Symposium on Principles of Programming Languages* (POPL)، 1993.
- Brent Yorgey، «The Typeclassopedia»، *The Monad.Reader*، العدد 13، 2009. <https://wiki.haskell.org/Typeclassopedia>
- Graham Hutton، *Programming in Haskell*، الطبعة الثانية، Cambridge University Press، 2016.
- توثيق مكتبة `base` في Haskell، «Control.Monad». <https://hackage.haskell.org/package/base/docs/Control-Monad.html>
- ويكيبيديا، «Monad (functional programming)». <https://en.wikipedia.org/wiki/Monad_(functional_programming)>
