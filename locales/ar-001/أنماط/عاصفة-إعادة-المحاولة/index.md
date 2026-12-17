---
title: عاصفة إعادة المحاولة
slug: عاصفة-إعادة-المحاولة
category: anti-patterns
kind: anti-pattern
summary: يعيد العملاء محاولة الطلبات الفاشلة بعدوانية شديدة حتى تمنع الحركة الإضافية خدمة متعثرة من التعافي.
aliases:
  - عاصفة إعادة المحاولة
  - تضخيم إعادة المحاولة
  - انهيار إعادة المحاولة
  - Retry Storm
  - Retry Amplification
  - Retry Avalanche
tags:
  - resilience
  - performance
  - distributed-systems
  - overload
related:
  - إعادة-المحاولة
  - التراجع-الأسي-مع-الارتعاش
  - قاطع-الدائرة
  - التخلص-من-الحمل
  - المهلة
  - نشر-المواعيد-النهائية
  - الضغط-العكسي
  - مفتاح-عدم-التكرار
---
# عاصفة إعادة المحاولة

## ملخص

تحدث عاصفة إعادة المحاولة حين يستجيب عملاء كثيرون لإخفاقات خدمة بإعادة المحاولة، فورًا ومرارًا، فتتلقى الخدمة أضعاف حملها العادي بالضبط في اللحظة التي تكون فيها أقل قدرة على معالجته. وإعادات المحاولة التي قُصد بها إخفاء خلل وجيز تحوّل بدلًا من ذلك تباطؤًا قصيرًا إلى انقطاع مطوّل. وتتفاقم المشكلة في سلاسل الاستدعاء العميقة، حيث تعيد كل طبقة المحاولة مستقلة وينمو التضاعف أسيًا مع العمق.

## أسماء أخرى

يسميها كتالوج أنماط الأداء المضادة في Azure من Microsoft باسم Retry Storm. ومن المصطلحات ذات الصلة «تضخيم إعادة المحاولة» للتضاعف عبر الطبقات، و[مشكلة القطيع الهادر](https://en.wikipedia.org/wiki/Thundering_herd_problem) لعملاء كثيرين يتصرفون بخطى متزامنة. وتحدد الأبحاث حول [الإخفاقات شبه المستقرة](https://www.usenix.org/conference/osdi22/presentation/huang-lexiang) إعادات المحاولة أثرًا مُديمًا كلاسيكيًا: يبقى النظام معطلًا حتى بعد زوال المحفّز الأصلي.

## الأعراض

- **يرتفع معدل الطلبات حين ترتفع الأخطاء.** تتحرك رسوم الطلبات الواردة ومعدلات الأخطاء معًا. ونظام سليم يرى طلبًا ثابتًا تقريبًا بغض النظر عن معدل أخطائه.
- **يعيش الانقطاع أطول من سببه.** يستغرق تجاوز فشل قاعدة البيانات 20 ثانية، لكن الخدمة تبقى مثقلة 20 دقيقة بعد عودة قاعدة البيانات.
- **معظم الحركة أثناء الحادثة إعادات محاولة.** تُظهر السجلات معرّفات الطلبات نفسها، أو مفاتيح عدم التكرار نفسها، تصل مرة بعد مرة.
- **قفزات متزامنة.** يصل الحمل في موجات بفواصل ثابتة (كل ثانية، كل 5 ثوانٍ) لأن العملاء يستخدمون تأخيرات إعادة محاولة متطابقة بلا ارتعاش.
- **التعافي فقط بعد توقف العملاء.** تتعافى الخدمة حين يحجب أحدهم الحركة، أو يعيد تشغيل المستدعين، أو ينشر تغيير إعدادات يعطّل إعادات المحاولة.
- **سلاسل استدعاء عميقة بإعادات محاولة في كل قفزة.** للبوابة، والواجهة الخلفية للواجهة الأمامية، وخدمة المجال، ومشغّل قاعدة البيانات كلٌّ منها سياسة إعادة محاولة خاصة.

## الأسباب

- **إعادة المحاولة عند كل خطأ.** إعادة محاولة `503 Service Unavailable` أو انتهاء مهلة من خدمة مثقلة يضيف حملًا إلى الشيء المثقل نفسه.
- **لا تأخير، أو تأخير ثابت.** إعادات المحاولة الفورية، أو إعادات المحاولة بالفاصل الثابت نفسه من كل عميل، تتزامن في دفعات.
- **أعداد محاولات غير محدودة أو سخية.** حلقات «أعِد المحاولة حتى ينجح» لا تستسلم أبدًا.
- **إعادات محاولة في طبقات متعددة.** إن أجرت كل طبقة من ثلاث طبقات حتى 4 محاولات، فقد يصبح طلب مستخدم واحد 4 × 4 × 4 = 64 استدعاءً للخدمة السفلى.
- **مهل أقصر من العمل.** عميل تنتهي مهلته بعد ثانية ويعيد المحاولة، مقابل خدمة تستغرق ثانيتين تحت الحمل، يتخلى عن عمل ما زال الخادم يؤديه ويضيف المزيد منه.
- **افتراضيات مرونة منسوخة ملصوقة.** تجعل المكتبات إضافة سياسة إعادة محاولة سهلة، فتضيف الفرق واحدة في كل مكان دون النظر في النظام ككل.

## العواقب

- **تضخيم الحمل.** ترى الخدمة أضعاف طلبها الحقيقي أثناء حادثة، كثيرًا بما يكفي لدفعها من متدهورة إلى معطلة.
- **انقطاعات مطوّلة.** حتى بعد إصلاح السبب الجذري، يُبقي تراكم إعادات المحاولة الخدمة متشبعة. وهذا [إخفاق متتالٍ](https://en.wikipedia.org/wiki/Cascading_failure) يديمه عملاؤه أنفسهم.
- **عمل مهدر.** تعالج الخوادم طلبات استسلم مستدعوها وأعادوا المحاولة بالفعل، فتنخفض الإنتاجية المفيدة حتى مع ارتفاع العمل الكلي.
- **آثار جانبية مكررة.** إعادة محاولة العمليات غير متساوية القوة تنشئ طلبات، أو رسومًا، أو رسائل مكررة.
- **قياس عن بعد صاخب مربك.** تتضخم أعداد الطلبات وتبدو معدلات الأخطاء أسوأ من الأثر الحقيقي على المستخدمين، ما يبطئ التشخيص.

## مثال

يستدعي تطبيق هاتف بوابة واجهات برمجية، تستدعي خدمة طلبات، تستدعي خدمة مخزون. كتب كل طبقة فريق مختلف، وأضاف كلٌّ منها حلقة إعادة محاولة «آمنة» خاصة: ثلاث إعادات محاولة، بتوقف ثابت 100 ميلي ثانية، عند أي خطأ.

```typescript
async function withRetry<T>(operation: () => Promise<T>, retries = 3): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (attempt >= retries) throw error;
      await new Promise((resolve) => setTimeout(resolve, 100)); // fixed delay, no jitter
    }
  }
}

// Order service: reserves stock for each line, retrying every failure.
export async function reserveStock(orderId: string, sku: string, quantity: number): Promise<void> {
  await withRetry(async () => {
    const response = await fetch("https://inventory.internal/reservations", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ orderId, sku, quantity }),
      signal: AbortSignal.timeout(1_000),
    });
    if (!response.ok) throw new Error(`inventory returned ${response.status}`);
  });
}
```

تغلّف البوابة استدعاءها لخدمة الطلبات بـ`withRetry` نفسها، ويعيد تطبيق الهاتف المحاولة أيضًا. وذات يوم تتباطأ قاعدة بيانات المخزون وتبدأ الحجوزات باستغراق 1.5 ثانية. فتنتهي مهلة كل استدعاء الآن عند ثانية، فينتج كل طلب مستخدم 4 محاولات على خدمة الطلبات، كلٌّ منها يجري 4 محاولات على المخزون: 16 استدعاء مخزون لكل محاولة بوابة، و64 لكل نقرة في التطبيق. وتقفز حركة المخزون أكثر من عشرة أضعاف خلال دقيقة، وتتباطأ قاعدة البيانات أكثر، وينحبس النظام في حالة يكون فيها كل العمل تقريبًا إعادات محاولة لطلبات متروكة. وإصلاح قاعدة البيانات لا يساعد حتى تُصرَّف إعادات المحاولة.

## الحل بعد إعادة الهيكلة

إعادات المحاولة مفيدة؛ وإعادات المحاولة غير المضبوطة هي المشكلة. يطبّق العميل المعاد هيكلته عدة ضوابط معًا:

1. **أعِد المحاولة فقط للأخطاء المرجح أنها عابرة**، ولا تعِدها أبدًا لاستجابات `4xx` غير `408` و`429`.
2. **استخدم [التراجع الأسي مع الارتعاش](../التراجع-الأسي-مع-الارتعاش/)** حتى تنتشر إعادات المحاولة بدلًا من الوصول في موجات.
3. **احترم `Retry-After`** حين يرسله الخادم.
4. **استخدم ميزانية إعادة محاولة** تحد إعادات المحاولة بنسبة من الحركة العادية لكل عميل. وحين تكون التبعية فاشلة على نطاق واسع، تنفد الميزانية ويفشل العميل سريعًا بدلًا من التضخيم.
5. **احترم الموعد النهائي للمستدعي** حتى لا تبدأ إعادة محاولة بعد أن استسلم المستدعي بالفعل (انظر [نشر المواعيد النهائية](../نشر-المواعيد-النهائية/)).
6. **أعِد المحاولة في طبقة واحدة فقط**، وعلّم الاستجابات حتى تعرف الطبقات الأعلى ألا تعيد المحاولة مجددًا.

```typescript
// Token-bucket retry budget: each success earns a fraction of a token; each retry spends one.
export class RetryBudget {
  private tokens: number;

  constructor(private readonly maxTokens = 10, private readonly tokenRatio = 0.1) {
    this.tokens = maxTokens;
  }

  onSuccess(): void {
    this.tokens = Math.min(this.maxTokens, this.tokens + this.tokenRatio);
  }

  tryAcquire(): boolean {
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
}

class HttpError extends Error {
  constructor(public readonly status: number, public readonly retryAfterMs?: number) {
    super(`HTTP ${status}`);
  }
}

const RETRYABLE_STATUS = new Set([408, 429, 502, 503, 504]);

function isRetryable(error: unknown): boolean {
  if (error instanceof HttpError) return RETRYABLE_STATUS.has(error.status);
  return error instanceof TypeError || (error instanceof DOMException && error.name === "TimeoutError");
}

function parseRetryAfter(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return seconds * 1_000;
  const date = Date.parse(header);
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
}

interface RetryOptions {
  maxAttempts: number;
  baseDelayMs: number;
  maxDelayMs: number;
  deadline: number; // epoch milliseconds by which the caller needs an answer
  budget: RetryBudget;
}

export async function callWithRetry<T>(operation: (signal: AbortSignal) => Promise<T>, options: RetryOptions): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const remaining = options.deadline - Date.now();
    if (remaining <= 0) throw new Error("deadline exceeded");
    try {
      const result = await operation(AbortSignal.timeout(remaining));
      options.budget.onSuccess();
      return result;
    } catch (error) {
      if (!isRetryable(error) || attempt >= options.maxAttempts || !options.budget.tryAcquire()) throw error;
      const backoff = Math.min(options.maxDelayMs, options.baseDelayMs * 2 ** (attempt - 1));
      const serverHint = error instanceof HttpError ? error.retryAfterMs : undefined;
      const delay = Math.max(serverHint ?? 0, Math.random() * backoff); // full jitter, never sooner than Retry-After
      if (Date.now() + delay >= options.deadline) throw error;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}
```

تملك خدمة الطلبات الآن سياسة إعادة المحاولة الوحيدة لاستدعاءات المخزون. وتخبر مستدعيها ألا يعيدوا المحاولة بإعادة `503` مع ترويسة `Retry-After`، وتُضبط البوابة والتطبيق على إعادة المحاولة فقط عند إخفاقات الاتصال التي لم تبلغ خدمة الطلبات أبدًا.

```typescript
const inventoryBudget = new RetryBudget(10, 0.1); // retries limited to roughly 10% of successful traffic

export async function reserveStock(orderId: string, sku: string, quantity: number, deadline: number): Promise<void> {
  await callWithRetry(
    async (signal) => {
      const response = await fetch("https://inventory.internal/reservations", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": `${orderId}:${sku}` },
        body: JSON.stringify({ orderId, sku, quantity }),
        signal,
      });
      if (!response.ok) throw new HttpError(response.status, parseRetryAfter(response.headers.get("retry-after")));
    },
    { maxAttempts: 3, baseDelayMs: 100, maxDelayMs: 2_000, deadline, budget: inventoryBudget },
  );
}
```

مع هذه التغييرات أسوأ حالة أثناء التباطؤ نفسه نحو 1.1 استدعاء مخزون لكل طلب مستخدم بدلًا من 64. ويجعل مفتاح عدم التكرار إعادات المحاولة آمنة لاستدعاء ذي آثار جانبية (انظر [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/))، ويمنع الموعد النهائي إعادات محاولة لن يراها المستخدم أبدًا.

للإخفاقات المستدامة، أضف [قاطع الدائرة](../قاطع-الدائرة/) أمام التبعية: تحد ميزانية إعادة المحاولة التضخيم، ويوقف القاطع الاستدعاءات كليًا حتى تنجح المجسّات. وعلى جانب الخادم، يرفض [التخلص من الحمل](../التخلص-من-الحمل/) العمل الزائد بثمن زهيد ومبكرًا، ما يُبقي الخادم سليمًا بما يكفي لإجابة الطلبات التي يقبلها. وميّز بينها بوضوح: [إعادة المحاولة](../إعادة-المحاولة/) النمط على جانب العميل الذي يتعافى من الأعطال الوجيزة؛ وعاصفة إعادة المحاولة ما تصبحه إعادة المحاولة دون ميزانيات، وتراجع، وانضباط في الطبقات؛ وقاطع الدائرة والتخلص من الحمل صماما الأمان على كل جانب.

نصائح تنفيذ إضافية:

- **عُدّ إعادات المحاولة في مقاييسك.** أصدر عدادات منفصلة للمحاولات الأولى وإعادات المحاولة. والنسبة المتصاعدة إنذار مبكر.
- **اختبر بحقن الأعطال.** أبطئ تبعية في بيئة تجهيز وقِس كيف يتغير حجم الطلبات. فإن ارتفع، فلديك عاصفة تنتظر.
- **ضع ارتعاشًا على كل شيء دوري.** حلقات إعادة الاتصال، وتحديثات الذاكرة المؤقتة، والمهام على نمط cron تتزامن أيضًا.
- **اجعل المهل متسقة مع سلسلة الاستدعاء.** يجب أن تكون المهل الداخلية أقصر من الخارجية، وإلا أعادت الطبقة الخارجية محاولة عمل ما زالت الطبقة الداخلية تؤديه.

## متى تستخدمه

قد تكون إعادة المحاولة العدوانية خيارًا مقبولًا مقصودًا في حالات ضيقة:

- **عميل واحد يستدعي خدمة بسعة احتياطية هائلة.** أداة سطر أوامر تعيد محاولة تنزيل بضع مرات لا تستطيع إثقال شبكة توصيل محتوى.
- **إعادات المحاولة مقابل نسخ متماثلة مستقلة.** الطلبات المتحوّطة أو المعادة المرسلة إلى نسخة متماثلة مختلفة، بميزانية صارمة، قد تخفض زمن الاستجابة الطرفي دون تضخيم الحمل على أي خادم منفرد (انظر [الطلبات المتحوّطة](../الطلبات-المتحوّطة/)).
- **إخفاقات إنشاء الاتصال التي لم تبلغ الخادم أبدًا.** إعادة محاولة بحث DNS فاشل أو اتصال مرفوض مرة أو مرتين لا تضيف حملًا يُذكر على الخادم.
- **عملاء يعملون دون اتصال أولًا بالتراجع.** قد يعيد تطبيق هاتف يزامن في الخلفية المحاولة إلى ما لا نهاية، ما دام يتراجع إلى فواصل طويلة ويرتعش.

## متى لا تستخدمه

- **حين يتشارك عملاء كثيرون تبعية واحدة.** تتراكم إعادات محاولاتهم، وترى التبعية المجموع.
- **حين يشير الخطأ إلى إثقال.** كثيرًا ما تعني `503`، و`429`، وانتهاءات المهل «أرسل أقل»، لا «أرسل مجددًا».
- **حين تعيد عدة طبقات المحاولة أصلًا.** اختر طبقة واحدة وأزل البقية.
- **حين لا تكون العملية متساوية القوة.** دون مفتاح عدم تكرار، تنشئ إعادات المحاولة آثارًا جانبية مكررة.
- **حين يكون الموعد النهائي للمستدعي قد مضى.** إعادة محاولة لن ينتظرها أحد هدر خالص.

## أنماط ذات صلة

- [إعادة المحاولة](../إعادة-المحاولة/): النمط المشروع الذي يُفسده هذا النمط المضاد.
- [التراجع الأسي مع الارتعاش](../التراجع-الأسي-مع-الارتعاش/): ينشر إعادات المحاولة عبر الزمن حتى لا يتزامن العملاء.
- [قاطع الدائرة](../قاطع-الدائرة/): يوقف الاستدعاءات كليًا أثناء الإخفاق المستدام، منهيًا العاصفة عند المصدر.
- [التخلص من الحمل](../التخلص-من-الحمل/): حماية على جانب الخادم ترفض العمل الزائد بثمن زهيد.
- [المهلة](../المهلة/): تحد كل محاولة؛ والمهل غير المتطابقة عبر الطبقات محفّز شائع.
- [نشر المواعيد النهائية](../نشر-المواعيد-النهائية/): يمرر ميزانية الوقت المتبقية عبر سلسلة الاستدعاء حتى لا تعيد طبقة المحاولة بعدها.
- [الضغط العكسي](../الضغط-العكسي/): يشير إلى المنتجين بالإبطاء بدلًا من إعادة المحاولة بقوة أكبر.
- [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/): يجعل إعادات محاولة العمليات ذات الآثار الجانبية آمنة.

## المراجع وقراءات إضافية

- Microsoft، «Retry Storm antipattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/retry-storm/>
- Microsoft، «Retry pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/retry>
- Marc Brooker، «Timeouts, retries, and backoff with jitter»، Amazon Builders' Library. <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 22، «Addressing Cascading Failures»، الذي يناقش ميزانيات إعادة المحاولة وحدود إعادة المحاولة لكل طلب. <https://sre.google/sre-book/addressing-cascading-failures/>
- Lexiang Huang وزملاؤه، «Metastable Failures in the Wild»، الندوة السادسة عشرة لـUSENIX حول تصميم أنظمة التشغيل وتنفيذها (OSDI)، 2022. <https://www.usenix.org/conference/osdi22/presentation/huang-lexiang>
- Nathan Bronson وزملاؤه، «Metastable Failures in Distributed Systems»، ورشة Hot Topics in Operating Systems (HotOS)، 2021.
- Michael T. Nygard، *Release It! Design and Deploy Production-Ready Software*، الطبعة الثانية، Pragmatic Bookshelf، 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- R. Fielding وM. Nottingham وJ. Reschke (محررون)، «HTTP Semantics»، RFC 9110، IETF، 2022، الذي يعرّف ترويسة `Retry-After` ورمز الحالة `503`. ويأتي رمز الحالة `429` من RFC 6585. <https://www.rfc-editor.org/rfc/rfc9110>
- Wikipedia، «Thundering herd problem». <https://en.wikipedia.org/wiki/Thundering_herd_problem>
