---
title: क्यू-आधारित लोड लेवलिंग
slug: क्यू-आधारित-लोड-लेवलिंग
category: resilience
kind: pattern
summary: काम के उत्पादकों और उसे करने वाली सर्विस के बीच एक टिकाऊ कतार रखें, ताकि उछाल कतार में जमा हों और सर्विस उन्हें एक स्थिर दर से ख़ाली करे जिसे वह बनाए रख सके।
aliases:
  - कतार-आधारित भार समतलन
  - क्यू-बेस्ड लोड लेवलिंग
  - भार समतलन
  - Queue-Based Load Leveling
  - Load Leveling
  - Queue Buffering
tags:
  - messaging
  - scalability
  - availability
  - cloud
related:
  - प्रतिस्पर्धी-कंज़्यूमर
  - थ्रॉटलिंग
  - बैकप्रेशर
  - लोड-शेडिंग
  - प्रायोरिटी-क्यू
  - एसिंक्रोनस-रिक्वेस्ट-रिप्लाई
  - डेड-लेटर-चैनल
  - आइडेम्पोटेंट-रिसीवर
---
# क्यू-आधारित लोड लेवलिंग

## सारांश

कतार-आधारित भार समतलन काम बनाने वाले कोड और उसे करने वाली सर्विस के बीच एक टिकाऊ कतार रखता है। उत्पादक tasks को उनके आने की गति से कतार में डालते हैं; सर्विस उन्हें उस दर से निकालती है जिसे वह संभाल सकती है। ट्रैफ़िक उछाल एक अधिभारित, विफल सर्विस के बजाय एक अस्थायी रूप से लंबी कतार में बदलते हैं।

## अन्य नाम

भार समतलन (load leveling), कतार बफ़रिंग (queue buffering)। माइक्रोसॉफ़्ट एज़्योर आर्किटेक्चर सेंटर की सूची में इस पैटर्न का नाम “Queue-Based Load Leveling” है।

## उद्देश्य

काम आने की दर को उसके प्रोसेस होने की दर से अलग करें, ताकि औसत भार के लिए आकार दी गई एक सर्विस बिना विफल हुए या requests गिराए चरम भार झेल सके।

## समस्या

एक online दुकान हर बार एक ग्राहक के ऑर्डर देने पर एक पुराने enterprise resource planning (ERP) सिस्टम में स्टॉक आरक्षित करती है। ERP का API प्रति सेकंड लगभग 40 आरक्षण संभालता है, उसके बाद उसके response समय चढ़ते हैं और वह त्रुटियाँ लौटाने लगता है। एक सामान्य दिन दुकान प्रति सेकंड 10 भेजती है। एक flash sale के दौरान यह बीस मिनट तक प्रति सेकंड 400 भेजती है।

जब checkout सर्विस ERP को synchronously कॉल करती है, तो flash sale बुरी तरह जाती है। ERP धीमा होता है, checkout requests उस पर प्रतीक्षा करते हैं, checkout का अपना connection pool भरता है, ग्राहक timeouts देखते हैं, और उनमें से कई फिर “Place order” क्लिक करते हैं, भार जोड़ते हुए। ERP पूरी तरह गिर जाता है, और जो ऑर्डर उस तक पहुँचे वे अब एक अज्ञात स्थिति में हैं। प्रति सेकंड 400 के लिए पर्याप्त बड़ा ERP ख़रीदना महीने के बीस मिनटों के औचित्य से कहीं अधिक ख़र्चीला होगा, और ERP विक्रेता शायद इसे देता भी न हो।

ऑर्डरों को स्वयं उसी सेकंड आरक्षित होने की ज़रूरत नहीं जिसमें वे दिए गए। उन्हें विश्वसनीय रूप से स्वीकार और जल्द आरक्षित होना है। “स्वीकार करो” और “करो” के बीच का वह अंतराल ही वह है जिसका यह पैटर्न लाभ उठाता है।

## संदर्भ और प्रभावी कारक

- **माँग उछाल भरी है, क्षमता नहीं।** downstream सर्विसों की अक्सर कठोर सीमाएँ होती हैं: लाइसेंस वाला throughput, connection सीमाएँ, तृतीय-पक्ष कोटा, एक single-threaded पुराना सिस्टम।
- **चरम के लिए अति-प्रावधान महँगा है।** सबसे बुरे पाँच मिनटों के लिए आकार दी क्षमता बाकी महीने निष्क्रिय रहती है, और कुछ सिस्टम बिल्कुल scale नहीं हो सकते।
- **synchronous युग्मन अधिभार फैलाता है।** जब caller प्रतीक्षा करता है, तो callee का धीमापन caller का धीमापन बनता है, और फिर caller के caller का।
- **कुछ काम टाला जा सकता है।** कई tasks (आरक्षण, emails, रिपोर्टें, thumbnails) सेकंडों या मिनटों बाद स्वीकार्य हैं, जब तक वे खोए न जाएँ।
- **कतारें समस्याएँ छिपाती हैं।** हमेशा बढ़ने वाली एक कतार धीमी गति का outage है; आगमन दर को औसतन फिर भी सर्विस दर से नीचे गिरना होगा।
- **asynchrony interface बदलती है।** caller को अब अपने response में परिणाम नहीं मिलता और परिणाम जानने का एक और तरीक़ा चाहिए।

## समाधान

task उत्पादकों और सर्विस के बीच एक [message queue](https://en.wikipedia.org/wiki/Message_queue) लाएँ। उत्पादक हर task का वर्णन करने वाला एक संदेश भेजते हैं और तुरंत लौटते हैं। एक उपभोक्ता एक नियंत्रित दर से संदेश पढ़ता है, आमतौर पर एक निश्चित समवर्तिता या एक request-प्रति-सेकंड बजट से सीमित जो सर्विस की टिकाऊ क्षमता से मेल खाता है, और सर्विस को कॉल करता है। कतार आगमन और प्रोसेसिंग दरों के बीच का अंतर सोखती है।

प्रतिभागी हैं:

- **उत्पादक**: काम स्वीकार करता है, उसे सत्यापित करता है, कतार में एक संदेश लिखता है, और अपने caller को प्राप्ति की पुष्टि करता है (अक्सर HTTP `202 Accepted` और एक स्थिति location के साथ)।
- **कतार**: टिकाऊ भंडारण जो संदेशों को तब तक रखता है जब तक एक उपभोक्ता उन्हें acknowledge न करे। यह at-least-once delivery, एक visibility timeout ताकि एक crash हुए उपभोक्ता का संदेश फिर से दिया जाए, और लगातार विफल होने वाले संदेशों के लिए एक dead-letter गंतव्य देती है।
- **उपभोक्ता**: संदेश खींचता है, सर्विस को कॉल करता है, और सफलता acknowledge करता है। इसकी समवर्तिता समतलन knob है।
- **सर्विस**: संरक्षित किया जा रहा सीमित संसाधन।
- **स्थिति भंडार** (वैकल्पिक): task परिणाम रिकॉर्ड करता है ताकि उत्पादकों के callers परिणामों के लिए poll कर सकें, जैसा [एसिंक्रोनस रिक्वेस्ट-रिप्लाई](../एसिंक्रोनस-रिक्वेस्ट-रिप्लाई/) में।

यह अपने पड़ोसियों से कैसे भिन्न है यह मायने रखता है, क्योंकि वे अक्सर जोड़े जाते हैं:

- [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) एक कतार को *तेज़ी से* ख़ाली करने के लिए उपभोक्ता जोड़ता है। भार समतलन उपभोग को सीमित करता है ताकि वह उसे *सर्विस के सहने से तेज़ नहीं* ख़ाली करे। वही कतार दोनों कर सकती है, सर्विस की सीमा से बँधे एक autoscaler के साथ।
- [थ्रॉटलिंग](../थ्रॉटलिंग/) और [रेट लिमिटिंग](../रेट-लिमिटिंग/) अतिरिक्त requests को सामने के दरवाज़े पर अस्वीकार करते या टालते हैं। भार समतलन उन्हें स्वीकार करता है और काम टालता है।
- [बैकप्रेशर](../बैकप्रेशर/) उत्पादक को धीमा करता है। भार समतलन जानबूझकर ऐसा नहीं करता, कतार की सीमाओं तक।
- [लोड शेडिंग](../लोड-शेडिंग/) अधिभार के तहत काम गिराता है। भार समतलन उसे संग्रहित करता है, और केवल तब गिराता है जब बकाया स्वयं बहुत बड़ा हो जाता है।

## संरचना

```mermaid
flowchart LR
    C1[Checkout instance 1] -->|enqueue| Q[(Reservation queue)]
    C2[Checkout instance 2] -->|enqueue| Q
    C3[Checkout instance 3] -->|enqueue| Q
    Q -->|"at most 4 in flight"| W[Reservation consumer]
    W -->|"~40 req/s"| E[ERP system]
    Q -.->|after 5 failed receives| D[(Dead-letter queue)]
    W -->|outcome| S[(Status store)]
```

Checkout instances प्रति ऑर्डर एक संदेश कतार में डालते हैं, ग्राहक जिस भी दर से उन्हें पैदा करें। उपभोक्ता एक निश्चित संख्या में आरक्षण उड़ान में रखता है, जो ERP पर भार सीमित करता है। flash sale के दौरान कतार बढ़ती है; बाद में उपभोक्ता उसे निपटाता है। बार-बार विफल होने वाले संदेश लाइन रोकने के बजाय निरीक्षण के लिए एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) में जाते हैं।

## उदाहरण

application कोड एक छोटे कतार interface पर निर्भर है। प्रबंधित कतार सर्विसें (Amazon SQS, Azure Queue Storage, Azure Service Bus, Google Cloud Pub/Sub) और brokers (RabbitMQ) सभी इसके लिए ज़रूरी ऑपरेशन देते हैं: भेजना, एक visibility timeout के साथ प्राप्त करना, acknowledge करना, और विलंबित फिर से देना। फिर से देने की सीमा और dead-letter कतार स्वयं कतार पर कॉन्फ़िगर होती हैं।

```typescript
export interface QueueMessage<T> {
  id: string;
  body: T;
  sentAt: number;       // epoch ms, set by the queue
  receiveCount: number; // 1 on first delivery
}

export interface WorkQueue<T> {
  send(body: T): Promise<void>;
  receive(waitMs: number): Promise<QueueMessage<T> | undefined>;
  ack(message: QueueMessage<T>): Promise<void>;
  retryLater(message: QueueMessage<T>, delayMs: number): Promise<void>;
  approximateDepth(): Promise<number>;
}

export interface ReserveStock {
  orderId: string;
  lines: { sku: string; quantity: number }[];
}

type ReservationStatus = "pending" | "reserved" | "rejected" | "expired";

export interface StatusStore {
  set(orderId: string, status: ReservationStatus): Promise<void>;
}
```

उत्पादक पक्ष सत्यापित करता है, एक लंबित स्थिति रिकॉर्ड करता है, और कतार में डालता है। यह नया काम केवल तब अस्वीकार करता है जब बकाया इतना गहरा है कि उसे उचित समय में ख़ाली नहीं किया जा सकता, जो कतार के किनारे पर [लोड शेडिंग](../लोड-शेडिंग/) का एक जानबूझकर, स्पष्ट रूप है।

```typescript
type SubmitResult =
  | { accepted: true; statusUrl: string }
  | { accepted: false; retryAfterSeconds: number };

export class ReservationIntake {
  constructor(
    private readonly queue: WorkQueue<ReserveStock>,
    private readonly statuses: StatusStore,
    private readonly maxBacklog: number,
  ) {}

  async submit(command: ReserveStock): Promise<SubmitResult> {
    if (command.lines.length === 0) throw new Error("order has no lines");
    if ((await this.queue.approximateDepth()) >= this.maxBacklog) {
      return { accepted: false, retryAfterSeconds: 30 };
    }
    await this.statuses.set(command.orderId, "pending");
    await this.queue.send(command);
    return { accepted: true, statusUrl: `/orders/${command.orderId}/reservation` };
  }
}
```

उपभोक्ता एक निश्चित संख्या में loops चलाता है। वह संख्या, आगमन दर नहीं, तय करती है कि ERP पर कितना ज़ोर पड़ता है। बिज़नेस समय-सीमा से पुराने संदेश प्रोसेस होने के बजाय समाप्त किए जाते हैं, ताकि एक विशाल बकाया घंटों बाद बासी आरक्षण पैदा न करे।

```typescript
export class TransientError extends Error {}

export interface LevelingConsumerOptions {
  concurrency: number; // the leveling knob: matches what the service sustains
  maxAgeMs: number;    // work older than this is no longer useful
  pollWaitMs: number;
}

export class LevelingConsumer<T> {
  constructor(
    private readonly queue: WorkQueue<T>,
    private readonly handle: (body: T) => Promise<void>,
    private readonly onExpired: (body: T) => Promise<void>,
    private readonly options: LevelingConsumerOptions,
  ) {}

  async run(signal: AbortSignal): Promise<void> {
    const loops = Array.from({ length: this.options.concurrency }, () => this.loop(signal));
    await Promise.all(loops);
  }

  private async loop(signal: AbortSignal): Promise<void> {
    while (!signal.aborted) {
      const message = await this.queue.receive(this.options.pollWaitMs);
      if (!message) continue;

      if (Date.now() - message.sentAt > this.options.maxAgeMs) {
        await this.onExpired(message.body);
        await this.queue.ack(message);
        continue;
      }

      try {
        await this.handle(message.body);
        await this.queue.ack(message);
      } catch (error) {
        if (error instanceof TransientError) {
          const delayMs = Math.min(1_000 * 2 ** message.receiveCount, 60_000);
          await this.queue.retryLater(message, delayMs);
        }
        // Other errors: do not ack. The visibility timeout redelivers the message,
        // and the queue moves it to the dead-letter queue after maxReceiveCount.
        console.error(`reservation ${message.id} failed (attempt ${message.receiveCount})`, error);
      }
    }
  }
}
```

इसे जोड़ना: checkout intake को कॉल करता है, और एक अलग परिनियोजन उपभोक्ता को एक ऐसी समवर्तिता के साथ चलाता है जो ERP को लगभग उसकी टिकाऊ दर पर रखती है। चूँकि संदेश एक से अधिक बार दिए जा सकते हैं, ERP कॉल ऑर्डर ID को एक idempotency key के रूप में उपयोग करती है।

```typescript
interface ErpClient {
  reserve(orderId: string, lines: ReserveStock["lines"], idempotencyKey: string): Promise<"ok" | "insufficient-stock">;
}
declare const reservationQueue: WorkQueue<ReserveStock>;
declare const statusStore: StatusStore;
declare const erp: ErpClient;

// In the checkout service:
const intake = new ReservationIntake(reservationQueue, statusStore, 600_000);

export async function placeOrder(orderId: string, lines: ReserveStock["lines"]) {
  return intake.submit({ orderId, lines });
}

// In the reservation worker deployment:
const consumer = new LevelingConsumer<ReserveStock>(
  reservationQueue,
  async ({ orderId, lines }) => {
    const result = await erp.reserve(orderId, lines, orderId);
    await statusStore.set(orderId, result === "ok" ? "reserved" : "rejected");
  },
  async ({ orderId }) => statusStore.set(orderId, "expired"),
  { concurrency: 4, maxAgeMs: 6 * 60 * 60 * 1_000, pollWaitMs: 20_000 },
);

const shutdown = new AbortController();
process.once("SIGTERM", () => shutdown.abort());
await consumer.run(shutdown.signal);
```

हर ERP कॉल लगभग 100 मिलीसेकंड लेने के साथ, चार loops प्रति सेकंड लगभग 40 requests बहते रखते हैं। flash sale के 480,000 ऑर्डर बीस मिनट में आते हैं और तीन घंटे से थोड़ा अधिक में ख़ाली होते हैं, पूरे समय ERP एक स्थिर, स्वस्थ भार पर। बकाया लगभग 430,000 संदेशों पर चरम पर पहुँचता है, 600,000 की intake सीमा से नीचे, और कोई ऑर्डर छह-घंटे की समाप्ति के पास नहीं पहुँचता। अगर वह विलंब बिज़नेस को अस्वीकार्य है, तो पैटर्न ने आपको कुछ मूल्यवान बताया है: आपको अधिक ERP क्षमता चाहिए, एक चतुर एकीकरण नहीं।

## कब उपयोग करें

- एक downstream सर्विस की एक कठोर या महँगी क्षमता सीमा है, और आने वाला भार उछाल भरा है।
- काम asynchronously पूरा हो सकता है: caller को जानना है कि वह स्वीकार हुआ, यह नहीं कि वह पूरा हुआ।
- एक task खोना अस्वीकार्य है, इसलिए अतिरिक्त भार गिराना एक विकल्प नहीं।
- आप एक सर्विस को औसत भार के लिए आकार देना और चरम को भंडारण में सस्ते में सोखना चाहते हैं।
- उत्पादक और सर्विस स्वतंत्र रूप से विकसित, तैनात, या विफल होते हैं, और आप चाहते हैं कि दूसरे के कुछ देर बंद रहने पर एक काम करता रहे।

## कब उपयोग न करें

- caller को परिणाम synchronously और जल्दी चाहिए, जैसे एक क़ीमत उद्धरण या एक प्राधिकरण निर्णय। एक कतार बिना मदद के latency और जटिलता जोड़ती है।
- आगमन दर औसतन सर्विस दर से अधिक है, केवल चरम पर नहीं। कतार असीमित बढ़ेगी; आपको अधिक क्षमता, [थ्रॉटलिंग](../थ्रॉटलिंग/), या [लोड शेडिंग](../लोड-शेडिंग/) चाहिए।
- काम जल्दी अपना मूल्य खोता है (live location अपडेट, वास्तविक-समय bids)। बासी tasks का बकाया ख़ाली करना बर्बाद प्रयास है; इसके बजाय गिराएँ या विलय करें।
- सभी tasks में सख़्त वैश्विक क्रम ज़रूरी है और इसलिए उपभोक्ता single-threaded होना चाहिए। समतलन फिर भी काम करता है, लेकिन ईमानदार रहें कि throughput एक पर सीमित है।
- सिस्टम छोटा है और भार सपाट है। एक [टाइमआउट](../टाइमआउट/) और [रीट्राई](../रीट्राई/) के साथ एक सीधी कॉल सरल है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सीमित सर्विसों को उछालों से बचाता है और उनका भार स्थिर रखता है | latency जोड़ता है: चरम के दौरान tasks लाइन में प्रतीक्षा करते हैं |
| क्षमता को चरम के बजाय औसत भार के लिए आकार दें | interface को asynchronous में बदलता है; callers को स्थिति polling या सूचनाएँ चाहिए |
| सर्विस के धीमे या बंद रहने पर उत्पादक उत्तरदायी और उपलब्ध रहते हैं | idempotent प्रोसेसिंग चाहिए क्योंकि delivery at least once है |
| टिकाऊ कतार का मतलब है स्वीकृत काम खोया नहीं जाता | संचालित, निगरानी, और भुगतान करने को एक और component |
| उत्पादकों और उपभोक्ताओं की तैनाती और विफलता को अलग करता है | एक बढ़ता बकाया एक outage को तब तक छिपा सकता है जब तक परिणाम घंटों देर से न हों |

केंद्रीय तनाव भार सोखने और अधिभार छिपाने के बीच है। एक कतार एक सर्विस को बाहर से स्वस्थ दिखाती है भले ही वह निराशाजनक रूप से पीछे छूट रही हो। [Little's law](https://en.wikipedia.org/wiki/Little%27s_law) ईमानदार दृश्य देता है: औसत प्रतीक्षा बकाया को throughput से भाग देने के बराबर है। केवल कतार गहराई नहीं, सबसे पुराने संदेश की आयु की निगरानी करें, और पहले से तय करें कि काम कितना पुराना हो सकता है उससे पहले कि आप उसे समाप्त करें या और स्वीकार करना बंद करें। एक कतार चरम के लिए एक buffer है, क्षमता का विकल्प नहीं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **संदेश आयु पर alert करें।** गहराई बताती है कि कितना काम प्रतीक्षा कर रहा है; सबसे पुराने संदेश की आयु बताती है कि आप कितने देर से हैं। आयु पर page करें।
- **at-least-once delivery के लिए डिज़ाइन करें।** crashes और visibility timeouts के बाद उपभोक्ता दोहराव देखेंगे। एक [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) या downstream कॉलों पर idempotency keys उपयोग करें।
- **एक dead-letter कतार कॉन्फ़िगर करें।** उसके बिना, एक ज़हरीला संदेश हमेशा पुनःप्रयास होता है और आपकी सावधानी से सीमित क्षमता का एक हिस्सा बर्बाद करता है। कुछ प्रयासों के बाद उसे एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) पर route करें।
- **बकाया सीमित करें और बासी काम समाप्त करें।** कतार बकायों पर Amazon के Builders' Library लेख वर्णित करता है कि कैसे घंटों में ख़ाली होने वाला एक बकाया एक छोटे outage को एक लंबे में बदलता है। प्रति संदेश एक जीवन काल, और intake पर एक अधिकतम बकाया, पुनर्प्राप्ति को सीमित रखते हैं।
- **एक समतलन तंत्र चुनें।** निश्चित समवर्तिता सर्विस की latency के अनुसार स्वचालित रूप से अनुकूलित होती है। एक token-bucket दर सीमा एक सटीक request दर देती है। कई टीमें दोनों उपयोग करती हैं: प्राथमिक सीमा के रूप में समवर्तिता और एक रक्षक के रूप में एक दर सीमा।
- **सीमाओं के भीतर उपभोक्ताओं को autoscale करें।** कतार गहराई पर उपभोक्ताओं को scale करना अच्छा है, जब तक अधिकतम downstream सीमा से मेल खाता है। अन्यथा आपने मूल अधिभार को अतिरिक्त क़दमों के साथ फिर से बना दिया है।
- **जब सारा काम बराबर नहीं तो प्राथमिकताएँ उपयोग करें।** अगर कुछ tasks को लाइन लाँघनी है, तो एक [प्रायोरिटी क्यू](../प्रायोरिटी-क्यू/) या प्रति वर्ग अलग कतारें उपयोग करें।
- **प्रोसेसिंग समय से लंबा visibility timeout।** अगर यह बहुत छोटा है, तो एक धीमे लेकिन स्वस्थ उपभोक्ता का संदेश प्रगति में रहते हुए दूसरे उपभोक्ता को फिर से दिया जाता है।

## ज्ञात उपयोग

- एडब्ल्यूएस Lambda फ़ंक्शनों या worker बेड़ों के सामने Amazon SQS, event source की अधिकतम समवर्तिता setting समतलन knob के रूप में कार्य करते हुए।
- एज़्योर फ़ंक्शंस या वर्कर भूमिकाओं के सामने एज़्योर क्यू स्टोरेज और एज़्योर सर्विस बस की कतारें, जैसा एज़्योर आर्किटेक्चर सेंटर के पैटर्न में वर्णित है।
- रैबिटएमक्यू work कतारें एक उपभोक्ता prefetch सीमा के साथ, जो सीमित करती है कि हर उपभोक्ता कितने unacknowledged संदेश रखता है।
- साइडकिक, Celery, और BullMQ जैसे पृष्ठभूमि job सिस्टम, जो jobs सहेजते हैं और उन्हें निश्चित-आकार worker pools से चलाते हैं।
- सामान्यतः भुगतान और ऑर्डर pipelines, जहाँ ऑर्डर स्वीकृति धीमे साझेदार सिस्टमों को कॉल करने वाले पूर्ति चरणों से अलग है।

## संबंधित पैटर्न

- [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/): throughput बढ़ाने के लिए एक कतार पर कई उपभोक्ता; उपभोक्ता गिनती सीमित करके इसे समतलन के साथ जोड़ें।
- [थ्रॉटलिंग](../थ्रॉटलिंग/): नियंत्रित करता है कि एक उपभोक्ता या tenant कितना उपयोग कर सकता है; समतलन काम को अस्वीकार करने के बजाय टालता है।
- [बैकप्रेशर](../बैकप्रेशर/): धीमेपन को upstream धकेलता है; विकल्प जब काम अनिश्चित काल तक टाला नहीं जा सकता।
- [लोड शेडिंग](../लोड-शेडिंग/): क्या करें जब बकाया स्वयं बहुत बड़ा हो जाए।
- [प्रायोरिटी क्यू](../प्रायोरिटी-क्यू/): ज़रूरी tasks को एक लंबे बकाये को लाँघने देता है।
- [एसिंक्रोनस रिक्वेस्ट-रिप्लाई](../एसिंक्रोनस-रिक्वेस्ट-रिप्लाई/): callers कतार वाले काम का परिणाम कैसे जानते हैं।
- [डेड लेटर चैनल](../डेड-लेटर-चैनल/): जहाँ संदेश जाते हैं जब प्रोसेसिंग विफल होती रहती है।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): at-least-once delivery को सुरक्षित बनाता है।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Queue-Based Load Leveling pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- Microsoft, “Competing Consumers pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/competing-consumers>
- Microsoft, “Priority Queue pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/priority-queue>
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.enterpriseintegrationpatterns.com/>
- David Yanacek, “Avoiding insurmountable queue backlogs”, Amazon Builders' Library। <https://aws.amazon.com/builders-library/avoiding-insurmountable-queue-backlogs/>
- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 21, “Handling Overload”। <https://sre.google/sre-book/handling-overload/>
- Amazon Web Services, “Using Lambda with Amazon SQS”, AWS Lambda Developer Guide। <https://docs.aws.amazon.com/lambda/latest/dg/with-sqs.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, अध्याय 11, “Stream Processing”। <https://dataintensive.net/>
