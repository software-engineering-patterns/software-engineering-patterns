---
title: स्प्राउट मेथड
slug: स्प्राउट-मेथड
category: testing
kind: pattern
summary: नए व्यवहार को एक ताज़ा, पूरी तरह परखे method के रूप में लिखें और इसे अपरीक्षित legacy कोड से बुलाएँ, बजाय नए तर्क को पुराने method में मिलाने के।
aliases:
  - स्प्राउट मेथड
  - अंकुर मेथड
  - स्प्राउट क्लास
  - Sprout Method
  - Sprout Class
tags:
  - legacy-code
  - testability
  - refactoring
  - unit-testing
related:
  - रैप-मेथड
  - सीम
  - कैरेक्टराइज़ेशन-टेस्ट
  - फ़ंक्शन-निकालें
  - क्लास-निकालें
  - प्योर-फ़ंक्शन
  - टेस्ट-ड्रिवन-डेवलपमेंट
  - बॉय-स्काउट-नियम
---
# स्प्राउट मेथड

## सारांश

जब आपको एक ऐसे method में एक सुविधा जोड़नी हो जिसके कोई tests नहीं और जिसे आप आसानी से परख नहीं सकते, तो नए व्यवहार को एक अलग method के रूप में लिखें, उस method को tests के साथ विकसित करें, और legacy कोड से इसकी एक अकेली कॉल डालें। पुराना कोड अपरीक्षित रहता है, लेकिन आपने जो कुछ जोड़ा वह कवर है। जब host class भी एक test में नहीं बनाई जा सकती, तो इसके बजाय एक पूरी नई class अंकुरित करें।

## अन्य नाम

स्प्राउट क्लास (Sprout Class) class स्तर पर वही कदम है। दोनों Michael Feathers की *Working Effectively with Legacy Code* से आते हैं, अध्याय “I Don't Have Much Time and I Have to Change It” में।

## उद्देश्य

legacy कोड में नया व्यवहार जोड़ें ताकि नया हिस्सा स्वच्छ, अलग, और परखा हुआ हो, पहले पूरे पुराने method को परीक्षण के तहत लाने की लागत चुकाए बिना।

## समस्या

आपकी order सर्विस में एक `finalizeOrder` method है जो 250 पंक्तियों का है। यह cart validate करता है, promotions लागू करता है, stock आरक्षित करता है, तीन tables लिखता है, एक घटना प्रकाशित करता है, और एक रसीद भेजता है। यह वर्षों पहले लिखा गया, इसके कोई tests नहीं, और एक test में एक `OrderService` बनाने के लिए एक डेटाबेस connection, एक message broker client, और चालीस fields वाला एक configuration object चाहिए।

marketing loyalty points चाहता है: पात्र items पर ख़र्च किए हर पूरे dollar पर एक point, gift cards को छोड़कर, Gold सदस्यों के लिए दोगुने points, और एक ग्राहक के पहले ऑर्डर पर 50 points का bonus। स्पष्ट संपादन `finalizeOrder` के बीच में बीस पंक्तियाँ जोड़ना है, promotions लागू होने के ठीक बाद, पहले से दायरे में स्थानीय variables का उपयोग करते हुए। वह संपादन जल्दी है, और यह आपको नए व्यावसायिक नियमों के साथ छोड़ता है जो एक ऐसे method में दबे हैं जिसे कोई परख नहीं सकता। नियम को छूने वाले अगले व्यक्ति के पास यह जानने का कोई तरीक़ा नहीं होगा कि gift cards को जान-बूझकर छोड़ा गया था या संयोग से।

ज़िम्मेदार विकल्प, पहले सारे `finalizeOrder` को परीक्षण के तहत लाना, दिन ले सकता है। आपके पास एक दोपहर है।

## संदर्भ और प्रभावी कारक

- **समय-सीमा वास्तविक है।** host method की हर निर्भरता को बदलने से पहले तोड़ना अक्सर सुविधा से अधिक काम है।
- **नया तर्क tests का हक़दार है।** loyalty नियम ताज़ा, विशिष्ट, और बदलने की संभावना वाले हैं; वे ठीक वह कोड हैं जिसे tests की सबसे अधिक ज़रूरत है।
- **स्थानीय variables लुभावने हैं।** पुराने method के दायरे में पहले से subtotal, ग्राहक, और line items हैं, जो नए कोड को inline खींचता है।
- **पुराना कोड अभी भी अपरीक्षित है।** आप जो भी करें, legacy method में कॉल स्थल असुरक्षित रहता है, इसलिए वहाँ संपादन छोटा होना चाहिए।
- **छोटी classes और methods को हिलाना आसान है।** आज अलग लिखा कोड कल फिर से उपयोग या स्थानांतरित करना उसके host से उलझे कोड से आसान है।

## समाधान

नई सुविधा को कोड की एक अलग इकाई के रूप में मानें जो संयोग से एक पुरानी जगह से बुलाई जाती है।

1. पहचानें कि legacy method में नया व्यवहार कहाँ होना चाहिए।
2. तय करें कि नए कोड को इनपुट के रूप में क्या चाहिए और यह क्या लौटाता है। host के fields में पहुँचने के बजाय arguments के रूप में पास किए सादे मानों को प्राथमिकता दें।
3. उस signature के साथ एक नया method लिखें, [test-driven development](https://en.wikipedia.org/wiki/Test-driven_development) या कम से कम इसके साथ लिखे tests का उपयोग करते हुए। अगर यह static या एक [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/) हो सकता है, तो इसे वैसा बनाएँ।
4. legacy कोड में नए method की एक कॉल डालें, इसे ज़रूरी मान पास करते हुए और इसके परिणाम का उपयोग करते हुए।
5. अभी के लिए legacy method के बाक़ी हिस्से को अकेला छोड़ दें।

प्रतिभागी हैं:

- **Host method**: मौजूदा, अपरीक्षित method जिसे नया व्यवहार चाहिए।
- **Sprout**: सारा नया तर्क रखने वाला नया method (या class), अपने आप में परखा हुआ।
- **कॉल स्थल**: host में वह अकेली पंक्ति जो sprout को बुलाती है।

**Sprout Class** तब उपयोग करें जब host class का एक test harness में बिल्कुल instance नहीं बनाया जा सकता, इसलिए उस पर एक नया method भी अपरीक्षणीय होगा। नया तर्क अपने constructor के साथ एक नई, छोटी class में जाता है, और host इसका एक instance बनाता या प्राप्त करता है। Feathers लागत स्वीकार करते हैं: एक sprout class अजीब दिख सकती है, ऐसा व्यवहार रखते हुए जो तर्कसंगत रूप से host का है। इसे स्वयं डिज़ाइन के बजाय एक बेहतर डिज़ाइन की ओर एक कदम के रूप में मानें।

## संरचना

```mermaid
flowchart TD
    Host["finalizeOrder() (legacy, untested)"] -->|"one new line"| Sprout["calculateLoyaltyPoints() (new, tested)"]
    Tests["Unit tests"] --> Sprout
    Host --> Old1["validate, promotions, stock, persistence (unchanged)"]
```

host method अपने पुराने चरण ठीक वैसे ही रखता है जैसे वे थे। इसके अंदर एकमात्र बदलाव sprout की एक कॉल और इसके परिणाम का उपयोग है। tests sprout का सीधे अभ्यास करते हैं, जो भी इनपुट वे चाहें, और उन्हें कभी host बनाने की ज़रूरत नहीं।

## उदाहरण

यहाँ बदलाव से पहले legacy method का प्रासंगिक टुकड़ा है।

```typescript
// order-service.ts (before, abridged)
export class OrderService {
  constructor(private readonly db: Database, private readonly broker: BrokerClient, private readonly config: AppConfig) {}

  async finalizeOrder(cartId: string): Promise<string> {
    const cart = await this.db.carts.load(cartId);
    const customer = await this.db.customers.load(cart.customerId);
    // ...80 lines of validation and promotions...
    const orderId = await this.db.orders.insert({ cart, customer, totalCents: cart.totalCents });
    // ...60 lines of stock reservation and events...
    return orderId;
  }
}
```

पहले, sprout। यह केवल सादा डेटा लेता है, इसलिए यह बिना निर्भरताओं वाला एक static method हो सकता है।

```typescript
// loyalty.ts
export type Tier = "standard" | "gold";

export interface PricedLine {
  sku: string;
  category: "merchandise" | "gift-card" | "shipping";
  lineTotalCents: number; // after promotions
}

export interface LoyaltyInput {
  lines: readonly PricedLine[];
  tier: Tier;
  isFirstOrder: boolean;
}

export const FIRST_ORDER_BONUS = 50;

export function calculateLoyaltyPoints({ lines, tier, isFirstOrder }: LoyaltyInput): number {
  const eligibleCents = lines
    .filter((line) => line.category === "merchandise")
    .reduce((sum, line) => sum + line.lineTotalCents, 0);
  const basePoints = Math.floor(eligibleCents / 100);
  const multiplier = tier === "gold" ? 2 : 1;
  return basePoints * multiplier + (isFirstOrder ? FIRST_ORDER_BONUS : 0);
}
```

फिर tests, फ़ंक्शन से पहले या उसके साथ लिखे गए। उनमें से कोई डेटाबेस नहीं छूता।

```typescript
// loyalty.test.ts
import { describe, it, expect } from "vitest";
import { calculateLoyaltyPoints, FIRST_ORDER_BONUS, type PricedLine } from "./loyalty.js";

const shoes: PricedLine = { sku: "SHOE-42", category: "merchandise", lineTotalCents: 8_999 };
const giftCard: PricedLine = { sku: "GIFT-50", category: "gift-card", lineTotalCents: 5_000 };
const shipping: PricedLine = { sku: "SHIP-STD", category: "shipping", lineTotalCents: 599 };

describe("calculateLoyaltyPoints", () => {
  it("awards one point per whole dollar of merchandise", () => {
    expect(calculateLoyaltyPoints({ lines: [shoes], tier: "standard", isFirstOrder: false })).toBe(89);
  });

  it("ignores gift cards and shipping", () => {
    expect(calculateLoyaltyPoints({ lines: [shoes, giftCard, shipping], tier: "standard", isFirstOrder: false })).toBe(89);
  });

  it("doubles points for gold members but not the first-order bonus", () => {
    expect(calculateLoyaltyPoints({ lines: [shoes], tier: "gold", isFirstOrder: true })).toBe(178 + FIRST_ORDER_BONUS);
  });

  it("awards only the bonus on a first order of gift cards", () => {
    expect(calculateLoyaltyPoints({ lines: [giftCard], tier: "standard", isFirstOrder: true })).toBe(FIRST_ORDER_BONUS);
  });
});
```

अंत में, legacy method में संपादन: कुछ पंक्तियाँ, सभी पढ़कर सत्यापित करने के लिए पर्याप्त सरल।

```typescript
// order-service.ts (after, abridged)
import { calculateLoyaltyPoints } from "./loyalty.js";

export class OrderService {
  constructor(private readonly db: Database, private readonly broker: BrokerClient, private readonly config: AppConfig) {}

  async finalizeOrder(cartId: string): Promise<string> {
    const cart = await this.db.carts.load(cartId);
    const customer = await this.db.customers.load(cart.customerId);
    // ...80 lines of validation and promotions, unchanged...
    const loyaltyPoints = calculateLoyaltyPoints({
      lines: cart.pricedLines,
      tier: customer.tier,
      isFirstOrder: customer.orderCount === 0,
    });
    const orderId = await this.db.orders.insert({ cart, customer, totalCents: cart.totalCents, loyaltyPoints });
    // ...60 lines of stock reservation and events, unchanged...
    return orderId;
  }
}
```

विकल्पों पर ध्यान दें। sprout पूरे `customer` के बजाय एक boolean के रूप में `isFirstOrder` प्राप्त करता है, इसलिए नियम इस पर निर्भर नहीं करता कि ग्राहक record कैसा दिखता है। यह एक निजी method के बजाय एक module-स्तरीय फ़ंक्शन है, क्योंकि एक अपरीक्षणीय class पर एक निजी method भी अपरीक्षणीय होगा; यह अपने सबसे हल्के TypeScript रूप में Sprout Class विचार है। एकमात्र चीज़ जो अपरीक्षित बची है वह wiring है: कि `finalizeOrder` सही lines पास करता है और परिणाम संग्रहीत करता है। उस wiring को नीरस रखें, और बाद में जब आप host खोलें तो इसे एक [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/) या एक integration test से कवर करें।

## कब उपयोग करें

- आपको एक अपरीक्षित method में व्यवहार का एक विशिष्ट, वर्णनीय टुकड़ा (एक गणना, एक validation नियम, एक रूपांतरण) जोड़ना है।
- host method या class को परीक्षण के तहत लाना स्वयं बदलाव से कहीं अधिक समय लेगा।
- नया व्यवहार ऐसे इनपुट और outputs के साथ व्यक्त किया जा सकता है जिन्हें पास करना और लौटाना आसान है।
- आप चाहते हैं कि नया नियम फिर से उपयोग योग्य हो या आसानी से स्थानांतरित हो जब legacy कोड अंततः पुनर्संरचित हो।
- host class एक test में बनाई जा सकती है लेकिन method एक भूलभुलैया है: एक method अंकुरित करें। host class नहीं बनाई जा सकती: एक class अंकुरित करें।

## कब उपयोग न करें

- host कोड के पहले से अच्छे tests हैं। तब इसे सीधे बदलें, साथ-साथ refactor करते हुए।
- बदलाव method में बुने मौजूदा व्यवहार का एक संशोधन है (उदाहरण के लिए, promotions कैसे जुड़ते हैं इसे बदलना), एक जोड़ नहीं। sprouting पुरानी पंक्तियों में फैले एक नियम को अलग नहीं कर सकता; [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/) और सावधान refactoring की ओर बढ़ें।
- नया व्यवहार एक मौजूदा method के पूरे से पहले या बाद होना चाहिए। [रैप मेथड](../रैप-मेथड/) उस मामले में बेहतर फिट है।
- sprout को host state के एक दर्जन arguments चाहिए होंगे। यह संकेत है कि आप ग़लत जगह काट रहे हैं; एक छोटा टुकड़ा या एक बेहतर [सीम](../सीम/) खोजें।
- host को कभी न सुधारने के कारण के रूप में। हमेशा sprouting एक बढ़ते, अपरीक्षित core के इर्द-गिर्द परखे फ़ंक्शनों का एक साफ़ घेरा उत्पन्न करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| नया तर्क पहले दिन से पूरी तरह परखा है | host method अपरीक्षित और अभी भी जोखिम भरा रहता है |
| पुराने कोड और नए कोड के बीच स्पष्ट अलगाव | व्यवहार जगहों में बँटा है, जो समग्र प्रवाह का अनुसरण कठिन बना सकता है |
| legacy method में बहुत छोटा, समीक्षा योग्य संपादन | स्वयं कॉल स्थल (कौन से मान पास होते हैं) असत्यापित है |
| नया कोड छोटे शुद्ध फ़ंक्शनों के रूप में निकलता है, फिर से उपयोग में आसान | sprout classes host के refactor होने तक अजीब डिज़ाइन विकल्पों जैसी दिख सकती हैं |
| अपरीक्षित ढेर में जोड़े बिना एक समय-सीमा पूरी करने देता है | यहीं रुकना और कभी legacy ऋण न चुकाना आसान है |

केंद्रीय तनाव अभी सुरक्षा और बाद में डिज़ाइन के बीच है। sprouting आपको आज “क्या नया नियम सही है?” का एक ईमानदार उत्तर देता है, और प्रश्न “क्या पुराना method सही है?” को स्थगित करता है। वह स्थगन समय के दबाव में ठीक है, बुद्धिमानी भी, जब तक आप हर sprout को एक पैर जमाने की जगह के रूप में मानते हैं। जब आपके पास अगली बार समय हो, तो आपके बनाए sprouts host पर [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) और [क्लास निकालें](../क्लास-निकालें/) के स्वाभाविक आरंभिक बिंदु हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **मान पास करें, host नहीं।** अगर sprout `this` या पूरा host object लेता है, तो यह host की अपरीक्षणीयता विरासत में लेता है। उसे जिन विशिष्ट fields की ज़रूरत है वे पास करें।
- **बदलने के बजाय परिणाम लौटाएँ।** एक sprout जो एक मान लौटाता है उसे परखना उससे आसान है जो reference द्वारा पास की गई संरचना में लिखता है।
- **इसे व्यावसायिक नियम के नाम पर रखें।** `calculateLoyaltyPoints` बताता है कि नियम क्या है; `processStep7` बताता है कि इसे कहाँ से काटा गया।
- **sprout को वहाँ रखें जहाँ यह होता है, host के बगल में नहीं।** एक loyalty नियम एक loyalty module में होता है, भले ही आज केवल order सर्विस इसे बुलाती हो।
- **कॉल स्थल की अतिरिक्त सावधानी से समीक्षा करें।** यह एक असुरक्षित बदलाव है। इस पर जोड़ी में काम करें या किसी से इसे धीरे पढ़वाएँ।
- **sprouting और [टेस्ट-ड्रिवन डेवलपमेंट](../टेस्ट-ड्रिवन-डेवलपमेंट/) साथ फिट होते हैं।** sprout स्पष्ट इनपुट वाला नया कोड है, पहले test लिखने की सबसे आसान संभव जगह।

## ज्ञात उपयोग

- फ़ेदर्स Sprout Method और Sprout Class को समय के दबाव में कोड बदलने की चार मुख्य तकनीकों में से दो के रूप में प्रस्तुत करते हैं, Wrap Method और Wrap Class के साथ।
- गिल्डेड रोज़ refactoring kata, एमिली बाश द्वारा कई भाषाओं में अनुरक्षित, आमतौर पर इसका अभ्यास करने के लिए उपयोग होता है: “Conjured items” आवश्यकता अक्सर बाक़ी कोड के refactor होने से पहले अंकुरित की जाती है।

## संबंधित पैटर्न

- [रैप मेथड](../रैप-मेथड/): एक मौजूदा method के बीच के बजाय उससे पहले या बाद व्यवहार जोड़ने की साथी तकनीक।
- [सीम](../सीम/): जो आप बनाते हैं जब आपको केवल नए कोड के बजाय स्वयं host परखना हो।
- [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/): बाद में refactor करते समय host के वर्तमान व्यवहार को स्थिर करता है।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): वह refactoring जो मौजूदा कोड को एक method से बाहर ले जाती है; Sprout Method नए कोड को अंदर जाने से पहले ही बाहर ले जाता है।
- [क्लास निकालें](../क्लास-निकालें/): जहाँ एक sprout class अक्सर host के refactor होने के बाद पहुँचती है।
- [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/): एक sprout के लिए आदर्श आकार।
- [बॉय स्काउट नियम](../बॉय-स्काउट-नियम/): sprouting एक जोखिम भरे पुनर्लेखन के बिना कोड को उससे थोड़ा बेहतर छोड़ने का एक तरीक़ा है जैसा आपने पाया।

## संदर्भ और आगे पढ़ने के लिए

- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004। अध्याय 6, “I Don't Have Much Time and I Have to Change It”। <https://www.informit.com/store/working-effectively-with-legacy-code-9780131177055>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। <https://martinfowler.com/books/refactoring.html>
- Kent Beck, *Test-Driven Development: By Example*, Addison-Wesley, 2002।
- Emily Bache, Gilded Rose Refactoring Kata। <https://github.com/emilybache/GildedRose-Refactoring-Kata>
- Nicolas Carlo, “The key points of Working Effectively with Legacy Code”, Understand Legacy Code। <https://understandlegacycode.com/blog/key-points-of-working-effectively-with-legacy-code/>
- Wikipedia, “Legacy code”। <https://en.wikipedia.org/wiki/Legacy_code>
