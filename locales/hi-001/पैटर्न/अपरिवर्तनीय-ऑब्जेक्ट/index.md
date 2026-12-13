---
title: अपरिवर्तनीय ऑब्जेक्ट
slug: अपरिवर्तनीय-ऑब्जेक्ट
category: object-oriented-design
kind: pattern
summary: ऐसे ऑब्जेक्ट बनाएँ जिनकी स्टेट निर्माण पर तय हो जाती है और ऐसे ऑपरेशन उजागर करें जो पुराने को बदलने के बजाय नए ऑब्जेक्ट लौटाते हैं, ताकि कोई भी रेफ़रेंस सुरक्षित रूप से साझा किया जा सके।
aliases:
  - इम्यूटेबल
  - अपरिवर्तनीय ऑब्जेक्ट
  - Immutable
  - Unchangeable object
tags:
  - immutability
  - concurrency
  - value-semantics
  - functional
related:
  - वैल्यू-ऑब्जेक्ट
  - प्राइवेट-क्लास-डेटा
  - कॉपी-ऑन-राइट
  - बिल्डर
  - प्योर-फ़ंक्शन
  - परिवर्तनशील-डेटा
  - साझा-परिवर्तनशील-स्टेट
  - रेफ़रेंस-को-वैल्यू-में-बदलें
---
# अपरिवर्तनीय ऑब्जेक्ट

## सारांश

एक [इम्यूटेबल ऑब्जेक्ट](https://en.wikipedia.org/wiki/Immutable_object) बनने के बाद बदल नहीं सकता। इसका कंस्ट्रक्टर सब कुछ सत्यापित और सेट करता है, इसमें कोई सेटर नहीं होते, और हर ऑपरेशन जो एक संशोधन जैसा दिखता है एक नया ऑब्जेक्ट लौटाता है जबकि मूल वैसा ही रहता है। चूँकि आपके नीचे कुछ भी बदल नहीं सकता, एक इम्यूटेबल ऑब्जेक्ट फ़ंक्शन, थ्रेड, कैश और एसिंक्रोनस कॉलबैक के बीच बिना कॉपी, लॉक या रक्षात्मक कोड के साझा किया जा सकता है।

## अन्य नाम

इम्यूटेबल (Immutable), अपरिवर्तनीय ऑब्जेक्ट (Unchangeable object)। फ़ंक्शनल प्रोग्रामिंग में, इम्यूटेबल वैल्यू डिफ़ॉल्ट हैं और इस विचार को शायद ही किसी नाम की ज़रूरत होती है।

## उद्देश्य

किसी ऑब्जेक्ट की स्टेट को उसके पूरे जीवनकाल के लिए तय करना ताकि उसके बारे में तर्क करना, उसे साझा करना और कैश करना सभी तुच्छ रूप से सुरक्षित हों, और ताकि हर मान्य ऑब्जेक्ट हमेशा मान्य रहे।

## समस्या

एक ऑनलाइन दुकान का चेकआउट पेज एक `Order` ऑब्जेक्ट रखता है। जब ग्राहक “Pay” क्लिक करता है, तो पेज ऑर्डर को एक पेमेंट सर्विस को पास करता है, जो कुल पढ़ती है, पेमेंट प्रोवाइडर को कॉल करती है, और प्रोवाइडर के उत्तर देने के बाद, ऑर्डर की पंक्तियों का उपयोग करके एक रसीद लिखती है।

`Order` परिवर्तनशील है। जब पेमेंट कॉल चल रही होती है, ग्राहक, अधीर होकर, उसी पेज स्टेट से सिंक किए गए एक दूसरे टैब में एक मात्रा बदलता है। पेज उसी `Order` इंस्टेंस को उसी जगह अपडेट करता है। प्रोवाइडर ने $43.19 अधिकृत किए, लेकिन await के बाद बदली गई पंक्तियों से बनी रसीद $56.24 मूल्य के आइटम सूचीबद्ध करती है। सपोर्ट को एक टिकट मिलता है, वित्त को एक मिलान बेमेल मिलता है, और कोई इसे दोहरा नहीं सकता क्योंकि यह समय पर निर्भर करता है।

बग का यही परिवार कई रूपों में दिखता है:

- एक फ़ंक्शन एक ऑब्जेक्ट से कुंजीबद्ध गणना की गई क़ीमत कैश करता है, और कैश होने के बाद कोई ऑब्जेक्ट बदल देता है।
- एक कॉन्फ़िगरेशन ऑब्जेक्ट दो सर्विस को पास किया जाता है; एक उसे अपने उपयोग के लिए “समायोजित” करती है और चुपचाप दूसरी का व्यवहार बदल देती है।
- एक अपॉइंटमेंट में संग्रहीत एक `Date` एक हेल्पर को पास किया जाता है जो उस पर `setHours` कॉल करता है, और अपॉइंटमेंट खिसक जाता है।
- प्रवेश पर अपने इनपुट को सत्यापित करने वाला एक मेथड विफल हो जाता है क्योंकि कॉलर सत्यापन के बाद इनपुट बदल देता है।

एक परिवर्तनशील दुनिया में, हर सुधार कहीं एक रक्षात्मक कॉपी है। एक कॉपी चूकना बग को फिर से ले आता है।

## संदर्भ और प्रभावी कारक

- **साझा करना हर जगह है।** रेफ़रेंस कैश, इवेंट पेलोड, लॉग, async कॉलबैक और दूसरे थ्रेड में बहते हैं। हर धारक मानता है कि उसकी रखी वैल्यू वहीं टिकी रहती है।
- **एसिंक्रोनस कोड आपस में गुँथता है।** सिंगल-थ्रेडेड JavaScript भी हर `await` पर दूसरा कोड चलाता है, इसलिए “इसे कोई और नहीं छू रहा” शायद ही देर तक सच रहता है।
- **इनवेरिएंट हमेशा बने रहने चाहिए।** एक ऐसा ऑर्डर जिसका कुल ऋणात्मक हो या जिसकी मुद्रा मिश्रित हो, असंभव होना चाहिए, केवल असंभावित नहीं।
- **बदलाव फिर भी व्यक्त करना पड़ता है।** उपयोगकर्ता कार्ट संपादित करते हैं और क़ीमतें बदलती हैं, इसलिए आपको “यह, लेकिन अलग” वर्णन करने का एक सस्ता तरीका चाहिए।
- **एलोकेशन मुफ़्त नहीं है।** हर बदलाव पर एक नया ऑब्जेक्ट बनाना मेमोरी और समय लेता है, जो गर्म लूप और विशाल कलेक्शन में मायने रखता है।
- **भाषा सपोर्ट अलग-अलग है।** TypeScript का `readonly` केवल कंपाइल-समय और उथला है; `Object.freeze` रन टाइम पर काम करता है, फिर भी वह भी उथला है।

## समाधान

क्लास को ऐसे डिज़ाइन करें कि उसकी स्टेट एक बार सेट हो और फिर कभी नहीं:

1. हर फ़ील्ड को रीड-ओनली बनाएँ, और कलेक्शन या ऑब्जेक्ट रखने वाले फ़ील्ड में भी इम्यूटेबल ही रखें।
2. कंस्ट्रक्टर (या एक स्टैटिक फ़ैक्टरी) में सब कुछ सत्यापित करें, ताकि मौजूद इंस्टेंस मान्य हो।
3. कोई सेटर न दें। हर उस बदलाव के लिए जिसकी कॉलर को ज़रूरत हो सकती है, एक ऐसा मेथड दें जो वह बदलाव लागू किया हुआ एक नया इंस्टेंस लौटाए, अक्सर `withX`, `plus` या `adding` नाम का।
4. आते समय परिवर्तनशील इनपुट कॉपी करें, और जाते समय कभी किसी परिवर्तनशील चीज़ का रेफ़रेंस न सौंपें।
5. वैकल्पिक रूप से रन टाइम पर इंस्टेंस को फ़्रीज़ करें और ऐसी सबक्लासिंग रोकें जो परिवर्तनशील स्टेट जोड़ सके।

पुराने इंस्टेंस मान्य और अपरिवर्तित रहते हैं। जिस कोड को नई स्टेट चाहिए वह नए रेफ़रेंस का उपयोग करता है; पुराना रेफ़रेंस रखने वाला कोड एक सुसंगत स्नैपशॉट रखता है। नए इंस्टेंस पुराने के साथ अपरिवर्तित हिस्से साझा कर सकते हैं (संरचनात्मक साझेदारी), जो “कॉपी” की लागत कम रखता है।

प्रतिभागी:

- **इम्यूटेबल क्लास**: स्टेट रखती है और क्वेरी तथा व्युत्पत्ति मेथड उजागर करती है।
- **फ़ैक्टरी या कंस्ट्रक्टर**: एकमात्र द्वार जहाँ स्टेट सत्यापित और सेट होती है।
- **व्युत्पत्ति मेथड**: नए इंस्टेंस लौटाते हैं जो पुराने के अपरिवर्तित हिस्सों का पुनः उपयोग करते हैं।
- **क्लाइंट**: रेफ़रेंस रखते हैं और नया संस्करण चाहने पर उन्हें बदल देते हैं।

एक इम्यूटेबल ऑब्जेक्ट अपने आप एक [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) नहीं है। एक वैल्यू ऑब्जेक्ट अपनी सामग्री पर समानता से परिभाषित होता है और उसकी कोई पहचान नहीं होती; उसे इम्यूटेबल होना चाहिए। एक इम्यूटेबल ऑब्जेक्ट फिर भी एक पहचान रख सकता है, जैसे नीचे ऑर्डर ID, और एक बदलती एंटिटी के एक संस्करण को दर्शा सकता है।

## संरचना

```mermaid
classDiagram
    class Order {
        +id: string
        +lines: readonly OrderLine[]
        +discountPercent: number
        +create(id, currency)$ Order
        +withLine(sku, quantity, unitPrice) Order
        +withoutSku(sku) Order
        +withDiscount(percent) Order
        +subtotal Money
        +total Money
    }
    class OrderLine {
        +sku: string
        +quantity: number
        +unitPrice: Money
    }
    class Money {
        +cents: number
        +currency: Currency
        +plus(other) Money
        +times(factor) Money
    }
    Order "1" o-- "*" OrderLine : shares unchanged lines
    OrderLine --> Money
    Order ..> Order : with... returns new instance
```

हर तीर एक इम्यूटेबल टाइप की ओर इशारा करता है। `Order` पर व्युत्पत्ति मेथड एक नया `Order` लौटाते हैं जो अछूते `OrderLine` ऑब्जेक्ट अपने पूर्ववर्ती के साथ साझा करता है। एक ऑर्डर के दो संस्करण साथ रह सकते हैं, और कोई भी दूसरे को प्रभावित नहीं कर सकता।

## उदाहरण

```typescript
type Currency = "USD" | "EUR" | "GBP";

class Money {
  private constructor(readonly cents: number, readonly currency: Currency) {
    Object.freeze(this);
  }

  static of(cents: number, currency: Currency): Money {
    if (!Number.isSafeInteger(cents)) throw new RangeError(`cents must be an integer, got ${cents}`);
    return new Money(cents, currency);
  }

  plus(other: Money): Money {
    if (other.currency !== this.currency) throw new Error(`cannot add ${other.currency} to ${this.currency}`);
    return new Money(this.cents + other.cents, this.currency);
  }

  times(factor: number): Money {
    return new Money(Math.round(this.cents * factor), this.currency);
  }

  equals(other: Money): boolean {
    return this.cents === other.cents && this.currency === other.currency;
  }

  toString(): string {
    return `${(this.cents / 100).toFixed(2)} ${this.currency}`;
  }
}

interface OrderLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPrice: Money;
}

class Order {
  private constructor(
    readonly id: string,
    readonly currency: Currency,
    readonly lines: readonly OrderLine[],
    readonly discountPercent: number,
  ) {
    Object.freeze(this);
  }

  static create(id: string, currency: Currency): Order {
    return new Order(id, currency, Object.freeze([]), 0);
  }

  withLine(sku: string, quantity: number, unitPrice: Money): Order {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError("quantity must be a positive integer");
    if (unitPrice.currency !== this.currency) throw new Error("line currency must match order currency");
    const existing = this.lines.find((l) => l.sku === sku);
    const line: OrderLine = Object.freeze({ sku, quantity: (existing?.quantity ?? 0) + quantity, unitPrice });
    const lines = existing
      ? this.lines.map((l) => (l === existing ? line : l)) // untouched lines are shared, not copied
      : [...this.lines, line];
    return new Order(this.id, this.currency, Object.freeze(lines), this.discountPercent);
  }

  withoutSku(sku: string): Order {
    const lines = Object.freeze(this.lines.filter((l) => l.sku !== sku));
    return new Order(this.id, this.currency, lines, this.discountPercent);
  }

  withDiscount(percent: number): Order {
    if (percent < 0 || percent > 100) throw new RangeError("discount must be between 0 and 100");
    return new Order(this.id, this.currency, this.lines, percent);
  }

  get subtotal(): Money {
    return this.lines.reduce(
      (sum, l) => sum.plus(l.unitPrice.times(l.quantity)),
      Money.of(0, this.currency),
    );
  }

  get total(): Money {
    return this.subtotal.times(1 - this.discountPercent / 100);
  }
}
```

समस्या वाला चेकआउट फ़्लो अब काम करता है, भुगतान लंबित रहते ग्राहक चाहे कुछ भी करे:

```typescript
interface PaymentService {
  authorize(orderId: string, amount: Money): Promise<{ authorizationId: string }>;
}

async function checkout(order: Order, payments: PaymentService) {
  const { authorizationId } = await payments.authorize(order.id, order.total);
  // After the await, "order" is exactly what was authorized.
  return {
    authorizationId,
    receipt: order.lines.map((l) => `${l.quantity} x ${l.sku} @ ${l.unitPrice}`),
    charged: order.total.toString(),
  };
}

const usd = (cents: number) => Money.of(cents, "USD");

const submitted = Order.create("ord_5521", "USD")
  .withLine("MUG-12OZ", 2, usd(1_450))
  .withLine("BEANS-1LB", 1, usd(1_899))
  .withDiscount(10);

const fakePayments: PaymentService = {
  authorize: async () => ({ authorizationId: "auth_9f2c" }),
};

const pending = checkout(submitted, fakePayments);
const edited = submitted.withLine("MUG-12OZ", 1, usd(1_450)); // the customer keeps editing

const result = await pending;
console.log(result.charged);           // "43.19 USD"
console.log(edited.total.toString());  // "56.24 USD", a different version, untouched by checkout
console.log(submitted.lines === edited.lines); // false
console.log(submitted.lines[1] === edited.lines[1]); // true: the beans line is shared
```

पेज स्टेट जो भी `Order` वर्तमान है उसे रखती है और हर संपादन पर उसे बदल देती है। React और Redux जैसे फ़्रेमवर्क ठीक इसी पर निर्भर करते हैं: एक बदला हुआ रेफ़रेंस का मतलब बदला हुआ डेटा है, इसलिए एक सस्ता `===` जाँच एक गहरी तुलना की जगह लेता है।

## कब उपयोग करें

- व्यापक रूप से साझा की जाने वाली वैल्यू: पैसा, तिथियाँ और समय, पहचानकर्ता, कॉन्फ़िगरेशन, रिक्वेस्ट और इवेंट पेलोड।
- एसिंक्रोनस सीमाओं, थ्रेड या वर्कर को पार करने वाला डेटा, जहाँ गुँथा हुआ बदलाव एक रेस होगा।
- मैप और सेट में कुंजियाँ, और कैश तथा [मेमोइज़ेशन](https://en.wikipedia.org/wiki/Memoization) के इनपुट, जो कुंजियाँ बदलने पर टूट जाते हैं।
- ऐसे इनवेरिएंट वाले डोमेन टाइप जिन्हें आप ऑब्जेक्ट के पूरे जीवन के लिए गारंटीकृत चाहते हैं।
- स्टेट प्रबंधन जहाँ आपको इतिहास, अनडू, स्नैपशॉट, या रेफ़रेंस द्वारा सस्ता बदलाव पता लगाना चाहिए।
- पब्लिक API टाइप, जहाँ आप भरोसा नहीं कर सकते कि कॉलर आपके सौंपे गए को नहीं बदलेंगे।

## कब उपयोग न करें

- गर्म रास्तों में बड़ी, बार-बार अपडेट होने वाली संरचनाएँ (एक कण सिमुलेशन, एक पिक्सेल बफ़र, एक मैट्रिक्स सॉल्वर), जहाँ हर बदलाव पर एलोकेशन रन टाइम पर हावी होता है और डेटा कभी एक मालिक को नहीं छोड़ता।
- ऐसे ऑब्जेक्ट जिनका पूरा उद्देश्य एक मालिक के तहत उसी जगह बदलना है, जैसे एक बिल्डर, एक बफ़र, या एक एक्यूमुलेटर। उन्हें परिवर्तनशील बनाएँ और private रखें; [बिल्डर](../बिल्डर/) देखें।
- पहचान और जीवनचक्र वाले रिसोर्स (कनेक्शन, सॉकेट, खुली फ़ाइलें)। उनकी स्टेट स्वभाव से बदलती है।
- जब भाषा या टीम टूलिंग इम्यूटेबल अपडेट को इतना लंबा बनाती है कि लोग उनसे बचने के रास्ते निकालते हैं। पहले Immer जैसी लाइब्रेरी या स्थायी कलेक्शन पर विचार करें, और प्लेटफ़ॉर्म से आँख मूँदकर न लड़ें।
- चक्रों वाले गहरे ऑब्जेक्ट ग्राफ़, जहाँ हर बदलाव के लिए एक रास्ता फिर से बनाना जटिल हो जाता है। एक अच्छी तरह एनकैप्सुलेट किया गया परिवर्तनशील एग्रीगेट सरल हो सकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बिना लॉकिंग या कॉपी के थ्रेड, कॉलबैक और कैश में साझा करना सुरक्षित | हर बदलाव एक नया ऑब्जेक्ट एलोकेट करता है; भोले कार्यान्वयन बहुत अधिक कॉपी करते हैं |
| इनवेरिएंट एक बार जाँचे जाते हैं और हमेशा बने रहते हैं | सहायकों के बिना गहराई से नेस्टेड डेटा अपडेट करना लंबा है |
| आसान तर्क: एक बार पढ़ी गई वैल्यू सच बनी रहती है | `readonly` और `Object.freeze` उथले हैं; गहरी अपरिवर्तनीयता अनुशासन माँगती है |
| रेफ़रेंस (`===`) द्वारा सस्ता बदलाव पता लगाना | पुराना रेफ़रेंस रखने वाला कोड बासी डेटा पर कार्य कर सकता है |
| इतिहास, अनडू और स्नैपशॉट मुफ़्त में सक्षम करता है | कुछ API और ORM सेटर वाले परिवर्तनशील ऑब्जेक्ट की अपेक्षा करते हैं |

केंद्रीय तनाव सुरक्षा और बदलाव की लागत के बीच है। अपरिवर्तनीयता समय और एलियासिंग बग के एक पूरे वर्ग को असंभवताओं में बदल देती है, और बदले में हर संशोधन कुछ नया बनाता है। संरचनात्मक साझेदारी, छोटे ऑब्जेक्ट और आधुनिक गार्बेज कलेक्टर के साथ, वह लागत आमतौर पर नगण्य है; Bloch की सलाह है कि क्लासों को इम्यूटेबल बनाएँ जब तक उन्हें परिवर्तनशील बनाने का बहुत अच्छा कारण न हो, और जब हो तो परिवर्तनशीलता को जितना संभव हो सीमित करें। प्रदर्शन के लिए सुरक्षा छोड़ने से पहले मापें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **उथलापन जाल है।** TypeScript में `readonly` और JavaScript में `Object.freeze` केवल शीर्ष स्तर की रक्षा करते हैं। नेस्टेड ऑब्जेक्ट को भी इम्यूटेबल बनाएँ, या उन्हें कॉपी करें, और array को `readonly T[]` के रूप में टाइप करें ताकि `push` एक कंपाइल एरर हो।
- **परिवर्तनशील इनपुट कॉपी करें।** अगर आप एक `Date` या array स्वीकार करते हैं, तो संग्रहीत करने से पहले उसे कॉपी करें। इम्यूटेबल इनपुट को प्राथमिकता दें, जैसे epoch मिलीसेकंड या जहाँ उपलब्ध हों `Temporal` वैल्यू।
- **संरचनात्मक साझेदारी का उपयोग करें।** केवल बदलने वाला रास्ता कॉपी करें, और बाकी का पुनः उपयोग करें। स्थायी डेटा संरचनाएँ, जैसा Okasaki वर्णित करते हैं, इसे इसके तार्किक निष्कर्ष तक ले जाती हैं।
- **शत्रुतापूर्ण सबक्लासों को रोकें।** Java में, क्लास को `final` घोषित करें। TypeScript में, एक private कंस्ट्रक्टर और एक स्टैटिक फ़ैक्टरी का समान प्रभाव होता है।
- **परिवर्तनशील बिल्डर इम्यूटेबल उत्पादों के साथ अच्छी तरह जुड़ते हैं।** जब किसी ऑब्जेक्ट को बनाने में कई क़दम लगते हैं, तो एक [बिल्डर](../बिल्डर/) का उपयोग करें और परिणाम को फ़्रीज़ करें।
- **व्युत्पन्न वैल्यू को सुरक्षित रूप से कैश करें।** चूँकि स्टेट कभी नहीं बदलती, एक आलस्य से गणना किया गया हैश या कुल अमान्यकरण लॉजिक के बिना संग्रहीत किया जा सकता है।
- **टेस्टिंग।** असर्ट करें कि व्युत्पत्ति मेथड मूल को अपरिवर्तित छोड़ते हैं। एक सरल `Object.isFrozen` जाँच उन प्रतिगमनों को पकड़ती है जहाँ कोई फ़्रीज़ करना भूल जाता है।

## ज्ञात उपयोग

- Java, C#, JavaScript और Python में स्ट्रिंग इम्यूटेबल हैं, जैसे Java के बॉक्स्ड संख्यात्मक टाइप और `BigDecimal`।
- `java.time` API (`LocalDate`, `Instant`, `Duration`) ने परिवर्तनशील `java.util.Date` को इम्यूटेबल टाइप से बदल दिया, और Java रिकॉर्ड (JEP 395) उथले रूप से इम्यूटेबल डेटा वाहक देते हैं।
- Clojure और Scala के स्टैंडर्ड कलेक्शन डिफ़ॉल्ट रूप से स्थायी और इम्यूटेबल हैं।
- Redux माँग करता है कि रिड्यूसर मौजूदा स्टेट ऑब्जेक्ट को बदलने के बजाय नए लौटाएँ, और Immer आपको बदलाव-शैली का कोड लिखने देता है जो नई इम्यूटेबल स्टेट बनाता है।
- Git का ऑब्जेक्ट स्टोर सामग्री-संबोधित और इम्यूटेबल है: कमिट, ट्री और ब्लॉब एक बार लिखे जाने के बाद कभी नहीं बदलते।

## संबंधित पैटर्न

- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): इम्यूटेबल और सामग्री से तुलना किया जाने वाला; अपरिवर्तनीय ऑब्जेक्ट वह व्यापक गुण है जिस पर वैल्यू ऑब्जेक्ट निर्भर करते हैं।
- [प्राइवेट क्लास डेटा](../प्राइवेट-क्लास-डेटा/): एक अन्यथा परिवर्तनशील क्लास के केवल कुछ एट्रिब्यूट फ़्रीज़ करता है।
- [कॉपी-ऑन-राइट](../कॉपी-ऑन-राइट/): एक कार्यान्वयन तकनीक जो राइट होने तक कॉपी को सस्ता बनाती है, अक्सर इम्यूटेबल-दिखने वाले API के पीछे उपयोग होती है।
- [बिल्डर](../बिल्डर/): एक इम्यूटेबल ऑब्जेक्ट को क़दम-दर-क़दम जोड़ने के लिए एक परिवर्तनशील हेल्पर।
- [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/): ऐसे फ़ंक्शन जो न अपने इनपुट बदलते हैं न परिवर्तनशील स्टेट पर निर्भर करते हैं, इम्यूटेबल ऑब्जेक्ट के साथ स्वाभाविक रूप से जुड़ते हैं।
- [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/) और [साझा परिवर्तनशील स्टेट](../साझा-परिवर्तनशील-स्टेट/): वह गंध और एंटी-पैटर्न जिन्हें यह पैटर्न हटाता है।
- [रेफ़रेंस को वैल्यू में बदलें](../रेफ़रेंस-को-वैल्यू-में-बदलें/): वह रीफ़ैक्टरिंग जो एक साझा परिवर्तनशील रेफ़रेंस को एक इम्यूटेबल वैल्यू में बदलती है।

## संदर्भ और आगे पढ़ने के लिए

- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। आइटम 17, “Minimize mutability”।
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes और Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006। अध्याय 3 अपरिवर्तनीयता और सुरक्षित प्रकाशन को कवर करता है।
- Chris Okasaki, *Purely Functional Data Structures*, Cambridge University Press, 1998।
- Martin Fowler, “Value Object”, 2016। <https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। Value Objects देखें।
- OpenJDK, “JEP 395: Records”। <https://openjdk.org/jeps/395>
- MDN Web Docs, “Object.freeze()”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze>
- Immer दस्तावेज़। <https://immerjs.github.io/immer/>
- Wikipedia, “Immutable object”। <https://en.wikipedia.org/wiki/Immutable_object>
