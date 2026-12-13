---
title: तंत्र की मितव्ययिता
slug: तंत्र-की-मितव्ययिता
category: security
kind: pattern
summary: सुरक्षा तंत्रों को जितना संभव हो छोटा और सरल रखें, ताकि उनकी समीक्षा, परीक्षण, और उन पर भरोसा किया जा सके।
aliases:
  - तंत्र की मितव्ययिता
  - इकॉनमी ऑफ़ मैकेनिज़्म
  - सुरक्षा तंत्र को सरल रखें
  - Economy of Mechanism
  - Keep the Security Mechanism Simple
  - Minimize the Trusted Computing Base
tags:
  - security
  - simplicity
  - design
  - saltzer-schroeder
related:
  - इसे-सरल-रखें
  - पूर्ण-मध्यस्थता
  - डिफ़ेंस-इन-डेप्थ
  - खुला-डिज़ाइन
  - फ़ेल-सेफ़-डिफ़ॉल्ट
  - गॉल-का-नियम
  - प्रिविलेज-सेपरेशन
---
# तंत्र की मितव्ययिता

## सारांश

Economy of mechanism आपसे सुरक्षा-प्रासंगिक कोड के डिज़ाइन को जितना संभव हो छोटा और सरल रखने को कहता है। सुरक्षा दोष आमतौर पर उन पथों में होते हैं जिन्हें सामान्य उपयोग में कोई नहीं चलाता, इसलिए वे केवल सावधान समीक्षा और परीक्षण से मिलते हैं, और वे केवल उस कोड पर काम करते हैं जो पूरी तरह समझने के लिए पर्याप्त छोटा हो। एक सुरक्षा तंत्र में हर विकल्प, legacy मोड, और चतुर सामान्यीकरण एक attacker के देखने के लिए एक और जगह है।

## अन्य नाम

सुरक्षा तंत्र को सरल रखें (Keep the Security Mechanism Simple)। [trusted computing base](https://en.wikipedia.org/wiki/Trusted_computing_base) (TCB) को न्यूनतम करें, जो उन घटकों के समूह पर लागू वही विचार है जिनकी सटीकता पर सुरक्षा निर्भर है।

## उद्देश्य

सुरक्षा तंत्रों को पंक्ति-दर-पंक्ति निरीक्षण, पूर्ण परीक्षण, और आत्मविश्वास से तर्क करने के लिए पर्याप्त छोटा बनाएँ, हर उस सुविधा और पथ को हटाकर जिसकी सुरक्षा को सख़्ती से ज़रूरत नहीं।

## समस्या

एक भुगतान platform व्यापारियों को webhooks भेजता है और अपने card processor से webhooks प्राप्त करता है। आने वाले webhooks के लिए सत्यापन कोड छोटा शुरू हुआ: body का एक HMAC (hash-based message authentication code) गणना करें और इसकी एक header से तुलना करें। फिर आवश्यकताएँ एक-एक करके आईं। एक processor जो signatures एक अलग header में भेजता था। “लचीलेपन के लिए” एक दूसरा hash algorithm। hex के साथ-साथ एक base64 variant। एक पुराने भागीदार के लिए एक legacy मोड जो सत्यापन छोड़ देता था जब एक `X-Legacy-Partner` header मौजूद होता। staging में सत्यापन निष्क्रिय करने के लिए एक feature flag, एक environment variable से पढ़ा जो production में भी मौजूद है। retry तर्क जो एक JSON normalization कदम के बाद body को फिर से parse करता था, इसलिए सत्यापित bytes हस्ताक्षरित bytes नहीं थे।

हर जोड़ अलग से उचित था। साथ में उन्होंने एक दर्जन पथों के साथ 400 पंक्तियाँ बनाईं, जिनमें से अधिकांश केवल दुर्लभ परिस्थितियों में चलते हैं। “वैध signature स्वीकृत, अवैध अस्वीकृत” जाँचने वाला एक tester उनमें से दो चलाता है। एक attacker को बस एक पथ खोजना है जहाँ सत्यापन छोड़ा या कमज़ोर किया गया हो, और legacy header, staging flag, और normalization कदम हर एक एक देता है।

Saltzer और Schroeder ने 1975 में ठीक इसी कारण से इस सिद्धांत को नाम दिया। एक सिस्टम का सामान्य उपयोग उन पथों को चलाता है जो वैध पहुँच देते हैं; यह उन पथों को नहीं चलाता जिन्हें अवैध पहुँच से इनकार करना चाहिए। उन पथों में त्रुटियाँ तब तक अदृश्य रहती हैं जब तक कोई उन्हें नहीं खोजता, और पंक्ति-दर-पंक्ति निरीक्षण केवल तब व्यावहारिक है जब कम पंक्तियाँ हों।

## संदर्भ और प्रभावी कारक

- **आवश्यकताएँ जमा होती हैं।** हर भागीदार, किनारे का मामला, और migration एक और विकल्प माँगता है।
- **सामान्यता गुणवत्ता जैसी लगती है।** कॉन्फ़िगर करने योग्य algorithms, pluggable प्रारूप, और fallbacks feature कोड में अच्छी engineering जैसे दिखते हैं।
- **दुर्लभ पथ अपरीक्षित पथ हैं।** महीने में एक बार चलने वाला कोड वह कोड है जिसे हाल में किसी ने नहीं देखा।
- **जटिलता अंतःक्रियाएँ छिपाती है।** दो अलग-अलग सुरक्षित विकल्प मिलकर एक असुरक्षित बन सकते हैं।
- **कुछ जटिलता आवश्यक है।** key rotation, algorithm migration, और पश्च संगतता वास्तविक ज़रूरतें हैं, और अन्यथा दिखावा करना जटिलता को कहीं और धकेलता है।
- **सरलता प्रयास लेती है।** एक विकल्प को ना कहना, या एक legacy मोड हटाना, बातचीत का समय लेता है।

## समाधान

सुरक्षा तंत्र को एक अलग, छोटे घटक के रूप में मानें और उसके छोटेपन की सक्रिय रूप से रक्षा करें:

- **इसे अलग करें।** सुरक्षा-महत्वपूर्ण तर्क (प्रमाणीकरण, प्राधिकरण, signature जाँचें, sandbox सीमाएँ) को एक संकीर्ण interface वाले एक छोटे module में रखें, इसके इर्द-गिर्द के feature कोड से अलग।
- **एक तरीक़े का समर्थन करें।** एक algorithm, एक प्रारूप, एक header, एक कोड पथ। एक दूसरा केवल तब जोड़ें जब एक ठोस आवश्यकता उसकी माँग करे, और migration समाप्त होने पर पहला हटा दें।
- **विकल्पों को डिफ़ॉल्ट रूप से बंद करने के बजाय हटाएँ।** एक निष्क्रिय असुरक्षित मोड अभी भी एक मोड है, एक misconfiguration से पहुँच योग्य।
- **अच्छी तरह समझे primitives पसंद करें।** अपना लिखने के बजाय एक मानक library की constant-time तुलना और HMAC उपयोग करें।
- **इसे पूरी तरह परखने योग्य बनाएँ।** तंत्र इतना छोटा होना चाहिए कि आप इसके पथ गिना सकें और हर एक को परख सकें, हर इनकार सहित।

प्रतिभागी हैं:

- **सुरक्षा तंत्र**: छोटा module जो सुरक्षा निर्णय लेता है।
- **Interface**: संकीर्ण सतह जिसके ज़रिए बाक़ी सिस्टम इसका उपयोग करता है।
- **Feature कोड**: बाक़ी सब कुछ, जो जितना समृद्ध चाहिए हो सकता है, क्योंकि यह भरोसेमंद आधार से बाहर है।

## संरचना

```mermaid
flowchart LR
    subgraph Untrusted["Feature code (large, changes often)"]
        Handler["Webhook handler"]
        Parsing["JSON parsing and business logic"]
    end
    subgraph TCB["Security mechanism (small, changes rarely)"]
        Verify["verifyWebhook(rawBody, headers, now)"]
    end
    Handler -->|raw bytes, headers| Verify
    Verify -->|verified or rejected| Handler
    Handler -->|only after verification| Parsing
```

handler कच्चे bytes और headers को एक अकेले सत्यापन फ़ंक्शन को पास करता है और एक हाँ या ना पर कार्य करता है। parsing, routing, और व्यावसायिक तर्क सत्यापन सफल होने के बाद ही होते हैं, इसलिए उनकी कोई जटिलता भरोसेमंद आधार के अंदर नहीं बैठती।

## उदाहरण

यहाँ टीम द्वारा economy of mechanism लागू करने के बाद webhook verifier है। यह एक algorithm, एक header, एक encoding, और केवल rotation के दौरान दो secrets का समर्थन करता है। यह किसी भी parsing से पहले, प्राप्त कच्चे bytes को सत्यापित करता है।

```typescript
import { createHmac, timingSafeEqual } from "node:crypto";

export type VerifyResult = { ok: true } | { ok: false; reason: "missing-header" | "malformed-header" | "stale" | "bad-signature" };

const HEADER = "x-signature";        // format: t=<unix seconds>,v1=<hex sha256 hmac>
const TOLERANCE_SECONDS = 300;

export function verifyWebhook(
  rawBody: Uint8Array,
  headers: Readonly<Record<string, string | undefined>>,
  secrets: readonly string[],         // current secret, plus the previous one during rotation
  nowSeconds: number,
): VerifyResult {
  const header = headers[HEADER];
  if (!header) return { ok: false, reason: "missing-header" };

  const match = /^t=(\d{1,12}),v1=([0-9a-f]{64})$/.exec(header);
  if (!match) return { ok: false, reason: "malformed-header" };

  const timestamp = Number(match[1]);
  if (Math.abs(nowSeconds - timestamp) > TOLERANCE_SECONDS) return { ok: false, reason: "stale" };

  const received = Buffer.from(match[2], "hex");
  for (const secret of secrets) {
    const expected = createHmac("sha256", secret).update(`${timestamp}.`).update(rawBody).digest();
    if (timingSafeEqual(expected, received)) return { ok: true };
  }
  return { ok: false, reason: "bad-signature" };
}
```

handler इसे payload को कुछ और छूने से पहले एक द्वार के रूप में उपयोग करता है।

```typescript
interface IncomingRequest { rawBody: Uint8Array; headers: Record<string, string | undefined> }
interface PaymentEvent { id: string; type: "charge.succeeded" | "charge.refunded"; chargeId: string }

declare function loadWebhookSecrets(): readonly string[];
declare function handlePaymentEvent(event: PaymentEvent): Promise<void>;

export async function onProcessorWebhook(req: IncomingRequest): Promise<{ status: number }> {
  const result = verifyWebhook(req.rawBody, req.headers, loadWebhookSecrets(), Math.floor(Date.now() / 1000));
  if (!result.ok) {
    console.warn("webhook rejected", { reason: result.reason });
    return { status: 401 };
  }
  const event = JSON.parse(new TextDecoder().decode(req.rawBody)) as PaymentEvent;
  await handlePaymentEvent(event);
  return { status: 200 };
}
```

क्योंकि तंत्र चार इनपुटों का एक शुद्ध फ़ंक्शन है, इसके tests हर पथ को कवर कर सकते हैं, हर इनकार सहित:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

const body = new TextEncoder().encode('{"id":"evt_1","type":"charge.succeeded","chargeId":"ch_9"}');
const sign = (secret: string, t: number) =>
  `t=${t},v1=${createHmac("sha256", secret).update(`${t}.`).update(body).digest("hex")}`;

test("every path of verifyWebhook", () => {
  const now = 1_765_400_000;
  assert.deepEqual(verifyWebhook(body, {}, ["s1"], now), { ok: false, reason: "missing-header" });
  assert.deepEqual(verifyWebhook(body, { "x-signature": "v1=abc" }, ["s1"], now), { ok: false, reason: "malformed-header" });
  assert.deepEqual(verifyWebhook(body, { "x-signature": sign("s1", now - 301) }, ["s1"], now), { ok: false, reason: "stale" });
  assert.deepEqual(verifyWebhook(body, { "x-signature": sign("other", now) }, ["s1"], now), { ok: false, reason: "bad-signature" });
  assert.deepEqual(verifyWebhook(body, { "x-signature": sign("s1", now) }, ["s1"], now), { ok: true });
  assert.deepEqual(verifyWebhook(body, { "x-signature": sign("old", now) }, ["new", "old"], now), { ok: true }); // rotation
});
```

इसकी 400-पंक्ति version से तुलना करें। कोई legacy bypass नहीं, क्योंकि पुराने भागीदार को migrate किया गया और मोड हटाया गया। कोई algorithm विकल्प नहीं, इसलिए कोई attacker एक कमज़ोर नहीं चुन सकता। कोई environment flag नहीं, इसलिए staging और production एक ही कोड चलाते हैं, और staging को इसके बजाय अपना secret मिलता है। सत्यापन कच्चे bytes पर चलता है, इसलिए कोई normalization कदम सत्यापित डेटा को हस्ताक्षरित डेटा से भिन्न नहीं बना सकता। webhook प्रामाणिकता के लिए पूरा भरोसेमंद आधार लगभग 25 पंक्तियाँ है जिन्हें एक समीक्षक दो मिनट में पढ़ सकता है।

## कब उपयोग करें

- प्रमाणीकरण, प्राधिकरण, signature सत्यापन, session संभालना, और कोई भी कोड जो तय करता है कि इनपुट पर भरोसा करना है या नहीं।
- sandboxes, भरोसा सीमाओं पर parsers, और कुछ भी जो एक विशेषाधिकार प्राप्त संदर्भ में अविश्वसनीय डेटा संभालता है।
- cryptographic protocol डिज़ाइन और configuration, जहाँ हर अतिरिक्त विकल्प ऐतिहासिक रूप से downgrade हमलों का एक स्रोत रहा है।
- एक सुरक्षा घटक की समीक्षा करते समय जिसमें समय के साथ विकल्प, मोड, या flags उग आए हैं।
- एक सुरक्षा सुविधा बनाने और एक छोटी, अच्छी तरह समीक्षित library अपनाने के बीच चुनते समय।

## कब उपयोग न करें

- इसे पूरे application पर उसी सख़्ती से लागू न करें। feature कोड उतना समृद्ध हो सकता है जितना उत्पाद को चाहिए; मुद्दा इसे भरोसेमंद आधार से बाहर रखना है।
- आवश्यक लचीलापन न हटाएँ। key rotation (ऊपर की दो-secret सूची) और algorithm migration वास्तविक आवश्यकताएँ हैं; उन्हें काम करने वाले सबसे छोटे तंत्र से समर्थित करें, और migration होने पर पुराना पथ हटा दें।
- सरल को भोले से भ्रमित न करें। एक छोटा तंत्र जो replay सुरक्षा छोड़ता है या एक non-constant-time तुलना उपयोग करता है छोटा और ग़लत है।
- न्यूनतावाद के लिए स्वतंत्र परतों का बलिदान न करें। [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/) जान-बूझकर तंत्र जोड़ता है; परतें हटाने के बजाय हर परत को सरल रखें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| छोटे तंत्रों की पूरी तरह समीक्षा और परीक्षण किया जा सकता है | कुछ भागीदार और legacy clients समर्थन खो देते हैं |
| कम विकल्पों का मतलब कम downgrade और भ्रम हमले | सुविधाओं को ना कहने के लिए संगठनात्मक समर्थन चाहिए |
| दुर्लभ पथ bugs छिपाने के बजाय ग़ायब हो जाते हैं | कम लचीलेपन का मतलब बाद में विघटनकारी migrations हो सकता है |
| समझाना, audit करना, और औपचारिक रूप से सत्यापित करना आसान | जटिलता को तंत्र से बाहर धकेलना उसे कॉलरों तक ले जा सकता है |
| तेज़ घटना प्रतिक्रिया: देखने के लिए कम जगहें | सरलता टीमों को अपने primitives लिखने के लिए लुभा सकती है |

केंद्रीय तनाव लचीलेपन और आश्वासन के बीच है। एक सुरक्षा तंत्र में आपका जोड़ा हर विकल्प इसे एक और कॉलर के लिए उपयोगी और उन सभी के लिए भरोसा करने में कठिन बनाता है। इसे भरोसेमंद आधार और बाक़ी सब कुछ के बीच एक सख़्त रेखा खींचकर हल करें: भरोसेमंद आधार छोटा और उबाऊ रहता है, लचीलापन इसके बाहर रहता है, और कोई भी बदलाव जो भरोसेमंद आधार को बढ़ाता है एक सुरक्षा समीक्षा पाता है इस स्पष्ट प्रश्न के साथ “क्या हम एक पथ जोड़े बिना यह ज़रूरत पूरी कर सकते हैं?”

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पथ गिनें, पंक्तियाँ नहीं।** छह flags वाला एक छोटा फ़ंक्शन एक पथ वाले एक लंबे फ़ंक्शन से अधिक जटिल है।
- **legacy मोड एक समय-सारणी पर हटाएँ।** हर संगतता मोड का एक स्वामी और एक समाप्ति तिथि होनी चाहिए।
- **“सुरक्षा निष्क्रिय करें” स्विच से बचें।** जाँचें बंद करने वाले एक flag के बजाय प्रति वातावरण अलग credentials उपयोग करें।
- **parsing से पहले सत्यापित करें।** सुरक्षा तंत्र को कच्चे इनपुट पर चलाएँ, फिर parse करें। parsers बड़े हैं और भरोसेमंद आधार का हिस्सा नहीं।
- **मानक primitives का पुनः उपयोग करें।** `timingSafeEqual` और `createHmac` छोटे, समीक्षित, और बनाए रखे गए हैं। कस्टम cryptography मितव्ययिता का विपरीत है।
- **इसे सामान्य सिद्धांत से जोड़ें।** [इसे सरल रखें](../इसे-सरल-रखें/) हर जगह लागू होता है; economy of mechanism इसे बाक़ी सब कुछ की रक्षा करने वाले कोड पर विशेष बल से लागू करता है। [गॉल का नियम](../गॉल-का-नियम/) समझाता है कि काम करने वाले सरल तंत्र पहले क्यों आने की प्रवृत्ति रखते हैं।
- **विशेषाधिकार प्राप्त कोड को अलग करें।** [प्रिविलेज सेपरेशन](../प्रिविलेज-सेपरेशन/) एक program के उस हिस्से को सिकोड़ता है जो प्राधिकार के साथ चलता है, जो प्रक्रिया स्तर पर economy of mechanism है।

## ज्ञात उपयोग

- वायरगार्ड को जान-बूझकर छोटे codebase और cryptographic primitives के एक अकेले निश्चित समूह के साथ डिज़ाइन किया गया, IPsec और OpenVPN के कॉन्फ़िगर करने योग्य cipher suites के विपरीत; इसका paper समीक्षा-योग्यता को एक लक्ष्य के रूप में उद्धृत करता है।
- एसईएल4 microkernel अपने भरोसेमंद kernel को इतना छोटा रखता है कि इसके कार्यान्वयन को एक विनिर्देश के विरुद्ध औपचारिक रूप से सत्यापित किया गया है।
- डैनियल J. Bernstein का qmail mail server विशेषाधिकार के साथ अविश्वसनीय इनपुट संभालने वाले कोड को न्यूनतम करने के लिए संरचित था, और इसकी सुरक्षा पर उनका पुनरावलोकन बचाव जोड़ने के बजाय कोड हटाने के पक्ष में तर्क देता है।
- टीएलएस 1.3 ने पहले के versions में मौजूद कई विकल्प हटाए, static RSA key exchange और renegotiation सहित, protocol की हमला सतह घटाते हुए।
- ओपनएसएसएल में [Heartbleed](https://en.wikipedia.org/wiki/Heartbleed) कमज़ोरी TLS heartbeat extension के कार्यान्वयन में थी, एक शायद ही कभी ज़रूरी सुविधा, और इसे अक्सर छोटे सुरक्षा तंत्रों के पक्ष में एक तर्क के रूप में उद्धृत किया जाता है।

## संबंधित पैटर्न

- [इसे सरल रखें](../इसे-सरल-रखें/): सामान्य डिज़ाइन सिद्धांत; economy of mechanism इसका सुरक्षा-महत्वपूर्ण रूप है।
- [पूर्ण मध्यस्थता](../पूर्ण-मध्यस्थता/): हर पहुँच की मध्यस्थता करने वाला reference monitor सत्यापित करने के लिए पर्याप्त छोटा होना चाहिए।
- [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/): परतें जोड़ने वाला प्रतिभार; हर एक को मितव्ययी रखें।
- [खुला डिज़ाइन](../खुला-डिज़ाइन/): छोटे तंत्र प्रकाशित करने और दूसरों के लिए समीक्षा करने में आसान हैं।
- [फ़ेल-सेफ़ डिफ़ॉल्ट](../फ़ेल-सेफ़-डिफ़ॉल्ट/): बाक़ी सब कुछ अस्वीकार के साथ एक छोटा allow पथ निर्णय तर्क में economy of mechanism है।
- [प्रिविलेज सेपरेशन](../प्रिविलेज-सेपरेशन/): एक program को विभाजित करके भरोसेमंद आधार को सिकोड़ता है।
- [गॉल का नियम](../गॉल-का-नियम/): काम करने वाले जटिल सिस्टम उन सरल सिस्टमों से विकसित होते हैं जो काम करते थे।

## संदर्भ और आगे पढ़ने के लिए

- Jerome H. Saltzer और Michael D. Schroeder, “The Protection of Information in Computer Systems”, *Proceedings of the IEEE*, 63(9), 1975। <https://doi.org/10.1109/PROC.1975.9939>
- Bruce Schneier, “A Plea for Simplicity”, *Information Security*, नवंबर 1999। <https://www.schneier.com/essays/archives/1999/11/a_plea_for_simplicit.html>
- Daniel J. Bernstein, “Some thoughts on security after ten years of qmail 1.0”, 2007। <https://cr.yp.to/qmail/qmailsec-20071101.pdf>
- Jason A. Donenfeld, “WireGuard: Next Generation Kernel Network Tunnel”, Network and Distributed System Security Symposium (NDSS), 2017। <https://www.wireguard.com/papers/wireguard.pdf>
- Gerwin Klein और अन्य, “seL4: Formal Verification of an OS Kernel”, Proceedings of the 22nd ACM Symposium on Operating Systems Principles (SOSP), 2009।
- Eric Rescorla, “The Transport Layer Security (TLS) Protocol Version 1.3”, RFC 8446, 2018। <https://www.rfc-editor.org/rfc/rfc8446>
- MITRE, “CWE-637: Unnecessary Complexity in Protection Mechanism (Not Using 'Economy of Mechanism')”। <https://cwe.mitre.org/data/definitions/637.html>
- Ross Anderson, *Security Engineering: A Guide to Building Dependable Distributed Systems*, तीसरा संस्करण, Wiley, 2020। <https://www.cl.cam.ac.uk/~rja14/book.html>
- Wikipedia, “Trusted computing base”। <https://en.wikipedia.org/wiki/Trusted_computing_base>
