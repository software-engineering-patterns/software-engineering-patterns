---
title: पब्लिश-सब्सक्राइब चैनल
slug: पब्लिश-सब्सक्राइब-चैनल
category: enterprise-integration
kind: pattern
summary: एक चैनल जो हर संदेश की एक कॉपी हर सदस्य को पहुँचाता है, ताकि एक घोषणा किसी भी संख्या में स्वतंत्र प्राप्तकर्ताओं तक पहुँच सके।
aliases:
  - पब्लिश-सब्सक्राइब चैनल
  - प्रकाशन-सदस्यता चैनल
  - Publish-Subscribe Channel
  - Pub/Sub
  - Topic
  - Publisher-Subscriber
tags:
  - messaging
  - events
  - fan-out
  - integration
  - eip
related:
  - पॉइंट-टू-पॉइंट-चैनल
  - ऑब्ज़र्वर
  - ड्यूरेबल-सब्सक्राइबर
  - इवेंट-मैसेज
  - रेसिपिएंट-लिस्ट
  - मैसेज-बस
  - इवेंट-ड्रिवन-आर्किटेक्चर
  - प्रतिस्पर्धी-कंज़्यूमर
---
# पब्लिश-सब्सक्राइब चैनल

## सारांश

एक publish-subscribe चैनल एक भेजने वाले द्वारा प्रकाशित हर संदेश लेता है और सदस्यता लेने वाले हर प्राप्तकर्ता को एक अलग कॉपी पहुँचाता है। प्रकाशक नहीं जानता कि सदस्य कौन हैं या कितने हैं, और सदस्य प्रकाशक को छुए बिना जोड़े या हटाए जा सकते हैं। यह इवेंट के लिए स्वाभाविक चैनल है: “एक ऑर्डर दिया गया” वह ख़बर है जिसे एक सिस्टम के कई हिस्से सुनना चाह सकते हैं।

## अन्य नाम

प्रकाशन-सदस्यता (pub/sub)। विषय या topic, जो कई messaging सिस्टम में इसका नाम है, जैसे Kafka और Amazon SNS। प्रकाशक-सदस्य (Publisher-Subscriber), जो व्यापक पैटर्न के लिए Azure का नाम है। और RabbitMQ में इसे fan-out exchange कहते हैं।

## उद्देश्य

एक इवेंट को सभी इच्छुक प्राप्तकर्ताओं को प्रसारित करें, हर सदस्य को उसकी अपनी कॉपी पहुँचाते हुए, जबकि भेजने वाले को इससे अनजान रखें कि उसे कौन प्राप्त करता है।

## समस्या

जब एक ग्राहक एक ऑर्डर देता है, तो ऑर्डर सर्विस को बिज़नेस के कई दूसरे हिस्सों को बताना होता है। ईमेल सर्विस एक पुष्टि भेजती है। loyalty सर्विस अंक देती है। एनालिटिक्स pipeline बिक्री दर्ज करती है। धोखाधड़ी सर्विस ऑर्डर को अंक देती है। अगली तिमाही, सिफ़ारिशें टीम भी ख़रीदारियों से सीखना चाहती है।

पहले कार्यान्वयन में ऑर्डर सर्विस बारी-बारी से हर एक को कॉल करती थी: ईमेल को एक HTTP कॉल, loyalty को एक, एनालिटिक्स को एक, धोखाधड़ी को एक। हर नए उपभोक्ता का मतलब ऑर्डर सर्विस का एक बदलाव और release था, जो कंपनी की सबसे महत्वपूर्ण और सबसे सावधानी से deploy की जाने वाली सर्विस थी। जब एनालिटिक्स endpoint धीमा था, तो checkout धीमा था। जब loyalty बंद था, तो ऑर्डर सर्विस को तय करना पड़ता था कि ऑर्डर विफल करे, पुनःप्रयास करे, या छोड़ दे, और उसने हर निर्भरता के लिए अलग तरीक़ों से वह निर्णय ग़लत लिया।

एक अकेली साझा queue ने भी मदद नहीं की: एक [पॉइंट-टू-पॉइंट चैनल](../पॉइंट-टू-पॉइंट-चैनल/) के साथ, हर ऑर्डर संदेश ठीक एक प्राप्तकर्ता को जाता है, इसलिए ईमेल और loyalty हर एक को सभी पाने के बजाय संदेशों के लिए प्रतिस्पर्धा करते।

ऑर्डर सर्विस को एक बार कहना चाहिए, “यह ऑर्डर दिया गया”, और हर इच्छुक पक्ष को इसे सुनना चाहिए, स्वतंत्र रूप से, अपनी गति से।

## संदर्भ और प्रभावी कारक

- **भेजने वाले को अपने श्रोताओं को नहीं जानना चाहिए।** नए उपभोक्ता समय के साथ प्रकट होते हैं; जब वे होते हैं तो प्रकाशक को नहीं बदलना चाहिए।
- **हर उपभोक्ता को हर संदेश चाहिए।** काम वितरण के विपरीत, एक इवेंट हर इच्छुक पक्ष के लिए पूरी तरह मायने रखता है।
- **उपभोक्ता स्वतंत्र रूप से विफल होते हैं।** एक धीमा या टूटा सदस्य प्रकाशक या दूसरे सदस्यों को धीमा नहीं करना चाहिए।
- **उपभोक्ता ऑफ़लाइन हो सकते हैं।** फिर से शुरू होने वाले सदस्य को उन इवेंट को नहीं चूकना चाहिए जो उसके बंद रहते प्रकाशित हुए, कम से कम उन इवेंट के लिए जो मायने रखते हैं।
- **प्रसारण संसाधन ख़र्च करता है।** हर सदस्य का मतलब एक और कॉपी संग्रहीत, प्रसारित, और संसाधित।
- **ढीला coupling दोनों तरफ़ काटता है।** ऐसे topic पर प्रकाशित करना आसान है जिसे कोई नहीं पढ़ता, और बदलने से पहले यह देखना कठिन है कि एक इवेंट पर कौन निर्भर है।

## समाधान

संदेश को एक publish-subscribe चैनल पर प्रकाशित करें। चैनल में एक इनपुट और प्रति सदस्य एक आउटपुट है। जब एक संदेश आता है, तो चैनल हर आउटपुट पर एक कॉपी पहुँचाता है, और हर कॉपी स्वतंत्र रूप से उपभोग होती है। एक बार एक सदस्य ने अपनी कॉपी का उपभोग कर लिया, तो वह कॉपी केवल उस सदस्य के लिए चली जाती है।

प्रतिभागी हैं:

- **प्रकाशक**: हर संदेश एक बार चैनल पर भेजता है और काम ख़त्म। यह सदस्यों की प्रतीक्षा नहीं करता।
- **Publish-subscribe चैनल** (topic): संदेश स्वीकार करता है और उन्हें हर वर्तमान सदस्यता तक [fan out](https://en.wikipedia.org/wiki/Fan-out_(software)) करता है।
- **सदस्यताएँ**: चैनल के प्रति-सदस्य आउटपुट। अधिकांश brokers में एक सदस्यता एक queue-जैसा buffer है जो उस सदस्य की कॉपियाँ रखता है।
- **सदस्य**: प्राप्तकर्ता। हर एक रुचि दर्ज करता है और हर संदेश की अपनी कॉपी संसाधित करता है।

व्यवहार में दो परिष्कार मायने रखते हैं। पहला, एक सदस्यता जो केवल सदस्य के जुड़े रहते मौजूद है, उसके दूर रहते भेजे संदेश खो देती है; उसे स्थायी बनाना [ड्यूरेबल सब्सक्राइबर](../ड्यूरेबल-सब्सक्राइबर/) पैटर्न है। दूसरा, जिस सदस्य को अधिक throughput चाहिए वह कई इंस्टेंस चला सकता है जो एक सदस्यता साझा करते हैं, जो उन्हें उस सदस्य के भीतर [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) बनाता है जबकि हर सदस्य को फिर भी हर संदेश मिलता है। दोनों चैनल टाइप को इस तरह जोड़ना, सर्विस के बीच fan-out के लिए topic और एक सर्विस के भीतर queue-जैसा साझाकरण, यही वह तरीक़ा है जिससे अधिकांश production सिस्टम बनते हैं।

यह पैटर्न object-oriented [ऑब्ज़र्वर](../ऑब्ज़र्वर/) का messaging, वितरित संबंधी है। Observer प्रक्रिया के अंदर के listeners को सूचित करता है, आमतौर पर synchronously, और subject उनके references रखता है। एक publish-subscribe चैनल प्रकाशक और सदस्यों के बीच एक broker रखता है, इसलिए वे न प्रक्रिया, न समय, न references साझा करते हैं। [publish-subscribe pattern](https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern) पर Wikipedia का लेख व्यापक परिवार कवर करता है, topic-आधारित और सामग्री-आधारित सदस्यता सहित।

## संरचना

```mermaid
flowchart LR
    O[Order service] -->|OrderPlaced| T((orders.events<br/>topic))
    T --> S1[(subscription: email)]
    T --> S2[(subscription: loyalty)]
    T --> S3[(subscription: analytics)]
    T --> S4[(subscription: fraud)]
    S1 --> E[Email service]
    S2 --> L1[Loyalty instance 1]
    S2 --> L2[Loyalty instance 2]
    S3 --> A[Analytics pipeline]
    S4 --> F[Fraud service]
```

ऑर्डर सर्विस हर `OrderPlaced` एक बार प्रकाशित करती है। topic उसे चार सदस्यताओं में कॉपी करता है। हर सर्विस अपनी सदस्यता से अपनी गति से पढ़ती है, इसलिए एनालिटिक्स में एक backlog ईमेल में देरी नहीं करता। loyalty सर्विस एक सदस्यता पर दो इंस्टेंस चलाती है; वे loyalty की कॉपियों के लिए प्रतिस्पर्धा करते हैं, और साथ मिलकर एक समूह के रूप में फिर भी हर ऑर्डर ठीक एक बार देखते हैं। एक सिफ़ारिशें सर्विस जोड़ने का मतलब एक पाँचवीं सदस्यता बनाना है; ऑर्डर सर्विस नहीं बदलती।

## उदाहरण

एप्लिकेशन कोड एक छोटे topic abstraction पर निर्भर है। हर सदस्य अपनी सदस्यता का नाम देता है, जो उसे सपोर्ट करने वाले brokers पर टिकाऊ बनाता है।

```typescript
interface EventEnvelope<T> {
  id: string;
  type: string;
  occurredAt: string;
  data: T;
}

interface Topic<T> {
  publish(event: EventEnvelope<T>): Promise<void>;
  subscribe(subscription: string, handler: (event: EventEnvelope<T>) => Promise<void>): Promise<() => Promise<void>>;
}

interface OrderPlaced {
  orderId: string;
  customerId: string;
  email: string;
  totalCents: number;
  currency: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}
```

प्रकाशक तथ्य घोषित करता है और लौटता है। यह नहीं जानता कि ईमेल, loyalty, या एनालिटिक्स मौजूद हैं:

```typescript
class OrderService {
  constructor(private readonly orderEvents: Topic<OrderPlaced>) {}

  async placeOrder(order: OrderPlaced): Promise<void> {
    // ...persist the order first (see the outbox note below)...
    await this.orderEvents.publish({
      id: crypto.randomUUID(),
      type: "OrderPlaced",
      occurredAt: new Date().toISOString(),
      data: order,
    });
  }
}
```

हर सदस्य अपनी सदस्यता दर्ज करता है और अपना काम करता है:

```typescript
declare const orderEvents: Topic<OrderPlaced>;
declare const mailer: { sendOrderConfirmation(to: string, orderId: string): Promise<void> };
declare const loyalty: { award(customerId: string, points: number, reference: string): Promise<void> };
declare const warehouse: { record(row: Record<string, unknown>): Promise<void> };

await orderEvents.subscribe("email", async ({ data }) => {
  await mailer.sendOrderConfirmation(data.email, data.orderId);
});

await orderEvents.subscribe("loyalty", async ({ id, data }) => {
  // One point per whole dollar; the event ID makes the award idempotent.
  await loyalty.award(data.customerId, Math.floor(data.totalCents / 100), id);
});

await orderEvents.subscribe("analytics", async ({ occurredAt, data }) => {
  await warehouse.record({ orderId: data.orderId, totalCents: data.totalCents, currency: data.currency, occurredAt });
});
```

टेस्ट और स्थानीय विकास के लिए, एक इन-मेमोरी topic अर्थ को ठोस बनाता है: प्रति सदस्यता एक buffer, प्रति सदस्य एक कॉपी, और विफलताएँ उन्हें पैदा करने वाले सदस्य तक सीमित।

```typescript
class InMemoryTopic<T> implements Topic<T> {
  private readonly subscriptions = new Map<string, (event: EventEnvelope<T>) => Promise<void>>();

  async subscribe(name: string, handler: (event: EventEnvelope<T>) => Promise<void>) {
    if (this.subscriptions.has(name)) throw new Error("subscription already exists: " + name);
    this.subscriptions.set(name, handler);
    return async () => {
      this.subscriptions.delete(name);
    };
  }

  async publish(event: EventEnvelope<T>): Promise<void> {
    const deliveries = [...this.subscriptions].map(async ([name, handler]) => {
      try {
        await handler(structuredClone(event)); // each subscriber gets its own copy
      } catch (error) {
        console.error("subscriber failed", { subscription: name, eventId: event.id, error });
      }
    });
    await Promise.all(deliveries);
  }
}
```

एक असली broker इस रेखाचित्र से आगे जाता है: यह हर सदस्यता की कॉपियाँ टिकाऊ रूप से संग्रहीत करता है, विफल डिलीवरी का पुनःप्रयास करता है, और उन संदेशों को dead-letter करता है जिन्हें एक सदस्य संसाधित नहीं कर सकता। लेकिन आकार वही है, और `InMemoryTopic` यह टेस्ट करने के लिए पर्याप्त है कि ऑर्डर सर्विस सही इवेंट प्रकाशित करती है और हर सदस्य सही प्रतिक्रिया देता है।

## कब उपयोग करें

- कुछ ऐसा हुआ जिसकी सिस्टम के कई स्वतंत्र हिस्सों को परवाह है, जैसे ऑर्डर दिया गया, उपयोगकर्ता पंजीकृत हुआ, या क़ीमत बदली।
- इच्छुक प्राप्तकर्ताओं का समूह समय के साथ बदलता है, और जब वह बदलता है तो भेजने वाले को नहीं बदलना चाहिए।
- प्राप्तकर्ताओं को एक-दूसरे की गति और विफलताओं से अलग रहना होगा।
- आप अलग एकीकरणों के बिना एक ही stream को परिचालन सर्विस और एनालिटिक्स या ऑडिट दोनों को देना चाहते हैं।
- आप एक [इवेंट-ड्रिवन आर्किटेक्चर](../इवेंट-ड्रिवन-आर्किटेक्चर/) बना रहे हैं जहाँ सर्विस [इवेंट मैसेज](../इवेंट-मैसेज/) पर प्रतिक्रिया देती हैं।

## कब उपयोग न करें

- संदेश एक कमांड है जो एक बार किया जाना चाहिए। एक [पॉइंट-टू-पॉइंट चैनल](../पॉइंट-टू-पॉइंट-चैनल/) उपयोग करें; हर listener को “इस भुगतान को capture करो” प्रसारित करना डुप्लिकेट काम पैदा करता है।
- भेजने वाले को प्रति संदेश प्राप्तकर्ताओं का सटीक समूह चुनना होगा। वह एक [रेसिपिएंट लिस्ट](../रेसिपिएंट-लिस्ट/) है।
- प्रकाशक को जारी रखने के लिए प्राप्तकर्ताओं से एक परिणाम चाहिए। Pub/sub fire-and-forget है; एक synchronous कॉल या [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/) उपयोग करें।
- एक उपभोक्ता है और हमेशा केवल एक रहेगा। एक queue चलाना और समझना सरल है।
- एक अकेली प्रक्रिया के भीतर, जहाँ एक [ऑब्ज़र्वर](../ऑब्ज़र्वर/) या एक इन-मेमोरी event emitter एक broker के बिना वही काम करता है।
- इवेंट ऐसा संवेदनशील डेटा ढोते हैं जिसे अधिकांश सदस्यों को नहीं देखना चाहिए। प्रसारण और “कृपया वह अनदेखा करें जिसकी आपको ज़रूरत नहीं” एक कमज़ोर डेटा-सुरक्षा कहानी है; पतले इवेंट प्रकाशित करें या स्पष्ट रूप से route करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| प्रकाशक सदस्यों की संख्या और पहचान से अलग है | बदलने से पहले यह जानना कठिन है कि एक इवेंट पर कौन निर्भर है |
| प्रकाशक बदले बिना नए उपभोक्ता जोड़े जाते हैं | हर सदस्य भंडारण, नेटवर्क, और प्रसंस्करण लागत जोड़ता है |
| सदस्य स्वतंत्र रूप से विफल होते और scale होते हैं | कोई शुरू-से-अंत पुष्टि नहीं कि किसी ने इवेंट पर कार्य किया |
| एक इवेंट परिचालन, विश्लेषणात्मक, और ऑडिट उपयोगों को समान रूप से देता है | उपभोक्ता अंततः सुसंगत स्टेट देखते हैं, जो उपयोगकर्ता-सामने के प्रवाहों को जटिल बनाता है |
| बिज़नेस को हुए तथ्यों के रूप में मॉडल करने को प्रोत्साहित करता है | कई सदस्यों में इवेंट श्रृंखलाएँ ट्रेस और debug करना कठिन हो सकता है |

केंद्रीय तनाव decoupling और दृश्यता के बीच है। Pub/sub प्रकाशक को अपने श्रोताओं को अनदेखा करने की स्वतंत्रता देता है, जो उपभोक्ता जोड़ना इतना आसान बनाता है। वही स्वतंत्रता का मतलब है कि किसी के पास यह एक दृश्य नहीं कि कौन किस पर प्रतिक्रिया देता है, और एक लोकप्रिय इवेंट में एक स्कीमा बदलाव उन उपभोक्ताओं को तोड़ सकता है जिनके बारे में प्रकाशक ने कभी नहीं सुना। decoupling रखें और दृश्यता वापस ख़रीदें: सदस्यताओं को infrastructure कोड में दर्ज करें, इवेंट को एक कैटलॉग में दस्तावेज़ित करें (AsyncAPI इसके लिए एक फ़ॉर्मेट है), इवेंट स्कीमा का वर्ज़न रखें, और correlation IDs से संदेशों को शुरू से अंत तक ट्रेस करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सदस्यताओं का नाम सदस्य के नाम पर रखें, इंस्टेंस के नहीं।** एक स्थिर सदस्यता नाम एक सदस्य को फिर से शुरू होकर वहीं से जारी रखने देता है जहाँ उसने छोड़ा था, और कई इंस्टेंस को काम साझा करने देता है।
- **डुप्लिकेट और क्रम बदलाव की अपेक्षा करें।** अधिकांश brokers कम से कम एक बार पहुँचाते हैं और partitions के पार क्रम नहीं रखते। इवेंट ID को key के रूप में उपयोग करते हुए सदस्यों को idempotent बनाएँ ([आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) देखें)।
- **विश्वसनीय रूप से प्रकाशित करें।** ऑर्डर लिखना और फिर प्रकाशित करना इवेंट खो सकता है अगर प्रक्रिया दोनों क़दमों के बीच मर जाए। एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) उपयोग करें।
- **तय करें कि इवेंट कितना डेटा ढोते हैं।** पतली सूचनाएँ सदस्यों को विवरण के लिए वापस कॉल करने को मजबूर करती हैं; मोटे इवेंट उन्हें अकेले कार्य करने देते हैं। event notification और [इवेंट-कैरिड स्टेट ट्रांसफ़र](../इवेंट-कैरिड-स्टेट-ट्रांसफ़र/) के बीच Martin Fowler का भेद चुनाव के लिए एक अच्छा ढाँचा है।
- **जब कर सकें तब broker पर फ़िल्टर करें।** सदस्यता फ़िल्टर (Amazon SNS filter policies, Azure Service Bus rules, RabbitMQ topic bindings) सदस्यों को स्वयं संदेश फेंकने से बचाते हैं।
- **queues और logs के बीच जानबूझकर चुनें।** क्लासिक topics उपभोग के बाद हर सदस्य की कॉपी डिलीट करते हैं। Apache Kafka जैसे लॉग-आधारित सिस्टम संदेशों को एक अवधारण अवधि के लिए रखते हैं और हर consumer group को अपनी स्थिति ट्रैक करने देते हैं, जो replay और देर से जुड़ने वाले सदस्यों को सक्षम करता है।
- **सदस्यता backlogs पर नज़र रखें।** एक टिकाऊ topic पर एक त्यागी हुई सदस्यता बिना सीमा बढ़ती है। backlog आयु पर alert करें और उपभोक्ताओं के सेवानिवृत्त होने पर सदस्यताएँ डिलीट करें।

## ज्ञात उपयोग

- Amazon SNS topics, अक्सर Amazon SQS queues तक fan out करते हुए ताकि हर सदस्य को एक टिकाऊ, स्वतंत्र रूप से उपभोग की गई कॉपी मिले।
- Azure Service Bus topics और सदस्यताएँ, प्रति-सदस्यता फ़िल्टर नियमों के साथ।
- Google Cloud Pub/Sub topics और सदस्यताएँ।
- कई consumer groups द्वारा पढ़े गए Apache Kafka topics, हर एक हर रिकॉर्ड प्राप्त करते हुए।
- प्रति सदस्य एक queue से बँधे RabbitMQ fanout और topic exchanges।
- टिकाऊ सदस्यताओं के साथ Jakarta Messaging `Topic` गंतव्य।

## संबंधित पैटर्न

- [पॉइंट-टू-पॉइंट चैनल](../पॉइंट-टू-पॉइंट-चैनल/): दूसरा मूल चैनल टाइप; हर संदेश सभी के बजाय एक प्राप्तकर्ता को जाता है।
- [ऑब्ज़र्वर](../ऑब्ज़र्वर/): publish-subscribe का प्रक्रिया-के-भीतर, object-oriented पूर्वज।
- [ड्यूरेबल सब्सक्राइबर](../ड्यूरेबल-सब्सक्राइबर/): एक सदस्य के संदेश उसके अलग रहते रखता है।
- [इवेंट मैसेज](../इवेंट-मैसेज/): वह प्रकार का संदेश जो pub/sub चैनल आमतौर पर ढोते हैं।
- [रेसिपिएंट लिस्ट](../रेसिपिएंट-लिस्ट/): प्राप्तकर्ताओं के सदस्यता लेने के बजाय, भेजने वाला या एक router स्पष्ट रूप से प्राप्तकर्ता चुनता है।
- [मैसेज बस](../मैसेज-बस/): साझा चैनलों का एक आर्किटेक्चर, आमतौर पर pub/sub, जो एप्लिकेशन को जुड़ने देता है।
- [इवेंट-ड्रिवन आर्किटेक्चर](../इवेंट-ड्रिवन-आर्किटेक्चर/): इवेंट प्रकाशित करने और उन पर प्रतिक्रिया देने पर बनी आर्किटेक्चरल शैली।
- [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/): एक अकेले सदस्य को इंस्टेंस के बीच उसकी सदस्यता साझा करके scale करता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। अध्याय 4, “Messaging Channels”।
- Gregor Hohpe और Bobby Woolf, “Publish-Subscribe Channel”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/PublishSubscribeChannel.html>
- Microsoft, “Publisher-Subscriber pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber>
- Patrick Th. Eugster, Pascal A. Felber, Rachid Guerraoui, और Anne-Marie Kermarrec, “The Many Faces of Publish/Subscribe”, *ACM Computing Surveys* 35(2), 2003।
- Martin Fowler, “What do you mean by 'Event-Driven'?”, martinfowler.com, 2017। <https://martinfowler.com/articles/201701-event-driven.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017। अध्याय 11, “Stream Processing”, message brokers और logs की तुलना करता है।
- Amazon Web Services, “What is Amazon SNS?”। <https://docs.aws.amazon.com/sns/latest/dg/welcome.html>
- Google Cloud, “What is Pub/Sub?”। <https://cloud.google.com/pubsub/docs/overview>
- AsyncAPI दस्तावेज़ीकरण। <https://www.asyncapi.com/docs>
- Wikipedia, “Publish-subscribe pattern”। <https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern>
