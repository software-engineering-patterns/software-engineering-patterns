---
title: सर्विस मेश
slug: सर्विस-मेश
category: cloud
kind: pattern
summary: proxies की एक समर्पित infrastructure परत, एक केंद्रीय control plane द्वारा प्रबंधित, जो service-to-service ट्रैफ़िक (encryption, पहचान, पुनःप्रयास, timeouts, routing, और telemetry) को आपके application कोड के बाहर संभालती है।
aliases:
  - सर्विस मेश
  - सेवा जाल
  - मेश
  - Service Mesh
  - Mesh
tags:
  - microservices
  - networking
  - security
  - observability
  - kubernetes
related:
  - साइडकार
  - एम्बेसडर
  - api-गेटवे
  - माइक्रोसर्विस-चेसिस
  - सर्वर-साइड-डिस्कवरी
  - सर्किट-ब्रेकर
  - डिस्ट्रिब्यूटेड-ट्रेसिंग
  - कैनरी-रिलीज़
---
# सर्विस मेश

## सारांश

एक [service mesh](https://en.wikipedia.org/wiki/Service_mesh) हर सर्विस instance के बगल में एक छोटा proxy रखता है और सर्विसों के बीच सारे ट्रैफ़िक को उन proxies से route करता है। एक control plane proxies को केंद्रीय रूप से कॉन्फ़िगर करता है, ताकि encryption, सर्विस पहचान, पुनःप्रयास, timeouts, load balancing, ट्रैफ़िक विभाजन, और metrics हर सर्विस के लिए एक जैसा व्यवहार करें, चाहे वह किसी भी भाषा में लिखी हो। आपकी सर्विसें एक-दूसरे को सादे requests भेजती हैं; mesh उन requests को सुरक्षित, अवलोकनीय, और लचीला बनाता है।

## अन्य नाम

मेश (mesh)। उत्पाद दो हिस्सों को डेटा प्लेन (data plane, proxies) और कंट्रोल प्लेन (control plane, उन्हें कॉन्फ़िगर करने वाला component) के रूप में वर्णित करते हैं।

## उद्देश्य

service-to-service संचार की cross-cutting चिंताओं को हर application से निकालकर एक समान, केंद्रीय रूप से प्रबंधित infrastructure परत में ले जाएँ, ताकि प्लेटफ़ॉर्म टीमें application कोड बदले या फिर से तैनात किए बिना networking नीति बदल सकें।

## समस्या

एक logistics कंपनी 70 microservices चलाती है। अधिकांश TypeScript में हैं, कुछ Go में, और route अनुकूलन Python में है। हर टीम ने किसी बिंदु पर दूसरी टीम से एक “लचीला HTTP client” कॉपी किया, इसलिए अब अलग पुनःप्रयास नियमों वाले नौ प्रकार हैं। कुछ `POST` पर पुनःप्रयास करते हैं, कुछ कभी timeout नहीं होते, और एक बिना backoff के पाँच बार पुनःप्रयास करता है, जिसने पिछली तिमाही एक छोटी डेटाबेस झपक को एक पुनःप्रयास तूफ़ान में बदल दिया।

सुरक्षा ने हर आंतरिक कॉल पर encryption और प्रमाणीकरण माँगा। इसका मतलब है हर सर्विस में प्रमाणपत्र, हर सर्विस में rotation, और तीन भाषाओं में सत्यापन कोड। संचालन पूरे कॉल graph में प्रति-route latency और त्रुटि दरें चाहता है, जो आज इस पर निर्भर करता है कि क्या हर टीम को metrics जोड़ना याद रहा। उत्पाद टीम ट्रैफ़िक का 5 प्रतिशत pricing सर्विस के एक नए वर्ज़न पर भेजना चाहती है। इनमें से हर एक एक library बदलाव है, 70 सर्विसों और तीन भाषाओं से गुणा, जिसके बाद 70 तैनातियाँ।

संचार लॉजिक हर जगह एक जैसा है। यह बस ग़लत जगह रहता है।

## संदर्भ और प्रभावी कारक

- **कई सर्विसें, कई भाषाएँ।** एक साझा library केवल उन भाषाओं के लिए काम करती है जिनका वह समर्थन करती है, और केवल तब जब हर टीम उसे upgrade करे।
- **समान नीति।** सुरक्षा और विश्वसनीयता नियम हर जगह एक जैसे होने चाहिए, और प्रमाणित रूप से।
- **बदलाव गति।** प्लेटफ़ॉर्म टीमें 70 release trains की प्रतीक्षा किए बिना timeouts, routing, और प्रमाणपत्र समायोजित करना चाहती हैं।
- **zero-trust networking।** cluster के अंदर, नेटवर्क स्थान एक credential नहीं; हर कॉल को एक सत्यापन योग्य workload पहचान ढोनी चाहिए।
- **अवलोकनीयता।** हर hop के लिए सुसंगत golden-signal metrics (latency, ट्रैफ़िक, त्रुटियाँ, संतृप्ति) चाहिए।
- **ऊपरी भार।** हर अतिरिक्त proxy hop latency, memory, और CPU जोड़ता है, और mesh स्वयं चलाने को एक जटिल वितरित सिस्टम है।
- **application ज्ञान।** कुछ लचीलापन निर्णयों (क्या यह कॉल idempotent है? fallback क्या है?) को बिज़नेस संदर्भ चाहिए जो एक proxy में नहीं।

## समाधान

हर workload के साथ एक proxy तैनात करें, आमतौर पर उसी pod में एक [साइडकार](../साइडकार/) container के रूप में, या “sidecarless” डिज़ाइनों में एक प्रति-node proxy के रूप में। workload के आने और जाने वाले ट्रैफ़िक को पारदर्शी रूप से उसके ज़रिए redirect करें। एक control plane चलाएँ जो हर सर्विस और उसके endpoints जानता है, हर workload को एक cryptographic पहचान जारी करता है, और proxies को routing, सुरक्षा, और लचीलापन कॉन्फ़िगरेशन धकेलता है।

प्रतिभागी:

- **डेटा प्लेन proxies**: हर request को बीच में पकड़ते हैं, peer proxy के साथ mutual TLS ([mutual authentication](https://en.wikipedia.org/wiki/Mutual_authentication)) स्थापित करते हैं, timeouts, पुनःप्रयास, और load balancing लागू करते हैं, प्राधिकरण लागू करते हैं, और metrics और trace spans जारी करते हैं। Envoy और Linkerd proxy सामान्य कार्यान्वयन हैं।
- **कंट्रोल प्लेन**: सर्विस registry (अक्सर Kubernetes API) पर नज़र रखता है, endpoint सूचियाँ और नीति वितरित करता है, और workload पहचानों के लिए एक प्रमाणपत्र प्राधिकरण के रूप में कार्य करता है, अक्सर SPIFFE प्रारूप में।
- **सर्विसें**: सादे HTTP या gRPC पर तार्किक नाम से एक-दूसरे से बात करती हैं, trace context headers आगे बढ़ाती हैं, और स्वास्थ्य endpoints उजागर करती हैं।
- **Operators**: नीति (ट्रैफ़िक विभाजन, पुनःप्रयास बजट, प्राधिकरण नियम) को कोड के बजाय कॉन्फ़िगरेशन के रूप में घोषित करते हैं।

एक mesh आमतौर पर क्या देता है:

- **सुरक्षा**: स्वचालित mutual TLS, प्रमाणपत्र rotation, और सर्विसों के बीच पहचान-आधारित प्राधिकरण।
- **विश्वसनीयता**: timeouts, बजट के साथ पुनःप्रयास, outlier पहचान जो अस्वस्थ endpoints को बाहर करती है (एक breaker-जैसा व्यवहार), और latency-जागरूक load balancing।
- **ट्रैफ़िक प्रबंधन**: भारित विभाजन, header-आधारित routing, mirroring, और fault injection।
- **अवलोकनीयता**: हर hop के लिए प्रति-route request metrics, access logs, और trace spans।

## संरचना

```mermaid
flowchart LR
    subgraph CP[Control plane]
        CA[Certificate authority]
        CFG[Config and service discovery]
    end
    subgraph PodA[Orders pod]
        A[Orders service] <--> PA[Proxy]
    end
    subgraph PodB[Inventory pod]
        PB[Proxy] <--> B[Inventory service]
    end
    PA <-->|mutual TLS| PB
    CFG -.->|routes, policy, endpoints| PA
    CFG -.->|routes, policy, endpoints| PB
    CA -.->|workload certificates| PA
    CA -.->|workload certificates| PB
    PA -.->|metrics and spans| OBS[(Telemetry backend)]
    PB -.->|metrics and spans| OBS
```

orders सर्विस `http://inventory` को एक सामान्य request भेजती है। उसका स्थानीय proxy एक स्वस्थ inventory endpoint चुनता है, control plane के प्रमाणपत्रों का उपयोग करके उस endpoint के proxy से एक mutual TLS connection खोलता है, कॉन्फ़िगर timeout और पुनःप्रयास नीति लागू करता है, और कॉल रिकॉर्ड करता है। प्राप्त करने वाला proxy localhost पर inventory सर्विस को अग्रेषित करने से पहले प्राधिकरण नीति के विरुद्ध कॉलर की पहचान जाँचता है। कोई भी सर्विस hop के लिए प्रमाणपत्र, पुनःप्रयास, या metrics नहीं संभालती। control plane request पथ में नहीं है; अगर यह बंद होता है, तो proxies अपने अंतिम ज्ञात कॉन्फ़िगरेशन के साथ काम करते रहते हैं।

## उदाहरण

mesh स्वयं YAML में या एक प्लेटफ़ॉर्म API के ज़रिए कॉन्फ़िगर होता है, इसलिए दिखाने लायक़ TypeScript वह है जो application में बदलता है। mesh से पहले, हर सर्विस अपना पुनःप्रयास, timeout, TLS, और metrics कोड ढोती थी। mesh के साथ, client छोटा होता है, और application केवल वह रखता है जो proxy नहीं जान सकता: उपयोगकर्ता के request से समय-सीमाएँ, trace context, और बिज़नेस-स्तर fallbacks।

```typescript
import { AsyncLocalStorage } from "node:async_hooks";

// Trace headers the proxies emit spans for. The app must copy them from inbound to outbound requests,
// because the proxy cannot tell which outbound call belongs to which inbound one.
const PROPAGATED_HEADERS = ["traceparent", "tracestate", "baggage", "x-request-id"] as const;

interface RequestContext {
  headers: Record<string, string>;
  deadline: number; // epoch ms after which the user no longer cares
}

export const requestContext = new AsyncLocalStorage<RequestContext>();

export class ServiceUnavailableError extends Error {
  constructor(public readonly service: string, public readonly status: number) {
    super(`${service} answered HTTP ${status}`);
  }
}

// No TLS, retries, or metrics here: the sidecar owns them. Plain HTTP to a logical name.
export async function callService<T>(service: string, path: string, init: RequestInit = {}): Promise<T> {
  const ctx = requestContext.getStore();
  const headers = new Headers(init.headers);
  for (const name of PROPAGATED_HEADERS) {
    const value = ctx?.headers[name];
    if (value) headers.set(name, value);
  }

  // Respect the caller's remaining time budget; the mesh timeout is only an upper bound.
  const remaining = ctx ? ctx.deadline - Date.now() : 5_000;
  if (remaining <= 0) throw new ServiceUnavailableError(service, 504);

  const response = await fetch(`http://${service}${path}`, {
    ...init,
    headers,
    signal: AbortSignal.timeout(remaining),
  });
  if (!response.ok) throw new ServiceUnavailableError(service, response.status);
  return (await response.json()) as T;
}
```

सर्विस प्रति आने वाले request एक बार context बाँधती है, फिर दूसरी सर्विसों को ऐसे कॉल करती है जैसे नेटवर्क सरल हो।

```typescript
import { createServer, type IncomingMessage } from "node:http";

interface StockLevel { sku: string; available: number }

function contextFrom(req: IncomingMessage): RequestContext {
  const headers: Record<string, string> = {};
  for (const name of PROPAGATED_HEADERS) {
    const value = req.headers[name];
    if (typeof value === "string") headers[name] = value;
  }
  return { headers, deadline: Date.now() + 2_000 };
}

const server = createServer((req, res) => {
  requestContext.run(contextFrom(req), async () => {
    const sku = new URL(req.url ?? "/", "http://localhost").searchParams.get("sku") ?? "";
    try {
      const stock = await callService<StockLevel>("inventory", `/stock/${encodeURIComponent(sku)}`);
      res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ sku, inStock: stock.available > 0 }));
    } catch (error) {
      // Business fallback the mesh cannot choose for us: show "availability unknown" instead of failing the page.
      const status = error instanceof ServiceUnavailableError ? error.status : 500;
      res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ sku, inStock: null, degraded: status }));
    }
  });
});

server.listen(8080);
```

इस बीच प्लेटफ़ॉर्म टीम बाक़ी घोषित करती है। Istio के शब्दों में, `inventory` के लिए एक `VirtualService` एक 1.5 सेकंड timeout और connection विफलताओं और `503` responses पर अधिकतम दो पुनःप्रयास सेट करता है, और ट्रैफ़िक को वर्ज़न `v1` और `v2` के बीच 95 से 5 बाँटता है। एक `DestinationRule` outlier पहचान चालू करता है, और `STRICT` मोड में एक `PeerAuthentication` नीति namespace के लिए mutual TLS आवश्यक करती है। Linkerd अपने संसाधनों से समान इरादा व्यक्त करता है। इनमें से कुछ भी TypeScript को नहीं छूता।

## कब उपयोग करें

- आप कई भाषाओं में कई सर्विसें चलाते हैं, और उनमें सुसंगत सुरक्षा, विश्वसनीयता, और telemetry चाहिए।
- सुरक्षा encrypted, परस्पर प्रमाणित service-to-service ट्रैफ़िक आवश्यक करती है, और प्रति सर्विस प्रमाणपत्र प्रबंधित करना यथार्थवादी नहीं।
- आपको कोड बदलाव के बिना कई सर्विसों में सूक्ष्म ट्रैफ़िक नियंत्रण (canaries, header-आधारित routing, mirroring) चाहिए।
- एक प्लेटफ़ॉर्म टीम मौजूद है, या नियोजित है, जिसके पास दूसरी टीमों के लिए एक उत्पाद के रूप में mesh संचालित करने के कौशल और समय हैं।
- आप पहले से Kubernetes जैसे एक container orchestrator पर चलते हैं, जिसे अधिकांश meshes मानते हैं।

## कब उपयोग न करें

- आपके पास एक भाषा में मुट्ठी भर सर्विसें हैं; एक अच्छी तरह बनाए रखी साझा library या [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/) लागत के एक अंश पर अधिकांश लाभ देता है।
- latency बजट इतने तंग हैं कि प्रति कॉल दो अतिरिक्त proxy hops मायने रखते हैं, जैसे कुछ trading या real-time सिस्टमों में।
- कोई mesh का मालिक नहीं हो सकता। upgrades, प्रमाणपत्र प्राधिकरण स्वास्थ्य, और proxy कॉन्फ़िगरेशन debugging निरंतर काम हैं, और एक बिना मालिक का mesh ही outage बन जाता है।
- आपकी मुख्य ज़रूरत बाहरी clients से सिस्टम में ट्रैफ़िक प्रबंधित करना है; वह एक [API गेटवे](../api-गेटवे/) का काम है।
- आप आशा करते हैं कि mesh एक [डिस्ट्रिब्यूटेड मोनोलिथ](../डिस्ट्रिब्यूटेड-मोनोलिथ/) ठीक कर देगा; यह बातूनी, कसकर जुड़ी कॉलों को अधिक अवलोकनीय बनाता है, कम जुड़ा नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| application बदलाव के बिना समान mutual TLS और workload पहचान | हर hop पर proxies से अतिरिक्त latency और संसाधन उपयोग |
| हर कॉल के लिए सुसंगत metrics, logs, और trace spans | स्थापित, upgrade, और debug करने को एक जटिल वितरित सिस्टम |
| सर्विसें फिर से तैनात किए बिना नीति बदलाव (timeouts, routing, प्राधिकरण) | विफलताओं का निदान कठिन हो सकता है: app था, proxy, या config? |
| भाषा-अज्ञेय: हर runtime के लिए एक जैसा काम करता है | सामान्य पुनःप्रयास non-idempotent या समय-सीमा-बद्ध कॉलों के लिए ग़लत हो सकते हैं |
| प्लेटफ़ॉर्म स्तर पर canaries, mirroring, और fault injection सक्षम करता है | टीमें यह समझ खो सकती हैं कि उनकी अपनी नेटवर्क कॉलें कैसे व्यवहार करती हैं |

केंद्रीय तनाव समानता और संदर्भ के बीच है। mesh हर कॉल पर एक जैसे नियम सस्ते और विश्वसनीय रूप से लागू करता है, क्योंकि यह कुछ नहीं जानता कि कॉलों का क्या मतलब है। ठीक इसीलिए यह तय नहीं कर सकता कि क्या एक `POST /payments` पुनःप्रयास के लिए सुरक्षित है, एक स्वीकार्य fallback क्या है, या उपयोगकर्ता की समय-सीमा में कितना बचा है। mesh को तंत्र (encryption, पहचान, connection-स्तर पुनःप्रयास, routing, telemetry) के लिए उपयोग करें और अर्थ (idempotency, समय-सीमाएँ, fallbacks) को application में रखें। जो टीमें सब कुछ mesh में धकेलती हैं उन्हें बेहतर dashboards के साथ पुनःप्रयास तूफ़ान मिलते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **trace headers आगे बढ़ाएँ।** proxies spans जारी करते हैं, लेकिन केवल application एक आने वाले request को उसकी जाने वाली कॉलों से जोड़ सकता है। आगे बढ़ाए बिना, [डिस्ट्रिब्यूटेड ट्रेसिंग](../डिस्ट्रिब्यूटेड-ट्रेसिंग/) असंबद्ध टुकड़े दिखाता है।
- **सावधानी से, एक बार पुनःप्रयास करें।** अगर application और mesh दोनों पुनःप्रयास करते हैं, तो प्रयास हर परत पर गुणा होते हैं। प्रति कॉल पथ एक स्वामी चुनें, केवल idempotent ऑपरेशनों का पुनःप्रयास करें, और पुनःप्रयास बजट उपयोग करें।
- **समय-सीमाएँ app में रखें।** एक mesh timeout प्रति hop है; उपयोगकर्ता की समय-सीमा hops में फैली है। [डेडलाइन प्रोपेगेशन](../डेडलाइन-प्रोपेगेशन/) देखें।
- **धीरे-धीरे rollout करें।** अनुमेय mutual TLS और केवल अवलोकनीयता से शुरू करें, फिर namespace दर namespace सख़्त मोड लागू करें।
- **startup और shutdown क्रम पर नज़र रखें।** एक application जो अपने sidecar के तैयार होने से पहले कॉल करने लगता है, या एक sidecar जो application के ख़ाली होने से पहले बाहर निकलता है, झूठी विफलताएँ पैदा करता है। हाल के Kubernetes वर्ज़न मूल sidecar containers का समर्थन करते हैं जो मुख्य container से पहले शुरू होते और बाद में रुकते हैं।
- **sidecarless मोडों पर विचार करें।** Istio का ambient मोड और दूसरे प्रति-node डिज़ाइन अलग अलगाव लाभ-हानि के साथ प्रति-pod ऊपरी भार काटते हैं।
- **संसाधनों का बजट बनाएँ।** proxy CPU और memory सैकड़ों pods में जुड़ते हैं; मापें और सीमाएँ सेट करें।
- **fault injection से टेस्ट करें।** यह सत्यापित करने के लिए mesh के delay और abort injection उपयोग करें कि application के fallbacks वास्तव में काम करते हैं।

## ज्ञात उपयोग

- इस्टियो, Envoy proxy पर बना, sidecar और ambient (sidecarless) डेटा प्लेन के साथ।
- लिंकर्डी, Buoyant द्वारा बनाया, अपने हल्के Rust proxy के साथ; वह परियोजना जिसने “service mesh” शब्द को लोकप्रिय बनाया।
- हैशीकॉर्प का Consul service mesh, Kubernetes और virtual machines पर उपयोग योग्य।
- सिलियम service mesh, जो kernel में eBPF और परत 7 फ़ीचरों के लिए एक प्रति-node Envoy उपयोग करता है।
- प्रबंधित पेशकशें, जैसे एज़्योर क्यूबरनेटीज़ सर्विस के लिए इस्टियो-आधारित सर्विस मेश ऐड-ऑन और गूगल क्लाउड सर्विस मेश।

## संबंधित पैटर्न

- [साइडकार](../साइडकार/): वह तैनाती तंत्र जिसे अधिकांश meshes उपयोग करते हैं; एक mesh sidecars का एक बेड़ा और एक control plane है।
- [एम्बेसडर](../एम्बेसडर/): एक सर्विस की बाहर जाने वाली कॉलों के लिए एक प्रक्रिया-बाहर proxy; एक mesh इसे केंद्रीय प्रबंधन के साथ हर सर्विस तक सामान्यीकृत करता है।
- [API गेटवे](../api-गेटवे/): बाहरी clients से north-south ट्रैफ़िक संभालता है; mesh सर्विसों के बीच east-west ट्रैफ़िक संभालता है। कई सिस्टम दोनों चलाते हैं।
- [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/): प्रक्रिया-भीतर विकल्प, वही चिंताएँ प्रति भाषा एक साझा library में रखना।
- [सर्वर-साइड डिस्कवरी](../सर्वर-साइड-डिस्कवरी/): mesh proxy वह router बनता है जो तार्किक नामों को endpoints में हल करता है।
- [सर्किट ब्रेकर](../सर्किट-ब्रेकर/): meshes इसका अनुमान outlier पहचान और connection सीमाओं से लगाते हैं; application-स्तर breakers अभी भी fallbacks के मालिक हैं।
- [डिस्ट्रिब्यूटेड ट्रेसिंग](../डिस्ट्रिब्यूटेड-ट्रेसिंग/): mesh spans जारी करता है, application context आगे बढ़ाता है।
- [कैनरी रिलीज़](../कैनरी-रिलीज़/): mesh में भारित routing इसे चलाने का एक सामान्य तरीक़ा है।

## संदर्भ और आगे पढ़ने के लिए

- William Morgan, “What's a service mesh? And why do I need one?”, Buoyant blog, 2017। वह लेख जिसने अधिकांश व्यवसायियों के लिए शब्द को परिभाषित किया।
- Buoyant, “What is a service mesh?”। <https://buoyant.io/what-is-a-service-mesh>
- Linkerd दस्तावेज़ीकरण, “What is a service mesh?”। <https://linkerd.io/what-is-a-service-mesh/>
- Istio दस्तावेज़ीकरण, “The Istio service mesh”। <https://istio.io/latest/about/service-mesh/>
- Envoy दस्तावेज़ीकरण, “What is Envoy”। <https://www.envoyproxy.io/docs/envoy/latest/intro/what_is_envoy>
- Chris Richardson, “Pattern: Service mesh”, microservices.io। <https://microservices.io/patterns/deployment/service-mesh.html>
- Sam Newman, *Building Microservices*, दूसरा संस्करण, O'Reilly, 2021। service meshes पर और वे कब अपनाने लायक़ हैं इस पर चर्चा करता है।
- SPIFFE, Secure Production Identity Framework for Everyone। <https://spiffe.io/>
- Wikipedia, “Service mesh”। <https://en.wikipedia.org/wiki/Service_mesh>
