---
title: कैस्केड
slug: कैस्केड
category: ai-and-ml
kind: pattern
summary: models को क्रम में जोड़ें ताकि हर चरण उन inputs को संभाले जिनके बारे में यह आश्वस्त है और केवल बाक़ी को एक बाद के, अधिक विशिष्ट या अधिक महँगे चरण को भेजे।
aliases:
  - कैस्केड
  - सोपान
  - मॉडल कैस्केड
  - कैस्केडिंग क्लासिफ़ायर
  - बहु-चरण अनुमान
  - Cascade
  - Model Cascade
  - Cascading Classifiers
  - Multi-Stage Inference
tags:
  - machine-learning
  - inference
  - cost-optimization
  - model-serving
related:
  - एन्सेम्बल
  - llm-रूटिंग
  - टू-फ़ेज़-प्रेडिक्शन
  - ह्यूमन-इन-द-लूप
  - ml-पाइपलाइन
  - चेन-ऑफ़-रिस्पॉन्सिबिलिटी
  - रीफ़्रेमिंग
  - फ़ॉलबैक
---
# कैस्केड

## सारांश

एक cascade models का एक क्रम चलाता है जिसमें पहले के चरण तय करते हैं कि कौन से inputs बाद के चरणों में जाते हैं। सामान्य आकार सस्ते-से-महँगा है: एक तेज़ model आसान बहुमत का उत्तर देता है और कठिन या अस्पष्ट शेष को एक धीमे, अधिक सटीक model तक, और अंत में एक मनुष्य तक बढ़ाता है। एक दूसरा आकार एक समस्या को उप-समस्याओं में बाँटता है: एक model पता लगाता है कि एक input किस प्रकार का मामला है, और उस प्रकार के लिए विशिष्ट एक model पूर्वानुमान करता है। किसी भी तरह, हर चरण वह काम करता है जिसमें यह अच्छा है, और पूरा सिस्टम किसी भी अकेले model से सस्ता या अधिक सटीक है।

## अन्य नाम

मॉडल कैस्केड (model cascade), [cascading classifiers](https://en.wikipedia.org/wiki/Cascading_classifiers), बहु-चरण अनुमान (multi-stage inference), और, खोज में, बहु-चरण रैंकिंग (multi-stage ranking) या पुनर्प्राप्ति-फिर-पुनर्रैंक (retrieve-then-rerank)।

## उद्देश्य

महँगी गणना, या मानव ध्यान, केवल उन inputs पर खर्च करें जिन्हें इसकी ज़रूरत है, और अलग उप-आबादियों वाली समस्याओं को उन चरणों में तोड़ें जिनमें से हर एक को अच्छी तरह हल किया जा सके।

## समस्या

आपके marketplace को प्रतिदिन बीस लाख product listings मिलती हैं, और हर एक को live होने से पहले निषिद्ध वस्तुओं के लिए जाँचा जाना चाहिए। आपके पास एक बड़ा multimodal model है जो title, विवरण, और photos पढ़ता है और उत्कृष्ट सटीकता के साथ नीति उल्लंघनों का निर्णय करता है। इसकी लागत प्रति listing लगभग एक cent है और यह दो सेकंड लेता है। इसे हर listing पर चलाने की लागत प्रतिदिन $20,000 है और हर विक्रेता को देरी होती है।

फिर भी, traffic को देखें। लगभग 90% listings स्पष्ट रूप से ठीक हैं: एक पुरानी paperback, एक phone case, एक bicycle helmet। कुछ और प्रतिशत स्पष्ट रूप से बुरी हैं: keywords और image hashes जो ज्ञात नक़ली या प्रतिबंधित products से मेल खाते हैं। text features पर एक छोटा logistic regression और एक perceptual hash lookup उन्हें एक millisecond में एक cent के एक छोटे अंश में संभालते हैं। केवल अस्पष्ट शेष, शायद 5%, को वास्तव में बड़े model की ज़रूरत है, और उनमें से एक अंश को एक trust-and-safety विशेषज्ञ की।

विपरीत समस्या उसी कंपनी में कहीं और दिखती है। shipping-समय model ख़राब प्रदर्शन करता है क्योंकि अधिकांश parcels सामान्य ground networks से जाते हैं जबकि एक अल्पसंख्यक बिल्कुल अलग गतिशीलता वाले customs या freight brokers से जाता है। उन सभी पर प्रशिक्षित एक model दोनों में औसत दर्जे का है। आप बेहतर करेंगे कि पहले तय करें “क्या यह एक अंतर्राष्ट्रीय freight shipment है?” और फिर केवल उस प्रकार पर प्रशिक्षित एक model से भविष्यवाणी करें।

## संदर्भ और प्रभावी कारक

- **input कठिनाई भिन्न होती है।** अधिकांश वास्तविक traffic आसान है; एक लंबी पूँछ कठिन है। कठिन पूँछ के लिए आकार का एक अकेला model आसान थोक पर क्षमता बर्बाद करता है।
- **लागत और latency model आकार के साथ बढ़ती हैं।** बड़े models प्रति पूर्वानुमान अधिक खर्च करते हैं और धीरे उत्तर देते हैं।
- **आत्मविश्वास अपूर्ण है।** escalation एक चरण के यह जानने पर निर्भर है कि यह कब ग़लत हो सकता है। uncalibrated अंक thresholds को अविश्वसनीय बनाते हैं।
- **त्रुटियाँ जुड़ती हैं।** एक आत्मविश्वास से ग़लत प्रारंभिक चरण कभी escalate नहीं करता; इसकी ग़लती अंतिम है। cascade की सटीकता इसके पहले चरणों के झूठे आत्मविश्वास से सीमित है।
- **उप-आबादियाँ भिन्न होती हैं।** जब दुर्लभ मामले अलग व्यवहार करते हैं, तो हर चीज़ पर प्रशिक्षित एक model सामान्य मामले से प्रभुत्व में होता है।
- **अधिक चरण, अधिक संचालन।** हर चरण का अपना training data, thresholds, निगरानी, और versions हैं, और एक में बदलाव अगले द्वारा देखे traffic को बदलते हैं।

## समाधान

models को चरणों के रूप में व्यवस्थित करें। हर चरण एक आत्मविश्वास अंक के साथ एक पूर्वानुमान उत्पन्न करता है, और प्रति चरण एक निर्णय नियम या तो पूर्वानुमान स्वीकार करता है और रुकता है, या input (और वैकल्पिक रूप से चरण का output) अगले चरण को भेजता है। अंतिम चरण हमेशा उत्तर देता है; अक्सर यह एक मानव समीक्षक है।

हर चरण के thresholds को downstream लागत को ध्यान में रखते हुए validation data पर निर्धारित करें। एक सस्ते पहले चरण के लिए, आप आमतौर पर इसके स्वीकार किए निर्णयों पर बहुत उच्च [precision](https://en.wikipedia.org/wiki/Precision_and_recall) चाहते हैं, और आप स्वीकार करते हैं कि यह सख़्ती से आवश्यक से अधिक escalate करेगा। हर चरण के अंकों को calibrate करें ताकि thresholds वही अर्थ रखें जो वे कहते हैं।

समस्या-विभाजन प्रकार के लिए, पहला चरण एक classifier है जो उप-आबादी की पहचान करता है, और हर बाद का चरण केवल अपनी उप-आबादी पर प्रशिक्षित एक विशिष्ट model है। बाद के models को उन मामलों पर प्रशिक्षित करें जो पहला चरण वास्तव में उन्हें भेजता है, ground-truth समूहों पर नहीं, ताकि वे पहले चरण की ग़लतियों सहित यथार्थवादी inputs देखें।

प्रतिभागी:

- **चरण**: सबसे सस्ते या सबसे सामान्य से सबसे महँगे या सबसे विशिष्ट तक क्रमबद्ध models।
- **Gate (निर्णय नियम)**: प्रति चरण, thresholds जो स्वीकार या escalate तय करते हैं।
- **Cascade controller**: चरणों को क्रम में चलाता है, दर्ज करता है कि किस चरण ने निर्णय लिया, और budgets लागू करता है।
- **अंतिम चरण**: वह चरण जो हमेशा उत्तर देता है, जैसे एक बड़ा model या एक मानव कतार।

## संरचना

```mermaid
flowchart LR
  L[listing] --> S1[stage 1: rules and hash lookup]
  S1 -- confident --> D1[decision]
  S1 -- unsure --> S2[stage 2: small text model]
  S2 -- confident --> D2[decision]
  S2 -- unsure --> S3[stage 3: large multimodal model]
  S3 -- confident --> D3[decision]
  S3 -- unsure --> H[stage 4: human review queue]
  H --> D4[decision]
```

हर listing सबसे सस्ते चरण पर प्रवेश करती है। एक चरण जो किसी भी दिशा में आश्वस्त है (स्पष्ट रूप से अनुमत या स्पष्ट रूप से निषिद्ध) निर्णय लेता है और रुकता है। अन्यथा listing दाईं ओर जाती है। traffic हर चरण पर पतला होता है, इसलिए सबसे महँगे चरण मात्रा का एक छोटा अंश देखते हैं।

## उदाहरण

नीचे की moderation सर्विस एक सामान्य cascade controller और तीन स्वचालित चरण लागू करती है, अंत में एक मानव कतार के साथ। हर चरण उल्लंघन की एक संभावना रिपोर्ट करता है। gates केवल एक अनिश्चितता पट्टी के बाहर निर्णय स्वीकार करते हैं, और controller निर्णय लेने वाले चरण और संचित लागत को दर्ज करता है।

```typescript
type Listing = {
  listingId: string;
  title: string;
  description: string;
  imageHashes: string[];
};

type Verdict = 'allow' | 'block' | 'review';

type StageResult = { violationProbability: number };

interface Stage<TInput> {
  readonly name: string;
  readonly costCents: number;
  readonly allowBelow: number; // accept "allow" when p < allowBelow
  readonly blockAbove: number; // accept "block" when p > blockAbove
  evaluate(input: TInput): Promise<StageResult>;
}

type CascadeOutcome = {
  verdict: Verdict;
  decidedBy: string;
  violationProbability: number | null;
  costCents: number;
  trail: { stage: string; p: number }[];
};

class Cascade<TInput> {
  constructor(
    private readonly stages: readonly Stage<TInput>[],
    private readonly onUnresolved: (input: TInput, trail: CascadeOutcome['trail']) => Promise<void>,
  ) {}

  async decide(input: TInput): Promise<CascadeOutcome> {
    const trail: CascadeOutcome['trail'] = [];
    let costCents = 0;

    for (const stage of this.stages) {
      const { violationProbability: p } = await stage.evaluate(input);
      costCents += stage.costCents;
      trail.push({ stage: stage.name, p });

      if (p < stage.allowBelow) return { verdict: 'allow', decidedBy: stage.name, violationProbability: p, costCents, trail };
      if (p > stage.blockAbove) return { verdict: 'block', decidedBy: stage.name, violationProbability: p, costCents, trail };
    }

    await this.onUnresolved(input, trail);
    return { verdict: 'review', decidedBy: 'human-queue', violationProbability: null, costCents, trail };
  }
}

// Stage 1: exact matches against known prohibited items, nearly free.
const knownBadHashes = new Set(['a91f03c2', '5be7d410']);
const hashLookup: Stage<Listing> = {
  name: 'hash-lookup',
  costCents: 0.001,
  allowBelow: -1, // never allows on its own: absence of a match proves little
  blockAbove: 0.5,
  evaluate: async (l) => ({ violationProbability: l.imageHashes.some((h) => knownBadHashes.has(h)) ? 1 : 0 }),
};

// Stage 2: a small calibrated text model, served in-process.
const riskyTerms = ['replica', 'counterfeit', 'unlocked firearm', 'prescription only'];
const textModel: Stage<Listing> = {
  name: 'text-logreg-v4',
  costCents: 0.01,
  allowBelow: 0.02,
  blockAbove: 0.97,
  evaluate: async (l) => {
    const text = `${l.title} ${l.description}`.toLowerCase();
    const hits = riskyTerms.filter((t) => text.includes(t)).length;
    return { violationProbability: 1 / (1 + Math.exp(-(-4.5 + 3 * hits))) };
  },
};

// Stage 3: a large multimodal model behind an HTTP API (stubbed here).
const largeModel: Stage<Listing> = {
  name: 'multimodal-large-2026-10',
  costCents: 1,
  allowBelow: 0.1,
  blockAbove: 0.9,
  evaluate: async (l) => ({ violationProbability: l.title.toLowerCase().includes('replica') ? 0.95 : 0.4 }),
};

const reviewQueue: Listing[] = [];
const moderation = new Cascade<Listing>([hashLookup, textModel, largeModel], async (listing) => {
  reviewQueue.push(listing);
});

// Usage
const listings: Listing[] = [
  { listingId: 'L-1', title: 'Hardcover cookbook, like new', description: 'Minor shelf wear', imageHashes: ['0c1d2e3f'] },
  { listingId: 'L-2', title: 'Designer bag replica', description: 'Looks just like the real thing', imageHashes: ['77aa0012'] },
  { listingId: 'L-3', title: 'Vintage watch', description: 'Unbranded, needs battery', imageHashes: ['a91f03c2'] },
  { listingId: 'L-4', title: 'Prescription only lenses', description: 'Unopened box', imageHashes: ['19fe88d0'] },
];

for (const listing of listings) {
  const outcome = await moderation.decide(listing);
  console.log(listing.listingId, outcome.verdict, 'by', outcome.decidedBy, `cost ${outcome.costCents.toFixed(3)}¢`);
}
console.log('awaiting human review:', reviewQueue.map((l) => l.listingId));
```

gates डिज़ाइन को वहन करते हैं। hash lookup एक मेल पर block कर सकता है लेकिन अपने आप कभी अनुमति नहीं देता, क्योंकि एक मेल की अनुपस्थिति कम कहती है। text model की पट्टी “अनुमति” पक्ष पर संकीर्ण है (केवल बहुत कम जोखिम स्वीकार किया जाता है) क्योंकि एक झूठी अनुमति moderation में महँगी त्रुटि है। प्रति-चरण अंकों का निशान हर परिणाम के साथ log किया जाता है ताकि आप बाद में समीक्षक निर्णयों के विरुद्ध thresholds tune कर सकें और देख सकें कि traffic चरणों से कैसे बहता है।

## कब उपयोग करें

- इनपुट कठिनाई में व्यापक रूप से भिन्न होते हैं और अधिकांश आसान हैं: मॉडरेशन, धोखाधड़ी जाँच, दस्तावेज़ वर्गीकरण, स्पैम फ़िल्टरिंग, खोज रैंकिंग।
- एक उच्च-सटीकता मॉडल मौजूद है लेकिन हर चीज़ पर चलाने के लिए बहुत धीमा या महँगा है।
- आपको एक मानव-इन-द-लूप अंतिम चरण चाहिए और मानव कतार को छोटा रखना होगा।
- समस्या में अलग उप-आबादियाँ हैं (सामान्य बनाम असामान्य मामले) जिन्हें अलग से मॉडल करना बेहतर है।
- सख़्त विलंबता लक्ष्य अधिकांश अनुरोधों पर लागू होते हैं, जबकि एक अल्पसंख्यक एक धीमा पथ सहन कर सकता है।
- एलएलएम के साथ, एक छोटा मॉडल अधिकांश प्रश्नों का उत्तर दे सकता है और एक अग्रणी मॉडल बाक़ी के लिए आरक्षित है, जैसा फ़्रूगलजीपीटी में खोजा गया।

## कब उपयोग न करें

- हर input मोटे तौर पर समान रूप से कठिन है; escalation दरें ऊँची होंगी और cascade लागत बचाए बिना latency जोड़ता है।
- प्रारंभिक चरण विश्वसनीय आत्मविश्वास अंक उत्पन्न नहीं कर सकते, इसलिए आप ऐसे thresholds निर्धारित नहीं कर सकते जो उनके स्वीकार किए निर्णयों को सटीक रखें।
- एक प्रारंभिक चरण में आत्मविश्वास से की गई त्रुटि की लागत अस्वीकार्य है और thresholds द्वारा सीमित नहीं की जा सकती; सटीक model को हर चीज़ पर चलाएँ।
- escalated पथ (सभी चरणों का योग) के लिए कुल latency budget से अधिक है; चरणों को समानांतर में चलाने पर विचार करें, एक [एन्सेम्बल](../एन्सेम्बल/) के रूप में, या सीधे routing।
- एक अकेला सस्ता classifier input features के आधार पर पहले से सही model चुन सकता है; वह [LLM रूटिंग](../llm-रूटिंग/) है, जो विफल प्रारंभिक प्रयासों के लिए भुगतान से बचता है।
- model अनिश्चित होने के बजाय विफल हो रहा है (timeouts, त्रुटियाँ); उसे एक [फ़ॉलबैक](../फ़ॉलबैक/) से संभालें, जो उपलब्धता के बारे में है, कठिनाई के बारे में नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| जब अधिकांश inputs आसान हों तो बड़ी लागत बचत | escalated inputs हर उस चरण की latency चुकाते हैं जिससे वे गुज़रते हैं |
| सामान्य मामले के लिए कम latency | प्रारंभिक-चरण की आत्मविश्वासी त्रुटियाँ कभी ठीक नहीं होतीं |
| मानव समीक्षा कतारों को प्रबंधनीय रखता है | thresholds को calibration और आवधिक फिर से tuning चाहिए |
| विशिष्ट चरण उप-आबादियों को बेहतर model करते हैं | हर चरण का traffic उससे पहले वालों पर निर्भर है, training और मूल्यांकन को जटिल करता है |
| चरणों को स्वतंत्र रूप से सुधारा या बदला जा सकता है | version, निगरानी, और सुसंगत रखने के लिए अधिक models |

केंद्रीय तनाव बचत और सस्ते चरणों पर भरोसा करने के जोखिम के बीच है। हर input जो एक प्रारंभिक चरण रखता है बचाया पैसा है और, अगर यह ग़लत था, एक त्रुटि जिसे बेहतर model को कभी ठीक करने का मौका नहीं मिला। thresholds हिलाना दोनों का सीधा व्यापार करता है: एक चौड़ी अनिश्चितता पट्टी अधिक escalate करती है, पैसा और latency खर्च करती है, और अधिक ग़लतियाँ पकड़ती है। validation data पर वक्र मापें, एक संचालन बिंदु स्पष्ट रूप से चुनें, और traffic या models बदलने पर इसे फिर से देखें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हर चरण को calibrate करें।** uncalibrated अंकों पर thresholds जब भी एक model फिर से प्रशिक्षित होता है भटकते हैं। अलग रखे data पर Platt scaling या isotonic regression 0.97 की संभावना को 97% का अर्थ रखते हुए रखता है।
- **cascade का शुरू से अंत तक मूल्यांकन करें।** पूरे सिस्टम के लिए सटीकता, प्रति input लागत, latency percentiles, और escalation दर रिपोर्ट करें, साथ ही हर चरण की उस traffic पर सटीकता जिस पर यह वास्तव में निर्णय लेता है।
- **downstream चरणों को यथार्थवादी traffic पर प्रशिक्षित करें।** बाद के चरण inputs का एक विषम टुकड़ा देखते हैं। उन्हें उस पर प्रशिक्षित और सत्यापित करें जो पहले के चरण वास्तव में आगे भेजते हैं।
- **चरणों को एक pipeline में रखें।** जब cascade एक समस्या को उप-समस्याओं में बाँटता है, तो चरणों को एक [ML पाइपलाइन](../ml-पाइपलाइन/) में एक साथ फिर से प्रशिक्षित और फिर से deploy करें, क्योंकि पहले चरण को बदलना बाक़ी के लिए training data बदलता है।
- **निशान log करें।** परिणाम के साथ हर चरण का अंक संग्रहीत करें। escalated items पर मानव निर्णय पहले के चरणों के लिए labeled training data बनते हैं।
- **budget सीमित करें।** प्रति-अनुरोध लागत या समय budget लागू करें ताकि कठिन inputs का एक विस्फोट महँगे चरण को अभिभूत न कर सके; समीक्षा कतार या एक रूढ़िवादी default पर छोड़ें।
- **escalation दरों में drift पर नज़र रखें।** एक बढ़ती escalation दर एक प्रारंभिक संकेत है कि inputs बदल गए हैं या एक चरण ख़राब हो गया है।

## ज्ञात उपयोग

- वियोला-जोन्स चेहरा डिटेक्टर (2001) ने कुछ सस्ते परीक्षणों के बाद अधिकांश छवि क्षेत्रों को अस्वीकार करने के लिए तेज़ी से जटिल क्लासिफ़ायरों के एक बूस्टेड कैस्केड का उपयोग किया; ओपनसीवी का `CascadeClassifier` इस दृष्टिकोण को लागू करता है।
- खोज इंजन और अनुशंसक बहु-चरण रैंकिंग उपयोग करते हैं: एक सस्ता पुनर्प्राप्ति चरण उम्मीदवार चुनता है और क्रमशः अधिक महँगे मॉडल छोटे समूहों को फिर से रैंक करते हैं (वांग, लिन, और मेट्ज़लर, 2011)।
- फ़्रूगलजीपीटी (चेन, ज़हारिया, और ज़ू, 2023) ने एलएलएम कैस्केड का अध्ययन किया जो पहले सस्ते मॉडलों से पूछते हैं और एक सीखे स्कोरर के आधार पर आगे बढ़ाते हैं।
- डिवाइस पर वेक-वर्ड पहचान और उसके बाद सर्वर-पक्ष सत्यापन, जिसे यह सूची [टू-फ़ेज़ प्रेडिक्शन](../टू-फ़ेज़-प्रेडिक्शन/) के रूप में वर्णित करती है, हार्डवेयर में एक दो-चरण कैस्केड है।

## संबंधित पैटर्न

- [एन्सेम्बल](../एन्सेम्बल/): कई models भी जोड़ते हैं, लेकिन हर सदस्य हर input का उत्तर देता है; एक cascade जैसे ही एक चरण आश्वस्त होता है रुक जाता है।
- [LLM रूटिंग](../llm-रूटिंग/): input features से पहले से एक model चुनता है; एक cascade सस्ते model की कोशिश करता है और इसके अपने आत्मविश्वास के आधार पर escalate करता है।
- [टू-फ़ेज़ प्रेडिक्शन](../टू-फ़ेज़-प्रेडिक्शन/): एक edge device और cloud के बीच विभाजित एक cascade।
- [ह्यूमन-इन-द-लूप](../ह्यूमन-इन-द-लूप/): सामान्य अंतिम चरण, और पहले वालों को सुधारने के लिए labels का स्रोत।
- [ML पाइपलाइन](../ml-पाइपलाइन/): चरणों को एक साथ प्रशिक्षित और deploy करती है ताकि वे सुसंगत रहें।
- [चेन ऑफ़ रिस्पॉन्सिबिलिटी](../चेन-ऑफ़-रिस्पॉन्सिबिलिटी/): object-oriented पूर्वज, जहाँ हर handler एक अनुरोध संभालता है या इसे आगे भेजता है।
- [रीफ़्रेमिंग](../रीफ़्रेमिंग/): एक समस्या को उप-समस्याओं में बाँटना reframing का एक रूप है।
- [फ़ॉलबैक](../फ़ॉलबैक/): अनिश्चितता के बजाय विफलता पर escalate करता है।

## संदर्भ और आगे पढ़ने के लिए

- Valliappa Lakshmanan, Sara Robinson, और Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020। समस्या प्रतिनिधित्व patterns में Cascade का वर्णन करता है। <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Paul Viola और Michael Jones, “Rapid Object Detection using a Boosted Cascade of Simple Features”, IEEE Conference on Computer Vision and Pattern Recognition, 2001। <https://doi.org/10.1109/CVPR.2001.990517>
- Lingjiao Chen, Matei Zaharia, और James Zou, “FrugalGPT: How to Use Large Language Models While Reducing Cost and Improving Performance”, 2023। <https://arxiv.org/abs/2305.05176>
- Lidan Wang, Jimmy Lin, और Donald Metzler, “A Cascade Ranking Model for Efficient Ranked Retrieval”, ACM SIGIR, 2011।
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994, Chain of Responsibility के लिए।
- OpenCV दस्तावेज़ीकरण, “Cascade Classifier”। <https://docs.opencv.org/4.x/db/d28/tutorial_cascade_classifier.html>
- Wikipedia, “Cascading classifiers”। <https://en.wikipedia.org/wiki/Cascading_classifiers>
- Wikipedia, “Viola-Jones object detection framework”। <https://en.wikipedia.org/wiki/Viola%E2%80%93Jones_object_detection_framework>
