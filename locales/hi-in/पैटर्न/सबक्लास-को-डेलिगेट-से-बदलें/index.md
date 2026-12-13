---
title: सबक्लास को डेलिगेट से बदलें
slug: सबक्लास-को-डेलिगेट-से-बदलें
category: refactorings
kind: refactoring
summary: एक subclass के व्यवहार को एक अलग delegate object में ले जाएँ जिसे पूर्व superclass रखती है, ताकि भिन्नता runtime पर बदल सके और अन्य भिन्नताओं के साथ जुड़ सके।
aliases:
  - सबक्लास को डेलीगेट से बदलें
  - Replace Subclass with Delegate
tags:
  - refactoring
  - inheritance
  - composition
  - delegation
related:
  - सुपरक्लास-को-डेलिगेट-से-बदलें
  - इनहेरिटेंस-के-बजाय-कंपोज़िशन
  - डेलिगेशन
  - टाइप-कोड-को-सबक्लास-से-बदलें
  - कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें
  - फ़ंक्शन-स्थानांतरित-करें
  - स्ट्रैटेजी
  - स्टेट
---
# सबक्लास को डेलिगेट से बदलें

## सारांश

Replace Subclass with Delegate उस व्यवहार को लेता है जिसे एक subclass जोड़ती या override करती है और इसे एक अलग object, delegate, में ले जाता है, जिसे superclass एक field में रखती है। वे instances जो पहले subclass के रूप में बनाए जाते थे अब एक जुड़े delegate के साथ superclass के रूप में बनाए जाते हैं। भिन्नता एक object की class के बारे में एक निश्चित तथ्य होना बंद कर देती है और एक भाग बन जाती है जिसे आप बदल, जोड़, या संयोजित कर सकते हैं। Martin Fowler ने इसे *Refactoring* के दूसरे संस्करण (2018) में जोड़ा; यह [सुपरक्लास को डेलिगेट से बदलें](../सुपरक्लास-को-डेलिगेट-से-बदलें/) का subclass-पक्ष प्रतिरूप है।

## प्रेरणा

subclassing यह कहने का सबसे प्रत्यक्ष तरीका है कि “ये objects उनकी तरह व्यवहार करते हैं, इसके अलावा”। इसे लिखना तेज़ और पढ़ना आसान है। इसकी तीन सीमाएँ भी हैं जो एक system के बढ़ने के साथ दिखती हैं:

- **आपको केवल एक अक्ष मिलता है।** एक class inheritance के ज़रिए केवल एक चीज़ से भिन्न हो सकती है। अगर orders delivery गति से और यह भी कि क्या वे एक उपहार हैं से भिन्न होते हैं, तो subclasses आपको `ExpressOrder`, `GiftOrder`, और फिर `ExpressGiftOrder` देती हैं। हर नया अक्ष classes को गुणा करता है।
- **एक object अपनी class नहीं बदल सकता।** अगर एक ग्राहक एक standard order को रखे जाने के बाद express में upgrade करता है, तो order object एक `ExpressOrder` नहीं बन सकता। आपको एक नया object बनाना होगा और पुराने को संदर्भित करने वाली हर चीज़ को पुनर्निर्देशित करना होगा।
- **coupling कसा हुआ है।** एक subclass अपने parent के protected आंतरिक भाग देखती है और उनमें हर बदलाव से प्रभावित होती है। यह [fragile base class समस्या](https://en.wikipedia.org/wiki/Fragile_base_class) है।

[डेलिगेशन](../डेलिगेशन/) तीनों को संबोधित करता है। host object एक delegate का संदर्भ रखता है और भिन्न व्यवहार को उसे अग्रेषित करता है। delegates को runtime पर बदला जा सकता है, एक host कई अक्षों के लिए कई delegates रख सकता है, और host और delegate के बीच interface स्पष्ट है। यह Gang of Four सलाह “class inheritance की तुलना में object composition को प्राथमिकता दें” का व्यावहारिक रूप है, जिसकी चर्चा [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/) में है।

Fowler का रुख संतुलित है, और दोहराने योग्य है: वे यह नहीं कहते कि inheritance ग़लत है। वे अक्सर एक subclass से शुरू करते हैं क्योंकि यह सरल है, और इस refactoring का उपयोग करते हैं जब ऊपर की सीमाओं में से एक चुभने लगती है। यह जानना कि चाल मौजूद है और यांत्रिक है वह है जो inheritance से शुरू करना सुरक्षित बनाता है।

**यह Replace Superclass with Delegate से कैसे भिन्न है।** यहाँ *subclass* वह भाग है जिसे आप हटाते हैं: parent रहता है और एक delegate प्राप्त करता है जो variant व्यवहार ले जाता है। [सुपरक्लास को डेलिगेट से बदलें](../सुपरक्लास-को-डेलिगेट-से-बदलें/) में *superclass* वह भाग है जिसे आप हटाते हैं: child inherit करना बंद कर देता है और इसके बजाय पूर्व parent का एक instance रखता है। इसका उपयोग करें जब inheritance एक अच्छा “एक प्रकार का है” संबंध है लेकिन बहुत कठोर; दूसरे का उपयोग करें जब inheritance पहले स्थान पर कभी एक सच्चा “है” संबंध नहीं था।

## प्रक्रिया

ये कदम Fowler के दूसरे संस्करण का पालन करते हैं। व्यवहार बदलने वाले हर कदम के बाद परीक्षण करें।

1. **निर्माण को लपेटें।** अगर subclass constructor के कई callers हैं, तो [कंस्ट्रक्टर को फ़ैक्टरी फ़ंक्शन से बदलें](../कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें/) लागू करें, ताकि यह तय करना कि कौन सा प्रकार बनाना है एक स्थान पर हो।
2. **एक ख़ाली delegate class बनाएँ।** इसका constructor subclass-विशिष्ट data और, आमतौर पर, host (पूर्व superclass) का एक back-reference लेता है।
3. **superclass में एक field जोड़ें** delegate रखने के लिए। यह पहले वैकल्पिक है: अनुपस्थित का मतलब “standard व्यवहार” है।
4. **subclass निर्माण को delegate initialize करने दें।** factory (या subclass constructor) में, delegate बनाएँ और इसे नए field में संग्रहीत करें।
5. **एक subclass method चुनें और इसे delegate में [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) करें।** subclass method को जगह पर छोड़ें, delegate को अग्रेषित करते हुए, ताकि अभी कुछ न टूटे।
6. **उस data को ले जाएँ या संदर्भित करें जिसकी method को ज़रूरत है।** केवल-subclass data delegate में जाता है। host का data back-reference के ज़रिए पहुँचा जाता है।
7. **forwarding को ले जाएँ।** अगर class के बाहर के callers method का उपयोग करते हैं, तो dispatch को superclass method में रखें, delegate की एक जाँच द्वारा संरक्षित: अगर एक delegate है, तो उससे पूछें; अन्यथा standard व्यवहार चलाएँ। subclass संस्करण हटाएँ।
8. **परीक्षण करें, और चरण 5 से 7 दोहराएँ** जब तक subclass कुछ नहीं रखती।
9. **subclass निर्माण को बदलें** superclass निर्माण और एक delegate से, फिर subclass हटाएँ।

अगर चरण 7 में guard जाँचें बढ़ती हैं, तो एक सामान्य अनुवर्ती हर host को एक delegate देना है, एक “standard” वाले सहित, और delegates को अपने स्वयं के एक छोटे hierarchy में बदलना। यह [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/) के साथ `if (this.delegate)` जाँचों को हटाता है। Fowler यह भिन्नता भी दिखाते हैं। ध्यान दें कि उस बिंदु पर आपने क्या बनाया है: inheritance वापस आ गया है, लेकिन मुख्य domain class के बजाय एक छोटे, केंद्रित delegate type पर।

## उदाहरण

एक online shop express orders को एक subclass के रूप में मॉडल करती है।

```typescript
interface OrderLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export class Order {
  constructor(
    readonly id: string,
    readonly lines: readonly OrderLine[],
    readonly placedAt: Date,
  ) {}

  subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  shippingCents(): number {
    return this.subtotalCents() >= 5_000 ? 0 : 599;
  }

  estimatedDelivery(): Date {
    return new Date(this.placedAt.getTime() + 5 * DAY_MS);
  }
}

export class ExpressOrder extends Order {
  constructor(id: string, lines: readonly OrderLine[], placedAt: Date, readonly cutoffHourUtc = 14) {
    super(id, lines, placedAt);
  }

  override shippingCents(): number {
    return super.shippingCents() + 1_500;
  }

  override estimatedDelivery(): Date {
    const days = this.placedAt.getUTCHours() < this.cutoffHourUtc ? 1 : 2;
    return new Date(this.placedAt.getTime() + days * DAY_MS);
  }
}

const order = new ExpressOrder("ORD-77", [{ sku: "MUG-01", quantity: 2, unitPriceCents: 1_250 }], new Date("2026-04-02T09:30:00Z"));
```

product टीम अब दो चीज़ें चाहती है। ग्राहकों को checkout के बाद order page से express में upgrade करने में सक्षम होना चाहिए। और gift wrapping किसी भी order पर उपलब्ध होनी चाहिए, express हो या नहीं। पहला एक subclass के साथ असंभव है; दूसरे को `ExpressGiftOrder` की ज़रूरत होगी।

**चरण 1 से 4: एक factory, एक delegate class, और एक field।**

```typescript
export class ExpressDelivery {
  constructor(
    private readonly host: Order,
    readonly cutoffHourUtc = 14,
  ) {}
}

export function createOrder(id: string, lines: readonly OrderLine[], placedAt: Date, express = false): Order {
  const order = new Order(id, lines, placedAt);
  if (express) order.upgradeToExpress();
  return order;
}
```

**चरण 5 से 9: व्यवहार को delegate में ले जाएँ।** subclass में `shippingCents` ने `super` को call किया; delegate में यह इसके बजाय standard राशि को एक parameter के रूप में प्राप्त करता है, जो delegate को host में किसी ऐसी चीज़ के लिए वापस पहुँचने से रोकता है जिसे host बस पास कर सकता है। `estimatedDelivery` को order के `placedAt` की ज़रूरत है, जो host पर रहता है और back-reference के ज़रिए पढ़ा जाता है।

```typescript
export class ExpressDelivery {
  static readonly SURCHARGE_CENTS = 1_500;

  constructor(
    private readonly host: Order,
    readonly cutoffHourUtc = 14,
  ) {}

  extendShipping(standardCents: number): number {
    return standardCents + ExpressDelivery.SURCHARGE_CENTS;
  }

  estimatedDelivery(): Date {
    const placed = this.host.placedAt;
    const days = placed.getUTCHours() < this.cutoffHourUtc ? 1 : 2;
    return new Date(placed.getTime() + days * DAY_MS);
  }
}

export class Order {
  #express: ExpressDelivery | undefined;
  giftMessage: string | undefined;

  constructor(
    readonly id: string,
    readonly lines: readonly OrderLine[],
    readonly placedAt: Date,
  ) {}

  get isExpress(): boolean {
    return this.#express !== undefined;
  }

  upgradeToExpress(cutoffHourUtc = 14): void {
    this.#express = new ExpressDelivery(this, cutoffHourUtc);
  }

  subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  shippingCents(): number {
    const standard = this.subtotalCents() >= 5_000 ? 0 : 599;
    const shipping = this.#express ? this.#express.extendShipping(standard) : standard;
    return shipping + (this.giftMessage ? 350 : 0);
  }

  estimatedDelivery(): Date {
    return this.#express?.estimatedDelivery() ?? new Date(this.placedAt.getTime() + 5 * DAY_MS);
  }
}
```

`ExpressOrder` चला गया है। उपयोग अब बिना किसी नई class के दोनों नई आवश्यकताओं को कवर करता है:

```typescript
const order = createOrder("ORD-77", [{ sku: "MUG-01", quantity: 2, unitPriceCents: 1_250 }], new Date("2026-04-02T09:30:00Z"));
console.log(order.shippingCents(), order.estimatedDelivery().toISOString()); // 599, five days out

order.upgradeToExpress(); // customer clicks "Upgrade" after checkout
order.giftMessage = "Happy birthday, Sam!";
console.log(order.isExpress, order.shippingCents(), order.estimatedDelivery().toISOString()); // true, 2449, next day
```

gift विकल्प यहाँ `Order` पर सादे data के रूप में जोड़ा गया क्योंकि यह छोटा है। अगर इसने अपने नियम विकसित किए (wrapping stock, अलग packing slip, delivery प्रतिबंध) तो यह एक दूसरा delegate बन सकता है। हर अक्ष को अपना delegate मिलता है और वे subclasses को गुणा करने के बजाय संयोजित होते हैं।

लागत पर भी ध्यान दें। `Order` में अब dispatch तर्क (`this.#express ? ... : ...`) है जिसकी subclass संस्करण को ज़रूरत नहीं थी; inheritance ने वह dispatch मुफ़्त में किया। और पाठकों को यह देखने के लिए दो classes में देखना होगा कि एक express order कैसे व्यवहार करता है, जो पहले भी सच था, लेकिन अब कड़ी एक `extends` के बजाय एक field है। ये वे समझौते हैं जिन्हें आप लचीलेपन के बदले स्वीकार करते हैं।

## कब उपयोग करें

- **जब एक ऑब्जेक्ट को अपने जीवन के दौरान अपना वेरिएंट बदलने की ज़रूरत है।** अपग्रेड, डाउनग्रेड, पदोन्नति, स्टेट बदलाव: एक डेलीगेट बदला जा सकता है; एक क्लास नहीं।
- **जब ऑब्जेक्ट एक से अधिक अक्षों पर भिन्न होते हैं।** प्रति अक्ष एक डेलीगेट सबक्लासेस के संयोजी विस्फोट से बचाता है।
- **जब सबक्लास पैरेंट के आंतरिक भागों पर भारी रूप से निर्भर है।** व्यवहार को एक डेलीगेट में ले जाना दोनों के बीच एक स्पष्ट इंटरफ़ेस को मजबूर करता है और नाज़ुक बेस क्लास टूटन को कम करता है।
- **जब क्लास को अपने एक इनहेरिटेंस स्थान की किसी और चीज़ के लिए ज़रूरत है।** उदाहरण के लिए, एक फ़्रेमवर्क बेस क्लास, या भिन्नता का एक अलग, अधिक महत्वपूर्ण अक्ष।
- **जब आप वेरिएंट व्यवहार का अलगाव में परीक्षण करना चाहते हैं।** एक डेलीगेट को एक सरल होस्ट स्टब के साथ बनाया और परीक्षण किया जा सकता है।

## कब उपयोग न करें

- **जब भिन्नता निर्माण पर निश्चित है और केवल एक अक्ष है।** एक subclass सरल है, और inheritance आपके लिए dispatch संभालता है। delegation लागत पहले से न चुकाएँ।
- **जब subclass बहुत कम रखती है।** अगर subclass केवल एक constant से भिन्न है, तो [सबक्लास हटाएँ](../सबक्लास-हटाएँ/) एक delegate बनाने से छोटा कदम है।
- **जब subclass संबंध बिल्कुल “एक प्रकार का है” नहीं है।** अगर child ने parent को केवल उसका कोड उधार लेने के लिए extend किया, तो parent समस्या है; [सुपरक्लास को डेलिगेट से बदलें](../सुपरक्लास-को-डेलिगेट-से-बदलें/) का उपयोग करें।
- **जब delegate को host से लगभग सब कुछ चाहिए होगा।** एक delegate जो हर field के लिए अपने host में वापस call करता है एक नए रूप में [फ़ीचर एनवी](../फ़ीचर-एनवी/) है। विभाजन पर पुनर्विचार करें।
- **जब प्रदर्शन-संवेदनशील कोड monomorphic calls पर निर्भर करता है।** TypeScript application कोड में दुर्लभ, लेकिन एक तंग loop में प्रति call एक अतिरिक्त कदम मायने रख सकता है। पहले मापें।

## उलटी रीफ़ैक्टरिंग

*Refactoring* का दूसरा संस्करण कोई प्रत्यक्ष उलटा सूचीबद्ध नहीं करता। वापस जाने के लिए, delegate की उपस्थिति को type code के रूप में उपयोग करते हुए, [टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/) प्रक्रिया के साथ delegate के methods को एक नई subclass में ले जाएँ। पहले संस्करण के Replace Delegation with Inheritance ने superclass-पक्ष संबंध को संबोधित किया और दूसरे संस्करण में हटा दिया गया।

## संबंधित पैटर्न

- [सुपरक्लास को डेलिगेट से बदलें](../सुपरक्लास-को-डेलिगेट-से-बदलें/): दर्पण चाल, एक कठोर subclass के बजाय एक अनुपयुक्त superclass को हटाना।
- [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/): वह design सिद्धांत जिसे यह refactoring व्यवहार में लाती है।
- [डेलिगेशन](../डेलिगेशन/): एक रखे गए object को काम अग्रेषित करने का अंतर्निहित तंत्र।
- [स्ट्रैटेजी](../स्ट्रैटेजी/): delegate अक्सर एक Strategy बन जाता है, विशेष रूप से एक बार एक “standard” delegate भी हो।
- [स्टेट](../स्टेट/): जब delegate बदलता है जैसे object एक जीवनचक्र से गुज़रता है, तो यह State pattern है।
- [टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/): इसका अप्रत्यक्ष variant एक type field से शुरू करके एक समान आकार तक पहुँचता है।
- [कंस्ट्रक्टर को फ़ैक्टरी फ़ंक्शन से बदलें](../कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें/): पहला कदम, निर्माण को केंद्रीकृत करना।
- [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/): delegate में methods ले जाने के लिए बार-बार उपयोग की जाने वाली चाल।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 12, “Dealing with Inheritance”, Replace Subclass with Delegate प्रस्तुत करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Replace Subclass with Delegate”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/replaceSubclassWithDelegate.html>
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। सिद्धांत “favor object composition over class inheritance”, और State और Strategy patterns।
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। Item “Favor composition over inheritance” forwarding और subclassing की नाज़ुकता को समझाता है।
- Leonid Mikhajlov और Emil Sekerinski, “A Study of the Fragile Base Class Problem”, *ECOOP'98: Object-Oriented Programming*, Lecture Notes in Computer Science, vol. 1445, Springer, 1998।
- Henry Lieberman, “Using Prototypical Objects to Implement Shared Behavior in Object-Oriented Systems”, *OOPSLA '86 Proceedings*, ACM, 1986। class inheritance के विकल्प के रूप में delegation का एक प्रारंभिक विवरण।
- Wikipedia, “Composition over inheritance”। <https://en.wikipedia.org/wiki/Composition_over_inheritance>
- Wikipedia, “Delegation (object-oriented programming)”। <https://en.wikipedia.org/wiki/Delegation_(object-oriented_programming)>
