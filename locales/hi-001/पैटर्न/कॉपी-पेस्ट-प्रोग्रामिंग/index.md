---
title: कॉपी-पेस्ट प्रोग्रामिंग
slug: कॉपी-पेस्ट-प्रोग्रामिंग
category: anti-patterns
kind: anti-pattern
summary: "कोड को साझा करने के बजाय दोहराकर पुन: उपयोग किया जाता है, इसलिए हर प्रति को अलग से खोजना और ठीक करना होता है और प्रतियाँ चुपचाप अलग होती जाती हैं।"
aliases:
  - कॉपी-एंड-पेस्ट प्रोग्रामिंग
  - कट-एंड-पेस्ट प्रोग्रामिंग
  - क्लिपबोर्ड कोडिंग
  - सॉफ़्टवेयर क्लोनिंग
  - Copy-and-Paste Programming
  - Cut-and-Paste Programming
  - Clipboard Coding
  - Software Cloning
tags:
  - duplication
  - maintainability
  - code-quality
  - refactoring
  - reuse
related:
  - डुप्लिकेट-कोड
  - खुद-को-न-दोहराएँ
  - तीन-का-नियम
  - फ़ंक्शन-निकालें
  - फ़ंक्शन-को-पैरामीटराइज़-करें
  - शॉटगन-सर्जरी
  - कार्गो-कल्ट-प्रोग्रामिंग
  - मेथड-ऊपर-ले-जाएँ
---
# कॉपी-पेस्ट प्रोग्रामिंग

## सारांश

copy-and-paste programming दोहराव द्वारा पुन: उपयोग है: एक developer को ऐसा व्यवहार चाहिए जो पहले से कहीं मौजूद है, block की नक़ल करता है, और फ़िट करने के लिए प्रति संपादित करता है। यह दूसरी feature ship करने का सबसे तेज़ तरीका और दसवीं को बनाए रखने का सबसे धीमा तरीका है। हर प्रति उसी ज्ञान का एक स्वतंत्र fork बन जाती है, इसलिए एक जगह ठीक किया bug दूसरों में बचा रहता है, और छोटे संपादन प्रतियों को तब तक बहाते हैं जब तक कोई नहीं बता सकता कि कौन से अंतर इरादतन हैं।

## अन्य नाम

Brown, Malveau, McCormick, और Mowbray इसे *AntiPatterns* (1998) में Cut-and-Paste Programming के रूप में वर्णित करते हैं। शोधकर्ता परिणामों को [code clones](https://en.wikipedia.org/wiki/Duplicate_code) या “सॉफ़्टवेयर क्लोन” (software clones) कहते हैं, और अभ्यास को “क्लोनिंग”। क्लिपबोर्ड कोडिंग (clipboard coding) एक सामान्य अनौपचारिक नाम है।

## लक्षण

- **एक ही bug, कई बार reported।** एक rounding त्रुटि checkout में ठीक होती है, फिर mobile app से फिर से reported होती है, फिर invoices से। हर report अलग कोड में पहुँचती है।
- **छोटे अंतरों वाले लगभग-समान blocks।** दो functions पंक्ति दर पंक्ति मेल खाते हैं सिवाय एक constant, एक field नाम, या एक अतिरिक्त शर्त के। किसी को याद नहीं कि क्या अंतर जानबूझकर है।
- **सुधार जिन्हें एक खोज चाहिए।** एक बदलाव हर जगह खोजने के लिए एक string या एक टिप्पणी के लिए grep करने से शुरू होता है जहाँ यह रहता है। यह दोहराव के कारण [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) smell है।
- **नक़ल की गई टिप्पणियाँ और typos।** एक ही ग़लत वर्तनी वाला variable या पुराना TODO कई files में दिखता है, clipboard का एक फिंगरप्रिंट।
- **समतल कार्यक्षमता के साथ बढ़ती पंक्ति गिनती।** codebase features सूची से तेज़ बढ़ता है।
- **clone detectors जगमगाते हैं।** PMD के Copy/Paste Detector (CPD) या jscpd जैसे उपकरण बड़े दोहराए क्षेत्रों की रिपोर्ट करते हैं, अक्सर अलग टीमों के स्वामित्व वाले modules में।
- **channels के बीच अलग व्यवहार।** web store और mobile app एक ही cart के लिए अलग shipping शुल्क की गणना करते हैं, क्योंकि हर एक के पास नियम की अपनी प्रति है।

## कारण

- **यह वास्तव में तेज़ है।** काम करने वाले कोड की नक़ल में सेकंड लगते हैं और थोड़ा तत्काल जोखिम होता है। लागत बाद में आती है, और आमतौर पर किसी और पर पड़ती है।
- **साझा कोड छूने का डर।** अगर मूल अपरीक्षित है, अन्य टीमों द्वारा उपयोग किया जाता है, या किसी और के स्वामित्व में है, तो इसकी नक़ल करना एक समीक्षा, एक समन्वय बैठक, और दूसरी feature तोड़ने के जोखिम से बचाता है।
- **आउटपुट में मापी उत्पादकता।** मेट्रिक्स जो लिखी पंक्तियों या बंद tickets को पुरस्कृत करते हैं दोहराव को उत्पादक दिखाते हैं।
- **लापता अमूर्तन।** जब टीम ने अवधारणा का नाम नहीं रखा (एक “shipping नीति”, एक “retry नीति”), तो साझा कोड रखने की कोई स्पष्ट जगह नहीं, इसलिए हर feature अपना उगाती है।
- **संगठनात्मक सीमाएँ।** अलग repositories में दो टीमें आसानी से एक function साझा नहीं कर सकतीं, इसलिए हर एक अपना लिखती है। समय के साथ, Conway's law clones के रूप में दिखता है।
- **उदाहरण और templates।** starter projects, दस्तावेज़ीकरण snippets, और उत्पन्न कोड नक़ल किए जाने के लिए डिज़ाइन किए गए हैं। परेशानी तब शुरू होती है जब प्रतियाँ फिर हाथ से संपादित और बनाए रखी जाती हैं।

## परिणाम

- **bug सुधार आंशिक हैं।** सुधार उन प्रतियों तक पहुँचता है जिनके बारे में developer जानता था। clone शोध, जैसे Juergens और सहयोगियों का अध्ययन “Do Code Clones Matter?”, ने पाया कि clones में असंगत बदलाव दोषों का एक वास्तविक स्रोत हैं।
- **ज्ञान बहता है।** हर प्रति एक ही व्यावसायिक नियम को encode करती है, इसलिए नियम के अब कई संस्करण हैं। [खुद को न दोहराएँ](../खुद-को-न-दोहराएँ/) सिद्धांत ठीक इसीलिए मौजूद है ताकि ज्ञान के हर टुकड़े को एक आधिकारिक घर मिले।
- **बदलाव लागत गुणा होती है।** एक नया tax नियम, एक नया field, या एक नया त्रुटि code N बार लागू, N बार परीक्षित, और N बार समीक्षित होना चाहिए।
- **पढ़ने की लागत गुणा होती है।** पाठकों को वास्तव में क्या अलग है यह खोजने के लिए आँख से समान blocks का diff करना होता है।
- **सुरक्षा जोखिम।** एक कमज़ोर snippet (असुरक्षित SQL concatenation, कमज़ोर इनपुट जाँचें) हर उस जगह फैलता है जहाँ इसे paste किया गया, और एक प्रति का patch बाक़ी को उजागर छोड़ता है।
- **फुलाव डिज़ाइन छिपाता है।** जब एक ही चरण हर जगह दिखते हैं, तो सिस्टम की वास्तविक संरचना दोहराव के नीचे दब जाती है।

## उदाहरण

एक online store में तीन जगहें हैं जो एक order के लिए shipping की गणना करती हैं: web checkout, mobile app द्वारा उपयोग किया सार्वजनिक API, और रात्रिकालीन invoice job। तीनों एक ही paste किए block के रूप में शुरू हुए।

```typescript
interface CartLine { sku: string; quantity: number; unitPriceCents: number; weightGrams: number }
interface Address { country: string; region: string }

// web/checkout.ts
export function checkoutShippingCents(lines: CartLine[], to: Address): number {
  const subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
  if (subtotal >= 5_000) return 0; // free shipping over $50
  const grams = lines.reduce((s, l) => s + l.quantity * l.weightGrams, 0);
  const base = to.country === "US" ? 599 : 1_499;
  const perKg = to.country === "US" ? 120 : 450;
  return base + Math.ceil(grams / 1_000) * perKg;
}

// api/quotes.ts (copied, then "fixed" for Alaska and Hawaii)
export function quoteShipping(lines: CartLine[], to: Address): number {
  const subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
  if (subtotal >= 5_000) return 0;
  const grams = lines.reduce((s, l) => s + l.quantity * l.weightGrams, 0);
  const remote = to.country === "US" && (to.region === "AK" || to.region === "HI");
  const base = to.country === "US" ? (remote ? 1_299 : 599) : 1_499;
  const perKg = to.country === "US" ? 120 : 450;
  return base + Math.ceil(grams / 1_000) * perKg;
}

// jobs/invoices.ts (copied from an older version, then edited)
export function invoiceShipping(lines: CartLine[], to: Address): number {
  const subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
  if (subtotal > 5_000) return 0; // note: > not >=
  const grams = lines.reduce((s, l) => s + l.quantity * l.weightGrams, 0);
  const base = to.country === "US" ? 599 : 1_499;
  const perKg = to.country === "US" ? 120 : 450;
  return base + Math.floor(grams / 1_000) * perKg; // floor, not ceil
}
```

अब तीन shipping नीतियाँ हैं। Hawaii में एक ग्राहक app में एक कीमत देखता है और web checkout पर दूसरी। ठीक $50.00 का एक order website पर मुफ़्त ship होता है और एक शुल्क के साथ invoice होता है। invoice job वज़न को नीचे round करता है। इनमें से किसी ने कुछ तय नहीं किया: हर अंतर इसका एक संयोग है कि कब एक प्रति बनाई गई और किसने इसे संपादित किया। जब marketing मुफ़्त-shipping सीमा को $75 तक बढ़ाता है, तो किसी को सभी तीन files के बारे में पता होना चाहिए, और कोड में कुछ भी उन्हें नहीं बताता।

## रीफ़ैक्टर किया गया समाधान

ज्ञान को एक घर दें और हर caller को इसका उपयोग करवाएँ। Fowler का [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) साझा तर्क को बाहर खींचता है; [फ़ंक्शन को पैरामीटराइज़ करें](../फ़ंक्शन-को-पैरामीटराइज़-करें/) आकस्मिक अंतरों को स्पष्ट इनपुट में बदलता है; जब duplicates सहोदर classes में रहते हैं, [मेथड ऊपर ले जाएँ](../मेथड-ऊपर-ले-जाएँ/) उन्हें सामान्य parent में ले जाता है। merge करने से पहले, हर अंतर के लिए तय करें कि क्या यह इरादतन है (इसे data के रूप में रखें) या एक bug (इसे हटाएँ)।

```typescript
// shipping/policy.ts: the one place shipping rules live.
export interface ShippingRates {
  freeShippingThresholdCents: number;
  zones: Array<{ matches: (to: Address) => boolean; baseCents: number; perKgCents: number }>;
}

export const defaultRates: ShippingRates = {
  freeShippingThresholdCents: 7_500,
  zones: [
    { matches: (a) => a.country === "US" && ["AK", "HI"].includes(a.region), baseCents: 1_299, perKgCents: 120 },
    { matches: (a) => a.country === "US", baseCents: 599, perKgCents: 120 },
    { matches: () => true, baseCents: 1_499, perKgCents: 450 },
  ],
};

export function shippingCents(lines: CartLine[], to: Address, rates: ShippingRates = defaultRates): number {
  const subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
  if (subtotal >= rates.freeShippingThresholdCents) return 0;

  const zone = rates.zones.find((z) => z.matches(to));
  if (!zone) throw new Error(`No shipping zone for ${to.country}-${to.region}`);

  const grams = lines.reduce((s, l) => s + l.quantity * l.weightGrams, 0);
  return zone.baseCents + Math.ceil(grams / 1_000) * zone.perKgCents;
}

// Callers: web checkout, API quotes, and invoices all delegate.
const cart: CartLine[] = [{ sku: "KETTLE-2L", quantity: 1, unitPriceCents: 4_200, weightGrams: 1_350 }];
console.log(shippingCents(cart, { country: "US", region: "HI" })); // 1_299 + 2 * 120 = 1_539
console.log(shippingCents(cart, { country: "US", region: "OR" })); // 599 + 2 * 120 = 839
```

अब एक सीमा बदलाव एक संपादन है, Hawaii नियम हर channel में लागू होता है, और परीक्षणों का एक अकेला समूह नीति को स्थिर करता है। remote-zone अंतर जो वास्तविक था data बन गया; `>` बनाम `>=` और floor बनाम ceiling अंतर, जो bugs थे, ग़ायब हो गए।

एक वास्तविक codebase के लिए एक व्यावहारिक क्रम:

1. **clones खोजें।** एक clone detector चलाएँ, फिर पढ़कर पुष्टि करें। clones को उनके द्वारा encode किए ज्ञान से समूहित करें, केवल पाठ्य समानता से नहीं।
2. **वर्तमान व्यवहार को स्थिर करें** हर प्रति के लिए परीक्षणों के साथ, विषम मामलों सहित, ताकि आप देखें जब समेकन एक परिणाम बदलता है।
3. **हर अंतर को वर्गीकृत करें** इरादतन या आकस्मिक के रूप में, और जब आप नहीं बता सकते तो domain स्वामी से पूछें।
4. **एक समय में एक caller निकालें और migrate करें**, पुराने function को एक पतले delegate के रूप में छोड़ते हुए जब तक सभी callers न चले जाएँ।
5. **एक रक्षक जोड़ें।** निरंतर एकीकरण में clone detection, एक समझदार सीमा के साथ, नई प्रतियों को जमा होने से रोकता है।

दूसरी दिशा में भी सावधान रहें। Sandi Metz का निबंध “The Wrong Abstraction” तर्क देता है कि दोहराव एक ऐसे अमूर्तन से कहीं सस्ता है जो फ़िट नहीं होता: अगर merge करना आपको हर caller के लिए flags और विशेष मामले जोड़ने पर मजबूर करता है, तो प्रतियाँ वास्तव में एक ही ज्ञान नहीं थीं। [तीन का नियम](../तीन-का-नियम/) एक उपयोगी डिफ़ॉल्ट है: एक दूसरी प्रति सहन करें, तीसरी पर समेकित करें।

## कब उपयोग करें

जानबूझकर दोहराव कभी-कभी बेहतर चुनाव है:

- **कोड की दो प्रतियाँ जो केवल एक जैसी दिखती हैं।** अगर तर्क अलग व्यावसायिक नियमों की सेवा करता है जो आज मेल खाते हैं और अलग कारणों से बदलेंगे, तो उन्हें अलग रखना असंबंधित चिंताओं को जोड़ने से बचाता है।
- **सेवा या टीम सीमाओं के पार।** स्वतंत्र रूप से डिप्लॉय की गई सेवाओं के बीच एक लाइब्रेरी साझा करना रिलीज़ कपलिंग बनाता है। दोहराए कोड की एक छोटी मात्रा, जैसे एक मैपिंग फ़ंक्शन, अक्सर एक साझा निर्भरता से सस्ती है।
- **परीक्षण।** परीक्षण कोड पुन: उपयोग पर पठनीयता को प्राथमिकता देता है। व्यवस्था चरणों में कुछ दोहराव हर परीक्षण को अपने आप में समझने योग्य रखता है, हालाँकि जब सेटअप लंबा हो तो एक [टेस्ट डेटा बिल्डर](../टेस्ट-डेटा-बिल्डर/) मदद करता है।
- **तीसरी घटना से पहले।** तीन के नियम का पालन करते हुए, जब आप सीखते हैं कि वास्तव में क्या बदलता है तब एक दूसरी प्रति उचित है, जब तक आप इस पर फिर से विचार करने की योजना बनाते हैं।
- **प्रोटोटाइप और स्पाइक** जो फेंक दिए जाएँगे।

## कब उपयोग न करें

- **जब प्रतियाँ एक व्यावसायिक नियम encode करती हैं।** कीमतें, tax, अनुमतियाँ, और सत्यापन का सत्य का एक स्रोत होना चाहिए, वरना channels असहमत होंगे।
- **जब कोड सुरक्षा-संवेदनशील है।** authentication जाँचें, इनपुट sanitization, और cryptographic कोड को हर जगह एक साथ patch करना होगा, जिसे दोहराव असंभावित बनाता है।
- **जब आप पहले से प्रतियों को एक साथ संपादित कर रहे हैं।** अगर एक प्रति में हर बदलाव के बाद दूसरों में वही बदलाव होता है, तो दोहराव आपको अभी खर्च करवा रहा है।
- **जब प्रतियाँ बहने लगी हैं।** अस्पष्ट अंतर गुप्त bugs हैं; तब समेकित करें जब किसी को अभी भी मूल इरादा याद है।
- **जब आप ऐसे कोड की नक़ल कर रहे हैं जिसे आप नहीं समझते।** वह दोहराव के साथ-साथ [कार्गो कल्ट प्रोग्रामिंग](../कार्गो-कल्ट-प्रोग्रामिंग/) भी है, और प्रति अपने रहस्य साथ ले जाएगी।

## संबंधित पैटर्न

- [डुप्लिकेट कोड](../डुप्लिकेट-कोड/): वह code smell जो copy-and-paste programming उत्पन्न करता है; smell कोड का वर्णन करता है, anti-pattern उस आदत का वर्णन करता है जिसने इसे बनाया।
- [खुद को न दोहराएँ](../खुद-को-न-दोहराएँ/): उल्लंघन किया जा रहा सिद्धांत, जो ज्ञान के एकल स्रोतों के बारे में है, समान वर्णों के बारे में नहीं।
- [तीन का नियम](../तीन-का-नियम/): समय से पहले समेकन के विरुद्ध एक रक्षक, तय करते हुए कि दोहराव ने कब एक अमूर्तन अर्जित किया।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) और [फ़ंक्शन को पैरामीटराइज़ करें](../फ़ंक्शन-को-पैरामीटराइज़-करें/): प्रतियाँ merge करने के मुख्य refactorings।
- [मेथड ऊपर ले जाएँ](../मेथड-ऊपर-ले-जाएँ/): सहोदर subclasses में रहने वाले duplicates को समेकित करता है।
- [शॉटगन सर्जरी](../शॉटगन-सर्जरी/): बिखरी प्रतियों का बदलाव-समय लक्षण।
- [कार्गो कल्ट प्रोग्रामिंग](../कार्गो-कल्ट-प्रोग्रामिंग/): बिना समझे नक़ल करना; अक्सर copy-and-paste के साथ यात्रा करता है।

## संदर्भ और आगे पढ़ने के लिए

- William J. Brown, Raphael C. Malveau, Hays W. “Skip” McCormick III, और Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998। विकास anti-patterns में Cut-and-Paste Programming शामिल है।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Duplicated Code सूची में पहला smell है, उसे संबोधित करने वाले refactorings के साथ। <https://refactoring.com/>
- Andrew Hunt और David Thomas, *The Pragmatic Programmer: From Journeyman to Master*, Addison-Wesley, 1999; 20वाँ वर्षगाँठ संस्करण, 2019। DRY सिद्धांत का मूल।
- Sandi Metz, “The Wrong Abstraction”, 2016। <https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction>
- Chanchal K. Roy, James R. Cordy, और Rainer Koschke, “Comparison and Evaluation of Code Clone Detection Techniques and Tools: A Qualitative Approach”, *Science of Computer Programming* 74(7), 2009।
- Elmar Juergens, Florian Deissenboeck, Benjamin Hummel, और Stefan Wagner, “Do Code Clones Matter?”, *Proceedings of the 31st International Conference on Software Engineering (ICSE)*, IEEE, 2009।
- Cory J. Kapser और Michael W. Godfrey, “'Cloning Considered Harmful' Considered Harmful: Patterns of Cloning in Software”, *Empirical Software Engineering* 13(6), 2008। तर्क देता है कि कुछ cloning एक उचित engineering चुनाव है।
- Wikipedia, “Copy-and-paste programming”। <https://en.wikipedia.org/wiki/Copy-and-paste_programming>
- Wikipedia, “Duplicate code”। <https://en.wikipedia.org/wiki/Duplicate_code>
