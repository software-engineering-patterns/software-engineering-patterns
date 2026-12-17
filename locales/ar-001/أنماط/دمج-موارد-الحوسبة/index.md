---
title: دمج موارد الحوسبة
slug: دمج-موارد-الحوسبة
category: cloud
kind: pattern
summary: شغّل عدة مهام أو مكوّنات في وحدة حوسبة واحدة حين تتلاءم ملامح مواردها، وتوسعها، ودورة حياتها، لرفع الاستغلال وخفض التكلفة والعبء التشغيلي.
aliases:
  - توحيد موارد الحوسبة
  - توحيد الأعباء
  - توحيد الخوادم
  - Compute Resource Consolidation
  - Workload consolidation
  - Server consolidation
tags:
  - cost-optimization
  - deployment
  - scalability
  - operations
related:
  - الحاجز-المانع
  - التوسع-التلقائي
  - تعدد-المستأجرين
  - خدمة-واحدة-لكل-مضيف
  - خدمة-لكل-حاوية
  - الحاوية-الجانبية
  - المعمارية-عديمة-الخوادم
  - المستهلكون-المتنافسون
---
# دمج موارد الحوسبة

## ملخص

يجمع توحيد موارد الحوسبة عدة مهام، أو خدمات، أو دوال في وحدة حوسبة واحدة (آلة افتراضية، أو حاوية، أو خطة App Service، أو تطبيق دوال، أو عنقود) بدلًا من إعطاء كلٍّ منها وحدته. وتوحّد المكوّنات التي يتوافق استخدامها للموارد، واحتياجات توسعها، وعمرها، ومتطلبات أمانها، فتُستغل الوحدة المشتركة جيدًا وتقل الأشياء التي تُنشر، وتُرقَّع، ويُدفع ثمنها.

## أسماء أخرى

توحيد الأعباء (Workload consolidation). وفي عمليات مراكز البيانات، [توحيد الخوادم](https://en.wikipedia.org/wiki/Server_consolidation) (server consolidation).

## الغرض

رفع استغلال الحوسبة المجهزة، وخفض التكلفة، وتقليل عبء إدارة نشرات صغيرة كثيرة، مع إبقاء المكوّنات منفصلة بما يكفي في الشيفرة بحيث يمكن فصلها مجددًا إن تباعدت ملامحها.

## المشكلة

تشغّل شركة لوجستيات مكتبها الخلفي على سحابة عامة. وعلى مدى ثلاث سنوات، حصلت كل مهمة خلفية جديدة على آلتها الافتراضية، لأن ذلك كان الافتراضي السهل: مهمة تستورد جداول أسعار الناقلين كل ليلة، وواحدة تطابق الفواتير كل ساعة، وواحدة ترسل رسائل تأخر التسليم، وواحدة تعيد بناء فهرس بحث، وواحدة تطهّر عروض الأسعار المنتهية، ونحو خمس عشرة أخرى. وكلٌّ منها يعمل على أصغر حجم نسخة تدعمه صورة الفريق الأساسية. وتُظهر المراقبة أن معظمها يبلغ متوسط معالجه من 3 إلى 8 بالمئة وبضع مئات ميغابايت من الذاكرة.

تُظهر الفاتورة الشهرية عشرين نسخة، لكلٍّ منها قرصها، وعنوان IP عام، ووكيل مراقبة، وسياسة نسخ احتياطي. وكلٌّ منها يحتاج ترقيعات نظام التشغيل. وكلٌّ منها له خط نشره. وحين يطرح فريق الأمن وكيلًا جديدًا، تكون عشرين طلب تغيير. والعمل نفسه سيتسع براحة على آلتين أو ثلاث.

والطرف المقابل بالسوء نفسه: يقترح أحدهم وضع كل شيء، بما فيه الواجهة البرمجية الموجهة للعملاء، على تلك الآلات. فحينها ستجوّع إعادة بناء الفهرس الليلية الواجهة البرمجية من المعالج كل ليلة عند 2:00، بالضبط حين يكون عملاء آسيا والمحيط الهادئ في أشد انشغالهم.

## السياق والقوى المؤثرة

- **كلفة السعة الخاملة.** تُحتسب حوسبة السحابة بما تجهزه، لا بما تستخدمه. والوحدات الكثيرة الخفيفة الحمل تهدر المال.
- **العبء التشغيلي.** تحتاج كل وحدة ترقيعًا، ومراقبة، ونشرًا، وأسرارًا، وتهيئة شبكة.
- **العزل.** المكوّنات التي تتشارك وحدة تتشارك أنماط إخفاقها: تسرب ذاكرة واحد أو قفزة معالج قد تؤذي الجيران (مشكلة [الجار المزعج](https://en.wikipedia.org/wiki/Noisy_neighbor)).
- **دقة التوسع.** الوحدة الموحدة تتوسع ككل. فإن احتاج مكوّن عشر نسخ واحتاج جيرانه واحدة، سيحصلون كلهم على عشر.
- **اقتران دورة الحياة.** نشر الوحدة أو إعادة تشغيلها يؤثر في كل مكوّن فيها.
- **حدود الأمان.** قد لا يُسمح للمكوّنات ذات مستويات الثقة أو تصنيفات البيانات المختلفة بتشارك مضيف أو عملية.
- **دقة المنصة.** منصات الحوسبة بلا خوادم والحاويات تحزم الأعباء بكثافة أصلًا، وهذا يغيّر أين يؤتي التوحيد ثماره.

## الحل

جمّع المكوّنات بحسب التوافق، ثم ضع كل مجموعة في وحدة حوسبة واحدة. ويؤطر إرشاد Microsoft القرار حول بضعة أسئلة، وهي قائمة فحص جيدة:

- **ملمح التوسع.** هل تتوسع المكوّنات على الإشارة نفسها وبنسب متشابهة؟
- **العمر.** هل كلها طويلة التشغيل، أم كلها مهام قصيرة العمر؟ فلخدمة طويلة التشغيل ومهمة دفقية احتياجات استضافة مختلفة.
- **ملمح الموارد.** هل هي مقيدة بالمعالج، أو بالذاكرة، أو بالإدخال والإخراج، وهل تتزامن ذرواتها؟ فالمكوّنات التي تأتي ذرواتها في أوقات مختلفة تتوحد جيدًا.
- **إيقاع الإصدار.** هل يمكن نشرها معًا دون إبطاء فريق؟
- **الأمان والامتثال.** هل تستطيع تشارك حد ثقة، وقواعد شبكة، وهوية؟

المشاركون:

- **وحدة الحوسبة**: حد الاستضافة الذي تدفع ثمنه وتوسعه: آلة افتراضية، أو حاوية، أو حجيرة، أو تطبيق دوال، أو خطة App Service.
- **المكوّنات الموحدة**: المهام أو الخدمات التي تتشارك الوحدة الآن. وتبقى وحدات منفصلة في الشيفرة بنقاط دخول منفصلة.
- **العملية المضيفة أو وقت التشغيل**: يبدأ المكوّنات، ويعطي كلًّا منها حصتها من الموارد، ويعزل الإخفاقات، ويغلقها بنظافة.
- **حوكمة الموارد**: حدود لكل مكوّن (سقوف تزامن، وطلبات وحدود ذاكرة أو معالج) حتى لا يستطيع مكوّن تجويع الآخرين.

يحدث التوحيد على عدة مستويات. تستطيع تشغيل عدة عمليات أو حاويات على آلة افتراضية واحدة، أو عدة حجيرات على عقدة واحدة (وهو ما يفعله Kubernetes عبر التعبئة في الصناديق)، أو عدة دوال في تطبيق دوال واحد، أو عدة تطبيقات ويب على خطة App Service واحدة، أو عدة أنواع مهام داخل عملية عامل واحدة. وكلما دقّت المشاركة، ارتفعت الكثافة وضعف العزل.

## البنية

```mermaid
flowchart LR
    subgraph Before["Before: one unit per task"]
        VM1["VM: rate import"]
        VM2["VM: invoice reconcile"]
        VM3["VM: delay emails"]
        VM4["VM: quote purge"]
        VM5["VM: public API"]
    end
    subgraph After["After: grouped by profile"]
        subgraph W["Worker unit (batch, I/O-bound)"]
            T1["rate import"]
            T2["invoice reconcile"]
            T3["delay emails"]
            T4["quote purge"]
        end
        API["API unit (latency-sensitive, scales on requests)"]
    end
    Before --> After
```

تنتقل أربع مهام خلفية بملامح متشابهة (حمل ثابت منخفض، ومقيدة بالإدخال والإخراج، ومتسامحة مع التأخير، والفريق نفسه، ومستوى الثقة نفسه) إلى وحدة عامل واحدة بحدود لكل مهمة. وتبقى الواجهة البرمجية العامة منفصلة لأنها تتوسع على إشارة مختلفة وحساسة للتأخير. فالتوحيد قرار تجميع، لا قرار «ضع كل شيء معًا».

## مثال

جانب التطبيق من التوحيد مضيف يشغّل عدة مهام مستقلة في عملية واحدة. وتحتفظ كل مهمة بجدولها، وميزانية تزامنها، وحد أخطائها، فلا تُسقط مهمة مخفقة جيرانها. وتبيّن القائمة الثانية كيف قد يقرر فريق أي المكوّنات تنتمي معًا.

```typescript
interface JobContext {
  signal: AbortSignal;
  log: (message: string) => void;
}

interface ConsolidatedJob {
  name: string;
  intervalMs: number;
  maxConcurrent: number; // the job's share of the unit
  timeoutMs: number;
  run(ctx: JobContext): Promise<void>;
}

class WorkerHost {
  private readonly inFlight = new Map<string, number>();
  private readonly timers: ReturnType<typeof setInterval>[] = [];
  private readonly shutdown = new AbortController();
  private readonly running = new Set<Promise<void>>();

  constructor(private readonly jobs: ConsolidatedJob[]) {}

  start(): void {
    for (const job of this.jobs) {
      this.inFlight.set(job.name, 0);
      this.timers.push(setInterval(() => this.trigger(job), job.intervalMs));
    }
  }

  private trigger(job: ConsolidatedJob): void {
    if (this.shutdown.signal.aborted) return;
    const active = this.inFlight.get(job.name) ?? 0;
    if (active >= job.maxConcurrent) return; // skip this tick rather than pile up

    this.inFlight.set(job.name, active + 1);
    const signal = AbortSignal.any([this.shutdown.signal, AbortSignal.timeout(job.timeoutMs)]);
    const log = (message: string) => console.log(JSON.stringify({ job: job.name, message }));

    const execution = job
      .run({ signal, log })
      .catch((error: unknown) => log(`failed: ${(error as Error).message}`)) // error boundary per job
      .finally(() => {
        this.inFlight.set(job.name, (this.inFlight.get(job.name) ?? 1) - 1);
        this.running.delete(execution);
      });
    this.running.add(execution);
  }

  async stop(): Promise<void> {
    this.timers.forEach(clearInterval);
    this.shutdown.abort();
    await Promise.allSettled([...this.running]);
  }
}

declare function importCarrierRates(signal: AbortSignal): Promise<number>;
declare function reconcileInvoices(signal: AbortSignal): Promise<number>;
declare function sendDelayNotifications(signal: AbortSignal): Promise<number>;

const host = new WorkerHost([
  {
    name: "carrier-rate-import",
    intervalMs: 60 * 60_000,
    maxConcurrent: 1,
    timeoutMs: 20 * 60_000,
    run: async ({ signal, log }) => log(`imported ${await importCarrierRates(signal)} rates`),
  },
  {
    name: "invoice-reconciliation",
    intervalMs: 15 * 60_000,
    maxConcurrent: 1,
    timeoutMs: 10 * 60_000,
    run: async ({ signal, log }) => log(`reconciled ${await reconcileInvoices(signal)} invoices`),
  },
  {
    name: "delay-notifications",
    intervalMs: 60_000,
    maxConcurrent: 2,
    timeoutMs: 50_000,
    run: async ({ signal, log }) => log(`sent ${await sendDelayNotifications(signal)} emails`),
  },
]);

host.start();
for (const sig of ["SIGTERM", "SIGINT"] as const) {
  process.once(sig, () => void host.stop().then(() => process.exit(0)));
}
```

تقرير ما يُوحَّد يستحق أن يُكتب شيفرةً أيضًا، لأن المعايير حينها تُراجع كأي تغيير آخر. ويجمّع هذا المخطِّط المكوّنات التي تتشارك منطقة أمان وإشارة توسع، ثم يحزمها في وحدات بخوارزمية الملاءمة الأولى التنازلية، وهي استدلال كلاسيكي لـ[مسألة التعبئة في الصناديق](https://en.wikipedia.org/wiki/Bin_packing_problem).

```typescript
interface ComponentProfile {
  name: string;
  cpuMillicores: number; // sustained peak
  memoryMiB: number;
  scalingSignal: "requests" | "queue-depth" | "schedule";
  securityZone: "public" | "internal" | "restricted";
  latencySensitive: boolean;
}

interface UnitCapacity { cpuMillicores: number; memoryMiB: number; headroom: number }

function planConsolidation(components: ComponentProfile[], capacity: UnitCapacity): string[][] {
  const usableCpu = capacity.cpuMillicores * (1 - capacity.headroom);
  const usableMem = capacity.memoryMiB * (1 - capacity.headroom);
  const groups = new Map<string, ComponentProfile[]>();

  for (const c of components) {
    // Latency-sensitive components get their own group so batch work cannot crowd them.
    const key = c.latencySensitive ? `solo:${c.name}` : `${c.securityZone}/${c.scalingSignal}`;
    groups.set(key, [...(groups.get(key) ?? []), c]);
  }

  const units: string[][] = [];
  for (const members of groups.values()) {
    const bins: { cpu: number; mem: number; names: string[] }[] = [];
    for (const c of [...members].sort((a, b) => b.memoryMiB - a.memoryMiB)) {
      const bin = bins.find((b) => b.cpu + c.cpuMillicores <= usableCpu && b.mem + c.memoryMiB <= usableMem);
      if (bin) {
        bin.cpu += c.cpuMillicores;
        bin.mem += c.memoryMiB;
        bin.names.push(c.name);
      } else {
        bins.push({ cpu: c.cpuMillicores, mem: c.memoryMiB, names: [c.name] });
      }
    }
    units.push(...bins.map((b) => b.names));
  }
  return units;
}

console.log(
  planConsolidation(
    [
      { name: "public-api", cpuMillicores: 1500, memoryMiB: 1024, scalingSignal: "requests", securityZone: "public", latencySensitive: true },
      { name: "carrier-rate-import", cpuMillicores: 300, memoryMiB: 768, scalingSignal: "schedule", securityZone: "internal", latencySensitive: false },
      { name: "invoice-reconciliation", cpuMillicores: 200, memoryMiB: 512, scalingSignal: "schedule", securityZone: "internal", latencySensitive: false },
      { name: "quote-purge", cpuMillicores: 50, memoryMiB: 128, scalingSignal: "schedule", securityZone: "internal", latencySensitive: false },
    ],
    { cpuMillicores: 2000, memoryMiB: 4096, headroom: 0.3 },
  ),
); // [["public-api"], ["carrier-rate-import", "invoice-reconciliation", "quote-purge"]]
```

على جانب البنية التحتية، تظهر الفكرة نفسها في طلبات الموارد وحدودها على الحاويات، التي تتيح لمجدول مثل Kubernetes حزم الحجيرات على العقد؛ وفي عدة تطبيقات تتشارك خطة App Service واحدة؛ أو في عدة دوال في تطبيق دوال واحد. وينبغي أن يعمل مضيف المهام أعلاه بحدود ذاكرة ومعالج صريحة حتى تفرض المنصة، لا شيفرتك فقط، الحدود.

## متى تستخدمه

- حين تشغّل مكوّنات صغيرة كثيرة خفيفة الاستخدام، كلٌّ على وحدتها المجهزة، وتُظهر ذلك الفاتورة أو تراكم الترقيعات.
- حين تتشارك عدة مكوّنات إشارة توسع، وعمرًا، وإيقاع إصدار، وحد ثقة.
- حين تكون للمكوّنات أنماط حمل متكاملة، مثل مهام الدفعات الليلية بجانب التقارير النهارية.
- حين تحتسب منصتك لكل وحدة (لكل آلة افتراضية، أو لكل خطة) بدلًا من لكل تنفيذ.
- حين تريد خفض الكدح التشغيلي: خطوط، ووكلاء، وشهادات، وقواعد شبكة أقل للإدارة.

## متى لا تستخدمه

- حين تكون للمكوّنات احتياجات توسع مختلفة. فتوحيدها يجبرك على توسيعها كلها لاحتياجات أكثرها انشغالًا.
- حين يكون مكوّن حساسًا للتأخير أو موجهًا للعملاء وجيرانه دفقيون. أبقها منفصلة، بـ[الحاجز المانع](../الحاجز-المانع/).
- حين تعالج المكوّنات بيانات بتصنيفات مختلفة أو تحتاج انكشافًا شبكيًا مختلفًا. فحدود الامتثال عادةً تتفوق على التكلفة.
- حين تصدر فرق منفصلة المكوّنات على جداول مختلفة. فوحدات النشر المشتركة تخلق تنسيق إصدارات.
- حين تكون أصلًا على منصة لكل تنفيذ مثل دوال تُحتسب لكل استدعاء. فالمزوّد يوحّد لك؛ وإضافة طبقتك نادرًا ما تساعد.
- حين يكون مكوّن غير مستقر (تسربات ذاكرة، أو انهيارات أصيلة). اعزله حتى يُصلح بدلًا من مشاركة إخفاقاته.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| استغلال أعلى لما تدفع ثمنه | يتنافس الجيران المزعجون على المعالج، والذاكرة، والقرص، والشبكة |
| وحدات أقل للنشر، والترقيع، والمراقبة، والتأمين | انهيار أو إعادة تشغيل واحدة تؤثر في كل مكوّن في الوحدة |
| تكلفة أقل، خصوصًا مع الاحتساب لكل وحدة | التوسع أخشن؛ تتوسع كل المكوّنات معًا |
| طوبولوجيا شبكة أبسط وشهادات وهويات أقل | نطاق انفجار أكبر للاختراق الأمني |
| الذرى المتكاملة تلطّف الحمل الكلي | أصعب نسبة التكلفة واستخدام الموارد لكل مكوّن |
| يمكن التراجع عنه إن بقيت المكوّنات منفصلة في الشيفرة | اقتران الإصدارات بين الفرق التي تتشارك وحدة |

التوتر المحوري الكفاءة مقابل العزل. كل مكوّن تضيفه إلى وحدة يرفع الاستغلال ويخفض العبء، وكلٌّ منها يوسّع أيضًا مجموعة الأشياء التي قد تخفق معًا. وحّد على امتداد خطوط تشابه حقيقي (الملمح، والعمر، والمالك، والثقة)، واحتفظ بهامش سخي للذرى، وافرض حدودًا لكل مكوّن، وأبقِ المكوّنات قابلة للبناء منفصلة حتى يكون فصلها مجددًا تغيير تهيئة لا إعادة كتابة.

## ملاحظات التنفيذ

- **قِس قبل التجميع.** استخدم بيانات استغلال حقيقية عبر دورة عمل كاملة على الأقل (أسبوع، أو إقفال نهاية شهر) لإيجاد الذرى المتكاملة.
- **احكم الموارد داخل الوحدة.** استخدم طلبات الحاويات وحدودها، وسقوف الذاكرة على مستوى العملية، وحدود التزامن لكل مهمة. وبدونها، يكون التوحيد رهانًا على حسن السلوك.
- **احفظ حدود الشيفرة.** وحّد النشر، لا الشيفرة. ينبغي أن يحتفظ كل مكوّن بوحدته، وقسم تهيئته، ونقطة دخوله.
- **قِس لكل مكوّن.** وسم السجلات، والمقاييس، والتتبعات باسم المكوّن، حتى لا تصبح الوحدة الموحدة كتلة معتمة.
- **خطط للإغلاق الرشيق.** يجب أن توقف إعادة تشغيل الوحدة كل مكوّن بنظافة، كما تفعل `WorkerHost.stop()` بإشارة الإجهاض.
- **أعد النظر في التجميع.** تنجرف الملامح. فالمهمة التي كانت ضئيلة العام الماضي قد تكون الآن كبيرة بما يكفي لتستحق وحدتها. راجع قرارات التوحيد ضمن مراجعات التكلفة.
- **اجمعه مع التوسع التلقائي بحذر.** إن توسعت الوحدة على إشارة مكوّن واحد، تأكد من أن الآخرين آمنون للعمل نسخًا متعددة (مثلًا، تحتاج المهام المجدولة [القفل الموزع](../القفل-الموزع/) أو انتخاب قائد حتى لا تعمل مرتين).

## استخدامات معروفة

- يجدول Kubernetes الحجيرات على العقد بناءً على طلبات الموارد ويدعم استراتيجيات تسجيل التعبئة في الصناديق لزيادة استغلال العقد.
- تستضيف خطط Azure App Service عدة تطبيقات ويب على مجموعة النسخ نفسها، ويستضيف تطبيق Azure Functions عدة دوال تتوسع معًا.
- يشغّل مدير عناقيد Borg لدى Google، الذي وصفه Verma وزملاؤه، أعباء إنتاج ودفعات مختلطة على آلات مشتركة لرفع الاستغلال.
- اعتُمدت المحاكاة الافتراضية لمراكز البيانات بمشرفات أجهزة افتراضية مثل VMware ESXi وKVM على نطاق واسع لتوحيد الخوادم المادية قليلة الاستخدام.

## أنماط ذات صلة

- [الحاجز المانع](../الحاجز-المانع/): الضغط المعاكس؛ يفصل المكوّنات فتبقى الإخفاقات محتواة. استخدم الاثنين وارسم الخط عمدًا.
- [التوسع التلقائي](../التوسع-التلقائي/): تتوسع الوحدات الموحدة ككل، ما يقيّد أي المكوّنات تستطيع تشارك واحدة.
- [خدمة واحدة لكل مضيف](../خدمة-واحدة-لكل-مضيف/): أسلوب النشر الذي يبتعد عنه التوحيد.
- [خدمة لكل حاوية](../خدمة-لكل-حاوية/): يحزم كل خدمة منفصلة حتى يستطيع مجدول توحيد الحاويات على عقد مشتركة.
- [الحاوية الجانبية](../الحاوية-الجانبية/): يجاور عمليات مساعدة مع تطبيق؛ وتلك مجاورة للوظيفة، بينما التوحيد مجاورة للكفاءة.
- [تعدد المستأجرين](../تعدد-المستأجرين/): التوحيد عبر العملاء بدلًا من عبر المكوّنات.
- [المعمارية عديمة الخوادم](../المعمارية-عديمة-الخوادم/): تسلّم التوحيد لمزوّد المنصة.
- [المستهلكون المتنافسون](../المستهلكون-المتنافسون/): عبء شائع داخل وحدات العمال الموحدة.

## المراجع وقراءات إضافية

- Microsoft، «Compute Resource Consolidation pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/compute-resource-consolidation>
- Alex Homer وJohn Sharp وLarry Brader وMasashi Narumoto وTrent Swanson، *Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*، Microsoft patterns & practices، 2014.
- Microsoft، «Azure App Service plan overview». <https://learn.microsoft.com/en-us/azure/app-service/overview-hosting-plans>
- توثيق Kubernetes، «Resource Management for Pods and Containers». <https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/>
- توثيق Kubernetes، «Resource Bin Packing». <https://kubernetes.io/docs/concepts/scheduling-eviction/resource-bin-packing/>
- Abhishek Verma وLuis Pedrosa وMadhukar Korupolu وDavid Oppenheimer وEric Tune وJohn Wilkes، «Large-scale cluster management at Google with Borg»، EuroSys 2015. <https://research.google/pubs/large-scale-cluster-management-at-google-with-borg/>
- Luiz André Barroso وUrs Hölzle وParthasarathy Ranganathan، *The Datacenter as a Computer: Designing Warehouse-Scale Machines*، الطبعة الثالثة، Morgan & Claypool، 2018. <https://doi.org/10.2200/S00874ED3V01Y201809CAC046>
- ويكيبيديا، «Server consolidation». <https://en.wikipedia.org/wiki/Server_consolidation>
- ويكيبيديا، «Bin packing problem». <https://en.wikipedia.org/wiki/Bin_packing_problem>
