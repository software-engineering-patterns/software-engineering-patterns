---
title: प्रतिस्पर्धी कंज़्यूमर
slug: प्रतिस्पर्धी-कंज़्यूमर
category: enterprise-integration
kind: pattern
summary: एक ही point-to-point चैनल पर कई उपभोक्ता चलाएँ ताकि वे काम साझा करें, हर संदेश उनमें से केवल एक द्वारा संसाधित हो।
aliases:
  - कंपीटिंग कंज़्यूमर्स
  - प्रतिस्पर्धी उपभोक्ता
  - Competing Consumers
  - Worker Pool
  - Work Queue
  - Consumer Group
tags:
  - messaging
  - scalability
  - queues
  - integration
  - eip
related:
  - पॉइंट-टू-पॉइंट-चैनल
  - पोलिंग-कंज़्यूमर
  - इवेंट-ड्रिवन-कंज़्यूमर
  - मैसेज-डिस्पैचर
  - क्यू-आधारित-लोड-लेवलिंग
  - आइडेम्पोटेंट-रिसीवर
  - सीक्वेंशियल-कॉन्वॉय
  - प्रायोरिटी-क्यू
---
# प्रतिस्पर्धी कंज़्यूमर

## सारांश

प्रतिस्पर्धी उपभोक्ता एक [पॉइंट-टू-पॉइंट चैनल](../पॉइंट-टू-पॉइंट-चैनल/) से जुड़े कई स्वतंत्र प्राप्तकर्ता हैं। चैनल हर संदेश उनमें से ठीक एक को सौंपता है, इसलिए उपभोक्ता जोड़ना throughput जोड़ता है, और एक खोना केवल सिस्टम को धीमा करता है। यह संदेश प्रसंस्करण को क्षैतिज रूप से scale करने और अलग workers के विफल होने पर प्रसंस्करण जारी रखने का मानक तरीक़ा है।

## अन्य नाम

कर्मी समूह (worker pool), काम की कतार (work queue)। अपाचे काफ़्का में समकक्ष एक consumer group है; नैट्स में यह एक queue group है।

## उद्देश्य

कई उपभोक्ताओं द्वारा एक चैनल से संदेशों को समवर्ती रूप से संसाधित करें, ताकि throughput उपभोक्ताओं की संख्या के साथ scale हो और किसी एक उपभोक्ता की विफलता प्रसंस्करण न रोके।

## समस्या

एक लेखा प्लेटफ़ॉर्म महीने के अंत में PDF invoices बनाता है। अंतिम कार्य दिवस पर, ग्राहक कुछ घंटों में लगभग 400,000 invoice renders चलाते हैं। हर render खाते की पंक्ति आइटम load करता है, दस्तावेज़ का लेआउट बनाता है, और PDF को object storage पर upload करता है, एक से पाँच सेकंड लेते हुए।

एक मशीन पर एक worker प्रक्रिया प्रति घंटे लगभग 1,500 invoices संभालती है। उस दर पर, महीने का अंत दस दिनों से अधिक लेगा। अकेले worker को multithreaded बनाना तब तक मदद करता है जब तक मशीन का CPU और memory ख़त्म न हो जाए, और फिर समस्या वापस आती है, इस अतिरिक्त जोखिम के साथ कि अगर वह एक मशीन मर जाए, तो invoicing पूरी तरह रुक जाती है।

टीम को शिखर के दौरान काम पर अधिक मशीनें और शांत सप्ताहों में कम लगानी हैं, निर्माताओं के यह जाने या परवाह किए बिना कि कितने workers मौजूद हैं, और बिना किसी invoice के दो बार render या छूटे।

## संदर्भ और प्रभावी कारक

- **भार भिन्न होता है।** शिखर आधार रेखा के 50 गुना हो सकते हैं, और पूरे महीने शिखर क्षमता के लिए भुगतान करना बर्बादी है।
- **निर्माताओं को उपभोक्ताओं के बारे में नहीं जानना चाहिए।** बिलिंग सर्विस को यह चुने बिना “invoice 2024-11-00042 render करो” भेजना चाहिए कि कौन सा worker उसे करता है।
- **हर job एक बार होना चाहिए।** एक ही invoice को render और ईमेल करने वाले दो workers एक दिखाई देने वाला बग है।
- **Workers विफल होते हैं।** मशीनें restart होती हैं, deployments घूमते हैं, containers निकाले जाते हैं; प्रगति में काम खोना नहीं चाहिए।
- **कुछ काम को क्रम में रहना चाहिए।** एक ही खाते के अपडेट को क्रम में लागू करना पड़ सकता है, जिसे समानांतरता धमकाती है।
- **downstream सिस्टम की सीमाएँ हैं।** पचास workers एक ऐसे डेटाबेस को अभिभूत कर सकते हैं जो पाँच के साथ आरामदायक था।

## समाधान

एक अकेले point-to-point चैनल पर कई उपभोक्ता बनाएँ और messaging सिस्टम को तय करने दें कि कौन सा उपभोक्ता हर संदेश प्राप्त करता है। Hohpe और Woolf इसे इस तरह सारांशित करते हैं: “Create multiple Competing Consumers on a single channel so that the consumers can process multiple messages concurrently.”

चैनल समन्वय करता है। एक संदेश लेने वाला उपभोक्ता उसे एक lock या lease के तहत रखता है (broker के आधार पर visibility timeout, peek-lock, या अस्वीकृत डिलीवरी कहलाता है)। अगर उपभोक्ता स्वीकृति देता है, तो संदेश हटा दिया जाता है। अगर उपभोक्ता crash होता है या lease समाप्त होती है, तो संदेश दूसरे उपभोक्ता के लिए उपलब्ध हो जाता है। उपभोक्ता कभी एक-दूसरे से बात नहीं करते; वे केवल चैनल के ज़रिए प्रतिस्पर्धा करते हैं।

दो नोट विचार को ईमानदार रखते हैं। पहला, यह केवल point-to-point अर्थ पर काम करता है: कई उपभोक्ताओं को एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) से जोड़ें और हर एक को अपनी कॉपी मिलती है, जो काम को बाँटने के बजाय गुणा करता है। दूसरा, गारंटी कम-से-कम-एक-बार है, ठीक-एक-बार नहीं: एक उपभोक्ता काम ख़त्म करके स्वीकृति देने से पहले crash हो सकता है, और दूसरा उपभोक्ता उसे फिर से करेगा।

प्रतिभागी हैं:

- **निर्माता**: चैनल पर संदेश भेजता है, इससे अनजान कि कितने उपभोक्ता मौजूद हैं।
- **चैनल**: एक queue (या एक partitioned log) जो हर संदेश को एक उपभोक्ता को देता है और विफलता पर फिर से पहुँचाता है।
- **उपभोक्ता**: समान, stateless workers, हर एक एक [पोलिंग कंज़्यूमर](../पोलिंग-कंज़्यूमर/) या एक [इवेंट-ड्रिवन कंज़्यूमर](../इवेंट-ड्रिवन-कंज़्यूमर/)।
- **Scaler** (वैकल्पिक): queue गहराई या संदेश आयु के आधार पर उपभोक्ताओं की संख्या समायोजित करता है।

## संरचना

```mermaid
flowchart LR
    P1[Billing service] --> Q[(invoice-render queue)]
    P2[Admin re-send tool] --> Q
    Q -->|message 1| W1[Worker A]
    Q -->|message 2| W2[Worker B]
    Q -->|message 3| W3[Worker C]
    S[Autoscaler] -. reads queue depth .-> Q
    S -. adds or removes .-> W3
```

निर्माता एक queue पर लिखते हैं। हर संदेश उस worker को जाता है जो पहले पूछता है या जिसके पास ख़ाली क्षमता है। autoscaler backlog देखता है और workers की संख्या बदलता है। workers के आने-जाने पर निर्माताओं के बारे में कुछ नहीं बदलता।

## उदाहरण

नीचे का worker invoices render करता है। यह एक छोटे queue interface के विरुद्ध लिखा है, इसलिए वही कोड एक पतले adapter के ज़रिए Amazon SQS, Azure Service Bus, या RabbitMQ पर चलता है। जितनी चाहें कॉपियाँ चलाएँ; queue उन्हें प्रतिस्पर्धा कराती है, जो [load balancing](https://en.wikipedia.org/wiki/Load_balancing_(computing)) का एक रूप है जिसे किसी load balancer की ज़रूरत नहीं।

```typescript
interface LeasedMessage<T> {
  id: string;
  body: T;
  deliveryCount: number;
  complete(): Promise<void>; // delete from the queue
  abandon(): Promise<void>; // make visible to other consumers again
  deadLetter(reason: string): Promise<void>;
}

interface WorkQueue<T> {
  receive(max: number, waitSeconds: number): Promise<LeasedMessage<T>[]>;
}

interface RenderInvoice {
  invoiceId: string;
  accountId: string;
  period: string; // for example "2024-11"
}

interface ProcessedStore {
  has(key: string): Promise<boolean>;
  mark(key: string, ttlSeconds: number): Promise<void>;
}

const MAX_DELIVERIES = 5;

export class InvoiceRenderWorker {
  private running = true;

  constructor(
    private readonly workerId: string,
    private readonly queue: WorkQueue<RenderInvoice>,
    private readonly processed: ProcessedStore,
    private readonly render: (job: RenderInvoice) => Promise<void>,
    private readonly concurrency = 4,
  ) {}

  async run(): Promise<void> {
    while (this.running) {
      const batch = await this.queue.receive(this.concurrency, 20);
      await Promise.all(batch.map((m) => this.process(m)));
    }
  }

  stop(): void {
    this.running = false;
  }

  private async process(message: LeasedMessage<RenderInvoice>): Promise<void> {
    if (message.deliveryCount > MAX_DELIVERIES) {
      await message.deadLetter("too many failed attempts");
      return;
    }

    // Another worker may already have finished this invoice before crashing.
    const key = `invoice-render:${message.body.invoiceId}`;
    if (await this.processed.has(key)) {
      await message.complete();
      return;
    }

    try {
      await this.render(message.body); // overwrites the same PDF path, so a rare re-render is harmless
      await this.processed.mark(key, 7 * 24 * 3600);
      await message.complete();
      console.log(`${this.workerId} rendered ${message.body.invoiceId}`);
    } catch (error) {
      await message.abandon();
      console.error(`${this.workerId} failed ${message.body.invoiceId}`, error);
    }
  }
}

// How many workers should run? Aim to clear the backlog within a target time.
export function desiredWorkers(params: {
  backlog: number;
  perWorkerPerMinute: number;
  targetMinutes: number;
  min: number;
  max: number;
}): number {
  const needed = Math.ceil(params.backlog / (params.perWorkerPerMinute * params.targetMinutes));
  return Math.min(params.max, Math.max(params.min, needed));
}

// Usage: each container starts one worker.
declare const queue: WorkQueue<RenderInvoice>;
declare const processed: ProcessedStore;
declare function renderAndUpload(job: RenderInvoice): Promise<void>;

const worker = new InvoiceRenderWorker(
  process.env.HOSTNAME ?? "worker-local",
  queue,
  processed,
  renderAndUpload,
);
process.once("SIGTERM", () => worker.stop());
await worker.run();

// 400,000 invoices, 100 per worker per minute, finish within 2 hours, at most 60 workers.
console.log(desiredWorkers({ backlog: 400_000, perWorkerPerMinute: 100, targetMinutes: 120, min: 2, max: 60 }));
// 34
```

worker में कोई समन्वय कोड नहीं। यह कभी नहीं पूछता कि दूसरे कौन से workers मौजूद हैं, और इसे ज़रूरत भी नहीं। queue की lease गारंटी देती है कि एक समय में केवल एक worker एक संदेश रखता है, और processed-key भंडार अधिकांश डुप्लिकेट डिलीवरी को no-ops में बदलता है। key केवल render सफल होने के बाद लिखी जाती है, इसलिए render के बीच एक crash चुपचाप छोड़े invoice के बजाय एक पुनःप्रयास की ओर ले जाता है; शेष खिड़की (upload और चिह्नित करने के बीच एक crash) एक हानिरहित फिर से render की लागत लेती है, क्योंकि upload उसी object को ओवरराइट करता है। `desiredWorkers` फ़ंक्शन वह लॉजिक है जो KEDA (Kubernetes Event-driven Autoscaling) जैसा एक autoscaler या एक cloud autoscaling नियम लागू करता है: backlog पर scale करें, downstream सिस्टम की रक्षा के लिए अधिकतम सीमित करें।

## कब उपयोग करें

- एक उपभोक्ता आगमन दर के साथ नहीं चल सकता, और हर संदेश का काम दूसरों से स्वतंत्र है।
- भार झटकेदार है और आप निर्माताओं को छुए बिना क्षमता जोड़ना और हटाना चाहते हैं।
- आपको उपलब्धता चाहिए: अगर एक worker मरता है, तो दूसरों को जारी रखना और उसके अधूरे संदेश उठाने चाहिए।
- संदेश commands या jobs (render, resize, send, import) हैं जो एक बार होने चाहिए, न कि सूचनाएँ जो हर listener को चाहिए।
- आप [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/) के साथ जोड़ना चाहते हैं, queue को एक उछाल सोखने देते हुए जबकि उपभोक्ताओं का एक सीमित pool उसे ख़ाली करता है।

## कब उपयोग न करें

- संदेशों को सख़्त वैश्विक क्रम में संसाधित होना होगा। समानांतर उपभोक्ता काम को फिर से क्रमबद्ध करते हैं; एक अकेला उपभोक्ता उपयोग करें, या key से partition करें और [सीक्वेंशियल कॉन्वॉय](../सीक्वेंशियल-कॉन्वॉय/) देखें।
- हर उपभोक्ता को हर संदेश चाहिए, जैसे cache अमान्यकरण या ऑडिट feeds के साथ। वह एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) है।
- बाधा एक साझा downstream संसाधन (एक डेटाबेस, एक दर-सीमित API) है। अधिक उपभोक्ता केवल विवाद बढ़ाते हैं; बाधा ठीक करें या [थ्रॉटलिंग](../थ्रॉटलिंग/) लागू करें।
- अलग संदेश टाइप के काम को साझा संसाधनों, जैसे एक अकेले कनेक्शन या एक cache, के साथ एक प्रक्रिया के भीतर समन्वयित करना है। एक उपभोक्ता के अंदर एक [मैसेज डिस्पैचर](../मैसेज-डिस्पैचर/) बेहतर फ़िट हो सकता है।
- handlers को idempotent नहीं बनाया जा सकता और डुप्लिकेट अस्वीकार्य हैं। कम-से-कम-एक-बार डिलीवरी अंततः एक डुप्लिकेट बनाएगी।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उपभोक्ता जोड़कर throughput क्षैतिज रूप से scale होता है | उपभोक्ताओं के पार संदेश क्रम खो जाता है |
| एक उपभोक्ता की विफलता प्रसंस्करण नहीं रोकती | डुप्लिकेट प्रसंस्करण संभव है; handlers को idempotent होना होगा |
| निर्माता उपभोक्ता गिनती से अनजान हैं | downstream सिस्टम कई उपभोक्ताओं से अभिभूत हो सकते हैं |
| queue गहराई पर autoscaling के लिए स्वाभाविक फ़िट | dead-lettering के बिना ज़हरीले संदेश workers को बार-बार crash कर सकते हैं |
| उपभोक्ताओं में कोई समन्वय कोड नहीं | यह समझना कठिन कि किस उपभोक्ता ने क्या किया; tracing और correlation IDs आवश्यक हो जाते हैं |

केंद्रीय तनाव समानांतरता और क्रम के बीच है। आप जोड़ने वाला हर उपभोक्ता throughput और लचीलापन बढ़ाता है, और इस संभावना को भी बढ़ाता है कि दो संबंधित संदेश एक साथ या क्रम से बाहर संसाधित हों। अधिकांश सिस्टम स्वतंत्र keys के बीच समानांतरता रखकर और एक key के भीतर क्रमबद्ध करके इसे हल करते हैं: Kafka संदेश key से partition करता है, Azure Service Bus sessions देता है, Amazon SQS FIFO queues message groups देती हैं। आप प्रति-key क्रम के लिए थोड़ी शिखर समानांतरता का व्यापार करते हैं, जो आमतौर पर वह क्रम है जो मायने रखता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **उपभोक्ताओं को idempotent बनाएँ।** [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) पैटर्न उपयोग करें: एक processed-message भंडार, एक स्वाभाविक idempotency key, या एक upsert, ताकि फिर से डिलीवरी हानिरहित हो।
- **lease को tune करें।** visibility या lock timeout को प्रसंस्करण समय से अधिक होना चाहिए, वरना एक धीमे worker का संदेश दूसरे worker को सौंप दिया जाता है जबकि पहला अभी व्यस्त है। लंबे jobs के लिए lock नवीनीकृत करें।
- **prefetch सीमित करें।** अगर हर उपभोक्ता 1,000 संदेश prefetch करता है, तो एक उपभोक्ता queue जमा कर सकता है जबकि दूसरे निष्क्रिय बैठे रहें। prefetch को उपभोक्ता की समवर्तिता के क़रीब रखें।
- **ज़हरीले संदेशों को dead-letter करें।** डिलीवरी गिनती ट्रैक करें और बार-बार विफलताओं को एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) पर ले जाएँ ताकि एक ख़राब संदेश हर worker से चक्कर न लगा सके।
- **अपने broker का मॉडल जानें।** Kafka में, हर partition एक group में एक उपभोक्ता को दिया जाता है, इसलिए 12 partitions वाला एक topic उस group में अधिकतम 12 सक्रिय उपभोक्ता सपोर्ट करता है; अतिरिक्त उपभोक्ता निष्क्रिय बैठते हैं। क्लासिक queues (RabbitMQ, SQS, Service Bus) की ऐसी कोई सीमा नहीं।
- **सही संकेत पर scale करें।** queue गहराई समान jobs के लिए काम करती है; जब job आकार भिन्न हों तो सबसे पुराने संदेश की आयु बेहतर काम करती है। एक अधिकतम सेट करें जिसे downstream सिस्टम सह सकें।
- **अलग queues से प्राथमिकता दें।** प्रतिस्पर्धी उपभोक्ता मोटे तौर पर आगमन क्रम में संदेश परोसते हैं। अत्यावश्यक काम के लिए, समर्पित उपभोक्ताओं के साथ एक [प्रायोरिटी क्यू](../प्रायोरिटी-क्यू/) व्यवस्था उपयोग करें।
- **अराजकता से टेस्ट करें।** टेस्ट में संदेश के बीच workers को मारें और सत्यापित करें कि हर संदेश कम से कम एक बार संसाधित होता है और डुप्लिकेट का कोई दिखाई देने वाला प्रभाव नहीं।

## ज्ञात उपयोग

- अमेज़न SQS, एज़्योर सर्विस बस queues, और रैबिटएमक्यू queues सभी हर संदेश को कई उपभोक्ताओं में से एक को पहुँचाते हैं; RabbitMQ “Work Queues” tutorial ठीक यही व्यवस्था सिखाता है।
- अपाचे काफ़्का consumer groups एक topic के partitions को group सदस्यों में बाँटते हैं।
- नैट्स queue groups हर संदेश को group के एक सदस्य को वितरित करते हैं।
- सेलरी (Python) और साइडकिक (Ruby) जैसे पृष्ठभूमि job सिस्टम workers के pools चलाते हैं जो एक broker या Redis से jobs के लिए प्रतिस्पर्धा करते हैं।
- केडा कई brokers के लिए queue लंबाई के आधार पर उपभोक्ताओं के Kubernetes deployments को scale करता है।

## संबंधित पैटर्न

- [पॉइंट-टू-पॉइंट चैनल](../पॉइंट-टू-पॉइंट-चैनल/): वह चैनल अर्थ जो प्रतिस्पर्धा को संभव बनाता है।
- [पोलिंग कंज़्यूमर](../पोलिंग-कंज़्यूमर/) और [इवेंट-ड्रिवन कंज़्यूमर](../इवेंट-ड्रिवन-कंज़्यूमर/): दो तरीक़े जिनसे हर प्रतिस्पर्धी उपभोक्ता प्राप्त कर सकता है।
- [मैसेज डिस्पैचर](../मैसेज-डिस्पैचर/): अलग उपभोक्ताओं को चैनल पर प्रतिस्पर्धा कराने के बजाय, एक उपभोक्ता के अंदर performers को संदेश वितरित करता है।
- [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/): queue उछाल सोखती है; प्रतिस्पर्धी उपभोक्ता उसे ख़ाली करते हैं।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): वह साथी जो डुप्लिकेट डिलीवरी को सुरक्षित बनाता है।
- [सीक्वेंशियल कॉन्वॉय](../सीक्वेंशियल-कॉन्वॉय/): प्रतिस्पर्धी उपभोक्ताओं के बीच प्रति-समूह क्रम बहाल करता है।
- [प्रायोरिटी क्यू](../प्रायोरिटी-क्यू/): अत्यावश्यक संदेशों को उनके अपने उपभोक्ता देता है।
- [सेलेक्टिव कंज़्यूमर](../सेलेक्टिव-कंज़्यूमर/): प्रतिस्पर्धी उपभोक्ता जो यह भी फ़िल्टर करते हैं कि वे कौन से संदेश स्वीकार करें।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। अध्याय 10, “Messaging Endpoints”।
- Gregor Hohpe और Bobby Woolf, “Competing Consumers”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CompetingConsumers.html>
- Microsoft, “Competing Consumers pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/competing-consumers>
- Microsoft, “Queue-Based Load Leveling pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- RabbitMQ, “Work Queues” tutorial (JavaScript)। <https://www.rabbitmq.com/tutorials/tutorial-two-javascript>
- Apache Kafka दस्तावेज़ीकरण, “Introduction: Main Concepts and Terminology”। <https://kafka.apache.org/documentation/#intro_concepts_and_terms>
- NATS दस्तावेज़ीकरण, “Queue Groups”। <https://docs.nats.io/nats-concepts/core-nats/queue>
- Amazon Web Services, “Amazon SQS visibility timeout”, Amazon SQS Developer Guide। <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017। अध्याय 11 उपभोक्ताओं के बीच load balancing बनाम fan-out कवर करता है।
- Wikipedia, “Producer-consumer problem”। <https://en.wikipedia.org/wiki/Producer%E2%80%93consumer_problem>
