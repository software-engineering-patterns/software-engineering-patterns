---
title: कलेक्शन एनकैप्सुलेट करें
slug: कलेक्शन-एनकैप्सुलेट-करें
category: refactorings
kind: refactoring
summary: एक class को अपना परिवर्तनशील collection बाँटने से रोकें; एक केवल-पढ़ने वाला view या प्रति return करें और elements जोड़ने और हटाने के लिए methods प्रदान करें।
aliases:
  - कलेक्शन एनकैप्सुलेट करें
  - Encapsulate Collection
tags:
  - refactoring
  - encapsulation
  - collections
  - mutable-data
related:
  - रिकॉर्ड-एनकैप्सुलेट-करें
  - वेरिएबल-एनकैप्सुलेट-करें
  - परिवर्तनशील-डेटा
  - सेटिंग-मेथड-हटाएँ
  - अपरिवर्तनीय-ऑब्जेक्ट
  - इटरेटर
  - डेटा-क्लास
  - डेलिगेट-छिपाएँ
---
# कलेक्शन एनकैप्सुलेट करें

## सारांश

Encapsulate Collection एक अंतराल बंद करता है जिसे सामान्य getters खुला छोड़ते हैं। जब एक class अपना आंतरिक array, map, या set return करती है, तो कोई भी caller इसे push, delete, या sort कर सकता है, और स्वामी class को कभी पता नहीं चलता। refactoring class को `addLine` और `removeLine` जैसे स्पष्ट methods देती है, और getter से कुछ ऐसा return करवाती है जिसे callers बदल नहीं सकते: एक प्रति या एक केवल-पढ़ने वाला view। स्वामी अपने collection में हर बदलाव पर नियंत्रण वापस पाता है, ताकि यह नियम लागू कर सके और संबंधित data को संगत रख सके। Martin Fowler *Refactoring* के दोनों संस्करणों में इसका वर्णन करते हैं; दूसरे संस्करण में यह [encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) पर अध्याय में है।

## प्रेरणा

टीमें जो हर field को सावधानी से एक getter में लपेटती हैं अक्सर collections पर रुक जाती हैं, और getter सुरक्षा का एक झूठा एहसास देता है। विचार करें:

```typescript
class Order {
  #lines: LineItem[] = [];
  get lines(): LineItem[] {
    return this.#lines;
  }
}

order.lines.push({ sku: "MUG-01", quantity: 2, unitPriceCents: 1_250 });
```

field private है, और कोई setter नहीं है, फिर भी कोई भी caller order की सामग्री बदल सकता है। getter ने उसी array का एक संदर्भ return किया जिसका order आंतरिक रूप से उपयोग करता है, इसलिए इसे संशोधित करना order को संशोधित करता है। यह [aliasing](https://en.wikipedia.org/wiki/Aliasing_(computing)) है, और यह encapsulation के उद्देश्य को तीन तरीकों से विफल करता है:

- **स्वामी नियम लागू नहीं कर सकता।** “50 से अधिक पंक्तियाँ नहीं”, “कोई दोहराए SKUs नहीं”, और “order submit होने के बाद कोई बदलाव नहीं” सभी एक प्रत्यक्ष `push` से बायपास हो जाते हैं।
- **आश्रित स्थिति पुरानी हो जाती है।** अगर order एक total, एक event log, या SKU द्वारा एक index cache करता है, तो alias के ज़रिए किया गया एक बदलाव उनमें से किसी को update नहीं करता।
- **बदलावों को trace करना कठिन है।** जब एक order एक ग़लत पंक्ति के साथ समाप्त होता है, तो कोई भी कोड जिसने कभी `order.lines` को छुआ एक संदिग्ध है।

इलाज के दो आधे हैं। पहला, स्वामी को वे operations दें जिनकी clients को वैध रूप से ज़रूरत है: जोड़ें, हटाएँ, और शायद बदलें। फिर getter से कुछ ऐसा return करवाएँ जिसका उपयोग आंतरिक collection को बदलने के लिए नहीं किया जा सकता। Fowler getter के लिए दोनों विकल्पों पर चर्चा करते हैं। एक प्रति return करना सरल और runtime पर सुरक्षित है। एक केवल-पढ़ने वाला proxy return करना प्रति से बचता है लेकिन इस पर निर्भर करता है कि भाषा क्या प्रदान करती है। उनकी सलाह एक दृष्टिकोण चुनना और इसे एक codebase में संगत रूप से उपयोग करना है, ताकि पाठक हमेशा जानें कि एक collection getter क्या return करता है।

Fowler एक भारी शैली के विरुद्ध भी चेतावनी देते हैं जिसे कुछ टीमें अपनाती हैं: collection को पूरी तरह छिपाना और हर operation के लिए स्वामी पर एक method जोड़ना जो एक client चाह सकता है (`lineCount`, `lineAt`, `hasLineFor`, और इसी तरह)। भाषा के collection types पहले से एक समृद्ध, सुप्रसिद्ध interface प्रदान करते हैं। एक केवल-पढ़ने वाला view सामग्री बदलने की क्षमता हटाते हुए उस interface को रखता है।

यह refactoring [रिकॉर्ड एनकैप्सुलेट करें](../रिकॉर्ड-एनकैप्सुलेट-करें/) का collection-आकार साथी है, जो सादे records को संभालता है, और [वेरिएबल एनकैप्सुलेट करें](../वेरिएबल-एनकैप्सुलेट-करें/) का, जो एक variable तक पहुँच को संभालता है। यह [इटरेटर](../इटरेटर/) pattern से अलग है, जो एक collection की संरचना उजागर किए बिना उसे traverse करने के बारे में है; एक iterator उन views में से एक हो सकता है जो एक encapsulated collection बाँटता है, लेकिन Encapsulate Collection इस बारे में है कि सामग्री कौन बदल सकता है।

## प्रक्रिया

1. **[वेरिएबल एनकैप्सुलेट करें](../वेरिएबल-एनकैप्सुलेट-करें/) लागू करें** अगर collection पहले से एक getter के पीछे नहीं है।
2. **elements जोड़ने और हटाने के लिए methods जोड़ें।** अगर पूरे collection के लिए एक setter है, तो या तो इसे [सेटिंग मेथड हटाएँ](../सेटिंग-मेथड-हटाएँ/) के साथ हटाएँ या इसे caller के संदर्भ को संग्रहीत करने के बजाय आने वाले collection की प्रतिलिपि बनाने दें।
3. **static जाँचें चलाएँ।** TypeScript में, इसका मतलब compiler है।
4. **collection को संशोधित करने वाले हर caller को खोजें** (`push`, `splice`, `sort`, `set`, `delete`, या प्रत्यक्ष index assignment) और इसे नए methods का उपयोग करने के लिए बदलें। हर बदलाव के बाद परीक्षण चलाएँ।
5. **getter को एक संरक्षित view या एक प्रति return करने के लिए बदलें।** TypeScript में, return type को `readonly T[]`, `ReadonlyMap<K, V>`, या `ReadonlySet<T>` के रूप में घोषित करें ताकि compiler mutation को अस्वीकार करे, और एक प्रति return करें अगर आप runtime सुरक्षा भी चाहते हैं।
6. **परीक्षण चलाएँ।**

चरण 5 वह है जहाँ कोई भी शेष छिपा mutation दिखता है। `readonly LineItem[]` में एक type बदलाव हर बचे `push` को एक compile error में बदलता है, जो चरण 4 से छूटे पिछड़ों को खोजने का एक त्वरित और पूर्ण तरीका है।

TypeScript के readonly types क्या करते हैं और क्या नहीं इस पर एक नोट। `readonly LineItem[]` और `ReadonlyMap` केवल compile-time हैं: वे type से mutate करने वाले methods हटाते हैं, लेकिन एक caller अभी भी उन्हें cast करके हटा सकता है, और सादे JavaScript callers उन्हें कभी नहीं देखते। [`Object.freeze`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze) arrays के लिए runtime सुरक्षा देता है लेकिन `Map` या `Set` के लिए नहीं, और यह उथला है। एक प्रति एकमात्र विकल्प है जो आंतरिक collection को पूरी तरह सुरक्षित करता है, प्रति call एक allocation की कीमत पर।

## उदाहरण

एक order management सिस्टम ग्राहकों को submit करने से पहले कई अनुरोधों में एक order बनाने देता है। कई modules order की पंक्तियों पर काम करते हैं।

```typescript
export interface LineItem {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
}

export class Order {
  #lines: LineItem[] = [];
  #submitted = false;

  constructor(readonly id: string) {}

  get lines(): LineItem[] {
    return this.#lines;
  }
  set lines(lines: LineItem[]) {
    this.#lines = lines;
  }

  get submitted(): boolean {
    return this.#submitted;
  }

  submit(): void {
    if (this.#lines.length === 0) throw new Error(`Order ${this.id} has no lines`);
    this.#submitted = true;
  }
}

// cart-api.ts
order.lines.push({ sku, quantity, unitPriceCents: catalog.priceOf(sku) });

// promotions.ts: adds a free gift, even after submission
order.lines.push({ sku: "GIFT-TOTE", quantity: 1, unitPriceCents: 0 });

// cart-api.ts
order.lines = order.lines.filter((l) => l.sku !== skuToRemove);

// fulfillment.ts: sorts in place, reordering the customer's order as a side effect
const pickList = order.lines.sort((a, b) => a.sku.localeCompare(b.sku));
```

order में एक `submitted` flag है, लेकिन कुछ भी एक promotion को submission के बाद एक पंक्ति जोड़ने से नहीं रोकता। एक ही SKU के लिए दो पंक्तियाँ संभव हैं। और fulfillment module ग्राहक की पंक्तियों को केवल उसे दिए गए array को sort करके पुनः क्रमित करता है, एक क्लासिक aliasing bug जो केवल तब दिखता है जब कोई नोटिस करता है कि order confirmation email items को एक अजीब क्रम में सूचीबद्ध करता है।

**चरण 2: elements जोड़ने और हटाने के लिए methods जोड़ें।** नियम उनमें रखें।

```typescript
const MAX_LINES = 50;

export class Order {
  #lines: LineItem[] = [];
  #submitted = false;

  constructor(readonly id: string) {}

  addLine(line: LineItem): void {
    this.#assertEditable();
    if (!Number.isInteger(line.quantity) || line.quantity < 1) throw new RangeError(`Invalid quantity for ${line.sku}`);

    const existing = this.#lines.findIndex((l) => l.sku === line.sku);
    if (existing >= 0) {
      const merged = { ...line, quantity: this.#lines[existing].quantity + line.quantity };
      this.#lines = this.#lines.with(existing, merged);
      return;
    }
    if (this.#lines.length >= MAX_LINES) throw new Error(`Order ${this.id} already has ${MAX_LINES} lines`);
    this.#lines = [...this.#lines, line];
  }

  removeLine(sku: string): void {
    this.#assertEditable();
    const remaining = this.#lines.filter((l) => l.sku !== sku);
    if (remaining.length === this.#lines.length) throw new Error(`Order ${this.id} has no line for ${sku}`);
    this.#lines = remaining;
  }

  #assertEditable(): void {
    if (this.#submitted) throw new Error(`Order ${this.id} has been submitted and can no longer change`);
  }

  // ...getter, submitted, and submit() as before; the setter is gone
}
```

setter को ठीक करने के बजाय हटा दिया गया: इसका एकमात्र caller एक पंक्ति हटाना चाहता था, और `removeLine` यह सीधे कहता है।

**चरण 4 से 6: callers को methods पर ले जाएँ, फिर getter की रक्षा करें।**

```typescript
  get lines(): readonly LineItem[] {
    return [...this.#lines];
  }

  get totalCents(): number {
    return this.#lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
```

callers अब स्वामी से होकर जाते हैं, और fulfillment module अपनी प्रति sort करता है:

```typescript
// cart-api.ts
order.addLine({ sku, quantity, unitPriceCents: catalog.priceOf(sku) });
order.removeLine(skuToRemove);

// promotions.ts: now fails loudly if the order was already submitted
if (!order.submitted && order.totalCents >= 10_000) {
  order.addLine({ sku: "GIFT-TOTE", quantity: 1, unitPriceCents: 0 });
}

// fulfillment.ts
const pickList = order.lines.toSorted((a, b) => a.sku.localeCompare(b.sku));
```

getter `readonly LineItem[]` के रूप में typed एक नया array return करता है, इसलिए `order.lines.push(...)` जैसी ग़लतियाँ compile time पर विफल होती हैं, और type को cast करके हटाना केवल एक फेंकने योग्य प्रति बदलता है। `LineItem` elements स्वयं readonly हैं, जो मायने रखता है: array की रक्षा पर्याप्त नहीं है अगर callers इसके अंदर एक element पर `quantity` बदल सकते हैं। अगर आपके elements परिवर्तनशील objects हैं, तो उन्हें भी encapsulate करें, या उन्हें [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/) बनाएँ।

`Array.prototype.with` और `toSorted` ES2023 जोड़ हैं जो मूल बदलने के बजाय नए arrays return करते हैं। वे class के अंदर copy-on-write शैली को संक्षिप्त बनाते हैं, और वे clients को sort करने का एक स्पष्ट non-mutating तरीका देते हैं।

## कब उपयोग करें

- **जब एक क्लास एक गेटर से एक परिवर्तनशील कलेक्शन रिटर्न करती है।** यह लगभग हमेशा ठीक करने लायक है, भले ही अभी तक कोई कॉलर इसका दुरुपयोग न करे।
- **जब स्वामी के अपने एलिमेंट के बारे में नियम हैं।** सीमाएँ, विशिष्टता, क्रम, या “एक स्थिति परिवर्तन के बाद कोई बदलाव नहीं” के लिए हर बदलाव को स्वामी से होकर जाना चाहिए।
- **जब स्वामी कलेक्शन के बारे में व्युत्पन्न स्थिति रखता है।** कैश्ड टोटल, इंडेक्स, या काउंटर केवल तभी सही रहते हैं जब स्वामी हर बदलाव देखता है।
- **जब आप एलियासिंग बग पाते हैं।** एक कलेक्शन जो “अपने आप” बदलता है आमतौर पर किसी और के पास रखे एक संदर्भ के ज़रिए संशोधित हो रहा है।
- **जब एक सेटर कॉलर के कलेक्शन को सीधे संग्रहीत करता है।** कॉलर और स्वामी तब एक ऐरे साझा करते हैं, और कोई भी इसे दूसरे के नीचे बदल सकता है।

## कब उपयोग न करें

- **जब collection पहले से अपरिवर्तनीय है।** अगर class एक frozen source से एक बार collection बनाती है और इसे कभी नहीं बदलती, तो एक `readonly` type वह सब हो सकता है जिसकी आपको ज़रूरत है।
- **जब object एक सादा data वाहक है।** एक array field वाला एक [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/) या API response के पास लागू करने के लिए कोई नियम नहीं है; add-और-remove methods औपचारिकता होंगे।
- **जब प्रतिलिपि मापने योग्य रूप से बहुत महँगी है।** एक getter जो हर call पर एक 100,000-element array की प्रतिलिपि बनाता है, एक loop के अंदर, नुकसान पहुँचा सकता है। प्रतिलिपि बनाए बिना एक `readonly` view return करें, एक iterator उजागर करें, या hot path के लिए लक्षित queries प्रदान करें। पहले मापें; अधिकांश collections छोटे हैं।
- **जब collection के केवल operations reads हैं।** अगर निर्माण के बाद कोई कभी collection को संशोधित नहीं करता, तो केवल readonly return type आपको नए methods के बिना सुरक्षा देता है।
- **जब आप हर collection operation को लपेटने के लिए लालायित हैं।** स्वामी में `lineCount`, `firstLine`, और `lineAt` जोड़ना array interface को दोहराता है। एक केवल-पढ़ने वाला view return करें और callers को सामान्य methods का उपयोग करने दें।

## संबंधित पैटर्न

- [रिकॉर्ड एनकैप्सुलेट करें](../रिकॉर्ड-एनकैप्सुलेट-करें/): records के लिए साथी refactoring; इसे पहले स्वामी पर लागू करें, फिर इसके collections को encapsulate करें।
- [वेरिएबल एनकैप्सुलेट करें](../वेरिएबल-एनकैप्सुलेट-करें/): पहला कदम जब collection अभी एक getter के पीछे नहीं है।
- [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/): वह smell जो उजागर collections बनाते हैं।
- [सेटिंग मेथड हटाएँ](../सेटिंग-मेथड-हटाएँ/): पूरे-collection setter को हटाता है जो callers को एक साझा संदर्भ बदलने देता है।
- [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/): elements, या पूरे collection, को प्रतियों के बिना बाँटने के लिए सुरक्षित बनाता है।
- [इटरेटर](../इटरेटर/): बदलाव के लिए collection की संरचना या सामग्री उजागर किए बिना traversal पहुँच देने का एक तरीका।
- [डेटा क्लास](../डेटा-क्लास/): classes जो अपने collections को सादे getters और setters के ज़रिए उजागर करती हैं इस smell का एक सामान्य रूप हैं।
- [डेलिगेट छिपाएँ](../डेलिगेट-छिपाएँ/): एक संबंधित चाल जब clients स्वामी के ज़रिए collection के elements तक पहुँचते हैं वह काम करने के लिए जो स्वामी को करना चाहिए।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 7 Encapsulate Collection को कवर करता है, प्रतियों और केवल-पढ़ने वाले proxies के बीच चुनाव सहित। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Encapsulate Collection”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/encapsulateCollection.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल प्रविष्टि, Java उदाहरणों के साथ।
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। Item 50, “Make defensive copies when needed”।
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। Aggregates, जिनके roots उनके अंदर के objects में सभी बदलावों को नियंत्रित करते हैं।
- TypeScript Handbook, “Object Types”, `ReadonlyArray` और readonly properties सहित। <https://www.typescriptlang.org/docs/handbook/2/objects.html>
- MDN Web Docs, “Object.freeze()”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze>
- MDN Web Docs, “Array.prototype.toSorted()”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted>
