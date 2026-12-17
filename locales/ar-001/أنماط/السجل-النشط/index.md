---
title: السجل النشط
slug: السجل-النشط
category: enterprise-application
kind: pattern
summary: كائن نطاق يغلّف صفًا واحدًا في قاعدة البيانات، ويحمل منطق العمل لتلك البيانات، ويعرف كيف يحمّل نفسه ويحفظها ويحذفها.
aliases:
  - السجل النشط
  - Active Record
tags:
  - persistence
  - object-relational-mapping
  - databases
  - orm
related:
  - مُخطِّط-البيانات
  - بوابة-بيانات-الصف
  - نموذج-النطاق
  - نص-المعاملة
  - حقل-الهوية
  - المستودع
  - بوابة-بيانات-الجدول
  - النوع-الأعلى-للطبقة
---
# السجل النشط

## ملخص

السجل النشط كائن يقابل صفًا واحدًا في جدول قاعدة بيانات. تعكس حقوله الأعمدة، ويحمل قواعد العمل التي تعمل على تلك البيانات، وله طرق مثل `save` و`delete` وباحثات ساكنة تقرأ الصف وتكتبه مباشرة. وهو أبسط طريقة لوضع السلوك والاستمرارية في المكان نفسه، وهذا بالضبط سبب شعبيته وبالضبط مصدر حدوده.

## الغرض

منح كل صف من جدول كائنًا يتصرف ككائن نطاق ويحفظ نفسه معًا، حتى لا يحتاج منطق العمل البسيط ذو الشكل الجدولي إلى طبقة ربط منفصلة.

## المشكلة

تبني جزء إدارة الطلبات لمتجر إلكتروني صغير. هناك جدول `orders` بمعرّف، ومعرّف عميل، وحالة، وإجمالي بالسنتات، وطابع زمني للتقديم. وقواعد العمل متواضعة: لا يمكن تقديم الطلب إلا وهو مسودة، ويجب أن يكون إجماليه موجبًا، ويمكن إلغاء الطلب المقدَّم ضمن نافذة زمنية.

إن كتبت هذه القواعد إجراءات مستقلة (انظر [نص المعاملة](../نص-المعاملة/))، يحمّل كل إجراء صفًا في سجل فضفاض، ويفحص بعض الحقول، ويكتب `UPDATE`. وبعد بضعة أشهر يكون لديك دزينة من النصوص يعيد كلٌّ منها تطبيق «هل ما زال هذا الطلب مسودة؟» بطرق مختلفة قليلًا، وتتناثر SQL جدول `orders` عبرها كلها.

وإن ذهبت في الاتجاه الآخر وبنيت [نموذج النطاق](../نموذج-النطاق/) كاملًا بـ[مُخطِّط البيانات](../مُخطِّط-البيانات/) منفصل، تكتب صنفين لكل جدول، إضافة إلى شيفرة ربط لنسخ الحقول ذهابًا وإيابًا، لكائنات شكلها مطابق مسبقًا للجدول. وهذه مراسم كثيرة لمخطط بتطابق واحد لواحد بين الصفوف والكائنات.

تريد موطنًا واحدًا واضحًا لقواعد الطلب، وموطنًا واحدًا واضحًا لـSQL جدول `orders`، ولنموذج بهذه البساطة تود أن يكونا الموطن نفسه.

## السياق والقوى المؤثرة

- **منطق النطاق بسيط وذو شكل جدولي.** يقابل كل صنف جدولًا واحدًا عن قرب، وتخص أغلب القواعد صفًا واحدًا في كل مرة.
- **سرعة المطور مهمة.** تشكّل شاشات الإنشاء، والقراءة، والتحديث، والحذف (CRUD) أغلب التطبيق، وتريدها سريعة البناء وسهلة القراءة.
- **قابلية الاكتشاف مهمة.** ينبغي أن يجد القادم الجديد كل شيء عن الطلبات في ملف واحد: الحقول، والقواعد، والاستعلامات.
- **الاقتران بالمخطط كلفة.** ربط كائنات النطاق ببنية الجدول يجعل تغييرات المخطط تتموج إلى شيفرة العمل ويجعل شيفرة العمل صعبة الاختبار دون قاعدة بيانات.
- **النطاقات المعقدة ترهق النمط.** لا تنطبق الوراثة، والمجموعات، وكائنات القيمة، والقواعد الممتدة عبر كائنات كثيرة بدقة على «كائن واحد لكل صف».
- **[عدم التوافق بين الكائنات والنموذج العلائقي](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch) حقيقي** لكنه صغير حين يُبقى نموذج الكائنات عمدًا قريبًا من النموذج العلائقي.

## الحل

أنشئ صنفًا لكل جدول. تمثّل كل نسخة صفًا واحدًا. وللصنف:

- **حقول** تقابل أعمدة الجدول واحدًا لواحد، عادةً بتحويل أنواع خفيف (طوابع زمنية إلى `Date`، وأعداد صحيحة إلى تعدادات).
- **باحثات**، عادةً طرق ساكنة مثل `find(id)` أو `findOpenForCustomer(customerId)`، تشغّل SQL وتعيد نسخًا.
- **طرق استمرارية** على النسخة: `save` (إدراج أو تحديث، حسب هل للكائن معرّف بعد) و`delete`.
- **منطق النطاق**: طرق مثل `place()` أو `cancel()` تفرض قواعد العمل وتغيّر الحقول.

المشاركون:

- **صنف السجل النشط**: مزيج البيانات، والسلوك، والاستمرارية لجدول واحد.
- **اتصال قاعدة البيانات**: اتصال أو مجموعة مشتركة تستخدمها السجلات، كثيرًا محفوظة في [السجل](../السجل/) أو معيّنة مرة عند البدء.
- **النوع الأعلى للطبقة (اختياري)**: [النوع الأعلى للطبقة](../النوع-الأعلى-للطبقة/) يطبّق الأجزاء العامة من `save`، و`delete`، و`find` مرة واحدة، فلا يعلن كل سجل محدد إلا جدوله وأعمدته. وكل إطار سجل نشط في جوهره نوع أعلى للطبقة قادر جدًا.

تعريف مارتن فاولر في *Patterns of Enterprise Application Architecture* هو التمييز الأساسي عن جيرانه: السجل النشط [بوابة بيانات الصف](../بوابة-بيانات-الصف/) أضيف إليها منطق النطاق. فبوابة بيانات الصف تغلّف أيضًا صفًا واحدًا وتعرف كيف تحفظه، لكنها غبية عمدًا: لا تحمل قواعد عمل. وما إن تضع `place()` و`cancel()` على البوابة، تكون قد أصبحت سجلًا نشطًا.

## البنية

```mermaid
classDiagram
    class Order {
        +id: number | null
        +customerId: number
        +status: OrderStatus
        +totalCents: number
        +placedAt: Date | null
        +find(id)$ Order
        +findOpenForCustomer(customerId)$ Order[]
        +place(now)
        +cancel(now)
        +save()
        +delete()
    }
    class Database {
        +query(sql, params) Row[]
    }
    class orders_table {
        id
        customer_id
        status
        total_cents
        placed_at
    }
    Order --> Database : uses
    Database --> orders_table : reads and writes
```

تستدعي شيفرة التطبيق باحثًا ساكنًا، يشغّل `SELECT`، ويبني `Order` من كل صف، ويعيده. ثم يستدعي التطبيق طرق النطاق مثل `place()`، التي تتحقق من الحقول وتغيّرها في الذاكرة. وأخيرًا يستدعي `save()`، الذي يصدر `INSERT` أو `UPDATE` لذلك الصف المنفرد. والصنف هو مفهوم النطاق والمتحدث باسم الجدول معًا.

## مثال

يستخدم المثال واجهة قاعدة بيانات دنيا بشكل برامج تشغيل Node.js الشائعة، حتى تكون شيفرة الاستمرارية مرئية. وسيولّد إطار عمل أغلب هذا لك.

```typescript
export interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
}

let database: Database | undefined;

export function configureDatabase(db: Database): void {
  database = db;
}

function db(): Database {
  if (!database) throw new Error("Database not configured");
  return database;
}

type OrderStatus = "draft" | "placed" | "canceled";

interface OrderRow {
  id: number;
  customer_id: number;
  status: OrderStatus;
  total_cents: number;
  placed_at: Date | null;
}

const CANCELLATION_WINDOW_MS = 30 * 60 * 1000;

export class Order {
  id: number | null = null;
  status: OrderStatus = "draft";
  totalCents = 0;
  placedAt: Date | null = null;

  constructor(public readonly customerId: number) {}

  // Finders

  static async find(id: number): Promise<Order | null> {
    const rows = await db().query<OrderRow>(
      "SELECT id, customer_id, status, total_cents, placed_at FROM orders WHERE id = $1",
      [id],
    );
    return rows[0] ? Order.fromRow(rows[0]) : null;
  }

  static async findOpenForCustomer(customerId: number): Promise<Order[]> {
    const rows = await db().query<OrderRow>(
      "SELECT id, customer_id, status, total_cents, placed_at FROM orders " +
        "WHERE customer_id = $1 AND status <> 'canceled' ORDER BY id",
      [customerId],
    );
    return rows.map((row) => Order.fromRow(row));
  }

  private static fromRow(row: OrderRow): Order {
    const order = new Order(row.customer_id);
    order.id = row.id;
    order.status = row.status;
    order.totalCents = row.total_cents;
    order.placedAt = row.placed_at;
    return order;
  }

  // Domain logic

  addItem(unitPriceCents: number, quantity: number): void {
    if (this.status !== "draft") throw new Error("Only draft orders can change");
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Quantity must be a positive integer");
    this.totalCents += unitPriceCents * quantity;
  }

  place(now: Date = new Date()): void {
    if (this.status !== "draft") throw new Error(`Order ${this.id} is already ${this.status}`);
    if (this.totalCents <= 0) throw new Error("Cannot place an empty order");
    this.status = "placed";
    this.placedAt = now;
  }

  cancel(now: Date = new Date()): void {
    if (this.status !== "placed" || !this.placedAt) throw new Error("Only placed orders can be canceled");
    if (now.getTime() - this.placedAt.getTime() > CANCELLATION_WINDOW_MS) {
      throw new Error("Cancellation window has closed");
    }
    this.status = "canceled";
  }

  // Persistence

  async save(): Promise<void> {
    if (this.id === null) {
      const [row] = await db().query<{ id: number }>(
        "INSERT INTO orders (customer_id, status, total_cents, placed_at) " +
          "VALUES ($1, $2, $3, $4) RETURNING id",
        [this.customerId, this.status, this.totalCents, this.placedAt],
      );
      this.id = row.id;
    } else {
      await db().query(
        "UPDATE orders SET status = $2, total_cents = $3, placed_at = $4 WHERE id = $1",
        [this.id, this.status, this.totalCents, this.placedAt],
      );
    }
  }

  async delete(): Promise<void> {
    if (this.id === null) return;
    await db().query("DELETE FROM orders WHERE id = $1", [this.id]);
    this.id = null;
  }
}
```

استخدامه يُقرأ كشيفرة كائنات عادية، وهذا كل جاذبيته:

```typescript
async function checkout(customerId: number, cart: { priceCents: number; quantity: number }[]) {
  const order = new Order(customerId);
  for (const item of cart) order.addItem(item.priceCents, item.quantity);
  order.place();
  await order.save(); // INSERT, assigns order.id
  return order.id;
}

async function cancelOrder(orderId: number): Promise<void> {
  const order = await Order.find(orderId);
  if (!order) throw new Error(`Order ${orderId} not found`);
  order.cancel();
  await order.save(); // UPDATE
}
```

لاحظ ما يعرفه صنف `Order`: قواعد عمله، واسم جدوله، وأسماء أعمدته، ولهجة SQL الخاصة به، وأين يعيش الاتصال. وهذه مسؤوليات كثيرة لصنف واحد. ولنموذج كهذا، إنه ثمن عادل لوجود كل شيء في مكان واحد. ولاحظ أيضًا أن `id` يعمل أيضًا علامةَ «هل هذا الصف جديد؟»، وهذا تطبيق صغير لـ[حقل الهوية](../حقل-الهوية/).

## متى تستخدمه

- حين يكون منطق النطاق بسيطًا: تحققات، وقيم مشتقة، وتغييرات حالة تخص في الغالب صفًا واحدًا في كل مرة.
- حين تنطبق أصنافك على الجداول عن قرب، بكائنات قيمة قليلة، ووراثة قليلة، وارتباطات معقدة قليلة.
- حين تبني تطبيقات كثيفة CRUD، أو أدوات إدارة، أو أنظمة داخلية، أو نماذج أولية حيث تهيمن سرعة التطوير.
- حين يستخدم فريقك إطارًا مبنيًا حول النمط (Ruby on Rails، أو Laravel، أو Django) ويناسب التطبيق اتجاه الإطار.
- حين تريد أن يجد المطورون الجدد حقول الجدول، وقواعده، واستعلاماته في ملف واحد.

## متى لا تستخدمه

- حين يكون نموذج النطاق غنيًا: تجميعات تمتد عبر عدة جداول، أو وراثة عميقة، أو سلوك متعدد الأشكال، أو قواعد تنسّق كائنات كثيرة. فاستخدم [نموذج النطاق](../نموذج-النطاق/) مع [مُخطِّط البيانات](../مُخطِّط-البيانات/).
- حين تريد اختبار قواعد العمل وحدويًا دون قاعدة بيانات. يمكن اختبار السجلات النشطة في الذاكرة، لكن الصنف ما زال يجر استمراريته معه، وكثيرًا ما تجعل الأطر بناء واحد دون اتصال صعبًا.
- حين يحتاج نموذج الكائنات والمخطط إلى التطور باستقلال، مثلًا حين يكون مخطط موروث محرجًا أو مشتركًا مع أنظمة أخرى.
- حين لا يوجد أي منطق عمل، بل بيانات داخلة وخارجة فقط. فـ[بوابة بيانات الصف](../بوابة-بيانات-الصف/) أو [بوابة بيانات الجدول](../بوابة-بيانات-الجدول/) عادية أبسط وأصدق.
- حين يجب أن تبقى الاستمرارية قابلة للتبديل، أو يجب تخزين الكائنات نفسها في عدة واجهات خلفية.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| شيفرة قليلة جدًا للنماذج البسيطة؛ وتولّد الأطر أغلبها | يقرن كائنات النطاق بإحكام ببنية الجدول |
| مكان واحد لكل جدول للحقول، والقواعد، والاستعلامات | منطق العمل صعب الاختبار بمعزل عن قاعدة البيانات |
| سهل التعلم والقراءة؛ شيفرة الكائنات تشبه البيانات | ينهار مع الوراثة، والمجموعات، والارتباطات المعقدة |
| تغذية راجعة سريعة لشاشات CRUD والنماذج الأولية | يشجع الاستعلامات الكسولة لكل صف التي تسبب مشكلة «استعلامات N+1» |
| دعم ناضج من الأطر في لغات كثيرة | تكبر الأصناف مع تراكم القواعد بجانب SQL والاستدعاءات الراجعة |

التوتر المحوري بين البساطة الآن والمرونة لاحقًا. يفوز السجل النشط برفض فصل النطاق عن قاعدة البيانات: حين يكون لهما الشكل نفسه، يوفّر ذلك الرفض طبقة كاملة من الشيفرة. ومع نمو النطاق أغنى من المخطط، يصبح الرفض نفسه المشكلة، لأن كل قاعدة تعيش الآن في صنف هو أيضًا جدول، ويتجاذب الشكلان. اختر السجل النشط عمدًا للنماذج التي ستبقى قريبة من جداولها، وراقب علامات تجاوزك له: أصناف نماذج سمينة، واختبارات تحتاج قاعدة بيانات لقواعد عمل خالصة، وحيل SQL لجعل الكائنات تتلاءم.

## ملاحظات التنفيذ

- **أبقِ الباحثات على الصنف والمنطق على النسخة.** طرق ساكنة للاستعلامات، وطرق نسخة للقواعد والاستمرارية. وقاوم وضع استعلامات غير ذات صلة على أي نموذج يصادف أنه قريب.
- **استخدم نوعًا أعلى للطبقة.** طبّق `save`، و`delete`، و`find` العامة مرة واحدة، مدفوعة باسم جدول وقائمة أعمدة (شكل خفيف من [تخطيط البيانات الوصفية](../تخطيط-البيانات-الوصفية/)).
- **احذر استعلامات N+1.** قد تطلق حلقة على 100 طلب تقرأ `order.customer` مئة استعلام إضافي إن كانت الارتباطات تُحمّل كسولًا (انظر [التحميل الكسول](../التحميل-الكسول/)). وتقدّم الأطر التحميل المتلهف، مثل `includes` في Rails؛ فاستخدمه في عروض القوائم.
- **احترس من الاستدعاءات الراجعة.** خطافات مثل «قبل الحفظ» و«بعد التثبيت» مريحة، لكن الآثار الجانبية المخفية فيها (إرسال رسائل البريد، واستدعاء خدمات أخرى) مصدر شائع للمفاجآت. وفضّل الاستدعاءات الصريحة في [طبقة الخدمة](../طبقة-الخدمة/) لأي شيء يتجاوز الصف نفسه.
- **الكائنات المكررة لصف واحد.** استدعاء `Order.find(42)` مرتين يعطي كائنين مستقلين؛ وتحديث كليهما يقود إلى تحديثات مفقودة. وتعالج [خريطة الهوية](../خريطة-الهوية/) أو [القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/) هذا حين يكون مهمًا.
- **الترحيل للخارج.** حين يتجاوز نموذج النمط، استخرج قواعد العمل إلى أصناف عادية أولًا، وأبقِ السجل النشط كائن استمرارية خلف [المستودع](../المستودع/)، وانتقل إلى مخطِّط بيانات تدريجيًا.

## استخدامات معروفة

- مكتبة Active Record في Ruby on Rails، المسمّاة باسم النمط، أشهر تطبيق وشكّلت كيف يتعامل جيل من أطر الويب مع الاستمرارية.
- يتبع Eloquent ORM في Laravel لـPHP النمط: تمتد النماذج من صنف أساسي وتكشف `save`، و`delete`، وطرق استعلام ساكنة.
- يمنح ORM في Django نسخ النماذج `save()` و`delete()` ويضع الاستعلامات على مدير، وهذا أسلوب السجل النشط.
- يدعم TypeORM لـTypeScript الأسلوبين؛ فالكيانات التي تمتد من `BaseEntity` تحصل على طرق السجل النشط، بينما يستخدم البديل المستودعات بأسلوب مخطِّط البيانات.
- تقدّم Yii وCakePHP وSequelize أيضًا نماذج بأسلوب السجل النشط.

## أنماط ذات صلة

- [بوابة بيانات الصف](../بوابة-بيانات-الصف/): شكل كائن واحد لكل صف نفسه بلا منطق نطاق؛ أضف قواعد العمل فتصبح سجلًا نشطًا.
- [مُخطِّط البيانات](../مُخطِّط-البيانات/): البديل الرئيسي، يفصل كائنات النطاق عن الاستمرارية كليًا، بكلفة شيفرة أكثر.
- [نموذج النطاق](../نموذج-النطاق/): السجل النشط إحدى طرق حفظ نموذج نطاق بسيط؛ والنماذج الغنية تحتاج عادةً إلى مخطِّط بيانات.
- [نص المعاملة](../نص-المعاملة/): البديل الإجرائي حين يكون المنطق أرق من أن يستحق كائنات.
- [بوابة بيانات الجدول](../بوابة-بيانات-الجدول/): كائن واحد لكل جدول بدلًا من كل صف، بلا منطق نطاق.
- [حقل الهوية](../حقل-الهوية/): كيف يتذكر كل سجل الصف الذي جاء منه.
- [النوع الأعلى للطبقة](../النوع-الأعلى-للطبقة/): الصنف الأساسي الذي تعتمد عليه أغلب تطبيقات السجل النشط.
- [المستودع](../المستودع/): طريقة لإخفاء استعلامات السجل النشط خلف واجهة شبيهة بالمجموعة عند الترحيل نحو نموذج أغنى.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. يعرّف الفصل 10 السجل النشط ويقارنه ببوابة بيانات الصف ومخطِّط البيانات. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Active Record»، Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/activeRecord.html>
- Martin Fowler، «OrmHate»، martinfowler.com، 2012. رأي متوازن فيما تستطيع مخطِّطات الكائنات العلائقية فعله وما لا تستطيعه. <https://martinfowler.com/bliki/OrmHate.html>
- Ruby on Rails Guides، «Active Record Basics». <https://guides.rubyonrails.org/active_record_basics.html>
- Ruby on Rails Guides، «Active Record Query Interface»، بما في ذلك التحميل المتلهف لتجنب استعلامات N+1. <https://guides.rubyonrails.org/active_record_querying.html>
- توثيق Laravel، «Eloquent: Getting Started». <https://laravel.com/docs/eloquent>
- توثيق TypeORM، «Active Record vs Data Mapper». <https://typeorm.io/docs/guides/active-record-data-mapper/>
- Harry Percival وBob Gregory، *Architecture Patterns with Python*، O'Reilly Media، 2020. يشرح الفصل 2 لماذا يُبقي المؤلفان نموذج النطاق مستقلًا عن مخطِّط الكائنات العلائقي. <https://www.cosmicpython.com/book/chapter_02_repository.html>
- ويكيبيديا، «Active record pattern». <https://en.wikipedia.org/wiki/Active_record_pattern>
