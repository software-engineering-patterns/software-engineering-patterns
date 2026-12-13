---
title: التخلص من الحمل
slug: التخلص-من-الحمل
category: resilience
kind: pattern
summary: حين تتجاوز خدمة سعتها، ارفض بعض الطلبات مبكرًا وبرخص حتى تظل الطلبات التي تقبلها تنجح في وقتها.
aliases:
  - إسقاط الحمل
  - التحكم في القبول
  - Load Shedding
  - Shed Load
  - Admission Control
tags:
  - overload
  - fault-tolerance
  - distributed-systems
  - capacity
related:
  - الضغط-العكسي
  - تحديد-المعدل
  - الخنق
  - قاطع-الدائرة
  - التدهور-الرشيق
  - نشر-المواعيد-النهائية
  - موازنة-الحمل-عبر-الطوابير
  - عاصفة-إعادة-المحاولة
---
# التخلص من الحمل

## ملخص

إسقاط الحمل خادم يحمي نفسه من عمل أكثر مما يستطيع إنهاءه. فحين تكشف الخدمة أنها عند سعتها، ترفض الطلبات الزائدة فورًا، بإجابة «مشغول جدًا» رخيصة وصريحة، بدلًا من قبول كل شيء وعدم إنهاء شيء في وقته. والهدف إبقاء الإنتاجية المفيدة (goodput، الاستجابات النافعة في وقتها) عالية بينما يواصل الطلب الكلي التصاعد.

## أسماء أخرى

Shed Load (الاسم الذي يستخدمه Michael Nygard في *Release It!*)، والتحكم في القبول (admission control)، والحماية من الحمل الزائد (overload protection).

## الغرض

إبقاء خدمة منتجة تحت الحمل الزائد برفض العمل الذي لا تستطيع إكماله في وقته، مفضّلةً إسقاط الأقل أهمية أولًا، وإخبار المستدعين بوضوح حتى يستطيعوا التراجع أو الذهاب إلى مكان آخر.

## المشكلة

تخيّل خدمة طلبات تعالج براحة 800 طلب في الثانية لكل نسخة. يُرسل بريد تسويقي، فتقفز الحركة إلى 1,500 طلب في الثانية. لا ترفض الخدمة شيئًا، فيُقبل كل طلب، ويُحلَّل، ويوضع على حلقة الأحداث أو في طابور مجمع خيوط. يصل المعالج إلى 100 بالمئة. ويتصاعد التأخير من 40 ملّي ثانية إلى 8 ثوانٍ.

للعملاء مهلة ثانيتين، فيستسلمون في كل طلب تقريبًا. وتواصل الخدمة، غير مدركة، العمل على طلبات غادر مستدعوها أصلًا. فهي تنفق الآن كل سعتها تقريبًا في إنتاج إجابات لا يقرؤها أحد. تبدو الإنتاجية عالية على لوحة التحكم، لكن الإنتاجية المفيدة قريبة من الصفر. والأسوأ، يعيد العملاء محاولة استدعاءاتهم التي انتهت مهلتها، فيرتفع الطلب إلى 3,000 طلب في الثانية، ولا تتعافى الخدمة أبدًا من تلقاء نفسها. وهذا الشكل الكلاسيكي لـ[الإخفاق المتتالي](https://en.wikipedia.org/wiki/Cascading_failure) ولـ[عاصفة إعادة المحاولة](../عاصفة-إعادة-المحاولة/).

الدرس المؤلم أن خادمًا مثقلًا يقبل كل شيء لا يخدم أحدًا تقريبًا، بينما خادم يرد نصف الحركة سريعًا يستطيع خدمة النصف الآخر جيدًا.

## السياق والقوى المؤثرة

- **السعة محدودة وتتغير.** قد يقطع نشر، أو اعتمادية بطيئة، أو جار مزعج السعة بلا إنذار، فنادرًا ما يكون رقم ثابت هُيّئ في الربع الماضي صحيحًا.
- **يبيت العمل المصطف.** الطلبات التي تنتظر في طابور بعد مهلة المستدعي هدر خالص حين تعمل أخيرًا.
- **يجب أن يكون الرفض رخيصًا.** إن كلّف قول «لا» تقريبًا بقدر قول «نعم»، فالإسقاط لا يساعد.
- **ليس كل عمل متساويًا.** الدفع أهم من أداة توصيات؛ والطلب الموجه للمستخدم أهم من إعادة فهرسة دفعية.
- **يتفاعل المستدعون مع حالات الرفض.** الرفض الواضح يتيح للعملاء التراجع، أو التحويل الاحتياطي، أو التدهور. والمهلة الغامضة تدعو إعادات محاولة عمياء.
- **التوسع التلقائي أبطأ من القفزات.** السعة الجديدة تستغرق دقائق؛ والحمل الزائد يصل في ثوانٍ.

## الحل

ضع فحص قبول عند الباب الأمامي للخدمة، قبل أي عمل مكلف. ولكل طلب وارد، يستشير الفحص إشارة للحمل الحالي ويقرر القبول أو الرفض.

تتضمن إشارات الحمل المفيدة:

- **التزامن**: عدد الطلبات قيد التنفيذ. وبحسب [قانون Little](https://en.wikipedia.org/wiki/Little%27s_law)، التزامن يساوي الإنتاجية مضروبة في التأخير، فسقف التزامن يحد الاثنين.
- **زمن الانتظار في الطابور**: كم قبع الطلب قبل أن يلتقطه عامل. وهذا أكثر قياس مباشر لمواكبة الخدمة.
- **استغلال الموارد**: إشغال المعالج، أو الذاكرة، أو مجمع الاتصالات.
- **الموعد النهائي المتبقي**: إن كان موعد المستدعي قد مر أو على وشك المرور، فالعمل بلا قيمة.

المشاركون:

- **متحكم القبول**: يحمل الحدود والعدّادات الحالية، ويتخذ قرار القبول أو الرفض.
- **مصنّف الأولوية**: يعيّن لكل طلب حرجية، من المسار، أو هوية المستدعي، أو ترويسة.
- **الطابور المحدود**: منطقة انتظار قصيرة اختيارية للطلبات التي تصل في لحظة مشغولة، بطول أقصى وانتظار أقصى.
- **استجابة الرفض**: إجابة سريعة صريحة مثل HTTP `503 Service Unavailable` مع ترويسة `Retry-After`، أو gRPC `RESOURCE_EXHAUSTED`.

إسقاط الحمل قرار في جانب الخادم قائم على صحة الخادم نفسه. وهذا يفصله عن جيرانه. فـ[تحديد المعدل](../تحديد-المعدل/) يفرض حصة لكل عميل بغض النظر عن صحة الخادم. و[الخنق](../الخنق/) يحد استخدام الموارد أو يبطئه، كثيرًا لكل مستأجر، مقابل ميزانية متفق عليها. و[الضغط العكسي](../الضغط-العكسي/) يطلب من المنتج الإبطاء بدلًا من التخلص من العمل. و[قاطع الدائرة](../قاطع-الدائرة/) الصورة المعكوسة في جانب العميل: يكف المستدعي عن الإرسال إلى اعتمادية يعتقد أنها غير سليمة.

## البنية

```mermaid
flowchart LR
    C[Client] --> A{Admission controller}
    A -->|capacity free| W[Worker]
    A -->|busy, important| Q[Bounded queue]
    Q -->|slot frees in time| W
    Q -->|waited too long| R[503 + Retry-After]
    A -->|busy, sheddable or queue full| R
    W --> S[Response]
```

يصل الطلب إلى متحكم القبول أولًا. فإن كانت خانة حرة، يعمل. وإن كانت الخدمة مشغولة، قد تنتظر الطلبات المهمة قليلًا في طابور محدود، بينما تُرفض الطلبات منخفضة الأولوية فورًا. وأي شيء ينتظر أطول من حصته يُرفض بدلًا من تشغيله متأخرًا. وكل رفض رخيص: بلا تحليل جسم، وبلا استدعاء قاعدة بيانات، وبلا توزيع لاحق.

## مثال

يحد المُسقِط أدناه التزامن، ويحتفظ بطابور محدود صغير بانتظار أقصى، ويحجز جزءًا من السعة للحركة الحرجة، ويرفض الحركة القابلة للإسقاط لحظة انشغال الخدمة.

```typescript
export type Priority = "critical" | "default" | "sheddable";

export class OverloadedError extends Error {
  constructor(
    public readonly reason: "queue-full" | "queue-timeout" | "low-priority",
    public readonly retryAfterSeconds: number,
  ) {
    super(`Request shed: ${reason}`);
    this.name = "OverloadedError";
  }
}

export interface LoadShedderOptions {
  maxConcurrent: number;       // requests allowed to run at once
  reservedForCritical: number; // 0..1, share of slots only critical work may use
  maxQueueLength: number;
  maxQueueWaitMs: number;
  onShed?: (priority: Priority, reason: OverloadedError["reason"]) => void;
}

interface Waiter {
  priority: Priority;
  admit: () => void;
  timer: ReturnType<typeof setTimeout>;
}

export class LoadShedder {
  private inFlight = 0;
  private readonly queue: Waiter[] = [];

  constructor(private readonly options: LoadShedderOptions) {}

  get concurrency(): number {
    return this.inFlight;
  }

  async run<T>(priority: Priority, work: () => Promise<T>): Promise<T> {
    await this.admit(priority);
    try {
      return await work();
    } finally {
      this.release();
    }
  }

  private limitFor(priority: Priority): number {
    if (priority === "critical") return this.options.maxConcurrent;
    return Math.floor(this.options.maxConcurrent * (1 - this.options.reservedForCritical));
  }

  private admit(priority: Priority): Promise<void> {
    const queuedAhead =
      priority === "critical" ? this.queue.some((w) => w.priority === "critical") : this.queue.length > 0;

    if (!queuedAhead && this.inFlight < this.limitFor(priority)) {
      this.inFlight++;
      return Promise.resolve();
    }
    if (priority === "sheddable") return this.shed(priority, "low-priority");
    if (this.queue.length >= this.options.maxQueueLength) return this.shed(priority, "queue-full");

    return new Promise<void>((resolve, reject) => {
      const waiter: Waiter = {
        priority,
        admit: resolve,
        timer: setTimeout(() => {
          this.queue.splice(this.queue.indexOf(waiter), 1);
          this.options.onShed?.(priority, "queue-timeout");
          reject(new OverloadedError("queue-timeout", 1));
        }, this.options.maxQueueWaitMs),
      };
      // Critical work goes ahead of everything that is not critical.
      const firstNonCritical = this.queue.findIndex((w) => w.priority !== "critical");
      if (priority === "critical" && firstNonCritical !== -1) this.queue.splice(firstNonCritical, 0, waiter);
      else this.queue.push(waiter);
    });
  }

  private release(): void {
    this.inFlight--;
    const next = this.queue[0];
    if (next && this.inFlight < this.limitFor(next.priority)) {
      this.queue.shift();
      clearTimeout(next.timer);
      this.inFlight++;
      next.admit();
    }
  }

  private shed(priority: Priority, reason: OverloadedError["reason"]): Promise<never> {
    this.options.onShed?.(priority, reason);
    return Promise.reject(new OverloadedError(reason, 1));
  }
}
```

هنا يحرس خدمة طلبات مبنية على `node:http`. تأتي الأولوية من المسار، ويحدث الفحص قبل قراءة الجسم، والرفض `503` سريعة مع `Retry-After`.

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

const shedder = new LoadShedder({
  maxConcurrent: 200,
  reservedForCritical: 0.2,
  maxQueueLength: 100,
  maxQueueWaitMs: 250,
  onShed: (priority, reason) => metrics.increment("requests_shed_total", { priority, reason }),
});

function classify(req: IncomingMessage): Priority {
  const path = new URL(req.url ?? "/", "http://localhost").pathname;
  if (path.startsWith("/orders") && req.method === "POST") return "critical"; // checkout
  if (path.startsWith("/recommendations")) return "sheddable";
  return "default";
}

const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
  // Work whose caller has already given up is shed before it costs anything.
  const deadline = Number(req.headers["x-request-deadline"]);
  if (Number.isFinite(deadline) && deadline <= Date.now()) {
    res.writeHead(503, { "retry-after": "1" }).end();
    return;
  }

  try {
    await shedder.run(classify(req), () => handle(req, res));
  } catch (error) {
    if (error instanceof OverloadedError) {
      res.writeHead(503, { "retry-after": String(error.retryAfterSeconds), "content-type": "application/json" });
      res.end(JSON.stringify({ error: "overloaded", reason: error.reason }));
      return;
    }
    res.writeHead(500).end();
  }
});

server.listen(8080);

declare function handle(req: IncomingMessage, res: ServerResponse): Promise<void>;
declare const metrics: { increment(name: string, labels: Record<string, string>): void };
```

ثلاث تفاصيل مهمة. انتظار الطابور قصير (250 ملّي ثانية)، أقل بكثير من مهلة المستدعي، فلا شيء ينتظر يكون بائتًا أصلًا حين يعمل. والحركة القابلة للإسقاط لا تصطف أبدًا. وعدّاد الإسقاط موسوم بالأولوية والسبب، فتستطيع لوحة تحكم إظهار اللحظة التي تبدأ فيها الخدمة حماية نفسها.

## متى تستخدمه

- حين تتلقى الخدمة حركة لا تتحكم فيها: واجهات برمجية عامة، ونقاط نهاية موجهة للمستخدم، ومنصات داخلية مشتركة.
- حين يستطيع الحمل القفز أسرع مما يستطيع التوسع التلقائي إضافة السعة.
- حين يكون للمستدعين مهل، فيُهدر العمل الذي يعمل متأخرًا.
- حين تختلف الطلبات في الأهمية وتستطيع تمييزها برخص عند الباب.
- حين رأيت التأخير يتصاعد بلا حد تحت الحمل، أو خدمة لم تتعافَ قط من قفزة حتى أُعيد تشغيلها.

## متى لا تستخدمه

- للمستهلكين غير المتصلين أو الدفعيين الذين يسحبون العمل بإيقاعهم من طابور دائم. فهناك يمتص الطابور الحمل الزائد أصلًا؛ استخدم [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/) و[الضغط العكسي](../الضغط-العكسي/) بدلًا من ذلك.
- حين لا يمكن إسقاط العمل بأمان ولا يستطيع المستدعي إعادة المحاولة، مثل رسالة غير مُقرّ بها من جهاز لن يعيد الإرسال. أبطئ المنتج بدلًا من ذلك.
- بديلًا عن تخطيط السعة. فالإسقاط أثناء قفزة خمس دقائق صحي؛ وإسقاط 30 بالمئة من الحركة كل ظهيرة يعني أن تجهيزك ناقص.
- حين تحتاج فرض العدالة بين العملاء. فالمُسقِط العام يرفض من يصل في لحظة سيئة؛ و[تحديد المعدل](../تحديد-المعدل/) أو [الخنق](../الخنق/) لكل مستأجر يعالج العدالة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يُبقي الإنتاجية المفيدة والتأخير مستقرين مع تجاوز الطلب للسعة | تخفق بعض الطلبات التي كان أسطول أكبر سيخدمها |
| يمنع الانهيار البطيء ويساعد الخدمة على التعافي من تلقاء نفسها | الحدود صعبة الضبط وتنجرف مع تغير الشيفرة والعتاد |
| يعطي المستدعين إشارة واضحة سريعة للتراجع أو التحويل الاحتياطي | قد يُبطل العملاء الذين يعيدون المحاولة فورًا عند `503` الفائدة |
| يتيح لك حماية العمل الحرج بإسقاط العمل منخفض القيمة أولًا | تحتاج مخططات الأولوية انضباطًا، وإلا يُوسم كل شيء حرجًا |
| رخيص التنفيذ داخل العملية؛ بلا بنية تحتية إضافية | قد تختلف القرارات لكل نسخة حين يكون الحمل غير متساوٍ عبر النسخ |

التوتر المحوري بين خدمة أكبر عدد ممكن من الطلبات وخدمة المقبولة جيدًا. الحد السخي يقبل عملًا أكثر لكنه يدع التأخير ومعدلات الإخفاق ترتفع حتى حافة الهاوية؛ والصارم يُبقي التأخير مسطحًا لكنه يرد طلبات كانت الخدمة ستعالجها. فضّل الإشارات التي تقيس ما يهمك، مثل زمن الانتظار في الطابور أو التزامن نسبة إلى التأخير المرصود، على المعالج الخام، واختبر الحد باختبارات حمل تدفع إلى ما بعده بكثير.

## ملاحظات التنفيذ

- **أسقط مبكرًا وبأرخص ما يمكن.** ارفض قبل المصادقة إن استطعت، وبالتأكيد قبل قراءة الأجسام الكبيرة أو استدعاء الاعتماديات. ويستطيع موازن حمل أو وكيل أمام الخدمة الإسقاط أبكر.
- **فضّل الحدود التكيفية.** تبيت حدود التزامن الثابتة. وترفع الخوارزميات التكيفية المستعارة من [التحكم في ازدحام TCP](https://en.wikipedia.org/wiki/TCP_congestion_control)، مثل محددات التدرج وAIMD (زيادة جمعية، ونقصان ضربي) في مكتبة concurrency-limits من Netflix، الحد وتخفضه بناءً على التأخير المرصود.
- **فكّر في LIFO أو CoDel تحت الحمل الزائد.** حين يكون الطابور طويلًا، فأقدم طلب هو الأرجح أن يكون بائتًا. وإدارة الطوابير بأسلوب [CoDel](https://en.wikipedia.org/wiki/CoDel) (التأخير المضبوط) تُسقط الطلبات التي انتظرت أطول من اللازم، ما يُبقي الطابور الدائم قصيرًا.
- **اجعل إعادات المحاولة متعاونة.** أرسل `Retry-After`، وتأكد من أن العملاء يستخدمون [التراجع الأسي مع الارتعاش](../التراجع-الأسي-مع-الارتعاش/) وميزانيات إعادة المحاولة. ويوصي كتاب SRE من Google بأن يخنق العملاء أنفسهم أيضًا حين يرون معدل رفض عاليًا.
- **مرّر المواعيد النهائية.** مع [نشر المواعيد النهائية](../نشر-المواعيد-النهائية/)، تستطيع كل قفزة معرفة إن كان الطلب لا يزال يستحق الأداء.
- **لا تُسقط فحوص الصحة عشوائيًا.** إن رُفض مجس الحياة تحت الحمل، قد يعيد منسّق تشغيل نسخ كانت مشغولة فحسب، ما يزيد الحمل الزائد سوءًا. عامل المجسات حرجة، وأبقِها رخيصة.
- **اختبره.** شغّل اختبارات حمل عند ضعفي السعة أو ثلاثة أضعافها وتأكد من أن الإنتاجية المفيدة تبقى مسطحة وأن تأخير الطلبات المقبولة يبقى ضمن [هدف مستوى الخدمة](../هدف-مستوى-الخدمة/) لديك.

## استخدامات معروفة

- تستخدم خدمات الإنتاج في Google وسوم حرجية على الطلبات وإسقاط حمل لكل مهمة، موصوفة في فصل «Handling Overload» من كتاب SRE.
- تُسقط خدمات Amazon الحمل بناءً على التزامن قيد التنفيذ وزمن الطابور، كما يصف David Yanacek في Amazon Builders' Library.
- تنفذ بوابة Zuul من Netflix إسقاط حمل بالأولويات، وتوفر مكتبتها concurrency-limits محددات تكيفية لخدمات Java.
- يوفر وكيل Envoy مرشح تحكم في القبول يرفض الطلبات احتماليًا بناءً على معدلات النجاح الحديثة.
- تستخدم نواة Linux وموجّهات كثيرة إدارة طوابير نشطة مثل CoDel لإسقاط الحزم قبل امتلاء المخازن.

## أنماط ذات صلة

- [الضغط العكسي](../الضغط-العكسي/): يبطئ المنتجين بدلًا من إسقاط عملهم؛ الخيار الأفضل حين يستطيع المنتج الانتظار.
- [تحديد المعدل](../تحديد-المعدل/): حصص لكل عميل تُفرض بغض النظر عن صحة الخادم.
- [الخنق](../الخنق/): يحد استخدام الموارد مقابل ميزانية، كثيرًا لكل مستأجر.
- [قاطع الدائرة](../قاطع-الدائرة/): النظير في جانب العميل الذي يكف عن استدعاء اعتمادية مثقلة.
- [التدهور الرشيق](../التدهور-الرشيق/): يقلل كلفة كل طلب فيقل ما يجب إسقاطه.
- [نشر المواعيد النهائية](../نشر-المواعيد-النهائية/): يخبر كل قفزة متى صار الطلب بلا قيمة.
- [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/): يمتص الدفقات في طابور دائم حين يمكن تأجيل العمل.
- [عاصفة إعادة المحاولة](../عاصفة-إعادة-المحاولة/): النمط المضاد الذي يحوّل الحمل الزائد إلى انقطاع.

## المراجع وقراءات إضافية

- David Yanacek، «Using load shedding to avoid overload»، Amazon Builders' Library. <https://aws.amazon.com/builders-library/using-load-shedding-to-avoid-overload/>
- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 21، «Handling Overload». <https://sre.google/sre-book/handling-overload/>
- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 22، «Addressing Cascading Failures». <https://sre.google/sre-book/addressing-cascading-failures/>
- Betsy Beyer وNiall Richard Murphy وDavid K. Rensin وKent Kawahara وStephen Thorne (محررون)، *The Site Reliability Workbook*، O'Reilly، 2018، الفصل 11، «Managing Load». <https://sre.google/workbook/managing-load/>
- Michael T. Nygard، *Release It! Design and Deploy Production-Ready Software*، الطبعة الثانية، Pragmatic Bookshelf، 2018. يغطي Shed Load وCreate Back Pressure أنماطَ استقرار. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Ben Maurer، «Fail at Scale»، *ACM Queue*، المجلد 13، العدد 8، 2015. يصف LIFO التكيفي والاصطفاف بالتأخير المضبوط في Facebook.
- Netflix، مكتبة concurrency-limits. <https://github.com/Netflix/concurrency-limits>
- توثيق Envoy، «Admission Control». <https://www.envoyproxy.io/docs/envoy/latest/configuration/http/http_filters/admission_control_filter>
- R. Fielding وM. Nottingham وJ. Reschke (محررون)، RFC 9110، «HTTP Semantics»، 2022، القسم 15.6.4، «503 Service Unavailable». <https://www.rfc-editor.org/rfc/rfc9110.html#name-503-service-unavailable>
