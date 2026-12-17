---
title: المواصفة
slug: المواصفة
category: object-oriented-design
kind: pattern
summary: غلّف قاعدة أعمال تجيب عن «هل يستوفي هذا الكائن الشروط؟» في كائن خاص بها، حتى يمكن تسمية القاعدة، وجمعها بـand وor وnot، وإعادة استخدامها للفحص والاستعلام والبناء.
aliases:
  - المواصفة
  - كائن المواصفة
  - المعايير
  - Specification
  - Specification object
  - Criteria
tags:
  - domain-driven-design
  - business-rules
  - predicates
  - composition
related:
  - المركّب
  - المفسّر
  - كائن-الاستعلام
  - المستودع
  - الاستراتيجية
  - كائن-القيمة
  - محرك-القواعد
  - الزائر
---
# المواصفة

## ملخص

المواصفة كائن صغير له سؤال واحد يجيب عنه: هل يستوفي هذا المرشح القاعدة؟ وتحوّل قاعدة أعمال مثل «الطلبات المؤهلة للإرسال في اليوم نفسه» إلى شيء مسمّى قابل للاختبار، بدلًا من تعبير منطقي منسوخ عبر الخدمات والاستعلامات والشاشات. وتُجمع المواصفات بـ`and` و`or` و`not`، فتُبنى القواعد المعقدة من بسيطة، وتستطيع القاعدة نفسها التحقق من كائن في الذاكرة، أو اختيار الكائنات المطابقة من التخزين، أو وصف ما يجب أن يكون عليه كائن جديد.

## أسماء أخرى

كائن المواصفة. وتسمّي مكتبات وواجهات استعلام كثيرة الفكرة نفسها المعايير (Criteria) (مثل Criteria API في Hibernate وصنف `Criteria` في Doctrine)، وإن كانت تلك عادةً أقرب إلى [كائن الاستعلام](../كائن-الاستعلام/) لأنها تصف استعلامات قواعد بيانات لا قواعد مجال.

## الغرض

فصل بيان كيفية مطابقة مرشح عن المرشح نفسه وعن الشيفرة التي تستخدم المطابقة. وامنح كل قاعدة أعمال اسمًا من المجال، واجعلها قيمة من الدرجة الأولى يمكن تمريرها وجمعها، واستخدم تعريفًا واحدًا للقاعدة في كل مكان تنطبق فيه.

## المشكلة

تخيّل نظام إدارة مستودعات لبائع تجزئة عبر الإنترنت. تَعِد الأعمال بالإرسال في اليوم نفسه للطلبات المدفوعة، والمقدّمة قبل موعد الثانية ظهرًا، والمشحونة إلى الولايات المتحدة أو كندا، والخالية من المواد الخطرة (التي تحتاج إلى معالجة خاصة وتخرج على شاحنة منفصلة).

تظهر تلك القاعدة في أربعة أماكن على الأقل. تعرض صفحة الدفع شارة «يُشحن اليوم». وتسحب مهمة مجدولة كل الطلبات المؤهلة من قاعدة البيانات في الثانية وخمس دقائق وتسلّمها لفريق الالتقاط. وتعيد محطة التغليف فحص الطلب قبل طباعة الملصق، لأن الطلب قد يُلغى أو يُعدّل بعد التقاطه. وتصفّي لوحة دعم العملاء الطلبات بالطريقة نفسها حتى يجيب الوكلاء عن «لماذا لم يُشحن طلبي اليوم؟».

في النسخة الأولى، لكل مكان نسخته:

```typescript
// checkout badge
const shipsToday = order.status === "paid" && order.placedAt < cutoff && ["US", "CA"].includes(order.shippingCountry) && !order.hasHazardousItems;

// nightly job
const rows = await db.query("SELECT * FROM orders WHERE status = 'paid' AND placed_at < ? AND shipping_country IN ('US','CA')", [cutoff]);
```

اكتشف الخطأ: نسيت نسخة SQL شرط المواد الخطرة. ولم يلاحظ أحد حتى ظهرت منصة نقّالة من بطاريات الليثيوم على الشاحنة الخطأ. ثم يضيف التسويق قاعدة تمنح عملاء الفئة الذهبية الإرسال في اليوم نفسه حتى الرابعة عصرًا، ويجب إجراء التغيير في أربعة ملفات كتبتها ثلاثة فرق، ونسخة SQL بلغة مختلفة عن البقية. القاعدة موجودة في الأعمال، ويتحدث عنها الجميع باسمها، ومع ذلك ليس للشيفرة مكان واحد يقول ما هي.

## السياق والقوى المؤثرة

- **للقواعد أسماء في المجال.** يقول الناس «مؤهل لليوم نفسه»، و«فاتورة متأخرة»، و«دفعة عالية المخاطر». والشيفرة التي لا تملك إلا تعبيرات منطقية مجهولة تفقد تلك المفردات، التي يسمّيها [التصميم الموجّه بالمجال](https://en.wikipedia.org/wiki/Domain-driven_design) اللغة الشائعة.
- **تُعاد القواعد استخدامًا في أدوار مختلفة.** تتحقق القاعدة نفسها من كائن واحد، وتختار كائنات كثيرة من التخزين، وأحيانًا توجّه إنشاء كائن جديد.
- **تتغير القواعد باستقلال عن الكيانات التي تحكم عليها.** ينبغي ألا ينمو صنف `Order` بطريقة جديدة كلما اخترع أحدهم طريقة جديدة لتصنيف الطلبات.
- **تُبنى القواعد من قواعد أصغر.** «مؤهل لليوم نفسه» اقتران أربعة شروط أبسط، كلٌّ منها مفيد وحده.
- **يحتاج التخزين إلى شكل مختلف عن الذاكرة.** لا تستطيع قاعدة البيانات تشغيل محمول TypeScript لديك؛ وتحميل كل صف للتصفية في الذاكرة لا يتوسع.
- **اللاتوجيه يكلّف المقروئية.** شرط `if` لمرة واحدة على حقلين أوضح من تسلسل أصناف، وشروط كثيرة لا يُعاد استخدامها أبدًا.

## الحل

أنشئ كائنًا لكل قاعدة بطريقة محمول واحدة، تُسمّى اصطلاحًا `isSatisfiedBy(candidate)`، تعيد `true` أو `false`. والطريقة [محمول](https://en.wikipedia.org/wiki/Predicate_(mathematical_logic)) بمعنى المناطقة: عبارة عن مرشح إما صحيحة أو خاطئة. وامنح كل مواصفة اسمًا من المجال. وأضف مُركِّبات (`and` و`or` و`not`) تبني مواصفات مركّبة من أبسط، متبعةً قوانين [الجبر البولياني](https://en.wikipedia.org/wiki/Boolean_algebra).

يحدد إريك إيفانز ومارتن فاولر، أول من وصفا النمط، ثلاثة استخدامات:

1. **التحقق**: افحص هل يستوفي كائن واحد قاعدة («هل ما زال هذا الطلب مؤهلًا؟»).
2. **الاختيار**: أوجد كل الكائنات في مجموعة أو مخزن تستوفي قاعدة («أعطني كل طلب مؤهل»).
3. **البناء حسب الطلب**: صِف ما يجب أن يستوفيه كائن جديد، ودع مولّدًا أو مخطِّطًا ينشئ واحدًا يلائمه («جمّع شحنة تستوفي هذه القيود»).

المشاركون هم:

- **المواصفة**: الواجهة بـ`isSatisfiedBy` وطرق المُركِّبات.
- **المواصفات الورقية**: قواعد ملموسة مثل `IsPaid` أو `ShipsTo`، تحمل كلٌّ منها معاملاتها (وقت الموعد النهائي، والبلدان المسموحة).
- **المواصفات المركّبة**: `And` و`Or` و`Not`، التي تحمل مواصفات أخرى وتجمع إجاباتها. وهذا نمط [المركّب](../المركّب/) مطبّقًا على القواعد.
- **المرشح**: كائن المجال الجاري الحكم عليه، الذي لا يعرف شيئًا عن المواصفات.
- **العملاء**: الخدمات، وتطبيقات [المستودع](../المستودع/)، والمتحققات التي تتلقى مواصفة وتسألها أسئلة.

المواصفة [كائن القيمة](../كائن-القيمة/) طبيعي: غير قابلة للتغيير، ومعرّفة بمعاملاتها، وآمنة للمشاركة.

## البنية

```mermaid
classDiagram
    class Specification~T~ {
        <<abstract>>
        +isSatisfiedBy(candidate) boolean
        +toSql() SqlFragment
        +and(other) Specification~T~
        +or(other) Specification~T~
        +not() Specification~T~
    }
    class IsPaid
    class PlacedBefore {
        -cutoff: Date
    }
    class ShipsTo {
        -countries: string[]
    }
    class AndSpecification {
        -left: Specification~T~
        -right: Specification~T~
    }
    class OrSpecification
    class NotSpecification {
        -inner: Specification~T~
    }
    Specification <|-- IsPaid
    Specification <|-- PlacedBefore
    Specification <|-- ShipsTo
    Specification <|-- AndSpecification
    Specification <|-- OrSpecification
    Specification <|-- NotSpecification
    AndSpecification o--> Specification : left, right
    OrSpecification o--> Specification : left, right
    NotSpecification o--> Specification : inner
    OrderRepository ..> Specification : findMatching(spec)
```

تحمل المواصفات الورقية معاملات وتقيّم شرطًا واحدًا. وتحمل المواصفات المركّبة مواصفات أخرى وتجمع نتائجها، فتصبح قاعدة مثل «مدفوع ومقدّم قبل الموعد وغير خطر» شجرة صغيرة. ويستطيع كل عقدة الإجابة عن سؤالين: «هل يستوفيك هذا الكائن في الذاكرة؟» و«أي شرط SQL يعبّر عنك؟». ويأخذ المستودع أي مواصفة ويحوّلها إلى استعلام، فتعيش القاعدة في مكان واحد بالضبط.

## مثال

يوفّر الصنف الأساسي المُركِّبات. وتطبّق كل مواصفة فحصًا في الذاكرة وترجمة إلى شرط SQL ذي معاملات، فيخدم الكائن نفسه التحقق والاختيار.

```typescript
export interface SqlFragment {
  text: string;
  params: readonly unknown[];
}

export abstract class Specification<T> {
  abstract isSatisfiedBy(candidate: T): boolean;
  abstract toSql(): SqlFragment;

  and(other: Specification<T>): Specification<T> {
    return new AndSpecification(this, other);
  }
  or(other: Specification<T>): Specification<T> {
    return new OrSpecification(this, other);
  }
  not(): Specification<T> {
    return new NotSpecification(this);
  }
}

class AndSpecification<T> extends Specification<T> {
  constructor(private readonly left: Specification<T>, private readonly right: Specification<T>) {
    super();
  }
  isSatisfiedBy(candidate: T): boolean {
    return this.left.isSatisfiedBy(candidate) && this.right.isSatisfiedBy(candidate);
  }
  toSql(): SqlFragment {
    const l = this.left.toSql();
    const r = this.right.toSql();
    return { text: `(${l.text} AND ${r.text})`, params: [...l.params, ...r.params] };
  }
}

class OrSpecification<T> extends Specification<T> {
  constructor(private readonly left: Specification<T>, private readonly right: Specification<T>) {
    super();
  }
  isSatisfiedBy(candidate: T): boolean {
    return this.left.isSatisfiedBy(candidate) || this.right.isSatisfiedBy(candidate);
  }
  toSql(): SqlFragment {
    const l = this.left.toSql();
    const r = this.right.toSql();
    return { text: `(${l.text} OR ${r.text})`, params: [...l.params, ...r.params] };
  }
}

class NotSpecification<T> extends Specification<T> {
  constructor(private readonly inner: Specification<T>) {
    super();
  }
  isSatisfiedBy(candidate: T): boolean {
    return !this.inner.isSatisfiedBy(candidate);
  }
  toSql(): SqlFragment {
    const i = this.inner.toSql();
    return { text: `(NOT ${i.text})`, params: i.params };
  }
}
```

القواعد الخاصة بالمجال صغيرة، ومسمّاة، وذات معاملات. ويعرف كلٌّ منها عموده، فتبقى تفاصيل SQL خارج الخدمات التي تستخدمها.

```typescript
export type OrderStatus = "pending" | "paid" | "shipped" | "canceled";
export type CustomerTier = "standard" | "gold";

export interface Order {
  id: string;
  status: OrderStatus;
  placedAt: Date;
  shippingCountry: string;
  hasHazardousItems: boolean;
  customerTier: CustomerTier;
}

export class IsPaid extends Specification<Order> {
  isSatisfiedBy(order: Order): boolean {
    return order.status === "paid";
  }
  toSql(): SqlFragment {
    return { text: "status = ?", params: ["paid"] };
  }
}

export class PlacedBefore extends Specification<Order> {
  constructor(private readonly cutoff: Date) {
    super();
  }
  isSatisfiedBy(order: Order): boolean {
    return order.placedAt.getTime() < this.cutoff.getTime();
  }
  toSql(): SqlFragment {
    return { text: "placed_at < ?", params: [this.cutoff] };
  }
}

export class ShipsTo extends Specification<Order> {
  private readonly countries: ReadonlySet<string>;
  constructor(countries: readonly string[]) {
    super();
    if (countries.length === 0) throw new Error("ShipsTo needs at least one country");
    this.countries = new Set(countries);
  }
  isSatisfiedBy(order: Order): boolean {
    return this.countries.has(order.shippingCountry);
  }
  toSql(): SqlFragment {
    const list = [...this.countries];
    return { text: `shipping_country IN (${list.map(() => "?").join(", ")})`, params: list };
  }
}

export class ContainsHazardousItems extends Specification<Order> {
  isSatisfiedBy(order: Order): boolean {
    return order.hasHazardousItems;
  }
  toSql(): SqlFragment {
    return { text: "has_hazardous_items = TRUE", params: [] };
  }
}

export class IsTier extends Specification<Order> {
  constructor(private readonly tier: CustomerTier) {
    super();
  }
  isSatisfiedBy(order: Order): boolean {
    return order.customerTier === this.tier;
  }
  toSql(): SqlFragment {
    return { text: "customer_tier = ?", params: [this.tier] };
  }
}
```

صارت قاعدة الأعمال تُقرأ تقريبًا كالجملة التي سيستخدمها فريق العمليات. وتبنيها دالة مصنع ليوم معيّن، ما يُبقي الساعة خارج المواصفات نفسها:

```typescript
export function sameDayDispatch(day: { standardCutoff: Date; goldCutoff: Date }): Specification<Order> {
  const beforeCutoff = new PlacedBefore(day.standardCutoff).or(
    new IsTier("gold").and(new PlacedBefore(day.goldCutoff)),
  );
  return new IsPaid()
    .and(beforeCutoff)
    .and(new ShipsTo(["US", "CA"]))
    .and(new ContainsHazardousItems().not());
}
```

يقبل المستودع أي مواصفة طلب ويحوّلها إلى استعلام. ولا يحتاج أبدًا إلى طريقة جديدة مثل `findPaidUnshippedNonHazardousOrdersBefore`:

```typescript
interface Database {
  query<R>(sql: string, params: readonly unknown[]): Promise<R[]>;
}

interface OrderRow {
  id: string;
  status: OrderStatus;
  placed_at: Date;
  shipping_country: string;
  has_hazardous_items: boolean;
  customer_tier: CustomerTier;
}

export class OrderRepository {
  constructor(private readonly db: Database) {}

  async findMatching(spec: Specification<Order>, limit = 500): Promise<Order[]> {
    const where = spec.toSql();
    const rows = await this.db.query<OrderRow>(
      `SELECT id, status, placed_at, shipping_country, has_hazardous_items, customer_tier
       FROM orders WHERE ${where.text} ORDER BY placed_at LIMIT ?`,
      [...where.params, limit],
    );
    return rows.map((r) => ({
      id: r.id,
      status: r.status,
      placedAt: r.placed_at,
      shippingCountry: r.shipping_country,
      hasHazardousItems: r.has_hazardous_items,
      customerTier: r.customer_tier,
    }));
  }
}
```

إليك المواصفة نفسها مستخدمة للاختيار في مهمة الإرسال وللتحقق في محطة التغليف:

```typescript
declare const db: Database;
declare function printLabel(order: Order): Promise<void>;
declare function moveToNextDayQueue(order: Order): Promise<void>;

const today = {
  standardCutoff: new Date("2026-12-11T14:00:00-05:00"),
  goldCutoff: new Date("2026-12-11T16:00:00-05:00"),
};
const eligible = sameDayDispatch(today);
const orders = new OrderRepository(db);

// Selection: the 2:05 p.m. job pulls every qualifying order in one query.
const batch = await orders.findMatching(eligible);

// Validation: the packing station rechecks each order, which may have changed since it was picked.
for (const order of batch) {
  if (eligible.isSatisfiedBy(order)) await printLabel(order);
  else await moveToNextDayQueue(order);
}
```

لا يمكن أن يتكرر خطأ قسم المشكلة: شرط المواد الخطرة موجود مرة واحدة، ويأتي كلٌّ من SQL والفحص في الذاكرة من الشجرة نفسها. والاختبار مباشر أيضًا. تحصل كل ورقة على حفنة من الاختبارات المدفوعة بالجداول، وتحصل `sameDayDispatch` على اختبارات تُقرأ كقاعدة الأعمال («طلب ذهبي مقدّم في الثالثة عصرًا إلى كندا مؤهل»)، دون أي قاعدة بيانات.

## متى تستخدمه

- حين يكون لقاعدة أعمال تصنّف الكائنات اسم في المجال وتظهر في أكثر من مكان، مثل شارة في الواجهة، ومهمة دفعية، ومتحقق.
- حين تحتاج إلى القاعدة نفسها لفحص كائن واحد واختيار كثير من التخزين، وتريد تعريفًا واحدًا يقود الاثنين.
- حين تُجمَّع القواعد من شروط أصغر مفيدة وحدها، ويجمعها المستخدمون أو التهيئة (عمليات البحث المحفوظة، وقواعد الأهلية، واستهداف العروض الترويجية).
- حين ينبت لـ[المستودع](../المستودع/) طريقة `findBy...` لكل تركيبة شروط.
- حين تريد اختبار قواعد الأهلية أو التحقق وحداتٍ عادية دون تشغيل تخزين أو خدمة.
- حين تحتاج إلى وصف قيود بناء كائن جديد، مثل المتطلبات التي يجب أن تستوفيها شحنة أو جدول أو تخصيص حاويات مولّد.

## متى لا تستخدمه

- حين يظهر الشرط مرة واحدة وطوله حقلان. فـ`if` مضمّن أو طريقة حسنة التسمية على الكيان تقول الشيء نفسه دون أنواع إضافية.
- حين تنتمي القاعدة طبيعيًا إلى الكيان ولا تعتمد إلا على حالته، مثل `order.isCanceled()`. فطريقة على كائن [نموذج النطاق](../نموذج-النطاق/) أبسط وتُبقي السلوك مع البيانات.
- حين تحتاج غالبًا إلى استعلامات قواعد بيانات مرنة مخصصة (الفرز، والربط، والإسقاطات، والتصفح). فـ[كائن الاستعلام](../كائن-الاستعلام/) أو منشئ الاستعلامات لديك أنسب؛ فالمواصفة تصف قاعدة مجال، لا استعلامًا كاملًا.
- حين يجب أن يحرّر غير المبرمجين القواعد وقت التشغيل أو تُعد بالمئات بأولويات وحل تعارضات. فذلك يشير نحو [محرك القواعد](../محرك-القواعد/).
- حين تعيد الخوارزمية شيئًا أغنى من نعم أو لا (سعرًا، أو مسارًا، أو درجة). فتلك [الاستراتيجية](../الاستراتيجية/)، لا مواصفة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تحصل قواعد الأعمال على أسماء وموطن واحد، مطابقة للغة المجال | أصناف أكثر لما كان تعبيرًا منطقيًا واحدًا |
| تُركَّب القواعد بـ`and` و`or` و`not` في قواعد جديدة دون مسارات شيفرة جديدة | قد تتباعد ترجمتا الذاكرة والتخزين ما لم تُختبرا كلتاهما |
| يخدم تعريف واحد التحقق والاختيار والبناء | ليس كل محمول يُترجم إلى SQL؛ وبعضها يفرض التصفية في الذاكرة |
| تتقلص المستودعات إلى طريقة `findMatching` واحدة بدلًا من طريقة لكل تركيبة | الأشجار المركّبة العميقة أصعب في تصحيح الأخطاء من شرط مسطّح |
| القواعد الورقية بديهية في اختبار الوحدات وسهلة إعادة الاستخدام | تمرير المواصفات إلى طبقة الاستمرارية يربطها بأنواع قواعد المجال |

التوتر المحوري بين التعبيرية والمباشرة. التعبير المنطقي المسطّح سهل القراءة مرة وصعب إبقاؤه متسقًا عبر قاعدة شيفرة؛ وشجرة المواصفات متسقة بحكم البناء وأصعب قليلًا في القراءة داخل مصحّح الأخطاء. ويستحق النمط كلفته حين تكون القاعدة مسمّاة، ومعادًا استخدامها، ومتغيرة. أبقِ المواصفات الورقية صغيرة جدًا وواضحة، وامنح المركّبات أسماء عبر دوال مصنع مثل `sameDayDispatch`، وتأكد أن لكل مواصفة تدّعي الترجمة إلى التخزين اختبارًا يثبت أن الشكلين يتفقان.

## ملاحظات التنفيذ

- **أبقِ المواصفات نقية.** ينبغي أن تقرأ `isSatisfiedBy` المرشح ومعاملاتها، ولا شيء غير ذلك. مرّر الساعة، أو الموعد النهائي، أو المستأجر عبر المُنشئ أو مصنع حتى تكون النتائج قابلة للتكرار ولا تحتاج الاختبارات إلى محاكاة.
- **اختبر الترجمتين إحداهما مقابل الأخرى.** لكل مواصفة، مرّر مجموعة كائنات تثبيت عبر `isSatisfiedBy` وعبر SQL مقابل قاعدة بيانات اختبار حقيقية، وأكّد أن الاثنين يعيدان المجموعة نفسها. وهذا يلتقط التباعد مثل اختلافات المناطق الزمنية أو معالجة `NULL`.
- **قرّر ما تفعله بالقواعد غير القابلة للترجمة.** بعض القواعد، مثل «العنوان يجتاز واجهة التحقق لدى شركة الشحن»، لا يمكن أن تصبح SQL. فإما أن تقسم المواصفة إلى جزء تخزين وجزء في الذاكرة، أو تجعل `toSql` ترمي استثناءً حتى لا يحصل مستدعٍ على نتائج خاطئة بصمت.
- **فكّر في زائر بدلًا من `toSql` على كل صنف.** وضع SQL داخل كل مواصفة يربط قواعد المجال بتقنية تخزين واحدة. وكشف الشجرة لـ[الزائر](../الزائر/)، أو لمترجم يمشي عليها، يتيح لك إضافة ترجمات (SQL، أو مرشح فهرس بحث، أو سلسلة استعلام REST) دون تحرير كل قاعدة. وكثيرًا ما يحصل مستخدمو Entity Framework على هذا مجانًا بجعل المواصفات تكشف أشجار تعبيرات LINQ.
- **اشرح الإخفاقات حين يسأل المستخدمون «لماذا لا؟».** يعيد متغير قائمة بأسماء الأوراق غير المستوفاة بدلًا من قيمة منطقية عارية. وإضافته إلى `And` رخيصة، وقيمته لا تُقدّر للوحات الدعم ورسائل التحقق.
- **استخدم الدوال للشكل الخفيف.** في TypeScript، يعطيك `type Spec<T> = (candidate: T) => boolean` مع مساعدات `and`/`or`/`not` صغيرة قواعد قابلة للتركيب في الذاكرة بلا مراسم تقريبًا. وانتقل إلى الكائنات حين تحتاج إلى الترجمة، أو أسماء للتسجيل، أو معاملات تستطيع فحصها.
- **الاندراج خيار متقدم.** يصف إيفانز وفاولر سؤال هل مواصفة أعم من أخرى («هل كل طلب يستوفي A يستوفي B أيضًا؟»). وهذا مفيد للتخزين المؤقت ولمقارنة المتطلبات، وتقصره التطبيقات الحقيقية على أنواع ورقية بسيطة لأن الحالة العامة صعبة.
- **راقب شكل الشجرة.** شجرة المواصفات [المفسّر](../المفسّر/) صغير للغة بوليانية. وإن استطاع المستخدمون بناء أشجار اعتباطية، فحدّد العمق وتحقق من الأنواع الورقية التي تقبلها قبل ترجمتها إلى استعلامات.

## استخدامات معروفة

- يوفّر Spring Data JPA واجهة `Specification<T>` بمُركِّبات `and` و`or` و`not` و`where`، تقبلها المستودعات عبر `JpaSpecificationExecutor`.
- Ardalis.Specification مكتبة .NET واسعة الاستخدام تطبّق النمط فوق Entity Framework Core؛ ويستخدمها تطبيق eShopOnWeb المرجعي من Microsoft.
- يصف دليل Microsoft لمعمارية الخدمات المصغّرة في .NET تطبيق نمط المواصفة مع مستودعات Entity Framework Core.
- يبني كتاب إيفانز *Domain-Driven Design* أمثلته الرئيسية حول الشحن وتوجيه البضائع، حيث تصف المواصفات متطلبات التوجيه التي يجب أن تستوفيها خطط الرحلات المولّدة.

## أنماط ذات صلة

- [المركّب](../المركّب/): البنية خلف `And` و`Or` و`Not`؛ وشجرة المواصفات مركّب من المحمولات.
- [المفسّر](../المفسّر/): شجرة المواصفات مفسّر صغير لتعبيرات بوليانية على كائنات المجال.
- [كائن الاستعلام](../كائن-الاستعلام/): يمثّل استعلام قاعدة بيانات كائنًا؛ أما المواصفة فتمثّل قاعدة مجال قد تُترجم إلى استعلام.
- [المستودع](../المستودع/): المستهلك الأكثر شيوعًا، يقبل مواصفة بدلًا من قائمة متنامية من طرق البحث.
- [الاستراتيجية](../الاستراتيجية/): كائن يحمل سلوكًا أيضًا، لكنه يختار بين خوارزميات تحسب نتائج؛ والمواصفة لا تجيب إلا بنعم أو لا.
- [كائن القيمة](../كائن-القيمة/): ينبغي أن تكون المواصفات قيمًا غير قابلة للتغيير معرّفة بمعاملاتها.
- [الزائر](../الزائر/): طريقة نظيفة لترجمة شجرة مواصفات إلى SQL أو لغات استعلام أخرى دون وضع شيفرة التخزين في كل قاعدة.
- [محرك القواعد](../محرك-القواعد/): البديل الأثقل حين تكون القواعد كثيرة، أو تُحرَّر خارجيًا، أو تحتاج إلى حل التعارضات.

## المراجع وقراءات إضافية

- Eric Evans وMartin Fowler، «Specifications»، 1997. الورقة التي وصفت النمط أولًا، بما في ذلك التحقق، والاختيار، والبناء حسب الطلب، والاندراج. <https://martinfowler.com/apsupp/spec.pdf>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. يقدّم المواصفة في فصل «Making Implicit Concepts Explicit» ويطوّر المواصفات القابلة للجمع في مناقشة التصميم المرن. <https://www.domainlanguage.com/ddd/>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013.
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. انظر «Query Object» و«Repository». <https://martinfowler.com/eaaCatalog/queryObject.html>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. انظر «Composite» و«Interpreter».
- Microsoft، «Implement the infrastructure persistence layer with Entity Framework Core»، .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-implementation-entity-framework-core>
- التوثيق المرجعي لـSpring Data JPA، «Specifications». <https://docs.spring.io/spring-data/jpa/reference/jpa/specifications.html>
- Steve Smith والمساهمون، Ardalis.Specification. <https://github.com/ardalis/Specification>
- ويكيبيديا، «Specification pattern». <https://en.wikipedia.org/wiki/Specification_pattern>
