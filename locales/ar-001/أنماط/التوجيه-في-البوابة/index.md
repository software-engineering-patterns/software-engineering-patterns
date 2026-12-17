---
title: التوجيه في البوابة
slug: التوجيه-في-البوابة
category: cloud
kind: pattern
summary: اكشف خدمات كثيرة، أو إصدارات كثيرة لخدمة واحدة، خلف نقطة نهاية واحدة ودع بوابة توجّه كل طلب إلى الخلفية الصحيحة بناءً على مساره، أو مضيفه، أو ترويساته، أو سمات أخرى.
aliases:
  - التوجيه عبر البوابة
  - توجيه الطبقة 7
  - توجيه الطلبات
  - Gateway Routing
  - Layer 7 routing
  - Request routing
tags:
  - cloud
  - microservices
  - routing
  - deployment
related:
  - بوابة-واجهة-برمجة-التطبيقات
  - التجميع-في-البوابة
  - التفريغ-إلى-البوابة
  - الموجّه-القائم-على-المحتوى
  - تطبيق-شجرة-التين-الخانقة
  - إصدار-الكناري
  - النشر-الأزرق-والأخضر
  - الاكتشاف-من-جانب-الخادم
---
# التوجيه في البوابة

## ملخص

يضع التوجيه عبر البوابة بوابة عند نقطة نهاية عامة واحدة ويجعلها تمرر كل طلب إلى الخدمة الخلفية المناسبة، باستخدام قواعد تطابق المسار، أو اسم المضيف، أو طريقة HTTP، أو الترويسات، أو معاملات الاستعلام. ويعرف العملاء عنوانًا واحدًا؛ ويعيش الربط من ذلك العنوان إلى الخدمات في تهيئة البوابة. وتتيح لك هذه الواسطة تقسيم الخدمات، ودمجها، ونقلها، وإصدارها دون إخبار العملاء.

## أسماء أخرى

توجيه الطبقة 7 (Layer 7 routing، نسبةً إلى طبقة التطبيق في [نموذج OSI](https://en.wikipedia.org/wiki/OSI_model))، وتوجيه الطلبات (request routing)، والتوجيه القائم على المسار أو على المضيف.

## الغرض

فصل العناوين التي يستخدمها العملاء عن طوبولوجيا خدماتك بتوجيه الطلبات عبر نقطة نهاية واحدة تربطها بالخدمة الخلفية أو الإصدار الصحيح.

## المشكلة

تبدأ شركة حجز سفر بتطبيق واحد عند `api.example.com`. وعلى مدى عامين تفكك التطبيق إلى خدمات: الرحلات الجوية، والفنادق، وتأجير السيارات، والمدفوعات، وملفات المستخدمين. ويحصل كلٌّ منها على اسم مضيف ومنفذ خاصين. والآن تحمل الواجهة الأمامية للويب، وتطبيق iOS، وتطبيق Android، وثلاثة تكاملات شركاء كلٌّ منها قائمة بخمسة عناوين أساسية.

ثم تُقسم خدمة الفنادق إلى بحث وحجز. فيجب أن يتعلم كل عميل عنوانًا سادسًا. ويريد فريق المدفوعات الانتقال إلى منطقة جديدة، ما يغيّر اسم مضيفه. وشريك ثبّت عنوان الرحلات القديم في نظام يحدّثه مرتين في السنة. فيصبح كل تغيير بنية تحتية إصدارًا منسقًا عبر الفرق والشركات.

وتظهر المشكلة نفسها مع الإصدارات. فلطرح محرك تسعير جديد للرحلات، تريد أن يذهب 5 بالمئة من الحركة إلى الإصدار 2 بينما يبقى 95 بالمئة على الإصدار 1. فإن اختار العملاء العنوان، لا تستطيع التحكم في ذلك التقسيم؛ وإن كان على كل عميل تنفيذ التقسيم، يكون لديك ستة تنفيذات له.

## السياق والقوى المؤثرة

- **ينبغي أن يعتمد العملاء على عقد مستقر.** العناوين التي تتغير مع بنيتك الداخلية تفرض تغييرات على العملاء لا تتحكم فيها.
- **تتطور حدود الخدمات.** تقسيم الخدمات، ودمجها، ونقلها جزء طبيعي من معمارية خدمات مصغرة سليمة.
- **تريد النشرات التحكم في الحركة.** تحتاج إصدارات الكناري، والتبديلات الزرقاء والخضراء، واختبارات A/B إلى من يقرر، لكل طلب، أي إصدار يجيب.
- **نقطة الدخول الواحدة نقطة إخفاق وحيدة.** يجب أن تكون البوابة عالية الإتاحة وسريعة.
- **تتراكم قواعد التوجيه.** بلا ملكية واختبارات، ينمو جدول توجيه البوابة إلى قائمة غير مقروءة من التعبيرات النمطية المتداخلة.
- **كل قفزة تكلف تأخيرًا.** يضيف التوجيه عبئًا صغيرًا لكن حقيقيًا لكل طلب.

## الحل

انشر بوابة، عادةً وكيلًا عكسيًا، عند نقطة النهاية العامة الواحدة. وهيّئ مجموعة مرتبة من قواعد التوجيه. لكل قاعدة:

- **مطابقة**: بادئة مسار، أو مسار دقيق، أو اسم مضيف، أو طريقة، أو قيمة ترويسة، أو معامل استعلام، أو اختيار عشوائي موزون.
- **وجهة**: خدمة خلفية، عادةً باسم منطقي يُحل عبر [الاكتشاف من جانب الخادم](../الاكتشاف-من-جانب-الخادم/) أو موازن حمل.
- **إعادات كتابة اختيارية**: إزالة بادئة مسار، أو إضافة ترويسة، أو تغيير المضيف.

تقيّم البوابة كل طلب مقابل القواعد وتمرره إلى أول مطابقة (أو الأكثر تحديدًا، بحسب المنتج). ولا تغيّر معنى الطلب ولا تجمع الاستجابات.

المشاركون:

- **العملاء**: يستخدمون عنوانًا أساسيًا واحدًا.
- **بوابة التوجيه**: تحمل جدول المسارات وتمرر الطلبات.
- **الخدمات الخلفية وإصداراتها**: كلٌّ منها مسجّل وجهةً.
- **مالك جدول المسارات**: فريق منصة أو مستودع GitOps يساهم فيه كل فريق خدمة بمساراته.

هذا أضيق أنماط بوابات Azure الثلاثة. فـ[التجميع في البوابة](../التجميع-في-البوابة/) يرسل طلبًا واحدًا إلى خدمات كثيرة ويدمج النتائج. و[التفريغ إلى البوابة](../التفريغ-إلى-البوابة/) ينقل الشواغل المشتركة مثل TLS إلى البوابة. والتوجيه لا يجيب إلا عن «إلى أين يذهب هذا الطلب؟». وقارنه بـ[الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/) من تكامل المؤسسات، الذي يتخذ القرار نفسه للرسائل على قناة بدلًا من طلبات HTTP التزامنية، وبـ[البوابة](../البوابة/) لدى Martin Fowler، كائن يغلّف الوصول إلى نظام خارجي داخل شيفرتك.

## البنية

```mermaid
flowchart LR
    C[Clients] --> G{Routing gateway<br/>api.example.com}
    G -->|/flights/*, 95%| F1[Flights v1]
    G -->|/flights/*, 5%| F2[Flights v2]
    G -->|/hotels/search/*| HS[Hotel search]
    G -->|/hotels/bookings/*| HB[Hotel booking]
    G -->|/payments/*| P[Payments]
    G -->|anything else| L[Legacy monolith]
```

يدخل كل طلب عند عنوان واحد. وتطابق البوابة المسار مقابل جدولها، وتختار وجهة (مقسمةً حركة الرحلات بالوزن)، وتمرر الطلب. ويرسل المسار الشامل الأخير كل ما لم يُطابق إلى المتراصّ القديم، وهذا بالضبط كيف يعمل ترحيل [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/): تنتقل المسارات واحدًا تلو الآخر من المسار الشامل إلى الخدمات الجديدة.

## مثال

يدعم الموجّه أدناه بـTypeScript مطابقات بادئة المسار والترويسات، والوجهات الموزونة للكناري، وإزالة البادئات، ومفتاحًا لاصقًا حتى يرى مستخدم معين الإصدار نفسه باتساق أثناء الكناري.

```typescript
interface WeightedTarget { url: string; weight: number }

interface RouteRule {
  name: string;
  pathPrefix: string;
  methods?: ReadonlyArray<string>;
  header?: { name: string; equals: string };
  stripPrefix?: string; // remove this leading path before forwarding
  targets: ReadonlyArray<WeightedTarget>;
}

// Stable hash in [0, 1) so the same user lands on the same canary bucket.
function bucket(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return (h >>> 0) / 2 ** 32;
}

function chooseTarget(targets: ReadonlyArray<WeightedTarget>, stickyKey: string | null): WeightedTarget {
  const total = targets.reduce((sum, t) => sum + t.weight, 0);
  let point = (stickyKey ? bucket(stickyKey) : Math.random()) * total;
  for (const target of targets) {
    if ((point -= target.weight) < 0) return target;
  }
  return targets[targets.length - 1]!;
}

export class RoutingGateway {
  // Longest prefix first, so /hotels/search wins over /hotels.
  private readonly rules: RouteRule[];

  constructor(rules: RouteRule[], private readonly fallback: string) {
    this.rules = [...rules].sort((a, b) => b.pathPrefix.length - a.pathPrefix.length);
  }

  resolve(request: Request): { rule: string; target: URL } {
    const url = new URL(request.url);
    const rule = this.rules.find(
      (r) =>
        (url.pathname === r.pathPrefix || url.pathname.startsWith(r.pathPrefix + "/")) &&
        (!r.methods || r.methods.includes(request.method)) &&
        (!r.header || request.headers.get(r.header.name) === r.header.equals),
    );
    if (!rule) return { rule: "fallback", target: new URL(url.pathname + url.search, this.fallback) };

    const chosen = chooseTarget(rule.targets, request.headers.get("x-user-id"));
    const path = rule.stripPrefix && url.pathname.startsWith(rule.stripPrefix)
      ? url.pathname.slice(rule.stripPrefix.length) || "/"
      : url.pathname;
    return { rule: rule.name, target: new URL(path + url.search, chosen.url) };
  }

  async handle(request: Request): Promise<Response> {
    const { rule, target } = this.resolve(request);
    const headers = new Headers(request.headers);
    headers.set("x-forwarded-host", new URL(request.url).host);
    headers.set("x-route", rule);
    return fetch(target, {
      method: request.method,
      headers,
      body: request.body,
      duplex: "half",
      redirect: "manual", // let the client see backend redirects
    } as RequestInit);
  }
}
```

جدول المسارات بيانات، وهذا ما يجعل تغيير التوجيه رخيصًا:

```typescript
const gateway = new RoutingGateway(
  [
    {
      name: "flights",
      pathPrefix: "/flights",
      stripPrefix: "/flights",
      targets: [
        { url: "http://flights-v1.internal", weight: 95 },
        { url: "http://flights-v2.internal", weight: 5 }, // canary
      ],
    },
    {
      name: "flights-beta-testers",
      pathPrefix: "/flights/quotes",
      header: { name: "x-beta", equals: "pricing-v2" },
      stripPrefix: "/flights",
      targets: [{ url: "http://flights-v2.internal", weight: 1 }],
    },
    { name: "hotel-search", pathPrefix: "/hotels/search", targets: [{ url: "http://hotel-search.internal", weight: 1 }] },
    { name: "hotel-booking", pathPrefix: "/hotels/bookings", methods: ["GET", "POST", "DELETE"], targets: [{ url: "http://hotel-booking.internal", weight: 1 }] },
    { name: "payments", pathPrefix: "/payments", targets: [{ url: "http://payments.eu-west.internal", weight: 1 }] },
  ],
  "http://legacy-monolith.internal", // strangler fig: everything not yet migrated
);

const decision = gateway.resolve(new Request("https://api.example.com/flights/quotes?from=SEA&to=JFK", {
  headers: { "x-beta": "pricing-v2" },
}));
console.log(decision.rule, decision.target.href); // flights-beta-testers http://flights-v2.internal/quotes?from=SEA&to=JFK
```

تفوز قاعدة البيتا بذلك الطلب لأن بادئتها أطول وترويستها مطابقة. والمستخدم بلا الترويسة يسقط إلى قاعدة `flights` الموزونة، حيث يقرر `x-user-id` الخاص به، بثبات، إن كان سيحط في كناري الـ5 بالمئة. وإزالة البادئات ومعالجة المسار الأساسي أشيع مصادر أخطاء التوجيه، فيستحق جدول المسارات اختبارات وحدات كهذا تتحقق من عناوين الهدف الدقيقة، بما فيها سلاسل الاستعلام.

## متى تستخدمه

- حين يجب أن يبلغ العملاء عدة خدمات وتريدهم أن يستخدموا عنوانًا أساسيًا واحدًا ينجو من إعادة التنظيم الداخلي.
- حين تشغّل عدة إصدارات من خدمة في آن وتحتاج تقسيم الحركة لـ[إصدار الكناري](../إصدار-الكناري/)، أو [النشر الأزرق والأخضر](../النشر-الأزرق-والأخضر/)، أو اختبار A/B.
- حين ترحّل من متراصّ بنهج [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/) وتحتاج نقل نقاط النهاية واحدة تلو الأخرى.
- حين تريد توحيد نقاط النهاية العامة خلف نطاق واحد لقواعد TLS، وDNS، وجدار حماية أبسط.
- حين ينبغي أن يُخدم مستأجرون أو مناطق مختلفة بخلفيات مختلفة مع تشارك عنوان عام.

## متى لا تستخدمه

- لخدمة واحدة بإصدار واحد: موازن الحمل يكفي.
- لاستدعاءات الخدمات الداخلية بين بعضها في عنقود لديه أصلًا اكتشاف خدمات و[شبكة الخدمات](../شبكة-الخدمات/)؛ فإرسالها عبر بوابة حافة يضيف تأخيرًا وعنق زجاجة.
- حين يحتاج العملاء بيانات من عدة خدمات في استجابة واحدة. فالتوجيه لا يستطيع جمع الاستجابات؛ ذلك [التجميع في البوابة](../التجميع-في-البوابة/).
- حين تتطلب قرارات التوجيه بيانات عمل، مثل «أرسل العملاء المميزين إلى العنقود السريع» بناءً على بحث في قاعدة بيانات. أبقِ البوابة بلا حالة وضع ذلك القرار في خدمة، أو رمّز السمة في مطالبة رمز موقّع تستطيع البوابة قراءتها.
- حين تدفع الحركة عالية الإنتاجية جدًا أو منخفضة التأخير جدًا، مثل بث الوسائط، عبء البوابة على كل بايت. وجّه على مستوى DNS أو موازن الحمل بدلًا من ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يرى العملاء نقطة نهاية واحدة مستقرة | البوابة نقطة إخفاق وحيدة ما لم تُكرَّر |
| تستطيع الخدمات الانقسام، أو الاندماج، أو الانتقال بلا تغييرات في العملاء | تضيف قفزة شبكة وبعض التأخير لكل طلب |
| يمكّن تقسيم الحركة الكناري، والأزرق والأخضر، واختبارات A/B | تنمو جداول المسارات معقدة ومتداخلة بلا انضباط |
| يبسّط تهيئة TLS، وDNS، وجدار الحماية | قد يكسر مسار مهيأ خطأً خدمات كثيرة دفعة واحدة |
| يدعم الترحيل التدريجي من المتراصّات | قد يخفي أي خدمة عالجت طلبًا فعلًا ما لم تسجّله |

التوتر المحوري الواسطة مقابل الشفافية. تأتي قيمة البوابة من إخفاء أين تذهب الطلبات، والإخفاء نفسه يجعل الإخفاقات أصعب تشخيصًا والتوجيهات الخاطئة أصعب اكتشافًا. احتفظ بالواسطة، لكن اجعلها قابلة للرصد: سجّل القاعدة المطابقة والوجهة لكل طلب، واكشف جدول المسارات، واختبره كالشيفرة.

## ملاحظات التنفيذ

- **فضّل أطول بادئة أو أولوية صريحة.** الترتيب الملتبس علة التوجيه الكلاسيكية. اجعل قاعدة الأسبقية صريحة واختبرها.
- **راقب حدود المسارات.** بادئة `/pay` تطابق أيضًا `/payments` ما لم تطابق على حدود المقاطع، كما يفعل المثال.
- **اختبر جدول المسارات.** تحقق من عناوين الهدف الدقيقة لطلبات تمثيلية، بما فيها إزالة البادئات وسلاسل الاستعلام.
- **اجعل الكناري لاصقًا.** جزّئ مفتاحًا ثابتًا (معرّف المستخدم، أو معرّف الجلسة) حتى لا يتقلب المستخدم بين الإصدارات مع كل طلب.
- **سجّل القرار.** سجّل القاعدة المطابقة والهدف مع كل طلب، وأضفه ترويسة استجابة في البيئات غير الإنتاجية.
- **وزّع الملكية.** دع فرق الخدمات تملك مساراتها في مستودع تهيئة مشترك بمراجعة، أو استخدم نموذجًا مثل Kubernetes Gateway API، حيث تربط فرق التطبيقات المسارات ببوابة يشغّلها فريق المنصة.
- **أبقِ فحص الصحة في الحلقة.** لا توجّه إلا إلى خلفيات سليمة؛ اجمعه مع [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/).
- **أصدِر عمدًا.** يعمل الإصدار القائم على المسار (`/v2/`) والقائم على الترويسات كلاهما عبر التوجيه؛ اختر واحدًا وطبّقه باتساق.

## استخدامات معروفة

- توجّه NGINX وHAProxy وEnvoy وTraefik بحسب المضيف والمسار أمام عدد لا يُحصى من تطبيقات الويب.
- تعبّر موارد Kubernetes Ingress و`HTTPRoute` في Kubernetes Gateway API عن التوجيه بالمسار، والترويسات، والوزن تصريحيًا.
- توفر خدمات سحابية مثل Azure Application Gateway وAzure Front Door وAmazon API Gateway، وكذلك قواعد المستمعين في AWS Application Load Balancer، توجيهًا مُدارًا بحسب المسار واسم المضيف دون أن يحتاج الفريق إلى تشغيل وكيل خاص به.
- خدم Netflix Zuul حافةَ توجيه لواجهة Netflix البرمجية ودعم اختبارات الكناري والإجهاد بتوجيه جزء من الحركة.

## أنماط ذات صلة

- [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/): نمط نقطة الدخول الأوسع؛ والتوجيه أبسط واجباته.
- [التجميع في البوابة](../التجميع-في-البوابة/): يوزع طلبًا واحدًا على خدمات كثيرة، حيث يرسله التوجيه إلى واحدة.
- [التفريغ إلى البوابة](../التفريغ-إلى-البوابة/): يمركز الشواغل الشاملة، عادةً في البوابة نفسها.
- [الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/): المكافئ في المراسلة، يختار قناة بناءً على محتوى الرسالة.
- [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/): يستخدم طبقة توجيه لنقل الوظائف من نظام قديم مسارًا تلو الآخر.
- [إصدار الكناري](../إصدار-الكناري/): يعتمد على التوجيه الموزون لكشف إصدار جديد لحصة صغيرة من المستخدمين.
- [النشر الأزرق والأخضر](../النشر-الأزرق-والأخضر/): يبدّل كل الحركة بين بيئتين بتغيير توجيه.
- [الاكتشاف من جانب الخادم](../الاكتشاف-من-جانب-الخادم/): يحل الوجهات المنطقية التي تسميها قواعد التوجيه.

## المراجع وقراءات إضافية

- Microsoft، «Gateway Routing pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-routing>
- Microsoft، «Strangler Fig pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/strangler-fig>
- Chris Richardson، «Pattern: API Gateway / Backends for Frontends»، microservices.io. <https://microservices.io/patterns/apigateway.html>
- Martin Fowler، «StranglerFigApplication»، martinfowler.com، 2004. <https://martinfowler.com/bliki/StranglerFigApplication.html>
- Danilo Sato، «CanaryRelease»، martinfowler.com، 2014. <https://martinfowler.com/bliki/CanaryRelease.html>
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns*، Addison-Wesley، 2003. انظر «Content-Based Router». <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ContentBasedRouter.html>
- Kubernetes، توثيق «Gateway API». <https://gateway-api.sigs.k8s.io/>
- Sam Newman، *Building Microservices*، الطبعة الثانية، O'Reilly، 2021.
