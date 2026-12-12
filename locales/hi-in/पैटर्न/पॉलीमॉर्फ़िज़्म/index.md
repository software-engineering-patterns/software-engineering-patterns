---
title: पॉलीमॉर्फ़िज़्म
slug: पॉलीमॉर्फ़िज़्म
category: grasp
kind: pattern
summary: जब व्यवहार टाइप के अनुसार बदलता हो, तो शर्तों से टाइप जाँचने के बजाय हर टाइप को एक साझा ऑपरेशन का उसका अपना कार्यान्वयन दें।
aliases:
  - पॉलीमॉर्फ़िज़्म
  - बहुरूपता
  - Polymorphism
tags:
  - grasp
  - polymorphism
  - responsibility-assignment
  - conditionals
related:
  - स्ट्रैटेजी
  - स्टेट
  - प्रोटेक्टेड-वेरिएशन
  - कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें
  - दोहराए-गए-स्विच
  - ओपन-क्लोज़्ड-सिद्धांत
  - बीजगणितीय-डेटा-टाइप
  - लिस्कोव-प्रतिस्थापन-सिद्धांत
---
# पॉलीमॉर्फ़िज़्म

## सारांश

पॉलीमॉर्फ़िज़्म, एक GRASP (General Responsibility Assignment Software Patterns) सिद्धांत के रूप में, आपको बताता है कि टाइप के अनुसार अलग होने वाला व्यवहार कहाँ रहना चाहिए: स्वयं टाइप पर, एक ऐसे ऑपरेशन के पीछे जिसे वे सभी लागू करते हैं। “यह किस प्रकार की चीज़ है?” पूछकर शाखा बनाने वाले कोड के बजाय, हर प्रकार की चीज़ अपना उत्तर ख़ुद देती है। तब एक नया प्रकार जोड़ने का मतलब है एक नया टाइप जोड़ना, पुरानी सूची जानने वाले हर `switch` को खोजना नहीं।

## उद्देश्य

टाइप के अनुसार बदलने वाले विकल्पों को संभालना, और प्लग करने योग्य कंपोनेंट बनाना, बदलने वाले व्यवहार को उन टाइप को सौंपकर जिनके लिए वह बदलता है, एक ही सिग्नेचर वाले ऑपरेशन का उपयोग करते हुए। तब कॉलर साझा ऑपरेशन पर निर्भर होते हैं और कभी टाइप की सूची पर नहीं।

Larman ने यह नाम भाषा फ़ीचर से उधार लिया, जो भ्रमित कर सकता है। यह प्रविष्टि एक डिज़ाइन निर्णय के बारे में है (टाइप के अनुसार बदलने वाला व्यवहार कहाँ रखें), जबकि प्रोग्रामिंग-भाषा अर्थ में [पॉलीमॉर्फ़िज़्म](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)) वह तंत्र है जो निर्णय को काम करवाता है।

## समस्या

एक ऑनलाइन दुकान तीन प्रकार के प्रोडक्ट बेचती है: वेयरहाउस से भेजा जाने वाला भौतिक सामान, डिजिटल डाउनलोड, और ईमेल से भेजे जाने वाले गिफ़्ट कार्ड। फ़ुलफ़िलमेंट कोड केवल भौतिक सामान से शुरू हुआ, और हर नया प्रकार एक टाइप जाँच के साथ जोड़ा गया:

```typescript
function fulfill(line: OrderLine) {
  if (line.kind === "physical") warehouse.reserve(line.sku, line.quantity);
  else if (line.kind === "digital") licenses.issue(line.sku, line.customerId);
  else if (line.kind === "giftCard") giftCards.issue(line.amountCents, line.recipientEmail!);
}

function isReturnable(line: OrderLine, deliveredDaysAgo: number) {
  if (line.kind === "physical") return deliveredDaysAgo <= 30;
  if (line.kind === "digital") return false;
  if (line.kind === "giftCard") return false;
}

function shippingWeightGrams(line: OrderLine) {
  return line.kind === "physical" ? line.weightGrams! * line.quantity : 0;
}
```

वही टाइप टेस्ट फ़ुलफ़िलमेंट, वापसी, शिपिंग, टैक्स और पुष्टि ईमेल में दिखता है: [दोहराए गए स्विच](../दोहराए-गए-स्विच/) गंध। `OrderLine` में वैकल्पिक फ़ील्ड हैं जो केवल एक प्रकार के लिए समझ में आते हैं (`weightGrams`, `recipientEmail`), जो कंपाइलर से झूठ बोलने वाले non-null असर्शन से सुरक्षित हैं। जब व्यवसाय सब्सक्रिप्शन जोड़ता है, तो कोई पाँच में से चार switch अपडेट करता है। पाँचवाँ चुपचाप `isReturnable` से `undefined` लौटाता है, जो falsy है, और किसी को तब तक पता नहीं चलता जब तक एक ग्राहक शिकायत नहीं करता।

## संदर्भ और प्रभावी कारक

- **व्यवहार वास्तव में प्रकार के अनुसार अलग है।** एक गिफ़्ट कार्ड को भेजना, लौटाना और पूरा करना एक पैरामीटर के रूप नहीं हैं; वे अलग प्रक्रियाएँ हैं।
- **नए प्रकार आते रहते हैं।** सब्सक्रिप्शन, बंडल और किराये रोडमैप पर हैं।
- **शर्तें ज्ञान बिखेरती हैं।** हर `if (kind === ...)` प्रकारों की सूची की एक कॉपी है, और कॉपियाँ भटकती हैं।
- **प्रकार-विशिष्ट डेटा साथ चलता है।** हर प्रकार के ऐसे फ़ील्ड हैं जो दूसरों के नहीं। उन सबको एक आकार पर रखना अमान्य संयोजनों को आमंत्रित करता है।
- **नए ऑपरेशन भी आते हैं।** अगर ऑपरेशन टाइप से अधिक बार बदलते हैं, तो ऑपरेशन को टाइप पर रखने का मतलब है हर नए ऑपरेशन के लिए हर टाइप संपादित करना।

## समाधान

ऑपरेशन को एक बार, एक इंटरफ़ेस या एब्स्ट्रैक्ट क्लास में परिभाषित करें, और हर टाइप से उसे लागू करवाएँ। व्यवहार की ज़रूरत वाला कोड उसके पास जो भी ऑब्जेक्ट है उस पर ऑपरेशन कॉल करता है। Larman का नियम है: जब संबंधित विकल्प या व्यवहार टाइप (क्लास) के अनुसार बदलते हैं, तो व्यवहार की ज़िम्मेदारी, पॉलीमॉर्फ़िक ऑपरेशन का उपयोग करते हुए, उन टाइप को सौंपें जिनके लिए व्यवहार बदलता है। वे किसी ऑब्जेक्ट का टाइप जाँचने और टाइप के आधार पर अलग विकल्प करने के लिए शर्त लॉजिक का उपयोग करने के विरुद्ध भी सावधान करते हैं।

प्रतिभागी हैं:

- **साझा टाइप** (यहाँ `OrderLine`), `fulfill`, `isReturnable` और `shippingWeightGrams` जैसे ऑपरेशन घोषित करता है।
- **रूप टाइप** (यहाँ `PhysicalLine`, `DigitalLine`, `GiftCardLine`), हर एक केवल अपना डेटा रखता है और हर ऑपरेशन लागू करता है।
- **क्लाइंट** (यहाँ फ़ुलफ़िलमेंट, वापसी और शिपिंग कोड), जो पंक्तियों पर चलते हैं और उनके प्रकार का निरीक्षण किए बिना ऑपरेशन कॉल करते हैं।

पॉलीमॉर्फ़िज़्म [इन्फ़ॉर्मेशन एक्सपर्ट](../इन्फ़ॉर्मेशन-एक्सपर्ट/) से निकट से संबंधित है: हर रूप इस बात का विशेषज्ञ है कि वह कैसे पूरा होता है। यह [प्रोटेक्टेड वेरिएशन](../प्रोटेक्टेड-वेरिएशन/) के पीछे सबसे आम तंत्र भी है, क्योंकि इंटरफ़ेस एक स्थिर बिंदु है जो क्लाइंट को भिन्नता से बचाता है।

## संरचना

```mermaid
classDiagram
    class OrderLine {
        <<interface>>
        +sku: string
        +priceCents() number
        +shippingWeightGrams() number
        +isReturnable(deliveredDaysAgo) boolean
        +fulfill(services) Promise~string~
    }
    class PhysicalLine
    class DigitalLine
    class GiftCardLine
    OrderLine <|.. PhysicalLine
    OrderLine <|.. DigitalLine
    OrderLine <|.. GiftCardLine
    class Order {
        -lines: OrderLine[]
        +fulfill(services) Promise~string[]~
        +shippingWeightGrams() number
    }
    Order o--> OrderLine
```

`Order` `OrderLine` वैल्यू की एक सूची रखता है और हर एक से अपना हिस्सा करने को कहता है। यह कभी किसी कंक्रीट पंक्ति टाइप का नाम नहीं लेता। `SubscriptionLine` जोड़ने का मतलब है इंटरफ़ेस लागू करने वाली एक क्लास लिखना; `Order` और हर दूसरा क्लाइंट जैसे हैं वैसे रहते हैं।

## उदाहरण

```typescript
interface FulfillmentServices {
  reserveStock(sku: string, quantity: number): Promise<string>;
  issueLicense(sku: string, customerId: string): Promise<string>;
  issueGiftCard(amountCents: number, recipientEmail: string): Promise<string>;
}

interface OrderLine {
  readonly sku: string;
  priceCents(): number;
  shippingWeightGrams(): number;
  isReturnable(deliveredDaysAgo: number): boolean;
  fulfill(services: FulfillmentServices): Promise<string>;
}

class PhysicalLine implements OrderLine {
  constructor(
    readonly sku: string,
    private readonly quantity: number,
    private readonly unitPriceCents: number,
    private readonly unitWeightGrams: number,
  ) {}

  priceCents() { return this.unitPriceCents * this.quantity; }
  shippingWeightGrams() { return this.unitWeightGrams * this.quantity; }
  isReturnable(deliveredDaysAgo: number) { return deliveredDaysAgo <= 30; }
  fulfill(s: FulfillmentServices) { return s.reserveStock(this.sku, this.quantity); }
}

class DigitalLine implements OrderLine {
  constructor(readonly sku: string, private readonly customerId: string, private readonly price: number) {}

  priceCents() { return this.price; }
  shippingWeightGrams() { return 0; }
  isReturnable() { return false; } // license keys cannot be taken back
  fulfill(s: FulfillmentServices) { return s.issueLicense(this.sku, this.customerId); }
}

class GiftCardLine implements OrderLine {
  readonly sku = "GIFT-CARD";
  constructor(private readonly amountCents: number, private readonly recipientEmail: string) {
    if (amountCents < 1_000 || amountCents > 50_000) throw new Error("gift cards are 10 to 500 dollars");
  }

  priceCents() { return this.amountCents; }
  shippingWeightGrams() { return 0; }
  isReturnable() { return false; }
  fulfill(s: FulfillmentServices) { return s.issueGiftCard(this.amountCents, this.recipientEmail); }
}
```

क्लाइंट कोड में कोई टाइप टेस्ट नहीं बचा:

```typescript
class Order {
  constructor(readonly id: string, private readonly lines: readonly OrderLine[]) {}

  totalCents() { return this.lines.reduce((sum, l) => sum + l.priceCents(), 0); }
  shippingWeightGrams() { return this.lines.reduce((sum, l) => sum + l.shippingWeightGrams(), 0); }
  needsShipping() { return this.shippingWeightGrams() > 0; }
  returnableLines(deliveredDaysAgo: number) { return this.lines.filter((l) => l.isReturnable(deliveredDaysAgo)); }
  fulfill(services: FulfillmentServices) { return Promise.all(this.lines.map((l) => l.fulfill(services))); }
}

const order = new Order("ord_2207", [
  new PhysicalLine("TENT-2P", 1, 18_900, 2_400),
  new DigitalLine("TRAIL-MAPS-PRO", "cus_88", 1_299),
  new GiftCardLine(5_000, "sam@example.com"),
]);

console.log(order.totalCents());          // 25199
console.log(order.needsShipping());       // true
console.log(order.returnableLines(12).map((l) => l.sku)); // ["TENT-2P"]
```

कंपाइलर अब आपकी रक्षा करता है। `SubscriptionLine implements OrderLine` जोड़ें और `isReturnable` भूल जाएँ, और बिल्ड विफल होता है। इसकी तुलना मूल `if` श्रृंखला से करें, जहाँ एक छूटी शाखा कंपाइल हुई और `undefined` लौटाया।

### फ़ंक्शनल विकल्प

TypeScript एक अलग शैली भी सपोर्ट करता है: संपूर्ण `switch` कथनों के साथ एक भेदित यूनियन (एक [टैग्ड यूनियन](https://en.wikipedia.org/wiki/Tagged_union))। यह GRASP पॉलीमॉर्फ़िज़्म नहीं है, लेकिन यह उसी समस्या को दूसरी ओर से हल करता है, और आपको पता होना चाहिए कि कब इसे प्राथमिकता देनी है:

```typescript
type Line =
  | { kind: "physical"; sku: string; quantity: number; unitPriceCents: number; unitWeightGrams: number }
  | { kind: "digital"; sku: string; customerId: string; priceCents: number }
  | { kind: "giftCard"; amountCents: number; recipientEmail: string };

function weightGrams(line: Line): number {
  switch (line.kind) {
    case "physical": return line.unitWeightGrams * line.quantity;
    case "digital":
    case "giftCard": return 0;
    default: { const unreachable: never = line; return unreachable; }
  }
}
```

`never` जाँच के साथ, एक रूप जोड़ना हर अधूरे `switch` को कंपाइल में विफल करता है, इसलिए भटकाव की समस्या दूर हो जाती है। दोनों शैलियाँ [एक्सप्रेशन समस्या](https://en.wikipedia.org/wiki/Expression_problem) के साथ अदला-बदली करती हैं: क्लासें नए टाइप सस्ते और नए ऑपरेशन महँगे बनाती हैं; यूनियन नए ऑपरेशन सस्ते और नए टाइप महँगे बनाते हैं।

## कब उपयोग करें

- वही टाइप टेस्ट (`kind`, `type`, `instanceof`) कई फ़ंक्शन में दिखता है: पारंपरिक संकेत।
- नए रूप नए ऑपरेशन से अधिक बार जोड़े जाते हैं।
- हर रूप का अपना डेटा है जो दूसरों के लिए कोई अर्थ नहीं रखता।
- आप एक प्लग-इन बिंदु चाहते हैं जहाँ दूसरी टीमें या तीसरे पक्ष आपका कोड संपादित किए बिना रूप जोड़ें।
- आप कई बाहरी सिस्टम (टैक्स इंजन, पेमेंट प्रोवाइडर, कैरियर) को एक इंटरफ़ेस के पीछे लपेट रहे हैं, जैसा Larman अलग टैक्स कैलकुलेटर के एडैप्टर के साथ करते हैं।

## कब उपयोग न करें

- नए ऑपरेशन नए रूपों से अधिक बार जोड़े जाते हैं, और रूप एक बंद समूह हैं जिसके आप मालिक हैं। संपूर्ण switch वाला एक भेदित यूनियन, एक [बीजगणितीय डेटा टाइप](../बीजगणितीय-डेटा-टाइप/), या एक [विज़िटर](../विज़िटर/) अक्सर सरल होता है।
- दो रूप हैं और एक जगह जो उन्हें अलग करती है। एक अकेली शर्त एक इंटरफ़ेस पदानुक्रम से अधिक स्पष्ट है।
- भिन्नता ऑब्जेक्ट के प्रकार के बजाय रन टाइम पर चुने गए एक एल्गोरिद्म में है। वह [स्ट्रैटेजी](../स्ट्रैटेजी/) है।
- भिन्नता ऑब्जेक्ट के टाइप के बजाय उसकी बदलती आंतरिक स्टेट पर निर्भर करती है। वह [स्टेट](../स्टेट/) है।
- “टाइप” केवल डेटा हैं जिनमें कोई व्यवहार अंतर नहीं, जैसे रिपोर्टिंग के लिए उपयोग की जाने वाली श्रेणियाँ। एक फ़ील्ड का उपयोग करें, क्लास पदानुक्रम का नहीं।
- सबक्लास को विरासत में मिले ऑपरेशन अस्वीकार करने पड़ेंगे (“not supported” फेंकते हुए)। वह [लिस्कोव प्रतिस्थापन सिद्धांत](../लिस्कोव-प्रतिस्थापन-सिद्धांत/) तोड़ता है और संकेत देता है कि साझा इंटरफ़ेस गलत है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| दोहराए गए टाइप टेस्ट हटाता है; हर रूप का व्यवहार एक क्लास में रहता है | एक नया ऑपरेशन जोड़ने का मतलब है हर रूप संपादित करना |
| नए रूप क्लाइंट बदले बिना जोड़े जाते हैं | एक ऑपरेशन का लॉजिक कई फ़ाइलों में फैला है |
| रूप-विशिष्ट डेटा केवल अपने रूप पर रहता है | गहरे इनहेरिटेंस पदानुक्रम कठोर हो जाते हैं; इंटरफ़ेस और कंपोज़िशन को प्राथमिकता दें |
| कंपाइलर लागू करता है कि हर रूप हर ऑपरेशन लागू करे | व्यवहार खोजना कठिन हो सकता है: “go to definition” इंटरफ़ेस पर पहुँचता है |
| प्लग-इन और बाहरी सिस्टम के एडैप्टर के लिए स्वाभाविक उपयुक्त | रूप ऐसी निर्भरताएँ (सर्विस, क्लाइंट) सोख सकते हैं जिनके बारे में उन्हें नहीं जानना चाहिए |

केंद्रीय तनाव एक्सप्रेशन समस्या है। पॉलीमॉर्फ़िज़्म कोड को रूप के अनुसार व्यवस्थित करता है: गिफ़्ट कार्ड के बारे में सब कुछ `GiftCardLine` में है। शर्तें और यूनियन कोड को ऑपरेशन के अनुसार व्यवस्थित करते हैं: वज़न के बारे में सब कुछ `weightGrams` में है। कोई भी सार्वभौमिक रूप से बेहतर नहीं। जब प्रकारों का समूह खुला या बढ़ता हो और हर प्रकार समृद्ध हो तो पॉलीमॉर्फ़िज़्म चुनें; जब समूह बंद हो और ऑपरेशन जुड़ते रहें तो यूनियन चुनें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **बेस क्लास के बजाय इंटरफ़ेस को प्राथमिकता दें।** एक इंटरफ़ेस कार्यान्वयन साझा किए बिना व्यवहार को बाध्य करता है, इसलिए रूप स्वतंत्र रहते हैं। एक एब्स्ट्रैक्ट क्लास का उपयोग केवल असली साझा कोड के लिए करें।
- **सर्विस को भीतर पास करें, उन्हें संग्रहीत न करें।** उदाहरण में, हर पंक्ति के एक वेयरहाउस क्लाइंट रखने के बजाय `fulfill` `FulfillmentServices` पाता है। यह डोमेन ऑब्जेक्ट को इन्फ्रास्ट्रक्चर से मुक्त और बनाने में आसान रखता है।
- **रूप एक जगह बनाएँ।** कहीं न कहीं, कच्चे डेटा (एक डेटाबेस पंक्ति, एक JSON पेलोड) को सही क्लास में बदलना पड़ता है। उस मैपिंग को एक फ़ैक्टरी में रखें ताकि वह एकमात्र बचा टाइप टेस्ट हो।
- **“लागू नहीं” मेथड से बचें।** अगर आधे रूप किसी ऑपरेशन के लिए `0` या `false` लौटाते हैं, तो पूछें कि क्या वह साझा इंटरफ़ेस पर है या एक संकीर्ण पर, [इंटरफ़ेस पृथक्करण सिद्धांत](../इंटरफ़ेस-पृथक्करण-सिद्धांत/) के अनुसार।
- **अति-सामान्यीकरण न करें।** Larman अनुमानित भिन्नता के लिए पॉलीमॉर्फ़िज़्म के साथ “भविष्य-सुरक्षा” के विरुद्ध चेतावनी देते हैं। इसे तब लाएँ जब भिन्नता असली हो या स्पष्ट रूप से संभावित।
- **रीफ़ैक्टरिंग से पहुँचें।** [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/) एक टाइप switch से इस डिज़ाइन तक का सुरक्षित, चरणबद्ध रास्ता है।

## ज्ञात उपयोग

- कलेक्शन लाइब्रेरी: `ArrayList` और `LinkedList` के साथ Java का `List` इंटरफ़ेस, जहाँ क्लाइंट प्रतिनिधित्व जाने बिना `get` और `add` कॉल करते हैं।
- Document Object Model का `Node` पदानुक्रम, जहाँ एलिमेंट, टेक्स्ट नोड और टिप्पणियाँ `cloneNode` जैसे ऑपरेशन साझा करते हैं।
- Java Database Connectivity (JDBC) जैसे स्टैंडर्ड इंटरफ़ेस के पीछे डेटाबेस ड्राइवर, जहाँ हर वेंडर वही `Connection` और `Statement` ऑपरेशन लागू करता है।
- Larman का पॉइंट-ऑफ़-सेल केस स्टडी, जो कई तीसरे पक्ष के टैक्स कैलकुलेटर को एक एडैप्टर इंटरफ़ेस के पीछे छिपाता है।

## संबंधित पैटर्न

- [स्ट्रैटेजी](../स्ट्रैटेजी/): क्लाइंट द्वारा चुने गए एक एल्गोरिद्म को बदलने के लिए पॉलीमॉर्फ़िज़्म का उपयोग करता है; GRASP पॉलीमॉर्फ़िज़्म उस व्यवहार के बारे में है जो स्वयं ऑब्जेक्ट के प्रकार के साथ बदलता है।
- [स्टेट](../स्टेट/): ऑब्जेक्ट की स्टेट बदलने के साथ बदलने वाले व्यवहार के लिए पॉलीमॉर्फ़िज़्म का उपयोग करता है।
- [प्रोटेक्टेड वेरिएशन](../प्रोटेक्टेड-वेरिएशन/): व्यापक लक्ष्य; एक पॉलीमॉर्फ़िक इंटरफ़ेस क्लाइंट को भिन्नता से बचाने का सबसे आम तरीका है।
- [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/): वह रीफ़ैक्टरिंग जो इस पैटर्न को लाती है।
- [दोहराए गए स्विच](../दोहराए-गए-स्विच/): वह कोड गंध जो इसकी माँग करती है।
- [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/): पॉलीमॉर्फ़िज़्म क्लाइंट को संशोधन के लिए बंद रखता है जबकि नए रूपों के लिए खुला।
- [बीजगणितीय डेटा टाइप](../बीजगणितीय-डेटा-टाइप/): फ़ंक्शनल समकक्ष, रूप के बजाय ऑपरेशन के अनुसार व्यवस्थित।
- [लिस्कोव प्रतिस्थापन सिद्धांत](../लिस्कोव-प्रतिस्थापन-सिद्धांत/): वह नियम जिसका पॉलीमॉर्फ़िज़्म के सुरक्षित होने के लिए हर रूप को पालन करना चाहिए।

## संदर्भ और आगे पढ़ने के लिए

- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, तीसरा संस्करण, Prentice Hall, 2004। GRASP Polymorphism सिद्धांत, टैक्स कैलकुलेटर एडैप्टर उदाहरण के साथ।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। “Replace Conditional with Polymorphism” और Repeated Switches गंध। <https://martinfowler.com/books/refactoring.html>
- Luca Cardelli और Peter Wegner, “On Understanding Types, Data Abstraction, and Polymorphism”, *ACM Computing Surveys*, खंड 17, अंक 4, 1985। पॉलीमॉर्फ़िज़्म के प्रकारों का एक पारंपरिक वर्गीकरण। <https://doi.org/10.1145/6041.6042>
- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Strategy, State और Visitor पॉलीमॉर्फ़िज़्म पर बनते हैं।
- Bertrand Meyer, *Object-Oriented Software Construction*, दूसरा संस्करण, Prentice Hall, 1997। डायनामिक बाइंडिंग और Open-Closed Principle।
- Barbara Liskov और Jeannette Wing, “A Behavioral Notion of Subtyping”, *ACM Transactions on Programming Languages and Systems*, 1994।
- TypeScript Handbook, “Narrowing”, जो भेदित यूनियन और `never` के साथ संपूर्णता जाँच को कवर करता है। <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, “Polymorphism (computer science)”। <https://en.wikipedia.org/wiki/Polymorphism_(computer_science)>
- Wikipedia, “GRASP (object-oriented design)”। <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
