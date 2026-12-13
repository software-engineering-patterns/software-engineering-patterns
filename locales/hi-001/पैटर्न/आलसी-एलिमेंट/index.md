---
title: आलसी एलिमेंट
slug: आलसी-एलिमेंट
category: code-smells
kind: code-smell
summary: एक function, class, या hierarchy स्तर जो अपने द्वारा जोड़े गए नाम, file, और अप्रत्यक्षता को उचित ठहराने के लिए बहुत कम करता है।
aliases:
  - आलसी तत्व
  - आलसी क्लास
  - Lazy Element
  - Lazy Class
tags:
  - refactoring
  - simplicity
  - dispensables
  - indirection
related:
  - फ़ंक्शन-इनलाइन-करें
  - क्लास-इनलाइन-करें
  - पदानुक्रम-को-समेटें
  - अनुमानित-सामान्यता
  - मिडिल-मैन
  - डेड-कोड
  - इसे-सरल-रखें
  - इनडायरेक्शन
---
# आलसी एलिमेंट

## सारांश

एक Lazy Element एक program तत्व (एक function, एक class, एक module, या एक inheritance hierarchy में एक स्तर) है जो अब अपना वज़न नहीं खींचता। इसकी body लगभग इसके नाम जितनी सरल है, इसलिए यह अर्थ जोड़े बिना पाठक के लिए एक hop जोड़ता है। Martin Fowler और Kent Beck ने इस smell को *Refactoring* (1999) के पहले संस्करण में “Lazy Class” के रूप में सूचीबद्ध किया; दूसरे संस्करण (2018) ने इसे “Lazy Element” तक विस्तृत किया क्योंकि functions और hierarchies भी आलसी हो सकते हैं। इलाज आमतौर पर तत्व को उसके callers में inline करना और उसे हटाना है।

## लक्षण

- एक छोटे method और अपनी कोई स्थिति न रखने वाली एक class, या ऐसी स्थिति के साथ जो केवल उस एक method द्वारा वापस पढ़ी जाती है।
- एक function जिसकी body एक अकेली अभिव्यक्ति है जो इसके नाम जितनी ही स्पष्ट पढ़ती है: `getZone(order)` जो `order.zone` लौटाता है।
- ठीक एक subclass वाली एक abstract base class, जहाँ base कोई व्यवहार नहीं जोड़ती और subclass सब कुछ override करती है।
- एक file या module जिसमें एक तुच्छ export है और एक स्थान पर import होता है।
- आप एक call को समझने के लिए परिभाषा खोलते हैं, और पाते हैं कि call site body को inline लिखने के साथ अधिक स्पष्ट होती।
- “यह अपनी class क्यों है?” जैसी code review टिप्पणियाँ जिनका कोई उत्तर नहीं दे सकता।

ध्यान दें कि क्या लक्षण *नहीं* है: छोटा होना। `isEligibleForFreeShipping` नामक एक दो-पंक्ति function जो एक संयुक्त शर्त को लपेटता है वास्तविक काम कर रहा है, क्योंकि इसका नाम वह इरादा समझाता है जो body नहीं करती। Fowler छोटे functions के प्रबल समर्थक हैं; परीक्षण यह है कि क्या नाम body से अधिक कहता है, यह नहीं कि कितनी पंक्तियाँ हैं।

## यह नुकसानदेह क्यों है

**हर तत्व ध्यान की लागत लेता है।** हर class या function कुछ ऐसा है जिसे एक पाठक को खोजना, खोलना, समझना, और याद रखना होगा। जब यह अर्थ ले जाता है, वह लागत [abstraction](https://en.wikipedia.org/wiki/Abstraction_(computer_science)) ख़रीदती है। जब यह कोई नहीं ले जाता, लागत शुद्ध overhead है। वह सूक्ति जिसे अक्सर [fundamental theorem of software engineering](https://en.wikipedia.org/wiki/Fundamental_theorem_of_software_engineering) कहा जाता है कहती है कि कोई भी समस्या [इनडायरेक्शन](../इनडायरेक्शन/) के एक और स्तर से हल की जा सकती है, और इसका सामान्य उपप्रमेय चेतावनी देता है कि बहुत अधिक स्तर अपनी एक समस्या बन जाते हैं।

**यह एक ऐसे design का सुझाव देता है जो वहाँ नहीं है।** एक `ZoneRateLookup` class संकेत देती है कि दरें देखने के बारे में कुछ दिलचस्प है: caching, एक दूरस्थ स्रोत, versioning। पाठक उस जटिलता की तलाश में जाते हैं और जब यह मौजूद नहीं होती तो समय बर्बाद करते हैं। इससे भी बुरा, वे class में जोड़ना शुरू कर सकते हैं क्योंकि इसका अस्तित्व संकेत देता है कि ऐसा तर्क वहीं होना चाहिए।

**यह सरल तर्क को बिखेरता है।** तीन files में फैले तीन lazy elements एक दस-पंक्ति गणना को एक ख़ज़ाने की खोज में बदल देते हैं। John Ousterhout इन्हें “shallow modules” कहते हैं: उनका interface लगभग उनके implementation जितना जटिल है, इसलिए वे कुछ नहीं छिपाते।

**यह बदलाव को धीमा बनाता है।** हर अतिरिक्त तत्व data आकार बदलने पर update करने का एक और स्थान है, wire करने के लिए एक और constructor, एक परीक्षण में एक और mock।

## कारण

- **refactoring के बाद सिकुड़न।** class ने एक बार बहुत कुछ किया; व्यवहार कहीं और चला गया और खोल रह गया। यह सबसे सामान्य कारण है, और एक निर्दोष।
- **नियोजित वृद्धि जो कभी नहीं हुई।** किसी ने तत्व को बढ़ने की उम्मीद में बनाया। जब वृद्धि स्पष्ट रूप से प्रत्याशित थी, smell [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) के साथ ओवरलैप होता है।
- **नियम-पालन।** “हर अवधारणा को अपनी class मिलती है” या “हर function पाँच पंक्तियों से कम होना चाहिए” बिना विवेक के लागू।
- **framework औपचारिकता।** एक परतदार template हर entity के लिए एक सर्विस, एक manager, और एक helper पर ज़ोर देता है, भले ही उनमें से एक के पास करने के लिए कुछ न हो।
- **हटाने का डर।** एक class हटाना इसे छोड़ने से अधिक जोखिम भरा लगता है, इसलिए lazy elements इकट्ठे होते हैं।

## उदाहरण

एक shipping module एक order भेजने की लागत की गणना करता है और ग्राहक को सूचित करता है। समय के साथ, इसका तर्क सरल हुआ, लेकिन संरचना नहीं।

```typescript
interface Order {
  id: string;
  customerEmail: string;
  weightGrams: number;
  destinationZone: "domestic" | "international";
}

interface Mailer {
  deliver(message: { to: string; subject: string; text: string }): Promise<void>;
}

const ZONE_RATES_CENTS_PER_KG = { domestic: 450, international: 1_800 } as const;

// Once fetched rates from a carrier API; now just reads a constant.
class ZoneRateLookup {
  rateFor(zone: Order["destinationZone"]): number {
    return ZONE_RATES_CENTS_PER_KG[zone];
  }
}

function getZone(order: Order): Order["destinationZone"] {
  return order.destinationZone;
}

class ShippingCostCalculator {
  private readonly rates = new ZoneRateLookup();

  calculate(order: Order): number {
    return Math.ceil(order.weightGrams / 1000) * this.rates.rateFor(getZone(order));
  }
}

abstract class BaseNotifier {
  protected formatSubject(subject: string): string {
    return subject;
  }
  abstract send(to: string, subject: string, body: string): Promise<void>;
}

class EmailNotifier extends BaseNotifier {
  constructor(private readonly mailer: Mailer) {
    super();
  }

  async send(to: string, subject: string, body: string): Promise<void> {
    await this.mailer.deliver({ to, subject: this.formatSubject(subject), text: body });
  }
}
```

यहाँ चार तत्व आलसी हैं। `ZoneRateLookup` एक object lookup को लपेटता है। `getZone` एक property read को लपेटता है। `ShippingCostCalculator` रखने लायक किसी स्थिति के बिना एक class है, एक गणना रखती है। `BaseNotifier` का एक अकेला subclass है और इसका एकमात्र ठोस method अपने argument को अपरिवर्तित लौटाता है।

[क्लास इनलाइन करें](../क्लास-इनलाइन-करें/), [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/), और [पदानुक्रम को समेटें](../पदानुक्रम-को-समेटें/) लागू करना तर्क को एक पठनीय स्थान पर छोड़ता है। एक नया function जानबूझकर प्रस्तुत किया गया है, क्योंकि इसका नाम कुछ ऐसा कहता है जो अंकगणित नहीं कहता:

```typescript
const billableKilograms = (weightGrams: number): number => Math.ceil(weightGrams / 1000);

export function shippingCostCents(order: Order): number {
  return billableKilograms(order.weightGrams) * ZONE_RATES_CENTS_PER_KG[order.destinationZone];
}

export class EmailNotifier {
  constructor(private readonly mailer: Mailer) {}

  async send(to: string, subject: string, body: string): Promise<void> {
    await this.mailer.deliver({ to, subject, text: body });
  }
}
```

और उपयोग, जो एक साइड इफ़ेक्ट के रूप में सरल हो गया, क्योंकि callers अब एक calculator object नहीं बनाते:

```typescript
export async function confirmShipment(order: Order, notifier: Pick<EmailNotifier, "send">): Promise<void> {
  const cost = shippingCostCents(order);
  await notifier.send(
    order.customerEmail,
    `Order ${order.id} has shipped`,
    `Shipping charged: $${(cost / 100).toFixed(2)}`,
  );
}
```

`Pick<EmailNotifier, "send">` parameter type का मतलब है कि परीक्षण मेल खाते `send` method वाला कोई भी object पास कर सकते हैं। TypeScript में, [structural typing](https://en.wikipedia.org/wiki/Structural_type_system) प्रतिस्थापन के लिए एक base class को अनावश्यक बनाता है, जो एक कारण है कि इस भाषा में single-subclass hierarchies इतनी अक्सर आलसी होती हैं।

## मददगार रीफ़ैक्टरिंग

- [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/): एक function की calls को बदलें जिसकी body इसके नाम जितनी स्पष्ट है, फिर इसे हटाएँ।
- [क्लास इनलाइन करें](../क्लास-इनलाइन-करें/): बहुत कम करने वाली एक class के features को उस class में ले जाएँ जो इसका उपयोग करती है, फिर इसे हटाएँ। यह [क्लास निकालें](../क्लास-निकालें/) का उलटा है।
- [पदानुक्रम को समेटें](../पदानुक्रम-को-समेटें/): एक superclass और subclass को मिलाएँ जो अब अलग होने के लिए पर्याप्त भिन्न नहीं हैं।
- [डेड कोड हटाएँ](../डेड-कोड-हटाएँ/): जब inline करना दिखाता है कि तत्व का बिल्कुल उपयोग नहीं हुआ, तो इसे सीधे हटाएँ।
- [मिडिल मैन हटाएँ](../मिडिल-मैन-हटाएँ/): जब तत्व आलसी है क्योंकि यह केवल calls को किसी अन्य object को आगे भेजता है।

## कब उपयोग करें

एक lazy element सहना उचित है जब:

- यह एक प्रकाशित इंटरफ़ेस है (एक एक्सपोर्टेड लाइब्रेरी एपीआई, एक प्लगइन अनुबंध, एक मॉड्यूल सीमा जिस पर दूसरी टीम निर्भर है) और इसे हटाना उपभोक्ताओं के लिए बिना किसी लाभ के उन्हें तोड़ देगा।
- यह एक सीम है जिसका आप सक्रिय रूप से उपयोग करते हैं: घड़ी, फ़ाइल सिस्टम, या एक तृतीय-पक्ष एसडीके के चारों ओर एक छोटा रैपर जो परीक्षणों को एक नकली स्थानापन्न करने देता है।
- यह एक डोमेन अवधारणा का नाम देता है जिस पर टीम चर्चा करती है, और कार्यान्वयन आज सरल है लेकिन नाम [ubiquitous language](https://martinfowler.com/bliki/UbiquitousLanguage.html) का हिस्सा है।
- यह एक निर्भरता को अलग करता है जिसे आप एक ठोस, निर्धारित कारण से जल्द बदलने की उम्मीद करते हैं, काल्पनिक नहीं।
- तत्व वास्तव में छोटा है लेकिन इसका नाम इसकी बॉडी से बेहतर इरादा समझाता है, जो बिल्कुल भी एक आलसी तत्व नहीं है।

## कब उपयोग न करें

तत्व को सहने के बजाय inline करें जब:

- पाठक बार-बार इसे खोलते हैं, कुछ दिलचस्प नहीं पाते, और caller पर लौटते हैं।
- इसमें नया तर्क सिर्फ़ इसलिए जोड़ा जा रहा है क्योंकि यह मौजूद है, एक ग़लत स्थान वाली ज़िम्मेदारी बढ़ाते हुए।
- यह एक दूसरे पर ढेर कई आलसी परतों में से एक है, इसलिए एक सरल call तीन files से यात्रा करती है।
- यह केवल इसलिए मौजूद है क्योंकि “हमें बाद में इसकी ज़रूरत हो सकती है” और बाद नहीं आया; इसे [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) मानें और हटाएँ।
- यह अतिरिक्त wiring के लिए मजबूर करता है, जैसे dependency-injection registrations या mock setups, जिनकी लागत तत्व के मूल्य से अधिक है।

## संबंधित पैटर्न

- [अनुमानित सामान्यता](../अनुमानित-सामान्यता/): एक काल्पनिक भविष्य के लिए बनाया गया एक तत्व एक विशिष्ट कारण से आलसी है; Lazy Element उन तत्वों को कवर करता है जो किसी भी कारण से पतले हैं, अक्सर सिकुड़ने के बाद।
- [मिडिल मैन](../मिडिल-मैन/): एक class जिसके methods ज़्यादातर किसी अन्य object को आगे भेजते हैं; प्रत्यायोजन के बारे में आलस्य का एक विशिष्ट प्रकार।
- [डेड कोड](../डेड-कोड/): कोड जो कभी नहीं चलता; एक lazy element उपयोग होता है, लेकिन कुछ नहीं जोड़ता।
- [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/), [क्लास इनलाइन करें](../क्लास-इनलाइन-करें/), [पदानुक्रम को समेटें](../पदानुक्रम-को-समेटें/): वे refactorings जो smell हटाती हैं।
- [इसे सरल रखें](../इसे-सरल-रखें/): वह सिद्धांत जिसका smell उल्लंघन करता है।
- [इनडायरेक्शन](../इनडायरेक्शन/): हर तत्व अप्रत्यक्षता जोड़ता है; यह smell वह अप्रत्यक्षता है जिसने अपने लिए भुगतान करना बंद कर दिया है।
- [बड़ी क्लास](../बड़ी-क्लास/): विपरीत विफलता; एक बड़ी class से निकालना आगे निकल सकता है और आलसी टुकड़े उत्पन्न कर सकता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, अध्याय 3, “Bad Smells in Code” (Kent Beck के साथ)। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण, Addison-Wesley, 1999, जहाँ smell “Lazy Class” के रूप में दिखता है।
- Martin Fowler, “Inline Class”, Refactoring catalog। <https://refactoring.com/catalog/inlineClass.html>
- Martin Fowler, “Inline Function”, Refactoring catalog। <https://refactoring.com/catalog/inlineFunction.html>
- Martin Fowler, “Collapse Hierarchy”, Refactoring catalog। <https://refactoring.com/catalog/collapseHierarchy.html>
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018, अध्याय 4, “Modules Should Be Deep”।
- Mika Mäntylä, Jari Vanhanen, और Casper Lassenius, “A Taxonomy and an Initial Empirical Study of Bad Smells in Code”, Proceedings of the International Conference on Software Maintenance (ICSM), IEEE, 2003। Lazy Class को “dispensable” smells के साथ समूहित करता है।
- Martin Fowler, “CodeSmell”, martinfowler.com। <https://martinfowler.com/bliki/CodeSmell.html>
- Wikipedia, “Code smell”। <https://en.wikipedia.org/wiki/Code_smell>
