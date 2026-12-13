---
title: इवेंट मैसेज
slug: इवेंट-मैसेज
category: enterprise-integration
kind: pattern
summary: एक संदेश जो घोषित करता है कि कुछ हुआ है, ताकि कोई भी इच्छुक एप्लिकेशन प्रतिक्रिया दे सके, बिना भेजने वाले के किसी से कुछ करने को कहे।
aliases:
  - इवेंट मैसेज
  - इवेंट संदेश
  - Event Message
  - Event Notification
tags:
  - messaging
  - integration
  - events
  - publish-subscribe
related:
  - मैसेज
  - कमांड-मैसेज
  - डॉक्यूमेंट-मैसेज
  - पब्लिश-सब्सक्राइब-चैनल
  - डोमेन-इवेंट
  - इवेंट-कैरिड-स्टेट-ट्रांसफ़र
  - ड्यूरेबल-सब्सक्राइबर
  - ऑब्ज़र्वर
---
# इवेंट मैसेज

## सारांश

एक event message एक [मैसेज](../मैसेज/) है जो दूसरे एप्लिकेशन को बताता है कि कुछ हुआ: एक भुगतान capture हुआ, एक शिपमेंट गोदाम से निकला, एक sensor ने एक सीमा पार की। भेजने वाला एक तथ्य बताता है और आगे बढ़ता है; यह न जानता है न परवाह करता है कि कौन से एप्लिकेशन, अगर कोई, प्रतिक्रिया देते हैं। Event messages आमतौर पर एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) पर यात्रा करते हैं ताकि हर इच्छुक सदस्य को उसकी अपनी कॉपी मिले।

## अन्य नाम

इवेंट सूचना (event notification), वह नाम जिसे Martin Fowler उन इवेंट के लिए उपयोग करते हैं जो “यह हुआ” से थोड़ा अधिक ढोते हैं। Event messages [event-driven architecture](https://en.wikipedia.org/wiki/Event-driven_architecture) में संचार की इकाई हैं।

## उद्देश्य

दूसरे एप्लिकेशन को एक विश्वसनीय, asynchronous तरीक़े से एक बदलाव की सूचना दें, सूचना देने वाले को प्रतिक्रिया देने वाले एप्लिकेशन से जोड़े बिना।

## समस्या

आपकी भुगतान सर्विस एक कार्ड भुगतान capture करती है। कई चीज़ें इसके बाद होनी चाहिए। ऑर्डर सर्विस ऑर्डर को भुगतान किया चिह्नित करती है। ईमेल सर्विस एक रसीद भेजती है। धोखाधड़ी टीम का मॉडल ट्रांज़ैक्शन लॉग करता है। वित्त data warehouse राजस्व दर्ज करता है। अगली तिमाही, loyalty कार्यक्रम अंक देना चाहेगा।

भोला तरीक़ा भुगतान सर्विस से उनमें से हर एक को कॉल करवाता है, या हर एक को एक [कमांड मैसेज](../कमांड-मैसेज/) भिजवाता है: “ऑर्डर को भुगतान किया चिह्नित करो”, “रसीद भेजो”, “राजस्व दर्ज करो”। अब भुगतान सर्विस हर downstream प्रक्रिया के बारे में जानती है। हर नए प्रतिक्रियाकर्ता के लिए payments में एक कोड बदलाव और एक deployment चाहिए। अगर ईमेल सर्विस बंद है, तो भुगतान प्रसंस्करण को तय करना होगा कि विफल हो, पुनःप्रयास करे, या छोड़ दे। भुगतान टीम उन सुविधाओं के लिए एक बाधा बन जाती है जिनका भुगतान से कोई लेना-देना नहीं।

प्रश्न को उलट दें। भुगतान सर्विस एक तथ्य पर अधिकारी है: ऑर्डर 1042 के लिए भुगतान P-88 14:03:07 पर capture हुआ। बाकी सब यह तथ्य जानना चाहते हैं। अगर payments इसे एक बार घोषित कर सके, एक ऐसे चैनल के ज़रिए जो इसे जो भी सुन रहा है उसे पहुँचाए, तो निर्भरता तीर सही दिशा में इशारा करते हैं: उपभोक्ता payments पर निर्भर हैं, उलटा नहीं।

## संदर्भ और प्रभावी कारक

- **producer को अपने उपभोक्ताओं को नहीं जानना चाहिए।** producer को प्रतिक्रियाओं की बढ़ती सूची से जोड़ना उसे नाज़ुक और बदलने में धीमा बनाता है।
- **समय मायने रखता है।** एक इवेंट का मूल्य अक्सर उसकी समयबद्धता में है: कल हुए भुगतान पर एक धोखाधड़ी जाँच कम उपयोगी है।
- **सामग्री भिन्न होती है।** कुछ उपभोक्ताओं को केवल “यह हुआ” चाहिए; दूसरों को वापस कॉल किए बिना कार्य करने के लिए पर्याप्त डेटा चाहिए। कितना शामिल करना है यह तय करना मुख्य डिज़ाइन निर्णय है।
- **उपभोक्ता आते और जाते हैं।** एक नए सदस्य को producer में किसी बदलाव के बिना सुनना शुरू करने में सक्षम होना चाहिए।
- **डिलीवरी asynchronous और कम से कम एक बार है।** सदस्य डुप्लिकेट प्राप्त कर सकते हैं और पीछे रह सकते हैं; उन्हें सामना करना होगा।
- **इवेंट तथ्य हैं।** जो पहले ही हो चुका है उसे एक प्राप्तकर्ता अस्वीकार या पूर्ववत नहीं कर सकता, जो बदलता है कि त्रुटियाँ कैसे संभाली जाती हैं।

## समाधान

जब एक स्टेट बदलाव होता है, तो उसका वर्णन करने वाला एक संदेश प्रकाशित करें। इवेंट का नाम भूतकाल में रखें (`PaymentCaptured`, `ShipmentDispatched`), उसे एक अद्वितीय आइडेंटिफ़ायर और एक टाइमस्टैम्प दें, उसके सोर्स की पहचान करें, और उसे एक publish-subscribe चैनल पर भेजें। हर सदस्य अपनी कॉपी प्राप्त करता है और स्वतंत्र रूप से प्रतिक्रिया देता है।

Hohpe और Woolf तीन संदेश इरादों को इससे अलग करते हैं कि सबसे अधिक क्या मायने रखता है। एक [कमांड मैसेज](../कमांड-मैसेज/) के लिए, यह चलाने वाला ऑपरेशन है। एक [डॉक्यूमेंट मैसेज](../डॉक्यूमेंट-मैसेज/) के लिए, यह सामग्री है। एक event message के लिए, समय और बदलाव का तथ्य सबसे अधिक मायने रखते हैं, और सामग्री न्यूनतम हो सकती है। वे [ऑब्ज़र्वर](../ऑब्ज़र्वर/) पैटर्न की push और pull शैलियों को भी messaging से जोड़ते हैं: एक push मॉडल में, इवेंट बदली स्टेट ढोता है; एक pull मॉडल में, इवेंट केवल कहता है कि कुछ बदला, और इच्छुक प्राप्तकर्ता विवरण माँगते हैं, अक्सर [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/) के साथ।

प्रतिभागी हैं:

- **Producer**: वह एप्लिकेशन जो स्टेट बदलाव का मालिक है और इवेंट प्रकाशित करता है।
- **Event message**: एक टाइप, एक अद्वितीय आइडेंटिफ़ायर, सोर्स, घटना का समय, विषय (कौन सी entity बदली), और एक वैकल्पिक payload ढोता है।
- **Publish-subscribe चैनल**: हर सदस्य को एक कॉपी पहुँचाता है। एक [ड्यूरेबल सब्सक्राइबर](../ड्यूरेबल-सब्सक्राइबर/) ऑफ़लाइन रहते भी इवेंट प्राप्त करता रहता है।
- **सदस्य**: स्वतंत्र एप्लिकेशन जो प्रतिक्रिया देते हैं, हर एक अपने कारणों से।

payload आकार के लिए डिज़ाइन स्पेक्ट्रम पतले से मोटे तक जाता है:

- **पतली सूचना** (pull): `{ type: "PaymentCaptured", paymentId: "P-88" }`। छोटी और स्थिर, लेकिन विवरण चाहने वाले सदस्यों को वापस कॉल करना पड़ता है, जो समय coupling और producer पर भार फिर से लाता है।
- **मोटा इवेंट** (push): इवेंट राशि, मुद्रा, ऑर्डर आइडेंटिफ़ायर, और तरीक़ा ढोता है। सदस्य अपने दम पर कार्य करते हैं, एक बड़े अनुबंध की क़ीमत पर। चरम पर, यह [इवेंट-कैरिड स्टेट ट्रांसफ़र](../इवेंट-कैरिड-स्टेट-ट्रांसफ़र/) बन जाता है, जहाँ इवेंट एक दस्तावेज़ का भी काम करता है।

## संरचना

```mermaid
flowchart LR
    P[Payment service] -->|PaymentCaptured| T((payments.events))
    T --> O[Order service: mark paid]
    T --> E[Email service: send receipt]
    T --> F[Fraud scoring: log transaction]
    T --> W[Finance warehouse: record revenue]
    T -.later.-> L[Loyalty service: award points]
```

भुगतान सर्विस एक `PaymentCaptured` इवेंट प्रकाशित करती है। चैनल हर सदस्यता को एक कॉपी पहुँचाता है। हर सदस्य तय करता है कि क्या करना है। जब loyalty टीम अपनी सर्विस ship करती है, तो वह उसी चैनल की सदस्यता लेती है; भुगतान सर्विस अछूती रहती है। अगर ईमेल सर्विस बंद है, तो उसकी टिकाऊ सदस्यता उसके ठीक होने तक इवेंट जमा करती है, और payments को कभी पता नहीं चलता।

## उदाहरण

यह उदाहरण [CloudEvents](https://cloudevents.io/) विनिर्देश पर आधारित एक envelope उपयोग करता है, इवेंट metadata के लिए एक विक्रेता-तटस्थ फ़ॉर्मेट जो Cloud Native Computing Foundation (CNCF) के अंतर्गत बनाए रखा जाता है। इसके आवश्यक attributes `specversion`, `id`, `source`, और `type` हैं।

```typescript
export interface CloudEvent<T> {
  specversion: "1.0";
  id: string;              // unique per source
  source: string;          // URI-reference identifying the producer
  type: string;            // reverse-DNS style event type
  time: string;            // when it happened, ISO 8601
  subject?: string;        // the entity the event is about
  datacontenttype?: string;
  data: T;
}

export interface PaymentCaptured {
  paymentId: string;
  orderId: string;
  amountCents: number;
  currency: string;
  method: "card" | "wallet" | "bank-transfer";
  capturedAt: string;
}

export interface EventPublisher {
  publish(topic: string, event: CloudEvent<unknown>): Promise<void>;
}

export class PaymentEvents {
  constructor(private readonly publisher: EventPublisher) {}

  async paymentCaptured(payment: PaymentCaptured): Promise<void> {
    await this.publisher.publish("payments.events", {
      specversion: "1.0",
      id: crypto.randomUUID(),
      source: "/services/payments",
      type: "com.example.payments.PaymentCaptured.v1",
      time: payment.capturedAt,
      subject: `payments/${payment.paymentId}`,
      datacontenttype: "application/json",
      data: payment,
    });
  }
}
```

एक सदस्य टाइप से फ़िल्टर करता है, उन इवेंट को अनदेखा करता है जिन्हें वह नहीं समझता (नए इवेंट टाइप को कभी पुराने सदस्यों को नहीं तोड़ना चाहिए), और इवेंट आइडेंटिफ़ायर से deduplicate करता है।

```typescript
export interface Subscription {
  subscribe(
    topic: string,
    subscriptionName: string,
    handler: (event: CloudEvent<unknown>) => Promise<void>,
  ): void;
}

export interface SeenEvents {
  // Returns false if the id was already recorded.
  markSeen(source: string, id: string): Promise<boolean>;
}

type EventHandler = (event: CloudEvent<unknown>) => Promise<void>;

export class EventRouter {
  private readonly handlers = new Map<string, EventHandler>();

  constructor(private readonly seen: SeenEvents) {}

  on<T>(type: string, handler: (data: T, event: CloudEvent<T>) => Promise<void>): this {
    this.handlers.set(type, (event) => handler(event.data as T, event as CloudEvent<T>));
    return this;
  }

  async dispatch(event: CloudEvent<unknown>): Promise<void> {
    const handler = this.handlers.get(event.type);
    if (!handler) return; // not interesting to this subscriber
    if (!(await this.seen.markSeen(event.source, event.id))) return; // duplicate
    await handler(event);
  }
}
```

दो स्वतंत्र सदस्य एक ही इवेंट पर प्रतिक्रिया देते हैं। कोई दूसरे के बारे में नहीं जानता, और भुगतान सर्विस किसी के बारे में नहीं जानती।

```typescript
declare const broker: EventPublisher & Subscription;
declare const emailSeen: SeenEvents;
declare const ordersSeen: SeenEvents;
declare function sendReceipt(orderId: string, amountCents: number, currency: string): Promise<void>;
declare function markOrderPaid(orderId: string, paymentId: string, at: string): Promise<void>;

// Email service
const emailRouter = new EventRouter(emailSeen).on<PaymentCaptured>(
  "com.example.payments.PaymentCaptured.v1",
  (p) => sendReceipt(p.orderId, p.amountCents, p.currency),
);
broker.subscribe("payments.events", "email-receipts", (e) => emailRouter.dispatch(e));

// Order service
const orderRouter = new EventRouter(ordersSeen).on<PaymentCaptured>(
  "com.example.payments.PaymentCaptured.v1",
  (p, event) => markOrderPaid(p.orderId, p.paymentId, event.time),
);
broker.subscribe("payments.events", "orders", (e) => orderRouter.dispatch(e));

// Payment service, after the capture is committed
const events = new PaymentEvents(broker);
await events.paymentCaptured({
  paymentId: "P-88",
  orderId: "ord-1042",
  amountCents: 25_800,
  currency: "USD",
  method: "card",
  capturedAt: new Date().toISOString(),
});
```

हर सदस्यता नाम (“email-receipts”, “orders”) को हर इवेंट की अपनी कॉपी मिलती है। “orders” सदस्यता साझा करने वाले ऑर्डर सर्विस के कई इंस्टेंस [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) के रूप में कार्य करते हैं, इसलिए हर इवेंट प्रति सदस्य एप्लिकेशन एक बार संभाला जाता है, प्रति इंस्टेंस एक बार नहीं।

## कब उपयोग करें

- कई एप्लिकेशन को एक ही बदलाव पर प्रतिक्रिया देनी है, और आप अपेक्षा करते हैं कि वह सूची बढ़ेगी।
- producer को प्रतिक्रिया देने वाले सिस्टम पर निर्भर नहीं होना चाहिए, या उनके बारे में जानना भी नहीं चाहिए।
- आप उस सिस्टम को बदले बिना नया व्यवहार (एनालिटिक्स, ऑडिटिंग, सूचनाएँ) जोड़ना चाहते हैं जहाँ बदलाव होता है।
- downstream प्रतिक्रियाएँ producer के ट्रांज़ैक्शन के अंदर के बजाय थोड़ी बाद में और स्वतंत्र रूप से हो सकती हैं।
- आप choreographed वर्कफ़्लो बना रहे हैं, जहाँ हर सर्विस यह बताए जाने के बजाय कि क्या करना है दूसरों के इवेंट पर प्रतिक्रिया देती है ([कोरियोग्राफ़ी](../कोरियोग्राफ़ी/) देखें)।

## कब उपयोग न करें

- आपको एक विशिष्ट एप्लिकेशन से एक विशिष्ट कार्य करवाना है और जानना है कि उसने किया या नहीं। वह एक [कमांड मैसेज](../कमांड-मैसेज/) है, संभवतः एक उत्तर के साथ।
- producer को जारी रखने से पहले एक उत्तर चाहिए। इवेंट एकतरफ़ा हैं।
- “इवेंट” वास्तव में भेस में एक निर्देश है, जैसे ठीक एक सर्विस द्वारा उपभोग किया `SendWelcomeEmailRequested`। इसे एक इवेंट के रूप में नाम देना coupling को हटाने के बजाय छिपाता है।
- वर्कफ़्लो में कई क़दमों के पार सख़्त क्रम और क्षतिपूर्ति नियम हैं। शुद्ध इवेंट choreography का अनुसरण करना कठिन हो जाता है; कमांड के साथ एक [ऑर्केस्ट्रेशन](../ऑर्केस्ट्रेशन/) स्पष्ट हो सकता है।
- आपका लक्ष्य एक पूर्ण रिकॉर्ड को दूसरे सिस्टम तक replicate करना है। एक [डॉक्यूमेंट मैसेज](../डॉक्यूमेंट-मैसेज/) या event-carried state transfer वह इरादा सीधे बताता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| producer उपभोक्ताओं से अलग है; नए सदस्यों को producer बदलाव नहीं चाहिए | समग्र प्रवाह देखना कठिन है, क्योंकि कोई एक जगह नहीं बताती कि कौन प्रतिक्रिया देता है |
| कई स्वतंत्र प्रतिक्रियाओं तक स्वाभाविक fan-out | सदस्य पीछे रह सकते हैं, इसलिए सिस्टम अंततः सुसंगत है |
| producer की उपलब्धता सदस्यों की उपलब्धता पर निर्भर नहीं | कम-से-कम-एक-बार डिलीवरी का मतलब है हर सदस्य को डुप्लिकेट संभालने होंगे |
| इवेंट क्या हुआ और कब का एक ऑडिट ट्रेल बनाते हैं | इवेंट स्कीमा सार्वजनिक अनुबंध बन जाते हैं जिन्हें बदलना कठिन है |
| बिज़नेस को तथ्यों के रूप में मॉडल करने को प्रोत्साहित करता है | पतले इवेंट callback तूफ़ान पैदा करते हैं; मोटे इवेंट अनुबंध को चौड़ा करते हैं |

केंद्रीय तनाव decoupling और दृश्यता के बीच है। Event messages producer को परिणामों की परवाह करना बंद करने देते हैं, यही ठीक कारण है कि वे संगठनात्मक रूप से scale करते हैं। वही गुण का मतलब है कि किसी के पास पूरी तस्वीर नहीं कि एक भुगतान capture होने के बाद क्या होता है। coupling को फिर से लाकर नहीं, टूलिंग से इसका मुक़ाबला करें: एक इवेंट कैटलॉग जो टाइप और सदस्यों को सूचीबद्ध करता है, इवेंट hops के पार [डिस्ट्रिब्यूटेड ट्रेसिंग](../डिस्ट्रिब्यूटेड-ट्रेसिंग/), और correlation identifiers जो एक बिज़नेस ट्रांज़ैक्शन के इवेंट को एक साथ बाँधते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **इवेंट का नाम भूतकाल में रखें।** `OrderPlaced`, `PlaceOrder` नहीं। अगर आप इसे एक तथ्य के रूप में नहीं कह सकते, तो यह शायद एक कमांड है।
- **commit के बाद, विश्वसनीय रूप से प्रकाशित करें।** डेटाबेस commit से पहले प्रकाशित करना ऐसी चीज़ें घोषित करता है जो शायद न हों; उसके बाद प्रकाशित करना एक crash में खो सकता है। एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) दोनों को हल करता है।
- **पहचान और समय शामिल करें।** एक अद्वितीय इवेंट आइडेंटिफ़ायर deduplication सक्षम करता है; एक घटना समय (भेजे जाने के समय से अलग) सदस्यों को क्रम और बासीपन के बारे में तर्क करने देता है।
- **payload को जानबूझकर रखें।** उससे शुरू करें जो अधिकांश सदस्यों को वापस कॉल किए बिना कार्य करने के लिए चाहिए, और “बस सावधानी के लिए” हर फ़ील्ड जोड़ने का विरोध करें। हर फ़ील्ड एक सार्वजनिक अनुबंध का हिस्सा बन जाता है।
- **अज्ञात इवेंट और फ़ील्ड सहन करें।** सदस्यों को उन इवेंट टाइप और properties को अनदेखा करना होगा जिन्हें वे नहीं समझते, वरना हर producer बदलाव किसी को तोड़ता है।
- **वैश्विक क्रम पर निर्भर न रहें।** अधिकांश brokers केवल एक partition या session के भीतर क्रम रखते हैं। अगर प्रति-entity क्रम मायने रखता है तो इवेंट को entity से key करें, और सदस्यों में वर्ज़न या टाइमस्टैम्प जाँचें।
- **domain events से अलग करें।** एक [डोमेन इवेंट](../डोमेन-इवेंट/) एक bounded context के अंदर एक मॉडलिंग अवधारणा है; एक event message वह तरीक़ा है जिससे आप उनमें से कुछ तथ्यों को दूसरे एप्लिकेशन तक प्रसारित करते हैं। हर domain event प्रकाशित होने का हक़दार नहीं।

## ज्ञात उपयोग

- क्लाउडइवेंट्स (CloudEvents) इवेंट डेटा को एक साझा तरीक़े से वर्णित करने के लिए एक CNCF विनिर्देश है, जिसे Azure Event Grid, Knative Eventing, और दूसरे प्लेटफ़ॉर्म सपोर्ट करते हैं।
- अमेज़न EventBridge, Azure Event Grid, और Google Cloud Eventarc cloud सर्विस और एप्लिकेशन से event messages को सदस्यों तक route करते हैं।
- अपाचे काफ़्का एक इवेंट लॉग के रूप में व्यापक रूप से उपयोग होता है, कई consumer groups हर एक स्वतंत्र रूप से वही इवेंट पढ़ते हुए।
- वेबहुक्स, जैसे GitHub और Stripe द्वारा दिए जाते हैं, HTTP पर सदस्य-प्रदत्त URLs तक event messages पहुँचाते हैं।
- एनसर्विसबस और मासट्रांज़िट इवेंट को ऐसे संदेशों के रूप में मॉडल करते हैं जो सभी सदस्यों को प्रकाशित होते हैं, कमांड के विपरीत जो एक endpoint पर भेजी जाती हैं।

## संबंधित पैटर्न

- [मैसेज](../मैसेज/): सामान्य पैटर्न; एक event message इसके इरादों में से एक है।
- [कमांड मैसेज](../कमांड-मैसेज/): एक प्राप्तकर्ता से कार्य करने को कहता है; एक इवेंट किसी से कुछ नहीं माँगता।
- [डॉक्यूमेंट मैसेज](../डॉक्यूमेंट-मैसेज/): समय पर सामग्री को महत्व देता है; एक मोटा इवेंट उसमें मिल जाता है।
- [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/): इवेंट के लिए सामान्य चैनल, हर सदस्य को उसकी अपनी कॉपी देते हुए।
- [ड्यूरेबल सब्सक्राइबर](../ड्यूरेबल-सब्सक्राइबर/): अस्थायी रूप से ऑफ़लाइन सदस्यों के लिए इवेंट रखता है।
- [ऑब्ज़र्वर](../ऑब्ज़र्वर/): प्रक्रिया-के-भीतर पैटर्न जिसे event messages एप्लिकेशन के पार विस्तारित करते हैं।
- [डोमेन इवेंट](../डोमेन-इवेंट/): वह मॉडलिंग अवधारणा जिसे event messages अक्सर ढोते हैं।
- [इवेंट-कैरिड स्टेट ट्रांसफ़र](../इवेंट-कैरिड-स्टेट-ट्रांसफ़र/): ऐसे इवेंट जो सदस्यों को स्थानीय कॉपियाँ रखने के लिए पर्याप्त स्टेट ढोते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Event Message”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/EventMessage.html>
- Martin Fowler, “What do you mean by 'Event-Driven'?”, martinfowler.com, 2017। event notification, event-carried state transfer, event sourcing, और CQRS को अलग करता है। <https://martinfowler.com/articles/201701-event-driven.html>
- Martin Fowler, “Event Collaboration”, martinfowler.com। <https://martinfowler.com/eaaDev/EventCollaboration.html>
- CloudEvents, “CloudEvents Specification”, वर्ज़न 1.0, CNCF। <https://github.com/cloudevents/spec/blob/main/cloudevents/spec.md>
- Chris Richardson, “Pattern: Domain event”, microservices.io। <https://microservices.io/patterns/data/domain-event.html>
- Ben Stopford, *Designing Event-Driven Systems*, O'Reilly, 2018। <https://www.confluent.io/designing-event-driven-systems/>
- Microsoft, “Asynchronous messaging options”, Azure Architecture Center। इवेंट बनाम कमांड और संदेशों पर चर्चा करता है। <https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/messaging>
- Wikipedia, “Event-driven architecture”। <https://en.wikipedia.org/wiki/Event-driven_architecture>
