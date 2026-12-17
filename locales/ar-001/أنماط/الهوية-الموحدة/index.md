---
title: الهوية الموحدة
slug: الهوية-الموحدة
category: cloud
kind: pattern
summary: فوّض مصادقة المستخدمين إلى مزوّدي هوية خارجيين موثوقين واقبل المطالبات الموقّعة التي يصدرونها، بدلًا من تخزين بيانات الاعتماد وفحصها في كل تطبيق.
aliases:
  - الهوية الموحدة
  - اتحاد الهويات
  - المصادقة القائمة على المطالبات
  - مزوّد هوية خارجي
  - Federated Identity
  - Identity federation
  - Claims-based authentication
  - External identity provider
tags:
  - security
  - authentication
  - identity
  - single-sign-on
related:
  - تسجيل-الدخول-الموحد
  - التفويض-المفوَّض
  - رمز-الوصول
  - حارس-البوابة
  - معمارية-انعدام-الثقة
  - المصادقة-متعددة-العوامل
  - التحكم-في-الوصول-القائم-على-الأدوار
  - التحكم-في-الوصول-القائم-على-السمات
---
# الهوية الموحدة

## ملخص

مع الهوية الموحدة، لا يحتفظ التطبيق بكلمات مروره. إنه يعيد توجيه المستخدمين إلى مزوّد هوية يثق به التطبيق، مثل دليل مؤسسي، أو خدمة هوية للعملاء، أو تسجيل دخول اجتماعي، ويقبل الرمز الموقّع العائد دليلًا على هوية المستخدم. ويمكن الوثوق بمزوّدي عدة مؤسسات في آن، فيسجّل موظفو شريك الدخول بحسابات شركتهم.

## أسماء أخرى

اتحاد الهويات (Identity federation)، والمصادقة القائمة على المطالبات (claims-based authentication)، ومزوّد هوية خارجي (external identity provider). وكثيرًا ما تُسمى النتيجة التي يراها المستخدم [تسجيل الدخول الموحد](../تسجيل-الدخول-الموحد/).

## الغرض

فصل المصادقة عن التطبيق، حتى يحتفظ المستخدمون بمجموعة واحدة من بيانات الاعتماد تديرها مؤسسة مسؤولة عنها، وتتلقى التطبيقات مطالبات قابلة للتحقق عن كل مستخدم، ويمكن منح الوصول عبر الحدود المؤسسية دون نسخ الحسابات.

## المشكلة

تبيع شركة تطبيق مشتريات لمصنّعين متوسطي الحجم. وفي النسخة الأولى، يحصل مستخدمو كل عميل على حساب في جدول المستخدمين الخاص بالتطبيق، بكلمة مرور يجزّئها التطبيق ويخزّنها.

يبدأ العملاء بالشكوى. تريد أقسام تقنية المعلومات لديهم أن يستخدم الموظفون حساباتهم المؤسسية الموجودة بسياسات المصادقة متعددة العوامل نفسها التي يفرضونها في كل مكان آخر. وحين يغادر موظف عميلًا، يبقى حساب مشترياته نشطًا حتى يتذكر أحد حذفه، وهو ما حدث في إحدى الحالات بعد أربعة أشهر، بعد أن وضع الموظف السابق طلبًا. وينسى المستخدمون كلمة مرور أخرى، ويقضي مكتب الدعم ربع وقته في إعادات التعيين. وفي الأثناء، يعرف فريق الأمن لدى المورّد أن جدول كلمات المرور أكثر الأهداف جاذبية في النظام، وأن مواكبة دفاعات حشو بيانات الاعتماد، وكشف الاختراقات، واستعادة الحسابات عمل بدوام كامل لا علاقة له بالمشتريات.

يضيف عميل كبير شرطًا في العقد: «يجب أن تجري المصادقة مقابل مزوّد هويتنا». ويستخدم عميل آخر مزوّدًا مختلفًا. والثالث شركة صغيرة بلا أي دليل.

## السياق والقوى المؤثرة

- **ملكية بيانات الاعتماد.** المؤسسة التي توظف مستخدمًا في أفضل موضع لإنشاء بيانات اعتماده، وحمايتها، وإلغائها.
- **عبء الأمان.** تخزين كلمات المرور يعني امتلاك التجزئة، والاستجابة للاختراق، والقفل، والاستعادة، والمصادقة متعددة العوامل، وكلها سهلة الخطأ.
- **دورة الحياة.** ينبغي أن ينتهي الوصول حين ينتهي التوظيف، بلا تنظيف منفصل في كل تطبيق.
- **نطاقات ثقة متعددة.** لعملاء الأعمال، والشركاء، والمستهلكين مزوّدون مختلفون.
- **تجربة المستخدم.** يتوقع الناس تسجيل دخول واحدًا لتطبيقات كثيرة، لا كلمة مرور لكل تطبيق.
- **الاعتمادية.** الاعتماد على مزوّد خارجي يجعل إتاحته وصحته جزءًا من إتاحتك وصحتك.
- **المعايير.** بروتوكولات مثل SAML 2.0 وOpenID Connect ناضجة، لكنها دقيقة؛ وأخطاء التحقق الصغيرة تؤدي إلى ثغرات خطيرة.

## الحل

أنشئ علاقة ثقة بين التطبيق (الطرف المعتمِد) وواحد أو أكثر من [مزوّدي الهوية](https://en.wikipedia.org/wiki/Identity_provider). وحين يصل مستخدم، يعيد التطبيق توجيه المتصفح إلى المزوّد الصحيح. ويصادق المزوّد المستخدم كما يراه مناسبًا (كلمة مرور، أو مفتاح مرور، أو مصادقة متعددة العوامل، أو بطاقة ذكية) ويعيد التوجيه برمز أمان موقّع يحوي مطالبات: معرّف موضوع، والمُصدِر، والجمهور، وانتهاء، وسمات مثل البريد الإلكتروني، أو الاسم، أو عضويات المجموعات. ويتحقق التطبيق من الرمز وينشئ جلسته. وهذه [الهوية القائمة على المطالبات](https://en.wikipedia.org/wiki/Claims-based_identity): يثق التطبيق بتصريحات أدلى بها مُصدِر اختار الوثوق به.

المشاركون:

- **المستخدم ووكيل المستخدم**: الشخص ومتصفحه أو تطبيقه، الذي يحمل إعادات التوجيه بين الأطراف.
- **الطرف المعتمِد**: تطبيقك. لا يرى كلمة مرور المستخدم أبدًا. يتحقق من الرموز ويربط المطالبات بالمستخدمين والأذونات المحلية.
- **مزوّد الهوية (IdP)**: يصادق المستخدمين ويصدر رموزًا موقّعة، باستخدام [OpenID Connect](https://en.wikipedia.org/wiki/OpenID_Connect) أو [SAML](https://en.wikipedia.org/wiki/Security_Assertion_Markup_Language).
- **محور الاتحاد أو الوسيط** (اختياري): خدمة تثق بمزوّدي هوية كثيرين وتقدم واحدًا لتطبيقاتك، فيتكامل كل تطبيق مرة واحدة. وكثيرًا ما تؤدي منصات الهوية التجارية وMicrosoft Entra ID هذا الدور.
- **اكتشاف النطاق الأصلي**: المنطق الذي يقرر لأي مزوّد هوية ينتمي المستخدم، عادةً من نطاق البريد الإلكتروني، أو النطاق الفرعي للمستأجر، أو اختيار صريح.
- **تهيئة الثقة**: معرّفات المُصدِرين، ومفاتيح التوقيع (تُجلب كثيرًا من مجموعة المفاتيح المنشورة للمزوّد)، وتسجيلات العملاء، وعناوين إعادة التوجيه.

يجيب الاتحاد عن *من هو المستخدم*. ولا يقرر بذاته *ما يجوز للمستخدم فعله*. فذلك تفويض، يعالجه [التحكم في الوصول القائم على الأدوار](../التحكم-في-الوصول-القائم-على-الأدوار/) أو [التحكم في الوصول القائم على السمات](../التحكم-في-الوصول-القائم-على-السمات/) مستخدمًا المطالبات مُدخلًا. وهو متميز أيضًا عن [التفويض المفوَّض](../التفويض-المفوَّض/) (OAuth 2.0)، حيث يتيح مستخدم لتطبيق استدعاء واجهة برمجية نيابة عنه وتكون النتيجة [رمز الوصول](../رمز-الوصول/) لتلك الواجهة البرمجية، لا دليل هوية للتطبيق. ويبني OpenID Connect طبقة الهوية فوق OAuth 2.0، ولهذا كثيرًا ما يُخلط بينهما.

## البنية

```mermaid
sequenceDiagram
    participant U as User's browser
    participant RP as Procurement app (relying party)
    participant IdP as Customer's identity provider
    U->>RP: GET /orders
    RP->>RP: No session; find IdP from email domain
    RP-->>U: Redirect to IdP (client_id, state, nonce, PKCE challenge)
    U->>IdP: Authorization request
    IdP->>U: Sign-in and MFA, by IdP policy
    IdP-->>U: Redirect to RP with authorization code
    U->>RP: GET /callback?code=...&state=...
    RP->>IdP: Exchange code (with PKCE verifier)
    IdP-->>RP: ID token (signed claims)
    RP->>RP: Validate signature, issuer, audience, expiry, nonce
    RP-->>U: Set session cookie, redirect to /orders
```

يحمل المتصفح المستخدم بين التطبيق والمزوّد، لكن الرمز نفسه يعود عبر استدعاء مباشر من خادم إلى خادم، فلا يمر أبدًا عبر شريط عنوان المتصفح. ويتحقق التطبيق من كل مطالبة يعتمد عليها قبل إنشاء جلسة. ويمكن أن يكون لكل مؤسسة عميلة مزوّدها؛ ويختار اكتشاف النطاق الأصلي الصحيح منها في البداية.

## مثال

يدعم الطرف المعتمِد أدناه عدة مزوّدي OpenID Connect، واحدًا لكل مؤسسة عميلة، ويستخدم تدفق رمز التفويض مع PKCE (Proof Key for Code Exchange). ويستخدم فحص توقيع الرمز مكتبة `jose` واسعة الاستخدام، لأن التحقق اليدوي من JSON Web Token مصدر كلاسيكي للثغرات.

```typescript
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";

interface FederatedProvider {
  tenantId: string;           // our customer organization
  emailDomains: string[];     // for home realm discovery
  issuer: string;             // e.g. https://login.acme-manufacturing.example
  clientId: string;
  clientSecret: string;       // resolved from a secret store, never from source code
}

interface Discovery {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  jwks_uri: string;
}

interface PendingLogin {
  tenantId: string;
  state: string;
  nonce: string;
  codeVerifier: string;
  returnTo: string;
}

interface FederatedUser {
  tenantId: string;
  subject: string; // stable id from the IdP: the key you store
  issuer: string;
  email?: string;
  name?: string;
  groups: string[];
}

const base64url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

const randomToken = (): string => base64url(crypto.getRandomValues(new Uint8Array(32)));

async function pkceChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(digest));
}

class FederatedLogin {
  private readonly discovery = new Map<string, Discovery>();
  private readonly keySets = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

  constructor(
    private readonly providers: FederatedProvider[],
    private readonly redirectUri: string,
  ) {}

  findProvider(email: string): FederatedProvider | undefined {
    const domain = email.split("@").at(-1)?.toLowerCase();
    return this.providers.find((p) => domain !== undefined && p.emailDomains.includes(domain));
  }

  async beginLogin(provider: FederatedProvider, returnTo: string): Promise<{ url: string; pending: PendingLogin }> {
    const meta = await this.metadata(provider);
    const pending: PendingLogin = {
      tenantId: provider.tenantId,
      state: randomToken(),
      nonce: randomToken(),
      codeVerifier: randomToken(),
      returnTo,
    };
    const url = new URL(meta.authorization_endpoint);
    url.search = new URLSearchParams({
      response_type: "code",
      client_id: provider.clientId,
      redirect_uri: this.redirectUri,
      scope: "openid email profile",
      state: pending.state,
      nonce: pending.nonce,
      code_challenge: await pkceChallenge(pending.codeVerifier),
      code_challenge_method: "S256",
    }).toString();
    return { url: url.toString(), pending }; // store pending in a short-lived, server-side session
  }

  async completeLogin(callback: URL, pending: PendingLogin): Promise<FederatedUser> {
    if (callback.searchParams.get("state") !== pending.state) throw new Error("State mismatch: possible CSRF");
    const error = callback.searchParams.get("error");
    if (error) throw new Error(`Identity provider returned ${error}`);
    const code = callback.searchParams.get("code");
    if (!code) throw new Error("Missing authorization code");

    const provider = this.providers.find((p) => p.tenantId === pending.tenantId);
    if (!provider) throw new Error(`Unknown tenant ${pending.tenantId}`);
    const meta = await this.metadata(provider);

    const response = await fetch(meta.token_endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        authorization: `Basic ${btoa(`${encodeURIComponent(provider.clientId)}:${encodeURIComponent(provider.clientSecret)}`)}`,
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: this.redirectUri,
        code_verifier: pending.codeVerifier,
      }),
    });
    if (!response.ok) throw new Error(`Token exchange failed with HTTP ${response.status}`);
    const { id_token } = (await response.json()) as { id_token?: string };
    if (!id_token) throw new Error("No ID token in response");

    const { payload } = await jwtVerify(id_token, this.keys(meta), {
      issuer: meta.issuer,           // exact match with the trusted issuer
      audience: provider.clientId,   // the token was minted for us
      clockTolerance: 60,            // seconds of allowed clock skew
    });
    if (payload.nonce !== pending.nonce) throw new Error("Nonce mismatch: possible token replay");

    return toUser(provider.tenantId, payload);
  }

  private async metadata(provider: FederatedProvider): Promise<Discovery> {
    const cached = this.discovery.get(provider.issuer);
    if (cached) return cached;
    const res = await fetch(new URL(".well-known/openid-configuration", provider.issuer.replace(/\/?$/, "/")));
    if (!res.ok) throw new Error(`Discovery failed for ${provider.issuer}`);
    const meta = (await res.json()) as Discovery;
    if (meta.issuer !== provider.issuer) throw new Error("Discovery issuer does not match configured issuer");
    this.discovery.set(provider.issuer, meta);
    return meta;
  }

  private keys(meta: Discovery) {
    let set = this.keySets.get(meta.jwks_uri);
    if (!set) {
      set = createRemoteJWKSet(new URL(meta.jwks_uri)); // caches keys and refetches on rotation
      this.keySets.set(meta.jwks_uri, set);
    }
    return set;
  }
}

function toUser(tenantId: string, claims: JWTPayload): FederatedUser {
  if (!claims.sub || !claims.iss) throw new Error("Token lacks subject or issuer");
  return {
    tenantId,
    subject: claims.sub,
    issuer: claims.iss,
    email: typeof claims.email === "string" ? claims.email : undefined,
    name: typeof claims.name === "string" ? claims.name : undefined,
    groups: Array.isArray(claims.groups) ? claims.groups.filter((g): g is string => typeof g === "string") : [],
  };
}
```

إليك كيف يستخدمه معالج ويب. والحساب المحلي مفتاحه زوج المُصدِر والموضوع، لا عنوان البريد الإلكتروني.

```typescript
declare const login: FederatedLogin;
declare const sessions: {
  savePending(p: PendingLogin): Promise<string>;
  takePending(id: string): Promise<PendingLogin | undefined>; // one-time use
  createUserSession(userId: string): Promise<string>;
};
declare const users: { upsertByFederatedId(issuer: string, subject: string, profile: FederatedUser): Promise<{ id: string }> };

async function handleSignIn(email: string): Promise<Response> {
  const provider = login.findProvider(email);
  if (!provider) return new Response("Your organization is not set up for sign-in yet.", { status: 404 });
  const { url, pending } = await login.beginLogin(provider, "/orders");
  const pendingId = await sessions.savePending(pending);
  return new Response(null, {
    status: 302,
    headers: { location: url, "set-cookie": `login=${pendingId}; HttpOnly; Secure; SameSite=Lax; Path=/callback; Max-Age=600` },
  });
}

async function handleCallback(request: Request, pendingId: string): Promise<Response> {
  const pending = await sessions.takePending(pendingId);
  if (!pending) return new Response("Sign-in expired, please try again.", { status: 400 });
  const federated = await login.completeLogin(new URL(request.url), pending);
  const account = await users.upsertByFederatedId(federated.issuer, federated.subject, federated);
  const sessionId = await sessions.createUserSession(account.id);
  return new Response(null, {
    status: 302,
    headers: { location: pending.returnTo, "set-cookie": `session=${sessionId}; HttpOnly; Secure; SameSite=Lax; Path=/` },
  });
}
```

لم يعد تطبيق المشتريات يخزّن كلمة مرور واحدة. وحين يعطّل عميل موظفًا سابقًا في دليله، لا يعود ذلك الشخص قادرًا على بدء جلسة جديدة في تطبيق المشتريات. ولا تزال الجلسات الموجودة تحتاج حدًا لعمرها، وهو ما تعالجه الملاحظات أدناه.

## متى تستخدمه

- حين يملك مستخدموك أصلًا حسابات لدى مؤسسة ينتمون إليها: صاحب عمل، أو مدرسة، أو حكومة، أو مزوّد استهلاكي واسع الاستخدام.
- حين تبيع لشركات تشترط مزوّد هويتها وسياسات مصادقتها متعددة العوامل.
- حين ينبغي أن تتشارك عدة تطبيقات خاصة بك تسجيل دخول واحدًا.
- حين يحتاج شركاء أو متعاقدون من مؤسسات أخرى وصولًا دون أن تنشئ حساباتهم وتديرها.
- حين تريد التوقف عن تخزين كلمات المرور وتسليم أمان بيانات الاعتماد لمزوّد متخصص.
- حين يجب أن ينتهي الوصول فورًا حين تزيل مؤسسة المستخدم الأصلية إياه.

## متى لا تستخدمه

- للاستدعاءات من آلة إلى آلة بين خدماتك. استخدم هوية الأعباء، أو [TLS المتبادل](../tls-المتبادل/)، أو بيانات اعتماد العميل بدلًا من اتحاد المستخدمين.
- حين لا يملك المستخدمون مزوّدًا موجودًا ولن ينشئوا واحدًا، ويرفض جمهورك تسجيلات الدخول الاجتماعية. فقد يكون نظام حسابات محلي (أو خدمة هوية مستضافة تشغّلها) أبسط.
- حين تحتاج قرارات تفويض، لا مصادقة. فالاتحاد يخبرك من يكون أحدهم؛ ولا يحل محل نموذج أذوناتك.
- حين يجب أن يعمل التطبيق كليًا دون اتصال أو في شبكة معزولة لا تستطيع الوصول إلى أي مزوّد.
- حين تحظر اللوائح الوثوق بطرف ثالث لمصادقة فئة معينة. شغّل مزوّدك ووحّد داخليًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا تخزين لكلمات المرور في التطبيق | يصبح المزوّد الخارجي جزءًا من إتاحتك وسطح هجومك |
| يسجّل المستخدمون الدخول بحسابات يملكونها أصلًا، كثيرًا بتسجيل دخول موحد | تفاصيل البروتوكول دقيقة؛ وأخطاء التحقق خطيرة |
| تتحكم المؤسسة الأصلية في المصادقة متعددة العوامل، والقفل، وإلغاء التجهيز | تتفاوت المطالبات والصيغ بين المزوّدين وتحتاج ربطًا |
| وصول عابر للمؤسسات بلا نسخ حسابات | استكشاف الأعطال يعبر الحدود المؤسسية |
| تدقيق مركزي لتسجيلات الدخول لدى المزوّد | الإلغاء ليس فوريًا للجلسات والرموز الموجودة |
| بروتوكولات قياسية (OIDC، وSAML) بدعم واسع | ضم كل عميل موحد جديد يتطلب عمل تهيئة |

التوتر المحوري بين تفويض الثقة والإبقاء على السيطرة. تسلّم أصعب أجزاء المصادقة لأطراف في موضع أفضل لأدائها، وفي المقابل تعتمد على كون تلك الأطراف متاحة وصحيحة، وعليك التحقق من كل ما ترسله إليك بدقة. أبقِ الثقة صريحة وضيقة: قائمة مهيأة من المُصدِرين لكل مستأجر، وتحقق صارم من الرموز، وجلسات محلية قصيرة، وقرارات تفويض تبقى في شيفرتك.

## ملاحظات التنفيذ

- **اجعل مفتاح المستخدمين المُصدِر والموضوع.** عناوين البريد الإلكتروني تتغير ويمكن إعادة استخدامها؛ والزوج `(iss, sub)` هو المعرّف الثابت. ويصدر بعض المزوّدين أيضًا مطالبة معرّف كائن غير قابل للتغيير منفصلة.
- **تحقق من كل شيء.** افحص التوقيع، و`iss`، و`aud`، و`exp`، و`nonce`، ومعامل `state`. ثبّت المُصدِر المتوقع لكل مستأجر حتى لا يستطيع رمز من مزوّد العميل A إدخال مستخدم إلى العميل B.
- **استخدم تدفق رمز التفويض مع PKCE.** توصي OAuth 2.0 Security Best Current Practice (RFC 9700) بـPKCE وتنصح بعدم استخدام التدفق الضمني.
- **راقب المُصدِرين متعددي المستأجرين.** يستخدم بعض المزوّدين نقطة نهاية واحدة لمؤسسات كثيرة ويضعون المؤسسة في مطالبة. تحقق من تلك المطالبة مقابل المستأجر الذي توقعته.
- **قيّد عمر الجلسة.** يتحكم الاتحاد في تسجيلات الدخول الجديدة؛ وتتحكم ملفات تعريف ارتباط جلستك في الموجودة. استخدم أعمارًا معتدلة، وأعد المصادقة للإجراءات الحساسة، وفكّر في تسجيل الخروج لدى المزوّد أو إشعارات تسجيل الخروج عبر القناة الخلفية.
- **اربط المطالبات عمدًا.** ترجم مجموعات المزوّد إلى أدوارك عبر ربط صريح لكل مستأجر. ولا تثق أبدًا بمطالبة `role` من مزوّد عشوائي منحةَ مدير.
- **خطط لانقطاعات المزوّد.** اعرض رسالة واضحة حين يكون مزوّد مستأجر معطلًا. وتجنب رجوعًا إلى كلمة مرور محلية يعيد صامتًا كل ما أزلته.
- **جهّز وألغِ التجهيز.** إنشاء الحساب في الوقت المناسب عند أول تسجيل دخول بسيط. ولإزالة البيانات والتراخيص في وقتها، أضف تجهيز SCIM (System for Cross-domain Identity Management) من دليل العميل.

## استخدامات معروفة

- يتحد Microsoft Entra ID مع مزوّدي SAML وWS-Federation الخارجيين، ويدعم Entra External ID التعاون بين الشركات حيث يسجّل المستخدمون الضيوف الدخول بحساباتهم الأصلية.
- «Sign in with Google» و«Sign in with Apple» وتسجيلات الدخول الاستهلاكية المشابهة اتحادات OpenID Connect أو شبيهة بها.
- تعمل Okta وAuth0 وPing Identity وKeycloak مزوّدي هوية ووسطاء اتحاد لعدة مزوّدين في المنبع.
- تستخدم شبكات البحث والتعليم اتحادات SAML (مثلًا eduGAIN) حتى يسجّل الطلاب والموظفون الدخول إلى خدمات عبر المؤسسات بحساباتهم الأصلية.
- يدعم AWS IAM مزوّدي هوية SAML 2.0 وOpenID Connect للوصول الموحد إلى وحدة تحكم AWS وواجهاتها البرمجية.

## أنماط ذات صلة

- [تسجيل الدخول الموحد](../تسجيل-الدخول-الموحد/): تجربة المستخدم التي يوفرها الاتحاد عادةً عبر التطبيقات.
- [التفويض المفوَّض](../التفويض-المفوَّض/): يمنح OAuth 2.0 تطبيقًا وصولًا إلى واجهة برمجية نيابة عن مستخدم؛ ويثبت الاتحاد الهوية للتطبيق نفسه.
- [رمز الوصول](../رمز-الوصول/): بيانات الاعتماد التي تتلقاها الواجهات البرمجية بعد مصادقة مستخدم، يصدرها كثيرًا المزوّد نفسه.
- [حارس البوابة](../حارس-البوابة/): مكوّن أمامي يستطيع فرض المصادقة الموحدة قبل وصول الطلبات إلى التطبيق.
- [معمارية انعدام الثقة](../معمارية-انعدام-الثقة/): تعتمد على هوية قوية مركزية لكل قرار وصول.
- [المصادقة متعددة العوامل](../المصادقة-متعددة-العوامل/): يفرضها عادةً مزوّد الهوية، وهو أحد أسباب الاتحاد.
- [التحكم في الوصول القائم على الأدوار](../التحكم-في-الوصول-القائم-على-الأدوار/) و[التحكم في الوصول القائم على السمات](../التحكم-في-الوصول-القائم-على-السمات/): نماذج تفويض تستهلك المطالبات الموحدة.
- [مفتاح الخادم](../مفتاح-الخادم/): يمنح وصولًا مباشرًا ضيق النطاق إلى مورد، وهي مشكلة مختلفة عن إثبات هوية المستخدم.

## المراجع وقراءات إضافية

- Microsoft، «Federated Identity pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/federated-identity>
- Nat Sakimura وJohn Bradley وMichael B. Jones وBreno de Medeiros وChuck Mortimore، «OpenID Connect Core 1.0»، OpenID Foundation. <https://openid.net/specs/openid-connect-core-1_0.html>
- OASIS، «Assertions and Protocols for the OASIS Security Assertion Markup Language (SAML) V2.0»، 2005. <https://docs.oasis-open.org/security/saml/v2.0/saml-core-2.0-os.pdf>
- Dick Hardt (محرر)، «The OAuth 2.0 Authorization Framework»، RFC 6749، IETF، 2012. <https://www.rfc-editor.org/rfc/rfc6749>
- Nat Sakimura وJohn Bradley وNaveen Agarwal، «Proof Key for Code Exchange by OAuth Public Clients»، RFC 7636، IETF، 2015. <https://www.rfc-editor.org/rfc/rfc7636>
- Michael B. Jones وJohn Bradley وNat Sakimura، «JSON Web Token (JWT)»، RFC 7519، IETF، 2015. <https://www.rfc-editor.org/rfc/rfc7519>
- Torsten Lodderstedt وJohn Bradley وAndrey Labunets وDaniel Fett، «Best Current Practice for OAuth 2.0 Security»، RFC 9700، IETF، 2025. <https://www.rfc-editor.org/rfc/rfc9700>
- Vittorio Bertocci، *Modern Authentication with Azure Active Directory for Web Applications*، Microsoft Press، 2015.
- Microsoft، «B2B collaboration overview»، توثيق Microsoft Entra External ID. <https://learn.microsoft.com/en-us/entra/external-id/what-is-b2b>
- ويكيبيديا، «Federated identity». <https://en.wikipedia.org/wiki/Federated_identity>
