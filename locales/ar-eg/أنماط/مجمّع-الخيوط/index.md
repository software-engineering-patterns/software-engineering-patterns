---
title: مجمّع الخيوط
slug: مجمّع-الخيوط
category: concurrency
kind: pattern
summary: احتفظ بمجموعة ثابتة من خيوط العمال طويلة العمر تأخذ المهام من طابور مشترك، فيعمل العمل بالتزامن دون دفع ثمن إنشاء خيط لكل مهمة أو ترك عدد الخيوط ينمو بلا حد.
aliases:
  - مجمّع الخيوط
  - مجمّع العمال
  - خيط العامل
  - العمال المتكررون
  - المنفِّذ
  - Thread Pool
  - Worker Pool
  - Worker Thread
  - Replicated Workers
  - Executor
tags:
  - concurrency
  - scheduling
  - resource-management
  - throughput
related:
  - المنتج-والمستهلك
  - مجمّع-الكائنات
  - الحاجز-المانع
  - التفرع-والضم
  - سرقة-العمل
  - القائد-الأتباع
  - نصف-متزامن-نصف-غير-متزامن
  - الكائن-النشط
---
# مجمّع الخيوط

## ملخص

مجمّع الخيوط مجموعة صغيرة ثابتة (أو محدودة) من خيوط العمال زائد طابور مهام. تقدم الشيفرة التي لديها عمل مهمة وتحصل على مقبض لنتيجتها؛ ويأخذ أي عامل حر المهمة التالية من الطابور ويشغّلها. تُنشأ الخيوط مرة وتُعاد استخدامها، ويُحد عدد العاملة في آن، ويمتص الطابور الدفقات. هكذا تشغّل كل الخوادم، وبيئات التشغيل، وأنظمة الدفعات تقريبًا العمل المتزامن.

## أسماء أخرى

مجمّع العمال (Worker Pool)، وخيط العامل (Worker Thread)، والعمال المتكررون (Replicated Workers)، والمنفِّذ (Executor، اسم Java للتجريد الذي يقدم المهام إلى مجمّع). انظر مقالة ويكيبيديا عن [مجمّع الخيوط](https://en.wikipedia.org/wiki/Thread_pool).

## الغرض

فصل تقديم مهمة عن الخيط الذي يشغّلها، وإعادة استخدام الخيوط عبر مهام كثيرة لتجنب كلف الإنشاء، وتقييد عدد المهام العاملة بالتزامن حتى يتدهور النظام بشكل متوقع تحت الحمل.

## المشكلة

في نهاية الشهر، تولّد خدمة فوترة فواتير PDF لـ20,000 عميل، ويستطيع العملاء أيضًا تنزيل أي فاتورة عند الطلب. ويستغرق تصيير PDF (تخطيط الجداول، وتضمين الخطوط، وضغط الصور) نحو 150 ملي ثانية من وقت المعالج الخالص.

تعمل الخدمة على Node.js. في الإصدار الأول، يحدث التصيير على الخيط الرئيسي. وأثناء تشغيل نهاية الشهر، ينتظر كل طلب آخر (تسجيلات الدخول، ونقطة نهاية التنزيل، وفحوص الصحة) خلف أي فاتورة تُصيَّر. فتُحجب [حلقة الأحداث](../حلقة-الأحداث/)، ويقفز التأخير من 20 ملي ثانية إلى عدة ثوانٍ، ويعيد المنسّق تشغيل النسخة «غير الصحية» في منتصف الدفعة.

يبدأ الإصدار الثاني خيط عامل جديدًا لكل فاتورة. يكلف كل خيط نسخة محرك JavaScript جديدة، وعدة ميجابايتات من الذاكرة، وعشرات الملي ثواني للبدء. وبدء 20,000 منها دفعة واحدة يستنفد الذاكرة قبل أن ينشغل المعالج بكثير. وحتى بضع مئات في آن يتركان الآلة تبدّل السياق بين الخيوط بدلًا من التصيير.

تريد العمل الثقيل على المعالج خارج الخيط الرئيسي، يعمل على كل الأنوية التي لديك، مع حد صارم لعدد الخيوط الموجودة وجواب محدد لما يحدث حين يصل العمل أسرع مما تستطيع الأنوية معالجته.

## السياق والقوى المؤثرة

- **الخيوط مكلفة الإنشاء** وتستهلك ذاكرة لمكدساتها (أو، في JavaScript، لنسخة محرك معزولة كاملة).
- **خيوط أكثر من الأنوية لا تعني إنتاجية أكثر** للعمل المقيد بالمعالج؛ وبعد حد ما تعني تبديل سياق وإخفاقات ذاكرة مؤقتة أكثر.
- **يحتاج العمل المقيد بالإدخال والإخراج خيوطًا أكثر من الأنوية**، لأن الخيوط تقضي كثيرًا من وقتها منتظرة.
- **الحمل متدفق.** يمتص الطابور دفقة؛ ويحوّل الطابور غير المحدود دفقة طويلة إلى انهيار نفاد ذاكرة أو تأخير بلا حد.
- **يريد المستدعون النتائج**، لا مجرد الإطلاق والنسيان، ويجب أن تصل الإخفاقات إلى المستدعي.
- **تخفق المهام.** يجب ألا يُسقط عامل منهار المجمّع أو يفقد أثر المهمة التي كان يشغّلها.

## الحل

أنشئ العمال مسبقًا وغذِّهم من طابور:

1. **التقديم**: يسلّم المستدعي مهمة إلى المجمّع ويتلقى [المستقبل والوعد](../المستقبل-والوعد/) لنتيجتها.
2. **الطابور**: إن كان كل العمال مشغولين، تنتظر المهمة في طابور محدود. وحين يمتلئ الطابور، تقرر **سياسة رفض** ما يحدث: ارفض بخطأ، أو شغّل المهمة في خيط المستدعي، أو أسقط الأقدم، أو احجب المستدعي.
3. **التنفيذ**: يأخذ عامل خامل المهمة التالية، ويشغّلها، ويكمل مستقبل المستدعي بالنتيجة أو الخطأ.
4. **إعادة الاستخدام**: يعود العامل إلى أخذ المهام. وإن انهار، يستبدله المجمّع.
5. **الإغلاق**: توقف عن قبول المهام، ودع المهام المصطفة والعاملة تنتهي (أو ألغها)، ثم أوقف العمال.

المشاركون:

- **العميل**: يقدم المهام وينتظر النتائج.
- **المهمة**: وحدة عمل قائمة بذاتها بمدخلها.
- **طابور المهام**: مخزن [المنتج والمستهلك](../المنتج-والمستهلك/) محدود بين العملاء والعمال.
- **العمال**: خيوط طويلة العمر تدور «خذ مهمة، شغّلها».
- **مدير المجمّع**: ينشئ العمال ويستبدلهم، ويطبق سياسة الرفض، ويعالج الإغلاق.

حجّم المجمّع بحسب العمل. للمهام المقيدة بالمعالج، ابدأ بعامل واحد لكل نواة (ناقص واحد إن احتاج الخيط الرئيسي نواة أيضًا). وللعمل المختلط، يعطي كتاب *Java Concurrency in Practice* قاعدة تقريبية معروفة: الخيوط = الأنوية × الاستخدام المستهدف للمعالج × (1 + زمن الانتظار / زمن الحساب). ثم قِس.

## البنية

```mermaid
flowchart LR
    C1[Download endpoint] -->|submit| Q[(Bounded task queue)]
    C2[Month-end batch] -->|submit| Q
    Q -->|full| X[Rejection policy: 503 or wait]
    Q --> W1[Worker 1]
    Q --> W2[Worker 2]
    Q --> W3[Worker 3]
    W1 -->|result or error| F[Caller's promise]
    W2 --> F
    W3 --> F
```

لا يتحدث العملاء مع العمال مباشرة أبدًا. يقدمون إلى الطابور ويتلقون وعدًا. ويأخذ كل عامل مهمة واحدة في كل مرة ويكمل الوعد المقابل. وحين يمتلئ الطابور، تجيب سياسة الرفض العميل فورًا، فيصبح الحمل الزائد «ليس الآن» سريعة وصريحة بدلًا من نمو ذاكرة بلا حد. وعدد العمال، لا عدد الطلبات، هو ما يقرر كم من المعالج يستطيع العمل استهلاكه.

## مثال

يشغّل Node.js JavaScript على خيط واحد، لكن `worker_threads` يعطيك خيوطًا متوازية حقيقية. يحتفظ هذا المجمّع بمجموعة ثابتة منها، ويضع المهام في طابور حتى حد، ويرفض بعده، ويستبدل العمال المنهارين، ويغلق بلطف.

```typescript
// worker-pool.ts
import { Worker } from "node:worker_threads";

export class PoolSaturatedError extends Error {
  constructor(public readonly queued: number) {
    super(`worker pool saturated: ${queued} tasks queued`);
    this.name = "PoolSaturatedError";
  }
}

type Reply<O> = { ok: true; value: O } | { ok: false; error: string };
interface Task<I, O> { input: I; resolve: (value: O) => void; reject: (error: Error) => void }

export class WorkerPool<I, O> {
  private readonly idle: Worker[] = [];
  private readonly running = new Map<Worker, Task<I, O>>();
  private readonly queue: Task<I, O>[] = [];
  private accepting = true;
  private onDrained: (() => void) | undefined;

  constructor(
    private readonly script: URL,
    private readonly options: { size: number; maxQueue: number },
  ) {
    for (let i = 0; i < options.size; i++) this.idle.push(this.spawn());
  }

  run(input: I): Promise<O> {
    if (!this.accepting) return Promise.reject(new Error("worker pool is shutting down"));
    if (this.queue.length >= this.options.maxQueue) {
      return Promise.reject(new PoolSaturatedError(this.queue.length)); // rejection policy
    }
    return new Promise<O>((resolve, reject) => {
      this.queue.push({ input, resolve, reject });
      this.dispatch();
    });
  }

  get stats() {
    return { idle: this.idle.length, busy: this.running.size, queued: this.queue.length };
  }

  async shutdown(): Promise<void> {
    this.accepting = false;
    if (this.queue.length > 0 || this.running.size > 0) {
      await new Promise<void>((resolve) => (this.onDrained = resolve));
    }
    await Promise.all(this.idle.splice(0).map((worker) => worker.terminate()));
  }

  private dispatch(): void {
    while (this.idle.length > 0 && this.queue.length > 0) {
      const worker = this.idle.pop()!;
      const task = this.queue.shift()!;
      this.running.set(worker, task);
      worker.postMessage(task.input);
    }
    if (this.queue.length === 0 && this.running.size === 0) this.onDrained?.();
  }

  private spawn(): Worker {
    const worker = new Worker(this.script);
    worker.on("message", (reply: Reply<O>) => {
      const task = this.running.get(worker);
      this.running.delete(worker);
      if (reply.ok) task?.resolve(reply.value);
      else task?.reject(new Error(reply.error));
      this.idle.push(worker);
      this.dispatch();
    });
    worker.on("error", (error: Error) => {
      this.running.get(worker)?.reject(error); // uncaught error: worker is about to exit
      this.running.delete(worker);
    });
    worker.on("exit", () => {
      const task = this.running.get(worker);
      this.running.delete(worker);
      task?.reject(new Error("worker exited while running a task"));
      const index = this.idle.indexOf(worker);
      if (index >= 0) this.idle.splice(index, 1);
      if (this.accepting || this.queue.length > 0) this.idle.push(this.spawn()); // replace it
      this.dispatch();
    });
    return worker;
  }
}
```

يعمل سكربت العامل داخل كل خيط. يلتقط أخطاء المهام بنفسه ويبلّغها بيانات، فلا يكلف إخفاق تصيير عادي خيطًا.

```typescript
// invoice-worker.ts
import { parentPort } from "node:worker_threads";
import { renderInvoicePdf, type InvoiceData } from "./invoice-renderer.js";

parentPort?.on("message", async (invoice: InvoiceData) => {
  try {
    const pdf = await renderInvoicePdf(invoice); // CPU-heavy, runs off the main thread
    parentPort?.postMessage({ ok: true, value: pdf });
  } catch (error) {
    parentPort?.postMessage({ ok: false, error: error instanceof Error ? error.message : String(error) });
  }
});
```

يشارك التطبيق مجمّعًا واحدًا بين نقطة نهاية التنزيل ودفعة نهاية الشهر. تحوّل نقطة النهاية التشبع إلى `503 Service Unavailable` مع ترويسة `Retry-After`؛ وتحد الدفعة تقديماتها حتى لا تطلق سياسة الرفض أبدًا.

```typescript
// invoices.ts
import { availableParallelism } from "node:os";
import { WorkerPool, PoolSaturatedError } from "./worker-pool.js";
import type { InvoiceData } from "./invoice-renderer.js";

const pdfPool = new WorkerPool<InvoiceData, Uint8Array>(
  new URL("./invoice-worker.js", import.meta.url),
  { size: Math.max(1, availableParallelism() - 1), maxQueue: 200 },
);

export async function handleInvoiceDownload(invoiceId: string) {
  const invoice = await loadInvoice(invoiceId);
  try {
    const pdf = await pdfPool.run(invoice);
    return { status: 200, headers: { "content-type": "application/pdf" }, body: pdf };
  } catch (error) {
    if (error instanceof PoolSaturatedError) {
      return { status: 503, headers: { "retry-after": "5" }, body: "Busy generating invoices, try again shortly." };
    }
    throw error;
  }
}

export async function runMonthEndBilling(customerIds: string[]): Promise<string[]> {
  const failed: string[] = [];
  const inFlight = new Set<Promise<void>>();
  for (const customerId of customerIds) {
    const job: Promise<void> = (async () => {
      const invoice = await createInvoice(customerId);
      const pdf = await pdfPool.run(invoice);
      await storeAndEmail(invoice, pdf);
    })()
      .catch(() => void failed.push(customerId)) // retried in the next run
      .finally(() => inFlight.delete(job));
    inFlight.add(job);
    if (inFlight.size >= 50) await Promise.race(inFlight); // leave queue room for downloads
  }
  await Promise.all(inFlight);
  return failed;
}

process.once("SIGTERM", () => void pdfPool.shutdown());

declare function loadInvoice(id: string): Promise<InvoiceData>;
declare function createInvoice(customerId: string): Promise<InvoiceData>;
declare function storeAndEmail(invoice: InvoiceData, pdf: Uint8Array): Promise<void>;
```

لا يفعل الخيط الرئيسي الآن إلا التنسيق. على آلة بثماني أنوية، يصيّر سبعة عمال بالتوازي، ويبقى تأخير تسجيل الدخول وفحص الصحة ثابتًا أثناء التشغيل، والذاكرة محدودة بسبع نسخ محرك زائد 200 فاتورة مصطفة على الأكثر.

## متى تستخدمه

- حين تكون لديك مهام مستقلة كثيرة قصيرة إلى متوسطة وإنشاء خيط لكل مهمة بطيء جدًا أو يستخدم ذاكرة كثيرة.
- حين سيحجب العمل الثقيل على المعالج في غير ذلك حلقة أحداث أو خيط طلب.
- حين تحتاج حدًا صارمًا على التزامن لحماية المعالج، أو الذاكرة، أو موردًا لاحقًا.
- حين يقبل خادم الطلبات أسرع مما يستطيع معالجتها ويحتاج سلوك حمل زائد محددًا.
- حين تريد مكانًا واحدًا لرصد التزامن وضبطه: عمق الطابور، والعمال المشغولون، وأعداد الرفض.

## متى لا تستخدمه

- حين يكون العمل مقيدًا بالإدخال والإخراج وبيئة تشغيلك لاتزامنية أصلًا. ففي Node.js، لا تحتاج استدعاءات الشبكة وقاعدة البيانات خيوط عمال؛ تعالج حلقة الأحداث آلافًا منها.
- حين تكون المهام طويلة العمر (ساعات، أو إلى الأبد فعليًا، مثل مستمع اتصالات). أعطها خيوطًا مخصصة بدلًا من شغل عمال المجمّع بشكل دائم.
- حين تُحجب المهام منتظرة مهامًا أخرى في المجمّع نفسه. فمع مجمّع محدود، ينتج هذا جمود تضور الخيوط؛ استخدم مجمّعات منفصلة أو [التفرع والضم](../التفرع-والضم/)، الذي صُمم مجدوله [سرقة العمل](../سرقة-العمل/) للمهام الفرعية التكرارية.
- حين تريد إعادة استخدام كائنات مكلفة (اتصالات، ومحللات) بدلًا من تشغيل مهام. فذلك [مجمّع الكائنات](../مجمّع-الكائنات/)؛ مجمّع الخيوط ينفذ العمل، ومجمّع الكائنات يُعير الموارد.
- حين تحتاج المهام ضمانات ترتيب عبر التقديمات. فالعمال المتعددون يكتملون بأي ترتيب؛ استخدم منفذًا بعامل واحد أو [طابور التحديث الأحادي](../طابور-التحديث-الأحادي/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يعيد استخدام الخيوط، مزيلًا كلفة الإنشاء لكل مهمة | يحتاج حجم المجمّع وحجم الطابور ضبطًا، والقيم الصحيحة تتغير مع عبء العمل |
| يحد التزامن، معطيًا استخدام موارد متوقعًا | المهام التي تحجب بعضها قد تجمّد مجمّعًا محدودًا |
| يمتص الطابور الدفقات؛ ويجعل الرفض الحمل الزائد صريحًا | تضيف المهام المصطفة تأخيرًا لا يراه المستدعون حتى يكبر |
| يفصل تقديم المهام عن سياسة التنفيذ | تتسرب الحالة المحلية للخيط بين المهام التي تتشارك عاملًا |
| مكان مركزي للمقاييس، والتسمية، ومعالجة الأخطاء | يتيح المجمّع المشترك لعبء عمل صاخب تجويع آخر |

التوتر المحوري بين الإنتاجية والعزل. المجمّع المشترك الكبير الواحد يستخدم العتاد بكفاءة، لكن عبء عمل واحد بطيئًا أو مُغرِقًا قد يشغل كل عامل ويجوّع كل شيء آخر. والمجمّعات المنفصلة لكل عبء عمل (نمط [الحاجز المانع](../الحاجز-المانع/)) تحتوي الضرر على حساب سعة خاملة في كلٍّ منها. وللطابور نسخته من التوتر: الطابور الطويل يتجنب رفض العمل لكنه يحوّل الحمل الزائد إلى تأخير، كثيرًا أسوأ من رفض صادق. أبقِ الطوابير قصيرة بما يكفي لأن تنتهي المهمة المصطفة ضمن صبر المستدعي.

## ملاحظات التنفيذ

- **قيّد الطابور واختر سياسة رفض.** يستخدم `Executors.newFixedThreadPool` في Java طابورًا غير محدود؛ وتحت حمل زائد مستمر ينمو حتى تنفد الذاكرة. ابنِ `ThreadPoolExecutor` بطابور محدود و`RejectedExecutionHandler` صريح.
- **حجّم من القياسات.** المقيد بالمعالج: نحو عامل لكل نواة. والمقيد بالإدخال والإخراج في بيئة تشغيل حاجبة: استخدم صيغة الأنوية والاستخدام والانتظار وتحقق باختبارات الحمل. ويربط [قانون Little](https://en.wikipedia.org/wiki/Little%27s_law) طول الطابور، والإنتاجية، والتأخير.
- **اعزل أعباء العمل.** أعطِ العمل الحرج والجماعي مجمّعات منفصلة، أو طابور أولويات، حتى لا يستطيع عمل دفعات تجويع الطلبات التفاعلية. وتحد دفعة المثال عددها الجاري للسبب نفسه.
- **عالج موت العمال.** استبدل العمال المنهارين وأخفق المهمة التي كانوا يشغّلونها، كما يفعل معالج `exit` في المثال.
- **تجنب الانتظارات المتداخلة.** المهمة التي تقدم مهمة فرعية إلى المجمّع نفسه وتنتظرها قد تتجمد حين يفعل ذلك كل العمال في آن.
- **نظّف الحالة المحلية للخيط.** كل ما تخزنه مهمة في التخزين المحلي للخيط ينجو إلى المهمة التالية على ذلك العامل.
- **انقل، لا تنسخ، المخازن المؤقتة الكبيرة** بين الخيوط في Node.js بتمرير قائمة نقل إلى `postMessage`، حين لا يكون المخزن مشتركًا مع أي شيء آخر.
- **أغلق بلطف** عند إشارات الإنهاء: توقف عن القبول، واستنزف، ثم أنهِ.
- **سمِّ الخيوط وصدّر المقاييس**: حجم المجمّع، وعدد المشغولين، وعمق الطابور، والرفضات، وتأخير المهام مقسمًا إلى وقت الانتظار ووقت التشغيل.

## استخدامات معروفة

- `ExecutorService` و`ThreadPoolExecutor` في Java، و`ForkJoinPool` خلف التيارات المتوازية.
- مجمّع الخيوط المُدار في .NET، الذي يستخدمه `Task.Run` وكثير من البنية اللاتزامنية.
- يشغّل libuv، المكتبة تحت Node.js، عمليات نظام الملفات، وعمليات بحث DNS، وبعض التشفير على مجمّع خيوط حجمه الافتراضي 4 ويمكن تغييره بـ`UV_THREADPOOL_SIZE`.
- `concurrent.futures.ThreadPoolExecutor` و`ProcessPoolExecutor` في Python.
- تشغّل حاويات servlet مثل Apache Tomcat كل طلب على عامل من مجمّع محدود يُهيأ بـ`maxThreads`.
- Piscina، مكتبة مجمّع خيوط عمال واسعة الاستخدام لـNode.js.

## أنماط ذات صلة

- [المنتج والمستهلك](../المنتج-والمستهلك/): طابور المهام في قلب كل مجمّع خيوط.
- [مجمّع الكائنات](../مجمّع-الكائنات/): يجمّع كائنات قابلة لإعادة الاستخدام يستعيرها المستدعون؛ ومجمّع الخيوط يشغّل المهام عنك.
- [الحاجز المانع](../الحاجز-المانع/): مجمّعات منفصلة لكل اعتمادية أو عبء عمل لاحتواء الإخفاقات والحمل الزائد.
- [التفرع والضم](../التفرع-والضم/): يقسّم مهمة كبيرة إلى مهام فرعية على مجمّع مصمم للتكرار.
- [سرقة العمل](../سرقة-العمل/): استراتيجية جدولة يأخذ فيها العمال الخاملون مهامًا من طوابير العمال المشغولين.
- [القائد/الأتباع](../القائد-الأتباع/): متغير مجمّع تتناوب فيه الخيوط على انتظار الأحداث، متجنبةً طابور تسليم.
- [نصف متزامن/نصف غير متزامن](../نصف-متزامن-نصف-غير-متزامن/): معمارية تضع فيها طبقة لاتزامنية العمل في طابور لمجمّع تزامني.
- [الكائن النشط](../الكائن-النشط/): يضع استدعاءات الطرق في طابور للتنفيذ على خيطه أو مجمّعه ويُرجع مستقبلات.

## المراجع وقراءات إضافية

- Brian Goetz وTim Peierls وJoshua Bloch وJoseph Bowbeer وDavid Holmes وDoug Lea، *Java Concurrency in Practice*، Addison-Wesley، 2006، الفصل 6، «Task Execution»، والفصل 8، «Applying Thread Pools». <https://jcip.net/>
- Douglas Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000. يغطي القائد والتابعين ونصف تزامني ونصف لاتزامني، معماريات الخوادم القائمة على المجمّعات.
- Oracle، «ThreadPoolExecutor»، توثيق Java SE 21 API. <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ThreadPoolExecutor.html>
- Microsoft، «The managed thread pool»، توثيق .NET. <https://learn.microsoft.com/en-us/dotnet/standard/threading/the-managed-thread-pool>
- توثيق Node.js، «Worker threads». <https://nodejs.org/api/worker_threads.html>
- توثيق libuv، «Thread pool work scheduling». <https://docs.libuv.org/en/v1.x/threadpool.html>
- توثيق Python، «concurrent.futures: Launching parallel tasks». <https://docs.python.org/3/library/concurrent.futures.html>
- ويكيبيديا، «Thread pool». <https://en.wikipedia.org/wiki/Thread_pool>
