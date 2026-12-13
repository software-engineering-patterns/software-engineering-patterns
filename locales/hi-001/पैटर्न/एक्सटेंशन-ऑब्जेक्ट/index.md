---
title: एक्सटेंशन ऑब्जेक्ट
slug: एक्सटेंशन-ऑब्जेक्ट
category: object-oriented-design
kind: pattern
summary: किसी ऑब्जेक्ट के अपने इंटरफ़ेस को चौड़ा करने के बजाय, अलग एक्सटेंशन ऑब्जेक्ट जोड़कर जिन्हें क्लाइंट कुंजी से खोजते हैं, उसे बाद में नए इंटरफ़ेस पाने दें।
aliases:
  - एक्सटेंशन
  - एडैप्टेबल ऑब्जेक्ट
  - Extension
  - Adaptable Object
tags:
  - plop
  - structural
  - extensibility
  - interfaces
related:
  - एक्सटेंशन-इंटरफ़ेस
  - रोल-ऑब्जेक्ट
  - विज़िटर
  - डेकोरेटर
  - अडैप्टर
  - इंटरफ़ेस-पृथक्करण-सिद्धांत
  - ओपन-क्लोज़्ड-सिद्धांत
  - प्लगइन
---
# एक्सटेंशन ऑब्जेक्ट

## सारांश

एक्सटेंशन ऑब्जेक्ट एक क्लास को ऐसे इंटरफ़ेस सपोर्ट करने देता है जिनके लिए उसे कभी डिज़ाइन नहीं किया गया था। क्लास (सब्जेक्ट) एक छोटा लुकअप मेथड उजागर करती है, जैसे `getExtension(key)`, और अलग एक्सटेंशन ऑब्जेक्ट उसकी ओर से अतिरिक्त इंटरफ़ेस लागू करते हैं। जिन क्लाइंट को कोई क्षमता चाहिए वे उसे माँगते हैं, एक ऑब्जेक्ट या कुछ नहीं पाते हैं, और सब्जेक्ट का अपना इंटरफ़ेस छोटा रहता है, चाहे कितने भी मॉड्यूल उससे कुछ चाहें।

## अन्य नाम

एक्सटेंशन (Extension), और Eclipse की दुनिया में एडैप्टेबल ऑब्जेक्ट (Adaptable Object), जहाँ यही विचार `IAdaptable.getAdapter` के रूप में दिखता है। Microsoft का [Component Object Model](https://en.wikipedia.org/wiki/Component_Object_Model) (COM) एक नज़दीकी रिश्तेदार, `QueryInterface`, का उपयोग करता है, जिसे यह कैटलॉग [एक्सटेंशन इंटरफ़ेस](../एक्सटेंशन-इंटरफ़ेस/) के रूप में वर्णित करता है।

## उद्देश्य

यह अनुमान लगाना कि किसी ऑब्जेक्ट के इंटरफ़ेस को भविष्य में विस्तारित करना पड़ेगा, और उसकी क्लास, उसके मौजूदा क्लाइंट, या उसके पहले से मौजूद इंटरफ़ेस बदले बिना उसके लिए अतिरिक्त इंटरफ़ेस परिभाषित होने देना। Erich Gamma ने *Pattern Languages of Program Design 3* में इस पैटर्न को इस तरह रखा: आप हर वह इंटरफ़ेस पहले से नहीं जान सकते जो क्लाइंट चाहेंगे, इसलिए “एक इंटरफ़ेस माँगो” को एक प्रथम-श्रेणी ऑपरेशन बनाएँ।

## समस्या

एक रिटेल प्लेटफ़ॉर्म के केंद्र में प्रोडक्ट कैटलॉग की कल्पना करें। `Product` क्लास एक SKU, एक नाम, एक क़ीमत और एक वज़न के साथ शुरू हुई। फिर कई टीमें आईं, हर एक की एक वैध ज़रूरत के साथ:

- अंतरराष्ट्रीय शिपिंग टीम को एक कस्टम्स घोषणा चाहिए: एक Harmonized System (HS) टैरिफ़ कोड, मूल देश, और प्रति इकाई घोषित मूल्य।
- सब्सक्रिप्शन टीम को सब्सक्रिप्शन के रूप में बेचे गए प्रोडक्ट के लिए एक बिलिंग अंतराल और एक नवीनीकरण क़ीमत चाहिए।
- मार्केटप्लेस टीम को तीसरे पक्ष के प्रोडक्ट के लिए विक्रेता भुगतान नियम चाहिए।

आसान रास्ता यह सब `Product` में जोड़ना है। एक साल बाद क्लास में चालीस फ़ील्ड हैं, उनमें से अधिकांश वैकल्पिक, और हर टीम एक ही फ़ाइल संपादित करती है। जिस कोड को केवल क़ीमत चाहिए वह अब कस्टम्स और भुगतान टाइप भी खींच लाता है। आधे प्रोडक्ट सब्सक्रिप्शन नहीं हैं, इसलिए अधिकतर समय `renewalPriceCents` `undefined` है, और हर कॉलर को जाँचना याद रखना पड़ता है। एक नई टीम कोर कैटलॉग पैकेज की रिलीज़ के बिना अपनी क्षमता नहीं जोड़ सकती।

सबक्लासिंग भी मदद नहीं करती। एक प्रोडक्ट अंतरराष्ट्रीय और एक सब्सक्रिप्शन दोनों हो सकता है, इसलिए आपको `InternationalSubscriptionProduct` और हर दूसरा संयोजन चाहिए होगा, जो [कॉम्बिनेटोरियल विस्फोट](../कॉम्बिनेटोरियल-विस्फोट/) की गंध है। और क्षमताएँ अक्सर केवल रन टाइम पर ज्ञात होती हैं, प्रोडक्ट के डेटाबेस से लोड होने के बाद।

आप जो चाहते हैं वह यह है कि `Product` कहे “मुझसे और कैसे माँगना है, यह रहा” और कुछ नहीं, जबकि हर टीम अपनी क्षमता की मालिक अपने मॉड्यूल में हो।

## संदर्भ और प्रभावी कारक

- **कोर एब्स्ट्रैक्शन को स्थिर रहना चाहिए।** कई क्लाइंट `Product` पर निर्भर हैं। हर बदलाव उन सब में फैलता है।
- **नई क्षमताएँ आती रहती हैं, अक्सर दूसरी टीमों या प्लगइन से।** कोर क्लास का मालिक उन सब का अनुमान नहीं लगा सकता और उसे लगाना भी नहीं चाहिए।
- **क्षमताएँ वैकल्पिक और आंशिक हैं।** केवल कुछ ऑब्जेक्ट किसी दी गई क्षमता को सपोर्ट करते हैं, इसलिए एक चौड़ा इंटरफ़ेस ऐसे मेथड से भरा होगा जो एरर फेंकते हैं या कुछ नहीं लौटाते।
- **क्लाइंट जानते हैं कि उन्हें क्या चाहिए।** कस्टम्स मॉड्यूल जानता है कि उसे एक कस्टम्स घोषणा चाहिए। उसे बाकी की ज़रूरत नहीं, न ही वह उसे चाहता है।
- **टाइप सुरक्षा अब भी मायने रखती है।** कुंजी से चीज़ें खोजना स्टैटिक टाइपिंग से एक क़दम दूर है, और आप जितनी कम हो सके उतनी सुरक्षा छोड़ना चाहते हैं।
- **अप्रत्यक्षता पाठकों पर भारी पड़ती है।** एक लुकअप कॉल छिपाती है कि कौन-सा कोड चलता है, और एक गायब एक्सटेंशन कंपाइल समय के बजाय रन टाइम पर दिखता है।

## समाधान

सब्जेक्ट को एक्सटेंशन माँगे जाने का एक अकेला, सामान्य तरीका दें, और हर अतिरिक्त इंटरफ़ेस को उसके अपने ऑब्जेक्ट में रखें।

Gamma के विवरण के अनुसार प्रतिभागी हैं:

- **सब्जेक्ट**: विस्तारित की जा रही क्लास (`Product`)। यह `getExtension(key)` घोषित करती है, जो एक एक्सटेंशन ऑब्जेक्ट या कुछ नहीं लौटाता है।
- **एक्सटेंशन**: वह बेस टाइप जिसे सभी एक्सटेंशन साझा करते हैं, अक्सर केवल एक मार्कर या सब्जेक्ट का एक बैक-रेफ़रेंस।
- **एब्स्ट्रैक्ट एक्सटेंशन**: एक क्षमता का इंटरफ़ेस, जैसे `CustomsDeclaration`। क्लाइंट इसके विरुद्ध प्रोग्राम करते हैं।
- **कंक्रीट एक्सटेंशन**: एक प्रकार के सब्जेक्ट के लिए कार्यान्वयन, जैसे `ProductCustomsDeclaration`। यह आमतौर पर सब्जेक्ट का एक रेफ़रेंस रखता है और उसका डेटा पढ़ता है।
- **क्लाइंट**: वह कोड जो सब्जेक्ट से एक क्षमता माँगता है और मौजूद होने पर उसका उपयोग करता है।

एक्सटेंशन उत्सुकता से बनाकर सब्जेक्ट पर संग्रहीत किए जा सकते हैं, पहली रिक्वेस्ट पर आलस्य से बनाए जा सकते हैं, या सब्जेक्ट के मॉड्यूल के बाहर से रजिस्टर की गई फ़ैक्टरी द्वारा बनाए जा सकते हैं। आख़िरी विकल्प वही है जो इस पैटर्न को टीमों में बढ़ने देता है: कस्टम्स मॉड्यूल “किसी प्रोडक्ट के लिए कस्टम्स घोषणा कैसे बनानी है” रजिस्टर करता है, और कोर कैटलॉग कभी कस्टम्स कोड इम्पोर्ट नहीं करता।

एक्सटेंशन ऑब्जेक्ट कई ऐसे पैटर्न के पास बैठता है जो क्लास संपादित किए बिना व्यवहार जोड़ते हैं। [डेकोरेटर](../डेकोरेटर/) एक ऑब्जेक्ट को लपेटता है और उसका इंटरफ़ेस वही रखता है; एक्सटेंशन ऑब्जेक्ट उसके बगल में एक अलग इंटरफ़ेस जोड़ता है। [विज़िटर](../विज़िटर/) एक तय क्लास पदानुक्रम में ऑपरेशन जोड़ता है; एक्सटेंशन ऑब्जेक्ट एक ऐसी क्लास में इंटरफ़ेस जोड़ता है जिसके ऑपरेशन खुले रहने चाहिए। [रोल ऑब्जेक्ट](../रोल-ऑब्जेक्ट/) एक विशेषीकरण है जहाँ हर एक्सटेंशन उस भूमिका को मॉडल करता है जो सब्जेक्ट एक बिज़नेस संदर्भ में निभाता है, जैसे ग्राहक या आपूर्तिकर्ता, अपनी स्टेट और जीवनचक्र के साथ।

## संरचना

```mermaid
classDiagram
    class Product {
        +sku: string
        +getExtension~T~(key) T or undefined
    }
    class ExtensionRegistry {
        +register~T~(key, factory)
        +create~T~(key, product) T or undefined
    }
    class CustomsDeclaration {
        <<interface>>
        +hsCode() string
        +countryOfOrigin() string
    }
    class Subscription {
        <<interface>>
        +billingInterval() string
        +renewalPriceCents() number
    }
    class ProductCustomsDeclaration
    class ProductSubscription
    class InvoiceBuilder
    Product --> ExtensionRegistry : asks for factories
    CustomsDeclaration <|.. ProductCustomsDeclaration
    Subscription <|.. ProductSubscription
    ProductCustomsDeclaration --> Product : reads
    ProductSubscription --> Product : reads
    InvoiceBuilder --> Product : getExtension(Customs)
    InvoiceBuilder ..> CustomsDeclaration : uses
```

`InvoiceBuilder` जैसा एक क्लाइंट एक `Product` रखता है और `getExtension(Customs)` कॉल करता है। प्रोडक्ट अपना कैश जाँचता है, फिर रजिस्ट्री से पूछता है कि क्या किसी मॉड्यूल ने उस कुंजी के लिए एक फ़ैक्टरी रजिस्टर की है। अगर हाँ, तो फ़ैक्टरी प्रोडक्ट के चारों ओर लिपटा एक `ProductCustomsDeclaration` बनाती है, प्रोडक्ट उसे कैश करता है, और क्लाइंट उसे `CustomsDeclaration` के रूप में टाइप किया हुआ पाता है। अगर कोई फ़ैक्टरी मौजूद नहीं है, या फ़ैक्टरी तय करती है कि यह प्रोडक्ट योग्य नहीं है, तो क्लाइंट `undefined` पाता है और अनुपस्थिति को संभालता है।

## उदाहरण

TypeScript में सबसे कठिन हिस्सा लुकअप को टाइप-सुरक्षित रखना है। एक टाइप किया हुआ कुंजी ऑब्जेक्ट यह करता है: कुंजी एक्सटेंशन के टाइप को एक फ़ैंटम टाइप पैरामीटर के रूप में रखती है, इसलिए `getExtension(Customs)` कॉल साइट पर कास्ट के बिना `CustomsDeclaration | undefined` लौटाता है।

```typescript
// Core catalog module: knows nothing about customs or subscriptions.
export class ExtensionKey<T> {
  declare readonly __type: T; // phantom, never set at run time
  constructor(readonly name: string) {}
}

type Factory<S, T> = (subject: S) => T | undefined;

export class ExtensionRegistry<S> {
  readonly #factories = new Map<ExtensionKey<unknown>, Factory<S, unknown>>();

  register<T>(key: ExtensionKey<T>, factory: Factory<S, T>): void {
    if (this.#factories.has(key)) throw new Error(`Extension already registered: ${key.name}`);
    this.#factories.set(key, factory);
  }

  create<T>(key: ExtensionKey<T>, subject: S): T | undefined {
    const factory = this.#factories.get(key) as Factory<S, T> | undefined;
    return factory?.(subject);
  }
}

export interface ProductData {
  sku: string;
  name: string;
  priceCents: number;
  weightGrams: number;
  attributes: Readonly<Record<string, string>>;
}

export class Product {
  readonly #cache = new Map<ExtensionKey<unknown>, unknown>();

  constructor(readonly data: ProductData, private readonly registry: ExtensionRegistry<Product>) {}

  get sku(): string { return this.data.sku; }

  getExtension<T>(key: ExtensionKey<T>): T | undefined {
    if (this.#cache.has(key)) return this.#cache.get(key) as T | undefined;
    const extension = this.registry.create(key, this);
    this.#cache.set(key, extension);
    return extension;
  }
}

export const productExtensions = new ExtensionRegistry<Product>();
```

कस्टम्स टीम अपने इंटरफ़ेस और अपने कार्यान्वयन की मालिक है। फ़ैक्टरी उन प्रोडक्ट के लिए `undefined` लौटाती है जिनमें कस्टम्स के लिए ज़रूरी एट्रिब्यूट नहीं हैं, इसलिए “यह प्रोडक्ट विदेश नहीं भेजा जा सकता” आधे-भरे ऑब्जेक्ट के बजाय एक गायब एक्सटेंशन के रूप में व्यक्त होता है।

```typescript
// Customs module.
export interface CustomsDeclaration {
  hsCode(): string;
  countryOfOrigin(): string;
  declaredValueCents(quantity: number): number;
}

export const Customs = new ExtensionKey<CustomsDeclaration>("customs");

class ProductCustomsDeclaration implements CustomsDeclaration {
  constructor(private readonly product: Product, private readonly hs: string, private readonly origin: string) {}
  hsCode() { return this.hs; }
  countryOfOrigin() { return this.origin; }
  declaredValueCents(quantity: number) { return this.product.data.priceCents * quantity; }
}

productExtensions.register(Customs, (product) => {
  const { hsCode, originCountry } = product.data.attributes;
  return hsCode && originCountry ? new ProductCustomsDeclaration(product, hsCode, originCountry) : undefined;
});

// Subscriptions module.
export interface Subscription {
  billingInterval(): "monthly" | "yearly";
  renewalPriceCents(): number;
}

export const Subscriptions = new ExtensionKey<Subscription>("subscription");

productExtensions.register(Subscriptions, (product) => {
  const interval = product.data.attributes.billingInterval;
  if (interval !== "monthly" && interval !== "yearly") return undefined;
  const discount = interval === "yearly" ? 0.85 : 1;
  return {
    billingInterval: () => interval,
    renewalPriceCents: () => Math.round(product.data.priceCents * discount),
  };
});
```

क्लाइंट ठीक वही माँगते हैं जो उन्हें चाहिए और अनुपस्थिति को स्पष्ट रूप से संभालते हैं:

```typescript
interface InvoiceLine { product: Product; quantity: number }

function buildCommercialInvoice(lines: InvoiceLine[]) {
  return lines.map(({ product, quantity }) => {
    const customs = product.getExtension(Customs);
    if (!customs) throw new Error(`${product.sku} has no customs data and cannot ship internationally`);
    return {
      sku: product.sku,
      hsCode: customs.hsCode(),
      origin: customs.countryOfOrigin(),
      valueCents: customs.declaredValueCents(quantity),
    };
  });
}

const kettle = new Product(
  { sku: "KETTLE-01", name: "Steel kettle", priceCents: 4_999, weightGrams: 1_200,
    attributes: { hsCode: "8516.71", originCountry: "DE" } },
  productExtensions,
);
const coffeeClub = new Product(
  { sku: "COFFEE-CLUB", name: "Coffee of the month", priceCents: 2_400, weightGrams: 500,
    attributes: { billingInterval: "yearly" } },
  productExtensions,
);

console.log(buildCommercialInvoice([{ product: kettle, quantity: 2 }]));
// [{ sku: "KETTLE-01", hsCode: "8516.71", origin: "DE", valueCents: 9998 }]

const renewal = coffeeClub.getExtension(Subscriptions)?.renewalPriceCents();
console.log(renewal); // 2040
console.log(coffeeClub.getExtension(Customs)); // undefined
```

ध्यान दें कि क्या नहीं हुआ: `Product` ने कभी `CustomsDeclaration` या `Subscription` इम्पोर्ट नहीं किया, और एक चौथी टीम कैटलॉग मॉड्यूल में बदलाव के बिना अपनी कुंजी और फ़ैक्टरी जोड़ सकती है।

## कब उपयोग करें

- एक व्यापक रूप से उपयोग की जाने वाली क्लास वैकल्पिक, टीम-विशिष्ट मेथड आकर्षित करती रहती है, और आप चाहते हैं कि वे क्षमताएँ उन टीमों की हों जिन्हें उनकी ज़रूरत है।
- क्षमताएँ केवल कुछ इंस्टेंस पर लागू होती हैं और उन्हें nullable फ़ील्ड के बजाय “मौजूद या अनुपस्थित” के रूप में मॉडल करना सबसे अच्छा है।
- तीसरे पक्ष या प्लगइन को आपके सोर्स तक पहुँच के बिना आपके ऑब्जेक्ट में इंटरफ़ेस जोड़ने हैं, जैसे IDE और विस्तार योग्य एडिटर में।
- क्षमताओं का समूह खुला है, इसलिए आप उन सबको एक यूनियन टाइप या एक तय इंटरफ़ेस में सूचीबद्ध नहीं कर सकते।
- आप चाहते हैं कि क्लाइंट [इंटरफ़ेस पृथक्करण सिद्धांत](../इंटरफ़ेस-पृथक्करण-सिद्धांत/) के अनुरूप संकीर्ण, भूमिका-विशिष्ट इंटरफ़ेस पर निर्भर हों।

## कब उपयोग न करें

- क्षमताएँ कम और स्थिर हैं। उन्हें क्लास में जोड़ें, या क्लास को बाँटें, और कंपाइलर को हर कॉल जाँचने दें।
- हर इंस्टेंस क्षमता को सपोर्ट करता है। तब यह सब्जेक्ट के अपने इंटरफ़ेस में आता है, और विफल हो सकने वाला एक लुकअप केवल शोर जोड़ता है।
- आपको क्लासों के एक बंद समूह में नए ऑपरेशन जोड़ने हैं। वहाँ [विज़िटर](../विज़िटर/) बेहतर बैठता है।
- आप केवल मौजूदा मेथड के आसपास व्यवहार जोड़ना चाहते हैं, जैसे लॉगिंग या कैशिंग। [डेकोरेटर](../डेकोरेटर/) या एक [प्रॉक्सी](../प्रॉक्सी/) का उपयोग करें।
- “एक्सटेंशन” अपने जीवनचक्र वाली बिज़नेस स्टेट रखते हैं, जैसे एक व्यक्ति का ग्राहक और कर्मचारी दोनों होना। [रोल ऑब्जेक्ट](../रोल-ऑब्जेक्ट/) इसे अधिक सीधे मॉडल करता है।
- आपकी टीम किसी फ़ीचर का हर उपयोग खोजने के लिए स्टैटिक विश्लेषण पर निर्भर है। स्ट्रिंग-कुंजी वाले लुकअप “find references” को विफल करते हैं; अगर आप टाइप की गई कुंजियों का उपयोग नहीं कर सकते, तो दो बार सोचें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सब्जेक्ट का इंटरफ़ेस छोटा और स्थिर रहता है | कॉलर को रन टाइम पर एक गायब एक्सटेंशन संभालना पड़ता है |
| नए इंटरफ़ेस सब्जेक्ट या उसके मौजूदा क्लाइंट संपादित किए बिना जोड़े जाते हैं | व्यवहार मॉड्यूल में बिखरा है, जो पूरी तस्वीर देखना कठिन बनाता है |
| हर टीम अपनी क्षमता, अपने कोड और अपने टेस्ट की मालिक है | रजिस्ट्रेशन क्रम और मॉड्यूल लोडिंग सही होने का हिस्सा बन जाते हैं |
| क्षमताएँ केवल क्लास पर नहीं, इंस्टेंस डेटा पर निर्भर हो सकती हैं | लुकअप और कैशिंग हर ऑब्जेक्ट पर थोड़ा ओवरहेड और मेमोरी जोड़ते हैं |
| क्लाइंट केवल उस संकीर्ण इंटरफ़ेस पर निर्भर हैं जिसका वे उपयोग करते हैं | अति-उपयोग आसान है, जो एक स्पष्ट मॉडल को ढीले टाइप किए हिस्सों की एक थैली में बदल देता है |

केंद्रीय तनाव एक स्थिर, छोटे कोर और खोज-योग्यता के बीच है। जिस क्लास पर हर मेथड हो वह पढ़ने में आसान और बदलने में कठिन है; `getExtension` वाली क्लास बदलने में आसान और पढ़ने में कठिन है, क्योंकि “एक प्रोडक्ट क्या कर सकता है?” का उत्तर अब कई मॉड्यूल द्वारा भरी गई एक रजिस्ट्री में रहता है। टाइप की गई कुंजियों का उपयोग करें, हर सब्जेक्ट टाइप के लिए एक अकेली रजिस्ट्री रखें, और दस्तावेज़ित करें कि कौन-से मॉड्यूल कौन-सी कुंजियाँ रजिस्टर करते हैं, ताकि लचीलापन आपसे सिस्टम के बारे में तर्क करने की क्षमता न छीने।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **टाइप की गई कुंजियाँ स्ट्रिंग से बेहतर हैं।** Gamma के मूल रूप में स्ट्रिंग नामों का उपयोग हुआ। TypeScript में, फ़ैंटम टाइप वाला एक कुंजी ऑब्जेक्ट आपको एक टाइप किया हुआ परिणाम देता है और “find references” को काम करने देता है। सिंबल भी काम करते हैं अगर आप उन्हें एक टाइप की गई लुकअप टेबल के साथ जोड़ें।
- **कैशिंग पर जानबूझकर निर्णय लें।** हर सब्जेक्ट के लिए एक एक्सटेंशन कैश करना सस्ता है और पहचान स्थिर रखता है, लेकिन सब्जेक्ट का डेटा बदलने पर कैश किया गया एक्सटेंशन बासी हो सकता है। या तो सब्जेक्ट को अपरिवर्तनीय बनाएँ या बदलाव पर कैश अमान्य करें।
- **नकारात्मक परिणाम भी कैश करें।** उदाहरण `undefined` संग्रहीत करता है ताकि बार-बार विफल लुकअप फ़ैक्टरी को फिर से न चलाए।
- **रजिस्ट्री को स्पष्ट रखें।** एक मॉड्यूल-स्तरीय रजिस्ट्री सुविधाजनक है लेकिन [ग्लोबल डेटा](../ग्लोबल-डेटा/) की तरह व्यवहार करती है। रजिस्ट्री को सब्जेक्ट में पास करना, जैसा उदाहरण करता है, टेस्ट को अलग रखता है: हर टेस्ट केवल अपने ज़रूरी एक्सटेंशन के साथ अपनी रजिस्ट्री बना सकता है।
- **एक्सटेंशन को सब्जेक्ट को उसकी पीठ पीछे बदलने न दें।** एक एक्सटेंशन को सब्जेक्ट पढ़ना चाहिए या अपनी स्टेट रखनी चाहिए। अगर किसी एक्सटेंशन को कोर डेटा बदलना है, तो सब्जेक्ट के पब्लिक मेथड से होकर जाएँ।
- **एक्सेप्शन नहीं, अनुपस्थिति लौटाएँ।** “सपोर्ट नहीं” एक सामान्य उत्तर है। एक्सेप्शन किसी फ़ैक्टरी के भीतर वास्तविक विफलताओं के लिए रखें।
- **अनुबंध को टेस्ट करें।** हर कुंजी के लिए, फ़ैक्टरी को एक प्रतिनिधि सब्जेक्ट के विरुद्ध टेस्ट करें, उस मामले सहित जहाँ वह कुछ नहीं लौटाती। क्लाइंट को एक हाथ से बने सब्जेक्ट के साथ टेस्ट करें जिसकी रजिस्ट्री एक नकली एक्सटेंशन लौटाती है।

## ज्ञात उपयोग

- Eclipse प्लेटफ़ॉर्म का `IAdaptable` इंटरफ़ेस `getAdapter(Class)` घोषित करता है, और उसका `IAdapterManager` प्लगइन को उन टाइप के लिए एडैप्टर फ़ैक्टरी रजिस्टर करने देता है जिनके वे मालिक नहीं। यह टाइप की गई कुंजी के रूप में क्लास ऑब्जेक्ट वाला एक्सटेंशन ऑब्जेक्ट है।
- Microsoft COM का `IUnknown::QueryInterface` एक क्लाइंट को किसी भी कंपोनेंट से पहचानकर्ता द्वारा दूसरा इंटरफ़ेस माँगने देता है; यह नज़दीकी रूप से संबंधित [एक्सटेंशन इंटरफ़ेस](../एक्सटेंशन-इंटरफ़ेस/) रूप है।
- Robert C. Martin *Agile Software Development, Principles, Patterns, and Practices* में Visitor और उसके रूपों के साथ, एक हल किए गए उदाहरण सहित, इस पैटर्न को प्रस्तुत करते हैं।

## संबंधित पैटर्न

- [एक्सटेंशन इंटरफ़ेस](../एक्सटेंशन-इंटरफ़ेस/): कंपोनेंट स्वयं कई इंटरफ़ेस एक्सपोर्ट करता है जिनके बीच क्लाइंट घूमते हैं; एक्सटेंशन ऑब्जेक्ट एक मौजूदा क्लास से अलग ऑब्जेक्ट जोड़ता है।
- [रोल ऑब्जेक्ट](../रोल-ऑब्जेक्ट/): एक डोमेन-केंद्रित विशेषीकरण जिसमें हर एक्सटेंशन अपनी स्टेट वाली एक भूमिका है, जो सब्जेक्ट के जीवन में जोड़ी और हटाई जाती है।
- [विज़िटर](../विज़िटर/): एक स्थिर क्लास पदानुक्रम में ऑपरेशन जोड़ता है; एक्सटेंशन ऑब्जेक्ट एक ऐसी क्लास में इंटरफ़ेस जोड़ता है जिसके क्लाइंट बदलते रहते हैं।
- [डेकोरेटर](../डेकोरेटर/): वही इंटरफ़ेस रखते हुए व्यवहार जोड़ता है; एक्सटेंशन ऑब्जेक्ट एक अलग इंटरफ़ेस जोड़ता है।
- [अडैप्टर](../अडैप्टर/): एक कंक्रीट एक्सटेंशन अक्सर सब्जेक्ट से उस इंटरफ़ेस तक का एक एडैप्टर होता है जिसकी क्लाइंट अपेक्षा करता है।
- [इंटरफ़ेस पृथक्करण सिद्धांत](../इंटरफ़ेस-पृथक्करण-सिद्धांत/): एक्सटेंशन ऑब्जेक्ट हर क्लाइंट को एक संकीर्ण इंटरफ़ेस देने का एक तरीका है।
- [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/): सब्जेक्ट संशोधन के लिए बंद रहता है जबकि उसके इंटरफ़ेस का समूह खुला रहता है।
- [प्लगइन](../प्लगइन/): प्लगइन अक्सर अपनी क्षमताओं को रजिस्टर की गई एक्सटेंशन फ़ैक्टरी के रूप में योगदान करते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Erich Gamma, “Extension Object”, Robert C. Martin, Dirk Riehle और Frank Buschmann (संपादक), *Pattern Languages of Program Design 3*, Addison-Wesley, 1998 में। पैटर्न का मूल विवरण।
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002। Visitor, Acyclic Visitor और Decorator के साथ Extension Object पर चर्चा करती है।
- Douglas Schmidt, Michael Stal, Hans Rohnert और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000। संबंधित Extension Interface पैटर्न का वर्णन करती है।
- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Adapter, Decorator और Visitor पर पृष्ठभूमि।
- Eclipse दस्तावेज़, “IAdaptable”। <https://help.eclipse.org/latest/topic/org.eclipse.platform.doc.isv/reference/api/org/eclipse/core/runtime/IAdaptable.html>
- Wikipedia, “Component Object Model”। <https://en.wikipedia.org/wiki/Component_Object_Model>
- Wikipedia, “Expression problem”। ऑपरेशन जोड़ने और टाइप जोड़ने के बीच के उस तनाव को रखता है जिसे Extension Object और Visitor विपरीत पक्षों से संबोधित करते हैं। <https://en.wikipedia.org/wiki/Expression_problem>
