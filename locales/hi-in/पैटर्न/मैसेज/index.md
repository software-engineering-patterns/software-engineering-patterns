---
title: मैसेज
slug: मैसेज
category: enterprise-integration
kind: pattern
summary: एक एप्लिकेशन द्वारा दूसरे को भेजे डेटा को एक आत्मनिर्भर रिकॉर्ड के रूप में पैक करें, एक header के साथ जिसे messaging सिस्टम और प्राप्तकर्ता समझते हैं और एक body जिसकी व्याख्या प्राप्तकर्ता करता है।
aliases:
  - मैसेज
  - संदेश
  - लिफ़ाफ़ा
  - Message
  - Envelope
tags:
  - messaging
  - eip
  - message-construction
  - data-exchange
related:
  - मैसेजिंग
  - मैसेज-चैनल
  - कमांड-मैसेज
  - डॉक्यूमेंट-मैसेज
  - इवेंट-मैसेज
  - एनवेलप-रैपर
  - कोरिलेशन-आइडेंटिफ़ायर
  - फ़ॉर्मेट-इंडिकेटर
---
# मैसेज

## सारांश

एक संदेश डेटा की वह इकाई है जो एक messaging सिस्टम से यात्रा करती है: एक आइडेंटिफ़ायर, एक टाइप, और टाइमस्टैम्प जैसे metadata वाला एक header, और एप्लिकेशन डेटा वाली एक body। एप्लिकेशन कभी एक चैनल के ज़रिए ऑब्जेक्ट नहीं धकेलते या एक-दूसरे के फ़ंक्शन कॉल नहीं करते; वे संदेश आकारों पर सहमत होते हैं, अपने डेटा को संदेशों में बदलते हैं, और प्राप्त संदेशों को वापस डेटा में बदलते हैं। संदेश डिज़ाइन सही करना (header में क्या जाता है, body में क्या जाता है, और यह कैसे विकसित होता है) तय करता है कि पूरा एकीकरण कितना मज़बूत है।

## अन्य नाम

लिफ़ाफ़ा (Envelope), header-और-body संरचना के लिए। विशिष्ट प्रोडक्ट अपने शब्द उपयोग करते हैं: Kafka में एक record, CloudEvents में एक event, नेटवर्क protocols में एक datagram।

## उद्देश्य

एक message channel से जुड़े एप्लिकेशन के बीच जानकारी स्थानांतरित करें, उसे एक अलग, स्व-वर्णनात्मक रिकॉर्ड में पैक करके जिसे messaging सिस्टम संग्रहीत और पहुँचा सके और प्राप्तकर्ता भेजने वाले से कुछ पूछे बिना समझ सके।

## समस्या

ऑर्डर सर्विस और गोदाम सर्विस एक चैनल से जुड़ी हैं। ऑर्डर सर्विस के डेवलपर, फ़ंक्शन कॉल करने के आदी, अपने इन-मेमोरी `Order` ऑब्जेक्ट को `JSON.stringify` से serialize करके और चैनल पर लिखकर शुरू करते हैं।

यह एक सप्ताह काम करता है। फिर ऑर्डर टीम `shipping` का नाम `shipTo` रखती है, और गोदाम हर संदेश पर crash करता है। सपोर्ट पूछता है कि किस संदेश ने एक डुप्लिकेट pick list बनाई; खोजने को कोई आइडेंटिफ़ायर नहीं। गोदाम दो बार पहुँचाया गया एक संदेश प्राप्त करता है और बताने का कोई तरीका नहीं। एक रद्दीकरण उस ऑर्डर से पहले पहुँचता है जिसे वह रद्द करता है, और कोई नहीं बता सकता कि पहले क्या हुआ क्योंकि कोई टाइमस्टैम्प नहीं। जब एक विकृत संदेश dead-letter चैनल पर आता है, तो कोई नहीं बता सकता कि वह किस प्रकार का संदेश होना था या किस सिस्टम ने भेजा।

इन समस्याओं में से हर एक का एक ही कारण है: payload को संदेश माना गया। एक फ़ंक्शन argument कॉलर और कैली के एक प्रक्रिया, एक वर्ज़न, और समय का एक क्षण साझा करने पर निर्भर हो सकता है। एक संदेश नहीं। उसे वह सब ढोना होगा जिसकी एक प्राप्तकर्ता को उसकी व्याख्या के लिए ज़रूरत है, दिनों बाद, एक अलग कोडबेस में, संभवतः संग्रहीत, पुनःप्रयास, और कई मध्यस्थों से route होने के बाद।

## संदर्भ और प्रभावी कारक

- **प्राप्तकर्ता के पास केवल संदेश है।** वह भेजने वाले से नहीं पूछ सकता कि एक फ़ील्ड का क्या मतलब था या वह कौन सा वर्ज़न उपयोग कर रहा था।
- **इन्फ़्रास्ट्रक्चर को metadata चाहिए जिसे उसे body से parse नहीं करना चाहिए।** routing, समाप्ति, deduplication, और tracing को बिज़नेस डेटा समझे बिना काम करना चाहिए।
- **संदेश कोड से अधिक जीते हैं।** आज लिखा एक संदेश अगले वर्ष एक लॉग से फिर से चलाया जा सकता है, दोनों एप्लिकेशन के बदलने के बाद।
- **आकार मायने रखता है।** brokers की आकार सीमाएँ और प्रदर्शन के अनुकूल बिंदु हैं; बड़े payloads हर hop को धीमा करते हैं।
- **प्लेटफ़ॉर्म तटस्थता।** भेजने वाला और प्राप्तकर्ता अलग भाषाएँ उपयोग कर सकते हैं, इसलिए फ़ॉर्मेट भाषा-स्वतंत्र होना चाहिए।
- **इरादा मायने रखता है।** वही डेटा “यह करो”, “यह हुआ”, या “यहाँ वर्तमान स्टेट है” का मतलब हो सकता है, और एक प्राप्तकर्ता को जानना होगा कि कौन सा।

## समाधान

डेटा को दो हिस्सों से बने संदेशों के रूप में भेजें:

- **Header**: संदेश *के बारे में* जानकारी, messaging सिस्टम और सामान्य प्राप्त करने वाले कोड द्वारा उपयोग। विशिष्ट फ़ील्ड हैं एक अद्वितीय संदेश आइडेंटिफ़ायर, एक संदेश टाइप और वर्ज़न, इसे बनाने का समय, सामग्री टाइप, एक [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/), उत्तरों के लिए एक [रिटर्न एड्रेस](../रिटर्न-एड्रेस/), और एक समाप्ति समय।
- **Body (payload)**: एप्लिकेशन डेटा, एक ऐसे फ़ॉर्मेट में जिस पर दोनों पक्ष सहमत हैं, आमतौर पर JSON, Avro, Protocol Buffers, या XML। messaging सिस्टम इसे अपारदर्शी bytes मानता है।

भेजने वाला एप्लिकेशन एक जानबूझकर क़दम के ज़रिए संदेश बनाता है जो उसके आंतरिक मॉडल को सहमत संदेश फ़ॉर्मेट से मैप करता है, और प्राप्त करने वाला एप्लिकेशन उल्टा करता है, साथ-साथ सत्यापित करते हुए। संदेश फ़ॉर्मेट एक सार्वजनिक contract है; आंतरिक मॉडल नहीं।

हर संदेश का एक इरादा भी है, और Hohpe और Woolf तीन आम प्रकार नामित करते हैं:

- **[कमांड मैसेज](../कमांड-मैसेज/)**: प्राप्तकर्ता से कुछ करने को कहता है (“ShipOrder”)।
- **[इवेंट मैसेज](../इवेंट-मैसेज/)**: प्राप्तकर्ताओं को बताता है कि कुछ हुआ (“OrderPlaced”)।
- **[डॉक्यूमेंट मैसेज](../डॉक्यूमेंट-मैसेज/)**: एक डेटा संरचना स्थानांतरित करता है और उसके साथ क्या करना है प्राप्तकर्ता पर छोड़ता है (“CustomerProfile”)।

प्रतिभागी हैं:

- **भेजने वाला**: अपने डेटा को एक संदेश में मैप करता है और भेजता है।
- **संदेश**: header और body, एक बार भेजे जाने के बाद अपरिवर्तनीय।
- **Messaging सिस्टम**: संदेश संग्रहीत करता और पहुँचाता है, केवल header पढ़ते हुए।
- **प्राप्तकर्ता**: संदेश को सत्यापित करता है और वापस अपने मॉडल में मैप करता है।

एक Message सामान्य अवधारणा है; command, event, और document पैटर्न इसे इरादे से परिष्कृत करते हैं, और [एनवेलप रैपर](../एनवेलप-रैपर/) एक विशेष परिवहन के लिए एक संदेश के फ़ॉर्मेट को दूसरे के अंदर लपेटना कवर करता है। एक [डोमेन इवेंट](../डोमेन-इवेंट/) एक bounded context के अंदर एक मॉडलिंग अवधारणा है; जब आप उसे दूसरे एप्लिकेशन को प्रकाशित करते हैं, तो वह एक event संदेश की body बन जाता है।

## संरचना

```mermaid
classDiagram
    class Message~T~ {
        +MessageHeaders headers
        +T body
    }
    class MessageHeaders {
        +string messageId
        +string type
        +number version
        +string occurredAt
        +string source
        +string contentType
        +string correlationId
        +string causationId
        +string replyTo
        +string expiresAt
    }
    Message *-- MessageHeaders
    Message <|-- CommandMessage
    Message <|-- EventMessage
    Message <|-- DocumentMessage
```

हर संदेश का एक ही header आकार है, इसलिए सामान्य कोड (deduplication, logging, tracing, समाप्ति, routing) किसी भी संदेश पर काम कर सकता है। केवल body और `type` भिन्न हैं। command, event, और document विशेषीकरण एक अलग तार फ़ॉर्मेट के बजाय नामकरण और संभाल परिपाटियों से अलग हैं।

## उदाहरण

नीचे के टाइप एक ऑर्डर डोमेन में उपयोग किया एक संदेश लिफ़ाफ़ा, सुसंगत headers के साथ commands और events बनाने वाली factories, तार से और तक serialization, और प्राप्तकर्ता-पक्ष सत्यापन परिभाषित करते हैं जो वह सब अस्वीकार करता है जिसे वह नहीं समझता। header लेआउट CloudEvents विनिर्देश की भावना का पालन करता है उस पर निर्भर हुए बिना।

```typescript
export interface MessageHeaders {
  messageId: string;       // unique per message; receivers deduplicate on it
  type: string;            // what the body is, e.g. "sales.order-placed"
  version: number;         // body schema version
  occurredAt: string;      // ISO 8601, set by the sender
  source: string;          // sending application
  contentType: "application/json";
  correlationId: string;   // ties together all messages of one business flow
  causationId?: string;    // the message that caused this one
  replyTo?: string;        // channel for a reply, if one is expected
  expiresAt?: string;      // after this, the message is worthless
}

export interface Message<T> {
  readonly headers: Readonly<MessageHeaders>;
  readonly body: Readonly<T>;
}

type HeaderInput = Pick<MessageHeaders, "type" | "version"> &
  Partial<Pick<MessageHeaders, "correlationId" | "replyTo" | "expiresAt">>;

export function createMessage<T>(source: string, header: HeaderInput, body: T, cause?: Message<unknown>): Message<T> {
  const messageId = crypto.randomUUID();
  return Object.freeze({
    headers: Object.freeze({
      ...header,
      messageId,
      occurredAt: new Date().toISOString(),
      source,
      contentType: "application/json" as const,
      correlationId: header.correlationId ?? cause?.headers.correlationId ?? messageId,
      causationId: cause?.headers.messageId,
    }),
    body: Object.freeze(structuredClone(body)),
  });
}

// Body contracts, versioned independently of the services' internal models.
export interface OrderPlacedV2 {
  orderId: string;
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
  currency: string;
}

export interface ShipOrderV1 {
  orderId: string;
  lines: { sku: string; quantity: number }[];
  shipTo: { name: string; line1: string; postalCode: string; country: string };
}
```

serialization तार पर headers और body को अलग रखता है, जो अधिकांश brokers उन्हें कैसे ढोते हैं (AMQP properties और headers, Kafka record headers, HTTP headers)। deserialization bytes को अविश्वसनीय इनपुट मानता है:

```typescript
export interface WireMessage {
  headers: Record<string, string>;
  payload: Buffer;
}

export function toWire<T>(message: Message<T>): WireMessage {
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(message.headers)) {
    if (value !== undefined) headers[key] = String(value);
  }
  return { headers, payload: Buffer.from(JSON.stringify(message.body), "utf8") };
}

export class InvalidMessageError extends Error {
  constructor(message: string, public readonly wire: WireMessage) {
    super(message);
    this.name = "InvalidMessageError";
  }
}

type BodyParser<T> = (raw: unknown) => T;

export function fromWire<T>(wire: WireMessage, expectedType: string, parsers: Record<number, BodyParser<T>>): Message<T> {
  const h = wire.headers;
  if (!h.messageId || !h.type || !h.version || !h.occurredAt || !h.source || !h.correlationId) {
    throw new InvalidMessageError("missing required header", wire);
  }
  if (h.type !== expectedType) throw new InvalidMessageError(`expected ${expectedType}, got ${h.type}`, wire);
  if (h.expiresAt && Date.parse(h.expiresAt) < Date.now()) throw new InvalidMessageError("message expired", wire);

  const parse = parsers[Number(h.version)];
  if (!parse) throw new InvalidMessageError(`unsupported version ${h.version} of ${h.type}`, wire);

  return {
    headers: {
      messageId: h.messageId,
      type: h.type,
      version: Number(h.version),
      occurredAt: h.occurredAt,
      source: h.source,
      contentType: "application/json",
      correlationId: h.correlationId,
      causationId: h.causationId,
      replyTo: h.replyTo,
      expiresAt: h.expiresAt,
    },
    body: parse(JSON.parse(wire.payload.toString("utf8"))),
  };
}
```

एक प्राप्तकर्ता जो एक संदेश के वर्तमान और पिछले दोनों वर्ज़न स्वीकार करता है, आते समय पुरानी bodies को अपग्रेड करता है, ताकि उसका बाकी कोड केवल एक आकार देखे:

```typescript
interface OrderPlacedV1 { orderId: string; customerId: string; skus: string[]; totalCents: number }

const asRecord = (raw: unknown): Record<string, unknown> => {
  if (typeof raw !== "object" || raw === null) throw new TypeError("body is not an object");
  return raw as Record<string, unknown>;
};

const orderPlacedParsers: Record<number, BodyParser<OrderPlacedV2>> = {
  1: (raw) => {
    const v1 = asRecord(raw) as unknown as OrderPlacedV1;
    // V1 had no per-line quantities or prices; treat each SKU as one unit at an unknown price.
    return { orderId: v1.orderId, customerId: v1.customerId, currency: "USD",
      lines: v1.skus.map((sku) => ({ sku, quantity: 1, unitPriceCents: 0 })) };
  },
  2: (raw) => asRecord(raw) as unknown as OrderPlacedV2,
};

// Sender: the order service publishes an event, and the warehouse command it causes.
const placed = createMessage<OrderPlacedV2>("order-service", { type: "sales.order-placed", version: 2 }, {
  orderId: "8812", customerId: "c-1042", currency: "USD",
  lines: [{ sku: "KETTLE-1", quantity: 2, unitPriceCents: 4_499 }],
});
const ship = createMessage<ShipOrderV1>("order-service", {
  type: "warehouse.ship-order", version: 1,
  expiresAt: new Date(Date.now() + 24 * 3_600_000).toISOString(),
}, {
  orderId: "8812", lines: [{ sku: "KETTLE-1", quantity: 2 }],
  shipTo: { name: "R. Alvarez", line1: "12 Elm St", postalCode: "02139", country: "US" },
}, placed);

// Receiver: billing reads the event from the wire.
const received = fromWire(toWire(placed), "sales.order-placed", orderPlacedParsers);
console.info(received.headers.messageId, received.body.lines.length);
console.info(ship.headers.correlationId === placed.headers.correlationId); // true: same business flow
```

उदाहरण parsers केवल जाँचते हैं कि body एक ऑब्जेक्ट है; एक production प्राप्तकर्ता हर फ़ील्ड सत्यापित करता है, आमतौर पर एक स्कीमा लाइब्रेरी या जनरेटेड कोड से। संरचना मायने रखती है: एक स्थिर header जिसे कोई भी इन्फ़्रास्ट्रक्चर पढ़ सके, एक वर्ज़न की गई body जिसकी व्याख्या केवल प्राप्तकर्ता करता है, और एक स्पष्ट सीमा जहाँ अविश्वसनीय bytes विश्वसनीय डेटा बनते हैं।

## कब उपयोग करें

- हर बार जब आप [मैसेजिंग](../मैसेजिंग/) उपयोग करते हैं। प्रश्न यह नहीं कि संदेश उपयोग करें या नहीं, बल्कि उन्हें कैसे डिज़ाइन करें।
- इन्फ़्रास्ट्रक्चर (routers, deduplicators, tracers, समाप्ति जाँचें) को संदेशों को उनकी bodies समझे बिना संभालना है।
- संदेश भेजे जाने के बहुत बाद संग्रहीत, फिर से चलाए, या पढ़े जा सकते हैं, इसलिए उन्हें स्वयं का वर्णन करना होगा।
- कई टीमों, भाषाओं, या वर्ज़न को इस पर सहमत होना है कि एक चैनल से क्या बहता है।
- आपको कई संदेशों और सर्विस में एक बिज़नेस प्रवाह को ट्रेस करना है।

## कब उपयोग न करें

- डेटा messaging सिस्टम से आराम से यात्रा करने के लिए बहुत बड़ा है (छवियाँ, दस्तावेज़, बड़े extracts)। इसे कहीं और संग्रहीत करें और [क्लेम चेक](../क्लेम-चेक/) से एक संदर्भ भेजें।
- डेटा का एक क्रम वास्तव में एक इकाई के रूप में एक साथ है, जैसे एक बहु-भाग दस्तावेज़। body में तदर्थ टुकड़ों का आविष्कार करने के बजाय [मैसेज सीक्वेंस](../मैसेज-सीक्वेंस/) उपयोग करें।
- एक अकेली प्रक्रिया के अंदर एक पूर्ण, सामान्य header डिज़ाइन उपयोग न करें जहाँ घटक पहले से टाइप और मेमोरी साझा करते हैं। एक सादी फ़ंक्शन कॉल या एक इन-मेमोरी इवेंट ऑब्जेक्ट पर्याप्त है।
- संदेश को एक दूरस्थ ऑब्जेक्ट के रूप में उपयोग न करें: संदेश डेटा ढोते हैं, व्यवहार या भेजने वाले की मेमोरी में वापस संदर्भ नहीं।
- आंतरिक डोमेन ऑब्जेक्ट को सीधे संदेश bodies के रूप में serialize न करें। उन्हें एक स्पष्ट contract से मैप करें, वरना आपकी आंतरिक refactoring हर प्राप्तकर्ता के लिए एक breaking बदलाव बन जाती है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| आत्मनिर्भर: प्राप्तकर्ता को संदेश के अलावा कुछ नहीं चाहिए | metadata हर संदेश में bytes और डिज़ाइन प्रयास जोड़ता है |
| सामान्य इन्फ़्रास्ट्रक्चर केवल headers से काम करता है | header परिपाटियों पर टीमों में सहमति और लागू करना होगा |
| स्पष्ट contracts आंतरिक मॉडल को तार से अलग करते हैं | हर चैनल के दोनों पक्षों पर मैपिंग कोड |
| वर्ज़न की गई bodies स्वतंत्र deployment की अनुमति देती हैं | पुराने वर्ज़न सपोर्ट करना अपग्रेड कोड जमा करता है |
| आइडेंटिफ़ायर deduplication, tracing, और ऑडिटिंग सक्षम करते हैं | बड़े या समृद्ध संदेश bandwidth और संग्रहण की लागत लेते हैं |

केंद्रीय तनाव आत्मनिर्भरता और आकार के बीच है। एक संदेश जितना अधिक ढोता है (पूर्ण स्टेट, समृद्ध metadata, इतिहास), प्राप्तकर्ता किसी और चीज़ पर उतना कम निर्भर है, और हर संदेश उतना भारी और भेजने वाले के मॉडल से जुड़ा बनता है। केवल आइडेंटिफ़ायर ढोने वाले पतले संदेश प्राप्तकर्ताओं को विवरणों के लिए वापस कॉल करने को मजबूर करते हैं, जो वह कालिक coupling फिर से लाता है जिसे [मैसेजिंग](../मैसेजिंग/) हटाने निकला था। अधिकांश डिज़ाइन एक सुसंगत, संक्षिप्त header और ठीक वही body पर टिकते हैं जिसकी ज्ञात प्राप्तकर्ताओं को ज़रूरत है, और उसे वर्ज़न के ज़रिए जानबूझकर बढ़ाते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **संदेश आइडेंटिफ़ायर भेजने वाले पर जनरेट करें।** एक [UUID](https://en.wikipedia.org/wiki/Universally_unique_identifier) या एक और अद्वितीय key उपयोग करें, और प्राप्तकर्ताओं से उस पर या एक बिज़नेस key पर deduplicate करवाएँ।
- **संदेशों को अपरिवर्तनीय बनाएँ।** एक बार भेजे जाने के बाद, एक संदेश अतीत के बारे में एक तथ्य है। उसे कभी संपादित न करें; एक नया भेजें।
- **हर body का वर्ज़न रखें।** वर्ज़न header में रखें, फ़ील्ड संगत रूप से जोड़ें, और rollouts के दौरान कम से कम पिछले वर्ज़न के लिए parsers रखें। एक [फ़ॉर्मेट इंडिकेटर](../फ़ॉर्मेट-इंडिकेटर/) इसके लिए पैटर्न है।
- **correlation और causation फैलाएँ।** आने वाले संदेश से correlation आइडेंटिफ़ायर को हर उस संदेश में कॉपी करें जिसे वह पैदा करता है, और आने वाले संदेश के आइडेंटिफ़ायर को causation आइडेंटिफ़ायर के रूप में दर्ज करें।
- **टाइप का नाम इरादे पर रखें।** `OrderPlaced` एक event है, `ShipOrder` एक command है। व्याकरण मिलाना सबको भ्रमित करता है कि निर्णय का मालिक कौन है।
- **समय-संवेदी संदेशों के लिए समाप्ति सेट करें।** एक मूल्य भाव या एक उसी-दिन शिपिंग कमांड देर से संसाधित होने पर हानिकारक हो सकता है। [मैसेज एक्सपायरेशन](../मैसेज-एक्सपायरेशन/) देखें।
- **सीमा पर सत्यापित करें।** अविश्वसनीय bytes को एक जगह टाइप्ड डेटा में parse करें और विफलताओं को एक invalid message चैनल पर route करें।
- **एक मानक लिफ़ाफ़े पर विचार करें।** CloudEvents आम header विशेषताएँ और कई परिवहनों के लिए bindings परिभाषित करता है, जो तब मदद करता है जब कई टीमें या विक्रेता चैनल साझा करते हैं।

## ज्ञात उपयोग

- Java Message Service API संदेशों को headers, properties, और एक body के रूप में परिभाषित करती है, text, bytes, maps, और objects के लिए अलग संदेश टाइप के साथ।
- AMQP 0-9-1 संदेश एक अपारदर्शी body के साथ मानक properties का एक समूह (जैसे message ID, correlation ID, reply-to, content type, और expiration) ढोते हैं।
- Apache Kafka records एक key, एक value, एक टाइमस्टैम्प, और वैकल्पिक headers ढोते हैं।
- CloudEvents विनिर्देश, एक Cloud Native Computing Foundation प्रोजेक्ट, परिवहनों में `id`, `source`, `type`, और `time` जैसे इवेंट metadata का मानकीकरण करता है।
- ईमेल उसी संरचना का पालन करता है: routing और metadata के लिए headers, सामग्री के लिए एक body, जैसा Internet Message Format द्वारा निर्दिष्ट है।

## संबंधित पैटर्न

- [मैसेजिंग](../मैसेजिंग/): वह एकीकरण शैली जिसमें संदेश आदान-प्रदान की इकाई हैं।
- [मैसेज चैनल](../मैसेज-चैनल/): वह पाइप जिससे संदेश यात्रा करते हैं।
- [कमांड मैसेज](../कमांड-मैसेज/): एक संदेश जो प्राप्तकर्ता से कार्य करने को कहता है।
- [इवेंट मैसेज](../इवेंट-मैसेज/): एक संदेश जो कुछ हुई बात की घोषणा करता है।
- [डॉक्यूमेंट मैसेज](../डॉक्यूमेंट-मैसेज/): एक संदेश जो डेटा स्थानांतरित करता है और निर्णय प्राप्तकर्ता पर छोड़ता है।
- [एनवेलप रैपर](../एनवेलप-रैपर/): एक विशेष सिस्टम से परिवहन के लिए एक संदेश को दूसरे फ़ॉर्मेट के अंदर लपेटता है।
- [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/): एक header जो संबंधित संदेशों को जोड़ता है, जैसे एक अनुरोध और उसका उत्तर।
- [फ़ॉर्मेट इंडिकेटर](../फ़ॉर्मेट-इंडिकेटर/): एक header या फ़ील्ड जो प्राप्तकर्ता को बताता है कि वह फ़ॉर्मेट का कौन सा वर्ज़न पढ़ रहा है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Message”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Message.html>
- Gregor Hohpe और Bobby Woolf, “Introduction to Message Construction”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageConstructionIntro.html>
- CloudEvents विनिर्देश, Cloud Native Computing Foundation। <https://github.com/cloudevents/spec/blob/main/cloudevents/spec.md>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। encoding और evolution पर अध्याय संदेशों में डेटा के लिए स्कीमा विकास कवर करता है। <https://dataintensive.net/>
- Martin Fowler, “What do you mean by 'Event-Driven'?”, martinfowler.com, 2017। <https://martinfowler.com/articles/201701-event-driven.html>
- P. Resnick (संपादक), “Internet Message Format”, RFC 5322, 2008। <https://www.rfc-editor.org/rfc/rfc5322>
- RabbitMQ दस्तावेज़ीकरण, “AMQP 0-9-1 Model Explained”। <https://www.rabbitmq.com/tutorials/amqp-concepts>
- Wikipedia, “Message passing”। <https://en.wikipedia.org/wiki/Message_passing>
