---
title: التسليم المضمون
slug: التسليم-المضمون
category: enterprise-integration
kind: pattern
summary: احفظ كل رسالة عند كل قفزة حتى تخزّنها القفزة التالية بأمان، حتى لا يستطيع انهيار أو إعادة تشغيل في أي مكان على الطريق فقدانها.
aliases:
  - التسليم المضمون
  - المراسلة الموثوقة
  - المراسلة المستمرة
  - المراسلة الدائمة
  - التخزين وإعادة التوجيه
  - Guaranteed Delivery
  - Reliable messaging
  - Persistent messaging
  - Durable messaging
  - Store and forward
tags:
  - messaging
  - reliability
  - durability
  - integration
related:
  - صندوق-الصادر-المعاملاتي
  - العميل-المعاملاتي
  - المستقبِل-متساوي-القوى
  - المشترك-الدائم
  - قناة-الرسائل-الميتة
  - مخزن-الرسائل
  - المراسلة
  - إعادة-المحاولة
---
# التسليم المضمون

## ملخص

يجعل التسليم المضمون نظام المراسلة يكتب كل رسالة إلى تخزين دائم قبل أن يقرّ باستلامها، ويحتفظ بها هناك حتى تؤكد القفزة التالية أنها خزّنت الرسالة أو عالجتها بدورها. فإن انهار المرسل، أو الوسيط، أو المستقبِل، تبقى الرسالة على قرص في مكان ما ويستأنف التسليم بعد إعادة التشغيل. والثمن التأخير، والقرص، وشبه اليقين بأن بعض الرسائل ستُسلَّم أكثر من مرة.

## أسماء أخرى

المراسلة الموثوقة، والمراسلة المستمرة، والمراسلة الدائمة. والتقنية الأساسية [التخزين وإعادة التوجيه](https://en.wikipedia.org/wiki/Store_and_forward). ويسمّيها JMS نمط التسليم `PERSISTENT`.

## الغرض

ضمان أنه حالما يسلّم مرسل رسالة إلى نظام المراسلة، تنجو الرسالة من انهيارات العمليات، وإعادات تشغيل الوسيط، وانقسامات الشبكة، وتُسلَّم في النهاية إلى مستقبِلها.

## المشكلة

تنشر خدمة الطلبات في متجر إلكتروني `OrderPlaced` إلى طابور. تستهلكها خدمة التنفيذ وتحجز المخزون؛ وتستهلك خدمة الفوترة نسخة وتلتقط الدفعة. وافتراضيًا يحتفظ وسطاء كثيرون بالرسائل المدرجة في الذاكرة، لأن الذاكرة سريعة.

في يوم جمعة مزدحم يُعاد تشغيل مضيف الوسيط لترقيعة نواة طارئة. كانت ألف ومئتا رسالة `OrderPlaced` قابعة في الذاكرة. لقد ذهبت. تلقى العملاء رسائل تأكيد الطلبات، لكن طلباتهم لن تُشحن أبدًا ولن تُخصم بطاقاتهم أبدًا. ولا يلاحظ أحد حتى يتصل العملاء.

قد يحدث الفقدان نفسه عند قفزات أخرى. قد تنهار خدمة الطلبات بعد تثبيت الطلب لكن قبل أن يقبل الوسيط الرسالة. وقد تأخذ خدمة التنفيذ رسالة من الطابور، وتقرّ بها فورًا، ثم تنهار قبل حجز المخزون. كل قفزة مكان تعيش فيه الرسالة في ذاكرة متطايرة واحدة بالضبط، وكلٌّ منها فرصة لفقدانها.

## السياق والقوى المؤثرة

- **المراسلة لا تزامنية.** يمضي المرسل قبل أن يتصرف المستقبِل، فلا يستطيع المرسل ملاحظة فقدان وإعادة الإرسال لاحقًا ما لم يتتبعه شيء.
- **العمليات والآلات تخفق.** الانهيارات، وإعادات التشغيل، والنشر، وانقطاع الكهرباء روتينية على نطاق واسع، لا استثنائية.
- **الديمومة تكلّف وقتًا.** الكتابة إلى القرص وانتظار fsync، أو انتظار تأكيد النسخ المتماثلة، يضيف أجزاء من الثانية لكل رسالة.
- **الديمومة تكلّف مساحة.** إن تعطل مستقبِل لساعات، تتراكم رسائله على القرص ويجب أن تخطط سعة للمتراكم.
- **التسليم مرة واحدة بالضبط غير قابل للتحقيق عبر شبكة عمومًا.** كما تُظهر [مشكلة الجنرالين](https://en.wikipedia.org/wiki/Two_Generals%27_Problem)، لا يستطيع مرسل لا يسمع ردًا معرفة هل وصلت الرسالة. فتجنب الفقدان يعني قبول التكرارات.
- **بعض الرسائل رخيصة الفقدان.** تحديث شريط أسهم تحل محله التالي بعد ثانية لا يستحق الكلفة.

## الحل

اجعل كل قفزة تخزّن الرسالة بديمومة قبل أن تقرّ بها، ولا تحذفها إلا بعد أن تقرّ القفزة التالية بدورها. فلا تنكسر سلسلة الحيازة أبدًا: في كل لحظة، يحمل مخزن دائم واحد على الأقل الرسالة.

المشاركون:

- **المرسل**: التطبيق الذي ينشئ الرسالة. ويجب ألا يعتبر الرسالة مرسلة حتى يؤكد نظام المراسلة أنها مخزنة.
- **المخزن على جانب المرسل**: على آلة المرسل أو، وهو الأشيع اليوم، جدول في قاعدة بيانات المرسل نفسها ([صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/))، حتى يُسجَّل تغيير العمل والرسالة ذريًا.
- **الوسيط ذو القنوات المستمرة**: يكتب كل رسالة إلى سجل أو طابور دائم، كثيرًا متماثل النسخ، قبل التأكيد للمرسل. وتوفر الطوابير الدائمة، والرسائل المستمرة، وتأكيدات الناشر (أو إقرارات المنتج) هذا معًا.
- **المستقبِل**: لا يقرّ برسالة إلا بعد إنهاء معالجتها، أو بعد تسجيلها في مخزنه الدائم. وحتى ذلك الحين، يحتفظ بها الوسيط ويعيد تسليمها بعد انهيار.
- **معالجة التكرار**: لأن الإقرار الضائع يؤدي إلى إعادة تسليم، يجب أن يكون المستقبِل [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/).

ما يضمنه النمط «مرة واحدة على الأقل»، لا «مرة واحدة بالضبط». والتسليمات التي تبدو مرة واحدة بالضبط في بعض المنتجات تسليم مرة واحدة على الأقل مقترن بإزالة التكرار على معرّف رسالة، وهي الفكرة نفسها منقولة إلى البنية التحتية.

يتعلق التسليم المضمون بنجاة الرسائل من الإخفاقات. و[المشترك الدائم](../المشترك-الدائم/) شأن مختلف: يضمن ألا يفوّت مشترك نشر واشتراك الرسائل المنشورة أثناء انقطاعه. وتحتاج عادةً كليهما على المواضيع: رسائل مستمرة على اشتراكات دائمة.

## البنية

```mermaid
sequenceDiagram
    participant S as Order service
    participant DB as Orders DB (outbox)
    participant R as Relay
    participant B as Broker (durable queue)
    participant F as Fulfillment
    S->>DB: commit order + outbox row (one transaction)
    R->>DB: read unsent rows
    R->>B: publish persistent message
    B->>B: write to disk and replicas
    B-->>R: publisher confirm
    R->>DB: mark row sent
    B->>F: deliver
    F->>F: reserve stock (idempotent)
    F-->>B: ack
    B->>B: delete message
```

يُثبَّت الطلب ورسالته الصادرة معًا. وينشر مرحِّل الصفوف غير المرسلة رسائلَ مستمرة ولا يعلّمها مرسلة إلا بعد أن يؤكد الوسيط أن الرسالة مخزنة بأمان. ويسلّم الوسيط الرسالة إلى التنفيذ ولا يحذفها إلا بعد أن يقرّ التنفيذ. وانهيار في أي خطوة يترك الرسالة في مخزن دائم، تُعاد إرسالها منه. وانهيار بين «أكد الوسيط» و«عُلّم الصف مرسلًا» يجعل المرحِّل ينشر الرسالة مجددًا، ولهذا يجب أن يتحمل التنفيذ التكرارات.

## مثال

يفرغ هذا المرحِّل جدول صندوق صادر وينشر بتأكيد الوسيط. ويعالج حالات الإخفاق الثلاث على جانب المرسل: يرفض الوسيط الرسالة، أو لا يأتي التأكيد أبدًا، أو ينهار المرحِّل في منتصف دفعة.

```typescript
interface OutboxRow {
  id: string;            // also used as the message id for deduplication
  destination: string;
  payload: string;
  createdAt: Date;
  attempts: number;
}

interface OutboxStore {
  claimUnsent(limit: number, leaseMs: number): Promise<OutboxRow[]>;
  markSent(id: string): Promise<void>;
  recordFailure(id: string, error: string): Promise<void>;
}

interface ConfirmingPublisher {
  // Resolves only after the broker has durably stored the message (publisher confirm / acks=all).
  publishPersistent(
    destination: string,
    body: string,
    options: { messageId: string; timeoutMs: number },
  ): Promise<void>;
}

export class OutboxRelay {
  constructor(
    private readonly outbox: OutboxStore,
    private readonly publisher: ConfirmingPublisher,
    private readonly options = { batchSize: 100, leaseMs: 30_000, confirmTimeoutMs: 5_000, idleMs: 250 },
  ) {}

  async run(signal: AbortSignal): Promise<void> {
    while (!signal.aborted) {
      const rows = await this.outbox.claimUnsent(this.options.batchSize, this.options.leaseMs);
      if (rows.length === 0) {
        await new Promise((resolve) => setTimeout(resolve, this.options.idleMs));
        continue;
      }
      const results = await Promise.allSettled(rows.map((row) => this.publishOne(row)));
      results.forEach((result, i) => {
        if (result.status === "rejected") console.warn(`outbox ${rows[i].id} not sent: ${String(result.reason)}`);
      });
    }
  }

  private async publishOne(row: OutboxRow): Promise<void> {
    try {
      await this.publisher.publishPersistent(row.destination, row.payload, {
        messageId: row.id,
        timeoutMs: this.options.confirmTimeoutMs,
      });
    } catch (error) {
      // Unconfirmed: it may or may not be stored. Leave the row unsent and try again later.
      await this.outbox.recordFailure(row.id, String(error));
      throw error;
    }
    // Crash here, and the next claim republishes: receivers dedupe on messageId.
    await this.outbox.markSent(row.id);
  }
}
```

يكتب التطبيق الطلب وصف صندوق الصادر في معاملة قاعدة بيانات واحدة، فتوجد رسالة إن وفقط إن وُجد الطلب.

```typescript
interface Tx {
  query(sql: string, params: unknown[]): Promise<{ rowCount: number }>;
}
interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

interface PlaceOrder {
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}

export async function placeOrder(db: Database, command: PlaceOrder): Promise<string> {
  const orderId = crypto.randomUUID();
  const totalCents = command.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  await db.transaction(async (tx) => {
    await tx.query(
      "insert into orders (id, customer_id, total_cents, status) values ($1, $2, $3, 'placed')",
      [orderId, command.customerId, totalCents],
    );
    await tx.query(
      "insert into outbox (id, destination, payload, created_at, attempts) values ($1, $2, $3, now(), 0)",
      [crypto.randomUUID(), "orders.placed", JSON.stringify({ orderId, ...command, totalCents })],
    );
  });
  return orderId;
}
```

على جانب الاستقبال، لا يقرّ التنفيذ إلا بعد تثبيت عمله، ويسجّل معرّفات الرسائل المعالجة في المعاملة نفسها لحجز المخزون فتصبح إعادة التسليم بلا أثر.

```typescript
interface Delivered { messageId: string; body: string }
interface Ackable {
  ack(message: Delivered): Promise<void>;
  nack(message: Delivered): Promise<void>;
}

export async function onOrderPlaced(db: Database, channel: Ackable, message: Delivered): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      const inserted = await tx.query(
        "insert into processed_messages (message_id) values ($1) on conflict do nothing",
        [message.messageId],
      );
      if (inserted.rowCount === 0) return; // duplicate delivery: already handled
      const order = JSON.parse(message.body) as { orderId: string; lines: { sku: string; quantity: number }[] };
      for (const line of order.lines) {
        await tx.query(
          "insert into reservations (order_id, sku, quantity) values ($1, $2, $3) on conflict (order_id, sku) do nothing",
          [order.orderId, line.sku, line.quantity],
        );
      }
    });
    await channel.ack(message); // only now may the broker forget the message
  } catch (error) {
    await channel.nack(message);
    throw error;
  }
}
```

على جانب البنية التحتية، يجب إعلان الطابور دائمًا، ونشر الرسائل مستمرة، وينبغي أن يكرر الوسيط نسخها. وفي RabbitMQ يعني ذلك طوابير نصاب دائمة، ونمط تسليم مستمرًا، وتأكيدات الناشر. وفي Apache Kafka يعني عامل تكرار ثلاثة على الأقل، و`acks=all` على المنتجين، و`min.insync.replicas` معقولًا.

## متى تستخدمه

- حين يعني فقدان رسالة فقدان مال، أو طلب، أو سجل قانوني، أو ثقة عميل.
- حين يعمل المرسلون والمستقبِلون على بنية تحتية تعيد التشغيل روتينيًا: الحاويات، والمضيفات ذاتية التوسع، والنشر المتدحرج.
- حين قد يكون المستقبِلون غير متصلين لفترات ممتدة ويجب أن يلحقوا حين يعودون.
- حين تنسّق عملية عمل عبر الخدمات بالرسائل، كما في [الملحمة](../الملحمة/)، حيث تترك خطوة ضائعة العملية عالقة في منتصفها.
- حين تحتاج سجل تدقيق يُظهر أن كل حدث عمل وصل إلى مستهلكيه.

## متى لا تستخدمه

- للقياسات، أو المقاييس، أو تحديثات الحضور حيث تحل الرسالة التالية محل الأخيرة والفقدان العرضي غير ضار.
- حين يهم التأخير من طرف إلى طرف أكثر من الاكتمال، مثل حالة الألعاب في الوقت الحقيقي أو إشارات الفيديو الحي.
- حين لا يمكن جعل المستقبِلين متساوي القوى وتكون التكرارات أسوأ من الفقدان. أصلح تساوي القوى أولًا؛ فالنمط يضمن التكرارات عاجلًا أو آجلًا.
- حين يكون طلب متزامن بخطأ فوري للمستخدم أبسط ومقبولًا. فإرسال نموذج مخفق يستطيع المستخدم إعادة محاولته قد يتفوق على خط تسليم معقد.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تنجو الرسائل من الانهيارات، وإعادات التشغيل، وتجاوزات الإخفاق | تكلّف كل رسالة كتابات قرص، وتكرار نسخ، وتأخيرًا أعلى |
| يستطيع المستقبِلون أن يكونوا غير متصلين دون فقدان بيانات | تستهلك المتراكمات التخزين ويجب تحجيمها لأطول تعطل |
| يجعل تدفقات العمل اللاتزامنية جديرة بالثقة | يصبح التسليم مرة واحدة على الأقل، فيحتاج كل مستقبِل معالجة التكرار |
| يفك اقتران توفر المرسل عن توفر المستقبِل | أجزاء متحركة أكثر: مرحِّلات صندوق الصادر، والتأكيدات، والمخازن الدائمة للتشغيل |
| يقترن بالرسائل الميتة لحساب كل رسالة | تُحتفظ الرسائل السامة أيضًا، وتحتاج سياسة رسائل ميتة |

التوتر المحوري بين الاكتمال والكلفة. كل ضمان تضيفه (fsync لكل رسالة، وتكرار نسخ متزامن، وجداول صندوق صادر، وتأكيدات) يشتري مقاومة لنمط إخفاق آخر ويحاسبك بالتأخير والتشغيل. قرّر لكل قناة. أحداث العمل التي تمثل مالًا أو التزامات تستحق السلسلة الكاملة. والثرثرة التشغيلية لا تستحقها. وحالما تختار التسليم المضمون، اقبل عاقبته بصدق: صمّم كل مستقبِل للتكرارات بدلًا من مطاردة التسليم مرة واحدة بالضبط عبر تنسيق متزايد.

## ملاحظات التنفيذ

- **افحص كل قفزة.** لا يساعد الطابور الدائم إن نُشرت الرسائل غير مستمرة، أو استخدم المستهلكون الإقرار التلقائي. فالموثوقية بقوة أضعف قفزة فقط.
- **استخدم التأكيدات.** بلا تأكيدات الناشر أو إقرارات المنتج، قد يفقد انهيار وسيط مباشرة بعد قبول رسالة إياها.
- **تجنب المعاملات الموزعة حيث تستطيع.** [الالتزام على مرحلتين](https://en.wikipedia.org/wiki/Two-phase_commit_protocol) بين قاعدة بياناتك والوسيط يعمل على الورق لكنه بطيء، وضعيف الدعم في الوسطاء الحديثين، وهش. ويحقق صندوق الصادر الذرية بمعاملة محلية. وانظر [العميل المعاملاتي](../العميل-المعاملاتي/) للبديل المعاملاتي الكلاسيكي.
- **أزل التكرار على معرّف مستقر.** ولّد معرّف الرسالة مرة واحدة، حين تُنشأ الرسالة، واحتفظ به عبر إعادات المحاولة والمرحِّلات.
- **خطط سعة المتراكم.** حجّم القرص والاحتفاظ لأطول تعطل مستقبِل تنوي النجاة منه، ونبّه قبل أن يمتلئ بكثير.
- **حدّ إعادات المحاولة.** اقرن التسليم المضمون بـ[قناة الرسائل الميتة](../قناة-الرسائل-الميتة/) حتى لا تُعاد تسليم رسالة لا يمكن معالجتها أبدًا إلى الأبد.
- **اختبر بالفوضى.** اقتل الوسيط، والمرحِّل، والمستهلك في نقاط عشوائية أثناء اختبار حمل، ثم سوِّ: يجب أن يكون لكل طلب حجز واحد بالضبط.

## استخدامات معروفة

- يعرّف JMS (الآن Jakarta Messaging) نمطي التسليم `PERSISTENT` و`NON_PERSISTENT`، والمستمر هو الافتراضي.
- يوفر RabbitMQ الطوابير الدائمة، والرسائل المستمرة، وطوابير النصاب المتماثلة بـRaft، وتأكيدات الناشر؛ ويصف دليل الموثوقية لديه كيف تُجمع.
- يخزّن Apache Kafka كل سجل في سجل دائم متماثل؛ ويضبط المنتجون `acks=all` للانتظار حتى تحمله كل النسخ المتزامنة.
- يخزّن Azure Service Bus الرسائل بديمومة ويقدّم استقبال الاختلاس والقفل، حيث لا تُزال رسالة إلا حين يكملها المستقبِل، إضافة إلى كشف التكرار بمعرّف الرسالة.
- يخزّن Amazon SQS الرسائل بتكرار عبر عدة خوادم ويعيد تسليم رسالة تنتهي مهلة رؤيتها دون حذف.

## أنماط ذات صلة

- [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/): الطريقة المعتادة لجعل قفزة المرسل دائمة وذرية مع بيانات عمله.
- [العميل المعاملاتي](../العميل-المعاملاتي/): البديل الكلاسيكي، حيث ينضم الإرسال والاستقبال إلى معاملة.
- [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/): شريك إلزامي، لأن التسليم المضمون يعني التسليم مرة واحدة على الأقل.
- [المشترك الدائم](../المشترك-الدائم/): يُبقي اشتراكًا حيًا بينما المشترك غير متصل؛ ويكمّل استمرار الرسائل.
- [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/): حيث تذهب الرسائل المضمونة حين لا يمكن تسليمها إطلاقًا.
- [مخزن الرسائل](../مخزن-الرسائل/): يحتفظ بنسخة دائمة للتدقيق وإعادة التشغيل بعد احتفاظ الطابور نفسه.
- [المراسلة](../المراسلة/): أسلوب التكامل الذي يجعله هذا النمط جديرًا بالاعتماد.
- [إعادة المحاولة](../إعادة-المحاولة/): الآلية على جانب المرسل التي تعيد إرسال الرسائل غير المؤكدة.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Guaranteed Delivery»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/GuaranteedMessaging.html>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017، الفصل 11، «Stream Processing». <https://www.oreilly.com/library/view/designing-data-intensive-applications/9781491903063/>
- Chris Richardson، «Pattern: Transactional outbox»، microservices.io. <https://microservices.io/patterns/data/transactional-outbox.html>
- توثيق RabbitMQ، «Reliability Guide». <https://www.rabbitmq.com/docs/reliability>
- توثيق RabbitMQ، «Consumer Acknowledgements and Publisher Confirms». <https://www.rabbitmq.com/docs/confirms>
- توثيق Apache Kafka، «Message Delivery Semantics». <https://kafka.apache.org/documentation/#semantics>
- Microsoft، «Duplicate detection»، توثيق Azure Service Bus. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/duplicate-detection>
- Oracle، `javax.jms.DeliveryMode`، توثيق Java EE 7 API. <https://docs.oracle.com/javaee/7/api/javax/jms/DeliveryMode.html>
- ويكيبيديا، «Reliable messaging». <https://en.wikipedia.org/wiki/Reliable_messaging>
