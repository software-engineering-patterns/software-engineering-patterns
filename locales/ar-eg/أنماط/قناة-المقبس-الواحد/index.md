---
title: قناة المقبس الواحد
slug: قناة-المقبس-الواحد
category: distributed-systems
kind: pattern
summary: أرسل كل طلب بين خادمين عبر اتصال TCP واحد طويل العمر حتى تصل الطلبات وتُعالج بالترتيب الذي أُرسلت به.
aliases:
  - قناة المقبس الواحد
  - قناة الاتصال الواحد
  - Single-Socket Channel
tags:
  - distributed-systems
  - networking
  - ordering
  - replication
related:
  - خط-أنابيب-الطلبات
  - دفعة-الطلبات
  - طابور-التحديث-الأحادي
  - القائد-والأتباع
  - السجل-المنسوخ
  - نبضة-القلب
  - مجمّع-الاتصالات
  - المستقبِل-متساوي-القوى
---
# قناة المقبس الواحد

## ملخص

تُبقي قناة المقبس الواحد كل الاتصال من خادم إلى آخر على اتصال [TCP](https://en.wikipedia.org/wiki/Transmission_Control_Protocol) واحد طويل العمر. يضمن TCP أصلًا أن تصل البايتات بالترتيب، بلا فجوات أو تكرارات، فما دام المستقبِل يقرأ الطلبات من ذلك الاتصال ويعالجها واحدًا تلو الآخر، تُعالج الطلبات بالترتيب الذي أُرسلت به بالضبط. فتحصل على الترتيب وإعادة الإرسال من طبقة النقل مجانًا، دون بنائهما بنفسك.

## الغرض

الحفاظ على ترتيب الطلبات من مرسِل إلى مستقبِل، مثل قائد ينسخ إدخالات السجل إلى تابع، برخص وموثوقية، بالاعتماد على التسليم المرتب في TCP على اتصال واحد بدلًا من التسلسل على مستوى التطبيق عبر اتصالات كثيرة.

## المشكلة

يرسل قائد في مخزن بيانات وصفية منسوخ طلبات إلحاق إلى كل تابع: الإدخال 101، ثم 102، ثم 103. يستخدم التنفيذ الأول [مجمّع الاتصالات](../مجمّع-الاتصالات/) وعميل HTTP، لأن هكذا يستدعي الفريق كل خدمة أخرى. وتحت الحمل، يوزع المجمع ثلاثة اتصالات مختلفة للطلبات الثلاثة. فيصل الإدخال 103 على اتصال جديد أولًا، ويعلق الإدخال 101 خلف مصافحة بطيئة، ويُعاد الإدخال 102 بعد إعادة ضبط. فيرى التابع 103، ثم 102، ثم 101.

يرفض فحص الاتساق لدى التابع الإلحاقات خارج الترتيب، فيتراجع القائد ويعيد الإرسال، وتنهار الإنتاجية. والأسوأ، قد تسبق نبضة قلب تحمل فهرس تثبيت جديدًا الإلحاق الذي تشير إليه. فيبدأ الفريق إضافة أرقام تسلسلية، ومخازن إعادة ترتيب، وكشف فجوات فوق HTTP، وهي إعادة تنفيذ بطيئة ومليئة بالعلل لما يفعله TCP أصلًا داخل اتصال واحد.

## السياق والقوى المؤثرة

- **الترتيب مهم.** النسخ، وإخطارات تغيير الحالة، وبروتوكولات كثيرة لا تكون صحيحة إلا حين تُعالج بترتيب الإرسال.
- **يعطي TCP الترتيب، لكن لكل اتصال فقط.** اتصالان تدفقان مستقلان بلا ترتيب بينهما.
- **فتح الاتصالات مكلف.** تضيف مصافحات TCP وTLS رحلات ذهاب وإياب، فتريد إعادة استخدام الاتصالات على أي حال.
- **تخفق الاتصالات.** حين ينكسر اتصال، ربما عولجت بعض الطلبات وبعضها لا؛ ولا يستطيع المرسِل معرفة أيها من TCP وحده.
- **طلب بطيء واحد يحجب الباقي.** الترتيب الصارم على تدفق واحد يعني [حجب رأس الصف](https://en.wikipedia.org/wiki/Head-of-line_blocking).
- **الإنتاجية لا تزال مهمة.** انتظار كل استجابة قبل إرسال الطلب التالي يهدر الاتصال.

## الحل

بين كل زوج من الخوادم يحتاج الترتيب، افتح اتصالًا واحدًا بالضبط وأرسل كل طلب عليه. لا تسلّم الطلبات إلى مجمع عام الأغراض، ولا تفتح اتصالًا جديدًا لكل طلب.

في جانب الإرسال، تملك القناة المقبس. يضع المستدعون الطلبات في طابور؛ وتكتبها القناة إلى المقبس بترتيب الإدراج، مؤطرة حتى يستطيع المستقبِل إيجاد حدود الرسائل (مثلًا، بادئة طول). ويحمل كل طلب معرّف ربط حتى يمكن مطابقة الاستجابات بالمستدعين.

في جانب الاستقبال، يقرأ كل اتصالٍ قارئٌ واحد يعالج الطلبات بالترتيب بصرامة، عادةً بتسليمها إلى [طابور التحديث الأحادي](../طابور-التحديث-الأحادي/). وتعود الاستجابات على الاتصال نفسه، بالترتيب نفسه.

حين ينكسر الاتصال، تُخفق القناة كل طلب معلق، وتفتح اتصالًا جديدًا، وتدع البروتوكول الأعلى يقرر ما يُعاد إرساله. ويجب أن يتحمل ذلك البروتوكول التكرارات، لأن طلبًا ربما عولج مع أن استجابته ضاعت. وفي [السجل المنسوخ](../السجل-المنسوخ/)، يفعل فحص فهرس السجل لدى التابع ذلك طبيعيًا؛ وفي أماكن أخرى، يفعله [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/).

المشاركون:

- **القناة**: تملك مقبسًا واحدًا لكل قرين، وتؤطر الطلبات وتكتبها بالترتيب، وتطابق الاستجابات، وتعالج إعادات الاتصال.
- **التأطير**: بادئة طول أو فاصل يحوّل تدفق بايتات TCP إلى رسائل منفصلة.
- **معرّفات الربط**: تتيح للاستجابات إيجاد مستدعيها، وتجعل كشف الاستجابة الضائعة أو غير المطابقة ممكنًا.
- **حلقة المستقبِل**: تقرأ الأطر من الاتصال وتعالجها تتابعيًا.
- **سياسة إعادة المحاولة**: ما تفعله الطبقة العليا بالطلبات التي أخفقت حين انكسر الاتصال.

## البنية

```mermaid
sequenceDiagram
    participant L as Leader channel
    participant S as TCP connection
    participant F as Follower reader
    participant Q as Singular update queue
    L->>S: frame #1 append(101)
    L->>S: frame #2 append(102)
    L->>S: frame #3 heartbeat(commit=102)
    S->>F: #1, #2, #3 in send order
    F->>Q: handle #1, then #2, then #3
    Q-->>F: results in order
    F-->>L: responses #1, #2, #3 on the same connection
```

يكتب المرسِل ثلاثة أطر دون انتظار الاستجابات. ويسلّمها TCP بالترتيب، ويعالجها التابع واحدًا تلو الآخر، فلا يمكن أبدًا أن تُطبَّق نبضة القلب التي تقدّم فهرس التثبيت قبل الإلحاقات التي تغطيها.

## مثال

المثال قناة جانب العميل لـNode.js باستخدام الوحدة المدمجة `net`. تؤطر رسائل JSON ببادئة طول من 4 بايتات، وتحافظ على ترتيب الإرسال عبر إعادة اتصال، وتعامل الطلب الذي انتهت مهلته كقناة مكسورة، لأن الاستجابة المفقودة على تدفق مرتب تعني أنك لم تعد تستطيع الوثوق بما يليها.

```typescript
import { createConnection, type Socket } from "node:net";

interface Frame<T = unknown> { id: number; type: string; body: T }

export class ChannelBrokenError extends Error {
  constructor(reason: string) {
    super(`channel broken: ${reason}`);
    this.name = "ChannelBrokenError";
  }
}

interface Pending {
  resolve: (body: unknown) => void;
  reject: (error: Error) => void;
  timer: NodeJS.Timeout;
}

export class SingleSocketChannel {
  private socket?: Socket;
  private connecting?: Promise<Socket>;
  private readonly pending = new Map<number, Pending>();
  private nextId = 1;
  private buffered = Buffer.alloc(0);

  constructor(
    private readonly host: string,
    private readonly port: number,
    private readonly requestTimeoutMs = 5_000,
  ) {}

  async send<Res>(type: string, body: unknown): Promise<Res> {
    // Ids are assigned before any await, so they reflect call order.
    const id = this.nextId++;
    const socket = await this.connect(); // awaiting one shared promise resumes callers in call order
    return new Promise<Res>((resolve, reject) => {
      const timer = setTimeout(() => this.break(`request ${id} timed out`), this.requestTimeoutMs);
      this.pending.set(id, { resolve: resolve as (b: unknown) => void, reject, timer });
      const payload = Buffer.from(JSON.stringify({ id, type, body } satisfies Frame));
      const header = Buffer.alloc(4);
      header.writeUInt32BE(payload.length);
      socket.write(Buffer.concat([header, payload]));
    });
  }

  close(): void {
    this.break("closed by caller");
  }

  private connect(): Promise<Socket> {
    if (this.socket && !this.socket.destroyed) return Promise.resolve(this.socket);
    this.connecting ??= new Promise<Socket>((resolve, reject) => {
      const socket = createConnection({ host: this.host, port: this.port });
      socket.setNoDelay(true); // small frames should not wait for Nagle's algorithm
      socket.setKeepAlive(true, 10_000);
      socket.once("connect", () => {
        this.socket = socket;
        this.connecting = undefined;
        resolve(socket);
      });
      socket.on("data", (chunk) => this.onData(chunk));
      socket.on("error", (err) => {
        this.connecting = undefined;
        reject(new ChannelBrokenError(err.message));
        this.break(err.message);
      });
      socket.on("close", () => this.break("connection closed"));
    });
    return this.connecting;
  }

  private onData(chunk: Buffer): void {
    this.buffered = Buffer.concat([this.buffered, chunk]);
    while (this.buffered.length >= 4) {
      const length = this.buffered.readUInt32BE(0);
      if (this.buffered.length < 4 + length) return;
      const frame = JSON.parse(this.buffered.subarray(4, 4 + length).toString("utf8")) as Frame;
      this.buffered = this.buffered.subarray(4 + length);
      const waiter = this.pending.get(frame.id);
      if (!waiter) continue; // late reply to a request we already failed
      clearTimeout(waiter.timer);
      this.pending.delete(frame.id);
      waiter.resolve(frame.body);
    }
  }

  // Fail everything in flight; the next send opens a fresh connection.
  private break(reason: string): void {
    const socket = this.socket;
    this.socket = undefined;
    this.buffered = Buffer.alloc(0);
    socket?.destroy();
    for (const [id, waiter] of this.pending) {
      clearTimeout(waiter.timer);
      waiter.reject(new ChannelBrokenError(reason));
      this.pending.delete(id);
    }
  }
}
```

يحتفظ القائد بقناة واحدة لكل تابع طوال فترته ويرسل الإلحاقات ونبضات القلب عبرها. وحين تنكسر القناة، لا يخمّن القائد ما طُبّق؛ بل يدع رد التابع على الإلحاق التالي يخبره من أين يستأنف.

```typescript
interface AppendEntries { term: number; prevIndex: number; prevTerm: number; entries: unknown[]; leaderCommit: number }
interface AppendResult { term: number; success: boolean; matchIndex: number }

const followers = new Map([
  ["meta-2", new SingleSocketChannel("meta-2.internal", 7_400)],
  ["meta-3", new SingleSocketChannel("meta-3.internal", 7_400)],
]);

async function replicate(follower: string, request: AppendEntries): Promise<AppendResult | undefined> {
  try {
    return await followers.get(follower)!.send<AppendResult>("append", request);
  } catch (error) {
    if (error instanceof ChannelBrokenError) return undefined; // retry on the next heartbeat tick
    throw error;
  }
}
```

جانب الاستقبال مهم بالقدر نفسه. يجب معالجة أطر كل اتصال واحدًا تلو الآخر، مثلًا بسلسلة المعالجات على وعد لكل اتصال (`queue = queue.then(() => handle(frame))`) أو بدفعها إلى طابور تحديث أحادي الخيط. فمعالجة الأطر من اتصال واحد بتزامن ستُضيّع الترتيب الذي توجد القناة لتوفيره.

## متى تستخدمه

- حين يرسل قائد إدخالات السجل، أو نبضات القلب، أو تغييرات الحالة إلى التابعين، وستكون معالجتها خارج الترتيب خاطئة أو مُهدِرة.
- حين تحتاج جلسة عميل تطبيق طلباتها بالترتيب الذي أصدرتها به، كما في ضمانات ترتيب العميل بمبدأ الداخل أولًا يخرج أولًا ([FIFO](https://en.wikipedia.org/wiki/FIFO_(computing_and_electronics))).
- حين يتبادل خادمان تدفقًا ثابتًا من الرسائل، فيوزّع اتصال دائم كلفة المصافحة.
- حين تريد الترتيب وإعادة الإرسال على مستوى النقل بدلًا من صيانة أرقام تسلسلية ومخازن إعادة ترتيب بنفسك.

## متى لا تستخدمه

- حين تكون الطلبات مستقلة والترتيب غير مهم. فـ[مجمّع الاتصالات](../مجمّع-الاتصالات/) أو عدة اتصالات تعطي توازيًا أكثر وتتجنب حجب رأس الصف.
- حين يجب ألا يؤخر طلب بطيء واحد الآخرين. فالترتيب على تدفق واحد يعني أن كل طلب لاحق ينتظر.
- حين تكون الحركة نادرة ومتقطعة. فإبقاء اتصال مفتوح بين كل زوج من الخوادم في شبكة كبيرة يكلف واصفات ملفات وحركة إبقاء على الاتصال لفائدة قليلة.
- حين تحتاج ترتيبًا عبر عدة مرسِلين. فمقبس واحد يرتّب طلبات مرسِل واحد؛ والترتيب العام يحتاج [السجل المنسوخ](../السجل-المنسوخ/) أو وسيطًا.
- حين يعبر المسار وكلاء أو موازنات حمل قد توجّه كل طلب إلى خلفية مختلفة أو تعيد استخدام الاتصالات عبر العملاء.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يأتي الترتيب وإعادة الإرسال من TCP مجانًا | حجب رأس الصف: طلب بطيء واحد يؤخر كل ما يليه |
| لا مصافحة لكل طلب؛ تأخير منخفض للحركة الثابتة | قد لا يستخدم اتصال واحد كل عرض النطاق أو الأنوية المتاحة |
| استدلال بسيط: ترتيب الإرسال يساوي ترتيب المعالجة | بعد الانكسار، لا يستطيع المرسِل معرفة أي الطلبات عولجت |
| ملاءمة طبيعية لمستقبِل أحادي الخيط | يعتمد كشف إخفاق الاتصال على المهل ورسائل الإبقاء على الاتصال |
| مقابس أقل من مجمع لكل قرين | علة تعالج الأطر بتزامن تكسر الترتيب بصمت |

التوتر المحوري بين الترتيب والتوازي. اتصال واحد، يُقرأ تتابعيًا، يجعل الترتيب تافهًا ورخيصًا، لكنه يسلسل كل شيء بين خادمين. وتحتفظ أغلب الأنظمة بالقناة الواحدة وتستعيد الإنتاجية بالإرسال دون انتظار كل استجابة ([خط أنابيب الطلبات](../خط-أنابيب-الطلبات/)) وبحزم طلبات صغيرة كثيرة في إطار واحد ([دفعة الطلبات](../دفعة-الطلبات/))، بدلًا من نشر الطلبات عبر الاتصالات وفقدان الترتيب.

## ملاحظات التنفيذ

- **أطّر صراحة.** TCP تدفق بايتات، لا تدفق رسائل. وبادئة الطول الأبسط؛ واحصر الحد الأقصى لحجم الإطار حتى لا يستطيع طول تالف استنزاف الذاكرة.
- **عطّل Nagle للأطر الصغيرة الحساسة للتأخير.** تؤخر [خوارزمية Nagle](https://en.wikipedia.org/wiki/Nagle%27s_algorithm) الكتابات الصغيرة؛ و`setNoDelay(true)` يوقفها.
- **اكسر القناة عند انتهاء المهلة.** إن فُقدت استجابة واحدة، فكل ما بعدها مشكوك فيه. وإغلاق الاتصال والبدء من جديد أبسط وأأمن من القفز إلى الأمام.
- **اجعل البروتوكول الأعلى متساوي القوى.** الطلبات قيد النقل أثناء الانكسار ربما طُبّقت أو لا. وتتيح فهارس السجل، أو الأرقام التسلسلية، أو مفاتيح تساوي القوى للمستقبِل تجاهل التكرارات.
- **استخدم رسائل [نبضة القلب](../نبضة-القلب/).** قد يكون اتصال TCP خامل ميتًا لدقائق قبل أن يلاحظ نظام التشغيل؛ ونبضات قلب التطبيق على القناة نفسها تكشف ذلك سريعًا وتمنع الأجهزة الوسيطة من إسقاطه.
- **اقرنها بالضغط العكسي.** حدّ عدد الطلبات المعلقة حتى لا يجعل مستقبِل بطيء المرسِلَ يخزّن بيانات بلا حد.
- **البروتوكولات المتعددة الإرسال اختيار مختلف.** يشغّل HTTP/2 وQUIC تدفقات مستقلة كثيرة على اتصال واحد؛ ويصمد الترتيب داخل تدفق، لا عبر التدفقات، ويتجنب QUIC عمدًا حجب رأس الصف عبر التدفقات.

## استخدامات معروفة

- يتحدث عملاء Apache ZooKeeper مع خادم عبر اتصال TCP واحد لكل جلسة، ما يدعم ضمان ترتيب العميل FIFO في ZooKeeper.
- يحتفظ منتجو Apache Kafka باتصال واحد لكل وسيط؛ ويعتمد الترتيب لكل قسم على حد الطلبات قيد النقل على ذلك الاتصال (`max.in.flight.requests.per.connection`) أو تفعيل المنتج متساوي القوى.
- ترسل تنفيذات Raft مثل etcd الرسائل إلى كل قرين عبر اتصالات بث طويلة العمر.
- يصف Unmesh Joshi النمط، مع ZooKeeper وKafka بين أمثلته، في *Patterns of Distributed Systems*.

## أنماط ذات صلة

- [خط أنابيب الطلبات](../خط-أنابيب-الطلبات/): يرسل عدة طلبات على القناة دون انتظار كل استجابة، مستعيدًا الإنتاجية.
- [دفعة الطلبات](../دفعة-الطلبات/): يجمع طلبات صغيرة كثيرة في إطار واحد على القناة.
- [طابور التحديث الأحادي](../طابور-التحديث-الأحادي/): يعالج الطلبات من القناة واحدًا تلو الآخر على المستقبِل.
- [القائد والأتباع](../القائد-والأتباع/): الإطار الأكثر شيوعًا، بقناة واحدة من القائد إلى كل تابع.
- [السجل المنسوخ](../السجل-المنسوخ/): يعتمد على التسليم المرتب للإلحاقات ويستخدم فهارس السجل للتعافي بعد الانكسار.
- [نبضة القلب](../نبضة-القلب/): تُرسل على القناة نفسها لكشف الاتصالات الميتة والأقران الموتى.
- [مجمّع الاتصالات](../مجمّع-الاتصالات/): الاختيار المعاكس، اتصالات كثيرة قابلة للتبادل لطلبات مستقلة بلا ترتيب.
- [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/): يجعل إعادة الإرسال بعد قناة مكسورة آمنة.

## المراجع وقراءات إضافية

- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. يتضمن نمط Single-Socket Channel. <https://martinfowler.com/articles/patterns-of-distributed-systems/single-socket-channel.html>
- Wesley Eddy (محرر)، «Transmission Control Protocol (TCP)»، RFC 9293، IETF، 2022. <https://www.rfc-editor.org/rfc/rfc9293>
- Patrick Hunt وMahadev Konar وFlavio P. Junqueira وBenjamin Reed، «ZooKeeper: Wait-free Coordination for Internet-scale Systems»، *USENIX Annual Technical Conference*، 2010. <https://www.usenix.org/conference/usenix-atc-10/zookeeper-wait-free-coordination-internet-scale-systems>
- توثيق Apache Kafka، تهيئة المنتج. <https://kafka.apache.org/documentation/>
- Diego Ongaro وJohn Ousterhout، «In Search of an Understandable Consensus Algorithm»، *USENIX Annual Technical Conference*، 2014. <https://raft.github.io/raft.pdf>
- Jana Iyengar وMartin Thomson (محرران)، «QUIC: A UDP-Based Multiplexed and Secure Transport»، RFC 9000، IETF، 2021. <https://www.rfc-editor.org/rfc/rfc9000>
- ويكيبيديا، «Head-of-line blocking». <https://en.wikipedia.org/wiki/Head-of-line_blocking>
