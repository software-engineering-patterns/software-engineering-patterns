---
title: كائن الاستعلام
slug: كائن-الاستعلام
category: enterprise-application
kind: pattern
summary: مثّل استعلام قاعدة البيانات كائنًا مبنيًا من مصطلحات النطاق، يستطيع بعدها ترجمة نفسه إلى SQL أو لغة استعلام أخرى.
aliases:
  - كائن الاستعلام
  - كائن المعايير
  - استعلام المعايير
  - Query Object
  - Criteria Object
  - Criteria Query
tags:
  - object-relational-mapping
  - persistence
  - querying
  - domain-specific-language
related:
  - المستودع
  - المواصفة
  - المفسّر
  - تخطيط-البيانات-الوصفية
  - مُخطِّط-البيانات
  - الواجهة-الانسيابية
  - الباني
  - المركّب
---
# كائن الاستعلام

## ملخص

كائن الاستعلام كائن يمثّل استعلام قاعدة بيانات بمصطلحات نموذج النطاق: الحقول، والمقارنات، والتوليفات، والترتيب، والتقسيم إلى صفحات. يبنيه المستدعون بتركيب المعايير، ولا يحوّل كائن الاستعلام نفسه إلى SQL (أو استعلام مستندات، أو استدعاء واجهة برمجية) إلا في اللحظة الأخيرة. ويتيح لبقية التطبيق طرح أسئلة على قاعدة البيانات دون كتابة سلاسل SQL أو معرفة أسماء الجداول والأعمدة.

## أسماء أخرى

كائن المعايير، واستعلام المعايير. ويسمّي Hibernate وJakarta Persistence API نسختيهما Criteria API؛ وأشجار تعبيرات LINQ (الاستعلام المدمج في اللغة) في .NET قريب على مستوى اللغة.

## الغرض

ترك الشيفرة تعبّر عن الاستعلامات بمفردات النطاق، كائناتٍ قابلة للتركيب، وإبقاء الترجمة إلى لغة استعلام قاعدة البيانات في مكان واحد.

## المشكلة

تدير المكتب الخلفي لمتجر إلكتروني. لشاشة بحث الطلبات دزينة من المرشحات الاختيارية: الحالة، والحد الأدنى للإجمالي، وتاريخ التقديم بعد، ويحتوي بريد العميل، وبلد الشحن، وبضعة أخرى. وكل توليفة تنتج عبارة `WHERE` مختلفة.

تصل النسخة الأولى السلاسل: `if (filters.status) sql += " AND status = '" + filters.status + "'"`. وتعمل حتى يبحث أحدهم عن عميل اسمه O'Brien فينكسر الاستعلام، وعندها أيضًا تدرك أنها كانت ثغرة [حقن SQL](https://en.wikipedia.org/wiki/SQL_injection) طوال الوقت. وتستخدم النسخة الثانية العناصر النائبة، لكن الشيفرة الآن تشابك من عدادات الفهارس، وأسماء الأعمدة (`total_cents`، و`placed_at`، و`ship_country`) متناثرة عبر طبقة الخدمة، وحين يعيد فريق قاعدة البيانات تسمية `ship_country` إلى `shipping_country_code` تبحث عن سلاسل حرفية عبر قاعدة الشيفرة.

ثم يريد فريق التقارير المرشحات نفسها لتصدير CSV، وتريد أداة خدمة العملاء «طلبات هذا العميل التي ما زالت مفتوحة»، وهي المنطق نفسه مجددًا. وتنحرف كل نسخة من شيفرة بناء السلاسل قليلًا. ما تحتاجه طريقة لوصف «الطلبات المعلقة أو المدفوعة، فوق 100 دولار، المقدمة هذا الشهر» قيمةً، تمررها، وتعيد استخدامها، وتختبرها، وتدع قطعة شيفرة واحدة تحوّلها إلى SQL صحيح.

## السياق والقوى المؤثرة

- **تُجمّع الاستعلامات ديناميكيًا.** تعني المرشحات الاختيارية، وترتيبات الفرز التي يختارها المستخدم، والتقسيم إلى صفحات أن نص SQL لا يُعرف حتى وقت التشغيل.
- **سلاسل SQL هشة.** تدعو السلاسل المبنية يدويًا أخطاء الحقن، والأخطاء المطبعية، وعدم تطابق العناصر النائبة التي لا تظهر إلا حين يعمل الاستعلام.
- **يفكر المستدعون بمصطلحات النطاق.** تعرف طبقة الخدمة «الطلبات» و«الإجمالي»، لا `orders.total_cents`.
- **ينبغي أن تكون معرفة المخطط في مكان واحد.** تجعل أسماء الأعمدة المتناثرة عبر الشيفرة كل إعادة تسمية مطاردة.
- **ينبغي أن تكون الاستعلامات قابلة لإعادة الاستخدام والاختبار.** ينبغي أن تخدم المعايير نفسها شاشة، وتصديرًا، واختبارًا، ومن الأفضل دون قاعدة بيانات.
- **التجريد قد يتسرب أو يكلّف.** قد تخفي لغة استعلام خاصة بك أي SQL يعمل فعلًا، ولا تغطي أبدًا كل ما يستطيعه SQL.

## الحل

نمذج الاستعلام شجرة من الكائنات. تقارن المعايير الورقية حقل نطاق واحدًا بقيمة (`total >= 10000`، و`status in (pending, paid)`). وتدمج المعايير المركّبة غيرها بـ`and` و`or`. ويحمل كائن الاستعلام المعايير إضافة إلى الترتيب والتقسيم إلى صفحات، ويكشف طريقة تصيّر الشجرة كلها نص استعلام بمعاملات مربوطة. وأسماء الحقول أسماء نطاق؛ ويستخدم كائن الاستعلام معلومات الربط، كثيرًا من [تخطيط البيانات الوصفية](../تخطيط-البيانات-الوصفية/)، لترجمتها إلى أعمدة.

هذا نمط [المفسّر](../المفسّر/) مطبقًا على الاستعلامات: شجرة المعايير البنية المجردة، والتصيير إلى SQL تفسير واحد. ولأن الشجرة مجرد بيانات، تستطيع إضافة تفسيرات أخرى، مثل تقييمها على كائنات في الذاكرة للاختبارات أو التخزين المؤقت.

المشاركون:

- **المعيار**: شرط ورقي على حقل واحد، أو مركّب يدمج معايير أخرى ([المركّب](../المركّب/)).
- **كائن الاستعلام**: يحمل المعايير، والترتيب، والتقسيم إلى صفحات؛ ويقدّم [الواجهة الانسيابية](../الواجهة-الانسيابية/) لبنائها.
- **ربط الحقول**: يترجم أسماء حقول النطاق إلى أسماء أعمدة.
- **المصيِّر**: يمر على شجرة المعايير وينتج نص استعلام مع معاملات. كثيرًا ما يكون طريقة على الاستعلام نفسه.
- **المنفِّذ**: عادةً [المستودع](../المستودع/) أو [مُخطِّط البيانات](../مُخطِّط-البيانات/)، يشغّل الاستعلام المصيَّر ويحوّل الصفوف إلى كائنات نطاق.

## البنية

```mermaid
classDiagram
    class Query~T~ {
        +where(criterion) Query
        +orderBy(field, direction) Query
        +page(number, size) Query
        +toSql(table, columns) SqlText
        +matches(entity: T) boolean
    }
    class Criterion~T~ {
        <<union>>
    }
    class Comparison {
        field
        op
        value
    }
    class InList {
        field
        values
    }
    class Junction {
        op: and or
        criteria
    }
    class OrderRepository {
        +search(query) Order[]
    }
    Query o-- Criterion
    Criterion <|-- Comparison
    Criterion <|-- InList
    Criterion <|-- Junction
    Junction o-- Criterion
    OrderRepository --> Query : renders and runs
```

يبني العميل `Query` بإضافة معايير بمصطلحات النطاق. ويحمل `Junction` معايير أخرى، فتشكّل شروط `and` و`or` المتداخلة اعتباطيًا شجرة. ويطلب المستودع من الاستعلام تصيير نفسه على جدول وخريطة حقل إلى عمود، وينفّذ النص الناتج بمعاملاته، ويربط الصفوف عائدة بالطلبات. ويمكن تقييم الشجرة نفسها مباشرة على الكائنات بـ`matches`.

## مثال

ابدأ بنوع النطاق والمعايير. تستخدم الدوال المساعدة نظام الأنواع حتى يخفق `gte("totalCents", "lots")` أو `eq("stauts", "paid")` في الترجمة.

```typescript
export type OrderStatus = "pending" | "paid" | "shipped" | "cancelled";

export interface Order {
  id: string;
  customerEmail: string;
  status: OrderStatus;
  totalCents: number;
  shippingCountry: string;
  placedAt: Date;
}

type Field<T> = keyof T & string;
type Scalar = string | number | boolean | Date;

export type Criterion<T> =
  | { kind: "compare"; field: Field<T>; op: "=" | "<>" | ">" | ">=" | "<" | "<="; value: Scalar }
  | { kind: "in"; field: Field<T>; values: readonly Scalar[] }
  | { kind: "contains"; field: Field<T>; text: string }
  | { kind: "junction"; op: "AND" | "OR"; criteria: readonly Criterion<T>[] };

export const eq = <T, K extends Field<T>>(field: K, value: T[K] & Scalar): Criterion<T> =>
  ({ kind: "compare", field, op: "=", value });
export const gte = <T, K extends Field<T>>(field: K, value: T[K] & Scalar): Criterion<T> =>
  ({ kind: "compare", field, op: ">=", value });
export const lt = <T, K extends Field<T>>(field: K, value: T[K] & Scalar): Criterion<T> =>
  ({ kind: "compare", field, op: "<", value });
export const isIn = <T, K extends Field<T>>(field: K, values: readonly (T[K] & Scalar)[]): Criterion<T> =>
  ({ kind: "in", field, values });
export const contains = <T, K extends Field<T>>(field: K, text: string): Criterion<T> =>
  ({ kind: "contains", field, text });
export const anyOf = <T>(...criteria: Criterion<T>[]): Criterion<T> =>
  ({ kind: "junction", op: "OR", criteria });
```

يجمع كائن الاستعلام المعايير، والترتيب، والتقسيم إلى صفحات، ويعرف تفسيرين: تصيير SQL والمطابقة في الذاكرة.

```typescript
export type ColumnMap<T> = Record<Field<T>, string>;
export interface SqlText {
  text: string;
  params: unknown[];
}

export class Query<T> {
  private readonly criteria: Criterion<T>[] = [];
  private readonly ordering: { field: Field<T>; direction: "ASC" | "DESC" }[] = [];
  private limit?: number;
  private offset = 0;

  where(criterion: Criterion<T>): this {
    this.criteria.push(criterion);
    return this;
  }

  orderBy(field: Field<T>, direction: "ASC" | "DESC" = "ASC"): this {
    this.ordering.push({ field, direction });
    return this;
  }

  page(pageNumber: number, pageSize: number): this {
    this.limit = pageSize;
    this.offset = (Math.max(pageNumber, 1) - 1) * pageSize;
    return this;
  }

  toSql(table: string, columns: ColumnMap<T>): SqlText {
    const params: unknown[] = [];
    const bind = (value: unknown) => `$${params.push(value)}`;

    const render = (c: Criterion<T>): string => {
      switch (c.kind) {
        case "compare":
          return `${columns[c.field]} ${c.op} ${bind(c.value)}`;
        case "in":
          return c.values.length ? `${columns[c.field]} = ANY(${bind(c.values)})` : "FALSE";
        case "contains":
          return `${columns[c.field]} ILIKE ${bind(`%${c.text.replace(/[\\%_]/g, "\\$&")}%`)}`;
        case "junction":
          return c.criteria.length
            ? `(${c.criteria.map(render).join(` ${c.op} `)})`
            : c.op === "AND" ? "TRUE" : "FALSE";
      }
    };

    let text = `SELECT * FROM ${table}`;
    if (this.criteria.length) text += ` WHERE ${this.criteria.map(render).join(" AND ")}`;
    if (this.ordering.length) {
      text += ` ORDER BY ${this.ordering.map((o) => `${columns[o.field]} ${o.direction}`).join(", ")}`;
    }
    if (this.limit !== undefined) text += ` LIMIT ${bind(this.limit)} OFFSET ${bind(this.offset)}`;
    return { text, params };
  }

  // A second interpretation of the same tree, for in-memory fakes and caches.
  matches(entity: T): boolean {
    const test = (c: Criterion<T>): boolean => {
      if (c.kind === "junction") {
        return c.op === "AND" ? c.criteria.every(test) : c.criteria.some(test);
      }
      const actual = entity[c.field] as unknown;
      switch (c.kind) {
        case "in":
          return c.values.some((v) => sameValue(actual, v));
        case "contains":
          return String(actual).toLowerCase().includes(c.text.toLowerCase());
        case "compare":
          return compare(actual, c.op, c.value);
      }
    };
    return this.criteria.every(test);
  }
}

const comparable = (v: unknown) => (v instanceof Date ? v.getTime() : v) as string | number | boolean;
const sameValue = (a: unknown, b: unknown) => comparable(a) === comparable(b);

function compare(a: unknown, op: string, b: unknown): boolean {
  const [x, y] = [comparable(a), comparable(b)];
  switch (op) {
    case "=": return x === y;
    case "<>": return x !== y;
    case ">": return x > y;
    case ">=": return x >= y;
    case "<": return x < y;
    default: return x <= y;
  }
}
```

ربط الأعمدة المكان الوحيد الذي يظهر فيه المخطط. ويشغّل مستودع الاستعلام:

```typescript
export interface Sql {
  query<Row>(text: string, params?: readonly unknown[]): Promise<Row[]>;
}

const orderColumns: ColumnMap<Order> = {
  id: "id",
  customerEmail: "customer_email",
  status: "status",
  totalCents: "total_cents",
  shippingCountry: "shipping_country_code",
  placedAt: "placed_at",
};

interface OrderRow {
  id: string;
  customer_email: string;
  status: OrderStatus;
  total_cents: number;
  shipping_country_code: string;
  placed_at: Date;
}

export class OrderRepository {
  constructor(private readonly db: Sql) {}

  async search(query: Query<Order>): Promise<Order[]> {
    const { text, params } = query.toSql("orders", orderColumns);
    const rows = await this.db.query<OrderRow>(text, params);
    return rows.map((r) => ({
      id: r.id,
      customerEmail: r.customer_email,
      status: r.status,
      totalCents: r.total_cents,
      shippingCountry: r.shipping_country_code,
      placedAt: r.placed_at,
    }));
  }
}
```

تترجم شاشة البحث نموذجها إلى استعلام، دون اسم عمود أو جزء SQL واحد:

```typescript
interface OrderSearchForm {
  statuses?: OrderStatus[];
  minTotalCents?: number;
  emailContains?: string;
  placedAfter?: Date;
  page?: number;
}

export function orderSearch(form: OrderSearchForm): Query<Order> {
  const q = new Query<Order>();
  if (form.statuses?.length) q.where(isIn<Order, "status">("status", form.statuses));
  if (form.minTotalCents !== undefined) q.where(gte<Order, "totalCents">("totalCents", form.minTotalCents));
  if (form.emailContains) q.where(contains<Order, "customerEmail">("customerEmail", form.emailContains));
  if (form.placedAfter) q.where(gte<Order, "placedAt">("placedAt", form.placedAfter));
  return q.orderBy("placedAt", "DESC").page(form.page ?? 1, 50);
}

const query = orderSearch({ statuses: ["pending", "paid"], minTotalCents: 10_000, emailContains: "o'brien" });
console.log(query.toSql("orders", orderColumns));
// { text: "SELECT * FROM orders WHERE status = ANY($1) AND total_cents >= $2
//          AND customer_email ILIKE $3 ORDER BY placed_at DESC LIMIT $4 OFFSET $5",
//   params: [["pending", "paid"], 10000, "%o'brien%", 50, 0] }

const results = await new OrderRepository(db).search(query);

// The same query object filters an in-memory list in a unit test:
const fixture: Order[] = [
  { id: "o1", customerEmail: "kate.obrien@example.com", status: "paid", totalCents: 12_500, shippingCountry: "IE", placedAt: new Date() },
];
console.log(new Query<Order>().where(anyOf<Order>(eq<Order, "status">("status", "paid"), lt<Order, "totalCents">("totalCents", 500))).matches(fixture[0]!));
```

الفاصلة العليا في البريد غير مؤذية لأن كل قيمة معامل مربوط، ولمست إعادة تسمية عمود البلد سطرًا واحدًا في `orderColumns`. ووسائط الأنواع الصريحة موجودة فقط لأن الدوال المساعدة عامة على الكيان؛ وفي قاعدة شيفرة حقيقية ستربطها مرة واحدة، مثلًا بكائن `orderCriteria` صغير دواله محددة الأنواع لـ`Order`.

## متى تستخدمه

- حين تُبنى الاستعلامات ديناميكيًا من مرشحات اختيارية، وخيارات فرز، وتقسيم إلى صفحات، ويصبح وصل السلاسل غير آمن أو غير مقروء.
- حين تريد أن يستعلم المستدعون بمصطلحات النطاق وتُبقي أسماء الأعمدة وتفاصيل لهجة SQL في طبقة واحدة.
- حين يجب أن تعمل المعايير نفسها في عدة أماكن: شاشة، وتصدير، ومهمة خلفية، واختبارات.
- حين تريد مستودعًا مزيفًا في الذاكرة في الاختبارات يحترم الاستعلامات نفسها التي تحترمها قاعدة البيانات الحقيقية.
- حين تبني [المستودع](../المستودع/) وتريد طريقة `matching(query)` عامة بدلًا من قائمة طويلة من الباحثات ذات الغرض الخاص.
- حين تستهدف أكثر من واجهة خلفية (SQL إضافة إلى فهرس بحث، مثلًا) وتريد تمثيل استعلام واحدًا بعدة مصيِّرات.

## متى لا تستخدمه

- حين تكون استعلاماتك قليلة وثابتة. فطريقة مستودع مسمّاة بعبارة SQL مكتوبة يدويًا ذات معاملات أوضح وأسهل ضبطًا.
- حين تستخدم مسبقًا مخطِّط كائنات علائقيًا أو باني استعلامات بواجهة معايير جيدة، أو LINQ، أو بانيًا آمن الأنواع مثل Kysely. فاستخدم ذلك بدلًا من كتابة واحد خاص بك.
- حين تحتاج الاستعلامات ميزات SQL تتجاوز المعايير البسيطة: دوال النوافذ، وتعبيرات الجداول المشتركة العودية، والربطات الجانبية، وتلميحات خاصة بالمورّد. فستتأخر لغة استعلام محلية الصنع، وSQL الخام الخيار الصادق.
- حين يكون المطلب قاعدة عمل («الطلب متأخر إن...») تُقيَّم في الغالب في الذاكرة. فتلك [المواصفة](../المواصفة/)؛ وقد يصيّرها كائن استعلام، لكن القاعدة هي المغزى.
- للتقارير والتحليلات، حيث يحتاج المحللون SQL كاملًا. امنحهم عروضًا واتصالًا للقراءة فقط، لا واجهة استعلام النطاق الخاصة بك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| استعلامات معبّر عنها بمصطلحات النطاق، مستقلة عن أسماء الأعمدة | تجريد آخر للتعلم؛ ويجب أن يعرف المطورون أي SQL ينتجه |
| معاملات مربوطة بالبناء، تزيل أخطاء الحقن المبنية بالسلاسل | لا يغطي أبدًا كل SQL؛ وتحتاج الاستعلامات المعقدة فتحة هروب |
| تتركب المعايير، فتكون المرشحات قابلة لإعادة الاستخدام عبر الشاشات والمهام | قد يكون SQL المولَّد أصعب ضبطًا من المكتوب يدويًا |
| مكان واحد للتغيير حين يتغير المخطط أو اللهجة | كتابة كائن استعلام كامل الميزات مهمة كبيرة؛ وعادةً ينبغي ألا تفعل |
| الاستعلامات قيم: سهلة التسجيل، والتخزين المؤقت، والاختبار، والتمرير | قد يختلف التفسيران في الذاكرة وSQL (الترتيب الأبجدي، ومعالجة الفراغ، وحالة الأحرف) |
| تستطيع عدة مصيِّرات استهداف واجهات خلفية مختلفة | يتطلب أمان أنواع أسماء الحقول والقيم تحديد أنواع عامًا حذرًا |

التوتر المحوري بين التجريد والوصول إلى القوة الكاملة لقاعدة البيانات. يمنحك كائن الاستعلام الأمان، وإعادة الاستخدام، ومفردات نطاق، ويخفي قاعدة البيانات بما يكفي لأن تنسى ما يفعله. والنقطة المثلى الفئة الكبيرة من القوائم المصفّاة اليومية وعمليات البحث، حيث المعايير بسيطة والتركيب مهم. وحين يحتاج استعلام حرفة SQL حقيقية، اخرج من كائن الاستعلام، واكتب SQL، وامنحه اسمًا في المستودع. ويشير فاولر إلى أن كائن الاستعلام الكامل متطور البناء وأن أغلب الفرق تحصل على واحد من أداة ربط بدلًا من كتابته بنفسها. وتصمد تلك النصيحة أكثر اليوم، حين توجد بناة استعلامات ومخطِّطات كائنات علائقية ناضجة في كل لغة رئيسية.

## ملاحظات التنفيذ

- **فضّل عدم القابلية للتغيير لإعادة الاستخدام.** يعدّل المثال للإيجاز. فإن كانت الاستعلامات مشتركة (استعلام أساسي توسّعه عدة شاشات)، اجعل كل طريقة بناء تعيد نسخة جديدة حتى لا يستطيع مستدعٍ تغيير استعلام آخر.
- **أبقِ المصيِّر مدركًا للهجة.** تختلف صياغة العناصر النائبة (`$1` مقابل `?`)، و`ILIKE`، و`= ANY(...)`، وصياغة التقسيم إلى صفحات بين قواعد البيانات. ضع خيارات اللهجة في المصيِّر، لا في المعايير.
- **اهرب من أحرف البدل في أنماط `LIKE`.** تمنع المعاملات المربوطة الحقن، لكن مستخدمًا يكتب `%` ما زال يغيّر معنى النمط.
- **راقب التفسيرين.** إن قيّمت الاستعلامات في الذاكرة للاختبارات، يجب أن تطابق النتائج قاعدة البيانات في حساسية حالة الأحرف، ومقارنات الفراغ، والمناطق الزمنية. واحتفظ باختبار تكامل يشغّل الاستعلامات نفسها على قاعدة بيانات حقيقية.
- **ضع قائمة بيضاء للحقول القابلة للفرز والتصفية.** أخذ أسماء الحقول من معاملات الطلب آمن فقط حين تُفحص مقابل خريطة الأعمدة، وهو ما تفعله حقول `keyof` محددة الأنواع وقت الترجمة لكن لا عند حد HTTP.
- **فكر في الاستعلام بالمثال.** لعمليات البحث بالمساواة البسيطة، يمكن لكائن نطاق جزئي («طلبات بهذه الحالة وهذا البلد») أن يعمل استعلامًا، ويبني كائن الاستعلام المعايير من حقوله غير الفارغة.
- **سجّل SQL المصيَّر.** تصحيح كائن استعلام دون رؤية مخرجاته تخمين.

## استخدامات معروفة

- يبني Criteria API في Hibernate وJakarta Persistence Criteria API الاستعلامات رسومَ كائنات تُترجم إلى SQL.
- يمثّل LINQ في .NET الاستعلامات على `IQueryable` أشجار تعبيرات، يترجمها Entity Framework Core إلى SQL.
- تركّب لغة تعبيرات SQL وواجهة استعلام ORM في SQLAlchemy كائنات `select()` من تعبيرات الأعمدة وتصيّرها لكل لهجة.
- Kysely وKnex.js بناة استعلامات لـTypeScript وJavaScript يمثّلون الاستعلامات كائنات ويترجمونها إلى SQL بمعاملات مربوطة.
- يدعم Spring Data JPA الاستعلام بالمثال والمواصفات فوق Jakarta Persistence Criteria API.

## أنماط ذات صلة

- [المستودع](../المستودع/): يقبل كائنات الاستعلام كثيرًا (`matching(query)`) وينفّذها؛ المستودع المجموعة، وكائن الاستعلام السؤال.
- [المواصفة](../المواصفة/): كائن قاعدة نطاق بـ`isSatisfiedBy`؛ يستطيع كائن الاستعلام تصيير المواصفات إلى SQL، لكن المواصفة أولًا محمول عمل.
- [المفسّر](../المفسّر/): كائن الاستعلام مفسّر للغة استعلام صغيرة، وتصيير SQL تفسير واحد.
- [تخطيط البيانات الوصفية](../تخطيط-البيانات-الوصفية/): يوفّر ترجمة الحقل إلى عمود التي تتيح للاستعلامات استخدام أسماء النطاق.
- [مُخطِّط البيانات](../مُخطِّط-البيانات/): يشغّل الاستعلام المصيَّر ويحوّل الصفوف إلى كائنات.
- [المركّب](../المركّب/): تشكّل معايير `and` و`or` المتداخلة شجرة مركّبة.
- [الواجهة الانسيابية](../الواجهة-الانسيابية/): الأسلوب المعتاد لبناء الاستعلامات خطوة خطوة.
- [الباني](../الباني/): ذو صلة في أسلوب البناء؛ يجمّع الباني منتجًا، بينما كائن الاستعلام هو المنتج نفسه ويستطيع تفسير نفسه.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. مدخل الفهرس الأصلي، بما في ذلك علاقته بالمفسّر والاستعلام بالمثال. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Query Object»، Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/queryObject.html>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. انظر المفسّر والمركّب.
- Eric Evans وMartin Fowler، «Specifications». الورقة التي تربط كائنات المواصفة بتوليد الاستعلامات. <https://martinfowler.com/apsupp/spec.pdf>
- Oracle، «Using the Criteria API to Create Queries»، The Java EE 7 Tutorial. <https://docs.oracle.com/javaee/7/tutorial/persistence-criteria.htm>
- Microsoft، «Language Integrated Query (LINQ)»، توثيق C#. <https://learn.microsoft.com/en-us/dotnet/csharp/linq/>
- Microsoft، «Querying Data»، توثيق Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/querying/>
- توثيق Kysely. <https://kysely.dev/>
- ويكيبيديا، «Query by Example». <https://en.wikipedia.org/wiki/Query_by_Example>
