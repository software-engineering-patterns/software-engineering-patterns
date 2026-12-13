---
title: सर्कुलर डिपेंडेंसी
slug: सर्कुलर-डिपेंडेंसी
category: anti-patterns
kind: anti-pattern
summary: "दो या अधिक modules एक-दूसरे पर निर्भर हैं, सीधे या एक श्रृंखला के ज़रिए, इसलिए उनमें से कोई भी अकेले बनाया, परीक्षित, पुन: उपयोग, या समझा नहीं जा सकता।"
aliases:
  - चक्रीय निर्भरता
  - वृत्ताकार निर्भरता
  - निर्भरता चक्र
  - Circular Dependency
  - Cyclic Dependency
  - Dependency Cycle
tags:
  - coupling
  - modularity
  - architecture
  - build-systems
related:
  - अचक्रीय-निर्भरता-सिद्धांत
  - डिपेंडेंसी-इनवर्ज़न-सिद्धांत
  - सेपरेटेड-इंटरफ़ेस
  - ऑब्ज़र्वर
  - स्थिर-निर्भरता-सिद्धांत
  - लेयर्ड-आर्किटेक्चर
  - बिग-बॉल-ऑफ़-मड
  - डिपेंडेंसी-हेल
---
# सर्कुलर डिपेंडेंसी

## सारांश

एक circular dependency तब मौजूद होती है जब module A module B पर निर्भर है और B, सीधे या अन्य modules के ज़रिए, वापस A पर निर्भर है। चक्र में modules अलग इकाइयाँ होना बंद कर देते हैं: आप दूसरों के बिना एक को compile, परीक्षण, release, या उसके बारे में तर्क नहीं कर सकते, इसलिए व्यवहार में वे भ्रामक आंतरिक सीमाओं के साथ एक बड़ा module बनाते हैं। JavaScript और TypeScript में, चक्र वास्तविक runtime bugs भी पैदा करते हैं, क्योंकि जिस क्रम में modules आरंभ होते हैं वह महत्वपूर्ण हो जाता है और imports को undefined छोड़ सकता है।

## अन्य नाम

चक्रीय निर्भरता (Cyclic Dependency), निर्भरता चक्र (Dependency Cycle)। जब एक चक्र के सदस्य classes हैं जो एक-दूसरे के methods call करती हैं, लोग यह भी कहते हैं कि वे [mutually recursive](https://en.wikipedia.org/wiki/Mutual_recursion) हैं। Robert C. Martin का [अचक्रीय निर्भरता सिद्धांत](../अचक्रीय-निर्भरता-सिद्धांत/) वह नियम है जिसे यह anti-pattern तोड़ता है: packages का निर्भरता graph एक [directed acyclic graph](https://en.wikipedia.org/wiki/Directed_acyclic_graph) होना चाहिए। इसे [डिपेंडेंसी हेल](../डिपेंडेंसी-हेल/) से भ्रमित न करें, जो आपके अपने modules के बीच चक्रों के बजाय परस्पर विरोधी third-party package versions के बारे में है।

## लक्षण

- **उपकरण इसकी रिपोर्ट करते हैं।** `madge --circular`, dependency-cruiser, `import/no-cycle` ESLint नियम, या आपके build सिस्टम का graph view चक्रों को सूचीबद्ध करता है। बड़े codebases में पहला run अक्सर दर्जनों पाता है।
- **import समय पर `undefined`।** दूसरे module से import किया मान `undefined` है, या आपको “ReferenceError: Cannot access 'X' before initialization” मिलता है, और त्रुटि ग़ायब होती है या खिसकती है जब कोई imports का क्रम बदलता है।
- **परीक्षण जिन्हें आधा codebase चाहिए।** एक छोटे module का परीक्षण imports की एक लंबी श्रृंखला खींचता है जो स्वयं पर वापस loop करती है, इसलिए उनमें से एक को mock करना काफ़ी नहीं।
- **packages जिन्हें एक साथ release करना होगा।** एक monorepo में, `billing` प्रकाशित करने के लिए `customers` का एक नया version चाहिए, जिसे एक नया `billing` चाहिए। कोई पहले नहीं हिल सकता।
- **build क्रम hacks।** project references या build चरण जिन्हें दो बार चलाना होता है, या compiler द्वारा अस्वीकृत एक चक्र तोड़ने के लिए बनाई एक `types-only` file।
- **“बस इसे lazily import करें” सुधार।** एक function body के अंदर `require()` या केवल एक चक्र से बचने के लिए जोड़ा एक dynamic `import()`।

## कारण

- **domain में दो-तरफ़ा संबंध।** ग्राहकों के orders हैं, और orders के ग्राहक हैं। दोनों दिशाओं को module imports के रूप में model करना तुरंत एक चक्र उत्पन्न करता है।
- **सीधे तरीके से जुड़े callbacks।** एक निम्न-स्तरीय module को एक उच्च-स्तरीय को सूचित करना है, इसलिए यह उसे import करता है, जबकि उच्च-स्तरीय module पहले से निम्न-स्तरीय को import करता है।
- **utility modules जो बढ़ते हैं।** एक `utils` या `common` module domain modules पर निर्भर होने लगता है क्योंकि एक helper को एक type चाहिए था, और हर domain module पहले से `utils` पर निर्भर है।
- **barrel files।** `index.ts` files जो सब कुछ फिर से export करती हैं `orders` की अपनी निर्भरताओं के अंदर से `../orders` को बिना देखे import करना आसान बनाती हैं।
- **क्रमिक क्षरण।** एक बड़े सिस्टम में, एक developer एक सुविधाजनक import जोड़ता है बिना यह देखे कि विपरीत पथ पाँच modules दूर मौजूद है। Lakos ने इस प्रकार की आकस्मिक चक्रीय भौतिक निर्भरता को बड़े C++ सिस्टमों की एक केंद्रीय समस्या के रूप में देखा।
- **ग़लत जगह ज़िम्मेदारी।** एक function module A में रहता है लेकिन अधिकतर B के data के बारे में है, इसलिए B के callers A को import करते हैं, और A B को import करता है। यह module पैमाने पर [फ़ीचर एनवी](../फ़ीचर-एनवी/) है।

## परिणाम

- **चक्र इकाई है।** एक चक्र में हर module को दूसरों के साथ समझा, compile, और परीक्षित करना होगा। Martin प्रभाव का वर्णन करते हैं: चक्र एक अकेला बड़ा घटक बनाता है, और किसी भी सदस्य में बदलाव उन सभी को प्रभावित कर सकता है।
- **आरंभीकरण-क्रम bugs।** ECMAScript modules dependents से पहले निर्भरताओं का मूल्यांकन करते हैं। एक चक्र में यह सबके लिए काम नहीं कर सकता, इसलिए एक module पहले चलता है और दूसरे के exports को अनारंभित देखता है। यह विफल होता है या नहीं यह इस पर निर्भर करता है कि application ने पहले कौन सा module import किया।
- **पुन: उपयोग असंभव है।** आप `pricing` को एक library में नहीं निकाल सकते अगर यह `orders` पर निर्भर है, जो `pricing` पर निर्भर है।
- **धीमे और नाज़ुक builds।** क्रमिक compilers और build caches प्रभावशीलता खो देते हैं जब एक module में बदलाव इसके चक्र में हर module को अमान्य करता है।
- **कुछ runtimes में memory रिसाव।** object स्तर पर, संदर्भों के चक्र शुद्ध [reference counting](https://en.wikipedia.org/wiki/Reference_counting) collectors को हराते हैं। JavaScript engines tracing collectors का उपयोग करते हैं और इसे संभालते हैं, लेकिन caches और event listeners जो objects को दोनों तरफ़ जोड़ते हैं अभी भी एक-दूसरे को जीवित रखते हैं।
- **क्षरण तेज़ होता है।** एक बार एक चक्र मौजूद हो, इसके अंदर एक और किनारा जोड़ने में कुछ खर्च नहीं होता, इसलिए चक्र तब तक बढ़ते हैं जब तक सिस्टम के बड़े हिस्से एक उलझन न हों, एक [बिग बॉल ऑफ़ मड](../बिग-बॉल-ऑफ़-मड/) की ओर एक पथ।

## उदाहरण

दो modules के साथ एक invoicing सर्विस। `customers.ts` को एक ग्राहक का बकाया balance चाहिए, जिसे यह खुले invoices से गणना करता है। `invoices.ts` को due dates गणना करने के लिए ग्राहक भुगतान शर्तें चाहिए और walk-in बिक्री के लिए एक डिफ़ॉल्ट invoice परिभाषित करता है।

```typescript
// customers.ts
import { Invoice, openInvoicesFor } from "./invoices.js";

export class Customer {
  constructor(readonly id: string, readonly name: string, readonly paymentTermsDays: number, readonly creditLimitCents: number) {}

  outstandingCents(all: readonly Invoice[]): number {
    return openInvoicesFor(this.id, all).reduce((sum, inv) => sum + inv.amountCents, 0);
  }

  canBuy(amountCents: number, all: readonly Invoice[]): boolean {
    return this.outstandingCents(all) + amountCents <= this.creditLimitCents;
  }
}

export const WALK_IN = new Customer("walk-in", "Walk-in customer", 0, 0);
```

```typescript
// invoices.ts
import { Customer, WALK_IN } from "./customers.js";

export class Invoice {
  constructor(readonly id: string, readonly customer: Customer, readonly amountCents: number, readonly issuedOn: Date, public paid = false) {}

  get dueOn(): Date {
    const due = new Date(this.issuedOn);
    due.setUTCDate(due.getUTCDate() + this.customer.paymentTermsDays);
    return due;
  }
}

export function openInvoicesFor(customerId: string, all: readonly Invoice[]): Invoice[] {
  return all.filter((inv) => inv.customer.id === customerId && !inv.paid);
}

// Evaluated at module load.
export const CASH_SALE_TEMPLATE = new Invoice("template", WALK_IN, 0, new Date(0), true);
```

```typescript
// main.ts
import { Customer } from "./customers.js"; // customers.ts imports invoices.ts, which evaluates first
// ReferenceError: Cannot access 'WALK_IN' before initialization
```

मूल्यांकन का क्रम सब कुछ तय करता है। अगर application पहले `invoices.ts` import करता है, `invoices.ts` `customers.ts` के समाप्त होने की प्रतीक्षा करता है, `WALK_IN` मौजूद है, और सब ठीक है। अगर यह पहले `customers.ts` import करता है, loader `customers.ts` के चलने से पहले `invoices.ts` शुरू करता है, `WALK_IN` अभी भी अपने temporal dead zone में है, और application startup पर crash होता है। `main.ts` में import क्रम में एक हानिरहित-दिखने वाला बदलाव, या एक नया परीक्षण जो सीधे `customers.ts` import करता है, दोनों के बीच पलटता है। bundlers और CommonJS उसी वर्ग का bug दिखाते हैं, कभी-कभी एक त्रुटि के बजाय एक मौन `undefined` के रूप में। crash से परे, डिज़ाइन समस्या बनी रहती है: आप invoices load किए बिना credit जाँचों का परीक्षण नहीं कर सकते, या ग्राहकों को load किए बिना invoice due dates का।

## रीफ़ैक्टर किया गया समाधान

यह तय करके हर चक्र तोड़ें कि निर्भरता किस ओर इशारा करनी चाहिए और उन किनारों को उलटें या हटाएँ जो दूसरी ओर इशारा करते हैं। तीन मानक चालें हैं:

1. **एक interface के साथ एक किनारा उलटें।** जो module अधिक स्थिर होना चाहिए वह उस interface की घोषणा करता है जिसकी इसे ज़रूरत है; दूसरा module इसे लागू करता है। यह [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/) है, और interface की नियुक्ति [सेपरेटेड इंटरफ़ेस](../सेपरेटेड-इंटरफ़ेस/) है।
2. **साझा भाग निकालें।** अगर दोनों modules को एक ही अवधारणा चाहिए, तो इसे एक तीसरे module में ले जाएँ जिस पर दोनों निर्भर हैं।
3. **एक call-back किनारे को events से बदलें।** अगर निम्न-स्तरीय module को केवल उच्च वाले को सूचित करना है, तो एक event प्रकाशित करें और उच्च module को subscribe करने दें, जैसे [ऑब्ज़र्वर](../ऑब्ज़र्वर/) में।

यहाँ, `customers` अधिक स्थिर अवधारणा है। इसे नहीं जानना चाहिए कि एक invoice क्या है; इसे केवल “यह ग्राहक कितना बकाया है?” चाहिए।

```typescript
// customers.ts: depends on nothing in this service.
export interface BalanceSource {
  outstandingCents(customerId: string): number;
}

export class Customer {
  constructor(readonly id: string, readonly name: string, readonly paymentTermsDays: number, readonly creditLimitCents: number) {}

  canBuy(amountCents: number, balances: BalanceSource): boolean {
    return balances.outstandingCents(this.id) + amountCents <= this.creditLimitCents;
  }
}

export const WALK_IN = new Customer("walk-in", "Walk-in customer", 0, 0);
```

```typescript
// invoices.ts: depends on customers, never the reverse.
import { type BalanceSource, Customer, WALK_IN } from "./customers.js";

export class Invoice {
  constructor(readonly id: string, readonly customer: Customer, readonly amountCents: number, readonly issuedOn: Date, public paid = false) {}

  get dueOn(): Date {
    const due = new Date(this.issuedOn);
    due.setUTCDate(due.getUTCDate() + this.customer.paymentTermsDays);
    return due;
  }
}

export class InvoiceLedger implements BalanceSource {
  constructor(private readonly invoices: readonly Invoice[]) {}
  outstandingCents(customerId: string): number {
    return this.invoices
      .filter((inv) => inv.customer.id === customerId && !inv.paid)
      .reduce((sum, inv) => sum + inv.amountCents, 0);
  }
}

export const CASH_SALE_TEMPLATE = new Invoice("template", WALK_IN, 0, new Date(0), true);
```

```typescript
// main.ts: the composition root wires the two together.
import { Customer } from "./customers.js";
import { Invoice, InvoiceLedger } from "./invoices.js";

const acme = new Customer("c-17", "Acme Bakery", 30, 500_000);
const ledger = new InvoiceLedger([
  new Invoice("inv-1", acme, 320_000, new Date("2026-11-02")),
  new Invoice("inv-2", acme, 90_000, new Date("2026-11-20"), true),
]);
console.log(acme.canBuy(150_000, ledger)); // true: 320,000 + 150,000 <= 500,000
console.log(acme.canBuy(200_000, ledger)); // false
```

graph अब `main` से `invoices` से `customers` है, बिना किसी वापसी पथ के। import क्रम अब मायने नहीं रखता। `Customer` का एक-पंक्ति नक़ली `BalanceSource` के साथ परीक्षण हो सकता है। अगर एक भविष्य के reporting module को ग्राहक balances चाहिए, तो यह `BalanceSource` पर निर्भर है, invoices पर नहीं।

इसे tooling के साथ ऐसा रखें। ESLint में `import/no-cycle` जोड़ें, या CI (continuous integration) में `madge --circular src` या dependency-cruiser चलाएँ ताकि एक नया चक्र build विफल करे। एक monorepo में, packages के बीच अनुमत निर्भरता दिशाएँ घोषित करें (कई monorepo उपकरण module सीमा नियमों का समर्थन करते हैं) ताकि graph स्तरित रहे। कई चक्रों वाले एक मौजूदा codebase के लिए, वर्तमान चक्रों को एक आधार रेखा के रूप में दर्ज करें, केवल नए पर विफल हों, और पुराने को हटाएँ जैसे-जैसे आप उन्हें छूते हैं। चक्र खोजना एक graph समस्या है: चक्र module graph के [strongly connected components](https://en.wikipedia.org/wiki/Strongly_connected_component) हैं, जिन्हें Tarjan का algorithm रैखिक समय में खोजता है।

## कब उपयोग करें

चक्र कुछ संकीर्ण जगहों पर स्वीकार्य हैं:

- **एक अकेले सुसंगत मॉड्यूल के अंदर।** एक ही फ़ाइल या छोटे पैकेज में क्लासें जो एक दो-तरफ़ा डोमेन संबंध मॉडल करती हैं (एक ट्री नोड और इसके बच्चे, एक ऑर्डर और इसकी पंक्तियाँ) एक-दूसरे का संदर्भ दे सकती हैं। एसाइक्लिक डिपेंडेंसीज़ सिद्धांत मॉड्यूलों और पैकेजों के बीच ग्राफ़ के बारे में है, हर क्लास के बारे में नहीं।
- **परस्पर पुनरावर्ती फ़ंक्शन।** पार्सरों और इंटरप्रेटरों में अक्सर `parseExpression` `parseTerm` को कॉल करता है जो `parseExpression` को कॉल करता है। उन्हें एक मॉड्यूल में रखें।
- **केवल-टाइप इम्पोर्ट।** `import type` किनारे कंपाइल समय पर मिटा दिए जाते हैं और आरंभीकरण बग पैदा नहीं कर सकते। वे अभी भी मॉड्यूलों को वैचारिक रूप से जोड़ते हैं, इसलिए उन्हें एक छोटी समस्या मानें, एक मुफ़्त पास नहीं।
- **उत्पन्न कोड** जैसे दो-तरफ़ा संबंधों वाले एक स्कीमा से उत्पन्न ओआरएम (ऑब्जेक्ट-रिलेशनल मैपिंग) एंटिटी, जब तक कोई हाथ से लिखा कोड चक्र में भाग नहीं लेता।

## कब उपयोग न करें

- **packages, libraries, या deploy योग्य इकाइयों के बीच।** यहाँ चक्र स्वतंत्र versioning और release को रोकते हैं, जो उन्हें अलग करने का उद्देश्य विफल करता है।
- **architectural परतों के पार।** अगर domain परत web परत से import करती है, तो [लेयर्ड आर्किटेक्चर](../लेयर्ड-आर्किटेक्चर/) चुपचाप ढह गया है।
- **जब चक्र में कोई module load समय पर कोड चलाता है।** top-level constants, registrations, और decorators आरंभीकरण क्रम को मायने रखने वाला बनाते हैं, और चक्र इसे अप्रत्याशित बनाते हैं।
- **जब चक्र एक साझा `utils` या `common` module से गुज़रता है।** वे modules leaves होने चाहिए जो आपके domain में किसी चीज़ पर निर्भर नहीं।
- **जब टीमें चक्र के अलग सदस्यों की स्वामी हैं।** तब हर बदलाव को टीमों में समन्वय चाहिए, जो वह लागत है जिसे modularity हटाने वाली थी।

## संबंधित पैटर्न

- [अचक्रीय निर्भरता सिद्धांत](../अचक्रीय-निर्भरता-सिद्धांत/): वह सिद्धांत जिसका यह anti-pattern उल्लंघन करता है; घटकों के graph में कोई चक्र नहीं होना चाहिए।
- [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/): एक चक्र के एक किनारे को उलटने की मुख्य तकनीक।
- [सेपरेटेड इंटरफ़ेस](../सेपरेटेड-इंटरफ़ेस/): एक interface को client के module में और implementation को कहीं और रखता है, जो यह है कि उलटाव भौतिक रूप से कैसे व्यवस्थित होता है।
- [ऑब्ज़र्वर](../ऑब्ज़र्वर/): एक call-back निर्भरता को एक subscription से बदलता है, विपरीत किनारा हटाते हुए।
- [स्थिर निर्भरता सिद्धांत](../स्थिर-निर्भरता-सिद्धांत/): बताता है कि शेष किनारे को किस दिशा में इशारा करना चाहिए, अधिक स्थिर module की ओर।
- [लेयर्ड आर्किटेक्चर](../लेयर्ड-आर्किटेक्चर/): एक संरचना जो ऊपर की निर्भरताओं को वर्जित करती है, और इसलिए निर्माण से अधिकांश चक्रों को वर्जित करती है।
- [बिग बॉल ऑफ़ मड](../बिग-बॉल-ऑफ़-मड/): जहाँ अनियंत्रित चक्र ले जाते हैं, जैसे-जैसे सिस्टम का अधिक हिस्सा एक उलझन में ढहता है।
- [डिपेंडेंसी हेल](../डिपेंडेंसी-हेल/): एक अलग निर्भरता समस्या, चक्रों के बजाय बाहरी packages के असंगत versions के बारे में।

## संदर्भ और आगे पढ़ने के लिए

- John Lakos, *Large-Scale C++ Software Design*, Addison-Wesley, 1996। levelization और चक्रीय भौतिक निर्भरताओं की लागतें। <https://www.informit.com/store/large-scale-c-plus-plus-software-design-9780201633627>
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002। Acyclic Dependencies Principle और चक्र तोड़ने की तकनीकें।
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017। घटक सिद्धांत, acyclic dependencies सहित।
- Hayden Melton और Ewan Tempero, “An empirical study of cycles among classes in Java”, *Empirical Software Engineering* 12(4), 2007। वास्तविक Java codebases में चक्रों को व्यापक पाता है। <https://doi.org/10.1007/s10664-006-9033-1>
- Robert Tarjan, “Depth-First Search and Linear Graph Algorithms”, *SIAM Journal on Computing*, 1972। strongly connected components खोजने का क्लासिक algorithm।
- Node.js दस्तावेज़ीकरण, “Modules: CommonJS modules”, चक्रों पर खंड सहित। <https://nodejs.org/api/modules.html>
- eslint-plugin-import, “import/no-cycle” नियम दस्तावेज़ीकरण। <https://github.com/import-js/eslint-plugin-import/blob/main/docs/rules/no-cycle.md>
- Madge, module graphs की कल्पना करने और circular dependencies खोजने का एक उपकरण। <https://github.com/pahen/madge>
- Wikipedia, “Circular dependency”। <https://en.wikipedia.org/wiki/Circular_dependency>
- Wikipedia, “Acyclic dependencies principle”। <https://en.wikipedia.org/wiki/Acyclic_dependencies_principle>
