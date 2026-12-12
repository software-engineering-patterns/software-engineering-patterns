---
title: स्मार्ट प्रॉक्सी
slug: स्मार्ट-प्रॉक्सी
category: enterprise-integration
kind: pattern
summary: एक request-reply सर्विस तक जाने वाले request संदेशों को बीच में रोकें, अनुरोधकर्ता के return address को अपने से बदलें, और हर reply को वहाँ आगे भेजें जहाँ उसे जाना था, ताकि आप बातचीत का अवलोकन या समायोजन कर सकें।
aliases:
  - स्मार्ट प्रॉक्सी
  - बुद्धिमान प्रतिनिधि
  - Smart Proxy
tags:
  - messaging
  - system-management
  - request-reply
  - observability
related:
  - रिक्वेस्ट-रिप्लाई
  - रिटर्न-एड्रेस
  - कोरिलेशन-आइडेंटिफ़ायर
  - वायर-टैप
  - डिटूर
  - प्रॉक्सी
  - मैसेज-स्टोर
  - कंट्रोल-बस
---
# स्मार्ट प्रॉक्सी

## सारांश

एक smart proxy एक ऐसी messaging सर्विस के सामने बैठता है जो अनुरोधकर्ता द्वारा नामित किसी भी चैनल पर requests का उत्तर देती है। यह हर request का [रिटर्न एड्रेस](../रिटर्न-एड्रेस/) दर्ज करता है, उसे proxy के स्वामित्व वाले एक reply चैनल से बदलता है, और जब reply वापस आता है, तो उसे मूल पते पर आगे भेजता है। क्योंकि proxy हर बातचीत के दोनों आधे देखता है, यह response समय माप सकता है, विफलताएँ गिन सकता है, जोड़ियाँ log कर सकता है, या replies को समृद्ध कर सकता है, सब कुछ अनुरोधकर्ता या सर्विस को बदले बिना।

## उद्देश्य

एक ऐसी सर्विस के लिए request-reply ट्रैफ़िक का पता लगाएँ, मापें, या संशोधित करें जो अनुरोधकर्ता-प्रदत्त return address पर replies भेजती है, जिसे एक निश्चित output चैनल पर एक सरल टैप नहीं देख सकता।

## समस्या

मान लीजिए एक logistics कंपनी अपने message broker पर एक shipping-दर सर्विस चलाती है। गोदाम, वेब स्टोर, और कॉल-सेंटर application सभी `rates.requests` queue पर `RateRequest` संदेश भेजते हैं। [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/) पैटर्न का पालन करते हुए, हर अनुरोधकर्ता अपनी निजी queue का नाम देने वाला एक reply-to header शामिल करता है, और दर सर्विस हर उत्तर वहाँ प्रकाशित करती है।

संचालन टीम के पास देखने के लिए एक service-level agreement है: 95 प्रतिशत quotes 500 मिलीसेकंड के भीतर। इसे जाँचने के लिए, उन्हें हर request और उसके reply के बीच का समय चाहिए। request queue पर एक [वायर टैप](../वायर-टैप/) requests देखता है। लेकिन वे replies को कहाँ टैप करें? कोई अकेला reply चैनल नहीं। हर अनुरोधकर्ता का अपना है, कुछ अस्थायी queues हैं जो केवल एक कनेक्शन के जीवनकाल के लिए मौजूद हैं, और नए अनुरोधकर्ता किसी के संचालन को बताए बिना दिखाई देते हैं। उन सभी को टैप करना असंभव है, और दर सर्विस को समय डेटा भी प्रकाशित करने के लिए बदलने का मतलब एक विशुद्ध परिचालन चिंता के लिए दूसरी टीम के स्वामित्व वाली सर्विस को छूना है।

वही संरचना अन्य उपयोगी चीज़ों को रोकती है: debugging के लिए पूरी request-reply जोड़ियाँ log करना, एक महँगी सर्विस के सामने एक cache जोड़ना, या हर reply पर एक वर्ज़न header लगाना। हर एक को एक ऐसा घटक चाहिए जो request और मेल खाते reply को साथ देखे।

## संदर्भ और प्रभावी कारक

- **replies बिखरे हैं।** [रिटर्न एड्रेस](../रिटर्न-एड्रेस/) पैटर्न हर अनुरोधकर्ता को अपना reply चैनल चुनने देता है, जो अनुरोधकर्ताओं के लिए अच्छा है और एक केंद्रीय दृश्य चाहने वाले किसी के लिए बुरा।
- **सर्विस और उसके clients को नहीं बदलना चाहिए।** instrumentation एक परिचालन ज़रूरत है; इसे हर पक्ष में कोड बदलाव की आवश्यकता नहीं होनी चाहिए।
- **correlation आवश्यक है।** एक reply को उसके request से जोड़ने के लिए, आपको सर्विस से होकर ढोया एक स्थिर [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/) चाहिए।
- **proxy एक hop जोड़ता है।** हर request और reply अब एक और घटक पार करता है, जो latency ख़र्च करता है और एक विफलता बिंदु जोड़ता है।
- **स्टेट को कहीं रहना होगा।** request और reply के बीच, proxy को मूल return address याद रखना होगा। वह स्मृति खो सकती है, असीमित बढ़ सकती है, और scaling को जटिल बनाती है।

## समाधान

अनुरोधकर्ताओं और सर्विस के बीच एक smart proxy डालें। अनुरोधकर्ता उसी तार्किक request चैनल पर भेजते रहते हैं, लेकिन proxy उसका उपभोग करता है। हर request के लिए, proxy:

1. मूल return address (और कोई भी डेटा जो उसे चाहिए, जैसे एक timestamp) को संदेश के correlation पहचानकर्ता से keyed संग्रहीत करता है।
2. return address को proxy के अपने reply चैनल से बदलता है।
3. request को सर्विस के वास्तविक input चैनल पर आगे भेजता है।

सर्विस, हमेशा की तरह, संदेश में दिए पते पर उत्तर देती है, जो अब proxy का reply चैनल है। हर reply के लिए, proxy correlation पहचानकर्ता से संग्रहीत प्रविष्टि खोजता है, अपना काम करता है (latency दर्ज करना, जोड़ी log करना, reply रूपांतरित करना), और reply को मूल return address पर आगे भेजता है।

प्रतिभागी हैं:

- **अनुरोधकर्ता।** अपरिवर्तित। वे एक return address के साथ requests भेजते हैं और वहाँ replies की प्रतीक्षा करते हैं।
- **Smart proxy।** request आने वाले पक्ष, एक निजी reply चैनल, और लंबित बातचीत की एक तालिका का मालिक है।
- **सर्विस।** अपरिवर्तित। यह जो भी return address प्राप्त करे उसका सम्मान करती है और correlation पहचानकर्ता को replies पर कॉपी करती है।
- **लंबित बातचीत तालिका।** correlation पहचानकर्ता को मूल return address और metadata से मैप करती है, एक समय सीमा के साथ।
- **माप गंतव्य।** जहाँ भी proxy रिपोर्ट करता है: metrics, एक [मैसेज स्टोर](../मैसेज-स्टोर/), या [कंट्रोल बस](../कंट्रोल-बस/)।

इसे Gang of Four के object-oriented [प्रॉक्सी](../प्रॉक्सी/) से भ्रमित न करें। दोनों किसी चीज़ की जगह खड़े होते हैं और कॉल आगे भेजते हैं, और GoF Proxy का “smart reference” रूप उसी भावना में हिसाब-किताब जोड़ता है। अंतर यह है कि एक smart proxy asynchronous संदेशों पर काम करता है और उसे replies को एक ऐसे गंतव्य पर लौटाने की समस्या हल करनी होती है जिसे उसने फिर से लिखा। एक [एम्बेसडर](../एम्बेसडर/) बाहर जाने वाली नेटवर्क कॉल के लिए एक deployment-स्तर out-of-process proxy है; यह synchronous protocols के लिए एक समान भूमिका निभाता है, जहाँ reply उसी कनेक्शन पर वापस आता है और पते की समस्या मौजूद नहीं।

## संरचना

```mermaid
sequenceDiagram
    participant W as Warehouse (requestor)
    participant P as Smart proxy
    participant S as Rate service
    W->>P: RateRequest (reply-to: warehouse.replies, corr: 81)
    Note over P: store 81 -> warehouse.replies, t0
    P->>S: RateRequest (reply-to: proxy.replies, corr: 81)
    S->>P: RateQuote (corr: 81) on proxy.replies
    Note over P: look up 81, record t1 - t0
    P->>W: RateQuote (corr: 81) on warehouse.replies
```

अनुरोधकर्ता उसी चैनल को संबोधित करता है जो उसने हमेशा किया; संचालन ने बस उस चैनल को सर्विस के बजाय proxy की ओर इंगित किया है। proxy केवल return address फिर से लिखता है, सर्विस proxy को उत्तर देती है, और proxy मूल गंतव्य बहाल करता है। reply आगे भेजे जाने पर लंबित प्रविष्टि हटा दी जाती है, या समय पर कोई reply न आने पर समाप्त हो जाती है।

## उदाहरण

broker client एक न्यूनतम interface के रूप में अमूर्त है। proxy लंबित बातचीत को एक समय सीमा के साथ memory में रखता है, latency और timeouts रिपोर्ट करता है, और replies आगे भेजता है।

```typescript
export interface Message<T = unknown> {
  messageId: string;
  correlationId: string;
  replyTo?: string;
  headers: Record<string, string>;
  body: T;
}

export interface Broker {
  send(channel: string, message: Message): Promise<void>;
  subscribe(channel: string, handler: (message: Message) => Promise<void>): void;
}

export interface ProxyMetrics {
  recordLatency(service: string, ms: number): void;
  recordTimeout(service: string): void;
  recordOrphanReply(service: string): void;
}

interface PendingExchange {
  originalReplyTo: string;
  sentAt: number;
  timer: ReturnType<typeof setTimeout>;
}

export interface SmartProxyOptions {
  serviceName: string;
  inboundChannel: string;  // where requestors send
  serviceChannel: string;  // the real service input
  proxyReplyChannel: string;
  replyTimeoutMs: number;
  now?: () => number;
}

export class SmartProxy {
  private readonly pending = new Map<string, PendingExchange>();
  private readonly now: () => number;

  constructor(
    private readonly broker: Broker,
    private readonly metrics: ProxyMetrics,
    private readonly options: SmartProxyOptions,
  ) {
    this.now = options.now ?? Date.now;
  }

  start(): void {
    this.broker.subscribe(this.options.inboundChannel, (m) => this.onRequest(m));
    this.broker.subscribe(this.options.proxyReplyChannel, (m) => this.onReply(m));
  }

  private async onRequest(request: Message): Promise<void> {
    if (!request.replyTo) {
      // One-way message: nothing to correlate, pass it through.
      await this.broker.send(this.options.serviceChannel, request);
      return;
    }
    if (this.pending.has(request.correlationId)) {
      // A redelivered request: keep the original timing, forward again.
      await this.broker.send(this.options.serviceChannel, {
        ...request,
        replyTo: this.options.proxyReplyChannel,
      });
      return;
    }

    const timer = setTimeout(() => {
      if (this.pending.delete(request.correlationId)) {
        this.metrics.recordTimeout(this.options.serviceName);
      }
    }, this.options.replyTimeoutMs);

    this.pending.set(request.correlationId, {
      originalReplyTo: request.replyTo,
      sentAt: this.now(),
      timer,
    });

    try {
      await this.broker.send(this.options.serviceChannel, {
        ...request,
        replyTo: this.options.proxyReplyChannel,
      });
    } catch (error) {
      clearTimeout(timer);
      this.pending.delete(request.correlationId);
      throw error; // let the broker redeliver the original request
    }
  }

  private async onReply(reply: Message): Promise<void> {
    const exchange = this.pending.get(reply.correlationId);
    if (!exchange) {
      // Late reply after timeout, or a reply from before a proxy restart.
      this.metrics.recordOrphanReply(this.options.serviceName);
      return;
    }

    this.metrics.recordLatency(this.options.serviceName, this.now() - exchange.sentAt);
    await this.broker.send(exchange.originalReplyTo, {
      ...reply,
      replyTo: undefined,
      headers: { ...reply.headers, "x-proxied-by": "rates-smart-proxy" },
    });

    clearTimeout(exchange.timer);
    this.pending.delete(reply.correlationId);
  }

  get inFlight(): number {
    return this.pending.size;
  }
}
```

इसे जोड़ना कॉन्फ़िगरेशन का मामला है। संचालन `rates.requests` को proxy की ओर फिर से इंगित करता है और सर्विस को एक नई input queue पर ले जाता है।

```typescript
declare const broker: Broker;

const latencies: number[] = [];

const proxy = new SmartProxy(
  broker,
  {
    recordLatency: (_service, ms) => latencies.push(ms),
    recordTimeout: (service) => console.warn(`${service}: reply timed out`),
    recordOrphanReply: (service) => console.warn(`${service}: reply with no pending request`),
  },
  {
    serviceName: "shipping-rates",
    inboundChannel: "rates.requests",
    serviceChannel: "rates.service.in",
    proxyReplyChannel: "rates.proxy.replies",
    replyTimeoutMs: 5_000,
  },
);
proxy.start();

function p95(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0;
}

setInterval(() => {
  console.info(`shipping-rates p95=${p95(latencies)}ms inFlight=${proxy.inFlight}`);
  latencies.length = 0;
}, 60_000);
```

दो विवरण ध्यान देने योग्य हैं। लंबित प्रविष्टि request आगे भेजे जाने से पहले बनाई जाती है, इसलिए एक बहुत तेज़ reply proxy के उसकी अपेक्षा जानने से पहले नहीं पहुँच सकता। और बिना लंबित प्रविष्टि वाले replies गिने जाते हैं, चुपचाप गिराए नहीं जाते: एक बढ़ती अनाथ गिनती अक्सर पहला संकेत है कि timeout बहुत छोटा है या proxy restart हुआ।

## कब उपयोग करें

- आपको एक ऐसी messaging सर्विस के लिए [response time](https://en.wikipedia.org/wiki/Response_time_(technology)) या त्रुटि-दर metrics चाहिए जिसके replies अनुरोधकर्ता-चुने चैनलों पर जाते हैं।
- आप अनुरोधकर्ताओं या सर्विस को बदले बिना debugging या ऑडिटिंग के लिए पूरी request-reply जोड़ियाँ log करना चाहते हैं।
- आप replies में एक जगह एक cross-cutting व्यवहार जोड़ना चाहते हैं, जैसे caching, header लगाना, या फ़ॉर्मेट अनुकूलन।
- आप एक अनुबंध के विरुद्ध एक तृतीय-पक्ष सर्विस की [quality of service](https://en.wikipedia.org/wiki/Quality_of_service) सत्यापित कर रहे हैं।
- सर्विस और उसके अनुरोधकर्ता अलग टीमों के स्वामित्व में हैं, और किसी को भी परिचालन instrumentation नहीं ढोना चाहिए।

## कब उपयोग न करें

- सर्विस सभी replies एक निश्चित चैनल पर प्रकाशित करती है। request और reply चैनलों पर एक [वायर टैप](../वायर-टैप/) सरल है।
- बातचीत synchronous HTTP या RPC (remote procedure call) है। middleware, एक service mesh, या एक [एम्बेसडर](../एम्बेसडर/) उपयोग करें; reply पहले से उसी कनेक्शन पर लौटता है।
- सर्विस correlation पहचानकर्ता प्रसारित नहीं करती। पहले उसे ठीक करें, वरना proxy संदेशों को जोड़ नहीं सकता।
- distributed tracing पहले से पथ कवर करता है और आपको आवश्यक latency देता है।
- latency बजट इतने तंग हैं कि हर तरफ़ एक अतिरिक्त broker hop अस्वीकार्य है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अनुरोधकर्ताओं या सर्विस को बदले बिना हर बातचीत के दोनों आधे देखता है | दो broker hops और उनकी latency जोड़ता है |
| माप और cross-cutting reply प्रबंधन को केंद्रीकृत करता है | एक नया stateful घटक जो विफल हो सकता है और लंबित प्रविष्टियाँ खो सकता है |
| अस्थायी या निजी reply queues उपयोग करने वाले अनुरोधकर्ताओं के साथ काम करता है | scale out करने के लिए साझा स्टेट या reply चैनल के लिए affinity चाहिए |
| timeouts के ज़रिए धीमे और खोए replies का पता लगाता है | एक timeout के बाद देर से आए replies को एक नीति चाहिए: आगे भेजें, गिराएँ, या dead-letter करें |
| कॉन्फ़िगरेशन के ज़रिए डाला और हटाया जा सकता है | शुरू से अंत तक सही correlation पहचानकर्ताओं पर निर्भर है |

केंद्रीय तनाव दृश्यता और सरलता के बीच है। जब replies बिखरे हों तो request-reply जोड़ियाँ देखने का smart proxy एकमात्र तरीक़ा है, लेकिन यह हर request के महत्वपूर्ण पथ में एक stateful घटक रखता है। उस घटक को छोटा रखें। एक proxy जो केवल मापता और आगे भेजता है उस पर भरोसा करना आसान है; एक जो caching, routing, और रूपांतरण लॉजिक बढ़ाता है वह अपने आप में एक सर्विस बन जाता है, और तब उसे एक के रूप में डिज़ाइन किया जाना चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **तय करें कि proxy restart पर क्या होता है।** in-memory लंबित स्टेट खो जाती है। या तो अनाथ replies का एक झटका स्वीकार करें (और तय करें कि मूल return address को एक header में ढोकर उन्हें फिर भी आगे भेजें या नहीं), या लंबित प्रविष्टियों को एक साझा भंडार में रखें।
- **पते को संदेश में ढोना।** एक stateless रूप मूल return address को आगे भेजे गए request पर एक कस्टम header में रखता है। यह केवल तब काम करता है जब सर्विस headers को replies पर कॉपी करती है, जो कई नहीं करतीं।
- **Scaling।** कई proxy इंस्टेंस के साथ, या तो एक साझा लंबित तालिका उपयोग करें या हर इंस्टेंस को अपना reply चैनल दें ताकि replies उस इंस्टेंस पर वापस आएँ जो स्टेट रखता है।
- **देर से आए replies।** अनुरोधकर्ता के हार मानने के बाद एक reply आगे भेजना भ्रम पैदा कर सकता है, इसलिए कई टीमें इसके बजाय देर से आए replies को एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) पर भेजती हैं।
- **इसे एक detour के साथ उपयोग करें।** proxy को एक [डिटूर](../डिटूर/) के साथ जोड़ें ताकि संचालन [कंट्रोल बस](../कंट्रोल-बस/) के ज़रिए instrumentation चालू और बंद कर सके।
- **टेस्टिंग।** घड़ी inject करें, `send` resolve होने से पहले आता एक reply, timeout के बाद एक reply, और उसी correlation पहचानकर्ता के साथ फिर से पहुँचाया एक request simulate करें।

## ज्ञात उपयोग

- *Enterprise Integration Patterns* में, सिस्टम प्रबंधन केस स्टडी loan broker को एक smart proxy से instrument करती है जो हर client का return address संग्रहीत करता है, replies को एक निश्चित चैनल पर भेजता है, और response समय मापने के लिए उन्हें correlate करता है।
- अपाचे कैमल, स्प्रिंग इंटीग्रेशन, और समान integration फ़्रेमवर्क वे building blocks (request-reply बातचीत, reply-to headers, correlation) देते हैं जिनसे टीमें smart proxies जोड़ती हैं; उनमें से कोई एक समर्पित उत्पाद सुविधा नहीं, इसलिए इन्हें तैयार कार्यान्वयनों के बजाय building blocks मानें।

## संबंधित पैटर्न

- [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/): वह बातचीत जिसे smart proxy instrument करता है।
- [रिटर्न एड्रेस](../रिटर्न-एड्रेस/): वह header जिसे proxy फिर से लिखता और बहाल करता है।
- [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/): proxy एक reply को उसके request से कैसे जोड़ता है।
- [वायर टैप](../वायर-टैप/): सरल, stateless विकल्प जब replies एक निश्चित चैनल उपयोग करते हैं।
- [डिटूर](../डिटूर/): ट्रैफ़िक को proxy से केवल तब route करता है जब आप चाहें।
- [प्रॉक्सी](../प्रॉक्सी/): in-process कॉल के लिए object-oriented पूर्वज।
- [एम्बेसडर](../एम्बेसडर/): synchronous नेटवर्क कॉल के लिए out-of-process proxy।
- [मैसेज स्टोर](../मैसेज-स्टोर/): proxy द्वारा देखी request-reply जोड़ियों का एक स्वाभाविक गंतव्य।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Smart Proxy”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/SmartProxy.html>
- Gregor Hohpe और Bobby Woolf, “Loan Broker System Management”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/SystemManagementExample.html>
- Gregor Hohpe और Bobby Woolf, “Return Address”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ReturnAddress.html>
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Proxy पैटर्न और उसका smart reference रूप।
- Microsoft, “Ambassador pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/ambassador>
- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 6, “Monitoring Distributed Systems”। <https://sre.google/sre-book/monitoring-distributed-systems/>
- Wikipedia, “Proxy server”। <https://en.wikipedia.org/wiki/Proxy_server>
