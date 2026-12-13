---
title: सर्वर-साइड डिस्कवरी
slug: सर्वर-साइड-डिस्कवरी
category: microservices
kind: pattern
summary: clients एक प्रसिद्ध पते पर एक router या load balancer को requests भेजते हैं, और वह router सर्विस रजिस्ट्री खोजकर हर request को एक स्वस्थ instance पर अग्रेषित करता है।
aliases:
  - सर्वर-साइड डिस्कवरी
  - सर्वर-पक्ष खोज
  - सर्वर-पक्ष सर्विस खोज
  - Server-Side Discovery
  - Server-Side Service Discovery
tags:
  - microservices
  - service-discovery
  - load-balancing
  - distributed-systems
  - infrastructure
related:
  - सर्विस-रजिस्ट्री
  - क्लाइंट-साइड-डिस्कवरी
  - थर्ड-पार्टी-रजिस्ट्रेशन
  - api-गेटवे
  - सर्विस-मेश
  - साइडकार
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
---
# सर्वर-साइड डिस्कवरी

## सारांश

सर्वर-पक्ष खोज में, एक client एक स्थिर पते पर एक router (अक्सर एक [load balancer](https://en.wikipedia.org/wiki/Load_balancing_(computing))) के ज़रिए एक सर्विस को कॉल करता है। router [सर्विस रजिस्ट्री](../सर्विस-रजिस्ट्री/) से परामर्श करता है, एक स्वस्थ instance चुनता है, और request अग्रेषित करता है। clients में कोई discovery लॉजिक नहीं होता: वे बस एक नाम को कॉल करते हैं।

## अन्य नाम

सर्वर-पक्ष सर्विस खोज (Server-Side Service Discovery)। व्यवहार में यह उत्पाद नामों के तहत दिखता है: एक क्यूबरनेटीज़ सर्विस, एक cloud load balancer target group, या गतिशील upstreams वाला एक proxy।

## उद्देश्य

discovery और load balancing को साझा infrastructure में रखकर client कोड से बाहर रखें, ताकि किसी भी भाषा में कोई भी client एक निश्चित पते के ज़रिए किसी भी सर्विस तक पहुँच सके।

## समस्या

एक बीमा कंपनी Java, Python, Go, और Node.js में सर्विसें चलाती है, साथ ही कुछ vendor उत्पाद जिन्हें वह संशोधित नहीं कर सकती। Quotes सर्विस को Underwriting कॉल करना है; एक Python batch job को Policies कॉल करना है; एक पैकेज्ड claims उत्पाद को Documents कॉल करना है।

इनमें से हर सर्विस के instances आते-जाते हैं। [क्लाइंट-साइड डिस्कवरी](../क्लाइंट-साइड-डिस्कवरी/) के साथ, इनमें से हर कॉलर को एक discovery library चाहिए होगी जो registry का protocol बोले, instance सूचियाँ cache करे, भार संतुलित करे, और विफल instances निष्कासित करे, चार भाषाओं में, सुसंगत रखी गई, और vendor उत्पाद के लिए असंभव। प्लेटफ़ॉर्म टीम चाहती है कि हर कॉलर `http://underwriting/` कह सके और request एक स्वस्थ instance पर पहुँचे, लॉजिक ठीक एक स्थान पर बनाए रखा जाए।

## संदर्भ और प्रभावी कारक

- **विषम clients।** कई भाषाओं में सर्विसें, और कुछ कोड जिसे आप बदल नहीं सकते।
- **instances गतिशील हैं।** स्वस्थ instances का समूह लगातार बदलता है।
- **केंद्रीय नियंत्रण आकर्षक है।** load-balancing नीति, TLS, connection सीमाओं, और metrics के लिए एक स्थान।
- **हर hop की लागत है।** पथ में एक router latency जोड़ता है और उसे ट्रैफ़िक के साथ scale होना होगा।
- **router को अत्यधिक उपलब्ध होना चाहिए।** अगर यह विफल होता है, तो उस सर्विस का हर client विफल होता है।
- **प्लेटफ़ॉर्म पहले से routers देते हैं।** container orchestrators और clouds में load balancers शामिल हैं जो उनकी अपनी registries के साथ एकीकृत हैं।

## समाधान

clients और सर्विस instances के बीच एक router रखें। router का प्रति सर्विस या प्रति सर्विस समूह एक स्थिर पता है, आमतौर पर एक DNS नाम या virtual IP। clients उस पते पर requests भेजते हैं। router स्वस्थ instances का एक अद्यतन दृश्य रखता है, सर्विस रजिस्ट्री से या सीधे तैनाती प्लेटफ़ॉर्म से प्राप्त, और हर request (या हर नए connection) को अपनी load-balancing नीति से उनमें से एक पर अग्रेषित करता है।

router अलग स्थानों पर बैठ सकता है:

- **एक समर्पित load balancer** प्रति सर्विस या कई द्वारा साझा, जैसे एक cloud application load balancer।
- **एक node-स्तर proxy** हर host पर, जैसे Kubernetes का kube-proxy, जो एक सर्विस के virtual IP को एक pod IP में बदलने के लिए kernel को program करता है।
- **एक sidecar proxy** हर instance के बगल में, जैसे एक [सर्विस मेश](../सर्विस-मेश/) में। application localhost को कॉल करता है, और [साइडकार](../साइडकार/) प्रक्रिया के बाहर discovery और balancing करता है।

instances आमतौर पर [थर्ड-पार्टी रजिस्ट्रेशन](../थर्ड-पार्टी-रजिस्ट्रेशन/) के ज़रिए registry में आते हैं, क्योंकि उन्हें शुरू करने वाला प्लेटफ़ॉर्म उनके पते पहले से जानता है। [सेल्फ़ रजिस्ट्रेशन](../सेल्फ़-रजिस्ट्रेशन/) भी काम करता है।

प्रतिभागी हैं:

- **Client**: कोई भी प्रक्रिया, instances से अनजान, एक स्थिर पता कॉल करती हुई।
- **Router या load balancer**: सर्विस को instances में resolve करता है और ट्रैफ़िक अग्रेषित करता है।
- **सर्विस रजिस्ट्री**: instance स्थानों और स्वास्थ्य का स्रोत।
- **सर्विस instances**: लक्ष्य।
- **स्वास्थ्य जाँचकर्ता**: अक्सर router का हिस्सा, जाँच में विफल instances हटाता है।

[क्लाइंट-साइड डिस्कवरी](../क्लाइंट-साइड-डिस्कवरी/) से अंतर यह है कि lookup और चयन कहाँ होते हैं: हर client के बजाय साझा infrastructure में। एक [API गेटवे](../api-गेटवे/) से अंतर उद्देश्य है: एक gateway एक सार्वजनिक प्रवेश बिंदु है जो बाहरी clients के लिए APIs को प्रमाणित, संयोजित, और अनुवादित भी करता है, जबकि सर्वर-पक्ष खोज किसी भी request को, आमतौर पर आंतरिक, एक instance पर route करने के बारे में है। एक gateway अक्सर backends तक पहुँचने के लिए सर्वर-पक्ष खोज उपयोग करता है।

## संरचना

```mermaid
flowchart LR
    C1[Quotes service<br/>Java] --> LB
    C2[Batch job<br/>Python] --> LB
    LB["Router / load balancer<br/>underwriting.internal"]
    REG[(Service registry)]
    LB -- "watch(underwriting)" --> REG
    LB --> U1[Underwriting 10.0.1.12]
    LB --> U2[Underwriting 10.0.2.40]
    LB --> U3[Underwriting 10.0.3.7]
    U1 -. registered by platform .-> REG
    U2 -. registered by platform .-> REG
    U3 -. registered by platform .-> REG
```

clients केवल `underwriting.internal` जानते हैं। router registry पर नज़र रखता है, स्वस्थ instance सूची रखता है, और उस पर requests फैलाता है। जब एक instance मरता है, तो router उसे ट्रैफ़िक भेजना बंद करता है; clients को शायद एक विफल request के सिवा कुछ पता नहीं चलता।

## उदाहरण

अधिकांश टीमें एक लिखने के बजाय एक मौजूदा router (एक cloud load balancer, kube-proxy, Envoy, NGINX, HAProxy) उपयोग करती हैं। नीचे का router यांत्रिकी दिखाने के लिए जान-बूझकर छोटा है: यह registry पर नज़र रखता है, instances की स्वयं स्वास्थ्य-जाँच करता है, और HTTP requests को round robin proxy करता है। अंत में client कोड पैटर्न का बिंदु दिखाता है: इसमें discovery के बारे में कुछ नहीं है।

```typescript
interface Instance {
  id: string;
  url: string;
}

interface RegistryClient {
  watch(service: string, knownIndex: number): Promise<{ instances: Instance[]; index: number }>;
}

class UpstreamPool {
  private instances: Instance[] = [];
  private readonly unhealthy = new Set<string>();
  private next = 0;

  constructor(
    private readonly service: string,
    private readonly registry: RegistryClient,
  ) {}

  async start(): Promise<void> {
    void this.watchRegistry();
    setInterval(() => void this.probeAll(), 5_000);
  }

  private async watchRegistry(): Promise<void> {
    let index = -1;
    for (;;) {
      try {
        const result = await this.registry.watch(this.service, index);
        this.instances = result.instances;
        index = result.index;
      } catch {
        await new Promise((r) => setTimeout(r, 2_000)); // keep the last known list
      }
    }
  }

  // Active health checks, independent of what the registry says.
  private async probeAll(): Promise<void> {
    await Promise.all(
      this.instances.map(async (i) => {
        try {
          const res = await fetch(`${i.url}/health/ready`, { signal: AbortSignal.timeout(1_000) });
          if (res.ok) this.unhealthy.delete(i.id);
          else this.unhealthy.add(i.id);
        } catch {
          this.unhealthy.add(i.id);
        }
      }),
    );
  }

  pick(): Instance | undefined {
    const healthy = this.instances.filter((i) => !this.unhealthy.has(i.id));
    if (healthy.length === 0) return undefined;
    return healthy[this.next++ % healthy.length];
  }
}

export function createRouter(pools: Map<string, UpstreamPool>) {
  // The service name comes from the Host header, e.g. "underwriting.internal".
  return async (req: Request): Promise<Response> => {
    const host = (req.headers.get("host") ?? "").split(":")[0]!;
    const pool = pools.get(host.replace(/\.internal$/, ""));
    if (!pool) return new Response(`Unknown service ${host}`, { status: 404 });

    const instance = pool.pick();
    if (!instance) return new Response("No healthy upstream", { status: 503 });

    const url = new URL(req.url);
    const hasBody = req.method !== "GET" && req.method !== "HEAD";
    const headers = new Headers(req.headers);
    headers.delete("host"); // the upstream gets its own Host header
    headers.set("x-forwarded-host", host);
    try {
      return await fetch(instance.url + url.pathname + url.search, {
        method: req.method,
        headers,
        body: hasBody ? await req.arrayBuffer() : undefined,
        signal: AbortSignal.timeout(5_000),
      });
    } catch {
      return new Response("Upstream unavailable", { status: 502 });
    }
  };
}

// Router startup
declare const registry: RegistryClient;
const pools = new Map<string, UpstreamPool>();
for (const service of ["underwriting", "policies", "documents"]) {
  const pool = new UpstreamPool(service, registry);
  await pool.start();
  pools.set(service, pool);
}
export const route = createRouter(pools);

// Client code in the Quotes service: no registry, no load balancer, just a name.
interface RiskAssessment { riskClass: "A" | "B" | "C"; premiumFactor: number }

export async function assessRisk(applicantId: string): Promise<RiskAssessment> {
  const res = await fetch("http://underwriting.internal/assessments", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ applicantId, product: "home-contents" }),
    signal: AbortSignal.timeout(3_000),
  });
  if (!res.ok) throw new Error(`Underwriting returned ${res.status}`);
  return (await res.json()) as RiskAssessment;
}
```

router सत्य के दो स्रोतों को जोड़ता है: registry उसे बताती है कि कौन से instances मौजूद हैं, और उसकी अपनी जाँचें बताती हैं कि अभी कौन से तैयार हैं। यह जोड़ी production load balancers में भी सामान्य है, क्योंकि एक registry प्रविष्टि सेकंडों पुरानी हो सकती है जबकि एक विफल जाँच वर्तमान है। `assessRisk` फ़ंक्शन Python, Go, या एक URL से कॉन्फ़िगर किए vendor उत्पाद में समान होगा, जो पैटर्न का पूरा तर्क है।

## कब उपयोग करें

- clients कई भाषाओं में लिखे हैं, या उनमें ऐसा software शामिल है जिसे आप संशोधित नहीं कर सकते।
- आपका प्लेटफ़ॉर्म पहले से इसे देता है: Kubernetes Services, autoscaling groups के साथ एकीकृत cloud load balancers, या एक सर्विस मेश।
- आप चाहते हैं कि load-balancing, TLS, और connection नीतियाँ एक प्लेटफ़ॉर्म टीम द्वारा केंद्रीय रूप से प्रबंधित हों।
- आप चाहते हैं कि application कोड सरल रहे, केवल कॉन्फ़िगरेशन से एक DNS नाम या URL पर निर्भर।

## कब उपयोग न करें

- हर millisecond मायने रखता है और आप कम भाषाओं में एक discovery library वहन कर सकते हैं; [क्लाइंट-साइड डिस्कवरी](../क्लाइंट-साइड-डिस्कवरी/) अतिरिक्त hop हटाता है।
- कॉलरों को ऐसे routing निर्णय चाहिए जो केवल वे ले सकते हैं, जैसे प्रति-कॉलर outlier पहचान या affinity, और router उन्हें व्यक्त नहीं कर सकता।
- आपको router स्वयं बनाना, scale करना, और संचालित करना होगा और आपके प्लेटफ़ॉर्म में कुछ भी एक नहीं देता।
- ट्रैफ़िक एक connection-स्तर (layer 4) balancer के ज़रिए लंबे समय तक चलने वाला gRPC या HTTP/2 है: connections एक instance पर टिक जाते हैं और भार ख़राब फैलता है। इसके बजाय एक request-स्तर proxy या client-पक्ष balancing उपयोग करें।
- बाहरी clients को प्रमाणीकरण और संयोजन वाला एक सार्वजनिक API चाहिए; वह एक [API गेटवे](../api-गेटवे/) का काम है, जो आंतरिक रूप से सर्वर-पक्ष खोज उपयोग कर सकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| clients में कोई discovery कोड नहीं, किसी भी भाषा में | हर request पर एक अतिरिक्त नेटवर्क hop (जब तक router एक स्थानीय sidecar या kernel नियम न हो) |
| नीति, स्वास्थ्य जाँच, और metrics केंद्रीकृत हैं | router चलाने और scale करने को एक और अत्यधिक उपलब्ध component है |
| अक्सर प्लेटफ़ॉर्म के साथ मुफ़्त (Kubernetes, cloud load balancers) | clients instance चयन पर सूक्ष्म नियंत्रण खोते हैं |
| clients को फिर से तैनात किए बिना balancing रणनीति बदलना आसान | connection-स्तर balancers लंबे समय तक चलने वाले connections को ख़राब संभालते हैं |

केंद्रीय तनाव clients के लिए सरलता बनाम पथ में एक अतिरिक्त component है। सर्वर-पक्ष खोज अधिकांश आधुनिक प्लेटफ़ॉर्मों पर डिफ़ॉल्ट है क्योंकि यह सामान्य मामले को तुच्छ बनाती है: एक नाम कॉल करें। इसकी लागतें hop और router की उपलब्धता पर निर्भरता हैं, और सर्विस मेश बड़े पैमाने पर दोनों को घटाने के लिए मौजूद हैं, router को एक स्थानीय sidecar में रखकर ताकि hop एक ही host पर रहे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **केवल connections नहीं, requests संतुलित करें।** HTTP/2 और gRPC के लिए, एक layer 7 (application layer) proxy उपयोग करें जो अलग-अलग requests को instances पर फैलाए।
- **registry डेटा को सक्रिय या निष्क्रिय स्वास्थ्य जाँचों के साथ जोड़ें** ताकि router registry TTLs से तेज़ प्रतिक्रिया दे।
- **router को अतिरिक्त बनाएँ।** DNS या एक virtual IP के पीछे कई instances चलाएँ; एक अकेला router विफलता का एक अकेला बिंदु है।
- **DNS caching का ध्यान रखें।** जब स्थिर पता एक DNS नाम हो, तो DNS को हमेशा cache करने वाले clients router बदलाव चूकेंगे; TTLs का सम्मान करें।
- **तैनाती पर connections ख़ाली करें।** एक instance को रोकने से पहले router से हटाएँ, और in-flight requests को पूरा होने का समय दें।
- **दो स्थानों पर पुनःप्रयासों पर नज़र रखें।** अगर client और router दोनों पुनःप्रयास करते हैं, तो एक विफल कॉल गुणा हो सकती है; तय करें कि कौन सी परत [रीट्राई](../रीट्राई/) की मालिक है।
- **परीक्षण।** chaos tests चलाएँ जहाँ भार के दौरान instances मारे जाते हैं और जाँचें कि router के अभिसरण के दौरान त्रुटि दरें आपके बजट के भीतर रहती हैं।

## ज्ञात उपयोग

- क्यूबरनेटीज़ सर्विसें हर सर्विस को एक स्थिर virtual IP और DNS नाम देती हैं; kube-proxy, या एक समकक्ष data plane, ट्रैफ़िक को सर्विस के endpoints में सूचीबद्ध pods पर अग्रेषित करता है।
- एडब्ल्यूएस इलास्टिक लोड बैलेंसिंग autoscaling groups और container सर्विसों से targets पंजीकृत करती है और स्वस्थ targets पर route करती है।
- एनवॉय, इस्टियो और दूसरे meshes में proxy, अपने xDS APIs पर एक control plane से endpoints प्राप्त करता है।
- कॉन्सल, कॉन्सल टेम्प्लेट के ज़रिए अपनी सूची से एनजिनएक्स या एचएप्रॉक्सी कॉन्फ़िगरेशन render कर सकता है।

## संबंधित पैटर्न

- [सर्विस रजिस्ट्री](../सर्विस-रजिस्ट्री/): router के instance स्थानों का स्रोत।
- [क्लाइंट-साइड डिस्कवरी](../क्लाइंट-साइड-डिस्कवरी/): विकल्प, जहाँ हर client registry को query करता है और एक instance चुनता है।
- [थर्ड-पार्टी रजिस्ट्रेशन](../थर्ड-पार्टी-रजिस्ट्रेशन/): जब प्लेटफ़ॉर्म router देता है तो instances पंजीकृत करने का सामान्य तरीक़ा।
- [सेल्फ़ रजिस्ट्रेशन](../सेल्फ़-रजिस्ट्रेशन/): वैकल्पिक पंजीकरण शैली, एक router के साथ भी संगत।
- [API गेटवे](../api-गेटवे/): एक सार्वजनिक प्रवेश बिंदु जो प्रमाणीकरण और संयोजन जोड़ता है और आमतौर पर सर्वर-पक्ष खोज पर निर्भर करता है।
- [सर्विस मेश](../सर्विस-मेश/) और [साइडकार](../साइडकार/): router को हर instance के बगल में ले जाने वाली सर्वर-पक्ष खोज।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): वे जाँचें जिनका router अस्वस्थ instances को ट्रैफ़िक भेजना बंद करने के लिए उपयोग करता है।

## संदर्भ और आगे पढ़ने के लिए

- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018, अध्याय 3। <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, “Pattern: Server-side service discovery”, microservices.io। <https://microservices.io/patterns/server-side-discovery.html>
- Kubernetes दस्तावेज़ीकरण, “Service”। <https://kubernetes.io/docs/concepts/services-networking/service/>
- Kubernetes दस्तावेज़ीकरण, “Virtual IPs and Service Proxies”। <https://kubernetes.io/docs/reference/networking/virtual-ips/>
- Kubernetes दस्तावेज़ीकरण, “DNS for Services and Pods”। <https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/>
- Envoy दस्तावेज़ीकरण, “Service discovery”। <https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/service_discovery>
- Amazon Web Services, “What is an Application Load Balancer?”, Elastic Load Balancing दस्तावेज़ीकरण। <https://docs.aws.amazon.com/elasticloadbalancing/latest/application/introduction.html>
- Sam Newman, *Building Microservices*, दूसरा संस्करण, O'Reilly, 2021। <https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Wikipedia, “Load balancing (computing)”। <https://en.wikipedia.org/wiki/Load_balancing_(computing)>
