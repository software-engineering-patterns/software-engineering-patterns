---
title: फ़ंक्शन स्थानांतरित करें
slug: फ़ंक्शन-स्थानांतरित-करें
category: refactorings
kind: refactoring
summary: एक function को उस module या class से जहाँ यह रहता है उसमें ले जाएँ जिसके data और सहयोगियों का यह सबसे अधिक उपयोग करता है, ताकि संबंधित कोड एक साथ बैठे।
aliases:
  - फ़ंक्शन ले जाएँ
  - मेथड ले जाएँ
  - Move Function
  - Move Method
tags:
  - refactoring
  - modularity
  - cohesion
  - coupling
related:
  - फ़ील्ड-स्थानांतरित-करें
  - फ़ीचर-एनवी
  - फ़ंक्शन-निकालें
  - फ़ंक्शन-इनलाइन-करें
  - फ़ंक्शन-डिक्लेरेशन-बदलें
  - इन्फ़ॉर्मेशन-एक्सपर्ट
  - शॉटगन-सर्जरी
  - मेथड-ऊपर-ले-जाएँ
---
# फ़ंक्शन स्थानांतरित करें

## सारांश

Move Function एक function को उसके वर्तमान घर (एक class, एक module, या एक घेरने वाला function) से एक बेहतर में स्थानांतरित करता है: आमतौर पर वह स्थान जिसका data यह सबसे अधिक पढ़ता है और जिसकी अवधारणाओं के बारे में यह बात करता है। callers को नए स्थान पर पुनर्निर्देशित किया जाता है, अक्सर पुराने स्थान में एक अल्पकालिक प्रत्यायोजित function के ज़रिए। Martin Fowler की *Refactoring* के पहले संस्करण में इसे Move Method कहा गया था; दूसरे संस्करण ने नाम को चौड़ा किया क्योंकि वही चाल modules में शीर्ष-स्तरीय functions और nested functions पर लागू होती है, केवल methods पर नहीं।

## अन्य नाम

Move Method।

## प्रेरणा

अच्छे modular design का हृदय यह है कि जो चीज़ें एक साथ बदलती हैं वे एक साथ रहती हैं। Fowler इसे संदर्भों के शब्दों में रखते हैं: एक function एक संदर्भ (एक class, एक module, एक scope) में बैठता है, और उस संदर्भ के बारे में सबसे महत्वपूर्ण बात यह है कि यह function को बिना प्रयास के कौन से अन्य elements देखने देता है। जब एक function अपने data के लिए लगातार किसी अन्य संदर्भ में पहुँचता है, तो यह ग़लत घर में है। इसे ले जाना दोनों स्थानों का [cohesion](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) बढ़ाता है और उनके बीच [coupling](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) घटाता है।

विशिष्ट संकेत:

- **[फ़ीचर एनवी](../फ़ीचर-एनवी/)।** एक class में एक function ज़्यादातर किसी अन्य के fields पढ़ता है। सामान्य इलाज function (या [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) के बाद इसके ईर्ष्यालु भाग) को उस data पर ले जाना है जिससे यह ईर्ष्या करता है।
- **वही function कहीं नए स्थान पर चाहिए।** एक गणना एक service class के अंदर रहती है, और अब एक दूसरे feature को उस service के बिना इसकी ज़रूरत है। इसे कॉपी करना [डुप्लिकेट कोड](../डुप्लिकेट-कोड/) बनाएगा; इसे साझा अवधारणा पर ले जाना इसे दोनों के लिए उपलब्ध बनाता है।
- **[शॉटगन सर्जरी](../शॉटगन-सर्जरी/)।** एक business बदलाव कई स्थानों पर संपादनों के लिए मजबूर करता है। संबंधित functions को एक साथ ले जाना उस प्रकार के अगले बदलाव को एक अकेले संपादन में बदल देता है।
- **एक nested helper अपने parent से बड़ा हो गया।** किसी अन्य function के अंदर परिभाषित एक function का अब अपने आप मूल्य है। इसे module के शीर्ष स्तर पर ले जाना आपको इसका परीक्षण और पुन: उपयोग करने देता है।
- **domain की आपकी समझ सुधरी।** पहली स्थापना एक अनुमान थी। एक बार जब आप जानते हैं कि कौन सी अवधारणाएँ वास्तव में किन नियमों की स्वामी हैं, तो आप मेल खाने के लिए functions ले जाते हैं। यह Craig Larman के GRASP से [इन्फ़ॉर्मेशन एक्सपर्ट](../इन्फ़ॉर्मेशन-एक्सपर्ट/) सिद्धांत है: एक ज़िम्मेदारी उस element को सौंपें जिसके पास इसे पूरा करने के लिए आवश्यक जानकारी है।

Move Function अक्सर एक दो-चरण चाल का दूसरा आधा है। आप एक टुकड़े को अपने function में निकालते हैं, नोटिस करते हैं कि यह केवल किसी अन्य object के बारे में बात करता है, और फिर इसे वहाँ ले जाते हैं। इसे अक्सर [फ़ील्ड स्थानांतरित करें](../फ़ील्ड-स्थानांतरित-करें/) के साथ भी जोड़ा जाता है: data और उस data का उपयोग करने वाले functions को ले जाना आमतौर पर एक साथ जाता है, और पहले किसे ले जाना है इस प्रश्न का उत्तर इस बात से मिलता है कि कौन सी चाल अगली को आसान बनाती है।

यह तय करना कि एक function कहाँ होना चाहिए अक्सर इसे ले जाने से कठिन है। Fowler यह देखने का सुझाव देते हैं कि function क्या call करता है, इसे क्या call करता है, और यह किस data का उपयोग करता है। अगर उत्तर अभी भी अस्पष्ट है, तो यह शायद बहुत मायने नहीं रखता, और आप इसे जहाँ है वहीं छोड़ सकते हैं जब तक एक बाद का बदलाव सही घर को स्पष्ट न कर दे। क्योंकि अच्छा tooling चालों को सस्ता बनाता है, एक शुरुआती ग़लत विकल्प की लागत कम है, बशर्ते आप चीज़ों को फिर से ले जाने के इच्छुक हों।

## प्रक्रिया

1. **जाँचें कि function अपने वर्तमान संदर्भ में क्या उपयोग करता है।** हर field, भाई-बहन function, और import सूचीबद्ध करें जिस पर यह निर्भर करता है। अगर उनमें से कुछ helpers को भी जाना चाहिए, तो पहले उन्हें ले जाने पर विचार करें, उनसे शुरू करते हुए जिनकी अपनी सबसे कम निर्भरताएँ हैं। जब कई functions एक साथ होते हैं, तो आप उन्हें एक समूह के रूप में भी ले जा सकते हैं।
2. **polymorphism की जाँच करें।** अगर function एक method है जो एक superclass method को override करता है या subclasses में override होता है, तो हर variant को जाना चाहिए, या चाल को dispatch संरक्षित करनी चाहिए। यह वह मामला है जहाँ एक सरल चाल सरल नहीं है।
3. **function को लक्ष्य संदर्भ में कॉपी करें।** इसे फ़िट करने के लिए समायोजित करें: source के fields के संदर्भ parameters बन जाते हैं, या source object के स्वयं के संदर्भ एक parameter बन जाते हैं। लक्ष्य के data के संदर्भ सादे `this` पहुँच बन जाते हैं। अगर नया घर एक बेहतर नाम सुझाता है तो इसका नाम बदलें।
4. **static विश्लेषण करें।** TypeScript में, `strict` चालू के साथ compiler चलाएँ। ले जाया गया function अभी भी अपने पुराने घर में जिस चीज़ तक पहुँचता है वह एक type error के रूप में दिखती है।
5. **पता लगाएँ कि source लक्ष्य तक कैसे पहुँचता है।** आमतौर पर source के पास पहले से एक संदर्भ है (एक field, एक parameter, एक argument की एक property)। अगर नहीं, तो आपको एक पास करने या बनाने की ज़रूरत हो सकती है।
6. **source function को एक प्रत्यायोजित function में बदलें।** इसकी body नए स्थान की एक अकेली call बन जाती है। परीक्षण चलाएँ।
7. **source function पर [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/) पर विचार करें।** अगर प्रत्यायोजित function कुछ नहीं जोड़ता, तो इसे inline करें ताकि callers लक्ष्य को सीधे call करें। जब source एक प्रकाशित interface का भाग है जिसे आप एक कदम में नहीं बदल सकते, तो delegate रखें, इसे deprecated चिह्नित करें, और बाद में इसे हटाएँ।

अधिकांश TypeScript-जागरूक editors एक शीर्ष-स्तरीय function को किसी अन्य file में ले जा सकते हैं और imports को स्वचालित रूप से ठीक कर सकते हैं। classes के बीच एक method ले जाना अभी भी ज़्यादातर हाथ से है, इसलिए कदम छोटे रखें और हर एक के बाद परीक्षण चलाएँ।

## उदाहरण

एक online store अपनी order सर्विस में अनुमानित delivery तिथियों की गणना करता है। function वहाँ लिखा गया क्योंकि पहला caller वहीं रहता था।

```typescript
type CarrierCode = "UPS" | "DHL" | "LOCAL";

interface Carrier {
  code: CarrierCode;
  transitDays: number;
  cutoffHourUtc: number;
  deliversOnSaturday: boolean;
}

interface Order {
  id: string;
  paidAt: Date;
  carrier: Carrier;
}

export class OrderService {
  constructor(private readonly holidays: ReadonlySet<string>) {}

  estimateDelivery(order: Order): Date {
    const carrier = order.carrier;
    const date = new Date(order.paidAt);
    if (date.getUTCHours() >= carrier.cutoffHourUtc) {
      date.setUTCDate(date.getUTCDate() + 1);
    }
    let remaining = carrier.transitDays;
    while (remaining > 0) {
      date.setUTCDate(date.getUTCDate() + 1);
      const weekday = date.getUTCDay();
      if (weekday === 0 || this.holidays.has(date.toISOString().slice(0, 10))) continue;
      if (weekday === 6 && !carrier.deliversOnSaturday) continue;
      remaining--;
    }
    return date;
  }

  confirmationMessage(order: Order): string {
    return `Order ${order.id} should arrive by ${this.estimateDelivery(order).toDateString()}`;
  }
}
```

`estimateDelivery` पढ़ें और संदर्भ गिनें: `carrier` पाँच बार दिखता है, `order` केवल `paidAt` और carrier लाने के लिए, और `this` केवल holiday calendar के लिए। function carriers के बारे में है, orders के बारे में नहीं। यह अब मायने रखता है क्योंकि product टीम checkout page पर delivery अनुमान चाहती है, हर उस carrier के लिए जिसे ग्राहक चुन सकता है, किसी भी order के मौजूद होने से पहले। checkout कोड को इस method को call करने के लिए एक नक़ली `Order` बनाना होगा, जो एक मज़बूत संकेत है कि method ग़लत स्थान पर है।

**चरण 1: निर्भरताओं की जाँच करें।** function अपने वर्तमान संदर्भ से तीन चीज़ों का उपयोग करता है: order का `paidAt`, order का `carrier`, और सर्विस का `holidays`। नए घर में, carrier के अपने fields `this` बन जाते हैं, payment समय एक parameter बन जाता है, और holiday calendar भी एक parameter बन जाता है (carrier को एक store-व्यापी calendar का स्वामी नहीं होना चाहिए)।

**चरण 2: लक्ष्य में कॉपी करें।** `Carrier` वर्तमान में एक सादा interface है। इसे एक class में बदलें (या, सादे data को पसंद करने वाले एक codebase में, carrier functions का एक module) और तर्क को कॉपी करें, input का नाम बदलकर यह कहें कि यह वास्तव में क्या है।

```typescript
export class Carrier {
  constructor(
    readonly code: CarrierCode,
    readonly transitDays: number,
    readonly cutoffHourUtc: number,
    readonly deliversOnSaturday: boolean,
  ) {}

  estimateDelivery(readyAt: Date, holidays: ReadonlySet<string>): Date {
    const date = new Date(readyAt);
    if (date.getUTCHours() >= this.cutoffHourUtc) {
      date.setUTCDate(date.getUTCDate() + 1);
    }
    let remaining = this.transitDays;
    while (remaining > 0) {
      date.setUTCDate(date.getUTCDate() + 1);
      if (this.isDeliveryDay(date, holidays)) remaining--;
    }
    return date;
  }

  private isDeliveryDay(date: Date, holidays: ReadonlySet<string>): boolean {
    const weekday = date.getUTCDay();
    if (weekday === 0 || holidays.has(date.toISOString().slice(0, 10))) return false;
    return weekday !== 6 || this.deliversOnSaturday;
  }
}
```

type checker अब हर उस जगह शिकायत करता है जहाँ एक object literal को एक `Carrier` के रूप में उपयोग किया गया था, जो ठीक उन स्थानों की सूची है जो carriers बनाते हैं। constructor को call करने के लिए उन्हें ठीक करें।

**चरण 3: प्रत्यायोजित करें।** पुराना method एक-पंक्ति बन जाता है। परीक्षण चलाएँ; और कुछ नहीं बदला।

```typescript
export class OrderService {
  constructor(private readonly holidays: ReadonlySet<string>) {}

  estimateDelivery(order: Order): Date {
    return order.carrier.estimateDelivery(order.paidAt, this.holidays);
  }

  confirmationMessage(order: Order): string {
    return `Order ${order.id} should arrive by ${this.estimateDelivery(order).toDateString()}`;
  }
}
```

**चरण 4: तय करें कि delegate को inline करना है या नहीं।** अगर `OrderService.estimateDelivery` के कई callers हैं जो orders के संदर्भ में सोचते हैं, तो इसे एक सुविधा के रूप में रखना उचित है। अगर इसका केवल एक है, तो इसे inline करें। किसी भी तरह, नया checkout feature carrier का सीधे उपयोग करता है:

```typescript
const holidays = new Set(["2026-12-25", "2027-01-01"]);
const carriers = [
  new Carrier("UPS", 2, 17, false),
  new Carrier("DHL", 3, 15, true),
  new Carrier("LOCAL", 1, 12, true),
];

const now = new Date();
const quotes = carriers.map((carrier) => ({
  carrier: carrier.code,
  arrivesBy: carrier.estimateDelivery(now, holidays).toISOString().slice(0, 10),
}));
console.table(quotes);
```

cutoffs और शनिवारों के बारे में नियम अब उस data के साथ रहता है जो इसे परिभाषित करता है। जब एक रविवार सेवा वाला एक नया carrier दिखता है, तो बदलाव `Carrier` में जाता है, और order confirmation और checkout page दोनों इसे उठाते हैं। चाल के दौरान `isDeliveryDay` को अलग करना एक छोटा [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) था जिसे नए संदर्भ ने स्वाभाविक बनाया।

## कब उपयोग करें

- **जब एक फ़ंक्शन अपने से अधिक किसी अन्य ऑब्जेक्ट के डेटा का उपयोग करता है।** यह फ़ीचर एनवी है, और फ़ंक्शन को ले जाना प्रत्यक्ष सुधार है।
- **जब एक दूसरे कॉलर को एक फ़ंक्शन की ज़रूरत है लेकिन उस संदर्भ की नहीं जिसमें यह रहता है।** फ़ंक्शन को एक साझा, अधिक मूलभूत स्थान पर ले जाना दोहराव और अजीब निर्भरताओं दोनों से बचाता है।
- **जब एक प्रकार का बदलाव कई मॉड्यूल को छूता रहता है।** संबंधित फ़ंक्शनों को इकट्ठा करें ताकि वह बदलाव एक स्थान पर हो।
- **जब एक नेस्टेड फ़ंक्शन अपने आप उपयोगी हो गया है।** इसे मॉड्यूल स्तर पर ले जाएँ ताकि इसका परीक्षण और पुन: उपयोग किया जा सके।
- **जब आप एक बड़े पुनर्गठन की तैयारी कर रहे हैं।** फ़ंक्शनों को एक नई क्लास में ले जाना अक्सर वह कदम है जो [क्लास निकालें](../क्लास-निकालें/) या [फ़ंक्शन को क्लास में मिलाएँ](../फ़ंक्शन-को-क्लास-में-मिलाएँ/) को संभव बनाता है।

## कब उपयोग न करें

- **जब function अपने वर्तमान संदर्भ और लक्ष्य का लगभग बराबर उपयोग करता है।** आप केवल ईर्ष्या को दूसरी दिशा में ले जाएँगे। उस भाग को निकालें जो स्पष्ट रूप से लक्ष्य के बारे में है और केवल उसे ले जाएँ।
- **जब चाल एक निर्भरता चक्र बनाएगी।** अगर लक्ष्य module source के types को import नहीं कर सकता बिना source के लक्ष्य को import किए, तो चाल एक संकेत है कि सीमा पर ही पुनर्विचार की ज़रूरत है।
- **जब function एक प्रकाशित API का भाग है।** बाहरी callers चाल का पालन नहीं कर सकते। एक release cycle के लिए एक deprecated delegate रखें, या function को जहाँ है वहीं छोड़ दें।
- **जब चाल polymorphism तोड़ती है।** subclasses में override किया गया एक method हर override को ले जाए और dispatch को काम करता रखे बिना एक असंबंधित class में नहीं जा सकता। इसके बजाय लक्ष्य hierarchy में [मेथड ऊपर ले जाएँ](../मेथड-ऊपर-ले-जाएँ/) या [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/) पर विचार करें।
- **जब function दो अवधारणाओं के बीच एक जानबूझकर अनुवाद है।** orders को invoices में बदलने वाला एक mapper design द्वारा दोनों का बराबर उपयोग करता है। यह किसी का नहीं है; इसे अपने module में छोड़ दें।
- **जब लक्ष्य एक data object है जिसे आप नियंत्रित नहीं करते।** उत्पन्न API types और third-party classes नए methods की मेज़बानी नहीं कर सकते। इसके बजाय function को type के बगल में एक module में रखें।

## उलटी रीफ़ैक्टरिंग

Move Function का कोई नामित उलटा नहीं है; आप function को वापस ले जाकर इसे पूर्ववत करते हैं। इसके निकट रिश्तेदार उन मामलों को संभालते हैं जहाँ सीमा ही ग़लत थी: [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/) एक delegate हटाता है जो अब अपना भार नहीं उठाता, और [क्लास इनलाइन करें](../क्लास-इनलाइन-करें/) एक class को वापस दूसरी में मोड़ता है जब इससे बहुत सारे functions बाहर चले गए हों।

## संबंधित पैटर्न

- [फ़ील्ड स्थानांतरित करें](../फ़ील्ड-स्थानांतरित-करें/): data के लिए साथी चाल; functions और वे fields जिनका वे उपयोग करते हैं आमतौर पर एक साथ यात्रा करते हैं।
- [फ़ीचर एनवी](../फ़ीचर-एनवी/): वह code smell जिसका यह refactoring सबसे अधिक बार इलाज करती है।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): पहले ईर्ष्यालु टुकड़े को बाहर निकालें, फिर केवल उसे ले जाएँ।
- [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/): चाल के बाद पीछे छोड़े गए प्रत्यायोजित function को हटाएँ।
- [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/): function के नए घर के अनुरूप नाम और parameters समायोजित करें।
- [इन्फ़ॉर्मेशन एक्सपर्ट](../इन्फ़ॉर्मेशन-एक्सपर्ट/): वह design सिद्धांत जो आपको बताता है कि एक function को कहाँ समाप्त होना चाहिए।
- [शॉटगन सर्जरी](../शॉटगन-सर्जरी/): बिखरे संबंधित functions बार-बार की चालों से इकट्ठे होते हैं।
- [मेथड ऊपर ले जाएँ](../मेथड-ऊपर-ले-जाएँ/): असंबंधित classes या modules के बीच के बजाय एक inheritance hierarchy के साथ एक चाल।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Move Function features ले जाने पर अध्याय खोलता है, संदर्भों और एक function का घर कैसे चुनें की चर्चा के साथ। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Move Function”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/moveFunction.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल Move Method प्रविष्टि।
- Martin Fowler, “Changes for the 2nd Edition of Refactoring”, martinfowler.com। सूचीबद्ध करता है कि Move Method कैसे Move Function बना। <https://martinfowler.com/articles/refactoring-2nd-changes.html>
- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, तीसरा संस्करण, Prentice Hall, 2004। GRASP Information Expert, High Cohesion, और Low Coupling सिद्धांत।
- David L. Parnas, “On the Criteria To Be Used in Decomposing Systems into Modules”, *Communications of the ACM*, 15(12), 1972। कोड को उन design निर्णयों द्वारा समूहित करने का क्लासिक तर्क जिन्हें यह छिपाता है। <https://doi.org/10.1145/361598.361623>
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018। कोड कहाँ होना चाहिए इसके मार्गदर्शक के रूप में गहरे modules और information hiding।
- Alexander Shvets, “Move Method”, Refactoring.Guru। <https://refactoring.guru/move-method>
- Visual Studio Code दस्तावेज़ीकरण, “Refactoring”, TypeScript language सर्विस द्वारा प्रदान की जाने वाली move refactorings सहित। <https://code.visualstudio.com/docs/editing/refactoring>
