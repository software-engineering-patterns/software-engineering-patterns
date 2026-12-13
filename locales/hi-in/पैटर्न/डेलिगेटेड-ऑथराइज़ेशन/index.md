---
title: डेलिगेटेड ऑथराइज़ेशन
slug: डेलिगेटेड-ऑथराइज़ेशन
category: security
kind: pattern
summary: एक उपयोगकर्ता को एक third-party application को अपना password सौंपे बिना किसी दूसरी सर्विस पर अपने संसाधनों तक सीमित, रद्द करने योग्य पहुँच देने दें।
aliases:
  - प्रत्यायोजित प्राधिकरण
  - डेलिगेटेड ऑथराइज़ेशन
  - ओऑथ-शैली प्रत्यायोजन
  - Delegated Authorization
  - OAuth-style delegation
  - Authorization delegation
tags:
  - authorization
  - oauth
  - api-security
  - identity
related:
  - एक्सेस-टोकन
  - फ़ेडरेटेड-आइडेंटिटी
  - सिंगल-साइन-ऑन
  - वैले-की
  - न्यूनतम-विशेषाधिकार-का-सिद्धांत
  - api-की
  - पॉलिसी-एन्फ़ोर्समेंट-पॉइंट
  - कैपेबिलिटी-आधारित-सुरक्षा
---
# डेलिगेटेड ऑथराइज़ेशन

## सारांश

Delegated authorization एक संसाधन स्वामी (आमतौर पर एक व्यक्ति) को एक client application को एक resource server पर अपनी ओर से कार्य करने देता है, एक सीमित दायरे में और एक सीमित समय के लिए, बिना client के कभी स्वामी के credentials देखे। एक समर्पित authorization server स्वामी से सहमति माँगता है और फिर client को एक token जारी करता है जो encode करता है कि क्या दिया गया। OAuth 2.0 इस पैटर्न का प्रमुख मानक है।

## अन्य नाम

ओऑथ-शैली प्रत्यायोजन (OAuth-style delegation), प्राधिकरण प्रत्यायोजन (authorization delegation)। लोग अक्सर पैटर्न से आशय होने पर “OAuth” कहते हैं, और इसके ऊपर बनी प्रमाणीकरण परत (OpenID Connect) से आशय होने पर “Sign in with X” कहते हैं, जो एक अलग चिंता है।

## उद्देश्य

एक पक्ष को एक दूसरे पक्ष को एक तीसरी सर्विस पर अपने अधिकारों का एक संकीर्ण, स्पष्ट, रद्द करने योग्य उपसमूह देने दें, देने वाले पक्ष के credentials को निजी रखते हुए और resource server को इस पर नियंत्रण में रखते हुए कि हर अनुदान क्या अनुमति देता है।

## समस्या

आप एक bookkeeping app चलाते हैं। आपके उपयोगकर्ता चाहते हैं कि यह हर रात उनके बैंक से स्वचालित रूप से लेनदेन import करे। प्रत्यायोजन मानकों के अस्तित्व से पहले, स्पष्ट तरीक़ा password anti-pattern था: उपयोगकर्ता से उनका online banking username और password माँगें, उन्हें संग्रहीत करें, और डेटा scrape करने के लिए उपयोगकर्ता के रूप में log in करें।

देखें वह क्या देता है। आपका app अब वह सब कर सकता है जो उपयोगकर्ता कर सकता है: पैसा चलाना, डाक पता बदलना, खाता बंद करना। बैंक आपके app के अनुरोधों को उपयोगकर्ता के अनुरोधों से अलग नहीं कर सकता, इसलिए यह उन्हें सीमित, अलग से audit, या उपयोगकर्ता से password बदलवाए बिना आपके app को बंद नहीं कर सकता (जो हर उस दूसरे app को भी तोड़ता है जिसे उन्होंने यह दिया)। अगर आपका डेटाबेस लीक होता है, तो attacker को बैंक passwords मिलते हैं। अगर बैंक [मल्टी-फ़ैक्टर ऑथेंटिकेशन](../मल्टी-फ़ैक्टर-ऑथेंटिकेशन/) चालू करता है, तो आपका रात्रि import टूट जाता है। और उपयोगकर्ता को third-party websites में अपना बैंक password टाइप करने का प्रशिक्षण मिल गया है, जो ठीक वही है जो phishers चाहते हैं।

उपयोगकर्ता वास्तव में जो कहना चाहता है वह है: “यह app मेरे लेनदेन पढ़ सकता है, और कुछ नहीं, जब तक मैं अपना मन न बदलूँ।” एक password के साथ यह कहने का कोई तरीक़ा नहीं।

## संदर्भ और प्रभावी कारक

- **न्यूनतम विशेषाधिकार।** client को स्वामी के अधिकारों का एक छोटा टुकड़ा चाहिए, इसलिए इसे केवल वह टुकड़ा रखना चाहिए ([न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/) देखें)।
- **credential गोपनीयता।** स्वामी का password केवल उस सर्विस पर दर्ज किया जाना चाहिए जिसने इसे जारी किया। हर अतिरिक्त पक्ष जो इसे देखता है एक और जगह है जहाँ यह लीक हो सकता है।
- **निरस्तीकरण।** स्वामी को दूसरों को प्रभावित किए बिना या अपना password बदले बिना एक client को काटने में सक्षम होना चाहिए।
- **श्रेय।** resource server जानना चाहता है कि किस client ने किसकी ओर से एक अनुरोध किया, ताकि यह दर-सीमा, audit, और ग़लत व्यवहार करने वाले clients को रोक सके।
- **उपयोगिता।** सहमति screens समझने योग्य होनी चाहिए, अन्यथा उपयोगकर्ता किसी भी चीज़ पर “Allow” click करेंगे।
- **कई client प्रकार।** server-side वेब apps, single-page apps, mobile apps, command-line उपकरण, और बिना keyboard वाले devices सभी को एक प्रवाह चाहिए जिसे वे सुरक्षित रूप से पूरा कर सकें।
- **token चोरी।** जो भी password को बदलता है वह चुराने लायक नई चीज़ बन जाता है।

## समाधान

देने के कार्य को उपयोग के कार्य से अलग करें। एक **authorization server** प्रस्तुत करें जो संसाधन स्वामी को प्रमाणित करता है, उन्हें दिखाता है कि client क्या माँग रहा है, उनकी सहमति दर्ज करता है, और tokens जारी करता है। client कभी स्वामी का password नहीं संभालता। यह स्वामी को authorization server पर redirect करता है, एक अल्पकालिक **authorization code** वापस प्राप्त करता है, और उस code (साथ में प्रमाण कि यह वही client है जिसने प्रवाह शुरू किया) को एक **[एक्सेस टोकन](../एक्सेस-टोकन/)** के लिए बदलता है। token **scopes** (अनुमति के नामित टुकड़े जैसे `transactions:read`), एक **audience** (यह किस resource server के लिए अच्छा है), और एक **समाप्ति** से सीमित है। एक दीर्घकालिक **refresh token** client को स्वामी को फिर से परेशान किए बिना नए access tokens पाने दे सकता है, जब तक स्वामी अनुदान रद्द न करे।

प्रतिभागी, [OAuth 2.0](https://en.wikipedia.org/wiki/OAuth) (RFC 6749) की शब्दावली का उपयोग करते हुए:

- **संसाधन स्वामी**: वह उपयोगकर्ता जो डेटा का स्वामी है और उस तक पहुँच दे सकता है।
- **Client**: पहुँच का अनुरोध करने वाला third-party application।
- **Authorization server**: स्वामी को प्रमाणित करता है, सहमति प्राप्त करता है, और tokens जारी करता है।
- **Resource server**: संरक्षित डेटा रखने वाली API; यह tokens सत्यापित करती है और scopes लागू करती है।
- **अनुदान**: दर्ज निर्णय “स्वामी O client C को scopes S की अनुमति देता है”, जिससे tokens निकाले जाते हैं और जिसे निरस्तीकरण हटाता है।

मुख्य गुण यह है कि प्राधिकार स्वामी से, एक स्पष्ट अनुदान के ज़रिए, एक token में बहता है जो स्वामी से कम प्राधिकार रखता है। resource server को कभी client की बात पर भरोसा नहीं करना पड़ता; यह authorization server द्वारा बनाए tokens पर भरोसा करता है।

## संरचना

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

browser स्वामी को authorization server तक और वापस ले जाता है, इसलिए स्वामी अपना password केवल वहीं टाइप करता है। `state` parameter callback को उस session से बाँधता है जिसने इसे शुरू किया, जो cross-site request forgery को रोकता है। Proof Key for Code Exchange (PKCE, RFC 7636) एक चुराए authorization code को मेल खाते `code_verifier` के बिना बेकार बनाता है। token विनिमय एक पिछले चैनल पर होता है, और resource server हर अनुरोध को अकेले token पर तय करता है।

## उदाहरण

यहाँ bookkeeping app के लिए client पक्ष है: PKCE के साथ authorization code प्रवाह शुरू करें, callback संभालें, और बैंक की API बुलाने से पहले tokens refresh करें। यह केवल आधुनिक Node.js और browsers में उपलब्ध Web Crypto और `fetch` APIs उपयोग करता है।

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

और उपयोग, bookkeeping app के routes और रात्रि job के अंदर:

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

बैंक की तरफ़, resource server हर अनुरोध जाँचता है: token का signature या introspection परिणाम, कि इसकी audience यह API है, कि यह समाप्त नहीं हुआ, और कि यह इस endpoint के लिए `transactions:read` रखता है। इस token के साथ `POST /transfers` का एक अनुरोध `403` के साथ विफल होता है क्योंकि अनुदान में कभी वह scope शामिल नहीं था, जो पूरा मुद्दा है।

## कब उपयोग करें

- एक third-party या first-party client को एक उपयोगकर्ता की ओर से एक API बुलानी है, और आप नहीं चाहते कि वह client उपयोगकर्ता के credentials संभाले।
- आप एकीकरणों (accounting, calendars, code hosting, भुगतान) के एक पारिस्थितिकी तंत्र वाला एक platform चलाते हैं और आपको प्रति-एकीकरण सहमति, निरस्तीकरण, और auditing चाहिए।
- उपयोगकर्ताओं को देखने और रद्द करने में सक्षम होना चाहिए कि कौन से applications उनके डेटा तक पहुँच सकते हैं।
- mobile, single-page, या command-line apps को API पहुँच चाहिए और वे एक दीर्घकालिक secret को सुरक्षित रूप से नहीं रख सकते।
- एक सर्विस को एक उपयोगकर्ता की ओर से कम अधिकारों के साथ एक दूसरी सर्विस बुलानी है, मूल token आगे भेजने के बजाय token exchange (RFC 8693) का उपयोग करते हुए।

## कब उपयोग न करें

- आपका अपना server-side कोड अपनी पहचान के साथ और बिना किसी उपयोगकर्ता के अपने डेटाबेस या आंतरिक सर्विस को बुलाता है। एक सर्विस पहचान, [म्यूचुअल TLS](../म्यूचुअल-tls/), या workload credentials सरल हैं।
- आपको जानना है कि उपयोगकर्ता कौन है, न कि एक client क्या कर सकता है। OpenID Connect, [फ़ेडरेटेड आइडेंटिटी](../फ़ेडरेटेड-आइडेंटिटी/), या [सिंगल साइन-ऑन](../सिंगल-साइन-ऑन/) जैसा एक प्रमाणीकरण protocol उपयोग करें; अकेला एक access token आपके app में login का प्रमाण नहीं।
- “client” उसी व्यक्ति के स्वामित्व वाली एक एक-बार की script है जो डेटा का स्वामी है। संकीर्ण scopes वाली एक व्यक्तिगत [API की](../api-की/) पर्याप्त हो सकती है।
- आपको एक link रखने वाले किसी के भी साथ एक छोटे समय के लिए एक विशिष्ट object साझा करना है। एक हस्ताक्षरित URL ([वैले की](../वैले-की/)) छोटा है और उसे कोई सहमति screen नहीं चाहिए।
- इस बारे में सूक्ष्म नियम कि एक उपयोगकर्ता कौन से records देख सकता है। प्रत्यायोजन तय करता है कि client उपयोगकर्ता के लिए क्या कर सकता है; आपको अभी भी यह तय करने के लिए [रोल-आधारित एक्सेस कंट्रोल](../रोल-आधारित-एक्सेस-कंट्रोल/), [एट्रिब्यूट-आधारित एक्सेस कंट्रोल](../एट्रिब्यूट-आधारित-एक्सेस-कंट्रोल/), या [रिलेशनशिप-आधारित एक्सेस कंट्रोल](../रिलेशनशिप-आधारित-एक्सेस-कंट्रोल/) चाहिए कि उपयोगकर्ता क्या कर सकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| clients कभी स्वामी का password नहीं देखते | कई चलते हिस्से: authorization server, redirects, token भंडारण, refresh |
| पहुँच scope, audience, और जीवनकाल से सीमित है | scopes मोटे हैं; उन्हें अच्छी तरह डिज़ाइन करना कठिन है और बाद में बदलना और कठिन |
| प्रति-client निरस्तीकरण और auditing | bearer tokens अपने जीवनकाल के दौरान उन्हें चुराने वाले के लिए passwords जितने अच्छे हैं |
| संगठनों और client प्रकारों में काम करता है | redirect-आधारित प्रवाह ग़लत कॉन्फ़िगर करने में आसान हैं (open redirects, अनुपस्थित `state`, wildcard redirect URIs) |
| मानकीकृत, परिपक्व libraries और providers के साथ | सहमति थकान: उपयोगकर्ता जो दिखाया जाए उसे अनुमोदित करते हैं |
| resource server client पर भरोसा किए बिना नियम लागू कर सकता है | स्व-निहित tokens का निरस्तीकरण उनके समाप्त होने तक विलंबित होता है |

केंद्रीय तनाव सूक्ष्मता और उपयोगिता के बीच है। सूक्ष्म scopes और छोटे token जीवनकाल एक लीक token या एक लालची client से नुक़सान को सिकोड़ते हैं, लेकिन वे लंबी सहमति screens, अधिक refresh traffic, और ऐसे एकीकरण पैदा करते हैं जो तब टूटते हैं जब एक नई सुविधा को एक ऐसा scope चाहिए जिसे किसी ने नहीं माँगा। मोटे scopes अनुमोदित करने में आसान और दुरुपयोग करने में आसान हैं। scopes के एक छोटे समूह से शुरू करें जो उससे मेल खाते हों जो उपयोगकर्ता समझते हैं (“अपने लेनदेन पढ़ें”, “भुगतान करें”), access tokens को अल्पकालिक रखें, और refresh tokens और निरस्तीकरण को दीर्घकालिक संबंध ले जाने दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हर client प्रकार के लिए PKCE के साथ authorization code प्रवाह उपयोग करें**, गोपनीय (confidential) clients सहित। OAuth 2.0 की सुरक्षा सर्वोत्तम वर्तमान प्रथा (RFC 9700) implicit अनुदान और संसाधन स्वामी password credentials अनुदान को अप्रचलित करती है।
- **सटीक redirect URIs पंजीकृत करें।** wildcards और prefix मिलान ने वास्तविक token लीक पैदा किए हैं। `state` मान सत्यापित करें और इसे उपयोगकर्ता के session से बाँधें।
- **audience प्रतिबंधित करें।** बैंक की लेनदेन API के लिए बनाया एक token बैंक की card API द्वारा अस्वीकार किया जाना चाहिए। resource indicators (RFC 8707) client को एक संसाधन से बँधा token माँगने देते हैं।
- **छोटे access tokens और घूमते refresh tokens पसंद करें।** refresh-token पुनः उपयोग का पता लगाएँ और जब यह हो तो पूरा अनुदान रद्द करें; पुनः उपयोग का मतलब है दो पक्षों के पास एक ही token है।
- **उपयोगकर्ता tokens को अपनी microservices में गहराई तक आगे न भेजें।** उन्हें हर hop पर संकीर्ण, audience-विशिष्ट tokens के लिए बदलें, या एक किनारे के [पॉलिसी एन्फ़ोर्समेंट पॉइंट](../पॉलिसी-एन्फ़ोर्समेंट-पॉइंट/) से उन्हें आंतरिक पहचानों में अनुवाद करवाएँ।
- **tokens को secrets की तरह संग्रहीत करें।** refresh tokens को विश्राम में encrypt करें और उन्हें logs, URLs, और उस browser भंडारण से बाहर रखें जिसे scripts पढ़ सकती हैं ([सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/) देखें)।
- **दुखद पथ परखें:** अस्वीकृत सहमति, समाप्त code, दोहराया `state`, रद्द अनुदान, और एक resource server जो job के बीच `401` लौटाता है।

## ज्ञात उपयोग

- ओऑथ 2.0 Google, Microsoft, GitHub, Slack, Salesforce, और third-party apps के साथ एकीकृत होने वाली अधिकांश सार्वजनिक APIs द्वारा उपयोग किया जाता है।
- ओपन banking व्यवस्थाएँ, जैसे UK Open Banking मानक और OpenID Foundation के Financial-grade API (FAPI) profiles, खाता पहुँच सहमति के लिए OAuth 2.0 पर बनती हैं।
- कीक्लोक, ओक्टा, ऑथ0, और माइक्रोसॉफ़्ट Entra ID जैसे identity providers authorization servers के रूप में कार्य करते हैं।
- गिटहब के “OAuth apps” और “GitHub Apps” मॉडल दोनों उपयोगकर्ताओं या संगठनों को passwords साझा किए बिना repositories तक सीमित पहुँच देने देते हैं।

## संबंधित पैटर्न

- [एक्सेस टोकन](../एक्सेस-टोकन/): इस पैटर्न द्वारा उत्पादित artifact; वह प्रविष्टि token प्रारूपों और सत्यापन को गहराई से कवर करती है।
- [फ़ेडरेटेड आइडेंटिटी](../फ़ेडरेटेड-आइडेंटिटी/): प्रमाणीकरण को एक बाहरी identity provider को प्रत्यायोजित करता है; delegated authorization अनुमति प्रत्यायोजित करता है। OpenID Connect दोनों को जोड़ता है।
- [सिंगल साइन-ऑन](../सिंगल-साइन-ऑन/): कई apps के लिए एक login, अक्सर उसी authorization server से लागू।
- [वैले की](../वैले-की/): एक संसाधन के लिए एक संकीर्ण, link-आधारित अनुदान, बिना सहमति प्रवाह के।
- [कैपेबिलिटी-आधारित सुरक्षा](../कैपेबिलिटी-आधारित-सुरक्षा/): सीमित tokens network capabilities की तरह व्यवहार करते हैं; क्षीणन के बारे में वही तर्क लागू होता है।
- [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/): वह कारण जिससे scopes मौजूद हैं।
- [API की](../api-की/): एक बुलाने वाले application की पहचान करती है, आमतौर पर एक उपयोगकर्ता के प्रत्यायोजित प्राधिकार के बजाय developer के अपने प्राधिकार के साथ।
- [पॉलिसी एन्फ़ोर्समेंट पॉइंट](../पॉलिसी-एन्फ़ोर्समेंट-पॉइंट/): जहाँ resource server हर अनुरोध पर token और scopes जाँचता है।

## संदर्भ और आगे पढ़ने के लिए

- Dick Hardt (संपादक), “The OAuth 2.0 Authorization Framework”, RFC 6749, IETF, 2012। <https://www.rfc-editor.org/rfc/rfc6749>
- Nat Sakimura, John Bradley, और Naveen Agarwal, “Proof Key for Code Exchange by OAuth Public Clients”, RFC 7636, IETF, 2015। <https://www.rfc-editor.org/rfc/rfc7636>
- Torsten Lodderstedt, John Bradley, Andrey Labunets, और Daniel Fett, “Best Current Practice for OAuth 2.0 Security”, RFC 9700, IETF, 2025। <https://www.rfc-editor.org/rfc/rfc9700>
- Michael B. Jones और अन्य, “OAuth 2.0 Token Exchange”, RFC 8693, IETF, 2020। <https://www.rfc-editor.org/rfc/rfc8693>
- Brian Campbell, John Bradley, और Hannes Tschofenig, “Resource Indicators for OAuth 2.0”, RFC 8707, IETF, 2020। <https://www.rfc-editor.org/rfc/rfc8707>
- Justin Richer और Antonio Sanso, *OAuth 2 in Action*, Manning, 2017। <https://www.manning.com/books/oauth-2-in-action>
- OWASP, “OAuth 2.0 Protocol Cheat Sheet”, OWASP Cheat Sheet Series। <https://cheatsheetseries.owasp.org/cheatsheets/OAuth2_Cheat_Sheet.html>
- OAuth समुदाय साइट, “OAuth 2.0”। <https://oauth.net/2/>
- Wikipedia, “OAuth”। <https://en.wikipedia.org/wiki/OAuth>
