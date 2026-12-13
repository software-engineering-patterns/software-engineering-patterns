---
title: सीक्वेंशियल कॉन्वॉय
slug: सीक्वेंशियल-कॉन्वॉय
category: cloud
kind: pattern
summary: संबंधित संदेशों को सख़्ती से क्रम में, प्रति समूह एक बार में एक, संसाधित करें, जबकि अलग समूह समानांतर में संसाधित होते हैं।
aliases:
  - क्रमिक काफ़िला
  - सीक्वेंशियल कॉनवॉय
  - संदेश सत्र
  - क्रमबद्ध संदेश समूह
  - Sequential Convoy
  - Message Sessions
  - Ordered Message Groups
tags:
  - messaging
  - ordering
  - concurrency
  - scalability
related:
  - प्रतिस्पर्धी-कंज़्यूमर
  - रीसीक्वेंसर
  - मैसेज-सीक्वेंस
  - सिंगुलर-अपडेट-क्यू
  - आइडेम्पोटेंट-रिसीवर
  - प्रायोरिटी-क्यू
  - शार्डिंग
  - डेड-लेटर-चैनल
---
# सीक्वेंशियल कॉन्वॉय

## सारांश

एक क्रमिक काफ़िला संबंधित संदेशों को एक key से समूहित करता है, जैसे एक order ID, और गारंटी देता है कि हर समूह में संदेश एक बार में एक, उसी क्रम में संभाले जाते हैं जिसमें वे भेजे गए थे। अलग समूह स्वतंत्र हैं, इसलिए कई उपभोक्ता एक ही समूह के दो संदेशों को कभी एक साथ संसाधित किए बिना समानांतर में काम कर सकते हैं। आपको वहाँ क्रम मिलता है जहाँ यह मायने रखता है और बाक़ी हर जगह scale।

## अन्य नाम

संदेश सत्र (message sessions, एज़्योर सर्विस बस), संदेश समूह (message groups, अमेज़न SQS FIFO और अपाचे ActiveMQ), और क्रम keys (ordering keys, गूगल क्लाउड Pub/Sub)। “sequential convoy” नाम माइक्रोसॉफ़्ट BizTalk Server से आता है, जहाँ एक काफ़िला संबंधित संदेशों का एक समूह है जिसे एक ही orchestration instance पर route करना होगा।

## उद्देश्य

संदेशों के हर तार्किक समूह के भीतर [first in, first out (FIFO)](https://en.wikipedia.org/wiki/FIFO_(computing_and_electronics)) क्रम बनाए रखें जबकि सिस्टम को समूहों के पार क्षैतिज रूप से scalable रखें।

## समस्या

एक ऑर्डर-प्रबंधन सिस्टम storefront से इवेंट की एक धारा प्राप्त करता है: एक ऑर्डर बनाया जाता है, एक line जोड़ी जाती है, एक line की मात्रा बदली जाती है, एक छूट लागू होती है, और ऑर्डर जमा होता है। हर इवेंट ऑर्डर की स्थिति संशोधित करता है, और हर एक केवल अपने से पहले वालों के बाद अर्थपूर्ण है। “line 3 की मात्रा बदलें” को “line 3 जोड़ें” से पहले लागू करना विफल होता है; “submit” को “छूट लागू करें” से पहले लागू करना ग्राहक से ग़लत राशि लेता है।

हज़ारों ऑर्डरों के इवेंट एक कतार पर आपस में गुँथे आते हैं। एक अकेले उपभोक्ता के साथ, क्रम मामूली रूप से सही है, लेकिन एक उपभोक्ता लगभग 200 इवेंट प्रति सेकंड संभालता है और Black Friday 3,000 लाता है। [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) के साथ, throughput scale होता है, लेकिन दो workers एक ही ऑर्डर के लगातार इवेंट खींचकर उन्हें एक साथ संसाधित कर सकते हैं, या दूसरा पहले समाप्त हो सकता है। टीम ने हर इवेंट में एक वर्ज़न संख्या जोड़ने और उपभोक्ताओं से जल्दी आने वाले इवेंट अस्वीकार करवाने की कोशिश की, जिसने केवल क्रम bugs को पुनःप्रयासों के एक तूफ़ान में बदल दिया।

हर ऑर्डर पर वैश्विक क्रम अनावश्यक है। ऑर्डर 1001 को ऑर्डर 1002 की परवाह नहीं। सिस्टम को प्रति ऑर्डर क्रम चाहिए, ऑर्डरों के पार उतने समानांतरवाद के साथ जितना hardware अनुमति दे।

## संदर्भ और प्रभावी कारक

- **क्रम आमतौर पर केवल एक समूह के भीतर मायने रखता है।** एक खाते, एक device, एक ऑर्डर, या एक document का अपना इतिहास है; असंबंधित entities का नहीं।
- **throughput को समानांतरवाद चाहिए।** एक अकेला उपभोक्ता चरम भार के साथ नहीं चल सकता।
- **समानांतर उपभोक्ता क्रम तोड़ते हैं।** समन्वय के बिना, प्रतिस्पर्धी उपभोक्ता एक ही entity के संदेशों का क्रम बदलते हैं।
- **प्रति-समूह throughput सीमित है।** क्रमिक processing का मतलब है एक समूह केवल एक बार में एक संदेश जितना तेज़ जा सकता है।
- **एक ख़राब संदेश अपने समूह को रोक सकता है।** अगर एक संदेश लगातार विफल होता है, तो उस समूह में उसके पीछे सब कुछ प्रतीक्षा करता है; यह [head-of-line blocking](https://en.wikipedia.org/wiki/Head-of-line_blocking) है।
- **समूह आकार असमान हैं।** कुछ बहुत व्यस्त समूह एक उपभोक्ता पर हावी हो सकते हैं जबकि दूसरे निष्क्रिय बैठे हैं।

## समाधान

हर संदेश को एक श्रेणी key दें जो उसके समूह की पहचान करे, और सुनिश्चित करें कि किसी भी क्षण अधिकतम एक उपभोक्ता हर समूह को संसाधित करने का अधिकार रखे। एक समूह के भीतर, उपभोक्ता संदेशों को सख़्ती से आगमन क्रम में संभालता है और वर्तमान समाप्त होने तक अगला संदेश नहीं लेता। समूहों के पार, उपभोक्ता समानांतर में काम करते हैं।

इसे लागू करने के दो सामान्य तरीक़े हैं:

- **Broker-प्रबंधित समूह (sessions)।** broker स्वयं समूहों को ट्रैक करता है। एक उपभोक्ता “अगला उपलब्ध समूह” माँगता है, उस पर एक अनन्य, समय-सीमित lock प्राप्त करता है, और उस समूह के संदेश क्रम में पढ़ता है। जब समूह निष्क्रिय होता है या उपभोक्ता उसे छोड़ता है, तो दूसरा उपभोक्ता उसे ले सकता है। Azure Service Bus sessions, Amazon SQS FIFO message groups, और Google Cloud Pub/Sub ordering keys इसी तरह काम करते हैं।
- **Partition-आधारित असाइनमेंट।** उत्पादक key को partitions की एक निश्चित संख्या में से एक पर hash करता है, हर partition एक क्रमबद्ध log है, और हर partition एक समय में ठीक एक उपभोक्ता को सौंपा जाता है। Apache Kafka और Azure Event Hubs इसी तरह काम करते हैं। क्रम प्रति partition बना रहता है, और इसलिए प्रति key, लेकिन उसी partition पर hash होने वाली असंबंधित keys भी एक-दूसरे की प्रतीक्षा करती हैं।

प्रतिभागी हैं:

- **उत्पादक**: हर संदेश पर श्रेणी key सेट करता है, उदाहरण के लिए order ID।
- **Broker या partitioned log**: हर समूह के भीतर क्रम बनाए रखता है और एक समय में एक उपभोक्ता को अनन्य पहुँच देता है।
- **उपभोक्ता**: एक समूह प्राप्त करता है, उसके संदेश एक-एक करके संसाधित करता है, हर एक का निपटारा करता है (complete या fail), और lock नवीनीकृत करता है या छोड़ता है।
- **ज़हरीला संदेश संचालन**: तय करता है कि लगातार विफल होने वाले संदेश का क्या होता है, क्योंकि वह अपने बाक़ी समूह को रोकता है।

## संरचना

```mermaid
flowchart LR
    P[Storefront] -->|key = orderId| Q[[Queue with groups]]
    Q -->|group 1001: lock| C1[Consumer 1]
    Q -->|group 1002: lock| C2[Consumer 2]
    Q -->|group 1003: lock| C2
    Q -->|group 1004: lock| C3[Consumer 3]
    C1 -->|in order| S[(Order state)]
    C2 -->|in order| S
    C3 -->|in order| S
```

कई ऑर्डरों के संदेश एक कतार में गुँथे हैं। broker हर समूह को एक समय में एक अकेले उपभोक्ता को सौंपता है। उपभोक्ता 2 दो समूह रखता है और हर एक को क्रम से संसाधित करता है, संभवतः उनके बीच बारी-बारी से, जबकि उपभोक्ता 1 और 3 दूसरे समूहों पर समानांतर में काम करते हैं। अगर उपभोक्ता 1 crash होता है, तो समूह 1001 पर उसका lock समाप्त होता है और दूसरा उपभोक्ता उस समूह को पहले अनिपटाए संदेश से फिर शुरू करता है।

## उदाहरण

यह TypeScript worker एक session-शैली broker interface के ज़रिए ऑर्डर इवेंट संसाधित करता है, उसी तरह जैसा Service Bus और दूसरे brokers उजागर करते हैं। हर worker कई sessions को समवर्ती रूप से संभालता है, लेकिन कभी प्रति session एक समय में एक से अधिक संदेश नहीं।

```typescript
type OrderEvent =
  | { type: "OrderCreated"; orderId: string; customerId: string }
  | { type: "LineAdded"; orderId: string; lineId: string; sku: string; quantity: number; unitPriceCents: number }
  | { type: "QuantityChanged"; orderId: string; lineId: string; quantity: number }
  | { type: "DiscountApplied"; orderId: string; percent: number }
  | { type: "OrderSubmitted"; orderId: string };

interface SessionMessage<T> { messageId: string; sequenceNumber: bigint; deliveryCount: number; body: T }

interface SessionReceiver<T> {
  readonly sessionId: string;
  receive(maxWaitMs: number): Promise<SessionMessage<T> | undefined>; // next message in this session, in order
  complete(message: SessionMessage<T>): Promise<void>;
  abandon(message: SessionMessage<T>): Promise<void>;       // stays at the head of the session
  deadLetter(message: SessionMessage<T>, reason: string): Promise<void>;
  close(): Promise<void>;                                   // releases the session lock
}

interface SessionBroker<T> {
  acceptNextSession(maxWaitMs: number): Promise<SessionReceiver<T> | undefined>;
  send(sessionId: string, body: T): Promise<void>;
}

export class ConvoyWorker {
  constructor(
    private readonly broker: SessionBroker<OrderEvent>,
    private readonly handle: (event: OrderEvent) => Promise<void>,
    private readonly maxConcurrentSessions = 8,
    private readonly maxDeliveries = 5,
  ) {}

  async run(signal: AbortSignal): Promise<void> {
    const loops = Array.from({ length: this.maxConcurrentSessions }, () => this.sessionLoop(signal));
    await Promise.all(loops);
  }

  private async sessionLoop(signal: AbortSignal): Promise<void> {
    while (!signal.aborted) {
      const session = await this.broker.acceptNextSession(5_000);
      if (!session) continue; // no idle sessions with messages right now
      try {
        await this.drain(session, signal);
      } finally {
        await session.close();
      }
    }
  }

  private async drain(session: SessionReceiver<OrderEvent>, signal: AbortSignal): Promise<void> {
    while (!signal.aborted) {
      const message = await session.receive(1_000);
      if (!message) return; // session idle: release it so others can be served

      try {
        await this.handle(message.body); // strictly one at a time within this session
        await session.complete(message);
      } catch (error) {
        if (message.deliveryCount >= this.maxDeliveries) {
          // Park the poison message so the rest of this order can move on.
          await session.deadLetter(message, String(error));
          continue;
        }
        await session.abandon(message);
        return; // back off: release the session and let the lock time pass
      }
    }
  }
}
```

उत्पादकों को केवल key सेट करनी है। handler मान सकता है कि एक ऑर्डर के इवेंट क्रम में आते हैं, जो इसे सरल रखता है:

```typescript
interface OrderState { customerId: string; lines: Map<string, { quantity: number; unitPriceCents: number }>; discountPercent: number; submitted: boolean }

declare const orders: { load(id: string): Promise<OrderState | undefined>; save(id: string, s: OrderState): Promise<void> };
declare const broker: SessionBroker<OrderEvent>;
declare function chargeCustomer(customerId: string, cents: number, idempotencyKey: string): Promise<void>;

export async function publish(event: OrderEvent): Promise<void> {
  await broker.send(event.orderId, event); // the order ID is the convoy key
}

async function applyOrderEvent(event: OrderEvent): Promise<void> {
  if (event.type === "OrderCreated") {
    await orders.save(event.orderId, { customerId: event.customerId, lines: new Map(), discountPercent: 0, submitted: false });
    return;
  }
  const order = await orders.load(event.orderId);
  if (!order) throw new Error(`Order ${event.orderId} not found`); // cannot happen if order is preserved

  switch (event.type) {
    case "LineAdded":
      order.lines.set(event.lineId, { quantity: event.quantity, unitPriceCents: event.unitPriceCents });
      break;
    case "QuantityChanged": {
      const line = order.lines.get(event.lineId);
      if (!line) throw new Error(`Line ${event.lineId} missing on order ${event.orderId}`);
      line.quantity = event.quantity;
      break;
    }
    case "DiscountApplied":
      order.discountPercent = event.percent;
      break;
    case "OrderSubmitted": {
      if (order.submitted) return; // redelivery after a crash: already done
      const subtotal = [...order.lines.values()].reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
      const total = Math.round(subtotal * (1 - order.discountPercent / 100));
      await chargeCustomer(order.customerId, total, `submit:${event.orderId}`);
      order.submitted = true;
      break;
    }
  }
  await orders.save(event.orderId, order);
}

const worker = new ConvoyWorker(broker, applyOrderEvent, 16);
const controller = new AbortController();
void worker.run(controller.signal);
```

ध्यान दें कि handler में क्या नहीं है: कोई वर्ज़न जाँच नहीं, कोई “इवेंट बहुत जल्दी आया” पुनःप्रयास नहीं, ऑर्डर रिकॉर्ड के चारों ओर कोई locking नहीं। काफ़िला उसे हर ऑर्डर तक अनन्य, क्रमबद्ध पहुँच देता है। इसे फिर भी idempotent होना चाहिए, क्योंकि एक संदेश संभालने और उसे complete करने के बीच एक crash फिर से वितरण पैदा करता है, इसीलिए शुल्क एक idempotency key ढोता है और submit चरण `submitted` flag जाँचता है।

## कब उपयोग करें

- संदेश एक entity में बदलावों का वर्णन करते हैं, और उन्हें क्रम से बाहर लागू करना उस entity की स्थिति को दूषित करता है।
- क्रम हर entity या समूह के भीतर मायने रखता है, लेकिन समूहों के पार नहीं।
- आपको एक अकेले उपभोक्ता से अधिक throughput चाहिए, और किसी भी समय कई सक्रिय समूह हैं।
- आपका broker sessions, message groups, ordering keys, या keyed partitions का समर्थन करता है।
- आप messaging परत को अनन्य पहुँच देने देकर हर entity पर वितरित locks से बचना चाहते हैं।

## कब उपयोग न करें

- संदेश स्वतंत्र हैं और किसी भी क्रम में संसाधित हो सकते हैं। सादे [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) कम तंत्र के साथ अधिक throughput देते हैं।
- आपको सभी संदेशों पर पूर्ण क्रम चाहिए। उसके लिए एक अकेला क्रमिक उपभोक्ता चाहिए, जैसे एक [सिंगुलर अपडेट क्यू](../सिंगुलर-अपडेट-क्यू/), और उसकी throughput सीमा स्वीकार करना।
- संदेश स्वयं उत्पादकों से क्रम से बाहर आते हैं। broker केवल वही क्रम बनाए रख सकता है जो उसे मिला; पहले क्रम बहाल करने के लिए एक [रीसीक्वेंसर](../रीसीक्वेंसर/) उपयोग करें।
- कुछ keys अधिकांश ट्रैफ़िक ढोती हैं। एक अकेला गर्म समूह एक-बार-में-एक throughput तक सीमित है, और कितने भी उपभोक्ता मदद नहीं करेंगे।
- तत्काल संदेशों को नियमित से आगे निकलना होगा। वह एक [प्रायोरिटी क्यू](../प्रायोरिटी-क्यू/) का काम है, जो डिज़ाइन से क्रम बदलती है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| application-स्तर locks के बिना सही प्रति-समूह क्रम | प्रति समूह throughput एक बार में एक संदेश तक सीमित है |
| उपभोक्ता जोड़कर समूहों के पार scale होता है | एक विफल संदेश अपने समूह के हर बाद के संदेश को रोकता है |
| handlers सरल होते हैं: कोई जल्दी-आगमन या वर्ज़न-टकराव लॉजिक नहीं | गर्म keys पिछड़ने वाले पैदा करती हैं जो latency पर हावी होते हैं |
| broker locks और lock timeouts उपभोक्ता crashes संभालते हैं | broker फ़ीचरों की ज़रूरत है जो हर कतार में नहीं |
| क्षमता योजना के लिए समानांतरवाद की स्पष्ट इकाई | key चुनना एक डिज़ाइन निर्णय है जिसे बाद में बदलना कठिन है |

केंद्रीय तनाव क्रम और throughput के बीच है। key जितनी सूक्ष्म, आपको उतना अधिक समानांतरवाद मिलता है, लेकिन क्रम गारंटी उतनी कमज़ोर: order ID से key करना एक ऑर्डर के भीतर इवेंट को क्रमबद्ध करता है लेकिन एक ही ग्राहक के दो ऑर्डरों के बीच नहीं। key जितनी मोटी, क्रम उतना मज़बूत, और एक अकेले lock के पीछे उतना अधिक ट्रैफ़िक कतार में। सबसे छोटा समूह चुनें जिसके आंतरिक क्रम पर आपका बिज़नेस लॉजिक निर्भर है, सबसे व्यस्त keys मापें, और प्रति-संदेश processing समय छोटा रखें, क्योंकि एक काफ़िले में वह समय सीधे हर समूह की गति सीमा तय करता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **key को अपरिवर्तनीय नियम से चुनें।** पूछें कि कौन से संदेश क्रम बदलने पर स्थिति दूषित करेंगे। वह समूह परिभाषित करता है; उससे बड़ा कुछ भी समानांतरवाद बर्बाद करता है।
- **ज़हरीले संदेशों को स्पष्ट रूप से संभालें।** तय करें कि क्या एक बार-बार विफल होने वाला संदेश dead-lettered होता है ताकि उसका समूह आगे बढ़े, जैसा उदाहरण में, या क्या पूरा समूह रोका जाता है क्योंकि बाद के संदेश उस पर निर्भर हैं। वित्तीय ledgers के लिए, समूह को रोकना आमतौर पर सुरक्षित है। [डेड लेटर चैनल](../डेड-लेटर-चैनल/) देखें।
- **handlers को idempotent रखें।** sessions क्रम और अनन्यता की गारंटी देते हैं, ठीक-एक-बार वितरण की नहीं। एक lock समाप्त हो सकता है जबकि एक धीमा handler अभी चल रहा है, और अगला उपभोक्ता वही संदेश फिर देखेगा। [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) देखें।
- **सबसे धीमे संदेश के लिए locks नवीनीकृत करें या आकार दें।** अगर संचालन session lock अवधि से अधिक हो सकता है, तो lock नवीनीकृत करें वरना broker समूह को बीच उड़ान में किसी और को सौंप देगा।
- **निष्क्रिय समूह छोड़ें।** बिना संदेशों वाला session रखने वाला उपभोक्ता दूसरे समूहों को उस उपभोक्ता के slot से वंचित करता है। उदाहरण एक receive के timeout होते ही लौट आता है।
- **rebalancing के दौरान partition-आधारित काफ़िलों से सावधान रहें।** जब partitions उपभोक्ताओं के बीच जाते हैं, तो प्रगतिरत काम दो बार संसाधित हो सकता है। offsets केवल processing के बाद commit करें।
- **विफलता के तहत क्रम टेस्ट करें।** संभालने और complete करने के बीच crashes डालें, और assert करें कि हर entity की अंतिम स्थिति उसके इवेंट के एक क्रमिक replay से मेल खाती है।

## ज्ञात उपयोग

- एज़्योर सर्विस बस message sessions, जिन्हें Azure Architecture Center इस पैटर्न के संदर्भ कार्यान्वयन के रूप में उपयोग करता है।
- अमेज़न SQS FIFO कतारें, जहाँ एक message group ID साझा करने वाले संदेश क्रम में दिए जाते हैं और एक समय में एक समूह संसाधित होता है।
- गूगल क्लाउड Pub/Sub ordering keys, जो एक ही key वाले संदेशों को उसी क्रम में देती हैं जिसमें वे प्रकाशित हुए।
- अपाचे काफ़्का, जहाँ एक ही key वाले रिकॉर्ड एक ही partition पर जाते हैं और हर partition एक consumer group के एक सदस्य द्वारा उपभोग होता है।
- माइक्रोसॉफ़्ट BizTalk Server sequential convoys, जो संबंधित संदेशों को एक अकेले orchestration instance से सहसंबद्ध करते हैं और उन्हें क्रम में संसाधित करते हैं।

## संबंधित पैटर्न

- [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/): उपभोग को scale करता है लेकिन क्रम छोड़ देता है; क्रमिक काफ़िला उसके ऊपर प्रति समूह क्रम बहाल करता है।
- [रीसीक्वेंसर](../रीसीक्वेंसर/): क्रम से बाहर आए संदेशों का क्रम बदलता है; एक काफ़िला पहले से मौजूद क्रम बनाए रखता है।
- [मैसेज सीक्वेंस](../मैसेज-सीक्वेंस/): एक बड़े तार्किक संदेश के हिस्सों को क्रमांकित करता है; एक काफ़िला एक entity के बारे में अलग संदेशों की धारा को क्रमबद्ध करता है।
- [सिंगुलर अपडेट क्यू](../सिंगुलर-अपडेट-क्यू/): एक thread सभी अपडेट क्रम में लागू करता है; एक काफ़िला वही विचार प्रति समूह लागू है।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): फिर से वितरण को हानिरहित बनाता है, जिसकी क्रमबद्ध processing को अभी भी ज़रूरत है।
- [प्रायोरिटी क्यू](../प्रायोरिटी-क्यू/): तात्कालिकता से क्रम बदलती है, जो एक समूह के अंदर काफ़िला क्रम से टकराता है।
- [शार्डिंग](../शार्डिंग/): डेटा को key से उसी तरह विभाजित करता है जैसे एक काफ़िला संदेशों को, और दोनों अक्सर key साझा करते हैं।
- [डेड लेटर चैनल](../डेड-लेटर-चैनल/): जहाँ ज़हरीले संदेश जाते हैं ताकि उनका समूह जारी रह सके।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Sequential Convoy pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/sequential-convoy>
- Microsoft, “Message sessions”, Azure Service Bus दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-sessions>
- Microsoft, “Sequential Convoys”, BizTalk Server दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/biztalk/core/sequential-convoys>
- Amazon Web Services, “Using the message group ID with Amazon SQS FIFO Queues”, Amazon SQS Developer Guide। <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/using-messagegroupid-property.html>
- Google Cloud, “Order messages”, Pub/Sub दस्तावेज़ीकरण। <https://cloud.google.com/pubsub/docs/ordering>
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। “Competing Consumers” और “Resequencer” देखें। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Resequencer.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017। अध्याय 11 partitioned logs में क्रम पर चर्चा करता है। <https://dataintensive.net/>
- Apache Kafka दस्तावेज़ीकरण। <https://kafka.apache.org/documentation/>
