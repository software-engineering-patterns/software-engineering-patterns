---
title: फ़ेडरेटेड आइडेंटिटी
slug: फ़ेडरेटेड-आइडेंटिटी
category: cloud
kind: pattern
summary: उपयोगकर्ता प्रमाणीकरण को विश्वसनीय बाहरी पहचान प्रदाताओं को सौंपें और उनके जारी हस्ताक्षरित claims स्वीकार करें, हर application में credentials संग्रहित और जाँचने के बजाय।
aliases:
  - संघीय पहचान
  - फ़ेडरेटेड आइडेंटिटी
  - पहचान संघ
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
  - सिंगल-साइन-ऑन
  - डेलिगेटेड-ऑथराइज़ेशन
  - एक्सेस-टोकन
  - गेटकीपर
  - ज़ीरो-ट्रस्ट-आर्किटेक्चर
  - मल्टी-फ़ैक्टर-ऑथेंटिकेशन
  - रोल-आधारित-एक्सेस-कंट्रोल
  - एट्रिब्यूट-आधारित-एक्सेस-कंट्रोल
---
# फ़ेडरेटेड आइडेंटिटी

## सारांश

संघीय पहचान के साथ, एक application अपने passwords नहीं रखता। यह उपयोगकर्ताओं को एक पहचान प्रदाता पर redirect करता है जिस पर application भरोसा करता है, जैसे एक कॉर्पोरेट directory, एक ग्राहक पहचान सर्विस, या एक social login, और वापस आए हस्ताक्षरित token को इस प्रमाण के रूप में स्वीकार करता है कि उपयोगकर्ता कौन है। कई संगठनों के प्रदाताओं पर एक साथ भरोसा किया जा सकता है, इसलिए एक साझेदार के कर्मचारी अपने कंपनी खातों से sign in करते हैं।

## अन्य नाम

पहचान संघ (identity federation), claims-आधारित प्रमाणीकरण (claims-based authentication), बाहरी पहचान प्रदाता (external identity provider)। उपयोगकर्ता-सामने परिणाम को अक्सर [सिंगल साइन-ऑन](../सिंगल-साइन-ऑन/) कहा जाता है।

## उद्देश्य

प्रमाणीकरण को application से अलग करें, ताकि उपयोगकर्ता उनके लिए ज़िम्मेदार एक संगठन द्वारा प्रबंधित credentials का एक समूह रखें, applications हर उपयोगकर्ता के बारे में सत्यापन योग्य claims प्राप्त करें, और खाते कॉपी किए बिना संगठनात्मक सीमाओं के पार पहुँच दी जा सके।

## समस्या

एक कंपनी मध्यम आकार के निर्माताओं को एक procurement application बेचती है। पहले वर्ज़न में, हर ग्राहक के उपयोगकर्ताओं को application की अपनी उपयोगकर्ता table में एक खाता मिलता है, एक password के साथ जिसे application hash और संग्रहित करता है।

ग्राहक शिकायत करने लगते हैं। उनके IT विभाग चाहते हैं कि कर्मचारी अपने मौजूदा कॉर्पोरेट खाते उन्हीं multi-factor प्रमाणीकरण नीतियों के साथ उपयोग करें जो वे हर जगह लागू करते हैं। जब एक कर्मचारी एक ग्राहक को छोड़ता है, तो उसका procurement खाता तब तक सक्रिय रहता है जब तक किसी को उसे हटाना याद न आए, जो एक मामले में चार महीने बाद था, पूर्व कर्मचारी द्वारा एक ऑर्डर देने के बाद। उपयोगकर्ता एक और password भूलते हैं, और support desk अपना एक चौथाई समय resets पर बिताता है। इस बीच, विक्रेता की सुरक्षा टीम जानती है कि password table सिस्टम का सबसे आकर्षक लक्ष्य है और credential-stuffing बचावों, breach पहचान, और खाता पुनर्प्राप्ति के साथ बने रहना एक पूर्णकालिक काम है जिसका procurement से कोई लेना-देना नहीं।

एक बड़ा ग्राहक अनुबंध में एक आवश्यकता जोड़ता है: “प्रमाणीकरण हमारे पहचान प्रदाता के विरुद्ध होना चाहिए।” एक दूसरा ग्राहक एक अलग प्रदाता उपयोग करता है। एक तीसरा एक छोटी कंपनी है जिसके पास कोई directory ही नहीं।

## संदर्भ और प्रभावी कारक

- **credential स्वामित्व।** जो संगठन एक उपयोगकर्ता को नियुक्त करता है वह उस उपयोगकर्ता के credentials बनाने, सुरक्षित रखने, और रद्द करने की सबसे अच्छी स्थिति में है।
- **सुरक्षा बोझ।** passwords संग्रहित करने का मतलब hashing, breach प्रतिक्रिया, lockout, पुनर्प्राप्ति, और MFA का मालिक होना है, जिन सबको ग़लत करना आसान है।
- **जीवनचक्र।** पहुँच रोज़गार समाप्त होने पर समाप्त होनी चाहिए, हर application में एक अलग सफ़ाई के बिना।
- **कई विश्वास क्षेत्र।** बिज़नेस ग्राहकों, साझेदारों, और उपभोक्ताओं के हर एक के अलग प्रदाता हैं।
- **उपयोगकर्ता अनुभव।** लोग कई applications के लिए एक sign-in की अपेक्षा करते हैं, प्रति application एक password नहीं।
- **निर्भरता।** एक बाहरी प्रदाता पर निर्भर रहना उसकी उपलब्धता और सटीकता को आपकी का हिस्सा बनाता है।
- **मानक।** SAML 2.0 और OpenID Connect जैसे protocols परिपक्व हैं, लेकिन सूक्ष्म हैं; छोटी सत्यापन ग़लतियाँ गंभीर कमज़ोरियों की ओर ले जाती हैं।

## समाधान

application (relying party) और एक या अधिक [identity providers](https://en.wikipedia.org/wiki/Identity_provider) के बीच एक विश्वास संबंध स्थापित करें। जब एक उपयोगकर्ता आता है, तो application browser को सही प्रदाता पर redirect करता है। प्रदाता उपयोगकर्ता को जैसे ठीक समझे प्रमाणित करता है (password, passkey, MFA, smart card) और claims वाले एक हस्ताक्षरित सुरक्षा token के साथ वापस redirect करता है: एक subject पहचानकर्ता, जारीकर्ता, audience, एक समाप्ति, और email, नाम, या group सदस्यताओं जैसी विशेषताएँ। application token को मान्य करता है और अपना session बनाता है। यह [claims-based identity](https://en.wikipedia.org/wiki/Claims-based_identity) है: application उस जारीकर्ता के कथनों पर भरोसा करता है जिस पर उसने भरोसा करना चुना है।

प्रतिभागी हैं:

- **उपयोगकर्ता और user agent**: व्यक्ति और उसका browser या app, जो पक्षों के बीच redirects ढोता है।
- **Relying party**: आपका application। यह कभी उपयोगकर्ता का password नहीं देखता। यह tokens मान्य करता है और claims को स्थानीय उपयोगकर्ताओं और अनुमतियों पर map करता है।
- **पहचान प्रदाता (IdP)**: [OpenID Connect](https://en.wikipedia.org/wiki/OpenID_Connect) या [SAML](https://en.wikipedia.org/wiki/Security_Assertion_Markup_Language) उपयोग करके उपयोगकर्ताओं को प्रमाणित करता है और हस्ताक्षरित tokens जारी करता है।
- **संघ hub या broker** (वैकल्पिक): एक सर्विस जो कई IdPs पर भरोसा करती है और आपके applications को एक प्रस्तुत करती है, ताकि हर application एक बार एकीकृत हो। वाणिज्यिक पहचान प्लेटफ़ॉर्म और Microsoft Entra ID अक्सर यह भूमिका निभाते हैं।
- **Home realm discovery**: वह लॉजिक जो तय करता है कि एक उपयोगकर्ता किस IdP का है, आमतौर पर email domain, tenant के subdomain, या एक स्पष्ट चुनाव से।
- **विश्वास कॉन्फ़िगरेशन**: जारीकर्ता पहचानकर्ता, हस्ताक्षर keys (अक्सर प्रदाता के प्रकाशित key set से लाई गईं), client पंजीकरण, और redirect URIs।

संघ उत्तर देता है कि *उपयोगकर्ता कौन है*। यह स्वयं तय नहीं करता कि *उपयोगकर्ता क्या कर सकता है*। वह प्राधिकरण है, जिसे claims को input के रूप में उपयोग करके [रोल-आधारित एक्सेस कंट्रोल](../रोल-आधारित-एक्सेस-कंट्रोल/) या [एट्रिब्यूट-आधारित एक्सेस कंट्रोल](../एट्रिब्यूट-आधारित-एक्सेस-कंट्रोल/) संभालते हैं। यह [डेलिगेटेड ऑथराइज़ेशन](../डेलिगेटेड-ऑथराइज़ेशन/) (OAuth 2.0) से भी अलग है, जहाँ एक उपयोगकर्ता एक application को अपनी ओर से एक API कॉल करने देता है और परिणाम उस API के लिए एक [एक्सेस टोकन](../एक्सेस-टोकन/) है, application के लिए पहचान का प्रमाण नहीं। OpenID Connect पहचान परत को OAuth 2.0 के ऊपर बनाता है, इसीलिए दोनों अक्सर भ्रमित होते हैं।

## संरचना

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

browser उपयोगकर्ता को application और प्रदाता के बीच ढोता है, लेकिन token स्वयं एक सीधी server-to-server कॉल पर वापस आता है, इसलिए यह कभी browser के address bar से नहीं गुज़रता। application session बनाने से पहले हर उस claim को मान्य करता है जिस पर वह निर्भर है। हर ग्राहक संगठन का अपना प्रदाता हो सकता है; home realm discovery शुरुआत में सही वाला चुनता है।

## उदाहरण

नीचे का relying party कई OpenID Connect प्रदाताओं का समर्थन करता है, प्रति ग्राहक संगठन एक, और PKCE (Proof Key for Code Exchange) के साथ authorization code flow उपयोग करता है। token हस्ताक्षर जाँच व्यापक रूप से उपयोग की जाने वाली `jose` library उपयोग करती है, क्योंकि हाथ से बनाया JSON Web Token सत्यापन कमज़ोरियों का एक क्लासिक स्रोत है।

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

यहाँ बताया है कि एक web handler इसे कैसे उपयोग करेगा। स्थानीय खाता issuer और subject जोड़ी पर keyed है, email पते पर नहीं।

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

procurement application अब एक भी password संग्रहित नहीं करता। जब एक ग्राहक अपनी directory में एक पूर्व कर्मचारी को अक्षम करता है, तो वह व्यक्ति अब procurement app में नया session शुरू नहीं कर सकता। मौजूदा sessions को फिर भी एक जीवनकाल सीमा चाहिए, जिसे नीचे की टिप्पणियाँ संबोधित करती हैं।

## कब उपयोग करें

- आपके उपयोगकर्ताओं के पास पहले से उनके संगठन के साथ खाते हैं: एक नियोक्ता, एक विद्यालय, एक सरकार, या एक व्यापक रूप से उपयोग होने वाला उपभोक्ता प्रदाता।
- आप उन व्यवसायों को बेचते हैं जो अपने पहचान प्रदाता और MFA नीतियाँ आवश्यक करते हैं।
- आपके अपने कई applications को एक sign-in साझा करना चाहिए।
- दूसरे संगठनों के साझेदारों या ठेकेदारों को आपके उनके खाते बनाए और प्रबंधित किए बिना पहुँच चाहिए।
- आप passwords संग्रहित करना बंद करना और credential सुरक्षा एक विशेषज्ञ प्रदाता को सौंपना चाहते हैं।
- जब उपयोगकर्ता का गृह संगठन उसे हटाए तो पहुँच तुरंत समाप्त होनी चाहिए।

## कब उपयोग न करें

- आपकी अपनी सर्विसों के बीच मशीन-से-मशीन कॉलें। उपयोगकर्ता संघ के बजाय workload पहचान, [म्यूचुअल TLS](../म्यूचुअल-tls/), या client credentials उपयोग करें।
- उपयोगकर्ताओं के पास कोई मौजूदा प्रदाता नहीं और वे एक नहीं बनाएँगे, और आपके दर्शक social logins अस्वीकार करते हैं। एक स्थानीय खाता सिस्टम (या आपके द्वारा संचालित एक hosted पहचान सर्विस) सरल हो सकता है।
- आपको प्राधिकरण निर्णय चाहिए, प्रमाणीकरण नहीं। संघ आपको बताता है कि कोई कौन है; यह आपके अनुमति मॉडल को नहीं बदलता।
- application को पूरी तरह offline या एक अलग नेटवर्क में काम करना होगा जो किसी प्रदाता तक नहीं पहुँच सकता।
- नियम एक विशेष आबादी के प्रमाणीकरण के लिए एक तृतीय पक्ष पर भरोसा करना मना करते हैं। अपना प्रदाता चलाएँ और आंतरिक रूप से संघ करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| application में कोई password भंडारण नहीं | बाहरी प्रदाता आपकी उपलब्धता और हमले की सतह का हिस्सा बनता है |
| उपयोगकर्ता अपने पहले से मौजूद खातों से sign in करते हैं, अक्सर SSO के साथ | protocol विवरण सूक्ष्म हैं; सत्यापन ग़लतियाँ गंभीर हैं |
| गृह संगठन MFA, lockout, और deprovisioning नियंत्रित करता है | claims और प्रारूप प्रदाताओं में भिन्न हैं और mapping चाहिए |
| खाते कॉपी किए बिना cross-संगठन पहुँच | समस्या निवारण संगठनात्मक सीमाएँ पार करता है |
| प्रदाता पर sign-ins का केंद्रीकृत audit | मौजूदा sessions और tokens के लिए रद्दीकरण तत्काल नहीं |
| व्यापक समर्थन वाले मानक protocols (OIDC, SAML) | हर नए संघीय ग्राहक को जोड़ने में कॉन्फ़िगरेशन काम लगता है |

केंद्रीय तनाव विश्वास सौंपने और नियंत्रण रखने के बीच है। आप प्रमाणीकरण के सबसे कठिन हिस्से उन पक्षों को सौंपते हैं जो उन्हें करने की बेहतर स्थिति में हैं, और बदले में आप उन पक्षों के उपलब्ध और सही होने पर निर्भर होते हैं, और आपको उनकी भेजी हर चीज़ को ठीक-ठीक मान्य करना होगा। विश्वास को स्पष्ट और संकीर्ण रखें: प्रति tenant जारीकर्ताओं की एक कॉन्फ़िगर सूची, सख़्त token सत्यापन, छोटे स्थानीय sessions, और प्राधिकरण निर्णय जो आपके अपने कोड में रहें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **उपयोगकर्ताओं को issuer और subject से key करें।** email पते बदलते हैं और फिर उपयोग हो सकते हैं; `(iss, sub)` जोड़ी स्थिर पहचानकर्ता है। कुछ प्रदाता एक अलग अपरिवर्तनीय object id claim भी जारी करते हैं।
- **सब कुछ मान्य करें।** हस्ताक्षर, `iss`, `aud`, `exp`, `nonce`, और `state` parameter जाँचें। प्रति tenant अपेक्षित जारीकर्ता को pin करें ताकि ग्राहक A के प्रदाता का एक token ग्राहक B में किसी उपयोगकर्ता को sign in न कर सके।
- **PKCE के साथ authorization code flow उपयोग करें।** OAuth 2.0 Security Best Current Practice (RFC 9700) PKCE की सिफ़ारिश करता है और implicit flow के विरुद्ध सलाह देता है।
- **बहु-tenant जारीकर्ताओं पर नज़र रखें।** कुछ प्रदाता कई संगठनों के लिए एक endpoint उपयोग करते हैं और संगठन को एक claim में रखते हैं। उस claim को अपेक्षित tenant के विरुद्ध मान्य करें।
- **session जीवनकाल सीमित करें।** संघ नए sign-ins नियंत्रित करता है; आपकी अपनी session cookie मौजूदा को नियंत्रित करती है। मामूली जीवनकाल उपयोग करें, संवेदनशील कार्यों के लिए फिर से प्रमाणित करें, और प्रदाता logout या back-channel logout सूचनाओं पर विचार करें।
- **claims जानबूझकर map करें।** प्रदाता groups को स्पष्ट, प्रति-tenant mapping के ज़रिए अपनी भूमिकाओं में अनुवाद करें। किसी मनमाने प्रदाता के `role` claim पर कभी administrator अनुदान के रूप में भरोसा न करें।
- **प्रदाता outages की योजना बनाएँ।** जब एक tenant का प्रदाता बंद हो तो एक स्पष्ट संदेश दिखाएँ। एक स्थानीय password fallback से बचें जो चुपचाप वह सब फिर लाता है जो आपने हटाया।
- **provision और deprovision करें।** पहले sign-in पर just-in-time खाता निर्माण सरल है। डेटा और licenses को समय पर हटाने के लिए, ग्राहक की directory से SCIM (System for Cross-domain Identity Management) provisioning जोड़ें।

## ज्ञात उपयोग

- माइक्रोसॉफ़्ट Entra ID बाहरी SAML और WS-Federation प्रदाताओं के साथ संघ करता है, और Entra External ID B2B सहयोग का समर्थन करता है जहाँ अतिथि उपयोगकर्ता अपने गृह खातों से sign in करते हैं।
- “गूगल से sign in करें”, “ऐपल से sign in करें”, और समान उपभोक्ता logins OpenID Connect या OIDC-जैसे संघ हैं।
- ओक्टा, Auth0, Ping Identity, और Keycloak पहचान प्रदाताओं के रूप में और कई upstream प्रदाताओं के लिए संघ brokers के रूप में कार्य करते हैं।
- शोध और शिक्षा नेटवर्क SAML संघ (उदाहरण के लिए, eduGAIN) उपयोग करते हैं ताकि छात्र और कर्मचारी अपने गृह खातों से संस्थानों के पार सर्विसों में sign in करें।
- एडब्ल्यूएस IAM AWS console और APIs तक संघीय पहुँच के लिए SAML 2.0 और OpenID Connect पहचान प्रदाताओं का समर्थन करता है।

## संबंधित पैटर्न

- [सिंगल साइन-ऑन](../सिंगल-साइन-ऑन/): वह उपयोगकर्ता अनुभव जो संघ आमतौर पर applications के पार देता है।
- [डेलिगेटेड ऑथराइज़ेशन](../डेलिगेटेड-ऑथराइज़ेशन/): OAuth 2.0 एक application को एक उपयोगकर्ता की ओर से एक API तक पहुँच देता है; संघ स्वयं application को पहचान सिद्ध करता है।
- [एक्सेस टोकन](../एक्सेस-टोकन/): वह credential जो APIs एक उपयोगकर्ता के प्रमाणित होने के बाद प्राप्त करते हैं, अक्सर उसी प्रदाता द्वारा जारी।
- [गेटकीपर](../गेटकीपर/): एक सामने का component जो requests के application तक पहुँचने से पहले संघीय प्रमाणीकरण लागू कर सकता है।
- [ज़ीरो ट्रस्ट आर्किटेक्चर](../ज़ीरो-ट्रस्ट-आर्किटेक्चर/): हर पहुँच निर्णय के लिए मज़बूत, केंद्रीकृत पहचान पर निर्भर है।
- [मल्टी-फ़ैक्टर ऑथेंटिकेशन](../मल्टी-फ़ैक्टर-ऑथेंटिकेशन/): आमतौर पर पहचान प्रदाता द्वारा लागू, जो संघ करने का एक कारण है।
- [रोल-आधारित एक्सेस कंट्रोल](../रोल-आधारित-एक्सेस-कंट्रोल/) और [एट्रिब्यूट-आधारित एक्सेस कंट्रोल](../एट्रिब्यूट-आधारित-एक्सेस-कंट्रोल/): प्राधिकरण मॉडल जो संघीय claims उपभोग करते हैं।
- [वैले की](../वैले-की/): एक संसाधन तक संकीर्ण दायरे की, सीधी पहुँच देता है, यह सिद्ध करने से एक अलग समस्या कि उपयोगकर्ता कौन है।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Federated Identity pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/federated-identity>
- Nat Sakimura, John Bradley, Michael B. Jones, Breno de Medeiros, और Chuck Mortimore, “OpenID Connect Core 1.0”, OpenID Foundation। <https://openid.net/specs/openid-connect-core-1_0.html>
- OASIS, “Assertions and Protocols for the OASIS Security Assertion Markup Language (SAML) V2.0”, 2005। <https://docs.oasis-open.org/security/saml/v2.0/saml-core-2.0-os.pdf>
- Dick Hardt (संपादक), “The OAuth 2.0 Authorization Framework”, RFC 6749, IETF, 2012। <https://www.rfc-editor.org/rfc/rfc6749>
- Nat Sakimura, John Bradley, और Naveen Agarwal, “Proof Key for Code Exchange by OAuth Public Clients”, RFC 7636, IETF, 2015। <https://www.rfc-editor.org/rfc/rfc7636>
- Michael B. Jones, John Bradley, और Nat Sakimura, “JSON Web Token (JWT)”, RFC 7519, IETF, 2015। <https://www.rfc-editor.org/rfc/rfc7519>
- Torsten Lodderstedt, John Bradley, Andrey Labunets, और Daniel Fett, “Best Current Practice for OAuth 2.0 Security”, RFC 9700, IETF, 2025। <https://www.rfc-editor.org/rfc/rfc9700>
- Vittorio Bertocci, *Modern Authentication with Azure Active Directory for Web Applications*, Microsoft Press, 2015।
- Microsoft, “B2B collaboration overview”, Microsoft Entra External ID दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/entra/external-id/what-is-b2b>
- Wikipedia, “Federated identity”। <https://en.wikipedia.org/wiki/Federated_identity>
