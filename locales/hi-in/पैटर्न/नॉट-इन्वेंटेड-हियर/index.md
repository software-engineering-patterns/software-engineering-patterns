---
title: नॉट इन्वेंटेड हियर
slug: नॉट-इन्वेंटेड-हियर
category: anti-patterns
kind: anti-pattern
summary: एक टीम बाहरी products, libraries, या विचारों को इसलिए अस्वीकार करती है क्योंकि वे बाहर से आए, और इसके बजाय अपना बनाती या रखती है, अतिरिक्त लागत और जोखिम पर।
aliases:
  - यहाँ आविष्कृत नहीं
  - एनआईएच सिंड्रोम
  - नॉट-इन्वेंटेड-हियर सिंड्रोम
  - Not Invented Here
  - NIH Syndrome
  - Not-Invented-Here Syndrome
tags:
  - organizational-culture
  - reuse
  - build-versus-buy
  - dependencies
  - security
related:
  - पहिये-का-पुनराविष्कार
  - इनर-प्लेटफ़ॉर्म-इफ़ेक्ट
  - वेंडर-लॉक-इन
  - स्टोवपाइप-सिस्टम
  - गोल्डन-हैमर
  - इनर-सोर्स
  - एंटी-करप्शन-लेयर
  - जेनेरिक-सबडोमेन
---
# नॉट इन्वेंटेड हियर

## सारांश

Not Invented Here (NIH) कहीं और उत्पन्न होने वाली चीज़ों के विरुद्ध एक संगठनात्मक पूर्वाग्रह है: third-party libraries, open standards, व्यावसायिक सर्विसें, अन्य टीमों का कोड, और यहाँ तक कि अन्य टीमों के विचार। NIH के तहत, बाहरी समाधानों को आंतरिक वालों से कठोर मानक से आँका जाता है, और “हम वह ख़ुद बना सकते हैं” अधिकांश चर्चाएँ समाप्त करता है। परिणाम घर के बने घटकों का एक portfolio है जो उद्योग को दोहराते हैं, engineering समय सोखते हैं, और आमतौर पर उससे पीछे रहते हैं जिसे टीम ने अस्वीकार किया।

## अन्य नाम

NIH syndrome या not-invented-here syndrome। यह शब्द शोध और विकास प्रबंधन से आता है; R&D project समूहों का Ralph Katz और Thomas J. Allen का 1982 का अध्ययन इस पर क्लासिक अनुभवजन्य कार्य है। [Not invented here](https://en.wikipedia.org/wiki/Not_invented_here) एक कंपनी के भीतर भी लागू होता है, जब एक टीम दूसरी द्वारा बनाए platform या library का उपयोग करने से मना करती है।

## लक्षण

- **commodity उपकरणों के आंतरिक संस्करण।** एक custom logging framework, एक custom HTTP client, एक आंतरिक message queue, एक घरेलू authentication सर्विस, हर एक मोटे तौर पर एक प्रसिद्ध open-source या प्रबंधित विकल्प के समानांतर।
- **असममित जाँच।** बाहरी libraries को license, सुरक्षा, और रखरखाव के लिए एक लंबी समीक्षा पास करनी होती है, जबकि समान आकार का आंतरिक कोड उसमें से किसी के बिना ship होता है।
- **ख़ारिज करने वाली भाषा।** “उनका API बदसूरत है”, “हमें बहुत कुछ बदलना होगा”, “हम इस पर भरोसा नहीं करते”, “हम बेहतर कर सकते हैं”। विशिष्ट आपत्तियाँ दुर्लभ हैं; सामान्य वाली आम हैं।
- **मूल्यांकन जो शुरू होने से पहले समाप्त होते हैं।** बनाने का निर्णय किसी के विकल्पों की तुलना करने से पहले लिया गया, और तुलना, अगर कोई हो, इसे उचित ठहराने के लिए बाद में लिखी गई।
- **अन्य टीमों के platforms को अस्वीकार करना।** एक product टीम platform टीम का उपयोग करने के बजाय अपना deployment tooling बनाती है, और कंपनी हर चीज़ के कई के साथ समाप्त होती है।
- **पुराने forks।** एक library एक बार अपनाई गई, फिर इतनी भारी fork और संशोधित की गई कि यह अब upstream सुधार नहीं ले सकती। प्रभाव में, इसे सोख लिया गया और “हमारी” बन गई।
- **बाहरी विचारों का प्रतिरोध।** अन्य कंपनियों या समुदायों के अभ्यास “हम अलग हैं” कहकर अस्वीकार किए जाते हैं, बिना बताए कैसे।

## कारण

- **पहचान और गर्व।** engineers स्वयं को उससे परिभाषित करते हैं जो वे बनाते हैं। किसी और के काम को अपनाना यह स्वीकार करने जैसा लग सकता है कि आप इसे नहीं कर सकते, और अपना बनाना अधिक दिलचस्प काम है।
- **निर्माण को पुरस्कृत करने वाले प्रोत्साहन।** पदोन्नतियाँ, प्रदर्शन समीक्षाएँ, और conference talks मौजूदा को एकीकृत करने पर नए सिस्टम launch करने का पक्ष लेते हैं। किसी को एक library अच्छी तरह चुनने के लिए पदोन्नत नहीं किया जाता।
- **वास्तविक पिछला दर्द।** एक vendor व्यवसाय से बाहर चला गया, एक open-source project छोड़ दिया गया, या एक निर्भरता ने एक सुरक्षा घटना प्रस्तुत की। सबक “कभी किसी पर निर्भर न हों” में सामान्यीकृत होता है।
- **नियंत्रण।** कोड का स्वामी होने का मतलब roadmap, bug सुधारों, और release समय-सारणी का स्वामी होना है। यह मूल क्षमताओं के लिए मूल्यवान है और बाक़ी सब के लिए महँगा।
- **समूह कार्यकाल।** Katz और Allen ने पाया कि जैसे-जैसे R&D project समूह लंबे समय तक साथ रहे, उन्होंने बाहरी सहकर्मियों और स्रोतों से कम संवाद किया, और उनका प्रदर्शन गिरा। अलग-थलग टीमें कम देखती हैं कि कहीं और क्या मौजूद है।
- **संगठनात्मक silos।** अलग budgets, reporting lines, और लक्ष्य टीमों को एक-दूसरे पर निर्भर होने से हिचकिचाते हैं। परिणाम [स्टोवपाइप सिस्टम](../स्टोवपाइप-सिस्टम/) का एक समूह है जिनमें से हर एक एक ही समस्या को अपने तरीके से हल करता है।

## परिणाम

- **दोहराया प्रयास।** engineering समय product के बजाय commodity infrastructure में जाता है। NIH [पहिये का पुनराविष्कार](../पहिये-का-पुनराविष्कार/) का सबसे सामान्य कारण है।
- **घटिया परिणाम।** एक छोटी टीम का आंतरिक उपकरण शायद ही कभी एक ऐसे project से मेल खाता है जिसे हज़ारों संगठन उपयोग, परीक्षण, और patch करते हैं।
- **सुरक्षा जोखिम।** घर की बनी authentication, cryptography, और parsing कमज़ोरियों के बार-बार स्रोत हैं। अच्छी तरह समीक्षित libraries सुधारों का एक लंबा इतिहास रखती हैं जो आपके संस्करण में नहीं।
- **हमेशा के लिए रखरखाव।** हर आंतरिक घटक को अपग्रेड, दस्तावेज़ीकरण, on-call समर्थन, और एक व्यक्ति जो इसे समझता हो चाहिए। जब वह व्यक्ति चला जाता है, घटक एक दायित्व बन जाता है।
- **भर्ती और onboarding घर्षण।** नए engineers पहले से उद्योग-मानक उपकरण जानते हैं; उन्हें आपके सीखने होते हैं, और वे जो कौशल बनाते हैं वे स्थानांतरित नहीं होते।
- **अलगाव।** संगठन व्यापक ecosystem से दूर बहता है: integrations, tutorials, और भर्ती pools सामान्य उपकरण मानते हैं।
- **platform फैलाव।** काफ़ी दूर ले जाने पर, एक NIH संस्कृति database, workflow engine, और configuration भाषा के अपने संस्करण बनाती है, कंपनी पैमाने पर [इनर-प्लेटफ़ॉर्म इफ़ेक्ट](../इनर-प्लेटफ़ॉर्म-इफ़ेक्ट/)।

## उदाहरण

एक टीम को कंपनी के identity provider द्वारा जारी JSON Web Tokens सत्यापित करने हैं। एक अच्छी तरह बनाए रखी library मौजूद है, लेकिन टीम lead की स्थिति है “हम सुरक्षा कोड के लिए निर्भरताएँ नहीं जोड़ते; हम इसे ख़ुद लिखते हैं ताकि हम जानें कि यह क्या करता है”। यह वह है जो लिखा गया।

```typescript
import { createVerify } from "node:crypto";

interface Claims { sub: string; iss: string; aud: string; exp: number; roles: string[] }

// In-house JWT verification, "so we control it".
export function verifyToken(token: string, publicKeyPem: string): Claims {
  const [headerB64, payloadB64, signatureB64] = token.split(".");
  if (!headerB64 || !payloadB64 || signatureB64 === undefined) throw new Error("Malformed token");

  const header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8")) as { alg: string };
  const claims = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as Claims;

  if (header.alg === "none") return claims; // "for internal test tokens"

  const verifier = createVerify("RSA-SHA256");
  verifier.update(`${headerB64}.${payloadB64}`);
  if (!verifier.verify(publicKeyPem, signatureB64, "base64url")) throw new Error("Bad signature");

  return claims; // expiry, issuer, and audience are "checked by the caller"
}

// Usage in a request handler
// const claims = verifyToken(req.headers.authorization!.slice(7), IDP_PUBLIC_KEY);
```

कोड छोटा, पठनीय, और उन तरीकों से टूटा है जिनसे एक अच्छी तरह समीक्षित library नहीं होती। यह token के अपने `alg` header पर भरोसा करता है और unsigned tokens स्वीकार करता है, [JSON Web Token](https://en.wikipedia.org/wiki/JSON_Web_Token) कमज़ोरी का एक प्रसिद्ध वर्ग, इसलिए कोई भी `alg` को `none` पर set करके एक admin token जाली बना सकता है। यह `exp`, `iss`, और `aud` को अनदेखा करता है, हर caller को याद रखने के लिए छोड़ते हुए। यह एक public key को hard-wire करता है, इसलिए identity provider का नियमित key rotation एक outage पैदा करेगा। इनमें से कोई जानबूझकर चुनाव नहीं थे; वे एक ऐसे implementation को अस्वीकार करने की लागत थे जो पहले ही इन समस्याओं से मिल चुका था।

## रीफ़ैक्टर किया गया समाधान

पूर्वाग्रह को एक निर्णय प्रक्रिया से बदलें। बाहरी विकल्पों का मूल्यांकन उन्हीं मानदंडों पर करें जो आप अपने कोड पर लागू करते हैं, केवल वहाँ बनाएँ जहाँ आपके पास एक वास्तविक कारण है, और बाहरी निर्भरताओं को अपने स्वामित्व वाले एक interface के पीछे रखें ताकि वैध चिंता (नियंत्रण) एक rewrite के लिए भुगतान किए बिना पूरी हो।

```typescript
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";

export interface Principal { userId: string; roles: string[] }

// Our interface: the rest of the codebase depends on this, not on the library.
export interface TokenVerifier { verify(token: string): Promise<Principal> }

export class JoseTokenVerifier implements TokenVerifier {
  private readonly keys: ReturnType<typeof createRemoteJWKSet>;

  constructor(private readonly issuer: string, private readonly audience: string, jwksUrl: string) {
    this.keys = createRemoteJWKSet(new URL(jwksUrl)); // fetches and caches keys, handles rotation
  }

  async verify(token: string): Promise<Principal> {
    const { payload } = await jwtVerify(token, this.keys, {
      issuer: this.issuer,
      audience: this.audience,
      algorithms: ["RS256"], // never taken from the token itself
    });
    return toPrincipal(payload);
  }
}

function toPrincipal(payload: JWTPayload): Principal {
  const roles = Array.isArray(payload.roles) ? payload.roles.filter((r): r is string => typeof r === "string") : [];
  if (!payload.sub) throw new Error("Token has no subject");
  return { userId: payload.sub, roles };
}

// Usage
const verifier: TokenVerifier = new JoseTokenVerifier(
  "https://id.example.com/",
  "orders-api",
  "https://id.example.com/.well-known/jwks.json",
);
// const principal = await verifier.verify(bearerToken);
```

library algorithm allow सूची लागू करती है, expiry, issuer, और audience जाँचती है, और घूमती keys fetch करती है। टीम अभी भी `TokenVerifier` interface और अपने `Principal` type की mapping की स्वामी है, इसलिए बाद में libraries बदलना एक class को छूता है। यह एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) जैसा ही विचार है, एक पूरे सिस्टम के बजाय एक निर्भरता पर लागू।

संगठनात्मक सुधार किसी भी एकल refactoring से अधिक मायने रखते हैं:

1. **build-बनाम-buy मामला लिखें।** किसी भी नए आंतरिक घटक के लिए, एक [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/) में विचार किए विकल्प और वे क्यों अस्वीकृत हुए दर्ज करें।
2. **सममित मानक लागू करें।** अगर एक बाहरी library में परीक्षण, एक सुरक्षा समीक्षा, और एक maintainer होना चाहिए, तो आंतरिक प्रतिस्थापन में भी।
3. **तय करें कि आप कहाँ अलग हैं।** domain-driven design core domain को [जेनेरिक सबडोमेन](../जेनेरिक-सबडोमेन/) से अलग करता है। core बनाएँ; बाक़ी ख़रीदें, उधार लें, या अपनाएँ।
4. **एकीकरण को पुरस्कृत करें।** उन engineers को पहचानें जो मानक वालों के पक्ष में आंतरिक सिस्टम सेवानिवृत्त करते हैं उतना ही जितना नए launch करने वालों को।
5. **आंतरिक रूप से साझा करें।** [इनर सोर्स](../इनर-सोर्स/) अन्य टीमों के कोड का उपयोग करने की बाधा कम करता है, आपको fork या फिर से बनाने के बजाय इसमें योगदान करने देकर।

Procter and Gamble का Connect and Develop program, Huston और Sakkab द्वारा *Harvard Business Review* (2006) में वर्णित, एक कंपनी का एक प्रसिद्ध मामला है जिसने नीति के रूप में बाहरी नवाचार की तलाश करके जानबूझकर एक NIH संस्कृति को उलटा।

## कब उपयोग करें

आंतरिक काम को प्राथमिकता देना कभी-कभी सही है, और उन मामलों का नाम लेना लायक है ताकि NIH को विवेक से भ्रमित न किया जाए:

- **यह आपका मूल व्यवसाय है।** जोएल स्पोल्स्की का निबंध “In Defense of Not-Invented-Here Syndrome” तर्क देता है कि अगर एक कार्य एक मूल व्यावसायिक कार्य है, तो आपको इसे ख़ुद करना चाहिए, चाहे जो भी लगे। एक सर्च कंपनी को अपनी रैंकिंग की स्वामी होनी चाहिए; एक गेम स्टूडियो, अपने इंजन की अगर इंजन उत्पाद है।
- **कोई बाहरी विकल्प एक कठोर आवश्यकता पूरी नहीं करता।** विलंबता, मेमोरी, लाइसेंसिंग, डेटा निवास, या प्रमाणन पर वास्तविक बाधाएँ, मानी हुई नहीं बल्कि सत्यापित।
- **निर्भरता जोखिम निर्माण लागत से बड़ा है।** एक छोटा, स्थिर फ़ंक्शन एक बड़े सकर्मक पेड़ और सप्लाई-चेन जोखिम वाले एक पैकेज के लायक नहीं हो सकता।
- **रणनीतिक स्वतंत्रता।** एक महत्वपूर्ण क्षमता के लिए एक अकेले प्रदाता से गहरे [वेंडर लॉक-इन](../वेंडर-लॉक-इन/) से बचना निर्माण या स्व-होस्टिंग को उचित ठहरा सकता है, अगर लागत समझी गई हो।

## कब उपयोग न करें

- **सुरक्षा primitives के लिए।** cryptography, token handling, और password hashing व्यापक रूप से समीक्षित implementations से आने चाहिए।
- **commodity infrastructure के लिए।** logging, HTTP clients, queues, configuration, और CI tooling शायद ही कभी वहाँ हैं जहाँ एक व्यवसाय अलग होता है।
- **जब आपत्ति अस्पष्ट है।** एक विशिष्ट दोष, license समस्या, या रखरखाव चिंता के बिना “हम इस पर भरोसा नहीं करते” पूर्वाग्रह है, विश्लेषण नहीं।
- **जब दूसरी टीम ने पहले से इसे बनाया।** एक आंतरिक platform को इसलिए फिर से बनाना क्योंकि यह एक अलग विभाग का है कंपनी का पैसा दो बार बर्बाद करता है।
- **जब आप रखरखाव के लिए staff नहीं कर सकते।** बनाना सस्ता हिस्सा है; वर्षों तक इसका स्वामी होना महँगा हिस्सा है।

## संबंधित पैटर्न

- [पहिये का पुनराविष्कार](../पहिये-का-पुनराविष्कार/): वह कार्य जो NIH सबसे अधिक बार उत्पन्न करता है। NIH दृष्टिकोण है; पहिये का पुनराविष्कार परिणाम है, जो केवल इस अज्ञानता से भी हो सकता है कि क्या मौजूद है।
- [इनर-प्लेटफ़ॉर्म इफ़ेक्ट](../इनर-प्लेटफ़ॉर्म-इफ़ेक्ट/): अपने चरम पर NIH, application के अंदर platform को फिर से बनाना।
- [वेंडर लॉक-इन](../वेंडर-लॉक-इन/): विपरीत जोखिम, एक बाहरी आपूर्तिकर्ता पर इतना भारी निर्भर होना कि आप छोड़ नहीं सकते। अच्छे निर्णय दोनों को तौलते हैं।
- [स्टोवपाइप सिस्टम](../स्टोवपाइप-सिस्टम/): अलग सिस्टम जिनमें से हर एक साझा समस्याओं को अपने तरीके से हल करता है, अक्सर संगठनात्मक NIH का एक उत्पाद।
- [गोल्डन हैमर](../गोल्डन-हैमर/): NIH टीमें अक्सर अपने आंतरिक उपकरण को हर समस्या पर लागू करती हैं।
- [इनर सोर्स](../इनर-सोर्स/): एक संगठनात्मक अभ्यास जो साझा कोड को योगदान के लिए खुला बनाकर आंतरिक NIH को कम करता है।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): आपको अपना model और interfaces रखते हुए एक बाहरी समाधान अपनाने देता है।
- [जेनेरिक सबडोमेन](../जेनेरिक-सबडोमेन/): एक सिस्टम के वे भाग जहाँ मौजूदा समाधान अपनाना डिफ़ॉल्ट है।

## संदर्भ और आगे पढ़ने के लिए

- Ralph Katz और Thomas J. Allen, “Investigating the Not Invented Here (NIH) Syndrome: A Look at the Performance, Tenure, and Communication Patterns of 50 R&D Project Groups”, *R&D Management* 12(1), 1982।
- Joel Spolsky, “In Defense of Not-Invented-Here Syndrome”, *Joel on Software*, 2001। <https://www.joelonsoftware.com/2001/10/14/in-defense-of-not-invented-here-syndrome/>
- Larry Huston और Nabil Sakkab, “Connect and Develop: Inside Procter & Gamble's New Model for Innovation”, *Harvard Business Review*, मार्च 2006। <https://hbr.org/2006/03/connect-and-develop-inside-procter-gambles-new-model-for-innovation>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। core domain बनाम generic subdomains, और बाद वालों को ख़रीदने का मामला।
- William J. Brown, Raphael C. Malveau, Hays W. “Skip” McCormick III, और Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998। Reinvent the Wheel और संबंधित architecture anti-patterns को कवर करता है।
- M. Jones, J. Bradley, और N. Sakimura, “JSON Web Token (JWT)”, RFC 7519, IETF, 2015। <https://www.rfc-editor.org/rfc/rfc7519>
- Y. Sheffer, D. Hardt, और M. Jones, “JSON Web Token Best Current Practices”, RFC 8725, IETF, 2020। algorithm-confusion और “none” हमलों का दस्तावेज़ीकरण करता है। <https://www.rfc-editor.org/rfc/rfc8725>
- Wikipedia, “Not invented here”। <https://en.wikipedia.org/wiki/Not_invented_here>
