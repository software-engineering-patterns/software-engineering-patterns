---
title: मैसेजिंग
slug: मैसेजिंग
category: enterprise-integration
kind: pattern
summary: एप्लिकेशन को एकीकृत करें, एक messaging सिस्टम द्वारा प्रबंधित चैनलों के ज़रिए छोटे, आत्मनिर्भर संदेश भेजकर, ताकि भेजने वालों और प्राप्तकर्ताओं को कभी एक ही समय उपलब्ध न होना पड़े।
aliases:
  - मैसेजिंग
  - संदेश-उन्मुख middleware
  - asynchronous messaging
  - Messaging
  - Message-Oriented Middleware
  - Asynchronous Messaging
tags:
  - integration-styles
  - asynchronous
  - eip
  - distributed-systems
related:
  - मैसेज-चैनल
  - मैसेज
  - मैसेज-एंडपॉइंट
  - मैसेज-ब्रोकर
  - रिमोट-प्रोसीजर-इनवोकेशन
  - फ़ाइल-ट्रांसफ़र
  - साझा-डेटाबेस
  - इवेंट-ड्रिवन-आर्किटेक्चर
---
# मैसेजिंग

## सारांश

Messaging एप्लिकेशन को डेटा के छोटे पैकेट, जिन्हें संदेश कहा जाता है, एक messaging सिस्टम द्वारा दिए नामित चैनलों के ज़रिए आदान-प्रदान करवाकर जोड़ता है। भेजने वाला एक संदेश messaging सिस्टम को सौंपता है और आगे बढ़ जाता है; सिस्टम उसे संग्रहीत करता है और प्राप्तकर्ता को तब पहुँचाता है जब प्राप्तकर्ता तैयार हो। यह file transfer के decoupling को एक दूरस्थ कॉल की गति के साथ जोड़ता है, और यह वह एकीकरण शैली है जिस पर *Enterprise Integration Patterns* कैटलॉग का बाकी हिस्सा बना है।

## अन्य नाम

[संदेश-उन्मुख middleware](https://en.wikipedia.org/wiki/Message-oriented_middleware) (MOM), asynchronous messaging, या बस “queues”। इन्फ़्रास्ट्रक्चर को अक्सर एक message broker, एक message queue, या एक event streaming प्लेटफ़ॉर्म कहा जाता है, प्रोडक्ट पर निर्भर।

## उद्देश्य

एप्लिकेशन को एक-दूसरे को डेटा और अनुरोध बार-बार, तुरंत, विश्वसनीय रूप से, और asynchronous रूप से स्थानांतरित करने दें, सहमत फ़ॉर्मेट उपयोग करते हुए, दोनों एप्लिकेशन को एक ही समय चलने या यह जानने की ज़रूरत के बिना कि दूसरा कहाँ है।

## समस्या

एक ऑनलाइन स्टोर अपनी ऑर्डर सर्विस में ऑर्डर की पुष्टि करता है, और गोदाम सिस्टम पुष्टि किए ऑर्डर को pick lists में बदलता है। पहले संस्करण में checkout ने गोदाम की API को सीधे कॉल किया। यह तब तक काम करता रहा जब तक गोदाम सिस्टम एक flash sale के दौरान रात 2 बजे के डेटाबेस अपग्रेड के लिए बंद नहीं हुआ: गोदाम को सूचित करने की कोशिश करने वाला हर checkout विफल हुआ, और ग्राहकों ने एक ऐसे सिस्टम के outage के लिए त्रुटियाँ देखीं जिसके बारे में उन्होंने कभी नहीं सुना। समाधान ने retries जोड़े, जिसने outage के दौरान checkout को धीमा बनाया और तब मदद नहीं की जब गोदाम एक घंटे बंद रहा।

टीम ने रात्रि फ़ाइलों पर लौटने पर विचार किया, जो पुराना गोदाम एकीकरण कैसे काम करता था। लेकिन उसी-दिन शिपिंग को ऑर्डर मिनटों में गोदाम के फ़र्श पर चाहिए, कल नहीं।

उन्हें जो चाहिए वह है ऑर्डर सर्विस के लिए “ऑर्डर 8812 ship करो” रखने की एक जगह जो उसे तब तक सुरक्षित रखे जब तक गोदाम तैयार न हो, गोदाम के लौटने पर उसे पहुँचाए, और सब कुछ स्वस्थ होने पर मिलीसेकंड में ऐसा करे। उन्हें यह भी चाहिए कि गोदाम एक sale के दौरान धीमा हो सके बिना ऑर्डर सर्विस को जानने या परवाह करने की ज़रूरत के।

## संदर्भ और प्रभावी कारक

- **उपलब्धता स्वतंत्रता।** हर एप्लिकेशन को तब काम करते रहना चाहिए जब दूसरा बंद, धीमा, या deploy हो रहा हो।
- **समयबद्धता।** बिज़नेस को डेटा सेकंडों में बहता चाहिए, जो batch फ़ाइलों को बाहर करता है।
- **विश्वसनीयता।** सौंपा गया डेटा खोना नहीं चाहिए, crashes और restarts के पार भी।
- **अलग गतियाँ।** उत्पादक अचानक फट सकते हैं; उपभोक्ता एक स्थिर दर पर संसाधित कर सकते हैं। किसी चीज़ को अंतर सोखना होगा।
- **स्थान स्वतंत्रता।** भेजने वालों को प्राप्तकर्ताओं के host नाम, इंस्टेंस गिनती, या deployment topology जानने की ज़रूरत नहीं होनी चाहिए।
- **asynchrony के बारे में सोचना कठिन है।** कोई तत्काल उत्तर नहीं, संभावित डुप्लिकेट, संभावित पुनः क्रम, और विफलताएँ जो बाद में और कहीं और सामने आती हैं।
- **नया इन्फ़्रास्ट्रक्चर।** एक messaging सिस्टम चलाने, सुरक्षित करने, और निगरानी करने को एक और चीज़ है।

## समाधान

एप्लिकेशन के बीच डेटा को [मैसेज चैनल](../मैसेज-चैनल/) से भेजे [मैसेज](../मैसेज/) के रूप में ले जाने के लिए एक messaging सिस्टम उपयोग करें। एक भेजने वाला एप्लिकेशन अपने डेटा को एक संदेश में पैक करता है, एक header और एक body वाली एक आत्मनिर्भर इकाई, और उसे एक चैनल पर लिखता है। messaging सिस्टम संदेश को टिकाऊ रूप से संग्रहीत करता है और उसे प्राप्त करने वाले एप्लिकेशन तक पहुँचाता है, तब तक पुनःप्रयास करते हुए जब तक प्राप्तकर्ता उसे स्वीकार न करे। कोई भी एप्लिकेशन दूसरे को कॉल नहीं करता; हर एक केवल messaging सिस्टम से बात करता है।

Hohpe और Woolf पाँच क़दम वर्णित करते हैं जिनसे हर संदेश गुज़रता है: भेजने वाला संदेश *बनाता* है, उसे एक चैनल पर *भेजता* है, messaging सिस्टम उसे प्राप्तकर्ता की मशीन तक *पहुँचाता* है, प्राप्तकर्ता उसे चैनल से *प्राप्त* करता है, और अंत में उसे *संसाधित* करता है। “भेजो” और “प्राप्त करो” के बीच संदेश messaging सिस्टम का है, जो दोनों पक्षों को अलग समय-रेखाओं पर चलने देता है। इसे अक्सर “send and forget” और “store and forward” के संयोजन के रूप में सारांशित किया जाता है।

प्रतिभागी हैं:

- **Messaging सिस्टम**: वह मध्यस्थ सॉफ़्टवेयर जो संदेशों को संग्रहीत करता है, उनका मार्ग तय करता है, और उन्हें पहुँचाता है। इसके उदाहरण हैं [RabbitMQ](https://en.wikipedia.org/wiki/RabbitMQ), [Apache Kafka](https://en.wikipedia.org/wiki/Apache_Kafka), Amazon SQS, Azure Service Bus, IBM MQ, और कई अन्य।
- **Message channel**: एक नामित, तार्किक पाइप जो भेजने वालों को प्राप्तकर्ताओं से जोड़ता है।
- **Message**: स्थानांतरित किया जा रहा डेटा, और उसका वर्णन करने वाले headers।
- **भेजने वाला (उत्पादक)**: वह एप्लिकेशन जो एक [मैसेज एंडपॉइंट](../मैसेज-एंडपॉइंट/) के ज़रिए संदेश बनाता और भेजता है।
- **प्राप्तकर्ता (उपभोक्ता)**: वह एप्लिकेशन जो संदेश प्राप्त और संसाधित करता है, एक endpoint के ज़रिए भी।

Messaging एक एकीकरण *शैली* है, [फ़ाइल ट्रांसफ़र](../फ़ाइल-ट्रांसफ़र/), [साझा डेटाबेस](../साझा-डेटाबेस/), और [रिमोट प्रोसीजर इनवोकेशन](../रिमोट-प्रोसीजर-इनवोकेशन/) की समकक्ष। यह एक [मैसेज ब्रोकर](../मैसेज-ब्रोकर/) से अलग है, जो एक messaging समाधान के अंदर एक विशिष्ट routing topology है, और एक [मैसेज बस](../मैसेज-बस/) से, जो साझा चैनलों और एक आम डेटा मॉडल के ज़रिए कई एप्लिकेशन को जोड़ने की एक आर्किटेक्चर है। यह [इवेंट-ड्रिवन आर्किटेक्चर](../इवेंट-ड्रिवन-आर्किटेक्चर/) से भी अलग है: messaging परिवहन है, और इवेंट कई प्रकार के संदेशों में से एक हैं जिन्हें आप इस पर भेज सकते हैं, कमांड और दस्तावेज़ों के साथ।

## संरचना

```mermaid
flowchart LR
    subgraph Sender application
        O[Order service] --> SE[Sending endpoint]
    end
    SE -- send --> CH[["Channel: warehouse.ship-order"]]
    subgraph Messaging system
        CH
    end
    CH -- deliver --> RE[Receiving endpoint]
    subgraph Receiver application
        RE --> W[Warehouse service]
    end
    RE -. acknowledge .-> CH
```

ऑर्डर सर्विस संदेश को अपने endpoint को सौंपती है, जो उसे चैनल पर लिखता है और जैसे ही messaging सिस्टम ने उसे संग्रहीत किया लौट आता है। संदेश चैनल में तब तक प्रतीक्षा करता है जब तक गोदाम का endpoint उसे प्राप्त न करे। केवल जब गोदाम ने उसे संसाधित कर लिया, endpoint स्वीकार करता है, जो उसे चैनल से हटाता है। अगर गोदाम पहले crash होता है, तो संदेश फिर से पहुँचाया जाता है। वह पुनः डिलीवरी ही कारण है कि प्राप्तकर्ताओं को डुप्लिकेट सहन करने होंगे।

## उदाहरण

एप्लिकेशन कोड को एक छोटे messaging इंटरफ़ेस पर निर्भर होना चाहिए, एक broker की क्लाइंट लाइब्रेरी पर नहीं। नीचे का इंटरफ़ेस आवश्यक बातें पकड़ता है: एक नामित चैनल पर भेजो, सामान्य रूप से लौटकर स्वीकृति के साथ उपभोग करो, और handler के throw करने पर पुनः डिलीवरी। इन-मेमोरी कार्यान्वयन अर्थ को ठोस बनाता है और एक टेस्ट नक़ल का भी काम करता है; production में एक adapter उसी इंटरफ़ेस को RabbitMQ, Amazon SQS, या किसी दूसरे broker पर लागू करता है।

```typescript
export interface Envelope<T> {
  messageId: string;
  type: string;
  sentAt: string;
  deliveryAttempt: number;
  body: T;
}

export type Handler<T> = (message: Envelope<T>) => Promise<void>;

export interface Messaging {
  send<T>(channel: string, type: string, body: T): Promise<string>;
  consume<T>(channel: string, handler: Handler<T>, options?: { maxAttempts?: number }): () => void;
}

export class InMemoryMessaging implements Messaging {
  private readonly queues = new Map<string, Envelope<unknown>[]>();
  private readonly consumers = new Map<string, { handler: Handler<unknown>; maxAttempts: number }>();
  private readonly draining = new Set<string>();
  readonly deadLetters: Envelope<unknown>[] = [];

  async send<T>(channel: string, type: string, body: T): Promise<string> {
    const message: Envelope<T> = {
      messageId: crypto.randomUUID(),
      type,
      sentAt: new Date().toISOString(),
      deliveryAttempt: 0,
      body: structuredClone(body), // the receiver gets a copy, never the sender's object
    };
    this.queueFor(channel).push(message);
    queueMicrotask(() => void this.drain(channel));
    return message.messageId;
  }

  consume<T>(channel: string, handler: Handler<T>, options: { maxAttempts?: number } = {}): () => void {
    this.consumers.set(channel, { handler: handler as Handler<unknown>, maxAttempts: options.maxAttempts ?? 5 });
    queueMicrotask(() => void this.drain(channel));
    return () => void this.consumers.delete(channel);
  }

  private queueFor(channel: string): Envelope<unknown>[] {
    let queue = this.queues.get(channel);
    if (!queue) this.queues.set(channel, (queue = []));
    return queue;
  }

  private async drain(channel: string): Promise<void> {
    if (this.draining.has(channel)) return;
    this.draining.add(channel);
    try {
      const queue = this.queueFor(channel);
      for (let consumer = this.consumers.get(channel); consumer; consumer = this.consumers.get(channel)) {
        const next = queue.shift();
        if (!next) break;
        const delivery = { ...next, deliveryAttempt: next.deliveryAttempt + 1 };
        try {
          await consumer.handler(delivery); // returning normally acknowledges the message
        } catch (error) {
          console.warn(`delivery ${delivery.deliveryAttempt} of ${delivery.messageId} failed`, error);
          if (delivery.deliveryAttempt >= consumer.maxAttempts) this.deadLetters.push(delivery);
          else queue.push(delivery);
        }
      }
    } finally {
      this.draining.delete(channel);
    }
  }
}
```

ऑर्डर सर्विस एक कमांड भेजती है और तुरंत ग्राहक को लौटती है। यह नहीं जानती कि गोदाम चल रहा है या नहीं, उसके कितने इंस्टेंस हैं, या वे कहाँ रहते हैं।

```typescript
interface ShipOrder {
  orderId: string;
  lines: { sku: string; quantity: number }[];
  shipTo: { name: string; line1: string; postalCode: string; country: string };
  serviceLevel: "standard" | "same-day";
}

export class OrderService {
  constructor(private readonly messaging: Messaging) {}

  async confirm(order: ShipOrder): Promise<void> {
    // In production, write the order and this message in one transaction (Transactional Outbox).
    await this.messaging.send<ShipOrder>("warehouse.ship-order", "ShipOrder.v1", order);
  }
}

export function startWarehouse(messaging: Messaging, createPickList: (order: ShipOrder) => Promise<void>) {
  const alreadyPicked = new Set<string>(); // durable storage in production
  return messaging.consume<ShipOrder>("warehouse.ship-order", async (message) => {
    if (alreadyPicked.has(message.body.orderId)) return; // duplicates are normal; ignore them
    await createPickList(message.body);
    alreadyPicked.add(message.body.orderId);
  });
}

// The warehouse is offline when orders arrive. Nothing fails; the messages wait.
const messaging = new InMemoryMessaging();
const orders = new OrderService(messaging);
await orders.confirm({
  orderId: "8812",
  lines: [{ sku: "KETTLE-1", quantity: 2 }],
  shipTo: { name: "R. Alvarez", line1: "12 Elm St", postalCode: "02139", country: "US" },
  serviceLevel: "same-day",
});

// Later, the warehouse comes back and catches up.
startWarehouse(messaging, async (order) => console.info(`pick list created for ${order.orderId}`));
```

जो टेस्ट मायने रखता है वह अंतिम कुछ पंक्तियाँ हैं: भेजने वाला सफल होता है जबकि प्राप्तकर्ता बंद है, और प्राप्तकर्ता लौटने पर backlog संसाधित करता है। checkout में कोई retries नहीं, कोई त्रुटि पेज नहीं, और ऑर्डर सर्विस में गोदाम के deployment का कोई ज्ञान नहीं। लागत उपभोक्ता में दिखती है, जिसे डुप्लिकेट अनदेखा करने होंगे, और dead-letter सूची में, जिसकी किसी को निगरानी करनी होगी।

## कब उपयोग करें

- एप्लिकेशन को तब काम करते रहना चाहिए जब उनके एकीकरण भागीदार बंद, धीमे, या deploy हो रहे हों।
- भेजने वाले को तत्काल उत्तर की ज़रूरत नहीं, या वह एक reply संदेश से बाद में एक पा सकता है।
- डेटा को सेकंडों में बहना है, एक फ़ाइल कार्यक्रम की अनुमति से अधिक बार, और इतनी विश्वसनीयता से कि उसे खोना अस्वीकार्य है।
- भार अचानक फटता है और प्राप्तकर्ता को अपनी गति से संसाधित करना चाहिए, [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/) के पीछे का विचार।
- एक बदलाव को कई एप्लिकेशन तक पहुँचना है, और भेजने वाले को यह जानने की ज़रूरत नहीं होनी चाहिए कि वे कौन हैं।
- आपको भेजने वालों को बदले बिना प्राप्तकर्ता जोड़ने, हटाने, या scale करने हैं।

## कब उपयोग न करें

- कॉलर को आगे बढ़ने से पहले वास्तव में एक उत्तर चाहिए, और अंतःक्रिया छोटी है। एक synchronous [रिमोट प्रोसीजर इनवोकेशन](../रिमोट-प्रोसीजर-इनवोकेशन/) सरल है।
- आप एक कार्यक्रम पर बड़े bulk extracts ले जा रहे हैं। [फ़ाइल ट्रांसफ़र](../फ़ाइल-ट्रांसफ़र/) सस्ता और ऑडिट करने में आसान है।
- कई एप्लिकेशन को हर समय एक अकेला, मज़बूती से सुसंगत मान देखना है। messaging आपको [eventual consistency](https://en.wikipedia.org/wiki/Eventual_consistency) देता है।
- पूरा सिस्टम एक प्रक्रिया में एक छोटा एप्लिकेशन है। एक फ़ंक्शन कॉल या एक इन-प्रोसेस इवेंट पर्याप्त है; एक broker बेकार में परिचालन लागत जोड़ता है।
- टीम के पास एक messaging सिस्टम चलाने या उसके लिए भुगतान करने की, और asynchronous प्रवाहों के लिए ज़रूरी idempotency, monitoring, और dead-letter संभाल बनाने की क्षमता नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| भेजने वाले और प्राप्तकर्ता को एक ही समय उपलब्ध होने की ज़रूरत नहीं | तर्क करना कठिन: कोई तत्काल उत्तर नहीं, प्रवाह समय में फैले |
| सिस्टम द्वारा स्वीकार होने के बाद संदेश crashes से बच जाते हैं | डुप्लिकेट और पुनः क्रम सामान्य हैं; प्राप्तकर्ताओं को सामना करना होगा |
| अचानक भार सोखता है और प्राप्तकर्ताओं को स्वतंत्र रूप से scale करने देता है | चलाने, सुरक्षित करने, और निगरानी करने को इन्फ़्रास्ट्रक्चर का एक और हिस्सा |
| भेजने वाले प्राप्तकर्ताओं के स्थान या गिनती नहीं जानते | end-to-end tracing और debugging को अतिरिक्त टूलिंग चाहिए |
| एक-से-एक और एक-से-कई संचार सपोर्ट करता है | एप्लिकेशन के बीच eventual consistency |
| छोटे संदेश मिलीसेकंड में डेटा ले जाते हैं | विफल संदेश चुपचाप जमा होते हैं जब तक कोई उन्हें न देखे |

केंद्रीय तनाव decoupling और तात्कालिकता के बीच है। Messaging इस आवश्यकता को हटाता है कि दोनों पक्ष एक साथ चालू हों और एक-दूसरे के स्थान का ज्ञान हटाता है, और बदले में भेजने वाला अभी, यह जानना छोड़ देता है कि क्या हुआ। कैटलॉग के अधिकांश दूसरे पैटर्न उस सौदे को प्रबंधित करने के लिए मौजूद हैं: [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/) और [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/) उत्तर वापस लाते हैं, [गारंटीड डिलीवरी](../गारंटीड-डिलीवरी/) और [डेड लेटर चैनल](../डेड-लेटर-चैनल/) वह संभालते हैं जो नहीं पहुँचता, और [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) वह संभालता है जो दो बार पहुँचता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **कम-से-कम-एक-बार डिलीवरी मानें।** अधिकांश brokers एक crash या एक छूटी स्वीकृति के बाद फिर से पहुँचाते हैं। हर handler को [idempotent](https://en.wikipedia.org/wiki/Idempotence) बनाएँ, एक बिज़नेस आइडेंटिफ़ायर या संदेश आइडेंटिफ़ायर से keyed।
- **प्रसंस्करण के बाद स्वीकार करें, पहले नहीं।** प्राप्ति पर स्वीकार करना handler के crash होने पर संदेश खो देता है।
- **अपने डेटाबेस के साथ विश्वसनीय रूप से भेजें।** एक डेटाबेस में और फिर एक broker में लिखना एक को पूरा और दूसरे को अधूरा छोड़ सकता है। एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) उपयोग करें ताकि संदेश स्टेट बदलाव वाले उसी ट्रांज़ैक्शन में संग्रहीत हो।
- **retries सीमित करें।** कुछ बार पुनःप्रयास करें, फिर संदेश को एक dead-letter चैनल पर ले जाएँ और सचेत करें। अंतहीन रूप से पुनःप्रयास किया एक विषैला संदेश उसके पीछे सब कुछ रोक देता है।
- **broker को एक port के पीछे छिपाएँ।** broker क्लाइंट कोड को adapters में रखें, ऊपर के `Messaging` इंटरफ़ेस की तरह, ताकि एप्लिकेशन कोड टेस्ट योग्य और पोर्टेबल रहे।
- **संदेश फ़ॉर्मेट का वर्ज़न रखें।** हर संदेश में एक टाइप और वर्ज़न रखें और rollouts के दौरान पुराने वर्ज़न स्वीकार करें।
- **hops के पार ट्रेस करें।** headers में correlation और trace आइडेंटिफ़ायर फैलाएँ ताकि आप एक ऑर्डर को हर सर्विस से होकर अनुसरण कर सकें।
- **backlog मापें।** कतार की गहराई और सबसे पुराने संदेश की आयु एक messaging एकीकरण के सबसे उपयोगी स्वास्थ्य संकेत हैं।

## ज्ञात उपयोग

- बैंकिंग और भुगतान सिस्टम दशकों से mainframe और distributed एप्लिकेशन के बीच ट्रांज़ैक्शन ले जाने के लिए IBM MQ (पहले MQSeries) पर निर्भर रहे हैं।
- Java Message Service API और Advanced Message Queuing Protocol (AMQP) ने क्रमशः Java के लिए और तार-स्तरीय अंतरसंचालनीयता के लिए messaging का मानकीकरण किया।
- क्लाउड प्रदाता प्रबंधित संदेश सेवाएँ देते हैं; इनके उदाहरण हैं Amazon SQS और SNS, Azure Service Bus, और Google Cloud Pub/Sub।
- Apache Kafka सर्विस और डेटा पाइपलाइनों के बीच messaging के लिए एक टिकाऊ, फिर से चलाने योग्य लॉग के रूप में व्यापक रूप से उपयोग होता है।
- Spring Cloud Stream, MassTransit, और NServiceBus जैसे microservice फ़्रेमवर्क इन brokers पर एप्लिकेशन-स्तरीय abstractions देते हैं।

## संबंधित पैटर्न

- [मैसेज चैनल](../मैसेज-चैनल/): वह तार्किक पाइप जिससे संदेश यात्रा करते हैं।
- [मैसेज](../मैसेज/): डेटा की वह इकाई जिसे messaging स्थानांतरित करता है।
- [मैसेज एंडपॉइंट](../मैसेज-एंडपॉइंट/): वह कोड जो एक एप्लिकेशन को messaging सिस्टम से जोड़ता है।
- [मैसेज ब्रोकर](../मैसेज-ब्रोकर/): एक hub जो कई एप्लिकेशन के बीच संदेश route करता है, एक messaging समाधान को व्यवस्थित करने का एक तरीका।
- [रिमोट प्रोसीजर इनवोकेशन](../रिमोट-प्रोसीजर-इनवोकेशन/): synchronous विकल्प, जब एक तत्काल उत्तर ज़रूरी हो तब सरल।
- [फ़ाइल ट्रांसफ़र](../फ़ाइल-ट्रांसफ़र/): batch विकल्प, समान decoupling लेकिन बहुत अधिक latency के साथ।
- [साझा डेटाबेस](../साझा-डेटाबेस/): वह विकल्प जो डेटा को ले जाने के बजाय उसकी एक कॉपी साझा करता है।
- [इवेंट-ड्रिवन आर्किटेक्चर](../इवेंट-ड्रिवन-आर्किटेक्चर/): एक आर्किटेक्चरल शैली जो आमतौर पर messaging पर चलती है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Messaging”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Messaging.html>
- Chris Richardson, “Pattern: Messaging”, microservices.io। <https://microservices.io/patterns/communication-style/messaging.html>
- Gregor Hohpe, “Your Coffee Shop Doesn't Use Two-Phase Commit”, *IEEE Software*, 2005। <https://www.enterpriseintegrationpatterns.com/docs/IEEE_Software_Design_2PC.pdf>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। stream processing पर अध्याय में message brokers और लॉग-आधारित messaging कवर करती है। <https://dataintensive.net/>
- Microsoft, “Asynchronous messaging options”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/messaging>
- Martin Fowler, “What do you mean by 'Event-Driven'?”, martinfowler.com, 2017। <https://martinfowler.com/articles/201701-event-driven.html>
- RabbitMQ दस्तावेज़ीकरण, “AMQP 0-9-1 Model Explained”। <https://www.rabbitmq.com/tutorials/amqp-concepts>
- Wikipedia, “Message-oriented middleware”। <https://en.wikipedia.org/wiki/Message-oriented_middleware>
