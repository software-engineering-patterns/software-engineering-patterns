---
title: कैशिंग का अभाव
slug: कैशिंग-का-अभाव
category: anti-patterns
kind: anti-pattern
summary: उसी शायद ही बदलने वाले data को हर अनुरोध पर उसके स्रोत से fetch करना, जहाँ इसका उपयोग होता है उसके क़रीब एक प्रति रखने के बजाय।
aliases:
  - नो कैशिंग
  - कैशिंग का अभाव
  - लापता कैश
  - हमेशा स्रोत पर जाएँ
  - No Caching
  - Missing Cache
  - Always Go to the Source
tags:
  - performance
  - caching
  - cloud
  - scalability
related:
  - कैश-असाइड
  - रीड-थ्रू-कैश
  - राइट-थ्रू-कैश
  - मेमोइज़ेशन
  - रिक्वेस्ट-कोअलेसिंग
  - बिज़ी-डेटाबेस
  - कंडीशनल-रिक्वेस्ट
  - स्टैटिक-कंटेंट-होस्टिंग
---
# कैशिंग का अभाव

## सारांश

No Caching वह है जो तब होता है जब एक application एक database, एक दूरस्थ सर्विस, या एक disk से वही data बार-बार प्राप्त करता है, भले ही data शायद ही कभी बदलता है और application एक प्रति रख सकता था। हर अनुरोध round trip की पूरी लागत चुकाता है, और data store ऐसा भार सोखता है जो कुछ नया नहीं जोड़ता। सुधार आमतौर पर एक समझदार समाप्ति के साथ एक [cache](https://en.wikipedia.org/wiki/Cache_(computing)) है, लेकिन anti-pattern अपने नाम का हक़दार है क्योंकि यह इतना सामान्य और चूकने में इतना आसान है: कोड सही है, queries अलगाव में तेज़ हैं, और समस्या केवल समग्र रूप से दिखती है।

## अन्य नाम

Microsoft का Azure प्रदर्शन antipatterns catalog इसे No Caching कहता है। code review में आप सुनेंगे “हम हर page load पर database से टकराते हैं” या “हम हर line item के लिए pricing सर्विस को call करते हैं”।

## लक्षण

- **वही query database के आँकड़ों पर हावी है।** एक या दो parameterized queries executions का एक बड़ा हिस्सा हैं, लगभग हमेशा समान परिणाम लौटाते हुए।
- **एक निर्भरता को read traffic अनुरोध traffic को एक-से-एक track करता है।** page views दोगुने करें और product सर्विस का भार दोगुना होता है, भले ही catalog दिन में एक बार बदलता है।
- **latency तल जो कभी नहीं सुधरते।** हर अनुरोध उस data को fetch करने के लिए कम से कम एक network round trip की लागत ले जाता है जिसे सर्विस ने एक सेकंड पहले देखा।
- **एक third party से throttling या कोटा त्रुटियाँ।** एक rate-limited API (विनिमय दरें, geocoding, feature flags) को calls भार में अपनी सीमाओं से टकराती हैं।
- **लागतें आश्चर्यजनक स्थानों पर traffic के साथ बढ़ती हैं।** प्रति-अनुरोध भुगतान databases और APIs आपको उसी record को हज़ारों बार पढ़ने के लिए bill करते हैं।
- **spiky निर्भरताएँ आपको गिरा देती हैं।** जब स्रोत धीमा है, हर अनुरोध धीमा है, क्योंकि fallback के लिए कोई स्थानीय प्रति नहीं।

## कारण

- **पहले शुद्धता, फिर कुछ नहीं।** पहला संस्करण ताज़ा data fetch करता है क्योंकि यह स्पष्ट रूप से सही है। caching बाद के लिए योजनाबद्ध है और कभी नहीं होती।
- **बासी data का डर।** टीमें caching से बचती हैं क्योंकि invalidation कठिन है, Phil Karlton से जुड़ा मज़ाक़ जिसे Martin Fowler दर्ज करते हैं: “Computer Science में केवल दो कठिन चीज़ें हैं: cache invalidation और चीज़ों का नामकरण।” परिणाम कोई cache नहीं है, उस data के लिए भी जो सुरक्षित रूप से मिनटों पुराना हो सकता है।
- **छिपी पुनरावृत्ति।** call graph में गहरा एक helper tax नियम load करता है; इसे प्रति line item एक बार call किया जाता है, इसलिए एक 40-पंक्ति order उन्हें 40 बार load करता है।
- **stateless सर्विसें शाब्दिक रूप से ली गईं।** “हमारी सर्विसें stateless हैं” को “हमारी सर्विसें कोई data नहीं रख सकतीं” के रूप में पढ़ा जाता है, जबकि इसका मतलब केवल यह है कि उन्हें वह data नहीं रखना चाहिए जिसे फिर से नहीं बनाया जा सकता।
- **लापता HTTP caching headers।** responses में `Cache-Control` या `ETag` जैसे validators नहीं होते, इसलिए browsers, proxies, और content delivery networks मदद नहीं कर सकते।

## परिणाम

- **data store पर बर्बाद क्षमता।** database या upstream सर्विस अपना अधिकांश प्रयास उन प्रश्नों के उत्तर देने में खर्च करती है जिनका उत्तर यह पहले ही दे चुकी है। यह एक [बिज़ी डेटाबेस](../बिज़ी-डेटाबेस/) का एक बार-बार कारण है।
- **users के लिए उच्च latency।** हर अनुरोध उस data के लिए सबसे धीमे hop पर प्रतीक्षा करता है जिसे memory से microseconds में पढ़ा जा सकता था।
- **ख़राब scalability।** application instances जोड़ना बाधा को साझा store पर ले जाता है, जो अक्सर scale करने में सबसे कठिन घटक है।
- **कम लचीलापन।** एक स्थानीय प्रति के बिना, स्रोत का एक छोटा outage हर उस feature का outage बन जाता है जो इससे पढ़ता है।
- **उच्च लागत।** workload की ज़रूरत से अधिक database क्षमता, अधिक API कोटा, और अधिक egress bandwidth।

## उदाहरण

एक storefront product pages render करता है। हर page product, ग्राहक की currency में इसकी कीमत, और shipping विकल्पों की एक सूची दिखाता है। कोड साफ़ और सही है, और यह हर बार स्रोत से सब कुछ fetch करता है।

```typescript
interface Product {
  sku: string;
  name: string;
  description: string;
  basePriceCents: number;
}

interface ProductPage {
  product: Product;
  displayPrice: string;
  shippingOptions: string[];
}

declare const catalogDb: { findProduct(sku: string): Promise<Product | undefined> };
declare const fxService: { rate(from: string, to: string): Promise<number> };
declare const shippingDb: { optionsForCountry(country: string): Promise<string[]> };

export async function renderProductPage(sku: string, currency: string, country: string): Promise<ProductPage> {
  const product = await catalogDb.findProduct(sku);          // changes a few times a day
  if (!product) throw new Error(`Unknown SKU ${sku}`);
  const rate = await fxService.rate("USD", currency);         // third-party API, changes hourly, rate-limited
  const shippingOptions = await shippingDb.optionsForCountry(country); // changes a few times a year
  const displayPrice = new Intl.NumberFormat("en-US", { style: "currency", currency })
    .format((product.basePriceCents * rate) / 100);
  return { product, displayPrice, shippingOptions };
}
```

एक promotion के दौरान, प्रति सेकंड 5,000 page views प्रति सेकंड 15,000 data store reads में बदल जाते हैं। विनिमय-दर provider प्रति मिनट 100 calls की अनुमति देता है; सर्विस पहले सेकंड में इसे पार करती है और हर page को विफल करने लगती है। shipping table, जो आख़िरी बार मार्च में बदली, प्रति सेकंड 5,000 बार पढ़ी जाती है।

## रीफ़ैक्टर किया गया समाधान

data के हर टुकड़े को इस अनुसार cache करें कि यह कितनी बार बदलता है और यह कितना बासी हो सकता है। सामान्य pattern [कैश-असाइड](../कैश-असाइड/) है: cache में देखें, और एक miss पर, स्रोत से load करें और परिणाम को एक time to live (TTL) के साथ संग्रहीत करें। नीचे का cache उसी key के लिए समवर्ती misses को भी मिलाता है, इसलिए एक लोकप्रिय प्रविष्टि जो समाप्त होती है स्रोत को समान अनुरोधों का एक विस्फोट नहीं भेजती, और यह TTLs में थोड़ा यादृच्छिक jitter जोड़ता है ताकि एक साथ load हुई प्रविष्टियाँ एक साथ समाप्त न हों।

```typescript
interface Entry<V> {
  value: V;
  expiresAt: number;
}

export class TtlCache<V> {
  private readonly entries = new Map<string, Entry<V>>();
  private readonly inFlight = new Map<string, Promise<V>>();

  constructor(
    private readonly maxEntries: number,
    private readonly now: () => number = Date.now,
  ) {}

  async getOrLoad(key: string, ttlMs: number, load: () => Promise<V>): Promise<V> {
    const hit = this.entries.get(key);
    if (hit && hit.expiresAt > this.now()) {
      // Refresh recency for least-recently-used eviction.
      this.entries.delete(key);
      this.entries.set(key, hit);
      return hit.value;
    }
    const pending = this.inFlight.get(key);
    if (pending) return pending; // coalesce concurrent misses

    const promise = load()
      .then((value) => {
        const jitter = ttlMs * 0.1 * Math.random();
        this.entries.set(key, { value, expiresAt: this.now() + ttlMs - jitter });
        this.evictIfNeeded();
        return value;
      })
      .finally(() => this.inFlight.delete(key));
    this.inFlight.set(key, promise);
    return promise;
  }

  invalidate(key: string): void {
    this.entries.delete(key);
  }

  private evictIfNeeded(): void {
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }
}
```

page renderer अब प्रति data type एक TTL चुनता है, और यह “नहीं मिला” परिणामों को संक्षेप में cache करता है ताकि अस्तित्वहीन SKUs के लिए अनुरोध cache को bypass न कर सकें।

```typescript
const products = new TtlCache<Product | null>(50_000);
const fxRates = new TtlCache<number>(500);
const shipping = new TtlCache<string[]>(300);

export async function renderProductPage(sku: string, currency: string, country: string): Promise<ProductPage> {
  const [product, rate, shippingOptions] = await Promise.all([
    products.getOrLoad(`product:${sku}`, 5 * 60_000, async () => (await catalogDb.findProduct(sku)) ?? null),
    fxRates.getOrLoad(`fx:USD:${currency}`, 15 * 60_000, () => fxService.rate("USD", currency)),
    shipping.getOrLoad(`shipping:${country}`, 60 * 60_000, () => shippingDb.optionsForCountry(country)),
  ]);
  if (!product) throw new Error(`Unknown SKU ${sku}`);
  const displayPrice = new Intl.NumberFormat("en-US", { style: "currency", currency })
    .format((product.basePriceCents * rate) / 100);
  return { product, displayPrice, shippingOptions };
}

// When the catalog team edits a product, the admin service publishes an event.
export function onProductUpdated(sku: string): void {
  products.invalidate(`product:${sku}`);
}
```

products पर पाँच-मिनट के TTL के साथ, catalog database प्रति page view एक के बजाय हर पाँच मिनट में प्रति instance प्रति SKU अधिकतम एक read देखता है। विनिमय दरें प्रति instance प्रति currency एक घंटे में लगभग चार बार fetch होती हैं, provider की सीमा से काफ़ी नीचे। सुधार संयोजित भी होता है: वही responses `Cache-Control: public, max-age=60` ले जा सकते हैं ताकि एक content delivery network आपकी सर्विस तक पहुँचने से पहले traffic का अधिकांश सोख ले।

क्या और कैसे cache करें चुनना:

- **data की बदलाव दर और बासीपन सहनशीलता से शुरू करें।** संदर्भ data (देश, tax tables, feature flags) मिनट या घंटे सहन करता है। कीमतें सेकंड सहन कर सकती हैं। एक checkout पथ पर inventory गिनती कोई नहीं सहन कर सकती।
- **सही परत चुनें।** एक in-process cache सबसे तेज़ है लेकिन प्रति instance डुप्लिकेट और restart पर खो जाता है। एक साझा distributed cache सभी instances की संगत रूप से सेवा करता है लेकिन एक network hop जोड़ता है। कई सिस्टम दोनों का उपयोग करते हैं, एक लंबे साझा वाले के सामने एक छोटे स्थानीय TTL के साथ।
- **cache को सीमित करें।** एक असीमित `Map` अच्छे इरादों वाला एक memory leak है। एक अधिकतम आकार और एक eviction नीति set करें।
- **cache के बंद होने की योजना बनाएँ।** इसे एक optimization मानें: cache त्रुटियों पर, स्रोत पर fallback करें, एक timeout और सीमित concurrency द्वारा संरक्षित।
- **stampedes पर नज़र रखें।** समवर्ती loads को मिलाना ([रिक्वेस्ट कोअलेसिंग](../रिक्वेस्ट-कोअलेसिंग/) देखें) और jittered समाप्ति एक लोकप्रिय key की समाप्ति को स्रोत में बाढ़ लाने से रोकते हैं।
- **hit दर मापें।** 20 प्रतिशत hit दर वाला एक cache थोड़े लाभ के लिए memory और जटिलता की लागत ले रहा है; keys या TTL tune करें, या इसे हटा दें।
- **किनारे पर HTTP अर्थविज्ञान का उपयोग करें।** `Cache-Control`, `ETag`, और [कंडीशनल रिक्वेस्ट](../कंडीशनल-रिक्वेस्ट/) handling browsers और proxies को आपके लिए cache करने देते हैं, जैसा RFC 9111 में वर्णित है।

## कब उपयोग करें

cache छोड़ना कई स्थितियों में सही चुनाव है:

- **शुद्धता के लिए डेटा को ताज़ा पढ़ना होगा।** एक स्थानांतरण के दौरान खाता शेष, आरक्षण के क्षण में इन्वेंटरी, या एक अनुमति रद्द होने के बाद प्राधिकरण निर्णय।
- **हर आइटम एक बार पढ़ा जाता है।** बैच जॉब जो एक डेटासेट से स्ट्रीम करते हैं, या बिना पुनरावृत्ति के अद्वितीय प्रति-उपयोगकर्ता क्वेरी, एक कैश से कुछ नहीं पाते।
- **स्रोत पहले से तेज़ और क़रीब है।** एक इन-प्रोसेस डेटा संरचना या एक स्थानीय एम्बेडेड डेटाबेस से पढ़ना बचाने के लिए थोड़ा छोड़ता है।
- **कम ट्रैफ़िक।** अगर एक क्वेरी प्रति मिनट कुछ बार चलती है, तो एक कैश की परिचालन लागत लाभ से अधिक हो सकती है।
- **डेटा अत्यधिक संवेदनशील है।** रहस्यों या व्यक्तिगत डेटा को अधिक स्थानों पर कॉपी करना हमले की सतह बढ़ाता है; कभी-कभी हर बार संरक्षित स्रोत से पढ़ना सुरक्षित डिज़ाइन है।

## कब उपयोग न करें

- **जब वही data बदलने से कहीं अधिक बार पढ़ा जाता है।** catalogs, configuration, संदर्भ data, और rendered टुकड़े प्रमुख उम्मीदवार हैं।
- **जब एक निर्भरता की rate limits या प्रति-call लागतें हैं।** provider की शर्तों के भीतर third-party responses को cache करें।
- **जब स्रोत scaling बाधा है।** caching अक्सर database भार कम करने का सबसे सस्ता तरीका है।
- **जब आपको छोटे स्रोत outages के प्रति लचीलापन चाहिए।** एक cache थोड़ा बासी data serve कर सकता है जबकि स्रोत ठीक होता है, [ग्रेसफ़ुल डिग्रेडेशन](../ग्रेसफ़ुल-डिग्रेडेशन/) का एक रूप।

## संबंधित पैटर्न

- [कैश-असाइड](../कैश-असाइड/): सबसे सामान्य सुधार; application loading और समाप्ति का प्रबंधन करता है।
- [रीड-थ्रू कैश](../रीड-थ्रू-कैश/) और [राइट-थ्रू कैश](../राइट-थ्रू-कैश/): रूपांतर जहाँ cache परत स्वयं स्रोत से load करती है या उस पर लिखती है।
- [मेमोइज़ेशन](../मेमोइज़ेशन/): process में शुद्ध functions के परिणामों को cache करना, सुधार का सबसे छोटे पैमाने का रूप।
- [रिक्वेस्ट कोअलेसिंग](../रिक्वेस्ट-कोअलेसिंग/): समान समवर्ती अनुरोधों को मिलाता है, cache misses पर stampedes रोकता है।
- [बिज़ी डेटाबेस](../बिज़ी-डेटाबेस/): database के सामने कोई cache न होने का एक बार-बार परिणाम।
- [कंडीशनल रिक्वेस्ट](../कंडीशनल-रिक्वेस्ट/): HTTP validators जो clients को cached responses का सुरक्षित रूप से पुन: उपयोग करने देते हैं।
- [स्टैटिक कंटेंट होस्टिंग](../स्टैटिक-कंटेंट-होस्टिंग/): application के बजाय storage और एक content delivery network से न बदलने वाले assets serve करना।
- [सिमेंटिक कैशिंग](../सिमेंटिक-कैशिंग/): सटीक text के बजाय अर्थ द्वारा keyed बड़े भाषा model responses के लिए एक विशेष cache।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “No Caching antipattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/no-caching/>
- Microsoft, “Cache-Aside pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside>
- Microsoft, “Caching guidance”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching>
- Amazon Builders' Library, “Caching challenges and strategies”। <https://aws.amazon.com/builders-library/caching-challenges-and-strategies/>
- R. Fielding, M. Nottingham, और J. Reschke (संपादक), “HTTP Caching”, RFC 9111, IETF, 2022। <https://www.rfc-editor.org/rfc/rfc9111>
- Martin Fowler, “TwoHardThings”, martinfowler.com। <https://martinfowler.com/bliki/TwoHardThings.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। व्युत्पन्न data, caches, और उनके संगति समझौतों पर चर्चा करता है।
- Wikipedia, “Cache (computing)”। <https://en.wikipedia.org/wiki/Cache_(computing)>
- Wikipedia, “Cache stampede”। <https://en.wikipedia.org/wiki/Cache_stampede>
