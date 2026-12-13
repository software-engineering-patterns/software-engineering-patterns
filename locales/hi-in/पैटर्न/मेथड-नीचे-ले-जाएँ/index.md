---
title: मेथड नीचे ले जाएँ
slug: मेथड-नीचे-ले-जाएँ
category: refactorings
kind: refactoring
summary: एक method को एक superclass से उस एक subclass, या कुछ subclasses, में ले जाएँ जिन्हें वास्तव में इसकी ज़रूरत है, ताकि parent उस व्यवहार का वादा करना बंद करे जो उसके अधिकांश बच्चे प्रदान नहीं कर सकते।
aliases:
  - मेथड को नीचे धकेलें
  - Push Down Method
tags:
  - refactoring
  - inheritance
  - cohesion
  - object-oriented
related:
  - मेथड-ऊपर-ले-जाएँ
  - फ़ील्ड-नीचे-ले-जाएँ
  - अस्वीकृत-विरासत
  - लिस्कोव-प्रतिस्थापन-सिद्धांत
  - कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें
  - सुपरक्लास-निकालें
  - सबक्लास-हटाएँ
  - सबक्लास-को-डेलिगेट-से-बदलें
---
# मेथड नीचे ले जाएँ

## सारांश

Push Down Method एक method को एक superclass से बाहर और उस subclass, या subclasses, में ले जाता है जहाँ यह प्रासंगिक है। hierarchy में बाक़ी सब इसे inherit करना बंद कर देता है। यह [मेथड ऊपर ले जाएँ](../मेथड-ऊपर-ले-जाएँ/) का उलटा है, और यह वह तरीका है जिससे आप एक ऐसी superclass को ठीक करते हैं जिसने ऐसा व्यवहार जमा किया है जिसका केवल एक प्रकार का बच्चा वास्तव में समर्थन करता है। Martin Fowler के शब्दों में, यह [अस्वीकृत विरासत](../अस्वीकृत-विरासत/) smell के मुख्य इलाजों में से एक है।

## प्रेरणा

एक superclass पर एक method एक वादा करता है: हर subclass का हर instance यह कर सकता है। जब वह वादा झूठा है, तो hierarchy झूठ बोलने लगता है। आप इसे कुछ पहचानने योग्य तरीकों से देखते हैं:

- एक subclass method को केवल “not supported” throw करने, एक dummy मान return करने, या कुछ न करने के लिए override करती है।
- callers method को call करने से पहले `instanceof` (या एक type code) के साथ concrete type जाँचते हैं, क्योंकि वे जानते हैं कि यह केवल एक प्रकार के object के लिए अर्थपूर्ण है।
- method की body उन fields को पढ़ती है जो केवल एक subclass के लिए set हैं और बाक़ी के लिए `undefined` या शून्य हैं।
- दस्तावेज़ीकरण parent पर घोषित एक method के बगल में “इसे केवल X पर call करें” कहता है।

ये संकेत हैं कि method बहुत ऊँचा बैठा है। यह शायद उस समय एक उचित कारण से वहाँ पहुँचा: superclass पहले लिखी गई थी, जब केवल एक प्रकार का object था, या किसी ने इसे इस प्रत्याशा में ऊपर खींचा कि अन्य subclasses को इसकी ज़रूरत होगी। फिर hierarchy एक अलग दिशा में बढ़ा।

इसे छोड़ने की लागत वास्तविक है। हर subclass लेखक को एक ऐसे method के बारे में सोचना पड़ता है जो लागू नहीं होता। एक superclass संदर्भ रखने वाला हर caller इसे call कर सकता है और एक compile error के बजाय run time पर बकवास या एक exception पा सकता है। और [लिस्कोव प्रतिस्थापन सिद्धांत](../लिस्कोव-प्रतिस्थापन-सिद्धांत/) एक शांत तरीके से टूटता है: एक subclass जो एक inherited method से throw करती है अपने parent के लिए प्रतिस्थापनीय नहीं है।

Push Down Method type system को सच बताने देता है। एक बार method subclass पर रहता है, compiler आपको इसे केवल उस subclass type के संदर्भ पर call करने देता है। वे callers जो run time पर जाँचते थे अब पहले type को संकीर्ण करते हैं, जो TypeScript `instanceof` और discriminated unions के साथ स्वाभाविक रूप से करता है।

Fowler एक महत्वपूर्ण चेतावनी जोड़ते हैं: यह refactoring तब काम करती है जब callers पहले से जानते हैं कि वे एक विशेष subclass से निपट रहे हैं। अगर callers superclass संदर्भों पर method invoke करते हैं और हर subclass के कुछ उपयुक्त करने पर निर्भर करते हैं, भले ही “उपयुक्त” का मतलब “कुछ नहीं” हो, तो method एक polymorphic अनुबंध का भाग है। उस मामले में आप Push Down Method के बजाय [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/) चाहते हैं, संभवतः superclass में एक समझदार डिफ़ॉल्ट के साथ।

## प्रक्रिया

1. **method के हर caller को खोजें** और नोट करें कि हर एक इसे किस static type के ज़रिए call करता है। वे callers जो पहले से एक subclass type रखते हैं अप्रभावित हैं। वे callers जो एक superclass type रखते हैं उन्हें इसे संकीर्ण करने की ज़रूरत होगी।
2. **method को हर उस subclass में copy करें जिसे इसकी ज़रूरत है।** अगर method उन superclass members का उपयोग करता है जो `private` हैं, तो उन्हें `protected` बनाएँ, या उन्हें भी नीचे धकेलें।
3. **method को superclass से हटाएँ।** अगर अन्य superclass methods इसे call करते हैं, तो आप इसे सीधे नहीं हटा सकते; या तो उन methods को भी नीचे धकेलें, या एक `abstract` घोषणा छोड़ें और पुनर्विचार करें कि क्या यह वास्तव में सही refactoring है।
4. **compile करें।** TypeScript में, एक superclass संदर्भ के ज़रिए हर call अब type-check में विफल होती है। वह सूची आपकी काम की queue है। हर एक के लिए, type को संकीर्ण करें (`if (item instanceof PhysicalProduct)`) या variable का घोषित type बदलें अगर caller के हाथ में हमेशा subclass था।
5. **method को किसी भी ऐसे subclass से हटाएँ जिसे इसकी ज़रूरत नहीं है,** उन overrides सहित जो throw करते थे या एक dummy मान return करते थे।
6. **परीक्षण चलाएँ।**

इसे प्रति subclass करें: पहली subclass में copy करें, परीक्षण चलाएँ, फिर अगली। चरण 3 के बाद compiler errors मुख्य सुरक्षा जाल हैं, इसलिए यह refactoring सादे JavaScript की तुलना में `strict` mode के साथ TypeScript में कहीं अधिक सुरक्षित है।

## उदाहरण

एक online store भौतिक सामान और digital downloads बेचता है। `Product` class तब लिखी गई थी जब store केवल भौतिक सामान बेचता था, और यह अभी भी shipping तर्क ले जाती है।

```typescript
abstract class Product {
  constructor(
    readonly sku: string,
    readonly name: string,
    readonly priceCents: number,
  ) {}

  shippingWeightGrams(): number {
    throw new Error("override in subclass");
  }

  requiresHazmatLabel(): boolean {
    return false;
  }
}

class PhysicalProduct extends Product {
  constructor(
    sku: string,
    name: string,
    priceCents: number,
    readonly weightGrams: number,
    readonly packagingGrams: number,
    readonly containsLithiumBattery: boolean,
  ) {
    super(sku, name, priceCents);
  }

  override shippingWeightGrams(): number {
    return this.weightGrams + this.packagingGrams;
  }

  override requiresHazmatLabel(): boolean {
    return this.containsLithiumBattery;
  }
}

class DigitalProduct extends Product {
  constructor(sku: string, name: string, priceCents: number, readonly downloadUrl: string) {
    super(sku, name, priceCents);
  }

  override shippingWeightGrams(): number {
    return 0;
  }
}

// A caller in the fulfillment service
function buildParcel(items: Product[]) {
  const shippable = items.filter((i) => !(i instanceof DigitalProduct));
  return {
    weightGrams: shippable.reduce((sum, i) => sum + i.shippingWeightGrams(), 0),
    hazmat: shippable.some((i) => i.requiresHazmatLabel()),
  };
}
```

सभी संकेत यहाँ हैं। `DigitalProduct` एक अर्थहीन शून्य return करने के लिए `shippingWeightGrams` को override करता है। superclass body throw करती है। और एकमात्र caller किसी भी method को call करने से पहले type द्वारा digital products को छानता है, इसलिए polymorphism का वास्तव में कभी उपयोग नहीं होता।

**चरण 1 और 2।** दोनों methods के callers fulfillment सर्विस और warehouse picking report में हैं। `PhysicalProduct` के पास पहले से पूर्ण कार्यान्वयन हैं, इसलिए copy करने के लिए कुछ नहीं है; इसके overrides एकमात्र परिभाषाएँ बन जाते हैं।

**चरण 3: methods को superclass से हटाएँ, और `override` हटाएँ।**

```typescript
abstract class Product {
  constructor(
    readonly sku: string,
    readonly name: string,
    readonly priceCents: number,
  ) {}
}

class PhysicalProduct extends Product {
  constructor(
    sku: string,
    name: string,
    priceCents: number,
    readonly weightGrams: number,
    readonly packagingGrams: number,
    readonly containsLithiumBattery: boolean,
  ) {
    super(sku, name, priceCents);
  }

  shippingWeightGrams(): number {
    return this.weightGrams + this.packagingGrams;
  }

  requiresHazmatLabel(): boolean {
    return this.containsLithiumBattery;
  }
}

class DigitalProduct extends Product {
  constructor(sku: string, name: string, priceCents: number, readonly downloadUrl: string) {
    super(sku, name, priceCents);
  }
}
```

**चरण 4: उन callers को ठीक करें जिन्हें compiler चिह्नित करता है।** `buildParcel` compile होने में विफल होता है, क्योंकि एक नकारे गए `instanceof` के साथ `filter` अभी भी `Product[]` return करता है। filter को एक [type guard](https://www.typescriptlang.org/docs/handbook/2/narrowing.html) से बदलें जो वह चुनता है जो आप चाहते हैं बजाय उसे बाहर करने के जो आप नहीं चाहते:

```typescript
function buildParcel(items: readonly Product[]) {
  const shippable = items.filter((i): i is PhysicalProduct => i instanceof PhysicalProduct);
  return {
    weightGrams: shippable.reduce((sum, i) => sum + i.shippingWeightGrams(), 0),
    hazmat: shippable.some((i) => i.requiresHazmatLabel()),
  };
}

// Usage
const cart: Product[] = [
  new PhysicalProduct("CHG-65W", "65W USB-C charger", 3_999, 180, 60, false),
  new PhysicalProduct("PWR-20K", "20,000 mAh power bank", 5_499, 410, 90, true),
  new DigitalProduct("EBK-TS5", "TypeScript in Depth (ebook)", 2_900, "https://downloads.example.com/ebk-ts5"),
];

console.log(buildParcel(cart)); // { weightGrams: 740, hazmat: true }
```

नया filter पुराने से types से परे एक कारण से बेहतर है। जब store अगली तिमाही में एक gift card class जोड़ता है, तो पुराना `!(i instanceof DigitalProduct)` filter gift cards को parcel builder तक जाने देता, जहाँ वे superclass के `shippingWeightGrams` से throw करते। नया filter केवल वह स्वीकार करता है जिसे यह संभाल सकता है।

**चरण 5।** `DigitalProduct` का शून्य-वज़न override पहले ही चला गया है। परीक्षण चलाएँ।

## कब उपयोग करें

- **जब एक सुपरक्लास मेथड केवल एक सबक्लास या उनमें से एक अल्पसंख्यक के लिए प्रासंगिक है।** मेथड का स्वाभाविक घर वहाँ है जहाँ इसका कुछ अर्थ है।
- **जब सबक्लासेस एक इनहेरिटेड मेथड को थ्रो करने, एक डमी रिटर्न करने, या कुछ न करने के लिए ओवरराइड करती हैं।** यह [अस्वीकृत विरासत](../अस्वीकृत-विरासत/) है, और मेथड को नीचे धकेलना विरासत को हटाता है।
- **जब कॉलर्स कॉल करने से पहले कंक्रीट टाइप जाँचते हैं।** अगर हर कॉलर पहले से इंस्टेंसऑफ़ या एक टाइप कोड के साथ संकीर्ण करता है, तो मेथड वास्तव में पॉलीमॉर्फ़िक नहीं है, और पैरेंट पर इसकी घोषणा भ्रामक है।
- **जब मेथड उन फ़ील्ड्स को पढ़ता है जिन्हें केवल एक सबक्लास सेट करती है।** मेथड को नीचे धकेलें, फिर [फ़ील्ड नीचे ले जाएँ](../फ़ील्ड-नीचे-ले-जाएँ/) के साथ फ़ील्ड को नीचे धकेलें।
- **एक समयपूर्व पुल अप मेथड के बाद सफ़ाई करते समय।** इस उम्मीद में ऊपर खींचा गया व्यवहार कि अन्य सबक्लासेस को इसकी ज़रूरत होगी, जो कभी नहीं हुई, वापस नीचे होना चाहिए।

## कब उपयोग न करें

- **जब callers polymorphism पर निर्भर करते हैं।** अगर कोड superclass type के ज़रिए subclasses के एक मिश्रण पर method को call करता है और हर एक से अपना काम करने की उम्मीद करता है, तो method अनुबंध का भाग है। इसे superclass पर रखें, संभवतः `abstract` के रूप में, और [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/) देखें। “करने को कुछ नहीं” मामलों के लिए, एक superclass डिफ़ॉल्ट या एक [नल ऑब्जेक्ट](../नल-ऑब्जेक्ट/) callers को संकीर्ण करने के लिए मजबूर करने से साफ़ है।
- **जब method एक प्रकाशित interface का भाग है।** एक superclass से एक public method हटाना जिसके विरुद्ध अन्य टीमें या library उपयोगकर्ता program करते हैं एक breaking बदलाव है। पहले deprecate करें।
- **जब कई subclasses को इसकी ज़रूरत है और एक को नहीं।** एक method को दस में से नौ subclasses में नीचे धकेलना इसे नौ बार दोहराता है। नौ के लिए एक मध्यवर्ती superclass पसंद करें, या पूछें कि क्या अलग वाला hierarchy में होना भी चाहिए।
- **जब अन्य superclass methods इसे call करते हैं।** अगर superclass का अपना तर्क method पर निर्भर करता है, तो इसे नीचे धकेलना parent को तोड़ता है। या तो parent design एक [टेम्पलेट मेथड](../टेम्पलेट-मेथड/) है और method एक abstract कदम होना चाहिए, या call करने वाले कोड को भी जाना होगा।
- **जब वास्तविक समस्या स्वयं inheritance है।** अगर एक subclass कई inherited members को अस्वीकार करती है, तो उन्हें एक-एक करके नीचे धकेलना लक्षणों का इलाज करता है। [सबक्लास को डेलिगेट से बदलें](../सबक्लास-को-डेलिगेट-से-बदलें/) या [सुपरक्लास को डेलिगेट से बदलें](../सुपरक्लास-को-डेलिगेट-से-बदलें/) ईमानदार समाधान हो सकते हैं।

## उलटी रीफ़ैक्टरिंग

[मेथड ऊपर ले जाएँ](../मेथड-ऊपर-ले-जाएँ/) उलटा है। इसका उपयोग करें जब कई subclasses एक method की समान प्रतियाँ ले जाती हैं जो उन सभी का है। जैसे-जैसे एक hierarchy विकसित होता है दोनों को अक्सर आगे-पीछे लागू किया जाता है; हर बार निर्णायक प्रश्न यह है कि क्या हर subclass वास्तव में व्यवहार का समर्थन करती है।

## संबंधित पैटर्न

- [मेथड ऊपर ले जाएँ](../मेथड-ऊपर-ले-जाएँ/): उलटा; व्यवहार को ऊपर ले जाएँ जब हर subclass इसे साझा करती है।
- [फ़ील्ड नीचे ले जाएँ](../फ़ील्ड-नीचे-ले-जाएँ/): state प्रतिरूप, आमतौर पर field का उपयोग करने वाले methods को नीचे धकेलने के ठीक बाद लागू किया जाता है।
- [अस्वीकृत विरासत](../अस्वीकृत-विरासत/): वह code smell जिसका यह refactoring सबसे अधिक बार इलाज करती है।
- [लिस्कोव प्रतिस्थापन सिद्धांत](../लिस्कोव-प्रतिस्थापन-सिद्धांत/): inherited methods से throw करने वाली subclasses इसका उल्लंघन करती हैं; method को नीचे धकेलना प्रतिस्थापनीयता बहाल करता है।
- [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/): विकल्प जब callers वास्तव में चाहते हैं कि हर subclass प्रतिक्रिया दे।
- [सबक्लास हटाएँ](../सबक्लास-हटाएँ/): अगर methods को नीचे धकेलना एक subclass को कुछ भी विशिष्ट के बिना छोड़ता है, तो विचार करें कि क्या इसे मौजूद होना चाहिए।
- [सबक्लास को डेलिगेट से बदलें](../सबक्लास-को-डेलिगेट-से-बदलें/): जब subclass संबंध स्वयं अस्वीकृत व्यवहार का कारण बन रहा है।
- [सुपरक्लास निकालें](../सुपरक्लास-निकालें/): कभी-कभी सही चाल उन subclasses के लिए एक नया मध्यवर्ती parent है जो method साझा करती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 12, “Dealing with Inheritance”। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Push Down Method”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/pushDownMethod.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल Push Down Method प्रविष्टि और Refused Bequest smell।
- Barbara Liskov और Jeannette Wing, “A Behavioral Notion of Subtyping”, *ACM Transactions on Programming Languages and Systems*, 16(6), 1994। प्रतिस्थापनीयता तर्क का औपचारिक आधार। <https://doi.org/10.1145/197320.197383>
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002। Liskov Substitution Principle पर अध्याय दिखाता है कि वे methods जो एक subtype में फ़िट नहीं होते run-time आश्चर्य कैसे उत्पन्न करते हैं।
- TypeScript Handbook, “Narrowing”, `instanceof` narrowing और उपयोगकर्ता-परिभाषित type guards को कवर करते हुए। <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, “Liskov substitution principle”। <https://en.wikipedia.org/wiki/Liskov_substitution_principle>
