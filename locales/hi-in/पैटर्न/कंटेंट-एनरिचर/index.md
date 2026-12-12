---
title: कंटेंट एनरिचर
slug: कंटेंट-एनरिचर
category: enterprise-integration
kind: pattern
summary: वह डेटा जोड़ें जो एक प्राप्तकर्ता को चाहिए लेकिन भेजने वाले के पास नहीं, संदेश के रास्ते में रहते उसे देखकर, गणना करके, या परिवेश से लेकर।
aliases:
  - कंटेंट एनरिचर
  - सामग्री समृद्धक
  - Content Enricher
  - Enricher
  - Data enricher
tags:
  - messaging
  - transformation
  - integration
  - data
related:
  - कंटेंट-फ़िल्टर
  - क्लेम-चेक
  - मैसेज-ट्रांसलेटर
  - इवेंट-कैरिड-स्टेट-ट्रांसफ़र
  - नॉर्मलाइज़र
  - स्कैटर-गैदर
  - एनवेलप-रैपर
  - कैश-असाइड
---
# कंटेंट एनरिचर

## सारांश

एक content enricher एक संदेश के पथ पर बैठता है और वह डेटा भरता है जो प्राप्तकर्ता को चाहिए लेकिन भेजने वाले के पास कभी नहीं था। यह आने वाले संदेश से keys पढ़ता है, लापता फ़ील्ड लाता या गणना करता है (एक डेटाबेस, दूसरी सर्विस, एक गणना, या runtime परिवेश से), और एक अधिक पूर्ण संदेश आगे भेजता है। भेजने वाला सरल रहता है और प्राप्तकर्ता को वह मिलता है जो उसे चाहिए।

## अन्य नाम

समृद्धक (enricher), डेटा समृद्धक (EIP वेबसाइट पर पैटर्न के पृष्ठ का नाम DataEnricher है)।

## उद्देश्य

एक भेजने वाले को एक ऐसे प्राप्तकर्ता से संवाद करने दें जिसे भेजने वाले के पास मौजूद से अधिक जानकारी चाहिए, उनमें से किसी को भी दूसरे के डेटा या उसके मालिक सिस्टम के बारे में जानने को मजबूर किए बिना।

## समस्या

एक ऑनलाइन फ़र्नीचर खुदरा विक्रेता अपने storefront से एक `OrderPlaced` इवेंट प्रकाशित करता है। इवेंट पतला है, जैसा इवेंट को होना चाहिए: एक ऑर्डर ID, एक ग्राहक ID, और SKU और मात्रा की पंक्तियाँ। carrier booking सिस्टम, एक पैकेज्ड प्रोडक्ट जो तीन माल ढुलाई कंपनियों से बात करता है, को एक डिलीवरी बुक करने के लिए कुछ बहुत अलग चाहिए: प्राप्तकर्ता का नाम, फ़ोन, और पूरा डिलीवरी पता; कुल वज़न और सबसे बड़े पैकेज का आयाम; क्या किसी आइटम को दो-व्यक्ति डिलीवरी चाहिए; और वह सेवा स्तर जिसका ग्राहक हक़दार है।

इसमें से कुछ भी इवेंट में नहीं। storefront इसे शामिल कर सकता है, लेकिन तब storefront को हर checkout पर ग्राहक प्रोफ़ाइल और प्रोडक्ट आयाम load करने होंगे, और उसे एक ऐसे सिस्टम की ज़रूरतों पर निर्भरता मिलती है जिसके बारे में उसे नहीं जानना चाहिए। अगला उपभोक्ता फिर से अलग डेटा चाहेगा, और इवेंट तब तक बढ़ेगा जब तक वह आधे डेटाबेस की कॉपी न हो जाए। carrier सिस्टम स्वयं डेटा देख सकता है, लेकिन यह एक पैकेज्ड प्रोडक्ट है जिसके पास ग्राहक सर्विस को कॉल करने का कोई तरीक़ा नहीं।

आपको बीच में कोई चाहिए जो जानता हो कि लापता डेटा कहाँ रहता है और उसे जोड़े।

## संदर्भ और प्रभावी कारक

- **भेजने वाले जानते हैं कि वे किसके मालिक हैं।** storefront ऑर्डर का मालिक है; ग्राहक प्रोफ़ाइल और प्रोडक्ट आयाम दूसरे सिस्टम के हैं।
- **प्राप्तकर्ताओं की निश्चित माँगें हैं।** पैकेज्ड applications और भागीदार APIs विशिष्ट फ़ील्ड माँगते हैं और संदर्भों का पीछा नहीं करेंगे।
- **पतले संदेश अच्छे से पुराने होते हैं।** identifiers वाले छोटे इवेंट एक उपभोक्ता के लिए बने मोटे वालों से विकसित करने में आसान हैं।
- **lookups की कुछ लागत है।** हर संवर्धन एक remote कॉल है जो latency जोड़ता है और विफल हो सकता है।
- **डेटा बदलता है।** संवर्धन के समय का पता ऑर्डर के समय के पते से भिन्न हो सकता है; आपको तय करना होगा कि कौन सा सही है।
- **कुछ लापता डेटा एक lookup नहीं।** योग की गणना की जा सकती है; timestamps और परिवेश नाम runtime से आते हैं।

## समाधान

भेजने वाले और प्राप्तकर्ता के बीच एक enricher रखें। हर संदेश के लिए, enricher उसे चाहिए keys निकालता है, अतिरिक्त डेटा प्राप्त करता है, उसे संदेश में मिलाता है, और समृद्ध संदेश आगे भेजता है। डेटा कहाँ से आता है इसके आधार पर, EIP पुस्तक तीन स्रोतों में अंतर करती है:

- **गणना**: संदेश में पहले से मौजूद से डेटा निकालें, जैसे एक कुल वज़न या एक डाक कोड से एक राज्य कोड।
- **परिवेश**: इसे runtime से लें, जैसे एक timestamp या data center का नाम।
- **दूसरा सिस्टम**: इसे एक डेटाबेस या सर्विस में देखें, जो सबसे आम और सबसे दिलचस्प मामला है।

प्रतिभागी हैं:

- **आने वाला संदेश**: keys (ग्राहक ID, SKUs) ढोता है लेकिन डेटा नहीं।
- **Enricher**: जानता है कि किन संसाधनों से परामर्श करना है और उनके उत्तरों को कैसे मिलाना है।
- **संसाधन**: रिकॉर्ड के सिस्टम जो लापता डेटा के मालिक हैं।
- **समृद्ध संदेश**: मूल डेटा और जोड़, उस आकार में जिसकी प्राप्तकर्ता अपेक्षा करता है।

एक content enricher एक विशेष [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/) है जिसे बाहरी डेटा चाहिए। इसका उलटा [कंटेंट फ़िल्टर](../कंटेंट-फ़िल्टर/) है, जो वह डेटा हटाता है जिसकी एक प्राप्तकर्ता को ज़रूरत नहीं; दोनों अक्सर साथ दिखते हैं, एक प्राप्तकर्ता के लिए एक मोटे संदेश को फ़िल्टर करते हुए और दूसरे के लिए एक पतले को समृद्ध करते हुए। [क्लेम चेक](../क्लेम-चेक/) दोनों की एक विशेष जोड़ी है: एक बड़ा payload हटाकर उसे संग्रहीत करें, फिर बाद में उसे पुनः प्राप्त करके संदेश को समृद्ध करें। और [इवेंट-कैरिड स्टेट ट्रांसफ़र](../इवेंट-कैरिड-स्टेट-ट्रांसफ़र/) विपरीत डिज़ाइन निर्णय है, जहाँ भेजने वाला पहले से डेटा शामिल करता है ताकि किसी को समृद्ध न करना पड़े।

## संरचना

```mermaid
flowchart LR
    Store[Storefront] -->|"OrderPlaced: orderId, customerId, lines"| Enricher[Delivery enricher]
    Enricher -->|customerId| Customers[(Customer service)]
    Enricher -->|SKUs| Catalog[(Product catalog)]
    Enricher -->|"DeliveryRequest: recipient, address, weight, service level"| Carrier[Carrier booking system]
```

storefront पतला इवेंट भेजता है। enricher ग्राहक ID के साथ ग्राहक सर्विस को और SKUs के साथ प्रोडक्ट कैटलॉग को कॉल करता है, योग की गणना करता है, अनुरोध पर मुहर लगाता है, और carrier booking सिस्टम को एक पूर्ण डिलीवरी अनुरोध भेजता है। न storefront और न carrier सिस्टम जानता है कि दूसरी सर्विस मौजूद हैं।

## उदाहरण

नीचे का enricher तीनों स्रोत दिखाता है: एक remote lookup (ग्राहक और प्रोडक्ट), एक गणना (वज़न, आयाम, दो-व्यक्ति flag), और परिवेश (एक timestamp और ship करने वाला गोदाम)। प्रोडक्ट डेटा शायद ही बदलता है, इसलिए वह cache किया जाता है; ग्राहक डेटा ताज़ा लाया जाता है।

```typescript
interface OrderPlaced {
  orderId: string;
  customerId: string;
  placedAt: string;
  lines: { sku: string; quantity: number }[];
}

interface Customer {
  id: string;
  fullName: string;
  phone: string;
  tier: "standard" | "plus";
  deliveryAddress: { line1: string; line2?: string; city: string; region: string; postalCode: string; country: string };
}

interface Product { sku: string; weightKg: number; longestSideCm: number; twoPersonDelivery: boolean }

interface DeliveryRequest {
  orderId: string;
  recipient: { name: string; phone: string };
  address: Customer["deliveryAddress"];
  totalWeightKg: number;
  longestSideCm: number;
  twoPersonDelivery: boolean;
  serviceLevel: "standard" | "white-glove";
  shipFrom: string;
  enrichedAt: string;
}

interface CustomerDirectory { get(id: string, signal: AbortSignal): Promise<Customer | undefined> }
interface ProductCatalog { getMany(skus: string[], signal: AbortSignal): Promise<Product[]> }

class EnrichmentFailedError extends Error {
  constructor(public readonly orderId: string, public readonly missing: string[]) {
    super(`cannot enrich order ${orderId}: missing ${missing.join(", ")}`);
    this.name = "EnrichmentFailedError";
  }
}
```

cache जानबूझकर छोटा है: कैटलॉग के सामने एक time-to-live map। production में यह [कैश-असाइड](../कैश-असाइड/) का पालन करने वाला एक साझा [cache](https://en.wikipedia.org/wiki/Cache_(computing)) हो सकता है।

```typescript
class CachedCatalog implements ProductCatalog {
  private readonly entries = new Map<string, { product: Product; expiresAt: number }>();

  constructor(private readonly inner: ProductCatalog, private readonly ttlMs: number) {}

  async getMany(skus: string[], signal: AbortSignal): Promise<Product[]> {
    const now = Date.now();
    const hits = skus.flatMap((sku) => {
      const entry = this.entries.get(sku);
      return entry && entry.expiresAt > now ? [entry.product] : [];
    });
    const misses = skus.filter((sku) => !hits.some((p) => p.sku === sku));
    const fetched = misses.length ? await this.inner.getMany(misses, signal) : [];
    for (const product of fetched) this.entries.set(product.sku, { product, expiresAt: now + this.ttlMs });
    return [...hits, ...fetched];
  }
}

class DeliveryEnricher {
  constructor(
    private readonly customers: CustomerDirectory,
    private readonly catalog: ProductCatalog,
    private readonly shipFrom: string,          // environment: which warehouse this instance serves
    private readonly now: () => Date = () => new Date(),
  ) {}

  async enrich(order: OrderPlaced): Promise<DeliveryRequest> {
    const signal = AbortSignal.timeout(2_000);
    const skus = [...new Set(order.lines.map((l) => l.sku))];

    // Lookups are independent, so run them in parallel.
    const [customer, products] = await Promise.all([
      this.customers.get(order.customerId, signal),
      this.catalog.getMany(skus, signal),
    ]);

    const bySku = new Map(products.map((p) => [p.sku, p]));
    const missing = [
      ...(customer ? [] : [`customer ${order.customerId}`]),
      ...skus.filter((sku) => !bySku.has(sku)).map((sku) => `product ${sku}`),
    ];
    if (!customer || missing.length > 0) throw new EnrichmentFailedError(order.orderId, missing);

    // Computation: totals from the order lines and product data.
    const items = order.lines.map((l) => ({ product: bySku.get(l.sku)!, quantity: l.quantity }));
    const totalWeightKg = items.reduce((sum, i) => sum + i.product.weightKg * i.quantity, 0);
    const longestSideCm = Math.max(...items.map((i) => i.product.longestSideCm));
    const twoPersonDelivery = items.some((i) => i.product.twoPersonDelivery);

    return {
      orderId: order.orderId,
      recipient: { name: customer.fullName, phone: customer.phone },
      address: customer.deliveryAddress,
      totalWeightKg: Math.round(totalWeightKg * 10) / 10,
      longestSideCm,
      twoPersonDelivery,
      serviceLevel: customer.tier === "plus" || twoPersonDelivery ? "white-glove" : "standard",
      shipFrom: this.shipFrom,
      enrichedAt: this.now().toISOString(), // environment: when the data was gathered
    };
  }
}
```

इसे एक संदेश प्रवाह में जोड़ना: स्वयं ठीक न होने वाली संवर्धन विफलताएँ (एक अज्ञात SKU) एक अमान्य संदेश चैनल पर जाती हैं, जबकि timeouts फिर से throw किए जाते हैं ताकि broker बाद में फिर से पहुँचाए।

```typescript
interface Bus {
  consume<T>(topic: string, handler: (message: T) => Promise<void>): void;
  publish(topic: string, message: unknown): Promise<void>;
}

declare const bus: Bus;
declare const customerDirectory: CustomerDirectory;
declare const productCatalog: ProductCatalog;

const enricher = new DeliveryEnricher(customerDirectory, new CachedCatalog(productCatalog, 10 * 60_000), "warehouse-reno");

bus.consume<OrderPlaced>("orders.placed", async (order) => {
  try {
    await bus.publish("carrier.delivery-requests", await enricher.enrich(order));
  } catch (error) {
    if (error instanceof EnrichmentFailedError) {
      await bus.publish("orders.enrichment-failed", { order, missing: error.missing });
      return;
    }
    throw error; // transient: let the broker redeliver
  }
});
```

## कब उपयोग करें

- एक प्राप्तकर्ता, अक्सर एक पैकेज्ड application या भागीदार API, को ऐसा डेटा चाहिए जिसका भेजने वाला मालिक नहीं और जिसे उसे लाना नहीं चाहिए।
- आप चाहते हैं कि इवेंट पतले और मालिक-केंद्रित रहें, और उन्हें किनारे पर प्रति उपभोक्ता अनुकूलित करें।
- लापता डेटा की गणना की जा सकती है या परिवेश से लिया जा सकता है, जैसे योग, कोड, या timestamps।
- कई प्राप्तकर्ताओं को एक ही संदेश में अलग जोड़ चाहिए; हर एक को अपने पथ पर अपना enricher दें।
- एक [क्लेम चेक](../क्लेम-चेक/) ने पहले एक संदेश का भाग संग्रहीत किया और एक बाद के क़दम को उसे वापस चाहिए।

## कब उपयोग न करें

- प्राप्तकर्ता स्वयं डेटा देख सकता है, और यह एक सर्विस है जिसे आप नियंत्रित करते हैं। उसे करने दें; enricher केवल एक hop जोड़ता है।
- डेटा को इवेंट के क्षण की स्टेट दर्शानी होगी (वह क़ीमत जो ग्राहक ने देखी, वह पता जिसकी उन्होंने पुष्टि की)। इसे [इवेंट-कैरिड स्टेट ट्रांसफ़र](../इवेंट-कैरिड-स्टेट-ट्रांसफ़र/) का उपयोग करके इवेंट में शामिल करें, क्योंकि एक बाद का lookup नया डेटा लौटा सकता है।
- संवर्धन को उच्च-मात्रा संदेशों के लिए कई धीमे lookups चाहिए, और latency मायने रखती है। संदर्भ डेटा को enricher के पास replicate करने या उसे भेजने वाले पर धकेलने पर विचार करें।
- enricher बिज़नेस परिणाम (स्वीकृति, मूल्य निर्धारण) तय करने लगेगा। वह एक सर्विस में होना चाहिए, एकीकरण क़दम में नहीं।
- आप पाते हैं कि आप केवल downstream उसका अधिकांश फिर से हटाने के लिए समृद्ध कर रहे हैं। इसके बजाय प्राप्तकर्ता का अनुबंध ठीक करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| भेजने वाले सरल रहते हैं और केवल अपने डेटा के मालिक हैं | हर संदेश में latency और remote कॉल जोड़ता है |
| प्राप्तकर्ताओं को उन्हें चाहिए आकार में पूर्ण संदेश मिलते हैं | enricher हर उस संसाधन पर निर्भर है, और उससे टूट सकता है, जिससे वह परामर्श करता है |
| इवेंट पतले और उपभोक्ताओं के पार पुन: प्रयोज्य रहते हैं | देखा गया डेटा उस इवेंट से नया हो सकता है जिससे वह जुड़ा है |
| एक जगह जानती है कि संदर्भ डेटा कहाँ रहता है | caches बासीपन और memory चिंताएँ जोड़ते हैं |
| संवर्धन प्रति प्राप्तकर्ता पथ भिन्न हो सकता है | विफलताओं को सावधान प्रबंधन चाहिए: पुनःप्रयास, park, या आंशिक रूप से आगे भेजना |

केंद्रीय तनाव पतले संदेशों और कालिक सटीकता के बीच है। किनारे पर समृद्ध करना इवेंट को छोटा और हर भेजने वाले को downstream ज़रूरतों से अनजान रखता है, जो विकास-क्षमता के लिए एक बड़ी जीत है। लेकिन enricher इवेंट होने के बाद चीज़ें देखता है, इसलिए वह ऐसा डेटा जोड़ सकता है जो इवेंट होने के समय सच नहीं था। शायद ही बदलने वाले संदर्भ डेटा (प्रोडक्ट आयाम, क्षेत्र कोड) के लिए वह जोखिम छोटा है और संवर्धन सही निर्णय है। बिज़नेस तथ्य परिभाषित करने वाले डेटा (क़ीमतें, पुष्ट पते) के लिए, भेजने वाले को उसे शामिल करना चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **तय करें कि डेटा लापता होने पर क्या होता है।** विफल करें और संदेश park करें, उसे एक flag के साथ आगे भेजें, या बाद में पुनःप्रयास करें। चुनाव प्रति फ़ील्ड करें; एक लापता फ़ोन नंबर सहनीय हो सकता है, एक लापता पता नहीं।
- **क्षणिक और स्थायी विफलताओं में अंतर करें।** timeouts एक पुनःप्रयास के हक़दार हैं; एक अज्ञात SKU अपने आप नहीं दिखेगा।
- **हर lookup को एक timeout से सीमित करें।** एक धीमे संसाधन को संदेश चैनल को बंधक नहीं रखना चाहिए। [टाइमआउट](../टाइमआउट/) देखें।
- **संदर्भ डेटा cache करें, transactional डेटा नहीं।** प्रोडक्ट attributes अच्छे से cache होते हैं; balances और inventory स्तर नहीं।
- **lookups को batch करें।** प्रति पंक्ति एक के बजाय एक कॉल में सभी SKUs लाएँ।
- **उत्पत्ति दर्ज करें।** एक `enrichedAt` timestamp, और उपयोग किए डेटा के versions, बाद की जाँचों को बहुत आसान बनाते हैं।
- **नक़लियों से टेस्ट करें।** enricher अपने संसाधनों को interfaces के रूप में लेता है, इसलिए टेस्ट बिना नेटवर्क के लापता ग्राहक, अज्ञात SKUs, और timeouts कवर कर सकते हैं।

## ज्ञात उपयोग

- अपाचे कैमल `enrich` और `pollEnrich` processors देता है जो दूसरे endpoint को कॉल करते हैं और परिणाम को एक एकत्रीकरण रणनीति से मिलाते हैं।
- स्प्रिंग इंटीग्रेशन header और payload enrichers देता है।
- अमेज़न EventBridge Pipes में एक वैकल्पिक संवर्धन क़दम शामिल है जो डिलीवरी से पहले एक Lambda फ़ंक्शन, Step Functions workflow, API destination, या API Gateway को कॉल करता है।
- लॉग और telemetry pipelines (GeoIP जैसे Logstash फ़िल्टर, या OpenTelemetry Collector processors) उड़ान में रिकॉर्ड में host, क्षेत्र, और स्थान फ़ील्ड जोड़ती हैं।
- [Geocoding](https://en.wikipedia.org/wiki/Geocoding) सर्विस एक आम संवर्धन क़दम हैं, routing या एनालिटिक्स से पहले पता रिकॉर्ड में निर्देशांक जोड़ते हुए।

## संबंधित पैटर्न

- [कंटेंट फ़िल्टर](../कंटेंट-फ़िल्टर/): उलटा ऑपरेशन, वह डेटा हटाना जिसकी एक प्राप्तकर्ता को ज़रूरत नहीं।
- [क्लेम चेक](../क्लेम-चेक/): डेटा को संदेश से बाहर संग्रहीत करता है और बाद में उसे वापस समृद्ध करता है।
- [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/): सामान्य रूपांतरण पैटर्न; एक enricher बाहरी डेटा वाला एक translator है।
- [इवेंट-कैरिड स्टेट ट्रांसफ़र](../इवेंट-कैरिड-स्टेट-ट्रांसफ़र/): सोर्स पर डेटा को इवेंट में रखने का विकल्प।
- [नॉर्मलाइज़र](../नॉर्मलाइज़र/): फ़ॉर्मेट बदलता है, अक्सर संवर्धन से पहले ताकि enricher एक आकार देखे।
- [स्कैटर-गैदर](../स्कैटर-गैदर/): कई संसाधनों तक फैलता है और उत्तर मिलाता है, एक तकनीक जो एक enricher आंतरिक रूप से उपयोग कर सकता है।
- [एनवेलप रैपर](../एनवेलप-रैपर/): payload के अंदर बिज़नेस डेटा के बजाय उसके चारों ओर infrastructure metadata जोड़ता है।
- [कैश-असाइड](../कैश-असाइड/): संवर्धन lookups को तेज़ रखने का सामान्य तरीक़ा।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। Content Enricher की मूल कैटलॉग प्रविष्टि। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Content Enricher”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DataEnricher.html>
- Apache Camel दस्तावेज़ीकरण, “Content Enricher”। <https://camel.apache.org/components/latest/eips/content-enricher.html>
- Apache Camel दस्तावेज़ीकरण, “Enrich”। <https://camel.apache.org/components/latest/eips/enrich-eip.html>
- Spring Integration संदर्भ, “Content Enricher”। <https://docs.spring.io/spring-integration/reference/content-enrichment.html>
- Martin Fowler, “What do you mean by 'Event-Driven'?”, martinfowler.com, 2017। event notification की तुलना event-carried state transfer से करता है। <https://martinfowler.com/articles/201701-event-driven.html>
- Microsoft, “Claim-Check pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/claim-check>
- Wikipedia, “Enterprise Integration Patterns”। <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
