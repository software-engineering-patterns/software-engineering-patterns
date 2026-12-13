---
title: गेटवे एग्रीगेशन
slug: गेटवे-एग्रीगेशन
category: cloud
kind: pattern
summary: एक gateway को एक client request स्वीकार करने, उसे कई backend सर्विसों पर फैलाने, और एक अकेला संयुक्त response लौटाने दें, ताकि clients कई round trips के लिए भुगतान करना बंद करें।
aliases:
  - गेटवे समुच्चयन
  - गेटवे एग्रीगेशन
  - एपीआई समुच्चयन
  - Gateway Aggregation
  - Aggregation gateway
  - API aggregation
tags:
  - cloud
  - microservices
  - api-design
  - latency
related:
  - api-गेटवे
  - api-कंपोज़िशन
  - बैकएंड्स-फ़ॉर-फ़्रंटएंड्स
  - गेटवे-रूटिंग
  - गेटवे-ऑफ़लोडिंग
  - चैटी-i-o
  - स्कैटर-गैदर
  - सर्किट-ब्रेकर
---
# गेटवे एग्रीगेशन

## सारांश

गेटवे समुच्चयन clients और आपकी backend सर्विसों के बीच एक gateway रखता है और एक client request को कई backend requests शुरू करने देता है। gateway सर्विसों को कॉल करता है, आमतौर पर समानांतर में, उनके परिणाम जोड़ता है, और एक अकेला response वापस भेजता है। धीमे या उच्च-latency नेटवर्कों पर clients पाँच के बजाय एक round trip करते हैं।

## अन्य नाम

समुच्चयन गेटवे (aggregation gateway), एपीआई समुच्चयन (API aggregation)। जब gateway एक सामान्य-उद्देश्य API परत है जो कई सर्विसों से डेटा जोड़ती है, तो क्रिस रिचर्डसन की सूची इस तकनीक को [API कंपोज़िशन](../api-कंपोज़िशन/) कहती है।

## उद्देश्य

एक client को करनी पड़ने वाली कॉलों की संख्या घटाएँ, और backend के सूक्ष्म विभाजन को छिपाएँ, सर्विसों के पास बैठे एक gateway पर कई backend requests को एक में समुच्चित करके।

## समस्या

एक खुदरा विक्रेता के mobile app में ऑर्डर विवरण screen पर विचार करें। उसे render करने के लिए, app को order सर्विस से स्वयं ऑर्डर, customer सर्विस से ग्राहक का नाम और loyalty स्तर, shipping सर्विस से live tracking, और recommendation सर्विस से “आपको यह भी पसंद आ सकता है” items चाहिए। यह एक फ़ोन से चार HTTPS कॉलें हैं।

एक अच्छे Wi-Fi connection पर screen स्वीकार्य रूप से load होती है। एक भीड़ भरे cellular नेटवर्क पर, हर [round trip](https://en.wikipedia.org/wiki/Round-trip_delay) 200 से 400 milliseconds लेता है, और app के पास काम करने को सीमित संख्या में समवर्ती connections हैं। इससे बुरा, कुछ कॉलें एक-दूसरे पर निर्भर हैं: app tracking तब तक नहीं माँग सकता जब तक उसने ऑर्डर से shipment ID न पढ़ा हो। screen को paint होने में दो सेकंड लगते हैं, battery ख़त्म होती है, और जब चार कॉलों में से एक का timeout होता है तो यह भ्रामक तरीक़ों से विफल होती है।

backend टीम की भी एक समस्या है। क्योंकि app चारों सर्विसों के बारे में जानता है, हर बार जब वे एक सर्विस को बाँटते, मिलाते, या नाम बदलते हैं, तो उन्हें एक नया app वर्ज़न भेजना होता है और उपयोगकर्ताओं के upgrade करने के लिए महीनों प्रतीक्षा करनी होती है। सर्विस सीमाएँ client में रिस गई हैं। यह सार्वजनिक internet पर फैला [चैटी I/O](../चैटी-i-o/) एंटी-पैटर्न है।

## संदर्भ और प्रभावी कारक

- **client और data center के बीच नेटवर्क latency हावी है।** data center के अंदर कॉलें एक या दो millisecond लेती हैं; एक फ़ोन से कॉलें सैकड़ों।
- **microservices जानबूझकर सूक्ष्म हैं।** आप सर्विसों को केवल इसलिए नहीं मिलाना चाहते क्योंकि एक screen को उनमें से चार से डेटा चाहिए।
- **clients को अपडेट करना कठिन है।** mobile apps, embedded devices, और साझेदार एकीकरण धीरे बदलते हैं, इसलिए आप चाहते हैं कि वे एक स्थिर अनुबंध से जुड़े हों, आपकी आंतरिक topology से नहीं।
- **आंशिक विफलता सामान्य है।** चार backends के साथ, किसी भी क्षण कम से कम एक के धीमे या बंद होने की संभावना किसी एक की तुलना में बहुत अधिक है।
- **gateway को एक monolith नहीं बनना चाहिए।** हर समुच्चयन endpoint कोड है जिसका कोई मालिक है; उनमें से पर्याप्त को एक साझा gateway में ढेर करें और आपने वह bottleneck फिर बना लिया जिसे आपने तोड़ा था।
- **fan-out भार बढ़ाता है।** एक client request कई backend requests बनता है, इसलिए एक ट्रैफ़िक उछाल गुणा होता है।

## समाधान

backend सर्विसों के पास चलने वाले एक gateway में एक समुच्चयन endpoint जोड़ें। client उस endpoint को एक बार कॉल करता है। gateway:

1. request को प्रमाणित और parse करता है।
2. backend कॉलें जारी करता है, जहाँ वे स्वतंत्र हैं वहाँ समानांतर में और जहाँ एक को दूसरे का output चाहिए वहाँ क्रम में।
3. हर backend कॉल पर और पूरे समुच्चयन पर एक timeout लागू करता है।
4. परिणामों को client के लिए आकार दिए एक response में जोड़ता है, उन fields को छोड़ते हुए जिनकी client को ज़रूरत नहीं।
5. तय करता है कि एक हिस्सा विफल होने पर क्या करना है: अनिवार्य हिस्सों के लिए पूरा request विफल करें, या वैकल्पिक हिस्सों को छोड़ें या डिफ़ॉल्ट दें और response में ऐसा कहें।

प्रतिभागी हैं:

- **Client**: एक request करता है और एक response प्राप्त करता है।
- **समुच्चयन gateway**: हर endpoint के लिए fan-out, संयोजन, और विफलता नीति का मालिक है।
- **Backend सर्विसें**: समुच्चयन से अनजान; वे अपने सामान्य APIs उजागर करती हैं।

गेटवे समुच्चयन *responses जोड़ने* के बारे में है। यह तय करना कि कौन सा अकेला backend एक request प्राप्त करता है [गेटवे रूटिंग](../गेटवे-रूटिंग/) है, और TLS और प्रमाणीकरण जैसी साझा चिंताओं को gateway पर ले जाना [गेटवे ऑफ़लोडिंग](../गेटवे-ऑफ़लोडिंग/) है। वास्तविक gateways आमतौर पर तीनों करते हैं, लेकिन पैटर्न अलग समस्याएँ हल करते हैं।

## संरचना

```mermaid
sequenceDiagram
    participant App as Mobile app
    participant GW as Aggregating gateway
    participant O as Order service
    participant Cu as Customer service
    participant Sh as Shipping service
    participant Re as Recommendation service
    App->>GW: GET /screens/order-details/ord_123
    GW->>O: GET /orders/ord_123
    O-->>GW: order (customerId, shipmentId)
    par independent calls
        GW->>Cu: GET /customers/{customerId}
        GW->>Sh: GET /shipments/{shipmentId}
        GW->>Re: GET /recommendations?order=ord_123
    end
    Cu-->>GW: customer
    Sh-->>GW: tracking
    Re--xGW: timeout
    GW-->>App: one combined response (recommendations omitted)
```

gateway पहले ऑर्डर लाता है, क्योंकि दूसरी कॉलों को उससे IDs चाहिए। फिर यह तीन स्वतंत्र कॉलों को एक साथ फैलाता है। recommendation सर्विस का timeout होता है, इसलिए gateway पूरे response को विफल करने के बजाय screen को बिना recommendations के लौटाता है और अंतर को चिह्नित करता है। app धीमे नेटवर्क पर एक round trip की प्रतीक्षा करता है; चार backend कॉलें तेज़ आंतरिक पर होती हैं।

## उदाहरण

यह TypeScript समुच्चयन handler ऑर्डर विवरण screen बनाता है। अनिवार्य हिस्से request विफल करते हैं; वैकल्पिक हिस्से घटते हैं। हर backend कॉल का अपना timeout है, और पूरे समुच्चयन की एक समग्र समय-सीमा है।

```typescript
interface Order { id: string; customerId: string; shipmentId: string | null; totalCents: number; status: string }
interface Customer { id: string; displayName: string; loyaltyTier: "standard" | "gold" | "platinum" }
interface Tracking { carrier: string; status: string; estimatedDelivery: string | null }
interface Recommendation { sku: string; title: string; priceCents: number }

interface OrderDetailsScreen {
  order: Pick<Order, "id" | "status" | "totalCents">;
  customer: Pick<Customer, "displayName" | "loyaltyTier">;
  tracking: Tracking | null;
  recommendations: Recommendation[];
  degraded: string[]; // names of optional parts that could not be loaded
}

class UpstreamError extends Error {
  constructor(public readonly service: string, public readonly status: number) {
    super(`${service} responded ${status}`);
  }
}

async function getJson<T>(service: string, url: string, timeoutMs: number, deadline: AbortSignal): Promise<T> {
  const signal = AbortSignal.any([deadline, AbortSignal.timeout(timeoutMs)]);
  const response = await fetch(url, { signal, headers: { accept: "application/json" } });
  if (!response.ok) throw new UpstreamError(service, response.status);
  return (await response.json()) as T;
}

const services = {
  orders: "http://orders.internal",
  customers: "http://customers.internal",
  shipping: "http://shipping.internal",
  recommendations: "http://recommendations.internal",
} as const;

export async function orderDetailsScreen(orderId: string): Promise<OrderDetailsScreen> {
  const deadline = AbortSignal.timeout(1_500); // the whole screen must answer within 1.5 s

  // Step 1: mandatory, and the other calls depend on it.
  const order = await getJson<Order>("orders", `${services.orders}/orders/${encodeURIComponent(orderId)}`, 500, deadline);

  // Step 2: fan out the independent calls.
  const [customer, tracking, recommendations] = await Promise.allSettled([
    getJson<Customer>("customers", `${services.customers}/customers/${order.customerId}`, 400, deadline),
    order.shipmentId
      ? getJson<Tracking>("shipping", `${services.shipping}/shipments/${order.shipmentId}`, 400, deadline)
      : Promise.resolve(null),
    getJson<Recommendation[]>("recommendations", `${services.recommendations}/recommendations?order=${order.id}&limit=4`, 250, deadline),
  ]);

  // Customer is mandatory: without a name the screen is wrong, not just incomplete.
  if (customer.status === "rejected") throw customer.reason;

  const degraded: string[] = [];
  if (tracking.status === "rejected") degraded.push("tracking");
  if (recommendations.status === "rejected") degraded.push("recommendations");

  return {
    order: { id: order.id, status: order.status, totalCents: order.totalCents },
    customer: { displayName: customer.value.displayName, loyaltyTier: customer.value.loyaltyTier },
    tracking: tracking.status === "fulfilled" ? tracking.value : null,
    recommendations: recommendations.status === "fulfilled" ? recommendations.value : [],
    degraded,
  };
}
```

और इसे उजागर करने वाला gateway endpoint:

```typescript
export async function handleOrderDetails(request: Request): Promise<Response> {
  const orderId = new URL(request.url).pathname.split("/").at(-1) ?? "";
  if (!/^ord_[a-z0-9]+$/.test(orderId)) return Response.json({ error: "invalid order id" }, { status: 400 });
  try {
    const screen = await orderDetailsScreen(orderId);
    return Response.json(screen, { headers: { "cache-control": "private, max-age=5" } });
  } catch (error) {
    if (error instanceof UpstreamError && error.status === 404) return Response.json({ error: "not found" }, { status: 404 });
    return Response.json({ error: "temporarily unavailable" }, { status: 503 });
  }
}
```

हर हिस्से के अनिवार्य या वैकल्पिक के रूप में स्पष्ट वर्गीकरण पर ध्यान दें। वह निर्णय उत्पाद का है, gateway framework का नहीं, और इसे प्रति endpoint लिखना अधिकांश काम है। `degraded` सूची app को चुपचाप एक ख़ाली box render करने के बजाय “tracking अनुपलब्ध” दिखाने देती है। `AbortSignal.any` को Node.js 20.3 या बाद का चाहिए।

## कब उपयोग करें

- clients उच्च-latency या metered नेटवर्कों (mobile, satellite, दूरस्थ स्थल) पर आपकी सर्विसों तक पहुँचते हैं और एक दृश्य render करने के लिए कई सर्विसों से डेटा चाहिए।
- एक उपयोगकर्ता क्रिया को कई सर्विसों की कॉलें चाहिए, और आप चाहते हैं कि वे कॉलें धीमे बाहरी के बजाय तेज़ आंतरिक नेटवर्क पर यात्रा करें।
- आप अपना सर्विस विभाजन clients से छिपाना चाहते हैं ताकि client releases को मजबूर किए बिना backends refactor कर सकें।
- अलग client प्रकारों को उसी डेटा के अलग संयोजन चाहिए; समुच्चयन को [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/) के साथ जोड़ें ताकि हर client को अपना aggregator मिले।
- आप एक monolith से migrate कर रहे हैं और एक पुराने, मोटे endpoint को काम करता रखना चाहते हैं जबकि उसके पीछे का डेटा अलग सर्विसों में जाता है।

## कब उपयोग न करें

- client और सर्विसें पहले से एक ही data center में हैं, इसलिए round trips सस्ते हैं और समुच्चयन कुछ बचाए बिना एक hop जोड़ता है।
- client को वास्तव में प्रति अंतःक्रिया केवल एक सर्विस चाहिए। [गेटवे रूटिंग](../गेटवे-रूटिंग/) से उस पर route करें।
- संयुक्त ऑपरेशन को सर्विसों के पार atomic होना चाहिए। reads समुच्चित करना ठीक है; writes समुच्चित करना जिन्हें एक साथ सफल या विफल होना चाहिए एक [सागा](../सागा/) माँगता है, सर्वश्रेष्ठ की आशा करने वाला gateway नहीं।
- समुच्चयन को बड़े डेटा समूहों पर भारी joins, sorting, या filtering चाहिए। request समय पर join करने के बजाय इसे एक [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/) से पहले से गणना करें।
- जब एक साझा gateway टीम हर client के लिए हर समुच्चयन की मालिक होगी। यह एक केंद्रीय bottleneck फिर बनाता है; समुच्चयन को प्रति-client BFFs या स्वामी सर्विसों में धकेलें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कई के बजाय एक client round trip | gateway की latency सबसे धीमी अनिवार्य कॉल और ऊपरी भार है |
| backend कॉलें तेज़ आंतरिक नेटवर्क पर, समानांतर में चलती हैं | fan-out प्रति client request backend भार गुणा करता है |
| clients सर्विस सीमाओं से अलग हैं | समुच्चयन कोड कई सर्विसों के अनुबंधों से जुड़ा है |
| आंशिक-विफलता नीति और response आकार के लिए केंद्रीय स्थान | एक साझा समुच्चयन परत एक नए monolith में बदल सकती है |
| छोटे, client-आकार के payloads | distributed tracing के बिना त्रुटियाँ निदान करना कठिन होता है |

केंद्रीय तनाव client सरलता और gateway ज़िम्मेदारी के बीच है। आपका जोड़ा हर समुच्चयन clients को सरल और तेज़ बनाता है, और हर एक कई सर्विसों के ज्ञान को एक ऐसे component में भी ले जाता है जिसे उनमें से किसी के बदलने पर बदलना होगा। समुच्चयनों को पतला रखें (कॉल करें, जोड़ें, आकार दें), हर एक को एक स्पष्ट मालिक सौंपें, और वहाँ बिज़नेस नियम डालने का विरोध करें। जब लॉजिक केवल ऑर्डरों को जोड़ने के बजाय उनके बारे में निर्णय लेने लगे, तो वह एक सर्विस में संबंधित है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **स्वतंत्र कॉलों को समानांतर करें और केवल वास्तविक निर्भरताओं को क्रम में रखें।** endpoint की latency सबसे लंबी निर्भरता श्रृंखला की लंबाई है, इसलिए श्रृंखलाएँ छोटी रखें।
- **हर backend कॉल को एक timeout दें, साथ में एक समग्र समय-सीमा।** उनके बिना, सबसे धीमी सर्विस हर screen की latency तय करती है। प्रति backend एक [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) के साथ जोड़ें ताकि एक मृत सर्विस तेज़ी से छोड़ी जाए।
- **प्रति field अनिवार्य बनाम वैकल्पिक तय करें।** सब कुछ विफल करने के बजाय वैकल्पिक हिस्सों के लिए एक स्पष्ट चिह्न के साथ आंशिक परिणाम लौटाएँ।
- **एक तंग समय-सीमा के अंदर पुनःप्रयासों से बचें।** 1.5 s बजट के भीतर एक 250 ms कॉल का पुनःप्रयास एक बार वहन योग्य है; परतों के पार nested पुनःप्रयास एक पुनःप्रयास तूफ़ान में गुणा होते हैं।
- **trace context आगे बढ़ाएँ।** हर backend को W3C Trace Context headers दें ताकि एक client request एक trace के रूप में दिखे।
- **सावधानी से cache करें।** स्थिर हिस्सों (catalog डेटा, ग्राहक स्तर) को gateway में cache करें; प्रति-उपयोगकर्ता डेटा मिलाने वाले एक संयुक्त response को कभी एक साझा key के तहत cache न करें।
- **GraphQL पर विचार करें।** एक GraphQL सर्वर एक सामान्यीकृत aggregator है जहाँ client संयोजन का वर्णन करता है। यह प्रति-endpoint कोड को schema डिज़ाइन और query-लागत नियंत्रणों से बदलता है।
- **विफलता संयोजन टेस्ट करें।** ऐसे fakes उपयोग करें जो स्वतंत्र रूप से धीमे हो सकें, विफल हो सकें, या 404 लौटा सकें, और विफलताओं के हर संयोजन के लिए response assert करें।

## ज्ञात उपयोग

- नेटफ़्लिक्स ने अपने API को server-पक्ष adapters के इर्द-गिर्द फिर से डिज़ाइन किया जो कई backend कॉलों को device-विशिष्ट responses में जोड़ते हैं, जैसा Daniel Jacobson ने Netflix Tech Blog पर वर्णित किया।
- स्प्रिंग Cloud Gateway, Kong, और Azure API Management कस्टम filters, plugins, या policies में समुच्चयन लॉजिक होस्ट कर सकते हैं (Azure API Management की `send-request` policy एक request के भीतर से अतिरिक्त backend कॉलें जारी करती है)।
- ग्राफ़क्यूएल सर्वर, Apollo Federation जैसे संघीय setups सहित, कई सर्विसों पर समुच्चयन gateways के रूप में कार्य करते हैं।
- ओसेलॉट, एक open-source .NET API gateway, में एक अंतर्निहित “aggregates” फ़ीचर है जो कई routes के responses मिलाता है।

## संबंधित पैटर्न

- [API गेटवे](../api-गेटवे/): व्यापक एकल-प्रवेश-बिंदु पैटर्न; समुच्चयन उसकी ज़िम्मेदारियों में से एक है।
- [API कंपोज़िशन](../api-कंपोज़िशन/): वही विचार microservices के लिए एक query रणनीति के रूप में, जो एक gateway या एक सर्विस में चल सकती है।
- [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/): प्रति client प्रकार एक समुच्चयन gateway, ताकि हर एक अपने responses को आकार दे सके।
- [गेटवे रूटिंग](../गेटवे-रूटिंग/): एक request को एक backend पर भेजता है; समुच्चयन उसे कई पर भेजता है और उत्तरों को जोड़ता है।
- [गेटवे ऑफ़लोडिंग](../गेटवे-ऑफ़लोडिंग/): साझा चिंताओं को gateway में ले जाता है; अक्सर उसी component में तैनात।
- [चैटी I/O](../चैटी-i-o/): वह एंटी-पैटर्न जिसे समुच्चयन नेटवर्क सीमा पर ठीक करता है।
- [स्कैटर-गैदर](../स्कैटर-गैदर/): एक request प्रसारित करने और उत्तर जोड़ने का messaging पैटर्न, जिसका समुच्चयन एक synchronous रूप है।
- [सर्किट ब्रेकर](../सर्किट-ब्रेकर/): aggregator को धीमे backends से बचाता है ताकि एक विफलता हर response को न रोके।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Gateway Aggregation pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation>
- Microsoft, “Backends for Frontends pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/backends-for-frontends>
- Chris Richardson, *Microservices Patterns*, Manning, 2018। अध्याय 8 API gateway और API composition को कवर करता है। <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, “Pattern: API Composition”, microservices.io। <https://microservices.io/patterns/data/api-composition.html>
- Chris Richardson, “Pattern: API Gateway / Backends for Frontends”, microservices.io। <https://microservices.io/patterns/apigateway.html>
- Sam Newman, *Building Microservices*, दूसरा संस्करण, O'Reilly, 2021।
- Sam Newman, “Pattern: Backends For Frontends”, samnewman.io, 2015। <https://samnewman.io/patterns/architectural/bff/>
- Daniel Jacobson, “Embracing the Differences: Inside the Netflix API Redesign”, Netflix Tech Blog, 2012।
- Wikipedia, “API management”। <https://en.wikipedia.org/wiki/API_management>
