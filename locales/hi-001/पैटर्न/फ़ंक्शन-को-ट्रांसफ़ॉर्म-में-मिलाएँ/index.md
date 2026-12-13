---
title: फ़ंक्शन को ट्रांसफ़ॉर्म में मिलाएँ
slug: फ़ंक्शन-को-ट्रांसफ़ॉर्म-में-मिलाएँ
category: refactorings
kind: refactoring
summary: एक record से मान व्युत्पन्न करने वाली गणनाओं को एक function में इकट्ठा करें जो record लेता है और सभी व्युत्पन्न fields से समृद्ध एक प्रति return करता है।
aliases:
  - फ़ंक्शनों को ट्रांसफ़ॉर्म में मिलाएँ
  - Combine Functions into Transform
tags:
  - refactoring
  - functions
  - data-transformation
  - immutability
related:
  - फ़ंक्शन-को-क्लास-में-मिलाएँ
  - चरण-को-विभाजित-करें
  - फ़ंक्शन-निकालें
  - व्युत्पन्न-वेरिएबल-को-क्वेरी-से-बदलें
  - प्योर-फ़ंक्शन
  - कंटेंट-एनरिचर
  - डुप्लिकेट-कोड
---
# फ़ंक्शन को ट्रांसफ़ॉर्म में मिलाएँ

## सारांश

Combine Functions into Transform एक record से मान व्युत्पन्न करने वाली बिखरी गणनाओं (एक display कीमत, एक उपलब्धता स्थिति, एक tax राशि) को लेता है और उन्हें एक function, transform, में इकट्ठा करता है। transform source record प्राप्त करता है और एक नया record return करता है: मूल की एक प्रति और हर व्युत्पन्न field। clients हर एक उन्हें पुनः गणना करने के बजाय पूर्व-गणना किए fields पढ़ते हैं। यह [फ़ंक्शन को क्लास में मिलाएँ](../फ़ंक्शन-को-क्लास-में-मिलाएँ/) का data-उन्मुख जुड़वाँ है, और Martin Fowler ने दोनों को *Refactoring* के दूसरे संस्करण में प्रस्तुत किया।

## प्रेरणा

software अक्सर data अंदर लेता है, उससे चीज़ें गणना करता है, और परिणामों को templates, API responses, reports, या अन्य सिस्टमों में बाहर धकेलता है। व्युत्पत्तियाँ जहाँ भी पहली बार ज़रूरत होती हैं वहाँ दिखने की प्रवृत्ति रखती हैं। product page sale कीमत की गणना करता है, search परिणाम इसकी फिर से गणना करते हैं, और एक comparison-shopping site को रात का export इसकी तीसरी बार एक rounding अंतर के साथ गणना करता है जिस पर किसी ने अभी तक ध्यान नहीं दिया।

Fowler की बात यह है कि इन सभी व्युत्पत्तियों को एक स्थान पर रखने में मदद मिलती है, ताकि आप उन्हें खोज सकें, उन्हें संगत रूप से update कर सकें, और [डुप्लिकेट कोड](../डुप्लिकेट-कोड/) से बच सकें। वे वहाँ पहुँचने के दो तरीके देते हैं। एक data को एक class में लपेटना और व्युत्पत्तियों को methods बनाना है। दूसरा एक transform है: एक अकेला function जो हर व्युत्पन्न मान की एक बार में गणना करता है और परिणामों को data की एक प्रति से जोड़ता है।

एक class पर एक transform क्यों चुनें? transform data को सादे data के रूप में रखता है। यह तब मायने रखता है जब:

- data उन उपभोक्ताओं में बहता है जो सादे objects की अपेक्षा करते हैं: view templates, `JSON.stringify`, logging, message queues, एक frontend जो इसे HTTP पर प्राप्त करता है।
- codebase पहले से व्यवहार वाले objects पर [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/) और [अपरिवर्तनीय](https://en.wikipedia.org/wiki/Immutable_object) records पसंद करता है।
- आप हर पहुँच पर आलसी रूप से गणना करने के बजाय, प्रवाह में एक ज्ञात बिंदु पर एक बार सब कुछ गणना करना चाहते हैं।

Fowler के अनुसार, निर्णायक प्रश्न यह है कि क्या source data update होता है। एक transform एक snapshot लेता है। अगर कुछ कोड बाद में मूल record की कीमत बदलता है, तो समृद्ध प्रति अभी भी पुरानी sale कीमत ले जाती है, और अब आपके पास सत्य के दो स्रोत हैं जो असहमत हैं। जब data आने के बाद बदलता है, तो इसके बजाय एक class का उपयोग करें, क्योंकि एक class वर्तमान स्थिति से व्युत्पन्न मानों की गणना करती है।

यह refactoring [चरण को विभाजित करें](../चरण-को-विभाजित-करें/) के भी क़रीब है। एक transform जो एक नई data संरचना उत्पन्न करता है, विशेष रूप से processing के अगले चरण के लिए डिज़ाइन की गई, दो चरणों के बीच की सीमा है। Split Phase बड़ी संरचनात्मक चाल है; Combine Functions into Transform अक्सर वह है जिससे इसका पहला चरण शुरू होता है।

इसे [कंटेंट एनरिचर](../कंटेंट-एनरिचर/) messaging pattern के साथ भ्रमित न करें। एक content enricher एक बाहरी स्रोत से लाए गए data (एक ग्राहक का पता ID द्वारा देखना) को उड़ान में एक message में जोड़ता है। इस refactoring में एक transform केवल उन मानों को व्युत्पन्न करता है जो record पहले से रखता है।

## प्रक्रिया

1. **एक transform function बनाएँ जो record लेता है और इसकी एक प्रति return करता है।** एक deep copy का उपयोग करें (सादे data के लिए, [`structuredClone`](https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone) अच्छा काम करता है) ताकि आप जो कुछ भी जोड़ें वह मूल में वापस रिस न सके। एक परीक्षण लिखें जो जाँचता है कि transform अपने input को mutate नहीं करता।
2. **एक व्युत्पन्न गणना चुनें और इसके तर्क को परिणाम पर एक नए field के रूप में transform में ले जाएँ।** अगर गणना लंबी है, तो पहले [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) लागू करें और transform से निकाले गए function को call करवाएँ।
3. **client कोड को नया field पढ़ने के लिए बदलें** मान की स्वयं गणना करने के बजाय।
4. **परीक्षण चलाएँ।**
5. **हर शेष गणना के लिए दोहराएँ।** हर पुराने helper को हटाएँ जब इसका अंतिम caller field पर स्विच कर चुका हो।

transform को इस आधार पर नाम दें कि यह क्या करता है। Fowler की परिपाटी `enrichX` है जब output अधिक जानकारी के साथ उसी प्रकार का record है, और `transformX` जब output कुछ अलग है।

TypeScript में, transform को एक अलग return type दें। समृद्ध record type (`ListedProduct`) कच्चे (`ProductRecord`) से भिन्न है, इसलिए compiler हर function को बताता है कि उसे कच्चा या समृद्ध data दिया गया है। वह अकेला type भेद उन अधिकांश bugs को रोकता है जहाँ कोड एक व्युत्पन्न field पढ़ता है जिसकी कभी गणना नहीं हुई।

## उदाहरण

एक online store अपनी inventory सर्विस से products लोड करता है। तीन features को उन records से व्युत्पन्न मानों की ज़रूरत है।

```typescript
export interface ProductRecord {
  sku: string;
  name: string;
  listPriceCents: number;
  salePriceCents?: number;
  stockOnHand: number;
  reservedUnits: number;
}

// product-page.ts
export function renderPrice(p: ProductRecord): string {
  const price = p.salePriceCents !== undefined && p.salePriceCents < p.listPriceCents ? p.salePriceCents : p.listPriceCents;
  return `$${(price / 100).toFixed(2)}`;
}

// search-results.ts
export function availabilityBadge(p: ProductRecord): string {
  const available = p.stockOnHand - p.reservedUnits;
  if (available <= 0) return "Sold out";
  return available < 5 ? "Only a few left" : "In stock";
}

// feed-export.ts
export function feedRow(p: ProductRecord): string {
  const price = p.salePriceCents ?? p.listPriceCents; // differs from the product page
  const inStock = p.stockOnHand > 0; // ignores reservations
  return [p.sku, p.name, (price / 100).toFixed(2), inStock ? "in stock" : "out of stock"].join("\t");
}
```

export product page से दो तरीकों से असहमत है: यह एक sale कीमत पर भरोसा करता है भले ही यह सूची कीमत से अधिक हो, और यह आरक्षित इकाइयों को अनदेखा करता है। ग्राहक comparison site पर “in stock” और store पर “Sold out” देखते हैं।

**चरण 1: transform बनाएँ।** यह अपने type के साथ एक deep copy के रूप में शुरू होता है।

```typescript
export type Availability = "in-stock" | "low-stock" | "sold-out";

export interface ListedProduct extends Readonly<ProductRecord> {
  readonly effectivePriceCents: number;
  readonly discountPercent: number;
  readonly availableUnits: number;
  readonly availability: Availability;
}

export function enrichProduct(record: ProductRecord): ProductRecord {
  return structuredClone(record);
}
```

**चरण 2 से 5: हर व्युत्पत्ति को अंदर ले जाएँ।** पहले कीमत, फिर उपलब्धता, हर field दिखने पर clients को स्विच करते हुए। पूर्ण transform:

```typescript
const LOW_STOCK_THRESHOLD = 5;

export function enrichProduct(record: ProductRecord): ListedProduct {
  const result = structuredClone(record);
  const effectivePriceCents = effectivePrice(result);
  const availableUnits = Math.max(result.stockOnHand - result.reservedUnits, 0);

  return {
    ...result,
    effectivePriceCents,
    discountPercent: Math.round((1 - effectivePriceCents / result.listPriceCents) * 100),
    availableUnits,
    availability: availableUnits === 0 ? "sold-out" : availableUnits < LOW_STOCK_THRESHOLD ? "low-stock" : "in-stock",
  };
}

function effectivePrice(p: ProductRecord): number {
  return p.salePriceCents !== undefined && p.salePriceCents < p.listPriceCents ? p.salePriceCents : p.listPriceCents;
}
```

clients अब एक `ListedProduct` लेते हैं और केवल-प्रस्तुति बन जाते हैं:

```typescript
const formatMoney = (cents: number): string => `$${(cents / 100).toFixed(2)}`;

const BADGE: Record<Availability, string> = {
  "in-stock": "In stock",
  "low-stock": "Only a few left",
  "sold-out": "Sold out",
};

export const renderPrice = (p: ListedProduct): string =>
  p.discountPercent > 0 ? `${formatMoney(p.effectivePriceCents)} (${p.discountPercent}% off)` : formatMoney(p.effectivePriceCents);

export const availabilityBadge = (p: ListedProduct): string => BADGE[p.availability];

export const feedRow = (p: ListedProduct): string =>
  [p.sku, p.name, formatMoney(p.effectivePriceCents), p.availability === "sold-out" ? "out of stock" : "in stock"].join("\t");

// At the boundary: enrich once, then hand plain data to every consumer.
const listed = (await inventory.fetchProducts()).map(enrichProduct);
response.json(listed.filter((p) => p.availability !== "sold-out"));
```

(`inventory` और `response` आपके inventory client और HTTP framework के लिए खड़े हैं।) export और product page अब निर्माण से सहमत हैं। समृद्ध products frontend के लिए सीधे JSON में serialize होते हैं, जो यहाँ एक transform पसंद करने का कारण था: ये records display के लिए केवल-पढ़ने वाले snapshots हैं, और कोई उनके ज़रिए stock स्तर नहीं बदलता।

transform के लिए एक परीक्षण छोटा है और इसे कोई mocks नहीं चाहिए:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

test("enrichProduct derives fields without mutating its input", () => {
  const record: ProductRecord = { sku: "MUG-01", name: "Mug", listPriceCents: 2_000, salePriceCents: 1_500, stockOnHand: 6, reservedUnits: 3 };
  const before = structuredClone(record);
  const listed = enrichProduct(record);

  assert.equal(listed.effectivePriceCents, 1_500);
  assert.equal(listed.discountPercent, 25);
  assert.equal(listed.availability, "low-stock");
  assert.deepEqual(record, before);
});
```

## कब उपयोग करें

- **जब कई मॉड्यूल एक ही इनपुट रिकॉर्ड से वही मान व्युत्पन्न करते हैं**, और आप एक संगत परिभाषा चाहते हैं।
- **जब डेटा आने के बाद केवल-पढ़ने योग्य है।** आयातित रिकॉर्ड, एपीआई रिस्पॉन्स, क्वेरी परिणाम, और इवेंट विशिष्ट हैं: वे एक बार उत्पन्न होते हैं और कई बार उपभोग किए जाते हैं।
- **जब आउटपुट उन उपभोक्ताओं को जाता है जो सादा डेटा चाहते हैं**: टेम्पलेट, सीरियलाइज़र, अन्य सर्विसेज़, या एक फ़्रंटएंड।
- **जब कोडबेस फ़ंक्शनल शैली को पसंद करता है।** एक ट्रांसफ़ॉर्म एक रिकॉर्ड टाइप से दूसरे तक एक शुद्ध फ़ंक्शन है, परीक्षण, कंपोज़, और एक पाइपलाइन में चलाने में आसान।
- **जब एक [चरण को विभाजित करें](../चरण-को-विभाजित-करें/) की तैयारी कर रहे हों।** इनपुट को एक मध्यवर्ती संरचना में समृद्ध करना अक्सर गणना को प्रस्तुति से अलग करने का पहला आधा है।

## कब उपयोग न करें

- **जब source data समृद्धि के बाद संशोधित होता है।** व्युत्पन्न fields पुराने और चुपचाप ग़लत हो जाते हैं। [फ़ंक्शन को क्लास में मिलाएँ](../फ़ंक्शन-को-क्लास-में-मिलाएँ/) का उपयोग करें, या [व्युत्पन्न वेरिएबल को क्वेरी से बदलें](../व्युत्पन्न-वेरिएबल-को-क्वेरी-से-बदलें/) के साथ माँग पर पुनः गणना करें।
- **जब व्युत्पन्न मान महँगे हैं और अधिकांश उपभोक्ताओं को उनमें से केवल एक की ज़रूरत है।** एक transform सब कुछ पहले से गणना करता है। अगर एक field को एक महँगी गणना चाहिए जिसका केवल एक screen उपयोग करता है, तो इसके बजाय उस एक की आलसी रूप से गणना करें।
- **जब व्युत्पत्ति को बाहरी data चाहिए।** विनिमय दरें या ग्राहक tiers देखना एक शुद्ध transform को I/O और विफलता modes वाले एक में बदल देता है। lookup को अलग रखें (एक [कंटेंट एनरिचर](../कंटेंट-एनरिचर/) कदम, या transform के लिए एक parameter) ताकि transform शुद्ध रहे।
- **जब transform एक कूड़ेदान में बढ़ेगा।** बारह उपभोक्ताओं के लिए पचास व्युत्पन्न fields, जिनमें से अधिकांश दो का उपयोग करते हैं, एक संकेत है कि आपको कई छोटे, उद्देश्य-विशिष्ट transforms या एक अलग model की ज़रूरत है।
- **जब आप source के mutation को रोक नहीं सकते।** कोड में जहाँ records नियमित रूप से जगह पर mutate होते हैं, व्युत्पन्न मानों का एक snapshot एक जाल है। पहले mutation कहानी ठीक करें, शायद [रिकॉर्ड एनकैप्सुलेट करें](../रिकॉर्ड-एनकैप्सुलेट-करें/) के साथ।

## संबंधित पैटर्न

- [फ़ंक्शन को क्लास में मिलाएँ](../फ़ंक्शन-को-क्लास-में-मिलाएँ/): उसी smell का विकल्प; class पसंद करें जब data बनाए जाने के बाद बदलता है।
- [चरण को विभाजित करें](../चरण-को-विभाजित-करें/): एक नई मध्यवर्ती संरचना उत्पन्न करने वाला एक transform अक्सर दो चरणों के बीच की सीवन है।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): transform के इसे call करने से पहले एक लंबी गणना को बाहर खींचने के लिए उपयोग किया जाता है।
- [व्युत्पन्न वेरिएबल को क्वेरी से बदलें](../व्युत्पन्न-वेरिएबल-को-क्वेरी-से-बदलें/): उलटा समझौता, एक मान को संग्रहीत करने के बजाय माँग पर गणना करना; इस तक पहुँचें अगर संग्रहीत व्युत्पन्न fields पुराने होते रहते हैं।
- [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/): एक अच्छी तरह बना transform एक है, जो इसे परीक्षण और पुन: उपयोग करने में आसान बनाता है।
- [कंटेंट एनरिचर](../कंटेंट-एनरिचर/): एक integration pattern जो बाहरी स्रोतों से data को एक message में जोड़ता है, record से स्वयं व्युत्पन्न करने के विपरीत।
- [डुप्लिकेट कोड](../डुप्लिकेट-कोड/): वह smell जिसे यह refactoring सबसे अधिक बार हटाती है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 6 Combine Functions into Transform प्रस्तुत करता है और चर्चा करता है कि इसे एक class पर कब पसंद करें। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Combine Functions into Transform”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/combineFunctionsIntoTransform.html>
- Martin Fowler, “Combine Functions into Class”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/combineFunctionsIntoClass.html>
- Martin Fowler, “Collection Pipeline”, martinfowler.com, 2015। सादे data पर transformations की pipelines, वह शैली जिसमें यह refactoring फ़िट होती है। <https://martinfowler.com/articles/collection-pipeline/>
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003। तुलना के लिए Content Enricher pattern।
- Redux दस्तावेज़ीकरण, “Deriving Data with Selectors”। सादी स्थिति से व्युत्पन्न मानों की गणना पर एक frontend दृष्टिकोण। <https://redux.js.org/usage/deriving-data-selectors>
- MDN Web Docs, “structuredClone()”। <https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone>
