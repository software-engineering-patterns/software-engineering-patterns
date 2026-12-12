---
title: फ़ॉर्मेट इंडिकेटर
slug: फ़ॉर्मेट-इंडिकेटर
category: enterprise-integration
kind: pattern
summary: हर संदेश में एक फ़ील्ड रखें जो बताए कि वह कौन सा फ़ॉर्मेट या वर्ज़न उपयोग करता है, ताकि फ़ॉर्मेट के विकसित होते हुए प्राप्तकर्ता उसे सही ढंग से parse कर सकें।
aliases:
  - फ़ॉर्मेट इंडिकेटर
  - फ़ॉर्मेट संकेतक
  - Format Indicator
  - Message Version
  - Schema Identifier
tags:
  - messaging
  - integration
  - versioning
  - schema-evolution
related:
  - मैसेज
  - डेटाटाइप-चैनल
  - मैसेज-ट्रांसलेटर
  - नॉर्मलाइज़र
  - टॉलरेंट-रीडर
  - api-वर्ज़निंग
  - कैनोनिकल-डेटा-मॉडल
  - एनवेलप-रैपर
---
# फ़ॉर्मेट इंडिकेटर

## सारांश

एक Format Indicator एक संदेश में डेटा का एक टुकड़ा है जो प्राप्तकर्ता को बताता है कि बाकी को कैसे पढ़ना है। यह एक वर्ज़न नंबर, कहीं और रखे स्कीमा का एक संदर्भ, या स्वयं स्कीमा हो सकता है। इसके साथ, producers समय के साथ एक संदेश फ़ॉर्मेट बदल सकते हैं, और प्राप्तकर्ता अनुमान लगाने के बजाय पुराने और नए फ़ॉर्मेट साथ-साथ संभाल सकते हैं।

## अन्य नाम

संदेश वर्ज़न (Message Version), स्कीमा आइडेंटिफ़ायर (Schema Identifier), content type (जब एक [media type](https://en.wikipedia.org/wiki/Media_type) के रूप में व्यक्त किया जाए)।

## उद्देश्य

हर भेजने वाले और प्राप्तकर्ता के एक समन्वित, एक-साथ अपग्रेड के बिना एक संदेश फ़ॉर्मेट को बदलने दें, हर संदेश को अपने फ़ॉर्मेट के बारे में स्व-वर्णनात्मक बनाकर।

## समस्या

एक ऑर्डर सर्विस `OrderPlaced` इवेंट प्रकाशित करती है जिनका उपभोग बिलिंग, शिपिंग, एनालिटिक्स, और एक loyalty कार्यक्रम करते हैं। टीम को कई मुद्राएँ सपोर्ट करनी हैं, इसलिए कुल `"total": 49.90` (अंतर्निहित रूप से US डॉलर) से `"total": { "amountMinor": 4990, "currency": "USD" }` में बदलता है।

तीन टीमों के स्वामित्व वाले चार उपभोक्ता सभी एक ही क्षण deploy नहीं कर सकते। कुछ इवेंट पहले से पुराने फ़ॉर्मेट में queues और topics में बैठे हैं; एनालिटिक्स हर तिमाही एक साल का इतिहास replay करता है। बिलिंग एक ऐसा इवेंट प्राप्त करता है जहाँ `total` एक ऑब्जेक्ट है, उसे एक संख्या मानने की कोशिश करता है, और या तो crash होता है या, और बुरा, `NaN` की गणना करता है और चुपचाप उसे एक इनवॉइस में लिख देता है।

प्राप्तकर्ता आकार सूँघ सकते हैं (“अगर `total` एक ऑब्जेक्ट है, तो यह नया फ़ॉर्मेट होना चाहिए”), लेकिन सूँघना जल्दी टूट जाता है। दो वर्ज़न का एक ही आकार अलग अर्थों के साथ हो सकता है (सेंट बनाम डॉलर), एक तीसरा वर्ज़न पहले जैसा दिख सकता है, और हर उपभोक्ता के अपने नाज़ुक अनुमान-नियम बन जाते हैं। प्राप्तकर्ता को जो चाहिए वह यह है कि संदेश स्पष्ट रूप से कहे कि वह किस फ़ॉर्मेट में है।

## संदर्भ और प्रभावी कारक

- **फ़ॉर्मेट विकसित होते हैं।** बिज़नेस आवश्यकताएँ फ़ील्ड अर्थ बदलती हैं, संरचनाएँ जोड़ती हैं, और फ़ील्ड retire करती हैं। [Schema evolution](https://en.wikipedia.org/wiki/Schema_evolution) जीवन का एक तथ्य है।
- **भेजने वाले और प्राप्तकर्ता स्वतंत्र रूप से deploy करते हैं।** एक से अधिक टीम वाले किसी भी एकीकरण में, एक खिड़की होगी जहाँ पुराने और नए वर्ज़न सह-अस्तित्व में रहते हैं।
- **संदेश कोड से अधिक जीते हैं।** संदेश queues में प्रतीक्षा करते हैं, logs और topics में बैठते हैं, और महीनों बाद replay होते हैं।
- **आकार अर्थ नहीं है।** दो फ़ॉर्मेट संरचनात्मक रूप से समान और अर्थ में भिन्न हो सकते हैं, इसलिए प्राप्तकर्ता फ़ॉर्मेट का विश्वसनीय अनुमान नहीं लगा सकते।
- **स्व-वर्णन bytes लेता है।** हर संदेश के साथ एक पूरा स्कीमा भेजना महँगा है; केवल एक संख्या भेजने के लिए संख्या देखने को कहीं जगह चाहिए।
- **प्रति फ़ॉर्मेट अलग चैनल infrastructure को गुणा करते हैं।** प्रति वर्ज़न एक [डेटाटाइप चैनल](../डेटाटाइप-चैनल/) साफ़ है लेकिन कई वर्ज़न तक scale करना कठिन है।

## समाधान

हर संदेश में, header में या body में एक स्थिर स्थिति पर, एक format indicator जोड़ें, और प्राप्तकर्ताओं से कुछ भी और व्याख्या करने से पहले उसे पढ़वाएँ। Enterprise Integration Patterns पुस्तक तीन रूप वर्णित करती है:

- **वर्ज़न नंबर**: `2` या `orders.order-placed.v2` जैसा एक सरल आइडेंटिफ़ायर। भेजने वाले और प्राप्तकर्ता दस्तावेज़ीकरण, कोड, या अनुबंधों के ज़रिए हर वर्ज़न की परिभाषा साझा करते हैं।
- **Foreign key**: एक आइडेंटिफ़ायर जो कहीं और रखे एक फ़ॉर्मेट दस्तावेज़ की ओर इशारा करता है, जैसे एक schema registry में एक स्कीमा ID या एक JSON Schema का URL। wire पर छोटा, लेकिन प्राप्तकर्ता को registry तक पहुँच चाहिए।
- **फ़ॉर्मेट दस्तावेज़**: स्वयं स्कीमा, संदेश में अंतर्निहित। पूरी तरह आत्मनिर्भर, और आकार में महँगा; व्यक्तिगत संदेशों के बजाय ज़्यादातर फ़ाइलों और batch containers के लिए उपयोग होता है।

प्रतिभागी हैं:

- **भेजने वाला**: अपने बनाए हर संदेश पर संकेतक लगाता है, हमेशा उस फ़ॉर्मेट से मेल खाते हुए जो उसने वास्तव में लिखा।
- **फ़ॉर्मेट registry या अनुबंध**: परिभाषित करता है कि हर संकेतक मान का क्या मतलब है। यह एक साझा कोड लाइब्रेरी, एक दस्तावेज़, या एक schema registry सर्विस हो सकता है।
- **प्राप्तकर्ता**: पहले संकेतक पढ़ता है, फिर उस फ़ॉर्मेट के parser या upgrader को dispatch करता है। अज्ञात फ़ॉर्मेट स्पष्ट रूप से अस्वीकार होते हैं, उदाहरण के लिए एक [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/) पर।

एक आम प्राप्तकर्ता तकनीक हर ज्ञात पुराने वर्ज़न को parse होते ही वर्तमान इन-मेमोरी मॉडल में “upcast” करना है, ताकि बिज़नेस लॉजिक केवल एक आकार देखे। यह एक छोटा, स्थानीय [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/) है, और एक साझा चैनल के सामने उनका एक बेड़ा एक [नॉर्मलाइज़र](../नॉर्मलाइज़र/) है।

## संरचना

```mermaid
flowchart LR
    P1[Order service v1] -->|"format: order-placed/1"| CH[(orders channel)]
    P2[Order service v2] -->|"format: order-placed/2"| CH
    CH --> R[Receiver]
    R --> D{Read format indicator}
    D -->|order-placed/1| U1[Parse v1, upcast to v2]
    D -->|order-placed/2| U2[Parse v2]
    D -->|unknown| INV[(Invalid message channel)]
    U1 --> B[Business logic on current model]
    U2 --> B
```

दोनों producer वर्ज़न एक ही चैनल पर लिखते हैं। प्राप्तकर्ता यह तय करने के लिए केवल संकेतक देखता है कि कौन सा parser उपयोग करना है, पुराने फ़ॉर्मेट को वर्तमान मॉडल में बदलता है, और जो कुछ भी वह नहीं पहचानता उसे अनुमान लगाने के बजाय एक अमान्य संदेश चैनल पर भेजता है।

## उदाहरण

ऑर्डर सर्विस हर इवेंट को एक `format` header से टैग करती है। बिलिंग प्रति वर्ज़न एक decoder दर्ज करता है और वर्ज़न 1 को वर्ज़न 2 मॉडल में upcast करता है।

```typescript
interface Envelope {
  headers: {
    messageId: string;
    format: string; // for example "orders.order-placed/2"
    contentType: "application/json";
  };
  payload: string; // serialized body
}

// The current in-memory model that business logic uses.
interface OrderPlaced {
  orderId: string;
  customerId: string;
  total: { amountMinor: number; currency: string };
  placedAt: Date;
}

// Wire shapes for each published version.
interface OrderPlacedV1 { orderId: string; customerId: string; total: number; placedAt: string }
interface OrderPlacedV2 {
  orderId: string;
  customerId: string;
  total: { amountMinor: number; currency: string };
  placedAt: string;
}

type Decoder<T> = (payload: string) => T;

class UnknownFormatError extends Error {
  constructor(public readonly format: string) {
    super(`No decoder registered for format "${format}"`);
    this.name = "UnknownFormatError";
  }
}

export class FormatDispatcher<T> {
  private readonly decoders = new Map<string, Decoder<T>>();

  register(format: string, decoder: Decoder<T>): this {
    this.decoders.set(format, decoder);
    return this;
  }

  decode(envelope: Envelope): T {
    const decoder = this.decoders.get(envelope.headers.format);
    if (!decoder) throw new UnknownFormatError(envelope.headers.format);
    return decoder(envelope.payload);
  }
}

const orderPlaced = new FormatDispatcher<OrderPlaced>()
  .register("orders.order-placed/1", (payload) => {
    const v1 = JSON.parse(payload) as OrderPlacedV1;
    // Version 1 totals were US dollars as a decimal number.
    return {
      orderId: v1.orderId,
      customerId: v1.customerId,
      total: { amountMinor: Math.round(v1.total * 100), currency: "USD" },
      placedAt: new Date(v1.placedAt),
    };
  })
  .register("orders.order-placed/2", (payload) => {
    const v2 = JSON.parse(payload) as OrderPlacedV2;
    return { ...v2, placedAt: new Date(v2.placedAt) };
  });
```

producing पक्ष पर, फ़ॉर्मेट string serializer के बगल में रहती है, इसलिए यह वास्तव में लिखे आकार से अलग नहीं बह सकती। consuming पक्ष पर, अज्ञात फ़ॉर्मेट उपभोक्ता loop को crash करने के बजाय एक तरफ़ route होते हैं।

```typescript
// Producer: one constant per published format, kept next to the serializer.
const ORDER_PLACED_FORMAT = "orders.order-placed/2";

export function serializeOrderPlaced(event: OrderPlaced, messageId: string): Envelope {
  const wire: OrderPlacedV2 = { ...event, placedAt: event.placedAt.toISOString() };
  return {
    headers: { messageId, format: ORDER_PLACED_FORMAT, contentType: "application/json" },
    payload: JSON.stringify(wire),
  };
}

// Consumer: billing.
export async function onOrderMessage(envelope: Envelope): Promise<void> {
  let event: OrderPlaced;
  try {
    event = orderPlaced.decode(envelope);
  } catch (error) {
    if (error instanceof UnknownFormatError) {
      await invalidMessages.send("billing.invalid", envelope, error.message);
      return;
    }
    throw error;
  }
  await createInvoice(event.orderId, event.customerId, event.total);
}

declare const invalidMessages: { send(channel: string, envelope: Envelope, reason: string): Promise<void> };
declare function createInvoice(
  orderId: string,
  customerId: string,
  total: { amountMinor: number; currency: string },
): Promise<void>;
```

वर्ज़न 1 से upcast वास्तविक ज्ञान एन्कोड करता है (“वर्ज़न 1 का मतलब डॉलर था”), जो ठीक वह ज्ञान है जो एक आकार-सूँघने वाला अनुमान-नियम ग़लत करेगा। एक बार कहीं भी कोई वर्ज़न 1 संदेश न बचे, replay योग्य इतिहास सहित, तो आप वह decoder डिलीट कर सकते हैं।

## कब उपयोग करें

- एक संदेश फ़ॉर्मेट बदलेगा जबकि पुराने संदेश, पुराने producers, या पुराने उपभोक्ता अभी भी मौजूद हैं।
- संदेश संग्रहीत और replay होते हैं, जैसे इवेंट logs या [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) में, इसलिए पुराने फ़ॉर्मेट अनिश्चित काल तक पठनीय रहने चाहिए।
- कई फ़ॉर्मेट एक चैनल साझा करते हैं और प्रति फ़ॉर्मेट एक चैनल बनाना अव्यावहारिक है।
- producers और उपभोक्ता स्वतंत्र release कार्यक्रमों वाली अलग टीमों या संगठनों के हैं।
- आप बिज़नेस लॉजिक के गहरे अंदर विफल होने के बजाय अज्ञात फ़ॉर्मेट को स्पष्ट रूप से अस्वीकार करना चाहते हैं।

## कब उपयोग न करें

- producer और उपभोक्ता एक इकाई के रूप में साथ deploy होते हैं और वर्ज़न के बीच कोई संदेश स्थायी नहीं रहते; एक फ़ॉर्मेट फ़ील्ड बिना लाभ के औपचारिकता जोड़ता है।
- आपका serialization फ़ॉर्मेट पहले से संगत विकास संभालता है और आप केवल संगत बदलाव करते हैं। एक [टॉलरेंट रीडर](../टॉलरेंट-रीडर/) में वैकल्पिक फ़ील्ड जोड़ने के लिए वर्ज़न बढ़ाना ज़रूरी नहीं।
- हर फ़ॉर्मेट का अपना स्वाभाविक चैनल है, और प्रति टाइप एक [डेटाटाइप चैनल](../डेटाटाइप-चैनल/) आपकी topology के लिए सरल है।
- आप हर छोटे बदलाव का वर्ज़न करने को ललचाते हैं। प्रति फ़ील्ड जोड़ एक वर्ज़न दर्जनों decoders बनाता है; नए वर्ज़न टूटने वाले बदलावों के लिए आरक्षित रखें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| producers और उपभोक्ता स्वतंत्र रूप से अपग्रेड कर सकते हैं | प्राप्तकर्ताओं को अभी भी प्रचलित हर वर्ज़न के लिए decoders रखने होंगे |
| queues और logs में पुराने संदेश पठनीय रहते हैं | हाथ से सेट होने पर संकेतक और वास्तविक सामग्री अलग बह सकते हैं |
| अज्ञात फ़ॉर्मेट जल्दी और दृश्यमान रूप से विफल होते हैं | foreign-key संकेतक प्राप्तकर्ताओं को एक registry पर निर्भर बनाते हैं |
| कई फ़ॉर्मेट एक चैनल साझा कर सकते हैं | अंतर्निहित फ़ॉर्मेट दस्तावेज़ हर संदेश को फुलाते हैं |
| upcasting बिज़नेस लॉजिक को एक अकेले मॉडल पर रखता है | “टूटने वाला बदलाव” क्या है यह तय करने के लिए टीम अनुशासन चाहिए |

केंद्रीय तनाव लचीलेपन और संचित लागत के बीच है। आपका प्रकाशित हर फ़ॉर्मेट एक वादा बन जाता है जिसका प्राप्तकर्ता सम्मान करते रहते हैं, अक्सर तब तक जब तक संदेश रखे जाते हैं। एक Format Indicator सह-अस्तित्व को संभव बनाता है; यह इसे मुफ़्त नहीं बनाता। इसे संगतता नियमों (जोड़ने वाले बदलाव उसी वर्ज़न पर रहते हैं, टूटने वालों को एक नया वर्ज़न मिलता है), एक अप्रचलन प्रक्रिया, और यह जानने के तरीक़े के साथ जोड़ें कि अंतिम पुराना संदेश कब चला गया।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **संकेतक वहाँ रखें जहाँ उसे body parse किए बिना पढ़ा जा सके।** एक header या एक स्थिर prefix काम करता है। अगर संकेतक एक JSON body के अंदर है, तो प्राप्तकर्ता को यह जानने से पहले parse करना होगा कि कैसे parse करना है।
- **फ़ॉर्मेट का नाम दें, केवल संख्याएँ नहीं।** `orders.order-placed/2` logs और dashboards में कॉपी होने से बचता है; `2` नहीं।
- **संकेतक serializer से जनरेट करें।** हाथ से सेट वर्ज़न strings बहती हैं। हर फ़ॉर्मेट constant को उस कोड या स्कीमा से बाँधें जो उसे बनाता है।
- **जहाँ फ़िट हों media types उपयोग करें।** HTTP पर और कई brokers में, `application/vnd.example.order-placed.v2+json` जैसा एक content type संकेतक के लिए एक मानक जगह है; [RFC 6838](https://www.rfc-editor.org/rfc/rfc6838) vendor media types कवर करता है।
- **encoding को फ़ॉर्मेट से अलग करें।** “यह JSON है” और “यह order-placed वर्ज़न 2 है” अलग तथ्य हैं। अगर आपका चैनल एक से अधिक serialization ढोता है तो दोनों रखें।
- **किनारे पर upcast करें।** decode करने के ठीक बाद पुराने फ़ॉर्मेट को वर्तमान मॉडल में बदलें, एक जगह, ताकि बिज़नेस लॉजिक वर्ज़न पर शाखा न बनाए।
- **हर decoder को दर्ज नमूनों के साथ टेस्ट करें।** हर वर्ज़न के वास्तविक उदाहरण संदेश टेस्ट suite में रखें; consumer-driven contract tests यहाँ मदद करते हैं।

## ज्ञात उपयोग

- माइम (MIME) एक body के फ़ॉर्मेट का वर्णन करने के लिए `Content-Type` header उपयोग करता है ([RFC 2045](https://www.rfc-editor.org/rfc/rfc2045)), और HTTP अनुरोधों और प्रतिक्रियाओं के लिए उसका पुनः उपयोग करता है।
- क्लाउडइवेंट्स विनिर्देश envelope फ़ॉर्मेट के लिए `specversion`, डेटा की encoding के लिए `datacontenttype`, और एक वैकल्पिक `dataschema` URI परिभाषित करता है जो डेटा के स्कीमा की पहचान करता है।
- कॉन्फ़्लुएंट Schema Registry serializers हर Kafka रिकॉर्ड के आगे एक magic byte और एक स्कीमा ID लगाते हैं, एक foreign-key शैली का format indicator जिसे उपभोक्ता registry के विरुद्ध हल करते हैं।
- अपाचे एव्रो object container फ़ाइलें फ़ाइल header में लेखक का स्कीमा अंतर्निहित करती हैं, स्वयं फ़ॉर्मेट दस्तावेज़ भेजने का एक उदाहरण।
- एक्सएमएल दस्तावेज़ आमतौर पर ऐसे namespaces उपयोग करते हैं जिनमें एक वर्ज़न शामिल होता है, ताकि प्राप्तकर्ता स्कीमा वर्ज़न को अलग बता सकें।

## संबंधित पैटर्न

- [डेटाटाइप चैनल](../डेटाटाइप-चैनल/): संदेश में उन्हें लेबल करने के बजाय चैनल से फ़ॉर्मेट को अलग करने का विकल्प।
- [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/): एक फ़ॉर्मेट को दूसरे में बदलता है; upcasters छोटे translators हैं।
- [नॉर्मलाइज़र](../नॉर्मलाइज़र/): हर संदेश को सही translator पर route करने के लिए फ़ॉर्मेट पहचान उपयोग करता है, एक साझा फ़ॉर्मेट बनाते हुए।
- [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/): चलन में फ़ॉर्मेट की संख्या घटाता है; canonical मॉडल के वर्ज़न को फिर भी एक संकेतक चाहिए।
- [एनवेलप रैपर](../एनवेलप-रैपर/): वह header जगह देता है जहाँ संकेतक आमतौर पर रहता है।
- [टॉलरेंट रीडर](../टॉलरेंट-रीडर/): संगत बदलावों को सोखता है ताकि कम वर्ज़न चाहिए हों।
- [API वर्ज़निंग](../api-वर्ज़निंग/): उसी समस्या का synchronous API समकक्ष।
- [मैसेज](../मैसेज/): format indicator एक संदेश के header का हिस्सा है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> वर्ज़न नंबर, foreign key, और फ़ॉर्मेट दस्तावेज़ रूपों का वर्णन करता है।
- Gregor Hohpe, “Format Indicator”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/FormatIndicator.html>
- CloudEvents विनिर्देश, Cloud Native Computing Foundation। <https://github.com/cloudevents/spec/blob/main/cloudevents/spec.md>
- N. Freed और N. Borenstein, “Multipurpose Internet Mail Extensions (MIME) Part One: Format of Internet Message Bodies”, RFC 2045, IETF, 1996। <https://www.rfc-editor.org/rfc/rfc2045>
- N. Freed, J. Klensin, और T. Hansen, “Media Type Specifications and Registration Procedures”, RFC 6838, IETF, 2013। <https://www.rfc-editor.org/rfc/rfc6838>
- Confluent दस्तावेज़ीकरण, “Formats, Serializers, and Deserializers”, Schema Registry। <https://docs.confluent.io/platform/current/schema-registry/fundamentals/serdes-develop/index.html>
- Apache Avro दस्तावेज़ीकरण। <https://avro.apache.org/docs/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017। अध्याय 4, “Encoding and Evolution”।
- Greg Young, *Versioning in an Event Sourced System*, Leanpub, 2017।
- Martin Fowler, “TolerantReader”, martinfowler.com, 2011। <https://martinfowler.com/bliki/TolerantReader.html>
