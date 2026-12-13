---
title: शॉटगन सर्जरी
slug: शॉटगन-सर्जरी
category: code-smells
kind: code-smell
summary: एक तार्किक बदलाव कई modules में बिखरे कई छोटे संपादनों के लिए मजबूर करता है, इसलिए एक छूटा संपादन एक bug बन जाता है।
aliases:
  - शॉटगन सर्जरी
  - बिखरा हुआ बदलाव
  - Shotgun Surgery
tags:
  - refactoring
  - coupling
  - cohesion
  - maintainability
related:
  - डाइवर्जेंट-चेंज
  - दोहराए-गए-स्विच
  - डुप्लिकेट-कोड
  - सामान्य-क्लोज़र-सिद्धांत
  - हाई-कोहेज़न
  - फ़ंक्शन-स्थानांतरित-करें
  - फ़ंक्शन-को-क्लास-में-मिलाएँ
  - क्लास-इनलाइन-करें
---
# शॉटगन सर्जरी

## सारांश

Shotgun Surgery वह smell है जिसे आप तब देखते हैं जब आवश्यकताओं में एक छोटा बदलाव आपको कई अलग modules में कई छोटे संपादन करने के लिए मजबूर करता है। एक अकेले निर्णय के पीछे का ज्ञान codebase में छिड़का गया है, इसलिए उस निर्णय को बदलने का मतलब हर टुकड़े को खोजना है। यह [डाइवर्जेंट चेंज](../डाइवर्जेंट-चेंज/) की दर्पण छवि है: वहाँ, एक module कई कारणों से बदलता है; यहाँ, एक कारण कई modules बदलता है। इलाज बिखरे ज्ञान को एक स्थान पर इकट्ठा करना है।

## लक्षण

- एक ticket जो एक-पंक्ति बदलाव जैसा लगता है (“एक same-day shipping विकल्प जोड़ें”, “मुफ़्त-shipping सीमा बढ़ाएँ”) एक pull request उत्पन्न करता है जो पाँच directories में आठ files छूता है।
- आप कुछ बदलावों के लिए एक मानसिक या लिखित checklist रखते हैं: “जब आप एक payment method जोड़ें, तो enum, validator, receipt template, refund handler, और admin filter update करना याद रखें।”
- bugs दिखते हैं क्योंकि एक स्थान भूल गया। नया विकल्प checkout पर काम करता है लेकिन packing slip पर एक ख़ाली label दिखाता है, या email अभी भी पुरानी सीमा बताता है।
- वही literal, नियम, या मामलों की सूची कई modules में दिखती है, हर एक रूप में थोड़ा अलग: एक स्थान पर एक संख्या, दूसरे में एक string, तीसरे में एक conditional।
- एक business शब्द के लिए कोड खोजना परतों में फैले दर्जनों hits लौटाता है, और उनमें से कोई भी स्पष्ट रूप से स्वामी नहीं है।
- version control विश्लेषण मज़बूत बदलाव coupling दिखाता है: कुछ files लगभग हमेशा एक साथ बदलती हैं, हालाँकि वे दूर रहती हैं और कोड में कुछ भी नहीं कहता कि वे संबंधित हैं।

## यह नुकसानदेह क्यों है

Shotgun Surgery भेष में एक [coupling](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) समस्या है। शामिल modules की एक दूसरे पर कोई compile-time निर्भरता नहीं हो सकती, फिर भी वे साझा ज्ञान के ज़रिए coupled हैं: हर एक उसी निर्णय का भाग encode करता है। वह छिपा coupling एक स्पष्ट निर्भरता से बदतर है, क्योंकि कोई tool आपको इसके बारे में नहीं बताएगा।

- **छूटे संपादन bugs बन जाते हैं।** जब एक बदलाव को N स्थानों पर संपादन चाहिए और कुछ भी संगति लागू नहीं करता, तो किसी के एक छोड़ने की संभावना N के साथ और कोड की आयु के साथ बढ़ती है। परिणामी bug आमतौर पर असंगति है: cart और invoice असहमत हैं।
- **बदलाव धीमे और डरावने हैं।** हर बदलाव एक पुरातत्व चरण से शुरू होता है: हर टुकड़ा खोजें। अनुभवी developers यह ज्ञान अपने दिमाग़ में रखते हैं, जो उन्हें एक अड़चन बनाता है और onboarding को धीमा बनाता है।
- **समीक्षाएँ चूक नहीं पकड़ सकतीं।** एक समीक्षक आपके द्वारा छुई आठ files देखता है, वह नौवीं नहीं जिसे आप भूल गए।
- **नियम अलग बहते हैं।** एक नियम की प्रतियाँ स्वतंत्र रूप से विकसित होती हैं। कुछ समय बाद कोई नहीं जानता कि कौन सा संस्करण सही है, और एक प्रति ठीक करना चुपचाप इसे बाक़ी से अलग कर देता है।
- **स्वामित्व धुँधला होता है।** कोई एक module अवधारणा के लिए ज़िम्मेदार नहीं है, इसलिए कोई एक परीक्षण suite इसे पूरी तरह कवर नहीं करता।

दाँव पर design सिद्धांत यह है कि जो एक साथ बदलता है उसे एक साथ रखें, जिसे Robert C. Martin package स्तर पर [सामान्य क्लोज़र सिद्धांत](../सामान्य-क्लोज़र-सिद्धांत/) के रूप में व्यक्त करते हैं और जिसे David Parnas ने 1972 में [information hiding](https://en.wikipedia.org/wiki/Information_hiding) के रूप में व्यक्त किया: हर module को एक design निर्णय छिपाना चाहिए जिसके बदलने की संभावना है।

## कारण

- **कॉपी और पेस्ट।** shipping page को मुफ़्त shipping के बारे में बताने का सबसे तेज़ तरीका cart से नियम कॉपी करना है। यह कुछ बार करें और नियम चार स्थानों पर रहता है। [डुप्लिकेट कोड](../डुप्लिकेट-कोड/) देखें।
- **हर जगह उसी type code पर switch करना।** हर module जिसे प्रति मामला अलग व्यवहार करने की ज़रूरत है अपनी `switch` या `if` श्रृंखला पाता है। एक मामला जोड़ने का मतलब हर एक पर जाना है। इस विशिष्ट रूप का अपना नाम है: [दोहराए गए स्विच](../दोहराए-गए-स्विच/)।
- **बहुत शाब्दिक रूप से लिया गया परतदार architecture।** user interface, application सर्विस, domain, और database में फैले एक feature को हर परत छूने की ज़रूरत हो सकती है। इसमें से कुछ अंतर्निहित है, लेकिन जब हर परत वही नियम फिर से व्युत्पन्न करती है, आपके पास परतीकरण के बजाय बिखरा ज्ञान है।
- **अति-उत्साही विभाजन।** एक सुसंगत अवधारणा को कई छोटी classes या सर्विसों में तोड़ना, अक्सर Divergent Change ठीक करने या आकार के बारे में एक अंगूठे के नियम का पालन करने के लिए, एक अकेली अवधारणा को बहुत सारे घरों में फैला छोड़ सकता है।
- **[Cross-cutting concerns](https://en.wikipedia.org/wiki/Cross-cutting_concern)।** logging, authorization, auditing, और caching स्वाभाविक रूप से कई modules को छूते हैं। अगर हर module उन्हें हाथ से लागू करता है, तो नीति में कोई भी बदलाव shotgun surgery बन जाता है।

## उदाहरण

एक online दुकान “standard” और “express” shipping का समर्थन करती है। business एक तीसरे विकल्प, “same-day”, के लिए पूछता है, केवल कुछ शहरों में उपलब्ध, अपने शुल्क और warehouse में अपने label रंग के साथ। यहाँ वह जगह है जहाँ shipping methods के बारे में मौजूदा ज्ञान रहता है।

```typescript
// cart/pricing.ts
export function shippingFeeCents(method: string, subtotalCents: number): number {
  if (method === "express") return 1_500;
  return subtotalCents >= 5_000 ? 0 : 499; // standard, free over $50
}

// checkout/validation.ts
export function validateShipping(method: string, postalCode: string): string | null {
  if (method !== "standard" && method !== "express") return "Unknown shipping method";
  if (method === "express" && postalCode.startsWith("99")) return "Express is not available in Alaska";
  return null;
}

// warehouse/labels.ts
export function labelColor(method: string): "red" | "white" {
  return method === "express" ? "red" : "white";
}

// notifications/emails.ts
export function deliveryPromise(method: string): string {
  return method === "express"
    ? "Arrives in 1 to 2 business days."
    : "Arrives in 3 to 5 business days. Orders over $50 ship free.";
}

// admin/reports.ts
export const SHIPPING_METHODS_FOR_FILTER = ["standard", "express"];
```

same-day shipping जोड़ने के लिए आपको पाँच क्षेत्रों में पाँच files संपादित करनी होंगी, हर एक उन्हीं तथ्यों की एक अलग encoding के साथ: एक शुल्क, उपलब्धता नियम, एक label रंग, एक delivery वादा, और methods की सूची में सदस्यता। label file छोड़ें और same-day parcels एक सफ़ेद label के साथ निकलते हैं, जिसे warehouse standard मानता है। यह भी ध्यान दें कि “$50” एक स्थान पर `5_000` के रूप में और दूसरे में English text के रूप में रहता है, इसलिए एक सीमा बदलाव अपना छोटा shotgun है।

refactoring [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) और [फ़ंक्शन को क्लास में मिलाएँ](../फ़ंक्शन-को-क्लास-में-मिलाएँ/) का उपयोग करके एक shipping method के बारे में सिस्टम जो कुछ भी जानता है उसे एक module में इकट्ठा करती है। हर उपभोक्ता अब स्वयं निर्णय लेने के बजाय उस module से पूछता है।

```typescript
// shipping/methods.ts: the single owner of shipping knowledge.
export const FREE_SHIPPING_THRESHOLD_CENTS = 5_000;

interface ShippingMethodPolicy {
  label: string;
  labelColor: "red" | "white" | "green";
  feeCents(subtotalCents: number): number;
  isAvailable(postalCode: string): boolean;
  deliveryPromise: string;
}

const SAME_DAY_POSTAL_PREFIXES = ["100", "941", "606"];
const formatDollars = (cents: number) => `$${(cents / 100).toFixed(0)}`;

export const SHIPPING_METHODS = {
  standard: {
    label: "Standard",
    labelColor: "white",
    feeCents: (subtotal) => (subtotal >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : 499),
    isAvailable: () => true,
    deliveryPromise: `Arrives in 3 to 5 business days. Orders over ${formatDollars(FREE_SHIPPING_THRESHOLD_CENTS)} ship free.`,
  },
  express: {
    label: "Express",
    labelColor: "red",
    feeCents: () => 1_500,
    isAvailable: (postalCode) => !postalCode.startsWith("99"),
    deliveryPromise: "Arrives in 1 to 2 business days.",
  },
  sameDay: {
    label: "Same-day",
    labelColor: "green",
    feeCents: () => 2_500,
    isAvailable: (postalCode) => SAME_DAY_POSTAL_PREFIXES.some((p) => postalCode.startsWith(p)),
    deliveryPromise: "Arrives today if ordered before 11 a.m.",
  },
} satisfies Record<string, ShippingMethodPolicy>;

export type ShippingMethod = keyof typeof SHIPPING_METHODS;

export function isShippingMethod(value: string): value is ShippingMethod {
  return Object.hasOwn(SHIPPING_METHODS, value);
}

export function shippingPolicy(method: ShippingMethod): ShippingMethodPolicy {
  return SHIPPING_METHODS[method];
}
```

उपभोक्ता एक-पंक्ति प्रत्यायोजनों तक सिकुड़ जाते हैं, और उनमें से कोई भी अब किसी विशिष्ट method का उल्लेख नहीं करता।

```typescript
import { isShippingMethod, shippingPolicy, SHIPPING_METHODS, type ShippingMethod } from "../shipping/methods";

// cart/pricing.ts
export const shippingFeeCents = (method: ShippingMethod, subtotalCents: number) =>
  shippingPolicy(method).feeCents(subtotalCents);

// checkout/validation.ts
export function validateShipping(method: string, postalCode: string): string | null {
  if (!isShippingMethod(method)) return "Unknown shipping method";
  const policy = shippingPolicy(method);
  return policy.isAvailable(postalCode) ? null : `${policy.label} is not available for ${postalCode}`;
}

// warehouse/labels.ts
export const labelColor = (method: ShippingMethod) => shippingPolicy(method).labelColor;

// notifications/emails.ts
export const deliveryPromise = (method: ShippingMethod) => shippingPolicy(method).deliveryPromise;

// admin/reports.ts
export const SHIPPING_METHODS_FOR_FILTER = Object.keys(SHIPPING_METHODS) as ShippingMethod[];

// Usage at checkout
const method = "sameDay";
const error = validateShipping(method, "10001");
if (error === null) {
  console.log(shippingFeeCents(method, 3_200), labelColor(method), deliveryPromise(method));
}
```

एक चौथा method जोड़ना अब एक file में एक संपादन है। `satisfies` clause compiler से एक नई प्रविष्टि को अस्वीकार करवाता है जो एक label रंग या एक delivery वादा भूल जाती है, जो पुरानी checklist को एक type error में बदल देता है। सीमा का भी एक घर है, इसलिए शुल्क और email text अब असहमत नहीं हो सकते।

## मददगार रीफ़ैक्टरिंग

- [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) और [फ़ील्ड स्थानांतरित करें](../फ़ील्ड-स्थानांतरित-करें/): हर बिखरे टुकड़े को उस module में ले जाएँ जिसे अवधारणा का स्वामी होना चाहिए। अक्सर आप पहले वह module बनाते हैं, ख़ाली, और फिर टुकड़ों को एक-एक करके उसमें ले जाते हैं।
- [फ़ंक्शन को क्लास में मिलाएँ](../फ़ंक्शन-को-क्लास-में-मिलाएँ/): जब टुकड़े एक ही data पर काम करते हैं, तो उन्हें इसके चारों ओर इकट्ठा करें। नीति objects की एक lookup table, जैसे उदाहरण में, एक हल्का संस्करण है।
- [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/) और [क्लास इनलाइन करें](../क्लास-इनलाइन-करें/): जब अवधारणा बहुत सारे छोटे टुकड़ों में विभाजित थी, तो उन्हें पहले वापस मिलाएँ, फिर बेहतर रेखाओं के साथ विभाजित करें। Fowler स्पष्ट रूप से इस मार्ग की सिफ़ारिश करते हैं, एक बेहतर की ओर एक कदम के रूप में एक अस्थायी रूप से बड़ी class स्वीकार करते हुए।
- [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/): जब बिखरे टुकड़े उसी type code पर switches हैं।
- [चरण को विभाजित करें](../चरण-को-विभाजित-करें/): कभी-कभी सही चाल एक तथ्य की एक बार, जल्दी गणना करना और परिणाम को आगे पास करना है बजाय इसके कि हर बाद का चरण इसे फिर से व्युत्पन्न करे।

## कब उपयोग करें

ये वे स्थितियाँ हैं जहाँ smell सहना एक उचित विकल्प है।

- बदलाव वैध कारणों से कई परतों को छूता है। एक फ़ॉर्म में एक नया फ़ील्ड जोड़ने का मतलब आमतौर पर यूज़र इंटरफ़ेस, एपीआई अनुबंध, डोमेन मॉडल, और एक डेटाबेस माइग्रेशन संपादित करना है। हर संपादन एक अलग चिंता व्यक्त करता है; यह परतीकरण है, बिखरा ज्ञान नहीं। इन संपादनों को छोटा और यांत्रिक रखें।
- बदलाव शायद ही कभी होता है, शायद साल में एक बार, और संपादित करने के स्थान कम हैं और एक खोज से आसानी से मिल जाते हैं। एक नए अमूर्तन की लागत कभी-कभार के अतिरिक्त संपादन से अधिक हो सकती है।
- मॉड्यूल अलग टीमों के स्वामित्व वाली अलग से डिप्लॉय की गई सेवाओं से संबंधित हैं। एक साझा लाइब्रेरी में एक नियम को केंद्रीकृत करना उनके रिलीज़ चक्रों को जोड़ता है; थोड़ा दोहराव, [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) या साझा परीक्षणों द्वारा संरक्षित, बेहतर सौदा हो सकता है।
- एक क्रॉस-कटिंग चिंता पहले से मिडलवेयर या डेकोरेटर जैसे एक फ़्रेमवर्क तंत्र द्वारा संभाली जाती है, और शेष प्रति-मॉड्यूल संपादन एक-पंक्ति ऑप्ट-इन हैं।

## कब उपयोग न करें

ये वे स्थितियाँ हैं जहाँ आपको smell के साथ जीने के बजाय इसे ठीक करना चाहिए।

- एक भूले संपादन ने पहले ही एक production bug पैदा किया है, या समीक्षक चूक पकड़ते रहते हैं।
- आपकी टीम दो या तीन चरणों से लंबी एक “X कैसे जोड़ें” checklist बनाए रखती है।
- बिखरा ज्ञान एक business नियम है (कीमतें, सीमाएँ, पात्रता, अनुपालन) जहाँ असंगति पैसे खर्च करती है या क़ानूनी जोखिम पैदा करती है।
- files का वही set commit के बाद commit में एक साथ दिखता है, और बदलाव दर उच्च है।
- नए टीम सदस्य उस एक व्यक्ति की मदद के बिना बदलाव नहीं कर सकते जो जानता है कि सभी टुकड़े कहाँ हैं।

## संबंधित पैटर्न

- [डाइवर्जेंट चेंज](../डाइवर्जेंट-चेंज/): विपरीत smell। बदलने के कई कारणों वाला एक module बनाम कई modules को छूने वाला एक कारण। आदर्श बदलने के कारणों और modules के बीच एक-से-एक mapping है।
- [दोहराए गए स्विच](../दोहराए-गए-स्विच/): Shotgun Surgery का एक विशिष्ट और बहुत सामान्य कारण, जहाँ बिखरे टुकड़े उसी type code पर conditionals हैं।
- [डुप्लिकेट कोड](../डुप्लिकेट-कोड/): कॉपी किया तर्क बिखरा ज्ञान है; दोहराव हटाना अक्सर shotgun surgery भी हटाता है।
- [सामान्य क्लोज़र सिद्धांत](../सामान्य-क्लोज़र-सिद्धांत/): उन classes को एक घटक में समूहित करें जो एक ही कारणों से बदलती हैं।
- [हाई कोहेज़न](../हाई-कोहेज़न/): एक अवधारणा को एक module में इकट्ठा करना cohesion बढ़ाता है और छिपे coupling को कम करता है।
- [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/), [फ़ंक्शन को क्लास में मिलाएँ](../फ़ंक्शन-को-क्लास-में-मिलाएँ/), और [क्लास इनलाइन करें](../क्लास-इनलाइन-करें/): मुख्य refactorings जो बिखरे ज्ञान को समेकित करती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, Kent Beck के योगदान के साथ, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, अध्याय 3, “Bad Smells in Code”। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ, *Refactoring: Improving the Design of Existing Code*, Addison-Wesley, 1999।
- Martin Fowler, refactorings का online catalog। <https://refactoring.com/catalog/>
- Wikipedia, “Shotgun surgery”। <https://en.wikipedia.org/wiki/Shotgun_surgery>
- David L. Parnas, “On the Criteria to Be Used in Decomposing Systems into Modules”, *Communications of the ACM*, 15(12), 1972। <https://doi.org/10.1145/361598.361623>
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002। Common Closure Principle को कवर करता है।
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003। <https://www.informit.com/store/refactoring-workbook-9780321109293>
- Adam Tornhill, *Your Code as a Crime Scene*, Pragmatic Bookshelf, 2015। temporal (बदलाव) coupling विश्लेषण का वर्णन करता है, version control इतिहास से इस smell का पता लगाने का एक व्यावहारिक तरीका।
- Mika Mäntylä, Jari Vanhanen, और Casper Lassenius, “A Taxonomy and an Initial Empirical Study of Bad Smells in Code”, ICSM, IEEE, 2003। <https://doi.org/10.1109/ICSM.2003.1235447>
