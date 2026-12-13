---
title: एप्लिकेशन मेट्रिक्स
slug: एप्लिकेशन-मेट्रिक्स
category: devops
kind: pattern
summary: सर्विसों को अनुरोध गिनतियों, latency वितरणों, और व्यावसायिक परिणामों जैसे संख्यात्मक माप दर्ज करने के लिए instrument करें, और उन्हें dashboards और alerts के लिए time series के रूप में एकत्रित करें।
aliases:
  - एप्लिकेशन मेट्रिक्स
  - अनुप्रयोग माप
  - सर्विस मेट्रिक्स
  - इंस्ट्रुमेंटेशन
  - Application Metrics
  - Service metrics
  - Instrumentation
tags:
  - observability
  - monitoring
  - prometheus
  - alerting
related:
  - गोल्डन-सिग्नल
  - सर्विस-लेवल-ऑब्जेक्टिव
  - एरर-बजट
  - डिस्ट्रिब्यूटेड-ट्रेसिंग
  - लॉग-एग्रीगेशन
  - स्ट्रक्चर्ड-लॉगिंग
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
  - सिंथेटिक-मॉनिटरिंग
---
# एप्लिकेशन मेट्रिक्स

## सारांश

Application metrics संख्यात्मक माप हैं जो एक सर्विस अपने व्यवहार के बारे में दर्ज करती है, जैसे इसने कितने अनुरोध संभाले, उन्होंने कितना समय लिया, कितने विफल हुए, और इसने कितने orders दिए, memory में एकत्रित और [time series](https://en.wikipedia.org/wiki/Time_series_database) के रूप में निर्यात। क्योंकि एक metric हज़ारों घटनाओं को प्रति अंतराल कुछ संख्याओं में सारांशित करता है, यह संग्रहीत करने में सस्ता, query करने में तेज़, और dashboards और alerts के लिए आदर्श है। metrics आपको बताते हैं कि कुछ बदला और कितना; logs और traces फिर बताते हैं कि क्यों।

## अन्य नाम

सर्विस मेट्रिक्स (Service metrics), इंस्ट्रुमेंटेशन (Instrumentation), या telemetry metrics। microservices पैटर्न catalogs इसे Application metrics के रूप में सूचीबद्ध करते हैं।

## उद्देश्य

operators और developers को हर सर्विस के स्वास्थ्य और व्यावसायिक व्यवहार का एक निरंतर, कम-लागत, मात्रात्मक दृश्य दें, प्रवृत्ति विश्लेषण, क्षमता योजना, और alerting के लिए उपयुक्त।

## समस्या

एक payment सर्विस 12 instances में प्रति सेकंड 1,500 अनुरोध संभालती है। टीम ग्राहकों से समस्याओं के बारे में जानती है: पिछले मंगलवार, एक प्रदाता बदलाव ने किसी के नोटिस करने से पहले तीन घंटे तक card declines को 4% से 19% तक बढ़ाया। सर्विस ने हर decline log किया, लेकिन कोई एक log stream को scroll होते नहीं देखता, और logs से एक decline अनुपात गणना करने का मतलब लाखों पंक्तियाँ scan करना है।

जब किसी ने जाँच की, तो वे बुनियादी प्रश्नों का जल्दी उत्तर नहीं दे सके। क्या latency पिछले सप्ताह से बदतर थी? कौन सा route धीमा था? क्या सभी instances प्रभावित थे या केवल एक? क्या thread pool संतृप्त था? हर प्रश्न का मतलब एक धीमी, महँगी log query था, और कुछ (जैसे pool संतृप्ति) बिल्कुल log नहीं हुए थे।

टीम में जो कमी थी वह निरंतर अनुरक्षित संख्याओं का एक समूह था, हर क्षण हर instance के लिए रखने के लिए पर्याप्त सस्ता, जिसे एक alert नियम देख सके।

## संदर्भ और प्रभावी कारक

- **मात्रा।** हर घटना को विस्तार से दर्ज करना महँगा है; उन्हें in-process सारांशित करना सस्ता है।
- **प्रश्न ज़्यादातर दरों और वितरणों के बारे में हैं।** “प्रति सेकंड अनुरोध”, “त्रुटि अनुपात”, और “99वीं-percentile latency” अधिकांश परिचालन निर्णय चलाते हैं।
- **alerting को तेज़, विश्वसनीय queries चाहिए।** हर 30 सेकंड में मूल्यांकित एक alert नियम कच्चे logs scan नहीं कर सकता।
- **औसत झूठ बोलते हैं।** माध्य latency उस धीमी पूँछ को छिपाता है जिसे उपयोगकर्ता वास्तव में महसूस करते हैं; आपको वितरण चाहिए।
- **आयाम तब तक मदद करते हैं जब तक वे विस्फोट न करें।** metrics को route, status, और क्षेत्र द्वारा तोड़ना मूल्यवान है; उन्हें उपयोगकर्ता ID द्वारा तोड़ना लाखों series बनाता है और निगरानी सिस्टम गिरा सकता है।
- **instances आते और जाते हैं।** metrics को instances में एकत्रित होना चाहिए और restarts से सहजता से बचना चाहिए।

## समाधान

application को memory में metric objects का एक छोटा समूह बनाए रखने और उनके वर्तमान मानों को समय-समय पर एक metrics backend को उजागर या push करने के लिए instrument करें, जो उन्हें time series के रूप में संग्रहीत करता है और queries, dashboards, और alert नियमों का समर्थन करता है।

मानक metric प्रकार उपयोग करें:

- **Counter**: एक मान जो केवल बढ़ता है, जैसे संभाले अनुरोध या अस्वीकृत भुगतान। backend इससे दरें व्युत्पन्न करता है। counters restart पर reset होते हैं, और दर functions उसका हिसाब रखते हैं।
- **Gauge**: एक मान जो ऊपर और नीचे जाता है, जैसे उड़ान में अनुरोध, queue गहराई, या उपयोग में pool connections।
- **Histogram**: विन्यस्त buckets में अवलोकनों की गिनतियाँ, साथ ही उनका योग और गिनती, जैसे अनुरोध अवधियाँ। histograms instances में एकत्रित किए जा सकते हैं और [percentiles](https://en.wikipedia.org/wiki/Percentile) का अनुमान लगाने के लिए उपयोग किए जा सकते हैं।
- **Summary**: client-गणना quantiles। query करने में सस्ता, लेकिन अलग instances के quantiles सार्थक रूप से जोड़े नहीं जा सकते, इसलिए क्षैतिज रूप से बढ़ने वाली सर्विसों के लिए histograms पसंद करें।

हर metric का एक नाम और सीमित मान समूहों के साथ **labels** (attributes या dimensions भी कहलाते) का एक समूह है, जैसे `route`, `method`, `status_code`, या `outcome`। label मानों का हर अद्वितीय संयोजन एक अलग time series है, इसलिए संभावित संयोजनों की संख्या, cardinality, मुख्य लागत चालक है।

तीन स्तरों पर instrument करें:

1. **अनुरोध स्तर**: हर endpoint और हर बाहरी निर्भरता के लिए दर, त्रुटियाँ, और अवधि (RED विधि)।
2. **संसाधन स्तर**: pools, queues, और runtimes का उपयोग, संतृप्ति, और त्रुटियाँ (USE विधि), साथ ही garbage collection विराम और event-loop lag जैसे runtime metrics।
3. **व्यावसायिक स्तर**: पकड़े भुगतान, कारण द्वारा declines, दिए orders, sign-ups। ये अक्सर ऐसी समस्याओं का पता लगाते हैं जिन्हें तकनीकी metrics चूकते हैं।

प्रतिभागी हैं **instrumented code**, **metrics library** (जो in-memory registry और metric प्रकारों की स्वामी है), **exposition या export तंत्र** (backend द्वारा scrape किया एक pull endpoint, या एक collector को एक push), **time-series backend**, और इसका उपभोग करने वाले **dashboards और alert rules**।

## संरचना

```mermaid
flowchart LR
    subgraph Instance1[payment-service instance]
        C1[Handlers and clients] -->|inc, observe, set| REG1[Metrics registry]
        REG1 --> EP1["/metrics endpoint"]
    end
    subgraph Instance2[payment-service instance]
        C2[Handlers and clients] -->|inc, observe, set| REG2[Metrics registry]
        REG2 --> EP2["/metrics endpoint"]
    end
    TSDB[(Time-series backend)] -->|scrape every 15 s| EP1
    TSDB -->|scrape every 15 s| EP2
    TSDB --> DASH[Dashboards]
    TSDB --> ALERT[Alert rules]
    ALERT --> PAGE[On-call notification]
```

application कोड एक स्थानीय registry में metric objects अद्यतन करता है, जिसमें प्रति अद्यतन कुछ nanoseconds लगते हैं और कभी network पर नहीं रुकता। यहाँ दिखाए pull मॉडल में, backend instances खोजता है और एक निश्चित अंतराल पर हर एक का endpoint scrape करता है, प्रति scrape प्रति series एक नमूना संग्रहीत करता है। queries instances में एकत्रित होती हैं, और alert नियम उन queries का निरंतर मूल्यांकन करते हैं। push मॉडल में, application या एक स्थानीय collector इसके बजाय वही डेटा backend को भेजता है; OpenTelemetry दोनों का समर्थन करता है।

## उदाहरण

यह Node.js payment सर्विस `prom-client` उपयोग करती है, Node.js के लिए व्यापक रूप से उपयोग Prometheus client। यह HTTP अनुरोधों के लिए RED metrics, संतृप्ति के लिए एक उड़ान-में gauge, और भुगतान परिणामों के लिए व्यावसायिक metrics दर्ज करती है, और route templates और decline कारणों के एक निश्चित समूह का उपयोग करके backend को cardinality विस्फोटों से बचाती है।

```typescript
import { createServer, type IncomingMessage } from "node:http";
import { Counter, Gauge, Histogram, Registry, collectDefaultMetrics } from "prom-client";

const registry = new Registry();
registry.setDefaultLabels({ service: "payment-service" });
collectDefaultMetrics({ register: registry }); // process CPU, memory, event-loop lag, GC

const httpDuration = new Histogram({
  name: "http_server_request_duration_seconds",
  help: "Duration of HTTP requests handled by this service.",
  labelNames: ["method", "route", "status_code"] as const,
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [registry],
});

const inFlight = new Gauge({
  name: "http_server_requests_in_flight",
  help: "HTTP requests currently being handled.",
  registers: [registry],
});

const paymentsTotal = new Counter({
  name: "payments_total",
  help: "Payment attempts by outcome and provider.",
  labelNames: ["outcome", "provider"] as const,
  registers: [registry],
});

const declinesTotal = new Counter({
  name: "payment_declines_total",
  help: "Declined payments by normalized reason.",
  labelNames: ["reason", "provider"] as const,
  registers: [registry],
});

const capturedAmount = new Counter({
  name: "payment_captured_amount_cents_total",
  help: "Sum of captured payment amounts in minor currency units.",
  labelNames: ["currency"] as const,
  registers: [registry],
});

interface PaymentInput { orderId: string; amountCents: number; currency: string; cardToken: string }
type PaymentResult =
  | { kind: "captured"; paymentId: string; provider: string }
  | { kind: "declined"; declineCode: string; provider: string };

declare function capturePayment(input: PaymentInput): Promise<PaymentResult>;
declare function readJson(request: IncomingMessage): Promise<PaymentInput>;

// Bounded label values: unknown provider codes collapse into "other".
const KNOWN_DECLINE_REASONS = new Set(["insufficient_funds", "expired_card", "do_not_honor", "fraud_suspected"]);

async function handlePayment(input: PaymentInput): Promise<{ status: number; body: unknown }> {
  const result = await capturePayment(input);
  if (result.kind === "captured") {
    paymentsTotal.inc({ outcome: "captured", provider: result.provider });
    capturedAmount.inc({ currency: input.currency }, input.amountCents);
    return { status: 201, body: { paymentId: result.paymentId } };
  }
  const reason = KNOWN_DECLINE_REASONS.has(result.declineCode) ? result.declineCode : "other";
  paymentsTotal.inc({ outcome: "declined", provider: result.provider });
  declinesTotal.inc({ reason, provider: result.provider });
  return { status: 402, body: { declined: true, reason } };
}

const server = createServer(async (request, response) => {
  if (request.method === "GET" && request.url === "/metrics") {
    response.writeHead(200, { "content-type": registry.contentType });
    response.end(await registry.metrics());
    return;
  }

  // Label with the route template and a bounded method, never the raw URL.
  const method = request.method === "GET" || request.method === "POST" ? request.method : "OTHER";
  const route = method === "POST" && request.url === "/payments" ? "/payments" : "unmatched";
  const stopTimer = httpDuration.startTimer({ method, route });
  inFlight.inc();
  let status = 500;

  try {
    if (route === "unmatched") {
      status = 404;
      response.writeHead(status).end();
      return;
    }
    const result = await handlePayment(await readJson(request));
    status = result.status;
    response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(result.body));
  } catch {
    paymentsTotal.inc({ outcome: "error", provider: "unknown" });
    status = 500;
    response.writeHead(status).end();
  } finally {
    inFlight.dec();
    stopTimer({ status_code: String(status) });
  }
});

server.listen(8080);
```

इन metrics के Prometheus में scrape होने के साथ, समस्या के प्रश्न छोटी PromQL queries बन जाते हैं जो dashboards और alerts चला सकती हैं:

```text
# 99th-percentile latency per route over 5 minutes, across all instances
histogram_quantile(0.99, sum by (le, route) (rate(http_server_request_duration_seconds_bucket[5m])))

# Decline ratio, the number that went from 4% to 19% unnoticed
sum(rate(payments_total{outcome="declined"}[5m])) / sum(rate(payments_total[5m]))

# Saturation: in-flight requests per instance
max by (instance) (http_server_requests_in_flight)
```

decline अनुपात के, मान लें, दस मिनट के लिए इसके सामान्य साप्ताहिक स्तर के दोगुने से अधिक होने पर एक alert ने पिछले मंगलवार के प्रदाता बदलाव के मिनटों में किसी को page किया होता। कारण द्वारा `declinesTotal` विभाजन फिर तुरंत दिखाता है कि वृद्धि एक प्रदाता से `do_not_honor` है या उन सभी में `insufficient_funds`।

## कब उपयोग करें

- आप production में कोई भी सर्विस चलाते हैं और उपयोगकर्ताओं के बताने की प्रतीक्षा किए बिना जानना है कि यह स्वस्थ है या नहीं।
- आप दरों, अनुपातों, और latency percentiles पर alerts चाहते हैं, एक [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/) से जुड़े alerts सहित।
- आपको हफ़्तों और महीनों में क्षमता योजना और प्रवृत्ति डेटा सस्ते में चाहिए।
- आप तकनीकी स्वास्थ्य के साथ व्यावसायिक परिणाम (पकड़े भुगतान, sign-ups, declines) देखना चाहते हैं।
- आप कई instances चलाते हैं और एक fleet-व्यापी दृश्य चाहिए जो उन्हें सही ढंग से एकत्रित करे।

## कब उपयोग न करें

- व्यक्तिगत अनुरोधों या उपयोगकर्ताओं की जाँच करने के लिए। metrics डिज़ाइन से एकत्रित हैं; प्रति-अनुरोध विवरण के लिए [डिस्ट्रिब्यूटेड ट्रेसिंग](../डिस्ट्रिब्यूटेड-ट्रेसिंग/) और [स्ट्रक्चर्ड लॉगिंग](../स्ट्रक्चर्ड-लॉगिंग/) उपयोग करें।
- उपयोगकर्ता IDs, order IDs, email पते, या कच्चे URLs जैसे असीमित मानों वाले आयामों के लिए। उन्हें इसके बजाय spans और log घटनाओं पर रखें।
- सटीक लेखांकन के लिए। counters restart पर reset होते हैं, scrapes चूक सकते हैं, और दरें अनुमान हैं; billing और वित्तीय मिलान को एक लेनदेन संबंधी record चाहिए।
- बाहर से सर्विस जाँचने के विकल्प के रूप में। आंतरिक metrics सही दिख सकते हैं जबकि DNS या एक load balancer टूटा है; उन्हें [सिंथेटिक मॉनिटरिंग](../सिंथेटिक-मॉनिटरिंग/) और [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/) से पूरक करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| प्रति घटना बहुत सस्ता; लागत प्रति series है, प्रति अनुरोध नहीं | एकत्रीकरण व्यक्तिगत-घटना विवरण त्यागता है |
| तेज़ queries विश्वसनीय, कम-latency alerting संभव बनाती हैं | cardinality को प्रबंधित करना होगा वरना backend पीड़ित होता है |
| प्रवृत्तियों और क्षमता योजना के लिए लंबा प्रतिधारण | histograms से percentiles bucket चयन द्वारा सीमित अनुमान हैं |
| कई instances में सही ढंग से एकत्रित होता है (counters, histograms) | pull मॉडलों को service discovery चाहिए; push मॉडलों को collectors |
| एक dashboard पर व्यावसायिक और तकनीकी स्वास्थ्य | भविष्य के प्रश्नों का उत्तर देने के लिए instrumentation शुरू में डिज़ाइन करना होगा |

केंद्रीय तनाव आयामीता और लागत के बीच है। आपके जोड़े हर label metrics को काटने और निदान के लिए अधिक उपयोगी बनाता है, और backend द्वारा संग्रहीत और query की series की संख्या को गुणा करता है। 50 instances में 20 routes, 5 methods, और 40 status codes के labels वाला एक metric पहले से दसियों हज़ार series का मतलब हो सकता है। label मानों को सीमित और सार्थक रखें, उच्च-cardinality context को traces और logs में धकेलें, और एक एकत्रित उछाल से एक उदाहरण अनुरोध तक पुल बनाने के लिए exemplars (histogram नमूनों से संलग्न trace IDs) उपयोग करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **summaries पर histograms पसंद करें** जब instances क्षैतिज रूप से बढ़ते हैं, क्योंकि histogram buckets को quantiles गणना करने से पहले instances में जोड़ा जा सकता है।
- **अपने उद्देश्यों के आसपास buckets चुनें।** अगर आपका latency उद्देश्य 300 milliseconds है, तो सुनिश्चित करें कि एक bucket सीमा इसके पास बैठे, वरना percentile अनुमान ठीक वहाँ मोटा होगा जहाँ यह मायने रखता है।
- **metrics को सुसंगत रूप से नाम दें।** Prometheus परिपाटियाँ आधार इकाइयाँ (`_seconds`, `_bytes`) और counters के लिए एक `_total` प्रत्यय उपयोग करती हैं। OpenTelemetry semantic conventions `http.server.request.duration` जैसे मानक नाम परिभाषित करते हैं।
- **जिन label संयोजनों पर आप alert करते हैं उन्हें आरंभ करें।** एक counter जो कभी बढ़ा नहीं कोई series उत्पन्न नहीं करता, इसलिए एक दर-आधारित alert चल नहीं सकता। कुछ libraries आपको शून्य मानों के साथ series पहले से बनाने देती हैं।
- **निर्भरताओं को भी instrument करें।** हर बाहरी कॉल के लिए अवधि और त्रुटियाँ दर्ज करें; एक धीमी निर्भरता आपकी अपनी endpoint latency में दिखने से पहले वहाँ दिखती है।
- **RED और USE विधियों को checklists के रूप में उपयोग करें**, और [गोल्डन सिग्नल](../गोल्डन-सिग्नल/) (latency, traffic, त्रुटियाँ, संतृप्ति) को मुख्य समूह के रूप में जिसे हर सर्विस को उजागर करना चाहिए।
- **लक्षणों पर alert करें, कारणों पर नहीं।** एक [एरर बजट](../एरर-बजट/) के विरुद्ध उपयोगकर्ता-सामने त्रुटि अनुपातों और latency पर page करें; paging के बजाय निदान के लिए संसाधन metrics उपयोग करें।
- **metrics endpoint को सस्ता और केवल आंतरिक networks पर unauthenticated रखें।** यह परिचालन विवरण प्रकट करता है, इसलिए इसे किसी भी आंतरिक interface की तरह सुरक्षित करें।

## ज्ञात उपयोग

- प्रोमेथियस, मूल रूप से SoundCloud में विकसित और Kubernetes के बाद Cloud Native Computing Foundation में शामिल होने वाला दूसरा project, ने pull-आधारित, label-उन्मुख application metrics को लोकप्रिय बनाया।
- स्टैट्सडी, Etsy द्वारा जारी, और ग्रेफ़ाइट ने कई टीमों को push-आधारित counters और timers से परिचित कराया।
- Java के लिए ड्रॉपविज़ार्ड Metrics और माइक्रोमीटर (Spring Boot द्वारा उपयोग) pluggable backends के साथ metric registries प्रदान करते हैं।
- ओपनटेलीमेट्री Metrics vendor-तटस्थ instruments (counters, up-down counters, histograms, gauges) और OTLP निर्यात protocol प्रदान करता है।
- प्रबंधित backends में अमेज़न CloudWatch, Azure Monitor Metrics, Google Cloud Monitoring, Datadog, और Grafana Cloud शामिल हैं।

## संबंधित पैटर्न

- [गोल्डन सिग्नल](../गोल्डन-सिग्नल/): तय करता है कि कौन से metrics सबसे ज़्यादा मायने रखते हैं; यह पैटर्न वह है जिससे आप उन्हें उत्पन्न करते हैं।
- [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/): metrics को स्पष्ट विश्वसनीयता लक्ष्यों में बदलता है।
- [एरर बजट](../एरर-बजट/): सुविधाएँ ship करने और विश्वसनीयता में निवेश करने के बीच तय करने के लिए SLO metrics उपयोग करता है।
- [डिस्ट्रिब्यूटेड ट्रेसिंग](../डिस्ट्रिब्यूटेड-ट्रेसिंग/): उन व्यक्तिगत अपवादों को समझाता है जिन्हें metrics प्रकट करते हैं; exemplars दोनों को link करते हैं।
- [लॉग एग्रीगेशन](../लॉग-एग्रीगेशन/): वे विस्तृत घटनाएँ संग्रहीत करता है जिन्हें metrics सारांशित करते हैं।
- [स्ट्रक्चर्ड लॉगिंग](../स्ट्रक्चर्ड-लॉगिंग/): उच्च-cardinality fields के लिए सही जगह जिन्हें metric labels नहीं बनना चाहिए।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): एक द्विआधारी liveness या readiness जाँच, निरंतर मापों का पूरक।
- [सिंथेटिक मॉनिटरिंग](../सिंथेटिक-मॉनिटरिंग/): बाहर से सर्विस मापता है, उन विफलताओं को पकड़ते हुए जिन्हें आंतरिक metrics नहीं देख सकते।

## संदर्भ और आगे पढ़ने के लिए

- Chris Richardson, “Pattern: Application metrics”, microservices.io। <https://microservices.io/patterns/observability/application-metrics.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, अध्याय 11, “Developing production-ready services”। <https://www.manning.com/books/microservices-patterns>
- Prometheus दस्तावेज़ीकरण, “Metric types”। <https://prometheus.io/docs/concepts/metric_types/>
- Prometheus दस्तावेज़ीकरण, “Instrumentation” सर्वोत्तम प्रथाएँ। <https://prometheus.io/docs/practices/instrumentation/>
- Prometheus दस्तावेज़ीकरण, “Histograms and summaries”। <https://prometheus.io/docs/practices/histograms/>
- Prometheus दस्तावेज़ीकरण, “Metric and label naming”। <https://prometheus.io/docs/practices/naming/>
- OpenTelemetry, “Metrics”। <https://opentelemetry.io/docs/concepts/signals/metrics/>
- Rob Ewaschuk, “Monitoring Distributed Systems”, Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 6 में। <https://sre.google/sre-book/monitoring-distributed-systems/>
- Tom Wilkie, “The RED Method: How to Instrument Your Services”, Grafana Labs blog, 2018। <https://grafana.com/blog/the-red-method-how-to-instrument-your-services/>
- Brendan Gregg, “The USE Method”। <https://www.brendangregg.com/usemethod.html>
- Brian Brazil, *Prometheus: Up & Running*, O'Reilly, 2018।
- `prom-client`, Node.js के लिए Prometheus client। <https://github.com/siimon/prom-client>
