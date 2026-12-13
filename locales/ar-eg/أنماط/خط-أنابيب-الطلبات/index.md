---
title: خط أنابيب الطلبات
slug: خط-أنابيب-الطلبات
category: distributed-systems
kind: pattern
summary: أرسل عدة طلبات عبر اتصال واحد دون انتظار كل استجابة، حتى تتداخل رحلات الذهاب والإياب عبر الشبكة بدلًا من أن تتراكم.
aliases:
  - خط أنابيب الطلبات
  - الإرسال المتتابع
  - الطلبات المتتابعة
  - Request Pipeline
  - Pipelining
  - Pipelined requests
tags:
  - distributed-systems
  - networking
  - latency
  - throughput
related:
  - قناة-المقبس-الواحد
  - دفعة-الطلبات
  - طابور-التحديث-الأحادي
  - قائمة-انتظار-الطلبات
  - معرّف-الارتباط
  - الضغط-العكسي
  - السجل-المنسوخ
  - القائد-والأتباع
---
# خط أنابيب الطلبات

## ملخص

يتيح خط أنابيب الطلبات لعميل وضع الطلب التالي على السلك قبل أن تصل استجابة السابق. لا تزال الطلبات والاستجابات تنتقل عبر اتصال واحد مرتب، لكن رحلات الذهاب والإياب تتداخل، فتكون الإنتاجية محدودة بعرض النطاق وسرعة الخادم بدلًا من تأخير الشبكة. ويمنع سقف على عدد الطلبات قيد النقل العميل من إغراق الخادم.

## أسماء أخرى

الإرسال المتتابع (Pipelining)، والطلبات المتتابعة (pipelined requests). ويسمي HTTP/1.1 الفكرة نفسها [HTTP pipelining](https://en.wikipedia.org/wiki/HTTP_pipelining)؛ ويوثّقها Redis باسم «pipelining».

## الغرض

تحسين الإنتاجية وتقليل التأخير من طرف إلى طرف على اتصال بزمن ذهاب وإياب طويل بإبقاء عدة طلبات قيد النقل في آن، مع الحفاظ على الترتيب الذي أُرسلت به وحد مقدار العمل غير المُقرّ الذي يمكن أن يتراكم.

## المشكلة

تصوّر قاعدة بيانات طلبات منسوخة. يُلحق القائد كل طلب مقبول بـ[سجل الكتابة المسبقة](../سجل-الكتابة-المسبقة/) لديه ثم يرسل الإدخالات الجديدة إلى كل تابع. وأبسط حلقة نسخ ترسل دفعة واحدة من الإدخالات، وتنتظر إقرار التابع بها، وعندها فقط ترسل التالية.

يقبع القائد وتابع واحد في منطقتي توفر مختلفتين بـ[زمن ذهاب وإياب](https://en.wikipedia.org/wiki/Round-trip_delay) يبلغ 2 ملّي ثانية. ويستغرق التابع نحو 0.2 ملّي ثانية لإلحاق دفعة بسجله. ومع الطلب والاستجابة الصارمين، يستطيع القائد إرسال 500 دفعة في الثانية على الأكثر إلى ذلك التابع، ويقضي الاتصال نحو 90% من وقته خاملًا، منتظرًا عبور الحزم الشبكة. وتحت دفقة طلبات، تتراكم الإدخالات على القائد، ويرتفع تأخير التثبيت، ولا يستطيع أحد إيجاد عنق زجاجة في المعالج، أو القرص، أو عرض النطاق. عنق الزجاجة هو الانتظار.

فتح اتصالات أكثر سيخفي التأخير، لكن يجب أن يطبّق التابع الإدخالات بترتيب السجل. وعدة اتصالات ستسلّمها خارج الترتيب وتجبر التابع على إعادة الترتيب، والتخزين المؤقت، وكشف الفجوات. ما تريده الإبقاء على اتصال واحد مرتب ([قناة المقبس الواحد](../قناة-المقبس-الواحد/)) والتوقف عن الانتظار بعد كل إرسال.

## السياق والقوى المؤثرة

- **التأخير هو المسيطر.** حين يكون زمن الذهاب والإياب أكبر بكثير من الوقت الذي يقضيه الخادم في كل طلب، يكون الاتصال خاملًا أغلب الوقت تحت الطلب والاستجابة الصارمين.
- **الترتيب مهم.** يحتاج النسخ، وشحن السجلات، وبروتوكولات كثيرة ذات حالة معالجة الطلبات بالترتيب الذي صدرت به. ويعطيك اتصال واحد ذلك الترتيب مجانًا.
- **للخادم ذاكرة محدودة.** كل طلب قيد النقل يشغل مخازن مؤقتة على الجانبين. والإرسال المتتابع بلا حد يحوّل خادمًا بطيئًا إلى مشكلة ذاكرة.
- **يصعب نسب الإخفاقات.** حين تكون عشرة طلبات قيد النقل وينقطع الاتصال، يجب أن يقرر العميل أيها نفذ.
- **حجب رأس الصف.** على اتصال مرتب، يؤخر طلب بطيء واحد كل استجابة خلفه. انظر [حجب رأس الصف](https://en.wikipedia.org/wiki/Head-of-line_blocking).
- **بساطة شيفرة الاستدعاء.** يريد المستدعون كتابة `await send(request)` دون الاستدلال على النوافذ والأرقام التسلسلية.

## الحل

افصل الإرسال عن الاستقبال. يكتب العميل الطلبات إلى الاتصال بمجرد أن تكون جاهزة، ما دام عدد الطلبات غير المُجابة دون حد، **الحد الأقصى للطلبات قيد النقل**. ويستهلك قارئ منفصل الاستجابات حين تصل ويُكمل الطلب المعلق المطابق. وحين يُبلغ الحد، تنتظر الطلبات الجديدة في طابور محلي حتى تحرر استجابة خانة.

المشاركون:

- **المستدعي**: الشيفرة التي تصدر الطلبات وتنتظر نتائجها.
- **العميل المتتابع**: يملك الاتصال، وجدول الطلبات قيد النقل، وطابور الانتظار. ويعيّن لكل طلب [معرّف الارتباط](../معرّف-الارتباط/) حتى يمكن مطابقة الاستجابات حتى لو سمح البروتوكول بوصولها خارج الترتيب.
- **المرسِل**: يكتب الطلبات إلى الاتصال ما دام عدد الطلبات قيد النقل دون الحد.
- **المستقبِل**: يقرأ الاستجابات، ويطابق كلًّا منها بطلبها المعلق، ويُكمله، ويحرر خانة.
- **الخادم**: يعالج الطلبات من الاتصال بترتيب الوصول ويكتب الاستجابات بالترتيب نفسه. وفي جانب الخادم، [طابور التحديث الأحادي](../طابور-التحديث-الأحادي/) ملاءمة طبيعية، لأنه يعالج الطلبات واحدًا تلو الآخر بالترتيب.

حد الطلبات قيد النقل نافذة منزلقة، الفكرة نفسها التي يستخدمها TCP لنافذة الازدحام. اضبطه على نحو عدد الطلبات التي يستطيع الخادم إنهاءها خلال رحلة ذهاب وإياب واحدة. ووفق [قانون Little](https://en.wikipedia.org/wiki/Little%27s_law)، تساوي الإنتاجية عدد الطلبات قيد النقل مقسومًا على الوقت الذي يقضيه كلٌّ منها في النظام، فنافذة من 10 على رحلة ذهاب وإياب من 2 ملّي ثانية تتيح حتى 5,000 طلب في الثانية، مقارنة بـ500 بلا إرسال متتابع.

## البنية

```mermaid
sequenceDiagram
    participant C as Pipelined client
    participant S as Server
    C->>S: request 1
    C->>S: request 2
    C->>S: request 3
    Note over C: window of 3 is full, request 4 waits locally
    S-->>C: response 1
    C->>S: request 4
    S-->>C: response 2
    S-->>C: response 3
    S-->>C: response 4
```

يرسل العميل ثلاثة طلبات متتالية. وحين تمتلئ النافذة، ينتظر الطلب 4 في طابور العميل. وبمجرد وصول الاستجابة 1، تنفتح خانة ويخرج الطلب 4، بينما الاستجابتان 2 و3 لا تزالان تعبران الشبكة. ولا يرى الخادم أبدًا أكثر من ثلاثة طلبات غير مُجابة من هذا العميل، ويعالجها بالترتيب الذي وصلت به.

## مثال

يعمل العميل أدناه على أي نقل مرتب ومؤطر (مقبس TCP بأطر مسبوقة بالطول، أو WebSocket، أو بديل اختبار). يسم كل طلب بمعرّف ربط، ويُبقي `maxInFlight` طلبًا معلقًا على الأكثر، ويضع الباقي في طابور، ويُخفق كل شيء معلق حين يُغلق الاتصال.

```typescript
export interface Frame {
  correlationId: number;
  payload: unknown;
}

export interface FramedTransport {
  send(frame: Frame): void;
  onFrame(handler: (frame: Frame) => void): void;
  onClose(handler: (reason: Error) => void): void;
}

interface Pending {
  resolve: (payload: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

interface Queued {
  payload: unknown;
  resolve: (payload: unknown) => void;
  reject: (error: Error) => void;
}

export class PipelinedClient {
  private nextId = 1;
  private readonly inFlight = new Map<number, Pending>();
  private readonly waiting: Queued[] = [];
  private closedWith: Error | undefined;

  constructor(
    private readonly transport: FramedTransport,
    private readonly maxInFlight = 16,
    private readonly maxQueued = 1_000,
    private readonly timeoutMs = 5_000,
  ) {
    transport.onFrame((frame) => this.handleResponse(frame));
    transport.onClose((reason) => this.failAll(reason));
  }

  request<T>(payload: unknown): Promise<T> {
    if (this.closedWith) return Promise.reject(this.closedWith);
    if (this.waiting.length >= this.maxQueued) {
      return Promise.reject(new Error("pipeline queue full; slow down"));
    }
    return new Promise<T>((resolve, reject) => {
      this.waiting.push({ payload, resolve: resolve as (p: unknown) => void, reject });
      this.drain();
    });
  }

  get outstanding(): number {
    return this.inFlight.size;
  }

  private drain(): void {
    while (this.inFlight.size < this.maxInFlight && this.waiting.length > 0) {
      const next = this.waiting.shift()!;
      const correlationId = this.nextId++;
      const timer = setTimeout(
        () => this.failAll(new Error(`request ${correlationId} timed out`)),
        this.timeoutMs,
      );
      this.inFlight.set(correlationId, { resolve: next.resolve, reject: next.reject, timer });
      this.transport.send({ correlationId, payload: next.payload });
    }
  }

  private handleResponse(frame: Frame): void {
    const pending = this.inFlight.get(frame.correlationId);
    if (!pending) return; // late response after a timeout; ignore
    this.inFlight.delete(frame.correlationId);
    clearTimeout(pending.timer);
    pending.resolve(frame.payload);
    this.drain();
  }

  // On an ordered channel, one lost response means the stream is unreliable:
  // fail everything and let the caller reconnect and resend.
  private failAll(reason: Error): void {
    this.closedWith = reason;
    for (const pending of this.inFlight.values()) {
      clearTimeout(pending.timer);
      pending.reject(reason);
    }
    this.inFlight.clear();
    for (const queued of this.waiting.splice(0)) queued.reject(reason);
  }
}
```

هنا ينسخ قائد إدخالات سجل الطلبات إلى تابع واحد. لم يعد ينتظر كل إقرار قبل إرسال الدفعة التالية، ومع ذلك تظل الإدخالات تصل بترتيب السجل لأنها تتشارك اتصالًا واحدًا.

```typescript
interface LogEntry { index: number; term: number; command: { type: "PlaceOrder"; orderId: string } }
interface AppendRequest { kind: "append"; leaderTerm: number; entries: LogEntry[] }
interface AppendResponse { success: boolean; matchIndex: number }

class FollowerReplicator {
  private matchIndex = 0;

  constructor(private readonly client: PipelinedClient, private readonly term: number) {}

  async replicate(entries: LogEntry[]): Promise<void> {
    const response = await this.client.request<AppendResponse>({
      kind: "append",
      leaderTerm: this.term,
      entries,
    } satisfies AppendRequest);
    if (!response.success) throw new Error(`follower rejected entries at ${entries[0]?.index}`);
    this.matchIndex = Math.max(this.matchIndex, response.matchIndex);
  }

  get acknowledgedUpTo(): number {
    return this.matchIndex;
  }
}

declare const transport: FramedTransport;
declare function nextEntriesFromLog(): AsyncIterable<LogEntry[]>;

const replicator = new FollowerReplicator(new PipelinedClient(transport, 8), 42);
const inFlight: Promise<void>[] = [];
for await (const batch of nextEntriesFromLog()) {
  inFlight.push(replicator.replicate(batch)); // do not await here: that would undo the pipeline
}
await Promise.all(inFlight);
console.log(`follower acknowledged up to index ${replicator.acknowledgedUpTo}`);
```

لا تنتظر الحلقة كل استدعاء عمدًا. فالنافذة ذات الـ8 في العميل، لا الحلقة، هي ما يقرر كم دفعة معلقة. وحد `maxQueued` هو إشارة [الضغط العكسي](../الضغط-العكسي/): حين يتأخر التابع كثيرًا، يرفض `request` ويستطيع القائد إبطاء استقباله أو تعليم التابع متأخرًا.

## متى تستخدمه

- حين يكون زمن الذهاب والإياب بين العميل والخادم كبيرًا مقارنة بزمن معالجة الخادم لكل طلب، كما في الروابط عبر المناطق أو عبر الأقاليم.
- حين يجب معالجة الطلبات على اتصال واحد بالترتيب، فيكسر فتح اتصالات متوازية الصحة.
- حين ينسخ قائد سجلًا إلى التابعين ويريد إنتاجية عالية دون التخلي عن الترتيب.
- حين يصدر عميل أوامر صغيرة مستقلة كثيرة إلى خادم يعالجها سريعًا، مثل مخزن مفاتيح وقيم أو ذاكرة مؤقتة.
- حين تستخدم مسبقًا [قناة المقبس الواحد](../قناة-المقبس-الواحد/) وتريد منعها من البقاء خاملة.

## متى لا تستخدمه

- حين يعتمد كل طلب على نتيجة سابقه (اقرأ قيمة، ثم قرر ما تكتب). فلا شيء يمكن أن يكون قيد النقل حتى تصل الإجابة.
- حين لا يضمن الخادم المعالجة بالترتيب على اتصال ولا يملك البروتوكول معرّفات ربط. فينتج الإرسال المتتابع حينها استجابات غير متطابقة.
- حين تكون للطلبات كلف مختلفة جدًا، فسيعطّل طلب بطيء في المقدمة طلبات سريعة كثيرة خلفه. استخدم بروتوكولًا متعدد الإرسال بتدفقات مستقلة بدلًا من ذلك.
- حين لا تكون الطلبات [متساوية القوى](https://en.wikipedia.org/wiki/Idempotence) ولا تستطيع معرفة بعد إخفاق اتصال أيها طُبّق.
- حين تكون أزمنة الذهاب والإياب ضئيلة (المضيف نفسه، أو الحامل نفسه) والحالة الإضافية لا تستحق.
- حين تحتاج رسائل أقل بدلًا من انتظارات أقل. فجمع الطلبات في رسالة واحدة هو [دفعة الطلبات](../دفعة-الطلبات/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لم تعد الإنتاجية محدودة بطلب واحد لكل رحلة ذهاب وإياب | حالة أكثر لدى العميل: جدول الطلبات قيد النقل، وطابور الانتظار، والمؤقتات |
| يحافظ على ترتيب الطلبات على اتصال واحد | حجب رأس الصف: استجابة بطيئة تؤخر كل استجابة خلفها |
| يعمل مع بروتوكولات الطلب والاستجابة القائمة حين يعالج الخادم بالترتيب | بعد إخفاق اتصال، تكون نتيجة عدة طلبات قيد النقل مجهولة |
| تعطي نافذة قابلة للضبط تحكمًا طبيعيًا في التدفق | النافذة الكبيرة جدًا تهدر ذاكرة الخادم وتطيل الاستعادة |
| يتجمع جيدًا مع التجميع لإنتاجية أعلى | معالجة الأخطاء أخشن: استجابة ضائعة واحدة عادةً تُخفق خط الأنابيب كله |

التوتر المحوري بين الإنتاجية ونطاق الانفجار. النافذة الأكبر تُبقي الرابط مشغولًا أكثر وتمتص تأخيرًا أكثر، لكنها تعني أيضًا طلبات أكثر في حالة معلقة حين يسوء شيء، وذاكرة أكثر قابعة في المخازن المؤقتة، وأن طلبًا بطيئًا واحدًا يعطّل عملًا أكثر خلفه. ابدأ بنافذة قرب حاصل ضرب عرض النطاق في التأخير لرابطك معبرًا عنه بالطلبات، وقِس، وخفّضها إن نما تأخير الذيل. واجعل الطلبات المعادة آمنة بمعالجات متساوية القوى أو أرقام تسلسلية، حتى يكون «أعد إرسال كل شيء بعد آخر مُقرّ» استعادة صحيحة دائمًا.

## ملاحظات التنفيذ

- **خط أنابيب الطلبات مقابل دفعة الطلبات.** تحزم [دفعة الطلبات](../دفعة-الطلبات/) طلبات كثيرة في رسالة شبكة واحدة، مقلّصة عبء كل رسالة. ويرسل خط الأنابيب رسائل منفصلة دون انتظار بينها، مقلّصًا وقت الخمول. وهما متكاملان: يجمّع منتجو Kafka السجلات لكل قسم ويُبقون أيضًا عدة دفعات قيد النقل لكل اتصال.
- **خط أنابيب الطلبات مقابل دمج الطلبات.** يدمج [دمج الطلبات](../دمج-الطلبات/) الطلبات المتزامنة المتطابقة في واحد. ويُبقي الإرسال المتتابع كل طلب متمايزًا.
- **الترتيب عند إعادة المحاولة.** إن أعاد العميل محاولة طلب مخفق بينما نجحت طلبات لاحقة مسبقًا، يضيع الترتيب. ويعالج Kafka ذلك بحد `max.in.flight.requests.per.connection`، ومع تفعيل المنتج متساوي القوى، باستخدام أرقام تسلسلية لكل قسم حتى يستطيع الوسيط رفض التكرارات والكتابات خارج الترتيب.
- **معالجة الإخفاق.** على قناة مرتبة، أبسط سلوك صحيح هو الذي في المثال: حين تنتهي مهلة أي طلب، عامل الاتصال كمكسور، وأخفق كل الطلبات قيد النقل، وأعد الاتصال، وأعد الإرسال من آخر موضع مُقرّ.
- **جانب الخادم.** يجب أن يقرأ الخادم الطلب التالي بينما لا تزال الاستجابة السابقة تُكتب، ويجب أن يجيب بالترتيب. اقرنه بـ[طابور التحديث الأحادي](../طابور-التحديث-الأحادي/) لتغييرات الحالة، وبـ[قائمة انتظار الطلبات](../قائمة-انتظار-الطلبات/) حين تعتمد الاستجابات على عقد أخرى.
- **الاختبار.** استخدم نقلًا في الذاكرة يؤخر الاستجابات بمقدار قابل للتحكم. وتحقق من أنه لا يكون أكثر من `maxInFlight` إطارًا معلقًا أبدًا، وأن الاستجابات تحل الوعود الصحيحة، وأن إغلاق النقل يرفض كل استدعاء معلق ومنتظر في الطابور.

## استخدامات معروفة

- عرّف HTTP/1.1 الإرسال المتتابع (يحتفظ RFC 9112 بقاعدة أن الاستجابات تعود بترتيب الطلبات). وعطّلته المتصفحات في الغالب بسبب حجب رأس الصف والوكلاء المعيبين، واستبدله HTTP/2 بتدفقات متعددة الإرسال.
- يدعم عملاء Redis الإرسال المتتابع، مرسلين أوامر كثيرة قبل قراءة الردود.
- يُبقي منتجو Apache Kafka حتى `max.in.flight.requests.per.connection` طلبًا غير مُقرّ لكل اتصال وسيط.
- ترسل تنفيذات Raft مثل etcd رسائل AppendEntries إلى التابعين إرسالًا متتابعًا، وتصف أطروحة Raft الإرسال المتتابع تحسينًا.
- يبث قائد Apache ZooKeeper الاقتراحات إلى التابعين عبر اتصال واحد لكل تابع دون انتظار كل إقرار.

## أنماط ذات صلة

- [قناة المقبس الواحد](../قناة-المقبس-الواحد/): توفر الاتصال المرتب الذي يعمل عليه خط الأنابيب.
- [دفعة الطلبات](../دفعة-الطلبات/): تجمع الطلبات في رسالة واحدة؛ ويداخل الإرسال المتتابع الرسائل المنفصلة. وكثيرًا ما يُستخدمان معًا.
- [طابور التحديث الأحادي](../طابور-التحديث-الأحادي/): يعالج الطلبات المرسلة إرسالًا متتابعًا على الخادم واحدًا تلو الآخر، بالترتيب.
- [قائمة انتظار الطلبات](../قائمة-انتظار-الطلبات/): تتيح لخادم الإمساك بطلب متتابع حتى تستجيب عقد أخرى، دون حجب قارئ الاتصال.
- [معرّف الارتباط](../معرّف-الارتباط/): يطابق الاستجابات بالطلبات حين يكون أكثر من واحد معلقًا.
- [الضغط العكسي](../الضغط-العكسي/): حدود النافذة والطابور آلية ضغط عكسي.
- [السجل المنسوخ](../السجل-المنسوخ/) و[القائد والأتباع](../القائد-والأتباع/): الإطار الأكثر شيوعًا للنسخ المتتابع.

## المراجع وقراءات إضافية

- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi، «Request Pipeline»، martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/request-pipeline.html>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017. <https://dataintensive.net/>
- Diego Ongaro وJohn Ousterhout، «In Search of an Understandable Consensus Algorithm»، USENIX Annual Technical Conference، 2014. <https://raft.github.io/raft.pdf>
- R. Fielding وM. Nottingham وJ. Reschke (محررون)، RFC 9112، «HTTP/1.1»، IETF، 2022. <https://www.rfc-editor.org/rfc/rfc9112>
- توثيق Redis، «Redis pipelining». <https://redis.io/docs/latest/develop/using-commands/pipelining/>
- توثيق Apache Kafka، تهيئة المنتج (`max.in.flight.requests.per.connection`، و`enable.idempotence`). <https://kafka.apache.org/documentation/>
- ويكيبيديا، «HTTP pipelining». <https://en.wikipedia.org/wiki/HTTP_pipelining>
