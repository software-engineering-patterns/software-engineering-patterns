---
title: التفرع والضم
slug: التفرع-والضم
category: concurrency
kind: pattern
summary: قسّم مهمة إلى مهام فرعية مستقلة، وشغّلها بالتوازي، وانتظر انتهاءها كلها، وادمج نتائجها، تكراريًا حتى تصغر القطع بما يكفي لحلها مباشرة.
aliases:
  - التفرع والضم
  - Fork/Join
  - توازي فرّق تسد
  - Fork-Join
  - Divide and conquer parallelism
  - Spawn-sync
tags:
  - parallelism
  - divide-and-conquer
  - multicore
  - data-parallelism
related:
  - سرقة-العمل
  - مجمّع-الخيوط
  - الخريطة-والاختزال
  - التوزيع-والتجميع
  - الحاجز
  - التزامن-المهيكل
  - المستقبل-والوعد
  - المونويد
---
# التفرع والضم

## ملخص

يجعل التفرع والضم حسابًا متوازيًا بتقسيمه إلى مهام فرعية (التفرع)، وتشغيلها بالتزامن، وانتظار كل واحدة منها (الضم)، ودمج نتائجها. ومطبقًا تكراريًا، يحوّل [خوارزمية فرّق تسد](https://en.wikipedia.org/wiki/Divide-and-conquer_algorithm) إلى خوارزمية متوازية: تنقسم المشكلات الكبيرة حتى تقع القطع تحت عتبة، وتُحل القطع الصغيرة تسلسليًا، وتندمج النتائج صعودًا في الشجرة. إنه الطريقة القياسية لاستخدام كل أنوية آلة لعمل كبير واحد مقيد بالمعالج.

## أسماء أخرى

Fork/Join (إطار Java)، وتوازي فرّق تسد (divide-and-conquer parallelism)، وspawn-sync (كلمتا Cilk المفتاحيتان للتفرع والضم).

## الغرض

تقليل الزمن المنقضي لحساب كبير قابل للتقسيم بتشغيل أجزائه المستقلة بالتوازي، مع إبقاء بنية البرنامج بسيطة كنسخة فرّق تسد التسلسلية.

## المشكلة

كل ليلة، تسوّي شركة مدفوعات دفتر اليوم السابق: نحو 20 مليون مدخل من الخصومات، والمبالغ المستردة، والرسوم عبر 40,000 تاجر. يحسب العمل الحجم الإجمالي، والمستردات، والرسوم لكل تاجر ويقارنها بملف تسوية البنك. ومكتوبًا حلقة واحدة يستغرق 40 دقيقة على نواة واحدة، بينما تجلس الأنوية الخمس عشرة الأخرى على آلة الدفعات خاملة. ونافذة التسوية 30 دقيقة.

الإصلاح البديهي تقطيع الدفتر إلى 16 قطعة متساوية، واحدة لكل نواة. يساعد ذلك، لكن أقل من المتوقع: القطع ليست متساوية الكلفة (بعضها يحوي تحويلات عملات، ولبعض التجار أعداد مرضية من المستردات الصغيرة)، فتنتهي بضع قطع متأخرة وينتظرها باقي الآلة. وفي الأثناء، يقترح أحدهم مشاركة `Map` عام واحد للمجاميع بين الخيوط، ما يجلب الأقفال، والتنافس، وخطر [حالة سباق](https://en.wikipedia.org/wiki/Race_condition) في أكثر شيفرة حساسية للمال لدى الشركة.

ما يحتاجه العمل طريقة لتقسيم العمل إلى قطع صغيرة بما يكفي للموازنة، وجعل كل قطعة تنتج نتيجتها الجزئية بلا كتابات مشتركة، ودمج النتائج الجزئية بطريقة تعطي بالضبط الجواب نفسه للحلقة التسلسلية.

## السياق والقوى المؤثرة

- **العمل قابل للتقسيم.** يمكن تقسيم المدخل إلى أجزاء يمكن معالجتها باستقلال.
- **يجب أن تندمج النتائج الجزئية.** يجب أن تكون عملية الدمج [تجميعية](https://en.wikipedia.org/wiki/Associative_property) حتى لا يغيّر تجميع التقسيم الجواب؛ والمجاميع، والأعداد، والقيم الدنيا، والتسلسلات المرتبة تتأهل.
- **الحبيبية مهمة.** لكل مهمة عبء للإنشاء، والجدولة، و(في بعض بيئات التشغيل) نسخ البيانات إليها. والمهام الدقيقة جدًا تهدر الوقت على العبء؛ والخشنة جدًا تترك الأنوية خاملة. انظر [الحبيبية](https://en.wikipedia.org/wiki/Granularity_(parallel_computing)).
- **الحمل غير متساوٍ.** القطع المتساوية الحجم من البيانات نادرًا ما تكون قطع عمل متساوية الكلفة.
- **الأجزاء التسلسلية تحد التسريع.** التقسيم، والدمج، وتحميل المدخل كثيرًا ما تكون تسلسلية، ويحد [قانون Amdahl](https://en.wikipedia.org/wiki/Amdahl%27s_law) المكسب تبعًا لذلك.
- **الكتابات المشتركة تدمّر الفائدة.** الأقفال أو العمليات الذرية المتنازع عليها داخل الجزء المتوازي تعيد الشيفرة المتوازية شيفرةً تسلسلية بخطوات إضافية.

## الحل

اكتب الحساب دالة تكرارية بحالة أساس تسلسلية:

1. إن كانت المشكلة أصغر من عتبة، حلها مباشرة بشيفرة تسلسلية عادية.
2. وإلا، قسّمها إلى مشكلتين فرعيتين مستقلتين أو أكثر.
3. التفرع: ابدأ حل المشكلات الفرعية بالتزامن. وتحسين شائع أن تفرّع كلها إلا واحدة وتحل الأخيرة في الخيط الحالي، ما يوفر مهمة.
4. الضم: انتظر انتهاء كل مشكلة فرعية.
5. ادمج النتائج الجزئية وأرجعها.

وصف Melvin Conway التفرع والضم بدائيتين لأنظمة المعالجات المتعددة في 1963. وحوّل بحث Doug Lea في 2000 «A Java Fork/Join Framework» الصورة التكرارية إلى مكتبة عملية، ويقوم التصميم نفسه تحت `ForkJoinPool` في Java، والتيارات المتوازية، وبيئات تشغيل كثيرة أخرى.

المشاركون:

- **المهمة**: وصف مشكلة فرعية، كثيرًا مجرد نطاق فهارس على مدخل مشترك للقراءة فقط.
- **العتبة**: الحجم الذي تعمل تحته المهمة تسلسليًا.
- **المُقسِّم**: يقسّم مهمة إلى مهام فرعية.
- **الحالّ**: الخوارزمية التسلسلية للمهام الصغيرة.
- **الدامج**: يدمج النتائج الجزئية؛ ويُفضّل أن يكون تجميعيًا بقيمة محايدة، ما يجعله [المونويد](../المونويد/).
- **المنفِّذ**: مجمّع خيوط عمال يشغّل المهام المتفرعة، عادةً مجدولًا بـ[سرقة العمل](../سرقة-العمل/) حتى توازن المهام غير المتساوية نفسها.

يصف التفرع والضم *شكل* الحساب. وتصف سرقة العمل كيف *تجدول* بيئة التشغيل المهام التي ينشئها. وهما فكرتان منفصلتان تُستخدمان معًا دائمًا تقريبًا.

## البنية

```mermaid
flowchart TB
    R["reconcile(0..20M)"] -->|fork| A["reconcile(0..10M)"]
    R -->|fork| B["reconcile(10M..20M)"]
    A -->|fork| A1["solve 0..5M"]
    A -->|fork| A2["solve 5M..10M"]
    B -->|fork| B1["solve 10M..15M"]
    B -->|fork| B2["solve 15M..20M"]
    A1 -->|join| MA[merge]
    A2 -->|join| MA
    B1 -->|join| MB[merge]
    B2 -->|join| MB
    MA -->|join| M[merge: totals per merchant]
    MB -->|join| M
```

تنمو الشجرة للأسفل بالتقسيم حتى تكون كل ورقة تحت العتبة (في تشغيل حقيقي توجد مستويات وأوراق أكثر بكثير مما هو مرسوم). وتعمل الأوراق بالتوازي على مجمّع العمال. وتتدفق النتائج صعودًا: تضم كل عقدة داخلية أبناءها وتدمج نتائجهم، ودمج الجذر هو الجواب النهائي. ولأن الدمج تجميعي، لا تعتمد النتيجة على الترتيب الذي تنتهي به الأوراق.

## مثال

يشغّل Node.js JavaScript على خيط واحد لكل معزل، فتوازي المعالج يعني [خيوط العمال](https://nodejs.org/api/worker_threads.html). يعمل التكرار والدمج على الخيط الرئيسي؛ وتعمل الأوراق في مجمّع عمال صغير. ويخدم الملف نفسه برنامجًا رئيسيًا وسكربت عامل كليهما.

```typescript
import { Worker, isMainThread, parentPort } from "node:worker_threads";
import { availableParallelism } from "node:os";

interface LedgerEntry {
  merchantId: string;
  kind: "charge" | "refund" | "fee";
  amountCents: number;
}

interface MerchantTotal { grossCents: number; refundsCents: number; feesCents: number }
type MerchantTotals = Record<string, MerchantTotal>;

// Sequential solver: runs inside a worker on one leaf.
function summarize(entries: readonly LedgerEntry[]): MerchantTotals {
  const totals: MerchantTotals = {};
  for (const entry of entries) {
    const total = (totals[entry.merchantId] ??= { grossCents: 0, refundsCents: 0, feesCents: 0 });
    if (entry.kind === "charge") total.grossCents += entry.amountCents;
    else if (entry.kind === "refund") total.refundsCents += entry.amountCents;
    else total.feesCents += entry.amountCents;
  }
  return totals;
}

// Combiner: associative, with {} as the identity.
function mergeTotals(left: MerchantTotals, right: MerchantTotals): MerchantTotals {
  const merged: MerchantTotals = { ...left };
  for (const [merchantId, r] of Object.entries(right)) {
    const l = merged[merchantId];
    merged[merchantId] = l
      ? { grossCents: l.grossCents + r.grossCents, refundsCents: l.refundsCents + r.refundsCents, feesCents: l.feesCents + r.feesCents }
      : r;
  }
  return merged;
}
```

يسلّم مجمّع أدنى كل ورقة إلى عامل خامل ويضع الباقي في طابور. وسيستبدل مجمّع إنتاجي أيضًا العمال المنهارين؛ انظر [مجمّع الخيوط](../مجمّع-الخيوط/).

```typescript
interface QueuedJob<In, Out> { input: In; resolve: (output: Out) => void; reject: (error: unknown) => void }

class WorkerPool<In, Out> {
  private readonly idle: Worker[] = [];
  private readonly queue: QueuedJob<In, Out>[] = [];

  constructor(script: URL, size: number) {
    for (let i = 0; i < size; i++) this.idle.push(new Worker(script));
  }

  run(input: In): Promise<Out> {
    return new Promise((resolve, reject) => {
      this.queue.push({ input, resolve, reject });
      this.dispatch();
    });
  }

  private dispatch(): void {
    while (this.idle.length > 0 && this.queue.length > 0) {
      const worker = this.idle.pop() as Worker;
      const job = this.queue.shift() as QueuedJob<In, Out>;
      const onMessage = (output: Out) => {
        cleanup();
        this.idle.push(worker);
        job.resolve(output);
        this.dispatch();
      };
      const onError = (error: unknown) => {
        cleanup();
        job.reject(error);
      };
      const cleanup = () => {
        worker.off("message", onMessage);
        worker.off("error", onError);
      };
      worker.on("message", onMessage);
      worker.on("error", onError);
      worker.postMessage(job.input);
    }
  }

  async close(): Promise<void> {
    await Promise.all(this.idle.map((worker) => worker.terminate()));
  }
}
```

دالة التفرع والضم نفسها قصيرة. يُفرّع النصفان كلاهما، و`Promise.all` هو الضم، ويحدث الدمج في طريق العودة صعودًا.

```typescript
const LEAF_SIZE = 250_000; // tuned by measurement: large enough to amortize copying to a worker

async function reconcile(
  entries: readonly LedgerEntry[],
  from: number,
  to: number,
  pool: WorkerPool<readonly LedgerEntry[], MerchantTotals>,
): Promise<MerchantTotals> {
  if (to - from <= LEAF_SIZE) return pool.run(entries.slice(from, to));
  const middle = from + Math.floor((to - from) / 2);
  const [left, right] = await Promise.all([
    reconcile(entries, from, middle, pool),
    reconcile(entries, middle, to, pool),
  ]);
  return mergeTotals(left, right);
}

declare function loadLedger(day: string): Promise<LedgerEntry[]>;
declare function compareWithSettlement(day: string, totals: MerchantTotals): Promise<void>;

if (isMainThread) {
  const day = "2026-12-10";
  const entries = await loadLedger(day);
  const pool = new WorkerPool<readonly LedgerEntry[], MerchantTotals>(new URL(import.meta.url), availableParallelism());
  try {
    const totals = await reconcile(entries, 0, entries.length, pool);
    await compareWithSettlement(day, totals);
  } finally {
    await pool.close();
  }
} else {
  parentPort?.on("message", (chunk: LedgerEntry[]) => parentPort?.postMessage(summarize(chunk)));
}
```

تفوق الأوراق العمال عددًا (تنصيف 20 مليون مدخل حتى تكون كل قطعة 250,000 على الأكثر يعطي 128 ورقة لـ16 عاملًا)، وهذا متعمد: حين تكون ورقة مكلفة بشكل غير متوقع، يواصل العمال الآخرون سحب الأوراق المتبقية بدلًا من الانتظار، فتختفي مشكلة القطع غير المتساوية في الغالب. ولأن `mergeTotals` تجميعية، يطابق الجواب تشغيل `summarize` على الدفتر كله، ما يجعل النسخة المتوازية سهلة الاختبار مقابل التسلسلية.

## متى تستخدمه

- حين يمكن تقسيم عمل مقيد بالمعالج على مجموعة بيانات كبيرة إلى أجزاء مستقلة: التجميعات، والفرز، والبحث، ومعالجة الصور أو الفيديو، والمحاكاة بتجارب مستقلة.
- حين تكون الخوارزمية تكرارية بطبيعتها (الفرز بالدمج، والفرز السريع، واجتياز الأشجار، والتكامل العددي بالتقسيم الفرعي).
- حين تندمج النتائج الجزئية بعملية تجميعية.
- حين تكون لديك أنوية متعددة والزمن المنقضي للعمل مهم.
- حين تحتاج داخل طلب واحد عدة حسابات مستقلة تُدمج نتائجها قبل الرد.

## متى لا تستخدمه

- حين تتسع البيانات في بضع ملي ثوانٍ من العمل التسلسلي. فسيتجاوز عبء المهام المكسب.
- حين تعتمد المهام الفرعية على النتائج الوسيطة لبعضها أثناء الحساب. استخدم [الحاجز](../الحاجز/) بين المراحل أو خط أنابيب بدلًا من ذلك.
- حين يكون العمل في الغالب انتظارًا للإدخال والإخراج. فالتزامن العادي بالمستقبلات كافٍ؛ لا تحتاج معالجات متوازية.
- حين تكون مجموعة البيانات أكبر من آلة واحدة. استخدم [الخريطة والاختزال](../الخريطة-والاختزال/) أو محركًا موزعًا، يطبقان فكرة التقسيم والدمج نفسها عبر عنقود مع تحمل الأعطال.
- حين لا يكون الدمج تجميعيًا أو رخيصًا. فالدمج المكلف بقدر الأوراق يجعل الجذر عنق زجاجة تسلسليًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يستخدم كل نواة لعمل واحد، كثيرًا بتسريع شبه خطي | يضيف إنشاء المهام، وجدولتها، ونسخ البيانات عبئًا |
| يحافظ على بنية الخوارزمية التسلسلية ومقروئيتها | ضبط العتبة خاص بعبء العمل والعتاد |
| تتجنب النتائج الجزئية الكتابات المشتركة والأقفال | التجميعية مطلوبة لنتائج صحيحة وحتمية |
| توازن المهام الصغيرة الكثيرة العمل غير المتساوي تلقائيًا | يحد التقسيم، والدمج، والإدخال والإخراج التسلسلية التسريع (قانون Amdahl) |
| تجعل النتائج الحتمية الاختبار مقابل النسخة التسلسلية سهلًا | تحتاج الاستثناءات والإلغاء عبر مهام فرعية كثيرة عناية |

التوتر المحوري الحبيبية. توازن المهام دقيقة الحبيبات الحمل جيدًا وتبقي كل نواة مشغولة، وتبقي المهام خشنة الحبيبات العبء منخفضًا. والصورة التكرارية بعتبة تعالج الاثنين: الشجرة عميقة بما يكفي لإنتاج مهام أكثر بكثير من الأنوية، والأوراق كبيرة بما يكفي لإطفاء كلفتها. ابدأ بورقة تستغرق نحو ملي ثانية أو أكثر من العمل، وقِس، واضبط؛ فالجواب الصحيح لـJVM بذاكرة مشتركة يختلف كثيرًا عن Node.js، حيث يُنسخ مدخل كل ورقة إلى خيط آخر.

## ملاحظات التنفيذ

- **تجنب النسخ في Node.js.** الاستنساخ المهيكل لمصفوفات الكائنات مكلف. ولأعباء العمل الحقيقية، خزّن الدفتر في مصفوفات مُنمَّطة عمودية على `SharedArrayBuffer` وأرسل نطاقات الفهارس فقط إلى العمال، فلا يكلف التفرع شيئًا تقريبًا.
- **احسب نصفًا بنفسك.** في بيئات التشغيل القائمة على الخيوط، الأسلوب الكلاسيكي أن تفرّع النصف الأيسر، وتحسب الأيمن في الخيط الحالي، ثم تضم الأيسر. يخفض ذلك عدد المهام إلى النصف.
- **لا تحجب خيط مجمّع أثناء الضم** ما لم تدعم بيئة التشغيل ذلك. يتيح `ForkJoinPool` في Java لخيط ضام تشغيل مهام أخرى أثناء انتظاره؛ وقد يتجمد مجمّع خيوط ثابت عادي حين ينتظر كل خيط مهامًا لا تزال في الطابور.
- **انشر الإخفاق وألغِ الأشقاء.** حين تخفق ورقة، لا فائدة عادةً من إنهاء الأخريات. وتلغي الواجهات البرمجية القائمة على النطاقات من [التزامن المهيكل](../التزامن-المهيكل/) الأشقاء تلقائيًا.
- **احذر الدمج بالفاصلة العائمة.** جمع الفاصلة العائمة ليس تجميعيًا تمامًا، فقد تختلف المجاميع المتوازية في الأرقام الأخيرة عن التسلسلية. استخدم الأعداد الصحيحة (السنتات، كما أعلاه) أو الجمع المعوَّض حين تهم قابلية إعادة الإنتاج الدقيقة.
- **قِس الأداء مقابل النسخة التسلسلية** عند عدة أحجام مدخلات. فتحت حجم ما، ستكون النسخة المتوازية أبطأ، وينبغي أن تعود شيفرة التوزيع إلى التسلسلية.

## استخدامات معروفة

- `ForkJoinPool` و`RecursiveTask` في Java (Java 7)، اللذان يشغّلان أيضًا التيارات المتوازية.
- مكتبة المهام المتوازية في .NET: `Parallel.Invoke`، و`Parallel.For`، وPLINQ.
- Cilk وOpenCilk، اللتان تعبّر كلمتاهما المفتاحيتان `cilk_spawn` و`cilk_sync` عن التفرع والضم مباشرة.
- المناطق المتوازية والمهام مع `taskwait` في OpenMP بـC وC++ وFortran.
- مكتبة Rayon في Rust، التي دالتها `join` لبنة مكرراتها المتوازية.
- `parallel_invoke` و`task_group` و`parallel_reduce` في Intel oneTBB.

## أنماط ذات صلة

- [سرقة العمل](../سرقة-العمل/): خوارزمية الجدولة التي تجعل التفرع والضم فعالًا بترك العمال الخاملين يأخذون مهامًا من المشغولين.
- [مجمّع الخيوط](../مجمّع-الخيوط/): خيوط العمال التي تنفذ المهام المتفرعة.
- [الخريطة والاختزال](../الخريطة-والاختزال/): قسّم، وعالج، وادمج عبر عنقود بدلًا من عبر الأنوية.
- [التوزيع والتجميع](../التوزيع-والتجميع/): القريب في المراسلة، الذي يفرّع طلبًا إلى عدة مستلمين ويجمّع ردودهم.
- [الحاجز](../الحاجز/): يزامن العمال المتوازين بين مراحل حساب، حيث ينتظر الضم مرة في النهاية.
- [التزامن المهيكل](../التزامن-المهيكل/): يجعل التفرع والضم نطاقات معجمية، بإلغاء ونشر أخطاء تلقائيين.
- [المستقبل والوعد](../المستقبل-والوعد/): تُرجع المهام الفرعية المتفرعة عادةً مستقبلات، والضم انتظارها.
- [المونويد](../المونويد/): الشكل الجبري (دمج تجميعي زائد قيمة محايدة) الذي يجعل دمج النتائج الجزئية صحيحًا.

## المراجع وقراءات إضافية

- Doug Lea، «A Java Fork/Join Framework»، Proceedings of the ACM 2000 Conference on Java Grande، 2000. <https://doi.org/10.1145/337449.337465>
- Doug Lea، *Concurrent Programming in Java: Design Principles and Patterns*، الطبعة الثانية، Addison-Wesley، 1999.
- Melvin E. Conway، «A Multiprocessor System Design»، AFIPS Fall Joint Computer Conference، 1963.
- Timothy G. Mattson وBeverly A. Sanders وBerna L. Massingill، *Patterns for Parallel Programming*، Addison-Wesley، 2004.
- Michael McCool وArch D. Robison وJames Reinders، *Structured Parallel Programming: Patterns for Efficient Computation*، Morgan Kaufmann، 2012.
- Oracle، توثيق Java SE 21 API، «ForkJoinPool». <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ForkJoinPool.html>
- Microsoft، «Task Parallel Library (TPL)». <https://learn.microsoft.com/en-us/dotnet/standard/parallel-programming/task-parallel-library-tpl>
- ويكيبيديا، «Fork–join model». <https://en.wikipedia.org/wiki/Fork%E2%80%93join_model>
