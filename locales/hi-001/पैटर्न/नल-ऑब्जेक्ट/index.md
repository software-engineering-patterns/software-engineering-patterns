---
title: नल ऑब्जेक्ट
slug: नल-ऑब्जेक्ट
category: object-oriented-design
kind: pattern
summary: किसी सहयोगी की अनुपस्थिति को एक ऐसे ऑब्जेक्ट से दर्शाएँ जो अपेक्षित इंटरफ़ेस लागू करता है और कुछ नहीं करता, ताकि कॉलर को कभी null की जाँच न करनी पड़े।
aliases:
  - सक्रिय शून्य
  - स्टब (अनौपचारिक)
  - Active Nothing
  - Stub (informal)
tags:
  - polymorphism
  - null-safety
  - behavioral
  - simplification
related:
  - स्पेशल-केस
  - नल-ऑब्जेक्ट-लाएँ
  - स्ट्रैटेजी
  - ऑप्शन-टाइप
  - सिंगलटन
  - फ़ॉलबैक
  - डिपेंडेंसी-इंजेक्शन
  - कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें
---
# नल ऑब्जेक्ट

## सारांश

एक नल ऑब्जेक्ट किसी इंटरफ़ेस का एक ऐसा कार्यान्वयन है जिसके मेथड कुछ नहीं करते, या तटस्थ वैल्यू लौटाते हैं, ताकि वह कहीं भी उस जगह खड़ा हो सके जहाँ एक असली सहयोगी गायब है। `null` संग्रहीत करने और हर उपयोग को `if (x)` में लपेटने के बजाय, आप एक `NoDiscount` या एक `SilentLogger` संग्रहीत करते हैं और उसे किसी भी दूसरे कार्यान्वयन की तरह कॉल करते हैं। शर्तें गायब हो जाती हैं क्योंकि [पॉलीमॉर्फ़िज़्म](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)) आपके लिए “क्या कोई है?” प्रश्न का उत्तर देता है।

## अन्य नाम

सक्रिय शून्य (Active Nothing), एक नाम जो इसी विचार के लिए कुछ पैटर्न साहित्य में दिखता है। लोग कभी-कभी null ऑब्जेक्ट को “stub” कहते हैं, लेकिन टेस्टिंग की शब्दावली में एक [टेस्ट डबल](../टेस्ट-डबल/) एक अलग विचार है।

## उद्देश्य

एक गायब ऑब्जेक्ट के लिए एक स्थानापन्न देना जिसका इंटरफ़ेस वही हो और व्यवहार जानबूझकर तटस्थ हो, ताकि क्लाइंट “अनुपस्थित” और “उपस्थित” को एक समान ढंग से संभाल सकें।

## समस्या

आपका चेकआउट एक कार्ट, एक वैकल्पिक प्रमोशन, एक वैकल्पिक लॉयल्टी अकाउंट और एक वैकल्पिक ऑडिट लॉग से कुल की गणना करता है। मेहमानों का कोई लॉयल्टी अकाउंट नहीं होता, अधिकांश कार्ट में कोई प्रमोशन नहीं होता, और ऑडिट लॉग केवल कुछ व्यापारियों के लिए सक्षम है। इनमें से हर “वैकल्पिक” सहयोगी अनुपस्थित होने पर `null` है:

```typescript
function total(cart: Cart, promo: Promotion | null, loyalty: LoyaltyAccount | null, audit: AuditLog | null): number {
  let amount = cart.subtotalCents;
  if (promo) amount -= promo.discountFor(cart);
  if (loyalty && loyalty.tier !== "none") amount -= loyalty.redeemablePoints() / 10;
  if (audit) audit.record("total", { amount });
  if (loyalty) loyalty.accruePoints(amount);
  return amount;
}
```

आठ पंक्तियों में पाँच जाँचें, और वही जाँचें रसीद रेंडरर, ऑर्डर पुष्टि ईमेल और रिफ़ंड फ़्लो में दोहराई जाती हैं। पिछले महीने कोई एक भूल गया: एक मेहमान रिफ़ंड ने `null` पर `loyalty.reversePoints()` कॉल किया और प्रोडक्शन में एरर फेंका। Tony Hoare ने null रेफ़रेंस को अपनी “अरबों डॉलर की गलती” कहा; यह उसकी एक छोटी किस्त है। नियम “कोई प्रमोशन नहीं का मतलब कोई छूट नहीं” एक बिज़नेस नियम है, और यह हर कॉल साइट पर एक `null` जाँच के रूप में बिखरा है।

## संदर्भ और प्रभावी कारक

- **सहयोगी वैध रूप से वैकल्पिक है।** मेहमानों का कोई लॉयल्टी अकाउंट नहीं होता। यह एक सामान्य स्थिति है, एरर नहीं।
- **“अनुपस्थित” का एक स्पष्ट तटस्थ व्यवहार है।** कोई प्रमोशन नहीं का मतलब शून्य छूट; कोई ऑडिट लॉग नहीं का मतलब कुछ भी दर्ज न करना।
- **कई कॉल साइट सहयोगी का उपयोग करती हैं।** उनमें से हर एक वही जाँच दोहराती है, और उनमें से कोई भी उसे भूल सकती है।
- **क्लाइंट को जानने की ज़रूरत नहीं होनी चाहिए।** चेकआउट फ़्लो को छूट की राशि की परवाह है, इसकी नहीं कि कोई प्रमोशन ऑब्जेक्ट मौजूद है या नहीं।
- **कुछ अनुपस्थितियाँ असली एरर हैं।** एक गायब पेमेंट विधि “कुछ न करो” वाली स्थिति नहीं है; उसे छिपाने से किसी से शुल्क नहीं लिया जाएगा और सामान भेज दिया जाएगा।
- **मौन व्यवहार बग को ढक सकता है।** अगर वायरिंग असली लॉगर देना भूल जाए, तो एक null लॉगर चुपचाप सब कुछ निगल लेगा।

## समाधान

वह इंटरफ़ेस परिभाषित करें जिसका क्लाइंट उपयोग करते हैं। एक और कार्यान्वयन जोड़ें, null ऑब्जेक्ट, जिसके मेथड तटस्थ काम करते हैं: शून्य, एक ख़ाली सूची, `false`, अपरिवर्तित इनपुट, या कुछ भी नहीं लौटाना। जहाँ भी सहयोगी `null` होता, वहाँ इसके बजाय null ऑब्जेक्ट दें। क्लाइंट बिना शर्त मेथड कॉल करते हैं।

प्रतिभागी हैं:

- **एब्स्ट्रैक्ट ऑब्जेक्ट**: इंटरफ़ेस, जैसे `Promotion`।
- **असली ऑब्जेक्ट**: सार्थक कार्यान्वयन, जैसे `PercentOff`।
- **null ऑब्जेक्ट**: कुछ-न-करने वाला कार्यान्वयन, जैसे `NoPromotion`। यह स्टेटलेस है, इसलिए एक साझा इंस्टेंस काफ़ी है (अक्सर एक [सिंगलटन](../सिंगलटन/) या एक मॉड्यूल कॉन्स्टेंट)।
- **क्लाइंट**: वह कोड जो अनुपस्थिति की जाँच किए बिना इंटरफ़ेस का उपयोग करता है।

यह पैटर्न [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/) का एक लक्षित उपयोग है, और इसे लाने वाली रीफ़ैक्टरिंग [नल ऑब्जेक्ट लाएँ](../नल-ऑब्जेक्ट-लाएँ/) है।

नल ऑब्जेक्ट Martin Fowler के [स्पेशल केस](../स्पेशल-केस/) पैटर्न का एक विशेष मामला है। एक Special Case ऑब्जेक्ट किसी भी असाधारण स्थिति को उसके अपने व्यवहार के साथ दर्शाता है: एक `UnknownCustomer` जिसका प्रदर्शित नाम “Occupant” है, या एक `MissingAddress` जो शिपिंग रोकता है। एक नल ऑब्जेक्ट सबसे संकीर्ण प्रकार है, जहाँ विशेष व्यवहार “कुछ न करना” है। अगर आपके स्थानापन्न को गैर-तटस्थ व्यवहार चाहिए, तो आप एक Special Case लिख रहे हैं।

## संरचना

```mermaid
classDiagram
    class Checkout {
        +total(cart, promotion, loyalty, audit) Receipt
    }
    class Promotion {
        <<interface>>
        +discountFor(cart) number
        +describe() string
    }
    class PercentOff {
        +discountFor(cart) number
        +describe() string
    }
    class NoPromotion {
        +discountFor(cart) number
        +describe() string
    }
    Checkout --> Promotion
    Promotion <|.. PercentOff
    Promotion <|.. NoPromotion
```

`Checkout` केवल `Promotion` पर निर्भर है। जब ख़रीदार ने एक कोड डाला, तो उसे एक `PercentOff` मिलता है; जब नहीं डाला, तो उसे `NoPromotion` मिलता है, जो शून्य छूट और एक ख़ाली विवरण लौटाता है। `Checkout` कभी नहीं पूछता कि उसके पास कौन-सा है। लॉयल्टी अकाउंट और ऑडिट लॉग के लिए यही आकार दोहराया जाता है।

## उदाहरण

तटस्थ परिणामों को ध्यान में रखकर इंटरफ़ेस परिभाषित करें, फिर हर एक के लिए एक null कार्यान्वयन लिखें।

```typescript
interface Cart { id: string; subtotalCents: number; customerId?: string }

interface Promotion {
  discountFor(cart: Cart): number;
  describe(): string;
}

interface LoyaltyAccount {
  redeemableCents(): number;
  accrue(spentCents: number): Promise<void>;
  reverse(refundedCents: number): Promise<void>;
}

interface AuditLog {
  record(event: string, data: Record<string, unknown>): void;
}

// Real implementations
class PercentOff implements Promotion {
  constructor(private readonly code: string, private readonly percent: number, private readonly capCents: number) {}
  discountFor(cart: Cart): number {
    return Math.min(Math.round(cart.subtotalCents * this.percent / 100), this.capCents);
  }
  describe(): string { return `${this.code}: ${this.percent}% off`; }
}

// Null objects: neutral behavior, no state, one shared instance each.
export const NoPromotion: Promotion = Object.freeze({
  discountFor: () => 0,
  describe: () => "",
});

export const NoLoyalty: LoyaltyAccount = Object.freeze({
  redeemableCents: () => 0,
  accrue: async () => {},
  reverse: async () => {},
});

export const NoAudit: AuditLog = Object.freeze({ record: () => {} });
```

क्लाइंट में कोई `null` जाँच नहीं है। यह उस बिज़नेस नियम की तरह पढ़ा जाता है जिसे यह लागू करता है:

```typescript
interface Receipt { lines: string[]; totalCents: number }

class Checkout {
  constructor(private readonly audit: AuditLog = NoAudit) {}

  async total(cart: Cart, promotion: Promotion, loyalty: LoyaltyAccount): Promise<Receipt> {
    const discount = promotion.discountFor(cart);
    const redeemed = Math.min(loyalty.redeemableCents(), cart.subtotalCents - discount);
    const totalCents = cart.subtotalCents - discount - redeemed;

    await loyalty.accrue(totalCents);
    this.audit.record("checkout.total", { cartId: cart.id, discount, redeemed, totalCents });

    const lines = [promotion.describe(), redeemed > 0 ? `Points: -${redeemed}` : ""].filter(Boolean);
    return { lines, totalCents };
  }
}
```

अनुपस्थिति का निर्णय किनारे पर चला जाता है, जहाँ डेटा लोड होता है। वही एकमात्र जगह है जो जानती है कि कोई प्रमोशन कोड डाला गया था या ख़रीदार एक मेहमान है:

```typescript
interface PromotionStore { byCode(code: string): Promise<Promotion | undefined> }
interface LoyaltyStore { forCustomer(customerId: string): Promise<LoyaltyAccount | undefined> }

async function resolvePromotion(store: PromotionStore, code: string | undefined): Promise<Promotion> {
  if (!code) return NoPromotion;
  return (await store.byCode(code)) ?? NoPromotion;
}

async function resolveLoyalty(store: LoyaltyStore, customerId: string | undefined): Promise<LoyaltyAccount> {
  if (!customerId) return NoLoyalty;
  return (await store.forCustomer(customerId)) ?? NoLoyalty;
}

declare const promotions: PromotionStore;
declare const loyaltyAccounts: LoyaltyStore;

const guestCart: Cart = { id: "c-981", subtotalCents: 8_400 };
const receipt = await new Checkout().total(
  guestCart,
  await resolvePromotion(promotions, undefined),
  await resolveLoyalty(loyaltyAccounts, guestCart.customerId),
);
console.log(receipt); // { lines: [], totalCents: 8400 }
```

जो रिफ़ंड फ़्लो क्रैश हुआ था वह अब बिना शर्त `loyalty.reverse(amount)` कॉल करता है, और मेहमानों के लिए यह कुछ नहीं करता। ध्यान दें कि `resolvePromotion` एक अज्ञात कोड को `NoPromotion` से मैप करता है। यह एक प्रोडक्ट निर्णय है: अगर ख़रीदार को बताया जाना चाहिए कि उनका कोड अमान्य है, तो वहाँ null ऑब्जेक्ट गलत उपकरण है, और फ़ंक्शन को एक ऐसा परिणाम लौटाना चाहिए जिस पर UI कार्रवाई कर सके।

## कब उपयोग करें

- सामान्य संचालन में एक सहयोगी वैकल्पिक है और “अनुपस्थित” का एक स्पष्ट तटस्थ व्यवहार है (कोई छूट नहीं, कोई लॉगिंग नहीं, कोई सूचनाएँ नहीं, एक ख़ाली सूची)।
- एक सहयोगी के लिए वही `null` जाँच कई कॉल साइट पर दोहराई जाती है।
- आप एक सुरक्षित डिफ़ॉल्ट के साथ एक वैकल्पिक कंस्ट्रक्टर निर्भरता चाहते हैं, जैसे एक लॉगर या मेट्रिक्स सिंक जो डिफ़ॉल्ट रूप से कुछ नहीं करता।
- एक [स्ट्रैटेजी](../स्ट्रैटेजी/) को एक “कुछ न करो” रूप चाहिए (कोई कम्प्रेशन नहीं, कोई रीट्राई नहीं, कोई रेट लिमिट नहीं)।
- आप एक ट्री या श्रृंखला में ऑब्जेक्ट जोड़ रहे हैं और आपको एक समापक चाहिए जो सुरक्षित रूप से रिकर्शन समाप्त करे (एक ख़ाली नोड, एक श्रृंखला-के-अंत वाला हैंडलर)।

## कब उपयोग न करें

- अनुपस्थिति एक एरर है जिसे कॉलर को संभालना चाहिए। एक गायब पेमेंट विधि या एक गायब आवश्यक कॉन्फ़िगरेशन वैल्यू को ज़ोर से विफल होना चाहिए; [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/) देखें।
- कॉलर को जानना है कि असली चीज़ मौजूद है या नहीं और अलग व्यवहार करना है। अगर आप `if (promo === NoPromotion)` बिखरा हुआ पाते हैं, तो आपने अतिरिक्त चरणों के साथ जाँच फिर से ला दी है। एक [ऑप्शन टाइप](../ऑप्शन-टाइप/) का उपयोग करें ताकि टाइप सिस्टम स्पष्ट संचालन के लिए मजबूर करे।
- इंटरफ़ेस में ऐसे मेथड हैं जो डेटा लौटाते हैं जिसकी कोई सार्थक तटस्थ वैल्यू नहीं (एक `customerName()`, एक `shippingAddress()`)। कोई भी नकली वैल्यू एक झूठ है जो एक उपयोगकर्ता तक पहुँचेगा। स्पष्ट व्यवहार वाला एक [स्पेशल केस](../स्पेशल-केस/), या एक स्पष्ट अनुपस्थिति टाइप, बेहतर है।
- आपको एक ऐसा फ़ॉलबैक चाहिए जो असली सर्विस के विफल होने पर कुछ उपयोगी करे, जैसे कैश किया गया डेटा देना। वह एक [फ़ॉलबैक](../फ़ॉलबैक/) है, null ऑब्जेक्ट नहीं।
- भाषा पहले से आपको संक्षिप्त, जाँची गई वैकल्पिकता देती है और केवल एक या दो कॉल साइट हैं। एक कॉल साइट पर `promo?.discountFor(cart) ?? 0` ठीक है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| दोहराई गई `null` जाँचें और भूली गई जाँचों से होने वाले क्रैश हटाता है | असली एरर छिपा सकता है, जैसे एक निर्भरता जिसे जोड़ा जाना था लेकिन नहीं जोड़ा गया |
| क्लाइंट कोड रक्षात्मक शाखाओं के बिना बिज़नेस नियम की तरह पढ़ा जाता है | हर इंटरफ़ेस के लिए एक और क्लास, और इंटरफ़ेस बढ़ने के साथ उसे तालमेल में रखना पड़ता है |
| तटस्थ व्यवहार एक बार, इंटरफ़ेस के बगल में परिभाषित होता है | “तटस्थ” हमेशा स्पष्ट नहीं होता; एक गलत डिफ़ॉल्ट चुपचाप फैलता है |
| स्टेटलेस null ऑब्जेक्ट सिंगलटन के रूप में स्वतंत्र रूप से साझा किए जा सकते हैं | कॉलर एब्स्ट्रैक्शन लीक किए बिना अनुपस्थित और उपस्थित में अंतर करने की क्षमता खो देते हैं |
| वैकल्पिक निर्भरताओं के लिए डिफ़ॉल्ट के रूप में अच्छा काम करता है | जब कुछ नहीं होता और कुछ विफल नहीं होता तो डीबगिंग भ्रामक हो सकती है |

केंद्रीय तनाव सरलता और दृश्यता के बीच है। एक null ऑब्जेक्ट आम “करने को कुछ नहीं” वाले रास्ते को क्लाइंट से गायब कर देता है, जो ठीक सही है जब अनुपस्थिति सामान्य और हानिरहित हो। वही गायब होना तब ख़तरनाक है जब अनुपस्थिति एक गलती का संकेत हो, क्योंकि प्रोग्राम चलता रहता है और कुछ नहीं करता। null ऑब्जेक्ट का उपयोग वास्तव में वैकल्पिक सहयोगियों के लिए करें जिनका तटस्थ व्यवहार निर्विवाद हो, और जहाँ भी कॉलर को ध्यान देना ज़रूरी हो वहाँ स्पष्ट अनुपस्थिति टाइप या एक्सेप्शन का उपयोग करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **null ऑब्जेक्ट को स्टेटलेस और साझा बनाएँ।** हर इंटरफ़ेस के लिए एक फ़्रीज़ किया गया इंस्टेंस काफ़ी है। नए बनाने के बजाय इसे एक कॉन्स्टेंट के रूप में एक्सपोर्ट करें।
- **null ऑब्जेक्ट को इंटरफ़ेस के बगल में रखें।** जब कोई `Promotion` में एक मेथड जोड़ता है, तो कंपाइलर उसी फ़ाइल में `NoPromotion` को चिह्नित करेगा, और लेखक जानबूझकर उसका तटस्थ व्यवहार तय करेगा।
- **सीमा पर अनुपस्थिति हल करें।** किसी डेटाबेस लुकअप या एक वैकल्पिक इनपुट से आए `undefined` को उस बिंदु पर null ऑब्जेक्ट में बदलें जहाँ डेटा डोमेन में प्रवेश करता है। `null` और null ऑब्जेक्ट को एक ही फ़ील्ड में साथ न रहने दें।
- **तटस्थ लौटाएँ, नकली नहीं।** शून्य, ख़ाली कलेक्शन और नो-ऑप तटस्थ हैं। किसी डेटा फ़ील्ड में “N/A” जैसा प्लेसहोल्डर स्ट्रिंग एक [स्पेशल केस](../स्पेशल-केस/) है और उसे उसी रूप में नाम दिया और टेस्ट किया जाना चाहिए।
- **अगर ज़रूरी हो तो कम लॉग करें।** हर कॉल को लॉग करने वाला null ऑब्जेक्ट अपने उद्देश्य को विफल कर देता है। अगर मौन वायरिंग गलतियाँ आपको चिंतित करती हैं, तो कंपोज़िशन रूट में असर्ट करें कि प्रोडक्शन वायरिंग null कार्यान्वयन का उपयोग नहीं करती।
- **पहचान जाँच का अति-उपयोग न करें।** शाखा बनाने के लिए null ऑब्जेक्ट से तुलना करना एक संकेत है कि कॉलर को अनुपस्थिति के बारे में जानना है; एक [ऑप्शन टाइप](../ऑप्शन-टाइप/) या एक समृद्ध Special Case पर स्विच करें।
- **तटस्थ व्यवहार को टेस्ट करें।** हर null ऑब्जेक्ट के लिए एक छोटा टेस्ट साबित करता है कि वह वास्तव में कुछ नहीं करता और दस्तावेज़ित तटस्थ वैल्यू लौटाता है।

## ज्ञात उपयोग

- .NET का `Microsoft.Extensions.Logging.Abstractions` पैकेज `NullLogger` और `NullLoggerFactory` देता है, जिनका उपयोग कोई लॉगिंग कॉन्फ़िगर न होने पर डिफ़ॉल्ट के रूप में होता है।
- Java 11 ने `OutputStream.nullOutputStream()`, `InputStream.nullInputStream()` और `Writer.nullWriter()` जोड़े।
- Go का `io.Discard` एक राइटर है जिस पर सभी राइट सफल होते हैं और कुछ नहीं करते।
- Java का `Collections.emptyList()` और इसी तरह के ख़ाली कलेक्शन कलेक्शन के लिए null ऑब्जेक्ट हैं: इटरेशन बस कुछ नहीं करता।
- SLF4J एक नो-ऑपरेशन लॉगर बाइंडिंग के साथ आता है जो कोई असली बाइंडिंग मौजूद न होने पर सारा लॉग आउटपुट फेंक देती है।
- Unix का `/dev/null` उसी विचार का फ़ाइल-सिस्टम संस्करण है।

## संबंधित पैटर्न

- [स्पेशल केस](../स्पेशल-केस/): सामान्य पैटर्न; एक नल ऑब्जेक्ट वह Special Case है जिसका व्यवहार “कुछ न करना” है।
- [नल ऑब्जेक्ट लाएँ](../नल-ऑब्जेक्ट-लाएँ/): वह रीफ़ैक्टरिंग जो दोहराई गई null जाँचों को इस पैटर्न से बदलती है।
- [स्ट्रैटेजी](../स्ट्रैटेजी/): एक null ऑब्जेक्ट अक्सर “नो-ऑप” स्ट्रैटेजी होता है।
- [ऑप्शन टाइप](../ऑप्शन-टाइप/): उलटा तरीका; यह अनुपस्थिति को स्पष्ट बनाता है और कॉलर को उसे संभालने के लिए मजबूर करता है।
- [सिंगलटन](../सिंगलटन/): स्टेटलेस null ऑब्जेक्ट स्वाभाविक रूप से साझा अकेले इंस्टेंस हैं।
- [फ़ॉलबैक](../फ़ॉलबैक/): अनुपस्थिति के लिए तटस्थ व्यवहार के बजाय, विफलता पर उपयोगी वैकल्पिक व्यवहार देता है।
- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): null ऑब्जेक्ट वैकल्पिक इंजेक्ट की गई निर्भरताओं के लिए अच्छे डिफ़ॉल्ट बनाते हैं।
- [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/): वह सामान्य तकनीक जिसे यह पैटर्न null जाँचों पर लागू करता है।

## संदर्भ और आगे पढ़ने के लिए

- Bobby Woolf, “Null Object”, Robert C. Martin, Dirk Riehle और Frank Buschmann (संपादक), *Pattern Languages of Program Design 3*, Addison-Wesley, 1998 में। मूल पैटर्न विवरण।
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, “Special Case”। <https://martinfowler.com/eaaCatalog/specialCase.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। “Introduce Special Case” देखें (पहले संस्करण में “Introduce Null Object” कहा गया)। <https://refactoring.com/catalog/introduceSpecialCase.html>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। “Introduce Null Object” देखें।
- Tony Hoare, “Null References: The Billion Dollar Mistake”, QCon London में वार्ता, 2009। <https://www.infoq.com/presentations/Null-References-The-Billion-Dollar-Mistake-Tony-Hoare/>
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002। Null Object पर एक अध्याय शामिल है।
- Wikipedia, “Null object pattern”। <https://en.wikipedia.org/wiki/Null_object_pattern>
- Refactoring.Guru, “Introduce Null Object”। <https://refactoring.guru/introduce-null-object>
