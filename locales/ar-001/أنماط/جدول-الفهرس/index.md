---
title: جدول الفهرس
slug: جدول-الفهرس
category: cloud
kind: pattern
summary: ابنِ فهارسك الثانوية بنفسك جداولَ إضافية مفتاحها الحقول التي تستعلم بها، حتى يستطيع مخزن بيانات لا يبحث إلا بالمفتاح الأساسي الإجابة عن استعلامات أخرى بكفاءة.
aliases:
  - جدول الفهرس
  - جدول فهرس ثانوي
  - جدول بحث
  - جدول فهرس معكوس
  - Index Table
  - Secondary index table
  - Lookup table
  - Inverted index table
tags:
  - cloud
  - data
  - nosql
  - query-performance
related:
  - العرض-المجسّد
  - التقسيم-الأفقي
  - إلغاء-التطبيع
  - فصل-مسؤولية-الأوامر-والاستعلامات
  - التقاط-تغيّر-البيانات
  - التخزين-المؤقت-الجانبي
---
# جدول الفهرس

## ملخص

جدول الفهرس جدول تصونه بنفسك، مفتاحه حقل تحتاج البحث به وقيمته تشير إلى (أو تنسخ) السجلات التي لها قيمة ذلك الحقل. وهو يعطي المخزن الذي لا يستطيع البحث إلا بالمفتاح الأساسي، مثل كثير من مخازن المفتاح والقيمة والأعمدة العريضة، مسارًا سريعًا لاستعلامات أخرى. وتدفع ثمنه كتابات إضافية، وتخزينًا إضافيًا، ومهمة إبقاء الفهرس متسقًا مع البيانات.

## أسماء أخرى

جدول فهرس ثانوي (Secondary index table)، وجدول بحث (lookup table)، وجدول فهرس معكوس (inverted index table). وكثيرًا ما يسمي توثيق قواعد البيانات المكافئ المدمج «فهرسًا ثانويًا عامًا» (global secondary index)، وهو الفكرة نفسها تصونها قاعدة البيانات لك.

## الغرض

جعل الاستعلامات على الحقول غير المفتاحية سريعة في مخازن البيانات التي لا تدعم [الفهارس الثانوية](https://en.wikipedia.org/wiki/Database_index#Secondary_index)، أو تدعمها داخل قسم واحد فقط، بصون جداول منفصلة مفتاحها الحقول التي تستخدمها تلك الاستعلامات.

## المشكلة

يشغّل متجر بقالة إلكتروني سجل طلباته في [مخزن مفتاح وقيمة](https://en.wikipedia.org/wiki/Key%E2%80%93value_database) مقسم بمعرّف الطلب. والبحث عن الطلب `ord_7f3a...` قراءة بآحاد الميلي ثانية، مهما كان عدد مليارات الطلبات. وهذا كان السبب كله لاختيار المخزن.

ثم يطلب فريق المنتج ثلاث شاشات جديدة. يريد العملاء «طلباتي»، التي تحتاج كل طلب لمعرّف عميل. ويريد وكلاء الدعم إيجاد طلب برمز تتبع سائق التوصيل. وتريد العمليات كل طلب بحالة `picking` في متجر معين، لموازنة الموظفين. ولا يستخدم أيٌّ من هذه الاستعلامات معرّف الطلب. وجواب المخزن الوحيد مسح كامل عبر كل قسم، يستغرق دقائق ويكلف مالًا مع كل استدعاء. وتشغيله من صفحة موجهة للعملاء غير وارد.

كانت قاعدة بيانات علائقية ستضيف فهرسًا وتمضي. وهذا المخزن لا يستطيع، أو لا يستطيع الفهرسة إلا داخل قسم، وهذا لا يساعد حين تكون طلبات عميل واحد منتشرة عبر آلاف الأقسام.

## السياق والقوى المؤثرة

- **الوصول بالمفتاح الأساسي سريع وقابل للتوسع؛ وكل ما عداه مسح.** هذه هي الصفقة التي عقدتها حين اخترت مخزن مفتاح وقيمة مقسمًا.
- **أنماط القراءة معروفة ومتكررة.** يعمل «الطلبات بحسب العميل» ملايين المرات يوميًا بالشكل نفسه.
- **تتضاعف الكتابات.** كل فهرس تضيفه يحوّل كتابة واحدة إلى عدة.
- **الاتساق عبر الجداول ليس مجانيًا.** معظم المخازن المقسمة لا تستطيع تحديث مفتاحين ذريًا، أو لا تستطيع ذلك إلا داخل قسم واحد.
- **التخزين رخيص؛ والمسح ليس كذلك.** تكرار بعض البيانات لتجنب المسح مقايضة جيدة عادةً، حتى تخرج النسخ عن التزامن.
- **تتغير احتياجات الاستعلام.** قد يحتاج كل شكل استعلام جديد فهرسًا جديدًا، يجب ملؤه رجعيًا من البيانات الموجودة.

## الحل

لكل حقل تحتاج الاستعلام به، أنشئ جدول فهرس مفتاحه قيمة ذلك الحقل (أو تركيب منها مع شيء يجعل المفتاح فريدًا وقابلًا للفرز) وتحدد مدخلاته السجلات المطابقة. ثم استعلم جدول الفهرس أولًا، واجلب السجلات الكاملة من الجدول الرئيسي إن لزم.

هناك ثلاثة أشكال شائعة لمدخل الفهرس:

- **المفتاح فقط (مطبَّع)**: لا يحمل المدخل إلا المفتاح الأساسي للسجل الرئيسي. الأصغر والأسهل إبقاءً صحيحًا، لكن كل استعلام يحتاج بحثًا ثانيًا لكل نتيجة.
- **غير مطبَّع كليًا**: يحمل المدخل نسخة كاملة من السجل. بحث واحد يجيب عن الاستعلام، لكن كل تحديث للسجل يجب أن يحدّث كل نسخة. وهذا [إلغاء التطبيع](../إلغاء-التطبيع/) مطبقًا على الفهرسة.
- **غير مطبَّع جزئيًا**: يحمل المدخل المفتاح الأساسي إضافة إلى الحقول التي يعرضها الاستعلام الأشيع (لـ«طلباتي»: التاريخ، والإجمالي، والحالة). يُجاب عن معظم الاستعلامات من الفهرس؛ وتجلب صفحة التفاصيل السجل الكامل.

المشاركون:

- **الجدول الرئيسي**: نظام السجل، مفتاحه المفتاح الأساسي.
- **جداول الفهرس**: واحد لكل مسار وصول، مفتاحه الحقل المفهرس، كثيرًا بمفتاح فرز مثل طابع زمني حتى تعمل استعلامات النطاق.
- **صائن الفهرس**: شيفرة التطبيق، أو مُطلِق في قاعدة البيانات، أو مستهلك [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/) يحدّث جداول الفهرس حين يتغير الجدول الرئيسي.
- **شيفرة الاستعلام**: تقرأ الفهرس، ثم اختياريًا تحل السجلات من الجدول الرئيسي.

جدول الفهرس أداة أضيق من [العرض المجسّد](../العرض-المجسّد/). فالعرض المادي يحسب *نتيجة* استعلام مسبقًا، كثيرًا بتجميع البيانات أو ربطها. أما جدول الفهرس فلا يربط إلا قيمة حقل بالسجلات التي تملكها. وجداول الفهرس أيضًا طريقة شائعة لتحديد موقع البيانات في مخطط [التقسيم الأفقي](../التقسيم-الأفقي/)، حيث يربط جدول بحث مفتاحًا بجزئه.

## البنية

```mermaid
flowchart LR
    W[Write path] --> M[(Orders<br/>key: orderId)]
    W --> I1[(OrdersByCustomer<br/>key: customerId + placedAt)]
    W --> I2[(OrdersByTrackingCode<br/>key: trackingCode)]
    Q1[My orders query] --> I1
    Q2[Support lookup] --> I2
    I1 -.orderId.-> M
    I2 -.orderId.-> M
```

تذهب الكتابات إلى الجدول الرئيسي وإلى كل جدول فهرس. ويقرأ استعلام «طلباتي» نطاقًا من `OrdersByCustomer`، مرتبًا زمنيًا أصلًا، ويحصل على بيانات ملخص كافية لعرض القائمة دون لمس الجدول الرئيسي. ويقرأ بحث الدعم مدخلًا واحدًا من `OrdersByTrackingCode` ثم يجلب الطلب الكامل بمفتاحه.

## مثال

يصون المستودع أدناه فهرس «الطلبات بحسب العميل» غير المطبَّع جزئيًا وفهرس «الطلبات بحسب رمز التتبع» ذا المفتاح فقط فوق واجهة مفتاح وقيمة عامة. يكتب السجل الرئيسي أولًا، ثم الفهارس، ويتحقق من إصابات الفهرس مقابل الجدول الرئيسي عند القراءة، فلا يعرض مدخل فهرس بائت أو يتيم بيانات خاطئة أبدًا.

```typescript
interface KeyValueStore {
  get<T>(table: string, key: string): Promise<T | undefined>;
  put<T>(table: string, key: string, value: T): Promise<void>;
  delete(table: string, key: string): Promise<void>;
  // Range read over keys that start with prefix, in key order.
  query<T>(table: string, prefix: string, options: { limit: number; descending?: boolean }): Promise<Array<{ key: string; value: T }>>;
}

type OrderStatus = "placed" | "picking" | "out-for-delivery" | "delivered" | "canceled";

interface Order {
  id: string;
  customerId: string;
  storeId: string;
  status: OrderStatus;
  trackingCode: string | null;
  placedAt: string;               // ISO 8601, sorts lexicographically
  lines: Array<{ sku: string; quantity: number; priceCents: number }>;
  totalCents: number;
  version: number;
}

// Partially denormalized: enough to render the "my orders" list.
interface CustomerOrderEntry { orderId: string; placedAt: string; status: OrderStatus; totalCents: number; version: number }

const customerKey = (o: Pick<Order, "customerId" | "placedAt" | "id">) => `${o.customerId}#${o.placedAt}#${o.id}`;

export class OrderRepository {
  constructor(private readonly kv: KeyValueStore) {}

  async save(order: Order): Promise<void> {
    const previous = await this.kv.get<Order>("orders", order.id);

    // 1. Main table first: it is the source of truth.
    await this.kv.put("orders", order.id, order);

    // 2. Then the indexes. A crash between steps leaves a missing or stale entry, never a wrong order.
    await this.kv.put<CustomerOrderEntry>("orders_by_customer", customerKey(order), {
      orderId: order.id,
      placedAt: order.placedAt,
      status: order.status,
      totalCents: order.totalCents,
      version: order.version,
    });

    if (previous?.trackingCode && previous.trackingCode !== order.trackingCode) {
      await this.kv.delete("orders_by_tracking", previous.trackingCode);
    }
    if (order.trackingCode) {
      await this.kv.put("orders_by_tracking", order.trackingCode, { orderId: order.id });
    }
  }

  async recentForCustomer(customerId: string, limit = 20): Promise<CustomerOrderEntry[]> {
    const rows = await this.kv.query<CustomerOrderEntry>("orders_by_customer", `${customerId}#`, { limit, descending: true });
    return rows.map((r) => r.value);
  }

  async findByTrackingCode(trackingCode: string): Promise<Order | undefined> {
    const entry = await this.kv.get<{ orderId: string }>("orders_by_tracking", trackingCode);
    if (!entry) return undefined;
    const order = await this.kv.get<Order>("orders", entry.orderId);
    // Verify: the index may point at an order whose code has since changed.
    if (!order || order.trackingCode !== trackingCode) {
      await this.kv.delete("orders_by_tracking", trackingCode); // repair the orphan
      return undefined;
    }
    return order;
  }
}
```

استخدامه من الشاشتين:

```typescript
declare const kv: KeyValueStore;
const repo = new OrderRepository(kv);

// Customer app: "My orders", newest first, no main-table reads at all.
const history = await repo.recentForCustomer("cus_2041");
for (const o of history) console.log(o.placedAt.slice(0, 10), o.status, (o.totalCents / 100).toFixed(2));

// Support desk: driver reads out a tracking code.
const order = await repo.findByTrackingCode("TRK-88K2-Q9");
console.log(order ? `${order.id}: ${order.lines.length} lines, ${order.status}` : "no such tracking code");
```

أمران يستحقان الملاحظة. يضمّن مفتاح فهرس العميل `placedAt`، فتُرجع قراءة نطاق البادئة الطلبات مرتبة زمنيًا أصلًا، وهكذا تحصل على «أحدث 20» دون فرز في الذاكرة. ولأن الحالة في ذلك الفهرس نسخة غير مطبَّعة، قد يُظهر انهيار بعد الخطوة 1 لفترة وجيزة «وُضع» حين يكون الطلب «قيد التجهيز» أصلًا. ويتيح حقل `version` لمسوّي خلفي إيجاد مثل هذه المدخلات وإصلاحها؛ ولتسمية حالة في قائمة سجل، بضع ثوانٍ من البيات مقبولة. أما بحث التتبع، حيث سترسل البيانات الخاطئة وكيل دعم إلى الطلب الخطأ، فتتحقق الشيفرة مقابل الجدول الرئيسي في كل مرة.

## متى تستخدمه

- حين يوفر مخزن بياناتك وصولًا سريعًا بالمفتاح الأساسي لكن بلا فهارس ثانوية، أو فهارس محلية للقسم فقط، ولديك استعلامات متكررة على حقول أخرى.
- حين يهيمن عدد صغير من مسارات الوصول على حركة القراءة لديك ويكون معروفًا مسبقًا.
- حين يكون حجم القراءة على تلك المسارات أعلى بكثير من حجم الكتابة، فتدفع كتابات الفهرس الإضافية ثمنها.
- حين تحتاج استعلامات نطاق على حقل غير مفتاحي (بحسب التاريخ، أو فئة السعر) وتستطيع ترميز ذلك الحقل في مفتاح فهرس قابل للفرز.
- حين تحتاج تحديد أي جزء يحمل سجلًا حين لا يكون مفتاح التجزئة ما يملكه المستدعون.

## متى لا تستخدمه

- حين توفر قاعدة بياناتك أصلًا فهارس ثانوية تلبي احتياجاتك. استخدمها؛ فقاعدة البيانات تُبقيها متسقة لك، كثيرًا ذريًا.
- حين تتغير البيانات كثيرًا جدًا، خصوصًا الحقول المفهرسة. فكل تغيير يصبح حذفًا وإدراجًا في كل فهرس، وقد يتجاوز العبء وفورات القراءة.
- حين تكون للحقل المفهرس عدد قيم ضئيل جدًا، مثل قيمة منطقية أو حالة بخمس قيم عبر مليارات الصفوف. فيصبح كل مفتاح فهرس قسمًا ساخنًا يحمل قائمة هائلة؛ أضف مكوّنًا ثانيًا (معرّف المتجر، أو دلو التاريخ) أو استخدم نهجًا مختلفًا.
- حين تكون الاستعلامات ارتجالية وغير متوقعة، مثل استكشاف المحللين أو البحث النصي الكامل. استخدم مخزن تحليلات أو محرك بحث يتغذى من [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/).
- حين تحتاج اتساقًا ذريًا صارمًا بين السجل وفهرسه ولا يستطيع مخزنك توفير معاملات متعددة المفاتيح. فستقاتل المخزن.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يحوّل المسوحات الكاملة إلى قراءات قسم واحد | تصبح كل كتابة عدة كتابات |
| يعمل على المخازن بلا دعم للفهارس الثانوية | قد يتباعد الفهرس والجدول الرئيسي بلا كتابات ذرية متعددة المفاتيح |
| تستطيع المدخلات غير المطبَّعة الإجابة عن الاستعلامات بقراءة واحدة | يجب تحديث البيانات المكررة في كل مكان تعيش فيه |
| تمكّن مفاتيح الفهرس القابلة للفرز استعلامات نطاق فعالة | يحتاج كل شكل استعلام جديد فهرسًا جديدًا وملئًا رجعيًا |
| يمكن تقسيم كل فهرس لنمط وصوله | تخلق المفاتيح قليلة القيم أقسامًا ساخنة |

التوتر المحوري سرعة القراءة مقابل كلفة الكتابة والصحة. كل فهرس يجعل استعلامًا واحدًا رخيصًا وكل كتابة أغلى وأهش. أبقِ مجموعة الفهارس صغيرة ومدفوعة باستعلامات حقيقية، واختر الشكل الأقل تكرارًا الذي يلبي هدف التأخير، وقرر لكل فهرس إن كان يجب على القرّاء التحقق مقابل الجدول الرئيسي أو يستطيعون تحمّل بيات وجيز.

## ملاحظات التنفيذ

- **رتّب الكتابات عمدًا.** اكتب السجل الرئيسي أولًا، ثم الفهارس، حتى تنتج الإخفاقات مدخلات مفقودة أو بائتة بدلًا من مدخلات تشير إلى لا شيء. أو اكتب عبر صندوق صادر ودع مستهلكًا يحدّث الفهارس لاتزامنيًا.
- **استخدم المعاملات حيث تتاح.** تسمح بعض المخازن بمعاملات متعددة العناصر ضمن حدود، مثل معاملات DynamoDB أو معاملات مجموعات الكيانات في Azure Table storage داخل قسم واحد. استخدمها حين يستطيع الفهرس والسجل تشارك قسم أو تسمح الحدود.
- **اجعل تحديثات الفهرس متساوية القوى.** استخدم مفاتيح حتمية حتى تكتب إعادة المحاولة فوق المدخل بدلًا من تكراره.
- **سوِّ في الخلفية.** مهمة دورية تقارن مدخلات الفهرس بالجدول الرئيسي تجد الأيتام والنسخ البائتة قبل المستخدمين.
- **املأ الفهارس الجديدة رجعيًا بأمان.** ابدأ بالكتابة المزدوجة أولًا، ثم امسح البيانات الموجودة لملء الفهرس، ثم حوّل القرّاء.
- **تجنب المفاتيح الساخنة.** وزّع القيم قليلة العدد بإضافة لاحقة دلو واستعلام كل الدلاء.
- **فكّر في البدائل المُدارة.** تصون الفهارس الثانوية العامة في DynamoDB والفهارس الملحقة بالتخزين في Cassandra جداول الفهرس لك، عادةً باتساق نهائي.

## استخدامات معروفة

- الفهارس الثانوية العامة في Amazon DynamoDB جداول فهرس مُدارة، تصونها الخدمة لاتزامنيًا، بمفاتيح أقسام ومفاتيح فرز خاصة.
- يصف إرشاد تصميم Azure Table storage من Microsoft أنماط فهارس ثانوية داخل القسم وبين الأقسام ونمط «كيانات الفهرس» للاستعلام على الخصائص غير المفتاحية.
- يفضّل إرشاد نمذجة البيانات في Apache Cassandra الجداول الخاصة بالاستعلامات، وهي جداول فهرس مصونة يدويًا مفتاحها شرط الاستعلام.
- تبني محركات البحث مثل Apache Lucene [فهارس معكوسة](https://en.wikipedia.org/wiki/Inverted_index)، الفكرة نفسها مطبقة على كل مصطلح في مستند.

## أنماط ذات صلة

- [العرض المجسّد](../العرض-المجسّد/): يحسب نتائج الاستعلامات مسبقًا، بما فيها الربط والتجميع؛ وجدول الفهرس لا يربط إلا المفاتيح بالسجلات.
- [التقسيم الأفقي](../التقسيم-الأفقي/): يقسّم البيانات عبر المخازن؛ ويستطيع جدول فهرس على طراز البحث تسجيل أي جزء يحمل كل مفتاح.
- [إلغاء التطبيع](../إلغاء-التطبيع/): نسخ البيانات لسرعة القراءة، وهو ما تطبقه مدخلات الفهرس غير المطبَّعة كليًا وجزئيًا.
- [فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/): يفصل نماذج القراءة عن نموذج الكتابة؛ وجداول الفهرس نوع بسيط من نماذج القراءة.
- [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/): طريقة موثوقة لإبقاء جداول الفهرس محدّثة من تيار تغييرات الجدول الرئيسي.
- [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/): طريقة أخرى لتسريع القراءات، بتخزين النتائج مؤقتًا عند الطلب بدلًا من صون فهرس مع كل كتابة.

## المراجع وقراءات إضافية

- Microsoft، «Index Table pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/index-table>
- Alex Homer وJohn Sharp وLarry Brader وMasashi Narumoto وTrent Swanson، *Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*، Microsoft patterns & practices، 2014.
- Microsoft، «Design patterns for Azure Table storage»، Microsoft Learn. <https://learn.microsoft.com/en-us/azure/storage/tables/table-storage-design-patterns>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017. يناقش الفصل 6 تقسيم الفهارس الثانوية بحسب المستند وبحسب المصطلح. <https://dataintensive.net/>
- Amazon Web Services، «Using Global Secondary Indexes in DynamoDB»، Amazon DynamoDB Developer Guide. <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GSI.html>
- Microsoft، «Materialized View pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/materialized-view>
- Microsoft، «Sharding pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/sharding>
- ويكيبيديا، «Database index». <https://en.wikipedia.org/wiki/Database_index>
