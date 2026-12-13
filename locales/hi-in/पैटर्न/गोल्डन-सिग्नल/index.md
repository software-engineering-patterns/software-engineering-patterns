---
title: गोल्डन सिग्नल
slug: गोल्डन-सिग्नल
category: devops
kind: pattern
summary: हर उपयोगकर्ता-सामने सर्विस की चार संकेतों (latency, traffic, त्रुटियाँ, और संतृप्ति) के ज़रिए निगरानी करें ताकि dashboards और alerts उससे शुरू हों जो उपयोगकर्ता महसूस करते हैं, न कि जो भी metrics संयोग से मौजूद हों।
aliases:
  - गोल्डन सिग्नल्स
  - स्वर्णिम संकेत
  - चार स्वर्णिम संकेत
  - Golden Signals
  - Four Golden Signals
tags:
  - site-reliability-engineering
  - observability
  - monitoring
  - metrics
related:
  - एप्लिकेशन-मेट्रिक्स
  - सर्विस-लेवल-ऑब्जेक्टिव
  - एरर-बजट
  - सिंथेटिक-मॉनिटरिंग
  - डिस्ट्रिब्यूटेड-ट्रेसिंग
  - लोड-शेडिंग
  - रनबुक
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
---
# गोल्डन सिग्नल

## सारांश

स्वर्णिम संकेत चार माप हैं जो, एक साथ लिए जाने पर, लगभग किसी भी अनुरोध-परोसने वाले सिस्टम के स्वास्थ्य का वर्णन करते हैं: **latency** (अनुरोधों में कितना समय लगता है), **traffic** (कितनी माँग है), **त्रुटियाँ** (कितने अनुरोध विफल होते हैं), और **संतृप्ति** (सर्विस कितनी भरी है)। गूगल की *Site Reliability Engineering* पुस्तक ने उन्हें एक उपयोगकर्ता-सामने सिस्टम के लिए निगरानी के न्यूनतम समूह के रूप में प्रस्तावित किया। अगर आप केवल चार चीज़ें माप सकते हैं, तो इन्हें मापें, और पहले इनके आसपास dashboards और alerts बनाएँ।

## अन्य नाम

चार स्वर्णिम संकेत (Four Golden Signals)।

## उद्देश्य

हर सर्विस को स्वास्थ्य मापों का एक छोटा, सुसंगत, उपयोगकर्ता-केंद्रित समूह दें, ताकि कोई भी एक नज़र में बता सके कि एक सर्विस स्वस्थ है या नहीं, और ताकि alerts आंतरिक कारणों के बजाय उन लक्षणों पर ट्रिगर हों जिन्हें उपयोगकर्ता महसूस करते हैं।

## समस्या

एक logistics कंपनी चालीस सर्विसें चलाती है। हर टीम ने अपने metrics चुने। route-योजना सर्विस दो सौ time series निर्यात करती है, जिसमें garbage collection विराम, thread pool आकार, और cache hit दरें शामिल हैं, लेकिन कुछ भी नहीं जो बताए कि एक route अनुरोध में कितना समय लगता है। tracking सर्विस औसत response समय रिपोर्ट करती है, जो पिछले सप्ताह के incident के दौरान ठीक दिखा क्योंकि कुछ तेज़ health checks ने धीमे अनुरोधों को पतला कर दिया। label-printing सर्विस त्रुटियाँ गिनती है लेकिन कुल अनुरोध नहीं, इसलिए कोई नहीं बता सकता कि प्रति घंटे पचास त्रुटियाँ एक संकट है या शोर।

जब एक incident कई सर्विसों में फैलता है, on-call engineer पाँच टीमों द्वारा पाँच शब्दावलियों के साथ बनाए पाँच dashboards खोलता है और यह पता लगाने की कोशिश करता है कि कौन सी सर्विस स्रोत है और कौन सी पीड़ित। alerts उतने ही असमान हैं: कुछ सर्विसें CPU उपयोग पर page करती हैं, बाकी बिल्कुल कुछ नहीं पर। संगठन के पास भरपूर [एप्लिकेशन मेट्रिक्स](../एप्लिकेशन-मेट्रिक्स/) हैं; इसमें इस बारे में सहमति की कमी है कि उनमें से कौन से कुछ मायने रखते हैं।

## संदर्भ और प्रभावी कारक

- **बहुत सारे metrics महत्वपूर्ण वालों को छिपाते हैं।** instrumentation सस्ता है, ध्यान नहीं। पचास panels वाला एक dashboard ऐसा dashboard है जिसे एक outage के दौरान कोई नहीं पढ़ता।
- **उपयोगकर्ता लक्षण नोटिस करते हैं, कारण नहीं।** धीमे पृष्ठ, विफल अनुरोध, और timeouts वे हैं जो उपयोगकर्ताओं के लिए मायने रखते हैं। ऊँचा CPU उपयोग केवल तब मायने रखता है जब यह उनमें से एक का कारण बने।
- **औसत झूठ बोलते हैं।** माध्य latency उन धीमे अनुरोधों को छिपाता है जो उपयोगकर्ताओं को छोड़ने पर मजबूर करते हैं; सबसे धीमे 1% सबसे ज़्यादा मायने रख सकते हैं, जैसा Dean और Barroso के “The Tail at Scale” में वर्णित है।
- **विफलता मोड परस्पर क्रिया करते हैं।** एक त्रुटि उछाल latency घटा सकता है (तेज़ी से विफल होना), और संतृप्ति त्रुटियाँ बढ़ाने से बहुत पहले latency बढ़ा सकती है। उनमें से किसी एक की व्याख्या के लिए आपको कई संकेत चाहिए।
- **टीमों को एक साझा भाषा चाहिए।** सर्विसों में सुसंगत नाम और अर्थ cross-service dashboards और on-call rotations संभव बनाते हैं।
- **क्षमता समस्याएँ धीरे-धीरे आती हैं।** संतृप्ति अक्सर latency और त्रुटियों के हिलने से घंटों या दिनों पहले परेशानी की चेतावनी देती है।

## समाधान

हर अनुरोध-परोसने वाले घटक को सुसंगत नामों और आयामों के साथ वही चार संकेत रिपोर्ट करने के लिए instrument करें, और उनसे हर सर्विस का प्राथमिक dashboard और इसके पहले alerts बनाएँ।

- **Latency**: एक अनुरोध परोसने में लगने वाला समय, एक वितरण के रूप में दर्ज ताकि आप 50वें, 95वें, और 99वें जैसे percentiles पढ़ सकें। सफल और विफल अनुरोधों को अलग से ट्रैक करें। SRE पुस्तक बताती है कि एक तेज़ त्रुटि (एक तत्काल `500`) latency को बेहतर दिखा सकती है जबकि उपयोगकर्ता पीड़ित होते हैं, और एक धीमी त्रुटि एक तेज़ से बदतर है।
- **Traffic**: सिस्टम पर माँग एक इकाई में जो इसके लिए समझ में आए, जैसे प्रति सेकंड HTTP अनुरोध, प्रति सेकंड उपभोग messages, प्रति सेकंड लेनदेन, या समवर्ती sessions।
- **त्रुटियाँ**: विफल होने वाले अनुरोधों की दर, चाहे स्पष्ट रूप से (एक `5xx` status), अंतर्निहित रूप से (ग़लत सामग्री के साथ एक `200`), या नीति द्वारा (एक प्रतिबद्ध सीमा से धीमा कोई भी response एक त्रुटि गिना जाता है)।
- **संतृप्ति**: सबसे बाधित संसाधन कितना भरा है, जैसे memory, connection pools, thread pools, queue गहराई, disk I/O, या event loop विलंब। वह चुनें जो *इस* सर्विस को सीमित करता है। संतृप्ति अक्सर एक अग्रणी संकेतक के रूप में सबसे अच्छी व्यक्त होती है: एक ज्ञात सीमा के निकट उपयोग, या एक बढ़ती queue।

चार संकेत एक [queueing](https://en.wikipedia.org/wiki/Queueing_theory) सिस्टम की संरचना पर map होते हैं: आगमन (traffic), सेवा समय (latency), विफलताएँ (त्रुटियाँ), और queue और क्षमता (संतृप्ति)। यही कारण है कि वे इतनी अच्छी तरह सामान्यीकृत होते हैं।

दो संबंधित विधियाँ पड़ोसी क्षेत्र को कवर करती हैं। Tom Wilkie की RED विधि (rate, errors, duration) संतृप्ति के बिना स्वर्णिम संकेत है, अनुरोध-चालित microservices के लिए। Brendan Gregg की USE विधि (utilization, saturation, errors) हर सर्विस के बजाय हर *संसाधन* (CPU, disks, network interfaces) पर लागू होती है। कई टीमें सर्विसों के लिए RED या स्वर्णिम संकेत और उनके नीचे के infrastructure के लिए USE उपयोग करती हैं।

## संरचना

```mermaid
flowchart LR
    Clients[Clients] -->|requests| Svc[Order service]
    Svc --> Dep[(Database and dependencies)]
    Svc -.->|"traffic: requests/s"| M[(Metrics backend)]
    Svc -.->|"errors: failed requests/s"| M
    Svc -.->|"latency: histogram by outcome"| M
    Svc -.->|"saturation: pool use, event loop delay"| M
    M --> Dash[Golden signals dashboard]
    M --> Alerts["Symptom alerts (errors, latency)"]
    M --> Cap["Capacity warnings (saturation)"]
```

हर सर्विस वही चार संकेत उत्सर्जित करती है, समान नामों और labels (सर्विस, route, परिणाम) के साथ। metrics backend उन्हें प्रति सर्विस एक मानक dashboard, त्रुटियों और latency पर लक्षण-आधारित alerts (आदर्श रूप से एक [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/) के रूप में व्यक्त), और संतृप्ति पर क्षमता चेतावनियों में बदलता है जो page करने के बजाय tickets खोलती हैं।

## उदाहरण

नीचे का TypeScript OpenTelemetry metrics API के साथ एक order सर्विस को instrument करता है। एक wrapper हर अनुरोध के लिए traffic, त्रुटियाँ, और latency दर्ज करता है; संतृप्ति database connection pool और Node.js event loop विलंब से आती है, वे दो संसाधन जो यह सर्विस पहले समाप्त करती है।

```typescript
import { metrics, type Attributes } from "@opentelemetry/api";
import { monitorEventLoopDelay } from "node:perf_hooks";

const meter = metrics.getMeter("order-service", "1.4.0");

// Latency histogram doubles as the traffic and error source: its count gives
// requests per second and the outcome attribute separates failures.
const requestDuration = meter.createHistogram("http.server.request.duration", {
  description: "Duration of inbound HTTP requests",
  unit: "s",
});
const inFlight = meter.createUpDownCounter("http.server.active_requests", {
  description: "Requests currently being served",
});

type Outcome = "success" | "client_error" | "server_error";

function outcomeFor(status: number): Outcome {
  if (status >= 500) return "server_error";
  if (status >= 400) return "client_error";
  return "success";
}

interface HttpResult { status: number; body: unknown }

export async function instrumented(
  route: string,
  method: string,
  handler: () => Promise<HttpResult>,
): Promise<HttpResult> {
  const base: Attributes = { "http.route": route, "http.request.method": method };
  const started = performance.now();
  inFlight.add(1, base);
  let status = 500;
  try {
    const result = await handler();
    status = result.status;
    return result;
  } finally {
    inFlight.add(-1, base);
    requestDuration.record((performance.now() - started) / 1000, {
      ...base,
      "http.response.status_code": status,
      outcome: outcomeFor(status),
    });
  }
}
```

संतृप्ति सर्विस के लिए विशिष्ट है। यहाँ, connection pool का उपयोग और event loop का 99वाँ-percentile विलंब observable gauges के रूप में रिपोर्ट किए जाते हैं जिन्हें SDK हर संग्रह चक्र पर पढ़ता है।

```typescript
interface ConnectionPool { readonly size: number; readonly inUse: number; readonly waiting: number }
declare const ordersDbPool: ConnectionPool;

const loopDelay = monitorEventLoopDelay({ resolution: 20 });
loopDelay.enable();

meter
  .createObservableGauge("db.client.connection.utilization", {
    description: "Fraction of database connections in use",
  })
  .addCallback((result) => {
    result.observe(ordersDbPool.inUse / ordersDbPool.size, { pool: "orders-db" });
  });

meter
  .createObservableGauge("db.client.connection.waiting", { description: "Requests waiting for a connection" })
  .addCallback((result) => result.observe(ordersDbPool.waiting, { pool: "orders-db" }));

meter
  .createObservableGauge("nodejs.eventloop.delay.p99", { description: "Event loop delay, 99th percentile", unit: "s" })
  .addCallback((result) => {
    result.observe(loopDelay.percentile(99) / 1e9); // nanoseconds to seconds
    loopDelay.reset();
  });

// Usage in a route handler.
declare function createOrder(input: unknown): Promise<{ id: string }>;

async function postOrders(body: unknown): Promise<HttpResult> {
  return instrumented("/orders", "POST", async () => {
    const order = await createOrder(body);
    return { status: 201, body: order };
  });
}
```

dashboard पर, चार panels स्वाभाविक रूप से पढ़ते हैं। traffic histogram की गिनती की दर है। त्रुटियाँ `outcome="server_error"` की दर भाग traffic हैं। latency `outcome="success"` का 99वाँ percentile है, विफलताओं के लिए उसी percentile के बगल में plotted। संतृप्ति pool उपयोग, प्रतीक्षारत अनुरोध, और event loop विलंब है। alerts एक SLO के ज़रिए त्रुटियों और latency पर page करते हैं; एक घंटे के लिए 80% से ऊपर संतृप्ति क्षमता काम के लिए एक ticket खोलती है।

## कब उपयोग करें

- आप एक नई सर्विस के लिए निगरानी डिज़ाइन कर रहे हैं और इसके विफलता मोड जानने से पहले एक समझदार default चाहिए।
- एक संगठन कई सर्विसों और टीमों में सुसंगत dashboards और on-call प्रथाएँ चाहता है।
- मौजूदा alerts ज़्यादातर कारण-आधारित (CPU, memory, disk) हैं और आप लक्षण-आधारित alerting की ओर बढ़ना चाहते हैं।
- आपको [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/) के लिए उम्मीदवार संकेतक चाहिए: त्रुटियाँ और latency सीधे उपलब्धता और latency SLIs पर map होते हैं।
- incidents कई सर्विसों में फैलते हैं और responders को जल्दी बताना है कि कौन सी सर्विस स्रोत है।

## कब उपयोग न करें

- batch jobs और data pipelines के लिए पूर्ण चित्र के रूप में। वहाँ, ताज़गी, throughput, पूर्णता, और शुद्धता प्रति-अनुरोध latency से अधिक मायने रखते हैं; संकेतों को मजबूर करने के बजाय अनुकूलित करें।
- गहरे निदान इकट्ठा करना बंद करने के कारण के रूप में। स्वर्णिम संकेत आपको बताते हैं *कि* कुछ ग़लत है और मोटे तौर पर *कहाँ*; [डिस्ट्रिब्यूटेड ट्रेसिंग](../डिस्ट्रिब्यूटेड-ट्रेसिंग/), logs, और profiling आपको बताते हैं *क्यों*।
- केवल संतृप्ति पर page करने के लिए। उपयोगकर्ता प्रभाव के बिना ऊँचा उपयोग एक क्षमता ticket है, सुबह 3 बजे का जागरण नहीं।
- शुद्ध infrastructure संसाधनों (एक disk, एक network interface) के लिए, जहाँ USE विधि बेहतर फ़िट होती है।
- बाहर से यात्रा जाँचने के विकल्प के रूप में। आंतरिक संकेत DNS, CDN, और certificate विफलताएँ चूकते हैं; [सिंथेटिक मॉनिटरिंग](../सिंथेटिक-मॉनिटरिंग/) जोड़ें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| छोटा, यादगार, और लगभग किसी भी अनुरोध-परोसने वाले सिस्टम पर लागू | अपने आप मूल कारणों का निदान करने के लिए बहुत मोटा |
| निगरानी को उपयोगकर्ता-दृश्य लक्षणों पर केंद्रित करता है | संतृप्ति सर्विस-विशिष्ट है और चुनने के लिए वास्तविक विचार चाहिए |
| सर्विसों और टीमों में सुसंगत शब्दावली | त्रुटियाँ सफल-दिखने वाले responses में छिप सकती हैं जब तक आप उन्हें सावधानी से परिभाषित न करें |
| SLIs और SLO-आधारित alerts के लिए स्वाभाविक स्रोत | percentile latency को histograms चाहिए, जो औसतों से अधिक storage खर्च करते हैं |
| संतृप्ति क्षमता समस्याओं की प्रारंभिक चेतावनी देती है | एकत्रित संकेत एक विफल tenant, क्षेत्र, या endpoint छिपा सकते हैं जब तक आप आयाम न जोड़ें |

केंद्रीय तनाव सरलता और कवरेज के बीच है। चार संकेत मानकीकृत करने और दबाव में पढ़ने में आसान हैं, जो पूरा मुद्दा है, लेकिन कोई निश्चित सूची हर विफलता मोड नहीं पकड़ती। स्वर्णिम संकेतों को फ़र्श मानें, छत नहीं: हर सर्विस को वे मिलते हैं, सुसंगत नामों के साथ, किसी और चीज़ से पहले; फिर हर टीम वे कुछ सर्विस-विशिष्ट metrics जोड़ती है जिन्हें इसके अपने incidents ने मायने रखने वाला दिखाया है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **latency के लिए औसत नहीं, histograms उपयोग करें।** अवधियों को एक histogram में दर्ज करें ताकि backend instances में percentiles गणना कर सके। आप उन percentiles का सही ढंग से औसत नहीं ले सकते जिन्हें हर instance ने अपने आप गणना किया।
- **latency को परिणाम द्वारा विभाजित करें।** तेज़ विफलताएँ समग्र latency को नीचे खींचती हैं और परेशानी छिपाती हैं। सफल-अनुरोध latency अलग से plot करें।
- **त्रुटियों को उपयोगकर्ता के पक्ष से परिभाषित करें।** `5xx` responses और timeouts गिनें, और वे responses भी जो सामग्री में ग़लत हैं। स्पष्ट रूप से तय करें कि `4xx` responses caller की ग़लती हैं (आमतौर पर) या आपकी (उदाहरण के लिए, [लोड शेडिंग](../लोड-शेडिंग/) के तहत `429 Too Many Requests`)।
- **प्रति सर्विस संतृप्ति चुनें।** एक Node.js सर्विस के लिए, event loop विलंब और connection pool उपयोग सामान्य हैं। एक JVM सर्विस के लिए, thread pools और heap। एक queue उपभोक्ता के लिए, queue गहराई और सबसे पुराने message की आयु।
- **cardinality पर नज़र रखें।** route और status code जैसे labels ठीक हैं; उपयोगकर्ता पहचानकर्ता और कच्चे URLs आपके metrics backend को विस्फोटित करेंगे।
- **semantic conventions का पालन करें।** HTTP metrics के लिए OpenTelemetry के semantic conventions ऐसे नाम और attributes देते हैं जिन्हें उपकरण custom configuration के बिना समझते हैं।
- **एक से अधिक जगह मापें।** load balancer के दृश्य में वे अनुरोध शामिल हैं जिन्हें आपकी सर्विस ने कभी नहीं देखा। दोनों की तुलना करें।
- **alerts को एक [रनबुक](../रनबुक/) से link करें।** हर स्वर्णिम-संकेत alert को बताना चाहिए कि इस सर्विस के लिए संकेत का क्या मतलब है और आगे कहाँ देखना है।

## ज्ञात उपयोग

- गूगल की SRE टीमें उपयोगकर्ता-सामने सिस्टमों की निगरानी के लिए आधार रेखा के रूप में चार स्वर्णिम संकेत उपयोग करती हैं, जैसा SRE पुस्तक में वर्णित है।
- ग्राफ़ाना लैब्स microservices के लिए RED विधि को बढ़ावा देता है, और कई प्रोमेथियस-आधारित dashboards इसके rate, errors, और duration layout का पालन करते हैं।
- इस्टियो और लिंकर्डी जैसे service meshes हर सर्विस के लिए स्वचालित रूप से अनुरोध मात्रा, सफलता दर, और latency उत्सर्जित करते हैं, जो कोड बदलावों के बिना चार में से तीन संकेतों को कवर करता है।
- गूगल क्लाउड मॉनिटरिंग, एज़्योर मॉनिटर एप्लिकेशन इनसाइट्स, और डेटाडॉग APM सहित प्रबंधित observability उत्पाद अनुरोध दर, त्रुटि दर, और latency को default सर्विस दृश्य के रूप में प्रस्तुत करते हैं।

## संबंधित पैटर्न

- [एप्लिकेशन मेट्रिक्स](../एप्लिकेशन-मेट्रिक्स/): माप इकट्ठा करने का तंत्र; स्वर्णिम संकेत बताते हैं कि पहले कौन से माप इकट्ठा करने हैं।
- [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/): त्रुटियाँ और latency SLIs बनते हैं, और SLO उन्हें alerts में बदलता है।
- [एरर बजट](../एरर-बजट/): burn-rate alerts आमतौर पर त्रुटि और latency संकेतों से गणना किए जाते हैं।
- [सिंथेटिक मॉनिटरिंग](../सिंथेटिक-मॉनिटरिंग/): बाहरी दृश्य जो इन अंदरूनी मापों का पूरक है।
- [डिस्ट्रिब्यूटेड ट्रेसिंग](../डिस्ट्रिब्यूटेड-ट्रेसिंग/): यह दिखाकर कि समय कहाँ गया एक latency या त्रुटि उछाल को समझाता है।
- [लोड शेडिंग](../लोड-शेडिंग/): संतृप्ति की एक प्रतिक्रिया; गिराए अनुरोध त्रुटियों के रूप में दिखते हैं, इसलिए उन्हें जानबूझकर वर्गीकृत करें।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): एक द्विआधारी instance-स्तरीय जाँच, स्वर्णिम संकेतों से मोटी।
- [रनबुक](../रनबुक/): जो responder पढ़ता है जब एक स्वर्णिम-संकेत alert चलता है।

## संदर्भ और आगे पढ़ने के लिए

- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering: How Google Runs Production Systems*, O'Reilly, 2016, अध्याय 6, “Monitoring Distributed Systems”। <https://sre.google/sre-book/monitoring-distributed-systems/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara, और Stephen Thorne (संपादक), *The Site Reliability Workbook*, O'Reilly, 2018, अध्याय “Monitoring”। <https://sre.google/workbook/monitoring/>
- Tom Wilkie, “The RED Method: How to Instrument Your Services”, Grafana Labs blog, 2018। <https://grafana.com/blog/2018/08/02/the-red-method-how-to-instrument-your-services/>
- Brendan Gregg, “The USE Method”। <https://www.brendangregg.com/usemethod.html>
- Jeffrey Dean और Luiz André Barroso, “The Tail at Scale”, *Communications of the ACM*, 56(2), 2013। <https://doi.org/10.1145/2408776.2408794>
- Brendan Gregg, *Systems Performance: Enterprise and the Cloud*, दूसरा संस्करण, Addison-Wesley, 2020।
- OpenTelemetry, “Signals” दस्तावेज़ीकरण। <https://opentelemetry.io/docs/concepts/signals/>
- Cindy Sridharan, *Distributed Systems Observability*, O'Reilly, 2018।
