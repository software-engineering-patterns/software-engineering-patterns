---
title: पोलिंग कंज़्यूमर
slug: पोलिंग-कंज़्यूमर
category: enterprise-integration
kind: pattern
summary: एक प्राप्तकर्ता जो तैयार होने पर चैनल से अगला संदेश माँगता है, ताकि उपभोक्ता उपभोग की गति नियंत्रित करे।
aliases:
  - पोलिंग कंज़्यूमर
  - खींचने वाला उपभोक्ता
  - Polling Consumer
  - Synchronous Receiver
  - Pull Consumer
tags:
  - messaging
  - queues
  - integration
  - eip
  - flow-control
related:
  - इवेंट-ड्रिवन-कंज़्यूमर
  - प्रतिस्पर्धी-कंज़्यूमर
  - मैसेज-एंडपॉइंट
  - पॉइंट-टू-पॉइंट-चैनल
  - क्यू-आधारित-लोड-लेवलिंग
  - बैकप्रेशर
  - आइडेम्पोटेंट-रिसीवर
  - ट्रांज़ैक्शनल-क्लाइंट
---
# पोलिंग कंज़्यूमर

## सारांश

एक polling consumer एक चैनल से संदेश तब खींचता है जब वह तय करता है कि वह एक के लिए तैयार है। application “receive” कॉल करता है, थोड़े समय के लिए रुकता या प्रतीक्षा करता है, जो मिला उसे संसाधित करता है, और फिर से पूछता है। क्योंकि उपभोक्ता loop चलाता है, उसे कभी उससे अधिक काम नहीं मिलता जितना वह संभाल सके, और वह जब चाहे रुक, धीमा, या batch कर सकता है।

## अन्य नाम

synchronous प्राप्तकर्ता (Synchronous Receiver), खींचने वाला उपभोक्ता (Pull Consumer)। अधिकांश queue client libraries इसे बस “receive” या “poll” कहती हैं, और cloud brokers अंतर्निहित मोड को “pull” कहते हैं।

## उद्देश्य

उपभोक्ता को नियंत्रित करने दें कि वह अगला संदेश कब लेता है, ताकि उपभोग की गति उपभोक्ता की अपनी क्षमता से तय हो, न कि उस दर से जिस पर निर्माता भेजते हैं।

## समस्या

एक logistics कंपनी शिपिंग labels बनाती है। ऑर्डर सर्विस हर पैक किए पार्सल के लिए एक queue पर एक “label बनाओ” संदेश रखती हैं। label बनाना एक carrier API को कॉल करता है जो प्रति सेकंड सीमित संख्या में अनुरोधों की अनुमति देती है और उत्तर देने में एक सेकंड तक लेती है, और label printer workstation के पास केवल कुछ worker प्रक्रियाएँ हैं।

पहले वर्ज़न ने broker के साथ एक callback पंजीकृत किया, जिसने संदेशों को worker पर उतनी तेज़ी से धकेला जितनी तेज़ी से वे आए। सुबह 8 बजे, जब रात के ऑर्डर पैक हुए, कुछ मिनटों में हज़ारों संदेश आए। broker ने उन सभी को worker पर धकेला, जिसने सैकड़ों समवर्ती carrier कॉल शुरू किए, carrier की दर सीमा से टकराया, अस्वीकृत संदेश रखते हुए memory ख़त्म हुई, और crash हुआ। जब यह restart हुआ, तो broker ने सब कुछ फिर से पहुँचाया और चक्र दोहराया।

काम स्वयं ठीक था, और queue झटका सोखने का अपना काम कर रही थी। समस्या यह थी कि कौन तय करता है कि अगला संदेश कब संसाधित होना चाहिए। worker को कहना था “जब मैं ख़ाली हूँ तो मुझे एक दो”, न कि “तुम्हारे पास जो कुछ है मुझे भेजो”।

## संदर्भ और प्रभावी कारक

- **उपभोक्ताओं की सीमित क्षमता है।** threads, कनेक्शन, memory, और downstream दर सीमाएँ इस पर एक सीमा लगाती हैं कि एक उपभोक्ता एक साथ कितना काम कर सकता है।
- **निर्माता झटकेदार हैं।** ट्रैफ़िक लहरों में आता है; एक queue ठीक इसलिए मौजूद है ताकि उपभोक्ताओं को वास्तविक समय में साथ न चलना पड़े।
- **निष्क्रिय polling संसाधन बर्बाद करती है।** हर कुछ मिलीसेकंड एक ख़ाली queue से पूछना CPU, नेटवर्क, और, मीटर वाले cloud brokers पर, पैसा जलाता है।
- **latency भी मायने रखती है।** बहुत कम poll करना उपभोक्ता के ख़ाली होने के बाद संदेशों को queue में प्रतीक्षा करते छोड़ता है।
- **उपभोक्ता को रुकना पड़ सकता है।** deployments, रखरखाव खिड़कियाँ, और downstream बंदी आसान हैं जब उपभोक्ता बस पूछना बंद कर सकता है।
- **Batching सस्ता है।** कई ऑपरेशन (डेटाबेस inserts, carrier थोक endpoints) 50 अकेले आइटम की तुलना में 50 आइटम के लिए अधिक कुशल हैं।

## समाधान

उपभोक्ता से स्पष्ट रूप से संदेशों का अनुरोध करवाएँ। उपभोक्ता एक loop चलाता है: चैनल से N तक संदेश माँगें, कोई उपलब्ध न हो तो एक सीमित समय प्रतीक्षा करें, जो आया उसे संसाधित करें, हर संसाधित संदेश की स्वीकृति दें, और दोहराएँ। जब उपभोक्ता व्यस्त है, तो वह बस पूछ नहीं रहा, इसलिए संदेश सुरक्षित रूप से चैनल पर रहते हैं।

यह messaging पर लागू [pull technology](https://en.wikipedia.org/wiki/Pull_technology) है। *Enterprise Integration Patterns* में, Gregor Hohpe और Bobby Woolf इसे एक ऐसे उपभोक्ता के रूप में वर्णित करते हैं जो “explicitly makes a call when it wants to receive a message”, एक [इवेंट-ड्रिवन कंज़्यूमर](../इवेंट-ड्रिवन-कंज़्यूमर/) के विपरीत जिसका कोड संदेश आने पर messaging सिस्टम द्वारा आह्वान किया जाता है।

प्रतिभागी हैं:

- **चैनल**: आमतौर पर एक [पॉइंट-टू-पॉइंट चैनल](../पॉइंट-टू-पॉइंट-चैनल/) (एक queue), हालाँकि topics पर pull सदस्यताएँ उसी तरह काम करती हैं।
- **Poller**: वह loop जो receive कॉल करता है, तय करता है कि कितने संदेश माँगने हैं, और कितनी देर प्रतीक्षा करनी है।
- **Handler**: application लॉजिक जो एक संदेश या एक batch संसाधित करता है।
- **स्वीकृतिकर्ता**: सफल प्रसंस्करण की पुष्टि करता है ताकि broker संदेश हटा सके, या विफलता पर उसे फिर से डिलीवरी के लिए मुक्त करता है।

सबसे उपयोगी सुधार [long polling](https://en.wikipedia.org/wiki/Push_technology#Long_polling) है: receive कॉल broker की ओर कुछ सेकंड तक एक संदेश आने तक प्रतीक्षा करता है, फिर तुरंत लौटता है। आपको एक ख़ाली queue पर हथौड़ा चलाए बिना लगभग-push latency मिलती है।

## संरचना

```mermaid
sequenceDiagram
    participant P as Producer
    participant Q as Queue
    participant C as Polling Consumer
    participant H as Handler
    P->>Q: send(message)
    loop until stopped
        C->>Q: receive(max 10, wait 20s)
        Q-->>C: 0..10 messages
        C->>H: handle(batch)
        H-->>C: results
        C->>Q: acknowledge processed messages
    end
```

निर्माता जब चाहें queue पर लिखते हैं। उपभोक्ता loop एक batch माँगता है, queue ख़ाली होने पर broker की ओर प्रतीक्षा करते हुए। handler के ख़त्म होने के बाद ही loop फिर से पूछता है, इसलिए उड़ान में संदेशों की संख्या कभी उससे अधिक नहीं होती जितनी उपभोक्ता ने माँगी। स्वीकृत न हुए संदेश एक timeout के बाद फिर से दिखाई देते हैं और फिर से पहुँचाए जाते हैं।

## उदाहरण

यह उपभोक्ता JavaScript v3 के लिए AWS SDK का उपयोग करके Amazon Simple Queue Service (SQS) से label अनुरोध पढ़ता है। यह long-poll करता है, सीमित समवर्तिता के साथ संदेश संसाधित करता है, सफल वालों को हटाता है, carrier के अतिभारित होने पर पीछे हटता है, और shutdown पर साफ़ रुकता है।

```typescript
import {
  SQSClient,
  ReceiveMessageCommand,
  DeleteMessageBatchCommand,
  type Message,
} from "@aws-sdk/client-sqs";

interface LabelRequest {
  parcelId: string;
  carrier: "ups" | "dhl" | "fedex";
  weightGrams: number;
  destinationPostcode: string;
}

class CarrierBusyError extends Error {}

interface PollingConsumerOptions {
  queueUrl: string;
  batchSize: number; // SQS allows 1 to 10
  waitTimeSeconds: number; // long polling, up to 20
  visibilityTimeoutSeconds: number;
  backoffMs: number;
}

export class LabelRequestConsumer {
  private stopped = false;
  private readonly abort = new AbortController();

  constructor(
    private readonly sqs: SQSClient,
    private readonly options: PollingConsumerOptions,
    private readonly handle: (request: LabelRequest) => Promise<void>,
  ) {}

  async run(): Promise<void> {
    while (!this.stopped) {
      let messages: Message[];
      try {
        const result = await this.sqs.send(
          new ReceiveMessageCommand({
            QueueUrl: this.options.queueUrl,
            MaxNumberOfMessages: this.options.batchSize,
            WaitTimeSeconds: this.options.waitTimeSeconds,
            VisibilityTimeout: this.options.visibilityTimeoutSeconds,
          }),
          { abortSignal: this.abort.signal },
        );
        messages = result.Messages ?? [];
      } catch (error) {
        if (this.stopped) break;
        console.error("receive failed, retrying", error);
        await sleep(this.options.backoffMs);
        continue;
      }

      if (messages.length === 0) continue; // long poll already waited

      const outcomes = await Promise.allSettled(
        messages.map((m) => this.handle(JSON.parse(m.Body ?? "{}") as LabelRequest)),
      );

      const done = messages.filter((_, i) => outcomes[i].status === "fulfilled");
      if (done.length > 0) {
        await this.sqs.send(
          new DeleteMessageBatchCommand({
            QueueUrl: this.options.queueUrl,
            Entries: done.map((m, i) => ({ Id: String(i), ReceiptHandle: m.ReceiptHandle! })),
          }),
        );
      }

      // Failed messages are left alone; they reappear after the visibility timeout.
      const carrierBusy = outcomes.some(
        (o) => o.status === "rejected" && o.reason instanceof CarrierBusyError,
      );
      if (carrierBusy) await sleep(this.options.backoffMs);
    }
  }

  stop(): void {
    this.stopped = true;
    this.abort.abort(); // cut a pending long poll short
  }
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// Usage
const consumer = new LabelRequestConsumer(
  new SQSClient({ region: "eu-west-1" }),
  {
    queueUrl: "https://sqs.eu-west-1.amazonaws.com/123456789012/label-requests",
    batchSize: 10,
    waitTimeSeconds: 20,
    visibilityTimeoutSeconds: 60,
    backoffMs: 5_000,
  },
  async (request) => {
    const response = await fetch("https://carrier-gateway.internal/labels", {
      method: "POST",
      headers: { "content-type": "application/json", "idempotency-key": request.parcelId },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 429) throw new CarrierBusyError("carrier rate limit");
    if (!response.ok) throw new Error(`label creation failed: ${response.status}`);
  },
);

process.once("SIGTERM", () => consumer.stop());
await consumer.run();
```

कुछ विवरण पैटर्न ढोते हैं। batch आकार समवर्तिता को प्रति प्रक्रिया दस carrier कॉल तक सीमित करता है, queue कितनी भी गहरी हो। 20-सेकंड प्रतीक्षा का मतलब है एक निष्क्रिय उपभोक्ता हज़ारों के बजाय प्रति मिनट लगभग तीन अनुरोध करता है। visibility timeout (60 सेकंड) को एक batch संसाधित करने के समय से आराम से अधिक होना चाहिए, वरना एक धीमा संदेश फिर से दिखता है और दो बार संसाधित होता है; idempotency key उसे हानिरहित बनाती है। और जब carrier कहता है “धीमे करो”, तो उपभोक्ता फिर से पूछने से पहले बस प्रतीक्षा करता है, जो अपने सबसे सरल रूप में [बैकप्रेशर](../बैकप्रेशर/) है।

## कब उपयोग करें

- उपभोक्ता की एक कठोर क्षमता सीमा है (एक दर-सीमित API, एक छोटा डेटाबेस कनेक्शन pool, एक single-threaded उपकरण) और उसे बाढ़ में नहीं डूबना चाहिए।
- आप batch प्रसंस्करण चाहते हैं: थोक inserts, थोक API कॉल, या आवधिक jobs जो जमा हुई चीज़ें ख़ाली करते हैं।
- उपभोग उपभोक्ता के कार्यक्रम पर शुरू और बंद होना चाहिए, उदाहरण के लिए एक रात्रिकालीन मिलान जो एक queue ख़ाली करता है और बाहर निकलता है।
- broker या protocol डिज़ाइन से pull-आधारित है, जैसे अपाचे काफ़्का, अमेज़न SQS, या गूगल क्लाउड Pub/Sub में pull सदस्यताएँ।
- आप अल्पकालिक workers (cron jobs, serverless आह्वान, batch containers) चलाते हैं जो एक लंबी-जीवित push सदस्यता नहीं रख सकते।

## कब उपयोग न करें

- latency बहुत कम होनी चाहिए और ट्रैफ़िक स्थिर है; एक push-आधारित [इवेंट-ड्रिवन कंज़्यूमर](../इवेंट-ड्रिवन-कंज़्यूमर/) polling round trip से बचता है।
- आप छोटे timeouts के साथ poll करेंगे क्योंकि broker में long polling नहीं। कसे polling loops CPU और, प्रति-अनुरोध मूल्य वाली सर्विस पर, पैसा बर्बाद करते हैं।
- आप पहले से जिस फ़्रेमवर्क का उपयोग करते हैं वह prefetch सीमाओं के साथ एक प्रबंधित listener container देता है। अपना loop लिखना उस काम को दोहराता है जो वह पहले से अच्छे से करता है।
- सोर्स बिल्कुल एक संदेश चैनल नहीं, उदाहरण के लिए एक डेटाबेस टेबल जिसे आप बदलावों के लिए poll करते हैं। एक टेबल poll करने के बजाय [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) पर विचार करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उपभोक्ता throughput नियंत्रित करता है; दबाया जाना असंभव | आगमन और प्रसंस्करण के बीच poll अंतराल तक latency जोड़ता है |
| स्वाभाविक batching और सरल प्रवाह नियंत्रण | ख़ाली polls की लागत अनुरोध, CPU, और कभी-कभी पैसा है |
| रोकना, बंद करना, या एक कार्यक्रम पर चलाना आसान | loop, पीछे हटना, और shutdown लॉजिक आपकी ज़िम्मेदारी हैं |
| अल्पकालिक प्रक्रियाओं और serverless फ़ंक्शनों के साथ काम करता है | एक रोकने वाला receive प्रतीक्षा करते समय एक thread या कनेक्शन बाँधता है |
| सरल मानसिक मॉडल: एक loop, समवर्तिता के बारे में सोचने की एक जगह | ख़राब चुने timeouts डुप्लिकेट प्रसंस्करण या धीमी पुनर्प्राप्ति पैदा करते हैं |

केंद्रीय तनाव प्रतिक्रियाशीलता और दक्षता के बीच है। अक्सर poll करें और आप जल्दी प्रतिक्रिया देते हैं लेकिन कई ख़ाली अनुरोधों के लिए भुगतान करते हैं; कम poll करें और आप संसाधन बचाते हैं लेकिन संदेशों को प्रतीक्षा करते छोड़ते हैं। long polling उस तनाव का अधिकांश हटा देती है, क्योंकि broker अनुरोध को तब तक खुला रखता है जब तक एक संदेश न दिखे, इसलिए जहाँ भी broker इसे सपोर्ट करे इसे प्राथमिकता दें। जो बचता है वह batch आकार का चुनाव है: बड़े batches throughput सुधारते हैं और ओवरहेड बाँटते हैं, जबकि छोटे batches latency और एक विफल batch का विस्फोट दायरा घटाते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हमेशा एक प्रतीक्षा समय सेट करें।** एक ख़ाली queue पर बिना प्रतीक्षा के एक receive तुरंत लौटता है; एक loop में, वह एक [busy-waiting](https://en.wikipedia.org/wiki/Busy_waiting) चक्कर बन जाता है। अगर broker में long polling नहीं, तो ख़ाली polls के बाद पीछे हटने के साथ sleep करें।
- **visibility या lock timeout को काम के अनुसार आकार दें।** timeout को सबसे धीमे यथार्थवादी batch से अधिक होना चाहिए। लंबे jobs के लिए, काम करते समय इसे बढ़ाएँ (SQS `ChangeMessageVisibility`, Azure Service Bus lock नवीनीकरण)।
- **प्रसंस्करण के बाद स्वीकृति दें, कभी पहले नहीं।** पहले स्वीकृति देना किसी भी crash को एक खोए संदेश में बदलता है। बाद में स्वीकृति देने का मतलब कम-से-कम-एक-बार डिलीवरी है, इसलिए उपभोक्ता को एक [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) के साथ जोड़ें।
- **ज़हरीले संदेश संभालें।** हमेशा विफल होने वाला संदेश हमेशा के लिए फिर से दिखेगा। डिलीवरी गिनें और कुछ प्रयासों के बाद उसे एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) पर ले जाएँ; अधिकांश brokers यह आपके लिए कर सकते हैं।
- **शालीनता से बंद करें।** polling रोकें, उड़ान में संदेशों को ख़त्म होने दें या उन्हें मुक्त करें, फिर बाहर निकलें। 20 सेकंड तक प्रतीक्षा करने के बजाय एक लंबित long poll रद्द करें।
- **pollers जोड़कर scale करें।** एक ही queue पर कई polling consumers [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) बन जाते हैं, और queue उनके बीच काम को स्वचालित रूप से संतुलित करती है।
- **loop को एक नक़ली चैनल से टेस्ट करें।** client inject करें ताकि टेस्ट scripted batches, ख़ाली polls, और त्रुटियाँ लौटा सकें, और स्वीकृतियों पर assert करें।

## ज्ञात उपयोग

- अमेज़न SQS केवल एक pull API (`ReceiveMessage` 20 सेकंड तक long polling के साथ) उजागर करता है; AWS Lambda का SQS एकीकरण भी एक प्रबंधित poller है जो आपकी ओर से उसे कॉल करता है।
- अपाचे काफ़्का उपभोक्ता pull-आधारित है: applications एक loop में `poll()` कॉल करते हैं, और Kafka डिज़ाइन दस्तावेज़ीकरण समझाता है कि push पर pull क्यों चुना गया।
- गूगल क्लाउड Pub/Sub push और streaming pull के साथ pull सदस्यताएँ देता है।
- स्प्रिंग इंटीग्रेशन एक कॉन्फ़िगर करने योग्य poller द्वारा चलाया एक `PollingConsumer` endpoint देता है।
- जकार्ता मैसेजिंग (पहले JMS) message consumers पर synchronous `receive()` और `receive(timeout)` देता है।
- अपाचे कैमल अपने polling consumer सपोर्ट के ज़रिए पैटर्न लागू करता है।

## संबंधित पैटर्न

- [इवेंट-ड्रिवन कंज़्यूमर](../इवेंट-ड्रिवन-कंज़्यूमर/): push-आधारित विकल्प, जहाँ messaging सिस्टम आपका कोड कॉल करता है।
- [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/): जो आपको मिलता है जब कई polling consumers एक ही queue पढ़ते हैं।
- [मैसेज एंडपॉइंट](../मैसेज-एंडपॉइंट/): एक चैनल से application के कनेक्शन का सामान्य विचार; एक polling consumer एक प्रकार है।
- [पॉइंट-टू-पॉइंट चैनल](../पॉइंट-टू-पॉइंट-चैनल/): वह queue जिसे एक polling consumer आमतौर पर पढ़ता है।
- [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/): ऐसे उपभोक्ताओं पर निर्भर है जो अपनी गति से खींचते हैं जबकि queue झटके सोखती है।
- [बैकप्रेशर](../बैकप्रेशर/): एक polling consumer अधिक न माँगकर अंतर्निहित रूप से backpressure लागू करता है।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): कम-से-कम-एक-बार polling से बनने वाली फिर से डिलीवरी को सुरक्षित बनाता है।
- [ट्रांज़ैक्शनल क्लाइंट](../ट्रांज़ैक्शनल-क्लाइंट/): receive, process, और acknowledge को एक transaction में लपेटता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। अध्याय 10, “Messaging Endpoints”।
- Gregor Hohpe और Bobby Woolf, “Polling Consumer”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/PollingConsumer.html>
- Amazon Web Services, “Amazon SQS short and long polling”, Amazon SQS Developer Guide। <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-short-and-long-polling.html>
- Amazon Web Services, “Amazon SQS visibility timeout”, Amazon SQS Developer Guide। <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html>
- Apache Kafka दस्तावेज़ीकरण, “Design”। <https://kafka.apache.org/documentation/#design>
- Google Cloud, “Pull subscriptions”, Pub/Sub दस्तावेज़ीकरण। <https://cloud.google.com/pubsub/docs/pull>
- Spring Integration संदर्भ दस्तावेज़ीकरण, “Polling Consumer”। <https://docs.spring.io/spring-integration/reference/polling-consumer.html>
- Apache Camel दस्तावेज़ीकरण, “Polling Consumer”। <https://camel.apache.org/components/latest/eips/polling-consumer.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017। अध्याय 11 message brokers और उपभोक्ता प्रवाह नियंत्रण पर चर्चा करता है।
- Wikipedia, “Polling (computer science)”। <https://en.wikipedia.org/wiki/Polling_(computer_science)>
