---
title: التحكم في الوصول القائم على السمات
slug: التحكم-في-الوصول-القائم-على-السمات
category: security
kind: pattern
summary: قرّر كل طلب وصول بتقييم سياسات على سمات الفاعل، والمورد، والفعل، والبيئة.
aliases:
  - التحكم في الوصول القائم على السمات
  - التحكم في الوصول القائم على السياسات
  - Attribute-Based Access Control
  - ABAC
  - Policy-based access control
tags:
  - authorization
  - access-control
  - policy
  - compliance
related:
  - التحكم-في-الوصول-القائم-على-الأدوار
  - التحكم-في-الوصول-القائم-على-العلاقات
  - نقطة-إنفاذ-السياسات
  - السياسة-كشيفرة
  - المواصفة
  - معمارية-انعدام-الثقة
  - الإعدادات-الافتراضية-الآمنة-عند-الفشل
---
# التحكم في الوصول القائم على السمات

## ملخص

يمنح التحكم في الوصول القائم على السمات (ABAC) طلبًا أو يرفضه بتقييم قواعد على السمات: خصائص الفاعل (القسم، ومستوى التصريح، ونوع التوظيف)، والمورد (المالك، والتصنيف، والمنطقة، والمبلغ)، والفعل (القراءة، والموافقة، والتصدير)، والبيئة (الوقت، والشبكة، ووضع الجهاز). بدلًا من سؤال «هل لهذا المستخدم الدور الصحيح؟»، يسأل ABAC «هل تستوفي الحقائق عن هذا الطلب السياسة؟». ومنشور NIST الخاص 800-162 المرجع القياسي.

## أسماء أخرى

ABAC، والتحكم في الوصول القائم على السياسات (PBAC). ويستخدم بعض البائعين «التفويض الدقيق» بتساهل لـABAC وللنماذج القائمة على العلاقات على حد سواء.

## الغرض

التعبير عن قواعد الوصول بدلالة الخصائص التي تجعل الطلب مقبولًا فعلًا، حتى يغطي السياسات القائمة المستخدمين، والموارد، والمواقف الجديدة دون أن ينشئ أحد دورًا جديدًا أو يحرر قائمة وصول.

## المشكلة

يستخدم نظام السجلات السريرية في مستشفى [التحكم في الوصول القائم على الأدوار](../التحكم-في-الوصول-القائم-على-الأدوار/): يستطيع الأطباء قراءة سجلات المرضى، ويستطيع الممرضون قراءتها والتعليق عليها، ويستطيع موظفو الفوترة قراءة رموز الفوترة. ثم تصل المتطلبات الحقيقية.

يجوز للطبيب قراءة ملف مريض فقط ما دام ذلك المريض مُدخلًا إلى قسم الطبيب، أو في حالة طوارئ، وفي هذه الحالة يجب تعليم الوصول للمراجعة. وتتطلب السجلات المعلّمة نفسية أو متعلقة بتعاطي المواد سمة موافقة إضافية. ولا يجوز للمتعاقدين الوصول إلى السجلات إلا من أجهزة يديرها المستشفى. ولا يجوز للباحثين قراءة السجلات إلا للمرضى المسجلين في دراستهم المعتمدة، وللحقول المجهّلة فقط.

يجرب الفريق الأدوار: `cardiology-doctor`، و`cardiology-doctor-emergency`، و`contractor-nurse-onsite`. ويتجاوز عدد الأدوار 300 ولا يزال عاجزًا عن التعبير عن «الجناح الحالي للمريض» لأنه يتغير كل ساعة وهو خاصية للسجل، لا للمستخدم. تعني كل قاعدة جديدة أدوارًا جديدة، وإسنادات جديدة، ومراجعة لا يستطيع أحد إكمالها. هذا انفجار الأدوار، وهو علامة على أن القرار يعتمد على سمات لا يستطيع RBAC رؤيتها.

## السياق والقوى المؤثرة

- **تعتمد القواعد على المورد واللحظة،** لا على هوية المستخدم فقط: حساسية السجل، ومبلغ الفاتورة، ووقت اليوم، والشبكة التي جاء منها الطلب.
- **السمات موجودة أصلًا** في أنظمة الموارد البشرية، ومزود الهوية، والبيانات الوصفية للموارد، وإدارة الأجهزة. ونسخها إلى الأدوار يكررها ويتركها تتقادم.
- **تتغير السياسات** مع اللوائح، وتريد فرق الامتثال قراءتها ومراجعتها قواعدَ لا مصفوفات أدوار.
- **يجب أن تكون القرارات قابلة للتفسير.** يجب أن يمكن إنتاج «رُفض لأن تصنيف السجل مقيد والجهاز غير مُدار» للمدققين وموظفي الدعم.
- **جودة السمات.** القرار جدير بالثقة بقدر أقل سماته موثوقية. من يؤكد قسم المستخدم، وما مدى طزاجته؟
- **الأداء.** يكلف جلب السمات من عدة مصادر عند كل طلب كمونًا.
- **قابلية المراجعة.** قد تتفاعل القواعد الحرة بطرق مفاجئة؛ وقد يصعب الإجابة عن «من يستطيع قراءة هذا السجل؟» بالعكس.

## الحل

صِف الوصول **سياساتٍ**: قواعد تجمع شروط السمات مع أثر (سماح أو رفض). ولكل طلب، اجمع سمات الفئات الأربع، وقيّم كل سياسة منطبقة، واجمع النتائج بـ**خوارزمية جمع** معلنة مثل «الرفض يتغلب» (يفوز أي رفض منطبق) أو «السماح يتغلب». وإن لم ينطبق شيء، فالافتراضي الرفض.

يصف NIST SP 800-162 ومعيار [XACML](https://en.wikipedia.org/wiki/XACML) المشاركين معماريةً يغطيها مدخل [نقطة إنفاذ السياسات](../نقطة-إنفاذ-السياسات/) بعمق:

- **سمات الفاعل**: الهوية، والقسم، ومستوى التصريح، ونوع التوظيف، والأدوار المسندة (تصبح الأدوار سمة واحدة بين كثيرات).
- **سمات المورد**: المالك، والتصنيف، والمستأجر، والمنطقة، والحالة، والمبلغ.
- **سمات الفعل**: العملية المطلوبة، مثل `read` و`annotate` و`export`.
- **سمات البيئة**: الوقت، ومنطقة الشبكة، وامتثال الجهاز، ومستوى التهديد، ووضع الطوارئ.
- **السياسة**: مجموعة قواعد بأهداف (أي الطلبات تنطبق عليها)، وشروط، وآثار.
- **نقطة قرار السياسات (PDP)**: تقيّم السياسات مقابل السمات وتعيد قرارًا، كثيرًا مع التزامات مثل «سجّل هذا الوصول للمراجعة».
- **نقطة معلومات السياسات (PIP)**: تجلب السمات التي لم يحملها الطلب.
- **نقطة إنفاذ السياسات (PEP)**: تعترض الطلب، وتسأل PDP، وتفرض الإجابة.
- **نقطة إدارة السياسات (PAP)**: حيث تُؤلف السياسات، وتُصدّر، وتُنشر.

## البنية

```mermaid
flowchart LR
    Req[Request: subject, action, resource] --> PEP[Policy enforcement point]
    PEP -->|decision request| PDP[Policy decision point]
    PDP --> PIP[Policy information points]
    PIP --> HR[(HR / identity provider)]
    PIP --> Meta[(Resource metadata)]
    PIP --> Env[(Device and network context)]
    PAP[Policy administration point] -->|versioned policies| PDP
    PDP -->|permit or deny plus obligations| PEP
    PEP -->|allowed| Res[Protected resource]
```

ترسل نقطة الإنفاذ إلى PDP ما لديها من سمات. وتحلّ PDP البقية عبر نقاط المعلومات، وتقيّم كل سياسة يطابق هدفها، وتجمع الآثار، وتعيد قرارًا بأي التزامات. وتصل السياسات من نقطة الإدارة أدوات مُصدّرة، مستقلة عن عمليات نشر التطبيقات. وفي الأنظمة الصغيرة تعيش كل هذه الأدوار في استدعاء مكتبة واحد؛ وفي الكبيرة هي خدمات منفصلة.

## مثال

يطبق مخطط TypeScript هذا محرك ABAC صغيرًا بسمات مُنمّطة، وأهداف سياسات، وجمع «الرفض يتغلب»، والتزامات، وتفسيرات، مطبقًا على قواعد المستشفى أعلاه.

```typescript
interface Subject {
  id: string;
  roles: readonly string[];
  department: string;
  employment: "staff" | "contractor";
  studyIds: readonly string[];
}

interface PatientRecord {
  patientId: string;
  admittedDepartment: string | null;
  sensitivity: "normal" | "restricted";
  restrictedConsentOnFile: boolean;
  studyIds: readonly string[];
}

interface Environment {
  now: Date;
  deviceManaged: boolean;
  emergencyOverride: boolean;
}

type Action = "read" | "annotate" | "export";

interface AccessRequest {
  subject: Subject;
  action: Action;
  resource: PatientRecord;
  environment: Environment;
}

type Effect = "permit" | "deny";

interface Policy {
  id: string;
  description: string;
  effect: Effect;
  appliesTo: (r: AccessRequest) => boolean; // target
  condition: (r: AccessRequest) => boolean;
  obligations?: readonly string[];
}

interface Decision {
  effect: Effect;
  reasons: string[];
  obligations: string[];
}

export function decide(policies: readonly Policy[], request: AccessRequest): Decision {
  const permits: Policy[] = [];
  const denies: Policy[] = [];
  for (const policy of policies) {
    if (!policy.appliesTo(request) || !policy.condition(request)) continue;
    (policy.effect === "deny" ? denies : permits).push(policy);
  }
  if (denies.length > 0) {
    return { effect: "deny", reasons: denies.map((p) => p.id), obligations: [] };
  }
  if (permits.length > 0) {
    return {
      effect: "permit",
      reasons: permits.map((p) => p.id),
      obligations: [...new Set(permits.flatMap((p) => p.obligations ?? []))],
    };
  }
  return { effect: "deny", reasons: ["no-applicable-policy"], obligations: [] };
}

const isClinician = (r: AccessRequest) => r.subject.roles.some((x) => x === "doctor" || x === "nurse");

export const clinicalPolicies: readonly Policy[] = [
  {
    id: "treating-department",
    description: "Clinicians may read and annotate records of patients admitted to their department",
    effect: "permit",
    appliesTo: (r) => isClinician(r) && (r.action === "read" || r.action === "annotate"),
    condition: (r) => r.resource.admittedDepartment === r.subject.department,
  },
  {
    id: "break-glass",
    description: "In an emergency, doctors may read any record; access is flagged for review",
    effect: "permit",
    appliesTo: (r) => r.subject.roles.includes("doctor") && r.action === "read",
    condition: (r) => r.environment.emergencyOverride,
    obligations: ["flag-for-privacy-review", "notify-patient-privacy-office"],
  },
  {
    id: "research-study",
    description: "Researchers may export records of patients enrolled in their approved study",
    effect: "permit",
    appliesTo: (r) => r.subject.roles.includes("researcher") && r.action === "export",
    condition: (r) => r.resource.studyIds.some((s) => r.subject.studyIds.includes(s)),
    obligations: ["deidentify-output"],
  },
  {
    id: "restricted-needs-consent",
    description: "Restricted records require consent on file, unless in emergency",
    effect: "deny",
    appliesTo: (r) => r.resource.sensitivity === "restricted",
    condition: (r) => !r.resource.restrictedConsentOnFile && !r.environment.emergencyOverride,
  },
  {
    id: "contractors-managed-devices",
    description: "Contractors may only use managed devices",
    effect: "deny",
    appliesTo: (r) => r.subject.employment === "contractor",
    condition: (r) => !r.environment.deviceManaged,
  },
];
```

الاستخدام عند الواجهة البرمجية للسجلات. يجمع المعالج السمات من الجلسة المصادقة، ومخزن السجلات، وترويسة وضع الجهاز التي تضبطها البوابة، ثم يفرض القرار والتزاماته.

```typescript
declare function loadRecord(patientId: string): Promise<PatientRecord & { body: unknown }>;
declare function recordAuditEvent(event: Record<string, unknown>): Promise<void>;

const obligationHandlers: Record<string, (req: AccessRequest) => Promise<void>> = {
  "flag-for-privacy-review": (req) => recordAuditEvent({ type: "break-glass", subject: req.subject.id, patient: req.resource.patientId }),
  "notify-patient-privacy-office": async () => { /* enqueue a notification */ },
  "deidentify-output": async () => { /* handled by the export pipeline */ },
};

export async function readChart(subject: Subject, patientId: string, environment: Environment) {
  const record = await loadRecord(patientId);
  const request: AccessRequest = { subject, action: "read", resource: record, environment };
  const decision = decide(clinicalPolicies, request);

  await recordAuditEvent({ subject: subject.id, patientId, ...decision });
  if (decision.effect === "deny") {
    throw new Error(`Access denied (${decision.reasons.join(", ")})`);
  }
  for (const obligation of decision.obligations) {
    const handler = obligationHandlers[obligation];
    if (!handler) throw new Error(`Cannot fulfill obligation ${obligation}`); // fail closed
    await handler(request);
  }
  return record.body;
}

const drPatel: Subject = { id: "u-311", roles: ["doctor"], department: "cardiology", employment: "staff", studyIds: [] };
await readChart(drPatel, "p-7781", { now: new Date(), deviceManaged: true, emergencyOverride: false });
```

لا توجد أدوار لكل قسم. حين يُنقل مريض الطبيب Patel إلى الأورام، يتغير `admittedDepartment` للسجل وينتهي وصول الطبيب عند الطلب التالي، دون أي فعل من مسؤول. والالتزامات مهمة بقدر السماح: إن لم تستطع نقطة الإنفاذ تنفيذ «علّم للمراجعة»، فيجب أن ترفض.

## متى تستخدمه

- حين يعتمد الوصول على خصائص المورد أو السياق (التصنيف، والمبلغ، والمنطقة، والوقت، والجهاز) التي تتغير مستقلة عن إسنادات المستخدمين.
- حين تحارب انفجار الأدوار: بدأت الأدوار ترمّز الأقسام، أو المناطق، أو الحدود.
- حين تطلب اللوائح قواعد معبرًا عنها بمصطلحات العمل يستطيع موظفو الامتثال مراجعتها، مثل إقامة البيانات أو الحاجة إلى المعرفة.
- حين يجب أن تطبق عدة تطبيقات القواعد نفسها باتساق، فتريد تعريف سياسات واحدًا وخدمة قرار واحدة.
- حين تتطلب [معمارية انعدام الثقة](../معمارية-انعدام-الثقة/) الحكم على كل طلب بالهوية، والجهاز، والسياق بدلًا من الموقع الشبكي.

## متى لا تستخدمه

- حين يتبع الوصول حقًا بضع وظائف مستقرة. فـ[التحكم في الوصول القائم على الأدوار](../التحكم-في-الوصول-القائم-على-الأدوار/) أبسط إدارة وتدقيقًا.
- حين يتبع الوصول المشاركة والاحتواء بين الكائنات (المجلدات، والفرق، والمستندات المشاركة مع زميل). ترميز رسم بياني سماتٍ محرج؛ استخدم [التحكم في الوصول القائم على العلاقات](../التحكم-في-الوصول-القائم-على-العلاقات/).
- حين تحتاج سرد كل ما يستطيع مستخدم الوصول إليه، بكفاءة. فشروط السمات الاعتباطية صعبة القلب إلى استعلامات.
- حين تكون السمات التي ستعتمد عليها غير موثوقة، أو بلا مالك، أو متقادمة. فالسمات السيئة تنتج قرارات خاطئة واثقة.
- لفريق صغير بلا متخصصين في السياسات. تنمو في السياسات الحرة تعارضات خفية لا يلاحظها أحد حتى حادثة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يعبّر عن القواعد السياقية مباشرة، دون انفجار الأدوار | أصعب في الإجابة عن «من يستطيع الوصول إلى X؟» أو «ماذا يستطيع Y الوصول إليه؟» |
| تغطي السياسات القائمة المستخدمين والموارد الجدد | تعتمد القرارات على جودة مصادر سمات كثيرة وطزاجتها |
| السياسات قواعد عمل قابلة للمراجعة، منفصلة عن الكود | قد تفاجئ تفاعلات السياسات وخوارزميات الجمع مؤلفيها |
| يدعم شروط البيئة مثل وضع الجهاز والوقت | تضيف عمليات البحث عن السمات كمونًا وأنماط إخفاق إلى كل طلب |
| لا يزال يمكن استخدام الأدوار سمات | يتطلب اختبار السياسات، وإصدارها، وأدوات ليكون آمنًا |

التوتر المحوري بين القدرة التعبيرية وقابلية التحليل. كلما جمعت السياسة السمات بحرية أكبر، احتجت أدوارًا واستثناءات أقل، وصعبت الإجابة عن الأسئلة العكسية التي يطرحها المدققون والمستخدمون: من يستطيع رؤية هذا السجل، ولماذا؟ أبقِ السياسات قليلة ومنظمة، وفضّل لغة سياسات يمكن تحليل دلالاتها (صُممت Cedar لهذا)، واحتفظ بمجموعة اختبارات من طلبات ملموسة بقرارات متوقعة.

## ملاحظات التنفيذ

- **الرفض افتراضيًا.** حين لا تنطبق سياسة، أو يتعذر حل سمة، ارفض (انظر [الإعدادات الافتراضية الآمنة عند الفشل](../الإعدادات-الافتراضية-الآمنة-عند-الفشل/)).
- **اختر خوارزمية جمع عمدًا** ووثّقها. و«الرفض يتغلب» الخيار الآمن المعتاد.
- **اعرف سلطات سماتك.** ينبغي أن تأتي سمات الفاعل من مزود الهوية أو نظام الموارد البشرية، موقعة أو مجلوبة عبر قنوات موثوقة، لا من معاملات طلب يتحكم فيها العميل أبدًا.
- **عامل السياسات كودًا**: أصدرها، وراجعها، واختبرها بجداول طلبات ونتائج متوقعة، وانشرها منفصلة عن التطبيقات (انظر [السياسة كشيفرة](../السياسة-كشيفرة/)).
- **رشّح القوائم في الاستعلام.** لـ«أرني كل السجلات التي أستطيع قراءتها»، ترجم السياسة إلى مرشح قاعدة بيانات (تقييم جزئي) بدلًا من تحميل كل سجل وفحص كلٍّ منها.
- **أعد الأسباب.** التفسير لكل قرار أساسي للتصحيح، والتدقيق، والدعم.
- **خزّن السمات مؤقتًا، لا القرارات، افتراضيًا.** تعيش القرارات المخزنة مؤقتًا أطول من تغيرات السمات التي كان ينبغي أن تلغيها.

## استخدامات معروفة

- تدعم خدمة AWS Identity and Access Management نموذج ABAC عبر وسوم على الأطراف والموارد، تُقارن في شروط السياسات.
- يقيّم Open Policy Agent، مشروع من Cloud Native Computing Foundation، سياسات مكتوبة بـRego على سمات مدخلات JSON.
- تدعم Cedar، لغة سياسات مفتوحة المصدر من AWS تستخدمها خدمة Amazon Verified Permissions، شروط الأدوار والسمات معًا بأدوات تحليل رسمي.
- يعرّف XACML 3.0، معيار OASIS، لغة سياسات XML ومعمارية PEP وPDP وPIP وPAP التي تستخدمها منتجات مؤسسية كثيرة.
- تقيّم خدمة Microsoft Entra ID Conditional Access سمات المستخدم، والجهاز، والموقع، والخطر قبل إصدار الرموز.

## أنماط ذات صلة

- [التحكم في الوصول القائم على الأدوار](../التحكم-في-الوصول-القائم-على-الأدوار/): النموذج الأبسط الذي يعمّمه ABAC؛ والدور سمة فاعل واحدة.
- [التحكم في الوصول القائم على العلاقات](../التحكم-في-الوصول-القائم-على-العلاقات/): يقرر بناءً على العلاقات في رسم بياني بدلًا من محمولات السمات.
- [نقطة إنفاذ السياسات](../نقطة-إنفاذ-السياسات/): نقطة الاعتراض التي ترسل الطلبات إلى نقطة القرار وتفرض إجابتها.
- [السياسة كشيفرة](../السياسة-كشيفرة/): ممارسة إدارة سياسات ABAC في التحكم في الإصدارات مع الاختبارات.
- [المواصفة](../المواصفة/): نمط على مستوى النطاق للمحمولات القابلة للتركيب؛ وكثيرًا ما تبدو قواعد ABAC مواصفات على طلب.
- [معمارية انعدام الثقة](../معمارية-انعدام-الثقة/): تعتمد على قرارات مدفوعة بالسمات لكل طلب.
- [الإعدادات الافتراضية الآمنة عند الفشل](../الإعدادات-الافتراضية-الآمنة-عند-الفشل/): القاعدة بأن السمات المفقودة والسياسات غير المنطبقة ترفض.

## المراجع وقراءات إضافية

- Vincent C. Hu وDavid Ferraiolo وRick Kuhn وAdam Schnitzer وKenneth Sandlin وRobert Miller وKaren Scarfone، «Guide to Attribute Based Access Control (ABAC) Definition and Considerations»، NIST Special Publication 800-162، 2014، محدّث 2019. <https://csrc.nist.gov/pubs/sp/800/162/upd2/final>
- OASIS، «eXtensible Access Control Markup Language (XACML) Version 3.0»، OASIS Standard، 2013. <https://docs.oasis-open.org/xacml/3.0/xacml-3.0-core-spec-os-en.html>
- Scott Rose وOliver Borchert وStu Mitchell وSean Connelly، «Zero Trust Architecture»، NIST Special Publication 800-207، 2020. <https://doi.org/10.6028/NIST.SP.800-207>
- AWS، AWS Identity and Access Management User Guide، القسم الخاص بالتحكم في الوصول القائم على السمات. <https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction_attribute-based-access-control.html>
- توثيق Open Policy Agent. <https://www.openpolicyagent.org/docs/latest/>
- لغة السياسات Cedar. <https://www.cedarpolicy.com/>
- OWASP، «Authorization Cheat Sheet»، OWASP Cheat Sheet Series. <https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>
- ويكيبيديا، «Attribute-based access control». <https://en.wikipedia.org/wiki/Attribute-based_access_control>
