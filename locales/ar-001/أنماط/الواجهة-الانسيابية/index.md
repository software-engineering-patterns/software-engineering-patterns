---
title: الواجهة الانسيابية
slug: الواجهة-الانسيابية
category: object-oriented-design
kind: pattern
summary: صمّم واجهة برمجية تتسلسل فيها الاستدعاءات وتُقرأ كجملة في مجال المشكلة، عادةً بجعل كل طريقة تعيد كائنًا يقدّم الخطوة المعقولة التالية.
aliases:
  - الواجهة الانسيابية
  - واجهة برمجية انسيابية
  - تسلسل الطرق
  - Fluent Interface
  - Fluent API
  - Method chaining
tags:
  - api-design
  - dsl
  - readability
  - method-chaining
related:
  - الباني
  - باني-بيانات-الاختبار
  - كائن-الاستعلام
  - فصل-الأوامر-عن-الاستعلامات
  - سلاسل-الرسائل
  - الكائن-غير-القابل-للتغيير
  - المواصفة
  - حالة-النوع
---
# الواجهة الانسيابية

## ملخص

الواجهة الانسيابية واجهة برمجية مصممة للمقروئية عند موضع الاستدعاء: تسلسل استدعاءات مثل `orders().paid().placedInLast(30).largestFirst().first(20)`، فتُقرأ الشيفرة قريبًا مما سيقوله خبير المجال. والآلية هي [تسلسل الطرق](https://en.wikipedia.org/wiki/Method_chaining)، حيث يعيد كل استدعاء كائنًا يُستدعى عليه التالي، لكن النمط يتعلق بتصميم لغة داخلية صغيرة، لا بإعادة `this`. وقد سمّاه مارتن فاولر وإريك إيفانز (Eric Evans) عام 2005.

## أسماء أخرى

الواجهة البرمجية الانسيابية (Fluent API). وكثيرًا ما يُستخدم تسلسل الطرق مرادفًا، لكنه التقنية فقط؛ فسلسلة من الضوابط العامة متسلسلة دون أن تكون انسيابية. ويعامل كتاب فاولر *Domain-Specific Languages* الواجهات الانسيابية طريقةً لبناء [لغة خاصة بالمجال](https://en.wikipedia.org/wiki/Domain-specific_language) (DSL) داخلية.

## الغرض

جعل واجهة برمجية تُقرأ كوصف لما يريده المستدعي، باختيار أسماء الطرق من المجال وتشكيل أنواع إرجاعها بحيث يقود كل استدعاء طبيعيًا إلى التالي. ويشدد مدخل فاولر في مدونته على أن الهدف الرئيسي هو انسياب الشيفرة الناتجة، وأن التصميم من أجل ذلك الانسياب يتطلب جهدًا أكبر من تصميم واجهة برمجية عادية من الأوامر والاستعلامات.

## المشكلة

تأمل شاشة سجل الطلبات في أداة مكتب خلفي. يصفّي وكلاء الدعم الطلبات بالعميل، والحالة، والنطاق الزمني، والقيمة الدنيا، ويرتبونها، ويتصفحونها صفحة صفحة. ونمت في المستودع طريقة بحث:

```typescript
const results = await repo.searchOrders(
  "cust-77",
  ["paid", "shipped"],
  new Date("2026-11-01"),
  undefined,
  50_000,
  "total_cents",
  "DESC",
  20,
);
```

لا يستطيع أحد قراءة ذلك الاستدعاء دون فتح توقيع الطريقة. أي `undefined` هذه؟ هل `50_000` حد أدنى أم أقصى، بالدولارات أم بالسنتات؟ وإضافة «الطلبات التي فيها استرداد» تعني معاملًا تاسعًا وتعديلات عند كل موضع استدعاء. هذه [قائمة المعاملات الطويلة](../قائمة-المعاملات-الطويلة/)، والإصلاح المعتاد، كائن خيارات، يساعد في التسمية لكنه ما زال يُقرأ كاستمارة لا كطلب، ولا يفعل شيئًا لمنع التركيبات المتناقضة مثل ضبط «الأحدث أولًا» و«الأكبر أولًا» معًا.

وهناك أيضًا مشكلة إعادة استخدام. تريد أداة الدعم، وتصدير المالية، ولوحة الاحتيال كلٌّ منها تنويعات طفيفة على البحث الأساسي نفسه («الطلبات المدفوعة أو المشحونة التي تزيد قيمتها على 500 دولار في آخر 30 يومًا»). ومع قائمة معاملات، ينسخ كلٌّ منها الوسائط الأساسية ويعدّل واحدة.

## السياق والقوى المؤثرة

- **تُقرأ مواضع الاستدعاء أكثر بكثير من تعريفات الواجهة البرمجية.** الواجهة المستخدمة في مئات الأماكن تردّ جهد التصميم الإضافي أضعافًا.
- **مفردات المجال تساعد.** `placedInLast(30)` تقول أكثر من `{ placedFrom: subDays(now, 30) }`.
- **الأجزاء الاختيارية تتركب بحرية.** لعمليات البحث، والاستعلامات، وتجهيزات الاختبار، والتهيئة أجزاء اختيارية كثيرة بلا ترتيب ثابت.
- **بعض الأجزاء يجب أن تأتي بترتيب.** «كل 15 دقيقة بين 9 و17» لا معنى لها في صيغة «بين 9 و17 كل».
- **التسلسل يتصادم مع [فصل الأوامر عن الاستعلامات](../فصل-الأوامر-عن-الاستعلامات/).** الطريقة التي تعدّل الحالة وتعيد كائنًا للتسلسل معًا أمر واستعلام في آن.
- **تصحيح السلاسل أصعب.** التعبير الطويل يضع خطوات كثيرة على سطر واحد، ما يضر بتتبعات المكدس ونقاط التوقف.
- **السلاسل القابلة للتغيير تتشارك المراجع.** إن كان كل استدعاء يغيّر ويعيد `this`، فسيتداخل مستدعيان يتشاركان كائنًا أساسيًا.

## الحل

صمّم كائنًا طرقه مسمّاة بلغة المجال وتعيد كائنًا تتاح عليه الطريقة المعقولة التالية. وأنهِ السلسلة بطريقة نهائية تنتج النتيجة (`toSql()` أو `build()` أو `execute()`).

اختيارات تجعل الواجهة الانسيابية جيدة لا مجرد متسلسلة:

- **سمِّ الطرق للقارئ.** `largestFirst()` بدلًا من `orderBy("total_cents", "DESC")`. ويسمّي فاولر الواجهة الانسيابية نوعًا من اللغات الداخلية الخاصة بالمجال لهذا السبب بالضبط.
- **أعِد كائنات جديدة بدلًا من التغيير.** يعيد كل استدعاء [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/) جديدًا، فيمكن مشاركة السلاسل الجزئية وتوسيعها بأمان.
- **استخدم الأنواع لتوجيه الترتيب حين يهم الترتيب.** تعيد الواجهة التدريجية نوعًا مختلفًا في كل مرحلة، فلا يعرض المحرر إلا الخطوات التالية الصالحة، وهذا شكل خفيف من [حالة النوع](../حالة-النوع/).
- **احتفظ بعملية نهائية واضحة.** بناء الوصف وتنفيذه منفصلان، ما يُبقي السلسلة خالية من الآثار الجانبية حتى النهاية.

المشاركون هم:

- **الكائن الانسيابي**: يحمل الوصف المتراكم ويكشف طرق التسلسل.
- **أنواع المراحل** (اختيارية): واجهات تقيّد الطرق المتاحة في كل خطوة.
- **الطريقة النهائية**: تحوّل الوصف إلى نتيجة.
- **العميل**: يكتب السلسلة.

تتداخل الواجهة الانسيابية مع [الباني](../الباني/) لكنها ليست الشيء نفسه. يفصل الباني بناء كائن معقد عن تمثيله، وقد يكون انسيابيًا أو لا. والواجهة الانسيابية قد لا تبني شيئًا إطلاقًا: مكتبات التأكيد، وخطوط أنابيب التدفقات، وواجهات توجيه HTTP انسيابية دون أن تكون بُناة. وتختلف أيضًا عن رائحة [سلاسل الرسائل](../سلاسل-الرسائل/): `order.getCustomer().getAddress().getCity()` تتنقل عبر أحشاء كائنات مختلفة، بينما تواصل السلسلة الانسيابية الحديث إلى كائن مفاهيمي واحد.

## البنية

```mermaid
classDiagram
    class OrderSearch {
        -state: SearchState
        +forCustomer(id) OrderSearch
        +inStatus(statuses) OrderSearch
        +placedInLast(days) OrderSearch
        +worthAtLeast(cents) OrderSearch
        +largestFirst() OrderSearch
        +first(n) OrderSearch
        +toSql() SqlQuery
    }
    class SearchState {
        <<immutable>>
    }
    class SqlQuery {
        +text: string
        +values: unknown[]
    }
    OrderSearch *-- SearchState
    OrderSearch ..> OrderSearch : returns new
    OrderSearch ..> SqlQuery : produces
```

تنسخ كل طريقة تسلسل `SearchState` الحالية، وتغيّر جزءًا واحدًا، وتعيد `OrderSearch` جديدة. لا شيء مشترك أو متغير، فيمكن تخزين بحث أساسي في ثابت وتوسيعه من مستدعين كثيرين. وتحوّل `toSql()` النهائية الوصف إلى [الاستعلام ذو المعاملات](../الاستعلام-ذو-المعاملات/)، وعندها فقط يلمس شيء قاعدة البيانات.

## مثال

يتحدث الكائن الانسيابي لغة عمليات البحث عن الطلبات. وهو غير قابل للتغيير: تعيد كل طريقة نسخة جديدة عبر أداة مساعدة خاصة.

```typescript
type OrderStatus = "pending" | "paid" | "shipped" | "canceled";

interface SearchState {
  readonly customerId?: string;
  readonly statuses: readonly OrderStatus[];
  readonly placedFrom?: Date;
  readonly minTotalCents?: number;
  readonly sort: { readonly column: "placed_at" | "total_cents"; readonly direction: "ASC" | "DESC" };
  readonly limit: number;
}

interface SqlQuery { text: string; values: unknown[] }

export class OrderSearch {
  private constructor(private readonly state: SearchState) {}

  static orders(): OrderSearch {
    return new OrderSearch({ statuses: [], sort: { column: "placed_at", direction: "DESC" }, limit: 100 });
  }

  forCustomer(customerId: string): OrderSearch { return this.#with({ customerId }); }

  inStatus(...statuses: OrderStatus[]): OrderSearch { return this.#with({ statuses }); }

  paid(): OrderSearch { return this.inStatus("paid", "shipped"); }

  placedInLast(days: number, now: Date = new Date()): OrderSearch {
    if (days <= 0) throw new RangeError("days must be positive");
    return this.#with({ placedFrom: new Date(now.getTime() - days * 86_400_000) });
  }

  worthAtLeast(cents: number): OrderSearch { return this.#with({ minTotalCents: cents }); }

  largestFirst(): OrderSearch { return this.#with({ sort: { column: "total_cents", direction: "DESC" } }); }

  newestFirst(): OrderSearch { return this.#with({ sort: { column: "placed_at", direction: "DESC" } }); }

  first(n: number): OrderSearch {
    if (!Number.isInteger(n) || n < 1 || n > 500) throw new RangeError("page size must be 1-500");
    return this.#with({ limit: n });
  }

  toSql(): SqlQuery {
    const where: string[] = [];
    const values: unknown[] = [];
    const param = (v: unknown) => { values.push(v); return `$${values.length}`; };

    const s = this.state;
    if (s.customerId) where.push(`customer_id = ${param(s.customerId)}`);
    if (s.statuses.length) where.push(`status = ANY(${param(s.statuses)})`);
    if (s.placedFrom) where.push(`placed_at >= ${param(s.placedFrom)}`);
    if (s.minTotalCents !== undefined) where.push(`total_cents >= ${param(s.minTotalCents)}`);

    const text = [
      "SELECT id, customer_id, status, total_cents, placed_at FROM orders",
      where.length ? `WHERE ${where.join(" AND ")}` : "",
      `ORDER BY ${s.sort.column} ${s.sort.direction}`,
      `LIMIT ${param(s.limit)}`,
    ].filter(Boolean).join(" ");
    return { text, values };
  }

  #with(patch: Partial<SearchState>): OrderSearch {
    return new OrderSearch({ ...this.state, ...patch });
  }
}
```

صارت مواضع الاستدعاء تُقرأ كالطلب الذي سيقدّمه وكيل دعم، والقواعد المشتركة آمنة لأن لا شيء يتغير:

```typescript
const now = new Date("2026-12-11T12:00:00Z");

// A named, reusable base search.
const bigRecentOrders = OrderSearch.orders().paid().worthAtLeast(50_000).placedInLast(30, now);

const supportView = bigRecentOrders.forCustomer("cust-77").newestFirst().first(20);
const financeView = bigRecentOrders.largestFirst().first(500);

console.log(supportView.toSql());
// {
//   text: "SELECT ... FROM orders WHERE customer_id = $1 AND status = ANY($2) AND placed_at >= $3
//          AND total_cents >= $4 ORDER BY placed_at DESC LIMIT $5",
//   values: ["cust-77", ["paid", "shipped"], 2026-11-11T12:00:00.000Z, 50000, 20]
// }
console.log(financeView.toSql().text.includes("customer_id")); // false: the base was not changed
```

حين يهم الترتيب، تستخدم الواجهة التدريجية نوعًا لكل مرحلة. هنا يجب أن يذكر جدول تذكيرات التكرار، ثم الوحدة، ثم النافذة الزمنية، ولن يعرض المحرر شيئًا آخر:

```typescript
interface ReminderSchedule { intervalMinutes: number; window: { from: string; to: string } | "always" }

interface UnitStep { minutes(): WindowStep; hours(): WindowStep }
interface WindowStep { between(from: string, to: string): ReminderSchedule; anyTime(): ReminderSchedule }

function every(n: number): UnitStep {
  const window = (intervalMinutes: number): WindowStep => ({
    between: (from, to) => ({ intervalMinutes, window: { from, to } }),
    anyTime: () => ({ intervalMinutes, window: "always" }),
  });
  return { minutes: () => window(n), hours: () => window(n * 60) };
}

const paymentReminder = every(4).hours().between("09:00", "18:00");
// every(4).between(...) is a compile error: UnitStep has no 'between'
```

## متى تستخدمه

- حين تُستدعى واجهة برمجية من أماكن كثيرة وتكون مقروئية مواضع الاستدعاء أهم من حجم التطبيق.
- حين يكون للطلبات أجزاء اختيارية كثيرة تتركب بحرية: مرشحات البحث، وبُناة الاستعلامات، وتجهيزات الاختبار، وعملاء HTTP، ومخططات التحقق.
- حين تبني لغة داخلية خاصة بمجال له مفرداته، مثل الجداول الزمنية، أو قواعد التسعير، أو التوجيه.
- حين تريد مشاركة تهيئات جزئية (استعلام أساسي، أو طلب افتراضي) وتوسيعها بأمان، وهو ما يدعمه الكائن الانسيابي غير القابل للتغيير جيدًا.
- حين يكون للخطوات ترتيب طبيعي تستطيع الأنواع فرضه، فتمنع الواجهة التدريجية التسلسلات غير الصالحة وقت الترجمة.
- حين يكون إعداد الاختبار صاخبًا؛ فيجعل [باني بيانات الاختبار](../باني-بيانات-الاختبار/) الانسيابي كل اختبار لا يذكر إلا ما يهمه.

## متى لا تستخدمه

- حين يكون للواجهة البرمجية معاملات مطلوبة قليلة ولا اختيارية. فاستدعاء دالة عادي بمعاملات مسمّاة أوضح.
- حين يكون للطرق آثار جانبية يحتاج المستدعون إلى رؤيتها. فإخفاء كتابة في قاعدة البيانات في منتصف سلسلة فخ لتصحيح الأخطاء؛ أبقِ الأوامر منفصلة عن الوصف الانسيابي.
- حين ستحتاج السلسلة إلى تفرع أو حلقات أو معالجة أخطاء في منتصفها. فالشيفرة الانسيابية لا تُقرأ جيدًا إلا حين تكون خطية؛ وإن بنى المستدعون السلاسل بعبارات `if` حول كل خطوة، فقد يكون كائن الخيارات أوضح.
- حين لا تستطيع تحمّل جهد التصميم. فالواجهة نصف الانسيابية بأسماء عامة (`.set("x", 1).set("y", 2)`) تعطيك كلف التسلسل دون المقروئية.
- حين يكون التغيير مطلوبًا للأداء وسيُشارك الكائن. فالكائن الانسيابي القابل للتغيير الذي يعيد `this` يستدعي أخطاء تشارك المراجع.
- حين لا تكون للمجال مفردات مستقرة بعد. فالأسماء الانسيابية تثبّت لغة قد تتغير؛ انتظر حتى تستقر المصطلحات.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُقرأ مواضع الاستدعاء كعبارات المجال | جهد تصميم وتطبيق أكبر من واجهة برمجية عادية |
| تتركب الأجزاء الاختيارية دون قوائم معاملات طويلة | تُطمس كل طريقة تسلسل [فصل الأوامر عن الاستعلامات](../فصل-الأوامر-عن-الاستعلامات/) ما لم يكن الكائن غير قابل للتغيير |
| تتيح السلاسل غير القابلة للتغيير مشاركة التهيئات الجزئية بأمان | السلاسل الطويلة أصعب في التصحيح وتعطي تتبعات مكدس أقل دقة |
| توجّه الأنواع التدريجية المستدعين وتمنع التسلسلات غير الصالحة | تتكاثر أنواع المراحل وقد يصعب على الصائنين تتبعها |
| يصبح الإكمال التلقائي في المحررات توثيقًا | الطرق المسمّاة للقراءة قد تكون محرجة الاستدعاء منفردة أو من لغات أخرى |

التوتر المحوري بين المقروئية للمستدعين والبساطة للمطبّقين. تركّز الواجهة الانسيابية التعقيد داخل الواجهة البرمجية، بتسمية متأنية، وحالة منسوخة، وأحيانًا نوع لكل مرحلة، حتى يصبح كل موضع استدعاء أبسط. وهذه مقايضة جيدة لواجهة برمجية تُستخدم في مئات الأماكن وسيئة لأداة مساعدة داخلية لها ثلاثة مستدعين. وما زال تحذير فاولر في ملاحظته الأصلية ساريًا: يذهب الجهد إلى جعل النتيجة تُقرأ بانسياب، وإن لم تكن مستعدًا لبذله، فالواجهة البرمجية التقليدية أفضل.

## ملاحظات التنفيذ

- **فضّل الكائنات الانسيابية غير القابلة للتغيير.** إعادة نسخة جديدة من كل استدعاء تزيل أخطاء تشارك المراجع وتجعل نتيجة أي سلسلة جزئية قيمة قابلة لإعادة الاستخدام.
- **افصل الوصف عن التنفيذ.** دع السلسلة تبني وصفًا ونفّذه في استدعاء نهائي واحد، كما تفعل `toSql()` هنا، أو كما تؤجل تدفقات Java العمل حتى عملية نهائية.
- **تحقق مبكرًا.** افحص الوسائط في كل خطوة (`first(0)` ترمي استثناءً فورًا) حتى تشير الأخطاء إلى الاستدعاء السيئ، لا إلى الطريقة النهائية.
- **نسّق السلاسل باستدعاء واحد في كل سطر.** تفعل المنسّقات مثل Prettier هذا للسلاسل الطويلة؛ فتعمل الفروقات ونقاط التوقف سطرًا سطرًا.
- **لا تستخدم أنواع المراحل إلا حيث يكون الترتيب حقيقيًا.** كل واجهة مرحلة شيء يجب أن يفهمه الصائن. وللخيارات الحرة الترتيب، يكفي نوع انسيابي واحد.
- **اشتقاق الأصناف الانسيابية محرج.** تعيد الطرق الموروثة النوع الأساسي وتفقد طرق الصنف الفرعي. ويساعد نوع `this` متعدد الأشكال في TypeScript للواجهات القابلة للتغيير؛ وللواجهات غير القابلة للتغيير، فضّل التركيب أو نوعًا ذاتيًا عامًا.
- **أبقِ المفردات متسقة.** اختر زمنًا وأسلوبًا واحدًا (`placedInLast` و`worthAtLeast`) والتزم به، كما تفعل في أي [الواجهة الكاشفة عن النية](../الواجهة-الكاشفة-عن-النية/).
- **اختبر بالقراءة.** أفضل مراجعة لواجهة برمجية انسيابية مجموعة من مواضع الاستدعاء الواقعية؛ فإن لم تُقرأ جيدًا بصوت عالٍ، فأعد التسمية.

## استخدامات معروفة

- jMock، مكتبة المحاكاة لـJava، هي المثال الذي استخدمه فاولر حين سمّى النمط؛ وكتب مؤلفاها، ستيف فريمان (Steve Freeman) ونات برايس (Nat Pryce)، عن تطوير لغتها المضمّنة الخاصة بالمجال.
- واجهة Stream في Java (`list.stream().filter(...).map(...).collect(...)`) وصياغة الطرق في LINQ في .NET خطوط أنابيب انسيابية بتنفيذ مؤجل.
- تعبّر بُناة SQL مثل jOOQ لـJava، وKnex وKysely لـTypeScript، عن الاستعلامات سلاسلَ انسيابية.
- تستخدم مكتبات التأكيد مثل Chai (`expect(total).to.be.above(0)`) وAssertJ سلاسل انسيابية لتُقرأ كالجمل.
- أشاعت jQuery معالجة DOM الانسيابية في JavaScript (`$("#cart").addClass("open").fadeIn()`).
- تبني مكتبات المخططات مثل Zod أدوات التحقق بانسيابية (`z.string().email().max(254)`).
- `HttpRequest.Builder` في Java باني انسيابي في المكتبة القياسية.

## أنماط ذات صلة

- [الباني](../الباني/): كثيرًا ما يُطبَّق بانسيابية، لكنه يتعلق ببناء كائن معقد؛ والواجهة الانسيابية لا يلزمها أن تبني شيئًا.
- [باني بيانات الاختبار](../باني-بيانات-الاختبار/): باني انسيابي متخصص في تجهيزات اختبار مقروءة.
- [كائن الاستعلام](../كائن-الاستعلام/): البحث الانسيابي عن الطلبات أعلاه كائن استعلام بسطح انسيابي.
- [المواصفة](../المواصفة/): قواعد أعمال قابلة للتركيب كثيرًا ما تُجمع بانسيابية (`isPaid().and(isLarge())`).
- [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/): الأساس الأكثر أمانًا للواجهة الانسيابية.
- [حالة النوع](../حالة-النوع/): الفكرة الكامنة خلف الواجهات التدريجية، ترميز التسلسلات الصالحة في الأنواع.
- [فصل الأوامر عن الاستعلامات](../فصل-الأوامر-عن-الاستعلامات/): المبدأ الذي تلويه الواجهات الانسيابية القابلة للتغيير، وتحترمه غير القابلة للتغيير.
- [سلاسل الرسائل](../سلاسل-الرسائل/): الرائحة التي تبدو مشابهة لكنها تتنقل عبر أحشاء كائنات كثيرة.

## المراجع وقراءات إضافية

- Martin Fowler، «FluentInterface»، مدونة bliki، 2005. الملاحظة التي سمّت النمط، المصاغ مع إريك إيفانز. <https://martinfowler.com/bliki/FluentInterface.html>
- Martin Fowler مع Rebecca Parsons، *Domain-Specific Languages*، Addison-Wesley، 2010. يتناول Method Chaining وExpression Builder وتقنيات اللغات الداخلية الخاصة بالمجال ذات الصلة. <https://martinfowler.com/books/dsl.html>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. خلفية عن الواجهات الكاشفة للنية والدوال الخالية من الآثار الجانبية.
- Steve Freeman وNat Pryce، «Evolving an Embedded Domain-Specific Language in Java»، في *Companion to OOPSLA 2006*، ACM، 2006. تاريخ تصميم الواجهة البرمجية الانسيابية لـjMock.
- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. البند 2، «Consider a builder when faced with many constructor parameters»، يعرض بانيًا انسيابيًا.
- توثيق Java SE، «Interface Stream». <https://docs.oracle.com/javase/8/docs/api/java/util/stream/Stream.html>
- Microsoft Learn، «Language Integrated Query (LINQ)». <https://learn.microsoft.com/en-us/dotnet/csharp/linq/>
- ويكيبيديا، «Fluent interface». <https://en.wikipedia.org/wiki/Fluent_interface>
