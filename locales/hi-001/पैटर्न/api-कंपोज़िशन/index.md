---
title: API कंपोज़िशन
slug: api-कंपोज़िशन
category: microservices
kind: pattern
summary: कई सर्विसों में फैली एक query का उत्तर डेटा के हिस्से की मालिक हर सर्विस को कॉल करके और परिणामों को memory में join करके दें।
aliases:
  - एपीआई कंपोज़िशन
  - एपीआई संयोजन
  - एपीआई संयोजक
  - क्वेरी संयोजन
  - API Composition
  - API Composer
  - Query Composition
tags:
  - microservices
  - queries
  - distributed-systems
  - data-management
related:
  - api-गेटवे
  - गेटवे-एग्रीगेशन
  - बैकएंड्स-फ़ॉर-फ़्रंटएंड्स
  - कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन
  - डेटाबेस-पर-सर्विस
  - स्कैटर-गैदर
  - टाइमआउट
  - सर्किट-ब्रेकर
---
# API कंपोज़िशन

## सारांश

एपीआई संयोजन कई सर्विसों से डेटा चाहने वाली एक query को इस तरह लागू करता है कि एक component, एपीआई संयोजक, उत्तर के एक हिस्से की मालिक हर सर्विस को कॉल करता है और उत्तरों को memory में एक साथ जोड़ता है। जब हर सर्विस अपना डेटाबेस रखती है तो सर्विस सीमाओं के पार query करने का यह सबसे सरल तरीक़ा है, और यह तब तक अच्छा काम करता है जब तक joins बड़े न हो जाएँ या संयोजक बहुत सारी धीमी निर्भरताओं की प्रतीक्षा न करने लगे।

## अन्य नाम

एपीआई संयोजक (API Composer), क्वेरी संयोजन (Query Composition)। जब संयोजक एक एपीआई गेटवे के अंदर रहता है, तो माइक्रोसॉफ़्ट का एज़्योर आर्किटेक्चर सेंटर उसी विचार को गेटवे एग्रीगेशन कहता है।

## उद्देश्य

एक client को एक प्रश्न पूछने दें (“मुझे ऑर्डर 8841 उसके भुगतान और delivery स्थिति के साथ दिखाओ”) और एक उत्तर पाने दें, भले ही उस उत्तर के पीछे का डेटा अलग, निजी डेटाबेसों वाली कई सर्विसों के स्वामित्व में हो।

## समस्या

आप microservices के एक समूह के रूप में बनी एक online दुकान चलाते हैं। Order सर्विस orders और line items की मालिक है। Payment सर्विस charges और refunds की मालिक है। Shipping सर्विस shipments और tracking इवेंट की मालिक है। Customer सर्विस नामों, पतों, और loyalty tiers की मालिक है। हर सर्विस [डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/) का पालन करती है, इसलिए कोई एक डेटाबेस यह सब नहीं रखता।

ग्राहक सहायता टीम को एक “ऑर्डर विवरण” screen चाहिए। एक agent एक ऑर्डर नंबर टाइप करता है और ग्राहक का नाम, items, क्या card से शुल्क लिया गया, और parcel कहाँ है, देखने की अपेक्षा करता है। एक monolith में यह चार tables पर एक SQL [join](https://en.wikipedia.org/wiki/Join_(SQL)) है। आपके सिस्टम में, वे tables चार डेटाबेसों में रहती हैं, संभवतः चार अलग प्रकारों की, और आपको दूसरी सर्विस के डेटाबेस में पहुँचने की अनुमति नहीं है।

आप सहायता web app से चारों सर्विसों को स्वयं कॉल करवा सकते हैं। यह orchestration को हर client पर धकेलता है, धीमे नेटवर्कों पर round trips को गुणा करता है, और आपकी आंतरिक सर्विस सीमाओं को user interface में रिसाता है। आप सारा डेटा एक स्थान पर कॉपी कर सकते हैं, लेकिन वह वास्तविक सुसंगतता प्रश्नों वाली एक वास्तविक परियोजना है, और सहायता टीम screen इसी sprint में चाहती है।

## संदर्भ और प्रभावी कारक

- **डेटा स्वामित्व जान-बूझकर बँटा है।** हर सर्विस अपने डेटा को समाहित करती है ताकि टीमें स्वतंत्र रूप से schemas बदल सकें। सर्विसों को पार करने वाली एक query बस tables को join नहीं कर सकती।
- **clients एक कॉल चाहते हैं।** mobile और browser clients हर round trip के लिए भारी क़ीमत चुकाते हैं और उन्हें नहीं जानना चाहिए कि आपकी सर्विसें कैसे बँटी हैं।
- **अधिकांश cross-service queries छोटी हैं।** एक ऑर्डर और उसके संबंधित रिकॉर्ड लाना मुट्ठी भर पंक्तियों को छूता है, जिन्हें memory में join करना सस्ता है।
- **उपलब्धता गुणा होती है।** अगर संयोजक को उत्तर देने के लिए चार सर्विसें चाहिए, तो query की उपलब्धता मोटे तौर पर उनकी उपलब्धताओं का गुणनफल है।
- **latency सबसे धीमी कॉल से सीमित है।** समानांतर कॉलें मदद करती हैं, लेकिन संयोजक अभी भी सबसे धीमी आवश्यक निर्भरता की प्रतीक्षा करता है।
- **सुसंगतता transactional नहीं है।** चारों सर्विसें थोड़े अलग क्षणों पर पढ़ी जाती हैं, इसलिए संयुक्त दृश्य क्षणिक रूप से असंगत हो सकता है।
- **कुछ डेटा दूसरे डेटा से अधिक मायने रखता है।** loyalty tier के बिना एक ऑर्डर अभी भी उपयोगी है; line items के बिना एक ऑर्डर नहीं।

## समाधान

एक एपीआई संयोजक लाएँ: एक component जो एक cross-service query का मालिक है। यह डेटा रखने वाली प्रदाता सर्विसों को कॉल करता है, आदर्श रूप से समानांतर में जहाँ कॉलों के बीच कोई निर्भरता नहीं, और उनके उत्तरों को उस आकार में जोड़ता है जो client ने माँगा।

प्रतिभागी हैं:

- **Client**: एक अकेले endpoint के ज़रिए एक अकेला प्रश्न पूछता है।
- **एपीआई संयोजक**: जानता है कि कौन से प्रदाता उत्तर के कौन से हिस्से रखते हैं, उन्हें कॉल करता है, आंशिक विफलता संभालता है, और in-memory join करता है। यह एक [API गेटवे](../api-गेटवे/) में, एक [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/) सर्विस में, एक समर्पित query सर्विस में, या स्वयं client में रह सकता है।
- **प्रदाता सर्विसें**: हर एक अपने स्वामित्व वाले डेटा पर एक query API उजागर करती है। वे संयोजन के बारे में कुछ नहीं जानतीं।

जहाँ कॉलें एक-दूसरे पर निर्भर करती हैं (ग्राहक लाने से पहले आपको ऑर्डर का customer ID चाहिए), संयोजक उन्हें क्रमबद्ध करता है; बाक़ी सब समवर्ती रूप से चलता है। संयोजक प्रति प्रदाता यह भी तय करता है कि क्या एक विफलता घातक है या क्या वह एक स्पष्ट चिह्न के साथ एक आंशिक उत्तर लौटा सकता है कि कुछ लापता है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Support app
    participant A as Order details composer
    participant O as Order service
    participant P as Payment service
    participant S as Shipping service
    participant U as Customer service
    C->>A: GET /order-details/8841
    A->>O: GET /orders/8841
    O-->>A: order (customerId, items)
    par in parallel
        A->>P: GET /payments?orderId=8841
        A->>S: GET /shipments?orderId=8841
        A->>U: GET /customers/c-77
    end
    P-->>A: charges
    S-->>A: shipment
    U-->>A: customer
    A-->>C: combined order details
```

संयोजक पहले ऑर्डर लाता है क्योंकि ग्राहक lookup उस पर निर्भर करता है। फिर यह शेष तीन प्रदाताओं पर एक साथ फैलता है, उन सबकी प्रतीक्षा करता है (हर एक अपने timeout के साथ), और उत्तरों को मिलाता है। भुगतान और shipping lookups को केवल ऑर्डर ID चाहिए, इसलिए एक स्मार्ट संयोजक उन्हें ऑर्डर कॉल के साथ शुरू कर सकता है; नीचे का उदाहरण ठीक यही करता है।

## उदाहरण

नीचे का संयोजक सहायता screen का दृश्य बनाता है। ऑर्डर डेटा आवश्यक है; भुगतान, shipping, और ग्राहक डेटा वैकल्पिक हैं, इसलिए उनकी विफलताएँ एक त्रुटि के बजाय एक आंशिक response उत्पन्न करती हैं। हर कॉल को अपना timeout मिलता है, और एक-दूसरे पर निर्भर न रहने वाली कॉलें समवर्ती रूप से चलती हैं।

```typescript
interface Order {
  id: string;
  customerId: string;
  placedAt: string;
  items: { sku: string; quantity: number; unitPriceCents: number }[];
}
interface Payment { orderId: string; status: "authorized" | "captured" | "refunded" | "failed"; amountCents: number }
interface Shipment { orderId: string; carrier: string; trackingNumber: string; status: string }
interface Customer { id: string; name: string; loyaltyTier: "standard" | "gold" }

export class ProviderError extends Error {
  constructor(public readonly provider: string, public readonly status: number | "timeout" | "network") {
    super(`${provider} failed: ${status}`);
    this.name = "ProviderError";
  }
}

async function getJson<T>(provider: string, url: string, timeoutMs: number): Promise<T | null> {
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === "TimeoutError";
    throw new ProviderError(provider, timedOut ? "timeout" : "network");
  }
  if (response.status === 404) return null;
  if (!response.ok) throw new ProviderError(provider, response.status);
  return (await response.json()) as T;
}

export interface OrderDetails {
  orderId: string;
  placedAt: string;
  items: Order["items"];
  totalCents: number;
  customer: Customer | null;
  payment: Payment | null;
  shipment: Shipment | null;
  missing: string[]; // providers that did not answer; the UI shows a banner
}

export class OrderDetailsComposer {
  constructor(
    private readonly urls: { orders: string; payments: string; shipping: string; customers: string },
    private readonly timeoutMs = 800,
  ) {}

  async compose(orderId: string): Promise<OrderDetails | null> {
    const id = encodeURIComponent(orderId);
    // Payment and shipping only need the order ID, so start them right away.
    const paymentP = getJson<Payment>("payments", `${this.urls.payments}/payments?orderId=${id}`, this.timeoutMs);
    const shipmentP = getJson<Shipment>("shipping", `${this.urls.shipping}/shipments?orderId=${id}`, this.timeoutMs);
    // Avoid unhandled rejections if the required call fails first.
    paymentP.catch(() => undefined);
    shipmentP.catch(() => undefined);

    // Required: if this fails, the whole query fails.
    const order = await getJson<Order>("orders", `${this.urls.orders}/orders/${id}`, this.timeoutMs);
    if (order === null) return null;

    const customerP = getJson<Customer>(
      "customers",
      `${this.urls.customers}/customers/${encodeURIComponent(order.customerId)}`,
      this.timeoutMs,
    );

    const [payment, shipment, customer] = await Promise.allSettled([paymentP, shipmentP, customerP]);
    const missing: string[] = [];
    const valueOf = <T>(result: PromiseSettledResult<T | null>, name: string): T | null => {
      if (result.status === "fulfilled") return result.value;
      missing.push(name);
      return null;
    };

    return {
      orderId: order.id,
      placedAt: order.placedAt,
      items: order.items,
      totalCents: order.items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0),
      payment: valueOf(payment, "payments"),
      shipment: valueOf(shipment, "shipping"),
      customer: valueOf(customer, "customers"),
      missing,
    };
  }
}
```

collection queries वह जगह हैं जहाँ संयोजन कठिन होता है। एक ग्राहक के हाल के orders को उनकी shipment स्थिति के साथ सूचीबद्ध करने के लिए Shipping सर्विस को प्रति ऑर्डर एक बार कॉल नहीं करना चाहिए। प्रदाता से एक batch माँगें और key से join करें:

```typescript
export async function recentOrdersWithShipping(
  urls: { orders: string; shipping: string },
  customerId: string,
): Promise<(Order & { shipmentStatus: string | null })[]> {
  const orders =
    (await getJson<Order[]>("orders", `${urls.orders}/orders?customerId=${encodeURIComponent(customerId)}&limit=20`, 800)) ?? [];
  if (orders.length === 0) return [];

  const ids = orders.map((o) => encodeURIComponent(o.id)).join(",");
  let shipments: Shipment[] = [];
  try {
    shipments = (await getJson<Shipment[]>("shipping", `${urls.shipping}/shipments?orderIds=${ids}`, 800)) ?? [];
  } catch {
    // Optional data: show orders without shipping status rather than failing.
  }

  const byOrder = new Map(shipments.map((s) => [s.orderId, s.status]));
  return orders.map((o) => ({ ...o, shipmentStatus: byOrder.get(o.id) ?? null }));
}

// Usage in an HTTP handler
const composer = new OrderDetailsComposer({
  orders: "http://orders.internal",
  payments: "http://payments.internal",
  shipping: "http://shipping.internal",
  customers: "http://customers.internal",
});

export async function handleOrderDetails(orderId: string): Promise<{ status: number; body: unknown }> {
  try {
    const details = await composer.compose(orderId);
    return details ? { status: 200, body: details } : { status: 404, body: { error: "order not found" } };
  } catch (error) {
    if (error instanceof ProviderError) return { status: 503, body: { error: error.message } };
    throw error;
  }
}
```

इस कोड में तीन चुनाव कॉपी करने लायक हैं। आवश्यक और वैकल्पिक प्रदाता स्पष्ट हैं, इसलिए response ढहने के बजाय घटता है। batch endpoint (`?orderIds=...`) N+1 query समस्या बनने वाली चीज़ को दो कॉलों में बदलता है। और `missing` सूची client को ईमानदारी से बताती है कि उसे क्या नहीं मिला, ताकि सहायता agent चुपचाप ख़ाली field के बजाय “shipping स्थिति अनुपलब्ध” देखे।

## कब उपयोग करें

- एक client को एक केवल-पढ़ने वाला दृश्य चाहिए जो दो से पाँच सर्विसों के स्वामित्व वाले डेटा को जोड़ता है, और हर टुकड़ा एक छोटा, keyed lookup है।
- आपने [डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/) अपनाया है और डेटाबेस साझा किए बिना cross-service queries चाहिए।
- आपको दृश्य जल्दी चाहिए और query अभी एक समर्पित read मॉडल को उचित ठहराने के लिए पर्याप्त महत्वपूर्ण नहीं है।
- डेटा वर्तमान होना चाहिए: आप एक अलग से बनाए दृश्य का प्रतिकृति lag सहन नहीं कर सकते।
- अलग clients को अलग संयोजन चाहिए, और एक [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/) परत प्रति client एक संयोजक होस्ट कर सकती है।

## कब उपयोग न करें

- query अलग सर्विसों के स्वामित्व वाले fields पर filter या sort करती है (“सभी gold-tier ग्राहक जिनका parcel देर से है”)। संयोजक को हर प्रदाता से बड़े datasets खींचकर memory में filter करना होगा। इसके बजाय [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/) के साथ एक read मॉडल बनाएँ।
- join में प्रति request हज़ारों पंक्तियाँ शामिल हैं, या pagination प्रदाताओं में सुसंगत होना चाहिए।
- query एक तंग latency बजट वाले गर्म पथ पर बैठती है, और प्रदाताओं में से एक नियमित रूप से धीमा है।
- सभी आवश्यक प्रदाताओं की संयुक्त उपलब्धता उससे नीचे गिरती है जो screen को देनी होगी।
- आप स्वयं को संयोजक के अंदर बिज़नेस नियम (मूल्य निर्धारण, पात्रता) लिखते पाते हैं। वह लॉजिक उसकी मालिक एक सर्विस में संबंधित है, एक read-पक्ष join में नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बनाना और समझना सरल: सादी कॉलें और एक in-memory join | प्रदाताओं में बड़े datasets, filters, और sorts के लिए अक्षम |
| सर्विस डेटा स्वामित्व का सम्मान करता है; कोई साझा डेटाबेस नहीं | आवश्यक प्रदाताओं की संख्या बढ़ने पर उपलब्धता गिरती है |
| हमेशा सत्य के स्रोत से वर्तमान डेटा पढ़ता है | latency कम से कम सबसे धीमे आवश्यक प्रदाता जितनी है |
| आंतरिक सर्विस सीमाओं को clients से छिपाता है | संयुक्त दृश्य transactionally सुसंगत नहीं है |
| वैकल्पिक प्रदाताओं के विफल होने पर सुरुचिपूर्ण ढंग से घट सकता है | संयोजक लॉजिक और युग्मन का कूड़ाघर बन सकता है |

केंद्रीय तनाव ताज़गी और सरलता बनाम दक्षता और उपलब्धता है। संयोजन मालिकों से जीवित डेटा पढ़ता है, जो डिज़ाइन को ईमानदार और शुरू करने में सस्ता रखता है। फिर भी, आपके द्वारा जोड़ा हर प्रदाता एक और नेटवर्क कॉल है जो धीमी या बंद हो सकती है, और प्रदाताओं में हर filter एक dataset है जिसे आपको नेटवर्क पर घसीटना होगा। keyed lookups और छोटे फैलाव के लिए संयोजन से शुरू करें; जब query को cross-service filtering, ऊँची मात्रा, या ऐसी उपलब्धता चाहिए जो प्रदाता मिलकर नहीं दे सकते, तो एक CQRS दृश्य पर जाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **निर्भरता graph से समानांतर करें।** खींचें कि किन कॉलों को किन दूसरों से डेटा चाहिए। बिना निर्भरता वाली हर चीज़ एक साथ चलाएँ। reactive या async libraries इसे आसान बनाती हैं, लेकिन सादा `Promise.all` अक्सर पर्याप्त है।
- **हर कॉल को उसका अपना [टाइमआउट](../टाइमआउट/) दें**, और query के लिए एक समग्र समय-सीमा। अस्थिर प्रदाताओं को एक [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) में लपेटें ताकि एक मृत वैकल्पिक प्रदाता की लागत 800 milliseconds के बजाय कुछ नहीं हो।
- **प्रदाताओं को आवश्यक या वैकल्पिक के रूप में वर्गीकृत करें** और इसे प्रलेखित करें। आंशिक responses को एक ऐसा schema चाहिए जो “अज्ञात” कह सके, केवल `null` नहीं जिसे UI “कोई नहीं” समझ ले।
- **प्रदाताओं से batch endpoints माँगें।** प्रति पंक्ति फैलाव संयोजकों में सबसे सामान्य प्रदर्शन bug है।
- **दृश्य में [eventual consistency](https://en.wikipedia.org/wiki/Eventual_consistency) स्वीकार करें।** आपके ऑर्डर पढ़ने और भुगतान पढ़ने के बीच एक भुगतान capture हो सकता है। जहाँ मायने रखे वहाँ timestamps दिखाएँ।
- **सावधानी से cache करें।** संयोजक में प्रदाता responses को cache करना मदद करता है, लेकिन हर cache आपके पास पहले से मौजूद असंगतता के ऊपर बासीपन जोड़ता है।
- **फैलाव को trace करें।** हर प्रदाता तक एक correlation ID आगे बढ़ाएँ ताकि एक धीमी संयोजित query को कॉल दर कॉल तोड़ा जा सके।
- **स्थान मायने रखता है।** एक gateway में, संयोजन सभी clients द्वारा साझा है लेकिन gateway को हर query से जोड़ता है। एक BFF में, यह प्रति client अनुकूलित है। एक समर्पित query सर्विस में, यह अपने tests के साथ अपने domain में बढ़ सकता है।

## ज्ञात उपयोग

- नेटफ़्लिक्स की API परत ऐतिहासिक रूप से प्रति device request कई backend सर्विसों को कॉलें संयोजित करती थी, और उसका ग्राफ़क्यूएल federation काम उस दृष्टिकोण को जारी रखता है।
- ग्राफ़क्यूएल सर्वर और federation gateways, जैसे अपोलो फ़ेडरेशन, सामान्य-उद्देश्य एपीआई संयोजक हैं: resolvers अलग सर्विसों को कॉल करते हैं और सर्वर एक response जोड़ता है।
- *Microservices Patterns* में क्रिस रिचर्डसन का FTGO उदाहरण application `findOrder()` को Order, Kitchen, Delivery, और Accounting सर्विसों पर एक संयोजन के रूप में लागू करता है।

## संबंधित पैटर्न

- [API गेटवे](../api-गेटवे/): संयोजकों का एक सामान्य घर; gateway routing और किनारा चिंताएँ संभालता है, संयोजन एक काम है जो वह ले सकता है।
- [गेटवे एग्रीगेशन](../गेटवे-एग्रीगेशन/): विशेष रूप से gateway में रखे संयोजन के लिए माइक्रोसॉफ़्ट का नाम, client बातूनीपन घटाने के तरीक़े के रूप में प्रस्तुत।
- [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/): एक प्रति-client gateway जहाँ client-विशिष्ट संयोजक रहते हैं।
- [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/): विकल्प जब संयोजन बहुत धीमा या बहुत अनुपलब्ध हो; read समय पर join करने के बजाय एक पूर्व-गणित दृश्य बनाए रखें।
- [डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/): वह डेटा विभाजन जो संयोजन को आवश्यक बनाता है।
- [स्कैटर-गैदर](../स्कैटर-गैदर/): messaging चचेरा भाई। स्कैटर-गैदर एक ही request कई प्राप्तकर्ताओं को प्रसारित करता है और उनके उत्तर एकत्र करता है; एपीआई संयोजन अलग मालिकों को अलग requests भेजता है और परिणाम join करता है।
- [टाइमआउट](../टाइमआउट/) और [सर्किट ब्रेकर](../सर्किट-ब्रेकर/): एक धीमे प्रदाता को हर संयोजित query को रोकने से बचाते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Chris Richardson, *Microservices Patterns: With examples in Java*, Manning, 2018, अध्याय 7, “Implementing queries in a microservice architecture”। <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, “Pattern: API Composition”, microservices.io। <https://microservices.io/patterns/data/api-composition.html>
- Chris Richardson, “Pattern: Command Query Responsibility Segregation (CQRS)”, microservices.io। <https://microservices.io/patterns/data/cqrs.html>
- Microsoft, “Gateway Aggregation pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation>
- Microsoft, “Use API gateways in microservices”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/microservices/design/gateway>
- Sam Newman, “Backends For Frontends”, samnewman.io। <https://samnewman.io/patterns/architectural/bff/>
- Sam Newman, *Building Microservices: Designing Fine-Grained Systems*, दूसरा संस्करण, O'Reilly, 2021।
- Gregor Hohpe और Bobby Woolf, “Scatter-Gather”, *Enterprise Integration Patterns*, Addison-Wesley, 2003। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/BroadcastAggregate.html>
- Apollo GraphQL, “Apollo Federation” दस्तावेज़ीकरण। <https://www.apollographql.com/docs/federation/>
