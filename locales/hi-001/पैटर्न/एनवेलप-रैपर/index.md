---
title: एनवेलप रैपर
slug: एनवेलप-रैपर
category: enterprise-integration
kind: pattern
summary: application डेटा को एक envelope में लपेटें जो messaging infrastructure को चाहिए headers, encoding, और सुरक्षा ढोता है, और प्राप्त करने वाले application के देखने से पहले उसे फिर से खोलें।
aliases:
  - एनवेलप रैपर
  - लिफ़ाफ़ा आवरण
  - Envelope Wrapper
  - Envelope
  - Message envelope
tags:
  - messaging
  - transformation
  - integration
  - metadata
related:
  - मैसेज
  - मैसेज-ट्रांसलेटर
  - फ़ॉर्मेट-इंडिकेटर
  - चैनल-अडैप्टर
  - मैसेजिंग-गेटवे
  - क्लेम-चेक
  - कंटेंट-एनरिचर
  - कोरिलेशन-आइडेंटिफ़ायर
---
# एनवेलप रैपर

## सारांश

एक envelope wrapper एक application के संदेश को एक ऐसे envelope के अंदर रखता है जिसे messaging infrastructure समझता है: routing headers, identifiers, timestamps, content type, और अक्सर encoding, compression, या एक हस्ताक्षर। infrastructure केवल envelope पढ़ता है। दूसरे छोर पर एक unwrapper envelope हटाता है और मूल डेटा प्राप्तकर्ता को सौंपता है, जिसे कभी जानना नहीं पड़ता कि envelope मौजूद था।

## अन्य नाम

लिफ़ाफ़ा (envelope), संदेश लिफ़ाफ़ा। SOAP Envelope और CloudEvents विनिर्देश सुप्रसिद्ध मानकीकृत envelopes हैं।

## उद्देश्य

उन सिस्टम को एक संदेश आदान-प्रदान में भाग लेने दें जो messaging infrastructure की आवश्यकताओं के बारे में कुछ नहीं जानते, उन आवश्यकताओं को अंदर आते समय एक लपेटने वाले क़दम में जोड़कर और बाहर जाते समय एक खोलने वाले क़दम में हटाकर।

## समस्या

एक क्षेत्रीय किराना श्रृंखला के पास पंद्रह साल पहले लिखा एक गोदाम प्रबंधन सिस्टम है। हर पाँच मिनट में यह एक स्टॉक-स्तर रिपोर्ट एक छोटे JSON दस्तावेज़ के रूप में लिखता है। मुख्यालय पर एक नई पुनःपूर्ति सर्विस को उन रिपोर्टों की ज़रूरत है, और कंपनी के एकीकरण प्लेटफ़ॉर्म के उस पर हर संदेश के लिए नियम हैं:

- हर संदेश को एक अद्वितीय message ID, एक टाइप, एक सोर्स, और एक timestamp ढोना होगा, ताकि उसे route, deduplicate, और ऑडिट किया जा सके।
- एक दुकान नेटवर्क से मुख्यालय में आने वाले संदेशों पर हस्ताक्षर होने चाहिए, ताकि प्राप्तकर्ता एक असली रिपोर्ट को जाली से अलग बता सके।
- दस मिनट से पुराने संदेश फेंक दिए जाने चाहिए, क्योंकि बासी स्टॉक स्तर ख़राब ऑर्डर का कारण बनते हैं।

गोदाम सिस्टम को एक विक्रेता अनुबंध के बिना नहीं बदला जा सकता जिसका भुगतान कोई नहीं करना चाहता। पुनःपूर्ति सर्विस को, अपनी ओर से, स्टॉक स्तरों से निपटना चाहिए, हस्ताक्षरों और header फ़ॉर्मेट से नहीं। अगर हर पक्ष infrastructure के नियम स्वयं संभाले, तो legacy सिस्टम को ऐसे बदलाव चाहिए जो उसे नहीं मिल सकते और नई सर्विस transport चिंताओं से भर जाती है। और जब प्लेटफ़ॉर्म अपना हस्ताक्षर एल्गोरिदम बदलता है, तो हर निर्माता और उपभोक्ता भी बदलता है।

## संदर्भ और प्रभावी कारक

- **infrastructure की ऐसी आवश्यकताएँ हैं जिनकी application को परवाह नहीं।** routing headers, IDs, समाप्ति, एन्क्रिप्शन, हस्ताक्षर।
- **कुछ प्रतिभागी बदले नहीं जा सकते।** पैकेज्ड और legacy applications जो बनाते हैं वही बनाते हैं।
- **प्राप्तकर्ता साफ़ डेटा चाहते हैं।** बिज़नेस कोड को transport metadata parse नहीं करना चाहिए।
- **metadata और डेटा के अलग मालिक हैं।** प्लेटफ़ॉर्म टीम headers और सुरक्षा की मालिक है; बिज़नेस टीमें payloads की।
- **परतें मदद करती हैं।** नेटवर्क ने दशकों से दिखाया है कि [encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(networking)) हर परत को ऊपर या नीचे की परतों को समझे बिना अपना header जोड़ने और हटाने देता है।
- **हर लपेट ओवरहेड है।** अतिरिक्त bytes, हस्ताक्षर या एन्क्रिप्शन के लिए CPU, और एक और रूपांतरण क़दम।

## समाधान

भेजने वाले application और चैनल के बीच एक wrapper रखें, और चैनल और प्राप्त करने वाले application के बीच एक unwrapper। wrapper application डेटा को एक अपारदर्शी payload के रूप में लेता है, ज़रूरत हो तो उसे encode करता है, और उसे आवश्यक headers वाले एक envelope के अंदर रखता है। यह payload को एन्क्रिप्ट या हस्ताक्षरित भी कर सकता है। messaging सिस्टम envelope को केवल उसके headers से route और संग्रहीत करता है। unwrapper envelope को सत्यापित और decode करता है और मूल payload प्राप्तकर्ता को देता है।

प्रतिभागी हैं:

- **सोर्स application**: envelope से अनजान, अपने फ़ॉर्मेट में डेटा बनाता है।
- **Wrapper**: envelope बनाता है, identifiers और timestamps देता है, encode, हस्ताक्षर, या एन्क्रिप्ट करता है।
- **Envelope**: headers और payload रखने वाली एक body। headers वह हैं जो infrastructure पढ़ता है।
- **Messaging infrastructure**: चैनल, routers, और brokers जो केवल headers पर कार्य करते हैं।
- **Unwrapper**: envelope (हस्ताक्षर, समाप्ति, version) सत्यापित करता है, payload decode करता है, और उसे पहुँचाता है।
- **लक्ष्य application**: मूल डेटा प्राप्त करता है।

डाक व्यवस्था स्वाभाविक उपमा है। आप एक पत्र एक लिफ़ाफ़े में रखते हैं और उस पर एक पता लिखते हैं; डाक सेवा केवल लिफ़ाफ़ा पढ़ती है, और प्राप्तकर्ता लिफ़ाफ़ा फेंक देता है। लिफ़ाफ़े नेस्ट भी हो सकते हैं। आपके प्लेटफ़ॉर्म के envelope में लिपटा एक संदेश एक भागीदार के नेटवर्क तक एक bridge द्वारा फिर से लपेटा जा सकता है, और दूर की ओर मेल खाते bridge द्वारा खोला जा सकता है।

Envelope Wrapper एक विशेष प्रकार का [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/) है, लेकिन यह payload का अर्थ या आकार नहीं बदलता; यह एक परत जोड़ता और हटाता है। यह इसे एक [कंटेंट एनरिचर](../कंटेंट-एनरिचर/) से अलग करता है, जो स्वयं payload में बिज़नेस डेटा जोड़ता है, और एक [फ़ॉर्मेट इंडिकेटर](../फ़ॉर्मेट-इंडिकेटर/) से, जो एक header है (अक्सर एक envelope के अंदर) जो बताता है कि payload किस फ़ॉर्मेट में है। व्यवहार में लपेटना अक्सर एक [चैनल अडैप्टर](../चैनल-अडैप्टर/) या [मैसेजिंग गेटवे](../मैसेजिंग-गेटवे/) में होता है।

## संरचना

```mermaid
flowchart LR
    WMS[Warehouse system] -->|raw JSON| Wrap[Wrapper]
    Wrap -->|"envelope: id, type, source, time, signature + payload"| Channel[(Message channel)]
    Channel --> Router[Router reads headers]
    Router --> Unwrap[Unwrapper]
    Unwrap -->|raw JSON| Repl[Replenishment service]
```

गोदाम सिस्टम अपना सामान्य JSON निकालता है। wrapper प्लेटफ़ॉर्म के headers और एक हस्ताक्षर जोड़ता है। बीच में सब कुछ, routers और ऑडिटिंग सहित, केवल headers पढ़ता है। unwrapper हस्ताक्षर और संदेश की आयु सत्यापित करता है, envelope हटाता है, और पुनःपूर्ति सर्विस ठीक वही JSON प्राप्त करती है जो गोदाम ने लिखा।

## उदाहरण

नीचे का envelope CloudEvents के आकार (`specversion`, `id`, `source`, `type`, `time`, `datacontenttype`) का पालन करता है, समाप्ति और एक HMAC हस्ताक्षर के लिए दो extension attributes के साथ। payload base64-encoded ढोया जाता है ताकि हस्ताक्षर ठीक उन bytes को कवर करे जो सोर्स ने बनाए।

```typescript
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

interface Envelope {
  specversion: "1.0";
  id: string;
  source: string;
  type: string;
  time: string;
  datacontenttype: string;
  expiresat: string;
  correlationid?: string;
  signature: string;     // hex HMAC-SHA256 over headers and payload
  data_base64: string;
}

interface WrapOptions {
  source: string;
  type: string;
  contentType: string;
  ttlMs: number;
  correlationId?: string;
}

class EnvelopeRejectedError extends Error {
  constructor(public readonly reason: "bad-signature" | "expired" | "unsupported-version", public readonly envelopeId: string) {
    super(`envelope ${envelopeId} rejected: ${reason}`);
    this.name = "EnvelopeRejectedError";
  }
}

function signingInput(e: Omit<Envelope, "signature">): string {
  // Fixed field order, so wrapper and unwrapper sign the same string.
  return [e.specversion, e.id, e.source, e.type, e.time, e.datacontenttype, e.expiresat, e.correlationid ?? "", e.data_base64].join("\n");
}

export class EnvelopeWrapper {
  constructor(private readonly signingKey: Buffer, private readonly now: () => Date = () => new Date()) {}

  wrap(payload: Uint8Array, options: WrapOptions): Envelope {
    const time = this.now();
    const unsigned = {
      specversion: "1.0" as const,
      id: randomUUID(),
      source: options.source,
      type: options.type,
      time: time.toISOString(),
      datacontenttype: options.contentType,
      expiresat: new Date(time.getTime() + options.ttlMs).toISOString(),
      correlationid: options.correlationId,
      data_base64: Buffer.from(payload).toString("base64"),
    };
    return { ...unsigned, signature: this.sign(unsigned) };
  }

  unwrap(envelope: Envelope): { payload: Buffer; contentType: string; type: string } {
    if (envelope.specversion !== "1.0") throw new EnvelopeRejectedError("unsupported-version", envelope.id);

    const { signature, ...unsigned } = envelope;
    const expected = Buffer.from(this.sign(unsigned), "hex");
    const actual = Buffer.from(signature, "hex");
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      throw new EnvelopeRejectedError("bad-signature", envelope.id);
    }
    if (Date.parse(envelope.expiresat) <= this.now().getTime()) {
      throw new EnvelopeRejectedError("expired", envelope.id);
    }
    return { payload: Buffer.from(envelope.data_base64, "base64"), contentType: envelope.datacontenttype, type: envelope.type };
  }

  private sign(unsigned: Omit<Envelope, "signature">): string {
    return createHmac("sha256", this.signingKey).update(signingInput(unsigned)).digest("hex");
  }
}
```

दुकान की ओर, एक छोटा adapter legacy सिस्टम की फ़ाइलें उठाता है और उन्हें लपेटता है। मुख्यालय की ओर, उपभोक्ता कोई भी बिज़नेस कोड चलने से पहले खोलता है:

```typescript
interface Channel {
  publish(topic: string, envelope: Envelope): Promise<void>;
  consume(topic: string, handler: (envelope: Envelope) => Promise<void>): void;
}

interface StockReport { storeId: string; takenAt: string; levels: { sku: string; onHand: number }[] }

declare const channel: Channel;
declare const signingKey: Buffer;
declare function readNewReportFiles(): AsyncIterable<{ storeId: string; bytes: Uint8Array }>;
declare function planReplenishment(report: StockReport): Promise<void>;
declare function quarantine(envelope: Envelope, reason: string): Promise<void>;

const wrapper = new EnvelopeWrapper(signingKey);

// Store side: the warehouse system is unchanged; the adapter adds the envelope.
for await (const file of readNewReportFiles()) {
  const envelope = wrapper.wrap(file.bytes, {
    source: `urn:store:${file.storeId}:wms`,
    type: "com.example.inventory.stock-report.v1",
    contentType: "application/json",
    ttlMs: 10 * 60_000,
  });
  await channel.publish("inventory.stock-reports", envelope);
}

// Headquarters side: business code sees a StockReport, never an envelope.
channel.consume("inventory.stock-reports", async (envelope) => {
  try {
    const { payload } = wrapper.unwrap(envelope);
    await planReplenishment(JSON.parse(payload.toString("utf8")) as StockReport);
  } catch (error) {
    if (error instanceof EnvelopeRejectedError) return quarantine(envelope, error.reason);
    throw error;
  }
});
```

गोदाम सिस्टम नहीं बदला, और `planReplenishment` को कोई अंदाज़ा नहीं कि हस्ताक्षर या समाप्ति मौजूद हैं। जब प्लेटफ़ॉर्म keys घुमाता है या एल्गोरिदम बदलता है, तो केवल wrapper बदलता है।

## कब उपयोग करें

- एक legacy या पैकेज्ड application को ऐसे infrastructure पर संदेश भेजने या प्राप्त करने हैं जिसे ऐसे headers, encoding, या सुरक्षा चाहिए जो वह नहीं बना सकता।
- आप चाहते हैं कि routers, ऑडिटिंग, और निगरानी headers के एक मानक समूह से काम करें, payload फ़ॉर्मेट जो भी हो।
- संदेश एक विश्वास सीमा पार करते हैं और उन्हें एक सुसंगत जगह पर लागू और जाँचे गए एक हस्ताक्षर या एन्क्रिप्शन की ज़रूरत है।
- payloads binary हैं या ऐसे फ़ॉर्मेट में जिसे transport सीधे नहीं ढो सकता, और उन्हें encoding चाहिए।
- आप अलग envelope परंपराएँ उपयोग करने वाले messaging सिस्टम के बीच bridge बनाते हैं।

## कब उपयोग न करें

- आपका messaging प्रोडक्ट पहले से वे headers देता है जो आपको मूल संदेश गुणों के रूप में चाहिए। body के अंदर एक दूसरा envelope बनाने के बजाय उन्हें उपयोग करें।
- हर निर्माता और उपभोक्ता आधुनिक कोड है जो एक साझा library के ज़रिए स्वयं headers सेट कर सकता है। एक [मैसेजिंग गेटवे](../मैसेजिंग-गेटवे/) साफ़ जोड़ हो सकता है।
- आपको payload की संरचना या अर्थ बदलना है। वह एक [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/) या [कंटेंट एनरिचर](../कंटेंट-एनरिचर/) है, envelope नहीं।
- payload बहुत बड़ा है। लपेटना मदद नहीं करता; उसे कहीं और संग्रहीत करें और एक [क्लेम चेक](../क्लेम-चेक/) के साथ एक संदर्भ भेजें।
- transport-स्तर की सुरक्षा, जैसे सभी पक्षों के बीच mutual TLS, पहले से वे गारंटी देती है जो आप प्रति संदेश जोड़ने वाले थे।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अपरिवर्तित applications सख़्त आवश्यकताओं वाले आदान-प्रदान में जुड़ सकते हैं | हर संदेश में आकार, CPU, और एक रूपांतरण क़दम जोड़ता है |
| infrastructure headers के एक मानक समूह से काम करता है | wrapper और unwrapper को फ़ॉर्मेट और keys पर ठीक सहमत होना होगा |
| सुरक्षा और encoding एक जगह सुसंगत रूप से लागू होते हैं | नेस्टेड envelopes debugging और tracing को कठिन बना सकते हैं |
| प्राप्तकर्ताओं को transport चिंताओं से मुक्त साफ़ डेटा मिलता है | बिना सोचे लागू करने पर मूल broker सुविधाओं को दोहराता है |
| envelope फ़ॉर्मेट payloads को छुए बिना विकसित हो सकता है | खोलते समय envelope खोना उपयोगी metadata गिरा सकता है, जैसे correlation ID |

केंद्रीय तनाव अलगाव और दोहराव के बीच है। एक साफ़ envelope प्लेटफ़ॉर्म और बिज़नेस को स्वतंत्र रूप से विकसित होने देता है, और वह अलगाव ही legacy सिस्टम और सीमा-पार ट्रैफ़िक के लिए लपेटने को सार्थक बनाता है। लेकिन हर messaging प्रोडक्ट के पास पहले से अपना कुछ envelope है, और एक envelope को आपके नियंत्रण वाले दूसरे के अंदर लपेटना एक जानबूझकर चुनाव होना चाहिए। जहाँ मूल headers पर्याप्त हों उन्हें उपयोग करें, और अपनी परत केवल उसके लिए जोड़ें जो वे व्यक्त नहीं कर सकते, जैसे end-to-end हस्ताक्षर जो एक अलग broker से एक hop से बचते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक canonical रूप पर हस्ताक्षर करें।** JSON key क्रम और whitespace स्थिर नहीं। एक निर्धारक string पर हस्ताक्षर करें, जैसा ऊपर, या encoded payload bytes और एक निश्चित header सूची पर।
- **उपयोगी metadata आगे पारित करें।** unwrapper को correlation ID और message ID प्राप्तकर्ता के logging संदर्भ को सौंपने चाहिए भले ही बिज़नेस कोड कभी envelope न देखे। [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/) देखें।
- **envelope का वर्ज़न करें।** एक `specversion` फ़ील्ड आपको पुराने उपभोक्ताओं को तोड़े बिना envelope बदलने देता है।
- **जहाँ कर सकें एक मानक उपयोग करें।** CloudEvents HTTP, AMQP, Kafka, और दूसरों के लिए attributes और bindings परिभाषित करता है, इसलिए दोनों ओर के tooling पहले से envelope समझते हैं।
- **खोलने पर समाप्ति जाँचें।** लपेटना एक समाप्ति सेट करने की स्वाभाविक जगह है और खोलना उसे लागू करने की ([मैसेज एक्सपायरेशन](../मैसेज-एक्सपायरेशन/) देखें)।
- **round trips टेस्ट करें।** हर payload टाइप के लिए, लपेटें फिर खोलें और bytes की तुलना करें। एक छेड़छाड़ टेस्ट जोड़ें जो एक byte पलटे और `bad-signature` की अपेक्षा करे।

## ज्ञात उपयोग

- सोप संदेश, जहाँ एक Envelope element में एक वैकल्पिक Header और एक Body होती है।
- क्लाउडइवेंट्स, transports के पार एक साझा envelope में इवेंट डेटा का वर्णन करने के लिए एक Cloud Native Computing Foundation विनिर्देश।
- RFC 5322 के तहत ईमेल, जहाँ From, To, और Message-ID जैसे header फ़ील्ड संदेश body को लपेटते हैं और मेल सर्वर headers पर कार्य करते हैं।
- टीसीपी/आईपी protocol stack, जहाँ हर परत ऊपर की परत के डेटा को अपने header से लपेटती है।
- एनसर्विसबस और मासट्रांज़िट जैसे messaging फ़्रेमवर्क, जो application संदेशों को टाइप, correlation, और बातचीत ट्रैकिंग के लिए अपने headers से लपेटते हैं।

## संबंधित पैटर्न

- [मैसेज](../मैसेज/): header और body की मूल संरचना जिसे एक envelope औपचारिक बनाता है।
- [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/): सामान्य रूपांतरण पैटर्न; एक envelope wrapper एक translator है जो एक परत जोड़ता और हटाता है।
- [फ़ॉर्मेट इंडिकेटर](../फ़ॉर्मेट-इंडिकेटर/): वह header जो प्राप्तकर्ताओं को बताता है कि payload कैसे पढ़ें, आमतौर पर envelope में ढोया।
- [चैनल अडैप्टर](../चैनल-अडैप्टर/): एक application को एक चैनल से जोड़ता है, और लपेटने और खोलने की एक आम जगह है।
- [मैसेजिंग गेटवे](../मैसेजिंग-गेटवे/): envelope प्रबंधन सहित, application कोड से messaging छिपाता है।
- [क्लेम चेक](../क्लेम-चेक/): एक बड़े payload को एक संदर्भ से बदलता है; अक्सर एक envelope के साथ जोड़ा।
- [कंटेंट एनरिचर](../कंटेंट-एनरिचर/): उसे लपेटने के बजाय स्वयं payload में बिज़नेस डेटा जोड़ता है।
- [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/): एक envelope द्वारा ढोए सबसे महत्वपूर्ण headers में से एक।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। Envelope Wrapper की मूल कैटलॉग प्रविष्टि। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Envelope Wrapper”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/EnvelopeWrapper.html>
- CloudEvents, “CloudEvents Specification”, version 1.0। <https://github.com/cloudevents/spec/blob/main/cloudevents/spec.md>
- W3C, “SOAP Version 1.2 Part 1: Messaging Framework”। <https://www.w3.org/TR/soap12-part1/>
- P. Resnick (संपादक), “Internet Message Format”, RFC 5322, IETF, 2008। <https://www.rfc-editor.org/rfc/rfc5322>
- RabbitMQ दस्तावेज़ीकरण, “AMQP 0-9-1 Model Explained”। <https://www.rabbitmq.com/tutorials/amqp-concepts>
- Wikipedia, “Encapsulation (networking)”। <https://en.wikipedia.org/wiki/Encapsulation_(networking)>
- Wikipedia, “SOAP”। <https://en.wikipedia.org/wiki/SOAP>
