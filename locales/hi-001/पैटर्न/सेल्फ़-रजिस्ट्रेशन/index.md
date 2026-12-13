---
title: सेल्फ़ रजिस्ट्रेशन
slug: सेल्फ़-रजिस्ट्रेशन
category: microservices
kind: pattern
summary: हर सर्विस instance startup पर स्वयं को सर्विस रजिस्ट्री में पंजीकृत करता है, heartbeats से अपना पंजीकरण जीवित रखता है, और shutdown पर पंजीकरण रद्द करता है।
aliases:
  - स्व-पंजीकरण
  - सेल्फ़ रजिस्ट्रेशन
  - Self Registration
  - Self-Registration
tags:
  - microservices
  - service-discovery
  - distributed-systems
  - lifecycle
related:
  - सर्विस-रजिस्ट्री
  - थर्ड-पार्टी-रजिस्ट्रेशन
  - क्लाइंट-साइड-डिस्कवरी
  - सर्वर-साइड-डिस्कवरी
  - हार्टबीट
  - लीज़
  - माइक्रोसर्विस-चेसिस
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
---
# सेल्फ़ रजिस्ट्रेशन

## सारांश

स्व-पंजीकरण के साथ, एक सर्विस instance [सर्विस रजिस्ट्री](../सर्विस-रजिस्ट्री/) में अपनी प्रविष्टि के लिए ज़िम्मेदार है। जब वह सेवा देने को तैयार होता है, तो अपना नाम और पता पंजीकृत करता है; चलते समय, वह उस पंजीकरण को समय-समय पर नवीनीकृत करता है; जब वह बंद होता है, तो उसे हटाता है। अगर instance अलविदा कहे बिना मर जाता है, तो पंजीकरण अपने आप समाप्त हो जाता है।

## अन्य नाम

स्व-पंजीकरण (Self-Registration), या स्व-पंजीकरण पैटर्न। इसका समकक्ष [थर्ड-पार्टी रजिस्ट्रेशन](../थर्ड-पार्टी-रजिस्ट्रेशन/) है, जहाँ एक अलग registrar काम करता है।

## उद्देश्य

उस एक component को, जो सबसे अच्छी तरह जानता है कि एक instance कब तैयार, स्वस्थ, और रुकने वाला है (instance स्वयं), उन तथ्यों को सीधे रिपोर्ट करने देकर registry को सटीक रखें।

## समस्या

एक logistics कंपनी अपनी Tracking सर्विस को अपनी scripts द्वारा प्रबंधित virtual machines के एक बेड़े पर चलाती है, बिना किसी container orchestrator के। दूसरी सर्विसें [क्लाइंट-साइड डिस्कवरी](../क्लाइंट-साइड-डिस्कवरी/) का उपयोग करके एक Consul registry के ज़रिए Tracking instances पाती हैं।

किसी को हर नए Tracking instance को registry में डालना होगा। तैनाती scripts यह कर सकती हैं, लेकिन वे केवल जानती हैं कि एक प्रक्रिया शुरू हुई, यह नहीं कि उसने अपना route cache लोड करना और अपने डेटाबेस से जुड़ना पूरा किया, जिसमें लगभग चालीस सेकंड लगते हैं। बहुत जल्दी पंजीकृत करना एक ऐसे instance को ट्रैफ़िक भेजता है जो त्रुटियाँ लौटाता है। scripts को यह भी पता नहीं कि एक instance रात 3 बजे कब crash होता है। infrastructure में कुछ भी instance के वास्तविक जीवनचक्र को नहीं जानता, और प्लेटफ़ॉर्म के पास एक registrar के लिए कोई hooks नहीं। हालाँकि, instance स्वयं ठीक-ठीक जानता है कि वह कब तैयार है, कब ख़राब है, और कब उसे रुकने को कहा गया है।

## संदर्भ और प्रभावी कारक

- **instance अपनी स्थिति सबसे अच्छी तरह जानता है**: वह कब तैयार है, कब बंद हो रहा है, उसका कौन सा version और क्षमताएँ हैं।
- **crashes स्वयं की घोषणा नहीं करते।** एक मृत instance पंजीकरण रद्द नहीं कर सकता, इसलिए पंजीकरण नवीनीकृत न होने पर समाप्त होने चाहिए।
- **प्लेटफ़ॉर्म शायद मदद न करे।** सादी virtual machines, bare metal, या पुराने schedulers तृतीय-पक्ष पंजीकरण के लिए कोई hook न दें।
- **registry से युग्मन।** पंजीकरण कोड हर सर्विस को एक विशिष्ट registry के API से बाँधता है।
- **हर भाषा को इसकी ज़रूरत है।** अगर सर्विसें कई भाषाओं में लिखी हैं, तो हर एक को एक सही पंजीकरण client चाहिए।
- **सुरुचिपूर्ण shutdown मायने रखता है।** रुकने से पहले पंजीकरण रद्द करना जा रहे instance को ट्रैफ़िक भेजने से बचाता है।

## समाधान

पंजीकरण को सर्विस के जीवनचक्र में बनाएँ, आमतौर पर एक साझा library या एक [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/) के ज़रिए:

1. **तत्परता पर**: instance के शुरू होना पूरा करने के बाद (connections खुले, caches गर्म, migrations जाँचे), registry के साथ पंजीकृत करें। एक अद्वितीय instance ID, सर्विस नाम, पता, port, और version और zone जैसा metadata शामिल करें।
2. **चलते समय**: एक timer पर पंजीकरण नवीनीकृत करें, एक [हार्टबीट](../हार्टबीट/) जो एक समय-सीमित [लीज़](../लीज़/) को बढ़ाता है। वैकल्पिक रूप से, एक स्वास्थ्य जाँच URL पंजीकृत करें जिसे registry जाँचती है। अगर एक नवीनीकरण पाता है कि registry अब instance को नहीं जानती (उदाहरण के लिए एक registry restart के बाद), तो फिर से पंजीकृत करें।
3. **shutdown पर**: जब instance को एक समाप्ति signal मिलता है, तो पहले पंजीकरण रद्द करें, उपभोक्ताओं के बदलाव देखने के लिए थोड़ी देर प्रतीक्षा करें, in-flight requests पूरे करें, फिर बाहर निकलें।
4. **crash पर**: कुछ न करें, क्योंकि कुछ नहीं किया जा सकता। lease समाप्त होता है और registry प्रविष्टि हटाती है।

प्रतिभागी हैं:

- **सर्विस instance**: अपने जीवनचक्र के हिस्से के रूप में पंजीकरण लॉजिक चलाता है।
- **पंजीकरण client**: वह library जो registry के API को कॉल करती है और heartbeat timer चलाती है।
- **सर्विस रजिस्ट्री**: पंजीकरण संग्रहित करती है और नवीनीकृत न होने वालों को समाप्त करती है।
- **उपभोक्ता**: clients या routers जो registry पढ़ते हैं।

स्व-पंजीकरण “registry में कौन लिखता है?” का उत्तर देता है। यह इस बारे में कुछ नहीं कहता कि उसे कौन पढ़ता है, इसलिए यह [क्लाइंट-साइड डिस्कवरी](../क्लाइंट-साइड-डिस्कवरी/) या [सर्वर-साइड डिस्कवरी](../सर्वर-साइड-डिस्कवरी/) किसी के भी साथ जुड़ता है।

## संरचना

```mermaid
stateDiagram-v2
    [*] --> Starting
    Starting --> Registered: ready, register(ttl)
    Registered --> Registered: heartbeat renews lease
    Registered --> Draining: SIGTERM, deregister
    Draining --> [*]: in-flight requests done
    Registered --> Expired: crash, heartbeats stop
    Expired --> [*]: registry removes entry after TTL
```

एक instance शुरू होते समय अदृश्य है, केवल तैयार होने पर दृश्य, heartbeats द्वारा दृश्य रखा जाता है, और या तो एक सुरुचिपूर्ण shutdown के दौरान स्पष्ट रूप से या एक crash के बाद उसका lease समाप्त होने पर अंतर्निहित रूप से हटाया जाता है।

## उदाहरण

यह उदाहरण HashiCorp Consul के agent HTTP API के साथ एक Tracking सर्विस instance पंजीकृत करता है, एक [time to live](https://en.wikipedia.org/wiki/Time_to_live) (TTL) जाँच उपयोग करते हुए जिसे instance एक timer पर पास करता है। यह startup काम पूरा होने के बाद ही पंजीकृत करता है, Consul के भूलने पर फिर से पंजीकृत करता है, और `SIGTERM` पर ख़ाली करने से पहले पंजीकरण रद्द करता है।

```typescript
import { createServer } from "node:http";
import { hostname } from "node:os";

interface Registration {
  serviceName: string;
  instanceId: string;
  address: string;
  port: number;
  tags: string[];
  meta: Record<string, string>;
}

export class ConsulSelfRegistration {
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly reg: Registration,
    private readonly consulUrl = "http://127.0.0.1:8500",
    private readonly ttlSeconds = 15,
  ) {}

  private async put(path: string, body?: unknown): Promise<Response> {
    return fetch(this.consulUrl + path, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(2_000),
    });
  }

  private async register(): Promise<void> {
    const res = await this.put("/v1/agent/service/register", {
      ID: this.reg.instanceId,
      Name: this.reg.serviceName,
      Address: this.reg.address,
      Port: this.reg.port,
      Tags: this.reg.tags,
      Meta: this.reg.meta,
      Check: {
        TTL: `${this.ttlSeconds}s`,
        DeregisterCriticalServiceAfter: "1m", // clean up after a crash
      },
    });
    if (!res.ok) throw new Error(`Consul registration failed: ${res.status}`);
    await this.heartbeat();
  }

  private async heartbeat(): Promise<void> {
    const res = await this.put(`/v1/agent/check/pass/service:${encodeURIComponent(this.reg.instanceId)}`);
    if (res.status === 404 || res.status === 500) {
      // Consul no longer knows this check, for example after an agent restart.
      await this.register();
    }
  }

  async start(): Promise<void> {
    await this.register();
    const intervalMs = (this.ttlSeconds * 1000) / 3; // renew well before the TTL runs out
    this.timer = setInterval(() => {
      this.heartbeat().catch((err) => console.warn("heartbeat failed", err));
    }, intervalMs);
  }

  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.put(`/v1/agent/service/deregister/${encodeURIComponent(this.reg.instanceId)}`).catch(() => {
      // If this fails, the TTL check and DeregisterCriticalServiceAfter clean up.
    });
  }
}

// Usage: the Tracking service
declare function loadRouteCache(): Promise<void>;
declare function handleRequest(req: import("node:http").IncomingMessage, res: import("node:http").ServerResponse): void;

const port = Number(process.env.PORT ?? 8080);
const server = createServer(handleRequest);

await loadRouteCache(); // slow startup work happens before registration
await new Promise<void>((resolve) => server.listen(port, resolve));

const registration = new ConsulSelfRegistration({
  serviceName: "tracking",
  instanceId: `tracking-${hostname()}-${port}`,
  address: process.env.HOST_IP ?? "127.0.0.1",
  port,
  tags: ["http"],
  meta: { version: process.env.APP_VERSION ?? "dev", zone: process.env.ZONE ?? "eu-west-1a" },
});
await registration.start();
console.log("tracking registered and serving");

process.once("SIGTERM", async () => {
  await registration.stop(); // 1. stop new traffic
  await new Promise((r) => setTimeout(r, 5_000)); // 2. let consumers' caches catch up
  server.close(() => process.exit(0)); // 3. finish in-flight requests, then exit
});
```

ऑपरेशनों का क्रम अधिकांश मूल्य रखता है। `loadRouteCache` के बाद पंजीकृत करने का मतलब है उपभोक्ता कभी आधा-शुरू instance नहीं देखते। `server.close` से पहले पंजीकरण रद्द करने का मतलब है उपभोक्ता इस instance को चुनना बंद करते हैं जब यह अभी भी रास्ते में आ चुके requests का उत्तर दे सकता है। TTL जाँच और `DeregisterCriticalServiceAfter` उस मामले को कवर करते हैं जिसे कोड नहीं संभाल सकता: एक crash।

## कब उपयोग करें

- तैनाती प्लेटफ़ॉर्म कोई registrar या hook नहीं देता, जैसे सादी virtual machines, bare metal, या एक कस्टम scheduler।
- instance की तत्परता आंतरिक स्थिति पर निर्भर करती है जिसे एक बाहरी registrar अच्छी तरह नहीं देख सकता।
- आपके पास एक [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/) या framework है जो पहले से पंजीकरण देता है, जैसे Eureka या Consul के साथ Spring Cloud, इसलिए प्रति सर्विस लागत कॉन्फ़िगरेशन की कुछ पंक्तियाँ है।
- सर्विसें एक या दो भाषाओं में लिखी हैं, इसलिए पंजीकरण library बनाए रखना प्रबंधनीय है।
- instances समृद्ध, स्व-वर्णनात्मक metadata (API version, समर्थित फ़ीचर, shard ranges) प्रकाशित करना चाहते हैं।

## कब उपयोग न करें

- आपका प्लेटफ़ॉर्म पहले से जानता है कि instances कहाँ चलते हैं और उन्हें आपके लिए पंजीकृत करता है, जैसे Kubernetes Service endpoints के साथ या एक cloud प्रदाता load balancer target groups के साथ करता है। [थर्ड-पार्टी रजिस्ट्रेशन](../थर्ड-पार्टी-रजिस्ट्रेशन/) उपयोग करें और सर्विसों को registry-अज्ञेय रखें।
- सर्विसें कई भाषाओं में लिखी हैं, या उनमें vendor software शामिल है जिसे आप संशोधित नहीं कर सकते।
- आप बाद में हर सर्विस को छुए बिना registry तकनीक बदलना चाहते हैं।
- आप एक [सर्विस मेश](../सर्विस-मेश/) चलाते हैं जिसका control plane पहले से प्लेटफ़ॉर्म से workloads खोजता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| instance ठीक तब पंजीकृत होता है जब वह तैयार है और ठीक तब पंजीकरण रद्द करता है जब वह रुकता है | हर सर्विस registry के API और client library से जुड़ी है |
| तैनात और संचालित करने को कोई अतिरिक्त registrar component नहीं | पंजीकरण लॉजिक आपके द्वारा उपयोग की गई हर भाषा में लागू करना होगा |
| instances अपने बारे में विस्तृत metadata प्रकाशित कर सकते हैं | एक दोषपूर्ण instance वास्तविक requests की सेवा में असमर्थ होते हुए भी heartbeat करता रह सकता है |
| बिना discovery समर्थन वाले प्लेटफ़ॉर्मों पर काम करता है | crashes lease समाप्त होने तक बासी प्रविष्टियाँ छोड़ते हैं |

केंद्रीय तनाव ज्ञान बनाम युग्मन है। instance अपने जीवनचक्र को सटीक रूप से जानता है, जो उसके पंजीकरणों को उन क्षणों में सटीक बनाता है जो मायने रखते हैं: startup और सुरुचिपूर्ण shutdown। लेकिन वह ज्ञान हर सर्विस को registry infrastructure से बाँधने की क़ीमत पर आता है, जो ठीक उस प्रकार की चिंता है जिसे प्लेटफ़ॉर्म अब application के बाहर संभालते हैं। एक आधुनिक orchestrator पर, readiness probes के साथ तृतीय-पक्ष पंजीकरण आपको युग्मन के बिना अधिकांश सटीकता देता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **प्रक्रिया शुरू होने पर नहीं, तत्परता पर पंजीकृत करें।** पंजीकरण को उस बिंदु से जोड़ें जहाँ सर्विस वास्तव में सेवा दे सकती है।
- **ऐसे पथ से heartbeat करें जो स्वास्थ्य दर्शाए।** एक timer जो डेटाबेस pool के ख़त्म होने पर भी चलता है एक स्वस्थ instance रिपोर्ट करता है जो हर request में विफल हो रहा है; heartbeat को एक वास्तविक तत्परता जाँच पर आधारित करें, या इसके बजाय registry को एक [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/) endpoint जाँचने दें।
- **एक स्थिर, अद्वितीय instance ID उपयोग करें** ताकि एक registry restart के बाद फिर से पंजीकरण पुरानी प्रविष्टि को दोहराने के बजाय बदले।
- **नवीनीकरण अस्वीकृत होने पर फिर से पंजीकृत करें।** registries restarts या failovers के बाद स्थिति खोती हैं; “अज्ञात instance” को फिर से पंजीकृत करने के संकेत के रूप में मानें।
- **समाप्ति signals संभालें।** पंजीकरण रद्द करें, लगभग एक उपभोक्ता cache ताज़ा अंतराल प्रतीक्षा करें, ख़ाली करें, फिर बाहर निकलें। container प्लेटफ़ॉर्म `SIGTERM` भेजते हैं और `SIGKILL` से पहले एक grace अवधि प्रतीक्षा करते हैं।
- **सही पता पंजीकृत करें।** NAT (Network Address Translation) के पीछे या containers में, प्रक्रिया जो पता देखती है वह शायद वह न हो जिस तक उपभोक्ता पहुँच सकें; उसे परिवेश से दें।
- **परीक्षण।** एक एकीकरण test में प्रक्रिया को `SIGKILL` से मारें और पुष्टि करें कि प्रविष्टि TTL के भीतर ग़ायब होती है; registry को restart करें और पुष्टि करें कि instance वापस आता है।

## ज्ञात उपयोग

- नेटफ़्लिक्स यूरेका clients startup पर स्वयं को पंजीकृत करते हैं और डिफ़ॉल्ट रूप से हर 30 सेकंड में अपने leases नवीनीकृत करते हैं; स्प्रिंग क्लाउड नेटफ़्लिक्स इसे स्प्रिंग बूट applications के लिए स्वचालित बनाता है।
- स्प्रिंग क्लाउड कॉन्सल startup पर applications को कॉन्सल के साथ पंजीकृत करता है और shutdown पर उनका पंजीकरण रद्द करता है।
- अपाचे ज़ूकीपर-आधारित सिस्टम आमतौर पर ephemeral nodes को स्व-पंजीकरण तंत्र के रूप में उपयोग करते हैं, जिन्हें एक प्रक्रिया अपने लिए बनाती है और जो उसका session समाप्त होने पर ग़ायब होते हैं।

## संबंधित पैटर्न

- [सर्विस रजिस्ट्री](../सर्विस-रजिस्ट्री/): जहाँ पंजीकरण संग्रहित होते हैं।
- [थर्ड-पार्टी रजिस्ट्रेशन](../थर्ड-पार्टी-रजिस्ट्रेशन/): विकल्प, जहाँ एक अलग registrar प्लेटफ़ॉर्म पर नज़र रखता है और instances पंजीकृत करता है।
- [क्लाइंट-साइड डिस्कवरी](../क्लाइंट-साइड-डिस्कवरी/) और [सर्वर-साइड डिस्कवरी](../सर्वर-साइड-डिस्कवरी/): discovery का पढ़ने वाला पक्ष; दोनों स्व-पंजीकरण के साथ काम करते हैं।
- [हार्टबीट](../हार्टबीट/) और [लीज़](../लीज़/): जीवंतता तंत्र जो crash हुए instances हटाता है।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): heartbeats का एक विकल्प या पूरक, जहाँ registry instance की जाँच करती है।
- [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/): सर्विसों में साझा पंजीकरण कोड का स्वाभाविक घर।

## संदर्भ और आगे पढ़ने के लिए

- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018, अध्याय 3। <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, “Pattern: Self Registration”, microservices.io। <https://microservices.io/patterns/self-registration.html>
- Chris Richardson, “Pattern: 3rd Party Registration”, microservices.io। <https://microservices.io/patterns/3rd-party-registration.html>
- HashiCorp, Consul API दस्तावेज़ीकरण, “Service - Agent HTTP API”। <https://developer.hashicorp.com/consul/api-docs/agent/service>
- Netflix, Eureka परियोजना और wiki। <https://github.com/Netflix/eureka>
- Spring Cloud Netflix संदर्भ दस्तावेज़ीकरण। <https://docs.spring.io/spring-cloud-netflix/reference/spring-cloud-netflix.html>
- Kubernetes दस्तावेज़ीकरण, “Pod Lifecycle”, समाप्ति और grace अवधियों पर। <https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/>
- Patrick Hunt, Mahadev Konar, Flavio P. Junqueira, और Benjamin Reed, “ZooKeeper: Wait-free coordination for Internet-scale systems”, USENIX ATC 2010।
- Wikipedia, “Service discovery”। <https://en.wikipedia.org/wiki/Service_discovery>
