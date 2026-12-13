---
title: क्लेम चेक
slug: क्लेम-चेक
category: enterprise-integration
kind: pattern
summary: एक बड़े संदेश payload को बाहरी भंडारण में संग्रहीत करें, messaging सिस्टम से केवल एक छोटा संदर्भ भेजें, और प्राप्तकर्ता को डेटा की ज़रूरत होने पर संदर्भ भुनाने दें।
aliases:
  - क्लेम चेक
  - दावा पर्ची
  - Claim Check
  - Reference-Based Messaging
  - Large Message Offloading
tags:
  - messaging
  - message-transformation
  - storage
  - payload-size
related:
  - कंटेंट-फ़िल्टर
  - कंटेंट-एनरिचर
  - मैसेज-स्टोर
  - एनवेलप-रैपर
  - वैले-की
  - मैसेज-एक्सपायरेशन
  - गारंटीड-डिलीवरी
---
# क्लेम चेक

## सारांश

एक Claim Check एक संदेश को दो में विभाजित करता है: भारी payload एक डेटा भंडार में जाता है, और उसका एक संदर्भ (“claim check”) ढोने वाला एक छोटा संदेश messaging सिस्टम से यात्रा करता है। प्राप्तकर्ता संदर्भ का उपयोग payload लाने के लिए तब, और केवल तब, करता है जब उसे उसकी ज़रूरत हो। विचार एक कोट जमा-घर से आता है: आप कोट सौंपते हैं, एक नंबर वाली पर्ची रखते हैं, और बाद में पर्ची भुनाते हैं।

## अन्य नाम

संदर्भ-आधारित messaging (reference-based messaging), बड़े संदेश का offloading। कुछ प्रोडक्ट उसी तंत्र को एक “data bus” या “attachment” सुविधा के रूप में वर्णित करते हैं।

## उद्देश्य

संदेशों को इतना छोटा रखें कि messaging infrastructure उन्हें जल्दी और सस्ते में संभाल सके, पूरे डेटा तक पहुँच खोए बिना, संदेश के भारी भाग को अलग रास्ते से ले जाकर और उसकी जगह एक संदर्भ भेजकर।

## समस्या

एक बीमा दावा प्लेटफ़ॉर्म की कल्पना करें। जब एक ग्राहक दावा दर्ज करता है, तो intake सर्विस एक `ClaimSubmitted` इवेंट प्रकाशित करती है। इवेंट पॉलिसी नंबर, घटना की तारीख़, एक छोटा विवरण, और साक्ष्य ढोता है: एक दर्जन फ़ोन फ़ोटो और एक स्कैन की पुलिस रिपोर्ट, अक्सर कुल 20 से 40 मेगाबाइट।

पहला लक्षण एक कठोर विफलता है। अधिकांश brokers संदेश आकार की सीमा लगाते हैं। Amazon SQS और Azure Service Bus Standard सैकड़ों किलोबाइट में संदेशों की अनुमति देते हैं, और Apache Kafka की डिफ़ॉल्ट broker सीमा लगभग 1 मेगाबाइट है। intake सर्विस को फ़ोटो वाले हर दावे पर अस्वीकृतियाँ मिलने लगती हैं।

सीमा बढ़ाना चीज़ों को शांत तरीक़ों से बदतर बनाता है। बड़े संदेश सभी के लिए broker को धीमा करते हैं, क्योंकि उसे उन्हें replicate, स्थायी, और page करना होता है। जब बड़े संदेशों का एक batch एक साथ आता है तो उपभोक्ता memory उछलती है। पुनःप्रयास पूरा payload फिर से भेजते हैं। और अधिकांश उपभोक्ता फ़ोटो चाहते भी नहीं: धोखाधड़ी-स्कोरिंग सर्विस पॉलिसी नंबर और राशि पढ़ती है, notification सर्विस ग्राहक ID पढ़ती है, और केवल adjuster workbench कभी एक image खोलता है। हर सदस्य उस डेटा के लिए bandwidth और भंडारण लागत चुकाता है जिसे उनमें से केवल एक उपयोग करता है।

एक सुरक्षा पहलू भी है। क्षतिग्रस्त संपत्ति के फ़ोटो और पुलिस रिपोर्ट संवेदनशील हैं। एक बार वे संदेश के अंदर बैठें, तो वे हर सदस्य की queue, हर पुनःप्रयास, हर [डेड लेटर चैनल](../डेड-लेटर-चैनल/), और संदेश bodies पकड़ने वाले हर ऑडिट लॉग में कॉपी होते हैं।

## संदर्भ और प्रभावी कारक

- **brokers कई छोटे संदेशों के लिए बने हैं।** संदेश आकार बढ़ने पर throughput, latency, और replication सभी घटते हैं, और आकार सीमाएँ अक्सर कठोर सीमाएँ हैं जिन पर आप बातचीत नहीं कर सकते।
- **हर प्राप्तकर्ता को हर byte की ज़रूरत नहीं।** fan-out payload लागतों को सदस्यों की संख्या से गुणा करता है, भले ही अधिकांश भारी फ़ील्ड को अनदेखा करें।
- **भंडारण बड़े objects में बेहतर है।** object stores और डेटाबेस बड़े binary डेटा को सस्ते और टिकाऊ रूप से संभालते हैं, अपने पहुँच नियंत्रण और जीवनचक्र नियमों के साथ।
- **डेटा पहुँच योग्य रहना चाहिए।** कुछ नहीं की ओर इशारा करने वाला संदर्भ कोई संदेश न होने से बुरा है। भंडार को उसे संदर्भित करने वाले हर संदेश से अधिक जीना होगा।
- **अब दो सिस्टम को सहमत होना है।** payload लिखना और संदेश भेजना अलग ऑपरेशन हैं जो स्वतंत्र रूप से विफल हो सकते हैं।
- **संवेदनशील डेटा फैलता है।** एक payload की कम कॉपियों का मतलब सुरक्षित करने और उसे हटाने की कम जगहें हैं।

## समाधान

भेजने से पहले, भेजने वाला (या एक मध्यवर्ती transformer) payload को एक टिकाऊ भंडार में संग्रहीत करता है और एक अद्वितीय key प्राप्त करता है। फिर यह एक संदेश भेजता है जिसमें key होती है, साथ में जो भी छोटे फ़ील्ड प्राप्तकर्ताओं को routing और निर्णयों के लिए चाहिए। पूरे डेटा की ज़रूरत वाला प्राप्तकर्ता भंडार को key प्रस्तुत करता है और उसे पुनः प्राप्त करता है। जिस प्राप्तकर्ता को उसकी ज़रूरत नहीं वह बस संदर्भ को अनदेखा करता है।

प्रतिभागी हैं:

- **भेजने वाला**: मूल संदेश बनाता है।
- **Check-in क़दम**: एक transformer जो payload हटाता है, उसे भंडार में लिखता है, और उसे एक claim check से बदलता है। यह भेजने वाले के अंदर रह सकता है या pipeline में एक अलग फ़िल्टर हो सकता है।
- **डेटा भंडार**: payloads के लिए टिकाऊ भंडारण, आमतौर पर Amazon S3 या Azure Blob Storage जैसा एक object store, कभी-कभी एक डेटाबेस टेबल।
- **Claim check**: संदर्भ, आमतौर पर एक key या URI, अक्सर एक content hash, आकार, और content type के साथ ताकि प्राप्तकर्ता जो लाता है उसे सत्यापित कर सके।
- **Check-out क़दम**: प्राप्त करने वाली ओर एक transformer जो claim check भुनाता है और payload बहाल करता है, या तो हर संदेश के लिए उत्सुकता से या पहली पहुँच पर आलस्य से।
- **प्राप्तकर्ता**: पतले संदेश का उपभोग करता है और, ज़रूरत होने पर, बहाल payload का।

Hohpe और Woolf की कैटलॉग में, Claim Check [कंटेंट फ़िल्टर](../कंटेंट-फ़िल्टर/) और [कंटेंट एनरिचर](../कंटेंट-एनरिचर/) के बगल में बैठता है। यह दोनों का संयोजन है: एक Content Filter अंदर आते समय डेटा हटाता है, और एक Content Enricher बाहर जाते समय उसे वापस रखता है, बीच में एक भंडार के साथ।

## संरचना

```mermaid
sequenceDiagram
    participant S as Sender
    participant CI as Check-in
    participant DS as Data store
    participant Q as Message channel
    participant CO as Check-out
    participant R as Receiver
    S->>CI: full message (metadata + payload)
    CI->>DS: put(payload)
    DS-->>CI: key
    CI->>Q: slim message (metadata + claim check)
    Q->>CO: slim message
    CO->>DS: get(key)
    DS-->>CO: payload
    CO->>R: full message
```

भेजने वाले का पूरा संदेश कभी चैनल को नहीं छूता। केवल पतला संदेश broker से यात्रा करता है, इसलिए broker की आकार सीमाएँ और प्रदर्शन विशेषताएँ आरामदायक रहती हैं। check-out क़दम प्रति प्राप्तकर्ता वैकल्पिक है: एक routing या स्कोरिंग सर्विस अकेले metadata पर कार्य कर सकती है और कभी भंडार को कॉल नहीं करती।

## उदाहरण

यह TypeScript उदाहरण एक सीमा से ऊपर के किसी भी payload को एक blob store पर offload करता है। key सामग्री के SHA-256 hash से निकाली जाती है, इसलिए एक ही payload को दो बार लिखना हानिरहित है, और प्राप्तकर्ता download के बाद अखंडता सत्यापित कर सकता है।

```typescript
import { createHash } from "node:crypto";

export interface BlobStore {
  put(key: string, body: Uint8Array, contentType: string): Promise<void>;
  get(key: string): Promise<Uint8Array>;
}

export interface MessagePublisher {
  publish(topic: string, body: string, headers: Record<string, string>): Promise<void>;
}

export interface ClaimCheck {
  store: "claims-evidence";
  key: string;
  sha256: string;
  sizeBytes: number;
  contentType: string;
}

export type Payload =
  | { kind: "inline"; contentType: string; base64: string }
  | { kind: "claim-check"; ticket: ClaimCheck };

const INLINE_LIMIT_BYTES = 64 * 1024;

export class ClaimCheckIn {
  constructor(private readonly blobs: BlobStore) {}

  async checkIn(body: Uint8Array, contentType: string): Promise<Payload> {
    if (body.byteLength <= INLINE_LIMIT_BYTES) {
      return { kind: "inline", contentType, base64: Buffer.from(body).toString("base64") };
    }
    const sha256 = createHash("sha256").update(body).digest("hex");
    const key = `evidence/${sha256}`;
    await this.blobs.put(key, body, contentType); // write before publishing
    return {
      kind: "claim-check",
      ticket: { store: "claims-evidence", key, sha256, sizeBytes: body.byteLength, contentType },
    };
  }
}

export class ClaimCheckOut {
  constructor(private readonly blobs: BlobStore) {}

  async redeem(payload: Payload): Promise<Uint8Array> {
    if (payload.kind === "inline") return Buffer.from(payload.base64, "base64");
    const body = await this.blobs.get(payload.ticket.key);
    const actual = createHash("sha256").update(body).digest("hex");
    if (actual !== payload.ticket.sha256) {
      throw new Error(`Claim check ${payload.ticket.key} failed integrity check`);
    }
    return body;
  }
}
```

भेजने वाला routing-प्रासंगिक फ़ील्ड संदेश में रखता है और साक्ष्य के हर टुकड़े को check-in क़दम से धकेलता है:

```typescript
interface ClaimSubmitted {
  type: "ClaimSubmitted";
  claimId: string;
  policyNumber: string;
  incidentDate: string;
  estimatedAmountCents: number;
  evidence: Payload[];
}

async function submitClaim(
  publisher: MessagePublisher,
  checkIn: ClaimCheckIn,
  claim: Omit<ClaimSubmitted, "type" | "evidence">,
  files: { body: Uint8Array; contentType: string }[],
): Promise<void> {
  const evidence = await Promise.all(files.map((f) => checkIn.checkIn(f.body, f.contentType)));
  const event: ClaimSubmitted = { type: "ClaimSubmitted", ...claim, evidence };
  await publisher.publish("claims.submitted", JSON.stringify(event), {
    "content-type": "application/json",
    "message-type": "ClaimSubmitted",
  });
}

// Fraud scoring never redeems the claim checks; it only reads metadata.
function scoreClaim(event: ClaimSubmitted): number {
  return event.estimatedAmountCents > 1_000_000 ? 0.8 : 0.1;
}

// The adjuster workbench redeems them lazily, when an adjuster opens the claim.
async function loadEvidence(checkOut: ClaimCheckOut, event: ClaimSubmitted): Promise<Uint8Array[]> {
  return Promise.all(event.evidence.map((p) => checkOut.redeem(p)));
}
```

तीन चुनाव कॉपी करने लायक़ हैं। छोटे payloads inline रहते हैं, इसलिए आम मामला भंडार तक एक round trip से बचता है। payload संदेश प्रकाशित होने से पहले लिखा जाता है, इसलिए एक प्राप्तकर्ता कभी ऐसे डेटा की पर्ची नहीं रख सकता जो अभी मौजूद नहीं। और key के रूप में content hash write को [idempotent](https://en.wikipedia.org/wiki/Idempotence) बनाता है: अगर भेजने वाला संग्रहीत करने के बाद लेकिन प्रकाशित करने से पहले crash होता है और फिर पुनःप्रयास करता है, तो यह blob को समान bytes से ओवरराइट करता है।

## कब उपयोग करें

- संदेश payloads broker की आकार सीमा से अधिक हैं, या उसके क़रीब आते हैं।
- एक संदेश कई सदस्यों तक फैलता है, और उनमें से केवल कुछ को भारी भाग चाहिए।
- बड़ी binary सामग्री (दस्तावेज़, images, वीडियो, डेटा निर्यात) को एक इवेंट के साथ जाना होगा।
- संवेदनशील डेटा को हर queue, पुनःप्रयास, और लॉग में कॉपी होने के बजाय एक पहुँच-नियंत्रित भंडार में रहना चाहिए।
- संदेश कई मध्यवर्ती क़दमों (routers, फ़िल्टर, translators) से गुज़रते हैं जिन्हें केवल headers और छोटे फ़ील्ड चाहिए।

## कब उपयोग न करें

- payloads छोटे और आराम से सीमाओं के भीतर हैं। अतिरिक्त भंडार, अतिरिक्त नेटवर्क hop, और अतिरिक्त विफलता मोड कुछ नहीं ख़रीदते।
- प्राप्तकर्ता एक ऐसी विश्वास सीमा के पार बैठते हैं जो आपके भंडार तक नहीं पहुँच सकती, और आप उन्हें पहुँच नहीं दे सकते।
- हर उपभोक्ता को हमेशा तुरंत पूरा payload चाहिए और latency broker भार से अधिक मायने रखती है। पहले बड़ी सीमाओं वाले एक broker या tier पर विचार करें।
- संदेश भेजे जाने के बाद डेटा बदलता है और प्राप्तकर्ताओं को भेजने के समय का वर्ज़न चाहिए, लेकिन आपका भंडार अपनी जगह ओवरराइट करता है। अपरिवर्तनीय keys उपयोग करें या claim check उपयोग न करें।
- आपको लंबे-समय के replay के लिए संदेश को पूरी तरह स्व-वर्णनात्मक चाहिए, जैसे एक event-sourced log, और आप गारंटी नहीं दे सकते कि भंडार payloads को उतने समय रखता है जितना log इवेंट रखता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| संदेशों को छोटा, तेज़, और broker सीमाओं के भीतर रखता है | एक दूसरा सिस्टम जोड़ता है जिसे प्राप्तकर्ताओं के काम करने के लिए उपलब्ध होना चाहिए |
| इसे अनदेखा करने वाले सदस्यों के लिए payload लागत चुकाने से बचाता है | एक लिखो-फिर-प्रकाशित-करो संगति अंतराल और अनाथ blobs लाता है |
| संवेदनशील डेटा को एक पहुँच-नियंत्रित भंडार में केंद्रित करता है | संदेश जीवनकाल से मेल खाने वाली एक अवधारण नीति चाहिए |
| प्राप्तकर्ताओं को payloads आलस्य से या बिल्कुल नहीं लाने देता है | payload की ज़रूरत वाले प्राप्तकर्ताओं के लिए latency जोड़ता है |
| किसी भी broker के साथ, विक्रेता सुविधाओं के बिना, काम करता है | replay, संग्रहण, और debugging को जटिल बनाता है, क्योंकि संदेश अब आत्मनिर्भर नहीं |

केंद्रीय तनाव एक पतले संदेश प्रवाह और एक आत्मनिर्भर संदेश के बीच है। inline payload वाला संदेश समझने में सरल है: वह या तो पहुँचा या नहीं। एक claim check एक तार्किक संदेश को अलग टिकाऊपन, पहुँच नियंत्रण, और अवधारण वाले दो सिस्टम में फैलाता है। यह सही सौदा है जब payloads बड़े या व्यापक रूप से फैले हों, और एक ख़राब जब वे छोटे हों। एक आकार सीमा सेट करें, छोटे payloads inline रखें, और भंडार को अपने messaging infrastructure का हिस्सा मानें, उपलब्धता और निगरानी की उसी देखभाल के साथ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पहले लिखें, फिर प्रकाशित करें।** payload टिकाऊ होने से पहले कभी पर्ची प्रकाशित न करें। उलटी विफलता (payload लिखा गया, संदेश कभी नहीं भेजा) एक अनाथ छोड़ती है, जो सस्ता और साफ़ करने में आसान है।
- **सफ़ाई की योजना बनाएँ।** सबसे लंबे संभावित संदेश जीवनकाल के बाद payloads समाप्त करने के लिए भंडार के जीवनचक्र नियम उपयोग करें, dead-letter में रुकने के समय और replay खिड़कियों सहित। उपभोग पर हटाना तभी काम करता है जब ठीक एक प्राप्तकर्ता हर संदेश का उपभोग करे। उसी समस्या के संदेश-पक्ष के आधे के लिए [मैसेज एक्सपायरेशन](../मैसेज-एक्सपायरेशन/) देखें।
- **अपरिवर्तनीय keys को प्राथमिकता दें।** content-hash keys या अद्वितीय IDs का मतलब है एक पर्ची हमेशा एक ही bytes को संदर्भित करती है। अलग सामग्री के लिए कभी एक key पुन: उपयोग न करें।
- **पहुँच नियंत्रित करें।** प्राप्तकर्ताओं को भंडार तक पढ़ने की पहुँच चाहिए। व्यापक credentials के बजाय, आप पर्ची में एक अल्पकालिक हस्ताक्षरित URL रख सकते हैं, जो [वैले की](../वैले-की/) पैटर्न है। URL जीवनकाल को अपेक्षित queue विलंब से लंबा रखें, या प्राप्तकर्ताओं को नए अनुरोध करने दें।
- **routing डेटा inline रखें।** जो कुछ भी routers, फ़िल्टर, या [मैसेज फ़िल्टर](../मैसेज-फ़िल्टर/) predicates निरीक्षण करते हैं उसे पतले संदेश या उसके headers में रहना होगा।
- **उलटी समस्या से सावधान रहें।** अगर हर प्राप्तकर्ता हर पर्ची तुरंत भुनाता है, तो आपने भार को broker से भंडार पर ले जाया है, हटाया नहीं।
- **दुखी पथ टेस्ट करें।** एक लापता blob, एक hash बेमेल, और एक भंडार बंदी का अनुकरण करें। तय करें कि ऐसे संदेश एक पुनःप्रयास queue पर जाते हैं या [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/) पर।

## ज्ञात उपयोग

- जावा के लिए अमेज़न SQS Extended Client Library payloads को Amazon S3 में संग्रहीत करती है और SQS के ज़रिए एक संदर्भ भेजती है; Amazon SNS के लिए एक समान extended client मौजूद है।
- माइक्रोसॉफ़्ट का Azure Architecture Center Claim-Check को एक cloud डिज़ाइन पैटर्न के रूप में दस्तावेज़ित करता है, एक blob लिखे जाने पर Azure Event Grid द्वारा चलाए स्वचालित रूपों सहित।
- अपाचे कैमल एक repository के विरुद्ध push, pop, get, और set ऑपरेशन के साथ एक Claim Check EIP देता है।
- स्प्रिंग इंटीग्रेशन एक message store द्वारा समर्थित claim check incoming और outgoing transformers देता है।
- एनसर्विसबस लंबे समय से एक data bus सुविधा देता है जो बड़े संदेश गुणों को साझा भंडारण में लिखती है और एक संदर्भ भेजती है।

## संबंधित पैटर्न

- [कंटेंट फ़िल्टर](../कंटेंट-फ़िल्टर/): एक संदेश से डेटा हटाता है; Claim Check का check-in आधा एक Content Filter है जो हटाए को सहेजता है।
- [कंटेंट एनरिचर](../कंटेंट-एनरिचर/): एक संदेश में डेटा जोड़ता है; check-out आधा एक Content Enricher है जो key से payload देखता है।
- [मैसेज स्टोर](../मैसेज-स्टोर/): ऑडिट और विश्लेषण के लिए संदेशों की कॉपियाँ संग्रहीत करता है; Claim Check payloads संग्रहीत करता है ताकि संदेश स्वयं छोटा रह सके।
- [एनवेलप रैपर](../एनवेलप-रैपर/): एक संदेश को infrastructure headers से लपेटता है; claim check metadata अक्सर envelope में रहता है।
- [वैले की](../वैले-की/): एक भंडारण object तक दायरे वाली, समय-सीमित पहुँच देता है; प्राप्तकर्ताओं को पर्चियाँ भुनाने देने का स्वाभाविक तरीक़ा।
- [मैसेज एक्सपायरेशन](../मैसेज-एक्सपायरेशन/): सीमित करता है कि एक संदेश कितने समय मान्य है; payload अवधारण को कम से कम वह खिड़की कवर करनी होगी।
- [गारंटीड डिलीवरी](../गारंटीड-डिलीवरी/): संदेश को टिकाऊ बनाता है; पर्ची उपयोगी होने के लिए भंडार कम से कम उतना टिकाऊ होना चाहिए।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। अध्याय 8, “Message Transformation”, Claim Check का परिचय देता है।
- Gregor Hohpe और Bobby Woolf, “Claim Check”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/StoreInLibrary.html>
- Microsoft, “Claim-Check pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/claim-check>
- Amazon Web Services, “Managing large Amazon SQS messages using Java and Amazon S3”, Amazon SQS Developer Guide। <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-s3-messages.html>
- Amazon Web Services, Amazon SQS Extended Client Library for Java, GitHub। <https://github.com/awslabs/amazon-sqs-java-extended-client-lib>
- Amazon Web Services, “Publishing large messages with Amazon SNS”, Amazon SNS Developer Guide। <https://docs.aws.amazon.com/sns/latest/dg/large-message-payloads.html>
- Apache Camel दस्तावेज़ीकरण, “Claim Check”। <https://camel.apache.org/components/latest/eips/claimCheck-eip.html>
- Spring Integration संदर्भ दस्तावेज़ीकरण, “Claim Check”। <https://docs.spring.io/spring-integration/reference/claim-check.html>
- Microsoft, “Azure Blob Storage lifecycle management overview”, Azure Blob Storage दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/storage/blobs/lifecycle-management-overview>
