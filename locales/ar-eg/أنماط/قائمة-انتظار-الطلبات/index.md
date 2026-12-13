---
title: قائمة انتظار الطلبات
slug: قائمة-انتظار-الطلبات
category: distributed-systems
kind: pattern
summary: أوقف طلب عميل مع الشرط الذي ينتظره، وأكمله لاحقًا حين تحقق الاستجابات من العقد الأخرى ذلك الشرط أو تنتهي مهلة.
aliases:
  - قائمة انتظار الطلبات
  - المطهر
  - جدول الطلبات المعلقة
  - Request Waiting List
  - Purgatory
  - Pending request table
tags:
  - distributed-systems
  - replication
  - asynchronous-processing
  - consensus
related:
  - النصاب
  - علامة-الحد-الأعلى
  - السجل-المنسوخ
  - القائد-والأتباع
  - طابور-التحديث-الأحادي
  - خط-أنابيب-الطلبات
  - معرّف-الارتباط
  - المهلة
---
# قائمة انتظار الطلبات

## ملخص

تحتفظ قائمة انتظار الطلبات بطلبات العملاء التي لا يمكن الإجابة عليها بعد لأن الإجابة تعتمد على عقد أخرى. يسجل كل مدخل المفتاح الذي ينتظره، ورد النداء الذي يجيب العميل، وموعدًا نهائيًا. وحين تصل إقرارات التابعين أو أحداث أخرى، يفحص الخادم أي المدخلات تحققت الآن ويُكملها؛ وتُخفق جولة دورية تلك التي انتظرت طويلًا. ولا يُحجب خيط الخادم الذي عالج الطلب أبدًا.

## أسماء أخرى

المطهر (Purgatory، الاسم الذي يستخدمه Apache Kafka)، وجدول الطلبات المعلقة (pending request table)، والعمليات المؤجلة (delayed operations).

## الغرض

تمكين خادم من الاستجابة لعميل فقط بعد أن تتصرف عقد أخرى كافية بناءً على الطلب، دون ربط خيط أو طابور التحديث أثناء الانتظار، ودون فقدان تتبع الطلبات التي لن تتحقق أبدًا.

## المشكلة

يخزّن عنقود من ثلاث عقد طلبات العملاء. تذهب الكتابات إلى القائد، الذي يُلحقها بسجله وينسخها إلى تابعين. والطلب آمن، ويجوز الإقرار به، فقط حالما تملكه أغلبية ([النصاب](../النصاب/)) من العقد. فيجب أن يمسك القائد باستجابة كل عميل حتى يؤكد تابع واحد على الأقل الإدخال.

يفعل التنفيذ الأول الشيء البديهي. يُلحق معالج الطلب الإدخال، ويرسله إلى التابعين، وينتظر الإقرارات قبل الرد. وعلى خادم بخيط لكل طلب، تمسك كل كتابة الآن بخيط طوال رحلة نسخ ذهابًا وإيابًا كاملة، وتحت الحمل يجف مجمع الخيوط. وعلى حلقة أحداث أو [طابور التحديث الأحادي](../طابور-التحديث-الأحادي/)، الأمر أسوأ: بينما ينتظر المعالج التابعين، لا يستطيع الطابور تطبيق الكتابة التالية، فتنهار الإنتاجية إلى كتابة واحدة لكل رحلة ذهاب وإياب ويصبح الإرسال المتتابع بلا معنى.

وهناك مشكلة ثانية. يُقرّ التابعون بمواضع في السجل، لا بطلبات عملاء منفردة. وإقرار واحد يقول «لديّ كل شيء حتى الفهرس 1,042» يحقق كل عميل إدخاله عند ذلك الفهرس أو تحته، ربما مئات منهم. والتابع المنهار لن يُقرّ بشيء أبدًا، فيحتاج القائد طريقة للتوقف عن الانتظار.

## السياق والقوى المؤثرة

- **تعتمد الاستجابات على عقد أخرى.** لا يستطيع الخادم الإجابة حتى ينسخ نصاب كتابة، أو حتى تبلغ البيانات موضعًا ما.
- **الخيوط والطوابير ثمينة.** حجب خيط أو عامل التحديث الوحيد لكل طلب معلق يدمر الإنتاجية.
- **حدث واحد قد يحقق طلبات كثيرة.** الإقرارات تراكمية، فيجب أن يمسح منطق الإكمال بالمفتاح، لا أن يبحث عن طلب واحد.
- **بعض الطلبات لا تكتمل أبدًا.** تنهار العقد وتحدث الانقسامات. ويحتاج كل طلب معلق موعدًا نهائيًا.
- **قد يعيد العملاء المحاولة.** العميل الذي انتهت مهلته قد يعيد الإرسال، فيجب أن تكون الكتابة الأساسية آمنة التطبيق مرتين أو مزالة التكرار.
- **قد تتغير القيادة.** القائد الذي يتنحى يجب أن يُخفق طلباته المعلقة، لأنه لم يعد يستطيع تحقيقها.

## الحل

قسّم معالجة الطلب إلى مرحلتين. في المرحلة الأولى، يؤدي الخادم عمله المحلي (الإلحاق بالسجل، والإرسال إلى التابعين) ثم، بدلًا من الانتظار، يضيف مدخلًا إلى قائمة الانتظار ويرجع. وفي المرحلة الثانية، التي تعمل كلما وصل حدث ذو صلة، يطلب الخادم من قائمة الانتظار إكمال كل مدخل تحقق شرطه الآن.

المشاركون:

- **قائمة الانتظار**: مجموعة من المدخلات المعلقة، مفهرسة بما تنتظره، مثل فهرس سجل.
- **المدخل**: المفتاح، ورد نداء أو وعد لإكمال طلب العميل، ووقت إنشائه، وموعده النهائي.
- **شرط الإكمال**: يقرر إن كان مدخل يستطيع الاكتمال. ولكتابات النصاب، هو «بلغ الفهرس المُقرّ من النصاب ([علامة الحد الأعلى](../علامة-الحد-الأعلى/)) فهرسي».
- **مصدر الأحداث**: إقرارات التابعين، أو تقدم النسخ، أو وصول بيانات جديدة.
- **كانس الانتهاء**: يُخفق دوريًا المدخلات التي مر موعدها النهائي، حتى لا تنمو القائمة بلا حد.

لأن المدخلات مفهرسة بقيمة مرتبة مثل فهرس سجل، يكون الإكمال مسحًا: أزل كل مدخل مفتاحه عند العلامة العليا الجديدة أو تحتها. ويخبر اتصال العميل، أو [معرّف الارتباط](../معرّف-الارتباط/) على [خط أنابيب الطلبات](../خط-أنابيب-الطلبات/)، ردَّ النداء أين يرسل الاستجابة.

## البنية

```mermaid
sequenceDiagram
    participant C as Client
    participant L as Leader
    participant W as Waiting list
    participant F1 as Follower 1
    participant F2 as Follower 2
    C->>L: write order (entry at index 7)
    L->>L: append to local log
    L->>F1: replicate up to 7
    L->>F2: replicate up to 7
    L->>W: park request, key 7, deadline now + 2 s
    Note over L: handler returns, leader serves other requests
    F1-->>L: acknowledged up to 7
    L->>L: quorum index advances to 7
    L->>W: complete all keys up to 7
    W-->>C: write acknowledged
```

يؤدي القائد عمله المحلي ويوقف الطلب. وحين يصل إقرار التابع 1، يعيد القائد حساب الفهرس الذي تحمله أغلبية. فعقدتان من ثلاث تملكان الآن الفهرس 7، فيطلب القائد من قائمة الانتظار إكمال كل شيء عند 7 أو تحته، ما يجيب هذا العميل وأي آخرين موقوفين عند فهارس أدنى. وإقرار التابع 2، حين يأتي، لا يبقى له شيء ليكمله.

## مثال

قائمة الانتظار أدناه مفهرسة بفهرس السجل. تُكمل المدخلات بترتيب الفهارس، وتُخفق المنتهية من مؤقت، وتستطيع إخفاق كل شيء دفعة واحدة حين تفقد العقدة القيادة.

```typescript
export class RequestTimeoutError extends Error {
  constructor(public readonly key: number) {
    super(`request waiting for index ${key} timed out`);
    this.name = "RequestTimeoutError";
  }
}

interface WaitingEntry<T> {
  key: number;
  deadline: number;
  resolve: (value: T) => void;
  reject: (error: Error) => void;
}

export class RequestWaitingList<T> {
  // Sorted by key; appends are usually in key order because log indexes grow.
  private entries: WaitingEntry<T>[] = [];
  private readonly sweeper: ReturnType<typeof setInterval>;

  constructor(
    private readonly timeoutMs: number,
    sweepIntervalMs = 100,
    private readonly now: () => number = Date.now,
  ) {
    this.sweeper = setInterval(() => this.expire(), sweepIntervalMs);
  }

  wait(key: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const entry = { key, deadline: this.now() + this.timeoutMs, resolve, reject };
      const last = this.entries.at(-1);
      if (!last || last.key <= key) {
        this.entries.push(entry);
      } else {
        const at = this.entries.findIndex((e) => e.key > key);
        this.entries.splice(at, 0, entry);
      }
    });
  }

  completeUpTo(key: number, valueFor: (entryKey: number) => T): number {
    let count = 0;
    while (this.entries.length > 0 && this.entries[0]!.key <= key) {
      const entry = this.entries.shift()!;
      entry.resolve(valueFor(entry.key));
      count++;
    }
    return count;
  }

  failAll(reason: Error): void {
    for (const entry of this.entries.splice(0)) entry.reject(reason);
  }

  get size(): number {
    return this.entries.length;
  }

  close(reason = new Error("waiting list closed")): void {
    clearInterval(this.sweeper);
    this.failAll(reason);
  }

  private expire(): void {
    const now = this.now();
    const kept: WaitingEntry<T>[] = [];
    for (const entry of this.entries) {
      if (entry.deadline <= now) entry.reject(new RequestTimeoutError(entry.key));
      else kept.push(entry);
    }
    this.entries = kept;
  }
}
```

يستخدمها القائد للإقرار بكتابات الطلبات فقط حين تملكها أغلبية من العنقود.

```typescript
interface PlaceOrder { orderId: string; customerId: string; totalCents: number }
interface WriteAck { orderId: string; logIndex: number }

interface ReplicatedLog {
  append(command: PlaceOrder): number; // returns the new entry's index
  replicateToFollowers(): void;        // sends new entries, does not wait
}

export class OrderLeader {
  private readonly matchIndex = new Map<string, number>(); // follower id -> acknowledged index
  private readonly pending = new RequestWaitingList<number>(2_000);
  private highWaterMark = 0;

  constructor(
    private readonly log: ReplicatedLog,
    private readonly followerIds: string[],
  ) {}

  async placeOrder(command: PlaceOrder): Promise<WriteAck> {
    const index = this.log.append(command);
    this.log.replicateToFollowers();
    const committedIndex = await this.pending.wait(index); // parked, not blocking
    return { orderId: command.orderId, logIndex: committedIndex };
  }

  // Called by the network layer when a follower acknowledges replication.
  onFollowerAck(followerId: string, acknowledgedIndex: number, leaderLastIndex: number): void {
    this.matchIndex.set(followerId, Math.max(this.matchIndex.get(followerId) ?? 0, acknowledgedIndex));
    const indexes = [leaderLastIndex, ...this.followerIds.map((id) => this.matchIndex.get(id) ?? 0)]
      .sort((a, b) => b - a);
    const quorumIndex = indexes[Math.floor(indexes.length / 2)]!;
    if (quorumIndex > this.highWaterMark) {
      this.highWaterMark = quorumIndex;
      this.pending.completeUpTo(quorumIndex, (entryIndex) => entryIndex);
    }
  }

  stepDown(): void {
    this.pending.failAll(new Error("no longer leader; retry against the new leader"));
  }
}
```

مع ثلاث عقد، تحمل القائمة المرتبة ثلاثة فهارس والأوسط أعلى فهرس تملكه عقدتان على الأقل. وحين يتقدم، تكتمل كل كتابة موقوفة عنده أو تحته دفعة واحدة. والكتابة التي لا يجيب تابعوها أبدًا تخفق بـ`RequestTimeoutError` بعد ثانيتين؛ ويستطيع العميل إعادة المحاولة بمعرّف الطلب نفسه، الذي ينبغي أن يزيل معالج الطلبات تكراره.

## متى تستخدمه

- حين يجب أن يُقرّ قائد بالكتابات فقط بعد أن ينسخها نصاب من التابعين.
- حين يجب أن ينتظر طلب حتى تبلغ البيانات موضعًا ما، كما في جلب بالاستطلاع الطويل يرجع حين تصل سجلات جديدة أو يتراكم مقدار أدنى.
- حين ينسّق خادم طلبًا عبر عدة عقد أخرى ويجب أن يجمع ردودها قبل الإجابة، دون حجب خيط.
- حين يستخدم الخادم [طابور التحديث الأحادي](../طابور-التحديث-الأحادي/) أو حلقة أحداث، حيث سيعطّل الانتظار داخل المعالج كل عمل آخر.
- حين يُطلق الإكمال بأحداث تراكمية (فهرس أو إزاحة تتقدم) قد تحقق طلبات كثيرة دفعة واحدة.

## متى لا تستخدمه

- حين يستطيع الخادم الإجابة من الحالة المحلية فورًا. فلا تضيف قائمة الانتظار إلا مسك دفاتر.
- حين تأتي الاستجابات من استدعاء لاحق واحد يستطيع وقت تشغيلك انتظاره أصلًا دون حجب أي شيء، ولا يوجد إكمال تراكمي. فوعد عادي بـ[المهلة](../المهلة/) يكفي.
- حين ينبغي أن ينتظر العميل، لا الخادم، مثلًا للمهام التي تستغرق دقائق. فأرجع عنوان URL للحالة بدلًا من ذلك، كما في [الطلب والرد غير المتزامن](../الطلب-والرد-غير-المتزامن/).
- حين تحتاج جمع محتوى عدة ردود في رسالة واحدة في نظام مراسلة. فذلك [المُجمِّع](../المُجمِّع/) أو [التوزيع والتجميع](../التوزيع-والتجميع/)، اللذان يعملان على مستوى الرسائل لا داخل خادم.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا تُحجب خيوط الخادم وطابور التحديث أبدًا على عقد أخرى | حالة إضافية للإدارة: المدخلات، والمواعيد النهائية، والكانس |
| إقرار واحد يُكمل طلبات كثيرة بكفاءة | المهل ملتبسة: قد تُثبَّت الكتابة مع ذلك بعد أن يستسلم العميل |
| مكان طبيعي لفرض المواعيد النهائية وحد الذاكرة | يجب إخفاق كل المدخلات بشكل صحيح عند تغيير القيادة أو الإيقاف |
| يعمل مع الإرسال المتتابع، إذ تكتمل الطلبات بشكل مستقل عن الوصول | يحتاج المسح بالمفتاح بنية مرتبة؛ والقوائم الساذجة تكلف O(n) لكل إدراج |
| يجعل العمل المعلق قابلًا للرصد (الحجم، والعمر) للمراقبة | يجب أن يكون العملاء جاهزين لإعادة المحاولة، فيجب أن تكون الكتابات متساوية القوى |

التوتر المحوري بين الاستجابة واليقين. تتيح قائمة الانتظار للخادم مواصلة الخدمة أثناء الانتظار، ويمنع الموعد النهائي العملاء من الانتظار إلى الأبد، لكن انتهاء المهلة لا يعني «لم يُكتب». بل يعني «لم يُؤكَّد في الوقت». فقد يبلغ المدخل نصابًا بعد لحظة. صمّم لذلك الالتباس: أعطِ كل كتابة هوية متساوية القوى، ودع العملاء يعيدون المحاولة بأمان، ووثّق أن انتهاء المهلة يعني «نتيجة مجهولة»، لا «إخفاق».

## ملاحظات التنفيذ

- **اختيار المفتاح.** لكتابات النصاب، فهرس بفهرس السجل وأكمل بـ[علامة الحد الأعلى](../علامة-الحد-الأعلى/). ولطلبات القراءة بعد الكتابة أو الجلب، فهرس بالإزاحة. وللقراءات متعددة العقد، فهرس بمعرّف الطلب وعُدّ الردود لكل مدخل.
- **بنية البيانات.** فهارس السجل تنمو، فتكون الإلحاقات عادةً في النهاية ويُزيل الإكمال من المقدمة، وهو ما يعالجه طابور مزدوج الطرف بزمن ثابت. وللمفاتيح التعسفية، استخدم خريطة مرتبة أو طابور أولويات. ويستخدم Kafka عجلات توقيت هرمية لإدارة ملايين العمليات المؤجلة برخص.
- **الانتهاء.** امسح دوريًا بدلًا من إنشاء مؤقت لكل مدخل حين تكون القائمة كبيرة. وأبلغ عن العمر والحجم مقاييسَ؛ فالقائمة النامية كثيرًا ما تكون أول علامة على تأخر تابع.
- **تغييرات القيادة.** حين يتنحى قائد، أخفق كل مدخل معلق بخطأ يخبر العميل بإعادة المحاولة مقابل القائد الجديد، كما تفعل `stepDown` في المثال. وتساعد [ساعة الجيل](../ساعة-الجيل/) على كشف أن العقدة لم تعد قائدًا.
- **ترتيب الاستجابات.** على اتصال متتابع، قد تحتاج الاستجابات الخروج بترتيب الطلبات. فإن اكتملت المدخلات خارج الترتيب، خزّن الاستجابات مؤقتًا لكل اتصال حتى تكتمل السابقة.
- **الاختبار.** احقن ساعة. وتحقق من أن الإقرارات تُكمل المدخلات الصحيحة بالضبط، وأن المدخلات المنتهية ترفض، وأن `failAll` تترك القائمة فارغة.

## استخدامات معروفة

- توقف وسطاء Apache Kafka طلبات الإنتاج بـ`acks=all` وطلبات الجلب بحد أدنى من البايتات في «المطهر» حتى يمكن تحقيقها أو تنتهي مهلتها.
- تمسك الأنظمة القائمة على Raft مثل etcd باقتراحات العملاء حتى يُثبَّت الإدخال المقابل، ثم تستجيب.
- لا يستجيب قائد Apache ZooKeeper لكتابة عميل إلا بعد أن يُقرّ نصاب من التابعين بالاقتراح.

## أنماط ذات صلة

- [النصاب](../النصاب/): يعرّف كم إقرارًا يُكمل طلبًا.
- [علامة الحد الأعلى](../علامة-الحد-الأعلى/): الفهرس الذي، حين يتقدم، يُكمل الكتابات المنتظرة.
- [السجل المنسوخ](../السجل-المنسوخ/) و[القائد والأتباع](../القائد-والأتباع/): الإطار المعتاد لانتظار النسخ.
- [طابور التحديث الأحادي](../طابور-التحديث-الأحادي/): يواصل المعالجة بينما تنتظر الطلبات في القائمة.
- [خط أنابيب الطلبات](../خط-أنابيب-الطلبات/): طلبات كثيرة لكل اتصال، يُكمل كلًّا منها قائمةُ الانتظار حين يجهز.
- [معرّف الارتباط](../معرّف-الارتباط/): يوجّه الاستجابة النهائية إلى المستدعي الصحيح.
- [المهلة](../المهلة/): يحتاج كل مدخل منتظر واحدة.

## المراجع وقراءات إضافية

- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi، «Request Waiting List»، martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/request-waiting-list.html>
- Yasuhiro Matsuda، «Apache Kafka, Purgatory, and Hierarchical Timing Wheels»، مدونة Confluent، 2015. <https://www.confluent.io/blog/apache-kafka-purgatory-hierarchical-timing-wheels/>
- Diego Ongaro وJohn Ousterhout، «In Search of an Understandable Consensus Algorithm»، USENIX Annual Technical Conference، 2014. <https://raft.github.io/raft.pdf>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017. <https://dataintensive.net/>
- توثيق Apache Kafka، تهيئة `acks` للمنتج و`fetch.min.bytes` للمستهلك. <https://kafka.apache.org/documentation/>
- George Varghese وTony Lauck، «Hashed and Hierarchical Timing Wheels: Data Structures for the Efficient Implementation of a Timer Facility»، ACM Symposium on Operating Systems Principles، 1987.
- ويكيبيديا، «Quorum (distributed computing)». <https://en.wikipedia.org/wiki/Quorum_(distributed_computing)>
