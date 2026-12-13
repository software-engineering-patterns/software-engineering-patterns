---
title: रीड-थ्रू कैश
slug: रीड-थ्रू-कैश
category: data
kind: pattern
summary: एक डेटा भंडार के सामने एक cache रखें ताकि कॉलर केवल cache से पूछें, और cache स्वयं ग़ायब प्रविष्टियाँ भंडार से load करे।
aliases:
  - रीड-थ्रू कैश
  - लोडिंग कैश
  - स्व-भरने वाला कैश
  - Read-Through Cache
  - Loading cache
  - Self-populating cache
tags:
  - caching
  - performance
  - data-access
  - scalability
related:
  - कैश-असाइड
  - राइट-थ्रू-कैश
  - राइट-बिहाइंड-कैश
  - रिक्वेस्ट-कोअलेसिंग
  - लेज़ी-लोड
  - मटीरियलाइज़्ड-व्यू
  - कैशिंग-का-अभाव
  - बिज़ी-डेटाबेस
---
# रीड-थ्रू कैश

## सारांश

एक read-through cache आपके application और एक धीमे डेटा भंडार के बीच बैठता है, और स्वयं को भरने का काम उसका है। कॉलर cache से एक key माँगते हैं; एक hit पर उन्हें cached मान मिलता है, और एक miss पर cache आपके कॉन्फ़िगर किए एक loader को कॉल करता है, परिणाम संग्रहीत करता है, और उसे लौटाता है। application कोड उन reads के लिए कभी डेटाबेस से बात नहीं करता, इसलिए caching नीति हर कॉल स्थल पर दोहराए जाने के बजाय एक जगह रहती है।

## अन्य नाम

लोडिंग कैश (loading cache; Java दुनिया में Caffeine और Guava द्वारा उपयोग किया नाम), स्व-भरने वाला कैश (self-populating cache)। कुछ vendor दस्तावेज़ीकरण बस “read-through” को एक पैटर्न नाम के बजाय एक caching उत्पाद के गुण के रूप में कहता है।

## उद्देश्य

cached reads को सादे reads जैसा दिखाएँ। “cache जाँचें, miss पर load करें, परिणाम संग्रहीत करें” तर्क को application से बाहर और cache में ले जाएँ, ताकि यह एक बार लिखा जाए, हर जगह एक जैसा व्यवहार करे, और एक ही key के लिए समवर्ती loads को मिलाने जैसी सुरक्षाएँ जोड़ सके।

## समस्या

एक ऑनलाइन स्टोर के लिए एक product catalog सर्विस की कल्पना करें। हर product पृष्ठ, खोज परिणाम card, और cart पंक्ति को product विवरण चाहिए: नाम, मूल्य, images, stock badge। विवरण एक relational डेटाबेस में रहते हैं, और एक अकेला product lookup चार tables को join करता है और लगभग 15 ms लेता है। product पृष्ठ गर्म हैं: कुछ हज़ार products को अधिकांश traffic मिलता है, और एक flash sale एक अकेले item पर प्रति सेकंड 20,000 requests भेज सकता है।

टीम स्पष्ट तरीक़े से caching जोड़ती है। product controller में, कोई लिखता है “Redis में देखें, ग़ायब हो तो डेटाबेस से query करें, फिर Redis में रखें”। एक महीने बाद cart सर्विस को product विवरण चाहिए, इसलिए एक दूसरा डेवलपर वह block कॉपी करता है और key format थोड़ा बदलता है। recommendation widget को एक अलग [time to live](https://en.wikipedia.org/wiki/Time_to_live) (TTL) के साथ एक तीसरी प्रति मिलती है। अब एक ही product के लिए तीन key formats, तीन TTLs, और “product नहीं मिला” संभालने के तीन तरीक़े हैं। जब एक flash sale शुरू होता है, तो featured product की cache प्रविष्टि समाप्त हो जाती है, और 400 समवर्ती requests एक ही क्षण में miss करते हैं और सभी एक साथ 15 ms query चलाते हैं। डेटाबेस CPU उछलता है और sale पृष्ठ रुक जाता है।

यहाँ कुछ भी विदेशी नहीं। [cache](https://en.wikipedia.org/wiki/Cache_(computing)) तर्क बस कॉलरों में बिखरा था, और हर प्रति की अपनी कमियाँ थीं।

## संदर्भ और प्रभावी कारक

- **reads writes से बहुत अधिक हैं।** product विवरण, उपयोगकर्ता profiles, कॉन्फ़िगरेशन, और संदर्भ डेटा प्रति बदलाव हज़ारों बार पढ़े जाते हैं।
- **स्रोत cache से धीमा या महँगा है।** एक डेटाबेस query, एक दूरस्थ API कॉल, या एक गणना एक memory lookup से कहीं अधिक लागत रखती है।
- **caching नीति की संगति मायने रखती है।** key formats, TTLs, और ग़ायब डेटा का प्रबंधन इस पर निर्भर नहीं होना चाहिए कि किस डेवलपर ने कॉल स्थल लिखा।
- **समवर्ती misses ख़तरनाक हैं।** जब एक गर्म प्रविष्टि समाप्त होती है, तो कई कॉलर एक साथ miss कर सकते हैं और स्रोत पर भगदड़ मचा सकते हैं।
- **कुछ बासीपन स्वीकार्य है, सीमाओं के भीतर।** एक product नाम एक मिनट पुराना हो सकता है; एक खाता शेष आमतौर पर नहीं।
- **loader को key के एक फ़ंक्शन के रूप में व्यक्त करने योग्य होना चाहिए।** cache केवल वही load कर सकता है जिसकी गणना वह अकेले key से कर सके।

## समाधान

cache को एक loader दें: key से मान तक एक फ़ंक्शन जो जानता है कि system of record से कैसे लाना है। कॉलर केवल `cache.get(key)` कॉल करते हैं। cache अपना भंडारण जाँचता है; एक hit पर यह मान लौटाता है, और एक miss पर यह loader को आह्वान करता है, परिणाम को एक TTL के साथ संग्रहीत करता है, और उसे लौटाता है।

प्रतिभागी हैं:

- **Client**: application कोड जिसे key द्वारा एक मान चाहिए और केवल cache को कॉल करता है।
- **Read-through cache**: प्रविष्टियाँ रखता है, hits और misses तय करता है, TTL और आकार सीमाएँ लागू करता है, और loads का समन्वय करता है।
- **Loader**: वह फ़ंक्शन या object जो system of record से एक मान पढ़ता है। यह एक बार, cache बनाते समय, कॉन्फ़िगर होता है।
- **System of record**: वह डेटाबेस या सर्विस जो डेटा का स्वामी है।

दो परिष्कार एक भोले read-through cache को एक अच्छे में बदलते हैं। पहला, **load मिलाना**: अगर एक key के लिए एक load पहले से in flight है, तो बाद के कॉलर अपना शुरू करने के बजाय उसी promise की प्रतीक्षा करते हैं। वह cache के अंदर लागू [रिक्वेस्ट कोअलेसिंग](../रिक्वेस्ट-कोअलेसिंग/) है, और यह ऊपर की समस्या की भगदड़ हटाता है। दूसरा, **नकारात्मक caching**: जब स्रोत “नहीं मिला” रिपोर्ट करता है, तो उसे थोड़े समय के लिए याद रखें, ताकि ग़ैर-मौजूद product IDs की जाँच करता एक bot हर request को एक डेटाबेस query में न बदल सके।

[कैश-असाइड](../कैश-असाइड/) से अंतर इस बारे में है कि काम कौन करता है। cache-aside में, application cache जाँचता है, एक miss पर डेटाबेस से query करता है, और परिणाम वापस लिखता है। read-through में, application cache को एक बार एक loader सौंपता है और miss पथ फिर कभी नहीं देखता। डेटा प्रवाह वही है; ज़िम्मेदारी खिसकती है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Client
    participant RC as Read-through cache
    participant L as Loader
    participant DB as System of record
    C->>RC: get(productId)
    alt entry present and fresh
        RC-->>C: cached value
    else miss or expired
        RC->>L: load(productId)
        L->>DB: SELECT ... WHERE id = ?
        DB-->>L: row
        L-->>RC: value
        RC->>RC: store with TTL
        RC-->>C: value
    end
```

client कभी loader या डेटाबेस नहीं देखता। एक hit पर cache अकेले उत्तर देता है। एक miss पर यह loader को सौंपता है, जो वापस आता है उसे संग्रहीत करता है, और उत्तर देता है। अगर load अभी चल रहा हो तब एक दूसरा client उसी key के लिए पूछता है, तो cache loader को फिर से कॉल करने के बजाय उसे वही लंबित परिणाम सौंपता है।

## उदाहरण

यह TypeScript cache प्रविष्टियों को एक TTL के साथ memory में रखता है, भरने पर least recently used प्रविष्टि निष्कासित करता है, समवर्ती loads मिलाता है, “नहीं मिला” को थोड़े समय cache करता है, और writers को एक key सुरक्षित रूप से अमान्य करने देता है भले ही एक load in flight हो।

```typescript
export interface CacheLoader<K, V> {
  load(key: K): Promise<V | undefined>;
}

export interface ReadThroughOptions<K> {
  ttlMs: number;
  negativeTtlMs: number; // how long to remember "not found"
  maxEntries: number;
  keyOf: (key: K) => string;
  now?: () => number;
}

interface Entry<V> {
  value: V | undefined;
  expiresAt: number;
}

export class ReadThroughCache<K, V> {
  private readonly entries = new Map<string, Entry<V>>();
  private readonly inFlight = new Map<string, Promise<V | undefined>>();
  private readonly now: () => number;
  readonly stats = { hits: 0, misses: 0, loads: 0 };

  constructor(
    private readonly loader: CacheLoader<K, V>,
    private readonly options: ReadThroughOptions<K>,
  ) {
    this.now = options.now ?? Date.now;
  }

  async get(key: K): Promise<V | undefined> {
    const id = this.options.keyOf(key);
    const entry = this.entries.get(id);
    if (entry && entry.expiresAt > this.now()) {
      this.entries.delete(id); // move to the most recently used position
      this.entries.set(id, entry);
      this.stats.hits++;
      return entry.value;
    }

    this.stats.misses++;
    const pending = this.inFlight.get(id);
    if (pending) return pending;

    this.stats.loads++;
    const load: Promise<V | undefined> = this.loader
      .load(key)
      .then((value) => {
        // Skip the store if the key was invalidated while we were loading.
        if (this.inFlight.get(id) === load) this.store(id, value);
        return value;
      })
      .finally(() => {
        if (this.inFlight.get(id) === load) this.inFlight.delete(id);
      });
    this.inFlight.set(id, load);
    return load;
  }

  invalidate(key: K): void {
    const id = this.options.keyOf(key);
    this.entries.delete(id);
    this.inFlight.delete(id);
  }

  private store(id: string, value: V | undefined): void {
    const ttl = value === undefined ? this.options.negativeTtlMs : this.options.ttlMs;
    this.entries.delete(id);
    this.entries.set(id, { value, expiresAt: this.now() + ttl });
    while (this.entries.size > this.options.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }
}
```

loader एकमात्र कोड है जो SQL के बारे में जानता है। सर्विस में बाक़ी सब कुछ cache से पूछता है।

```typescript
interface Product {
  id: string;
  name: string;
  priceCents: number;
  inStock: boolean;
}

interface Db {
  queryOne<T>(sql: string, params: unknown[]): Promise<T | undefined>;
}

class ProductLoader implements CacheLoader<string, Product> {
  constructor(private readonly db: Db) {}

  load(productId: string): Promise<Product | undefined> {
    return this.db.queryOne<Product>(
      `SELECT p.id, p.name, pr.amount_cents AS "priceCents", s.on_hand > 0 AS "inStock"
         FROM products p
         JOIN prices pr ON pr.product_id = p.id AND pr.currency = 'USD'
         JOIN stock s ON s.product_id = p.id
        WHERE p.id = $1`,
      [productId],
    );
  }
}

export function createProductCache(db: Db) {
  return new ReadThroughCache<string, Product>(new ProductLoader(db), {
    ttlMs: 60_000,
    negativeTtlMs: 5_000,
    maxEntries: 50_000,
    keyOf: (id) => `product:v2:${id}`,
  });
}

// In a request handler:
export async function productPage(products: ReadThroughCache<string, Product>, id: string) {
  const product = await products.get(id);
  if (!product) return { status: 404 as const };
  return { status: 200 as const, body: product };
}
```

जब flash sale शुरू होता है और 400 requests एक ही product पर miss करते हैं, तो `stats.loads` 400 से नहीं, एक से बढ़ता है। key prefix `product:v2:` इसलिए मौजूद है ताकि `Product` आकार में एक बदलाव पुरानी, असंगत प्रविष्टियाँ पढ़ने के बजाय एक नए prefix के तहत roll out किया जा सके।

## कब उपयोग करें

- डेटा बदलने से कहीं अधिक बार पढ़ा जाता है, और एक सीमित मात्रा में बासीपन स्वीकार्य है।
- कई कॉल स्थल key द्वारा एक ही प्रकार का डेटा पढ़ते हैं, और आप उन सभी के लिए एक caching नीति चाहते हैं।
- गर्म keys समवर्ती requests के झोंके प्राप्त कर सकती हैं, इसलिए loads मिलाना स्रोत की रक्षा करता है।
- मान की गणना अकेले key से की जा सकती है: एक ID lookup, एक कॉन्फ़िगरेशन key, एक rendered खंड।
- आप एक caching library या उत्पाद उपयोग करते हैं जो loaders का मूल रूप से समर्थन करता है, इसलिए पैटर्न आपको लगभग कुछ नहीं लागत देता।

## कब उपयोग न करें

- डेटा हमेशा वर्तमान होना चाहिए, जैसे खाता शेष, आरक्षण के क्षण पर inventory गिनती, या निरसन के बाद अनुमति जाँचें।
- हर read अद्वितीय है (तदर्थ रिपोर्टें, एक-बार की queries), इसलिए hit दर लगभग शून्य होगी।
- loading को ऐसा संदर्भ चाहिए जो key नहीं ले जाती, जैसे कॉलर की अनुमतियाँ या एक request-विशिष्ट filter। उस संदर्भ को key में रखें या स्पष्ट [कैश-असाइड](../कैश-असाइड/) तर्क उपयोग करें।
- स्रोत पहले से पर्याप्त तेज़ है। एक cache जोड़ना एक प्रदर्शन जीत के बिना एक संगति समस्या जोड़ता है।
- आपको cache में writes तुरंत प्रतिबिंबित चाहिए। इसे [राइट-थ्रू कैश](../राइट-थ्रू-कैश/) या write पर अमान्यकरण के साथ जोड़ें, या cache न करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर कॉल स्थल पर प्रतियों के बजाय एक जगह एक caching नीति | TTL समाप्त होने या किसी के अमान्य करने तक reads बासी डेटा लौटा सकते हैं |
| कॉलर सरल रहते हैं: `get(key)` और कुछ नहीं | हर key के लिए पहला request अभी भी पूरी load लागत चुकाता है |
| load मिलाने और नकारात्मक caching के लिए स्वाभाविक घर | loader त्रुटियाँ cache के ज़रिए सामने आती हैं, जो विफलताओं को कम स्पष्ट बनाता है |
| backing भंडार बदलना या metrics जोड़ना आसान | cache को स्रोत तक पहुँचने में सक्षम होना चाहिए, उसे data access कोड से जोड़ते हुए |
| in-process और दूरस्थ caches दोनों के साथ अच्छा काम करता है | एक deploy या restart के बाद एक ठंडा cache स्रोत को loads का एक झोंका भेजता है |

केंद्रीय तनाव ताज़गी बनाम भार है। एक लंबा TTL स्रोत को शांत और hit दर ऊँची रखता है, और पुराना डेटा परोसता है। एक छोटा TTL डेटा को ताज़ा रखता है, और डेटाबेस को अधिक misses भेजता है। हर प्रकार के डेटा के लिए TTL इस आधार पर चुनें कि वह कितना बासी हो सकता है, एक वैश्विक डिफ़ॉल्ट से नहीं, और उस डेटा के लिए जिसे उपयोगकर्ता बदलते हैं और तुरंत देखने की अपेक्षा करते हैं read-through को स्पष्ट अमान्यकरण (या एक write-through पथ) के साथ जोड़ें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **loads मिलाएँ।** इसके बिना, एक read-through cache में भोले cache-aside जैसी ही [cache stampede](https://en.wikipedia.org/wiki/Cache_stampede) समस्या है। दूरस्थ caches प्रति प्रक्रिया मिला सकते हैं; cross-process सुरक्षा के लिए, एक छोटा lock या “stale while revalidate” व्यवहार जोड़ें।
- **तय करें कि loader विफल होने पर क्या करना है।** आमतौर पर आपको त्रुटि cache नहीं करनी चाहिए। कुछ सिस्टम स्रोत बंद होने पर समाप्त प्रविष्टि को एक [फ़ॉलबैक](../फ़ॉलबैक/) के रूप में परोसते हैं, जो अक्सर एक त्रुटि पृष्ठ से बेहतर है।
- **“नहीं मिला” को थोड़े समय cache करें।** एक छोटे TTL के साथ नकारात्मक प्रविष्टियाँ गणना के विरुद्ध और लूप में ग़ायब keys माँगने वाले bugs के विरुद्ध रक्षा करती हैं।
- **अपनी keys को version करें।** key में एक schema version रखें ताकि मान आकार बदलने वाला एक deploy पुरानी प्रविष्टियाँ न पढ़े।
- **आकार सीमित करें।** एक असीमित in-memory cache अच्छे इरादों वाला एक memory leak है। least-recently-used (LRU) या एक स्मार्ट प्रवेश नीति उपयोग करें।
- **hit दर पर नज़र रखें।** hits, misses, और load latency export करें। एक deploy के बाद गिरने वाली hit दर का आमतौर पर मतलब है कि एक key format बदल गया।
- **जहाँ संभव हो loads batch करें।** Caffeine जैसी libraries एक loader को एक bulk `loadAll` लागू करने देती हैं, ताकि 40 products दिखाने वाला एक पृष्ठ 40 के बजाय एक query जारी करे।
- **एक injectable घड़ी के साथ टेस्ट करें**, जैसा `now` विकल्प अनुमति देता है, ताकि समाप्ति tests sleep न करें।

## ज्ञात उपयोग

- कैफ़ीन और Guava: एक `LoadingCache` एक `CacheLoader` के साथ बनाया जाता है और एक miss पर उसे कॉल करता है।
- ईएचकैश और दूसरे JSR 107 (JCache) कार्यान्वयन एक कॉन्फ़िगर किए `CacheLoader` के ज़रिए read-through का समर्थन करते हैं।
- अमेज़न DynamoDB Accelerator (DAX) DynamoDB tables के सामने एक read-through और write-through cache है: clients DynamoDB API के साथ DAX को कॉल करते हैं, और DAX एक miss पर table से लाता है।
- कंटेंट डिलीवरी नेटवर्क HTTP के लिए read-through caches के रूप में व्यवहार करते हैं: edge पर एक miss origin से लाता है और प्रतिक्रिया संग्रहीत करता है।
- ऑपरेटिंग सिस्टम page caches disk तक read through करते हैं जब एक file page memory में नहीं होता।

## संबंधित पैटर्न

- [कैश-असाइड](../कैश-असाइड/): वही डेटा प्रवाह, cache के बजाय application load करता हुआ।
- [राइट-थ्रू कैश](../राइट-थ्रू-कैश/): write-पक्ष साथी जो डेटा लिखे जाने पर cache अपडेट करता है, read-through प्रविष्टियों को ताज़ा रखते हुए।
- [राइट-बिहाइंड कैश](../राइट-बिहाइंड-कैश/): asynchronous write-पक्ष साथी, write latency के लिए टिकाऊपन का सौदा करता हुआ।
- [रिक्वेस्ट कोअलेसिंग](../रिक्वेस्ट-कोअलेसिंग/): वह तकनीक जो समवर्ती misses को स्रोत पर भगदड़ मचाने से रोकती है।
- [लेज़ी लोड](../लेज़ी-लोड/): डेटा केवल तब load करने का object-स्तरीय विचार जब उसकी पहली बार ज़रूरत हो।
- [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/): माँग पर load करने के बजाय read मॉडल पहले से गणना करता है।
- [बिज़ी डेटाबेस](../बिज़ी-डेटाबेस/) और [कैशिंग का अभाव](../कैशिंग-का-अभाव/): वे anti-patterns जिन्हें एक read-through cache अक्सर ठीक करता है।

## संदर्भ और आगे पढ़ने के लिए

- Amazon Web Services, “Caching Best Practices”। lazy caching, write-through, और TTLs को कवर करता है। <https://aws.amazon.com/caching/best-practices/>
- Amazon Web Services, “Caching strategies for Memcached”, Amazon ElastiCache User Guide। <https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html>
- Amazon Web Services, “DAX and DynamoDB consistency models”, Amazon DynamoDB Developer Guide। <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DAX.consistency.html>
- Microsoft, “Caching guidance”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching>
- Microsoft, “Cache-Aside pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside>
- Ben Manes, Caffeine wiki, “Population”। <https://github.com/ben-manes/caffeine/wiki/Population>
- Ehcache 3.10 दस्तावेज़ीकरण, “Cache Loaders and Writers”। <https://www.ehcache.org/documentation/3.10/writers.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। <https://dataintensive.net/>
- Wikipedia, “Cache (computing)”। <https://en.wikipedia.org/wiki/Cache_(computing)>
