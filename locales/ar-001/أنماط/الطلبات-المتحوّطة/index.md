---
title: الطلبات المتحوّطة
slug: الطلبات-المتحوّطة
category: resilience
kind: pattern
summary: أرسل طلبًا إلى نسخة متماثلة واحدة، وإن لم تُجب خلال تأخير معتاد، أرسل نسخة إلى نسخة متماثلة أخرى واستخدم أيهما يجيب أولًا.
aliases:
  - الطلبات المحوّطة
  - تحويط الطلبات
  - إعادة المحاولة التخمينية
  - الطلبات الاحتياطية
  - Hedged Requests
  - Request Hedging
  - Speculative Retry
  - Backup Requests
tags:
  - tail-latency
  - distributed-systems
  - performance
  - replication
related:
  - إعادة-المحاولة
  - المهلة
  - نشر-المواعيد-النهائية
  - دمج-الطلبات
  - التخلص-من-الحمل
  - مفتاح-عدم-التكرار
  - الحاجز-المانع
---
# الطلبات المتحوّطة

## ملخص

يبدأ الطلب المحوَّط باستدعاء نسخة متماثلة واحدة من خدمة. فإن لم تصل إجابة خلال تأخير قصير، عادةً حول تأخير المئين الخامس والتسعين، يرسل العميل الطلب نفسه إلى نسخة متماثلة ثانية، ويأخذ أول استجابة تعود، ويلغي الأخرى. فتدفع بضعة بالمئة من الحمل الإضافي لقطع الذيل البطيء من توزيع التأخير.

## أسماء أخرى

تحويط الطلبات (Request Hedging)، والطلبات الاحتياطية (Backup Requests)، وفي Apache Cassandra، إعادة المحاولة التخمينية (Speculative Retry، وتسمى أيضًا rapid read protection). ويصف Dean وBarroso الطلبات المحوّطة مع متغير قريب، الطلبات المربوطة (tied requests)، حيث تُرسل النسختان دفعة واحدة وتلغي الخوادم بعضها بعضًا.

## الغرض

جعل أبطأ بضعة بالمئة من الطلبات بسرعة الطلب المعتاد تقريبًا، بمسابقة نسخة زائدة ضد متلكئ بدلًا من انتظاره، مع إبقاء الحمل المضاف صغيرًا ومحدودًا.

## المشكلة

تخيّل صفحة منتج تحتاج بيانات من 40 استدعاءً خلفيًا: الأسعار، والمخزون، والمراجعات، وتقديرات الشحن. كل خدمة خلفية سريعة في المتوسط. فوسيط تأخيرها 8 ms و[مئينها](https://en.wikipedia.org/wiki/Percentile) التاسع والتسعون 120 ms، لأن خادمًا يتوقف بين حين وآخر لجمع المهملات، أو يقفز طابور القرص، أو يسرق جار مزعج المعالج، أو يعمل ضغط في الخلفية.

استدعاء بطيء واحد من مئة يبدو غير مؤذٍ. لكن الصفحة تنتظر الاستدعاءات الأربعين كلها، فتكون الصفحة بطيئة متى كان أيٌّ منها بطيئًا. واحتمال أن تتجنب الأربعون كلها ذيل 1% هو 0.99 مرفوعًا للقوة 40، أي نحو 67%. فثلث مشاهدات الصفحة يستغرق الآن 120 ms على الأقل، رغم أن كل خدمة منفردة تفي بهدف تأخيرها. يحوّل التوزيع المتلكئين النادرين إلى الحالة الشائعة. ويسمي Dean وBarroso هذا الأثر «الذيل على النطاق الواسع».

لا تستطيع إصلاح هذا بجعل كل خادم أسرع في الذيل. فالتوقفات تأتي من العتاد المشترك، وأعمال الصيانة، والاصطفاف، ونظام التشغيل؛ تستطيع تقليلها، لكن لا إزالتها أبدًا. وما تستطيع استغلاله أن البطء عادةً محلي ومؤقت. فالنسخة المتماثلة العالقة في توقف جمع مهملات الآن خيار سيئ، بينما نسخة أخرى تحمل البيانات نفسها على الأرجح بخير.

لا تساعد [المهلة](../المهلة/) بسيطة تليها [إعادة المحاولة](../إعادة-المحاولة/) كثيرًا. فإن كانت المهلة قصيرة، تتخلى عن طلبات كانت على وشك الانتهاء وتضاعف العمل. وإن كانت طويلة، تكون قد انتظرت معظم الذيل قبل أن تبدأ إعادة المحاولة أصلًا.

## السياق والقوى المؤثرة

- **يهيمن تأخير الذيل على التوزيع.** كلما زادت الاستدعاءات التي يعتمد عليها طلب، زاد تقرير أبطئها لتجربة المستخدم.
- **التذبذب عابر في الغالب.** تكون نسخة متماثلة معينة بطيئة لميلي ثوانٍ أو ثوانٍ، لا إلى الأبد، ونادرًا ما تكون نسخ مختلفة بطيئة في اللحظة نفسها.
- **العمل الزائد يكلف سعة.** كل نسخة إضافية تستهلك المعالج، والشبكة، ووقت قاعدة البيانات. وإن أُرسلت بلا عناية، قد تضاعف النسخ المكررة الحمل وتخلق البطء نفسه الذي كنت تحاول تجنبه.
- **بعض العمليات فقط آمنة للتكرار.** القراءات عادةً غير مؤذية إن نُفذت مرتين. والكتابات، والتحصيلات، وأي شيء بآثار جانبية ليست كذلك، ما لم تحمل [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/).
- **الانتظار قليلًا رخيص.** معظم الطلبات تنتهي سريعًا. وتأخير التحويط حتى يكون الطلب المعتاد قد أجاب أصلًا يعني أنك لا تكرر إلا القليل البطيء فعلًا.
- **الإلغاء غير مضمون.** قد تكون النسخة الخاسرة تعمل أصلًا على الخادم. وإلغاؤها لا يوفر الموارد إلا إن احترم الخادم الإلغاء.

## الحل

أصدر الطلب إلى نسخة متماثلة واحدة وابدأ مؤقتًا. فإن وصلت الاستجابة قبل انطلاق المؤقت، انتهيت ولم يُرسل عمل إضافي. وإن انطلق المؤقت أولًا، أرسل نسخة ثانية إلى نسخة متماثلة مختلفة. استخدم أي استجابة تصل أولًا وألغِ الأخرى. واختياريًا كرر لنسخة ثالثة، وإن كانت اثنتان تكفيان في معظم الأنظمة.

التأخير هو المعامل المفتاحي. يقترح Dean وBarroso تأجيل التحويط حتى يبقى الطلب الأول معلقًا أكثر من تأخير المئين الخامس والتسعين المتوقع لتلك الفئة من الطلبات. فيحد ذلك الحمل الإضافي بنحو 5% من الطلبات بينما يقطع معظم الذيل. وفي معيار ورقتهما، بقراءة 1,000 مفتاح موزعة على 100 خادم، خفّض التحويط بعد تأخير 10 ms تأخير المئين 99.9 من 1,800 ms إلى 74 ms بإرسال 2% فقط من الطلبات الإضافية.

المشاركون:

- **العميل**: يحتاج إجابة واحدة ولا يهتم بأي نسخة متماثلة تعطيها.
- **سياسة التحويط**: تحمل التأخير (كثيرًا تكيفيًا، مشتقًا من التأخيرات الحديثة)، والحد الأقصى لعدد النسخ، وقاعدة أي الإخفاقات تطلق محاولة إضافية فورية.
- **مجموعة النسخ المتماثلة**: خادمان أو أكثر يستطيع كلٌّ منها إجابة الطلب بشكل مكافئ.
- **ميزانية التحويط**: محدِّد يسقّف التحويطات عند جزء صغير من إجمالي الحركة، فيوقف التحويط نفسه حين يكون النظام كله بطيئًا لا نسخة واحدة.
- **قناة الإلغاء**: كيف يخبر العميل المحاولات الخاسرة بالتوقف، مثل `AbortSignal`، أو `RST_STREAM` في HTTP/2، أو إلغاء gRPC.

الميزانية تستحق التأكيد. فحين تكون نسخة متماثلة واحدة بطيئة، ينقذ التحويط الطلب. وحين تكون كل النسخ بطيئة لأن النظام مثقل، يضاعف تحويط كل طلب الحمل ويجعل الأمور أسوأ. والميزانية التي تسمح بالتحويط لنحو 5% من الطلبات مثلًا تُبقي النمط مفيدًا في الحالة الأولى وغير مؤذٍ في الثانية.

## البنية

```mermaid
sequenceDiagram
    participant C as Client
    participant H as Hedging policy
    participant A as Replica A
    participant B as Replica B
    C->>H: get(product 42)
    H->>A: request (attempt 1)
    Note over H: wait hedge delay (p95, e.g. 15 ms)
    H->>H: budget allows a hedge?
    H->>B: request (attempt 2)
    B-->>H: response
    H-->>C: response from B
    H-)A: cancel attempt 1
```

يستدعي العميل سياسة التحويط، التي تمرر الطلب إلى النسخة المتماثلة A وتنتظر. النسخة A عالقة، فبعد تأخير التحويط تفحص السياسة الميزانية وترسل الطلب نفسه إلى النسخة B. تجيب B أولًا؛ فتعيد السياسة إجابة B إلى العميل وتلغي المحاولة المعلقة على A. ولو أجابت A خلال التأخير، لما اتُّصل بـB أبدًا.

## مثال

يسابق تنفيذ TypeScript هذا المحاولات ضد تأخير تحويط مشتق من التأخيرات الحديثة، ويسقّف التحويطات بميزانية نسبية، ويطلق المحاولة التالية فورًا حين تخفق إحداها سريعًا، ويُجهض الخاسرين.

```typescript
export class LatencyTracker {
  private readonly samples: number[] = [];
  constructor(private readonly capacity = 500, private readonly fallbackMs = 50) {}

  record(ms: number): void {
    this.samples.push(ms);
    if (this.samples.length > this.capacity) this.samples.shift();
  }

  percentile(p: number): number {
    if (this.samples.length < 50) return this.fallbackMs; // not enough data yet
    const sorted = [...this.samples].sort((a, b) => a - b);
    return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
  }
}

/** Each primary request earns a fraction of a token; each hedge spends one. */
export class HedgeBudget {
  private tokens: number;
  constructor(private readonly ratio = 0.05, private readonly maxTokens = 10) {
    this.tokens = maxTokens;
  }
  onRequest(): void {
    this.tokens = Math.min(this.maxTokens, this.tokens + this.ratio);
  }
  tryAcquire(): boolean {
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
}

export interface HedgeOptions {
  replicas: readonly string[];
  maxAttempts: number;
  hedgeDelayMs: number;
  budget: HedgeBudget;
  tracker: LatencyTracker;
  signal?: AbortSignal;
}

export function hedged<T>(
  attempt: (replica: string, signal: AbortSignal) => Promise<T>,
  options: HedgeOptions,
): Promise<T> {
  const { replicas, maxAttempts, hedgeDelayMs, budget, tracker, signal } = options;
  options.budget.onRequest();

  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);

    const controllers: AbortController[] = [];
    const errors: unknown[] = [];
    let launched = 0;
    let failed = 0;
    let done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = () => {
      done = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", onCallerAbort);
      for (const c of controllers) c.abort(new Error("hedge lost the race"));
    };
    const onCallerAbort = () => {
      if (done) return;
      finish();
      reject(signal!.reason);
    };
    signal?.addEventListener("abort", onCallerAbort, { once: true });

    const launch = () => {
      if (done || launched >= maxAttempts) return;
      const replica = replicas[launched % replicas.length];
      const controller = new AbortController();
      controllers.push(controller);
      launched++;
      const startedAt = performance.now();

      attempt(replica, controller.signal).then(
        (value) => {
          if (done) return;
          tracker.record(performance.now() - startedAt);
          finish();
          resolve(value);
        },
        (error: unknown) => {
          if (done) return;
          errors.push(error);
          failed++;
          if (launched < maxAttempts) {
            clearTimeout(timer); // failed fast: do not wait for the timer
            launch();
          } else if (failed === launched) {
            finish();
            reject(new AggregateError(errors, "all hedged attempts failed"));
          }
        },
      );

      clearTimeout(timer);
      if (launched < maxAttempts) {
        timer = setTimeout(() => {
          if (!done && budget.tryAcquire()) launch();
        }, hedgeDelayMs);
      }
    };

    launch();
  });
}
```

هذا المساعد قيد الاستخدام لفهرس منتجات تقدّمه ثلاث نسخ قراءة متماثلة. وتأخير التحويط هو المئين الخامس والتسعون الحالي، يُعاد حسابه لكل استدعاء، ويُحترم موعد المستدعي النهائي عبر `signal`.

```typescript
interface Product { sku: string; name: string; priceCents: number; stock: number }

const catalogReplicas = [
  "https://catalog-a.internal.example.com",
  "https://catalog-b.internal.example.com",
  "https://catalog-c.internal.example.com",
] as const;

const catalogLatency = new LatencyTracker(1_000, 40);
const catalogBudget = new HedgeBudget(0.05, 20);

export async function getProduct(sku: string, signal?: AbortSignal): Promise<Product> {
  // Rotate the starting replica so primaries spread across the set.
  const offset = Math.floor(Math.random() * catalogReplicas.length);
  const replicas = catalogReplicas.map((_, i) => catalogReplicas[(i + offset) % catalogReplicas.length]);

  return hedged(
    async (baseUrl, attemptSignal) => {
      const response = await fetch(`${baseUrl}/v1/products/${encodeURIComponent(sku)}`, {
        signal: AbortSignal.any([attemptSignal, AbortSignal.timeout(1_000)]),
      });
      if (!response.ok) throw new Error(`catalog ${baseUrl} returned ${response.status}`);
      return (await response.json()) as Product;
    },
    {
      replicas,
      maxAttempts: 2,
      hedgeDelayMs: catalogLatency.percentile(95),
      budget: catalogBudget,
      tracker: catalogLatency,
      signal,
    },
  );
}

const product = await getProduct("SKU-4417", AbortSignal.timeout(300));
console.log(`${product.name}: ${product.stock} in stock`);
```

بضع تفاصيل مهمة. العملية قراءة، فتشغيلها مرتين غير مؤذٍ. و`maxAttempts: 2` تعني تحويطًا واحدًا على الأكثر لكل استدعاء. وتُعاد تعبئة الميزانية بنسبة 5% من الطلبات، فيستنفدها تباطؤ على مستوى الأسطول سريعًا ويتوقف التحويط من تلقاء نفسه. ومهلة كل محاولة مع إشارة المستدعي تعنيان أن لا نسخة تستطيع أن تعيش أطول من اهتمام المستدعي بالإجابة.

## متى تستخدمه

- الخدمات الغالب عليها القراءة بعدة نسخ متماثلة مكافئة: مخازن المفتاح والقيمة، وأجزاء البحث، والذاكرات المؤقتة، وعمليات البحث في الفهارس والملفات الشخصية.
- الطلبات التي تتوزع على خدمات خلفية كثيرة، حيث يحدد أبطأ استدعاء التأخير الكلي.
- توزيعات التأخير بذيل طويل رفيع: وسيط سريع ومتلكئون عرضيون بسبب التوقفات، أو الضغط، أو الجيران المزعجين.
- المسارات التفاعلية حيث تأخير المئين التاسع والتسعين جزء من هدف موجه للمستخدم.
- العمليات متساوية القوى بطبيعتها، أو المجعولة آمنة للتكرار بمفتاح عدم تكرار.

## متى لا تستخدمه

- الكتابات غير متساوية القوى، أو المدفوعات، أو أي شيء يرسل بريدًا أو يشحن صندوقًا. فنسختان تعنيان أثرين جانبيين.
- حين لا توجد إلا نسخة متماثلة واحدة، أو تتشارك كل النسخ عنق الزجاجة المسبب للبطء (قاعدة البيانات الأساسية المثقلة نفسها، مثلًا).
- حين يكون النظام قريبًا من سعته أصلًا. فالنسخ الإضافية تدفعه فوق الحافة؛ استخدم [التخلص من الحمل](../التخلص-من-الحمل/) أو [الضغط العكسي](../الضغط-العكسي/) بدلًا من ذلك.
- حين يكون التأخير مرتفعًا بانتظام لا طويل الذيل. فإن استغرق كل طلب 200 ms، يضاعف التحويط عند المئين الخامس والتسعين العمل ببساطة.
- حين لا يستطيع الخادم إلغاء العمل. فحينها يكلف كل تحويط طلبًا مكررًا كاملًا، ويجب أن تحسب ميزانيتك ذلك.
- العمليات المكلفة مثل الاستعلامات التحليلية الكبيرة، حيث يكلف التكرار أكثر بكثير من التأخير الذي يوفره.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يقطع تأخير الذيل بشكل كبير مقابل مقدار صغير محدود من الحمل الإضافي | يضيف حملًا، قد يضخّم حملًا زائدًا إن لم يُوضع له ميزانية |
| يلتف حول البطء العابر المحلي دون الحاجة إلى تشخيصه | آمن للعمليات متساوية القوى فقط |
| يعمل من جانب العميل، دون تغيير الخوادم | يضيف تتبع التأخير، والميزانيات، والإلغاء تعقيدًا حقيقيًا |
| يتآلف جيدًا مع النسخ المتماثل الذي لديك أصلًا للمتانة | قد تنتهي النسخ الخاسرة على أي حال إن لم يُحترم الإلغاء |
| يعطي مقبضًا مباشرًا قابلًا للضبط لتأخير p99 | يُخفي النسخ البطيئة، ما قد يؤخر إصلاح السبب الجذري |

التوتر المحوري بين التأخير والحمل. تأخير التحويط القصير ينقذ طلبات أكثر لكنه يرسل نسخًا مكررة أكثر؛ والطويل أرخص لكنه ينقذ أقل. ابدأ بالمئين الخامس والتسعين، وسقّف التحويطات بميزانية، وقِس تحسن التأخير والطلبات الإضافية معًا. ويستحق التحويط العناء حين تشتري بضعة بالمئة من الحركة الإضافية قطعًا كبيرًا في المئين 99 أو 99.9، لا حين تبدأ النسخ الإضافية برفع الوسيط.

## ملاحظات التنفيذ

- **حوّط عند التأخير، وأعد المحاولة عند الإخفاق.** هذان مطلقان مختلفان. تعمل إعادة المحاولة بعد إخفاق محاولة؛ ويعمل التحويط بينما المحاولة الأولى لا تزال قيد التنفيذ. والمثال يفعل الاثنين: يحوّط بعد التأخير ويطلق المحاولة التالية فورًا إن أخفقت محاولة سريعًا.
- **اختر نسخة متماثلة مختلفة.** التحويط إلى الخادم المثقل نفسه عديم القيمة. دوّر، أو اطلب من موازن الحمل استبعاد النسخة التي جُرّبت.
- **قِس التأخير بلا تحيز.** تسجيل المحاولات الفائزة فقط يحرف المئين إلى الأسفل. تتبّع تأخير المحاولات الأولى منفصلًا حين تستطيع، واحتفظ بمتتبعات منفصلة لكل فئة طلب، لأن «جلب منتج واحد» و«البحث» لهما توزيعان مختلفان جدًا.
- **اربط النسخ معًا على الخادم.** تتيح الطلبات المربوطة عند Dean وBarroso لكل خادم أن يخبر الآخر «بدأت هذا؛ أسقط نسختك». ويتجنب ذلك العمل المكرر حين تصل النسختان إلى الطوابير في الوقت نفسه.
- **مرّر الإلغاء.** مرّر إشارة المحاولة على طول الطريق إلى برنامج تشغيل قاعدة البيانات، حتى يتوقف التحويط الملغى فعلًا. انظر [نشر المواعيد النهائية](../نشر-المواعيد-النهائية/).
- **لا تخلطه بالدمج.** يدمج [دمج الطلبات](../دمج-الطلبات/) الطلبات المتزامنة المتطابقة في استدعاء واحد؛ ويكرر التحويط طلبًا واحدًا عمدًا. ويمكن أن يتعايشا: ادمج أولًا، ثم حوّط الاستدعاء الوحيد المتبقي.
- **راقب معدل التحويط.** أصدر مقياسًا للتحويطات المرسلة والتحويطات الفائزة. فمعدل التحويط المتصاعد إنذار مبكر بأن نسخة متماثلة تتدهور.
- **اختبر بتأخيرات محقونة.** اجعل نسخة متماثلة زائفة تنام 500 ms في 2% من الاستدعاءات، وتحقق من أن المئين التاسع والتسعين ينهار بينما يبقى معدل الطلبات الإضافية قرب الميزانية.

## استخدامات معروفة

- وصفت Google الطلبات المحوّطة والمربوطة في أنظمة مثل BigTable في «The Tail at Scale».
- يدعم gRPC سياسة تحويط في تهيئة خدمته، مع `hedgingDelay` و`maxAttempts` والخنق، كما يحدد مقترح gRPC A6.
- يدعم وكيل Envoy تحويط الطلبات، بما فيه التحويط عند مهل كل محاولة.
- يوفر Polly لـ.NET استراتيجية مرونة للتحويط، مكشوفة أيضًا عبر Microsoft.Extensions.Http.Resilience.
- يرسل خيار الجدول `speculative_retry` في Apache Cassandra قراءة إلى نسخة متماثلة أخرى حين تكون الأولى أبطأ من مئين مهيأ.

## أنماط ذات صلة

- [إعادة المحاولة](../إعادة-المحاولة/): تكرر بعد إخفاق؛ ويكرر التحويط قبل أي إخفاق، مطلقًا بالتأخير.
- [المهلة](../المهلة/): تحد كل محاولة، بما فيها النسخ المحوّطة.
- [نشر المواعيد النهائية](../نشر-المواعيد-النهائية/): يضمن أن تتوقف التحويطات الملغاة والطلبات المنتهية عن العمل لاحقًا.
- [دمج الطلبات](../دمج-الطلبات/): الحركة المعاكسة، دمج الطلبات المكررة لقطع الحمل بدلًا من إضافة نسخة لقطع التأخير.
- [التخلص من الحمل](../التخلص-من-الحمل/): يحمي الخوادم حين تدفع التحويطات وإعادات المحاولة الحمل الكلي عاليًا جدًا.
- [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/): يجعل العمليات غير الآمنة فيما عدا ذلك محتملة الإرسال أكثر من مرة.
- [الحاجز المانع](../الحاجز-المانع/): يسقّف عدد التحويطات المتزامنة التي تستطيع أي اعتمادية امتصاصها.

## المراجع وقراءات إضافية

- Jeffrey Dean وLuiz André Barroso، «The Tail at Scale»، *Communications of the ACM* 56(2)، 2013. <https://doi.org/10.1145/2408776.2408794>
- gRPC، دليل «Request Hedging». <https://grpc.io/docs/guides/request-hedging/>
- مقترح gRPC A6، «gRPC Retry Design»، الذي يحدد سياسات التحويط. <https://github.com/grpc/proposal/blob/master/A6-client-retries.md>
- توثيق وكيل Envoy، «HTTP routing: Request hedging». <https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/http/http_routing>
- توثيق Polly، «Hedging resilience strategy». <https://www.pollydocs.org/strategies/hedging.html>
- Ashish Vulimiri وPhilip Brighten Godfrey وRadhika Mittal وJustine Sherry وSylvia Ratnasamy وScott Shenker، «Low Latency via Redundancy»، ACM CoNEXT، 2013.
- Marc Brooker، «Timeouts, retries, and backoff with jitter»، Amazon Builders' Library. <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
