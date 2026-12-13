---
title: एन्सेम्बल
slug: एन्सेम्बल
category: ai-and-ml
kind: pattern
summary: एक ही समस्या हल करने के लिए प्रशिक्षित कई models के पूर्वानुमानों को जोड़ें ताकि उनकी व्यक्तिगत त्रुटियाँ आंशिक रूप से रद्द हों और संयुक्त पूर्वानुमान उनमें से किसी एक से अधिक सटीक और अधिक स्थिर हो।
aliases:
  - एन्सेम्बल
  - समूह अधिगम
  - मॉडल समूहन
  - मॉडलों की समिति
  - Ensembles
  - Ensemble Learning
  - Model Ensembling
  - Committee of Models
tags:
  - machine-learning
  - model-training
  - bias-variance
  - accuracy
related:
  - कैस्केड
  - सेक्शनिंग-और-वोटिंग
  - ट्रांसफ़र-लर्निंग
  - llm-ऐज़-ए-जज
  - निरंतर-मॉडल-मूल्यांकन
  - मॉडल-वर्ज़निंग
  - स्ट्रैटेजी
---
# एन्सेम्बल

## सारांश

एक ensemble एक ही कार्य पर कई models प्रशिक्षित करता है और उनके outputs को एकत्र करता है, औसत, मतदान, या एक सीखे combiner द्वारा। क्योंकि अलग models अलग ग़लतियाँ करते हैं, समुच्चय आमतौर पर अपने सर्वश्रेष्ठ सदस्य से बेहतर होता है। तीन क्लासिक परिवार हैं bagging (variance घटाने के लिए, resampled data पर कई models), boosting (bias घटाने के लिए, एक-दूसरे की त्रुटियाँ ठीक करने के लिए क्रम में प्रशिक्षित models), और stacking (एक दूसरे-स्तर का model सीखता है कि पहले-स्तर वालों को कैसे जोड़ना है)।

## अन्य नाम

[Ensemble learning](https://en.wikipedia.org/wiki/Ensemble_learning), मॉडल समूहन (model ensembling), मॉडलों की समिति (committee of models), मॉडल औसतन (model averaging)।

## उद्देश्य

एक अकेले सर्वश्रेष्ठ को खोजने के बजाय कई विविध models को जोड़कर पूर्वानुमान त्रुटि घटाएँ, विशेष रूप से उच्च-क्षमता models का variance और सरल वालों का bias।

## समस्या

आपकी lending टीम संभावना की भविष्यवाणी करती है कि एक छोटे-व्यवसाय ऋण एक वर्ष के भीतर default होगा। तीन models मौजूद हैं। application data पर एक gradient-boosted tree model कुल मिलाकर सबसे अच्छा अंक देता है। bureau data पर एक logistic regression कमज़ोर है, लेकिन यह स्थिर और अच्छी तरह calibrated है। transaction इतिहासों पर प्रशिक्षित एक neural network समृद्ध bank data वाले व्यवसायों पर शानदार और नए वालों पर अनियमित है।

हर model की एक अलग विफलता प्रोफ़ाइल है। trees पिछले वर्ष के आवेदकों की विचित्रताओं पर overfit करते हैं; थोड़े अलग नमूने पर फिर से प्रशिक्षित करें और व्यक्तिगत अंक कई बिंदु हिल जाते हैं। logistic regression अरैखिक patterns चूकता है। network पतली-file आवेदकों के लिए शोर वाला है। “सर्वश्रेष्ठ” model चुनने का मतलब इसकी विशेष कमज़ोरियाँ स्वीकार करना है, और [bias-variance tradeoff](https://en.wikipedia.org/wiki/Bias%E2%80%93variance_tradeoff) कहता है कि कोई अकेला model मुफ़्त भोजन बिंदु पर नहीं बैठता।

validation त्रुटियाँ देखते हुए, आप देखते हैं कि models अक्सर अलग आवेदकों पर ग़लत हैं। जब trees एक जोखिम को अधिक आँकते हैं, regression अक्सर नहीं आँकता। वह असहमति वह जानकारी है जिसे आप एक चुनकर फेंक रहे हैं।

## संदर्भ और प्रभावी कारक

- **त्रुटियों की संरचना है।** हर model की त्रुटि bias (व्यवस्थित चूक), variance (training नमूने के प्रति संवेदनशीलता), और अपरिहार्य शोर में विघटित होती है। अलग तकनीकें अलग हिस्सों पर हमला करती हैं।
- **विविधता ही भुगतान करती है।** एक ही model की दस प्रतियों का औसत कुछ नहीं पाता। सदस्यों को अलग तरह से ग़लत होना चाहिए, अलग data नमूनों, features, algorithms, या यादृच्छिक आरंभों के ज़रिए।
- **गणना और latency गुणा होती हैं।** पाँच सदस्य पाँच गुना training और, जब तक distilled न हों, पाँच गुना inference खर्च करते हैं।
- **व्याख्याएँ कठिन होती हैं।** नियामक और ग्राहक एक निर्णय के कारण माँग सकते हैं; एक समिति एक अकेले scorecard से समझाने में कठिन है।
- **संचालन भी गुणा होते हैं।** हर सदस्य को निगरानी, फिर से training, और versioning चाहिए, और उन्हें संगत रहना चाहिए।
- **जोड़ने के लिए calibration मायने रखता है।** संभावनाओं का औसत केवल तब समझ में आता है जब हर सदस्य की संभावनाओं का मोटे तौर पर एक ही अर्थ हो।

## समाधान

कई models प्रशिक्षित करें जो व्यक्तिगत रूप से उचित और सामूहिक रूप से विविध हों, फिर उनके पूर्वानुमान जोड़ें।

- **Bagging** ([bootstrap aggregating](https://en.wikipedia.org/wiki/Bootstrap_aggregating)): हर सदस्य को training data के एक bootstrap नमूने (प्रतिस्थापन के साथ निकाला) पर प्रशिक्षित करें, फिर औसत या मतदान करें। यह variance घटाता है और deep trees जैसे अस्थिर, उच्च-क्षमता learners के अनुकूल है। [Random forests](https://en.wikipedia.org/wiki/Random_forest) अतिरिक्त विविधता के लिए हर विभाजन पर यादृच्छिक feature उपसमूह जोड़ते हैं।
- **[Boosting](https://en.wikipedia.org/wiki/Boosting_(machine_learning))**: कमज़ोर learners को क्रम में प्रशिक्षित करें, हर एक उन उदाहरणों पर ध्यान केंद्रित करता है जो पिछले वालों ने ग़लत किए (AdaBoost) या अवशिष्ट त्रुटियों को fit करता है (gradient boosting)। यह bias घटाता है। परिणाम एक अकेला योगात्मक model है, यही कारण है कि gradient-boosted trees व्यवहार में एक model जैसे लगते हैं।
- **Stacking** (stacked generalization): विषम base models प्रशिक्षित करें, फिर यह सीखने के लिए कि हर एक पर कितना भरोसा करना है, संभवतः input के आधार पर, उनके out-of-fold पूर्वानुमानों पर एक meta-model प्रशिक्षित करें।
- **सरल औसत या मतदान** स्वतंत्र रूप से प्रशिक्षित models में, अलग random seeds वाले कई deep networks सहित, सबसे सस्ता प्रकार है और अक्सर आश्चर्यजनक रूप से प्रभावी है।

प्रतिभागी:

- **Base models (सदस्य)**: हर एक पूरी समस्या हल करने के लिए प्रशिक्षित।
- **विविधता स्रोत**: resampling, feature उपसमूह, अलग algorithms, या अलग seeds।
- **Combiner**: एक औसत नियम, एक मतदान, या एक प्रशिक्षित meta-model।
- **Ensemble facade**: समिति को callers के सामने एक अकेले model के रूप में प्रस्तुत करता है।

## संरचना

```mermaid
flowchart LR
  X[loan application] --> M1[gradient-boosted trees]
  X --> M2[logistic regression]
  X --> M3[neural network]
  M1 --> C{combiner}
  M2 --> C
  M3 --> C
  C --> Y[default probability]
  C --> U[disagreement score]
```

हर सदस्य एक ही input प्राप्त करता है और अपना पूर्वानुमान उत्पन्न करता है। combiner उन्हें मिलाता है, या तो एक निश्चित नियम द्वारा या अलग रखे सदस्य पूर्वानुमानों पर प्रशिक्षित एक meta-model के साथ। एक उपयोगी उप-उत्पाद सदस्यों के outputs का फैलाव है, जो संकेत देता है कि ensemble इस input के बारे में कितना अनिश्चित है।

## उदाहरण

नीचे की scoring सर्विस तीन मौजूदा credit models को लपेटती है। यह भारित औसत और stacking का समर्थन करती है, जहाँ एक छोटा logistic meta-model अलग रखे पूर्वानुमानों पर fit होता है। यह सदस्यों की असहमति भी रिपोर्ट करती है, जिसका उपयोग ऋण कार्यप्रवाह अनिश्चित आवेदनों को एक underwriter को भेजने के लिए करता है।

```typescript
type LoanApplication = {
  applicantId: string;
  annualRevenue: number;
  yearsInBusiness: number;
  requestedAmount: number;
  bureauScore: number | null;
};

interface RiskModel {
  readonly name: string;
  predictDefault(app: LoanApplication): Promise<number>; // probability in [0, 1]
}

interface Combiner {
  combine(memberProbabilities: readonly number[]): number;
}

class WeightedAverage implements Combiner {
  constructor(private readonly weights: readonly number[]) {}
  combine(p: readonly number[]): number {
    const total = this.weights.reduce((a, b) => a + b, 0);
    return p.reduce((sum, v, i) => sum + v * this.weights[i], 0) / total;
  }
}

const logit = (p: number) => Math.log(Math.max(p, 1e-6) / Math.max(1 - p, 1e-6));
const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

// Stacking: a logistic meta-model over member logits, fitted on held-out data.
class LogisticStacker implements Combiner {
  private constructor(private readonly coefficients: number[]) {}

  static fit(heldOut: readonly { members: number[]; defaulted: 0 | 1 }[], epochs = 500): LogisticStacker {
    const k = heldOut[0].members.length;
    const w = Array(k + 1).fill(0); // last entry is the intercept
    for (let e = 0; e < epochs; e++) {
      for (const row of heldOut) {
        const z = row.members.reduce((s, p, i) => s + w[i] * logit(p), w[k]);
        const err = sigmoid(z) - row.defaulted;
        row.members.forEach((p, i) => (w[i] -= 0.05 * (err * logit(p) + 0.01 * w[i])));
        w[k] -= 0.05 * err;
      }
    }
    return new LogisticStacker(w);
  }

  combine(p: readonly number[]): number {
    const k = p.length;
    return sigmoid(p.reduce((s, v, i) => s + this.coefficients[i] * logit(v), this.coefficients[k]));
  }
}

type EnsembleScore = {
  probability: number;
  disagreement: number; // standard deviation of member probabilities
  members: Record<string, number>;
};

class RiskEnsemble {
  constructor(
    private readonly members: readonly RiskModel[],
    private readonly combiner: Combiner,
  ) {}

  async score(app: LoanApplication): Promise<EnsembleScore> {
    const probabilities = await Promise.all(this.members.map((m) => m.predictDefault(app)));
    const mean = probabilities.reduce((a, b) => a + b, 0) / probabilities.length;
    const variance = probabilities.reduce((a, b) => a + (b - mean) ** 2, 0) / probabilities.length;
    return {
      probability: this.combiner.combine(probabilities),
      disagreement: Math.sqrt(variance),
      members: Object.fromEntries(this.members.map((m, i) => [m.name, probabilities[i]])),
    };
  }
}

// Stand-ins for deployed models, each with a different view of risk.
const trees: RiskModel = {
  name: 'gbt-application-v7',
  predictDefault: async (a) => sigmoid(-1.5 - 0.4 * a.yearsInBusiness + 2 * (a.requestedAmount / a.annualRevenue)),
};
const bureau: RiskModel = {
  name: 'logreg-bureau-v3',
  predictDefault: async (a) => (a.bureauScore === null ? 0.15 : sigmoid(4 - a.bureauScore / 150)),
};
const transactions: RiskModel = {
  name: 'nn-transactions-v12',
  predictDefault: async (a) => (a.yearsInBusiness < 1 ? 0.35 : 0.08),
};

const heldOut = [
  { members: [0.10, 0.12, 0.08], defaulted: 0 as const },
  { members: [0.62, 0.40, 0.55], defaulted: 1 as const },
  { members: [0.20, 0.05, 0.30], defaulted: 0 as const },
  { members: [0.45, 0.50, 0.70], defaulted: 1 as const },
  { members: [0.30, 0.20, 0.40], defaulted: 0 as const },
  { members: [0.25, 0.30, 0.35], defaulted: 1 as const },
];

const ensemble = new RiskEnsemble([trees, bureau, transactions], LogisticStacker.fit(heldOut));
const result = await ensemble.score({
  applicantId: 'biz-88231',
  annualRevenue: 420_000,
  yearsInBusiness: 0.5,
  requestedAmount: 150_000,
  bureauScore: null,
});

const needsUnderwriter = result.disagreement > 0.12 || result.probability > 0.3;
console.log(result, needsUnderwriter ? 'route to underwriter' : 'auto-decision');

// A simpler alternative when no held-out data is available yet.
const averaged = new RiskEnsemble([trees, bureau, transactions], new WeightedAverage([2, 1, 1]));
console.log((await averaged.score({ applicantId: 'biz-1', annualRevenue: 1_000_000, yearsInBusiness: 6, requestedAmount: 80_000, bureauScore: 720 })).probability);
```

stacker उन पूर्वानुमानों पर fit होता है जो सदस्यों ने उस data पर किए जिस पर उनमें से कोई भी प्रशिक्षित नहीं हुआ। इसे training-सेट पूर्वानुमानों पर fit करना इसे सिखाएगा कि जिस भी सदस्य ने सबसे अधिक overfit किया उस पर भरोसा करे। यहाँ की छह अलग रखी पंक्तियाँ केवल उदाहरण को छोटा रखती हैं; व्यवहार में आप हज़ारों उपयोग करते हैं, आमतौर पर [k-fold cross-validation](https://en.wikipedia.org/wiki/Cross-validation_(statistics)) से। सदस्य `Promise.all` के ज़रिए समवर्ती रूप से चलते हैं, इसलिए latency योग के बजाय सबसे धीमे सदस्य की होती है।

## कब उपयोग करें

- एक या दो प्रतिशत की सटीकता सुधार वास्तविक पैसे के लायक हैं, जैसे क्रेडिट, धोखाधड़ी, विज्ञापन, और खोज रैंकिंग में।
- आपका सर्वश्रेष्ठ अकेला मॉडल उच्च-वेरिएंस है: एक नए नमूने या सीड पर फिर से प्रशिक्षित होने पर इसके पूर्वानुमान स्पष्ट रूप से बदलते हैं।
- आपके पास पहले से कई अच्छे, अलग मॉडल हैं (उदाहरण के लिए, अलग टीमों या डेटा स्रोतों से) और आपको उनमें से चुनना है।
- आप एक सस्ता अनिश्चितता संकेत चाहते हैं: सदस्य असहमति “यह इनपुट असामान्य है” के लिए एक व्यावहारिक प्रतिनिधि है।
- सारणीबद्ध समस्याएँ जहाँ ग्रेडिएंट-बूस्टेड ट्री या रैंडम फ़ॉरेस्ट डिफ़ॉल्ट हैं; आप पहले से एक एन्सेम्बल उपयोग कर रहे हैं, और इसे ट्यून करना मुख्य काम है।

## कब उपयोग न करें

- latency या लागत budgets प्रति अनुरोध कई models को सोख नहीं सकते; एक model में [knowledge distillation](https://en.wikipedia.org/wiki/Knowledge_distillation) पर विचार करें, या एक [कैस्केड](../कैस्केड/) जो महँगे models को केवल ज़रूरत पर call करता है।
- निर्णयों को नियामकों या ग्राहकों को सरल कारण codes के साथ समझाना होगा, और ensemble का लाभ व्याख्या बोझ को उचित नहीं ठहराता।
- सदस्य अत्यधिक सहसंबद्ध हैं (एक ही data, एक ही features, एक ही algorithm); आप लगभग एक ही पूर्वानुमान के लिए कई बार भुगतान करते हैं।
- समस्या model variance के बजाय data गुणवत्ता या label शोर से सीमित है; models जोड़ना ग़लत labels ठीक नहीं करता।
- आप प्रति input एक अलग model चुन रहे हैं; वह routing है, जैसे [LLM रूटिंग](../llm-रूटिंग/) या [कैस्केड](../कैस्केड/) में, एक ensemble नहीं, जहाँ हर सदस्य हर प्रश्न का उत्तर देता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| आमतौर पर किसी भी अकेले सदस्य से अधिक सटीक | training और inference लागत गुणा होती है |
| variance (bagging) या bias (boosting) घटाता है | समझाने और audit करने में कठिन |
| फिर से trainings में अधिक स्थिर पूर्वानुमान | version, निगरानी, और संगत रखने के लिए अधिक artifacts |
| सदस्य असहमति एक अनिश्चितता संकेत देती है | जब सदस्य सहसंबद्ध हों तो लाभ तेज़ी से सिकुड़ते हैं |
| टीमों को अलग data स्रोतों से models जोड़ने देता है | stacking एक और model जोड़ता है जो overfit कर सकता है |

केंद्रीय तनाव सटीकता और सरलता के बीच है। ensembles विश्वसनीय रूप से benchmarks और प्रतियोगिताएँ जीतते हैं, यही कारण है कि वे tabular machine learning में हर जगह हैं। फिर भी हर सदस्य एक और चीज़ है जो भटक सकती, टूट सकती, या समझाने की ज़रूरत हो सकती है। प्रतिबद्ध होने से पहले पूछें कि latency budgets और परिचालन लागत के बाद production में कितना लाभ बचता है। अक्सर एक अच्छी तरह tuned gradient-boosted model, जो आंतरिक रूप से एक ensemble है, अधिकतम एक विषम साथी के साथ, अधिकांश लाभ पकड़ लेता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **विविधता इंजीनियर करें।** data (bootstrap, समय windows), features, algorithms, और seeds बदलें। validation data पर सदस्य त्रुटियों का युग्मवार सहसंबंध मापें; लगभग हर चीज़ पर सहमत होने वाले सदस्य कम जोड़ते हैं।
- **औसत से पहले calibrate करें।** हर सदस्य पर Platt scaling या isotonic regression जैसे [calibration](https://en.wikipedia.org/wiki/Calibration_(statistics)) लागू करें, या एक stacker को भार सीखने दें।
- **केवल out-of-fold पूर्वानुमानों पर stack करें।** training-सेट पूर्वानुमानों से leakage क्लासिक stacking bug है।
- **ensemble को एक इकाई के रूप में version करें।** एक सदस्य को बदलना stacker के weights का अर्थ बदलता है; combiner फिर से प्रशिक्षित करें और [मॉडल वर्ज़निंग](../मॉडल-वर्ज़निंग/) के साथ एक नया ensemble version प्रकाशित करें।
- **शालीनता से घटें।** पहले से तय करें कि अगर एक सदस्य का समय समाप्त होता है तो क्या होता है: इसे छोड़ें और weights फिर से सामान्य करें, या अनुरोध विफल करें।
- **सदस्यों की व्यक्तिगत रूप से निगरानी करें।** प्रति सदस्य [निरंतर मॉडल मूल्यांकन](../निरंतर-मॉडल-मूल्यांकन/) उसे पकड़ता है जो भटका जबकि ensemble औसत अभी भी ठीक दिखता है।
- **distillation पर विचार करें** जब serving लागत मायने रखती है: ensemble के outputs की नक़ल करने के लिए एक अकेला student model प्रशिक्षित करें।

## ज्ञात उपयोग

- रैंडम फ़ॉरेस्ट (ब्राइमन, 2001) और एक्सजीबूस्ट, लाइटजीबीएम, और कैटबूस्ट जैसी ग्रेडिएंट-बूस्टेड ट्री लाइब्रेरियाँ, सारणीबद्ध डेटा के लिए मानक उपकरण।
- साइकिट-लर्न `BaggingClassifier`, `RandomForestClassifier`, `GradientBoostingClassifier`, `VotingClassifier`, और `StackingClassifier` प्रदान करता है।
- नेटफ़्लिक्स पुरस्कार 2009 में एक टीम ने जीता जिसके समाधान ने बड़ी संख्या में मॉडलों को मिश्रित किया।
- छवि वर्गीकरण बेंचमार्क नियमित रूप से अलग सीड या आर्किटेक्चर के साथ प्रशिक्षित नेटवर्कों के एन्सेम्बल से परिणाम रिपोर्ट करते हैं।

## संबंधित पैटर्न

- [कैस्केड](../कैस्केड/): कई models भी उपयोग करता है, लेकिन उन्हें क्रम में call करता है और जल्दी रुकता है; ensembles हर input के लिए सभी सदस्यों को call करते हैं।
- [सेक्शनिंग और वोटिंग](../सेक्शनिंग-और-वोटिंग/): LLM-कार्यप्रवाह समकक्ष, कई model calls समानांतर में चलाता है और परिणाम पर मतदान करता है।
- [LLM-ऐज़-ए-जज](../llm-ऐज़-ए-जज/): स्वतंत्र उत्तरों को जोड़ने के बजाय दूसरे के output का मूल्यांकन करने के लिए एक model उपयोग करता है।
- [ट्रांसफ़र लर्निंग](../ट्रांसफ़र-लर्निंग/): एक पूर्व-प्रशिक्षित model के कई fine-tuned प्रकार ensemble सदस्यों का एक सामान्य स्रोत हैं।
- [निरंतर मॉडल मूल्यांकन](../निरंतर-मॉडल-मूल्यांकन/): production में हर सदस्य और संयुक्त output की निगरानी करता है।
- [मॉडल वर्ज़निंग](../मॉडल-वर्ज़निंग/): सदस्यों और combiner को एक deploy करने योग्य version के रूप में ट्रैक करता है।
- [स्ट्रैटेजी](../स्ट्रैटेजी/): combiner एक strategy object है; औसत, मतदान, और stacking विनिमेय हैं।

## संदर्भ और आगे पढ़ने के लिए

- Valliappa Lakshmanan, Sara Robinson, और Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020। समस्या प्रतिनिधित्व patterns में Ensembles का वर्णन करता है। <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Thomas G. Dietterich, “Ensemble Methods in Machine Learning”, *Multiple Classifier Systems* (MCS 2000) में, Lecture Notes in Computer Science 1857, Springer, 2000। <https://doi.org/10.1007/3-540-45014-9_1>
- Leo Breiman, “Bagging Predictors”, *Machine Learning* 24, 1996। <https://doi.org/10.1007/BF00058655>
- Leo Breiman, “Random Forests”, *Machine Learning* 45, 2001। <https://doi.org/10.1023/A:1010933404324>
- David H. Wolpert, “Stacked Generalization”, *Neural Networks* 5(2), 1992। <https://doi.org/10.1016/S0893-6080(05)80023-1>
- Tianqi Chen और Carlos Guestrin, “XGBoost: A Scalable Tree Boosting System”, KDD, 2016। <https://arxiv.org/abs/1603.02754>
- Geoffrey Hinton, Oriol Vinyals, और Jeff Dean, “Distilling the Knowledge in a Neural Network”, 2015। <https://arxiv.org/abs/1503.02531>
- scikit-learn दस्तावेज़ीकरण, “Ensembles: Gradient boosting, random forests, bagging, voting, stacking”। <https://scikit-learn.org/stable/modules/ensemble.html>
- Wikipedia, “Ensemble learning”। <https://en.wikipedia.org/wiki/Ensemble_learning>
