---
title: دفعة الطلبات
slug: دفعة-الطلبات
category: distributed-systems
kind: pattern
summary: اجمع طلبات صغيرة كثيرة في رسالة شبكة واحدة حتى يُدفع العبء لكل رسالة مرة واحدة لكل دفعة بدلًا من مرة لكل طلب.
aliases:
  - دفعة الطلبات
  - التجميع
  - تجميع الطلبات
  - Request Batch
  - Batching
  - Request batching
tags:
  - distributed-systems
  - networking
  - throughput
  - performance
related:
  - خط-أنابيب-الطلبات
  - قناة-المقبس-الواحد
  - طابور-التحديث-الأحادي
  - سجل-الكتابة-المسبقة
  - دمج-الطلبات
  - الضغط-العكسي
  - السجل-المنسوخ
---
# دفعة الطلبات

## ملخص

تجمع دفعة الطلبات عدة طلبات على العميل وترسلها إلى الخادم رسالةً واحدة. يعالج الخادم الدفعة كاملة ويُرجع استجابة واحدة بنتيجة فردية لكل طلب. ولأن أعباء الشبكة، والتسلسل، والقرص تُدفع لكل رسالة لا لكل طلب، يعالج العتاد نفسه طلبات أكثر بكثير في الثانية، على حساب تأخير صغير محدود أثناء امتلاء الدفعة.

## أسماء أخرى

التجميع (Batching)، وتجميع الطلبات (request batching). ويسمي Kafka وقت الانتظار «linger»؛ وتسمي قواعد البيانات صيغة جانب التخزين التثبيت الجماعي (group commit).

## الغرض

رفع الإنتاجية وخفض الكلفة لكل طلب بإرسال طلبات كثيرة معًا، مع حد التأخير الإضافي الذي قد يعانيه كل طلب أثناء انتظاره امتلاء الدفعة.

## المشكلة

تتلقى خدمة مخزون حجوزات المخزون من الدفع. كل حجز ضئيل: رمز SKU، وكمية، ومعرّف طلب، نحو 80 بايتًا من الحمولة. وخدمة المخزون عنقود منسوخ، وتمر كل كتابة عبر قائده، الذي يُلحقها بـ[سجل الكتابة المسبقة](../سجل-الكتابة-المسبقة/)، ويجبر السجل على القرص، وينسخها.

أثناء تخفيضات خاطفة، يرسل الدفع 20,000 حجز في الثانية. يصبح كلٌّ منها رسالته الخاصة بترويساتها، واستدعاء نظامها على الطرفين، وتمريرة تسلسلها، وعلى القائد تفريغ قرصها. ويكلف التفريغ نحو ملّي ثانية حتى على تخزين سريع، فالقائد الذي يفرّغ لكل طلب يبلغ سقفه قرب 1,000 كتابة في الثانية مهما صغرت كل كتابة. والشبكة أيضًا غير فعالة: قد يكون عبء TCP والتأطير أكبر من الـ80 بايتًا من الحمولة. فيتشبع العنقود عند جزء مما تستطيع أقراصه وروابطه نقله، وإضافة نسخ دفع أكثر لا تفعل إلا إطالة الطابور.

لا تعتمد أيٌّ من الكلف المنفردة كثيرًا على مقدار البيانات في الرسالة. فتفريغ 64 كيلوبايت يكلف نحو ما يكلفه تفريغ 80 بايتًا. والهدر في دفع تلك الكلف الثابتة آلاف المرات.

## السياق والقوى المؤثرة

- **تسيطر الكلف الثابتة لكل رسالة.** الترويسات، واستدعاءات النظام، وتبديلات السياق، والإقرارات، وتفريغات القرص تكلف نحو الشيء نفسه سواء حملت الرسالة طلبًا واحدًا أو مئة.
- **ميزانيات التأخير حقيقية.** انتظار ملء دفعة يضيف تأخيرًا إلى كل طلب فيها. ولن يقبل المستدعون انتظارات بلا حد.
- **الحمل غير متساوٍ.** تحت الحمل الثقيل، تمتلئ الدفعات فورًا. وتحت الحمل الخفيف، قد لا تمتلئ دفعة أبدًا، فيجب أن يطلق الزمن الإرسال أيضًا.
- **الإخفاق الجزئي.** قد يخفق طلب واحد في دفعة في التحقق بينما ينجح الآخرون. ويحتاج المستدعون نتائج فردية.
- **حدود حجم الرسالة.** تحد الخوادم، والوسطاء، والوكلاء حجم الرسالة. والدفعة التي تنمو بلا حد تُرفض.
- **العدالة والذاكرة.** يجب أن يحد عميل يمسك بالطلبات في مخزن مؤقت ذلك المخزن، وإلا يتحول خادم بطيء إلى ضغط على ذاكرة العميل.

## الحل

ضع مُجمِّعًا بين المستدعين والاتصال. يقدّم المستدعون طلبات فردية ويحصلون على وعد بنتيجتهم الفردية. ويراكم المُجمِّع الطلبات المعلقة ويفرّغها رسالةً واحدة حين يتحقق أيٌّ من الشرطين:

1. تبلغ الدفعة حد حجم (عددًا، أو حجمًا بالبايت، أو كليهما).
2. ينتظر أقدم طلب في الدفعة **زمن التلكؤ**، تأخيرًا صغيرًا مهيأً مثل 5 ملّي ثوانٍ.

يفك الخادم الدفعة، ويعالج كل طلب (مثاليًا بتطبيقها بإلحاق سجل واحد وتفريغ واحد)، ويرد بقائمة نتائج بالترتيب نفسه أو مفهرسة بمعرّف الطلب. ثم يُكمل المُجمِّع وعد كل مستدعٍ بنتيجته أو خطئه.

المشاركون:

- **المستدعي**: يقدّم طلبًا واحدًا وينتظر نتيجة واحدة. ولا يعرف أن التجميع يحدث.
- **المُجمِّع**: يخزّن الطلبات مؤقتًا، ويقرر متى يفرّغ، ويربط النتائج عائدةً بالمستدعين.
- **رسالة الدفعة**: صيغة النقل الحاملة لطلبات كثيرة، وفي طريق العودة، لنتائج كثيرة.
- **الخادم**: يعالج الدفعة وحدةً للكفاءة، لكنه يبلّغ بالنجاح أو الإخفاق لكل طلب.

الدفعة شأن نقل وكفاءة، لا معاملة. وما لم يقل بروتوكولك غير ذلك، فالطلبات داخل دفعة مستقلة: قد يخفق بعضها بينما ينجح آخرون.

## البنية

```mermaid
sequenceDiagram
    participant A as Caller A
    participant B as Caller B
    participant C as Caller C
    participant Bt as Batcher
    participant S as Server
    A->>Bt: reserve SKU-1
    B->>Bt: reserve SKU-2
    C->>Bt: reserve SKU-3
    Note over Bt: size limit reached or linger time elapsed
    Bt->>S: batch [SKU-1, SKU-2, SKU-3]
    Note over S: one log append, one flush
    S-->>Bt: results [ok, out of stock, ok]
    Bt-->>A: ok
    Bt-->>B: out of stock
    Bt-->>C: ok
```

يقدّم ثلاثة مستدعين باستقلال. يمسك المُجمِّع بطلباتهم حتى يتحقق أحد شرطي التفريغ، ثم يرسل رسالة واحدة. ويكتب الخادم الثلاثة إلى سجله بتفريغ واحد ويُرجع ثلاث نتائج. ويوجّه المُجمِّع كل نتيجة عائدةً إلى مستدعيها.

## مثال

يفرّغ هذا المُجمِّع عند العدد، أو عند الحجم المقدّر، أو بعد زمن تلكؤ، أيها جاء أولًا. ويحد عدد الطلبات المخزنة مؤقتًا ويبلّغ بنتائج فردية.

```typescript
export type BatchResult<R> = { ok: true; value: R } | { ok: false; error: string };

export interface BatcherOptions<Q, R> {
  maxBatchSize: number;   // requests per batch
  maxBatchBytes: number;  // estimated payload bytes per batch
  lingerMs: number;       // longest a request waits for company
  maxBuffered: number;    // backpressure limit
  sizeOf: (request: Q) => number;
  sendBatch: (requests: Q[]) => Promise<BatchResult<R>[]>;
}

interface Entry<Q, R> {
  request: Q;
  resolve: (value: R) => void;
  reject: (error: Error) => void;
}

export class RequestBatcher<Q, R> {
  private buffer: Entry<Q, R>[] = [];
  private bufferBytes = 0;
  private lingerTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly options: BatcherOptions<Q, R>) {}

  submit(request: Q): Promise<R> {
    if (this.buffer.length >= this.options.maxBuffered) {
      return Promise.reject(new Error("batcher full; retry later"));
    }
    return new Promise<R>((resolve, reject) => {
      this.buffer.push({ request, resolve, reject });
      this.bufferBytes += this.options.sizeOf(request);

      if (
        this.buffer.length >= this.options.maxBatchSize ||
        this.bufferBytes >= this.options.maxBatchBytes
      ) {
        this.flush();
      } else if (this.lingerTimer === undefined) {
        this.lingerTimer = setTimeout(() => this.flush(), this.options.lingerMs);
      }
    });
  }

  flush(): void {
    if (this.lingerTimer !== undefined) {
      clearTimeout(this.lingerTimer);
      this.lingerTimer = undefined;
    }
    if (this.buffer.length === 0) return;

    const batch = this.buffer.splice(0, this.options.maxBatchSize);
    this.bufferBytes = this.buffer.reduce((sum, e) => sum + this.options.sizeOf(e.request), 0);
    if (this.buffer.length > 0) {
      this.lingerTimer = setTimeout(() => this.flush(), this.options.lingerMs);
    }

    this.options
      .sendBatch(batch.map((e) => e.request))
      .then((results) => {
        if (results.length !== batch.length) {
          throw new Error(`expected ${batch.length} results, got ${results.length}`);
        }
        results.forEach((result, i) => {
          const entry = batch[i]!;
          if (result.ok) entry.resolve(result.value);
          else entry.reject(new Error(result.error));
        });
      })
      .catch((error: unknown) => {
        const reason = error instanceof Error ? error : new Error(String(error));
        for (const entry of batch) entry.reject(reason);
      });
  }
}
```

تحجز شيفرة الدفع المخزون طلبًا واحدًا كل مرة ولا ترى الدفعة أبدًا.

```typescript
interface Reservation { orderId: string; sku: string; quantity: number }
interface ReservationConfirmed { reservationId: string; expiresAt: string }

const reservations = new RequestBatcher<Reservation, ReservationConfirmed>({
  maxBatchSize: 200,
  maxBatchBytes: 64 * 1024,
  lingerMs: 5,
  maxBuffered: 10_000,
  sizeOf: (r) => r.orderId.length + r.sku.length + 16,
  sendBatch: async (requests) => {
    const response = await fetch("https://inventory.internal/v1/reservations:batch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ requests }),
      signal: AbortSignal.timeout(2_000),
    });
    if (!response.ok) throw new Error(`inventory returned ${response.status}`);
    const body = (await response.json()) as { results: BatchResult<ReservationConfirmed>[] };
    return body.results;
  },
});

export async function reserveStock(orderId: string, sku: string, quantity: number) {
  try {
    const confirmed = await reservations.submit({ orderId, sku, quantity });
    return { status: "reserved" as const, reservationId: confirmed.reservationId };
  } catch (error) {
    return { status: "failed" as const, reason: (error as Error).message };
  }
}
```

على الخادم، يتحقق المعالج المطابق من كل حجز، ويُلحق كل حجز صالح بالسجل في كتابة واحدة، ويفرّغ مرة واحدة، ويبني قائمة النتائج بترتيب الطلبات. والحجز لرمز SKU مجهول يخفق وحده؛ وينجح الـ199 الآخرون في الدفعة.

## متى تستخدمه

- حين تكون الطلبات صغيرة وكثيرة، وتسيطر الكلف الثابتة لكل رسالة (رحلات الذهاب والإياب عبر الشبكة، واستدعاءات النظام، وتفريغات القرص) على كلفة معالجتها.
- حين يستطيع الخادم معالجة مجموعة طلبات أرخص من الطلبات نفسها واحدًا تلو الآخر، مثلًا بإلحاق سجل واحد وتفريغ واحد.
- حين يستطيع المستدعون تحمّل بضع ملّي ثوانٍ من التأخير الإضافي مقابل إنتاجية أعلى بكثير.
- حين تنسخ سجلًا وتريد شحن إدخالات كثيرة لكل رسالة نسخ.
- حين يجري عميل عمليات بحث مستقلة كثيرة يستطيع الخادم الإجابة عليها باستعلام واحد، مثل تحميل 50 سجل منتج بالمعرّف.

## متى لا تستخدمه

- حين يكون التأخير أهم من الإنتاجية والحركة خفيفة، فنادرًا ما تمتلئ الدفعات ويدفع كل طلب زمن التلكؤ كاملًا.
- حين تكون الطلبات كبيرة أصلًا. فتجميع الحمولات الكبيرة يضيف في الغالب ضغط ذاكرة ويجعل إخفاقًا واحدًا يؤثر في عمل أكثر.
- حين يعالج الخادم كل طلب باستقلال بلا كلفة مشتركة لتوزيعها؛ فلا يضيف التجميع حينها إلا انتظارًا.
- حين يحتاج المستدعون أن تنجح الطلبات في دفعة واحدة أو تخفق معًا. فتلك معاملة؛ استخدم بروتوكولًا يقدّمها بدلًا من افتراض أن الدفعة ذرية.
- حين يكون الهدف إزالة الطلبات المتطابقة المكررة. فذلك [دمج الطلبات](../دمج-الطلبات/).
- حين يكون الهدف التوقف عن انتظار الاستجابات بين الطلبات. فذلك [خط أنابيب الطلبات](../خط-أنابيب-الطلبات/)، الذي تستطيع جمعه مع التجميع.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| إنتاجية أعلى بكثير للطلبات الصغيرة | يضيف حتى زمن تلكؤ واحد من التأخير لكل طلب |
| رسائل، واستدعاءات نظام، وتفريغات قرص أقل | عميل أعقد: تخزين مؤقت، ومؤقتات، وتوجيه نتائج |
| كفاءة ضغط وتسلسل أفضل على الحمولات الأكبر | إخفاق نقل واحد يُخفق كل طلب في الدفعة |
| يستطيع الخادم تحسين العمل الجماعي (تفريغ واحد، استعلام جماعي) | يحتاج التبليغ عن الأخطاء لكل طلب صيغة نقل أغنى |
| نقطة طبيعية للضغط العكسي عبر حد المخزن المؤقت | تزيد الدفعات الكبيرة استخدام الذاكرة وتأخير الذيل |

التوتر المحوري التأخير مقابل الإنتاجية. التلكؤ الأطول والدفعات الأكبر توزّع عبئًا أكثر لكنها تجعل كل طلب ينتظر أطول وتعرّض عملًا أكثر للخطر حين تخفق دفعة. وزمن تلكؤ صفري يعطي أدنى تأخير تحت الحمل الخفيف ويظل يجمّع طبيعيًا تحت الحمل الثقيل، لأن الطلبات التي تصل بينما دفعة سابقة قيد النقل تتراكم من تلقاء نفسها. وتستخدم أنظمة كثيرة ذلك السلوك التكيفي بالضبط: أرسل فورًا حين يكون خاملًا، وجمّع تلقائيًا حين يكون مشغولًا. اضبط زمن التلكؤ مقابل ميزانية تأخيرك، لا مقابل ذروة الإنتاجية وحدها.

## ملاحظات التنفيذ

- **فرّغ عند أيها جاء أولًا.** حدود العدد، والبايتات، والزمن كلها مهمة. العدد وحده يتعطل تحت الحمل الخفيف؛ والزمن وحده ينتج دفعات ضخمة تحت الحمل الثقيل.
- **التجميع التكيفي.** بدلًا من تلكؤ ثابت، دع الطلبات تتراكم فقط بينما دفعة سابقة قيد النقل. وهكذا تعمل ناسخات سجلات كثيرة: الدفعة التالية كل ما وصل منذ أُرسلت الأخيرة.
- **نتائج لكل طلب.** أرجع نتيجة لكل طلب، إما موضعيًا أو مفهرسة بـ[معرّف الارتباط](../معرّف-الارتباط/). ولا تختزل أبدًا دفعة في علامة نجاح أو إخفاق واحدة ما لم تكن الدفعة ذرية حقًا.
- **إعادات المحاولة.** إن أخفقت الدفعة كلها في النقل، قد تطبّق إعادة محاولتها بعض الطلبات مرتين. اجعل معالجات الخادم [متساوية القوى](https://en.wikipedia.org/wiki/Idempotence)، مثلًا بـ[مفتاح عدم التكرار](../مفتاح-عدم-التكرار/) لكل طلب.
- **التثبيت الجماعي على الخادم.** يجمّع النظير في جانب الخادم كتابات السجل من اتصالات كثيرة في تفريغ واحد. ويجعل [طابور التحديث الأحادي](../طابور-التحديث-الأحادي/) هذا سهلًا: أفرغ كل ما في الطابور، واكتبه، وفرّغ مرة واحدة، ثم أكمل كل الطلبات المنتظرة.
- **العلاقة بخوارزمية Nagle.** تجمّع [خوارزمية Nagle](https://en.wikipedia.org/wiki/Nagle%27s_algorithm) في TCP الكتابات الصغيرة على مستوى البايت. والتجميع على مستوى التطبيق أفضل عادةً لأنه يعرف حدود الطلبات، وتعطّل أنظمة كثيرة Nagle حتى لا تتأخر قرارات تجميعها أكثر.
- **الاختبار.** احقن `sendBatch` ومؤقتًا مزيفًا. وتحقق من أن الدفعات تُفرَّغ عند حد الحجم، وأن طلبًا وحيدًا يُفرَّغ بعد زمن التلكؤ، وأن نقلًا مخفقًا يرفض كل مستدعٍ في الدفعة.

## استخدامات معروفة

- يجمّع منتجو Apache Kafka السجلات لكل قسم، بتحكم من `batch.size` و`linger.ms`.
- يقدّم PostgreSQL الإعدادين `commit_delay` و`commit_siblings` لتجميع تثبيتات المعاملات المتزامنة في تفريغات WAL أقل.
- تجمع مكتبة DataLoader لخوادم GraphQL عمليات تحميل المفاتيح الفردية الصادرة في الدورة نفسها وتستدعي دالة تحميل دفعة مرة واحدة.
- ترسل تنفيذات Raft وZooKeeper إدخالات سجل كثيرة لكل رسالة نسخ.
- تكشف واجهات برمجية سحابية كثيرة نقاط نهاية للدفعات. فـ`SendMessageBatch` في Amazon SQS يبلّغ بالنجاح أو الإخفاق لكل مدخل، و`BatchWriteItem` في Amazon DynamoDB يُرجع العناصر التي لم يستطع معالجتها حتى يعيد المستدعي محاولتها.

## أنماط ذات صلة

- [خط أنابيب الطلبات](../خط-أنابيب-الطلبات/): يداخل رحلات الذهاب والإياب بدلًا من دمج الرسائل؛ ويتجمع الاثنان جيدًا.
- [قناة المقبس الواحد](../قناة-المقبس-الواحد/): الاتصال المرتب الذي تنتقل عبره الدفعات عادةً.
- [طابور التحديث الأحادي](../طابور-التحديث-الأحادي/): يتيح للخادم تفريغ طلبات كثيرة وتطبيقها بكتابة سجل واحدة.
- [سجل الكتابة المسبقة](../سجل-الكتابة-المسبقة/): حيث يوفر التجميع الأكثر، بتشارك تفريغ واحد عبر إدخالات كثيرة.
- [دمج الطلبات](../دمج-الطلبات/): يدمج الطلبات المكررة؛ ويُبقي التجميع كل طلب متمايزًا.
- [الضغط العكسي](../الضغط-العكسي/): حد المخزن المؤقت هو كيف يدفع المُجمِّع المستدعين إلى الخلف.
- [السجل المنسوخ](../السجل-المنسوخ/): يجمّع القادة الإدخالات في رسائل النسخ.

## المراجع وقراءات إضافية

- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi، «Request Batch»، martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/request-batch.html>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017. <https://dataintensive.net/>
- توثيق Apache Kafka، تهيئة المنتج (`batch.size`، و`linger.ms`). <https://kafka.apache.org/documentation/>
- توثيق PostgreSQL، «WAL Configuration». <https://www.postgresql.org/docs/current/wal-configuration.html>
- GraphQL Foundation، DataLoader. <https://github.com/graphql/dataloader>
- Martin Thompson، «Smart Batching»، مدونة Mechanical Sympathy، 2011.
- ويكيبيديا، «Nagle's algorithm». <https://en.wikipedia.org/wiki/Nagle%27s_algorithm>
