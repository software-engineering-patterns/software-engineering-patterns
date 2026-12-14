---
title: مشكلة استعلامات N+1
slug: مشكلة-استعلامات-n+1
category: anti-patterns
kind: anti-pattern
summary: يحمّل الكود قائمة باستعلام واحد ثم يشغّل استعلامًا إضافيًا لكل عنصر لتحميل البيانات المرتبطة، فصفحة ينبغي أن تكلف رحلة أو رحلتي ذهاب وإياب إلى قاعدة البيانات تكلف المئات.
aliases:
  - مشكلة استعلامات N+1
  - استعلامات N+1
  - مشكلة N+1
  - N+1 Query Problem
  - N+1 Selects
  - SELECT N+1
  - N+1 Problem
tags:
  - performance
  - databases
  - orm
  - data-access
related:
  - الإدخال-والإخراج-الثرثار
  - الجلب-الزائد
  - التحميل-الكسول
  - قاعدة-البيانات-المشغولة
  - مُخطِّط-البيانات
  - السجل-النشط
  - خريطة-الهوية
  - الطلب-المجمّع
---
# مشكلة استعلامات N+1

## ملخص

تحدث مشكلة استعلامات N+1 حين تجلب قائمة من N سجلًا أبًا باستعلام واحد، ثم تمر عليها وتصدر استعلامًا منفصلًا لكلٍّ منها لتحميل البيانات المرتبطة. فيصبح الاستعلام الواحد N+1، وكل واحد من تلك الاستعلامات يدفع [رحلة ذهاب وإياب](https://en.wikipedia.org/wiki/Round-trip_delay) شبكية كاملة إضافةً إلى التحليل والتخطيط في قاعدة البيانات. وهي أشيع خطأ أداء في التطبيقات التي تستخدم مكتبة [ربط كائني علائقي](https://en.wikipedia.org/wiki/Object%E2%80%93relational_mapping) (ORM)، لأن التحميل الكسول يجعل الاستعلامات الإضافية غير مرئية في الكود.

## أسماء أخرى

N+1 selects، أو SELECT N+1، أو ببساطة «الـN+1». ويكتبها بعض الناس «1+N»، وهو ما يعكس الترتيب أفضل: استعلام واحد للقائمة، ثم N للتفاصيل. وهي الشكل الخاص بقواعد البيانات والأكثر تكرارًا من [الإدخال والإخراج الثرثار](../الإدخال-والإخراج-الثرثار/).

## الأعراض

- **أعداد استعلامات تتناسب مع حجم الصفحة.** صفحة تعرض 20 طلبًا تشغّل 21 استعلامًا؛ ومع 200 طلب تشغّل 201. وينمو زمن الاستجابة خطيًا مع عدد الصفوف المعروضة.
- **تعليمات متكررة شبه متطابقة في السجل.** يظهر `SELECT * FROM customers WHERE id = $1` مئات المرات لكل طلب بمعاملات مختلفة.
- **سريع في التطوير، بطيء في الإنتاج.** قواعد البيانات المحلية بعشرة صفوف وزمن استجابة دون الميلي ثانية تخفي الكلفة. وبيانات الإنتاج وقاعدة بيانات في منطقة توافر أخرى تكشفها.
- **كل استعلام فردي سريع.** لا تُظهر سجلات الاستعلامات البطيئة شيئًا، لأن كل استعلام يستغرق ميلي ثانية. والوقت في العدد، لا في أي تعليمة واحدة.
- **تتبعات مراقبة أداء التطبيقات (APM) على شكل مشط.** يُظهر عرض تتبع نطاقًا واحدًا يليه صف طويل من نطاقات قاعدة بيانات صغيرة متطابقة.
- **قوالب أو مسلسِلات تطلق استعلامات.** يحدث الوصول إلى البيانات أثناء عرض واجهة أو تسلسل JSON، لأن وصولًا إلى خاصية مثل `order.customer.name` يُحمَّل بكسل.

## الأسباب

- **التحميل الكسول افتراضيًا.** تنفذ ORMs كثيرة [التحميل الكسول](../التحميل-الكسول/): تُحمَّل الكائنات المرتبطة عند أول وصول. وهذا يُبقي الكود البسيط بسيطًا ويخفي الاستعلام داخل دالة قراءة خاصية. والكود الذي يبدو حلقة على الذاكرة حلقة على الشبكة.
- **التفكير كائنًا كائنًا.** تعمل قواعد البيانات العلائقية أفضل على المجموعات. والكود الذي يعالج كائنًا واحدًا في كل مرة، عرض لـ[عدم التوافق الكائني العلائقي](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch)، يحوّل عملية مجموعات إلى حلقة.
- **كود طبقي يخفي الوصول إلى البيانات.** طريقة مستودع `findCustomer(id)` معقولة تمامًا وحدها. ومستدعاةً من داخل حلقة على بعد ثلاث طبقات إلى الأعلى، تصبح N استعلامًا، ولا أحد في موضع الاستدعاء يراها.
- **GraphQL والمسلسِلات المتداخلة.** محلّل لكل حقل يحل `order.customer` طبيعيًا مرة لكل طلب ما لم يجمّع شيء الاستدعاءات.
- **بيانات اختبار صغيرة.** بخمسة صفوف في التجهيزة، تكلف المشكلة خمس ميلي ثوانٍ ولا أحد يلاحظ.
- **ميزات أُضيفت بمرور الوقت.** أظهرت صفحة قائمة أولًا أرقام الطلبات. ثم أضاف أحدهم اسم العميل، ثم عدد البنود، ثم حالة الشحن؛ وكانت كل إضافة وصولًا جديدًا إلى خاصية واستعلامًا جديدًا لكل صف.

## العواقب

- **زمن استجابة يتناسب مع N.** مع 1 ميلي ثانية لرحلة الذهاب والإياب الشبكية و0.5 ميلي ثانية لوقت الاستعلام، تكلف 200 صف نحو 300 ميلي ثانية من العبء الخالص قبل أي عمل حقيقي.
- **حمل على قاعدة البيانات.** يستهلك كل استعلام اتصالًا، وعمل تحليل، وتخطيط، وقفل. ومئات الاستعلامات الصغيرة لكل طلب قد تشبع قاعدة بيانات كانت ستعالج بضعة استعلامات أكبر بسهولة، وقد تستنزف [مجمّع الاتصالات](../مجمّع-الاتصالات/).
- **أداء غير متوقع.** يعتمد زمن الاستجابة على عدد الصفوف التي يصادف أن يملكها المستخدم. فالعميل صاحب 2,000 طلب تنتهي مهلته بينما الجميع بخير.
- **نمو كلفة مخفي.** مع إضافة الميزات علاقات إلى الصفحة، تصبح N+1 إلى 2N+1 أو 3N+1.
- **تشخيصات مضللة.** لأن لا استعلام واحدًا بطيء، تضيف الفرق فهارس أو ذاكرات مؤقتة لا تساعد، أو تلوم خادم قاعدة البيانات.

## مثال

تعيد نقطة نهاية لسجل الطلبات الطلبات الأخيرة مع اسم العميل وعدد البنود. ويستخدم الكود طبقة وصول بيانات صغيرة فوق عميل PostgreSQL.

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

interface OrderRow { id: string; customer_id: string; placed_at: Date; total_cents: number }
interface CustomerRow { id: string; name: string }

export interface OrderSummary {
  id: string;
  placedAt: Date;
  totalCents: number;
  customerName: string;
  itemCount: number;
}

export class OrderHistory {
  constructor(private readonly db: Db) {}

  async recent(limit: number): Promise<OrderSummary[]> {
    // 1 query
    const orders = await this.db.query<OrderRow>(
      "SELECT id, customer_id, placed_at, total_cents FROM orders ORDER BY placed_at DESC LIMIT $1",
      [limit],
    );

    const result: OrderSummary[] = [];
    for (const order of orders) {
      // +N queries
      const [customer] = await this.db.query<CustomerRow>(
        "SELECT id, name FROM customers WHERE id = $1",
        [order.customer_id],
      );
      // +N more queries
      const [{ count }] = await this.db.query<{ count: number }>(
        "SELECT count(*)::int AS count FROM order_items WHERE order_id = $1",
        [order.id],
      );
      result.push({
        id: order.id,
        placedAt: order.placed_at,
        totalCents: order.total_cents,
        customerName: customer?.name ?? "(deleted customer)",
        itemCount: count,
      });
    }
    return result;
  }
}

// Usage: 100 orders means 201 sequential round trips.
// const summaries = await new OrderHistory(db).recent(100);
```

مع ORM تكون المشكلة نفسها أقصر وأصعب رؤية. `orders.map(o => ({ name: o.customer.name, items: o.items.length }))` يبدو حسابًا خالصًا، لكن كل وصول إلى `o.customer` و`o.items` يطلق استعلامًا إن كانت تلك العلاقات كسولة.

لف جسم الحلقة في `Promise.all` لن يصلحها. ستعمل الاستعلامات بالتزامن، فينخفض زمن الاستجابة، لكن قاعدة البيانات ما زالت تحلل وتنفذ 2N+1 تعليمة، و200 استعلام متزامن من طلب واحد قد تجوّع مجمّع الاتصالات للجميع.

## الحل بعد إعادة الهيكلة

اطلب من قاعدة البيانات المجموعة كلها دفعة واحدة. هناك ثلاثة أشكال قياسية، وأيها يناسب يعتمد على البيانات.

**اربط واجمع في استعلام واحد** حين تحتاج مجموعة صغيرة ثابتة من الأعمدة من الجداول المرتبطة:

```typescript
export class OrderHistoryJoined {
  constructor(private readonly db: Db) {}

  async recent(limit: number): Promise<OrderSummary[]> {
    const rows = await this.db.query<{
      id: string; placed_at: Date; total_cents: number; customer_name: string | null; item_count: number;
    }>(
      `SELECT o.id, o.placed_at, o.total_cents, c.name AS customer_name,
              (SELECT count(*)::int FROM order_items i WHERE i.order_id = o.id) AS item_count
         FROM orders o
         LEFT JOIN customers c ON c.id = o.customer_id
        ORDER BY o.placed_at DESC
        LIMIT $1`,
      [limit],
    );
    return rows.map((r) => ({
      id: r.id,
      placedAt: r.placed_at,
      totalCents: r.total_cents,
      customerName: r.customer_name ?? "(deleted customer)",
      itemCount: r.item_count,
    }));
  }
}
```

**حمّل دفعيًا حسب المفتاح** (نهج «1 + 1») حين تكون البيانات المرتبطة عريضة، أو معاد استخدامها، أو آتية من مخزن مختلف. حمّل الآباء، واجمع المفاتيح الأجنبية المتميزة، واجلب كل الصفوف المرتبطة باستعلام `IN` أو `= ANY` واحد:

```typescript
export class OrderHistoryBatched {
  constructor(private readonly db: Db) {}

  async recent(limit: number): Promise<OrderSummary[]> {
    const orders = await this.db.query<OrderRow>(
      "SELECT id, customer_id, placed_at, total_cents FROM orders ORDER BY placed_at DESC LIMIT $1",
      [limit],
    );
    if (orders.length === 0) return [];

    const customerIds = [...new Set(orders.map((o) => o.customer_id))];
    const orderIds = orders.map((o) => o.id);

    const [customers, counts] = await Promise.all([
      this.db.query<CustomerRow>("SELECT id, name FROM customers WHERE id = ANY($1)", [customerIds]),
      this.db.query<{ order_id: string; count: number }>(
        "SELECT order_id, count(*)::int AS count FROM order_items WHERE order_id = ANY($1) GROUP BY order_id",
        [orderIds],
      ),
    ]);

    const nameById = new Map(customers.map((c) => [c.id, c.name]));
    const countByOrder = new Map(counts.map((c) => [c.order_id, c.count]));

    return orders.map((o) => ({
      id: o.id,
      placedAt: o.placed_at,
      totalCents: o.total_cents,
      customerName: nameById.get(o.customer_id) ?? "(deleted customer)",
      itemCount: countByOrder.get(o.id) ?? 0,
    }));
  }
}
```

ثلاثة استعلامات، بغض النظر عن N. ولاحظ `?? 0`: الطلبات بلا بنود لا تظهر في نتيجة `GROUP BY`، تفصيل سهل التفويت.

**جمّع تلقائيًا عند موضع الاستدعاء** حين تكون الحلقة منتشرة عبر كود لا تستطيع إعادة هيكلته، مثل محللات GraphQL. يجمع محمّل صغير المفاتيح المطلوبة في الدورة نفسها ويصدر استعلامًا واحدًا، النهج الذي نشرته مكتبة DataLoader من Facebook:

```typescript
export class BatchLoader<K, V> {
  private pending = new Map<K, Array<(v: V | undefined) => void>>();
  private scheduled = false;

  constructor(private readonly loadMany: (keys: K[]) => Promise<Map<K, V>>) {}

  load(key: K): Promise<V | undefined> {
    return new Promise((resolve) => {
      const waiters = this.pending.get(key) ?? [];
      waiters.push(resolve);
      this.pending.set(key, waiters);
      if (!this.scheduled) {
        this.scheduled = true;
        queueMicrotask(() => void this.flush());
      }
    });
  }

  private async flush(): Promise<void> {
    const batch = this.pending;
    this.pending = new Map();
    this.scheduled = false;
    const values = await this.loadMany([...batch.keys()]);
    for (const [key, waiters] of batch) waiters.forEach((resolve) => resolve(values.get(key)));
  }
}

// Usage, one loader per request so results are not shared across users:
// const customers = new BatchLoader<string, CustomerRow>(async (ids) =>
//   new Map((await db.query<CustomerRow>("SELECT id, name FROM customers WHERE id = ANY($1)", [ids]))
//     .map((c) => [c.id, c])));
// await Promise.all(orders.map((o) => customers.load(o.customer_id)));  // one query
```

يحتاج المحمّل الإنتاجي أيضًا انتشار الأخطاء إلى كل منتظر وحجم دفعة أقصى؛ استخدم مكتبة مصانة بدلًا من هذا المخطط.

في ORMs، الإصلاح عادةً تغيير بكلمة واحدة يخبر المكتبة بالتحميل المبكر: `includes` أو `preload` في Rails Active Record، و`Include` في Entity Framework Core، و`select_related` و`prefetch_related` في Django، و`JOIN FETCH` أو رسوم الكيانات في Hibernate، و`include` في Prisma. وهذه تولّد إما ربطًا أو استعلام `IN` المجمّع المعروض أعلاه.

**اجعله يبقى مصلحًا.** أضف اختبارًا يعدّ الاستعلامات لنقطة نهاية قائمة بـ50 صفًا مثلًا ويؤكد ثابتًا صغيرًا. وأدوات مثل جوهرة Bullet لـRails وأوضاع التحميل الصارم في بعض ORMs ترفع خطأً حين يُحمَّل ارتباط كسول في حلقة.

## متى تستخدمه

توجد حالات ضيقة تكون فيها الاستعلامات لكل عنصر خيارًا معقولًا:

- **N صغير ومحدود.** تحميل العناوين الثلاثة في ملف مستخدم بثلاث عمليات بحث بالمفتاح الأساسي أبسط من استعلام مجمّع، ولا يكلف شيئًا تقريبًا.
- **معظم العناصر لا تحتاج العلاقة.** إن عرضت 100 طلب لكنك لا توسّع التفاصيل إلا للطلب الذي ينقره المستخدم، فالتحميل الكسول للتفاصيل عند الطلب هو المقايضة الصحيحة.
- **ذاكرة مؤقتة تمتص عمليات البحث.** القراءات لكل عنصر مقابل [خريطة الهوية](../خريطة-الهوية/) داخل العملية أو ذاكرة [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/) بمعدل إصابة عالٍ قد تكلف ميكروثوانٍ. وافحص معدل الإصابة تحت حركة مرور حقيقية قبل الاعتماد عليه.
- **زمن الاستجابة مهمل والكود لمرة واحدة.** نص برمجي ليلي مقابل قاعدة بيانات مضمنة مثل SQLite، حيث «الاستعلام» استدعاء دالة، لا يدفع رحلات ذهاب وإياب شبكية.

## متى لا تستخدمه

- **أي قائمة أو تقرير يعتمد طوله على بيانات المستخدم.** إن أمكن أن ينمو N، تنمو الكلفة معه.
- **مسارات الطلبات ذات أهداف زمن الاستجابة.** ينبغي أن يكون للصفحات التفاعلية والواجهات البرمجية عدد محدود من الاستعلامات لكل طلب.
- **حين تكون قاعدة البيانات بعيدة.** كل قفزة شبكية تضاعف الكلفة لكل استعلام؛ وقواعد البيانات السحابية في منطقة أخرى تجعلها أسوأ.
- **داخل محللات GraphQL أو المسلسِلات.** ينتج الحل المتداخل N+1 افتراضيًا؛ جمّع هناك من البداية.
- **حين يكون الإصلاح ربطًا يعيد الكثير.** حينها استخدم شكل `IN` المجمّع بدلًا من ربط عريض، فتتجنب N+1 و[الجلب الزائد](../الجلب-الزائد/) كليهما.

## أنماط ذات صلة

- [الإدخال والإخراج الثرثار](../الإدخال-والإخراج-الثرثار/): النمط المضاد العام لطلبات إدخال وإخراج صغيرة كثيرة؛ وN+1 أشيع أشكاله في قواعد البيانات.
- [الجلب الزائد](../الجلب-الزائد/): الخطأ المعاكس؛ قد تهبط الروابط المفرطة في الحماس التي تجلب رسوم كائنات كاملة لتجنب N+1 هنا.
- [التحميل الكسول](../التحميل-الكسول/): نمط ORM الذي يسبب سلوكه الافتراضي N+1 عادةً.
- [قاعدة البيانات المشغولة](../قاعدة-البيانات-المشغولة/): إصلاح N+1 بـSQL أكبر فأكبر لا بأس به لعمليات المجموعات، لكن دفع عمل العرض إلى قاعدة البيانات مشكلة مختلفة.
- [مُخطِّط البيانات](../مُخطِّط-البيانات/) و[السجل النشط](../السجل-النشط/): أساليب ORM حيث تعيش خيارات التحميل المبكر.
- [خريطة الهوية](../خريطة-الهوية/): تتجنب تحميل الصف نفسه مرتين داخل وحدة عمل، ما يلطّف N+1 لكنه لا يزيلها.
- [الطلب المجمّع](../الطلب-المجمّع/): المكافئ على مستوى الواجهات البرمجية لتجميع الاستعلامات حسب المفتاح.

## المراجع وقراءات إضافية

- Bill Karwin، *SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*، Pragmatic Bookshelf، 2022. كتالوج لأخطاء SQL الشائعة وكيف تعيد هيكلة الاستعلامات حول المجموعات. <https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- أدلة Ruby on Rails، «Active Record Query Interface»، القسم عن التحميل المبكر للارتباطات ومشكلة استعلامات N+1. <https://guides.rubyonrails.org/active_record_querying.html>
- Microsoft، «Load related data» في توثيق Entity Framework Core، يغطي التحميل المبكر، والصريح، والكسول. <https://learn.microsoft.com/en-us/ef/core/querying/related-data/>
- توثيق Django، «QuerySet API reference»، `select_related` و`prefetch_related`. <https://docs.djangoproject.com/en/stable/ref/models/querysets/#prefetch-related>
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. يعرّف Lazy Load ويناقش كلفة تحميل رسوم الكائنات. <https://martinfowler.com/eaaCatalog/lazyLoad.html>
- Markus Winand، «Nested Loops Join and the N+1 Problem»، *Use The Index, Luke!*. <https://use-the-index-luke.com/sql/join/nested-loops-join-n1-problem>
- GraphQL DataLoader، المكتبة المرجعية للتجميع والتخزين المؤقت لخوادم GraphQL. <https://github.com/graphql/dataloader>
- Vlad Mihalcea، *High-Performance Java Persistence*، 2016. تغطية مفصلة لاستراتيجيات الجلب واكتشاف N+1 في JPA وHibernate.
- Microsoft، «Chatty I/O antipattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/chatty-io/>
