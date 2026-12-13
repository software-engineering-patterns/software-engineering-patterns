---
title: इंडेक्स टेबल
slug: इंडेक्स-टेबल
category: cloud
kind: pattern
summary: जिन fields पर आप query करते हैं उनसे keyed अतिरिक्त tables के रूप में अपने secondary indexes बनाएँ, ताकि केवल primary key से खोजने वाला एक डेटा भंडार दूसरी queries का कुशलता से उत्तर दे सके।
aliases:
  - सूचकांक तालिका
  - इंडेक्स टेबल
  - द्वितीयक सूचकांक तालिका
  - Index Table
  - Secondary index table
  - Lookup table
  - Inverted index table
tags:
  - cloud
  - data
  - nosql
  - query-performance
related:
  - मटीरियलाइज़्ड-व्यू
  - शार्डिंग
  - डीनॉर्मलाइज़ेशन
  - कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन
  - चेंज-डेटा-कैप्चर
  - कैश-असाइड
---
# इंडेक्स टेबल

## सारांश

एक सूचकांक तालिका एक table है जिसे आप स्वयं बनाए रखते हैं, जिसकी key वह field है जिससे आपको खोजना है और जिसका मान उन रिकॉर्डों की ओर इशारा करता है (या उनकी कॉपी रखता है) जिनमें वह field मान है। यह उस भंडार को, जो केवल primary key से चीज़ें खोज सकता है, जैसे कई key-value और wide-column भंडार, दूसरी queries के लिए एक तेज़ रास्ता देती है। आप इसका भुगतान अतिरिक्त writes, अतिरिक्त भंडारण, और index को डेटा के साथ सुसंगत रखने के काम से करते हैं।

## अन्य नाम

द्वितीयक सूचकांक तालिका (secondary index table), खोज तालिका (lookup table), उलटा सूचकांक तालिका (inverted index table)। डेटाबेस दस्तावेज़ीकरण अक्सर अंतर्निहित समकक्ष को एक “global secondary index” कहता है, जो वही विचार है जिसे डेटाबेस आपके लिए बनाए रखता है।

## उद्देश्य

उन डेटा भंडारों में गैर-key fields पर queries तेज़ बनाएँ जो [secondary indexes](https://en.wikipedia.org/wiki/Database_index#Secondary_index) का समर्थन नहीं करते, या केवल एक partition के भीतर करते हैं, उन fields पर keyed अलग tables बनाए रखकर जिन्हें वे queries उपयोग करती हैं।

## समस्या

एक online किराना अपना ऑर्डर इतिहास order ID से partitioned एक [key-value store](https://en.wikipedia.org/wiki/Key%E2%80%93value_database) में चलाता है। ऑर्डर `ord_7f3a...` खोजना एकल-अंक-millisecond का read है, चाहे कितने भी अरबों ऑर्डर हों। भंडार चुनने का यही पूरा कारण था।

फिर उत्पाद टीम तीन नई screens माँगती है। ग्राहक “मेरे ऑर्डर” चाहते हैं, जिसे एक customer ID के हर ऑर्डर की ज़रूरत है। support agents delivery driver के tracking code से एक ऑर्डर खोजना चाहते हैं। संचालन एक दिए store पर स्थिति `picking` में हर ऑर्डर चाहता है, कर्मचारियों को संतुलित करने के लिए। इनमें से कोई query order ID उपयोग नहीं करती। भंडार का एकमात्र उत्तर हर partition पर एक पूरा scan है, जो मिनट लेता है और हर कॉल पर पैसा लगता है। इसे एक ग्राहक-सामने page से चलाना सवाल से बाहर है।

एक relational डेटाबेस एक index जोड़कर आगे बढ़ जाता। यह भंडार नहीं कर सकता, या केवल एक partition के भीतर index कर सकता है, जो मदद नहीं करता जब एक ग्राहक के ऑर्डर हज़ारों partitions में फैले हों।

## संदर्भ और प्रभावी कारक

- **primary-key पहुँच तेज़ और scalable है; बाक़ी सब एक scan है।** यही वह सौदा है जो आपने एक partitioned key-value भंडार चुनते समय किया।
- **read पैटर्न ज्ञात और दोहराए जाते हैं।** “ग्राहक के अनुसार ऑर्डर” एक ही आकार के साथ दिन में लाखों बार चलता है।
- **writes गुणा होते हैं।** आपका जोड़ा हर index एक write को कई में बदलता है।
- **tables के पार सुसंगतता मुफ़्त नहीं।** अधिकांश partitioned भंडार दो keys को atomically अपडेट नहीं कर सकते, या केवल एक partition के भीतर कर सकते हैं।
- **भंडारण सस्ता है; scans नहीं।** scans से बचने के लिए कुछ डेटा दोहराना आमतौर पर एक अच्छा सौदा है, जब तक दोहराव मेल से बाहर न हो जाएँ।
- **query ज़रूरतें बदलती हैं।** हर नए query आकार को एक नया index चाहिए हो सकता है, जिसे मौजूदा डेटा से backfill करना होगा।

## समाधान

हर उस field के लिए जिससे आपको query करना है, एक सूचकांक तालिका बनाएँ जिसकी key उस field का मान हो (या उसका किसी ऐसी चीज़ के साथ composite जो key को अद्वितीय और क्रमबद्ध करने योग्य बनाए) और जिसकी प्रविष्टियाँ मेल खाते रिकॉर्डों की पहचान करें। फिर पहले सूचकांक तालिका से query करें, और ज़रूरत हो तो मुख्य table से पूरे रिकॉर्ड लाएँ।

एक index प्रविष्टि के तीन सामान्य आकार हैं:

- **केवल key (सामान्यीकृत)**: प्रविष्टि केवल मुख्य रिकॉर्ड की primary key रखती है। सबसे छोटा और सही रखने में सबसे आसान, लेकिन हर query को प्रति परिणाम एक दूसरा lookup चाहिए।
- **पूरी तरह denormalized**: प्रविष्टि रिकॉर्ड की एक पूरी कॉपी रखती है। एक lookup query का उत्तर देता है, लेकिन रिकॉर्ड के हर अपडेट को हर कॉपी अपडेट करनी होगी। यह indexing पर लागू [डीनॉर्मलाइज़ेशन](../डीनॉर्मलाइज़ेशन/) है।
- **आंशिक रूप से denormalized**: प्रविष्टि primary key और वे fields रखती है जिन्हें सबसे सामान्य query दिखाती है (“मेरे ऑर्डर” के लिए: तारीख़, कुल, स्थिति)। अधिकांश queries का उत्तर index से मिलता है; विवरण page पूरा रिकॉर्ड लाता है।

प्रतिभागी हैं:

- **मुख्य table**: रिकॉर्ड की प्रणाली, primary key से keyed।
- **सूचकांक तालिकाएँ**: प्रति पहुँच पथ एक, indexed field से keyed, अक्सर एक timestamp जैसी sort key के साथ ताकि range queries काम करें।
- **Index अनुरक्षक**: application कोड, एक डेटाबेस trigger, या एक [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) उपभोक्ता जो मुख्य table बदलने पर सूचकांक तालिकाएँ अपडेट करता है।
- **Query कोड**: index पढ़ता है, फिर वैकल्पिक रूप से मुख्य table से रिकॉर्ड हल करता है।

सूचकांक तालिका [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/) से एक संकीर्ण उपकरण है। एक materialized view एक query का *परिणाम* पहले से गणना करता है, अक्सर डेटा को समुच्चित या join करते हुए। एक सूचकांक तालिका केवल एक field मान को उन रिकॉर्डों पर map करती है जिनमें वह है। सूचकांक तालिकाएँ एक [शार्डिंग](../शार्डिंग/) योजना में डेटा का पता लगाने का भी एक सामान्य तरीक़ा हैं, जहाँ एक lookup table एक key को उसके shard पर map करती है।

## संरचना

```mermaid
flowchart LR
    W[Write path] --> M[(Orders<br/>key: orderId)]
    W --> I1[(OrdersByCustomer<br/>key: customerId + placedAt)]
    W --> I2[(OrdersByTrackingCode<br/>key: trackingCode)]
    Q1[My orders query] --> I1
    Q2[Support lookup] --> I2
    I1 -.orderId.-> M
    I2 -.orderId.-> M
```

writes मुख्य table और हर सूचकांक तालिका पर जाते हैं। “मेरे ऑर्डर” query `OrdersByCustomer` से एक range पढ़ती है, पहले से समय के अनुसार क्रमबद्ध, और मुख्य table को छुए बिना सूची render करने को पर्याप्त सारांश डेटा पाती है। support खोज `OrdersByTrackingCode` से एक प्रविष्टि पढ़ती है और फिर उसकी key से पूरा ऑर्डर लाती है।

## उदाहरण

नीचे की repository एक सामान्य key-value interface के ऊपर एक आंशिक रूप से denormalized “ग्राहक के अनुसार ऑर्डर” index और एक केवल-key “tracking code के अनुसार ऑर्डर” index बनाए रखती है। यह पहले मुख्य रिकॉर्ड लिखती है, फिर indexes, और read पर index hits को मुख्य table के विरुद्ध सत्यापित करती है, ताकि एक बासी या अनाथ index प्रविष्टि कभी ग़लत डेटा न दिखाए।

```typescript
interface KeyValueStore {
  get<T>(table: string, key: string): Promise<T | undefined>;
  put<T>(table: string, key: string, value: T): Promise<void>;
  delete(table: string, key: string): Promise<void>;
  // Range read over keys that start with prefix, in key order.
  query<T>(table: string, prefix: string, options: { limit: number; descending?: boolean }): Promise<Array<{ key: string; value: T }>>;
}

type OrderStatus = "placed" | "picking" | "out-for-delivery" | "delivered" | "canceled";

interface Order {
  id: string;
  customerId: string;
  storeId: string;
  status: OrderStatus;
  trackingCode: string | null;
  placedAt: string;               // ISO 8601, sorts lexicographically
  lines: Array<{ sku: string; quantity: number; priceCents: number }>;
  totalCents: number;
  version: number;
}

// Partially denormalized: enough to render the "my orders" list.
interface CustomerOrderEntry { orderId: string; placedAt: string; status: OrderStatus; totalCents: number; version: number }

const customerKey = (o: Pick<Order, "customerId" | "placedAt" | "id">) => `${o.customerId}#${o.placedAt}#${o.id}`;

export class OrderRepository {
  constructor(private readonly kv: KeyValueStore) {}

  async save(order: Order): Promise<void> {
    const previous = await this.kv.get<Order>("orders", order.id);

    // 1. Main table first: it is the source of truth.
    await this.kv.put("orders", order.id, order);

    // 2. Then the indexes. A crash between steps leaves a missing or stale entry, never a wrong order.
    await this.kv.put<CustomerOrderEntry>("orders_by_customer", customerKey(order), {
      orderId: order.id,
      placedAt: order.placedAt,
      status: order.status,
      totalCents: order.totalCents,
      version: order.version,
    });

    if (previous?.trackingCode && previous.trackingCode !== order.trackingCode) {
      await this.kv.delete("orders_by_tracking", previous.trackingCode);
    }
    if (order.trackingCode) {
      await this.kv.put("orders_by_tracking", order.trackingCode, { orderId: order.id });
    }
  }

  async recentForCustomer(customerId: string, limit = 20): Promise<CustomerOrderEntry[]> {
    const rows = await this.kv.query<CustomerOrderEntry>("orders_by_customer", `${customerId}#`, { limit, descending: true });
    return rows.map((r) => r.value);
  }

  async findByTrackingCode(trackingCode: string): Promise<Order | undefined> {
    const entry = await this.kv.get<{ orderId: string }>("orders_by_tracking", trackingCode);
    if (!entry) return undefined;
    const order = await this.kv.get<Order>("orders", entry.orderId);
    // Verify: the index may point at an order whose code has since changed.
    if (!order || order.trackingCode !== trackingCode) {
      await this.kv.delete("orders_by_tracking", trackingCode); // repair the orphan
      return undefined;
    }
    return order;
  }
}
```

इसे दो screens से उपयोग करना:

```typescript
declare const kv: KeyValueStore;
const repo = new OrderRepository(kv);

// Customer app: "My orders", newest first, no main-table reads at all.
const history = await repo.recentForCustomer("cus_2041");
for (const o of history) console.log(o.placedAt.slice(0, 10), o.status, (o.totalCents / 100).toFixed(2));

// Support desk: driver reads out a tracking code.
const order = await repo.findByTrackingCode("TRK-88K2-Q9");
console.log(order ? `${order.id}: ${order.lines.length} lines, ${order.status}` : "no such tracking code");
```

दो बातें ध्यान देने योग्य हैं। ग्राहक index key `placedAt` को शामिल करती है, इसलिए एक prefix range read पहले से समय के अनुसार क्रमबद्ध ऑर्डर लौटाता है, इसी तरह आप memory में sort किए बिना “नवीनतम 20” पाते हैं। और क्योंकि उस index में स्थिति एक denormalized कॉपी है, चरण 1 के बाद एक crash थोड़ी देर “placed” दिखा सकता है जब ऑर्डर पहले से “picking” है। `version` field एक पृष्ठभूमि reconciler को ऐसी प्रविष्टियाँ खोजने और ठीक करने देता है; एक इतिहास सूची में एक स्थिति label के लिए, कुछ सेकंड का बासीपन स्वीकार्य है। tracking खोज के लिए, जहाँ ग़लत डेटा एक support agent को ग़लत ऑर्डर पर भेजेगा, कोड हर बार मुख्य table के विरुद्ध सत्यापित करता है।

## कब उपयोग करें

- आपका डेटा भंडार तेज़ primary-key पहुँच देता है लेकिन कोई secondary indexes नहीं, या केवल partition-स्थानीय, और आपकी दूसरे fields पर बार-बार queries हैं।
- कुछ पहुँच पथ आपके read ट्रैफ़िक पर हावी हैं और पहले से ज्ञात हैं।
- उन पथों पर read मात्रा write मात्रा से बहुत अधिक है, इसलिए अतिरिक्त index writes अपनी लागत वसूल करते हैं।
- आपको एक गैर-key field पर range queries चाहिए (तारीख़ से, मूल्य श्रेणी से) और उस field को एक क्रमबद्ध करने योग्य index key में encode कर सकते हैं।
- आपको यह पता लगाना है कि कौन सा shard एक रिकॉर्ड रखता है जब shard key वह नहीं जो कॉलरों के पास है।

## कब उपयोग न करें

- आपका डेटाबेस पहले से secondary indexes देता है जो आपकी ज़रूरतें पूरी करते हैं। उन्हें उपयोग करें; डेटाबेस उन्हें आपके लिए सुसंगत रखता है, अक्सर atomically।
- डेटा बहुत बार बदलता है, विशेष रूप से indexed fields। हर बदलाव हर index में एक delete और एक insert बनता है, और ऊपरी भार read बचत से अधिक हो सकता है।
- indexed field की बहुत कम cardinality है, जैसे अरबों पंक्तियों में एक boolean या एक पाँच-मान स्थिति। हर index key एक विशाल सूची रखने वाला एक गर्म partition बनती है; एक दूसरा घटक (store ID, तारीख़ bucket) जोड़ें या एक अलग दृष्टिकोण उपयोग करें।
- queries तदर्थ और अप्रत्याशित हैं, जैसे विश्लेषक अन्वेषण या पूर्ण-पाठ खोज। [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) से भरा एक analytics भंडार या एक खोज engine उपयोग करें।
- आपको रिकॉर्ड और उसके index के बीच सख़्त, atomic सुसंगतता चाहिए और आपका भंडार बहु-key ट्रांज़ैक्शन नहीं दे सकता। आप भंडार से लड़ते रहेंगे।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| पूरे scans को एकल-partition reads में बदलता है | हर write कई writes बनता है |
| बिना secondary index समर्थन वाले भंडारों पर काम करता है | atomic बहु-key writes के बिना index और मुख्य table अलग हो सकते हैं |
| denormalized प्रविष्टियाँ एक read से queries का उत्तर दे सकती हैं | दोहराए डेटा को हर जगह अपडेट करना होगा जहाँ वह रहता है |
| क्रमबद्ध करने योग्य index keys कुशल range queries सक्षम करती हैं | हर नए query आकार को एक नया index और एक backfill चाहिए |
| हर index को अपने पहुँच पैटर्न के लिए partition किया जा सकता है | कम-cardinality keys गर्म partitions बनाती हैं |

केंद्रीय तनाव read गति बनाम write लागत और सटीकता है। हर index एक query को सस्ता और हर write को अधिक महँगा और अधिक नाज़ुक बनाता है। index समूह को छोटा और वास्तविक queries से संचालित रखें, सबसे कम denormalized आकार चुनें जो आपका latency लक्ष्य पूरा करे, और प्रति index तय करें कि क्या पाठकों को मुख्य table के विरुद्ध सत्यापित करना होगा या वे संक्षिप्त बासीपन सह सकते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **writes को जानबूझकर क्रमबद्ध करें।** पहले मुख्य रिकॉर्ड लिखें, फिर indexes, ताकि विफलताएँ कुछ भी नहीं की ओर इशारा करने वाली प्रविष्टियों के बजाय लापता या बासी प्रविष्टियाँ पैदा करें। या एक outbox के ज़रिए लिखें और एक उपभोक्ता को asynchronously indexes अपडेट करने दें।
- **जहाँ उपलब्ध हों वहाँ ट्रांज़ैक्शन उपयोग करें।** कुछ भंडार सीमाओं के भीतर बहु-item ट्रांज़ैक्शन की अनुमति देते हैं, जैसे DynamoDB transactions या एक partition के भीतर Azure Table storage entity group transactions। उन्हें उपयोग करें जब index और रिकॉर्ड एक partition साझा कर सकें या सीमाएँ अनुमति दें।
- **index अपडेट idempotent बनाएँ।** नियतात्मक keys उपयोग करें ताकि एक पुनःप्रयास किया अपडेट दोहराने के बजाय overwrite करे।
- **पृष्ठभूमि में मिलान करें।** एक आवधिक job जो index प्रविष्टियों की मुख्य table से तुलना करता है उपयोगकर्ताओं से पहले अनाथ और बासी कॉपियाँ खोजता है।
- **नए indexes को सुरक्षित रूप से backfill करें।** पहले दोहरा-लेखन शुरू करें, फिर index भरने के लिए मौजूदा डेटा scan करें, फिर पाठकों को बदलें।
- **गर्म keys से बचें।** एक bucket प्रत्यय जोड़कर और सभी buckets को query करके कम-cardinality मानों को फैलाएँ।
- **प्रबंधित विकल्पों पर विचार करें।** DynamoDB global secondary indexes और Cassandra के storage-attached indexes आपके लिए सूचकांक तालिकाएँ बनाए रखते हैं, आमतौर पर eventual consistency के साथ।

## ज्ञात उपयोग

- अमेज़न DynamoDB global secondary indexes प्रबंधित सूचकांक तालिकाएँ हैं, सर्विस द्वारा asynchronously बनाए रखी गईं, अपनी partition keys और sort keys के साथ।
- माइक्रोसॉफ़्ट का Azure Table storage डिज़ाइन मार्गदर्शन intra-partition और inter-partition secondary index पैटर्नों और गैर-key गुणों पर query करने के लिए एक “index entities” पैटर्न का वर्णन करता है।
- अपाचे कैसेंड्रा डेटा मॉडलिंग मार्गदर्शन query-विशिष्ट tables को प्राथमिकता देता है, जो query के predicate से keyed हाथ से बनाए रखी सूचकांक तालिकाएँ हैं।
- अपाचे ल्यूसीन जैसे खोज engines [inverted indexes](https://en.wikipedia.org/wiki/Inverted_index) बनाते हैं, एक document के हर पद पर लागू वही विचार।

## संबंधित पैटर्न

- [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/): joins और समुच्चयों सहित query परिणाम पहले से गणना करता है; एक सूचकांक तालिका केवल keys को रिकॉर्डों पर map करती है।
- [शार्डिंग](../शार्डिंग/): डेटा को भंडारों में विभाजित करता है; एक lookup-शैली सूचकांक तालिका रिकॉर्ड कर सकती है कि कौन सा shard हर key रखता है।
- [डीनॉर्मलाइज़ेशन](../डीनॉर्मलाइज़ेशन/): read गति के लिए डेटा कॉपी करना, जिसे पूरी और आंशिक रूप से denormalized index प्रविष्टियाँ लागू करती हैं।
- [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/): read मॉडलों को write मॉडल से अलग करता है; सूचकांक तालिकाएँ एक सरल प्रकार का read मॉडल हैं।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/): मुख्य table की बदलाव धारा से सूचकांक तालिकाओं को अपडेट रखने का एक विश्वसनीय तरीक़ा।
- [कैश-असाइड](../कैश-असाइड/): reads तेज़ करने का एक और तरीक़ा, हर write पर एक index बनाए रखने के बजाय माँग पर परिणाम cache करके।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Index Table pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/index-table>
- Alex Homer, John Sharp, Larry Brader, Masashi Narumoto, और Trent Swanson, *Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*, Microsoft patterns & practices, 2014।
- Microsoft, “Design patterns for Azure Table storage”, Microsoft Learn। <https://learn.microsoft.com/en-us/azure/storage/tables/table-storage-design-patterns>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। अध्याय 6 secondary indexes को document और term के अनुसार partition करने पर चर्चा करता है। <https://dataintensive.net/>
- Amazon Web Services, “Using Global Secondary Indexes in DynamoDB”, Amazon DynamoDB Developer Guide। <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GSI.html>
- Microsoft, “Materialized View pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/materialized-view>
- Microsoft, “Sharding pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/sharding>
- Wikipedia, “Database index”। <https://en.wikipedia.org/wiki/Database_index>
