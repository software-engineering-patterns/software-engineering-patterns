---
title: फ़ील्ड नीचे ले जाएँ
slug: फ़ील्ड-नीचे-ले-जाएँ
category: refactorings
kind: refactoring
summary: एक field को एक superclass से उस subclass, या कुछ subclasses, में ले जाएँ जो वास्तव में इसका उपयोग करती हैं, ताकि अन्य subclasses वह state ले जाना बंद करें जिसका उनके लिए कोई अर्थ नहीं है।
aliases:
  - फ़ील्ड को नीचे धकेलें
  - Push Down Field
tags:
  - refactoring
  - inheritance
  - cohesion
  - object-oriented
related:
  - फ़ील्ड-ऊपर-ले-जाएँ
  - मेथड-नीचे-ले-जाएँ
  - अस्वीकृत-विरासत
  - अस्थायी-फ़ील्ड
  - बड़ी-क्लास
  - टाइप-कोड-को-सबक्लास-से-बदलें
  - सबक्लास-हटाएँ
---
# फ़ील्ड नीचे ले जाएँ

## सारांश

Push Down Field एक field को एक superclass से बाहर और उस subclass, या subclasses, में ले जाता है जो इसका उपयोग करती हैं। हर अन्य subclass एक ऐसे मान को inherit करना बंद कर देती है जिसे यह कभी नहीं पढ़ती। यह [फ़ील्ड ऊपर ले जाएँ](../फ़ील्ड-ऊपर-ले-जाएँ/) का उलटा है, और यह आमतौर पर [मेथड नीचे ले जाएँ](../मेथड-नीचे-ले-जाएँ/) के बाद आता है: एक बार state के एक टुकड़े का उपयोग करने वाला व्यवहार एक subclass में चला गया है, state को भी पीछे जाना चाहिए।

## प्रेरणा

superclasses fields जमा करने की प्रवृत्ति रखती हैं। एक class का पहला संस्करण एक प्रकार की चीज़ का मॉडल बनाता है, इसलिए इसके सभी fields अर्थपूर्ण होते हैं। बाद में, भिन्नताओं के लिए subclasses अलग होती हैं, लेकिन मूल fields जहाँ थे वहीं रहते हैं। या parent में एक field जोड़ा जाता है क्योंकि यह सुविधाजनक स्थान था, भले ही केवल एक बच्चे को इसकी ज़रूरत थी। समय के साथ, superclass fields का एक संग्रह ले जाती है जहाँ हर subclass केवल कुछ का उपयोग करती है, और हर instance कुछ मान रखता है जो स्थायी रूप से `null`, `0`, या एक ख़ाली string हैं।

इसकी लागत बर्बाद memory से परे है, जो शायद ही कभी मुद्दा है:

- **यह अस्पष्ट करता है कि हर subclass क्या है।** superclass को देखने वाला एक पाठक एक overdraft सीमा देखता है और मानता है कि हर account overdrawn हो सकता है। उन्हें यह पता लगाने के लिए हर subclass पढ़नी पड़ती है कि वास्तव में केवल एक इसका उपयोग करती है।
- **यह placeholder मानों को मजबूर करता है।** अन्य subclasses के constructors एक ऐसे मान के लिए `0`, `null`, या `undefined` पास करते हैं जो लागू नहीं होता। [type system](https://en.wikipedia.org/wiki/Type_system) मदद नहीं कर सकता, क्योंकि superclass में field के type को हर subclass के placeholder की अनुमति देनी होगी।
- **यह bugs को आमंत्रित करता है।** सभी instances पर iterate करने वाला सामान्य कोड field पढ़ सकता है और placeholder को वास्तविक मान सकता है। शून्य की overdraft सीमा वाला एक savings account तकनीकी रूप से वैध data है, इसलिए कुछ भी एक report को इसका योग करने से नहीं रोकता।
- **यह [अस्वीकृत विरासत](../अस्वीकृत-विरासत/) का एक रूप है।** subclasses उस state को inherit करती हैं जिसका उनके लिए कोई उपयोग नहीं है, जो उन methods को inherit करने का data प्रतिरूप है जिनका वे सम्मान नहीं कर सकतीं।

Fowler का मार्गदर्शन छोटा है: अगर एक field का उपयोग केवल एक subclass द्वारा, या subclasses के एक छोटे अनुपात द्वारा होता है, तो इसे उन subclasses में ले जाएँ। TypeScript में यह चाल types में भी सुधार करती है। एक field जो parent पर `number | null` था, क्योंकि कुछ subclasses के पास कोई मान नहीं था, उस subclass पर एक सादा आवश्यक `number` बन सकता है जिसके पास हमेशा एक होता है।

## प्रक्रिया

1. **field के हर उपयोग को खोजें।** superclass, subclasses, और बाहरी कोड में reads और writes शामिल करें। TypeScript में, आपके editor का “find all references” inheritance के ज़रिए काम करता है।
2. **field को हर उस subclass में घोषित करें जिसे इसकी ज़रूरत है।** अगर superclass constructor ने इसे initialize किया, तो subclass constructor को इसके बजाय मान लेने और assign करने दें।
3. **field को superclass से हटाएँ।** इसका constructor parameter भी हटाएँ, और हर subclass में `super(...)` calls को update करें।
4. **compile करें।** एक superclass-typed variable के ज़रिए हर संदर्भ अब विफल होता है। हर एक के लिए, या तो type को subclass तक संकीर्ण करें, या संदर्भ वाले method को [मेथड नीचे ले जाएँ](../मेथड-नीचे-ले-जाएँ/) के साथ नीचे धकेलें।
5. **field को किसी भी ऐसी subclass से हटाएँ जिसे इसकी ज़रूरत नहीं है,** अगर आपने इसे चरण 2 में सावधानी से वहाँ घोषित किया था।
6. **subclass घोषणा पर type को कसें** अगर superclass संस्करण placeholders की अनुमति देता था: `| null`, `| undefined`, या वैकल्पिक चिह्न हटाएँ।
7. **परीक्षण चलाएँ।**

अगर चरण 4 उस कोड में कई errors उत्पन्न करता है जो field को polymorphic रूप से पढ़ता है, तो रुकें और पुनर्विचार करें। field वह भाग हो सकता है जिसका हर subclass अर्थ रखती है, बस हर एक के लिए एक अलग मान के साथ, जिस मामले में यह parent पर होना चाहिए।

## उदाहरण

एक banking application accounts का मॉडल बनाता है। overdraft सुरक्षा `Account` superclass में तब जोड़ी गई थी जब checking accounts एकमात्र प्रकार थे। savings और certificate of deposit (CD) accounts बाद में आए और field को inherit किया।

```typescript
abstract class Account {
  constructor(
    readonly accountNumber: string,
    protected balanceCents: number,
    readonly overdraftLimitCents: number,
  ) {}

  get balance(): number {
    return this.balanceCents;
  }

  abstract canWithdraw(amountCents: number): boolean;

  withdraw(amountCents: number): void {
    if (!this.canWithdraw(amountCents)) throw new Error("insufficient funds");
    this.balanceCents -= amountCents;
  }
}

class CheckingAccount extends Account {
  canWithdraw(amountCents: number): boolean {
    return this.balanceCents + this.overdraftLimitCents >= amountCents;
  }
}

class SavingsAccount extends Account {
  constructor(accountNumber: string, balanceCents: number, readonly interestRateBps: number) {
    super(accountNumber, balanceCents, 0); // savings accounts cannot go overdrawn
  }

  canWithdraw(amountCents: number): boolean {
    return this.balanceCents >= amountCents;
  }
}

class CertificateOfDeposit extends Account {
  constructor(accountNumber: string, balanceCents: number, readonly maturesOn: Date) {
    super(accountNumber, balanceCents, 0);
  }

  canWithdraw(_amountCents: number): boolean {
    return new Date() >= this.maturesOn;
  }
}

// Somewhere in the risk reporting module
function totalOverdraftExposure(accounts: Account[]): number {
  return accounts.reduce((sum, a) => sum + a.overdraftLimitCents, 0);
}
```

केवल `CheckingAccount` `overdraftLimitCents` पढ़ता है। अन्य दो एक टिप्पणी के साथ एक hard-coded `0` पास करते हैं जो समझाती है कि मान उनके लिए अर्थहीन है। risk report सभी accounts पर field का योग करती है, जो उन शून्यों के कारण आज संयोग से सही उत्तर देता है। अगर कोई बाद में ग़लती से एक शून्येतर मान के साथ एक savings account बनाता है, तो report चुपचाप जोखिम को बढ़ाकर बताती है।

**चरण 1।** संदर्भ: `CheckingAccount.canWithdraw`, दो `super` calls, और `totalOverdraftExposure`।

**चरण 2 और 3: इसे subclass पर घोषित करें, इसे superclass से हटाएँ।**

```typescript
abstract class Account {
  constructor(
    readonly accountNumber: string,
    protected balanceCents: number,
  ) {}

  get balance(): number {
    return this.balanceCents;
  }

  abstract canWithdraw(amountCents: number): boolean;

  withdraw(amountCents: number): void {
    if (!this.canWithdraw(amountCents)) throw new Error("insufficient funds");
    this.balanceCents -= amountCents;
  }
}

class CheckingAccount extends Account {
  constructor(accountNumber: string, balanceCents: number, readonly overdraftLimitCents: number) {
    super(accountNumber, balanceCents);
  }

  canWithdraw(amountCents: number): boolean {
    return this.balanceCents + this.overdraftLimitCents >= amountCents;
  }
}

class SavingsAccount extends Account {
  constructor(accountNumber: string, balanceCents: number, readonly interestRateBps: number) {
    super(accountNumber, balanceCents);
  }

  canWithdraw(amountCents: number): boolean {
    return this.balanceCents >= amountCents;
  }
}

class CertificateOfDeposit extends Account {
  constructor(accountNumber: string, balanceCents: number, readonly maturesOn: Date) {
    super(accountNumber, balanceCents);
  }

  canWithdraw(_amountCents: number): boolean {
    return new Date() >= this.maturesOn;
  }
}
```

टिप्पणी “savings accounts overdrawn नहीं हो सकते” चली गई है क्योंकि कोड अब इसे कहता है: एक savings account के पास set करने के लिए कोई overdraft सीमा नहीं है।

**चरण 4: risk report ठीक करें।** compiler एक `Account` पर `a.overdraftLimitCents` को अस्वीकार करता है। उन accounts तक संकीर्ण करें जिनके पास वास्तव में field है:

```typescript
function totalOverdraftExposure(accounts: readonly Account[]): number {
  return accounts
    .filter((a): a is CheckingAccount => a instanceof CheckingAccount)
    .reduce((sum, a) => sum + a.overdraftLimitCents, 0);
}

// Usage
const accounts: Account[] = [
  new CheckingAccount("CHK-0091", 12_500, 50_000),
  new SavingsAccount("SAV-0442", 1_250_000, 425),
  new CertificateOfDeposit("CD-0007", 500_000, new Date("2027-09-30")),
];

console.log(totalOverdraftExposure(accounts)); // 50000
```

उत्तर वही है, लेकिन report अब कहती है कि इसका क्या अर्थ है: overdraft जोखिम checking accounts से आता है। जब bank अपनी overdraft-जैसी सीमा के साथ एक business line of credit लॉन्च करता है, तो compiler इसे चुपचाप शामिल या बाहर नहीं करेगा; किसी को तय करना होगा।

## कब उपयोग करें

- **जब केवल एक सबक्लास, या सबक्लासेस का एक छोटा हिस्सा, एक सुपरक्लास फ़ील्ड का उपयोग करता है।** इसे वहाँ ले जाएँ जहाँ इसे पढ़ा जाता है।
- **जब अन्य सबक्लासेस फ़ील्ड के लिए प्लेसहोल्डर मान पास करती हैं।** कंस्ट्रक्टर्स जो एक टिप्पणी के साथ शून्य, नल, या एक ख़ाली स्ट्रिंग पास करते हैं जो समझाती है कि यह लागू नहीं होता सबसे स्पष्ट संकेत हैं।
- **[मेथड नीचे ले जाएँ](../मेथड-नीचे-ले-जाएँ/) के बाद।** एक बार फ़ील्ड का उपयोग करने वाले मेथड एक सबक्लास में चले गए हैं, फ़ील्ड के पास आमतौर पर पैरेंट में रहने का कोई कारण नहीं है।
- **जब सुपरक्लास फ़ील्ड का टाइप किसी भी सबक्लास की ज़रूरत से ढीला है।** पैरेंट पर एक वैकल्पिक संख्या के रूप में टाइप किया गया फ़ील्ड, क्योंकि कुछ सबक्लासेस में मान नहीं है, उस सबक्लास पर एक आवश्यक संख्या बन जाता है जिसके पास हमेशा एक होता है।
- **जब सुपरक्लास एक [बड़ी क्लास](../बड़ी-क्लास/) में बदल रही है।** विशेष वेरिएंट्स के फ़ील्ड्स को नीचे धकेलना इसे छोटा करने के सबसे सरल तरीकों में से एक है।
- **[टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/) के बाद।** वे फ़ील्ड जो पुराने टाइप कोड के केवल एक मान पर लागू होते थे उस मान की नई सबक्लास में होने चाहिए।

## कब उपयोग न करें

- **जब हर subclass अपने मान के साथ field का उपयोग करती है।** एक field जिसका मान subclass के अनुसार भिन्न होता है अभी भी साझा state है। overdraft सीमाएँ जो policy द्वारा savings के लिए शून्य हैं, लेकिन जिन्हें risk system को एक समान मानना होगा, एक superclass field या एक abstract getter के रूप में बेहतर हो सकती हैं जिसे हर subclass लागू करती है।
- **जब अधिकांश subclasses इसका उपयोग करती हैं।** एक field को नौ में से आठ subclasses में धकेलना इसकी घोषणा और initialization को आठ बार दोहराता है। इसके बजाय आठ के लिए एक मध्यवर्ती superclass प्रस्तुत करें।
- **जब superclass के अपने methods field पढ़ते हैं।** आप उन methods को भी नीचे धकेले बिना, या read को एक abstract hook से बदले बिना इसे नीचे नहीं धकेल सकते। पहले method का काम करें।
- **जब field एक persisted या serialized आकार का भाग है।** अगर superclass [सिंगल टेबल इनहेरिटेंस](../सिंगल-टेबल-इनहेरिटेंस/) के साथ एक अकेली database table से map होती है, या objects एक निश्चित JSON schema में serialized होते हैं, तो कोड में field को ले जाने के लिए एक मेल खाते data migration की ज़रूरत हो सकती है। यह ठीक है, लेकिन इसकी योजना बनाएँ; यह एक शुद्ध रूप से स्थानीय refactoring नहीं है।
- **जब field एक प्रकाशित base class में है।** बाहरी कोड जो इसे superclass type के ज़रिए पढ़ता है टूट जाएगा।

## उलटी रीफ़ैक्टरिंग

[फ़ील्ड ऊपर ले जाएँ](../फ़ील्ड-ऊपर-ले-जाएँ/) एक field को subclasses से उनकी superclass में ले जाता है। इसका उपयोग करें जब कई subclasses हर एक एक ही उद्देश्य के लिए एक ही field घोषित करती हैं। दोनों दिशाओं में निर्णायक प्रश्न यह है कि क्या field का hierarchy में हर प्रकार के object के लिए कुछ अर्थ है।

## संबंधित पैटर्न

- [फ़ील्ड ऊपर ले जाएँ](../फ़ील्ड-ऊपर-ले-जाएँ/): उलटा; state को ऊपर ले जाएँ जब हर subclass इसे साझा करती है।
- [मेथड नीचे ले जाएँ](../मेथड-नीचे-ले-जाएँ/): आमतौर पर पहले लागू किया जाता है, ताकि field के पाठक पहले से subclass में हों।
- [अस्वीकृत विरासत](../अस्वीकृत-विरासत/): subclasses का उन fields को inherit करना जिनका वे कभी उपयोग नहीं करतीं इस smell का एक रूप है।
- [अस्थायी फ़ील्ड](../अस्थायी-फ़ील्ड/): एक संबंधित smell जहाँ एक field केवल कुछ समय अर्थपूर्ण है; इसे एक subclass में नीचे धकेलना एक इलाज है जब “कुछ समय” एक प्रकार के object के अनुरूप है।
- [बड़ी क्लास](../बड़ी-क्लास/): variant-विशिष्ट fields से फूली superclasses इस refactoring के साथ सिकुड़ती हैं।
- [टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/): वे subclasses बनाता है जिनमें fields धकेले जाते हैं।
- [सबक्लास हटाएँ](../सबक्लास-हटाएँ/): पूरे hierarchy के लिए विपरीत दिशा, जब subclasses अब अपना भार नहीं उठातीं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 12, “Dealing with Inheritance”। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Push Down Field”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/pushDownField.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल Push Down Field प्रविष्टि।
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। Single Table Inheritance और इसके विकल्प, प्रासंगिक जब नीचे धकेले गए fields persisted होते हैं। <https://martinfowler.com/books/eaa.html>
- William F. Opdyke, *Refactoring Object-Oriented Frameworks*, PhD thesis, University of Illinois at Urbana-Champaign, 1992। एक hierarchy में classes के बीच variables ले जाने का प्रारंभिक विश्लेषण।
- TypeScript Handbook, “Narrowing”, `instanceof` narrowing और type predicates को कवर करते हुए। <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, “Inheritance (object-oriented programming)”। <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
