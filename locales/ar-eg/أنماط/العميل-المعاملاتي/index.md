---
title: العميل المعاملاتي
slug: العميل-المعاملاتي
category: enterprise-integration
kind: pattern
summary: اجعل جلسة العميل مع نظام المراسلة معاملاتية، حتى تسري مجموعة من عمليات الإرسال والاستلام، وأحيانًا عمل قاعدة البيانات، كلها أو لا يسري أيٌّ منها.
aliases:
  - العميل المعاملاتي
  - الجلسة المعاملاتية
  - المراسلة المعاملاتية
  - Transactional Client
  - Transacted Session
  - Transactional Messaging
tags:
  - messaging
  - endpoints
  - transactions
  - consistency
related:
  - صندوق-الصادر-المعاملاتي
  - صندوق-الوارد-المعاملاتي
  - المستقبِل-متساوي-القوى
  - التسليم-المضمون
  - الإيداع-على-مرحلتين
  - المستهلكون-المتنافسون
  - المستهلك-الموجّه-بالأحداث
  - الملحمة
---
# العميل المعاملاتي

## ملخص

يجمّع العميل المعاملاتي عمليات المراسلة في معاملة. الرسائل التي يرسلها داخل المعاملة لا تكون مرئية للمستقبِلين حتى يُثبّت، والرسائل التي يتلقاها لا تُزال من القناة حتى يُثبّت. وإن أخفق أي شيء، يتراجع: تُتجاهل الرسائل المرسلة وتعود الرسائل المستلمة إلى القناة لإعادة التسليم. وبتوسيع الفكرة نفسها لتشمل قاعدة بيانات، تربط معالجة الرسائل بتغييرات الحالة حتى تنجح أو تخفق معًا.

## أسماء أخرى

الجلسة المعاملاتية (Transacted session، المصطلح الذي تستخدمه Java Message Service)، والمراسلة المعاملاتية. وتُسمى نسخة Kafka عادةً «المعاملات» أو «دلالات مرة واحدة بالضبط» لحلقات الاستهلاك والتحويل والإنتاج.

## الغرض

تمكين عميل مراسلة من التحكم في نطاق معاملة، حتى يتصرف استلام رسالة، وأداء العمل الذي تطلبه، وإرسال الرسائل الناتجة وحدةً ذرية واحدة.

## المشكلة

تستهلك خدمة مخزون رسائل `OrderPlaced`. ولكل واحدة تحجز مخزونًا وتنشر إما `StockReserved` أو `StockUnavailable`. ويفعل المستهلك الساذج أربعة أشياء بالتتابع: يتلقى الرسالة (ويعدّها الوسيط مسلَّمة)، ويحدّث جدول الحجوزات، وينشر النتيجة، ويُقرّ.

تأمّل الآن ما يحدث حين تنهار العملية عند كل خطوة:

- بعد الاستلام لكن قبل تحديث قاعدة البيانات: إن أُقرّت الرسالة تلقائيًا عند الاستلام، يضيع الطلب. لا حجز، ولا رد، ويقبع الطلب في «بانتظار المخزون» إلى الأبد.
- بعد تحديث قاعدة البيانات لكن قبل النشر: يُحجز المخزون، لكن لا يُخبَر أحد. وتنتهي مهلة خدمة الطلبات في النهاية فتلغي، ويبقى المخزون مقفلًا.
- بعد النشر لكن قبل الإقرار: يعيد الوسيط تسليم `OrderPlaced`، فتحجز الخدمة المخزون مرة ثانية، وتنشر `StockReserved` ثانية.

كل إخفاق نادر، لكن مع آلاف الطلبات في الساعة عبر نسخ كثيرة، «نادر» يعني «كل أسبوع». والسبب الجذري أن الاستلام، والتحديث، والإرسال، والإقرار أربع عمليات مستقلة مقابل نظامين مختلفين، بلا مفهوم مشترك لـ«الكل أو لا شيء».

## السياق والقوى المؤثرة

- **تثبّت عملاء المراسلة عادةً كل عملية وحدها.** الإرسال مرئي فورًا؛ والاستلام نهائي حين يُقرّ.
- **تمتد عمليات العمل عبر عدة خطوات.** استلام طلب، وتغيير الحالة، والرد تشكّل وحدة منطقية واحدة.
- **تحدث الانهيارات بين الخطوات.** تُقتل العمليات، وتُعاد جدولة الحاويات، وتنقسم الشبكات.
- **قاعدة البيانات والوسيط مديرا موارد منفصلان.** جعلهما يثبّتان معًا يتطلب إما بروتوكول معاملات موزعة أو تصميمًا يتجنب الحاجة إلى واحد.
- **المعاملات الموزعة مكلفة.** يضيف [التثبيت على مرحلتين](https://en.wikipedia.org/wiki/Two-phase_commit_protocol) تأخيرًا، ويحتاج دعم منسّق في كل مشارك، ويحجب حين يخفق المنسّق. ولا تدعمه كثير من الوسطاء الحديثة أصلًا.
- **إعادة التسليم آلية الاستعادة المعتادة.** إن تراجع العمل، تعود الرسالة، فيجب أن تتحمل المعالجة رؤية الرسالة نفسها مجددًا.

## الحل

اجعل جلسة العميل مع نظام المراسلة معاملاتية، وضع حد المعاملة حول وحدة العمل كاملة. والأشكال الأساسية، من الأبسط إلى الأكثر تطلبًا، هي:

1. **معاملة إرسال فقط**: يرسل منتج عدة رسائل ويثبّتها معًا، فيرى المستقبِلون الكل أو لا شيء. مفيدة لنشر دفعة أو مجموعة أحداث مترابطة.
2. **معاملة استلام ومعالجة وإرسال**: يتلقى مستهلك رسالة، ويرسل الرسائل الناتجة، ويثبّت. وعند التثبيت، يُستهلك الدخل وتصبح المخرجات مرئية ذريًا. وعند التراجع، تختفي المخرجات ويُعاد تسليم الدخل. وهذا الشكل الكلاسيكي المحلي في الوسيط، تدعمه جلسات JMS المعاملاتية، ومعاملات Azure Service Bus، ومعاملات Kafka.
3. **المراسلة مع قاعدة البيانات**: يثبّت الاستلام، وتحديث قاعدة البيانات، والإرسالات كلها معًا. ومع وسيط وقاعدة بيانات يدعم كلاهما بروتوكول X/Open XA، يستطيع مدير معاملات تنسيقهما بالتثبيت على مرحلتين. والأشيع اليوم أن تتجنب المعاملة الموزعة بوضع حالة الرسائل وحالة العمل كلتيهما في قاعدة البيانات: تذهب الرسائل الصادرة إلى جدول صادر في المعاملة المحلية نفسها ([صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/))، وتذهب معرّفات الرسائل الواردة المعالجة إلى جدول وارد ([صندوق الوارد المعاملاتي](../صندوق-الوارد-المعاملاتي/)).

المشاركون:

- **العميل المعاملاتي**: المنتج أو المستهلك الذي يبدأ، ويثبّت، ويتراجع.
- **الجلسة أو المنتج المعاملاتي**: كائن الواجهة البرمجية للمراسلة الذي يخزّن الإرسالات مؤقتًا ويؤجل الإقرارات حتى التثبيت.
- **نظام المراسلة**: يُبقي الإرسالات غير المثبتة غير مرئية للمستقبِلين ويُبقي الاستلامات غير المثبتة مقفلة أو غير مُقرّة.
- **موارد أخرى** (اختيارية): قاعدة بيانات، مُدرجة في المعاملة نفسها عبر مدير معاملات، أو مُبقاة متسقة عبر جدول صادر.

كن واضحًا فيما لا يعطيك هذا النمط. المعاملة تحدد نطاق عمليات عميل واحد؛ ولا تجعل عملية عمل متعددة الخدمات ذرية. ولذلك تحتاج [الملحمة](../الملحمة/). ولأن التراجع يقود إلى إعادة التسليم، لا يزال العميل المعاملاتي يحتاج [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/) كلما أفلتت آثار جانبية من المعاملة، مثل بريد مُرسل أو واجهة برمجية خارجية مستدعاة.

## البنية

```mermaid
sequenceDiagram
    participant B as Broker
    participant C as Transactional consumer
    participant DB as Database
    B->>C: deliver OrderPlaced (locked, not yet consumed)
    C->>DB: BEGIN
    C->>DB: check inbox for message ID
    C->>DB: reserve stock
    C->>DB: insert StockReserved into outbox
    C->>DB: insert message ID into inbox
    C->>DB: COMMIT
    C->>B: acknowledge OrderPlaced
    Note over C,B: crash before ack: broker redelivers, inbox check skips it
    participant R as Outbox relay
    R->>DB: read unpublished outbox rows
    R->>B: publish StockReserved
    R->>DB: mark rows published
```

يبيّن المخطط الشكل المتمحور حول قاعدة البيانات الذي تستخدمه أغلب الفرق اليوم. معاملة قاعدة البيانات المحلية هي الوحدة الذرية الحقيقية: يُثبّت الحجز، والرسالة الصادرة، وسجل معالجة الرسالة الواردة معًا. ويحدث إقرار الوسيط بعد التثبيت؛ وإن ضاع، تصطدم إعادة التسليم بفحص الوارد فتصبح بلا أثر. وينشر مُرحِّل منفصل صفوف الصادر، معطيًا تسليمًا مرة واحدة على الأقل للرسائل الصادرة. ويبدو الشكل المحلي في الوسيط أبسط: يفتح المستهلك معاملة وسيط، ويتلقى، ويرسل، ويثبّت، والوسيط يجعل المخرجات مرئية والدخل مستهلكًا في خطوة واحدة.

## مثال

يبيّن مثال TypeScript الأول الشكل المحلي في الوسيط، حلقة استهلاك وتحويل وإنتاج منمذجة على عملاء الوسطاء المعاملاتية مثل عميل Kafka. والواجهات صغيرة حتى تبقى حدود المعاملة مرئية.

```typescript
export interface IncomingMessage {
  id: string;
  topic: string;
  partition: number;
  offset: string;
  body: string;
}

export interface BrokerTransaction {
  send(topic: string, key: string, body: string): Promise<void>;
  markConsumed(message: IncomingMessage): Promise<void>; // commit input position with the transaction
  commit(): Promise<void>;
  abort(): Promise<void>;
}

export interface TransactionalProducer {
  beginTransaction(): Promise<BrokerTransaction>;
}

interface OrderPlaced { orderId: string; lines: { sku: string; quantity: number }[] }

// Pure decision logic: what to emit for a given order, given current stock.
function decide(order: OrderPlaced, available: Map<string, number>) {
  const short = order.lines.filter((l) => (available.get(l.sku) ?? 0) < l.quantity);
  return short.length === 0
    ? { topic: "inventory.stock-reserved", body: { orderId: order.orderId } }
    : { topic: "inventory.stock-unavailable", body: { orderId: order.orderId, skus: short.map((l) => l.sku) } };
}

export async function handleInTransaction(
  producer: TransactionalProducer,
  message: IncomingMessage,
  stockLevels: () => Promise<Map<string, number>>,
): Promise<void> {
  const order = JSON.parse(message.body) as OrderPlaced;
  const tx = await producer.beginTransaction();
  try {
    const outcome = decide(order, await stockLevels());
    await tx.send(outcome.topic, order.orderId, JSON.stringify(outcome.body));
    await tx.markConsumed(message); // input is consumed only if the outputs commit
    await tx.commit();
  } catch (error) {
    await tx.abort(); // outputs discarded; the input will be read again
    throw error;
  }
}
```

هذا ذري داخل الوسيط، لكن مستويات المخزون تعيش في قاعدة بيانات لا تستطيع معاملة الوسيط رؤيتها. وحين يغيّر العمل حالة قاعدة البيانات، يكون الشكل المتمحور حول قاعدة البيانات أدناه أأمن. يستخدم جدول وارد لإزالة التكرار وجدول صادر للرسائل الصادرة، كلها في معاملة محلية واحدة.

```typescript
export interface Sql {
  query<T = unknown>(text: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
}
export interface Database {
  transaction<T>(work: (sql: Sql) => Promise<T>): Promise<T>; // BEGIN ... COMMIT, ROLLBACK on throw
}

export interface Delivery {
  messageId: string;
  body: string;
  ack(): Promise<void>;
  nack(requeue: boolean): Promise<void>;
}

export async function reserveStock(db: Database, delivery: Delivery): Promise<void> {
  const order = JSON.parse(delivery.body) as OrderPlaced;
  try {
    await db.transaction(async (sql) => {
      const inbox = await sql.query(
        "INSERT INTO inbox (message_id, received_at) VALUES ($1, now()) ON CONFLICT DO NOTHING",
        [delivery.messageId],
      );
      if (inbox.rowCount === 0) return; // already processed; commit nothing new

      let reserved = true;
      for (const line of order.lines) {
        const updated = await sql.query(
          "UPDATE stock SET available = available - $2 WHERE sku = $1 AND available >= $2",
          [line.sku, line.quantity],
        );
        if (updated.rowCount === 0) { reserved = false; break; }
      }
      if (!reserved) throw new StockShortError(order.orderId);

      await sql.query(
        "INSERT INTO outbox (topic, message_key, body) VALUES ($1, $2, $3)",
        ["inventory.stock-reserved", order.orderId, JSON.stringify({ orderId: order.orderId })],
      );
    });
  } catch (error) {
    if (error instanceof StockShortError) {
      await recordUnavailable(db, delivery.messageId, order.orderId); // separate transaction, no partial reservation
    } else {
      await delivery.nack(true); // transient failure: roll back and let the broker redeliver
      return;
    }
  }
  await delivery.ack(); // after commit; a lost ack only causes a deduplicated redelivery
}

class StockShortError extends Error {
  constructor(readonly orderId: string) { super(`Insufficient stock for order ${orderId}`); }
}

async function recordUnavailable(db: Database, messageId: string, orderId: string): Promise<void> {
  await db.transaction(async (sql) => {
    const inbox = await sql.query(
      "INSERT INTO inbox (message_id, received_at) VALUES ($1, now()) ON CONFLICT DO NOTHING",
      [messageId],
    );
    if (inbox.rowCount === 0) return;
    await sql.query(
      "INSERT INTO outbox (topic, message_key, body) VALUES ($1, $2, $3)",
      ["inventory.stock-unavailable", orderId, JSON.stringify({ orderId })],
    );
  });
}
```

امشِ عبر حالات الانهيار من المشكلة مجددًا. الانهيار قبل التثبيت يتراجع عن الحجز، وصف الصادر، وصف الوارد، ويعيد الوسيط التسليم. والانهيار بعد التثبيت لكن قبل الإقرار يقود إلى إعادة تسليم يحوّلها إدراج الوارد إلى بلا أثر. ولا يمكن أن يضيع الحدث الصادر، لأنه صف في المعاملة نفسها مع الحجز. وحين يقصر المخزون، تتراجع المعاملة الأولى كليًا، فلا ينجو أبدًا حجز جزئي لبعض الأسطر، وتسجّل معاملة ثانية النتيجة السلبية.

## متى تستخدمه

- حين يجب أن يحوّل مستهلك كل رسالة واردة إلى رسائل صادرة، وفقدان تلك الخطوة أو تكرارها سيسبب أخطاء عمل ظاهرة.
- حين يجب أن ينشر منتج عدة رسائل لا معنى لها إلا معًا.
- حين تغيّر معالجة الرسائل حالة قاعدة البيانات، ويجب أن يتفق تغيير الحالة والرسائل الصادرة.
- حين تحتاج الاستعادة من الانهيارات بإعادة التسليم بلا تنظيف يدوي.
- حين يدعم وسيطك المعاملات أصلًا، أو تتحكم في قاعدة بيانات يمكن أن يعيش فيها جدولا الصادر والوارد.

## متى لا تستخدمه

- حين تكون الرسائل إشعارات مستقلة متساوية القوى يُقبل فيها تكرار أو فقدان عرضي. فالإقرارات العادية أرخص.
- حين تحتاج ذرية عبر عدة خدمات. فمعاملة في عميل واحد لا تستطيع الامتداد عبرها؛ استخدم [الملحمة](../الملحمة/) بخطوات تعويضية.
- حين تكون الإنتاجية والتأخير أهم من الذرية، و[المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/) مع تسليم مرة واحدة على الأقل يعطي مسبقًا نتائج صحيحة.
- حين ستحتاج تثبيت XA على مرحلتين بين وسيط وقاعدة بيانات لا يدعمانه جيدًا. فاستخدم جدولًا صادرًا بدلًا من فرض معاملة موزعة.
- حين يستدعي العمل أنظمة خارجية لا تستطيع المشاركة في المعاملة، مثل مزودي الدفع أو البريد. فالتراجع لا يستطيع إلغاء تلك الاستدعاءات؛ صمّمها لتكون متساوية القوى بدلًا من ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يلغي النتائج الجزئية ضمن نطاق المعاملة | إنتاجية أقل وتأخير أعلى من المراسلة غير المعاملاتية |
| تختزل الاستعادة من الانهيار إلى إعادة التسليم | تحتجز المعاملات الطويلة الأقفال وتؤخر إعادة التسليم إلى مستهلكين آخرين |
| حدود وحدة عمل واضحة قابلة للمراجعة | لا تغطي المعاملات المحلية في الوسيط كتابات قاعدة البيانات |
| يقترن طبيعيًا بالصادر والوارد لاتساق قاعدة البيانات | تثبيت XA على مرحلتين معقد، وبطيء، وكثيرًا غير متاح |
| مدعوم أصلًا في JMS، وKafka، وAzure Service Bus، وغيرها | يعطي إحساسًا زائفًا بالأمان حين تفلت آثار جانبية خارجية من المعاملة |

التوتر المحوري بين الذرية والنطاق. كلما وسّعت المعاملة (وسيط مع قاعدة بيانات مع المزيد)، قوي الضمان وارتفعت الكلفة، حتى تصل إلى التثبيت على مرحلتين بكل أعبائه التشغيلية. واستقرت الصناعة إلى حد كبير على طريق وسط: أبقِ الوحدة الذرية محلية في قاعدة بيانات واحدة أو وسيط واحد، وانقل الرسائل إلى تلك الوحدة بجدولي صادر ووارد، واقبل تسليمًا مرة واحدة على الأقل بين الوحدات، مع مستهلكين متساوي القوى يجعلون التكرارات غير ضارة.

## ملاحظات التنفيذ

- **أبقِ المعاملات قصيرة.** استلم، وعالج، وأرسل، وثبّت. ولا تُبقِ معاملة مفتوحة أثناء استدعاء خدمات خارجية بطيئة؛ فذلك يطيل زمن القفل وتأخير إعادة التسليم لكل مستهلك آخر.
- **أقرّ بعد التثبيت**، لا قبله أبدًا. فأنماط الإقرار التلقائي تهزم النمط.
- **توقّع إعادة التسليم.** حتى مع المعاملات، قد يسلّم انهيار بين التثبيت والإقرار، أو تحويل احتياطي للوسيط، رسالة مرتين. أزل التكرار بجدول وارد أو [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/).
- **احصر الرسائل السامة.** الرسالة التي تخفق دائمًا ستُتراجع عنها ويُعاد تسليمها إلى الأبد. هيّئ حدًا أقصى لعدد التسليمات و[قناة الرسائل الميتة](../قناة-الرسائل-الميتة/).
- **افهم دلالات وسيطك.** تجعل معاملات Kafka المخرجات وإزاحات المستهلك ذرية للقرّاء الذين يستخدمون عزل `read_committed`، لكنها لا تغطي قواعد البيانات الخارجية. ومعاملات AMQP 0-9-1 في RabbitMQ ثقيلة، ويوصي توثيقه بتأكيدات الناشر لأغلب النشر الموثوق.
- **انتبه للترتيب مع [المستهلكون المتنافسون](../المستهلكون-المتنافسون/).** قد يعيد التراجع وإعادة التسليم ترتيب الرسائل؛ فإن كان الترتيب مهمًا، قسّم بالمفتاح.
- **اختبر نقاط الانهيار.** احقن إخفاقات بعد كل خطوة في اختبار تكامل وأكّد أن الحالة النهائية صحيحة وأن لا رسالة ضاعت أو طُبقت مرتين.

## استخدامات معروفة

- تدعم Java Message Service (JMS) الجلسات المعاملاتية التي تُثبَّت فيها الإرسالات والاستلامات أو يُتراجع عنها معًا، ويدمجها `JmsTransactionManager` في Spring مع المعاملات التصريحية.
- يدعم Apache Kafka المعاملات منذ الإصدار 0.11، ما يتيح لمنتج الكتابة ذريًا إلى عدة أقسام وتثبيت إزاحات المستهلك، وهو ما تستخدمه Kafka Streams للمعالجة مرة واحدة بالضبط.
- يدعم Azure Service Bus معاملات تجمّع العمليات على كيان مراسلة واحد، بما في ذلك الاستلام والإرسال عبر كيان «send via».
- ينفذ RabbitMQ صنف معاملات AMQP 0-9-1 (`tx.select`، و`tx.commit`، و`tx.rollback`) للنشر والإقرارات.
- يوفر Apache Camel وSpring Integration مسارات وتدفقات معاملاتية تلف معالجة الرسائل في معاملة.

## أنماط ذات صلة

- [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/): يكتب الرسائل الصادرة في قاعدة البيانات في المعاملة المحلية نفسها مع تغييرات الحالة؛ الطريقة المعتادة لتوسيع العميل المعاملاتي إلى قاعدة بيانات بلا تثبيت على مرحلتين.
- [صندوق الوارد المعاملاتي](../صندوق-الوارد-المعاملاتي/): يسجّل معرّفات الرسائل الواردة في المعاملة نفسها، فيجعل إعادة التسليم آمنة.
- [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/): يجعل المعالجة المكررة غير ضارة؛ مطلوب كلما أفلتت الآثار من المعاملة.
- [التسليم المضمون](../التسليم-المضمون/): يحفظ الرسائل حتى تنجو من إعادات تشغيل الوسيط؛ وتقرر المعاملات متى تُعد مرسلة أو مستهلكة.
- [الإيداع على مرحلتين](../الإيداع-على-مرحلتين/): البروتوكول الذي يتيح لوسيط وقاعدة بيانات التثبيت ذريًا، بكلفة كبيرة.
- [المستهلكون المتنافسون](../المستهلكون-المتنافسون/): عملاء معاملاتيون كثيرون يقرؤون طابورًا واحدًا؛ وتعيد التراجعات الرسائل ليأخذها مستهلك آخر.
- [المستهلك الموجّه بالأحداث](../المستهلك-الموجّه-بالأحداث/): أسلوب المستهلك الذي يستخدمه أغلب العملاء المعاملاتيين، بالمعاملة ملفوفة حول كل استدعاء معالج.
- [الملحمة](../الملحمة/): ينسّق معاملة عمل عبر الخدمات، حيث لا تستطيع معاملة عميل واحد الوصول.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. يقدّم الفصل 10، «Messaging Endpoints»، العميل المعاملاتي.
- Gregor Hohpe وBobby Woolf، «Transactional Client»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/TransactionalClient.html>
- Chris Richardson، «Pattern: Transactional outbox»، microservices.io. <https://microservices.io/patterns/data/transactional-outbox.html>
- Chris Richardson، *Microservices Patterns*، Manning، 2018. يغطي الفصل 3 المراسلة المعاملاتية.
- Apurva Mehta وJason Gustafson، «Transactions in Apache Kafka»، مدونة Confluent، 2017. <https://www.confluent.io/blog/transactions-apache-kafka/>
- Microsoft، «Transactions in Azure Service Bus»، توثيق Azure Service Bus. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-transactions>
- توثيق RabbitMQ، «Consumer Acknowledgements and Publisher Confirms». <https://www.rabbitmq.com/docs/confirms>
- توثيق مرجع Spring Integration، «Transaction Support». <https://docs.spring.io/spring-integration/reference/transactions.html>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017. يناقش الفصل 9 المعاملات الموزعة، وXA، ومعالجة الرسائل مرة واحدة بالضبط.
- ويكيبيديا، «Two-phase commit protocol». <https://en.wikipedia.org/wiki/Two-phase_commit_protocol>
