---
title: العملية طويلة الأمد
slug: العملية-طويلة-الأمد
category: api-design
kind: pattern
summary: حين يبدأ طلب عملًا يستغرق أطول من استدعاء HTTP معقول، أعد مورد عملية فورًا ودع العميل يستطلعه، أو ينتظره، أو يلغيه حتى يبلّغ عن نتيجة أو خطأ.
aliases:
  - العملية طويلة الأمد
  - LRO
  - مورد العملية
  - مورد المهمة غير المتزامنة
  - Long-Running Operation
  - Operation resource
  - Async job resource
tags:
  - api
  - asynchronous
  - http
  - polling
related:
  - الطلب-والرد-غير-المتزامن
  - خطاف-الويب
  - التصميم-الموجه-بالموارد
  - مفتاح-عدم-التكرار
  - التراجع-الأسي-مع-الارتعاش
  - المستقبل-والوعد
  - hateoas
  - المهلة
---
# العملية طويلة الأمد

## ملخص

تحوّل العملية طويلة الأمد (LRO) العمل البطيء إلى مورد. تعود الدالة التي تبدأ العمل فورًا بكائن عملية له اسم، وعلم `done`، وبيانات وصفية للتقدم، وفي النهاية إما نتيجة أو خطأ. ويستطلع العملاء العملية، أو ينتظرونها، أو يسردونها، أو يلغونها، مستخدمين الدوال القياسية نفسها التي يستخدمونها لأي مورد آخر.

## أسماء أخرى

LRO؛ ومورد العملية؛ ومورد المهمة غير المتزامنة. وتصف إرشادات Azure لدى Microsoft الفكرة نفسها مراقب حالة أو مورد حالة عملية، وتظهر المراسلة على مستوى البنية التحتية وراءها في هذا الفهرس بوصفها [الطلب والرد غير المتزامن](../الطلب-والرد-غير-المتزامن/).

## الغرض

إعطاء العملاء مقبضًا موحدًا دائمًا على عمل يعيش أطول من طلب HTTP واحد، حتى يستطيعوا تتبع التقدم، واسترجاع النتيجة، والإلغاء، دون إبقاء اتصال مفتوح أو اختراع نقطة حالة لكل ميزة.

## المشكلة

يتيح منتج ذكاء أعمال للعملاء تصدير سنة من بيانات المبيعات ملف Parquet. يستغرق تصدير مستأجر صغير أربع ثوانٍ. ويستغرق تصدير مستأجر كبير إحدى عشرة دقيقة. قدّمت النسخة الأولى `POST /v1/exports` بتزامن: أبقى الطلب الاتصال حتى يجهز الملف، ثم أعاد رابط التنزيل.

لم يستطع المستأجرون الكبار الحصول على تصديراتهم أبدًا. يغلق موازن الحمل الاتصالات الخاملة بعد 60 ثانية، ويستسلم عميل الهاتف بعد 30، وللوكلاء المؤسسيين حدودهم الخاصة. وحين ينقطع اتصال، يستمر الخادم في العمل على تصدير لن يستلمه أحد، ويعيد العميل المحاولة، بادئًا تصديرًا ثانيًا لإحدى عشرة دقيقة. وقتلت عمليات النشر الطلبات الجارية، فأهمل كل إصدار التصديرات بصمت. ولم يستطع الدعم إخبار عميل هل تصديره يعمل، أو فشل، أو انتهى، لأن العمل بلا هوية خارج الطلب الذي بدأه.

ثم أضاف الفريق ميزة «جهّز قاعدة بيانات مخصصة»، ثم «استورد جهات الاتصال جملة»، ثم «أعد بناء فهرس البحث». حصلت كلٌّ منها على نقطة حالة مخترعة خاصة بأسماء حقول خاصة: `state`، و`status`، و`phase`، و`isComplete`. وكتبت فرق العملاء أربع حلقات استطلاع مختلفة.

## السياق والقوى المؤثرة

- **ينبغي أن تكون طلبات HTTP قصيرة.** تفرض موازنات الحمل، والوكلاء، والعملاء كلها مهلات، وتربط الطلبات الطويلة الاتصالات والخيوط.
- **بعض العمل بطيء بطبيعته.** يستغرق التصدير، والتجهيز، وتحويل الوسائط، وتدريب التعلم الآلي دقائق أو ساعات.
- **يحتاج العملاء إجابة في النهاية.** «مقبول» لا يكفي؛ يحتاجون النتيجة أو خطأً دقيقًا.
- **يجب أن ينجو العمل من الإخفاقات.** ينبغي ألا تفقد عمليات النشر، والانهيارات، والاتصالات المنقطعة العمل أو تكرره.
- **يريد المستخدمون تقدمًا وتحكمًا.** شريط التقدم وزر الإلغاء أساسيان للعمليات البطيئة.
- **الاتساق عبر الواجهة البرمجية مهم.** شكل عملية واحد وحلقة استطلاع واحدة لكل دالة بطيئة أرخص بكثير للعملاء من واحد لكل ميزة.

## الحل

قسّم العمل إلى مرحلتين. تتحقق دالة البدء من الطلب، وتسجّل العمل بدوام، وتسلّمه إلى عامل خلفية، وتعيد مورد عملية فورًا. والعملية حينها مورد من الدرجة الأولى بدوال قياسية، ويحدّثها العامل حتى تنتهي.

لمورد العملية (متبعًا AIP-151 لدى Google) هذه الحقول:

- `name`: اسم مورد فريد مثل `operations/exp-5f2a`، يُستخدم لجلبها، أو انتظارها، أو إلغائها.
- `done`: `false` أثناء جريان العمل، و`true` حالما ينتهي، بنجاح أو لا.
- `metadata`: معلومات تقدم خاصة بالدالة، مثل نسبة الإكمال، أو الصفوف المعالجة، أو المرحلة الحالية.
- `response` أو `error`: يُضبط واحد بالضبط حين تكون `done` صحيحة. وللاستجابة النوع نفسه الذي كانت الدالة ستعيده بتزامن.

المشاركون:

- **دالة البدء**: تتحقق من المدخلات، وتحفظ المهمة، وتضعها في طابور، وتعيد العملية. وينبغي أن تقبل [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/) أو معرّفًا يختاره العميل حتى لا تبدأ إعادات المحاولة عملًا مكررًا.
- **مخزن العمليات**: تخزين دائم لحالة العملية، منفصل عن عملية العامل.
- **العامل**: ينفذ العمل، ويحدّث البيانات الوصفية، ويكتب الاستجابة أو الخطأ النهائي. ويستهلك العمال عادةً من طابور.
- **خدمة العمليات**: تكشف Get، وList، وCancel، وDelete، واختياريًا Wait على العمليات.
- **مستطلع العميل**: يستطلع بفواصل متزايدة، ويحترم `Retry-After`، ويلتزم بموعد نهائي، ويفك الاستجابة النهائية.

الواجهة البرمجية الناتجة المكافئ البعيد لـ[المستقبل والوعد](../المستقبل-والوعد/): العملية مقبض لقيمة لا توجد بعد.

## البنية

```mermaid
sequenceDiagram
    participant C as Client
    participant A as API
    participant S as Operation store
    participant Q as Work queue
    participant W as Worker
    C->>A: POST /v1/tenants/t1/exports (Idempotency-Key)
    A->>S: create operation (done=false)
    A->>Q: enqueue job
    A-->>C: 200 Operation {name, done: false}
    Q->>W: deliver job
    loop while running
        W->>S: update metadata (progress)
        C->>A: GET /v1/operations/{name}
        A-->>C: {done: false, metadata} + Retry-After
    end
    W->>S: done=true, response={downloadUri}
    C->>A: GET /v1/operations/{name}
    A-->>C: {done: true, response}
```

لا ينتظر العميل أبدًا العمل البطيء مباشرة؛ بل ينتظر قراءات رخيصة للعملية. ولا يتشارك العامل والواجهة البرمجية إلا مخزن العمليات والطابور، فيمكن إعادة نشر الواجهة البرمجية بحرية بينما يستمر العمل، ويمكن للطابور إعادة تسليم مهمة عامل منهار. وتدع ترويسة `Retry-After` الخادم يخبر العملاء بعدد مرات الاستطلاع، ويستطيع الخادم رفعها تحت الحمل.

## مثال

يعرّف جانب الخادم نوع عملية عامًا، ويبدأ تصديرًا، ويدع عاملًا يحدّثه.

```typescript
interface Status {
  code: number; // gRPC-style canonical code, for example 13 = INTERNAL
  message: string;
}

export interface Operation<TResponse, TMetadata> {
  name: string;
  done: boolean;
  metadata: TMetadata;
  response?: TResponse;
  error?: Status;
  createTime: string;
  updateTime: string;
}

interface ExportMetadata {
  state: "QUEUED" | "EXPORTING" | "UPLOADING" | "CANCELING";
  rowsExported: number;
  estimatedRows: number;
  cancelRequested: boolean;
}

interface ExportResponse {
  downloadUri: string;
  expireTime: string;
  sizeBytes: number;
}

type ExportOperation = Operation<ExportResponse, ExportMetadata>;

interface OperationStore {
  findByRequestId(requestId: string): Promise<ExportOperation | undefined>;
  insert(op: ExportOperation, requestId: string): Promise<void>;
  get(name: string): Promise<ExportOperation | undefined>;
  update(name: string, change: (op: ExportOperation) => ExportOperation): Promise<ExportOperation>;
}

interface JobQueue {
  enqueue(job: { operation: string; tenant: string; year: number }): Promise<void>;
}

export async function startExport(
  store: OperationStore,
  queue: JobQueue,
  tenant: string,
  year: number,
  requestId: string,
): Promise<ExportOperation> {
  // A retried start returns the original operation instead of starting new work.
  const existing = await store.findByRequestId(requestId);
  if (existing) return existing;

  const now = new Date().toISOString();
  const op: ExportOperation = {
    name: `operations/exp-${crypto.randomUUID()}`,
    done: false,
    metadata: { state: "QUEUED", rowsExported: 0, estimatedRows: 0, cancelRequested: false },
    createTime: now,
    updateTime: now,
  };
  await store.insert(op, requestId);
  await queue.enqueue({ operation: op.name, tenant, year });
  return op;
}

export async function cancelOperation(store: OperationStore, name: string): Promise<ExportOperation> {
  // Cancellation is a request; the worker notices it at its next checkpoint.
  return store.update(name, (op) =>
    op.done ? op : { ...op, metadata: { ...op.metadata, state: "CANCELING", cancelRequested: true }, updateTime: new Date().toISOString() },
  );
}

// Worker: runs in a separate process that consumes the job queue.
interface ExportSource {
  countRows(tenant: string, year: number): Promise<number>;
  streamBatches(tenant: string, year: number, batchSize: number): AsyncIterable<unknown[]>;
}

interface FileSink {
  write(batch: unknown[]): Promise<void>;
  finish(): Promise<{ uri: string; sizeBytes: number; expireTime: string }>;
  abort(): Promise<void>;
}

export async function runExport(
  store: OperationStore,
  source: ExportSource,
  sink: FileSink,
  job: { operation: string; tenant: string; year: number },
): Promise<void> {
  const stamp = () => new Date().toISOString();
  try {
    const estimatedRows = await source.countRows(job.tenant, job.year);
    let rowsExported = 0;

    for await (const batch of source.streamBatches(job.tenant, job.year, 10_000)) {
      await sink.write(batch);
      rowsExported += batch.length;
      const op = await store.update(job.operation, (o) => ({
        ...o,
        metadata: { ...o.metadata, state: o.metadata.cancelRequested ? "CANCELING" : "EXPORTING", rowsExported, estimatedRows },
        updateTime: stamp(),
      }));
      if (op.metadata.cancelRequested) {
        await sink.abort();
        await store.update(job.operation, (o) => ({ ...o, done: true, error: { code: 1, message: "Canceled by user" }, updateTime: stamp() }));
        return;
      }
    }

    await store.update(job.operation, (o) => ({ ...o, metadata: { ...o.metadata, state: "UPLOADING" }, updateTime: stamp() }));
    const file = await sink.finish();
    await store.update(job.operation, (o) => ({
      ...o,
      done: true,
      response: { downloadUri: file.uri, expireTime: file.expireTime, sizeBytes: file.sizeBytes },
      updateTime: stamp(),
    }));
  } catch (error) {
    await sink.abort();
    await store.update(job.operation, (o) => ({
      ...o,
      done: true,
      error: { code: 13, message: error instanceof Error ? error.message : "Export failed" },
      updateTime: stamp(),
    }));
  }
}
```

يستطلع مساعد العميل بفاصل متنامٍ، ويحترم `Retry-After` الخاص بالخادم، ويستسلم عند موعد نهائي، ويحوّل الحالة النهائية إلى قيمة أو استثناء:

```typescript
export class OperationFailedError extends Error {
  constructor(public readonly operation: string, public readonly status: Status) {
    super(`${operation} failed: ${status.message}`);
    this.name = "OperationFailedError";
  }
}

interface WaitOptions<TMetadata> {
  signal?: AbortSignal;
  initialDelayMs?: number;
  maxDelayMs?: number;
  onProgress?: (metadata: TMetadata) => void;
}

export async function waitForOperation<TResponse, TMetadata>(
  baseUrl: string,
  operation: Operation<TResponse, TMetadata>,
  options: WaitOptions<TMetadata> = {},
): Promise<TResponse> {
  const { signal, initialDelayMs = 1_000, maxDelayMs = 30_000, onProgress } = options;
  let current = operation;
  let delay = initialDelayMs;

  while (!current.done) {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, delay);
      signal?.addEventListener("abort", () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
    });

    const response = await fetch(`${baseUrl}/v1/${current.name}`, { signal });
    if (!response.ok) throw new Error(`Polling ${current.name} failed: ${response.status}`);
    current = (await response.json()) as Operation<TResponse, TMetadata>;
    onProgress?.(current.metadata);

    const retryAfterSeconds = Number(response.headers.get("retry-after"));
    delay = retryAfterSeconds > 0 ? retryAfterSeconds * 1_000 : Math.min(delay * 1.5, maxDelayMs);
  }

  if (current.error) throw new OperationFailedError(current.name, current.error);
  if (!current.response) throw new Error(`${current.name} finished without a response`);
  return current.response;
}

// Usage: start an export, show progress, stop waiting after 20 minutes.
const api = "https://bi.example.com";
const started = await fetch(`${api}/v1/tenants/acme/exports`, {
  method: "POST",
  headers: { "content-type": "application/json", "idempotency-key": "export-acme-2025-req-42" },
  body: JSON.stringify({ year: 2025, format: "PARQUET" }),
});
const op = (await started.json()) as ExportOperation;

try {
  const result = await waitForOperation<ExportResponse, ExportMetadata>(api, op, {
    signal: AbortSignal.timeout(20 * 60 * 1000),
    onProgress: (m) => console.log(`${m.state}: ${m.rowsExported} of ${m.estimatedRows} rows`),
  });
  console.log(`Download: ${result.downloadUri} (${result.sizeBytes} bytes)`);
} catch (error) {
  if (error instanceof DOMException && error.name === "TimeoutError") {
    console.log(`Still running; check ${op.name} later.`); // the work continues on the server
  } else {
    throw error;
  }
}
```

لاحظ أن الموعد النهائي للعميل لا يوقف إلا انتظار العميل. تستمر العملية في الجريان، واسمها كل ما يحتاجه أي أحد لالتقاطها لاحقًا، من عملية أخرى أو يوم آخر.

## متى تستخدمه

- يستغرق عمل دالة بانتظام أطول من بضع ثوانٍ، أو تتنوع مدته على نطاق واسع حسب حجم المدخل.
- يجب أن ينجو العمل من عمليات النشر، والانهيارات، واتصالات العملاء المنقطعة.
- يحتاج المستخدمون تقارير تقدم أو القدرة على الإلغاء.
- دوال كثيرة عبر واجهة برمجية بطيئة، وتريد شكلًا متسقًا واحدًا ومساعد عميل واحدًا لها كلها.
- يجب أن تكون النتيجة قابلة للاسترجاع لاحقًا من عملية غير التي بدأت العمل.

## متى لا تستخدمه

- ينتهي العمل بموثوقية في أقل بكثير من ثانية أو اثنتين. الاستجابة المتزامنة أبسط للجميع.
- يحتاج العميل إخباره بالإكمال دون استطلاع ويستطيع استقبال استدعاءات HTTP واردة؛ [خطاف الويب](../خطاف-الويب/) عند الإكمال أكفأ، وإن كانت واجهات برمجية كثيرة تقدم الاثنين.
- «العملية» في الحقيقة كائن نطاق طويل العمر بدورة حياة خاصة، مثل اشتراك أو جولة تدريب يديرها المستخدمون مباشرة. مذجه موردًا عاديًا بحقل `state`.
- العميل متصفح يحتاج تدفقًا متصلًا من النتائج أثناء إنتاجها. تلائم الاستجابات المتدفقة أو الأحداث المرسلة من الخادم أفضل.
- العمل الذي يُطلق ويُنسى حيث لا يحتاج أحد النتيجة، مثل تسخين الذاكرة المؤقتة. ضعه في طابور وأعد `202 Accepted` دون عملية.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا اتصالات طويلة الإمساك؛ يعمل عبر أي وكيل أو موازن حمل | يجب أن يستطلع العملاء، ما يضيف كمونًا وطلبات |
| ينجو العمل من عمليات النشر وانقطاع العملاء | يتطلب تخزين عمليات دائمًا، وطابورًا، وعمالًا |
| تقدم، ونتيجة، وإلغاء موحدة عبر كل الدوال البطيئة | تتراكم سجلات العمليات وتحتاج سياسات احتفاظ |
| إعادات المحاولة آمنة حين تكون البدايات عديمة التكرار | تقايض فواصل الاستطلاع الاستجابة مقابل الحمل |
| تسمح أسماء العمليات بالاسترجاع اللاحق من أي مكان | الإلغاء تعاوني وقد يصل متأخرًا جدًا ليهم |

التوتر المحوري بين الاستجابة والكلفة. تخبر فواصل الاستطلاع القصيرة العملاء بسرعة حين ينتهي العمل، لكنها تضاعف حمل القراءة؛ والفواصل الطويلة رخيصة لكنها تجعل تصديرًا لأربع ثوانٍ يبدو تصديرًا لثلاثين. ابدأ الاستطلاع بسرعة ثم تراجع (كما يفعل المثال)، ودع الخادم يوجّه العملاء بـ`Retry-After`، وقدّم دالة Wait على جانب الخادم أو [خطاف الويب](../خطاف-الويب/) إكمال للعملاء الذين يريدون كمونًا أقل دون إغراق الواجهة البرمجية. وللدوال السريعة عادةً والبطيئة أحيانًا فقط، فكّر في إعادة النتيجة النهائية مباشرة حين ينتهي العمل ضمن نافذة قصيرة وعملية خلاف ذلك؛ ويدع `Prefer: respond-async` من RFC 7240 العملاء يعبّرون عن السلوك الذي يريدونه.

## ملاحظات التنفيذ

- **اجعل البدايات عديمة التكرار.** اقبل مفتاح عدم تكرار أو معرّف عملية يختاره العميل؛ فالعميل الذي تنتهي مهلته عند استدعاء البدء سيعيد محاولته.
- **أبقِ نوع الاستجابة مطابقًا للمتزامن.** إن كانت دالة تستطيع إعادة `ExportResponse` مباشرة، فينبغي أن تكون `response` للعملية ذلك النوع بالضبط.
- **نمّط البيانات الوصفية.** وثّق حقول التقدم التي تبلّغ عنها كل دالة. وكثيرًا ما تكون «نسبة الإكمال» العامة أقل فائدة من تقدم النطاق مثل الصفوف المصدّرة.
- **عامل الإلغاء أفضل جهد.** يسجّل استدعاء الإلغاء طلبًا؛ ويفحصه العامل عند نقاط آمنة. وبلّغ عن العملية الملغاة منتهية بخطأ إلغاء، حتى يستطيع العملاء تمييزها عن النجاح.
- **اضبط الاحتفاظ.** احتفظ بالعمليات المنتهية فترة موثّقة (أيامًا، لا إلى الأبد) وأعد `404` بعدها. وتنتمي روابط التنزيل المنتهية إلى الاستجابة، كما يفعل `expireTime` في المثال.
- **استخدم النبضات للعمل العالق.** إن مات عامل دون الانتهاء، لا شيء يعلّم العملية منتهية. سجّل وقت نبضة واجعل كانسًا يُفشل العمليات ذات النبضة القديمة أو يعيدها إلى الطابور.
- **اكشف List بالمرشحات.** «أرني تصديراتي الجارية» حاجة دعم وواجهة شائعة؛ اسرد العمليات بمرشح على `done` ورقّمها.
- **اربط من النتيجة.** يوفر رابط [HATEOAS](../hateoas/) من استجابة البدء إلى العملية، أو ترويسة HTTP `Operation-Location` على طراز Azure، على العملاء بناء الرابط.
- **اختبر بساعة مزيفة ومخزن في الذاكرة.** قُد العامل خطوة بخطوة وأكّد تسلسل حالات العملية التي سيلاحظها العميل.

## استخدامات معروفة

- تعيد واجهات Google Cloud البرمجية `google.longrunning.Operation` من الدوال البطيئة وتكشف `GetOperation`، و`ListOperations`، و`CancelOperation`، و`DeleteOperation`، و`WaitOperation`، كما يحدد AIP-151.
- يعيد Azure Resource Manager `202 Accepted` أو `201 Created` مع ترويستي `Azure-AsyncOperation` أو `Location` تشيران إلى مورد حالة يستطلعه العملاء.
- تكشف خدمات AWS موارد مهام ووظائف للعمل البطيء، مثل مهام النسخ في Amazon Transcribe وأحداث المكدس في AWS CloudFormation، تُستطلع بالمعرّف.
- تسلك واجهة Kubernetes البرمجية طريقًا مختلفًا: ينشئ العملاء مورد حالة مرغوبة ويراقبون `status` الخاص به يتقارب، وهذا بديل المورد العادي الموصوف أعلاه.

## أنماط ذات صلة

- [الطلب والرد غير المتزامن](../الطلب-والرد-غير-المتزامن/): آلية HTTP العامة (اقبل، ثم استطلع نقطة حالة) التي يوحّدها هذا النمط في مورد عملية منمّط بدوال قياسية.
- [خطاف الويب](../خطاف-الويب/): يدفع الإكمال إلى العميل بدلًا من جعله يستطلع؛ ويُقدّم كثيرًا إلى جانب العمليات.
- [التصميم الموجه بالموارد](../التصميم-الموجه-بالموارد/): العمليات موارد بدوال Get، وList، وDelete القياسية زائد دالة Cancel مخصصة.
- [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/): يجعل استدعاء البدء آمنًا لإعادة المحاولة.
- [التراجع الأسي مع الارتعاش](../التراجع-الأسي-مع-الارتعاش/): ينبغي أن ينتشر جدول الاستطلاع لعملاء كثيرين في آن، لا أن يتزامن.
- [المستقبل والوعد](../المستقبل-والوعد/): النظير داخل العملية، مقبض لنتيجة غير متاحة بعد.
- [المهلة](../المهلة/): موعد انتظار العميل النهائي منفصل عن عمر العملية نفسها.
- [HATEOAS](../hateoas/): تستطيع الروابط توجيه العملاء إلى العملية، وحالما تنتهي، إلى نتيجتها.

## المراجع وقراءات إضافية

- Google، «AIP-151: Long-running operations»، API Improvement Proposals. <https://google.aip.dev/151>
- Microsoft، «Asynchronous Request-Reply pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/async-request-reply>
- Microsoft، «Microsoft REST API Guidelines»، بما فيها توجيهات Azure بشأن العمليات طويلة الأمد. <https://github.com/microsoft/api-guidelines>
- JJ Geewax، *API Design Patterns*، Manning، 2021. فيه فصل عن العمليات طويلة الأمد. <https://www.manning.com/books/api-design-patterns>
- R. Fielding وM. Nottingham وJ. Reschke (محررون)، «HTTP Semantics»، RFC 9110، IETF، 2022. يعرّف `202 Accepted` و`Retry-After`. <https://www.rfc-editor.org/rfc/rfc9110>
- James M. Snell، «Prefer Header for HTTP»، RFC 7240، IETF، 2014. يعرّف `respond-async`. <https://www.rfc-editor.org/rfc/rfc7240>
- Microsoft، «Web API design best practices»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
- ويكيبيديا، «Polling (computer science)». <https://en.wikipedia.org/wiki/Polling_(computer_science)>
