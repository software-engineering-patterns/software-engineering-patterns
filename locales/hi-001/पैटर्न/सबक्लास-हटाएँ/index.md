---
title: सबक्लास हटाएँ
slug: सबक्लास-हटाएँ
category: refactorings
kind: refactoring
summary: उन subclasses को जो अब पर्याप्त विशिष्ट व्यवहार नहीं ले जातीं superclass पर एक field से बदलें, ताकि भिन्नता एक type के बजाय data बन जाए।
aliases:
  - सबक्लास हटाएँ
  - सबक्लास को फ़ील्ड्स से बदलें
  - Remove Subclass
  - Replace Subclass with Fields
tags:
  - refactoring
  - inheritance
  - simplification
related:
  - टाइप-कोड-को-सबक्लास-से-बदलें
  - पदानुक्रम-को-समेटें
  - कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें
  - आलसी-एलिमेंट
  - अनुमानित-सामान्यता
  - फ़ंक्शन-निकालें
  - क्लास-इनलाइन-करें
---
# सबक्लास हटाएँ

## सारांश

Remove Subclass subclasses का एक समूह लेता है जो केवल थोड़े data में भिन्न हैं, या बिल्कुल नहीं, और उन्हें superclass पर एक field से बदलता है। वह भिन्नता जो “यह कौन सी class है?” के रूप में व्यक्त होती थी “यह field कौन सा मान रखता है?” बन जाती है। Martin Fowler की *Refactoring* के पहले संस्करण में इसे Replace Subclass with Fields कहा गया था; दूसरे संस्करण ने इसका नाम बदला और इसे [टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/) का उलटा बनाया।

## प्रेरणा

subclasses, वह उपकरण जो [inheritance](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) आपको देता है, व्यवहार में भिन्नता व्यक्त करने का एक अच्छा तरीका हैं। वे data में भिन्नता व्यक्त करने का एक भारी तरीका हैं। हर subclass एक type है जिसे पाठकों को खोजना, समझना, और ध्यान में रखना होता है, और एक hierarchy लोगों को यह विश्वास करने के लिए आमंत्रित करता है कि प्रकार अलग व्यवहार करते हैं। जब वे नहीं करते, तो hierarchy भ्रमित करता है।

subclasses कुछ सामान्य तरीकों से खोखली हो जाती हैं:

- **वे ज़रूरत से पहले बनाई गई थीं।** किसी ने उम्मीद की थी कि हर प्रकार अपने नियम विकसित करेगा, और ऐसा कभी नहीं हुआ। यह [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) है।
- **उनका व्यवहार दूर चला गया।** एक refactoring ने दिलचस्प तर्क को एक सर्विस, एक policy object, या एक lookup table में ले जाया, हर subclass को एक getter के साथ छोड़ते हुए जो एक constant return करता है।
- **वे अब configuration में भिन्न हैं, कोड में नहीं।** business लोग एक admin screen के ज़रिए एक नया प्रकार जोड़ना चाहते हैं। अगर हर प्रकार एक class है, तो हर नया प्रकार एक deployment है।

तीनों मामलों में subclasses एक [आलसी एलिमेंट](../आलसी-एलिमेंट/) हैं: संरचना जिसे समझने में जितनी लागत लगती है उससे कम यह वापस देती है। दूसरे संस्करण में Fowler का अपना उदाहरण `Male` और `Female` subclasses वाली एक `Person` class है जो केवल एक gender code का उत्तर देती हैं; subclasses वह कुछ नहीं करतीं जो एक field नहीं कर सकता।

बिंदु यह नहीं है कि inheritance बुरा है। यह है कि कोड का आकार भिन्नता के आकार से मेल खाना चाहिए। अगर प्रकार इसमें भिन्न हैं कि वे क्या *करते* हैं, तो subclasses फ़िट होती हैं। अगर वे केवल इसमें भिन्न हैं कि वे क्या *हैं*, तो एक field फ़िट होता है। Remove Subclass वह तरीका है जिससे आप पहले आकार से दूसरे में जाते हैं जब भिन्नता आपके नीचे बदल गई है।

## प्रक्रिया

ये कदम Fowler के दूसरे संस्करण का पालन करते हैं। हर एक के बाद परीक्षण करें।

1. **subclass निर्माण को factory functions में लपेटें।** हर subclass constructor पर [कंस्ट्रक्टर को फ़ैक्टरी फ़ंक्शन से बदलें](../कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें/) का उपयोग करें, ताकि callers अब `new DigitalProduct(...)` न कहें। अगर subclass का चुनाव एक conditional द्वारा किया जाता है (उदाहरण के लिए, एक record को parse करना), तो उस conditional को एक अकेले factory में ले जाएँ।
2. **type परीक्षणों को encapsulate करें।** अगर कोई कोड `instanceof` के साथ subclass जाँचता है, तो हर जाँच को एक अच्छे नाम वाले function में लपेटने के लिए [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) का उपयोग करें, फिर इसे superclass पर एक method (`isDigital()`) के रूप में ले जाएँ। अब hierarchy के बाहर कोई भी subclass नामों पर निर्भर नहीं करता।
3. **superclass पर एक field बनाएँ** भिन्नता का प्रतिनिधित्व करने के लिए। इसे constructor के ज़रिए initialize करें।
4. **उन methods को बदलें जो subclass को संदर्भित करते हैं** ताकि वे नए field का उपयोग करें। हर override किया गया getter जो एक constant return करता था field का एक read (या इसके द्वारा keyed एक lookup) बन जाता है।
5. **subclass हटाएँ।** factory को सही field मान के साथ superclass constructor को call करने के लिए update करें।
6. **परीक्षण करें।** हर subclass के लिए चरण 4 से 6 दोहराएँ।

चरण 2 वह है जिसे लोग छोड़ देते हैं और पछताते हैं। एक template, एक serializer, या एक analytics event में एक `instanceof` जाँच class के हटाए जाने के बाद केवल एक compile error के रूप में बचती है अगर आप भाग्यशाली हैं, और एक चुपचाप झूठी जाँच के रूप में अगर कोड untyped था।

## उदाहरण

एक online store में दो subclasses के साथ एक `Product` base class है। वर्षों पहले उनका अलग pricing तर्क था; वह तर्क अब एक tax सर्विस में रहता है। जो बचा है:

```typescript
export abstract class Product {
  constructor(
    readonly sku: string,
    readonly name: string,
    readonly priceCents: number,
  ) {}

  abstract get requiresShipping(): boolean;
  abstract get taxCategory(): "physical-goods" | "digital-services";
}

export class PhysicalProduct extends Product {
  constructor(sku: string, name: string, priceCents: number, readonly weightGrams: number) {
    super(sku, name, priceCents);
  }
  get requiresShipping(): boolean {
    return true;
  }
  get taxCategory(): "physical-goods" {
    return "physical-goods";
  }
}

export class DigitalProduct extends Product {
  get requiresShipping(): boolean {
    return false;
  }
  get taxCategory(): "digital-services" {
    return "digital-services";
  }
}

// Elsewhere in the checkout code
function shippingWeightGrams(cart: Product[]): number {
  return cart
    .filter((p): p is PhysicalProduct => p instanceof PhysicalProduct)
    .reduce((sum, p) => sum + p.weightGrams, 0);
}

const cart: Product[] = [
  new PhysicalProduct("MUG-01", "Ceramic mug", 1_250, 410),
  new DigitalProduct("EBK-22", "Brewing guide (PDF)", 900),
];
```

catalog टीम अब gift cards बेचना चाहती है, जो भौतिक हैं (वे ship होते हैं) लेकिन एक सर्विस की तरह taxed होते हैं। subclasses के साथ इसका मतलब एक तीसरी class है, और हर भविष्य के संयोजन का मतलब एक और।

**चरण 1: factories।** callers subclasses का नाम लेना बंद करते हैं।

```typescript
export function createPhysicalProduct(sku: string, name: string, priceCents: number, weightGrams: number): Product {
  return new PhysicalProduct(sku, name, priceCents, weightGrams);
}

export function createDigitalProduct(sku: string, name: string, priceCents: number): Product {
  return new DigitalProduct(sku, name, priceCents);
}
```

**चरण 2: type परीक्षण को encapsulate करें।** checkout में `instanceof` एक प्रश्न बन जाता है जिसका उत्तर product देता है।

```typescript
// On Product
get isShippable(): boolean {
  return this.requiresShipping;
}
```

`shippingWeightGrams` अब `p.isShippable` पर छानता है और `weightGrams` पढ़ता है, जिसे आप एक क्षण में ऊपर ले जाएँगे।

**चरण 3 से 5: fields subclasses को बदलते हैं।** दो स्वतंत्र तथ्य, “क्या यह ship होता है?” और “इस पर tax कैसे लगता है?”, दो fields बन जाते हैं। वज़न एक field के रूप में ऊपर जाता है जो उन चीज़ों के लिए शून्य है जो ship नहीं होतीं।

```typescript
type TaxCategory = "physical-goods" | "digital-services";
type Fulfillment = "ship" | "download";

interface ProductSpec {
  sku: string;
  name: string;
  priceCents: number;
  fulfillment: Fulfillment;
  taxCategory: TaxCategory;
  weightGrams?: number;
}

export class Product {
  readonly sku: string;
  readonly name: string;
  readonly priceCents: number;
  readonly fulfillment: Fulfillment;
  readonly taxCategory: TaxCategory;
  readonly weightGrams: number;

  constructor(spec: ProductSpec) {
    if (spec.fulfillment === "ship" && spec.weightGrams === undefined) {
      throw new Error(`Shippable product ${spec.sku} needs a weight`);
    }
    this.sku = spec.sku;
    this.name = spec.name;
    this.priceCents = spec.priceCents;
    this.fulfillment = spec.fulfillment;
    this.taxCategory = spec.taxCategory;
    this.weightGrams = spec.fulfillment === "ship" ? (spec.weightGrams ?? 0) : 0;
  }

  get isShippable(): boolean {
    return this.fulfillment === "ship";
  }
}

export function createPhysicalProduct(sku: string, name: string, priceCents: number, weightGrams: number): Product {
  return new Product({ sku, name, priceCents, weightGrams, fulfillment: "ship", taxCategory: "physical-goods" });
}

export function createDigitalProduct(sku: string, name: string, priceCents: number): Product {
  return new Product({ sku, name, priceCents, fulfillment: "download", taxCategory: "digital-services" });
}

function shippingWeightGrams(cart: readonly Product[]): number {
  return cart.filter((p) => p.isShippable).reduce((sum, p) => sum + p.weightGrams, 0);
}
```

और gift card अब एक नई class नहीं है। यह मानों का एक नया संयोजन है, जो उतनी ही आसानी से catalog database से आ सकता है:

```typescript
const cart = [
  createPhysicalProduct("MUG-01", "Ceramic mug", 1_250, 410),
  createDigitalProduct("EBK-22", "Brewing guide (PDF)", 900),
  new Product({
    sku: "GC-50",
    name: "Gift card, $50",
    priceCents: 5_000,
    fulfillment: "ship",
    taxCategory: "digital-services",
    weightGrams: 20,
  }),
];

console.log(shippingWeightGrams(cart)); // 430
```

ध्यान देने योग्य दो बातें। पहली, factories बच गईं। वे सस्ती हैं, वे सामान्य मामलों को प्रलेखित करती हैं, और उनका मतलब था कि subclasses के हटाने ने किसी caller को नहीं छुआ। दूसरी, subclasses को हटाने ने उजागर किया कि “भौतिक बनाम digital” वास्तव में दो स्वतंत्र आयाम थे। hierarchy ने उन्हें जोड़ दिया था; fields उन्हें अलग करते हैं। यह इस refactoring का एक बार-बार होने वाला, उपयोगी दुष्प्रभाव है।

## कब उपयोग करें

- **जब सबक्लासेस केवल उन गेटर्स को ओवरराइड करती हैं जो कॉन्स्टेंट रिटर्न करते हैं।** यह टाइप्स के रूप में सजा डेटा है।
- **जब नए प्रकार कॉन्फ़िगरेशन होने चाहिए।** अगर उत्पाद प्रबंधकों या ऑपरेटरों को डिप्लॉयमेंट के बिना प्रकार जोड़ने की ज़रूरत है, तो प्रकारों को डेटा होना होगा।
- **जब सबक्लासेस अटकलबाज़ी थीं।** हायरार्की उस विचलन के लिए डिज़ाइन किया गया था जो कभी नहीं आया।
- **जब व्यवहार पहले ही बाहर जा चुका है।** व्यवहार के एक सर्विस, एक पॉलिसी टेबल, या एक [स्ट्रैटेजी](../स्ट्रैटेजी/) ऑब्जेक्ट में जाने के बाद, सबक्लासेस अक्सर ख़ाली खोल होती हैं।
- **जब हायरार्की स्वतंत्र आयामों को जोड़ता है।** अगर आप स्वयं को एक शिप होने योग्य डिजिटल उत्पाद क्लास चाहते पाते हैं, तो हर आयाम के लिए अलग फ़ील्ड एक बेहतर मॉडल हैं।

## कब उपयोग न करें

- **जब subclasses अभी भी वास्तविक व्यवहार रखती हैं।** अगर `PhysicalProduct` आयामी वज़न की गणना करता है और `DigitalProduct` license keys उत्पन्न करता है, तो उन्हें हटाने का मतलब उस तर्क को नए field पर conditionals में धकेलना है, जो [दोहराए गए स्विच](../दोहराए-गए-स्विच/) smell है जिसे आपको फिर पूर्ववत करना होगा।
- **जब subclasses ऐसे fields ले जाती हैं जिनका दूसरों पर कोई अर्थ नहीं है।** उन्हें ऊपर ले जाने का मतलब है कि हर instance वैकल्पिक fields ले जाता है, और type system अब अमान्य states को नहीं रोकता। इसके बजाय एक discriminated union पर विचार करें।
- **जब बाहरी कोड subclass types पर निर्भर करता है।** एक public library API, class नाम द्वारा keyed एक serialization प्रारूप, या type द्वारा wired एक dependency injection container सभी को classes हटाने से पहले एक migration योजना की ज़रूरत है।
- **जब subclasses बिल्कुल किसी चीज़ में भिन्न नहीं हैं।** अगर एक subclass है जो कुछ नहीं जोड़ती और किसी type field की ज़रूरत नहीं है, तो आप [पदानुक्रम को समेटें](../पदानुक्रम-को-समेटें/) चाहते हैं, जो एक field प्रस्तुत किए बिना classes को मिलाता है।

## उलटी रीफ़ैक्टरिंग

[टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/) उलटा है। एक system के जीवन में आगे-पीछे जाने की उम्मीद करें: एक प्रकार जो एक field के रूप में शुरू होता है एक subclass अर्जित करता है जब इसका व्यवहार बढ़ता है, और एक subclass जिसका व्यवहार कहीं और चला जाता है वापस एक field बन जाती है।

## संबंधित पैटर्न

- [टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/): उलटा, एक type field को subclasses में पदोन्नत करना जब व्यवहार भिन्न होने लगता है।
- [पदानुक्रम को समेटें](../पदानुक्रम-को-समेटें/): एक subclass को उसके parent में मिलाता है जब वे अब भिन्न नहीं हैं; Remove Subclass तब के लिए है जब अंतर data के रूप में बचता है।
- [कंस्ट्रक्टर को फ़ैक्टरी फ़ंक्शन से बदलें](../कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें/): पहला कदम, ताकि subclasses हटाना callers को न तोड़े।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): `instanceof` जाँचों को superclass पर ले जाने से पहले लपेटने के लिए उपयोग किया जाता है।
- [आलसी एलिमेंट](../आलसी-एलिमेंट/): एक ऐसी class की smell जो स्वयं को उचित ठहराने के लिए बहुत कम करती है।
- [अनुमानित सामान्यता](../अनुमानित-सामान्यता/): उन subclasses के पीछे की smell जो एक ऐसे भविष्य के लिए जोड़ी गईं जो कभी नहीं आया।
- [क्लास इनलाइन करें](../क्लास-इनलाइन-करें/): एक delegate object के लिए समान चाल जो अब अपना भार नहीं उठाता।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 12, “Dealing with Inheritance”, में Remove Subclass शामिल है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Remove Subclass”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/removeSubclass.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। वही refactoring अपने मूल नाम, Replace Subclass with Fields, के अंतर्गत।
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। class inheritance बनाम object composition पर परिचय की चर्चा।
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। चर्चा करता है कि patterns से कब दूर जाना है, अति-इंजीनियर hierarchies सहित।
- TypeScript Handbook, “Narrowing”, discriminated-union विकल्प के लिए जब variants अलग fields ले जाते हैं। <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, “Inheritance (object-oriented programming)”। <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
