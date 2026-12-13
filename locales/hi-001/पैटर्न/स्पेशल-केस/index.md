---
title: स्पेशल केस
slug: स्पेशल-केस
category: enterprise-application
kind: pattern
summary: एक विशेष मामले को, जैसे एक लापता, अज्ञात, या मिटाया गया ग्राहक, उसके अपने ऑब्जेक्ट से दर्शाएँ जो वही इंटरफ़ेस लागू करता है और समझदार व्यवहार देता है, ताकि कॉलर उसके लिए जाँच करना बंद कर दें।
aliases:
  - स्पेशल केस
  - विशेष मामला
  - Special Case
tags:
  - poeaa
  - polymorphism
  - null-handling
  - domain-model
related:
  - नल-ऑब्जेक्ट
  - स्पेशल-केस-लाएँ
  - नल-ऑब्जेक्ट-लाएँ
  - ऑप्शन-टाइप
  - कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें
  - रिज़ल्ट-टाइप
  - डोमेन-मॉडल
  - पॉलीमॉर्फ़िज़्म
---
# स्पेशल केस

## सारांश

Special Case एक बार-बार आने वाली “अगर यह अनोखा वाला है, तो कुछ और करो” जाँच को एक ऑब्जेक्ट से बदलता है। जब एक ग्राहक लापता, अज्ञात, या मिटाया गया हो, तो lookup एक `MissingCustomer` या `GuestCustomer` लौटाता है जो सामान्य ग्राहक इंटरफ़ेस लागू करता है और हर प्रश्न का उत्तर उस व्यवहार से देता है जिसका वह मामला हक़दार है। कॉलर हर ग्राहक को एक जैसा मानते हैं, और हर अनोखे मामले के बारे में ज्ञान दर्जनों `if` statements के बजाय एक क्लास में रहता है।

## उद्देश्य

एक विशेष मामले के लिए डुप्लिकेट शर्त लॉजिक हटाएँ, उस मामले को उसका अपना subtype देकर, ऐसे व्यवहार के साथ जो मामले के लिए सही हो, ताकि कॉलर जाँचने के बजाय [polymorphism](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)) पर निर्भर रह सकें।

## समस्या

एक ऑनलाइन स्टोर की ऑर्डर पाइपलाइन की कल्पना करें। ऑर्डर एक ग्राहक का संदर्भ देते हैं, लेकिन हर ऑर्डर के पास एक उपयोग योग्य नहीं:

- **अतिथि checkouts** के पास कोई ग्राहक खाता ही नहीं, केवल रसीद के लिए एक ईमेल।
- **मिटाए गए ग्राहकों** ने एक गोपनीयता अनुरोध किया; उनका खाता डिलीट हो गया, लेकिन उनके ऐतिहासिक ऑर्डर लेखा के लिए बने रहने चाहिए।

ग्राहक lookup `Customer | null` लौटाता है, और हर उपभोक्ता `null` को अपने तरीक़े से संभालता है:

```typescript
const customer = await customers.findById(order.customerId); // Customer | null
const name = customer ? customer.name : "Guest";
const discount = customer?.tier === "gold" ? 0.1 : 0;
const points = customer ? Math.floor(total / 100) : 0;
if (customer?.marketingOptIn) await newsletter.enroll(customer.email);
const receiptTo = customer?.email ?? order.guestEmail; // undefined for erased customers
```

वही जाँचें checkout सर्विस, ऑर्डर इतिहास पेज, इनवॉइस जनरेटर, loyalty जॉब, और सपोर्ट console में दिखती हैं। वे असहमत हैं। इतिहास पेज मिटाए गए ग्राहकों के लिए “अतिथि” कहता है, जो ग़लत है और सपोर्ट स्टाफ़ को भ्रमित करता है। इनवॉइस जनरेटर जाँच पूरी तरह भूल गया और महीने में एक बार मिटाए गए ग्राहकों पर crash करता है। loyalty जॉब अतिथियों को अंक देता है क्योंकि किसी ने एक जगह `customer?.points ?? 0` और दूसरी जगह `customer ? ... : 0` लिखा। एक तीसरा अनोखा मामला (“ग्राहक खाता निलंबित”) जोड़ने का मतलब उन जाँचों में से हर एक को खोजना और संपादित करना होगा।

Tony Hoare ने null संदर्भ को अपनी “अरब-डॉलर की ग़लती” कहा; यह उसका रोज़मर्रा का, स्थानीय संस्करण है। [null pointer](https://en.wikipedia.org/wiki/Null_pointer) यहाँ वास्तव में समस्या नहीं। समस्या यह है कि विशेष मामले का व्यवहार है, और वह व्यवहार हर call site पर फिर से आविष्कार किया जा रहा है।

## संदर्भ और प्रभावी कारक

- **मामला दोहराता है।** कई कॉलरों को एक ही असामान्य स्थिति संभालनी है।
- **संभालना हर जगह अधिकतर एक जैसा है।** “अतिथियों को कोई छूट नहीं मिलती और वे कोई अंक नहीं कमाते” एक बिज़नेस नियम है, प्रति-स्क्रीन निर्णय नहीं।
- **कई विशेष मामले हो सकते हैं**, हर एक अलग नियमों के साथ: एक अतिथि के पास अभी भी एक रसीद पता है; एक मिटाए गए ग्राहक के पास नहीं।
- **कुछ कॉलरों को वास्तव में जानना है।** सपोर्ट console को साफ़ “मिटाया गया” कहना है, और कुछ वर्कफ़्लो को आगे बढ़ने से इनकार करना है।
- **चुप डिफ़ॉल्ट बग छिपा सकते हैं।** एक ऑब्जेक्ट जो चुपचाप “शून्य” उत्तर देता है, एक वास्तविक डेटा समस्या को ढक सकता है जिसे ज़ोर से विफल होना चाहिए था।
- **टाइप को मदद करनी चाहिए।** TypeScript में, एक nullable return टाइप जाँचों को मजबूर करता है; एक विशेष मामला उनकी ज़रूरत हटाता है, जो केवल तभी अच्छा है जब डिफ़ॉल्ट व्यवहार सही हो।

## समाधान

हर विशेष मामले के लिए एक subclass (या उसी इंटरफ़ेस का एक और कार्यान्वयन) बनाएँ, और जहाँ भी मामला उठे वहाँ `null`, एक जादुई मान, या एक त्रुटि लौटाने के बजाय उसका एक इंस्टेंस लौटाएँ। हर विशेष-मामला क्लास हर मेथड का उत्तर उस व्यवहार से देती है जिसका वह मामला हक़दार है: एक प्रदर्शन नाम, एक शून्य छूट, कोई मार्केटिंग पता नहीं, इत्यादि।

प्रतिभागी हैं:

- **आम इंटरफ़ेस**: हर ग्राहक क्या कर सकता है, जैसे `displayName()`, `loyaltyDiscountRate()`, `pointsFor(total)`।
- **सामान्य कार्यान्वयन**: असली चीज़, जैसे `RegisteredCustomer`।
- **विशेष मामले**: हर मामले के लिए एक क्लास, जैसे `GuestCustomer` और `ErasedCustomer`, हर एक अपने व्यवहार के साथ।
- **उत्पादक**: repository, factory, या finder जो तय करता है कि कौन सा ऑब्जेक्ट लौटाना है। यह वह एकमात्र जगह है जो जानती है कि हर मामले को कैसे पहचानना है।

*Patterns of Enterprise Application Architecture* (PoEAA) में, Fowler Special Case को एक subclass के रूप में वर्णित करते हैं जो विशेष मामलों के लिए विशेष व्यवहार देती है, और वे [नल ऑब्जेक्ट](../नल-ऑब्जेक्ट/) को Special Case के एक विशेष मामले के रूप में नामित करते हैं। अंतर को सीधा रखना सार्थक है:

- एक **Null Object** “कुछ नहीं” की जगह लेता है और कुछ नहीं करता: एक logger जो संदेशों को फेंक देता है, एक छूट जो शून्य घटाती है। आमतौर पर एक होता है, और वह तटस्थ है।
- एक **Special Case** डोमेन में एक अर्थपूर्ण स्थिति की जगह लेता है और उसके लिए कुछ विशिष्ट करता है। कई हो सकते हैं (लापता, अज्ञात, अतिथि, मिटाया गया, निलंबित), और हर एक का वास्तविक व्यवहार हो सकता है, जैसे एक अतिथि का रसीद पता या एक मिटाए गए ग्राहक का “पूर्व ग्राहक” लेबल।

विचार ऑब्जेक्ट से पुराना है: IEEE 754 floating-point अंकगणित के अपने विशेष मामले [NaN](https://en.wikipedia.org/wiki/NaN) और अनंतताओं में हैं: विशेष मान जो अंकगणित को तोड़े बिना उसमें बहते हैं।

## संरचना

```mermaid
classDiagram
    class Customer {
        <<interface>>
        +kind: string
        +displayName() string
        +loyaltyDiscountRate() number
        +pointsFor(totalCents) number
        +receiptAddress() string
        +marketingAddress() string
    }
    class RegisteredCustomer
    class GuestCustomer
    class ErasedCustomer
    class CustomerDirectory {
        +forOrder(order) Promise~Customer~
    }
    Customer <|.. RegisteredCustomer
    Customer <|.. GuestCustomer
    Customer <|.. ErasedCustomer
    CustomerDirectory ..> Customer : always returns one
```

`CustomerDirectory` एकमात्र कोड है जो तय करता है कि कौन सा मामला लागू होता है। यह कभी `null` नहीं लौटाता। हर कॉलर `Customer` इंटरफ़ेस के साथ काम करता है, और हर कार्यान्वयन अपने तरीक़े से उत्तर देता है। `kind` property उस दुर्लभ कॉलर के लिए उपलब्ध रहती है जिसे मामलों में भेद करना है, जैसे सपोर्ट console।

## उदाहरण

इंटरफ़ेस और सामान्य कार्यान्वयन:

```typescript
export interface Customer {
  readonly kind: "registered" | "guest" | "erased";
  displayName(): string;
  loyaltyDiscountRate(): number;
  pointsFor(totalCents: number): number;
  receiptAddress(): string | undefined;
  marketingAddress(): string | undefined;
}

type Tier = "standard" | "silver" | "gold";
const TIER_DISCOUNT: Record<Tier, number> = { standard: 0, silver: 0.05, gold: 0.1 };

export class RegisteredCustomer implements Customer {
  readonly kind = "registered";

  constructor(
    readonly id: string,
    private readonly name: string,
    private readonly email: string,
    private readonly tier: Tier,
    private readonly marketingOptIn: boolean,
  ) {}

  displayName(): string { return this.name; }
  loyaltyDiscountRate(): number { return TIER_DISCOUNT[this.tier]; }
  pointsFor(totalCents: number): number { return Math.floor(totalCents / 100); }
  receiptAddress(): string { return this.email; }
  marketingAddress(): string | undefined { return this.marketingOptIn ? this.email : undefined; }
}
```

दो विशेष मामले, हर एक अपने नियमों के साथ। एक अतिथि को अभी भी एक रसीद मिलती है; एक मिटाए गए ग्राहक को ऐसा कुछ नहीं मिलता जो उसकी पहचान कर सके। मिटाए गए मामले की कोई स्टेट नहीं, इसलिए एक जमा हुआ इंस्टेंस सबकी सेवा करता है।

```typescript
export class GuestCustomer implements Customer {
  readonly kind = "guest";

  constructor(private readonly checkoutEmail: string) {}

  displayName(): string { return "Guest"; }
  loyaltyDiscountRate(): number { return 0; }      // loyalty requires an account
  pointsFor(): number { return 0; }
  receiptAddress(): string { return this.checkoutEmail; }
  marketingAddress(): undefined { return undefined; } // no consent was ever given
}

export class ErasedCustomer implements Customer {
  static readonly instance: ErasedCustomer = Object.freeze(new ErasedCustomer());
  readonly kind = "erased";

  private constructor() {}

  displayName(): string { return "Former customer"; }
  loyaltyDiscountRate(): number { return 0; }
  pointsFor(): number { return 0; }
  receiptAddress(): undefined { return undefined; }
  marketingAddress(): undefined { return undefined; }
}
```

उत्पादक वह अकेली जगह है जो हर मामले को पहचानती है:

```typescript
export interface Order {
  id: string;
  customerId: string | null; // null for guest checkout
  guestEmail: string | null;
  subtotalCents: number;
}

interface CustomerRow { id: string; name: string; email: string; tier: Tier; marketing_opt_in: boolean }
interface CustomerStore { findRow(id: string): Promise<CustomerRow | undefined> }

export class CustomerDirectory {
  constructor(private readonly store: CustomerStore) {}

  async forOrder(order: Order): Promise<Customer> {
    if (order.customerId === null) {
      if (!order.guestEmail) throw new Error(`Guest order ${order.id} has no email; data is corrupt`);
      return new GuestCustomer(order.guestEmail);
    }
    const row = await this.store.findRow(order.customerId);
    if (!row) return ErasedCustomer.instance;
    return new RegisteredCustomer(row.id, row.name, row.email, row.tier, row.marketing_opt_in);
  }
}
```

कॉलर अब उन बिज़नेस नियमों की तरह पढ़ते हैं जिन्हें वे लागू करते हैं, अनुपस्थिति के लिए किसी जाँच के बिना:

```typescript
interface Mailer { send(to: string, subject: string, body: string): Promise<void> }
interface Newsletter { enroll(email: string): Promise<void> }

interface Confirmation { greeting: string; totalCents: number; pointsEarned: number }

export async function confirmOrder(
  order: Order,
  directory: CustomerDirectory,
  mailer: Mailer,
  newsletter: Newsletter,
): Promise<Confirmation> {
  const customer = await directory.forOrder(order);

  const discountCents = Math.round(order.subtotalCents * customer.loyaltyDiscountRate());
  const totalCents = order.subtotalCents - discountCents;
  const pointsEarned = customer.pointsFor(totalCents);
  const greeting = `Thanks, ${customer.displayName()}!`;

  const receiptTo = customer.receiptAddress();
  if (receiptTo) await mailer.send(receiptTo, `Order ${order.id}`, `${greeting} Total: ${totalCents / 100}`);

  const marketingTo = customer.marketingAddress();
  if (marketingTo) await newsletter.enroll(marketingTo);

  return { greeting, totalCents, pointsEarned };
}
```

दो जाँचें बची हैं, रसीद और मार्केटिंग पतों पर, और यह ईमानदार है: एक पता वास्तव में वैकल्पिक डेटा है, इसलिए मेथड `string | undefined` कहती है और [ऑप्शन टाइप](../ऑप्शन-टाइप/) अनुशासन लागू होता है। जो चला गया वह हर जाँच है जो केवल मामला-विशिष्ट व्यवहार देने के लिए मौजूद थी। बाद में एक `SuspendedCustomer` जोड़ने का मतलब एक नई क्लास और `CustomerDirectory` में एक नई शाखा है; `confirmOrder`, इतिहास पेज, और इनवॉइस जनरेटर नहीं बदलते।

सपोर्ट console, जिसे मामलों में भेद करना है, एक संपूर्ण `switch` के साथ `kind` उपयोग करता है ताकि compiler किसी भी नए मामले को फ़्लैग करे:

```typescript
function supportLabel(customer: Customer): string {
  switch (customer.kind) {
    case "registered": return customer.displayName();
    case "guest": return `Guest checkout (receipt to ${customer.receiptAddress()})`;
    case "erased": return "Account erased at customer request";
  }
}
```

## कब उपयोग करें

- कई कॉलर एक ही विशेष मामले (लापता, अज्ञात, अतिथि, डिफ़ॉल्ट, समाप्त) के लिए जाँचते हैं और फिर एक ही काम करते हैं।
- मामले का अर्थपूर्ण डोमेन व्यवहार है, जैसे एक लेबल, एक मूल्य नियम, या एक पात्रता निर्णय, केवल “छोड़ो” नहीं।
- कई अलग विशेष मामले मौजूद हैं, हर एक अपने नियमों के साथ, और उनके लिए जाँचें फैल रही हैं।
- आप बाद में हर कॉलर को छुए बिना नए विशेष मामले जोड़ना चाहते हैं।
- एक क्वेरी को हमेशा कुछ उपयोग योग्य लौटाना होगा, जैसे प्रदर्शन या रिपोर्टिंग के लिए lookups जहाँ “नहीं मिला” एक सामान्य परिणाम है।

## कब उपयोग न करें

- अनुपस्थिति एक त्रुटि है जिसे कॉलर को संभालना होगा, जैसे एक ऐसे ग्राहक के लिए भुगतान जो मौजूद होना चाहिए। एक हानिरहित स्थानापन्न लौटाना एक बग छिपाएगा; throw करें, या एक [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/) लौटाएँ।
- कॉलर वास्तव में इसमें भिन्न हैं कि वे मामले को कैसे मानते हैं। तब एक [ऑप्शन टाइप](../ऑप्शन-टाइप/) (या सख़्त null जाँचों वाला एक nullable टाइप) अधिक ईमानदार है: यह हर कॉलर को निर्णय लेने के लिए मजबूर करता है।
- केवल एक या दो call sites मामले के लिए जाँचते हैं। एक शर्त एक क्लास पदानुक्रम से सरल है।
- “समझदार डिफ़ॉल्ट” हर मेथड के लिए समझदार नहीं। अगर विशेष मामले की आधी मेथड “समर्थित नहीं” throw करती हैं, तो abstraction ग़लत है।
- जब विशेष मामले को लेखन में एक entity का रूप धारण करना हो, जैसे उसे सहेजना या अपडेट करना। विशेष मामले पठन और निर्णयों के लिए सबसे अच्छे हैं, persistence के लिए नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कई कॉलरों में डुप्लिकेट शर्तें हटाता है | विश्वसनीय डिफ़ॉल्ट के पीछे वास्तविक त्रुटियाँ छिपा सकता है |
| मामला-विशिष्ट व्यवहार हर मामले के लिए एक क्लास में रहता है | अधिक क्लास, और कॉलर एक नज़र में नहीं देख सकते कि एक मामला विशेष है |
| नए मामले कॉलरों को संपादित किए बिना जोड़े जाते हैं | इंटरफ़ेस की हर मेथड को हर मामले के लिए एक सही उत्तर चाहिए |
| कॉलर रक्षात्मक जाँचों के बिना बिज़नेस नियमों की तरह पढ़ते हैं | पहचान और समानता को सावधानी चाहिए: दो अतिथि एक ही ग्राहक नहीं |
| जहाँ भेद चाहिए वहाँ संपूर्ण टाइप जाँचों के साथ स्वाभाविक रूप से जुड़ता है | “छूट शून्य क्यों है?” debug करने का मतलब यह जानना है कि एक विशेष मामला लौटाया गया |

केंद्रीय तनाव कॉलरों के लिए सुविधा और मामले की दृश्यता के बीच है। एक विशेष मामला आम रास्ते को स्वच्छ बनाता है, लेकिन डिज़ाइन से यह असामान्य मामले को सामान्य दिखाता है। यह ठीक सही है जब बिज़नेस के पास मामले के लिए एक परिभाषित उत्तर हो (अतिथियों को कोई छूट नहीं मिलती) और ख़तरनाक जब मामला एक समस्या का संकेत देता है (एक ग्राहक रिकॉर्ड जो मौजूद होना चाहिए लेकिन नहीं है)। Special Case वहाँ उपयोग करें जहाँ डोमेन के पास स्वयं स्थिति के लिए एक नाम और नियम हों, उन कुछ जगहों के लिए एक `kind` या समान property रखें जिन्हें मामलों में भेद करना है, और जहाँ अनुपस्थिति एक निर्णय माँगती है वहाँ त्रुटियाँ या option types लौटाते रहें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **मामले को एक जगह पहचानें।** विशेष मामला बनाने वाला repository, finder, या factory एकमात्र कोड होना चाहिए जो उसे पहचानना जानता हो।
- **हर मामले को एक डोमेन नाम दें।** `GuestCustomer` और `ErasedCustomer` `NullCustomer` से अधिक कहते हैं। अगर आप मामले को बिज़नेस भाषा में नाम नहीं दे सकते, तो यह एक Null Object हो सकता है, या बिल्कुल मामला न हो।
- **एक विभेदक को संयम से उजागर करें।** एक `kind` property (या Fowler की `isNull` या `isUnknown` क्वेरी) उन कुछ कॉलरों को ऐसा करने देती है जिन्हें मामलों में भेद करना है। अगर अधिकांश कॉलर इसे जाँचते हैं, तो पैटर्न मदद नहीं कर रहा।
- **stateless इंस्टेंस साझा करें।** बिना फ़ील्ड वाला एक विशेष मामला एक अकेला जमा हुआ इंस्टेंस हो सकता है, जैसा `ErasedCustomer.instance` है।
- **समानता और पहचान के साथ सावधान रहें।** विशेष मामलों में आमतौर पर एक id नहीं होती। ग्राहक के अनुसार ऑर्डर समूहबद्ध करने वाले कोड को सभी अतिथियों को एक ग्राहक के रूप में एक साथ नहीं गठरी बनाना चाहिए।
- **विशेष मामलों को ऐसे persist न करें जैसे वे entities हों।** एक `GuestCustomer` को एक save मेथड में पास होने से रोकें, उदाहरण के लिए लेखन ऑपरेशन को केवल ठोस entity टाइप पर रखकर।
- **हर मामले की हर मेथड टेस्ट करें।** हर विशेष मामला इंटरफ़ेस का एक पूर्ण कार्यान्वयन है; एक लापता या ग़लत डिफ़ॉल्ट एक बिज़नेस बग है।
- **TypeScript विकल्प।** एक discriminated union और संपूर्ण `switch` के साथ, आप मामलों को सादे डेटा के रूप में रख सकते हैं और व्यवहार को फ़ंक्शनों में रख सकते हैं। वह शर्तों को वापस फ़ंक्शनों में ले जाता है लेकिन उन्हें compiler द्वारा जाँचा रखता है। ऑब्जेक्ट तब चुनें जब प्रति मामला व्यवहार समृद्ध हो और बढ़ता हो; एक union तब चुनें जब मामले कम और स्थिर हों।
- **refactoring से पहुँचें।** [स्पेशल केस लाएँ](../स्पेशल-केस-लाएँ/) (Fowler की *Refactoring*, दूसरा संस्करण) और [नल ऑब्जेक्ट लाएँ](../नल-ऑब्जेक्ट-लाएँ/) बिखरी जाँचों से पैटर्न तक का क्रमिक रास्ता वर्णित करते हैं, जो [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/) का एक लक्षित उपयोग है।

## ज्ञात उपयोग

- Django का प्रमाणीकरण फ़्रेमवर्क `request.user` को एक `AnonymousUser` ऑब्जेक्ट पर सेट करता है जब कोई लॉग इन नहीं है। यह उपयोगकर्ता इंटरफ़ेस को विशेष व्यवहार के साथ लागू करता है (उदाहरण के लिए, `is_authenticated` false है और इसकी कोई अनुमतियाँ नहीं), इसलिए views को एक लापता उपयोगकर्ता के लिए जाँचने की ज़रूरत नहीं।
- Spring Security अप्रमाणित अनुरोधों के लिए सुरक्षा context को एक अनाम प्रमाणीकरण token से भर सकता है, ताकि सुरक्षा कोड के पास जाँचने को हमेशा एक प्रमाणीकरण ऑब्जेक्ट हो।
- IEEE 754 floating-point अंकगणित NaN और धनात्मक और ऋणात्मक अनंत को विशेष मानों के रूप में परिभाषित करता है जो गणनाओं को रोकने के बजाय उनमें फैलते हैं।
- Java का `Collections.emptyList()` और समान मेथड साझा, अपरिवर्तनीय ख़ाली संग्रह लौटाते हैं, ताकि कॉलर `null` की जाँच किए बिना iterate कर सकें।

## संबंधित पैटर्न

- [नल ऑब्जेक्ट](../नल-ऑब्जेक्ट/): सबसे सरल विशेष मामला, अनुपस्थिति के लिए एक तटस्थ “कुछ न करो” स्थानापन्न; Special Case इसे अर्थपूर्ण, संभवतः कई, मामलों तक सामान्यीकृत करता है।
- [स्पेशल केस लाएँ](../स्पेशल-केस-लाएँ/): वह refactoring जो बार-बार की जाँचों को एक विशेष-मामला ऑब्जेक्ट से बदलती है।
- [नल ऑब्जेक्ट लाएँ](../नल-ऑब्जेक्ट-लाएँ/): null-object रूपांतर के लिए refactoring।
- [ऑप्शन टाइप](../ऑप्शन-टाइप/): विपरीत चुनाव, अनुपस्थिति को स्पष्ट बनाना ताकि हर कॉलर को उसे संभालना हो।
- [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/): तब उपयोग करें जब “विशेष मामला” वास्तव में एक विफलता हो जिस पर कॉलर को प्रतिक्रिया देनी है।
- [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/): वह सामान्य तकनीक जिसे Special Case एक बार-बार आने वाली शर्त पर लागू करता है।
- [पॉलीमॉर्फ़िज़्म](../पॉलीमॉर्फ़िज़्म/): बदलते व्यवहार को बदलने वाले टाइप को सौंपने का GRASP सिद्धांत।
- [डोमेन मॉडल](../डोमेन-मॉडल/): विशेष मामले एक समृद्ध डोमेन मॉडल में सबसे मूल्यवान हैं, जहाँ मामले वास्तविक बिज़नेस नियम ढोते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। मूल कैटलॉग प्रविष्टि, “Special Case”। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Special Case”, martinfowler.com पर कैटलॉग सारांश। <https://martinfowler.com/eaaCatalog/specialCase.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। “Introduce Special Case” देखें। <https://refactoring.com/catalog/introduceSpecialCase.html>
- Bobby Woolf, “Null Object”, Robert C. Martin, Dirk Riehle और Frank Buschmann (संपादक), *Pattern Languages of Program Design 3*, Addison-Wesley, 1998 में।
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। “Introduce Null Object” देखें।
- Django दस्तावेज़ीकरण, “django.contrib.auth”, `AnonymousUser` ऑब्जेक्ट सहित। <https://docs.djangoproject.com/en/stable/ref/contrib/auth/>
- Spring Security संदर्भ, “Anonymous Authentication”। <https://docs.spring.io/spring-security/reference/servlet/authentication/anonymous.html>
- Wikipedia, “Null object pattern”। <https://en.wikipedia.org/wiki/Null_object_pattern>
