---
title: रीबैलेंसिंग
slug: रीबैलेंसिंग
category: ai-and-ml
kind: pattern
summary: भारी असंतुलित data पर एक उपयोगी classifier प्रशिक्षित करें, model द्वारा देखे class मिश्रण, loss में हर class के भार, या समस्या को ढालने के तरीके को बदलकर।
aliases:
  - पुनर्संतुलन
  - क्लास पुनर्संतुलन
  - असंतुलित-डेटा प्रबंधन
  - Rebalancing
  - Class rebalancing
  - Imbalanced-data handling
tags:
  - machine-learning
  - classification
  - imbalanced-data
  - training-data
related:
  - रीफ़्रेमिंग
  - एन्सेम्बल
  - कैस्केड
  - निरंतर-मॉडल-मूल्यांकन
  - ml-पाइपलाइन
  - फ़ीचर-स्टोर
---
# रीबैलेंसिंग

## सारांश

Rebalancing classifiers को प्रशिक्षित करने की तकनीकों का एक परिवार है जब एक class दुर्लभ हो: धोखाधड़ी, दोष, churn, दुर्लभ बीमारियाँ। आप सामान्य class को downsample करते हैं, दुर्लभ को upsample या संश्लेषित करते हैं, loss में दुर्लभ class को अधिक भार देते हैं, या समस्या को पूरी तरह फिर से ढालते हैं, और फिर आप ऐसे metrics से मूल्यांकन करते हैं जिन्हें हमेशा बहुमत की भविष्यवाणी करके धोखा नहीं दिया जा सकता। अच्छी तरह किया जाए, तो model सीखता है कि दुर्लभ class कैसी दिखती है, यह सीखने के बजाय कि इसे सुरक्षित रूप से अनदेखा किया जा सकता है।

## अन्य नाम

क्लास पुनर्संतुलन (class rebalancing), असंतुलित-डेटा प्रबंधन (imbalanced-data handling), पुनर्नमूनाकरण (resampling)। व्यक्तिगत तकनीकों के अपने नाम हैं: अंडरसैंपलिंग (या डाउनसैंपलिंग), ओवरसैंपलिंग (या अपसैंपलिंग), स्मोट (SMOTE), क्लास भारांकन, और लागत-संवेदी अधिगम।

## उद्देश्य

एक model को एक दुर्लभ लेकिन महत्वपूर्ण class के बारे में पर्याप्त संकेत दें कि यह इसे पहचानना सीखे, जबकि इसके पूर्वानुमानों को इस बारे में ईमानदार रखें कि production में वह class वास्तव में कितनी दुर्लभ है।

## समस्या

आप एक payments कंपनी के लिए एक card-धोखाधड़ी model बना रहे हैं। आप एक महीने के लेनदेन निकालते हैं: 42 लाख वैध, 2,900 धोखाधड़ी वाले। यह लगभग 0.07 प्रतिशत धोखाधड़ी है। आप एक gradient-boosted classifier प्रशिक्षित करते हैं, और validation रिपोर्ट कहती है 99.93 प्रतिशत सटीकता। हर कोई लगभग दस मिनट के लिए प्रसन्न है, जब तक कोई नहीं देखता कि model कुछ भी flag नहीं करता। हर लेनदेन के लिए “वैध” की भविष्यवाणी ठीक वही सटीकता देती है। यह सटीकता विरोधाभास है, और model ने एक कम loss का सबसे आलसी रास्ता पा लिया है।

मुद्दा एक ख़राब metric से गहरा है। training के दौरान, लगभग हर gradient step वैध लेनदेनों द्वारा संचालित होता है। मुट्ठी भर धोखाधड़ी उदाहरण कुल loss में इतना कम योगदान देते हैं कि model के पास उनके लिए feature क्षेत्र का एक हिस्सा तराशने का कोई कारण नहीं। जब यह कुछ सीखता भी है, धोखाधड़ी के लिए इसके अंक शून्य के पास गुच्छित होते हैं, और 0.5 का एक default threshold कभी नहीं चलता।

आपको चाहिए कि model दुर्लभ class पर ध्यान दे, आपको मापने का एक तरीका चाहिए कि क्या यह देता है, और आपको चाहिए कि अंतिम अंकों का कुछ अर्थ हो जब जोखिम टीम एक blocking नियम निर्धारित करती है।

## संदर्भ और प्रभावी कारक

- **दुर्लभ class ही मायने रखती है।** एक धोखाधड़ी शुल्क चूकना वास्तविक पैसा खर्च करता है; एक वैध को flag करना एक support call और कुछ ग्राहक सद्भावना खर्च करता है। लागतें असममित हैं और आमतौर पर मोटे तौर पर ज्ञात हैं।
- **data केवल एक दिशा में सस्ता है।** आपके पास लाखों बहुमत उदाहरण हैं और महीनों प्रतीक्षा किए बिना आसानी से अधिक अल्पसंख्यक वाले नहीं पा सकते।
- **मानक losses हर उदाहरण को समान मानते हैं।** एक dataset पर औसत [cross-entropy](https://en.wikipedia.org/wiki/Cross-entropy) उस class से प्रभुत्व में है जो सबसे सामान्य है।
- **सटीकता झूठ बोलती है।** भारी असंतुलन के साथ, सटीकता तुच्छ model को पुरस्कृत करती है। [Precision and recall](https://en.wikipedia.org/wiki/Precision_and_recall), [F-score](https://en.wikipedia.org/wiki/F-score), और precision-recall वक्र के नीचे का क्षेत्र सच बताते हैं।
- **resampling संभावनाओं को विकृत करता है।** 50/50 मिश्रण पर प्रशिक्षित एक model मानता है कि धोखाधड़ी सामान्य है, और इसके कच्चे अंक जोखिम को बढ़ा-चढ़ाकर बताते हैं जब तक आप उन्हें ठीक न करें।
- **कृत्रिम उदाहरण गुमराह कर सकते हैं।** interpolated अल्पसंख्यक नमूने उन क्षेत्रों में आ सकते हैं जहाँ वास्तविक धोखाधड़ी कभी नहीं होती, विशेष रूप से श्रेणीबद्ध या उच्च-आयामी features के साथ।
- **data फेंकना ग़लत लगता है।** downsampling आपके द्वारा एकत्र किए अधिकांश को त्याग देता है, जो जानकारी खर्च करता है और यह प्रश्न आमंत्रित करता है कि आपने संयोग से कौन सा उपसमूह रखा।

## समाधान

बदलें कि model किससे सीखता है, हर ग़लती की लागत कितनी है, या यह किस प्रश्न का उत्तर देता है। फिर दुर्लभ घटनाओं के अनुकूल metrics से मापें और संचालन threshold जानबूझकर चुनें।

मुख्य lever, मोटे तौर पर उस क्रम में जिसमें आपको उन्हें आज़माना चाहिए:

1. **पहले सही मूल्यांकन metric चुनें।** एक test सेट पर precision, recall, F1, और precision-recall वक्र के नीचे का क्षेत्र (PR AUC) उपयोग करें जो प्राकृतिक class वितरण रखता है। test या validation सेट को कभी rebalance न करें; इसे production जैसा दिखना चाहिए।
2. **Class weighting।** अल्पसंख्यक उदाहरणों के लिए loss को एक भार से गुणा करें, आमतौर पर `total / (classes * classCount)`। कुछ भी फेंका नहीं जाता और कोई नक़ली data नहीं दिखता। अधिकांश libraries सीधे इसका समर्थन करती हैं।
3. **बहुमत को downsample करना।** सभी अल्पसंख्यक उदाहरण और बहुमत उदाहरणों का एक यादृच्छिक अंश रखें, ताकि training सेट में, मान लीजिए, 10 प्रतिशत धोखाधड़ी हो। training तेज़ होती है और model अक्सर धोखाधड़ी देखता है। सभी त्यागे data का उपयोग करने के लिए, अलग बहुमत उपसमूहों पर कई models प्रशिक्षित करें और उन्हें जोड़ें, जो [एन्सेम्बल](../एन्सेम्बल/) के लिए स्वाभाविक रूप से उपयुक्त है।
4. **अल्पसंख्यक को upsample करना।** अल्पसंख्यक उदाहरणों को दोहराएँ, या नए संश्लेषित करें। SMOTE (Synthetic Minority Over-sampling Technique) एक अल्पसंख्यक उदाहरण और इसके अल्पसंख्यक पड़ोसियों में से एक के बीच की रेखा के साथ बिंदु बनाता है। इसे श्रेणीबद्ध और संख्यात्मक features मिलाने वाले tabular data पर सावधानी से उपयोग करें।
5. **Focal या cost-sensitive losses।** focal loss जैसे losses आसान उदाहरणों को स्वचालित रूप से कम भार देते हैं, जो मदद करता है जब बहुमत class भारी रूप से आसान हो।
6. **Reframing।** अगर दुर्लभ class अत्यंत दुर्लभ है, या ख़राब परिभाषित है, तो इसे [anomaly detection](https://en.wikipedia.org/wiki/Anomaly_detection) के रूप में मानें, या एक निरंतर मात्रा (dollars में अपेक्षित हानि) की भविष्यवाणी करें और उस पर threshold लगाएँ। [रीफ़्रेमिंग](../रीफ़्रेमिंग/) देखें।

प्रतिभागी हैं:

- **Sampler**: downsampling, upsampling, या दोनों द्वारा training सेट बनाता है, और sampling दरें दर्ज करता है।
- **Weighting नीति**: loss के लिए प्रति-class या प्रति-उदाहरण भार गणना करती है।
- **Trainer**: rebalanced data पर model fit करता है।
- **Calibrator**: कच्चे अंकों को वास्तविक-दुनिया की संभावनाओं पर वापस map करता है, resampling द्वारा प्रस्तुत prior बदलाव को पूर्ववत करते हुए।
- **Threshold selector**: एक प्राकृतिक-वितरण validation सेट पर निर्णय threshold चुनता है, व्यावसायिक लागतों या एक precision लक्ष्य का उपयोग करते हुए।

## संरचना

```mermaid
flowchart LR
    Raw[Raw labeled data, natural class mix] --> Split[Stratified split]
    Split --> Train[Training set]
    Split --> Holdout[Validation and test sets, natural mix]
    Train --> Sampler[Sampler: downsample or upsample]
    Sampler --> Trainer[Trainer with class weights]
    Trainer --> Model[Model]
    Model --> Calibrator[Calibrator: undo prior shift]
    Holdout --> Threshold[Threshold selector]
    Calibrator --> Threshold
    Threshold --> Deploy[Model plus operating threshold]
```

विभाजन पहले आता है, और यह stratified है ताकि हर विभाजन को दुर्लभ class का उचित हिस्सा मिले। केवल training विभाजन resampled होता है। model के अंक sampling दर के लिए ठीक किए जाते हैं, फिर threshold production जैसे दिखने वाले अलग रखे data के विरुद्ध चुना जाता है। जो ship होता है वह model है इसके calibration और threshold के साथ, क्योंकि अपने threshold के बिना एक model केवल आधा निर्णय है।

## उदाहरण

यह TypeScript module धोखाधड़ी model के लिए data-पक्ष का काम संभालता है: एक पुनरुत्पादन योग्य stratified विभाजन, वैध लेनदेनों का downsampling, संतुलित class भार, downsampled अंकों के लिए prior सुधार, और एक precision लक्ष्य के विरुद्ध threshold चयन। training स्वयं उस library को सौंपी जाती है जिसे आप उपयोग करते हैं।

```typescript
export interface Transaction {
  id: string;
  features: number[];
  isFraud: boolean;
}

export interface ScoredExample {
  score: number;
  isFraud: boolean;
}

// Small seeded PRNG so every experiment can be reproduced exactly.
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], rand: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

// Each class is split separately so the rare class is represented in both parts.
export function stratifiedSplit<T>(
  rows: readonly T[],
  isPositive: (row: T) => boolean,
  testFraction: number,
  rand: () => number,
): { train: T[]; test: T[] } {
  const train: T[] = [];
  const test: T[] = [];
  for (const group of [rows.filter(isPositive), rows.filter((r) => !isPositive(r))]) {
    const shuffled = shuffle(group, rand);
    const cut = Math.round(shuffled.length * testFraction);
    test.push(...shuffled.slice(0, cut));
    train.push(...shuffled.slice(cut));
  }
  return { train: shuffle(train, rand), test };
}

export function downsampleNegatives<T>(
  rows: readonly T[],
  isPositive: (row: T) => boolean,
  targetPositiveShare: number,
  rand: () => number,
): { rows: T[]; negativeKeepRate: number } {
  const positives = rows.filter(isPositive);
  const negatives = rows.filter((r) => !isPositive(r));
  const wantedNegatives = (positives.length * (1 - targetPositiveShare)) / targetPositiveShare;
  const negativeKeepRate = Math.min(1, wantedNegatives / negatives.length);
  const kept = negatives.filter(() => rand() < negativeKeepRate);
  return { rows: shuffle([...positives, ...kept], rand), negativeKeepRate };
}

// The "balanced" heuristic: rarer classes get proportionally larger weights.
export function balancedClassWeights(positives: number, negatives: number): Record<"fraud" | "legit", number> {
  const total = positives + negatives;
  return { fraud: total / (2 * positives), legit: total / (2 * negatives) };
}

// Undo the prior shift: downsampling negatives by rate r inflates the odds by 1/r.
export function correctForDownsampling(score: number, negativeKeepRate: number): number {
  const scaled = score * negativeKeepRate;
  return scaled / (scaled + (1 - score));
}

// Highest-recall threshold that still meets the precision the risk team asked for.
export function chooseThreshold(
  scored: readonly ScoredExample[],
  minPrecision: number,
): { threshold: number; precision: number; recall: number } | undefined {
  const sorted = [...scored].sort((a, b) => b.score - a.score);
  const totalPositives = sorted.filter((s) => s.isFraud).length;
  if (totalPositives === 0) return undefined;

  let truePositives = 0;
  let falsePositives = 0;
  let best: { threshold: number; precision: number; recall: number } | undefined;
  for (const example of sorted) {
    if (example.isFraud) truePositives++;
    else falsePositives++;
    const precision = truePositives / (truePositives + falsePositives);
    const recall = truePositives / totalPositives;
    if (precision >= minPrecision && (best === undefined || recall > best.recall)) {
      best = { threshold: example.score, precision, recall };
    }
  }
  return best;
}
```

यहाँ एक training script में module है। test सेट प्राकृतिक 0.07 प्रतिशत धोखाधड़ी दर रखता है, इसलिए यह जो precision और recall रिपोर्ट करता है वे वही हैं जो जोखिम टीम देखेगी।

```typescript
interface FraudModel {
  predict(features: number[]): number; // probability of fraud on the training distribution
}

declare function loadTransactions(month: string): Promise<Transaction[]>;
declare function trainGradientBoosting(
  rows: Transaction[],
  options: { classWeights?: Record<"fraud" | "legit", number> },
): Promise<FraudModel>;

const rand = mulberry32(20261101);
const transactions = await loadTransactions("2026-10");
const { train, test } = stratifiedSplit(transactions, (t) => t.isFraud, 0.2, rand);

// Downsample to 10 percent fraud, then weight what imbalance remains.
const { rows: balanced, negativeKeepRate } = downsampleNegatives(train, (t) => t.isFraud, 0.1, rand);
const fraudCount = balanced.filter((t) => t.isFraud).length;
const model = await trainGradientBoosting(balanced, {
  classWeights: balancedClassWeights(fraudCount, balanced.length - fraudCount),
});

// Weighting also shifts scores, so production systems usually fit a
// calibration curve on held-out data instead of relying on the formula alone.
const scored = test.map((t) => ({
  score: correctForDownsampling(model.predict(t.features), negativeKeepRate),
  isFraud: t.isFraud,
}));

const operatingPoint = chooseThreshold(scored, 0.8);
if (!operatingPoint) throw new Error("No threshold reaches 80 percent precision; revisit features");
console.log(
  `Block above ${operatingPoint.threshold.toFixed(4)}: ` +
    `precision ${(operatingPoint.precision * 100).toFixed(1)}%, recall ${(operatingPoint.recall * 100).toFixed(1)}%`,
);
```

मायने रखने वाले विवरण वे हैं जिन्हें ग़लत करना आसान है। विभाजन किसी भी resampling से पहले होता है, इसलिए कोई दोहराया या कृत्रिम धोखाधड़ी उदाहरण test सेट में लीक नहीं होता। sampling दर लौटाई और बाद में उपयोग की जाती है, क्योंकि 10 प्रतिशत धोखाधड़ी पर प्रशिक्षित model से एक अंक 0.07 प्रतिशत धोखाधड़ी वाली दुनिया में एक संभावना नहीं है। और threshold default 0.5 के बजाय एक व्यावसायिक आवश्यकता (“blocked लेनदेनों में से कम से कम 80 प्रतिशत वास्तव में धोखाधड़ी होने चाहिए”) से आता है।

## कब उपयोग करें

- जिस क्लास की आपको परवाह है वह डेटा का कुछ प्रतिशत या उससे कम बनाती है, और एक आधार रेखा मॉडल अधिकतर इसे अनदेखा करता है।
- ग़लत नकारात्मक और ग़लत सकारात्मक की लागतें भिन्न हैं, और आप उस अंतर को भार या एक प्रिसिज़न या रिकॉल लक्ष्य के रूप में व्यक्त कर सकते हैं।
- पूरे डेटासेट पर प्रशिक्षण धीमा है, और बहुमत को डाउनसैंपल करना अधिक संकेत खोए बिना प्रयोगों को तेज़ करेगा।
- आप प्रभाव को ईमानदारी से मापने के लिए प्राकृतिक क्लास वितरण वाला एक सत्यापन और परीक्षण सेट रख सकते हैं।
- निचले उपभोक्ताओं को कैलिब्रेटेड संभावनाएँ चाहिए, और आप रीसैंपलिंग के बाद अंकों को ठीक करने के लिए तैयार हैं।

## कब उपयोग न करें

- असंतुलन हल्का है (मान लीजिए 30/70) और एक सादा model पहले से आवश्यक recall तक पहुँचता है। rebalancing तब थोड़े लाभ के लिए जटिलता और miscalibration जोड़ता है।
- आपके पास इतने कम अल्पसंख्यक उदाहरण हैं (कुछ दर्जन) कि कोई resampling model को नहीं सिखा सकता कि वे कैसे दिखते हैं। अधिक labels एकत्र करें, नियम उपयोग करें, या anomaly detection के रूप में फिर से ढालें।
- अंकों के उपभोक्ता को कच्ची संभावनाएँ चाहिए और आपके पास बाद में उन्हें calibrate करने का कोई तरीका नहीं।
- अल्पसंख्यक उदाहरण अधिकतर label शोर हैं। शोर को upsample करना model को शोर सिखाता है।
- आपको केवल एक रैंकिंग चाहिए (उदाहरण के लिए, हर दिन मैन्युअल समीक्षा के लिए शीर्ष 100 मामले)। एक रैंकिंग metric और एक निश्चित समीक्षा budget training मिश्रण बदले बिना पर्याप्त हो सकते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| model को दुर्लभ class को अनदेखा करने के बजाय वास्तव में सीखने देता है | model के prior को बदलता है, इसलिए ठीक होने तक कच्चे अंक दुर्लभ class को बढ़ा-चढ़ाकर बताते हैं |
| downsampling training सेट सिकोड़ता है और iteration तेज़ करता है | downsampling जानकारी त्यागता है जब तक ensembles के साथ न जोड़ा जाए |
| class भार data के बारे में कुछ नहीं बदलते और आज़माने में सस्ते हैं | बड़े भार training को अधिक शोर वाला बनाते हैं और optimization को अस्थिर कर सकते हैं |
| upsampling और SMOTE हर बहुमत उदाहरण संरक्षित करते हैं | दोहराए या कृत्रिम अल्पसंख्यक उदाहरण overfitting को प्रोत्साहित करते हैं और अवास्तविक बिंदु बना सकते हैं |
| आपको ऐसे metrics और thresholds चुनने को मजबूर करता है जो वास्तविक लागतें दर्शाते हैं | sampling दरें, भार, और calibration को configuration के रूप में जोड़ता है जो model के साथ यात्रा करना चाहिए |

केंद्रीय तनाव दुर्लभ class को एक ऊँची आवाज़ देने और model के दुनिया के दृष्टिकोण को सटीक रखने के बीच है। हर rebalancing तकनीक model को एक छोटा झूठ बताती है कि दुर्लभ class कितनी सामान्य है, और वह झूठ सुधारता है कि यह classes के बीच की सीमा के बारे में क्या सीखता है। फिर आपको inference समय पर झूठ वापस लेना होगा, prior सुधार, calibration, या प्राकृतिक data पर चुने threshold के ज़रिए। जो टीमें वह दूसरा चरण छोड़ती हैं उनके पास ऐसे models होते हैं जो production में बहुत अधिक बार alarm बजाते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पहले विभाजित करें, दूसरे resample करें।** केवल training विभाजन को resample करें। अगर एक दोहराए या SMOTE-उत्पन्न उदाहरण का test सेट में एक निकट जुड़वाँ है, तो आपके metrics अत्यधिक आशावादी होंगे।
- **हर विभाजन को stratify करें।** 0.07 प्रतिशत सकारात्मक के साथ, एक यादृच्छिक 10 प्रतिशत validation विभाजन में बहुत कम धोखाधड़ी मामले हो सकते हैं। stratified विभाजन, या stratified cross-validation, गिनतियों को स्थिर रखते हैं।
- **दुर्लभ classes के लिए ROC AUC पर PR AUC को प्राथमिकता दें।** [receiver operating characteristic](https://en.wikipedia.org/wiki/Receiver_operating_characteristic) वक्र तब भी उत्कृष्ट दिख सकता है जब उपयोगी thresholds पर precision ख़राब हो, क्योंकि झूठी सकारात्मक दर विशाल बहुमत से पतली हो जाती है।
- **model के साथ sampling metadata दर्ज करें।** नकारात्मक रखने की दर, class भार, और calibration mapping को model artifact के साथ संग्रहीत करें ताकि serving कोड वही सुधार लागू करे।
- **Downsample और ensemble।** N अलग बहुमत उपसमूहों पर N models प्रशिक्षित करें, हर एक सभी अल्पसंख्यक उदाहरणों के साथ, और उनका औसत लें। आप सभी data उपयोग करते हैं जबकि हर model जल्दी प्रशिक्षित होता है।
- **समय जागरूकता के साथ जोड़ें।** धोखाधड़ी patterns भटकते हैं। class के साथ-साथ समय से भी विभाजित करें (सितंबर पर प्रशिक्षित करें, अक्टूबर पर परीक्षण करें), और [निरंतर मॉडल मूल्यांकन](../निरंतर-मॉडल-मूल्यांकन/) के साथ production में class अनुपात पर नज़र रखें।
- **इसे pipeline में पकाएँ।** sampling training का हिस्सा है, इसलिए यह एक निश्चित seed के साथ पुनरुत्पादन योग्य [ML पाइपलाइन](../ml-पाइपलाइन/) में आता है।

## ज्ञात उपयोग

- साइकिट-लर्न कई एस्टिमेटरों पर `class_weight="balanced"` उजागर करता है, ऊपर के उदाहरण जैसा ही भार सूत्र उपयोग करते हुए।
- इम्बैलेंस्ड-लर्न लाइब्रेरी यादृच्छिक अंडर- और ओवरसैंपलिंग, स्मोट और इसके प्रकार, और संतुलित एन्सेम्बल क्लासिफ़ायर प्रदान करती है जो साइकिट-लर्न पाइपलाइनों में जुड़ते हैं।
- केरस `Model.fit` में एक `class_weight` तर्क स्वीकार करता है, और एक्सजीबूस्ट द्विआधारी असंतुलन के लिए `scale_pos_weight` प्रदान करता है।
- फ़ोकल लॉस घने वस्तु पहचान के लिए प्रस्तुत किया गया, जहाँ पृष्ठभूमि क्षेत्र वस्तुओं से बहुत अधिक हैं, और अब पहचान लाइब्रेरियों में सामान्य है।
- गूगल का मशीन लर्निंग क्रैश कोर्स असंतुलित डेटासेट के लिए अपवेटिंग के साथ डाउनसैंपलिंग की अनुशंसा करता है।

## संबंधित पैटर्न

- [रीफ़्रेमिंग](../रीफ़्रेमिंग/): जब rebalancing मदद नहीं कर सकता, दुर्लभ-class classifier को anomaly detection या अपेक्षित लागत पर एक regression में बदलें।
- [एन्सेम्बल](../एन्सेम्बल/): downsampling के साथ स्वाभाविक रूप से जुड़ते हैं, हर सदस्य को एक अलग बहुमत उपसमूह देखने देते हैं।
- [कैस्केड](../कैस्केड/): दुर्लभ मामलों का एक और उत्तर, एक अकेले को फिर से भार देने के बजाय असामान्य inputs को एक विशिष्ट model तक भेजता है।
- [निरंतर मॉडल मूल्यांकन](../निरंतर-मॉडल-मूल्यांकन/): देखता है कि क्या production class अनुपात और recall अभी भी उससे मेल खाते हैं जिसके लिए आपने प्रशिक्षित किया।
- [ML पाइपलाइन](../ml-पाइपलाइन/): जहाँ sampling, weighting, और calibration हर फिर से training पर पुनरुत्पादन योग्य रूप से चलते हैं।
- [फ़ीचर स्टोर](../फ़ीचर-स्टोर/): training और serving के लिए सुसंगत features प्रदान करता है, जो अधिक मायने रखता है जब दुर्लभ-class संकेत पतला हो।

## संदर्भ और आगे पढ़ने के लिए

- Valliappa Lakshmanan, Sara Robinson, और Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, अध्याय 3, “Rebalancing”। <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Nitesh V. Chawla, Kevin W. Bowyer, Lawrence O. Hall, और W. Philip Kegelmeyer, “SMOTE: Synthetic Minority Over-sampling Technique”, *Journal of Artificial Intelligence Research* 16, 2002। <https://doi.org/10.1613/jair.953>
- Haibo He और Edwardo A. Garcia, “Learning from Imbalanced Data”, *IEEE Transactions on Knowledge and Data Engineering* 21(9), 2009। <https://doi.org/10.1109/TKDE.2008.239>
- Tsung-Yi Lin, Priya Goyal, Ross Girshick, Kaiming He, और Piotr Dollár, “Focal Loss for Dense Object Detection”, ICCV 2017। <https://arxiv.org/abs/1708.02002>
- Gary King और Langche Zeng, “Logistic Regression in Rare Events Data”, *Political Analysis* 9(2), 2001।
- Google, Machine Learning Crash Course, “Imbalanced datasets”। <https://developers.google.com/machine-learning/crash-course/overfitting/imbalanced-datasets>
- Guillaume Lemaître, Fernando Nogueira, और Christos K. Aridas, “Imbalanced-learn: A Python Toolbox to Tackle the Curse of Imbalanced Datasets in Machine Learning”, *Journal of Machine Learning Research* 18, 2017। दस्तावेज़ीकरण: <https://imbalanced-learn.org/stable/>
- Wikipedia, “Oversampling and undersampling in data analysis”। <https://en.wikipedia.org/wiki/Oversampling_and_undersampling_in_data_analysis>
