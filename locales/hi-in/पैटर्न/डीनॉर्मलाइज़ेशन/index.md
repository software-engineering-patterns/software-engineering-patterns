---
title: डीनॉर्मलाइज़ेशन
slug: डीनॉर्मलाइज़ेशन
category: data
kind: pattern
summary: जान-बूझकर डेटा की अतिरिक्त प्रतियाँ या पहले से गणना किए समुच्चय संग्रहीत करें ताकि महत्वपूर्ण reads महँगे joins और गणनाओं से बचें।
aliases:
  - डीनॉर्मलाइज़ेशन
  - विसामान्यीकरण
  - विसामान्यीकृत स्कीमा
  - Denormalization
  - Denormalized schema
tags:
  - data-modeling
  - performance
  - databases
  - read-optimization
related:
  - मटीरियलाइज़्ड-व्यू
  - इंडेक्स-टेबल
  - सिंगल-टेबल-डिज़ाइन
  - स्टार-स्कीमा
  - कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन
  - चेंज-डेटा-कैप्चर
  - रीड-थ्रू-कैश
  - बिज़ी-डेटाबेस
---
# डीनॉर्मलाइज़ेशन

## सारांश

denormalization उद्देश्य से एक schema में अतिरेक जोड़ता है: एक column को दूसरी table में कॉपी करना, एक पहले से गणना किया योग संग्रहीत करना, या संबंधित records को एक document के अंदर embed करना। मायने रखने वाले reads सस्ते होते हैं क्योंकि वे अब query समय पर join या समुच्चय नहीं करते। बदले में, हर write को प्रतियों को क़दम में रखना होगा, और एक bug या आंशिक विफलता उन्हें असहमत छोड़ सकती है।

## अन्य नाम

विसामान्यीकृत स्कीमा (denormalized schema)। document और wide-column डेटाबेस में वही विचार आमतौर पर embedding या query-first मॉडलिंग कहलाता है, और analytics में यह star schema जैसे dimensional मॉडलों में बना होता है।

## उद्देश्य

संग्रहीत डेटा को उन reads के इर्द-गिर्द आकार दें जिन्हें तेज़ होना चाहिए, कम joins, कम round-trips, और सस्ते समुच्चयों के लिए अतिरिक्त भंडारण और अधिक जटिल writes का सौदा करके, जबकि हर अतिरिक्त मान के लिए सत्य का एक स्पष्ट रूप से पहचाना स्रोत रखते हुए।

## समस्या

एक ऑनलाइन स्टोर ऑर्डर्स को एक अच्छी तरह [normalized](https://en.wikipedia.org/wiki/Database_normalization) relational schema में रखता है: `customers`, `orders`, `order_lines`, `products`, `shipments`। हर तथ्य ठीक एक जगह रहता है। यह सहीपन के लिए बढ़िया है, और launch पर ठीक था।

दो वर्ष बाद, “My orders” पृष्ठ home पृष्ठ के बाद सबसे अधिक देखा जाने वाला पृष्ठ है। यह हर ऑर्डर को ग्राहक के display नाम, items की संख्या, ऑर्डर योग, और नवीनतम shipment status के साथ दिखाता है। 20 ऑर्डर्स का एक पृष्ठ उत्पन्न करने के लिए पाँच tables join करने, पंक्ति राशियों का योग करने, और एक window फ़ंक्शन के साथ प्रति ऑर्डर सबसे हाल का shipment चुनने की ज़रूरत है। शिखर पर, वह query प्रति सेकंड हज़ारों बार चलती है और 99वें percentile पर 80 ms लेती है। admin dashboard “इस सप्ताह $500 से अधिक के ऑर्डर” के लिए वही समुच्चय करता है, लाखों पंक्तियाँ scan करते हुए।

indexes मदद करते हैं, फिर मदद करना बंद कर देते हैं: लागत समुच्चय और joins में है, पंक्तियाँ खोजने में नहीं। पृष्ठ के सामने एक cache दोहराई visits के लिए मदद करता है और एक ऑर्डर बदलने के बाद पहले view के लिए कुछ नहीं करता, जो ठीक तब है जब ग्राहक देखते हैं। schema तथ्यों को एक बार लिखने के लिए अनुकूलित है; workload तथ्यों के उन्हीं संयोजनों को बार-बार पढ़ने से हावी है।

## संदर्भ और प्रभावी कारक

- **reads और writes के बहुत अलग आकार हैं।** प्रति ऑर्डर मुट्ठी भर writes, सैकड़ों reads।
- **बड़े पैमाने पर joins और समुच्चय वास्तविक समय लेते हैं**, और लागत डेटा मात्रा के साथ बढ़ती है।
- **सहीपन प्रतियों के सहमत होने पर निर्भर करता है।** अगर `orders.total_cents` अपनी पंक्तियों के योग से असहमत है, तो ग्राहक ग़लत योग देखते हैं।
- **कुछ अतिरेक वास्तव में इतिहास है।** एक ऑर्डर पंक्ति पर मूल्य तब नहीं बदलना चाहिए जब product मूल्य बाद में बदले; वह प्रति एक snapshot है, cache नहीं।
- **कुछ भंडार बिल्कुल join नहीं कर सकते।** कई key-value, document, और wide-column डेटाबेस denormalization को एक अनुकूलन के बजाय डिफ़ॉल्ट बनाते हैं।
- **हर प्रति को एक स्वामी चाहिए।** सत्य के एक स्पष्ट स्रोत और एक अपडेट पथ के बिना, अतिरिक्त डेटा भटकता है।

## समाधान

मायने रखने वाले reads की पहचान करें, और उन reads को ज़रूरी डेटा उसी आकार में संग्रहीत करें जिसकी उन्हें ज़रूरत है, भले ही वह कहीं और रखे डेटा को दोहराए। फिर write पथ को, जहाँ संभव हो उसी transaction के अंदर, प्रतियों को सही रखने के लिए ज़िम्मेदार बनाएँ।

denormalization के सामान्य रूप:

- **कॉपी किए गुण।** `orders` पर `customer_display_name` संग्रहीत करें ताकि ऑर्डर सूची `customers` को join न करे।
- **पहले से गणना किए समुच्चय।** `orders` पर `item_count` और `total_cents` संग्रहीत करें, पंक्तियाँ बदलने पर बनाए रखे गए।
- **नवीनतम-स्थिति columns।** read समय पर सबसे नया shipment खोजने के बजाय `orders` पर `latest_shipment_status` संग्रहीत करें।
- **Embedding।** एक document भंडार में, ऑर्डर पंक्तियों को ऑर्डर document के अंदर रखें।
- **पहले से joined tables।** analytics के लिए dimensions को fact tables में सपाट करें, जैसा एक [स्टार स्कीमा](../स्टार-स्कीमा/) एक अनुशासित तरीक़े से करता है।

प्रतिभागी हैं:

- **सत्य का स्रोत**: normalized table या column जो हर तथ्य का स्वामी है।
- **अतिरिक्त प्रति**: denormalized column, समुच्चय, या embedded record।
- **रखरखाव पथ**: वह कोड, trigger, या pipeline जो स्रोत बदलने पर प्रतियाँ अपडेट करता है।
- **मिलानकर्ता**: एक आवधिक जाँच जो भटकाव का पता लगाती और मरम्मत करती है।

आप क्या कर रहे हैं इसके बारे में सटीक रहें, क्योंकि कई catalog प्रविष्टियाँ पास बैठी हैं। एक [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/) एक अलग संरचना में रखा denormalized डेटा है जिसे डेटाबेस या एक pipeline आपके लिए बनाए रखता है, और इसे किसी भी समय स्रोत से फिर से बनाया जा सकता है। एक [इंडेक्स टेबल](../इंडेक्स-टेबल/) एक अलग lookup key का समर्थन करने के लिए डेटा दोहराता है। [सिंगल-टेबल डिज़ाइन](../सिंगल-टेबल-डिज़ाइन/) एक चरम, NoSQL-विशिष्ट denormalization रणनीति है। denormalization, इस प्रविष्टि में, आपके प्राथमिक schema में अतिरेक डालने और स्वयं उसे बनाए रखने की सामान्य तकनीक है।

## संरचना

```mermaid
flowchart LR
    W[Write: add order line] --> TX{{Single transaction}}
    TX --> L[(order_lines: source of truth)]
    TX --> O[(orders: item_count, total_cents copies)]
    R[Read: My orders page] --> O
    REC[Nightly reconciler] -. compares .-> L
    REC -. repairs .-> O
```

write पथ सत्य के स्रोत और अतिरिक्त columns को एक साथ अपडेट करता है। गर्म read केवल `orders` table को छूता है। एक मिलानकर्ता स्वतंत्र रूप से स्रोत से समुच्चयों की फिर से गणना करता है और भटकी किसी भी पंक्ति की मरम्मत करता है, जो मौन दूषण को एक metric में बदलता है।

## उदाहरण

यह repository `orders` पर तीन प्रकार का अतिरेक बनाए रखता है: पंक्तियों से समुच्चय, नवीनतम shipment status, और ग्राहक का display नाम। हर बदलाव स्रोत पंक्ति के साथ एक transaction के अंदर होता है।

```typescript
interface Tx {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
  execute(sql: string, params: unknown[]): Promise<number>; // returns affected row count
}

interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

export interface OrderSummary {
  orderId: string;
  placedAt: string;
  customerDisplayName: string;
  itemCount: number;
  totalCents: number;
  latestShipmentStatus: "pending" | "shipped" | "delivered" | "returned";
}

export class OrderRepository {
  constructor(private readonly db: Database) {}

  // Hot read: one table, one index, no joins or aggregates.
  listForCustomer(customerId: string, limit = 20): Promise<OrderSummary[]> {
    return this.db.query<OrderSummary>(
      `SELECT id AS "orderId", placed_at AS "placedAt",
              customer_display_name AS "customerDisplayName",
              item_count AS "itemCount", total_cents AS "totalCents",
              latest_shipment_status AS "latestShipmentStatus"
         FROM orders WHERE customer_id = $1
        ORDER BY placed_at DESC LIMIT $2`,
      [customerId, limit],
    );
  }

  addLine(orderId: string, sku: string, quantity: number, unitPriceCents: number): Promise<void> {
    return this.db.transaction(async (tx) => {
      // unit_price_cents is a snapshot of the price at purchase time, not a cache of products.price.
      await tx.execute(
        `INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)`,
        [orderId, sku, quantity, unitPriceCents],
      );
      const updated = await tx.execute(
        `UPDATE orders
            SET item_count = item_count + $2,
                total_cents = total_cents + $3
          WHERE id = $1 AND status = 'open'`,
        [orderId, quantity, quantity * unitPriceCents],
      );
      if (updated !== 1) throw new Error(`Order ${orderId} is not open`);
    });
  }

  recordShipmentEvent(orderId: string, status: OrderSummary["latestShipmentStatus"], at: Date): Promise<void> {
    return this.db.transaction(async (tx) => {
      await tx.execute(
        `INSERT INTO shipment_events (order_id, status, occurred_at) VALUES ($1, $2, $3)`,
        [orderId, status, at],
      );
      // Only move forward in time, so late-arriving events cannot regress the copy.
      await tx.execute(
        `UPDATE orders SET latest_shipment_status = $2, latest_shipment_at = $3
          WHERE id = $1 AND (latest_shipment_at IS NULL OR latest_shipment_at < $3)`,
        [orderId, status, at],
      );
    });
  }

  renameCustomer(customerId: string, displayName: string): Promise<void> {
    return this.db.transaction(async (tx) => {
      await tx.execute(`UPDATE customers SET display_name = $2 WHERE id = $1`, [customerId, displayName]);
      await tx.execute(`UPDATE orders SET customer_display_name = $2 WHERE customer_id = $1`, [customerId, displayName]);
    });
  }
}
```

मिलानकर्ता सत्य के स्रोत से समुच्चयों की फिर से गणना करता है और भटकाव ठीक करता है। इसे रात में चलाएँ, और जब यह कुछ भी पाए तो alert करें, क्योंकि भटकाव का मतलब है कि एक write पथ टूटा है।

```typescript
export async function reconcileOrderTotals(db: Database, since: Date): Promise<number> {
  const drifted = await db.query<{ id: string }>(
    `SELECT o.id
       FROM orders o
       LEFT JOIN (SELECT order_id, SUM(quantity) AS qty, SUM(quantity * unit_price_cents) AS total
                    FROM order_lines GROUP BY order_id) l ON l.order_id = o.id
      WHERE o.placed_at >= $1
        AND (o.item_count <> COALESCE(l.qty, 0) OR o.total_cents <> COALESCE(l.total, 0))`,
    [since],
  );
  for (const { id } of drifted) {
    await db.transaction((tx) =>
      tx.execute(
        `UPDATE orders o
            SET item_count = COALESCE((SELECT SUM(quantity) FROM order_lines WHERE order_id = o.id), 0),
                total_cents = COALESCE((SELECT SUM(quantity * unit_price_cents) FROM order_lines WHERE order_id = o.id), 0)
          WHERE o.id = $1`,
        [id],
      ),
    );
  }
  return drifted.length; // export as a metric; anything above zero deserves a look
}
```

तीन अलग स्वादों पर ध्यान दें। `unit_price_cents` वास्तव में denormalization नहीं है: यह एक ऐतिहासिक तथ्य दर्ज करता है और इसे कभी अपडेट नहीं किया जाना चाहिए। `total_cents` एक व्युत्पन्न समुच्चय है जो हमेशा पंक्तियों के बराबर होना चाहिए। `customer_display_name` एक कॉपी किया गुण है, और `renameCustomer` इसकी लागत दिखाता है: एक नाम बदलना ग्राहक द्वारा कभी दिए हर ऑर्डर को फिर से लिखता है। 3,000 ऑर्डर्स वाले एक ग्राहक के लिए वह स्वीकार्य है; लाखों पंक्तियों द्वारा साझा एक मान के लिए नहीं होगा, और आपको join रखना चाहिए या प्रति को एक asynchronous पथ पर ले जाना चाहिए।

## कब उपयोग करें

- कुछ read पथ workload पर हावी हैं, और profiling joins या समुच्चयों को लागत के रूप में दिखाती है।
- कॉपी किया डेटा जितनी बार पढ़ा जाता है उसकी तुलना में शायद ही बदलता है, जैसे display नाम, श्रेणी labels, या बंद ऑर्डर्स पर योग।
- आपका डेटाबेस आपको ज़रूरी डेटा में join नहीं कर सकता (key-value, document, या wide-column भंडार), इसलिए आप शुरुआत से access पैटर्न के इर्द-गिर्द मॉडल करते हैं।
- आप analytics या रिपोर्टिंग tables बना रहे हैं जहाँ read गति और queries की सरलता write दक्षता से अधिक मायने रखती है।
- आप स्रोत और उसकी प्रतियों को एक transaction में रख सकते हैं, या आप एक छोटा lag सहन कर सकते हैं और आपके पास एक भरोसेमंद प्रसार पथ है।

## कब उपयोग न करें

- आपने एक read समस्या नहीं मापी है। अच्छे indexes वाले normalized schemas बहुत आगे जाते हैं; वहाँ से शुरू करें।
- कॉपी किया मान अक्सर बदलता है और कई पंक्तियों में कॉपी होता है, इसलिए हर बदलाव एक महँगे अपडेट में फैलता है।
- सहीपन आवश्यकताएँ सख़्त हैं और आप स्रोत और प्रतियों को परमाणु रूप से अपडेट या उन्हें भरोसेमंद रूप से मिला नहीं सकते।
- एक [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/) या एक [रीड-थ्रू कैश](../रीड-थ्रू-कैश/) प्राथमिक schema बदले बिना वही read गति देगा।
- कई टीमें या सेवाएँ उन्हीं tables में लिखती हैं। हर लेखक को हर प्रति के बारे में जानना होगा, जो शायद ही कभी वास्तविकता के संपर्क में बचता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| गर्म reads joins और समुच्चयों से बचते हैं, अक्सर परिमाण के एक क्रम से | हर write पथ को प्रतियाँ अपडेट करनी होंगी, और एक भूलना आसान है |
| queries सरल और index करने में आसान बनती हैं | प्रतियाँ भटक सकती हैं, स्वयं का खंडन करने वाला डेटा उत्पन्न करते हुए |
| उन भंडारों में काम करता है जो joins का समर्थन नहीं करते | अतिरिक्त भंडारण और चौड़ी पंक्तियाँ |
| समुच्चय scan किए बिना read समय पर उपलब्ध हैं | व्यापक रूप से कॉपी किए मानों के अपडेट कई पंक्तियों में फैलते हैं |
| snapshot columns वह इतिहास पकड़ते हैं जो normalized मॉडल खो देगा | schema बदलाव अधिक जगहें छूते हैं, और मॉडल नए लोगों के लिए समझना कठिन है |

केंद्रीय तनाव निर्माण द्वारा [referential integrity](https://en.wikipedia.org/wiki/Referential_integrity) और डिज़ाइन द्वारा read प्रदर्शन के बीच है। एक normalized schema असंगति को असंभव बनाता है क्योंकि हर तथ्य एक बार संग्रहीत होता है। एक denormalized schema तथ्यों को कई बार संग्रहीत करके कुछ reads को सस्ता बनाता है, और असंगति को संभव बनाता है। मापे गए गर्म पथों के लिए संकीर्ण रूप से denormalize करें, हर प्रति के सत्य के स्रोत को स्पष्ट रखें, जहाँ कर सकें उसी transaction में प्रतियाँ अपडेट करें, और जो नहीं कर सकते उसे मिलाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हर प्रति के लिए सत्य के स्रोत का नाम दें**, schema टिप्पणियों या एक डिज़ाइन दस्तावेज़ में। अगर दो columns दोनों “वह” मान हो सकते हैं, तो आपको दो उत्तर मिलेंगे।
- **उसी-transaction रखरखाव पसंद करें।** यह प्रतियों को ठीक सही रखने का एकमात्र तरीक़ा है। डेटाबेस triggers यह कर सकते हैं, application डेवलपरों से तर्क छिपाने की क़ीमत पर।
- **चौड़े फैलाव के लिए asynchronous प्रसार उपयोग करें।** सेवाओं में या बड़ी पंक्ति गिनतियों में प्रतियों के लिए, [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) या domain इवेंट्स के साथ प्रसार करें और एक छोटा lag स्वीकार करें।
- **snapshots को caches से अलग करें।** चुकाया गया मूल्य या भेजा गया पता जमा होना चाहिए; एक display नाम शायद स्रोत का अनुसरण करना चाहिए। लिखें कि कौन सा कौन है।
- **क्रम से बाहर अपडेट से बचाव करें** timestamps या versions के साथ, जैसा `recordShipmentEvent` करता है।
- **मिलाएँ और alert करें।** एक निर्धारित job जो स्रोत से प्रतियों की फिर से गणना करता है सस्ता बीमा है और उन bugs को पकड़ता है जो tests से छूट जाते हैं।
- **केवल reads नहीं, write पथ टेस्ट करें।** स्रोत को छूने वाले हर ऑपरेशन के लिए, assert करें कि बाद में प्रतियाँ मेल खाती हैं।

## ज्ञात उपयोग

- डायमेंशनल data warehouses वर्णनात्मक गुणों को dimension tables में denormalize करते हैं, राल्फ़ किम्बल के दृष्टिकोण का अनुसरण करते हुए, ताकि विश्लेषणात्मक queries को कम joins चाहिए।
- अपाचे Cassandra का डेटा मॉडलिंग मार्गदर्शन query-संचालित है: आप प्रति query एक table डिज़ाइन करते हैं और tables में डेटा दोहराते हैं।
- एज़्योर Cosmos DB और MongoDB दस्तावेज़ीकरण संबंधित डेटा को एक अकेले document में embed करने की सिफ़ारिश करते हैं जब वह साथ पढ़ा जाता है और आकार में सीमित है।
- अमेज़न DynamoDB उपयोगकर्ता आमतौर पर [सिंगल-टेबल डिज़ाइन](../सिंगल-टेबल-डिज़ाइन/) के साथ मॉडल करते हैं, संबंधित items को साझा partition keys के तहत एक साथ संग्रहीत करते हुए।
- कई relational applications counter caches रखते हैं, जैसे एक post पर एक टिप्पणी गिनती; Ruby on Rails अपने `counter_cache` विकल्प के साथ सीधे इसका समर्थन करता है।

## संबंधित पैटर्न

- [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/): प्राथमिक schema के बजाय एक अलग, फिर से बनाने योग्य संरचना में बनाए रखा denormalized डेटा।
- [इंडेक्स टेबल](../इंडेक्स-टेबल/): एक विशिष्ट अतिरेक जो एक द्वितीयक key द्वारा lookups का समर्थन करता है।
- [सिंगल-टेबल डिज़ाइन](../सिंगल-टेबल-डिज़ाइन/): key-value और document भंडारों में अपने तार्किक अंत तक ले जाया गया denormalization।
- [स्टार स्कीमा](../स्टार-स्कीमा/): analytics के लिए अनुशासित denormalization।
- [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/): write और read मॉडलों को अलग करता है, ताकि read मॉडल स्वतंत्र रूप से denormalized हो सके।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/): स्रोत बदलावों को denormalized प्रतियों तक asynchronously प्रसारित करता है।
- [रीड-थ्रू कैश](../रीड-थ्रू-कैश/): एक विकल्प जो schema बदले बिना reads तेज़ करता है।
- [बिज़ी डेटाबेस](../बिज़ी-डेटाबेस/): वह anti-pattern जिसकी ओर अत्यधिक query-समय गणना ले जा सकती है।

## संदर्भ और आगे पढ़ने के लिए

- E. F. Codd, “A Relational Model of Data for Large Shared Data Banks”, *Communications of the ACM* 13(6), 1970। normalization का मूल। <https://doi.org/10.1145/362384.362685>
- Ralph Kimball और Margy Ross, *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*, तीसरा संस्करण, Wiley, 2013। <https://www.wiley.com/en-us/The+Data+Warehouse+Toolkit%3A+The+Definitive+Guide+to+Dimensional+Modeling%2C+3rd+Edition-p-9781118530801>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। अध्याय 2 normalization, denormalization, और document मॉडलों पर चर्चा करता है। <https://dataintensive.net/>
- Pramod J. Sadalage और Martin Fowler, *NoSQL Distilled: A Brief Guide to the Emerging World of Polyglot Persistence*, Addison-Wesley, 2012। <https://martinfowler.com/books/nosql.html>
- Microsoft, “Data modeling in Azure Cosmos DB”, Microsoft Learn। <https://learn.microsoft.com/en-us/azure/cosmos-db/modeling-data>
- Apache Cassandra दस्तावेज़ीकरण, डेटा मॉडलिंग का “Introduction”। <https://cassandra.apache.org/doc/latest/cassandra/developing/data-modeling/intro.html>
- Microsoft, “Materialized View pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/materialized-view>
- Wikipedia, “Denormalization”। <https://en.wikipedia.org/wiki/Denormalization>
