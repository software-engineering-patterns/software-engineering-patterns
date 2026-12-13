---
title: دعه ينهار
slug: دعه-ينهار
category: resilience
kind: pattern
summary: اكتب العمال للمسار السعيد، ودعهم يخفقون بصخب عند أي شيء غير متوقع، واعتمد على مشرف معزول يعيد تشغيلهم في حالة جيدة معروفة.
aliases:
  - دعه ينهار
  - أخفق وأعد التشغيل
  - انهر وأعد التشغيل
  - Let It Crash
  - Fail and Restart
  - Crash and Restart
tags:
  - fault-tolerance
  - erlang
  - supervision
  - process-isolation
related:
  - شجرة-المشرفين
  - الفشل-السريع
  - نموذج-الممثلين
  - مؤقت-المراقبة
  - الحاجز-المانع
  - قاطع-الدائرة
  - قناة-الرسائل-الميتة
  - مراقبة-نقطة-نهاية-الصحة
---
# دعه ينهار

## ملخص

«دعه ينهار» طريقة لمعالجة الأخطاء غير المتوقعة: بدلًا من محاولة التعافي داخل الشيفرة التي صادفت المشكلة، تدع وحدة العمل تلك تخفق فورًا وكليًا، ويعيد مشرف منفصل تشغيلها من حالة نظيفة. وهو آتٍ من مجتمع [Erlang](https://en.wikipedia.org/wiki/Erlang_(programming_language)) وأطروحة دكتوراه Joe Armstrong عام 2003، ولا ينجح إلا حين تكون الوحدات المخفقة معزولة عن بعضها وشيء ما يراقبها دائمًا.

## أسماء أخرى

أخفق وأعد التشغيل (Fail and Restart)، وانهر وأعد التشغيل (Crash and Restart). وتتداخل الفكرة مع [البرمجيات ذات الانهيار فقط](https://en.wikipedia.org/wiki/Crash-only_software) (crash-only software)، التي وصفها George Candea وArmando Fox، حيث الطريقة الوحيدة لإيقاف مكوّن هي إسقاطه والطريقة الوحيدة لبدئه هي التعافي.

## الغرض

فصل الشيفرة التي تؤدي العمل عن الشيفرة التي تعالج الإخفاق، وإبقاء العامل بسيطًا بعدم توقع كل خطأ ممكن، والتعافي من الأعطال غير المتوقعة بإعادة التشغيل إلى حالة جيدة معروفة بدلًا من ترقيع حالة ربما فسدت.

## المشكلة

تحتفظ خدمة باتصال طويل العمر واحد لكل مستودع، تتلقى تحديثات المخزون وتطبقها على قاعدة بيانات المخزون. بدأت الشيفرة بسيطة: اقرأ رسالة، وحلّلها، وحدّث صفًا، وأقرّ.

ومع الوقت، تسللت المعالجة الدفاعية. إن أخفق التحليل، سجّل وتخطَّ. وإن كان رمز المنتج مجهولًا، جرّب بحثًا في جدول آخر، ثم تخطَّ. وإن انتهت مهلة قاعدة البيانات، أعد المحاولة ثلاث مرات، ثم علّم الاتصال «متدهورًا» وواصل. وإن انتهت خريطة داخلية للدفعات قيد التنفيذ بدفعة بلا علامة بداية، أعد ضبط جزء منها. وكل فرع أُضيف بعد حادثة، وكل فرع يحاول إبقاء هذا الاتصال الواحد حيًا.

النتيجة شيفرة معظمها معالجة أخطاء، كثير منها لم يُختبر قط، وبعضها خاطئ. والأسوأ أنه بعد بضع استعادات جزئية لم تعد حالة العامل في الذاكرة تطابق الواقع. فعدّاد دفعات منحرف بواحد، وتهيئة مستودع مخزنة مؤقتًا بائتة، ولا أحد يستطيع قول في أي حالة العامل. والإخفاقات التي لا يتوقعها، غير المتوقعة حقًا، تُعالج أسوأ من الجميع: تترك العامل نصف حي، ممسكًا باتصال ولا يفعل شيئًا مفيدًا.

ملاحظة Armstrong أنك لا تستطيع توقع كل خطأ، وأن الشيفرة التي تحاول التعافي في مكانها من خطأ لا تفهمه تخمّن. أما العملية التي يُعاد تشغيلها من الصفر، فعلى النقيض، في حالة اختُبرت في كل مرة بدأ فيها النظام.

## السياق والقوى المؤثرة

- **تحدث الأخطاء غير المتوقعة.** ستقع العلل، والمدخلات الفاسدة، ومشكلات التوقيت النادرة في أي نظام طويل التشغيل، مهما كانت تغطية الاختبارات.
- **نادرًا ما تُمارس شيفرة الاستعادة.** فروع الأخطاء نادرًا ما تعمل، فهي أقل الشيفرة اختبارًا في النظام.
- **تنتشر الحالة الفاسدة.** المكوّن الذي يواصل بعد عدم اتساق قد يكتب بيانات سيئة أو يتخذ قرارات خاطئة لاحقًا.
- **إعادة التشغيل مسار مختبر جيدًا.** تعمل شيفرة الإقلاع مع كل نشر، فهي تُمارس باستمرار.
- **للعزل كلفة.** إعادة تشغيل وحدة واحدة بأمان تتطلب ألا تتشارك حالة قابلة للتغيير مع غيرها.
- **بعض الأخطاء متوقعة ويجب معالجتها.** أخطاء التحقق، ونتائج «غير موجود»، وأخطاء المستخدمين نتائج عادية، لا انهيارات.

## الحل

قسّم النظام إلى وحدات عمل صغيرة معزولة، وأعطِ كلًّا منها مشرفًا يراقبها. ثم اتبع قاعدتين:

1. **يعالج العمال النتائج المتوقعة وينهارون عند كل ما سواها.** يتحقق العامل من المدخلات التي يتلقاها من الخارج ويعالج نتائج العمل التي هي جزء من وظيفته. ولأي شيء لم يتوقعه، مثل حالة مستحيلة، أو ثابت مكسور، أو اعتمادية تتصرف بغرابة، لا يحاول إصلاح نفسه. بل يرمي استثناءً، أو يخرج، أو [يخفق سريعًا](https://en.wikipedia.org/wiki/Fail-fast_system) بطريقة أخرى، ويجعل السبب مرئيًا.
2. **يعيد المشرفون التشغيل، ولا يصلحون أبدًا.** لا يؤدي المشرف أي عمل تجاري. يبدأ أبناءه، ويلاحظ حين يموت أحدهم، ويسجل السبب، ويبدأ نسخة جديدة. وإن انهار الأبناء كثيرًا في نافذة قصيرة، يستسلم المشرف وينهار هو نفسه، مصعّدًا المشكلة إلى مشرفه.

المشاركون:

- **العامل**: وحدة معزولة، مثل عملية Erlang، أو عملية نظام تشغيل، أو حاوية، بحالتها الخاصة.
- **المشرف**: يبدأ العمال، ويراقبهم، ويطبّق استراتيجية إعادة تشغيل وحد إعادة تشغيل.
- **استراتيجية إعادة التشغيل**: أي الأبناء يُعاد تشغيلهم حين يخفق أحدهم. في Erlang/OTP، تعيد `one_for_one` تشغيل الابن المخفق فقط، وتعيد `one_for_all` تشغيل كل الإخوة، وتعيد `rest_for_one` تشغيل الابن المخفق ومن بُدئوا بعده.
- **شدة إعادة التشغيل**: الحد الأقصى لعدد إعادات التشغيل المسموحة في فترة، فلا يستطيع ابن مخفق باستمرار الدوران إلى الأبد.
- **نواة الأخطاء**: اللب الصغير المكتوب بعناية الذي يجب ألا يخفق، مثل المشرفين أنفسهم والحالة الدائمة التي يعتمدون عليها.

يعتمد النمط على العزل. ففي Erlang، لا تتشارك العمليات أي ذاكرة، ولا يستطيع انهيار في إحداها إفساد أخرى. وفي البيئات الأخرى، تحصل على الضمان نفسه من عمليات نظام التشغيل، أو الحاويات، أو المهام داخل العملية المقيدة بعناية التي تُتخلص من حالتها كليًا عند إعادة التشغيل. وتعيش الحالة الدائمة خارج العامل، في قاعدة بيانات أو سجل، فلا تفقد إعادة التشغيل إلا العمل قيد التنفيذ، ويُعاد تسليم ذلك العمل.

لا يعني «دعه ينهار» «تجاهل الأخطاء». بل يعني عالج الأخطاء عند المستوى الصحيح. فالعامل يبلّغ، والمشرف يستعيد، ويُخبَر المشغّل حين لا تنجح الاستعادة.

## البنية

```mermaid
flowchart TD
    Root[Root supervisor] --> WS[Warehouse feed supervisor<br/>one_for_one, max 5 restarts / 60 s]
    Root --> API[HTTP API supervisor]
    WS --> W1[Feed worker: warehouse NYC]
    WS --> W2[Feed worker: warehouse DAL]
    WS --> W3[Feed worker: warehouse RNO]
    W2 -. crash: invariant violated .-> WS
    WS -. restart fresh W2 .-> W2
    WS -. too many restarts: escalate .-> Root
```

لكل مستودع عامل تغذيته تحت مشرف مشترك يستخدم استراتيجية واحد لواحد. وحين يصطدم عامل دالاس بثابت مكسور، ينهار. فيسجل المشرف السبب ويبدأ عامل دالاس جديدًا، يعيد الاتصال ويستأنف من آخر رسالة مُقرّ بها. ولا يُمس المستودعان الآخران. وإن واصل دالاس الانهيار أكثر من خمس مرات في دقيقة، يكف المشرف عن المحاولة ويُخفق نفسه، ويقرر المشرف الجذري ما يفعل بعد ذلك، مثلًا إعادة تشغيل نظام التغذية الفرعي كله أو الإغلاق حتى يستطيع المنسّق استبدال النسخة.

## مثال

لا يملك Node.js عمليات على طراز Erlang، فيدير مشرف TypeScript هذا مهامًا لاتزامنية داخل العملية. ويحصل كل ابن على كائن حالة جديد و`AbortSignal` مع كل بدء، ويصعّد المشرف حين تتجاوز إعادات التشغيل حد الشدة.

```typescript
type RestartPolicy = "permanent" | "transient" | "temporary";

export interface ChildSpec {
  id: string;
  restart: RestartPolicy; // permanent: always; transient: only after a crash; temporary: never
  start(signal: AbortSignal): Promise<void>;
}

export class RestartIntensityExceeded extends Error {
  constructor(supervisor: string, public readonly lastError: unknown) {
    super(`supervisor "${supervisor}" exceeded its restart intensity`, { cause: lastError });
    this.name = "RestartIntensityExceeded";
  }
}

export class Supervisor {
  private readonly controllers = new Map<string, AbortController>();
  private readonly restarts: number[] = [];
  private stopped = false;
  private failure?: (error: RestartIntensityExceeded) => void;

  constructor(
    private readonly name: string,
    private readonly children: readonly ChildSpec[],
    private readonly intensity = { maxRestarts: 5, periodMs: 60_000 },
    private readonly log: (event: Record<string, unknown>) => void = (e) => console.log(JSON.stringify(e)),
  ) {}

  /** Resolves when stopped; rejects if restart intensity is exceeded (escalation). */
  run(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.failure = (error) => {
        this.stop();
        reject(error);
      };
      this.onStopped = resolve;
      for (const child of this.children) this.startChild(child);
    });
  }

  private onStopped?: () => void;

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    for (const controller of this.controllers.values()) controller.abort();
    this.onStopped?.();
  }

  private startChild(child: ChildSpec): void {
    const controller = new AbortController();
    this.controllers.set(child.id, controller);
    this.log({ supervisor: this.name, child: child.id, event: "started" });

    child.start(controller.signal).then(
      () => this.onExit(child, controller, undefined),
      (error: unknown) => this.onExit(child, controller, error ?? new Error("unknown crash")),
    );
  }

  private onExit(child: ChildSpec, controller: AbortController, error: unknown): void {
    if (this.stopped || controller.signal.aborted) return;
    const crashed = error !== undefined;
    this.log({
      supervisor: this.name,
      child: child.id,
      event: crashed ? "crashed" : "exited",
      reason: crashed ? String(error) : undefined,
    });

    const shouldRestart = child.restart === "permanent" || (child.restart === "transient" && crashed);
    if (!shouldRestart) return;

    const now = Date.now();
    this.restarts.push(now);
    while (this.restarts.length && this.restarts[0] <= now - this.intensity.periodMs) this.restarts.shift();
    if (this.restarts.length > this.intensity.maxRestarts) {
      this.failure?.(new RestartIntensityExceeded(this.name, error));
      return;
    }
    this.startChild(child);
  }
}
```

العامل مكتوب للمسار السعيد. يتحقق من المدخلات الخارجية بفحص مخطط، لأن الرسائل المشوهة من مستودع نتيجة متوقعة. ولا يحاول إصلاح ثابت داخلي مكسور؛ بل يرمي استثناءً، وتُعاد الرسالة غير المُقرّ بها إلى العامل الجديد.

```typescript
interface StockMessage { messageId: string; sku: string; warehouseId: string; delta: number; batchId: string }

interface FeedSubscription {
  next(signal: AbortSignal): Promise<{ body: unknown; ack(): Promise<void>; reject(): Promise<void> }>;
  close(): Promise<void>;
}

declare function subscribe(warehouseId: string): Promise<FeedSubscription>;
declare function applyStockDelta(message: StockMessage): Promise<void>; // idempotent by messageId

function parseStockMessage(body: unknown): StockMessage | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  const m = body as Record<string, unknown>;
  const ok =
    typeof m.messageId === "string" &&
    typeof m.sku === "string" &&
    typeof m.warehouseId === "string" &&
    typeof m.batchId === "string" &&
    Number.isInteger(m.delta);
  return ok ? (m as unknown as StockMessage) : undefined;
}

function warehouseFeed(warehouseId: string): ChildSpec {
  return {
    id: `feed-${warehouseId}`,
    restart: "permanent",
    async start(signal) {
      const openBatches = new Set<string>(); // fresh state on every start
      const feed = await subscribe(warehouseId);
      try {
        while (!signal.aborted) {
          const delivery = await feed.next(signal);
          const message = parseStockMessage(delivery.body);
          if (!message) {
            await delivery.reject(); // expected: bad input goes to the dead-letter queue
            continue;
          }
          if (message.warehouseId !== warehouseId) {
            // Unexpected: routing is broken. Do not guess; crash and let the supervisor restart.
            throw new Error(`feed for ${warehouseId} received message for ${message.warehouseId}`);
          }
          openBatches.add(message.batchId);
          await applyStockDelta(message);
          await delivery.ack();
        }
      } finally {
        await feed.close();
      }
    },
  };
}

const feeds = new Supervisor(
  "warehouse-feeds",
  ["nyc", "dal", "rno"].map(warehouseFeed),
  { maxRestarts: 5, periodMs: 60_000 },
);

feeds.run().catch((error: unknown) => {
  // Escalation: this instance cannot heal itself. Exit so the orchestrator replaces it.
  console.error("fatal:", error);
  process.exit(1);
});

process.once("SIGTERM", () => feeds.stop());
```

لاحظ أين تعيش معالجة الأخطاء. يحتوي العامل فرع خطأ متوقع واحدًا (المدخلات المشوهة تذهب إلى [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/)) وانهيارًا متعمدًا واحدًا. وتحدث إعادات المحاولة، والتراجع، وإعادة ضبط الحالة كلها عبر المشرف، و`applyStockDelta` متساوية القوى فتكون الرسالة المعاد تسليمها بعد انهيار غير مؤذية. ويسلّم التصعيد الأخير المشكلة إلى المستوى التالي، هنا مدير العمليات، وهو مشرف أيضًا.

## متى تستخدمه

- العمال طويلو التشغيل بوحدات عمل مستقلة: الاتصالات، والجلسات، والمستهلكون لكل مستأجر، والمعالجات لكل جهاز.
- أوقات التشغيل التي توفر عزلًا رخيصًا، مثل Erlang/OTP وElixir، أو أطر الممثلين مثل Akka.
- الأنظمة التي تعيش فيها الحالة الدائمة خارج العامل، فلا تفقد إعادة التشغيل إلا العمل قيد التنفيذ القابل للإعادة.
- الأعطال العابرة أو المرتبطة بحالة سيئة في الذاكرة، التي تصلحها إعادة تشغيل نظيفة فعلًا.
- التصميم على مستوى العمليات بأي لغة: مهمة واحدة لكل عملية أو حاوية، يعيد تشغيلها systemd، أو منسّق حاويات، أو مدير عمليات.

## متى لا تستخدمه

- النتائج المتوقعة القابلة للاستعادة. فـ«رُفضت البطاقة» أو «بريد غير صالح» منطق عمل، لا انهيار.
- حين تتشارك الوحدات حالة قابلة للتغيير، مثل ذاكرة مؤقتة عامة داخل العملية، قد يتركها انهيار غير متسقة. فإعادة تشغيل وحدة واحدة لا تنظف ما أفسدته في مكان آخر.
- حين يفقد الانهيار بيانات لا يمكن استعادتها: رسائل غير مُقرّ بها بلا إعادة تسليم، أو كتابات بلا معاملات، أو ملفات مرسلة جزئيًا بلا استئناف.
- حين يكون السبب حتميًا وخارجيًا، مثلًا رسالة سامة أو قيمة تهيئة مفقودة. فإعادات التشغيل تدور فقط حتى حد الشدة؛ عالج المدخلات أو أخفق نهائيًا بدلًا من ذلك.
- معالجات الطلبات قصيرة العمر حيث يعزل الإطار كل طلب أصلًا؛ فـ«الانهيار» هناك مجرد استجابة خطأ.
- الشيفرة المضمنة أو الحرجة للسلامة التي لا تستطيع إعادة التشغيل سريعًا، حيث يكون [مؤقت المراقبة](../مؤقت-المراقبة/) وإجراءات الاستعادة الرسمية أنسب.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تبقى شيفرة العامل صغيرة ومركزة على المسار السعيد | يتطلب عزلًا حقيقيًا، لا توفره أوقات تشغيل كثيرة برخص |
| تستخدم الاستعادة مسار الإقلاع المختبر جيدًا | يُفقد العمل قيد التنفيذ ويجب إعادة تسليمه أو إعادته |
| يُتخلص من الحالة الفاسدة في الذاكرة، لا تُرقَّع | قد تُخفي حلقات الانهيار العلل الحتمية خلف إعادات التشغيل |
| الإخفاقات صريحة ومرئية في السجلات والمقاييس | لإعادة التشغيل كلفة: إعادة الاتصال، وتسخين الذاكرات المؤقتة، وإعادة تحميل البيانات |
| تبقى الأعطال محتواة في الوحدة التي أخفقت | يحتاج معالجة متساوية القوى حتى تكون إعادة التسليم آمنة |

التوتر المحوري بين الاستعادة المحلية وإعادات التشغيل النظيفة. الاستعادة في المكان تُبقي العمل متدفقًا بلا انقطاع، لكنها تثق بحالة قد تكون خاطئة أصلًا. وإعادة التشغيل ترمي تلك الحالة وتبدأ من نقطة معروفة، على حساب العمل قيد التنفيذ ووقت إعادة التشغيل. ويختار «دعه ينهار» إعادات التشغيل لغير المتوقع ويحتفظ بالمعالجة المحلية للمتوقع. ويؤتي ثماره حين تكون إعادات التشغيل رخيصة والعزل حقيقيًا؛ وينقلب حين يفسد انهيار حالة مشتركة أو يفقد بيانات.

## ملاحظات التنفيذ

- **ارسم الخط بين المتوقع وغير المتوقع.** اكتبه لكل عامل. يُعالج التحقق من المدخلات ونتائج العمل؛ وتنهار الثوابت المكسورة والحالات المستحيلة.
- **أبقِ نواة الأخطاء صغيرة.** يجب أن يكون المشرفون، وتحميل التهيئة، والتخزين الدائم بسيطة ومتينة، لأن كل شيء آخر يعتمد عليها.
- **عيّن شدة إعادة التشغيل عمدًا.** منخفضة جدًا فتتصاعد التقطعات العابرة بلا داعٍ؛ ومرتفعة جدًا فتحرق حلقة الانهيار الموارد. أضف تراجعًا بين إعادات التشغيل إن كانت إعادة الاتصال مكلفة.
- **اجعل المعالجة متساوية القوى.** أقرّ بعد اكتمال العمل، واجعل العمل آمن التكرار، كثيرًا بـ[مفتاح عدم التكرار](../مفتاح-عدم-التكرار/).
- **عالج الرسائل السامة.** الرسالة التي تُسقط كل عامل يلمسها تحتاج حد إعادة تسليم ووجهة رسائل ميتة، وإلا سيصعّد المشرف للسبب الخطأ.
- **سجّل السبب، في كل مرة.** الانهيار بلا أثر مكدس وسياق مجرد إعادة تشغيل غامضة. عُدّ إعادات التشغيل لكل ابن ونبّه على المعدل.
- **احصل على العزل من المنصة حين يفتقده وقت التشغيل.** في Node.js، أو Python، أو Java، تعطي العمليات المنفصلة، أو خيوط العمال بلا حالة مشتركة، أو الحاويات عزلًا أقوى من المهام داخل العملية. هيّئ `Restart=on-failure` في systemd أو سياسة إعادة تشغيل الحاويات مشرفًا خارجيًا.
- **ركّب المشرفين في أشجار.** تجميع المشرفين تحت مشرفين يعطي استعادة متعددة الطبقات، وهذا موضوع [شجرة المشرفين](../شجرة-المشرفين/).
- **ميّزه من الجيران.** [الفشل السريع](../الفشل-السريع/) نصف النمط على جانب العامل: اكشف الأخطاء وبلّغ عنها فورًا. ويضيف «دعه ينهار» نصف جانب المشرف: أعد التشغيل في حالة نظيفة. ويحمي [قاطع الدائرة](../قاطع-الدائرة/) المستدعين من اعتمادية مخفقة؛ ويستعيد «دعه ينهار» المكوّن المخفق نفسه.

## استخدامات معروفة

- مشرفو Erlang/OTP وسلوكياته، وهي أصل النمط وتُستخدم في مقاسم الاتصالات، وأنظمة المراسلة، وقواعد البيانات المبنية على آلة BEAM الافتراضية.
- وحدة `Supervisor` في Elixir، التي توفر الاستراتيجيات نفسها (`:one_for_one` و`:one_for_all` و`:rest_for_one`) على وقت التشغيل نفسه.
- Akka، الذي يشرف آباء ممثليه عليهم ويمكن إعادة تشغيلهم، أو استئنافهم، أو إيقافهم عند الإخفاق.
- يعيد Kubernetes تشغيل الحاويات المخفقة بحسب سياسة إعادة تشغيل الحجيرة، مع تراجع متزايد بين إعادات التشغيل.
- يعيد systemd تشغيل الخدمات المخفقة بإعدادات `Restart=` ويحد دفقات إعادة التشغيل بـ`StartLimitBurst` و`StartLimitIntervalSec`.

## أنماط ذات صلة

- [شجرة المشرفين](../شجرة-المشرفين/): ينظم المشرفين هرميًا فتتصاعد الإخفاقات مستوى بمستوى.
- [الفشل السريع](../الفشل-السريع/): نصف العامل من الصفقة، إظهار الأخطاء فورًا بدلًا من المواصلة.
- [نموذج الممثلين](../نموذج-الممثلين/): وحدات معزولة تتواصل بالرسائل، الموطن الطبيعي لـ«دعه ينهار».
- [مؤقت المراقبة](../مؤقت-المراقبة/): يعيد تشغيل مكوّن يعلق بدلًا من أن ينهار.
- [الحاجز المانع](../الحاجز-المانع/): عزل الموارد، الذي يحتاجه «دعه ينهار» لاحتواء الإخفاقات.
- [قاطع الدائرة](../قاطع-الدائرة/): يحمي المستدعين من اعتمادية مخفقة بينما يُعاد تشغيلها.
- [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/): حيث تذهب الرسائل السامة فتكف عن التسبب في الانهيارات.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): تكشف أعداد إعادات التشغيل والحياة لمشرف المنصة.

## المراجع وقراءات إضافية

- Joe Armstrong، *Making reliable distributed systems in the presence of software errors*، أطروحة دكتوراه، Royal Institute of Technology (KTH)، ستوكهولم، 2003. <https://erlang.org/download/armstrong_thesis_2003.pdf>
- Joe Armstrong، *Programming Erlang: Software for a Concurrent World*، الطبعة الثانية، Pragmatic Bookshelf، 2013. <https://pragprog.com/titles/jaerlang2/programming-erlang-2nd-edition/>
- توثيق Erlang/OTP، «Supervisor Behaviour»، OTP Design Principles. <https://www.erlang.org/doc/system/sup_princ.html>
- توثيق Erlang/OTP، المرجع لوحدة `supervisor`. <https://www.erlang.org/doc/apps/stdlib/supervisor.html>
- توثيق Elixir، `Supervisor`. <https://hexdocs.pm/elixir/Supervisor.html>
- George Candea وArmando Fox، «Crash-Only Software»، 9th Workshop on Hot Topics in Operating Systems (HotOS IX)، USENIX، 2003. <https://www.usenix.org/conference/hotos-ix/crash-only-software>
- Fred Hébert، *Learn You Some Erlang for Great Good!*، No Starch Press، 2013، فصل «Who Supervises The Supervisors?». <https://learnyousomeerlang.com/supervisors>
- Fred Hébert، «The Zen of Erlang»، 2016. <https://ferd.ca/the-zen-of-erlang.html>
- توثيق Akka، «Fault Tolerance». <https://doc.akka.io/docs/akka/current/typed/fault-tolerance.html>
