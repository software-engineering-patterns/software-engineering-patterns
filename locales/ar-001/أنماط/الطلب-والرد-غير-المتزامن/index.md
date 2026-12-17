---
title: الطلب والرد غير المتزامن
slug: الطلب-والرد-غير-المتزامن
category: cloud
kind: pattern
summary: اقبل طلبًا طويل التشغيل فورًا مع موقع للحالة، وأدِّ العمل في الخلفية، ودع العميل يستطلع ذلك الموقع حتى تجهز النتيجة.
aliases:
  - الطلب والرد اللاتزامني
  - الطلب والرد غير المتزامن
  - الاستطلاع عبر HTTP مع 202 Accepted
  - Asynchronous Request-Reply
  - Async Request-Reply
  - HTTP polling with 202 Accepted
tags:
  - http
  - asynchronous-messaging
  - api
  - long-running-work
related:
  - العملية-طويلة-الأمد
  - خطاف-الويب
  - موازنة-الحمل-عبر-الطوابير
  - الطلب-والرد
  - المستهلك-بالاستطلاع
  - مفتاح-عدم-التكرار
  - المستهلكون-المتنافسون
  - صندوق-الصادر-المعاملاتي
---
# الطلب والرد غير المتزامن

## ملخص

حين يستغرق طلب أطول مما ينبغي أن يبقى اتصال HTTP مفتوحًا، يجيب الخادم فورًا بـ`202 Accepted` وعنوان URL يستطيع العميل فحص التقدم عنده. ويحدث العمل في الخلفية، عادةً خلف طابور. ويستطلع العميل عنوان الحالة، منتظرًا بين الفحوص المدة التي يقترحها الخادم، حتى تقول الحالة إن النتيجة جاهزة وتشير إلى مكانها.

## أسماء أخرى

الطلب والرد غير المتزامن (Async Request-Reply)، والاستطلاع عبر HTTP مع 202 Accepted. وتصف أدلة أسلوب الواجهات البرمجية العقد المواجه للعميل بأنه [العملية طويلة الأمد](../العملية-طويلة-الأمد/).

## الغرض

فصل الوقت الذي تحتاجه خدمة خلفية لمعالجة طلب عن الوقت الذي يستطيع العميل تحمّل انتظاره على اتصال واحد، مع إعطاء العميل طريقة واضحة قابلة للاستطلاع لمعرفة متى ينتهي العمل وأين يجد النتيجة.

## المشكلة

تتيح منصتك المحاسبية للعملاء تنزيل كشف نهاية العام بصيغة PDF. فلحساب صغير يستغرق بناء الكشف ثانيتين. ولعميل جملة بـ400,000 معاملة يستغرق أربع دقائق: استعلام دفتر الأستاذ، والمطابقة، والعرض، والرفع.

ينفذ التنفيذ الأول كل ذلك داخل معالج `POST`. الحسابات الصغيرة بخير. أما الكبيرة فتصطدم بمهلة الخمول البالغة 60 ثانية لموازن الحمل، فيرى العميل `504 Gateway Timeout` بينما يواصل الخادم عرض ملف PDF لن يتلقاه أحد. وينقر العميل مجددًا، مبتدئًا مهمة ثانية مدتها أربع دقائق. وفي آخر يوم من السنة المالية يفعل مئات العملاء هذا دفعة واحدة، فتنفد خانات العمال في طبقة الويب، وتبدأ تحميلات الصفحات العادية بالإخفاق أيضًا.

يُطلب من طبقة الويب حمل اتصال مفتوح لعمل لا تتحكم في مدته. ورفع كل مهلة إلى عشر دقائق ينقل المشكلة دون إصلاحها: فللوكلاء، وشبكات الجوال، والمتصفحات حدودها الخاصة، والاتصالات المحمولة طويلًا لا تزال تثبّت موارد الخادم.

## السياق والقوى المؤثرة

- **بعض العمل بطيء بطبيعته.** توليد التقارير، ومعالجة الوسائط، والاستيرادات الجماعية، والتجهيز قد تستغرق دقائق أو ساعات.
- **لوسطاء HTTP مهل.** تغلق موازنات الحمل، والبوابات، ومكتبات العملاء الاتصالات الخاملة قبل انتهاء العمل البطيء بكثير.
- **قد لا يمكن الوصول إلى العملاء.** لا يستطيع متصفح أو عميل خلف جدار حماية تلقي استدعاء راجع دائمًا، فلا يستطيع الخادم ببساطة دفع النتيجة لاحقًا.
- **ينبغي تحرير الموارد مبكرًا.** حمل اتصال لكل مهمة قيد التنفيذ يحد التزامن على الواجهة الأمامية.
- **يحتاج العملاء التقدم والنتيجة.** «مقبول» لا يكفي؛ يجب أن يعرف العميل في النهاية إن نجحت المهمة وأين النتيجة.
- **للاستطلاع كلفة.** كل فحص حالة طلب. والاستطلاع المتكرر جدًا يهدر السعة؛ والنادر جدًا يضيف تأخيرًا.
- **تحدث إعادات المحاولة.** يكرر العملاء والشبكات الطلبات، فيجب ألا ينشئ تقديم المهمة نفسها مرتين مهمتين.

## الحل

قسّم التفاعل إلى ثلاثة موارد ومرحلتين.

1. **التقديم.** يرسل العميل الطلب. تتحقق الواجهة البرمجية منه، وتسجل مهمة، وتسلّم العمل إلى معالج خلفي (عادةً عبر طابور)، وتُرجع `202 Accepted` مع ترويسة `Location` تشير إلى نقطة نهاية حالة وترويسة `Retry-After` تقترح كم ينتظر قبل الفحص الأول.
2. **الاستطلاع.** يصدر العميل طلبات `GET` إلى نقطة نهاية الحالة. وطالما المهمة معلّقة، تجيب نقطة النهاية `200 OK` بجسم يصف الحالة. وحين تنتهي المهمة، تجيب `303 See Other` مع ترويسة `Location` تشير إلى النتيجة. وإن أخفقت المهمة، تبلّغ الحالة عن الإخفاق بصورة منظمة.

المشاركون:

- **العميل**: يقدّم المهمة، ويستطلع الحالة، ويجلب النتيجة.
- **نقطة نهاية الواجهة البرمجية**: تتحقق، وتسجل، وتصفّ، وتستجيب بـ`202` سريعًا.
- **نقطة نهاية الحالة**: تبلّغ عن حالة المهمة من التخزين الدائم.
- **مخزن المهام**: السجل الدائم لحالة كل مهمة، الذي تقرؤه نقطة نهاية الحالة ويحدّثه العامل.
- **الطابور والعامل**: ينفذان العمل البطيء، ثم يحدّثان مخزن المهام.
- **مورد النتيجة**: حيث يعيش المخرَج المنتهي، كثيرًا عنوان URL تخزين محدود زمنيًا.

يختلف هذا عن نمط المراسلة [الطلب والرد](../الطلب-والرد/)، حيث يرسل طالب رسالة على قناة ويتلقى الرد على قناة رد. فالطلب والرد اللاتزامني للعملاء الذين يتحدثون HTTP ولا يستطيعون الاستماع للردود، فيصبح الرد موردًا يجلبونه. وحين *يستطيع* العميل تلقي الاستدعاءات، يحل استدعاء راجع عبر [خطاف الويب](../خطاف-الويب/) محل الاستطلاع ويكون عادةً أكفأ. وتوفر واجهات برمجية كثيرة الاثنين.

## البنية

```mermaid
sequenceDiagram
    participant C as Client
    participant A as API endpoint
    participant Q as Queue
    participant W as Worker
    participant S as Status endpoint
    C->>A: POST /accounts/42/statement-exports
    A->>Q: enqueue job 7f3c
    A-->>C: 202 Accepted, Location: /statement-exports/7f3c/status, Retry-After: 5
    Q->>W: deliver job 7f3c
    C->>S: GET /statement-exports/7f3c/status
    S-->>C: 200 OK {state: "running"}, Retry-After: 5
    W->>W: build and upload PDF
    C->>S: GET /statement-exports/7f3c/status
    S-->>C: 303 See Other, Location: result URL
    C->>C: GET result URL, download PDF
```

لا تؤدي الواجهة الأمامية إلا عملًا سريعًا: التحقق، وإدراجًا في قاعدة البيانات، وإرسالًا إلى الطابور. ويستطيع العامل استغراق دقائق، والتوسع منفصلًا، وإعادة المحاولة دون أن يلاحظ العميل. ونقطة نهاية الحالة رخيصة، لأنها لا تقرأ إلا صفًا واحدًا. وتخبر إعادة التوجيه 303 العميل بجلب مورد مختلف بـ`GET`، وهي الدلالة الصحيحة هنا: العميل يسترجع نتيجة، لا يعيد تقديم الطلب الأصلي.

## مثال

تستخدم معالجات الواجهة البرمجية أدناه نوعي `Request` و`Response` القياسيين للويب، فتعمل في Node.js 18 أو أحدث، أو Deno، أو Bun، أو وقت تشغيل على الحافة. والتخزين والطابور واجهتان حتى تستطيع دعمهما بقاعدة بياناتك ووسيطك.

```typescript
// statement-exports.ts
import { randomUUID } from "node:crypto";

export type ExportState = "queued" | "running" | "succeeded" | "failed";

export interface ExportJob {
  id: string;
  accountId: string;
  year: number;
  state: ExportState;
  idempotencyKey: string;
  resultUrl?: string;
  failureReason?: string;
}

export interface ExportJobStore {
  insert(job: ExportJob): Promise<void>; // unique on (accountId, idempotencyKey)
  get(id: string): Promise<ExportJob | undefined>;
  findByIdempotencyKey(accountId: string, key: string): Promise<ExportJob | undefined>;
  update(id: string, changes: Partial<Pick<ExportJob, "state" | "resultUrl" | "failureReason">>): Promise<void>;
}

export interface ExportQueue {
  send(message: { jobId: string }): Promise<void>;
}

const RETRY_AFTER_SECONDS = "5";

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

export function statementExportApi(store: ExportJobStore, queue: ExportQueue) {
  return {
    // POST /accounts/:accountId/statement-exports
    async submit(request: Request, accountId: string): Promise<Response> {
      const key = request.headers.get("idempotency-key");
      if (!key) return json(400, { title: "Idempotency-Key header is required" });
      const { year } = (await request.json()) as { year?: unknown };
      if (typeof year !== "number" || !Number.isInteger(year)) return json(400, { title: "year must be an integer" });

      let job = await store.findByIdempotencyKey(accountId, key);
      if (!job) {
        job = { id: randomUUID(), accountId, year, state: "queued", idempotencyKey: key };
        await store.insert(job);
        await queue.send({ jobId: job.id });
      }
      const statusUrl = `/statement-exports/${job.id}/status`;
      return json(202, { id: job.id, state: job.state }, { location: statusUrl, "retry-after": RETRY_AFTER_SECONDS });
    },

    // GET /statement-exports/:id/status
    async status(id: string): Promise<Response> {
      const job = await store.get(id);
      if (!job) return json(404, { title: "Unknown export" });
      switch (job.state) {
        case "queued":
        case "running":
          return json(200, { id, state: job.state }, { "retry-after": RETRY_AFTER_SECONDS });
        case "succeeded":
          return new Response(null, { status: 303, headers: { location: job.resultUrl ?? "" } });
        case "failed":
          return json(200, { id, state: job.state, reason: job.failureReason });
      }
    },
  };
}

// The worker, fed by the queue. Transient errors are rethrown so the broker redelivers.
export async function processStatementExport(
  message: { jobId: string },
  deliveryCount: number,
  store: ExportJobStore,
  renderStatementPdf: (accountId: string, year: number) => Promise<Uint8Array>,
  uploadForDownload: (jobId: string, pdf: Uint8Array) => Promise<string>, // returns a time-limited URL
): Promise<void> {
  const job = await store.get(message.jobId);
  if (!job || job.state === "succeeded" || job.state === "failed") return; // duplicate delivery
  await store.update(job.id, { state: "running" });
  try {
    const pdf = await renderStatementPdf(job.accountId, job.year);
    await store.update(job.id, { state: "succeeded", resultUrl: await uploadForDownload(job.id, pdf) });
  } catch (error) {
    if (deliveryCount < 5) throw error;
    await store.update(job.id, { state: "failed", failureReason: error instanceof Error ? error.message : String(error) });
  }
}
```

يقدّم العميل مرة واحدة بمفتاح عدم تكرار، ويحترم `Retry-After`، ويسقّف انتظاره، ويستسلم عند موعد نهائي. ويعمل على جانب الخادم في Node.js، حيث تكشف `redirect: "manual"` الرد 303 فيستطيع العميل معاملته «منتهيًا». أما عميل المتصفح فسيدع `fetch` يتبع إعادة التوجيه ويفحص `response.redirected` بدلًا من ذلك.

```typescript
// export-client.ts
import { randomUUID } from "node:crypto";

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function retryAfterMs(header: string | null, fallbackMs: number): number {
  if (!header) return fallbackMs;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return seconds * 1000;
  const date = Date.parse(header); // Retry-After may also be an HTTP date
  return Number.isNaN(date) ? fallbackMs : Math.max(0, date - Date.now());
}

export async function downloadYearEndStatement(baseUrl: string, accountId: string, year: number): Promise<string> {
  const deadline = Date.now() + 15 * 60_000;
  const submit = await fetch(new URL(`/accounts/${accountId}/statement-exports`, baseUrl), {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": randomUUID() },
    body: JSON.stringify({ year }),
  });
  if (submit.status !== 202) throw new Error(`Export rejected with ${submit.status}`);
  const statusUrl = new URL(submit.headers.get("location") ?? "", baseUrl);
  let waitMs = retryAfterMs(submit.headers.get("retry-after"), 5_000);

  while (Date.now() + waitMs < deadline) {
    await sleep(Math.min(waitMs, 60_000));
    const response = await fetch(statusUrl, { redirect: "manual" });
    if (response.status === 303) return response.headers.get("location") ?? "";
    if (!response.ok) throw new Error(`Status check failed with ${response.status}`);
    const body = (await response.json()) as { state: string; reason?: string };
    if (body.state === "failed") throw new Error(`Export failed: ${body.reason ?? "unknown reason"}`);
    waitMs = retryAfterMs(response.headers.get("retry-after"), waitMs);
  }
  throw new Error("Gave up waiting for the statement export");
}

const downloadUrl = await downloadYearEndStatement("https://api.ledger.example.com", "42", 2025);
console.log(`Statement ready: ${downloadUrl}`);
```

على جانب البنية التحتية، الطابور وسيط دائم، والعمال مجمع موسَّع منفصلًا من [المستهلكون المتنافسون](../المستهلكون-المتنافسون/)، وتعيش النتيجة في تخزين الكائنات خلف عنوان URL موقّع قصير العمر، فلا تبث طبقة الواجهة البرمجية الملفات الكبيرة أبدًا.

## متى تستخدمه

- حين تستغرق المعالجة روتينيًا أطول من مهل الوكلاء، أو البوابات، أو العملاء في المسار.
- حين لا يستطيع العملاء تلقي الاستدعاءات الراجعة: المتصفحات، أو تطبيقات الجوال، أو المستدعون خلف جدران الحماية.
- حين تريد أن تبقى الواجهة الأمامية مستجيبة بينما يُخزَّن العمل البطيء ويُعالج بإيقاع الخدمة الخلفية.
- حين يحتاج العملاء معرفة نتيجة عمل بدؤوه، لا فقط أنه قُبل.
- حين تريد إبقاء الواجهة البرمجية تزامنية الأسلوب (HTTP عادي) بينما التنفيذ مدفوع بالرسائل.

## متى لا تستخدمه

- حين ينتهي العمل خلال ثانية أو اثنتين؛ فالاستجابة التزامنية أبسط للجميع.
- حين يستطيع العميل تلقي الاستدعاءات الراجعة بموثوقية. فـ[خطاف الويب](../خطاف-الويب/) يتجنب حركة الاستطلاع.
- حين يحتاج العميل تدفقًا مستمرًا من التحديثات؛ فالأحداث المرسلة من الخادم أو WebSockets أنسب.
- حين لا يحتاج المستدعي النتيجة إطلاقًا؛ فالمراسلة «أطلق وانسَ» تكفي.
- حين تحتاج استجابة في الوقت الحقيقي للاكتمال. فالاستطلاع يضيف تأخيرًا حتى فاصل واحد.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تستجيب الواجهة الأمامية في ميلي ثوانٍ بغض النظر عن طول المهمة | يجب أن ينفذ العملاء الاستطلاع، والمواعيد النهائية، ومعالجة إعادة التوجيه |
| لا اتصالات محمولة مفتوحة أثناء العمل البطيء | يولّد الاستطلاع حركة ويضيف تأخيرًا حتى فاصل واحد |
| تتوسع المعالجة الخلفية وتعيد المحاولة باستقلال | أجزاء متحركة أكثر: مخزن مهام، وطابور، وعمال، ونقطة نهاية حالة |
| يعمل مع أي عميل HTTP، بما فيه المتصفحات | يجب تخزين حالة المهمة بشكل دائم وتنظيفها |
| ملاءمة طبيعية للتقديم متساوي القوى والتسليم المكرر | تظهر الإخفاقات لاحقًا وأبعد عن الطلب الذي سببها |

التوتر المحوري بين الاستجابة والبساطة. تتخلى عن أبسط واجهة برمجية ممكنة (استدعاء واحد، وإجابة واحدة) لتكسب واجهة أمامية تبقى سريعة وخدمة خلفية تستطيع أخذ وقتها. وفاصل الاستطلاع هو حيث يظهر هذا التوتر كل يوم: اضبط `Retry-After` من توزيع مدة المهمة الحقيقي، ودعه ينمو للمهام الطويلة بوضوح بدلًا من الاستطلاع كل ثانية لساعة.

## ملاحظات التنفيذ

- **اجعل التقديم متساوي القوى.** اشترط [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/) وادعمه بقيد تفرد، فيُرجع `POST` معاد محاولته المهمة الموجودة بدلًا من بدء أخرى.
- **سجّل وصفّ ذريًا.** إدراج المهمة ثم إرسال الرسالة قد يترك مهمة عالقة في `queued` إن أخفق الإرسال. استخدم [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/) أو مخزنًا يطلق المعالجة من الصف المدرج.
- **فوّض نقطة نهاية الحالة.** تتسرب معرّفات المهام عبر السجلات وتاريخ المتصفح. افحص أن المستدعي يملك المهمة، أو استخدم عنوان حالة موقّعًا لا يمكن تخمينه.
- **أنهِ المهام.** احتفظ بالمهام المنتهية ونتائجها لفترة محددة، ثم احذفها، وأرجع `404` أو `410 Gone` بعد ذلك.
- **بلّغ عن الإخفاق بوضوح.** استخدم جسم خطأ منظمًا، مثل Problem Details (RFC 9457)، عند مورد الحالة أو النتيجة.
- **ادعم الإلغاء حين يهم.** يتيح `DELETE` على مورد المهمة للعملاء إيقاف عمل لم يعودوا يحتاجونه.
- **أرجع 303، لا 302.** يخبر `303 See Other` العملاء بجلب النتيجة بـ`GET`؛ وبعض العملاء يعيدون الطريقة الأصلية مع `302`.

## استخدامات معروفة

- تُرجع Azure Resource Manager وواجهات Azure REST البرمجية الكثيرة `202 Accepted` مع ترويستي `Location` أو `Azure-AsyncOperation` للعمليات طويلة التشغيل.
- تعرّف مقترحات تحسين الواجهات البرمجية لدى Google العمليات طويلة التشغيل (AIP-151)، حيث تُرجع دالة مورد عملية يستطلعه العميل.
- تتبع واجهات برمجية كثيرة لمزوّدي السحابة للتجهيز، وتحويل ترميز الوسائط، وتصدير البيانات الجماعي نموذج التقديم ثم الاستطلاع.

## أنماط ذات صلة

- [العملية طويلة الأمد](../العملية-طويلة-الأمد/): رؤية تصميم الواجهة البرمجية للتفاعل نفسه، مركزة على كيفية صياغة مورد العملية في العقد.
- [خطاف الويب](../خطاف-الويب/): بديل الدفع؛ يستدعي الخادم العميل حين تنتهي المهمة.
- [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/): الطابور بين الواجهة البرمجية والعمال الذي يمتص الدفقات.
- [الطلب والرد](../الطلب-والرد/): نمط المراسلة حيث يصل الرد على قناة رد بدلًا من الاستطلاع.
- [المستهلك بالاستطلاع](../المستهلك-بالاستطلاع/): الشكل العام لحلقة العميل.
- [المستهلكون المتنافسون](../المستهلكون-المتنافسون/): كيف يتوسع مجمع العمال.
- [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/): يجعل التقديم المتكرر آمنًا.
- [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/): يُبقي سجل المهمة والرسالة المصفوفة متسقين.

## المراجع وقراءات إضافية

- Microsoft، «Asynchronous Request-Reply pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/async-request-reply>
- R. Fielding وM. Nottingham وJ. Reschke (محررون)، «HTTP Semantics»، RFC 9110، IETF، 2022، الأقسام عن 202 Accepted و303 See Other وRetry-After. <https://www.rfc-editor.org/rfc/rfc9110>
- M. Nottingham وE. Wilde وS. Dalal، «Problem Details for HTTP APIs»، RFC 9457، IETF، 2023. <https://www.rfc-editor.org/rfc/rfc9457>
- Google، «AIP-151: Long-running operations»، API Improvement Proposals. <https://google.aip.dev/151>
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003، «Request-Reply» و«Polling Consumer». <https://www.enterpriseintegrationpatterns.com/>
- ويكيبيديا، «Polling (computer science)». <https://en.wikipedia.org/wiki/Polling_(computer_science)>
- ويكيبيديا، «List of HTTP status codes». <https://en.wikipedia.org/wiki/List_of_HTTP_status_codes>
