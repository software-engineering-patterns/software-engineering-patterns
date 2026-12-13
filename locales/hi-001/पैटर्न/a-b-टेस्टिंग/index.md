---
title: A/B टेस्टिंग
slug: a-b-टेस्टिंग
category: devops
kind: pattern
summary: उपयोगकर्ताओं को यादृच्छिक रूप से वर्तमान अनुभव या एक variant को सौंपें, हर समूह के लिए एक पहले से चुना metric मापें, और यह तय करने के लिए सांख्यिकी उपयोग करें कि variant ने वास्तव में एक सुधार पैदा किया या नहीं।
aliases:
  - ए/बी परीक्षण
  - ए/बी टेस्टिंग
  - ऑनलाइन नियंत्रित प्रयोग
  - स्प्लिट टेस्टिंग
  - बकेट टेस्टिंग
  - A/B Testing
  - Online Controlled Experiment
  - Split Testing
  - Bucket Testing
tags:
  - experimentation
  - product-analytics
  - statistics
  - release-engineering
related:
  - फ़ीचर-टॉगल
  - कैनरी-रिलीज़
  - डार्क-लॉन्च
  - एप्लिकेशन-मेट्रिक्स
  - कंटीन्यूअस-डिलीवरी
  - सर्विस-लेवल-ऑब्जेक्टिव
  - ब्लू-ग्रीन-डिप्लॉयमेंट
---
# A/B टेस्टिंग

## सारांश

एक A/B test, या online नियंत्रित प्रयोग, उपयोगकर्ताओं को यादृच्छिक रूप से एक control समूह में जो वर्तमान अनुभव रखता है और एक या अधिक treatment समूहों में जो एक बदलाव पाते हैं, बाँटता है। बाक़ी सब कुछ वैसा ही रहता है, इसलिए आपके द्वारा पहले से चुने metric में एक अंतर का श्रेय बदलाव को दिया जा सकता है, एक बार सांख्यिकी आपको बताए कि यह संयोग से बड़ा है। यह product तर्कों (“उपयोगकर्ताओं को नया checkout पसंद आएगा”) को मापों में बदलता है।

## अन्य नाम

ऑनलाइन नियंत्रित प्रयोग (Online Controlled Experiment, Kohavi, Tang, और Xu द्वारा पसंद किया शब्द), स्प्लिट टेस्टिंग (Split Testing), बकेट टेस्टिंग (Bucket Testing)। कई treatments वाला एक test एक A/B/n test है; एक साथ कई कारकों को बदलने वाला एक [multivariate test](https://en.wikipedia.org/wiki/Multivariate_testing_in_marketing) है।

## उद्देश्य

स्थापित करें कि एक बदलाव उपयोगकर्ताओं या व्यवसाय के लिए एक बेहतर परिणाम पैदा करता है या नहीं, live software पर एक [randomized controlled trial](https://en.wikipedia.org/wiki/Randomized_controlled_trial) का तर्क लागू करके, और उस सबूत पर shipping निर्णय लें।

## समस्या

एक online travel agency अपना hotel booking पृष्ठ फिर से डिज़ाइन करती है: बड़ी तस्वीरें, एक चिपचिपा “Reserve” बटन, और कम upsell boxes। designers आश्वस्त हैं। launch के बाद के सप्ताह, bookings 3 प्रतिशत बढ़ती हैं, और टीम जश्न मनाती है। फिर कोई बताता है कि launch के बाद का सप्ताह स्कूल छुट्टियों की शुरुआत भी था, एक प्रतियोगी का बुधवार को एक outage था, और marketing ने अपना search ad बजट दोगुना किया। क्या 3 प्रतिशत के लिए redesign ज़िम्मेदार था? क्या इसने बिल्कुल मदद की? शायद इसके बिना bookings 6 प्रतिशत बढ़तीं।

पहले-और-बाद तुलनाएँ इन प्रश्नों का उत्तर नहीं दे सकतीं, क्योंकि समय के साथ बाक़ी सब कुछ भी बदलता है। अंतर्ज्ञान बेहतर नहीं: Microsoft, Google, और दूसरों के बड़े प्रयोग कार्यक्रमों से प्रकाशित अनुभव यह है कि अधिकांश विचार उन metrics को नहीं सुधारते जिन्हें सुधारने के लिए वे डिज़ाइन किए गए थे, और कुछ उन्हें बदतर बनाते हैं। एक नियंत्रित तुलना के बिना, टीमें उन विचारों को ship करती हैं और calendar जो भी लाया उसका श्रेय उन्हें देती हैं।

## संदर्भ और प्रभावी कारक

- **सहसंबंध कार्य-कारण नहीं है।** मौसमी प्रभाव, marketing, outages, और समाचार सभी metrics को हिलाते हैं; केवल यादृच्छिकीकरण आपके बदलाव के प्रभाव को अलग करता है।
- **प्रभाव छोटे हैं।** वास्तविक सुधार अक्सर एक प्रतिशत का एक अंश होते हैं, इसलिए उनका पता लगाने के लिए कई उपयोगकर्ता और सावधान सांख्यिकी चाहिए।
- **समय में पैसा लगता है।** एक प्रयोग के चलने के हर दिन, आधे उपयोगकर्ता बदतर अनुभव पा रहे हो सकते हैं, और टीम एक उत्तर की प्रतीक्षा करती है।
- **कई metrics आपको ललचाते हैं।** पचास metrics देखें और कुछ संयोग से महत्वपूर्ण दिखेंगे ([multiple comparisons problem](https://en.wikipedia.org/wiki/Multiple_comparisons_problem))।
- **उपयोगकर्ताओं का एक सुसंगत अनुभव होना चाहिए।** एक उपयोगकर्ता जो एक visit पर पुराना checkout और अगले पर नया देखता है भ्रमित है, और उनका डेटा दूषित है।
- **अल्पकालिक और दीर्घकालिक प्रभाव भिन्न हैं।** एक बदलाव इस सप्ताह clicks पर जीत सकता है और इस तिमाही retention पर हार सकता है; नवीनता फीकी पड़ जाती है।

## समाधान

चार हिस्सों के साथ एक प्रयोग क्षमता बनाएँ, और हर महत्वपूर्ण product बदलाव को इससे गुज़ारें।

1. **Assignment।** हर उपयोगकर्ता को एक प्रयोग-विशिष्ट salt के साथ एक स्थिर पहचानकर्ता को hash करके निर्धारक रूप से एक variant पर map करें, ताकि assignment उपयोगकर्ताओं में यादृच्छिक, हर उपयोगकर्ता के लिए स्थिर, और प्रयोगों में स्वतंत्र हो।
2. **Exposure।** variant को एक [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) (Pete Hodgson के शब्दों में एक “experiment toggle”) के ज़रिए serve करें और उस क्षण एक exposure घटना log करें जब उपयोगकर्ता वास्तव में अंतर का सामना करता है, केवल तब नहीं जब उन्हें सौंपा जाता है।
3. **Measurement।** exposures को परिणाम घटनाओं से जोड़ें और प्रति variant Overall Evaluation Criterion (OEC) गणना करें: प्रयोग शुरू होने से पहले चुना metric, जो सफलता परिभाषित करता है। guardrail metrics (latency, त्रुटियाँ, राजस्व, unsubscribes) जोड़ें जो बदतर नहीं होने चाहिए।
4. **Analysis।** treatment की control से तुलना करते हुए एक [statistical hypothesis test](https://en.wikipedia.org/wiki/Statistical_hypothesis_test) चलाएँ, पहले यह जाँचने के बाद कि विभाजन स्वयं स्वस्थ है, फिर तय करें: ship करें, पुनरावृत्ति करें, या छोड़ दें।

प्रतिभागी हैं **experiment definition** (variants, traffic आवंटन, OEC, guardrails, नमूना आकार), **assignment service**, **variant implementation**, **event pipeline**, और **analysis engine**।

यह अपने पड़ोसियों से कैसे भिन्न है:

- एक **[कैनरी रिलीज़](../कैनरी-रिलीज़/)** भी traffic बाँटता है, लेकिन एक परिचालन प्रश्न पूछता है (“क्या नया build पुराने जितना स्वस्थ है?”), मिनटों से घंटों तक चलता है, और ढीली सीमाओं के साथ तकनीकी metrics की तुलना करता है। एक A/B test एक product प्रश्न पूछता है, दिनों या हफ़्तों तक चलता है, और एक उचित रूप से शक्ति-संपन्न test चाहिए।
- एक **[फ़ीचर टॉगल](../फ़ीचर-टॉगल/)** variants serve करने का तंत्र है। 50 प्रतिशत उपयोगकर्ताओं के लिए एक सुविधा चालू करना तब तक एक प्रयोग नहीं जब तक आप यादृच्छिक, स्थिर assignment, exposure logging, और एक पूर्व-पंजीकृत विश्लेषण नहीं जोड़ते।
- एक **[डार्क लॉन्च](../डार्क-लॉन्च/)** परिणामों को उपयोगकर्ताओं से पूरी तरह छिपाता है, इसलिए यह सिस्टम व्यवहार माप सकता है लेकिन कभी उपयोगकर्ता व्यवहार नहीं।
- एक **[multi-armed bandit](https://en.wikipedia.org/wiki/Multi-armed_bandit)** test चलते समय traffic को जीतते variant की ओर स्थानांतरित करता है। यह खोज की लागत घटाता है लेकिन साफ़ अनुमान कठिन बनाता है; यह product निर्णयों से अधिक headlines जैसे अल्पकालिक विकल्पों के लिए उपयुक्त है।

## संरचना

```mermaid
flowchart LR
    User[User] --> Assign[Assignment: hash of user ID and salt]
    Assign -- control --> A[Current experience]
    Assign -- treatment --> B[Variant]
    A --> Exposure[Exposure events]
    B --> Exposure
    A --> Outcomes[Outcome events]
    B --> Outcomes
    Exposure --> Analysis[Analysis: SRM check, OEC, guardrails]
    Outcomes --> Analysis
    Analysis --> Decision{Ship, iterate, or abandon}
```

एक उपयोगकर्ता आता है और एक bucket में hash होता है, जो control या treatment पर map होता है। application संगत अनुभव render करता है और एक exposure log करता है। परिणाम घटनाएँ (bookings, clicks, राजस्व) उसी pipeline में बहती हैं। विश्लेषण दोनों को जोड़ता है, सत्यापित करता है कि समूहों के अपेक्षित आकार हैं, हर समूह के लिए OEC और guardrails गणना करता है, और confidence intervals और p-values के साथ प्रभाव आकार रिपोर्ट करता है।

## उदाहरण

assignment हर उपयोगकर्ता को 10,000 buckets में से एक में रखने के लिए उपयोगकर्ता ID और प्रयोग salt के [FNV-1a hash](https://en.wikipedia.org/wiki/Fowler%E2%80%93Noll%E2%80%93Vo_hash_function) का उपयोग करता है। एक सीधे विभाजन के बजाय buckets उपयोग करना आपको traffic के 20 प्रतिशत पर एक प्रयोग चलाने और बाद में पहले से सौंपे किसी को फेरबदल किए बिना इसे चौड़ा करने देता है।

```typescript
export interface Experiment {
  key: string;                 // also the salt, so experiments are independent
  trafficPercent: number;      // share of all users in the experiment at all
  variants: Array<{ name: string; weight: number }>; // weights sum to 100
}

const BUCKETS = 10_000;

function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function assign(experiment: Experiment, userId: string): string | null {
  const bucket = fnv1a(`${experiment.key}:${userId}`) % BUCKETS;
  const inExperiment = bucket < (experiment.trafficPercent / 100) * BUCKETS;
  if (!inExperiment) return null; // user sees the default and is not analyzed

  // Re-hash for the variant split so traffic changes do not move users between variants.
  const point = (fnv1a(`${experiment.key}:variant:${userId}`) % BUCKETS) / BUCKETS * 100;
  let cumulative = 0;
  for (const variant of experiment.variants) {
    cumulative += variant.weight;
    if (point < cumulative) return variant.name;
  }
  return experiment.variants[experiment.variants.length - 1].name;
}
```

booking पृष्ठ में, variant चुना जाता है और exposure केवल तब log होता है जब भिन्न पृष्ठ वास्तव में render होता है।

```typescript
declare function track(event: string, props: Record<string, string | number>): void;
declare function renderClassicHotelPage(hotelId: string): string;
declare function renderRedesignedHotelPage(hotelId: string): string;

const hotelPageRedesign: Experiment = {
  key: "hotel-page-redesign-2026-11",
  trafficPercent: 100,
  variants: [
    { name: "control", weight: 50 },
    { name: "treatment", weight: 50 },
  ],
};

export function renderHotelPage(userId: string, hotelId: string): string {
  const variant = assign(hotelPageRedesign, userId) ?? "control";
  track("experiment_exposure", { experiment: hotelPageRedesign.key, variant, userId });
  return variant === "treatment" ? renderRedesignedHotelPage(hotelId) : renderClassicHotelPage(hotelId);
}
```

विश्लेषण पहले एक [sample ratio mismatch](https://en.wikipedia.org/wiki/Sample_ratio_mismatch) (SRM) जाँचता है: अगर एक 50/50 विभाजन ने 50,000 और 48,500 उपयोगकर्ता उत्पन्न किए, तो कुछ टूटा है (उपयोगकर्ताओं को खोता एक redirect, एक bot फ़िल्टर, एक variant में एक crash) और किसी दूसरे परिणाम पर भरोसा नहीं किया जा सकता। फिर यह conversion दर पर एक [two-proportion z-test](https://en.wikipedia.org/wiki/Two-proportion_Z-test) चलाता है।

```typescript
interface GroupResult { users: number; conversions: number }

// Standard normal CDF via the Abramowitz and Stegun approximation of erf (error below 1.5e-7).
function normalCdf(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erf = 1 - poly * Math.exp(-x * x);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

function twoSidedP(z: number): number {
  return 2 * (1 - normalCdf(Math.abs(z)));
}

export function sampleRatioMismatchP(control: number, treatment: number, expectedShare = 0.5): number {
  const total = control + treatment;
  const expectedControl = total * expectedShare;
  const expectedTreatment = total - expectedControl;
  const chiSquare =
    (control - expectedControl) ** 2 / expectedControl + (treatment - expectedTreatment) ** 2 / expectedTreatment;
  return twoSidedP(Math.sqrt(chiSquare)); // chi-square with 1 degree of freedom
}

export interface Analysis {
  srmP: number;
  controlRate: number;
  treatmentRate: number;
  relativeLift: number;
  pValue: number;
  ci95: [number, number]; // absolute difference in rates
  verdict: "invalid: sample ratio mismatch" | "significant" | "not significant";
}

export function analyzeConversion(control: GroupResult, treatment: GroupResult, alpha = 0.05): Analysis {
  const srmP = sampleRatioMismatchP(control.users, treatment.users);
  const p1 = control.conversions / control.users;
  const p2 = treatment.conversions / treatment.users;
  const pooled = (control.conversions + treatment.conversions) / (control.users + treatment.users);
  const sePooled = Math.sqrt(pooled * (1 - pooled) * (1 / control.users + 1 / treatment.users));
  const z = (p2 - p1) / sePooled;
  const se = Math.sqrt((p1 * (1 - p1)) / control.users + (p2 * (1 - p2)) / treatment.users);
  const diff = p2 - p1;

  return {
    srmP,
    controlRate: p1,
    treatmentRate: p2,
    relativeLift: diff / p1,
    pValue: twoSidedP(z),
    ci95: [diff - 1.96 * se, diff + 1.96 * se],
    verdict: srmP < 0.001 ? "invalid: sample ratio mismatch" : twoSidedP(z) < alpha ? "significant" : "not significant",
  };
}

// Usage after the planned two weeks, never earlier
const result = analyzeConversion(
  { users: 412_388, conversions: 16_908 },  // control: 4.10%
  { users: 411_920, conversions: 17_507 },  // treatment: 4.25%
);
console.log(result.verdict, (result.relativeLift * 100).toFixed(2) + "% lift", result.pValue.toFixed(4));
```

इन संख्याओं के साथ lift लगभग 3.7 प्रतिशत सापेक्ष है और p-value 0.05 से काफ़ी नीचे है, इसलिए redesign ने बहुत संभवतः मदद की। वास्तविक platforms variance कमी (जैसे CUPED, जो पूर्व-प्रयोग डेटा उपयोग करता है), delta method के साथ ratio metrics, और कई tests चलाने के लिए सुधार जोड़ते हैं, लेकिन आकार वही है।

## कब उपयोग करें

- आप एक product बदलाव कर रहे हैं जिसका मूल्य अनिश्चित और मापने योग्य है: एक नया layout, ranking algorithm, pricing प्रदर्शन, onboarding प्रवाह, या सिफ़ारिश मॉडल।
- आपके पास एक उचित समय में आपके लिए मायने रखने वाले प्रभाव आकार का पता लगाने के लिए पर्याप्त traffic है; पहले एक [statistical power](https://en.wikipedia.org/wiki/Statistical_power) गणना करें।
- परिणाम प्रयोग की अवधि में मापा जा सकता है, या एक भरोसेमंद अल्पकालिक प्रॉक्सी के ज़रिए।
- लोग इस पर असहमत हैं कि एक बदलाव अच्छा है या नहीं, और आप तय करने के लिए सबसे ज़्यादा वेतन पाने वाले व्यक्ति की राय के बजाय डेटा चाहते हैं।
- आप अनपेक्षित हानि पकड़ना चाहते हैं, जैसे एक सुविधा जो clicks सुधारती है लेकिन पृष्ठ धीमा करती है या राजस्व घटाती है।

## कब उपयोग न करें

- परिचालन release सुरक्षा के लिए। एक नया build स्वस्थ है या नहीं यह जाँचने के लिए, एक [कैनरी रिलीज़](../कैनरी-रिलीज़/) उपयोग करें; इसकी सीमाएँ और समय-पैमाना उस प्रश्न में फिट होते हैं।
- जब traffic हफ़्तों में महत्व तक पहुँचने के लिए बहुत कम है। 400 ग्राहकों वाला एक B2B उपकरण एक 2 प्रतिशत प्रभाव का पता नहीं लगा सकता; गुणात्मक शोध उपयोग करें, या केवल बड़े बदलाव परखें।
- जब अलग समूहों में उपयोगकर्ता एक-दूसरे को प्रभावित करते हैं: marketplaces, social networks, और साझा inventory स्वतंत्रता धारणा का उल्लंघन करते हैं। इसके बजाय cluster या switchback डिज़ाइन उपयोग करें।
- कानूनी, सुरक्षा, या नैतिक बदलावों के लिए जो आपको वैसे भी करने हैं, या उन अनुभवों के लिए जिन्हें रोकना अनुचित होगा, जैसे पहुँच-योग्यता सुधार।
- जब प्रभाव केवल महीनों में दिखता है (retention, brand) और कोई विश्वसनीय अल्पकालिक प्रॉक्सी मौजूद नहीं।
- जब treatment समूह के लिए बदलाव पलटा नहीं जा सकता, जैसे एक-बार का email या एक मूल्य प्रतिबद्धता, जब तक आप वह स्वीकार न करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कार्य-कारण स्थापित करता है, सहसंबंध नहीं | छोटे प्रभावों का पता लगाने के लिए पर्याप्त traffic और समय चाहिए |
| चोट पहुँचाने वाले विचार पकड़ता है, जो सामान्य हैं | ग़लत करना आसान: झाँकना, SRM, कई metrics, ख़राब यादृच्छिकीकरण |
| अनिश्चितता के साथ, प्रभाव का आकार मापता है | कुछ उपयोगकर्ता test के दौरान बदतर अनुभव पाते हैं |
| सबूत के साथ बहसें निपटाता है | जो आप मापते हैं उसे अनुकूलित करता है; ख़राब चुने metrics आपको भटकाते हैं |
| guardrails प्रदर्शन और राजस्व पर दुष्प्रभावों का पता लगाते हैं | infrastructure, pipelines, और विशेषज्ञता एक वास्तविक निवेश हैं |

केंद्रीय तनाव गति और विश्वसनीयता के बीच है। टीमें इस सप्ताह उत्तर चाहती हैं; छोटे प्रभावों को हफ़्तों का डेटा चाहिए, और हर शॉर्टकट (p-value के पहली बार 0.05 से नीचे गिरने पर रुकना, तथ्य के बाद metrics जोड़ना, एक SRM अनदेखा करना) चुपचाप test को एक सिक्का उछाल में बदल देता है जो विज्ञान जैसा दिखता है। शुरू करने से पहले OEC, नमूना आकार, और अवधि तय करें, वैधता जाँचों को स्वचालित करें, और आश्चर्यजनक परिणामों को संदेह से देखें: Twyman का नियम, जैसा Kohavi और सहयोगी कहते हैं, कहता है कि कोई भी आँकड़ा जो दिलचस्प या अलग दिखता है आमतौर पर ग़लत है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **झाँकें नहीं।** प्रतिदिन महत्व जाँचना और पहले अच्छे परिणाम पर रुकना झूठे सकारात्मकों को नाटकीय रूप से बढ़ाता है। या तो अवधि पहले से तय करें या निरंतर निगरानी के लिए डिज़ाइन की गई sequential testing विधियाँ उपयोग करें।
- **पूरे सप्ताह चलाएँ।** व्यवहार सप्ताह के दिन के अनुसार भिन्न होता है; सोमवार से गुरुवार चलने वाला एक test पक्षपाती है।
- **एक A/A test चलाएँ।** उपयोगकर्ताओं को दो एक जैसे समूहों में बाँटें। अगर आपकी pipeline वहाँ लगभग 5 प्रतिशत से अधिक बार महत्वपूर्ण अंतर पाती है, तो यह टूटी है।
- **exposure वहाँ log करें जहाँ अंतर शुरू होता है।** उन उपयोगकर्ताओं को गिनना जो कभी बदले पृष्ठ तक नहीं पहुँचे प्रभाव को पतला करता है और इसे छिपाता है।
- **novelty और primacy प्रभावों पर नज़र रखें।** मौजूदा उपयोगकर्ता एक नए डिज़ाइन पर click कर सकते हैं क्योंकि यह नया है ([novelty effect](https://en.wikipedia.org/wiki/Novelty_effect)), या इसे नापसंद कर सकते हैं क्योंकि यह अपरिचित है। देखें कि प्रभाव समय के साथ कैसे बदलता है।
- **[Simpson's paradox](https://en.wikipedia.org/wiki/Simpson%27s_paradox) से सावधान रहें** जब प्रयोग के बीच traffic आवंटन बदलते हैं; अवधियों को सावधानी से जोड़ें, या आवंटन न बदलें।
- **साफ़ करें।** जब निर्णय हो जाए, हारने वाला variant और experiment toggle हटाएँ; लंबी जीवित प्रयोग branches सड़ती हैं।
- **guardrails को operations से जोड़े रखें।** प्रति variant पृष्ठ latency और त्रुटि दरों को आपके [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/) जैसे ही alerts को खिलाना चाहिए।

## ज्ञात उपयोग

- माइक्रोसॉफ़्ट का Experimentation Platform Bing, Office, और दूसरे products में बड़ी संख्या में नियंत्रित प्रयोग चलाता है; Kohavi और Thomke का Harvard Business Review लेख Bing ad headlines में एक छोटे बदलाव का वर्णन करता है जो बहुत मूल्यवान निकला।
- गूगल ने Tang और सहयोगियों के एक KDD 2010 paper में अपने अतिव्यापी प्रयोग infrastructure का वर्णन किया, जो कई प्रयोगों को एक ही traffic पर चलने देता है।
- नेटफ़्लिक्स, Booking.com, LinkedIn, और Airbnb सभी ने product विकास के एक मुख्य हिस्से के रूप में प्रयोग के बारे में सार्वजनिक रूप से लिखा है।
- वाणिज्यिक और open source platforms में ऑप्टिमाइज़ली, ग्रोथबुक, स्टैटसिग, और एप्पो शामिल हैं।

## संबंधित पैटर्न

- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): variants serve करने वाला तंत्र; experiment toggles एक श्रेणी हैं।
- [कैनरी रिलीज़](../कैनरी-रिलीज़/): भी traffic बाँटता है, लेकिन परिचालन स्वास्थ्य आँकने के लिए, जल्दी और ढीली सीमाओं के साथ।
- [डार्क लॉन्च](../डार्क-लॉन्च/): बिना उपयोगकर्ता उजागर होने के सिस्टम व्यवहार मापता है; एक भारी सुविधा पर एक प्रयोग से पहले एक सामान्य क़दम।
- [एप्लिकेशन मेट्रिक्स](../एप्लिकेशन-मेट्रिक्स/): वह instrumentation जिस पर प्रयोग निर्भर हैं।
- [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/): latency और त्रुटियों के लिए guardrail सीमाएँ देता है।
- [कंटीन्यूअस डिलीवरी](../कंटीन्यूअस-डिलीवरी/): variants ship करना और परिणामों पर पुनरावृत्ति करना सस्ता बनाता है।
- [ब्लू-ग्रीन डिप्लॉयमेंट](../ब्लू-ग्रीन-डिप्लॉयमेंट/): कभी-कभी भ्रामक रूप से “A/B deployment” कहलाता है; यह वातावरण switch करता है और एक प्रयोग नहीं है।

## संदर्भ और आगे पढ़ने के लिए

- Ron Kohavi, Diane Tang, और Ya Xu, *Trustworthy Online Controlled Experiments: A Practical Guide to A/B Testing*, Cambridge University Press, 2020। <https://experimentguide.com/>
- Ron Kohavi, Roger Longbotham, Dan Sommerfield, और Randal M. Henne, “Controlled experiments on the web: survey and practical guide”, *Data Mining and Knowledge Discovery* 18, 2009। <https://doi.org/10.1007/s10618-008-0114-1>
- Ron Kohavi, Alex Deng, Brian Frasca, Toby Walker, Ya Xu, और Nils Pohlmann, “Online Controlled Experiments at Large Scale”, KDD 2013। <https://doi.org/10.1145/2487575.2488217>
- Ron Kohavi और Stefan Thomke, “The Surprising Power of Online Experiments”, *Harvard Business Review*, 2017। <https://hbr.org/2017/09/the-surprising-power-of-online-experiments>
- Diane Tang, Ashish Agarwal, Deirdre O'Brien, और Mike Meyer, “Overlapping Experiment Infrastructure: More, Better, Faster Experimentation”, KDD 2010।
- Alex Deng, Ya Xu, Ron Kohavi, और Toby Walker, “Improving the Sensitivity of Online Controlled Experiments by Utilizing Pre-Experiment Data”, WSDM 2013।
- Pete Hodgson, “Feature Toggles (aka Feature Flags)”, martinfowler.com, 2017। <https://martinfowler.com/articles/feature-toggles.html>
- Wikipedia, “A/B testing”। <https://en.wikipedia.org/wiki/A/B_testing>
