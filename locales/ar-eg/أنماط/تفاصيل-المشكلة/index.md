---
title: تفاصيل المشكلة
slug: تفاصيل-المشكلة
category: api-design
kind: pattern
summary: أبلغ عن أخطاء واجهات HTTP البرمجية بشكل JSON قياسي واحد مقروء آليًا، فيه معرّف موارد موحد للنوع، وعنوان، وحالة، وتفصيل، وحقول امتداد اختيارية.
aliases:
  - تفاصيل المشكلة
  - Problem JSON
  - أخطاء RFC 9457
  - تقرير الخطأ
  - Problem Details
  - RFC 9457 errors
  - Error Report
tags:
  - http
  - rest
  - error-handling
  - interoperability
related:
  - نوع-النتيجة
  - إخفاء-الأخطاء
  - التحقق-من-المدخلات
  - الفشل-السريع
  - التفاوض-على-المحتوى
  - الطلب-المجمّع
  - الطلب-الشرطي
  - إصدارات-واجهة-برمجة-التطبيقات
---
# تفاصيل المشكلة

## ملخص

تفاصيل المشكلة صيغة قياسية، يعرّفها RFC 9457، لجسم استجابة خطأ HTTP. كل خطأ كائن JSON (أو XML) فيه معرّف موارد موحد `type` يحدد نوع المشكلة، و`title` قصير، ورمز `status`، و`detail` مقروء للبشر، و`instance` يعرّف هذا الحدوث، وأي أعضاء امتداد يعرّفها نوع المشكلة. ويحصل العملاء على محلل واحد لكل الأخطاء ويستطيعون التفرع على `type` بدلًا من كشط نصوص الرسائل.

## أسماء أخرى

Problem JSON (من نوع الوسائط `application/problem+json`)، وأخطاء RFC 7807 (الـRFC الأقدم، الذي أبطله الآن RFC 9457)، وتقرير الخطأ (Error Report) في *Patterns for API Design*.

## الغرض

إعطاء واجهات HTTP البرمجية شكل خطأ واحدًا موثّقًا مقروءًا آليًا، حتى يستطيع العملاء التفاعل مع مشكلات محددة برمجيًا، ويستطيع البشر فهمها، ويتوقف كل خدمة في المنظمة عن اختراع غلاف أخطائها الخاص.

## المشكلة

نمت منصة مدفوعات إلى دزينة خدمات. ويجمع فريق هاتف يدمج الدفع أجسام الأخطاء التي يراها:

```text
{"error": "card_declined"}
{"errors": [{"code": 1042, "msg": "Invalid amount"}]}
{"success": false, "message": "Customer not found"}
<html><body><h1>502 Bad Gateway</h1></body></html>
"Something went wrong"
```

اختارت كل خدمة شكلها الخاص. يحتوي العميل خمسة محللات أخطاء، واثنان منها يطابقان نص رسائل إنجليزية، ما انكسر الشهر الماضي حين أصلح أحد خطأً مطبعيًا. ولا يمكن ربط أخطاء التحقق بحقول النماذج لأن خدمة واحدة فقط تقول أي حقل فشل. ولا يستطيع الدعم ربط لقطة شاشة خطأ مستخدم بسطر سجل لأن لا شيء في الجسم يعرّف الحدوث. وحين تعيد بوابة أمام كل شيء صفحة خطأ HTML خاصة بها، ينهار التطبيق وهو يحاول تحليلها JSON.

رمز الحالة وحده لا يكفي. قد يعني «403 Forbidden» «خطتك لا تتضمن هذه الميزة»، أو «حسابك معلّق»، أو «هذه البطاقة تخص عميلًا آخر»، وينبغي أن يفعل العميل شيئًا مختلفًا في كل حالة.

## السياق والقوى المؤثرة

- **رموز الحالة خشنة.** هناك بضع عشرات منها وآلاف المشكلات المميزة.
- **يحتاج العملاء معرّفات مستقرة.** تنكسر المطابقة على نص مقروء للبشر كلما تغيرت الصياغة أو اللغة.
- **يحتاج البشر تفسيرات.** يريد المطورون الذين يصححون تكاملًا جملة مقروءة ورابطًا إلى التوثيق.
- **بعض المشكلات تحمل بيانات.** ينبغي أن يقول إخفاق التحقق أي الحقول فشلت؛ وقد يتضمن خطأ نفاد الرصيد الرصيد.
- **يجب ألا تسرّب الأخطاء الداخليات.** آثار المكدس، وSQL، وأسماء المضيفات في أجسام الأخطاء خطر أمني.
- **فرق كثيرة، منصة واحدة.** دون معيار مشترك، يخترع كل فريق غلافًا مختلفًا قليلًا.
- **يولّد الوسطاء أخطاءً أيضًا.** تنتج البوابات، وموازنات الحمل، والأطر استجابات أخطائها الخاصة.

## الحل

أعد كل خطأ بنوع الوسائط `application/problem+json` وجسم مبني من هذه الأعضاء القياسية:

- **`type`**: مرجع معرّف موارد موحد يعرّف نوع المشكلة، مثل `https://api.example.com/problems/insufficient-funds`. هذا هو المعرّف المستقر المقروء آليًا الذي يتفرع عليه العملاء. ومثاليًا يُحلّ إلى توثيق. وحين يغيب، يكون افتراضيه `about:blank`، بمعنى «لا شيء أكثر تحديدًا من رمز الحالة».
- **`title`**: ملخص قصير مقروء للبشر لنوع المشكلة. وينبغي ألا يتغير من حدوث إلى حدوث.
- **`status`**: رمز حالة HTTP، مكررًا للتيسير حين يُسجّل الجسم أو يُمرر دون ترويساته.
- **`detail`**: تفسير مقروء للبشر لهذا الحدوث المحدد. وينبغي ألا يحلله العملاء.
- **`instance`**: مرجع معرّف موارد موحد يعرّف هذا الحدوث، مفيد للدعم وربط السجلات.

قد يعرّف **نوع المشكلة** **أعضاء امتداد**: حقولًا إضافية بمعنى موثّق، مثل `balance` و`accounts` لمشكلة نفاد الرصيد، أو مصفوفة `errors` لإخفاقات التحقق على مستوى الحقل. ويجب أن يتجاهل العملاء الامتدادات التي لا يعرفونها، فتستطيع إضافتها دون كسر أحد.

المشاركون:

- **سجل أنواع المشكلات**: القائمة الموثّقة لمعرّفات `type` التي تستطيع واجهتك البرمجية إعادتها، بعناوينها، ورموز حالتها، وامتداداتها. وتحتفظ IANA أيضًا بسجل لأنواع المشكلات الشائعة بموجب RFC 9457.
- **أخطاء النطاق**: استثناءات أو قيم نتائج في الخدمة تحمل نوع مشكلة وتفاصيل الحدوث.
- **مخطّط الأخطاء**: مكان واحد، عادةً برمجية وسيطة، يحوّل أخطاء النطاق والاستثناءات غير المتوقعة إلى استجابات مشكلات، ولا شيء آخر.
- **معالج أخطاء العميل**: يحلل أي جسم `application/problem+json` ويوزع على `type`.

## البنية

```mermaid
flowchart LR
    H[Route handler] -->|throws| E{Error mapper}
    E -->|known ApiProblem| P1[problem+json: specific type, extensions]
    E -->|validation failure| P2[problem+json: validation type, errors array]
    E -->|unexpected error| P3[problem+json: about:blank 500, instance id only]
    E --> L[(Log with instance id and stack trace)]
    P1 --> C[Client: switch on type]
    P2 --> C
    P3 --> C
```

لا تكتب معالجات المسارات أجسام الأخطاء بنفسها أبدًا. ترمي (أو تعيد) مشكلة منمّطة، ويسلسلها مخطّط الأخطاء. تحتفظ المشكلات المعروفة بنوعها المحدد وامتداداتها. وتصبح الاستثناءات غير المتوقعة `500` عامًا بلا داخليات في الجسم، بينما يذهب أثر المكدس الكامل إلى السجل تحت معرّف `instance` نفسه الذي يراه العميل. وللعميل محلل واحد و`switch` على `type`.

## مثال

تعرّف خدمة الدفع أنواع مشكلاتها مرة، وترميها من كود النطاق، وتخطّط كل شيء في دالة برمجية وسيطة واحدة.

```typescript
export interface ProblemDocument {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  [extension: string]: unknown;
}

const PROBLEM_BASE = "https://api.example.com/problems";

export class ApiProblem extends Error {
  constructor(
    public readonly type: string,
    public readonly title: string,
    public readonly status: number,
    public readonly detail?: string,
    public readonly extensions: Record<string, unknown> = {},
  ) {
    super(detail ?? title);
  }
}

export class InsufficientFunds extends ApiProblem {
  constructor(balanceCents: number, requiredCents: number, accountUri: string) {
    super(
      `${PROBLEM_BASE}/insufficient-funds`,
      "Insufficient funds",
      403,
      `Balance is ${balanceCents} cents; this payment needs ${requiredCents} cents.`,
      { balanceCents, requiredCents, accounts: [accountUri] },
    );
  }
}

export interface FieldError {
  pointer: string; // JSON Pointer into the request body, for example "/amount"
  detail: string;
}

export class ValidationFailed extends ApiProblem {
  constructor(errors: FieldError[]) {
    super(`${PROBLEM_BASE}/validation-failed`, "Request body is invalid", 422,
      `${errors.length} field(s) failed validation.`, { errors });
  }
}

export function toProblemResponse(error: unknown, log: (entry: object) => void): Response {
  const instance = `urn:uuid:${crypto.randomUUID()}`;
  let body: ProblemDocument;

  if (error instanceof ApiProblem) {
    body = {
      ...error.extensions,
      type: error.type,
      title: error.title,
      status: error.status,
      detail: error.detail,
      instance,
    };
    log({ level: "info", instance, type: error.type });
  } else {
    // Never leak internals: the stack trace goes to the log, not the client.
    body = { type: "about:blank", title: "Internal Server Error", status: 500, instance };
    log({ level: "error", instance, error: error instanceof Error ? error.stack : String(error) });
  }

  return new Response(JSON.stringify(body), {
    status: body.status,
    headers: { "content-type": "application/problem+json" },
  });
}
```

يرمي معالج مسار مشكلات النطاق ويدع المخطّط يفعل الباقي.

```typescript
interface PaymentRequest { amountCents: number; currency: string; accountId: string }

interface Ledger { balanceOf(accountId: string): Promise<number> }

function validate(input: Partial<PaymentRequest>): PaymentRequest {
  const errors: FieldError[] = [];
  if (!Number.isInteger(input.amountCents) || (input.amountCents ?? 0) <= 0) {
    errors.push({ pointer: "/amountCents", detail: "Must be a positive integer." });
  }
  if (!/^[A-Z]{3}$/.test(input.currency ?? "")) {
    errors.push({ pointer: "/currency", detail: "Must be an ISO 4217 code such as USD." });
  }
  if (!input.accountId) errors.push({ pointer: "/accountId", detail: "Required." });
  if (errors.length > 0) throw new ValidationFailed(errors);
  return input as PaymentRequest;
}

export async function createPayment(request: Request, ledger: Ledger): Promise<Response> {
  try {
    const payment = validate((await request.json()) as Partial<PaymentRequest>);
    const balance = await ledger.balanceOf(payment.accountId);
    if (balance < payment.amountCents) {
      throw new InsufficientFunds(balance, payment.amountCents, `/accounts/${payment.accountId}`);
    }
    // ... charge and persist
    return Response.json({ status: "accepted" }, { status: 201 });
  } catch (error) {
    return toProblemResponse(error, (entry) => console.log(JSON.stringify(entry)));
  }
}
```

للعميل مسار خطأ واحد بالضبط. يفحص نوع الوسائط، فتُعالج صفحة HTML من وكيل يسيء التصرف إخفاقًا عامًا بدلًا من إسقاط محلل JSON.

```typescript
async function readProblem(response: Response): Promise<ProblemDocument> {
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.startsWith("application/problem+json")) {
    return (await response.json()) as ProblemDocument;
  }
  return { type: "about:blank", title: response.statusText || "Error", status: response.status };
}

async function pay(payment: PaymentRequest, showFieldErrors: (errors: FieldError[]) => void): Promise<string> {
  const response = await fetch("https://api.example.com/v1/payments", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, application/problem+json" },
    body: JSON.stringify(payment),
  });
  if (response.ok) return "Payment accepted";

  const problem = await readProblem(response);
  switch (problem.type) {
    case `${PROBLEM_BASE}/validation-failed`:
      showFieldErrors(problem.errors as FieldError[]);
      return "Please fix the highlighted fields";
    case `${PROBLEM_BASE}/insufficient-funds`:
      return `Top up your account: ${problem.detail}`;
    default:
      return `Payment failed (reference ${problem.instance ?? "none"})`;
  }
}
```

تدع قيمة `instance` المعروضة للمستخدم الدعم يجد سطر السجل الدقيق. ويستخدم امتداد التحقق `errors` مؤشرات JSON Pointer، وهي المقاربة التي يوضحها RFC 9457 نفسه للإبلاغ عن عدة مشكلات تحقق في استجابة واحدة.

## متى تستخدمه

- تبني واجهة HTTP برمجية، خاصة واحدة تستهلكها فرق أو شركات لا تتحكم فيها.
- تكشف عدة خدمات أو فرق واجهات برمجية وتريد شكل خطأ واحدًا عبرها كلها.
- يحتاج العملاء التفاعل بشكل مختلف مع أخطاء مختلفة تتشارك رمز حالة.
- يجب ربط إخفاقات التحقق بحقول إدخال محددة في واجهة مستخدم.
- يحتاج الدعم والعمليات ربط خطأ مرئي للعميل بسجلات الخادم.

## متى لا تستخدمه

- واجهتك البرمجية ليست HTTP. لـgRPC نموذج `google.rpc.Status` الخاص بتفاصيل منمّطة، يصفه AIP-193 لدى Google؛ استخدم الآلية الأصلية للبروتوكول.
- لديك أصلًا صيغة أخطاء موثّقة متبناة على نطاق واسع (مثلًا، معيار منصة منشور) والتحول سيكسر عملاء كثيرين. فكّر في تقديم تفاصيل المشكلة عبر [التفاوض على المحتوى](../التفاوض-على-المحتوى/) أو في [إصدار واجهة برمجية](../إصدارات-واجهة-برمجة-التطبيقات/) جديد بدلًا من ذلك.
- «الخطأ» نتيجة عمل طبيعية يتوقعها العميل، مثل «لا رحلات مطابقة». أعدها استجابة ناجحة بنتيجة فارغة، لا مشكلة.
- داخل عملية واحدة. استخدم الاستثناءات أو [نوع النتيجة](../نوع-النتيجة/) في الكود وحوّل إلى تفاصيل المشكلة فقط عند حدود HTTP.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| محلل واحد لكل خطأ من كل خدمة | يتطلب انضباطًا: يجب أن تمتثل كل خدمة وبوابة |
| تستبدل معرّفات `type` المستقرة مطابقة النصوص الهشة | أنواع المشكلات عقد واجهة برمجية وتحتاج توثيقًا وإصدارات |
| تحمل الامتدادات بيانات منظمة دون كسر العملاء | سهل الإفراط في استخدام `detail` لبيانات سيحللها العملاء حينها |
| نوع وسائط قياسي تدعمه أطر كثيرة | تتجادل الفرق حول الدقة: أنواع كثيرة جدًا أو قليلة جدًا |
| يربط `instance` أخطاء العميل بسجلات الخادم | قد تظل البوابات والوكلاء يعيدون أخطاءً غير ممتثلة |

التوتر المحوري بين التعبيرية والاستقرار. كل نوع مشكلة تعرّفه وعد: سيتفرع عليه العملاء، فلا تستطيع إعادة تسميته أو إزالته باستخفاف. عرّف أنواعًا قليلة جدًا فيعود العملاء إلى تحليل `detail`؛ وعرّف كثيرة جدًا فيصبح السجل ضجيجًا. استهدف نوعًا واحدًا لكل شيء مميز يستطيع العميل فعله بشأن المشكلة. وإن قاد خطآن إلى تفاعل العميل نفسه، فيستطيعان مشاركة نوع والاختلاف في `detail`.

## ملاحظات التنفيذ

- **خطّط الأخطاء في مكان واحد.** تحوّل برمجية وسيطة أو مرشح استثناءات أخطاء النطاق إلى مشكلات. وينبغي ألا تصنع المعالجات JSON الأخطاء يدويًا.
- **لا تسرّب.** لا تضع أبدًا آثار المكدس، أو SQL، أو أسماء المضيفات الداخلية، أو الأسرار في `detail` أو الامتدادات. سجّلها مقابل معرّف `instance` بدلًا من ذلك؛ وهذا عكس [إخفاء الأخطاء](../إخفاء-الأخطاء/)، الذي يبتلع المعلومات تمامًا.
- **اجعل معرّفات `type` قابلة للحل.** تساعد صفحة عند معرّف النوع تصف المشكلة، وامتداداتها، وما يُفعل كل مُدمِج. ويسمح RFC 9457 بمعرّفات غير قابلة للحل، لكن التوثيق أفضل.
- **استخدم `about:blank` باقتصاد.** إنه صحيح للإخفاقات العامة التي لا تحتاج أكثر من رمز الحالة، مثل `500` غير متوقع.
- **أبقِ `status` متسقًا مع سطر حالة HTTP.** يربك عدم التطابق العملاء والمراقبة.
- **استخدمه لأخطاء كل بند أيضًا.** في استجابة [الطلب المجمّع](../الطلب-المجمّع/)، يستطيع كل بند فاشل حمل كائن مشكلة.
- **اضبط الحواف.** ينبغي ضبط بوابات الواجهات البرمجية، وموازنات الحمل، والأطر لإصدار تفاصيل المشكلة للأخطاء التي تولّدها، مثل `404`، و`413`، و`429`.
- **تحقق مبكرًا.** ينتج [التحقق من المدخلات](../التحقق-من-المدخلات/) و[الفشل السريع](../الفشل-السريع/) عند الحدود مشكلات تحقق واضحة قبل أن يفشل كود أعمق بغموض.
- **اختبر العقد.** ضمّن استجابات الأخطاء في اختبارات العقود وفي وصف OpenAPI لديك، لا المسار السعيد فقط.

## استخدامات معروفة

- لـASP.NET Core دعم `ProblemDetails` مدمج ويستطيع توليد استجابات مشكلات لأخطاء الواجهات البرمجية تلقائيًا.
- قدّم Spring Framework 6 كلًّا من `ProblemDetail` و`ErrorResponse` لأجسام أخطاء على طراز RFC 7807 في Spring MVC وWebFlux.
- تتطلب إرشادات Zalando للواجهات البرمجية RESTful استخدام Problem JSON لاستجابات الأخطاء.
- تحتفظ IANA بسجل HTTP Problem Types الذي أنشأه RFC 9457.

## أنماط ذات صلة

- [نوع النتيجة](../نوع-النتيجة/): الطريقة داخل العملية لنمذجة الإخفاقات؛ حوّل إلى تفاصيل المشكلة عند حدود HTTP.
- [إخفاء الأخطاء](../إخفاء-الأخطاء/): النمط المضاد لابتلاع معلومات الخطأ؛ تكشف تفاصيل المشكلة المعلومات الصحيحة للجمهور الصحيح.
- [التحقق من المدخلات](../التحقق-من-المدخلات/): المصدر الرئيسي لمشكلات التحقق `422`.
- [الفشل السريع](../الفشل-السريع/): ارفض الطلبات السيئة مبكرًا بمشكلة دقيقة.
- [التفاوض على المحتوى](../التفاوض-على-المحتوى/): يدع العملاء يطلبون `application/problem+json` أو `application/problem+xml`.
- [الطلب المجمّع](../الطلب-المجمّع/): يستخدم كائنات المشكلات لإخفاقات كل بند.
- [الطلب الشرطي](../الطلب-الشرطي/): تستفيد استجابات `412` و`428` من جسم مشكلة يشرح كيفية التعافي.
- [إصدارات واجهة برمجة التطبيقات](../إصدارات-واجهة-برمجة-التطبيقات/): تبني تفاصيل المشكلة في واجهة برمجية قائمة تغيير عقد يُطرح بتعمد.

## المراجع وقراءات إضافية

- M. Nottingham وE. Wilde وS. Dalal، RFC 9457، «Problem Details for HTTP APIs»، IETF، 2023. <https://www.rfc-editor.org/rfc/rfc9457>
- M. Nottingham وE. Wilde، RFC 7807، «Problem Details for HTTP APIs»، IETF، 2016. المواصفة الأصلية، التي أبطلها الآن RFC 9457. <https://www.rfc-editor.org/rfc/rfc7807>
- IANA، سجل «HTTP Problem Types». <https://www.iana.org/assignments/http-problem-types>
- Google، «AIP-193: Errors»، API Improvement Proposals. نموذج الأخطاء لواجهات Google البرمجية، مقاربة بديلة. <https://google.aip.dev/193>
- Microsoft، «Handle errors in ASP.NET Core APIs»، توثيق ASP.NET Core. <https://learn.microsoft.com/en-us/aspnet/core/fundamentals/error-handling-api>
- Spring، «Error Responses»، التوثيق المرجعي لـSpring Framework. <https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-ann-rest-exceptions.html>
- Zalando، «RESTful API and Event Guidelines». <https://opensource.zalando.com/restful-api-guidelines/>
- Olaf Zimmermann وMirko Stocker وDaniel Lübke وUwe Zdun وCesare Pautasso، *Patterns for API Design*، Addison-Wesley، 2022. يصف نمط Error Report. <https://www.informit.com/store/patterns-for-api-design-simplifying-integration-with-9780137670109>
- ويكيبيديا، «List of HTTP status codes». <https://en.wikipedia.org/wiki/List_of_HTTP_status_codes>
