---
title: डेलिगेट छिपाएँ
slug: डेलिगेट-छिपाएँ
category: refactorings
kind: refactoring
summary: जब clients एक object के ज़रिए उसके रखे किसी दूसरे object पर methods call करने के लिए पहुँचते हैं, तो पहले object पर एक method जोड़ें जो उनके लिए call करता है, ताकि clients अब उसके पीछे के object पर निर्भर न रहें।
aliases:
  - डेलिगेट छिपाएँ
  - Hide Delegate
tags:
  - refactoring
  - encapsulation
  - coupling
  - law-of-demeter
related:
  - मिडिल-मैन-हटाएँ
  - मैसेज-चेन
  - मिडिल-मैन
  - डिमीटर-का-नियम
  - फ़साड
  - डेलिगेशन
  - क्लास-निकालें
  - बताएँ-पूछें-नहीं
---
# डेलिगेट छिपाएँ

## सारांश

Hide Delegate एक server object में एक सरल प्रत्यायोजित method जोड़ता है ताकि clients server से एक अन्य object माँगने और फिर उस object से पूछने के बजाय server से कुछ माँग सकें। `order.customer.loyaltyTier` जैसी एक call `order.loyaltyTier` बन जाती है। clients अब केवल `Order` पर निर्भर हैं; उन्हें अब यह जानने की ज़रूरत नहीं कि tier एक `Customer` पर रहता है। यह [मैसेज चेन](../मैसेज-चेन/) का मानक इलाज और [डिमीटर का नियम](../डिमीटर-का-नियम/) का पालन करने का रोज़मर्रा का तरीका है। इसका उलटा, [मिडिल मैन हटाएँ](../मिडिल-मैन-हटाएँ/), इसे पूर्ववत करता है जब forwarding हाथ से निकल जाती है।

## प्रेरणा

[Encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) केवल fields छिपाने के बारे में नहीं है। यह संरचना छिपाने के बारे में भी है: एक object किन objects के साथ सहयोग करता है, और वे कैसे जुड़े हैं। एक client जो `order.customer.loyaltyTier` लिखता है उसने तीन तथ्य सीखे हैं। orders के customers हैं, customers के loyalty tiers हैं, और एक order का tier पाने का तरीका इसके customer के ज़रिए है। अगर उनमें से कोई भी तथ्य बदलता है, तो client भी बदलता है।

और वे बदलते हैं। मान लीजिए business corporate accounts प्रस्तुत करता है, जहाँ loyalty tier व्यक्तिगत ख़रीदार के बजाय कंपनी का है। अब एक order का tier `order.customer.company?.loyaltyTier ?? order.customer.loyaltyTier` है। अगर pricing, email templates, और shipping module में बीस call sites ख़ुद श्रृंखला नेविगेट करती हैं, तो सभी बीस को उस बदलाव की ज़रूरत है, जो [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) है। अगर वे `order.loyaltyTier` call कर रहे होते, तो बदलाव एक getter में होता।

यह Law of Demeter की व्यावहारिक सामग्री है, जिसे Karl Lieberherr और सहयोगियों ने 1980 के दशक के अंत में Northeastern University में तैयार किया, और जिसका सारांश अक्सर “केवल अपने तत्काल मित्रों से बात करें” के रूप में दिया जाता है। एक method को अपने object, अपने parameters, अपने बनाए objects, और अपने प्रत्यक्ष fields पर methods call करने चाहिए, उन calls द्वारा return किए गए objects पर नहीं। property access की श्रृंखलाएँ उस नियम को तोड़ने का दृश्य लक्षण हैं। Hide Delegate आपके पास पहले से मौजूद मित्र को आपके लिए नेविगेशन करने देकर इसे ठीक करता है।

dots गिनने के बारे में सावधानी का एक शब्द। Law of Demeter इस बारे में है कि एक method कौन से objects जानता है, विराम चिह्नों के बारे में नहीं। `order.customer.loyaltyTier` और `const c = order.customer; c.loyaltyTier` ठीक वही निर्भरता बनाते हैं, भले ही दूसरे में प्रति पंक्ति केवल एक dot है। एक linter को संतुष्ट करने के लिए एक श्रृंखला को अस्थायी variables में विभाजित करना कुछ नहीं बदलता। पूछने का प्रश्न यह है कि क्या इस client को यह जानना चाहिए कि customers मौजूद हैं, और अगर नहीं, तो Hide Delegate ईमानदार सुधार है।

refactoring आपको [बताएँ, पूछें नहीं](../बताएँ-पूछें-नहीं/) की ओर भी धकेलती है। एक बार `Order` प्रश्न “इस order पर कौन सा tier लागू होता है?” का स्वामी है, तो `Order` का उन निर्णयों का स्वामी होना जो इस पर निर्भर करते हैं, जैसे कि क्या shipping मुफ़्त है, एक छोटा कदम है।

Hide Delegate सब कुछ आगे भेजने का आदेश नहीं है। हर प्रत्यायोजित method एक छोटी लागत है, और एक class जो दर्जनों calls आगे भेजती है एक [मिडिल मैन](../मिडिल-मैन/) बन जाती है। Fowler स्पष्ट हैं कि छिपाने की सही मात्रा कोड के विकसित होने के साथ बदलती है, और कि आपको ज़रूरत के अनुसार Hide Delegate और Remove Middle Man के बीच आगे-पीछे जाना चाहिए। किसी भी दी गई श्रृंखला के लिए प्रश्न यह है कि क्या clients को बीच के object के बारे में जानना चाहिए।

## प्रक्रिया

1. **delegate पर हर method के लिए जिसे clients server के ज़रिए call करते हैं, server पर एक सरल प्रत्यायोजित method बनाएँ।** method delegate से पूछता है और उसका उत्तर return करता है। इसे इस आधार पर नाम दें कि client क्या चाहता है, वहाँ पहुँचने के path के आधार पर नहीं।
2. **हर client को server के नए method को call करने के लिए समायोजित करें।** हर बदलाव के बाद परीक्षण करें।
3. **अगर किसी client को अब delegate तक सीधे पहुँचने की ज़रूरत नहीं है, तो delegate के लिए server का accessor हटाएँ**, या इसकी दृश्यता को संकीर्ण करें। TypeScript में, field को `private` बनाना और compile करना पिछड़ों को खोजने का एक तेज़ तरीका है।
4. **परीक्षण करें।**

## उदाहरण

एक online किताबों की दुकान orders और customers को model करती है। customers का एक loyalty tier है जो shipping और छूटों को प्रभावित करता है, और emails के लिए एक पसंदीदा locale।

```typescript
type LoyaltyTier = "standard" | "silver" | "gold";

export class Customer {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly email: string,
    readonly loyaltyTier: LoyaltyTier,
    readonly locale: string,
  ) {}
}

export class Order {
  constructor(
    readonly id: string,
    readonly customer: Customer,
    readonly subtotalCents: number,
  ) {}
}

// shipping.ts
export function shippingCents(order: Order): number {
  if (order.customer.loyaltyTier === "gold") return 0;
  return order.subtotalCents >= 3_500 ? 0 : 499;
}

// discounts.ts
export function loyaltyDiscountCents(order: Order): number {
  const rate = order.customer.loyaltyTier === "gold" ? 0.1
    : order.customer.loyaltyTier === "silver" ? 0.05
    : 0;
  return Math.round(order.subtotalCents * rate);
}

// notifications.ts
export function confirmationEmail(order: Order): { to: string; locale: string; subject: string } {
  return {
    to: order.customer.email,
    locale: order.customer.locale,
    subject: `Order ${order.id} confirmed`,
  };
}
```

तीन modules `Order` से `Customer` तक नेविगेट करते हैं, और loyalty tier चार स्थानों पर पढ़ा जाता है। corporate-account feature roadmap पर है। इसके आने से पहले, delegate छिपाएँ।

**चरण 1: Order में प्रत्यायोजित methods जोड़ें।** हर श्रृंखला एक की हक़दार नहीं है। tier वह टुकड़ा है जिसके बदलने की संभावना है, इसलिए इसे एक getter मिलता है। email और locale customer के बारे में स्थिर तथ्य हैं और केवल notifications के लिए उपयोग होते हैं; हम उन पर वापस आएँगे।

```typescript
export class Order {
  constructor(
    readonly id: string,
    readonly customer: Customer,
    readonly subtotalCents: number,
  ) {}

  get loyaltyTier(): LoyaltyTier {
    return this.customer.loyaltyTier;
  }
}
```

**चरण 2: clients को स्विच करें।**

```typescript
// shipping.ts
export function shippingCents(order: Order): number {
  if (order.loyaltyTier === "gold") return 0;
  return order.subtotalCents >= 3_500 ? 0 : 499;
}

// discounts.ts
export function loyaltyDiscountCents(order: Order): number {
  const rate = order.loyaltyTier === "gold" ? 0.1
    : order.loyaltyTier === "silver" ? 0.05
    : 0;
  return Math.round(order.subtotalCents * rate);
}
```

**लाभ।** जब corporate accounts आते हैं, तो नियम एक स्थान पर बदलता है, और shipping और छूट बिल्कुल नहीं बदलते।

```typescript
export class Company {
  constructor(readonly name: string, readonly loyaltyTier: LoyaltyTier) {}
}

export class Customer {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly email: string,
    readonly loyaltyTier: LoyaltyTier,
    readonly locale: string,
    readonly company?: Company,
  ) {}
}

export class Order {
  // ...constructor as before

  get loyaltyTier(): LoyaltyTier {
    return this.customer.company?.loyaltyTier ?? this.customer.loyaltyTier;
  }
}

// usage
const acme = new Company("Acme Publishing", "gold");
const buyer = new Customer("C-204", "Priya Natarajan", "priya@acme.example", "standard", "en-US", acme);
const order = new Order("B-90017", buyer, 2_800);

console.log(order.loyaltyTier);            // gold
console.log(shippingCents(order));         // 0
console.log(loyaltyDiscountCents(order));  // 280
```

**चरण 3: क्या customer accessor जाना चाहिए?** यहाँ नहीं। `confirmationEmail` अभी भी `order.customer.email` और `order.customer.locale` पढ़ता है, और यह ठीक है: notifications वास्तव में customer के बारे में हैं, और `order.customerEmail` और `order.customerLocale` जोड़ना कुछ भी नहीं छिपाएगा जिसके बदलने की संभावना है। एक आंशिक छिपाव सामान्य और सही है। `customer` को public रखें और इसकी संरचना के केवल उन भागों को छिपाएँ जो अस्थिर हैं या जो एक business नियम encode करते हैं।

किन श्रृंखलाओं को छिपाना है यह तय करने के लिए एक व्यावहारिक नियम: codebase में श्रृंखला खोजें और इसका उपयोग करने वाले अलग modules गिनें। एक module का एक delegate में पहुँचना आमतौर पर एक संकेत है कि module delegate के बारे में है। तीन या अधिक modules का वही नेविगेशन दोहराना, विशेष रूप से एक शर्त के साथ, संकेत है कि server को स्वयं प्रश्न का उत्तर देना चाहिए।

## कब उपयोग करें

- **जब कई क्लाइंट एक ही श्रृंखला नेविगेट करते हैं** एक ऑब्जेक्ट से दूसरे तक एक मान पाने या एक कार्य करने के लिए। एक प्रत्यायोजित मेथड नेविगेशन की कई प्रतियों को बदलता है।
- **जब सर्वर के पीछे की संरचना के बदलने की संभावना है।** अगर आप डेलिगेट के बदले जाने, विभाजित होने, या वैकल्पिक बनाए जाने की अपेक्षा करते हैं, तो इसे अभी छिपाएँ ताकि बदलाव स्थानीय रहे।
- **जब श्रृंखला एक व्यावसायिक नियम एनकोड करती है।** “टियर कंपनी से आता है अगर एक है, अन्यथा ग्राहक से” एक मेथड में होना चाहिए, हर कॉल साइट पर दोहराया नहीं।
- **जब आप एक मॉड्यूल की सार्वजनिक सतह को संकीर्ण करना चाहते हैं।** डेलिगेट को छिपाना आपको इसे प्राइवेट बनाने देता है, ताकि अन्य मॉड्यूल इस पर नई निर्भरताएँ न उगा सकें।
- **जब एक परीक्षण को केवल एक श्रृंखला को संतुष्ट करने के लिए विस्तृत सेटअप की ज़रूरत है।** अगर शिपिंग के एक परीक्षण को केवल इसलिए एक पूर्ण `Customer` बनाना पड़ता है ताकि `order.customer.loyaltyTier` काम करे, तो `Order` पर एक गेटर निर्भरता को स्पष्ट और स्टब करने में आसान बनाता है।

## कब उपयोग न करें

- **जब server एक Middle Man बन जाएगा।** अगर आप ख़ुद को delegate के अधिकांश interface के लिए एक प्रत्यायोजित method जोड़ते पाते हैं, तो clients को वास्तव में delegate की ज़रूरत है। उन्हें यह दें; [मिडिल मैन हटाएँ](../मिडिल-मैन-हटाएँ/) देखें।
- **जब नेविगेशन API का उद्देश्य है।** fluent builders, query builders, और [फ़्लुएंट इंटरफ़ेस](../फ़्लुएंट-इंटरफ़ेस/) designs श्रृंखलित होने के लिए objects return करते हैं। `query.where(...).orderBy(...).limit(10)` किसी भी उपयोगी अर्थ में Law of Demeter का उल्लंघन नहीं है।
- **जब सादे data को traverse कर रहे हों।** एक अपरिवर्तनीय configuration object या एक parsed JSON दस्तावेज़ से `config.database.pool.max` पढ़ना एक data संरचना के ज़रिए नेविगेशन है, objects के बीच एक बातचीत नहीं। इसे छिपाना कुछ भी सुरक्षित किए बिना methods जोड़ता है।
- **जब मध्यवर्ती object एक स्थिर, सुप्रसिद्ध अवधारणा है** जिसके साथ clients वैध रूप से काम करते हैं, जैसे एक notification में customer। इसे छिपाना server को एक ऐसे interface को प्रतिबिंबित करने के लिए मजबूर करेगा जो इसका काम नहीं है।
- **जब delegate clients के उपयोग के लिए return किया गया एक [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) है।** एक `Address` या `Money` return करना और clients को उस पर methods call करने देना सामान्य है; value object ही interface है।

## उलटी रीफ़ैक्टरिंग

[मिडिल मैन हटाएँ](../मिडिल-मैन-हटाएँ/) ठीक उलटा है। यह प्रत्यायोजित methods हटाता है और clients को delegate को सीधे call करने देता है। दोनों आगे-पीछे उपयोग किए जाने के लिए हैं: delegates छिपाएँ जब श्रृंखलाएँ संरचना लीक करती हैं, middle man हटाएँ जब forwarding methods अर्थ जोड़े बिना ढेर हो जाते हैं।

## संबंधित पैटर्न

- [मिडिल मैन हटाएँ](../मिडिल-मैन-हटाएँ/): उलटा, जब बहुत अधिक forwarding हो।
- [मैसेज चेन](../मैसेज-चेन/): वह code smell जिसका यह refactoring इलाज करती है।
- [मिडिल मैन](../मिडिल-मैन/): उलटी smell, जिसे इस refactoring का अति उपयोग उत्पन्न करता है।
- [डिमीटर का नियम](../डिमीटर-का-नियम/): वह design सिद्धांत जिसे Hide Delegate एक बार में एक method लागू करता है।
- [बताएँ, पूछें नहीं](../बताएँ-पूछें-नहीं/): अगला कदम, प्रत्यायोजित मान का उपयोग करने वाले निर्णय को भी server में ले जाना।
- [फ़साड](../फ़साड/): एक बड़े पैमाने पर समान भावना वाला एक design pattern। एक facade एक पूरे subsystem को एक सरल interface देता है; Hide Delegate एक class में एक forwarding method जोड़ता है।
- [डेलिगेशन](../डेलिगेशन/): अंतर्निहित तंत्र, एक object का अपने रखे किसी अन्य object को काम सौंपना।
- [क्लास निकालें](../क्लास-निकालें/): अक्सर पहली बार में delegate बनाता है; Hide Delegate clients को नई class के अस्तित्व पर निर्भर होने से रोकता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 7, “Encapsulation”, Hide Delegate और Remove Middle Man को एक जोड़ी के रूप में प्रस्तुत करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Hide Delegate”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/hideDelegate.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल प्रविष्टि, “Moving Features Between Objects” अध्याय में।
- Karl J. Lieberherr और Ian M. Holland, “Assuring Good Style for Object-Oriented Programs”, *IEEE Software*, volume 6, issue 5, 1989। Law of Demeter का क्लासिक कथन।
- Andrew Hunt और David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999। decoupling और Law of Demeter पर खंड श्रृंखलित calls की लागत और बहुत सारे wrappers की लागत पर चर्चा करता है।
- Martin Fowler, “TellDontAsk”, martinfowler.com। <https://martinfowler.com/bliki/TellDontAsk.html>
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Facade pattern, इस refactoring का subsystem-पैमाने का रिश्तेदार।
- Wikipedia, “Law of Demeter”। <https://en.wikipedia.org/wiki/Law_of_Demeter>
