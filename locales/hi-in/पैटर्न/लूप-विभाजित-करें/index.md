---
title: लूप विभाजित करें
slug: लूप-विभाजित-करें
category: refactorings
kind: refactoring
summary: कई काम करने वाले एक loop को कई loops में बदलें जिनमें हर एक एक काम करता है, ताकि हर एक को अपने आप समझा, निकाला, और बदला जा सके।
aliases:
  - लूप विभाजित करें
  - लूप विखंडन
  - Split Loop
  - Loop Fission
tags:
  - refactoring
  - loops
  - readability
  - decomposition
related:
  - लूप-को-पाइपलाइन-से-बदलें
  - फ़ंक्शन-निकालें
  - स्टेटमेंट-खिसकाएँ
  - लूप
  - चरण-को-विभाजित-करें
  - समय-से-पहले-ऑप्टिमाइज़ेशन
  - वेरिएबल-विभाजित-करें
  - लंबा-फ़ंक्शन
---
# लूप विभाजित करें

## सारांश

Split Loop एक ऐसा loop लेता है जिसकी body दो या अधिक असंबंधित चीज़ें करती है और इसे कॉपी करता है, ताकि हर प्रति उनमें से ठीक एक चीज़ करे। परिणाम उसी collection पर एक से अधिक बार iterate करता है, जो फ़िज़ूल लगता है, लेकिन हर loop का अब एक उद्देश्य, एक output है, और इसे एक अच्छे नाम वाले function में निकाला या एक collection pipeline से बदला जा सकता है। Martin Fowler इसका वर्णन *Refactoring* के दूसरे संस्करण में करते हैं, और compilers लंबे समय से अलग कारणों से [loop fission](https://en.wikipedia.org/wiki/Loop_fission_and_fusion) नाम के अंतर्गत वही रूपांतरण करते आए हैं।

## प्रेरणा

कई चीज़ें करने वाला एक loop एक बड़े के अंदर छिपा एक छोटा [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/) है। हर बार जब आप इसके किसी एक काम को बदलना चाहते हैं, तो आपको उन सभी को पढ़ना और समझना पड़ता है, क्योंकि काम loop variable, body, और अक्सर ठीक ऊपर घोषित कुछ accumulators साझा करते हैं। उन्हें मिलाना यह देखना भी कठिन बनाता है कि कौन से variables किस गणना के हैं, और एक accumulator में एक bug उस कोड के ठीक बगल में बैठता है जिसे आप छूने की कोशिश नहीं कर रहे थे।

loop को विभाजित करना हर गणना को अपना block देता है। हर block का अब एक input (collection) और एक output (संचित मान) है। वह आकार ठीक वही है जो [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) चाहता है: उलझे locals के बिना एक सन्निहित टुकड़ा। यह वह भी है जो [लूप को पाइपलाइन से बदलें](../लूप-को-पाइपलाइन-से-बदलें/) चाहता है: एक बार जब एक loop एक चीज़ की गणना करता है, तो यह आमतौर पर `filter`, `map`, और `reduce` पर साफ़ रूप से map होता है।

हर कोई जो आपत्ति उठाता है वह प्रदर्शन है। एक सूची पर दो pass एक से धीमे होने चाहिए। Fowler का उत्तर पहले refactor करना और बाद में optimize करना है, माप द्वारा निर्देशित। कुछ हज़ार elements के एक in-memory array को दो बार iterate करने में microseconds लगते हैं; यह लगभग कभी भी एक वास्तविक program की bottleneck नहीं है, और अगर एक profiler कहता है कि है, तो आप कोड को स्पष्ट बनाने के बाद loops को वापस fuse कर सकते हैं। एक संबंधित बात: एक बार loops अलग और निकाले जाने के बाद, आप अक्सर पाते हैं कि कुछ callers को केवल एक परिणाम की ज़रूरत है, इसलिए विभाजन कुल मिलाकर कम काम करता है। मापने से पहले अतिरिक्त pass को एक लागत मानना [समय से पहले ऑप्टिमाइज़ेशन](../समय-से-पहले-ऑप्टिमाइज़ेशन/) है।

code smells पर Fowler का अध्याय [लूप](../लूप/) को अपने आप में एक smell के रूप में सूचीबद्ध करता है, इस आधार पर कि collection pipelines आमतौर पर इरादे को बेहतर व्यक्त करती हैं। Split Loop उस smell के उपचार में पहला कदम है जब loop एक साथ कई चीज़ें कर रहा हो।

compilers cache locality सुधारने या vectorization सक्षम करने के लिए loop fission का उपयोग करते हैं, और उलटे, loop fusion, का loop overhead कम करने के लिए। refactoring यांत्रिक रूपांतरण उधार लेती है लेकिन इसका एक अलग लक्ष्य है: आप पाठकों के लिए विभाजित करते हैं, processor के लिए नहीं।

## प्रक्रिया

1. **loop कॉपी करें।** पूरे loop को, इसके header सहित, दोहराएँ, ताकि आपके पास एक के बाद एक दो समान loops हों।
2. **हर प्रति से एक काम हटाएँ।** पहली प्रति में, दूसरे काम से संबंधित कथन हटाएँ; दूसरी प्रति में, पहले काम से संबंधित कथन हटाएँ। अगर तीन काम हैं, तो तीन प्रतियाँ बनाएँ।
3. **दोहराए side effects की जाँच करें।** अगर body में एक बाहरी प्रभाव वाला कथन है, जैसे एक log में लिखना, एक संदेश भेजना, या elements को mutate करना, तो सुनिश्चित करें कि वह कथन ठीक एक loop में बचे। एक side effect को दोहराना एकमात्र तरीका है जिससे यह refactoring व्यवहार बदल सकती है।
4. **जाँचें कि collection को दो बार iterate किया जा सकता है।** एक array या एक `Map` कर सकता है। एक generator, एक stream से एक async iterable, या एक database cursor आमतौर पर नहीं कर सकता: दूसरा loop कुछ नहीं देखेगा। पहले इसे एक array में materialize करें, या विभाजित न करें।
5. **परीक्षण चलाएँ।**
6. **हर accumulator की घोषणा को इसके loop के बगल में slide करें।** [स्टेटमेंट खिसकाएँ](../स्टेटमेंट-खिसकाएँ/) का उपयोग करें ताकि हर loop और वह variable जिसे यह भरता है एक सन्निहित block बनाएँ।
7. **हर block को एक function में निकालें।** हर एक का नाम उस मान के अनुसार रखें जिसकी यह गणना करता है। फिर विचार करें कि क्या हर एक एक pipeline बन सकता है।

## उदाहरण

एक logistics सर्विस एक warehouse से बाहर गए parcels का एक दैनिक सारांश बनाती है। एक loop सब कुछ गणना करता है।

```typescript
interface Parcel {
  trackingId: string;
  weightKg: number;
  promisedBy: Date;
  deliveredAt?: Date;
  destinationCountry: string;
}

interface DispatchSummary {
  totalWeightKg: number;
  heaviest?: Parcel;
  lateCount: number;
  countries: string[];
}

export function summarizeDispatch(parcels: readonly Parcel[], now: Date): DispatchSummary {
  let totalWeightKg = 0;
  let heaviest: Parcel | undefined;
  let lateCount = 0;
  const countries = new Set<string>();

  for (const parcel of parcels) {
    totalWeightKg += parcel.weightKg;
    if (!heaviest || parcel.weightKg > heaviest.weightKg) {
      heaviest = parcel;
    }
    const arrived = parcel.deliveredAt ?? now;
    if (arrived > parcel.promisedBy) {
      lateCount++;
    }
    countries.add(parcel.destinationCountry);
  }

  return { totalWeightKg, heaviest, lateCount, countries: [...countries].sort() };
}
```

loop चार स्वतंत्र मानों की गणना करता है। चार कथनों में से कोई भी कुछ ऐसा नहीं पढ़ता जो दूसरा लिखता है, इसलिए विभाजन सुरक्षित है। कोई बाहरी side effects नहीं हैं, और `parcels` एक array है।

**चरण 1: loop को चार बार कॉपी करें और हर प्रति से एक को छोड़कर सभी काम हटाएँ।**

```typescript
export function summarizeDispatch(parcels: readonly Parcel[], now: Date): DispatchSummary {
  let totalWeightKg = 0;
  for (const parcel of parcels) {
    totalWeightKg += parcel.weightKg;
  }

  let heaviest: Parcel | undefined;
  for (const parcel of parcels) {
    if (!heaviest || parcel.weightKg > heaviest.weightKg) {
      heaviest = parcel;
    }
  }

  let lateCount = 0;
  for (const parcel of parcels) {
    const arrived = parcel.deliveredAt ?? now;
    if (arrived > parcel.promisedBy) {
      lateCount++;
    }
  }

  const countries = new Set<string>();
  for (const parcel of parcels) {
    countries.add(parcel.destinationCountry);
  }

  return { totalWeightKg, heaviest, lateCount, countries: [...countries].sort() };
}
```

घोषणाओं को उसी कदम के भाग के रूप में अपने loops के साथ बैठने के लिए नीचे slide किया गया। परीक्षण चलाएँ। function लंबा है, और यह ठीक है: यह अब स्पष्ट सीमाओं वाले चार अनुच्छेद है।

**चरण 2: हर अनुच्छेद को एक function में निकालें।** हर एक का एक अकेला input और एक अकेला output है, इसलिए extraction यांत्रिक है। जब आप वहाँ हैं, सरल वाले स्वाभाविक रूप से pipelines में बदल जाते हैं।

```typescript
function totalWeight(parcels: readonly Parcel[]): number {
  return parcels.reduce((sum, p) => sum + p.weightKg, 0);
}

function heaviestParcel(parcels: readonly Parcel[]): Parcel | undefined {
  let heaviest: Parcel | undefined;
  for (const parcel of parcels) {
    if (!heaviest || parcel.weightKg > heaviest.weightKg) heaviest = parcel;
  }
  return heaviest;
}

function isLate(parcel: Parcel, now: Date): boolean {
  return (parcel.deliveredAt ?? now) > parcel.promisedBy;
}

function lateCount(parcels: readonly Parcel[], now: Date): number {
  return parcels.filter((p) => isLate(p, now)).length;
}

function destinationCountries(parcels: readonly Parcel[]): string[] {
  return [...new Set(parcels.map((p) => p.destinationCountry))].sort();
}

export function summarizeDispatch(parcels: readonly Parcel[], now: Date): DispatchSummary {
  return {
    totalWeightKg: totalWeight(parcels),
    heaviest: heaviestParcel(parcels),
    lateCount: lateCount(parcels, now),
    countries: destinationCountries(parcels),
  };
}

// Usage
const summary = summarizeDispatch(
  [
    { trackingId: "PK-1001", weightKg: 2.4, promisedBy: new Date("2026-03-02"), destinationCountry: "DE" },
    {
      trackingId: "PK-1002",
      weightKg: 7.9,
      promisedBy: new Date("2026-03-01"),
      deliveredAt: new Date("2026-03-03"),
      destinationCountry: "FR",
    },
  ],
  new Date("2026-03-04"),
);
console.log(summary.lateCount); // 2
```

`heaviestParcel` एक loop के रूप में रहता है। आप इसे एक `reduce` के रूप में लिख सकते थे, लेकिन loop पहले से स्पष्ट है, और विभाजन का बिंदु इसे एक नाम देना था, हर `for` को ख़त्म करना नहीं।

देखें कि विभाजन ने आपको क्या दिया। देरी का नियम, जो पहले loop के बीच में दबी दो पंक्तियाँ थीं, अब एक नामित [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/) है जिसे ग्राहक सेवा dashboard पुन: उपयोग कर सकता है। जब product टीम “प्रति देश देर से parcels” माँगती है, तो आप साझा loop में एक पाँचवाँ काम जोड़ने के बजाय `isLate` को एक समूहन function के साथ compose कर सकते हैं। और देश सूची के लिए एक परीक्षण को अब तिथियाँ बनाने की ज़रूरत नहीं है।

अगर एक profiler बाद में दिखाता है कि `summarizeDispatch` एक hot path में लाखों parcels पर चलता है, तो आप loops को एक function के अंदर, उसी signature के पीछे, फिर से fuse कर सकते हैं। आप उस कोड को fuse करेंगे जिसे आप समझते हैं, हर गणना के लिए परीक्षणों के साथ।

## कब उपयोग करें

- **जब एक लूप दो या अधिक स्वतंत्र परिणामों की गणना करता है।** हर एक्युमुलेटर एक अलग काम है और अपने लूप का हक़दार है।
- **जब आप एक लूप बॉडी का भाग निकालना चाहते हैं लेकिन यह असंबंधित कोड के साथ लूप साझा करता है।** विभाजन वह कदम है जो [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) को संभव बनाता है।
- **जब आप एक लूप को एक पाइपलाइन में बदलने की योजना बनाते हैं।** एक काम करने वाला लूप फ़िल्टर, मैप, या रिड्यूस पर मैप होता है; चार काम करने वाला लूप नहीं। पहले विभाजित करें, फिर [लूप को पाइपलाइन से बदलें](../लूप-को-पाइपलाइन-से-बदलें/) लागू करें।
- **जब एक काम दूसरों से बहुत अधिक बार बदलता है।** अगर देर से पार्सल का नियम हर तिमाही बदलता है और वज़न योग कभी नहीं, तो उन्हें अलग करने का मतलब है कि हर बदलाव कम कोड को छूता है।
- **जब लूप के अंदर एक वेरिएबल कामों में पुन: उपयोग होता है।** विभाजन अक्सर प्रकट करता है कि एक अस्थायी ने दो उद्देश्यों की सेवा की; [वेरिएबल विभाजित करें](../वेरिएबल-विभाजित-करें/) के साथ अनुसरण करें।

## कब उपयोग न करें

- **जब काम एक iteration के भीतर एक-दूसरे पर निर्भर करते हैं।** अगर दूसरा कथन एक मान पढ़ता है जिसकी पहले ने उसी element के लिए गणना की, या iteration परिणामों के एक संयोजन के आधार पर जल्दी रुकता है, तो काम स्वतंत्र नहीं हैं। इसके बजाय साझा भाग को एक function में निकालें, या loop को पूरा छोड़ दें।
- **जब source का केवल एक बार उपभोग किया जा सकता है।** generators, एक network stream पर `for await`, और database cursors पहले pass के बाद समाप्त हो जाते हैं। विभाजन दूसरे loop को चुपचाप कुछ नहीं करने देगा। विभाजन सक्षम करने के लिए एक विशाल stream को memory में materialize करना आमतौर पर ग़लत सौदा है।
- **जब body के side effects हैं जो एक निश्चित interleaving में प्रति element एक बार होने चाहिए।** उदाहरण के लिए, हर element के लिए “record लिखें, फिर progress counter update करें”। विभाजन पहले सभी records लिखेगा, फिर counter update करेगा, जो बदल सकता है कि observers क्या देखते हैं।
- **जब माप दिखाता है कि loop एक वास्तविक hot spot है।** एक rendering, simulation, या data processing path में लाखों elements पर एक तंग numeric loop को वास्तव में एक अकेले pass की ज़रूरत हो सकती है। fused loop रखें, इसे एक स्पष्ट नाम दें, और हर गणना किए गए मान का परीक्षण करें।
- **जब हर iteration महँगा है।** अगर हर element की गणना में एक remote call या भारी काम लगता है (loop body `fetch` को call करती है), तो दो बार iterate करना उस लागत को दोगुना करता है। elements की एक बार एक array में गणना करें, फिर उस array पर loops विभाजित करें।
- **जब loop छोटा और पहले से स्पष्ट है।** पाँच-पंक्ति loop में दो सरल accumulators अलग करने लायक नहीं हो सकते। तब विभाजित करें जब संयोजन पाठक को प्रयास में डालता हो।

## उलटी रीफ़ैक्टरिंग

Fowler की catalog में कोई नामित उलटा नहीं है, लेकिन उलटा रूपांतरण मौजूद है: loop fusion, उसी collection पर कई loops को एक में मिलाना। इसका उपयोग एक जानबूझकर optimization के रूप में करें जब profiling दिखाए कि अतिरिक्त passes मायने रखते हैं, और fused loop को एक अकेले, अच्छे नाम वाले function के अंदर रखें ताकि callers प्रभावित न हों।

## संबंधित पैटर्न

- [लूप को पाइपलाइन से बदलें](../लूप-को-पाइपलाइन-से-बदलें/): सामान्य अगला कदम एक बार हर loop एक काम करता है।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): हर विभाजित loop का नाम उस मान के अनुसार रखें जिसकी यह गणना करता है।
- [स्टेटमेंट खिसकाएँ](../स्टेटमेंट-खिसकाएँ/): विभाजन के बाद हर accumulator की घोषणा को इसके अपने loop के बगल में ले जाएँ।
- [लूप](../लूप/): वह code smell जिसका Split Loop और Replace Loop with Pipeline मिलकर उपचार करते हैं।
- [चरण को विभाजित करें](../चरण-को-विभाजित-करें/): एक बड़े पैमाने पर वही विचार, एक function को क्रमिक चरणों में अलग करना।
- [वेरिएबल विभाजित करें](../वेरिएबल-विभाजित-करें/): एक loop को विभाजित करना अक्सर दो काम करने वाले एक variable को उजागर करता है।
- [समय से पहले ऑप्टिमाइज़ेशन](../समय-से-पहले-ऑप्टिमाइज़ेशन/): एक अतिरिक्त pass स्वीकार करने का कारण जब तक माप अन्यथा न कहे।
- [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/): एक बहु-उद्देश्यीय loop इसके सबसे सामान्य रूपों में से एक है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 8, “Moving Features”, Split Loop को कवर करता है, और अध्याय 3 code smells में Loops को सूचीबद्ध करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Split Loop”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/splitLoop.html>
- Martin Fowler, “Refactoring with Loops and Collection Pipelines”, martinfowler.com, 2015। loops को pipelines में बदलने के हल किए उदाहरण, एक विभाजन का सामान्य अनुवर्ती। <https://martinfowler.com/articles/refactoring-pipelines.html>
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007। पहले पाठकों के लिए कोड लिखने और वहाँ optimize करने पर चर्चा करता है जहाँ माप इंगित करता है।
- Steve McConnell, *Code Complete*, दूसरा संस्करण, Microsoft Press, 2004। अध्याय 16, “Controlling Loops”, सिफ़ारिश करता है कि हर loop एक function करे।
- Donald E. Knuth, “Structured Programming with go to Statements”, *ACM Computing Surveys* 6(4), 1974। premature optimization के बारे में अक्सर उद्धृत टिप्पणी का स्रोत। <https://doi.org/10.1145/356635.356640>
- Wikipedia, “Loop fission and fusion”। <https://en.wikipedia.org/wiki/Loop_fission_and_fusion>
