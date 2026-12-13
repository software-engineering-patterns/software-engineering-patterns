---
title: معمارية انعدام الثقة
slug: معمارية-انعدام-الثقة
category: security
kind: pattern
summary: لا تمنح ثقة ضمنية بناءً على الموقع الشبكي؛ صادق كل طلب وفوّضه بحسب مستخدمه، وعبء عمله، وجهازه، باستخدام سياق طازج وسياسة مركزية.
aliases:
  - معمارية انعدام الثقة
  - انعدام الثقة
  - نموذج أمن انعدام الثقة
  - الأمن بلا محيط
  - Zero Trust Architecture
  - Zero trust
  - Zero trust security model
  - Perimeterless security
tags:
  - access-control
  - identity
  - network-security
  - distributed-systems
related:
  - نقطة-إنفاذ-السياسات
  - tls-المتبادل
  - رمز-الوصول
  - التحكم-في-الوصول-القائم-على-السمات
  - الوساطة-الكاملة
  - الدفاع-المتعمق
  - المصادقة-متعددة-العوامل
  - مبدأ-أقل-الامتيازات
---
# معمارية انعدام الثقة

## ملخص

تتخلى معمارية انعدام الثقة (ZTA) عن افتراض أن أي شيء داخل شبكة الشركة جدير بالثقة. كل طلب، من حاسوب محمول في المكتب أو خدمة في العنقود نفسه، يُصادق ويُفوّض بحسب استحقاقه الخاص: من المستخدم، وأي عبء عمل يستدعي، وما حالة الجهاز، وأي مورد يريد. وتأتي القرارات من سياسة مركزية وتُفرض أقرب ما يمكن إلى المورد.

## أسماء أخرى

انعدام الثقة (Zero trust)، و[نموذج أمن انعدام الثقة](https://en.wikipedia.org/wiki/Zero_trust_security_model)، والأمن بلا محيط (perimeterless security). ويُسمى تنفيذ Google الداخلي BeyondCorp. وكثيرًا ما تُباع المنتجات التي تطبق الفكرة على الوصول عن بُعد باسم الوصول الشبكي بانعدام الثقة (ZTNA).

## الغرض

إزالة الموقع الشبكي مصدرًا للثقة، حتى لا يكسب مهاجم يدخل الشبكة شيئًا لم يكن ليحصل عليه من خارجها، وحتى يعتمد الوصول إلى كل مورد على هوية متحقق منها وسياق حالي.

## المشكلة

تشغّل شركة لوجستيات أدواتها الداخلية بالطريقة التقليدية. يتصل الموظفون عبر [شبكة خاصة افتراضية](https://en.wikipedia.org/wiki/Virtual_private_network) (VPN)، وبمجرد الاتصال يستطيعون بلوغ لوحة معلومات المستودع، ونظام الموارد البشرية، وخدمة الرواتب، وكلها تقبل أي طلب من نطاق العناوين الداخلي. وتستدعي الخدمات بعضها عبر HTTP عادي لأن «كله داخلي».

يصطاد مهاجم كلمة مرور VPN لمشرف مستودع واحد. ومن موطئ القدم ذلك يمسح الشبكة الداخلية، ويجد خدمة الرواتب، ويكتشف أنها تثق بأي مستدعٍ على الشبكة الفرعية الداخلية. فيغيّر الحساب المصرفي في عشرات سجلات الموظفين. ولا شيء في السجلات يبدو غير عادي: جاءت الطلبات من الداخل، فكانت موثوقة بالبناء.

هذه [الحركة الجانبية](https://en.wikipedia.org/wiki/Lateral_movement_(cybersecurity))، ونموذج المحيط يجعلها سهلة. كان الجدار الناري قشرة صلبة حول داخل لين. وجادل تقرير John Kindervag لـForrester عام 2010 الذي سمّى نموذج انعدام الثقة بهذا بالضبط: ينبغي معاملة الشبكة داخل الجدار الناري عدائية، لا منطقة آمنة. وساءت المشكلة مع انتقال العمل إلى الخدمات السحابية، والأجهزة الشخصية، والشبكات المنزلية، حيث لم يعد «الداخل» يعني شيئًا.

## السياق والقوى المؤثرة

- **تلاشى المحيط.** يعمل المستخدمون من المنزل، وتعمل الخدمات في عدة سحب، ويتصل الشركاء عبر الواجهات البرمجية. لا يوجد داخل واحد للدفاع عنه.
- **تُسرق الاعتمادات.** التصيد، والبرمجيات الخبيثة، والرموز المسربة روتينية. والنموذج الذي يثق بكل من دخل مرة يخفق بشدة حين يتسرب اعتماد واحد.
- **يتغير السياق.** الجهاز الذي رُقّع أمس قد يكون مخترقًا اليوم. والجلسة التي كانت مشروعة في التاسعة صباحًا قد تُختطف ظهرًا.
- **يكلف كل فحص كمونًا وهندسة.** تضيف مصادقة كل طلب وتفويضه، وجمع إشارات الجهاز وعبء العمل، عملًا إلى كل مسار استدعاء.
- **لا تستطيع الأنظمة القديمة المشاركة دائمًا.** قد لا تتحدث التطبيقات القديمة بروتوكولات المصادقة الحديثة وتحتاج وكيلًا أمامها.
- **يجب أن تكون السياسة متسقة.** ستنجرف مئات الخدمات التي يكتب كلٌّ منها منطق وصوله. والسياسة المركزية مع الفرض المحلي تبقي القواعد متماسكة.

## الحل

يصف منشور NIST الخاص 800-207 انعدام الثقة مجموعة مبادئ ومعمارية منطقية. وبعبارات بسيطة، المبادئ: عامل كل مصدر بيانات وخدمة موردًا؛ وأمّن كل الاتصالات بصرف النظر عن الموقع الشبكي؛ وامنح الوصول لكل جلسة؛ وقرّر الوصول بسياسة ديناميكية تتضمن هوية العميل، والتطبيق، والحالة المرصودة؛ وراقب سلامة كل الأصول ووضعها الأمني؛ وافرض المصادقة والتفويض بصرامة وديناميكية قبل الوصول؛ واجمع أكبر قدر ممكن من المعلومات لتحسين الوضع الأمني مع الوقت.

المكوّنات المنطقية من SP 800-207:

- **محرك السياسات (PE)**: يقرر هل يمنح الوصول إلى مورد، مستخدمًا السياسة مع مدخلات مثل الهوية، ووضع الجهاز، واستخبارات التهديدات، وسجلات النشاط.
- **مدير السياسات (PA)**: ينفذ قرار المحرك بإنشاء الجلسة أو هدمها، مثلًا بإصدار اعتماد قصير العمر. ويشكّل PE وPA معًا نقطة قرار السياسات.
- **[نقطة إنفاذ السياسات](../نقطة-إنفاذ-السياسات/) (PEP)**: تقع في مسار الطلب، أمام المورد، وتسمح بالحركة أو تحجبها بناءً على القرار.
- **الفاعل، وعبء العمل، والجهاز**: المستخدم، والبرمجيات المستدعية، والآلة التي تعمل عليها. لكلٍّ منها هوية متحقق منها.
- **مصادر الإشارات**: مزود الهوية، وإدارة الأجهزة، وسلطة الشهادات، وتغذيات التهديدات، والسجلات.

اللبنات العملية مصادقة مستخدم قوية (عادةً مع [المصادقة متعددة العوامل](../المصادقة-متعددة-العوامل/))، وهوية أعباء العمل عبر [TLS المتبادل](../tls-المتبادل/) بشهادات قصيرة العمر، و[رمز الوصول](../رمز-الوصول/) الموقعة التي تحمل مطالبات المستخدم بين الخدمات، وفحوص وضع الجهاز، وسياسات قائمة على السمات تُقيّم عند كل طلب. ويطبق انعدام الثقة [الوساطة الكاملة](../الوساطة-الكاملة/) على نطاق الشبكة.

انعدام الثقة ليس مثل [الدفاع المتعمق](../الدفاع-المتعمق/). يرصّ الدفاع المتعمق طبقات من الضوابط؛ والجدار الناري المحيطي مع الثقة الداخلية تصميم دفاع متعمق ليس انعدام ثقة. ويزيل انعدام الثقة تحديدًا الثقة الضمنية في الموقع الشبكي، ويلائم جيدًا داخل دفاع طبقي. ولا يزال تقسيم الشبكة والتقسيم المصغر يساعدان في تصميم انعدام الثقة، طريقةً لحد نطاق الضرر، لكنهما لم يعودا أساس منح الوصول.

## البنية

```mermaid
flowchart LR
    U[User on device] -->|request + token| PEP[Policy enforcement point]
    S[Calling workload] -->|mTLS identity| PEP
    PEP -->|access request| PE[Policy engine]
    IdP[Identity provider] --> PE
    MDM[Device management] --> PE
    TI[Threat signals] --> PE
    PE -->|decision| PA[Policy administrator]
    PA -->|allow or deny| PEP
    PEP -->|allowed requests only| R[(Resource)]
    PEP --> L[Decision log]
```

لا يبلغ كل طلب المورد إلا عبر نقطة إنفاذ. وتجمع نقطة الإنفاذ ما تعرفه (رمز المستخدم، وشهادة عبء العمل، وشهادة الجهاز، والفعل المطلوب) وتسأل محرك السياسات. ويجمع المحرك ذلك مع إشارات من مزود الهوية، وإدارة الأجهزة، وتغذيات التهديدات، ويعيد قرارًا. وتطبقه نقطة الإنفاذ وتسجّله. ولا يظهر شيء عن عنوان مصدر الطلب في أي مكان من القرار.

## مثال

تحرس نقطة الإنفاذ هذه خدمة الرواتب. تأتي هوية عبء العمل من شهادة العميل المتحقق منها أصلًا بمصافحة TLS المتبادل، وهوية المستخدم من رمز موقع، ووضع الجهاز من خدمة إدارة الأجهزة. ويقيّم محرك سياسات صغير القواعد ويرفض افتراضيًا.

```typescript
import { X509Certificate } from "node:crypto";

export interface Subject {
  userId: string;
  groups: readonly string[];
  authTime: Date;
  authMethods: readonly string[]; // the "amr" claim, for example ["pwd", "mfa"]
}

export interface DevicePosture {
  deviceId: string;
  managed: boolean;
  diskEncrypted: boolean;
  daysSincePatch: number;
}

export type Action = "read" | "write";

export interface AccessRequest {
  subject: Subject;
  workloadId: string; // SPIFFE ID of the calling service
  device: DevicePosture | null;
  resource: string;
  action: Action;
  at: Date;
}

export type Decision =
  | { allow: true; rule: string; obligations: readonly string[] }
  | { allow: false; rule: string; reason: string };

export interface PolicyRule {
  name: string;
  appliesTo(request: AccessRequest): boolean;
  evaluate(request: AccessRequest): Decision;
}

export class PolicyEngine {
  constructor(private readonly rules: readonly PolicyRule[]) {}

  decide(request: AccessRequest): Decision {
    const rule = this.rules.find((r) => r.appliesTo(request));
    return rule ? rule.evaluate(request) : { allow: false, rule: "default", reason: "no rule grants this access" };
  }
}

const isHealthy = (d: DevicePosture | null): d is DevicePosture =>
  d !== null && d.managed && d.diskEncrypted && d.daysSincePatch <= 14;

const recentMfa = (s: Subject, at: Date, maxMinutes: number): boolean =>
  s.authMethods.includes("mfa") && at.getTime() - s.authTime.getTime() <= maxMinutes * 60_000;

const PAYROLL_WEB = "spiffe://corp.example/ns/hr/sa/payroll-web";

export const payrollPolicy = new PolicyEngine([
  {
    name: "payroll-write",
    appliesTo: (r) => r.resource.startsWith("payroll/") && r.action === "write",
    evaluate: (r) => {
      if (r.workloadId !== PAYROLL_WEB) return { allow: false, rule: "payroll-write", reason: "untrusted calling workload" };
      if (!r.subject.groups.includes("payroll-admins")) return { allow: false, rule: "payroll-write", reason: "not a payroll admin" };
      if (!isHealthy(r.device)) return { allow: false, rule: "payroll-write", reason: "device not compliant" };
      if (!recentMfa(r.subject, r.at, 15)) return { allow: false, rule: "payroll-write", reason: "step-up MFA required" };
      return { allow: true, rule: "payroll-write", obligations: ["notify-employee"] };
    },
  },
  {
    name: "payroll-read",
    appliesTo: (r) => r.resource.startsWith("payroll/") && r.action === "read",
    evaluate: (r) => {
      const staff = r.subject.groups.some((g) => g === "hr-staff" || g === "payroll-admins");
      if (!staff || r.workloadId !== PAYROLL_WEB) return { allow: false, rule: "payroll-read", reason: "not HR staff via payroll-web" };
      // Unmanaged devices may read, but the response is watermarked and downloads are disabled.
      return { allow: true, rule: "payroll-read", obligations: isHealthy(r.device) ? [] : ["watermark", "no-download"] };
    },
  },
]);

export function workloadIdFrom(peerCertificatePem: string): string {
  // The TLS layer has already verified the chain; here we only read the identity.
  const san = new X509Certificate(peerCertificatePem).subjectAltName ?? "";
  const uri = san.split(", ").find((entry) => entry.startsWith("URI:spiffe://"));
  if (!uri) throw new Error("peer certificate has no SPIFFE ID");
  return uri.slice("URI:".length);
}
```

إليك نقطة الإنفاذ التي تغلّف كل معالج. لا تنظر أبدًا إلى عنوان IP المصدر.

```typescript
export interface IncomingRequest {
  method: string;
  path: string;
  peerCertificatePem: string | undefined;
  headers: Readonly<Record<string, string | undefined>>;
}

export interface Reply {
  status: number;
  body: string;
}

interface TokenVerifier {
  verify(bearerToken: string): Promise<Subject>; // checks signature, issuer, audience, expiry
}

interface DeviceRegistry {
  postureFor(attestation: string): Promise<DevicePosture | null>;
}

interface DecisionLog {
  write(entry: { request: AccessRequest; decision: Decision }): void;
}

type Handler = (request: IncomingRequest, subject: Subject, obligations: readonly string[]) => Promise<Reply>;

export function enforce(
  deps: { tokens: TokenVerifier; devices: DeviceRegistry; policy: PolicyEngine; log: DecisionLog },
  handler: Handler,
): (request: IncomingRequest) => Promise<Reply> {
  return async (request) => {
    const bearer = request.headers["authorization"]?.replace(/^Bearer /, "");
    if (!bearer || !request.peerCertificatePem) return { status: 401, body: "authentication required" };

    let access: AccessRequest;
    try {
      const attestation = request.headers["x-device-attestation"];
      access = {
        subject: await deps.tokens.verify(bearer),
        workloadId: workloadIdFrom(request.peerCertificatePem),
        device: attestation ? await deps.devices.postureFor(attestation) : null,
        resource: request.path.replace(/^\/+/, ""),
        action: request.method === "GET" ? "read" : "write",
        at: new Date(),
      };
    } catch {
      return { status: 401, body: "invalid credentials" };
    }

    const decision = deps.policy.decide(access);
    deps.log.write({ request: access, decision });
    if (!decision.allow) return { status: 403, body: decision.reason };
    return handler(request, access.subject, decision.obligations);
  };
}

declare const tokens: TokenVerifier;
declare const devices: DeviceRegistry;
declare const decisionLog: DecisionLog;
declare function updateBankAccount(path: string, actor: string): Promise<void>;

export const updatePayroll = enforce({ tokens, devices, policy: payrollPolicy, log: decisionLog }, async (request, subject) => {
  await updateBankAccount(request.path, subject.userId);
  return { status: 204, body: "" };
});
```

في قصة التصيد، لم تعد كلمة مرور VPN المسروقة تعطي المهاجم إلا القليل جدًا. ليس لديه رمز بمجموعة `payroll-admins`، ولا جهاز مُدار، ولا عامل ثانٍ طازج، ولا شهادة لعبء العمل `payroll-web`. وحتى حساب مشرف مخترق كليًا لا يستطيع إلا ما كان يستطيعه ذلك المشرف، من جهاز سليم، وتهبط كل محاولة في سجل القرارات.

في الإنتاج كثيرًا ما يكون محرك السياسات خدمة منفصلة أو مكتبة سياسات مثل Open Policy Agent، تُقيّم في حاوية جانبية؛ ويبقي المحرك داخل العملية أعلاه المثال مقروءًا. وتأتي الشهادات من نظام هوية أعباء عمل مثل SPIFFE وتُدوّر كل بضع ساعات.

## متى تستخدمه

- للقوى العاملة عن بُعد أو الهجينة التي تستخدم تطبيقات مستضافة سحابيًا.
- لمنصات الخدمات المصغرة حيث تستدعي خدمات كثيرة بعضها ويجب ألا تبلغ خدمة مخترقة واحدة كل شيء.
- للبيئات ذات البيانات الحساسة (الرواتب، والسجلات الصحية، والمدفوعات) حيث ستكون الحركة الجانبية كارثية.
- للمؤسسات ذات متطلبات انعدام الثقة التنظيمية أو التعاقدية، مثل الوكالات الفيدرالية الأمريكية بموجب مذكرة OMB رقم M-22-09.
- لاستبدال VPN يمنح وصولًا شبكيًا واسعًا بوصول لكل تطبيق.

## متى لا تستخدمه

- منتجًا تستطيع شراءه بصفقة واحدة. انعدام الثقة معمارية وبرنامج؛ وبوابة بائع أمام شبكة مسطحة لم تتغير محيط باسم جديد.
- لنظام صغير أحادي التطبيق حيث تتوسط نقطة دخول واحدة مصادقة ومفوضة كل وصول أصلًا. قد تملك معظم الفائدة أصلًا.
- لأنظمة التحكم المعزولة بلا مسار شبكي إلى الخارج، حيث العزل المادي الضابط الأقوى وتضيف بنية الهوية لكل طلب خطرًا.
- حين تفتقر إلى مزود هوية وجرد أصول موثوقين. أصلح هذين أولًا؛ فسياسة انعدام الثقة المبنية على هوية غير موثوقة تخمين.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لم يعد الوصول الشبكي المسروق يعني الوصول إلى الموارد | يتطلب هوية ناضجة للمستخدمين، وأعباء العمل، والأجهزة |
| يحد الحركة الجانبية ونطاق الضرر | يضيف كمونًا واعتماديات إلى كل مسار طلب |
| يعمل بالطريقة نفسها للمكتب، والمنزل، والسحابة | يصبح محرك السياسات ومزود الهوية اعتماديات حرجة |
| سياسة مركزية قابلة للتدقيق مع سجل لكل قرار | تحتاج التطبيقات القديمة وكلاء أو إعادة كتابة |
| قرارات واعية بالسياق (صحة الجهاز، وطزاجة المصادقة متعددة العوامل) | ترحيل كبير متعدد السنوات مع تغيير مؤسسي |

التوتر المحوري بين الضمان والاعتمادية. يزيل فحص كل شيء عند كل طلب الثقة الضمنية، ويجعل أيضًا مزود هويتك، وسلطة شهاداتك، ومحرك سياساتك جزءًا من المسار الحرج لكل طلب. وإن أخفقت، يخفق كل شيء مغلقًا. احسم ذلك بمعاملة تلك المكوّنات بنية تحتية من المستوى صفر بتكرارها الخاص، وبتخزين القرارات والاعتمادات قصيرة العمر مؤقتًا قرب نقاط الإنفاذ، وبالترحيل تدريجيًا، بدءًا بأثمن الموارد.

## ملاحظات التنفيذ

- **ابدأ بالهوية والجرد.** لا تستطيع كتابة سياسة عن مستخدمين، وأجهزة، وخدمات لا تستطيع تحديدها.
- **استخدم اعتمادات قصيرة العمر.** تحد الشهادات والرموز التي تنتهي في دقائق أو ساعات قيمة السرقة وتجعل الإلغاء أقل حرجًا.
- **أخفق مغلقًا، لكن خطط لذلك.** حين يتعذر بلوغ محرك السياسات، ارفض. ثم تأكد أنه نادرًا ما يتعذر بلوغه.
- **أبقِ السياسة خارج كود التطبيق.** عبّر عنها بقواعد [التحكم في الوصول القائم على السمات](../التحكم-في-الوصول-القائم-على-السمات/) أو بالسياسة ككود، مُصدّرة ومختبرة كالبرمجيات.
- **سجّل كل قرار.** الطلبات المسموحة والمرفوضة، مع المدخلات، أفضل إشارة لك للاستجابة للحوادث وضبط السياسات معًا.
- **طبّق أقل الامتيازات لكل طلب.** يعطيك انعدام الثقة السياق لمنح ما يحتاجه كل طلب بالضبط، وهذا [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/) مطبقًا باستمرار.
- **استخدم نموذج نضج.** يقسم نموذج نضج انعدام الثقة من CISA الرحلة إلى ركائز (الهوية، والأجهزة، والشبكات، والتطبيقات وأعباء العمل، والبيانات) ومراحل، ما يساعد على ترتيب العمل.

## استخدامات معروفة

- نقل نظام BeyondCorp من Google وصول الموظفين من شبكة مميّزة إلى فحوص لكل طلب للمستخدم والجهاز، كما وُصف في سلسلة أوراق بدءًا من 2014.
- توجّه مذكرة OMB رقم M-22-09 (2022) الوكالات الفيدرالية الأمريكية نحو معماريات انعدام الثقة، مع نموذج نضج CISA إرشادًا.
- تقيّم خدمة Microsoft Entra Conditional Access إشارات المستخدم، والجهاز، والموقع، والخطر لكل تسجيل دخول إلى Microsoft والتطبيقات المتصلة.
- يصدر SPIFFE وتنفيذه المرجعي SPIRE هويات أعباء عمل قصيرة العمر تُستخدم لـTLS المتبادل بين الخدمات.
- تفرض شبكات الخدمات مثل Istio TLS المتبادل وسياسات تفويض لكل طلب بين الخدمات.

## أنماط ذات صلة

- [نقطة إنفاذ السياسات](../نقطة-إنفاذ-السياسات/): المكوّن في مسار الطلب الذي يطبق قرارات انعدام الثقة.
- [TLS المتبادل](../tls-المتبادل/): يصادق طرفي كل اتصال، الأساس المعتاد لهوية أعباء العمل.
- [رمز الوصول](../رمز-الوصول/): يحمل هوية المستخدم المتحقق منها ومطالباته بين الخدمات.
- [التحكم في الوصول القائم على السمات](../التحكم-في-الوصول-القائم-على-السمات/): نموذج السياسات الذي يستخدم سياقًا مثل وضع الجهاز والوقت.
- [الوساطة الكاملة](../الوساطة-الكاملة/): مبدأ 1975 بأن يُفحص كل وصول، الذي يطبقه انعدام الثقة عبر الشبكة.
- [الدفاع المتعمق](../الدفاع-المتعمق/): ضوابط طبقية؛ ويزيل انعدام الثقة الداخل الموثوق الذي كثيرًا ما افترضته تلك الطبقات.
- [المصادقة متعددة العوامل](../المصادقة-متعددة-العوامل/): مصادقة المستخدم القوية شرط مسبق.
- [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/): تجعل القرارات لكل طلب المنح الضيقة عملية.

## المراجع وقراءات إضافية

- Scott Rose وOliver Borchert وStu Mitchell وSean Connelly، *Zero Trust Architecture*، NIST Special Publication 800-207، 2020. <https://csrc.nist.gov/pubs/sp/800/207/final>
- John Kindervag، «No More Chewy Centers: Introducing the Zero Trust Model of Information Security»، Forrester Research، 2010.
- Rory Ward وBetsy Beyer، «BeyondCorp: A New Approach to Enterprise Security»، *;login:*، المجلد 39، العدد 6، 2014. <https://research.google/pubs/beyondcorp-a-new-approach-to-enterprise-security/>
- Evan Gilman وDoug Barth، *Zero Trust Networks: Building Secure Systems in Untrusted Networks*، O'Reilly، 2017.
- CISA، *Zero Trust Maturity Model*، الإصدار 2.0، 2023. <https://www.cisa.gov/zero-trust-maturity-model>
- Office of Management and Budget، «Moving the U.S. Government Toward Zero Trust Cybersecurity Principles»، المذكرة M-22-09، 2022. <https://www.whitehouse.gov/wp-content/uploads/2022/01/M-22-09.pdf>
- UK National Cyber Security Centre، «Zero trust architecture design principles». <https://www.ncsc.gov.uk/collection/zero-trust-architecture>
- Microsoft، «Zero Trust as a security foundation»، Microsoft Learn. <https://learn.microsoft.com/en-us/security/zero-trust/zero-trust-overview>
- توثيق مشروع SPIFFE. <https://spiffe.io/>
- ويكيبيديا، «Zero trust security model». <https://en.wikipedia.org/wiki/Zero_trust_security_model>
