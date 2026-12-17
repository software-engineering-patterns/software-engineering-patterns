---
title: الاستمرارية الأحادية
slug: الاستمرارية-الأحادية
category: anti-patterns
kind: anti-pattern
summary: تخزين كل أنواع البيانات التي ينتجها تطبيق في مخزن بيانات واحد، فتتنافس أعباء عمل غير مترابطة على الموارد نفسها ولا يحصل أيٌّ منها على التخزين الذي يحتاجه.
aliases:
  - الاستمرارية الأحادية
  - قاعدة بيانات واحدة لكل شيء
  - مخزن واحد يناسب الجميع
  - Monolithic Persistence
  - One Database for Everything
  - Single Store Fits All
tags:
  - performance
  - cloud
  - data-storage
  - scalability
related:
  - الاستمرارية-متعددة-اللغات
  - قاعدة-البيانات-المشغولة
  - قاعدة-البيانات-المشتركة
  - قاعدة-بيانات-لكل-خدمة
  - فصل-مسؤولية-الأوامر-والاستعلامات
  - صندوق-الصادر-المعاملاتي
  - العرض-المجسّد
  - التقسيم-الأفقي
---
# الاستمرارية الأحادية

## ملخص

الاستمرارية الأحادية تعني وضع كل بيانات التطبيق، مهما كان شكلها، أو حجمها، أو نمط الوصول إليها، في مخزن بيانات واحد، عادةً [قاعدة البيانات العلائقية](https://en.wikipedia.org/wiki/Relational_database) التي بدأ بها الفريق. فالطلبات، وسجلات التدقيق، وحالة الجلسات، وأحداث تتبع النقرات، والوثائق المرفوعة، وفهارس البحث كلها تتشارك مجموعة واحدة من نوى المعالجة، وقرصًا واحدًا، ومدير أقفال واحدًا، وحد اتصالات واحدًا. ويصبح المخزن اختناقًا، وقد تبطئ دفعة من الكتابات الرخيصة منخفضة القيمة (أسطر السجلات، والقياس عن بعد) الكتابات المكلفة عالية القيمة (عمليات الدفع).

## أسماء أخرى

يأتي الاسم من كتالوج أنماط الأداء المضادة في Azure من Microsoft. وتصفها الفرق بـ«قاعدة بيانات واحدة لكل شيء»، أو «قاعدة البيانات هي نقطة التكامل»، أو ببساطة «Postgres الكبير». وتتداخل مع أسلوب التكامل [قاعدة البيانات المشتركة](../قاعدة-البيانات-المشتركة/)، لكن التركيز مختلف: قاعدة البيانات المشتركة تتعلق بتطبيقات عدة تقترن عبر مخطط واحد، بينما الاستمرارية الأحادية تتعلق بتطبيق واحد يجبر أعباء عمل مختلفة جدًا على مخزن واحد.

## الأعراض

- **تبطئ ميزات غير مترابطة بعضها بعضًا.** يرتفع زمن استجابة الدفع في كل مرة تعمل فيها مهمة تحليلات فريق التسويق، أو حين تتبع دفعة تسجيل عملية نشر.
- **قاعدة البيانات أسخن مورد في كل حادثة.** وحدة المعالجة، أو عمليات الإدخال والإخراج في الثانية، أو إنتاجية كتابة السجل مثبتة عند الحد، ومع ذلك لا يبدو أي استعلام منفرد مكلفًا.
- **تنمو بعض الجداول أسرع بكثير من البقية.** يحمل جدول `audit_log` أو `events` 95 بالمئة من الصفوف ومعظم حركة الكتابة، بينما جداول العمل الأساسية صغيرة.
- **تنافس الأقفال والمزالج.** تظهر انتظارات على سجل المعاملات، أو صفحات الفهارس، أو أقفال الصفوف في إحصاءات الانتظار لقاعدة البيانات أثناء الذروات.
- **بيانات محرجة بالشكل الخاطئ.** كائنات ثنائية كبيرة مخزنة في أعمدة جداول، وكتل JSON مستعلم عنها بمسح كامل، وبيانات سلاسل زمنية مفهرسة بطابع زمني متزايد أبدًا، وبحث نصي كامل يُجرى بـ`LIKE '%term%'`.
- **التوسع يعني آلة أكبر.** الرافعة الوحيدة التي يسحبها أي أحد التوسع الرأسي لقاعدة البيانات الواحدة، وكل خطوة تكلف أكثر من سابقتها.

## الأسباب

- **بدأت صغيرة.** قاعدة بيانات علائقية واحدة افتراض معقول لمنتج جديد. وأُضيف كل نوع جديد من البيانات هناك لأن نص الاتصال موجود أصلًا.
- **تبدو المعاملات أكثر أمانًا.** كتابة الطلب ومدخل تدقيقه في المعاملة نفسها تعطي اتساقًا قويًا لا يريد أحد التخلي عنه، حتى حين لا يحتاجه مدخل التدقيق.
- **خوف تشغيلي من التقنيات الجديدة.** تشغيل مخزن ثانٍ يعني نسخًا احتياطية، ومراقبة، وتحكمًا في الوصول، ومعرفة مناوبة لشيء جديد.
- **لا أحد يملك نموذج البيانات ككل.** تضيف الميزات جداول مستقلة؛ ولا أحد يتراجع خطوة ليسأل أي البيانات تنتمي معًا.
- **احتياجات التقارير مُلبّاة في المخزن التشغيلي.** يستعلم المحللون من الإنتاج مباشرة لعدم وجود مستودع بيانات أو نسخة قراءة متماثلة.

## العواقب

- **تنافس بين أعباء العمل.** الكتابات عالية الحجم منخفضة القيمة تتشارك سجل المعاملات، ومجمّع المخازن المؤقتة، وميزانية الإدخال والإخراج مع المعاملات الحرجة.
- **تخزين غير متوافق.** المحركات العلائقية ممتازة في السجلات المعاملاتية وقيمة سيئة للكتل الثنائية، أو السلاسل الزمنية للإلحاق فقط، أو البحث. وتدفع أسعارًا ممتازة لتخزين بيانات بشكل يخدمها سيئًا.
- **خيارات توسع محدودة.** لا تستطيع توسيع عبء التدقيق مستقلًا عن عبء الطلبات. كل شيء يتوسع معًا، أو لا شيء.
- **نطاق انفجار أكبر.** ترحيل جامح، أو قفل طويل، أو قرص ممتلئ بسبب السجلات يُسقط التطبيق كله.
- **صيانة أبطأ.** تستغرق النسخ الاحتياطية، والاستعادات، وإعادة بناء الفهارس، وترحيلات المخطط وقتًا أطول لأن قاعدة البيانات تحمل بيانات أكثر بكثير مما يحتاجه المجال الأساسي.

## مثال

يسجّل متجر إلكتروني كل طلب، ومدخل سجل تدقيق، وحدث تحليلات لكل عملية دفع. وتذهب الثلاثة إلى قاعدة البيانات العلائقية نفسها، في المعاملة نفسها.

```typescript
import { Pool, type PoolClient } from "pg";

interface Order {
  id: string;
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}

const db = new Pool({ connectionString: process.env.DATABASE_URL, max: 20 });

export async function placeOrder(order: Order, requestMeta: { ip: string; userAgent: string }): Promise<void> {
  const client: PoolClient = await db.connect();
  try {
    await client.query("BEGIN");
    await client.query("INSERT INTO orders (id, customer_id, status) VALUES ($1, $2, 'placed')", [order.id, order.customerId]);
    for (const line of order.lines) {
      await client.query(
        "INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
        [order.id, line.sku, line.quantity, line.unitPriceCents],
      );
    }
    // Audit trail: append-only, kept for seven years, rarely read.
    await client.query(
      "INSERT INTO audit_log (entity, entity_id, action, payload, at) VALUES ('order', $1, 'placed', $2, now())",
      [order.id, JSON.stringify(order)],
    );
    // Clickstream analytics: high volume, read only by nightly reports.
    await client.query(
      "INSERT INTO analytics_events (type, customer_id, ip, user_agent, payload, at) VALUES ('checkout', $1, $2, $3, $4, now())",
      [order.customerId, requestMeta.ip, requestMeta.userAgent, JSON.stringify(order)],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
```

يتلقى جدول `analytics_events` نفسه أيضًا مشاهدات الصفحات، واستعلامات البحث، وظهورات المنتجات من نقاط نهاية أخرى، عشرات الآلاف من الصفوف في الدقيقة. وأثناء تخفيضات، يمتلئ سجل المعاملات بإدراجات التحليلات، وتنتظر معاملة الطلب خلفها، ويتضاعف زمن استجابة الدفع ثلاث مرات. وتقرير ليلي يمسح `analytics_events` يطرد جداول الطلبات من ذاكرة المخازن المؤقتة، فتكون أول عمليات دفع الصباح بطيئة أيضًا.

## الحل بعد إعادة الهيكلة

افصل البيانات حسب طريقة استخدامها، وأعطِ كل نوع مخزنًا يناسبه. وهذه [الاستمرارية متعددة اللغات](../الاستمرارية-متعددة-اللغات/) مطبقة استجابةً لمشكلة مقيسة. أبقِ النواة المعاملاتية علائقية؛ وانقل البيانات الإلحاقية فقط، أو عالية الحجم، أو مختلفة الشكل إلى مكان آخر.

```typescript
import { Pool } from "pg";

interface Order {
  id: string;
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}

interface DomainEvent {
  id: string;
  type: string;
  occurredAt: string;
  payload: unknown;
}

// Analytics events go to a stream or log store built for high-volume appends.
interface EventStream {
  publish(topic: string, events: DomainEvent[]): Promise<void>;
}

const orders = new Pool({ connectionString: process.env.ORDERS_DATABASE_URL, max: 20 });

export async function placeOrder(order: Order): Promise<void> {
  const client = await orders.connect();
  try {
    await client.query("BEGIN");
    await client.query("INSERT INTO orders (id, customer_id, status) VALUES ($1, $2, 'placed')", [order.id, order.customerId]);
    await client.query(
      `INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents)
       SELECT $1, l.sku, l.quantity, l.unit_price_cents
       FROM jsonb_to_recordset($2::jsonb) AS l(sku text, quantity int, unit_price_cents int)`,
      [order.id, JSON.stringify(order.lines.map((l) => ({ sku: l.sku, quantity: l.quantity, unit_price_cents: l.unitPriceCents })))],
    );
    // One small outbox row replaces the audit and analytics inserts.
    await client.query(
      "INSERT INTO outbox (id, type, payload) VALUES (gen_random_uuid(), 'OrderPlaced', $1)",
      [JSON.stringify(order)],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// A relay drains the outbox to the event stream. Audit and analytics consumers
// subscribe and write to their own stores (object storage, a columnar warehouse).
export async function relayOutbox(stream: EventStream, batchSize = 500): Promise<number> {
  const client = await orders.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<{ id: string; type: string; payload: unknown; created_at: Date }>(
      "SELECT id, type, payload, created_at FROM outbox ORDER BY created_at LIMIT $1 FOR UPDATE SKIP LOCKED",
      [batchSize],
    );
    if (rows.length > 0) {
      await stream.publish(
        "orders",
        rows.map((r) => ({ id: r.id, type: r.type, occurredAt: r.created_at.toISOString(), payload: r.payload })),
      );
      await client.query("DELETE FROM outbox WHERE id = ANY($1::uuid[])", [rows.map((r) => r.id)]);
    }
    await client.query("COMMIT");
    return rows.length;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
```

أحداث مشاهدة الصفحات والبحث التي لم تحتج معاملة أصلًا تتخطى قاعدة البيانات كليًا: تنشر نقاط النهاية تلك مباشرة إلى تيار الأحداث. ولاحقًا:

- **مستهلك التدقيق** يكتب الأحداث إلى تخزين كائنات إلحاقي فقط غير قابل للتغيير مقسّم حسب التاريخ، بسياسة احتفاظ تطابق متطلب السنوات السبع. وهو رخيص، ودائم، ولا يتنافس أبدًا مع عمليات الدفع.
- **مستهلك التحليلات** يحمّل الأحداث إلى مستودع بيانات عمودي حيث تعمل التقارير الليلية، بعيدًا عن قاعدة البيانات التشغيلية.
- **حالة الجلسات** تنتقل إلى مخزن مفتاح وقيمة بانتهاء صلاحية، وتنتقل صور المنتجات من عمود `bytea` إلى تخزين كائنات خلف شبكة توصيل محتوى.

يحافظ [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/) على الضمان المهم (لا يُقدَّم طلب أبدًا دون حدثه) مع نقل البيانات الثقيلة خارجًا. وبعض الإرشاد للترحيل:

- **قِس قبل أن تقسم.** استخدم إحصاءات قاعدة البيانات لإيجاد الجداول التي تأخذ أكثر الكتابات، والإدخال والإخراج، والتخزين. وانقل أكبر عبء وأقله معاملاتية أولًا.
- **اسأل أي اتساق تحتاجه كل قطعة بيانات حقًا.** يتحمل التدقيق والتحليلات عادةً ثوانٍ من التأخير. وحجوزات المخزون عادةً لا.
- **احسب الكلفة التشغيلية.** يحتاج كل مخزن جديد نسخًا احتياطية، ومراقبة، وأمنًا، وخبرة. ومخزنان أو ثلاثة مختارة جيدًا كثيرًا ما تتفوق على سبعة.
- **افصل القراءات أيضًا.** حين تكون استعلامات التقارير هي المشكلة، قد تكفي نسخة قراءة متماثلة أو [العرض المجسّد](../العرض-المجسّد/)، دون تغيير مكان كتابة البيانات. ويضفي [CQRS](../فصل-مسؤولية-الأوامر-والاستعلامات/) طابعًا رسميًا على ذلك الفصل.
- **قسّم داخل مخزن حين يناسب الشكل.** إن كان جدول ضخم واحد هو المشكلة لكن نمط الوصول إليه يناسب المحرك، فقد يكون [التقسيم الأفقي](../التقسيم-الأفقي/) أو تقسيم الجداول أبسط من تقنية جديدة.

## متى تستخدمه

المخزن الواحد كثيرًا ما يكون الخيار الصائب المقصود:

- **المنتجات المبكرة والفرق الصغيرة.** قاعدة بيانات علائقية واحدة مُدارة جيدًا أرخص تشغيلًا وأسهل فهمًا من عدة مخازن. وقسّم لاحقًا، حين تقول القياسات ذلك.
- **البيانات التي تحتاج حقًا معاملات عبر الكيانات.** إن كانت مدخلات التدقيق مطلوبة قانونيًا للالتزام ذريًا مع التغيير الذي تسجّله، فقد يكون إبقاؤها معًا صحيحًا؛ وفكّر في تقسيم الجدول بدلًا من ذلك.
- **حجم متواضع متوقع.** حين يكون الحمل الكلي جزءًا صغيرًا من سعة قاعدة البيانات والنمو بطيئًا، لن يظهر التنافس.
- **مخزن يناسب أصلًا عدة أشكال جيدًا.** تقدم قواعد البيانات الحديثة JSON، والبحث النصي الكامل، والتقسيم. واستخدام تلك الميزات معقول حين تكون أعباء العمل صغيرة.

## متى لا تستخدمه

- **حين تتشارك الكتابات عالية الحجم منخفضة القيمة الموارد مع المعاملات الحرجة.** ينبغي ألا تتنافس السجلات، والقياس عن بعد، وبيانات تتبع النقرات مع المدفوعات.
- **حين يكون للبيانات شكل مختلف بوضوح.** للكائنات الثنائية الكبيرة، والسلاسل الزمنية، والرسوم البيانية، وفهارس البحث كلٌّ منها مخازن مبنية لها.
- **حين تختلف متطلبات الاحتفاظ اختلافًا كبيرًا.** ينبغي ألا تبطئ سبع سنوات من بيانات التدقيق النسخ الاحتياطية لطلبات اليوم.
- **حين تحتاج توسعًا مستقلًا.** إن كان عبء واحد يجب أن ينمو عشرة أضعاف أثناء الذروات بينما يبقى آخر مستويًا، فافصلهما.
- **حين تعمل استعلامات التقارير على المخزن التشغيلي.** انقل التحليلات إلى نسخة متماثلة أو مستودع بيانات.

## أنماط ذات صلة

- [الاستمرارية متعددة اللغات](../الاستمرارية-متعددة-اللغات/): النمط الإيجابي؛ اختر المخازن حسب نوع البيانات ونمط الوصول.
- [قاعدة البيانات المشغولة](../قاعدة-البيانات-المشغولة/): نمط مضاد شقيق عن وضع معالجة كثيرة جدًا في قاعدة البيانات، كثيرًا ما يظهر بجانب هذا.
- [قاعدة البيانات المشتركة](../قاعدة-البيانات-المشتركة/): تطبيقات عدة تتكامل عبر مخطط واحد، نوع مختلف لكن ذو صلة من الاقتران.
- [قاعدة بيانات لكل خدمة](../قاعدة-بيانات-لكل-خدمة/): متغير الخدمات المصغرة، حيث تملك كل خدمة مخزنها الخاص.
- [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/): يحافظ على تسليم ذري حين تنقل البيانات الثانوية خارج المخزن الرئيسي.
- [فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/): يفصل نماذج الكتابة والقراءة، كثيرًا في مخازن مختلفة.
- [العرض المجسّد](../العرض-المجسّد/): يحسب نماذج القراءة مسبقًا فتكف التقارير عن ضرب الجداول المعاملاتية.
- [التقسيم الأفقي](../التقسيم-الأفقي/): ينشر بيانات مخزن واحد عبر العقد حين تكون المشكلة الحجم لا الشكل.

## المراجع وقراءات إضافية

- Microsoft، «Monolithic Persistence antipattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/monolithic-persistence/>
- Microsoft، «Busy Database antipattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/busy-database/>
- Martin Fowler، «PolyglotPersistence»، martinfowler.com، 2011. <https://martinfowler.com/bliki/PolyglotPersistence.html>
- Pramod J. Sadalage وMartin Fowler، *NoSQL Distilled: A Brief Guide to the Emerging World of Polyglot Persistence*، Addison-Wesley، 2012.
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017. تشرح الفصول عن محركات التخزين، والتكرار، والبيانات المشتقة لماذا نادرًا ما يناسب مخزن واحد كل عبء عمل.
- Chris Richardson، «Pattern: Database per service»، microservices.io. <https://microservices.io/patterns/data/database-per-service.html>
- Chris Richardson، «Pattern: Transactional outbox»، microservices.io. <https://microservices.io/patterns/data/transactional-outbox.html>
- Wikipedia، «Polyglot persistence». <https://en.wikipedia.org/wiki/Polyglot_persistence>
