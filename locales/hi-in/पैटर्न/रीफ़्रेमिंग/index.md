---
title: रीफ़्रेमिंग
slug: रीफ़्रेमिंग
category: ai-and-ml
kind: pattern
summary: एक machine learning समस्या के output प्रतिनिधित्व को बदलें, उदाहरण के लिए एक regression को buckets पर एक classification में बदलना, ताकि model वह व्यक्त कर सके जो इसे वास्तव में कहना है।
aliases:
  - पुनर्ढलाई
  - पुनःप्रस्तुतीकरण
  - समस्या पुनर्ढलाई
  - आउटपुट पुनर्ढलाई
  - Reframing
  - Problem reframing
  - Output reframing
tags:
  - machine-learning
  - problem-representation
  - uncertainty
  - model-design
related:
  - रीबैलेंसिंग
  - कैस्केड
  - एन्सेम्बल
  - एम्बेडिंग
  - टू-फ़ेज़-प्रेडिक्शन
  - निरंतर-मॉडल-मूल्यांकन
---
# रीफ़्रेमिंग

## सारांश

Reframing बदलता है कि एक machine learning समस्या कैसे प्रस्तुत की जाती है: label क्या है और model का output किस आकार का है। क्लासिक चाल एक [regression](https://en.wikipedia.org/wiki/Regression_analysis) को मान buckets पर एक [classification](https://en.wikipedia.org/wiki/Statistical_classification) में बदलना है, ताकि model एक अकेली संख्या के बजाय एक पूर्ण संभावना वितरण लौटाए; उल्टी चाल, और उद्देश्य के बदलाव, भी reframings हैं। आप इसकी ओर तब जाते हैं जब स्पष्ट ढलाई अनिश्चितता छिपाती है, label में संरचना को अनदेखा करती है, या ग़लत चीज़ को अनुकूलित करती है।

## अन्य नाम

समस्या पुनर्ढलाई (problem reframing), आउटपुट पुनर्ढलाई (output reframing)। विशिष्ट रूपों के अपने नाम हैं: बकेटीकृत रिग्रेशन (bucketized regression), क्रमिक रिग्रेशन (ordinal regression), रिग्रेशन-के-रूप-में-वर्गीकरण (classification-as-regression)।

## उद्देश्य

वह output प्रतिनिधित्व चुनें जो उस निर्णय से सबसे अच्छा मेल खाता है जिसका पूर्वानुमान समर्थन करेगा, तब भी जब यह प्रश्न के सबसे शाब्दिक पाठ से भिन्न हो।

## समस्या

एक food-delivery app checkout पर एक अनुमानित delivery समय दिखाता है। पहला model स्पष्ट वाला है: मिनटों पर regression, ऐतिहासिक orders पर mean squared error के साथ प्रशिक्षित। इसकी औसत त्रुटि dashboard पर ठीक दिखती है। ग्राहक अभी भी नाख़ुश हैं।

क़रीब से देखने पर, कई restaurants के लिए delivery समय द्विबहुलक हैं। या तो courier पहले से पास है और order लगभग 20 मिनट में पहुँचता है, या restaurant पर भीड़ है और इसमें 45 लगते हैं। regression model, squared error को न्यूनतम करते हुए, इन orders के लिए 32 मिनट की भविष्यवाणी करता है: एक समय जिस पर लगभग कोई order वास्तव में नहीं पहुँचता। इससे भी बुरा, product टीम एक सीमा दिखाना चाहती है (“25 से 40 मिनट”) और एक देर-delivery voucher का वादा करना चाहती है जब 90वाँ percentile restaurant के लक्ष्य से अधिक हो। एक अकेली संख्या उनमें से किसी का समर्थन नहीं कर सकती।

प्रश्न “delivery तक कितने मिनट?” regression जैसा लगता है। जिस निर्णय की यह सेवा करता है (कौन सी सीमा दिखानी है, क्या ग्राहक को चेतावनी देनी है) उसे एक वितरण चाहिए।

## संदर्भ और प्रभावी कारक

- **शाब्दिक ढलाई हमेशा उपयोगी नहीं होती।** users जो प्रश्न पूछते हैं और एक model जो प्रतिनिधित्व सबसे अच्छा सीखता है वे भिन्न हो सकते हैं।
- **बिंदु अनुमान अनिश्चितता छिपाते हैं।** squared error पर प्रशिक्षित regression एक सशर्त औसत लौटाता है, जो एक बहुबहुलक वितरण के बहुलकों के बीच गिर सकता है और फैलाव के बारे में कुछ नहीं कहता।
- **classification मुफ़्त में वितरण देता है।** buckets पर एक [softmax](https://en.wikipedia.org/wiki/Softmax_function) output संभावनाएँ देता है जिन्हें आप quantiles, अंतरालों, और जोखिम अनुमानों में बदल सकते हैं।
- **bucketing सटीकता खोता है।** 40 से 50 मिनट का एक bucket 41 को 49 से अलग नहीं कर सकता, और बहुत सारे buckets training data को पतला फैलाते हैं।
- **क्रम मायने रखता है।** सादा classification एक 12-मिनट delivery के लिए “10 से 15 मिनट” और “120 से 180 मिनट” को समान रूप से ग़लत उत्तर मानता है; label का एक क्रम है जिसे loss अनदेखा करता है।
- **उद्देश्य लक्ष्यों से भटकते हैं।** clicks की भविष्यवाणी आसान और प्रचुर है; संतुष्टि की भविष्यवाणी वह है जो व्यवसाय चाहता है। लक्ष्य को फिर से ढालना उस अंतर को बंद कर सकता है, अधिक शोर वाले labels की क़ीमत पर।

## समाधान

पूछें कि पूर्वानुमान किसके लिए उपयोग किया जाएगा, फिर वह label और output आकार चुनें जो उस उपयोग की सेवा करे, भले ही इसका मतलब एक अलग learning समस्या प्रस्तुत करना हो। सामान्य reframings हैं:

- **Regression से classification।** निरंतर लक्ष्य को buckets में असतत करें और एक classifier प्रशिक्षित करें। output हर bucket के लिए एक संभावना है, जिससे आप एक औसत, एक माध्यिका, कोई भी quantile, या एक threshold से अधिक होने की संभावना व्युत्पन्न करते हैं। यह बहुबहुलक लक्ष्यों को शालीनता से संभालता है।
- **Classification से regression।** जब classes वास्तव में एक पैमाने पर बिंदु हैं (1 से 5 तक ग्राहक संतुष्टि, गंभीरता स्तर), या जब class एक निरंतर मात्रा से व्युत्पन्न है (धोखाधड़ी अगर हानि एक threshold से अधिक है), तो अंतर्निहित मात्रा की भविष्यवाणी करें और बाद में उस पर threshold लगाएँ। [Ordinal regression](https://en.wikipedia.org/wiki/Ordinal_regression) दोनों के बीच बैठता है।
- **एकल label से बहु labels।** जब एक item एक साथ कई classes से संबंधित हो सकता है, तो एक विजेता को मजबूर करने वाले softmax के बजाय स्वतंत्र sigmoid outputs के साथ [multi-label classification](https://en.wikipedia.org/wiki/Multi-label_classification) के रूप में फिर से ढालें।
- **उद्देश्य बदलना।** एक आसान proxy label को लक्ष्य के निकट एक से बदलें: click के बजाय देखने का समय भविष्यवाणी करें, या एक द्विआधारी flag के बजाय एक धोखाधड़ी मामले की अपेक्षित लागत भविष्यवाणी करें।
- **Multitask ढलाई।** दो heads के साथ एक model प्रशिक्षित करें, उदाहरण के लिए एक regression head और एक bucketed classification head, ताकि हर एक दूसरे को regularize करे और आपको दोनों outputs मिलें।

प्रतिभागी हैं:

- **Label encoder**: कच्चे परिणामों (मिनट, dollars, श्रेणियाँ) को फिर से ढाले training label से map करता है।
- **Model**: मेल खाते loss के साथ फिर से ढाले label पर प्रशिक्षित।
- **Output decoder**: model के कच्चे output को उन मात्राओं में वापस बदलता है जो product को चाहिए (बिंदु अनुमान, अंतराल, एक threshold से अधिक होने की संभावना)।
- **उपभोक्ता**: user-सामने feature या downstream सर्विस जो निर्णय लेती है।

encoder और decoder को bucket सीमाओं या पैमानों पर बिल्कुल सहमत होना चाहिए, इसलिए उन्हें model के साथ ship की गई एक versioned इकाई के रूप में मानें।

## संरचना

```mermaid
flowchart LR
    Outcome[Raw outcome: minutes to delivery] --> Encoder[Label encoder: minutes to bucket index]
    Encoder --> Training[Train classifier with softmax over buckets]
    Training --> Model[Model]
    Request[Checkout request] --> Model
    Model --> Probs[Bucket probabilities]
    Probs --> Decoder[Output decoder]
    Decoder --> Mean[Expected minutes]
    Decoder --> Range[P10 to P90 range]
    Decoder --> Risk[Probability of exceeding promise]
```

बायाँ पक्ष training समय पर चलता है और हर ऐतिहासिक परिणाम को एक bucket label में बदलता है। दायाँ पक्ष serving समय पर चलता है: model उन्हीं buckets पर संभावनाएँ उत्पन्न करता है, और decoder वह गणना करता है जो उपभोक्ता माँगता है। क्योंकि decoder एक पूर्ण वितरण पर काम करता है, नए product प्रश्नों (“इस order के एक घंटे से अधिक लेने की क्या संभावना है?”) को शायद ही कभी एक नए model की ज़रूरत होती है।

## उदाहरण

यह TypeScript module delivery समयों के लिए bucket योजना परिभाषित करता है, training labels encode करता है, और एक model की bucket संभावनाओं को उन संख्याओं में decode करता है जिनकी checkout page को ज़रूरत है। एक bucket के भीतर, यह मानता है कि मान समान रूप से फैले हैं, जो quantiles को निरंतर रखता है।

```typescript
export interface Bucket {
  lowerMinutes: number;
  upperMinutes: number; // exclusive; Infinity for the open-ended last bucket
  representativeMinutes: number; // value used when computing the mean
}

export function buildBuckets(edges: readonly number[], tailWidth: number): Bucket[] {
  const buckets: Bucket[] = [];
  for (let i = 0; i < edges.length - 1; i++) {
    const lower = edges[i]!;
    const upper = edges[i + 1]!;
    buckets.push({ lowerMinutes: lower, upperMinutes: upper, representativeMinutes: (lower + upper) / 2 });
  }
  const last = edges.at(-1)!;
  buckets.push({ lowerMinutes: last, upperMinutes: Number.POSITIVE_INFINITY, representativeMinutes: last + tailWidth / 2 });
  return buckets;
}

// Narrow buckets where most orders land, wider ones in the tail.
export const ETA_BUCKETS: readonly Bucket[] = buildBuckets(
  [0, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 75, 90, 120],
  60,
);

export function encodeLabel(actualMinutes: number, buckets: readonly Bucket[] = ETA_BUCKETS): number {
  if (!Number.isFinite(actualMinutes) || actualMinutes < 0) {
    throw new RangeError(`Invalid delivery time: ${actualMinutes}`);
  }
  const index = buckets.findIndex((b) => actualMinutes >= b.lowerMinutes && actualMinutes < b.upperMinutes);
  return index === -1 ? buckets.length - 1 : index;
}

export interface EtaSummary {
  expectedMinutes: number;
  p10Minutes: number;
  p50Minutes: number;
  p90Minutes: number;
  probabilityLaterThan(minutes: number): number;
}

export function decodeDistribution(probabilities: readonly number[], buckets: readonly Bucket[] = ETA_BUCKETS): EtaSummary {
  if (probabilities.length !== buckets.length) {
    throw new Error(`Expected ${buckets.length} probabilities, got ${probabilities.length}`);
  }
  const total = probabilities.reduce((sum, p) => sum + p, 0);
  if (Math.abs(total - 1) > 1e-3) throw new Error(`Probabilities sum to ${total}, not 1`);

  const cdf = (minutes: number): number => {
    let mass = 0;
    buckets.forEach((b, i) => {
      const p = probabilities[i]!;
      if (minutes >= b.upperMinutes) mass += p;
      else if (minutes > b.lowerMinutes && Number.isFinite(b.upperMinutes)) {
        mass += (p * (minutes - b.lowerMinutes)) / (b.upperMinutes - b.lowerMinutes);
      }
    });
    return Math.min(1, mass);
  };

  const quantile = (q: number): number => {
    let cumulative = 0;
    for (const [i, b] of buckets.entries()) {
      const p = probabilities[i]!;
      if (cumulative + p >= q && p > 0) {
        if (!Number.isFinite(b.upperMinutes)) return b.lowerMinutes; // open tail: report its floor
        return b.lowerMinutes + ((q - cumulative) / p) * (b.upperMinutes - b.lowerMinutes);
      }
      cumulative += p;
    }
    return buckets.at(-1)!.lowerMinutes;
  };

  return {
    expectedMinutes: buckets.reduce((sum, b, i) => sum + probabilities[i]! * b.representativeMinutes, 0),
    p10Minutes: quantile(0.1),
    p50Minutes: quantile(0.5),
    p90Minutes: quantile(0.9),
    probabilityLaterThan: (minutes) => 1 - cdf(minutes),
  };
}
```

training लक्ष्य बनाने के लिए `encodeLabel` उपयोग करती है; serving softmax output पर `decodeDistribution` उपयोग करती है। checkout सर्विस फिर एक अकेले अनुमान के बजाय वितरण से product निर्णय लेती है।

```typescript
interface EtaModel {
  version: string;
  predictProbabilities(features: Record<string, number>): Promise<number[]>;
}

declare const etaModel: EtaModel;

interface CheckoutQuote {
  label: string;
  promisedMinutes: number;
  offerLateVoucher: boolean;
  modelVersion: string;
}

export async function quoteDelivery(
  features: Record<string, number>,
  restaurantTargetMinutes: number,
): Promise<CheckoutQuote> {
  const probabilities = await etaModel.predictProbabilities(features);
  const eta = decodeDistribution(probabilities);

  const low = Math.round(eta.p10Minutes / 5) * 5;
  const high = Math.max(low + 5, Math.round(eta.p90Minutes / 5) * 5);
  return {
    label: `${low} to ${high} min`,
    promisedMinutes: high,
    // Offer a voucher when there is a meaningful chance of missing the restaurant's target.
    offerLateVoucher: eta.probabilityLaterThan(restaurantTargetMinutes) > 0.25,
    modelVersion: etaModel.version,
  };
}

// Training side: the same buckets turn historical outcomes into class labels.
const historical = [{ minutes: 18.4 }, { minutes: 47.0 }, { minutes: 133.5 }];
console.log(historical.map((o) => encodeLabel(o.minutes))); // [2, 8, 13]
```

द्विबहुलक restaurant के लिए, model अपना अधिकांश द्रव्यमान 15 से 25 और 40 से 50 buckets में रखता है। P10 से P90 सीमा उस फैलाव के बारे में ईमानदार है, और voucher तर्क एक भ्रामक औसत से दूरी के बजाय एक देर वाले order की वास्तविक संभावना उपयोग करता है।

## कब उपयोग करें

- लक्ष्य निरंतर है, और आपको अंतराल, क्वांटाइल, या एक सीमा पार करने की संभावना चाहिए, केवल एक बिंदु अनुमान नहीं।
- लक्ष्य वितरण बहुबहुलक या भारी रूप से विषम है, इसलिए एक सशर्त औसत वहाँ आता है जहाँ कम वास्तविक परिणाम होते हैं।
- क्लास लेबल वास्तव में क्रमबद्ध स्तर या एक निरंतर मात्रा पर सीमाएँ हैं, और उन्हें असंबंधित श्रेणियों के रूप में मानना जानकारी फेंकता है।
- आपके पास जो लेबल है वह व्यावसायिक लक्ष्य के लिए एक कमज़ोर प्रतिनिधि है, और लक्ष्य के निकट एक अलग लेबल उपलब्ध है।
- एक वस्तु एक साथ कई लेबल वहन कर सकती है, और एक एकल-लेबल सॉफ़्टमैक्स एक झूठा चुनाव मजबूर करता है।

## कब उपयोग न करें

- आपको एक निरंतर मान पर उच्च सटीकता चाहिए (sensor calibration, वित्तीय राशियाँ) और त्रुटि सहनशीलता किसी भी उचित bucket चौड़ाई से संकीर्ण है।
- लक्ष्य एकबहुलक और अच्छे व्यवहार वाला है, और एक ज्ञात त्रुटि पट्टी के साथ एक बिंदु अनुमान वह सब है जिसकी उपभोक्ता को ज़रूरत है।
- आपके पास कई buckets भरने के लिए बहुत कम data है; विरल buckets शोर वाली संभावनाएँ देते हैं। इसके बजाय quantile regression पर विचार करें।
- फिर से ढाला label एकत्र करना बहुत कठिन या मूल से बहुत अधिक शोर वाला है, इसलिए model अधिक नहीं, कम सीखेगा।
- वास्तविक समस्या एक अन्यथा अच्छी तरह ढाले classifier में class असंतुलन है; [रीबैलेंसिंग](../रीबैलेंसिंग/) उसे अधिक सीधे संबोधित करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अनिश्चितता और बहुबहुलकता पकड़ता है जो एक बिंदु अनुमान छिपाता है | bucketing हर bucket के भीतर विभेदन खोता है |
| एक model कई product प्रश्नों का उत्तर देता है (औसत, सीमा, एक threshold से अधिक होने का जोखिम) | bucket सीमाएँ एक डिज़ाइन निर्णय बन जाती हैं जिसे tuning और versioning चाहिए |
| softmax classification लक्ष्य में outliers के प्रति मज़बूत है | सादा cross-entropy buckets के बीच क्रम को अनदेखा करता है |
| उद्देश्य बदलना model को वास्तविक व्यावसायिक लक्ष्य से संरेखित कर सकता है | एक नए उद्देश्य में अधिक शोर वाले या धीरे आने वाले labels हो सकते हैं |
| regression में फिर से ढालना क्रमिक जानकारी रखता है जिसे classification त्यागता है | एक regression पर threshold लगाना एक और tune करने योग्य parameter जोड़ता है |

केंद्रीय तनाव अभिव्यंजकता और सटीकता के बीच है। buckets पर एक वितरण एक अकेली संख्या से दुनिया के बारे में अधिक कहता है, लेकिन यह हर हिस्से को मोटे विभेदन के साथ कहता है। बारीक buckets सटीकता बहाल करते हैं और हर bucket को training उदाहरणों से वंचित करते हैं। एक व्यावहारिक समाधान bucket किनारों को वहाँ रखना है जहाँ निर्णय बदलते हैं (restaurant लक्ष्यों के आसपास, वादा thresholds के आसपास) और उन्हें अन्यत्र मोटा रखना, या एक multitask model प्रशिक्षित करना जो bucket वितरण और एक regression मान दोनों की भविष्यवाणी करे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **data और निर्णय से किनारे चुनें।** quantile-आधारित किनारे हर bucket को समान training गिनतियाँ देते हैं। निर्णय-आधारित किनारे विभेदन वहाँ रखते हैं जहाँ यह मायने रखता है। दोनों को मिलाना अच्छा काम करता है।
- **encoder और decoder को model के साथ version करें।** 14 buckets पर प्रशिक्षित एक model को 15-bucket योजना से decode नहीं किया जा सकता। bucket परिभाषा को model artifact के अंदर ship करें, या उस [ट्रांसफ़ॉर्म (ML)](../ट्रांसफ़ॉर्म-ml/) चरण में जो इसके साथ यात्रा करता है।
- **जब क्रम मौजूद हो तो उसका सम्मान करें।** विकल्पों में ordinal regression, cumulative-link losses, या label smoothing शामिल हैं जो लक्ष्य द्रव्यमान को पड़ोसी buckets में फैलाता है।
- **calibration जाँचें।** bucket संभावनाएँ केवल तब उपयोगी हैं जब वे calibrated हों। अलग रखे data पर प्रति bucket अनुमानित बनाम देखी आवृत्तियाँ plot करें, और [निरंतर मॉडल मूल्यांकन](../निरंतर-मॉडल-मूल्यांकन/) के साथ production में फिर से जाँचें।
- **निरंतरता रखने वाले विकल्पों पर विचार करें।** [Quantile regression](https://en.wikipedia.org/wiki/Quantile_regression) सीधे विशिष्ट quantiles की भविष्यवाणी करता है; mixture density networks एक [mixture model](https://en.wikipedia.org/wiki/Mixture_model) के parameters की भविष्यवाणी करते हैं। दोनों अधिक जटिल training की क़ीमत पर bucketing से बचते हैं।
- **reframing दुर्लभ classes पर भी लागू होता है।** जब सकारात्मक लुप्त होने तक दुर्लभ हों, तो एक classifier को anomaly detection या अपेक्षित हानि पर एक regression के रूप में फिर से ढालना resampling से बेहतर काम कर सकता है।

## ज्ञात उपयोग

- लक्ष्मणन, रॉबिन्सन, और मन वर्षा पूर्वानुमान को मात्रा बकेट पर वर्गीकरण के रूप में फिर से ढालने का वर्णन करते हैं, ताकि मॉडल मात्राओं के फैलाव के साथ बारिश न होने की संभावना प्रस्तुत कर सके।
- कोविंगटन, एडम्स, और सार्गिन का यूट्यूब अनुशंसा पेपर क्लिकबेट को पुरस्कृत करने से बचने के लिए, भारित लॉजिस्टिक रिग्रेशन का उपयोग करते हुए, क्लिक-थ्रू के बजाय अपेक्षित देखने के समय पर प्रशिक्षण का वर्णन करता है।
- वेवनेट नमूना मानों को 256 स्तरों में क्वांटाइज़ करके और उन्हें एक सॉफ़्टमैक्स से भविष्यवाणी करके कच्चे ऑडियो को मॉडल करता है, वर्गीकरण के रूप में फिर से ढाला एक रिग्रेशन।

## संबंधित पैटर्न

- [रीबैलेंसिंग](../रीबैलेंसिंग/): विषम class आवृत्तियों से निपटता है; anomaly detection या regression में फिर से ढालना इसके बचाव द्वारों में से एक है।
- [कैस्केड](../कैस्केड/): एक समस्या को चरणों में बाँटता है, कभी-कभी पहले चरण को एक सरल प्रश्न के रूप में फिर से ढालने के बाद।
- [एन्सेम्बल](../एन्सेम्बल/): कई models जोड़ते हैं; एक multitask reframing एक model के अंदर कुछ वही लाभ पाता है।
- [एम्बेडिंग](../एम्बेडिंग/): input प्रतिनिधित्व को फिर से ढालते हैं, जहाँ reframing output प्रतिनिधित्व बदलता है।
- [टू-फ़ेज़ प्रेडिक्शन](../टू-फ़ेज़-प्रेडिक्शन/): अक्सर पहले चरण को एक मोटे हाँ-या-नहीं प्रश्न के रूप में फिर से ढालता है ताकि यह एक छोटे device पर फ़िट हो।
- [निरंतर मॉडल मूल्यांकन](../निरंतर-मॉडल-मूल्यांकन/): production में सत्यापित करता है कि bucket संभावनाएँ calibrated रहें।

## संदर्भ और आगे पढ़ने के लिए

- Valliappa Lakshmanan, Sara Robinson, और Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, अध्याय 3, “Reframing”। <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Paul Covington, Jay Adams, और Emre Sargin, “Deep Neural Networks for YouTube Recommendations”, Proceedings of the 10th ACM Conference on Recommender Systems (RecSys), 2016।
- Aaron van den Oord और सहयोगी, “WaveNet: A Generative Model for Raw Audio”, 2016। <https://arxiv.org/abs/1609.03499>
- Christopher M. Bishop, “Mixture Density Networks”, Technical Report NCRG/94/004, Aston University, 1994।
- Roger Koenker, *Quantile Regression*, Cambridge University Press, 2005।
- Ian Goodfellow, Yoshua Bengio, और Aaron Courville, *Deep Learning*, MIT Press, 2016। <https://www.deeplearningbook.org/>
- Wikipedia, “Ordinal regression”। <https://en.wikipedia.org/wiki/Ordinal_regression>
- Wikipedia, “Multi-label classification”। <https://en.wikipedia.org/wiki/Multi-label_classification>
