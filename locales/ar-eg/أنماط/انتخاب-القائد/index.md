---
title: انتخاب القائد
slug: انتخاب-القائد
category: distributed-systems
kind: pattern
summary: اجعل مجموعة من النسخ القابلة للتبادل تتفق على واحدة منها بالضبط لتنسيق العمل المشترك، واختر بديلًا تلقائيًا حين تخفق.
aliases:
  - انتخاب القائد
  - انتخاب الرئيس
  - Leader Election
  - Master Election
tags:
  - coordination
  - high-availability
  - cloud
  - distributed-systems
related:
  - القائد-والأتباع
  - عقد-الإيجار
  - رمز-التسييج
  - ساعة-الجيل
  - نبضة-القلب
  - القفل-الموزع
  - القائد-الناشئ
  - النصاب
---
# انتخاب القائد

## ملخص

انتخاب القائد كيفية اختيار مجموعة من النسخ المتطابقة واحدة منها لأداء عمل يجب أن يحدث في مكان واحد بالضبط: تشغيل مهمة مجدولة، أو تعيين الأقسام، أو ترتيب الكتابات. يحتفظ القائد المنتخب بالدور حتى يخفق أو يتخلى عنه، ويقف الآخرون جاهزين للتولي. وإن أُحسن، لا يوجد أبدًا أكثر من قائد واحد تسري أفعاله، وتبقى الفجوة بلا قائد قصيرة.

## أسماء أخرى

انتخاب الرئيس (Master Election، استخدام أقدم). وفي فهارس معمارية السحابة يظهر ببساطة نمطَ انتخاب القائد.

## الغرض

تنسيق أفعال مجموعة من النسخ المتعاونة بانتخاب واحدة قائدًا مسؤولًا عن إدارة الأخريات أو عن أداء مهمة يجب ألا تعمل بتزامن، وكشف إخفاقه حتى يتولى قائد جديد دون تدخل بشري.

## المشكلة

تعمل خدمة فوترة ست حاويات متطابقة خلف موازن حمل. وكل ليلة في الساعة 01:00 يجب أن تولّد فواتير اليوم السابق. فإن لم تشغّل أي نسخة المهمة، لا يُفوتَر العملاء. وإن شغّلتها اثنتان، يُفوتَر العملاء مرتين.

تضع النسخة الأولى جدول cron في حاوية واحدة معيّنة، «billing-0». وينجح ذلك حتى تُعاد جدولة billing-0 إلى مضيف آخر في 00:59 وتعود في 01:03، بعد الإطلاق. وتتيح النسخة الثانية لكل حاوية تشغيل المهمة وتعتمد على قيد تفرّد في قاعدة البيانات لإيقاف التكرارات، ما ينجح لصفوف الفواتير لكن لا لرسائل البريد واستدعاءات مزوّد الدفع التي تجريها المهمة أيضًا.

ما تريده فعلًا أن تتفق الحاويات الست، باستمرار، على أيها المسؤولة، وأن تعرف تلك أنها المسؤولة، وأن يلاحظ الآخرون سريعًا حين تختفي. وتريد أيضًا ألا يستطيع قائد أُوقف مؤقتًا (بجمع قمامة طويل، أو آلة افتراضية مجمدة، أو انقسام شبكة) إحداث ضرر حين يستيقظ معتقدًا أنه لا يزال يقود.

## السياق والقوى المؤثرة

- **النسخ قابلة للتبادل والتخلص.** قد تُوقف أيٌّ منها، أو تُنقل، أو تُزال بالتوسيع في أي وقت.
- **بعض العمل يجب أن يحدث مرة واحدة بالضبط في كل مرة.** التنفيذ المتزامن يسبب تكرارات، أو تعارضات، أو حالة مشتركة تالفة.
- **كشف الإخفاق غير مثالي.** القائد الذي يكف عن الإجابة قد يكون ميتًا، أو بطيئًا، أو مقطوعًا. ولا تستطيع التمييز من الخارج.
- **تنجرف الساعات وتتوقف العمليات.** قد يعتقد قائد أن فترته صالحة لثوانٍ بعد أن مضى الجميع.
- **للانتخابات كلفة في التوفر.** بينما لا يوجد قائد، يتوقف العمل المنسّق. والمهل القصيرة تقلّص تلك الفجوة لكنها تطلق انتخابات كاذبة.
- **قد تكون البنية التحتية موجودة مسبقًا.** توفر منصات كثيرة مخزنًا متسقًا (etcd، أو Apache ZooKeeper، أو إيجار كتلة سحابية، أو قاعدة بيانات) يستطيع تحكيم الانتخابات نيابة عنك.

## الحل

استخدم مصدر حقيقة واحدًا يستطيع اتخاذ قرار ذري متسق، واجعل القيادة مطالبة محدودة الزمن عليه.

هناك نهجان واسعان:

- **التفويض إلى خدمة تنسيق.** تتنافس النسخ لإنشاء سجل أو تجديده بدلالات المقارنة والتعيين ومدة حياة: [عقد الإيجار](../عقد-الإيجار/). والتي تنجح قائد حتى ينتهي الإيجار. وتعمل كائنات Lease في Kubernetes، وواجهة الانتخاب البرمجية في etcd، والعقد التسلسلية العابرة في ZooKeeper، وإيجارات الكتل في التخزين السحابي كلها بهذه الطريقة. وهذا ما ينبغي أن يستخدمه أغلب مطوري التطبيقات.
- **تشغيل خوارزمية انتخاب بين العقد نفسها.** تصوّت العقد، والمرشح الذي يجمع [النصاب](../النصاب/) من الأصوات لفترة جديدة يفوز، كما في Raft. وتختار الخوارزميات الكلاسيكية مثل [خوارزمية المتنمر](https://en.wikipedia.org/wiki/Bully_algorithm) العقدة ذات أعلى معرّف. وهكذا تنفذ خدمات التنسيق وقواعد البيانات [القائد والأتباع](../القائد-والأتباع/) داخليًا.

في الحالتين، تحصل كل فترة قيادة جديدة على رقم متزايد تمامًا، [ساعة الجيل](../ساعة-الجيل/). ويمرر القائد ذلك الرقم مع كل فعل يؤثر في الموارد المشتركة، وترفض تلك الموارد الأفعال الحاملة لرقم أقدم. وذلك الرقم [رمز التسييج](../رمز-التسييج/)، وهو ما يجعل قائدًا سابقًا متوقفًا غير ضار.

المشاركون:

- **المرشحون**: النسخ التي تريد القيادة.
- **الحَكَم**: المخزن المتسق أو النصاب الذي يقرر من فاز.
- **القائد**: الفائز؛ يجدد مطالبته ويؤدي العمل المنسّق.
- **التابعون**: الخاسرون؛ يراقبون انقضاء مطالبة القائد.
- **الموارد المحمية**: قواعد بيانات أو خدمات تفحص رموز التسييج.

## البنية

```mermaid
stateDiagram-v2
    [*] --> Follower
    Follower --> Candidate: lease missing or expired
    Candidate --> Leader: compare-and-set won (generation + 1)
    Candidate --> Follower: another instance won
    Leader --> Leader: renewal succeeded
    Leader --> Follower: renewal failed or local deadline passed
    Leader --> [*]: graceful shutdown releases lease
```

تبدأ كل نسخة تابعًا وتقرأ سجل الإيجار دوريًا. فإن كان السجل مفقودًا أو منتهيًا، تحاول المطالبة به بمقارنة وتعيين ترفع الجيل. وتنجح مطالبة واحدة بالضبط. ويجدد الفائز بمؤقت داخل مدة الإيجار بفارق كبير. وإن أخفق تجديد، أو لم يستطع القائد التجديد قبل موعده النهائي المحافظ، يتوقف عن القيادة فورًا، حتى لو لم يكن متأكدًا أن أحدًا آخر تولى.

## مثال

يعمل المنتخِب أدناه مقابل أي مخزن يقدّم مقارنة وتعيينًا بالإصدارات، مثل etcd، أو صف SQL بعمود إصدار، أو كائنات Lease في Kubernetes. ولا يستخدم وقت الساعة الجدارية إلا للانتهاء المشترك وساعة رتيبة محلية لتقرير متى يتنحى.

```typescript
export interface LeaseRecord {
  holder: string;
  generation: number;
  expiresAt: number; // wall-clock epoch milliseconds, shared by all candidates
}

export interface LeaseStore {
  read(key: string): Promise<{ record: LeaseRecord; version: number } | undefined>;
  /** Writes only if the stored version still equals expectedVersion (null means "must not exist"). */
  compareAndSet(key: string, expectedVersion: number | null, record: LeaseRecord): Promise<boolean>;
  delete(key: string, expectedVersion: number): Promise<void>;
}

export interface Leadership {
  generation: number; // use as the fencing token
  signal: AbortSignal; // aborted the moment leadership is lost
}

export interface ElectorOptions {
  leaseMs: number;
  renewEveryMs: number;
  clockSkewMs: number;
  wallClock?: () => number;
  monotonic?: () => number;
}

export class LeaderElector {
  private version: number | null = null;
  private current: { generation: number; controller: AbortController; deadline: number } | undefined;
  private timers: ReturnType<typeof setInterval>[] = [];
  private inFlight = false;
  private readonly wallClock: () => number;
  private readonly monotonic: () => number;

  constructor(
    private readonly store: LeaseStore,
    private readonly key: string,
    private readonly candidateId: string,
    private readonly options: ElectorOptions,
    private readonly onElected: (leadership: Leadership) => void,
  ) {
    this.wallClock = options.wallClock ?? Date.now;
    this.monotonic = options.monotonic ?? (() => performance.now());
  }

  get isLeader(): boolean {
    return this.current !== undefined && this.monotonic() < this.current.deadline;
  }

  start(): void {
    void this.tick();
    this.timers.push(
      setInterval(() => void this.tick(), this.options.renewEveryMs),
      setInterval(() => this.checkDeadline(), 250), // watchdog, independent of the store
    );
  }

  async stop(): Promise<void> {
    for (const timer of this.timers) clearInterval(timer);
    if (this.current && this.version !== null) await this.store.delete(this.key, this.version);
    this.stepDown();
  }

  private async tick(): Promise<void> {
    if (this.inFlight) return; // a slow store must not cause overlapping claims
    this.inFlight = true;
    const startedAt = this.monotonic();
    try {
      const existing = await this.store.read(this.key);
      const now = this.wallClock();
      const mine = existing?.record.holder === this.candidateId && this.current !== undefined;
      const expired = !existing || now > existing.record.expiresAt + this.options.clockSkewMs;

      if (!mine && !expired) {
        this.stepDown(); // someone else holds a valid lease
        return;
      }

      const generation = mine ? existing!.record.generation : (existing?.record.generation ?? 0) + 1;
      const record: LeaseRecord = { holder: this.candidateId, generation, expiresAt: now + this.options.leaseMs };
      const won = await this.store.compareAndSet(this.key, existing?.version ?? null, record);
      if (!won) {
        this.stepDown();
        return;
      }

      this.version = (existing?.version ?? 0) + 1;
      // Count the lease from when we started asking, minus a safety margin.
      const deadline = startedAt + this.options.leaseMs - this.options.clockSkewMs;
      if (this.current) {
        this.current.deadline = deadline;
      } else {
        const controller = new AbortController();
        this.current = { generation, controller, deadline };
        this.onElected({ generation, signal: controller.signal });
      }
    } catch (error) {
      console.warn("lease renewal failed", error); // the watchdog steps down if this persists
    } finally {
      this.inFlight = false;
    }
  }

  private checkDeadline(): void {
    if (this.current && this.monotonic() >= this.current.deadline) this.stepDown();
  }

  private stepDown(): void {
    if (!this.current) return;
    this.current.controller.abort(new Error("leadership lost"));
    this.current = undefined;
    this.version = null;
  }
}
```

يفترض المثال أن المخزن يزيد الإصدار بواحد مع كل كتابة ناجحة. وتشغّل كل حاوية فوترة المنتخِب؛ ولا يشغّل المهمة الليلية إلا القائد، وتتوقف المهمة بمجرد فقدان القيادة. وتحمل كل كتابة إلى قاعدة بيانات الفواتير الجيل رمزَ تسييج.

```typescript
interface InvoiceRepository {
  customersToBill(day: string): Promise<string[]>;
  /** Rejects the write if a newer fencing token has already been recorded for this day. */
  createInvoice(customerId: string, day: string, fencingToken: number): Promise<void>;
}

declare const leaseStore: LeaseStore;
declare const invoices: InvoiceRepository;
declare function previousDay(): string;
declare function waitUntilNextRun(signal: AbortSignal): Promise<void>;

const elector = new LeaderElector(
  leaseStore,
  "billing/nightly-invoicing",
  process.env.HOSTNAME ?? "billing-local",
  { leaseMs: 15_000, renewEveryMs: 5_000, clockSkewMs: 1_000 },
  ({ generation, signal }) => void runInvoicingWhileLeader(generation, signal),
);

async function runInvoicingWhileLeader(fencingToken: number, signal: AbortSignal): Promise<void> {
  console.info("elected leader for nightly invoicing, generation " + fencingToken);
  while (!signal.aborted) {
    await waitUntilNextRun(signal);
    const day = previousDay();
    for (const customerId of await invoices.customersToBill(day)) {
      if (signal.aborted) return; // stop the moment we are no longer leader
      await invoices.createInvoice(customerId, day, fencingToken);
    }
  }
}

elector.start();
process.once("SIGTERM", () => void elector.stop());
```

طبقتان تحميان الفواتير. توقف إشارة الإجهاض قائدًا يعرف أنه فقد الإيجار. ويوقف رمز التسييج قائدًا لا يعرف، مثل حاوية تجمدت 20 ثانية في منتصف الحلقة: حين تستأنف وتستدعي `createInvoice` بالجيل 41، يكون المستودع قد رأى الجيل 42 مسبقًا فيرفض.

## متى تستخدمه

- حين يجب أن تعمل مهمة على نسخة واحدة بالضبط في كل مرة: المهام المجدولة، أو تعيين أقسام الطوابير، أو مسخّنات الذاكرة المؤقتة، أو جولات التنظيف.
- حين تكون نسخ خدمتك متطابقة وقد تأتي وتذهب، فلا يمكن تعيين واحدة في التهيئة.
- حين يحتاج عنقود منسّقًا واحدًا لترتيب العمليات أو حمل البيانات الوصفية، وهو أساس [القائد والأتباع](../القائد-والأتباع/).
- حين تشغّل مسبقًا، أو تستطيع استخدام، مخزنًا متسقًا يدعم المقارنة والتعيين مع انتهاء صلاحية.
- حين يكون توقف قصير في العمل المنسّق أثناء التحويل الاحتياطي (ثوانٍ) مقبولًا.

## متى لا تستخدمه

- حين يمكن تقسيم العمل بحيث تعالج كل نسخة حصتها بأمان، مثل [المستهلكون المتنافسون](../المستهلكون-المتنافسون/) على طابور. فلا منسّق يعني لا انتخاب ولا نقطة إبطاء واحدة.
- حين تحتاج إقصاءً متبادلًا قصير العمر حول عملية واحدة على مورد واحد، لا دورًا طويل العمر. فاستخدم [القفل الموزع](../القفل-الموزع/)، المبني على آليات الإيجار نفسها لكنه يُحرَّر بعد كل عملية.
- حين تكون العضوية مرتبة ومستقرة مسبقًا، وتستطيع اشتقاق القائد بلا تصويت، مثل «أقدم عضو في العنقود». فذلك [القائد الناشئ](../القائد-الناشئ/).
- حين تكون التكرارات غير ضارة أو يمكن جعلها غير ضارة بعمليات متساوية القوى. فتشغيل المهمة في كل مكان وإزالة التكرار قد يكون أبسط.
- حين لا تستطيع توفير حَكَم متسق. فالانتخاب على مخزن متسق في النهاية، أو بالمهل وحدها، قد ينتخب قائدين في آن.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| نسخة واحدة بالضبط تنسّق، ما يزيل التعارضات | يترك التحويل الاحتياطي للقائد فجوة بنحو مدة الإيجار |
| التحويل الاحتياطي تلقائي ولا يحتاج مشغّلًا | الحَكَم تبعية حرجة يجب أن تكون هي نفسها عالية التوفر |
| يعمل مع نسخ عادية متطابقة قابلة للتخلص | يظل القادة السابقون المتوقفون أو المنقسمون قادرين على التصرف ما لم تفحص الموارد رموز التسييج |
| يبني على لبنات متاحة على نطاق واسع (etcd، وZooKeeper، والإيجارات السحابية) | قد يصبح القائد عنق زجاجة إن رُكّز عمل كثير جدًا |
| تجعل الأجيال تاريخ القيادة قابلًا للتدقيق | يتطلب انحراف الساعات والمهل ضبطًا حذرًا محافظًا |

التوتر المحوري بين سرعة الكشف والتحويلات الاحتياطية الكاذبة. الإيجار القصير يعني استبدال قائد ميت سريعًا، لكن توقف جمع قمامة أو عثرة شبكة قد يكلّف قائدًا سليمًا دوره، مسببًا تقلبًا وعمل بدء مكررًا. والإيجار الطويل مستقر لكنه يترك العمل غير منجز أطول بعد إخفاق حقيقي. اختر الإيجار من الانقطاع الذي تتحمله، ثم اجعل أفعال القائد آمنة بصرف النظر عن التوقيت برموز التسييج، لأنه لا إعداد مهلة يستطيع استبعاد اعتقاد نسختين أنهما تقودان في اللحظة نفسها.

## ملاحظات التنفيذ

- **يجب أن يتنحى القائد بساعته.** لا تنتظر أن يُقال لك. تتبّع موعدًا نهائيًا محليًا من حين أرسلت طلب التجديد، بساعة رتيبة، وتوقف عن العمل حين يمر.
- **جدّد داخل الإيجار بفارق كبير.** التجديد كل ثلث مدة الإيجار يتحمل تجديدًا أو اثنين مخفقين.
- **سيّج كل أثر جانبي.** مرّر الجيل إلى قواعد البيانات والخدمات واجعلها ترفض القيم الأقدم. ويبيّن مقال Martin Kleppmann عن الأقفال الموزعة لماذا لا تستطيع الإيجارات وحدها ضمان الأمان.
- **حرّر عند الإيقاف.** احذف الإيجار أو أنهِه أثناء الإيقاف الرشيق حتى يتولى خلف فورًا بدلًا من بعد مهلة.
- **راقب بدلًا من الاستطلاع حيث تستطيع.** تُخطر مراقبات ZooKeeper وواجهة الانتخاب البرمجية في etcd التابعين لحظة اختفاء مفتاح القائد.
- **تجنب القطيع.** في ZooKeeper، يراقب كل مرشح العقدة السابقة مباشرة لعقدته في التسلسل فقط، بدلًا من أن يراقب الجميع القائد، فيوقظ تغيير القائد عملية واحدة بدلًا من مئات.
- **اكشف القيادة.** أبلغ عن «هل هو قائد» والجيل الحالي مقاييسَ. ونسختان تبلغان القيادة في آن تنبيه، لا فضول.

## استخدامات معروفة

- تستخدم مكوّنات مستوى التحكم في Kubernetes مثل مدير المتحكمات والمُجدول كائنات Lease لانتخاب القائد، وتقدّم مكتبة client-go مساعد انتخاب قائد للمتحكمات المخصصة.
- يوفر etcd واجهة انتخاب برمجية في حزمة التزامن لديه، مبنية على الإيجارات والمراجعات.
- يوثّق Apache ZooKeeper وصفة انتخاب قائد باستخدام العقد التسلسلية العابرة.
- تنتخب الأنظمة القائمة على Raft مثل etcd، وHashiCorp Consul، وCockroachDB القادة بتصويت الأغلبية لكل فترة.
- صُممت خدمة الأقفال Chubby من Google إلى حد كبير لدعم انتخاب القائد لأنظمة مثل Google File System وBigtable.
- تصف إرشادات نمط انتخاب القائد في Azure استخدام إيجار كتلة تخزين إقصاءً متبادلًا بين نسخ الخدمات السحابية.

## أنماط ذات صلة

- [القائد والأتباع](../القائد-والأتباع/): ترتيب النسخ الذي يجعله انتخاب القائد ممكنًا.
- [عقد الإيجار](../عقد-الإيجار/): المطالبة محدودة الزمن التي تعتمد عليها أغلب الانتخابات العملية.
- [رمز التسييج](../رمز-التسييج/): رقم الجيل الذي يجعل القادة البائتين غير ضارين.
- [ساعة الجيل](../ساعة-الجيل/): ترقّم كل فترة قيادة حتى يفوز الأحدث.
- [نبضة القلب](../نبضة-القلب/): كيف يكشف التابعون أن القائد ذهب.
- [القفل الموزع](../القفل-الموزع/): إقصاء متبادل قصير العمر مبني على اللبنات نفسها.
- [القائد الناشئ](../القائد-الناشئ/): يشتق القائد من ترتيب العضوية بدلًا من إجراء انتخاب.
- [النصاب](../النصاب/): تصويت الأغلبية المستخدم في الانتخابات القائمة على الإجماع.

## المراجع وقراءات إضافية

- Microsoft، «Leader Election pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/leader-election>
- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. فصول «Leader and Followers»، و«Generation Clock»، و«Emergent Leader». <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Marc Brooker، «Leader election in distributed systems»، Amazon Builders' Library، 2019. <https://aws.amazon.com/builders-library/leader-election-in-distributed-systems/>
- Hector Garcia-Molina، «Elections in a Distributed Computing System»، *IEEE Transactions on Computers* C-31(1)، 1982.
- Cary Gray وDavid Cheriton، «Leases: An Efficient Fault-Tolerant Mechanism for Distributed File Cache Consistency»، ACM Symposium on Operating Systems Principles (SOSP)، 1989.
- Mike Burrows، «The Chubby lock service for loosely-coupled distributed systems»، OSDI، 2006. <https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/>
- Diego Ongaro وJohn Ousterhout، «In Search of an Understandable Consensus Algorithm»، USENIX Annual Technical Conference، 2014. <https://raft.github.io/raft.pdf>
- Martin Kleppmann، «How to do distributed locking»، 2016. <https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html>
- توثيق Kubernetes، «Leases». <https://kubernetes.io/docs/concepts/architecture/leases/>
- ويكيبيديا، «Leader election». <https://en.wikipedia.org/wiki/Leader_election>
