---
title: ट्रांसफ़र लर्निंग
slug: ट्रांसफ़र-लर्निंग
category: ai-and-ml
kind: pattern
summary: एक बड़े, संबंधित कार्य पर प्रशिक्षित model से शुरू करें और इसे अपने कार्य के अनुकूल बनाएँ, ताकि आपको शुरू से training की तुलना में कहीं कम labeled data और गणना चाहिए।
aliases:
  - ट्रांसफ़र लर्निंग
  - स्थानांतरण अधिगम
  - फ़ाइन-ट्यूनिंग
  - Transfer Learning
  - Fine-Tuning
  - Pretrain then Fine-Tune
  - Feature Extraction from a Pretrained Model
tags:
  - machine-learning
  - model-training
  - deep-learning
  - data-efficiency
related:
  - एम्बेडिंग
  - चेकपॉइंट
  - फ़्यू-शॉट-प्रॉम्प्टिंग
  - मॉडल-वर्ज़निंग
  - रिट्रीवल-ऑगमेंटेड-जनरेशन
  - एन्सेम्बल
  - रीफ़्रेमिंग
---
# ट्रांसफ़र लर्निंग

## सारांश

[Transfer learning](https://en.wikipedia.org/wiki/Transfer_learning) उसका पुन: उपयोग करता है जो एक model ने एक कार्य पर सीखा, दूसरे के लिए शुरुआती बिंदु के रूप में। आप एक बड़े dataset पर पूर्व-प्रशिक्षित एक network लेते हैं, इसकी अधिकांश परतें रखते हैं (अक्सर जमी हुई), कार्य-विशिष्ट output परत बदलते हैं, और अपने छोटे labeled dataset पर प्रशिक्षित करते हैं। पूर्व-प्रशिक्षित परतें पहले से जानती हैं कि images, text, या audio को कैसे प्रस्तुत करें; आप model को केवल यह सिखाते हैं कि उन प्रतिनिधित्वों के साथ क्या करना है।

## अन्य नाम

फ़ाइन-ट्यूनिंग (fine-tuning, जब पूर्व-प्रशिक्षित weights अपडेट होते हैं), फ़ीचर निष्कर्षण (feature extraction, जब वे जमे होते हैं), पूर्व-प्रशिक्षण फिर फ़ाइन-ट्यून (pretrain then fine-tune)। [domain adaptation](https://en.wikipedia.org/wiki/Domain_adaptation) से निकटता से संबंधित।

## उद्देश्य

एक बड़े स्रोत कार्य से सीखे प्रतिनिधित्वों को स्थानांतरित करके, सीमित labeled data, सीमित गणना, या दोनों वाले एक कार्य के लिए एक सटीक model बनाएँ।

## समस्या

आपकी बीमा कंपनी आने वाले claim emails को सही टीम तक भेजना चाहती है: auto, home, travel, health, या धोखाधड़ी समीक्षा। आपके पास 3,000 labeled emails हैं, एक व्यस्त claims पर्यवेक्षक द्वारा दो हफ़्तों में labeled। 3,000 उदाहरणों पर शुरू से प्रशिक्षित एक text classifier नाज़ुक keyword नियम सीखता है: यह “car” का उल्लेख करने वाली किसी भी चीज़ को auto भेजता है, एक garage में टकराई car के बारे में एक home claim सहित। यह नहीं पहचान सकता कि “मेरी flight रद्द हुई और hotel ने मुझे पैसे वापस नहीं किए” एक travel claim है, क्योंकि वे सटीक शब्द केवल कुछ training emails में दिखते हैं।

300,000 labels पाने में पर्यवेक्षक के वर्षों का समय लगेगा। शुरू से एक बड़ा language model प्रशिक्षित करना project के मूल्य से कहीं अधिक खर्च करेगा, और इसे अभी भी उन labels की ज़रूरत होगी।

आप जो चाहते हैं वह एक model है जो पहले से अंग्रेज़ी समझता है, ताकि 3,000 उदाहरणों को इसे केवल पाँच श्रेणियाँ सिखानी पड़ें। वह model मौजूद है: किसी और ने इसे अरबों वाक्यों पर प्रशिक्षित किया। कार्य इसका ज्ञान उधार लेना है इसका मूल काम विरासत में लिए बिना।

## संदर्भ और प्रभावी कारक

- **labels महँगे हैं; pretraining के लिए unlabeled data और गणना किसी और की है।** सार्वजनिक और व्यावसायिक पूर्व-प्रशिक्षित models विशाल training budgets को मूर्त रूप देते हैं।
- **निचली परतें सामान्य हैं, ऊपरी परतें विशिष्ट।** एक vision network की शुरुआती परतें किनारों और बनावटों का पता लगाती हैं; एक language model की शुरुआती परतें वाक्य-रचना और शब्द अर्थ encode करती हैं। ये अच्छी तरह स्थानांतरित होती हैं। अंतिम परतें स्रोत कार्य encode करती हैं और आमतौर पर नहीं होतीं।
- **स्रोत और लक्ष्य संबंधित होने चाहिए।** photographs से X-rays तक स्थानांतरण आंशिक रूप से काम करता है; अंग्रेज़ी text से protein sequences तक स्थानांतरण ख़राब काम करता है।
- **छोटा data बड़े models को overfit करता है।** 3,000 उदाहरणों के साथ 10 करोड़-parameter model के हर weight को अपडेट करना वह नष्ट कर सकता है जो यह जानता था, [catastrophic interference](https://en.wikipedia.org/wiki/Catastrophic_interference) का एक रूप।
- **पूर्व-प्रशिक्षित models बोझ ढोते हैं।** उनके licenses, पूर्वाग्रह, input formats, और आकार उनके ज्ञान के साथ आते हैं।
- **serving लागत base model का अनुसरण करती है।** एक बड़े encoder पर एक छोटा head अभी भी हर अनुरोध पर encoder के लिए भुगतान करता है।

## समाधान

एक पूर्व-प्रशिक्षित model से शुरू करें, इसे एक परत पर काटें जिसका output एक सामान्य प्रतिनिधित्व है (अक्सर bottleneck परत कहा जाता है), एक नया कार्य-विशिष्ट head जोड़ें, और प्रशिक्षित करें।

दो मुख्य रणनीतियाँ एक स्पेक्ट्रम के छोरों पर बैठती हैं:

1. **Feature extraction।** पूर्व-प्रशिक्षित परतों को पूरी तरह जमा दें। [एम्बेडिंग](../एम्बेडिंग/) पाने के लिए अपना data उनके ज़रिए चलाएँ, और केवल नया head प्रशिक्षित करें। तेज़, सस्ता, बहुत कम data के साथ मज़बूत, और आप embeddings को एक बार पूर्व-गणना कर सकते हैं।
2. **Fine-tuning।** पूर्व-प्रशिक्षित weights से आरंभ करें और अपने data पर कुछ या सभी परतों की training जारी रखें, आमतौर पर मूल training से बहुत छोटी learning rate के साथ। अधिक सटीक जब आपके पास पर्याप्त data हो और लक्ष्य क्षेत्र स्रोत से भिन्न हो, उच्च लागत और overfitting के जोखिम पर।

उनके बीच क्रमिक unfreezing है: पहले सब कुछ जमा कर head प्रशिक्षित करें, फिर शीर्ष block को unfreeze करें, फिर अगला, हर एक कम learning rate के साथ। adapters और low-rank adaptation (LoRA) जैसे parameter-कुशल प्रकार मूल weights को स्थिर रखते हुए जोड़े गए weights की एक छोटी संख्या प्रशिक्षित करते हैं।

प्रतिभागी:

- **स्रोत model**: एक बड़े dataset पर पूर्व-प्रशिक्षित, एक [चेकपॉइंट](../चेकपॉइंट/) से loaded।
- **Bottleneck**: वह परत जिसका output नए कार्य के लिए प्रतिनिधित्व बनता है।
- **कार्य head**: लक्ष्य labels के लिए एक नई, यादृच्छिक रूप से आरंभ की गई परत (या छोटा network)।
- **Freezing नीति**: कौन सी परतें प्रशिक्षित होती हैं, और किस learning rate पर।
- **लक्ष्य dataset**: आपके कार्य के लिए छोटा labeled समूह।

## संरचना

```mermaid
flowchart LR
  subgraph Pretrained["Pretrained source model (frozen or slow learning rate)"]
    I[input text] --> L1[lower layers: tokens, syntax]
    L1 --> L2[middle layers: meaning]
    L2 --> BN[bottleneck representation]
    BN -.-> OH[original head: discarded]
  end
  BN --> H[new task head: 5 claim types]
  H --> Y[predicted team]
  D[(3,000 labeled emails)] --> H
```

पूर्व-प्रशिक्षित परतें कच्चे input को एक समृद्ध प्रतिनिधित्व में बदलती हैं। मूल output परत हटा दी जाती है। एक नया head प्रतिनिधित्व को आपके labels से map करता है और feature-extraction मोड में प्रशिक्षित होने वाला एकमात्र हिस्सा है। fine-tuning मोड में, gradients पूर्व-प्रशिक्षित परतों में भी वापस बहते हैं, आमतौर पर बहुत छोटी learning rate के साथ।

## उदाहरण

नीचे की routing सर्विस एक पूर्व-प्रशिक्षित sentence encoder को एक जमे feature extractor के रूप में उपयोग करती है और labeled claims पर एक [softmax](https://en.wikipedia.org/wiki/Softmax_function) head प्रशिक्षित करती है। encoder एक interface है: production में यह एक inference runtime द्वारा परोसे पूर्व-प्रशिक्षित model को लपेटता है; यहाँ एक नियतात्मक विकल्प उदाहरण को आत्मनिर्भर रखता है।

```typescript
interface SentenceEncoder {
  readonly modelId: string; // for example "multilingual-e5-small@v2"
  readonly dimensions: number;
  encode(texts: readonly string[]): Promise<Float32Array[]>;
}

const ClaimTeams = ['auto', 'home', 'travel', 'health', 'fraud-review'] as const;
type ClaimTeam = (typeof ClaimTeams)[number];

type LabeledClaim = { text: string; team: ClaimTeam };

class SoftmaxHead {
  readonly weights: Float32Array[]; // one row per class

  constructor(readonly dims: number, readonly classes: number) {
    this.weights = Array.from({ length: classes }, () => new Float32Array(dims + 1)); // +1 bias
  }

  probabilities(x: Float32Array): number[] {
    const logits = this.weights.map((w) => w[this.dims] + x.reduce((s, v, i) => s + v * w[i], 0));
    const max = Math.max(...logits);
    const exps = logits.map((l) => Math.exp(l - max));
    const total = exps.reduce((a, b) => a + b, 0);
    return exps.map((e) => e / total);
  }

  step(x: Float32Array, label: number, learningRate: number, l2: number): void {
    const p = this.probabilities(x);
    for (let c = 0; c < this.classes; c++) {
      const grad = p[c] - (c === label ? 1 : 0);
      const w = this.weights[c];
      for (let i = 0; i < this.dims; i++) w[i] -= learningRate * (grad * x[i] + l2 * w[i]);
      w[this.dims] -= learningRate * grad;
    }
  }
}

class ClaimRouter {
  private constructor(
    private readonly encoder: SentenceEncoder,
    private readonly head: SoftmaxHead,
  ) {}

  // Feature extraction: the encoder is frozen; only the head learns.
  static async train(encoder: SentenceEncoder, data: readonly LabeledClaim[], epochs = 30): Promise<ClaimRouter> {
    const embeddings = await encoder.encode(data.map((d) => d.text)); // computed once
    const labels = data.map((d) => ClaimTeams.indexOf(d.team));
    const head = new SoftmaxHead(encoder.dimensions, ClaimTeams.length);
    for (let epoch = 0; epoch < epochs; epoch++) {
      const lr = 0.5 / (1 + epoch * 0.1);
      embeddings.forEach((x, i) => head.step(x, labels[i], lr, 1e-4));
    }
    return new ClaimRouter(encoder, head);
  }

  async route(emailBody: string): Promise<{ team: ClaimTeam; confidence: number; encoder: string }> {
    const [x] = await this.encoder.encode([emailBody]);
    const p = this.head.probabilities(x);
    const best = p.indexOf(Math.max(...p));
    return { team: ClaimTeams[best], confidence: p[best], encoder: this.encoder.modelId };
  }
}

// Stand-in for a pretrained encoder: hashed, normalized bag of words.
const demoEncoder: SentenceEncoder = {
  modelId: 'demo-hash-encoder@1',
  dimensions: 256,
  async encode(texts) {
    return texts.map((text) => {
      const v = new Float32Array(256);
      for (const word of text.toLowerCase().match(/[a-z]+/g) ?? []) {
        let h = 0;
        for (const ch of word) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
        v[h % 256] += 1;
      }
      const norm = Math.hypot(...v) || 1;
      return v.map((x) => x / norm);
    });
  },
};

const labeled: LabeledClaim[] = [
  { text: 'Rear-ended at a stop light, bumper and trunk damaged', team: 'auto' },
  { text: 'Pipe burst in the basement and flooded the kitchen', team: 'home' },
  { text: 'Flight canceled and the hotel refused to refund my booking', team: 'travel' },
  { text: 'Emergency room visit after a fall, need reimbursement', team: 'health' },
  { text: 'Same receipt submitted under three different policy numbers', team: 'fraud-review' },
];

const router = await ClaimRouter.train(demoEncoder, labeled);
console.log(await router.route('The airline canceled my flight and I lost two hotel nights'));
```

डिज़ाइन विकल्प पैटर्न को वहन करते हैं। encoder की पहचान हर पूर्वानुमान के साथ यात्रा करती है, इसलिए आप बता सकते हैं कि किस base model ने इसे उत्पन्न किया। embeddings प्रति training उदाहरण एक बार गणना किए जाते हैं, जो head को प्रशिक्षित करना लगभग मुफ़्त बनाता है और labels बदलने पर आपको इसे सेकंडों में फिर से प्रशिक्षित करने देता है। और क्योंकि encoder एक interface के पीछे है, बाद में fine-tuning पर जाना (जहाँ encoder के weights भी बदलते हैं) का मतलब एक नया encoder version उत्पन्न करना है, router फिर से लिखना नहीं।

## कब उपयोग करें

- आपके पास कुछ सौ से कुछ दसियों हज़ार लेबल किए उदाहरण हैं, शुरू से एक डीप मॉडल प्रशिक्षित करने के लिए बहुत कम।
- एक ही विधा (छवियाँ, पाठ, ऑडियो, कोड) और एक संबंधित क्षेत्र के लिए एक पूर्व-प्रशिक्षित मॉडल मौजूद है।
- आपको जल्दी एक मज़बूत आधार रेखा चाहिए; एक जमा एनकोडर और एक रैखिक हेड अक्सर हराने में आश्चर्यजनक रूप से कठिन मानदंड है।
- कई संबंधित कार्य एक इनपुट प्रकार साझा करते हैं: एक एनकोडर कई सस्ते हेड को खिला सकता है।
- प्रशिक्षण गणना सीमित है, लेकिन पूर्व-प्रशिक्षित मॉडल पर अनुमान वहनीय है।

## कब उपयोग न करें

- आपके पास किसी भी उपलब्ध पूर्व-प्रशिक्षित model से बहुत अलग क्षेत्र में प्रचुर labeled data है; शुरू से training व्यवहार्य और बेहतर दोनों हो सकती है।
- सार्थक columns वाला संरचित tabular data, जहाँ gradient-boosted trees आमतौर पर स्थानांतरित deep प्रतिनिधित्वों से बेहतर प्रदर्शन करते हैं।
- पूर्व-प्रशिक्षित model का license, उत्पत्ति, या ज्ञात पूर्वाग्रह इसे आपके उपयोग के लिए अस्वीकार्य बनाते हैं।
- inference को छोटे hardware पर चलना होगा और सबसे छोटा उपयुक्त पूर्व-प्रशिक्षित model अभी भी बहुत बड़ा है; distillation या एक उद्देश्य-निर्मित छोटे model पर विचार करें।
- [फ़्यू-शॉट प्रॉम्प्टिंग](../फ़्यू-शॉट-प्रॉम्प्टिंग/) के साथ एक बड़ा language model पहले से आपके सटीकता लक्ष्य को पूरा करता है; बिल्कुल कोई training न होना बनाने और बनाए रखने में सस्ता हो सकता है।
- आपको जो ज्ञान चाहिए वह तथ्यात्मक है और अक्सर बदलता है (product catalogs, नीतियाँ); [रिट्रीवल-ऑगमेंटेड जनरेशन](../रिट्रीवल-ऑगमेंटेड-जनरेशन/) तथ्यों को weights में पकाने के बजाय query समय पर प्रदान करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| छोटे labeled datasets से अच्छी सटीकता | स्रोत model के पूर्वाग्रह, अंधे स्थान, और license शर्तें विरासत में मिलती हैं |
| training गणना और समय में बड़ी बचत | serving लागत और latency base model के आकार से निर्धारित होती है |
| मज़बूत, त्वरित आधार रेखाएँ | नकारात्मक स्थानांतरण जब स्रोत और लक्ष्य क्षेत्र बहुत भिन्न हों |
| एक encoder कई कार्यों की सेवा कर सकता है | छोटे data पर fine-tuning सामान्य ज्ञान मिटा सकता है (catastrophic forgetting) |
| पूर्व-गणना embeddings head फिर से training को सस्ता बनाते हैं | base model अपग्रेड करना इस पर बने हर head को अमान्य करता है |

केंद्रीय तनाव इसके बीच है कि आप कितना रखते हैं और कितना अनुकूलित करते हैं। सब कुछ जमाना सस्ता, स्थिर, और data-कुशल है, लेकिन सटीकता को उस पर सीमित करता है जो स्रोत प्रतिनिधित्व आपकी समस्या के बारे में व्यक्त कर सकता है। सब कुछ fine-tune करना पूरी तरह अनुकूलित करता है लेकिन प्रतिनिधित्व को बर्बाद करने से बचने के लिए अधिक data, सावधान learning rates, और सत्यापन चाहिए। अधिकांश टीमें जमे से शुरू करती हैं, मापती हैं, और केवल उतना unfreeze करती हैं जितना data समर्थन करता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **preprocessing को ठीक मिलाएँ।** base model का tokenizer, image आकार, और सामान्यीकरण उपयोग करें। यह किसी और के model पर लागू [ट्रांसफ़ॉर्म (ML)](../ट्रांसफ़ॉर्म-ml/) पैटर्न है।
- **पूर्व-प्रशिक्षित परतों के लिए एक छोटी learning rate उपयोग करें**, अक्सर नए head की तुलना में 10 से 100 गुना छोटी, और धीरे-धीरे warm up करें।
- **batch normalization आँकड़े जमाएँ** vision models में छोटे batches के साथ fine-tuning करते समय, वरना वे उससे दूर भटक जाते हैं जो पूर्व-प्रशिक्षित weights अपेक्षा करते हैं।
- **base model और head को एक साथ version करें।** encoder v1 embeddings पर प्रशिक्षित एक head encoder v2 के साथ अर्थहीन है। जोड़े को [मॉडल वर्ज़निंग](../मॉडल-वर्ज़निंग/) में दर्ज करें।
- **fine-tuning से पहले एक शुरू-से आधार रेखा के विरुद्ध मूल्यांकन करें** और एक जमे-encoder आधार रेखा। अगर fine-tuning अलग रखे data पर जमे features को नहीं हराता, तो सरल सेटअप रखें।
- **क्षेत्र बदलाव पर नज़र रखें।** उपसमूह द्वारा त्रुटियों का निरीक्षण करें; पूर्व-प्रशिक्षित models अक्सर स्रोत data में कम-प्रतिनिधित्व वाली बोलियों, image स्थितियों, या शब्दावली पर कम प्रदर्शन करते हैं।
- **Parameter-कुशल fine-tuning** (adapters, LoRA, prompt tuning) model की एक पूर्ण प्रति के बजाय प्रति कार्य एक छोटा delta संग्रहीत करता है, जो मायने रखता है जब आप एक base से कई कार्य परोसते हैं।

## ज्ञात उपयोग

- टॉर्चविज़न या केरस एप्लिकेशंस से इमेजनेट-पूर्व-प्रशिक्षित बैकबोन के साथ छवि वर्गीकरण, चिकित्सा इमेजिंग, खुदरा, और विनिर्माण निरीक्षण में एक मानक शुरुआती बिंदु।
- बर्ट और इसके वंशज, निचले भाषा कार्यों के लिए फ़ाइन-ट्यून किए जाने के लिए स्पष्ट रूप से जारी (डेवलिन और अन्य, 2018)।
- यूएलएमफ़िट ने पाठ वर्गीकरण के लिए विभेदक लर्निंग दरें और क्रमिक अनफ़्रीज़िंग प्रस्तुत की (हावर्ड और रूडर, 2018)।
- हगिंग फ़ेस ट्रांसफ़ॉर्मर्स और इसका मॉडल हब फ़ाइन-ट्यूनिंग के लिए डिज़ाइन किए एपीआई के साथ पूर्व-प्रशिक्षित चेकपॉइंट वितरित करते हैं।
- केरस डेवलपर गाइड एक जमाओ, हेड प्रशिक्षित करो, अनफ़्रीज़ करो, फ़ाइन-ट्यून करो कार्यप्रवाह का दस्तावेज़ीकरण करती है।

## संबंधित पैटर्न

- [एम्बेडिंग](../एम्बेडिंग/): प्रतिनिधित्व जो एक जमा पूर्व-प्रशिक्षित model उत्पन्न करता है; transfer learning अक्सर “embeddings पर एक head प्रशिक्षित करें” है।
- [चेकपॉइंट](../चेकपॉइंट/): सहेजी स्थितियाँ जो पूर्व-प्रशिक्षित models को portable बनाती हैं।
- [फ़्यू-शॉट प्रॉम्प्टिंग](../फ़्यू-शॉट-प्रॉम्प्टिंग/): prompt में उदाहरणों के ज़रिए एक बड़े model को अनुकूलित करता है, बिल्कुल कोई weight अपडेट के बिना।
- [रिट्रीवल-ऑगमेंटेड जनरेशन](../रिट्रीवल-ऑगमेंटेड-जनरेशन/): ज्ञान को प्रशिक्षित करने के बजाय query समय पर जोड़ता है।
- [मॉडल वर्ज़निंग](../मॉडल-वर्ज़निंग/): base model और head versions को एक इकाई के रूप में ट्रैक करता है।
- [एन्सेम्बल](../एन्सेम्बल/): कई fine-tuned models को जोड़ना अधिक सटीकता निचोड़ने का एक सामान्य तरीका है।
- [रीफ़्रेमिंग](../रीफ़्रेमिंग/): कभी-कभी लक्ष्य कार्य को स्रोत कार्य जैसा बनाने के लिए फिर से ढालना स्थानांतरण को बेहतर काम कराता है।

## संदर्भ और आगे पढ़ने के लिए

- Valliappa Lakshmanan, Sara Robinson, और Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020। model training को संशोधित करने वाले patterns में Transfer Learning का वर्णन करता है। <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Sinno Jialin Pan और Qiang Yang, “A Survey on Transfer Learning”, *IEEE Transactions on Knowledge and Data Engineering*, 22(10), 2010। <https://doi.org/10.1109/TKDE.2009.191>
- Jason Yosinski, Jeff Clune, Yoshua Bengio, और Hod Lipson, “How transferable are features in deep neural networks?”, Advances in Neural Information Processing Systems 27, 2014। <https://arxiv.org/abs/1411.1792>
- Jeremy Howard और Sebastian Ruder, “Universal Language Model Fine-tuning for Text Classification”, ACL, 2018। <https://arxiv.org/abs/1801.06146>
- Jacob Devlin, Ming-Wei Chang, Kenton Lee, और Kristina Toutanova, “BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding”, 2018। <https://arxiv.org/abs/1810.04805>
- Edward J. Hu और अन्य, “LoRA: Low-Rank Adaptation of Large Language Models”, 2021। <https://arxiv.org/abs/2106.09685>
- Keras, “Transfer learning and fine-tuning”, Keras developer guides। <https://keras.io/guides/transfer_learning/>
- Wikipedia, “Transfer learning”। <https://en.wikipedia.org/wiki/Transfer_learning>
