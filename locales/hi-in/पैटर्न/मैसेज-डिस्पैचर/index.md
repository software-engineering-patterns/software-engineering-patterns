---
title: मैसेज डिस्पैचर
slug: मैसेज-डिस्पैचर
category: enterprise-integration
kind: pattern
summary: एक उपभोक्ता एक चैनल से संदेश प्राप्त करता है और हर एक को एक performer को सौंपता है, ताकि कई performers एक अकेले endpoint के पीछे समन्वय में काम कर सकें।
aliases:
  - मैसेज डिस्पैचर
  - संदेश प्रेषक
  - Message Dispatcher
  - Dispatcher and Performers
tags:
  - messaging
  - concurrency
  - integration
  - eip
related:
  - प्रतिस्पर्धी-कंज़्यूमर
  - इवेंट-ड्रिवन-कंज़्यूमर
  - कंटेंट-आधारित-राउटर
  - सेलेक्टिव-कंज़्यूमर
  - थ्रेड-पूल
  - सर्विस-एक्टिवेटर
  - सीक्वेंशियल-कॉन्वॉय
  - रिएक्टर
---
# मैसेज डिस्पैचर

## सारांश

एक message dispatcher एक चैनल पर एक अकेला उपभोक्ता है जो स्वयं संदेश संसाधित नहीं करता। यह हर संदेश प्राप्त करता है और उसे एक performer को देता है: एक pool से लिया एक worker, या संदेश टाइप से चुना एक handler। क्योंकि एक घटक हर संदेश देखता है, यह performers का उन तरीक़ों से समन्वय कर सकता है जो स्वतंत्र उपभोक्ता नहीं कर सकते, जैसे एक ही ऑर्डर के संदेशों को क्रम में रखना या हर संदेश टाइप को उसका अपना handler देना।

## अन्य नाम

प्रेषक और निष्पादक (Dispatcher and Performers)। फ़्रेमवर्क के अंदर dispatcher अक्सर अदृश्य होता है: एक listener container, एक executor चैनल, या एक “parallel consumer” library।

## उद्देश्य

कई performers को एक चैनल से संदेश समवर्ती रूप से संसाधित करने दें जबकि एक अकेला dispatcher नियंत्रित करे कि हर संदेश किस performer को और कब मिलता है।

## समस्या

एक गोदाम प्रबंधन सिस्टम ऑर्डर इवेंट की एक अकेली stream का उपभोग करता है: `OrderPlaced`, `OrderAmended`, `OrderCanceled`, और `StockReserved`। throughput एक handler thread से आगे बढ़ गया, इसलिए टीम ने queue पर आठ उपभोक्ता प्रक्रियाएँ शुरू करके [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) आज़माए।

throughput बढ़ा, और एक नए प्रकार का बग भी। जब एक ग्राहक ने एक ऑर्डर दिया और दो सेकंड बाद उसे रद्द किया, तो दोनों इवेंट अक्सर अलग उपभोक्ताओं पर पहुँचे। कभी रद्दीकरण पहले संसाधित हुआ, कोई ऑर्डर नहीं मिला, और फेंक दिया गया; फिर placement ने एक ऐसे ऑर्डर के लिए एक pick सूची बनाई जो अब मौजूद नहीं था। pickers ऐसे सामान के लिए गलियारों में चले जो कोई नहीं चाहता था।

टीम ने यह भी पाया कि हर उपभोक्ता ने अपना broker कनेक्शन और डेटाबेस pool खोला, और कि जो “प्रति handler एक इवेंट टाइप” संरचना वे चाहते थे उसके लिए प्रति टाइप एक अलग queue और उपभोक्ता चाहिए होता, जिसे upstream टीम प्रकाशित करने को तैयार नहीं थी।

उन्हें जो चाहिए था वह था अलग ऑर्डर के पार समानांतरता, एक ही ऑर्डर के भीतर सख़्त क्रम, और हर इवेंट टाइप को सही कोड पर route करने के लिए एक जगह, सब कुछ चैनल बदले बिना।

## संदर्भ और प्रभावी कारक

- **Throughput।** प्रसंस्करण समवर्ती होना चाहिए; एक समय में एक handler बहुत धीमा है।
- **प्रति key क्रम।** एक ही entity के संदेश आगमन क्रम में संसाधित होने चाहिए, जबकि असंबंधित entities समानांतर में आगे बढ़ सकती हैं।
- **साझा संसाधन।** broker कनेक्शन, sessions, और caches महँगे हैं या thread-safe नहीं, इसलिए हर worker के पास अपना नहीं हो सकता।
- **विशेष प्रबंधन।** अलग संदेश टाइप को अलग कोड चाहिए, लेकिन वे एक चैनल पर आते हैं।
- **नियंत्रण।** किसी को तय करना होगा कि कितना काम उड़ान में है और कब संदेश लेना बंद करना है।
- **सरलता।** समन्वय लॉजिक को सूक्ष्म रूप से ग़लत करना आसान है, और हर in-process queue संदेशों के प्रतीक्षा करने या खोने की एक और जगह है।

## समाधान

चैनल पर एक dispatcher रखें और उसे performers का एक समूह दें। Hohpe और Woolf समाधान को एक dispatcher के रूप में वर्णित करते हैं “that will consume messages from a channel and distribute them to performers.” dispatcher एकमात्र उपभोक्ता है जिसे broker देखता है। हर संदेश के लिए यह एक performer प्राप्त करता है, या तो एक pool से कोई भी ख़ाली लेकर या संदेश गुणों के आधार पर एक विशेष चुनकर, और संदेश सौंपता है। performers संदेशों को समवर्ती रूप से संसाधित करते हैं, आमतौर पर अपने threads या async कार्यों पर।

यह Competing Consumers से इसमें भिन्न है कि निर्णय कहाँ लिया जाता है। प्रतिस्पर्धी उपभोक्ताओं के साथ, broker तय करता है कि किस उपभोक्ता को एक संदेश मिलता है और उपभोक्ता एक-दूसरे के बारे में कुछ नहीं जानते। एक message dispatcher के साथ, आपका कोड तय करता है, एक प्रक्रिया के अंदर, इसलिए यह ऐसे नियम लागू कर सकता है जिनके बारे में broker नहीं जानता: प्रति-key क्रम, टाइप-आधारित routing, प्राथमिकता, या सभी performers द्वारा साझा एक समवर्तिता सीमा।

यह एक [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/) से भी भिन्न है। एक router संदेशों को दूसरे चैनलों पर भेजता है; एक dispatcher उन्हें बीच में किसी अतिरिक्त चैनल के बिना एक ही प्रक्रिया में objects को सौंपता है। और यह एक [सेलेक्टिव कंज़्यूमर](../सेलेक्टिव-कंज़्यूमर/) से भिन्न है, जहाँ messaging सिस्टम डिलीवरी से पहले संदेश फ़िल्टर करता है; dispatcher सब कुछ प्राप्त करता है और बाद में तय करता है।

प्रतिभागी हैं:

- **Dispatcher**: चैनल से उपभोग करता है, एक performer चुनता है, समवर्तिता सीमाएँ लागू करता है, और performers के ख़त्म होने पर संदेशों को स्वीकृत या अस्वीकृत करता है।
- **Performers**: वे objects जो काम करते हैं। वे एक [थ्रेड पूल](../थ्रेड-पूल/) से समान workers या प्रति संदेश टाइप पंजीकृत विशेष handlers हो सकते हैं।
- **Dispatch नीति**: एक performer चुनने (कोई भी ख़ाली, टाइप से, key से) और काम को क्रमबद्ध करने का नियम।

## संरचना

```mermaid
flowchart LR
    Q[(order-events queue)] --> D{Dispatcher}
    D -->|OrderPlaced| P1[Placement performer]
    D -->|OrderAmended| P2[Amendment performer]
    D -->|OrderCanceled| P3[Cancellation performer]
    D -->|StockReserved| P4[Reservation performer]
```

broker हर संदेश dispatcher को पहुँचाता है। dispatcher एक performer चुनने के लिए संदेश टाइप और एक lane चुनने के लिए ऑर्डर ID देखता है। एक ही lane में संदेश एक के बाद एक चलते हैं; अलग lanes एक वैश्विक सीमा तक समानांतर में चलती हैं। जब एक performer ख़त्म होता है, तो dispatcher broker को संदेश की स्वीकृति देता है।

## उदाहरण

यह dispatcher ऑर्डर इवेंट को टाइप से route करता है, lanes (ऑर्डर ID से keyed promise chains) के ज़रिए प्रति-ऑर्डर क्रम रखता है, और कुल समवर्तिता सीमित करता है। इसकी `dispatch` method केवल तब resolve होती है जब एक slot ख़ाली हो, इसलिए इसे कॉल करने वाला उपभोक्ता performers के व्यस्त होने पर स्वाभाविक रूप से धीमा होता है।

```typescript
interface InboundMessage {
  type: string;
  key: string; // the entity whose messages must stay in order
  body: unknown;
  ack(): Promise<void>;
  reject(requeue: boolean): Promise<void>;
}

type Performer = (body: unknown) => Promise<void>;

export class MessageDispatcher {
  private readonly performers = new Map<string, Performer>();
  private readonly lanes = new Map<string, Promise<void>>();
  private readonly waiting: Array<() => void> = [];
  private active = 0;

  constructor(private readonly maxInFlight: number) {}

  register<T>(type: string, parse: (raw: unknown) => T, perform: (msg: T) => Promise<void>): this {
    this.performers.set(type, (raw) => perform(parse(raw)));
    return this;
  }

  async dispatch(message: InboundMessage): Promise<void> {
    const performer = this.performers.get(message.type);
    if (!performer) {
      await message.reject(false); // unknown type: let the broker dead-letter it
      return;
    }

    await this.acquire();
    const previous = this.lanes.get(message.key) ?? Promise.resolve();
    const current = previous.then(async () => {
      try {
        await performer(message.body);
        await message.ack();
      } catch (error) {
        console.error(`${message.type} for ${message.key} failed`, error);
        await message.reject(false);
      } finally {
        this.release();
      }
    });
    this.lanes.set(message.key, current);
    void current.then(() => {
      if (this.lanes.get(message.key) === current) this.lanes.delete(message.key);
    });
  }

  async drain(): Promise<void> {
    await Promise.all([...this.lanes.values()]);
  }

  private acquire(): Promise<void> {
    if (this.active < this.maxInFlight) {
      this.active++;
      return Promise.resolve();
    }
    return new Promise((resolve) => this.waiting.push(resolve));
  }

  private release(): void {
    const next = this.waiting.shift();
    if (next) next(); // hand the slot straight to the next waiter
    else this.active--;
  }
}

// Usage
interface OrderPlaced { orderId: string; lines: Array<{ sku: string; quantity: number }> }
interface OrderCanceled { orderId: string; reason: string }

declare const pickLists: {
  create(orderId: string, lines: OrderPlaced["lines"]): Promise<void>;
  cancel(orderId: string): Promise<void>;
};
declare function subscribe(queue: string, onMessage: (m: InboundMessage) => Promise<void>): Promise<void>;

const dispatcher = new MessageDispatcher(16)
  .register("OrderPlaced", (raw) => raw as OrderPlaced, (e) => pickLists.create(e.orderId, e.lines))
  .register("OrderCanceled", (raw) => raw as OrderCanceled, (e) => pickLists.cancel(e.orderId));

// The consumer awaits dispatch, so it stops taking messages when all 16 slots are busy.
await subscribe("warehouse.order-events", (message) => dispatcher.dispatch(message));
```

दो डिज़ाइन चुनाव उल्लेखनीय हैं। lanes एक lock के बिना प्रति-ऑर्डर क्रम देती हैं: ऑर्डर 7781 का हर संदेश पिछले पर श्रृंखलित है, इसलिए रद्दीकरण placement से आगे नहीं निकल सकता, जबकि ऑर्डर 7782 स्वतंत्र रूप से आगे बढ़ता है। और slot संदेश के अपनी lane में जुड़ने से पहले प्राप्त किया जाता है, जो memory सीमित रखता है लेकिन इसका मतलब है अपनी lane में एक धीमे पूर्ववर्ती के पीछे प्रतीक्षा करने वाला संदेश एक slot रखता है। कई गर्म keys के साथ, इसके बजाय lane के अंदर slot प्राप्त करने पर विचार करें, memory में असीमित queuing की क़ीमत पर। कोई भी चुनाव मुफ़्त नहीं; वह चुनें जिसका विफलता मोड आप पसंद करते हैं।

## कब उपयोग करें

- आपको समवर्तिता चाहिए, लेकिन कुछ संदेश (एक ही ग्राहक, एक ही ऑर्डर, एक ही खाता) क्रम में संसाधित होने चाहिए।
- एक चैनल कई संदेश टाइप ढोता है और आप चाहते हैं कि अधिक चैनल लाए बिना हर टाइप उसके अपने performer द्वारा संभाला जाए।
- broker कनेक्शन या sessions महँगे या single-threaded हैं, जैसे Jakarta Messaging sessions हैं, इसलिए आप कई workers को डेटा देने वाला एक प्राप्तकर्ता चाहते हैं।
- आप एक प्रक्रिया में सभी संदेश टाइप के पार उड़ान में काम पर एक वैश्विक सीमा चाहते हैं।
- broker प्रतिस्पर्धी उपभोक्ता अच्छे से नहीं कर सकता (उदाहरण के लिए, एक partitioned log जहाँ एक partition एक उपभोक्ता से मैप होता है) और आपको partitions से अधिक समानांतरता चाहिए।

## कब उपयोग न करें

- संदेश स्वतंत्र और अक्रमित हैं। सादे [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) बिना in-process समन्वय कोड के मशीनों के पार scale होते हैं।
- अलग संदेश टाइप अलग deployment, scaling, या स्वामित्व के हक़दार हैं। उन्हें एक [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/) या एक [डेटाटाइप चैनल](../डेटाटाइप-चैनल/) से अलग चैनलों पर route करें।
- broker आपके लिए फ़िल्टर कर सकता है। [सेलेक्टिव कंज़्यूमर](../सेलेक्टिव-कंज़्यूमर/) messaging सिस्टम को routing करने देते हैं, जो केवल फेंकने के लिए संदेश प्राप्त करने से बचाता है।
- आपको प्रति key मशीनों के पार क्रम चाहिए। एक in-process dispatcher केवल एक प्रक्रिया के भीतर क्रमबद्ध करता है; partitions या sessions उपयोग करें, [सीक्वेंशियल कॉन्वॉय](../सीक्वेंशियल-कॉन्वॉय/) देखें।
- आपका listener फ़्रेमवर्क पहले से समवर्तिता और प्रति-key क्रम देता है। उसके ऊपर एक दूसरा dispatcher न बनाएँ।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| keys के पार समानांतरता के साथ प्रति-key क्रम | क्रम केवल एक प्रक्रिया के भीतर रहता है; एक rebalance या restart फिर भी फिर से क्रमबद्ध कर सकता है |
| एक कनेक्शन या session कई performers को डेटा देता है | dispatcher उस प्रक्रिया में throughput का एक अकेला बिंदु है |
| अतिरिक्त चैनलों के बिना टाइप-आधारित routing | संदेश प्रक्रिया memory में प्रतीक्षा करते हैं, broker metrics के लिए अदृश्य |
| एक अकेली समवर्तिता सीमा downstream सिस्टम की रक्षा करती है | स्वीकृति आपकी ज़िम्मेदारी बन जाती है और ग़लत करना आसान है |
| performers सरल और messaging से अनजान रहते हैं | गर्म keys दूसरे काम को भूखा रख सकती हैं अगर प्रतीक्षा करते समय slots रखे जाएँ |

केंद्रीय तनाव समन्वय और सरलता के बीच है। प्रतिस्पर्धी उपभोक्ता आपको मुफ़्त में समानांतरता देते हैं लेकिन इस पर कोई नियंत्रण नहीं कि किसे क्या मिलता है। एक dispatcher आपको वह नियंत्रण देता है, और बदले में आप एक in-process scheduler के मालिक हैं: उसकी queues, उसकी सीमाएँ, उसका स्वीकृति लॉजिक, और उसका shutdown क्रम। यह सार्थक है जब प्रति key क्रम या टाइप-आधारित routing एक वास्तविक आवश्यकता है। जब नहीं, तो broker को dispatching करने दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **performer के परिणाम पर स्वीकृति दें, dispatch पर नहीं।** संदेश सौंपे जाने पर स्वीकृति देना उसे खो देता है अगर performer के ख़त्म होने से पहले प्रक्रिया मर जाए।
- **उड़ान में काम सीमित करें और उसे प्राप्ति के समय लागू करें।** performers के व्यस्त होने पर प्राप्ति पथ को प्रतीक्षा कराएँ, ताकि broker backlog रखे न कि प्रक्रिया memory।
- **स्वीकृति क्रम का ध्यान रखें।** कुछ brokers संचयी रूप से स्वीकृति देते हैं (Kafka एक offset commit करता है, अलग संदेश नहीं)। प्रति-key समानांतरता के साथ, केवल पूरे हुए सबसे कम offset तक commit करें, वरना एक crash अधूरे संदेशों को छोड़ देगा। Confluent का Parallel Consumer जैसी libraries Kafka के लिए यह हिसाब-किताब संभालती हैं।
- **[starvation](https://en.wikipedia.org/wiki/Starvation_(computer_science)) से सावधान रहें।** एक अकेली गर्म key अपनी lane को अनिश्चित काल तक घेर सकती है; lane लंबाई की निगरानी करें और एक प्रति-key सीमा पर विचार करें।
- **shutdown पर ख़ाली करें।** प्राप्त करना बंद करें, lanes के ख़त्म होने की प्रतीक्षा करें, फिर कनेक्शन बंद करें।
- **क्रम को स्पष्ट रूप से टेस्ट करें।** यादृच्छिक performer विलंबों के साथ कुछ keys के आपस में मिले इवेंट डालें, और assert करें कि हर key के इवेंट क्रम में संभाले गए।

## ज्ञात उपयोग

- जकार्ता मैसेजिंग वैकल्पिक application सर्वर सुविधाएँ (`ConnectionConsumer` और `ServerSessionPool`) परिभाषित करता है जिनके ज़रिए एक सर्वर संदेश प्राप्त करता है और उन्हें sessions के एक pool को सौंपता है, message-driven bean pools के पीछे का तंत्र।
- स्प्रिंग इंटीग्रेशन एक `MessageDispatcher` interface के साथ dispatching को स्पष्ट रूप से मॉडल करता है; executor चैनल और load-balancing dispatchers संदेशों को सदस्य handlers को सौंपते हैं।
- कॉन्फ़्लुएंट की Parallel Consumer library एक उपभोक्ता के भीतर Kafka रिकॉर्ड को समवर्ती रूप से संसाधित करती है, key या partition से क्रम और offset ट्रैकिंग के साथ।
- अपाचे कैमल दस्तावेज़ित करता है कि उसके routes और selectors Message Dispatcher पैटर्न को कैसे साकार करते हैं।

## संबंधित पैटर्न

- [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/): broker स्वतंत्र उपभोक्ताओं में संदेश वितरित करता है; dispatcher यह in process करता है।
- [इवेंट-ड्रिवन कंज़्यूमर](../इवेंट-ड्रिवन-कंज़्यूमर/): सामान्य तरीक़ा जिससे dispatcher स्वयं संदेश प्राप्त करता है।
- [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/): in-process performers के बजाय चैनलों पर route करता है।
- [सेलेक्टिव कंज़्यूमर](../सेलेक्टिव-कंज़्यूमर/): इसके बजाय messaging सिस्टम को प्रति उपभोक्ता संदेश चुनने देता है।
- [थ्रेड पूल](../थ्रेड-पूल/): सामान्य performers का विशिष्ट सोर्स।
- [सर्विस एक्टिवेटर](../सर्विस-एक्टिवेटर/): एक performer का एक आम आकार, संदेश को एक सर्विस कॉल में बदलते हुए।
- [सीक्वेंशियल कॉन्वॉय](../सीक्वेंशियल-कॉन्वॉय/): broker स्तर पर प्रति-समूह क्रम।
- [रिएक्टर](../रिएक्टर/): संदेशों के बजाय I/O इवेंट के लिए एक संबंधित demultiplexing पैटर्न।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। अध्याय 10, “Messaging Endpoints”।
- Gregor Hohpe और Bobby Woolf, “Message Dispatcher”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageDispatcher.html>
- Apache Camel दस्तावेज़ीकरण, “Message Dispatcher”। <https://camel.apache.org/components/latest/eips/message-dispatcher.html>
- Spring Integration संदर्भ दस्तावेज़ीकरण, “Message Channel Implementations”। <https://docs.spring.io/spring-integration/reference/channel/implementations.html>
- Confluent, Parallel Consumer for Apache Kafka। <https://github.com/confluentinc/parallel-consumer>
- Jakarta EE, “Jakarta Messaging” विनिर्देश। <https://jakarta.ee/specifications/messaging/>
- Douglas Schmidt, Michael Stal, Hans Rohnert, और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000।
- Brian Goetz और अन्य, *Java Concurrency in Practice*, Addison-Wesley, 2006। अध्याय 6 और 8 task execution और thread pools कवर करते हैं।
- Microsoft, “Sequential Convoy pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/sequential-convoy>
- Wikipedia, “Thread pool”। <https://en.wikipedia.org/wiki/Thread_pool>
