---
title: कैश-असाइड
slug: कैश-असाइड
category: cloud
kind: pattern
summary: application को पहले एक cache जाँचने दें, एक miss पर डेटा भंडार से load करके परिणाम cache में रखने दें, और अंतर्निहित डेटा बदलने पर cached प्रविष्टियाँ अमान्य करने दें।
aliases:
  - कैश-असाइड
  - बगल का कैश
  - आलसी लोडिंग कैश
  - Cache-Aside
  - Lazy loading cache
  - Look-aside cache
tags:
  - caching
  - performance
  - data
  - scalability
related:
  - रीड-थ्रू-कैश
  - राइट-थ्रू-कैश
  - राइट-बिहाइंड-कैश
  - मटीरियलाइज़्ड-व्यू
  - रिक्वेस्ट-कोअलेसिंग
  - कैशिंग-का-अभाव
  - लेज़ी-लोड
  - बिज़ी-डेटाबेस
---
# कैश-असाइड

## सारांश

कैश-असाइड में, application caching लॉजिक का मालिक है। पढ़ने के लिए, यह cache में देखता है; एक hit पर यह cached मान उपयोग करता है, और एक miss पर यह डेटा भंडार पढ़ता है, मान को cache में लिखता है, और उसे लौटाता है। लिखने के लिए, यह डेटा भंडार अपडेट करता है और फिर cached प्रविष्टि हटाता (या अपडेट करता) है। cache कभी स्वयं डेटाबेस से बात नहीं करता; यह डेटा पथ के बगल में बैठता है, जहाँ से नाम आता है।

## अन्य नाम

आलसी लोडिंग cache (lazy loading cache, AWS द्वारा इस रणनीति के लिए उपयोग शब्द), बगल में देखने वाला cache (look-aside cache), माँग-भरित cache (demand-filled cache)। आलसी-लोडिंग नाम caching को संदर्भित करता है, object-loading पैटर्न [लेज़ी लोड](../लेज़ी-लोड/) को नहीं, हालाँकि विचार संबंधित है।

## उद्देश्य

बार-बार पढ़े जाने वाले डेटा को एक तेज़ cache में रखकर read प्रदर्शन सुधारें और एक डेटा भंडार पर भार घटाएँ, माँग पर load करते हुए, application के यह नियंत्रित करते हुए कि क्या cache होता है, कितनी देर के लिए, और कब अमान्य होता है।

## समस्या

एक online दुकान का product पेज एक relational डेटाबेस से product का नाम, विवरण, क़ीमत, images, और गुण पढ़ता है। हर पेज view joins के साथ तीन queries चलाता है। सामान्य ट्रैफ़िक पर डेटाबेस सामना करता है। एक छुट्टी की sale के दौरान, ट्रैफ़िक तिगुना होता है, और वही कुछ सौ लोकप्रिय products प्रति सेकंड हज़ारों बार पढ़े जाते हैं। डेटाबेस CPU 95 प्रतिशत तक चढ़ता है, checkout queries (जिन्हें भी डेटाबेस चाहिए) time out होने लगती हैं, और टीम भारी ख़र्च पर डेटाबेस को ऊर्ध्वाधर रूप से scale करती है, ऐसे डेटा के लिए जो दिन में कुछ बार बदलता है।

डेटा read-भारी है, शायद ही बदलता है, और हर आगंतुक के लिए एक जैसा है। हर request पर उसे रिकॉर्ड के सिस्टम से पढ़ना अपने सबसे सादे रूप में [बिज़ी डेटाबेस](../बिज़ी-डेटाबेस/) समस्या है। [Redis](https://en.wikipedia.org/wiki/Redis) या [Memcached](https://en.wikipedia.org/wiki/Memcached) जैसा एक in-memory भंडार इन reads का एक मिलीसेकंड से कम में उत्तर दे सकता है, लेकिन वह नहीं जानता कि product डेटाबेस से कैसे query करें, और टीम cache उत्पाद को अपने schema से जोड़ना नहीं चाहती।

## संदर्भ और प्रभावी कारक

- **reads हावी हैं।** कई डेटा समूह लिखे जाने से कहीं अधिक बार पढ़े जाते हैं।
- **डेटा भंडार bottleneck है।** यह धीमा है, scale करने में महँगा है, और महत्वपूर्ण writes के साथ साझा है।
- **ताज़गी आवश्यकताएँ भिन्न हैं।** product विवरण कुछ मिनट बासी हो सकते हैं; स्टॉक स्तर और खाता शेष अक्सर नहीं।
- **caches प्राधिकृत नहीं हैं।** cache nodes restart होते हैं, memory दबाव में प्रविष्टियाँ निकालते हैं, और अनुपलब्ध हो सकते हैं।
- **सब कुछ cache करने लायक़ नहीं।** अधिकांश डेटा शायद ही पढ़ा जाता है; cache को पहले से भरना memory बर्बाद करता है।
- **समवर्तिता races पैदा करती है।** reads और writes आपस में गुँथते हैं, और ऑपरेशनों का एक लापरवाह क्रम cache में बासी डेटा छोड़ता है।

## समाधान

caching लॉजिक को application में (या उसके द्वारा उपयोग की एक डेटा-पहुँच परत में) रखें, एक ऐसे cache के इर्द-गिर्द जिसे डेटा भंडार का कोई ज्ञान नहीं।

**Read पथ**

1. cache में key खोजें।
2. एक hit पर, cached मान लौटाएँ।
3. एक miss पर, डेटा भंडार से पढ़ें, मान को एक समाप्ति ([time to live](https://en.wikipedia.org/wiki/Time_to_live), या TTL) के साथ cache में रखें, और उसे लौटाएँ।

**Write पथ**

1. बदलाव डेटा भंडार में लिखें।
2. cached प्रविष्टि हटाएँ, ताकि अगला read ताज़ा मान load करे।

cached प्रविष्टि को अपडेट करने के बजाय हटाना सामान्य विकल्प है: एक हटाना idempotent और सस्ता है, और यह एक संभवतः समवर्ती, पुराने read से गणना किए मान को लिखने से बचता है।

प्रतिभागी हैं:

- **Application**: miss-पर-पढ़ो और write-पर-अमान्य करो लॉजिक लागू करता है।
- **Cache**: समाप्ति के साथ एक तेज़ key-value भंडार, जैसे Redis या Memcached, जो डेटा भंडार के बारे में कुछ नहीं जानता।
- **डेटा भंडार**: रिकॉर्ड का सिस्टम।

कैश-असाइड कई caching रणनीतियों में से एक है, और अंतर इस बारे में हैं कि loading और writing कौन करता है। एक [रीड-थ्रू कैश](../रीड-थ्रू-कैश/) में, cache स्वयं एक कॉन्फ़िगर loader के ज़रिए डेटा भंडार से लापता प्रविष्टियाँ load करता है, इसलिए application केवल cache से बात करता है। एक [राइट-थ्रू कैश](../राइट-थ्रू-कैश/) में, writes cache से होकर जाते हैं, जो synchronously भंडार में लिखता है। एक [राइट-बिहाइंड कैश](../राइट-बिहाइंड-कैश/) में, cache बाद में asynchronously भंडार में लिखता है। कैश-असाइड को cache से get, set, और delete से अधिक कुछ नहीं चाहिए, यही कारण है कि यह किसी भी cache उत्पाद के साथ काम करता है और सबसे सामान्य विकल्प है। एक [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/) फिर अलग है: यह एक पूर्व-गणित, टिकाऊ प्रक्षेपण है, माँग पर load की एक क्षणिक कॉपी नहीं।

## संरचना

```mermaid
sequenceDiagram
    participant A as Application
    participant C as Cache
    participant D as Data store
    A->>C: GET product:v2:SKU-1042
    C-->>A: miss
    A->>D: SELECT product SKU-1042
    D-->>A: row
    A->>C: SET product:v2:SKU-1042 (TTL 10 min)
    Note over A,D: Later, a price change
    A->>D: UPDATE price for SKU-1042
    A->>C: DELETE product:v2:SKU-1042
```

पहला read miss करता है और cache भरता है; बाद के reads तब तक hit करते हैं जब तक प्रविष्टि समाप्त या हटाई न जाए। एक क़ीमत बदलाव पहले डेटाबेस अपडेट करता है, फिर प्रविष्टि हटाता है, इसलिए अगला read उसे नई क़ीमत के साथ फिर भरता है। TTL सुरक्षा जाल है: अगर एक अमान्यकरण खो जाता है, तो बासीपन TTL से सीमित है।

## उदाहरण

नीचे का catalog एक डेटाबेस और एक cache को एक छोटे interface के पीछे लपेटता है (इसे अपने Redis या Memcached client के अनुसार ढालें)। यह वे विवरण जोड़ता है जो production में कैश-असाइड को काम कराते हैं: एक versioned key ताकि एक schema बदलाव पुराने आकार न पढ़े, TTL jitter ताकि प्रविष्टियाँ सब एक साथ समाप्त न हों, मौजूद न होने वाले products के लिए नकारात्मक caching, cache बंद होने पर डेटाबेस पर fallback, और एक प्रक्रिया के भीतर समवर्ती misses का विलय।

```typescript
// product-catalog.ts
export interface Product {
  sku: string;
  name: string;
  description: string;
  priceCents: number;
  currency: string;
  imageUrls: string[];
}

export interface CacheClient {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface ProductDatabase {
  findBySku(sku: string): Promise<Product | null>;
  updatePrice(sku: string, priceCents: number): Promise<void>;
}

interface CacheEntry {
  product: Product | null; // null records "does not exist"
}

export interface CatalogOptions {
  ttlSeconds: number;
  negativeTtlSeconds: number;
  keyVersion: string;
}

const withJitter = (seconds: number) => Math.round(seconds * (0.9 + Math.random() * 0.2));

export class ProductCatalog {
  private readonly inFlight = new Map<string, Promise<Product | null>>();

  constructor(
    private readonly db: ProductDatabase,
    private readonly cache: CacheClient,
    private readonly options: CatalogOptions = { ttlSeconds: 600, negativeTtlSeconds: 30, keyVersion: "v2" },
  ) {}

  async getProduct(sku: string): Promise<Product | null> {
    const key = this.key(sku);
    const cached = await this.readCache(key);
    if (cached !== undefined) return cached;

    // Many requests for one hot key can miss at the same moment; load it once per process.
    const pending = this.inFlight.get(key);
    if (pending) return pending;
    const load = this.loadAndFill(sku, key).finally(() => this.inFlight.delete(key));
    this.inFlight.set(key, load);
    return load;
  }

  async updatePrice(sku: string, priceCents: number): Promise<void> {
    await this.db.updatePrice(sku, priceCents); // the database is the source of truth
    try {
      await this.cache.delete(this.key(sku)); // invalidate; the next read reloads
    } catch (error) {
      console.error(`Cache invalidation failed for ${sku}; stale for up to ${this.options.ttlSeconds}s`, error);
    }
  }

  private key(sku: string): string {
    return `product:${this.options.keyVersion}:${sku}`;
  }

  private async readCache(key: string): Promise<Product | null | undefined> {
    try {
      const raw = await this.cache.get(key);
      return raw === null ? undefined : (JSON.parse(raw) as CacheEntry).product;
    } catch (error) {
      console.warn(`Cache read failed for ${key}; using the database`, error);
      return undefined;
    }
  }

  private async loadAndFill(sku: string, key: string): Promise<Product | null> {
    const product = await this.db.findBySku(sku);
    const ttl = product ? withJitter(this.options.ttlSeconds) : this.options.negativeTtlSeconds;
    const entry: CacheEntry = { product };
    try {
      await this.cache.set(key, JSON.stringify(entry), ttl);
    } catch (error) {
      console.warn(`Cache fill failed for ${key}`, error); // still return the data
    }
    return product;
  }
}
```

इसका उपयोग किसी भी repository जैसा दिखता है। callers नहीं जानते कि एक मान cache से आया या नहीं।

```typescript
// product-page.ts
import { ProductCatalog, type CacheClient, type ProductDatabase } from "./product-catalog.js";

declare const productDb: ProductDatabase; // your SQL access layer
declare const redisCache: CacheClient;    // a thin adapter over your Redis client

const catalog = new ProductCatalog(productDb, redisCache);

export async function handleProductPage(sku: string): Promise<Response> {
  const product = await catalog.getProduct(sku);
  if (!product) return new Response("Not found", { status: 404 });
  return Response.json(product, { headers: { "cache-control": "public, max-age=60" } });
}

export async function handlePriceChange(sku: string, priceCents: number): Promise<void> {
  await catalog.updatePrice(sku, priceCents);
}
```

स्टॉक स्तर जानबूझकर `Product` में नहीं हैं। वे हर ऑर्डर के साथ बदलते हैं और checkout पर सटीक होने चाहिए, इसलिए वे सीधे इन्वेंटरी सर्विस से पढ़े जाते हैं। यह तय करना कि क्या cache *नहीं* करना है डिज़ाइन का आधा है।

## कब उपयोग करें

- डेटा लिखे जाने से कहीं अधिक बार पढ़ा जाता है, और वही items बार-बार पढ़े जाते हैं।
- cache उत्पाद केवल get, set, और delete देता है, बिना अंतर्निहित read-through या write-through समर्थन के।
- पहुँच पैटर्न अप्रत्याशित है, इसलिए माँग पर loading सब कुछ पहले से load करने से बेहतर है।
- एक TTL से सीमित संक्षिप्त बासीपन बिज़नेस को स्वीकार्य है।
- आप चाहते हैं कि cache अनुपलब्ध होने पर सिस्टम काम करता रहे, धीरे।

## कब उपयोग न करें

- डेटा को हर read पर भंडार के साथ मज़बूती से सुसंगत होना चाहिए, जैसे शेष या checkout पर आरक्षित इन्वेंटरी।
- डेटा समूह startup पर पूरी तरह memory में load करने के लिए पर्याप्त छोटा और स्थैतिक है; एक सरल in-process कॉपी सरल है।
- writes reads जितने बार-बार हैं, इसलिए प्रविष्टियाँ फिर से उपयोग होने से पहले अमान्य होती हैं।
- cache एक session भंडार या ऐसे डेटा के लिए प्राथमिक भंडार के रूप में काम करता है जो कहीं और मौजूद नहीं; वह caching नहीं।
- आप चाहते हैं कि cache loading का मालिक हो ताकि हर application को समान व्यवहार मिले; एक [रीड-थ्रू कैश](../रीड-थ्रू-कैश/) उस लॉजिक को केंद्रीकृत करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| किसी भी key-value cache के साथ काम करता है; कोई cache-पक्ष एकीकरण नहीं | हर application पथ को लॉजिक सही ढंग से लागू करना होगा |
| केवल वास्तव में पढ़ा डेटा cache memory लेता है | एक item का हर पहला read, और अमान्यकरण के बाद हर read, एक धीमा miss है |
| cache विफल होने पर सिस्टम डेटाबेस गति तक घटता है | reads और writes के बीच races TTL तक बासी प्रविष्टियाँ छोड़ सकती हैं |
| application keys, TTLs, और serialization नियंत्रित करता है | गर्म-key समाप्ति समान डेटाबेस queries की एक भगदड़ पैदा कर सकती है |
| read-भारी डेटा के लिए डेटाबेस भार में बड़ी कमी | अमान्यकरण लॉजिक को हर write पथ तक पहुँचना होगा, batch jobs सहित |

केंद्रीय तनाव ताज़गी और भार के बीच है। लंबे TTLs और व्यापक caching डेटाबेस भार और latency काटते हैं, और वह खिड़की चौड़ी करते हैं जिसमें उपयोगकर्ता पुराना डेटा देखते हैं। अमान्यकरण खिड़की संकरी करता है, लेकिन केवल उन writes के लिए जो अमान्य करना याद रखने वाले कोड से गुज़रते हैं। हर प्रकार के डेटा के लिए बिज़नेस जो सह सकता है उससे TTLs सेट करें, हर नियंत्रित write पथ पर अमान्य करें, और जिन्हें आप नियंत्रित नहीं करते उनके लिए TTL को गारंटी मानें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **बासी-set race जानें।** एक पाठक miss करता है और पुरानी row पढ़ता है; एक लेखक row अपडेट करता है और key हटाता है; फिर पाठक पुराना मान cache में लिखता है। TTL इसे सीमित करता है। Facebook का memcache पेपर “leases” वर्णित करता है, tokens जो cache को ऐसे देर के sets अस्वीकार करने देते हैं, और वही तंत्र भगदड़ों को throttle करता है।
- **भगदड़ें रोकें।** जब एक गर्म key समाप्त होती है, तो कई requests एक साथ miss करते हैं। ऊपर की तरह प्रति प्रक्रिया misses का विलय करें, TTL jitter जोड़ें, और बहुत गर्म keys के लिए पृष्ठभूमि में जल्दी ताज़ा करने पर विचार करें। सामान्य तकनीक [रिक्वेस्ट कोअलेसिंग](../रिक्वेस्ट-कोअलेसिंग/) है; [cache stampede](https://en.wikipedia.org/wiki/Cache_stampede) भी देखें।
- **नकारात्मक परिणाम संक्षेप में cache करें।** इसके बिना, अनुपस्थित keys के लिए requests हमेशा डेटाबेस पर पड़ते हैं, जिसका हमलावर लाभ उठा सकते हैं।
- **अपनी keys version करें।** key में एक schema वर्ज़न शामिल करें ताकि cached आकार बदलने वाली एक तैनाती पुरानी प्रविष्टियाँ न पढ़े।
- **writes पर set के बजाय delete पसंद करें।** लेखक से नया मान set करना एक समवर्ती लेखक के ताज़ा मान को अधिलेखित करने का जोखिम उठाता है।
- **hit अनुपात देखें।** hits, misses, और fill त्रुटियाँ जारी करें। एक कम hit अनुपात का मतलब है कि आप एक ऐसे cache के लिए भुगतान कर रहे हैं जो थोड़ा करता है।
- **मापे बिना cache न करें।** उल्टी विफलता, [कैशिंग का अभाव](../कैशिंग-का-अभाव/), वास्तविक है, लेकिन ऐसा cache भी है जो कभी bottleneck न रहे डेटा के लिए latency और असंगति जोड़ता है।

## ज्ञात उपयोग

- फ़ेसबुक ने MySQL के सामने memcached को एक “demand-filled look-aside cache” के रूप में चलाया, डेटाबेस writes के बाद keys हटाते हुए, जैसा Nishtala और सहयोगियों ने NSDI 2013 में वर्णित किया।
- एडब्ल्यूएस Amazon ElastiCache के लिए इस रणनीति को lazy loading नाम से, write-through के साथ, दस्तावेज़ित करता है।
- एज़्योर Architecture Center इसे Azure Cache for Redis के लिए एक मानक पैटर्न के रूप में वर्णित करता है।
- स्प्रिंग Framework के caching annotations (`@Cacheable` और `@CacheEvict`) method कॉलों के इर्द-गिर्द कैश-असाइड को घोषणात्मक रूप से लागू करते हैं।

## संबंधित पैटर्न

- [रीड-थ्रू कैश](../रीड-थ्रू-कैश/): cache स्वयं लापता प्रविष्टियाँ load करता है, इसलिए application केवल cache से बात करता है।
- [राइट-थ्रू कैश](../राइट-थ्रू-कैश/): writes cache से होकर synchronously भंडार तक जाते हैं, write के समय cache ताज़ा रखते हुए।
- [राइट-बिहाइंड कैश](../राइट-बिहाइंड-कैश/): writes cache में buffer होते हैं और बाद में भंडार में flush होते हैं।
- [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/): एक क्षणिक, माँग पर कॉपी के बजाय एक टिकाऊ, पूर्व-गणित read model।
- [रिक्वेस्ट कोअलेसिंग](../रिक्वेस्ट-कोअलेसिंग/): समवर्ती समान requests का विलय करता है, एक miss पर भगदड़ों के विरुद्ध मुख्य बचाव।
- [लेज़ी लोड](../लेज़ी-लोड/): डेटा को केवल पहली ज़रूरत पर load करने का object-स्तर विचार।
- [कैशिंग का अभाव](../कैशिंग-का-अभाव/): वह anti-pattern जिसे कैश-असाइड सबसे अधिक ठीक करता है।
- [बिज़ी डेटाबेस](../बिज़ी-डेटाबेस/): वह लक्षण जो आमतौर पर एक cache जोड़ने को प्रेरित करता है।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Cache-Aside pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside>
- Microsoft, “Caching guidance”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching>
- Rajesh Nishtala और सहयोगी, “Scaling Memcache at Facebook”, 10th USENIX Symposium on Networked Systems Design and Implementation (NSDI 13), 2013। <https://www.usenix.org/conference/nsdi13/technical-sessions/presentation/nishtala>
- Amazon Web Services, “Caching strategies”, Amazon ElastiCache दस्तावेज़ीकरण। <https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017। <https://dataintensive.net/>
- Wikipedia, “Cache (computing)”। <https://en.wikipedia.org/wiki/Cache_(computing)>
- Wikipedia, “Cache stampede”। <https://en.wikipedia.org/wiki/Cache_stampede>
