---
title: بوابة واجهة برمجة التطبيقات
slug: بوابة-واجهة-برمجة-التطبيقات
category: microservices
kind: pattern
summary: ضع نقطة دخول واحدة أمام خدماتك المصغرة توجّه طلبات العملاء، وتركّبها، وتؤمّنها حتى لا يتحدث العملاء إلى الخدمات الداخلية مباشرة أبدًا.
aliases:
  - بوابة الواجهات البرمجية
  - خدمة الحافة
  - بوابة الحافة
  - API Gateway
  - Edge Service
  - Edge Gateway
tags:
  - microservices
  - api
  - routing
  - security
  - distributed-systems
related:
  - التوجيه-في-البوابة
  - التجميع-في-البوابة
  - التفريغ-إلى-البوابة
  - واجهات-خلفية-للواجهات-الأمامية
  - تركيب-واجهات-برمجة-التطبيقات
  - الاكتشاف-من-جانب-الخادم
  - تحديد-المعدل
  - الواجهة
---
# بوابة واجهة برمجة التطبيقات

## ملخص

بوابة الواجهات البرمجية خادم يقع بين العملاء الخارجيين وخدماتك المصغرة. يرسل العملاء كل طلب إلى البوابة، التي تصادقه، وتوجّهه إلى الخدمة الصحيحة، وأحيانًا توزعه على عدة خدمات وتدمج الأجوبة. فيستطيع المشهد الداخلي للخدمات حينها التغير بحرية بينما تبقى الواجهة البرمجية العامة مستقرة.

## أسماء أخرى

خدمة الحافة (Edge Service)، وبوابة الحافة (Edge Gateway). ويقسّم Azure Architecture Center من Microsoft المسؤوليات إلى ثلاثة أنماط مسماة: [التوجيه في البوابة](../التوجيه-في-البوابة/)، و[التجميع في البوابة](../التجميع-في-البوابة/)، و[التفريغ إلى البوابة](../التفريغ-إلى-البوابة/).

## الغرض

إعطاء كل نوع من العملاء نقطة دخول واحدة مستقرة، وخشنة الحبيبات، ومؤمّنة، وإخفاء كيفية تقسيم النظام إلى خدمات عنه، وأين تعمل تلك الخدمات، وأي البروتوكولات تتحدثها داخليًا.

## المشكلة

لدى شركة توصيل طعام تطبيق جوال تعرض شاشة طلبه حالة الطلب، وموقع المندوب، وتفاصيل المطعم، والبنود بأسعارها، وأي نقاط ولاء مكتسبة. وخلف الكواليس هذه خمس خدمات: الطلبات، والتوصيل، والمطاعم، والتسعير، والولاء.

إن استدعى التطبيق كل خدمة مباشرة، تسوء بضعة أشياء دفعة واحدة. يجري الهاتف خمس رحلات عبر رابط خلوي بطيء، فتستغرق الشاشة ثوانٍ لتُحمَّل. وتحتاج كل خدمة عنوانًا عامًا، وشهادة TLS، ونسختها من التحقق من الرموز وتحديد المعدل. ويثبّت التطبيق تفكيك الخدمات: حين يدمج الفريق لاحقًا التسعير في الطلبات، تنكسر كل نسخة مثبتة من التطبيق، وتستغرق إصدارات متجر التطبيقات أيامًا لتُطرح. وبعض الخدمات تتحدث [gRPC](https://en.wikipedia.org/wiki/GRPC) أو تستهلك رسائل، لا يستطيع المتصفح استدعاءها بسهولة. وسطح الهجوم الآن كل خدمة داخلية بدلًا من باب واحد محصّن.

## السياق والقوى المؤثرة

- **خدمات دقيقة الحبيبات، وعملاء خشنو الحبيبات.** تُقسم الخدمات بحسب القدرة التجارية؛ وتحتاج الشاشة بيانات من كثير منها.
- **تختلف كلفة الشبكة بحسب العميل.** الرحلات رخيصة داخل مركز البيانات ومكلفة عبر شبكات الجوال.
- **يتحدث العملاء ببطء.** لا يمكن تغيير تطبيقات الجوال وتكاملات الأطراف الثالثة بالتزامن مع إعادة هيكلة الخدمات.
- **تتكرر الشواغل الشاملة.** المصادقة، وإنهاء TLS، وتحديد المعدل، وتسجيل الطلبات، وCORS (Cross-Origin Resource Sharing) كانت ستُعاد كتابتها في كل خدمة لولا ذلك.
- **تتفاوت البروتوكولات.** قد تستخدم الخدمات الداخلية gRPC، أو المراسلة، أو HTTP باتفاقيات داخلية فقط.
- **المكوّن المركزي خطر.** كل ما يمر عبره كل طلب قد يصبح عنق زجاجة، ونقطة إخفاق وحيدة، ونقطة اختناق تنظيمية.

## الحل

أدخل خدمة بوابة عند الحافة. لا يعرف العملاء إلا عنوان البوابة. وتؤدي البوابة تركيبة من ثلاث مهام:

- **التوجيه**: ربط مسار خارجي، مثل `/api/orders/*`، بخدمة داخلية وتمرير الطلب، وهو [وكيل عكسي](https://en.wikipedia.org/wiki/Reverse_proxy) في أبسط صوره.
- **التركيب**: معالجة طلب عميل واحد باستدعاء عدة خدمات، كثيرًا بالتزامن، وتجميع استجابة واحدة. وهذا [تركيب واجهات برمجة التطبيقات](../تركيب-واجهات-برمجة-التطبيقات/) مستضافًا عند الحافة.
- **التفريغ**: أداء العمل الشامل مرة واحدة، قبل أن يبلغ الطلب أي خدمة: إنهاء TLS، والتحقق من [رمز الوصول](../رمز-الوصول/)، و[تحديد المعدل](../تحديد-المعدل/)، والتخزين المؤقت، والضغط، وتسجيل الطلبات.

تترجم البوابة أيضًا بين البروتوكولات العامة والداخلية، وكثيرًا ما تجد نسخ الخدمات عبر [الاكتشاف من جانب الخادم](../الاكتشاف-من-جانب-الخادم/) أو [سجل الخدمات](../سجل-الخدمات/).

وحين يحتاج عملاء مختلفون واجهات برمجية مختلفة جدًا، تشغّل بوابة لكل نوع عميل بدلًا من بوابة مشتركة واحدة. وذلك المتغير هو [واجهات خلفية للواجهات الأمامية](../واجهات-خلفية-للواجهات-الأمامية/): خلفية للجوال، وخلفية للويب، وواجهة برمجية عامة للشركاء، يملك كلًّا منها الفريق الذي يبني ذلك العميل.

المشاركون:

- **العملاء**: المتصفحات، وتطبيقات الجوال، وأنظمة الشركاء.
- **بوابة الواجهات البرمجية**: نقطة الدخول الواحدة، تحمل جدول التوجيه، ومعالجات التركيب، وسياسات الحافة.
- **الخدمات الخلفية**: الخدمات المصغرة التي تؤدي العمل الحقيقي، قابلة للبلوغ من داخل الشبكة فقط.
- **مزوّد الهوية**: يصدر الرموز التي تتحقق منها البوابة.
- **سجل الخدمات أو موازن الحمل**: يخبر البوابة أين النسخ السليمة.

## البنية

```mermaid
flowchart LR
    M[Mobile app] --> GW
    W[Web app] --> GW
    P[Partner system] --> GW
    subgraph Edge
        GW[API gateway<br/>auth, rate limits, routing, composition]
    end
    subgraph Internal["Internal network"]
        O[Order service]
        D[Delivery service]
        R[Restaurant service]
        L[Loyalty service]
    end
    GW -->|/api/orders/*| O
    GW -->|/api/deliveries/*| D
    GW -->|"GET /api/order-details/:id (fan-out)"| O
    GW --> D
    GW --> R
    GW --> L
```

تُمرَّر المسارات البسيطة إلى خدمة واحدة. ونقطة نهاية تفاصيل الطلب تركيب: تستدعي البوابة الطلبات أولًا، ثم التوصيل، والمطاعم، والولاء بالتوازي باستخدام معرّفات من الطلب، وتُرجع مستندًا واحدًا. ويجتاز كل طلب سياسات الحافة قبل أن يبلغ أي شيء الشبكة الداخلية.

## مثال

تستخدم هذه البوابة النوعين القياسيين للويب `Request` و`Response` (المتاحين في Node.js 18 وما بعده، وDeno، وBun). وتتحقق من رمز حامل مرة واحدة، وتطبق حد معدل لكل عميل، وتوجّه المسارات البسيطة، وتركّب شاشة تفاصيل الطلب بنتائج جزئية حين تخفق الخدمات الاختيارية.

```typescript
type Handler = (req: Request, ctx: RequestContext) => Promise<Response>;

interface RequestContext {
  userId: string;
  requestId: string;
}

interface TokenVerifier {
  verify(token: string): Promise<{ sub: string } | null>;
}

interface RateLimiter {
  tryAcquire(key: string): boolean;
}

const SERVICES = {
  orders: "http://orders.internal:8080",
  deliveries: "http://deliveries.internal:8080",
  restaurants: "http://restaurants.internal:8080",
  loyalty: "http://loyalty.internal:8080",
} as const;

async function callService<T>(base: string, path: string, ctx: RequestContext, timeoutMs = 800): Promise<T> {
  const res = await fetch(base + path, {
    headers: { "x-user-id": ctx.userId, "x-request-id": ctx.requestId },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`${base}${path} returned ${res.status}`);
  return (await res.json()) as T;
}

// Plain routing: forward the request to one service, keeping method and body.
function forwardTo(base: string): Handler {
  return async (req, ctx) => {
    const url = new URL(req.url);
    const headers = new Headers(req.headers);
    headers.delete("authorization"); // services trust the gateway, not raw client tokens
    headers.set("x-user-id", ctx.userId);
    headers.set("x-request-id", ctx.requestId);
    const hasBody = req.method !== "GET" && req.method !== "HEAD";
    return fetch(base + url.pathname.replace(/^\/api/, "") + url.search, {
      method: req.method,
      headers,
      body: hasBody ? await req.arrayBuffer() : undefined,
      signal: AbortSignal.timeout(2000),
    });
  };
}

interface Order { id: string; restaurantId: string; deliveryId: string; status: string; totalCents: number }

// Composition: one client call, four service calls, one response.
const orderDetails: Handler = async (req, ctx) => {
  const orderId = new URL(req.url).pathname.split("/").pop()!;
  const order = await callService<Order>(SERVICES.orders, `/orders/${orderId}`, ctx);

  const [delivery, restaurant, loyalty] = await Promise.allSettled([
    callService(SERVICES.deliveries, `/deliveries/${order.deliveryId}`, ctx),
    callService(SERVICES.restaurants, `/restaurants/${order.restaurantId}`, ctx),
    callService(SERVICES.loyalty, `/points?orderId=${orderId}`, ctx, 300),
  ]);

  const value = (r: PromiseSettledResult<unknown>) => (r.status === "fulfilled" ? r.value : null);
  return Response.json({
    order,
    delivery: value(delivery),
    restaurant: value(restaurant),
    loyalty: value(loyalty), // optional: the screen hides the badge when null
  });
};

const routes: Array<[RegExp, Handler]> = [
  [/^\/api\/order-details\/[\w-]+$/, orderDetails],
  [/^\/api\/orders(\/|$)/, forwardTo(SERVICES.orders)],
  [/^\/api\/deliveries(\/|$)/, forwardTo(SERVICES.deliveries)],
];

export function createGateway(tokens: TokenVerifier, limiter: RateLimiter) {
  return async (req: Request): Promise<Response> => {
    const requestId = req.headers.get("x-request-id") ?? crypto.randomUUID();
    const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
    const claims = token ? await tokens.verify(token) : null;
    if (!claims) return new Response("Unauthorized", { status: 401 });
    if (!limiter.tryAcquire(claims.sub)) {
      return new Response("Too Many Requests", { status: 429, headers: { "retry-after": "1" } });
    }

    const path = new URL(req.url).pathname;
    const route = routes.find(([pattern]) => pattern.test(path));
    if (!route) return new Response("Not Found", { status: 404 });

    try {
      return await route[1](req, { userId: claims.sub, requestId });
    } catch (err) {
      console.error(JSON.stringify({ requestId, path, error: String(err) }));
      return new Response("Bad Gateway", { status: 502 });
    }
  };
}

// Usage (Node.js with a fetch-style server adapter, or Deno.serve / Bun.serve)
declare const verifier: TokenVerifier;
declare const limiter: RateLimiter;
const gateway = createGateway(verifier, limiter);
const res = await gateway(
  new Request("https://api.example.com/api/order-details/ord-981", {
    headers: { authorization: "Bearer eyJhbGciOi..." },
  }),
);
console.log(res.status, await res.json());
```

الطلب نفسه مطلوب، فيصبح إخفاقه `502`. وبيانات التوصيل، والمطعم، والولاء مفيدة لكن غير أساسية، فيتيح `Promise.allSettled` للشاشة العرض بما هو متاح، ويحصل استدعاء الولاء على [المهلة](../المهلة/) أضيق لأنه الأقل أهمية. وتتلقى الخدمات الداخلية ترويسة `x-user-id` موثوقة بدلًا من الرمز الخام، وهذا شائع لكنه يعني أن الشبكة الداخلية يجب ألا تكون قابلة للبلوغ من الخارج.

## متى تستخدمه

- حين كان العملاء الخارجيون سيستدعون لولا ذلك خدمات دقيقة الحبيبات كثيرة لعرض شاشة واحدة.
- حين تحتاج إعادة هيكلة حدود الخدمات دون كسر تطبيقات الجوال أو تكاملات الشركاء.
- حين تحتاج عدة خدمات سياسات الحافة نفسها: المصادقة، وTLS، وحدود المعدل، وCORS، وتسجيل الطلبات.
- حين تستخدم الخدمات الداخلية بروتوكولات لا يستطيع العملاء التحدث بها أو ينبغي ألا يفعلوا.
- حين تريد مكانًا واحدًا لرصد واجهتك البرمجية العامة، وإصدارها، وتوثيقها.

## متى لا تستخدمه

- حين يكون لديك متراصّ أو حفنة خدمات خلف موازن حمل واحد؛ فوكيل عكسي بقواعد توجيه يكفي.
- حين تكون الحركة من خدمة إلى خدمة داخل شبكتك. فشواغل الشرق والغرب مثل TLS المتبادل وإعادات المحاولة مكانها [شبكة الخدمات](../شبكة-الخدمات/) أو مكتبة، لا بوابة حافة.
- حين يحتاج عملاء مختلفون واجهات برمجية مختلفة جدًا وسينتهي فريق واحد إلى امتلاك منطق تركيب الجميع؛ استخدم [واجهات خلفية للواجهات الأمامية](../واجهات-خلفية-للواجهات-الأمامية/) بدلًا من ذلك.
- حين تُغرى بوضع قواعد العمل، أو سير العمل، أو ملكية البيانات في البوابة. فذلك المنطق مكانه الخدمات.
- حين تكون ميزانيات التأخير ضيقة جدًا بحيث تكون قفزة شبكة إضافية غير مقبولة والعملاء أنظمة داخلية موثوقة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يرى العملاء واجهة برمجية واحدة مستقرة، معزولة عن تغييرات التفكيك | مكوّن آخر للبناء، والنشر، والتوسيع، والإبقاء عالي الإتاحة |
| رحلات أقل للشاشات الثرثارة | قفزة شبكة إضافية مع كل طلب |
| تُنفذ السياسات الشاملة مرة واحدة | خطر عنق زجاجة مشترك يجب أن يغيّره كل فريق |
| سطح هجوم أصغر؛ تبقى الخدمات الداخلية خاصة | قد تنمو شيفرة التركيب إلى طبقة «ذكية» مليئة بمنطق العمل |
| ترجمة البروتوكولات بين الواجهات البرمجية العامة والداخلية | معالجة الإخفاق الجزئي في التركيبات سهلة الخطأ |

التوتر المحوري بين المركزية والاستقلالية. وضع شواغل الحافة في مكان واحد يزيل التكرار ويحمي العملاء، لكن كل فريق يعتمد الآن على شيفرة البوابة، وتهيئتها، ودورة إصدارها. أبقِ البوابة رقيقة: التوجيه، والسياسات، والتركيب البسيط. وحين تصبح البوابة المكان الذي تنتظر فيه كل ميزة دورها، قسّمها بحسب نوع العميل أو بحسب النطاق.

## ملاحظات التنفيذ

- **فضّل التهيئة للتوجيه والسياسات.** تعالج منتجات مثل Kong وNGINX وEnvoy وAWS API Gateway وAzure API Management التوجيه، والمصادقة، وتحديد المعدل تصريحيًا؛ ولا تكتب شيفرة إلا للتركيب.
- **اجعل البوابة غير حاجبة.** تقضي معظم وقتها في انتظار الخدمات اللاحقة. وبيئة تشغيل لاتزامنية وتجميع الاتصالات أهم من قوة المعالج الخام.
- **احمِ كل استدعاء لاحق** بالمهل، و[قاطع الدائرة](../قاطع-الدائرة/)، وسياسة واضحة للنتائج الجزئية.
- **انشر السياق.** مرّر معرّف طلب وترويسات تتبع (مثلًا W3C Trace Context) حتى تستطيع تتبع طلب عبر الخدمات.
- **افصل مصادقة الحافة عن التفويض.** تفحص البوابة أن الرمز صالح؛ ولا تزال الخدمات تقرر إن كان يجوز لهذا المستخدم فعل هذا الشيء بهذا المورد.
- **أصدِر الواجهة البرمجية العامة** عند البوابة، واربط الإصدارات القديمة بالواجهات البرمجية الجديدة للخدمات هناك، حتى لا تحمل الخدمات نقاط نهاية قديمة إلى الأبد.
- **ميّز تحديد المعدل عن الخنق.** تفرض البوابة حصصًا لكل عميل ([تحديد المعدل](../تحديد-المعدل/))؛ وحماية خلفية متعثرة بإبطاء الجميع هي [الخنق](../الخنق/).
- **الاختبار.** اختبر عقد كل مسار مقابل الخدمات التي يستدعيها، وشغّل اختبارات حقن أعطال تكون فيها خدمة لاحقة بطيئة أو معطلة.

## استخدامات معروفة

بنت Netflix طبقة واجهتها البرمجية ثم بوابة Zuul لاحقًا لتعطي أنواع أجهزة كثيرة نقطة دخول واحدة إلى خدماتها. ومن منتجات البوابات واسعة الاستخدام Amazon API Gateway وAzure API Management وApigee من Google Cloud وKong وTyk وSpring Cloud Gateway. ويُنشر Envoy كثيرًا وكيلَ حافة، ويوحّد Kubernetes توجيه الحافة عبر Gateway API.

## أنماط ذات صلة

- [التوجيه في البوابة](../التوجيه-في-البوابة/)، و[التجميع في البوابة](../التجميع-في-البوابة/)، و[التفريغ إلى البوابة](../التفريغ-إلى-البوابة/): المسؤوليات الثلاث لبوابة الواجهات البرمجية، موصوفة منفصلة.
- [واجهات خلفية للواجهات الأمامية](../واجهات-خلفية-للواجهات-الأمامية/): بوابة لكل نوع عميل، يملكها فريق العميل.
- [تركيب واجهات برمجة التطبيقات](../تركيب-واجهات-برمجة-التطبيقات/): تقنية الاستعلام التي تستخدمها البوابة لربط البيانات من عدة خدمات.
- [الاكتشاف من جانب الخادم](../الاكتشاف-من-جانب-الخادم/): كيف تجد البوابة، عاملةً موجّهًا، نسخ الخدمات.
- [الواجهة](../الواجهة/): السلف على مستوى الكائنات؛ فالبوابة واجهة فوق مجموعة خدمات.
- [شبكة الخدمات](../شبكة-الخدمات/): تعالج الحركة بين الخدمات (شرق-غرب)، حيث تعالج البوابة الحركة من العميل إلى الخدمة (شمال-جنوب).
- [تحديد المعدل](../تحديد-المعدل/) و[رمز الوصول](../رمز-الوصول/): سياسات تُفرض عادةً عند البوابة.

## المراجع وقراءات إضافية

- Chris Richardson، *Microservices Patterns: With Examples in Java*، Manning، 2018، الفصل 8، «External API patterns». <https://www.manning.com/books/microservices-patterns>
- Chris Richardson، «Pattern: API Gateway / Backends for Frontends»، microservices.io. <https://microservices.io/patterns/apigateway.html>
- Microsoft، «API gateways»، Azure Architecture Center، دليل تصميم الخدمات المصغرة. <https://learn.microsoft.com/en-us/azure/architecture/microservices/design/gateway>
- Microsoft، «Gateway Routing pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-routing>
- Microsoft، «Gateway Aggregation pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation>
- Microsoft، «Gateway Offloading pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-offloading>
- Sam Newman، «Pattern: Backends For Frontends»، samnewman.io، 2015. <https://samnewman.io/patterns/architectural/bff/>
- Sam Newman، *Building Microservices*، الطبعة الثانية، O'Reilly، 2021. <https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- توثيق Kubernetes Gateway API. <https://gateway-api.sigs.k8s.io/>
