---
title: التجميع في البوابة
slug: التجميع-في-البوابة
category: cloud
kind: pattern
summary: دع بوابة تقبل طلب عميل واحدًا، وتوزعه على عدة خدمات خلفية، وتُرجع استجابة واحدة مجمّعة، حتى يكف العملاء عن دفع ثمن رحلات كثيرة.
aliases:
  - تجميع البوابة
  - بوابة التجميع
  - تجميع الواجهات البرمجية
  - Gateway Aggregation
  - Aggregation gateway
  - API aggregation
tags:
  - cloud
  - microservices
  - api-design
  - latency
related:
  - بوابة-واجهة-برمجة-التطبيقات
  - تركيب-واجهات-برمجة-التطبيقات
  - واجهات-خلفية-للواجهات-الأمامية
  - التوجيه-في-البوابة
  - التفريغ-إلى-البوابة
  - الإدخال-والإخراج-الثرثار
  - التوزيع-والتجميع
  - قاطع-الدائرة
---
# التجميع في البوابة

## ملخص

يضع تجميع البوابة بوابة بين العملاء وخدماتك الخلفية ويتيح لطلب عميل واحد إطلاق عدة طلبات خلفية. تستدعي البوابة الخدمات، عادةً بالتوازي، وتجمع نتائجها، وترسل استجابة واحدة. فيجري العملاء على الشبكات البطيئة أو عالية التأخير رحلة واحدة بدلًا من خمس.

## أسماء أخرى

بوابة التجميع (Aggregation gateway)، وتجميع الواجهات البرمجية (API aggregation). وحين تكون البوابة طبقة واجهة برمجية عامة الغرض تركّب البيانات من عدة خدمات، يسمي فهرس Chris Richardson التقنية [تركيب واجهات برمجة التطبيقات](../تركيب-واجهات-برمجة-التطبيقات/).

## الغرض

تقليل عدد الاستدعاءات التي يجب أن يجريها العميل، وإخفاء التفكيك الدقيق للخلفية، بتجميع عدة طلبات خلفية في واحد عند بوابة تقبع قرب الخدمات.

## المشكلة

تأمل شاشة تفاصيل الطلب في تطبيق جوال لبائع تجزئة. لعرضها، يحتاج التطبيق الطلب نفسه من خدمة الطلبات، واسم العميل ومستوى ولائه من خدمة العملاء، والتتبع الحي من خدمة الشحن، وعناصر «قد يعجبك أيضًا» من خدمة التوصيات. هذه أربعة استدعاءات HTTPS من هاتف.

على اتصال Wi-Fi جيد تُحمَّل الشاشة بقبول. وعلى شبكة خلوية مزدحمة، تكلف كل [رحلة ذهاب وإياب](https://en.wikipedia.org/wiki/Round-trip_delay) من 200 إلى 400 ميلي ثانية، ولدى التطبيق عدد محدود من الاتصالات المتزامنة للعمل بها. والأسوأ أن بعض الاستدعاءات تعتمد على بعضها: لا يستطيع التطبيق طلب التتبع حتى يقرأ معرّف الشحنة من الطلب. فتستغرق الشاشة ثانيتين لتُرسم، وتستنزف البطارية، وتخفق بطرق مربكة حين تنتهي مهلة أحد الاستدعاءات الأربعة.

ولفريق الخلفية مشكلة أيضًا. فلأن التطبيق يعرف الخدمات الأربع كلها، كلما قسموا خدمة، أو دمجوها، أو أعادوا تسميتها، يجب عليهم شحن إصدار تطبيق جديد وانتظار أشهر حتى يرقّي المستخدمون. لقد تسربت حدود الخدمات إلى العميل. وهذا هو النمط المضاد [الإدخال والإخراج الثرثار](../الإدخال-والإخراج-الثرثار/) ممدودًا عبر الإنترنت العام.

## السياق والقوى المؤثرة

- **يهيمن تأخير الشبكة بين العميل ومركز البيانات.** تستغرق الاستدعاءات داخل مركز البيانات ميلي ثانية أو اثنتين؛ وتستغرق الاستدعاءات من هاتف المئات.
- **الخدمات المصغرة دقيقة الحبيبات عمدًا.** لا تريد دمج الخدمات لمجرد أن شاشة واحدة تحتاج بيانات من أربع منها.
- **يصعب تحديث العملاء.** تتغير تطبيقات الجوال، والأجهزة المضمنة، وتكاملات الشركاء ببطء، فتريدها مقترنة بعقد مستقر، لا بطوبولوجيتك الداخلية.
- **الإخفاق الجزئي طبيعي.** مع أربع خلفيات، فرصة أن تكون واحدة على الأقل بطيئة أو معطلة في أي لحظة أعلى بكثير من أي واحدة منفردة.
- **يجب ألا تصبح البوابة متراصًّا.** كل نقطة نهاية تجميع شيفرة يملكها أحد؛ كدّس ما يكفي منها في بوابة مشتركة واحدة فتكون قد أعدت بناء عنق الزجاجة الذي فككته.
- **يضخّم التوزيع الحمل.** يصبح طلب العميل الواحد عدة طلبات خلفية، فتتضاعف قفزة الحركة.

## الحل

أضف نقطة نهاية تجميع إلى بوابة تعمل قرب الخدمات الخلفية. يستدعي العميل نقطة النهاية تلك مرة واحدة. والبوابة:

1. تصادق الطلب وتحلله.
2. تصدر الاستدعاءات الخلفية، بالتوازي حيث تكون مستقلة وبالتسلسل حيث يحتاج أحدها مخرجات غيره.
3. تطبق مهلة على كل استدعاء خلفي وعلى التجميع كله.
4. تجمع النتائج في استجابة مشكّلة للعميل، حاذفةً الحقول التي لا يحتاجها العميل.
5. تقرر ما تفعل حين يخفق جزء: إخفاق الطلب كله للأجزاء الإلزامية، أو حذف الأجزاء الاختيارية أو إعطاؤها قيمًا افتراضية وذكر ذلك في الاستجابة.

المشاركون:

- **العميل**: يجري طلبًا واحدًا ويتلقى استجابة واحدة.
- **البوابة المجمِّعة**: تملك التوزيع، والجمع، وسياسة الإخفاق لكل نقطة نهاية.
- **الخدمات الخلفية**: غير واعية بالتجميع؛ تكشف واجهاتها البرمجية العادية.

يتعلق تجميع البوابة بـ*جمع الاستجابات*. أما تقرير أي خلفية واحدة تتلقى طلبًا فهو [التوجيه في البوابة](../التوجيه-في-البوابة/)، ونقل الشواغل المشتركة مثل TLS والمصادقة إلى البوابة هو [التفريغ إلى البوابة](../التفريغ-إلى-البوابة/). والبوابات الحقيقية تفعل الثلاثة عادةً، لكن الأنماط تحل مشكلات مختلفة.

## البنية

```mermaid
sequenceDiagram
    participant App as Mobile app
    participant GW as Aggregating gateway
    participant O as Order service
    participant Cu as Customer service
    participant Sh as Shipping service
    participant Re as Recommendation service
    App->>GW: GET /screens/order-details/ord_123
    GW->>O: GET /orders/ord_123
    O-->>GW: order (customerId, shipmentId)
    par independent calls
        GW->>Cu: GET /customers/{customerId}
        GW->>Sh: GET /shipments/{shipmentId}
        GW->>Re: GET /recommendations?order=ord_123
    end
    Cu-->>GW: customer
    Sh-->>GW: tracking
    Re--xGW: timeout
    GW-->>App: one combined response (recommendations omitted)
```

تجلب البوابة الطلب أولًا، لأن الاستدعاءات الأخرى تحتاج معرّفات منه. ثم توزع الاستدعاءات الثلاثة المستقلة دفعة واحدة. وتنتهي مهلة خدمة التوصيات، فتُرجع البوابة الشاشة بلا توصيات وتعلّم الفجوة، بدلًا من إخفاق الاستجابة كلها. وينتظر التطبيق رحلة واحدة عبر الشبكة البطيئة؛ وتحدث الاستدعاءات الخلفية الأربعة عبر الداخلية السريعة.

## مثال

يبني معالج التجميع هذا بـTypeScript شاشة تفاصيل الطلب. الأجزاء الإلزامية تُخفق الطلب؛ والاختيارية تتدهور. ولكل استدعاء خلفي مهلته، وللتجميع كله موعد نهائي عام.

```typescript
interface Order { id: string; customerId: string; shipmentId: string | null; totalCents: number; status: string }
interface Customer { id: string; displayName: string; loyaltyTier: "standard" | "gold" | "platinum" }
interface Tracking { carrier: string; status: string; estimatedDelivery: string | null }
interface Recommendation { sku: string; title: string; priceCents: number }

interface OrderDetailsScreen {
  order: Pick<Order, "id" | "status" | "totalCents">;
  customer: Pick<Customer, "displayName" | "loyaltyTier">;
  tracking: Tracking | null;
  recommendations: Recommendation[];
  degraded: string[]; // names of optional parts that could not be loaded
}

class UpstreamError extends Error {
  constructor(public readonly service: string, public readonly status: number) {
    super(`${service} responded ${status}`);
  }
}

async function getJson<T>(service: string, url: string, timeoutMs: number, deadline: AbortSignal): Promise<T> {
  const signal = AbortSignal.any([deadline, AbortSignal.timeout(timeoutMs)]);
  const response = await fetch(url, { signal, headers: { accept: "application/json" } });
  if (!response.ok) throw new UpstreamError(service, response.status);
  return (await response.json()) as T;
}

const services = {
  orders: "http://orders.internal",
  customers: "http://customers.internal",
  shipping: "http://shipping.internal",
  recommendations: "http://recommendations.internal",
} as const;

export async function orderDetailsScreen(orderId: string): Promise<OrderDetailsScreen> {
  const deadline = AbortSignal.timeout(1_500); // the whole screen must answer within 1.5 s

  // Step 1: mandatory, and the other calls depend on it.
  const order = await getJson<Order>("orders", `${services.orders}/orders/${encodeURIComponent(orderId)}`, 500, deadline);

  // Step 2: fan out the independent calls.
  const [customer, tracking, recommendations] = await Promise.allSettled([
    getJson<Customer>("customers", `${services.customers}/customers/${order.customerId}`, 400, deadline),
    order.shipmentId
      ? getJson<Tracking>("shipping", `${services.shipping}/shipments/${order.shipmentId}`, 400, deadline)
      : Promise.resolve(null),
    getJson<Recommendation[]>("recommendations", `${services.recommendations}/recommendations?order=${order.id}&limit=4`, 250, deadline),
  ]);

  // Customer is mandatory: without a name the screen is wrong, not just incomplete.
  if (customer.status === "rejected") throw customer.reason;

  const degraded: string[] = [];
  if (tracking.status === "rejected") degraded.push("tracking");
  if (recommendations.status === "rejected") degraded.push("recommendations");

  return {
    order: { id: order.id, status: order.status, totalCents: order.totalCents },
    customer: { displayName: customer.value.displayName, loyaltyTier: customer.value.loyaltyTier },
    tracking: tracking.status === "fulfilled" ? tracking.value : null,
    recommendations: recommendations.status === "fulfilled" ? recommendations.value : [],
    degraded,
  };
}
```

ونقطة نهاية البوابة التي تكشفه:

```typescript
export async function handleOrderDetails(request: Request): Promise<Response> {
  const orderId = new URL(request.url).pathname.split("/").at(-1) ?? "";
  if (!/^ord_[a-z0-9]+$/.test(orderId)) return Response.json({ error: "invalid order id" }, { status: 400 });
  try {
    const screen = await orderDetailsScreen(orderId);
    return Response.json(screen, { headers: { "cache-control": "private, max-age=5" } });
  } catch (error) {
    if (error instanceof UpstreamError && error.status === 404) return Response.json({ error: "not found" }, { status: 404 });
    return Response.json({ error: "temporarily unavailable" }, { status: 503 });
  }
}
```

لاحظ التصنيف الصريح لكل جزء إلزاميًا أو اختياريًا. فذلك القرار يخص المنتج، لا إطار البوابة، وكتابته لكل نقطة نهاية معظم العمل. وتتيح قائمة `degraded` للتطبيق عرض «التتبع غير متاح» بدلًا من عرض صندوق فارغ بصمت. ويتطلب `AbortSignal.any` الإصدار Node.js 20.3 أو ما بعده.

## متى تستخدمه

- حين يبلغ العملاء خدماتك عبر شبكات عالية التأخير أو محسوبة الاستهلاك (الجوال، والأقمار الاصطناعية، والمواقع النائية) ويحتاجون بيانات من عدة خدمات لعرض واجهة واحدة.
- حين يتطلب إجراء مستخدم واحد استدعاءات لعدة خدمات، وتريد أن تسافر تلك الاستدعاءات عبر الشبكة الداخلية السريعة بدلًا من الخارجية البطيئة.
- حين تريد إخفاء تفكيك خدماتك عن العملاء حتى تستطيع إعادة هيكلة الخلفيات دون فرض إصدارات للعملاء.
- حين تحتاج أنواع عملاء مختلفة تركيبات مختلفة من البيانات نفسها؛ اقرن التجميع بـ[واجهات خلفية للواجهات الأمامية](../واجهات-خلفية-للواجهات-الأمامية/) حتى يحصل كل عميل على مجمِّعه.
- حين ترحّل من متراصّ وتريد إبقاء نقطة نهاية قديمة خشنة الحبيبات عاملة بينما تنتقل البيانات خلفها إلى خدمات منفصلة.

## متى لا تستخدمه

- حين يكون العميل والخدمات أصلًا في مركز البيانات نفسه، فتكون الرحلات رخيصة ويضيف التجميع قفزة دون توفير شيء.
- حين يحتاج العميل حقًا خدمة واحدة فقط لكل تفاعل. وجّه إليها بـ[التوجيه في البوابة](../التوجيه-في-البوابة/).
- حين يجب أن تكون العملية المجمّعة ذرية عبر الخدمات. فتجميع القراءات مقبول؛ أما تجميع الكتابات التي يجب أن تنجح أو تخفق معًا فيستدعي [الملحمة](../الملحمة/)، لا بوابة تأمل الأفضل.
- حين يحتاج التجميع ربطًا، أو فرزًا، أو ترشيحًا ثقيلًا عبر مجموعات بيانات كبيرة. احسبه مسبقًا بـ[العرض المجسّد](../العرض-المجسّد/) بدلًا من الربط وقت الطلب.
- حين سيملك فريق بوابة مشترك واحد كل تجميع لكل عميل. فذلك يعيد خلق عنق زجاجة مركزي؛ ادفع التجميع إلى BFF لكل عميل أو إلى الخدمات المالكة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| رحلة عميل واحدة بدلًا من كثيرة | تأخير البوابة هو أبطأ استدعاء إلزامي زائد العبء |
| تعمل الاستدعاءات الخلفية عبر الشبكة الداخلية السريعة، بالتوازي | يضاعف التوزيع الحمل الخلفي لكل طلب عميل |
| ينفصل العملاء عن حدود الخدمات | تقترن شيفرة التجميع بعقود عدة خدمات |
| مكان مركزي لسياسة الإخفاق الجزئي وتشكيل الاستجابة | قد تتحول طبقة تجميع مشتركة إلى متراصّ جديد |
| حمولات أصغر مشكّلة للعميل | يصبح تشخيص الأخطاء أصعب بلا تتبع موزع |

التوتر المحوري بين بساطة العميل ومسؤولية البوابة. فكل تجميع تضيفه يجعل العملاء أبسط وأسرع، وكلٌّ منها ينقل أيضًا معرفة عن عدة خدمات إلى مكوّن يجب أن يتغير كلما تغير أيٌّ منها. أبقِ التجميعات رقيقة (استدعِ، واجمع، وشكّل)، وأسند لكلٍّ منها مالكًا واضحًا، وقاوم وضع قواعد العمل هناك. فحين يبدأ المنطق باتخاذ قرارات عن الطلبات بدلًا من مجرد جمعها، فمكانه خدمة.

## ملاحظات التنفيذ

- **وازِ الاستدعاءات المستقلة ولا تسلسل إلا الاعتماديات الحقيقية.** تأخير نقطة النهاية هو طول أطول سلسلة اعتماديات، فأبقِ السلاسل قصيرة.
- **أعطِ كل استدعاء خلفي مهلة، إضافة إلى موعد نهائي عام.** بدونها، تحدد أبطأ خدمة تأخير كل شاشة. اقرنها بـ[قاطع الدائرة](../قاطع-الدائرة/) لكل خلفية حتى تُتخطى الخدمة الميتة سريعًا.
- **قرر الإلزامي مقابل الاختياري لكل حقل.** أرجع نتائج جزئية بعلامة صريحة للأجزاء الاختيارية بدلًا من إخفاق كل شيء.
- **تجنب إعادات المحاولة داخل موعد نهائي ضيق.** إعادة محاولة استدعاء بـ250 ميلي ثانية ضمن ميزانية 1.5 ثانية ميسورة مرة واحدة؛ أما إعادات المحاولة المتداخلة عبر الطبقات فتتضاعف إلى عاصفة إعادات.
- **انشر سياق التتبع.** مرّر ترويسات W3C Trace Context إلى كل خلفية حتى يظهر طلب العميل الواحد تتبعًا واحدًا.
- **خزّن مؤقتًا بحذر.** خزّن الأجزاء المستقرة (بيانات الفهرس، ومستوى العميل) في البوابة؛ ولا تخزّن أبدًا استجابة مجمّعة تخلط بيانات لكل مستخدم تحت مفتاح مشترك.
- **فكّر في GraphQL.** خادم GraphQL مجمِّع معمم يصف فيه العميل التركيبة. يقايض شيفرة كل نقطة نهاية بتصميم المخطط وضوابط كلفة الاستعلامات.
- **اختبر تركيبات الإخفاق.** استخدم بدائل مزيفة تستطيع أن تكون بطيئة، أو تخفق، أو تُرجع 404 باستقلال، وتحقق من الاستجابة لكل تركيبة إخفاقات.

## استخدامات معروفة

- أعادت Netflix تصميم واجهتها البرمجية حول محوّلات على جانب الخادم تجمع استدعاءات خلفية كثيرة في استجابات خاصة بالأجهزة، كما وصف Daniel Jacobson في Netflix Tech Blog.
- تستطيع Spring Cloud Gateway وKong وAzure API Management استضافة منطق التجميع في مرشحات، أو ملحقات، أو سياسات مخصصة (تصدر سياسة `send-request` في Azure API Management استدعاءات خلفية إضافية من داخل طلب).
- تعمل خوادم GraphQL، بما فيها الإعدادات الموحدة مثل Apollo Federation، بوابات تجميع فوق خدمات كثيرة.
- لدى Ocelot، بوابة واجهات برمجية مفتوحة المصدر لـ.NET، ميزة «aggregates» مدمجة تدمج استجابات من عدة مسارات.

## أنماط ذات صلة

- [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/): نمط نقطة الدخول الواحدة الأوسع؛ والتجميع إحدى مسؤولياته.
- [تركيب واجهات برمجة التطبيقات](../تركيب-واجهات-برمجة-التطبيقات/): الفكرة نفسها مؤطرة استراتيجية استعلام للخدمات المصغرة، قد تعمل في بوابة أو في خدمة.
- [واجهات خلفية للواجهات الأمامية](../واجهات-خلفية-للواجهات-الأمامية/): بوابة مجمِّعة واحدة لكل نوع عميل، حتى يستطيع كلٌّ منها تشكيل استجاباته.
- [التوجيه في البوابة](../التوجيه-في-البوابة/): يرسل طلبًا إلى خلفية واحدة؛ ويرسله التجميع إلى عدة ويجمع الأجوبة.
- [التفريغ إلى البوابة](../التفريغ-إلى-البوابة/): ينقل الشواغل المشتركة إلى البوابة؛ وكثيرًا ما يُنشر في المكوّن نفسه.
- [الإدخال والإخراج الثرثار](../الإدخال-والإخراج-الثرثار/): النمط المضاد الذي يصلحه التجميع عند حد الشبكة.
- [التوزيع والتجميع](../التوزيع-والتجميع/): نمط المراسلة لبث طلب وجمع الردود، والتجميع صورة تزامنية منه.
- [قاطع الدائرة](../قاطع-الدائرة/): يحمي المجمِّع من الخلفيات البطيئة حتى لا يعطّل إخفاق واحد كل استجابة.

## المراجع وقراءات إضافية

- Microsoft، «Gateway Aggregation pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation>
- Microsoft، «Backends for Frontends pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/backends-for-frontends>
- Chris Richardson، *Microservices Patterns*، Manning، 2018. يغطي الفصل 8 بوابة الواجهات البرمجية وتركيب الواجهات البرمجية. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson، «Pattern: API Composition»، microservices.io. <https://microservices.io/patterns/data/api-composition.html>
- Chris Richardson، «Pattern: API Gateway / Backends for Frontends»، microservices.io. <https://microservices.io/patterns/apigateway.html>
- Sam Newman، *Building Microservices*، الطبعة الثانية، O'Reilly، 2021.
- Sam Newman، «Pattern: Backends For Frontends»، samnewman.io، 2015. <https://samnewman.io/patterns/architectural/bff/>
- Daniel Jacobson، «Embracing the Differences: Inside the Netflix API Redesign»، Netflix Tech Blog، 2012.
- ويكيبيديا، «API management». <https://en.wikipedia.org/wiki/API_management>
