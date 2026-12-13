---
title: رمز الوصول
slug: رمز-الوصول
category: microservices
kind: pattern
summary: اجعل الحافة تصادق كل طلب مرة واحدة وتمرر رمزًا موقّعًا يصف المستدعي إلى الخدمات اللاحقة، التي تتحقق منه وتتخذ قرارات التفويض الخاصة بها.
aliases:
  - رمز الوصول
  - نشر الرمز الحامل
  - نشر الهوية
  - Access Token
  - Bearer Token Propagation
  - Identity Propagation
tags:
  - microservices
  - security
  - authentication
  - authorization
related:
  - بوابة-واجهة-برمجة-التطبيقات
  - الهوية-الموحدة
  - التفريغ-إلى-البوابة
  - حارس-البوابة
  - مفتاح-الخادم
  - هيكل-الخدمات-المصغرة
  - شبكة-الخدمات
---
# رمز الوصول

## ملخص

في نمط رمز الوصول، تصادق [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/) العميل ثم تمرر [رمز وصول](https://en.wikipedia.org/wiki/Access_token) مع كل طلب تمرره. والرمز، عادةً [رمز ويب JSON](https://en.wikipedia.org/wiki/JSON_Web_Token) (JWT) موقّع، يذكر من المستدعي وما يجوز له فعله. وتتحقق كل خدمة من الرمز محليًا وتتخذ قرارات التفويض الخاصة بها، دون الرجوع إلى خدمة هوية مع كل طلب.

## أسماء أخرى

نشر الرمز الحامل (Bearer Token Propagation)، ونشر الهوية (Identity Propagation). وبمفردات OAuth 2.0، تعمل الخدمات خوادم موارد تتحقق من رموز الوصول.

## الغرض

إخبار كل خدمة في مسار طلب بأمان من المستدعي الأصلي، حتى تستطيع كل خدمة فرض قواعد الوصول الخاصة بها، بينما تحدث المصادقة نفسها مرة واحدة، عند الحافة.

## المشكلة

يفتح عميل تطبيقك على الجوال ويطلب الطلب 8841. يدخل الطلب عبر بوابة الواجهات البرمجية ويبلغ خدمة الطلبات، التي تستدعي خدمة المدفوعات لعرض الخصم. ولكلٍّ من تلك الخدمات قواعد وصولها. يجب ألا تُرجع خدمة الطلبات إلا الطلبات التي تخص العميل، ما لم يكن المستدعي موظف دعم. ويجب ألا تكشف خدمة المدفوعات تفاصيل البطاقة الكاملة أبدًا لأحد غير المكتب الخلفي للفوترة.

في متراصّ، كان كائن جلسة في الذاكرة يخبر كل وحدة من المستخدم. والآن لا ذاكرة مشتركة. تستطيع ترك كل خدمة تصادق المستخدم بنفسها، لكن حينها تحتاج كلٌّ منها بيانات اعتماد المستخدم أو مخزن جلساته، وينتهي الأمر بكلمة مرور أو ملف تعريف ارتباط جلسة يتدفق عبر الأنظمة الداخلية. وتستطيع ترك البوابة تؤدي كل التفويض، لكن البوابة لا تعرف أن الطلب 8841 يخص العميل c-77؛ خدمة الطلبات وحدها تعرف ذلك. وتستطيع جعل الخدمات تثق بترويسة `X-User-Id` من البوابة، لكن حينها يستطيع أي شيء يبلغ الشبكة الداخلية ادعاء أنه أي أحد.

## السياق والقوى المؤثرة

- **المصادقة مكانها مكان واحد.** تدفقات تسجيل الدخول، والمصادقة متعددة العوامل، وإدارة الجلسات صعبة الإصابة وينبغي ألا يُعاد تنفيذها لكل خدمة.
- **التفويض كثيرًا ما يكون خاصًا بالنطاق.** تحتاج فحوص الملكية بيانات لا تملكها إلا الخدمة المالكة.
- **يجب ألا تثق الخدمات بالشبكة.** يفترض موقف [انعدام الثقة](https://en.wikipedia.org/wiki/Zero_trust_security_model) أن مهاجمًا قد يكون بالداخل أصلًا.
- **الاستدعاءات لكل طلب إلى خدمة هوية مكلفة.** تضيف تأخيرًا وتجعل خدمة الهوية نقطة إخفاق وحيدة لكل طلب.
- **لا يزال يجب أن يعمل الإبطال.** المستخدم الذي يسجل الخروج أو يُعطَّل ينبغي أن يفقد الوصول سريعًا بشكل معقول.
- **الرموز تتسرب.** تلتقط السجلات، وتقارير الأخطاء، وأدوات التصحيح الترويسات؛ وأيًّا كان ما تضعه في رمز، افترض أن أحدًا سيقرؤه في النهاية.

## الحل

صادق عند الحافة، ثم انشر الهوية رمزًا قابلًا للتحقق.

1. يصادق العميل لدى مزوّد هوية (مثلًا، عبر [OpenID Connect](https://en.wikipedia.org/wiki/OpenID_Connect)) أو لدى البوابة نفسها.
2. تتحقق البوابة من بيانات اعتماد العميل (ملف تعريف ارتباط جلسة، أو رمز معتم، أو JWT خارجي) وترفق رمز وصول بكل طلب تمرره. وكثيرًا ما تبادل بيانات الاعتماد الخارجية برمز داخلي قصير العمر لا يحمل إلا المطالبات التي تحتاجها الخدمات.
3. تتحقق كل خدمة من توقيع الرمز مقابل المفاتيح العامة المنشورة للمُصدِر، وتفحص المُصدِر، والجمهور، والانتهاء، وتستخرج هوية المستدعي، ونطاقاته، وأدواره.
4. تطبق الخدمة قواعد التفويض الخاصة بها، جامعةً مطالبات الرمز مع بياناتها.
5. حين تستدعي خدمة خدمة أخرى نيابة عن المستخدم، تمرر الرمز، أو تبادله بآخر أضيق.

المشاركون:

- **مزوّد الهوية أو مُصدِر الرموز**: يوقّع الرموز وينشر مفاتيحه العامة، عادةً مجموعة مفاتيح ويب JSON (JWKS).
- **بوابة الواجهات البرمجية**: تصادق المستدعي الخارجي وترفق رمز الوصول الداخلي.
- **خدمات الموارد**: تتحقق من الرموز وتفوّض الطلبات.
- **رمز الوصول**: مجموعة مطالبات موقّعة قصيرة العمر، مثل الموضوع، والمُصدِر، والجمهور، والانتهاء، والنطاقات.

استخدام رمز موقّع مكتفٍ بذاته يُبقي التحقق محليًا: لا استدعاء شبكة لكل طلب. والبديل رمز معتم تفحصه الخدمات عبر استبطان الرموز (RFC 7662)؛ أسهل إبطالًا وأصعب توسيعًا.

## البنية

```mermaid
sequenceDiagram
    participant App as Mobile app
    participant IdP as Identity provider
    participant GW as API gateway
    participant O as Order service
    participant P as Payment service
    App->>IdP: Sign in (OpenID Connect)
    IdP-->>App: Tokens
    App->>GW: GET /orders/8841 (external token)
    GW->>GW: Validate, mint 5-minute internal JWT
    GW->>O: GET /orders/8841 + Authorization: Bearer JWT
    O->>O: Verify signature, iss, aud, exp; check ownership
    O->>P: GET /payments?orderId=8841 + Bearer JWT
    P->>P: Verify token; check scope payments:read
    P-->>O: Payment summary
    O-->>GW: Order with payment
    GW-->>App: 200 OK
```

البوابة هي المكوّن الوحيد الذي يعالج بيانات الاعتماد الخارجية. وكل قفزة داخلية تحمل رمزًا موقّعًا. وتتحقق كل خدمة منه باستقلال باستخدام مفاتيح عامة مخزنة مؤقتًا، فلا تحتاج أي خدمة الثقة بالشبكة أو بكلمة القفزة السابقة.

## مثال

يفحص المتحقق أدناه رموز JWT الموقّعة بـRS256 باستخدام وحدة `crypto` في Node فقط. ويثبّت الخوارزمية، ويخزّن مفاتيح المُصدِر مؤقتًا، ويحدّثها حين يرى معرّف مفتاح غير معروف (المفاتيح تُدوَّر)، ويتحقق من المطالبات القياسية بسماح صغير لانحراف الساعة. وفي الإنتاج ستستخدم عادةً مكتبة مصونة؛ والمغزى هنا إظهار ما يجب أن تفحصه مثل هذه المكتبة.

```typescript
import { createPublicKey, verify, type KeyObject } from "node:crypto";

type Jwk = { kty: string; kid?: string; use?: string; n?: string; e?: string };

export interface Principal {
  subject: string;
  scopes: Set<string>;
  roles: string[];
  token: string; // kept so it can be forwarded downstream
}

export class UnauthorizedError extends Error {
  constructor(reason: string) {
    super(`Unauthorized: ${reason}`);
    this.name = "UnauthorizedError";
  }
}

interface VerifierOptions {
  issuer: string;
  audience: string;
  jwksUrl: string;
  clockSkewSeconds?: number;
}

export class AccessTokenVerifier {
  private keys = new Map<string, KeyObject>();
  private lastRefresh = 0;

  constructor(private readonly options: VerifierOptions) {}

  async verify(authorizationHeader: string | undefined): Promise<Principal> {
    const token = authorizationHeader?.match(/^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/)?.[1];
    if (!token) throw new UnauthorizedError("missing bearer token");
    const [headerB64, payloadB64, signatureB64] = token.split(".");

    const header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8")) as { alg?: string; kid?: string };
    if (header.alg !== "RS256") throw new UnauthorizedError("unexpected algorithm"); // never accept "none"
    if (!header.kid) throw new UnauthorizedError("missing key id");

    const key = await this.keyFor(header.kid);
    const signedData = Buffer.from(`${headerB64}.${payloadB64}`);
    if (!verify("sha256", signedData, key, Buffer.from(signatureB64, "base64url"))) {
      throw new UnauthorizedError("bad signature");
    }

    const claims = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as {
      iss?: string; sub?: string; aud?: string | string[]; exp?: number; nbf?: number; scope?: string; roles?: string[];
    };
    const now = Math.floor(Date.now() / 1000);
    const skew = this.options.clockSkewSeconds ?? 30;
    const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];

    if (claims.iss !== this.options.issuer) throw new UnauthorizedError("wrong issuer");
    if (!audiences.includes(this.options.audience)) throw new UnauthorizedError("wrong audience");
    if (typeof claims.exp !== "number" || claims.exp + skew < now) throw new UnauthorizedError("expired");
    if (typeof claims.nbf === "number" && claims.nbf - skew > now) throw new UnauthorizedError("not yet valid");
    if (!claims.sub) throw new UnauthorizedError("missing subject");

    return {
      subject: claims.sub,
      scopes: new Set((claims.scope ?? "").split(" ").filter(Boolean)),
      roles: claims.roles ?? [],
      token,
    };
  }

  private async keyFor(kid: string): Promise<KeyObject> {
    const cached = this.keys.get(kid);
    if (cached) return cached;
    // Refresh on unknown kid, but at most once a minute to resist abuse.
    if (Date.now() - this.lastRefresh > 60_000) {
      this.lastRefresh = Date.now();
      const response = await fetch(this.options.jwksUrl, { signal: AbortSignal.timeout(2_000) });
      if (!response.ok) throw new Error(`JWKS fetch failed: ${response.status}`);
      const { keys } = (await response.json()) as { keys: Jwk[] };
      this.keys = new Map(
        keys
          .filter((k) => k.kid && k.kty === "RSA" && (k.use ?? "sig") === "sig")
          .map((k) => [k.kid as string, createPublicKey({ key: k, format: "jwk" })]),
      );
    }
    const key = this.keys.get(kid);
    if (!key) throw new UnauthorizedError("unknown signing key");
    return key;
  }
}
```

تستخدم خدمة الطلبات الكيان الأصيل للفحوص الخشنة (النطاق) والفحوص الدقيقة المعتمدة على البيانات (الملكية)، وتمرر الرمز حين تستدعي خدمة المدفوعات:

```typescript
interface Order { id: string; customerId: string; totalCents: number }
declare function loadOrder(id: string): Promise<Order | null>;

const verifier = new AccessTokenVerifier({
  issuer: "https://auth.shop.example.com",
  audience: "shop-internal",
  jwksUrl: "https://auth.shop.example.com/.well-known/jwks.json",
});

export async function getOrder(orderId: string, authorization: string | undefined) {
  let principal: Principal;
  try {
    principal = await verifier.verify(authorization);
  } catch (error) {
    if (error instanceof UnauthorizedError) return { status: 401, body: { error: error.message } };
    throw error;
  }
  if (!principal.scopes.has("orders:read")) return { status: 403, body: { error: "insufficient scope" } };

  const order = await loadOrder(orderId);
  const isOwner = order?.customerId === principal.subject;
  const isSupport = principal.roles.includes("support-agent");
  // Same answer for "not yours" and "does not exist", so IDs cannot be probed.
  if (!order || (!isOwner && !isSupport)) return { status: 404, body: { error: "order not found" } };

  const paymentResponse = await fetch(`http://payments.internal/payments?orderId=${encodeURIComponent(order.id)}`, {
    headers: { authorization: `Bearer ${principal.token}` },
    signal: AbortSignal.timeout(1_000),
  });
  const payment = paymentResponse.ok ? await paymentResponse.json() : null;
  return { status: 200, body: { ...order, payment } };
}
```

في نظام حقيقي، يعيش استدعاء التحقق في [هيكل الخدمات المصغرة](../هيكل-الخدمات-المصغرة/) برمجيةً وسيطة، فلا تستطيع أي خدمة نسيانه.

## متى تستخدمه

- حين تمر الطلبات عبر عدة خدمات وتحتاج كلٌّ منها معرفة المستدعي الأصلي.
- حين يعتمد التفويض على بيانات تملكها خدمات منفردة، مثل ملكية الموارد أو العضوية في مستأجر.
- حين تريد تنفيذ المصادقة (تسجيل الدخول، والعوامل المتعددة، ومعالجة الجلسات) مرة واحدة، عند الحافة أو في مزوّد هوية.
- حين تكون الاستدعاءات لكل طلب إلى مخزن جلسات مركزي عنق زجاجة للتأخير أو الإتاحة.
- حين تعتمد OAuth 2.0 وOpenID Connect وتريد أن تعمل الخدمات الداخلية خوادم موارد قياسية.

## متى لا تستخدمه

- حين تقع خدمة واحدة خلف البوابة. فمعالجة جلساتها أبسط.
- حين تحتاج إبطالًا فوريًا مع كل طلب (مثلًا، العمليات المالية عالية القيمة). استخدم رموزًا معتمة مع الاستبطان، أو أعمارًا قصيرة جدًا، أو فحصًا إضافيًا لتلك العمليات.
- حين تريد منح وصول مباشر محدود الوقت إلى مورد محدد واحد مثل ملف في التخزين. فذلك نمط [مفتاح الخادم](../مفتاح-الخادم/)، لا نشر الهوية.
- حين يكون المستدعي خدمة أخرى تعمل نيابة عن نفسها، لا مستخدمًا. استخدم بيانات اعتماد الخدمة (TLS المتبادل، وبيانات اعتماد العميل) بدلًا من تمرير رمز مستخدم.
- حين تخطط لوضع بيانات شخصية حساسة في الرمز. فحمولات JWT مرمّزة، لا مشفّرة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تحدث المصادقة مرة واحدة؛ لا ترى الخدمات كلمات المرور أو الجلسات أبدًا | الرموز المكتفية بذاتها صعبة الإبطال قبل انتهائها |
| تحقق محلي: لا استدعاء لخدمة هوية لكل طلب | يجب أن تتحقق كل خدمة بشكل صحيح؛ وخدمة متساهلة واحدة ثغرة |
| تفرض كل خدمة قواعدها الخاصة بالنطاق | يكبر حجم الرمز مع المطالبات ويسافر مع كل قفزة |
| صيغ ومكتبات قياسية (OAuth 2.0، وJWT، وJWKS) | يحتاج تدوير المفاتيح وانحراف الساعة عناية تشغيلية |
| يعمل طبيعيًا مع شبكات انعدام الثقة | تحمل الرموز الممررة سلطة واسعة عميقًا في النظام |

التوتر المحوري بين الاستقلالية والتحكم. تتيح الرموز الموقّعة للخدمات التحقق من المستدعين باستقلال وسرعة، وهذا ما يجعل النمط يتوسع. والاستقلال نفسه يعني أن الإبطال وتغييرات السياسة لا تسري حتى تنتهي الرموز. والأعمار القصيرة (دقائق)، والتحديث عند الحافة، والجماهير الضيقة هي كيف تستعيد التحكم دون فقد السرعة.

## ملاحظات التنفيذ

- **ثبّت الخوارزمية.** لا تقبل إلا الخوارزميات التي تُصدرها. فقد لدغت خوارزمية «none» وهجمات الخلط بين HMAC والمفتاح العام كثيرًا من مكتبات JWT؛ ويسرد RFC 8725 المزالق.
- **افحص الجمهور.** ينبغي ألا يعمل رمز سُكّ لنظام على نظام آخر. استخدم جماهير محددة لكل خدمة أو مجموعة خدمات.
- **أبقِ الرموز الداخلية قصيرة العمر** واسككها عند البوابة، حتى لا تتسرب أعمار الرموز الخارجية إلى الداخل.
- **ضيّق الرموز أثناء سفرها.** يتيح تبادل الرموز في OAuth 2.0 (RFC 8693) لخدمة مقايضة رمز واسع بآخر محدود النطاق للاستدعاء اللاحق، ما يحد ضرر [النائب المرتبك](https://en.wikipedia.org/wiki/Confused_deputy_problem).
- **فكّر في الرموز المقيدة بالمرسل.** يجعل الربط بـTLS المتبادل (RFC 8705) أو DPoP (RFC 9449) الرمز المسروق عديم الفائدة بلا المفتاح المطابق.
- **لا تسجّل الرموز أبدًا.** نقّح ترويسة `Authorization` في مسجّل الهيكل.
- **صادق الخدمات أيضًا.** تقول رموز المستخدمين من سأل؛ ويقول TLS المتبادل، الذي توفره كثيرًا [شبكة الخدمات](../شبكة-الخدمات/)، أي عبء عمل يستدعي.

## استخدامات معروفة

- تتحقق خوادم موارد OAuth 2.0 في Spring Security وASP.NET Core وأطر مشابهة من رموز وصول JWT مقابل JWKS لمُصدِر بهذه الطريقة بالضبط.
- تُصدر مزوّدات الهوية السحابية مثل Microsoft Entra ID وAuth0 وOkta وKeycloak رموز وصول JWT مقصودة لهذا النوع من التحقق المحلي.
- تتحقق سياسة `RequestAuthentication` في Istio من رموز JWT عند العربة الجانبية لكل عبء عمل، ناقلةً التحقق خارج شيفرة التطبيق.

## أنماط ذات صلة

- [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/): المكوّن الذي يصادق العملاء ويرفق الرمز.
- [التفريغ إلى البوابة](../التفريغ-إلى-البوابة/): ينقل الشواغل المشتركة مثل إنهاء TLS والمصادقة إلى البوابة؛ ورمز الوصول هو كيف تبلغ نتيجة تلك المصادقة الخدمات.
- [الهوية الموحدة](../الهوية-الموحدة/): تفوّض المصادقة إلى مزوّد هوية خارجي، يُصدر عادةً الرموز التي ينشرها هذا النمط.
- [حارس البوابة](../حارس-البوابة/): مضيف مخصص يتحقق من الطلبات وينظفها قبل أن تبلغ الخدمات؛ يحرس المحيط، بينما يحمل رمز الوصول الهوية إلى ما بعده.
- [مفتاح الخادم](../مفتاح-الخادم/): رمز يمنح عميلًا وصولًا مباشرًا مقيدًا إلى مورد واحد، لا بيانًا بهوية المستدعي.
- [هيكل الخدمات المصغرة](../هيكل-الخدمات-المصغرة/): الموطن الطبيعي لبرمجية التحقق من الرموز الوسيطة.
- [شبكة الخدمات](../شبكة-الخدمات/): تضيف هوية أعباء العمل بـTLS المتبادل وتستطيع التحقق من الرموز عند العربة الجانبية.

## المراجع وقراءات إضافية

- Chris Richardson، «Pattern: Access token»، microservices.io. <https://microservices.io/patterns/security/access-token.html>
- Chris Richardson، *Microservices Patterns: With examples in Java*، Manning، 2018، الفصل 11، القسم عن الأمان. <https://www.manning.com/books/microservices-patterns>
- D. Hardt (محرر)، «The OAuth 2.0 Authorization Framework»، RFC 6749، IETF، 2012. <https://www.rfc-editor.org/rfc/rfc6749>
- M. Jones وJ. Bradley وN. Sakimura، «JSON Web Token (JWT)»، RFC 7519، IETF، 2015. <https://www.rfc-editor.org/rfc/rfc7519>
- V. Bertocci، «JSON Web Token (JWT) Profile for OAuth 2.0 Access Tokens»، RFC 9068، IETF، 2021. <https://www.rfc-editor.org/rfc/rfc9068>
- Y. Sheffer وD. Hardt وM. Jones، «JSON Web Token Best Current Practices»، RFC 8725، IETF، 2020. <https://www.rfc-editor.org/rfc/rfc8725>
- M. Jones وآخرون، «OAuth 2.0 Token Exchange»، RFC 8693، IETF، 2020. <https://www.rfc-editor.org/rfc/rfc8693>
- J. Richer (محرر)، «OAuth 2.0 Token Introspection»، RFC 7662، IETF، 2015. <https://www.rfc-editor.org/rfc/rfc7662>
- OWASP، «Microservices Security Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Microservices_Security_Cheat_Sheet.html>
- Microsoft، «Federated Identity pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/federated-identity>
