---
title: ساعة الجيل
slug: ساعة-الجيل
category: distributed-systems
kind: pattern
summary: رقّم كل فترة قيادة بجيل متزايد رتيبًا، واحفظه، وأرفقه بكل رسالة حتى تستطيع العقد رفض الطلبات من قائد استُبدل مسبقًا.
aliases:
  - ساعة الجيل
  - الحقبة
  - الفترة
  - حقبة القائد
  - Generation Clock
  - Epoch
  - Term
  - Leader epoch
tags:
  - leadership
  - consensus
  - distributed-systems
  - split-brain
related:
  - انتخاب-القائد
  - القائد-والأتباع
  - رمز-التسييج
  - عقد-الإيجار
  - نبضة-القلب
  - ساعة-لامبورت
  - السجل-المنسوخ
  - النصاب
---
# ساعة الجيل

## ملخص

ساعة الجيل عدّاد واحد يزداد بواحد في كل مرة يحصل فيها عنقود على قائد جديد. يختم القائد كل طلب يرسله بجيله، وتتذكر كل عقدة أخرى أعلى جيل رأته وترفض أي شيء أقدم. والقائد الذي أُوقف مؤقتًا، أو انقسم، أو كان ببساطة بطيئًا في ملاحظة استبداله يصبح حينها غير ضار: لحظة يتكلم، يفضحه جيله البائت ويطلب منه العنقود التنحي.

## أسماء أخرى

الحقبة (Epoch، في Zab من ZooKeeper، وحقبة المتحكم وحقبة القائد في Kafka)، والفترة (term، في Raft)، ورقم الاقتراع أو رقم الاقتراح (في Paxos، بدور ذي صلة). ويأتي اسم «ساعة الجيل» (Generation Clock) من فهرس Unmesh Joshi.

## الغرض

كشف القادة البائتين وتحييدهم بإعطاء كل فترة قيادة هوية فريدة مرتبة تستطيع كل العقد مقارنتها برخص وتنجو من إعادات التشغيل.

## المشكلة

تخيّل سجل أحداث طلبات منسوخًا بثلاث عقد. العقدة A القائد وتنسخ كل طلب جديد إلى B وC. ويجمّد توقف [جمع قمامة](https://en.wikipedia.org/wiki/Garbage_collection_(computer_science)) طويل A اثنتي عشرة ثانية. فتكف B وC عن تلقي [نبضة القلب](../نبضة-القلب/)، وتقرران أن A ميتة، وتنتخبان B قائدًا جديدًا. وتبدأ B قبول الطلبات.

ثم تستيقظ A. ومن وجهة نظر A، لم يحدث شيء: كانت آخر تعليماتها «انسخ الطلب 9001 إلى التابعين»، فتفعل. فتتلقى C طلب إلحاق من A وطلب إلحاق من B لموضع السجل نفسه. أيهما ينبغي أن تقبل؟

بلا معلومات إضافية، لا تستطيع C التمييز. كلاهما يدّعي أنه القائد. فإن قبلت C كتابة A، قد تكتب فوق طلب أقرّت به B مسبقًا لعميل. وسؤال «من القائد؟» عبر الطوابع الزمنية لا يساعد أيضًا: تختلف ساعتا A وB الجداريتان، ولم تتوقف ساعة A أثناء توقفها. ما تحتاجه C قيمة تقول أي قائد أحدث، مستقلة عن الساعات وعما تعتقده أي عقدة عن نفسها.

## السياق والقوى المؤثرة

- **قد يُستبدل القادة دون أن يعرفوا.** التوقفات، والانقسامات، والشبكات البطيئة تتيح لقائد قديم مواصلة التصرف بعد أن مضى العنقود.
- **لا تستطيع الساعات الجدارية ترتيب القيادة.** يجعل [انجراف الساعة](https://en.wikipedia.org/wiki/Clock_drift) وتعديلات مزامنة الوقت الطوابع الزمنية غير موثوقة لهذا.
- **يجب أن يكون الفحص رخيصًا.** يعمل على كل طلب يتلقاه تابع.
- **يجب ألا تعيد إعادات التشغيل ضبط التاريخ.** العقدة التي تُعاد تشغيلها وتنسى الجيل الحالي قد تقبل قائدًا بائتًا مجددًا.
- **تغييرات القيادة وحدها المهمة هنا.** لا تحتاج ترتيب كل حدث، بل فقط تمييز فترة قيادة عن التالية.

## الحل

احتفظ بعدد صحيح، الجيل، على كل عقدة، وخزّنه بشكل دائم. وكلما بدأت عقدة انتخابًا أو أصبحت قائدًا، تزيد الجيل إلى ما بعد أي قيمة رأتها وتحفظ القيمة الجديدة قبل استخدامها. فالعقدة التي تفوز بانتخاب عبر [النصاب](../النصاب/) من الأصوات تحمل لذلك جيلًا لم يملكه أي قائد سابق.

تحمل كل رسالة من قائد جيله. ويطبّق كل مستلم ثلاث قواعد:

1. **أدنى من جيلي**: ارفض، وأجب بجيلي الحالي حتى يعرف المرسِل أنه بائت.
2. **أعلى من جيلي**: تبنَّ الجيل الجديد، واحفظه، وإن كنت قائدًا أو مرشحًا، تنحَّ إلى تابع.
3. **مساوٍ لجيلي**: عالج بشكل طبيعي.

يتنحى القائد المخلوع فورًا عند تلقي رفض يحمل جيلًا أعلى. ويمكن أيضًا وسم البيانات التي يكتبها السجل بالجيل الذي أنتجها، ما يساعد التابعين على إيجاد الإدخالات التي كتبها قائد لم يُثبّتها قط واقتطاعها.

المشاركون:

- **الجيل**: عدد صحيح متزايد رتيبًا، مخزن بشكل دائم على كل عقدة.
- **القائد**: يحصل على جيل جديد عند الانتخاب ويرفقه بكل طلب.
- **التابعون**: يقارنون الأجيال الواردة بجيلهم ويرفضون البائتة.
- **آلية الانتخاب**: تقرر أي عقدة تحصل على الجيل الجديد؛ انظر [انتخاب القائد](../انتخاب-القائد/).

ساعة الجيل قريب ضيق لـ[ساعة لامبورت](../ساعة-لامبورت/). كلتاهما عدّادات منطقية ترتّب الأشياء بلا وقت جداري، لكن ساعة Lamport تتقدم مع كل حدث لترتيبها كلها، بينما لا يتقدم الجيل إلا حين تتغير القيادة، لترتيب القادة.

## البنية

```mermaid
sequenceDiagram
    participant A as Node A (old leader)
    participant B as Node B
    participant C as Node C
    Note over A,C: generation 4, A is leader
    Note over A: long GC pause
    B->>C: request vote, generation 5
    C-->>B: vote granted, C now at generation 5
    Note over B: B is leader in generation 5
    B->>C: append(order 9001), generation 5
    C-->>B: ok
    Note over A: A resumes
    A->>C: append(order 9001), generation 4
    C-->>A: rejected, current generation is 5
    Note over A: A steps down to follower
```

ينقل انتخاب B العنقود إلى الجيل 5. وتحفظ C الرقم 5 بمجرد أن تصوّت. وحين تستيقظ A وترسل طلبًا من الجيل 4، ترفضه C وتخبر A بالجيل الحالي. فتعرف A أنها استُبدلت وتصبح تابعًا، دون حاجة أي عقدة إلى استشارة ساعة.

## مثال

يبيّن المثال نسخة متماثلة واحدة من سجل أحداث الطلبات. يُحمَّل الجيل من التخزين الدائم عند البدء ويُحفظ قبل استخدامه، فلا يستطيع انهيار جعل العقدة تنساه.

```typescript
interface OrderEvent {
  orderId: string;
  type: "placed" | "paid" | "shipped";
  generation: number; // the leadership period that wrote this entry
}

interface GenerationStore {
  load(): Promise<number>;
  save(generation: number): Promise<void>; // must be durable (fsync) before resolving
}

interface AppendRequest {
  leaderId: string;
  generation: number;
  entries: Omit<OrderEvent, "generation">[];
}

type AppendResponse =
  | { ok: true; generation: number }
  | { ok: false; generation: number; reason: "stale-generation" };

export class StaleLeaderError extends Error {
  constructor(readonly currentGeneration: number) {
    super(`leadership lost: cluster is at generation ${currentGeneration}`);
    this.name = "StaleLeaderError";
  }
}

export class OrderLogReplica {
  private role: "leader" | "follower" = "follower";
  private readonly log: OrderEvent[] = [];

  private constructor(
    readonly id: string,
    private generation: number,
    private readonly store: GenerationStore,
  ) {}

  static async open(id: string, store: GenerationStore): Promise<OrderLogReplica> {
    return new OrderLogReplica(id, await store.load(), store);
  }

  get currentGeneration(): number {
    return this.generation;
  }

  // Called when this node starts an election; votes are collected elsewhere.
  async nextGenerationForElection(): Promise<number> {
    const next = this.generation + 1;
    await this.store.save(next);
    this.generation = next;
    return next;
  }

  becomeLeader(wonGeneration: number): void {
    if (wonGeneration !== this.generation) throw new StaleLeaderError(this.generation);
    this.role = "leader";
  }

  async handleAppend(request: AppendRequest): Promise<AppendResponse> {
    if (request.generation < this.generation) {
      return { ok: false, generation: this.generation, reason: "stale-generation" };
    }
    if (request.generation > this.generation) {
      await this.adopt(request.generation);
    }
    for (const entry of request.entries) this.log.push({ ...entry, generation: request.generation });
    return { ok: true, generation: this.generation };
  }

  async replicate(
    entries: Omit<OrderEvent, "generation">[],
    followers: { send(request: AppendRequest): Promise<AppendResponse> }[],
  ): Promise<void> {
    if (this.role !== "leader") throw new StaleLeaderError(this.generation);
    const request: AppendRequest = { leaderId: this.id, generation: this.generation, entries };
    const responses = await Promise.allSettled(followers.map((f) => f.send(request)));

    for (const result of responses) {
      if (result.status === "fulfilled" && !result.value.ok && result.value.generation > this.generation) {
        await this.adopt(result.value.generation);
        throw new StaleLeaderError(result.value.generation);
      }
    }
    for (const entry of entries) this.log.push({ ...entry, generation: this.generation });
  }

  private async adopt(generation: number): Promise<void> {
    await this.store.save(generation); // persist before acting on it
    this.generation = generation;
    this.role = "follower";
  }
}
```

هنا سيناريو المشكلة، مُمثَّلًا مقابل الصنف. وسينتظر نظام حقيقي أيضًا نصابًا من الإقرارات قبل التثبيت، وهو ما يتركه هذا المثال لـ[القائد والأتباع](../القائد-والأتباع/).

```typescript
declare function fileStore(path: string): GenerationStore;

const c = await OrderLogReplica.open("node-c", fileStore("/var/lib/orders/c/generation"));

// B won the election for generation 5 and replicates first.
const fromB = await c.handleAppend({
  leaderId: "node-b",
  generation: 5,
  entries: [{ orderId: "9001", type: "placed" }],
});
console.log(fromB); // { ok: true, generation: 5 }

// A wakes from its pause, still believing it leads generation 4.
const fromA = await c.handleAppend({
  leaderId: "node-a",
  generation: 4,
  entries: [{ orderId: "9001", type: "paid" }],
});
console.log(fromA); // { ok: false, generation: 5, reason: "stale-generation" }
```

حين يرى استدعاء `replicate` لدى A تلك الاستجابة، تتبنى الجيل 5، وتصبح تابعًا، وترمي `StaleLeaderError`، التي تحوّلها معالجات طلباتها إلى رد «لست القائد، أعد المحاولة مقابل node-b» للعملاء.

## متى تستخدمه

- حين ينتخب عنقود قائدًا، وقد يواصل قائد قديم التصرف بعد استبداله.
- حين يجب أن يقرر التابعون، لكل رسالة، إن كانوا سيطيعون المرسِل.
- حين تنسخ سجلًا وتحتاج تمييز الإدخالات المكتوبة تحت قائد عن المكتوبة تحت آخر، لاقتطاع الإدخالات المتعارضة بعد التحويل الاحتياطي.
- حين يوزع المتحكمون أو المنسّقون تعيينات (أقسام، أو شظايا، أو مهام)، ويجب تجاهل التعيينات من متحكم مخلوع.
- حين يخزّن العملاء «من القائد» مؤقتًا ويحتاجون طريقة رخيصة لمعرفة أن مخزنهم المؤقت بائت.

## متى لا تستخدمه

- حين لا يوجد قائد. فالأنظمة الندية التي تقبل الكتابات في أي مكان تحتاج تاريخًا لكل نسخة متماثلة، مثل [متجه الإصدارات](../متجه-الإصدارات/)، لا عدّاد قيادة واحدًا.
- حين تحتاج ترتيب أحداث عادية، لا فترات قيادة؛ فذلك [ساعة لامبورت](../ساعة-لامبورت/) أو [الساعة المنطقية الهجينة](../الساعة-المنطقية-الهجينة/).
- حين يكون المورد المحمي خارج العنقود (مخزن ملفات، أو واجهة دفع برمجية) ولا يفهم أرقام أجيالك. فمرّر الرقم بوصفه [رمز التسييج](../رمز-التسييج/) واجعل المورد يفحصه.
- حين لا تستطيع تخزين العدّاد بشكل دائم. فالجيل الذي يُعاد ضبطه عند إعادة التشغيل يكسر الضمان؛ أصلح التخزين أولًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يكشف القادة البائتين دون الوثوق بأي ساعة | يتطلب كتابة دائمة مع كل تغيير جيل |
| مقارنة عدد صحيح واحدة لكل رسالة، رخيصة وسهلة التسجيل | لا يحمي إلا المكونات التي تفحص الجيل |
| يعرف القادة المخلوعون سريعًا ويتنحون من تلقاء أنفسهم | قد يظل قائد قديم منقسم يخدم قراءات بائتة حتى يسمع من العنقود |
| وسم البيانات بالأجيال يبسّط تسوية السجل بعد التحويل الاحتياطي | الانتخابات التي تواصل الإخفاق تستهلك الأجيال وقد تخفي عدم الاستقرار |
| يعمل مع أي آلية انتخاب | لا يعطي أي ترتيب للأحداث داخل جيل |

التوتر المحوري أن ساعة الجيل تفاعلية بحتة. لا تستطيع منع قائد قديم من التصرف؛ بل تضمن فقط أن كل عقدة تسمع من القائد القديم تتجاهله. وأي شيء يفعله القائد القديم دون الاتصال بعقدة تعرف الجيل الجديد (خدمة القراءات من الحالة المحلية، أو استدعاء واجهة برمجية خارجية) يتسلل. أغلق تلك الفجوة بجمع الأجيال مع [عقد الإيجار](../عقد-الإيجار/) يجب أن يحمله القائد القديم لخدمة القراءات، ومع رموز التسييج عند الموارد الخارجية.

## ملاحظات التنفيذ

- **احفظ قبل أن تستخدم.** احفظ الجيل الجديد بشكل دائم قبل إرسال أي رسالة تحمله، وقبل الإقرار بطلب رفعه.
- **أجب بجيلك عند الرفض.** هكذا يعرف قائد بائت أنه بائت.
- **يتبنى التابعون الأجيال الأعلى من أي رسالة،** بما فيها الأصوات ونبضات القلب، لا طلبات الإلحاق فقط.
- **وسِّم إدخالات السجل.** يخزّن Raft الفترة مع كل إدخال؛ وعند التعارض، يقتطع التابع الإدخالات التي لا تطابق فترتها فترة القائد.
- **الأجيال لكل مجموعة.** في نظام مقسّم، لكل مجموعة نسخ متماثلة لقسم جيلها؛ ويحتفظ Kafka بحقبة قائد لكل قسم وحقبة متحكم منفصلة للمتحكم.
- **يستطيع العملاء حمله أيضًا.** تضمين الجيل في البيانات الوصفية المرئية للعملاء يتيح للعملاء كشف تغيير القائد وتحديث توجيههم.
- **اختبر بتوقفات محقونة.** جمّد عملية القائد في عنقود اختبار وتأكد من أن كتاباته تُرفض حين يستأنف.

## استخدامات معروفة

- يسمي Raft الجيل «فترة» (term)؛ ويحملها كل استدعاء إجراء بعيد، والعقدة التي ترى فترة أعلى تعود إلى تابع. ويستخدم etcd، وConsul، وTiKV خوارزمية Raft.
- يستخدم بروتوكول Zab في Apache ZooKeeper حقبة، مضمّنة في الـ32 بت العليا من كل معرّف معاملة (zxid).
- يستخدم Apache Kafka حقبة متحكم لرفض الأوامر من متحكم بائت وحقبة قائد لكل قسم لتسوية سجلات النسخ المتماثلة بعد تغييرات القائد.
- يستخدم مقترحو Paxos أرقام اقتراع حتى يستطيع المقبلون رفض الاقتراحات من جولات مستبدلة.

## أنماط ذات صلة

- [انتخاب القائد](../انتخاب-القائد/): يقرر من يقود؛ وتخبر ساعة الجيل الجميع أي انتخاب كان الأحدث.
- [القائد والأتباع](../القائد-والأتباع/): بنية النسخ التي تحمل رسائلها الجيل.
- [رمز التسييج](../رمز-التسييج/): الفكرة نفسها مطبقة عند مورد خارجي، تصدرها عادةً خدمة أقفال.
- [عقد الإيجار](../عقد-الإيجار/): يحد كم يجوز لقائد التصرف بلا تأكيد؛ ويكمّل الرفض اللاحق للجيل.
- [نبضة القلب](../نبضة-القلب/): تحمل نبضات قلب القائد الجيل، وهو كثيرًا ما يكون كيف يعرف قائد بائت باستبداله.
- [ساعة لامبورت](../ساعة-لامبورت/): ساعة منطقية لكل الأحداث بدلًا من تغييرات القيادة.
- [السجل المنسوخ](../السجل-المنسوخ/): يسم كل إدخال بجيله لحل التعارضات بعد التحويل الاحتياطي.
- [النصاب](../النصاب/): يضمن ألا يستطيع إلا مرشح واحد الفوز بجيل معين.

## المراجع وقراءات إضافية

- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. فصل «Generation Clock». <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi، «Generation Clock»، martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/generation.html>
- Diego Ongaro وJohn Ousterhout، «In Search of an Understandable Consensus Algorithm»، USENIX Annual Technical Conference، 2014. يقدّم القسم 5.1 الفترات. <https://raft.github.io/raft.pdf>
- Leslie Lamport، «Paxos Made Simple»، *ACM SIGACT News* 32(4)، 2001.
- Flavio P. Junqueira وBenjamin C. Reed وMarco Serafini، «Zab: High-performance broadcast for primary-backup systems»، Proceedings of the IEEE/IFIP International Conference on Dependable Systems and Networks (DSN)، 2011.
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017، الفصلان 8 و9 عن رموز التسييج وأرقام الحقب. <https://dataintensive.net/>
- توثيق Apache Kafka. <https://kafka.apache.org/documentation/>
- ويكيبيديا، «Raft (algorithm)». <https://en.wikipedia.org/wiki/Raft_(algorithm)>
