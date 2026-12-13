---
title: हैश्ड फ़ीचर
slug: हैश्ड-फ़ीचर
category: ai-and-ml
kind: pattern
summary: एक श्रेणीबद्ध मान को एक नियतात्मक hash के साथ एक निश्चित संख्या के buckets में से एक में map करें, ताकि एक model उन मानों को स्वीकार कर सके जो इसने training में कभी नहीं देखे जबकि इसका input आकार सीमित रहे।
aliases:
  - हैश्ड फ़ीचर
  - फ़ीचर हैशिंग
  - हैशिंग तरकीब
  - Hashed Feature
  - Feature Hashing
  - Hashing Trick
tags:
  - machine-learning
  - feature-engineering
  - categorical-data
  - hashing
related:
  - एम्बेडिंग
  - फ़ीचर-क्रॉस
  - ट्रांसफ़ॉर्म-ml
  - फ़ीचर-स्टोर
  - स्टेटलेस-सर्विंग-फ़ंक्शन
  - मॉडल-वर्ज़निंग
---
# हैश्ड फ़ीचर

## सारांश

एक hashed feature एक शब्दावली lookup को एक [hash function](https://en.wikipedia.org/wiki/Hash_function) से बदलता है: कच्चा श्रेणीबद्ध मान hash किया जाता है, और hash modulo N, N buckets में से एक चुनता है। model का input आकार N पर निश्चित है चाहे कितने भी विशिष्ट मान मौजूद हों, training के दौरान अनदेखे मान अभी भी एक वैध bucket में आते हैं, और आपको कभी एक शब्दावली बनानी या ship नहीं करनी पड़ती। क़ीमत यह है कि असंबंधित मान कभी-कभी एक bucket साझा करते हैं।

## अन्य नाम

फ़ीचर हैशिंग (Feature Hashing), हैशिंग तरकीब (the Hashing Trick)। नाम Hashed Feature, Lakshmanan, Robinson, और Munn की *Machine Learning Design Patterns* से आता है।

## उद्देश्य

उच्च-cardinality या खुले-अंत वाले [categorical variables](https://en.wikipedia.org/wiki/Categorical_variable) को एक सीमित, नियतात्मक encoding से प्रस्तुत करें जिसे कोई शब्दावली नहीं चाहिए और जो नए मानों को शालीनता से संभालता है, टकराव की एक नियंत्रित मात्रा स्वीकार करते हुए।

## समस्या

आप एक food delivery marketplace के लिए delivery समय की भविष्यवाणी करने वाला एक model बना रहे हैं। सबसे भविष्यसूचक inputs में से एक restaurant है: कुछ रसोइयाँ लगातार तेज़ हैं, अन्य लगातार धीमी। आज लगभग 180,000 restaurants हैं, और हर सप्ताह 300 से 500 नए जुड़ते हैं।

मानक दृष्टिकोण एक शब्दावली है: training data में हर restaurant id सूचीबद्ध करें, हर एक को एक index दें, और इसे [one-hot](https://en.wikipedia.org/wiki/One-hot) encode करें। वह तीन समस्याओं में फँसता है।

serving समय पर शब्दावली अधूरी है। सोमवार के snapshot पर प्रशिक्षित एक model मंगलवार को ऐसे restaurants देखेगा जो सोमवार को मौजूद नहीं थे। एक शब्दावली के पास उन्हें रखने की कोई जगह नहीं सिवाय एक अकेले “अज्ञात” slot के, जो हर नए restaurant को एक साथ ढेर करता है।

शब्दावली बड़ी है और लगातार बदलती है। हर फिर से training एक नई 180,000-प्रविष्टि mapping उत्पन्न करती है, जिसे model के साथ ship करना और serving कोड के साथ sync में रखना होगा। अगर serving पक्ष इस सप्ताह के model के साथ पिछले सप्ताह की शब्दावली उपयोग करता है, तो index 4,182 का मतलब एक अलग restaurant है, और कुछ भी ज़ोर से विफल नहीं होता।

model input विशाल है। एक 180,000-चौड़े one-hot input का मतलब प्रति पहली-परत इकाई 180,000 weights है, उनमें से अधिकांश मुट्ठी भर orders पर प्रशिक्षित। और यह लघु रूप में [cold start](https://en.wikipedia.org/wiki/Cold_start_(recommender_systems)) समस्या है: नए restaurants का कोई इतिहास नहीं।

## संदर्भ और प्रभावी कारक

- **cardinality ऊँची और खुली है।** नए मान लगातार आते हैं, और आप training समय पर उन्हें गिना नहीं सकते।
- **training और serving को सहमत होना होगा।** किसी भी encoding को training pipeline और serving कोड में समान परिणाम उत्पन्न करने होंगे, संभवतः अलग भाषाओं में।
- **model आकार मायने रखता है।** input चौड़ाई parameter गिनती, memory, और प्रति parameter आवश्यक data की मात्रा को चलाती है।
- **टकराव जानकारी खोते हैं।** कम buckets का मतलब है अधिक असंबंधित मान एक साझा करते हैं, जो उनके संकेत को धुंधला करता है।
- **लोकप्रिय मान हावी होते हैं।** जब एक व्यस्त मान एक दुर्लभ के साथ एक bucket साझा करता है, तो bucket व्यस्त मान का व्यवहार सीखता है।

## समाधान

buckets की एक संख्या N चुनें। training और serving समय पर, कच्चे मान का एक नियतात्मक hash गणना करें (आदर्श रूप से एक fingerprint function जो platforms और releases में स्थिर हो, एक भाषा runtime का default hash नहीं), इसका modulo N लें, और परिणाम को श्रेणी index के रूप में उपयोग करें। उस index को model को एक one-hot vector, एक विरल input, या एक embedding lookup के रूप में खिलाएँ।

प्रतिभागी हैं:

- **कच्चा श्रेणीबद्ध मान**: restaurant id, postal code, user agent, या शब्द।
- **Hash function**: एक तेज़, नियतात्मक, अच्छी तरह वितरित, गैर-क्रिप्टोग्राफ़िक hash जैसे FarmHash fingerprint, MurmurHash, या [Fowler-Noll-Vo](https://en.wikipedia.org/wiki/Fowler%E2%80%93Noll%E2%80%93Vo_hash_function) (FNV)। वैकल्पिक रूप से एक salt के साथ seeded।
- **Bucket गिनती N**: एक hyperparameter, विशिष्ट मानों की संख्या और आप जो टकराव दर सहन कर सकते हैं उससे निर्धारित।
- **Bucket index**: encoded feature जिसे model उपभोग करता है।
- **वैकल्पिक sign hash**: bag-of-words शैली features के लिए, एक दूसरा hash जो +1 या -1 चुनता है ताकि टकराव अपेक्षा में रद्द हो जाएँ, जैसा Weinberger और सहयोगियों के सूत्रीकरण में।

hashing को दो पड़ोसियों से भ्रमित करना आसान है। [एम्बेडिंग](../एम्बेडिंग/) के विपरीत, mapping निश्चित और मनमाना है: एक bucket साझा करने वाले restaurants में कुछ भी सामान्य नहीं। दोनों अच्छी तरह जुड़ते हैं: N buckets में hash करें, फिर प्रति bucket एक embedding सीखें। और एक [फ़ीचर क्रॉस](../फ़ीचर-क्रॉस/) के विपरीत, hashing नई जानकारी नहीं बनाता; यह मौजूदा मानों को संपीड़ित करता है। दो श्रेणीबद्ध features का एक feature cross अक्सर ठीक इसलिए hash किया जाता है क्योंकि इसकी cardinality उनकी गुणनफल है।

## संरचना

```mermaid
flowchart LR
    A["restaurant_id = 'r-77120'"] --> B["fingerprint hash (FNV-1a, salted)"]
    B --> C["hash mod N (N = 50,000)"]
    C --> D[bucket 31,904]
    D --> E[One-hot, sparse input, or embedding lookup]
    E --> F[Model]
    G["new restaurant 'r-190455' (unseen)"] --> B
```

हर मान, देखा या अनदेखा, एक ही पथ का पालन करता है: hash, modulo N घटाएँ, bucket उपयोग करें। training और serving समान function चलाते हैं, इसलिए sync में रखने के लिए कोई शब्दावली file नहीं। एक नया restaurant किसी bucket में आता है, जो इसे कम से कम उस bucket को साझा करने वाले restaurants का औसत व्यवहार देता है, और बाद की फिर से training इसके अपने orders को शामिल करती है।

## उदाहरण

hasher UTF-8 bytes पर 32-bit FNV-1a उपयोग करता है। FNV-1a इतना सरल है कि Python training pipeline और TypeScript serving कोड में समान रूप से फिर से लागू किया जा सके, जो यहाँ सबसे मायने रखने वाला गुण है। salt आपको कोड बदले बिना एक नए model version के लिए bucket असाइनमेंट बदलने देता है।

```typescript
const utf8 = new TextEncoder();

/** 32-bit FNV-1a over UTF-8 bytes. Deterministic across runtimes and releases. */
export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (const byte of utf8.encode(input)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export interface HashedFeatureSpec {
  name: string;
  numBuckets: number;
  salt: string; // bump with the model version to reshuffle collisions
}

export class HashedFeature {
  constructor(readonly spec: HashedFeatureSpec) {
    if (!Number.isInteger(spec.numBuckets) || spec.numBuckets < 2) {
      throw new Error(`${spec.name}: numBuckets must be an integer >= 2`);
    }
  }

  bucket(value: string): number {
    const canonical = value.trim().toLowerCase();
    return fnv1a32(`${this.spec.salt}:${canonical}`) % this.spec.numBuckets;
  }

  /** Sparse bag of hashed tokens with a sign hash, so collisions cancel in expectation. */
  bag(tokens: readonly string[]): Map<number, number> {
    const out = new Map<number, number>();
    for (const token of tokens) {
      const index = this.bucket(token);
      const sign = fnv1a32(`sign:${this.spec.salt}:${token}`) & 1 ? 1 : -1;
      out.set(index, (out.get(index) ?? 0) + sign);
    }
    return out;
  }
}

/** Probability that a given value shares its bucket with at least one other of n values. */
export function collisionProbability(distinctValues: number, numBuckets: number): number {
  return 1 - Math.pow(1 - 1 / numBuckets, distinctValues - 1);
}
```

यहाँ features एक delivery-समय serving function में उपयोग किए गए हैं। वही specs एक साझा config से training pipeline में निर्यात किए जाते हैं, और model version दर्ज करता है कि यह किन specs के साथ प्रशिक्षित हुआ।

```typescript
interface DeliveryRequest {
  restaurantId: string;
  dropoffPostalCode: string;
  orderItems: string[];
  distanceKm: number;
}

interface ModelInput {
  restaurantBucket: number;
  postalBucket: number;
  itemTokens: Map<number, number>;
  distanceKm: number;
}

declare const deliveryModel: { version: string; predictMinutes(input: ModelInput): Promise<number> };

export const FEATURE_SPECS = {
  restaurant: { name: "restaurant_id", numBuckets: 50_000, salt: "delivery-v12" },
  postal: { name: "dropoff_postal_code", numBuckets: 5_000, salt: "delivery-v12" },
  items: { name: "order_item_tokens", numBuckets: 2 ** 16, salt: "delivery-v12" },
} as const satisfies Record<string, HashedFeatureSpec>;

const restaurant = new HashedFeature(FEATURE_SPECS.restaurant);
const postal = new HashedFeature(FEATURE_SPECS.postal);
const items = new HashedFeature(FEATURE_SPECS.items);

export async function predictDeliveryMinutes(req: DeliveryRequest): Promise<number> {
  return deliveryModel.predictMinutes({
    restaurantBucket: restaurant.bucket(req.restaurantId),
    postalBucket: postal.bucket(req.dropoffPostalCode),
    itemTokens: items.bag(req.orderItems.flatMap((item) => item.toLowerCase().split(/\s+/))),
    distanceKm: req.distanceKm,
  });
}

// Sizing check during design: 180,000 restaurants into 50,000 buckets.
console.log(collisionProbability(180_000, 50_000).toFixed(3)); // about 0.973
```

अंतिम पंक्ति एक उपयोगी गंभीर जाँच है। 180,000 restaurants और 50,000 buckets के साथ, लगभग हर restaurant अपना bucket दूसरों के साथ साझा करता है, औसतन प्रति bucket लगभग 3.6 restaurants। वह अभी भी अच्छी तरह काम कर सकता है, क्योंकि model दूरी, postal code, और items भी देखता है, और क्योंकि व्यस्त restaurants अपने buckets पर हावी होते हैं। लेकिन यह एक जानबूझकर व्यापार है, और संख्याएँ डिज़ाइन समीक्षा में होनी चाहिए। अगर प्रति-restaurant सटीकता अधिक मायने रखती है, तो N बढ़ाएँ, या एक aggregate feature जोड़ें (जैसे एक [फ़ीचर स्टोर](../फ़ीचर-स्टोर/) से restaurant का ऐतिहासिक माध्यिका तैयारी समय) जो प्रति-मान जानकारी वहन करे जो hashing नहीं कर सकता।

## कब उपयोग करें

- उच्च cardinality वाले श्रेणीबद्ध features जहाँ एक शब्दावली बड़ी और बनाए रखने में महँगी होगी (ids, postal codes, URLs, device models)।
- खुली शब्दावलियाँ जहाँ training और serving के बीच नए मान दिखते हैं, और आप चाहते हैं कि उन्हें एक साझा “अज्ञात” के बजाय एक वास्तविक bucket मिले।
- feature crosses जिनकी संयुक्त cardinality विस्फोट करती है, जैसे गंतव्य airport द्वारा मूल airport।
- रैखिक models में text features, एक शब्दकोश के बिना bag-of-words या n-gram inputs के लिए hashing तरकीब का उपयोग करते हुए।
- स्थितियाँ जहाँ हर model के साथ एक शब्दावली file ship और sync करना एक परिचालन जोखिम है।

## कब उपयोग न करें

- कम-cardinality features (भुगतान विधि, सप्ताह का दिन)। एक शब्दावली सटीक, छोटी, और व्याख्या योग्य है।
- जब आपको प्रति श्रेणी मान पूर्वानुमान समझाने या audit करने हों, क्योंकि एक bucket असंबंधित मानों को मिलाता है।
- जब अलग-अलग दुर्लभ मान बहुत मायने रखते हैं और टकराव उन्हें छिपाएँगे, उदाहरण के लिए एक विशिष्ट व्यापारी से बँधे धोखाधड़ी संकेत। एक embedding के साथ एक शब्दावली उपयोग करें, या प्रति-entity aggregate features जोड़ें।
- जब श्रेणियों में सार्थक समानता है जिसका आप model से लाभ उठवाना चाहते हैं। [एम्बेडिंग](../एम्बेडिंग/) उपयोग करें, संभवतः hashed buckets के ऊपर।
- जब मानों का वितरण अत्यधिक विषम है और आपके पास बहुत कम buckets हैं: कुछ भारी मान उन buckets को डुबो देंगे जिनमें वे आते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| cardinality की परवाह किए बिना सीमित input आकार | टकराव असंबंधित मानों को मिलाते हैं और जानकारी खोते हैं |
| अनदेखे मान serving समय पर एक वास्तविक bucket में map होते हैं | buckets व्याख्या योग्य नहीं; आप एक hash उलट नहीं सकते |
| बनाने, ship करने, या sync में रखने के लिए कोई शब्दावली नहीं | लोकप्रिय मान अपने buckets पर हावी होते हैं और दुर्लभ वालों को पक्षपाती करते हैं |
| training और serving में एक ही function, port करना आसान | buckets की संख्या tune करने के लिए एक और hyperparameter है |
| feature crosses और text के साथ स्वाभाविक रूप से काम करता है | hash, salt, या N बदलना प्रशिक्षित model को अमान्य करता है |

केंद्रीय तनाव संक्षिप्तता बनाम निष्ठा है। कम buckets model को सिकोड़ते हैं और दुर्लभ मानों को अपने bucket साथियों से शक्ति उधार लेने में मदद करते हैं, लेकिन वे उन संकेतों को भी मिलाते हैं जो अलग रहने चाहिए। अधिक buckets विवरण संरक्षित करते हैं लेकिन विरलता और आकार समस्याएँ वापस लाते हैं जिनसे आपने शुरू किया। N को एक hyperparameter मानें, कुछ मानों पर model गुणवत्ता मापें, और अपेक्षित टकराव दर गणना करें ताकि चयन स्पष्ट हो। Lakshmanan और सहयोगी नोट करते हैं कि hashing सबसे अच्छा तब काम करता है जब प्रति-मान जानकारी वहन करने वाले features, जैसे aggregates, के साथ जोड़ा जाए, एक महत्वपूर्ण entity के एकमात्र प्रतिनिधित्व के रूप में नहीं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक स्थिर fingerprint hash उपयोग करें।** भाषा default hashes (जैसे strings के लिए Python का अंतर्निहित `hash`, जो प्रति process यादृच्छिक है) runs में अलग परिणाम देते हैं। एक प्रलेखित algorithm उपयोग करें और हर भाषा में निश्चित vectors के साथ इसका परीक्षण करें।
- **hashing से पहले विहित बनाएँ।** trimming और lowercasing training और serving में समान रूप से होनी चाहिए, वरना “R-77120” और “r-77120” अलग buckets में आते हैं।
- **spec को version करें।** numBuckets, salt, और hash algorithm को model के साथ संग्रहीत करें, [मॉडल वर्ज़निंग](../मॉडल-वर्ज़निंग/) के ज़रिए। एक बेमेल ग़लत पूर्वानुमान उत्पन्न करता है, त्रुटियाँ नहीं।
- **जब कर सकें इसे model graph में रखें।** TensorFlow जैसे frameworks hashing preprocessing परतें प्रदान करते हैं जो निर्यात किए model के अंदर चलती हैं, जो [ट्रांसफ़ॉर्म (ML)](../ट्रांसफ़ॉर्म-ml/) पैटर्न है और cross-भाषा जोखिम हटाता है।
- **क्रिप्टोग्राफ़िक hashes अनावश्यक हैं।** आपको गति और अच्छा वितरण चाहिए, हमले का प्रतिरोध नहीं। अगर users स्वतंत्र रूप से मान चुन सकते हैं और टकरावों से लाभ उठा सकते हैं, तो salt और घुमाएँ।
- **aggregate features जोड़ें।** प्रति कच्चे मान ऐतिहासिक गणनाएँ या दरें प्रति-entity संकेत बहाल करती हैं जिसे टकराव मिटाते हैं।
- **modulo पक्षपात का ध्यान रखें।** 32-bit hashes और 2^32 से कहीं नीचे bucket गिनतियों के साथ, modulo पक्षपात नगण्य है; बहुत बड़े N के साथ, एक 64-bit hash उपयोग करें।
- **टकरावों का स्पष्ट परीक्षण करें।** वास्तविक data पर सबसे भरे buckets को log करें और जाँचें कि कोई अकेला bucket बहुत अलग labels वाले मानों को नहीं मिलाता।

## ज्ञात उपयोग

- वोवपल वैबिट ने text और विरल features पर बड़े पैमाने के online learning के लिए hashing तरकीब को लोकप्रिय बनाया।
- साइकिट-लर्न hashed विरल features के लिए `FeatureHasher` और `HashingVectorizer` प्रदान करता है।
- टेंसरफ़्लो `tf.keras.layers.Hashing` preprocessing परत प्रदान करता है, और Lakshmanan और सहयोगी BigQuery में एक farm fingerprint hash के साथ पैटर्न को दर्शाते हैं।
- अपाचे स्पार्क MLlib `HashingTF` और `FeatureHasher` transformers प्रदान करता है।

## संबंधित पैटर्न

- [एम्बेडिंग](../एम्बेडिंग/): मानों के बीच समानता सीखते हैं; सीमित आकार को सीखी संरचना के साथ जोड़ने के लिए अक्सर hashed buckets पर लागू।
- [फ़ीचर क्रॉस](../फ़ीचर-क्रॉस/): उच्च-cardinality संयोजन बनाता है जो आमतौर पर hash किए जाते हैं।
- [ट्रांसफ़ॉर्म (ML)](../ट्रांसफ़ॉर्म-ml/): hashing को model के अंदर रखता है ताकि training और serving अलग न हो सकें।
- [फ़ीचर स्टोर](../फ़ीचर-स्टोर/): प्रति-entity aggregates प्रदान करता है जो टकरावों की भरपाई करते हैं।
- [स्टेटलेस सर्विंग फ़ंक्शन](../स्टेटलेस-सर्विंग-फ़ंक्शन/): जहाँ hashing पूर्वानुमान समय पर चलता है जब यह model graph में नहीं।
- [मॉडल वर्ज़निंग](../मॉडल-वर्ज़निंग/): bucket गिनती, salt, और hash algorithm को एक विशिष्ट model से बाँधता है।

## संदर्भ और आगे पढ़ने के लिए

- Valliappa Lakshmanan, Sara Robinson, और Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, अध्याय 2, “Data Representation Design Patterns”। <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Kilian Weinberger, Anirban Dasgupta, John Langford, Alex Smola, और Josh Attenberg, “Feature Hashing for Large Scale Multitask Learning”, Proceedings of the 26th International Conference on Machine Learning (ICML), 2009। <https://arxiv.org/abs/0902.2206>
- Qinfeng Shi, James Petterson, Gideon Dror, John Langford, Alex Smola, और S. V. N. Vishwanathan, “Hash Kernels for Structured Data”, Journal of Machine Learning Research, 2009।
- scikit-learn दस्तावेज़ीकरण, “FeatureHasher”। <https://scikit-learn.org/stable/modules/generated/sklearn.feature_extraction.FeatureHasher.html>
- TensorFlow दस्तावेज़ीकरण, “tf.keras.layers.Hashing”। <https://www.tensorflow.org/api_docs/python/tf/keras/layers/Hashing>
- Wikipedia, “Feature hashing”। <https://en.wikipedia.org/wiki/Feature_hashing>
- Wikipedia, “Fowler-Noll-Vo hash function”। <https://en.wikipedia.org/wiki/Fowler%E2%80%93Noll%E2%80%93Vo_hash_function>
