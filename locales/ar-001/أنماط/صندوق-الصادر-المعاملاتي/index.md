---
title: صندوق الصادر المعاملاتي
slug: صندوق-الصادر-المعاملاتي
category: distributed-systems
kind: pattern
summary: اكتب الرسائل الصادرة في جدول صندوق صادر ضمن معاملة قاعدة البيانات نفسها التي تحمل تغيير العمل، ثم انشرها إلى الوسيط من ذلك الجدول، فلا تختلف الحالة والرسائل أبدًا.
aliases:
  - صندوق الصادر المعاملاتي
  - صندوق الصادر
  - نمط صندوق الصادر
  - Transactional Outbox
  - Outbox
  - Outbox pattern
tags:
  - distributed-systems
  - microservices
  - messaging
  - consistency
  - reliability
related:
  - صندوق-الوارد-المعاملاتي
  - الناشر-بالاستطلاع
  - تتبع-سجل-المعاملات
  - التقاط-تغيّر-البيانات
  - الملحمة
  - حدث-النطاق
  - التسليم-المضمون
  - المستقبِل-متساوي-القوى
---
# صندوق الصادر المعاملاتي

## ملخص

تواجه الخدمة التي تغيّر قاعدة بياناتها وتنشر رسالة أيضًا مشكلة الكتابة المزدوجة: قد تنجح كتابة بينما تخفق الأخرى. ويزيل صندوق الصادر المعاملاتي المشكلة بإدراج الرسالة في جدول صندوق صادر داخل [معاملة قاعدة البيانات](https://en.wikipedia.org/wiki/Database_transaction) المحلية نفسها التي تحمل تغيير العمل. وتقرأ عملية ترحيل منفصلة صندوق الصادر وتنشر كل رسالة إلى [وسيط الرسائل](https://en.wikipedia.org/wiki/Message_broker)، معيدة المحاولة حتى يقبلها الوسيط.

## أسماء أخرى

صندوق الصادر (Outbox)، ونمط صندوق الصادر (Outbox pattern). وتصف أدبيات المراسلة الأقدم الفكرة نفسها تحت «التخزين والتمرير» وجانب المنتج من [التسليم المضمون](../التسليم-المضمون/).

## الغرض

ضمان أن تُنشر الرسالة إذا، وفقط إذا، ثُبّتت معاملة قاعدة البيانات التي أنتجتها، بلا معاملة موزعة تمتد عبر قاعدة البيانات والوسيط.

## المشكلة

تحفظ خدمة طلبات طلبًا جديدًا وتنشر حدث `OrderPlaced` حتى تتفاعل خدمات المخزون، والفوترة، والبريد. والمسودة الأولى الطبيعية تبدو هكذا: ابدأ معاملة، وأدرج الطلب، وثبّت، ثم استدعِ `broker.publish(...)`.

امشِ الآن عبر حالات الإخفاق. إن انهارت العملية، أو أُعيد نشرها، أو فقدت اتصالها الشبكي بعد التثبيت وقبل النشر، يوجد الطلب ولا يسمع به أحد في الأسفل أبدًا. فلا يُحجز المخزون أبدًا ولا يتلقى العميل تأكيدًا أبدًا. واقلب الترتيب (انشر أولًا، ثم ثبّت) فتحصل على العلة المعاكسة: يخفق التثبيت بانتهاك قيد أو جمود، وتتصرف الخدمات اللاحقة بناءً على طلب غير موجود. ولا يساعد تغليف النشر داخل المعاملة المفتوحة أيضًا: فقد قبل الوسيط الرسالة قبل أن تقرر قاعدة البيانات إن كانت ستثبّت.

الإصلاح المدرسي معاملة موزعة عبر قاعدة البيانات والوسيط باستخدام [الإيداع على مرحلتين](../الإيداع-على-مرحلتين/). وفي الممارسة لا تشارك أغلب الوسطاء الحديثة (Apache Kafka، وAmazon SQS، وأغلب خدمات النشر والاشتراك السحابية) في معاملات XA، وتلك التي تشارك تدفع ثمن ذلك تأخيرًا وهشاشة تشغيلية. تحتاج ذرية بين نظامين لن ينسقا أحدهما مع الآخر.

## السياق والقوى المؤثرة

- **قاعدة البيانات والوسيط نظامان منفصلان.** لا معاملة مشتركة، وقد يقع انهيار بين أي كتابتين.
- **فقدان الرسائل غير مقبول.** تعتمد الخدمات اللاحقة، و[الملحمة](../الملحمة/)، ونماذج القراءة على الإعلان عن كل تغيير حالة.
- **الرسائل الشبحية بالسوء نفسه.** رسالة تصف تغييرًا تُراجع عنه تُتلف الحالة اللاحقة.
- **ينبغي أن يبقى مسار الطلب سريعًا.** ينبغي ألا ينتظر المستخدمون رحلة ذهاب وإياب إلى الوسيط، وينبغي ألا يوقف تعطل الوسيط الخدمة عن قبول الطلبات.
- **الترتيب مهم كثيرًا.** يتوقع المستهلكون عادةً الأحداث عن كيان واحد بالترتيب الذي حدثت به.
- **التسليم مرة واحدة بالضبط غير متاح.** أي مخطط عملي يسلّم مرة واحدة على الأقل، فيجب أن يتعامل المستهلكون مع التكرارات.

## الحل

عامل قاعدة البيانات المصدر الوحيد للحقيقة لكلٍّ من الحالة ونية النشر. ففي المعاملة المحلية نفسها التي تغيّر بيانات العمل، أدرج صفًا في جدول `outbox` يصف الرسالة: معرّفًا، والموضوع الوجهة، ومفتاح قسم أو تجميعة، والحمولة، وطابع إنشاء. فإما أن يُثبَّت الصفان كلاهما أو لا يُثبَّت أيٌّ منهما.

ثم ينقل مرحّل رسائل الصفوف من صندوق الصادر إلى الوسيط. ينشر كل صف، وينتظر إقرار الوسيط، وعندئذ فقط يعلّم الصف منشورًا (أو يحذفه). فإن انهار المرحّل بعد النشر وقبل التعليم، يُنشر الصف مجددًا عند إعادة التشغيل. وذلك التكرار ثمن عدم فقدان رسالة أبدًا.

هناك طريقتان شائعتان لبناء المرحّل:

- **[الناشر بالاستطلاع](../الناشر-بالاستطلاع/):** يستعلم المرحّل دوريًا صندوق الصادر عن الصفوف غير المنشورة. بسيط، وقابل للنقل، ويعمل على أي قاعدة بيانات، مقابل حمل الاستطلاع وبعض التأخير.
- **[تتبع سجل المعاملات](../تتبع-سجل-المعاملات/):** يقرأ المرحّل سجل تثبيت قاعدة البيانات (سجل الكتابة المسبقة في PostgreSQL، وbinlog في MySQL) عبر [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/) ويحوّل صفوف صندوق الصادر المدرجة إلى رسائل. تأخير أقل، وبلا استعلامات استطلاع، وبنية تحتية أكثر.

المشاركون:

- **خدمة العمل**: تؤدي تغيير الحالة وتكتب صف صندوق الصادر في المعاملة نفسها.
- **جدول صندوق الصادر**: تخزين دائم ومرتب للرسائل التي تنتظر النشر.
- **مرحّل الرسائل**: يقرأ صندوق الصادر، وينشر إلى الوسيط، ويسجل التقدم.
- **وسيط الرسائل**: يسلّم الرسائل إلى المشتركين.
- **المستهلكون**: يعالجون الرسائل بتساوي قوى، لأن التسليم مرة واحدة على الأقل. و[صندوق الوارد المعاملاتي](../صندوق-الوارد-المعاملاتي/) هو النظير في جانب المستهلك.

## البنية

```mermaid
flowchart LR
    C[Client] -->|place order| S[Order service]
    subgraph DB[Order database, one local transaction]
        T[(orders)]
        O[(outbox)]
    end
    S -->|insert order| T
    S -->|insert OrderPlaced| O
    R[Message relay] -->|poll or tail log| O
    R -->|publish, await ack| B[[Message broker]]
    R -->|mark published| O
    B --> I[Inventory service]
    B --> E[Email service]
```

لا تتحدث خدمة الطلبات إلى الوسيط أبدًا. فهي تثبّت الطلب وصف صندوق الصادر معًا، فيترك الانهيار عند أي نقطة إما كليهما أو لا شيء منهما. ويعمل المرحّل بجدوله الخاص: يقرأ صفوف صندوق الصادر المثبتة، وينشرها، ويسجل أيها انتهى. ويتلقى المشتركون كل حدث مرة واحدة على الأقل، عادةً بترتيب كل تجميعة.

## مثال

يستخدم هذا المثال واجهة عميل SQL مختصرة تطابق شكل برامج تشغيل PostgreSQL الشائعة. تكتب خدمة الطلبات الطلب وحدثه في معاملة واحدة.

```typescript
interface QueryResult<R> { rows: R[]; rowCount: number | null }
interface SqlClient {
  query<R = unknown>(text: string, params?: unknown[]): Promise<QueryResult<R>>;
}
interface Database {
  transaction<T>(work: (tx: SqlClient) => Promise<T>): Promise<T>;
}

interface OutboxMessage {
  id: string;
  topic: string;
  aggregateId: string; // used as the partition key to keep per-order ordering
  type: string;
  payload: unknown;
}

async function appendToOutbox(tx: SqlClient, message: OutboxMessage): Promise<void> {
  await tx.query(
    `INSERT INTO outbox (id, topic, aggregate_id, type, payload, created_at)
     VALUES ($1, $2, $3, $4, $5, now())`,
    [message.id, message.topic, message.aggregateId, message.type, JSON.stringify(message.payload)],
  );
}

interface PlaceOrderCommand {
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}

export async function placeOrder(db: Database, command: PlaceOrderCommand): Promise<string> {
  const orderId = crypto.randomUUID();
  const totalCents = command.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);

  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO orders (id, customer_id, status, total_cents) VALUES ($1, $2, 'placed', $3)`,
      [orderId, command.customerId, totalCents],
    );
    for (const line of command.lines) {
      await tx.query(
        `INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)`,
        [orderId, line.sku, line.quantity, line.unitPriceCents],
      );
    }
    await appendToOutbox(tx, {
      id: crypto.randomUUID(),
      topic: "orders",
      aggregateId: orderId,
      type: "OrderPlaced",
      payload: { orderId, customerId: command.customerId, lines: command.lines, totalCents },
    });
  });

  return orderId; // no broker call on the request path
}
```

المرحّل ناشر بالاستطلاع. يتيح `FOR UPDATE SKIP LOCKED` لعدة نسخ من المرحّل تقاسم العمل دون نشر الصف نفسه مرتين بالتزامن، وتُنشر الدفعة بترتيب الإنشاء.

```typescript
interface MessagePublisher {
  // Resolves only after the broker has durably accepted the message.
  publish(topic: string, key: string, message: { id: string; type: string; body: string }): Promise<void>;
}

interface OutboxRow {
  id: string;
  topic: string;
  aggregate_id: string;
  type: string;
  payload: string;
}

export class OutboxRelay {
  private stopped = false;

  constructor(
    private readonly db: Database,
    private readonly publisher: MessagePublisher,
    private readonly batchSize = 100,
    private readonly idleDelayMs = 500,
  ) {}

  async runForever(): Promise<void> {
    while (!this.stopped) {
      const published = await this.publishBatch().catch((error: unknown) => {
        console.error("outbox relay batch failed", error);
        return 0;
      });
      if (published === 0) await new Promise((r) => setTimeout(r, this.idleDelayMs));
    }
  }

  stop(): void {
    this.stopped = true;
  }

  async publishBatch(): Promise<number> {
    return this.db.transaction(async (tx) => {
      const { rows } = await tx.query<OutboxRow>(
        `SELECT id, topic, aggregate_id, type, payload::text AS payload
           FROM outbox
          WHERE published_at IS NULL
          ORDER BY created_at, id
          LIMIT $1
          FOR UPDATE SKIP LOCKED`,
        [this.batchSize],
      );
      for (const row of rows) {
        // If this throws, the transaction rolls back and the rows stay unpublished.
        await this.publisher.publish(row.topic, row.aggregate_id, {
          id: row.id,
          type: row.type,
          body: row.payload,
        });
      }
      if (rows.length > 0) {
        await tx.query(`UPDATE outbox SET published_at = now() WHERE id = ANY($1)`, [rows.map((r) => r.id)]);
      }
      return rows.length;
    });
  }
}

declare const db: Database;
declare const kafkaPublisher: MessagePublisher;

const relay = new OutboxRelay(db, kafkaPublisher);
void relay.runForever();
await placeOrder(db, { customerId: "cus-311", lines: [{ sku: "KB-TKL-RED", quantity: 1, unitPriceCents: 12_900 }] });
```

لاحظ ما يحدث حين يقبل الوسيط أول ثلاث رسائل من دفعة ثم يخفق في الرابعة: تتراجع الدفعة كاملة، فتُنشر الثلاث الأولى مجددًا في المرور التالي. ولذلك يجب أن يزيل كل مستهلك التكرار على `id` الرسالة، الذي يمرره المرحّل دون تغيير.

## متى تستخدمه

- حين يجب أن تغيّر خدمة قاعدة بياناتها وتُخطر خدمات أخرى بذلك التغيير، وفقدان إخطار أو اختلاقه سيسبب ضررًا حقيقيًا.
- حين لا يستطيع وسيطك الانضمام إلى معاملة موزعة مع قاعدة بياناتك، وهي الحالة المعتادة.
- حين تشغّل [الملحمة](../الملحمة/) أو سير عمل مدفوعًا بالأحداث تثبّت فيه كل خطوة حالة محلية ثم تُصدر الأمر أو الحدث التالي.
- حين تريد أن تواصل الخدمة قبول الكتابات بينما الوسيط معطل، ناشرةً المتراكم حين يعود.
- حين تنشر [حدث النطاق](../حدث-النطاق/) تثيرها التجميعات وتريد تخزينها ذريًا مع التجميعة.

## متى لا تستخدمه

- حين تكون الرسالة بأفضل جهد، مثل تلميح تسخين ذاكرة مؤقتة أو نبضة مقاييس، والفقدان العرضي مقبول. انشر مباشرة.
- حين تستخدم الخدمة [مصادر الأحداث](../مصادر-الأحداث/)، حيث مخزن الأحداث هو أصلًا سجل الحالة ويستطيع المشتركون قراءته؛ فسيكرره صندوق الصادر.
- حين لا يملك مخزن البيانات معاملات تمتد عبر بيانات العمل وصندوق الصادر (بعض مخازن المفاتيح والقيم). ابحث عن تدفق تغييرات أصيل أو أعد هيكلة الكتابة بدلًا من ذلك.
- حين يحتاج المستهلكون الرسالة تزامنيًا، داخل الطلب نفسه. فالطابور في المنتصف، بصندوق صادر أو بدونه، لن يعطيك ذلك.
- حين يكون الوسيط وقاعدة البيانات النظام نفسه ويثبّتان معًا أصلًا، مثلًا جدول طابور في قاعدة البيانات نفسها يُستهلك مباشرة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تغييرات الحالة والرسائل ذرية بمعاملة محلية فقط | يصبح التسليم مرة واحدة على الأقل، فيجب أن يكون كل مستهلك متساوي القوى |
| لا يعتمد مسار الطلب على إتاحة الوسيط | يضيف تأخيرًا بين التثبيت والنشر (فاصل الاستطلاع أو تأخر السجل) |
| يعمل مع أي وسيط، بما فيها التي لا تدعم XA | يحتاج جدول صندوق الصادر فهرسة، وتنظيفًا، ومراقبة |
| يحفظ ترتيب كل تجميعة حين ينشر المرحّل بالترتيب | يحد مرحّل واحد مرتب الإنتاجية؛ وتوسيعه يخاطر بإعادة الترتيب |
| الرسائل قابلة للفحص وإعادة التشغيل من قاعدة البيانات | تضيف قراءة ذيل السجل بنية التقاط تغييرات البيانات التحتية للتشغيل |

التوتر المحوري بين الموثوقية والبساطة. النشر المباشر سطر شيفرة واحد وصحيح في أغلب الأوقات تقريبًا؛ ويضيف صندوق الصادر جدولًا، وعملية ترحيل، والتزامًا بمعالجة التكرار لكل مستهلك، لتغطية الانهيار النادر في الفجوة بين كتابتين. ولأي شيء مالي، أو متعلق بالمخزون، أو يغذي ملحمة، سيحدث ذلك الانهيار النادر على نطاق واسع، فتدفع الآلية الإضافية ثمنها. قرر لكل نوع رسالة، وكن صادقًا بشأن ما سيكلفه فقدان رسالة.

## ملاحظات التنفيذ

- **نظّف صندوق الصادر.** احذف الصفوف المنشورة أو أرشفها بجدول. فصندوق صادر متنامٍ أبدًا يبطئ استعلام المرحّل وينفخ النسخ الاحتياطية.
- **فهرس استعلام المرحّل.** فهرس جزئي على الصفوف غير المنشورة (`WHERE published_at IS NULL`) يُبقي الاستطلاع رخيصًا.
- **احفظ الترتيب لكل مفتاح، لا عامًا.** انشر بمعرّف التجميعة مفتاح قسم. وإن شظّيت المرحّل، فشظِّه بمعرّف التجميعة حتى تبقى أحداث طلب واحد على مرحّل واحد.
- **احذر الرسائل السامة.** الرسالة التي يرفضها الوسيط نهائيًا (كبيرة جدًا، أو موضوع غير صالح) تحجب الدفعة إلى الأبد. عُدّ المحاولات وانقل الإخفاقات المستمرة إلى جدول [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/) مع تنبيه.
- **لا تُبقِ المعاملة مفتوحة طويلًا.** النشر داخل معاملة قاعدة بيانات، كما يفعل المثال، يُبقي أقفال الصفوف طوال استدعاءات الوسيط. والدفعات الصغيرة تُبقي ذلك رخيصًا. والبديل حجز الصفوف بعمود إيجار، والنشر خارج المعاملة، وتعليمها بعد ذلك.
- **افصل الحدث عن الجدول.** خزّن حمولة رسالة متعمدة ذات إصدارات، لا تفريغًا للصف. فصندوق الصادر جزء من عقدك العام.
- **راقب التأخر.** نبّه على عمر أقدم صف غير منشور؛ فهو أفضل إشارة صحة منفردة للمرحّل.
- **ميّزه عن جيرانه.** [الناشر بالاستطلاع](../الناشر-بالاستطلاع/) و[تتبع سجل المعاملات](../تتبع-سجل-المعاملات/) طريقتان لتنفيذ المرحّل، لا بديلان عن صندوق الصادر. و[التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/) الخام على جداول العمل ينشر تغييرات الصفوف بلا صندوق صادر، ما يقرن المستهلكين بمخططك. ويحل [صندوق الوارد المعاملاتي](../صندوق-الوارد-المعاملاتي/) المشكلة المعكوسة في جانب الاستهلاك.

## استخدامات معروفة

- يوفر Debezium موجّه أحداث صندوق الصادر الذي يحوّل الإدراجات في جدول صندوق صادر، الملتقطة من سجل قاعدة البيانات، إلى رسائل Kafka.
- لدى NServiceBus ميزة Outbox مدمجة تخزّن الرسائل الصادرة مع معاملة قاعدة بيانات المعالج وتزيل أيضًا تكرار الرسائل الواردة.
- يوفر MassTransit دعم صندوق الصادر المعاملاتي لـEntity Framework Core وMongoDB.
- ينفذ Eventuate Tram، من Chris Richardson، صندوق الصادر بمرحّلات الاستطلاع وقراءة ذيل السجل كليهما.
- يوثق Azure Architecture Center من Microsoft تنفيذًا لصندوق الصادر على Azure Cosmos DB باستخدام الدفعات المعاملاتية وتغذية التغييرات.

## أنماط ذات صلة

- [صندوق الوارد المعاملاتي](../صندوق-الوارد-المعاملاتي/): النظير في جانب المستهلك الذي يزيل تكرار الرسائل المستلمة ويسجلها.
- [الناشر بالاستطلاع](../الناشر-بالاستطلاع/): طريقة لتنفيذ المرحّل، باستعلام صندوق الصادر.
- [تتبع سجل المعاملات](../تتبع-سجل-المعاملات/): الطريقة الأخرى، بقراءة سجل تثبيت قاعدة البيانات.
- [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/): التقنية الأساسية لقراءة ذيل السجل.
- [الملحمة](../الملحمة/): تعتمد على صناديق الصادر حتى يُثبَّت تغيير حالة كل خطوة ورسالتها التالية معًا.
- [حدث النطاق](../حدث-النطاق/): نوع الرسالة الأكثر كتابة في صندوق الصادر.
- [التسليم المضمون](../التسليم-المضمون/): المتانة في جانب الوسيط التي يمدها صندوق الصادر إلى المنتج.
- [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/): ما يحتاجه المستهلكون، لأن صندوق الصادر يسلّم مرة واحدة على الأقل.

## المراجع وقراءات إضافية

- Chris Richardson، *Microservices Patterns*، Manning، 2018، الفصل 3، «Interprocess communication in a microservice architecture». <https://www.manning.com/books/microservices-patterns>
- Chris Richardson، «Pattern: Transactional outbox»، microservices.io. <https://microservices.io/patterns/data/transactional-outbox.html>
- Chris Richardson، «Pattern: Polling publisher»، microservices.io. <https://microservices.io/patterns/data/polling-publisher.html>
- Chris Richardson، «Pattern: Transaction log tailing»، microservices.io. <https://microservices.io/patterns/data/transaction-log-tailing.html>
- Gunnar Morling، «Reliable Microservices Data Exchange With the Outbox Pattern»، مدونة Debezium، 2019. <https://debezium.io/blog/2019/02/19/reliable-microservices-data-exchange-with-the-outbox-pattern/>
- توثيق Debezium، «Outbox Event Router». <https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html>
- Microsoft، «Transactional Outbox pattern with Azure Cosmos DB»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/databases/guide/transactional-out-box-cosmos>
- Particular Software، توثيق NServiceBus، «Outbox». <https://docs.particular.net/nservicebus/outbox/>
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns*، Addison-Wesley، 2003، «Guaranteed Delivery» و«Transactional Client». <https://www.enterpriseintegrationpatterns.com/>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017، الفصل 11، «Stream Processing».
