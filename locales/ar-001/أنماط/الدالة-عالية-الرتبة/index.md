---
title: الدالة عالية الرتبة
slug: الدالة-عالية-الرتبة
category: functional
kind: pattern
summary: دالة تأخذ دوالَّ أخرى وسائطَ أو تُرجع دالة نتيجةً لها، فيمكن تمرير السلوك وتجميعه كالبيانات.
aliases:
  - الدالة عالية الرتبة
  - الدالّي (في الرياضيات)
  - Higher-Order Function
  - Functional (in mathematics)
tags:
  - functional-programming
  - first-class-functions
  - abstraction
  - reuse
related:
  - الاستراتيجية
  - المزخرف
  - الإغلاق
  - تركيب-الدوال
  - التطبيق-الجزئي
  - الكاري
  - الطي
  - جحيم-الاستدعاءات-الراجعة
---
# الدالة عالية الرتبة

## ملخص

تقبل الدالة عالية الرتبة دالة أو أكثر وسائطَ، أو تُرجع دالة، أو كليهما. تتيح لك كتابة شكل الحساب مرة واحدة (كرر على هذه العناصر، أو أعد هذا الاستدعاء، أو وقّت هذه العملية) وترك فتحة يوصل فيها المستدعي السلوك المحدد. `map` و`filter` و`reduce` و`sort` مع مقارن، وكل دالة تُرجع نسخة مغلفة من دالة أخرى، دوالُّ عالية الرتبة.

## أسماء أخرى

في الرياضيات، تُسمى الدالة التي تربط الدوال بالقيم كثيرًا الدالّي (functional)، والتي تربط الدوال بالدوال المؤثر (operator). ولا تخلط أيًّا منهما بـ[الدالّي](../الدالّي/)، وهو نوع تستطيع التعيين عليه، لا دالة.

## الغرض

التجريد فوق السلوك كما تجرّد المعاملات العادية فوق القيم: التقاط بنية تحكم متكررة في مكان واحد وترك المستدعين يوفرون الجزء المتغير دالةً.

## المشكلة

على خدمة مخزون الإجابة عن عدة أسئلة عن المخزون عبر المستودعات. أي العناصر تحت نقطة إعادة طلبها؟ وأيها قابل للتلف وتنتهي صلاحيته خلال أسبوع؟ وأي الموردين لديهم تسليمات متأخرة؟ كُتب كل سؤال دالةً خاصة:

```typescript
function itemsBelowReorderPoint(items: StockItem[]): StockItem[] {
  const result: StockItem[] = [];
  for (const item of items) {
    if (item.onHand < item.reorderPoint) result.push(item);
  }
  return result;
}

function itemsExpiringSoon(items: StockItem[], now: Date): StockItem[] {
  const result: StockItem[] = [];
  for (const item of items) {
    if (item.expiresAt && item.expiresAt.getTime() - now.getTime() < 7 * 86_400_000) result.push(item);
  }
  return result;
}
// ...a dozen more, each with the same loop and a different "if"
```

الحلقة، ومصفوفة النتائج، والدفع متطابقة في كل مرة. والشرط وحده يختلف. ويظهر التكرار نفسه حول الاستدعاءات لواجهة المورد البرمجية: لكل موضع استدعاء حلقة إعادة مكتوبة يدويًا بتأخيرات مختلفة قليلًا، ولا يسجّل الوقت المنقضي إلا بعضها. وحين يصلح أحد علة في حلقة إعادة واحدة، تحتفظ السبع الأخرى بها.

الجزء المكرر بنية تحكم، ومعظم اللغات بلا دوال من الدرجة الأولى لا تعطيك طريقة لتسمية بنية تحكم فيها ثقب. وTypeScript تعطيك.

## السياق والقوى المؤثرة

- **تتكرر بنى التحكم.** يتكرر التكرار، والتصفية، والتجميع، والإعادة، والتخزين المؤقت، والتوقيت، والتغليف في معاملة عبر قاعدة الشيفرة مع تغير الخطوة الداخلية فقط.
- **الدوال قيم في TypeScript.** يمكن تخزينها، وتمريرها، وإرجاعها كالأعداد أو الكائنات، خاصية تُسمى [الدوال من الدرجة الأولى](https://en.wikipedia.org/wiki/First-class_function).
- **يعرف المستدعون التفاصيل؛ وتعرف المكتبات البنية.** ينبغي ألا يعرف مساعد الإعادة شيئًا عن الموردين، وينبغي ألا يعيد عميل المورد تنفيذ الإعادات.
- **التحويل غير المباشر يكلف المقروئية.** كل دالة ممررة وسيطًا قفزة على القارئ تتبعها. وثلاثة استدعاءات راجعة متداخلة أصعب قراءة من حلقة.
- **يجب أن تبقى الأنواع دقيقة.** المساعد عالي الرتبة الذي يمحو الأنواع إلى `any` يقايض التكرار بعلل صامتة.

## الحل

اكتب دالة تتضمن معاملاتها دوالَّ، أو تكون نتيجتها دالة. تملك الدالة عالية الرتبة البنية الثابتة؛ ويوفر وسيط الدالة الخطوة المتغيرة.

صورتان تغطيان تقريبًا كل استخدام:

- **دوال تأخذ دوالَّ.** `filter(items, predicate)` و`map(items, transform)` و`reduce(items, step, initial)` ([الطي](../الطي/))، و`sort(compare)`، والاشتراك في الأحداث بمعالج، و`withTransaction(db, work)`. يوفر المستدعي السلوك؛ وتقرر الدالة عالية الرتبة متى وكم مرة تستدعيه.
- **دوال تُرجع دوالَّ.** `withRetry(fn)` و`memoize(fn)` و`debounce(fn, ms)`، ومصانع مثل `isOlderThan(days)` تبني مسندًا من التهيئة. وتتذكر الدالة المُرجعة تهيئتها عادةً عبر [الإغلاق](../الإغلاق/).

المشاركون:

- **الدالة عالية الرتبة**: تنفذ البنية القابلة لإعادة الاستخدام وتصرّح بنوع الدالة التي تتوقعها أو تُرجعها.
- **وسيط الدالة** (يُسمى كثيرًا الاستدعاء الراجع، أو في الترتيب، المقارن): ينفذ الخطوة المتغيرة ولا شيء غيرها.
- **الدالة المُرجعة**: دالة جديدة تغلّف المدخل أو تخصصه، بالتوقيع نفسه أو توقيع ذي صلة.
- **المستدعي**: يختار وسيط الدالة ويستخدم النتيجة.

اختبار مفيد: إن حذفت وسيط الدالة، فهل ما يبقى فكرة قابلة لإعادة الاستخدام ذات اسم؟ `retry` و`filter` و`time` تنجح. أما «المساعد» الذي يأخذ ثلاثة استدعاءات راجعة ويستدعيها بالتسلسل فعادةً لا.

## البنية

```mermaid
flowchart LR
    Caller -- "items, predicate" --> Filter["filter (higher-order)"]
    Filter -- "calls once per item" --> Pred["predicate (function argument)"]
    Pred -- "boolean" --> Filter
    Filter -- "matching items" --> Caller
    Caller -- "fetchQuote" --> Retry["withRetry (higher-order)"]
    Retry -- "returns" --> Wrapped["retryingFetchQuote (new function)"]
```

يُظهر النصف العلوي دالة عالية الرتبة تأخذ دالة: يشغّل `filter` الحلقة ويستدعي المسند لكل عنصر. ويُظهر النصف السفلي واحدة تُرجع دالة: يتلقى `withRetry` `fetchQuote` ويعيد دالة جديدة بالتوقيع نفسه تضيف سلوك الإعادة. وفي الحالتين لا يعيد المستدعي كتابة البنية أبدًا.

## مثال

تنهار أسئلة المخزون في استدعاء واحد لـ`filter` بمسندات صغيرة مسماة. ومصانع المسندات نفسها عالية الرتبة: تأخذ تهيئة وتُرجع دالة.

```typescript
interface StockItem {
  readonly sku: string;
  readonly warehouse: string;
  readonly onHand: number;
  readonly reorderPoint: number;
  readonly expiresAt?: Date;
  readonly supplierId: string;
}

type Predicate<T> = (value: T) => boolean;

const belowReorderPoint: Predicate<StockItem> = (item) => item.onHand < item.reorderPoint;

const expiresWithin =
  (days: number, now: Date): Predicate<StockItem> =>
  (item) =>
    item.expiresAt !== undefined && item.expiresAt.getTime() - now.getTime() < days * 86_400_000;

const inWarehouse =
  (code: string): Predicate<StockItem> =>
  (item) =>
    item.warehouse === code;

// Higher-order combinators that build predicates from predicates.
const allOf =
  <T>(...predicates: Predicate<T>[]): Predicate<T> =>
  (value) =>
    predicates.every((p) => p(value));

const not =
  <T>(predicate: Predicate<T>): Predicate<T> =>
  (value) =>
    !predicate(value);
```

تُقرأ الأسئلة الآن كما طرحها العمل:

```typescript
const stock: StockItem[] = await loadStock();
const now = new Date();

const reorderInDenver = stock.filter(allOf(belowReorderPoint, inWarehouse("DEN-1")));
const clearanceCandidates = stock.filter(allOf(expiresWithin(7, now), not(belowReorderPoint)));
const unitsBySupplier = stock.reduce<Map<string, number>>(
  (totals, item) => totals.set(item.supplierId, (totals.get(item.supplierId) ?? 0) + item.onHand),
  new Map(),
);

declare function loadStock(): Promise<StockItem[]>;
```

يحتاج النصف الثاني من المشكلة، حلقات الإعادة المكررة، دالة تُرجع دالة. يأخذ `withRetry` أي دالة لاتزامنية ويعيد واحدة بأنواع المعاملات والإرجاع نفسها:

```typescript
interface RetryOptions {
  attempts: number;
  baseDelayMs: number;
  shouldRetry?: (error: unknown) => boolean;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function withRetry<Args extends unknown[], R>(
  fn: (...args: Args) => Promise<R>,
  { attempts, baseDelayMs, shouldRetry = () => true }: RetryOptions,
): (...args: Args) => Promise<R> {
  return async (...args: Args): Promise<R> => {
    let lastError: unknown;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        return await fn(...args);
      } catch (error) {
        lastError = error;
        if (attempt === attempts || !shouldRetry(error)) break;
        await sleep(baseDelayMs * 2 ** (attempt - 1));
      }
    }
    throw lastError;
  };
}

export function withTiming<Args extends unknown[], R>(
  name: string,
  fn: (...args: Args) => Promise<R>,
  record: (name: string, ms: number) => void,
): (...args: Args) => Promise<R> {
  return async (...args: Args): Promise<R> => {
    const started = performance.now();
    try {
      return await fn(...args);
    } finally {
      record(name, performance.now() - started);
    }
  };
}
```

صار التغليف الآن سطرًا واحدًا لكل اهتمام، وتتدفق الأنواع عبره: لا يزال `getQuote` يأخذ معرّف مورد وقائمة SKU ولا يزال يُرجع `Promise<SupplierQuote>`.

```typescript
interface SupplierQuote { supplierId: string; unitCostCents: Record<string, number>; leadTimeDays: number }

async function fetchQuote(supplierId: string, skus: readonly string[]): Promise<SupplierQuote> {
  const response = await fetch(`https://suppliers.example.com/${supplierId}/quotes`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ skus }),
    signal: AbortSignal.timeout(3_000),
  });
  if (!response.ok) throw new Error(`quote request failed: ${response.status}`);
  return (await response.json()) as SupplierQuote;
}

const getQuote = withTiming(
  "supplier.quote",
  withRetry(fetchQuote, { attempts: 3, baseDelayMs: 200 }),
  (name, ms) => console.info(`${name} took ${ms.toFixed(0)} ms`),
);

const quote = await getQuote("SUP-42", reorderInDenver.map((item) => item.sku));
```

التوقيعات العامة مهمة. يحفظ `Args extends unknown[]` مع معامل باقٍ قائمة معاملات الدالة المغلفة، فيحصل المستدعي الذي يمرر نوع وسيط خاطئًا على خطأ ترجمة عند موضع الاستدعاء بدلًا من مفاجأة وقت التشغيل.

## متى تستخدمه

- حين تتشارك عدة دوال حلقة، أو اجتيازًا، أو تدفق تحكم ولا تختلف إلا في خطوة واحدة: استخدم `map` أو `filter` أو `reduce` أو `find` أو `some` أو `every`، أو اكتب اجتيازك الخاص.
- حين تحتاج سلوكًا شاملًا حول الاستدعاءات (الإعادة، والتوقيت، والتخزين المؤقت، وفحوص التخويل، والمعاملات) دون تعديل كل موضع استدعاء.
- حين تأتي قواعد الاختيار من التهيئة ويمكن تمثيلها مسندات أو مقارنات صغيرة تُجمع وقت التشغيل.
- حين يجب أن تستدعي مكتبة أو إطار عمل شيفرة المستخدم في اللحظة المناسبة: معالجات الأحداث، والبرمجيات الوسيطة، وخطافات دورة الحياة، وتجهيزات الاختبار.
- حين توجد واجهة ذات تابع واحد فقط لحمل سلوك واحد؛ فنوع الدالة المكافئ الأخف لـ[الاستراتيجية](../الاستراتيجية/).

## متى لا تستخدمه

- حين تكون «الخطوة المتغيرة» الدالة كلها. فتمرير استدعاء راجع لمساعد لا يفعل شيئًا سوى استدعائه تحويل غير مباشر بلا تجريد.
- حين تتداخل الاستدعاءات الراجعة عدة مستويات لتسلسل عمل لاتزامني. هذا [جحيم الاستدعاءات الراجعة](../جحيم-الاستدعاءات-الراجعة/)؛ استخدم `async`/`await` بدلًا من ذلك.
- حين يحتاج السلوك عدة عمليات ذات صلة، أو حالته الخاصة، أو هوية تستطيع فحصها. فكائن ينفذ واجهة (Strategy كلاسيكي أو [المزخرف](../المزخرف/)) أوضح من حزمة دوال سائبة.
- حين تكون الحلقة العادية أوضح. فحلقة `for` مع `break` مبكر ومجمّعين كثيرًا ما تُقرأ أفضل من `reduce` يبني صفًّا.
- الحلقات الداخلية الحرجة للأداء حيث يُظهر التنميط أن كلفة الاستدعاء أو المصفوفات الوسيطة من `map` و`filter` المتسلسلين مهمة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يزيل بنى التحكم المكررة؛ وتصل الإصلاحات إلى مكان واحد | يضيف تحويلًا غير مباشر: الشيفرة التي تعمل تُمرر، لا تُكتب في السطر |
| يمكن تهيئة السلوك وجمعه وقت التشغيل | تُظهر آثار المكدس دوال أسهم مجهولة وإطارات مغلفات |
| المسندات والتحويلات الصغيرة سهلة التسمية والاختبار | يُنتج الإفراط سلاسل كثيفة ذكية قلة من الزملاء تستطيع قراءتها |
| تضيف المغلفات اهتمامات شاملة دون لمس مواضع الاستدعاء | الأنواع العامة للمغلفات صعبة وسهلة الخطأ بدقة |
| يطابق المفردات المدمجة لمصفوفات JavaScript ووعودها | تخصص توابع المصفوفات المتسلسلة مصفوفات وسيطة |

التوتر المحوري بين التجريد والمحلية. تتيح لك الدالة عالية الرتبة تسمية نمط وإعادة استخدامه، وهذا مكسب كبير حين يتكرر النمط وله حالات حدية دقيقة، كالإعادات. وتنقل أيضًا جزءًا من المنطق بعيدًا عن النظر، وهذه خسارة حين يضطر قارئ للقفز بين خمس دوال ضئيلة لفهم سطر واحد. سمِّ وسائط دوالك حين تشفّر قواعد عمل، وأبقِ اللامبدا المجهولة قصيرة، وتوقف عن الاستخراج حين يكون اسم التجريد أقل وضوحًا من الشيفرة التي يستبدلها.

## ملاحظات التنفيذ

- **احفظ الأنواع.** استخدم الأنواع العامة مع `Args extends unknown[]` والمعاملات الباقية للمغلفات، وأعطِ أنواع المسندات والمقارنات أسماء مثل `Predicate<T>` حتى تبقى التوقيعات مقروءة.
- **انتبه لـ`this`.** تمرير تابع استدعاءً راجعًا (`items.map(service.format)`) يفقد ربط `this` فيه. استخدم دالة سهم أو `bind`، أو اكتب التوابع خصائصَ دوال أسهم.
- **احذر الوسائط الإضافية.** يمرر `Array.prototype.map` `(value, index, array)`. و`["1", "2", "3"].map(parseInt)` يُرجع `[1, NaN, NaN]` لأن `parseInt` يقرأ الفهرس أساسًا عدديًا. غلّف الاستدعاءات الراجعة التي قد تتصادم معاملاتها الاختيارية.
- **أبقِ وسائط الدوال نقية حيث أمكن.** `map` بتحويل نقي سهل الفهم؛ و`map` بتحويل يكتب إلى قاعدة بيانات حلقة متنكرة وينبغي كتابته حلقةً.
- **سمِّ طبقات المغلفات.** `withRetry(withTiming(...))` تُقرأ من الداخل للخارج. ركّب المغلفات بمساعد، كما يصف [تركيب الدوال](../تركيب-الدوال/)، أو طبقها في قائمة مرتبة بوضوح.
- **اختبر الأجزاء منفصلة.** اختبر `withRetry` بدالة زائفة تخفق مرتين ثم تنجح، واختبر المسندات دوالَّ عادية للقيم.

## استخدامات معروفة

- `Array.prototype.map` و`filter` و`reduce` و`find` و`sort` في JavaScript، زائد `Promise.prototype.then`.
- البرمجيات الوسيطة في Express وKoa: دوال تتلقى سلسلة معالجات طلبات وتقرر إن ومتى تستدعي التالي.
- المكونات عالية الرتبة في React، دوال تأخذ مكونًا وتُرجع مكونًا محسّنًا، والخطافات التي تقبل استدعاءات راجعة.
- Lodash وRamda، مكتبتان مصنوعتان إلى حد كبير من أدوات عالية الرتبة مثل `debounce` و`throttle` و`memoize` و`partial`.
- واجهة `java.util.stream` في Java وLINQ في C#، اللتان جلبتا عمليات بأسلوب `map`/`filter`/`reduce` إلى اللغات الكائنية التوجه السائدة.
- `mapcar` في Lisp والإجراءات عالية الرتبة الكثيرة في *Structure and Interpretation of Computer Programs*، التي جعلت الفكرة ركيزة تعليمية.

## أنماط ذات صلة

- [الاستراتيجية](../الاستراتيجية/): الدالة عالية الرتبة التي تأخذ دالة هي Strategy بلا الواجهة والفئة.
- [المزخرف](../المزخرف/): الدالة التي تغلّف دالة وتُرجعها، مثل `withRetry`، الصورة الوظيفية للمزخرف.
- [الإغلاق](../الإغلاق/): تتذكر الدوال المُرجعة تهيئتها بالإغلاق عليها.
- [تركيب الدوال](../تركيب-الدوال/): عملية عالية الرتبة تجمع الدوال في خط معالجة.
- [التطبيق الجزئي](../التطبيق-الجزئي/) و[الكاري](../الكاري/): تقنيات عالية الرتبة لإنتاج دوال متخصصة من عامة.
- [الطي](../الطي/): الاجتياز عالي الرتبة الأعم؛ ويمكن كتابة `map` و`filter` كليهما طيًّا.
- [جحيم الاستدعاءات الراجعة](../جحيم-الاستدعاءات-الراجعة/): ما يحدث حين تُستخدم الاستدعاءات الراجعة لتسلسل عمل لاتزامني.

## المراجع وقراءات إضافية

- ويكيبيديا، «Higher-order function». <https://en.wikipedia.org/wiki/Higher-order_function>
- Harold Abelson وGerald Jay Sussman مع Julie Sussman، *Structure and Interpretation of Computer Programs*، الطبعة الثانية، MIT Press، 1996. القسم 1.3، «Formulating Abstractions with Higher-Order Procedures». <https://en.wikipedia.org/wiki/Structure_and_Interpretation_of_Computer_Programs>
- John Hughes، «Why Functional Programming Matters»، *The Computer Journal* 32(2)، 1989. يحاجج بأن الدوال عالية الرتبة والتقييم الكسول هما الغراء الذي يجعل البرامج النمطية ممكنة. <https://doi.org/10.1093/comjnl/32.2.98>
- Peter Norvig، «Design Patterns in Dynamic Languages»، 1996. يُظهر كيف تستبدل الدوال من الدرجة الأولى عدة أنماط كائنية التوجه. <https://norvig.com/design-patterns/>
- Kyle Simpson، *Functional-Light JavaScript*، 2017. <https://github.com/getify/Functional-Light-JS>
- Luis Atencio، *Functional Programming in JavaScript*، Manning، 2016. <https://www.manning.com/books/functional-programming-in-javascript>
- Miran Lipovača، *Learn You a Haskell for Great Good!*، No Starch Press، 2011. الفصل «Higher-Order Functions».
- TypeScript Handbook، «More on Functions». <https://www.typescriptlang.org/docs/handbook/2/functions.html>
- ويكيبيديا، «Map (higher-order function)» و«Fold (higher-order function)». <https://en.wikipedia.org/wiki/Map_(higher-order_function)> و<https://en.wikipedia.org/wiki/Fold_(higher-order_function)>
