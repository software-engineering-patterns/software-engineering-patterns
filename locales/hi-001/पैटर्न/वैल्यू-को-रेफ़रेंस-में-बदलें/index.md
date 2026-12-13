---
title: वैल्यू को रेफ़रेंस में बदलें
slug: वैल्यू-को-रेफ़रेंस-में-बदलें
category: refactorings
kind: refactoring
summary: जब एक data object की कई प्रतियाँ वास्तव में एक वास्तविक दुनिया की चीज़ का प्रतिनिधित्व करती हैं, तो प्रतियों को एक repository से प्राप्त एक अकेले साझा instance के references से बदलें।
aliases:
  - वैल्यू को रेफ़रेंस में बदलें
  - Change Value to Reference
tags:
  - refactoring
  - identity
  - data
  - repository
related:
  - रेफ़रेंस-को-वैल्यू-में-बदलें
  - एंटिटी
  - रिपॉज़िटरी
  - आइडेंटिटी-मैप
  - वैल्यू-ऑब्जेक्ट
  - रजिस्ट्री
  - फ़्लाईवेट
  - ग्लोबल-डेटा
---
# वैल्यू को रेफ़रेंस में बदलें

## सारांश

Change Value to Reference एक ही तार्किक object की कई प्रतियों को एक साझा instance से बदलता है। हर order के ग्राहक के data से अपना `Customer` object बनाने के बजाय, हर order एक repository से “ग्राहक C-17” माँगता है और वही object वापस पाता है। उस ग्राहक का एक update तब हर उस जगह दिखता है जहाँ इसका उपयोग होता है, क्योंकि इसका केवल एक है। यह [रेफ़रेंस को वैल्यू में बदलें](../रेफ़रेंस-को-वैल्यू-में-बदलें/) का उलटा है, और Martin Fowler *Refactoring* में data को व्यवस्थित करने पर अध्याय में दोनों का वर्णन करते हैं।

## प्रेरणा

एक data संरचना में अक्सर कई records होते हैं जो एक ही तार्किक चीज़ को संदर्भित करते हैं। एक ही ग्राहक द्वारा रखे गए दस orders हर एक ग्राहक data ले जाता है। आप उस ग्राहक को दो तरह से प्रस्तुत कर सकते हैं। हर order अपनी प्रति रख सकता है, एक मान के रूप में। या हर order एक साझा ग्राहक object की ओर इशारा कर सकता है, एक reference के रूप में।

प्रतियाँ पूरी तरह ठीक हैं जब तक data कभी नहीं बदलता, या बदलावों को कभी फैलने की ज़रूरत नहीं होती। जिस क्षण आपको साझा data update करने की ज़रूरत होती है, प्रतियाँ एक consistency समस्या में बदल जाती हैं। आपको हर प्रति खोजनी होगी और हर एक को update करना होगा, और अगर आप एक छोड़ देते हैं, तो program के अलग भाग एक ही ग्राहक के बारे में असहमत होते हैं। एक order कहता है कि ग्राहक मुफ़्त shipping के साथ gold tier पर है; उसी ग्राहक का एक अन्य order, एक अलग कोड path से load किया गया, अभी भी bronze कहता है।

Fowler का अंगूठे का नियम एक reference पर स्विच करना है जब आपको साझा data update करने की ज़रूरत हो और प्रतियाँ एक बोझ बन रही हों। उस नियम के पीछे एक modeling प्रश्न है: क्या इस object की [identity](https://en.wikipedia.org/wiki/Identity_(object-oriented_programming)) है? एक ID वाला ग्राहक, एक account, एक catalog में एक product, या एक warehouse स्थान उन orders से स्वतंत्र रूप से मौजूद है जो इसका उल्लेख करते हैं। [domain-driven design](https://en.wikipedia.org/wiki/Domain-driven_design) के शब्दों में यह एक [एंटिटी](../एंटिटी/) है, और कोड को इसे प्रति पहचान एक object के साथ प्रस्तुत करना चाहिए।

विशिष्ट संकेत:

- कई स्थानों पर एक ही स्रोत data से बनाए गए objects, हर एक एक ही ID के साथ एक अलग instance के रूप में समाप्त होता है।
- update कोड जो उन सभी को बदलने के लिए “ग्राहक C-17 की हर प्रति” की तलाश में एक collection पर loop करता है।
- bugs जहाँ दो screens या reports एक ही चीज़ के लिए अलग attributes दिखाती हैं।
- हर जगह ID द्वारा तुलनाएँ (`a.id === b.id`), क्योंकि पहचान तुलना (`a === b`) ग़लत उत्तर देगी।
- एक बड़े object की हज़ारों समान प्रतियों से memory दबाव, हालाँकि वह अकेले अक्सर एक [फ़्लाईवेट](../फ़्लाईवेट/) के साथ बेहतर हल होता है।

## प्रक्रिया

1. **संबंधित object के instances के लिए एक [रिपॉज़िटरी](../रिपॉज़िटरी/) बनाएँ, अगर एक पहले से मौजूद नहीं है।** इसके सबसे सरल रूप में यह ID से instance तक एक in-memory map है, एक instance पंजीकृत करने के एक तरीके और एक को खोजने के एक तरीके के साथ। तय करें कि इस तक कैसे पहुँचा जाता है: एक निर्भरता के रूप में पास (पसंदीदा) या एक module-स्तरीय singleton के रूप में।
2. **सुनिश्चित करें कि host object के constructor के पास सही instance खोजने का एक तरीका है।** host आमतौर पर पहले से संबंधित object की ID जानता है, इसलिए यह एक नया बनाने के बजाय repository से पूछ सकता है।
3. **संबंधित object प्राप्त करने के लिए repository का उपयोग करने के लिए host object के constructors बदलें।** हर बदलाव के बाद परीक्षण चलाएँ।
4. **hosts बनाए जाने से पहले साझा instances को load या पंजीकृत करें,** या repository को पहले अनुरोध पर उन्हें बनाने दें। उस नीति को स्पष्ट बनाएँ; चुपचाप निर्माण IDs में typos छिपा सकता है।
5. **update loops बदलें** जिन्होंने हर प्रति को बदला, साझा instance के एक अकेले update के साथ। परीक्षण चलाएँ और commit करें।

लोग जो कदम छोड़ देते हैं वह repository के जीवनकाल का निर्णय है। एक in-memory map जो कभी साफ़ नहीं होता हर instance को हमेशा के लिए रखता है, जो एक लंबे समय तक चलने वाले server में एक memory leak है। repository को एक request, एक batch job, या एक unit of work तक सीमित करें, या एक eviction नीति का उपयोग करें।

## उदाहरण

एक subscription billing सर्विस एक JSON export से invoices का एक batch load करती है। हर invoice record में ग्राहक की ID और कुछ ग्राहक attributes शामिल हैं, और हर `Invoice` अपना `Customer` बनाता है।

```typescript
interface InvoiceRecord {
  invoiceId: string;
  amountCents: number;
  customer: { id: string; name: string; discountRate: number };
}

export class Customer {
  constructor(
    readonly id: string,
    readonly name: string,
    public discountRate: number,
  ) {}
}

export class Invoice {
  readonly customer: Customer;

  constructor(readonly id: string, private readonly amountCents: number, customerData: InvoiceRecord["customer"]) {
    this.customer = new Customer(customerData.id, customerData.name, customerData.discountRate);
  }

  get dueCents(): number {
    return Math.round(this.amountCents * (1 - this.customer.discountRate));
  }
}

// Usage
const records: InvoiceRecord[] = [
  { invoiceId: "INV-1", amountCents: 10_000, customer: { id: "C-17", name: "Northwind", discountRate: 0.05 } },
  { invoiceId: "INV-2", amountCents: 25_000, customer: { id: "C-17", name: "Northwind", discountRate: 0.05 } },
  { invoiceId: "INV-3", amountCents: 8_000, customer: { id: "C-42", name: "Contoso", discountRate: 0 } },
];
const invoices = records.map((r) => new Invoice(r.invoiceId, r.amountCents, r.customer));

// Account manager grants Northwind a 10% discount for this billing run.
invoices[0].customer.discountRate = 0.1;

console.log(invoices.map((i) => i.dueCents)); // [9000, 23750, 8000]: INV-2 missed the change
```

दो Northwind invoices दो अलग `Customer` objects रखते हैं। एक के ज़रिए छूट update करना दूसरे को पुराना छोड़ देता है। स्पष्ट “सुधार” सभी invoices पर loop करना और ID `C-17` वाले हर ग्राहक को update करना है, जो तब तक काम करता है जब तक कोई ग्राहकों को रखने वाला एक तीसरा स्थान नहीं जोड़ता।

**चरण 1: एक repository बनाएँ।** इसे छोटा और स्पष्ट रखें, और इसे global बनाने के बजाय पास करें, ताकि परीक्षण एक नया बना सकें।

```typescript
export class CustomerRepository {
  private readonly byId = new Map<string, Customer>();

  register(customer: Customer): Customer {
    const existing = this.byId.get(customer.id);
    if (existing) return existing;
    this.byId.set(customer.id, customer);
    return customer;
  }

  find(id: string): Customer {
    const customer = this.byId.get(id);
    if (!customer) throw new Error(`Unknown customer ${id}`);
    return customer;
  }
}
```

**चरण 2 और 3: invoice को इसका ग्राहक खोजने दें।** invoice अब एक ग्राहक ID और repository प्राप्त करता है।

```typescript
export class Invoice {
  readonly customer: Customer;

  constructor(
    readonly id: string,
    private readonly amountCents: number,
    customerId: string,
    customers: CustomerRepository,
  ) {
    this.customer = customers.find(customerId);
  }

  get dueCents(): number {
    return Math.round(this.amountCents * (1 - this.customer.discountRate));
  }
}
```

**चरण 4: invoices बनाने से पहले ग्राहकों को पंजीकृत करें।** loader यह प्रति अलग ग्राहक एक बार करता है। अगर दो records एक ही ग्राहक के attributes के बारे में असहमत हैं, तो यह इसका पता लगाने का स्थान है, असहमति को model में रिसने देने के बजाय।

```typescript
export function loadInvoices(records: readonly InvoiceRecord[], customers: CustomerRepository): Invoice[] {
  for (const { customer: c } of records) {
    const registered = customers.register(new Customer(c.id, c.name, c.discountRate));
    if (registered.discountRate !== c.discountRate) {
      throw new Error(`Conflicting discount rates for customer ${c.id}`);
    }
  }
  return records.map((r) => new Invoice(r.invoiceId, r.amountCents, r.customer.id, customers));
}

// Usage
const customers = new CustomerRepository();
const invoices = loadInvoices(records, customers);

customers.find("C-17").discountRate = 0.1;

console.log(invoices.map((i) => i.dueCents)); // [9000, 22500, 8000]
console.log(invoices[0].customer === invoices[1].customer); // true
```

**चरण 5: update loops हटाएँ।** कोई भी कोड जो पहले एक ग्राहक की हर प्रति को update करने के लिए invoices पर चलता था अब repository के ज़रिए एक बदलाव करता है।

एक हल्का विकल्प जानने लायक है। एक `Customer` object रखने के बजाय, invoice केवल `customerId` रख सकता है और जब भी इसे एक की ज़रूरत हो ग्राहक को खोज सकता है। यह इस प्रश्न से बचता है कि साझा instance कब load हुआ, repository को हर उस method में पास करने की कीमत पर जिसे ग्राहक data की ज़रूरत है। reference रखना, जैसा ऊपर, सरल है जब batch अल्पकालिक है और एक बार में load होता है।

## कब उपयोग करें

- **जब कई प्रतियाँ एक ही वास्तविक दुनिया की चीज़ का प्रतिनिधित्व करती हैं और आपको इसे अपडेट करने की ज़रूरत है।** अपडेट एक बार होना चाहिए और हर जगह दिखना चाहिए।
- **जब ऑब्जेक्ट की डोमेन में एक पहचान है,** जैसे एक ग्राहक संख्या, खाता आईडी, या एसकेयू, और एक ही पहचान वाले दो इंस्टेंस को कभी असहमत नहीं होना चाहिए।
- **जब आप अपडेट लूप लिख रहे हैं जो एक ऑब्जेक्ट की हर प्रति की तलाश करते हैं** उन्हें सिंक में रखने के लिए आईडी द्वारा।
- **जब रिपोर्ट या स्क्रीन असंगत डेटा दिखाती हैं** एक ही एंटिटी के लिए क्योंकि अलग कोड पथों ने अपनी प्रतियाँ बनाईं।
- **जब कई बड़ी, समान प्रतियाँ मेमोरी बर्बाद करती हैं** और ऑब्जेक्ट परिवर्तनशील हैं, इसलिए अपरिवर्तनीय मानों का एक [फ़्लाईवेट](../फ़्लाईवेट/) एक विकल्प नहीं है।

## कब उपयोग न करें

- **जब object एक विवरण है, एक चीज़ नहीं।** धन राशियाँ, एक order पर दर्ज addresses, तिथि ranges, और माप मान होने चाहिए। उन्हें references के रूप में साझा करना aliasing bugs वापस लाता है। [रेफ़रेंस को वैल्यू में बदलें](../रेफ़रेंस-को-वैल्यू-में-बदलें/) और [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) देखें।
- **जब आपको एक snapshot की ज़रूरत है।** एक invoice को आमतौर पर वह छूट दर दर्ज करनी चाहिए जो इसके जारी होने पर लागू थी, न कि आज जो भी दर है उसका एक जीवित link। इसके बजाय प्रासंगिक attributes को मानों के रूप में invoice पर कॉपी करें।
- **जब प्रतियाँ एक process या सर्विस सीमा पार करती हैं।** दो सर्विसों के पास design द्वारा ग्राहक data की अपनी प्रति है। साझा references एक network के पार मौजूद नहीं होते; इसके बजाय events, एक आधिकारिक सर्विस, या स्पष्ट invalidation के साथ caching का उपयोग करें।
- **जब repository छिपा [ग्लोबल डेटा](../ग्लोबल-डेटा/) बन जाएगा।** एक module-स्तरीय map जिस तक कोई भी कोड पहुँच सकता है और mutate कर सकता है एक नई समस्या है। अगर आप repository को स्पष्ट रूप से पास नहीं कर सकते या इसके जीवनकाल को सीमित नहीं कर सकते, तो दो बार सोचें।
- **जब data अपरिवर्तनीय है।** अगर program के चलने के दौरान कोई कभी ग्राहक को update नहीं करता, तो प्रतियाँ असहमत नहीं हो सकतीं, और साझा instance आपको memory के अलावा बहुत कम देता है।

## उलटी रीफ़ैक्टरिंग

[रेफ़रेंस को वैल्यू में बदलें](../रेफ़रेंस-को-वैल्यू-में-बदलें/) उलटा है। इसका उपयोग करें जब साझा object बिना अर्थपूर्ण पहचान के सादा data निकले, और साझाकरण उपयोगी प्रसार के बजाय आश्चर्यजनक दुष्प्रभाव पैदा करे।

## संबंधित पैटर्न

- [रेफ़रेंस को वैल्यू में बदलें](../रेफ़रेंस-को-वैल्यू-में-बदलें/): उलटी refactoring, अपरिवर्तनीय मानों की ओर।
- [एंटिटी](../एंटिटी/): वह domain अवधारणा जो एक reference को उचित ठहराती है; इसकी पहचान द्वारा परिभाषित एक object।
- [रिपॉज़िटरी](../रिपॉज़िटरी/): collection जैसा object जो साझा instances देता है।
- [आइडेंटिटी मैप](../आइडेंटिटी-मैप/): persistence-परत pattern जो प्रति database पंक्ति एक in-memory object की गारंटी देता है, जो एक data access परत के अंदर लागू यह refactoring है।
- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): object को क्या रहना चाहिए अगर इसकी कोई पहचान नहीं है।
- [रजिस्ट्री](../रजिस्ट्री/): साझा सेवाओं या instances को खोजने के लिए एक प्रसिद्ध object; उपयोगी, लेकिन इसके global state बनने पर नज़र रखें।
- [फ़्लाईवेट](../फ़्लाईवेट/): memory बचाने के लिए अपरिवर्तनीय instances साझा करता है, consistency के लिए परिवर्तनशील state साझा करने से एक अलग लक्ष्य।
- [ग्लोबल डेटा](../ग्लोबल-डेटा/): वह smell जो एक लापरवाह, application-व्यापी repository ला सकता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 9, “Organizing Data”, Change Value to Reference और इसके उलटे को कवर करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Change Value to Reference”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/changeValueToReference.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। Identity Map और Repository। <https://martinfowler.com/eaaCatalog/identityMap.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। Entities और Value Objects पर अध्याय 5, और Repositories पर अध्याय 6। <https://www.domainlanguage.com/ddd/>
- Martin Fowler, “EvansClassification”, martinfowler.com bliki। entities, values, और services का एक छोटा सारांश। <https://martinfowler.com/bliki/EvansClassification.html>
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Flyweight pattern।
- Wikipedia, “Identity (object-oriented programming)”। <https://en.wikipedia.org/wiki/Identity_(object-oriented_programming)>
- Wikipedia, “Identity map pattern”। <https://en.wikipedia.org/wiki/Identity_map_pattern>
