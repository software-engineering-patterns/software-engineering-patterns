---
title: समानांतर इनहेरिटेंस पदानुक्रम
slug: समानांतर-इनहेरिटेंस-पदानुक्रम
category: code-smells
kind: code-smell
summary: दो class hierarchies जो एक दूसरे को प्रतिबिंबित करती हैं, इसलिए हर बार जब आप एक में एक subclass जोड़ते हैं तो आपको दूसरे में एक मेल खाता subclass जोड़ना होता है।
aliases:
  - समानांतर विरासत पदानुक्रम
  - दर्पण पदानुक्रम
  - Parallel Inheritance Hierarchies
  - Mirrored Hierarchies
tags:
  - object-oriented-design
  - inheritance
  - refactoring
  - coupling
related:
  - शॉटगन-सर्जरी
  - कॉम्बिनेटोरियल-विस्फोट
  - ब्रिज
  - विज़िटर
  - एब्स्ट्रैक्ट-फ़ैक्टरी
  - फ़ंक्शन-स्थानांतरित-करें
  - फ़ील्ड-स्थानांतरित-करें
  - इनहेरिटेंस-के-बजाय-कंपोज़िशन
---
# समानांतर इनहेरिटेंस पदानुक्रम

## सारांश

parallel inheritance hierarchies तब होती हैं जब दो [class hierarchies](https://en.wikipedia.org/wiki/Class_hierarchy) एक साथ बढ़ती हैं: हर `ParcelShipment` के लिए एक `ParcelRateCalculator` है, हर `FreightShipment` के लिए एक `FreightRateCalculator`। Martin Fowler और Kent Beck ने *Refactoring* (1999) के पहले संस्करण में smell को [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) के एक विशेष मामले के रूप में सूचीबद्ध किया: एक वैचारिक बदलाव, एक नए प्रकार की चीज़, एक साथ कई hierarchies में संपादनों के लिए मजबूर करता है। सामान्य इलाज एक hierarchy को दूसरी का संदर्भ देना है और फिर व्यवहार को तब तक ले जाना जब तक उनमें से एक ग़ायब न हो जाए।

## लक्षण

- एक hierarchy में एक subclass जोड़ने के लिए हमेशा दूसरी में एक subclass जोड़ना होता है। भूलना compile समय पर नहीं, run time पर विफल होता है।
- दो hierarchies में class नाम prefixes साझा करते हैं: `ParcelShipment`, `ParcelLabel`, `ParcelRateCalculator`। Fowler मेल खाते prefixes को विशिष्ट संकेत के रूप में इंगित करते हैं।
- एक `instanceof` श्रृंखला या type पर एक `switch` वाली एक factory या lookup जो एक hierarchy में हर class को दूसरी में उसके साथी से map करती है।
- दूसरी hierarchy में subclasses जो अपने argument को पहली के मेल खाते subclass में downcast करते हैं, क्योंकि वे केवल उसी के साथ काम करते हैं।
- “Add same-day delivery” शीर्षक वाले pull requests जो पाँच directories छूते हैं और उसी prefix के साथ पाँच नई files बनाते हैं।
- एक विफल production path जो पढ़ता है “No rate calculator registered for SameDayShipment”।

## यह नुकसानदेह क्यों है

**एक अवधारणा कई स्थानों पर फैली है।** “Freight” एक अकेला business विचार है, लेकिन इसका व्यवहार तीन files में तीन classes में रहता है। freight कैसे काम करता है यह समझने के लिए आपको उन सभी को खोजना होगा, और इसे बदलने के लिए आपको उन सभी को संगत रूप से बदलना होगा।

**एक variant जोड़ना महँगा और त्रुटि-प्रवण है।** एक नए shipping method की लागत एक class नहीं है; यह प्रति hierarchy एक class है, साथ में हर mapping में एक प्रविष्टि। यह उस प्रकार का घर्षण है जो टीमों को नए मामलों को ठीक से model करने से अनिच्छुक बनाता है, इसलिए अगला variant एक flag के साथ एक मौजूदा class में ठूँसा जाता है।

**जोड़ी परिपाटी द्वारा लागू होती है, compiler द्वारा नहीं।** कुछ भी आपको `SameDayRateCalculator` के बिना `SameDayShipment` बनाने से नहीं रोकता। factory की `default` branch throw करती है, और आपको पता तब चलता है जब एक ग्राहक को।

**downcasts घुस आते हैं।** freight के लिए calculator को freight-विशिष्ट fields (pallet गिनती, liftgate) चाहिए, इसलिए यह एक सामान्य `Shipment` प्राप्त करता है और इसे cast करता है। हर cast एक स्थान है जहाँ type सिस्टम को दूसरी ओर देखने के लिए कहा गया है।

**दोहराव आता है।** साझा तर्क समानांतर subclasses में दोहराया जाता है, क्योंकि hierarchies type द्वारा व्यवस्थित हैं, और दूसरी hierarchy के भीतर types में फैले तर्क के लिए कोई स्वाभाविक घर नहीं है।

## कारण

- **चिंता के बजाय type द्वारा ज़िम्मेदारियों को अलग करना।** एक टीम तय करती है कि rating और labeling shipment class में नहीं रहने चाहिए (अक्सर अच्छे कारणों से), फिर उन्हें प्रति shipment type भिन्न करने के लिए inheritance तक पहुँचती है।
- **framework परिपाटियाँ** जो प्रति model एक साथी class की आवश्यकता रखती हैं, जैसे प्रति entity एक serializer, validator, या view।
- **निर्भरताओं में एक चक्र से बचना।** shipment module को label printing library पर निर्भर नहीं होना चाहिए, इसलिए label कोड एक अलग module में जाता है, और एक अलग hierarchy इसके लिए स्वाभाविक आकार लगती है।
- **क्रमिक वृद्धि।** पहली समानांतर class एक उचित निकासी थी। दूसरी और तीसरी ने इसके आकार की नकल की।
- **भिन्नता के लिए default उपकरण के रूप में inheritance**, जहाँ प्रत्यायोजन या सादा data काम करेगा। [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/) देखें।

## उदाहरण

एक logistics सर्विस तीन shipping methods का समर्थन करती है। हर एक के पास एक shipment class, एक rate calculator, और एक label renderer है, type जाँचों द्वारा एक साथ wired।

```typescript
abstract class Shipment {
  constructor(public readonly id: string, public readonly weightKg: number) {}
}
class ParcelShipment extends Shipment {}
class FreightShipment extends Shipment {
  constructor(id: string, weightKg: number, public readonly pallets: number, public readonly liftgate: boolean) {
    super(id, weightKg);
  }
}
class InternationalShipment extends Shipment {
  constructor(id: string, weightKg: number, public readonly destinationCountry: string) {
    super(id, weightKg);
  }
}

abstract class RateCalculator { abstract rateCents(s: Shipment): number }
class ParcelRateCalculator extends RateCalculator {
  rateCents(s: Shipment) { return 599 + Math.ceil(s.weightKg) * 110; }
}
class FreightRateCalculator extends RateCalculator {
  rateCents(s: Shipment) {
    const f = s as FreightShipment; // downcast
    return 12_000 * f.pallets + (f.liftgate ? 7_500 : 0);
  }
}
class InternationalRateCalculator extends RateCalculator {
  rateCents(s: Shipment) { return 2_499 + Math.ceil(s.weightKg) * 450; }
}

abstract class LabelRenderer { abstract render(s: Shipment): string }
class ParcelLabelRenderer extends LabelRenderer { render(s: Shipment) { return `PARCEL ${s.id}`; } }
class FreightLabelRenderer extends LabelRenderer {
  render(s: Shipment) { return `FREIGHT ${s.id} x${(s as FreightShipment).pallets} PALLETS`; }
}
class InternationalLabelRenderer extends LabelRenderer {
  render(s: Shipment) { return `INTL ${s.id} TO ${(s as InternationalShipment).destinationCountry}`; }
}

function rateCalculatorFor(s: Shipment): RateCalculator {
  if (s instanceof ParcelShipment) return new ParcelRateCalculator();
  if (s instanceof FreightShipment) return new FreightRateCalculator();
  if (s instanceof InternationalShipment) return new InternationalRateCalculator();
  throw new Error(`No rate calculator for ${s.constructor.name}`);
}
function labelRendererFor(s: Shipment): LabelRenderer {
  if (s instanceof ParcelShipment) return new ParcelLabelRenderer();
  if (s instanceof FreightShipment) return new FreightLabelRenderer();
  if (s instanceof InternationalShipment) return new InternationalLabelRenderer();
  throw new Error(`No label renderer for ${s.constructor.name}`);
}
```

तीन hierarchies, नौ classes, दो type-switching factories, और तीन downcasts। ध्यान दें कि `ParcelRateCalculator` और `InternationalRateCalculator` का अलग संख्याओं के साथ वही आकार है; hierarchy किसी को भी ध्यान देने से हतोत्साहित करती है, क्योंकि हर एक एक अलग base के अपने subclass में रहता है। same-day delivery जोड़ने का मतलब चार नई classes और दो factory संपादन है, और एक भूलना साफ़ compile होता है।

Fowler की सुझाई रणनीति एक hierarchy के instances को दूसरी के instances का संदर्भ देना है, फिर [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) और [फ़ील्ड स्थानांतरित करें](../फ़ील्ड-स्थानांतरित-करें/) का उपयोग करना जब तक संदर्भित करने वाली hierarchy के पास कुछ न बचे। यहाँ calculators और renderers कोई स्थिति नहीं रखते और केवल shipment type द्वारा व्यवहार भिन्न करने के लिए मौजूद हैं, इसलिए उनका व्यवहार shipment classes में चला जाता है, जहाँ विशिष्ट fields पहले से रहते हैं:

```typescript
abstract class Shipment {
  constructor(public readonly id: string, public readonly weightKg: number) {}
  abstract rateCents(): number;
  abstract labelText(): string;
}

class ParcelShipment extends Shipment {
  rateCents() { return 599 + Math.ceil(this.weightKg) * 110; }
  labelText() { return `PARCEL ${this.id}`; }
}

class FreightShipment extends Shipment {
  constructor(id: string, weightKg: number, public readonly pallets: number, public readonly liftgate: boolean) {
    super(id, weightKg);
  }
  rateCents() { return 12_000 * this.pallets + (this.liftgate ? 7_500 : 0); }
  labelText() { return `FREIGHT ${this.id} x${this.pallets} PALLETS`; }
}

class InternationalShipment extends Shipment {
  constructor(id: string, weightKg: number, public readonly destinationCountry: string) {
    super(id, weightKg);
  }
  rateCents() { return 2_499 + Math.ceil(this.weightKg) * 450; }
  labelText() { return `INTL ${this.id} TO ${this.destinationCountry}`; }
}

// Usage
const batch: Shipment[] = [
  new ParcelShipment("shp_1", 1.4),
  new FreightShipment("shp_2", 640, 2, true),
  new InternationalShipment("shp_3", 3.2, "CA"),
];
for (const s of batch) console.log(s.labelText(), s.rateCents());
```

अब एक नया shipping method एक class है, और compiler इसे बनाने से तब तक इनकार करता है जब तक यह `rateCents` और `labelText` दोनों लागू न करे। casts और factories चले गए।

वह चाल सही है जब व्यवहार data के साथ होना चाहिए। कभी-कभी ऐसा नहीं होता: label rendering एक अलग टीम के स्वामित्व वाली एक प्रस्तुति चिंता हो सकती है, और इसे domain class में खींचना परतों को मिलाएगा। उस मामले में चिंताओं को अलग रखें, लेकिन समानांतर class hierarchy को कुछ ऐसी चीज़ से बदलें जिसे compiler जाँचता है। TypeScript में, एक discriminated union और discriminant द्वारा keyed एक `Record` यह बढ़िया करता है:

```typescript
type ShipmentData =
  | { kind: "parcel"; id: string; weightKg: number }
  | { kind: "freight"; id: string; weightKg: number; pallets: number; liftgate: boolean }
  | { kind: "international"; id: string; weightKg: number; destinationCountry: string };

type Renderers = { [K in ShipmentData["kind"]]: (s: Extract<ShipmentData, { kind: K }>) => string };

const labelRenderers: Renderers = {
  parcel: (s) => `PARCEL ${s.id}`,
  freight: (s) => `FREIGHT ${s.id} x${s.pallets} PALLETS`,
  international: (s) => `INTL ${s.id} TO ${s.destinationCountry}`,
};

function renderLabel(s: ShipmentData): string {
  // TypeScript cannot correlate s.kind with s here, so one local cast is needed.
  const render = labelRenderers[s.kind] as (x: ShipmentData) => string;
  return render(s);
}

console.log(renderLabel({ kind: "freight", id: "shp_2", weightKg: 640, pallets: 2, liftgate: true }));
```

दो “hierarchies” अभी भी मौजूद हैं, लेकिन एक type और एक table के रूप में। union में `"same-day"` जोड़ना `labelRenderers` को तब तक compile में विफल करता है जब तक एक renderer न जोड़ा जाए, और हर renderer बिना downcast के सटीक type प्राप्त करता है। [विज़िटर](../विज़िटर/) pattern एक class-आधारित design में वही compile-time जाँच प्राप्त करता है।

आप दो इलाजों के बीच कैसे तय करते हैं? पूछें कि बदलाव किस तरफ़ बहता है। अगर नए shipping methods अक्सर आते हैं और नए operations शायद ही कभी, तो operations को shipment classes पर रखें: एक type जोड़ना तब एक class है। अगर नए operations (customs forms, carbon अनुमान, insurance quotes) अक्सर आते हैं और नए types शायद ही कभी, तो operations को अलग tables या visitors में रखें: एक operation जोड़ना तब एक table है। यह समझौता [expression problem](https://en.wikipedia.org/wiki/Expression_problem) के रूप में जाना जाता है, और समानांतर hierarchies वह है जो आपको मिलता है जब आप किसी की भी compile-time जाँच के बिना दोनों दिशाओं की लागत चुकाते हैं।

## मददगार रीफ़ैक्टरिंग

- [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) और [फ़ील्ड स्थानांतरित करें](../फ़ील्ड-स्थानांतरित-करें/): Fowler की रणनीति में मूल चालें, व्यवहार को संदर्भित करने वाली hierarchy से संदर्भित वाली में तब तक स्थानांतरित करना जब तक यह ख़ाली न हो।
- [पदानुक्रम को समेटें](../पदानुक्रम-को-समेटें/): जब एक hierarchy में subclasses इतने कम भिन्न होते हैं कि data वाली एक अकेली class काम करेगी।
- [सबक्लास को डेलिगेट से बदलें](../सबक्लास-को-डेलिगेट-से-बदलें/): जब भिन्नता को मुख्य class के बाहर रहना है लेकिन type द्वारा देखे जाने के बजाय एक field के रूप में रखी जानी चाहिए।
- [सबक्लास हटाएँ](../सबक्लास-हटाएँ/): जब एक hierarchy में subclasses केवल कुछ स्थिरांक ले जाने के लिए मौजूद हैं, तो उन्हें fields से बदलें। इसका उलटा, [टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/), अक्सर वह है कि पहली hierarchy कैसे पैदा हुई।
- [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/): व्यवहार के हिलने के बाद type-switching factories हटाने के लिए।

## कब उपयोग करें

दो दर्पण hierarchies एक जानबूझकर design हो सकती हैं:

- **परत सीमाएँ।** डोमेन क्लास और उनके पर्सिस्टेंस मैपर, या डोमेन क्लास और उनके व्यू कंपोनेंट, अक्सर जानबूझकर अलग रखे जाते हैं। अलगाव रखें, लेकिन एक टाइप्ड रजिस्ट्री या [विज़िटर](../विज़िटर/) के साथ कंपाइल समय पर जोड़ी लागू करें।
- **संबंधित ऑब्जेक्ट के परिवार** जो एक साथ बनाए जाते हैं, जहाँ [एब्स्ट्रैक्ट फ़ैक्टरी](../एब्स्ट्रैक्ट-फ़ैक्टरी/) जोड़ी को स्पष्ट बनाता है: एक `PostgresConnection` एक `PostgresDialect` के साथ जाता है।
- **दो आयाम जो स्वतंत्र रूप से भिन्न होते हैं।** यह [ब्रिज](../ब्रिज/) पैटर्न है, और यह इस स्मेल का उलटा है: ब्रिज ठीक इसलिए दो पदानुक्रम रखता है ताकि उन्हें एक साथ न बढ़ना पड़े। अगर हर अमूर्तन को ठीक एक मेल खाते कार्यान्वयन की ज़रूरत है, तो आपके पास एक ब्रिज नहीं है।
- **प्रोडक्शन क्लास को प्रतिबिंबित करने वाली परीक्षण क्लास**, प्रति क्लास एक परीक्षण फ़ाइल, जो एक डिज़ाइन निर्भरता के बजाय एक परिपाटी है।

## कब उपयोग न करें

smell को ठीक करें जब:

- हर नए variant को कहीं और एक मेल खाते subclass की ज़रूरत है, और जोड़ी एक-से-एक है।
- दूसरी hierarchy पहली के fields तक पहुँचने के लिए downcast करती है।
- factories types को `instanceof` श्रृंखलाओं या string lookups के साथ साथियों पर map करती हैं जो run time पर विफल हो सकते हैं।
- दूसरी hierarchy की classes कोई स्थिति नहीं रखतीं और केवल type द्वारा व्यवहार भिन्न करने के लिए मौजूद हैं।
- एक लापता साथी class ने पहले ही एक production error पैदा किया है।

## संबंधित पैटर्न

- [शॉटगन सर्जरी](../शॉटगन-सर्जरी/): कई स्थानों को छूने वाले एक बदलाव की सामान्य smell। समानांतर hierarchies वह मामला है जहाँ स्थान subclasses हैं।
- [कॉम्बिनेटोरियल विस्फोट](../कॉम्बिनेटोरियल-विस्फोट/): एक अलग गुणन। समानांतर hierarchies classes को जोड़ियों में जोड़ती हैं (N प्लस N); combinatorial explosion उन्हें गुणा करता है (N गुणा M), प्रति संयोजन एक class।
- [ब्रिज](../ब्रिज/): दो स्वतंत्र hierarchies में एक जानबूझकर विभाजन; उपयोगी जब आयाम स्वतंत्र रूप से भिन्न होते हैं, जो समानांतर hierarchies नहीं करतीं।
- [विज़िटर](../विज़िटर/): एक operation hierarchy को एक element hierarchy से अलग रखने का एक स्वीकृत, compiler-जाँचा तरीका।
- [एब्स्ट्रैक्ट फ़ैक्टरी](../एब्स्ट्रैक्ट-फ़ैक्टरी/): इच्छित जोड़ियों को स्पष्ट बनाता है।
- [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/): प्रत्यायोजन अक्सर एक दूसरी hierarchy की ज़रूरत हटाता है।
- [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) और [फ़ील्ड स्थानांतरित करें](../फ़ील्ड-स्थानांतरित-करें/): वे refactorings जिनकी Fowler सिफ़ारिश करते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण, Addison-Wesley, 1999, अध्याय 3, “Bad Smells in Code” (Kent Beck के साथ)। smell का मूल वर्णन।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Move Function, Move Field, और Replace Subclass with Delegate का वर्णन करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, refactorings का online catalog। <https://refactoring.com/catalog/>
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Bridge, Visitor, और Abstract Factory का वर्णन करता है।
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003।
- Refactoring.Guru, “Parallel Inheritance Hierarchies”। <https://refactoring.guru/smells/parallel-inheritance-hierarchies>
- Wikipedia, “Code smell”। <https://en.wikipedia.org/wiki/Code_smell>
- Wikipedia, “Bridge pattern”। <https://en.wikipedia.org/wiki/Bridge_pattern>
