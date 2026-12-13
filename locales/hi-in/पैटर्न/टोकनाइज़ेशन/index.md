---
title: टोकनाइज़ेशन
slug: टोकनाइज़ेशन
category: security
kind: pattern
summary: card number जैसे एक संवेदनशील मान को एक अर्थहीन सरोगेट token से बदलें, और वास्तविक मान को एक कसकर संरक्षित vault में रखें जिससे केवल कुछ कॉलर पूछ सकते हैं।
aliases:
  - टोकनाइज़ेशन
  - टोकनीकरण
  - डेटा टोकनीकरण
  - टोकन वॉल्ट
  - Tokenization
  - Data Tokenization
  - Token Vault
tags:
  - data-protection
  - pci-dss
  - privacy
  - compliance
related:
  - एनवेलप-एन्क्रिप्शन
  - सीक्रेट-मैनेजमेंट
  - न्यूनतम-विशेषाधिकार-का-सिद्धांत
  - डिफ़ेंस-इन-डेप्थ
  - ऑडिट-ट्रेल
  - पूर्ण-मध्यस्थता
  - ज़ीरो-ट्रस्ट-आर्किटेक्चर
---
# टोकनाइज़ेशन

## सारांश

Tokenization एक संवेदनशील मान (एक card number, एक राष्ट्रीय ID, एक बैंक खाता) को token कहे जाने वाले एक यादृच्छिक सरोगेट से बदलता है। token आपके डेटाबेस, logs, queues, और analytics से बहता है जबकि वास्तविक मान केवल एक छोटे, भारी रूप से संरक्षित token vault में रहता है। जो सिस्टम केवल tokens रखते हैं उनके पास चुराने लायक कुछ नहीं होता, जो आपके जोखिम और आपके अनुपालन दायरे दोनों को घटाता है।

## अन्य नाम

डेटा टोकनीकरण (data tokenization), टोकन वॉल्ट (token vault)। इसे compilers या प्राकृतिक भाषा प्रसंस्करण में tokenization (पाठ को शाब्दिक इकाइयों में विभाजित करना) से, या प्रमाणीकरण के लिए उपयोग किए bearer tokens से भ्रमित न करें, जिन्हें catalog [एक्सेस टोकन](../एक्सेस-टोकन/) के तहत कवर करता है।

## उद्देश्य

संवेदनशील डेटा को जितने हो सके उतने सिस्टमों से हटाएँ, उसे एक ऐसे मान से बदलकर जिसका कोई शोषण योग्य अर्थ नहीं, जबकि उन कुछ प्रक्रियाओं के लिए मूल तक एक नियंत्रित, audited पथ रखें जिन्हें वास्तव में इसकी ज़रूरत है।

## समस्या

एक subscription व्यवसाय की कल्पना करें जो ग्राहकों से हर महीने शुल्क लेता है। billing कोड के पहले संस्करण ने [primary account number](https://en.wikipedia.org/wiki/Payment_card_number) (PAN) को `customers` table में संग्रहीत किया ताकि नवीनीकरण job उससे शुल्क ले सके। फिर ग्राहक support फ़ाइल पर card देखना चाहता था, इसलिए PAN support उपकरण की read replica में चला गया। data warehouse ने table को हर रात कॉपी किया। एक debugging session ने logs में अनुरोध bodies जोड़ दीं, और अब card numbers log index में भी बैठे हैं।

उनमें से हर सिस्टम अब [Payment Card Industry Data Security Standard](https://en.wikipedia.org/wiki/Payment_Card_Industry_Data_Security_Standard) (PCI DSS) के दायरे में है। हर एक को network विभाजन, पहुँच समीक्षाएँ, विश्राम में encryption, त्रैमासिक scans, और एक auditor का ध्यान चाहिए। इससे भी बुरा, उनमें से किसी का भी breach (एक लीक warehouse credential, एक ग़लत configured log bucket) वास्तविक cards उजागर करता है।

column को encrypt करना मदद करता है, लेकिन केवल थोड़ा। column पढ़ने वाली हर सर्विस को key चाहिए, इसलिए key उतनी ही व्यापक रूप से फैलती है जितना डेटा फैला, और एक हमलावर जो उनमें से एक सर्विस से समझौता करता है दोनों पाता है।

## संदर्भ और प्रभावी कारक

- **अधिकांश सिस्टमों को एक reference चाहिए, मान नहीं।** billing को “ग्राहक 42 का card” चाहिए, analytics को “वही card दो बार उपयोग हुआ” चाहिए, support को “Visa जो 4242 पर समाप्त होता है” चाहिए। लगभग किसी को पूरा PAN नहीं चाहिए।
- **अनुपालन दायरा डेटा का अनुसरण करता है।** PCI DSS के तहत, कोई भी सिस्टम जो cardholder डेटा संग्रहीत, संसाधित, या प्रेषित करता है, या इसकी सुरक्षा को प्रभावित कर सकता है, दायरे में है। PANs को छूने वाले कम सिस्टमों का मतलब एक छोटा, सस्ता audit है।
- **स्वरूप पहले से तय हैं।** पुराने schemas, सत्यापन नियम, और साझेदार files एक 16-अंकीय संख्या की अपेक्षा करते हैं। हर column को एक अपारदर्शी blob में बदलना महँगा है।
- **कुछ प्रक्रियाओं को मूल पुनर्प्राप्त करना होगा।** एक card से शुल्क लेना, एक refund जारी करना, या एक क़ानूनी अनुरोध पूरा करना वास्तविक मान चाहता है।
- **joins और deduplication मायने रखते हैं।** विश्लेषक जानना चाहते हैं कि क्या दो ऑर्डरों ने इसे देखे बिना एक ही card उपयोग किया।
- **vault एक लक्ष्य बन जाता है।** सारे secrets को एक जगह केंद्रित करना उस जगह को आपके द्वारा चलाया सबसे मूल्यवान सिस्टम बनाता है।

## समाधान

एक vault के सामने एक tokenization सर्विस रखें। जब संवेदनशील डेटा आपके सिस्टम में प्रवेश करता है, तो इसे सीधे सर्विस पर भेजें, जो इसे (encrypted) संग्रहीत करती है और एक token लौटाती है। downstream सब कुछ token संग्रहीत और पास करता है। केवल अधिकृत कॉलरों की एक छोटी सूची detokenize कर सकती है, और हर detokenization log होता है।

token का मूल से कोई गणितीय संबंध नहीं है। यही tokenization को encryption से अलग करता है: एक ciphertext को कोई भी decrypt कर सकता है जो key प्राप्त करता है, जबकि एक यादृच्छिक token को केवल vault से पूछकर हल किया जा सकता है। कुछ उत्पाद एक lookup table के बिना tokens उत्पन्न करने के लिए [format-preserving encryption](https://en.wikipedia.org/wiki/Format-preserving_encryption) उपयोग करते हैं (“vaultless tokenization”); वे tokens वास्तव में ciphertexts हैं, और उनकी सुरक्षा key पर टिकी है, इसलिए उनके साथ वैसी ही सावधानी बरतें जैसी आप encrypted डेटा को देंगे।

प्रतिभागी हैं:

- **Capture बिंदु**: form, terminal, या API endpoint जहाँ संवेदनशील मान पहली बार आता है। आदर्श रूप से यह मान को सीधे tokenization सर्विस पर भेजता है (उदाहरण के लिए, एक भुगतान provider का hosted field), ताकि आपके अपने servers इसे कभी न देखें।
- **Tokenization सर्विस**: tokens जारी करती है, लागू करती है कि कौन detokenize कर सकता है, और हर अनुरोध को एक [ऑडिट ट्रेल](../ऑडिट-ट्रेल/) में दर्ज करती है।
- **Vault**: tokens को encrypted मूलों पर map करने वाला store, साथ ही deduplication के लिए एक keyed fingerprint index।
- **Token उपभोक्ता**: हर दूसरा सिस्टम। वे tokens संग्रहीत और तुलना करते हैं और कभी मूल नहीं देखते।
- **Detokenize करने वाले कॉलर**: कुछ प्रक्रियाएँ (मान लीजिए, payment gateway connector) जिनके पास एक token हल करने की स्पष्ट अनुमति है।

## संरचना

```mermaid
flowchart LR
    Browser[Checkout form] -- PAN --> TS[Tokenization service]
    TS -- encrypted PAN --> V[(Vault)]
    TS -- token --> Browser
    Browser -- token --> Orders[Order service]
    Orders -- token --> DB[(Orders DB)]
    Orders -- token --> WH[(Warehouse)]
    Billing[Billing job] -- token --> PG[Payment connector]
    PG -- detokenize token --> TS
    PG -- PAN --> Acquirer[Card network]
```

card number एक छोटा पथ लेता है: browser से tokenization सर्विस तक, और बाद में vault से, payment connector के ज़रिए, card network तक। order सर्विस, इसका डेटाबेस, warehouse, और billing job केवल tokens देखते हैं। केवल tokenization सर्विस, vault, और payment connector cardholder data environment के अंदर बैठते हैं; बाक़ी को दायरे से बाहर तर्क दिया जा सकता है, आपके assessor की सहमति के अधीन।

## उदाहरण

यह TypeScript tokenization सर्विस यादृच्छिक, format-preserving tokens जारी करती है जो प्रदर्शन के लिए अंतिम चार अंक रखते हैं, मूलों को AES-256-GCM से encrypt करती है, एक keyed fingerprint से deduplicate करती है, और कॉलर द्वारा detokenization प्रतिबंधित करती है।

```typescript
import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomInt } from "node:crypto";

export interface VaultRecord {
  token: string;
  fingerprint: string;   // HMAC of the PAN, for dedup and joins
  ciphertext: Buffer;
  iv: Buffer;
  authTag: Buffer;
  createdAt: Date;
}

export interface VaultStore {
  findByFingerprint(fingerprint: string): Promise<VaultRecord | undefined>;
  findByToken(token: string): Promise<VaultRecord | undefined>;
  insert(record: VaultRecord): Promise<void>; // must fail on duplicate token
}

export interface AuditLog {
  record(event: { action: "tokenize" | "detokenize" | "denied"; caller: string; token: string; at: Date }): Promise<void>;
}

export class DetokenizeDeniedError extends Error {
  constructor(caller: string) {
    super(`Caller "${caller}" may not detokenize`);
    this.name = "DetokenizeDeniedError";
  }
}

function luhnValid(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}

export class CardTokenizer {
  constructor(
    private readonly store: VaultStore,
    private readonly audit: AuditLog,
    private readonly dataKey: Buffer,        // 32 bytes, from a KMS, never from config files
    private readonly fingerprintKey: Buffer, // separate key for the HMAC index
    private readonly detokenizers: ReadonlySet<string>,
  ) {}

  async tokenize(pan: string, caller: string): Promise<string> {
    const digits = pan.replace(/[\s-]/g, "");
    if (!/^\d{13,19}$/.test(digits) || !luhnValid(digits)) throw new Error("Not a valid card number");

    const fingerprint = createHmac("sha256", this.fingerprintKey).update(digits).digest("hex");
    const existing = await this.store.findByFingerprint(fingerprint);
    if (existing) return existing.token; // same card, same token

    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.dataKey, iv);
    const ciphertext = Buffer.concat([cipher.update(digits, "utf8"), cipher.final()]);
    const record: VaultRecord = {
      token: this.newToken(digits),
      fingerprint, ciphertext, iv, authTag: cipher.getAuthTag(), createdAt: new Date(),
    };
    await this.store.insert(record);
    await this.audit.record({ action: "tokenize", caller, token: record.token, at: new Date() });
    return record.token;
  }

  async detokenize(token: string, caller: string): Promise<string> {
    if (!this.detokenizers.has(caller)) {
      await this.audit.record({ action: "denied", caller, token, at: new Date() });
      throw new DetokenizeDeniedError(caller);
    }
    const record = await this.store.findByToken(token);
    if (!record) throw new Error("Unknown token");
    const decipher = createDecipheriv("aes-256-gcm", this.dataKey, record.iv);
    decipher.setAuthTag(record.authTag);
    const pan = Buffer.concat([decipher.update(record.ciphertext), decipher.final()]).toString("utf8");
    await this.audit.record({ action: "detokenize", caller, token, at: new Date() });
    return pan;
  }

  // Same length, same last four, random middle, and deliberately Luhn-invalid
  // so a token can never be mistaken for (or charged as) a real card.
  private newToken(pan: string): string {
    for (;;) {
      const lastFour = pan.slice(-4);
      let middle = "";
      for (let i = 0; i < pan.length - 4; i++) middle += String(randomInt(10));
      const candidate = middle + lastFour;
      if (!luhnValid(candidate)) return candidate;
    }
  }
}
```

token अंतिम चार अंक रखता है क्योंकि रसीदों और support screens को उनकी ज़रूरत है, और PCI DSS उन्हें प्रदर्शित करने की अनुमति देता है। tokens को [Luhn check](https://en.wikipedia.org/wiki/Luhn_algorithm) में विफल करवाना एक सामान्य सुरक्षा उपाय है ताकि एक card field में लीक होने वाला token शुल्क लगाने के बजाय अस्वीकार हो जाए। एक production vault token टकराव पर फिर से कोशिश भी करेगा, जिसकी रिपोर्ट store की unique बाधा देती है।

यहाँ बताया गया है कि बाक़ी सिस्टम इसे कैसे उपयोग करता है। order सर्विस पहली कॉल के बाद कभी card number नहीं रखती, और केवल payment connector detokenize सूची में है।

```typescript
declare const tokenizer: CardTokenizer;
declare const orders: { save(order: { id: string; customerId: string; cardToken: string; amountCents: number }): Promise<void> };
declare const acquirer: { charge(pan: string, amountCents: number, reference: string): Promise<{ approved: boolean }> };

// Order service: receives the PAN once, keeps only the token.
async function placeOrder(customerId: string, pan: string, amountCents: number): Promise<string> {
  const cardToken = await tokenizer.tokenize(pan, "order-service");
  const id = crypto.randomUUID();
  await orders.save({ id, customerId, cardToken, amountCents });
  return id;
}

// Payment connector: the one place allowed to turn a token back into a PAN.
async function chargeOrder(orderId: string, cardToken: string, amountCents: number): Promise<boolean> {
  const pan = await tokenizer.detokenize(cardToken, "payment-connector");
  const { approved } = await acquirer.charge(pan, amountCents, orderId);
  return approved;
}

// Analytics: repeat-card detection works on tokens alone.
function repeatCards(rows: { cardToken: string }[]): Set<string> {
  const seen = new Set<string>();
  const repeats = new Set<string>();
  for (const { cardToken } of rows) (seen.has(cardToken) ? repeats : seen).add(cardToken);
  return repeats;
}

// Construction: three callers, one allowed to detokenize.
// new CardTokenizer(store, audit, dataKey, fingerprintKey, new Set(["payment-connector"]));
```

इस डिज़ाइन से भी बेहतर है PAN को कभी प्राप्त ही न करना। अधिकांश भुगतान providers hosted fields या client-side libraries देते हैं जो card को browser से सीधे provider तक भेजती हैं और आपके पृष्ठ को एक token देती हैं। तब provider vault चलाता है, और आपके servers पूरी तरह cardholder डेटा पथ से बाहर रहते हैं।

## कब उपयोग करें

- आप payment card डेटा संभालते हैं और PCI DSS दायरे को कम से कम संभव सिस्टमों तक घटाना चाहते हैं।
- संवेदनशील पहचानकर्ताओं (Social Security numbers, बैंक खाते, स्वास्थ्य record numbers) को कई सिस्टमों में संग्रहीत, जोड़ा, और आंशिक रूप में प्रदर्शित किया जाना है, लेकिन केवल कुछ को पूरा मान चाहिए।
- डेटा को analytics, test वातावरणों, या third-party processors में बहना है जिन्हें कभी मूल नहीं देखना चाहिए।
- मौजूदा schemas और साझेदार स्वरूप ऐसे मान माँगते हैं जो मूल जैसे दिखें, इसलिए format-preserving tokens एक महँगे migration से बचाते हैं।
- आपको संवेदनशील डेटा के एक वर्ग तक पहुँच को audit और रद्द करने के लिए एक अकेला अवरोध बिंदु चाहिए।

## कब उपयोग न करें

- केवल एक सिस्टम कभी डेटा को छूता है, और इसे अधिकांश operations के लिए plaintext चाहिए। field को एक अच्छी तरह प्रबंधित key से encrypt करना, जैसा [एनवेलप एन्क्रिप्शन](../एनवेलप-एन्क्रिप्शन/) में, सरल है।
- आपको स्वयं मान पर गणना करनी है (वेतनों पर range queries, नामों पर fuzzy matching)। यादृच्छिक tokens उस संरचना को नष्ट करते हैं।
- डेटा एक secret है जिसे आपका अपना software उपयोग करता है, जैसे एक API key या डेटाबेस password। वह [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/) है।
- Passwords। उन्हें [सॉल्टेड पासवर्ड हैशिंग](../सॉल्टेड-पासवर्ड-हैशिंग/) से संग्रहीत करें; आपको उन्हें कभी पुनर्प्राप्त करने में सक्षम नहीं होना चाहिए।
- आप एक अत्यधिक उपलब्ध, अच्छी तरह बचाव किया vault संचालित नहीं कर सकते। तब एक third-party tokenization provider एक घर में बने से बेहतर विकल्प है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अधिकांश सिस्टम कुछ भी संवेदनशील नहीं रखते, इसलिए वहाँ एक breach केवल tokens उजागर करता है | vault जोखिम केंद्रित करता है और आपके द्वारा चलाया सबसे अच्छा बचाव किया सिस्टम होना चाहिए |
| अनुपालन दायरे और audit लागत को तेज़ी से घटा सकता है | हर detokenization एक network कॉल और vault उपलब्धता पर एक निर्भरता जोड़ता है |
| format-preserving tokens मौजूदा schemas, validators, और files में फिट होते हैं | स्वरूप संरक्षण कुछ जानकारी लीक करता है (लंबाई, अंतिम चार, कभी-कभी issuer prefix) |
| detokenization केंद्रीकृत है, इसलिए पहुँच audit और रद्द करना आसान है | नियतात्मक tokens joins सक्षम करते हैं, और उनके साथ आवृत्ति विश्लेषण |
| tokens को प्रति व्यापारी, प्रति वातावरण, या प्रति साझेदार सीमित किया जा सकता है | एक provider के tokens से दूर migrate करने का मतलब एक समन्वित थोक export है |

केंद्रीय तनाव जोखिम घटाने और डेटा को उपयोगी रखने के बीच है। हर गुण जिसे आप token में संरक्षित करते हैं (स्वरूप, अंतिम चार अंक, joins के लिए नियतात्मकता) इसे उपयोग में आसान बनाता है और एक हमलावर को काम करने के लिए थोड़ा अधिक देता है। प्रति डेटा वर्ग तय करें कि downstream सिस्टमों को वास्तव में कौन से गुण चाहिए, बाक़ी को token से बाहर रखें, और अपना रक्षात्मक बजट vault और इसके detokenization पथ पर ख़र्च करें, क्योंकि वहीं एक हमलावर जाएगा।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **किनारे पर tokenize करें।** एक मान जितनी जल्दी token बनता है, उतने कम सिस्टम इसे कभी देखते हैं। अनुरोध logs लिखे जाने से पहले उनसे संवेदनशील fields हटाएँ।
- **उद्देश्य द्वारा keys अलग करें।** मूलों को encrypt करने के लिए एक key और fingerprint HMAC के लिए दूसरी उपयोग करें, और दोनों को एक key management सर्विस या [hardware security module](https://en.wikipedia.org/wiki/Hardware_security_module) (HSM) में रखें। एक card number का सादा SHA-256 एक सुरक्षित fingerprint नहीं है: वैध PANs का स्थान brute force के लिए पर्याप्त छोटा है।
- **नियतात्मकता जान-बूझकर चुनें।** नियतात्मक tokens (समान इनपुट, समान token) joins और deduplication का समर्थन करते हैं। प्रति उपयोग यादृच्छिक tokens तब सुरक्षित हैं जब कोई join नहीं चाहिए। कुछ सिस्टम दोनों जारी करते हैं।
- **detokenization को कसकर सीमित करें।** कॉलरों को एक साझा secret से मज़बूत किसी चीज़ से प्रमाणित करें, जैसे [म्यूचुअल TLS](../म्यूचुअल-tls/), और हर अनुरोध पर अनुमतियाँ जाँचें ([पूर्ण मध्यस्थता](../पूर्ण-मध्यस्थता/))।
- **detokenization विसंगतियों पर नज़र रखें।** एक कॉलर जो हज़ारों tokens हल करता है जिन्हें उसने पहले कभी हल नहीं किया एक चल रहा breach है। उस पर rate limit और alert करें।
- **उपलब्धता की योजना बनाएँ।** अगर checkout vault पर निर्भर है, तो vault को आपके डेटाबेस जितनी ही अतिरेक चाहिए। विचार करें कि क्या detokenization के ख़राब होने पर tokenization जारी रह सकता है।
- **tokens से परखें, वास्तविक डेटा से नहीं।** production tokens को staging में कॉपी करें और staging को नक़ली cards रखने वाले एक test vault की ओर इंगित करें, ताकि test वातावरणों में कभी वास्तविक मान न हों।

## ज्ञात उपयोग

- स्ट्राइप, Braintree, और Adyen जैसे भुगतान providers संग्रहीत cards के लिए tokens या payment method IDs लौटाते हैं, ताकि व्यापारी कभी PANs संग्रहीत न करें।
- कार्ड नेटवर्क वीज़ा की टोकन सर्विस और मास्टरकार्ड की डिजिटल सक्षमता सर्विस जैसी सर्विसों के ज़रिए नेटवर्क tokens जारी करते हैं; ऐपल पे और गूगल पे जैसे मोबाइल वॉलेट उन पर निर्भर हैं।
- हैशीकॉर्प Vault Enterprise tokenization और format-preserving encryption मोड के साथ एक Transform secrets engine देता है।
- गूगल क्लाउड की संवेदनशील डेटा सुरक्षा (Sensitive Data Protection) डेटासेट को पहचान-रहित बनाने के लिए छद्मनामीकरण रूपांतरणों का समर्थन करती है, स्वरूप-संरक्षक encryption और cryptographic hashing सहित।

## संबंधित पैटर्न

- [एनवेलप एन्क्रिप्शन](../एनवेलप-एन्क्रिप्शन/): डेटा को वहाँ सुरक्षित करता है जहाँ यह संग्रहीत है; tokenization इसके बजाय इसे अधिकांश जगहों से हटाता है। एक vault आमतौर पर आंतरिक रूप से envelope encryption उपयोग करता है।
- [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/): वे keys संग्रहीत करता है जिन पर vault निर्भर है; यह आपके credentials सुरक्षित करता है, जबकि tokenization आपके ग्राहकों का डेटा सुरक्षित करता है।
- [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/): detokenization को कुछ कॉलरों तक सीमित करने के पीछे का तर्क।
- [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/): tokenization एक परत है; vault के इर्द-गिर्द network विभाजन, पहुँच नियंत्रण, और निगरानी अन्य हैं।
- [ऑडिट ट्रेल](../ऑडिट-ट्रेल/): हर detokenization को एक रिकॉर्ड छोड़ना चाहिए।
- [पूर्ण मध्यस्थता](../पूर्ण-मध्यस्थता/): हर detokenize कॉल पर कॉलर की अनुमति जाँचें, प्रति session एक बार नहीं।
- [ज़ीरो ट्रस्ट आर्किटेक्चर](../ज़ीरो-ट्रस्ट-आर्किटेक्चर/): vault के कॉलरों को तब तक अविश्वसनीय मानता है जब तक हर अनुरोध प्रमाणित और अधिकृत न हो।

## संदर्भ और आगे पढ़ने के लिए

- PCI Security Standards Council, *Information Supplement: PCI DSS Tokenization Guidelines*, 2011। <https://www.pcisecuritystandards.org/documents/Tokenization_Guidelines_Info_Supplement.pdf>
- PCI Security Standards Council, *Payment Card Industry Data Security Standard*, संस्करण 4.0, 2022। <https://www.pcisecuritystandards.org/document_library/>
- Morris Dworkin, *Recommendation for Block Cipher Modes of Operation: Methods for Format-Preserving Encryption*, NIST Special Publication 800-38G, National Institute of Standards and Technology, 2016।
- Ross Anderson, *Security Engineering: A Guide to Building Dependable Distributed Systems*, तीसरा संस्करण, Wiley, 2020। banking और bookkeeping पर अध्याय देखें।
- Wikipedia, “Tokenization (data security)”। <https://en.wikipedia.org/wiki/Tokenization_(data_security)>
- Wikipedia, “Format-preserving encryption”। <https://en.wikipedia.org/wiki/Format-preserving_encryption>
- Wikipedia, “Payment Card Industry Data Security Standard”। <https://en.wikipedia.org/wiki/Payment_Card_Industry_Data_Security_Standard>
