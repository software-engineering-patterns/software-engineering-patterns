---
title: कंस्ट्रक्टर को फ़ैक्टरी फ़ंक्शन से बदलें
slug: कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें
category: refactorings
kind: refactoring
summary: "एक constructor की प्रत्यक्ष calls को एक नामित function से बदलें जो object बनाता है, ताकि निर्माण का एक अर्थपूर्ण नाम हो सके, यह एक subclass चुन सके, instances का पुन: उपयोग कर सके, या पहले validate कर सके।"
aliases:
  - कंस्ट्रक्टर को फ़ैक्टरी फ़ंक्शन से बदलें
  - कंस्ट्रक्टर को फ़ैक्टरी मेथड से बदलें
  - Replace Constructor with Factory Function
  - Replace Constructor with Factory Method
  - Replace Constructors with Creation Methods
tags:
  - refactoring
  - object-creation
  - constructors
  - encapsulation
related:
  - फ़ैक्टरी-मेथड
  - फ़ैक्टरी
  - बिल्डर
  - टाइप-कोड-को-सबक्लास-से-बदलें
  - सेटिंग-मेथड-हटाएँ
  - फ़ंक्शन-डिक्लेरेशन-बदलें
  - फ़्लैग-आर्गुमेंट-हटाएँ
---
# कंस्ट्रक्टर को फ़ैक्टरी फ़ंक्शन से बदलें

## सारांश

Replace Constructor with Factory Function एक class के constructor को एक सामान्य function (या एक static method) के पीछे छिपाता है जो object बनाता और return करता है। callers `new Shipment(order, "express", true)` के बजाय `createExpressShipment(order)` लिखते हैं। क्योंकि factory बस एक function है, इसका एक नाम हो सकता है जो कहे कि आपको किस प्रकार का object मिलता है, यह एक subclass या एक cached instance return कर सकता है, और यह किसी object के मौजूद होने से पहले inputs को validate कर सकता है। Martin Fowler के पहले संस्करण ने इसे Replace Constructor with Factory Method कहा; Joshua Bloch की *Effective Java* वही तर्क “consider static factory methods instead of constructors” के रूप में देती है।

## प्रेरणा

constructors विशेष functions हैं, और उनकी विशेषता उनकी सीमा भी है। TypeScript में, और अधिकांश class-आधारित भाषाओं में:

- **एक constructor का एक नाम है: class नाम।** `new Shipment(...)` आपको नहीं बता सकता कि आप एक standard, express, या freight shipment बना रहे हैं। आप type codes और flag arguments पर वापस आते हैं जिन्हें callers को सही करना होगा।
- **एक constructor को `new` के साथ call करना होगा।** यह इसे एक function के रूप में इधर-उधर पास करना अजीब बनाता है, और कोड जो “कुछ जो shipments बनाता है” चाहता है उसे जानना पड़ता है कि यह एक class से निपट रहा है।
- **एक constructor हमेशा ठीक उस class का एक नया instance बनाता है।** यह अपने arguments द्वारा चुना गया एक subclass return नहीं कर सकता, एक मौजूदा instance का पुन: उपयोग नहीं कर सकता, या अमान्य input के लिए `null` या एक error परिणाम return नहीं कर सकता। (JavaScript तकनीकी रूप से एक constructor को एक अलग object return करने देता है, लेकिन TypeScript कोड जो इस पर निर्भर करता है आश्चर्यजनक और अच्छी तरह type करने में कठिन है।)
- **एक class का केवल एक constructor कार्यान्वयन हो सकता है।** TypeScript overload signatures का समर्थन करता है, लेकिन एक अकेली body को हर संयोजन संभालना होगा, जो वैकल्पिक parameters और type जाँचों की उलझन उत्पन्न करता है।

एक factory function की इनमें से कोई सीमा नहीं है। इसका एक नाम है जिसे आप चुनते हैं, और आपके पास जितनी ज़रूरत हो उतने हो सकते हैं। इसे एक मान के रूप में पास किया जा सकता है। यह कोई भी subtype return कर सकता है, एक नए object और एक cached के बीच तय कर सकता है, या throw करने के बजाय एक `Result` return कर सकता है। और क्योंकि callers `new ClassName` के बजाय function पर निर्भर करते हैं, आप बाद में उन्हें छुए बिना बदल सकते हैं कि यह क्या return करता है।

वह अंतिम बिंदु अक्सर वास्तविक प्रेरणा है। Fowler का अपना उदाहरण `new Employee(name, "E")` को, जहाँ `"E"` engineer के लिए एक type code है, `createEngineer(name)` से बदलता है। एक बार callers factory का उपयोग करते हैं, type code छिप जाता है, और आप किसी caller के ध्यान दिए बिना [टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/) पर आगे बढ़ सकते हैं। factory वह seam है जो बड़े बदलाव को सुरक्षित बनाता है।

### यह creational patterns से कैसे भिन्न है

इस catalog में object निर्माण के बारे में कई प्रविष्टियाँ हैं, और उन्हें धुंधला करना आसान है:

- **यह refactoring** एक छोटा, स्थानीय बदलाव है: एक constructor को एक बेहतर नाम वाले function में लपेटें। कोई नए interfaces नहीं, creators का कोई hierarchy नहीं।
- **[फ़ैक्टरी मेथड](../फ़ैक्टरी-मेथड/)** Gang of Four pattern है जिसमें एक superclass एक निर्माण method परिभाषित करता है और subclasses यह तय करने के लिए इसे override करते हैं कि कौन सी concrete class बनानी है। यह inheritance के ज़रिए polymorphic निर्माण के बारे में है। इस refactoring द्वारा उत्पन्न एक factory function को कोई override नहीं करता।
- **[फ़ैक्टरी](../फ़ैक्टरी/)** एक object या function के सामान्य विचार को नाम देता है जिसका काम अन्य objects बनाना है, जटिल aggregates के लिए एक factory के Domain-Driven Design अर्थ सहित।
- **[एब्स्ट्रैक्ट फ़ैक्टरी](../एब्स्ट्रैक्ट-फ़ैक्टरी/)** संबंधित objects के परिवार बनाने के लिए एक interface प्रदान करता है, ताकि client कोड एक बार में परिवार बदल सके।
- **[बिल्डर](../बिल्डर/)** एक जटिल object के चरण-दर-चरण निर्माण को इसके अंतिम प्रतिनिधित्व से अलग करता है। इसके लिए हाथ बढ़ाएँ जब कई वैकल्पिक भाग हों, बजाय कुछ अलग, नामित प्रकारों के।

इस refactoring को लागू करना अक्सर उन patterns में से एक की ओर पहला कदम होता है, और अक्सर एकमात्र कदम जिसकी आपको ज़रूरत है।

## प्रक्रिया

1. **एक factory function बनाएँ।** इसकी body उन्हीं arguments के साथ constructor को call करती है, या उन arguments के लिए निश्चित मानों के साथ जिन्हें नाम अब निहित करता है (उदाहरण के लिए, एक type code)। इसे एक नाम दें जो कहे कि यह क्या बनाता है।
2. **constructor की हर call को factory function की एक call से बदलें।** हर एक के बाद, या यांत्रिक प्रतिस्थापनों के हर batch के बाद परीक्षण चलाएँ।
3. **constructor की दृश्यता को जितना हो सके सीमित करें।** TypeScript में, इसे `private` चिह्नित करें अगर factory class पर एक static method है। अगर factory उसी module में एक शीर्ष-स्तरीय function है, तो compiler यह लागू नहीं कर सकता कि केवल यह `new` को call करे, इसलिए class मान को export न करने (केवल इसका type export करें), एक lint नियम, या एक code review परंपरा पर निर्भर रहें।

Fowler का दूसरा संस्करण एक शीर्ष-स्तरीय function का उपयोग करता है और नोट करता है कि दृश्यता प्रतिबंध JavaScript में व्यक्त करना कठिन है। TypeScript में एक `private constructor` के साथ एक static method आपको प्रवर्तन मुफ़्त देता है, factory के class पर रहने की कीमत पर। दोनों उचित हैं; इस आधार पर चुनें कि क्या आप constructor को सील करना चाहते हैं।

## उदाहरण

एक fulfillment सर्विस shipments बनाती है। constructor एक service-level type code और एक Boolean flag लेता है, और इसने नियमों की एक सूची विकसित की है जिसे callers को जानना होगा।

```typescript
type ServiceLevel = "standard" | "express" | "freight";

export class Shipment {
  constructor(
    readonly orderId: string,
    readonly serviceLevel: ServiceLevel,
    readonly weightGrams: number,
    readonly requiresSignature: boolean,
  ) {}

  get carrierCode(): string {
    switch (this.serviceLevel) {
      case "standard": return "POST";
      case "express": return "AIR";
      case "freight": return "LTL";
    }
  }

  get promisedDays(): number {
    return this.serviceLevel === "express" ? 1 : this.serviceLevel === "standard" ? 5 : 10;
  }
}
```

callers business नियमों को फैलाते हैं: express shipments को हमेशा एक हस्ताक्षर की आवश्यकता होती है, freight केवल 30 किलोग्राम से अधिक के parcels के लिए है, और किसी को याद नहीं कि कौन सा Boolean क्या मतलब रखता है।

```typescript
// checkout
const s1 = new Shipment(order.id, "express", parcel.weightGrams, true);

// warehouse bulk import
const s2 = new Shipment(row.orderId, "freight", row.weightGrams, false);

// customer service re-ship tool
const s3 = new Shipment(ticket.orderId, "standard", ticket.weightGrams, false);
```

**चरण 1: नामित factories बनाएँ।** उन नियमों को उनमें रखें जिन्हें हर caller दोहरा रहा था। एक private constructor किसी को भी उन नियमों को दरकिनार करने से रोकता है।

```typescript
export class Shipment {
  private constructor(
    readonly orderId: string,
    readonly serviceLevel: ServiceLevel,
    readonly weightGrams: number,
    readonly requiresSignature: boolean,
  ) {}

  static standard(orderId: string, weightGrams: number): Shipment {
    return new Shipment(orderId, "standard", weightGrams, false);
  }

  static express(orderId: string, weightGrams: number): Shipment {
    return new Shipment(orderId, "express", weightGrams, true);
  }

  static freight(orderId: string, weightGrams: number): Shipment {
    if (weightGrams < 30_000) {
      throw new RangeError(`Freight requires at least 30 kg, got ${weightGrams / 1000} kg`);
    }
    return new Shipment(orderId, "freight", weightGrams, false);
  }

  // carrierCode and promisedDays unchanged
}
```

**चरण 2: constructor calls बदलें।** calls अब business भाषा की तरह पढ़ती हैं।

```typescript
const s1 = Shipment.express(order.id, parcel.weightGrams);
const s2 = Shipment.freight(row.orderId, row.weightGrams);
const s3 = Shipment.standard(ticket.orderId, ticket.weightGrams);
```

**चरण 3: constructor पहले से private है,** इसलिए कोई भी बचा `new Shipment(...)` एक compile error है।

factories वे दरवाज़े खोलती हैं जिन्हें constructor ने बंद रखा। bulk importer एक spreadsheet से सेवा स्तर को एक string के रूप में प्राप्त करता है, इसलिए यह एक function चाहता है जो सही factory चुने और throw किए बिना ख़राब पंक्तियों की रिपोर्ट करे:

```typescript
type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export function shipmentFromRow(row: {
  orderId: string;
  serviceLevel: string;
  weightGrams: number;
}): Result<Shipment> {
  try {
    switch (row.serviceLevel) {
      case "standard": return { ok: true, value: Shipment.standard(row.orderId, row.weightGrams) };
      case "express": return { ok: true, value: Shipment.express(row.orderId, row.weightGrams) };
      case "freight": return { ok: true, value: Shipment.freight(row.orderId, row.weightGrams) };
      default: return { ok: false, error: `Unknown service level "${row.serviceLevel}"` };
    }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

const results = importedRows.map(shipmentFromRow);
const failures = results.filter((r) => !r.ok);
```

एक constructor एक `Result` return नहीं कर सकता था। और बाद में, जब express shipments को air carrier के customs data के लिए अतिरिक्त fields की ज़रूरत होती है, तो आप [टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/) लागू कर सकते हैं और `Shipment.express` को एक `ExpressShipment` return करने दे सकते हैं। कोई caller नहीं बदलता, क्योंकि किसी caller ने कभी concrete class का नाम नहीं लिया।

factory functions सादे मान भी हैं, जो वहाँ मदद करता है जहाँ एक function अपेक्षित है:

```typescript
const reshipFactories = { standard: Shipment.standard, express: Shipment.express } as const;
const make = reshipFactories[ticket.requestedLevel];
const reship = make(ticket.orderId, ticket.weightGrams);
```

इस उदाहरण में static methods `this` का उपयोग नहीं करते, इसलिए उन्हें unbound पास करना सुरक्षित है।

## कब उपयोग करें

- **जब कंस्ट्रक्टर एक टाइप कोड या फ़्लैग लेता है जिसे कॉलर्स को सही करना होगा।** एक्सप्रेस और फ़्रेट जैसी नामित फ़ैक्टरियाँ कोड को एक अर्थ से बदलती हैं। [फ़्लैग आर्गुमेंट हटाएँ](../फ़्लैग-आर्गुमेंट-हटाएँ/) देखें।
- **जब आप एक सबक्लास रिटर्न करना चाहते हैं, या बाद में कर सकते हैं।** फ़ैक्टरी [टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/) और एक इंटरफ़ेस के अलग कार्यान्वयन रिटर्न करने के लिए सीम है।
- **जब निर्माण को कभी-कभी एक इंस्टेंस का पुन: उपयोग करना चाहिए।** कैशिंग, इंटर्निंग, या एक साझा कॉन्स्टेंट (जैसे मनी.ज़ीरो) रिटर्न करना न्यू के साथ असंभव है।
- **जब अमान्य इनपुट को एक अपवाद के बजाय एक परिणाम उत्पन्न करना चाहिए,** या जब वैलिडेशन किसी ऑब्जेक्ट के मौजूद होने से पहले चलना चाहिए।
- **जब एक ऑब्जेक्ट बनाने के कई तरीके एक ही पैरामीटर टाइप लेते हैं।** टेम्परेचर.फ़्रॉमसेल्सियस(21) और टेम्परेचर.फ़्रॉमफ़ैरेनहाइट(70) दोनों एक संख्या वाले कंस्ट्रक्टर नहीं हो सकते।
- **जब आपको एक मान के रूप में एक निर्माण फ़ंक्शन की ज़रूरत है,** डिपेंडेंसी इंजेक्शन, कॉन्फ़िगरेशन टेबल, या हायर-ऑर्डर कोड के लिए।

## कब उपयोग न करें

- **जब class को बनाने का एक स्पष्ट तरीका है।** `new Point(x, y)` पूरी तरह स्पष्ट है। एक `createPoint` wrapper अर्थ जोड़े बिना एक नाम जोड़ता है।
- **जब एक framework को class instantiate करनी होगी।** dependency injection containers, ORMs, और decorator-आधारित frameworks अक्सर constructors को सीधे call करते हैं। constructor को उनके लिए सुलभ रखें, और अगर आप अभी भी चाहते हैं तो application कोड के लिए factories जोड़ें।
- **जब subclassing अपेक्षित है।** एक `private` constructor subclasses को `super(...)` call करने से रोकता है। `protected` का उपयोग करें अगर subclasses design का भाग हैं।
- **जब object के कई वैकल्पिक भाग हैं।** दस संयोजनों के लिए दस factories एक [बिल्डर](../बिल्डर/) या एक options object से बदतर है।
- **जब आपको वास्तव में polymorphic निर्माण की ज़रूरत है।** अगर अलग संदर्भों को objects के अलग परिवार बनाने होंगे, तो एक अकेला factory function एक switch कथन में बदल जाएगा। इसके बजाय [फ़ैक्टरी मेथड](../फ़ैक्टरी-मेथड/) या [एब्स्ट्रैक्ट फ़ैक्टरी](../एब्स्ट्रैक्ट-फ़ैक्टरी/) का उपयोग करें।

## उलटी रीफ़ैक्टरिंग

Fowler की catalog में कोई नामित उलटा नहीं है। जब एक factory function कुछ नहीं जोड़ता निकलता है (यह उन्हीं arguments के साथ constructor को call करता है और इसका कोई बेहतर नाम नहीं है), तो इसके callers पर [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/) लागू करें और constructor को फिर से public बनाएँ।

## संबंधित पैटर्न

- [फ़ैक्टरी मेथड](../फ़ैक्टरी-मेथड/): override योग्य methods के ज़रिए निर्माण के लिए Gang of Four pattern; यह refactoring अक्सर इसका पहला कदम है।
- [फ़ैक्टरी](../फ़ैक्टरी/): एक समर्पित creator object या function का व्यापक विचार।
- [एब्स्ट्रैक्ट फ़ैक्टरी](../एब्स्ट्रैक्ट-फ़ैक्टरी/): एक interface के पीछे संबंधित objects के परिवार बनाना।
- [बिल्डर](../बिल्डर/): बेहतर उपकरण जब निर्माण में कई वैकल्पिक भाग शामिल हों।
- [टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/): वह refactoring जिसे यह सबसे अधिक बार सक्षम करती है।
- [सेटिंग मेथड हटाएँ](../सेटिंग-मेथड-हटाएँ/): मानों को निर्माण में ले जाता है; नामित factories परिणामी constructors को पठनीय रखती हैं।
- [फ़्लैग आर्गुमेंट हटाएँ](../फ़्लैग-आर्गुमेंट-हटाएँ/): एक constructor को पास किया गया एक type code या Boolean एक flag argument है, और नामित factories इसे हटाती हैं।
- [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/): factories की भूमिकाएँ तय होने के बाद उनका नाम बदलने के लिए इसका उपयोग करें।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 11, “Refactoring APIs”, में `createEngineer` उदाहरण के साथ Replace Constructor with Factory Function शामिल है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Replace Constructor with Factory Function”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/replaceConstructorWithFactoryFunction.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल Replace Constructor with Factory Method।
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। Item 1, “Consider static factory methods instead of constructors”।
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। “Replace Constructors with Creation Methods” और Factory की ओर अनुवर्ती refactorings।
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Factory Method और Abstract Factory।
- Alexander Shvets, “Replace Constructor with Factory Method”, Refactoring.Guru। <https://refactoring.guru/replace-constructor-with-factory-method>
- Wikipedia, “Factory method pattern”। <https://en.wikipedia.org/wiki/Factory_method_pattern>
