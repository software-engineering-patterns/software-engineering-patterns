---
title: السجل المنسوخ
slug: السجل-المنسوخ
category: distributed-systems
kind: pattern
summary: أبقِ عدة خوادم متزامنة بجعل قائد يُلحق كل تغيير بسجل، وينسخه إلى التابعين، ولا يطبّق إدخالًا إلا بعد أن تخزّنه أغلبية.
aliases:
  - السجل المنسوخ
  - نسخ آلة الحالة
  - سجل الإجماع
  - Replicated Log
  - State Machine Replication
  - Consensus Log
tags:
  - distributed-systems
  - replication
  - consensus
  - fault-tolerance
  - raft
related:
  - سجل-الكتابة-المسبقة
  - القائد-والأتباع
  - النصاب
  - علامة-الحد-الأعلى
  - ساعة-الجيل
  - باكسوس
  - طابور-التحديث-الأحادي
  - انتخاب-القائد
---
# السجل المنسوخ

## ملخص

يُبقي السجل المنسوخ مجموعة خوادم متطابقة بجعلها كلها تنفذ الأوامر نفسها بالترتيب نفسه. يُلحق قائد كل أمر بسجله، ويرسل الإدخالات الجديدة إلى التابعين، ويعلّم إدخالًا مثبتًا حالما تخزّنه أغلبية بشكل دائم. ثم يطبّق كل خادم الإدخالات المثبتة، بترتيب السجل، على نسخته من الحالة. ولأن السجل متطابق في كل مكان، فالحالة متطابقة في كل مكان، وتنجو المجموعة من فقدان أي أقلية من الخوادم.

## أسماء أخرى

نسخ آلة الحالة (State Machine Replication)، وسجل الإجماع (Consensus Log). وRaft، وMulti-Paxos، وZab، وViewstamped Replication بروتوكولات معروفة تنفذه.

## الغرض

جعل خدمة ذات حالة متحملة للأعطال بنسخ حالتها عبر عدة خوادم، بترتيب واحد متفق عليه للتحديثات، حتى يرى العملاء خدمة واحدة متسقة حتى حين تنهار بعض الخوادم أو تنقسم بعيدًا.

## المشكلة

تحتفظ منصة الجدولة لديك بالقائمة الموثوقة لأي المهام تعمل على أي العمال في مخزن بيانات وصفية صغير. يجب ألا يُضيّع تعيينًا، ويجب ألا يسلّم المهمة نفسها لعاملين. وتشغيله على خادم واحد يجعله نقطة إخفاق واحدة. وتشغيله على ثلاثة خوادم بنسخ لا تزامني من الأساسي إلى النسخة المتماثلة يعني أن تحويلًا احتياطيًا قد يُضيّع آخر ثوانٍ من الكتابات، وقد يقبل خادمان يعتقد كلٌّ منهما أنه الأساسي تعيينات متعارضة.

والمشكلة الأعمق الترتيب. إن طبّق الخادم A «عيّن المهمة 7 للعامل X» ثم «العامل X مُفرَّغ، انقل مهامه»، بينما تلقاهما الخادم B بالترتيب المعاكس، ينتهيان في حالتين مختلفتين، ولا شيء يخبرك أيهما الصحيح. تحتاج أن يطبّق كل خادم تسلسل التحديثات نفسه بالضبط، وتحتاج قاعدة لتقرير متى يكون التحديث آمنًا للتصرف بناءً عليه، قاعدة تظل صامدة بعد موت أي خادم منفرد.

## السياق والقوى المؤثرة

- **تحتاج الحالة الحتمية ترتيبًا متفقًا عليه.** نسختان متماثلتان تطبّقان الأوامر نفسها بالترتيب نفسه تنتهيان في الحالة نفسها؛ وأي إعادة ترتيب تكسر ذلك.
- **يجب أن ينجو الدوام من الانهيارات.** لا يمكن أن تختفي كتابة مُقرّة لأن قرصًا واحدًا أو خادمًا واحدًا فُقد.
- **يجب أن ينجو التقدم من الإخفاقات.** ينبغي أن تواصل الخدمة قبول الكتابات بينما أقلية من الخوادم معطلة.
- **تنقسم الشبكات.** مجموعتان لا ترى إحداهما الأخرى يجب ألا تقبلا الكتابات كلتاهما.
- **التأخير مهم.** كل كتابة تنتظر رحلات ذهاب وإياب عبر الشبكة وتفريغات قرص على عدة آلات.
- **تنمو السجلات إلى الأبد.** بلا ضغط، تنمو أزمنة إعادة التشغيل واللحاق بلا حد.

## الحل

اجمع [سجل الكتابة المسبقة](../سجل-الكتابة-المسبقة/) لكل خادم مع [القائد والأتباع](../القائد-والأتباع/) و[النصاب](../النصاب/) أغلبية:

1. **قائد واحد لكل فترة.** تنتخب الخوادم قائدًا لفترة مرقّمة ([ساعة الجيل](../ساعة-الجيل/)). ولا يُلحق إدخالات جديدة إلا القائد، فيوجد مصدر واحد للترتيب.
2. **ألحِق محليًا، ثم انسخ.** يكتب القائد أمر العميل إلى سجله بالفترة الحالية والفهرس التالي، ثم يرسله إلى التابعين في طلب إلحاق يسمي أيضًا فهرس وفترة الإدخال الذي قبله مباشرة.
3. **فحص الاتساق.** لا يقبل التابع الإلحاق إلا إن كان لسجله إدخال عند ذلك الفهرس السابق بالفترة نفسها. وإلا، يرفض، ويتراجع القائد إدخالًا واحدًا كل مرة (أو أسرع، بالتلميحات) حتى يتطابقا، ثم يكتب فوق اللاحقة المتباعدة للتابع. وهذا يضمن أنه إن اتفق سجلان على إدخال واحد، فهما يتفقان على كل ما قبله.
4. **ثبّت بالأغلبية.** حالما تخزّن أغلبية من الخوادم (بما فيها القائد) إدخالًا بشكل دائم، يعلّمه القائد مثبتًا بتقديم فهرس التثبيت، [علامة الحد الأعلى](../علامة-الحد-الأعلى/). ويرسل فهرس التثبيت الجديد إلى التابعين في رسائل لاحقة.
5. **طبّق بالترتيب.** يطبّق كل خادم الإدخالات المثبتة على [آلة حالته](https://en.wikipedia.org/wiki/State_machine_replication)، واحدًا تلو الآخر، بترتيب الفهارس. ويجيب القائد العميل بعد التطبيق.
6. **انتخابات آمنة.** لا يصوّت خادم إلا لمرشح سجله محدّث على الأقل بقدر سجله. ولأن أي أغلبيتين تتداخلان، يحمل القائد الجديد دائمًا كل إدخال مثبت.

المشاركون:

- **السجل**: تسلسل مرتب دائم من الإدخالات، لكلٍّ فهرس، وفترة، وأمر.
- **القائد**: يقبل أوامر العملاء، وينسخ الإدخالات، ويتتبع تقدم كل تابع.
- **التابعون**: يخزّنون الإدخالات، ويفحصون الاتساق، ويطبّقون الإدخالات المثبتة.
- **فهرس التثبيت (العلامة العليا)**: أعلى فهرس معروف أنه مخزن على أغلبية.
- **آلة الحالة**: منطق التطبيق الحتمي، مثل خريطة مفاتيح وقيم أو جدول تعيين مهام.

## البنية

```mermaid
sequenceDiagram
    participant Client
    participant L as Leader (term 4)
    participant F1 as Follower 1
    participant F2 as Follower 2
    Client->>L: assign job-7 to worker-x
    Note over L: append index 52, term 4
    L->>F1: append [52] prev=(51, term 4), commit=51
    L->>F2: append [52] prev=(51, term 4), commit=51
    F1-->>L: ok, matched 52
    Note over L: 2 of 3 have 52, commitIndex = 52, apply
    L-->>Client: done
    F2-->>L: ok, matched 52
    L->>F1: heartbeat, commit=52
    L->>F2: heartbeat, commit=52
    Note over F1,F2: apply index 52
```

لا ينتظر القائد كل تابع، بل أغلبية فقط. ولا يغيّر الإقرار المتأخر للتابع 2 شيئًا في التثبيت. ويعرف التابعون فهرس التثبيت في الرسالة التالية ويطبّقون حتى عنده.

## مثال

يبيّن المثال نواة النسخ لسجل بأسلوب Raft لمخزن تعيين المهام: فحص الاتساق لدى التابع، وتثبيت الأغلبية لدى القائد، والتطبيق بالترتيب. ويُغفل انتخاب القائد، وحفظ الفترة والصوت، واللقطات للإبقاء على القابلية للقراءة؛ وتغطيها الملاحظات.

```typescript
interface LogEntry<C> { index: number; term: number; command: C }

interface AppendRequest<C> {
  term: number;
  leaderId: string;
  prevIndex: number;
  prevTerm: number;
  entries: LogEntry<C>[];
  leaderCommit: number;
}

interface AppendResponse { term: number; success: boolean; matchIndex: number }

interface StateMachine<C> { apply(command: C): void }

class ReplicaLog<C> {
  readonly entries: LogEntry<C>[] = []; // entries[i] has index i + 1
  commitIndex = 0;
  private lastApplied = 0;

  constructor(private readonly machine: StateMachine<C>) {}

  get lastIndex(): number { return this.entries.length; }
  termAt(index: number): number { return index === 0 ? 0 : (this.entries[index - 1]?.term ?? -1); }

  append(entry: LogEntry<C>): void { this.entries.push(entry); } // real code: fsync before acknowledging

  truncateFrom(index: number): void { this.entries.length = index - 1; }

  advanceCommit(to: number): void {
    this.commitIndex = Math.max(this.commitIndex, Math.min(to, this.lastIndex));
    while (this.lastApplied < this.commitIndex) {
      this.lastApplied++;
      this.machine.apply(this.entries[this.lastApplied - 1]!.command);
    }
  }
}

export class Follower<C> {
  currentTerm = 0;
  constructor(readonly log: ReplicaLog<C>) {}

  handleAppend(req: AppendRequest<C>): AppendResponse {
    if (req.term < this.currentTerm) return { term: this.currentTerm, success: false, matchIndex: 0 };
    this.currentTerm = req.term;

    if (this.log.termAt(req.prevIndex) !== req.prevTerm) {
      return { term: this.currentTerm, success: false, matchIndex: 0 }; // leader will back up
    }
    for (const entry of req.entries) {
      if (this.log.termAt(entry.index) !== entry.term) {
        if (entry.index <= this.log.lastIndex) this.log.truncateFrom(entry.index); // drop divergent suffix
        this.log.append(entry);
      }
    }
    const matchIndex = req.prevIndex + req.entries.length;
    this.log.advanceCommit(Math.min(req.leaderCommit, matchIndex));
    return { term: this.currentTerm, success: true, matchIndex };
  }
}

type Send<C> = (peer: string, req: AppendRequest<C>) => Promise<AppendResponse>;

export class Leader<C> {
  private readonly nextIndex = new Map<string, number>();
  private readonly matchIndex = new Map<string, number>();

  constructor(
    readonly id: string,
    readonly term: number,
    private readonly log: ReplicaLog<C>,
    private readonly peers: string[],
    private readonly send: Send<C>,
  ) {
    for (const p of peers) { this.nextIndex.set(p, log.lastIndex + 1); this.matchIndex.set(p, 0); }
  }

  async propose(command: C): Promise<number> {
    const index = this.log.lastIndex + 1;
    this.log.append({ index, term: this.term, command });
    await Promise.allSettled(this.peers.map((p) => this.replicateTo(p)));
    if (this.log.commitIndex < index) throw new Error(`entry ${index} not committed; no majority reachable`);
    return index;
  }

  async replicateTo(peer: string): Promise<void> {
    for (;;) {
      const next = this.nextIndex.get(peer)!;
      const req: AppendRequest<C> = {
        term: this.term, leaderId: this.id,
        prevIndex: next - 1, prevTerm: this.log.termAt(next - 1),
        entries: this.log.entries.slice(next - 1),
        leaderCommit: this.log.commitIndex,
      };
      const res = await this.send(peer, req);
      if (res.term > this.term) throw new Error("newer term seen; stepping down");
      if (res.success) {
        this.matchIndex.set(peer, res.matchIndex);
        this.nextIndex.set(peer, res.matchIndex + 1);
        this.updateCommitIndex();
        return;
      }
      this.nextIndex.set(peer, Math.max(1, next - 1)); // walk back to the last matching entry
    }
  }

  private updateCommitIndex(): void {
    const acked = [this.log.lastIndex, ...this.matchIndex.values()].sort((a, b) => b - a);
    const majorityIndex = acked[Math.floor((this.peers.length + 1) / 2)]!;
    // Only entries from the current term are committed by counting replicas.
    if (majorityIndex > this.log.commitIndex && this.log.termAt(majorityIndex) === this.term) {
      this.log.advanceCommit(majorityIndex);
    }
  }
}
```

آلة الحالة لتعيينات المهام شيفرة حتمية عادية. وتوصيل ثلاث نسخ متماثلة داخل العملية يبيّن التدفق:

```typescript
type JobCommand =
  | { type: "assign"; jobId: string; workerId: string }
  | { type: "drain"; workerId: string };

class JobAssignments implements StateMachine<JobCommand> {
  readonly byJob = new Map<string, string>();
  apply(cmd: JobCommand): void {
    if (cmd.type === "assign") this.byJob.set(cmd.jobId, cmd.workerId);
    else for (const [job, worker] of this.byJob) if (worker === cmd.workerId) this.byJob.delete(job);
  }
}

const followers = new Map([
  ["sched-2", new Follower(new ReplicaLog(new JobAssignments()))],
  ["sched-3", new Follower(new ReplicaLog(new JobAssignments()))],
]);
const leaderState = new JobAssignments();
const leader = new Leader<JobCommand>("sched-1", 1, new ReplicaLog(leaderState), [...followers.keys()],
  async (peer, req) => followers.get(peer)!.handleAppend(req));

await leader.propose({ type: "assign", jobId: "nightly-billing", workerId: "worker-x" });
await leader.propose({ type: "drain", workerId: "worker-x" });
console.log(leaderState.byJob.size); // 0 on the leader, and on each follower after the next append
```

الفحص `termAt(majorityIndex) === this.term` دقيق وأساسي: تبيّن ورقة Raft أن القائد الذي يعدّ نسخ إدخال من فترة أقدم قد يثبّت شيئًا يكتب فوقه قائد لاحق.

## متى تستخدمه

- حين يجب أن ينجو مخزن صغير حرج (التهيئة، والبيانات الوصفية، والأقفال، وتعيينات المهام، وملكية الأقسام) من إخفاقات الخوادم دون إضاعة الكتابات المُقرّة.
- حين يجب أن تطبّق كل النسخ المتماثلة التحديثات بترتيب واحد متفق عليه، ويحتاج العملاء قراءات أو كتابات [قابلة للخطية](https://en.wikipedia.org/wiki/Linearizability).
- حين تستطيع تشغيل ثلاثة أو خمسة خوادم بروابط موثوقة منخفضة التأخير، مثلًا داخل منطقة واحدة.
- حين تبني قاعدة بيانات أو وسيطًا يحتاج فيه كل قسم قائدًا متحملًا للأعطال وتاريخًا دائمًا مرتبًا.

## متى لا تستخدمه

- حين يكون خادم واحد بنسخ احتياطية وزمن استعادة بالدقائق مقبولًا. فالإجماع يضيف تأخيرًا وتعقيدًا تشغيليًا.
- حين تكون إنتاجية الكتابة عبر مجموعة بيانات كبيرة كاملة أهم من الترتيب. فسجل واحد يسلسل كل كتابة؛ قسّم البيانات وشغّل سجلًا لكل قسم، أو اختر [النسخ المتماثل دون قائد](../النسخ-المتماثل-دون-قائد/).
- حين تمتد النسخ المتماثلة عبر القارات وستدفع كل كتابة رحلات ذهاب وإياب عابرة للقارات. ففكّر في [النسخ المتماثل متعدد القادة](../النسخ-المتماثل-متعدد-القادة/) مع حل التعارضات.
- حين لا تحتاج إلا جعل كتابات عقدة واحدة دائمة عبر انهياراتها. فـ[سجل الكتابة المسبقة](../سجل-الكتابة-المسبقة/) محلي يكفي.
- حين تصمم أحداث عمل لتستهلكها خدمات أخرى. فذلك [مصادر الأحداث](../مصادر-الأحداث/)، اختيار نمذجة نطاق؛ والسجل المنسوخ آلية بنية تحتية (وإن أمكن لأحدهما استضافة الآخر).
- حين تكون النسخ اللاتزامنية مع احتمال فقدان البيانات عند التحويل الاحتياطي مقبولة. فـ[النسخ المتماثل الأساسي والنسخة](../النسخ-المتماثل-الأساسي-والنسخة/) العادي أرخص.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| ينجو من فقدان أي أقلية من الخوادم دون إضاعة الكتابات المثبتة | تحتاج كل كتابة رحلة ذهاب وإياب لأغلبية وتفريغات دائمة |
| ترتيب كلي واحد يجعل النسخ المتماثلة متطابقة والاستدلال بسيطًا | الإنتاجية محدودة بقائد واحد لكل سجل |
| تحويل احتياطي تلقائي للقائد بلا انقسام دماغ | يجب أن تكون الأغلبية قابلة للوصول؛ ولا يستطيع انقسام الأقلية الكتابة |
| يصلح السجل أيضًا مسارَ تدقيق وتغذيةً لالتقاط التغييرات | يضيف ضغط السجل، واللقطات، وتغييرات العضوية تعقيدًا حقيقيًا |
| توجد تنفيذات ناضجة (مكتبات Raft، وetcd، وZooKeeper) | تختبئ علل دقيقة في الحالات الحدية؛ والنسخ المحلية الصنع محفوفة بالمخاطر |

التوتر المحوري بين الاتساق والتوفر، كما تؤطره [مبرهنة CAP](https://en.wikipedia.org/wiki/CAP_theorem). يختار السجل المنسوخ الاتساق: يتوقف جانب الأقلية من الانقسام عن قبول الكتابات بدلًا من التباعد. وفي المقابل تحصل على نظام يتصرف كخادم واحد موثوق. ادفع ثمنه على الحالة الصغيرة الحرجة التي تحتاجه، واحتفظ بالبيانات الضخمة في مكان آخر.

## ملاحظات التنفيذ

- **احفظ قبل أن تُقرّ.** يجب أن يفرّغ التابعون الإدخالات (ويجب أن تفرّغ الخوادم فترتها الحالية وصوتها) قبل الرد، وإلا قد يتراجع انهيار عن صوت أو إقرار.
- **استخدم مكتبة.** تجسّد مكتبات Raft الناضجة (raft من etcd، وraft من HashiCorp، وApache Ratis) سنوات من الإصلاحات. لا تكتب نسختك إلا للتعلم.
- **التقط واقتطع.** التقط لقطة لآلة الحالة دوريًا وتجاهل السجل قبلها؛ وأرسل اللقطات إلى التابعين المتأخرين كثيرًا. ويجعل [السجل المقطّع](../السجل-المقطّع/) الاقتطاع رخيصًا.
- **طبّق على خيط واحد.** يُبقي [طابور التحديث الأحادي](../طابور-التحديث-الأحادي/) التطبيق مرتبًا بصرامة بلا أقفال.
- **جمّع وخطّط الخطوط.** اجمع أوامر العملاء في إلحاق واحد وأبقِ عدة إلحاقات قيد النقل إلى كل تابع لاستعادة الإنتاجية.
- **تحتاج القراءات حذرًا.** القراءة من حالة القائد قد ترجع بيانات بائتة إن وُجد قائد أحدث؛ استخدم فحوص فهرس القراءة أو [عقد الإيجار](../عقد-الإيجار/) للقائد، أو وجّه القراءات المتحملة للقِدم إلى [القراءة من الأتباع](../القراءة-من-الأتباع/).
- **غيّر العضوية خطوة واحدة كل مرة.** إضافة الخوادم أو إزالتها تغيّر معنى «الأغلبية»؛ استخدم إجراء الإجماع المشترك أو تغيير الخادم الواحد في البروتوكول.
- **اختبر تحت الأعطال.** الاختبارات العشوائية التي تُسقط الرسائل، وتؤخرها، وتعيد ترتيبها وتُسقط الخوادم (بأسلوب Jepsen) تجد عللًا لن تجدها اختبارات الوحدات أبدًا.

## استخدامات معروفة

- يخزّن etcd وConsul تهيئة العنقود في سجل منسوخ بـRaft؛ ويحتفظ Kubernetes بكل حالته في etcd.
- ينسخ Apache ZooKeeper شجرته عبر بروتوكول البث الذري Zab.
- تشغّل CockroachDB، وTiKV، وYugabyteDB مجموعة Raft واحدة لكل نطاق بيانات.
- ينسخ Apache Kafka سجل كل قسم إلى النسخ المتماثلة المتزامنة، ويدير نمط KRaft لديه البيانات الوصفية للعنقود في سجل قائم على Raft.
- يستخدم Google Chubby وSpanner بروتوكول Multi-Paxos لنسخ سجلاتهما.

## أنماط ذات صلة

- [سجل الكتابة المسبقة](../سجل-الكتابة-المسبقة/): لبنة البناء أحادية العقدة؛ والسجل المنسوخ سجل كتابة مسبقة منسوخ بالإجماع.
- [القائد والأتباع](../القائد-والأتباع/): بنية الأدوار التي يستخدمها كل سجل منسوخ.
- [النصاب](../النصاب/): قاعدة الأغلبية التي تجعل التثبيتات تنجو من الإخفاقات.
- [علامة الحد الأعلى](../علامة-الحد-الأعلى/): فهرس التثبيت الذي يخبر الخوادم بما هو آمن للتطبيق والكشف.
- [ساعة الجيل](../ساعة-الجيل/): رقم الفترة الذي يتيح للخوادم رفض قائد مخلوع.
- [باكسوس](../باكسوس/): خوارزمية الإجماع التي يكررها Multi-Paxos لكل خانة سجل.
- [طابور التحديث الأحادي](../طابور-التحديث-الأحادي/): يطبّق الإدخالات المثبتة بالترتيب على خيط واحد.
- [انتخاب القائد](../انتخاب-القائد/): يختار القائد الذي يرتّب السجل.
- [قناة المقبس الواحد](../قناة-المقبس-الواحد/): تُبقي رسائل الإلحاق إلى كل تابع بالترتيب.

## المراجع وقراءات إضافية

- Diego Ongaro وJohn Ousterhout، «In Search of an Understandable Consensus Algorithm»، *Proceedings of the USENIX Annual Technical Conference*، 2014. ورقة Raft. <https://www.usenix.org/conference/atc14/technical-sessions/presentation/ongaro>
- موقع Raft، مع الورقة، والتصورات، وقائمة بالتنفيذات. <https://raft.github.io/>
- Fred B. Schneider، «Implementing Fault-Tolerant Services Using the State Machine Approach: A Tutorial»، *ACM Computing Surveys*، 1990. <https://doi.org/10.1145/98163.98167>
- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. يتضمن نمط Replicated Log. <https://martinfowler.com/articles/patterns-of-distributed-systems/replicated-log.html>
- Patrick Hunt وMahadev Konar وFlavio P. Junqueira وBenjamin Reed، «ZooKeeper: Wait-free Coordination for Internet-scale Systems»، *USENIX Annual Technical Conference*، 2010. <https://www.usenix.org/conference/usenix-atc-10/zookeeper-wait-free-coordination-internet-scale-systems>
- Jay Kreps، «The Log: What every software engineer should know about real-time data's unifying abstraction»، مدونة LinkedIn Engineering، 2013.
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017، الفصلان 5 و9. <https://dataintensive.net/>
- ويكيبيديا، «State machine replication». <https://en.wikipedia.org/wiki/State_machine_replication>
- ويكيبيديا، «Raft (algorithm)». <https://en.wikipedia.org/wiki/Raft_(algorithm)>
