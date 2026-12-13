---
title: الإعدادات الافتراضية الآمنة عند الفشل
slug: الإعدادات-الافتراضية-الآمنة-عند-الفشل
category: security
kind: pattern
summary: ابنِ قرارات الوصول على إذن صريح لا على الاستثناء، حتى يؤدي كل ما لم يُمنح، وكل خطأ، إلى الرفض.
aliases:
  - الإعدادات الافتراضية الآمنة عند الفشل
  - الرفض الافتراضي
  - الإخفاق المغلق
  - الإخفاق الآمن
  - Fail-Safe Defaults
  - Default Deny
  - Fail Closed
  - Fail Secure
tags:
  - security
  - access-control
  - authorization
  - saltzer-schroeder
related:
  - آمن-افتراضيًا
  - مبدأ-أقل-الامتيازات
  - الوساطة-الكاملة
  - الفشل-السريع
  - التدهور-الرشيق
  - البديل-الاحتياطي
  - نقطة-إنفاذ-السياسات
  - التحقق-من-المدخلات
---
# الإعدادات الافتراضية الآمنة عند الفشل

## ملخص

تعني الإعدادات الافتراضية الآمنة عند الفشل أن الإجابة الافتراضية عن «هل يجوز أن يحدث هذا؟» هي لا. لا يُمنح الوصول إلا حين تسمح به قاعدة صريحة؛ وكل ما هو غير مدرج، أو مجهول، أو غير قابل للحسم يُرفض. وحين ينكسر فحص الوصول نفسه، ينكسر نحو الرفض، فيقفل انهيار، أو انتهاء مهلة، أو ضبط مفقود الباب بدلًا من فتحه.

## أسماء أخرى

الرفض الافتراضي (Default Deny)، والإخفاق المغلق (Fail Closed)، والإخفاق الآمن (Fail Secure). ويصف مصطلح «قائمة السماح» (allowlist، وسابقًا «whitelist») الموقف نفسه مطبقًا على قوائم القيم المسموح بها.

## الغرض

جعل الأخطاء في سياسة وصول تظهر رفضًا مرئيًا قابلًا للإصلاح لطلبات مشروعة، بدلًا من منح صامتة لطلبات غير مشروعة.

## المشكلة

لبوابة المرضى في عيادة دالة تفويض. كُتبت حين كان للبوابة ثلاثة أنواع من المستخدمين، وتبدو هكذا: إن كان المستخدم موقوفًا، ارفض؛ وإن كان موظف استقبال يحاول عرض الملاحظات السريرية، ارفض؛ وإلا اسمح. تعمل، وتنجح كل الاختبارات، ولا يفكر فيها أحد مرة أخرى.

ثم ينمو المنتج. يُضاف دور جديد «متعاقد فوترة» لشركة خارجية. ويُضاف مسار جديد `/lab-results`. ويُدخل تكامل شريك عملاء واجهة برمجية بلا دور على الإطلاق. لم يكن أيٌّ منها في ذهن أحد حين كُتبت قائمة الاستثناء، ولذا يُسمح لكلٍّ منها افتراضيًا. يستطيع المتعاقد قراءة نتائج المختبر. ويستطيع عملاء الواجهة البرمجية بلا دور على الإطلاق قراءة كل شيء.

وتختبئ علة ثانية في الكود نفسه. تستدعي البوابة خدمة سياسات خارجية لفحص أعلام الموافقة. وحين تنتهي مهلة تلك الخدمة، يلتقط الكود الخطأ، ويسجّله، ويستمر، ما يعني أنه يستمر في «السماح». والمهاجم الذي يستطيع إبطاء خدمة السياسات، أو ينتظر ببساطة انقطاعًا، يحصل على وصول غير مقيد.

تأتي العلتان من خيار التصميم نفسه: كان موقف النظام الابتدائي «نعم»، وقطعت قواعده استثناءات. وحدد Saltzer وSchroeder هذا عام 1975 وجادلا بأن قرارات الوصول ينبغي أن تُبنى على الإذن لا على الاستثناء. وكان منطقهما عمليًا: يميل خطأ التصميم في نظام قائم على الإذن إلى رفض وصول مشروع، يُبلغ عنه أحد بسرعة؛ ويميل الخطأ في نظام قائم على الاستثناء إلى السماح بوصول غير مشروع، لا يُبلغ عنه أحد على الإطلاق.

## السياق والقوى المؤثرة

- **تتغير الأنظمة أسرع من السياسات.** تظهر أدوار، ومسارات، وحقول، وأنواع عملاء جديدة باستمرار. ولا تستطيع قائمة الاستثناء توقعها.
- **الأخطاء عادية.** تنتهي مهلات خدمات السياسات، وتفشل ملفات الضبط في التحميل، وتصل الرموز مشوهة. ويتخذ كل مسار خطأ قرارًا، سواء كتبته أم لا.
- **الرفض مرئي؛ والمنح ليست كذلك.** المستخدم المرفوض خطأً يشتكي في دقائق. والمهاجم الممنوح خطأً يبقى صامتًا.
- **التوفر مهم أيضًا.** رفض كل شيء أثناء انقطاع قد يكون كارثة بذاته، مثل مستشفى عاجز عن قراءة سجلات الحساسية.
- **يحسّن المطورون للمسار السعيد.** تبدو `catch (e) { log(e) }` غير ضارة وتحوّل بهدوء فحصًا إلى لا عملية.

## الحل

ابنِ كل قرار وصول بحيث لا يمكن بلوغ «السماح» إلا عبر تطابق إيجابي صريح، وينتهي كل مسار آخر، بما فيه الأخطاء، بـ«الرفض».

بشكل ملموس:

- **عدّد ما هو مسموح.** جداول المسارات، ومنح الأدوار، وأنواع الملفات المقبولة، والخوارزميات المسموحة، والأصول المسموح بها قوائم لما هو مسموح. وكل ما ليس مدرجًا يُرفض.
- **اجعل غياب البيانات يعني «لا».** الدور المفقود، ومجموعة الصلاحيات الفارغة، وعلم الضبط غير المضبوط، وقيمة التعداد غير المعروفة كلها ترفض.
- **أخفق مغلقًا عند الأخطاء.** إن تعذّر اتخاذ القرار (انتهاء مهلة، أو استثناء، أو رمز غير قابل للتحليل)، فالإجابة رفض.
- **قرّر الإخفاق المفتوح صراحة، لا عرضًا أبدًا.** حيث يجب أن يفوز التوفر، اكتب ذلك الخيار استثناءً مسمى ومراجعًا بضوابط تعويضية، مثل [مسار التدقيق](../مسار-التدقيق/) وإنذار.

المشاركون:

- **السياسة**: مجموعة المنح الصريحة. وحالتها الفارغة ترفض كل شيء.
- **دالة القرار**: تقيّم طلبًا مقابل السياسة ولا تُرجع السماح إلا عند تطابق إيجابي.
- **نقطة الإنفاذ**: تستدعي دالة القرار وتعامل كل نتيجة غير سماح صريح رفضًا (انظر [نقطة إنفاذ السياسات](../نقطة-إنفاذ-السياسات/)).
- **معالج الأخطاء**: يحوّل الإخفاقات في مسار القرار إلى رفض، مع التسجيل.

## البنية

```mermaid
flowchart TD
    Request --> Known{"Route and action known?"}
    Known -- no --> Deny
    Known -- yes --> Decide["Evaluate explicit grants"]
    Decide -- error or timeout --> Deny
    Decide -- no matching grant --> Deny
    Decide -- explicit grant --> Allow
    Deny --> Log["Log decision"]
    Allow --> Log
```

يوجد سهم واحد بالضبط إلى السماح، ويتطلب تطابقًا إيجابيًا. وكل حافة أخرى، بما فيها التي لم تخطط لها، تقود إلى الرفض. ذلك الشكل هو النمط كله: الكود الذي يمنح الوصول صغير وصريح، وكل شيء آخر رفض بالبناء.

## مثال

يُظهر كود TypeScript أدناه تفويض العيادة مُعاد الكتابة بالإعدادات الافتراضية الآمنة عند الفشل. يستخدم جدول منح صريحًا، ويعامل المسارات والأدوار غير المعروفة مرفوضة، ويخفق مغلقًا حين تسيء خدمة الموافقة الخارجية التصرف.

```typescript
type Role = "patient" | "nurse" | "physician" | "receptionist" | "billing-contractor";
type Action = "read" | "write";
type ResourceKind = "appointments" | "clinical-notes" | "lab-results" | "invoices";

interface Subject { id: string; roles: readonly string[] } // raw strings: tokens may carry roles we do not know
interface Request { subject: Subject; action: Action; resource: ResourceKind; patientId: string }

type Decision = { allow: true } | { allow: false; reason: string };

const DENY = (reason: string): Decision => ({ allow: false, reason });

// Explicit grants. A role or resource that is not listed has no access.
const GRANTS: Readonly<Record<Role, Partial<Record<ResourceKind, readonly Action[]>>>> = {
  patient: { appointments: ["read", "write"], "lab-results": ["read"], invoices: ["read"] },
  nurse: { appointments: ["read", "write"], "clinical-notes": ["read"], "lab-results": ["read"] },
  physician: { appointments: ["read"], "clinical-notes": ["read", "write"], "lab-results": ["read", "write"] },
  receptionist: { appointments: ["read", "write"] },
  "billing-contractor": { invoices: ["read"] },
};

const KNOWN_ROLES = new Set<string>(Object.keys(GRANTS));

function roleGrants(subject: Subject, resource: ResourceKind, action: Action): boolean {
  return subject.roles
    .filter((r): r is Role => KNOWN_ROLES.has(r)) // unknown roles grant nothing
    .some((r) => GRANTS[r][resource]?.includes(action) ?? false);
}

interface ConsentService {
  hasConsent(patientId: string, subjectId: string, signal: AbortSignal): Promise<boolean>;
}

export class ClinicAuthorizer {
  constructor(private readonly consent: ConsentService, private readonly timeoutMs = 300) {}

  async decide(req: Request): Promise<Decision> {
    if (!roleGrants(req.subject, req.resource, req.action)) return DENY("no matching grant");

    // Patients may only see their own records.
    if (req.subject.roles.includes("patient") && req.subject.roles.length === 1) {
      return req.subject.id === req.patientId ? { allow: true } : DENY("not the patient's own record");
    }

    // Staff need recorded consent. Any failure to confirm consent is a denial.
    try {
      const ok = await this.consent.hasConsent(req.patientId, req.subject.id, AbortSignal.timeout(this.timeoutMs));
      return ok === true ? { allow: true } : DENY("no consent on record");
    } catch (error) {
      console.error("consent check failed; denying", { patientId: req.patientId, error });
      return DENY("consent service unavailable");
    }
  }
}
```

تطبق نقطة الإنفاذ على طبقة HTTP القاعدة نفسها: لا يمكن بلوغ إلا مسار مدرج في الجدول، ولا يمرر الطلب إلا `allow: true` صريح.

```typescript
interface HttpRequest { method: string; path: string; subject?: Subject }
interface HttpResponse { status: number; body: unknown }

const ROUTES: ReadonlyArray<{ method: string; pattern: RegExp; resource: ResourceKind; action: Action }> = [
  { method: "GET", pattern: /^\/patients\/([\w-]+)\/appointments$/, resource: "appointments", action: "read" },
  { method: "GET", pattern: /^\/patients\/([\w-]+)\/lab-results$/, resource: "lab-results", action: "read" },
  { method: "POST", pattern: /^\/patients\/([\w-]+)\/notes$/, resource: "clinical-notes", action: "write" },
  { method: "GET", pattern: /^\/patients\/([\w-]+)\/invoices$/, resource: "invoices", action: "read" },
];

export async function guard(
  req: HttpRequest,
  authorizer: ClinicAuthorizer,
  handler: (req: HttpRequest) => Promise<HttpResponse>,
): Promise<HttpResponse> {
  const route = ROUTES.find((r) => r.method === req.method && r.pattern.test(req.path));
  if (!route) return { status: 404, body: { error: "not found" } }; // unlisted routes do not exist
  if (!req.subject) return { status: 401, body: { error: "authentication required" } };

  const patientId = route.pattern.exec(req.path)![1];
  const decision = await authorizer.decide({ subject: req.subject, action: route.action, resource: route.resource, patientId });

  if (decision.allow !== true) return { status: 403, body: { error: "forbidden" } };
  return handler(req);
}
```

تحمل بضعة خيارات صغيرة النمط. تصل الأدوار سلاسل نصية عادية وتُرشّح مقابل `KNOWN_ROLES`، فلا يمنح رمز بدور مخترع العام القادم شيئًا. والمقارنة `ok === true` لا القيمة الصادقة، فلا تُعد استجابة غريبة مثل `"false"` أو `{}` من خدمة الموافقة موافقة. وتُرجع كتلة `catch` رفضًا بدلًا من السقوط إلى ما بعدها. ويعامل الموجّه المسارات غير المدرجة غير موجودة، فتكون نقطة نهاية تصحيح منسية غير قابلة للبلوغ حتى يضيفها أحد إلى الجدول عن قصد.

## متى تستخدمه

- كل قرار تفويض: المسارات، والسجلات، والحقول، وأفعال الإدارة، والواجهات البرمجية الداخلية.
- قبول المدخلات عند حدود الثقة: أنواع الملفات المسموحة، وأنواع المحتوى، ومجموعات المحارف، وأهداف إعادة التوجيه، وأصول مشاركة الموارد عبر الأصول (CORS).
- التفاوض التشفيري: اقبل فقط الخوارزميات وإصدارات البروتوكول المدرجة. يوصي معيار RFC 8725 بأن تفحص مكتبات JSON Web Token (JWT) الخوارزمية مقابل قائمة سماح، جزئيًا بسبب هجمات تستخدم الخوارزمية `none`.
- سياسة الشبكة: الجدران النارية وسياسات شبكة Kubernetes التي ترفض الحركة ما لم تسمح بها قاعدة.
- ضبط ميزات الأمن: ينبغي أن يترك إعداد مفقود السلوك الحامي مفعّلًا.

## متى لا تستخدمه

- حين يعرّض قرار الإخفاق المغلق السلامة للخطر أكثر من المفتوح. باب الحريق الذي يقفل حين ينقطع التيار قد يقتل الناس؛ وقد يحتاج الوصول الطبي العاجل مسار «كسر الزجاج». اجعل ذلك المسار صريحًا، ومدققًا، وضيقًا بدلًا من جعل النظام كله يخفق مفتوحًا.
- للميزات غير الأمنية حيث يخدم بديل معقول المستخدمين أفضل، مثل التوصيات أو التخصيص. هناك، [التدهور الرشيق](../التدهور-الرشيق/) و[البديل الاحتياطي](../البديل-الاحتياطي/) الأداتان الصحيحتان.
- ذريعةً لحجب كل شيء أثناء التصميم ثم المنح الواسع لاحقًا «لجعله يعمل». نظام الرفض الافتراضي بمنحة حرف بدل هو نظام استثناء متنكر.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا تحصل الأدوار، والمسارات، والعملاء الجدد على وصول حتى يمنحه أحد | يحتاج كل استخدام مشروع جديد منحة صريحة |
| تظهر أخطاء السياسة شكاوى، لا اختراقات | تصبح الانقطاعات في مسار القرار انقطاعات وصول |
| لا يستطيع المهاجمون كسب الوصول بإحداث أخطاء أو انتهاء مهلات | قد تضخّم الفحوص المغلقة عند الإخفاق إخفاق اعتمادية |
| مسار السماح صغير وسهل المراجعة | تحتاج قوائم السماح صيانة مع تطور الاستخدام المشروع |
| يدعم التدقيق: كل منحة مكتوبة | قد تضيف الفرق تحت الضغط منح حرف بدل واسعة |

التوتر المحوري بين الأمن والتوفر. يحمي الإخفاق المغلق البيانات ويكلف وقت التشغيل حين يكون مسار القرار مريضًا. عامل مسار القرار بنية تحتية حرجة: شغّل محرك السياسات قريبًا من المستدعي، وخزّن القرارات الإيجابية الحديثة مؤقتًا لوقت قصير محدود، واحمِه بالمهلات و[قاطع الدائرة](../قاطع-الدائرة/) يخفق مغلقًا أيضًا. وحيث يجب أن يفوز التوفر حقًا، اكتب استثناء الإخفاق المفتوح، وحدّه بأضيق مجموعة أفعال، وأطلق إنذارًا كلما استُخدم.

## ملاحظات التنفيذ

- **ميّزه عن الآمن افتراضيًا.** الإعدادات الافتراضية الآمنة عند الفشل خاصية لمنطق القرار: عدم التطابق والأخطاء يعنيان الرفض. و[آمن افتراضيًا](../آمن-افتراضيًا/) خاصية لمنتج مشحون: ضبطه الجاهز هو الآمن. يعزز كلٌّ منهما الآخر، وقد يملك منتج أحدهما دون الآخر.
- **ميّزه عن الفشل السريع.** يتعلق [الفشل السريع](../الفشل-السريع/) بإظهار الأخطاء مبكرًا بدلًا من الاستمرار في حالة سيئة. وتتعلق الإعدادات الافتراضية الآمنة عند الفشل بأي اتجاه يسلكه قرار أمني حين يكون شيء مجهولًا أو مكسورًا. والإخفاق السريع عند البدء حين يكون ملف السياسة مفقودًا طريقة جيدة لتحقيق الإخفاق المغلق.
- **احذر القيم الصادقة.** في TypeScript وJavaScript، تسمح `if (result.denied)` حين يكون `denied` مفقودًا. اختبر قيمة السماح الصريحة بدلًا من ذلك.
- **راقب كتل catch.** ابحث في قاعدة الكود عن معالجات الأخطاء حول استدعاءات التفويض وتحقق مما يُرجعه كلٌّ منها.
- **استعن بالأنواع.** اتحاد `Decision` بفرع `allow: true` صريح يجعل إرجاع «السماح» عرضًا محرجًا.
- **اختبر المجهولات.** ضمّن اختبارات للأدوار غير المعروفة، والمسارات غير المعروفة، والرموز المشوهة، وخدمة قرار ترمي استثناءً أو تتعلق.
- **اقرنه بأقل الامتيازات.** يعطيك الرفض الافتراضي نقطة بداية فارغة؛ ويبقي [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/) المنح التي تضيفها فوقها صغيرة.

## استخدامات معروفة

- تنهي الجدران النارية تقليديًا قوائم قواعدها بقاعدة «ارفض الكل»، وترفض مجموعات الأمن السحابية الحركة الواردة ما لم تسمح بها قاعدة.
- تحوّل سياسات شبكة Kubernetes حاوية Pod إلى الرفض الافتراضي لاتجاه حركة بمجرد أن تختارها أي سياسة.
- ترفض سياسة الأصل نفسه في المتصفح وCORS القراءات عبر الأصول ما لم يسمح الخادم صراحة بالأصل.
- تقيّم خدمة AWS IAM الطلبات مرفوضة ضمنيًا ما لم تسمح بها سياسة صراحة، ويتغلب الرفض الصريح على أي سماح.
- تتيح سياسة أمن المحتوى للمواقع إعلان مصادر السكربتات التي تسمح بها، حاجبة كل ما عداها.

## أنماط ذات صلة

- [آمن افتراضيًا](../آمن-افتراضيًا/): النظير في ضبط المنتج؛ اشحن بالإعدادات الحامية مفعّلة.
- [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/): يبقي المنح الصريحة فوق الرفض الافتراضي صغيرة قدر الإمكان.
- [الوساطة الكاملة](../الوساطة-الكاملة/): تضمن أن فحص الرفض الافتراضي يعمل عند كل وصول، لا الأول فقط.
- [نقطة إنفاذ السياسات](../نقطة-إنفاذ-السياسات/): المكوّن الذي يجب أن يعامل كل ما عدا السماح الصريح رفضًا.
- [التحقق من المدخلات](../التحقق-من-المدخلات/): يطبق موقف قائمة السماح نفسه على البيانات.
- [الفشل السريع](../الفشل-السريع/): مبدأ ذو صلة لكنه متميز عن إظهار الأخطاء مبكرًا.
- [التدهور الرشيق](../التدهور-الرشيق/) و[البديل الاحتياطي](../البديل-الاحتياطي/): الخياران الصحيحان للميزات غير الأمنية، والخاطئان للتفويض.

## المراجع وقراءات إضافية

- Jerome H. Saltzer وMichael D. Schroeder، «The Protection of Information in Computer Systems»، *Proceedings of the IEEE*، المجلد 63، العدد 9، 1975. <https://doi.org/10.1109/PROC.1975.9939>
- Michael Howard وDavid LeBlanc، *Writing Secure Code*، الطبعة الثانية، Microsoft Press، 2002.
- John Viega وGary McGraw، *Building Secure Software: How to Avoid Security Problems the Right Way*، Addison-Wesley، 2001.
- Yaron Sheffer وDick Hardt وMichael B. Jones، «JSON Web Token Best Current Practices»، RFC 8725، 2020. <https://www.rfc-editor.org/rfc/rfc8725>
- OWASP، «Authorization Cheat Sheet»، OWASP Cheat Sheet Series. <https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>
- MITRE، «CWE-636: Not Failing Securely». <https://cwe.mitre.org/data/definitions/636.html>
- MITRE، «CWE-1188: Initialization of a Resource with an Insecure Default». <https://cwe.mitre.org/data/definitions/1188.html>
- Matt Bishop، *Computer Security: Art and Science*، الطبعة الثانية، Addison-Wesley، 2018.
- ويكيبيديا، «Saltzer and Schroeder's design principles». <https://en.wikipedia.org/wiki/Saltzer_and_Schroeder%27s_design_principles>
