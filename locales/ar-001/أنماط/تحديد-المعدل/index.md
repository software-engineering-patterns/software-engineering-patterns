---
title: تحديد المعدل
slug: تحديد-المعدل
category: resilience
kind: pattern
summary: حدّ كم طلبًا يجوز لكل عميل إجراؤه في فترة معينة، وفق سياسة معلنة، وارفض الزائد أو أخّره.
aliases:
  - تحديد المعدل
  - محدد المعدل
  - حصة الطلبات
  - Rate Limiting
  - Rate limiter
  - Request quota
tags:
  - fault-tolerance
  - api-design
  - multi-tenancy
  - traffic-management
related:
  - الخنق
  - التخلص-من-الحمل
  - التراجع-الأسي-مع-الارتعاش
  - بوابة-واجهة-برمجة-التطبيقات
  - الحاجز-المانع
  - إعادة-المحاولة
  - الضغط-العكسي
  - موازنة-الحمل-عبر-الطوابير
---
# تحديد المعدل

## ملخص

يفرض تحديد المعدل سياسة ثابتة على عدد مرات فعل العميل شيئًا ما: 100 طلب في الثانية لكل مفتاح واجهة برمجية، و5 محاولات دخول في الدقيقة لكل حساب، و1,000 رسالة بريد في اليوم لكل مستأجر. تمر الطلبات ضمن الحد؛ ويُرفض الزائد (عادةً بـ`429 Too Many Requests`) أو يؤخَّر. والحد عقد مقرر مسبقًا، لا رد فعل على مدى انشغال النظام الآن، وهذا ما يفصله عن [الخنق](../الخنق/).

## أسماء أخرى

محدد المعدل (Rate limiter)، وحصة الطلبات (request quota)، وحصة الواجهة البرمجية (API quota). والمتغير في جانب العميل، حيث يحد المستدعي معدله الصادر للبقاء تحت حصة غيره، يوصف أحيانًا بشكل منفصل، كما في «Rate Limiting pattern» لدى Azure Architecture Center.

## الغرض

حماية خدمة مشتركة من احتكار أي عميل منفرد لها، وإبقاء الاستخدام عادلًا عبر العملاء، وفرض الحدود التجارية أو حدود منع الإساءة، وإعطاء العملاء عقدًا متوقعًا وموثقًا لمقدار ما يجوز لهم إرساله.

## المشكلة

تشغّل واجهة برمجية عامة لمنصة شحن. يرسل أغلب العملاء بضعة طلبات في الثانية لإنشاء الملصقات وتتبع الطرود. وذات اثنين، يحتوي تكامل جديد لعميل علة: مع كل webhook يعيد جلب كل شحناته المفتوحة البالغة 40,000، ويفعل ذلك من 30 عملية عاملة بالتوازي. وخلال دقائق يرسل 3,000 طلب في الثانية، أكثر من كل العملاء الآخرين مجتمعين.

واجهتك البرمجية ليست معطلة، لكن قاعدة بياناتها عند 95 بالمئة من المعالج، ويتضاعف التأخير ثلاث مرات للجميع، وتتعطل طباعة الملصقات لدى أكبر عملائك من تجار التجزئة في أرضية مستودع مزدحمة. وفي الأثناء، يجرّب هجوم حشو بيانات اعتماد آلاف كلمات المرور في الدقيقة على نقطة نهاية الدخول، ويكشط مستخدم في المستوى المجاني نقطة نهاية التتبع لإعادة بيع البيانات.

إضافة خوادم ستعالج العَرَض وتحاسبك على الامتياز. والمشكلة الحقيقية أن لا شيء يقول كم يُسمح لأي عميل منفرد باستخدامه، فيفوز أثقل عميل ويخسر الجميع.

## السياق والقوى المؤثرة

- **السعة مشتركة.** يسحب كل عميل من الخوادم، وقواعد البيانات، والحصص اللاحقة نفسها.
- **العملاء غير متساوين وأحيانًا عدائيون.** العلل، ومهام الدفعات العدوانية، والكاشطون، والمهاجمون كلها تبدو «طلبات أكثر».
- **الدفقات طبيعية.** قد يرسل عميل مشروع 50 طلبًا في ثانية ثم لا شيء لدقيقة. ومعاقبة كل الدفقات تزعج العملاء الجيدين.
- **الحدود جزء من المنتج.** كثيرًا ما يُعبَّر عن المستويات، والتسعير، واتفاقيات مستوى الخدمة بمعدلات.
- **يجب أن يكون الفرض رخيصًا.** يعمل المحدد مع كل طلب، فلا يستطيع أن يكلف أكثر من العمل الذي يحميه.
- **الفرض الموزع تقريبي.** مع خوادم واجهة برمجية كثيرة، يحتاج العد العام الدقيق حالة مشتركة، ما يضيف تأخيرًا واعتمادية جديدة.
- **يحتاج العملاء التكيف.** الرفض المجرد بلا معلومات يؤدي إلى إعادات محاولة عمياء.

## الحل

حدد هوية العميل، وابحث عن الحد الذي ينطبق عليه، وافحص الطلب مقابل عدّاد يمثل الاستخدام الحديث. فإن اتسع الطلب، سجّله ودعه يمر. وإلا ارفضه بإشارة واضحة، أو احتجزه حتى يتسع.

اختر خوارزمية عد:

- **النافذة الثابتة**: عُدّ الطلبات لكل فاصل تقويمي (لكل دقيقة). بسيطة، لكنها تسمح بما يصل إلى ضعف الحد عبر حد النافذة.
- **سجل النافذة المنزلقة**: خزّن طابع كل طلب وعُدّ تلك التي ضمن الفاصل الأخير. دقيق، لكن الذاكرة تنمو مع الحد.
- **عدّاد النافذة المنزلقة**: امزج النافذتين الثابتتين الحالية والسابقة بالكسر المنقضي. تقريب جيد بذاكرة ثابتة.
- **[دلو الرموز](https://en.wikipedia.org/wiki/Token_bucket)**: يحمل دلو حتى *capacity* رمزًا ويُعاد ملؤه بمعدل *rate* رمزًا في الثانية؛ ويصرف كل طلب واحدًا. يسمح بدفقات حتى السعة ومعدل مستمر يساوي معدل إعادة الملء. والخيار الأكثر شيوعًا للواجهات البرمجية.
- **[الدلو المسرّب](https://en.wikipedia.org/wiki/Leaky_bucket)**: تدخل الطلبات طابورًا يُصرف بمعدل ثابت. يلطّف المخرجات تمامًا، مقابل تأخير الاصطفاف. وتنفذ خوارزمية معدل الخلايا العامة (GCRA) الفكرة نفسها بلا طابور بتتبع زمن وصول نظري.

المشاركون:

- **هوية العميل**: المفتاح الذي ينطبق عليه الحد (مفتاح الواجهة البرمجية، أو المستخدم، أو المستأجر، أو عنوان IP، أو تركيبة مع نقطة النهاية).
- **السياسة**: الحدود لكل مفتاح، كثيرًا متدرجة، وكثيرًا عدة حدود معًا (لكل ثانية ولكل يوم).
- **حالة المحدد**: عدّادات أو دلاء، في الذاكرة أو في مخزن مشترك.
- **نقطة الفرض**: [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/)، أو وكيل، أو برمجية وسيطة تفحص كل طلب.
- **استجابة الرفض**: `429 Too Many Requests` مع `Retry-After` وترويسات الحد، المعرّفة في RFC 6585 وRFC 9110.

## البنية

```mermaid
sequenceDiagram
    participant C as Client
    participant G as Enforcement point
    participant L as Limiter state
    participant A as API handler
    C->>G: request (API key)
    G->>L: take 1 token for key
    alt tokens available
        L-->>G: allowed, 41 left
        G->>A: forward
        A-->>C: 200 OK, RateLimit headers
    else bucket empty
        L-->>G: denied, retry in 350 ms
        G-->>C: 429 Too Many Requests, Retry-After: 1
    end
```

تحدد نقطة الفرض هوية العميل، وتسأل المحدد إن كان الطلب يتسع، ثم إما تحوّله أو ترفضه قبل حدوث أي عمل مكلف. وفي الحالتين، تخبر الاستجابة العميل بموقفه، فيستطيع عميل حسن السلوك الإبطاء قبل أن يصطدم بالجدار.

## مثال

المحدد أدناه دلو رموز لكل مفتاح، بإعادة ملء كسولة (بلا مؤقتات)، وساعة قابلة للحقن، ونتيجة تحمل كل ما تحتاجه طبقة HTTP لترويساتها.

```typescript
export interface RateLimitPolicy {
  capacity: number;        // maximum burst
  refillPerSecond: number; // sustained rate
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
  limit: number;
}

interface Bucket {
  tokens: number;
  updatedAt: number;
}

export class TokenBucketLimiter {
  private readonly buckets = new Map<string, Bucket>();

  constructor(private readonly now: () => number = Date.now) {}

  take(key: string, policy: RateLimitPolicy, cost = 1): RateLimitDecision {
    const now = this.now();
    const bucket = this.buckets.get(key) ?? { tokens: policy.capacity, updatedAt: now };

    const elapsedSeconds = (now - bucket.updatedAt) / 1000;
    bucket.tokens = Math.min(policy.capacity, bucket.tokens + elapsedSeconds * policy.refillPerSecond);
    bucket.updatedAt = now;
    this.buckets.set(key, bucket);

    if (bucket.tokens >= cost) {
      bucket.tokens -= cost;
      return { allowed: true, remaining: Math.floor(bucket.tokens), retryAfterMs: 0, limit: policy.capacity };
    }
    const deficit = cost - bucket.tokens;
    return {
      allowed: false,
      remaining: 0,
      retryAfterMs: Math.ceil((deficit / policy.refillPerSecond) * 1000),
      limit: policy.capacity,
    };
  }

  /** Drop buckets that have been full for a while, to bound memory. */
  sweep(idleMs: number): void {
    const cutoff = this.now() - idleMs;
    for (const [key, bucket] of this.buckets) {
      if (bucket.updatedAt < cutoff) this.buckets.delete(key);
    }
  }
}
```

تطبّق واجهة الشحن البرمجية حدودًا متدرجة لكل مفتاح واجهة برمجية، زائد حد أشد بكثير على محاولات الدخول لكل حساب، باستخدام كائني `Request` و`Response` القياسيين في Fetch API فيعمل المعالج على أي وقت تشغيل خادم JavaScript حديث.

```typescript
type Tier = "free" | "standard" | "enterprise";

const TIER_POLICIES: Record<Tier, RateLimitPolicy> = {
  free: { capacity: 20, refillPerSecond: 2 },
  standard: { capacity: 100, refillPerSecond: 25 },
  enterprise: { capacity: 500, refillPerSecond: 200 },
};
const LOGIN_POLICY: RateLimitPolicy = { capacity: 5, refillPerSecond: 5 / 60 }; // 5 per minute

declare function lookupApiKey(key: string): Promise<{ accountId: string; tier: Tier } | undefined>;
declare function routeRequest(request: Request, accountId: string): Promise<Response>;

const limiter = new TokenBucketLimiter();
setInterval(() => limiter.sweep(10 * 60_000), 60_000);

function tooManyRequests(decision: RateLimitDecision): Response {
  return new Response(JSON.stringify({ error: "rate_limited", retryAfterMs: decision.retryAfterMs }), {
    status: 429,
    headers: {
      "content-type": "application/json",
      "retry-after": String(Math.ceil(decision.retryAfterMs / 1000)),
      "x-ratelimit-limit": String(decision.limit),
      "x-ratelimit-remaining": "0",
    },
  });
}

export async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url);

  if (url.pathname === "/v1/login" && request.method === "POST") {
    const { email } = (await request.clone().json()) as { email: string };
    const decision = limiter.take(`login:${email.toLowerCase()}`, LOGIN_POLICY);
    if (!decision.allowed) return tooManyRequests(decision);
    return routeRequest(request, "anonymous");
  }

  const apiKey = request.headers.get("authorization")?.replace(/^Bearer /, "");
  const account = apiKey ? await lookupApiKey(apiKey) : undefined;
  if (!account) return new Response("unauthorized", { status: 401 });

  // Bulk endpoints cost more tokens than single lookups.
  const cost = url.pathname.startsWith("/v1/shipments/bulk") ? 10 : 1;
  const decision = limiter.take(`key:${account.accountId}`, TIER_POLICIES[account.tier], cost);
  if (!decision.allowed) return tooManyRequests(decision);

  const upstream = await routeRequest(request, account.accountId);
  const response = new Response(upstream.body, upstream); // copy so headers are mutable
  response.headers.set("x-ratelimit-limit", String(decision.limit));
  response.headers.set("x-ratelimit-remaining", String(decision.remaining));
  return response;
}
```

يحصل التكامل المعيب من المشكلة الآن على أول 100 طلب ثم 25 ثابتة في الثانية، مع الإجابة على كل طلب آخر بـ`429` رخيصة. ولا يرى العملاء الآخرون أي تغيير. واحتساب الاستدعاءات الجماعية بـ10 رموز يُبقي الحد ذا معنى حين يؤدي طلب واحد عشرة أضعاف العمل.

تنجح الخريطة في الذاكرة لنسخة واحدة. ومع عدة خوادم واجهة برمجية خلف موازن حمل، إما احتفظ بحدود لكل نسخة (بقسمة السياسة على عدد النسخ، وهو تقريبي لكنه لا يحتاج تنسيقًا) أو انقل الدلو إلى مخزن مشترك مثل Redis وحدّثه ذريًا بنص برمجي. وتجمع فرق كثيرة الاثنين: محددًا محليًا للحماية السريعة ومشتركًا للحصة التعاقدية.

## متى تستخدمه

- للواجهات البرمجية العامة أو الخاصة بالشركاء، حيث العملاء خارج سيطرتك والحدود جزء من العقد.
- للخدمات متعددة المستأجرين، لمنع مستأجر واحد من استهلاك السعة المخصصة للجميع.
- لنقاط النهاية المعرضة للإساءة: الدخول، وإعادة ضبط كلمة المرور، والتسجيل، والبحث، وأي شيء يرسل بريدًا أو رسائل SMS.
- للاستدعاءات التي تجريها إلى واجهة برمجية لغيرك محدودة المعدل، حيث يُبقيك محدد في جانب العميل تحت حصتهم بدلًا من اكتشافها عبر استجابات `429`.
- للعمليات المكلفة التي تحتاج ميزانية لكل مستخدم، مثل توليد التقارير أو استدلال الذكاء الاصطناعي.

## متى لا تستخدمه

- حمايتك الوحيدة من الحمل الزائد. فالحد لكل عميل لا يمنع عملاء كثيرين حسني السلوك من تجاوز السعة جماعيًا؛ وهذا يستدعي [الخنق](../الخنق/) أو [التخلص من الحمل](../التخلص-من-الحمل/).
- لحد كم طلبًا قيد التنفيذ في آن ضد اعتمادية بطيئة. فتلك مشكلة تزامن؛ استخدم [الحاجز المانع](../الحاجز-المانع/).
- لاستدعاءات الخدمات الداخلية من خدمة إلى خدمة بمستدعين موثوقين ومحجّمين جيدًا، حيث تسبب الحدود في الغالب انقطاعات مفاجئة أثناء الذروات المشروعة.
- حين لا تستطيع تحديد هوية العملاء بموثوقية. فالتحديد بعنوان IP وحده يعاقب كل من خلف عنوان مشترك لشركة أو مشغّل جوال.
- حين يستطيع العمل الانتظار ببساطة. فـ[موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/) يمتص الدفقات بلا رفض أي شيء.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يمنع أي عميل منفرد من احتكار السعة | يرفض حركة مشروعة أثناء الدفقات الحقيقية إن كانت الحدود ضيقة |
| يجعل الاستخدام عادلًا ومتوقعًا عبر المستأجرين | تحتاج الحدود العامة الدقيقة حالة مشتركة وتضيف تأخيرًا |
| تحمي حالات الرفض الرخيصة الخلفيات المكلفة | يجب أن يعالج العملاء `429` بشكل صحيح، وكثيرون لا يفعلون |
| يدعم مستويات المنتج ومنع الإساءة | اختيار مفتاح الهوية صعب (IP، أو المستخدم، أو المستأجر، أو نقطة النهاية) |
| يعطي العملاء عقدًا موثقًا قابلًا للاختبار | لا تتكيف الحدود الثابتة حين يكون النظام سليمًا أو متعثرًا |

التوتر المحوري بين العدالة والمرونة. يعامل حد المعدل العميل بالطريقة نفسها سواء كانت خوادمك خاملة أو تحترق، ما يجعله متوقعًا وسهل التوثيق، ويعني أيضًا أنه يرفض طلبات كنت تستطيع خدمتها في الثالثة فجرًا ويقبل طلبات لا تستطيع تحمّلها أثناء حادثة. ولهذا يُقرن تحديد المعدل عادةً بآليات واعية بالحمل: يحمي حد المعدل المستأجرين بعضهم من بعض، ويحمي الخنق أو إسقاط الحمل النظام من الجميع.

## ملاحظات التنفيذ

- **أرجع ترويسات مفيدة.** أرسل `Retry-After` مع كل `429`، وترويسات المتبقي والحد مع كل استجابة. وتوحّد مسودة مجموعة عمل HTTPAPI في IETF «RateLimit header fields for HTTP» هذه؛ وتستخدم واجهات برمجية كثيرة متغيرات `X-RateLimit-*` اليوم.
- **ضع الحدود في طبقات.** اجمع حد دفقة بنافذة قصيرة (لكل ثانية) مع حصة بنافذة طويلة (لكل يوم)، وحدًّا عامًا لكل نقطة نهاية احتياطًا.
- **افتح أو أغلق عند الإخفاق عمدًا.** إن تعذر الوصول إلى مخزن المحدد المشترك، قرر إن كنت ستسمح بالحركة (مخاطرًا بالحمل الزائد) أو ترفضها (مسببًا انقطاعًا). وأغلب الواجهات البرمجية تفتح عند الإخفاق مع محدد محلي احتياطي.
- **عُدّ الكلفة، لا الطلبات فقط.** ثقّل نقاط النهاية المكلفة، أو قِس بالصفوف المرجعة أو زمن الحوسبة.
- **حدّ قبل العمل المكلف.** صادق برخص وحدّ مبكرًا، مثاليًا عند البوابة، حتى لا تكلف الطلبات المرفوضة شيئًا تقريبًا.
- **احذر آثار الساعة والحدود.** تسمح النوافذ الثابتة بدفقات مزدوجة عند الحدود؛ استخدم دلاء الرموز أو النوافذ المنزلقة حين يهم ذلك.
- **ساعد العملاء.** وثّق الحدود، وأوصِ بـ[التراجع الأسي مع الارتعاش](../التراجع-الأسي-مع-الارتعاش/) و[إعادة المحاولة](../إعادة-المحاولة/) عند `429`، مع احترام `Retry-After`.
- **اختبر بساعة محقونة.** يتيح معامل `now` في المثال للاختبارات تقديم الوقت وفحص إعادة الملء بالضبط.

## استخدامات معروفة

- تستخدم Stripe عدة طبقات من المحددات على واجهتها البرمجية، بما فيها محددات معدل الطلبات ومحددات الطلبات المتزامنة، الموصوفة في مدونتها الهندسية.
- تفرض واجهة REST البرمجية في GitHub حدودًا ساعية لكل مستخدم ولكل تطبيق وتبلّغ عنها في ترويسات الاستجابة.
- تنفذ وحدة `limit_req` في NGINX تحديد الدلو المسرّب لكل مفتاح.
- يدعم Envoy تحديد المعدل المحلي والعام، والأخير عبر خدمة تحديد معدل خارجية.
- يطبّق Amazon API Gateway خنق دلو الرموز لكل حساب، ومرحلة، وخطة استخدام.

## أنماط ذات صلة

- [الخنق](../الخنق/): يتكيف مع الحمل والسعة الحاليين؛ ويفرض تحديد المعدل سياسة ثابتة لكل عميل بغض النظر عن الحمل.
- [التخلص من الحمل](../التخلص-من-الحمل/): يُسقط العمل حين يكون الخادم نفسه مثقلًا، أيًّا كان مرسله.
- [التراجع الأسي مع الارتعاش](../التراجع-الأسي-مع-الارتعاش/): كيف ينبغي أن يستجيب العملاء لـ`429`.
- [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/): نقطة الفرض المعتادة لحدود معدل الواجهات البرمجية.
- [الحاجز المانع](../الحاجز-المانع/): يحد التزامن بدلًا من المعدل.
- [إعادة المحاولة](../إعادة-المحاولة/): يعيد العملاء محاولة الطلبات محدودة المعدل، مثاليًا فقط بعد `Retry-After`.
- [الضغط العكسي](../الضغط-العكسي/): يتيح لمستهلك إشارة المنتجين للإبطاء، بديل تعاوني داخل نظام واحد.
- [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/): يمتص الدفقات في طابور بدلًا من رفضها.

## المراجع وقراءات إضافية

- Microsoft، «Rate Limiting pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/rate-limiting-pattern>
- Paul Tarjan، «Scaling your API with rate limiters»، مدونة Stripe، 2017. <https://stripe.com/blog/rate-limiters>
- Mark Nottingham وRoy T. Fielding، «Additional HTTP Status Codes»، RFC 6585، IETF، 2012. يعرّف `429 Too Many Requests`. <https://www.rfc-editor.org/rfc/rfc6585>
- Roy T. Fielding وMark Nottingham وJulian Reschke (محررون)، «HTTP Semantics»، RFC 9110، IETF، 2022. يعرّف `Retry-After`. <https://www.rfc-editor.org/rfc/rfc9110>
- IETF HTTPAPI Working Group، «RateLimit header fields for HTTP»، Internet-Draft. <https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/>
- Amazon Builders' Library، «Fairness in multi-tenant systems». <https://aws.amazon.com/builders-library/fairness-in-multi-tenant-systems/>
- توثيق NGINX، «Module ngx_http_limit_req_module». <https://nginx.org/en/docs/http/ngx_http_limit_req_module.html>
- GitHub Docs، «Rate limits for the REST API». <https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api>
- توثيق Envoy، «Global rate limiting». <https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/other_features/global_rate_limiting>
- ويكيبيديا، «Rate limiting». <https://en.wikipedia.org/wiki/Rate_limiting>
