---
title: التذكّر
slug: التذكّر
category: functional
kind: pattern
summary: تذكّر نتيجة دالة نقية لكل مدخل متميز، فتُرجع الاستدعاءات المتكررة بالوسائط نفسها الجواب المخزن بدلًا من إعادة حسابه.
aliases:
  - التذكّر
  - الحفظ المؤقت للنتائج
  - دالة المذكرة
  - التخزين المؤقت لنتائج الدوال
  - Memoization
  - Memo function
  - Function result caching
tags:
  - performance
  - caching
  - pure-functions
  - dynamic-programming
related:
  - الدالة-النقية
  - التقييم-الكسول
  - دمج-الطلبات
  - التخزين-المؤقت-الجانبي
  - التخزين-المؤقت-بالقراءة-عبره
  - الدالة-عالية-الرتبة
  - الإغلاق
  - الوكيل
---
# التذكّر

## ملخص

يغلّف [التذكّر](https://en.wikipedia.org/wiki/Memoization)، أو الحفظ المؤقت للنتائج، دالة بجدول خاص من الوسائط إلى النتائج. يحسب الاستدعاء الأول بمدخل معين الجواب ويخزنه؛ وتُرجعه الاستدعاءات اللاحقة بالمدخل نفسه مباشرة من الجدول. يحوّل العمل المتكرر إلى بحث، وقد يحوّل الخوارزميات التكرارية الأسية إلى متعددة الحدود. وصاغ Donald Michie مصطلح «دالة المذكرة» (memo function) في 1968.

## أسماء أخرى

دالة المذكرة (memo function)، والتخزين المؤقت لنتائج الدوال (function result caching)، والجدولة (tabling، في البرمجة المنطقية).

## الغرض

مقايضة الذاكرة بالوقت بجعل دالة حتمية تتذكر إجاباتها الخاصة، دون تغيير واجهتها أو مستدعيها.

## المشكلة

يبيع متجر عتاد إلكتروني المسامير في عبوات فقط: 5 بـ0.90$، و12 بـ1.80$، و50 بـ6.50$، و100 بـ11.00$. يكتب عميل «أحتاج 237 مسمارًا». وينبغي أن تقترح العربة أرخص تركيبة عبوات تعطي 237 على الأقل.

الحل الطبيعي تكراري: أرخص طريقة للحصول على `n` مسمار هي الأرخص، على كل حجم عبوة، من شراء تلك العبوة زائد أرخص طريقة للحصول على الباقي `n - size`. تلك الشيفرة خمسة أسطر وصحيحة بوضوح. وهي أيضًا ميؤوس منها. تُحل المسائل الفرعية نفسها (الأرخص لـ120، والأرخص لـ115، والأرخص لـ108) مرارًا عبر فروع مختلفة، وينمو عدد الاستدعاءات أسيًا مع `n`. ولـ237 مسمارًا تنتهي مهلة الطلب.

مشكلة ثانية تجلس بجانبها. يحتاج كل سطر عربة أيضًا سعر ناقل لرمزه البريدي الوجهة، من خدمة تسعير بعيدة. وعلى صفحة مزدحمة يُبحث عن الرمز البريدي نفسه عشرات المرات في الدقيقة، دافعًا في كل مرة 150 ملي ثانية من تأخير الشبكة لجواب يتغير مرة في اليوم.

تتشارك المشكلتان شكلًا: دالة تُرجع دائمًا المخرج نفسه للمدخل نفسه تُستدعى مرارًا بالمدخل نفسه.

## السياق والقوى المؤثرة

- **مسائل فرعية متكررة.** تعيد الخوارزميات التكرارية على مسائل فرعية متداخلة ([البرمجة الديناميكية](https://en.wikipedia.org/wiki/Dynamic_programming)) حساب القيم نفسها مرات كثيرة.
- **النقاء مطلوب.** التخزين المؤقت آمن فقط حين لا تعتمد النتيجة على شيء سوى الوسائط، وهذا تعريف [الدالة النقية](https://en.wikipedia.org/wiki/Pure_function)، أو حين تقبل بعض البيات.
- **الذاكرة محدودة.** الجدول غير المحدود على خادم طويل التشغيل تسرب ذاكرة باسم لطيف.
- **يجب أن تلتقط المفاتيح الهوية.** يجب أن تنتج قائمتا وسائط ينبغي أن تصيبا المدخل نفسه المفتاح نفسه، ويجب ألا تنتجه قائمتان مختلفتان.
- **ينبغي ألا يلاحظ المستدعون.** ينبغي أن يكون للدالة المحفوظة التوقيع نفسه كالأصلية.
- **للعمل اللاتزامني أنماط إخفاق إضافية.** يحتاج المستدعون المتزامنون، والوعود المرفوضة، والبيانات البائتة كلها سياسة.

## الحل

اكتب [دالة عالية الرتبة](https://en.wikipedia.org/wiki/Higher-order_function) تأخذ دالة وتُرجع دالة جديدة بالتوقيع نفسه. تغلق الدالة المُرجعة على خريطة من المفاتيح إلى النتائج. ومع كل استدعاء تشتق مفتاحًا من الوسائط، وتُرجع النتيجة المخزنة إن حضرت، وإلا تستدعي الأصلية، وتخزن النتيجة، وتُرجعها.

المشاركون:

- **الدالة الهدف**: حساب نقي (أو معامل عن عمد كنقي).
- **دالة المفتاح**: تحوّل الوسائط إلى مفتاح مستقر قابل للمقارنة.
- **جدول المذكرة**: خريطة من المفاتيح إلى النتائج، محمولة في [إغلاق](https://en.wikipedia.org/wiki/Closure_(computer_programming)).
- **سياسة الإخراج**: حد اختياري على الحجم أو العمر، كثيرًا الأقل استخدامًا مؤخرًا (LRU).
- **الغلاف المحفوظ**: البديل المباشر الذي يستخدمه المستدعون.

للدوال التكرارية، يجب أن تمر الاستدعاءات التكرارية عبر الغلاف المحفوظ، وإلا لا يستفيد إلا الاستدعاء الأبعد.

## البنية

```mermaid
sequenceDiagram
    participant Caller
    participant Memo as Memoized wrapper
    participant Table as Memo table
    participant Fn as Target function
    Caller->>Memo: cheapest(237)
    Memo->>Table: lookup key "237"
    Table-->>Memo: miss
    Memo->>Fn: compute(237)
    Fn->>Memo: cheapest(232), cheapest(225), ...
    Note over Memo,Fn: each subproblem is computed once, then served from the table
    Fn-->>Memo: result
    Memo->>Table: store "237"
    Memo-->>Caller: result
```

يرى المستدعي دالة عادية. وبالداخل، يذهب التقييم الأول لكل مفتاح متميز إلى الهدف؛ وكل تكرار، بما فيه التكرارات التكرارية الكثيرة، إصابة في الجدول.

## مثال

حافظ عام بدالة مفتاح وحد LRU، مبني على ترتيب الإدراج في `Map`:

```typescript
interface MemoOptions<Args extends unknown[]> {
  key: (...args: Args) => string;
  maxEntries?: number;
}

type Memoized<Args extends unknown[], R> = ((...args: Args) => R) & { clear(): void; readonly size: number };

function memoize<Args extends unknown[], R>(
  fn: (...args: Args) => R,
  { key, maxEntries = 10_000 }: MemoOptions<Args>,
): Memoized<Args, R> {
  const table = new Map<string, R>();

  const memoized = (...args: Args): R => {
    const k = key(...args);
    if (table.has(k)) {
      const hit = table.get(k) as R;
      table.delete(k); // move to most recently used
      table.set(k, hit);
      return hit;
    }
    const result = fn(...args);
    table.set(k, result);
    if (table.size > maxEntries) {
      const oldest = table.keys().next().value;
      if (oldest !== undefined) table.delete(oldest);
    }
    return result;
  };

  return Object.defineProperties(memoized, {
    clear: { value: () => table.clear() },
    size: { get: () => table.size },
  }) as Memoized<Args, R>;
}
```

مشكلة تسعير العبوات، مكتوبة تكراريًا، مع مرور التكرار عبر الدالة المحفوظة:

```typescript
interface Pack { size: number; priceCents: number }
interface Plan { costCents: number; packs: Record<number, number> }

function makePackPlanner(packs: readonly Pack[]) {
  const cheapest: Memoized<[number], Plan> = memoize(
    (needed: number): Plan => {
      if (needed <= 0) return { costCents: 0, packs: {} };
      let best: Plan | undefined;
      for (const pack of packs) {
        const rest = cheapest(needed - pack.size); // recursive call hits the memo
        const cost = rest.costCents + pack.priceCents;
        if (!best || cost < best.costCents) {
          best = { costCents: cost, packs: { ...rest.packs, [pack.size]: (rest.packs[pack.size] ?? 0) + 1 } };
        }
      }
      if (!best) throw new Error("no packs configured");
      return best;
    },
    { key: (needed) => String(Math.max(0, needed)) },
  );
  return cheapest;
}

const screwPacks: Pack[] = [
  { size: 5, priceCents: 90 },
  { size: 12, priceCents: 180 },
  { size: 50, priceCents: 650 },
  { size: 100, priceCents: 1100 },
];

const planScrews = makePackPlanner(screwPacks);
console.log(planScrews(237)); // { costCents: 2830, packs: { '5': 5, '12': 1, '100': 2 } }
console.log(planScrews.size); // 216: one entry per subproblem, each computed once
```

البحث عن سعر الناقل لاتزامني. حفظ الوعد بدلًا من القيمة المحلولة يعني أن المستدعين المتزامنين يتشاركون طلبًا واحدًا، وحذف الوعود المرفوضة يعني أن إخفاقًا واحدًا لا يُتذكر إلى الأبد. ويمنع مدى البقاء (time-to-live) السعر اليومي من البيات:

```typescript
interface Rate { carrier: string; cents: number }

function memoizeAsync<K, V>(fn: (key: K) => Promise<V>, keyOf: (key: K) => string, ttlMs: number) {
  const table = new Map<string, { promise: Promise<V>; expiresAt: number }>();
  return (arg: K): Promise<V> => {
    const k = keyOf(arg);
    const now = Date.now();
    const entry = table.get(k);
    if (entry && entry.expiresAt > now) return entry.promise;
    const promise = fn(arg).catch((error: unknown) => {
      table.delete(k); // do not cache failures
      throw error;
    });
    table.set(k, { promise, expiresAt: now + ttlMs });
    return promise;
  };
}

const fetchRate = async (dest: { country: string; postalCode: string }): Promise<Rate> => {
  const res = await fetch(`https://rates.example.com/v1/quote?country=${dest.country}&zip=${dest.postalCode}`);
  if (!res.ok) throw new Error(`rate lookup failed: ${res.status}`);
  return (await res.json()) as Rate;
};

const rateFor = memoizeAsync(fetchRate, (d) => `${d.country}:${d.postalCode}`, 24 * 60 * 60 * 1000);

// Twenty cart lines to the same destination make one network call.
const destination = { country: "US", postalCode: "94107" };
const rates = await Promise.all(Array.from({ length: 20 }, () => rateFor(destination)));
```

## متى تستخدمه

- حين تُستدعى دالة نقية مرارًا بالوسائط نفسها، وحسابها يكلف أكثر بوضوح من بحث في خريطة.
- الخوارزميات التكرارية ذات المسائل الفرعية المتداخلة: التعبئة المثلى، ومسافة التعديل، والتحليل، وعد المسارات، وأشجار التسعير.
- القيم المشتقة في واجهات المستخدم، مثل القوائم المصفّاة والمرتبة المعاد حسابها مع كل رسم من مدخلات نادرة التغير (`useMemo` في React، ومحددات reselect).
- عمليات البحث المكلفة التي نتائجها مستقرة لفترة معروفة، حيث تقبل مدى بقاء جزءًا من العقد.
- التحليل Packrat والخوارزميات الأخرى التي يعتمد ضمان تعقيدها على الحفظ المؤقت.

## متى لا تستخدمه

- حين تكون للدالة آثار جانبية أو تعتمد على حالة مخفية (الساعة، أو قاعدة بيانات، أو علم ميزة). فحفظها يُرجع أجوبة بائتة ويتخطى الآثار الجانبية.
- حين تتكرر الوسائط نادرًا. فتدفع ثمن المفاتيح والذاكرة ولا تحصل على إصابات.
- حين يكون الحساب أرخص من بناء المفتاح. فتسلسل كائن كبير إلى سلسلة لتوفير بضع عمليات جمع خسارة صافية.
- حين تكون النتائج كبيرة وفضاء المدخلات غير محدود، ولا تستطيع اختيار سياسة إخراج معقولة.
- حين تحتاج ذاكرة مؤقتة مشتركة عبر العمليات، بإبطال مدفوع بالكتابات. فتلك ذاكرة بيانات مؤقتة مثل [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/) أو [التخزين المؤقت بالقراءة عبره](../التخزين-المؤقت-بالقراءة-عبره/)، لا حفظ مؤقت للنتائج.
- حين تكون النتائج كائنات قابلة للتغيير يعدّلها المستدعون. فيتشارك كل مستدعٍ النسخة نفسها ويفسدها.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| قد يحوّل التكرار الأسي إلى وقت متعدد الحدود. | تنمو الذاكرة مع عدد المدخلات المتميزة ما لم تُقيّد. |
| شفاف للمستدعين: التوقيع نفسه، والنتائج نفسها. | تعتمد الصحة على النقاء، الذي نادرًا ما يفرضه نظام الأنواع. |
| سهل الإضافة والإزالة؛ غلاف من سطر واحد. | اشتقاق المفتاح دقيق: هوية الكائنات، وترتيب الوسائط، وقيم الفاصلة العائمة كلها تلدغ. |
| يزيل حفظ الوعود تكرار الاستدعاءات اللاتزامنية المتزامنة. | نتائج بائتة إن كانت الدالة «النقية» تعتمد حقًا على بيانات متغيرة. |
| يبقي الشيفرة التكرارية في صورتها الواضحة الطبيعية. | الحالة المخفية داخل دالة تعقّد الاختبار والتفكير في الذاكرة. |

التوتر المحوري بين السرعة والصدق. الحفظ المؤقت أداء مجاني فقط للدوال النقية حقًا؛ ولحظة تعتمد النتيجة على أي شيء خارج الوسائط، فأنت تشغّل ذاكرة مؤقتة، والذواكر المؤقتة تحتاج إبطالًا، وانتهاء صلاحية، وقصة للاتساق. قرر أيهما تبني وصمّم المفتاح وسياسة الإخراج لذلك.

## ملاحظات التنفيذ

- **تصميم المفتاح.** لوسيط بدائي واحد، استخدمه مباشرة. ولعدة وسائط، اضممها بفاصل لا يمكن أن يظهر في القيم، أو استخدم خرائط متداخلة. يعمل `JSON.stringify` للبيانات العادية لكنه حساس لترتيب الخصائص. ولوسائط الكائنات غير القابلة للتغيير، يتجنب `WeakMap` مفاتيحه الهوية التسلسلَ والتسربات معًا.
- **يجب أن يصيب التكرار المذكرة.** علة شائعة حفظ الدالة الخارجية بينما لا تزال الاستدعاءات التكرارية تذهب إلى الأصلية. عرّف الدالة التكرارية بدلالة الاسم المحفوظ، كما تفعل `cheapest` أعلاه.
- **البديل من الأسفل للأعلى.** تستطيع البرمجة الديناميكية أيضًا ملء جدول تكراريًا من أصغر مسألة فرعية صعودًا. وهذا يتجنب التكرار العميق (وفيض المكدس) على حساب حساب مسائل فرعية قد لا تحتاجها.
- **الذواكر المؤقتة المحدودة.** LRU بحجم ثابت الافتراضي الآمن على الخوادم. ومدى البقاء صحيح حين تنجرف النتائج.
- **خصوصيات اللاتزامن.** خزّن الوعد، لا القيمة، لدمج الاستدعاءات المتزامنة؛ وأخرج عند الرفض. هذه فكرة [دمج الطلبات](../دمج-الطلبات/) نفسها، مطبقة طوال عمر مدخل الذاكرة المؤقتة بدلًا من فقط بينما الطلب جارٍ.
- **الاختبار.** عُدّ الاستدعاءات للدالة الهدف بجاسوس وأكّد أن المدخلات المتكررة لا تستدعيها مجددًا. اختبر الإخراج بتجاوز `maxEntries`.
- **دعم المكتبات.** `functools.lru_cache` و`functools.cache` في Python، و`memoize` في lodash، و`useMemo` و`memo` في React، ومحددات reselect حافظات بجودة الإنتاج.

## استخدامات معروفة

- توفر المكتبة القياسية في Python `functools.lru_cache` مزخرفًا لحفظ الدوال.
- تكشف React `useMemo` و`React.memo` لتخطي إعادة الحساب وإعادة الرسم حين لا تتغير المدخلات.
- تبني Reselect محددات محفوظة لحالة Redux، معيدةً حساب البيانات المشتقة فقط حين تتغير مدخلاتها.
- تحفظ محللات Packrat نتائج التحليل لكل موضع لضمان تحليل خطي الوقت لقواعد تعابير التحليل.
- تنفذ أنظمة Prolog مثل XSB الجدولة، وهي حفظ مؤقت لاستعلامات المنطق.

## أنماط ذات صلة

- [الدالة النقية](../الدالة-النقية/): الشرط المسبق الذي يجعل الحفظ المؤقت آمنًا.
- [التقييم الكسول](../التقييم-الكسول/): الاستدعاء بالحاجة حفظ مؤقت لقيمة مؤجلة واحدة؛ ويمدّه الحفظ المؤقت إلى دالة على مدخلات كثيرة.
- [دمج الطلبات](../دمج-الطلبات/): يشارك طلبًا جاريًا واحدًا بين المستدعين المتزامنين؛ ويفعل حفظ الوعود الشيء نفسه ثم يحتفظ بالجواب.
- [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/): ذاكرة بيانات مؤقتة يديرها التطبيق بإبطال صريح، للبيانات التي تتغير.
- [التخزين المؤقت بالقراءة عبره](../التخزين-المؤقت-بالقراءة-عبره/): ذاكرة مؤقتة تحمّل عند الإخفاق خلف واجهة مخزن بيانات، مشتركة عادةً عبر العمليات.
- [الدالة عالية الرتبة](../الدالة-عالية-الرتبة/): تأخذ `memoize` دالة وتُرجع واحدة.
- [الإغلاق](../الإغلاق/): يعيش جدول المذكرة في إغلاق الغلاف.
- [الوكيل](../الوكيل/): النظير الكائني التوجه، وكيل تخزين مؤقت أمام كائن خدمة مكلف.

## المراجع وقراءات إضافية

- Donald Michie، «'Memo' Functions and Machine Learning»، *Nature* 218، 1968، الصفحات 19 إلى 22. الورقة التي صاغت المصطلح. <https://doi.org/10.1038/218019a0>
- Peter Norvig، «Techniques for Automatic Memoization with Applications to Context-Free Parsing»، *Computational Linguistics* 17(1)، 1991.
- Thomas H. Cormen وCharles E. Leiserson وRonald L. Rivest وClifford Stein، *Introduction to Algorithms*، MIT Press. يغطي فصل البرمجة الديناميكية الحلول المحفوظة من الأعلى للأسفل.
- Harold Abelson وGerald Jay Sussman مع Julie Sussman، *Structure and Interpretation of Computer Programs*، الطبعة الثانية، MIT Press، 1996. يقدم التمرين 3.27 الحفظ المؤقت بالجداول.
- توثيق Python، «functools: Higher-order functions and operations on callable objects». <https://docs.python.org/3/library/functools.html>
- توثيق React، «useMemo». <https://react.dev/reference/react/useMemo>
- توثيق Reselect. <https://reselect.js.org/>
- ويكيبيديا، «Memoization». <https://en.wikipedia.org/wiki/Memoization>
