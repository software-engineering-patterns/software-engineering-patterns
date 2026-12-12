---
title: इवेंट-कैरिड स्टेट ट्रांसफ़र
slug: इवेंट-कैरिड-स्टेट-ट्रांसफ़र
category: distributed-systems
kind: pattern
summary: ऐसे इवेंट प्रकाशित करें जो एक बदली इकाई की पूरी प्रासंगिक स्टेट ढोते हैं, ताकि उपभोक्ता अपनी स्थानीय कॉपी रखें और स्रोत सर्विस को कभी वापस कॉल न करना पड़े।
aliases:
  - इवेंट-वाहित स्टेट हस्तांतरण
  - इवेंट-कैरिड स्टेट ट्रांसफ़र
  - Event-Carried State Transfer
  - ECST
  - Fat events
  - State transfer events
tags:
  - distributed-systems
  - microservices
  - event-driven
  - data-replication
  - availability
related:
  - ट्रांज़ैक्शनल-आउटबॉक्स
  - डोमेन-इवेंट
  - इवेंट-सोर्सिंग
  - कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन
  - मटीरियलाइज़्ड-व्यू
  - चेंज-डेटा-कैप्चर
  - डेटाबेस-पर-सर्विस
  - डीनॉर्मलाइज़ेशन
---
# इवेंट-कैरिड स्टेट ट्रांसफ़र

## सारांश

Event-Carried State Transfer (ECST) में, कुछ डेटा की मालिक एक सर्विस हर बार उस डेटा के बदलने पर एक इवेंट प्रकाशित करती है, और इवेंट केवल उसकी ओर एक संकेतक के बजाय नई स्टेट स्वयं ढोता है। उपभोक्ता जिन हिस्सों की परवाह करते हैं उन्हें एक स्थानीय replica में संग्रहीत करते हैं और उससे सीधे पढ़ते हैं। वे अब request समय पर मालिक को कॉल नहीं करते, इसलिए मालिक के धीमे या बंद होने पर वे काम करते रहते हैं, थोड़ा बासी हो सकने वाला डेटा पढ़ने के बदले में।

## अन्य नाम

ईसीएसटी (ECST), मोटे इवेंट (fat events), स्टेट हस्तांतरण इवेंट (state transfer events)। Martin Fowler ने अपने 2017 के लेख “What do you mean by 'Event-Driven'?” में पैटर्न का नाम रखा, जहाँ वे इसकी तुलना Event Notification, Event Sourcing, और CQRS से करते हैं।

## उद्देश्य

सर्विसों को synchronous queries के बिना दूसरी सर्विस के स्वामित्व वाला डेटा उपयोग करने दें, उस डेटा को ऐसे इवेंट से प्रतिकृत करके जो एक स्थानीय कॉपी अपडेट करने लायक़ आत्मनिर्भर हों।

## समस्या

एक ऑर्डर सर्विस को जब भी वह एक ऑर्डर बनाती है, एक packing slip छापती है, या एक छूट की गणना करती है, ग्राहक का नाम, shipping पता, और loyalty स्तर चाहिए। ग्राहक सर्विस उस डेटा की मालिक है। सीधा डिज़ाइन एक synchronous HTTP कॉल है: हर ऑर्डर पर, ग्राहक सर्विस से ग्राहक `cus-311` के लिए पूछो।

यह तब तक काम करता है जब तक नहीं करता। ऑर्डर सर्विस की उपलब्धता अब ग्राहक सर्विस की उपलब्धता से सीमित है: अगर ग्राहक एक तैनाती के लिए बंद है, तो कोई checkout नहीं कर सकता। latency जुड़ती है, क्योंकि हर ऑर्डर एक अतिरिक्त नेटवर्क round trip चुकाता है। भार भी जुड़ता है: ऑर्डरों में एक बिक्री उछाल ग्राहक lookups में एक बिक्री उछाल बन जाता है, और ग्राहक टीम को ऐसे ट्रैफ़िक के लिए बढ़ना पड़ता है जो वह नहीं बनाती। एक दर्जन और उपभोक्ता (shipping, billing, marketing, support) जोड़ें और ग्राहक सर्विस एक गर्म स्थान बन जाती है जिस पर हर दूसरी टीम runtime पर निर्भर है।

अलगाव की ओर एक पहला क़दम है जब भी डेटा बदले एक पतला इवेंट, `CustomerAddressChanged { customerId }`, प्रकाशित करना। यह Event Notification है: इवेंट कहता है कि कुछ हुआ, और रुचि रखने वाले उपभोक्ता विवरण लाने के लिए वापस कॉल करते हैं। यह polling हटाता है, लेकिन callback ठीक वही runtime निर्भरता फिर से लाता है जिससे आप बचने की कोशिश कर रहे थे, और इवेंट का एक उछाल callbacks का एक उछाल पैदा करता है।

## संदर्भ और प्रभावी कारक

- **हर सर्विस अपने डेटा की मालिक है।** दूसरी सर्विसें इसका डेटाबेस सीधे नहीं पढ़ सकतीं ([डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/) देखें)।
- **runtime युग्मन उपलब्धता को चोट पहुँचाता है।** हर synchronous निर्भरता विफलता संभावनाओं को गुणा करती है और latency जोड़ती है।
- **कई उपभोक्ताओं को एक ही संदर्भ डेटा चाहिए।** ग्राहक, products, और क़ीमतें बदलने से कहीं अधिक बार पढ़ी जाती हैं।
- **बासीपन अक्सर सहनीय है।** दो सेकंड पुराना एक shipping पता एक packing slip के लिए ठीक है; दो सेकंड पुराना एक account शेष एक निकासी के लिए ठीक नहीं हो सकता।
- **इवेंट schemas अनुबंध हैं।** एक इवेंट में अधिक डेटा डालना उसे अधिक उपयोगी और बदलने में अधिक महँगा भी बनाता है।
- **उपभोक्ता देर से जुड़ते हैं।** एक नई सर्विस को सभी मौजूदा ग्राहकों की वर्तमान स्टेट चाहिए, केवल अब से बदलाव नहीं।

## समाधान

स्रोत सर्विस से ऐसे इवेंट प्रकाशित करवाएँ जो उपभोक्ताओं को चाहिए स्टेट ढोते हैं। जब एक ग्राहक बदलता है, तो एक `CustomerUpdated` इवेंट प्रकाशित करें जिसमें ग्राहक की ID, एक एकरस रूप से बढ़ता वर्ज़न, और दूसरी सर्विसों द्वारा उपयोग किए फ़ील्डों का पूरा वर्तमान snapshot शामिल हो: नाम, पते, स्तर, इत्यादि। [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) या [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) उपयोग करें ताकि हर commit हुआ बदलाव एक इवेंट पैदा करे।

हर उपभोक्ता सदस्यता लेता है, अपनी ज़रूरतों के आकार की एक स्थानीय table रखता है (किसी और के डेटा का एक [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/)), और हर इवेंट से उस table को अपडेट करता है। क्योंकि इवेंट एक delta के बजाय एक पूरा snapshot ढोता है, एक उपभोक्ता उसे एक सरल upsert से लागू कर सकता है और उस वर्ज़न से पुराना कोई भी इवेंट छोड़ सकता है जो उसके पास पहले से है। reads स्थानीय table पर पड़ते हैं, कभी स्रोत पर नहीं।

देर से जुड़ने वालों के लिए, उपभोक्ताओं को पूरी वर्तमान स्टेट पाने का एक तरीक़ा दें: एक log-compacted topic जो प्रति key नवीनतम इवेंट रखता है (Apache Kafka इसका समर्थन करता है), एक bulk export endpoint, या इवेंट भंडार का एक replay।

प्रतिभागी हैं:

- **स्रोत सर्विस**: डेटा की मालिक है और हर बदलाव पर एक स्टेट-वाहक इवेंट प्रकाशित करती है।
- **स्टेट इवेंट**: इकाई ID, वर्ज़न, और साझा फ़ील्डों का एक snapshot।
- **इवेंट channel**: एक [publish-subscribe](https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern) topic, आदर्श रूप से इकाई ID से key और compact किया।
- **उपभोक्ता replica**: एक स्थानीय, उपभोक्ता-स्वामित्व वाला भंडार जिसमें केवल वे फ़ील्ड हैं जिनकी उस उपभोक्ता को ज़रूरत है।
- **उपभोक्ता लॉजिक**: सामान्य request प्रबंधन के दौरान replica पढ़ता है।

## संरचना

```mermaid
flowchart LR
    CS[Customer service] -->|commit + outbox| CDB[(Customer DB)]
    CS -->|CustomerUpdated, full snapshot, v7| T[[customers topic, compacted by ID]]
    T --> OS[Order service]
    T --> SS[Shipping service]
    OS -->|upsert if newer| OR[(Order DB: customer replica)]
    SS -->|upsert if newer| SR[(Shipping DB: address replica)]
    U[Checkout request] --> OS
    OS -->|local read| OR
```

ग्राहक सर्विस एक बदलाव commit करती है और एक snapshot इवेंट प्रकाशित करती है। हर उपभोक्ता snapshot को अपनी replica पर लागू करता है, जो उसके पास पहले से है उससे पुराना कुछ भी अनदेखा करते हुए। एक checkout request पूरी तरह ऑर्डर सर्विस और उसके डेटाबेस द्वारा परोसा जाता है, ग्राहक सर्विस को छुए बिना।

## उदाहरण

ग्राहक सर्विस आत्मनिर्भर snapshots प्रकाशित करती है, और ऑर्डर सर्विस केवल अपनी ज़रूरत के फ़ील्डों वाली एक replica रखती है, एक वर्ज़न जाँच से रक्षित ताकि फिर से डिलीवर हुए या क्रम से बाहर इवेंट उसे पीछे न ले जा सकें।

```typescript
// Published contract, versioned independently of the customer service's tables.
interface CustomerUpdatedV1 {
  type: "CustomerUpdated";
  schemaVersion: 1;
  customerId: string;
  version: number; // increments on every change to this customer
  occurredAt: string;
  snapshot: {
    displayName: string;
    email: string;
    loyaltyTier: "standard" | "silver" | "gold";
    defaultShippingAddress: {
      line1: string;
      line2?: string;
      city: string;
      postalCode: string;
      country: string;
    } | null;
  };
}

interface QueryResult<R> { rows: R[]; rowCount: number | null }
interface SqlClient {
  query<R = unknown>(text: string, params?: unknown[]): Promise<QueryResult<R>>;
}

// Order service: a narrow local replica of customer data.
export class CustomerReplica {
  constructor(private readonly db: SqlClient) {}

  async apply(event: CustomerUpdatedV1): Promise<"applied" | "stale"> {
    const { customerId, version, snapshot } = event;
    const result = await this.db.query(
      `INSERT INTO customer_replica (customer_id, version, display_name, loyalty_tier, shipping_address)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (customer_id) DO UPDATE
         SET version = EXCLUDED.version,
             display_name = EXCLUDED.display_name,
             loyalty_tier = EXCLUDED.loyalty_tier,
             shipping_address = EXCLUDED.shipping_address
       WHERE customer_replica.version < EXCLUDED.version`,
      [customerId, version, snapshot.displayName, snapshot.loyaltyTier, JSON.stringify(snapshot.defaultShippingAddress)],
    );
    return result.rowCount === 0 ? "stale" : "applied";
  }

  async find(customerId: string): Promise<OrderCustomerView | undefined> {
    const { rows } = await this.db.query<{
      display_name: string;
      loyalty_tier: OrderCustomerView["loyaltyTier"];
      shipping_address: OrderCustomerView["shippingAddress"];
    }>(
      `SELECT display_name, loyalty_tier, shipping_address FROM customer_replica WHERE customer_id = $1`,
      [customerId],
    );
    const row = rows[0];
    return row && { customerId, displayName: row.display_name, loyaltyTier: row.loyalty_tier, shippingAddress: row.shipping_address };
  }
}

interface OrderCustomerView {
  customerId: string;
  displayName: string;
  loyaltyTier: CustomerUpdatedV1["snapshot"]["loyaltyTier"];
  shippingAddress: CustomerUpdatedV1["snapshot"]["defaultShippingAddress"];
}
```

ऑर्डर सर्विस topic की सदस्यता लेती है और checkout पर replica उपयोग करती है। ध्यान दें कि कोई कोड पथ ग्राहक सर्विस को कॉल नहीं करता।

```typescript
declare const orderDb: SqlClient;
declare function subscribe<T>(topic: string, handler: (event: T) => Promise<void>): void;

const customers = new CustomerReplica(orderDb);

subscribe<CustomerUpdatedV1>("customers", async (event) => {
  if (event.schemaVersion !== 1) return; // unknown future versions are handled by a newer deployment
  const outcome = await customers.apply(event);
  if (outcome === "stale") console.debug(`Ignored stale v${event.version} for ${event.customerId}`);
});

const discountByTier = { standard: 0, silver: 0.05, gold: 0.1 } as const;

export async function priceCheckout(customerId: string, subtotalCents: number) {
  const customer = await customers.find(customerId);
  if (!customer) {
    // The replica has not seen this customer yet (brand-new sign-up). Fail softly.
    return { subtotalCents, discountCents: 0, shipTo: null, note: "customer details pending" };
  }
  const discountCents = Math.round(subtotalCents * discountByTier[customer.loyaltyTier]);
  return { subtotalCents, discountCents, shipTo: customer.shippingAddress, note: null };
}
```

वर्ज़न रक्षक एक साथ दो काम करता है। यह अपडेट को idempotent बनाता है, इसलिए एक फिर से डिलीवर हुआ इवेंट हानिरहित है, और यह क्रम से बाहर डिलीवरी को सुरक्षित बनाता है, क्योंकि एक पुराना snapshot कभी एक नए को ओवरराइट नहीं कर सकता। यह केवल इसलिए काम करता है क्योंकि हर इवेंट पूरा snapshot ढोता है; “स्तर gold में बदला” जैसे deltas के साथ, एक छूटा या पुनर्क्रमित इवेंट replica को भ्रष्ट करेगा।

## कब उपयोग करें

- कई सर्विसें एक ही संदर्भ डेटा (ग्राहक, products, क़ीमतें, कॉन्फ़िगरेशन) उसके बदलने से कहीं अधिक बार पढ़ती हैं।
- आप चाहते हैं कि मालिक सर्विस के धीमे, तैनात होते, या बंद होने पर उपभोक्ता उपलब्ध और तेज़ रहें।
- उपभोक्ता सेकंडों या मिनटों पुराना डेटा पढ़ना सह सकते हैं।
- उपभोक्ताओं को डेटा एक अलग आकार में, या अपने डेटा के साथ जोड़कर, चाहिए, जो एक स्थानीय replica आसान बनाती है।
- आप पहले से विश्वसनीय रूप से इवेंट प्रकाशित करते हैं, उदाहरण के लिए एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) के ज़रिए, और उनसे अधिक मूल्य पाना चाहते हैं।

## कब उपयोग न करें

- उपभोक्ताओं को निर्णय के समय नवीनतम मान पढ़ना होगा, जैसे एक निकासी से पहले account शेष जाँचना या एक दुर्लभ item की अधिक-बिक्री से पहले इन्वेंटरी। मालिक से पूछें, या मालिक को निर्णय लेने दें।
- डेटा बड़ा है, लगातार बदलता है, या उपभोक्ताओं द्वारा शायद ही पढ़ा जाता है। उसे हर जगह प्रतिकृत करना कभी-कभार की कॉल से अधिक ख़र्च करता है।
- डेटा संवेदनशील है (भुगतान विवरण, स्वास्थ्य records)। उसे कई डेटाबेस में कॉपी करना आपकी अनुपालन और उल्लंघन सतह चौड़ी करता है; केवल संदर्भ भेजें और प्राधिकरण के साथ माँग पर लाएँ।
- केवल एक उपभोक्ता डेटा पढ़ता है, कभी-कभार। एक [कैश-असाइड](../कैश-असाइड/) cache वाली एक synchronous कॉल सरल है।
- आप schema शासन में निवेश नहीं कर सकते। मोटे इवेंट एक व्यापक रूप से साझा अनुबंध बन जाते हैं, और अनियंत्रित बदलाव एक साथ कई उपभोक्ताओं को तोड़ते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| मालिक पर runtime कॉल हटाता है, उपलब्धता और latency सुधारते हुए | उपभोक्ता अंततः सुसंगत, संभवतः बासी डेटा पढ़ते हैं |
| मालिक को दूसरी सर्विसों द्वारा पैदा read भार से बचाता है | डेटा कई स्थानों पर दोहराया जाता है, भंडारण ख़र्च करते और हटाने को जटिल बनाते हुए |
| उपभोक्ता डेटा को अपनी ज़रूरतों के अनुसार ढालते हैं और उसे स्थानीय रूप से जोड़ते हैं | इवेंट एक व्यापक अनुबंध बन जाते हैं जो एक API से विकसित करने में कठिन है |
| वर्ज़न वाले snapshot इवेंट सरल, idempotent upserts हैं | देर से जुड़ने वालों को एक bootstrap पथ चाहिए (compaction, export, या replay) |
| replay हो सकने वाले logs के साथ स्वाभाविक रूप से काम करता है | संवेदनशील फ़ील्ड उन सिस्टमों में रिसते हैं जिन्हें उनकी ज़रूरत नहीं |

केंद्रीय तनाव स्वायत्तता और ताज़गी के बीच है। हर replica एक उपभोक्ता को किसी से पूछे बिना कार्य करने देती है, और हर replica एक कॉपी है जो सत्य से पीछे रहती है। फ़ील्ड दर फ़ील्ड तय करें: डेटा जो एक निर्णय को सूचित करता है (“इस पते पर ship करो”, “यह नाम दिखाओ”) अच्छी तरह प्रतिकृत होता है; डेटा जो निर्णय है (“क्या पर्याप्त पैसा है”, “क्या यह सीट ख़ाली है”) अपने मालिक के साथ रहता है। इवेंट को उन फ़ील्डों तक रखें जिनकी उपभोक्ताओं को वास्तव में ज़रूरत है, ताकि अनुबंध विकसित होने लायक़ छोटा रहे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **deltas के बजाय पूरे snapshots को प्राथमिकता दें।** snapshots अपडेट को idempotent और क्रम-सहिष्णु बनाते हैं, और एक उपभोक्ता को अगले से एक छूटे इवेंट से उबरने देते हैं।
- **प्रति इकाई एक वर्ज़न ढोएँ।** एक प्रति-इकाई counter या स्रोत का commit sequence उपभोक्ताओं को बासी इवेंट त्यागने देता है। अलग मशीनों के timestamps इसके लिए विश्वसनीय नहीं।
- **इकाई ID से विभाजित करें।** key किए partitions एक इकाई के इवेंट क्रम में रखते हैं, जो बासी अपडेट को दुर्लभ मामलों तक घटाता है।
- **bootstrap और पुनर्निर्माण की योजना बनाएँ।** इकाई ID से key किया एक log-compacted topic हर इकाई की नवीनतम स्टेट रखता है, इसलिए एक नया उपभोक्ता उसे शुरू से पढ़ सकता है। अन्यथा एक bulk export दें।
- **हटाने प्रकाशित करें।** एक इकाई हटाए जाने पर एक tombstone इवेंट भेजें, ताकि replicas उसे भूलें। यह उन गोपनीयता नियमों के लिए मायने रखता है जिन्हें मिटाना आवश्यक है।
- **schema का वर्ज़न रखें।** फ़ील्ड संगत रूप से जोड़ें, उन्हें कभी दूसरे उद्देश्य में न लगाएँ, और producers और उपभोक्ताओं के पार एक schema registry या अनुबंध टेस्ट उपयोग करें।
- **बासीपन उजागर करें।** रिकॉर्ड करें कि हर replica row अंतिम बार कब अपडेट हुई और जब एक उपभोक्ता topic से पीछे गिरे तो alert करें।
- **पड़ोसियों से अलग करें।** Event Notification केवल एक ID ढोता है और callbacks की अपेक्षा करता है; ECST स्टेट ढोता है और कोई अपेक्षा नहीं करता। [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) इवेंट को मालिक के सत्य स्रोत के रूप में संग्रहीत करता है, जबकि ECST इवेंट एक पारंपरिक डेटाबेस से एक प्रतिकृति feed हैं। [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/) read और write models को अलग करता है, अक्सर एक सर्विस के भीतर; ECST read models को सर्विसों के पार बाँटता है। एक [डोमेन इवेंट](../डोमेन-इवेंट/) एक बिज़नेस घटना का वर्णन करता है और पतला हो सकता है; एक ECST इवेंट स्टेट प्रतिकृति के लिए डिज़ाइन किया है और जानबूझकर मोटा है।

## ज्ञात उपयोग

- अपाचे काफ़्का का log compaction इसी शैली के लिए डिज़ाइन किया है: यह प्रति key नवीनतम record रखता है ताकि उपभोक्ता एक topic से पूरी स्टेट बहाल कर सकें।
- डेबेज़ियम और इसी तरह के Change Data Capture उपकरण row-स्तर बदलाव इवेंट प्रकाशित करते हैं जिनमें row की पूरी after-image शामिल होती है, जिन्हें downstream सर्विसें स्टेट हस्तांतरण इवेंट के रूप में उपयोग करती हैं।
- कई संगठन product catalogs, ग्राहक profiles, और pricing को Kafka या cloud pub/sub सर्विसों पर स्टेट-वाहक इवेंट के ज़रिए downstream सर्विसों तक प्रतिकृत करते हैं, एक प्रथा जिस पर Fowler के लेख और stream processing पर Kleppmann के काम में चर्चा है।

## संबंधित पैटर्न

- [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/): स्टेट इवेंट को उन्हें पैदा करने वाले बदलाव के साथ atomic रूप से प्रकाशित करता है।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/): मालिक के डेटाबेस से स्टेट जारी करने का एक वैकल्पिक तरीक़ा।
- [डोमेन इवेंट](../डोमेन-इवेंट/): बिज़नेस इवेंट जो पतले हो सकते हैं; ECST इवेंट डिज़ाइन से मोटे हैं।
- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): इवेंट रिकॉर्ड के सिस्टम के रूप में, एक प्रतिकृति feed के रूप में नहीं।
- [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/): अलग read models; ECST उन्हें दूसरी सर्विसों में बनाता है।
- [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/): हर उपभोक्ता की replica प्रभावी रूप से जो है।
- [डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/): वह डेटा स्वामित्व नियम जो प्रतिकृति को आवश्यक बनाता है।
- [डीनॉर्मलाइज़ेशन](../डीनॉर्मलाइज़ेशन/): read गति के लिए दोहराव का वही व्यापार, एक डेटाबेस के भीतर।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, “What do you mean by 'Event-Driven'?”, martinfowler.com, 2017। वह लेख जिसने पैटर्न का नाम रखा। <https://martinfowler.com/articles/201701-event-driven.html>
- Martin Fowler, “Event Sourcing”, martinfowler.com, 2005। <https://martinfowler.com/eaaDev/EventSourcing.html>
- Martin Fowler, “CQRS”, martinfowler.com, 2011। <https://martinfowler.com/bliki/CQRS.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, अध्याय 11, “Stream Processing”।
- Chris Richardson, *Microservices Patterns*, Manning, 2018। <https://www.manning.com/books/microservices-patterns>
- Apache Kafka दस्तावेज़ीकरण, “Log Compaction”। <https://kafka.apache.org/documentation/#compaction>
- Debezium दस्तावेज़ीकरण, “Outbox Event Router”। <https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, अध्याय 8, “Domain Events”। <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Wikipedia, “Event-driven architecture”। <https://en.wikipedia.org/wiki/Event-driven_architecture>
