---
title: स्ट्रैटेजी
slug: स्ट्रैटेजी
category: object-oriented-design
kind: pattern
summary: अदल-बदल योग्य एल्गोरिद्म के एक परिवार को एक इंटरफ़ेस के पीछे परिभाषित करें ताकि उनका उपयोग करने वाला कोड यह जाने बिना कि वे कैसे काम करते हैं, रन टाइम पर उनमें से एक चुन सके।
aliases:
  - पॉलिसी
  - Policy
tags:
  - gof
  - behavioral
  - polymorphism
  - composition
related:
  - स्टेट
  - टेम्पलेट-मेथड
  - कमांड
  - डेकोरेटर
  - ओपन-क्लोज़्ड-सिद्धांत
  - इनहेरिटेंस-के-बजाय-कंपोज़िशन
  - कंडीशनल-लॉजिक-को-स्ट्रैटेजी-से-बदलें
  - हायर-ऑर्डर-फ़ंक्शन
---
# स्ट्रैटेजी

## सारांश

स्ट्रैटेजी किसी एल्गोरिद्म के हर रूप को एक साझा इंटरफ़ेस के पीछे उसके अपने ऑब्जेक्ट में रखती है, और एल्गोरिद्म की ज़रूरत वाले कोड (कॉन्टेक्स्ट) को उस रूप का रेफ़रेंस रखने देती है जो लागू होता है। व्यवहार बदलना एक बढ़ते `if`/`switch` ब्लॉक को संपादित करने के बजाय एक अलग ऑब्जेक्ट पास करने का मामला बन जाता है। TypeScript में, एक स्ट्रैटेजी अक्सर बस एक सोच-समझकर चुने गए टाइप वाला फ़ंक्शन होती है।

## अन्य नाम

पॉलिसी (Policy)। यह नाम [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) पुस्तक से आता है, जो Policy को उपनाम के रूप में सूचीबद्ध करती है; C++ डेवलपर “policy-based design” को भी जानते हैं, जो टेम्पलेट पर बना कंपाइल-समय का एक चचेरा भाई है।

## उद्देश्य

एल्गोरिद्म के एक परिवार को परिभाषित करना, हर एक को समाहित करना, और उन्हें अदल-बदल योग्य बनाना, ताकि एल्गोरिद्म उसका उपयोग करने वाले क्लाइंट से स्वतंत्र रूप से बदल सके। यह पुस्तक के अपने शब्दों के क़रीब है, और तीन दशक बाद भी अच्छी तरह टिका हुआ है।

## समस्या

किसी ऑनलाइन दुकान की चेकआउट सर्विस की कल्पना करें। उसे हर कार्ट के लिए एक शिपिंग कोटेशन चाहिए। पहली रिलीज़ में एक नियम था: एक समान $5.99। फिर व्यवसाय ने $75 से अधिक पर मुफ़्त शिपिंग जोड़ी। फिर भारी आइटम को वज़न-आधारित मूल्य निर्धारण चाहिए था। फिर एक प्रीमियम कैरियर को अपने API से एक लाइव कोटेशन चाहिए था, और मार्केटप्लेस टीम चाहती थी कि विक्रेता अपना नियम स्वयं चुनें।

फ़ंक्शन अब ऐसा दिखता है:

```typescript
async function quoteShipping(cart: Cart, method: string): Promise<number> {
  if (method === "flat") return cart.subtotalCents >= 7_500 ? 0 : 599;
  if (method === "weight") return 300 + Math.ceil(cart.weightGrams / 500) * 150;
  if (method === "express") {
    const res = await fetch(/* carrier API */ "...");
    // 40 lines of request building, parsing, and error handling
  }
  // ...and three more branches, each with its own edge cases
  throw new Error("unknown method");
}
```

हर नए नियम का मतलब है इस फ़ंक्शन को संपादित करना, हर शाखा को फिर से टेस्ट करना, और उन दूसरी टीमों के इर्द-गिर्द मर्ज करना जो भी इसे संपादित कर रही हैं। कैरियर इंटीग्रेशन HTTP सरोकारों को उस कोड में खींच लाता है जो क़ीमतों के बारे में होना चाहिए। समान दर के यूनिट टेस्ट को नेटवर्क शाखा से बचकर चलना पड़ता है। सबसे बुरा, उसी `method` स्ट्रिंग पर ऑर्डर पुष्टि ईमेल और एडमिन डैशबोर्ड में भी switch होता है, इसलिए हर नया नियम तीन जगहों को छूता है। यह [दोहराए गए स्विच](../दोहराए-गए-स्विच/) स्मेल है, और यह स्ट्रैटेजी का पारंपरिक प्रवेश द्वार है।

## संदर्भ और प्रभावी कारक

- **एल्गोरिद्म बदलते हैं, आसपास का वर्कफ़्लो नहीं।** चेकआउट को हमेशा एक कोटेशन, फिर एक कुल, फिर एक पेमेंट चाहिए। केवल कोटेशन का नियम बदलता है।
- **नए रूप आते रहते हैं।** प्रोडक्ट, सेल्स और पार्टनर नियम इतनी तेज़ी से बनाते हैं जितनी तेज़ी से आप कोर सर्विस रिलीज़ नहीं कर सकते।
- **रूपों की निर्भरताएँ अलग हैं।** एक को रेट टेबल चाहिए, दूसरे को एक HTTP क्लाइंट, तीसरे को कुछ भी नहीं। उन निर्भरताओं को एक फ़ंक्शन में मिलाना सब कुछ बनाना और टेस्ट करना कठिन बना देता है।
- **चुनाव रन टाइम पर होता है।** कॉन्फ़िगरेशन, ग्राहक, विक्रेता या एक प्रयोग तय करता है कि कौन-सा नियम लागू होगा।
- **कॉलर को परवाह नहीं होनी चाहिए।** चेकआउट फ़्लो को नहीं पता होना चाहिए कि कोई क़ीमत अंकगणित से आई या किसी रिमोट कॉल से।
- **इनडायरेक्शन की एक लागत है।** हर इंटरफ़ेस नाम देने, खोजने और पढ़ने के लिए एक और चीज़ है। दो स्थिर शाखाएँ शायद ही कभी एक को उचित ठहराती हैं।

## समाधान

बदलने वाले एल्गोरिद्म को एक इंटरफ़ेस के पीछे निकालें। हर रूप के लिए एक कार्यान्वयन लिखें। कॉन्टेक्स्ट को एक कार्यान्वयन का रेफ़रेंस दें (आमतौर पर उसके कंस्ट्रक्टर के ज़रिए, जो सादा [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) है) और उससे बदलने वाला चरण उस रेफ़रेंस को डेलिगेट करवाएँ। चुनाव सिस्टम के किनारे पर एक बार होता है, वर्कफ़्लो की हर शाखा में दोहराए जाने के बजाय।

प्रतिभागी हैं:

- **स्ट्रैटेजी**: सभी रूपों का साझा इंटरफ़ेस, उदाहरण के लिए `quote(cart)` मेथड वाला `ShippingStrategy`।
- **कंक्रीट स्ट्रैटेजी**: अलग-अलग एल्गोरिद्म, जैसे `FlatRateShipping` या `CarrierApiShipping`।
- **कॉन्टेक्स्ट**: वह ऑब्जेक्ट जो एक स्ट्रैटेजी का उपयोग करता है, जैसे `Checkout`। यह वर्कफ़्लो का मालिक है और बदलने वाले चरण के लिए स्ट्रैटेजी को कॉल करता है। यह स्ट्रैटेजी को ज़रूरी डेटा पास कर सकता है या स्वयं को पास कर सकता है ताकि स्ट्रैटेजी जो चाहिए वह खींच ले।
- **क्लाइंट** (या एक फ़ैक्टरी या रजिस्ट्री): तय करता है कि कॉन्टेक्स्ट को कौन-सी कंक्रीट स्ट्रैटेजी मिलेगी।

अंतर्निहित तंत्र [पॉलीमॉर्फ़िज़्म](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)) है: कॉन्टेक्स्ट एक मेथड कॉल करता है और उसके पीछे का ऑब्जेक्ट तय करता है कि क्या होगा। स्ट्रैटेजी [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/) का पाठ्यपुस्तकीय उदाहरण भी है। `Checkout` को `FlatRateCheckout` और `ExpressCheckout` में सबक्लास करने के बजाय, आप एक `Checkout` को अलग-अलग कोटेशन ऑब्जेक्ट के साथ जोड़ते हैं, और आप रन टाइम पर संयोजन बदल सकते हैं।

## संरचना

```mermaid
classDiagram
    class Checkout {
        -shipping: ShippingStrategy
        +total(cart) Promise~Total~
    }
    class ShippingStrategy {
        <<interface>>
        +quote(cart) Promise~Quote~
    }
    class FlatRateShipping {
        +quote(cart) Promise~Quote~
    }
    class WeightBasedShipping {
        +quote(cart) Promise~Quote~
    }
    class CarrierApiShipping {
        +quote(cart) Promise~Quote~
    }
    Checkout o--> ShippingStrategy : delegates to
    ShippingStrategy <|.. FlatRateShipping
    ShippingStrategy <|.. WeightBasedShipping
    ShippingStrategy <|.. CarrierApiShipping
```

`Checkout` कॉन्टेक्स्ट एक `ShippingStrategy` रखता है। जब वह कुल की गणना करता है तो वह उस स्ट्रैटेजी से एक कोटेशन माँगता है और अपने वर्कफ़्लो (टैक्स, राउंडिंग, कुल) के साथ आगे बढ़ता है। हर कंक्रीट स्ट्रैटेजी इंटरफ़ेस को अपने तरीके से लागू करती है और अपनी निर्भरताएँ लाती है। `Checkout` से तीर केवल इंटरफ़ेस की ओर इशारा करता है, इसलिए चौथी स्ट्रैटेजी जोड़ने से `Checkout` में कुछ नहीं बदलता, जो [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/) का काम है।

## उदाहरण

उदाहरण समस्या वाला शिपिंग डोमेन रखता है। स्ट्रैटेजी इंटरफ़ेस छोटा और एसिंक्रोनस है, क्योंकि एक रूप को नेटवर्क चाहिए और इंटरफ़ेस को सबसे माँग वाले रूप में फ़िट होना चाहिए।

```typescript
interface CartLine { sku: string; quantity: number; unitPriceCents: number; weightGrams: number }

interface Cart {
  lines: readonly CartLine[];
  destinationCountry: string;
}

interface ShippingQuote {
  amountCents: number;
  carrier: string;
  estimatedDays: number;
}

interface ShippingStrategy {
  readonly id: string;
  quote(cart: Cart): Promise<ShippingQuote>;
}

const subtotal = (cart: Cart) =>
  cart.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
const weight = (cart: Cart) =>
  cart.lines.reduce((sum, l) => sum + l.weightGrams * l.quantity, 0);

class FlatRateShipping implements ShippingStrategy {
  readonly id = "flat";
  constructor(private readonly feeCents: number, private readonly freeOverCents: number) {}

  async quote(cart: Cart): Promise<ShippingQuote> {
    const free = subtotal(cart) >= this.freeOverCents;
    return { amountCents: free ? 0 : this.feeCents, carrier: "postal", estimatedDays: 5 };
  }
}

class WeightBasedShipping implements ShippingStrategy {
  readonly id = "weight";
  constructor(private readonly baseCents: number, private readonly perHalfKiloCents: number) {}

  async quote(cart: Cart): Promise<ShippingQuote> {
    const units = Math.ceil(weight(cart) / 500);
    return { amountCents: this.baseCents + units * this.perHalfKiloCents, carrier: "ground", estimatedDays: 4 };
  }
}

class CarrierApiShipping implements ShippingStrategy {
  readonly id = "express";
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {}

  async quote(cart: Cart): Promise<ShippingQuote> {
    const response = await fetch(new URL("/v2/rates", this.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ country: cart.destinationCountry, grams: weight(cart) }),
      signal: AbortSignal.timeout(1_500),
    });
    if (!response.ok) throw new Error(`carrier rate request failed: ${response.status}`);
    const body = (await response.json()) as { price_cents: number; transit_days: number };
    return { amountCents: body.price_cents, carrier: "express-co", estimatedDays: body.transit_days };
  }
}
```

कॉन्टेक्स्ट वर्कफ़्लो जानता है और यह कुछ नहीं जानता कि कोटेशन कैसे बनते हैं:

```typescript
interface Total { subtotalCents: number; shippingCents: number; taxCents: number; totalCents: number }

class Checkout {
  constructor(private readonly shipping: ShippingStrategy, private readonly taxRate: number) {}

  async total(cart: Cart): Promise<Total> {
    const subtotalCents = subtotal(cart);
    const { amountCents: shippingCents } = await this.shipping.quote(cart);
    const taxCents = Math.round((subtotalCents + shippingCents) * this.taxRate);
    return { subtotalCents, shippingCents, taxCents, totalCents: subtotalCents + shippingCents + taxCents };
  }
}
```

चुनाव किनारे पर एक बार होता है। एक रजिस्ट्री ग्राहक के चुनाव को एक स्ट्रैटेजी से मैप करती है, इसलिए स्ट्रिंग `"express"` की व्याख्या ठीक एक जगह होती है:

```typescript
const strategies = new Map<string, ShippingStrategy>(
  [
    new FlatRateShipping(599, 7_500),
    new WeightBasedShipping(300, 150),
    new CarrierApiShipping("https://rates.express-co.example", "secret-from-config"),
  ].map((s) => [s.id, s]),
);

function checkoutFor(methodId: string): Checkout {
  const strategy = strategies.get(methodId);
  if (!strategy) throw new Error(`Unknown shipping method: ${methodId}`);
  return new Checkout(strategy, 0.08);
}

const cart: Cart = {
  destinationCountry: "US",
  lines: [{ sku: "KETTLE-01", quantity: 1, unitPriceCents: 4_999, weightGrams: 1_200 }],
};

const total = await checkoutFor("weight").total(cart);
console.log(total); // { subtotalCents: 4999, shippingCents: 750, taxCents: 460, totalCents: 6209 }
```

चूँकि TypeScript फ़ंक्शन एक वैल्यू है, इसलिए आपको हमेशा क्लासों की ज़रूरत नहीं होती। जब किसी स्ट्रैटेजी में कोई स्टेट नहीं और एक ऑपरेशन हो, तो एक फ़ंक्शन टाइप उसी पैटर्न का हल्का रूप है, और कॉलबैक लेने वाला हर [हायर-ऑर्डर फ़ंक्शन](https://en.wikipedia.org/wiki/Higher-order_function) इसी का उपयोग कर रहा है:

```typescript
type SortStrategy = (a: CartLine, b: CartLine) => number;

const byPrice: SortStrategy = (a, b) => a.unitPriceCents - b.unitPriceCents;
const byWeight: SortStrategy = (a, b) => b.weightGrams - a.weightGrams;

// Pack heaviest items first; show cheapest first on the receipt.
const packingOrder = cart.lines.toSorted(byWeight);
const receiptOrder = cart.lines.toSorted(byPrice);
```

टेस्ट भी सरल हो जाते हैं। `Checkout` को दो पंक्तियों की एक नकली स्ट्रैटेजी के साथ और बिना नेटवर्क के टेस्ट किया जा सकता है, और हर कंक्रीट स्ट्रैटेजी को चेकआउट के बिना अकेले टेस्ट किया जा सकता है:

```typescript
const fixed: ShippingStrategy = { id: "test", quote: async () => ({ amountCents: 1_000, carrier: "test", estimatedDays: 1 }) };
const result = await new Checkout(fixed, 0.1).total(cart);
// result.totalCents === Math.round(4_999 + 1_000 + 599.9) === 6599
```

## कब उपयोग करें

- आपके पास एक एल्गोरिद्म के कई रूप हैं (मूल्य निर्धारण, सॉर्टिंग, रूटिंग, रीट्राई नीति, कम्प्रेशन, ऑथेंटिकेशन) और सेट बढ़ रहा है।
- किसी टाइप कोड या मोड स्ट्रिंग पर एक शर्त एल्गोरिद्म तय करती है, और वही शर्त कई जगहों पर दिखती है।
- रूपों की निर्भरताएँ अलग हैं, और आप चाहते हैं कि हर एक अकेले बनाया और टेस्ट किया जा सके।
- एल्गोरिद्म को रन टाइम पर चुना या बदला जाना चाहिए, कॉन्फ़िगरेशन, उपयोगकर्ता इनपुट, एक टेनेंट सेटिंग या एक प्रयोग से।
- आप चाहते हैं कि थर्ड पार्टी या दूसरी टीमें आपके कोर कोड को संपादित किए बिना रूप जोड़ें (एक प्लगइन बिंदु)।
- संबंधित क्लासों का एक परिवार केवल एक व्यवहार में अलग है; उन्हें एक क्लास और स्ट्रैटेजी में समेट दें।

## कब उपयोग न करें

- दो रूप हैं और तीसरे का कोई संकेत नहीं। एक `if` एक इंटरफ़ेस, दो क्लासों और एक रजिस्ट्री से अधिक स्पष्ट है। [तीन का नियम](../तीन-का-नियम/) की प्रतीक्षा करें।
- रूपों को बेहद अलग इनपुट चाहिए। अगर `quote` को हर रूप के लिए एक अलग आर्गुमेंट सूची चाहिए, तो एब्स्ट्रैक्शन नकली है और कॉलर अंततः वैसे भी स्ट्रैटेजी की टाइप-जाँच करेंगे।
- व्यवहार को ऑब्जेक्ट की अपनी स्टेट बदलने के साथ स्वचालित रूप से बदलना चाहिए। वह [स्टेट](../स्टेट/) है, जहाँ ऑब्जेक्ट अपना व्यवहार स्वयं बदलता है; स्ट्रैटेजी के साथ, क्लाइंट चुनता है।
- एक तय ढाँचे का केवल एक चरण बदलता है और रूप स्वाभाविक रूप से सबक्लास हैं। [टेम्पलेट मेथड](../टेम्पलेट-मेथड/) इनहेरिटेंस की क़ीमत पर सरल हो सकता है।
- बदलाव अटकलबाज़ी है। उन एल्गोरिद्म के लिए स्ट्रैटेजी इंटरफ़ेस बनाना जिन्हें बदलने के लिए किसी ने कहा ही नहीं, [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| दोहराई गई शर्तें हटाती है; हर रूप एक जगह रहता है | अधिक टाइप और फ़ाइलें; ऊपर से नीचे पढ़कर प्रवाह समझना कठिन है |
| कॉन्टेक्स्ट को संपादित किए बिना नए रूप जोड़े जाते हैं | क्लाइंट को एक चुनने के लिए रूपों के बारे में पर्याप्त जानना होता है |
| हर रूप छोटा, केंद्रित और अकेले यूनिट-टेस्ट योग्य है | इंटरफ़ेस को हर रूप के अनुकूल होना चाहिए, इसलिए वह बहुत चौड़ा या बहुत अस्पष्ट हो सकता है |
| व्यवहार रन टाइम पर बदला और दूसरे ऑब्जेक्ट के साथ जोड़ा जा सकता है | उन स्ट्रैटेजी को पास किया गया डेटा जिन्हें उसकी ज़रूरत नहीं, या कॉन्टेक्स्ट में वापस पहुँचने वाली स्ट्रैटेजी, कपलिंग जोड़ते हैं |
| कॉन्टेक्स्ट के टेस्ट असली निर्भरताओं के बजाय मामूली नकली का उपयोग करते हैं | इनडायरेक्शन के कारण “go to definition” चलने वाले कोड के बजाय एक इंटरफ़ेस पर पहुँचता है |

केंद्रीय तनाव लचीलेपन और सीधेपन के बीच है। एक `switch` स्टेटमेंट हर नियम एक स्क्रीन पर दिखाता है, जो तब सुखद है जब तीन स्थिर नियम हों और तब दर्दनाक जब चार टीमों के मालिकाने वाले बारह हों। स्ट्रैटेजी उस एक पठनीय जगह के बदले कई छोटी, अलग जगहें देती है जिनके बीच एक साफ़ सीमा होती है। यह सौदा तब करें जब बदलाव वास्तविक और बार-बार हो, इंटरफ़ेस को उतना संकीर्ण रखें जितना सबसे कठिन रूप अनुमति दे, और चुनाव के लॉजिक को एक स्पष्ट जगह रखें ताकि पाठक अब भी ढूँढ सकें कि कौन-सी स्ट्रैटेजी चलती है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **तय करें कि डेटा कैसे बहता है।** या तो कॉन्टेक्स्ट हर कॉल को ज़रूरी डेटा पास करता है (सरल, अलग, लेकिन सिग्नेचर को हर रूप में फ़िट होना चाहिए) या वह स्वयं को पास करता है ताकि स्ट्रैटेजी डेटा खींच सकें (लचीला, लेकिन स्ट्रैटेजी को कॉन्टेक्स्ट से जोड़ता है)। डेटा पास करना पसंद करें; दूसरे तरीके का सहारा तभी लें जब रूपों को बहुत अलग उपसमुच्चय चाहिए।
- **एक-मेथड, स्टेटलेस स्ट्रैटेजी के लिए फ़ंक्शन को प्राथमिकता दें।** एक `type Comparator = (a, b) => number` बिना औपचारिकता की एक स्ट्रैटेजी है। जब किसी स्ट्रैटेजी को कॉन्फ़िगरेशन, कई मेथड या एक पहचान (जैसे ऊपर `id`) चाहिए, तब क्लासों या ऑब्जेक्ट पर स्विच करें।
- **जब एक समझदार डिफ़ॉल्ट हो तो स्ट्रैटेजी को वैकल्पिक बनाएँ।** डिफ़ॉल्ट स्ट्रैटेजी वाला कॉन्टेक्स्ट उपयोग में आसान है और फिर भी बदलने के लिए खुला है। एक [नल ऑब्जेक्ट](../नल-ऑब्जेक्ट/) स्ट्रैटेजी (उदाहरण के लिए, “कोई छूट नहीं”) अक्सर एक नलेबल जाँच हटा देती है।
- **चुनाव को एक जगह रखें।** एक `Map` रजिस्ट्री, एक फ़ैक्टरी, या आपका डिपेंडेंसी इंजेक्शन कंटेनर कॉन्फ़िगरेशन से स्ट्रैटेजी तक की मैपिंग का मालिक होना चाहिए। अगर आपको कॉन्टेक्स्ट में `instanceof FlatRateShipping` मिलता है, तो एब्स्ट्रैक्शन लीक हो गया है।
- **सेट को जानबूझकर बंद या खुला रखने के लिए टाइप सिस्टम का उपयोग करें।** अगर रूप आपके स्वामित्व वाला एक बंद सेट हैं, तो स्ट्रिंग लिटरल का एक यूनियन और एक `Record<ShippingMethodId, ShippingStrategy>` कंपाइलर से गायब स्ट्रैटेजी को चिह्नित करवाता है। अगर बाहरी कोड को रूप जोड़ने चाहिए, तो इसके बजाय इंटरफ़ेस और एक रजिस्ट्रेशन फ़ंक्शन उजागर करें।
- **स्टेटलेस स्ट्रैटेजी साझा की जा सकती हैं।** एक अकेला इंस्टेंस हर कॉन्टेक्स्ट और हर रिक्वेस्ट की सेवा कर सकता है। परिवर्तनशील स्टेट वाली स्ट्रैटेजी को समवर्ती रिक्वेस्ट में साझा नहीं किया जाना चाहिए।
- **दोनों ओर टेस्ट करें।** हर कंक्रीट स्ट्रैटेजी को एक शुद्ध इकाई के रूप में टेस्ट करें, कॉन्टेक्स्ट को एक नकली स्ट्रैटेजी के साथ टेस्ट करें, और असली वायरिंग चलाने वाला एक इंटीग्रेशन टेस्ट रखें।
- **रीफ़ैक्टरिंग से पहुँचें।** आपको शायद ही कभी स्ट्रैटेजी से शुरू करने की ज़रूरत होती है। [कंडीशनल लॉजिक को स्ट्रैटेजी से बदलें](../कंडीशनल-लॉजिक-को-स्ट्रैटेजी-से-बदलें/) और [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/) `switch` से पैटर्न तक का सुरक्षित, चरणबद्ध रास्ता बताते हैं।

## ज्ञात उपयोग

- JavaScript का `Array.prototype.sort` और Java का `Collections.sort` एक तुलना फ़ंक्शन या `Comparator` लेते हैं, जो व्यवहार में सबसे व्यापक रूप से उपयोग की जाने वाली स्ट्रैटेजी है।
- .NET कलेक्शन क्रम और समानता बदलने के लिए `IComparer<T>` और `IEqualityComparer<T>` कार्यान्वयन स्वीकार करते हैं।
- Node.js ऑथेंटिकेशन मिडलवेयर Passport.js अपने ऑथेंटिकेशन तंत्रों को “strategies” कहता है और हर प्रोवाइडर (लोकल पासवर्ड, OAuth, SAML, आदि) के लिए एक लोड करता है।
- Java का `java.util.concurrent.ThreadPoolExecutor` एक `RejectedExecutionHandler` लेता है जो तय करता है कि पूल भर जाने पर क्या होगा।
- Java AWT और Swing कंटेनर कंपोनेंट की स्थिति तय करने का काम एक `LayoutManager` को सौंपते हैं, जो लेआउट के लिए एक स्ट्रैटेजी है।
- Design Patterns पुस्तक अपने प्रेरक उदाहरण के रूप में ET++ और InterViews टूलकिट में लाइन-ब्रेकिंग स्ट्रैटेजी का हवाला देती है।

## संबंधित पैटर्न

- [स्टेट](../स्टेट/): वही संरचना, लेकिन ऑब्जेक्ट अपनी स्टेट बदलने के साथ अपना व्यवहार स्वयं बदलता है; स्ट्रैटेजी के साथ, क्लाइंट चुनता है।
- [टेम्पलेट मेथड](../टेम्पलेट-मेथड/): इनहेरिटेंस के ज़रिए किसी एल्गोरिद्म का हिस्सा बदलता है; स्ट्रैटेजी कंपोज़िशन के ज़रिए पूरा एल्गोरिद्म बदलती है।
- [कमांड](../कमांड/): यह भी व्यवहार को एक ऑब्जेक्ट में लपेटता है, लेकिन एल्गोरिद्म में से चुनने के लिए नहीं, बल्कि बाद में किसी कार्रवाई की रिक्वेस्ट करने, उसे कतार में रखने या पूर्ववत करने के लिए।
- [डेकोरेटर](../डेकोरेटर/): किसी ऑब्जेक्ट को लपेटकर उसकी “त्वचा” बदलता है; स्ट्रैटेजी एक भीतरी हिस्सा बदलकर उसकी “अंतड़ियाँ” बदलती है (Design Patterns पुस्तक का अपना अंतर)।
- [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/): स्ट्रैटेजी किसी मॉड्यूल को विस्तार के लिए खुला और संशोधन के लिए बंद रखने के सबसे सीधे तरीकों में से एक है।
- [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/): वह डिज़ाइन सिद्धांत जिसे स्ट्रैटेजी व्यवहार में लाती है।
- [कंडीशनल लॉजिक को स्ट्रैटेजी से बदलें](../कंडीशनल-लॉजिक-को-स्ट्रैटेजी-से-बदलें/): वह रीफ़ैक्टरिंग जो मौजूदा कोड में पैटर्न लाती है।
- [हायर-ऑर्डर फ़ंक्शन](../हायर-ऑर्डर-फ़ंक्शन/): स्ट्रैटेजी का फ़ंक्शनल रूप, जहाँ एल्गोरिद्म बस एक फ़ंक्शन आर्गुमेंट है।

## संदर्भ और आगे पढ़ने के लिए

- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Strategy की मूल कैटलॉग प्रविष्टि।
- Eric Freeman और Elisabeth Robson, *Head First Design Patterns*, दूसरा संस्करण, O'Reilly Media, 2020। अध्याय 1 Strategy के ज़रिए डिज़ाइन पैटर्न का परिचय देता है।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। “Replace Conditional with Polymorphism” देखें। <https://martinfowler.com/books/refactoring.html>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। “Replace Conditional Logic with Strategy” देखें।
- Joshua Bloch, *Effective Java*, दूसरा संस्करण, Addison-Wesley, 2008, आइटम 21, “Use function objects to represent strategies”।
- Peter Norvig, “Design Patterns in Dynamic Languages”, 1996। दिखाता है कि फ़र्स्ट-क्लास फ़ंक्शन Strategy सहित कई पैटर्न को लगभग अदृश्य कैसे बना देते हैं। <https://norvig.com/design-patterns/>
- Refactoring.Guru, “Strategy”। <https://refactoring.guru/design-patterns/strategy>
- Wikipedia, “Strategy pattern”। <https://en.wikipedia.org/wiki/Strategy_pattern>
