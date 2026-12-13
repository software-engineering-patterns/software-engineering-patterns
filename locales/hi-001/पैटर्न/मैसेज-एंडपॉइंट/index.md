---
title: मैसेज एंडपॉइंट
slug: मैसेज-एंडपॉइंट
category: enterprise-integration
kind: pattern
summary: एक एप्लिकेशन का वह हिस्सा जो उसे एक messaging चैनल से जोड़ता है, ताकि बाकी कोड messaging के बारे में कुछ जाने बिना डेटा भेजे और प्राप्त करे।
aliases:
  - मैसेज एंडपॉइंट
  - संदेश endpoint
  - Message Endpoint
  - Endpoint
tags:
  - messaging
  - integration
  - encapsulation
  - eip
related:
  - मैसेजिंग-गेटवे
  - सर्विस-एक्टिवेटर
  - चैनल-अडैप्टर
  - मैसेजिंग-मैपर
  - पोलिंग-कंज़्यूमर
  - इवेंट-ड्रिवन-कंज़्यूमर
  - ट्रांज़ैक्शनल-क्लाइंट
  - मैसेज-चैनल
---
# मैसेज एंडपॉइंट

## सारांश

एक message endpoint वह कोड है जो एक एप्लिकेशन और messaging सिस्टम ([message-oriented middleware](https://en.wikipedia.org/wiki/Message-oriented_middleware)) के बीच बैठता है। भेजने वाले पक्ष पर यह एप्लिकेशन डेटा को संदेशों में बदलता है और उन्हें एक चैनल पर रखता है; प्राप्त करने वाले पक्ष पर यह एक चैनल से संदेश लेता है और उन्हें वापस उन कॉल में बदलता है जिन्हें एप्लिकेशन समझता है। brokers, serialization, headers, स्वीकृतियों, और retries के बारे में सब कुछ endpoint के अंदर रहता है, इसलिए बाकी एप्लिकेशन केवल अपने डोमेन टाइप से निपटता है।

## अन्य नाम

Endpoint। अधिकांश एकीकरण फ़्रेमवर्क एक चैनल से जुड़े किसी भी घटक के लिए यह शब्द उपयोग करते हैं।

## उद्देश्य

एक एप्लिकेशन को कोड की एक समर्पित परत के ज़रिए एक messaging चैनल से जोड़ें जो एप्लिकेशन का इंटरफ़ेस और messaging सिस्टम की क्लाइंट API दोनों जानती है, ताकि किसी को भी दूसरे के बारे में जानना न पड़े।

## समस्या

एक इन्वेंटरी सर्विस पर विचार करें जिसे स्टॉक आरक्षित करके नए ऑर्डर पर प्रतिक्रिया देनी है, और स्टॉक कम होने पर घोषणा करनी है। पहला कार्यान्वयन डोमेन कोड से सीधे broker क्लाइंट लाइब्रेरी को कॉल करता है। `reserveStock` फ़ंक्शन एक चैनल खोलता है, एक JSON buffer parse करता है, संदेश वर्ज़न खोजने के लिए एक header जाँचता है, बिज़नेस लॉजिक कॉल करता है, delivery tag स्वीकार करता है, और requeue करने का निर्णय लेने के लिए त्रुटियाँ पकड़ता है। `adjustStock` फ़ंक्शन, तीन फ़ाइल दूर, हाथ से एक JSON payload बनाता है, एक content type सेट करता है, एक message ID जनरेट करता है, और एक hard-coded exchange नाम पर प्रकाशित करता है।

छह महीने बाद टीम एक broker से दूसरे पर जाना चाहती है। इन्वेंटरी लॉजिक को छूने वाली हर फ़ाइल broker लाइब्रेरी import करती है, और हर unit test को एक नक़ली broker चाहिए। इससे भी बुरा, स्वीकृति लॉजिक चार handlers में कॉपी हो गया है, और उनमें से एक डेटाबेस लेखन commit होने से पहले स्वीकार करता है, इसलिए ग़लत क्षण पर एक crash चुपचाप एक आरक्षण खो देता है।

डोमेन कोड स्टॉक के बारे में होना चाहिए। messaging विवरण एक जगह रहने चाहिए, एक बार बने और सही बने।

## संदर्भ और प्रभावी कारक

- **Messaging APIs निम्न स्तरीय हैं।** connections, channels, delivery tags, prefetch counts, और स्वीकृति मोड का आपके बिज़नेस से कोई लेना-देना नहीं।
- **एप्लिकेशन डोमेन शब्दों में सोचते हैं।** एक सर्विस `reserve(orderId, lines)` कॉल करना चाहती है, एक byte buffer decode करना नहीं।
- **शुद्धता विवरणों में रहती है।** कब स्वीकार करना है, विषैले संदेशों को कैसे संभालना है, और correlation IDs कैसे फैलाने हैं, ये ग़लत करना आसान है जब हर handler इसे हाथ से करता है।
- **टेस्ट योग्यता।** डोमेन लॉजिक एक broker के बिना टेस्ट योग्य होना चाहिए। messaging व्यवहार डोमेन के बिना टेस्ट योग्य होना चाहिए।
- **पोर्टेबिलिटी।** brokers बदलते हैं। जितनी कम फ़ाइलें क्लाइंट लाइब्रेरी import करती हैं, बदलाव उतना सस्ता।
- **समाहितीकरण की एक लागत है।** एक पतला आवरण जो केवल broker API का नाम बदलता है, बिना मूल्य के अप्रत्यक्षता जोड़ता है।

## समाधान

हर उस बिंदु के लिए एक message endpoint लिखें जहाँ एप्लिकेशन एक चैनल को छूता है। एक endpoint वह कोड है जिसका एप्लिकेशन मालिक है और जो एप्लिकेशन और messaging क्लाइंट दोनों के लिए अनुकूलित है। Hohpe और Woolf एक endpoint को या तो एक भेजने वाले या एक प्राप्तकर्ता के रूप में वर्णित करते हैं; एक इंस्टेंस दोनों नहीं करता, और यह एक विशेष चैनल से बँधा है। कई चैनलों पर भेजने और प्राप्त करने वाले एप्लिकेशन के कई endpoints हैं।

एक भेजने वाला endpoint:

1. एप्लिकेशन से एक डोमेन कमांड या इवेंट स्वीकार करता है।
2. उसे एक संदेश में बदलता है: एक body फ़ॉर्मेट चुनता है, headers (टाइप, वर्ज़न, correlation ID, टाइमस्टैम्प) जोड़ता है, और serialize करता है। रूपांतरण क़दम अक्सर एक [मैसेजिंग मैपर](../मैसेजिंग-मैपर/) होता है।
3. उसे चैनल पर प्रकाशित करता है और सफलता या विफलता को डोमेन शब्दों में रिपोर्ट करता है।

एक प्राप्त करने वाला endpoint:

1. चैनल से संदेश लेता है, या तो खींचकर ([पोलिंग कंज़्यूमर](../पोलिंग-कंज़्यूमर/)) या कॉल किए जाकर ([इवेंट-ड्रिवन कंज़्यूमर](../इवेंट-ड्रिवन-कंज़्यूमर/))।
2. संदेश को सत्यापित और deserialize करता है, वह अस्वीकार करते हुए जिसे वह संभाल नहीं सकता।
3. एप्लिकेशन को चलाता है, आमतौर पर एक सर्विस मेथड। ऐसा करने वाला endpoint एक [सर्विस एक्टिवेटर](../सर्विस-एक्टिवेटर/) है।
4. परिणाम के अनुसार संदेश को स्वीकार, पुनःप्रयास, या अस्वीकार करता है, अक्सर एक ट्रांज़ैक्शन के भीतर ([ट्रांज़ैक्शनल क्लाइंट](../ट्रांज़ैक्शनल-क्लाइंट/))।

Message Endpoint छत्र शब्द है। ऊपर नामित अधिकांश पैटर्न एक endpoint के एक पहलू का वर्णन करते हैं: यह स्वयं को एप्लिकेशन के सामने कैसे प्रस्तुत करता है ([मैसेजिंग गेटवे](../मैसेजिंग-गेटवे/)), यह कैसे उपभोग करता है ([पोलिंग कंज़्यूमर](../पोलिंग-कंज़्यूमर/), [इवेंट-ड्रिवन कंज़्यूमर](../इवेंट-ड्रिवन-कंज़्यूमर/), [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/), [सेलेक्टिव कंज़्यूमर](../सेलेक्टिव-कंज़्यूमर/)), यह ट्रांज़ैक्शन और डुप्लिकेट कैसे संभालता है ([ट्रांज़ैक्शनल क्लाइंट](../ट्रांज़ैक्शनल-क्लाइंट/), [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/)), और यह एप्लिकेशन को कैसे चलाता है ([सर्विस एक्टिवेटर](../सर्विस-एक्टिवेटर/))। एक [चैनल अडैप्टर](../चैनल-अडैप्टर/) एक endpoint है जिसे आप एक ऐसे एप्लिकेशन से जोड़ते हैं जो कभी messaging के लिए डिज़ाइन नहीं हुआ, जैसे एक डेटाबेस या एक legacy सिस्टम।

## संरचना

```mermaid
flowchart LR
    subgraph Inventory service
        D[Domain logic<br/>InventoryService]
        SE[Sending endpoint<br/>StockEventsPublisher]
        RE[Receiving endpoint<br/>OrderPlacedReceiver]
    end
    IN[(orders.placed)] --> RE
    RE -->|reserve| D
    D -->|stockLow| SE
    SE --> OUT[(inventory.stock-low)]
```

बीच का डोमेन लॉजिक कोई messaging कोड import नहीं करता। प्राप्त करने वाला endpoint `orders.placed` से बँधा है; यह संदेश decode करता है और डोमेन को कॉल करता है। डोमेन भेजने वाले endpoint को एक इंटरफ़ेस के ज़रिए कॉल करता है जिसका वह मालिक है, और endpoint `inventory.stock-low` पर प्रकाशित करता है। brokers बदलने का मतलब दो छोटी क्लास फिर से लिखना है।

## उदाहरण

डोमेन अपने इंटरफ़ेस का मालिक है। यह घोषित करता है कि उसे अपने शब्दों में क्या प्रकाशित करना है:

```typescript
// Domain layer: no messaging imports.
export interface StockLevelEvents {
  stockLow(event: { sku: string; available: number; threshold: number }): Promise<void>;
}

export class OutOfStockError extends Error {
  constructor(public readonly sku: string) {
    super("Out of stock: " + sku);
  }
}

export class InventoryService {
  constructor(
    private readonly repo: { reserve(orderId: string, sku: string, qty: number): Promise<number> },
    private readonly events: StockLevelEvents,
    private readonly lowStockThreshold = 10,
  ) {}

  async reserve(orderId: string, lines: { sku: string; quantity: number }[]): Promise<void> {
    for (const line of lines) {
      const remaining = await this.repo.reserve(orderId, line.sku, line.quantity);
      if (remaining < this.lowStockThreshold) {
        await this.events.stockLow({ sku: line.sku, available: remaining, threshold: this.lowStockThreshold });
      }
    }
  }
}
```

messaging क्लाइंट एक छोटे इंटरफ़ेस से वर्णित है। कोई भी असली broker लाइब्रेरी उसके पीछे बैठ सकती है:

```typescript
export interface Delivery {
  body: Uint8Array;
  headers: Record<string, string>;
  ack(): Promise<void>;
  reject(requeue: boolean): Promise<void>;
}

export interface BrokerClient {
  publish(channel: string, body: Uint8Array, headers: Record<string, string>): Promise<void>;
  consume(channel: string, onDelivery: (d: Delivery) => Promise<void>): Promise<() => Promise<void>>;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();
```

भेजने वाला endpoint डोमेन के इंटरफ़ेस को लागू करता है और चैनलों, headers, और serialization के बारे में जानता है:

```typescript
export class StockEventsPublisher implements StockLevelEvents {
  private static readonly channel = "inventory.stock-low";

  constructor(private readonly broker: BrokerClient, private readonly source = "inventory-service") {}

  async stockLow(event: { sku: string; available: number; threshold: number }): Promise<void> {
    await this.broker.publish(StockEventsPublisher.channel, encoder.encode(JSON.stringify(event)), {
      "message-id": crypto.randomUUID(),
      "message-type": "StockLow",
      "message-version": "1",
      "content-type": "application/json",
      source: this.source,
      "occurred-at": new Date().toISOString(),
    });
  }
}
```

प्राप्त करने वाला endpoint एक चैनल से बँधा है, decode करता है, डोमेन को कॉल करता है, और स्वीकृति नीति का मालिक है:

```typescript
interface OrderPlacedMessage {
  orderId: string;
  lines: { sku: string; quantity: number }[];
}

function parseOrderPlaced(d: Delivery): OrderPlacedMessage | undefined {
  if (d.headers["message-type"] !== "OrderPlaced") return undefined;
  try {
    const value = JSON.parse(decoder.decode(d.body)) as Partial<OrderPlacedMessage>;
    return typeof value.orderId === "string" && Array.isArray(value.lines) ? (value as OrderPlacedMessage) : undefined;
  } catch {
    return undefined;
  }
}

export class OrderPlacedReceiver {
  private static readonly channel = "orders.placed";

  constructor(
    private readonly broker: BrokerClient,
    private readonly inventory: InventoryService,
    private readonly log: Pick<Console, "info" | "warn" | "error">,
  ) {}

  start(): Promise<() => Promise<void>> {
    return this.broker.consume(OrderPlacedReceiver.channel, (d) => this.handle(d));
  }

  private async handle(d: Delivery): Promise<void> {
    const message = parseOrderPlaced(d);
    if (!message) {
      this.log.warn("rejecting malformed message", { id: d.headers["message-id"] });
      await d.reject(false); // broker dead-letters it; retrying will not help
      return;
    }
    try {
      await this.inventory.reserve(message.orderId, message.lines);
      await d.ack(); // only after the reservation is committed
    } catch (error) {
      if (error instanceof OutOfStockError) {
        this.log.info("out of stock, not retrying", { orderId: message.orderId, sku: error.sku });
        await d.ack();
        return;
      }
      this.log.error("transient failure, requeueing", { orderId: message.orderId, error });
      await d.reject(true);
    }
  }
}
```

संयोजन startup पर होता है, वह एकमात्र जगह जो दोनों पक्षों के बारे में जानती है:

```typescript
declare const broker: BrokerClient;
declare const stockRepository: { reserve(orderId: string, sku: string, qty: number): Promise<number> };

const inventory = new InventoryService(stockRepository, new StockEventsPublisher(broker));
const stopReceiving = await new OrderPlacedReceiver(broker, inventory, console).start();
```

`InventoryService` को अब एक नक़ली `StockLevelEvents` और एक इन-मेमोरी repository के साथ unit test किया जा सकता है। endpoints एक नक़ली `BrokerClient` के साथ अलग से टेस्ट किए जाते हैं, जो वह जगह है जहाँ आप assert करते हैं कि एक विकृत संदेश requeue किए बिना अस्वीकार होता है और स्वीकृति आरक्षण के बाद होती है।

## कब उपयोग करें

- कोई भी एप्लिकेशन जो संदेश भेजता या प्राप्त करता है। हर messaging क्लाइंट के endpoints हैं; प्रश्न यह है कि क्या आप उन्हें डिज़ाइन करते हैं या उन्हें होने देते हैं।
- आप डोमेन कोड को broker अवधारणाओं के बिना टेस्ट योग्य और पठनीय चाहते हैं।
- कई handlers अन्यथा स्वीकृति, पुनःप्रयास, सत्यापन, और header लॉजिक डुप्लिकेट करेंगे।
- आप brokers बदलने, अलग वातावरणों में अलग brokers के विरुद्ध चलाने, या एक ही ऑपरेशन के लिए messaging और HTTP दोनों सपोर्ट करने की अपेक्षा करते हैं।
- आपको आर-पार परिपाटियाँ लागू करने के लिए एक जगह चाहिए: message IDs, correlation, tracing headers, स्कीमा वर्ज़न।

## कब उपयोग न करें

- एक छोटी script या एक बार का टूल जो कुछ संदेश प्रकाशित करता है। एक पतला आवरण जितना बचाता है उससे अधिक लागत ले सकता है।
- जब एक फ़्रेमवर्क पहले से endpoint परत देता है (उदाहरण के लिए annotation-चालित listeners) और आपका कोड केवल handler है। आवरण को न लपेटें; एक [सर्विस एक्टिवेटर](../सर्विस-एक्टिवेटर/) मेथड लिखें और फ़्रेमवर्क को कॉन्फ़िगर करें।
- जब एप्लिकेशन संशोधित नहीं किया जा सकता, जैसे एक पैकेज्ड प्रोडक्ट या एक डेटाबेस। इसके बजाय उसके बाहर एक [चैनल अडैप्टर](../चैनल-अडैप्टर/) उपयोग करें।
- जब आप यह छिपाने को ललचाते हैं कि कॉल asynchronous है। एक endpoint जो दिखावा करता है कि एक दूरस्थ, अंततः सुसंगत ऑपरेशन एक स्थानीय synchronous कॉल है, दुरुपयोग को न्योता देता है; इंटरफ़ेस में asynchrony उजागर करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| डोमेन कोड broker APIs से मुक्त और टेस्ट करने में आसान है | लिखने और बनाए रखने को कोड की एक और परत |
| स्वीकृति, पुनःप्रयास, और सत्यापन नियम प्रति चैनल एक जगह रहते हैं | एक लीक करने वाला endpoint (delivery tags या broker त्रुटियाँ उजागर करते हुए) कोई लाभ नहीं देता |
| brokers बदलना केवल endpoints को छूता है | सबसे-निचले-आम-हर इंटरफ़ेस उपयोगी broker सुविधाएँ छिपा सकते हैं |
| परिपाटियों के लिए एक स्वाभाविक घर: IDs, correlation, tracing, versioning | कई चैनलों का मतलब कई endpoints, जो दोहराव जैसा लग सकता है |
| contract और integration टेस्टिंग के लिए स्पष्ट seam | messaging को बहुत अच्छी तरह छिपाना asynchronous व्यवहार को synchronous दिखा सकता है |

केंद्रीय तनाव अलगाव और निष्ठा के बीच है। एक अच्छा endpoint डोमेन को messaging से इतनी अच्छी तरह अलग करता है कि डोमेन को इसके बजाय HTTP या एक टेस्ट harness से चलाया जा सके। लेकिन messaging के वास्तविक अर्थ हैं (कम-से-कम-एक-बार डिलीवरी, क्रम, latency, विफलता मोड) जिनका एप्लिकेशन को फिर भी सम्मान करना होगा। सबसे अच्छे endpoints यांत्रिकी छिपाते हैं और अर्थ उजागर करते हैं: वे bytes और स्वीकृतियों का ध्यान रखते हैं, जबकि उनके इंटरफ़ेस स्पष्ट करते हैं कि एक कॉल दो बार, बाद में, या बिल्कुल नहीं पहुँचाई जा सकती है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **side effect commit होने के बाद स्वीकार करें।** बहुत जल्दी स्वीकार करें और एक crash संदेश खो देता है; बहुत देर से और आप उसे दो बार संसाधित करते हैं। कम-से-कम-एक-बार डिलीवरी को एक [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) के साथ जोड़ें।
- **विषैली को क्षणिक विफलताओं से अलग करें।** विकृत या स्थायी रूप से अमान्य संदेश तुरंत एक [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/) या [डेड लेटर चैनल](../डेड-लेटर-चैनल/) पर जाने चाहिए। क्षणिक विफलताएँ एक सीमा के साथ एक पुनःप्रयास की हक़दार हैं।
- **विश्वसनीय रूप से प्रकाशित करें।** एक डेटाबेस commit के बाद एक इवेंट प्रकाशित करना इवेंट खो सकता है अगर प्रक्रिया बीच में crash हो। [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) पैटर्न endpoint से डेटाबेस में लिखवाता है और एक relay को प्रकाशित करने देता है।
- **डोमेन इंटरफ़ेस को asynchronous रखें।** promises लौटाएँ और synchronous-दिखने वाली अनुरोध मेथड से बचें जो एक उत्तर पर रुकती हैं जब तक आप स्पष्ट रूप से [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/) लागू न करें।
- **एक endpoint, एक चैनल, एक दिशा।** भेजने और प्राप्त करने को अलग क्लास में बाँटना हर एक को छोटा और टेस्ट योग्य रखता है।
- **context फैलाएँ।** आने वाले से जाने वाले संदेशों में correlation IDs और trace context कॉपी करें। CloudEvents और W3C Trace Context जैसे मानक आपको उनके लिए साझा नाम देते हैं।

## ज्ञात उपयोग

- जावा एप्लिकेशन के लिए Jakarta Messaging (पहले Java Message Service, JMS) संदेश उत्पादकों और उपभोक्ताओं को endpoint API के रूप में परिभाषित करता है।
- Spring Integration एक चैनल से जुड़े हर घटक को एक endpoint के रूप में मॉडल करता है, polling और event-driven रूपांतरों के साथ।
- Apache Camel route endpoints एक queue, topic, या फ़ाइल जैसे URIs हैं, हर एक एक घटक द्वारा लागू।
- .NET के लिए MassTransit और NServiceBus एप्लिकेशन को receive endpoints और message handlers के चारों ओर संरचित करते हैं।

## संबंधित पैटर्न

- [मैसेजिंग गेटवे](../मैसेजिंग-गेटवे/): एक endpoint जो एप्लिकेशन को एक डोमेन-विशिष्ट इंटरफ़ेस प्रस्तुत करता है और messaging को पूरी तरह छिपाता है।
- [सर्विस एक्टिवेटर](../सर्विस-एक्टिवेटर/): एक प्राप्त करने वाला endpoint जो एक मौजूदा सर्विस चलाता है, messaging और दूसरे कॉलरों दोनों से उपयोग योग्य।
- [चैनल अडैप्टर](../चैनल-अडैप्टर/): एक ऐसे एप्लिकेशन के लिए एक endpoint जिसे स्वयं messaging उपयोग करने के लिए बदला नहीं जा सकता।
- [मैसेजिंग मैपर](../मैसेजिंग-मैपर/): एक endpoint का वह हिस्सा जो डोमेन ऑब्जेक्ट और संदेशों के बीच बदलता है।
- [पोलिंग कंज़्यूमर](../पोलिंग-कंज़्यूमर/) और [इवेंट-ड्रिवन कंज़्यूमर](../इवेंट-ड्रिवन-कंज़्यूमर/): दो तरीके जिनसे एक प्राप्त करने वाला endpoint संदेश पाता है।
- [ट्रांज़ैक्शनल क्लाइंट](../ट्रांज़ैक्शनल-क्लाइंट/): एक endpoint जो भेजने या प्राप्त करने को एक ट्रांज़ैक्शन से जोड़ता है।
- [मैसेज चैनल](../मैसेज-चैनल/): वह चीज़ जिससे हर endpoint जुड़ता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। अध्याय 3 Message Endpoint प्रस्तुत करता है; अध्याय 10, “Messaging Endpoints”, इसके रूपांतर कवर करता है।
- Gregor Hohpe और Bobby Woolf, “Message Endpoint”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageEndpoint.html>
- Spring Integration संदर्भ दस्तावेज़ीकरण, “Message Endpoints”। <https://docs.spring.io/spring-integration/reference/endpoint.html>
- Spring Integration संदर्भ दस्तावेज़ीकरण, “Messaging Gateways”। <https://docs.spring.io/spring-integration/reference/gateway.html>
- Jakarta EE, “Jakarta Messaging” विनिर्देश। <https://jakarta.ee/specifications/messaging/>
- Chris Richardson, *Microservices Patterns*, Manning, 2018। अध्याय 3 messaging-आधारित अंतर-प्रक्रिया संचार और transactional outbox कवर करता है।
- Chris Richardson, “Pattern: Messaging”, microservices.io। <https://microservices.io/patterns/communication-style/messaging.html>
- CloudEvents विनिर्देश। <https://cloudevents.io/>
- Wikipedia, “Message-oriented middleware”। <https://en.wikipedia.org/wiki/Message-oriented_middleware>
