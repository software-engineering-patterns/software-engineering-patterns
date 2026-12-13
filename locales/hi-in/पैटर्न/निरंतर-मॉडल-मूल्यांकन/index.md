---
title: निरंतर मॉडल मूल्यांकन
slug: निरंतर-मॉडल-मूल्यांकन
category: ai-and-ml
kind: pattern
summary: एक deployed model को ताज़ा ground truth और वर्तमान input data के विरुद्ध मापते रहें, ताकि आप पता लगा सकें कि यह कब पर्याप्त अच्छा नहीं रहता और जान सकें कि कब फिर से प्रशिक्षित करना है।
aliases:
  - निरंतर मॉडल मूल्यांकन
  - सतत मूल्यांकन
  - मॉडल निगरानी
  - Continued Model Evaluation
  - Continuous evaluation
  - Model monitoring
tags:
  - machine-learning
  - monitoring
  - concept-drift
  - mlops
related:
  - ml-पाइपलाइन
  - मॉडल-वर्ज़निंग
  - बैच-सर्विंग
  - स्टेटलेस-सर्विंग-फ़ंक्शन
  - a-b-टेस्टिंग
  - कैनरी-रिलीज़
  - एप्लिकेशन-मेट्रिक्स
  - रीबैलेंसिंग
---
# निरंतर मॉडल मूल्यांकन

## सारांश

एक model का test-सेट अंक दुनिया का वर्णन करता है जैसी वह थी जब data एकत्र किया गया था। Continued Model Evaluation launch के बाद deployed model को मापता रहता है: यह हर पूर्वानुमान को log करता है, उन पूर्वानुमानों को ground truth के आने पर उससे जोड़ता है, training समय पर उपयोग किए वही गुणवत्ता metrics गणना करता है, और इस बीच drift के लिए input और output वितरणों पर नज़र रखता है। जब गुणवत्ता एक सहमत threshold से नीचे गिरती है, तो सिस्टम एक ग्राहक या एक कार्यकारी के ध्यान देने की प्रतीक्षा करने के बजाय alert करता है और फिर से training शुरू करता है।

## अन्य नाम

सतत मूल्यांकन (continuous evaluation), मॉडल निगरानी (model monitoring), मॉडल प्रदर्शन निगरानी (model performance monitoring), ड्रिफ़्ट निगरानी (drift monitoring)।

## उद्देश्य

पता लगाएँ कि एक deployed model की भविष्यसूचक गुणवत्ता कब घटती है, कारणों में अंतर करें (data drift, [concept drift](https://en.wikipedia.org/wiki/Concept_drift), या टूटी pipelines), और तय करें कि कब फिर से प्रशिक्षित करना या वापस लौटना है, एक कैलेंडर के बजाय साक्ष्य के आधार पर।

## समस्या

एक subscription कंपनी ने मार्च में एक churn model deploy किया। संचालन threshold पर इसकी validation precision 0.71 थी: इसने जिन ग्राहकों को flag किया, उनमें से 71 प्रतिशत ने वास्तव में 30 दिनों के भीतर रद्द किया। retention टीम ने उन flags के आसपास अपनी call समय-सारणी बनाई।

सितंबर में कंपनी ने एक सस्ता वार्षिक plan launch किया और अपना रद्दीकरण प्रवाह बदला। नए plan पर ग्राहक अलग व्यवहार करते हैं, और पुराना रद्दीकरण प्रवाह अब मौजूद नहीं, इसलिए model के सबसे मज़बूत features में से एक (रद्दीकरण page पर visits) अब कुछ और अर्थ रखता है। किसी ने model को नहीं छुआ। serving endpoint स्वस्थ है, latency ठीक है, त्रुटि दर शून्य है। नवंबर तक, precision 0.38 पर गिर गई है, और retention agents अपनी अधिकांश calls उन ग्राहकों पर खर्च कर रहे हैं जो कभी छोड़ने वाले नहीं थे। समस्या एक त्रैमासिक समीक्षा में “retention कार्यक्रम काम नहीं कर रहा” के रूप में सामने आती है।

अक्टूबर में इसे पकड़ने के लिए आवश्यक सारी जानकारी मौजूद थी: पूर्वानुमान किए गए, और 30 दिन बाद सिस्टम जानता था कि वास्तव में किसने रद्द किया। किसी ने दोनों को नहीं जोड़ा।

## संदर्भ और प्रभावी कारक

- **दुनिया बदलती है।** ग्राहक व्यवहार, product पेशकशें, धोखाधड़ी रणनीतियाँ, और मौसमीपन सभी बदलते हैं। अतीत पर प्रशिक्षित एक model धीरे-धीरे वर्तमान का वर्णन करना बंद कर देता है।
- **infrastructure निगरानी model गुणवत्ता के प्रति अंधी है।** एक model जो आत्मविश्वासी बकवास लौटाता है उसका uptime और latency परिपूर्ण है। [एप्लिकेशन मेट्रिक्स](../एप्लिकेशन-मेट्रिक्स/) आपको बताते हैं कि सर्विस स्वस्थ है, यह नहीं कि इसके उत्तर सही हैं।
- **ground truth देर से आता है।** क्या एक ग्राहक churn करता है 30 दिन बाद पता चलता है; क्या एक ऋण default होता है, महीनों बाद; क्या एक अनुशंसा पर click हुआ, सेकंडों बाद। मूल्यांकन को देरी के साथ काम करना होगा।
- **ground truth आंशिक या पक्षपाती हो सकता है।** आप केवल तब जानते हैं कि एक blocked लेनदेन धोखाधड़ी था अगर कोई जाँच करे; model की अपनी क्रियाएँ बदलती हैं कि आप कौन से परिणाम देखते हैं।
- **proxies जल्दी आते हैं।** input वितरण और पूर्वानुमान वितरण तुरंत उपलब्ध हैं और अक्सर गुणवत्ता के मापने योग्य रूप से गिरने से पहले बदलते हैं, लेकिन एक बदलाव का हमेशा मतलब हानि नहीं होता।
- **फिर से training पैसा खर्च करती है और जोखिम वहन करती है।** एक निश्चित समय-सारणी पर फिर से training जब कुछ नहीं बदला तो गणना बर्बाद करती है और जब कुछ अचानक बदला तो बहुत धीमी है।
- **alerts पर भरोसा होना चाहिए।** छोटी windows पर शोर वाले metrics झूठे alarms उत्पन्न करते हैं जिन्हें टीमें अनदेखा करना सीख जाती हैं।

## समाधान

model गुणवत्ता को latency और त्रुटि दर जैसी ही कठोरता के साथ एक production संकेत के रूप में मानें। मूल loop:

1. **पहचानकर्ताओं के साथ पूर्वानुमान log करें।** हर पूर्वानुमान के लिए, एक prediction id, entity id, model version, timestamp, अंक या class, और आदर्श रूप से उपयोग किए features दर्ज करें। batch और online serving दोनों log करते हैं।
2. **ground truth एकत्र करें।** परिणामों को ज्ञात होने पर पकड़ें: रद्दीकरण, chargebacks, मानव समीक्षा निर्णय, user clicks। उन्हें keyed संग्रहीत करें ताकि उन्हें पूर्वानुमानों से जोड़ा जा सके।
3. **एक समय-सारणी पर जोड़ें और मूल्यांकन करें।** एक बार पूर्वानुमानों की एक window के लिए label देरी बीत जाए, उन्हें परिणामों से जोड़ें और offline मूल्यांकन में उपयोग किए वही metrics गणना करें (precision, recall, calibration, त्रुटि), model version और महत्वपूर्ण खंडों द्वारा काटे।
4. **अग्रणी संकेतकों की लगातार निगरानी करें।** label आगमनों के बीच, inputs और पूर्वानुमानों के वितरण की तुलना एक training-समय आधार रेखा से करें, population stability index (PSI) या सांख्यिकीय परीक्षणों जैसे मापों का उपयोग करते हुए। drift को एक चेतावनी के रूप में मानें, गिरावट के प्रमाण के रूप में नहीं।
5. **तय करें।** metrics की तुलना व्यवसाय के साथ सहमत thresholds से करें। सहनशीलता के भीतर: कुछ न करें। घटा: alert करें, और हाल के data पर फिर से training के लिए [ML पाइपलाइन](../ml-पाइपलाइन/) शुरू करें। गंभीर रूप से घटा या टूटा: [मॉडल वर्ज़निंग](../मॉडल-वर्ज़निंग/) के साथ एक पिछले version पर वापस लौटें।
6. **बढ़ावा देने से पहले उम्मीदवार का मूल्यांकन करें।** एक फिर से प्रशिक्षित model को वर्तमान को बदलने से पहले हाल के अलग रखे data पर उसे हराना होगा।

प्रतिभागी हैं:

- **Prediction logger**: हर पूर्वानुमान और इसके context को टिकाऊ भंडारण में लिखता है।
- **Ground-truth collector**: व्यावसायिक सिस्टमों या मानव labeling से परिणाम ग्रहण करता है।
- **Evaluator**: पूर्वानुमानों को परिणामों से जोड़ता है और प्रति window, version, और खंड metrics गणना करता है।
- **Drift detector**: वर्तमान input और पूर्वानुमान वितरणों की तुलना एक आधार रेखा से करता है।
- **नीति**: thresholds और नियम जो metrics को क्रियाओं में बदलते हैं (कोई क्रिया नहीं, alert, फिर से training, वापस लौटना)।
- **Retraining trigger**: training pipeline शुरू करता है और इसके उम्मीदवार को मूल्यांकन में वापस खिलाता है।

## संरचना

```mermaid
flowchart LR
    Serving[Serving: online or batch] --> Log[(Prediction log)]
    Business[Business systems: cancellations, chargebacks] --> Truth[(Ground truth)]
    Log --> Drift[Drift detector vs training baseline]
    Log --> Evaluator[Evaluator: join after label delay]
    Truth --> Evaluator
    Evaluator --> Metrics[(Metrics by window, version, segment)]
    Drift --> Metrics
    Metrics --> Policy{Policy}
    Policy -->|within tolerance| Nothing[No action]
    Policy -->|degraded| Retrain[Trigger retraining pipeline]
    Policy -->|broken| Rollback[Roll back model version]
    Retrain --> Candidate[Candidate model evaluated on recent data]
    Candidate --> Serving
```

serving prediction log में लिखती है। drift detection तुरंत log पढ़ता है और इसकी तुलना training आधार रेखा से करता है। evaluator label देरी की प्रतीक्षा करता है, पूर्वानुमानों को परिणामों से जोड़ता है, और metrics लिखता है। एक नीति metrics को एक निर्णय में बदलती है, और एक फिर से प्रशिक्षित उम्मीदवार केवल पदधारी को हराने के बाद serving तक पहुँचता है।

## उदाहरण

यह TypeScript module churn model के लिए एक दैनिक job के रूप में चलता है। यह 30 या अधिक दिन पहले किए पूर्वानुमानों का वास्तविक रद्दीकरणों के विरुद्ध मूल्यांकन करता है, precision, recall, और Brier score (एक calibration-संवेदनशील त्रुटि) गणना करता है, PSI के साथ आज के पूर्वानुमान वितरण में drift मापता है, और परिणामों को एक निर्णय में बदलता है।

```typescript
export interface PredictionRecord {
  predictionId: string;
  customerId: string;
  modelVersion: string;
  predictedAt: Date;
  churnProbability: number;
}

export interface Outcome {
  customerId: string;
  canceledAt?: Date; // absent means still subscribed
}

export interface WindowMetrics {
  modelVersion: string;
  evaluated: number;
  positives: number;
  precision: number;
  recall: number;
  brierScore: number;
}

const LABEL_WINDOW_DAYS = 30;
const DAY_MS = 86_400_000;

export function evaluateWindow(
  predictions: readonly PredictionRecord[],
  outcomes: ReadonlyMap<string, Outcome>,
  threshold: number,
  now: Date,
): WindowMetrics[] {
  const byVersion = new Map<string, { tp: number; fp: number; fn: number; n: number; positives: number; squaredError: number }>();

  for (const p of predictions) {
    const labelKnownAt = p.predictedAt.getTime() + LABEL_WINDOW_DAYS * DAY_MS;
    if (labelKnownAt > now.getTime()) continue; // label not mature yet

    const canceledAt = outcomes.get(p.customerId)?.canceledAt;
    const churned = canceledAt !== undefined && canceledAt.getTime() <= labelKnownAt && canceledAt >= p.predictedAt;
    const flagged = p.churnProbability >= threshold;

    const s = byVersion.get(p.modelVersion) ?? { tp: 0, fp: 0, fn: 0, n: 0, positives: 0, squaredError: 0 };
    s.n++;
    if (churned) s.positives++;
    if (flagged && churned) s.tp++;
    else if (flagged) s.fp++;
    else if (churned) s.fn++;
    s.squaredError += (p.churnProbability - (churned ? 1 : 0)) ** 2;
    byVersion.set(p.modelVersion, s);
  }

  return [...byVersion].map(([modelVersion, s]) => ({
    modelVersion,
    evaluated: s.n,
    positives: s.positives,
    precision: s.tp + s.fp === 0 ? Number.NaN : s.tp / (s.tp + s.fp),
    recall: s.tp + s.fn === 0 ? Number.NaN : s.tp / (s.tp + s.fn),
    brierScore: s.squaredError / s.n,
  }));
}

// Population stability index between a baseline and a current sample of scores.
export function populationStabilityIndex(baseline: readonly number[], current: readonly number[], bins = 10): number {
  const sorted = [...baseline].sort((a, b) => a - b);
  const edges = Array.from({ length: bins - 1 }, (_, i) => sorted[Math.floor(((i + 1) * sorted.length) / bins)]!);
  const share = (values: readonly number[]): number[] => {
    const counts = new Array<number>(bins).fill(0);
    for (const v of values) {
      const bin = edges.findIndex((edge) => v < edge);
      counts[bin === -1 ? bins - 1 : bin]!++;
    }
    return counts.map((c) => Math.max(c / values.length, 1e-4)); // avoid log(0)
  };
  const expected = share(baseline);
  const actual = share(current);
  return expected.reduce((psi, e, i) => psi + (actual[i]! - e) * Math.log(actual[i]! / e), 0);
}

export interface EvaluationPolicy {
  minPrecision: number;
  minRecall: number;
  rollbackPrecision: number;
  maxPsi: number;
  minSamples: number;
}

export type Decision =
  | { action: "none" }
  | { action: "alert"; reason: string }
  | { action: "retrain"; reason: string }
  | { action: "rollback"; reason: string };

export function decide(metrics: WindowMetrics, psi: number, policy: EvaluationPolicy): Decision {
  if (metrics.evaluated < policy.minSamples) return { action: "none" }; // too few labels to judge
  if (metrics.precision < policy.rollbackPrecision) {
    return { action: "rollback", reason: `precision ${metrics.precision.toFixed(2)} below rollback floor` };
  }
  if (metrics.precision < policy.minPrecision || metrics.recall < policy.minRecall) {
    return {
      action: "retrain",
      reason: `precision ${metrics.precision.toFixed(2)}, recall ${metrics.recall.toFixed(2)} below target`,
    };
  }
  if (psi > policy.maxPsi) return { action: "alert", reason: `prediction drift PSI ${psi.toFixed(3)}` };
  return { action: "none" };
}
```

दैनिक job इन टुकड़ों को भंडारण, pipeline, और alerting से जोड़ता है:

```typescript
declare function loadPredictions(from: Date, to: Date): Promise<PredictionRecord[]>;
declare function loadOutcomes(customerIds: readonly string[]): Promise<Map<string, Outcome>>;
declare function loadTrainingBaselineScores(modelVersion: string): Promise<number[]>;
declare function recordMetrics(metrics: WindowMetrics, psi: number): Promise<void>;
declare function triggerRetraining(reason: string): Promise<void>;
declare function rollBackTo(previousVersion: string, reason: string): Promise<void>;
declare function notifyOnCall(message: string): Promise<void>;
declare const deployment: { currentVersion: string; previousVersion: string; threshold: number };

const now = new Date();
const matured = await loadPredictions(new Date(now.getTime() - 37 * DAY_MS), new Date(now.getTime() - 30 * DAY_MS));
const recent = await loadPredictions(new Date(now.getTime() - DAY_MS), now);
const outcomes = await loadOutcomes(matured.map((p) => p.customerId));

const psi = populationStabilityIndex(
  await loadTrainingBaselineScores(deployment.currentVersion),
  recent.filter((p) => p.modelVersion === deployment.currentVersion).map((p) => p.churnProbability),
);

const policy: EvaluationPolicy = { minPrecision: 0.6, minRecall: 0.5, rollbackPrecision: 0.3, maxPsi: 0.2, minSamples: 2_000 };

for (const metrics of evaluateWindow(matured, outcomes, deployment.threshold, now)) {
  await recordMetrics(metrics, psi);
  if (metrics.modelVersion !== deployment.currentVersion) continue;

  const decision = decide(metrics, psi, policy);
  switch (decision.action) {
    case "retrain":
      await triggerRetraining(decision.reason);
      await notifyOnCall(`Churn model degraded: ${decision.reason}; retraining started`);
      break;
    case "rollback":
      await rollBackTo(deployment.previousVersion, decision.reason);
      await notifyOnCall(`Churn model rolled back: ${decision.reason}`);
      break;
    case "alert":
      await notifyOnCall(`Churn model input drift: ${decision.reason}`);
      break;
    case "none":
      break;
  }
}
```

यहाँ कुछ विकल्प जानबूझकर हैं। metrics प्रति model version गणना किए जाते हैं, इसलिए एक rollout के दौरान एक मिश्रित सप्ताह को ग़लत नहीं पढ़ा जाता। evaluator केवल उन पूर्वानुमानों का उपयोग करता है जिनकी 30-दिन window बंद हो चुकी है; पहले मूल्यांकन करना भविष्य के रद्दीकरणों को non-churn गिनेगा और recall को उससे बुरा दिखाएगा जितना यह है। drift केवल एक alert उठाता है, क्योंकि अंकों में बदलाव ग्राहकों में एक वास्तविक बदलाव हो सकता है जिसे model सही ढंग से संभालता है। और एक न्यूनतम नमूना आकार है, इसलिए एक शांत सप्ताह शोर पर फिर से training शुरू नहीं कर सकता।

## कब उपयोग करें

- मॉडल प्रोडक्शन में है और इसके निर्णय इतने मायने रखते हैं कि मौन गिरावट पैसा, भरोसा, या सुरक्षा खर्च करेगी।
- परिवेश समय के साथ बदलता है: उपयोगकर्ता व्यवहार, विरोधी, उत्पाद, मौसम, अपस्ट्रीम डेटा स्रोत।
- वास्तविक परिणाम अंततः उपलब्ध होते हैं, देरी के साथ भी या केवल एक नमूने के लिए।
- आप एक निश्चित कैलेंडर के बजाय साक्ष्य के आधार पर फिर से प्रशिक्षित करना चाहते हैं, या सत्यापित करना चाहते हैं कि निर्धारित पुनः प्रशिक्षण वास्तव में मदद करता है।
- कई मॉडल संस्करण एक साथ चलते हैं (कैनरी, क्षेत्रीय प्रकार), और आपको उनकी लाइव डेटा पर तुलना करनी है।

## कब उपयोग न करें

- model एक एकबारगी विश्लेषण है जिसका उपयोग चल रहे निर्णयों के लिए नहीं होगा।
- मॉडल किया जा रहा संबंध निर्माण से स्थिर है, उदाहरण के लिए एक निश्चित भौतिक simulation का अनुमान लगाने वाला model; spot जाँचें पर्याप्त हो सकती हैं।
- ground truth कभी नहीं आता और कोई उचित proxy मौजूद नहीं। केवल drift निगरानी अभी भी करने लायक है, लेकिन पूर्ण continued evaluation संभव नहीं; पहले sampling और मानव labeling में निवेश करें।
- आप व्यावसायिक परिणामों पर दो उम्मीदवार models की तुलना करना चाहते हैं। वह [A/B टेस्टिंग](../a-b-टेस्टिंग/) है, जो वही logging उपयोग कर सकता है लेकिन एक अलग प्रश्न का उत्तर देता है।
- आपको केवल यह जानना है कि क्या serving infrastructure चालू है। [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/) और application metrics उसे सस्ते में कवर करते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| मौन गुणवत्ता हानि पकड़ता है जिसे infrastructure निगरानी नहीं देख सकती | टिकाऊ prediction logging और विश्वसनीय ground-truth pipelines चाहिए |
| अनुमान के बजाय ज़रूरत पर फिर से प्रशिक्षित करता है | label देरी का मतलब है कि गिरावट शुरू होने के हफ़्तों बाद पता चलती है |
| प्रति-version, प्रति-खंड metrics दिखाते हैं कि model कहाँ और क्यों विफल होता है | feedback loops: model की अपनी क्रियाएँ पक्षपात करती हैं कि आप कौन से परिणाम देखते हैं |
| drift संकेत labels आने से पहले प्रारंभिक चेतावनी देते हैं | drift alerts शोर वाले हैं और हानि सिद्ध नहीं करते |
| समय के साथ model गुणवत्ता का एक audit योग्य रिकॉर्ड बनाता है | features और पूर्वानुमान log करना भंडारण लागत और गोपनीयता दायित्व बढ़ाता है |

केंद्रीय तनाव गति और निश्चितता के बीच है। ground-truth metrics भरोसेमंद लेकिन देर से हैं; drift metrics जल्दी लेकिन अस्पष्ट हैं। labels की प्रतीक्षा का मतलब है कि ग्राहक एक पूर्ण label window के लिए एक घटे model के साथ रहते हैं; केवल drift पर कार्य करने का मतलब है जब कुछ ग़लत नहीं था तब फिर से training। दोनों उपयोग करें, अलग परिणामों के साथ: drift एक मानव-समीक्षित alert उठाता है, जबकि ground-truth गुणवत्ता में एक मापी गिरावट स्वचालित फिर से training या वापसी शुरू करती है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **launch से पहले logging डिज़ाइन करें।** एक घटना के बाद logs में prediction ids और model versions को बाद में जोड़ना दर्दनाक है। serving function को, चाहे एक [स्टेटलेस सर्विंग फ़ंक्शन](../स्टेटलेस-सर्विंग-फ़ंक्शन/) हो या [बैच सर्विंग](../बैच-सर्विंग/), पहले दिन से उन्हें लिखवाएँ।
- **feedback loops का ध्यान रखें।** अगर retention टीम हर flagged ग्राहक को call करती है और उनमें से कुछ call के कारण रुकते हैं, तो model ग़लत दिखता है जब यह सही था। सच्ची गुणवत्ता मापने के लिए एक छोटा यादृच्छिक holdout रखें जिसे कोई हस्तक्षेप नहीं मिलता।
- **metrics को काटें।** कुल precision स्थिर रह सकती है जबकि एक क्षेत्र या plan ढह जाता है। व्यवसाय के लिए मायने रखने वाले खंडों के लिए metrics ट्रैक करें।
- **class संतुलन पर नज़र रखें।** अगर सकारात्मक का हिस्सा बदलता है, तो [रीबैलेंसिंग](../रीबैलेंसिंग/) के दौरान चुने thresholds अब इच्छित precision नहीं दे सकते।
- **rollouts को मूल्यांकन पर gate करें।** एक [कैनरी रिलीज़](../कैनरी-रिलीज़/) के साथ जोड़ें: नए version को थोड़ा traffic भेजें और इसे बढ़ावा देने से पहले पदधारी के साथ इसके metrics की तुलना करें।
- **data के अनुकूल drift माप चुनें।** PSI और समान विचलन माप अंकों और binned संख्यात्मक features के लिए सामान्य हैं। उच्च-आयामी inputs पर सांख्यिकीय परीक्षणों को बहु तुलनाओं के साथ सावधानी चाहिए।
- **नीति को version करें।** thresholds और नमूना आकार निर्णय हैं; उन्हें model के साथ संग्रहीत करें और जब व्यवसाय बदले तो उनकी समीक्षा करें।

## ज्ञात उपयोग

- अमेज़न सेजमेकर मॉडल मॉनिटर एंडपॉइंट डेटा पकड़ता है, इसकी तुलना एक आधार रेखा से करता है, और मॉडल गुणवत्ता मीट्रिक गणना करने के लिए वास्तविक परिणाम लेबल मिला सकता है।
- गूगल क्लाउड का वर्टेक्स एआई मॉडल मॉनिटरिंग डिप्लॉय किए मॉडलों के लिए फ़ीचर और पूर्वानुमान वितरणों में स्क्यू और ड्रिफ़्ट का पता लगाता है।
- एज़्योर मशीन लर्निंग मॉडल मॉनिटरिंग डिप्लॉय किए मॉडलों के लिए डेटा ड्रिफ़्ट, पूर्वानुमान ड्रिफ़्ट, और वास्तविक परिणामों के विरुद्ध मॉडल प्रदर्शन ट्रैक करती है।
- टेंसरफ़्लो मॉडल एनालिसिस, टीएफ़एक्स इवैल्युएटर घटक द्वारा उपयोग किया जाता है, कटे मीट्रिक गणना करता है और उम्मीदवार मॉडलों को पुश करने से पहले एक आधार रेखा के विरुद्ध सत्यापित करता है।
- एविडेंटली जैसी ओपन-सोर्स लाइब्रेरियाँ ड्रिफ़्ट और गुणवत्ता रिपोर्ट प्रदान करती हैं जिन्हें टीमें अपनी पाइपलाइनों में चलाती हैं।

## संबंधित पैटर्न

- [ML पाइपलाइन](../ml-पाइपलाइन/): फिर से training कार्यप्रवाह जिसे continued evaluation शुरू करता है, और जहाँ उम्मीदवार models सत्यापित होते हैं।
- [मॉडल वर्ज़निंग](../मॉडल-वर्ज़निंग/): प्रति-version metrics और तेज़ वापसी संभव बनाता है।
- [बैच सर्विंग](../बैच-सर्विंग/) और [स्टेटलेस सर्विंग फ़ंक्शन](../स्टेटलेस-सर्विंग-फ़ंक्शन/): serving मोड जिनके logs evaluator को खिलाते हैं।
- [A/B टेस्टिंग](../a-b-टेस्टिंग/): व्यावसायिक परिणामों पर प्रकारों की तुलना करता है; continued evaluation समय के साथ एक model की भविष्यसूचक गुणवत्ता देखता है।
- [कैनरी रिलीज़](../कैनरी-रिलीज़/): एक नए version के live metrics जमा होने के दौरान इसके विस्फोट दायरे को सीमित करता है।
- [एप्लिकेशन मेट्रिक्स](../एप्लिकेशन-मेट्रिक्स/): परिचालन संकेत (latency, त्रुटियाँ) जो model-गुणवत्ता संकेतों के पूरक हैं।
- [रीबैलेंसिंग](../रीबैलेंसिंग/): इसके thresholds और class धारणाएँ ठीक वही हैं जिन्हें continued evaluation को समय के साथ सत्यापित करना चाहिए।

## संदर्भ और आगे पढ़ने के लिए

- Valliappa Lakshmanan, Sara Robinson, और Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, अध्याय 5, “Continued Model Evaluation”। <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- D. Sculley और सहयोगी, “Hidden Technical Debt in Machine Learning Systems”, NeurIPS 2015। <https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html>
- Eric Breck, Shanqing Cai, Eric Nielsen, Michael Salib, और D. Sculley, “The ML Test Score: A Rubric for ML Production Readiness and Technical Debt Reduction”, IEEE International Conference on Big Data, 2017। <https://research.google/pubs/the-ml-test-score-a-rubric-for-ml-production-readiness-and-technical-debt-reduction/>
- João Gama, Indrė Žliobaitė, Albert Bifet, Mykola Pechenizkiy, और Abdelhamid Bouchachia, “A Survey on Concept Drift Adaptation”, *ACM Computing Surveys* 46(4), 2014। <https://doi.org/10.1145/2523813>
- Stephan Rabanser, Stephan Günnemann, और Zachary C. Lipton, “Failing Loudly: An Empirical Study of Methods for Detecting Dataset Shift”, NeurIPS 2019। <https://arxiv.org/abs/1810.11953>
- Danilo Sato, Arif Wider, और Christoph Windheuser, “Continuous Delivery for Machine Learning”, martinfowler.com, 2019। <https://martinfowler.com/articles/cd4ml.html>
- Martin Zinkevich, “Rules of Machine Learning: Best Practices for ML Engineering”, Google for Developers। <https://developers.google.com/machine-learning/guides/rules-of-ml>
- Chip Huyen, *Designing Machine Learning Systems*, O'Reilly Media, 2022, अध्याय 8, “Data Distribution Shifts and Monitoring”। <https://www.oreilly.com/library/view/designing-machine-learning/9781098107956/>
- Microsoft, “Model monitoring in production”, Azure Machine Learning दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/machine-learning/concept-model-monitoring>
- Amazon Web Services, “Data and model quality monitoring with Amazon SageMaker Model Monitor”। <https://docs.aws.amazon.com/sagemaker/latest/dg/model-monitor.html>
