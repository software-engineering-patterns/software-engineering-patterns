---
title: सुपरक्लास निकालें
slug: सुपरक्लास-निकालें
category: refactorings
kind: refactoring
summary: जब दो classes समान काम करती हैं, तो एक सामान्य parent बनाएँ और उनके साझा fields और methods को उसमें ले जाएँ, ताकि साझा व्यवहार एक बार लिखा जाए।
aliases:
  - सुपरक्लास निकालें
  - Extract Superclass
tags:
  - refactoring
  - inheritance
  - duplication
related:
  - मेथड-ऊपर-ले-जाएँ
  - फ़ील्ड-ऊपर-ले-जाएँ
  - कंस्ट्रक्टर-बॉडी-ऊपर-ले-जाएँ
  - क्लास-निकालें
  - पदानुक्रम-को-समेटें
  - डुप्लिकेट-कोड
  - अलग-अलग-इंटरफ़ेस-वाली-वैकल्पिक-क्लास
  - सुपरक्लास-को-डेलिगेट-से-बदलें
---
# सुपरक्लास निकालें

## सारांश

Extract Superclass दो या अधिक classes के लिए एक नई parent class बनाता है जो fields और व्यवहार साझा करती हैं, फिर साझा भागों को उसमें ऊपर ले जाता है। उसके बाद हर मूल class केवल वह रखती है जो इसे भिन्न बनाता है। यह classes में फैले [डुप्लिकेट कोड](../डुप्लिकेट-कोड/) का inheritance-आधारित उत्तर है; इसका composition-आधारित सहोदर [क्लास निकालें](../क्लास-निकालें/) है। Martin Fowler इसे *Refactoring*, दूसरा संस्करण, के अध्याय 12 में छोटी चालों के एक क्रम के रूप में कवर करते हैं: [फ़ील्ड ऊपर ले जाएँ](../फ़ील्ड-ऊपर-ले-जाएँ/), [मेथड ऊपर ले जाएँ](../मेथड-ऊपर-ले-जाएँ/), और [कंस्ट्रक्टर बॉडी ऊपर ले जाएँ](../कंस्ट्रक्टर-बॉडी-ऊपर-ले-जाएँ/)।

## प्रेरणा

समान classes निर्दोष कारणों से प्रकट होती हैं। दो टीमें दो features बनाती हैं। एक class copy और अनुकूलित की जाती है क्योंकि समय सीमा कल है। एक दूसरे प्रकार का document पहले के एक वर्ष बाद जोड़ा जाता है, और स्पष्ट प्रारंभिक बिंदु पहला वाला है। परिणाम थोड़े अलग नामों के अंतर्गत एक ही fields वाली दो classes, थोड़े अलग तरीकों से एक ही काम करने वाले methods, और bug fixes हैं जो एक में पहुँचते हैं और दूसरे में नहीं।

Extract Superclass सामान्य अवधारणा को नाम देता है और साझा कोड को एक घर देता है। Fowler स्पष्ट हैं कि इसके लिए एक भव्य अग्रिम design की आवश्यकता नहीं है। object-oriented design का एक सामान्य दृष्टिकोण यह है कि आपको एक वास्तविक-दुनिया taxonomy (“एक manager एक कर्मचारी है”) से hierarchies की योजना बनानी चाहिए। व्यवहार में, वे तर्क देते हैं, कई अच्छे hierarchies तब खोजे जाते हैं जब एक program विकसित होता है: आप दो classes को एक ही काम करते देखते हैं और समानता को ऊपर खींचते हैं। परिणामी superclass अक्सर एक ऐसी अवधारणा को नाम देती है जिसके लिए domain विशेषज्ञों के पास पहले से एक शब्द था लेकिन कोड के पास नहीं।

संकेत जो इसकी माँग करते हैं:

- दो classes के पास एक ही अर्थ वाले कई fields हैं, भले ही नाम भिन्न हों (`customerId` और `clientId`)।
- दो classes के पास एक ही उद्देश्य और लगभग एक ही body वाले methods हैं।
- callers दो classes को एक ही तरह से मानते हैं और एक सामान्य type के ज़रिए किसी एक को स्वीकार करना चाहेंगे।
- दो classes [अलग-अलग इंटरफ़ेस वाली वैकल्पिक क्लास](../अलग-अलग-इंटरफ़ेस-वाली-वैकल्पिक-क्लास/) हैं: एक ही काम, बेमेल method नाम। उन्हें सहमत करने के लिए नाम बदलना अक्सर पहला कदम है, और एक superclass अनुसरण करती है।

**Extract Superclass या Extract Class?** दोनों classes के बीच दोहराव हटाते हैं। Extract Superclass [inheritance](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) का उपयोग करता है; Extract Class [डेलिगेशन](../डेलिगेशन/) का उपयोग करता है, हर मूल class एक नए साझा घटक का एक instance रखती है। Fowler की सलाह है कि पहले Extract Superclass आज़माएँ जब classes वास्तव में एक अवधारणा के प्रकार हैं, क्योंकि यह सरल है, और याद रखें कि [सुपरक्लास को डेलिगेट से बदलें](../सुपरक्लास-को-डेलिगेट-से-बदलें/) उपलब्ध है अगर inheritance बाद में एक समस्या बन जाए। अगर साझा कोड एक पहचान के बजाय एक क्षमता है (“दोनों की कीमत लगाई जा सकती है”, “दोनों एक audit trail रखते हैं”), या अगर किसी भी class के पास पहले से एक superclass है, तो सीधे Extract Class पर जाएँ।

## प्रक्रिया

ये कदम Fowler के दूसरे संस्करण का पालन करते हैं। हर कदम के बाद परीक्षण करें।

1. **एक ख़ाली superclass बनाएँ** और मूल classes को इसे extend करने दें। अगर ज़रूरत हो, तो constructors पर [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/) का उपयोग करें ताकि वे `super` call कर सकें।
2. **परीक्षण करें।**
3. **सामान्य तत्वों को एक-एक करके ऊपर ले जाएँ।** साझा initialization के लिए [कंस्ट्रक्टर बॉडी ऊपर ले जाएँ](../कंस्ट्रक्टर-बॉडी-ऊपर-ले-जाएँ/), साझा methods के लिए [मेथड ऊपर ले जाएँ](../मेथड-ऊपर-ले-जाएँ/), और साझा fields के लिए [फ़ील्ड ऊपर ले जाएँ](../फ़ील्ड-ऊपर-ले-जाएँ/) का उपयोग करें। पहले नाम बदलें अगर दो fields या methods अलग नामों के अंतर्गत एक ही चीज़ का अर्थ रखते हैं। fields आमतौर पर पहले जाते हैं, क्योंकि methods उन पर निर्भर करते हैं।
4. **देखें कि subclasses में क्या बचा है।** जहाँ दो methods अपनी body का अधिकांश भाग साझा करते हैं, सामान्य भाग पर [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) का उपयोग करें और उसे ऊपर खींचें। जहाँ दो methods की अलग कदमों के साथ एक ही रूपरेखा है, एक [टेम्पलेट मेथड](../टेम्पलेट-मेथड/) पर विचार करें: रूपरेखा ऊपर जाती है, कदम abstract methods के रूप में नीचे रहते हैं।
5. **clients जाँचें।** वह कोड जो किसी भी मूल class का उपयोग करता था अक्सर इसके बजाय superclass type पर निर्भर होने के लिए बदला जा सकता है। यहीं दीर्घकालिक मूल्य का बड़ा भाग है।

क्रम मायने रखता है। एक समय में एक टुकड़ा ले जाना, हर एक के बाद एक पास होते परीक्षण के साथ, उसे जो एक बड़े पुनर्रचना जैसा लगता है एक दर्जन नीरस और सुरक्षित कदमों में बदल देता है।

## उदाहरण

एक billing system में invoices और credit notes हैं। उन्हें अलग लोगों ने अलग समय पर लिखा था।

```typescript
interface BillingLine {
  description: string;
  quantity: number;
  unitPriceCents: number;
}

export class Invoice {
  private readonly lines: BillingLine[] = [];

  constructor(
    readonly number: string,
    readonly customerId: string,
    readonly issuedOn: Date,
    readonly dueOn: Date,
  ) {}

  addLine(line: BillingLine): void {
    this.lines.push(line);
  }

  totalCents(): number {
    let total = 0;
    for (const l of this.lines) total += l.quantity * l.unitPriceCents;
    return total;
  }

  isOverdue(today: Date): boolean {
    return today > this.dueOn && this.totalCents() > 0;
  }

  heading(): string {
    return `INVOICE ${this.number} for ${this.customerId}, issued ${this.issuedOn.toISOString().slice(0, 10)}`;
  }
}

export class CreditNote {
  private readonly items: BillingLine[] = [];

  constructor(
    readonly noteNumber: string,
    readonly clientId: string,
    readonly createdOn: Date,
    readonly originalInvoiceNumber: string,
  ) {}

  add(item: BillingLine): void {
    this.items.push(item);
  }

  amountCents(): number {
    return this.items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0);
  }

  heading(): string {
    return `CREDIT NOTE ${this.noteNumber} for ${this.clientId}, issued ${this.createdOn.toISOString().slice(0, 10)} (refs ${this.originalInvoiceNumber})`;
  }
}
```

दोनों के पास एक संख्या, एक ग्राहक, एक जारी करने की तिथि, पंक्तियों की एक सूची, एक योग, और एक शीर्षक है। accounting export को “सभी billing documents” पर iterate करने की ज़रूरत है और आज इसमें दो loops हैं।

**चरण 0: नामों को सहमत करें।** कुछ भी ले जाने से पहले, नाम बदलें ताकि समान चीज़ों के समान नाम हों: `noteNumber` से `number`, `clientId` से `customerId`, `createdOn` से `issuedOn`, `add` से `addLine`, `amountCents` से `totalCents`। हर नाम बदलना अपनी छोटी refactoring है, बीच में परीक्षणों के साथ।

**चरण 1 से 3: एक ख़ाली superclass, फिर fields, constructor body, और methods को ऊपर खींचें।**

**चरण 4: शीर्षक एक रूपरेखा साझा करते हैं।** दोनों “LABEL number for customer, issued date” बनाते हैं और credit note एक प्रत्यय जोड़ता है। रूपरेखा ऊपर जाती है; जो भाग भिन्न हैं वे abstract या override योग्य बन जाते हैं।

```typescript
export abstract class BillingDocument {
  protected readonly lines: BillingLine[] = [];

  constructor(
    readonly number: string,
    readonly customerId: string,
    readonly issuedOn: Date,
  ) {}

  addLine(line: BillingLine): void {
    this.lines.push(line);
  }

  totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  heading(): string {
    const date = this.issuedOn.toISOString().slice(0, 10);
    return `${this.label} ${this.number} for ${this.customerId}, issued ${date}${this.headingSuffix()}`;
  }

  protected abstract get label(): string;

  protected headingSuffix(): string {
    return "";
  }

  /** Signed amount for the ledger: invoices are debits, credit notes are credits. */
  abstract ledgerAmountCents(): number;
}

export class Invoice extends BillingDocument {
  constructor(number: string, customerId: string, issuedOn: Date, readonly dueOn: Date) {
    super(number, customerId, issuedOn);
  }

  protected get label(): string {
    return "INVOICE";
  }

  isOverdue(today: Date): boolean {
    return today > this.dueOn && this.totalCents() > 0;
  }

  ledgerAmountCents(): number {
    return this.totalCents();
  }
}

export class CreditNote extends BillingDocument {
  constructor(number: string, customerId: string, issuedOn: Date, readonly originalInvoiceNumber: string) {
    super(number, customerId, issuedOn);
  }

  protected get label(): string {
    return "CREDIT NOTE";
  }

  protected override headingSuffix(): string {
    return ` (refs ${this.originalInvoiceNumber})`;
  }

  ledgerAmountCents(): number {
    return -this.totalCents();
  }
}
```

**चरण 5: clients superclass का उपयोग करते हैं।** accounting export साझा type पर एक अकेले loop में सिमट जाता है।

```typescript
function exportLedger(documents: readonly BillingDocument[]): string[] {
  return documents.map(
    (d) => [d.issuedOn.toISOString().slice(0, 10), d.number, d.customerId, d.ledgerAmountCents()].join(","),
  );
}

const inv = new Invoice("INV-2041", "CUST-88", new Date("2026-05-01"), new Date("2026-05-31"));
inv.addLine({ description: "Consulting, May", quantity: 12, unitPriceCents: 15_000 });

const cn = new CreditNote("CN-0007", "CUST-88", new Date("2026-05-20"), "INV-2041");
cn.addLine({ description: "Goodwill discount", quantity: 1, unitPriceCents: 20_000 });

console.log(exportLedger([inv, cn]));
console.log(cn.heading()); // CREDIT NOTE CN-0007 for CUST-88, issued 2026-05-20 (refs INV-2041)
```

दो टुकड़े जानबूझकर subclasses में रहे। `dueOn` और `isOverdue` केवल invoices के हैं; एक credit note कभी overdue नहीं होता। `originalInvoiceNumber` केवल credit notes का है। वैकल्पिक fields के साथ इन्हें “समरूपता के लिए” ऊपर खींचने के प्रलोभन का विरोध करें; इसी तरह एक superclass एक कबाड़ की दराज़ बन जाती है और subclasses उन चीज़ों को inherit करने लगती हैं जिन्हें वे अस्वीकार करती हैं ([अस्वीकृत विरासत](../अस्वीकृत-विरासत/) smell)।

extraction ने एक वास्तविक domain अवधारणा को भी उजागर किया। finance टीम हमेशा “billing documents” की बात करती थी; कोड अब भी करता है, और ledger के लिए चिह्न परंपरा, जो पहले export में दोहराई गई थी, अब स्वयं documents के साथ रहती है।

## कब उपयोग करें

- **जब दो या अधिक क्लासेस फ़ील्ड और व्यवहार साझा करती हैं और वास्तव में एक चीज़ के प्रकार हैं।** इनवॉइस और क्रेडिट नोट दोनों बिलिंग दस्तावेज़ हैं; सेविंग्स और चेकिंग अकाउंट दोनों अकाउंट हैं।
- **जब कॉलर्स क्लासेस को एक समान मानना चाहते हैं।** एक सामान्य सुपरटाइप एक लूप, एक फ़ंक्शन सिग्नेचर, या एक कलेक्शन को उन सभी को रखने देता है।
- **जब एक सुधार को बार-बार दो बार लागू करना पड़ता है।** सिबलिंग क्लासेस में दोहराया गया तर्क भटकता है। एक घर भटकाव को रोकता है।
- **जब आप अलग कदमों के साथ एक ही रूपरेखा देखते हैं।** सुपरक्लास निकालें एक [टेम्पलेट मेथड](../टेम्पलेट-मेथड/) स्थापित करता है, जो अक्सर इस प्रकार के दोहराव के लिए सबसे साफ़ रूप है।
- **जब क्लासेस के पास अभी कोई सुपरक्लास नहीं है।** टाइपस्क्रिप्ट जैसी एकल-इनहेरिटेंस भाषाओं में, स्थान ख़ाली है, इसलिए इसका उपयोग करने में कम लागत है।

## कब उपयोग न करें

- **जब साझा कोड एक क्षमता है, एक पहचान नहीं।** अगर एक `Invoice` और एक `Shipment` दोनों को पते format करने की ज़रूरत है, तो एक address formatter जिसका वे दोनों उपयोग करते हैं एक नकली सामान्य parent से बेहतर है। [क्लास निकालें](../क्लास-निकालें/) का उपयोग करें।
- **जब कोई भी class पहले से कुछ और extend करती है।** TypeScript में एकल inheritance है। [क्लास निकालें](../क्लास-निकालें/) या functions के एक साझा module का उपयोग करें।
- **जब समानता संयोगवश है।** दो classes जो आज संयोग से कोड की तीन पंक्तियाँ साझा करती हैं लेकिन अलग कारणों से विकसित होती हैं अलग रहनी चाहिए; उन्हें एक superclass के ज़रिए जोड़ना उनके भविष्य को एक साथ बाँधता है।
- **जब subclasses को आपके द्वारा ऊपर खींचे गए अधिकांश को override करने की ज़रूरत होगी।** यह एक संकेत है कि “सामान्य” व्यवहार सामान्य नहीं है। ऐसे methods से भरी superclass जिन्हें हर बच्चा override करता है बिना superclass से बदतर है।
- **जब hierarchy गहरा होगा।** एक मौजूदा दो-स्तरीय hierarchy के ऊपर एक स्तर जोड़ना पाठकों को एक method को समझने के लिए कई files चढ़ने पर मजबूर करता है, [यो-यो समस्या](../यो-यो-समस्या/)।

## उलटी रीफ़ैक्टरिंग

कोई सटीक उलटा नहीं है। जब आपके द्वारा निकाली गई superclass केवल एक subclass के साथ समाप्त होती है जो कम जोड़ती है, तो [पदानुक्रम को समेटें](../पदानुक्रम-को-समेटें/) दोनों को मिलाता है। जब inheritance ग़लत संबंध निकलता है, तो [सुपरक्लास को डेलिगेट से बदलें](../सुपरक्लास-को-डेलिगेट-से-बदलें/) साझा कोड रखता है लेकिन इसे एक घटक में बदलता है।

## संबंधित पैटर्न

- [मेथड ऊपर ले जाएँ](../मेथड-ऊपर-ले-जाएँ/), [फ़ील्ड ऊपर ले जाएँ](../फ़ील्ड-ऊपर-ले-जाएँ/), और [कंस्ट्रक्टर बॉडी ऊपर ले जाएँ](../कंस्ट्रक्टर-बॉडी-ऊपर-ले-जाएँ/): वे व्यक्तिगत चालें जिनसे Extract Superclass बना है।
- [क्लास निकालें](../क्लास-निकालें/): composition-आधारित विकल्प; साझा क्षमताओं के लिए या जब एक superclass स्थान लिया गया हो तो इसे पसंद करें।
- [पदानुक्रम को समेटें](../पदानुक्रम-को-समेटें/): एक parent और child को मिलाता है जो अब दो classes को उचित ठहराने के लिए पर्याप्त भिन्न नहीं हैं।
- [सुपरक्लास को डेलिगेट से बदलें](../सुपरक्लास-को-डेलिगेट-से-बदलें/): बाहर निकलने का रास्ता अगर निकाला गया inheritance बाद में ग़लत साबित होता है।
- [टेम्पलेट मेथड](../टेम्पलेट-मेथड/): वह pattern जिसके साथ आप अक्सर समाप्त होते हैं जब साझा कोड भिन्न कदमों वाली एक रूपरेखा है।
- [डुप्लिकेट कोड](../डुप्लिकेट-कोड/): वह smell जिसका यह refactoring इलाज करती है।
- [अलग-अलग इंटरफ़ेस वाली वैकल्पिक क्लास](../अलग-अलग-इंटरफ़ेस-वाली-वैकल्पिक-क्लास/): classes जो अलग नामों के अंतर्गत एक ही काम करती हैं, अक्सर एक अग्रदूत।
- [अस्वीकृत विरासत](../अस्वीकृत-विरासत/): जो आपको मिलता है अगर आप उन चीज़ों को ऊपर खींचते हैं जो केवल कुछ subclasses चाहती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 12, “Dealing with Inheritance”, Extract Superclass और Pull Up refactorings को कवर करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Extract Superclass”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/extractSuperclass.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999।
- William F. Opdyke, *Refactoring Object-Oriented Frameworks*, PhD thesis, University of Illinois at Urbana-Champaign, 1992। मौजूदा classes से abstract superclasses बनाने का प्रारंभिक औपचारिक उपचार शामिल है।
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Template Method pattern और inheritance बनाम composition की चर्चा।
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। “Form Template Method” वहाँ से उठाता है जहाँ Extract Superclass छोड़ता है, जब sibling methods एक रूपरेखा साझा करते हैं।
- TypeScript Handbook, “Classes”, `extends`, abstract classes, और `override` सहित। <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia, “Inheritance (object-oriented programming)”। <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
