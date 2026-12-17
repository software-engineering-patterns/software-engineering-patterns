---
title: إعادة المحاولة
slug: إعادة-المحاولة
category: resilience
kind: pattern
summary: حين يخفق استدعاء لسبب يُرجَّح أن يزول، حاول مجددًا عددًا محدودًا من المرات، مع تأخير، وفقط إن كان تكراره آمنًا.
aliases:
  - إعادة المحاولة
  - إعادة المحاولة مع التراجع
  - إعادة المحاولة التلقائية
  - Retry
  - Retry with backoff
  - Automatic retry
tags:
  - fault-tolerance
  - distributed-systems
  - transient-faults
related:
  - التراجع-الأسي-مع-الارتعاش
  - المهلة
  - قاطع-الدائرة
  - مفتاح-عدم-التكرار
  - عاصفة-إعادة-المحاولة
  - الطلبات-المتحوّطة
  - البديل-الاحتياطي
  - نشر-المواعيد-النهائية
---
# إعادة المحاولة

## ملخص

تعيد إعادة المحاولة إصدار عملية أخفقت بعطل عابر، مراهنةً على أن المحاولة التالية ستنجح. وتقرر سياسة إعادة المحاولة الجيدة أي الإخفاقات تستحق التكرار، وكم محاولة تُجرى، وكم يُنتظر بينها، ومتى يُستسلم. وإن أُحسن تنفيذها، تُخفي العثرات القصيرة التي يعرفها كل نظام موزع؛ وإن أُسيء، تحوّل انقطاعًا صغيرًا إلى كبير.

## أسماء أخرى

إعادة المحاولة مع التراجع (Retry with backoff)، وإعادة المحاولة التلقائية (automatic retry). وتسمي مكتبات عملاء كثيرة التهيئة «سياسة إعادة المحاولة» أو «استراتيجية إعادة المحاولة».

## الغرض

تمكين التطبيق من النجاة من الإخفاقات قصيرة العمر في الاستدعاءات البعيدة (اتصالات مقطوعة، وعدم إتاحة قصير، وخنق لحظي) دون إظهارها للمستخدمين، مع إبقاء الحمل والتأخير الإضافيين اللذين تضيفهما إعادات المحاولة تحت سيطرة حازمة.

## المشكلة

تكتب خدمة طلباتك كل طلب جديد في قاعدة بيانات مُدارة ثم تنشر حدث «وُضع الطلب» إلى وسيط رسائل. وفي أغلب الأيام ينجح هذا. لكن بضع مرات في الساعة يخفق استدعاء: يعيد موازن الحمل أمام الوسيط تدوير اتصال، أو تتحول قاعدة البيانات احتياطيًا إلى نسخة متماثلة وترفض الاتصالات لثانيتين، أو يجيب الوسيط `503 Service Unavailable` بينما يعيد موازنة الأقسام. ويدوم كل إخفاق أقل من بضع ثوانٍ، واستدعاء مطابق بعد لحظة سينجح.

بلا إعادات محاولة، تصبح كل واحدة من تلك العثرات عملية دفع مخفقة وتذكرة دعم. والإصلاح البديهي حلقة تحاول مجددًا. لكن الحلقة الساذجة لها مشكلاتها. فهي تعيد محاولة `400 Bad Request` ستخفق إلى الأبد. وتعيد المحاولة فورًا، فتهبط في نافذة التحويل الاحتياطي ذات الثانيتين نفسها ثلاث مرات متتالية. وتعيد محاولة تحصيل دفعة نجح فعلًا على الخادم قبل ضياع الاستجابة، فتحاسب العميل مرتين. وحين يتعطل الوسيط فعلًا، تعيد كل نسخة من كل خدمة المحاولة دفعة واحدة، مضاعفةً الحركة التي تضرب نظامًا متعثرًا أصلًا.

فالمشكلة كيف تكرر الاستدعاءات المخفقة حين يساعد تكرارها، وحينها فقط.

## السياق والقوى المؤثرة

- **أغلب الإخفاقات البعيدة عابرة.** إعادات ضبط الاتصال، وانتخابات القادة، والتحويلات الاحتياطية، واستجابات الخنق تزول عادةً خلال ملّي ثوانٍ إلى ثوانٍ.
- **بعض الإخفاقات دائمة.** أخطاء التحقق، وإخفاقات التفويض، و«غير موجود» لن تنجح أبدًا عند إعادة المحاولة.
- **بعض الإخفاقات ملتبسة.** المهلة أو الاتصال المقطوع لا يخبرك إن كان الخادم أدى العملية. وتكرارها آمن فقط إن كانت العملية [متساوية القوى](https://en.wikipedia.org/wiki/Idempotence).
- **تضاعف إعادات المحاولة الحمل.** إن أعادت كل طبقة من ثلاث المحاولة ثلاث مرات، قد يصبح طلب مستخدم واحد 27 استدعاءً للطبقة السفلى.
- **للمستخدمين ميزانية تأخير.** إعادة المحاولة 90 ثانية على طلب يتخلى عنه المستخدم بعد 5 لا تساعد أحدًا.
- **تتصادم إعادات المحاولة المتزامنة.** العملاء الذين أخفقوا معًا ويعيدون المحاولة بالجدول نفسه يخفقون معًا مجددًا.

## الحل

غلّف الاستدعاء البعيد بسياسة إعادة محاولة تجيب صراحةً عن أربعة أسئلة:

1. **هل هذا الإخفاق قابل لإعادة المحاولة؟** صنّف النتائج. أخطاء الاتصال، والمهل على الاستدعاءات متساوية القوى، و`408`، و`429 Too Many Requests`، و`502`، و`503`، و`504` عادةً كذلك. واستجابات `4xx` الأخرى ليست كذلك.
2. **هل هذه العملية آمنة للتكرار؟** القراءات والكتابات متساوية القوى طبيعيًا (`PUT` لمورد كامل، و`DELETE`) آمنة. والكتابات غير متساوية القوى آمنة فقط مع [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/) يحترمه الخادم.
3. **كم يُنتظر؟** استخدم تأخيرًا ينمو بين المحاولات، عادةً [التراجع الأسي مع الارتعاش](../التراجع-الأسي-مع-الارتعاش/). واحترم ترويسة `Retry-After` التي يقدمها الخادم حين توجد.
4. **متى يُتوقف؟** حدّ كلًّا من عدد المحاولات والزمن الكلي المنقضي، واحترم الموعد النهائي للمستدعي والإلغاء.

المشاركون:

- **المستدعي**: الشيفرة التي تحتاج النتيجة.
- **سياسة إعادة المحاولة**: المصنّف، وحد المحاولات، وجدول التأخير، والميزانية الكلية.
- **العملية**: الاستدعاء البعيد، مثاليًا بـ[المهلة](../المهلة/) خاصة به لكل محاولة.
- **الساعة والمُنيم**: قابلان للحقن حتى لا تنتظر الاختبارات فعلًا.

تنتمي إعادة المحاولة إلى طبقة واحدة من المكدس، عادةً الأقرب إلى الطلب الموجّه للمستخدم الذي لا يزال يرى الميزانية كاملة، أو الأقرب إلى الاعتمادية المخفقة إن كانت مكتبة العميل تعيد المحاولة أصلًا. اختر واحدة وأوقف إعادات المحاولة في غيرها.

## البنية

```mermaid
sequenceDiagram
    participant C as Caller
    participant P as Retry policy
    participant S as Remote service
    C->>P: execute(operation)
    P->>S: attempt 1
    S-->>P: 503 Service Unavailable
    P->>P: retryable? budget left? wait with backoff
    P->>S: attempt 2
    S-->>P: connection reset
    P->>P: retryable? budget left? wait longer
    P->>S: attempt 3
    S-->>P: 200 OK
    P-->>C: result
```

يسلّم المستدعي العملية إلى السياسة ويتلقى إما نتيجة أو آخر خطأ. وبين المحاولات تطرح السياسة سؤالين: هل يستحق هذا الخطأ إعادة المحاولة، وهل تبقى ميزانية (محاولات، وزمن منقضٍ، وموعد المستدعي النهائي)؟ فإن كانت أي إجابة لا، تتوقف السياسة وتعيد رمي الخطأ. وإلا فتنام لتأخير متنامٍ عشوائي وتحاول مجددًا.

## مثال

تصنّف هذه السياسة الأخطاء، وتحترم `Retry-After`، وتستخدم تراجعًا أسيًا محدودًا بارتعاش كامل، وتفرض حد محاولات وميزانية زمن منقضٍ معًا، وتتوقف حين تنطلق `AbortSignal` لدى المستدعي.

```typescript
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly retryAfterMs?: number,
  ) {
    super(`HTTP ${status}`);
    this.name = "HttpError";
  }
}

export interface RetryOptions {
  maxAttempts: number;     // including the first attempt
  baseDelayMs: number;
  maxDelayMs: number;
  totalBudgetMs: number;   // give up once this much time has passed
  isRetryable?: (error: unknown) => boolean;
  onRetry?: (attempt: number, delayMs: number, error: unknown) => void;
  signal?: AbortSignal;
  now?: () => number;
  random?: () => number;
}

const RETRYABLE_STATUS = new Set([408, 429, 502, 503, 504]);

export function defaultIsRetryable(error: unknown): boolean {
  if (error instanceof HttpError) return RETRYABLE_STATUS.has(error.status);
  if (error instanceof DOMException && error.name === "TimeoutError") return true;
  return error instanceof TypeError; // fetch reports network failures as TypeError
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export async function withRetry<T>(
  operation: (attempt: number) => Promise<T>,
  options: RetryOptions,
): Promise<T> {
  const now = options.now ?? Date.now;
  const random = options.random ?? Math.random;
  const isRetryable = options.isRetryable ?? defaultIsRetryable;
  const startedAt = now();

  for (let attempt = 1; ; attempt++) {
    options.signal?.throwIfAborted();
    try {
      return await operation(attempt);
    } catch (error) {
      if (attempt >= options.maxAttempts || !isRetryable(error)) throw error;

      const ceiling = Math.min(options.maxDelayMs, options.baseDelayMs * 2 ** (attempt - 1));
      let delayMs = Math.floor(random() * ceiling); // full jitter
      if (error instanceof HttpError && error.retryAfterMs !== undefined) {
        delayMs = Math.max(delayMs, error.retryAfterMs);
      }
      if (now() - startedAt + delayMs > options.totalBudgetMs) throw error;

      options.onRetry?.(attempt, delayMs, error);
      await sleep(delayMs, options.signal);
    }
  }
}
```

الآن تستخدمها خدمة الطلبات لنشر حدث. ويحمل النشر مفتاح عدم تكرار مشتقًا من الطلب، فلا تستطيع إعادة محاولة بعد إخفاق ملتبس إنتاج حدث مكرر.

```typescript
interface OrderPlaced {
  orderId: string;
  customerId: string;
  totalCents: number;
}

function parseRetryAfter(header: string | null): number | undefined {
  if (header === null) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return seconds * 1000;
  const date = Date.parse(header);
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
}

export async function publishOrderPlaced(event: OrderPlaced, signal: AbortSignal): Promise<void> {
  await withRetry(
    async () => {
      const response = await fetch("https://events.internal.example.com/v1/topics/orders", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "idempotency-key": `order-placed-${event.orderId}`,
        },
        body: JSON.stringify(event),
        signal: AbortSignal.any([signal, AbortSignal.timeout(1_500)]),
      });
      if (!response.ok) {
        throw new HttpError(response.status, parseRetryAfter(response.headers.get("retry-after")));
      }
    },
    {
      maxAttempts: 4,
      baseDelayMs: 100,
      maxDelayMs: 2_000,
      totalBudgetMs: 5_000,
      signal,
      onRetry: (attempt, delayMs, error) =>
        console.warn(`publish retry ${attempt} in ${delayMs} ms`, { orderId: event.orderId, error }),
    },
  );
}
```

بضعة أشياء تؤدي عملًا حقيقيًا هنا. لكل محاولة مهلتها البالغة 1.5 ثانية، مجموعة مع إشارة المستدعي، فلا تستطيع محاولة معلّقة واحدة التهام الميزانية كلها. ويرفض فحص `totalBudgetMs` بدء نوم سيتجاوز الميزانية. وتسجل `onRetry` كل إعادة محاولة، لأن معدل إعادة محاولة متصاعدًا كثيرًا ما يكون أول عَرَض مرئي لاعتمادية في ورطة.

## متى تستخدمه

- للاستدعاءات إلى خدمات بعيدة، أو قواعد بيانات، أو طوابير، أو واجهات برمجية سحابية توثق أنماط إخفاق عابرة (تحويلات احتياطية، وخنق، ونشرات متدحرجة).
- للعمليات متساوية القوى، أو غير متساوية القوى المحمية بمفتاح عدم تكرار أو فحص إزالة تكرار في جانب الخادم.
- للعمل في الخلفية والدفعات حيث تكلف بضع ثوانٍ من التأخير الإضافي قليلًا وتكلف مهمة مخفقة كثيرًا.
- للاستجابات التي تدعو صراحةً إلى إعادة المحاولة، مثل `429` أو `503` مع ترويسة `Retry-After`.
- لإنشاء الاتصال، حيث كثيرًا ما يهبط اتصال جديد على مضيف سليم.

## متى لا تستخدمه

- للأخطاء التي لن تتغير بالتكرار: إخفاقات التحقق، و`401`، و`403`، و`404`، وتعارضات `409` التي تحتاج إنسانًا أو طلبًا مختلفًا.
- للعمليات غير متساوية القوى بلا إزالة تكرار، مثل «ألحق قيدًا بدفتر الأستاذ» أو «أرسل بريدًا»، حيث التكرار أسوأ من الإخفاق.
- حين تعيد طبقة أدنى المحاولة أصلًا. فإعادات المحاولة المكدسة تتضاعف؛ أوقف إحداها.
- حين تكون الاعتمادية معطلة بوضوح لفترة مستمرة. دع [قاطع الدائرة](../قاطع-الدائرة/) يخفق سريعًا بدلًا من ذلك.
- للطلبات التفاعلية التي استُنفدت ميزانية تأخيرها أصلًا. أرجع خطأً أو استخدم [البديل الاحتياطي](../البديل-الاحتياطي/).
- إصلاحًا لعلة حتمية أو مشكلة سعة. فإعادة محاولة خدمة مثقلة لا تزيدها إلا ثقلًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُخفي الأعطال العابرة التي كانت ستصل إلى المستخدمين | تضيف تأخيرًا لكل طلب أخفق ثم أُعيدت محاولته |
| رخيصة الإضافة، خصوصًا عبر مكتبة | تضاعف الحمل على اعتمادية متعثرة |
| تحسّن معدلات النجاح للعمل في الخلفية والدفعات | تخاطر بآثار جانبية مكررة على العمليات غير متساوية القوى |
| تعمل مع تلميحات الخادم مثل `Retry-After` | قد تُخفي مشكلات حقيقية ما لم تُقس إعادات المحاولة |
| تتركب مع المهل، والقواطع، والتراجع | تتضخم إعادات المحاولة المكدسة عبر الطبقات أسيًا |

التوتر المحوري بين المثابرة وضبط النفس. كل إعادة محاولة ترفع فرصة نجاح هذا الطلب، وكل إعادة محاولة تضيف حملًا في اللحظة بالضبط التي تكون فيها الاعتمادية أقل قدرة على استيعابه. وحين تكون الإخفاقات نادرة ومستقلة، تكون إعادات المحاولة شبه مجانية وفعالة جدًا. وحين تكون الإخفاقات مترابطة (انقطاع حقيقي)، تصبح إعادات المحاولة من آلاف العملاء [عاصفة إعادة المحاولة](../عاصفة-إعادة-المحاولة/). وتحسم السياسات الجيدة هذا بإعادة المحاولة قليلًا، والتراجع سريعًا، وحدّ حركة إعادة المحاولة الكلية، وتسليم الإخفاقات المستمرة إلى قاطع دائرة.

## ملاحظات التنفيذ

- **استخدم ميزانية إعادة محاولة.** بجانب حدود المحاولات لكل طلب، حُدّ إعادات المحاولة كنسبة من الحركة الكلية (مثلًا، لا يجوز أن تضيف إعادات المحاولة أكثر من 10 بالمئة إلى حجم الطلبات). وتستخدم بعض شبكات الخدمات وحزم تطوير البرمجيات (SDKs) من Amazon Web Services (AWS) دلو رموز لهذا، فتتوقف إعادات المحاولة تلقائيًا حين تخفق أغلب الاستدعاءات.
- **أعد المحاولة في طبقة واحدة.** في سلسلة خدمات، أعد المحاولة عند الحافة أو عند عميل الاعتمادية، لا عندهما كليهما. ومرّر الموعد النهائي المتبقي إلى الأسفل بـ[نشر المواعيد النهائية](../نشر-المواعيد-النهائية/) حتى لا تعيد الطبقات الداخلية المحاولة بعده.
- **اجعل العملية متساوية القوى أولًا.** إعادات المحاولة بلا تساوي قوى مولّد آثار جانبية مكررة. ولّد المفتاح مرة واحدة، قبل المحاولة الأولى، وأعد استخدامه لكل محاولة.
- **ميّز المهل على القراءات والكتابات.** القراءة التي انتهت مهلتها آمنة دائمًا لإعادة المحاولة. والكتابة التي انتهت مهلتها آمنة فقط مع إزالة التكرار.
- **لا تعد المحاولة داخل معاملة أنت على وشك التراجع عنها.** أعد محاولة وحدة العمل كاملة، لا عبارة في منتصفها.
- **سجّل إعادات المحاولة وعُدّها.** أصدر مقياسًا لكل رقم محاولة. والنظام السليم يُظهر كل النجاحات تقريبًا في المحاولة 1.
- **اختبر بحقن الأعطال.** احقن `503`، وإعادات ضبط الاتصال، والاستجابات البطيئة في الاختبارات، واستخدم ساعة ومصدر عشوائية قابلين للحقن حتى تعمل الاختبارات فورًا وبشكل حتمي.
- **تنويع: التحوّط.** بدلًا من انتظار إخفاق، ترسل [الطلبات المتحوّطة](../الطلبات-المتحوّطة/) نسخة ثانية بعد تأخير قصير وتأخذ أي إجابة تصل أولًا. وهذا يقايض حملًا إضافيًا بتأخير ذيل أقل.

## استخدامات معروفة

- تنفذ حزم تطوير AWS وضعي إعادة المحاولة القياسي والتكيفي بتراجع أسي، وارتعاش، وحصة إعادة محاولة في جانب العميل.
- تتبع مكتبات عملاء Google Cloud استراتيجية إعادة محاولة موثقة لـCloud Storage وخدمات أخرى.
- يوفر Polly (.NET) وResilience4j (Java) استراتيجيات إعادة محاولة قابلة للتهيئة.
- يدعم gRPC سياسات إعادة المحاولة المعلنة في تهيئة الخدمة، مع خنق إعادة المحاولة لحد الحمل.
- تعيد شبكات الخدمات مثل Istio وLinkerd محاولة الطلبات المخفقة عند الوكيل، ويستخدم Linkerd ميزانيات إعادة المحاولة.

## أنماط ذات صلة

- [التراجع الأسي مع الارتعاش](../التراجع-الأسي-مع-الارتعاش/): جدول التأخير الذي ينبغي أن تستخدمه أغلب سياسات إعادة المحاولة.
- [المهلة](../المهلة/): تحد كل محاولة حتى تحدث إعادات المحاولة أصلًا.
- [قاطع الدائرة](../قاطع-الدائرة/): يوقف إعادة المحاولة حين يكون العطل مستمرًا لا عابرًا.
- [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/): يجعل العمليات غير متساوية القوى آمنة للتكرار.
- [عاصفة إعادة المحاولة](../عاصفة-إعادة-المحاولة/): النمط المضاد الذي تنتجه إعادات المحاولة غير المضبوطة.
- [الطلبات المتحوّطة](../الطلبات-المتحوّطة/): قريب استباقي يرسل نسخة مكررة قبل إخفاق المحاولة الأولى.
- [البديل الاحتياطي](../البديل-الاحتياطي/): ما تفعله حين تنفد إعادات المحاولة.
- [نشر المواعيد النهائية](../نشر-المواعيد-النهائية/): يُبقي إعادات المحاولة داخل ميزانية الزمن الكلية للمستدعي.

## المراجع وقراءات إضافية

- Michael T. Nygard، *Release It! Design and Deploy Production-Ready Software*، الطبعة الثانية، Pragmatic Bookshelf، 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Microsoft، «Retry pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/retry>
- Microsoft، «Transient fault handling»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/transient-faults>
- Microsoft، «Retry Storm antipattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/retry-storm/>
- Marc Brooker، «Timeouts, retries, and backoff with jitter»، Amazon Builders' Library. <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 22، «Addressing Cascading Failures». <https://sre.google/sre-book/addressing-cascading-failures/>
- AWS، «Retry behavior»، AWS SDKs and Tools Reference Guide. <https://docs.aws.amazon.com/sdkref/latest/guide/feature-retry-behavior.html>
- gRPC، دليل «Retry». <https://grpc.io/docs/guides/retry/>
- توثيق Polly، «Retry resilience strategy». <https://www.pollydocs.org/strategies/retry.html>
- Brandur Leach، «Designing robust and predictable APIs with idempotency»، مدونة Stripe، 2017. <https://stripe.com/blog/idempotency>
