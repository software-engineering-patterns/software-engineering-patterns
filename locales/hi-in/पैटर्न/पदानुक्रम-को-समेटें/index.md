---
title: पदानुक्रम को समेटें
slug: पदानुक्रम-को-समेटें
category: refactorings
kind: refactoring
summary: एक subclass को उसकी superclass में, या superclass को subclass में, मिलाएँ जब दोनों इतने समान हो गए हों कि उन्हें अलग रखना केवल अप्रत्यक्षता जोड़ता है।
aliases:
  - हायरार्की समेटें
  - Collapse Hierarchy
tags:
  - refactoring
  - inheritance
  - simplification
related:
  - सबक्लास-हटाएँ
  - सुपरक्लास-निकालें
  - क्लास-इनलाइन-करें
  - मेथड-ऊपर-ले-जाएँ
  - मेथड-नीचे-ले-जाएँ
  - आलसी-एलिमेंट
  - अनुमानित-सामान्यता
  - यो-यो-समस्या
---
# पदानुक्रम को समेटें

## सारांश

Collapse Hierarchy एक parent class और एक child class को एक अकेली class में मिलाता है जब वे अब दो के योग्य होने के लिए पर्याप्त भिन्न नहीं हैं। आप रखने के लिए एक चुनते हैं, Pull Up या Push Down refactorings के साथ दूसरे से हर field और method को उसमें ले जाते हैं, सभी संदर्भों को बचे हुए की ओर इंगित करते हैं, और ख़ाली class हटाते हैं। यह Martin Fowler की *Refactoring*, दूसरा संस्करण, के अध्याय 12 में दिखता है, और एक [inheritance](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) hierarchy में एक [आलसी एलिमेंट](../आलसी-एलिमेंट/) या [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) को चुकाने के तरीकों में से एक है।

## प्रेरणा

hierarchies भटकते हैं। एक superclass इसलिए निकाली गई क्योंकि दो subclasses की योजना थी; एक हटा दी गई। एक subclass ने कभी पाँच methods override किए; उनमें से चार व्यवहार ऊपर खींचे गए जब वे सार्वभौमिक निकले। एक framework को एक base class की आवश्यकता थी; framework हटा दिया गया और base class रह गई। हर मामले में आप दो classes के साथ समाप्त होते हैं जहाँ एक काम करती, और हर पाठक विभाजन की कीमत चुकाता है:

- एक object को समझने के लिए, उन्हें दो files पढ़नी होती हैं और पता लगाना होता है कि कौन से methods कहाँ से आते हैं।
- वे सोचते हैं कि क्या अन्य subclasses मौजूद हैं, या अपेक्षित हैं, और पता लगाने के लिए खोजते हैं।
- वे `extends` देखते हैं और एक design इरादा (“इसके कई प्रकार हैं”) मानते हैं जो अब सच नहीं है।
- परीक्षण दोनों स्तरों के लिए लिखे जाते हैं, या किसी के लिए नहीं क्योंकि कोई सुनिश्चित नहीं है कि व्यवहार का स्वामी कौन है।

जब एक class और उसका parent अब भिन्न नहीं हैं, तो Fowler की सलाह सरल है: उन्हें मिलाएँ। परीक्षण “क्या यह hierarchy पूर्ण है?” नहीं बल्कि “क्या अलगाव अभी भी पाठक को कुछ सच बताता है?” है।

**Collapse Hierarchy बनाम Remove Subclass।** दोनों को भ्रमित करना आसान है, और चुनाव मायने रखता है। [सबक्लास हटाएँ](../सबक्लास-हटाएँ/) तब लागू होता है जब कई subclasses हैं जिनका शेष अंतर data है: आप subclasses को एक field से बदलते हैं ताकि अंतर एक मान के रूप में बचे। Collapse Hierarchy तब लागू होता है जब अंतर स्वयं गायब हो गया है: एक field में दर्ज करने के लिए कुछ नहीं है, इसलिए आप बस मिलाते हैं। अगर आप एक ऐसे field के साथ समाप्त होंगे जिसका केवल एक संभावित मान है, तो आप Collapse Hierarchy चाहते थे।

**Collapse Hierarchy बनाम Inline Class।** [क्लास इनलाइन करें](../क्लास-इनलाइन-करें/) composition के लिए वही विचार है: एक delegate object जो बहुत कम करता है उसके स्वामी में वापस मोड़ा जाता है। Collapse Hierarchy inheritance संस्करण है।

## प्रक्रिया

ये कदम Fowler के दूसरे संस्करण का पालन करते हैं। हर कदम के बाद परीक्षण करें।

1. **चुनें कि कौन सी class हटानी है।** आमतौर पर बचा हुआ वह है जिसका नाम मिली हुई class का बेहतर वर्णन करता है, जो अक्सर वह है जिसका callers पहले से उपयोग करते हैं। अगर बाहरी कोड subclass को instantiate करता है, तो subclass नाम रखना और parent को हटाना कम विघटनकारी हो सकता है; अगर कोड कई स्थानों पर parent को एक type के रूप में संदर्भित करता है, तो parent रखें।
2. **सब कुछ बचे हुए में ले जाएँ।** [फ़ील्ड ऊपर ले जाएँ](../फ़ील्ड-ऊपर-ले-जाएँ/) और [मेथड ऊपर ले जाएँ](../मेथड-ऊपर-ले-जाएँ/) का उपयोग करें अगर subclass जा रही है, या [फ़ील्ड नीचे ले जाएँ](../फ़ील्ड-नीचे-ले-जाएँ/) और [मेथड नीचे ले जाएँ](../मेथड-नीचे-ले-जाएँ/) अगर superclass जा रही है। जहाँ एक subclass method एक parent method को override करता है, subclass संस्करण आमतौर पर जीतता है; सुनिश्चित करें कि कुछ भी अभी भी पुराने parent व्यवहार पर निर्भर नहीं है।
3. **हटाई जा रही class के सभी संदर्भों को समायोजित करें** ताकि वे बचे हुए का उपयोग करें: type annotations, `new` expressions, `instanceof` जाँचें, imports, dependency injection registrations, और class नाम द्वारा keyed serialization या mapping configuration।
4. **ख़ाली class हटाएँ।**
5. **परीक्षण करें।**

अगर अन्य subclasses अभी भी उस class को extend करती हैं जिसे आप हटा रहे हैं, तो रुकें। आपके पास समेटने के लिए एक दो-class hierarchy नहीं है; आपके पास कई बच्चों वाला एक parent है, और सही चाल शायद [सबक्लास हटाएँ](../सबक्लास-हटाएँ/) या कुछ भी नहीं है।

## उदाहरण

एक subscription सर्विस एक सामान्य base class के साथ शुरू हुई क्योंकि टीम को कई billing models की उम्मीद थी। केवल मासिक billing ही कभी ship हुई।

```typescript
// subscription.ts
export abstract class Subscription {
  protected status: "active" | "paused" | "canceled" = "active";

  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly planCode: string,
    protected nextRenewal: Date,
  ) {}

  get isActive(): boolean {
    return this.status === "active";
  }

  pause(): void {
    if (this.status !== "active") throw new Error(`Cannot pause a ${this.status} subscription`);
    this.status = "paused";
  }

  cancel(): void {
    this.status = "canceled";
  }

  abstract renew(today: Date): void;
  abstract priceCents(): number;
}

// monthly-subscription.ts
import { Subscription } from "./subscription.js";

export class MonthlySubscription extends Subscription {
  constructor(
    id: string,
    customerId: string,
    planCode: string,
    nextRenewal: Date,
    private readonly monthlyPriceCents: number,
  ) {
    super(id, customerId, planCode, nextRenewal);
  }

  renew(today: Date): void {
    if (!this.isActive || today < this.nextRenewal) return;
    const next = new Date(this.nextRenewal);
    next.setUTCMonth(next.getUTCMonth() + 1);
    this.nextRenewal = next;
  }

  priceCents(): number {
    return this.monthlyPriceCents;
  }
}

// checkout.ts
const sub = new MonthlySubscription("SUB-311", "CUST-88", "pro", new Date("2026-06-01"), 1_900);
```

एक subclass है, और business ने तब से तय किया है कि वार्षिक plans invoicing system के ज़रिए एक बार में बारह billed मासिक plans होंगे, एक नया subscription type नहीं। abstract base class अब पाठकों को एक ऐसी कहानी बताती है जो सच नहीं है।

**चरण 1: बचे हुए को चुनें।** callers `MonthlySubscription` बनाते हैं, लेकिन पूरे code base में type annotations `Subscription` कहते हैं, और “subscription” वह है जिसे business इसे कहता है। `Subscription` रखें; `MonthlySubscription` हटाएँ।

**चरण 2: सब कुछ ऊपर धकेलें।** constructor parameter, field, और दोनों concrete methods parent में जाते हैं। `abstract` घोषणाएँ गायब हो जाती हैं क्योंकि bodies अब वहाँ हैं, और class अब abstract नहीं है।

```typescript
// subscription.ts
export class Subscription {
  private status: "active" | "paused" | "canceled" = "active";

  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly planCode: string,
    private nextRenewal: Date,
    private readonly monthlyPriceCents: number,
  ) {}

  get isActive(): boolean {
    return this.status === "active";
  }

  get renewsOn(): Date {
    return new Date(this.nextRenewal);
  }

  pause(): void {
    if (this.status !== "active") throw new Error(`Cannot pause a ${this.status} subscription`);
    this.status = "paused";
  }

  cancel(): void {
    this.status = "canceled";
  }

  renew(today: Date): void {
    if (!this.isActive || today < this.nextRenewal) return;
    const next = new Date(this.nextRenewal);
    next.setUTCMonth(next.getUTCMonth() + 1);
    this.nextRenewal = next;
  }

  priceCents(): number {
    return this.monthlyPriceCents;
  }
}
```

उन छोटी सफ़ाइयों पर ध्यान दें जो निकलती हैं। `protected` `private` बन जाता है, क्योंकि साझा करने के लिए कोई subclasses नहीं बचीं। एक `renewsOn` getter जोड़ा गया क्योंकि एक परीक्षण पहले तिथि जाँचने के लिए subclass में पहुँचता था; मिली हुई class इसे ईमानदारी से उजागर कर सकती है।

**चरण 3 से 5: संदर्भों को update करें और file हटाएँ।**

```typescript
// checkout.ts
import { Subscription } from "./subscription.js";

const sub = new Subscription("SUB-311", "CUST-88", "pro", new Date("2026-06-01"), 1_900);
sub.renew(new Date("2026-06-01"));
console.log(sub.renewsOn.toISOString().slice(0, 10)); // 2026-07-01
console.log(sub.priceCents()); // 1900
```

`MonthlySubscription` के लिए एक project-व्यापी खोज अब कुछ नहीं लौटानी चाहिए, configuration files, database mapping metadata, और class नामों को दर्ज करने वाले logging या analytics कोड सहित। TypeScript compiler कोड संदर्भ खोजता है; यह एक JSON mapping में एक string `"MonthlySubscription"` नहीं खोजता।

अगर बाद में एक दूसरा billing model आता है, तो यह ठीक है। आप [सुपरक्लास निकालें](../सुपरक्लास-निकालें/) फिर से चला सकते हैं, इस बार एक कल्पित के बजाय सामान्यीकरण के लिए दो वास्तविक उदाहरणों के साथ। ठोस दोहराव से निकाले गए hierarchies पहले से design किए गए hierarchies से बेहतर होते हैं।

## कब उपयोग करें

- **जब एक सुपरक्लास के पास ठीक एक सबक्लास है और और की कोई योजना नहीं है।** एब्स्ट्रैक्शन कुछ भी एब्स्ट्रैक्ट नहीं कर रहा है।
- **जब एक सबक्लास कुछ नहीं, या लगभग कुछ नहीं जोड़ती।** समय के साथ इसके ओवरराइड ऊपर खींचे गए या हटाए गए, और जो बचा है वह एक नाम है।
- **जब एक फ़्रेमवर्क या लाइब्रेरी जिसे बेस क्लास की आवश्यकता थी हटा दी गई है।** बेस क्लास उस निर्भरता का एक जीवाश्म है।
- **जब पाठक दो स्तरों के बीच खोते रहते हैं।** अगर लोग नियमित रूप से चाइल्ड को समझने के लिए पैरेंट खोलते हैं और इसके विपरीत, तो एक क्लास को दिमाग़ में रखना आसान है।
- **जब अन्य रीफ़ैक्टरिंग एक स्तर को ख़ाली छोड़ देती हैं।** मेथड ऊपर ले जाएँ और मेथड नीचे ले जाएँ अक्सर एक क्लास को खोखला छोड़ देते हैं; संदर्भ ताज़ा रहते हुए इसे समेटें।

## कब उपयोग न करें

- **जब अन्य subclasses मौजूद हैं।** एक parent को कई बच्चों में से एक में समेटना दूसरों को तोड़ता है। [सबक्लास हटाएँ](../सबक्लास-हटाएँ/) पर विचार करें या hierarchy को अकेला छोड़ दें।
- **जब शेष अंतर वास्तविक data है।** अगर subclass का अभी भी अर्थ “यह express प्रकार है” है, तो समेटना वह जानकारी खो देता है। [सबक्लास हटाएँ](../सबक्लास-हटाएँ/) का उपयोग करें, जो अंतर को एक field के रूप में रखता है।
- **जब superclass एक प्रकाशित विस्तार बिंदु है।** अगर एक library उपयोगकर्ताओं के extend करने के लिए एक abstract class उजागर करती है, तो आपके कोड की एक subclass होने का मतलब यह नहीं कि दुनिया की एक है। इसे हटाना उपभोक्ताओं को तोड़ता है।
- **जब base class परीक्षण या mocking के लिए मौजूद है।** कुछ code bases test doubles के लिए एक interface के रूप में एक abstract class का उपयोग करते हैं। TypeScript में, उस भूमिका के लिए एक `interface` पसंद करें, फिर concrete classes को समेटें।
- **जब एक दूसरी subclass वास्तव में आसन्न है।** अगर दूसरा प्रकार अगले sprint के लिए निर्धारित है, “किसी दिन” नहीं, तो अभी समेटना केवल अगले सप्ताह फिर से निकालने के लिए मंथन है।

## उलटी रीफ़ैक्टरिंग

Fowler की catalog में कोई अकेला उलटा नहीं है। [सुपरक्लास निकालें](../सुपरक्लास-निकालें/) मौजूदा classes से एक parent फिर से बनाता है, और Push Down refactorings या [टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/) एक subclass फिर से बनाते हैं जब प्रकार-विशिष्ट व्यवहार लौटता है।

## संबंधित पैटर्न

- [सबक्लास हटाएँ](../सबक्लास-हटाएँ/): उपयोग करें जब subclasses अभी भी भिन्न हैं, लेकिन केवल data में; Collapse Hierarchy तब के लिए है जब वे अब बिल्कुल भिन्न नहीं हैं।
- [सुपरक्लास निकालें](../सुपरक्लास-निकालें/): वह चाल जिसने अक्सर hierarchy बनाया, और वह जिसके लिए हाथ बढ़ाना है अगर इसकी फिर से ज़रूरत हो।
- [क्लास इनलाइन करें](../क्लास-इनलाइन-करें/): composition समरूप, एक बहुत-छोटे delegate को उसके स्वामी में वापस मोड़ना।
- [मेथड ऊपर ले जाएँ](../मेथड-ऊपर-ले-जाएँ/) और [मेथड नीचे ले जाएँ](../मेथड-नीचे-ले-जाएँ/): वे व्यक्तिगत चालें जो एक class को दूसरी में ख़ाली करती हैं।
- [आलसी एलिमेंट](../आलसी-एलिमेंट/): एक ऐसी class की smell जो अब अपनी कीमत नहीं चुकाती।
- [अनुमानित सामान्यता](../अनुमानित-सामान्यता/): उन प्रकारों के लिए बनाई गई base classes के पीछे की smell जो कभी नहीं आए।
- [यो-यो समस्या](../यो-यो-समस्या/): गहरे या अनावश्यक hierarchies की पढ़ने की लागत जिसे समेटना कम करता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 12, “Dealing with Inheritance”, में Collapse Hierarchy शामिल है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Collapse Hierarchy”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/collapseHierarchy.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999।
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। उन patterns और abstractions से दूर refactoring के लिए तर्क देता है जिनकी अब ज़रूरत नहीं है।
- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999। सरलता पर और कल्पित भविष्य के लिए निर्माण न करने पर इसका ज़ोर अप्रयुक्त abstraction को हटाने को प्रेरित करता है।
- TypeScript Handbook, “Classes”, `abstract`, `protected`, और `private` members के लिए। <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia, “Yo-yo problem”। <https://en.wikipedia.org/wiki/Yo-yo_problem>
- Wikipedia, “Inheritance (object-oriented programming)”। <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
