---
title: डिस्ट्रिब्यूटेड ट्रेसिंग
slug: डिस्ट्रिब्यूटेड-ट्रेसिंग
category: devops
kind: pattern
summary: हर अनुरोध को सर्विस सीमाओं के पार एक trace ID साझा करते समयबद्ध spans के एक पेड़ के रूप में फ़ॉलो करें, ताकि आप देख सकें कि समय कहाँ गया और यह कहाँ विफल हुआ।
aliases:
  - डिस्ट्रिब्यूटेड ट्रेसिंग
  - वितरित अनुरेखण
  - अनुरोध ट्रेसिंग
  - एंड-टू-एंड ट्रेसिंग
  - Distributed Tracing
  - Request tracing
  - End-to-end tracing
tags:
  - observability
  - microservices
  - latency
  - opentelemetry
related:
  - कोरिलेशन-आइडेंटिफ़ायर
  - लॉग-एग्रीगेशन
  - स्ट्रक्चर्ड-लॉगिंग
  - एप्लिकेशन-मेट्रिक्स
  - एक्सेप्शन-ट्रैकिंग
  - माइक्रोसर्विस-आर्किटेक्चर
  - डेडलाइन-प्रोपेगेशन
  - साइडकार
---
# डिस्ट्रिब्यूटेड ट्रेसिंग

## सारांश

Distributed tracing एक अकेले अनुरोध का पथ हर उस सर्विस, queue, और डेटाबेस से दर्ज करता है जिसे यह छूता है। काम की हर इकाई एक span बन जाती है जिसमें एक शुरू समय, एक अवधि, attributes, और इसके parent का एक pointer होता है; एक अनुरोध के सभी spans एक trace ID साझा करते हैं जो headers में अनुरोध के साथ यात्रा करता है। एकत्रित होकर, spans एक समयरेखा बनाते हैं जो ठीक दिखाती है कि कौन सा hop धीमा था या विफल हुआ, कुछ ऐसा जो किसी एक सर्विस के logs या metrics आपको नहीं दिखा सकते।

## अन्य नाम

अनुरोध ट्रेसिंग (Request tracing), एंड-टू-एंड ट्रेसिंग (End-to-end tracing)। microservices पैटर्न भाषा में यह “Distributed tracing” के रूप में दिखता है; पुराने सिस्टम प्रसारित ID को एक “request ID” या “transaction ID” कहते थे।

## उद्देश्य

एक वितरित सिस्टम में हर अनुरोध के कारण पथ और समय को अवलोकनीय बनाएँ, ताकि आप उन latency और त्रुटियों को समझा सकें जो किसी एक सर्विस से नहीं बल्कि सर्विसों की परस्पर क्रिया से उभरती हैं।

## समस्या

एक ग्राहक रिपोर्ट करता है कि checkout कभी-कभी आठ सेकंड लेता है। checkout API के metrics 7.9 सेकंड की एक 95वीं-percentile latency दिखाते हैं, इसलिए यह वास्तविक है। लेकिन checkout API cart सर्विस को बुलाता है, जो pricing को बुलाती है, जो एक promotions सर्विस को बुलाती है, और checkout क्रम में inventory और payments को भी बुलाता है। उन सर्विसों में से हर एक के अपने dashboards हैं, और हर एक स्वस्थ दिखता है: किसी सर्विस का p95 900 milliseconds से ऊपर नहीं।

धीमापन संयोजन में रहता है। शायद pricing प्रति cart line एक बार promotions को बुलाती है, इसलिए 40 items वाले carts 40 क्रमिक कॉलें करते हैं। शायद inventory सफल होने से पहले एक lock timeout को तीन बार retry करती है। प्रति-सर्विस metrics इन प्रभावों को औसत में मिटा देते हैं, और एक धीमे अनुरोध के लिए सात सर्विसों में logs खोजना धीमा और अनुमान-भारी है जब तक हर पंक्ति एक साझा पहचानकर्ता और एक timestamp न रखे जिस पर आप भरोसा करते हैं।

आपको एक धीमे अनुरोध की एक तस्वीर चाहिए: इसकी हर कॉल, क्रम में, अवधियों, nesting, और त्रुटियों के साथ।

## संदर्भ और प्रभावी कारक

- **latency संरचनात्मक है।** एक अनुरोध का end-to-end समय इसके hops का योग (या समानांतर काम के लिए अधिकतम) है, साथ ही बीच में queuing।
- **कोई सर्विस पूरा पथ नहीं देखती।** हर टीम अपनी सर्विस instrument करती है; समग्र आकार केवल तब दिखता है जब टुकड़े जुड़ते हैं।
- **context को process सीमाएँ पार करनी होंगी।** HTTP, gRPC, और message queues सभी को trace पहचान ले जानी होगी, उन सर्विसों के ज़रिए भी जिनके आप स्वामी नहीं।
- **overhead कम रहना चाहिए।** hot पथ पर instrumentation सार्थक latency नहीं जोड़ सकता, और हर अनुरोध का हर span संग्रहीत करना महँगा है।
- **instrumentation अपनाने में सस्ता होना चाहिए।** अगर tracing को हर कॉल site हाथ से संपादित करने की ज़रूरत है, तो कवरेज धब्बेदार होगा और traces में छेद होंगे।
- **डेटा उच्च-आयामी है।** उपयोगी प्रश्नों (“केवल tenant 42 के लिए धीमा, केवल EU cluster पर”) को spans पर समृद्ध attributes चाहिए।

## समाधान

हर आने वाले अनुरोध को एक वैश्विक रूप से अद्वितीय **trace ID** सौंपें। इसके भीतर हर operation को एक **span** के रूप में दर्शाएँ: अपनी span ID, trace ID, इसके parent span की ID, एक kind (server, client, producer, consumer, internal), एक status, और key-value attributes के साथ एक नामित, समयबद्ध record। trace ID और वर्तमान span ID को हर downstream कॉल पर प्रसारित करें, ताकि प्राप्त करने वाली सर्विस अपने spans को children के रूप में बनाए। हर process समाप्त spans को अतुल्यकालिक रूप से एक collector को निर्यात करती है, जो उन्हें एक tracing backend को भेजता है जो उन्हें पेड़ों में एकत्रित करता है और खोज और visualization प्रदान करता है।

प्रतिभागी हैं:

- **Instrumentation**: libraries जो spans बनाती हैं, या तो स्वचालित रूप से (HTTP servers और clients, डेटाबेस drivers, queue clients) या व्यावसायिक operations के आसपास manually।
- **Context**: in-process “वर्तमान span”, अतुल्यकालिक कोड से अंतर्निहित रूप से ले जाया जाता ताकि नए spans अपना parent खोजें।
- **Propagator**: context को बाहर जाते headers में serialize करता है और इसे आने वालों से पढ़ता है। W3C Trace Context मानक इसके लिए `traceparent` header परिभाषित करता है।
- **Sampler**: तय करता है कि कौन से traces दर्ज करने हैं, या तो trace की शुरुआत में (head sampling) या इसके पूरा होने के बाद (tail sampling)।
- **Exporter और collector**: spans को batch करके process से बाहर भेजते हैं, अक्सर एक स्थानीय agent या एक [साइडकार](../साइडकार/) को।
- **Backend**: traces संग्रहीत, index, और visualize करता है, आमतौर पर एक waterfall chart के रूप में।

tracing एक [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/) से प्रकार में भिन्न है, केवल मात्रा में नहीं। एक correlation ID आपको बताता है कि कौन सी log पंक्तियाँ और messages एक साथ हैं। एक trace कार्य-कारण (किस कॉल ने कौन सी कॉल पैदा की), समय (हर एक ने कितना लिया), और संरचना (क्या समानांतर चला) जोड़ता है, और यह एक मानक प्रारूप में करता है जिसे tooling समझता है।

## संरचना

```mermaid
sequenceDiagram
    participant Client
    participant Checkout as checkout-api
    participant Inventory as inventory
    participant Payments as payments
    participant Collector
    Client->>Checkout: POST /checkout
    Note over Checkout: span A (server)<br/>new trace T
    Checkout->>Inventory: reserve, traceparent T/B
    Note over Inventory: span C, parent B
    Inventory-->>Checkout: 200 OK
    Checkout->>Payments: charge, traceparent T/D
    Note over Payments: span E, parent D
    Payments-->>Checkout: 201 Created
    Checkout-->>Client: 200 OK
    Checkout-)Collector: spans A, B, D
    Inventory-)Collector: span C
    Payments-)Collector: span E
```

checkout API server span A के साथ trace T शुरू करता है। हर बाहर जाने वाली कॉल के लिए यह एक client span (B, फिर D) खोलता है और `traceparent` header में trace ID और उस span की ID भेजता है। inventory और payments header पढ़ते हैं और अपने server spans (C और E) children के रूप में खोलते हैं। हर process अपने spans स्वतंत्र रूप से और अतुल्यकालिक रूप से निर्यात करती है; backend उन्हें trace ID और parent ID द्वारा पेड़ A → {B → C, D → E} में जोड़ता है। एक waterfall के रूप में render होने पर, एक तेज़ A के नीचे एक धीमा C तुरंत उभर आएगा।

## उदाहरण

व्यवहार में आपको स्वयं एक tracer नहीं लिखना चाहिए। OpenTelemetry एक vendor-तटस्थ API, सामान्य libraries के लिए स्वचालित instrumentation, और हर प्रमुख backend के लिए exporters प्रदान करता है। नीचे का कोड एक checkout सर्विस में `@opentelemetry/api` package उपयोग करता है। यह मानता है कि OpenTelemetry Node.js SDK process boot पर एक W3C Trace Context propagator और एक OTLP exporter के साथ शुरू हुआ; वह setup विन्यास है, application कोड नहीं।

```typescript
import {
  context,
  propagation,
  trace,
  SpanKind,
  SpanStatusCode,
  type Attributes,
  type Span,
  type SpanOptions,
} from "@opentelemetry/api";

const tracer = trace.getTracer("checkout-service", "1.8.0");

interface OrderLine { sku: string; quantity: number }
interface Order { id: string; customerId: string; lines: OrderLine[]; totalCents: number; currency: string }
interface Receipt { orderId: string; reservationId: string; chargeId: string }

function recordFailure(span: Span, error: unknown): void {
  if (error instanceof Error) span.recordException(error);
  span.setStatus({ code: SpanStatusCode.ERROR, message: error instanceof Error ? error.message : String(error) });
}

// Run work inside a child of the current span, ending it on every path.
async function inSpan<T>(name: string, options: SpanOptions, work: (span: Span) => Promise<T>): Promise<T> {
  return tracer.startActiveSpan(name, options, async (span) => {
    try {
      return await work(span);
    } catch (error) {
      recordFailure(span, error);
      throw error;
    } finally {
      span.end();
    }
  });
}

// Outbound HTTP with the trace context injected into the headers.
async function tracedPost<T>(service: string, url: string, body: unknown): Promise<T> {
  const attributes: Attributes = { "peer.service": service, "http.request.method": "POST", "url.full": url };
  return inSpan(`POST ${service}`, { kind: SpanKind.CLIENT, attributes }, async (span) => {
    const headers: Record<string, string> = { "content-type": "application/json" };
    propagation.inject(context.active(), headers); // adds traceparent (and tracestate if present)
    const response = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
    span.setAttribute("http.response.status_code", response.status);
    if (!response.ok) throw new Error(`${service} responded ${response.status}`);
    return (await response.json()) as T;
  });
}

async function reserveStock(order: Order): Promise<{ id: string }> {
  return tracedPost("inventory", "https://inventory.internal/reservations", {
    orderId: order.id,
    lines: order.lines,
  });
}

async function chargePayment(order: Order): Promise<{ id: string }> {
  return tracedPost("payments", "https://payments.internal/charges", {
    orderId: order.id,
    amountCents: order.totalCents,
    currency: order.currency,
  });
}

// Server entry point: continue the caller's trace, or start a new one.
export async function handleCheckout(incomingHeaders: Record<string, string>, order: Order): Promise<Receipt> {
  const parentContext = propagation.extract(context.active(), incomingHeaders);
  const options: SpanOptions = {
    kind: SpanKind.SERVER,
    attributes: { "http.request.method": "POST", "http.route": "/checkout", "order.id": order.id },
  };

  return tracer.startActiveSpan("POST /checkout", options, parentContext, async (span) => {
    try {
      span.setAttribute("order.line_count", order.lines.length);
      const reservation = await reserveStock(order);
      const charge = await inSpan("charge-with-fraud-check", { kind: SpanKind.INTERNAL }, async (inner) => {
        inner.setAttribute("customer.id", order.customerId);
        return chargePayment(order);
      });
      return { orderId: order.id, reservationId: reservation.id, chargeId: charge.id };
    } catch (error) {
      recordFailure(span, error);
      throw error;
    } finally {
      span.end();
    }
  });
}
```

जब एक client `traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01` जैसे header के साथ `handleCheckout` बुलाता है, server span trace `4bf92f35...` में span `00f067aa...` के child के रूप में शामिल होता है। दो बाहर जाने वाले अनुरोध उसी trace ID और अपनी client span IDs के साथ नए `traceparent` मान ले जाते हैं, इसलिए inventory और payments सर्विसें, उसी तरह instrumented, अपना काम उनके नीचे जोड़ती हैं। अंतिम `01` sampled flag है, जो downstream सर्विसों को बताता है कि यह trace दर्ज हो रहा है इसलिए उन्हें भी अपने spans दर्ज करने चाहिए।

तीन विकल्पों पर ध्यान दें। हर span एक `finally` block में समाप्त होता है, क्योंकि एक असमाप्त span कभी निर्यात नहीं होता। त्रुटियाँ उस span पर दर्ज होती हैं जहाँ वे हुईं और फिर से throw होती हैं, इसलिए waterfall विफल hop और विफलता के प्रसार दोनों दिखाता है। और attributes OpenTelemetry semantic conventions (`http.request.method`, `http.response.status_code`) का पालन करते हैं, ताकि backends आपकी सर्विस जाने बिना सामान्य दृश्य बना सकें।

## कब उपयोग करें

- अनुरोध नियमित रूप से तीन या अधिक सर्विसें, queues, या data stores पार करते हैं, और latency या त्रुटियों का श्रेय देना कठिन है।
- आप एक [माइक्रोसर्विस आर्किटेक्चर](../माइक्रोसर्विस-आर्किटेक्चर/) चलाते हैं जहाँ टीमें एक ही उपयोगकर्ता यात्रा के अलग hops की स्वामी हैं।
- आपको fan-out समस्याएँ (N+1 दूरस्थ कॉलें), समानांतर हो सकने वाले काम का क्रमबद्धीकरण, या निर्भरताओं के अंदर छिपे retries खोजने हैं।
- आप एक उपयोगकर्ता-सामने operation का critical path मापना चाहते हैं, केवल प्रति-सर्विस औसत नहीं।
- आप चाहते हैं कि logs और metrics ठोस उदाहरण अनुरोधों से वापस link हों।

## कब उपयोग न करें

- एक अकेली process या एक डेटाबेस वाले monolith के लिए, जहाँ एक profiler और अच्छी [स्ट्रक्चर्ड लॉगिंग](../स्ट्रक्चर्ड-लॉगिंग/) कम तंत्र के साथ वही प्रश्नों का उत्तर देते हैं।
- [एप्लिकेशन मेट्रिक्स](../एप्लिकेशन-मेट्रिक्स/) के प्रतिस्थापन के रूप में। sampled traces गिनती में ख़राब हैं; दरों, अनुपातों, और alerting के लिए metrics उपयोग करें।
- एक audit record के रूप में। sampling डिज़ाइन से traces गिराता है, इसलिए अनुपालन या billing डेटा के लिए कभी traces पर निर्भर न रहें; एक [ऑडिट ट्रेल](../ऑडिट-ट्रेल/) उपयोग करें।
- जब आप मुख्य hops के ज़रिए context प्रसारित नहीं कर सकते (एक तीसरे-पक्ष का सिस्टम जो headers हटाता है, एक batch file स्थानांतरण)। खंडित traces की अपेक्षा करें और तय करें कि आंशिक मूल्य पर्याप्त है या नहीं।
- बेहद उच्च-throughput, कम-latency पथों के लिए जहाँ span निर्माण भी बहुत महँगा है, जब तक आप head पर आक्रामक रूप से sample न करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक अनुरोध के लिए सर्विसों में समय कहाँ खर्च होता है यह दिखाता है | हर hop से context प्रसार चाहिए, async और queues सहित |
| कार्य-कारण, समानांतरता, retries, और fan-out प्रकट करता है | instrumentation, collectors, और storage लागत जोड़ते हैं |
| एक cascade में विफल hop को सटीक रूप से इंगित करता है | sampling का मतलब है एक विशिष्ट अनुरोध शायद दर्ज न हुआ हो |
| मानकीकृत प्रारूप (W3C Trace Context, OTLP) lock-in से बचाते हैं | उच्च-cardinality attributes अनियंत्रित होने पर व्यक्तिगत डेटा लीक कर सकते हैं |
| समृद्ध attributes तदर्थ, उच्च-आयामी प्रश्नों की अनुमति देते हैं | जहाँ भी एक uninstrumented घटक पथ में बैठता है वहाँ अंतराल दिखते हैं |

केंद्रीय तनाव पूर्णता और लागत के बीच है। हर अनुरोध का हर span दर्ज करना सही उत्तर और एक विशाल बिल देता है; कम दर पर head sampling सस्ता है लेकिन अक्सर उस दुर्लभ धीमे या विफल अनुरोध को चूक जाता है जिसकी आपको वास्तव में परवाह है। tail sampling, जहाँ एक collector पूरे traces को buffer करता है और उन्हें रखता है जो धीमे, त्रुटिपूर्ण, या अन्यथा दिलचस्प हैं, इसका अधिकांश हल करता है, stateful collector infrastructure चलाने की क़ीमत पर। गिनती और alerting के लिए traces को metrics के साथ, और विवरण के लिए trace ID रखने वाले logs के साथ जोड़ें, ताकि हर संकेत वह करे जिसमें वह अच्छा है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पहले स्वचालित instrumentation उपयोग करें।** HTTP, gRPC, डेटाबेस, और messaging libraries कोड बदलावों के बिना अधिकांश उपयोगी spans उत्पन्न करती हैं। मायने रखने वाले व्यावसायिक operations के लिए manual spans जोड़ें।
- **messaging से प्रसारित करें।** `traceparent` को message headers या properties में रखें, और तय करें कि consumer का span producer का child है (एक trace) या इससे linked है (एक span link के साथ एक अलग trace)। लंबे जीवित batch consumers आमतौर पर links पसंद करते हैं।
- **async कोड से context ले जाएँ।** Node.js में, OpenTelemetry `AsyncLocalStorage` उपयोग करता है ताकि सक्रिय span `await` से बचे। कोड जो उन callbacks से काम निर्धारित करता है जिनका यह स्वामी नहीं उसे स्पष्ट `context.bind` या `context.with` चाहिए हो सकता है।
- **हर log पंक्ति में trace ID रखें।** यह [लॉग एग्रीगेशन](../लॉग-एग्रीगेशन/) को एक trace से एक drill-down में बदलता है, और उल्टा।
- **cardinality और गोपनीयता का ध्यान रखें।** उपयोगकर्ता IDs जैसे attributes spans पर ठीक हैं (वे प्रति अनुरोध हैं) लेकिन metric labels नहीं बनने चाहिए। attributes में कभी secrets, tokens, या पूर्ण card संख्याएँ न रखें।
- **sampled flag का सम्मान करें।** downstream सर्विसों को upstream निर्णय का सम्मान करना चाहिए ताकि traces छेदों से भरे होने के बजाय पूर्ण हों।
- **traces के साथ समय सीमाएँ प्रसारित करें।** कई सिस्टम उसी context में शेष समय बजट ले जाते हैं; [डेडलाइन प्रोपेगेशन](../डेडलाइन-प्रोपेगेशन/) देखें।
- **प्रसार परखें।** एक integration test जो assert करता है कि downstream सर्विस को अपेक्षित trace ID के साथ एक `traceparent` मिला सबसे सामान्य टूटन पकड़ता है।

## ज्ञात उपयोग

- गूगल का Dapper, एक 2010 की तकनीकी report में वर्णित, कम overhead के साथ Google की production सर्विसों में अनुरोधों को trace करता था और अधिकांश बाद के सिस्टमों को प्रेरित किया।
- ज़िपकिन, Twitter द्वारा open source किया, और जेगर, Uber में बनाया और अब एक Cloud Native Computing Foundation (CNCF) project, व्यापक रूप से उपयोग open source tracing backends हैं।
- ओपनटेलीमेट्री, OpenTracing और OpenCensus के विलय से बना एक CNCF project, tracing APIs, SDKs, और OTLP wire protocol के लिए सामान्य मानक है।
- मेटा का Canopy सिस्टम, SOSP 2017 में वर्णित, Facebook के stack में end-to-end प्रदर्शन traces इकट्ठा करता है।
- एडब्ल्यूएस X-Ray, Azure Monitor Application Insights, और Google Cloud Trace managed tracing backends प्रदान करते हैं।

## संबंधित पैटर्न

- [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/): सरल पूर्वज; समय या कारण संरचना के बिना एक साझा ID।
- [लॉग एग्रीगेशन](../लॉग-एग्रीगेशन/): logs को केंद्रीकृत करता है; हर पंक्ति में trace IDs के साथ, आप एक trace और इसके logs के बीच कूद सकते हैं।
- [स्ट्रक्चर्ड लॉगिंग](../स्ट्रक्चर्ड-लॉगिंग/): trace ID को एक message के अंदर पाठ के बजाय एक query योग्य field बनाता है।
- [एप्लिकेशन मेट्रिक्स](../एप्लिकेशन-मेट्रिक्स/): गिनता और एकत्रित करता है; traces उन व्यक्तिगत अपवादों को समझाते हैं जिन्हें metrics प्रकट करते हैं।
- [एक्सेप्शन ट्रैकिंग](../एक्सेप्शन-ट्रैकिंग/): त्रुटियों को समूहित करता है; हर एक को एक trace से link करना वह अनुरोध दिखाता है जिसने इसे उत्पन्न किया।
- [माइक्रोसर्विस आर्किटेक्चर](../माइक्रोसर्विस-आर्किटेक्चर/): वह context जहाँ tracing आवश्यक बन जाता है।
- [डेडलाइन प्रोपेगेशन](../डेडलाइन-प्रोपेगेशन/): hops के पार उसी अनुरोध context में यात्रा करता है।
- [साइडकार](../साइडकार/): अक्सर collector agent या network-स्तरीय spans उत्सर्जित करने वाले proxy की मेज़बानी करता है।

## संदर्भ और आगे पढ़ने के लिए

- Benjamin H. Sigelman, Luiz André Barroso, Mike Burrows, Pat Stephenson, Manoj Plakal, Donald Beaver, Saul Jaspan, और Chandan Shanbhag, “Dapper, a Large-Scale Distributed Systems Tracing Infrastructure”, Google Technical Report dapper-2010-1, 2010। <https://research.google/pubs/dapper-a-large-scale-distributed-systems-tracing-infrastructure/>
- W3C, “Trace Context”, W3C Recommendation। <https://www.w3.org/TR/trace-context/>
- OpenTelemetry, “Traces”। <https://opentelemetry.io/docs/concepts/signals/traces/>
- OpenTelemetry, “Context propagation”। <https://opentelemetry.io/docs/concepts/context-propagation/>
- OpenTelemetry, “Sampling”। <https://opentelemetry.io/docs/concepts/sampling/>
- Chris Richardson, “Pattern: Distributed tracing”, microservices.io। <https://microservices.io/patterns/observability/distributed-tracing.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, अध्याय 11, “Developing production-ready services”। <https://www.manning.com/books/microservices-patterns>
- Jonathan Kaldor et al., “Canopy: An End-to-End Performance Tracing and Analysis System”, SOSP 2017। <https://research.facebook.com/publications/canopy-an-end-to-end-performance-tracing-and-analysis-system/>
- Charity Majors, Liz Fong-Jones, और George Miranda, *Observability Engineering*, O'Reilly, 2022।
- Cindy Sridharan, *Distributed Systems Observability*, O'Reilly, 2018।
- Wikipedia, “Tracing (software)”। <https://en.wikipedia.org/wiki/Tracing_(software)>
