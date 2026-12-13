---
title: حالة الجلسة لدى العميل
slug: حالة-الجلسة-لدى-العميل
category: enterprise-application
kind: pattern
summary: احتفظ بحالة جلسة المستخدم لدى العميل، في ملفات تعريف الارتباط، أو عناوين URL، أو الحقول المخفية، أو الرموز، وأرسلها مع كل طلب حتى يبقى الخادم عديم الحالة.
aliases:
  - حالة الجلسة لدى العميل
  - جلسة ملف تعريف الارتباط
  - الجلسة عديمة الحالة
  - Client Session State
  - Cookie Session
  - Stateless Session
tags:
  - poeaa
  - session-state
  - web
  - scalability
  - security
related:
  - حالة-الجلسة-لدى-الخادم
  - حالة-الجلسة-في-قاعدة-البيانات
  - رمز-الوصول
  - كائن-نقل-البيانات
  - معمارية-عدم-المشاركة
  - التذكار
  - القفل-المتفائل-دون-اتصال
---
# حالة الجلسة لدى العميل

## ملخص

تخزّن حالة الجلسة لدى العميل بيانات التفاعل الجاري للمستخدم لدى العميل وتجعل العميل يعيد إرسالها مع كل طلب. يقرأ الخادم الحالة، ويؤدي عمله، ويعيد نسخة محدثة، دون أن يحتفظ بشيء بينهما. ولأنه لا نسخة خادم تتذكر شيئًا، تستطيع أي نسخة خدمة أي طلب، ما يجعل التوسّع والتحويل عند الإخفاق بسيطين. والثمن أنك يجب أن تحمي بيانات لم تعد تتحكم فيها، وتبقيها صغيرة، وتدفع لنقلها عند كل طلب.

## أسماء أخرى

جلسة ملف تعريف الارتباط، والجلسة عديمة الحالة. وكثيرًا ما تسمّي أطر العمل التطبيق لا النمط: يسمّي Rails مخزنه الافتراضي `CookieStore`، ولدى Express وسيطة `cookie-session`.

## الغرض

تحرير الخادم من حالة المحادثة لكل مستخدم بنقل تلك الحالة إلى العميل، حتى تُعالَج الطلبات بأي خادم ولا يضيع شيء حين يُعاد تشغيل خادم.

## المشكلة

HTTP [بروتوكول عديم الحالة](https://en.wikipedia.org/wiki/Stateless_protocol): كل طلب قائم بذاته. ومع ذلك لأغلب التطبيقات [جلسة](https://en.wikipedia.org/wiki/Session_(computer_science))، محادثة متعددة الخطوات تعتمد فيها الخطوات اللاحقة على السابقة.

فكّر في معالج عروض أسعار تأمين سيارات. تجمع الخطوة الأولى عمر السائق ورمزه البريدي، والثانية المركبة، والثالثة خيارات التغطية، والرابعة تعرض السعر. وتحتاج كل خطوة إجابات السابقة. تشغّل الموقع على اثنتي عشرة حاوية خلف موازن حمل يدوّر الحركة بحرية، ويستبدل فريق المنصة الحاويات عدة مرات يوميًا أثناء عمليات النشر.

فإن احتفظت بإجابات المعالج في ذاكرة الحاوية التي خدمت الخطوة الأولى، قد يهبط طلب الخطوة الثانية للمستخدم على حاوية مختلفة لم تسمع بها قط. تستطيع تثبيت كل مستخدم على حاوية واحدة، لكن حينها يرمي كل نشر العروض الجارية، ولا يعود موازن الحمل قادرًا على توزيع الحركة بالتساوي. وتستطيع كتابة الإجابات في قاعدة بيانات، لكن الآن الزائر المجهول الذي يتخلى عن النموذج بعد الخطوة الأولى يترك صفًا خلفه، وتحتاج مهمة تنظيف لملايين العروض نصف المكتملة. البيانات صغيرة وتخص هذا المستخدم وحده. فلماذا لا تدع المستخدم يحملها؟

## السياق والقوى المؤثرة

- **عدم الحالة يتوسّع.** يمكن إضافة الخادم الذي لا يحمل بيانات جلسة، أو إزالته، أو إعادة تشغيله دون أن يلاحظ أحد.
- **لا يمكن الوثوق بالعميل.** أي شيء ترسله إلى متصفح يمكن قراءته، ونسخه، وإعادة إرساله، وتعديله.
- **عرض النطاق ليس مجانيًا.** تسافر بيانات الجلسة عند كل طلب، كثيرًا على طلبات صور ونصوص برمجية لا تحتاجها.
- **التخزين لدى العميل محدود.** لا تُلزم المتصفحات إلا بدعم نحو 4 كيلوبايت لكل ملف تعريف ارتباط، ولعناوين URL حدود طول عملية.
- **ينبغي ألا تكلّف الجلسات المهجورة شيئًا.** يغلق المستخدمون التبويبات باستمرار؛ ويجب تنظيف التخزين على جانب الخادم لبقاياهم.
- **الإبطال مهم.** تحتاج أحيانًا إنهاء جلسة فورًا، مثلًا بعد تغيير كلمة مرور.

## الحل

سلسل حالة الجلسة، واحمها، وأعطها للعميل. وعند كل طلب، يعيدها العميل، ويتحقق منها الخادم ويفك ترميزها، ويعمل بها، ويعيد نسخة جديدة إن تغيرت.

يسرد فاولر ثلاث وسائل لحمل البيانات: معاملات URL، وحقول النماذج المخفية، و[ملفات تعريف ارتباط HTTP](https://en.wikipedia.org/wiki/HTTP_cookie). وتضيف التطبيقات الحديثة رموز الحامل في الترويسات وتخزين المتصفح الذي تقرؤه شيفرة جانب العميل. وملفات تعريف الارتباط الخيار الأشيع لجلسات المتصفح لأن المتصفح يعيدها تلقائيًا.

المشاركون:

- **حالة الجلسة**: السجل الصغير القابل للتسلسل للمحادثة، كثيرًا [كائن نقل البيانات](../كائن-نقل-البيانات/) مشكّل لهذا الغرض.
- **المرمِّز**: يسلسل الحالة، ويضيف حماية السلامة ([رمز مصادقة رسائل قائم على التجزئة (HMAC)](https://en.wikipedia.org/wiki/HMAC) أو تشفير مصادَق)، ويشفّرها اختياريًا، ويضيف انتهاء صلاحية وإصدار صيغة.
- **الحامل**: ملف تعريف الارتباط، أو الترويسة، أو معامل URL، أو حقل النموذج الذي ينقلها.
- **معالج الخادم**: يفك الترميز ويتحقق عند الدخول، ويعيد الترميز عند الخروج، ويعامل الحالة المفقودة أو غير الصالحة «ابدأ جلسة جديدة».

حماية السلامة ليست اختيارية. فدونها، يستطيع المستخدم تعديل السعر في ملف تعريف ارتباطه. وإن تضمنت الحالة أي شيء ينبغي ألا يقرأه المستخدم، فشفّرها أيضًا.

## البنية

```mermaid
sequenceDiagram
    participant B as Browser
    participant LB as Load balancer
    participant S1 as Server A
    participant S2 as Server B
    B->>LB: POST /quote/step-1 (no state)
    LB->>S1: forward
    S1-->>B: 200, Set-Cookie: quote=sealed(state v1)
    B->>LB: POST /quote/step-2, Cookie: quote=sealed(v1)
    LB->>S2: forward (any server works)
    S2->>S2: verify, decrypt, update
    S2-->>B: 200, Set-Cookie: quote=sealed(state v2)
```

ينشئ الخادم A الحالة ويختمها في ملف تعريف ارتباط. ويهبط الطلب التالي على الخادم B، الذي لم يرَ هذا المستخدم قط. ولا يهم ذلك: تصل الحالة مع الطلب، ويتحقق منها الخادم B بالمفتاح المشترك، ويحدّثها، ويختم نسخة جديدة. ولا يخزّن أي خادم شيئًا بين الطلبات.

## مثال

يختم هذا المرمِّز حالة الجلسة بـAES-256-GCM، تشفير مصادَق يوفر السرية وكشف العبث معًا. ويضيف انتهاء صلاحية وحقل إصدار حتى يمكن رفض ملفات تعريف الارتباط القديمة بعد تغيير الصيغة.

```typescript
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

interface Envelope<T> {
  v: number;   // format version
  exp: number; // expiry, epoch milliseconds
  data: T;
}

export class SessionCodec<T> {
  private static readonly MAX_COOKIE_BYTES = 4_000;

  constructor(
    private readonly key: Buffer, // 32 bytes, shared by every server instance
    private readonly version: number,
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
  ) {
    if (key.length !== 32) throw new Error("AES-256-GCM needs a 32-byte key");
  }

  seal(data: T): string {
    const envelope: Envelope<T> = { v: this.version, exp: this.now() + this.ttlMs, data };
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    const body = Buffer.concat([cipher.update(JSON.stringify(envelope), "utf8"), cipher.final()]);
    const token = Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
    if (token.length > SessionCodec.MAX_COOKIE_BYTES) {
      throw new Error(`Session state too large: ${token.length} bytes`);
    }
    return token;
  }

  open(token: string | undefined): T | undefined {
    if (!token) return undefined;
    try {
      const raw = Buffer.from(token, "base64url");
      const iv = raw.subarray(0, 12);
      const tag = raw.subarray(12, 28);
      const decipher = createDecipheriv("aes-256-gcm", this.key, iv);
      decipher.setAuthTag(tag);
      const json = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
      const envelope = JSON.parse(json) as Envelope<T>;
      if (envelope.v !== this.version || envelope.exp < this.now()) return undefined;
      return envelope.data;
    } catch {
      return undefined; // tampered, truncated, or sealed with another key
    }
  }
}
```

يحتفظ معالج عروض الأسعار بإجاباته في ملف تعريف الارتباط المختوم. ولا يثق المعالج أبدًا بسعر من العميل؛ فهو لا يخزّن إلا المدخلات ويعيد حساب السعر على الخادم.

```typescript
interface QuoteState {
  driverAge?: number;
  postalCode?: string;
  vehicle?: { make: string; model: string; year: number };
  coverage?: "liability" | "comprehensive";
}

const codec = new SessionCodec<QuoteState>(
  Buffer.from(process.env.QUOTE_SESSION_KEY ?? "", "base64"),
  2,              // bump when QuoteState changes shape
  30 * 60 * 1000, // 30 minutes
);

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return undefined;
}

function redirectWithState(location: URL, state: QuoteState): Response {
  const headers = new Headers({ location: location.toString() });
  headers.append(
    "set-cookie",
    `quote=${codec.seal(state)}; Path=/quote; HttpOnly; Secure; SameSite=Lax; Max-Age=1800`,
  );
  return new Response(null, { status: 303, headers });
}

export async function handleVehicleStep(request: Request): Promise<Response> {
  const state = codec.open(readCookie(request, "quote"));
  if (!state?.driverAge || !state.postalCode) {
    return Response.redirect(new URL("/quote/driver", request.url), 303); // start over
  }

  const form = await request.formData();
  const year = Number(form.get("year"));
  if (!Number.isInteger(year) || year < 1980) {
    return new Response("Invalid vehicle year", { status: 400 });
  }

  const next: QuoteState = {
    ...state,
    vehicle: { make: String(form.get("make")), model: String(form.get("model")), year },
  };
  return redirectWithState(new URL("/quote/coverage", request.url), next);
}
```

يمنع `HttpOnly` نصوص جانب العميل من قراءة ملف تعريف الارتباط، ويُبقيه `Secure` بعيدًا عن HTTP العادي، ويقلل `SameSite=Lax` التعرض لـ[تزوير الطلبات عبر المواقع](https://en.wikipedia.org/wiki/Cross-site_request_forgery). ويحد `Path` ملف تعريف الارتباط بعناوين URL للمعالج، فلا يركب مع كل طلب صورة.

## متى تستخدمه

- حين تكون بيانات الجلسة صغيرة: بضعة معرّفات، أو إجابات نماذج، أو تفضيلات، أو سلة قصيرة.
- حين تشغّل نسخ خادم كثيرة قابلة للتبادل وتريد تجنب الجلسات اللاصقة أو مخزن جلسات مشترك.
- حين تكون جلسات كثيرة مجهولة وقصيرة الأمد، وينبغي ألا تكلّفك المهجورة منها شيئًا.
- حين لا تخص البيانات إلا هذا المستخدم ولا يلزم أن يراها مستخدمون آخرون أو عمليات المكتب الخلفي.
- حين تريد أن تترك عمليات النشر وانهيارات الخوادم الجلسات الجارية سليمة.

## متى لا تستخدمه

- حين تكون الحالة كبيرة (سلة كبيرة بتفاصيل منتجات كاملة، أو مسودة مستند). فستتجاوز حدود ملفات تعريف الارتباط أو تبطئ كل طلب.
- حين يجب أن تستطيع إبطال جلسة فورًا. فيبقى ملف تعريف الارتباط المختوم صالحًا حتى ينتهي ما لم تُضف قائمة رفض على جانب الخادم، ما يعيد حالة الخادم.
- حين تكون البيانات حساسة بما يكفي لأنك لا تريدها على الجهاز إطلاقًا، حتى مشفرة، لأسباب تنظيمية أو سياساتية.
- حين يجب أن تتشارك عدة أجهزة أو تبويبات متصفح الجلسة نفسها وتحدّثها. فيحمل كل عميل نسخته، ويفوز آخر كاتب.
- حين تحتاج أجزاء أخرى من النظام قراءة الجلسة، مثلًا وكيل دعم يعرض سلة عميل؛ فاستخدم [حالة الجلسة في قاعدة البيانات](../حالة-الجلسة-في-قاعدة-البيانات/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا تحمل الخوادم شيئًا، فتستطيع أي نسخة خدمة أي طلب | يجب توقيع البيانات (وتشفيرها عادةً) لأن العميل غير موثوق |
| تنجو من إعادات تشغيل الخوادم وعمليات النشر | الحجم محدود والحمولة تسافر عند كل طلب |
| لا تكلّف الجلسات المهجورة شيئًا ولا تحتاج تنظيفًا | يحتاج الإبطال قبل الانتهاء حالة إضافية على جانب الخادم |
| لا مخزن جلسات للتشغيل، أو التوسيع، أو النسخ الاحتياطي | يجب التخطيط لتدوير المفاتيح وإصدارات الصيغة |
| تعمل طبيعيًا عبر المناطق والعناقيد | قد تكتب التبويبات المتزامنة فوق تغييرات بعضها |

التوتر المحوري بين بساطة الخادم والثقة. نقل الحالة إلى العميل يزيل طبقة كاملة من البنية التحتية ويجعل التوسّع الأفقي تافهًا، لكنه يسلّم بياناتك إلى خصم افتراضيًا. وكل فائدة لا تصمد إلا ما صمد تشفيرك وانضباطك في الحجم. فإن وجدت نفسك تضيف قائمة رفض، أو ذاكرة مؤقتة على جانب الخادم للقيم «الحقيقية»، أو حيل ضغط لتتسع تحت 4 كيلوبايت، فالنمط يخبرك أن الحالة تنتمي إلى الخادم.

## ملاحظات التنفيذ

- **اختم، لا ترمّز فقط.** Base64 ليس حماية. استخدم تشفيرًا مصادَقًا أو على الأقل HMAC، وقارن التواقيع في زمن ثابت إن تحققت منها بنفسك.
- **خزّن المدخلات، وأعد حساب المخرجات.** احتفظ بإجابات المستخدم ومعرّفاته في الحالة؛ وأعد حساب الأسعار، والأذونات، والإجماليات على الخادم.
- **خطط لتدوير المفاتيح.** اقبل قائمة مفاتيح للفتح ولا تستخدم إلا الأحدث للختم، حتى تستطيع التدوير دون تسجيل خروج الجميع.
- **أصدِر الصيغة بإصدارات.** يتيح لك حقل إصدار رفض الحالة المكتوبة بإصدارات أقدم أو ترحيلها.
- **انهِ الصلاحية على الجانبين.** يتحكم `Max-Age` في ملف تعريف الارتباط بالمتصفح؛ ويتحكم `exp` المضمّن بالخادم، الذي يجب ألا يثق بأن المتصفح سيحذف أي شيء.
- **انتبه لإعادة الإرسال.** يمكن نسخ ملف تعريف ارتباط مختوم وإعادة إرساله. فإن كانت إعادة إرسال حالة أقدم ضارة (مثلًا خصم لمرة واحدة)، احتفظ بسجل صغير على جانب الخادم للقيم المستهلكة.
- **حدّد نطاق ملف تعريف الارتباط.** استخدم `Path` و`Domain` لإبقائه بعيدًا عن الطلبات التي لا تحتاجه.
- **لا تخلطها برمز وصول.** يثبت [رمز الوصول](../رمز-الوصول/) من هو المستدعي وما يجوز له فعله. وتحمل حالة الجلسة لدى العميل المحادثة. يستطيعان السفر في ملف تعريف الارتباط أو الرمز نفسه، لكن عاملهما شاغلين منفصلين بأعمار منفصلة.

## استخدامات معروفة

- يستخدم Ruby on Rails `ActionDispatch::Session::CookieStore` مخزنَ جلساته الافتراضي؛ ويشفّر الجلسة ويوقّعها في ملف تعريف ارتباط.
- تخزّن وسيطة `cookie-session` في Express الجلسة كاملة في ملف تعريف ارتباط موقّع.
- استخدم ASP.NET Web Forms ‏ViewState، حقل نموذج مخفيًا يحمل حالة الصفحة بين عمليات الإرسال الراجعة.
- كثيرًا ما تحتفظ تطبيقات الصفحة الواحدة بحالة المعالج والمرشحات في سلسلة استعلام URL، ما يجعلها أيضًا قابلة للإضافة إلى المفضلة.

## أنماط ذات صلة

- [حالة الجلسة لدى الخادم](../حالة-الجلسة-لدى-الخادم/): تحتفظ بالحالة في ذاكرة الخادم أو مخزن جلسات ولا تعطي العميل إلا معرّفًا.
- [حالة الجلسة في قاعدة البيانات](../حالة-الجلسة-في-قاعدة-البيانات/): تخزّن الحالة صفوفًا في قاعدة بيانات التطبيق، مرئية لبقية النظام.
- [رمز الوصول](../رمز-الوصول/): اعتماد يحمله العميل للهوية والتفويض، كثيرًا ما يُطبَّق بتقنيات التوقيع نفسها.
- [كائن نقل البيانات](../كائن-نقل-البيانات/): شكل مناسب قابل للتسلسل للحالة التي يحملها العميل.
- [معمارية عدم المشاركة](../معمارية-عدم-المشاركة/): المعمارية التي تجعلها حالة الجلسة لدى العميل سهلة في طبقة الويب.
- [التذكار](../التذكار/): فكرة مشابهة على مستوى الكائن، تسلّم حالة ملتقطة للاستعادة لاحقًا دون كشف الداخلية.
- [القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/): يحمل رقم إصدار في حالة العميل لكشف معاملات العمل المتعارضة.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، الفصل 6، «Session State»، والفصل 17، «Session State Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Client Session State»، فهرس *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/clientSessionState.html>
- Adam Barth، «HTTP State Management Mechanism»، RFC 6265، IETF، 2011. <https://www.rfc-editor.org/rfc/rfc6265>
- OWASP، «Session Management Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html>
- توثيق Ruby on Rails API، «ActionDispatch::Session::CookieStore». <https://api.rubyonrails.org/classes/ActionDispatch/Session/CookieStore.html>
- توثيق Express، «cookie-session middleware». <https://expressjs.com/en/resources/middleware/cookie-session.html>
- MDN Web Docs، «Using HTTP cookies». <https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies>
- ويكيبيديا، «Session (computer science)». <https://en.wikipedia.org/wiki/Session_(computer_science)>
