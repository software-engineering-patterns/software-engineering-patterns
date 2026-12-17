---
title: التفريغ إلى البوابة
slug: التفريغ-إلى-البوابة
category: cloud
kind: pattern
summary: انقل الشواغل المشتركة المتخصصة مثل إنهاء TLS، والمصادقة، والضغط، وتحديد المعدل من كل خدمة إلى بوابة، حتى تركز الخدمات على منطق العمل.
aliases:
  - تفريغ المهام إلى البوابة
  - تفريغ الحافة
  - تفريغ TLS
  - Gateway Offloading
  - Edge offloading
  - TLS offloading
tags:
  - cloud
  - microservices
  - cross-cutting-concerns
  - operations
related:
  - بوابة-واجهة-برمجة-التطبيقات
  - التوجيه-في-البوابة
  - التجميع-في-البوابة
  - الحاوية-الجانبية
  - السفير
  - حارس-البوابة
  - تحديد-المعدل
  - شبكة-الخدمات
---
# التفريغ إلى البوابة

## ملخص

يأخذ تفريغ المهام إلى البوابة ميزات كانت كل خدمة ستنفذها لنفسها لولا ذلك (شهادات TLS، والتحقق من الرموز، وضغط الاستجابات، وتحديد المعدل، وتسجيل الطلبات) ويشغّلها مرة واحدة، في بوابة أمام الخدمات. فتتلقى الخدمات طلبات مفكوكة التشفير ومصادقة وضمن الحدود أصلًا. وتعيش تهيئة تلك الشواغل في مكان واحد، يملكه أناس متخصصون فيها.

## أسماء أخرى

تفريغ الحافة (Edge offloading). وحين لا يُنقل إلا التشفير، يتحدث الناس عن تفريغ TLS أو [إنهاء TLS](https://en.wikipedia.org/wiki/TLS_termination_proxy)، وتسميه الأدبيات الأقدم تفريغ SSL (SSL offloading).

## الغرض

تبسيط الخدمات وتقليل شيفرة البنية التحتية المكررة المعرّضة للأخطاء بتفويض الوظائف المشتركة الشاملة إلى بوابة تُدار وحدةً واحدة.

## المشكلة

لنفترض أن شركة لوجستيات تشغّل اثنتي عشرة خدمة خلف واجهتها البرمجية العامة: الشحنات، والأسعار، والملصقات، والاستلام، والتتبع، وهكذا. وبنى كل فريق خدمته بأي مكدس ناسبه: خدمتان بـNode.js، وعدة خدمات بـJava، وواحدة بـGo، وواحدة بـPython.

كلٌّ منها ينهي TLS، فكلٌّ منها يحتاج شهادات. وحين تنتهي الشهادات، تتدافع اثنا عشر فريقًا لتدويرها، وتُنسى خدمة فتتعطل يوم سبت. وكل خدمة تتحقق من JSON Web Tokens (JWT)، باستخدام خمس مكتبات مختلفة؛ وإحداها تقبل رموزًا موقّعة بخوارزمية `none` بسبب افتراضي قديم. ويوجد تحديد المعدل في ثلاث خدمات، لكلٍّ منها دلالات مختلفة. والضغط مفعّل في بعضها لا في غيرها. وحين يسأل الأمن «أي الخدمات لا تزال تقبل TLS 1.0؟»، لا يستطيع أحد الإجابة دون قراءة اثنتي عشرة تهيئة.

لا شيء من هذا خبرة فريق الشحنات، وكله متطابق في القصد عبر الخدمات. ومع ذلك يُنفذ اثنتي عشرة مرة، بطرق مختلفة قليلًا.

## السياق والقوى المؤثرة

- **الشواغل الشاملة هي نفسها في كل مكان.** تحتاج كل خدمة عامة TLS، ومصادقة، وحدود طلبات، وينبغي أن تكون القواعد متسقة.
- **المهارات المتخصصة نادرة.** قليل من مطوري فريق المنتج يعرفون تفاصيل مجموعات التشفير، أو تدوير الشهادات، أو الحالات الحدية للتحقق من الرموز.
- **يخلق التكرار انجرافًا.** ستتباعد اثنا عشر تنفيذًا في الإصدار، والتهيئة، والصحة.
- **تصعّب المكدسات متعددة اللغات المكتبات المشتركة.** المكتبة لا تساعد إلا الخدمات المكتوبة بلغتها.
- **تخلق المركزية اقترانًا.** ضع الكثير في البوابة فينتظر كل تغيير فريق البوابة.
- **تتحول حدود الثقة.** حين ينتهي TLS عند البوابة، تكون الحركة خلفها نصًا صريحًا ما لم تعد تشفيرها، ويجب أن تثق الخدمات بما تخبرها به البوابة.

## الحل

اختر الشواغل المشتركة والتقنية حقًا، ونفذها في البوابة بدلًا من الخدمات:

- **إنهاء TLS**: تحمل البوابة الشهادات، وتفاوض التشفير مع العملاء، وتمرر الحركة إلى الخدمات عبر شبكة خاصة (معاد تشفيرها حين تشترط السياسة).
- **المصادقة**: تتحقق البوابة من الرموز مقابل مفاتيح مزوّد الهوية وتمرر الهوية المتحقق منها إلى الخدمات ترويسات موثوقة أو رمزًا داخليًا معاد إصداره.
- **تحديد المعدل والحصص**: تُفرض الحدود لكل عميل أو لكل مفتاح قبل أن تبلغ الطلبات أي خدمة.
- **الضغط والتخزين المؤقت**: ضغط الاستجابات وتخزين الاستجابات العامة القابلة للتخزين مؤقتًا.
- **قابلية الرصد**: سجلات الوصول، ومعرّفات الطلبات، والمقاييس لكل طلب، بصيغة واحدة.
- **ترجمة البروتوكولات**: HTTP/2 أو HTTP/3 للعملاء، وHTTP/1.1 أو gRPC للخدمات.

المشاركون:

- **العملاء**، الذين يرون حافة واحدة متسقة.
- **البوابة المفرِّغة**، وكيل عكسي أو بوابة واجهات برمجية مهيأة بالسياسات المشتركة.
- **الخدمات**، التي تثق بالبوابة وتتلقى طلبات مطبَّعة مفحوصة مسبقًا.
- **فريق المنصة**، الذي يملك تهيئة البوابة منتجًا.

ما يبقى في الخدمات هو كل ما يعتمد على معنى العمل. فتستطيع البوابة فحص أن رمزًا صالح وله النطاق `shipments:write`. ولا تستطيع إلا خدمة الشحنات تقرير إن كان يجوز لهذا العميل إلغاء هذه الشحنة بالذات.

## البنية

```mermaid
flowchart LR
    C[Clients] -->|HTTPS, JWT| G
    subgraph G[Offloading gateway]
      direction TB
      T[TLS termination] --> A[Token validation]
      A --> RL[Rate limiting]
      RL --> L[Logging, request IDs]
    end
    G -->|internal network,<br/>verified identity headers| S1[Shipments]
    G --> S2[Rates]
    G --> S3[Tracking]
```

يمر كل طلب عبر خط شواغل البوابة المشتركة بالترتيب. والطلب الذي يخفق في أي خطوة يُرفض عند الحافة. والذي ينجح يصل إلى الخدمة مفكوك التشفير، ومصادقًا، ومعدودًا، وموسومًا بمعرّف طلب. ولا تحوي الخدمات شيئًا من تلك الشيفرة؛ إنها تقرأ مجموعة صغيرة من الترويسات تضمنها البوابة.

## مثال

التفريغ عادةً تهيئة في وكيل عكسي، لا شيفرة تطبيق. ومع ذلك يتغير جانب التطبيق بطريقة مفيدة: تتخلى الخدمات عن معالجة رموزها وتقرأ هوية متحققًا منها من البوابة. ويبيّن المخطط أدناه خط بوابة أدنى بـTypeScript مبنيًا من برمجيات وسيطة قابلة للتركيب، ثم خدمة تعتمد عليه.

```typescript
type Handler = (request: Request) => Promise<Response>;
type Middleware = (next: Handler) => Handler;

const compose = (...layers: Middleware[]) => (final: Handler): Handler =>
  layers.reduceRight((next, layer) => layer(next), final);

interface VerifiedToken { sub: string; tenant: string; scopes: string[] }
declare function verifyJwt(token: string): Promise<VerifiedToken | null>; // checks signature, issuer, audience, expiry

const requestId: Middleware = (next) => async (request) => {
  const id = crypto.randomUUID();
  const headers = new Headers(request.headers);
  headers.set("x-request-id", id);
  const upstream = await next(new Request(request, { headers }));
  const response = new Response(upstream.body, upstream); // fetched headers are immutable, so copy
  response.headers.set("x-request-id", id);
  return response;
};

const authenticate: Middleware = (next) => async (request) => {
  const header = request.headers.get("authorization");
  const token = header?.startsWith("Bearer ") ? await verifyJwt(header.slice(7)) : null;
  if (!token) return new Response("unauthorized", { status: 401, headers: { "www-authenticate": "Bearer" } });

  const headers = new Headers(request.headers);
  headers.delete("authorization");
  for (const name of [...headers.keys()]) if (name.startsWith("x-auth-")) headers.delete(name); // never trust client copies
  headers.set("x-auth-subject", token.sub);
  headers.set("x-auth-tenant", token.tenant);
  headers.set("x-auth-scopes", token.scopes.join(" "));
  return next(new Request(request, { headers }));
};

function rateLimit(limitPerMinute: number): Middleware {
  const windows = new Map<string, { start: number; count: number }>();
  return (next) => async (request) => {
    const key = request.headers.get("x-auth-tenant") ?? "anonymous";
    const now = Date.now();
    const window = windows.get(key);
    if (!window || now - window.start >= 60_000) windows.set(key, { start: now, count: 1 });
    else if (++window.count > limitPerMinute) {
      const retryAfter = Math.ceil((window.start + 60_000 - now) / 1000);
      return new Response("too many requests", { status: 429, headers: { "retry-after": String(retryAfter) } });
    }
    return next(request);
  };
}

const forwardTo = (baseUrl: string): Handler => async (request) => {
  const url = new URL(request.url);
  return fetch(new URL(url.pathname + url.search, baseUrl), {
    method: request.method,
    headers: request.headers,
    body: request.body,
    duplex: "half", // required by Node.js when streaming a request body
  } as RequestInit);
};

export const shipmentsEdge = compose(requestId, authenticate, rateLimit(600))(forwardTo("http://shipments.internal:8080"));
```

لم تعد خدمة الشحنات تحوي مكتبة JWT ولا شهادة. إنها تقرأ الهوية التي تحققت منها البوابة:

```typescript
interface Identity { subject: string; tenant: string; scopes: Set<string> }

function identityFrom(request: Request): Identity {
  const subject = request.headers.get("x-auth-subject");
  const tenant = request.headers.get("x-auth-tenant");
  if (!subject || !tenant) throw new Error("request did not come through the gateway");
  return { subject, tenant, scopes: new Set((request.headers.get("x-auth-scopes") ?? "").split(" ")) };
}

declare const shipments: { cancel(tenant: string, shipmentId: string, by: string): Promise<"canceled" | "too-late"> };

export async function cancelShipment(request: Request, shipmentId: string): Promise<Response> {
  const identity = identityFrom(request);
  if (!identity.scopes.has("shipments:write")) return new Response("forbidden", { status: 403 });
  // Business authorization stays here: only the service knows whether cancellation is still possible.
  const outcome = await shipments.cancel(identity.tenant, shipmentId, identity.subject);
  return outcome === "canceled" ? new Response(null, { status: 204 }) : new Response("already dispatched", { status: 409 });
}
```

يعمل محدد المعدل في الذاكرة لنسخة بوابة واحدة فقط؛ ويحتاج الأسطول مخزن عدادات مشتركًا أو منتج بوابة بحدود موزعة. وفي الإنتاج ستعبّر عن معظم القائمة الأولى تهيئةً في Envoy، أو NGINX، أو بوابة واجهات برمجية مُدارة، أو تنفيذ لـKubernetes Gateway API. والجزء المهم هو العقد: تزيل البوابة ترويسات `x-auth-*` التي يزوّدها العميل، وتعيّن ترويساتها، وتضمن الشبكة أنه لا يمكن بلوغ الخدمات إلا عبر البوابة.

## متى تستخدمه

- حين تحتاج عدة خدمات القدرة التقنية نفسها (TLS، والتحقق من الرموز، وحدود المعدل، والضغط) وتريد تنفيذًا واحدًا متسقًا.
- حين ينبغي أن يملك المتخصصون إدارة الشهادات وغيرها من تهيئة الأمان بدلًا من أن يكررها كل فريق منتج.
- حين تشغّل خدمات بعدة لغات، فلا تستطيع مكتبة مشتركة تغطيتها كلها.
- حين تحتاج ميزات حافة لا تستطيع بعض الخدمات توفيرها أصلًا، مثل HTTP/3 للعملاء أو خدمات قديمة لا تتحدث إلا HTTP صريحًا.
- حين تحتاج تطبيق تغيير سياسة (تعطيل إصدار TLS قديم، أو تدوير مفتاح توقيع) عبر كل الخدمات دفعة واحدة.

## متى لا تستخدمه

- لقواعد العمل أو تفويض النطاق. فـ«هل يجوز لهذا العميل إلغاء هذه الشحنة؟» مكانه الخدمة؛ ونقله إلى البوابة يربط البوابة بكل نطاق.
- حين تكون لديك خدمة أو خدمتان ومنصة مُدارة تنهي TLS لك أصلًا. فالمكوّن الإضافي لا يستحق ذلك بعد.
- حين تشترط اللوائح أو [معمارية انعدام الثقة](../معمارية-انعدام-الثقة/) تشفيرًا ومصادقة من طرف إلى طرف عند كل قفزة. فلا يزال بإمكانك التفريغ عند الحافة، لكن يجب أن تتحقق الخدمات أيضًا؛ فكّر في [شبكة الخدمات](../شبكة-الخدمات/) مع TLS متبادل.
- حين لا يستطيع فريق البوابة مواكبة طلبات التغيير. فإن انتظر كل مسار أو سياسة جديدة أسابيع، ستلتف الفرق حول البوابة، وتحصل على أسوأ ما في العالمين.
- للشواغل الخاصة بكل نسخة التي من الأفضل مجاورتها لكل خدمة، مثل إعادات المحاولة المحلية إلى قاعدة بيانات. استخدم [الحاوية الجانبية](../الحاوية-الجانبية/) أو [السفير](../السفير/) بدلًا من ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تنفيذ واحد لكل شاغل مشترك، مهيأ باتساق | تصبح البوابة بنية تحتية حرجة ونقطة إخفاق وحيدة محتملة |
| الخدمات أصغر ومركزة على النطاق | يجب أن تثق الخدمات بالبوابة، ويجب أن تمنع الشبكة الالتفاف حولها |
| يملك المتخصصون التهيئة الحساسة أمنيًا | قد تبطئ الملكية المشتركة الفرق التي تحتاج تغييرات في البوابة |
| يعمل عبر اللغات والأطر | تضيف القفزة الإضافية تأخيرًا ومكانًا يؤثر فيه سوء التهيئة في كل شيء |
| تُطرح تغييرات السياسة في كل مكان دفعة واحدة | الحركة خلف البوابة غير مشفرة ما لم يُعد تشفيرها |

التوتر المحوري المركزية مقابل الاستقلالية. فمركزة الشواغل التقنية تزيل التكرار وتجعلها أصح، لأن الخبراء يصونون نسخة واحدة. ومركزة الكثير تحوّل البوابة إلى اعتمادية مشتركة يجب أن يفاوضها كل فريق. ارسم الخط عند المعنى: فرّغ ما هو متطابق لكل خدمة ومستقل عن النطاق، وأبقِ كل ما يتطلب معرفة ما هو الطلب أو الشحنة.

## ملاحظات التنفيذ

- **امنع الالتفاف.** يجب ألا يمكن بلوغ الخدمات التي تثق بترويسات البوابة إلا عبر البوابة. استخدم الشبكات الخاصة، أو سياسات الشبكة، أو TLS متبادلًا بين البوابة والخدمات.
- **أزل قبل أن تعيّن.** أزل أي نسخ من الترويسات الموثوقة يزوّدها العميل، ثم أضف نسخك. ونسيان هذا يتيح لعميل ادعاء أي هوية.
- **فضّل الرموز الداخلية الموقّعة لضمانات قوية.** بدلًا من الترويسات الصريحة، تستطيع البوابة إصدار رمز داخلي قصير العمر تتحقق منه الخدمات بكلفة زهيدة، وينجو من الانكشاف العرضي أفضل.
- **شغّل البوابة بتكرار.** نسخ متعددة، وفحوص صحة، وهامش سعة، لأن كل طلب يعتمد عليها. ويحتاج تحديد المعدل الموزع مخزنًا مشتركًا أو ميزانية تقريبية لكل نسخة.
- **عامل التهيئة شيفرة.** أصدِر تهيئة البوابة، وراجعها، واختبرها في بيئة تجهيز، واطرحها تدريجيًا.
- **أبقِ قابلية الرصد متسقة.** أصدر معرّفات الطلبات وW3C Trace Context عند البوابة حتى يمكن ربط سجلات الخدمات.
- **اعرف أين ينتهي التفريغ.** يعالج تفريغ الحافة الحركة بين الشمال والجنوب (من العملاء إلى الخدمات). وتحتاج الحركة بين الشرق والغرب بين الخدمات ضوابطها، كثيرًا [شبكة الخدمات](../شبكة-الخدمات/).

## استخدامات معروفة

- تُنشر الوكلاء العكسية مثل NGINX وHAProxy وEnvoy على نطاق واسع لإنهاء TLS، والضغط، وتحديد المعدل أمام خوادم التطبيقات.
- تفرّغ البوابات المُدارة مثل Azure Application Gateway وAzure API Management وAmazon API Gateway وAPI Gateway في Google Cloud مهام TLS، والتحقق من الرموز، والحصص.
- تنهي متحكمات Kubernetes Ingress وتنفيذات Kubernetes Gateway API بروتوكول TLS لخدمات العنقود، كثيرًا بشهادات يصدرها cert-manager تلقائيًا.
- تفرّغ شبكات توصيل المحتوى TLS، والتخزين المؤقت، والضغط عند حافة الشبكة.

## أنماط ذات صلة

- [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/): المكوّن الذي يستضيف عادةً الشواغل المفرَّغة، بجانب التوجيه والتجميع.
- [التوجيه في البوابة](../التوجيه-في-البوابة/): يوجّه الطلبات إلى الخدمات؛ يُهيأ كثيرًا في البوابة نفسها مع التفريغ.
- [التجميع في البوابة](../التجميع-في-البوابة/): يجمع عدة استدعاءات خلفية؛ مسؤولية منفصلة قد تتولاها البوابة نفسها.
- [الحاوية الجانبية](../الحاوية-الجانبية/): يفرّغ الشواغل الشاملة لكل نسخة خدمة بدلًا من حافة مركزية.
- [السفير](../السفير/): مساعد خارج العملية للاستدعاءات الصادرة من خدمة؛ ابن عم التفريغ على جانب العميل.
- [حارس البوابة](../حارس-البوابة/): يعزل التحقق في مضيف منفصل للأمان، حيث يمركز التفريغ الشواغل للبساطة.
- [تحديد المعدل](../تحديد-المعدل/): أحد أشيع الشواغل التي تُفرَّغ.
- [شبكة الخدمات](../شبكة-الخدمات/): يمد التفريغ إلى الحركة بين الخدمات بـTLS متبادل وسياسة في كل مكان.

## المراجع وقراءات إضافية

- Microsoft، «Gateway Offloading pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-offloading>
- Microsoft، «Sidecar pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/sidecar>
- Chris Richardson، «Pattern: API Gateway / Backends for Frontends»، microservices.io. <https://microservices.io/patterns/apigateway.html>
- Sam Newman، *Building Microservices*، الطبعة الثانية، O'Reilly، 2021.
- E. Rescorla، «The Transport Layer Security (TLS) Protocol Version 1.3»، RFC 8446، IETF، 2018. <https://www.rfc-editor.org/rfc/rfc8446>
- M. Jones وJ. Bradley وN. Sakimura، «JSON Web Token (JWT)»، RFC 7519، IETF، 2015. <https://www.rfc-editor.org/rfc/rfc7519>
- Kubernetes، توثيق «Gateway API». <https://gateway-api.sigs.k8s.io/>
- توثيق Envoy Proxy. <https://www.envoyproxy.io/docs>
- ويكيبيديا، «Reverse proxy». <https://en.wikipedia.org/wiki/Reverse_proxy>
