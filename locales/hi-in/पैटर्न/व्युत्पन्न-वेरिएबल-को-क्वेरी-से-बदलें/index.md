---
title: व्युत्पन्न वेरिएबल को क्वेरी से बदलें
slug: व्युत्पन्न-वेरिएबल-को-क्वेरी-से-बदलें
category: refactorings
kind: refactoring
summary: एक संग्रहीत variable हटाएँ जिसके मान की हमेशा अन्य data से गणना की जा सकती है, और इसके बजाय माँग पर इसकी गणना करें, ताकि यह कभी sync से बाहर न बह सके।
aliases:
  - व्युत्पन्न वेरिएबल को क्वेरी से बदलें
  - Replace Derived Variable with Query
tags:
  - refactoring
  - mutable-data
  - data
  - consistency
related:
  - टेम्प-को-क्वेरी-से-बदलें
  - परिवर्तनशील-डेटा
  - असर्शन-लाएँ
  - डेड-कोड-हटाएँ
  - फ़ंक्शन-को-ट्रांसफ़ॉर्म-में-मिलाएँ
  - मेमोइज़ेशन
  - वेरिएबल-विभाजित-करें
  - वेरिएबल-एनकैप्सुलेट-करें
---
# व्युत्पन्न वेरिएबल को क्वेरी से बदलें

## सारांश

Replace Derived Variable with Query एक field या variable हटाता है जो एक ऐसा मान रखता है जिसकी आप अन्य data से गणना कर सकते थे, और इसके हर read को एक function से बदलता है जो गणना करता है। एक चलता योग जिसे हर mutator को update करना याद रखना पड़ता है एक getter बन जाता है जो items का योग करता है। data का अब एक [single source of truth](https://en.wikipedia.org/wiki/Single_source_of_truth) है, और “योग update करना भूल गए” bugs की एक पूरी श्रेणी ग़ायब हो जाती है। Martin Fowler ने इसे *Refactoring* (2018) के दूसरे संस्करण में, data को व्यवस्थित करने पर अध्याय में जोड़ा।

## प्रेरणा

परिवर्तनशील data सामान्य business कोड में bugs के सबसे बड़े स्रोतों में से एक है। हर assignment एक स्थान है जहाँ program की state असंगत हो सकती है, और एक मान जितने अधिक स्थानों पर assign होता है, उसके बारे में तर्क करना उतना ही कठिन होता है। एक व्युत्पन्न variable एक मोड़ के साथ परिवर्तनशील data है: इसका सही मान अन्य data द्वारा पहले से पूरी तरह निर्धारित है, इसलिए इसमें हर assignment अनावश्यक काम है जो केवल ग़लत हो सकता है।

एक `items` array और एक `totalCents` field वाली एक shopping cart class की कल्पना करें। constructor योग को शून्य पर set करता है, `addItem` इसमें जोड़ता है, `removeItem` इससे घटाता है, और `changeQuantity` इसे अंतर से समायोजित करता है। यह तीन स्थान हैं जिन्हें items के साथ क़दम में रखना होगा, साथ ही हर भविष्य का method जो कोई जोड़ता है। जब एक सहकर्मी अब से छह महीने बाद `clear()` लिखता है और items को reset करता है लेकिन योग को नहीं, तो कुछ भी compile होने में विफल नहीं होता। एक ग्राहक बस एक ख़ाली cart देखता है जिसकी कीमत $42 है।

*Refactoring* में Fowler का तर्क यह है कि एक गणना data के अर्थ को स्पष्ट बनाती है और इस जोखिम को हटाती है कि संग्रहीत मान स्रोत से मेल खाने में विफल हो। `totalCents` नामक एक getter जिसकी body कहती है “मात्रा गुणा इकाई कीमत का योग” पाठक को ठीक-ठीक बताता है कि योग क्या है। उस नाम वाला एक field पाठक को केवल यह बताता है कि किसी को, कहीं, इसे सही रखना है।

विशिष्ट संकेत:

- एक field जो कई methods द्वारा “साथ में” update होता है जब भी कोई अन्य field बदलता है।
- “जब आप यह सूची बदलें तो count update करना याद रखें” जैसी टिप्पणियाँ।
- bugs जो एक सारांश के विवरण से असहमत होने के रूप में सामने आते हैं: दो अपठित संदेशों वाले एक inbox पर “3 अपठित” कहता एक badge।
- परीक्षण जो एक object सेट करते हैं और फिर इसके व्युत्पन्न field को भी set करना पड़ता है, या जो भूलने पर टूट जाते हैं।
- सामान्य रूप से [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/) smell, जहाँ आप assignments के scope और संख्या को छोटा करने की कोशिश कर रहे हैं।

एक महत्वपूर्ण अपवाद है, जिसे Fowler भी इंगित करते हैं। अगर स्रोत data अपरिवर्तनीय है, तो निर्माण पर एक बार गणना किया गया एक व्युत्पन्न मान बह नहीं सकता, क्योंकि जिस पर यह निर्भर करता है उसमें कुछ भी नहीं बदल सकता। उस मामले में व्युत्पन्न मान को एक field में रखना हानिरहित और कभी-कभी उपयोगी है। refactoring उन व्युत्पन्न मानों के बारे में है जिनके स्रोत चलते रहते हैं।

## प्रक्रिया

प्रक्रिया में तरकीब यह है कि उस पर भरोसा करने से पहले साबित करें कि गणना सही है, एक assertion का उपयोग करके जो संग्रहीत मान की गणना किए गए से तुलना करता है जब तक दोनों अभी भी मौजूद हैं।

1. **हर उस बिंदु की पहचान करें जहाँ variable update होता है।** अपने editor के “find all references” का उपयोग करें, और writes के लिए filter करें। अगर variable class के बाहर से लिखा गया एक public field है, तो पहले [वेरिएबल एनकैप्सुलेट करें](../वेरिएबल-एनकैप्सुलेट-करें/) लागू करें ताकि हर write एक स्थान से जाए। अगर एक variable का उपयोग एक से अधिक उद्देश्य के लिए होता है, तो उन्हें अलग करने के लिए [वेरिएबल विभाजित करें](../वेरिएबल-विभाजित-करें/) का उपयोग करें।
2. **एक function बनाएँ जो इसके स्रोतों से मान की गणना करता है।** इसका नाम इस अनुसार रखें कि मान का क्या मतलब है, न कि इसकी गणना कैसे होती है।
3. **[असर्शन लाएँ](../असर्शन-लाएँ/) का उपयोग करके जाँचें कि variable और गणना सहमत हैं** जहाँ भी variable पढ़ा जाता है। TypeScript में यह एक छोटा `assert` helper या Node का `node:assert` module हो सकता है।
4. **परीक्षण चलाएँ।** अगर एक assertion fire होता है, तो आपने या तो अपनी गणना में एक ग़लती पाई है या एक मौजूदा bug जहाँ संग्रहीत मान पहले से बहता है। किसी भी तरह, आगे जाने से पहले रुकें और इसे समझें। इस कदम पर एक छिपा bug पाना सामान्य है, और यह ठीक उस प्रकार का bug है जिसे यह refactoring ख़त्म करती है।
5. **variable के हर पाठक को नए function की एक call से बदलें।** अगर आपने गणना को उसी नाम के साथ एक getter बनाया, तो कई पाठक स्वचालित रूप से बदल जाते हैं।
6. **परीक्षण चलाएँ।**
7. **घोषणा और variable के हर update पर [डेड कोड हटाएँ](../डेड-कोड-हटाएँ/) लागू करें।** परीक्षण फिर से चलाएँ। commit करें।

अगर चरण 3 में assertion कभी उस production कोड में fire होता है जिसे आपने अस्थायी रूप से ship किया, तो यह भी मूल्यवान जानकारी है, लेकिन इस पूरे क्रम को एक अल्पकालिक branch के अंदर रखना और परीक्षणों पर निर्भर रहना बेहतर है।

## उदाहरण

एक warehouse सिस्टम कई bins में हर product के लिए stock track करता है। `StockLevel` class एक `onHand` field रखती है जिसे movement methods चलते-चलते update करते हैं।

```typescript
interface BinQuantity {
  binId: string;
  quantity: number;
}

export class StockLevel {
  private bins = new Map<string, number>();
  private onHand = 0; // must equal the sum of all bins

  constructor(readonly sku: string, initial: readonly BinQuantity[] = []) {
    for (const { binId, quantity } of initial) {
      this.bins.set(binId, quantity);
      this.onHand += quantity;
    }
  }

  receive(binId: string, quantity: number): void {
    this.bins.set(binId, (this.bins.get(binId) ?? 0) + quantity);
    this.onHand += quantity;
  }

  pick(binId: string, quantity: number): void {
    const current = this.bins.get(binId) ?? 0;
    if (quantity > current) throw new Error(`Bin ${binId} holds only ${current}`);
    this.bins.set(binId, current - quantity);
    this.onHand -= quantity;
  }

  transfer(fromBin: string, toBin: string, quantity: number): void {
    this.pick(fromBin, quantity);
    this.receive(toBin, quantity);
  }

  // Added later for cycle counts. Forgot to touch onHand.
  correctCount(binId: string, countedQuantity: number): void {
    this.bins.set(binId, countedQuantity);
  }

  get totalOnHand(): number {
    return this.onHand;
  }

  canFulfill(quantity: number): boolean {
    return this.onHand >= quantity;
  }
}
```

bug दिखाई देता है एक बार आप इसे खोजते हैं: `correctCount` एक bin बदलता है लेकिन `onHand` को अकेला छोड़ देता है। एक cycle count के 3 इकाइयाँ पाने के बाद जहाँ सिस्टम ने सोचा था कि 10 थीं, `canFulfill(8)` अभी भी हाँ कहता है, और एक order को ऐसे stock का वादा मिलता है जो मौजूद नहीं है।

**चरण 1 से 3: updates खोजें, गणना लिखें, और assert करें।** updates constructor, `receive`, और `pick` हैं (`transfer` उन दोनों से होकर जाता है)। गणना bins पर एक योग है। किसी भी पाठक को बदलने से पहले, हर read पर एक assertion जोड़ें।

```typescript
import assert from "node:assert/strict";

export class StockLevel {
  // ...fields and mutators unchanged...

  private calculatedOnHand(): number {
    let sum = 0;
    for (const quantity of this.bins.values()) sum += quantity;
    return sum;
  }

  get totalOnHand(): number {
    assert.equal(this.onHand, this.calculatedOnHand());
    return this.onHand;
  }

  canFulfill(quantity: number): boolean {
    assert.equal(this.onHand, this.calculatedOnHand());
    return this.onHand >= quantity;
  }
}
```

**चरण 4: परीक्षण चलाएँ।** अगर परीक्षण suite में `correctCount` के बाद एक stock जाँच का मामला है, तो assertion fire होता है और बहाव को उजागर करता है। अगर नहीं है, तो यह वह परीक्षण लिखने का एक अच्छा क्षण है। यह उस bug को प्रलेखित करता है जिसे आप refactoring के एक दुष्प्रभाव के रूप में ठीक करने वाले हैं। सख़्ती से कहें तो, इसे ठीक करना व्यवहार बदलता है; commit संदेश में ऐसा कहें ताकि कोई आश्चर्यचकित न हो।

**चरण 5 से 7: पाठकों को स्विच करें, फिर field हटाएँ।** एक बार हर पाठक गणना का उपयोग करता है, field और इसके updates मृत कोड हैं।

```typescript
interface BinQuantity {
  binId: string;
  quantity: number;
}

export class StockLevel {
  private readonly bins = new Map<string, number>();

  constructor(readonly sku: string, initial: readonly BinQuantity[] = []) {
    for (const { binId, quantity } of initial) this.bins.set(binId, quantity);
  }

  receive(binId: string, quantity: number): void {
    this.bins.set(binId, (this.bins.get(binId) ?? 0) + quantity);
  }

  pick(binId: string, quantity: number): void {
    const current = this.bins.get(binId) ?? 0;
    if (quantity > current) throw new Error(`Bin ${binId} holds only ${current}`);
    this.bins.set(binId, current - quantity);
  }

  transfer(fromBin: string, toBin: string, quantity: number): void {
    this.pick(fromBin, quantity);
    this.receive(toBin, quantity);
  }

  correctCount(binId: string, countedQuantity: number): void {
    this.bins.set(binId, countedQuantity);
  }

  get totalOnHand(): number {
    let sum = 0;
    for (const quantity of this.bins.values()) sum += quantity;
    return sum;
  }

  canFulfill(quantity: number): boolean {
    return this.totalOnHand >= quantity;
  }
}

// Usage
const level = new StockLevel("WIDGET-42", [
  { binId: "A-01", quantity: 6 },
  { binId: "B-07", quantity: 4 },
]);
level.transfer("A-01", "B-07", 2);
level.correctCount("B-07", 3); // cycle count found less than expected
console.log(level.totalOnHand); // 7
console.log(level.canFulfill(8)); // false
```

हर mutator अब एक काम करता है। एक नया movement प्रकार जोड़ना, जैसे `scrap` या `returnToVendor`, योग को नहीं तोड़ सकता, क्योंकि तोड़ने के लिए कोई योग नहीं है। class भी छोटी है, और “on hand” का अर्थ एक getter में लिखा गया है।

### एक भिन्नता: अपरिवर्तनीय inputs से व्युत्पन्न

कभी-कभी स्रोत एक मान है जो निर्माण के बाद कभी नहीं बदलता, उदाहरण के लिए storage से load किया गया एक invoice snapshot। तब constructor में एक बार set किया गया एक व्युत्पन्न field सुरक्षित है:

```typescript
export class InvoiceSnapshot {
  readonly totalCents: number;

  constructor(readonly lines: readonly { amountCents: number }[]) {
    this.totalCents = lines.reduce((sum, line) => sum + line.amountCents, 0);
  }
}
```

`readonly` arrays और fields के साथ, TypeScript स्वयं invariant की रक्षा करता है। आप इसे अकेला छोड़ सकते हैं, या ऐसे व्युत्पन्न मानों को [फ़ंक्शन को ट्रांसफ़ॉर्म में मिलाएँ](../फ़ंक्शन-को-ट्रांसफ़ॉर्म-में-मिलाएँ/) के साथ थोक में उत्पन्न कर सकते हैं, जो स्रोत data से एक समृद्ध read-only record बनाता है।

## कब उपयोग करें

- **जब एक फ़ील्ड उस डेटा के समानांतर बनाए रखा जाता है जिसका यह सारांश देता है।** योग, गिनती, इज़एम्प्टी या हैज़एरर्स जैसे फ़्लैग, “अंतिम अपडेट” मान जो एक सूची में सबसे नई प्रविष्टि को दर्शाते हैं।
- **जब आपने एक ऐसा बग देखा है, या कल्पना कर सकते हैं, जहाँ सारांश विवरण से असहमत है।** वह बग हर नए म्यूटेटर के साथ दोहराएगा जब तक संग्रहीत प्रति चली न जाए।
- **जब कई मेथड में वही “और एक्स भी अपडेट करें” पंक्ति है।** वह दोहराव एक व्युत्पन्न मान रखने की लागत है, हर राइट पर चुकाई जाती है।
- **जब आप परिवर्तनशील स्टेट के दायरे को कम कर रहे हैं** एक बड़े बदलाव से पहले, जैसे एक क्लास को अपरिवर्तनीय बनाना या इसे एक मॉड्यूल सीमा के पार ले जाना।
- **जब गणना इस अनुपात में सस्ती है कि इसे कितनी बार पढ़ा जाता है।** हर रीड पर कुछ दर्जन आइटम्स का योग लगभग हर एप्लिकेशन में नगण्य है।

## कब उपयोग न करें

- **जब गणना वास्तव में महँगी है और एक hot path पर पढ़ी जाती है,** और एक profiler इसकी पुष्टि करता है। हर page view पर एक मिलियन ledger प्रविष्टियों का योग एक वास्तविक लागत है। तब एक संग्रहीत मान रखें, लेकिन cache को स्पष्ट बनाएँ: इसकी एक स्थान पर गणना करें, इसे एक स्थान पर अमान्य करें, और एक अपरिवर्तनीय स्रोत पर keyed [मेमोइज़ेशन](../मेमोइज़ेशन/) पर विचार करें, या एक version counter जिसकी cache जाँच करता है।
- **जब स्रोत data अपरिवर्तनीय है।** उस data से एक बार गणना किया गया मान जो बदल नहीं सकता बह नहीं सकता। refactoring कुछ नहीं ख़रीदती।
- **जब “व्युत्पन्न” मान वास्तव में इतिहास का एक record है।** transactions लागू करने से परिणामी एक account balance व्युत्पन्न दिख सकता है, लेकिन अगर पुराने transactions एक नीति के अंतर्गत संग्रहीत, छाँटे, या सुधारे जाते हैं, तो संग्रहीत balance अपने आप में एक तथ्य बन जाता है। इसे उस data पर एक query से न बदलें जिसे आप अब नहीं रखते।
- **जब स्रोत किसी अन्य process या सर्विस में रहता है।** हर read पर एक remote API call करके एक order count की पुनः गणना एक consistency bug को latency और availability समस्याओं से बदलती है। एक स्पष्ट update तंत्र के साथ एक जानबूझकर cached या denormalized प्रति वहाँ बेहतर design है।
- **जब variable querying के लिए एक database में संग्रहीत है।** sorting या indexing के लिए उपयोग किया जाने वाला एक denormalized column एक persistence design विकल्प है, एक class-स्तरीय variable नहीं। इसे computed columns, triggers, या [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/) जैसे database tools के साथ व्यवहार करें, इस refactoring के साथ नहीं।

## उलटी रीफ़ैक्टरिंग

Fowler एक उलटा नाम नहीं देते। उलटी चाल, इसकी पुनः गणना से बचने के लिए एक गणना किए गए मान को संग्रहीत करना, caching है। जब आपको इसकी ज़रूरत हो, तो इसे एक refactoring के बजाय एक स्पष्ट invalidation कहानी के साथ एक प्रदर्शन optimization मानें, और गणना को आसपास रखें ताकि आप परीक्षणों में cache के विरुद्ध assert कर सकें।

## संबंधित पैटर्न

- [टेम्प को क्वेरी से बदलें](../टेम्प-को-क्वेरी-से-बदलें/): एक अकेले function के scope पर वही विचार, एक local variable को एक call में बदलना।
- [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/): वह code smell जिसे यह refactoring अनावश्यक assignments हटाकर कम करती है।
- [असर्शन लाएँ](../असर्शन-लाएँ/): सुरक्षा कदम जो इसे हटाने से पहले साबित करता है कि गणना संग्रहीत मान से मेल खाती है।
- [डेड कोड हटाएँ](../डेड-कोड-हटाएँ/): अंतिम कदम, field और इसके updates को हटाना।
- [वेरिएबल एनकैप्सुलेट करें](../वेरिएबल-एनकैप्सुलेट-करें/): एक तैयारी कदम जब व्युत्पन्न मान इसकी class के बाहर से लिखा जाता है।
- [वेरिएबल विभाजित करें](../वेरिएबल-विभाजित-करें/): यह तय करने से पहले कि क्या कोई भी व्युत्पन्न है, दो उद्देश्यों के लिए उपयोग किए गए एक variable को सुलझाएँ।
- [फ़ंक्शन को ट्रांसफ़ॉर्म में मिलाएँ](../फ़ंक्शन-को-ट्रांसफ़ॉर्म-में-मिलाएँ/): read-only data से एक बार गणना किए गए व्युत्पन्न मानों के लिए एक घर।
- [मेमोइज़ेशन](../मेमोइज़ेशन/): अनुशासित विकल्प जब गणना दोहराने के लिए बहुत महँगी है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 9, “Organizing Data”, में इसकी प्रक्रिया और उदाहरणों के साथ Replace Derived Variable with Query शामिल है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Replace Derived Variable with Query”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/replaceDerivedVariableWithQuery.html>
- Martin Fowler, “Changes for the 2nd Edition of Refactoring”, martinfowler.com। दूसरे संस्करण में नई refactorings सूचीबद्ध करता है। <https://martinfowler.com/articles/refactoring-2nd-changes.html>
- Bertrand Meyer, *Object-Oriented Software Construction*, दूसरा संस्करण, Prentice Hall, 1997। Uniform Access Principle, जो एक संग्रहीत field को callers बदले बिना एक गणना की गई query बनने देता है।
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004। एक class की state handling बदलने से पहले इसे परीक्षण के अंतर्गत लाना।
- Wikipedia, “Single source of truth”। <https://en.wikipedia.org/wiki/Single_source_of_truth>
- Wikipedia, “Database normalization”। अनावश्यक data संग्रहीत न करने का वही सिद्धांत, schemas पर लागू। <https://en.wikipedia.org/wiki/Database_normalization>
