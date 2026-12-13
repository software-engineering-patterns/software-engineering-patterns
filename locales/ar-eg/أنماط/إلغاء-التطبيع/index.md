---
title: إلغاء التطبيع
slug: إلغاء-التطبيع
category: data
kind: pattern
summary: خزّن عمدًا نسخًا زائدة أو مجاميع محسوبة مسبقًا من البيانات حتى تتجنب القراءات المهمة الربطات والحسابات المكلفة.
aliases:
  - إلغاء التطبيع
  - المخطط غير المطبَّع
  - Denormalization
  - Denormalized schema
tags:
  - data-modeling
  - performance
  - databases
  - read-optimization
related:
  - العرض-المجسّد
  - جدول-الفهرس
  - تصميم-الجدول-الواحد
  - المخطط-النجمي
  - فصل-مسؤولية-الأوامر-والاستعلامات
  - التقاط-تغيّر-البيانات
  - التخزين-المؤقت-بالقراءة-عبره
  - قاعدة-البيانات-المشغولة
---
# إلغاء التطبيع

## ملخص

يضيف إلغاء التطبيع تكرارًا إلى مخطط عن قصد: نسخ عمود إلى جدول آخر، أو تخزين إجمالي محسوب مسبقًا، أو تضمين سجلات ذات صلة داخل مستند. تصبح القراءات المهمة أرخص لأنها لم تعد تربط أو تجمّع وقت الاستعلام. وفي المقابل، يجب أن تبقي كل كتابة النسخ متوافقة، وقد تتركها علة أو إخفاق جزئي غير متفقة.

## أسماء أخرى

المخطط غير المطبَّع (denormalized schema). وفي قواعد البيانات المستندية وذات الأعمدة العريضة تُسمى الفكرة نفسها عادةً التضمين أو النمذجة بالاستعلام أولًا، وفي التحليلات هي مبنية في النماذج البُعدية مثل المخطط النجمي.

## الغرض

تشكيل البيانات المخزنة حول القراءات التي تحتاج أن تكون سريعة، بمقايضة تخزين إضافي وكتابات أعقد بربطات أقل، ورحلات ذهاب وإياب أقل، ومجاميع أرخص، مع إبقاء مصدر حقيقة واحد محدد بوضوح لكل قيمة زائدة.

## المشكلة

يحفظ متجر إلكتروني الطلبات في مخطط علائقي [مطبَّع](https://en.wikipedia.org/wiki/Database_normalization) جيدًا: `customers` و`orders` و`order_lines` و`products` و`shipments`. تعيش كل حقيقة في مكان واحد بالضبط. هذا رائع للصحة، وكان جيدًا عند الإطلاق.

بعد سنتين، صفحة «طلباتي» الأكثر زيارة بعد الصفحة الرئيسية. تعرض كل طلب باسم عرض العميل، وعدد العناصر، وإجمالي الطلب، وأحدث حالة شحن. يتطلب إنتاج صفحة واحدة من 20 طلبًا ربط خمسة جداول، وجمع مبالغ البنود، واختيار أحدث شحنة لكل طلب بدالة نافذة. وفي الذروة، يعمل ذلك الاستعلام آلاف المرات في الثانية ويستغرق 80 مللي ثانية عند المئين 99. وتؤدي لوحة الإدارة التجميع نفسه لـ«الطلبات فوق 500 دولار هذا الأسبوع»، ماسحةً ملايين البنود.

تساعد الفهارس، ثم تكف عن المساعدة: الكلفة في التجميع والربطات، لا في إيجاد الصفوف. وتساعد ذاكرة مؤقتة أمام الصفحة للزيارات المتكررة ولا تفعل شيئًا للعرض الأول بعد تغير طلب، وهذا بالضبط حين ينظر العملاء. المخطط محسّن لكتابة الحقائق مرة؛ ويهيمن على عبء العمل قراءة التوليفات نفسها من الحقائق مرارًا وتكرارًا.

## السياق والقوى المؤثرة

- **للقراءات والكتابات أشكال مختلفة جدًا.** حفنة كتابات لكل طلب، ومئات القراءات.
- **تكلّف الربطات والمجاميع وقتًا حقيقيًا على نطاق واسع**، وتنمو الكلفة مع حجم البيانات.
- **تعتمد الصحة على اتفاق النسخ.** إن اختلف `orders.total_cents` عن مجموع بنوده، يرى العملاء إجماليات خاطئة.
- **بعض التكرار تاريخ في الواقع.** ينبغي ألا يتغير السعر على بند طلب حين يتغير سعر المنتج لاحقًا؛ تلك النسخة لقطة، لا ذاكرة مؤقتة.
- **بعض المخازن لا تستطيع الربط إطلاقًا.** تجعل قواعد بيانات المفاتيح والقيم، والمستندية، وذات الأعمدة العريضة كثيرة إلغاء التطبيع الافتراضي لا تحسينًا.
- **تحتاج كل نسخة مالكًا.** بلا مصدر حقيقة واضح ومسار تحديث، تنجرف البيانات الزائدة.

## الحل

حدد القراءات المهمة، وخزّن البيانات التي تحتاجها تلك القراءات بالشكل الذي تحتاجه، حتى لو كرر ذلك بيانات محفوظة في مكان آخر. ثم اجعل مسار الكتابة، داخل المعاملة نفسها حيث أمكن، مسؤولًا عن إبقاء النسخ صحيحة.

الصور الشائعة لإلغاء التطبيع:

- **السمات المنسوخة.** خزّن `customer_display_name` على `orders` حتى لا تربط قائمة الطلبات `customers`.
- **المجاميع المحسوبة مسبقًا.** خزّن `item_count` و`total_cents` على `orders`، مصونة مع تغير البنود.
- **أعمدة أحدث حالة.** خزّن `latest_shipment_status` على `orders` بدلًا من إيجاد أحدث شحنة وقت القراءة.
- **التضمين.** في مخزن مستندات، ضع بنود الطلب داخل مستند الطلب.
- **الجداول المربوطة مسبقًا.** سطّح الأبعاد في جداول الحقائق للتحليلات، كما يفعل [المخطط النجمي](../المخطط-النجمي/) بطريقة منضبطة.

المشاركون:

- **مصدر الحقيقة**: الجدول أو العمود المطبَّع الذي يملك كل حقيقة.
- **النسخة الزائدة**: العمود غير المطبَّع، أو المجموع، أو السجل المضمّن.
- **مسار الصيانة**: الشيفرة، أو المشغّل، أو خط المعالجة الذي يحدّث النسخ حين يتغير المصدر.
- **المسوّي**: فحص دوري يكتشف الانجراف ويصلحه.

كن دقيقًا بشأن ما تفعله، لأن عدة مُدخلات في الكتالوج تجلس بالقرب. [العرض المجسّد](../العرض-المجسّد/) بيانات غير مطبَّعة محفوظة في بنية منفصلة تصونها قاعدة البيانات أو خط معالجة لك، ويمكن إعادة بنائها من المصدر في أي وقت. ويكرر [جدول الفهرس](../جدول-الفهرس/) البيانات لدعم مفتاح بحث مختلف. و[تصميم الجدول الواحد](../تصميم-الجدول-الواحد/) استراتيجية إلغاء تطبيع متطرفة خاصة بـNoSQL. وإلغاء التطبيع، في هذا المُدخل، التقنية العامة لوضع التكرار في مخططك الأساسي وصيانته بنفسك.

## البنية

```mermaid
flowchart LR
    W[Write: add order line] --> TX{{Single transaction}}
    TX --> L[(order_lines: source of truth)]
    TX --> O[(orders: item_count, total_cents copies)]
    R[Read: My orders page] --> O
    REC[Nightly reconciler] -. compares .-> L
    REC -. repairs .-> O
```

يحدّث مسار الكتابة مصدر الحقيقة والأعمدة الزائدة معًا. ولا تلمس القراءة الساخنة إلا جدول `orders`. ويعيد مسوٍّ حساب المجاميع من المصدر باستقلال ويصلح أي صف انجرف، ما يحوّل الفساد الصامت إلى مقياس.

## مثال

يصون هذا المستودع ثلاثة أنواع من التكرار على `orders`: مجاميع من البنود، وأحدث حالة شحن، واسم عرض العميل. ويحدث كل تغيير داخل معاملة مع صف المصدر.

```typescript
interface Tx {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
  execute(sql: string, params: unknown[]): Promise<number>; // returns affected row count
}

interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

export interface OrderSummary {
  orderId: string;
  placedAt: string;
  customerDisplayName: string;
  itemCount: number;
  totalCents: number;
  latestShipmentStatus: "pending" | "shipped" | "delivered" | "returned";
}

export class OrderRepository {
  constructor(private readonly db: Database) {}

  // Hot read: one table, one index, no joins or aggregates.
  listForCustomer(customerId: string, limit = 20): Promise<OrderSummary[]> {
    return this.db.query<OrderSummary>(
      `SELECT id AS "orderId", placed_at AS "placedAt",
              customer_display_name AS "customerDisplayName",
              item_count AS "itemCount", total_cents AS "totalCents",
              latest_shipment_status AS "latestShipmentStatus"
         FROM orders WHERE customer_id = $1
        ORDER BY placed_at DESC LIMIT $2`,
      [customerId, limit],
    );
  }

  addLine(orderId: string, sku: string, quantity: number, unitPriceCents: number): Promise<void> {
    return this.db.transaction(async (tx) => {
      // unit_price_cents is a snapshot of the price at purchase time, not a cache of products.price.
      await tx.execute(
        `INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)`,
        [orderId, sku, quantity, unitPriceCents],
      );
      const updated = await tx.execute(
        `UPDATE orders
            SET item_count = item_count + $2,
                total_cents = total_cents + $3
          WHERE id = $1 AND status = 'open'`,
        [orderId, quantity, quantity * unitPriceCents],
      );
      if (updated !== 1) throw new Error(`Order ${orderId} is not open`);
    });
  }

  recordShipmentEvent(orderId: string, status: OrderSummary["latestShipmentStatus"], at: Date): Promise<void> {
    return this.db.transaction(async (tx) => {
      await tx.execute(
        `INSERT INTO shipment_events (order_id, status, occurred_at) VALUES ($1, $2, $3)`,
        [orderId, status, at],
      );
      // Only move forward in time, so late-arriving events cannot regress the copy.
      await tx.execute(
        `UPDATE orders SET latest_shipment_status = $2, latest_shipment_at = $3
          WHERE id = $1 AND (latest_shipment_at IS NULL OR latest_shipment_at < $3)`,
        [orderId, status, at],
      );
    });
  }

  renameCustomer(customerId: string, displayName: string): Promise<void> {
    return this.db.transaction(async (tx) => {
      await tx.execute(`UPDATE customers SET display_name = $2 WHERE id = $1`, [customerId, displayName]);
      await tx.execute(`UPDATE orders SET customer_display_name = $2 WHERE customer_id = $1`, [customerId, displayName]);
    });
  }
}
```

يعيد المسوّي حساب المجاميع من مصدر الحقيقة ويصلح الانجراف. شغّله ليليًا، ونبّه حين يجد أي شيء، لأن الانجراف يعني أن مسار كتابة معطوب.

```typescript
export async function reconcileOrderTotals(db: Database, since: Date): Promise<number> {
  const drifted = await db.query<{ id: string }>(
    `SELECT o.id
       FROM orders o
       LEFT JOIN (SELECT order_id, SUM(quantity) AS qty, SUM(quantity * unit_price_cents) AS total
                    FROM order_lines GROUP BY order_id) l ON l.order_id = o.id
      WHERE o.placed_at >= $1
        AND (o.item_count <> COALESCE(l.qty, 0) OR o.total_cents <> COALESCE(l.total, 0))`,
    [since],
  );
  for (const { id } of drifted) {
    await db.transaction((tx) =>
      tx.execute(
        `UPDATE orders o
            SET item_count = COALESCE((SELECT SUM(quantity) FROM order_lines WHERE order_id = o.id), 0),
                total_cents = COALESCE((SELECT SUM(quantity * unit_price_cents) FROM order_lines WHERE order_id = o.id), 0)
          WHERE o.id = $1`,
        [id],
      ),
    );
  }
  return drifted.length; // export as a metric; anything above zero deserves a look
}
```

لاحظ النكهات الثلاث المختلفة. `unit_price_cents` ليس إلغاء تطبيع حقًا: إنه يسجّل حقيقة تاريخية وينبغي ألا يُحدّث أبدًا. و`total_cents` مجموع مشتق يجب أن يساوي البنود دائمًا. و`customer_display_name` سمة منسوخة، وتُظهر `renameCustomer` كلفتها: تعيد إعادة التسمية كتابة كل طلب قدّمه العميل على الإطلاق. لعميل بـ3,000 طلب هذا مقبول؛ ولقيمة تتشاركها ملايين الصفوف لن يكون، وينبغي أن تبقي الربط أو تنقل النسخة إلى مسار لاتزامني.

## متى تستخدمه

- حين يهيمن عدد صغير من مسارات القراءة على عبء العمل، ويُظهر التحليل الربطات أو المجاميع بوصفها الكلفة.
- حين تتغير البيانات المنسوخة نادرًا نسبةً إلى تكرار قراءتها، مثل أسماء العرض، أو تسميات الفئات، أو إجماليات الطلبات المغلقة.
- حين لا تستطيع قاعدة بياناتك الربط عبر البيانات التي تحتاجها (مخازن المفاتيح والقيم، أو المستندية، أو ذات الأعمدة العريضة)، فتنمذج حول أنماط الوصول من البداية.
- حين تبني جداول تحليلات أو تقارير حيث تهم سرعة القراءة وبساطة الاستعلامات أكثر من كفاءة الكتابة.
- حين تستطيع إبقاء المصدر ونسخه في معاملة واحدة، أو تستطيع تحمّل تأخر قصير ولديك مسار نشر موثوق.

## متى لا تستخدمه

- حين لم تقِس مشكلة قراءة. فالمخططات المطبَّعة بفهارس جيدة تذهب بعيدًا جدًا؛ ابدأ هناك.
- حين تتغير القيمة المنسوخة كثيرًا وتُنسخ إلى صفوف كثيرة، فيتفرع كل تغيير إلى تحديث مكلف.
- حين تكون متطلبات الصحة صارمة ولا تستطيع تحديث المصدر والنسخ ذريًا أو تسويتها بموثوقية.
- حين سيعطي [العرض المجسّد](../العرض-المجسّد/) أو [التخزين المؤقت بالقراءة عبره](../التخزين-المؤقت-بالقراءة-عبره/) سرعة القراءة نفسها دون تغيير المخطط الأساسي.
- حين تكتب فرق أو خدمات كثيرة إلى الجداول نفسها. فيجب أن يعرف كل كاتب عن كل نسخة، وهذا نادرًا ما ينجو من الاحتكاك بالواقع.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تتجنب القراءات الساخنة الربطات والمجاميع، كثيرًا بمرتبة عشرية | يجب أن يحدّث كل مسار كتابة النسخ، وسهل نسيان واحدة |
| تصبح الاستعلامات أبسط وأسهل فهرسة | قد تنجرف النسخ، منتجةً بيانات تناقض نفسها |
| يعمل في المخازن التي لا تدعم الربطات | تخزين إضافي وصفوف أعرض |
| تتوفر المجاميع وقت القراءة بلا مسح | تتفرع تحديثات القيم المنسوخة على نطاق واسع عبر صفوف كثيرة |
| تلتقط أعمدة اللقطات تاريخًا سيفقده النموذج المطبَّع | تلمس تغييرات المخطط أماكن أكثر، والنموذج أصعب فهمًا على القادمين الجدد |

التوتر المحوري بين [السلامة المرجعية](https://en.wikipedia.org/wiki/Referential_integrity) بالبناء وأداء القراءة بالتصميم. يجعل المخطط المطبَّع عدم الاتساق مستحيلًا لأن كل حقيقة تُخزّن مرة. ويجعل المخطط غير المطبَّع قراءات معينة رخيصة بتخزين الحقائق عدة مرات، ويجعل عدم الاتساق ممكنًا. ألغِ التطبيع بضيق، للمسارات الساخنة المقيسة، وأبقِ مصدر حقيقة كل نسخة واضحًا، وحدّث النسخ في المعاملة نفسها حيث تستطيع، وسوِّ ما لا تستطيع.

## ملاحظات التنفيذ

- **سمِّ مصدر الحقيقة لكل نسخة**، في تعليقات المخطط أو وثيقة تصميم. إن استطاع عمودان كلاهما أن يكون القيمة «الحقيقية»، فستحصل على جوابين.
- **فضّل الصيانة في المعاملة نفسها.** إنها الطريقة الوحيدة لإبقاء النسخ صحيحة تمامًا. وتستطيع مشغلات قاعدة البيانات فعلها، بكلفة إخفاء المنطق عن مطوري التطبيقات.
- **استخدم النشر اللاتزامني للتفرعات الواسعة.** للنسخ عبر الخدمات أو أعداد الصفوف الكبيرة، انشر بـ[التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/) أو أحداث المجال وتقبّل تأخرًا قصيرًا.
- **افصل اللقطات عن الذاكرات المؤقتة.** ينبغي تجميد السعر المدفوع أو العنوان المشحون إليه؛ وينبغي على الأرجح أن يتبع اسم العرض المصدر. دوّن أيهما أي.
- **احترس من التحديثات خارج الترتيب** بالطوابع الزمنية أو الإصدارات، كما تفعل `recordShipmentEvent`.
- **سوِّ ونبّه.** مهمة مجدولة تعيد حساب النسخ من المصدر تأمين رخيص وتلتقط عللًا تفوتها الاختبارات.
- **اختبر مسارات الكتابة، لا القراءات فقط.** لكل عملية تلمس المصدر، أكّد أن النسخ تتطابق بعدها.

## استخدامات معروفة

- تلغي مستودعات البيانات البُعدية تطبيع السمات الوصفية في جداول الأبعاد، اتباعًا لنهج Ralph Kimball، فتحتاج الاستعلامات التحليلية ربطات قليلة.
- إرشادات نمذجة البيانات في Apache Cassandra مدفوعة بالاستعلامات: تصمم جدولًا واحدًا لكل استعلام وتكرر البيانات عبر الجداول.
- يوصي توثيق Azure Cosmos DB وMongoDB بتضمين البيانات ذات الصلة في مستند واحد حين تُقرأ معًا وتكون محدودة الحجم.
- ينمذج مستخدمو Amazon DynamoDB عادةً بـ[تصميم الجدول الواحد](../تصميم-الجدول-الواحد/)، مخزّنين العناصر ذات الصلة معًا تحت مفاتيح تقسيم مشتركة.
- تحفظ تطبيقات علائقية كثيرة ذاكرات عدادات مؤقتة، مثل عدد التعليقات على منشور؛ ويدعم Ruby on Rails هذا مباشرة بخياره `counter_cache`.

## أنماط ذات صلة

- [العرض المجسّد](../العرض-المجسّد/): بيانات غير مطبَّعة مصونة في بنية منفصلة قابلة لإعادة البناء بدلًا من المخطط الأساسي.
- [جدول الفهرس](../جدول-الفهرس/): تكرار محدد يدعم البحث بمفتاح ثانوي.
- [تصميم الجدول الواحد](../تصميم-الجدول-الواحد/): إلغاء التطبيع مأخوذًا إلى نهايته المنطقية في مخازن المفاتيح والقيم والمستندات.
- [المخطط النجمي](../المخطط-النجمي/): إلغاء تطبيع منضبط للتحليلات.
- [فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/): يفصل نموذجي الكتابة والقراءة، فيمكن إلغاء تطبيع نموذج القراءة بحرية.
- [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/): ينشر تغييرات المصدر إلى النسخ غير المطبَّعة لاتزامنيًا.
- [التخزين المؤقت بالقراءة عبره](../التخزين-المؤقت-بالقراءة-عبره/): بديل يسرّع القراءات دون تغيير المخطط.
- [قاعدة البيانات المشغولة](../قاعدة-البيانات-المشغولة/): النمط المضاد الذي قد يؤدي إليه الحساب المفرط وقت الاستعلام.

## المراجع وقراءات إضافية

- E. F. Codd، «A Relational Model of Data for Large Shared Data Banks»، *Communications of the ACM* 13(6)، 1970. أصل التطبيع. <https://doi.org/10.1145/362384.362685>
- Ralph Kimball وMargy Ross، *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*، الطبعة الثالثة، Wiley، 2013. <https://www.wiley.com/en-us/The+Data+Warehouse+Toolkit%3A+The+Definitive+Guide+to+Dimensional+Modeling%2C+3rd+Edition-p-9781118530801>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017. يناقش الفصل 2 التطبيع، وإلغاء التطبيع، ونماذج المستندات. <https://dataintensive.net/>
- Pramod J. Sadalage وMartin Fowler، *NoSQL Distilled: A Brief Guide to the Emerging World of Polyglot Persistence*، Addison-Wesley، 2012. <https://martinfowler.com/books/nosql.html>
- Microsoft، «Data modeling in Azure Cosmos DB»، Microsoft Learn. <https://learn.microsoft.com/en-us/azure/cosmos-db/modeling-data>
- توثيق Apache Cassandra، «Introduction» إلى نمذجة البيانات. <https://cassandra.apache.org/doc/latest/cassandra/developing/data-modeling/intro.html>
- Microsoft، «Materialized View pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/materialized-view>
- ويكيبيديا، «Denormalization». <https://en.wikipedia.org/wiki/Denormalization>
