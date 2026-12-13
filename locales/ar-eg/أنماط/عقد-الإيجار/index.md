---
title: عقد الإيجار
slug: عقد-الإيجار
category: distributed-systems
kind: pattern
summary: امنح عقدة حقًا (ملكية، أو قيادة، أو نسخة مخزنة مؤقتًا) ينتهي تلقائيًا بعد زمن محدود ما لم يجدده حامله، فلا يحجب حامل منهار أو مقطوع النظام إلى الأبد.
aliases:
  - الإيجار
  - الإيجار محدود الزمن
  - القفل القائم على الإيجار
  - Lease
  - Time-Bound Lease
  - Lease-Based Lock
tags:
  - coordination
  - fault-tolerance
  - leadership
  - distributed-systems
related:
  - القفل-الموزع
  - رمز-التسييج
  - نبضة-القلب
  - انتخاب-القائد
  - ساعة-الجيل
  - مراقبة-الحالة
  - الانتظار-المقيّد-بالساعة
  - السجل-المنسوخ
---
# عقد الإيجار

## ملخص

الإيجار منحة محدودة الزمن. يعطي منسّق عقدة حقًا ما، مثل «أنت الوحيد المسموح له بتشغيل مهمة الفوترة» أو «يجوز لك تخزين هذا الملف مؤقتًا»، لمدة ثابتة. ويجب أن يجدد الحامل الإيجار قبل انتهائه. فإن انهار الحامل، أو علق، أو فقد شبكته، يكف عن التجديد، وينفد الإيجار، ويستطيع المنسّق منحه بأمان لآخر دون أن يسمع من الحامل الأصلي مجددًا أبدًا.

## أسماء أخرى

الإيجار محدود الزمن (Time-bound lease). والقفل المبني على إيجار يُسمى أحيانًا القفل القائم على الإيجار (lease-based lock)؛ وجلسات ZooKeeper وإيجارات etcd تنفيذات للإيجار بأسماء أخرى.

## الغرض

إعطاء عقدة واحدة وصولًا حصريًا أو مميزًا إلى مورد لفترة محدودة، حتى يستطيع النظام التعافي تلقائيًا حين يخفق الحامل، دون الحاجة إلى تعاون الحامل ودون تخمين إن كان ميتًا أو بطيئًا فحسب.

## المشكلة

تشغّل أسطولًا من نسخ مجدولات متطابقة، وينبغي أن تشغّل واحدة منها بالضبط تشغيل الفوترة الليلي في كل مرة. تشغيله مرتين يحاسب العملاء مرتين؛ وعدم تشغيله يعني ألا يُفوتَر أحد. ويبدو قفل عادي في مخزن مشترك الإجابة: من يكتب `billing-run: owner=scheduler-2` أولًا يفوز.

ثم يُنهي موسّع تلقائي `scheduler-2` في منتصف الطريق. ويبقى صف قفله هناك. ولا يستطيع أحد آخر أخذ القفل، لأنه بقدر ما يعرف المخزن، لا يزال `scheduler-2` يحمله. فيُستدعى مشغّل في الثالثة فجرًا لحذف صف يدويًا.

الصعوبة الأساسية أنك في نظام موزع لا تستطيع تمييز عقدة منهارة من بطيئة أو مقطوعة بـ[انقسام الشبكة](https://en.wikipedia.org/wiki/Network_partition). وأي آلية تنتظر أن يقول الحامل «انتهيت» ستنتظر إلى الأبد حين لا يستطيع الحامل الكلام. تحتاج منحة تنتهي من تلقاء نفسها.

## السياق والقوى المؤثرة

- **الإخفاقات صامتة.** لا يرسل حامل ميت وداعًا. ويجب أن يحرز النظام تقدمًا بدونه.
- **الحصرية مهمة.** حاملان في آن يعنيان عملًا مكررًا، أو كتابات متعارضة، أو قيادة بدماغ منقسم.
- **الساعات غير مثالية.** تقيس كل عقدة الوقت بساعتها، والساعات تنجرف. والمدد المقيسة على آلة لا تطابق إلا تقريبًا المدد على أخرى.
- **تتوقف العمليات.** جمع القمامة، وترحيل الآلات الافتراضية، والمبادلة قد تجمّد عملية لثوانٍ دون أن تلاحظ.
- **تتنافس سرعة الاستعادة مع الاستقرار.** الإيجارات القصيرة تتعافى سريعًا لكنها تكلف حركة تجديد أكثر وتخاطر بالانتهاء أثناء العثرات القصيرة؛ والإيجارات الطويلة رخيصة لكنها تترك المورد يتيمًا أطول بعد انهيار.
- **يجب أن يكون المنسّق موثوقًا.** إن أمكن أن تضيع حالة الإيجار نفسها أو تتباعد عبر النسخ المتماثلة، تذهب الحصرية.

## الحل

خزّن الإيجارات في منسّق متحمل للأعطال هو نفسه، عادةً عنقود صغير قائم على الإجماع ينسخ حالته عبر [السجل المنسوخ](../السجل-المنسوخ/). وللإيجار اسم، وحامل، ومدة حياة (TTL)، وموعد انتهاء. والبروتوكول:

1. **الاكتساب.** تطلب عقدة الإيجار بمدة حياة. فإن لم يحمله أحد، أو انتهى الإيجار الحالي، يمنحه المنسّق، ويسجل الحامل، ويُرجع معرّف إيجار يزداد مع كل منحة جديدة.
2. **التجديد.** يحدّث الحامل الإيجار دوريًا، عادةً كل ثلث مدة الحياة، ما يدفع الانتهاء إلى الأمام. وتعمل التجديدات مثل [نبضة القلب](../نبضة-القلب/) تحمل سلطة.
3. **التحرير.** الحامل الذي ينتهي مبكرًا يحرر الإيجار صراحة حتى لا يضطر الآخرون إلى الانتظار.
4. **الانتهاء.** يفحص المنسّق مواعيد الانتهاء بساعته الرتيبة. ويُزال الإيجار المنتهي، ويحصل عليه المكتسِب التالي.

الانضباط الحاسم في جانب الحامل. يبدأ الحامل مؤقته **قبل** إرسال طلب الاكتساب أو التجديد ويعامل الإيجار صالحًا فقط حتى وقت البدء ذاك زائد مدة الحياة، ناقص هامش أمان لانجراف الساعات. ولأن مؤقت الحامل يبدأ أبكر من مؤقت المنسّق، يعتقد الحامل دائمًا أن الإيجار ينتهي قبل أن يعتقد المنسّق ذلك. وحين لا يستطيع الحامل التجديد في الوقت، يتوقف عن التصرف بناءً على الإيجار قبل أن يمكن منحه لأي أحد آخر.

انجراف الساعات بين الآلات محدود لكنه حقيقي، فالهامش مهم. ومعرّف الإيجار مهم أيضًا: الحامل الذي أُوقف مؤقتًا قد يستيقظ معتقدًا أنه لا يزال يحمل الإيجار. وتمرير معرّف الإيجار بوصفه [رمز التسييج](../رمز-التسييج/) إلى الموارد اللاحقة يتيح لها رفض كتابات الحامل البائت.

المشاركون:

- **المنسّق (مدير الإيجارات)**: يخزّن الإيجارات، ويمنحها، ويجددها، ويُنهيها، كلها بساعته الرتيبة.
- **حامل الإيجار**: يكتسب الإيجار، ويجدده، ويحرره، ويتتبع رؤيته المحافظة لصلاحيته.
- **المورد المحمي**: المهمة، أو القسم، أو البيانات التي يحرسها الإيجار؛ ومثاليًا يفحص رمز التسييج.
- **المتنافسون**: عقد أخرى تنتظر اكتساب الإيجار حين يصبح حرًا، كثيرًا بمراقبة مفتاح الإيجار.

## البنية

```mermaid
sequenceDiagram
    participant A as Scheduler A
    participant C as Lease coordinator
    participant B as Scheduler B
    A->>C: acquire("billing-run", ttl 15s)
    C-->>A: granted, leaseId 41
    loop every 5s
        A->>C: renew("billing-run", 41)
        C-->>A: renewed
    end
    Note over A: process pauses or crashes
    B->>C: acquire("billing-run")
    C-->>B: held by A
    Note over C: no renewal for 15s, lease 41 expires
    B->>C: acquire("billing-run", ttl 15s)
    C-->>B: granted, leaseId 42
```

يكتسب المجدول A الإيجار ويجدده قبل كل انتهاء بفارق كبير. وحين يكف A عن التجديد، يحتفظ المنسّق بالإيجار طوال مدة الحياة كاملة، لأنه لا يستطيع معرفة إن كان A ميتًا أو بطيئًا. وفقط بعد مرور مدة الحياة يحصل B على الإيجار، بمعرّف إيجار أعلى. فإن استيقظ A لاحقًا، يكون مؤقته قد أخبره مسبقًا أن الإيجار ذهب، وإن حاول الكتابة مع ذلك، يتيح معرّف الإيجار الأعلى للتخزين رفضه.

## مثال

المنسّق أدناه نموذج في الذاكرة لما يوفره مخزن مدعوم بالإجماع مثل etcd. ويستخدم `performance.now()`، ساعة رتيبة، فلا تستطيع تعديلات الساعة الجدارية تمديد الإيجارات أو تقصيرها.

```typescript
import { performance } from "node:perf_hooks";
import { setTimeout as sleep } from "node:timers/promises";

export interface LeaseGrant {
  readonly name: string;
  readonly holder: string;
  readonly leaseId: number;
  readonly ttlMs: number;
}

interface LeaseRecord extends LeaseGrant {
  expiresAt: number; // coordinator's monotonic clock
}

export class LeaseCoordinator {
  private readonly leases = new Map<string, LeaseRecord>();
  private lastLeaseId = 0;

  constructor(private readonly now: () => number = () => performance.now()) {}

  acquire(name: string, holder: string, ttlMs: number): LeaseGrant | undefined {
    const current = this.leases.get(name);
    if (current && current.expiresAt > this.now()) return undefined;
    const record: LeaseRecord = {
      name, holder, ttlMs, leaseId: ++this.lastLeaseId, expiresAt: this.now() + ttlMs,
    };
    this.leases.set(name, record);
    return record;
  }

  renew(name: string, leaseId: number): boolean {
    const current = this.leases.get(name);
    if (!current || current.leaseId !== leaseId || current.expiresAt <= this.now()) return false;
    current.expiresAt = this.now() + current.ttlMs;
    return true;
  }

  release(name: string, leaseId: number): void {
    if (this.leases.get(name)?.leaseId === leaseId) this.leases.delete(name);
  }

  currentLeaseId(name: string): number | undefined {
    const current = this.leases.get(name);
    return current && current.expiresAt > this.now() ? current.leaseId : undefined;
  }
}
```

يحتفظ الحامل بموعد نهائي محلي محافظ، ويجدد عند ثلث مدة الحياة، ويكشف `AbortSignal` ينطلق لحظة لا يعود متأكدًا أنه يحمل الإيجار.

```typescript
export class LeaseHolder {
  private grant: LeaseGrant | undefined;
  private validUntil = 0;
  private renewTimer: NodeJS.Timeout | undefined;
  private controller = new AbortController();

  constructor(
    private readonly coordinator: LeaseCoordinator,
    private readonly name: string,
    private readonly nodeId: string,
    private readonly ttlMs = 15_000,
    private readonly driftMarginMs = 500,
  ) {}

  get leaseId(): number | undefined {
    return this.isValid() ? this.grant?.leaseId : undefined;
  }

  get signal(): AbortSignal {
    return this.controller.signal;
  }

  isValid(): boolean {
    return this.grant !== undefined && performance.now() < this.validUntil;
  }

  async tryAcquire(): Promise<boolean> {
    const sentAt = performance.now(); // start the clock before the request
    const grant = this.coordinator.acquire(this.name, this.nodeId, this.ttlMs);
    if (!grant) return false;
    this.grant = grant;
    this.controller = new AbortController();
    this.validUntil = sentAt + this.ttlMs - this.driftMarginMs;
    this.scheduleRenewal();
    return true;
  }

  private scheduleRenewal(): void {
    this.renewTimer = setTimeout(() => this.renew(), this.ttlMs / 3);
  }

  private renew(): void {
    if (!this.grant) return;
    const sentAt = performance.now();
    if (sentAt < this.validUntil && this.coordinator.renew(this.name, this.grant.leaseId)) {
      this.validUntil = sentAt + this.ttlMs - this.driftMarginMs;
      this.scheduleRenewal();
    } else {
      this.lose();
    }
  }

  release(): void {
    if (this.grant) this.coordinator.release(this.name, this.grant.leaseId);
    this.lose();
  }

  private lose(): void {
    clearTimeout(this.renewTimer);
    this.grant = undefined;
    this.controller.abort(new Error(`lease ${this.name} lost`));
  }
}
```

هنا تتنافس نسختا مجدول على تشغيل الفوترة. ويمرر الفائز معرّف إيجاره مع كل كتابة حتى يستطيع مخزن الفواتير تسييج حامل بائت.

```typescript
interface InvoiceStore {
  writeInvoice(customerId: string, cents: number, fencingToken: number): Promise<void>;
}

async function runBillingIfLeader(holder: LeaseHolder, store: InvoiceStore, customers: string[]) {
  if (!(await holder.tryAcquire())) return "another instance is billing";
  try {
    for (const customerId of customers) {
      holder.signal.throwIfAborted(); // stop the moment the lease is in doubt
      const token = holder.leaseId;
      if (token === undefined) throw new Error("lease expired before write");
      await store.writeInvoice(customerId, 4_900, token);
    }
    return "billing complete";
  } finally {
    holder.release();
  }
}

const coordinator = new LeaseCoordinator();
const seenTokens = new Map<string, number>();
const store: InvoiceStore = {
  async writeInvoice(customerId, cents, token) {
    const highest = seenTokens.get("billing") ?? 0;
    if (token < highest) throw new Error(`stale lease ${token}; current is ${highest}`);
    seenTokens.set("billing", token);
    await sleep(5);
    console.log(`invoiced ${customerId} ${cents} cents under lease ${token}`);
  },
};

const a = new LeaseHolder(coordinator, "billing-run", "scheduler-a");
const b = new LeaseHolder(coordinator, "billing-run", "scheduler-b");
const results = await Promise.all([
  runBillingIfLeader(a, store, ["cus_1", "cus_2"]),
  runBillingIfLeader(b, store, ["cus_1", "cus_2"]),
]);
console.log(results); // one "billing complete", one "another instance is billing"
```

في الإنتاج يكون المنسّق بعيدًا، فتصبح `acquire` و`renew` استدعاءات شبكة بمهل. والأجزاء المهمة تنجو من ذلك التغيير: يبدأ الموعد النهائي المحلي قبل إرسال الطلب، ويترك فاصل التجديد مجالًا لمحاولتين أو ثلاث مخفقة، وينتقل رمز التسييج مع كل أثر جانبي.

## متى تستخدمه

- حين ينبغي أن تؤدي عقدة واحدة بالضبط دورًا في كل مرة (مجدول، أو مالك قسم، أو قائد مجموعة)، ويجب استعادة الإخفاقات تلقائيًا.
- حين توزع حقًا قد لا يعيده الحامل أبدًا لأنه قد ينهار أو يصبح غير قابل للوصول: الأقفال، والنسخ المخزنة مؤقتًا، وملكية نطاق.
- حين تحتاج نسخة متماثلة خدمة القراءات محليًا بلا جولة إجماع لكل قراءة، وتستطيع حد انجراف الساعات (إيجارات القادة، وحاملو إيجارات النطاقات).
- حين يسجل العملاء حالة عابرة (تسجيلات خدمات، وحضور) ينبغي أن تختفي حين يختفي العميل.
- حين تملك أصلًا منسّقًا متسقًا مثل etcd، أو ZooKeeper، أو Consul، أو قاعدة بيانات بكتابات شرطية.

## متى لا تستخدمه

- حين تعتمد الصحة على ألا يتداخل الحامل أبدًا مع خلفه، ولا يستطيع المورد المحمي فحص رمز تسييج. فالعملية المتوقفة قد تعيش بعد إيجارها؛ ولا يستطيع الإيجار وحده منع ذلك.
- حين تستطيع الساعات على عقدك القفز أو العمل بمعدلات مختلفة جدًا (عتاد غير مُدار، وحواسيب محمولة معلّقة، وبعض البيئات الافتراضية) ولا تستطيع حد الانجراف.
- حين يكون العمل متساوي القوى والتكرارات غير ضارة. فتشغيله على كل عقدة، أو استخدام [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/)، أبسط من تنسيق الحصرية.
- حين لا تحتاج إلا معلومات الحياة، لا السلطة. فـ[نبضة القلب](../نبضة-القلب/) تكفي.
- حين يكون المنسّق نفسه خادمًا واحدًا غير منسوخ. فإخفاقه يُضيّع كل الإيجارات، ويجب أن تنتظر استعادته انقضاء أطول مدة حياة قبل منح أي شيء جديد.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يتعافى تلقائيًا من الحاملين المنهارين أو المنقسمين | تستغرق الاستعادة حتى مدة حياة كاملة، يكون خلالها المورد بلا مالك |
| لا حاجة لتمييز العقد الميتة من البطيئة | يعتمد على انجراف ساعات محدود بين الحامل والمنسّق |
| تصلح التجديدات أيضًا إشارة حياة | يظل حامل متوقف قادرًا على التصرف بعد الانتهاء ما لم يُسيَّج |
| يمكّن قراءات محلية رخيصة لإيجارات القادة والنطاقات | تنمو حركة التجديد مع عدد الإيجارات وتنكمش مع نمو مدة الحياة |
| بسيط البناء على أي مخزن متسق بكتابات شرطية | اختيار مدة الحياة مشكلة ضبط حقيقية بلا إجابة عامة |

التوتر المحوري مدة الحياة. مدة الحياة القصيرة تجلب تحويلًا احتياطيًا سريعًا لكن حمل تجديد أكثر وانتهاءات زائفة أكثر حين يصطدم حامل بتوقف شبكة أو جمع قمامة قصير. ومدة الحياة الطويلة هادئة ورخيصة لكنها تترك المورد يتيمًا أطول بعد إخفاق حقيقي. وتستقر أغلب الأنظمة بين بضع ثوانٍ ودقيقة، وتجدد عند ثلث مدة الحياة، وتضيف التسييج حتى يكلف الانتهاء الزائف بعض العمل المهدر بدلًا من بيانات تالفة.

## ملاحظات التنفيذ

- **استخدم ساعات رتيبة.** قِس المدد بـ`performance.now()` أو `process.hrtime.bigint()`، لا بـ`Date.now()` أبدًا، التي قد تقفز حين يصحح NTP الساعة الجدارية.
- **ابدأ ساعة الحامل مبكرًا.** سجّل الوقت قبل إرسال الطلب، لا حين تصل الاستجابة. فيعمل تأخير الشبكة حينها لصالحك.
- **اطرح هامش انجراف.** [انجراف الساعة](https://en.wikipedia.org/wiki/Clock_drift) بين الآلات صغير عادةً، لكن هامشًا من بضعة بالمئة من مدة الحياة يغطيه.
- **التحويل الاحتياطي للمنسّق.** قائد منسّق جديد لا يعرف متى جُددت الإيجارات القائمة آخر مرة يجب أن يفترض أنها جُددت للتو ويعطي كلًّا منها مدة حياة كاملة قبل إنهائها. ويوضح وصف Joshi للنمط هذه النقطة؛ فهي تُبقي الإيجارات آمنة عبر تغييرات القادة.
- **سيّج الآثار الجانبية.** أعطِ كل منحة معرّفًا متزايدًا تمامًا (بأسلوب [ساعة الجيل](../ساعة-الجيل/)) واجعل التخزين يرفض المعرّفات الأدنى. ويشرح تحليل Martin Kleppmann للأقفال الموزعة لماذا هذا ضروري.
- **دع المتنافسين يراقبون.** بدلًا من الاستطلاع، يستطيع المتنافسون الاشتراك في مفتاح الإيجار بـ[مراقبة الحالة](../مراقبة-الحالة/) ومحاولة الاكتساب بمجرد حذفه أو انتهائه.
- **اختبر بساعة قابلة للحقن.** يتيح معامل `now` للمنسّق للاختبارات تقديم الوقت والتحقق من الانتهاء دون انتظار.

## استخدامات معروفة

- قدّم Gray وCheriton الإيجارات عام 1989 لإبقاء الملفات المخزنة مؤقتًا متسقة في نظام V الموزع.
- تمنح خدمة الأقفال Chubby من Google الجلسات والأقفال بإيجارات، ويحمل رئيس Chubby نفسه إيجار رئيس.
- يكشف etcd الإيجارات بمدد حياة؛ وتُحذف المفاتيح المرتبطة بإيجار حين ينتهي، ويبني انتخاب القائد القائم على etcd عليها.
- تتصرف جلسات Apache ZooKeeper كإيجارات: تختفي العقد العابرة حين تنتهي مهلة الجلسة.
- يستخدم Kubernetes كائنات Lease في مجموعة الواجهة البرمجية `coordination.k8s.io` لنبضات قلب العقد ولانتخاب القائد بين نسخ المتحكمات.
- يعيّن CockroachDB لكل نطاق حامل إيجار يخدم القراءات وينسّق الكتابات لذلك النطاق.
- يحمل عملاء HDFS إيجارات على الملفات التي يكتبونها، يستعيدها NameNode حين تنتهي.

## أنماط ذات صلة

- [القفل الموزع](../القفل-الموزع/): القفل استخدام للإيجار؛ وجعل القفل محدود الزمن هو ما يتيح له النجاة من حامل منهار.
- [رمز التسييج](../رمز-التسييج/): يحمي الموارد من حامل انتهى إيجاره بينما كان متوقفًا.
- [نبضة القلب](../نبضة-القلب/): تبلّغ عن الحياة دون منح سلطة؛ وتحمل تجديدات الإيجار الاثنين.
- [انتخاب القائد](../انتخاب-القائد/): كثيرًا ما يحمل القائد المنتخب إيجارًا يحدد كم من الوقت قيادته مضمونة.
- [ساعة الجيل](../ساعة-الجيل/): تعمل معرّفات الإيجار المتزايدة أجيالًا لترتيب الحاملين المتعاقبين.
- [مراقبة الحالة](../مراقبة-الحالة/): تتيح للمتنافسين التفاعل مع تحرير إيجار أو انتهائه.
- [الانتظار المقيّد بالساعة](../الانتظار-المقيّد-بالساعة/): نمط آخر يحوّل عدم يقين الساعة المحدود إلى حجة صحة.
- [السجل المنسوخ](../السجل-المنسوخ/): كيف يُبقي المنسّق حالة الإيجار دائمة ومتسقة.

## المراجع وقراءات إضافية

- Cary G. Gray وDavid R. Cheriton، «Leases: An Efficient Fault-Tolerant Mechanism for Distributed File Cache Consistency»، Proceedings of the 12th ACM Symposium on Operating Systems Principles (SOSP)، 1989. <https://doi.org/10.1145/74850.74870>
- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. <https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi، «Lease»، martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/lease.html>
- Mike Burrows، «The Chubby lock service for loosely-coupled distributed systems»، OSDI 2006. <https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/>
- Martin Kleppmann، «How to do distributed locking»، 2016. <https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017، الفصل 8، «The Trouble with Distributed Systems». <https://dataintensive.net/>
- توثيق Kubernetes، «Leases». <https://kubernetes.io/docs/concepts/architecture/leases/>
- توثيق etcd، «etcd API» (واجهة الإيجار البرمجية). <https://etcd.io/docs/v3.5/learning/api/>
- ويكيبيديا، «Lease (computer science)». <https://en.wikipedia.org/wiki/Lease_(computer_science)>
