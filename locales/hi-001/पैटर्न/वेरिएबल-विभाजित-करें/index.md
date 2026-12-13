---
title: वेरिएबल विभाजित करें
slug: वेरिएबल-विभाजित-करें
category: refactorings
kind: refactoring
summary: जब एक variable अलग कारणों से कई बार assign होता है, तो हर उद्देश्य को अपना variable दें, ताकि हर variable एक बार assign हो और उसका नाम उसके द्वारा रखे गए मान के अनुसार हो।
aliases:
  - वेरिएबल विभाजित करें
  - अस्थायी वेरिएबल विभाजित करें
  - Split Variable
  - Split Temporary Variable
  - Remove Assignments to Parameters
tags:
  - refactoring
  - variables
  - naming
  - immutability
related:
  - वेरिएबल-का-नाम-बदलें
  - वेरिएबल-निकालें
  - टेम्प-को-क्वेरी-से-बदलें
  - परिवर्तनशील-डेटा
  - फ़ंक्शन-निकालें
  - लूप-विभाजित-करें
  - अपरिवर्तनीय-ऑब्जेक्ट
  - रहस्यमय-नाम
---
# वेरिएबल विभाजित करें

## सारांश

Split Variable एक local variable (या एक parameter) लेता है जो अलग उद्देश्यों के लिए एक से अधिक बार assign होता है और इसे कई variables से बदलता है, प्रति उद्देश्य एक, हर एक एक बार assign और उसके द्वारा रखे गए मान के अनुसार नामित। परिणाम आमतौर पर `const` घोषणाओं का एक set होता है जहाँ पहले एक अकेला `let` था। Martin Fowler की *Refactoring* के पहले संस्करण ने इसे Split Temporary Variable कहा और parameter मामले के लिए एक अलग प्रविष्टि, Remove Assignments to Parameters, थी। दूसरा संस्करण दोनों को Split Variable के अंतर्गत मिलाता है।

## प्रेरणा

एक variable का एक अर्थ होना चाहिए। जब वही नाम पंक्ति 10 पर एक दूरी, पंक्ति 20 पर एक कीमत, और पंक्ति 30 पर एक delivery अनुमान रखता है, तो हर पाठक को track करना पड़ता है कि जिस पंक्ति को वे देख रहे हैं उस पर कौन सा अर्थ वर्तमान है। नाम तीनों अर्थों में फ़िट नहीं हो सकता, इसलिए यह सामान्य हो जाता है: `temp`, `value`, `result`, `amount`। सामान्य नाम [रहस्यमय नाम](../रहस्यमय-नाम/) का एक लक्षण हैं, और पुन: उपयोग किए गए variables उनके मुख्य कारणों में से एक हैं।

पुन: उपयोग bugs भी बनाता है। अगर आप दो assignments के बीच एक पंक्ति डालते हैं, तो आपको जानना होगा कि उस बिंदु पर variable का कौन सा अर्थ है। अगर कोई दूसरे assignment को ले जाता है, तो नीचे सब कुछ चुपचाप अर्थ बदल देता है। TypeScript में, type सिस्टम पुन: उपयोग पकड़ता है जब अर्थों के अलग types होते हैं, लेकिन कई पुन: उपयोग किए गए variables पूरे समय संख्याएँ या strings रखते हैं, इसलिए compiler कोई मदद नहीं है। cents में एक shipping शुल्क और घंटों में एक अनुमान दोनों `number` हैं।

*Code Complete* में Steve McConnell की सलाह हर variable को केवल एक उद्देश्य के लिए उपयोग करना है, और Split Variable वह है जिससे आप वहाँ पहुँचते हैं जब कोड पहले से मौजूद हो। लक्ष्य state का compiler सिद्धांत में एक सटीक नाम है: [static single-assignment form](https://en.wikipedia.org/wiki/Static_single-assignment_form), जिसमें हर variable ठीक एक बार assign होता है। compilers कोड को उस रूप में बदलते हैं क्योंकि यह data प्रवाह को स्पष्ट बनाता है। मानव पाठकों को उसी कारण से लाभ होता है।

दोहराए assignment के दो प्रकार इस refactoring के लक्ष्य नहीं हैं:

- **loop variables**, जैसे `for (let i = 0; i < n; i++)` में index, हर iteration पर बदलते हैं लेकिन एक अर्थ रखते हैं।
- **संग्रह करने वाले variables** (accumulators), जैसे एक चलता योग `sum += line.amountCents` या बनाई जा रही एक string, भी एक अर्थ रखते हैं। Fowler उन्हें स्पष्ट रूप से अलग करते हैं: वे एक मान संचित करते हैं, इसलिए वे रहते हैं। अगर आप उन्हें नापसंद करते हैं, तो [लूप को पाइपलाइन से बदलें](../लूप-को-पाइपलाइन-से-बदलें/) उपकरण है, Split Variable नहीं।

parameters का अपना उल्लेख बनता है। एक parameter को फिर से assign करना (`code = code.trim().toUpperCase()`) का मतलब है कि नाम function के शीर्ष पर caller के मान को और नीचे किसी और चीज़ को संदर्भित करता है। पाठक जो signature को सरसरी नज़र से देखते हैं और फिर नीचे कूदते हैं मूल मान लेंगे। ESLint का `no-param-reassign` नियम इसे मना करने के लिए मौजूद है। JavaScript में, एक parameter को फिर से assign करना कभी caller के variable को प्रभावित नहीं करता, इसलिए चिंता करने के लिए कोई छिपा output नहीं है, केवल खोई स्पष्टता।

Split Variable अक्सर एक सक्षमकर्ता भी है। दो उद्देश्यों के लिए दो स्थानों पर assign किया गया एक variable [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) को रोकता है, क्योंकि टुकड़ा ऐसा दिखता है जैसे इसका एक output है जिसकी caller को ज़रूरत है। इसे विभाजित करना अक्सर प्रकट करता है कि हर टुकड़े का एक साफ़ output है। और एक बार हर variable एक बार assign होता है, [टेम्प को क्वेरी से बदलें](../टेम्प-को-क्वेरी-से-बदलें/) इसे एक function में बदल सकता है।

## प्रक्रिया

1. **एक से अधिक बार assign किया गया एक variable खोजें जो एक loop variable या एक accumulator नहीं है।**
2. **घोषणा और पहले assignment पर नाम बदलें।** एक नाम चुनें जो पहले उद्देश्य का वर्णन करता है। अगर घोषणा और पहला assignment अलग हैं, तो उन्हें मिलाएँ।
3. **अगर संभव हो तो नए variable को `const` के साथ घोषित करें।** अगर compiler `const` स्वीकार करता है, तो आप जानते हैं कि पहले उद्देश्य का केवल एक assignment है।
4. **पहले और दूसरे assignment के बीच सभी संदर्भों को नए नाम का उपयोग करने के लिए update करें।** दूसरे assignment पर रुकें।
5. **परीक्षण चलाएँ।**
6. **अगले assignment के लिए दोहराएँ।** दूसरे assignment को अपने वर्णनात्मक नाम के साथ एक घोषणा में बदलें, और उसके बाद आने वाले संदर्भों को update करें। तब तक जारी रखें जब तक हर उद्देश्य का अपना variable न हो।

parameters के लिए, पहला “assignment” call है, इसलिए चरण 2 पुनः assignment के बिंदु पर एक नया local प्रस्तुत करता है (`const normalizedCode = code.trim().toUpperCase()`) और हर बाद के संदर्भ को update करता है।

आपके editor का rename command मदद करता है, लेकिन सावधान रहें: एक rename tool symbol की हर घटना बदलता है, जो ठीक वह है जो आप यहाँ नहीं चाहते। हाथ से नाम बदलें, या पहले नई घोषणा प्रस्तुत करें और compiler को संदर्भों की ओर इशारा करने दें।

## उदाहरण

एक delivery सर्विस एक parcel के लिए एक कीमत और एक अनुमानित delivery समय quote करती है। function कई releases में बढ़ा:

```typescript
interface QuoteRequest {
  weightKg: number;
  distanceKm: number;
  express: boolean;
  promoCode?: string;
}

interface Quote {
  priceCents: number;
  estimatedHours: number;
  appliedPromo?: string;
}

const PROMOS: Record<string, number> = { SPRING10: 0.1, LOYAL5: 0.05 };

export function quoteDelivery(request: QuoteRequest, promoCode = request.promoCode): Quote {
  let value = Math.ceil(request.weightKg) * 150;
  value = value + Math.round(request.distanceKm * 12);
  if (request.express) value = Math.round(value * 1.5);

  if (promoCode) promoCode = promoCode.trim().toUpperCase();
  const discount = promoCode ? PROMOS[promoCode] ?? 0 : 0;
  const priceCents = Math.round(value * (1 - discount));

  value = request.distanceKm / (request.express ? 60 : 35);
  value = Math.ceil(value + (request.express ? 2 : 12));

  return {
    priceCents,
    estimatedHours: value,
    appliedPromo: discount > 0 ? promoCode : undefined,
  };
}
```

`value` दो अलग अर्थों के साथ पाँच बार assign होता है: बिना छूट की कीमत और delivery समय। कीमत के भीतर, पहले तीन assignments loop अर्थ में एक accumulator नहीं हैं; वे तीन अलग मात्राएँ हैं (वज़न शुल्क, आधार शुल्क, सेवा-स्तर शुल्क)। `promoCode` एक normalized रूप में फिर से assign किया गया एक parameter है।

**चरण 1: कीमत गणना को विभाजित करें।** पहले assignment का नाम बदलें और इसे `const` बनाएँ, फिर हर बाद के assignment को अपना नाम दें।

```typescript
const weightChargeCents = Math.ceil(request.weightKg) * 150;
const baseChargeCents = weightChargeCents + Math.round(request.distanceKm * 12);
const serviceChargeCents = request.express ? Math.round(baseChargeCents * 1.5) : baseChargeCents;
```

variable को फिर से assign करने वाला `if` एक conditional expression बन गया, जो तीसरे नाम को `const` होने देता है।

**चरण 2: delivery अनुमान को विभाजित करें।** चौथा assignment पूरी तरह से एक नया अर्थ शुरू करता है, इसलिए इसे एक नई घोषणा मिलती है।

**चरण 3: parameter को फिर से assign करना बंद करें।** `normalizedPromo` प्रस्तुत करें और नीचे हर जगह इसका उपयोग करें।

```typescript
export function quoteDelivery(request: QuoteRequest, promoCode = request.promoCode): Quote {
  const weightChargeCents = Math.ceil(request.weightKg) * 150;
  const baseChargeCents = weightChargeCents + Math.round(request.distanceKm * 12);
  const serviceChargeCents = request.express ? Math.round(baseChargeCents * 1.5) : baseChargeCents;

  const normalizedPromo = promoCode?.trim().toUpperCase();
  const discount = normalizedPromo ? PROMOS[normalizedPromo] ?? 0 : 0;
  const priceCents = Math.round(serviceChargeCents * (1 - discount));

  const travelHours = request.distanceKm / (request.express ? 60 : 35);
  const handlingHours = request.express ? 2 : 12;
  const estimatedHours = Math.ceil(travelHours + handlingHours);

  return {
    priceCents,
    estimatedHours,
    appliedPromo: discount > 0 ? normalizedPromo : undefined,
  };
}

// Usage
const quote = quoteDelivery({ weightKg: 3.2, distanceKm: 140, express: true, promoCode: " spring10 " });
console.log(quote); // { priceCents: 3078, estimatedHours: 5, appliedPromo: "SPRING10" }
```

हर variable अब `const` है, और हर नाम कहता है कि यह क्या रखता है। विभाजन ने कुछ ऐसा उजागर किया जो पुराने संस्करण ने छिपाया: `handlingHours` एक expression के अंदर दबी एक अनाम magic संख्या थी, और अब इसका एक नाम है जिसे एक product manager पहचानेगा। function भी स्वाभाविक रूप से दो स्वतंत्र हिस्सों, कीमत और समय, में टूट जाता है, जो केवल request साझा करते हैं। यह [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) के लिए तैयारी है: `quotePrice(request, promoCode)` और `estimateHours(request)` हर एक बिना साझा state के निकलते हैं, और हर एक का अपने आप परीक्षण किया जा सकता है। विभाजन के बिना, किसी भी आधे को निकालने का मतलब `value` को अंदर और बाहर पास करना होता।

`noUncheckedIndexedAccess` compiler option भी `PROMOS[normalizedPromo]` को संभवतः `undefined` के रूप में चिह्नित करेगा, जिसे `?? 0` पहले से संभालता है।

## कब उपयोग करें

- **जब एक वेरिएबल एक से अधिक बार असाइन होता है और असाइनमेंट अलग चीज़ों का मतलब रखते हैं।** पहचान का संकेत टेम्प, वैल्यू, रिज़ल्ट, या डेटा जैसा एक सामान्य नाम है।
- **जब आप एक वेरिएबल के लिए एक अच्छा नाम नहीं खोज पाते।** यह इसलिए हो सकता है क्योंकि यह दो चीज़ें रखता है। इसे विभाजित करें, और हर आधे का एक स्पष्ट नाम होगा।
- **जब एक फ़ंक्शन अपने किसी पैरामीटर को फिर से असाइन करता है।** रूपांतरित मान के लिए एक नया लोकल प्रस्तुत करें ताकि पैरामीटर नाम हमेशा वही मतलब रखे जो कॉलर ने पास किया।
- **जब एक लेट एक कॉन्स्ट हो सकता था अगर इसका पुन: उपयोग न होता।** ईएसलिंट का प्रेफ़र-कॉन्स्ट नियम उन वेरिएबल्स को रिपोर्ट करता है जो कभी फिर से असाइन नहीं होते; विभाजन कई और वेरिएबल्स को उस श्रेणी में बदलता है।
- **एक्सट्रैक्ट फ़ंक्शन या रिप्लेस टेम्प विद क्वेरी से पहले।** दोनों एकल-असाइनमेंट वेरिएबल्स के साथ सबसे अच्छा काम करते हैं।
- **स्प्लिट लूप के बाद।** एक लूप को विभाजित करना अक्सर एक अस्थायी को प्रकट करता है जिसने मूल बॉडी के अंदर दो काम किए।

## कब उपयोग न करें

- **जब variable एक loop counter या एक accumulator है।** `total += price` और `i++` एक अर्थ रखते हैं। उन्हें विभाजित करने का कोई अर्थ नहीं है; अगर mutation आपको परेशान करता है तो loop को एक pipeline से बदलें।
- **जब दोहराए assignments एक मान को परिष्कृत करते हैं।** चरणों में input parse करना (`let input = raw.trim(); input = input.toLowerCase();`) तर्कसंगत रूप से पूरे समय एक मान रखता है। विभाजन अभी भी अक्सर स्पष्ट है, लेकिन अगर चरण तुच्छ हैं और variable का एक अच्छा नाम है, तो expressions की एक श्रृंखला या एक अकेला अच्छे नाम वाला `const` तीन मध्यवर्ती नामों से बेहतर हो सकता है।
- **जब प्रदर्शन वास्तव में एक buffer के पुन: उपयोग पर निर्भर करता है।** numeric कोड जो allocation से बचने के लिए iterations के पार एक पूर्व-आवंटित typed array या scratch object का पुन: उपयोग करता है ऐसा जानबूझकर कर रहा है। पुन: उपयोग रखें, buffer का नाम इसकी भूमिका के अनुसार रखें, और एक टिप्पणी छोड़ें।
- **जब variable एक state machine में state है।** एक `status` जो `"pending"` से `"shipped"` से `"delivered"` तक जाता है का बदलते मानों के साथ एक अर्थ (वर्तमान status) है। यह पुन: उपयोग नहीं है।
- **जब variable एक local के बजाय एक field है।** एक field को विभाजित करना एक object और इसके callers का आकार बदलता है। यह एक बड़ा बदलाव है; [फ़ील्ड का नाम बदलें](../फ़ील्ड-का-नाम-बदलें/) और संबंधित data refactorings देखें, और इसे अपना निर्णय मानें।

## संबंधित पैटर्न

- [वेरिएबल का नाम बदलें](../वेरिएबल-का-नाम-बदलें/): एक विभाजन के बाद, हर नए variable को आपके पहले अनुमान से बेहतर नाम की ज़रूरत हो सकती है।
- [वेरिएबल निकालें](../वेरिएबल-निकालें/): एक नए variable के साथ एक expression को नाम देता है; Split Variable एक पुन: उपयोग किए गए variable को अलग नाम देता है।
- [टेम्प को क्वेरी से बदलें](../टेम्प-को-क्वेरी-से-बदलें/): एक बार एक variable ठीक एक बार assign होता है, यह एक function बन सकता है।
- [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/): पुन: उपयोग किए गए locals उस परिवर्तनशीलता का सबसे छोटा रूप हैं जिसके बारे में यह smell चेतावनी देती है।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): विभाजित variables उन झूठे outputs को हटाते हैं जो extraction को रोकते हैं।
- [लूप विभाजित करें](../लूप-विभाजित-करें/): loop-स्तरीय समकक्ष, हर अर्थ को अपना variable देने के बजाय हर काम को अपना loop देना।
- [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/): object state पर लागू वही एकल-assignment विचार।
- [रहस्यमय नाम](../रहस्यमय-नाम/): सामान्य नाम अक्सर एक ऐसे variable का संकेत देते हैं जो एक से अधिक चीज़ रखता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 9, “Organizing Data”, Split Variable को कवर करता है और इसके पूर्व नामों को नोट करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Split Variable”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/splitVariable.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। Split Temporary Variable और Remove Assignments to Parameters शामिल हैं।
- Steve McConnell, *Code Complete*, दूसरा संस्करण, Microsoft Press, 2004। अध्याय 10, “General Issues in Using Variables”, हर variable को केवल एक उद्देश्य के लिए उपयोग करने की सिफ़ारिश करता है।
- Kent Beck, *Tidy First? A Personal Exercise in Empirical Software Design*, O'Reilly Media, 2023। “Explaining Variables” tidying मध्यवर्ती मानों को अपने नाम देती है।
- ESLint दस्तावेज़ीकरण, “no-param-reassign” नियम। <https://eslint.org/docs/latest/rules/no-param-reassign>
- ESLint दस्तावेज़ीकरण, “prefer-const” नियम। <https://eslint.org/docs/latest/rules/prefer-const>
- Wikipedia, “Static single-assignment form”। <https://en.wikipedia.org/wiki/Static_single-assignment_form>
