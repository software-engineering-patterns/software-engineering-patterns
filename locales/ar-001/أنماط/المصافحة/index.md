---
title: المصافحة
slug: المصافحة
category: resilience
kind: pattern
summary: دع الخادم يخبر عملاءه، قبل أن يرسلوا العمل، إن كان يستطيع قبوله، فينتظر المستدعون أو يذهبون إلى مكان آخر بدلًا من التكدس على خادم مشغول.
aliases:
  - المصافحة
  - مصافحة السعة
  - مصافحة القبول
  - Handshaking
  - Capacity Handshake
  - Admission Handshake
tags:
  - flow-control
  - overload
  - distributed-systems
  - stability
related:
  - الضغط-العكسي
  - التخلص-من-الحمل
  - الخنق
  - تحديد-المعدل
  - مراقبة-نقطة-نهاية-الصحة
  - قاطع-الدائرة
  - موازنة-الحمل-عبر-الطوابير
  - إعادة-المحاولة
---
# المصافحة

## ملخص

تضيف المصافحة تبادلًا قصيرًا بين العميل والخادم يشير فيه الخادم إن كان جاهزًا لمزيد من العمل. فيقول الخادم المشغول «ليس الآن» برخص، قبل أن يلتزم العميل بموارد لطلب سيخدمه الخادم ببطء أو لن يخدمه أصلًا. ويصفها Michael Nygard في *Release It!* نمطَ استقرار يتيح للخادم حماية نفسه بخنق عبء عمله، عبر التعاون مع مستدعيه.

## أسماء أخرى

مصافحة السعة (Capacity Handshake) أو مصافحة القبول (Admission Handshake). والفكرة العامة لـ[المصافحة](https://en.wikipedia.org/wiki/Handshake_(computing)) في البروتوكولات أقدم بكثير: فقد استخدمت الخطوط التسلسلية المصافحة العتادية (RTS/CTS) لهذا الغرض بالضبط، حتى لا يُغرق مرسل مستقبِلًا.

## الغرض

إعطاء الخادم طريقة لرفض العمل أو تأجيله مبكرًا وبرخص، وإعطاء العملاء إشارة موثوقة يستطيعون التصرف بناءً عليها، حتى يُجنَّب الخادم المتشبع مؤقتًا بدلًا من دفنه، ويقضي المستدعون وقتهم مع خوادم تستطيع مساعدتهم فعلًا.

## المشكلة

تحوّل خدمة تحويل مستندات ملفات المكتب المرفوعة إلى PDF. ويستخدم كل تحويل ذاكرة كثيرة، فيستطيع كل عامل تشغيل أربعة تحويلات معًا بأمان. ويقف مجمع من ستة عمال خلف موازن حمل يوزع الطلبات بالتناوب.

يبدأ عميل استيرادًا جماعيًا لـ3,000 مستند. ويواصل موازن الحمل بمرح إرسال المرفوعات إلى كل عامل، بغض النظر عن انشغاله. وكل مرفوع ملف بحجم 20 ميغابايت. فالعامل الذي يشغّل أصلًا أربعة تحويلات يقبل المرفوع الخامس، ويخزّنه في الذاكرة، ويصفّه، ثم السادس، ثم العاشر. وترتفع ذاكرته، وتطول توقفات جمع المهملات، وتتباطأ التحويلات، وفي النهاية تُقتل العملية لنفاد الذاكرة، آخذةً عملها قيد التنفيذ معها. ويعلّم موازن الحمل العامل غير سليم، وتقع حصته من الحركة على الخمسة الباقين، الذين صاروا أكثر انشغالًا.

لم يكن لدى الخادم طريقة ليقول «أنا ممتلئ» قبل تلقي الـ20 ميغابايت. ولم يكن لدى العميل طريقة ليسأل. والإشارات الوحيدة المتاحة كانت المهل والانهيارات، التي تصل متأخرة ومكلفة. ولأن معظم الخدمات تستخدم HTTP، لا توجد مصافحة مدمجة: لا يستطيع الخادم رفض طلب إلا بعد أن يبدأ تلقيه.

## السياق والقوى المؤثرة

- **السعة محدودة ومتغيرة.** تعتمد سعة الخادم الحقيقية على العمل الحالي، والذاكرة، والاعتماديات، لا على تهيئة ساكنة فقط.
- **الرفض المتأخر مكلف.** بحلول وقت رفض الخادم طلبًا، يكون قد قبل الاتصال، وقرأ الترويسات وربما الجسم، وأنفق عليه ذاكرة.
- **كثيرًا ما يكون للعملاء بدائل.** عامل آخر، أو منطقة أخرى، أو ببساطة الانتظار بضع ثوانٍ قد يكون مقبولًا، لو عرف العميل فقط.
- **الرحلات الإضافية تكلف تأخيرًا.** المصافحة قبل كل طلب صغير تضاعف ثرثرة البروتوكول.
- **قد تكون الإشارات بائتة.** بين قول الخادم «نعم» وإرسال العميل العمل، قد يمتلئ الخادم.
- **يجب أن يتعاون العملاء.** الإشارة لا تفيد إلا إن احترمها المستدعون؛ والعميل غير المتعاون يستطيع تجاهلها.

## الحل

أعطِ الخادم طريقة رخيصة للتعبير عن الجاهزية، وعلّم العملاء استشارتها واحترامها. وقد تأخذ المصافحة عدة أشكال، من الأقوى إلى الأضعف:

- **الحجز الصريح.** يطلب العميل خانة («هل لي أن أرسل مهمة تحويل بحجم 20 ميغابايت؟»). فيمنح الخادم رمز حجز قصير العمر أو يرفض مع تلميح لإعادة المحاولة. ثم يرسل العميل العمل مع الرمز.
- **التفاوض على مستوى البروتوكول.** تتيح ترويسة `Expect: 100-continue` في HTTP للعميل إرسال الترويسات فقط، وانتظار `100 Continue` المؤقتة من الخادم، وإرسال الجسم فقط إن وافق الخادم. وإلا يستطيع الخادم الرد بحالة خطأ، مثل `503`، قبل نقل أي جسم.
- **الإشارة إلى الجاهزية.** ينشر الخادم حالته عبر نقطة نهاية جاهزية تستطلعها موازنات الحمل والمنسّقات، مزيلةً إياه من الدوران وهو متشبع.
- **الرفض مع الإرشاد.** حين يجب أن يرفض، يستجيب الخادم سريعًا بـ`503 Service Unavailable` أو `429 Too Many Requests`، مع ترويسة `Retry-After` تخبر العميل متى يحاول مجددًا.

المشاركون:

- **الخادم (المزوّد)**: يعرف سعته ويقرر إن كان سيقبل العمل.
- **متحكم القبول**: داخل الخادم، يتتبع الحمل الحالي والحجوزات، ويجيب طلبات المصافحة.
- **العميل (المستدعي)**: يسأل قبل إرسال عمل مكلف، ويحترم الرفض وتلميحات إعادة المحاولة.
- **الوسطاء**: موازنات الحمل والمنسّقات التي تقرأ إشارات الجاهزية وتوجّه بحسبها.

المصافحة عقد تعاوني. ولا تستبدل الدفاعات على جانب الخادم مثل [التخلص من الحمل](../التخلص-من-الحمل/)، الذي يجب أن يظل موجودًا للعملاء الذين يتجاهلون الإشارة. وقيمتها أن العملاء حسني السلوك يكفون عن إرسال عمل كان سيُسقط، فيُسقط الخادم أقل.

## البنية

```mermaid
sequenceDiagram
    participant C as Import client
    participant W1 as Worker 1 (full)
    participant W2 as Worker 2
    C->>W1: POST /v1/slots {sizeBytes}
    W1-->>C: 503 Retry-After: 5
    C->>W2: POST /v1/slots {sizeBytes}
    W2-->>C: 201 {slotId, expiresInMs: 10000}
    C->>W2: PUT /v1/jobs/{slotId} (20 MB body)
    W2-->>C: 202 Accepted
    Note over W1: readiness probe returns 503 while full
```

يطلب العميل خانة من العامل 1، فيرفض العامل 1 فورًا مع تلميح بالعودة بعد خمس ثوانٍ. لم يُرفع أي ملف، فكلّف الرفض شبه لا شيء. ويجرّب العميل العامل 2، الذي يمنح خانة تنتهي بعد عشر ثوانٍ، فيرفع العميل المستند إلى ذلك العامل مع معرّف الخانة. وفي الأثناء، تبلّغ نقطة نهاية جاهزية العامل 1 أيضًا «غير جاهز»، فيكف موازن الحمل عن إرسال حركة جديدة إليه حتى يتصرّف.

## مثال

يحتفظ جانب الخادم بمتحكم قبول يعدّ المهام الجارية والحجوزات المعلقة. وتنتهي الحجوزات، فلا يستطيع عميل يسأل ولا يتابع احتجاز السعة رهينة.

```typescript
import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

class AdmissionController {
  private running = 0;
  private readonly reservations = new Map<string, number>(); // slotId -> expiresAt

  constructor(private readonly maxConcurrent: number, private readonly reservationTtlMs: number) {}

  private purgeExpired(now: number): void {
    for (const [id, expiresAt] of this.reservations) if (expiresAt <= now) this.reservations.delete(id);
  }

  get committed(): number {
    this.purgeExpired(Date.now());
    return this.running + this.reservations.size;
  }

  reserve(): string | undefined {
    if (this.committed >= this.maxConcurrent) return undefined;
    const id = randomUUID();
    this.reservations.set(id, Date.now() + this.reservationTtlMs);
    return id;
  }

  /** Converts a reservation into a running job; false if it expired or never existed. */
  claim(slotId: string): boolean {
    this.purgeExpired(Date.now());
    if (!this.reservations.delete(slotId)) return false;
    this.running++;
    return true;
  }

  release(): void {
    this.running = Math.max(0, this.running - 1);
  }

  /** Rough wait estimate for Retry-After, in seconds. */
  retryAfterSeconds(averageJobSeconds: number): number {
    return Math.max(1, Math.ceil(averageJobSeconds / this.maxConcurrent));
  }
}

const admission = new AdmissionController(4, 10_000);

function refuse(res: ServerResponse, retryAfter: number): void {
  res.writeHead(503, { "retry-after": String(retryAfter), "content-type": "application/json" });
  res.end(JSON.stringify({ error: "at_capacity" }));
}

createServer(async (req: IncomingMessage, res: ServerResponse) => {
  const url = new URL(req.url ?? "/", "http://localhost");

  if (req.method === "GET" && url.pathname === "/health/ready") {
    const ready = admission.committed < 4;
    res.writeHead(ready ? 200 : 503).end(ready ? "ready" : "busy");
    return;
  }

  if (req.method === "POST" && url.pathname === "/v1/slots") {
    const slotId = admission.reserve();
    if (!slotId) return refuse(res, admission.retryAfterSeconds(12));
    res.writeHead(201, { "content-type": "application/json" });
    res.end(JSON.stringify({ slotId, expiresInMs: 10_000 }));
    return;
  }

  const job = url.pathname.match(/^\/v1\/jobs\/([0-9a-f-]{36})$/);
  if (req.method === "PUT" && job) {
    if (!admission.claim(job[1])) return refuse(res, 1); // stale or missing slot: ask again
    try {
      const document = await readBody(req, 50 * 1024 * 1024);
      const jobId = await enqueueConversion(document); // conversion runs elsewhere and calls release()
      res.writeHead(202, { "content-type": "application/json" });
      res.end(JSON.stringify({ jobId }));
    } catch (error) {
      admission.release();
      res.writeHead(400).end(String(error));
    }
    return;
  }

  res.writeHead(404).end();
}).listen(8080);

async function readBody(req: IncomingMessage, limit: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > limit) throw new Error("document too large");
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}

declare function enqueueConversion(document: Buffer): Promise<string>;
```

يؤدي العميل المصافحة قبل كل رفع. ويجرب العمال بترتيب عشوائي، ويحترم `Retry-After` حين يكونون كلهم مشغولين، ويستسلم حين يكون موعده النهائي على وشك التجاوز.

```typescript
interface SlotGrant { slotId: string; expiresInMs: number }

export class ConversionClient {
  constructor(private readonly workers: readonly string[]) {}

  async submit(document: ArrayBuffer, deadlineMs = 60_000): Promise<string> {
    const giveUpAt = Date.now() + deadlineMs;

    while (Date.now() < giveUpAt) {
      let shortestWaitSeconds = Number.POSITIVE_INFINITY;

      for (const worker of shuffle(this.workers)) {
        const handshake = await fetch(`${worker}/v1/slots`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ sizeBytes: document.byteLength }),
          signal: AbortSignal.timeout(500),
        }).catch(() => undefined); // unreachable worker: try the next

        if (handshake?.status === 201) {
          const { slotId } = (await handshake.json()) as SlotGrant;
          const upload = await fetch(`${worker}/v1/jobs/${slotId}`, {
            method: "PUT",
            body: document,
            signal: AbortSignal.timeout(30_000),
          });
          if (upload.status === 202) return ((await upload.json()) as { jobId: string }).jobId;
          if (upload.status !== 503) throw new Error(`upload to ${worker} failed: ${upload.status}`);
        }

        const retryAfter = Number(handshake?.headers.get("retry-after") ?? "1");
        shortestWaitSeconds = Math.min(shortestWaitSeconds, Number.isFinite(retryAfter) ? retryAfter : 1);
      }

      const waitMs = Math.min(shortestWaitSeconds * 1_000, giveUpAt - Date.now());
      if (waitMs <= 0) break;
      await new Promise((resolve) => setTimeout(resolve, waitMs * (0.8 + Math.random() * 0.4)));
    }
    throw new Error("all conversion workers are at capacity; try again later");
  }
}

function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const client = new ConversionClient(["http://convert-1.internal:8080", "http://convert-2.internal:8080"]);
const report = await fetch("https://files.example.com/q3-report.docx");
const jobId = await client.submit(await report.arrayBuffer());
console.log(`queued conversion ${jobId}`);
```

يكلف الحجز طلبًا صغيرًا واحدًا. وفي المقابل، لا يتلقى عامل ممتلئ أبدًا جسمًا بحجم 20 ميغابايت لا يستطيع معالجته، وينشر العميل مرفوعاته عبر العمال ذوي المجال، ويمنع الانتظار المرتعش عملاء كثيرين من إعادة المحاولة في تزامن.

## متى تستخدمه

- الطلبات المكلفة، في حجم الحمولة أو كلفة المعالجة، حيث يهدر الرفض المتأخر عملًا كثيرًا على الجانبين.
- الخوادم ذات حدود التزامن الصلبة المعروفة: عمال التحويل، وخوادم استدلال GPU، ومعالجات الدفعات، والخدمات المقيدة باتصالات قواعد البيانات.
- مجمعات العمال المكافئين حيث يستطيع عميل اختيار آخر إن قال الأول لا.
- الأنظمة الداخلية حيث تتحكم في العميل والخادم، فيمكن ضمان التعاون.
- تكامل موازنات الحمل والمنسّقات، عبر نقاط نهاية جاهزية تعكس التشبع الحقيقي.

## متى لا تستخدمه

- الطلبات الرخيصة الصغيرة حيث تكلف المصافحة بقدر الطلب نفسه. اعتمد على استجابات `503` أو `429` السريعة بدلًا من ذلك.
- الواجهات البرمجية العامة بعملاء غير موثوقين قد يتجاهلون الإشارة. افرض الحدود على جانب الخادم بـ[تحديد المعدل](../تحديد-المعدل/) و[التخلص من الحمل](../التخلص-من-الحمل/)؛ وتكون المصافحة استشارية على الأكثر.
- أنظمة البث بتدفق مستمر، حيث يلائم [الضغط العكسي](../الضغط-العكسي/) عبر الأرصدة أو إشارات الطلب أفضل من التفاوض لكل عنصر.
- المسارات الحرجة للتأخير حيث تكسر رحلة إضافية واحدة الميزانية.
- حين يمكن ببساطة صفّ العمل بشكل دائم ومعالجته لاحقًا؛ فـ[موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/) يفصل المعدل بلا تفاوض.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| ترفض الخوادم العمل برخص، قبل أن يستهلك الموارد | رحلة إضافية لكل وحدة عمل |
| يتعلم العملاء سريعًا الانتظار أو الذهاب إلى مكان آخر | قد تكون الإشارات بائتة بحلول وصول العمل |
| تحمي الخوادم المشغولة فتستطيع التصريف والتعافي | تتطلب تعاون العملاء؛ والعملاء المارقون يتجاوزونها |
| تعطي موازنات الحمل إشارة جاهزية ذات معنى | تضيف الحجوزات حالة يجب أن تنتهي بشكل صحيح |
| تنشر تلميحات إعادة المحاولة الإعادات عبر الزمن | قد يسبب تأرجح الجاهزية تذبذب الحركة بين الخوادم |

التوتر المحوري بين التعاون والفرض. تنجح المصافحة لأن الجانبين يتفقان على بروتوكول، وتتيح للخادم أن يقول لا قبل أن يبدأ الجزء المكلف. لكن أي إشارة قد تكون بائتة، وأي عميل يستطيع تجاهلها. عامل المصافحة خط الدفاع الأول المهذب، وواصل فرض الحدود على الخادم لحين يخفق التهذيب.

## ملاحظات التنفيذ

- **أنهِ الحجوزات.** يجب أن تنتهي مهلة الخانة الممنوحة، وإلا يسرّب عميل ينهار بين المصافحة والرفع السعة. أبقِ مدة الصلاحية قصيرة، من بضع ثوانٍ إلى عشرات الثواني.
- **أعد الفحص عند الوصول.** حتى مع حجز، ينبغي أن يتحقق الخادم من السعة حين يصل العمل وأن يكون مستعدًا للرفض.
- **احذر مع الجاهزية.** ينبغي أن تبلّغ فحوص الجاهزية عن التشبع، لا عن إخفاقات الاعتماديات اللاحقة. وإلا تُخرج قاعدة بيانات بطيئة واحدة كل نسخة من الدوران دفعة واحدة.
- **أضف تخلفًا مغناطيسيًا.** بلّغ «غير جاهز» عند 100% من السعة مثلًا و«جاهز» مجددًا فقط تحت 75%، حتى لا تتأرجح النسخ داخل الدوران وخارجه.
- **احترم `Retry-After` مع ارتعاش.** العملاء الذين يعيدون المحاولة كلهم في الثانية الملمَّح إليها بالضبط يخلقون قفزة جديدة. انظر [إعادة المحاولة](../إعادة-المحاولة/) و[التراجع الأسي مع الارتعاش](../التراجع-الأسي-مع-الارتعاش/).
- **فكّر في `Expect: 100-continue`.** لرفع HTTP تعطي مصافحة أخف بلا نقطة نهاية منفصلة، وإن كان دعم الوكلاء والخوادم يتفاوت، فاختبر المسار كله.
- **ميّز الجيران.** يحد [الخنق](../الخنق/) كم يجوز لمستهلك أن يستخدم عبر الزمن؛ ويفرض [تحديد المعدل](../تحديد-المعدل/) معدل طلبات لكل عميل؛ وينشر [الضغط العكسي](../الضغط-العكسي/) إشارات السعة باستمرار عبر تدفق؛ ويُسقط [التخلص من الحمل](../التخلص-من-الحمل/) العمل بعد وصوله. والمصافحة هي «هل لي؟» الصريحة قبل إرسال العمل.
- **اقرنها بقاطع دائرة.** يتفاعل [قاطع الدائرة](../قاطع-الدائرة/) على العميل مع الإخفاقات؛ وتتفاعل المصافحة مع السعة. ومعًا يغطيان كون الخادم معطوبًا وكونه مشغولًا فحسب.

## استخدامات معروفة

- يصف *Release It!* من Michael Nygard المصافحة نمطَ استقرار ويقترح فحوص صحة تستشيرها موازنات الحمل شكلًا عمليًا لخدمات HTTP.
- تتيح آلية `Expect: 100-continue` في HTTP، المعرّفة في RFC 9110، للخادم رفض طلب قبل أن يرسل العميل جسمه.
- يبني TCP وHTTP/2 التحكم في التدفق المدفوع بالمستقبِل في البروتوكول، بنوافذ معلنة تحد كم يجوز للمرسل أن يرسل.
- تزيل مجسّات الجاهزية في Kubernetes حجيرة من نقاط نهاية الخدمة بينما تبلّغ أنها غير جاهزة.
- توقف المصافحة العتادية RTS/CTS في الاتصال التسلسلي مرسلًا حين يمتلئ مخزن المستقبِل.

## أنماط ذات صلة

- [الضغط العكسي](../الضغط-العكسي/): إشارة سعة مستمرة موجهة للتدفقات؛ والمصافحة لكل طلب وصريحة.
- [التخلص من الحمل](../التخلص-من-الحمل/): الفرض على جانب الخادم الذي يبقى ضروريًا حين يتجاهل العملاء المصافحة.
- [الخنق](../الخنق/): يحد استخدام الموارد عبر الزمن؛ وتسأل المصافحة عن السعة الآن.
- [تحديد المعدل](../تحديد-المعدل/): يفرض معدل طلبات ثابتًا لكل عميل، بغض النظر عن حمل الخادم الحالي.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): نقطة نهاية الجاهزية إحدى طرق نشر الخادم لإشارة مصافحته.
- [قاطع الدائرة](../قاطع-الدائرة/): رد فعل جانب العميل على الإخفاق، مكمّلًا إشارة سعة الخادم.
- [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/): بديل يمتص الدفقات في طابور دائم بدلًا من التفاوض.
- [إعادة المحاولة](../إعادة-المحاولة/): كيف ينبغي أن يتصرف العملاء بناءً على تلميحات `Retry-After`.

## المراجع وقراءات إضافية

- Michael T. Nygard، *Release It! Design and Deploy Production-Ready Software*، الطبعة الثانية، Pragmatic Bookshelf، 2018، فصل «Stability Patterns»، قسم «Handshaking». <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- R. Fielding وM. Nottingham وJ. Reschke (محررون)، «HTTP Semantics»، RFC 9110، 2022، الأقسام عن `Expect` و`503 Service Unavailable` و`Retry-After`. <https://www.rfc-editor.org/rfc/rfc9110>
- M. Nottingham وR. Fielding، «Additional HTTP Status Codes»، RFC 6585، 2012، الذي يعرّف `429 Too Many Requests`. <https://www.rfc-editor.org/rfc/rfc6585>
- M. Thomson وC. Benfield (محرران)، «HTTP/2»، RFC 9113، 2022، القسم عن التحكم في التدفق. <https://www.rfc-editor.org/rfc/rfc9113>
- توثيق Kubernetes، «Configure Liveness, Readiness and Startup Probes». <https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/>
- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 21، «Handling Overload». <https://sre.google/sre-book/handling-overload/>
- Microsoft، «Throttling pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/throttling>
- ويكيبيديا، «Flow control (data)». <https://en.wikipedia.org/wiki/Flow_control_(data)>
