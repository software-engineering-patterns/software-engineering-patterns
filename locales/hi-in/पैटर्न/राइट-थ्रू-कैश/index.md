---
title: राइट-थ्रू कैश
slug: राइट-थ्रू-कैश
category: data
kind: pattern
summary: हर write एक ही synchronous ऑपरेशन में system of record और cache दोनों पर जाता है, ताकि cache कभी अंतिम सफल write से पुराना डेटा न रखे।
aliases:
  - राइट-थ्रू कैश
  - राइट-थ्रू कैशिंग
  - Write-Through Cache
  - Write-through caching
tags:
  - caching
  - consistency
  - data-access
  - performance
related:
  - रीड-थ्रू-कैश
  - राइट-बिहाइंड-कैश
  - कैश-असाइड
  - ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल
  - मटीरियलाइज़्ड-व्यू
  - चेंज-डेटा-कैप्चर
---
# राइट-थ्रू कैश

## सारांश

एक write-through cache में, एक write तब तक समाप्त नहीं होता जब तक system of record और cache दोनों नया मान न रखें। कॉलर डेटाबेस write की प्रतीक्षा करता है, फिर cache को उससे अपडेट किया जाता है जो वास्तव में संग्रहीत हुआ, और केवल तब write लौटता है। बाद के reads cache में ताज़ा डेटा पाते हैं, धीमे writes और एक ऐसे cache की क़ीमत पर जो ऐसे डेटा से भरता है जो शायद कभी पढ़ा न जाए।

## अन्य नाम

राइट-थ्रू कैशिंग (write-through caching)। hardware में, वही शब्द एक ऐसी नीति का नाम है जहाँ एक [CPU cache](https://en.wikipedia.org/wiki/CPU_cache) हर store को तुरंत मुख्य memory को आगे भेजता है, एक write-back cache के विपरीत।

## उद्देश्य

हर write पर एक cache को उसके backing भंडार के साथ संगत रखें, ताकि पाठक छोटे TTLs या एक अलग अमान्यकरण तंत्र के बिना cached मानों पर भरोसा कर सकें, जबकि system of record टिकाऊ प्रति बना रहे।

## समस्या

एक checkout सर्विस पर विचार करें जो हर cart view और हर checkout चरण पर ग्राहक profile (shipping पता, loyalty tier, सहेजा भुगतान विधि token) पढ़ती है। डेटाबेस को शांत रखने के लिए profiles [कैश-असाइड](../कैश-असाइड/) और एक 10-मिनट TTL के साथ cached हैं।

एक ग्राहक घर बदलती है। वह account पृष्ठ में अपना shipping पता अपडेट करती है, फिर तुरंत अपने cart पर वापस जाती है और checkout करती है। checkout सर्विस cache से profile पढ़ती है, अभी भी पुराना पता देखती है, और ऑर्डर को उसके पूर्व apartment में भेजती है। support को एक ticket मिलता है, और टीम TTL को 30 सेकंड तक छोटा करती है। डेटाबेस भार तिगुना होता है, और bug फिर भी होता है, बस कम बार।

टीम फिर “डेटाबेस अपडेट करने के बाद cache प्रविष्टि हटाएँ” आज़माती है। वह अधिकतर काम करता है, जब तक एक race नहीं दिखती: एक पाठक miss करता है, पुरानी पंक्ति load करता है, एक garbage collection विराम से विलंबित होता है, लेखक डेटाबेस अपडेट करता है और key हटाता है, और फिर विलंबित पाठक पुरानी पंक्ति को वापस cache में लिखता है। बासी पता अब और 10 मिनट के लिए cached है।

टीम जो चाहती है वह कहने में सरल है: एक write सफल होने के बाद, cache में नया मान होना चाहिए। write-through यही वादा करता है।

## संदर्भ और प्रभावी कारक

- **उपयोगकर्ता अपने writes पढ़ते हैं।** किसी के कुछ बदलने के बाद, अगली screen को बदलाव दिखाना होगा।
- **reads हावी हैं, लेकिन writes मायने रखते हैं।** cache reads को सोखने के लिए मौजूद है, और डेटा फिर भी इतनी बार बदलता है कि बासीपन दिखता है।
- **system of record को आधिकारिक और टिकाऊ रहना होगा।** एक write खोना क्योंकि केवल cache के पास था यहाँ अस्वीकार्य है।
- **write latency में कुछ ढील है।** हर write में एक cache अपडेट जोड़ना, आमतौर पर एक या दो millisecond, वहनीय है।
- **समवर्ती लेखक मौजूद हैं।** एक ही key के दो अपडेट race कर सकते हैं, और cache को पुराने वाले के साथ समाप्त नहीं होना चाहिए।
- **cache स्वतंत्र रूप से विफल हो सकता है।** एक cache outage को डेटा दूषित नहीं करना चाहिए या घंटों तक चुपचाप बासी प्रविष्टियाँ नहीं छोड़नी चाहिए।

## समाधान

cached डेटा के लिए हर write को एक अकेले component से गुज़ारें जो पहले system of record में लिखता है और फिर संग्रहीत परिणाम से cache अपडेट करता है, synchronously, सफलता रिपोर्ट करने से पहले।

प्रतिभागी हैं:

- **Client**: वह कोड जो डेटा लिखता और पढ़ता है।
- **Write-through cache** (या एक को लपेटने वाला एक repository): writes का एकमात्र पथ। यह भंडार को कॉल करता है, फिर cache अपडेट करता है।
- **System of record**: वह डेटाबेस जो write commit करता है और एक version या timestamp असाइन करता है।
- **Cache भंडार**: key द्वारा प्रविष्टियाँ रखने वाला in-memory या दूरस्थ cache।

कुछ नियम व्यवहार में पैटर्न को सुरक्षित बनाते हैं:

1. **पहले भंडार में लिखें।** अगर डेटाबेस write विफल होता है, तो cache अछूता रहता है और कॉलर त्रुटि देखता है। पहले cache में लिखना पाठकों को ऐसा डेटा देखने देगा जो कभी commit नहीं हुआ।
2. **वह cache करें जो भंडार ने लौटाया।** persisted record उपयोग करें, server-असाइन fields जैसे version number और `updatedAt` सहित, request payload नहीं।
3. **कभी एक पुराने version को एक नए को अधिलेखित न करने दें।** दो लेखक एक क्रम में commit कर सकते हैं और दूसरे क्रम में cache तक पहुँच सकते हैं। cache अपडेट पर एक version जाँच इसे रोकती है।
4. **अगर cache अपडेट विफल होता है, तो key हटाएँ।** एक ग़ायब प्रविष्टि की लागत एक load है; एक बासी प्रविष्टि की लागत एक ग़लत उत्तर है।

write-through केवल write पक्ष संभालता है। reads को अभी भी misses के लिए एक नीति चाहिए, यही कारण है कि इसे लगभग हमेशा एक [रीड-थ्रू कैश](../रीड-थ्रू-कैश/) या cache-aside reads के साथ जोड़ा जाता है। इसकी तुलना [राइट-बिहाइंड कैश](../राइट-बिहाइंड-कैश/) से करें, जो cache के पास आते ही write स्वीकार करता है और भंडार को बाद में अपडेट करता है: तेज़ writes, कमज़ोर टिकाऊपन। write-through टिकाऊपन रखता है और latency में भुगतान करता है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Client
    participant WT as Write-through cache
    participant DB as System of record
    participant K as Cache store
    C->>WT: save(profile change)
    WT->>DB: UPDATE ... RETURNING version
    DB-->>WT: stored record (version 8)
    WT->>K: set if newer (version 8)
    K-->>WT: ok
    WT-->>C: stored record
    C->>WT: get(customerId)
    WT->>K: get
    K-->>WT: version 8
    WT-->>C: fresh profile
```

client एक ऑपरेशन देखता है। आंतरिक रूप से डेटाबेस पहले commit करता है और अपने नए version के साथ संग्रहीत record वापस सौंपता है। cache अपडेट उस record का उपयोग करता है और एक नए version को बदलने से इनकार करता है। write के ठीक बाद एक read नए डेटा के साथ एक cache hit है।

## उदाहरण

cache भंडार इंटरफ़ेस में एक सशर्त set शामिल है। एक in-process cache के लिए यह एक सरल तुलना है; Redis जैसे एक दूरस्थ cache के लिए आप इसे परमाणु रूप से लागू करेंगे, उदाहरण के लिए एक छोटी server-पक्ष script के साथ जो लिखने से पहले versions की तुलना करती है।

```typescript
export interface Versioned {
  version: number;
}

export interface CacheStore<V extends Versioned> {
  get(key: string): Promise<V | undefined>;
  setIfNewer(key: string, value: V, ttlMs: number): Promise<boolean>;
  delete(key: string): Promise<void>;
}

export class InMemoryCacheStore<V extends Versioned> implements CacheStore<V> {
  private readonly entries = new Map<string, { value: V; expiresAt: number }>();

  constructor(private readonly now: () => number = Date.now) {}

  async get(key: string): Promise<V | undefined> {
    const entry = this.entries.get(key);
    if (!entry || entry.expiresAt <= this.now()) return undefined;
    return entry.value;
  }

  async setIfNewer(key: string, value: V, ttlMs: number): Promise<boolean> {
    const current = await this.get(key);
    if (current && current.version >= value.version) return false;
    this.entries.set(key, { value, expiresAt: this.now() + ttlMs });
    return true;
  }

  async delete(key: string): Promise<void> {
    this.entries.delete(key);
  }
}
```

repository ग्राहक profiles के लिए एकमात्र write पथ है। यह डेटाबेस में लिखता है, फिर cache में, और अगर cache ग़लत व्यवहार करे तो “हटाने” पर उतर आता है।

```typescript
export interface CustomerProfile extends Versioned {
  customerId: string;
  shippingAddress: { line1: string; city: string; postalCode: string; country: string };
  loyaltyTier: "standard" | "silver" | "gold";
  updatedAt: string;
}

export type ProfileChange = Partial<Pick<CustomerProfile, "shippingAddress" | "loyaltyTier">>;

export interface ProfileTable {
  find(customerId: string): Promise<CustomerProfile | undefined>;
  // Applies the change with optimistic locking and returns the stored row.
  update(customerId: string, change: ProfileChange, expectedVersion: number): Promise<CustomerProfile>;
}

export class CustomerProfileRepository {
  private readonly ttlMs = 30 * 60_000;

  constructor(
    private readonly table: ProfileTable,
    private readonly cache: CacheStore<CustomerProfile>,
    private readonly onCacheError: (error: unknown) => void = console.warn,
  ) {}

  private key(customerId: string): string {
    return `customer-profile:v1:${customerId}`;
  }

  async get(customerId: string): Promise<CustomerProfile | undefined> {
    const key = this.key(customerId);
    const cached = await this.cache.get(key).catch(() => undefined);
    if (cached) return cached;
    const row = await this.table.find(customerId);
    if (row) await this.cache.setIfNewer(key, row, this.ttlMs).catch(this.onCacheError);
    return row;
  }

  async update(customerId: string, change: ProfileChange, expectedVersion: number): Promise<CustomerProfile> {
    const stored = await this.table.update(customerId, change, expectedVersion); // system of record first
    const key = this.key(customerId);
    try {
      await this.cache.setIfNewer(key, stored, this.ttlMs);
    } catch (error) {
      this.onCacheError(error);
      await this.cache.delete(key).catch(this.onCacheError); // a miss is better than a stale hit
    }
    return stored;
  }
}

// Usage in the account page handler and in checkout:
export async function changeAddress(
  profiles: CustomerProfileRepository,
  customerId: string,
  address: CustomerProfile["shippingAddress"],
  expectedVersion: number,
) {
  const saved = await profiles.update(customerId, { shippingAddress: address }, expectedVersion);
  return { version: saved.version, address: saved.shippingAddress };
}

export async function shippingAddressForCheckout(profiles: CustomerProfileRepository, customerId: string) {
  const profile = await profiles.get(customerId);
  if (!profile) throw new Error(`No profile for customer ${customerId}`);
  return profile.shippingAddress; // fresh, because every update wrote through
}
```

`expectedVersion` argument डेटाबेस पक्ष पर [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/) है; यह जो version उत्पन्न करता है वह `setIfNewer` को cache अपडेट सही क्रमित करने देता है। read पथ भी `setIfNewer` उपयोग करता है, जो समस्या कथन की race बंद करता है: version 7 रखने वाला एक विलंबित पाठक लेखक द्वारा अभी cached version 8 को अधिलेखित नहीं कर सकता।

## कब उपयोग करें

- उपयोगकर्ता अपने बदलाव तुरंत देखने की अपेक्षा करते हैं, और आप उन reads को cache से परोसते रहना चाहते हैं।
- writes reads से बहुत कम बार होते हैं, इसलिए प्रति write अतिरिक्त काम कुल मिलाकर एक छोटी लागत है।
- cached डेटा के सभी writes आपके नियंत्रित कोड से गुज़रते हैं, इसलिए आप गारंटी दे सकते हैं कि वे cache से गुज़रते हैं।
- डेटा का एक स्वाभाविक version, अनुक्रम संख्या, या अपडेट timestamp है जिसका उपयोग आप cache अपडेट क्रमित करने के लिए कर सकते हैं।
- आपको system of record को हर समय टिकाऊ, आधिकारिक प्रति रखना है।

## कब उपयोग न करें

- write latency महत्वपूर्ण है और write पथ पर हर millisecond मायने रखता है। अगर आप टिकाऊपन जोखिम सहन कर सकते हैं तो [राइट-बिहाइंड कैश](../राइट-बिहाइंड-कैश/) पर विचार करें।
- डेटा पढ़े जाने से कहीं अधिक लिखा जाता है, जैसे logs, metrics, या audit trails। आप cache को ऐसी प्रविष्टियों से भरेंगे जिन्हें कोई नहीं पढ़ता।
- दूसरे सिस्टम उन्हीं tables में सीधे लिखते हैं (batch jobs, admin SQL, एक दूसरी सर्विस)। उनके writes cache को बायपास करते हैं; इसके बजाय उसे अपडेट या अमान्य करने के लिए [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) उपयोग करें।
- cached मान कई पंक्तियों पर एक व्युत्पन्न दृश्य है, इसलिए एक write को कई प्रविष्टियाँ फिर से गणना करनी होंगी। एक [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/) बेहतर फ़िट होता है।
- cache-aside reads पर एक छोटा TTL पहले से स्वीकार्य ताज़गी देता है। सरल जीतता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| writes के बाद reads नया मान देखते हैं, बिना TTL प्रतीक्षा के | हर write डेटाबेस write के साथ cache अपडेट के लिए भी भुगतान करता है |
| system of record टिकाऊ और आधिकारिक रहता है | cache ऐसे लिखे डेटा से भरता है जो शायद कभी पढ़ा न जाए (write प्रवर्धन) |
| अपडेट के बाद कम misses, क्योंकि cache ख़ाली होने के बजाय ताज़ा होता है | केवल cache से गुज़रने वाले writes कवर करता है; बाहरी writes बासी प्रविष्टियाँ छोड़ते हैं |
| सरल मानसिक मॉडल: cache अंतिम सफल write को प्रतिबिंबित करता है | दोहरे writes परमाणु नहीं: दो चरणों के बीच एक crash TTL तक पुराना मान cached छोड़ सकता है |
| एक पूर्ण caching परत के लिए स्वाभाविक रूप से read-through के साथ जुड़ता है | समवर्ती लेखकों को cache क्रम सही रखने के लिए versioning चाहिए |

केंद्रीय तनाव ताज़गी और एक साझा transaction के बिना दो प्रतियों को क़दम में रखने की लागत के बीच है। write-through “cache हमेशा डेटाबेस से मेल खाता है” के क़रीब पहुँचता है, लेकिन दो writes अभी भी अलग ऑपरेशन हैं, इसलिए उनके बीच एक crash या नेटवर्क विफलता एक खिड़की छोड़ती है। एक सुरक्षा जाल के रूप में एक TTL रखें, cache त्रुटियों पर हटाएँ, अपडेट को version द्वारा क्रमित करें, और आपकी सर्विस के बाहर लिखे डेटा के लिए, हर लेखक के cache याद रखने पर भरोसा करने के बजाय change data capture जोड़ें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **क्रम मायने रखता है: डेटाबेस, फिर cache।** पहले cache अपडेट करना uncommitted डेटा उजागर करता है, और एक विफल commit cache में एक झूठ छोड़ता है।
- **फिर भी एक TTL रखें।** write-through बासीपन कम करता है लेकिन समाप्त नहीं करता। एक TTL एक छूटे अपडेट से नुक़सान को सीमित करता है।
- **दूरस्थ caches में परमाणु सशर्त sets उपयोग करें।** client से एक पढ़ो-तुलना-लिखो प्रक्रियाओं में race-प्रवण है। तुलना cache server के अंदर करें।
- **“अपडेट” बनाम “अमान्य” पर विचार करें।** write पर key हटाना (write-invalidate) सरल है और कभी न पढ़े जाने वाले डेटा को cache करने से बचता है, अगले read पर एक miss की क़ीमत पर। write-through जगह पर अपडेट करता है। कई टीमें अमान्यकरण से शुरू करती हैं और गर्म keys के लिए write-through पर जाती हैं।
- **तय करें कि हर write पर cache करना है या केवल गर्म keys।** बड़े datasets के लिए, write प्रवर्धन से बचने के लिए केवल उन प्रविष्टियों को अपडेट करें जो पहले से cached हैं।
- **विफलता पथों को टेस्ट करें।** एक सफल commit के बाद एक cache timeout का अनुकरण करें और जाँचें कि key हटाई गई, बासी नहीं।

## ज्ञात उपयोग

- अमेज़न DynamoDB Accelerator (DAX) स्वयं को एक write-through cache के रूप में वर्णित करता है: writes synchronously DynamoDB पर जाते हैं, और item cache बाद में अपडेट होता है।
- अमेज़न ElastiCache दस्तावेज़ीकरण write-through को lazy loading के साथ अपनी दो मुख्य caching रणनीतियों में से एक के रूप में वर्णित करता है।
- जेकैश (JSR 107) कार्यान्वयन जैसे Ehcache एक कॉन्फ़िगर किए `CacheWriter` या `CacheLoaderWriter` के ज़रिए write-through का समर्थन करते हैं।
- हेज़लकास्ट का `MapStore` write-through मोड में चलता है जब उसकी write देरी शून्य हो।
- सीपीयू caches कई processor डिज़ाइनों में कुछ memory क्षेत्रों के लिए write-back के विकल्प के रूप में write-through देते हैं।

## संबंधित पैटर्न

- [रीड-थ्रू कैश](../रीड-थ्रू-कैश/): सामान्य read-पक्ष साथी; साथ मिलकर वे एक पूर्ण caching परत बनाते हैं।
- [राइट-बिहाइंड कैश](../राइट-बिहाइंड-कैश/): cache से writes स्वीकार करता है और बाद में persist करता है; तेज़, एक टिकाऊपन जोखिम के साथ जिससे write-through बचता है।
- [कैश-असाइड](../कैश-असाइड/): application सीधे cache प्रबंधित करता है, आमतौर पर write through करने के बजाय write पर अमान्य करता हुआ।
- [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/): version numbers देता है जो समवर्ती cache अपडेट को क्रम में रखते हैं।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/): डेटाबेस log से caches अपडेट या अमान्य करता है, application को बायपास करने वाले writes पकड़ता हुआ।
- [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/): ऐसे व्युत्पन्न read मॉडलों के लिए जिन्हें एक write सस्ते में ताज़ा नहीं कर सकता।

## संदर्भ और आगे पढ़ने के लिए

- Amazon Web Services, “Caching strategies for Memcached”, Amazon ElastiCache User Guide। lazy loading और write-through की तुलना करता है। <https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html>
- Amazon Web Services, “Caching Best Practices”। <https://aws.amazon.com/caching/best-practices/>
- Amazon Web Services, “DAX and DynamoDB consistency models”, Amazon DynamoDB Developer Guide। <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DAX.consistency.html>
- Microsoft, “Caching guidance”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching>
- Ehcache 3.10 दस्तावेज़ीकरण, “Cache Loaders and Writers”। <https://www.ehcache.org/documentation/3.10/writers.html>
- Hazelcast दस्तावेज़ीकरण, “Working with External Data” (MapStore)। <https://docs.hazelcast.com/hazelcast/latest/mapstore/working-with-external-data>
- John L. Hennessy और David A. Patterson, *Computer Architecture: A Quantitative Approach*, Morgan Kaufmann। hardware caches में write-through और write-back नीतियों का मानक विवेचन।
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। <https://dataintensive.net/>
- Wikipedia, “Cache (computing)”, writing नीतियों पर खंड। <https://en.wikipedia.org/wiki/Cache_(computing)>
