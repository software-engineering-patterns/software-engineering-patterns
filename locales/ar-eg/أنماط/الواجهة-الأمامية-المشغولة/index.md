---
title: الواجهة الأمامية المشغولة
slug: الواجهة-الأمامية-المشغولة
category: anti-patterns
kind: anti-pattern
summary: تؤدي الطبقة التي تستقبل طلبات المستخدمين أيضًا عملًا طويل الأمد أو كثيف الموارد، فتجوّع المهام البطيئة الطلبات العادية ويجب توسيع الواجهة الأمامية كلها من أجل أثقل مهمة.
aliases:
  - الواجهة الأمامية المشغولة
  - طبقة الويب المثقلة
  - سد حلقة الأحداث
  - Busy Front End
  - Overloaded web tier
  - Blocking the event loop
tags:
  - performance
  - scalability
  - cloud
  - background-processing
related:
  - موازنة-الحمل-عبر-الطوابير
  - الطلب-والرد-غير-المتزامن
  - المستهلكون-المتنافسون
  - قاعدة-البيانات-المشغولة
  - الإدخال-والإخراج-المتزامن
  - الحاجز-المانع
  - العملية-طويلة-الأمد
  - طابور-الأولوية
---
# الواجهة الأمامية المشغولة

## ملخص

الواجهة الأمامية المشغولة تطبيق ويب أو واجهة برمجية تؤدي عملًا ثقيلًا، مثل توليد التقارير، أو تغيير حجم الصور، أو ضغط التصديرات، أو استدعاء أنظمة لاحقة بطيئة في سلاسل طويلة، على العمليات والخيوط نفسها التي تجيب الطلبات التفاعلية. ولأن تلك الموارد مشتركة، قد تجعل حفنة من الطلبات المكلفة كل طلب آخر بطيئًا، بما فيها فحوص الصحة وتسجيلات الدخول. والإصلاح نقل العمل الثقيل إلى عمال خلفيين منفصلين، عادةً عبر طابور، وترك الواجهة الأمامية صغيرة، وسريعة، ومستجيبة.

## أسماء أخرى

يأتي الاسم من أنماط الأداء المضادة لـMicrosoft للتطبيقات السحابية في Azure Architecture Center. وفي أوساط Node.js الشكل الأكثر ظهورًا «سد حلقة الأحداث». وتقول فرق العمليات أحيانًا ببساطة «طبقة الويب تؤدي عملًا دفعيًا». ولاحظ أن «الواجهة الأمامية» هنا تعني الطبقة على جانب الخادم التي تستقبل الطلبات، لا كود المتصفح، وإن كان المبدأ نفسه ينطبق على الخيط الرئيسي للمتصفح، حيث ينتمي العمل الثقيل إلى [عامل ويب](https://en.wikipedia.org/wiki/Web_worker).

## الأعراض

- **قفزات زمن استجابة عبر نقاط نهاية غير مترابطة.** حين يطلب أحدهم تصديرًا كبيرًا، تتباطأ صفحة المنتج ونقطة نهاية تسجيل الدخول أيضًا.
- **وحدة معالجة أو ذاكرة عالية على نسخ الويب أثناء عمليات محددة.** يُظهر تحليل الأداء معظم الوقت مصروفًا في الضغط، أو معالجة الصور، أو عرض PDF، أو تحويل البيانات، لا في معالجة الطلبات.
- **انتهاء مهل الطلبات الطويلة.** تفشل التصديرات أو الرفعات عند مهلة الخمول لموازن الحمل (كثيرًا من 30 إلى 120 ثانية)، ويعيد المستخدمون المحاولة، مضيفين حملًا أكثر.
- **فشل فحوص الصحة تحت الحمل.** يعلّم المنسّق النسخ السليمة غير سليمة لأن حلقة الأحداث أو مجمّع الخيوط كان مشغولًا جدًا عن الإجابة، ثم يعيد تشغيلها، ما يقتل العمل الجاري.
- **توسع تلقائي لا يلحق أبدًا.** تتوسع الواجهة الأمامية أفقيًا بسبب وحدة المعالجة، لكن كل نسخة جديدة تقبل أيضًا مهامًا ثقيلة، فتنمو الكلفة دون إصلاح زمن الاستجابة.
- **مقاييس تأخر حلقة الأحداث أو تجويع مجمّع الخيوط.** في Node.js، يبلّغ `perf_hooks.monitorEventLoopDelay` عن تأخيرات بمئات الميلي ثواني. وفي خوادم مجمّعات الخيوط، تنمو الطلبات المصطفة بينما كل الخيوط مشغولة.

## الأسباب

- **كان أبسط مكان لوضعه.** يملك الطلب كل المدخلات، فيؤدي المعالج العمل ويعيد النتيجة. وللمدخلات الصغيرة هذا لا بأس به، ويُشحن بسرعة.
- **نمت المدخلات.** التصدير الذي عالج 500 صف عند الإطلاق يعالج 500,000 صف بعد عامين. ولم يعد أحد النظر في التصميم.
- **توقعات تزامنية من واجهة المستخدم.** تُظهر الشاشة مؤشر انتظار وتنتظر رابط تنزيل، فيُبنى الخلفي لإنتاج الملف داخل الطلب.
- **لا بنية تحتية للمعالجة الخلفية.** دون طابور وعامل في مكانهما، تبدو إضافة واحد مشروعًا، فيبقى العمل في طبقة الويب.
- **سوء فهم اللاتزامن.** تفترض الفرق أن دوال `async` أو خيوطًا خلفية إضافية تجعل العمل مجانيًا. وفي Node.js، العمل المقيد بوحدة المعالجة في دالة async ما زال يعمل على الخيط الرئيسي الوحيد. وفي خوادم مجمّعات الخيوط، إطلاق خيوط خلفية كثيرة من عملية الويب يتنافس على النوى والذاكرة نفسها.

## العواقب

- **سد رأس الطابور.** في بيئة تشغيل [حلقة أحداث](https://en.wikipedia.org/wiki/Event_loop)، حساب متزامن من ثانيتين يؤخر كل طلب آخر على تلك العملية ثانيتين.
- **توسع مقترن.** يجب أن تحجّم كل نسخة واجهة أمامية لأثقل مهمة، وتوسّع الطبقة كلها حين تحتاج المهام وحدها السعة.
- **عمل ضائع.** تقتل عمليات النشر، وإعادات التشغيل، وإخفاقات فحوص الصحة المهام الجارية، لأن عمر المهمة مربوط باتصال HTTP.
- **تضخيم إعادة المحاولة.** يعيد المستخدمون والعملاء محاولة الطلبات المنتهية مهلتها، فتعمل المهمة الثقيلة نفسها عدة مرات بالتزامن، نسخة محلية من [عاصفة إعادة المحاولة](../عاصفة-إعادة-المحاولة/).
- **مرونة ضعيفة.** خطأ يجعل مهمة واحدة بطيئة أو شرهة للذاكرة يُسقط الموقع التفاعلي، إذ لا يوجد [الحاجز المانع](../الحاجز-المانع/) بينهما.

## مثال

تقدم واجهة برمجية لإدارة متجر إلكتروني تصدير مبيعات. يحمّل المعالج شهرًا من الطلبات، ويحسب إحصاءات لكل منتج، ويعرض CSV، ويضغطه، كله داخل الطلب. ويستخدم كائني `Request` و`Response` القياسيين من Fetch API، كما يدعمهما Node.js 18 وما بعده وبيئات التشغيل الحديثة الأخرى.

```typescript
import { gzipSync } from "node:zlib";

interface OrderLine { orderId: string; sku: string; quantity: number; unitPriceCents: number; placedAt: Date }
interface SalesRepository { linesBetween(from: Date, to: Date): Promise<OrderLine[]> }

export function makeExportHandler(sales: SalesRepository) {
  return async function handleExport(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const from = new Date(url.searchParams.get("from") ?? "");
    const to = new Date(url.searchParams.get("to") ?? "");
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      return new Response("from and to are required ISO dates", { status: 400 });
    }

    const lines = await sales.linesBetween(from, to); // can be hundreds of thousands of rows

    // CPU-bound work on the request path
    const bySku = new Map<string, { units: number; revenueCents: number; orders: Set<string> }>();
    for (const l of lines) {
      const s = bySku.get(l.sku) ?? { units: 0, revenueCents: 0, orders: new Set<string>() };
      s.units += l.quantity;
      s.revenueCents += l.quantity * l.unitPriceCents;
      s.orders.add(l.orderId);
      bySku.set(l.sku, s);
    }
    const csv = ["sku,units,revenue,orders"]
      .concat([...bySku].map(([sku, s]) => `${sku},${s.units},${(s.revenueCents / 100).toFixed(2)},${s.orders.size}`))
      .join("\n");
    const body = gzipSync(csv); // blocks the event loop for the whole compression

    return new Response(body, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Encoding": "gzip",
        "Content-Disposition": 'attachment; filename="sales.csv"',
      },
    });
  };
}
```

مع نطاق تواريخ صغير يعود هذا في 200 ميلي ثانية ولا أحد يلاحظ. وحين يصدّر مستخدم مالية عامًا، يستغرق استدعاء قاعدة البيانات 20 ثانية ويحتجز التجميع و`gzipSync` الخيط الرئيسي عدة ثوانٍ أخرى. وخلال تلك الثواني، لا تستطيع عملية Node.js نفسها قبول أي طلب آخر أو الإجابة عنه. فتفشل فحوص الصحة، ويعيد المنسّق تشغيل النسخة، ويموت التصدير، وينقر المستخدم الزر مجددًا.

## الحل بعد إعادة الهيكلة

افصل قبول الطلب عن أداء العمل. تتحقق الواجهة الأمامية من الطلب، وتسجّل مهمة، وتضع رسالة في طابور، وتعيد `202 Accepted` مع رابط حالة، وهو نمط [الطلب والرد غير المتزامن](../الطلب-والرد-غير-المتزامن/). ويستهلك مجمّع منفصل من العمال الطابور ([المستهلكون المتنافسون](../المستهلكون-المتنافسون/))، ويكتب النتيجة في تخزين الكائنات، ويعلّم المهمة منتهية. ويمتص الطابور الدفعات، كما في [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/)، ويتوسع العمال حسب عمق الطابور مستقلين عن طبقة الويب.

```typescript
import { gzip } from "node:zlib";
import { promisify } from "node:util";

// Shared contracts
export interface ExportJob { id: string; requestedBy: string; from: string; to: string }
export type JobStatus =
  | { state: "queued" | "running" }
  | { state: "done"; downloadUrl: string }
  | { state: "failed"; reason: string };

interface JobQueue { send(job: ExportJob): Promise<void>; receive(handler: (job: ExportJob) => Promise<void>): void }
interface JobStore { set(id: string, status: JobStatus): Promise<void>; get(id: string): Promise<JobStatus | undefined> }
interface BlobStore { put(key: string, body: Uint8Array, contentType: string): Promise<void>; signedUrl(key: string, ttlSeconds: number): Promise<string> }

// Front end: quick, bounded work only.
export function makeExportApi(queue: JobQueue, jobs: JobStore) {
  return {
    async start(req: Request, userId: string): Promise<Response> {
      const { from, to } = (await req.json()) as { from?: string; to?: string };
      if (!from || !to || Number.isNaN(Date.parse(from)) || Number.isNaN(Date.parse(to))) {
        return Response.json({ error: "from and to are required ISO dates" }, { status: 400 });
      }
      const job: ExportJob = { id: crypto.randomUUID(), requestedBy: userId, from, to };
      await jobs.set(job.id, { state: "queued" });
      await queue.send(job);
      return Response.json({ id: job.id }, { status: 202, headers: { Location: `/exports/${job.id}` } });
    },

    async status(jobId: string): Promise<Response> {
      const status = await jobs.get(jobId);
      return status ? Response.json(status) : new Response(null, { status: 404 });
    },
  };
}

// Back-end worker: a separate deployment that scales on queue length.
const gzipAsync = promisify(gzip); // runs on libuv's thread pool, not the main thread

export function startExportWorker(queue: JobQueue, jobs: JobStore, blobs: BlobStore, sales: SalesRepository): void {
  queue.receive(async (job) => {
    await jobs.set(job.id, { state: "running" });
    try {
      const lines = await sales.linesBetween(new Date(job.from), new Date(job.to));
      const csv = buildSalesCsv(lines);
      const key = `exports/${job.id}.csv.gz`;
      await blobs.put(key, await gzipAsync(csv), "application/gzip");
      await jobs.set(job.id, { state: "done", downloadUrl: await blobs.signedUrl(key, 3600) });
    } catch (err) {
      await jobs.set(job.id, { state: "failed", reason: err instanceof Error ? err.message : String(err) });
      throw err; // let the queue redeliver or dead-letter according to its policy
    }
  });
}

function buildSalesCsv(lines: OrderLine[]): string {
  const bySku = new Map<string, { units: number; revenueCents: number; orders: Set<string> }>();
  for (const l of lines) {
    const s = bySku.get(l.sku) ?? { units: 0, revenueCents: 0, orders: new Set<string>() };
    s.units += l.quantity;
    s.revenueCents += l.quantity * l.unitPriceCents;
    s.orders.add(l.orderId);
    bySku.set(l.sku, s);
  }
  return ["sku,units,revenue,orders"]
    .concat([...bySku].map(([sku, s]) => `${sku},${s.units},${(s.revenueCents / 100).toFixed(2)},${s.orders.size}`))
    .join("\n");
}
```

يرسل العميل إلى `/exports`، ويحصل على `202` مع ترويسة `Location` في بضع ميلي ثوانٍ، ويستطلع رابط الحالة (أو يتلقى [خطاف الويب](../خطاف-الويب/) أو إشعارًا فوريًا) حتى يرى `done`. ولا تلمس طبقة الويب البيانات الثقيلة أبدًا. وإن انهار عامل، يعيد الطابور تسليم الرسالة، فاجعل المهمة متساوية القوة: الكتابة إلى مفتاح مشتق من معرّف المهمة تعني أن تشغيلًا ثانيًا يكتب فوق الملف نفسه.

على جانب البنية التحتية، العامل نشره الخاص، أو تطبيق حاوية، أو دالة بلا خوادم يطلقها الطابور، بقاعدة توسعه الخاصة (مثلًا، نسخة لكل 20 رسالة مصطفة، حتى حد أقصى). وأعطه ذاكرة أكثر ومهلًا أطول من طبقة الويب. ووجّه المهام العاجلة عبر [طابور الأولوية](../طابور-الأولوية/) إن كان يجب ألا تنتظر بعض التصديرات خلف الكبيرة.

إن كان العمل مقيدًا بوحدة المعالجة لكنه قصير (عشرات الميلي ثواني)، فقد يكون الطابور الكامل أكثر مما تحتاج. وفي Node.js، ينقل `worker_threads` أو مجمّع عمال الحساب خارج الخيط الرئيسي داخل العملية نفسها. وهذا يحمي زمن استجابة الطلبات لكنه ما زال يتشارك وحدة معالجة النسخة وذاكرتها، فهو إصلاح جزئي.

لتأكيد المشكلة والإصلاح، قِس الواجهة الأمامية بدلًا من التخمين. تتبّع تأخر حلقة الأحداث (يكشفه Node.js عبر `perf_hooks.monitorEventLoopDelay`) أو طول طابور مجمّع الخيوط، إلى جانب زمن الاستجابة عند المئين 99 لنقطة نهاية رخيصة مثل فحص الصحة. وقبل التغيير، يرتفع زمن الاستجابة الطرفي لتلك النقطة الرخيصة كلما شغّل أحدهم تصديرًا. وبعده، تبقى النقطة الرخيصة مستوية بينما يمتص عمق الطابور ووحدة معالجة العمال الحمل. واختبار حمل يمزج بضعة طلبات ثقيلة بكثير من الخفيفة يُظهر الفرق أفضل بكثير من اختبار لا يقصف إلا نقطة نهاية واحدة.

## متى تستخدمه

أداء العمل في الواجهة الأمامية مقبول حين:

- **يكون العمل صغيرًا ومحدودًا.** عرض صفحة، والتحقق من المدخلات، وتحويل بضع مئات من الصفوف واجبات واجهة أمامية عادية. وضع حدودًا صريحة (أقصى عدد صفوف، وأقصى حجم ملف) حتى يبقى ذلك صحيحًا.
- **يجب أن يحصل المستخدم على النتيجة فورًا وهي سريعة.** حساب ضريبة أو بحث قصير يكتمل في أقل من 100 ميلي ثانية ينبغي أن يبقى متزامنًا.
- **تكون حركة المرور منخفضة ومعزولة.** أداة داخلية ببضعة مستخدمين يوميًا، منشورة منفصلة عن الخدمات المواجهة للعملاء، لا تحتاج طابورًا.
- **تصنع نموذجًا أوليًا.** ابنِ النسخة المتزامنة أولًا لتتعلم شكل المهمة، ثم انقلها حالما تُعرف الأحجام الحقيقية.

## متى لا تستخدمه

- **العمل الذي تنمو كلفته مع بيانات المستخدم.** التصديرات، والاستيرادات، والتقارير، والعمليات بالجملة ستتجاوز في النهاية حدود وقت الطلب.
- **العمل المقيد بوحدة المعالجة في بيئات تشغيل حلقة الأحداث.** يتوقف Node.js، وDeno، والخيوط الرئيسية للمتصفح كليًا طوال المدة.
- **المهام التي يجب أن تنجو من إعادات التشغيل.** كل ما يجب أن ينتهي حتى لو أُعيد نشر النسخة يحتاج طابورًا دائمًا.
- **الواجهات الأمامية المشتركة المواجهة للعملاء.** ينبغي ألا تُضعف المهام الثقيلة لبضعة مستخدمين تجربة الجميع.
- **الاستدعاءات التي تنتشر إلى أنظمة لاحقة بطيئة.** السلاسل الطويلة من الاستدعاءات اللاحقة تحتجز الاتصالات والخيوط؛ اجمعها مع إصلاحات [الإدخال والإخراج المتزامن](../الإدخال-والإخراج-المتزامن/) وانقل التنسيق إلى عامل.

## أنماط ذات صلة

- [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/): العلاج الرئيسي؛ طابور بين الواجهة الأمامية والعمال يلطّف الدفعات.
- [الطلب والرد غير المتزامن](../الطلب-والرد-غير-المتزامن/): البروتوكول لإعادة `202 Accepted` ورابط حالة.
- [العملية طويلة الأمد](../العملية-طويلة-الأمد/): تصميم الواجهة البرمجية لكشف تلك المهام للعملاء.
- [المستهلكون المتنافسون](../المستهلكون-المتنافسون/): يتيح لعدة عمال تشارك الطابور والتوسع أفقيًا.
- [الحاجز المانع](../الحاجز-المانع/): يعزل العمل الثقيل حتى لا يستنزف الموارد المشتركة.
- [قاعدة البيانات المشغولة](../قاعدة-البيانات-المشغولة/): مشكلة الإثقال نفسها في طبقة البيانات؛ ونقل العمل خارج قاعدة البيانات ينبغي ألا يدفعه إلى مسار الطلب.
- [الإدخال والإخراج المتزامن](../الإدخال-والإخراج-المتزامن/): سد الخيوط على الإدخال والإخراج طريقة ذات صلة لتجويع الواجهة الأمامية.

## المراجع وقراءات إضافية

- Microsoft، «Busy Front End antipattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/busy-front-end/>
- Microsoft، «Background jobs»، أفضل ممارسات Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/background-jobs>
- Microsoft، «Queue-Based Load Leveling pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- Microsoft، «Asynchronous Request-Reply pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/asynchronous-request-reply>
- Node.js، «Don't Block the Event Loop (or the Worker Pool)». <https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop>
- توثيق Node.js، «Worker threads». <https://nodejs.org/api/worker_threads.html>
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns*، Addison-Wesley، 2003. أنماط تأسيسية للمراسلة، والقنوات، والمستهلكين المتنافسين.
- Michael T. Nygard، *Release It! Design and Deploy Production-Ready Software*، الطبعة الثانية، Pragmatic Bookshelf، 2018. أنماط استقرار مثل الحواجز المانعة والمهل تمنع العمل البطيء من إسقاط النظام. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
