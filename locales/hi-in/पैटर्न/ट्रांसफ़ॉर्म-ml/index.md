---
title: ट्रांसफ़ॉर्म (ML)
slug: ट्रांसफ़ॉर्म-ml
category: ai-and-ml
kind: pattern
summary: model के feature रूपांतरणों को एक स्पष्ट, versioned artifact के रूप में रखें जो training data पर एक बार fit हो और training और serving के दौरान समान रूप से लागू हो।
aliases:
  - ट्रांसफ़ॉर्म
  - रूपांतरण
  - प्रीप्रोसेसिंग आर्टिफ़ैक्ट
  - ट्रांसफ़ॉर्म फ़ंक्शन
  - फ़िट की गई प्रीप्रोसेसिंग पाइपलाइन
  - Transform
  - Preprocessing Artifact
  - Transform Function
  - Fitted Preprocessing Pipeline
tags:
  - machine-learning
  - mlops
  - reproducibility
  - training-serving-skew
related:
  - फ़ीचर-स्टोर
  - ml-पाइपलाइन
  - स्टेटलेस-सर्विंग-फ़ंक्शन
  - फ़ीचर-क्रॉस
  - हैश्ड-फ़ीचर
  - मॉडल-वर्ज़निंग
  - निरंतर-मॉडल-मूल्यांकन
---
# ट्रांसफ़ॉर्म (ML)

## सारांश

Transform पैटर्न एक caller द्वारा भेजे कच्चे inputs को एक model द्वारा उपभोग किए engineered features से अलग करता है, और उनके बीच mapping को एक प्रथम-श्रेणी artifact के रूप में पकड़ता है। mapping को जिन आँकड़ों की ज़रूरत है (औसत, शब्दावलियाँ, bucket सीमाएँ) वे training data से एक बार गणना किए जाते हैं, model के साथ सहेजे जाते हैं, और पूर्वानुमान समय पर शब्दशः पुन: उपयोग किए जाते हैं। model और इसका transform एक इकाई के रूप में deploy होते हैं, इसलिए serving पथ training पथ से भटक नहीं सकता।

## अन्य नाम

प्रीप्रोसेसिंग आर्टिफ़ैक्ट (preprocessing artifact), फ़िट की गई प्रीप्रोसेसिंग पाइपलाइन (fitted preprocessing pipeline), या ट्रांसफ़ॉर्म फ़ंक्शन (transform function)। TensorFlow Extended (TFX) अपने कार्यान्वयन को tf.Transform कहता है; BigQuery ML इसे `CREATE MODEL` के `TRANSFORM` clause के रूप में उजागर करता है।

## उद्देश्य

उस preprocessing से होने वाले [training-serving skew](https://developers.google.com/machine-learning/guides/rules-of-ml) को समाप्त करें जो उस जगह के बीच भिन्न है जहाँ एक model प्रशिक्षित होता है और जहाँ यह उपयोग होता है, और हर model को इसके कच्चे inputs से पुनरुत्पादन योग्य बनाएँ।

## समस्या

आपकी payments टीम Python में एक धोखाधड़ी model प्रशिक्षित करती है। training notebook model के देखने से पहले कच्चे लेनदेन के साथ एक दर्जन चीज़ें करती है: यह राशि को log-रूपांतरित करती है, इसे training सेट के औसत और मानक विचलन से मानकीकृत करती है, merchant श्रेणी code को 500 सबसे सामान्य codes की एक शब्दावली के ज़रिए map करती है, ग्राहक की account आयु को bucket करती है, और “ग्राहक के स्थानीय समय क्षेत्र में दिन का घंटा” व्युत्पन्न करती है।

model एक TypeScript सर्विस को ship होता है जो checkout पर लेनदेनों को अंक देती है। एक backend engineer notebook पढ़कर preprocessing फिर से लागू करता है। तीन महीने बाद, precision गिर गई है और कोई नहीं बता सकता क्यों। जाँच पाती है कि सर्विस स्थानीय समय के बजाय UTC में घंटा गणना करती है, कि शब्दावली पिछले सप्ताह के data से फिर से उत्पन्न हुई और अब codes को अलग indices से map करती है, और कि मानकीकरण एक औसत उपयोग करता है जिसे किसी ने एक पहले के training run से hard-code किया। हर bug छोटा है। साथ मिलकर उनका मतलब है कि model serving समय पर ऐसे inputs देखता है जो उससे बिल्कुल अलग दिखते हैं जिस पर इसने प्रशिक्षण लिया।

यह [concept drift](https://en.wikipedia.org/wiki/Concept_drift) का शांत चचेरा भाई है: दुनिया नहीं बदली, आपका कोड बदला। Sculley और सहयोगी इसे machine learning सिस्टमों के छिपे तकनीकी ऋणों में सूचीबद्ध करते हैं, और यह offline उत्कृष्ट और production में औसत दर्जे वाले model के सबसे सामान्य कारणों में से एक है।

## संदर्भ और प्रभावी कारक

- **कच्चे inputs features नहीं हैं।** callers लेनदेन भेजते हैं, z-scores नहीं। किसी को हर बार दोनों को जोड़ना होगा।
- **कुछ रूपांतरण stateful हैं।** मानकीकरण को एक औसत चाहिए; one-hot encoding को एक शब्दावली चाहिए; quantile bucketing को सीमाएँ चाहिए। वह स्थिति training data से आती है और model के साथ जमी होनी चाहिए।
- **training और serving अक्सर अलग भाषाओं और परिवेशों में चलते हैं।** Python में एक batch job, TypeScript या Go में एक कम-latency सर्विस, एक phone पर एक mobile app।
- **models फिर से प्रशिक्षित होते हैं।** हर फिर से training नए आँकड़े गणना कर सकती है। नए model को पुराने आँकड़ों के साथ, या उल्टा, मिलाना एक मौन विफलता है।
- **clients को सरल रहना चाहिए।** अगर हर caller को preprocess करना होगा, तो हर caller इसे ग़लत कर सकता है।
- **कुछ features को ऐसे context की ज़रूरत है जो model के पास नहीं।** एक ग्राहक का 30-दिन खर्च एक database से आता है, अनुरोध से नहीं; वह एक feature retrieval समस्या है, एक transform नहीं।

## समाधान

preprocessing को दो चरणों में बाँटें और परिणाम को पैकेज करें।

1. **Analyze**: training data पर एक पूर्ण pass वह स्थिति गणना करता है जिसकी हर रूपांतरण को ज़रूरत है (आँकड़े, शब्दावलियाँ, सीमाएँ)। यह प्रति training run एक बार चलता है।
2. **Transform**: एक शुद्ध function एक कच्चे input और उस जमी स्थिति को model के feature vector से map करता है। training pipeline इसे हर उदाहरण पर चलाती है; serving पथ इसे हर अनुरोध पर चलाता है।

जमी स्थिति और transform तर्क एक artifact के रूप में सहेजे जाते हैं, model weights के साथ एक साथ versioned, और serving समय पर एक साथ loaded। callers कच्चे inputs भेजते हैं; model bundle बाक़ी करता है।

प्रतिभागी:

- **कच्चा input schema**: जो callers भेजते हैं, सीमा पर सत्यापित।
- **Analyzer**: training सेट से रूपांतरण स्थिति गणना करता है।
- **Transform स्थिति**: analyzer का serialized output, एक बार लिखे जाने के बाद अपरिवर्तनीय।
- **Transform function**: शुद्ध, नियतात्मक, training और serving द्वारा साझा।
- **Model bundle**: transform स्थिति, transform function version, और model weights, एक इकाई के रूप में deployed।

## संरचना

```mermaid
flowchart TB
  subgraph Training
    D[(raw training data)] --> A[analyze: compute stats, vocab, boundaries]
    A --> S[transform state v42]
    D --> T1[transform]
    S --> T1
    T1 --> TR[train model]
    TR --> W[weights v42]
  end
  S --> B[[model bundle v42]]
  W --> B
  subgraph Serving
    R[raw request] --> T2[transform]
    B --> T2
    T2 --> M[model v42]
    B --> M
    M --> O[prediction]
  end
```

analyzer केवल training के दौरान चलता है। वही transform कोड दोनों subgraphs में चलता है, bundle से वही स्थिति पढ़ते हुए। क्योंकि स्थिति और weights एक version साझा करते हैं, एक deployment कभी एक model को किसी और के आँकड़ों के साथ नहीं जोड़ सकता।

## उदाहरण

नीचे की धोखाधड़ी सर्विस transform स्थिति और model weights वाला एक bundle load करती है। analyzer और transform एक साझा package में रहते हैं जो training job (यहाँ उदाहरण के लिए TypeScript में भी लिखा) और checkout सर्विस द्वारा उपयोग होता है।

```typescript
type RawTransaction = {
  amountCents: number;
  merchantCategoryCode: string;
  accountOpenedAt: string; // ISO 8601
  occurredAt: string; // ISO 8601
  customerTimeZone: string; // IANA name, for example "America/Chicago"
};

type TransformState = {
  version: string;
  logAmountMean: number;
  logAmountStd: number;
  mccVocabulary: string[]; // index 0 is reserved for out-of-vocabulary
  accountAgeBoundariesDays: number[];
};

// Analyze phase: runs once, over the training set.
function analyze(rows: readonly RawTransaction[], version: string): TransformState {
  const logAmounts = rows.map((r) => Math.log1p(r.amountCents / 100));
  const mean = logAmounts.reduce((a, b) => a + b, 0) / logAmounts.length;
  const variance = logAmounts.reduce((a, b) => a + (b - mean) ** 2, 0) / logAmounts.length;

  const counts = new Map<string, number>();
  for (const r of rows) counts.set(r.merchantCategoryCode, (counts.get(r.merchantCategoryCode) ?? 0) + 1);
  const topCodes = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 500)
    .map(([code]) => code);

  return {
    version,
    logAmountMean: mean,
    logAmountStd: Math.sqrt(variance) || 1,
    mccVocabulary: ['<oov>', ...topCodes],
    accountAgeBoundariesDays: [7, 30, 90, 365, 1825],
  };
}

function localHour(isoInstant: string, timeZone: string): number {
  const formatted = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    hourCycle: 'h23',
    timeZone,
  }).format(new Date(isoInstant));
  return Number(formatted);
}

// Transform phase: pure and deterministic, shared by training and serving.
function transform(raw: RawTransaction, state: TransformState): Float32Array {
  const z = (Math.log1p(raw.amountCents / 100) - state.logAmountMean) / state.logAmountStd;

  const mccIndex = Math.max(0, state.mccVocabulary.indexOf(raw.merchantCategoryCode));

  const ageDays = (Date.parse(raw.occurredAt) - Date.parse(raw.accountOpenedAt)) / 86_400_000;
  const ageBucket = state.accountAgeBoundariesDays.findIndex((b) => ageDays < b);

  const hour = localHour(raw.occurredAt, raw.customerTimeZone);
  const angle = (2 * Math.PI * hour) / 24;

  return Float32Array.from([
    z,
    mccIndex,
    ageBucket === -1 ? state.accountAgeBoundariesDays.length : ageBucket,
    Math.sin(angle),
    Math.cos(angle),
  ]);
}

// Serving: the bundle travels as one artifact.
type ModelBundle = {
  transform: TransformState;
  predict: (features: Float32Array) => number; // returns fraud probability
};

class FraudScorer {
  constructor(private readonly bundle: ModelBundle) {}

  score(raw: RawTransaction): { probability: number; modelVersion: string } {
    const features = transform(raw, this.bundle.transform);
    return {
      probability: this.bundle.predict(features),
      modelVersion: this.bundle.transform.version,
    };
  }
}

// Usage with a stand-in model; in production, predict wraps the trained weights.
const trainingRows: RawTransaction[] = [
  { amountCents: 4_250, merchantCategoryCode: '5411', accountOpenedAt: '2023-01-04T00:00:00Z', occurredAt: '2026-02-10T17:30:00Z', customerTimeZone: 'America/Chicago' },
  { amountCents: 129_900, merchantCategoryCode: '5732', accountOpenedAt: '2026-02-01T00:00:00Z', occurredAt: '2026-02-10T03:12:00Z', customerTimeZone: 'America/Chicago' },
];
const state = analyze(trainingRows, 'fraud-2026-02-14');
const scorer = new FraudScorer({
  transform: state,
  predict: (f) => 1 / (1 + Math.exp(-(0.8 * f[0] - 0.3 * f[2] - 2))),
});

console.log(scorer.score({
  amountCents: 89_000,
  merchantCategoryCode: '5732',
  accountOpenedAt: '2026-02-08T00:00:00Z',
  occurredAt: '2026-02-12T09:45:00Z',
  customerTimeZone: 'America/New_York',
}));
```

ध्यान दें कि checkout सर्विस में क्या नहीं है: कोई औसत नहीं, कोई शब्दावलियाँ नहीं, अपना कोई समय क्षेत्र तर्क नहीं। यह एक bundle load करती है और `score` call करती है। जब training टीम एक feature जोड़ती है, वे `transform` बदलते हैं, फिर से प्रशिक्षित करते हैं, और एक नया bundle ship करते हैं; सर्विस कोड अपरिवर्तित है। एक बहुभाषी दुकान में, वही प्रभाव transform को model graph में ही निर्यात करने (tf.Transform, ONNX preprocessing operators) या model और transform को एक अकेले serving container में लपेटने से आता है।

## कब उपयोग करें

- कोई भी model जिसके inputs को “कच्ची संख्या को पास करें” से आगे preprocessing चाहिए, जो व्यवहार में लगभग हर model है।
- training और serving अलग codebases, भाषाओं, या टीमों में चलते हैं।
- preprocessing training data से गणना किए आँकड़ों पर निर्भर है, जैसे सामान्यीकरण, शब्दावलियाँ, या quantile buckets।
- आप एक समय-सारणी पर फिर से प्रशिक्षित करते हैं और हर model को ठीक वे आँकड़े वहन करने चाहिए जिनके साथ यह प्रशिक्षित हुआ।
- कई clients (web, mobile, batch) एक ही model को call करते हैं और आप चाहते हैं कि वे केवल कच्चे inputs भेजें।

## कब उपयोग न करें

- feature अनुरोध के बाहर के data पर निर्भर है, जैसे एक ग्राहक का आजीवन खर्च; वह एक [फ़ीचर स्टोर](../फ़ीचर-स्टोर/) में आता है, और transform इसका output उपभोग करता है।
- रूपांतरण महँगा है और कई models द्वारा साझा है (उदाहरण के लिए, एक बड़ा text encoder); इसे ऊपर एक बार गणना करना और परिणाम संग्रहीत करना इसे हर model में embed करने से सस्ता हो सकता है।
- एक फेंकने योग्य विश्लेषण जहाँ model कभी notebook से बाहर नहीं जाता। इसे तब तक सरल रखें जब तक कुछ इस पर निर्भर न हो।
- शुद्ध data सफ़ाई जो एक dataset के सभी उपभोक्ताओं पर लागू होती है, जैसे विकृत records ठीक करना। वह data pipeline में आती है, एक model के निजी transform में नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| training-serving skew का एक प्रमुख स्रोत हटाता है | transform कोड serving परिवेश में चलना चाहिए, जो भाषा या libraries को बाधित कर सकता है |
| model और preprocessing एक साथ version होते हैं; rollbacks परमाणु हैं | serving latency में transform की लागत शामिल है |
| clients कच्चा data भेजते हैं और सरल रहते हैं | analyze pass training data पर एक पूर्ण scan जोड़ता है |
| पुनरुत्पादन योग्य: कोई भी model कच्चे data से फिर से बनाया जा सकता है | models में दोहराए भारी transforms गणना बर्बाद करते हैं |
| feature अनुबंध को स्पष्ट और परीक्षण योग्य बनाता है | debugging को tooling चाहिए जो कच्चा input, features, और पूर्वानुमान एक साथ दिखाए |

केंद्रीय तनाव तर्क को model के निकट रखने और इसे व्यापक रूप से साझा करने के बीच है। transform को model से बाँधना आपको संगति और परमाणु versioning देता है। रूपांतरणों को साझा pipelines या एक feature store में ऊपर धकेलना आपको पुन: उपयोग और कम serving latency देता है, एक दूसरे artifact की क़ीमत पर जिसका version मेल खाना चाहिए। एक अच्छा नियम: वे रूपांतरण जो model के training data (आँकड़े, शब्दावलियाँ) पर निर्भर हैं model के Transform में जाते हैं; वे features जो दुनिया (aggregates, lookups) पर निर्भर हैं एक साझा store में जाते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **transform को शुद्ध बनाएँ।** कोई घड़ी पढ़ना नहीं, कोई यादृच्छिकता नहीं, कोई network calls नहीं। अगर आपको वर्तमान समय चाहिए तो इसे कच्चे input में पास करें।
- **क्रम और बराबरी-तोड़ जमाएँ।** शब्दावली क्रम नियतात्मक होना चाहिए, ऊपर के `localeCompare` बराबरी-तोड़ की तरह, वरना एक ही data के दो विश्लेषण अलग indices उत्पन्न करते हैं।
- **एक शब्दावली-से-बाहर slot आरक्षित करें।** serving समय पर अज्ञात श्रेणियाँ एक निश्चितता हैं, एक किनारे का मामला नहीं।
- **Golden परीक्षण।** training-पक्ष transform को एक निश्चित नमूने पर चलाएँ, outputs संग्रहीत करें, और assert करें कि serving-पक्ष transform समान vectors उत्पन्न करता है। किसी भी पक्ष में हर बदलाव के लिए इसे CI में चलाएँ।
- **कच्चे inputs और features log करें।** serving पर गणना किए features को log करना [निरंतर मॉडल मूल्यांकन](../निरंतर-मॉडल-मूल्यांकन/) को serving वितरणों की training वितरणों से तुलना करने और skew को जल्दी पकड़ने देता है।
- **स्थिति को weights के साथ version करें।** उन्हें एक ही निर्देशिका या registry प्रविष्टि में संग्रहीत करें; [मॉडल वर्ज़निंग](../मॉडल-वर्ज़निंग/) देखें।
- **विविधताएँ।** रूपांतरण को मॉडल ग्राफ़ में अंतःस्थापित करें (केरस प्रीप्रोसेसिंग परतें, टीएफ़ ट्रांसफ़ॉर्म), एक फ़िट की गई पाइपलाइन वस्तु उपयोग करें (`ColumnTransformer` के साथ साइकिट-लर्न `Pipeline`), या इसे एसक्यूएल में घोषित करें (बिगक्वेरी एमएल `TRANSFORM`)।

## ज्ञात उपयोग

- टेंसरफ़्लो एक्सटेंडेड का tf.Transform preprocessing को analyze और transform चरणों में बाँटता है और परिणाम को serving graph के हिस्से के रूप में निर्यात करता है।
- बिगक्वेरी ML का `CREATE MODEL ... TRANSFORM` clause preprocessing को model के साथ संग्रहीत करता है और इसे पूर्वानुमान समय पर स्वचालित रूप से फिर से लागू करता है।
- साइकिट-लर्न का `Pipeline` और `ColumnTransformer` fitted preprocessing को एक estimator के साथ bundle करते हैं ताकि एक अकेला pickled object दोनों संभाले।
- केरस preprocessing परतें जैसे `Normalization` और `StringLookup` में एक `adapt` विधि है जो data से स्थिति गणना करती है और इसे model के अंदर सहेजती है।

## संबंधित पैटर्न

- [फ़ीचर स्टोर](../फ़ीचर-स्टोर/): बाहरी data पर निर्भर features संग्रहीत करता और परोसता है; Transform का पूरक, जो अनुरोध-स्थानीय preprocessing संभालता है।
- [ML पाइपलाइन](../ml-पाइपलाइन/): analyze, transform, और train चरणों का संचालन करती है और उनके artifacts दर्ज करती है।
- [स्टेटलेस सर्विंग फ़ंक्शन](../स्टेटलेस-सर्विंग-फ़ंक्शन/): serving wrapper जो कच्चा input स्वीकार करता है और bundled transform और model चलाता है।
- [फ़ीचर क्रॉस](../फ़ीचर-क्रॉस/) और [हैश्ड फ़ीचर](../हैश्ड-फ़ीचर/): सामान्य रूपांतरण जिनकी सटीक परिभाषा training और serving के बीच मेल खानी चाहिए।
- [मॉडल वर्ज़निंग](../मॉडल-वर्ज़निंग/): transform स्थिति और weights को एक versioned इकाई मानता है।
- [निरंतर मॉडल मूल्यांकन](../निरंतर-मॉडल-मूल्यांकन/): उस skew का पता लगाता है जो एक लापता या बेमेल transform पैदा करता है।

## संदर्भ और आगे पढ़ने के लिए

- Valliappa Lakshmanan, Sara Robinson, और Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020। पुनरुत्पादन योग्यता patterns में Transform का वर्णन करता है। <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- D. Sculley और अन्य, “Hidden Technical Debt in Machine Learning Systems”, Advances in Neural Information Processing Systems 28, 2015। <https://papers.nips.cc/paper/5656-hidden-technical-debt-in-machine-learning-systems>
- Martin Zinkevich, “Rules of Machine Learning: Best Practices for ML Engineering”, Google for Developers। <https://developers.google.com/machine-learning/guides/rules-of-ml>
- TensorFlow, “Get started with TensorFlow Transform”। <https://www.tensorflow.org/tfx/transform/get_started>
- scikit-learn दस्तावेज़ीकरण, “Pipelines and composite estimators”। <https://scikit-learn.org/stable/modules/compose.html>
- Google Cloud, “Feature preprocessing with the TRANSFORM clause”, BigQuery ML दस्तावेज़ीकरण। <https://cloud.google.com/bigquery/docs/bigqueryml-transform>
- Wikipedia, “Data preprocessing”। <https://en.wikipedia.org/wiki/Data_preprocessing>
- Wikipedia, “Feature scaling”। <https://en.wikipedia.org/wiki/Feature_scaling>
