---
title: نصف متزامن/نصف غير متزامن
slug: نصف-متزامن-نصف-غير-متزامن
category: concurrency
kind: pattern
summary: قسّم نظامًا متزامنًا إلى طبقة لاتزامنية تعالج أحداث الإدخال والإخراج بكفاءة وطبقة تزامنية تؤدي فيها شيفرة حاجبة بسيطة العمل الحقيقي، يصل بينهما طابور.
aliases:
  - نصف تزامني ونصف لاتزامني
  - Half-Sync/Half-Async
tags:
  - concurrency
  - architecture
  - posa2
  - queues
  - worker-threads
related:
  - المفاعل
  - المبادر
  - الكائن-النشط
  - المنتج-والمستهلك
  - مجمّع-الخيوط
  - القائد-الأتباع
  - حلقة-الأحداث
  - موازنة-الحمل-عبر-الطوابير
---
# نصف متزامن/نصف غير متزامن

## ملخص

نمط نصف تزامني ونصف لاتزامني نمط معماري يقسّم نظامًا متزامنًا إلى طبقتين تستخدم كلٌّ منهما نموذج البرمجة الذي تجيده. تتفاعل طبقة لاتزامنية مع أحداث الإدخال والإخراج دون حجب، وتشغّل طبقة تزامنية شيفرة مباشرة بأسلوب حاجب على خيوطها، وتسلّم طبقة طابور بينهما الطلبات من إحداهما إلى الأخرى. فتحصل على كفاءة الإدخال والإخراج الموجه بالأحداث وبساطة الشيفرة التسلسلية، بثمن طابور وقفزة خيط.

## الغرض

فصل المعالجة اللاتزامنية والتزامنية للخدمات في نظام متزامن، حتى يمكن برمجة كلٍّ منهما بأسلوبه الطبيعي دون أن يُضعف أحدهما الآخر، وتركهما يتواصلان عبر طبقة طابور محددة جيدًا.

## المشكلة

تتلقى منصة مدفوعات ملفات التسوية من شبكات البطاقات عبر خطافات ويب. يسلّم كل خطاف دفعة من بضعة آلاف من المعاملات. ويجب أن تقر الخدمة بالخطاف سريعًا (تعيد الشبكة المحاولة بعد بضع ثوانٍ)، ثم تحلل الدفعة، وتطابق كل معاملة مع طلب، وتحسب الرسوم وتحويلات العملات، وتنتج تقرير تسوية.

بنى الفريق الخدمة على Node.js لأن جانب HTTP يحتاج التعامل مع مئات الاتصالات البطيئة برخص، وهو ما تجيده [حلقة الأحداث](https://en.wikipedia.org/wiki/Event_loop). ثم هبطت شيفرة التسوية على الخيط نفسه. تستغرق المطابقة وحساب الرسوم لدفعة كبيرة بضع مئات من الملي ثانية من المعالج الخالص. وأثناء عمل دفعة، لا تستطيع حلقة الأحداث قبول الاتصالات، أو الإجابة عن فحوص الصحة، أو الإقرار بخطافات أخرى، فتتجاوز الشبكات مهلها وتعيد الإرسال، ما يزيد التراكم سوءًا.

إعادة كتابة التسوية سلسلةً من خطوات لاتزامنية صغيرة تتخلى لحلقة الأحداث ستصلح التأخير لكنها ستحوّل منطق عمل مقروءًا إلى متاهة من الاستدعاءات الراجعة والتقطيع. ونقل كل شيء إلى خيوط حاجبة سيجعل التسوية سهلة لكنه سيهدر خيطًا لكل اتصال خامل. ولا يلائم أي أسلوب النظام كله. تريد كل نصف من المشكلة بالأسلوب الذي يلائمه.

## السياق والقوى المؤثرة

- **الإدخال والإخراج لاتزامنيان بطبيعتهما.** تسلّم بطاقات الشبكة، والأقراص، وأنظمة التشغيل الأحداث حين تحدث، وتعالج الشيفرة الموجهة بالأحداث اتصالات كثيرة بخيوط قليلة.
- **منطق العمل أسهل كتابةً تزامنيًا.** الشيفرة التسلسلية بالمتغيرات المحلية، والحلقات، والاستثناءات أسهل كتابةً، ومراجعةً، وتصحيحًا من آلات الحالة أو سلاسل الاستدعاءات الراجعة.
- **الحسابات الطويلة تحجب حلقات الأحداث.** أي خطوة ثقيلة على المعالج أو حاجبة على الجانب اللاتزامني تعطّل كل حدث آخر.
- **الخيوط ليست مجانية.** خيط لكل اتصال يكلف ذاكرة و[تبديلات سياق](https://en.wikipedia.org/wiki/Context_switch) حين تكون الاتصالات كثيرة وخاملة في الغالب.
- **يعمل الجانبان بسرعات مختلفة،** فيجب أن يمتص شيء ما الدفقات بينهما ويدفع للخلف حين يتخلف الجانب البطيء.

## الحل

قسّم النظام إلى ثلاث طبقات.

- **طبقة الخدمة اللاتزامنية**: تعالج أحداث الإدخال والإخراج منخفضة المستوى دون حجب. في نظام تشغيل هذه معالجات المقاطعات؛ وفي تطبيق هي حلقة أحداث [المفاعل](../المفاعل/) أو [المبادر](../المبادر/). وتفعل الحد الأدنى: تقرأ البايتات، وتتحقق من الغلاف، وتضع رسالة في الطابور، وتُقر.
- **طبقة الطابور**: مخزن مؤقت بين النصفين. تحوّل الأحداث اللاتزامنية إلى رسائل تستطيع الخدمات التزامنية استهلاكها، وتوفر التحكم في التدفق حين يتخلف الجانب التزامني، وهي المكان الوحيد الذي تتلامس فيه الطبقتان.
- **طبقة الخدمة التزامنية**: خيط أو أكثر (أو عمليات) تشغّل خدمات أعلى مستوى بأسلوب حاجب تسلسلي. يأخذ كلٌّ منها رسالة من الطابور، ويعالجها من البداية إلى النهاية، وقد يُحجب على قاعدة بيانات أو ملف دون الإضرار بأحد آخر.
- **مصادر الأحداث الخارجية**: الشبكة، أو الأجهزة، أو المؤقتات التي تنتج الأحداث التي تعالجها الطبقة اللاتزامنية.

يمكن أن يتدفق التواصل في الاتجاهين. تعود النتائج من الجانب التزامني عبر طابور ثانٍ (أو رسالة إتمام) ليكتبها الجانب اللاتزامني.

## البنية

```mermaid
flowchart TB
    subgraph Sync["Synchronous service layer"]
        W1["Worker thread 1"]
        W2["Worker thread 2"]
        W3["Worker thread 3"]
    end
    subgraph Queue["Queueing layer"]
        Q[("Bounded job queue")]
    end
    subgraph Async["Asynchronous service layer"]
        L["Event loop: HTTP server"]
    end
    N["Card network webhooks"] --> L
    L -- "enqueue batch" --> Q
    Q -- "dequeue" --> W1
    Q -- "dequeue" --> W2
    Q -- "dequeue" --> W3
    W1 -. "result message" .-> L
```

تصل خطافات الويب إلى حلقة الأحداث، التي تحلل الطلب، وتضع الدفعة في الطابور، وتُقر خلال ملي ثوانٍ. وتسحب خيوط العمال في الطبقة التزامنية الدفعات من الطابور وتشغّل التسوية شيفرةً تسلسلية عادية. وحين ينتهي عامل، ينشر رسالة نتيجة، تلتقطها حلقة الأحداث حدثًا كأي حدث آخر.

## مثال

في Node.js الطبقة اللاتزامنية هي حلقة أحداث الخيط الرئيسي، والطبقة التزامنية مجمّع `worker_threads`، وطبقة الطابور طابور محدود في الخيط الرئيسي يغذي العمال الخاملين عبر `postMessage`. أولًا، النصف التزامني. إنه شيفرة حاجبة عادية، ويستطيع أن يستغرق ما يحتاجه.

```typescript
// reconcile-worker.ts: the synchronous service layer
import { parentPort } from "node:worker_threads";

export interface SettlementLine { txId: string; orderId: string; amountMinor: number; currency: string }
export interface SettlementBatch { batchId: string; network: string; lines: SettlementLine[] }
export interface ReconciliationReport { batchId: string; matched: number; unmatched: string[]; feesMinor: number }

const FEE_BASIS_POINTS: Record<string, number> = { visa: 14, mastercard: 15, amex: 25 };

function reconcile(batch: SettlementBatch): ReconciliationReport {
  const unmatched: string[] = [];
  let matched = 0;
  let feesMinor = 0;
  const rate = FEE_BASIS_POINTS[batch.network] ?? 20;
  for (const line of batch.lines) {
    if (!/^ORD-\d+$/.test(line.orderId)) {
      unmatched.push(line.txId);
      continue;
    }
    matched++;
    feesMinor += Math.round((line.amountMinor * rate) / 10_000);
  }
  return { batchId: batch.batchId, matched, unmatched, feesMinor };
}

parentPort!.on("message", (batch: SettlementBatch) => {
  parentPort!.postMessage({ ok: true, report: reconcile(batch) });
});
```

بعد ذلك، طبقة الطابور. وهي محدودة حتى يتحول فيض خطافات الويب إلى رفض سريع، لا نمو ذاكرة بلا حد.

```typescript
// reconcile-pool.ts: the queueing layer
import { Worker } from "node:worker_threads";
import type { SettlementBatch, ReconciliationReport } from "./reconcile-worker.js";

interface Job {
  batch: SettlementBatch;
  resolve: (report: ReconciliationReport) => void;
  reject: (error: unknown) => void;
}

export class QueueFullError extends Error {}

export class ReconcilePool {
  private readonly idle: Worker[] = [];
  private readonly queue: Job[] = [];
  private readonly busy = new Map<Worker, Job>();

  constructor(size: number, private readonly maxQueued: number) {
    for (let i = 0; i < size; i++) this.idle.push(this.spawn());
  }

  // Throws synchronously when full, so the caller can push back before acknowledging.
  submit(batch: SettlementBatch): Promise<ReconciliationReport> {
    if (this.queue.length >= this.maxQueued) {
      throw new QueueFullError(`queue full (${this.maxQueued})`);
    }
    return new Promise((resolve, reject) => {
      this.queue.push({ batch, resolve, reject });
      this.dispatch();
    });
  }

  get depth(): number {
    return this.queue.length;
  }

  private dispatch(): void {
    while (this.idle.length > 0 && this.queue.length > 0) {
      const worker = this.idle.pop()!;
      const job = this.queue.shift()!;
      this.busy.set(worker, job);
      worker.postMessage(job.batch);
    }
  }

  private spawn(): Worker {
    const worker = new Worker(new URL("./reconcile-worker.js", import.meta.url));
    worker.on("message", (msg: { ok: true; report: ReconciliationReport }) => {
      const job = this.busy.get(worker);
      this.busy.delete(worker);
      this.idle.push(worker);
      job?.resolve(msg.report);
      this.dispatch();
    });
    worker.on("error", (error) => {
      this.busy.get(worker)?.reject(error);
      this.busy.delete(worker);
      this.idle.push(this.spawn()); // replace the crashed worker
      this.dispatch();
    });
    return worker;
  }
}
```

أخيرًا، الطبقة اللاتزامنية: خادم HTTP لا يؤدي عملًا ثقيلًا بنفسه أبدًا.

```typescript
// server.ts: the asynchronous service layer
import { createServer } from "node:http";
import { availableParallelism } from "node:os";
import { ReconcilePool, QueueFullError } from "./reconcile-pool.js";
import type { SettlementBatch } from "./reconcile-worker.js";

const pool = new ReconcilePool(Math.max(1, availableParallelism() - 1), 200);

declare function saveReport(report: unknown): Promise<void>;

createServer(async (req, res) => {
  if (req.method !== "POST" || req.url !== "/webhooks/settlements") {
    res.writeHead(404).end();
    return;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const batch = JSON.parse(Buffer.concat(chunks).toString("utf8")) as SettlementBatch;

  let work: Promise<unknown>;
  try {
    work = pool.submit(batch);
  } catch (error) {
    if (!(error instanceof QueueFullError)) throw error;
    res.writeHead(503, { "retry-after": "30" }).end(); // tell the network to retry later
    return;
  }

  work
    .then(saveReport)
    .catch((error) => console.error(`batch ${batch.batchId} failed`, error));

  res.writeHead(202, { "content-type": "application/json" });
  res.end(JSON.stringify({ accepted: batch.batchId, queued: pool.depth }));
}).listen(8080);
```

يُقر المعالج بـ`202 Accepted` فور وضع الدفعة في الطابور. وإن كان الطابور ممتلئًا، يرمي `submit` خطأً فورًا ويجيب المعالج بـ`503` مع ترويسة `Retry-After`، وهذا تحكم في التدفق معبّر عنه بـHTTP. ولا ترى شيفرة التسوية في العامل مقبسًا أبدًا، ولا ترى شيفرة الخادم جدول رسوم أبدًا.

## متى تستخدمه

- حين يجب أن يعالج نظامك مصادر إدخال وإخراج متزامنة كثيرة بكفاءة ويشغّل أيضًا معالجة كبيرة لكل طلب.
- حين تكون المعالجة ثقيلة على المعالج أو تستدعي مكتبات حاجبة (معالجة الصور، وتصيير PDF، ومشغّلات قواعد بيانات قديمة، والضغط) ستعطّل حلقة أحداث.
- حين تريد أن يكتب مطورو التطبيقات شيفرة تسلسلية دون تعلم الإطار الموجه بالأحداث تحتها.
- حين تصل المدخلات دفقات لا يستطيع جانب المعالجة امتصاصها بالسرعة الكاملة، فتحتاج مخزنًا مؤقتًا ونقطة ضغط عكسي.

## متى لا تستخدمه

- حين لا يحتاج كل طلب إلا قليلًا من المعالج ومكتبات الإدخال والإخراج غير حاجبة أصلًا. فـ[حلقة الأحداث](../حلقة-الأحداث/) عادية أبسط وأسرع.
- حين يكون العمل لكل رسالة ضئيلًا مقارنة بكلفة قفزة الطابور ونسخ البيانات بين الخيوط. فيضيف النمط حينها تأخيرًا بلا مقابل.
- حين يكون التأخير حرجًا ويهم التسليم الإضافي، وإخفاقات الذاكرة المؤقتة، وتبديل السياق. فـ[القائد/الأتباع](../القائد-الأتباع/) يتجنب الطابور بترك الخيط الذي يكتشف حدثًا يعالجه أيضًا.
- حين يجب أن ينجو العمل من إعادة تشغيل العملية. فالطابور في الذاكرة يفقد كل شيء عند الانهيار؛ استخدم وسيطًا متينًا مع [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/) بدلًا من ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تستخدم كل طبقة نموذج البرمجة الذي يلائمها | تضيف قفزة الطابور مع كل طلب تأخيرًا ونسخًا |
| لم يعد العمل الطويل أو الحاجب يعطّل الإدخال والإخراج | يجب تسلسل البيانات العابرة للحد أو مشاركتها بعناية |
| منطق العمل التسلسلي سهل الكتابة والاختبار | أجزاء متحركة أكثر: تحجيم المجمّع، وحدود الطابور، ومعالجة انهيار العمال |
| يعطي الطابور نقطة طبيعية للضغط العكسي وقابلية الرصد | تبديلات سياق وفقد محلية الذاكرة المؤقتة للمعالج بين الطبقات |
| يمكن توسيع الطبقات وضبطها باستقلال | يمتد التصحيح عبر الخيوط؛ وتتوقف تتبعات المكدس عند الطابور |

التوتر المحوري بين الكفاءة والبساطة. النظام اللاتزامني الخالص رشيق لكنه صعب البرمجة؛ والتزامني الخالص سهل البرمجة لكنه يتوسع بشكل رديء مع الاتصالات الخاملة. ويدفع نمط نصف تزامني ونصف لاتزامني كلفة ثابتة لكل طلب (التسليم) ليشتري الاثنين. وتلك الكلفة تستحق حين يفوقها العمل لكل طلب بكثير، وتبذير حين لا يفعل.

## ملاحظات التنفيذ

- **قيّد الطابور واكشف عمقه.** عمق الطابور أفضل مؤشر منفرد على أن الطبقة التزامنية صغيرة الحجم. نبّه عليه.
- **حجّم مجمّع العمال بحسب العمل.** للعمل المقيد بالمعالج، نحو عامل واحد لكل نواة، تاركًا واحدة لحلقة الأحداث. وللإدخال والإخراج الحاجب، عمال أكثر، محدودين بما يتحمله النظام اللاحق.
- **أبقِ الطبقة اللاتزامنية رقيقة.** إن ثقلت خطوة تحليل (`JSON.parse` لجسم كبير جدًا، مثلًا)، انقلها عبر الحد أيضًا.
- **النسخ مقابل المشاركة.** يستخدم `postMessage` الاستنساخ المهيكل؛ وللحمولات الثنائية الكبيرة، انقل `ArrayBuffer` بدلًا من نسخه.
- **عالج انهيارات العمال.** ارفض العمل الجاري، واستبدل العامل، وواصل التوزيع، كما يفعل `spawn` عند `error`.
- **التنويعات.** يمكن أن تكون طبقة الطابور [الكائن النشط](../الكائن-النشط/) حين يكون الجانب التزامني خدمة واحدة مسلسلة، أو [مجمّع الخيوط](../مجمّع-الخيوط/) حين تكون الأعمال مستقلة. ويمكن أن يكون الجانب اللاتزامني Reactor (أحداث الجاهزية) أو Proactor (العمليات المكتملة).

## استخدامات معروفة

- أنوية أنظمة التشغيل، المثال الأصلي في POSA2: تكوّن معالجات المقاطعات الطبقة اللاتزامنية، وتكوّن عمليات المستخدم التي تجري استدعاءات نظام حاجبة الطبقة التزامنية، وتقع مخازن النواة المؤقتة مثل طوابير المقابس بينهما.
- يشغّل Node.js JavaScript على حلقة أحداث بينما ينفذ libuv عمليات نظام الملفات، وDNS، والتشفير الحاجبة على مجمّع خيوط منفصل.
- تقبل حاويات servlet في Java مثل Tomcat الاتصالات بمحددات NIO، ثم توزع كل طلب على خيط عامل يشغّل servlet حاجبًا.
- عمم بحث SEDA (المعمارية المرحلية الموجهة بالأحداث) لـMatt Welsh وزملائه الفكرة إلى سلاسل من المراحل الموجهة بالأحداث متصلة بطوابير.

## أنماط ذات صلة

- [المفاعل](../المفاعل/): تنفيذ شائع للطبقة اللاتزامنية، تقوده أحداث الجاهزية.
- [المبادر](../المبادر/): طبقة لاتزامنية بديلة تقودها أحداث الإتمام.
- [الكائن النشط](../الكائن-النشط/): يمكن أن يعمل طبقةَ طابور بمستهلك تزامني واحد.
- [مجمّع الخيوط](../مجمّع-الخيوط/): الشكل المعتاد للطبقة التزامنية.
- [المنتج والمستهلك](../المنتج-والمستهلك/): طبقة الطابور مخزن مؤقت منتج ومستهلك.
- [القائد/الأتباع](../القائد-الأتباع/): بديل أقل تأخيرًا يزيل الطابور بين اكتشاف الأحداث ومعالجتها.
- [حلقة الأحداث](../حلقة-الأحداث/): آلية بيئة التشغيل تحت الطبقة اللاتزامنية.
- [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/): الفكرة نفسها على مستوى الخدمات الموزعة، بوسيط متين طابورًا.

## المراجع وقراءات إضافية

- Douglas C. Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> يغطي الفصل 5 نمط نصف تزامني ونصف لاتزامني.
- Douglas C. Schmidt وCharles D. Cranor، «Half-Sync/Half-Async: An Architectural Pattern for Efficient and Well-structured Concurrent I/O»، في *Pattern Languages of Program Design 2*، تحرير John Vlissides وJames Coplien وNorman Kerth، Addison-Wesley، 1996.
- Douglas C. Schmidt، «Half Sync/Half Async»، مسودة فصل POSA2. <https://www.dre.vanderbilt.edu/~schmidt/PDF/HS-HA.pdf>
- Matt Welsh وDavid Culler وEric Brewer، «SEDA: An Architecture for Well-Conditioned, Scalable Internet Services»، *Proceedings of the 18th ACM Symposium on Operating Systems Principles* (SOSP)، 2001.
- توثيق libuv، «Design overview». <https://docs.libuv.org/en/v1.x/design.html>
- توثيق Node.js، «Worker threads». <https://nodejs.org/api/worker_threads.html>
- Node.js، «The Node.js Event Loop». <https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick>
- ويكيبيديا، «Staged event-driven architecture». <https://en.wikipedia.org/wiki/Staged_event-driven_architecture>
