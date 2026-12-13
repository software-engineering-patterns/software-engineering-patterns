---
title: खुला डिज़ाइन
slug: खुला-डिज़ाइन
category: security
kind: pattern
summary: एक सिस्टम को ऐसे डिज़ाइन करें कि यह तब भी सुरक्षित रहे जब attackers ठीक से जानते हों कि यह कैसे काम करता है, सुरक्षा केवल keys जैसे छोटे, बदलने योग्य secrets पर टिकी हो।
aliases:
  - खुला डिज़ाइन
  - ओपन डिज़ाइन
  - केरखॉफ़्स का सिद्धांत
  - Open Design
  - Kerckhoffs's Principle
  - Shannon's Maxim
  - No Security Through Obscurity
tags:
  - security
  - cryptography
  - design
  - saltzer-schroeder
related:
  - सीक्रेट-मैनेजमेंट
  - तंत्र-की-मितव्ययिता
  - थ्रेट-मॉडलिंग
  - डिफ़ेंस-इन-डेप्थ
  - सॉल्टेड-पासवर्ड-हैशिंग
  - एनवेलप-एन्क्रिप्शन
  - api-की
---
# खुला डिज़ाइन

## सारांश

Open design कहता है कि एक तंत्र की सुरक्षा उसके डिज़ाइन को गुप्त रखने पर निर्भर नहीं होनी चाहिए। मान लीजिए attacker के पास आपका source code, आपका protocol विनिर्देश, और आपके architecture diagrams हैं, और सुनिश्चित करें कि वे फिर भी एक गुप्त key, password, या token के बिना अंदर नहीं आ सकते। वे secrets छोटे, सुरक्षित करने में आसान, और लीक होने पर बदलने में आसान हैं; एक गुप्त डिज़ाइन इनमें से कुछ भी नहीं।

## अन्य नाम

[Kerckhoffs's principle](https://en.wikipedia.org/wiki/Kerckhoffs%27s_principle), Auguste Kerckhoffs के नाम पर, जिन्होंने इसे 1883 में सैन्य ciphers के लिए कहा। शैनन की सूक्ति (Shannon's maxim), Claude Shannon के बाद के पुनर्कथन के नाम पर कि शत्रु सिस्टम जानता है। इसके निषेध को आमतौर पर [security through obscurity](https://en.wikipedia.org/wiki/Security_through_obscurity) कहा जाता है।

## उद्देश्य

एक सिस्टम की सारी सुरक्षा उन secrets में रखें जो छोटे, डिज़ाइन से अलग करने योग्य, और rotate करने में सस्ते हैं, ताकि डिज़ाइन के प्रकटीकरण की कोई लागत न हो और सार्वजनिक समीक्षा इसे मज़बूत कर सके।

## समस्या

एक ticketing कंपनी password reset links बनाती है। एक developer, tokens संग्रहीत करने से सावधान, एक योजना गढ़ता है: link में उपयोगकर्ता का email पता और एक समाप्ति timestamp होता है, कोड में बेक किए एक स्थिरांक का उपयोग करके एक कस्टम XOR routine से “encrypted”, फिर base64-encoded। server parameter को decrypt करता है, timestamp जाँचता है, और उपयोगकर्ता को एक नया password सेट करने देता है। योजना में कोई डेटाबेस table नहीं, कोई key प्रबंधन नहीं, और यह अपठनीय दिखती है। टीम तर्क देती है कि कोई प्रारूप नहीं समझेगा।

कोई समझता है, और जल्दी। एक जिज्ञासु उपयोगकर्ता एक वर्ण से भिन्न पतों के लिए दो reset links माँगता है और outputs की तुलना करता है। XOR स्थिरांक एक दोपहर में निकल आता है। अब कोई भी किसी भी खाते के लिए एक वैध reset link बना सकता है, administrator के सहित। बदतर, सुधार एक key rotation नहीं: “key” algorithm था, जो हर deploy की गई version में compile है और पुराने builds, mobile apps, और हर developer laptop के git इतिहास में दृश्यमान है। कंपनी को तंत्र फिर से डिज़ाइन करना, हर बकाया link को अमान्य करना, और सोचना पड़ता है कि प्रारूप कितने समय से ज्ञात था।

विफलता यह नहीं कि डिज़ाइन लीक हुआ; डिज़ाइन हमेशा लीक होते हैं, पूर्व कर्मचारियों, decompiled binaries, open-source निर्भरताओं, और धैर्यपूर्ण प्रयोगों के ज़रिए। विफलता यह है कि डिज़ाइन ही secret था। Saltzer और Schroeder ने इसी कारण open design को अपने 1975 के सिद्धांतों में शामिल किया: एक तंत्र को उन संभावित attackers से गुप्त रखना अवास्तविक है जो सिस्टम का अध्ययन कर सकते हैं, और एक तंत्र जो उस गोपनीयता पर निर्भर है समझे जाते ही सारी सुरक्षा खो देता है।

## संदर्भ और प्रभावी कारक

- **डिज़ाइन लीक होते हैं।** source code साझा होता है, binaries reverse engineer होती हैं, और कर्मचारी आगे बढ़ जाते हैं। एक डिज़ाइन की गोपनीयता समय के साथ क्षय होती है और बहाल नहीं की जा सकती।
- **secrets को बदलने योग्य होना चाहिए।** जब एक secret उजागर होता है, तो आपको इसे मिनटों में बदलना होता है। आप मिनटों में एक protocol फिर से डिज़ाइन नहीं कर सकते।
- **समीक्षा दोष खोजती है, और attackers मुफ़्त में समीक्षा करते हैं।** एक गुप्त डिज़ाइन की समीक्षा केवल उसके लेखक करते हैं, जबकि प्रेरित attackers वैसे भी इसका विश्लेषण करते हैं।
- **अस्पष्टता सस्ती है और सुरक्षात्मक लगती है।** admin endpoint का नाम बदलना या version banners छिपाना कुछ नहीं लेता और अपरिष्कृत attackers को धीमा करता है।
- **प्रकाशन प्रमाण नहीं।** एक प्रकाशित डिज़ाइन अभी भी कमज़ोर, या जान-बूझकर कमज़ोर किया, हो सकता है अगर कोई योग्य व्यक्ति इसकी जाँच नहीं करता।
- **व्यावसायिक दबाव।** vendors कभी-कभी सुरक्षा तंत्रों को स्वामित्व वाले भेदकों के रूप में मानते हैं और प्रकटीकरण का विरोध करते हैं।

## समाधान

तंत्र को secret से अलग करें, फिर उन्हें अलग तरह से मानें:

- **तंत्र सार्वजनिक है।** algorithms, protocols, प्रारूप, और उन्हें लागू करने वाला कोड प्रकाशित किया या ज्ञात माना जा सकता है। in-house गढ़ी किसी भी चीज़ के बजाय मानक, सार्वजनिक रूप से विश्लेषित निर्माण (AES, SHA-256, HMAC, TLS, OAuth 2.0) पसंद करें।
- **secret छोटा और प्रबंधित है।** keys, passwords, और यादृच्छिक tokens सारी सुरक्षा रखते हैं। वे एक [cryptographically secure pseudorandom number generator](https://en.wikipedia.org/wiki/Cryptographically_secure_pseudorandom_number_generator) से उत्पन्न होते हैं, कोड के बाहर संग्रहीत, पहुँच-नियंत्रित, और rotate करने योग्य, आमतौर पर [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/) के ज़रिए।
- **rotation डिज़ाइन में है।** प्रारूप एक key पहचानकर्ता ले जाते हैं ताकि पुराने tokens अभी भी सत्यापित होते हुए एक नई key प्रस्तुत की जा सके, और एक पुरानी key सेवानिवृत्त की जा सके।
- **पूर्ण प्रकटीकरण के तहत परखें।** एक [थ्रेट मॉडलिंग](../थ्रेट-मॉडलिंग/) को मानना चाहिए कि attacker ने आपका कोड पढ़ा है। अगर एक हमला कोड के साथ काम करता है और केवल इसके बिना विफल होता है, तो डिज़ाइन अस्पष्टता पर निर्भर है।

प्रतिभागी हैं:

- **सार्वजनिक तंत्र**: algorithm, protocol, या कोड, सबको ज्ञात माना गया।
- **गुप्त parameter**: key या token, एकमात्र चीज़ जो attacker के पास नहीं होनी चाहिए।
- **Key संरक्षक**: secrets manager या key प्रबंधन सर्विस जो secret उत्पन्न, संग्रहीत, rotate, और audit करती है।
- **समीक्षक**: हर कोई जो तंत्र की जाँच कर सकता है, बाहरी शोधकर्ताओं और, अनिवार्य रूप से, attackers सहित।

## संरचना

```mermaid
flowchart LR
    subgraph Public["Public: design, code, format"]
        Format["Token format: random 256-bit value, stored as SHA-256 hash"]
        Code["Reset service code"]
    end
    subgraph Secret["Secret: small and rotatable"]
        Token["The random token itself, sent only to the user"]
        Keys["Signing and database keys in a secrets manager"]
    end
    Code --> Format
    Code -->|reads at runtime| Keys
    Code -->|emails once| Token
```

बाईं ओर सब कुछ एक सार्वजनिक blog पर दिख सकता है। दाईं ओर सब कुछ छोटा, यादृच्छिक रूप से उत्पन्न, और बदलने योग्य है। एक attacker जो प्रारूप, कोड, और hash फ़ंक्शन जानता है उसे अभी भी एक 256-bit यादृच्छिक मान का अनुमान लगाना है, जो अव्यवहार्य है।

## उदाहरण

यहाँ open design के तहत फिर से डिज़ाइन किया password reset तंत्र है। इसकी सुरक्षा किसी के इस बात से अनजान होने पर निर्भर नहीं कि यह कैसे काम करता है: token यादृच्छिक है, server केवल इसका hash संग्रहीत करता है, tokens समाप्त होते हैं और एक-बार-उपयोग हैं, और कोड बिना बदलाव प्रकाशित किया जा सकता है।

```typescript
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

interface ResetRecord {
  tokenHash: Buffer;      // SHA-256 of the token; the token itself is never stored
  userId: string;
  expiresAt: Date;
  usedAt: Date | null;
}

interface ResetStore {
  insert(record: ResetRecord): Promise<void>;
  findByHash(tokenHash: Buffer): Promise<ResetRecord | null>;
  markUsed(tokenHash: Buffer, at: Date): Promise<boolean>; // atomic: false if already used
  invalidateAllFor(userId: string): Promise<void>;
}

interface Mailer { sendResetLink(email: string, url: string): Promise<void> }
interface Users {
  findByEmail(email: string): Promise<{ id: string; email: string } | null>;
  setPassword(userId: string, newPassword: string): Promise<void>; // hashes with a slow, salted function
}

const TOKEN_BYTES = 32;                 // 256 bits of entropy
const TOKEN_TTL_MS = 30 * 60_000;

const sha256 = (value: string) => createHash("sha256").update(value).digest();

export class PasswordResetService {
  constructor(
    private readonly users: Users,
    private readonly store: ResetStore,
    private readonly mailer: Mailer,
    private readonly baseUrl: string,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async requestReset(email: string): Promise<void> {
    const user = await this.users.findByEmail(email);
    if (!user) return; // same response either way, so the endpoint does not reveal accounts

    const token = randomBytes(TOKEN_BYTES).toString("base64url");
    await this.store.invalidateAllFor(user.id);
    await this.store.insert({
      tokenHash: sha256(token),
      userId: user.id,
      expiresAt: new Date(this.now().getTime() + TOKEN_TTL_MS),
      usedAt: null,
    });
    await this.mailer.sendResetLink(user.email, `${this.baseUrl}/reset?token=${token}`);
  }

  async completeReset(token: string, newPassword: string): Promise<"ok" | "invalid"> {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return "invalid";
    const hash = sha256(token);
    const record = await this.store.findByHash(hash);
    if (!record || !timingSafeEqual(record.tokenHash, hash)) return "invalid";
    if (record.usedAt !== null || record.expiresAt <= this.now()) return "invalid";
    if (!(await this.store.markUsed(hash, this.now()))) return "invalid"; // lost a race with another use

    await this.users.setPassword(record.userId, newPassword);
    await this.store.invalidateAllFor(record.userId);
    return "ok";
  }
}
```

एक HTTP handler से उपयोग साधारण है:

```typescript
declare const resets: PasswordResetService;

export async function postResetRequest(body: { email?: unknown }): Promise<{ status: number }> {
  if (typeof body.email === "string") await resets.requestReset(body.email.trim().toLowerCase());
  return { status: 202 }; // always accepted, whether or not the account exists
}

export async function postResetComplete(body: { token?: unknown; password?: unknown }): Promise<{ status: number }> {
  if (typeof body.token !== "string" || typeof body.password !== "string" || body.password.length < 12) {
    return { status: 400 };
  }
  return (await resets.completeReset(body.token, body.password)) === "ok" ? { status: 204 } : { status: 400 };
}
```

देखें कि एक attacker इस कोड को पढ़कर क्या पाता है: कुछ भी नहीं जो मदद करे। वे सीखते हैं कि tokens 32 यादृच्छिक bytes हैं, कि केवल उनके SHA-256 hashes संग्रहीत हैं, और कि tokens 30 मिनट बाद समाप्त होते हैं और एक बार काम करते हैं। किसी और का password reset करने के लिए, उन्हें अभी भी एक 256-bit मान का अनुमान लगाना है या पीड़ित का email बीच में रोकना है। डेटाबेस की एक पूरी प्रति भी केवल hashes देती है, जिनसे कोई उपयोग योग्य token पुनर्प्राप्त नहीं किया जा सकता। और अगर कुछ ग़लत होता है, मान लीजिए एक logging bug reset URLs को एक log file में लिखता है, तो प्रतिक्रिया परिचालन है, architectural नहीं: बकाया tokens को अमान्य करें और log ठीक करें। तंत्र नहीं बदलता।

## कब उपयोग करें

- कोई भी cryptographic डिज़ाइन: encryption, signatures, token प्रारूप, password भंडारण, key exchange।
- प्रमाणीकरण और session तंत्र, reset links, magic links, और API keys सहित।
- software जो उन लोगों को वितरित किया जाएगा जिन्हें आप नियंत्रित नहीं करते: mobile apps, desktop clients, firmware, browser कोड। मान लें कि इसे decompile किया जाएगा।
- open-source projects और कई योगदानकर्ताओं वाले आंतरिक platforms, जहाँ डिज़ाइन गुप्त नहीं रह सकता।
- ख़रीद: एक vendor की सुरक्षा का मूल्यांकन करते समय, उन तंत्रों को प्राथमिकता दें जो प्रलेखित और स्वतंत्र रूप से समीक्षित हैं।

## कब उपयोग न करें

- इसे “सब कुछ प्रकाशित करें” के रूप में न पढ़ें। keys, credentials, आंतरिक hostnames, और घटना विवरण secrets या संवेदनशील परिचालन डेटा हैं, और open design उन्हें सावधानी से सुरक्षित करने को कहता है।
- इसका उपयोग अस्पष्टता के हर रूप को अस्वीकार करने के लिए न करें। version banners छिपाना, गैर-डिफ़ॉल्ट admin paths उपयोग करना, या detection नियमों को निजी रखना [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/) की एक परत के रूप में घर्षण जोड़ सकता है। नियम केवल यह है कि ऐसे उपाय कभी वह नहीं होने चाहिए जिस पर सुरक्षा निर्भर हो।
- प्रकाशन को सत्यापन न मानें। एक डिज़ाइन जो सार्वजनिक लेकिन असमीक्षित है, या केवल उसके लेखकों द्वारा समीक्षित, कम लाभ पाता है। अपना प्रकाशित करने और उम्मीद करने के बजाय कि कोई इसे जाँचेगा, मानक, व्यापक रूप से विश्लेषित निर्माण उपयोग करें।
- धोखाधड़ी और दुरुपयोग पहचान एक आंशिक अपवाद है: सटीक thresholds और संकेत प्रकाशित करना विरोधियों को अपना व्यवहार समायोजित करने में मदद करता है। scoring विवरण निजी रखें, जबकि सुनिश्चित करें कि अंतर्निहित पहुँच नियंत्रण उन पर निर्भर न हों।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| डिज़ाइन के प्रकटीकरण की कोई लागत नहीं | वास्तविक key प्रबंधन चाहिए, जो प्रयास लेता है |
| समझौता एक secret rotate करके ठीक होता है, फिर से डिज़ाइन करके नहीं | सार्वजनिक डिज़ाइन attackers को विश्लेषण में बढ़त देते हैं |
| बाहरी समीक्षा और मानक primitives से लाभ | सक्षम समीक्षा के बिना प्रकाशन झूठा आराम देता है |
| छोटे, सुपरिभाषित secrets को प्रोत्साहित करता है जिनका audit किया जा सके | कुछ बचाव (धोखाधड़ी नियम, honeypots) प्रकाशित होने पर मूल्य खोते हैं |
| वितरित software के लिए काम करता है जिसे reverse engineer किया जाएगा | vendors एक कथित स्वामित्व लाभ खोते हैं |

केंद्रीय तनाव इस बीच है कि प्रकटीकरण attackers को क्या देता है और रक्षकों को क्या देता है। एक सार्वजनिक डिज़ाइन attackers को इसे आराम से अध्ययन करने देता है, लेकिन वे इसे वैसे भी अध्ययन करेंगे, reverse engineering और प्रयोग के ज़रिए। प्रकाशन जो जोड़ता है वह रक्षकों द्वारा समीक्षा और एक key rotate करके उबरने की क्षमता है। इसे तंत्र को सार्वजनिक और secret को निजी बनाकर, उन निर्माणों का उपयोग करके जिन पर कई विशेषज्ञ पहले ही हमला कर चुके हैं, और अस्पष्टता को केवल एक फेंकने योग्य अतिरिक्त परत के रूप में रखकर हल करें जिसके खोने पर आप मुश्किल से ध्यान देंगे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **मानक primitives उपयोग करें।** कस्टम ciphers या encodings के बजाय जाँची libraries और निर्माण पसंद करें। Base64 और XOR encodings हैं, encryption नहीं।
- **secrets ठीक से उत्पन्न करें।** `crypto.randomBytes` या Web Crypto API उपयोग करें, कभी `Math.random`, timestamps, या उपयोगकर्ता डेटा नहीं।
- **verifiers संग्रहीत करें, secrets नहीं।** tokens और API keys के hashes संग्रहीत करें, और passwords के धीमे, salted hashes ([सॉल्टेड पासवर्ड हैशिंग](../सॉल्टेड-पासवर्ड-हैशिंग/) और [API की](../api-की/) देखें)।
- **अपनी keys को version करें।** tokens और ciphertexts में एक key पहचानकर्ता शामिल करें, ताकि आप बिना downtime के rotate कर सकें। [एनवेलप एन्क्रिप्शन](../एनवेलप-एन्क्रिप्शन/) डेटा keys rotate करना व्यावहारिक बनाता है।
- **प्रकटीकरण परीक्षण चलाएँ।** डिज़ाइन समीक्षा में, पूछें: “अगर यह repository कल सार्वजनिक हो, तो हमें क्या बदलना होगा?” “कुछ नहीं” के अलावा कुछ भी डिज़ाइन में छिपे एक secret की ओर इशारा करता है।
- **economy of mechanism याद रखें।** छोटे डिज़ाइन प्रकाशित करने और समीक्षा करने में आसान हैं; [तंत्र की मितव्ययिता](../तंत्र-की-मितव्ययिता/) देखें।
- **समीक्षा आमंत्रित करें।** एक प्रकटीकरण संपर्क वाली सुरक्षा policies, और [bug bounty programs](https://en.wikipedia.org/wiki/Bug_bounty_program), बाहरी ध्यान को सुधारों में बदलते हैं।

## ज्ञात उपयोग

- एडवांस्ड Encryption Standard को NIST ने एक सार्वजनिक प्रतियोगिता के ज़रिए चुना, उम्मीदवार algorithms का cryptographic समुदाय द्वारा खुले रूप से विश्लेषण किया गया; SHA-3 उसी तरह चुना गया।
- टीएलएस, SSH, और OAuth 2.0 सार्वजनिक IETF दस्तावेज़ों में निर्दिष्ट और open-source libraries में लागू हैं, और उनकी सुरक्षा keys और credentials पर टिकी है।
- सिग्नल Protocol सार्वजनिक रूप से प्रलेखित है और प्रकाशित शैक्षणिक विश्लेषण का विषय रहा है।
- डीवीडी के लिए [Content Scramble System](https://en.wikipedia.org/wiki/Content_Scramble_System), GSM cipher A5/1, और MIFARE Classic cards में [Crypto-1](https://en.wikipedia.org/wiki/Crypto-1) cipher सभी गुप्त रखे गए थे और सभी reverse engineer होने के बाद तोड़े गए, जो open design के लिए क्लासिक तर्क है।
- [Dual_EC_DRBG](https://en.wikipedia.org/wiki/Dual_EC_DRBG) यादृच्छिक संख्या जनरेटर प्रकाशित और मानकीकृत था, फिर भी व्यापक रूप से एक backdoor रखने का संदेह था, एक अनुस्मारक कि open design को वास्तविक, संशयी समीक्षा चाहिए।

## संबंधित पैटर्न

- [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/): उन छोटे secrets को सुरक्षित और rotate करता है जिन पर open design निर्भर है।
- [तंत्र की मितव्ययिता](../तंत्र-की-मितव्ययिता/): छोटे, सरल तंत्र प्रकाशित और सत्यापित करने में आसान हैं।
- [थ्रेट मॉडलिंग](../थ्रेट-मॉडलिंग/): को एक ऐसे attacker को मानना चाहिए जो डिज़ाइन जानता है।
- [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/): जहाँ अस्पष्टता एक अतिरिक्त परत के रूप में दिख सकती है, कभी एकमात्र के रूप में नहीं।
- [सॉल्टेड पासवर्ड हैशिंग](../सॉल्टेड-पासवर्ड-हैशिंग/): एक सार्वजनिक, मानक तंत्र जिसकी सुरक्षा password और प्रति-उपयोगकर्ता salts पर टिकी है।
- [एनवेलप एन्क्रिप्शन](../एनवेलप-एन्क्रिप्शन/): keys को ऐसे संरचित करता है कि उन्हें सार्वजनिक डिज़ाइन को छुए बिना rotate किया जा सके।
- [API की](../api-की/): एक गुप्त credential जिसका प्रारूप और सत्यापन सार्वजनिक हो सकता है।

## संदर्भ और आगे पढ़ने के लिए

- Jerome H. Saltzer और Michael D. Schroeder, “The Protection of Information in Computer Systems”, *Proceedings of the IEEE*, 63(9), 1975। <https://doi.org/10.1109/PROC.1975.9939>
- Auguste Kerckhoffs, “La cryptographie militaire”, *Journal des sciences militaires*, 1883। Fabien Petitcolas scans और एक प्रतिलेखन बनाए रखते हैं। <https://www.petitcolas.net/kerckhoffs/>
- Claude E. Shannon, “Communication Theory of Secrecy Systems”, *Bell System Technical Journal*, 28(4), 1949।
- Bruce Schneier, “Secrecy, Security, and Obscurity”, *Crypto-Gram*, 15 मई 2002। <https://www.schneier.com/crypto-gram/archives/2002/0515.html>
- James Nechvatal और अन्य, “Report on the Development of the Advanced Encryption Standard (AES)”, National Institute of Standards and Technology, 2000। <https://www.nist.gov/publications/report-development-advanced-encryption-standard-aes>
- MITRE, “CWE-656: Reliance on Security Through Obscurity”। <https://cwe.mitre.org/data/definitions/656.html>
- Ross Anderson, *Security Engineering: A Guide to Building Dependable Distributed Systems*, तीसरा संस्करण, Wiley, 2020। <https://www.cl.cam.ac.uk/~rja14/book.html>
- Eric S. Raymond, *The Cathedral and the Bazaar*, O'Reilly, 1999।
- Wikipedia, “Kerckhoffs's principle”। <https://en.wikipedia.org/wiki/Kerckhoffs%27s_principle>
