---
title: सिंगल साइन-ऑन
slug: सिंगल-साइन-ऑन
category: security
kind: pattern
summary: लोगों को एक केंद्रीय identity provider के साथ एक बार प्रमाणित होने दें और फिर हर एक में अलग से sign in किए बिना कई applications उपयोग करने दें।
aliases:
  - एकल साइन-ऑन
  - सिंगल साइन-ऑन
  - एसएसओ
  - Single Sign-On
  - SSO
tags:
  - authentication
  - identity
  - openid-connect
  - saml
related:
  - फ़ेडरेटेड-आइडेंटिटी
  - डेलिगेटेड-ऑथराइज़ेशन
  - एक्सेस-टोकन
  - मल्टी-फ़ैक्टर-ऑथेंटिकेशन
  - मनोवैज्ञानिक-स्वीकार्यता
  - ज़ीरो-ट्रस्ट-आर्किटेक्चर
  - सर्वर-सेशन-स्टेट
  - गेटवे-ऑफ़लोडिंग
---
# सिंगल साइन-ऑन

## सारांश

Single sign-on (SSO) एक उपयोगकर्ता को एक बार, एक identity provider के साथ, प्रमाणित होने और फिर credentials फिर से दर्ज किए बिना कई applications तक पहुँचने देता है। हर application अप्रमाणित उपयोगकर्ताओं को provider पर redirect करता है, वे कौन हैं इसका एक हस्ताक्षरित कथन प्राप्त करता है, और अपना session शुरू करता है। उपयोगकर्ताओं को प्रबंधित करने के लिए एक password (या passkey) और एक दूसरा कारक मिलता है; administrators को प्रमाणीकरण policy लागू करने और किसी के जाने पर पहुँच बंद करने के लिए एक जगह मिलती है।

## अन्य नाम

एसएसओ (SSO)। उद्यम उत्पाद अक्सर “कार्यबल पहचान” (workforce identity) या “पहचान और पहुँच प्रबंधन” (identity and access management) कहते हैं, और शामिल protocols आमतौर पर ओपनआईडी कनेक्ट (OIDC), सुरक्षा अभिकथन मार्कअप भाषा (SAML) 2.0, या केर्बेरोस होते हैं।

## उद्देश्य

प्रमाणीकरण को एक भरोसेमंद [identity provider](https://en.wikipedia.org/wiki/Identity_provider) (IdP) में केंद्रीकृत करें, ताकि उपयोगकर्ता प्रति session एक बार sign in करें, applications कभी उनके passwords न संभालें, और पहुँच एक जगह दी, मज़बूत, और रद्द की जा सके।

## समस्या

एक मध्यम आकार की कंपनी लगभग चालीस आंतरिक और software-as-a-service applications चलाती है: ticketing, payroll, wiki, deployment dashboard, analytics उपकरण, इत्यादि। हर एक का अपना login form और अपनी उपयोगकर्ता table है। कर्मचारी दर्जनों passwords सँभालते हैं, इसलिए वे उनका पुनः उपयोग करते हैं, जिसका मतलब है कि सबसे कम सावधान application का एक breach बाक़ी को उजागर करता है। यह [password fatigue](https://en.wikipedia.org/wiki/Password_fatigue) है, और यह एक उपयोगिता समस्या को एक सुरक्षा समस्या में बदल देती है।

प्रशासनिक पक्ष बदतर है। जब एक engineer छोड़ता है, तो IT खाते निष्क्रिय करने के लिए चालीस सिस्टमों की एक जाँच-सूची पर काम करता है, और तीन चूक जाता है। छह महीने बाद उनमें से एक अभी भी सक्रिय खाता एक अपरिचित देश से deployment dashboard में log in करता है। बहु-कारक प्रमाणीकरण माँगने का मतलब इसे चालीस बार, चालीस अलग तरीक़ों से कॉन्फ़िगर करना है, और कुछ applications इसका समर्थन ही नहीं करते।

इस बीच हर development टीम जो एक आंतरिक उपकरण बनाती है अपना password भंडारण, reset प्रवाह, lockout policy, और session संभालना लिखती है, और हर एक इसका कोई हिस्सा सूक्ष्म रूप से ग़लत करती है।

## संदर्भ और प्रभावी कारक

- **उपयोगकर्ता कई मज़बूत, अद्वितीय credentials प्रबंधित नहीं करेंगे।** हर अतिरिक्त login form पुनः उपयोग और phishing जोखिम बढ़ाता है।
- **प्रमाणीकरण अच्छी तरह बनाना कठिन है।** password hashing, reset प्रवाह, lockout, MFA नामांकन, और session प्रबंधन हर एक को ग़लत करना आसान है।
- **offboarding तत्काल और पूर्ण होनी चाहिए।** किसी के जाने के बाद रुकी पहुँच एक सामान्य घटना कारण है।
- **केंद्रीकरण एक उच्च-मूल्य लक्ष्य बनाता है।** IdP सब कुछ की key बन जाता है, और वहाँ एक outage हर application को रोक देता है।
- **applications भिन्न हैं।** कुछ आधुनिक वेब apps हैं जो OIDC बोलते हैं, कुछ पुराने उद्यम उत्पाद हैं जो केवल SAML बोलते हैं, और कुछ command-line उपकरण या बिना browser वाले devices हैं।
- **sessions दो जगह रहते हैं।** IdP का एक session है, और हर application का अपना। logout और निरस्तीकरण पर उन्हें सुसंगत रखना पेचीदा है।

## समाधान

प्रमाणीकरण के लिए सत्य के स्रोत के रूप में एक identity provider चुनें। हर application को इसके साथ एक relying party (OIDC) या service provider (SAML) के रूप में पंजीकृत करें। जब एक अप्रमाणित उपयोगकर्ता एक application तक पहुँचता है, तो application browser को IdP पर redirect करता है। अगर उपयोगकर्ता का पहले से IdP पर एक session है, तो IdP तुरंत प्रतिक्रिया देता है; अन्यथा यह उन्हें प्रमाणित करता है, किसी भी दूसरे कारक सहित। IdP फिर browser को एक अल्पकालिक, एक-बार-उपयोग authorization code (OIDC) या एक हस्ताक्षरित assertion (SAML) के साथ application पर वापस भेजता है। application परिणाम सत्यापित करता है, अपना स्थानीय session बनाता है, और कभी password नहीं देखता।

प्रतिभागी हैं:

- **User agent**: application और IdP के बीच redirects ले जाने वाला browser।
- **Identity provider**: उपयोगकर्ता को प्रमाणित करता है, IdP session रखता है, और हस्ताक्षरित ID tokens या assertions जारी करता है।
- **Relying party (application)**: login शुरू करता है, IdP जो लौटाता है उसे सत्यापित करता है, पहचान को एक स्थानीय खाते पर map करता है, और अपना session प्रबंधित करता है।
- **Directory**: उपयोगकर्ताओं और समूहों का store जिससे IdP पढ़ता है, आमतौर पर HR सिस्टमों से भरा।
- **Provisioning चैनल**: एक वैकल्पिक link, अक्सर SCIM मानक का उपयोग करते हुए, जो login से पहले applications में खाते बनाता और निष्क्रिय करता है।

SSO को तीन पड़ोसियों से अलग करना मदद करता है जिनसे यह अक्सर भ्रमित होता है:

- [फ़ेडरेटेड आइडेंटिटी](../फ़ेडरेटेड-आइडेंटिटी/) एक बाहरी provider के पहचान assertions पर भरोसा करने का architectural निर्णय है, अक्सर संगठनात्मक सीमाओं के पार। SSO उपयोगकर्ता-सामने वाला परिणाम है: एक login, कई applications। अधिकांश आधुनिक SSO federation protocols पर बना है, लेकिन SSO federation के बिना मौजूद हो सकता है (एक Windows domain के अंदर Kerberos), और federation SSO के बिना मौजूद हो सकता है (एक site जो एक social provider के साथ “sign in with” स्वीकार करती है लेकिन हर बार आपसे click करवाती है)।
- [डेलिगेटेड ऑथराइज़ेशन](../डेलिगेटेड-ऑथराइज़ेशन/), आमतौर पर OAuth 2.0, एक application को एक उपयोगकर्ता की ओर से एक API बुलाने देता है। यह “यह client क्या कर सकता है?” का उत्तर देता है, “यह उपयोगकर्ता कौन है?” का नहीं। OpenID Connect OAuth 2.0 के ऊपर एक पहचान परत, ID token, जोड़ता है, इसीलिए दोनों अक्सर साथ दिखते हैं।
- [एक्सेस टोकन](../एक्सेस-टोकन/) login के बाद सर्विसों के बीच कॉलर की पहचान ले जाते हैं। SSO उपयोगकर्ता को पहले application में लाता है; access tokens उस पहचान को आगे ले जाते हैं।

## संरचना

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

यह Proof Key for Code Exchange (PKCE) के साथ OpenID Connect authorization code प्रवाह है। `state` मान callback को उस login से बाँधता है जो इस browser ने शुरू किया, callback पर [cross-site request forgery](https://en.wikipedia.org/wiki/Cross-site_request_forgery) को हराते हुए। `nonce` ID token को इस login से बाँधता है। PKCE सुनिश्चित करता है कि केवल प्रवाह शुरू करने वाला पक्ष code भुना सके। उपयोगकर्ता जिस दूसरे application पर जाता है वह redirect दोहराता है, लेकिन IdP का पहले से एक session है, इसलिए उपयोगकर्ता एक संक्षिप्त झिलमिलाहट के अलावा कुछ नहीं देखता।

## उदाहरण

यह relying party OpenID Connect का उपयोग करते हुए एक आंतरिक reporting उपकरण में SSO जोड़ती है। यह signature सत्यापन के लिए `jose` library और यादृच्छिक मानों और PKCE के लिए Node का अंतर्निहित crypto उपयोग करती है।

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

HTTP handlers login लेनदेन को server पर रखते हैं, इसे एक बार उपयोग करते हैं, और issuer और subject द्वारा keyed एक स्थानीय session बनाते हैं।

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

application कभी एक password संग्रहीत नहीं करता, IdP की MFA policy मुफ़्त में विरासत में पाता है, और एक चले गए कर्मचारी की पहुँच खो देता है जैसे ही IdP खाता निष्क्रिय होता है और स्थानीय session समाप्त होता है। स्थानीय session को छोटा (यहाँ आठ घंटे) रखना उस देरी को सीमित करता है; OIDC back-channel logout IdP को application को तुरंत एक session समाप्त करने को कहने देकर इसे और बंद कर सकता है।

## कब उपयोग करें

- एक संगठन जिसमें एक ही लोगों द्वारा उपयोग किए मुट्ठी भर से अधिक applications हैं।
- जब आपको सभी applications में सुसंगत MFA, password, और सशर्त पहुँच policy चाहिए।
- जब तेज़, विश्वसनीय offboarding मायने रखती है, जो लगभग हमेशा है।
- व्यवसायों को बेचे जाने वाले उत्पाद, जो तेज़ी से एक आधार रेखा के रूप में SAML या OIDC समर्थन की अपेक्षा करते हैं। CISA का Secure by Design मार्गदर्शन vendors से डिफ़ॉल्ट रूप से SSO देने को कहता है, इसके लिए अतिरिक्त शुल्क लिए बिना।
- आंतरिक उपकरण, जहाँ एक और login सिस्टम बनाना व्यर्थ प्रयास और अतिरिक्त जोखिम है।

## कब उपयोग न करें

- दूसरों की कोई योजना के बिना एक अकेला application, जहाँ एक अच्छी तरह बना स्थानीय login, या passkeys, सरल है।
- सिस्टम जिन्हें identity provider पहुँच से बाहर होने पर काम करते रहना है, जैसे आपातकालीन या break-glass पहुँच। उनके लिए एक अलग, कड़ाई से नियंत्रित स्थानीय पथ रखें।
- उपभोक्ता उत्पाद जहाँ उपयोगकर्ता न चाहते हैं न उनके पास एक संगठनात्मक खाता है। social या federated login को एक विकल्प के रूप में दें, उद्यम अर्थ में SSO के रूप में नहीं।
- जब IdP उस सबसे संवेदनशील application की सुरक्षा मानदंड पूरा नहीं कर सकता जिसकी यह सेवा करेगा। SSO IdP के आश्वासन स्तर को सबका आश्वासन स्तर बनाता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| दर्जनों कमज़ोर के बजाय प्रति उपयोगकर्ता एक मज़बूत credential | IdP विफलता का एक अकेला बिंदु और एक प्रमुख लक्ष्य बन जाता है |
| केंद्रीय MFA और पहुँच policy | एक समझौता किया IdP session हर जुड़े application तक पहुँचता है |
| IdP पर तत्काल, पूर्ण offboarding | कई स्थानीय sessions में logout और निरस्तीकरण कठिन हैं |
| applications कभी passwords नहीं संभालते | protocol विवरण (SAML, OIDC) सूक्ष्म और ग़लत लागू करने में आसान हैं |
| बेहतर उपयोगकर्ता अनुभव और कम reset tickets | हर application के लिए एकीकरण कार्य, और legacy apps इसका समर्थन नहीं कर सकते |

केंद्रीय तनाव सुविधा और जोखिम की सांद्रता के बीच है। SSO उन credentials और policies की संख्या को बहुत घटाता है जिनकी आपको रक्षा करनी है, और यह सारा मूल्य एक जगह भी रखता है। इसे IdP को महत्वपूर्ण infrastructure मानकर हल करें: सबके लिए phishing-प्रतिरोधी MFA, administrators के लिए अतिरिक्त सुरक्षा और निगरानी, उपलब्धता के लिए अतिरिक्तता, छोटे application sessions, और अलग-अलग applications में संवेदनशील क्रियाओं के लिए step-up प्रमाणीकरण।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **PKCE के साथ authorization code प्रवाह उपयोग करें।** OAuth 2.0 Security Best Current Practice (RFC 9700) PKCE की सलाह देता है और implicit प्रवाह को हतोत्साहित करता है।
- **ID token में सब कुछ सत्यापित करें।** provider की प्रकाशित keys के विरुद्ध signature, issuer, audience, समाप्ति, और nonce। एक बनाए रखी library उपयोग करें; tokens को हाथ से parse न करें।
- **खातों को issuer और subject से key करें।** email पते बदलते हैं और फिर से सौंपे जा सकते हैं। `sub` claim, अपने issuer तक सीमित, स्थिर पहचानकर्ता है।
- **open redirects से बचें।** किसी भी “return to” पते को स्थानीय paths या एक allow list के विरुद्ध सत्यापित करें; login के बाद एक अजाँचा redirect एक phishing उपकरण है।
- **logout की जान-बूझकर योजना बनाएँ।** तय करें कि क्या एक application से log out करना IdP session समाप्त करता है (RP-initiated logout) और क्या IdP application sessions समाप्त कर सकता है (back-channel logout)।
- **provision और deprovision करें।** SSO login नियंत्रित करता है, लेकिन applications में बनाए खाते रुक सकते हैं। SCIM provisioning उपयोग करें, या हर login पर और लंबे sessions के लिए समय-समय पर IdP जाँचें।
- **SAML की सावधानी से रक्षा करें।** XML signature wrapping और समान हमलों ने कई SAML कार्यान्वयन तोड़े हैं। एक परिपक्व library उपयोग करें और OWASP SAML Security Cheat Sheet का अनुसरण करें।
- **एक gateway पर विचार करें।** उन applications के लिए जो OIDC या SAML नहीं बोल सकते, एक प्रमाणीकरण reverse proxy उनके सामने SSO कर सकता है, [गेटवे ऑफ़लोडिंग](../गेटवे-ऑफ़लोडिंग/) का एक रूप।

## ज्ञात उपयोग

- माइक्रोसॉफ़्ट Entra ID, ओक्टा, गूगल Workspace, और पिंग Identity कार्यबल के applications के लिए SAML और OIDC पर SSO देते हैं।
- कीक्लोक OIDC और SAML का समर्थन करने वाला एक व्यापक रूप से उपयोग किया open-source identity provider है।
- केर्बेरोस, Active Directory द्वारा उपयोग किया, Windows domain उपयोगकर्ताओं को browser redirects के बिना file shares और intranet सर्विसों तक SSO देता है।
- विश्वविद्यालय संस्थानों में SSO के लिए Shibboleth और InCommon और eduGAIN जैसे federations उपयोग करते हैं।
- सेंट्रल Authentication Service (CAS) protocol, जो Yale University में उत्पन्न हुआ, दशकों से उच्च शिक्षा में वेब SSO देता आया है।

## संबंधित पैटर्न

- [फ़ेडरेटेड आइडेंटिटी](../फ़ेडरेटेड-आइडेंटिटी/): एक बाहरी IdP के assertions पर भरोसा करना, SSO का सामान्य आधार।
- [डेलिगेटेड ऑथराइज़ेशन](../डेलिगेटेड-ऑथराइज़ेशन/): OAuth 2.0 एक उपयोगकर्ता की ओर से API पहुँच देता है; OIDC इसके ऊपर पहचान जोड़ता है।
- [एक्सेस टोकन](../एक्सेस-टोकन/): प्रमाणित पहचान को किनारे से downstream सर्विसों तक ले जाता है।
- [मल्टी-फ़ैक्टर ऑथेंटिकेशन](../मल्टी-फ़ैक्टर-ऑथेंटिकेशन/): हर application के लिए, IdP पर एक बार लागू।
- [मनोवैज्ञानिक स्वीकार्यता](../मनोवैज्ञानिक-स्वीकार्यता/): SSO password थकान घटाता है, एक पाठ्यपुस्तक उपयोगिता विफलता।
- [ज़ीरो ट्रस्ट आर्किटेक्चर](../ज़ीरो-ट्रस्ट-आर्किटेक्चर/): IdP की मज़बूत पहचान को प्रति-अनुरोध निर्णयों के एक मुख्य इनपुट के रूप में उपयोग करता है।
- [सर्वर सेशन स्टेट](../सर्वर-सेशन-स्टेट/): SSO के बाद हर application द्वारा बनाया स्थानीय session।
- [गेटवे ऑफ़लोडिंग](../गेटवे-ऑफ़लोडिंग/): एक प्रमाणीकरण proxy उन applications में SSO जोड़ सकता है जिनमें यह नहीं है।

## संदर्भ और आगे पढ़ने के लिए

- Nat Sakimura, John Bradley, Michael B. Jones, Breno de Medeiros, और Chuck Mortimore, *OpenID Connect Core 1.0*, OpenID Foundation, 2014। <https://openid.net/specs/openid-connect-core-1_0.html>
- OpenID Foundation, *OpenID Connect Discovery 1.0*। <https://openid.net/specs/openid-connect-discovery-1_0.html>
- OpenID Foundation, *OpenID Connect Back-Channel Logout 1.0*। <https://openid.net/specs/openid-connect-backchannel-1_0.html>
- Dick Hardt (संपादक), *The OAuth 2.0 Authorization Framework*, RFC 6749, IETF, 2012। <https://www.rfc-editor.org/rfc/rfc6749>
- Nat Sakimura, John Bradley, और Naveen Agarwal, *Proof Key for Code Exchange by OAuth Public Clients*, RFC 7636, IETF, 2015। <https://www.rfc-editor.org/rfc/rfc7636>
- Torsten Lodderstedt, John Bradley, Andrey Labunets, और Daniel Fett, *Best Current Practice for OAuth 2.0 Security*, RFC 9700, IETF, 2025। <https://www.rfc-editor.org/rfc/rfc9700>
- OASIS, *Assertions and Protocols for the OASIS Security Assertion Markup Language (SAML) V2.0*, 2005। <https://docs.oasis-open.org/security/saml/v2.0/saml-core-2.0-os.pdf>
- Clifford Neuman, Tom Yu, Sam Hartman, और Kenneth Raeburn, *The Kerberos Network Authentication Service (V5)*, RFC 4120, IETF, 2005। <https://www.rfc-editor.org/rfc/rfc4120>
- NIST, *Digital Identity Guidelines: Federation and Assertions*, Special Publication 800-63C। <https://pages.nist.gov/800-63-4/sp800-63c.html>
- Microsoft, “What is single sign-on in Microsoft Entra ID?”, Microsoft Learn। <https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/what-is-single-sign-on>
- Wikipedia, “Single sign-on”। <https://en.wikipedia.org/wiki/Single_sign-on>
