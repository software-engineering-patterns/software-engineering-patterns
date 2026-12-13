---
title: टाइप कोड को सबक्लास से बदलें
slug: टाइप-कोड-को-सबक्लास-से-बदलें
category: refactorings
kind: refactoring
summary: एक field को जो बताता है कि एक object किस प्रकार की चीज़ है subclasses के एक set में बदलें, ताकि प्रकार के अनुसार भिन्न होने वाला व्यवहार conditionals के बजाय हर subclass में रह सके।
aliases:
  - टाइप कोड को सबक्लासेस से बदलें
  - टाइप कोड को स्टेट/स्ट्रैटेजी से बदलें
  - सबक्लास निकालें
  - Replace Type Code with Subclasses
  - Replace Type Code with State/Strategy
  - Extract Subclass
tags:
  - refactoring
  - inheritance
  - polymorphism
  - conditionals
related:
  - सबक्लास-हटाएँ
  - कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें
  - प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें
  - दोहराए-गए-स्विच
  - मेथड-नीचे-ले-जाएँ
  - कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें
  - सबक्लास-को-डेलिगेट-से-बदलें
  - प्रिमिटिव-ऑब्सेशन
---
# टाइप कोड को सबक्लास से बदलें

## सारांश

Replace Type Code with Subclasses एक field लेता है जो एक object को वर्गीकृत करता है (`"engineer"` जैसी एक string, एक enum member, एक integer constant) और उस field के हर मान को एक subclass में बदलता है। एक बार प्रकार वास्तविक types हैं, वह व्यवहार जो field पर `switch` कथनों में बैठता था उस subclass में जा सकता है जिसका यह है। यह Martin Fowler की *Refactoring*, दूसरा संस्करण, के अध्याय 12 में दिखता है, और यह आमतौर पर [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/) के लिए तैयारी की चाल है।

## प्रेरणा

एक type code शुरू करने का एक पूरी तरह उचित तरीका है। जब एक order “standard”, “express”, या “overnight” हो सकता है, तो उन मानों में से एक रखने वाला field सबसे सरल चीज़ है जो काम करती है। परेशानी बाद में दिखती है, जब एक ही field कई स्थानों पर जाँचा जाता है:

- shipping लागत type पर switch करती है।
- delivery अनुमान type पर switch करता है।
- label printer type पर switch करता है।
- एक validation नियम केवल तब लागू होता है जब type “overnight” है।

यह [दोहराए गए स्विच](../दोहराए-गए-स्विच/) smell है। हर नए प्रकार का मतलब है हर `switch` को खोजना और एक शाखा जोड़ना, और एक छूटना एक मौन bug है। subclasses एक प्रकार के सभी व्यवहार को एक स्थान पर रखकर इसे ठीक करती हैं। एक प्रकार जोड़ें, एक class जोड़ें, और compiler (एक abstract method के साथ) आपको बताता है कि आपको अभी भी क्या लागू करना है।

एक दूसरा, शांत कारण है। कभी-कभी fields या methods केवल एक प्रकार के लिए अर्थपूर्ण होते हैं। एक sales quota एक salesperson के लिए अर्थपूर्ण और एक engineer के लिए अर्थहीन है, फिर भी एक type code के साथ हर कर्मचारी एक nullable `quotaCents` field ले जाता है और हर पाठक को याद रखना पड़ता है कि यह कब set है। एक subclass उस field को रख सकती है और किसी और को इसे देखने की ज़रूरत नहीं। Fowler इसे स्पष्ट रूप से बताते हैं: subclasses आपको व्यक्त करने देती हैं कि एक feature केवल कुछ प्रकारों पर लागू होता है, जो एक type code field नहीं कर सकता।

Fowler refactoring के दो रूपों का वर्णन करते हैं:

- **प्रत्यक्ष inheritance।** type code वाली class (मान लीजिए `Employee`) को subclasses (`Engineer`, `Salesperson`) मिलती हैं। यह सबसे सरल विकल्प है और तब काम करता है जब type निर्माण के बाद कभी नहीं बदलता और class पहले से किसी और चीज़ के लिए inheritance का उपयोग नहीं कर रही है।
- **अप्रत्यक्ष inheritance।** type code अपनी स्वयं की छोटी class (मान लीजिए `EmployeeRole`) बन जाता है, और *उस* class को subclasses मिलती हैं। मूल object एक role रखता है। आपको इसकी ज़रूरत तब होती है जब प्रकार runtime पर बदल सकता है (एक engineer को manager में पदोन्नत किया जाता है) या जब मूल class के पास पहले से एक अलग अक्ष के साथ subclasses हैं। *Refactoring* के पहले संस्करण ने इस variant को Replace Type Code with State/Strategy कहा, क्योंकि role object [स्टेट](../स्टेट/) या [स्ट्रैटेजी](../स्ट्रैटेजी/) pattern है।

अगर आप सुनिश्चित नहीं हैं कि आपको किसकी ज़रूरत है, तो पूछें “क्या यह object जीवित रहते हुए प्रकार बदल सकता है?” एक हाँ का मतलब अप्रत्यक्ष है।

## प्रक्रिया

ये कदम Fowler के दूसरे संस्करण का पालन करते हैं। हर एक के बाद परीक्षण चलाएँ।

1. **type code को encapsulate करें।** सुनिश्चित करें कि सब कुछ type को एक getter (`get type()`) के ज़रिए पढ़ता है, कच्चे field के ज़रिए नहीं। अगर आप अप्रत्यक्ष inheritance की ओर जा रहे हैं, तो पहले [प्रिमिटिव को ऑब्जेक्ट से बदलें](../प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें/) लागू करें ताकि type code एक class हो जिसे आप subclass कर सकें।
2. **एक type code मान के लिए एक subclass बनाएँ।** subclass में type getter को override करें ताकि वह literal मान return करे।
3. **selector तर्क बनाएँ।** निर्माण को एक दिए गए type code के लिए सही subclass चुनना होगा, इसलिए एक factory function प्रस्तुत करें जो code पर switch करता है और मेल खाते constructor को call करता है। अगर callers सीधे `new Employee(...)` call करते हैं, तो पहले [कंस्ट्रक्टर को फ़ैक्टरी फ़ंक्शन से बदलें](../कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें/) का उपयोग करें। यह एक `switch` है जो बचा रहता है, और यह ठीक है: यह ठीक एक स्थान पर रहता है।
4. **परीक्षण करें।**
5. **हर type code मान के लिए चरण 2 से 4 दोहराएँ।** हर subclass के बाद परीक्षण करें।
6. **superclass से type code field हटाएँ।** abstract getter रखें अगर बाहरी कोड अभी भी type के लिए पूछता है (reporting या serialization के लिए)।
7. **परीक्षण करें।**
8. **व्यवहार को ले जाएँ।** हर उस method पर जो type पर switch करता था [मेथड नीचे ले जाएँ](../मेथड-नीचे-ले-जाएँ/) और [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/) का उपयोग करें। उन fields को जिनका केवल एक प्रकार उपयोग करता है [फ़ील्ड नीचे ले जाएँ](../फ़ील्ड-नीचे-ले-जाएँ/) के साथ नीचे धकेलें।

चरण 8 वह जगह है जहाँ से लाभ आता है। चरण 1 से 7 केवल आकार बनाते हैं; जब तक आप conditionals को नहीं ले जाते, आपने कोई जटिलता हटाए बिना classes जोड़ी हैं।

## उदाहरण

एक payroll module कर्मचारी के प्रकार को एक string के रूप में संग्रहीत करता है और दो स्थानों पर इस पर switch करता है।

```typescript
type EmployeeType = "engineer" | "salesperson" | "manager";

export class Employee {
  constructor(
    readonly name: string,
    readonly type: EmployeeType,
    readonly baseSalaryCents: number,
    readonly quarterlySalesCents = 0, // only meaningful for salespeople
    readonly reportCount = 0, // only meaningful for managers
  ) {}

  monthlyPayCents(): number {
    const base = Math.round(this.baseSalaryCents / 12);
    switch (this.type) {
      case "engineer":
        return base;
      case "salesperson":
        return base + Math.round(this.quarterlySalesCents * 0.05 / 3);
      case "manager":
        return base + this.reportCount * 10_000;
    }
  }

  onCallEligible(): boolean {
    switch (this.type) {
      case "engineer":
        return true;
      case "salesperson":
      case "manager":
        return false;
    }
  }
}

const staff = [
  new Employee("Ana", "engineer", 132_000_00),
  new Employee("Ben", "salesperson", 84_000_00, 450_000_00),
  new Employee("Chloe", "manager", 150_000_00, 0, 6),
];
```

हर constructor call को जानना होगा कि कौन से वैकल्पिक arguments किस प्रकार पर लागू होते हैं, और `new Employee("Dev", "engineer", 120_000_00, 900_000_00)` ख़ुशी से compile होता है भले ही एक engineer पर एक sales आँकड़ा बकवास है।

**चरण 1 से 5: subclasses और एक factory।** type getter abstract बन जाता है, हर subclass अपना literal return करती है, और एक factory subclass चुनता है।

```typescript
export abstract class Employee {
  constructor(readonly name: string, readonly baseSalaryCents: number) {}

  abstract get type(): EmployeeType;
  abstract monthlyPayCents(): number;

  onCallEligible(): boolean {
    return false;
  }

  protected baseMonthlyCents(): number {
    return Math.round(this.baseSalaryCents / 12);
  }
}

export class Engineer extends Employee {
  get type(): EmployeeType {
    return "engineer";
  }
  monthlyPayCents(): number {
    return this.baseMonthlyCents();
  }
  override onCallEligible(): boolean {
    return true;
  }
}

export class Salesperson extends Employee {
  static readonly COMMISSION_RATE = 0.05;

  constructor(name: string, baseSalaryCents: number, readonly quarterlySalesCents: number) {
    super(name, baseSalaryCents);
  }
  get type(): EmployeeType {
    return "salesperson";
  }
  monthlyPayCents(): number {
    const commission = (this.quarterlySalesCents * Salesperson.COMMISSION_RATE) / 3;
    return this.baseMonthlyCents() + Math.round(commission);
  }
}

export class Manager extends Employee {
  static readonly PER_REPORT_CENTS = 10_000;

  constructor(name: string, baseSalaryCents: number, readonly reportCount: number) {
    super(name, baseSalaryCents);
  }
  get type(): EmployeeType {
    return "manager";
  }
  monthlyPayCents(): number {
    return this.baseMonthlyCents() + this.reportCount * Manager.PER_REPORT_CENTS;
  }
}
```

**चरण 3, विस्तार से।** एक database या एक HTTP request से आने वाला data अभी भी string ले जाता है। factory वह एकमात्र स्थान है जहाँ वह string एक type में बदली जाती है।

```typescript
interface EmployeeRecord {
  name: string;
  type: EmployeeType;
  baseSalaryCents: number;
  quarterlySalesCents?: number;
  reportCount?: number;
}

export function createEmployee(record: EmployeeRecord): Employee {
  switch (record.type) {
    case "engineer":
      return new Engineer(record.name, record.baseSalaryCents);
    case "salesperson":
      return new Salesperson(record.name, record.baseSalaryCents, record.quarterlySalesCents ?? 0);
    case "manager":
      return new Manager(record.name, record.baseSalaryCents, record.reportCount ?? 0);
  }
}

const payroll = [
  createEmployee({ name: "Ana", type: "engineer", baseSalaryCents: 132_000_00 }),
  createEmployee({ name: "Ben", type: "salesperson", baseSalaryCents: 84_000_00, quarterlySalesCents: 450_000_00 }),
  createEmployee({ name: "Chloe", type: "manager", baseSalaryCents: 150_000_00, reportCount: 6 }),
];

for (const e of payroll) {
  console.log(e.name, e.type, e.monthlyPayCents(), e.onCallEligible());
}
```

ध्यान दें कि क्या बदला। `monthlyPayCents` और `onCallEligible` में `switch` कथन चले गए हैं। `quarterlySalesCents` केवल `Salesperson` पर मौजूद है, इसलिए इसे अब ग़लती से एक engineer पर set नहीं किया जा सकता। एक `Contractor` प्रकार जोड़ने का मतलब एक class और एक factory शाखा जोड़ना है; abstract `monthlyPayCents` compiler को तब तक build करने से इनकार करवाता है जब तक आप वेतन नियम नहीं लिखते। क्योंकि `EmployeeType` एक union है, TypeScript यह भी जाँचता है कि factory का `switch` संपूर्ण है।

**अप्रत्यक्ष variant।** मान लीजिए लोगों को पदोन्नत किया जाता है। प्रत्यक्ष subclasses के साथ, एक `Engineer` object एक `Manager` नहीं बन सकता; आपको एक नया object बनाना होगा और इसके हर संदर्भ को update करना होगा। इसके बजाय, role को subclasses वाली चीज़ बनाएँ:

```typescript
abstract class Role {
  abstract readonly type: EmployeeType;
  abstract monthlyPayCents(baseMonthlyCents: number): number;
}

class EngineerRole extends Role {
  readonly type = "engineer";
  monthlyPayCents(base: number): number {
    return base;
  }
}

class ManagerRole extends Role {
  readonly type = "manager";
  constructor(readonly reportCount: number) {
    super();
  }
  monthlyPayCents(base: number): number {
    return base + this.reportCount * 10_000;
  }
}

class StaffMember {
  constructor(readonly name: string, private baseSalaryCents: number, private role: Role) {}

  promote(newRole: Role): void {
    this.role = newRole;
  }
  monthlyPayCents(): number {
    return this.role.monthlyPayCents(Math.round(this.baseSalaryCents / 12));
  }
}

const ana = new StaffMember("Ana", 132_000_00, new EngineerRole());
ana.promote(new ManagerRole(4));
console.log(ana.monthlyPayCents());
```

यह मुख्य class पर inheritance के बजाय composition है, और यह वही आकार है जिस पर आप [सबक्लास को डेलिगेट से बदलें](../सबक्लास-को-डेलिगेट-से-बदलें/) के साथ पहुँचते हैं जब आप एक ऐसे hierarchy से शुरू करते हैं जो बहुत कठोर निकला।

**एक TypeScript-विशिष्ट विकल्प।** TypeScript में आप अक्सर एक [tagged union](https://en.wikipedia.org/wiki/Tagged_union) (एक discriminated union) का उपयोग करके classes के बिना अधिकांश लाभ पा सकते हैं: प्रति प्रकार एक object type, हर एक एक literal `type` field के साथ, और functions जो संपूर्णता जाँच के साथ इस पर `switch` करते हैं। यह प्रकार-विशिष्ट fields को सही variant पर रखता है। हालाँकि, यह `switch` कथनों को नहीं हटाता। classes चुनें जब व्यवहार प्रकार के अनुसार बहुत भिन्न होता है और आप इसे प्रति प्रकार समूहित चाहते हैं; एक union चुनें जब data प्रकार के अनुसार भिन्न होता है और operations कम हैं और एक साथ बदलते हैं।

## कब उपयोग करें

- **जब कई फ़ंक्शन एक ही टाइप फ़ील्ड पर स्विच करते हैं।** अन्यथा हर नया प्रकार उन सभी को छुएगा। यह क्लासिक ट्रिगर है।
- **जब कुछ फ़ील्ड या मेथड केवल कुछ प्रकारों के लिए अर्थपूर्ण हैं।** सबक्लासेस टाइप सिस्टम को एक टिप्पणी के बजाय “केवल सेल्सपर्सन के पास एक कोटा है” कहने देती हैं।
- **जब आप कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें लागू करने वाले हैं।** आपको सबक्लासेस की ज़रूरत है ताकि शाखाओं को रखने के लिए कहीं जगह हो।
- **जब प्रकारों का सेट खुला और बढ़ता हुआ है।** नए उत्पाद प्रकार, नई भुगतान विधियाँ, नए सूचना चैनल: एक क्लास जोड़ना हर स्विच को संपादित करने से सस्ता और सुरक्षित है।
- **जब प्रकार रनटाइम पर बदल सकते हैं, अप्रत्यक्ष रूप में।** भिन्नता को एक रोल या स्टेट ऑब्जेक्ट में रखें ताकि मुख्य ऑब्जेक्ट अपनी पहचान रखे।

## कब उपयोग न करें

- **जब type code केवल data है।** अगर कुछ भी इस पर शाखा नहीं करता, या यह केवल प्रदर्शित और संग्रहीत होता है, तो subclasses बिना लाभ के औपचारिकता जोड़ती हैं। एक union type या एक enum पर्याप्त है।
- **जब एक अकेले स्थान पर एक अकेला `switch` है।** एक अच्छी तरह से सीमित conditional तीन classes से पढ़ने में आसान है। एक hierarchy के लिए हाथ बढ़ाने से पहले दूसरे या तीसरे switch की प्रतीक्षा करें।
- **जब प्रकार केवल constants में भिन्न होते हैं।** अगर `Engineer` और `Manager` केवल एक दर या एक label से भिन्न होंगे, तो एक lookup table या एक field काम करता है। वह स्थिति वह है जिसे [सबक्लास हटाएँ](../सबक्लास-हटाएँ/) पूर्ववत करता है।
- **जब object प्रकार बदल सकता है और आप प्रत्यक्ष inheritance का उपयोग करने वाले थे।** आप objects को “उनकी class बदलने” के लिए copy करते रह जाएँगे। इसके बजाय अप्रत्यक्ष रूप का उपयोग करें।
- **जब class के पास पहले से एक अलग अक्ष पर subclasses हैं।** एक साथ दो अक्षों पर subclassing एक संयोजी विस्फोट उत्पन्न करता है (`ExpressDomesticOrder`, `ExpressInternationalOrder`, ...)। अप्रत्यक्ष रूप, या delegation का उपयोग करें।
- **जब data लगातार एक serialization सीमा पार करता है।** अगर हर object JSON से आता है और वापस जाता है, तो एक discriminated union उन classes से बेहतर फ़िट हो सकता है जिन्हें आपको हर request पर rehydrate करना होगा।

## उलटी रीफ़ैक्टरिंग

[सबक्लास हटाएँ](../सबक्लास-हटाएँ/) उलटा है। इसका उपयोग करें जब subclasses ने अपनी कीमत वसूलना बंद कर दिया है: वे केवल एक या दो constants में भिन्न हैं, या वह व्यवहार जिसने उन्हें उचित ठहराया कहीं और चला गया है।

## संबंधित पैटर्न

- [सबक्लास हटाएँ](../सबक्लास-हटाएँ/): उलटा, subclasses को वापस एक type field में मोड़ना।
- [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/): अनुवर्ती जो हर `switch` शाखा को उसकी subclass में ले जाता है।
- [प्रिमिटिव को ऑब्जेक्ट से बदलें](../प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें/): अप्रत्यक्ष variant का पहला कदम, code को एक class में बदलना जिसे आप subclass कर सकें।
- [दोहराए गए स्विच](../दोहराए-गए-स्विच/): वह smell जिसका यह refactoring सबसे अधिक बार इलाज करती है।
- [प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/): एक type code एक अवधारणा के स्थान पर खड़ा एक primitive है।
- [कंस्ट्रक्टर को फ़ैक्टरी फ़ंक्शन से बदलें](../कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें/): आवश्यक ताकि निर्माण subclass चुन सके।
- [मेथड नीचे ले जाएँ](../मेथड-नीचे-ले-जाएँ/): प्रकार-विशिष्ट व्यवहार को उन subclasses में ले जाता है जिन्हें आपने अभी बनाया।
- [सबक्लास को डेलिगेट से बदलें](../सबक्लास-को-डेलिगेट-से-बदलें/): बच निकलने का रास्ता जब आपके द्वारा बनाया गया hierarchy बहुत कठोर निकलता है।
- [स्टेट](../स्टेट/) और [स्ट्रैटेजी](../स्ट्रैटेजी/): अप्रत्यक्ष variant के पीछे के design patterns।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 12, “Dealing with Inheritance”, प्रत्यक्ष और अप्रत्यक्ष दोनों variants के साथ Replace Type Code with Subclasses को कवर करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Replace Type Code with Subclasses”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/replaceTypeCodeWithSubclasses.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। अलग Replace Type Code with Subclasses और Replace Type Code with State/Strategy refactorings शामिल हैं।
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। अप्रत्यक्ष variant द्वारा उपयोग किए गए State और Strategy patterns।
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। “Replace Conditional Logic with Strategy” और “Replace State-Altering Conditionals with State” इस refactoring का विस्तार करते हैं।
- TypeScript Handbook, “Narrowing”, discriminated unions और संपूर्णता जाँच सहित। <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- TypeScript Handbook, “Classes”, abstract classes और members सहित। <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia, “Inheritance (object-oriented programming)”। <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
