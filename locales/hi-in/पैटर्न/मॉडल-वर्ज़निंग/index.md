---
title: मॉडल वर्ज़निंग
slug: मॉडल-वर्ज़निंग
category: ai-and-ml
kind: pattern
summary: हर प्रशिक्षित model को दर्ज वंशावली वाली एक अपरिवर्तनीय, क्रमांकित release के रूप में मानें, और versions को साथ-साथ परोसें ताकि clients और operators चुन, तुलना, और वापस लौट सकें।
aliases:
  - मॉडल संस्करण प्रबंधन
  - संस्करणित मॉडल एंडपॉइंट
  - मॉडल रजिस्ट्री
  - Model Versioning
  - Versioned Model Endpoints
  - Model Registry
tags:
  - mlops
  - deployment
  - reproducibility
  - backward-compatibility
related:
  - ml-पाइपलाइन
  - निरंतर-मॉडल-मूल्यांकन
  - स्टेटलेस-सर्विंग-फ़ंक्शन
  - api-वर्ज़निंग
  - सिमेंटिक-वर्ज़निंग
  - कैनरी-रिलीज़
  - चेकपॉइंट
  - एक-बार-बिल्ड-कई-बार-डिप्लॉय
---
# मॉडल वर्ज़निंग

## सारांश

Model Versioning हर प्रशिक्षित model को एक अपरिवर्तनीय पहचानकर्ता देता है, ठीक-ठीक दर्ज करता है कि इसे क्या उत्पन्न किया (कोड, data, features, hyperparameters), और versions को अलग, संबोधित करने योग्य endpoints या aliases के रूप में deploy करता है। जो clients एक model के व्यवहार पर निर्भर हैं वे एक version pin करते हैं; बाक़ी सब `production` जैसे एक चलते alias का अनुसरण करते हैं। एक model को बदलना एक release बन जाता है जिसकी आप तुलना, staging, और वापसी कर सकते हैं, एक bucket में एक file को overwrite करने के बजाय।

## अन्य नाम

संस्करणित मॉडल एंडपॉइंट (Versioned Model Endpoints); मॉडल रजिस्ट्री (Model Registry) (सख़्ती से, registry वह store है जो पैटर्न को व्यावहारिक बनाता है, लेकिन कई टीमें दोनों नामों को परस्पर उपयोग करती हैं)।

## उद्देश्य

एक model को फिर से training और फिर से डिज़ाइन के ज़रिए विकसित होने दें बिना उन applications को तोड़े जो इसके पूर्वानुमानों का उपभोग करते हैं, और किसी भी पूर्वानुमान को ठीक उस model, और इसलिए ठीक उस data और कोड, तक खोजने योग्य बनाएँ जिसने इसे उत्पन्न किया।

## समस्या

एक धोखाधड़ी-scoring model वाली एक payments कंपनी की कल्पना करें। checkout सर्विस `POST /fraud/score` call करती है और 0.8 से ऊपर अंक वाले किसी भी लेनदेन को block करती है। जोखिम analytics टीम वही अंक dashboards में पढ़ती है, और एक chargeback सर्विस उन्हें यह तय करने के लिए उपयोग करती है कि किन विवादों का विरोध करना है।

data science टीम हर सप्ताह ताज़ा लेनदेनों पर model फिर से प्रशिक्षित करती है, परिणाम को `s3://models/fraud/latest/model.onnx` पर अपलोड करती है, और serving pods फिर से शुरू करती है। एक मंगलवार वे एक फिर से डिज़ाइन ship करते हैं: calibrated संभावनाओं वाला एक नया architecture। नया model हर offline metric से बेहतर है, लेकिन इसके अंक अलग तरह से वितरित हैं। 0.8 का अंक पहले “शीर्ष 0.5 प्रतिशत सबसे जोखिम भरा” मतलब था; अब इसका मतलब “शीर्ष 3 प्रतिशत” है। checkout छह गुना अधिक वैध cards अस्वीकार करने लगता है। किसी ने checkout कोड की एक पंक्ति नहीं बदली, और API अनुबंध में कुछ नहीं बदला: वही URL, वही JSON आकार, 0 और 1 के बीच वही संख्या।

घटना समीक्षा बदतर समस्याएँ उजागर करती है। टीम नहीं बता सकती कि किस model ने पिछले महीने एक विशिष्ट विवादित लेनदेन को अंक दिया, क्योंकि तब से `latest` चार बार overwrite हो चुका है। वे वापस नहीं लौट सकते, क्योंकि पिछला artifact चला गया है। वे पिछले महीने के model को पुनरुत्पादित भी नहीं कर सकते, क्योंकि training query ने एक table से पढ़ा जो तब से अपडेट हो चुकी है। और analytics टीम के महीने-दर-महीने धोखाधड़ी chart में एक कदम बदलाव है जिसे कोई समझा नहीं सकता।

मूल कारण यह है कि एक [machine learning](https://en.wikipedia.org/wiki/Machine_learning) model एक release artifact है जिसका व्यवहार इसके अनुबंध का हिस्सा है, और इसे एक परिवर्तनशील configuration file की तरह प्रबंधित किया जा रहा था।

## संदर्भ और प्रभावी कारक

- **models application कोड से कहीं अधिक बार बदलते हैं।** नए data पर फिर से training दैनिक या साप्ताहिक हो सकती है, और हर run सूक्ष्म रूप से अलग व्यवहार वाला एक नया artifact उत्पन्न करता है।
- **व्यवहार अनुबंध है, केवल schema नहीं।** दो models एक input और output schema साझा कर सकते हैं जबकि अंक calibration, label समूह, या एक threshold के अर्थ में भिन्न हों। उपभोक्ता अक्सर उस व्यवहार के बारे में धारणाएँ encode करते हैं।
- **उपभोक्ता अलग गति से चलते हैं।** एक dashboard आज एक नया model सहन कर सकता है; एक विनियमित credit निर्णय को स्विच करने से पहले sign-off चाहिए हो सकता है।
- **पुनरुत्पादन योग्यता और audit।** नियामकों, ग्राहकों, और आपकी अपनी debugging को जानना है कि किस model ने एक निर्णय लिया और यह कैसे बना।
- **तेज़ वापसी।** जब एक नया model production में दुर्व्यवहार करता है, तो आप पिछला वाला सेकंडों में वापस चाहते हैं, एक फिर से training के बाद नहीं।
- **कई versions चलाने की लागत।** हर live version memory, गणना, और परिचालन ध्यान उपभोग करता है।
- **Training-serving skew।** एक model केवल उन feature रूपांतरणों के साथ वैध है जिनके साथ यह प्रशिक्षित हुआ, इसलिए model version और feature कोड version को एक साथ यात्रा करनी होगी।

## समाधान

हर प्रशिक्षित model को एक [एक बार बिल्ड, कई बार डिप्लॉय](../एक-बार-बिल्ड-कई-बार-डिप्लॉय/) pipeline में एक build artifact की तरह मानें। हर training run जो एक deploy करने योग्य model उत्पन्न करता है एक नया, अपरिवर्तनीय version पंजीकृत करता है, और serving परत एक साथ कई versions load कर सकती है।

प्रतिभागी हैं:

- **Model artifact**: serialized model (weights, graph, preprocessing), अपरिवर्तनीय रूप से संग्रहीत और एक content hash द्वारा पहचाना गया।
- **मॉडल संस्करण रिकॉर्ड**: एक आर्टिफ़ैक्ट के बारे में मेटाडेटा: एक संस्करण संख्या, आर्टिफ़ैक्ट यूआरआई और हैश, प्रशिक्षण कोड कमिट, डेटासेट स्नैपशॉट, फ़ीचर स्कीमा संस्करण, हाइपरपैरामीटर, मूल्यांकन मीट्रिक, और आउटपुट अनुबंध (लेबल समूह, अंक शब्दार्थ)। यह model की [data lineage](https://en.wikipedia.org/wiki/Data_lineage) है।
- **Model registry**: version रिकॉर्डों का store, साथ में नामित aliases या चरण (`staging`, `production`, `champion`) जो विशिष्ट versions की ओर इंगित करते हैं। एक alias हिलाना वह तरीका है जिससे आप बढ़ावा देते या वापस लौटते हैं।
- **Serving परत**: एक या अधिक versions load करती है और उन्हें version-विशिष्ट endpoints (`/fraud/v3/score`) और alias endpoints (`/fraud/production/score`) पर उजागर करती है। हर प्रतिक्रिया वह version वहन करती है जिसने इसे उत्पन्न किया।
- **उपभोक्ता**: या तो एक version pin करते हैं, बाद में migrate करने की ज़िम्मेदारी स्वीकार करते हुए, या एक alias का अनुसरण करते हैं, यह स्वीकार करते हुए कि एक सहमत संगतता वादे के भीतर व्यवहार उनके नीचे बदल सकता है।

मुख्य निर्णय यह है कि एक नए *major* version के रूप में क्या गिना जाता है। Lakshmanan, Robinson, और Munn रेखा मोटे तौर पर यहाँ खींचते हैं: एक बदलाव जो बदलता है कि model इसके उपभोक्ताओं के लिए क्या अर्थ रखता है (एक नया output format, एक अलग label समूह) एक नए model या endpoint की माँग करता है, जबकि एक अपडेट जो अनुबंध रखता है, जैसे ताज़ा data पर एक फिर से training, एक नया version बनता है जिसे clients तैयार होने पर अपना सकते हैं। फिर से calibrated अंक तोड़ने वाले पक्ष पर आते हैं, जैसा ऊपर की घटना दिखाती है। [सिमेंटिक वर्ज़निंग](../सिमेंटिक-वर्ज़निंग/) से उधार लेना इसे स्पष्ट बनाता है: major संख्या उपभोक्ता अनुबंध को ट्रैक करती है, minor संख्या फिर से trainings को ट्रैक करती है, और registry दोनों दर्ज करती है।

## संरचना

```mermaid
flowchart LR
    P[ML Pipeline run] -->|register artifact + lineage| R[(Model Registry)]
    R -->|production alias: v3.4| S[Serving layer]
    R -->|staging alias: v4.0| S
    S --> V2[fraud v2.9]
    S --> V3[fraud v3.4]
    S --> V4[fraud v4.0]
    C1[Checkout: pinned v3] --> S
    C2[Dashboards: follows production] --> S
    C3[Shadow evaluator: staging] --> S
```

एक [ML पाइपलाइन](../ml-पाइपलाइन/) run एक model प्रशिक्षित और मूल्यांकन करता है और इसे इसकी वंशावली के साथ पंजीकृत करता है। registry एक version असाइन करती है और aliases दर्ज करती है। serving परत हर उस version को load करती है जो pinned या aliased है, इसलिए checkout major version 3 को call करता रहता है जबकि dashboards `production` का अनुसरण करते हैं, और एक evaluator `staging` उम्मीदवार को mirrored traffic भेजता है। बढ़ावा एक registry अपडेट है, एक फिर से deploy नहीं, और हर पूर्वानुमान उस version के साथ tagged है जिसने इसे बनाया।

## उदाहरण

नीचे का TypeScript application पक्ष दिखाता है: अपरिवर्तनीय version रिकॉर्डों और aliases वाली एक registry, और एक scoring router जो एक pinned major version या एक alias को हल करता है, loaded model को आह्वान करता है, और प्रतिक्रिया पर version की मुहर लगाता है। training और artifact भंडारण snippet के बाहर हैं।

```typescript
import { createHash } from "node:crypto";

export interface ModelVersion {
  readonly name: string;            // "fraud"
  readonly major: number;           // consumer contract
  readonly minor: number;           // retrain within the contract
  readonly artifactUri: string;     // immutable location, never overwritten
  readonly artifactSha256: string;
  readonly trainingCommit: string;
  readonly datasetSnapshot: string; // for example a table snapshot id
  readonly featureSchema: string;   // must match the serving feature code
  readonly outputContract: string;  // "calibrated-probability", "raw-score", ...
  readonly metrics: Readonly<Record<string, number>>;
  readonly registeredAt: Date;
}

export type Alias = "staging" | "production";

export class ModelRegistry {
  private readonly versions = new Map<string, ModelVersion>();
  private readonly aliases = new Map<string, string>(); // "fraud:production" -> "fraud@3.4"

  register(input: Omit<ModelVersion, "minor" | "registeredAt">, artifact: Uint8Array): ModelVersion {
    const hash = createHash("sha256").update(artifact).digest("hex");
    if (hash !== input.artifactSha256) throw new Error("artifact hash does not match record");

    const sameMajor = [...this.versions.values()].filter(
      (v) => v.name === input.name && v.major === input.major,
    );
    if (sameMajor.some((v) => v.outputContract !== input.outputContract)) {
      throw new Error(`output contract changed: register as major ${input.major + 1}`);
    }
    const minor = sameMajor.reduce((max, v) => Math.max(max, v.minor + 1), 0);
    const version: ModelVersion = Object.freeze({ ...input, minor, registeredAt: new Date() });
    this.versions.set(key(version), version);
    return version;
  }

  setAlias(name: string, alias: Alias, major: number, minor: number): void {
    const target = `${name}@${major}.${minor}`;
    if (!this.versions.has(target)) throw new Error(`unknown version ${target}`);
    this.aliases.set(`${name}:${alias}`, target);
  }

  resolve(name: string, selector: Alias | { major: number }): ModelVersion {
    if (typeof selector === "string") {
      const target = this.aliases.get(`${name}:${selector}`);
      const version = target ? this.versions.get(target) : undefined;
      if (!version) throw new Error(`no ${selector} version for ${name}`);
      return version;
    }
    // A pinned major follows the latest minor inside that contract.
    const candidates = [...this.versions.values()]
      .filter((v) => v.name === name && v.major === selector.major)
      .sort((a, b) => b.minor - a.minor);
    if (candidates.length === 0) throw new Error(`no ${name} v${selector.major}`);
    return candidates[0];
  }
}

const key = (v: Pick<ModelVersion, "name" | "major" | "minor">) => `${v.name}@${v.major}.${v.minor}`;

export interface Transaction {
  id: string;
  amountCents: number;
  merchantCategory: string;
  cardAgeDays: number;
}

export interface LoadedModel {
  predict(features: Float32Array): Promise<number>;
}

export interface ScoreResponse {
  transactionId: string;
  score: number;
  modelVersion: string;  // always returned, always logged
  outputContract: string;
}

export class FraudScoringService {
  constructor(
    private readonly registry: ModelRegistry,
    private readonly loaded: Map<string, LoadedModel>, // keyed by "fraud@3.4"
    private readonly featurize: (schema: string, tx: Transaction) => Float32Array,
  ) {}

  async score(tx: Transaction, selector: Alias | { major: number }): Promise<ScoreResponse> {
    const version = this.registry.resolve("fraud", selector);
    const model = this.loaded.get(key(version));
    if (!model) throw new Error(`${key(version)} is registered but not loaded`);

    const features = this.featurize(version.featureSchema, tx); // features match the model
    const score = await model.predict(features);
    return { transactionId: tx.id, score, modelVersion: key(version), outputContract: version.outputContract };
  }
}
```

HTTP किनारे पर उपयोग URL खंडों को selectors से map करता है, इसलिए `/fraud/v3/score` एक अनुबंध pin करता है और `/fraud/production/score` alias का अनुसरण करता है:

```typescript
function parseSelector(segment: string): Alias | { major: number } {
  if (segment === "production" || segment === "staging") return segment;
  const match = /^v(\d+)$/.exec(segment);
  if (!match) throw new Error(`bad model selector "${segment}"`);
  return { major: Number(match[1]) };
}

// Checkout pins v3 because its 0.8 threshold was tuned against v3 scores.
const result = await scoring.score(transaction, parseSelector("v3"));
auditLog.write({ ...result, decidedAt: new Date().toISOString() });

// Promotion after evaluation is an alias move; rollback is the same call with the old version.
registry.setAlias("fraud", "production", 4, 0);

declare const scoring: FraudScoringService;
declare const transaction: Transaction;
declare const auditLog: { write(entry: object): void };
declare const registry: ModelRegistry;
```

तीन विवरण मायने रखते हैं। registry एक मौजूदा major version के तहत एक नया अनुबंध पंजीकृत करने से मना करती है, जो ठीक घटना वाली ग़लती है। feature schema version के साथ यात्रा करता है, इसलिए सही रूपांतरण हमेशा लागू होता है। और version string हर प्रतिक्रिया और audit रिकॉर्ड में जाती है, इसलिए “किस model ने यह तय किया?” एक lookup है।

## कब उपयोग करें

- एक से अधिक एप्लिकेशन एक मॉडल के पूर्वानुमानों का उपभोग करते हैं, और वे सभी एक ही दिन माइग्रेट नहीं कर सकते।
- उपभोक्ता स्कोर शब्दार्थ के बारे में धारणाएँ एन्कोड करते हैं, जैसे सीमाएँ, लेबल समूह, या रैंकिंग स्थितियाँ।
- आपको पिछले निर्णयों को समझाना या ऑडिट करना होगा: क्रेडिट, धोखाधड़ी, चिकित्सा छँटाई, सामग्री मॉडरेशन, भर्ती।
- आप नियमित रूप से फिर से प्रशिक्षित करते हैं और जब एक नया मॉडल प्रोडक्शन में कम प्रदर्शन करे तो तेज़ वापसी चाहिए।
- आप लाइव ट्रैफ़िक पर [A/B testing](https://en.wikipedia.org/wiki/A/B_testing), छाया ट्रैफ़िक, या एक [कैनरी रिलीज़](../कैनरी-रिलीज़/) के साथ उम्मीदवारों की तुलना करना चाहते हैं।

## कब उपयोग न करें

- एक एकबारगी विश्लेषण या notebook model जिसके पूर्वानुमान एक बार उपभोग किए जाते हैं और कभी परोसे नहीं जाते।
- एक अकेला आंतरिक उपभोक्ता जो model के साथ एक release इकाई में deploy होता है; build में एक version tag पर्याप्त है, समानांतर endpoints के बिना।
- models जिन्हें फिर से गणना करना सस्ता है और जिनके outputs को कोई संरक्षित या audit नहीं करता, जैसे एक prototype में एक फेंकने योग्य autocomplete रैंकिंग।
- निगरानी के विकल्प के रूप में। पुराने versions रखना आपको नहीं बताता कि वर्तमान कब घटता है; वह [निरंतर मॉडल मूल्यांकन](../निरंतर-मॉडल-मूल्यांकन/) है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उपभोक्ता अपनी समय-सारणी पर अपग्रेड करते हैं | हर live version memory, गणना, और on-call ध्यान खर्च करता है |
| वापसी सेकंडों में मापी एक alias चाल है | पुराने major versions तब तक बने रहते हैं जब तक आप एक अप्रचलन नीति लागू न करें |
| किसी भी पूर्वानुमान को इसके कोड, data, और features तक खोजा जा सकता है | वंशावली पकड़ने को training और data tooling में अनुशासन चाहिए |
| models की shadow, canary, और A/B तुलना सक्षम करता है | एक model के व्यवहार के लिए क्या “तोड़ने वाला” है तय करना एक निर्णय प्रश्न है |
| audit और नियामक व्याख्या का समर्थन करता है | pinned उपभोक्ता सटीकता और निष्पक्षता सुधारों पर चुपचाप पीछे रह सकते हैं |

केंद्रीय तनाव उपभोक्ताओं के लिए स्थिरता और model की ताज़गी के बीच है। pinning downstream thresholds और व्यावसायिक नियमों की रक्षा करता है, लेकिन यह उपभोक्ताओं को सुधारों से भी बाहर रखता है, और एक बासी धोखाधड़ी model अपनी तरह की घटना है। इसे एक स्पष्ट अनुबंध से हल करें: कहें कि एक minor version क्या बदल सकता है (ताज़ा data पर सटीकता, एक प्रलेखित calibration सहनशीलता के भीतर) और किसके लिए एक नया major version चाहिए, पुराने majors के लिए अप्रचलन तिथियाँ प्रकाशित करें, और उपभोक्ताओं को एक staging alias दें ताकि वे अगले major को अपनाने से पहले उसका परीक्षण कर सकें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **कभी एक artifact overwrite न करें।** [content-addressable storage](https://en.wikipedia.org/wiki/Content-addressable_storage) या एक बार लिखे पथ उपयोग करें, और load समय पर hash सत्यापित करें।
- **पूरे bundle को version करें।** एक model अपनी preprocessing, शब्दावली files, और feature परिभाषाओं के बिना बेकार है। उन्हें एक साथ पैकेज करें, या हर एक के सटीक versions दर्ज करें, आदर्श रूप से एक [फ़ीचर स्टोर](../फ़ीचर-स्टोर/) से।
- **model versions को API versions से अलग करें।** [API वर्ज़निंग](../api-वर्ज़निंग/) अनुरोध और प्रतिक्रिया आकार को नियंत्रित करता है। Model Versioning इसके पीछे के व्यवहार को नियंत्रित करता है। आपको अक्सर दोनों चाहिए, और एक नए model major को हमेशा एक नए API version की ज़रूरत नहीं होती।
- **versions को checkpoints से अलग करें।** [चेकपॉइंट](../चेकपॉइंट/) फिर से शुरू करने और epochs चुनने के लिए मध्यवर्ती training snapshots हैं; केवल वह जिसे आप ship करते हैं एक पंजीकृत version बनता है।
- **version लौटाएँ और log करें।** इसे एक प्रतिक्रिया header या body में, और हर prediction log में रखें, ताकि निगरानी metrics को version द्वारा काट सके।
- **पंजीकरण स्वचालित करें।** versions को [ML पाइपलाइन](../ml-पाइपलाइन/) द्वारा स्वचालित रूप से पकड़ी गई वंशावली के साथ पंजीकृत किया जाना चाहिए, कभी हाथ से अपलोड द्वारा नहीं।
- **बढ़ावे को मूल्यांकन पर gate करें।** `production` alias को केवल offline metrics, निष्पक्षता जाँचों, और एक shadow या canary चरण के पास होने के बाद हिलाएँ।
- **जानबूझकर सेवानिवृत्त करें।** ट्रैक करें कि कौन से उपभोक्ता हर major version को call करते हैं, उन्हें चेतावनी दें, और उन versions को unload करें जिन्हें कोई call नहीं करता।

## ज्ञात उपयोग

- एमएलफ़्लो मॉडल रजिस्ट्री संस्करणित पंजीकृत मॉडल, उपनाम, और प्रशिक्षण रन तक वापस वंशावली प्रदान करती है।
- टेंसरफ़्लो सर्विंग एक मॉडल के कई संस्करण लोड करता है और क्लाइंटों को एक विशिष्ट संस्करण या एक लेबल किया हुआ माँगने देता है।
- अमेज़न सेजमेकर मॉडल रजिस्ट्री मॉडल संस्करणों को अनुमोदन स्थिति के साथ मॉडल पैकेजों में समूहित करती है।
- एज़्योर मशीन लर्निंग स्वचालित संस्करण संख्याओं और जॉब और डेटासेट तक वंशावली के साथ मॉडल पंजीकृत करता है।
- ऊबर का मिकेलएंजेलो प्लेटफ़ॉर्म हर प्रशिक्षित मॉडल को इसकी कॉन्फ़िगरेशन, डेटा, और मूल्यांकन परिणामों के साथ संग्रहीत करता है, और टीमों को संस्करण डिप्लॉय और तुलना करने देता है।

## संबंधित पैटर्न

- [ML पाइपलाइन](../ml-पाइपलाइन/): हर version को इसकी वंशावली के साथ उत्पन्न और पंजीकृत करती है।
- [निरंतर मॉडल मूल्यांकन](../निरंतर-मॉडल-मूल्यांकन/): live versions पर नज़र रखता है और तय करता है कि कब एक नए की ज़रूरत है।
- [स्टेटलेस सर्विंग फ़ंक्शन](../स्टेटलेस-सर्विंग-फ़ंक्शन/): serving आकार जो versioned endpoints host करता है।
- [API वर्ज़निंग](../api-वर्ज़निंग/): interface को version करता है; Model Versioning इसके पीछे के व्यवहार को version करता है।
- [सिमेंटिक वर्ज़निंग](../सिमेंटिक-वर्ज़निंग/): अनुबंध बदलावों का संकेत देने के लिए उधार ली गई क्रमांकन परिपाटी।
- [कैनरी रिलीज़](../कैनरी-रिलीज़/): एक नया version सीमित जोखिम के साथ `production` alias कैसे अर्जित करता है।
- [चेकपॉइंट](../चेकपॉइंट/): training-समय snapshots, released versions से अलग।
- [एक बार बिल्ड, कई बार डिप्लॉय](../एक-बार-बिल्ड-कई-बार-डिप्लॉय/): सामान्य build artifacts पर लागू वही अपरिवर्तनीयता अनुशासन।

## संदर्भ और आगे पढ़ने के लिए

- Valliappa Lakshmanan, Sara Robinson, और Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, अध्याय 6, “Reproducibility Design Patterns”, जो Model Versioning को कवर करता है। <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- D. Sculley और अन्य, “Hidden Technical Debt in Machine Learning Systems”, Advances in Neural Information Processing Systems 28 (NeurIPS), 2015। <https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html>
- Danilo Sato, Arif Wider, और Christoph Windheuser, “Continuous Delivery for Machine Learning”, martinfowler.com, 2019। <https://martinfowler.com/articles/cd4ml.html>
- Google Cloud, “MLOps: Continuous delivery and automation pipelines in machine learning”, Cloud Architecture Center। <https://cloud.google.com/architecture/mlops-continuous-delivery-and-automation-pipelines-in-machine-learning>
- MLflow दस्तावेज़ीकरण, “MLflow Model Registry”। <https://mlflow.org/docs/latest/ml/model-registry/>
- TensorFlow दस्तावेज़ीकरण, “TensorFlow Serving Configuration”। <https://www.tensorflow.org/tfx/serving/serving_config>
- Amazon Web Services, “Model Registration Deployment with Model Registry”, Amazon SageMaker AI Developer Guide। <https://docs.aws.amazon.com/sagemaker/latest/dg/model-registry.html>
- Microsoft, “MLOps model management with Azure Machine Learning”, Microsoft Learn। <https://learn.microsoft.com/en-us/azure/machine-learning/concept-model-management-and-deployment>
- Tom Preston-Werner, “Semantic Versioning 2.0.0”। <https://semver.org/>
- Wikipedia, “MLOps”। <https://en.wikipedia.org/wiki/MLOps>
