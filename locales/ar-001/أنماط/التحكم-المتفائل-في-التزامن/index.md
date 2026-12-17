---
title: التحكم المتفائل في التزامن
slug: التحكم-المتفائل-في-التزامن
category: concurrency
kind: pattern
summary: دع المعاملات تمضي بلا أقفال، ثم تحقق وقت التثبيت أن شيئًا مما قرأته لم يتغير، وأعد أو ارفض المتعارضة منها.
aliases:
  - التحكم المتفائل في التزامن
  - OCC
  - القفل المتفائل
  - التزامن المتفائل
  - Optimistic Concurrency Control
  - Optimistic locking
  - Optimistic concurrency
tags:
  - concurrency
  - transactions
  - databases
  - versioning
related:
  - القفل-المتفائل-دون-اتصال
  - القفل-المتشائم-دون-اتصال
  - الذاكرة-المعاملاتية-البرمجية
  - القيمة-ذات-الإصدار
  - الطلب-الشرطي
  - إعادة-المحاولة
  - التراجع-الأسي-مع-الارتعاش
  - وحدة-العمل
---
# التحكم المتفائل في التزامن

## ملخص

يفترض التحكم المتفائل في التزامن (OCC) أن التعارضات نادرة ولا يقفل شيئًا بينما العمل جارٍ. تقرأ كل معاملة ما تحتاجه، وتحسب تغييراتها بشكل خاص، وعند التثبيت تتحقق أن البيانات التي قرأتها لا تزال الإصدار الذي رأته. إن كانت كذلك، تُكتب التغييرات؛ وإن لم تكن، تُجهض المعاملة وإما تُعاد أو يُبلّغ عنها تعارضًا.

## أسماء أخرى

OCC، والقفل المتفائل (optimistic locking، مع أنه لا قفل يُحمل)، والتزامن المتفائل (optimistic concurrency). وفي واجهات HTTP البرمجية تظهر الفكرة نفسها طلباتٍ شرطية بوسوم الكيانات (ETags).

## الغرض

منع التحديثات المفقودة والكتابات غير المتسقة دون جعل القراء والكتّاب ينتظرون بعضهم، باكتشاف التعارضات وقت التثبيت بدلًا من منعها مقدمًا.

## المشكلة

تحتفظ خدمة مخزون بصف لكل منتج: الوحدات المتوفرة، والوحدات المحجوزة، وهكذا. يصل طلبا دفع لآخر ثلاث لوحات مفاتيح بفارق بضع ملي ثوانٍ. يقرأ كلٌّ منهما الصف، ويرى ثلاثًا متاحة، ويحجز اثنتين، ويكتب `reserved = 2`. وينجح كلاهما. للمستودع الآن أربع وحدات موعودة وثلاث على الرف. هذا [تحديث مفقود](https://en.wikipedia.org/wiki/Lost_update): كتبت الكتابة الثانية بصمت فوق الأولى، بناءً على بيانات كانت بائتة أصلًا.

الإصلاح الواضح قفل: `SELECT ... FOR UPDATE`، أو قفل إقصاء حول القراءة والتعديل والكتابة. يعمل، لكن كل دفع لمنتج شائع يصطف الآن خلف الآخرين، ويظهر وقت انتظار القفل في تأخير الذيل، والطلب الذي يموت حاملًا قفلًا يعطّل الجميع حتى مهلة. ومعظم الوقت، يلمس دفعان منتجين مختلفين، فلا يشتري كل ذلك الانتظار شيئًا.

تظهر المشكلة نفسها مع الناس. يفتح وكيل دعم نموذج عنوان عميل، ويذهب لشرب القهوة، ويحفظ بعد عشرين دقيقة، كاتبًا فوق تصحيح أجراه العميل في الأثناء. ولا تستطيع حمل قفل قاعدة بيانات عشرين دقيقة.

## السياق والقوى المؤثرة

- **التعارضات غير شائعة.** تلمس معظم المعاملات المتزامنة سجلات مختلفة.
- **الانتظار مكلف.** تضيف الأقفال تأخيرًا، وتقلل الإنتاجية، وتخاطر بـ[الجمود](https://en.wikipedia.org/wiki/Deadlock) والأقفال العالقة.
- **التحديثات المفقودة غير مقبولة.** تفسد الكتابات الصامتة فوق غيرها المخزون، والأرصدة، والمستندات.
- **بعض العمل يمتد لفترات طويلة.** لا تستطيع تعديلات المستخدم وسير العمل متعدد الطلبات حمل الأقفال.
- **يجب أن تكون إعادة العمل محتملة.** المعاملة المُجهضة تعيد قراءاتها وحسابها، وهذا مقبول إن كان رخيصًا وخاليًا من الآثار الجانبية.
- **يحتاج المستدعون إشارة واضحة.** ينبغي أن يكون التعارض قابلًا للتمييز عن الأخطاء الأخرى حتى يُعاد أو يُعرض على مستخدم.

## الحل

وصف H. T. Kung وJohn T. Robinson المخطط في 1981 بثلاث مراحل:

1. **مرحلة القراءة.** تقرأ المعاملة البيانات، مدوّنة إصدار كل عنصر، وتحسب كتاباتها بشكل خاص.
2. **مرحلة التحقق.** عند التثبيت، يفحص النظام إن كان أي عنصر قرأته المعاملة قد غيّرته معاملة ثُبّتت بعد القراءة.
3. **مرحلة الكتابة.** إن نجح التحقق، تصبح الكتابات الخاصة مرئية. وإن لم ينجح، تُجهض المعاملة.

في شيفرة التطبيقات، الصورة الأشيع **عمود إصدار** مقرونًا بكتابة شرطية. يحمل كل صف رقم إصدار (أو طابعًا زمنيًا، أو تجزئة، أو ETag). ويقول التحديث «اضبط هذه القيم، وزِد الإصدار، فقط حيث لا يزال الإصدار هو الذي قرأته». وتؤدي قاعدة البيانات التحقق والكتابة عبارةً ذرية واحدة. وإن تأثرت صفر صفوف، فقد سبقك أحد آخر.

المشاركون:

- **السجل ذو الإصدار**: بيانات زائد إصدار يتغير مع كل كتابة.
- **المعاملة**: تقرأ السجلات وتتذكر إصداراتها.
- **المتحقق**: الكتابة الشرطية، أو عملية المقارنة والتبديل، أو فحص وقت التثبيت.
- **معالج التعارض**: يعيد دورة القراءة والحساب والكتابة كاملة، أو يدمج، أو يبلّغ المستدعي بالتعارض.

يجب أن تبدأ الإعادة من قراءة جديدة. فإعادة الكتابة فقط بالقيم البائتة نفسها ستخفق مجددًا ببساطة، أو أسوأ، تنجح مقابل فحص إصدار تخطيته.

يجلس OCC بجانب عدة مداخل في الفهرس. [القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/) نسخة التطبيقات المؤسسية من فهرس Martin Fowler، مركزةً على معاملات العمل التي تمتد عبر عدة طلبات ووقت تفكير المستخدم. وتطبق [الذاكرة المعاملاتية البرمجية](../الذاكرة-المعاملاتية-البرمجية/) OCC على متغيرات الذاكرة. ويحمل [الطلب الشرطي](../الطلب-الشرطي/) فحص الإصدار عبر HTTP بـ`If-Match`. و[القفل المتشائم دون اتصال](../القفل-المتشائم-دون-اتصال/) الاستراتيجية المعاكسة: اقفل أولًا، فلا يمكن أن تحدث التعارضات.

## البنية

```mermaid
sequenceDiagram
    participant A as Checkout A
    participant B as Checkout B
    participant DB as Inventory table
    A->>DB: read KB-101 (reserved 0, version 7)
    B->>DB: read KB-101 (reserved 0, version 7)
    A->>DB: update reserved = 2 where version = 7
    DB-->>A: 1 row updated (now version 8)
    B->>DB: update reserved = 2 where version = 7
    DB-->>B: 0 rows updated (conflict)
    B->>DB: re-read KB-101 (reserved 2, version 8)
    B-->>B: only 1 available, reject or reserve less
```

يقرأ الدفعان كلاهما الإصدار 7 ويمضيان دون حجب بعضهما. يثبّت A أولًا ويصبح الإصدار 8. ولا يطابق تحديث B الشرطي أي صف، فيعرف B أن رؤيته كانت بائتة. فيعيد القراءة، ويعيد تطبيق قاعدة عمله على الحالة الحالية، ويكتشف هذه المرة بشكل صحيح أن المخزون غير كافٍ.

## مثال

يستخدم المستودع أدناه عمود إصدار و`UPDATE` شرطيًا. وتطابق واجهة `Db` شكل عملاء PostgreSQL الشائعين، حيث يبلّغ `rowCount` بعدد الصفوف التي تغيرت.

```typescript
interface QueryResult<Row> { rows: Row[]; rowCount: number | null }
interface Db { query<Row = unknown>(sql: string, params: unknown[]): Promise<QueryResult<Row>> }

export class ConcurrencyConflictError extends Error {
  constructor(public readonly entity: string, public readonly id: string, public readonly expectedVersion: number) {
    super(`${entity} ${id} changed since version ${expectedVersion}`);
    this.name = "ConcurrencyConflictError";
  }
}

export interface InventoryItem { sku: string; onHand: number; reserved: number; version: number }

export class InventoryRepository {
  constructor(private readonly db: Db) {}

  async get(sku: string): Promise<InventoryItem> {
    const { rows } = await this.db.query<InventoryItem>(
      `SELECT sku, on_hand AS "onHand", reserved, version FROM inventory WHERE sku = $1`,
      [sku],
    );
    const item = rows[0];
    if (!item) throw new Error(`unknown sku ${sku}`);
    return item;
  }

  async save(item: InventoryItem): Promise<InventoryItem> {
    const result = await this.db.query(
      `UPDATE inventory
          SET on_hand = $2, reserved = $3, version = version + 1
        WHERE sku = $1 AND version = $4`,
      [item.sku, item.onHand, item.reserved, item.version],
    );
    if (result.rowCount !== 1) throw new ConcurrencyConflictError("inventory", item.sku, item.version);
    return { ...item, version: item.version + 1 };
  }
}
```

يعيد مساعد صغير دورة القراءة والتحقق والكتابة كاملة عند التعارض، بتراجع أسي محدود وارتعاش كامل حتى تتفرق الطلبات المتصادمة بدلًا من التصادم مجددًا.

```typescript
export async function withOptimisticRetry<T>(
  operation: () => Promise<T>,
  { maxAttempts = 5, baseDelayMs = 10, maxDelayMs = 500 } = {},
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!(error instanceof ConcurrencyConflictError) || attempt >= maxAttempts) throw error;
      const ceiling = Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1));
      await new Promise((resolve) => setTimeout(resolve, Math.random() * ceiling));
    }
  }
}

export class InsufficientStockError extends Error {}

export function reserveStock(repo: InventoryRepository, sku: string, quantity: number): Promise<InventoryItem> {
  return withOptimisticRetry(async () => {
    const item = await repo.get(sku); // read phase: always fresh on each attempt
    const available = item.onHand - item.reserved;
    if (available < quantity) throw new InsufficientStockError(`${sku}: ${available} available`);
    return repo.save({ ...item, reserved: item.reserved + quantity }); // validate and write
  });
}
```

الإعادة التلقائية صحيحة حين تستطيع آلة إعادة حساب التغيير بأمان. وحين يجري شخص التغيير، فالإعادة ستتجاهل حكمه، فيعود التعارض إليه بدلًا من ذلك. يكشف هذا المعالج الإصدار ETag ويتطلب `If-Match` على التحديثات، مُرجعًا `412 Precondition Failed` عند عدم التطابق.

```typescript
interface Address { line1: string; city: string; postalCode: string; country: string }

export function createAddressHandler(db: Db) {
  return async function updateCustomerAddress(request: Request, customerId: string): Promise<Response> {
    const ifMatch = request.headers.get("if-match");
    const expected = ifMatch?.match(/^"v(\d+)"$/)?.[1];
    if (expected === undefined) return new Response("If-Match header required", { status: 428 });

    const address = (await request.json()) as Address;
    const result = await db.query<{ version: number }>(
      `UPDATE customers SET address = $2, version = version + 1
        WHERE id = $1 AND version = $3 RETURNING version`,
      [customerId, JSON.stringify(address), Number(expected)],
    );
    const updated = result.rows[0];
    if (!updated) {
      return new Response("Customer changed since you loaded it; reload and reapply", { status: 412 });
    }
    return new Response(null, { status: 204, headers: { etag: `"v${updated.version}"` } });
  };
}
```

سيميز معالج إنتاجي أيضًا «لا عميل كهذا» (404) عن «عدم تطابق الإصدار» (412)، مثلًا بفحص الوجود حين لا يُرجع صف.

## متى تستخدمه

- حين تكون التعارضات نادرة نسبةً إلى عدد المعاملات، مثل معظم سجلات العمل، وملفات المستخدمين، والمستندات، والتهيئة.
- حين يمتد العمل عبر وقت تفكير المستخدم أو عدة طلبات، حيث حمل الأقفال مستحيل.
- حين تريد ألا يُحجب القراء أبدًا، وألا يُحجب الكتّاب إلا لحظيًا في الكتابة الشرطية الذرية لقاعدة البيانات.
- حين يقدم المخزن كتابة شرطية أو مقارنة وتبديلًا: `WHERE version = ?` في SQL، وتعابير الشرط في DynamoDB، وإصدارات etcd وZooKeeper، و`If-Match` في HTTP.
- حين تكون إعادة التشغيل رخيصة وبلا آثار جانبية خارجية.

## متى لا تستخدمه

- حين تكون سجلات قليلة ساخنة جدًا، مثل عداد عام أو آخر مقعد لحفل نفدت تذاكره. فتحت التنافس الشديد تخفق معظم المحاولات وتهدر الإعادات السعة؛ استخدم القفل المتشائم، أو [طابور التحديث الأحادي](../طابور-التحديث-الأحادي/)، أو زيادة ذرية بدلًا من ذلك.
- حين تكون للمعاملة آثار جانبية لا تستطيع إعادتها، مثل خصم بطاقة أو إرسال بريد، قبل نقطة التثبيت. انقلها إلى ما بعد التثبيت أو إلى صندوق صادر.
- حين تقرأ المعاملات الطويلة عناصر كثيرة. فاحتمال تغير واحد على الأقل يزيد مع مجموعة القراءة، فتتضور المعاملات الطويلة.
- حين يجب ضمان أن عمل المستخدمين، متى بدأ، سيُحفظ. فالقفل المتشائم يعطيهم ذلك الوعد على حساب جعل الآخرين ينتظرون.
- حين تعطيك قاعدة البيانات الضمان الذي تحتاجه أصلًا، مثلًا `UPDATE ... SET reserved = reserved + 2 WHERE on_hand - reserved >= 2` ذري واحد. فذلك أبسط من قراءة وتعديل وكتابة بفحص إصدار.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا أقفال محمولة أثناء العمل، فلا انتظار أقفال ولا جمود | تُجهض المعاملات المتعارضة وتعيد عملها |
| إنتاجية عالية حين تكون التعارضات نادرة | تنهار الإنتاجية تحت التنافس العالي |
| يعمل عبر الطلبات ووقت تفكير المستخدم | يجب أن يحترم كل كاتب فحص الإصدار، وإلا فهو بلا معنى |
| بسيط التنفيذ بعمود إصدار | يجب معالجة التعارضات: إعادة، أو دمج، أو عرض على المستخدم |
| يتوافق بنظافة مع ETags في HTTP والكتابات الشرطية | قد تتضور المعاملات الطويلة أو الكبيرة |

التوتر المحوري بين الانتظار والإعادة. يجعل القفل المتشائم الجميع ينتظرون تحسبًا لتعارض؛ ويترك التحكم المتفائل الجميع يمضون ويجعل الخاسرين يعيدون عملهم. وأيهما أرخص يعتمد تقريبًا كليًا على معدل التعارض وكلفة الإعادة. قِس معدلات التعارض لكل نوع كيان: المتفائل صحيح عادةً للذيل الطويل من السجلات العادية، والحفنة من السجلات الساخنة حقًا تستحق تصميمًا مختلفًا.

## ملاحظات التنفيذ

- **إصدار، لا طابع زمني، حين تستطيع.** العدد الصحيح المتزايد رتيبًا لا لبس فيه. وقد تتصادم الطوابع الزمنية ضمن دقة الساعة وتنجرف بين الخوادم.
- **يجب أن يفحص كل مسار كتابة.** سكربت إدارة واحد يحدّث الصفوف بلا شرط الإصدار يعيد إدخال التحديثات المفقودة. وتضيف كثير من أدوات الربط الكائني العلائقي (`@Version` في Hibernate، ورموز التزامن في Entity Framework) الفحص تلقائيًا.
- **أعد القراءة وأعد القرار عند الإعادة.** يجب تقييم قاعدة العمل مجددًا مقابل الحالة الجديدة، كما يفعل `reserveStock`.
- **قيّد الإعادات وأضف ارتعاشًا.** اقرن حلقة الإعادة بـ[التراجع الأسي مع الارتعاش](../التراجع-الأسي-مع-الارتعاش/) واستسلم بعد محاولات قليلة بخطأ واضح.
- **تحقق من مجموعة القراءة كاملة حين يهم ذلك.** فحص الإصدار على الصف الذي تكتبه لا يحمي القرارات المبنية على صفوف أخرى قرأتها. ضمّن تلك الإصدارات في الفحص، أو استخدم عزل قاعدة البيانات القابل للتسلسل.
- **اعرف مستوى عزلك.** تنفذ قواعد بيانات كثيرة [التحكم متعدد الإصدارات في التزامن](https://en.wikipedia.org/wiki/Multiversion_concurrency_control) و[عزل اللقطة](https://en.wikipedia.org/wiki/Snapshot_isolation)، وهما متفائلان بحد ذاتهما. ويُجهض المستوى القابل للتسلسل في PostgreSQL المعاملات المتعارضة بإخفاق تسلسل يجب أن تعيده.
- **اجعل التعارضات قابلة للرصد.** عُدّ أخطاء التعارض لكل كيان؛ فالمعدل المتصاعد إشارتك إلى أن سجلًا أصبح ساخنًا.

## استخدامات معروفة

- يدعم Hibernate وJakarta Persistence API القفل المتفائل عبر سمة `@Version`.
- يدعم Entity Framework Core رموز التزامن وإصدارات الصفوف.
- يدعم Amazon DynamoDB الكتابات الشرطية، ويقدم مُعيِّن كائناته لـJava قفلًا متفائلًا بسمة إصدار.
- يستخدم Azure Cosmos DB وسوم ETag مع `If-Match` للتزامن المتفائل.
- ترفض Kubernetes التحديثات التي `resourceVersion` فيها بائت، ويقدم etcd معاملات مقارنة وتبديل على المراجعات.
- تمنع طلبات HTTP الشرطية بـ`ETag` و`If-Match`، المعرّفة في RFC 9110، التحديثات المفقودة في واجهات REST البرمجية.

## أنماط ذات صلة

- [القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/): الفكرة نفسها مطبقة على معاملات العمل الممتدة عبر عدة معاملات نظام ووقت تفكير المستخدم.
- [القفل المتشائم دون اتصال](../القفل-المتشائم-دون-اتصال/): الاستراتيجية المعاكسة، تمنع التعارضات بالقفل قبل بدء العمل.
- [الذاكرة المعاملاتية البرمجية](../الذاكرة-المعاملاتية-البرمجية/): OCC لمتغيرات الذاكرة، بمعاملات قابلة للتركيب.
- [القيمة ذات الإصدار](../القيمة-ذات-الإصدار/): يخزّن الإصدارات مع القيم، وهو ما يستخدمه OCC لفحصه.
- [الطلب الشرطي](../الطلب-الشرطي/): يحمل فحص الإصدار عبر HTTP بوسوم ETag.
- [إعادة المحاولة](../إعادة-المحاولة/): الاستجابة المعتادة للتعارض، بإعادة دورة القراءة والتحقق والكتابة كاملة.
- [التراجع الأسي مع الارتعاش](../التراجع-الأسي-مع-الارتعاش/): يمنع المعاملات المعادة من التصادم مجددًا.
- [وحدة العمل](../وحدة-العمل/): يتتبع الكائنات المتغيرة ويستطيع تطبيق فحص الإصدار على كلٍّ منها حين يثبّت.

## المراجع وقراءات إضافية

- H. T. Kung وJohn T. Robinson، «On Optimistic Methods for Concurrency Control»، *ACM Transactions on Database Systems*، 6(2)، 1981. <https://doi.org/10.1145/319566.319567>
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، «Optimistic Offline Lock» (مع David Rice). <https://martinfowler.com/eaaCatalog/optimisticOfflineLock.html>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017. يغطي الفصل 7 التحديثات المفقودة، والمقارنة والضبط، وعزل اللقطة.
- Philip A. Bernstein وVassos Hadzilacos وNathan Goodman، *Concurrency Control and Recovery in Database Systems*، Addison-Wesley، 1987.
- R. Fielding وM. Nottingham وJ. Reschke (محررون)، «HTTP Semantics»، RFC 9110، 2022، القسم 13، «Conditional Requests». <https://www.rfc-editor.org/rfc/rfc9110>
- Microsoft، «Database transactions and optimistic concurrency control»، توثيق Azure Cosmos DB. <https://learn.microsoft.com/en-us/azure/cosmos-db/nosql/database-transactions-optimistic-concurrency>
- Amazon Web Services، «DynamoDB and optimistic locking with version number»، Amazon DynamoDB Developer Guide. <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBMapper.OptimisticLocking.html>
- ويكيبيديا، «Optimistic concurrency control». <https://en.wikipedia.org/wiki/Optimistic_concurrency_control>
