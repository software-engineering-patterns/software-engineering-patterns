---
title: एक्सेस टोकन
slug: एक्सेस-टोकन
category: microservices
kind: pattern
summary: किनारे को हर request एक बार प्रमाणित करने दें और कॉलर का वर्णन करने वाला एक हस्ताक्षरित token downstream सर्विसों को दें, जो उसे सत्यापित करके अपने प्राधिकरण निर्णय लेती हैं।
aliases:
  - एक्सेस टोकन
  - पहुँच टोकन
  - बेयरर टोकन प्रसार
  - पहचान प्रसार
  - Access Token
  - Bearer Token Propagation
  - Identity Propagation
tags:
  - microservices
  - security
  - authentication
  - authorization
related:
  - api-गेटवे
  - फ़ेडरेटेड-आइडेंटिटी
  - गेटवे-ऑफ़लोडिंग
  - गेटकीपर
  - वैले-की
  - माइक्रोसर्विस-चेसिस
  - सर्विस-मेश
---
# एक्सेस टोकन

## सारांश

पहुँच टोकन पैटर्न में, [API गेटवे](../api-गेटवे/) client को प्रमाणित करता है और फिर हर अग्रेषित request के साथ एक [access token](https://en.wikipedia.org/wiki/Access_token) देता है। token, आमतौर पर एक हस्ताक्षरित [JSON Web Token](https://en.wikipedia.org/wiki/JSON_Web_Token) (JWT), बताता है कि कॉलर कौन है और वह क्या कर सकता है। हर सर्विस token को स्थानीय रूप से सत्यापित करती है और अपने प्राधिकरण निर्णय लेती है, हर request पर एक पहचान सर्विस को वापस कॉल किए बिना।

## अन्य नाम

बेयरर टोकन प्रसार (Bearer Token Propagation), पहचान प्रसार (Identity Propagation)। ओऑथ 2.0 शब्दावली में, सर्विसें access tokens मान्य करने वाले resource सर्वरों के रूप में कार्य करती हैं।

## उद्देश्य

एक request के पथ में हर सर्विस को सुरक्षित रूप से बताएँ कि मूल कॉलर कौन है, ताकि हर सर्विस अपने पहुँच नियम लागू कर सके, जबकि प्रमाणीकरण स्वयं एक बार, किनारे पर होता है।

## समस्या

एक ग्राहक आपका mobile app खोलता है और ऑर्डर 8841 माँगता है। request API gateway से प्रवेश करता है और Order सर्विस तक पहुँचता है, जो शुल्क दिखाने के लिए Payment सर्विस को कॉल करती है। उन सर्विसों में से हर एक के अपने पहुँच नियम हैं। Order सर्विस को केवल वे orders लौटाने चाहिए जो ग्राहक के हैं, जब तक कॉलर एक सहायता agent न हो। Payment सर्विस को billing back office के सिवा किसी को भी पूरे card विवरण कभी प्रकट नहीं करने चाहिए।

एक monolith में, memory में एक session object हर module को बताता था कि उपयोगकर्ता कौन है। अब कोई साझा memory नहीं। आप हर सर्विस को स्वयं उपयोगकर्ता प्रमाणित करने दे सकते हैं, लेकिन तब हर एक को उपयोगकर्ता के credentials या session भंडार चाहिए, और एक password या session cookie आंतरिक सिस्टमों से बहता है। आप gateway को सारा प्राधिकरण करने दे सकते हैं, लेकिन gateway नहीं जानता कि ऑर्डर 8841 ग्राहक c-77 का है; केवल Order सर्विस यह जानती है। आप सर्विसों को gateway से एक `X-User-Id` header पर भरोसा करवा सकते हैं, लेकिन तब आंतरिक नेटवर्क तक पहुँच सकने वाला कुछ भी किसी के होने का दावा कर सकता है।

## संदर्भ और प्रभावी कारक

- **प्रमाणीकरण एक स्थान में संबंधित है।** login प्रवाह, बहु-कारक प्रमाणीकरण, और session प्रबंधन सही करना कठिन है और प्रति सर्विस फिर से लागू नहीं होना चाहिए।
- **प्राधिकरण अक्सर domain-विशिष्ट है।** स्वामित्व जाँचों को ऐसा डेटा चाहिए जो केवल स्वामी सर्विस के पास है।
- **सर्विसों को नेटवर्क पर भरोसा नहीं करना चाहिए।** एक [zero trust](https://en.wikipedia.org/wiki/Zero_trust_security_model) रुख़ मानता है कि एक हमलावर पहले से अंदर हो सकता है।
- **एक पहचान सर्विस को प्रति-request कॉलें महँगी हैं।** वे latency जोड़ती हैं और पहचान सर्विस को हर request के लिए विफलता का एक अकेला बिंदु बनाती हैं।
- **निरस्तीकरण को अभी भी काम करना चाहिए।** logout करने वाले या अक्षम किए गए उपयोगकर्ता को यथोचित रूप से जल्दी पहुँच खोनी चाहिए।
- **tokens लीक होते हैं।** logs, त्रुटि रिपोर्टें, और debugging उपकरण headers पकड़ते हैं; आप token में जो कुछ भी डालें, मान लें कि कोई अंततः उसे पढ़ेगा।

## समाधान

किनारे पर प्रमाणित करें, फिर पहचान को एक सत्यापन योग्य token के रूप में आगे बढ़ाएँ।

1. client एक पहचान प्रदाता के साथ (उदाहरण के लिए, [OpenID Connect](https://en.wikipedia.org/wiki/OpenID_Connect) के ज़रिए) या स्वयं gateway के साथ प्रमाणित होता है।
2. gateway client के credential (session cookie, अपारदर्शी token, या बाहरी JWT) को मान्य करता है और हर अग्रेषित request के साथ एक access token जोड़ता है। अक्सर यह बाहरी credential को केवल उन claims वाले एक अल्पकालिक आंतरिक token से बदलता है जिनकी सर्विसों को ज़रूरत है।
3. हर सर्विस token के हस्ताक्षर को जारीकर्ता की प्रकाशित public keys के विरुद्ध सत्यापित करती है, जारीकर्ता, audience, और समाप्ति जाँचती है, और कॉलर की पहचान, scopes, और भूमिकाएँ निकालती है।
4. सर्विस अपने प्राधिकरण नियम लागू करती है, token claims को अपने डेटा के साथ जोड़ते हुए।
5. जब एक सर्विस उपयोगकर्ता की ओर से दूसरी सर्विस को कॉल करती है, तो वह token अग्रेषित करती है, या उसे एक संकीर्ण token से बदलती है।

प्रतिभागी हैं:

- **पहचान प्रदाता या token जारीकर्ता**: tokens पर हस्ताक्षर करता है और अपनी public keys प्रकाशित करता है, आमतौर पर एक JSON Web Key Set (JWKS) के रूप में।
- **एपीआई गेटवे**: बाहरी कॉलर को प्रमाणित करता है और आंतरिक access token जोड़ता है।
- **Resource सर्विसें**: tokens सत्यापित करती हैं और requests को प्राधिकृत करती हैं।
- **Access token**: claims का एक हस्ताक्षरित, अल्पकालिक समूह, जैसे subject, जारीकर्ता, audience, समाप्ति, और scopes।

एक हस्ताक्षरित, आत्मनिर्भर token उपयोग करना सत्यापन को स्थानीय रखता है: प्रति request कोई नेटवर्क कॉल नहीं। विकल्प एक अपारदर्शी token है जिसे सर्विसें token introspection (RFC 7662) के ज़रिए जाँचती हैं; इसे निरस्त करना आसान है और scale करना कठिन।

## संरचना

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

gateway बाहरी credentials संभालने वाला एकमात्र component है। हर आंतरिक hop एक हस्ताक्षरित token ढोता है। हर सर्विस cached public keys का उपयोग करके इसे स्वतंत्र रूप से सत्यापित करती है, इसलिए किसी सर्विस को नेटवर्क या पिछले hop की बात पर भरोसा नहीं करना पड़ता।

## उदाहरण

नीचे का verifier केवल Node के `crypto` module का उपयोग करके RS256-हस्ताक्षरित JWTs जाँचता है। यह एल्गोरिदम को पक्का करता है, जारीकर्ता की keys cache करता है, एक अज्ञात key ID देखने पर उन्हें ताज़ा करता है (keys घूमती हैं), और घड़ी विचलन के लिए एक छोटी छूट के साथ मानक claims मान्य करता है। production में आप सामान्यतः एक बनाए रखी library उपयोग करेंगे; यहाँ मुद्दा यह दिखाना है कि ऐसी library को क्या जाँचना होगा।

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

Order सर्विस principal का उपयोग मोटी जाँचों (scope) और सूक्ष्म, डेटा-निर्भर जाँचों (स्वामित्व) दोनों के लिए करती है, और Payment सर्विस को कॉल करते समय token अग्रेषित करती है:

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

एक वास्तविक सिस्टम में, सत्यापन कॉल आपके [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/) में middleware के रूप में रहती है, ताकि कोई सर्विस इसे भूल न सके।

## कब उपयोग करें

- requests कई सर्विसों से गुज़रते हैं और हर एक को मूल कॉलर जानना है।
- प्राधिकरण अलग-अलग सर्विसों के स्वामित्व वाले डेटा पर निर्भर करता है, जैसे resource स्वामित्व या tenant सदस्यता।
- आप चाहते हैं कि प्रमाणीकरण (login, बहु-कारक, session संचालन) एक बार, किनारे पर या एक पहचान प्रदाता में लागू हो।
- एक केंद्रीय session भंडार को प्रति-request कॉलें एक latency या उपलब्धता bottleneck होंगी।
- आप OAuth 2.0 और OpenID Connect अपना रहे हैं और चाहते हैं कि आंतरिक सर्विसें मानक resource सर्वरों के रूप में कार्य करें।

## कब उपयोग न करें

- gateway के पीछे एक अकेली सर्विस बैठती है। उसका अपना session संचालन सरल है।
- आपको हर request पर तत्काल निरस्तीकरण चाहिए (उदाहरण के लिए, उच्च-मूल्य वित्तीय ऑपरेशन)। उन ऑपरेशनों के लिए introspection के साथ अपारदर्शी tokens, बहुत छोटे जीवनकाल, या एक अतिरिक्त जाँच उपयोग करें।
- आप एक विशिष्ट resource, जैसे storage में एक फ़ाइल, तक सीधी, समय-सीमित पहुँच देना चाहते हैं। वह [वैले की](../वैले-की/) पैटर्न है, पहचान प्रसार नहीं।
- कॉलर एक और सर्विस है जो अपनी ओर से कार्य कर रही है, उपयोगकर्ता की ओर से नहीं। एक उपयोगकर्ता token अग्रेषित करने के बजाय सर्विस credentials (mutual TLS, client credentials) उपयोग करें।
- आप token में संवेदनशील व्यक्तिगत डेटा डालने की योजना बनाते हैं। JWT payloads encoded हैं, encrypted नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| प्रमाणीकरण एक बार होता है; सर्विसें कभी passwords या sessions नहीं देखतीं | आत्मनिर्भर tokens को उनकी समाप्ति से पहले निरस्त करना कठिन है |
| स्थानीय सत्यापन: प्रति request कोई पहचान सर्विस कॉल नहीं | हर सर्विस को सही ढंग से सत्यापित करना होगा; एक ढीली सर्विस एक छेद है |
| हर सर्विस अपने domain-विशिष्ट नियम लागू करती है | token आकार claims के साथ बढ़ता है और हर hop पर यात्रा करता है |
| मानक प्रारूप और libraries (OAuth 2.0, JWT, JWKS) | key rotation और घड़ी विचलन को परिचालन सावधानी चाहिए |
| zero trust networking के साथ स्वाभाविक रूप से काम करता है | अग्रेषित tokens सिस्टम में गहराई तक व्यापक अधिकार ले जाते हैं |

केंद्रीय तनाव स्वायत्तता और नियंत्रण के बीच है। हस्ताक्षरित tokens सर्विसों को कॉलरों को स्वतंत्र रूप से और जल्दी सत्यापित करने देते हैं, जो पैटर्न को scale करने योग्य बनाता है। वही स्वतंत्रता का मतलब है कि निरस्तीकरण और नीति बदलाव tokens की समाप्ति तक प्रभावी नहीं होते। छोटे जीवनकाल (मिनट), किनारे पर ताज़ा करना, और संकीर्ण audiences वे तरीक़े हैं जिनसे आप गति खोए बिना नियंत्रण वापस ख़रीदते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एल्गोरिदम को पक्का करें।** केवल वे एल्गोरिदम स्वीकार करें जो आप जारी करते हैं। “none” एल्गोरिदम और HMAC-with-public-key भ्रम हमलों ने कई JWT libraries को काटा है; RFC 8725 नुक़सानों को सूचीबद्ध करता है।
- **audience जाँचें।** एक सिस्टम के लिए बना token दूसरे पर काम नहीं करना चाहिए। प्रति सर्विस या सर्विस समूह विशिष्ट audiences उपयोग करें।
- **आंतरिक tokens को अल्पकालिक रखें** और उन्हें gateway पर बनाएँ, ताकि बाहरी token जीवनकाल अंदर न रिसें।
- **यात्रा करते हुए tokens को संकीर्ण करें।** OAuth 2.0 Token Exchange (RFC 8693) एक सर्विस को एक व्यापक token को downstream कॉल तक सीमित एक से बदलने देता है, एक [confused deputy](https://en.wikipedia.org/wiki/Confused_deputy_problem) की क्षति को सीमित करते हुए।
- **sender-constrained tokens पर विचार करें।** Mutual TLS binding (RFC 8705) या DPoP (RFC 9449) एक चोरी हुए token को मेल खाती key के बिना बेकार बनाते हैं।
- **tokens कभी log न करें।** चेसिस logger में `Authorization` header का संपादन करें।
- **सर्विसों को भी प्रमाणित करें।** उपयोगकर्ता tokens बताते हैं कि किसने पूछा; mutual TLS, जो अक्सर एक [सर्विस मेश](../सर्विस-मेश/) द्वारा दिया जाता है, बताता है कि कौन सा workload कॉल कर रहा है।

## ज्ञात उपयोग

- स्प्रिंग सिक्योरिटी, एएसपी डॉटनेट कोर, और समान frameworks में ओऑथ 2.0 resource सर्वर ठीक इसी तरह एक जारीकर्ता के JWKS के विरुद्ध JWT access tokens मान्य करते हैं।
- माइक्रोसॉफ़्ट एंट्रा आईडी, ऑथ0, ओक्टा, और कीक्लोक जैसे cloud पहचान प्रदाता इस प्रकार के स्थानीय सत्यापन के लिए JWT access tokens जारी करते हैं।
- इस्टियो की `RequestAuthentication` नीति हर workload के sidecar पर JWTs मान्य करती है, सत्यापन को application कोड से बाहर ले जाते हुए।

## संबंधित पैटर्न

- [API गेटवे](../api-गेटवे/): वह component जो clients को प्रमाणित करता है और token जोड़ता है।
- [गेटवे ऑफ़लोडिंग](../गेटवे-ऑफ़लोडिंग/): TLS समाप्ति और प्रमाणीकरण जैसी साझा चिंताओं को gateway पर ले जाता है; पहुँच टोकन वह तरीक़ा है जिससे उस प्रमाणीकरण का परिणाम सर्विसों तक पहुँचता है।
- [फ़ेडरेटेड आइडेंटिटी](../फ़ेडरेटेड-आइडेंटिटी/): प्रमाणीकरण को एक बाहरी पहचान प्रदाता को सौंपता है, जो आमतौर पर वे tokens जारी करता है जिन्हें यह पैटर्न आगे बढ़ाता है।
- [गेटकीपर](../गेटकीपर/): एक समर्पित host जो सर्विसों तक पहुँचने से पहले requests को मान्य और साफ़ करता है; यह परिधि की रक्षा करता है, जबकि पहुँच टोकन पहचान को उससे आगे ले जाता है।
- [वैले की](../वैले-की/): एक token जो एक client को एक अकेले resource तक सीधी, प्रतिबंधित पहुँच देता है, कॉलर की पहचान का कथन नहीं।
- [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/): token सत्यापन middleware का स्वाभाविक घर।
- [सर्विस मेश](../सर्विस-मेश/): mutual TLS के साथ workload पहचान जोड़ता है और sidecar पर tokens मान्य कर सकता है।

## संदर्भ और आगे पढ़ने के लिए

- Chris Richardson, “Pattern: Access token”, microservices.io। <https://microservices.io/patterns/security/access-token.html>
- Chris Richardson, *Microservices Patterns: With examples in Java*, Manning, 2018, अध्याय 11, सुरक्षा पर खंड। <https://www.manning.com/books/microservices-patterns>
- D. Hardt (संपादक), “The OAuth 2.0 Authorization Framework”, RFC 6749, IETF, 2012। <https://www.rfc-editor.org/rfc/rfc6749>
- M. Jones, J. Bradley, और N. Sakimura, “JSON Web Token (JWT)”, RFC 7519, IETF, 2015। <https://www.rfc-editor.org/rfc/rfc7519>
- V. Bertocci, “JSON Web Token (JWT) Profile for OAuth 2.0 Access Tokens”, RFC 9068, IETF, 2021। <https://www.rfc-editor.org/rfc/rfc9068>
- Y. Sheffer, D. Hardt, और M. Jones, “JSON Web Token Best Current Practices”, RFC 8725, IETF, 2020। <https://www.rfc-editor.org/rfc/rfc8725>
- M. Jones और अन्य, “OAuth 2.0 Token Exchange”, RFC 8693, IETF, 2020। <https://www.rfc-editor.org/rfc/rfc8693>
- J. Richer (संपादक), “OAuth 2.0 Token Introspection”, RFC 7662, IETF, 2015। <https://www.rfc-editor.org/rfc/rfc7662>
- OWASP, “Microservices Security Cheat Sheet”। <https://cheatsheetseries.owasp.org/cheatsheets/Microservices_Security_Cheat_Sheet.html>
- Microsoft, “Federated Identity pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/federated-identity>
