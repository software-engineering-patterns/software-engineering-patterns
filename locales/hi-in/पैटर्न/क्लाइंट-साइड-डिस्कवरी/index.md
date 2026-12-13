---
title: क्लाइंट-साइड डिस्कवरी
slug: क्लाइंट-साइड-डिस्कवरी
category: microservices
kind: pattern
summary: कॉल करने वाली सर्विस स्वयं एक सर्विस रजिस्ट्री को query करती है और अपने load-balancing लॉजिक से चुनती है कि किस instance को कॉल करना है।
aliases:
  - क्लाइंट-साइड डिस्कवरी
  - क्लाइंट-पक्ष खोज
  - क्लाइंट-पक्ष लोड संतुलन
  - Client-Side Discovery
  - Client-Side Service Discovery
  - Client-Side Load Balancing
tags:
  - microservices
  - service-discovery
  - load-balancing
  - distributed-systems
related:
  - सर्विस-रजिस्ट्री
  - सर्वर-साइड-डिस्कवरी
  - सेल्फ़-रजिस्ट्रेशन
  - सर्किट-ब्रेकर
  - रीट्राई
  - माइक्रोसर्विस-चेसिस
  - सर्विस-मेश
---
# क्लाइंट-साइड डिस्कवरी

## सारांश

क्लाइंट-पक्ष खोज में, request करने वाली सर्विस एक [सर्विस रजिस्ट्री](../सर्विस-रजिस्ट्री/) में लक्ष्य के उपलब्ध instances खोजती है, एक [load-balancing](https://en.wikipedia.org/wiki/Load_balancing_(computing)) एल्गोरिदम से एक चुनती है, और उसे सीधे कॉल करती है। request पथ में कोई router या load balancer नहीं है। बुद्धिमत्ता हर client के अंदर एक library में रहती है।

## अन्य नाम

क्लाइंट-पक्ष सर्विस खोज (Client-Side Service Discovery)। load-balancing वाले आधे हिस्से को अक्सर क्लाइंट-पक्ष लोड संतुलन (client-side load balancing) कहा जाता है, जैसे नेटफ़्लिक्स रिबन या जीआरपीसी की client load-balancing नीतियों में।

## उद्देश्य

एक सर्विस को बिना किसी मध्यस्थ hop के दूसरी सर्विस के स्वस्थ instances खोजने और कॉल करने दें, साथ ही कॉलर को उनमें से चुनने के तरीक़े पर पूरा नियंत्रण दें।

## समस्या

एक Shipping सर्विस parcels का मूल्य तय करने के लिए एक Rates सर्विस को कॉल करती है, चरम पर लगभग 2,000 बार प्रति सेकंड। Rates सर्विस तीन availability zones में फैले बारह instances चलाती है, और बेड़ा हर तैनाती के दौरान बदलता है।

उनके बीच एक load balancer रखना एक नेटवर्क hop और provision करने और भुगतान करने को एक और component जोड़ता है, और उस load balancer को अभी भी सीखना होगा कि कौन से Rates instances मौजूद हैं। यह कॉलर के लिए हर निर्णय भी लेता है: यह नहीं जान सकता कि यह विशेष Shipping instance cross-zone डेटा स्थानांतरण शुल्क से बचने के लिए अपने zone में रहना पसंद करेगा, या कि उसे एक ऐसे instance से बचना चाहिए जिसने इस कॉलर को लगातार तीन त्रुटियाँ लौटाई हैं। Shipping टीम Rates को जितना संभव हो सीधे कॉल करना चाहती है, स्मार्ट instance चयन के साथ, और फिर भी instances के प्रकट होने और ग़ायब होने से निपटना चाहती है।

## संदर्भ और प्रभावी कारक

- **instances चलते हैं।** पते scaling और तैनातियों के साथ बदलते हैं, इसलिए उन्हें runtime पर खोजना होगा।
- **हर hop की लागत है।** एक मध्यस्थ latency, क्षमता योजना, और एक विफलता बिंदु जोड़ता है।
- **कॉलर ऐसी चीज़ें जानते हैं जो एक केंद्रीय balancer नहीं जानता**: उनका अपना zone, प्रति instance उनकी हाल की त्रुटि दरें, request affinity keys।
- **हर client को लॉजिक चाहिए।** हर सर्विस में discovery कोड का मतलब प्रति भाषा एक library और समन्वित upgrades।
- **registry से युग्मन।** registry से बात करने वाले clients उसके API और उपलब्धता से बँधे हैं।

## समाधान

हर कॉल करने वाली सर्विस में एक discovery client embed करें। यह चार काम करता है:

1. **Resolve**: लक्ष्य सर्विस के स्वस्थ instances के लिए registry को query करें, version या zone जैसे metadata से filtered।
2. **Cache और ताज़ा करें**: instance सूची को memory में रखें और उसे polling या watch सूचनाओं से अपडेट करें, ताकि lookups हर कॉल पर registry तक न पहुँचें।
3. **चुनें**: एक load-balancing रणनीति से प्रति request एक instance चुनें: round robin, random, सबसे कम बकाया requests, “power of two choices”, zone वरीयता, या affinity के लिए [कंसिस्टेंट हैशिंग](../कंसिस्टेंट-हैशिंग/)।
4. **वापस रिपोर्ट करें**: प्रति-instance विफलताओं को ट्रैक करें और ग़लत व्यवहार करने वाले instances को अस्थायी रूप से छोड़ें (outlier निष्कासन), सुरक्षित होने पर request को एक अलग instance पर फिर से आज़माते हुए।

instances स्वयं [सेल्फ़ रजिस्ट्रेशन](../सेल्फ़-रजिस्ट्रेशन/) या [थर्ड-पार्टी रजिस्ट्रेशन](../थर्ड-पार्टी-रजिस्ट्रेशन/) के ज़रिए registry में आते हैं; क्लाइंट-पक्ष खोज केवल lookup पक्ष है।

प्रतिभागी हैं:

- **सर्विस रजिस्ट्री**: instance स्थानों का स्रोत।
- **Discovery client**: कॉलर में library जो सूची cache करती है और बदलावों पर नज़र रखती है।
- **Load balancer (in process)**: चयन रणनीति।
- **कॉलर**: बिज़नेस कोड, जो “rates” माँगता है और एक ठोस पता पाता है।
- **सर्विस instances**: लक्ष्य, सीधे कॉल किए गए।

[सर्वर-साइड डिस्कवरी](../सर्वर-साइड-डिस्कवरी/) से अंतर इस लॉजिक का स्थान है। यहाँ, यह हर client प्रक्रिया के अंदर चलता है। वहाँ, यह एक router या load balancer में चलता है जिसे clients एक निश्चित पते से कॉल करते हैं।

## संरचना

```mermaid
flowchart LR
    subgraph Shipping["Shipping service instance"]
        BL[Business code] --> DC[Discovery client<br/>cache + load balancer]
    end
    REG[(Service registry)]
    DC -- "watch(rates)" --> REG
    R1[Rates 10.0.1.5]
    R2[Rates 10.0.2.9]
    R3[Rates 10.0.3.4]
    R1 -. register .-> REG
    R2 -. register .-> REG
    R3 -. register .-> REG
    DC -- "direct HTTP call" --> R2
```

instances registry के साथ पंजीकृत होते हैं। Shipping में discovery client Rates instances की एक cached, watched कॉपी रखता है। हर कॉल के लिए, यह स्थानीय रूप से एक instance चुनता है और request सीधे उसे भेजता है। registry से पृष्ठभूमि में परामर्श होता है, request पथ में नहीं।

## उदाहरण

यह discovery client registry से instances cache करता है, कॉलर के अपने zone को प्राथमिकता देता है, in-flight requests पर आधारित “power of two choices” रणनीति उपयोग करता है, लगातार विफलताओं के बाद instances को निष्कासित करता है, और idempotent requests को एक अलग instance पर फिर से आज़माता है।

```typescript
interface Instance {
  id: string;
  url: string; // e.g. "http://10.0.2.9:8080"
  zone: string;
}

interface RegistryClient {
  // Long-polls until the list changes after knownIndex; returns the new list and index.
  watch(service: string, knownIndex: number): Promise<{ instances: Instance[]; index: number }>;
}

interface InstanceStats {
  inFlight: number;
  consecutiveFailures: number;
  ejectedUntil: number;
}

export class NoInstanceAvailableError extends Error {
  constructor(service: string) {
    super(`No available instance of ${service}`);
    this.name = "NoInstanceAvailableError";
  }
}

export class DiscoveryClient {
  private instances: Instance[] = [];
  private readonly stats = new Map<string, InstanceStats>();
  private ready: Promise<void>;
  private stopped = false;

  constructor(
    private readonly registry: RegistryClient,
    private readonly service: string,
    private readonly localZone: string,
    private readonly maxFailures = 3,
    private readonly ejectionMs = 30_000,
  ) {
    this.ready = this.refreshLoop();
  }

  private refreshLoop(): Promise<void> {
    let index = -1;
    let resolveReady!: () => void;
    const firstLoad = new Promise<void>((r) => (resolveReady = r));
    void (async () => {
      while (!this.stopped) {
        try {
          const result = await this.registry.watch(this.service, index);
          this.instances = result.instances; // keep the old list if the registry fails
          index = result.index;
          resolveReady();
        } catch {
          await new Promise((r) => setTimeout(r, 2_000));
        }
      }
    })();
    return firstLoad;
  }

  private statsFor(id: string): InstanceStats {
    let s = this.stats.get(id);
    if (!s) this.stats.set(id, (s = { inFlight: 0, consecutiveFailures: 0, ejectedUntil: 0 }));
    return s;
  }

  private choose(exclude: Set<string>): Instance {
    const now = Date.now();
    const usable = this.instances.filter((i) => !exclude.has(i.id) && this.statsFor(i.id).ejectedUntil <= now);
    const local = usable.filter((i) => i.zone === this.localZone);
    const pool = local.length > 0 ? local : usable;
    if (pool.length === 0) throw new NoInstanceAvailableError(this.service);

    // Power of two choices: sample two, take the one with fewer requests in flight.
    const a = pool[Math.floor(Math.random() * pool.length)]!;
    const b = pool[Math.floor(Math.random() * pool.length)]!;
    return this.statsFor(a.id).inFlight <= this.statsFor(b.id).inFlight ? a : b;
  }

  async request(path: string, init: RequestInit = {}, attempts = 2): Promise<Response> {
    await this.ready;
    const idempotent = ["GET", "HEAD", "PUT", "DELETE"].includes(init.method ?? "GET");
    const tried = new Set<string>();
    let lastError: unknown;

    for (let attempt = 0; attempt < (idempotent ? attempts : 1); attempt++) {
      const instance = this.choose(tried);
      tried.add(instance.id);
      const s = this.statsFor(instance.id);
      s.inFlight++;
      try {
        const res = await fetch(instance.url + path, { ...init, signal: AbortSignal.timeout(1_000) });
        if (res.status >= 500) throw new Error(`${instance.id} returned ${res.status}`);
        s.consecutiveFailures = 0;
        return res;
      } catch (err) {
        lastError = err;
        if (++s.consecutiveFailures >= this.maxFailures) {
          s.ejectedUntil = Date.now() + this.ejectionMs;
          s.consecutiveFailures = 0;
        }
      } finally {
        s.inFlight--;
      }
    }
    throw lastError;
  }

  stop(): void {
    this.stopped = true;
  }
}

// Usage inside the Shipping service
declare const registry: RegistryClient;
const rates = new DiscoveryClient(registry, "rates", process.env.ZONE ?? "us-east-1a");

const res = await rates.request("/quotes?from=10115&to=80331&weightGrams=2300");
const quote = (await res.json()) as { carrier: string; priceCents: number };
console.log(`Cheapest: ${quote.carrier} at ${quote.priceCents / 100} EUR`);
```

बिज़नेस कोड “rates” और एक path माँगता है; बाक़ी सब library का काम है। registry कभी request पथ में नहीं है, और अगर वह पहुँच से बाहर हो जाए, तो client अपनी अंतिम ज्ञात सूची उपयोग करता रहता है। एक वास्तविक सिस्टम इसे प्रति instance या प्रति सर्विस एक [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) के साथ और पुनःप्रयासों के बीच backoff के साथ जोड़ेगा।

## कब उपयोग करें

- सर्विसों के बीच latency और throughput इतने मायने रखते हैं कि एक अतिरिक्त proxy hop अवांछित है।
- कॉलरों को अपने routing निर्णय लेने से लाभ होता है: zone affinity, key द्वारा sticky routing, प्रति-कॉलर outlier पहचान।
- आपकी सर्विसें एक या दो भाषाओं में लिखी हैं, इसलिए एक साझा discovery library (या एक [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/)) व्यावहारिक है।
- आप पहले से Eureka या Consul जैसी एक registry और उसके साथ एकीकृत एक framework, जैसे Spring Cloud, चलाते हैं।
- आप लंबे समय तक चलने वाले connections के साथ gRPC उपयोग करते हैं, जहाँ एक proxy पर प्रति-connection load balancing भार को ख़राब तरीक़े से फैलाता है।

## कब उपयोग न करें

- सर्विसें कई भाषाओं में लिखी हैं; हर एक के लिए समकक्ष, अच्छी तरह से टेस्ट की गई discovery libraries बनाए रखना महँगा है।
- आपका प्लेटफ़ॉर्म आपको पहले से [सर्वर-साइड डिस्कवरी](../सर्वर-साइड-डिस्कवरी/) देता है, उदाहरण के लिए Kubernetes Services या एक cloud load balancer, और उसका व्यवहार पर्याप्त अच्छा है।
- आप एक [सर्विस मेश](../सर्विस-मेश/) चलाते हैं। sidecar proxy प्रक्रिया के बाहर discovery और balancing करता है, इसलिए application को एक सादा स्थानीय पता उपयोग करना चाहिए।
- clients आपके नियंत्रण से बाहर हैं (browsers, mobile apps, साझेदार); उन्हें एक [API गेटवे](../api-गेटवे/) जैसे एक स्थिर endpoint को कॉल करना चाहिए।
- आप चाहते हैं कि सुरक्षा टीमें हर client library पर उन्हें लागू करने का भरोसा करने के बजाय ट्रैफ़िक नीतियों को केंद्रीय रूप से नियंत्रित करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| चलाने को कोई अतिरिक्त नेटवर्क hop या proxy नहीं | discovery लॉजिक हर client में, हर भाषा में मौजूद होना चाहिए |
| कॉलर स्मार्ट, context-जागरूक load-balancing निर्णय लेते हैं | clients registry के API और अर्थ से जुड़े हैं |
| कोई केंद्रीय load balancer bottleneck नहीं | library upgrades के लिए हर कॉलर को फिर से तैनात करना होता है |
| gRPC जैसे लंबे समय तक चलने वाले connections के साथ अच्छा काम करता है | नीति (timeouts, पुनःप्रयास, TLS) कई सर्विसों में बिखरी है |

केंद्रीय तनाव नियंत्रण बनाम एकरूपता है। discovery को client में रखना हर कॉलर को सबसे अधिक जानकारी और सबसे छोटा पथ देता है, लेकिन यह infrastructure के एक टुकड़े को application कोड में भी बदलता है जिसे हर टीम ढोती है और हर भाषा फिर से लागू करती है। कई संगठन जिन्होंने client-पक्ष libraries से शुरू किया था तब से उस लॉजिक को sidecar proxies में ले गए हैं, जो सीधा पथ रखते हुए कोड को application से बाहर निकालते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हर request पर कभी resolve न करें।** सूची cache करें और उसे watches से ताज़ा करें; registry को प्रति client मुट्ठी भर requests दिखने चाहिए, प्रति कॉल एक नहीं।
- **registry outages झेलें।** cached सूची से सेवा देते रहें। एक registry outage को तैनातियाँ रोकनी चाहिए, ट्रैफ़िक नहीं।
- **सूची को एक संकेत मानें।** यह कुछ सेकंड बासी हो सकती है, इसलिए discovery को timeouts और दूसरे instance पर पुनःप्रयासों के साथ जोड़ें।
- **केवल idempotent ऑपरेशनों का पुनःप्रयास करें**, या एक idempotency key उपयोग करें, ताकि एक timeout के बाद पुनःप्रयास एक ग्राहक से दो बार शुल्क न ले।
- **रणनीति सोच-समझकर चुनें।** round robin समान requests के लिए ठीक है; सबसे कम बकाया requests या power of two choices असमान request लागतों को कहीं बेहतर संभालते हैं।
- **thundering herds पर नज़र रखें।** जब एक नया instance प्रकट होता है, तो clients जो सभी सबसे कम भार वाले instance को पसंद करते हैं उसे एक साथ बाढ़ में डुबो सकते हैं; slow-start ramps मदद करते हैं।
- **परीक्षण।** चयन लॉजिक को एक नकली registry और नकली घड़ी के साथ unit-test करें; बीच-request मारे गए instances के साथ एकीकरण-test करें।

## ज्ञात उपयोग

- नेटफ़्लिक्स यूरेका, रिबन client load balancer के साथ, मानक कार्यान्वयन था; स्प्रिंग क्लाउड अब उसी भूमिका के लिए स्प्रिंग क्लाउड लोडबैलेंसर देता है।
- जीआरपीसी clients name resolvers और `round_robin` जैसी load-balancing नीतियों का समर्थन करते हैं, एक control plane से xDS के ज़रिए resolution सहित।
- फ़िनैगल, ट्विटर की RPC library, एक service discovery सिस्टम से पतों पर client-पक्ष load balancing करती है।
- कॉन्सल clients स्वस्थ instances के लिए उसके HTTP API को सीधे query कर सकते हैं।

## संबंधित पैटर्न

- [सर्विस रजिस्ट्री](../सर्विस-रजिस्ट्री/): वह डेटाबेस जिसे यह पैटर्न query करता है।
- [सर्वर-साइड डिस्कवरी](../सर्वर-साइड-डिस्कवरी/): विकल्प, जहाँ एक router lookup और चयन करता है।
- [सेल्फ़ रजिस्ट्रेशन](../सेल्फ़-रजिस्ट्रेशन/) और [थर्ड-पार्टी रजिस्ट्रेशन](../थर्ड-पार्टी-रजिस्ट्रेशन/): instances पहली बार registry में कैसे आते हैं।
- [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) और [रीट्राई](../रीट्राई/): वे लचीलापन पैटर्न जिनके साथ एक discovery client को जोड़ा जाना चाहिए।
- [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/): discovery client library का एक सामान्य घर।
- [सर्विस मेश](../सर्विस-मेश/): client-पक्ष खोज को application से बाहर, एक sidecar proxy में ले जाता है।
- [कंसिस्टेंट हैशिंग](../कंसिस्टेंट-हैशिंग/): एक चयन रणनीति जो एक ही key के requests को एक ही instance पर रखती है।

## संदर्भ और आगे पढ़ने के लिए

- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018, अध्याय 3। <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, “Pattern: Client-side service discovery”, microservices.io। <https://microservices.io/patterns/client-side-discovery.html>
- Sam Newman, *Building Microservices*, दूसरा संस्करण, O'Reilly, 2021। <https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Netflix, Ribbon परियोजना। <https://github.com/Netflix/ribbon>
- Spring Cloud Commons दस्तावेज़ीकरण, “Spring Cloud LoadBalancer”। <https://docs.spring.io/spring-cloud-commons/reference/spring-cloud-commons/loadbalancer.html>
- gRPC दस्तावेज़ीकरण, “Load Balancing in gRPC”। <https://github.com/grpc/grpc/blob/master/doc/load-balancing.md>
- Michael Mitzenmacher, “The Power of Two Choices in Randomized Load Balancing”, IEEE Transactions on Parallel and Distributed Systems, 2001।
- Wikipedia, “Service discovery”। <https://en.wikipedia.org/wiki/Service_discovery>
