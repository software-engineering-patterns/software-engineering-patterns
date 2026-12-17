---
title: تسجيل الدخول الموحد
slug: تسجيل-الدخول-الموحد
category: security
kind: pattern
summary: دع الناس يصادقون مرة واحدة مع مزود هوية مركزي ثم يستخدمون تطبيقات كثيرة دون تسجيل الدخول إلى كلٍّ منها منفصلًا.
aliases:
  - تسجيل الدخول الموحد
  - الدخول الموحد
  - Single Sign-On
  - SSO
tags:
  - authentication
  - identity
  - openid-connect
  - saml
related:
  - الهوية-الموحدة
  - التفويض-المفوَّض
  - رمز-الوصول
  - المصادقة-متعددة-العوامل
  - القبول-النفسي
  - معمارية-انعدام-الثقة
  - حالة-الجلسة-لدى-الخادم
  - التفريغ-إلى-البوابة
---
# تسجيل الدخول الموحد

## ملخص

يتيح تسجيل الدخول الموحد (SSO) للمستخدم المصادقة مرة واحدة، مع مزود هوية واحد، ثم بلوغ تطبيقات كثيرة دون إدخال الاعتمادات مجددًا. يعيد كل تطبيق توجيه المستخدمين غير المصادقين إلى المزود، ويتلقى بيانًا موقعًا بهويتهم، ويبدأ جلسته الخاصة. يحصل المستخدمون على كلمة مرور واحدة (أو مفتاح مرور) وعامل ثانٍ واحد لإدارتهما؛ ويحصل المسؤولون على مكان واحد لفرض سياسة المصادقة وإيقاف الوصول حين يغادر أحد.

## أسماء أخرى

SSO. وكثيرًا ما تقول منتجات المؤسسات «هوية القوى العاملة» أو «إدارة الهوية والوصول»، والبروتوكولات المعنية عادةً OpenID Connect (OIDC)، أو لغة ترميز تأكيدات الأمن (SAML) 2.0، أو Kerberos.

## الغرض

مركزة المصادقة في [مزود هوية](https://en.wikipedia.org/wiki/Identity_provider) (IdP) موثوق واحد، حتى يسجل المستخدمون الدخول مرة لكل جلسة، ولا تعالج التطبيقات كلمات مرورهم أبدًا، ويمكن منح الوصول، وتقويته، وإلغاؤه في مكان واحد.

## المشكلة

تشغّل شركة متوسطة الحجم نحو أربعين تطبيقًا داخليًا وبرمجيات كخدمة: التذاكر، والرواتب، والويكي، ولوحة النشر، وأداة التحليلات، وهكذا. لكلٍّ منها نموذج تسجيل دخول وجدول مستخدمين خاص. يتلاعب الموظفون بعشرات كلمات المرور، فيعيدون استخدامها، ما يعني أن اختراق أقل التطبيقات عناية يكشف البقية. وهذا [إرهاق كلمات المرور](https://en.wikipedia.org/wiki/Password_fatigue)، ويحوّل مشكلة قابلية استخدام إلى مشكلة أمنية.

والجانب الإداري أسوأ. حين يغادر مهندس، تمر تقنية المعلومات بقائمة تحقق من أربعين نظامًا لتعطيل الحسابات، وتفوّت ثلاثة. وبعد ستة أشهر يسجل أحد تلك الحسابات التي لا تزال نشطة الدخول إلى لوحة النشر من بلد غير مألوف. واشتراط المصادقة متعددة العوامل يعني ضبطها أربعين مرة، بأربعين طريقة مختلفة، وبعض التطبيقات لا تدعمها على الإطلاق.

في الأثناء يكتب كل فريق تطوير يبني أداة داخلية تخزين كلمات المرور، وتدفق إعادة التعيين، وسياسة القفل، ومعالجة الجلسات الخاصة به، ويخطئ كلٌّ منها في جزء ما بشكل خفي.

## السياق والقوى المؤثرة

- **لن يدير المستخدمون اعتمادات قوية وفريدة كثيرة.** يزيد كل نموذج تسجيل دخول إضافي إعادة الاستخدام والتعرض للتصيد.
- **بناء المصادقة جيدًا صعب.** تجزئة كلمات المرور، وتدفقات إعادة التعيين، والقفل، وتسجيل المصادقة متعددة العوامل، وإدارة الجلسات كلٌّ منها سهل الخطأ.
- **يجب أن يكون إنهاء الخدمة فوريًا وكاملًا.** الوصول الذي يبقى بعد مغادرة أحد سبب شائع للحوادث.
- **تنشئ المركزة هدفًا عالي القيمة.** يصبح مزود الهوية مفتاح كل شيء، ويحجب انقطاعه كل تطبيق.
- **تختلف التطبيقات.** بعضها تطبيقات ويب حديثة تتحدث OIDC، وبعضها منتجات مؤسسية أقدم لا تتحدث إلا SAML، وبعضها أدوات سطر أوامر أو أجهزة بلا متصفح.
- **تعيش الجلسات في مكانين.** لمزود الهوية جلسة، ولكل تطبيق جلسته. وإبقاؤها متسقة عند الخروج والإلغاء مخادع.

## الحل

اختر مزود هوية واحدًا مصدرًا للحقيقة في المصادقة. سجّل كل تطبيق معه طرفًا معتمِدًا (OIDC) أو مزود خدمة (SAML). وحين يبلغ مستخدم غير مصادق تطبيقًا، يعيد التطبيق توجيه المتصفح إلى مزود الهوية. إن كان للمستخدم جلسة أصلًا لدى المزود، يستجيب فورًا؛ وإلا يصادقه، بما في ذلك أي عامل ثانٍ. ثم يعيد المزود المتصفح إلى التطبيق برمز تفويض قصير العمر أحادي الاستخدام (OIDC) أو تأكيد موقع (SAML). ويتحقق التطبيق من النتيجة، وينشئ جلسته المحلية، ولا يرى كلمة المرور أبدًا.

المشاركون:

- **وكيل المستخدم**: المتصفح الذي يحمل عمليات إعادة التوجيه بين التطبيق ومزود الهوية.
- **مزود الهوية**: يصادق المستخدم، ويحمل جلسة المزود، ويصدر رموز هوية أو تأكيدات موقعة.
- **الطرف المعتمِد (التطبيق)**: يبدأ تسجيل الدخول، ويتحقق مما يعيده المزود، ويربط الهوية بحساب محلي، ويدير جلسته الخاصة.
- **الدليل**: مخزن المستخدمين والمجموعات الذي يقرأ منه المزود، تغذيه عادةً أنظمة الموارد البشرية.
- **قناة التزويد**: رابط اختياري، يستخدم كثيرًا معيار SCIM، ينشئ الحسابات في التطبيقات ويعطلها قبل تسجيل الدخول.

يفيد فصل تسجيل الدخول الموحد عن ثلاثة جيران كثيرًا ما يُخلط بينهم:

- [الهوية الموحدة](../الهوية-الموحدة/) قرار معماري بالثقة بتأكيدات الهوية من مزود خارجي، كثيرًا عبر حدود المؤسسات. وتسجيل الدخول الموحد النتيجة الموجهة للمستخدم: دخول واحد، وتطبيقات كثيرة. يُبنى معظم تسجيل الدخول الموحد الحديث على بروتوكولات الاتحاد، لكن تسجيل الدخول الموحد قد يوجد دون اتحاد (Kerberos داخل نطاق Windows واحد)، وقد يوجد الاتحاد دون تسجيل دخول موحد (موقع يقبل «سجّل الدخول عبر» مزود اجتماعي لكنه يطلب منك النقر في كل مرة).
- يتيح [التفويض المفوَّض](../التفويض-المفوَّض/)، عادةً OAuth 2.0، لتطبيق استدعاء واجهة برمجية نيابة عن مستخدم. يجيب عن «ماذا يجوز لهذا العميل أن يفعل؟»، لا «من هذا المستخدم؟». ويضيف OpenID Connect طبقة هوية، رمز الهوية، فوق OAuth 2.0، ولهذا يُريان معًا كثيرًا.
- يحمل [رمز الوصول](../رمز-الوصول/) هوية المستدعي بين الخدمات بعد تسجيل الدخول. يُدخل تسجيل الدخول الموحد المستخدم إلى التطبيق الأول؛ وتحمل رموز الوصول تلك الهوية أبعد.

## البنية

```mermaid
sequenceDiagram
    participant B as Browser
    participant App as Application (relying party)
    participant IdP as Identity provider
    B->>App: GET /reports (no session)
    App->>B: 302 to IdP /authorize (state, nonce, PKCE challenge)
    B->>IdP: GET /authorize
    IdP->>B: login page, or skip if IdP session exists
    B->>IdP: credentials + second factor
    IdP->>B: 302 to App /callback?code&state
    B->>App: GET /callback?code&state
    App->>IdP: POST /token (code, PKCE verifier, client auth)
    IdP->>App: ID token (signed), access token
    App->>App: verify signature, issuer, audience, expiry, nonce
    App->>B: Set-Cookie session, 302 to /reports
```

هذا تدفق رمز التفويض في OpenID Connect مع مفتاح الإثبات لتبادل الرمز (PKCE). تربط قيمة `state` الاستدعاء الراجع بتسجيل الدخول الذي بدأه هذا المتصفح، فتهزم [تزوير الطلبات عبر المواقع](https://en.wikipedia.org/wiki/Cross-site_request_forgery) على الاستدعاء الراجع. ويربط `nonce` رمز الهوية بتسجيل الدخول هذا. ويضمن PKCE ألا يستطيع استرداد الرمز إلا الطرف الذي بدأ التدفق. ويكرر التطبيق الثاني الذي يزوره المستخدم إعادة التوجيه، لكن للمزود جلسة أصلًا، فلا يرى المستخدم سوى وميض قصير.

## مثال

يضيف هذا الطرف المعتمِد تسجيل الدخول الموحد إلى أداة تقارير داخلية باستخدام OpenID Connect. يستخدم مكتبة `jose` للتحقق من التواقيع والتشفير المدمج في Node للقيم العشوائية وPKCE.

```typescript
import { createHash, randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

export interface OidcClientConfig {
  issuer: string;          // for example "https://login.example.com"
  clientId: string;
  clientSecret: string;
  redirectUri: string;     // for example "https://reports.example.com/callback"
}

interface ProviderMetadata {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  jwks_uri: string;
  end_session_endpoint?: string;
}

export interface LoginTransaction {
  state: string;
  nonce: string;
  codeVerifier: string;
  returnTo: string;
}

export interface SsoIdentity {
  issuer: string;
  subject: string;         // stable per user at this issuer; pair it with issuer as the key
  email?: string;
  name?: string;
  authTime?: Date;
  idToken: string;         // kept for logout hints
}

const randomToken = () => randomBytes(32).toString("base64url");

export class OidcClient {
  private constructor(
    private readonly config: OidcClientConfig,
    private readonly provider: ProviderMetadata,
    private readonly keys: JWTVerifyGetKey,
  ) {}

  static async discover(config: OidcClientConfig): Promise<OidcClient> {
    const url = `${config.issuer.replace(/\/$/, "")}/.well-known/openid-configuration`;
    const response = await fetch(url, { signal: AbortSignal.timeout(5_000) });
    if (!response.ok) throw new Error(`OIDC discovery failed: HTTP ${response.status}`);
    const metadata = (await response.json()) as ProviderMetadata;
    if (metadata.issuer !== config.issuer) throw new Error("Discovery issuer does not match configuration.");
    return new OidcClient(config, metadata, createRemoteJWKSet(new URL(metadata.jwks_uri)));
  }

  beginLogin(returnTo: string): { redirectTo: string; transaction: LoginTransaction } {
    const transaction: LoginTransaction = {
      state: randomToken(),
      nonce: randomToken(),
      codeVerifier: randomToken(),
      returnTo: safeLocalPath(returnTo),
    };
    const url = new URL(this.provider.authorization_endpoint);
    url.search = new URLSearchParams({
      response_type: "code",
      client_id: this.config.clientId,
      redirect_uri: this.config.redirectUri,
      scope: "openid email profile",
      state: transaction.state,
      nonce: transaction.nonce,
      code_challenge: createHash("sha256").update(transaction.codeVerifier).digest("base64url"),
      code_challenge_method: "S256",
    }).toString();
    return { redirectTo: url.toString(), transaction };
  }

  async completeLogin(callback: URLSearchParams, transaction: LoginTransaction): Promise<SsoIdentity> {
    const error = callback.get("error");
    if (error) throw new Error(`Identity provider returned ${error}`);
    if (callback.get("state") !== transaction.state) throw new Error("State mismatch.");
    const code = callback.get("code");
    if (!code) throw new Error("Missing authorization code.");

    const basic = Buffer.from(
      `${encodeURIComponent(this.config.clientId)}:${encodeURIComponent(this.config.clientSecret)}`,
    ).toString("base64");
    const response = await fetch(this.provider.token_endpoint, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", authorization: `Basic ${basic}` },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: this.config.redirectUri,
        code_verifier: transaction.codeVerifier,
      }),
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error(`Token exchange failed: HTTP ${response.status}`);
    const { id_token: idToken } = (await response.json()) as { id_token?: string };
    if (!idToken) throw new Error("No ID token in token response.");

    // Verifies signature, issuer, audience, and expiry.
    const { payload } = await jwtVerify(idToken, this.keys, {
      issuer: this.provider.issuer,
      audience: this.config.clientId,
      clockTolerance: 30,
    });
    if (payload.nonce !== transaction.nonce) throw new Error("Nonce mismatch.");
    if (!payload.sub) throw new Error("ID token has no subject.");

    return {
      issuer: this.provider.issuer,
      subject: payload.sub,
      email: typeof payload.email === "string" && payload.email_verified === true ? payload.email : undefined,
      name: typeof payload.name === "string" ? payload.name : undefined,
      authTime: typeof payload.auth_time === "number" ? new Date(payload.auth_time * 1000) : undefined,
      idToken,
    };
  }

  logoutUrl(idTokenHint: string, postLogoutRedirectUri: string): string | null {
    if (!this.provider.end_session_endpoint) return null;
    const url = new URL(this.provider.end_session_endpoint);
    url.search = new URLSearchParams({ id_token_hint: idTokenHint, post_logout_redirect_uri: postLogoutRedirectUri }).toString();
    return url.toString();
  }
}

function safeLocalPath(candidate: string): string {
  // Only same-site paths, so the login flow cannot become an open redirect.
  return candidate.startsWith("/") && !candidate.startsWith("//") && !candidate.startsWith("/\\") ? candidate : "/";
}
```

تبقي معالجات HTTP معاملة تسجيل الدخول على الخادم، وتستخدمها مرة، وتنشئ جلسة محلية مفتاحها المُصدر والفاعل.

```typescript
interface HttpRequest {
  url: URL;
  cookies: Readonly<Record<string, string | undefined>>;
}

interface HttpResponse {
  status: number;
  headers: Record<string, string>;
}

interface TransactionStore {
  put(state: string, transaction: LoginTransaction, ttlSeconds: number): Promise<void>;
  take(state: string): Promise<LoginTransaction | undefined>; // deletes on read
}

interface SessionStore {
  create(identity: SsoIdentity, ttlSeconds: number): Promise<string>;
}

declare const transactions: TransactionStore;
declare const sessions: SessionStore;
declare function linkLocalAccount(identity: SsoIdentity): Promise<void>;

const oidc = await OidcClient.discover({
  issuer: "https://login.example.com",
  clientId: "reports",
  clientSecret: process.env.OIDC_CLIENT_SECRET ?? "",
  redirectUri: "https://reports.example.com/callback",
});

export async function handleLogin(request: HttpRequest): Promise<HttpResponse> {
  const { redirectTo, transaction } = oidc.beginLogin(request.url.searchParams.get("returnTo") ?? "/");
  await transactions.put(transaction.state, transaction, 600);
  return { status: 302, headers: { location: redirectTo } };
}

export async function handleCallback(request: HttpRequest): Promise<HttpResponse> {
  const state = request.url.searchParams.get("state") ?? "";
  const transaction = await transactions.take(state);
  if (!transaction) return { status: 400, headers: {} };

  const identity = await oidc.completeLogin(request.url.searchParams, transaction);
  await linkLocalAccount(identity); // look up or create the account by (issuer, subject)
  const sessionId = await sessions.create(identity, 8 * 60 * 60);
  return {
    status: 302,
    headers: {
      location: transaction.returnTo,
      "set-cookie": `__Host-session=${sessionId}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=28800`,
    },
  };
}
```

لا يخزن التطبيق كلمة مرور أبدًا، ويرث سياسة المصادقة متعددة العوامل للمزود مجانًا، ويفقد وصول موظف مغادر بمجرد تعطيل حساب المزود وانتهاء الجلسة المحلية. ويحد إبقاء الجلسة المحلية قصيرة (ثماني ساعات هنا) ذلك التأخير؛ ويستطيع الخروج عبر القناة الخلفية في OIDC إغلاقه أكثر بترك المزود يخبر التطبيق بإنهاء جلسة فورًا.

## متى تستخدمه

- لمؤسسة بأكثر من حفنة تطبيقات يستخدمها الناس أنفسهم.
- حين تحتاج سياسة متسقة للمصادقة متعددة العوامل، وكلمات المرور، والوصول المشروط عبر كل التطبيقات.
- حين يهم إنهاء الخدمة السريع الموثوق، وهذا دائمًا تقريبًا.
- للمنتجات المباعة للشركات، التي تتوقع بشكل متزايد دعم SAML أو OIDC خط أساس. وتطلب إرشادات «آمن بالتصميم» من CISA من البائعين توفير تسجيل الدخول الموحد افتراضيًا، دون فرض رسوم إضافية عليه.
- للأدوات الداخلية، حيث بناء نظام تسجيل دخول آخر جهد ضائع وخطر مضاف.

## متى لا تستخدمه

- لتطبيق واحد دون خطط لغيره، حيث يكون تسجيل دخول محلي مبني جيدًا، أو مفاتيح المرور، أبسط.
- للأنظمة التي يجب أن تستمر في العمل حين يتعذر بلوغ مزود الهوية، مثل وصول الطوارئ أو كسر الزجاج. أبقِ لها مسارًا محليًا منفصلًا ومضبوطًا بإحكام.
- للمنتجات الاستهلاكية حيث لا يريد المستخدمون حسابًا مؤسسيًا ولا يملكونه. قدّم تسجيل الدخول الاجتماعي أو الموحد خيارًا، لا تسجيل دخول موحدًا بالمعنى المؤسسي.
- حين لا يستطيع المزود بلوغ العتبة الأمنية لأكثر التطبيقات حساسية التي سيخدمها. يجعل تسجيل الدخول الموحد مستوى ضمان المزود مستوى ضمان الجميع.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| اعتماد قوي واحد لكل مستخدم بدلًا من عشرات الضعيفة | يصبح المزود نقطة فشل واحدة وهدفًا رئيسيًا |
| سياسة مركزية للمصادقة متعددة العوامل والوصول | تبلغ جلسة مزود مخترقة كل تطبيق متصل |
| إنهاء خدمة فوري وكامل عند المزود | الخروج والإلغاء عبر جلسات محلية كثيرة صعبان |
| لا تعالج التطبيقات كلمات المرور أبدًا | تفاصيل البروتوكولات (SAML وOIDC) دقيقة وسهلة سوء التنفيذ |
| تجربة مستخدم أفضل وتذاكر إعادة تعيين أقل | عمل تكامل لكل تطبيق، وقد لا تدعمه التطبيقات القديمة |

التوتر المحوري بين الراحة وتركّز الخطر. يقلل تسجيل الدخول الموحد كثيرًا عدد الاعتمادات والسياسات التي يجب أن تحميها، ويضع أيضًا كل القيمة في مكان واحد. احسم ذلك بمعاملة المزود بنية تحتية حرجة: مصادقة متعددة العوامل مقاومة للتصيد للجميع، وحماية ومراقبة إضافيتان للمسؤولين، وتكرار للتوفر، وجلسات تطبيق قصيرة، ومصادقة تصعيدية للأفعال الحساسة في التطبيقات المنفردة.

## ملاحظات التنفيذ

- **استخدم تدفق رمز التفويض مع PKCE.** توصي أفضل الممارسات الحالية لأمن OAuth 2.0 (RFC 9700) بـPKCE وتثني عن التدفق الضمني.
- **تحقق من كل شيء في رمز الهوية.** التوقيع مقابل مفاتيح المزود المنشورة، والمُصدر، والجمهور، والانتهاء، والـnonce. استخدم مكتبة مصانة؛ ولا تحلل الرموز يدويًا.
- **اجعل مفتاح الحسابات المُصدر والفاعل.** تتغير عناوين البريد الإلكتروني ويمكن إعادة تعيينها. ومطالبة `sub`، المحصورة بمُصدرها، هي المعرّف المستقر.
- **تجنب عمليات إعادة التوجيه المفتوحة.** تحقق من أي عنوان «عُد إلى» مقابل مسارات محلية أو قائمة سماح؛ فإعادة التوجيه غير المفحوصة بعد تسجيل الدخول أداة تصيد.
- **خطط للخروج عمدًا.** قرّر هل ينهي الخروج من تطبيق جلسة المزود (الخروج المبدوء من الطرف المعتمِد) وهل يستطيع المزود إنهاء جلسات التطبيقات (الخروج عبر القناة الخلفية).
- **زوّد وأزل التزويد.** يتحكم تسجيل الدخول الموحد في الدخول، لكن الحسابات المنشأة في التطبيقات قد تبقى. استخدم تزويد SCIM، أو افحص المزود عند كل دخول ودوريًا للجلسات الطويلة.
- **احمِ SAML بعناية.** كسرت هجمات تغليف تواقيع XML وما شابهها تنفيذات SAML كثيرة. استخدم مكتبة ناضجة واتبع ورقة غش أمن SAML من OWASP.
- **فكّر في بوابة.** للتطبيقات التي لا تتحدث OIDC أو SAML، يستطيع وكيل عكسي مصادِق إجراء تسجيل الدخول الموحد أمامها، وهي صورة من [التفريغ إلى البوابة](../التفريغ-إلى-البوابة/).

## استخدامات معروفة

- توفر خدمات Microsoft Entra ID وOkta وGoogle Workspace وPing Identity تسجيل الدخول الموحد لتطبيقات القوى العاملة عبر SAML وOIDC.
- Keycloak مزود هوية مفتوح المصدر مستخدم على نطاق واسع يدعم OIDC وSAML.
- يعطي Kerberos، الذي يستخدمه Active Directory، مستخدمي نطاق Windows تسجيل دخول موحدًا إلى مشاركات الملفات وخدمات الإنترانت دون إعادة توجيه المتصفح.
- تستخدم الجامعات Shibboleth واتحادات مثل InCommon وeduGAIN لتسجيل الدخول الموحد عبر المؤسسات.
- وفّر بروتوكول خدمة المصادقة المركزية (CAS)، الذي نشأ في جامعة Yale، تسجيل دخول ويب موحدًا في التعليم العالي لعقود.

## أنماط ذات صلة

- [الهوية الموحدة](../الهوية-الموحدة/): الثقة بتأكيدات مزود هوية خارجي، الأساس المعتاد لتسجيل الدخول الموحد.
- [التفويض المفوَّض](../التفويض-المفوَّض/): يمنح OAuth 2.0 الوصول إلى الواجهات البرمجية نيابة عن مستخدم؛ ويضيف OIDC الهوية فوقه.
- [رمز الوصول](../رمز-الوصول/): يحمل الهوية المصادقة من الطرف إلى الخدمات التالية.
- [المصادقة متعددة العوامل](../المصادقة-متعددة-العوامل/): تُفرض مرة، عند المزود، لكل تطبيق.
- [القبول النفسي](../القبول-النفسي/): يقلل تسجيل الدخول الموحد إرهاق كلمات المرور، إخفاق قابلية استخدام نموذجي.
- [معمارية انعدام الثقة](../معمارية-انعدام-الثقة/): تستخدم هوية المزود القوية مدخلًا رئيسيًا للقرارات لكل طلب.
- [حالة الجلسة لدى الخادم](../حالة-الجلسة-لدى-الخادم/): الجلسة المحلية التي ينشئها كل تطبيق بعد تسجيل الدخول الموحد.
- [التفريغ إلى البوابة](../التفريغ-إلى-البوابة/): يستطيع وكيل مصادِق إضافة تسجيل الدخول الموحد إلى تطبيقات تفتقر إليه.

## المراجع وقراءات إضافية

- Nat Sakimura وJohn Bradley وMichael B. Jones وBreno de Medeiros وChuck Mortimore، *OpenID Connect Core 1.0*، OpenID Foundation، 2014. <https://openid.net/specs/openid-connect-core-1_0.html>
- OpenID Foundation، *OpenID Connect Discovery 1.0*. <https://openid.net/specs/openid-connect-discovery-1_0.html>
- OpenID Foundation، *OpenID Connect Back-Channel Logout 1.0*. <https://openid.net/specs/openid-connect-backchannel-1_0.html>
- Dick Hardt (محرر)، *The OAuth 2.0 Authorization Framework*، RFC 6749، IETF، 2012. <https://www.rfc-editor.org/rfc/rfc6749>
- Nat Sakimura وJohn Bradley وNaveen Agarwal، *Proof Key for Code Exchange by OAuth Public Clients*، RFC 7636، IETF، 2015. <https://www.rfc-editor.org/rfc/rfc7636>
- Torsten Lodderstedt وJohn Bradley وAndrey Labunets وDaniel Fett، *Best Current Practice for OAuth 2.0 Security*، RFC 9700، IETF، 2025. <https://www.rfc-editor.org/rfc/rfc9700>
- OASIS، *Assertions and Protocols for the OASIS Security Assertion Markup Language (SAML) V2.0*، 2005. <https://docs.oasis-open.org/security/saml/v2.0/saml-core-2.0-os.pdf>
- Clifford Neuman وTom Yu وSam Hartman وKenneth Raeburn، *The Kerberos Network Authentication Service (V5)*، RFC 4120، IETF، 2005. <https://www.rfc-editor.org/rfc/rfc4120>
- NIST، *Digital Identity Guidelines: Federation and Assertions*، Special Publication 800-63C. <https://pages.nist.gov/800-63-4/sp800-63c.html>
- Microsoft، «What is single sign-on in Microsoft Entra ID?»، Microsoft Learn. <https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/what-is-single-sign-on>
- ويكيبيديا، «Single sign-on». <https://en.wikipedia.org/wiki/Single_sign-on>
