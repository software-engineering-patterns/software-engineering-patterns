---
title: المزخرف
slug: المزخرف
category: object-oriented-design
kind: pattern
summary: غلّف كائنًا في كائن آخر بالواجهة نفسها يضيف سلوكًا قبل التفويض أو بعده، حتى تُكدَّس المسؤوليات وقت التشغيل دون اشتقاق.
aliases:
  - المزخرف
  - الغلاف
  - Decorator
  - Wrapper
tags:
  - gof
  - structural
  - composition
  - cross-cutting-concerns
related:
  - الوكيل
  - المحوّل
  - المركّب
  - الاستراتيجية
  - سلسلة-المسؤولية
  - المعترض
  - التركيب-بدلًا-من-الوراثة
  - مبدأ-المفتوح-المغلق
---
# المزخرف

## ملخص

يطبّق المزخرف الواجهة نفسها التي يطبّقها الكائن الذي يغلّفه، ويمرّر إليه كل استدعاء، ويضيف شيئًا في طريق الدخول أو الخروج: التسجيل، أو إعادة المحاولة، أو التخزين المؤقت، أو المقاييس، أو التحقق، أو الضغط. ولأن المزخرف يبدو تمامًا مثل الشيء الذي يغلّفه، يمكن تداخل المزخرفات، وتبقى كل طبقة صغيرة وغير مدركة للطبقات الأخرى. وهو الطريقة كائنية التوجه لإضافة مسؤوليات إلى كائن واحد وقت التشغيل بدلًا من إضافتها إلى صنف كامل وقت الترجمة.

## أسماء أخرى

الغلاف (Wrapper)، وهو الاسم البديل الذي يعطيه كتاب Design Patterns. ويشترك في هذا الاسم مع [المحوّل](../المحوّل/)، الذي يُسمّى غلافًا أيضًا، فكن صريحًا في أيهما تقصد. وصياغة `@decorator` في TypeScript وفي Python ميزتان لغويتان بفكرة قريبة (تغليف دالة أو صنف)، لكنهما ليستا الشيء نفسه الذي يصفه هذا النمط.

## الغرض

إلحاق مسؤوليات إضافية بكائن ديناميكيًا. توفّر المزخرفات بديلًا مرنًا للاشتقاق في توسيع الوظائف. وكلمة «ديناميكيًا» مهمة: فأنت تقرر أي الطبقات تنطبق حين تجمّع الكائن، لا حين تصرّح بالصنف.

## المشكلة

تستدعي خدمة إتمام الشراء لديك مزوّد دفع عبر واجهة `PaymentGateway` ذات طريقة واحدة، `charge`. وعلى مدى عام تراكمت المتطلبات. يريد فريق العمليات تسجيل كل عملية تحصيل مع مدتها ونتيجتها. ويريد فريق المالية مقياسًا لكل مزوّد. ويعيد المزوّد أحيانًا الرمز 503 (الخدمة غير متاحة)، فينبغي إعادة محاولة عمليات التحصيل التي تفشل بهذه الطريقة، لكن فقط مع مفتاح عدم تكرار حتى لا يُحصَّل من العميل مرتين أبدًا. ويريد فريق مكافحة الاحتيال أن تمر عمليات التحصيل التي تتجاوز حدًا معيّنًا بفحص إضافي. وفي بيئة التجهيز، ينبغي ألا يصل أي من هذا إلى الشبكة.

كانت المحاولة الأولى بالاشتقاق: `LoggingStripeGateway`، ثم `RetryingLoggingStripeGateway`، ثم الزوج نفسه للمزوّد الثاني. كل تركيبة صنف، وترتيب الهموم مطبوخ في التسلسل الهرمي. ووضعت المحاولة الثانية كل شيء في طريقة واحدة `StripeGateway.charge` محروسة برايات (`if (config.retry)`، `if (config.log)`)، فصار طول الطريقة 200 سطر، واستحال العثور على الشيفرة الخاصة بالمزوّد. وتحتاج اختبارات منطق إعادة المحاولة الآن إلى خادم HTTP مزيّف لأن إعادة المحاولة وHTTP يعيشان في الطريقة نفسها.

تريد أن يكون كل همّ كائنًا صغيرًا قائمًا بذاته يمكنك إضافته أو إزالته أو إعادة ترتيبه لكل بيئة، دون لمس عميل المزوّد ودون صنف لكل تركيبة.

## السياق والقوى المؤثرة

- **المسؤوليات اختيارية وقابلة للتركيب.** يريد الإنتاج التسجيل والمقاييس وإعادة المحاولة؛ ولا تريد الاختبارات أيًّا منها؛ وتريد مهمة الدفعات إعادة المحاولة دون فحص الاحتيال.
- **الترتيب مهم.** التسجيل خارج حلقة إعادة المحاولة يسجّل مدخلًا واحدًا لكل عملية تحصيل؛ والتسجيل داخلها يسجّل مدخلًا لكل محاولة. وتريد أن يكون ذلك الاختيار ظاهرًا وسهل التغيير.
- **ينبغي أن يبقى الكائن الأساسي مركّزًا.** ينبغي أن يعرف عميل المزوّد HTTP وواجهة المزوّد، ولا شيء غير ذلك.
- **الاشتقاق لا يتوسع.** كل همّ اختياري يضاعف عدد الأصناف الفرعية، وتثبّت الوراثة التركيبة وقت الترجمة.
- **ينبغي ألا يلاحظ المستدعون.** يعتمد إتمام الشراء على `PaymentGateway` ولا ينبغي أن يتغير حين تُضاف طبقة.
- **لكل طبقة كلفة.** يضيف كل غلاف إطارًا في المكدس، ومكانًا للبحث فيه عند تصحيح الأخطاء، وربما زمن انتظار.

## الحل

امنح كل مزخرف الواجهة نفسها التي للمكوّن الذي يزخرفه، ومرجعًا إلى ذلك المكوّن. تؤدي كل طريقة في المزخرف عملها الإضافي وتفوّض إلى المكوّن المغلَّف. ويبني العميل المكدس الذي يحتاجه بتغليف مكوّن ملموس في مزخرف، ثم تغليف ذلك في آخر، وهكذا، ثم يمرر الكائن الأبعد إلى الشيفرة التي تحتاج إلى `PaymentGateway`.

المشاركون هم:

- **المكوّن**: الواجهة التي يتشاركها الجميع، مثل `PaymentGateway`.
- **المكوّن الملموس**: الكائن الذي يؤدي العمل الحقيقي، مثل `HttpPaymentGateway`.
- **المزخرف**: كائن يطبّق واجهة المكوّن ويحمل مرجعًا إلى مكوّن آخر. ومن الشائع وجود صنف مزخرف أساسي يمرّر كل طريقة افتراضيًا حين تكون للواجهة عدة طرق.
- **المزخرفات الملموسة**: `LoggingGateway` و`RetryingGateway` و`MetricsGateway`، يضيف كلٌّ منها مسؤولية واحدة.

تعتمد المزخرفات على [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/) وتُبقي المكوّن [مفتوحًا للتوسيع ومغلقًا للتعديل](../مبدأ-المفتوح-المغلق/): توسّع السلوك بإضافة صنف، لا بتحرير عميل المزوّد.

## البنية

```mermaid
classDiagram
    class PaymentGateway {
        <<interface>>
        +charge(request) Promise~ChargeResult~
    }
    class HttpPaymentGateway {
        +charge(request) Promise~ChargeResult~
    }
    class LoggingGateway {
        -inner: PaymentGateway
        +charge(request) Promise~ChargeResult~
    }
    class RetryingGateway {
        -inner: PaymentGateway
        +charge(request) Promise~ChargeResult~
    }
    class MetricsGateway {
        -inner: PaymentGateway
        +charge(request) Promise~ChargeResult~
    }
    PaymentGateway <|.. HttpPaymentGateway
    PaymentGateway <|.. LoggingGateway
    PaymentGateway <|.. RetryingGateway
    PaymentGateway <|.. MetricsGateway
    LoggingGateway o--> PaymentGateway : wraps
    RetryingGateway o--> PaymentGateway : wraps
    MetricsGateway o--> PaymentGateway : wraps
```

كل مزخرف هو `PaymentGateway` ويملك `PaymentGateway` في آن. ووقت التشغيل تشكّل الكائنات سلسلة: `Logging → Metrics → Retrying → Http`. يدخل الاستدعاء من المزخرف الأبعد، وتؤدي كل طبقة دورها وتمرر الاستدعاء إلى الداخل، وتعود النتيجة إلى الخارج عبر الطبقات نفسها بترتيب معكوس.

## مثال

واجهة المكوّن والمكوّن الملموس. يعرف عميل المزوّد واجهته ولا شيء غيرها.

```typescript
interface ChargeRequest {
  orderId: string;
  amountCents: number;
  currency: "USD" | "EUR";
  paymentMethodToken: string;
  idempotencyKey: string;
}

type ChargeResult =
  | { status: "succeeded"; chargeId: string }
  | { status: "declined"; reason: string };

interface PaymentGateway {
  charge(request: ChargeRequest): Promise<ChargeResult>;
}

class TransientPaymentError extends Error {}

class HttpPaymentGateway implements PaymentGateway {
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const res = await fetch(new URL("/v1/charges", this.baseUrl), {
      method: "POST",
      headers: {
        authorization: `Bearer ${this.apiKey}`,
        "content-type": "application/json",
        "idempotency-key": req.idempotencyKey,
      },
      body: JSON.stringify({ amount: req.amountCents, currency: req.currency, source: req.paymentMethodToken }),
      signal: AbortSignal.timeout(5_000),
    });
    if (res.status >= 500 || res.status === 429) throw new TransientPaymentError(`provider returned ${res.status}`);
    const body = (await res.json()) as { id?: string; error?: { message: string } };
    return res.ok && body.id
      ? { status: "succeeded", chargeId: body.id }
      : { status: "declined", reason: body.error?.message ?? "unknown" };
  }
}
```

يؤدي كل مزخرف مهمة واحدة ويفوّض الباقي:

```typescript
interface Logger { info(msg: string, data: object): void; warn(msg: string, data: object): void }
interface Metrics { timing(name: string, ms: number, tags: Record<string, string>): void }

class LoggingGateway implements PaymentGateway {
  constructor(private readonly inner: PaymentGateway, private readonly log: Logger) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const started = performance.now();
    try {
      const result = await this.inner.charge(req);
      this.log.info("charge finished", { orderId: req.orderId, status: result.status, ms: performance.now() - started });
      return result;
    } catch (err) {
      this.log.warn("charge failed", { orderId: req.orderId, error: String(err), ms: performance.now() - started });
      throw err;
    }
  }
}

class MetricsGateway implements PaymentGateway {
  constructor(private readonly inner: PaymentGateway, private readonly metrics: Metrics, private readonly provider: string) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const started = performance.now();
    let outcome = "error";
    try {
      const result = await this.inner.charge(req);
      outcome = result.status;
      return result;
    } finally {
      this.metrics.timing("payments.charge", performance.now() - started, { provider: this.provider, outcome });
    }
  }
}

class RetryingGateway implements PaymentGateway {
  constructor(private readonly inner: PaymentGateway, private readonly attempts = 3, private readonly baseDelayMs = 200) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.inner.charge(req); // same idempotency key on every attempt
      } catch (err) {
        if (!(err instanceof TransientPaymentError) || attempt >= this.attempts) throw err;
        const delay = this.baseDelayMs * 2 ** (attempt - 1) * (0.5 + Math.random());
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
}
```

يحدث التجميع في مكان واحد، لكل بيئة. والترتيب صريح وسهل التغيير:

```typescript
function buildGateway(env: "production" | "test", deps: { log: Logger; metrics: Metrics }): PaymentGateway {
  if (env === "test") {
    return { charge: async (req) => ({ status: "succeeded", chargeId: `test_${req.orderId}` }) };
  }
  const http = new HttpPaymentGateway("https://api.payments.example", "sk_live_from_secret_store");
  // Log once per charge (outside), measure per attempt (inside retry).
  return new LoggingGateway(new RetryingGateway(new MetricsGateway(http, deps.metrics, "acme-pay")), deps.log);
}

const gateway = buildGateway("production", {
  log: { info: (m, d) => console.log(m, d), warn: (m, d) => console.warn(m, d) },
  metrics: { timing: () => {} },
});

const result = await gateway.charge({
  orderId: "ord_8812",
  amountCents: 4_999,
  currency: "USD",
  paymentMethodToken: "pm_card_visa",
  idempotencyKey: crypto.randomUUID(),
});
```

كل مزخرف قابل للاختبار بمفرده مع بوابة داخلية مزيّفة من سطرين: فبوابة مزيّفة ترمي `TransientPaymentError` مرتين ثم تنجح هي كل ما تحتاجه اختبارات إعادة المحاولة. ولا حاجة إلى خادم HTTP.

وللواجهات ذات الدالة الواحدة، يمكن أن يكون المزخرف أيضًا [دالة عليا](https://en.wikipedia.org/wiki/Higher-order_function) تأخذ دالة وتعيد دالة بالتوقيع نفسه:

```typescript
type Charge = PaymentGateway["charge"];

const withTiming = (name: string, fn: Charge): Charge => async (req) => {
  const t = performance.now();
  try { return await fn(req); } finally { console.log(name, Math.round(performance.now() - t), "ms"); }
};
```

## متى تستخدمه

- حين تحتاج إلى إضافة مسؤوليات اختيارية وقابلة للتركيب (التسجيل، والمقاييس، والتخزين المؤقت، وإعادة المحاولة، والتفويض، والتحقق، والضغط، والتشفير) إلى كائنات خلف واجهة.
- حين تحتاج بيئات أو عملاء مختلفون إلى تركيبات مختلفة من الهموم نفسها.
- حين سينتج الاشتقاق صنفًا لكل تركيبة، أو حين يكون الصنف المراد توسيعه مختومًا أو من طرف ثالث أو مولَّدًا.
- حين تريد إبقاء الكائن الأساسي مركّزًا على مجاله ودفع الهموم المستعرضة إلى أصناف منفصلة قابلة للاختبار كلٌّ على حدة.
- حين تريد إضافة سلوك إلى نسخة واحدة دون التأثير في النسخ الأخرى من الصنف نفسه.

## متى لا تستخدمه

- حين يغيّر السلوك المضاف الواجهة (يعيد تسمية الطرق، أو يغيّر الوسائط). فذلك هو [المحوّل](../المحوّل/).
- حين تحتاج إلى التحكم في الوصول إلى كائن، أو إنشائه بتكاسل، أو النيابة عن كائن بعيد، ولا ينبغي للعميل أن يجمّع الطبقات. فذلك هو [الوكيل](../الوكيل/)، الذي له الشكل نفسه لكن بغرض مختلف.
- حين ينطبق الهمّ على كل طلب في خط معالجة إطار العمل (كل طلب HTTP، كل رسالة). فالبرمجيات الوسيطة أو [المعترض](../المعترض/) المسجّل مرة واحدة أبسط من تغليف كل كائن.
- حين تكون الواجهة عريضة (عشرون طريقة) ولا يهتم المزخرف إلا بواحدة. فيجب على كل مزخرف أن يمرر كل الطرق الأخرى، وهذا ممل وعرضة للخطأ؛ ضيّق الواجهة أولًا.
- حين يعتمد المستدعون على هوية الكائن أو على النوع الملموس (`instanceof HttpPaymentGateway`). فالغلاف يكسر كليهما.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُضاف المسؤوليات وتُركَّب وقت التشغيل، لكل نسخة | كائنات صغيرة كثيرة؛ والمكدس أصعب رؤيةً من صنف واحد |
| كل همّ صغير ومركّز وقابل لاختبار الوحدة | ترتيب التغليف يغيّر السلوك، والترتيبات الخاطئة أخطاء خفية |
| يبقى المكوّن الأساسي دون مساس | تفقد الكائنات المغلّفة هويتها ونوعها الملموس |
| يتجنب انفجار الأصناف الفرعية الناتج عن التركيبات | يجب تمرير كل طريقة في الواجهة العريضة |
| الواجهة نفسها، فلا يتغير المستدعون | تُظهر آثار المكدس ومصححات الأخطاء طبقات من التفويض |

التوتر المحوري بين قابلية التركيب والوضوح. تتيح لك المزخرفات مزج الهموم بحرية، لكن سلوك الاستدعاء صار يعتمد على قرار تجميع اتُّخذ في مكان آخر. أبقِ ذلك التجميع في دالة واحدة لكل بيئة، وسمِّ المزخرفات بالمسؤولية الواحدة التي تضيفها، واختبر المكدس المركّب مرة واحدة على الأقل، لأن الترتيب (مثلًا، هل يقع التخزين المؤقت داخل التفويض أم خارجه) قد يكون الفرق بين الصحيح وغير الآمن.

## ملاحظات التنفيذ

- **أبقِ المزخرفات شفافة.** ينبغي أن يحترم المزخرف عقد المكوّن. فإن ابتلع الأخطاء أو غيّر نوع النتيجة، فسيُفاجأ المستدعون. اجعل هذا السلوك صريحًا في الواجهة بدلًا من ذلك.
- **فكّر في الترتيب جيدًا.** إعادة المحاولة داخل [قاطع الدائرة](../قاطع-الدائرة/) تعدّ إخفاقًا واحدًا لكل استدعاء؛ وإعادة المحاولة خارجه تعدّ إخفاقًا لكل محاولة. والتخزين المؤقت خارج التفويض قد يقدّم بيانات مستخدم لمستخدم آخر. اكتب الترتيب المقصود بجوار شيفرة التجميع.
- **مرّر كل شيء.** مع الواجهات متعددة الطرق، اكتب صنفًا أساسيًا يمرر كل طريقة إلى `inner`، ودع المزخرفات الملموسة تعيد تعريف ما تغيّره فقط. ولن تنبّه TypeScript إلى طريقة ناقصة إلا إذا كان الصنف `implements` الواجهة.
- **إعادة المحاولة تحتاج إلى عدم التكرار.** يجب ألا يغلّف مزخرف إعادة المحاولة إلا العمليات الآمنة للتكرار، أو أن يحمل مفتاح عدم تكرار، كما في المثال. انظر [إعادة المحاولة](../إعادة-المحاولة/).
- **لا تخلطه بمزخرفات اللغة.** تدعم TypeScript 5.0 مزخرفات ECMAScript القياسية (`@logged` على صنف أو طريقة)، وهي نقاط ارتكاز للبرمجة الوصفية تُطبَّق وقت التعريف. ويمكنها تطبيق هذا النمط على صنف كامل، لكن النمط نفسه يتعلق بتغليف الكائنات وقت التشغيل.
- **استخدم حاوية حقن التبعية لديك.** تستطيع حاويات كثيرة لحقن التبعية تسجيل مزخرفات حول خدمة، ما يُبقي التجميع تصريحيًا.
- **ميّزه عن الاستراتيجية.** يعبّر كتاب Design Patterns عن ذلك بدقة: المزخرف يغيّر جلد الكائن، بينما تغيّر [الاستراتيجية](../الاستراتيجية/) أحشاءه.

## استخدامات معروفة

- إدخال وإخراج Java: تغلّف `BufferedInputStream` و`DataInputStream` و`GZIPInputStream` أي `InputStream` وتضيف التخزين المؤقت أو القراءة المحددة الأنواع أو فك الضغط.
- تدفقات .NET: تغلّف `BufferedStream` و`GZipStream` و`CryptoStream` تدفق `Stream` آخر.
- تُبنى خطوط معالجة `HttpClient` في .NET من نسخ `DelegatingHandler`، يغلّف كلٌّ منها معالجًا داخليًا ليضيف إعادة المحاولة أو التسجيل أو المصادقة.
- تُستخدم صياغة مزخرفات الدوال في Python (PEP 318) على نطاق واسع للأغلفة مثل `functools.lru_cache`، التي تضيف الحفظ المؤقت للنتائج إلى دالة دون تغيير توقيعها.
- أمثلة كتاب Design Patterns: الحدود وأشرطة التمرير المضافة إلى المكوّنات المرئية في مجموعتي أدوات InterViews وET++.

## أنماط ذات صلة

- [الوكيل](../الوكيل/): البنية نفسها، والغرض مختلف؛ يتحكم الوكيل في الوصول إلى موضوعه ويديره عادةً، بينما تضيف المزخرفات مسؤوليات ويكدّسها العميل.
- [المحوّل](../المحوّل/): يغيّر واجهة الكائن؛ أما المزخرف فيحتفظ بالواجهة ويغيّر السلوك.
- [المركّب](../المركّب/): المزخرف كالمركّب ذي الابن الواحد بالضبط، يُستخدم لإضافة سلوك لا للتجميع.
- [الاستراتيجية](../الاستراتيجية/): تغيّر الكائن من الداخل باستبدال جزء منه؛ أما المزخرف فيغيّره من الخارج بتغليفه.
- [سلسلة المسؤولية](../سلسلة-المسؤولية/): سلسلة من الكائنات تمرر الاستدعاء أيضًا، لكن كل حلقة قد تعالج الطلب وتتوقف؛ أما المزخرفات فتفوّض دائمًا.
- [المعترض](../المعترض/): نقاط ارتكاز على مستوى إطار العمل تطبّق سلوكًا مستعرضًا على كائنات كثيرة، وكثيرًا ما تُبنى على مزخرفات أو وكلاء.
- [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/): المبدأ الذي يجعل المزخرفات مفضّلة على تركيبات الأصناف الفرعية.
- [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/): توسّع المزخرفات السلوك دون تعديل الصنف المزخرَف.

## المراجع وقراءات إضافية

- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. المدخل الأصلي للمزخرف في الفهرس.
- Eric Freeman وElisabeth Robson، *Head First Design Patterns*، الطبعة الثانية، O'Reilly Media، 2020. يستخدم الفصل الثالث إضافات المشروبات وإدخال وإخراج Java لشرح المزخرفات.
- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. انظر «Move Embellishment to Decorator».
- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. البند 18، «Favor composition over inheritance»، يبني صنف غلاف مُمرِّرًا.
- PEP 318، «Decorators for Functions and Methods». <https://peps.python.org/pep-0318/>
- TypeScript Handbook، «Decorators». <https://www.typescriptlang.org/docs/handbook/decorators.html>
- Refactoring.Guru، «Decorator». <https://refactoring.guru/design-patterns/decorator>
- ويكيبيديا، «Decorator pattern». <https://en.wikipedia.org/wiki/Decorator_pattern>
