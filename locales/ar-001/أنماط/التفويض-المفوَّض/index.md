---
title: التفويض المفوَّض
slug: التفويض-المفوَّض
category: security
kind: pattern
summary: دع المستخدم يمنح تطبيق طرف ثالث وصولًا محدودًا وقابلًا للإلغاء إلى موارده في خدمة أخرى دون تسليم كلمة مروره.
aliases:
  - التفويض المفوَّض
  - التفويض على طريقة OAuth
  - تفويض الصلاحيات
  - Delegated Authorization
  - OAuth-style delegation
  - Authorization delegation
tags:
  - authorization
  - oauth
  - api-security
  - identity
related:
  - رمز-الوصول
  - الهوية-الموحدة
  - تسجيل-الدخول-الموحد
  - مفتاح-الخادم
  - مبدأ-أقل-الامتيازات
  - مفتاح-واجهة-برمجة-التطبيقات
  - نقطة-إنفاذ-السياسات
  - الأمان-القائم-على-القدرات
---
# التفويض المفوَّض

## ملخص

يتيح التفويض المفوَّض لمالك مورد (عادةً شخص) السماح لتطبيق عميل بالتصرف نيابة عنه لدى خادم موارد، ضمن نطاق محدود ولوقت محدود، دون أن يرى العميل اعتمادات المالك أبدًا. ويسأل خادم تفويض مخصص المالك عن موافقته ثم يصدر للعميل رمزًا يرمّز ما مُنح. وOAuth 2.0 المعيار المهيمن لهذا النمط.

## أسماء أخرى

التفويض على طريقة OAuth (OAuth-style delegation)، وتفويض الصلاحيات (authorization delegation). وكثيرًا ما يقول الناس «OAuth» حين يقصدون النمط، و«سجّل الدخول عبر X» حين يقصدون طبقة المصادقة المبنية فوقه (OpenID Connect)، وهذا شأن مختلف.

## الغرض

السماح لطرف بمنح طرف آخر مجموعة فرعية ضيقة وصريحة وقابلة للإلغاء من حقوقه لدى خدمة ثالثة، مع إبقاء اعتمادات الطرف المانح خاصة وإبقاء خادم الموارد متحكمًا فيما تسمح به كل منحة.

## المشكلة

تشغّل تطبيق محاسبة. يريد مستخدموك أن يستورد معاملاتهم من بنوكهم تلقائيًا كل ليلة. قبل وجود معايير التفويض، كانت الطريقة الواضحة النمط المضاد لكلمة المرور: اطلب من المستخدم اسم المستخدم وكلمة المرور لخدمته المصرفية الإلكترونية، وخزّنهما، وسجّل الدخول بصفة المستخدم لكشط البيانات.

انظر إلى ما يمنحه ذلك. يستطيع تطبيقك الآن فعل كل ما يستطيعه المستخدم: نقل الأموال، وتغيير العنوان البريدي، وإغلاق الحساب. ولا يستطيع البنك تمييز طلبات تطبيقك عن طلبات المستخدم، فلا يستطيع حدّها، أو تدقيقها منفصلة، أو إيقاف تطبيقك دون إجبار المستخدم على تغيير كلمة مروره (ما يكسر أيضًا كل تطبيق آخر أعطاها له). وإن تسربت قاعدة بياناتك، يحصل المهاجم على كلمات مرور البنوك. وإن فعّل البنك [المصادقة متعددة العوامل](../المصادقة-متعددة-العوامل/)، ينكسر استيرادك الليلي. وقد دُرّب المستخدم على كتابة كلمة مرور بنكه في مواقع أطراف ثالثة، وهذا بالضبط ما يريده المتصيدون.

ما يريد المستخدم قوله فعلًا: «يجوز لهذا التطبيق قراءة معاملاتي، ولا شيء آخر، حتى أغيّر رأيي». ولا توجد طريقة لقول ذلك بكلمة مرور.

## السياق والقوى المؤثرة

- **أقل الامتيازات.** يحتاج العميل شريحة صغيرة من حقوق المالك، فينبغي ألا يحمل إلا تلك الشريحة (انظر [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/)).
- **سرية الاعتمادات.** ينبغي ألا تُدخل كلمة مرور المالك إلا في الخدمة التي أصدرتها. فكل طرف إضافي يراها مكان آخر قد تتسرب منه.
- **الإلغاء.** يجب أن يستطيع المالك قطع عميل واحد دون التأثير في الآخرين أو تغيير كلمة مروره.
- **النسبة.** يريد خادم الموارد معرفة أي عميل قدّم الطلب، ونيابة عن من، حتى يحد المعدل، ويدقق، ويحجب العملاء المسيئين.
- **قابلية الاستخدام.** يجب أن تكون شاشات الموافقة مفهومة، وإلا نقر المستخدمون «اسمح» على أي شيء.
- **أنواع عملاء كثيرة.** تحتاج تطبيقات الويب من جانب الخادم، وتطبيقات الصفحة الواحدة، وتطبيقات الجوال، وأدوات سطر الأوامر، والأجهزة بلا لوحات مفاتيح كلها تدفقًا تستطيع إكماله بأمان.
- **سرقة الرموز.** أي شيء يحل محل كلمة المرور يصبح الشيء الجديد الجدير بالسرقة.

## الحل

افصل فعل المنح عن فعل الاستخدام. أدخل **خادم تفويض** يصادق مالك المورد، ويريه ما يطلبه العميل، ويسجّل موافقته، ويصدر الرموز. لا يعالج العميل كلمة مرور المالك أبدًا. بل يعيد توجيه المالك إلى خادم التفويض، ويتلقى **رمز تفويض** قصير العمر، ويبادل ذلك الرمز (مع برهان أنه العميل نفسه الذي بدأ التدفق) بـ**[رمز الوصول](../رمز-الوصول/)**. ويُحد الرمز بـ**النطاقات** (شرائح صلاحيات مسماة مثل `transactions:read`)، و**الجمهور** (لأي خادم موارد يصلح)، و**الانتهاء**. وقد يتيح **رمز تحديث** أطول عمرًا للعميل الحصول على رموز وصول جديدة دون إزعاج المالك مجددًا، حتى يلغي المالك المنحة.

المشاركون، بمفردات [OAuth 2.0](https://en.wikipedia.org/wiki/OAuth) (RFC 6749):

- **مالك المورد**: المستخدم الذي يملك البيانات ويستطيع منح الوصول إليها.
- **العميل**: تطبيق الطرف الثالث الذي يطلب الوصول.
- **خادم التفويض**: يصادق المالك، ويحصل على الموافقة، ويصدر الرموز.
- **خادم الموارد**: الواجهة البرمجية التي تحمل البيانات المحمية؛ يتحقق من الرموز ويفرض النطاقات.
- **المنحة**: القرار المسجل «المالك O يسمح للعميل C بالنطاقات S»، الذي تُشتق منه الرموز ويحذفه الإلغاء.

الخاصية الأساسية أن السلطة تتدفق من المالك، عبر منحة صريحة، إلى رمز يحمل سلطة أقل مما يملكه المالك. ولا يضطر خادم الموارد أبدًا إلى الثقة بكلمة العميل؛ بل يثق بالرموز التي يصكها خادم التفويض.

## البنية

```mermaid
sequenceDiagram
    participant U as Resource owner (browser)
    participant C as Client app
    participant AS as Authorization server
    participant RS as Resource server
    C->>U: Redirect to /authorize (client_id, scope, state, code_challenge)
    U->>AS: Log in and approve requested scopes
    AS->>U: Redirect back with authorization code and state
    U->>C: Deliver code to redirect URI
    C->>AS: POST /token (code, code_verifier, client auth)
    AS->>C: Access token (scoped, short-lived) and refresh token
    C->>RS: GET /transactions (Authorization: Bearer token)
    RS->>RS: Validate signature, audience, expiry, scope
    RS->>C: Transactions
```

يحمل المتصفح المالك إلى خادم التفويض وبالعكس، فلا يكتب المالك كلمة مروره إلا هناك. ويربط المعامل `state` الاستدعاء الراجع بالجلسة التي بدأته، ما يحجب تزوير الطلبات عبر المواقع. ويجعل مفتاح الإثبات لتبادل الرمز (PKCE، RFC 7636) رمز تفويض مسروقًا بلا فائدة دون `code_verifier` المطابق. ويحدث تبادل الرمز على قناة خلفية، ويقرر خادم الموارد كل طلب بناءً على الرمز وحده.

## مثال

إليك جانب العميل لتطبيق المحاسبة: ابدأ تدفق رمز التفويض مع PKCE، وعالج الاستدعاء الراجع، وحدّث الرموز قبل استدعاء الواجهة البرمجية للبنك. يستخدم فقط واجهتي Web Crypto و`fetch` المتاحتين في Node.js والمتصفحات الحديثة.

```typescript
interface OAuthConfig {
  authorizeUrl: string;
  tokenUrl: string;
  clientId: string;
  clientSecret: string; // confidential server-side client
  redirectUri: string;
}

interface TokenSet {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number; // epoch ms
  scope: string[];
}

interface PendingAuthorization {
  state: string;
  codeVerifier: string;
  userId: string;
}

const base64Url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

const randomToken = (size = 32): string => base64Url(crypto.getRandomValues(new Uint8Array(size)));

async function pkceChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}

export class BankConnection {
  private pending = new Map<string, PendingAuthorization>();
  private tokens = new Map<string, TokenSet>(); // per user; persist encrypted in production

  constructor(private readonly config: OAuthConfig) {}

  async beginAuthorization(userId: string, scopes: string[]): Promise<string> {
    const state = randomToken();
    const codeVerifier = randomToken(48);
    this.pending.set(state, { state, codeVerifier, userId });

    const url = new URL(this.config.authorizeUrl);
    url.search = new URLSearchParams({
      response_type: "code",
      client_id: this.config.clientId,
      redirect_uri: this.config.redirectUri,
      scope: scopes.join(" "),
      state,
      code_challenge: await pkceChallenge(codeVerifier),
      code_challenge_method: "S256",
    }).toString();
    return url.toString(); // redirect the user's browser here
  }

  async completeAuthorization(callbackUrl: string): Promise<string> {
    const params = new URL(callbackUrl).searchParams;
    const state = params.get("state") ?? "";
    const pending = this.pending.get(state);
    this.pending.delete(state);
    if (!pending) throw new Error("Unknown or replayed state parameter");

    const error = params.get("error");
    if (error) throw new Error(`Authorization denied: ${error}`);

    const code = params.get("code");
    if (!code) throw new Error("Missing authorization code");

    const tokenSet = await this.requestToken({
      grant_type: "authorization_code",
      code,
      redirect_uri: this.config.redirectUri,
      code_verifier: pending.codeVerifier,
    });
    this.tokens.set(pending.userId, tokenSet);
    return pending.userId;
  }

  async callApi<T>(userId: string, url: string): Promise<T> {
    const tokenSet = await this.freshToken(userId);
    const response = await fetch(url, {
      headers: { authorization: `Bearer ${tokenSet.accessToken}` },
    });
    if (response.status === 401) {
      this.tokens.delete(userId); // grant revoked or token rejected; user must reconnect
      throw new Error("Bank connection is no longer authorized");
    }
    if (!response.ok) throw new Error(`Bank API error ${response.status}`);
    return (await response.json()) as T;
  }

  private async freshToken(userId: string): Promise<TokenSet> {
    const current = this.tokens.get(userId);
    if (!current) throw new Error("User has not connected a bank account");
    if (current.expiresAt - Date.now() > 60_000) return current;
    if (!current.refreshToken) throw new Error("Access expired; user must reconnect");

    const refreshed = await this.requestToken({
      grant_type: "refresh_token",
      refresh_token: current.refreshToken,
    });
    // Servers that rotate refresh tokens return a new one; keep the old one otherwise.
    const next = { ...refreshed, refreshToken: refreshed.refreshToken ?? current.refreshToken };
    this.tokens.set(userId, next);
    return next;
  }

  private async requestToken(body: Record<string, string>): Promise<TokenSet> {
    const response = await fetch(this.config.tokenUrl, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        authorization: `Basic ${btoa(`${this.config.clientId}:${this.config.clientSecret}`)}`,
      },
      body: new URLSearchParams(body),
    });
    if (!response.ok) throw new Error(`Token endpoint returned ${response.status}`);
    const json = (await response.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in: number;
      scope?: string;
    };
    return {
      accessToken: json.access_token,
      refreshToken: json.refresh_token,
      expiresAt: Date.now() + json.expires_in * 1000,
      scope: (json.scope ?? "").split(" ").filter(Boolean),
    };
  }
}
```

والاستخدام، داخل مسارات تطبيق المحاسبة ومهمته الليلية:

```typescript
const bank = new BankConnection({
  authorizeUrl: "https://auth.examplebank.com/oauth2/authorize",
  tokenUrl: "https://auth.examplebank.com/oauth2/token",
  clientId: "ledgerly-prod",
  clientSecret: "loaded-from-secrets-manager",
  redirectUri: "https://app.ledgerly.example/connect/bank/callback",
});

// "Connect your bank" button: ask only for what the import needs.
const redirectTo = await bank.beginAuthorization("user-842", ["accounts:read", "transactions:read"]);

// Callback route, after the user approves at the bank.
await bank.completeAuthorization("https://app.ledgerly.example/connect/bank/callback?code=abc&state=xyz");

// Nightly import job.
interface Transaction { id: string; postedAt: string; amountCents: number; description: string }
const transactions = await bank.callApi<Transaction[]>(
  "user-842",
  "https://api.examplebank.com/v1/accounts/primary/transactions?since=2026-12-10",
);
```

على جانب البنك، يفحص خادم الموارد كل طلب: توقيع الرمز أو نتيجة مراجعته، وأن جمهوره هذه الواجهة البرمجية، وأنه لم ينتهِ، وأنه يحمل `transactions:read` لنقطة النهاية هذه. ويفشل طلب إلى `POST /transfers` بهذا الرمز بـ`403` لأن المنحة لم تتضمن ذلك النطاق قط، وهذا المغزى كله.

## متى تستخدمه

- حين يحتاج عميل من طرف ثالث أو أول استدعاء واجهة برمجية نيابة عن مستخدم، ولا تريد أن يعالج ذلك العميل اعتمادات المستخدم.
- حين تشغّل منصة بمنظومة تكاملات (المحاسبة، والتقويمات، واستضافة الكود، والمدفوعات) وتحتاج موافقة، وإلغاءً، وتدقيقًا لكل تكامل.
- حين يجب أن يستطيع المستخدمون رؤية التطبيقات التي تستطيع الوصول إلى بياناتهم وإلغاءها.
- حين تحتاج تطبيقات الجوال، أو الصفحة الواحدة، أو سطر الأوامر وصولًا إلى الواجهة البرمجية ولا تستطيع الاحتفاظ بسر طويل العمر بأمان.
- حين تحتاج خدمة استدعاء أخرى نيابة عن مستخدم بحقوق مخفضة، باستخدام تبادل الرموز (RFC 8693) بدلًا من تمرير الرمز الأصلي.

## متى لا تستخدمه

- حين يستدعي كودك من جانب الخادم قاعدة بياناتك أو خدمتك الداخلية بهويته الخاصة ولا مستخدم في الحلقة. فهوية الخدمة، أو [TLS المتبادل](../tls-المتبادل/)، أو اعتمادات أعباء العمل أبسط.
- حين تحتاج معرفة من المستخدم، لا ما يجوز لعميل فعله. استخدم بروتوكول مصادقة مثل OpenID Connect، أو [الهوية الموحدة](../الهوية-الموحدة/)، أو [تسجيل الدخول الموحد](../تسجيل-الدخول-الموحد/)؛ فرمز الوصول وحده ليس برهانًا على تسجيل الدخول إلى تطبيقك.
- حين يكون «العميل» سكربتًا لمرة واحدة يملكه الشخص نفسه الذي يملك البيانات. قد يكفي [مفتاح واجهة برمجة التطبيقات](../مفتاح-واجهة-برمجة-التطبيقات/) شخصي بنطاقات ضيقة.
- حين تحتاج مشاركة كائن محدد واحد لوقت قصير مع أي أحد يحمل رابطًا. عنوان URL الموقّع ([مفتاح الخادم](../مفتاح-الخادم/)) أصغر ولا يحتاج شاشة موافقة.
- للقواعد الدقيقة حول أي السجلات يجوز لمستخدم رؤيتها. يقرر التفويض ما يجوز للعميل فعله للمستخدم؛ ولا تزال تحتاج [التحكم في الوصول القائم على الأدوار](../التحكم-في-الوصول-القائم-على-الأدوار/)، أو [التحكم في الوصول القائم على السمات](../التحكم-في-الوصول-القائم-على-السمات/)، أو [التحكم في الوصول القائم على العلاقات](../التحكم-في-الوصول-القائم-على-العلاقات/) لتقرير ما يجوز للمستخدم فعله أصلًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا يرى العملاء كلمة مرور المالك أبدًا | أجزاء متحركة عديدة: خادم التفويض، وإعادات التوجيه، وتخزين الرموز، والتحديث |
| الوصول محدود بالنطاق، والجمهور، والعمر | النطاقات خشنة؛ وتصميمها جيدًا صعب وتغييرها لاحقًا أصعب |
| إلغاء وتدقيق لكل عميل | رموز الحامل جيدة ككلمات المرور لمن يسرقها خلال عمرها |
| يعمل عبر المؤسسات وأنواع العملاء | يسهل سوء ضبط التدفقات القائمة على إعادة التوجيه (إعادات توجيه مفتوحة، أو `state` مفقود، أو عناوين إعادة توجيه بحروف بدل) |
| موحد المعايير، بمكتبات ومزودين ناضجين | إرهاق الموافقة: يوافق المستخدمون على ما يُعرض عليهم |
| يستطيع خادم الموارد فرض القواعد دون الثقة بالعميل | يتأخر إلغاء الرموز المكتفية ذاتيًا حتى تنتهي |

التوتر المحوري بين الحبيبية وقابلية الاستخدام. تقلّص النطاقات الدقيقة وأعمار الرموز القصيرة الضرر من رمز مسرب أو عميل جشع، لكنها تنتج شاشات موافقة طويلة، وحركة تحديث أكثر، وتكاملات تنكسر حين تحتاج ميزة جديدة نطاقًا لم يطلبه أحد. والنطاقات الخشنة سهلة الموافقة وسهلة الإساءة. ابدأ بمجموعة صغيرة من النطاقات تطابق ما يفهمه المستخدمون («اقرأ معاملاتك»، «أجرِ مدفوعات»)، وأبقِ رموز الوصول قصيرة العمر، ودع رموز التحديث والإلغاء تحمل العلاقة طويلة الأمد.

## ملاحظات التنفيذ

- **استخدم تدفق رمز التفويض مع PKCE لكل نوع عميل**، بما فيها السرية. تُهمل أفضل الممارسات الحالية لأمن OAuth 2.0 (RFC 9700) المنحة الضمنية ومنحة اعتمادات كلمة مرور مالك المورد.
- **سجّل عناوين إعادة توجيه دقيقة.** سببت أحرف البدل ومطابقة البادئات تسربات رموز حقيقية. وتحقق من قيمة `state` واربطها بجلسة المستخدم.
- **قيّد الجمهور.** ينبغي أن ترفض واجهة البطاقات البرمجية للبنك رمزًا مصكوكًا لواجهة المعاملات. وتتيح مؤشرات الموارد (RFC 8707) للعميل طلب رمز مربوط بمورد واحد.
- **فضّل رموز وصول قصيرة ورموز تحديث دوّارة.** اكشف إعادة استخدام رمز التحديث وألغِ المنحة كلها حين تحدث؛ فإعادة الاستخدام تعني أن طرفين يحملان الرمز نفسه.
- **لا تمرر رموز المستخدمين عميقًا في خدماتك المصغرة.** بادلها برموز أضيق خاصة بالجمهور عند كل قفزة، أو دع [نقطة إنفاذ السياسات](../نقطة-إنفاذ-السياسات/) طرفية تترجمها إلى هويات داخلية.
- **خزّن الرموز كالأسرار.** شفّر رموز التحديث في حالة السكون وأبقها خارج السجلات، وعناوين URL، وتخزين المتصفح الذي تستطيع السكربتات قراءته (انظر [إدارة الأسرار](../إدارة-الأسرار/)).
- **اختبر المسارات غير السعيدة:** الموافقة المرفوضة، والرمز المنتهي، و`state` المعاد إرساله، والمنحة الملغاة، وخادم موارد يعيد `401` في منتصف مهمة.

## استخدامات معروفة

- تستخدم Google وMicrosoft وGitHub وSlack وSalesforce ومعظم الواجهات البرمجية العامة التي تتكامل مع تطبيقات أطراف ثالثة بروتوكول OAuth 2.0.
- تبني أنظمة الخدمات المصرفية المفتوحة، مثل معيار Open Banking البريطاني وملفات Financial-grade API (FAPI) من OpenID Foundation، على OAuth 2.0 لموافقة الوصول إلى الحسابات.
- تعمل مزودات الهوية مثل Keycloak وOkta وAuth0 وMicrosoft Entra ID خوادم تفويض.
- يتيح نموذجا «OAuth apps» و«GitHub Apps» في GitHub كلاهما للمستخدمين أو المؤسسات منح وصول محصور إلى المستودعات دون مشاركة كلمات المرور.

## أنماط ذات صلة

- [رمز الوصول](../رمز-الوصول/): الأداة التي ينتجها هذا النمط؛ ويغطي ذلك المدخل صيغ الرموز والتحقق منها بعمق.
- [الهوية الموحدة](../الهوية-الموحدة/): تفوّض المصادقة إلى مزود هوية خارجي؛ ويفوّض التفويض المفوَّض الصلاحية. ويجمع OpenID Connect الاثنين.
- [تسجيل الدخول الموحد](../تسجيل-الدخول-الموحد/): دخول واحد لتطبيقات كثيرة، يُنفذ كثيرًا بخادم التفويض نفسه.
- [مفتاح الخادم](../مفتاح-الخادم/): منحة أضيق قائمة على رابط لمورد واحد، بلا تدفق موافقة.
- [الأمان القائم على القدرات](../الأمان-القائم-على-القدرات/): تتصرف الرموز المحصورة كقدرات شبكية؛ وينطبق المنطق نفسه حول التخفيف.
- [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/): سبب وجود النطاقات.
- [مفتاح واجهة برمجة التطبيقات](../مفتاح-واجهة-برمجة-التطبيقات/): يحدد تطبيقًا مستدعيًا، عادةً بسلطة المطور الخاصة لا بسلطة مفوَّضة من مستخدم.
- [نقطة إنفاذ السياسات](../نقطة-إنفاذ-السياسات/): حيث يفحص خادم الموارد الرمز والنطاقات عند كل طلب.

## المراجع وقراءات إضافية

- Dick Hardt (محرر)، «The OAuth 2.0 Authorization Framework»، RFC 6749، IETF، 2012. <https://www.rfc-editor.org/rfc/rfc6749>
- Nat Sakimura وJohn Bradley وNaveen Agarwal، «Proof Key for Code Exchange by OAuth Public Clients»، RFC 7636، IETF، 2015. <https://www.rfc-editor.org/rfc/rfc7636>
- Torsten Lodderstedt وJohn Bradley وAndrey Labunets وDaniel Fett، «Best Current Practice for OAuth 2.0 Security»، RFC 9700، IETF، 2025. <https://www.rfc-editor.org/rfc/rfc9700>
- Michael B. Jones وآخرون، «OAuth 2.0 Token Exchange»، RFC 8693، IETF، 2020. <https://www.rfc-editor.org/rfc/rfc8693>
- Brian Campbell وJohn Bradley وHannes Tschofenig، «Resource Indicators for OAuth 2.0»، RFC 8707، IETF، 2020. <https://www.rfc-editor.org/rfc/rfc8707>
- Justin Richer وAntonio Sanso، *OAuth 2 in Action*، Manning، 2017. <https://www.manning.com/books/oauth-2-in-action>
- OWASP، «OAuth 2.0 Protocol Cheat Sheet»، OWASP Cheat Sheet Series. <https://cheatsheetseries.owasp.org/cheatsheets/OAuth2_Cheat_Sheet.html>
- موقع مجتمع OAuth، «OAuth 2.0». <https://oauth.net/2/>
- ويكيبيديا، «OAuth». <https://en.wikipedia.org/wiki/OAuth>
