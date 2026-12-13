---
title: लेज़ी लोड
slug: लेज़ी-लोड
category: enterprise-application
kind: pattern
summary: एक ऑब्जेक्ट को उसके कुछ संबंधित डेटा के बिना लोड करें, और वह डेटा डेटाबेस से तभी लाएँ जब कोड वास्तव में उसे माँगे।
aliases:
  - लेज़ी लोड
  - आलसी लोडिंग
  - विलंबित लोडिंग
  - Lazy Loading
  - Deferred Loading
tags:
  - persistence
  - performance
  - object-relational-mapping
  - orm
related:
  - लेज़ी-इनिशियलाइज़ेशन
  - प्रॉक्सी
  - डेटा-मैपर
  - आइडेंटिटी-मैप
  - एक्टिव-रिकॉर्ड
  - फ़ॉरेन-की-मैपिंग
  - लेज़ी-इवैल्यूएशन
  - रिपॉज़िटरी
---
# लेज़ी लोड

## सारांश

एक Lazy Load एक ऐसा ऑब्जेक्ट है जिसमें वह सारा डेटा नहीं जो आपको चाहिए, लेकिन जो जानता है कि उसे कैसे पाना है। जब आप एक ऑर्डर लोड करते हैं, तो उसका ग्राहक और उसकी पंक्तियाँ अभी पढ़ी नहीं जातीं; ऑर्डर एक placeholder रखता है जो पहली बार उपयोग करने पर उन्हें डेटाबेस से लाता है। यह लोड को छोटा रखता है जब अधिकांश कॉलरों को ग्राफ़ का केवल हिस्सा चाहिए, कई छोटी क्वेरी के जोखिम पर जब एक कॉलर को उसका सब कुछ चाहिए निकलता है।

## अन्य नाम

Lazy Loading, Deferred Loading। object-relational mapping (ORM) दस्तावेज़ीकरण एक ही विचार के लिए तीनों शब्दों का उपयोग करता है।

## उद्देश्य

डेटा की ज़रूरत होने तक उसे डेटाबेस से पढ़ने से बचें, ताकि एक ऑब्जेक्ट लोड करना संबंधित ऑब्जेक्ट का उसका पूरा ग्राफ़ साथ न घसीटे।

## समस्या

एक `Order` एक `Customer`, `OrderLine` ऑब्जेक्ट की एक सूची, एक शिपिंग `Address`, और एक भुगतान रिकॉर्ड को रेफ़र करता है। एक `Customer` अपने सभी ऑर्डर को रेफ़र करती है, जिनमें से हर एक वापस ग्राहकों, पंक्तियों, प्रोडक्ट, और आपूर्तिकर्ताओं को रेफ़र करता है। एक डेटाबेस में, ये बस foreign keys हैं। मेमोरी में, वे ऑब्जेक्ट रेफ़रेंस हैं, और अगर आप हर रेफ़र किए गए ऑब्जेक्ट को eagerly लोड करते हैं, तो एक ऑर्डर माँगना डेटाबेस का एक बड़ा टुकड़ा खींच सकता है।

अधिकांश समय आपको इसकी ज़रूरत नहीं। “शिपिंग पता बदलो” स्क्रीन को ऑर्डर और उसका पता चाहिए। धोखाधड़ी जाँच को ऑर्डर और उसका ग्राहक चाहिए। पैकिंग स्लिप को पंक्तियाँ चाहिए। हर उपयोग मामले के लिए सब कुछ लोड करना मेमोरी, डेटाबेस समय, और नेटवर्क बैंडविड्थ बर्बाद करता है। हर संयोजन के लिए एक अलग finder लिखना (“ग्राहक के साथ ऑर्डर”, “पंक्तियों के साथ ऑर्डर”, “ग्राहक और पंक्तियों के साथ ऑर्डर”) लोडिंग निर्णयों को कोडबेस में फैलाता है और फिर भी ग़लत अनुमान लगाता है।

आप चाहते हैं कि एक ऑर्डर सस्ते में लोड हो सके, उसका संबंधित डेटा केवल अगर और जब कोड उसे छुए तब आए।

## संदर्भ और प्रभावी कारक

- **ऑब्जेक्ट ग्राफ़ जुड़े हैं; उपयोगी उपग्राफ़ छोटे हैं।** हर रेफ़रेंस का eagerly अनुसरण करना किसी भी अकेले उपयोग मामले की ज़रूरत से कहीं अधिक लोड करता है।
- **कॉलर पहले से नहीं जानते कि वे क्या छुएँगे।** सामान्य कोड (serializers, templates, डोमेन मेथड) एक रेफ़रेंस का अनुसरण कर भी सकता है और नहीं भी।
- **हर टाला गया लोड एक round trip है।** एक छोटी क्वेरी सस्ती है; एक लूप में सैकड़ों नहीं। यह “N+1 query problem” है: एक सूची के लिए एक क्वेरी और हर आइटम के लिए एक।
- **पारदर्शिता अनुमानशीलता से प्रतिस्पर्धा करती है।** कॉलर को अदृश्य लोडिंग सुविधाजनक है और प्रदर्शन पर तर्क करना कठिन बनाती है।
- **सत्र समाप्त होते हैं।** एक टाले गए लोड को एक जीवित कनेक्शन या सत्र चाहिए; सत्र बंद होने के बाद उस तक पहुँचना विफल होता है।
- **JavaScript और TypeScript में, I/O एसिंक्रोनस है।** एक सादी प्रॉपर्टी पहुँच एक क्वेरी के लिए ब्लॉक नहीं कर सकती, इसलिए आलस्य को कहीं एक `Promise` के रूप में सामने आना होगा।

## समाधान

एक पूरी तरह लोड संबंधित ऑब्जेक्ट के बजाय, फ़ील्ड में एक स्थानापन्न रखें। स्थानापन्न जानता है कि वास्तविक डेटा कैसे लोड करना है (आमतौर पर एक mapper और एक foreign key) और पहली पहुँच पर ऐसा करता है, फिर परिणाम रखता है। Martin Fowler स्थानापन्न बनाने के चार तरीकों का वर्णन करते हैं:

- **Lazy initialization**: फ़ील्ड ख़ाली शुरू होता है और getter ख़ाली जाँचता है, फिर लोड करता है। सरल, और यह persistence कोड को डोमेन ऑब्जेक्ट में रखता है। यह डेटाबेस पहुँच पर लागू [लेज़ी इनिशियलाइज़ेशन](../लेज़ी-इनिशियलाइज़ेशन/) में सामान्य तकनीक है।
- **Virtual proxy**: वास्तविक जैसे ही इंटरफ़ेस वाला एक ऑब्जेक्ट जो किसी भी मेथड के कॉल होने पर वास्तविक ऑब्जेक्ट लोड करता है। यह एक [प्रॉक्सी](../प्रॉक्सी/) है। यह डोमेन को स्वच्छ रखता है, लेकिन proxy वास्तविक ऑब्जेक्ट नहीं, जो पहचान जाँच और टाइप टेस्ट को भ्रमित करता है।
- **Value holder**: एक छोटा wrapper जिसकी `get` मेथड मान लोड करती और लौटाती है। डोमेन ऑब्जेक्ट जानता है कि वह कुछ आलसी रखता है, जो स्पष्ट है और पारदर्शी नहीं।
- **Ghost**: वास्तविक ऑब्जेक्ट, केवल उसकी id के साथ बनाया गया, जो अपने बाकी फ़ील्ड तब लोड करता है जब उनमें से कोई पहली बार पढ़ा जाता है। पहचान संरक्षित है; हर accessor को एक रक्षक चाहिए।

प्रतिभागी ये हैं:

- **Owner**: आलसी फ़ील्ड वाला ऑब्जेक्ट, जैसे `Order`।
- **Placeholder**: proxy, value holder, या ghost जो संबंधित डेटा का स्थानापन्न है।
- **Loader**: वह mapper या क्वेरी जो डेटा लाती है, owner लोड होने पर पकड़ी गई।
- **सत्र या कनेक्शन**: लोड होने पर अब भी उपलब्ध होना चाहिए।

Lazy Load अपने पड़ोसियों से दायरे में भिन्न है। [लेज़ी इनिशियलाइज़ेशन](../लेज़ी-इनिशियलाइज़ेशन/) एक महँगे मान का कोई भी टाला गया निर्माण है; Lazy Load वह विचार है जो object-relational mapping के लिए विशेषीकृत है, जहाँ महँगी चीज़ एक डेटाबेस पठन है और कठिन हिस्से पहचान, सत्र, और round trips हैं। [लेज़ी इवैल्यूएशन](../लेज़ी-इवैल्यूएशन/) expressions के लिए एक भाषा-स्तरीय मूल्यांकन रणनीति है। [प्रॉक्सी](../प्रॉक्सी/) चार कार्यान्वयनों में से एक के पीछे का संरचनात्मक पैटर्न है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Caller
    participant O as Order
    participant H as Value holder
    participant L as Customer loader
    participant D as Database
    C->>O: findRecent()
    Note over O,H: Order built with customer = holder(customerId)
    C->>H: order.customer.load()
    alt not loaded yet
        H->>L: load(customerId)
        L->>D: SELECT ... WHERE id = ANY(ids)
        D-->>L: rows
        L-->>H: Customer
    end
    H-->>C: Customer (cached for later calls)
```

mapper हर ऑर्डर को स्वयं ग्राहक के बजाय उसके ग्राहक के लिए एक value holder के साथ बनाता है। `load` का पहला कॉल loader से ग्राहक माँगता है; loader उसी tick में माँगी गई सभी ids एकत्र करता है और उन्हें एक क्वेरी में लाता है। बाद के कॉल डेटाबेस को छुए बिना कैश किया ग्राहक लौटाते हैं।

## उदाहरण

TypeScript एक डेटाबेस कॉल को एक सिंक्रोनस प्रॉपर्टी के पीछे नहीं छिपा सकता, इसलिए ईमानदार रूप एक value holder है जो एक promise लौटाता है। यह in-flight promise को कैश करता है, ताकि समवर्ती कॉलर एक लोड साझा करें, और एक विफल लोड को भूल जाता है ताकि उसे फिर से कोशिश किया जा सके।

```typescript
export class Lazy<T> {
  private pending: Promise<T> | undefined;
  private value: { readonly current: T } | undefined;

  constructor(private readonly loader: () => Promise<T>) {}

  static of<T>(value: T): Lazy<T> {
    const lazy = new Lazy(() => Promise.resolve(value));
    lazy.value = { current: value };
    return lazy;
  }

  get isLoaded(): boolean {
    return this.value !== undefined;
  }

  load(): Promise<T> {
    if (this.value) return Promise.resolve(this.value.current);
    this.pending ??= this.loader().then(
      (current) => {
        this.value = { current };
        return current;
      },
      (error: unknown) => {
        this.pending = undefined; // allow a retry
        throw error;
      },
    );
    return this.pending;
  }
}
```

एक भोला loader हर ऑर्डर के लिए एक क्वेरी चलाता है। एक batching loader event loop के एक ही चक्कर के दौरान माँगी गई हर key एकत्र करता है और उन्हें एक साथ लाता है, जो N+1 क्वेरी को 2 में बदलता है।

```typescript
export class BatchLoader<K, V> {
  private queue = new Map<K, Array<{ resolve: (v: V | undefined) => void; reject: (e: unknown) => void }>>();

  constructor(private readonly fetchMany: (keys: K[]) => Promise<Map<K, V>>) {}

  load(key: K): Promise<V | undefined> {
    return new Promise((resolve, reject) => {
      if (this.queue.size === 0) queueMicrotask(() => void this.flush());
      const waiters = this.queue.get(key) ?? [];
      waiters.push({ resolve, reject });
      this.queue.set(key, waiters);
    });
  }

  private async flush(): Promise<void> {
    const batch = this.queue;
    this.queue = new Map();
    try {
      const found = await this.fetchMany([...batch.keys()]);
      for (const [key, waiters] of batch) waiters.forEach((w) => w.resolve(found.get(key)));
    } catch (error) {
      for (const waiters of batch.values()) waiters.forEach((w) => w.reject(error));
    }
  }
}
```

डोमेन और वह mapper जो placeholders जोड़ता है:

```typescript
export interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
}

export class Customer {
  constructor(readonly id: string, readonly name: string, readonly riskScore: number) {}
}

export class Order {
  constructor(
    readonly id: string,
    readonly totalCents: number,
    readonly placedAt: Date,
    readonly customer: Lazy<Customer>,
  ) {}
}

export class OrderMapper {
  private readonly customers: BatchLoader<string, Customer>;

  constructor(private readonly db: Database) {
    this.customers = new BatchLoader(async (ids) => {
      const rows = await db.query<{ id: string; name: string; risk_score: number }>(
        "SELECT id, name, risk_score FROM customers WHERE id = ANY($1)",
        [ids],
      );
      return new Map(rows.map((r) => [r.id, new Customer(r.id, r.name, r.risk_score)]));
    });
  }

  async findPlacedSince(since: Date): Promise<Order[]> {
    const rows = await this.db.query<{ id: string; total_cents: number; placed_at: Date; customer_id: string }>(
      "SELECT id, total_cents, placed_at, customer_id FROM orders WHERE placed_at >= $1 ORDER BY placed_at",
      [since],
    );
    return rows.map(
      (r) =>
        new Order(r.id, r.total_cents, r.placed_at, new Lazy(async () => {
          const customer = await this.customers.load(r.customer_id);
          if (!customer) throw new Error(`Customer ${r.customer_id} missing for order ${r.id}`);
          return customer;
        })),
    );
  }
}
```

एक धोखाधड़ी रिपोर्ट जिसे केवल उच्च-मूल्य ऑर्डर के ग्राहक चाहिए। छोटे ऑर्डर कभी अपना ग्राहक लोड नहीं करते, और बड़े एक batched क्वेरी साझा करते हैं:

```typescript
async function flagRiskyOrders(mapper: OrderMapper, since: Date): Promise<string[]> {
  const orders = await mapper.findPlacedSince(since); // 1 query
  const large = orders.filter((o) => o.totalCents >= 100_000);
  const customers = await Promise.all(large.map((o) => o.customer.load())); // 1 batched query
  return large.filter((_, i) => customers[i].riskScore > 70).map((o) => o.id);
}
```

अगर लूप ने एक समय में एक ऑर्डर के लिए `o.customer.load()` की प्रतीक्षा की होती, तो हर कॉल अलग से flush होता और N+1 समस्या लौट आती। batching तभी मदद करता है जब रिक्वेस्ट एक साथ जारी हों।

## कब उपयोग करें

- संबंधित डेटा बड़ा या लोड करने में महँगा है और कई उपयोग मामलों को उसकी ज़रूरत नहीं: ऑर्डर इतिहास, संलग्नक, ऑडिट trails, बड़े टेक्स्ट कॉलम।
- ऑब्जेक्ट ग्राफ़ गहराई से जुड़े हैं और eager loading किसी भी अकेले ऑपरेशन के छूने से कहीं अधिक खींचेगा।
- कौन से संबंध चाहिए यह रनटाइम निर्णयों पर निर्भर करता है, जैसे एक नियम जो केवल बड़े ऑर्डर के लिए ग्राहक का निरीक्षण करता है।
- आप टाले गए लोड को batch कर सकते हैं, या हर ऑपरेशन में ऑब्जेक्ट की संख्या इतनी छोटी है कि हर-ऑब्जेक्ट क्वेरी स्वीकार्य हैं।

## कब उपयोग न करें

- आप जानते हैं कि कॉलर को संबंधित डेटा चाहिए होगा, उदाहरण के लिए एक सूची स्क्रीन जो हर ऑर्डर के ग्राहक का नाम दिखाती है। इसे पहले से एक join या एक batched क्वेरी से eagerly लोड करें।
- batching के बिना कई ऑब्जेक्ट पर लूप के अंदर। यह पाठ्यपुस्तक की N+1 समस्या है।
- जब ऑब्जेक्ट अपने सत्र से अधिक जीते हैं, जैसे जब उन्हें कनेक्शन बंद होने के बाद एक API प्रतिक्रिया में सीरियलाइज़ किया जाता है। तब टाले गए लोड विफल होते हैं या, बदतर, अप्रत्याशित समय पर नए कनेक्शन खोलते हैं।
- एक नेटवर्क सीमा के पार जहाँ हर लोड एक दूरस्थ कॉल है। विलंब गुणा होता है; जो चाहिए उसे एक रिक्वेस्ट में लाएँ ([डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/) देखें)।
- जब अनुमानित, समीक्षा योग्य SQL सुविधा से अधिक मायने रखता है, उदाहरण के लिए प्रदर्शन-महत्वपूर्ण पठन रास्तों में।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| केवल वही लोड करता है जो एक उपयोग मामला वास्तव में छूता है | बिना ध्यान दिए N+1 क्वेरी पैदा करना आसान |
| finders को सरल रखता है; कोई संयोजनात्मक “with X and Y” मेथड नहीं | डेटाबेस पहुँच मासूम दिखने वाली फ़ील्ड पहुँच के पीछे छिपती है |
| बड़े, जुड़े ग्राफ़ के लिए कम मेमोरी उपयोग | लोड देर से विफल हो सकते हैं, सत्र या कनेक्शन जाने के बाद |
| रनटाइम निर्णयों को तय करने देता है कि क्या लोड हो | proxies और ghosts पहचान, समानता, और टाइप जाँच को जटिल बनाते हैं |
| कुशल रहने के लिए batching के साथ मिलाया जा सकता है | प्रदर्शन उन पहुँच पैटर्न पर निर्भर है जो कोड समीक्षा में देखना कठिन है |

केंद्रीय तनाव बहुत अधिक लोड करने और बहुत बार क्वेरी करने के बीच है। Eager loading प्रदर्शन को अनुमानित बनाता है और डेटा अनुपयोगी रहने पर काम बर्बाद करता है; lazy loading वह काम बचाता है और जब डेटा आख़िर उपयोग होता है तो एक join को दर्जनों round trips में बदल देता है। कोई सार्वभौमिक सही डिफ़ॉल्ट नहीं। व्यावहारिक उत्तर हर उपयोग मामले के लिए चुनाव करना है: शायद ही कभी उपयोग होने वाले या बड़े संबंधों के लिए डिफ़ॉल्ट रूप से lazy, उन विशिष्ट क्वेरी के लिए eager (या batched) जिनके बारे में आप जानते हैं कि वे उन्हें पार करेंगी, और निगरानी जो हर रिक्वेस्ट में क्वेरी गिनती है ताकि एक regression उपयोगकर्ताओं के महसूस करने से पहले दिखे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **टेस्ट में क्वेरी गिनें।** एक टेस्ट जो पुष्टि करता है “यह एंडपॉइंट अधिकतम 3 क्वेरी चलाता है” N+1 regressions को जल्दी पकड़ता है।
- **identity map से होकर जाएँ।** एक आलस्य से लोड ग्राहक को [आइडेंटिटी मैप](../आइडेंटिटी-मैप/) के ज़रिए हल होना चाहिए, वरना एक ग्राहक के दो ऑर्डर को दो ग्राहक ऑब्जेक्ट मिलते हैं।
- **TypeScript में स्पष्ट placeholders को प्राथमिकता दें।** promises लौटाने वाले value holders लागत को दृश्यमान बनाते हैं। JavaScript के `Proxy` ऑब्जेक्ट से बने पारदर्शी proxies एक सिंक्रोनस प्रॉपर्टी पहुँच को I/O की प्रतीक्षा नहीं करा सकते।
- **केवल परिणाम नहीं, in-flight promises कैश करें।** वरना दो समवर्ती कॉलर दो लोड ट्रिगर करते हैं।
- **बंद सत्रों को जानबूझकर संभालें।** या तो सत्र बंद करने से पहले वह लोड करें जो एक प्रतिक्रिया को चाहिए, या ज़ोर से विफल हों; चुपचाप नए कनेक्शन खोलने से बचें।
- **अपने ORM के डिफ़ॉल्ट जानें।** कुछ ORMs many-to-one संबंधों को डिफ़ॉल्ट रूप से eager और संग्रहों को lazy बनाते हैं; दूसरे आपसे lazy loading में opt in कराते हैं। ट्यून करने से पहले डिफ़ॉल्ट पढ़ें।
- **serializers के अंदर lazy loading से बचें।** एक एंटिटी को JSON में बदलना हर प्रॉपर्टी को छूता है और क्वेरी का एक झरना ट्रिगर कर सकता है।

## ज्ञात उपयोग

- Hibernate और JPA जनरेट किए proxies और lazy संग्रह wrappers के ज़रिए lazy संबंधों को सपोर्ट करते हैं, हर संबंध और हर क्वेरी के लिए कॉन्फ़िगर करने योग्य fetch रणनीतियों के साथ।
- Entity Framework Core proxies या एक इंजेक्ट की गई lazy loader सर्विस के ज़रिए lazy loading को सपोर्ट करता है; यह opt-in है और eager और explicit loading के साथ प्रलेखित है।
- SQLAlchemy कई “relationship loading techniques” देता है, डिफ़ॉल्ट के रूप में lazy select loading और eager loading के लिए `selectinload` और `joinedload` जैसे विकल्पों के साथ।
- Ruby on Rails का Active Record संबंधों को आलस्य से लोड करता है और N+1 क्वेरी से बचने के लिए `includes`, `preload`, और `eager_load` देता है।
- DataLoader लाइब्रेरी, GraphQL सर्वरों के साथ व्यापक रूप से उपयोग, टाले गए लोड को उसी तरह batch और कैश करती है जैसा ऊपर का उदाहरण दिखाता है।

## संबंधित पैटर्न

- [लेज़ी इनिशियलाइज़ेशन](../लेज़ी-इनिशियलाइज़ेशन/): निर्माण टालने की सामान्य तकनीक; Lazy Load इसे persistence पर लागू करता है।
- [प्रॉक्सी](../प्रॉक्सी/): virtual proxy एक lazy load लागू करने के चार तरीकों में से एक है।
- [लेज़ी इवैल्यूएशन](../लेज़ी-इवैल्यूएशन/): भाषा-स्तरीय चचेरा भाई जो expressions के मूल्यांकन को टालता है।
- [आइडेंटिटी मैप](../आइडेंटिटी-मैप/): पहचान संरक्षित करने के लिए आलस्य से लोड ऑब्जेक्ट को इसके ज़रिए हल होना चाहिए।
- [डेटा मैपर](../डेटा-मैपर/): आमतौर पर वह कंपोनेंट जो ऑब्जेक्ट बनाते समय placeholders स्थापित करता है।
- [फ़ॉरेन की मैपिंग](../फ़ॉरेन-की-मैपिंग/): एक placeholder जो foreign key रखता है वही संबंधित ऑब्जेक्ट लोड करने के लिए उपयोग करता है।
- [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/): इस पर बने फ़्रेमवर्क आमतौर पर संबंधों को आलस्य से लोड करते हैं, जहाँ N+1 क्वेरी सबसे आम हैं।
- [रिपॉज़िटरी](../रिपॉज़िटरी/): हर उपयोग मामले के लिए स्पष्ट eager-loading विकल्प देने की एक अच्छी जगह।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। अध्याय 11 Lazy Load और उसके चार रूपों को परिभाषित करता है: lazy initialization, virtual proxy, value holder, और ghost। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Lazy Load”, Catalog of Patterns of Enterprise Application Architecture। <https://martinfowler.com/eaaCatalog/lazyLoad.html>
- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Proxy पैटर्न, virtual proxy सहित।
- Microsoft, “Lazy Loading of Related Data”, Entity Framework Core दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/ef/core/querying/related-data/lazy>
- Microsoft, “Efficient Querying”, Entity Framework Core दस्तावेज़ीकरण, अनावश्यक round trips से बचने पर। <https://learn.microsoft.com/en-us/ef/core/performance/efficient-querying>
- SQLAlchemy दस्तावेज़ीकरण, “Relationship Loading Techniques”। <https://docs.sqlalchemy.org/en/20/orm/queryguide/relationships.html>
- Ruby on Rails Guides, “Active Record Query Interface”, संबंधों की eager loading पर अनुभाग। <https://guides.rubyonrails.org/active_record_querying.html>
- DataLoader, सोर्स रिपॉज़िटरी और दस्तावेज़ीकरण, GitHub। <https://github.com/graphql/dataloader>
- Wikipedia, “Lazy loading”। <https://en.wikipedia.org/wiki/Lazy_loading>
