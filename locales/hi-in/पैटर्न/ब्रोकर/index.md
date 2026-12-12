---
title: ब्रोकर
slug: ब्रोकर
category: architecture
kind: pattern
summary: हर रिक्वेस्ट को एक मध्यस्थ के ज़रिए रूट करके क्लाइंट को रिमोट सर्विस के स्थान और कार्यान्वयन से अलग करें, जो सही सर्वर खोजता है, कॉल आगे भेजता है, और परिणाम लौटाता है।
aliases:
  - ब्रोकर
  - ब्रोकर आर्किटेक्चर
  - ऑब्जेक्ट रिक्वेस्ट ब्रोकर
  - Broker architecture
  - Object request broker
tags:
  - architecture-style
  - distributed-systems
  - middleware
  - location-transparency
related:
  - प्रॉक्सी
  - रिमोट-प्रोसीजर-इनवोकेशन
  - मैसेज-ब्रोकर
  - क्लाइंट-सर्वर-आर्किटेक्चर
  - सर्विस-रजिस्ट्री
  - सर्वर-साइड-डिस्कवरी
  - सर्विस-मेश
  - api-गेटवे
---
# ब्रोकर

## सारांश

ब्रोकर पैटर्न एक वितरित सिस्टम में क्लाइंट और सर्वर के बीच एक मध्यस्थ रखता है। सर्वर अपनी सर्विस ब्रोकर के साथ पंजीकृत करते हैं; क्लाइंट स्थानीय प्रॉक्सी के ज़रिए सर्विस को ऐसे कॉल करते हैं मानो वे स्थानीय ऑब्जेक्ट हों; ब्रोकर एक उपयुक्त सर्वर खोजता है, रिक्वेस्ट आगे भेजता है, और प्रतिक्रिया लौटाता है। क्लाइंट को कभी जानने की ज़रूरत नहीं कि एक सर्विस कहाँ चलती है, किस भाषा में लिखी है, या कितनी कॉपियाँ मौजूद हैं।

## अन्य नाम

ब्रोकर आर्किटेक्चर, ऑब्जेक्ट रिक्वेस्ट ब्रोकर (ORB), CORBA (Common Object Request Broker Architecture) द्वारा उपयोग किया गया शब्द।

## उद्देश्य

रिमोट सर्विस इनवोकेशन से बातचीत करने वाले अलग किए गए कंपोनेंट के एक वितरित सिस्टम को संरचित करें, नेटवर्क स्थान, ट्रांसपोर्ट और प्लेटफ़ॉर्म अंतरों को एक समान मध्यस्थ के पीछे छिपाते हुए, ताकि कंपोनेंट को उनके कॉलर बदले बिना जोड़ा, स्थानांतरित, बदला और प्रतिकृत किया जा सके।

## समस्या

एक लॉजिस्टिक्स कंपनी अपने बिज़नेस ग्राहकों के लिए एक चेकआउट प्रवाह चलाती है। एक शिपमेंट का कोटेशन देने के लिए, चेकआउट कोड को रेटिंग सर्विस से एक दर, वेयरहाउस शेड्यूलर से एक स्लॉट, और अंतरराष्ट्रीय पार्सल के लिए एक कस्टम अनुमान चाहिए। हर सर्विस एक अलग टीम ने, एक अलग भाषा में बनाई, और अपने होस्ट पर चलती है।

आज चेकआउट कोड हर एक को सीधे कॉल करता है। इसमें हार्ड-कोडेड होस्ट नाम, हर सर्विस के लिए एक हाथ से लिखा HTTP क्लाइंट, कस्टम सर्विस के लिए एक अलग सीरियलाइज़ेशन फ़ॉर्मेट, और तीन अलग retry लूप हैं। जब रेटिंग टीम एक नए डेटा सेंटर में गई, तो चेकआउट को नए पतों के साथ फिर से डिप्लॉय करना पड़ा। जब शेड्यूलर दो क्षेत्रीय इंस्टेंस में बँटा, तो हर कॉलर को सीखना पड़ा कि किस क्षेत्र को कॉल करना है। एक चौथी सर्विस जोड़ने का मतलब एक और क्लाइंट हाथ से लिखना है।

कॉलर वितरण की पाइपलाइन से भरे हैं जिसका शिपमेंट कोटेशन से कोई लेना-देना नहीं। वे `rates.quote(shipment)` लिखना और एक उत्तर पाना चाहते हैं, रेटिंग सर्विस आज जहाँ भी चल रही हो।

## संदर्भ और प्रभावी कारक

- **कंपोनेंट वितरित और विषम हैं।** सर्विस अलग होस्ट, भाषाओं और प्लेटफ़ॉर्म पर चलती हैं।
- **स्थान बदलते हैं।** सर्विस स्थानांतरित होती हैं, स्केल आउट होती हैं, फ़ेलओवर होती हैं, और बँटती हैं, और कॉलर को परवाह नहीं करनी चाहिए।
- **रिमोट कॉल सरल दिखनी चाहिए।** एप्लिकेशन डेवलपर एक मेथड कॉल से एक सर्विस बुलाना चाहते हैं, रिक्वेस्ट हाथ से गढ़ना नहीं।
- **रिमोट कॉल स्थानीय कॉल नहीं हैं।** वे आंशिक रूप से विफल होती हैं, समय लेती हैं, और बैंडविड्थ ख़र्च करती हैं; बहुत अधिक पारदर्शिता इसे छिपाती है।
- **सर्विस खोजने योग्य होनी चाहिए।** किसी चीज़ को जानना होगा कि अभी कौन-से सर्वर कौन-सी सर्विस देते हैं।
- **अंतर-संचालनीयता।** अलग ब्रोकर या प्रोटोकॉल पर बने सिस्टम को कभी-कभी एक-दूसरे से बात करनी पड़ती है।
- **मध्यस्थ हर रास्ते में है।** बीच में जो भी बैठता है वह विलंब जोड़ता है और उसे अत्यधिक उपलब्ध होना चाहिए।

## समाधान

एक **ब्रोकर** कंपोनेंट प्रस्तुत करें जो संचार के समन्वय के लिए ज़िम्मेदार है: सर्वर पंजीकृत करना, क्लाइंट के लिए उन्हें खोजना, रिक्वेस्ट आगे भेजना, और परिणाम और त्रुटियाँ लौटाना। क्लाइंट और सर्वर केवल ब्रोकर से, रिमोट यांत्रिकी छिपाने वाले प्रॉक्सी के ज़रिए, बात करते हैं।

प्रतिभागी, जैसा *Pattern-Oriented Software Architecture* (POSA1) में वर्णित है, ये हैं:

- **क्लाइंट**: एप्लिकेशन कोड जिसे एक सर्विस चाहिए। यह एक क्लाइंट-पक्ष प्रॉक्सी पर मेथड कॉल करता है।
- **क्लाइंट-पक्ष प्रॉक्सी**: रिमोट सर्विस जैसे ही इंटरफ़ेस वाला एक स्थानीय विकल्प। यह कॉल को मार्शल करता है (मेथड नाम और आर्ग्युमेंट को एक संदेश में बदलता है), उसे ब्रोकर को भेजता है, उत्तर की प्रतीक्षा करता है, और परिणाम या त्रुटि को अनमार्शल करता है। यह एक रिमोट [प्रॉक्सी](../प्रॉक्सी/) है।
- **ब्रोकर**: एक रजिस्ट्री रखता है कि कौन-से सर्वर कौन-सी सर्विस देते हैं, रिक्वेस्ट पाता है, एक सर्वर चुनता है (संभवतः कई में लोड बैलेंस करते हुए), रिक्वेस्ट आगे भेजता है, और उत्तर वापस रूट करता है। यह नामकरण, सुरक्षा और जीवनचक्र सेवाएँ भी दे सकता है।
- **सर्वर-पक्ष प्रॉक्सी** (अक्सर skeleton कहा जाता है): आगे भेजी गई रिक्वेस्ट पाता है, उन्हें अनमार्शल करता है, वास्तविक सर्विस कार्यान्वयन बुलाता है, और प्रतिक्रिया मार्शल करता है।
- **सर्वर**: वास्तविक सर्विस कार्यान्वयन। यह स्टार्टअप पर स्वयं को ब्रोकर के साथ पंजीकृत करता है।
- **ब्रिज** (वैकल्पिक): अलग प्रोटोकॉल उपयोग करने वाले दो ब्रोकर को जोड़ता है, ताकि एक नेटवर्क पर एक क्लाइंट दूसरे पर एक सर्वर तक पहुँच सके।

इंटरफ़ेस आमतौर पर एक [interface description language](https://en.wikipedia.org/wiki/Interface_description_language) (CORBA IDL, Protocol Buffers, Thrift) में एक बार परिभाषित होते हैं और प्रॉक्सी उससे जनरेट होते हैं।

### ब्रोकर बनाम मैसेज ब्रोकर और समान पैटर्न

कैटलॉग में कई मध्यस्थ हैं जिन्हें भ्रमित करना आसान है:

- [मैसेज ब्रोकर](../मैसेज-ब्रोकर/) (*Enterprise Integration Patterns* से) एक हब है जो एसिंक्रोनस संदेश पाता है और उन्हें गंतव्यों तक रूट करता है। भेजने वाले प्रकाशित करते हैं और आगे बढ़ जाते हैं। POSA ब्रोकर सिंक्रोनस रिमोट इनवोकेशन के बारे में है: एक कॉलर ऐसा करता है जो एक मेथड कॉल जैसा दिखता है और एक टाइप्ड परिणाम की प्रतीक्षा करता है। “message brokers” कहे जाने वाले आधुनिक प्रोडक्ट (RabbitMQ, ActiveMQ) पहले वाले हैं।
- [रिमोट प्रोसीजर इनवोकेशन](../रिमोट-प्रोसीजर-इनवोकेशन/) वह बातचीत शैली है जिसे एक ब्रोकर सपोर्ट करता है; ब्रोकर उसके ऊपर स्थान पारदर्शिता और एक रजिस्ट्री जोड़ता है। सादे RPC क्लाइंट आमतौर पर एक ज्ञात सर्वर से सीधे जुड़ते हैं।
- [सर्वर-साइड डिस्कवरी](../सर्वर-साइड-डिस्कवरी/) के साथ [सर्विस रजिस्ट्री](../सर्विस-रजिस्ट्री/) उन्हीं ज़िम्मेदारियों का माइक्रोसर्विस विघटन है: एक रजिस्ट्री जानती है कि इंस्टेंस कहाँ हैं, और एक राउटर या लोड बैलेंसर रिक्वेस्ट आगे भेजता है।
- एक [API गेटवे](../api-गेटवे/) बाहरी क्लाइंट के लिए एक किनारे का मध्यस्थ है, आंतरिक कंपोनेंट के बीच एक सामान्य इनवोकेशन ताने-बाने के बजाय, सिस्टम सीमा पर रूटिंग, एकत्रीकरण और सुरक्षा पर केंद्रित।
- एक [सर्विस मेश](../सर्विस-मेश/) ब्रोकर कर्तव्यों (खोज, रूटिंग, retry, एन्क्रिप्शन) को हर सर्विस के बगल में एक sidecar में वितरित करता है, जो अकेले केंद्रीय हॉप को हटाता है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Checkout (client)
    participant CP as RatingService proxy
    participant B as Broker
    participant SP as Skeleton
    participant S as Rating server
    S->>B: register("RatingService", endpoint)
    C->>CP: quote(shipment)
    CP->>B: request {service, method, args}
    B->>B: look up a live server
    B->>SP: forward request
    SP->>S: quote(shipment)
    S-->>SP: Quote
    SP-->>B: response
    B-->>CP: response
    CP-->>C: Quote
```

स्टार्टअप पर हर सर्वर अपनी सर्विस ब्रोकर के साथ पंजीकृत करता है। जब क्लाइंट अपने प्रॉक्सी पर एक मेथड कॉल करता है, तो प्रॉक्सी कॉल को एक रिक्वेस्ट में मार्शल करता है और उसे ब्रोकर को सौंपता है। ब्रोकर एक सर्वर खोजता है जो सर्विस देता है, रिक्वेस्ट को उस सर्वर के skeleton को आगे भेजता है, और प्रतिक्रिया लौटाता है। क्लाइंट के लिए, `quote` एक सामान्य एसिंक्रोनस मेथड है। अगर रेटिंग सर्विस स्थानांतरित होती है या एक दूसरा इंस्टेंस पाती है, तो केवल ब्रोकर की रजिस्ट्री बदलती है।

## उदाहरण

यह TypeScript ब्रोकर नाम से पंजीकृत होने वाली सर्विस को जोड़ता है। क्लाइंट-पक्ष प्रॉक्सी रन टाइम पर एक JavaScript `Proxy` से जनरेट होता है, सर्विस इंटरफ़ेस से टाइप किया हुआ, इसलिए क्लाइंट कोड स्थानीय कॉल जैसा पढ़ा जाता है। नेटवर्क एक `Endpoint` फ़ंक्शन के पीछे एब्स्ट्रैक्ट है; प्रोडक्शन में यह एक HTTP या gRPC कॉल होगा, और ब्रोकर अपने प्रोसेस के रूप में चलेगा।

```typescript
// ---- protocol shared by everyone ----
interface BrokerRequest { requestId: string; service: string; method: string; args: unknown[] }
type BrokerResponse =
  | { requestId: string; ok: true; result: unknown }
  | { requestId: string; ok: false; error: { code: string; message: string } };

type Endpoint = (request: string) => Promise<string>; // serialized in, serialized out

export class ServiceUnavailableError extends Error {
  constructor(service: string) {
    super(`No live server for service "${service}"`);
    this.name = "ServiceUnavailableError";
  }
}

export class RemoteError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = "RemoteError";
  }
}

// ---- broker ----
export class Broker {
  private readonly registry = new Map<string, Endpoint[]>();
  private readonly cursor = new Map<string, number>();

  register(service: string, endpoint: Endpoint): () => void {
    this.registry.set(service, [...(this.registry.get(service) ?? []), endpoint]);
    return () => this.registry.set(service, (this.registry.get(service) ?? []).filter((e) => e !== endpoint));
  }

  async forward(raw: string): Promise<string> {
    const request = JSON.parse(raw) as BrokerRequest;
    const endpoints = this.registry.get(request.service) ?? [];
    // Try each registered server once, starting from the next one in round-robin order.
    const start = this.cursor.get(request.service) ?? 0;
    this.cursor.set(request.service, start + 1);
    for (let i = 0; i < endpoints.length; i++) {
      const endpoint = endpoints[(start + i) % endpoints.length]!;
      try {
        return await endpoint(raw);
      } catch {
        // transport failure: try the next server
      }
    }
    const failure: BrokerResponse = {
      requestId: request.requestId,
      ok: false,
      error: { code: "UNAVAILABLE", message: new ServiceUnavailableError(request.service).message },
    };
    return JSON.stringify(failure);
  }
}

// ---- server-side proxy (skeleton) ----
export function skeleton<T extends object>(implementation: T): Endpoint {
  return async (raw) => {
    const { requestId, method, args } = JSON.parse(raw) as BrokerRequest;
    const fn = (implementation as Record<string, unknown>)[method];
    let response: BrokerResponse;
    if (typeof fn !== "function") {
      response = { requestId, ok: false, error: { code: "NO_SUCH_METHOD", message: method } };
    } else {
      try {
        response = { requestId, ok: true, result: await fn.apply(implementation, args) };
      } catch (e) {
        response = { requestId, ok: false, error: { code: "SERVER_ERROR", message: (e as Error).message } };
      }
    }
    return JSON.stringify(response);
  };
}

// ---- client-side proxy ----
type Remote<T> = { [K in keyof T]: T[K] extends (...a: infer A) => infer R ? (...a: A) => Promise<Awaited<R>> : never };

export function clientProxy<T extends object>(service: string, toBroker: Endpoint): Remote<T> {
  return new Proxy({} as Remote<T>, {
    get(_target, method) {
      if (typeof method !== "string" || method === "then") return undefined; // not a thenable
      return async (...args: unknown[]) => {
        const request: BrokerRequest = { requestId: crypto.randomUUID(), service, method, args };
        const response = JSON.parse(await toBroker(JSON.stringify(request))) as BrokerResponse;
        if (!response.ok) {
          if (response.error.code === "UNAVAILABLE") throw new ServiceUnavailableError(service);
          throw new RemoteError(response.error.code, response.error.message);
        }
        return response.result;
      };
    },
  });
}
```

दो रेटिंग सर्वर और एक शेड्यूलर ब्रोकर के साथ पंजीकृत होते हैं; चेकआउट कोड केवल सर्विस नाम और इंटरफ़ेस जानता है।

```typescript
interface Shipment { originZip: string; destinationCountry: string; weightKg: number }
interface Quote { carrier: string; priceCents: number; transitDays: number }

interface RatingService { quote(shipment: Shipment): Promise<Quote> }
interface SchedulerService { nextPickupSlot(warehouseId: string): Promise<string> }

const broker = new Broker();

// Servers register at startup (in production: over the network, with health checks).
const ratingImpl = (carrier: string): RatingService => ({
  async quote({ weightKg, destinationCountry }) {
    const base = destinationCountry === "US" ? 899 : 2_499;
    return { carrier, priceCents: base + Math.ceil(weightKg) * 120, transitDays: destinationCountry === "US" ? 3 : 7 };
  },
});
broker.register("RatingService", skeleton(ratingImpl("rating-east-1")));
const deregisterWest = broker.register("RatingService", skeleton(ratingImpl("rating-west-1")));
broker.register("SchedulerService", skeleton<SchedulerService>({
  async nextPickupSlot(warehouseId) { return `${warehouseId}: 2026-12-12T09:00-11:00`; },
}));

// Client side: the transport to the broker would be an HTTP call in production.
const toBroker: Endpoint = (raw) => broker.forward(raw);
const rates = clientProxy<RatingService>("RatingService", toBroker);
const scheduler = clientProxy<SchedulerService>("SchedulerService", toBroker);

async function quoteCheckout(shipment: Shipment, warehouseId: string) {
  const [quote, slot] = await Promise.all([rates.quote(shipment), scheduler.nextPickupSlot(warehouseId)]);
  return { ...quote, pickup: slot };
}

console.log(await quoteCheckout({ originZip: "60601", destinationCountry: "DE", weightKg: 4.2 }, "wh-chicago"));
deregisterWest(); // the west server is retired; checkout code does not change
console.log(await quoteCheckout({ originZip: "60601", destinationCountry: "US", weightKg: 1.0 }, "wh-chicago"));
```

चेकआउट `rates.quote(shipment)` कॉल करता है और एक `Quote` पाता है; यह कभी होस्ट नाम, सीरियलाइज़ेशन, या यह नहीं देखता कि दो रेटिंग सर्वर में से किसने उत्तर दिया। एक सर्वर को सेवानिवृत्त करना, एक तीसरा जोड़ना, या एक को दूसरे डेटा सेंटर में ले जाना केवल पंजीकरण बदलता है। त्रुटियाँ अब भी टाइप्ड अपवादों के रूप में सामने आती हैं, क्योंकि विफलता को पूरी तरह छिपाना रिमोट कॉल को बेईमान बना देगा।

## कब उपयोग करें

- कई वितरित सर्विस, संभवतः अलग भाषाओं या प्लेटफ़ॉर्म में, रिक्वेस्ट-और-प्रतिक्रिया अर्थ के साथ एक-दूसरे को कॉल करती हैं।
- सर्विस स्थान, संख्याएँ, या वर्ज़न अक्सर बदलते हैं, और कॉलर को उससे अलग रखना चाहिए।
- आप चाहते हैं कि एप्लिकेशन डेवलपर हाथ से बनाई रिक्वेस्ट के बजाय टाइप्ड इंटरफ़ेस के ज़रिए रिमोट कार्यक्षमता बुलाएँ।
- आपको रिमोट कॉल पर क्रॉस-कटिंग नीतियाँ लागू करने के लिए केंद्रीय जगहें चाहिए: प्रमाणीकरण, कोटा, ऑडिटिंग, रूटिंग।
- आपको ब्रोकर के बीच ब्रिज का उपयोग करके, अलग मिडलवेयर पर बने सिस्टम जोड़ने हैं।

## कब उपयोग न करें

- स्थिर पतों वाली केवल दो या तीन सर्विस हैं। एक कॉन्फ़िगरेशन प्रविष्टि के साथ एक सीधा क्लाइंट सरल है; [क्लाइंट-सर्वर आर्किटेक्चर](../क्लाइंट-सर्वर-आर्किटेक्चर/) देखें।
- संचार स्वाभाविक रूप से एसिंक्रोनस और fire-and-forget है। ब्लॉकिंग रिमोट कॉल के बजाय एक [मैसेज ब्रोकर](../मैसेज-ब्रोकर/) के साथ [मैसेजिंग](../मैसेजिंग/) का उपयोग करें।
- विलंब बजट तंग हैं और हर कॉल पर एक अतिरिक्त नेटवर्क हॉप अस्वीकार्य है। क्लाइंट-पक्ष खोज या एक [सर्विस मेश](../सर्विस-मेश/) को प्राथमिकता दें, जो सर्विस के बीच सीधे रूट करते हैं।
- आप एक अत्यधिक उपलब्ध केंद्रीय कंपोनेंट संचालित नहीं कर सकते। एक ब्रोकर आउटेज हर बातचीत रोक देता है।
- कॉल बातूनी और सूक्ष्म हैं। रिमोट कॉल को स्थानीय दिखाना ऐसे डिज़ाइन को प्रोत्साहित करता है जो सैकड़ों राउंड ट्रिप करते हैं; पहले स्थूल इंटरफ़ेस डिज़ाइन करें, जैसा [रिमोट फ़साड](../रिमोट-फ़साड/) में।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| स्थान पारदर्शिता: सर्वर क्लाइंट बदलावों के बिना स्थानांतरित और स्केल होते हैं | हर कॉल ब्रोकर से होकर एक अतिरिक्त हॉप चुकाती है |
| रिमोट सर्विस के लिए टाइप्ड, स्थानीय-दिखने वाले इंटरफ़ेस | स्थानीय-दिखने वाली कॉल विलंब और आंशिक विफलता छिपाती हैं |
| केंद्रीय रजिस्ट्री लोड बैलेंसिंग और फ़ेलओवर सक्षम करती है | ब्रोकर विफलता का एक अकेला बिंदु और संभावित बाधा है |
| भाषाओं और प्लेटफ़ॉर्म में अंतर-संचालनीयता | जनरेट किए गए stub और IDL टूलिंग और वर्ज़निंग ओवरहेड जोड़ते हैं |
| सुरक्षा, ऑडिटिंग और कोटा के लिए एक जगह | डीबगिंग क्लाइंट, ब्रोकर और सर्वर प्रोसेस में फैली है |
| ब्रिज अलग मिडलवेयर दुनियाओं को जोड़ते हैं | भारी ब्रोकर प्लेटफ़ॉर्म ऐतिहासिक रूप से संचालित करने में जटिल रहे हैं |

केंद्रीय तनाव पारदर्शिता बनाम वितरण के बारे में ईमानदारी है। ब्रोकर का वादा है कि रिमोट सर्विस स्थानीय दिखती हैं, जो उन्हें उपयोग करने में आसान और दुरुपयोग करने में आसान बनाता है: एक लूप जो हर ऑर्डर पंक्ति पर एक रिमोट मेथड कॉल करता है हानिरहित लगता है और हर पुनरावृत्ति पर एक नेटवर्क राउंड ट्रिप ख़र्च करता है। सफल ब्रोकर-आधारित सिस्टम स्थान पारदर्शिता रखते हैं (कॉलर नहीं जानते कि सर्वर कहाँ हैं) और स्थानीयता का भ्रम छोड़ते हैं (कॉलर जानते हैं कि एक कॉल रिमोट, एसिंक्रोनस और विफल होने योग्य है)। इसीलिए आधुनिक RPC फ़्रेमवर्क प्रॉमिस लौटाते हैं, डेडलाइन माँगते हैं, और टाइप्ड एरर कोड उजागर करते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक अनुबंध से प्रॉक्सी जनरेट करें।** एक IDL या स्कीमा (Protocol Buffers, OpenAPI, Thrift) का उपयोग करें और क्लाइंट और सर्वर stub जनरेट करें, ताकि अनुबंध एक जगह वर्ज़न किया जाए।
- **हर कॉल के साथ एक डेडलाइन भेजें।** क्लाइंट पर एक [टाइमआउट](../टाइमआउट/) और ब्रोकर से होकर डेडलाइन प्रसार एक धीमे सर्वर को सभी कॉलर को बाँधने से रोकते हैं।
- **ब्रोकर को अत्यधिक उपलब्ध रखें।** एक लोड बैलेंसर के पीछे कई ब्रोकर इंस्टेंस चलाएँ, पंजीकरण स्टेट को प्रतिकृत करते हुए या सर्वर heartbeat से फिर से बनाते हुए।
- **केवल पंजीकरण नहीं, स्वास्थ्य जाँचें उपयोग करें।** सर्वर को समय-समय पर पंजीकरण नवीनीकृत करने चाहिए, और ब्रोकर को नवीनीकरण बंद करने वाले सर्वर को हटाना चाहिए।
- **ट्रांसपोर्ट त्रुटियों को एप्लिकेशन त्रुटियों से अलग करें।** जब ऑपरेशन आइडेम्पोटेंट हो तो पहले प्रकार को दूसरे सर्वर पर दोबारा आज़माएँ; दूसरे प्रकार को कभी आँख मूँदकर दोबारा न आज़माएँ।
- **केंद्रीय हॉप हटाने पर विचार करें।** कई आधुनिक सिस्टम ब्रोकर की रजिस्ट्री रखते हैं लेकिन एक लुकअप के बाद क्लाइंट-पक्ष प्रॉक्सी को सर्वर को सीधे कॉल करने देते हैं ([क्लाइंट-साइड डिस्कवरी](../क्लाइंट-साइड-डिस्कवरी/)), या रूटिंग को sidecar में धकेलते हैं ([सर्विस मेश](../सर्विस-मेश/))।
- **संदर्भ प्रसारित करें।** हर रिक्वेस्ट लिफ़ाफ़े में एक correlation ID, कॉलर की पहचान, और डेडलाइन भेजें, ताकि ट्रेस क्लाइंट, ब्रोकर और सर्वर में फैलें।

## ज्ञात उपयोग

- Object Management Group द्वारा मानकीकृत CORBA ने IDL-जनरेटेड stub और skeleton और IIOP (Internet Inter-ORB Protocol) के ज़रिए inter-ORB ब्रिजिंग के साथ ऑब्जेक्ट रिक्वेस्ट ब्रोकर परिभाषित किए।
- Java RMI (Remote Method Invocation) नामकरण के लिए क्लाइंट stub और RMI रजिस्ट्री का उपयोग करता है; शुरुआती संस्करणों ने सर्वर-पक्ष skeleton भी जनरेट किए।
- Microsoft DCOM (Distributed Component Object Model) ने अलग मशीनों पर COM कंपोनेंट के बीच कॉल की मध्यस्थता की।
- कई gRPC डिप्लॉयमेंट जनरेट किए गए क्लाइंट stub और सर्वर के बीच ब्रोकर के रूप में Envoy जैसे एक प्रॉक्सी या लोड बैलेंसर का उपयोग करते हैं।
- एंटरप्राइज़ सर्विस बस और API प्रबंधन प्लेटफ़ॉर्म अक्सर आंतरिक उपभोक्ताओं और प्रदाताओं के बीच एक ब्रोकर भूमिका निभाते हैं।

## संबंधित पैटर्न

- [प्रॉक्सी](../प्रॉक्सी/): क्लाइंट-पक्ष और सर्वर-पक्ष प्रॉक्सी रिमोट प्रॉक्सी हैं।
- [रिमोट प्रोसीजर इनवोकेशन](../रिमोट-प्रोसीजर-इनवोकेशन/): वह बातचीत शैली जिसकी एक ब्रोकर मध्यस्थता करता है।
- [मैसेज ब्रोकर](../मैसेज-ब्रोकर/): एक एसिंक्रोनस संदेश रूटिंग हब; वही शब्द, अलग पैटर्न।
- [क्लाइंट-सर्वर आर्किटेक्चर](../क्लाइंट-सर्वर-आर्किटेक्चर/): सरल सीधी व्यवस्था जिस पर ब्रोकर बनता है।
- [सर्विस रजिस्ट्री](../सर्विस-रजिस्ट्री/) और [सर्वर-साइड डिस्कवरी](../सर्वर-साइड-डिस्कवरी/): एक ब्रोकर के रजिस्ट्री और अग्रेषण कर्तव्य, अलग माइक्रोसर्विस पैटर्न के रूप में।
- [सर्विस मेश](../सर्विस-मेश/): एक विकेंद्रीकृत उत्तराधिकारी जो ब्रोकर कर्तव्यों को प्रति-सर्विस sidecar में ले जाता है।
- [API गेटवे](../api-गेटवे/): बाहरी क्लाइंट के लिए सिस्टम किनारे पर एक मध्यस्थ।
- [मैसेजिंग ब्रिज](../मैसेजिंग-ब्रिज/): दो मैसेजिंग सिस्टम जोड़ता है, बहुत कुछ वैसे ही जैसे एक ब्रोकर ब्रिज दो ब्रोकर जोड़ता है।

## संदर्भ और आगे पढ़ने के लिए

- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad और Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996। “Broker” पैटर्न। <https://www.wiley.com/en-us/Pattern-Oriented+Software+Architecture%2C+Volume+1%2C+A+System+of+Patterns-p-9780471958697>
- Douglas Schmidt, Michael Stal, Hans Rohnert और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000।
- Frank Buschmann, Kevlin Henney और Douglas C. Schmidt, *Pattern-Oriented Software Architecture, Volume 4: A Pattern Language for Distributed Computing*, Wiley, 2007। वितरण पैटर्न की एक बड़ी भाषा के भीतर Broker पर फिर से विचार करती है।
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003। तुलना के लिए “Message Broker”। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageBroker.html>
- Michi Henning और Steve Vinoski, *Advanced CORBA Programming with C++*, Addison-Wesley, 1999।
- gRPC दस्तावेज़ीकरण, “Introduction to gRPC”। <https://grpc.io/docs/what-is-grpc/introduction/>
- Wikipedia, “Broker pattern”। <https://en.wikipedia.org/wiki/Broker_pattern>
- Wikipedia, “Common Object Request Broker Architecture”। <https://en.wikipedia.org/wiki/Common_Object_Request_Broker_Architecture>
