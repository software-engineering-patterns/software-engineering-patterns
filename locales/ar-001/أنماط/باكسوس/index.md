---
title: باكسوس
slug: باكسوس
category: distributed-systems
kind: pattern
summary: مكّن مجموعة خوادم من الاتفاق على قيمة واحدة رغم الانهيارات والرسائل الضائعة بتشغيل مرحلتين قائمتين على النصاب، التحضير والقبول، تحت أرقام اقتراع متزايدة دائمًا.
aliases:
  - باكسوس
  - باكسوس أحادي القرار
  - خوارزمية السينودس
  - Paxos
  - Single-Decree Paxos
  - Synod Algorithm
tags:
  - distributed-systems
  - consensus
  - fault-tolerance
  - quorum
related:
  - السجل-المنسوخ
  - النصاب
  - ساعة-الجيل
  - انتخاب-القائد
  - الإيداع-على-مرحلتين
  - عقد-الإيجار
  - رمز-التسييج
  - القفل-الموزع
---
# باكسوس

## ملخص

Paxos خوارزمية [إجماع](https://en.wikipedia.org/wiki/Consensus_(computer_science)): تتيح لمجموعة خوادم اختيار قيمة واحدة بالضبط حتى حين ينهار بعضها، وتضيع الرسائل أو تتأخر، ويقترح عدة خوادم قيمًا مختلفة في آن. يحجز مقترِح أولًا اقتراعًا مرقّمًا لدى أغلبية من المقبِلين (التحضير)، ويعرف أي قيمة ربما قبلوها مسبقًا، ثم يطلب من أغلبية قبول قيمة تحت ذلك الاقتراع (القبول). وحالما تقبل أغلبية، تُختار القيمة إلى الأبد.

## أسماء أخرى

Paxos أحادي القرار (Single-Decree Paxos)، وخوارزمية السينودس (Synod algorithm، اسم Lamport للبروتوكول الأساسي في «The Part-Time Parliament»). وتكراره لكل خانة في سجل، بقائد مستقر، يُسمى Multi-Paxos.

## الغرض

بلوغ الاتفاق على قيمة واحدة بين مجموعة خوادم غير موثوقة، بحيث لا تضيع القيمة المختارة أو تتغير أبدًا حالما تقبلها أغلبية، وبحيث تظل المجموعة قادرة على القرار ما دامت أغلبية تعمل وتستطيع التحدث مع بعضها.

## المشكلة

تشغّل منصة الفوترة لديك مهمة فوترة ليلية، وتستطيع ثلاثة خوادم جدولة إطلاقها. يجب أن يملك عامل واحد بالضبط تشغيل كل ليلة: مالكان سيحاسبان العملاء مرتين، ولا مالك لن يحاسب أحدًا. ويجب أن تتفق المجدولات على «مالك تشغيل 2026-12-11 هو worker-b»، ويجب أن يعرف كل مجدول، بما فيه واحد كان نائمًا أثناء القرار، الإجابة نفسها لاحقًا.

المخططات البسيطة تنكسر. «أدنى معرّف خادم يقرر» يخفق حين يكون ذلك الخادم معطلًا. و«أول رسالة تفوز» يخفق لأن الخوادم المختلفة ترى الرسائل بترتيبات مختلفة. وطلب تصويت كل خادم واشتراط الإجماع التام يخفق حين يتعذر الوصول إلى أي خادم. وتصويت الأغلبية الحدس الصحيح، لكن تصويت أغلبية ساذجًا قد ينقسم حين يعمل مقترِحان في آن ويجمع كلٌّ منهما أصواتًا من خوادم متداخلة تغيّر رأيها لاحقًا.

تحتاج بروتوكولًا لا يستطيع فيه اقتراحان متنافسان الفوز كلاهما، وينجو القرار من انهيار أي أقلية، ويُجبر الوافدون المتأخرون على تبني القرار القائم بدلًا من الكتابة فوقه.

## السياق والقوى المؤثرة

- **تنهار الخوادم وتُعاد تشغيلها.** يجب أن يتذكر كلٌّ منها تعهداته عبر إعادات التشغيل، وإلا قد يُخدع لمناقضة نفسه.
- **تضيع الرسائل، وتتأخر، وتتكرر، ويُعاد ترتيبها.** لا يستطيع البروتوكول الاعتماد على التوقيت للأمان.
- **قد يتصرف عدة مقترِحين بتزامن.** انتخاب القائد نفسه مشكلة إجماع، فلا تستطيع افتراض مقترِح واحد.
- **يجب ألا يُنتهك الأمان أبدًا.** اختيار قيمتين، ولو مرة واحدة، غير مقبول.
- **يمكن تأخير الحيوية.** تثبت [نتيجة استحالة FLP](https://en.wikipedia.org/wiki/Consensus_(computer_science)) أنه لا خوارزمية حتمية تستطيع ضمان الانتهاء في نظام لا تزامني كليًا حتى مع انهيار واحد، فتقبل أن التقدم قد يتعطل تحت التنافس وتستخدم المهل والتراجع لاستعادته.
- **الأغلبيات تتداخل.** أي أغلبيتين من المجموعة نفسها تتشاركان عضوًا واحدًا على الأقل، وهي الخاصية التي يستغلها Paxos.

## الحل

لـPaxos ثلاثة أدوار، يؤديها كل خادم عمليًا في آن: **المقترِحون** يقترحون القيم، و**المقبِلون** يصوّتون، و**المتعلّمون** يكتشفون ما اختير. ويحمل كل اقتراح **رقم اقتراع** فريدًا ومرتبًا كليًا، عادةً زوج (الجولة، معرّف المقترِح). و[ساعة الجيل](../ساعة-الجيل/) الفكرة نفسها.

**المرحلة 1، التحضير.** يختار مقترِح اقتراعًا أعلى من أي اقتراع رآه ويرسل `prepare(b)` إلى المقبِلين. والمقبِل الذي لم يتعهد باقتراع أعلى يتعهد بألا يقبل أي شيء أدنى من `b`، ويسجل ذلك التعهد بشكل دائم، ويرد بالقيمة ذات أعلى اقتراع قبلها مسبقًا، إن وُجدت.

**المرحلة 2، القبول.** إن تعهدت أغلبية، يختار المقترِح قيمته: إن احتوى أي رد على قيمة مقبولة، يجب أن يستخدم القيمة ذات أعلى اقتراع بينها؛ ولا يجوز له استخدام قيمته إلا إن لم يحتوِ أيٌّ منها. ويرسل `accept(b, value)`. ويقبل المقبِل ما لم يكن قد تعهد منذ ذلك الحين باقتراع أعلى، ويسجل القبول بشكل دائم، ويرد.

**المختار.** حالما تقبل أغلبية الاقتراع نفسه، تُختار القيمة. ويكتشف المتعلّمون ذلك بالسماع من أغلبية، أو بإخبار المقترِح لهم.

لماذا ينجح هذا؟ افترض أن القيمة `v` اختيرت عند الاقتراع 5 بأغلبية. أي مقترِح باقتراع أعلى يجب أن يحصل على تعهدات من أغلبية، وتلك الأغلبية تتداخل مع التي قبلت `v`. فيبلّغ تعهد واحد على الأقل عن `v`، ويبيّن برهان Lamport أن القيمة ذات أعلى اقتراع المبلّغ عنها دائمًا `v`، ما يُجبر المقترِح الجديد على اقتراح `v` مجددًا. يستطيع المقترِحون المتنافسون جعل بعضهم يعيد المحاولة، لكنهم لا يستطيعون جعل المجموعة تختار قيمتين.

المشاركون:

- **المقترِح**: يقود المرحلتين ويعيد المحاولة باقتراعات أعلى.
- **المقبِل**: يخزّن أعلى اقتراع متعهد به وآخر (اقتراع، قيمة) مقبول، بشكل دائم.
- **المتعلّم**: يحدد القيمة المختارة من أغلبية من القبولات.
- **[النصاب](../النصاب/)**: أي أغلبية من المقبِلين؛ ويبيّن Flexible Paxos أنه لا يلزم إلا أن تتقاطع نصابات المرحلة 1 والمرحلة 2.

## البنية

```mermaid
sequenceDiagram
    participant P as Proposer (sched-1)
    participant A1 as Acceptor 1
    participant A2 as Acceptor 2
    participant A3 as Acceptor 3
    P->>A1: prepare(ballot 3.sched-1)
    P->>A2: prepare(ballot 3.sched-1)
    P->>A3: prepare(ballot 3.sched-1)
    A1-->>P: promise, accepted none
    A2-->>P: promise, accepted (2.sched-2, worker-b)
    Note over A3: crashed
    Note over P: majority promised; must propose worker-b
    P->>A1: accept(3.sched-1, worker-b)
    P->>A2: accept(3.sched-1, worker-b)
    A1-->>P: accepted
    A2-->>P: accepted
    Note over P: chosen = worker-b
```

أراد sched-1 العامل worker-a، لكن المقبِل 2 يبلّغ أن اقتراعًا أسبق من sched-2 حصل مسبقًا على قبول worker-b في مكان ما. ولا يعرف sched-1 إن كان worker-b قد اختير، فيلعب بأمان ويقترح worker-b. ولا يهم انهيار المقبِل 3، لأن اثنين من ثلاثة أغلبية.

## مثال

ينفذ المثال Paxos أحادي القرار لاختيار مالك تشغيل فوترة واحد. يحفظ المقبِلون حالتهم قبل الرد؛ والنقل مجرّد حتى يكون HTTP أو gRPC في الإنتاج وفي الذاكرة في الاختبارات.

```typescript
interface Ballot { round: number; proposerId: string }

const compareBallots = (a: Ballot, b: Ballot): number =>
  a.round - b.round || a.proposerId.localeCompare(b.proposerId);

interface Accepted<V> { ballot: Ballot; value: V }

type PrepareReply<V> =
  | { ok: true; accepted?: Accepted<V> }
  | { ok: false; promised: Ballot };

type AcceptReply = { ok: true } | { ok: false; promised: Ballot };

interface AcceptorState<V> { promised?: Ballot; accepted?: Accepted<V> }

interface DurableStore<V> {
  load(): Promise<AcceptorState<V>>;
  save(state: AcceptorState<V>): Promise<void>; // must fsync before resolving
}

export class Acceptor<V> {
  private state: AcceptorState<V> = {};
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly store: DurableStore<V>) {}

  async init(): Promise<void> {
    this.state = await this.store.load();
  }

  prepare(ballot: Ballot): Promise<PrepareReply<V>> {
    return this.serialized(async () => {
      const { promised, accepted } = this.state;
      if (promised && compareBallots(ballot, promised) <= 0) return { ok: false, promised };
      this.state = { promised: ballot, accepted };
      await this.store.save(this.state); // a promise forgotten after a crash breaks safety
      return { ok: true, accepted };
    });
  }

  accept(ballot: Ballot, value: V): Promise<AcceptReply> {
    return this.serialized(async () => {
      const { promised } = this.state;
      if (promised && compareBallots(ballot, promised) < 0) return { ok: false, promised };
      this.state = { promised: ballot, accepted: { ballot, value } };
      await this.store.save(this.state);
      return { ok: true };
    });
  }

  // One request at a time, so a save cannot interleave with another check.
  private serialized<T>(work: () => Promise<T>): Promise<T> {
    const result = this.queue.then(work);
    this.queue = result.catch(() => undefined);
    return result;
  }
}

export interface AcceptorClient<V> {
  prepare(ballot: Ballot): Promise<PrepareReply<V>>;
  accept(ballot: Ballot, value: V): Promise<AcceptReply>;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export class Proposer<V> {
  private round = 0;

  constructor(
    private readonly id: string,
    private readonly acceptors: AcceptorClient<V>[],
    private readonly maxAttempts = 10,
  ) {}

  private get majority(): number {
    return Math.floor(this.acceptors.length / 2) + 1;
  }

  async propose(myValue: V): Promise<V> {
    for (let attempt = 0; attempt < this.maxAttempts; attempt++) {
      const ballot: Ballot = { round: ++this.round, proposerId: this.id };

      const promises = await this.ask((a) => a.prepare(ballot));
      const granted = promises.filter((r) => r.ok);
      if (granted.length >= this.majority) {
        // Adopt the highest-ballot value any acceptor has already accepted.
        const prior = granted
          .flatMap((r) => (r.ok && r.accepted ? [r.accepted] : []))
          .sort((x, y) => compareBallots(y.ballot, x.ballot))[0];
        const value = prior ? prior.value : myValue;

        const acks = await this.ask((a) => a.accept(ballot, value));
        if (acks.filter((r) => r.ok).length >= this.majority) return value;
        this.observe(acks);
      } else {
        this.observe(promises);
      }
      await sleep(20 + Math.random() * 100 * (attempt + 1)); // randomized backoff breaks duels
    }
    throw new Error(`no value chosen after ${this.maxAttempts} attempts`);
  }

  private async ask<R>(call: (a: AcceptorClient<V>) => Promise<R>): Promise<R[]> {
    const settled = await Promise.allSettled(this.acceptors.map(call));
    return settled.flatMap((s) => (s.status === "fulfilled" ? [s.value] : []));
  }

  private observe(replies: ({ ok: true } | { ok: false; promised: Ballot })[]): void {
    for (const r of replies) if (!r.ok) this.round = Math.max(this.round, r.promised.round);
  }
}
```

يتسابق مجدولان لتعيين تشغيل الفوترة نفسه، يفضّل كلٌّ منهما عاملًا مختلفًا. وأيهما انتهى، يعرف كلاهما المالك نفسه:

```typescript
interface RunOwner { runDate: string; workerId: string }

const memoryStore = <V>(): DurableStore<V> => {
  let saved: AcceptorState<V> = {};
  return { load: async () => saved, save: async (s) => { saved = structuredClone(s); } };
};

const acceptors = await Promise.all(
  [1, 2, 3].map(async () => {
    const a = new Acceptor<RunOwner>(memoryStore<RunOwner>());
    await a.init();
    return a;
  }),
);

const sched1 = new Proposer<RunOwner>("sched-1", acceptors);
const sched2 = new Proposer<RunOwner>("sched-2", acceptors);

const [seen1, seen2] = await Promise.all([
  sched1.propose({ runDate: "2026-12-11", workerId: "worker-a" }),
  sched2.propose({ runDate: "2026-12-11", workerId: "worker-b" }),
]);
console.log(seen1.workerId === seen2.workerId); // always true
```

في نشر حقيقي ستفهرس حالة المقبِل بتاريخ التشغيل (نسخة Paxos واحدة لكل قرار)، وتضيف [المهلة](../المهلة/) لكل استدعاء بعيد، وتجعل الفائز يستخدم الاقتراع [رمز التسييج](../رمز-التسييج/) حين يلمس نظام الفوترة.

## متى تستخدمه

- حين يجب أن تتفق مجموعة خوادم على حقيقة واحدة لا يمكن التراجع عنها: قائد، أو مالك قفل، أو إصدار تهيئة، أو الإدخال التالي في سجل.
- حين يجب أن يصمد الأمان تحت تأخيرات رسائل تعسفية وانهيارات خوادم، وتستطيع تشغيل ثلاثة مقبِلين على الأقل.
- حين تبني خدمة تنسيق، أو مخزن بيانات وصفية، أو قاعدة بيانات منسوخة، حيث يرتّب Multi-Paxos أو قريب له السجل.
- حين تحتاج دلالات المقارنة والتعيين على مفتاح واحد عبر النسخ المتماثلة، كما في المعاملات الخفيفة.

## متى لا تستخدمه

- حين تعطيك خدمة تنسيق موجودة (etcd، أو ZooKeeper، أو Consul) أو قاعدة بيانات بكتابات شرطية مسبقًا الاتفاق الذي تحتاجه. استخدمها بدلًا من تنفيذ الإجماع.
- حين تحتاج سجلًا مرتبًا كاملًا بدلًا من قيمة واحدة. فاستخدم [السجل المنسوخ](../السجل-المنسوخ/) مبنيًا على Raft أو Multi-Paxos؛ فتشغيل نسخ أحادية القرار مستقلة لكل إدخال بطيء.
- حين يجب أن يوافق كل مشارك على تغيير، كما عند تثبيت معاملة عبر قواعد بيانات. فذلك التثبيت الذري، مهمة [الإيداع على مرحلتين](../الإيداع-على-مرحلتين/)؛ ولا يحتاج Paxos إلا أغلبية وسيدع مشاركًا معارضًا يُغلب بالأصوات.
- حين قد تكذب العقد أو تُخترق. فـPaxos يتحمل الانهيارات، لا [الأعطال البيزنطية](https://en.wikipedia.org/wiki/Byzantine_fault)؛ وتحتاج بروتوكولًا متحملًا للأعطال البيزنطية.
- حين يكون الاتفاق في النهاية كافيًا. فـ[نشر الشائعات](../نشر-الشائعات/) أو CRDT أرخص بكثير.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| مُثبت الأمان تحت الانهيارات، والضياع، والتأخير، وإعادة الترتيب | صعب الفهم وسهل التنفيذ بشكل خاطئ دقيق |
| يتحمل إخفاق أي أقلية من المقبِلين | رحلتا ذهاب وإياب لكل قرار في صيغته الأساسية |
| لا قائد ثابت مطلوب للأمان | قد يؤخر المقترِحون المتبارزون التقدم بلا حد دون تراجع أو قائد |
| يتعمم إلى السجلات (Multi-Paxos)، والنصابات المرنة، والمسارات السريعة | تترك الورقة إدارة السجل، وتغيير العضوية، واللقطات للمنفّذ |
| يدعم أنظمة إنتاج منشورة على نطاق واسع | يجب أن تكون كل كتابة لمقبِل دائمة، ما يضيف تأخير القرص |

التوتر المحوري بين الأمان والحيوية. لا يتنازل Paxos أبدًا عن الأمان: مهما تأخرت الرسائل، لا تُختار قيمتان أبدًا. والثمن أنه لا يستطيع التعهد بالانتهاء بينما يواصل المقترِحون استباق بعضهم. وتحل الأنظمة العملية ذلك بانتخاب مقترِح مميز (قائد يحمل [عقد الإيجار](../عقد-الإيجار/))، ما يحوّل Paxos إلى بروتوكول سريع برحلة ذهاب وإياب واحدة في الحالة الشائعة، ولا ترجع إلى الجولات الكاملة على مرحلتين إلا حين تتغير القيادة.

## ملاحظات التنفيذ

- **احفظ قبل الرد.** المقبِل الذي ينسى تعهدًا بعد إعادة تشغيل قد يكسر الأمان. وهذه علة التنفيذ الأشيع.
- **اجعل الاقتراعات فريدة.** ضمّن معرّف المقترِح في الاقتراع حتى لا يستخدم مقترِحان الرقم نفسه أبدًا.
- **تراجع عشوائيًا.** مقترِحان يواصلان استباق بعضهما هو الانحباس الحي الكلاسيكي؛ وتصلحه التأخيرات العشوائية أو القائد.
- **استخدم Multi-Paxos للسجلات.** يشغّل قائد مستقر المرحلة 1 مرة واحدة لكل الخانات المستقبلية ثم لا يصدر إلا رسائل المرحلة 2، رحلة ذهاب وإياب واحدة لكل إدخال.
- **تعلّم بكفاءة.** يستطيع المقبِلون إخطار المتعلّمين مباشرة، أو يستطيع المقترِح بث القيمة المختارة بعد المرحلة 2.
- **اقرأ الروايات الهندسية.** تصف «Paxos Made Live» ما اضطرت Google إلى إضافته لبناء Chubby: معالجة تلف القرص، وإيجارات الرئيس، وعضوية المجموعة، واختبارًا مكثفًا.
- **فضّل مكتبة أو خدمة.** ما لم يكن الإجماع منتجك، استخدم etcd، أو ZooKeeper، أو مكتبة مختبرة جيدًا وأنفق جهدك على التطبيق.

## استخدامات معروفة

- تستخدم خدمة الأقفال Chubby من Google بروتوكول Multi-Paxos لنسخ قاعدة بياناتها، كما تصف ورقة Burrows عام 2006 و«Paxos Made Live».
- ينسخ Google Spanner كل تقسيم بيانات بمجموعة Paxos.
- ينفذ Apache Cassandra المعاملات الخفيفة (المقارنة والتعيين) ببروتوكول قائم على Paxos.
- تستخدم مراقبات Ceph خوارزمية Paxos للاتفاق على خريطة العنقود.
- يحل Raft، وZab (ZooKeeper)، وViewstamped Replication المشكلة نفسها بتصاميم وثيقة الصلة.

## أنماط ذات صلة

- [السجل المنسوخ](../السجل-المنسوخ/): يشغّل الإجماع مرة لكل إدخال سجل؛ وMulti-Paxos وRaft محركاه المعتادان.
- [النصاب](../النصاب/): الأغلبيات المتداخلة التي تجعل Paxos آمنًا.
- [ساعة الجيل](../ساعة-الجيل/): الرقم المتزايد رتيبًا الذي يسميه Paxos اقتراعًا.
- [انتخاب القائد](../انتخاب-القائد/): يمكن بناؤه على Paxos، ويستخدم Multi-Paxos قائدًا لتخطي المرحلة 1.
- [الإيداع على مرحلتين](../الإيداع-على-مرحلتين/): يحتاج التثبيت الذري الإجماع التام؛ ويحتاج Paxos أغلبية. ويجمع Paxos Commit بينهما.
- [عقد الإيجار](../عقد-الإيجار/): يعطي قائد Paxos حقًا محدود الزمن للتصرف وحده، لقراءات سريعة ومبارزات أقل.
- [رمز التسييج](../رمز-التسييج/): يحمي الاقتراع المختار الموارد اللاحقة من مقترِح مخلوع.
- [القفل الموزع](../القفل-الموزع/): تطبيق شائع تعتمد صحته على الإجماع تحته.

## المراجع وقراءات إضافية

- Leslie Lamport، «The Part-Time Parliament»، *ACM Transactions on Computer Systems*، 1998. الورقة الأصلية. <https://doi.org/10.1145/279227.279229>
- Leslie Lamport، «Paxos Made Simple»، *ACM SIGACT News*، 2001. النسخة القصيرة بلغة بسيطة. <https://lamport.azurewebsites.net/pubs/paxos-simple.pdf>
- Tushar Chandra وRobert Griesemer وJoshua Redstone، «Paxos Made Live: An Engineering Perspective»، *Proceedings of the 26th ACM Symposium on Principles of Distributed Computing* (PODC)، 2007. <https://doi.org/10.1145/1281100.1281103>
- Mike Burrows، «The Chubby Lock Service for Loosely-Coupled Distributed Systems»، *OSDI*، 2006. <https://www.usenix.org/legacy/event/osdi06/tech/burrows.html>
- Heidi Howard وDahlia Malkhi وAlexander Spiegelman، «Flexible Paxos: Quorum Intersection Revisited»، 2016. <https://arxiv.org/abs/1608.06696>
- Michael J. Fischer وNancy A. Lynch وMichael S. Paterson، «Impossibility of Distributed Consensus with One Faulty Process»، *Journal of the ACM*، 1985. <https://doi.org/10.1145/3149.214121>
- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. يتضمن نمط Paxos. <https://martinfowler.com/articles/patterns-of-distributed-systems/paxos.html>
- ويكيبيديا، «Paxos (computer science)». <https://en.wikipedia.org/wiki/Paxos_(computer_science)>
