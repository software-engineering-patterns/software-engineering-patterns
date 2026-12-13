---
title: أسلوب عدم ذكر الوسائط
slug: أسلوب-عدم-ذكر-الوسائط
category: functional
kind: pattern
summary: عرّف الدوال بتركيب دوال أخرى، دون تسمية الوسائط التي تعمل عليها، فيُقرأ تحويل البيانات تسلسلًا من الخطوات.
aliases:
  - أسلوب عدم ذكر الوسائط
  - البرمجة الضمنية
  - الأسلوب الخالي من النقاط
  - Point-Free Style
  - Tacit Programming
  - Pointless Style
tags:
  - composition
  - higher-order-functions
  - readability
  - pipelines
related:
  - تركيب-الدوال
  - الكاري
  - التطبيق-الجزئي
  - الدالة-عالية-الرتبة
  - الأنابيب-والمرشحات
  - استبدال-الحلقة-بخط-أنابيب
  - الدالة-النقية
  - الواجهة-الانسيابية
---
# أسلوب عدم ذكر الوسائط

## ملخص

يعرّف أسلوب عدم ذكر الوسائط (point-free) الدالة تركيبةً من دوال أخرى بدلًا من وصف ما يحدث لوسيط مسمّى. فحيث تقول الشيفرة ذات الوسائط `orders => sumTotals(filterPaid(orders))`، تقول الشيفرة الخالية من الوسائط `flow(filterPaid, sumTotals)`. وباستخدامه باعتدال، يحوّل معالجة البيانات إلى قائمة مقروءة من الخطوات المسمّاة. وإن دُفع بعيدًا جدًا، ينتج ألغازًا لا يستطيع أحد قراءتها، بمن فيهم الكاتب بعد شهر.

## أسماء أخرى

[البرمجة الضمنية](https://en.wikipedia.org/wiki/Tacit_programming) (tacit programming)، الاسم المستخدم في مجتمعي APL وJ. و«الأسلوب العديم الجدوى» (pointless style) هو النكتة الودية. و«النقاط» هي الوسائط، وهو مصطلح مستعار من الطوبولوجيا، حيث تعيّن الدوال نقاط فضاء إلى آخر.

## الغرض

التعبير عن حساب خط معالجة من التحويلات حسنة التسمية، حتى يرى القراء ما يُفعل بالبيانات بدلًا من كيف تُمرر البيانات عبر المتغيرات، وحتى تبقى القطع صغيرة وقابلة لإعادة الاستخدام.

## المشكلة

تحسب شركة اشتراكات الإيرادات الشهرية حسب فئة العميل للوحة المالية. النسخة الأولى حلقة:

```typescript
function revenueByTier(orders: Order[]) {
  const result: Record<string, number> = {};
  for (const order of orders) {
    if (order.status !== "paid") continue;
    if (order.currency !== "USD") continue;
    const tier = order.customer.tier;
    let total = 0;
    for (const line of order.lines) total += line.unitPriceCents * line.quantity;
    total -= order.discountCents;
    result[tier] = (result[tier] ?? 0) + total;
  }
  return result;
}
```

إنها تعمل. لكن فريق المالية يريد الآن طرح المبالغ المستردة، ويريد فريق الدعم مرشح «المدفوعة، بالدولار الأمريكي» نفسه لتقرير التسرب، ويريد فريق النمو مجاميع حسب قناة الاستقطاب بدلًا من الفئة. ويعني كل طلب نسخ الحلقة وتحرير وسطها. وتوجد قاعدة «صافي إجمالي الطلب هو البنود ناقص الخصم» في أربع نسخ مختلفة قليلًا. وقواعد الترشيح مدفونة في عبارات `continue`. ولا شيء يمكن إعادة استخدامه لأن كل خطوة ملحومة بمتغيرات الحلقة حولها.

تساعد إعادة كتابة الحلقة بـ`filter` و`map` و`reduce`، وتلك إعادة الهيكلة [استبدال الحلقة بخط أنابيب](../استبدال-الحلقة-بخط-أنابيب/). ويذهب أسلوب عدم ذكر الوسائط خطوة أبعد: حالما تكون كل خطوة دالة مسمّاة، يمكن تعريف خط المعالجة نفسه دون ذكر `orders` أبدًا، ويصبح خط المعالجة قيمة قابلة لإعادة الاستخدام.

## السياق والقوى المؤثرة

- **يُعاد استخدام التحويلات.** يظهر «الطلبات المدفوعة فقط» و«صافي إجمالي الطلب» في تقارير كثيرة.
- **تحمل الأسماء المعنى.** تشرح الخطوة حسنة التسمية (`isSettled` و`netTotalCents`) نفسها أفضل من تعبير مضمّن.
- **تضيف المتغيرات الوسيطة ضجيجًا.** أسماء مثل `filtered` و`grouped` و`tmp2` تصف التمديدات، لا المجال.
- **ترتيب الوسائط وعددها مهمان.** يحتاج التركيب دوالَّ بوسيط واحد، فيجب أن تُطبَّق [الكاري](https://en.wikipedia.org/wiki/Currying) على المساعدات متعددة الوسائط أو تُطبق جزئيًا، ويجب أن تأتي البيانات أخيرًا.
- **يتفاوت القراء.** لا يقرأ كل من في الفريق المركِّبات بطلاقة، والشيفرة تُقرأ أكثر بكثير مما تُكتب.
- **للأدوات حدود.** استدلال TypeScript للتركيب العام جيد لكنه ليس مثاليًا، وتفضّل المصححات المتغيرات المسمّاة على خطوط المعالجة المجهولة.

## الحل

ابنِ دوالَّ صغيرة أحادية الغرض تأخذ وسيطًا واحدًا وتُرجع نتيجة واحدة. واجعل المساعدات التي تحتاج تهيئة تُرجع مثل هذه الدوال: تُرجع `filter(isPaid)` دالة تنتظر مصفوفة. ثم عرّف السلوك الأكبر بتركيب تلك الدوال، عادةً بـ`flow` من اليسار إلى اليمين (تُسمى أيضًا `pipe` أو `>>`) حتى تُقرأ الشيفرة بترتيب تنفيذها. ولا يذكر التعريف النهائي وسيطه إطلاقًا.

المشاركون:

- **دوال المجال**: دوال صغيرة مسمّاة عادية (ذات وسائط) مثل `isPaid(order)` أو `netTotalCents(order)`. يركّب أسلوب عدم ذكر الوسائط هذه؛ ولا يتطلب كتابتها خالية من الوسائط.
- **المركِّبات**: مساعدات عامة ذات كاري مثل `filter` و`map` و`groupBy` و`sumBy` تأخذ التهيئة أولًا والبيانات أخيرًا.
- **عامل التركيب**: `flow` أو `pipe`، الذي يسلسل دوال الوسيط الواحد في دالة واحدة، جوهر [تركيب الدوال](../تركيب-الدوال/).
- **خط المعالجة**: التعريف المركّب الخالي من الوسائط الذي تسمّيه، وتصدّره، وتختبره، وتعيد استخدامه.

القاعدة العامة: كن خاليًا من الوسائط على مستوى خط المعالجة، وذا وسائط داخل الخطوات كلما جعل وسيط مسمّى الخطوة أوضح.

## البنية

```mermaid
flowchart LR
    In["Order[]"] --> F1["filter(isSettledUsd)"]
    F1 --> F2["groupBy(tierOf)"]
    F2 --> F3["mapValues(sumBy(netTotalCents))"]
    F3 --> Out["totals per tier, in cents"]
    subgraph revenueByTier ["revenueByTier = flow(...)"]
        F1
        F2
        F3
    end
```

خط المعالجة قيمة دالة واحدة مصنوعة من ثلاث مراحل. تدخل البيانات من اليسار وتتدفق عبر كل مرحلة. يسمّي تعريف `revenueByTier` المراحل وترتيبها، لكن ليس البيانات أبدًا. واستبدال `groupBy(tierOf)` بـ`groupBy(channelOf)` يعطي تقرير فريق النمو دون لمس أي شيء آخر.

## مثال

`flow` أدنى ذات أنواع وحفنة من المركِّبات ذات الكاري والبيانات أخيرًا. وفي المشاريع الحقيقية ستستوردها من مكتبة مثل fp-ts أو Effect أو Remeda أو Ramda.

```typescript
type Fn<A, B> = (a: A) => B;

export function flow<A, B>(ab: Fn<A, B>): Fn<A, B>;
export function flow<A, B, C>(ab: Fn<A, B>, bc: Fn<B, C>): Fn<A, C>;
export function flow<A, B, C, D>(ab: Fn<A, B>, bc: Fn<B, C>, cd: Fn<C, D>): Fn<A, D>;
export function flow<A, B, C, D, E>(ab: Fn<A, B>, bc: Fn<B, C>, cd: Fn<C, D>, de: Fn<D, E>): Fn<A, E>;
export function flow(...fns: Array<Fn<unknown, unknown>>): Fn<unknown, unknown> {
  return (input) => fns.reduce((value, fn) => fn(value), input);
}

export const filter = <T>(predicate: (t: T) => boolean) => (xs: readonly T[]): T[] => xs.filter(predicate);
export const map = <A, B>(f: (a: A) => B) => (xs: readonly A[]): B[] => xs.map(f);
export const sumBy = <T>(f: (t: T) => number) => (xs: readonly T[]): number => xs.reduce((sum, x) => sum + f(x), 0);

export const groupBy = <T, K extends string>(key: (t: T) => K) => (xs: readonly T[]): Partial<Record<K, T[]>> => {
  const groups: Partial<Record<K, T[]>> = {};
  for (const x of xs) (groups[key(x)] ??= []).push(x);
  return groups;
};

export const mapValues = <A, B>(f: (a: A) => B) => <K extends string>(record: Partial<Record<K, A>>): Partial<Record<K, B>> => {
  const out: Partial<Record<K, B>> = {};
  for (const k of Object.keys(record) as K[]) out[k] = f(record[k] as A);
  return out;
};

export const both = <T>(p: (t: T) => boolean, q: (t: T) => boolean) => (t: T): boolean => p(t) && q(t);
```

دوال المجال عادية، وذات وسائط، ومسمّاة حسب العمل:

```typescript
type Tier = "free" | "pro" | "enterprise";
type Channel = "organic" | "paid-search" | "partner";

interface OrderLine { sku: string; quantity: number; unitPriceCents: number }
interface Order {
  id: string;
  status: "draft" | "paid" | "refunded";
  currency: "USD" | "EUR";
  discountCents: number;
  customer: { id: string; tier: Tier; channel: Channel };
  lines: readonly OrderLine[];
}

const isPaid = (order: Order) => order.status === "paid";
const isUsd = (order: Order) => order.currency === "USD";
const tierOf = (order: Order) => order.customer.tier;
const channelOf = (order: Order) => order.customer.channel;
const lineTotalCents = (line: OrderLine) => line.unitPriceCents * line.quantity;
const netTotalCents = (order: Order) => sumBy(lineTotalCents)(order.lines) - order.discountCents;
```

التقارير الآن خطوط معالجة خالية من الوسائط. كلٌّ منها سطر نية واحد، والخطوات المشتركة معرّفة مرة:

```typescript
const settledUsd = filter(both(isPaid, isUsd));

export const revenueByTier = flow(settledUsd, groupBy(tierOf), mapValues(sumBy(netTotalCents)));
export const revenueByChannel = flow(settledUsd, groupBy(channelOf), mapValues(sumBy(netTotalCents)));
export const settledOrderIds = flow(settledUsd, map((o: Order) => o.id));

const orders: Order[] = [
  { id: "o-1", status: "paid", currency: "USD", discountCents: 500, customer: { id: "c-1", tier: "pro", channel: "organic" }, lines: [{ sku: "PLAN-PRO", quantity: 1, unitPriceCents: 4_900 }] },
  { id: "o-2", status: "paid", currency: "USD", discountCents: 0, customer: { id: "c-2", tier: "enterprise", channel: "partner" }, lines: [{ sku: "SEAT", quantity: 20, unitPriceCents: 3_000 }] },
  { id: "o-3", status: "refunded", currency: "USD", discountCents: 0, customer: { id: "c-3", tier: "pro", channel: "paid-search" }, lines: [{ sku: "PLAN-PRO", quantity: 1, unitPriceCents: 4_900 }] },
];

console.log(revenueByTier(orders));    // { pro: 4400, enterprise: 60000 }
console.log(revenueByChannel(orders)); // { organic: 4400, partner: 60000 }
console.log(settledOrderIds(orders));  // ["o-1", "o-2"]
```

قارن مكانًا واحدًا يؤذي فيه أسلوب عدم ذكر الوسائط. هذا الكلاسيكي في JavaScript خالٍ من الوسائط وخاطئ:

```typescript
const quantities = ["10", "10", "10"].map(parseInt);
// [10, NaN, 2]: map passes (value, index), and parseInt reads index as the radix
const fixed = ["10", "10", "10"].map((s) => Number.parseInt(s, 10)); // [10, 10, 10]
```

تلقى الاستدعاء الراجع وسائط أكثر مما تخيّل كاتبه. وحين لا يكون عدد وسائط دالة أو معنى معاملاتها الإضافية واضحًا، فسمِّ النقطة.

## متى تستخدمه

- حين تحوّل مجموعات أو تدفقات عبر عدة خطوات، ويُعاد استخدام الخطوات عبر الميزات.
- حين تكون لديك أصلًا دوال مجال صغيرة حسنة التسمية وتريد تجميعها بلا متغيرات تمديد.
- حين تعرّف خطوط معالجة قابلة لإعادة الاستخدام: سلاسل التحقق، وخطوات تنظيف البيانات، وبناة التقارير، ومكدسات البرمجيات الوسيطة، وسلاسل عوامل RxJS.
- حين يكون فريقك مرتاحًا مع `pipe`/`flow` والمساعدات ذات الكاري والبيانات أخيرًا، أو تستخدم مكتبة توفرها.
- حين يُقرأ التعريف الناتج جملةً من أفعال المجال.

## متى لا تستخدمه

- حين يتطلب التخلص من الوسيط مركِّبات مثل `flip` أو `converge` أو تركيبات متداخلة من التركيبات. فإن احتجت التفكير بجهد لترى أين تذهب البيانات، فسيحتاج قراؤك ذلك أيضًا.
- حين تستخدم الدالة وسيطها في عدة أماكن (`order => order.total > limitFor(order.customer)`). فتسمية `order` أوضح من أي حيلة مركِّبات.
- حين تمرر دالة مكتبة أو مدمجة لا تتحكم في معاملاتها الإضافية، مثل `map(parseInt)` أو توابع تعتمد على `this` (`items.forEach(cart.add)` تفقد مستقبِلها).
- حين ينهار استدلال الأنواع وسيكون عليك تعليق كل مرحلة. فالسهم ذو الوسائط بنوع معامل واحد أسهل صيانة.
- حين تحتاج التصحيح خطوة بخطوة. فالشيفرة ذات الوسائط بالمتغيرات الوسيطة أسهل فحصًا؛ وتستطيع التحويل عائدًا بعد العثور على العلة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُقرأ خطوط المعالجة قائمةً من خطوات المجال المسمّاة | تصبح الشيفرة المتطرفة الخالية من الوسائط مبهمة وغير قابلة للمراجعة |
| يشجع الدوال الصغيرة القابلة لإعادة الاستخدام والاختبار | يتطلب مساعدات ذات كاري والبيانات أخيرًا والألفة بها |
| يزيل متغيرات التمديد التي لا تحمل معنى | تسبب الوسائط الإضافية المخفية (`parseInt` و`this`) عللًا دقيقة |
| خطوط المعالجة قيم يمكن تسميتها، وتصديرها، وجمعها | تُظهر آثار المكدس والمصححات دوالَّ مركبة مجهولة |
| الاستدلال المعادلاتي: أعد الهيكلة باستبدال المتساويات بالمتساويات | قد يخفق استدلال الأنواع العامة عبر التركيبات أو ينتج أخطاء ضعيفة |

التوتر المحوري بين الإيجاز والوضوح. إزالة الأسماء تزيل الضجيج، لكن الأسماء توثيق أيضًا. أسلوب عدم ذكر الوسائط في أفضل حالاته مستوى واحدًا فوق البيانات، يوصل الخطوات المسمّاة في خطوط معالجة، وفي أسوأ حالاته مستوى واحدًا تحتها، يلوي تعبيرًا واحدًا لتجنب ذكر متغير. وتنطبق هنا أيضًا قاعدة عامة شائعة من مجتمع Haskell: إن لم تكن النسخة الخالية من الوسائط أبسط بوضوح من ذات الوسائط، فأبقِ النقاط.

## ملاحظات التنفيذ

- **فضّل التركيب من اليسار إلى اليمين.** تُقرأ `flow(a, b, c)` بترتيب التنفيذ؛ وتُقرأ `compose(c, b, a)` الرياضية بالعكس وتربك القادمين الجدد.
- **صمّم المساعدات بالبيانات أخيرًا.** التهيئة أولًا، والبيانات أخيرًا، حتى يعطي التطبيق الجزئي خطوة بوسيط واحد. انظر [التطبيق الجزئي](../التطبيق-الجزئي/) و[الكاري](../الكاري/).
- **أبقِ الخطوات نقية.** لا يكون التركيب متوقعًا إلا حين تكون كل خطوة [الدالة النقية](../الدالة-النقية/). وخطوة تسجيل أو تعديل في منتصف خط معالجة سهلة الإغفال.
- **استخدم تحميلات زائدة ذات أنواع لـ`flow`.** تفقد `compose` المتغيرة الوسائط بلا أنواع كل فحص للأنواع. وتشحن المكتبات تحميلات زائدة لأعداد وسائط كثيرة، كما يفعل المثال حتى أربعة.
- **غلّف الدوال مجهولة عدد الوسائط.** حين تمرر دوالَّ مدمجة أو دوال أطراف ثالثة استدعاءاتٍ راجعة، غلّفها في سهم بمعامل واحد حتى لا تتسرب وسائط إضافية.
- **صحّح بـtap.** تتيح لك خطوة `tap(fn)` تسجّل مدخلها وتُرجعه فحص خط معالجة دون إعادة كتابته.
- **قد تساعد الأدوات وتؤذي.** تحوّل أداة `pointfree` في Haskell التعابير آليًا؛ ومخرجها طرفة مفيدة ودليل ضعيف إلى الشيفرة المقروءة.

## استخدامات معروفة

- تستخدم شيفرة Haskell عامل التركيب `.` على نطاق واسع، وتوثّق HaskellWiki اصطلاحات عدم ذكر الوسائط وأداة `pointfree`.
- خطوط أنابيب صدفة Unix (`grep error app.log | sort | uniq -c`) خالية من الوسائط: يحوّل كل أمر تدفقًا لا يسمّيه أبدًا.
- تدعم APL وJ التعريفات الضمنية، المسمّاة القطارات، حيث تُجمع الدوال دون الإشارة إلى الوسائط.
- اللغات التسلسلية مثل Forth وFactor خالية من الوسائط بطبيعتها، إذ تستهلك الكلمات القيم وتنتجها على مكدس.
- مكتبات JavaScript ‏Ramda وlodash/fp وfp-ts (`flow` و`pipe`)، و`pipe` في RxJS مع دوال العوامل، مبنية لهذا الأسلوب.
- توفر F# عامل التركيب `>>` وعامل الأنبوب `|>`.

## أنماط ذات صلة

- [تركيب الدوال](../تركيب-الدوال/): الآلية؛ وأسلوب عدم ذكر الوسائط عادة تعريف الدوال بالتركيب حصرًا.
- [الكاري](../الكاري/): يحوّل الدوال متعددة الوسائط إلى سلاسل من دوال الوسيط الواحد، وهو ما يحتاجه التركيب.
- [التطبيق الجزئي](../التطبيق-الجزئي/): يثبّت وسائط التهيئة لإنتاج خطوات الوسيط الواحد التي يستخدمها خط المعالجة.
- [الدالة عالية الرتبة](../الدالة-عالية-الرتبة/): المركِّبات مثل `filter` و`flow` دوال عالية الرتبة.
- [الأنابيب والمرشحات](../الأنابيب-والمرشحات/): الفكرة نفسها أسلوبًا معماريًا عبر العمليات والخدمات.
- [استبدال الحلقة بخط أنابيب](../استبدال-الحلقة-بخط-أنابيب/): إعادة الهيكلة التي تأتي أولًا عادةً؛ ثم يسمّي أسلوب عدم ذكر الوسائط خط المعالجة ويعيد استخدامه.
- [الدالة النقية](../الدالة-النقية/): التركيب آمن ومتوقع فقط مع الخطوات النقية.
- [الواجهة الانسيابية](../الواجهة-الانسيابية/): القريب الكائني التوجه، يسلسل استدعاءات التوابع بدلًا من تركيب الدوال.

## المراجع وقراءات إضافية

- ويكيبيديا، «Tacit programming». <https://en.wikipedia.org/wiki/Tacit_programming>
- HaskellWiki، «Pointfree». <https://wiki.haskell.org/Pointfree>
- John Backus، «Can Programming Be Liberated from the von Neumann Style? A Functional Style and Its Algebra of Programs»، *Communications of the ACM*، 21(8)، 1978. محاضرة جائزة Turing التي اقترحت البرمجة بجمع الدوال بلا متغيرات. <https://doi.org/10.1145/359576.359579>
- Richard Bird وOege de Moor، *Algebra of Programming*، Prentice Hall، 1997. استدلال حسابي، خالٍ من الوسائط إلى حد كبير، عن البرامج.
- Brian Lonsdorf، *Professor Frisby's Mostly Adequate Guide to Functional Programming*، الفصل 5، «Coding by Composing». <https://mostly-adequate.gitbook.io/mostly-adequate-guide/ch05>
- Michael Fogus، *Functional JavaScript*، O'Reilly Media، 2013.
- توثيق fp-ts، وحدة «function.ts» (`flow` و`pipe`). <https://gcanti.github.io/fp-ts/modules/function.ts.html>
- توثيق Ramda. <https://ramdajs.com/>
- ويكيبيديا، «Function composition (computer science)». <https://en.wikipedia.org/wiki/Function_composition_(computer_science)>
