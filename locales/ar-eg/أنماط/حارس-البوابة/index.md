---
title: حارس البوابة
slug: حارس-البوابة
category: cloud
kind: pattern
summary: ضع مضيفًا مخصصًا بأدنى صلاحيات أمام خدماتك الموثوقة يتحقق من كل طلب ويعقّمه قبل تمريره، حتى لا تستطيع حافة مخترقة بلوغ مفاتيحك أو بياناتك مباشرة.
aliases:
  - حارس البوابة
  - مضيف حارس البوابة
  - الوسيط المتحقق
  - Gatekeeper
  - Gatekeeper host
  - Validating broker
tags:
  - security
  - cloud
  - defense-in-depth
  - distributed-systems
related:
  - مفتاح-الخادم
  - بوابة-واجهة-برمجة-التطبيقات
  - التفريغ-إلى-البوابة
  - الدفاع-المتعمق
  - مبدأ-أقل-الامتيازات
  - معمارية-انعدام-الثقة
  - التحقق-من-المدخلات
  - الهوية-الموحدة
---
# حارس البوابة

## ملخص

حارس البوابة مضيف صغير منشور منفصلًا يقع بين العملاء والخدمات التي تحمل بياناتك الحساسة أو بيانات اعتمادك. يقبل كل طلب، ويفحصه ويعقّمه، ولا يمرر إلا الطلبات السليمة الصيغة المفوَّضة إلى المضيف الموثوق عبر قناة خاصة. ولا يحمل حارس البوابة نفسه مفاتيح تخزين ولا منطق عمل، فالمهاجم الذي يقتحمه يكسب القليل جدًا.

## أسماء أخرى

مضيف حارس البوابة (Gatekeeper host)، والوسيط المتحقق (validating broker). ووصف إرشاد *Cloud Design Patterns* الأصلي من Microsoft الجانب الموثوق بأنه «المضيف الموثوق» (trusted host) وحارس البوابة بأنه «وسيط» (broker) بين العملاء وذلك المضيف.

## الغرض

تقليص [سطح الهجوم](https://en.wikipedia.org/wiki/Attack_surface) للخدمات الأكثر أهمية بإجبار كل الحركة العامة على المرور عبر وسيط مُحصَّن بأدنى صلاحيات يرفض كل ما هو مشوّه أو غير مفوَّض قبل أن يقترب من الأسرار أو البيانات.

## المشكلة

تخيّل واجهة برمجية لإدارة الطلبات لدى بائع تجزئة. تعمل تطبيق ويب مكشوفًا للإنترنت، وتحمل العملية نفسها سلسلة الاتصال بقاعدة بيانات الطلبات، ومفتاح توقيع رموز الاسترداد، ومفتاح حساب تخزين لملفات PDF للفواتير. وكل طلب يحط مباشرة على تلك العملية.

الآن تظهر ثغرة: علة إلغاء تسلسل في مكتبة JSON، أو اجتياز مسارات في نقطة نهاية تنزيل الملفات، أو خلل حقن ترويسات في مساعد تسجيل. ولأن الشيفرة الموجهة للعموم والشيفرة ذات الصلاحيات هي العملية نفسها، يسلّم استغلال واحد المهاجمَ بيانات اعتماد قاعدة البيانات ومفتاح التخزين في خطوة واحدة. لا يوجد خط ثانٍ لعبوره. والأمر نفسه يحدث مع مشكلات أقل دراماتيكية: يرسل عميل جسمًا بحجم 200 ميغابايت أو JSON عميق التداخل، فتنفق العملية التي ينبغي أن تخدم الطلبات ذاكرتها في تحليل القمامة.

تستطيع مواصلة ترقيع كل نقطة نهاية، لكن المشكلة البنيوية تبقى. فالمكوّن الذي يتحدث إلى الغرباء هو نفسه المكوّن الذي يحمل المفاتيح.

## السياق والقوى المؤثرة

- **تُهاجم النقاط العامة باستمرار.** أي عملية موجهة للإنترنت سترى مُدخلات مشوّهة، ومسحًا، ومحاولات استغلال كل يوم.
- **تريد الأسرار العيش بعيدًا عن الحافة.** ينبغي أن تقبع بيانات اعتماد قواعد البيانات، ومفاتيح التوقيع، ومفاتيح التخزين في عملية لا يصلها المُدخل غير الموثوق دون ترشيح.
- **التحقق متكرر وسهل النسيان.** حدود الحجم، وفحوص نوع المحتوى، وفحوص المخطط، ونظافة الترويسات هي نفسها لنقاط نهاية كثيرة وتُتخطى حين يكتبها كل فريق يدويًا.
- **كل قفزة تكلف تأخيرًا ومالًا.** يضيف المضيف المنفصل رحلة شبكة، ونشرًا آخر، وشيئًا آخر للتوسيع.
- **صار حارس البوابة نقطة اختناق.** إن أخفق أو لم يستطع المواكبة، يكون التطبيق كله غير متاح.
- **ينجرف التحقق في مكانين.** يجب أن يتفق حارس البوابة والمضيف الموثوق على شكل الطلب الصالح، وإلا رفض أحدهما ما يقبله الآخر.

## الحل

قسّم التطبيق إلى دورين يعملان على مضيفين مختلفين بصلاحيات مختلفة.

- **حارس البوابة**: المكوّن الوحيد ذو نقطة نهاية عامة. ينهي اتصال العميل، ويصادق المستدعي (أو يتحقق من رمز أصدره مزوّد هوية)، ويتحقق من شكل الطلب، ويفرض حدود الحجم والمعدل، ويزيل أو يعيد كتابة الترويسات التي ينبغي ألا يتحكم فيها العميل، ويمرر الطلب المنظَّف. لا وصول له إلى التخزين، ولا أسرار سوى ما يحتاجه ليصادق نفسه لدى المضيف الموثوق، ولا منطق عمل.
- **المضيف الموثوق**: الخدمة التي تحمل الوصول إلى البيانات والأسرار. لا تقبل الاتصالات إلا من حارس البوابة، عبر شبكة داخلية أو بـ[المصادقة المتبادلة](https://en.wikipedia.org/wiki/Mutual_authentication) (mutual TLS)، ولا تقبلها مباشرة من العملاء أبدًا.
- **القناة الخاصة**: المسار الشبكي بين الاثنين، مُحكم بقواعد شبكة حتى لا يستطيع شيء آخر بلوغ المضيف الموثوق.
- **العميل**: أي شيء في الخارج، موثوقًا كان أم لا.

المقصود هو العزل. فإن اختُرق حارس البوابة، يحمل المهاجم صندوقًا لا يستطيع إرسال إلا المجموعة الضيقة نفسها من الطلبات التي كان يُسمح لحارس البوابة بإرسالها إلى المضيف الموثوق. ولا يزال المضيف الموثوق يتحقق من مُدخلاته (فهذا [الدفاع المتعمق](../الدفاع-المتعمق/)، لا بديل عنه)، لكنه لم يعد يواجه الإنترنت المفتوح.

## البنية

```mermaid
flowchart LR
    C[Client] -->|HTTPS, untrusted| G[Gatekeeper<br/>validate, sanitize,<br/>authenticate]
    G -->|rejected| C
    G -->|private network, mTLS| T[Trusted host<br/>business logic]
    T --> DB[(Orders database)]
    T --> S[(Invoice storage)]
    KV[Secrets] -.-> T
```

لا يرى العميل إلا حارس البوابة. ويرفض حارس البوابة طلبًا بخطأ عام أو يمرر نسخة مطبَّعة منه عبر القناة الخاصة. ولا يستطيع قراءة الأسرار وبلوغ مخازن البيانات إلا المضيف الموثوق. وتفرض قواعد الشبكة، لا الشيفرة وحدها، أن المضيف الموثوق لا يقبل حركة من أي مكان سوى حارس البوابة.

## مثال

يستخدم حارس البوابة أدناه النوعين القياسيين للويب `Request` و`Response` (المتاحين في Node.js 18 وما بعده، وDeno، وBun). ويعالج نقطة نهاية للاسترداد: يفحص الطريقة والمسار مقابل قائمة سماح، ويحد حجم الجسم، ويتحقق من شكل JSON، ويتحقق من رمز المستدعي عبر متحقق محقون، ويمرر طلبًا معاد بناؤه ببيانات اعتماد خدمته. ولا يمرر ترويسات العميل عشوائيًا أبدًا.

```typescript
type Route = {
  method: "GET" | "POST";
  pattern: RegExp;
  maxBodyBytes: number;
  validate?: (body: unknown) => string | null; // returns an error message or null
  requiredScope: string;
};

interface Caller { subject: string; scopes: readonly string[] }

interface GatekeeperConfig {
  trustedBaseUrl: string;                 // internal address, unreachable from the internet
  serviceToken: () => Promise<string>;    // short-lived credential for gatekeeper -> trusted host
  verifyCaller: (bearer: string) => Promise<Caller | null>;
  routes: readonly Route[];
  log: (event: Record<string, unknown>) => void;
}

const validateRefund = (body: unknown): string | null => {
  if (typeof body !== "object" || body === null) return "body must be an object";
  const { orderId, amountCents, reason } = body as Record<string, unknown>;
  if (typeof orderId !== "string" || !/^ord_[a-z0-9]{12}$/.test(orderId)) return "invalid orderId";
  if (!Number.isInteger(amountCents) || (amountCents as number) <= 0 || (amountCents as number) > 500_000) {
    return "amountCents out of range";
  }
  if (typeof reason !== "string" || reason.length > 500) return "invalid reason";
  return null;
};

export function createGatekeeper(config: GatekeeperConfig) {
  const reject = (status: number, requestId: string) =>
    new Response(JSON.stringify({ error: status === 401 ? "unauthorized" : "bad request", requestId }), {
      status,
      headers: { "content-type": "application/json" },
    });

  return async function handle(request: Request): Promise<Response> {
    const requestId = crypto.randomUUID();
    const url = new URL(request.url);
    const route = config.routes.find((r) => r.method === request.method && r.pattern.test(url.pathname));
    if (!route) return reject(404, requestId);

    const auth = request.headers.get("authorization") ?? "";
    const caller = auth.startsWith("Bearer ") ? await config.verifyCaller(auth.slice(7)) : null;
    if (!caller) return reject(401, requestId);
    if (!caller.scopes.includes(route.requiredScope)) return reject(403, requestId);

    let body: string | undefined;
    if (request.method === "POST") {
      if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return reject(415, requestId);
      const raw = await request.arrayBuffer();
      if (raw.byteLength > route.maxBodyBytes) return reject(413, requestId);
      let parsed: unknown;
      try {
        parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw));
      } catch {
        return reject(400, requestId);
      }
      const problem = route.validate?.(parsed);
      if (problem) {
        config.log({ requestId, subject: caller.subject, rejected: problem });
        return reject(400, requestId);
      }
      body = JSON.stringify(parsed); // re-serialize: forward only what we parsed
    }

    // Build a fresh request. Client headers such as X-Forwarded-For or X-Internal-User are not copied.
    const upstream = await fetch(new URL(url.pathname + url.search, config.trustedBaseUrl), {
      method: request.method,
      body,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${await config.serviceToken()}`,
        "x-request-id": requestId,
        "x-caller-subject": caller.subject,
      },
      signal: AbortSignal.timeout(5_000),
    });

    // Do not leak internal error details to the outside.
    if (upstream.status >= 500) return reject(502, requestId);
    return new Response(upstream.body, {
      status: upstream.status,
      headers: { "content-type": upstream.headers.get("content-type") ?? "application/json", "x-request-id": requestId },
    });
  };
}
```

يبدو ربطه بخدمة الاسترداد هكذا:

```typescript
declare function verifyJwt(token: string): Promise<Caller | null>;
declare function fetchManagedIdentityToken(audience: string): Promise<string>;

const gatekeeper = createGatekeeper({
  trustedBaseUrl: "https://orders.internal.example:8443",
  serviceToken: () => fetchManagedIdentityToken("api://orders-internal"),
  verifyCaller: verifyJwt,
  log: (event) => console.info(JSON.stringify(event)),
  routes: [
    { method: "GET", pattern: /^\/orders\/ord_[a-z0-9]{12}$/, maxBodyBytes: 0, requiredScope: "orders.read" },
    { method: "POST", pattern: /^\/refunds$/, maxBodyBytes: 4_096, validate: validateRefund, requiredScope: "refunds.write" },
  ],
});

// In Deno or Bun: Deno.serve(gatekeeper) or Bun.serve({ fetch: gatekeeper }).
```

بعض الخيارات مقصودة. فجدول المسارات قائمة سماح، فنقطة النهاية التي لم يسجلها أحد غير قابلة للبلوغ. ويُحلَّل الجسم ويُعاد تسلسله، فلا تنجو من الرحلة الحيل التي تعتمد على مفاتيح مكررة أو ترميزات غريبة. ويصادق حارس البوابة لدى المضيف الموثوق برمزه قصير العمر، ولا يزال المضيف الموثوق يفوّض الإجراء لـ`x-caller-subject`، الذي لا يستطيع تصديقه إلا لأن الشبكة لا تتيح لأحد آخر تعيين تلك الترويسة.

## متى تستخدمه

- حين يعالج تطبيقك بيانات حساسة أو يحمل أسرارًا عالية القيمة (الدفع، والصحة، والهوية) ومكشوفًا للإنترنت العام.
- حين يجب أن تلبي متطلب امتثال أو تدقيق يستدعي عزل المكوّنات الموجهة للإنترنت عن مخازن البيانات.
- حين تحتاج نقاط نهاية كثيرة قواعد التحقق والتعقيم نفسها، وتريدها مطبقة باتساق في مكان واحد.
- حين تشغّل نظامًا موزعًا يجب ألا تستطيع فيه عقدة حافة مخترقة واحدة بلوغ التخزين أو خزائن المفاتيح مباشرة.
- حين تقبل حركة من شركاء أو أجهزة لا تتحكم فيها وتريد عازلًا مُحصَّنًا بينها وبين خدماتك المحورية.

## متى لا تستخدمه

- للأدوات الداخلية على شبكة خاصة بقاعدة مستخدمين صغيرة موثوقة، حيث تشتري القفزة الإضافية القليل.
- لمسارات التأخير الحرج حيث تكون رحلة شبكة إضافية غير مقبولة والمضيف الموثوق يتحقق أصلًا بدقة.
- حين تفرض [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/) موجودة أو جدار حماية تطبيقات ويب أصلًا القواعد نفسها ويعمل معزولًا عن أسرارك. فإضافة حارس بوابة ثانٍ خلفه لا تفعل إلا تكرار العمل.
- حين يحتاج العملاء وصولًا مباشرًا إلى كائنات ثنائية كبيرة. أعطهم رمزًا محدود النطاق والوقت بـ[مفتاح الخادم](../مفتاح-الخادم/) بدلًا من بث الغيغابايتات عبر متحقق.
- بديلًا عن التحقق داخل المضيف الموثوق. فإن أُغريت بإزالة الفحوص من المضيف الموثوق لأن «حارس البوابة يفعلها»، فقد خسرت الدفاع المتعمق الذي برّر النمط.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| الأسرار والتخزين غير قابلة للبلوغ من الحافة العامة | تضيف قفزة الشبكة الإضافية تأخيرًا لكل طلب |
| اختراق حارس البوابة يُغلّ القليل | خدمة أخرى للنشر، والترقيع، والمراقبة، والتوسيع |
| تحقق وتعقيم مركزيان متسقان للطلبات | نقطة إخفاق وحيدة ما لم يُشغَّل بتكرار |
| لا تستهلك الطلبات المشوّهة والكبيرة موارد المضيف الموثوق أبدًا | قد تنجرف قواعد التحقق عن توقعات المضيف الموثوق |
| نقطة تدقيق واضحة لكل طلب خارجي | قد تعامل الفرق حارس البوابة خطأً خطَّ الدفاع الوحيد |

التوتر المحوري العزل مقابل التكلفة. فكل فصل تضيفه (عملية منفصلة، ومضيف منفصل، وشبكة منفصلة، وهوية منفصلة) يجعل تصعيد الاختراق أصعب، وكلٌّ منها يضيف أيضًا تأخيرًا، وعبئًا تشغيليًا، ومكوّنًا قد يخفق. قرر بناءً على ما سيكشفه اختراق الحافة. فإن كان الجواب «قاعدة بيانات المدفوعات»، ادفع ثمن العزل. وإن كان «فهرس منتجات للقراءة فقط»، فبوابة جيدة التهيئة تكفي غالبًا.

## ملاحظات التنفيذ

- **افرض العزل في الشبكة، لا في الشيفرة فقط.** ضع المضيف الموثوق على شبكة فرعية خاصة أو خلف نقطة نهاية خاصة، ولا تسمح بالحركة الواردة إلا من هوية حارس البوابة أو نطاق عناوينه. وإلا يستطيع المهاجم ببساطة الالتفاف حوله.
- **شغّل حارس البوابة بـ[مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/).** لا مفاتيح تخزين، ولا بيانات اعتماد قواعد بيانات، ولا وصول كتابة إلى التهيئة. استخدم هوية مُدارة أو رمزًا قصير العمر لاستدعاء المضيف الموثوق.
- **فضّل قوائم السماح.** سجّل المسارات، والطرق، وأنواع المحتوى، والحقول التي تقبلها. فقوائم المنع للمُدخل «السيئ» تخسر أمام حيلة الترميز التالية.
- **أعد بناء الطلبات بدلًا من تمريرها.** انسخ الترويسات التي تقصد تمريرها فقط. وأزل كل ما قد تفسره الخدمات اللاحقة موثوقًا، مثل ترويسات الهوية أو التمرير.
- **أرجع أخطاء مملة.** اربط الإخفاقات الداخلية باستجابات عامة بمعرّف ربط؛ وسجّل التفاصيل في الداخل.
- **وسّعه وكرّره.** شغّل عدة نسخ من حارس البوابة خلف موازن حمل، وراقب تأخيره عن كثب كما تراقب تأخير المضيف الموثوق.
- **أبقه رقيقًا.** لحظة تسلل منطق العمل إلى حارس البوابة، يحتاج وصولًا إلى البيانات، ويذهب العزل.
- **اختبر بمُدخل عدائي.** اختبر حارس البوابة بالتشويش بأجسام كبيرة، وUTF-8 غير صالح، وJSON عميق التداخل، وطرق غير متوقعة، وتأكد أن لا شيء يبلغ المضيف الموثوق.

## استخدامات معروفة

- توثق Microsoft نمط حارس البوابة في Azure Architecture Center وتنفذ الجانب الشبكي بنقاط النهاية الخاصة، وقواعد الشبكات الافتراضية، والهويات المُدارة.
- تؤدي جدران حماية تطبيقات الويب مثل OWASP ModSecurity Core Rule Set وAWS WAF وAzure Web Application Firewall نصف فحص الطلبات من دور حارس البوابة أمام التطبيقات.
- تُبقي أنظمة دفع كثيرة بيئة بيانات البطاقات خلف طبقة ترميز منفصلة، حتى لا يرى أرقام البطاقات الخام إلا مكوّن صغير مدقق، ما يضيّق نطاق تقييمات PCI DSS (Payment Card Industry Data Security Standard).

## أنماط ذات صلة

- [مفتاح الخادم](../مفتاح-الخادم/): يعطي العملاء رمزًا ضيقًا محدود الوقت للوصول المباشر إلى التخزين؛ ويُبقيهم حارس البوابة بعيدًا عن التخزين كليًا. وكثيرًا ما يظهران معًا.
- [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/): نقطة دخول واحدة عامة للتوجيه، والتركيب، والشواغل الشاملة؛ وحارس البوابة أضيق ويُعرَّف بعزله عن الأسرار.
- [التفريغ إلى البوابة](../التفريغ-إلى-البوابة/): ينقل الشواغل المشتركة مثل TLS والمصادقة إلى بوابة للراحة؛ وينقل حارس البوابة التحقق إلى مضيف منفصل للأمان.
- [الدفاع المتعمق](../الدفاع-المتعمق/): المبدأ الذي يخدمه حارس البوابة؛ يضيف طبقة واحدة ويجب ألا يحل محل الأخرى.
- [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/): لا يحمل حارس البوابة إلا الأذونات التي يحتاجها لتمرير الطلبات.
- [معمارية انعدام الثقة](../معمارية-انعدام-الثقة/): تعامل كل قفزة غير موثوقة، ما يدفعك إلى مصادقة قناة حارس البوابة إلى المضيف أيضًا.
- [التحقق من المدخلات](../التحقق-من-المدخلات/): النشاط المحوري الذي يؤديه حارس البوابة نيابة عن المضيف الموثوق.
- [الهوية الموحدة](../الهوية-الموحدة/): يتيح لحارس البوابة التحقق من رموز أصدرها مزوّد هوية خارجي بدلًا من تخزين بيانات الاعتماد.

## المراجع وقراءات إضافية

- Microsoft، «Gatekeeper pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gatekeeper>
- Alex Homer وJohn Sharp وLarry Brader وMasashi Narumoto وTrent Swanson، *Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*، Microsoft patterns & practices، 2014. الفهرس الأصلي الذي قدّم النمط.
- Microsoft، «Valet Key pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/valet-key>
- Jerome H. Saltzer وMichael D. Schroeder، «The Protection of Information in Computer Systems»، *Proceedings of the IEEE*، 1975. مصدر مبدأ أدنى الصلاحيات ومبادئ التصميم المرتبطة.
- Scott Rose وOliver Borchert وStu Mitchell وSean Connelly، *Zero Trust Architecture*، NIST Special Publication 800-207، 2020. <https://csrc.nist.gov/pubs/sp/800/207/final>
- OWASP Foundation، «OWASP Top Ten». <https://owasp.org/www-project-top-ten/>
- OWASP Foundation، «Input Validation Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html>
- ويكيبيديا، «Defense in depth (computing)». <https://en.wikipedia.org/wiki/Defense_in_depth_(computing)>
