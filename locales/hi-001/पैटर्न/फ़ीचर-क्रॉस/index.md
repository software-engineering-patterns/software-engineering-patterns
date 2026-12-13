---
title: फ़ीचर क्रॉस
slug: फ़ीचर-क्रॉस
category: ai-and-ml
kind: pattern
summary: दो या अधिक श्रेणीबद्ध या bucketed features को एक कृत्रिम feature में जोड़ें ताकि एक सरल model सीख सके कि वे कैसे परस्पर क्रिया करते हैं।
aliases:
  - फ़ीचर क्रॉस
  - फ़ीचर संयोजन
  - संयुक्त फ़ीचर
  - अंतःक्रिया फ़ीचर
  - Feature Cross
  - Feature Crossing
  - Crossed Feature
  - Interaction Feature
tags:
  - machine-learning
  - feature-engineering
  - data-representation
related:
  - हैश्ड-फ़ीचर
  - एम्बेडिंग
  - ट्रांसफ़ॉर्म-ml
  - फ़ीचर-स्टोर
  - ml-पाइपलाइन
  - रीफ़्रेमिंग
---
# फ़ीचर क्रॉस

## सारांश

एक feature cross दो या अधिक श्रेणीबद्ध (या bucketed संख्यात्मक) features के मानों को जोड़कर बनाया एक नया input है, जैसे `hour_of_day x day_of_week`। हर संयोजन अपनी श्रेणी बन जाता है, इसलिए एक model जो केवल प्रति-feature weights जोड़ सकता है उसे “शुक्रवार शाम 6 बजे” के लिए एक अलग weight मिलता है, इसके बजाय कि इसे “शुक्रवार” और “शाम 6 बजे” से अलग-अलग अनुमान लगाना पड़े। यह एक रैखिक model को अंतःक्रियाएँ व्यक्त करने की शक्ति देने के सबसे पुराने और सबसे सस्ते तरीकों में से एक है।

## अन्य नाम

फ़ीचर संयोजन (feature crossing), संयुक्त फ़ीचर (crossed feature), अंतःक्रिया फ़ीचर (interaction feature), या (सांख्यिकी में) श्रेणीबद्ध चरों के बीच एक अंतःक्रिया पद।

## उद्देश्य

एक model को feature संयोजनों का संयुक्त प्रभाव स्पष्ट रूप से सीखने दें, ताकि वे संबंध जो केवल तब मौजूद हैं जब दो शर्तें एक साथ हों, प्रस्तुत करने में आसान, सीखने में तेज़, और परोसने में सस्ते बनें।

## समस्या

आप एक grocery delivery सेवा चलाते हैं और भविष्यवाणी करते हैं कि हर zone को अगले घंटे में कितने orders मिलेंगे, ताकि dispatch couriers निर्धारित कर सके। पहला model [logistic regression](https://en.wikipedia.org/wiki/Logistic_regression) या [one-hot](https://en.wikipedia.org/wiki/One-hot) inputs के साथ एक रैखिक regressor है: दिन का घंटा, सप्ताह का दिन, और pickup zone। यह जल्दी प्रशिक्षित होता है, ख़ुद को समझाता है, और ठीक उन जगहों पर ग़लत है जो मायने रखती हैं।

model सीखता है कि शाम 6 बजे व्यस्त है और रविवार व्यस्त है, इसलिए यह भविष्यवाणी करता है कि रविवार शाम 6 बजे बहुत व्यस्त है। वास्तव में रविवार की शामें शांत हैं क्योंकि लोगों ने सप्ताहांत के लिए खाना बनाया, जबकि सप्ताह के दिन शाम 6 बजे शिखर है। एक रैखिक model `w_hour + w_day` अंक देता है: इसके पास कोई पद नहीं जो कह सके “यह घंटा व्यस्त है, इस दिन को छोड़कर”। यही समस्या zones के साथ दिखती है: विश्वविद्यालय ज़िला semester के दौरान देर रात व्यस्त और अगस्त में मृत है। कोई अकेला प्रति-feature weight वह व्यक्त नहीं कर सकता।

आप एक deep network या gradient-boosted trees की ओर जा सकते हैं, जो अपने आप अंतःक्रियाएँ खोज सकते हैं। कभी-कभी वह सही उत्तर है। लेकिन यह training समय, व्याख्या योग्यता, और अक्सर वह data खर्च करता है जो आपके पास नहीं। और बहुत उच्च-cardinality विरल inputs (लाखों user या product IDs) पर, रैखिक और “wide” models अभी भी मानक हैं क्योंकि वे सस्ते में प्रशिक्षित होते और परोसते हैं।

## संदर्भ और प्रभावी कारक

- **रैखिक models अंतःक्रियाएँ प्रस्तुत नहीं कर सकते।** निर्णय सीमा input क्षेत्र में एक hyperplane है। XOR, या “केवल तब व्यस्त जब दोनों शर्तें हों” जैसे patterns इसके लिए अदृश्य हैं जब तक inputs उन्हें encode न करें।
- **क्षेत्र ज्ञान सस्ता संकेत है।** operations टीम के लोग पहले से जानते हैं कि समय और दिन परस्पर क्रिया करते हैं। उस ज्ञान को सीधे encode करना model को इसे खोजने से बचाता है।
- **cardinality गुणा होती है।** 24 घंटों को 7 दिनों से cross करना 168 buckets देता है; 2,000 zones को 168 समय buckets से cross करना 336,000 देता है। हर bucket को एक विश्वसनीय weight सीखने के लिए पर्याप्त उदाहरण चाहिए।
- **विरल संयोजन overfit करते हैं।** प्रति bucket कम उदाहरणों वाला एक cross शोर याद कर लेता है। इसे ईमानदार रखने के लिए आपको regularization, bucketing, या hashing चाहिए।
- **serving को training से मेल खाना होगा।** cross को दोनों जगहों पर समान रूप से गणना करना होगा, bucket सीमाओं और hash function सहित।

## समाधान

वे features चुनें जिनकी अंतःक्रिया आप मानते हैं मायने रखती है। किसी भी निरंतर वाले को पहले bucketing द्वारा श्रेणियों में बदलें (उदाहरण के लिए, अक्षांश को 0.01-डिग्री पट्टियों में, या कीमत को दशमकों में)। फिर cross बनाएँ: सभी भाग लेने वाले मानों की string या tuple, जैसे `"hour=18|dow=5"`। उस cross को एक नए श्रेणीबद्ध feature के रूप में मानें, इसे one-hot encode करें (या जब शब्दावली बड़ी या खुली हो तो इसे buckets की एक निश्चित संख्या में [हैश्ड फ़ीचर](../हैश्ड-फ़ीचर/) करें), और इसे मूल features के साथ model को खिलाएँ।

मूल, बिना cross किए features रखना मायने रखता है। वे model को दुर्लभ संयोजनों के लिए एक fallback देते हैं: जब “zone 1417 मंगलवार सुबह 3 बजे” के तीन उदाहरण हैं, तो प्रति-zone और प्रति-घंटा weights अभी भी उपयोगी जानकारी वहन करते हैं, और [L1 or L2 regularization](https://en.wikipedia.org/wiki/Regularization_(mathematics)) cross weight को छोटा रखता है जब तक data इसका समर्थन न करे।

प्रतिभागी:

- **स्रोत features**: कच्चे श्रेणीबद्ध या संख्यात्मक inputs।
- **Bucketizer**: निरंतर मानों को निश्चित सीमाओं वाले असतत bins से map करता है।
- **Crosser**: दो या अधिक असतत मानों से संयुक्त key बनाता है।
- **Encoder**: key को एक vector index से map करता है, एक शब्दावली या एक hash के ज़रिए।
- **Model**: आमतौर पर रैखिक, या एक wide-and-deep model का “wide” आधा, प्रति bucket एक सीखे weight के साथ crossed indices उपभोग करता है।

## संरचना

```mermaid
flowchart LR
  H[hour_of_day] --> X1[cross: hour x day]
  D[day_of_week] --> X1
  Z[zone_id] --> X2[cross: zone x time bucket]
  T[timestamp] --> B[bucketize into 4-hour bands] --> X2
  X1 --> E[hash into N buckets]
  X2 --> E
  H --> M[linear model]
  D --> M
  Z --> M
  E --> M
  M --> P[predicted orders]
```

कच्चे features सीधे model तक और crossers के ज़रिए भी बहते हैं। निरंतर inputs crossing से पहले bucketized होते हैं। हर crossed key encoded होती है, यहाँ एक निश्चित-आकार index क्षेत्र में hashing द्वारा, और model प्रति index एक weight सीखता है। पूर्वानुमान समय पर वही कोड वही keys गणना करता है।

## उदाहरण

नीचे का कोड delivery-माँग model के लिए एक छोटा, framework-मुक्त feature encoder बनाता है। यह एक रैखिक model के लिए विरल indices उत्पन्न करता है और घंटे और सप्ताह के दिन का एक cross और zone और चार-घंटे की समय पट्टी का एक cross शामिल करता है।

```typescript
type OrderContext = {
  zoneId: string;
  placedAt: Date;
  temperatureC: number;
};

type SparseVector = Map<number, number>;

// FNV-1a 32-bit: stable across runtimes, so training and serving agree.
function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function bucketize(value: number, boundaries: readonly number[]): number {
  const index = boundaries.findIndex((b) => value < b);
  return index === -1 ? boundaries.length : index;
}

type FeatureSpec = {
  name: string;
  extract: (ctx: OrderContext) => string;
};

type CrossSpec = {
  name: string;
  parts: readonly FeatureSpec[];
};

class FeatureEncoder {
  constructor(
    private readonly features: readonly FeatureSpec[],
    private readonly crosses: readonly CrossSpec[],
    private readonly bucketCount: number,
  ) {}

  encode(ctx: OrderContext): SparseVector {
    const vector: SparseVector = new Map();
    const add = (key: string) => {
      const index = fnv1a(key) % this.bucketCount;
      vector.set(index, (vector.get(index) ?? 0) + 1);
    };

    for (const f of this.features) add(`${f.name}=${f.extract(ctx)}`);

    for (const cross of this.crosses) {
      const values = cross.parts.map((p) => `${p.name}=${p.extract(ctx)}`);
      add(`${cross.name}:${values.join('|')}`);
    }
    return vector;
  }
}

// Base features, all discrete.
const hour: FeatureSpec = { name: 'hour', extract: (c) => String(c.placedAt.getUTCHours()) };
const weekday: FeatureSpec = { name: 'dow', extract: (c) => String(c.placedAt.getUTCDay()) };
const zone: FeatureSpec = { name: 'zone', extract: (c) => c.zoneId };
const band: FeatureSpec = {
  name: 'band',
  extract: (c) => String(Math.floor(c.placedAt.getUTCHours() / 4)),
};
const temperature: FeatureSpec = {
  name: 'temp',
  extract: (c) => String(bucketize(c.temperatureC, [0, 10, 20, 30])),
};

const encoder = new FeatureEncoder(
  [hour, weekday, zone, temperature],
  [
    { name: 'hour_x_dow', parts: [hour, weekday] },
    { name: 'zone_x_band', parts: [zone, band] },
  ],
  1 << 18,
);

class LinearDemandModel {
  constructor(
    private readonly weights: Float32Array,
    private readonly bias: number,
  ) {}

  predictOrders(x: SparseVector): number {
    let logRate = this.bias;
    for (const [index, value] of x) logRate += this.weights[index] * value;
    return Math.exp(logRate); // Poisson-style regression on order counts
  }
}

// Usage: weights come from offline training that used the same encoder.
const weights = new Float32Array(1 << 18);
const model = new LinearDemandModel(weights, Math.log(12));

const friday6pm: OrderContext = {
  zoneId: 'zone-0417',
  placedAt: new Date('2026-03-13T18:05:00Z'),
  temperatureC: 14,
};
const features = encoder.encode(friday6pm);
console.log(features.size, 'active buckets');
console.log(model.predictOrders(features).toFixed(1), 'orders expected');
```

कुछ विवरण उल्लेखनीय हैं। hash एक निश्चित, प्रलेखित function है, किसी library का `String.prototype.hashCode` नहीं जो बदल सकता है। encoder training job और serving पथ द्वारा साझा एक अकेला object है, जो [ट्रांसफ़ॉर्म (ML)](../ट्रांसफ़ॉर्म-ml/) पैटर्न का अपना काम करना है। मूल features crosses के बगल में vector में रहते हैं, इसलिए एक दुर्लभ संयोजन अभी भी अपने हिस्सों से एक समझदार पूर्वानुमान पाता है।

## कब उपयोग करें

- आप एक रैखिक model, एक सामान्यीकृत रैखिक model, या एक wide-and-deep model का “wide” हिस्सा उपयोग करते हैं और आप मायने रखने वाली विशिष्ट अंतःक्रियाओं के बारे में जानते हैं।
- क्षेत्र विशेषज्ञ उन जोड़ों का नाम दे सकते हैं जो एक साथ मायने रखते हैं: समय और दिन, मूल और गंतव्य, device और देश, product श्रेणी और मूल्य पट्टी।
- आपको तेज़, व्याख्या योग्य पूर्वानुमान चाहिए, और प्रति संयोजन एक weight कुछ ऐसा है जिसे एक विश्लेषक पढ़ और audit कर सके।
- आपके पास पर्याप्त data है कि अधिकांश crossed buckets सार्थक संख्या में उदाहरण देखते हैं।
- आप एक deep model को एक ज्ञात अंतःक्रिया पर तेज़ी से अभिसरित होने में मदद करना चाहते हैं जिसे खोजने के लिए इसे अन्यथा कई उदाहरण चाहिए।

## कब उपयोग न करें

- आप पहले से gradient-boosted trees या एक deep network उपयोग करते हैं जो अंतःक्रिया अपने आप सीखता है और आपके पास कोई साक्ष्य नहीं कि एक मैन्युअल cross मदद करता है; एक जोड़ने से पहले मापें।
- crossed क्षेत्र विशाल है और data पतला है, इसलिए अधिकांश buckets में केवल मुट्ठी भर उदाहरण होंगे। [एम्बेडिंग](../एम्बेडिंग/) या factorization विधियों पर विचार करें जो संयोजनों में सांख्यिकीय शक्ति साझा करती हैं।
- features निरंतर हैं और उनकी अंतःक्रिया सहज है (उदाहरण के लिए, दूरी गुणा गति)। एक गुणनफल पद, एक spline, या एक अरैखिक model मोटे buckets से बेहतर फ़िट होता है।
- आप training और serving समय पर समान encoding की गारंटी नहीं दे सकते; एक बेमेल cross चुपचाप हर पूर्वानुमान को ख़राब करता है।
- आप “बस मामले में” तीन या अधिक उच्च-cardinality features को cross कर रहे हैं। संयोजनात्मक विस्फोट याद करना ख़रीदता है, सामान्यीकरण नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सरल models को अंतःक्रियाएँ व्यक्त करने की क्षमता देता है | cardinality गुणा होती है, इसलिए प्रति bucket data तेज़ी से सिकुड़ता है |
| प्रशिक्षित करने और परोसने में तेज़; विरल रैखिक solvers के साथ काम करता है | विरल buckets regularization के बिना overfit करते हैं |
| व्याख्या योग्य: प्रति संयोजन एक weight | उपयोगी जोड़े चुनने के लिए क्षेत्र ज्ञान चाहिए |
| ज्ञात संरचना encode करता है, इसलिए model को इसे सीखने के लिए कम data चाहिए | hashing टकराव जोड़ता है; शब्दावलियों को रखरखाव चाहिए |
| deep models के लिए भी अभिसरण तेज़ करता है | एक और रूपांतरण जिसे training और serving के बीच ठीक मेल खाना होगा |

केंद्रीय तनाव याद करने और सामान्यीकरण के बीच है। एक cross model को याद करने देता है कि हर संयोजन के लिए क्या होता है, जो ठीक वही है जो आप चाहते हैं जब संयोजन अच्छी तरह भरे हों और वास्तव में अलग व्यवहार करते हों। आप जितना अधिक cross करते हैं, हर bucket अपने पड़ोसियों पर उतना ही कम सामान्यीकरण करता है। embeddings और deep networks दूसरे छोर पर बैठते हैं: वे समान संयोजनों में सामान्यीकरण करते हैं लेकिन तीक्ष्ण, विशिष्ट अपवादों को धुंधला कर सकते हैं। Google का wide-and-deep architecture इसलिए मौजूद है क्योंकि दोनों छोर एक-दूसरे के पूरक हैं, और कई production सिस्टम अभी भी एक अन्यथा deep model में मुट्ठी भर हाथ से चुने crosses खिलाते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पहले bucketize करें।** कभी कच्चे निरंतर मानों को cross न करें। training data से सीमाएँ चुनें (quantiles अच्छी तरह काम करते हैं) और उन्हें model artifact के साथ जमा दें।
- **मूल features रखें।** वे दुर्लभ संयोजनों के लिए एक backoff के रूप में कार्य करते हैं।
- **Regularize करें।** L1 बेकार cross weights को शून्य तक ले जाता है; L2 शोर वालों को सिकोड़ता है। शक्ति को एक सत्यापन समूह पर tune करें, training loss पर नहीं।
- **Hash या शब्दावली।** एक बंद शब्दावली (168 घंटा-दिन जोड़े) सीधे one-hot encode की जा सकती है। खुले या विशाल crosses (user द्वारा item) को hash किया जाना चाहिए; आकार और टकराव व्यापार के लिए [हैश्ड फ़ीचर](../हैश्ड-फ़ीचर/) देखें।
- **जानबूझकर cross करें।** उन जोड़ों से शुरू करें जिनके बारे में व्यवसाय पहले से बात करता है। हर नए cross को एक अलग रखे metric पर इसके प्रभाव से सत्यापित करें, और उन crosses को हटाएँ जो अपनी जगह नहीं कमाते।
- **leakage का ध्यान रखें।** एक cross जिसमें केवल label के बाद ज्ञात एक feature शामिल है (जैसे “refund हुआ था”) offline शानदार दिखेगा और production में विफल होगा।
- **encoder का सीधे परीक्षण करें।** golden परीक्षण जो एक input निश्चित करते हैं और सटीक indices assert करते हैं विभाजकों, bucket सीमाओं, या hash function में आकस्मिक बदलाव पकड़ते हैं।
- **विविधताएँ।** बहुपद feature विस्तार सभी युग्मवार गुणनफल स्वचालित रूप से उत्पन्न करता है। Factorization machines हर युग्मवार अंतःक्रिया का एक निम्न-rank प्रतिनिधित्व सीखती हैं। Deep and Cross Networks एक neural network के अंदर सीमित-डिग्री crosses सीखते हैं।

## ज्ञात उपयोग

- टेंसरफ़्लो preprocessing में hashed crosses के लिए `tf.keras.layers.HashedCrossing` प्रदान करता है, और पुराना feature column API `crossed_column` प्रदान करता था।
- गूगल के Wide & Deep recommender ने Google Play के लिए अपने wide घटक में crossed features उपयोग किए (Cheng और अन्य, 2016)।
- बिगक्वेरी ML model `TRANSFORM` clauses में उपयोग के लिए एक `ML.FEATURE_CROSS` function प्रदान करता है।
- साइकिट-लर्न का `interaction_only=True` के साथ `PolynomialFeatures` गुणनफल अंतःक्रियाएँ उत्पन्न करता है, एक cross का संख्यात्मक समकक्ष।
- वोवपल वैबिट command-line flags के ज़रिए द्विघात और घन namespace अंतःक्रियाओं का समर्थन करता है, online विज्ञापन models में एक पुराना दृष्टिकोण।

## संबंधित पैटर्न

- [हैश्ड फ़ीचर](../हैश्ड-फ़ीचर/): एक बड़े cross को एक निश्चित आकार में रखने का सामान्य तरीका।
- [एम्बेडिंग](../एम्बेडिंग/): विकल्प जब संयोजन अलग-अलग सीखने के लिए बहुत विरल हैं; embeddings समान मानों में शक्ति साझा करते हैं।
- [ट्रांसफ़ॉर्म (ML)](../ट्रांसफ़ॉर्म-ml/): सुनिश्चित करता है कि cross training और serving के दौरान समान रूप से गणना हो।
- [फ़ीचर स्टोर](../फ़ीचर-स्टोर/): models में crossed features को परिभाषित करने, गणना करने, और साझा करने की एक जगह।
- [ML पाइपलाइन](../ml-पाइपलाइन/): pipeline चरण जहाँ crosses गणना और versioned होते हैं।
- [रीफ़्रेमिंग](../रीफ़्रेमिंग/): समस्या के प्रतिनिधित्व को बदलने का एक और तरीका ताकि एक सरल model इसे हल कर सके।

## संदर्भ और आगे पढ़ने के लिए

- Valliappa Lakshmanan, Sara Robinson, और Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020। data प्रतिनिधित्व patterns में Feature Cross का वर्णन करता है। <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Google, “Feature crosses”, Machine Learning Crash Course। <https://developers.google.com/machine-learning/crash-course/categorical-data/feature-crosses>
- Heng-Tze Cheng और अन्य, “Wide & Deep Learning for Recommender Systems”, Proceedings of the 1st Workshop on Deep Learning for Recommender Systems, 2016। <https://arxiv.org/abs/1606.07792>
- Ruoxi Wang, Bin Fu, Gang Fu, और Mingliang Wang, “Deep & Cross Network for Ad Click Predictions”, 2017। <https://arxiv.org/abs/1708.05123>
- Steffen Rendle, “Factorization Machines”, IEEE International Conference on Data Mining, 2010।
- Kilian Weinberger, Anirban Dasgupta, John Langford, Alex Smola, और Josh Attenberg, “Feature Hashing for Large Scale Multitask Learning”, International Conference on Machine Learning, 2009। <https://arxiv.org/abs/0902.2206>
- Wikipedia, “Feature engineering”। <https://en.wikipedia.org/wiki/Feature_engineering>
- scikit-learn दस्तावेज़ीकरण, “Preprocessing data: generating polynomial features”। <https://scikit-learn.org/stable/modules/preprocessing.html#polynomial-features>
