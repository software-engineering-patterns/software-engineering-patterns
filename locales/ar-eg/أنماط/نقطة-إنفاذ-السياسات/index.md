---
title: نقطة إنفاذ السياسات
slug: نقطة-إنفاذ-السياسات
category: security
kind: pattern
summary: ضع نقطة تفتيش واحدة لا مفر منها أمام الموارد المحمية تسأل نقطة قرار منفصلة هل كل طلب مسموح وتفرض الإجابة.
aliases:
  - نقطة إنفاذ السياسات
  - فصل PEP عن PDP
  - التفويض المُخرَج
  - Policy Enforcement Point
  - PEP
  - PEP/PDP split
  - Externalized authorization
tags:
  - authorization
  - access-control
  - policy
  - architecture
related:
  - الوساطة-الكاملة
  - التحكم-في-الوصول-القائم-على-السمات
  - التحكم-في-الوصول-القائم-على-الأدوار
  - السياسة-كشيفرة
  - حارس-البوابة
  - بوابة-واجهة-برمجة-التطبيقات
  - الحاوية-الجانبية
  - المعترض
---
# نقطة إنفاذ السياسات

## ملخص

نقطة إنفاذ السياسات (PEP) المكوّن الذي يعترض كل طلب إلى مورد محمي، ويسأل نقطة قرار السياسات (PDP) هل الطلب مسموح، ثم يفرض الإجابة: يمرر الطلب، أو يرفضه، أو ينفذ الشروط الملحقة بالقرار. يتيح فصل الإنفاذ عن القرار تغيير قواعد التفويض دون تغيير كل خدمة، ويتيح لسياسة واحدة حكم مواقع إنفاذ كثيرة. وتأتي المصطلحات من الشبكات القائمة على السياسات في IETF (RFC 2753) ومعيار XACML من OASIS.

## أسماء أخرى

PEP، وفصل PEP عن PDP (PEP/PDP split)، والتفويض المُخرَج (externalized authorization). وفي أدبيات انعدام الثقة PEP البوابة أمام كل مورد؛ وفي شبكات الخدمات كثيرًا ما تكون وكيلًا في [الحاوية الجانبية](../الحاوية-الجانبية/).

## الغرض

ضمان فحص كل وصول إلى مورد، بتوجيهه عبر نقطة إنفاذ لا يمكن تجاوزها، مع إبقاء منطق من يجوز له فعل ماذا في نقطة قرار منفصلة مُدارة مركزيًا.

## المشكلة

لشركة تأمين ثلاثون خدمة: المطالبات، والوثائق، والمدفوعات، والمستندات، وملفات العملاء. نمّت كلٌّ منها كود تفويضها الخاص. تفحص خدمة المطالبات `if (user.roles.includes("adjuster"))` في متحكماتها. وتفحص خدمة المستندات الملكية في بند SQL `WHERE`. ولخدمة المدفوعات تجاوز إداري أُضيف أثناء حادثة ولم يُزل قط. ونسيت خدمة التقارير فحص أي شيء على نقطة نهاية التصدير، وهكذا نزّل متدرب كل مطالبة في الولاية.

الآن تصل لائحة: لا يجوز لمقدّري الأضرار عرض المطالبات إلا في الولايات التي يحملون فيها ترخيصًا، ويجب تسجيل أي وصول إلى المرفقات الطبية للمراجعة. ولا يستطيع فريق الأمن الإجابة عن «أين نفحص الوصول إلى المطالبات؟» لأن الإجابة «في أربعين مكانًا، بشكل مختلف». ويعني تغيير القاعدة ثلاثين طلب سحب، وثلاثين عملية نشر، ولا ثقة في أن المسار الحادي والثلاثين مغطى.

المشكلات مختلطة. القرار مبعثر عبر الكود، والإنفاذ يعتمد على تذكر كل مطور استدعاء الفحص الصحيح على كل مسار. ولهذا السبب بالضبط تصدّر التحكم في الوصول المكسور قائمة OWASP Top 10 لمخاطر تطبيقات الويب منذ 2021.

## السياق والقوى المؤثرة

- **الوساطة الكاملة.** يجب فحص كل وصول، في كل مرة (انظر [الوساطة الكاملة](../الوساطة-الكاملة/)). ومسار منسي واحد اختراق.
- **تتغير السياسة أسرع من الكود.** تتحرك اللوائح، والعقود، والهياكل التنظيمية؛ وينبغي ألا تحتاج الخدمات إعادة النشر لمواكبتها.
- **الاتساق.** ينبغي أن يحصل الطلب نفسه على الإجابة نفسها من كل خدمة.
- **المعرفة المحلية.** لا تعرف إلا الخدمة أي مورد يمسه الطلب وما سماته.
- **الكمون والتوفر.** يضيف استدعاء قرار بعيد عند كل طلب أجزاء من الثانية واعتمادية جديدة قد تخفق.
- **قابلية التدقيق.** تحتاج فرق الأمن مكانًا واحدًا يسجّل ما سُئل وما قُرر.
- **السلوك الآمن عند الفشل.** حين يتعذر بلوغ نقطة القرار، فالافتراضي الآمن الرفض، ما قد يحوّل انقطاع خدمة السياسات إلى انقطاع منتج.

## الحل

قسّم التفويض إلى أدوار بمسؤوليات ضيقة، المعمارية التي يصفها XACML وNIST SP 800-162:

- **نقطة إنفاذ السياسات (PEP)**: تقع في مسار الطلب. تبني طلب قرار (الفاعل، والفعل، والمورد، والسياق)، وترسله إلى PDP، وتفرض النتيجة. ولا تحتوي منطق سياسات.
- **نقطة قرار السياسات (PDP)**: تقيّم السياسات مقابل طلب القرار وتعيد سماحًا، أو رفضًا، أو «غير منطبق»، اختياريًا مع **التزامات** (أشياء يجب أن تفعلها PEP، مثل التسجيل أو الحجب) و**نصائح** (أشياء يجوز لها فعلها).
- **نقطة معلومات السياسات (PIP)**: توفر السمات التي يفتقر إليها الطلب، مثل الولايات المرخص فيها للمستخدم أو ولاية المطالبة القضائية.
- **نقطة إدارة السياسات (PAP)**: حيث تُكتب السياسات، وتُراجع، وتُصدّر، وتُوزع على نقاط القرار.

عقد PEP صارم. يجب أن تكون على كل مسار إلى المورد. ويجب أن تعامل أي شيء غير سماح صريح (رفض، أو غير منطبق، أو انتهاء مهلة، أو استجابة مشوهة، أو التزام مجهول) رفضًا. ويجب أن تنفذ الالتزامات قبل إطلاق الاستجابة، أو ترفض الطلب إن لم تستطع.

يمكن أن تعيش نقاط الإنفاذ على عدة طبقات، كثيرًا أكثر من واحدة في الوقت نفسه: عند الطرف في [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/) أو [حارس البوابة](../حارس-البوابة/)، وبجانب كل خدمة وكيلًا جانبيًا، وداخل كل خدمة وسيطًا أو [المعترض](../المعترض/)، أو عند طبقة البيانات أمانًا على مستوى الصفوف. تنتمي الفحوص الخشنة («هل هذا رمز موظف صالح لواجهة المطالبات البرمجية؟») إلى الطرف؛ وتنتمي الفحوص الدقيقة («هل يجوز لهذا المقدّر قراءة المطالبة 7781؟») إلى حيث يُعرف المورد.

## البنية

```mermaid
sequenceDiagram
    participant C as Client
    participant PEP as Policy enforcement point
    participant PDP as Policy decision point
    participant PIP as Policy information point
    participant S as Protected service
    C->>PEP: GET /claims/7781/attachments/3
    PEP->>PEP: Authenticate, build decision request
    PEP->>PDP: subject, action, resource, context
    PDP->>PIP: Fetch licensed states, claim jurisdiction
    PIP-->>PDP: Attributes
    PDP-->>PEP: Permit, obligation: log-medical-access
    PEP->>PEP: Fulfill obligation (write audit record)
    PEP->>S: Forward request
    S-->>PEP: Attachment
    PEP-->>C: 200 OK
```

لا يبلغ العميل الخدمة أبدًا إلا عبر PEP. تعرف PEP كيف تصف الطلب وكيف تفرض قرارًا، لكن لا شيء عن سبب اتخاذ القرار. وتعرف PDP السياسات لكنها لا تمس المورد أبدًا. ولو أجابت PDP بالرفض، أو لم تجب خلال المهلة، لأعادت PEP `403` (أو `503`) دون الاتصال بالخدمة.

## مثال

وسيط TypeScript هذا PEP لخدمة HTTP. يصف كل طلب، ويستدعي PDP بمهلة، ويخزن السماحات مؤقتًا لفترة قصيرة، ويخفق مغلقًا، ويستوفي الالتزامات قبل استدعاء المعالج. ويتبع استدعاء PDP شكل واجهة البيانات البرمجية في Open Policy Agent: يُغلّف الطلب في `input` ويعود القرار في `result`.

```typescript
interface DecisionRequest {
  subject: { id: string; roles: readonly string[]; tenantId: string };
  action: string;
  resource: { type: string; id: string; attributes?: Record<string, unknown> };
  context: { ip: string; time: string };
}

interface DecisionResponse {
  decision: "permit" | "deny" | "not-applicable";
  obligations?: readonly string[];
  reason?: string;
}

interface HttpRequest {
  method: string;
  path: string;
  ip: string;
  principal?: { id: string; roles: readonly string[]; tenantId: string };
}

interface HttpResponse { status: number; body: unknown }
type Handler = (req: HttpRequest) => Promise<HttpResponse>;

type ObligationHandler = (req: DecisionRequest) => Promise<void>;

interface PepOptions {
  pdpUrl: string;
  timeoutMs: number;
  permitCacheTtlMs: number;
  describe: (req: HttpRequest) => { action: string; resource: DecisionRequest["resource"] };
  obligations: Record<string, ObligationHandler>;
  audit: (entry: { request: DecisionRequest; response: DecisionResponse | null; enforced: "allow" | "deny" }) => void;
}

export function policyEnforcementPoint(options: PepOptions, handler: Handler): Handler {
  const cache = new Map<string, { response: DecisionResponse; expires: number }>();

  async function decide(request: DecisionRequest): Promise<DecisionResponse | null> {
    const key = JSON.stringify([request.subject, request.action, request.resource]);
    const hit = cache.get(key);
    if (hit && hit.expires > Date.now()) return hit.response;

    try {
      const res = await fetch(options.pdpUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ input: request }),
        signal: AbortSignal.timeout(options.timeoutMs),
      });
      if (!res.ok) return null;
      const body = (await res.json()) as { result?: DecisionResponse };
      const response = body.result;
      if (!response) return null; // undefined policy path or malformed answer
      // Cache only plain permits; denials and obligations are always re-evaluated.
      if (response.decision === "permit" && !response.obligations?.length) {
        cache.set(key, { response, expires: Date.now() + options.permitCacheTtlMs });
      }
      return response;
    } catch {
      return null; // timeout, network error, bad JSON
    }
  }

  return async (req) => {
    if (!req.principal) return { status: 401, body: { error: "unauthenticated" } };

    const { action, resource } = options.describe(req);
    const decisionRequest: DecisionRequest = {
      subject: req.principal,
      action,
      resource,
      context: { ip: req.ip, time: new Date().toISOString() },
    };

    const response = await decide(decisionRequest);
    if (response?.decision !== "permit") {
      options.audit({ request: decisionRequest, response, enforced: "deny" });
      return response === null
        ? { status: 503, body: { error: "authorization unavailable" } }
        : { status: 403, body: { error: "forbidden" } };
    }

    for (const name of response.obligations ?? []) {
      const fulfill = options.obligations[name];
      if (!fulfill) {
        options.audit({ request: decisionRequest, response, enforced: "deny" });
        return { status: 403, body: { error: `unsupported obligation ${name}` } };
      }
      await fulfill(decisionRequest); // if this throws, the request fails
    }

    options.audit({ request: decisionRequest, response, enforced: "allow" });
    return handler(req);
  };
}
```

توصيله بخدمة المطالبات. تربط الدالة `describe` المسارات بالأفعال والموارد؛ وهي الجزء الوحيد الخاص بالخدمة.

```typescript
declare function writeMedicalAccessLog(req: DecisionRequest): Promise<void>;
declare function getClaimAttachment(claimId: string, attachmentId: string): Promise<Uint8Array>;

const describeClaimsRequest = (req: HttpRequest) => {
  const match = /^\/claims\/([\w-]+)\/attachments\/([\w-]+)$/.exec(req.path);
  if (match) {
    return {
      action: req.method === "GET" ? "claim-attachment:read" : "claim-attachment:write",
      resource: { type: "claim-attachment", id: `${match[1]}/${match[2]}` },
    };
  }
  return { action: "unknown", resource: { type: "unknown", id: req.path } }; // PDP will not permit
};

const getAttachment: Handler = async (req) => {
  const [, , claimId, , attachmentId] = req.path.split("/");
  return { status: 200, body: await getClaimAttachment(claimId ?? "", attachmentId ?? "") };
};

export const protectedGetAttachment = policyEnforcementPoint(
  {
    pdpUrl: "http://localhost:8181/v1/data/claims/authz",
    timeoutMs: 150,
    permitCacheTtlMs: 5_000,
    describe: describeClaimsRequest,
    obligations: { "log-medical-access": writeMedicalAccessLog },
    audit: (entry) => console.info(JSON.stringify({ type: "authz", ...entry })),
  },
  getAttachment,
);

const result = await protectedGetAttachment({
  method: "GET",
  path: "/claims/7781/attachments/3",
  ip: "10.2.4.19",
  principal: { id: "adjuster-55", roles: ["adjuster"], tenantId: "northwind-insurance" },
});
```

يشير عنوان URL لـPDP إلى حاوية جانبية محلية فيبقى استدعاء القرار على المضيف نفسه. وتعيش قاعدة الترخيص والتزام التسجيل الطبي في السياسة، لا في هذا الكود. وحين تتغير اللائحة مجددًا، يحدّث فريق الأمن حزمة السياسات، وتلتقطها كل خدمة تفرض عبر هذا الوسيط.

## متى تستخدمه

- حين يجب أن تطبق خدمات أو نقاط نهاية كثيرة قواعد التفويض نفسها، وتريد مصدر سياسات واحدًا بمواقع إنفاذ كثيرة.
- حين تتغير السياسات على جدول مختلف عن كود التطبيق، أو يملكها فريق أمن أو امتثال منفصل.
- حين تحتاج سجل تدقيق واحدًا لكل قرار تفويض.
- حين تتبنى [التحكم في الوصول القائم على السمات](../التحكم-في-الوصول-القائم-على-السمات/) أو خدمة علاقات مركزية وتحتاج طريقة منضبطة لاستشارتها من الخدمات.
- حين تتطلب [معمارية انعدام الثقة](../معمارية-انعدام-الثقة/) بوابة أمام كل مورد بدلًا من شبكة داخلية موثوقة.

## متى لا تستخدمه

- لتطبيق واحد بفحوص أدوار بسيطة. فدالة محلية مثل `authz.demand(user, "refund:approve")` هي أصلًا PEP وPDP داخل العملية؛ وتضيف خدمة قرار منفصلة كمونًا وأنماط إخفاق بلا مقابل.
- للقرارات التي تحتاج معرفة عميقة بحالة النطاق في منتصف معاملة (مثل ثابت عبر عدة تجميعات). تلك قواعد عمل، لا سياسة وصول؛ أبقها في نموذج النطاق.
- للمسارات الآنية الصارمة حيث حتى استدعاء حاوية جانبية محلية بطيء جدًا ويمكن ترجمة السياسات في الخدمة بدلًا من ذلك.
- بديلًا عن المصادقة. تحتاج PEP طرفًا مصادقًا لتصفه؛ والتحقق من الهوية خطوة منفصلة (انظر [رمز الوصول](../رمز-الوصول/)).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تجعل نقطة الاختناق الواحدة الفحوص المفقودة مرئية ونادرة | تضيف قفزة شبكية أو حاوية جانبية إلى كل طلب |
| تتغير السياسات دون إعادة نشر الخدمات | تصبح نقطة القرار اعتمادية حرجة؛ ويحوّل الإخفاق المغلق انقطاعها إلى انقطاعك |
| قرارات متسقة ومسار تدقيق مركزي | لا يزال وصف الطلبات جيدًا (معرّفات الموارد، والسمات) يحتاج كودًا لكل خدمة |
| فصل واضح للمهام بين المطورين ومؤلفي السياسات | يقايض التخزين المؤقت للقرارات الطزاجة بالسرعة وقد يؤخر الإلغاء |
| يمكن ترصيص الإنفاذ: الطرف، والحاوية الجانبية، وداخل العملية، والبيانات | تعطي نقاط الإنفاذ الخشنة عند الطرف ثقة زائفة إن كانت الفحوص الدقيقة مفقودة |

التوتر المحوري بين المركزية والتوفر. تعطي نقطة قرار مركزية الاتساق والحوكمة، وتضع أيضًا استدعاءً بعيدًا على المسار الحرج لكل طلب، فتعني PDP بطيئة أو غير متاحة منتجًا بطيئًا أو غير متاح. وتحسم معظم عمليات النشر الناضجة هذا بتوزيع السياسة لا القرارات: تنشر PAP حزم سياسات موقعة، وتشغّل كل خدمة PDP محلية (حاوية جانبية أو مكتبة مدمجة)، وتُتخذ القرارات على المضيف نفسه من أحدث حزمة. تبقى PEP بسيطة؛ وتبقى PDP قريبة.

## ملاحظات التنفيذ

- **اجعل التجاوز مستحيلًا.** ضع PEP حيث يجب أن تتدفق كل الحركة: وسيط على مستوى الإطار يُطبق افتراضيًا، أو سياسة شبكة لا تقبل الحركة إلا عبر الحاوية الجانبية، أو أمان على مستوى الصفوف في قاعدة البيانات. وينبغي أن يتطلب الإلغاء الاختياري تعليقًا توضيحيًا مرئيًا ومراجعًا.
- **أخفق مغلقًا، وافصل رموز الحالة.** أعد `403` للرفض و`503` لـ«تعذر القرار» حتى تميّز المراقبة مشكلة سياسات عن انقطاع (انظر [الإعدادات الافتراضية الآمنة عند الفشل](../الإعدادات-الافتراضية-الآمنة-عند-الفشل/)).
- **عامل الالتزامات المجهولة رفضًا.** PEP تتجاهل بصمت «احجب رقم الضمان الاجتماعي» أسوأ من عدم وجود PEP.
- **خزّن مؤقتًا بحذر.** خزّن السماحات لثوانٍ على الأكثر، وخزّن الرفض لفترة قصيرة إن فعلت أصلًا، ولا تخزّن أبدًا القرارات التي تحمل التزامات. وانتبه لفجوات [وقت الفحص إلى وقت الاستخدام](https://en.wikipedia.org/wiki/Time-of-check_to_time-of-use) بين القرار والفعل.
- **رشّح المجموعات عند طبقة البيانات.** لنقاط نهاية القوائم، اطلب من PDP مرشحًا (تقييم جزئي) وطبقه في الاستعلام، بدلًا من فحص كل صف بعد تحميله.
- **سجّل مدخلات القرار ومخرجاته** بمعرّف ارتباط، واحجب السمات الحساسة. هذه السجلات [مسار التدقيق](../مسار-التدقيق/) للتفويض.
- **اختبر السياسات منفصلة عن الإنفاذ.** اختبر السياسات وحدويًا بطلبات قرار (انظر [السياسة كشيفرة](../السياسة-كشيفرة/))، واختبر كل PEP تكامليًا لإثبات أنها ترفض حين تكون PDP معطلة أو تعيد هراءً.

## استخدامات معروفة

- يُنشر Open Policy Agent عادةً PDP محلية مع نقاط إنفاذ في Envoy (عبر مرشح التفويض الخارجي)، والتحكم في القبول في Kubernetes (Gatekeeper)، ووسطاء التطبيقات.
- يعمل مرشح `ext_authz` في Envoy وسياسات التفويض في Istio نقاط إنفاذ في الحاويات الجانبية والبوابات.
- تنفذ منتجات XACML 3.0 مثل AuthzForce وWSO2 Identity Server أدوار PEP وPDP وPIP وPAP من معيار OASIS.
- توفر خدمة Amazon Verified Permissions نقطة قرار Cedar مُدارة تستدعيها التطبيقات من نقاط إنفاذها الخاصة.
- يفرض أمان الصفوف في PostgreSQL السياسات عند طبقة البيانات، تحت كل مسار تطبيق.

## أنماط ذات صلة

- [الوساطة الكاملة](../الوساطة-الكاملة/): المبدأ الذي توجد PEP لتنفيذه.
- [التحكم في الوصول القائم على السمات](../التحكم-في-الوصول-القائم-على-السمات/) و[التحكم في الوصول القائم على الأدوار](../التحكم-في-الوصول-القائم-على-الأدوار/): نماذج تقيّمها PDP؛ ولا تبالي PEP بأيها.
- [السياسة كشيفرة](../السياسة-كشيفرة/): كيف تُكتب السياسات خلف PDP، وتُختبر، وتُشحن.
- [حارس البوابة](../حارس-البوابة/): مضيف مقوّى يتحقق من الطلبات قبل أن تبلغ الخدمات الموثوقة؛ وكثيرًا ما يستضيف PEP خشنة.
- [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/): موطن شائع لنقاط الإنفاذ الطرفية التي تفحص الرموز والنطاقات.
- [الحاوية الجانبية](../الحاوية-الجانبية/): تشغّل PEP (وكثيرًا PDP محلية) بجانب كل نسخة خدمة.
- [المعترض](../المعترض/): الآلية داخل العملية المستخدمة لوضع PEP حول المعالجات.
- [التفويض المفوَّض](../التفويض-المفوَّض/): تتحقق PEP عند خادم موارد من الرموز والنطاقات الصادرة بموجب التفويض.

## المراجع وقراءات إضافية

- R. Yavatkar وD. Pendarakis وR. Guerin، «A Framework for Policy-based Admission Control»، RFC 2753، IETF، 2000. <https://www.rfc-editor.org/rfc/rfc2753>
- OASIS، «eXtensible Access Control Markup Language (XACML) Version 3.0»، OASIS Standard، 2013. <https://docs.oasis-open.org/xacml/3.0/xacml-3.0-core-spec-os-en.html>
- Vincent C. Hu وآخرون، «Guide to Attribute Based Access Control (ABAC) Definition and Considerations»، NIST Special Publication 800-162، 2014، محدّث 2019. <https://csrc.nist.gov/pubs/sp/800/162/upd2/final>
- Scott Rose وOliver Borchert وStu Mitchell وSean Connelly، «Zero Trust Architecture»، NIST Special Publication 800-207، 2020. <https://doi.org/10.6028/NIST.SP.800-207>
- Jerome H. Saltzer وMichael D. Schroeder، «The Protection of Information in Computer Systems»، *Proceedings of the IEEE*، المجلد 63، العدد 9، 1975. <https://www.cs.virginia.edu/~evans/cs551/saltzer/>
- توثيق Open Policy Agent. <https://www.openpolicyagent.org/docs/latest/>
- توثيق Envoy، مرشح HTTP «External Authorization». <https://www.envoyproxy.io/docs/envoy/latest/configuration/http/http_filters/ext_authz_filter>
- OWASP، «A01:2021 Broken Access Control»، OWASP Top 10. <https://owasp.org/Top10/A01_2021-Broken_Access_Control/>
- ويكيبيديا، «XACML». <https://en.wikipedia.org/wiki/XACML>
