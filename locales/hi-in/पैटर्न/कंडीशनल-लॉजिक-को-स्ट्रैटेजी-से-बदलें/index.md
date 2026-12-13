---
title: कंडीशनल लॉजिक को स्ट्रैटेजी से बदलें
slug: कंडीशनल-लॉजिक-को-स्ट्रैटेजी-से-बदलें
category: refactorings
kind: refactoring
summary: एक conditional की हर शाखा को जो एक गणना के variants के बीच चुनता है उसके अपने strategy object में ले जाएँ, और host को उस strategy को delegate करने दें जो उसे दी गई थी।
aliases:
  - कंडीशनल लॉजिक को स्ट्रैटेजी से बदलें
  - Replace Conditional Logic with Strategy
tags:
  - refactoring
  - conditionals
  - polymorphism
  - composition
related:
  - स्ट्रैटेजी
  - कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें
  - टाइप-कोड-को-सबक्लास-से-बदलें
  - कंडीशनल-जटिलता
  - दोहराए-गए-स्विच
  - ओपन-क्लोज़्ड-सिद्धांत
  - इनहेरिटेंस-के-बजाय-कंपोज़िशन
  - डिपेंडेंसी-इंजेक्शन
---
# कंडीशनल लॉजिक को स्ट्रैटेजी से बदलें

## सारांश

Replace Conditional Logic with Strategy एक method लेता है जिसका conditional तर्क एक गणना के कई variants में से एक चुनता है, हर variant को एक सामान्य interface के पीछे उसके अपने object में ले जाता है, और मूल class को उस strategy को delegate करने देता है जिसे यह रखती है। परिणाम *Design Patterns* से [Strategy pattern](https://en.wikipedia.org/wiki/Strategy_pattern) है। Joshua Kerievsky ने *Refactoring to Patterns* (2004) में इस refactoring का नाम रखा और वर्णन किया। यह Fowler के [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/) का एक निकट संबंधी है, एक महत्वपूर्ण अंतर के साथ: variants अलग objects बन जाते हैं जिनसे host composed होता है, host की subclasses के बजाय।

## प्रेरणा

कुछ methods पर एक conditional का प्रभुत्व होता है जो एक प्रश्न का उत्तर देता है: इस algorithm का कौन सा variant लागू होता है? ground के लिए एक तरह से, express के लिए दूसरी तरह से, और freight के लिए तीसरी तरह से गणना किया गया एक shipping quote। एक loan की capital गणना जो term loans, revolvers, और advised lines के लिए भिन्न होती है (Kerievsky का उदाहरण)। एक tax नियम जो प्रति अधिकार क्षेत्र भिन्न होता है। method आमतौर पर दो शाखाओं से शुरू होता है और प्रति business बदलाव एक बढ़ता है, जब तक यह [कंडीशनल जटिलता](../कंडीशनल-जटिलता/) smell नहीं बन जाता: लंबा, nested, और छूने में जोखिम भरा क्योंकि हर variant एक ही body और एक ही local variables साझा करता है।

हर variant को उसकी अपनी class में रखना आपको देता है:

- **अलगाव।** हर strategy एक variant का तर्क और केवल वह data रखती है जिसकी इसे ज़रूरत है। express pricing बदलना freight pricing को नहीं तोड़ सकता, क्योंकि वे अब एक method body साझा नहीं करते।
- **स्वतंत्र परीक्षण।** आप हर strategy का कुछ प्रत्यक्ष calls के साथ परीक्षण कर सकते हैं, एक host object को ठीक उस state में बनाए बिना जो एक शाखा चुनती है।
- **संपादन के बिना विस्तार।** एक variant जोड़ने का मतलब एक class जोड़ना और इसे register करना है, एक ऐसे conditional को संपादित करना नहीं जिससे हर अन्य variant गुज़रता है। यह व्यवहार में [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/) है।
- **runtime विकल्प।** क्योंकि host एक strategy रखता है न कि एक होता है, variant को configuration से चुना जा सकता है, एक test double से बदला जा सकता है, या object के जीवन के दौरान बदला जा सकता है।

वह अंतिम बिंदु Replace Conditional with Polymorphism के बजाय इस refactoring को चुनने का मुख्य कारण है। Fowler की चाल स्वयं host के प्रति variant एक subclass बनाती है, जो अच्छी तरह काम करती है जब variant object के जीवनकाल के लिए निश्चित है और host में बहुत कुछ और नहीं चल रहा। लेकिन inheritance आपको भिन्नता का एक अक्ष देता है। अगर host class के पास पहले से subclasses हैं, या variant निर्माण के बाद बदल सकता है (express से ground में downgrade किया गया एक shipment), या एक ही गणना की कई असंबंधित hosts को ज़रूरत है, तो host को subclass करना ग़लत उपकरण है। समझौते की Kerievsky की चर्चा अनिवार्य रूप से एक method पर लागू [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/) है।

Kerievsky लागत के बारे में भी स्पष्ट हैं: अधिक classes, अधिक अप्रत्यक्षता, और host और strategy के बीच data पास करने की ज़रूरत। अगर conditional छोटा और स्थिर है, तो वे इसे अकेला छोड़ने की सिफ़ारिश करते हैं, या इसे पठनीय बनाने के लिए बस [कंडीशनल को विघटित करें](../कंडीशनल-को-विघटित-करें/) लागू करने की।

## प्रक्रिया

ये कदम Kerievsky के क्रम का पालन करते हैं, TypeScript के लिए अनुकूलित।

1. **context की पहचान करें:** वह class जिसके method में conditional है (host)। हर शाखा को कवर करने वाले परीक्षण लिखें या पुष्टि करें।
2. **एक strategy class बनाएँ** व्यवहार के नाम पर (उदाहरण के लिए `ShippingRate`), और पूरे गणना method को उसमें ले जाने के लिए [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) का उपयोग करें। host पर एक delegating method छोड़ें ताकि callers अप्रभावित रहें।
3. **तय करें कि strategy को अपना data कैसे मिलता है।** या तो आवश्यक मानों को parameters के रूप में पास करें, या host को स्वयं पास करें और strategy को जो चाहिए उसके लिए वापस call करने दें। जब वे कम हों तो विशिष्ट मान पास करना पसंद करें; host पास करना strategy को host के पूरे interface से जोड़ता है।
4. **host को strategy रखने वाला एक field दें** और इसे constructor (या एक factory) के ज़रिए प्रदान करें, ताकि host अब इसे inline न बनाए। यह [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) का एक छोटा अनुप्रयोग है।
5. **strategy के अंदर [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/) लागू करें:** हर शाखा को strategy interface के एक कार्यान्वयन में बदलें। TypeScript में, कई लागू करने वाली classes के साथ एक interface आमतौर पर एक abstract base class से साफ़ है। एक समय में एक शाखा ले जाएँ और हर एक के बाद परीक्षण चलाएँ।
6. **चयन को वहाँ ले जाएँ** जहाँ host बनाया जाता है। वह conditional जो एक variant चुनता है गायब नहीं होता; यह एक स्थान पर एक अकेले lookup (key से strategy तक एक map, या एक factory) तक सिकुड़ जाता है।
7. **पुराना type field हटाएँ** अगर host ने केवल conditional चलाने के लिए एक code संग्रहीत किया था।

TypeScript में आप पहले रुक सकते हैं। अगर एक strategy का एक method है और कोई state नहीं, तो एक function type (`(shipment: Parcel) => number`) एक पूरी तरह अच्छी strategy है, और variant नाम द्वारा keyed functions का एक record class hierarchy की जगह लेता है। classes का उपयोग करें जब strategies को constructor parameters, कई methods, या ऐसे नामों की ज़रूरत हो जो stack traces और logs में दिखें।

## उदाहरण

एक order fulfillment सर्विस shipping लागतों का quote देती है। `Shipment` class ने प्रति shipping विधि एक शाखा के साथ एक conditional विकसित किया है।

```typescript
type ShippingMethod = "ground" | "express" | "freight" | "pickup";

interface Parcel {
  weightKg: number;
  distanceKm: number;
  declaredValueCents: number;
}

class Shipment {
  constructor(
    readonly orderId: string,
    readonly parcel: Parcel,
    public method: ShippingMethod,
  ) {}

  costCents(): number {
    const { weightKg, distanceKm, declaredValueCents } = this.parcel;
    switch (this.method) {
      case "ground": {
        const base = 499 + Math.ceil(weightKg) * 120;
        return distanceKm > 800 ? base + 300 : base;
      }
      case "express": {
        const base = 1_499 + Math.ceil(weightKg) * 260;
        const insurance = Math.round(declaredValueCents * 0.01);
        return base + insurance;
      }
      case "freight": {
        if (weightKg < 70) throw new Error("Freight requires at least 70 kg");
        return 9_900 + Math.ceil(distanceKm / 100) * 1_250;
      }
      case "pickup":
        return 0;
    }
  }
}
```

यह काम करता है, और `switch` एक union type पर संपूर्ण है, इसलिए compiler इसे जाँचता है। परेशानी वृद्धि है। अगली तिमाही एक city-zone अधिभार के साथ same-day delivery, प्रति carrier freight pricing, और एक प्रचारात्मक “$75 से अधिक पर मुफ़्त ground” नियम लाती है। हर एक इस method में उतरता है, और `express` नियम पहले से insurance तर्क से उलझे हैं जिसका ground shipping उपयोग नहीं करती। वही विधि विकल्प एक अन्य file में delivery अनुमानों को भी चलाता है, अपने `switch` के साथ: [दोहराए गए स्विच](../दोहराए-गए-स्विच/) smell।

**चरण 1: strategy interface परिभाषित करें** और गणना को इसके पीछे ले जाएँ। strategy को केवल parcel की ज़रूरत है, इसलिए पूरे shipment के बजाय वह पास करें।

```typescript
interface ShippingRate {
  readonly method: ShippingMethod;
  costCents(parcel: Parcel): number;
}
```

**चरण 2: प्रति शाखा एक कार्यान्वयन।** एक समय में एक शाखा ले जाएँ, `switch` से नई class को delegate करते हुए, और हर एक के बाद परीक्षण चलाएँ।

```typescript
class GroundRate implements ShippingRate {
  readonly method = "ground";
  costCents({ weightKg, distanceKm }: Parcel): number {
    const base = 499 + Math.ceil(weightKg) * 120;
    return distanceKm > 800 ? base + 300 : base;
  }
}

class ExpressRate implements ShippingRate {
  readonly method = "express";
  constructor(private readonly insuranceRate = 0.01) {}
  costCents({ weightKg, declaredValueCents }: Parcel): number {
    const base = 1_499 + Math.ceil(weightKg) * 260;
    return base + Math.round(declaredValueCents * this.insuranceRate);
  }
}

class FreightRate implements ShippingRate {
  readonly method = "freight";
  costCents({ weightKg, distanceKm }: Parcel): number {
    if (weightKg < 70) throw new RangeError("Freight requires at least 70 kg");
    return 9_900 + Math.ceil(distanceKm / 100) * 1_250;
  }
}

class PickupRate implements ShippingRate {
  readonly method = "pickup";
  costCents(): number {
    return 0;
  }
}
```

ध्यान दें कि `ExpressRate` अब अपनी insurance दर को एक constructor parameter के रूप में लेता है। उस प्रकार की प्रति-variant configuration एक साझा `switch` में अजीब और एक strategy में स्वाभाविक है।

**चरण 3: host delegate करता है,** और चयन एक registry में जाता है।

```typescript
class Shipment {
  constructor(
    readonly orderId: string,
    readonly parcel: Parcel,
    private rate: ShippingRate,
  ) {}

  get method(): ShippingMethod {
    return this.rate.method;
  }

  costCents(): number {
    return this.rate.costCents(this.parcel);
  }

  changeRate(rate: ShippingRate): void {
    this.rate = rate;
  }
}

const shippingRates: Record<ShippingMethod, ShippingRate> = {
  ground: new GroundRate(),
  express: new ExpressRate(),
  freight: new FreightRate(),
  pickup: new PickupRate(),
};
```

registry को `Record<ShippingMethod, ShippingRate>` के रूप में type करना वह संपूर्णता जाँच रखता है जो आपके पास `switch` के साथ थी: union में `"same-day"` जोड़ें और compiler तब तक शिकायत करता है जब तक आप इसके लिए एक strategy register नहीं करते।

और उपयोग:

```typescript
const parcel: Parcel = { weightKg: 3.2, distanceKm: 950, declaredValueCents: 45_000 };
const shipment = new Shipment("ORD-3301", parcel, shippingRates.express);

console.log(shipment.method, shipment.costCents()); // "express" 2989

// The customer downgrades at checkout: same shipment, different strategy.
shipment.changeRate(shippingRates.ground);
console.log(shipment.method, shipment.costCents()); // "ground" 1279

// In a test, any object with the right shape will do.
const flatRate: ShippingRate = { method: "ground", costCents: () => 500 };
console.log(new Shipment("ORD-TEST", parcel, flatRate).costCents()); // 500
```

downgrade वह मामला है जो `Shipment` को subclass करने को ख़ारिज करता है: एक object अपनी class नहीं बदल सकता, लेकिन यह अपनी strategy बदल सकता है। अगर delivery-अनुमान `switch` भी एक दूसरे method के रूप में `ShippingRate` में जाता है, तो दोहराया गया switch भी गायब हो जाता है।

## कब उपयोग करें

- **जब एक कंडीशनल एक गणना के वेरिएंट्स के बीच चुनता है,** और वे वेरिएंट संख्या या जटिलता में बढ़ते रहते हैं।
- **जब वेरिएंट को रनटाइम पर चुना या बदला जाना चाहिए,** कॉन्फ़िगरेशन, उपयोगकर्ता विकल्प, एक फ़ीचर फ़्लैग, या एक बाद के स्टेट बदलाव से।
- **जब होस्ट के पास पहले से एक इनहेरिटेंस हायरार्की है,** या कई असंबंधित क्लासेस को गणनाओं के एक ही परिवार की ज़रूरत है। होस्ट को सबक्लास करना क्लासेस को गुणा करेगा या तर्क को दोहराएगा।
- **जब वेरिएंट्स को अपने कॉन्फ़िगरेशन या निर्भरताओं की ज़रूरत है,** जैसे प्रति-कैरियर दर तालिकाएँ या एक बाहरी टैक्स सर्विस।
- **जब आप हर वेरिएंट का अलगाव में परीक्षण करना चाहते हैं,** या परीक्षणों में एक सरल वाले को प्रतिस्थापित करना।

## कब उपयोग न करें

- **जब conditional छोटा और स्थिर है।** दो शाखाएँ जो एक वर्ष में नहीं बदलीं एक `if` के रूप में अधिक स्पष्ट हैं। इसके बजाय उन्हें नाम देने के लिए [कंडीशनल को विघटित करें](../कंडीशनल-को-विघटित-करें/) का उपयोग करें।
- **जब variant object के जीवनकाल के लिए निश्चित है और host का कोई अन्य hierarchy नहीं है।** [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/), या [टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/), आपको एक कम object के साथ वही अलगाव देता है।
- **जब variants को host की अधिकांश private state की ज़रूरत है।** अगर हर strategy आधा दर्जन fields के लिए host में वापस call करती है, तो व्यवहार host में होना चाहिए, और strategy बस एक चक्कर है। इसके बजाय [टेम्पलेट मेथड](../टेम्पलेट-मेथड/) पर विचार करें।
- **जब भिन्नता data है, व्यवहार नहीं।** अगर ground और express केवल एक आधार कीमत और एक प्रति-किलोग्राम दर में भिन्न हैं, तो संख्याओं की एक table चार classes से सरल है।
- **जब “variant” वास्तव में states के बीच संक्रमणों के साथ एक जीवनचक्र state है।** यह [स्टेट](../स्टेट/) pattern है: संरचनात्मक रूप से समान, लेकिन हर state अगला तय करती है।

## उलटी रीफ़ैक्टरिंग

Kerievsky एक उलटे का नाम नहीं लेते। जब strategies अनावश्यक निकलती हैं (केवल एक का कभी उपयोग होता है, या variants एक में सिमट गए), तो Fowler के Inline Class के साथ strategy को वापस host में inline करें और किसी भी शेष भिन्नता को एक सरल conditional में वापस रखें। यह बिना अपराधबोध के करें: एक pattern जो अब अपनी अप्रत्यक्षता की कीमत नहीं चुकाता एक लागत है।

## संबंधित पैटर्न

- [स्ट्रैटेजी](../स्ट्रैटेजी/): वह design pattern जिसे यह refactoring उत्पन्न करती है।
- [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/): Fowler का संस्करण, host की subclasses का उपयोग करते हुए; चरण 5 के अंदर भी उपयोग किया जाता है।
- [टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/): inheritance-आधारित विकल्प जब type code निर्माण पर निश्चित है।
- [कंडीशनल जटिलता](../कंडीशनल-जटिलता/): वह smell जिसका यह refactoring इलाज करती है।
- [दोहराए गए स्विच](../दोहराए-गए-स्विच/): कई स्थानों पर एक ही conditional; कई methods वाली एक strategy उन सभी को हटाती है।
- [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/): एक strategy जोड़ना मौजूदा शाखाओं को संपादित किए बिना व्यवहार का विस्तार करता है।
- [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/): subclasses के बजाय एक strategy चुनने के पीछे का design सिद्धांत।
- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): host अपनी strategy कैसे प्राप्त करता है।

## संदर्भ और आगे पढ़ने के लिए

- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। Replace Conditional Logic with Strategy का स्रोत, इसकी प्रक्रिया और एक हल किए गए loan-गणना उदाहरण के साथ। <https://www.industriallogic.com/xp/refactoring/conditionalWithStrategy.html>
- Martin Fowler, “Refactoring to Patterns” (पुस्तक page), martinfowler.com। <https://martinfowler.com/books/r2p.html>
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Strategy pattern।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Replace Conditional with Polymorphism और Move Function, दोनों प्रक्रिया में उपयोग किए गए। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Replace Conditional with Polymorphism”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html>
- Eric Freeman और Elisabeth Robson, *Head First Design Patterns*, दूसरा संस्करण, O'Reilly Media, 2020। अध्याय 1 Strategy और inheritance की तुलना में composition का पक्ष प्रस्तुत करता है।
- Refactoring.Guru, “Strategy”। <https://refactoring.guru/design-patterns/strategy>
- Wikipedia, “Strategy pattern”। <https://en.wikipedia.org/wiki/Strategy_pattern>
