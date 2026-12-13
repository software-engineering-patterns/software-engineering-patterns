---
title: मैसेज चेन
slug: मैसेज-चेन
category: code-smells
kind: code-smell
summary: कोड जो उसे जो चाहिए उसे पाने के लिए objects की एक श्रृंखला (a.b().c().d()) के ज़रिए पहुँचता है, रास्ते में हर object के आकार से स्वयं को बाँधते हुए।
aliases:
  - संदेश श्रृंखलाएँ
  - मैसेज चेन
  - ट्रेन दुर्घटना
  - Message Chains
  - Train Wreck
tags:
  - refactoring
  - coupling
  - object-oriented-design
  - encapsulation
related:
  - डिमीटर-का-नियम
  - डेलिगेट-छिपाएँ
  - मिडिल-मैन
  - फ़ीचर-एनवी
  - बताएँ-पूछें-नहीं
  - फ़ंक्शन-स्थानांतरित-करें
  - फ़्लुएंट-इंटरफ़ेस
  - इनसाइडर-ट्रेडिंग
---
# मैसेज चेन

## सारांश

एक Message Chain तब दिखती है जब एक client एक object से दूसरा object माँगता है, उससे एक तीसरा माँगता है, और इसी तरह, अंततः कुछ उपयोगी करने से पहले: `invoice.customer.account.billingProfile.address.countryCode`। client अब navigation path में हर कड़ी पर निर्भर है, इसलिए उन objects के संबंध में कोई भी बदलाव इसे तोड़ता है। Martin Fowler और Kent Beck ने *Refactoring* में smell को नाम दिया; Robert C. Martin उसी आकार को एक “train wreck” कहते हैं। सुधार navigate करना बंद करना और इसके बजाय एक पास के object से वह माँगना है जो आपको चाहिए, आमतौर पर व्यवहार को data के क़रीब ले जाकर।

## अन्य नाम

Train Wreck (ट्रेन दुर्घटना), इस तरह से कि बिंदुओं से जुड़ी calls की एक लंबी श्रृंखला जुड़े रेल डिब्बों की एक पंक्ति जैसी दिखती है।

## लक्षण

- अलग प्रकार के objects के ज़रिए तीन या अधिक navigational चरणों वाली अभिव्यक्तियाँ: `order.getCustomer().getAccount().getManager().getEmail()`।
- वही लंबा path कई स्थानों पर दोहराया गया, अक्सर थोड़े भिन्नताओं के साथ।
- अस्थायी variables जो केवल एक मध्यवर्ती कड़ी रखने के लिए मौजूद हैं (`const account = customer.account; const profile = account.billingProfile;`)।
- [optional chaining](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Optional_chaining) की श्रृंखलाएँ (`a?.b?.c?.d`) जहाँ कोई नहीं समझा सकता कि कौन सी कड़ियाँ वास्तव में लापता हो सकती हैं।
- परीक्षण setups जो एक पूरा object graph केवल इसलिए बनाते हैं ताकि परीक्षणाधीन कोड अंत में एक मान तक चल सके।
- एक class की आंतरिक संरचना में एक छोटा बदलाव दूर के modules में compile errors उत्पन्न करता है।

## यह नुकसानदेह क्यों है

**यह client को पूरे path से जोड़ता है।** client `Invoice` के पास एक `customer` होने पर, `Customer` के पास एक `account` होने पर, `Account` के पास एक `billingProfile` होने पर, और इसी तरह निर्भर है। यह कई [coupling](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) संबंध हैं जहाँ एक काफ़ी होता। जब business तय करता है कि billing profiles account के बजाय ग्राहक के हैं, तो हर श्रृंखला को बदलना होगा। यह वह समस्या है जिसे [डिमीटर का नियम](../डिमीटर-का-नियम/) संबोधित करता है: एक method को अपने तत्काल सहयोगियों से बात करनी चाहिए, उन अजनबियों से नहीं जिन तक यह उनके ज़रिए पहुँचा।

**यह व्यवहार को ग़लत स्थान पर रखता है।** एक श्रृंखला आमतौर पर अंतिम object के data के बारे में एक निर्णय के साथ समाप्त होती है: क्या ग्राहक VAT-पंजीकृत है, कौन सी tax दर लागू होती है, लिफ़ाफ़े पर कौन सा label जाता है। वह तर्क data के साथ होना चाहिए। इसे client में छोड़ना [फ़ीचर एनवी](../फ़ीचर-एनवी/) का एक रूप है, और श्रृंखला को दूसरे client में कॉपी करना तर्क को दोहराता है।

**यह परीक्षणों को महँगा बनाता है।** चार कड़ियों पर चलने वाले एक function का परीक्षण करने के लिए, आप चार objects बनाते या mock करते हैं। mocks जो mocks लौटाते हैं एक मज़बूत संकेत हैं कि design ग़लत objects से पूछ रहा है।

**यह null handling फैलाता है।** हर कड़ी अनुपस्थित हो सकती है। या तो हर client हर कदम जाँचता है, या श्रृंखला एक अप्रत्याशित बिंदु पर crash होती है। optional chaining crash को शांत बनाती है, लेकिन एक संरचनात्मक प्रश्न को मौन `undefined` मानों में बदल देती है।

## कारण

- **data-केंद्रित object design।** classes अपने fields और अपने सहयोगियों को उजागर करती हैं, और व्यवहार services में रहता है जो data बाहर खींचती हैं। objects पूछने के लिए सहयोगियों के बजाय पार करने के लिए एक graph बन जाते हैं, अक्सर एक [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/) के साथ।
- **समय दबाव में सुविधा।** मान पहुँचने योग्य है, और एक श्रृंखला लिखना तर्क के लिए सही घर खोजने से तेज़ है।
- **object-relational mapping (ORM) navigation।** एक ORM द्वारा लोड किए entity graphs गहरे navigation को स्वाभाविक दिखाते हैं, और lazy loading छिपाता है कि हर बिंदु एक database query हो सकता है।
- **जैविक वृद्धि।** हर कड़ी उस समय समझदारी से जोड़ी गई थी; किसी ने path के लंबे होने पर ध्यान नहीं दिया।

## उदाहरण

एक invoicing module value-added tax (VAT) की गणना करता है और एक mailing header print करता है। दोनों functions चार objects के ज़रिए उसी path पर चलते हैं।

```typescript
class Address {
  constructor(
    readonly street: string,
    readonly city: string,
    readonly countryCode: string,
  ) {}
}

class BillingProfile {
  constructor(
    readonly address: Address,
    readonly vatId: string | null,
  ) {}
}

class Account {
  constructor(
    readonly id: string,
    readonly billingProfile: BillingProfile,
  ) {}
}

class Customer {
  constructor(
    readonly name: string,
    readonly account: Account,
  ) {}
}

class Invoice {
  constructor(
    readonly number: string,
    readonly customer: Customer,
    readonly subtotalCents: number,
  ) {}
}

const VAT_RATES = new Map<string, number>([
  ["DE", 0.19],
  ["FR", 0.2],
  ["NL", 0.21],
]);

function vatCents(invoice: Invoice, sellerCountry: string): number {
  const country = invoice.customer.account.billingProfile.address.countryCode;
  const registered = invoice.customer.account.billingProfile.vatId !== null;
  const reverseCharge = registered && country !== sellerCountry;
  const rate = reverseCharge ? 0 : (VAT_RATES.get(country) ?? 0);
  return Math.round(invoice.subtotalCents * rate);
}

function mailingHeader(invoice: Invoice): string {
  const address = invoice.customer.account.billingProfile.address;
  return [invoice.customer.name, address.street, `${address.city}, ${address.countryCode}`].join("\n");
}
```

दोनों functions जानते हैं कि एक ग्राहक के पास एक account है और account के पास एक billing profile है। किसी को भी accounts की परवाह नहीं। और tax नियम (विदेश में business ग्राहकों पर reverse-charge होता है) उस data से दूर एक free function में रहता है जिसे यह पढ़ता है।

इस smell के लिए Fowler की सलाह यह देखना है कि श्रृंखला का अंत किस लिए उपयोग होता है, फिर उस कोड पर [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) और इसे श्रृंखला में नीचे धकेलने के लिए [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) का उपयोग करें। जहाँ एक client को अभी भी एक कड़ी पार करनी है, [डेलिगेट छिपाएँ](../डेलिगेट-छिपाएँ/) उस कदम को हटाता है जिसके बारे में इसे नहीं जानना चाहिए।

```typescript
class BillingProfile {
  constructor(
    private readonly address: Address,
    private readonly vatId: string | null,
  ) {}

  vatRate(sellerCountry: string): number {
    const reverseCharge = this.vatId !== null && this.address.countryCode !== sellerCountry;
    return reverseCharge ? 0 : (VAT_RATES.get(this.address.countryCode) ?? 0);
  }

  mailingLines(): string[] {
    return [this.address.street, `${this.address.city}, ${this.address.countryCode}`];
  }
}

class Account {
  constructor(
    readonly id: string,
    readonly billingProfile: BillingProfile,
  ) {}
}

class Customer {
  constructor(
    readonly name: string,
    private readonly account: Account,
  ) {}

  // Hide Delegate: callers no longer need to know accounts exist.
  get billingProfile(): BillingProfile {
    return this.account.billingProfile;
  }
}

class Invoice {
  constructor(
    readonly number: string,
    private readonly customer: Customer,
    readonly subtotalCents: number,
  ) {}

  vatCents(sellerCountry: string): number {
    return Math.round(this.subtotalCents * this.customer.billingProfile.vatRate(sellerCountry));
  }

  mailingHeader(): string {
    return [this.customer.name, ...this.customer.billingProfile.mailingLines()].join("\n");
  }
}

// Usage
const customer = new Customer(
  "Brightwater GmbH",
  new Account("acc-381", new BillingProfile(new Address("Hafenstrasse 12", "Hamburg", "DE"), "DE811907980")),
);
const invoice = new Invoice("INV-2026-0412", customer, 125_000);

console.log(invoice.mailingHeader());
console.log(`VAT: ${invoice.vatCents("NL") / 100}`); // reverse-charged: 0
```

tax नियम अब उस data के बगल में बैठता है जिसे यह पढ़ता है, `Account` invoicing कोड के लिए अदृश्य है, और अगर billing profiles बाद में accounts से ग्राहकों पर जाते हैं, तो केवल `Customer.billingProfile` बदलता है। ध्यान दें कि `Invoice` अभी भी `this.customer.billingProfile.vatRate(...)` लिखता है। यह ठीक है: हर कदम एक प्रत्यक्ष सहयोगी के पास जाता है और एक business अर्थ के साथ एक प्रश्न पूछता है। बिंदु गिनना एक heuristic है, नियम नहीं।

## मददगार रीफ़ैक्टरिंग

- [डेलिगेट छिपाएँ](../डेलिगेट-छिपाएँ/): श्रृंखला में पहले object पर एक method जोड़ें ताकि clients को अगले के बारे में जानने की ज़रूरत न हो।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) फिर [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/): निकालें कि client श्रृंखला के अंत के साथ क्या करता है और इसे उस object पर ले जाएँ जो data का स्वामी है। यह आमतौर पर हर delegate को छिपाने से बेहतर है, क्योंकि यह forwarding methods जोड़ने के बजाय व्यवहार ले जाता है।
- [फ़ील्ड स्थानांतरित करें](../फ़ील्ड-स्थानांतरित-करें/): जब एक श्रृंखला इसलिए मौजूद है क्योंकि data ग़लत object पर रहता है, तो data ले जाएँ।
- [क्वेरी को पैरामीटर से बदलें](../क्वेरी-को-पैरामीटर-से-बदलें/): जब एक function एक object से केवल एक मान तक पहुँचने के लिए navigate करता है, तो इसके बजाय वह मान पास करें।

## कब उपयोग करें

एक श्रृंखला सहना उचित है जब:

- श्रृंखला एक [फ़्लुएंट इंटरफ़ेस](../फ़्लुएंट-इंटरफ़ेस/) या बिल्डर है जो हर कदम पर वही ऑब्जेक्ट (या उसी प्रकार का ऑब्जेक्ट) लौटाता है: `query.where(...).orderBy(...).limit(10)`। यह अजनबियों के ज़रिए नेविगेशन नहीं है।
- यह मानों पर एक कलेक्शन पाइपलाइन है (`orders.filter(...).map(...)`)। हर कदम एक ज्ञात, स्थिर टाइप का एक नया मान लौटाता है, इसलिए निर्भर होने के लिए कोई छिपी संरचना नहीं है।
- आप एक सीमा पर सादे डेटा में नेविगेट कर रहे हैं, जैसे एक पार्स किया जेसन रिस्पॉन्स या एक कॉन्फ़िगरेशन ऑब्जेक्ट जिसका आकार एक बाहरी स्कीमा द्वारा परिभाषित है जिसे आप नियंत्रित नहीं करते। इसे किनारे के पास एक बार अपने टाइप में मैप करें।
- पथ एक प्रकाशित, स्थिर डोमेन मॉडल का हिस्सा है जिसे पूरी टीम एक अनुबंध मानती है, और श्रृंखला एक बार दिखती है।
- यह एक गहराई से नेस्टेड परिणाम पर दावा करने वाला परीक्षण कोड है, जहाँ स्पष्टता अप्रत्यक्षता को हराती है।

## कब उपयोग न करें

श्रृंखला को सहने के बजाय ठीक करें जब:

- वही path कई clients में दिखता है, या एक मध्यवर्ती class में बदलाव ने पहले ही लहर संपादन पैदा किए हैं।
- client श्रृंखला के अंत में data का उपयोग करके एक business निर्णय लेता है; वह निर्णय data के साथ होना चाहिए।
- परीक्षणों को कोड चलाने के लिए mocks चाहिए जो mocks लौटाते हैं।
- कड़ियाँ लापता हो सकती हैं, और clients हर एक अनुपस्थिति को अलग तरह से संभालते हैं।
- हर कदम छिपाकर इसे ठीक करना पहले object को एक [मिडिल मैन](../मिडिल-मैन/) में बदल देगा; उस मामले में इसके बजाय व्यवहार ले जाएँ।

## संबंधित पैटर्न

- [डिमीटर का नियम](../डिमीटर-का-नियम/): वह सिद्धांत जिसका message chains उल्लंघन करती हैं; केवल अपने तत्काल सहयोगियों से बात करें।
- [डेलिगेट छिपाएँ](../डेलिगेट-छिपाएँ/): वह refactoring जो एक forwarding method जोड़कर एक श्रृंखला को छोटा करती है।
- [मिडिल मैन](../मिडिल-मैन/): विपरीत smell। Hide Delegate को अति-लागू करना एक class उत्पन्न करता है जो केवल आगे भेजती है; Remove Middle Man उलटी refactoring है। अच्छा design दोनों के बीच बैठता है।
- [फ़ीचर एनवी](../फ़ीचर-एनवी/): एक गणना में समाप्त होने वाली एक श्रृंखला अक्सर श्रृंखला में अंतिम object से ईर्ष्या करने वाला एक function है।
- [बताएँ, पूछें नहीं](../बताएँ-पूछें-नहीं/): objects से उनका data बाहर खींचने के बजाय उनसे काम करने के लिए कहें, जो अधिकांश श्रृंखलाओं को हटाता है।
- [इनसाइडर ट्रेडिंग](../इनसाइडर-ट्रेडिंग/): modules जो एक दूसरे के आंतरिक भागों के बारे में बहुत अधिक जानते हैं; लंबी श्रृंखलाएँ एक तरीका है जिससे वह ज्ञान लीक होता है।
- [फ़्लुएंट इंटरफ़ेस](../फ़्लुएंट-इंटरफ़ेस/): एक जानबूझकर chaining शैली जो यह smell नहीं है, क्योंकि यह अलग objects के ज़रिए navigate नहीं करती।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, अध्याय 3, “Bad Smells in Code” (Kent Beck के साथ)। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Hide Delegate”, Refactoring catalog। <https://refactoring.com/catalog/hideDelegate.html>
- Karl Lieberherr, Ian Holland, और Arthur Riel, “Object-Oriented Programming: An Objective Sense of Style”, Proceedings of OOPSLA '88, ACM, 1988। वह शोधपत्र जिसने Law of Demeter प्रस्तुत किया।
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, अध्याय 6, “Objects and Data Structures”, जो train wrecks पर चर्चा करता है।
- David Thomas और Andrew Hunt, *The Pragmatic Programmer*, 20वीं वर्षगाँठ संस्करण, Addison-Wesley, 2019। decoupling की इसकी चर्चा train wrecks और Law of Demeter को कवर करती है।
- Sandi Metz, *Practical Object-Oriented Design in Ruby*, Addison-Wesley, 2012, अध्याय 4, “Creating Flexible Interfaces”, Law of Demeter पर।
- Martin Fowler, “TellDontAsk”, martinfowler.com। <https://martinfowler.com/bliki/TellDontAsk.html>
- Wikipedia, “Law of Demeter”। <https://en.wikipedia.org/wiki/Law_of_Demeter>
- Wikipedia, “Method chaining”। <https://en.wikipedia.org/wiki/Method_chaining>
