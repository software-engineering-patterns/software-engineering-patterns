---
title: علامة الحد الأعلى
slug: علامة-الحد-الأعلى
category: distributed-systems
kind: pattern
summary: تتبّع أعلى فهرس سجل خزّنه نصاب من النسخ المتماثلة، ولا تعامل كمثبت ومرئي إلا الإدخالات حتى ذلك الفهرس.
aliases:
  - العلامة العليا
  - فهرس التثبيت
  - علامة المد المرتفع
  - High-Water Mark
  - Commit Index
  - High Watermark
tags:
  - replication
  - consistency
  - consensus
  - distributed-systems
related:
  - السجل-المنسوخ
  - النصاب
  - القائد-والأتباع
  - علامة-الحد-الأدنى
  - سجل-الكتابة-المسبقة
  - ساعة-الجيل
  - القراءة-من-الأتباع
  - قائمة-انتظار-الطلبات
---
# علامة الحد الأعلى

## ملخص

في سجل منسوخ، يُلحق القائد الإدخالات محليًا قبل أن يملكها التابعون. والعلامة العليا فهرس آخر إدخال خزّنه [نصاب](https://en.wikipedia.org/wiki/Quorum_(distributed_computing)) من النسخ المتماثلة بشكل دائم. والإدخالات عند العلامة أو تحتها مثبتة: تنجو من فقدان أي أقلية من العقد، فيمكن تطبيقها، والإقرار بها للعملاء، وإظهارها للقرّاء. والإدخالات فوقها لا تزال مؤقتة.

## أسماء أخرى

فهرس التثبيت (Commit Index، المصطلح في Raft)، وعلامة المد المرتفع (High Watermark، المصطلح في Apache Kafka)، ونقطة تثبيت الأغلبية في بعض قواعد البيانات. ولا تخلطها بعتبة حجم المخزن المؤقت المسماة `highWaterMark` في تدفقات Node.js، وهي عن الضغط العكسي، لا النسخ.

## الغرض

رسم خط واضح في سجل منسوخ بين الآمن وغير الآمن، حتى لا يتصرف أحد، عميلًا أو نسخة متماثلة، بناءً على إدخال قد يمحوه إخفاق قائد.

## المشكلة

خذ عنقود دفتر من ثلاث عقد. يتلقى القائد «أضف 500 دولار إلى الحساب 42»، ويُلحقه بـ[سجل الكتابة المسبقة](../سجل-الكتابة-المسبقة/) الخاص به إدخالًا رقم 108، ويبدأ إرساله إلى التابعين. ويطلب قارئ من القائد رصيد الحساب 42. فلدى القائد الإدخال 108 في سجله، فيُغرى بتضمين الـ500 دولار.

الآن يُسحب كابل شبكة القائد قبل أن يتلقى أي تابع الإدخال 108. فينتخب التابعون قائدًا جديدًا لم يسمع قط بالإضافة. ويكون القارئ قد رأى مسبقًا 500 دولار لم تعد موجودة في أي مكان يستطيع العنقود الوصول إليه. وإن كان القارئ شاشة دفع سمحت للعميل بإنفاق ذلك المال، فلديك الآن خسارة حقيقية.

وتظهر المسألة نفسها على التابعين. التابع الذي تلقى الإدخالات من 106 إلى 110 من القائد القديم لا يستطيع معرفة أيها سيحتفظ به العنقود ككل. فإن طبّقها كلها على حالته وخدم القراءات، قد يكشف إدخالات يكتب القائد الجديد فوقها لاحقًا.

تحتاج قاعدة تستطيع كل عقدة تطبيقها محليًا: حتى هذا الفهرس السجل نهائي، وبعده ينبغي ألا يكون شيء مرئيًا.

## السياق والقوى المؤثرة

- **النسخ ليس لحظيًا.** توجد دائمًا نافذة يملك فيها القائد إدخالات يفتقدها التابعون.
- **قد تخفق أي أقلية.** الإدخال المخزن على أغلبية سيكون حاضرًا على عقدة واحدة على الأقل من أي أغلبية مستقبلية، فسيملكه قائد جديد منتخب بشكل صحيح. والإدخال على أقلية بلا ضمان كهذا.
- **يريد العملاء إقرارات سريعة.** انتظار كل نسخة متماثلة سيجعل أبطأ عقدة تحدد التأخير؛ وانتظار أغلبية الحد الأدنى الذي يضمن الأمان.
- **يتأخر التابعون بالتصميم.** يعرفون بالتثبيت بعد القائد، عادةً في رسالة النسخ أو نبضة القلب التالية.
- **يتغير القادة.** قد يحمل قائد جديد إدخالات من قائد سابق حالة تثبيتها مجهولة، ويجب ألا يعدّ النسخ المتماثلة لتلك الإدخالات بسذاجة.

## الحل

يتتبع القائد، لكل تابع، أعلى فهرس سجل أقرّ به ذلك التابع (فهرس تطابقه). وبعد كل إقرار، يحسب أعلى فهرس حاضر على أغلبية من العقد، عادًّا نفسه. وذلك الفهرس، إن كان أعلى من العلامة الحالية، يصبح العلامة العليا الجديدة.

ثم يقوم القائد بما يلي:

- يطبّق الإدخالات المثبتة على آلة حالته، بالترتيب؛
- يُكمل طلبات العملاء المنتظرة لتلك الإدخالات ([قائمة انتظار الطلبات](../قائمة-انتظار-الطلبات/))؛
- يضمّن العلامة العليا الحالية في كل طلب نسخ ونبضة قلب إلى التابعين.

يطبّق كل تابع الإدخالات فقط حتى العلامة العليا التي تلقاها آخر مرة، ويخدم القراءات (إن خدم أيًّا منها) فقط من تلك الحالة المطبّقة.

قاعدتان تُبقيان العلامة آمنة:

- **لا تتحرك إلى الخلف أبدًا.** حالما يُثبَّت إدخال يبقى مثبتًا.
- **لا يقدّمها القائد إلا بعدّ إدخالات من فترته.** في Raft، لا يعلن قائد جديد إدخالًا قديمًا مثبتًا لمجرد أن أغلبية تحمله الآن؛ بل يثبّت إدخالًا من جيله، ما يثبّت ضمنيًا كل ما قبله. وهنا يكسب [ساعة الجيل](../ساعة-الجيل/) أجره.

المشاركون متتبع النسخ لدى القائد (فهارس التطابق والعلامة)، وقائمة انتظار طلبات العملاء المعلقة، والتابعون الذين يخزّنون الإدخالات ويعرفون العلامة، وآلات الحالة على كل عقدة التي لا تطبّق إلا الإدخالات المثبتة.

## البنية

```mermaid
sequenceDiagram
    participant C as Client
    participant L as Leader
    participant F1 as Follower 1
    participant F2 as Follower 2
    C->>L: credit acc-42 $500
    L->>L: append entry 108
    par replicate
      L->>F1: append 108 (high-water mark 107)
      L->>F2: append 108 (high-water mark 107)
    end
    F1-->>L: ack, match index 108
    L->>L: 108 is on 2 of 3 nodes: high-water mark = 108
    L->>L: apply 108
    L-->>C: committed
    L->>F1: heartbeat (high-water mark 108)
    L->>F2: heartbeat (high-water mark 108)
    F1->>F1: apply up to 108
```

مع ثلاث عقد، القائد مع تابع واحد أغلبية. فبمجرد أن يُقرّ التابع 1 بالإدخال 108، يستطيع القائد رفع العلامة، وتطبيق الإدخال، والإجابة على العميل، دون انتظار التابع 2 الأبطأ. ويعرف التابعون العلامة الجديدة في الرسالة التالية ويطبّقون حتى عندها.

## مثال

يعمل المتتبع أدناه داخل قائد عنقود دفتر. يحسب العلامة من فهارس التطابق، ويرفض التثبيت بعدّ إدخالات من جيل سابق، ويحل طلبات العملاء المنتظرة حالما تُثبَّت إدخالاتها.

```typescript
export class CommitTimeoutError extends Error {
  constructor(readonly index: number) {
    super("Entry " + index + " was not committed in time");
    this.name = "CommitTimeoutError";
  }
}

interface Waiter {
  index: number;
  resolve: () => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class HighWaterMarkTracker {
  private highWaterMark = 0;
  private readonly matchIndex = new Map<string, number>();
  private waiters: Waiter[] = [];

  constructor(
    private readonly followerIds: readonly string[],
    private readonly currentGeneration: number,
    private readonly generationOf: (index: number) => number,
    private readonly onCommit: (upTo: number) => void,
  ) {
    for (const id of followerIds) this.matchIndex.set(id, 0);
  }

  get current(): number {
    return this.highWaterMark;
  }

  /** Called after the leader durably appends locally and after each follower ack. */
  update(leaderLastIndex: number, followerId?: string, followerMatchIndex?: number): void {
    if (followerId !== undefined && followerMatchIndex !== undefined) {
      const previous = this.matchIndex.get(followerId) ?? 0;
      this.matchIndex.set(followerId, Math.max(previous, followerMatchIndex));
    }

    const indexes = [leaderLastIndex, ...this.matchIndex.values()].sort((a, b) => b - a);
    const majority = Math.floor(indexes.length / 2) + 1;
    const candidate = indexes[majority - 1] ?? 0;

    if (candidate <= this.highWaterMark) return; // never move backward
    if (this.generationOf(candidate) !== this.currentGeneration) return; // see Raft section 5.4.2

    this.highWaterMark = candidate;
    this.onCommit(candidate);
    this.releaseWaiters();
  }

  waitForCommit(index: number, timeoutMs: number): Promise<void> {
    if (index <= this.highWaterMark) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const waiter: Waiter = {
        index,
        resolve,
        reject,
        timer: setTimeout(() => {
          this.waiters = this.waiters.filter((w) => w !== waiter);
          reject(new CommitTimeoutError(index));
        }, timeoutMs),
      };
      this.waiters.push(waiter);
    });
  }

  /** Fails all pending requests, for example when this node stops being leader. */
  abandon(reason: Error): void {
    for (const w of this.waiters) {
      clearTimeout(w.timer);
      w.reject(reason);
    }
    this.waiters = [];
  }

  private releaseWaiters(): void {
    const ready = this.waiters.filter((w) => w.index <= this.highWaterMark);
    this.waiters = this.waiters.filter((w) => w.index > this.highWaterMark);
    for (const w of ready) {
      clearTimeout(w.timer);
      w.resolve();
    }
  }
}
```

يصل القائد المتتبع بمسار كتابته واستجابات النسخ. ولاحظ أن العميل لا يُجاب إلا بعد التثبيت، وأن القراءات تُخدم من الحالة المطبّقة، التي لا تسبق العلامة أبدًا.

```typescript
interface LedgerEntry {
  index: number;
  generation: number;
  accountId: string;
  deltaCents: number;
}

declare function appendDurably(entry: LedgerEntry): Promise<void>;
declare function replicateToFollowers(entry: LedgerEntry, highWaterMark: number): void;

const GENERATION = 7;
const log: LedgerEntry[] = [];
const balances = new Map<string, number>();
let appliedIndex = 0;

const tracker = new HighWaterMarkTracker(
  ["ledger-2", "ledger-3"],
  GENERATION,
  (index) => log[index - 1]?.generation ?? -1,
  (upTo) => {
    for (; appliedIndex < upTo; appliedIndex++) {
      const entry = log[appliedIndex]!;
      balances.set(entry.accountId, (balances.get(entry.accountId) ?? 0) + entry.deltaCents);
    }
  },
);

export async function credit(accountId: string, deltaCents: number): Promise<number> {
  const entry: LedgerEntry = { index: log.length + 1, generation: GENERATION, accountId, deltaCents };
  log.push(entry);
  await appendDurably(entry);
  replicateToFollowers(entry, tracker.current);
  tracker.update(log.length);
  await tracker.waitForCommit(entry.index, 2_000);
  return balances.get(accountId) ?? 0;
}

// Called by the replication layer when a follower acknowledges.
export function onFollowerAck(followerId: string, matchIndex: number): void {
  tracker.update(log.length, followerId, matchIndex);
}

export function readBalance(accountId: string): number {
  return balances.get(accountId) ?? 0; // only committed entries are ever applied
}
```

إن فقد القائد موقعه قبل أن يصل الإدخال 108 إلى تابع، تنتهي مهلة `waitForCommit` أو ترفضه `abandon`، ويتلقى العميل خطأ بدلًا من «تم» زائفة. وينبغي حينها أن يعيد العميل المحاولة بمفتاح تساوي قوى، لأن الإدخال قد يُثبَّت مع ذلك تحت القائد الجديد.

## متى تستخدمه

- حين تنسخ سجلًا عبر العقد بـ[القائد والأتباع](../القائد-والأتباع/) وتُقرّ بالكتابات قبل أن تملكها كل نسخة متماثلة.
- حين يجب ألا يرصد العملاء أو المستهلكون اللاحقون أبدًا بيانات قد يتراجع عنها تحويل احتياطي.
- حين يطبّق التابعون السجل على آلة حالة وقد يخدمون القراءات.
- حين تحتاج رقمًا واحدًا لوصف تقدم النسخ للمراقبة ولتقرير ما يجوز للمستهلكين قراءته.

## متى لا تستخدمه

- حين يكون النسخ لا تزامنيًا بالتصميم وتقبل فقدان الكتابات الحديثة عند التحويل الاحتياطي، كما في كثير من إعدادات قواعد البيانات بخادم أساسي ونسخ متماثلة. فلا نصاب لحسابه؛ انظر [النسخ المتماثل الأساسي والنسخة](../النسخ-المتماثل-الأساسي-والنسخة/).
- حين تستخدم [النسخ المتماثل دون قائد](../النسخ-المتماثل-دون-قائد/) بنصابات قراءة وكتابة لكل طلب. فكل عملية تقرر اتساقها؛ ولا موضع سجل واحد لتعليمه.
- حين تقرر ما يمكن حذفه. فتلك [علامة الحد الأدنى](../علامة-الحد-الأدنى/) في الطرف المقابل من السجل.
- حين تتتبع تقدم زمن الأحداث في معالِج تدفقات. فـ«العلامة المائية» هناك تعني شيئًا غير ذي صلة.
- حين تحمل عقدة واحدة البيانات. فسجلها المفرَّغ هو نقطة التثبيت أصلًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا يرى العملاء إلا البيانات التي تنجو من إخفاق أي أقلية | يتضمن تأخير الكتابة رحلة ذهاب وإياب واحدة على الأقل إلى تابع |
| يحمل التابعون السريعون التثبيت؛ ولا يعيقه البطيئون | يرى التابعون التثبيتات بعد القائد برسالة واحدة |
| رقم رتيب واحد يلتقط أمان النسخ | يحتاج معالجة حذرة عبر تغييرات القادة |
| يقود حلقة التطبيق وإقرارات العملاء طبيعيًا | يواصل قائد منقسم قبول إدخالات قد لا تُثبَّت أبدًا |
| سهل المراقبة بوصفه فجوة بين آخر فهرس والعلامة | قد تكون القراءات من التابعين بائتة نسبةً إلى القائد |

التوتر المحوري بين التأخير والأمان. تقديم العلامة بأغلبية، لا بكل النسخ المتماثلة، يمنع عقدة بطيئة واحدة من تعطيل العنقود مع الحفاظ على ضمان أن الإدخالات المثبتة تنجو من التحويل الاحتياطي. والثمن أن أقلية من النسخ المتماثلة قد تكون متأخرة في أي لحظة، وهذا مهم حين تقرأ منها: يجب أن تقبل [القراءة من الأتباع](../القراءة-من-الأتباع/) ذلك القِدم أو تطلب العلامة الحالية من القائد أولًا.

## ملاحظات التنفيذ

- **فحوص الأجيال مهمة.** العلة الكلاسيكية قائد جديد يثبّت إدخالًا من فترة قديمة لأنه يقبع الآن على أغلبية، ثم تكتب فوقه عقدة مختلفة منتخبة لاحقًا. وتستعرض ورقة Raft هذه الحالة بالتفصيل؛ لا تثبّت إلا إدخالات الجيل الحالي ودعها تحمل السابقة.
- **قد يقتطع التابعون.** عند تغيير القائد، قد يكون لدى تابع إدخالات غير مثبتة تتعارض مع سجل القائد الجديد. واقتطاع كل ما فوق العلامة العليا عند إعادة التشغيل كان نهج Kafka الأصلي، واستبدله KIP-101 باقتطاع قائم على حقبة القائد بعد أن ثبت أنه يُضيّع البيانات أو يجعلها تتباعد في بعض تسلسلات الإخفاق.
- **احفظ ما تحتاجه.** لا يتطلب Raft حفظ فهرس التثبيت، إذ يمكن إعادة حسابه؛ وتحفظه تنفيذات كثيرة مع ذلك لتسريع إعادة التشغيل.
- **اكشفها للمستهلكين.** في Kafka، لا يستطيع المستهلكون القراءة إلا حتى العلامة العليا، ما يمنعهم من معالجة رسائل قد تختفي.
- **راقب الفجوة.** نبّه حين تنمو المسافة بين آخر فهرس للقائد والعلامة: فهذا يعني أن التابعين بطيئون أو لا يمكن الوصول إليهم، وأن مهل الكتابات على وشك الانتهاء.

## استخدامات معروفة

- يحتفظ Raft بـ`commitIndex` على كل خادم؛ وتبني عليه تنفيذات مثل etcd، وHashiCorp Consul، وCockroachDB.
- يتتبع Apache Kafka علامة عليا لكل قسم، تتقدم حين تملك كل النسخ المتماثلة المتزامنة إزاحة، ولا يتيح للمستهلكين القراءة إلا تحتها.
- يثبّت بروتوكول Zab في Apache ZooKeeper اقتراحًا حالما يُقرّ به نصاب من التابعين.
- تتتبع مجموعات النسخ المتماثلة في MongoDB نقطة تثبيت الأغلبية التي تدعم الكتابات بإقرار الكتابة «majority» والقراءات بمستوى القراءة «majority».

## أنماط ذات صلة

- [السجل المنسوخ](../السجل-المنسوخ/): السجل الذي يعرّف هذا النمط نقطة تثبيته.
- [النصاب](../النصاب/): قاعدة الأغلبية التي تقرر متى يكون الإدخال آمنًا.
- [القائد والأتباع](../القائد-والأتباع/): يحسب القائد العلامة ويوزعها.
- [علامة الحد الأدنى](../علامة-الحد-الأدنى/): نقطة التجاهل في الطرف الآخر من السجل.
- [سجل الكتابة المسبقة](../سجل-الكتابة-المسبقة/): النسخة المحلية الدائمة لكل عقدة من الإدخالات.
- [ساعة الجيل](../ساعة-الجيل/): تمنع قائدًا جديدًا من تثبيت إدخالات قديمة بالعدّ وحده.
- [قائمة انتظار الطلبات](../قائمة-انتظار-الطلبات/): تحتفظ بطلبات العملاء حتى تتجاوز العلامة إدخالاتها.
- [القراءة من الأتباع](../القراءة-من-الأتباع/): لا يخدم التابعون القراءات إلا من حالة عند العلامة التي يعرفونها أو تحتها.

## المراجع وقراءات إضافية

- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. فصل «High-Water Mark». <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi، «High-Water Mark»، martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/high-watermark.html>
- Diego Ongaro وJohn Ousterhout، «In Search of an Understandable Consensus Algorithm»، USENIX Annual Technical Conference، 2014. <https://raft.github.io/raft.pdf>
- Apache Kafka، «KIP-101: Alter Replication Protocol to use Leader Epoch rather than High Watermark for Truncation». <https://cwiki.apache.org/confluence/display/KAFKA/KIP-101+-+Alter+Replication+Protocol+to+use+Leader+Epoch+rather+than+High+Watermark+for+Truncation>
- توثيق Apache Kafka، قسم تصميم «Replication». <https://kafka.apache.org/documentation/>
- Flavio Junqueira وBenjamin Reed وMarco Serafini، «Zab: High-performance broadcast for primary-backup systems»، IEEE/IFIP International Conference on Dependable Systems and Networks (DSN)، 2011.
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017، الفصلان 5 و9. <https://dataintensive.net/>
- توثيق MongoDB، «Write Concern». <https://www.mongodb.com/docs/manual/reference/write-concern/>
