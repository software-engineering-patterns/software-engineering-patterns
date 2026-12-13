---
title: रेफ़रेंस को वैल्यू में बदलें
slug: रेफ़रेंस-को-वैल्यू-में-बदलें
category: refactorings
kind: refactoring
summary: reference द्वारा साझा एक छोटे, परिवर्तनशील object को एक अपरिवर्तनीय मान में बदलें जिसकी तुलना इसकी सामग्री से होती है और जिसे बदला जाता है, कभी उसी स्थान पर update नहीं किया जाता।
aliases:
  - रेफ़रेंस को वैल्यू में बदलें
  - Change Reference to Value
tags:
  - refactoring
  - value-object
  - immutability
  - data
related:
  - वैल्यू-को-रेफ़रेंस-में-बदलें
  - वैल्यू-ऑब्जेक्ट
  - अपरिवर्तनीय-ऑब्जेक्ट
  - सेटिंग-मेथड-हटाएँ
  - प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें
  - परिवर्तनशील-डेटा
  - साझा-परिवर्तनशील-स्टेट
  - एंटिटी
---
# रेफ़रेंस को वैल्यू में बदलें

## सारांश

Change Reference to Value एक object लेता है जो किसी अन्य object के अंदर nested है और उसी स्थान पर update होता है, और इसे एक [value object](https://en.wikipedia.org/wiki/Value_object) में बदलता है: अपरिवर्तनीय, इसकी सामग्री द्वारा तुलना किया गया, और जब भी इसे बदलने की ज़रूरत हो पूरे रूप में बदला गया। `order.address.setStreet(...)` call करने के बजाय, आप order को एक नया address देते हैं। aliasing bugs, जहाँ एक reference के ज़रिए object बदलना चुपचाप इसे हर अन्य धारक के लिए बदल देता है, असंभव हो जाते हैं। यह Martin Fowler की *Refactoring* में data को व्यवस्थित करने पर अध्याय में दिखता है, और इसका उलटा [वैल्यू को रेफ़रेंस में बदलें](../वैल्यू-को-रेफ़रेंस-में-बदलें/) है।

## प्रेरणा

जब एक object दूसरे को रखता है, तो आंतरिक object को दो में से एक तरह से माना जा सकता है। यह एक reference हो सकता है: अपनी पहचान वाली एक चीज़ जिसे आप update करते हैं, और जिसके updates इसे रखने वाला हर कोई देखता है। या यह एक मान हो सकता है: data का एक टुकड़ा, जैसे एक संख्या या एक तिथि, जिसे आप कभी update नहीं करते बल्कि बदलते हैं। दोनों वैध हैं, और विकल्प अर्थ के बारे में है। यह refactoring जिस प्रश्न का उत्तर देती है वह है: जब आंतरिक object वास्तव में data है, तो यह एक साझा, परिवर्तनशील चीज़ की तरह व्यवहार क्यों कर रहा है?

परिवर्तनशील आंतरिक objects के साथ परेशानी [aliasing](https://en.wikipedia.org/wiki/Aliasing_(computing)) है। दो variables एक ही object की ओर इशारा करते हैं, उनमें से एक इसे बदलता है, और दूसरा आश्चर्यचकित होता है। Fowler इसे aliasing bug कहते हैं। business कोड में क्लासिक आकार: एक order रखे जाने पर ग्राहक के shipping address को कॉपी करता है, लेकिन “कॉपी” का वास्तव में मतलब “एक reference संग्रहीत करना” है। महीनों बाद ग्राहक स्थानांतरित होता है और अपना address update करता है, और हर ऐतिहासिक order, invoice, और packing slip अब दावा करता है कि इसे नए स्थान पर भेजा गया था। कुछ भी crash नहीं हुआ। records बस ग़लत हैं।

मान बदलाव को स्पष्ट बनाकर इसे हल करते हैं। अगर एक address को संशोधित नहीं किया जा सकता, तो जो कोई भी एक रखता है जानता है कि यह जैसा है वैसा रहेगा, और ग्राहक के address को “बदलने” का एकमात्र तरीका ग्राहक को एक अलग address object देना है। order पुराना रखता है। आप मानों को स्वतंत्र रूप से इधर-उधर पास भी कर सकते हैं, उन्हें sets में रख सकते हैं, उन्हें cache keys के रूप में उपयोग कर सकते हैं, और उन्हें locks के बिना threads या workers के पार साझा कर सकते हैं, क्योंकि कुछ भी उन्हें mutate नहीं कर सकता।

विशिष्ट संकेत:

- setters वाला एक छोटा object (एक address, एक धन राशि, एक तिथि range, एक phone नंबर, एक coordinate) जो कई अन्य objects द्वारा रखा जाता है।
- इधर-उधर बिखरी रक्षात्मक प्रतियाँ: इसे संग्रहीत करने या return करने से पहले `{ ...address }` या `structuredClone(range)`, क्योंकि कोई एक बार जल गया।
- call sites पर field दर field लिखी गई समानता जाँचें, क्योंकि `===` पहचान की तुलना करता है और किसी का यह मतलब नहीं था।
- bugs जहाँ एक स्थान पर data बदलना अप्रत्याशित रूप से इसे दूसरे में बदलता है।
- [प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/) जिसे अभी [प्रिमिटिव को ऑब्जेक्ट से बदलें](../प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें/) के साथ ठीक किया गया है, जहाँ नई class डिफ़ॉल्ट रूप से परिवर्तनशील निकली।

## प्रक्रिया

1. **जाँचें कि उम्मीदवार class अपरिवर्तनीय है या अपरिवर्तनीय बन सकती है।** इसकी ऐसी पहचान नहीं होनी चाहिए जो domain के लिए मायने रखती हो। अगर समान fields वाले दो instances को अलग चीज़ों के रूप में माना जाना चाहिए (दो ग्राहक दोनों का नाम Ana Silva), तो यह एक [एंटिटी](../एंटिटी/) है, एक मान नहीं, और यह refactoring इसके लिए ग़लत है।
2. **हर setter के लिए, [सेटिंग मेथड हटाएँ](../सेटिंग-मेथड-हटाएँ/) लागू करें।** जिन callers ने setter का उपयोग किया वे अब बदले गए field के साथ एक नया instance बनाते हैं और इसे धारक को assign करते हैं। `withStreet(street)` जैसा एक सुविधा method जो एक संशोधित प्रति return करता है उन call sites को छोटा रखता है।
3. **fields को `readonly` बनाएँ।** TypeScript में, compiler तब किसी भी शेष assignment को अस्वीकार करता है। अतिरिक्त सुरक्षा के लिए, constructor में instance को `Object.freeze` करें ताकि JavaScript callers भी इसे mutate न कर सकें।
4. **मान-आधारित समानता प्रदान करें।** TypeScript और JavaScript में operator overloading नहीं है, इसलिए `===` अभी भी references की तुलना करेगा। एक `equals(other)` method जोड़ें जो fields की तुलना करता है, और एक स्थिर `key` या `toString` अगर instances को `Map` keys या set सदस्यों के रूप में उपयोग करने की ज़रूरत है।
5. **परीक्षण चलाएँ।** उन स्थानों को खोजें जो साझा mutation पर निर्भर थे: कोड जिसने आंतरिक object को बदला और बाहरी object से पुनः assignment के बिना बदलाव देखने की अपेक्षा की। उन स्थानों को अब नया मान धारक को assign करना होगा।
6. **उन रक्षात्मक प्रतियों को हटाएँ** जिनकी अब ज़रूरत नहीं है, और commit करें।

validation constructor में होना चाहिए। एक मान जो केवल वैध बनाया जा सकता है, और इसके बाद कभी नहीं बदल सकता, अपने पूरे जीवन के लिए वैध रहता है, जो बहुत कम कोड के लिए एक मज़बूत [class invariant](https://en.wikipedia.org/wiki/Class_invariant) है।

## उदाहरण

एक online store एक ग्राहक का डिफ़ॉल्ट shipping address रखता है, और हर order दर्ज करता है कि इसे कहाँ भेजा गया। address class में public setters हैं।

```typescript
export class Address {
  constructor(
    public street: string,
    public city: string,
    public postalCode: string,
    public country: string,
  ) {}

  setStreet(street: string): void {
    this.street = street;
  }

  setPostalCode(postalCode: string): void {
    this.postalCode = postalCode;
  }
}

export class Customer {
  constructor(readonly id: string, public defaultAddress: Address) {}
}

export class Order {
  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly shipTo: Address,
  ) {}
}

export function placeOrder(customer: Customer, orderId: string): Order {
  return new Order(orderId, customer.id, customer.defaultAddress);
}

// Usage
const customer = new Customer("C-17", new Address("12 Elm St", "Springfield", "62701", "US"));
const firstOrder = placeOrder(customer, "ORD-1001");

// The customer moves.
customer.defaultAddress.setStreet("400 Oak Ave");
customer.defaultAddress.setPostalCode("62704");

console.log(firstOrder.shipTo.street); // "400 Oak Ave": the past order changed
```

`Order.shipTo` पर `readonly` भ्रामक है। यह किसी को order को एक अलग address की ओर इंगित करने से रोकता है, लेकिन यह address को स्वयं बदलने से रोकने के लिए कुछ नहीं करता। order और ग्राहक एक परिवर्तनशील object साझा करते हैं।

**चरण 1 से 3: setters हटाएँ और fields को freeze करें।** इस domain में एक address की अपनी कोई पहचान नहीं है: एक ही street, शहर, postal code, और देश वाले दो addresses एक ही address हैं। इसलिए यह एक मान हो सकता है। setters को “wither” methods से बदलें जो एक नया instance return करते हैं।

```typescript
export class Address {
  constructor(
    readonly street: string,
    readonly city: string,
    readonly postalCode: string,
    readonly country: string,
  ) {
    if (!/^[A-Z]{2}$/.test(country)) {
      throw new RangeError(`Country must be an ISO 3166 alpha-2 code, got "${country}"`);
    }
    Object.freeze(this);
  }

  withStreet(street: string): Address {
    return new Address(street, this.city, this.postalCode, this.country);
  }

  withPostalCode(postalCode: string): Address {
    return new Address(this.street, this.city, postalCode, this.country);
  }

  // Step 4: equality by content.
  equals(other: Address): boolean {
    return (
      this.street === other.street &&
      this.city === other.city &&
      this.postalCode === other.postalCode &&
      this.country === other.country
    );
  }

  get key(): string {
    return [this.country, this.postalCode, this.city, this.street].join("|");
  }
}
```

**चरण 5: mutation पर निर्भर callers को ठीक करें।** compiler अब `customer.defaultAddress.setStreet(...)` को अस्वीकार करता है। ग्राहक का address बदला जाना चाहिए, जो वास्तव में एक स्थानांतरण है।

```typescript
export class Customer {
  constructor(readonly id: string, private address: Address) {}

  get defaultAddress(): Address {
    return this.address;
  }

  moveTo(newAddress: Address): void {
    this.address = newAddress;
  }
}

// Usage
const customer = new Customer("C-17", new Address("12 Elm St", "Springfield", "62701", "US"));
const firstOrder = placeOrder(customer, "ORD-1001");

customer.moveTo(customer.defaultAddress.withStreet("400 Oak Ave").withPostalCode("62704"));

console.log(firstOrder.shipTo.street); // "12 Elm St": history is preserved
console.log(customer.defaultAddress.street); // "400 Oak Ave"

// Equality by content, usable for deduplication.
const sameAsBefore = new Address("12 Elm St", "Springfield", "62701", "US");
console.log(sameAsBefore.equals(firstOrder.shipTo)); // true
console.log(sameAsBefore === firstOrder.shipTo); // false: different instances

const uniqueDestinations = new Map<string, Address>();
for (const address of [firstOrder.shipTo, sameAsBefore, customer.defaultAddress]) {
  uniqueDestinations.set(address.key, address);
}
console.log(uniqueDestinations.size); // 2
```

ध्यान दें कि `Customer` अभी भी परिवर्तनशील है, और होना चाहिए। एक ग्राहक एक entity है: इसकी एक पहचान (`C-17`) है जो बनी रहती है जबकि इसके attributes बदलते हैं। refactoring address पर लागू हुई, सब कुछ पर नहीं। यह [domain-driven design](https://en.wikipedia.org/wiki/Domain-driven_design) में सामान्य परिणाम है: पहचान और जीवनचक्र वाली entities, जो मानों को रखती हैं जिन्हें पूरे रूप में बदला जाता है।

यह भी ध्यान दें कि आपको क्या नहीं लिखना पड़ा: `placeOrder` में एक रक्षात्मक प्रति। क्योंकि एक `Address` बदल नहीं सकता, इसे ग्राहक और order के बीच साझा करना पूरी तरह सुरक्षित है। अपरिवर्तनीयता साझा करने को ख़तरनाक के बजाय सस्ता बनाती है।

## कब उपयोग करें

- **जब एक छोटा ऑब्जेक्ट साझा है और इसमें बदलाव आश्चर्यजनक हैं।** अगर किसी को कभी पूछना पड़ा है “इस पते को किसने बदला?”, तो इसे एक मान बनाएँ।
- **जब ऑब्जेक्ट एक चीज़ के बजाय एक माप, मात्रा, या विवरण का प्रतिनिधित्व करता है:** धन, तिथियाँ और तिथि सीमाएँ, पते, निर्देशांक, इकाइयाँ, रंग, संस्करण संख्याएँ।
- **जब आप इंस्टेंस की तुलना सामग्री से करते हैं।** कॉल साइट्स पर फ़ील्ड-दर-फ़ील्ड तुलनाएँ एक संकेत हैं कि क्लास एक इक्वल्स मेथड और मान सिमेंटिक्स चाहती है।
- **जब आपको इंस्टेंस को कुंजी या सेट सदस्यों के रूप में उपयोग करने की ज़रूरत है,** या उनके द्वारा परिणामों को कैश करना है। परिवर्तनशील कुंजियाँ बदलने पर मैप्स को दूषित करती हैं।
- **जब ऑब्जेक्ट एसिंक्रोनस कार्यों, वर्कर्स, या मॉड्यूल के बीच पास होता है** और आप लॉक के बिना समवर्ती संशोधन को ख़ारिज करना चाहते हैं। [साझा परिवर्तनशील स्टेट](../साझा-परिवर्तनशील-स्टेट/) देखें।
- **जब आप इतिहास दर्ज करना चाहते हैं।** ऑर्डर, इनवॉइस, और ऑडिट रिकॉर्ड को मानों को वैसे ही पकड़ना चाहिए जैसे वे थे, लगातार बदलते डेटा के जीवित लिंक नहीं।

## कब उपयोग न करें

- **जब object की पहचान मायने रखती है।** अगर एक update को object रखने वाले सभी को दिखना चाहिए, क्योंकि यह वही वास्तविक दुनिया की चीज़ है, तो इसे एक reference रखें। एक ग्राहक, एक account, या एक catalog में एक product एक entity है। उस दिशा में जाने के लिए [वैल्यू को रेफ़रेंस में बदलें](../वैल्यू-को-रेफ़रेंस-में-बदलें/) का उपयोग करें।
- **जब object बड़ा है और छोटे तरीकों से अक्सर बदलता है।** हर छोटे संपादन के लिए एक बड़े object को बदलना allocation churn बनाता है और धीमा हो सकता है। structural sharing वाली persistent data संरचनाएँ मदद करती हैं, लेकिन कभी-कभी एक सावधानी से encapsulated परिवर्तनशील object सरल है।
- **जब एक object-relational mapper या framework को परिवर्तनशील, पहचान-tracked objects की आवश्यकता है।** कुछ persistence libraries हर class को setters के साथ एक entity के रूप में map करती हैं। इससे लड़ने से पहले जाँचें कि क्या आपकी embedded या value types का समर्थन करती है ([एम्बेडेड वैल्यू](../एम्बेडेड-वैल्यू/) देखें)।
- **जब प्रदर्शन-महत्वपूर्ण कोड जानबूझकर एक buffer का पुन: उपयोग करता है,** जैसे एक game loop garbage collection pauses से बचने के लिए एक vector को उसी स्थान पर update करता है। यह एक जानबूझकर समझौता है। इसे स्थानीय और प्रलेखित रखें।

## उलटी रीफ़ैक्टरिंग

[वैल्यू को रेफ़रेंस में बदलें](../वैल्यू-को-रेफ़रेंस-में-बदलें/) उलटा है। इसका उपयोग करें जब आप पाएँ कि जिसे आपने एक मान माना उसकी प्रतियाँ वास्तव में एक साझा चीज़ का प्रतिनिधित्व करती हैं, और एक प्रति को update करने से वे सभी update होनी चाहिए।

## संबंधित पैटर्न

- [वैल्यू को रेफ़रेंस में बदलें](../वैल्यू-को-रेफ़रेंस-में-बदलें/): उलटा, जब साझा पहचान वह है जिसकी आपको ज़रूरत है।
- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): वह design pattern जो यह refactoring उत्पन्न करती है।
- [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/): उन objects की व्यापक तकनीक जिनकी state निर्माण के बाद बदल नहीं सकती।
- [सेटिंग मेथड हटाएँ](../सेटिंग-मेथड-हटाएँ/): मुख्य यांत्रिक कदम, हर setter पर लागू।
- [प्रिमिटिव को ऑब्जेक्ट से बदलें](../प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें/): अक्सर वह class बनाता है जिसे आप फिर एक मान में बदलते हैं।
- [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/): वह code smell जिसे मान semantics कम करते हैं।
- [साझा परिवर्तनशील स्टेट](../साझा-परिवर्तनशील-स्टेट/): सिस्टम पैमाने पर aliasing bugs के पीछे का anti-pattern।
- [एंटिटी](../एंटिटी/): समकक्ष अवधारणा; attributes के बजाय पहचान द्वारा परिभाषित objects।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 9, “Organizing Data”, Change Reference to Value और इसके उलटे को कवर करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Change Reference to Value”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/changeReferenceToValue.html>
- Martin Fowler, “ValueObject”, martinfowler.com bliki। <https://martinfowler.com/bliki/ValueObject.html>
- Martin Fowler, “AliasingBug”, martinfowler.com bliki। <https://martinfowler.com/bliki/AliasingBug.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। Value Object pattern। <https://martinfowler.com/eaaCatalog/valueObject.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। अध्याय 5 Entities को Value Objects से अलग करता है। <https://www.domainlanguage.com/ddd/>
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। Item 17, “Minimize mutability”।
- Wikipedia, “Value object”। <https://en.wikipedia.org/wiki/Value_object>
- Wikipedia, “Immutable object”। <https://en.wikipedia.org/wiki/Immutable_object>
