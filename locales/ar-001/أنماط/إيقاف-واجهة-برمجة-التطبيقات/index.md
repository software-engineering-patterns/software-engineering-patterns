---
title: إيقاف واجهة برمجة التطبيقات
slug: إيقاف-واجهة-برمجة-التطبيقات
category: api-design
kind: pattern
summary: أحِل واجهة برمجية، أو إصدارًا، أو نقطة، أو حقلًا إلى التقاعد عبر عملية معلنة، ومقروءة آليًا، ومقيسة بدلًا من إطفائه ببساطة.
aliases:
  - إيقاف واجهة برمجة التطبيقات
  - الإهمال والغروب
  - تقاعد الواجهة البرمجية
  - الإغراب
  - API Deprecation
  - Deprecation and Sunset
  - API Retirement
  - Sunsetting
tags:
  - http
  - api-lifecycle
  - backward-compatibility
  - evolution
related:
  - إصدارات-واجهة-برمجة-التطبيقات
  - التوسيع-والتقليص
  - تطبيق-شجرة-التين-الخانقة
  - العقود-الموجهة-من-المستهلك
  - القارئ-المتسامح
  - تفاصيل-المشكلة
  - بوابة-واجهة-برمجة-التطبيقات
---
# إيقاف واجهة برمجة التطبيقات

## ملخص

إهمال الواجهة البرمجية هو التقاعد المُدار لجزء من واجهة برمجية: نقطة، أو حقل، أو معامل، أو إصدار كامل. تعلن أنه مُهمَل، وتشير إلى ذلك في كل استجابة بترويستي HTTP `Deprecation` و`Sunset` وفي وصف واجهتك البرمجية، وتقيس من لا يزال يستخدمه، وتساعد أولئك العملاء على الانتقال، ثم فقط تزيله في تاريخ منشور. والهدف جعل الإزالة مملة.

## أسماء أخرى

الإهمال والغروب (Deprecation and Sunset)، وتقاعد الواجهة البرمجية (API Retirement)، والإغراب (Sunsetting). ويغطي *Patterns for API Design* أنماط دورة حياة ذات صلة مثل Aggressive Obsolescence، وLimited Lifetime Guarantee، وTwo in Production.

## الغرض

إزالة الأجزاء المتقادمة من واجهة برمجية دون مفاجأة العملاء الذين يعتمدون عليها، بإعطاء أولئك العملاء إشعارًا مسبقًا مقروءًا آليًا، ومسار ترحيل، وتاريخًا حازمًا، وببناء الإزالة النهائية على الاستخدام المرصود لا على الأمل.

## المشكلة

لواجهة الشحنات البرمجية لشركة لوجستيات نقطة، `GET /v1/shipments/{id}/track`، تكشط صفحة ويب قديمة لناقل. سيغلق الناقل تلك الصفحة بعد ستة أشهر، ونقطة أفضل، `GET /v2/shipments/{id}/events`، موجودة أصلًا. ينشر الفريق ملاحظة على مدونة المطورين ويخطط لحذف النقطة القديمة بعد ثلاثة أشهر.

في يوم الإزالة، تتدفق تذاكر الدعم. لا يزال نظام مستودعات بائع تجزئة كبير، بناه متعاقد غادر قبل سنتين، يستدعي النقطة القديمة كل بضع دقائق. ولا أحد لدى بائع التجزئة يقرأ مدونة المطورين. وثلاثة إصدارات من تطبيق الهاتف لا تزال في متاجر التطبيقات تستدعيها أيضًا. يستعيد الفريق النقطة في ذعر وليست لديه الآن أي فكرة عن المدة التي يجب أن تبقى فيها.

لم يكن الإخفاق قرار إزالتها. بل أن الإزالة اعتمدت على قراءة البشر إعلانًا، ولم يقس أحد من لا يزال يستدعي النقطة، ولم يكن للعملاء طريقة لملاحظة الإهمال في سجلاتهم أو أدواتهم الخاصة. وينطبق [قانون Hyrum](https://en.wikipedia.org/wiki/Hyrum%27s_law) بكامل قوته: مع عدد كافٍ من المستخدمين، يعتمد أحد على كل سلوك قابل للرصد، بما فيها تلك التي ظننتها غامضة.

## السياق والقوى المؤثرة

- **يجب أن تتطور الواجهات البرمجية.** تجعل الإصلاحات الأمنية، ومصادر البيانات الجديدة، والتصاميم الأفضل بعض الأجزاء متقادمة.
- **لكل نقطة كلفة حمل.** تحتاج مسارات الكود القديمة اختبارات، وترقيعات أمنية، ومراقبة، واهتمام المناوبة.
- **لا تتحكم في دورات إصدار العملاء.** ينشر الشركاء فصليًا؛ وتبقى تطبيقات الهاتف على الأجهزة لسنوات.
- **لا تصل الإعلانات إلى الجميع.** يغير المطورون وظائفهم، ويبني المتعاقدون التكاملات، وتذهب الرسائل إلى عناوين غير مراقبة.
- **الإزالة تغيير كاسر.** من أجل [التوافق العكسي](https://en.wikipedia.org/wiki/Backward_compatibility)، أأمن تغيير هو لا تغيير إطلاقًا، وهذا ليس خيارًا إلى الأبد.
- **الثقة أصل.** يخسر المزوّدون الذين يزيلون الأشياء فجأة المُدمِجين؛ ويراكم المزوّدون الذين لا يزيلون شيئًا أبدًا الركام.

## الحل

عامل الإهمال دورة حياة بمراحل صريحة، واجعل كل مرحلة مرئية للبشر والآلات كليهما.

1. **قرر سياسة وانشرها.** التزم مقدمًا بفترات إشعار دنيا لكل مستوى استقرار (مثلًا، 12 شهرًا للواجهات البرمجية المتاحة عمومًا، و90 يومًا للتجريبية). لا يستطيع العملاء التخطيط إلا إن عُرفت القواعد قبل أول إهمال.
2. **وفّر البديل أولًا.** إهمال شيء دون بديل لا يخلق إلا القلق. اشحن الخلف، كثيرًا بوصفه [إصدار واجهة برمجية](../إصدارات-واجهة-برمجة-التطبيقات/) جديدًا، ووثّق الترحيل.
3. **علّمه مُهمَلًا في كل مكان.**
   - في وصف الواجهة البرمجية: `deprecated: true` في OpenAPI على العمليات، والمعاملات، وخصائص المخطط، حتى تشير إليه حزم SDK (حزم تطوير البرمجيات) والتوثيق المولّدة.
   - في الاستجابات: تقول ترويسة `Deprecation` (RFC 9745) إن المورد مُهمَل أو سيُهمَل، بتاريخ منظم مثل `Deprecation: @1767225599`. وتعطي ترويسة `Sunset` (RFC 8594) تاريخ HTTP الذي يُتوقع بعده أن يتوقف المورد عن الاستجابة. وتشير ترويسة `Link` بـ`rel="deprecation"` أو `rel="sunset"` إلى تفاصيل مقروءة للبشر.
4. **قِس الاستخدام.** سجّل كل استدعاء للميزات المُهمَلة مع هوية العميل (مفتاح الواجهة البرمجية، أو معرّف عميل OAuth، أو وكيل المستخدم). يخبرك هذا بمن تتصل ومتى تكون الإزالة آمنة فعلًا.
5. **اتصل بالمستخدمين الباقين مباشرة.** استخدم بيانات الاستخدام لمراسلة مالكي المفاتيح النشطة، وفتح تذاكر دعم، والتصعيد إلى مديري الحسابات للعملاء الكبار.
6. **صعّد قبل الإزالة.** اختياريًا شغّل **انقطاعات جزئية** مجدولة: نوافذ قصيرة معلنة تعيد خلالها الميزة المُهمَلة أخطاءً، حتى تفشل التكاملات غير المراقبة بصخب بينما لا يزال هناك وقت لإصلاحها.
7. **أزل في تاريخ الغروب.** أعد `410 Gone` بجسم [تفاصيل المشكلة](../تفاصيل-المشكلة/) يربط إلى دليل الترحيل، بدلًا من `404` أو `500` مربك. وأبقِ تلك الاستجابة في مكانها فترة قبل حذف المسار.

المشاركون هم **مزوّد الواجهة البرمجية**، الذي يملك السياسة والجدول الزمني؛ و**سجل الإهمال**، إعداد واحد يسرد الميزات المُهمَلة، والتواريخ، والروابط؛ و**البرمجية الوسيطة للإشارة**، كثيرًا في [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/)، التي تضيف الترويسات وتسجّل الاستخدام؛ و**تحليلات الاستخدام** التي تحدد العملاء الباقين؛ و**العملاء**، الذين ينبغي أن تُظهر أدواتهم الإشارات.

## البنية

```mermaid
stateDiagram-v2
    [*] --> Active
    Active --> Deprecated: replacement shipped, policy notice starts
    Deprecated --> Deprecated: Deprecation + Sunset headers, usage tracked, owners contacted
    Deprecated --> Brownout: sunset approaching, usage still above zero
    Brownout --> Deprecated: brownout window ends
    Deprecated --> Retired: sunset date reached
    Retired --> Retired: 410 Gone with migration link
    Retired --> [*]: route deleted after grace period
```

تكون الميزة **نشطة** حتى يوجد بديلها. وعند الإهمال، تستمر في العمل تمامًا كما من قبل، لكن كل استجابة تحمل ترويسات `Deprecation`، و`Sunset`، و`Link`، ويُعدّ كل استدعاء لكل عميل. ومع اقتراب تاريخ الغروب، يتصل الفريق بالمستخدمين الباقين وقد يشغّل انقطاعات جزئية. وفي تاريخ الغروب تكون الميزة **متقاعدة**: تحصل الطلبات على `410 Gone` يشرح أين تذهب. ولا يُحذف الكود إلا بعد بقاء تلك الاستجابة في مكانها مدة كافية.

## مثال

تعلن واجهة الشحنات البرمجية إهمالاتها في سجل واحد. وتضيف دالة برمجية وسيطة الترويسات، وتسجّل الاستخدام، وتفرض الانقطاعات الجزئية والتقاعد.

```typescript
interface DeprecationPolicy {
  route: RegExp;
  deprecatedAt: Date;
  sunsetAt: Date;
  migrationGuide: string;
  replacement: string;
  brownouts: { start: Date; end: Date }[];
}

const DEPRECATIONS: DeprecationPolicy[] = [
  {
    route: /^\/v1\/shipments\/[^/]+\/track$/,
    deprecatedAt: new Date("2026-01-15T00:00:00Z"),
    sunsetAt: new Date("2027-01-15T00:00:00Z"),
    migrationGuide: "https://developer.example.com/migrations/tracking-v2",
    replacement: "/v2/shipments/{id}/events",
    brownouts: [
      { start: new Date("2026-11-10T15:00:00Z"), end: new Date("2026-11-10T15:30:00Z") },
      { start: new Date("2026-12-08T15:00:00Z"), end: new Date("2026-12-08T17:00:00Z") },
    ],
  },
];

interface UsageRecorder {
  record(event: { route: string; clientId: string; at: Date; phase: "deprecated" | "brownout" | "retired" }): void;
}

type Handler = (request: Request) => Promise<Response>;

const goneProblem = (policy: DeprecationPolicy, title: string, status: number): Response =>
  Response.json(
    {
      type: "https://api.example.com/problems/endpoint-retired",
      title,
      status,
      detail: `Use ${policy.replacement} instead.`,
      migrationGuide: policy.migrationGuide,
    },
    {
      status,
      headers: {
        "content-type": "application/problem+json",
        link: `<${policy.migrationGuide}>; rel="sunset"; type="text/html"`,
      },
    },
  );

export function withDeprecation(next: Handler, usage: UsageRecorder, now: () => Date = () => new Date()): Handler {
  return async (request) => {
    const path = new URL(request.url).pathname;
    const policy = DEPRECATIONS.find((p) => p.route.test(path));
    if (!policy) return next(request);

    const at = now();
    const clientId = request.headers.get("x-client-id") ?? "unknown";

    if (at >= policy.sunsetAt) {
      usage.record({ route: path, clientId, at, phase: "retired" });
      return goneProblem(policy, "This endpoint has been retired", 410);
    }
    if (policy.brownouts.some((b) => at >= b.start && at < b.end)) {
      usage.record({ route: path, clientId, at, phase: "brownout" });
      return goneProblem(policy, "Scheduled brownout of a deprecated endpoint", 410);
    }

    usage.record({ route: path, clientId, at, phase: "deprecated" });
    const response = await next(request);
    const headers = new Headers(response.headers);
    headers.set("deprecation", `@${Math.floor(policy.deprecatedAt.getTime() / 1000)}`); // RFC 9745
    headers.set("sunset", policy.sunsetAt.toUTCString()); // RFC 8594, HTTP-date
    headers.append("link", `<${policy.migrationGuide}>; rel="deprecation"; type="text/html"`);
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  };
}
```

وعلى جانب العميل، يحوّل غلاف رقيق حول `fetch` الترويسات إلى تحذيرات تظهر في سجلات المُدمِج ولوحات معلوماته الخاصة، وهو المكان الذي سيلاحظها فيه فريق مشغول فعلًا.

```typescript
interface DeprecationNotice {
  url: string;
  deprecatedSince?: Date;
  sunset?: Date;
  info?: string;
}

function parseDeprecation(value: string | null): Date | undefined {
  const match = value?.match(/^@(-?\d+)$/); // RFC 9745 structured date
  return match ? new Date(Number(match[1]) * 1000) : undefined;
}

function parseLink(header: string | null, rel: string): string | undefined {
  const pattern = new RegExp(`<([^>]+)>[^,]*rel="?${rel}"?`);
  return header?.match(pattern)?.[1];
}

export function createApiClient(report: (notice: DeprecationNotice) => void) {
  const alreadyReported = new Set<string>();
  return async (input: string, init?: RequestInit): Promise<Response> => {
    const response = await fetch(input, init);
    const deprecation = response.headers.get("deprecation");
    const sunset = response.headers.get("sunset");
    if ((deprecation || sunset) && !alreadyReported.has(new URL(input).pathname)) {
      alreadyReported.add(new URL(input).pathname);
      report({
        url: input,
        deprecatedSince: parseDeprecation(deprecation),
        sunset: sunset ? new Date(sunset) : undefined,
        info: parseLink(response.headers.get("link"), "deprecation"),
      });
    }
    return response;
  };
}

const api = createApiClient((notice) =>
  console.warn(`Deprecated API in use: ${notice.url}; sunset ${notice.sunset?.toISOString() ?? "unannounced"}; see ${notice.info ?? "provider docs"}`),
);
const tracking = await api("https://api.example.com/v1/shipments/SHP-2231/track");
```

مع هذا في مكانه، كان بائع التجزئة من المشكلة سيرى تحذيرًا في سجلاته لسنة، وكان المزوّد سيعرف أن مفتاح واجهته البرمجية آخر مستخدم كثيف، وكان انقطاع جزئي لثلاثين دقيقة في نوفمبر سيجعل الاعتمادية مستحيلة التفويت قبل يناير.

## متى تستخدمه

- تحتاج إزالة أو استبدال نقطة، أو حقل، أو معامل، أو إصدار قد يستخدمه عملاء خارجيون أو من فرق أخرى.
- الواجهة البرمجية عامة أو موجهة للشركاء، ولا تستطيع تنسيق نشر متزامن مع كل عميل.
- للميزة كلفة حمل حقيقية: تعرض أمني، أو اعتمادية علوية تزول، أو صيانة كبيرة.
- تحتفظ بعدة إصدارات واجهة برمجية وتحتاج إحالة الأقدم إلى التقاعد وفق جدول.
- تريد بناء سمعة للتغيير المتوقع تجعل المُدمِجين مرتاحين لتبني الميزات الجديدة.

## متى لا تستخدمه

- كل العملاء في قاعدة كود واحدة أو يُنشرون معًا. غيّر الكود والمستدعين في إيداع واحد؛ ويغطي [التوسيع والتقليص](../التوسيع-والتقليص/) التسلسل الآمن.
- الميزة في مرحلة تجريبية صراحة أو ألفا تسمح سياستها بالإزالة دون إشعار. أعلنها رغم ذلك، لكن فترة غروب طويلة غير مستحقة.
- تتطلب مسألة أمنية عاجلة إزالة فورية. تصرّف أولًا، وتواصل بوضوح، واقبل الكسر؛ عملية الإهمال للتغيير المخطط.
- لا تريد إلا تغيير السلوك بتوافق، مثل إضافة حقل اختياري. هذا ليس إهمالًا؛ سيمتصه عملاء [القارئ المتسامح](../القارئ-المتسامح/) حسنو السلوك.
- تستبدل نظامًا قديمًا كاملًا تدريجيًا. هذا [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/) على مستوى النظام؛ والإهمال أداة واحدة يستخدمها للواجهات المفردة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يحصل العملاء على إشعار مسبق مقروء آليًا | يجب أن تجري المسارات القديمة والجديدة جنبًا إلى جنب لأشهر |
| تُبنى قرارات الإزالة على استخدام مقيس | يتطلب تعريف العملاء وتحليلات الاستخدام |
| تبني السياسة المتوقعة الثقة مع المُدمِجين | تبطئ فترات الإشعار الطويلة التنظيف وإعادة التصميم |
| تُظهر الانقطاعات الجزئية التكاملات المنسية قبل فوات الأوان | تسبب الانقطاعات الجزئية أخطاءً عمدًا وتحتاج تواصلًا حذرًا |
| يحوّل `410 Gone` برابط ترحيل الكسر إلى إرشاد | يتجاهل بعض العملاء كل إشارة حتى يوم الكسر |

التوتر المحوري بين حاجة المزوّد إلى المضي قدمًا وحاجة العملاء إلى الاستقرار. تبقي الجداول الزمنية القصيرة قاعدة الكود نظيفة لكنها تكسر المُدمِجين وتآكل الثقة؛ وتحمي الطويلة العملاء لكنها تجعل كل خطأ دائمًا. وتحسم سياسة منشورة معظم الجدال مقدمًا: حالما يعرف الجميع القواعد، يصبح كل إهمال مشكلة تنفيذ لا تفاوضًا. وتحسم بيانات الاستخدام الباقي، لأن اللحظة الصحيحة لإزالة شيء هي حين يكون المستدعون الباقون معروفين، ومُتصلًا بهم، وقليلين.

## ملاحظات التنفيذ

- **أبقِ التواريخ متسقة.** يجب أن يأتي تاريخ الغروب بعد تاريخ الإهمال، وينبغي أن يطابق كلاهما توثيقك والسياسة التي نشرتها.
- **تختلف صيغ الترويسات.** يستخدم `Deprecation` (RFC 9745) تاريخًا منظمًا مثل `@1767225599`؛ ويستخدم `Sunset` (RFC 8594) تاريخ HTTP. وتبنى بعض المزوّدين `Deprecation` من مسودات أبكر بتاريخ HTTP أو قيمة منطقية، فينبغي أن يعالج العملاء المتسامحون أكثر من صيغة.
- **عرّف العملاء.** تتبع الاستخدام جيد بقدر جودة تعريف العملاء فقط. اطلب مفاتيح الواجهة البرمجية أو معرّفات عملاء OAuth، وشجّع `User-Agent` ذا معنى.
- **أهمل الحقول، لا النقاط فقط.** علّم الخصائص `deprecated: true` في المخطط، وسجّل استخدامها، وتوقف عن ملئها فقط بعد تاريخ الغروب. وتخبرك [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/) بالضبط أي المستهلكين لا يزالون يقرؤون حقلًا.
- **أعلن عبر عدة قنوات.** سجلات التغييرات، والبريد إلى مالكي المفاتيح، ولافتات لوحات المعلومات، وملاحظات إصدار SDK، والترويسات نفسها. لا تصل قناة واحدة إلى الجميع.
- **خطط للانقطاعات الجزئية بعناية.** أعلنها، وابدأ قصيرًا، وجدولها في ساعات العمل حين يستطيع المالكون التفاعل، واجعل رسالة الخطأ تشير مباشرة إلى دليل الترحيل.
- **احتفظ بشاهد القبر.** بعد التقاعد، قدّم `410 Gone` برابط لأشهر قبل حذف المسار، حتى يحصل المستدعون المتأخرون على إرشاد لا لغز.
- **اجعل البوابة تقوم بالعمل.** تركيز الترويسات، والمقاييس، واستجابات `410` في [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/) يبقي الخدمات خالية من منطق دورة الحياة.

## استخدامات معروفة

- ينشر Kubernetes سياسة إهمال رسمية بفترات دعم دنيا لكل مستوى استقرار، ومنذ الإصدار 1.19، يعيد ترويسة تحذير حين يستدعي العملاء واجهات برمجية مُهمَلة، يعرضها `kubectl`.
- تدعم واجهة GitHub البرمجية REST كل إصدار واجهة برمجية قائم على التاريخ لمدة 24 شهرًا على الأقل بعد إصدار أحدث، وترسل ترويستي `Deprecation` و`Sunset` بينما يقترب إصدار من نهايته، وتعيد `410 Gone` بعدها.
- تعرّف واجهات Google البرمجية مستويات الاستقرار وتوقعات الإهمال في AIP-181 وAIP-185.
- تثبّت Stripe كل حساب على إصدار واجهة برمجية مؤرخ وتوثّق الترقيات بين الإصدارات، فيبقى السلوك القديم متاحًا حتى يختار المُدمِج الانتقال.
- تعرض أدوات التوثيق علم `deprecated` في OpenAPI وتحترمه مولّدات كود كثيرة، تعلّم الدوال المولّدة مُهمَلة.

## أنماط ذات صلة

- [إصدارات واجهة برمجة التطبيقات](../إصدارات-واجهة-برمجة-التطبيقات/): ينشئ الخلف الذي ينتقل إليه العملاء؛ ويحيل الإهمال السلف إلى التقاعد.
- [التوسيع والتقليص](../التوسيع-والتقليص/): إيقاع التوسيع، والترحيل، والإزالة نفسه للمخططات والواجهات الداخلية حيث تتحكم في كل المستدعين.
- [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/): يستبدل نظامًا كاملًا تدريجيًا، مهملًا واجهاته قطعة قطعة.
- [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/): تكشف أي المستهلكين يعتمدون على ماذا، ما يجعل قرارات الإزالة آمنة.
- [القارئ المتسامح](../القارئ-المتسامح/): يجعل العملاء الذين يتجاهلون الحقول المجهولة التغيير الإضافي بلا ألم ويقللون الحاجة إلى الإهمالات.
- [تفاصيل المشكلة](../تفاصيل-المشكلة/): صيغة الجسم لاستجابات `410 Gone` والانقطاعات الجزئية.
- [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/): مكان طبيعي لإضافة ترويسات الإهمال وجمع الاستخدام.

## المراجع وقراءات إضافية

- S. Dalal وE. Wilde، RFC 9745، «The Deprecation HTTP Response Header Field»، IETF، 2025. <https://www.rfc-editor.org/rfc/rfc9745>
- E. Wilde، RFC 8594، «The Sunset HTTP Header Field»، IETF، 2019. <https://www.rfc-editor.org/rfc/rfc8594>
- Google، «AIP-185: API Versioning»، API Improvement Proposals. <https://google.aip.dev/185>
- Google، «AIP-180: Backwards compatibility»، API Improvement Proposals. <https://google.aip.dev/180>
- Kubernetes، «Kubernetes Deprecation Policy»، توثيق Kubernetes. <https://kubernetes.io/docs/reference/deprecation-policy/>
- Kubernetes، «Warning: Helpful Warnings Ahead»، مدونة Kubernetes، 2020. <https://kubernetes.io/blog/2020/09/03/warnings/>
- GitHub، «API Versions»، GitHub Docs. <https://docs.github.com/en/rest/about-the-rest-api/api-versions>
- Olaf Zimmermann وMirko Stocker وDaniel Lübke وUwe Zdun وCesare Pautasso، *Patterns for API Design*، Addison-Wesley، 2022. يغطي أنماط التطور بما فيها Aggressive Obsolescence، وLimited Lifetime Guarantee، وTwo in Production. <https://www.informit.com/store/patterns-for-api-design-simplifying-integration-with-9780137670109>
- Titus Winters وTom Manshreck وHyrum Wright (محررون)، *Software Engineering at Google*، O'Reilly Media، 2020. يتضمن فصلًا عن الإهمال.
- Hyrum Wright، «Hyrum's Law». <https://www.hyrumslaw.com/>
