---
title: नॉर्मलाइज़र
slug: नॉर्मलाइज़र
category: enterprise-integration
kind: pattern
summary: हर आने वाले संदेश को उसके फ़ॉर्मेट से चुने एक translator पर route करें, ताकि अलग आकारों में आने वाले अर्थ में समान संदेश सभी एक साझा फ़ॉर्मेट में निकलें।
aliases:
  - नॉर्मलाइज़र
  - सामान्यीकारक
  - Normalizer
tags:
  - messaging
  - message-transformation
  - data-formats
  - integration
related:
  - मैसेज-ट्रांसलेटर
  - कैनोनिकल-डेटा-मॉडल
  - कंटेंट-आधारित-राउटर
  - फ़ॉर्मेट-इंडिकेटर
  - डेटाटाइप-चैनल
  - अमान्य-मैसेज-चैनल
  - एंटी-करप्शन-लेयर
  - टॉलरेंट-रीडर
---
# नॉर्मलाइज़र

## सारांश

एक Normalizer उन संदेशों को स्वीकार करता है जिनका अर्थ एक ही है लेकिन जो अलग फ़ॉर्मेट में आते हैं, पता लगाता है कि हर एक कौन सा फ़ॉर्मेट उपयोग करता है, और उसे मेल खाते translator को सौंपता है। हर translator एक ही आउटपुट फ़ॉर्मेट बनाता है, इसलिए downstream सब कुछ एक आकार देखता है। यह एक [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/) है जिसके बाद [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/) का एक समूह है, एक अकेले घटक के रूप में पैकेज किया।

## उद्देश्य

एक सिस्टम को कई स्रोतों से एक ही प्रकार का बिज़नेस संदेश प्राप्त करने दें, हर एक अपने फ़ॉर्मेट के साथ, जबकि बाकी सिस्टम ठीक एक फ़ॉर्मेट से निपटे।

## समस्या

एक logistics कंपनी पर विचार करें जो कई carriers के ज़रिए भेजे पार्सल ट्रैक करती है। हर carrier tracking अपडेट एक [webhook](https://en.wikipedia.org/wiki/Webhook) endpoint पर धकेलता है, और हर एक अपनी बोली बोलता है:

- Carrier A `trackingNumber`, एक [ISO 8601](https://en.wikipedia.org/wiki/ISO_8601) timestamp, और `"OUT_FOR_DELIVERY"` जैसे स्टेटस कोड के साथ JSON भेजता है।
- Carrier B `awb` (air waybill), सेकंड में एक Unix timestamp, और संख्यात्मक स्टेटस कोड के साथ JSON भेजता है जहाँ `30` का मतलब “in transit” है।
- Carrier C, एक पुराना क्षेत्रीय भागीदार, एक स्थानीय तिथि फ़ॉर्मेट और एक मुक्त-टेक्स्ट स्टेटस column के साथ semicolon-से-अलग टेक्स्ट पंक्तियाँ upload करता है।

तीनों एक ही इवेंट का वर्णन करते हैं: “पार्सल X समय Z पर, स्थान L पर, स्टेटस Y पर पहुँचा”। फिर भी अगर हर फ़ॉर्मेट सीधे tracking सर्विस, ग्राहक notification सर्विस, और डिलीवरी एनालिटिक्स pipeline में बहता है, तो उनमें से हर उपभोक्ता में तीन parsing शाखाएँ उगती हैं। एक चौथा carrier जोड़ने का मतलब उन सभी को बदलना है। बदतर, शाखाएँ अलग भटकती हैं: एनालिटिक्स carrier B के कोड `35` को “delayed” से मैप करता है जबकि notifications उसे “in transit” मानते हैं, और ग्राहकों को ऐसे ईमेल मिलते हैं जो dashboard का खंडन करते हैं।

आप जो चाहते हैं वह एक जगह है जहाँ “किसी भी फ़ॉर्मेट में एक carrier tracking अपडेट” “हमारे फ़ॉर्मेट में एक tracking इवेंट” बन जाता है।

## संदर्भ और प्रभावी कारक

- **स्रोत आपके नियंत्रण से बाहर हैं।** भागीदारों, अधिग्रहीत सिस्टम, और विक्रेताओं के अपने फ़ॉर्मेट हैं और वे उन्हें आपके लिए नहीं बदलेंगे।
- **अर्थ साझा है, वाक्य-रचना नहीं।** संदेश एक ही बिज़नेस तथ्य ढोते हैं, इसलिए एक साझा प्रतिनिधित्व संभव है।
- **उपभोक्ताओं को स्रोतों के बारे में नहीं जानना चाहिए।** हर सोर्स फ़ॉर्मेट पहचानने वाला उपभोक्ता स्वयं को हर भागीदार से जोड़ता है।
- **समय के साथ नए स्रोत आते हैं।** एक जोड़ना एक स्थानीय बदलाव होना चाहिए।
- **फ़ॉर्मेट पहचान हमेशा तुच्छ नहीं।** कभी एक header, endpoint, या चैनल फ़ॉर्मेट पहचानता है; कभी आपको सामग्री सूँघनी पड़ती है।
- **अपरिचित इनपुट को कहीं जाना होगा।** एक संदेश को चुपचाप गिराना या आधा parse करना उसे ज़ोर से अस्वीकार करने से बुरा है।

## समाधान

इस प्रकार के संदेश के प्रवेश बिंदु पर एक Normalizer रखें। इसके दो भाग हैं जो साथ काम करते हैं:

- **फ़ॉर्मेट पहचानकर्ता (router)**: हर आने वाले संदेश की जाँच करता है और तय करता है कि वह किस फ़ॉर्मेट में है। यह एक [फ़ॉर्मेट इंडिकेटर](../फ़ॉर्मेट-इंडिकेटर/) जैसा एक header, वह चैनल या endpoint जिस पर संदेश आया, या स्वयं सामग्री (एक root element, एक फ़ील्ड नाम, एक जादुई prefix) उपयोग कर सकता है।
- **Translators**: प्रति सोर्स फ़ॉर्मेट एक, हर एक उस फ़ॉर्मेट को साझा आउटपुट फ़ॉर्मेट में बदलता है। हर translator ठीक एक बोली जानता है।

translators जो कुछ बनाते हैं वह एक अकेले आउटपुट चैनल पर जाता है। जिन संदेशों को पहचानकर्ता वर्गीकृत नहीं कर सकता, या जिन्हें एक translator parse नहीं कर सकता, वे जाँच के लिए एक [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/) पर जाते हैं।

आउटपुट फ़ॉर्मेट आमतौर पर एक [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/) संदेश होता है, हालाँकि होना ज़रूरी नहीं। अंतर मायने रखता है: Canonical Data Model कई एकीकरणों में साझा सहमत लक्ष्य फ़ॉर्मेट है, जबकि Normalizer वह तंत्र है जो एक संदेश टाइप के कई रूपों को एक अकेले फ़ॉर्मेट में बदलता है। आप एक ऐसे फ़ॉर्मेट में सामान्यीकृत कर सकते हैं जो एक उपभोक्ता के लिए निजी हो।

पड़ोसियों की तुलना करें। एक सादा Message Translator एक ज्ञात फ़ॉर्मेट को दूसरे में बदलता है। एक Content-Based Router संदेश बदले बिना एक गंतव्य चुनता है। Normalizer उन्हें जोड़ता है, और इसकी परिभाषित विशेषता कई-से-एक आकार है: कई इनपुट फ़ॉर्मेट, एक आउटपुट फ़ॉर्मेट, एक प्रकार के संदेश के लिए।

## संरचना

```mermaid
flowchart LR
    IN[Incoming tracking updates] --> D{Format detector}
    D -->|carrier A JSON| TA[Translator A]
    D -->|carrier B JSON| TB[Translator B]
    D -->|carrier C text| TC[Translator C]
    D -->|unknown| INV[Invalid message channel]
    TA --> OUT[Normalized TrackingEvent channel]
    TB --> OUT
    TC --> OUT
```

पहचानकर्ता translators के सामने बैठता है और कभी एक संदेश नहीं बदलता; यह केवल वर्गीकृत करता है। हर translator एक सोर्स संभालता है और साझा फ़ॉर्मेट निकालता है। downstream उपभोक्ता अकेले आउटपुट चैनल की सदस्यता लेते हैं और कभी एक carrier-विशिष्ट संदेश नहीं देखते। एक carrier जोड़ने का मतलब एक translator और एक पहचान नियम जोड़ना है।

## उदाहरण

यह TypeScript Normalizer समस्या के तीन carrier फ़ॉर्मेट संभालता है। पहचान नियम मौजूद होने पर webhook सोर्स header उपयोग करते हैं और सामग्री सूँघने पर लौटते हैं। हर translator एक `canHandle` जाँच और एक `translate` फ़ंक्शन वाला एक छोटा object है, इसलिए एक carrier जोड़ना सूची में एक प्रविष्टि जोड़ने का मामला है।

```typescript
export type TrackingStatus = "label-created" | "in-transit" | "out-for-delivery" | "delivered" | "exception";

export interface TrackingEvent {
  carrier: "carrier-a" | "carrier-b" | "carrier-c";
  trackingNumber: string;
  status: TrackingStatus;
  occurredAt: string; // ISO 8601, UTC
  location?: string;
}

export interface RawMessage {
  headers: Record<string, string | undefined>;
  body: string;
}

interface FormatTranslator {
  readonly name: TrackingEvent["carrier"];
  canHandle(message: RawMessage): boolean;
  translate(message: RawMessage): TrackingEvent[];
}

class UnparseableMessageError extends Error {}

const carrierA: FormatTranslator = {
  name: "carrier-a",
  canHandle: (m) => m.headers["x-source"] === "carrier-a" || m.body.includes('"trackingNumber"'),
  translate(m) {
    const data = JSON.parse(m.body) as { trackingNumber: string; status: string; timestamp: string; city?: string };
    const statuses: Record<string, TrackingStatus> = {
      LABEL_CREATED: "label-created",
      IN_TRANSIT: "in-transit",
      OUT_FOR_DELIVERY: "out-for-delivery",
      DELIVERED: "delivered",
    };
    return [{
      carrier: "carrier-a",
      trackingNumber: data.trackingNumber,
      status: statuses[data.status] ?? "exception",
      occurredAt: new Date(data.timestamp).toISOString(),
      location: data.city,
    }];
  },
};

const carrierB: FormatTranslator = {
  name: "carrier-b",
  canHandle: (m) => m.headers["x-source"] === "carrier-b" || m.body.includes('"awb"'),
  translate(m) {
    const data = JSON.parse(m.body) as { awb: string; code: number; ts: number; hub?: string };
    const status: TrackingStatus =
      data.code === 10 ? "label-created"
      : data.code === 30 ? "in-transit"
      : data.code === 40 ? "out-for-delivery"
      : data.code === 50 ? "delivered"
      : "exception";
    return [{
      carrier: "carrier-b",
      trackingNumber: data.awb,
      status,
      occurredAt: new Date(data.ts * 1000).toISOString(),
      location: data.hub,
    }];
  },
};

const carrierC: FormatTranslator = {
  name: "carrier-c",
  canHandle: (m) => m.headers["x-source"] === "carrier-c" || /^[A-Z0-9]+;\d{2}\.\d{2}\.\d{4}/.test(m.body),
  translate(m) {
    // One update per line: TRACKING;DD.MM.YYYY HH:MM;STATUS TEXT;DEPOT
    return m.body.trim().split("\n").map((line) => {
      const [trackingNumber, when, statusText, depot] = line.split(";");
      const match = /^(\d{2})\.(\d{2})\.(\d{4}) (\d{2}):(\d{2})$/.exec(when ?? "");
      if (!trackingNumber || !match || !statusText) throw new UnparseableMessageError(`Bad line: ${line}`);
      const [, dd, mm, yyyy, hh, min] = match;
      const text = statusText.toLowerCase();
      const status: TrackingStatus =
        text.includes("zugestellt") || text.includes("delivered") ? "delivered"
        : text.includes("zustellung") ? "out-for-delivery"
        : text.includes("transit") ? "in-transit"
        : "exception";
      return {
        carrier: "carrier-c" as const,
        trackingNumber,
        status,
        occurredAt: new Date(Date.UTC(+yyyy, +mm - 1, +dd, +hh, +min)).toISOString(),
        location: depot?.trim() || undefined,
      };
    });
  },
};

export class TrackingNormalizer {
  constructor(
    private readonly translators: readonly FormatTranslator[],
    private readonly publish: (event: TrackingEvent) => Promise<void>,
    private readonly reject: (message: RawMessage, reason: string) => Promise<void>,
  ) {}

  async handle(message: RawMessage): Promise<void> {
    const translator = this.translators.find((t) => t.canHandle(message));
    if (!translator) {
      await this.reject(message, "unrecognized format");
      return;
    }
    let events: TrackingEvent[];
    try {
      events = translator.translate(message);
    } catch (error) {
      await this.reject(message, `${translator.name}: ${(error as Error).message}`);
      return;
    }
    for (const event of events) await this.publish(event);
  }
}
```

इसे जोड़ना translators की सूची और दो चैनल लेता है:

```typescript
const normalizer = new TrackingNormalizer(
  [carrierA, carrierB, carrierC],
  (event) => broker.send("tracking.events", JSON.stringify(event)),
  (message, reason) => broker.send("tracking.invalid", JSON.stringify({ reason, message })),
);

await normalizer.handle({
  headers: { "x-source": "carrier-b" },
  body: '{"awb":"7781200045","code":30,"ts":1765440000,"hub":"Leipzig"}',
});

declare const broker: { send(channel: string, body: string): Promise<void> };
```

ध्यान दें कि सोर्स header सूँघने पर जीतता है। सामग्री सूँघना एक fallback है, और सूची का क्रम तब मायने रखता है जब दो sniffers मेल खा सकते हैं। Carrier C का translator यह भी दिखाता है कि एक Normalizer एक इनपुट को कई आउटपुट संदेशों में विभाजित कर सकता है, जो batch फ़ॉर्मेट के साथ आम है। (संक्षिप्तता के लिए यहाँ Carrier C के स्थानीय timestamps को UTC माना गया है; एक वास्तविक translator भागीदार का time zone लागू करेगा।)

## कब उपयोग करें

- कई स्रोत अलग फ़ॉर्मेट में एक ही प्रकार का बिज़नेस संदेश भेजते हैं, और आप उन्हें सहमत नहीं करा सकते।
- आप भागीदारों, अधिग्रहीत कंपनियों, या विक्रेता प्रोडक्ट को एकीकृत करते हैं, और समय के साथ नए आते हैं।
- वरना कई उपभोक्ता हर एक हर सोर्स फ़ॉर्मेट parse करेंगे।
- आप एक [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/) अपना रहे हैं और legacy फ़ॉर्मेट को उसमें बदलने के लिए एक जगह चाहिए।
- आपको सुसंगत अर्थ लागू करने के लिए एक जगह चाहिए, जैसे सभी के लिए स्टेटस कोड या time zones को समान रूप से मैप करना।

## कब उपयोग न करें

- केवल एक सोर्स फ़ॉर्मेट है। एक अकेला [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/) पर्याप्त है।
- संदेश अर्थ में समान नहीं। एक ऑर्डर और एक invoice को एक schema में धकेलना एक अस्पष्ट union टाइप बनाता है जो किसी की मदद नहीं करता। प्रति टाइप अलग चैनल और एक [डेटाटाइप चैनल](../डेटाटाइप-चैनल/) उपयोग करें।
- स्रोत केवल वैकल्पिक फ़ील्ड में भिन्न हैं जिन्हें एक [टॉलरेंट रीडर](../टॉलरेंट-रीडर/) अनदेखा कर सकता है।
- उपभोक्ताओं को सच में सोर्स-विशिष्ट विवरण चाहिए जिसे साझा फ़ॉर्मेट फेंक देगा, जैसे एक carrier के मालिकाना diagnostic फ़ील्ड। साझा मूल को सामान्यीकृत करें और मूल को साथ भेजें, या उस उपभोक्ता को कच्चा feed पढ़ने दें।
- हर सोर्स का पहले से अपना चैनल है और आप दोनों छोर नियंत्रित करते हैं। हर चैनल पर एक translator एक router और translators से सरल है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उपभोक्ता एक फ़ॉर्मेट देखते हैं और स्रोतों से अनजान रहते हैं | साझा फ़ॉर्मेट सोर्स-विशिष्ट विवरण खो सकता है |
| एक सोर्स जोड़ना एक स्थानीय बदलाव है: एक translator, एक नियम | जब फ़ॉर्मेट एक जैसे दिखते हैं तो सामग्री सूँघना संदेशों को ग़लत वर्गीकृत कर सकता है |
| अर्थपूर्ण mapping (कोड, इकाइयाँ, time zones) लागू करने के लिए एक जगह | अगर हर टीम इसे संपादित करे तो एक बाधा और एक समन्वय बिंदु बन जाता है |
| अपरिचित इनपुट एक जगह दृश्य रूप से विफल होता है | अज्ञात मानों को चुपचाप डिफ़ॉल्ट पर मैप करने वाले translators डेटा गुणवत्ता समस्याएँ छिपा सकते हैं |
| टेस्ट करना आसान: हर translator नमूना इनपुट वाला एक शुद्ध फ़ंक्शन है | साझा फ़ॉर्मेट में बदलाव हर translator में लहर की तरह फैलते हैं |

केंद्रीय तनाव एकरूपता और निष्ठा के बीच है। आप जितना आक्रामक रूप से सामान्यीकृत करते हैं, उपभोक्ता उतने सरल होते हैं, और आप उतनी अधिक सोर्स बारीकी फेंकते हैं। आउटपुट फ़ॉर्मेट इससे चुनें कि उपभोक्ताओं को वास्तव में क्या चाहिए, निदान के लिए मूल की एक कच्ची कॉपी (या उसका एक संदर्भ) रखें, और जो कुछ भी आप विश्वास से मैप नहीं कर सकते उसे अनुमान लगाने के बजाय एक स्पष्ट अपवाद स्टेटस या अमान्य चैनल पर route करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **स्पष्ट फ़ॉर्मेट पहचान को प्राथमिकता दें।** प्रति सोर्स अलग endpoints, एक सोर्स header, या एक [फ़ॉर्मेट इंडिकेटर](../फ़ॉर्मेट-इंडिकेटर/) सामग्री सूँघने को मात देते हैं। केवल fallback के रूप में सूँघें, और नियमों को परस्पर अनन्य बनाएँ।
- **translators शुद्ध रखें।** केवल डेटा बदलने वाले translator को हर सोर्स के दर्ज नमूना संदेशों से unit test करना आसान है। उन नमूनों को repository में fixtures के रूप में संग्रहीत करें।
- **अज्ञात मान गिनें।** एक अपरिचित स्टेटस कोड को `"exception"` से मैप करना उचित है, लेकिन ऐसा होने पर एक metric निकालें, वरना एक भागीदार का नया कोड महीनों तक अनदेखा रहेगा।
- **उत्पत्ति सुरक्षित रखें।** सामान्यीकृत आउटपुट में सोर्स नाम और मूल message ID ढोएँ ताकि सहायता कर्मचारी एक अजीब इवेंट को उसके कच्चे इनपुट तक trace कर सकें।
- **किनारे पर सामान्यीकृत करें।** Normalizer को प्रवेश बिंदु के जितना संभव हो क़रीब रखें, एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) की भावना में, ताकि विदेशी फ़ॉर्मेट कभी अंदर लीक न हों।
- **आउटपुट का वर्ज़न करें।** जब साझा फ़ॉर्मेट बदलता है, तो उपभोक्ताओं के migrate होने तक नया वर्ज़न पुराने के साथ प्रकाशित करें।

## ज्ञात उपयोग

- अपाचे कैमल Normalizer EIP को Message Translators के साथ जुड़े एक Content-Based Router के रूप में दस्तावेज़ित करता है, अपने routing और रूपांतरण building blocks का उपयोग करते हुए।
- म्यूलसॉफ़्ट Anypoint, एज़्योर Logic Apps, और स्प्रिंग इंटीग्रेशन जैसे एकीकरण प्लेटफ़ॉर्म आमतौर पर सामान्यीकरण को एक router क़दम और उसके बाद प्रति-फ़ॉर्मेट transformers के रूप में लागू करते हैं।
- इलेक्ट्रॉनिक डेटा इंटरचेंज (EDI) gateways नियमित रूप से ANSI X12, EDIFACT, और भागीदार-विशिष्ट flat files जैसे फ़ॉर्मेट में भागीदार दस्तावेज़ों को enterprise resource planning सिस्टम को देने से पहले एक आंतरिक फ़ॉर्मेट में सामान्यीकृत करते हैं।
- भुगतान और बैंकिंग hubs migration कार्यक्रमों के दौरान legacy संदेश फ़ॉर्मेट को ISO 20022 प्रतिनिधित्वों में सामान्यीकृत करते हैं।

## संबंधित पैटर्न

- [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/): एक फ़ॉर्मेट को दूसरे में बदलता है; एक Normalizer में प्रति सोर्स फ़ॉर्मेट एक translator है।
- [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/): सामग्री से एक गंतव्य चुनता है; Normalizer का पहचानकर्ता एक है।
- [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/): साझा लक्ष्य फ़ॉर्मेट जो एक Normalizer अक्सर बनाता है।
- [फ़ॉर्मेट इंडिकेटर](../फ़ॉर्मेट-इंडिकेटर/): एक फ़ील्ड या header जो पहचानकर्ता को बताता है कि उसके पास कौन सा फ़ॉर्मेट है, अनुमान से बचाते हुए।
- [डेटाटाइप चैनल](../डेटाटाइप-चैनल/): प्रति संदेश टाइप एक चैनल; सामान्यीकरण एक टाइप के भीतर होता है, टाइपों के पार नहीं।
- [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/): जहाँ संदेश जाते हैं जब कोई translator उन्हें स्वीकार नहीं करता।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): एक domain-driven design सीमा जो विदेशी मॉडल अनुवादित करती है; एक Normalizer अक्सर उसका messaging-पक्ष कार्यान्वयन है।
- [टॉलरेंट रीडर](../टॉलरेंट-रीडर/): एक translator के बिना छोटे बदलाव सोखता है; इसे तब उपयोग करें जब फ़ॉर्मेट केवल थोड़े भिन्न हों।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। अध्याय 8, “Message Transformation”, Normalizer का परिचय देता है।
- Gregor Hohpe और Bobby Woolf, “Normalizer”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Normalizer.html>
- Gregor Hohpe और Bobby Woolf, “Message Translator”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageTranslator.html>
- Apache Camel दस्तावेज़ीकरण, “Normalizer”। <https://camel.apache.org/components/latest/eips/normalizer.html>
- Spring Integration संदर्भ दस्तावेज़ीकरण, “Transformer”। <https://docs.spring.io/spring-integration/reference/transformer.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। अध्याय 14 Anti-Corruption Layer कवर करता है।
- Martin Fowler, “TolerantReader”, martinfowler.com, 2011। <https://martinfowler.com/bliki/TolerantReader.html>
- Wikipedia, “Data mapping”। <https://en.wikipedia.org/wiki/Data_mapping>
- Wikipedia, “Electronic Data Interchange”। <https://en.wikipedia.org/wiki/Electronic_Data_Interchange>
