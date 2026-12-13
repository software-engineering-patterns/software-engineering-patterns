---
title: डेलिगेशन
slug: डेलिगेशन
category: object-oriented-design
kind: pattern
summary: किसी ऑब्जेक्ट को अपने काम का कुछ हिस्सा अपने पास रखे दूसरे ऑब्जेक्ट को सौंपने दें, उस काम को किसी सुपरक्लास से विरासत में लेने के बजाय, ताकि पुनः उपयोग आपके नियंत्रण वाले कंपोज़िशन से आए।
aliases:
  - फ़ॉरवर्डिंग
  - डेलिगेशन पैटर्न
  - Forwarding
  - Delegation pattern
tags:
  - composition
  - code-reuse
  - inheritance
  - prototypes
related:
  - इनहेरिटेंस-के-बजाय-कंपोज़िशन
  - डेकोरेटर
  - प्रॉक्सी
  - स्ट्रैटेजी
  - सुपरक्लास-को-डेलिगेट-से-बदलें
  - सबक्लास-को-डेलिगेट-से-बदलें
  - मिडिल-मैन
  - मिक्सिन
---
# डेलिगेशन

## सारांश

डेलिगेशन का मतलब है कि एक ऑब्जेक्ट कुछ रिक्वेस्ट का उत्तर उन्हें स्वयं संभालने या संभालना सुपरक्लास से विरासत में लेने के बजाय, उन्हें दूसरे ऑब्जेक्ट, अपने डेलिगेट, को पास करके देता है। डेलिगेट करने वाला ऑब्जेक्ट ठीक-ठीक चुनता है कि क्या उजागर करना है, रन टाइम पर डेलिगेट बदल सकता है, और अपने इनवेरिएंट बनाए रखता है। डेलिगेशन कई परिचित पैटर्न के नीचे का तंत्र है, जिनमें [स्ट्रैटेजी](../स्ट्रैटेजी/), [डेकोरेटर](../डेकोरेटर/) और [प्रॉक्सी](../प्रॉक्सी/) शामिल हैं, और यह [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/) का व्यावहारिक रूप है।

## अन्य नाम

फ़ॉरवर्डिंग (Forwarding), और डेलिगेशन पैटर्न (Delegation pattern)। सख़्ती से कहें तो ये अलग चीज़ें हैं, और अंतर मायने रखता है:

- **Henry Lieberman के अर्थ में डेलिगेशन** (1986) एक भाषा तंत्र है: जब एक ऑब्जेक्ट अपने डेलिगेट को एक संदेश पास करता है, तो `this` (या `self`) अब भी मूल प्राप्तकर्ता को रेफ़र करता है। JavaScript की प्रोटोटाइप श्रृंखला और Self भाषा इसी तरह काम करती हैं।
- **[फ़ॉरवर्डिंग](https://en.wikipedia.org/wiki/Forwarding_(object-oriented_programming))** वह है जो अधिकांश क्लास-आधारित कोड करता है: रैपर हेल्पर पर एक मेथड कॉल करता है, और उस मेथड के भीतर `this` हेल्पर है।
- **Cocoa के अर्थ में डेलिगेट** एक ऑब्जेक्ट है जिससे एक फ़्रेमवर्क व्यवहार अनुकूलित करने के लिए परामर्श करता है, जैसे एक टेबल व्यू अपने डेलिगेट से पूछता है कि एक पंक्ति कितनी ऊँची होनी चाहिए।

TypeScript में अधिकांश रोज़मर्रा का “डेलिगेशन” फ़ॉरवर्डिंग है, कभी-कभी डेलिगेटर स्वयं को साथ पास करता है ताकि डेलिगेट वापस कॉल कर सके। यह पेज तीनों को कवर करता है और बताता है कि हर उदाहरण किसका उपयोग करता है। [डेलिगेशन पर Wikipedia लेख](https://en.wikipedia.org/wiki/Delegation_(object-oriented_programming)) भाषा-स्तरीय अर्थ को अधिक गहराई से कवर करता है।

## उद्देश्य

कंपाइल समय पर क्लासों से इनहेरिट करने के बजाय रन टाइम पर ऑब्जेक्ट जोड़कर व्यवहार का पुनः उपयोग करना, ताकि पुनः उपयोग करने वाला ऑब्जेक्ट अपने इंटरफ़ेस को नियंत्रित करे और जिस ऑब्जेक्ट पर वह निर्भर है उसे बदल सके। *Design Patterns* पुस्तक डेलिगेशन को कंपोज़िशन को पुनः उपयोग के लिए इनहेरिटेंस जितना शक्तिशाली बनाने के एक तरीके के रूप में वर्णित करती है।

## समस्या

एक वेयरहाउस सिस्टम के स्टॉक-कीपिंग हिस्से पर विचार करें। स्टॉक स्तर SKU से मात्रा तक एक मैपिंग है, और किसी ने देखा कि JavaScript में पहले से एक `Map` है। इसलिए पहला संस्करण ऐसा दिखता है:

```typescript
class StockLevels extends Map<string, number> {
  reserve(sku: string, quantity: number): void {
    const available = this.get(sku) ?? 0;
    if (quantity > available) throw new Error(`Insufficient stock for ${sku}`);
    this.set(sku, available - quantity);
  }
}
```

यह एक स्प्रिंट तक चला। फिर समस्याएँ सामने आईं। एक डेवलपर ने डेटा सुधार के दौरान `stock.set("KETTLE-01", -4)` कॉल किया, क्योंकि `set` पब्लिक है और कोई भी संख्या स्वीकार करता है। दूसरे ने एक टेस्ट हेल्पर में `stock.clear()` कॉल किया जो गलती से एक साझा इंस्टेंस के विरुद्ध चला। ऑडिट टीम ने हर स्टॉक बदलाव दर्ज करने को कहा, इसलिए किसी ने एक ऑडिट लॉग में जोड़ने के लिए `set` ओवरराइड किया, और फिर पाया कि `Map` का कंस्ट्रक्टर हर शुरुआती प्रविष्टि के लिए `set` कॉल करता है, उस डेटा के लिए ऑडिट रिकॉर्ड बनाते हुए जो केवल डेटाबेस से लोड हुआ था। अंत में, टीम स्टॉक स्तरों को Redis में ले जाना चाहती थी, और पाया कि हर कॉलर पूरे `Map` इंटरफ़ेस पर निर्भर था, `forEach`, `entries` और `size` सहित।

इनहेरिटेंस ने `StockLevels` से वह सब वादा करवाया जो एक `Map` वादा करता है, उसके व्यवहार को `Map` की आंतरिक स्व-कॉल से बाँधा, और उसके भंडारण को कंपाइल समय पर तय कर दिया। इनमें से कुछ भी इरादा नहीं था। क्लास संख्याएँ रखने की एक जगह चाहती थी, मैप बनना नहीं।

## संदर्भ और प्रभावी कारक

- **आप पुनः उपयोग चाहते हैं, “is-a” संबंध नहीं।** `StockLevels` एक मैप का उपयोग करती है; वह स्वयं मैप नहीं है।
- **पब्लिक इंटरफ़ेस आपका होना चाहिए।** हर विरासत में मिला मेथड उजागर करना कॉलर को इनवेरिएंट तोड़ने के तरीके देता है।
- **सुपरक्लास के आंतरिक हिस्से एक स्थिर अनुबंध नहीं हैं।** ऐसे मेथड को ओवरराइड करना जिसे सुपरक्लास स्वयं पर कॉल करती है, आपको उसके कार्यान्वयन से बाँधता है, जो “नाज़ुक बेस क्लास” समस्या है।
- **सहयोगी को बदलना पड़ सकता है।** आज इन-मेमोरी, कल एक रिमोट स्टोर, टेस्ट में एक नकली।
- **फ़ॉरवर्डिंग की एक लागत है।** हर उजागर ऑपरेशन को एक ऐसा मेथड चाहिए जो कॉल आगे भेजे, और इसकी अधिकता ऐसी क्लासें बनाती है जो और कुछ नहीं करतीं।
- **कभी-कभी हेल्पर को कॉलर चाहिए।** निर्णय लेने वाले एक डेलिगेट को डेलिगेट करने वाले ऑब्जेक्ट से प्रश्न पूछने पड़ सकते हैं, जो एक बैक-रेफ़रेंस लाता है।

## समाधान

हेल्पर को एक फ़ील्ड में रखें और उसे केवल वही रिक्वेस्ट आगे भेजें जो आपकी क्लास के लिए अर्थपूर्ण हैं। जब डेलिगेट को संदर्भ चाहिए, तो डेलिगेट करने वाले ऑब्जेक्ट (या उसे ज़रूरी डेटा) को एक आर्गुमेंट के रूप में पास करें।

प्रतिभागी हैं:

- **डेलिगेटर**: वह ऑब्जेक्ट जिससे क्लाइंट बात करते हैं। यह पब्लिक इंटरफ़ेस और इनवेरिएंट का मालिक है।
- **डेलिगेट**: वह ऑब्जेक्ट जो काम का एक हिस्सा करता है। यह एक इंटरफ़ेस द्वारा टाइप किया जाता है ताकि इसे बदला जा सके।
- **क्लाइंट**: वह कोड जो डेलिगेटर का उपयोग करता है और डेलिगेट को कभी नहीं देखता।

GoF का अपना उदाहरण एक `Window` है जो `Rectangle` से इनहेरिट करने के बजाय क्षेत्रफल की गणना उसे डेलिगेट करता है। यही क़दम तब दिखता है जब भी कोई क्लास अपने कंस्ट्रक्टर के ज़रिए एक सहयोगी पाती है, जो सादा [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) है। डेलिगेशन पर बने पैटर्न इरादे से अलग होते हैं: Strategy एक एल्गोरिद्म डेलिगेट करती है ताकि वह बदल सके, Decorator व्यवहार जोड़ते हुए उसी इंटरफ़ेस को डेलिगेट करता है, Proxy पहुँच नियंत्रित करते हुए डेलिगेट करता है, और [स्टेट](../स्टेट/) एक ऐसे ऑब्जेक्ट को डेलिगेट करता है जो डेलिगेटर की स्टेट बदलने के साथ बदलता है।

## संरचना

```mermaid
classDiagram
    class StockLevels {
        -store: StockStore
        -policy: ReorderPolicy
        +available(sku) number
        +reserve(sku, qty)
        +receive(sku, qty)
    }
    class StockStore {
        <<interface>>
        +get(sku) number
        +set(sku, qty)
    }
    class ReorderPolicy {
        <<interface>>
        +check(sku, levels) ReorderRequest or null
    }
    class InMemoryStockStore
    class MinMaxReorderPolicy
    StockLevels o--> StockStore : forwards storage
    StockLevels o--> ReorderPolicy : delegates decision
    StockStore <|.. InMemoryStockStore
    ReorderPolicy <|.. MinMaxReorderPolicy
    ReorderPolicy ..> StockLevels : calls back
```

`StockLevels` तीन डोमेन ऑपरेशन उजागर करती है और अपने इनवेरिएंट बनाए रखती है। भंडारण रिक्वेस्ट एक `StockStore` को आगे भेजी जाती हैं, जो इन-मेमोरी, Redis में, या एक टेस्ट नकली हो सकता है। पुनः ऑर्डर निर्णय एक `ReorderPolicy` को डेलिगेट किए जाते हैं, और `StockLevels` स्वयं को नीति को पास करती है ताकि नीति वर्तमान स्तर पढ़ सके। वह बैक-रेफ़रेंस Lieberman के डेलिगेशन का क्लास-आधारित अनुमान है: डेलिगेट मूल प्राप्तकर्ता के संदर्भ में काम करता है।

## उदाहरण

भंडारण डेलिगेट का इंटरफ़ेस जानबूझकर संकीर्ण है। `StockLevels` केवल वही उजागर करती है जो स्टॉक के लिए अर्थपूर्ण है।

```typescript
interface StockStore {
  get(sku: string): number;
  set(sku: string, quantity: number): void;
}

class InMemoryStockStore implements StockStore {
  readonly #levels = new Map<string, number>();
  constructor(initial: Iterable<[string, number]> = []) {
    for (const [sku, qty] of initial) this.#levels.set(sku, qty);
  }
  get(sku: string) { return this.#levels.get(sku) ?? 0; }
  set(sku: string, quantity: number) { this.#levels.set(sku, quantity); }
}

interface ReorderRequest { sku: string; quantity: number }

interface ReorderPolicy {
  check(sku: string, levels: Pick<StockLevels, "available">): ReorderRequest | null;
}

class MinMaxReorderPolicy implements ReorderPolicy {
  constructor(private readonly rules: Record<string, { min: number; max: number }>) {}

  check(sku: string, levels: Pick<StockLevels, "available">): ReorderRequest | null {
    const rule = this.rules[sku];
    if (!rule) return null;
    const onHand = levels.available(sku);
    return onHand < rule.min ? { sku, quantity: rule.max - onHand } : null;
  }
}
```

डेलिगेटर नियमों और ऑडिट ट्रेल का मालिक है, और बाकी सब आगे भेजता है:

```typescript
interface StockChange { sku: string; delta: number; reason: "reserve" | "receive"; at: Date }

class StockLevels {
  readonly #audit: StockChange[] = [];

  constructor(
    private readonly store: StockStore,
    private readonly policy: ReorderPolicy,
    private readonly onReorder: (request: ReorderRequest) => void,
  ) {}

  available(sku: string): number {
    return this.store.get(sku); // plain forwarding
  }

  reserve(sku: string, quantity: number): void {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Quantity must be a positive integer");
    const onHand = this.store.get(sku);
    if (quantity > onHand) throw new Error(`Insufficient stock for ${sku}: ${onHand} on hand`);
    this.#apply(sku, -quantity, "reserve");
    const request = this.policy.check(sku, this); // delegate gets the delegator
    if (request) this.onReorder(request);
  }

  receive(sku: string, quantity: number): void {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Quantity must be a positive integer");
    this.#apply(sku, quantity, "receive");
  }

  history(): readonly StockChange[] {
    return this.#audit;
  }

  #apply(sku: string, delta: number, reason: StockChange["reason"]): void {
    this.store.set(sku, this.store.get(sku) + delta);
    this.#audit.push({ sku, delta, reason, at: new Date() });
  }
}

const stock = new StockLevels(
  new InMemoryStockStore([["KETTLE-01", 12], ["MUG-02", 40]]),
  new MinMaxReorderPolicy({ "KETTLE-01": { min: 5, max: 20 } }),
  (r) => console.log(`Reorder ${r.quantity} x ${r.sku}`),
);

stock.reserve("KETTLE-01", 8); // logs "Reorder 16 x KETTLE-01"
console.log(stock.available("KETTLE-01"), stock.history().length); // 4 1
// stock.set(...) and stock.clear() no longer exist, and loading data creates no audit records.
```

ध्यान दें कि नीति पूरी क्लास नहीं, `Pick<StockLevels, "available">` पाती है। डेलिगेटर को पास करना उपयोगी है, लेकिन डेलिगेट जो देख सकता है उसे संकीर्ण करना बैक-रेफ़रेंस को हर चीज़ पर दो-तरफ़ा निर्भरता बनने से रोकता है।

तुलना के लिए, यह रहा Lieberman के अर्थ में डेलिगेशन, जो JavaScript आपको प्रोटोटाइप के ज़रिए देता है। मेथड प्रोटोटाइप पर मिलता है, लेकिन `this` वह ऑब्जेक्ट है जिसने कॉल प्राप्त की:

```typescript
interface Warehouse { code: string; cutoffHour: number; label(): string }

const defaults: Warehouse = {
  code: "DEFAULT",
  cutoffHour: 15,
  label() { return `${this.code} (orders before ${this.cutoffHour}:00 ship today)`; },
};

const berlin: Warehouse = Object.create(defaults);
berlin.code = "BER-1";

console.log(berlin.label()); // "BER-1 (orders before 15:00 ship today)"
```

`berlin` के पास अपना कोई `label` या `cutoffHour` नहीं है; यह दोनों को `defaults` को डेलिगेट करता है, और `label` `berlin.code` देखता है क्योंकि `this` अब भी `berlin` है। JavaScript क्लासें नीचे इसी तरह काम करती हैं, और इसीलिए उस भाषा में डेलिगेशन और इनहेरिटेंस नज़दीकी रिश्तेदार हैं।

## कब उपयोग करें

- आप किसी क्लास के व्यवहार का पुनः उपयोग करना चाहते हैं, उसका पूरा इंटरफ़ेस उजागर किए बिना या उसके इनवेरिएंट (और आपके इनवेरिएंट तोड़ने की उसकी क्षमता) विरासत में लिए बिना।
- सहयोगी रन टाइम पर या टेस्ट में बदलने योग्य होना चाहिए: भंडारण, ट्रांसपोर्ट, मूल्य निर्धारण नियम, नीतियाँ।
- एक सबक्लास ऐसे सुपरक्लास मेथड ओवरराइड करती है जिन्हें सुपरक्लास आंतरिक रूप से कॉल करती है, और आप स्व-कॉल के क्रम में बार-बार उलझते हैं।
- एक ऑब्जेक्ट को कई स्रोतों से व्यवहार चाहिए, जो एकल इनहेरिटेंस नहीं दे सकता।
- एक फ़्रेमवर्क आपको एक ऐसा ऑब्जेक्ट देकर व्यवहार अनुकूलित करने देता है जिसे वह वापस कॉल करता है (एक Cocoa-शैली डेलिगेट, एक इवेंट हैंडलर ऑब्जेक्ट, एक हुक इंटरफ़ेस)।
- आप [सुपरक्लास को डेलिगेट से बदलें](../सुपरक्लास-को-डेलिगेट-से-बदलें/) या [सबक्लास को डेलिगेट से बदलें](../सबक्लास-को-डेलिगेट-से-बदलें/) का उपयोग करके इनहेरिटेंस से दूर रीफ़ैक्टर कर रहे हैं।

## कब उपयोग न करें

- संबंध वास्तव में “is-a” है, सबक्लास [लिस्कोव प्रतिस्थापन सिद्धांत](../लिस्कोव-प्रतिस्थापन-सिद्धांत/) का सम्मान करती है, और आप पूरा इंटरफ़ेस चाहते हैं। वहाँ इनहेरिटेंस छोटा और स्पष्ट है।
- आप लगभग हर मेथड को अपरिवर्तित आगे भेजेंगे। वह क्लास एक [मिडिल मैन](../मिडिल-मैन/) है; उसे हटाएँ और क्लाइंट को डेलिगेट का उपयोग करने दें, या इनहेरिटेंस पर फिर से विचार करें।
- अतिरिक्त अप्रत्यक्षता एक गर्म लूप में बैठेगी और प्रोफ़ाइलिंग दिखाती है कि यह मायने रखती है। यह दुर्लभ है, लेकिन संख्यात्मक कोड में वास्तविक है।
- आपको केवल अपने नियंत्रण वाले एक टाइप में कुछ मेथड जोड़ने हैं। एक रैपर बनाने के बजाय उन्हें जोड़ दें।
- डेलिगेट को अपना काम करने के लिए डेलिगेटर की बहुत-सी private स्टेट चाहिए। वह छद्म रूप में [फ़ीचर एनवी](../फ़ीचर-एनवी/) है, और लॉजिक शायद डेलिगेटर में होना चाहिए।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| डेलिगेटर अपने पब्लिक इंटरफ़ेस और इनवेरिएंट को नियंत्रित करता है | हर उजागर ऑपरेशन को एक फ़ॉरवर्डिंग मेथड चाहिए |
| डेलिगेट रन टाइम पर बदले जा सकते हैं और टेस्ट में नकली बनाए जा सकते हैं | व्यवहार ऑब्जेक्ट में बँटा है, इसलिए एक क्लास पढ़ना कहानी का कम हिस्सा बताता है |
| किसी सुपरक्लास की आंतरिक स्व-कॉल पर कोई निर्भरता नहीं | पहचान भ्रमित कर सकती है: डेलिगेटर और डेलिगेट अलग ऑब्जेक्ट हैं |
| एक साथ कई सहयोगियों से पुनः उपयोग | डेलिगेट से डेलिगेटर तक के बैक-रेफ़रेंस कड़ी दो-तरफ़ा कपलिंग बना सकते हैं |
| Strategy, Decorator और Proxy जैसे पैटर्न के लिए स्पष्ट सीमाएँ | लंबी डेलिगेशन श्रृंखलाएँ डीबग करने में कठिन हैं और [मैसेज चेन](../मैसेज-चेन/) छिपा सकती हैं |

केंद्रीय तनाव नियंत्रण और सुविधा के बीच है। इनहेरिटेंस आपको हर मेथड मुफ़्त में देता है, उनमें वे भी जो आप नहीं चाहते थे, और आपको इस बात से बाँधता है कि पैरेंट स्वयं को कैसे कॉल करता है। डेलिगेशन आपको केवल वही देता है जो आप लिखते हैं, जो सुरक्षित और अधिक लचीला है लेकिन इसका मतलब अधिक कोड और अधिक ऑब्जेक्ट है। जब आप जो इंटरफ़ेस देना चाहते हैं वह उस चीज़ के इंटरफ़ेस से अलग हो जिसका आप पुनः उपयोग कर रहे हैं, तो डेलिगेशन चुनें; जब वे वास्तव में एक ही हों और पैरेंट को विस्तारित किए जाने के लिए डिज़ाइन किया गया हो, तो इनहेरिटेंस चुनें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **डेलिगेट को इंटरफ़ेस से टाइप करें।** `InMemoryStockStore` पर नहीं, `StockStore` पर निर्भर रहें, ताकि आप उसे बदल सकें।
- **बैक-रेफ़रेंस को संकीर्ण करें।** जब किसी डेलिगेट को डेलिगेटर चाहिए, तो पूरी क्लास के बजाय एक संकीर्ण टाइप (`Pick` या एक छोटा इंटरफ़ेस) पास करें।
- **फ़ॉरवर्डिंग तभी बनाएँ जब वह फ़ायदेमंद हो।** TypeScript में कोई बिल्ट-इन डेलिगेशन सिंटैक्स नहीं है। Kotlin का `by` कीवर्ड और ऐसे ही फ़ीचर फ़ॉरवर्डर बनाते हैं; TypeScript में, उन्हें हाथ से लिखें और सब कुछ गतिशील रूप से आगे भेजने वाले एक `Proxy` ऑब्जेक्ट की ओर जाने के बजाय कम मेथड उजागर करें।
- **मेथड पास करते समय `this` पर नज़र रखें।** एक कॉलबैक के रूप में पास किया गया `store.get` अपना प्राप्तकर्ता खो देता है। एरो फ़ंक्शन या `bind` का उपयोग करें।
- **ऑब्जेक्ट पहचान का ध्यान रखें।** अगर कॉलर ऑब्जेक्ट की तुलना करते हैं या उन्हें मैप कुंजियों के रूप में उपयोग करते हैं, तो तय करें कि उन्हें डेलिगेटर देखना चाहिए या डेलिगेट, और सुसंगत रहें।
- **हर चीज़ को आगे न भेजें।** अगर किसी क्लास के सभी मेथड एक-पंक्ति फ़ॉरवर्ड हैं, तो [मिडिल मैन हटाएँ](../मिडिल-मैन-हटाएँ/) पर विचार करें।
- **डेलिगेटर को एक नकली डेलिगेट के साथ टेस्ट करें।** `InMemoryStockStore` पहले से एक है; हमेशा `null` लौटाने वाली एक स्टब `ReorderPolicy` आरक्षण लॉजिक को अलग करती है।

## ज्ञात उपयोग

- JavaScript की प्रोटोटाइप श्रृंखला Lieberman के अर्थ में डेलिगेशन लागू करती है: किसी ऑब्जेक्ट पर चूकने वाले प्रॉपर्टी लुकअप उसके प्रोटोटाइप पर जारी रहते हैं, `this` मूल ऑब्जेक्ट से बँधा रहता है।
- Self भाषा, जिसने JavaScript के ऑब्जेक्ट मॉडल को प्रेरित किया, प्रोटोटाइप और डेलिगेशन पर बनी थी।
- Kotlin `by` कीवर्ड के साथ क्लास डेलिगेशन को सपोर्ट करता है, उसी इंटरफ़ेस को लागू करने वाले एक डेलिगेट के लिए फ़ॉरवर्डिंग मेथड बनाते हुए।
- Apple के UIKit और AppKit हर जगह डेलिगेट ऑब्जेक्ट का उपयोग करते हैं, उदाहरण के लिए `UITableViewDelegate`, जिससे एक टेबल व्यू लेआउट और चयन निर्णयों के लिए परामर्श करता है।
- Java का `java.util.Collections.unmodifiableList` और ऐसे ही रैपर रीड को एक आधार कलेक्शन को आगे भेजते हैं और राइट को अस्वीकार करते हैं।

## संबंधित पैटर्न

- [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/): सिद्धांत; डेलिगेशन इसका रोज़मर्रा का तंत्र है।
- [स्ट्रैटेजी](../स्ट्रैटेजी/): एक एल्गोरिद्म को एक अदला-बदली योग्य ऑब्जेक्ट को डेलिगेट करता है।
- [डेकोरेटर](../डेकोरेटर/): उसके आसपास व्यवहार जोड़ते हुए उसी इंटरफ़ेस वाले एक ऑब्जेक्ट को डेलिगेट करता है।
- [प्रॉक्सी](../प्रॉक्सी/): एक असली सब्जेक्ट तक पहुँच नियंत्रित करते हुए उसे डेलिगेट करता है।
- [मिक्सिन](../मिक्सिन/): व्यवहार का पुनः उपयोग करने का एक वैकल्पिक तरीका जो उसे ऑब्जेक्ट की अपनी क्लास श्रृंखला के भीतर रखता है।
- [सुपरक्लास को डेलिगेट से बदलें](../सुपरक्लास-को-डेलिगेट-से-बदलें/): `extends Map` संस्करण से डेलिगेट करने वाले संस्करण तक की रीफ़ैक्टरिंग।
- [सबक्लास को डेलिगेट से बदलें](../सबक्लास-को-डेलिगेट-से-बदलें/): सबक्लास के रूप में व्यक्त रूपों को डेलिगेट में बदलती है।
- [मिडिल मैन](../मिडिल-मैन/): अति किए गए डेलिगेशन की गंध।

## संदर्भ और आगे पढ़ने के लिए

- Henry Lieberman, “Using Prototypical Objects to Implement Shared Behavior in Object-Oriented Systems”, *Proceedings of OOPSLA '86*, ACM, 1986 में। वह पेपर जिसने डेलिगेशन को एक भाषा तंत्र के रूप में परिभाषित किया।
- David Ungar और Randall B. Smith, “Self: The Power of Simplicity”, *Proceedings of OOPSLA '87*, ACM, 1987 में। डेलिगेशन पर बनी एक प्रोटोटाइप-आधारित भाषा।
- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। अध्याय 1 डेलिगेशन और कंपोज़िशन बनाम इनहेरिटेंस पर चर्चा करता है।
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। आइटम 18, “Favor composition over inheritance”, फ़ॉरवर्डिंग रैपर उदाहरण और सच्चे डेलिगेशन से अंतर के साथ।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। “Replace Superclass with Delegate”, “Replace Subclass with Delegate”, “Hide Delegate” और “Remove Middle Man”। <https://martinfowler.com/books/refactoring.html>
- MDN Web Docs, “Inheritance and the prototype chain”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Inheritance_and_the_prototype_chain>
- Kotlin दस्तावेज़, “Delegation”। <https://kotlinlang.org/docs/delegation.html>
- Apple Developer दस्तावेज़, “UITableViewDelegate”। <https://developer.apple.com/documentation/uikit/uitableviewdelegate>
- Wikipedia, “Delegation pattern”। <https://en.wikipedia.org/wiki/Delegation_pattern>
