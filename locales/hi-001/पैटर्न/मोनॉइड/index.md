---
title: मोनॉइड
slug: मोनॉइड
category: functional
kind: pattern
summary: दो मानों को संयोजित करने के एक associative तरीक़े और कुछ न बदलने वाले एक ख़ाली मान वाला एक type, जो आपको किसी भी संख्या में मानों को किसी भी समूहन में, समानांतर में, क्रमिक रूप से, या मशीनों के पार मिलाने देता है और हमेशा वही उत्तर देता है।
aliases:
  - मोनॉइड
  - एकाभ
  - संयोजन योग्य
  - Monoid
  - Combinable
tags:
  - functional-programming
  - algebra
  - aggregation
  - parallelism
related:
  - फ़ोल्ड
  - रिड्यूसर
  - mapreduce
  - कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप
  - एप्लिकेटिव-फ़ंक्टर
  - मोनाड
  - कंपोज़िट
  - फ़ंक्टर
---
# मोनॉइड

## सारांश

एक मोनॉइड एक type है जिसके साथ एक संयोजन ऑपरेशन और एक ख़ाली मान है। संयोजन [associative](https://en.wikipedia.org/wiki/Associative_property) होना चाहिए: `(a + b) + c` `a + (b + c)` के बराबर है। ख़ाली मान एक [identity element](https://en.wikipedia.org/wiki/Identity_element) होना चाहिए: इसे किसी भी चीज़ के साथ संयोजित करना उस चीज़ को अपरिवर्तित छोड़ता है। जोड़ के तहत संख्याएँ, जोड़ने (concatenation) के तहत strings, और append के तहत सूचियाँ monoids हैं, और वैसा ही कोई भी record है जिसके fields monoids हैं। वे दो छोटे नियम आपको काम को टुकड़ों में बाँटने, हर टुकड़े का कहीं भी सारांश बनाने, और बाद में सारांशों को आत्मविश्वास से मिलाने देने के लिए पर्याप्त हैं।

## अन्य नाम

संयोजन योग्य (combinable)। हैस्केल ऑपरेशनों को `mempty` और `<>` (पहले `mappend`) कहता है; Cats और fp-ts उन्हें `empty` और `combine` या `concat` कहते हैं। ख़ाली मान के बिना एक मोनॉइड एक [semigroup](https://en.wikipedia.org/wiki/Semigroup) है।

## उद्देश्य

वर्णन करें कि एक type के मान कैसे मिलते हैं, एक बार, एक छोटे पुनः उपयोग योग्य object के रूप में, ताकि एकत्रीकरण कोड generic, समानांतर, क्रमिक, और सही हो सके चाहे इनपुट कैसे भी समूहित या विभाजित हो।

## समस्या

400 stores वाली एक retail कंपनी एक बिक्री dashboard चाहती है: ऑर्डर गिनती, राजस्व, सबसे बड़ा एकल ऑर्डर, और पहली और अंतिम बिक्री का समय, प्रति store, प्रति क्षेत्र, प्रति दिन, और महीने के लिए। पहला कार्यान्वयन चुनी गई सीमा के लिए हर ऑर्डर load करता है और उन पर लूप करता है:

```typescript
let count = 0, revenue = 0, largest = 0, first = Infinity, last = -Infinity;
for (const o of orders) {
  count++;
  revenue += o.totalCents;
  largest = Math.max(largest, o.totalCents);
  first = Math.min(first, o.placedAt);
  last = Math.max(last, o.placedAt);
}
```

यह एक दिन पर एक store के लिए ठीक है। सभी stores में महीने के लिए इसका मतलब हर पृष्ठ load पर दसियों लाख पंक्तियाँ scan करना है। स्पष्ट सुधार प्रति store दैनिक सारांश पहले से गणना करना और उन्हें संयोजित करना है। लेकिन फिर टीम एक दूसरा, थोड़ा अलग लूप लिखती है जो सारांशों को मिलाता है, और एक तीसरा जो एक worker pool में क्षेत्रीय सारांशों को मिलाता है। उनमें से एक `largest` को शून्य के बजाय `undefined` पर आरंभ करता है। दूसरा प्रति store “औसत ऑर्डर मूल्य” की गणना करता है और फिर औसतों का औसत लेता है, जो तब ग़लत उत्तर देता है जब stores की ऑर्डर गिनतियाँ अलग हों। हर merge पथ अपने bugs के साथ अंकगणित का अपना छोटा टुकड़ा है।

## संदर्भ और प्रभावी कारक

- **डेटा एक pass के लिए बहुत बड़ा है।** आपको इसे समय, shard, या विभाजन से बाँटना और हिस्सों का सारांश बनाना होगा।
- **आंशिक परिणामों को सही ढंग से मिलना चाहिए।** दैनिक rollups को मासिक आँकड़े तक जुड़ना चाहिए; shard सारांशों को वैश्विक तक जुड़ना चाहिए।
- **समूहन आपके नियंत्रण से बाहर है।** समानांतर workers, streaming खिड़कियाँ, और पुनः प्रयास टुकड़ों को मनमाने समूहनों में संयोजित करते हैं।
- **ख़ाली इनपुट होते हैं।** आज बिना बिक्री वाले एक store को एक ऐसा सारांश उत्पन्न करना होगा जो योगों को बाधित न करे।
- **कुछ आँकड़े नहीं मिलते।** औसत, माध्यिकाएँ, और अलग गिनतियाँ अकेले उनके अंतिम मानों से संयोजित नहीं की जा सकतीं।
- **merge तर्क एक बार मौजूद होना चाहिए।** हर एकत्रीकरण पथ को वही परिभाषा उपयोग करनी चाहिए।

## समाधान

दो सदस्यों के साथ एक `Monoid<A>` परिभाषित करें: `empty: A` और `concat(x: A, y: A): A`। फिर दो नियमों पर ज़ोर दें:

1. **Associativity।** `concat(concat(x, y), z)` `concat(x, concat(y, z))` के बराबर है।
2. **Identity।** `concat(empty, x)` और `concat(x, empty)` दोनों `x` के बराबर हैं।

associativity वह है जो समानांतरता ख़रीदती है: आप एक सूची को कहीं भी बाँट सकते हैं, हर हिस्से को स्वतंत्र रूप से संयोजित कर सकते हैं, और परिणामों को संयोजित कर सकते हैं, और उत्तर एक अकेले बाएँ-से-दाएँ pass जैसा ही है। identity वह है जो ख़ाली विभाजनों का सुरक्षित संचालन ख़रीदती है और हर [फ़ोल्ड](../फ़ोल्ड/) को एक प्रारंभिक मान देती है।

छोटे monoids से बड़े बनाएँ। एक record जिसके fields हर एक monoids हैं स्वयं एक मोनॉइड है, field दर field संयोजित करता हुआ। वह मुख्य चाल है: सारांश type को ऐसे डिज़ाइन करें कि हर field मिलाने योग्य हो, और पूरा सारांश मुफ़्त में मिलाने योग्य बन जाता है।

जब एक आँकड़ा सीधे नहीं मिलता, तो कुछ ऐसा संग्रहीत करें जो मिलता है। एक औसत एक मोनॉइड नहीं है, लेकिन जोड़ी (योग, गिनती) है, और औसत अंत में गणना होता है। अलग गिनतियाँ integers के रूप में एक मोनॉइड नहीं हैं, लेकिन union के तहत sets हैं, और HyperLogLog जैसे संभाव्य sketches भी हैं।

प्रतिभागी हैं:

- **वाहक type** `A`: मिलाया जा रहा सारांश।
- **`empty`**: कुछ नहीं का तटस्थ सारांश।
- **`concat`**: associative merge।
- **एक lift फ़ंक्शन** जो एक इनपुट record को एक के सारांश में बदलता है।
- **एक fold** (`concatAll`) जो किसी भी संख्या में सारांश मिलाता है।

क्रमविनिमेयता (`concat(x, y)` `concat(y, x)` के बराबर है) एक अलग, वैकल्पिक गुण है। योग और अधिकतम में यह है; string जोड़ने में नहीं। कुछ वितरित सिस्टमों को इसकी ज़रूरत है क्योंकि वे आगमन क्रम नियंत्रित नहीं कर सकते।

## संरचना

```mermaid
flowchart TB
    O1["orders, store 17, day 1"] --> L1["summarize"]
    O2["orders, store 17, day 2"] --> L2["summarize"]
    O3["orders, store 42, day 1"] --> L3["summarize"]
    O4["orders, store 42, day 2"] --> L4["summarize"]
    L1 --> C1{"concat"}
    L2 --> C1
    L3 --> C2{"concat"}
    L4 --> C2
    C1 --> C3{"concat"}
    C2 --> C3
    C3 --> M["monthly summary, all stores"]
```

हर पत्ता lift फ़ंक्शन और `concatAll` का उपयोग करके कच्चे ऑर्डरों को एक सारांश में बदलता है। सारांश फिर एक पेड़ में जोड़ियों में मिलाए जाते हैं। क्योंकि `concat` associative है, पेड़ का आकार मायने नहीं रखता: आप पहले store से, पहले दिन से, या जिस भी क्रम में workers पूरे करें उसमें मिला सकते हैं, और आपको वही मासिक आँकड़ा मिलता है। संग्रहीत दैनिक सारांश एक भी ऑर्डर फिर से पढ़े बिना कल फिर से मिलाए जा सकते हैं।

## उदाहरण

एक छोटी मोनॉइड toolkit: इंटरफ़ेस, कुछ आदिम instances, एक record combinator, और एक fold।

```typescript
interface Monoid<A> {
  readonly empty: A;
  concat(x: A, y: A): A;
}

const sum: Monoid<number> = { empty: 0, concat: (x, y) => x + y };
const max: Monoid<number> = { empty: -Infinity, concat: (x, y) => Math.max(x, y) };
const min: Monoid<number> = { empty: Infinity, concat: (x, y) => Math.min(x, y) };

// A record of monoids is a monoid, combined field by field.
function struct<A extends object>(fields: { [K in keyof A]: Monoid<A[K]> }): Monoid<A> {
  const keys = Object.keys(fields) as (keyof A)[];
  const build = (pick: <K extends keyof A>(k: K) => A[K]): A => {
    const out = {} as A;
    for (const k of keys) out[k] = pick(k);
    return out;
  };
  return {
    empty: build((k) => fields[k].empty),
    concat: (x, y) => build((k) => fields[k].concat(x[k], y[k])),
  };
}

const concatAll = <A>(m: Monoid<A>, values: Iterable<A>): A => {
  let acc = m.empty;
  for (const v of values) acc = m.concat(acc, v);
  return acc;
};
```

बिक्री सारांश ऐसे डिज़ाइन किया गया है कि हर field मिले। ध्यान दें कि यह राजस्व और ऑर्डर गिनती संग्रहीत करता है, औसत ऑर्डर मूल्य नहीं:

```typescript
interface Order {
  storeId: string;
  totalCents: number;
  placedAt: number; // epoch milliseconds
}

interface SalesSummary {
  orders: number;
  revenueCents: number;
  largestOrderCents: number;
  firstSaleAt: number;
  lastSaleAt: number;
}

const SalesSummary: Monoid<SalesSummary> = struct<SalesSummary>({
  orders: sum,
  revenueCents: sum,
  largestOrderCents: max,
  firstSaleAt: min,
  lastSaleAt: max,
});

const summarize = (order: Order): SalesSummary => ({
  orders: 1,
  revenueCents: order.totalCents,
  largestOrderCents: order.totalCents,
  firstSaleAt: order.placedAt,
  lastSaleAt: order.placedAt,
});

const averageOrderCents = (s: SalesSummary): number | undefined =>
  s.orders === 0 ? undefined : Math.round(s.revenueCents / s.orders);
```

एक रात्रि job प्रति store प्रति दिन एक सारांश लिखता है। dashboard संग्रहीत सारांश मिलाता है, कभी कच्चे ऑर्डर नहीं, और उत्तर एक पूर्ण scan के समान है:

```typescript
const ordersByStoreDay: Order[][] = [
  [{ storeId: "17", totalCents: 4_500, placedAt: Date.parse("2026-05-01T09:12:00Z") },
   { storeId: "17", totalCents: 12_000, placedAt: Date.parse("2026-05-01T17:40:00Z") }],
  [{ storeId: "42", totalCents: 800, placedAt: Date.parse("2026-05-01T08:03:00Z") }],
  [], // store 99 was closed: its summary is SalesSummary.empty
];

const daily = ordersByStoreDay.map((orders) => concatAll(SalesSummary, orders.map(summarize)));
const month = concatAll(SalesSummary, daily);

console.log(month.orders, month.revenueCents, month.largestOrderCents, averageOrderCents(month));
// 3 17300 12000 5767

// Associativity in action: any grouping gives the same answer.
const [a, b, c] = daily;
console.log(
  JSON.stringify(SalesSummary.concat(SalesSummary.concat(a, b), c)) ===
    JSON.stringify(SalesSummary.concat(a, SalesSummary.concat(b, c))),
); // true
```

वही `concatAll` workers के एक pool से, एक streaming खिड़की से, या कल के rollups के एक cache से सारांश मिलाएगा। “merge” की एक परिभाषा है, और यह एक बार टेस्ट होती है।

## कब उपयोग करें

- आप बड़े डेटा समूहों को विभाजनों, shards, समय buckets, या batches में बाँटकर और आंशिक परिणामों को मिलाकर एकत्र करते हैं।
- आप rollups (प्रति घंटा, दैनिक, मासिक) बनाए रखते हैं और चाहते हैं कि उच्च स्तर कच्चे डेटा के बजाय निचले स्तरों से गणना हों।
- आप एक reduction को सुरक्षित रूप से समानांतर करना चाहते हैं, या उसे मिलने वाली खिड़कियों के साथ stream करना चाहते हैं।
- आप कॉन्फ़िगरेशन परतें, अनुमति समूह, feature flags, या सत्यापन त्रुटियाँ मिलाते हैं, और दो परतें कैसे संयोजित होती हैं इसकी एक अकेली, परीक्षण योग्य परिभाषा चाहते हैं।
- आपको एक [फ़ोल्ड](../फ़ोल्ड/) या एक [रिड्यूसर](../रिड्यूसर/) के लिए एक प्रारंभिक मान चाहिए और ख़ाली इनपुट बिना विशेष मामलों के संभाले जाने चाहिए।

## कब उपयोग न करें

- ऑपरेशन associative नहीं है। घटाना, अंतिम औसतों का औसत लेना, और एक विश्वसनीय tiebreaker के बिना “last write wins” सभी नियम तोड़ते हैं और समूहन-निर्भर उत्तर देंगे।
- कोई समझदार ख़ाली मान नहीं है। एक semigroup (केवल संयोजन) उपयोग करें, और ख़ाली मामले को स्पष्ट रूप से संभालें, अक्सर एक [ऑप्शन टाइप](../ऑप्शन-टाइप/) के साथ।
- डेटा आराम से memory में फ़िट होता है और ठीक एक जगह एकत्र होता है। एक सादा लूप स्पष्ट है।
- आँकड़ा सटीक और समग्र है, जैसे सभी डेटा पर एक सटीक माध्यिका या सटीक percentile, और कोई मिलाने योग्य सारांश व्यवसाय के लिए पर्याप्त सटीक नहीं। आपको कच्चा डेटा या एक अनुमानित sketch चाहिए जिसे व्यवसाय ने स्वीकार किया हो।
- merges को मानों में फैले व्यावसायिक invariants का सम्मान करना होगा (उदाहरण के लिए, inventory जो ऋणात्मक नहीं हो सकती)। एक मोनॉइड merge के पास एक संयोजन अस्वीकार करने का कोई तरीक़ा नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| किसी भी समूहन के तहत सही परिणाम, इसलिए समानांतर और क्रमिक एकत्रीकरण सुरक्षित हैं | आपको सारांश फिर से डिज़ाइन करने के लिए मजबूर करता है (औसत नहीं, योग और गिनती संग्रहीत करें) |
| “merge” की एक छोटी परिभाषा, batch, stream, और cache में पुनः उपयोग योग्य | नियम compiler द्वारा नहीं जाँचे जाते; एक non-associative `concat` चुपचाप विफल होता है |
| monoids के records monoids हैं, इसलिए जटिल सारांश सरल हिस्सों से संयोजित होते हैं | `Infinity` जैसे identity मानों को प्रदर्शित या serialize करते समय सावधानी चाहिए |
| ख़ाली विभाजन `empty` द्वारा संभाले जाते हैं, बिना विशेष मामलों के | कुछ उपयोगी आँकड़ों के केवल अनुमानित मोनॉइड रूप हैं |
| ऐसे rollups सक्षम करता है जो कच्चे डेटा को फिर से scan करने से बचते हैं | शब्दावली उन लोगों के लिए अमूर्त है जो इसे “बस चीज़ें जोड़ना” समझते हैं |

केंद्रीय तनाव अंतिम संख्या की सुविधा और मध्यवर्ती की मिलाने योग्यता के बीच है। लोग जो संख्याएँ देखना चाहते हैं (औसत, दरें, percentiles) आमतौर पर monoids नहीं हैं। वहाँ पहुँचने के लिए जो संख्याएँ आपको संग्रहीत करनी होंगी (योग, गिनतियाँ, sketches) कम अनुकूल हैं लेकिन पूरी तरह मिलती हैं। मिलाने योग्य रूप संग्रहीत करें, अनुकूल रूप किनारे पर निकालें, और आपको दोनों मिलते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **नियम टेस्ट करें।** यादृच्छिक मान उत्पन्न करें और एक property-आधारित testing उपकरण के साथ associativity और identity जाँचें। floating-point जोड़ केवल लगभग associative है, इसलिए पैसे के लिए integers (dollars नहीं, cents) उपयोग करें।
- **identity मानों पर नज़र रखें।** `-Infinity` और `Infinity` `max` और `min` के लिए सही identities हैं, लेकिन `JSON.stringify` उन्हें `null` में बदलता है। या तो उन्हें serialization सीमा पर मैप करें या field को एक वैकल्पिक type में लपेटें जिसका ख़ाली मान “कुछ नहीं” है।
- **एक type के कई monoids हो सकते हैं।** संख्याएँ sum, product, min, और max के तहत संयोजित होती हैं। मोनॉइड को type से जोड़ने के बजाय स्पष्ट रूप से पास करें।
- **एक मोनॉइड में फ़ंक्शन एक मोनॉइड बनाते हैं।** दो `(order) => Discount` फ़ंक्शनों को बिंदु दर बिंदु संयोजित करना एक नया देता है, नीतियों या नियमों को मिलाने का एक साफ़ तरीक़ा।
- **क्रमविनिमेय और idempotent monoids अभिसरित होते हैं।** अगर `concat` क्रमविनिमेय और idempotent भी है (जैसे set union या max), तो दोहराव और पुनर्क्रमण परिणाम नहीं बदल सकते। वह state-आधारित [कॉन्फ़्लिक्ट-फ़्री रेप्लिकेटेड डेटा टाइप](../कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप/) का आधार है।
- **त्रुटियाँ और logs भी monoids हैं।** एक [एप्लिकेटिव फ़ंक्टर](../एप्लिकेटिव-फ़ंक्टर/) में त्रुटि संचय और एक writer [मोनाड](../मोनाड/) में log merging दोनों एक पर निर्भर करते हैं।

## ज्ञात उपयोग

- ट्विटर की Scala के लिए Algebird library sums, top-K सूचियों, HyperLogLog, Count-Min sketches, और Bloom filters के लिए monoids देती है, और Summingbird framework को शक्ति देती है, जो batch और streaming सिस्टमों पर वही एकत्रीकरण चलाता है।
- हडूप MapReduce combiners और Apache Spark के `reduce` और `aggregate` के लिए संयोजक फ़ंक्शन का associative (और कुछ ऑपरेशनों के लिए क्रमविनिमेय) होना आवश्यक है, ताकि परिणाम विभाजन पर निर्भर न हों।
- हैस्केल के `base` में `Semigroup` और `Monoid` type classes, पूरे ecosystem में उपयोग किए जाते हैं।
- कैट्स `Monoid` Scala में और fp-ts `Monoid` TypeScript में।
- जावा का `Stream.reduce(identity, accumulator)` दस्तावेज़ित करता है कि accumulator associative होना चाहिए और identity एक identity होनी चाहिए, दूसरे नाम से मोनॉइड नियम।

## संबंधित पैटर्न

- [फ़ोल्ड](../फ़ोल्ड/): वह traversal जो एक मोनॉइड का उपभोग करता है; मोनॉइड प्रारंभिक मान और संयोजक चरण देता है।
- [रिड्यूसर](../रिड्यूसर/): एक चरण फ़ंक्शन `(state, input) => state`; जब state और इनपुट एक type साझा करते हैं और चरण associative है, तो यह एक मोनॉइड है।
- [MapReduce](../mapreduce/): map चरण records को सारांशों में उठाता है; reduce चरण उन्हें एक मोनॉइड के साथ मिलाता है।
- [कॉन्फ़्लिक्ट-फ़्री रेप्लिकेटेड डेटा टाइप](../कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप/): replicas अभिसरित होते हैं क्योंकि मिलाना associative, क्रमविनिमेय, और idempotent है।
- [एप्लिकेटिव फ़ंक्टर](../एप्लिकेटिव-फ़ंक्टर/): संचयी सत्यापन एक मोनॉइड के साथ त्रुटियाँ मिलाता है।
- [मोनाड](../मोनाड/): writer monad एक मोनॉइड के साथ logs मिलाता है।
- [कंपोज़िट](../कंपोज़िट/): एक समूह को एक व्यक्ति की तरह बरतने का एक object-oriented तरीक़ा; एक मोनॉइड मानों को वही “पूरा एक हिस्से जैसा है” गुण देता है।

## संदर्भ और आगे पढ़ने के लिए

- Brent Yorgey, “The Typeclassopedia”, *The Monad.Reader*, अंक 13, 2009। Semigroup और Monoid classes और उनके नियम शामिल हैं। <https://wiki.haskell.org/Typeclassopedia>
- Brent A. Yorgey, “Monoids: Theme and Variations (Functional Pearl)”, *Proceedings of the 2012 Haskell Symposium*, ACM, 2012।
- Jimmy Lin, “Monoidify! Monoids as a Design Principle for Efficient MapReduce Algorithms”, arXiv, 2013।
- Oscar Boykin, Sam Ritchie, Ian O'Connell, और Jimmy Lin, “Summingbird: A Framework for Integrating Batch and Online MapReduce Computations”, *Proceedings of the VLDB Endowment*, 7(13), 2014।
- Marc Shapiro, Nuno Preguiça, Carlos Baquero, और Marek Zawirski, “Conflict-free Replicated Data Types”, *Stabilization, Safety, and Security of Distributed Systems* (SSS 2011), Lecture Notes in Computer Science 6976, Springer, 2011।
- Haskell `base` library दस्तावेज़ीकरण, “Data.Monoid”। <https://hackage.haskell.org/package/base/docs/Data-Monoid.html>
- Typelevel Cats दस्तावेज़ीकरण, “Monoid”। <https://typelevel.org/cats/typeclasses/monoid.html>
- Twitter, Algebird। <https://github.com/twitter/algebird>
- Wikipedia, “Monoid”। <https://en.wikipedia.org/wiki/Monoid>
