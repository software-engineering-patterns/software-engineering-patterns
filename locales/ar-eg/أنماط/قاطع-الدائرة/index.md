---
title: قاطع الدائرة
slug: قاطع-الدائرة
category: resilience
kind: pattern
summary: توقف عن استدعاء اعتمادية مخفقة لفترة، وأخفق سريعًا بدلًا من ذلك، وتحسّس بحذر قبل الوثوق بها مجددًا.
aliases:
  - قاطع الدائرة
  - القاطع
  - Circuit Breaker
  - Breaker
tags:
  - fault-tolerance
  - distributed-systems
  - microservices
  - stability
related:
  - إعادة-المحاولة
  - المهلة
  - الحاجز-المانع
  - البديل-الاحتياطي
  - التراجع-الأسي-مع-الارتعاش
  - مراقبة-نقطة-نهاية-الصحة
  - التخلص-من-الحمل
---
# قاطع الدائرة

## ملخص

يغلّف قاطع الدائرة الاستدعاءات إلى اعتمادية بعيدة ويراقب إخفاقها. وحين تتجاوز الإخفاقات عتبة، «ينفتح» القاطع ويرفض الاستدعاءات التالية فورًا، دون لمس الاعتمادية. وبعد فترة تهدئة يسمح بمرور بضعة استدعاءات تجريبية، ولا ينغلق مجددًا إلا حين تنجح تلك. والنتيجة أن خدمة مريضة واحدة تكف عن جر كل مستدعٍ إلى الأسفل معها.

## أسماء أخرى

القاطع (Breaker). وتسمي بعض المكتبات الآلية كلها «صهيرًا» (fuse)، مع أن الصهير أحادي الاستخدام والقاطع يعيد ضبط نفسه.

## الغرض

منع اعتمادية مخفقة أو بطيئة من استنزاف موارد المستدعي، وإعطاء الاعتمادية مجالًا للتعافي، وتحويل الإخفاقات البطيئة المكلفة إلى إخفاقات سريعة رخيصة وصريحة يستطيع المستدعي معالجتها.

## المشكلة

تخيّل خدمة دفع تستدعي مزوّد مدفوعات عبر HTTP. ذات ظهيرة يبدأ المزوّد يستغرق 30 ثانية للإجابة، ثم تنتهي مهلته. فكل طلب دفع يحمل الآن اتصالًا، وخيطًا أو خانة في حلقة الأحداث، وقطعة من الذاكرة لمدة 30 ثانية قبل أن يخفق. وتتكدس الطلبات خلفه. يفرغ مجمع الاتصالات، وتكف خدمة الدفع عن الإجابة على فحوص الصحة، ويعلّمها موازن الحمل غير سليمة، وتبدأ صفحات المنتجات التي تستدعي الدفع لملخص العربة بالتعليق أيضًا.

لم يكن شيء في شيفرة الدفع معطوبًا. أصبحت اعتمادية بعيدة بطيئة، ولأن كل مستدعٍ ظل ينتظر ويعيد المحاولة بأدب، انتشر البطء إلى الخارج. وهذا [إخفاق متتالٍ](https://en.wikipedia.org/wiki/Cascading_failure): عطل في مكوّن واحد يُثقل جيرانه، فيخفقون ويُثقلون جيرانهم.

ملاحظتان تجعلان الإصلاح ممكنًا. أولًا، حين تكون اعتمادية قد أخفقت في آخر 50 استدعاءً متتاليًا، فسيخفق الاستدعاء الـ51 على الأرجح أيضًا، فإجراؤه هدر خالص. ثانيًا، الاعتمادية أرجح للتعافي إن كفّ مستدعوها عن الطرق عليها.

## السياق والقوى المؤثرة

- **تخفق الاستدعاءات البعيدة بشكل مختلف عن المحلية.** قد تعلق، أو تنتهي مهلتها، أو تُرجع أخطاء، أو تنجح ببطء. والدالة المحلية لا تتركك أبدًا تنتظر 30 ثانية بلا طائل.
- **الانتظار مكلف.** كل استدعاء محجوب يحمل موارد: مقابس، وخانات مجمع، وذاكرة، وصبر المستخدم.
- **تضاعف إعادات المحاولة الحمل.** إعادة محاولة خدمة متعثرة هي الرد الصحيح على تقطع عابر والخاطئ على انقطاع مستمر.
- **لا تزال تريد عودة الاعتمادية.** القطع الدائم سهل؛ ومعرفة متى تحاول مجددًا هي الجزء الصعب.
- **يحتاج المستدعون إشارة واضحة.** «مزوّد المدفوعات معطل، استخدم البديل» أنفع بكثير من مهلة عامة بعد 30 ثانية.
- **تؤذي الإيجابيات الزائفة.** القاطع الذي ينطلق عند خطأ واحد، أو عند أخطاء سببها مدخلات سيئة، يرفض حركة سليمة.

## الحل

ضع وكيلًا ذا حالة أمام الاعتمادية. والوكيل [آلة حالات منتهية](https://en.wikipedia.org/wiki/Finite-state_machine) صغيرة بثلاث حالات:

- **مغلق.** تشغيل عادي. تمر الاستدعاءات. ويسجل القاطع النجاحات والإخفاقات على نافذة حديثة. وحين يتجاوز معدل الإخفاق (أو عدده) عتبة، ينتقل إلى مفتوح.
- **مفتوح.** تخفق الاستدعاءات فورًا بخطأ «الدائرة مفتوحة» مميز، دون الاتصال بالاعتمادية. وبعد فترة تهدئة مهيأة، ينتقل القاطع إلى نصف مفتوح.
- **نصف مفتوح.** يسمح القاطع بمرور عدد محدود من الاستدعاءات التجريبية. فإن نجحت، يعيد ضبط عدّاداته وينتقل إلى مغلق. وإن أخفق أيٌّ منها، يعود مباشرة إلى مفتوح ويعيد بدء التهدئة.

المشاركون:

- **العميل**: الشيفرة التي تريد استدعاء الاعتمادية.
- **قاطع الدائرة**: يحمل الحالة، وإحصاءات الإخفاق، والتهيئة (العتبة، والنافذة، والتهدئة، وعدد التجارب).
- **العملية المحمية**: الاستدعاء البعيد، مغلّف عادةً أصلًا بـ[المهلة](../المهلة/).
- **مصنّف الإخفاقات**: يقرر أي النتائج تُحسب إخفاقات. `503 Service Unavailable` تُحسب؛ و`400 Bad Request` الناتجة عن مدخلات المستدعي السيئة ينبغي عادةً ألا تُحسب.

لا يجعل القاطع الاعتمادية تعمل. بل يغيّر ما يكلفه الإخفاق: بدلًا من بطيء ومتعطش للموارد، يصبح الإخفاق سريعًا وصريحًا، ما يتيح للعميل اختيار [البديل الاحتياطي](../البديل-الاحتياطي/)، أو وضع العمل في طابور لاحقًا، أو الإبلاغ عن خطأ واضح.

## البنية

```mermaid
stateDiagram-v2
    [*] --> Closed
    Closed --> Closed: success, or failure below threshold
    Closed --> Open: failure rate crosses threshold
    Open --> Open: call rejected immediately
    Open --> HalfOpen: cool-down elapsed
    HalfOpen --> Closed: trial calls succeed
    HalfOpen --> Open: any trial call fails
```

يتحدث العميل دائمًا إلى القاطع، لا إلى الاعتمادية مباشرة أبدًا. ففي مغلق، يحوّل القاطع كل استدعاء ويسجل النتيجة. وفي مفتوح، يجيب نيابة عن الاعتمادية برفض فوري. وفي نصف مفتوح، يحوّل عددًا صغيرًا مضبوطًا من الاستدعاءات مجسّات. وكل انتقال لحظة جيدة لإصدار سطر سجل ومقياس، لأن تغيّر حالة قاطع من أنفع الإشارات في نظام موزع.

## مثال

يستخدم قاطع TypeScript هذا نافذة منزلقة من النتائج الحديثة، وحدًّا أدنى لعدد الاستدعاءات حتى لا يطلقه إخفاق مبكر واحد، وتهدئة، وسقفًا على المجسّات المتزامنة في نصف مفتوح.

```typescript
type BreakerState = "closed" | "open" | "half-open";

export class CircuitOpenError extends Error {
  constructor(public readonly circuitName: string, public readonly retryAfterMs: number) {
    super(`Circuit "${circuitName}" is open; retry after ${retryAfterMs} ms`);
    this.name = "CircuitOpenError";
  }
}

export interface CircuitBreakerOptions {
  name: string;
  failureRateThreshold: number; // 0..1, for example 0.5
  minimumCalls: number;         // do not judge on fewer calls than this
  windowSize: number;           // number of recent calls to remember
  openDurationMs: number;       // cool-down before probing
  halfOpenMaxCalls: number;     // concurrent probes allowed
  isFailure?: (error: unknown) => boolean;
  onStateChange?: (from: BreakerState, to: BreakerState) => void;
  now?: () => number;           // injectable clock for tests
}

export class CircuitBreaker {
  private state: BreakerState = "closed";
  private outcomes: boolean[] = []; // true = failure
  private openedAt = 0;
  private halfOpenInFlight = 0;
  private halfOpenSuccesses = 0;
  private readonly now: () => number;
  private readonly isFailure: (error: unknown) => boolean;

  constructor(private readonly options: CircuitBreakerOptions) {
    this.now = options.now ?? Date.now;
    this.isFailure = options.isFailure ?? (() => true);
  }

  get currentState(): BreakerState {
    if (this.state === "open" && this.now() - this.openedAt >= this.options.openDurationMs) {
      this.transition("half-open");
    }
    return this.state;
  }

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    const state = this.currentState;

    if (state === "open") {
      const retryAfter = this.options.openDurationMs - (this.now() - this.openedAt);
      throw new CircuitOpenError(this.options.name, Math.max(0, retryAfter));
    }
    if (state === "half-open" && this.halfOpenInFlight >= this.options.halfOpenMaxCalls) {
      throw new CircuitOpenError(this.options.name, 0);
    }

    if (state === "half-open") this.halfOpenInFlight++;
    try {
      const result = await operation();
      this.recordSuccess(state);
      return result;
    } catch (error) {
      if (this.isFailure(error)) this.recordFailure(state);
      else this.recordSuccess(state); // caller errors say nothing about dependency health
      throw error;
    } finally {
      if (state === "half-open") this.halfOpenInFlight--;
    }
  }

  private recordSuccess(stateAtCall: BreakerState): void {
    if (stateAtCall === "half-open") {
      this.halfOpenSuccesses++;
      if (this.halfOpenSuccesses >= this.options.halfOpenMaxCalls) this.transition("closed");
      return;
    }
    this.push(false);
  }

  private recordFailure(stateAtCall: BreakerState): void {
    if (stateAtCall === "half-open") {
      this.transition("open");
      return;
    }
    this.push(true);
    const failures = this.outcomes.filter(Boolean).length;
    if (
      this.outcomes.length >= this.options.minimumCalls &&
      failures / this.outcomes.length >= this.options.failureRateThreshold
    ) {
      this.transition("open");
    }
  }

  private push(failed: boolean): void {
    this.outcomes.push(failed);
    if (this.outcomes.length > this.options.windowSize) this.outcomes.shift();
  }

  private transition(to: BreakerState): void {
    const from = this.state;
    if (from === to) return;
    this.state = to;
    this.outcomes = [];
    this.halfOpenSuccesses = 0;
    if (to === "open") this.openedAt = this.now();
    this.options.onStateChange?.(from, to);
  }
}
```

هذا القاطع قيد الاستخدام، يحمي مزوّد مدفوعات. تقبع المهلة داخل القاطع حتى تُحسب الاستدعاءات البطيئة إخفاقات، ويرجع العميل إلى وضع الدفعة في طابور حين تكون الدائرة مفتوحة.

```typescript
class HttpError extends Error {
  constructor(public readonly status: number) {
    super(`HTTP ${status}`);
  }
}

const paymentsBreaker = new CircuitBreaker({
  name: "payments-provider",
  failureRateThreshold: 0.5,
  minimumCalls: 20,
  windowSize: 50,
  openDurationMs: 30_000,
  halfOpenMaxCalls: 3,
  // A 4xx means our request was wrong, not that the provider is unhealthy.
  isFailure: (error) => !(error instanceof HttpError && error.status < 500),
  onStateChange: (from, to) => console.warn(`payments breaker: ${from} -> ${to}`),
});

interface ChargeRequest { orderId: string; amountCents: number; currency: string }
interface ChargeResult { status: "charged" | "queued"; reference: string }

async function chargeCard(request: ChargeRequest): Promise<ChargeResult> {
  try {
    return await paymentsBreaker.execute(async () => {
      const response = await fetch("https://payments.example.com/v1/charges", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": request.orderId },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(2_000),
      });
      if (!response.ok) throw new HttpError(response.status);
      const body = (await response.json()) as { id: string };
      return { status: "charged" as const, reference: body.id };
    });
  } catch (error) {
    if (error instanceof CircuitOpenError) {
      await enqueueForLater(request); // fallback: accept the order, charge when the provider recovers
      return { status: "queued", reference: request.orderId };
    }
    throw error;
  }
}

declare function enqueueForLater(request: ChargeRequest): Promise<void>;
```

لاحظ ثلاث تفاصيل. يجعل مفتاح عدم التكرار إعادة محاولة لاحقة للتحصيل نفسه آمنة (انظر [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/)). وتضمن المهلة البالغة ثانيتين أن يُحسب مزوّد معلّق إخفاقًا سريعًا. والبديل قرار عمل: لهذا المتجر، قبول الطلب والتحصيل لاحقًا يتفوق على خسارة البيعة.

## متى تستخدمه

- حين تستدعي خدمة بعيدة، أو قاعدة بيانات، أو واجهة برمجية لطرف ثالث قد تصبح بطيئة أو غير متاحة.
- حين قد يربط إخفاق تلك الاعتمادية موارد نادرة لدى المستدعي: خيوط، واتصالات، وخانات مجمع، وذاكرة.
- حين يكون لديك بديل معقول حين تكون الاعتمادية معطلة: قيمة مخزنة مؤقتًا، أو افتراضية، أو طابور، أو ميزة متدهورة، أو خطأ واضح.
- حين تستدعي نسخ كثيرة من خدمتك الاعتمادية نفسها، فقد يمنعها ضغط إعادة المحاولة الجماعي من التعافي.
- حين تريد إشارة واضحة قابلة للرصد حين تكون اعتمادية غير سليمة.

## متى لا تستخدمه

- للاستدعاءات إلى موارد محلية خالصة داخل العملية، حيث الإخفاق فوري ورخيص على أي حال.
- بديلًا عن معالجة الأخطاء الناتجة عن مدخلاتك السيئة. فإخفاقات التحقق ليست انقطاعًا.
- حين يستهدف كل استدعاء موردًا مختلفًا خلف نقطة نهاية واحدة (مثلًا، شظايا لكل مستأجر). فقاطع واحد سيدع شظية سيئة واحدة تحجبها كلها؛ استخدم قاطعًا لكل شظية أو لا قاطع.
- حين تكون الاعتمادية إلزامية، ولا بديل، والطلبات نادرة. فمهلة بسيطة بخطأ واضح قد تكون كل ما تحتاجه.
- آليةَ مرونة وحيدة. فالقاطع بلا مهل لا يرى الاستدعاءات البطيئة تخفق أبدًا، والقاطع بلا بديل يخفق أسرع فحسب.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يوقف الإخفاقات المتتالية بتحرير موارد المستدعي سريعًا | يضيف حالة، وتهيئة، ومكوّنًا آخر للاختبار |
| يعطي الاعتمادية المتعثرة مجالًا للتعافي | العتبات المضبوطة بشكل سيئ تسبب انطلاقات زائفة أو انطلاقًا متأخرًا |
| يحوّل الإخفاقات البطيئة إلى سريعة وصريحة وقابلة للمعالجة | أثناء الانفتاح، تخفق بعض الطلبات التي ربما كانت ستنجح |
| يجعل صحة الاعتمادية مرئية عبر تغيرات الحالة | تختلف القواطع لكل نسخة فيما بينها؛ والحالة المشتركة تضيف كلفة تنسيق |
| يمكّن التدهور الرشيق عبر البدائل | قد يُخفي انقطاعًا حقيقيًا إن لم ينبّه أحد على حالة القاطع |

التوتر المحوري بين الحماية والإتاحة. القاطع الحساس يحمي المستدعي والاعتمادية بقوة، لكنه يرفض طلبات كانت ستنجح. والقاطع المتساهل يدع حركة أكثر تمر، لكنه يتفاعل ببطء مع انقطاع حقيقي. احسمه بالبيانات: اضبط الحد الأدنى لعدد الاستدعاءات عاليًا بما يكفي حتى لا يطلق الضجيج الإحصائي القاطع، واجعل العتبة قائمة على معدل الإخفاق لا العدد الخام، واضبط التهدئة على زمن التعافي النموذجي للاعتمادية. ثم نبّه على تغيرات الحالة حتى يكون القاطع المفتوح استدعاءً للمناوب، لا سرًّا.

## ملاحظات التنفيذ

- **احسب الاستدعاءات البطيئة إخفاقات.** ضع دائمًا [المهلة](../المهلة/) داخل القاطع. وتتتبع بعض المكتبات أيضًا «معدل الاستدعاءات البطيئة» بشكل منفصل عن معدل الأخطاء.
- **صنّف الإخفاقات.** احسب المهل، وأخطاء الاتصال، واستجابات `5xx`. وتجاهل استجابات `4xx` التي سببها المستدعي، وتجاهل الإلغاءات التي أطلقها المستدعي.
- **اختر النطاق عمدًا.** قاطع واحد لكل اعتمادية نقطة البداية المعتادة. واستخدم نطاقات أدق (لكل نقطة نهاية، أو لكل مضيف، أو لكل مستأجر) حين تخفق أجزاء من اعتمادية باستقلال.
- **الحالة لكل نسخة جيدة عادةً.** تحتفظ كل نسخة من خدمتك بقاطعها. وتتقارب بسرعة لأنها كلها ترى الإخفاقات نفسها. ونادرًا ما تستحق حالة القاطع المشتركة الموزعة تعقيدها.
- **اجمعه مع إعادات المحاولة بحذر.** تذهب إعادات المحاولة داخل القاطع فقط إن أردت حساب كل إعادة محاولة؛ وكثيرًا ما تذهب خارجه، مع [التراجع الأسي مع الارتعاش](../التراجع-الأسي-مع-الارتعاش/)، وتتوقف بمجرد أن يبلّغ القاطع أنه مفتوح.
- **اختبر بساعة قابلة للحقن.** يتيح خيار `now` في المثال للاختبارات تقديم الوقت بدلًا من الانتظار.
- **اكشف الحالة.** انشر حالة القاطع مقياسًا وضمّنها في نقاط نهاية الصحة، لكن لا تجعل فحص الجاهزية لديك يخفق لمجرد أن قاطعًا لاحقًا مفتوح، وإلا ستنشر الانقطاع الذي قصدت احتواءه.

## استخدامات معروفة

- نشر Netflix Hystrix النمط لخدمات Java؛ وهو الآن في وضع الصيانة، ولا يزال توثيقه يشرح التصميم جيدًا.
- يوفر Resilience4j، الخلف الشائع في Java، نوافذ منزلقة قائمة على العدد وعلى الوقت وعتبات الاستدعاءات البطيئة.
- يوفر Polly قواطع دوائر لـ.NET.
- يوفر Opossum قاطع دائرة لـNode.js.
- تنفذ شبكات الخدمات مثل Istio وEnvoy «كشف القيم الشاذة» الشبيه بالقاطع الذي يُخرج المضيفات غير السليمة من مجمعات موازنة الحمل.

## أنماط ذات صلة

- [المهلة](../المهلة/): تحوّل التعليق إلى إخفاقات يستطيع القاطع عدّها؛ استخدمها داخل كل قاطع.
- [إعادة المحاولة](../إعادة-المحاولة/): تعالج الأعطال العابرة القصيرة؛ ويوقف القاطع إعادات المحاولة حين يكون العطل مستمرًا.
- [التراجع الأسي مع الارتعاش](../التراجع-الأسي-مع-الارتعاش/): يباعد إعادات المحاولة حتى لا تتزامن في قطيع هادر.
- [الحاجز المانع](../الحاجز-المانع/): يحد كم من الموارد يجوز لأي اعتمادية واحدة استهلاكه، مكمّلًا حماية القاطع القائمة على الوقت.
- [البديل الاحتياطي](../البديل-الاحتياطي/): ما يفعله العميل حين يقول القاطع لا.
- [التخلص من الحمل](../التخلص-من-الحمل/): النظير في جانب الخادم، حيث ترفض الخدمة المثقلة نفسها العمل.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): يبلّغ عن الصحة لموازنات الحمل والمراقبة، كثيرًا بجانب حالة القاطع.
- [عاصفة إعادة المحاولة](../عاصفة-إعادة-المحاولة/): النمط المضاد الذي يساعد القاطع على منعه.

## المراجع وقراءات إضافية

- Michael T. Nygard، *Release It! Design and Deploy Production-Ready Software*، الطبعة الثانية، Pragmatic Bookshelf، 2018. الكتاب الذي سمّى النمط للبرمجيات. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Martin Fowler، «CircuitBreaker»، martinfowler.com، 2014. <https://martinfowler.com/bliki/CircuitBreaker.html>
- Microsoft، «Circuit Breaker pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker>
- Chris Richardson، «Pattern: Circuit Breaker»، microservices.io. <https://microservices.io/patterns/reliability/circuit-breaker.html>
- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 22، «Addressing Cascading Failures». <https://sre.google/sre-book/addressing-cascading-failures/>
- Marc Brooker، «Timeouts, retries, and backoff with jitter»، Amazon Builders' Library. <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- توثيق Resilience4j، «CircuitBreaker». <https://resilience4j.readme.io/docs/circuitbreaker>
- Netflix، ويكي Hystrix، «How it Works». <https://github.com/Netflix/Hystrix/wiki/How-it-Works>
- ويكيبيديا، «Circuit breaker design pattern». <https://en.wikipedia.org/wiki/Circuit_breaker_design_pattern>
