---
title: प्रिमिटिव ऑब्सेशन
slug: प्रिमिटिव-ऑब्सेशन
category: code-smells
kind: code-smell
summary: धन, identifiers, email पते, और इकाइयों जैसी domain अवधारणाओं को अपने types के बजाय ख़ाली strings और numbers से दर्शाया जाता है।
aliases:
  - प्रिमिटिव जुनून
  - आदिम प्रकारों का जुनून
  - स्ट्रिंगली टाइप्ड कोड
  - Primitive Obsession
  - Stringly Typed Code
tags:
  - refactoring
  - type-safety
  - domain-modeling
  - value-objects
related:
  - वैल्यू-ऑब्जेक्ट
  - ब्रांडेड-टाइप
  - पार्स-करें-वैलिडेट-नहीं
  - प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें
  - डेटा-क्लम्प्स
  - मनी
  - मैजिक-नंबर
  - दोहराए-गए-स्विच
---
# प्रिमिटिव ऑब्सेशन

## सारांश

Primitive Obsession भाषा के built-in types के साथ domain विचारों को दर्शाने की आदत है: एक कीमत `number` के रूप में, एक ग्राहक ID `string` के रूप में, एक email पता `string` के रूप में, एक order स्थिति `string` के रूप में, एक दूरी `number` के रूप में जिसकी इकाई एक टिप्पणी में रहती है। कोड compile होता है, लेकिन types लगभग कुछ नहीं कहते, इसलिए उन मानों के बारे में नियम (मान्य formats, अनुमत operations, इकाइयाँ, मुद्राएँ) बिखरे या लापता रह जाते हैं। इलाज हर अवधारणा को अपना एक छोटा type देना और उसे अपने नियम ले जाने देना है।

## लक्षण

- `string` और `number` से भरे function signatures जहाँ parameter नाम सारा स्पष्टीकरण करते हैं: `transfer(fromAccountId: string, toAccountId: string, amount: number, currency: string)`।
- एक ही format (email, postal code, SKU, phone number) का validation कई entry points पर दोहराया गया, अक्सर थोड़े अलग regular expressions के साथ।
- types के स्थान पर टिप्पणियाँ या नामकरण परिपाटियाँ: `timeoutMs`, `priceCents`, `weightKg`, `// ISO 4217 code`।
- अंकगणित जो अर्थ को अनदेखा करता है: अलग मुद्राओं में राशियाँ जोड़ना, seconds में एक अवधि की milliseconds वाली से तुलना करना, floating point के साथ धन round करना।
- strings या numbers में रखे type codes (`status: "pending" | "paid"` बेहतर है, लेकिन सादा `string` सामान्य है), कई स्थानों पर उन पर switches के साथ। [दोहराए गए स्विच](../दोहराए-गए-स्विच/) देखें।
- bugs जहाँ अलग प्रकार के दो identifiers बदल दिए गए: जहाँ एक ग्राहक ID अपेक्षित था वहाँ एक order ID पास किया गया। compiler इसे पकड़ नहीं सका क्योंकि दोनों `string` थे।
- `stringUtils` या `moneyHelpers` जैसे नामों वाले utility modules जो व्यवहार रखते हैं जो एक domain type का होना चाहिए।

## यह नुकसानदेह क्यों है

types सबसे सस्ता प्रलेखन और सबसे सस्ता परीक्षण हैं जो आपके पास कभी होगा। Primitive Obsession दोनों को छोड़ देता है।

- **अमान्य मान स्वतंत्र रूप से बहते हैं।** एक `string` कुछ भी रख सकता है, इसलिए एक email पता प्राप्त करने वाले हर function को या तो इसे फिर से validate करना होगा या भरोसा करना होगा कि किसी ने किया। व्यवहार में कुछ paths भूल जाते हैं, और विकृत data database या payment प्रदाता तक पहुँचता है।
- **गड़बड़ियाँ compile होती हैं।** जब IDs, राशियाँ, और इकाइयाँ एक primitive type साझा करते हैं, उन्हें बदलना एक मौन bug है। इकाई भ्रम का सबसे प्रसिद्ध उदाहरण 1999 में NASA के [Mars Climate Orbiter](https://en.wikipedia.org/wiki/Mars_Climate_Orbiter) का नुकसान है, जब software के एक टुकड़े ने pound-force seconds में impulse मान उत्पन्न किए और दूसरे ने उन्हें newton-seconds के रूप में उपभोग किया। आपके दाँव कम हैं, लेकिन तंत्र वही है।
- **व्यवहार का कोई घर नहीं।** धन को rounding नियम, मुद्रा जाँच, और formatting चाहिए। एक `number` उन्हें नहीं रख सकता, इसलिए वे services और helpers में फैल जाते हैं, और हर प्रति थोड़ा अलग round करती है। वह फैलाव नियम बदलने पर [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) की ओर ले जाता है।
- **परिशुद्धता और प्रतिनिधित्व लीक होते हैं।** धन के लिए floating-point `number` का उपयोग `0.1 + 0.2 !== 0.3` जैसी त्रुटियों को आमंत्रित करता है। एक बार प्रतिनिधित्व हर जगह एक ख़ाली primitive हो, इसे बदलना (integer minor units, या `bigint` में) का मतलब हर उपयोग को छूना है।
- **कोड domain को छिपाता है।** `(string, string, number, string)` देखने वाला एक पाठक कुछ नहीं सीखता। `(AccountId, AccountId, Money)` देखने वाला एक पाठक domain सीखता है।

संक्षेप में, Primitive Obsession [type safety](https://en.wikipedia.org/wiki/Type_safety) को ठीक वहीं छोड़ देता है जहाँ आपके business नियम रहते हैं।

## कारण

- **primitives हमेशा हाथ में हैं।** `string` लिखने की कोई लागत नहीं; एक class लिखने में कुछ मिनट और एक नाम लगता है। दबाव में, primitive हर बार जीतता है।
- **सीमाएँ primitive हैं।** HTTP, JSON, SQL, और environment variables सभी strings और numbers में बोलते हैं। उन्हें पढ़ने वाला कोड primitive types रखता है जब तक कोई जानबूझकर बदलता नहीं।
- **एक विश्वास कि छोटे types overhead हैं।** कुछ developers एक एक-field class को औपचारिकता मानते हैं, या प्रदर्शन के बारे में चिंता करते हैं। TypeScript में, एक branded type की run time पर कोई लागत नहीं।
- **क्रमिक आवश्यकताएँ।** एक एकल-मुद्रा दुकान में एक कीमत एक `number` के रूप में शुरू होती है। दो साल बाद दुकान euros में भी बेचती है, और `number` हर जगह है।
- **types के बजाय type codes।** variants को अलग types या एक [tagged union](https://en.wikipedia.org/wiki/Tagged_union) के बजाय एक string या integer code के रूप में दर्शाना smell का एक क्लासिक रूप है।

## उदाहरण

एक marketplace के लिए एक payments module sellers को भुगतान करता है। सब कुछ एक primitive है।

```typescript
interface Payout {
  sellerId: string;
  orderId: string;
  amount: number;   // dollars, or is it cents?
  currency: string; // "USD", "EUR", ...
  email: string;
}

function platformFee(amount: number): number {
  return Math.round(amount * 0.12 * 100) / 100; // 12%, rounded to cents
}

function createPayout(orderId: string, sellerId: string, gross: number, currency: string, email: string): Payout {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Invalid email");
  return { sellerId, orderId, amount: gross - platformFee(gross), currency, email };
}

function totalPaidOut(payouts: Payout[]): number {
  return payouts.reduce((sum, p) => sum + p.amount, 0); // adds USD to EUR without complaint
}

// Arguments swapped: sellerId and orderId are both strings, so this compiles.
const p = createPayout("seller_81", "ord_1042", 199.99, "USD", "shop@example.com");
```

इस छोटे snippet में चार समस्याएँ छिपी हैं। `orderId` और `sellerId` call site पर बदल दिए गए और किसी ने ध्यान नहीं दिया। `amount` floating-point dollars है, इसलिए शुल्क एक cent से बह सकते हैं। `totalPaidOut` ख़ुशी से dollars को euros में जोड़ता है। और email regular expression codebase में कई में से एक है; seller-signup module एक अलग का उपयोग करता है।

refactoring धन और email पर [प्रिमिटिव को ऑब्जेक्ट से बदलें](../प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें/) लागू करती है, और identifiers के लिए एक [ब्रांडेड टाइप](../ब्रांडेड-टाइप/) का उपयोग करती है, जिसकी run time पर कोई लागत नहीं।

```typescript
// Identifiers: zero-cost nominal types.
declare const brand: unique symbol;
type Brand<T, B extends string> = T & { readonly [brand]: B };
export type SellerId = Brand<string, "SellerId">;
export type OrderId = Brand<string, "OrderId">;

export const SellerId = (raw: string): SellerId => {
  if (!raw.startsWith("seller_")) throw new Error(`Not a seller id: ${raw}`);
  return raw as SellerId;
};
export const OrderId = (raw: string): OrderId => {
  if (!raw.startsWith("ord_")) throw new Error(`Not an order id: ${raw}`);
  return raw as OrderId;
};

// Money: integer minor units plus a currency, with the rules inside.
export type Currency = "USD" | "EUR" | "GBP";

export class Money {
  private constructor(readonly minorUnits: number, readonly currency: Currency) {}

  static of(minorUnits: number, currency: Currency): Money {
    if (!Number.isSafeInteger(minorUnits)) throw new Error("Money must be a whole number of minor units");
    return new Money(minorUnits, currency);
  }

  static zero(currency: Currency): Money {
    return new Money(0, currency);
  }

  plus(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.minorUnits + other.minorUnits, this.currency);
  }

  minus(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.minorUnits - other.minorUnits, this.currency);
  }

  percent(rate: number): Money {
    return new Money(Math.round((this.minorUnits * rate) / 100), this.currency);
  }

  format(locale = "en-US"): string {
    return new Intl.NumberFormat(locale, { style: "currency", currency: this.currency }).format(this.minorUnits / 100);
  }

  private assertSameCurrency(other: Money): void {
    if (other.currency !== this.currency) throw new Error(`Cannot combine ${this.currency} with ${other.currency}`);
  }
}

// Email: parsed once, trusted afterwards.
export class EmailAddress {
  private constructor(readonly value: string) {}

  static parse(raw: string): EmailAddress {
    const trimmed = raw.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed)) throw new Error(`Invalid email: ${raw}`);
    return new EmailAddress(trimmed);
  }

  toString(): string {
    return this.value;
  }
}

interface Payout { sellerId: SellerId; orderId: OrderId; net: Money; email: EmailAddress }

const PLATFORM_FEE_PERCENT = 12;

function createPayout(orderId: OrderId, sellerId: SellerId, gross: Money, email: EmailAddress): Payout {
  return { sellerId, orderId, net: gross.minus(gross.percent(PLATFORM_FEE_PERCENT)), email };
}

function totalPaidOut(payouts: Payout[], currency: Currency): Money {
  return payouts.reduce((sum, p) => sum.plus(p.net), Money.zero(currency)); // throws on mixed currencies
}

// Usage: raw input is converted once, at the edge.
const payout = createPayout(
  OrderId("ord_1042"),
  SellerId("seller_81"),
  Money.of(19_999, "USD"),
  EmailAddress.parse("Shop@Example.com"),
);
console.log(payout.net.format()); // "$175.99"

// createPayout(SellerId("seller_81"), OrderId("ord_1042"), ...) is now a compile error.
```

हर अवधारणा अब अपने नियम ले जाती है। बदले IDs compile समय पर विफल होते हैं। धन integer cents है, इसलिए $199.99 का 12 प्रतिशत एक बार, एक स्थान पर, $24.00 तक round होता है, और शुद्ध $175.99 है। मुद्राओं को मिलाना एक अर्थहीन योग उत्पन्न करने के बजाय throw करता है। email को ठीक एक बार, किनारे पर, normalize और validate किया जाता है, जो [पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/) के पीछे का मूल विचार है: एक बार आप एक `EmailAddress` रखते हैं, आपको इसे फिर कभी जाँचना नहीं पड़ता।

आपको हर चीज़ के लिए एक class की ज़रूरत नहीं। एक branded type का उपयोग करें जब अवधारणा का पहचान से परे कोई व्यवहार नहीं (अधिकांश IDs)। एक class या functions के साथ एक अपरिवर्तनीय object का उपयोग करें जब इसके नियम और operations हों (धन, email, तिथि सीमाएँ)। codes के एक छोटे बंद set के लिए string literals के एक union का उपयोग करें, और जब व्यवहार code द्वारा भिन्न होने लगे तो इसे polymorphic types में बढ़ावा दें।

## मददगार रीफ़ैक्टरिंग

- [प्रिमिटिव को ऑब्जेक्ट से बदलें](../प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें/): प्राथमिक इलाज। primitive को एक छोटी class में लपेटें, फिर इसका उपयोग करने वाले व्यवहार को उस class में ले जाएँ। *Refactoring* के पहले संस्करण में यह Replace Data Value with Object के रूप में दिखा।
- [टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/): जब एक primitive type code अलग व्यवहार चलाता है, तो codes को types में बदलें।
- [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/): type codes के types बनने के बाद स्वाभाविक अनुवर्ती।
- [क्लास निकालें](../क्लास-निकालें/) और [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/): जब कई primitives एक साथ यात्रा करते हैं (उदाहरण के लिए राशि और मुद्रा), वे एक [डेटा क्लम्प्स](../डेटा-क्लम्प्स/) भी हैं, और एक object बनने चाहिए।
- [मैजिक लिटरल बदलें](../मैजिक-लिटरल-बदलें/): उन literal मानों को नाम दें जिन्हें primitives आकर्षित करते हैं, जैसे `0.12` या `"USD"`।

## कब उपयोग करें

ये वे स्थितियाँ हैं जहाँ smell सहना एक उचित विकल्प है।

- सिस्टम सीमाओं पर, प्रिमिटिव सही प्रतिनिधित्व हैं। जेसन पेलोड, डेटाबेस पंक्तियाँ, यूआरएल पैरामीटर, और लॉग फ़ील्ड प्रिमिटिव रहने चाहिए; जैसे ही डेटा आपके कोड में आए डोमेन टाइप में बदलें, और जितनी देर से हो सके वापस बाहर।
- मान का कोई नियम और कोई व्यवहार नहीं है, और यह एक या दो स्थानों पर दिखता है। एक डिस्प्ले लेबल या एक मुक्त-पाठ नोट एक स्ट्रिंग है, और इसे लपेटना कुछ नहीं जोड़ता।
- प्रदर्शन-महत्वपूर्ण संख्यात्मक कोड (ज्यामिति, सिग्नल प्रोसेसिंग, गेम भौतिकी) जहाँ एक तंग लूप में ऑब्जेक्ट आवंटित करने की एक मापी गई लागत है। टाइपस्क्रिप्ट ब्रांडेड टाइप कुछ सुरक्षा रखते हुए लागत से बचते हैं।
- अल्पकालिक स्क्रिप्ट और प्रोटोटाइप, जहाँ टाइप की कमी नुकसान पहुँचा सके उससे पहले कोड फेंक दिया जाएगा।

## कब उपयोग न करें

ये वे स्थितियाँ हैं जहाँ आपको smell के साथ जीने के बजाय इसे ठीक करना चाहिए।

- धन, इकाइयों वाली मात्राएँ, और अवधियाँ। ये ग़लत संभाले जाने पर महँगे bugs पैदा करते हैं, और नियम (rounding, मुद्रा, रूपांतरण) एक घर के हक़दार होने के लिए पर्याप्त सूक्ष्म हैं।
- अलग entities के identifiers जो उन्हीं functions से बहते हैं। एक बदला ID ग़लत ग्राहक से charge कर सकता है या tenants के बीच data लीक कर सकता है।
- एक validated format वाले मान (email, phone number, IBAN, SKU) जो एक से अधिक path से सिस्टम में प्रवेश करते हैं।
- type codes जिन पर कई modules switch करते हैं।
- कोई भी primitive जिसका अर्थ आप वर्तमान में एक प्रत्यय (`Ms`, `Cents`, `Kg`) या एक टिप्पणी से समझाते हैं।

## संबंधित पैटर्न

- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): design pattern जो इस smell को ठीक करता है: एक छोटा, अपरिवर्तनीय type जो अपने मान द्वारा परिभाषित है और अपने नियम ले जाता है।
- [ब्रांडेड टाइप](../ब्रांडेड-टाइप/): शून्य run-time लागत पर nominal typing के लिए एक TypeScript तकनीक, identifiers के लिए आदर्श।
- [पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/): कच्चे input को एक बार, सीमा पर, एक सटीक type में बदलें, ताकि बाक़ी कोड इस पर भरोसा कर सके।
- [मनी](../मनी/): मौद्रिक राशियों के लिए क्लासिक value object, Fowler की *Patterns of Enterprise Application Architecture* से।
- [डेटा क्लम्प्स](../डेटा-क्लम्प्स/): कई मान जो एक साथ हैं। Primitive Obsession एक मान है जो एक type चाहता है; Data Clumps एक समूह है जो एक चाहता है।
- [मैजिक नंबर](../मैजिक-नंबर/): एक अस्पष्ट literal। संबंधित क्योंकि primitives literals को आकर्षित करते हैं, लेकिन एक नामित स्थिरांक फिर भी type समस्या को अनसुलझा छोड़ता है।
- [दोहराए गए स्विच](../दोहराए-गए-स्विच/): type codes को primitives के रूप में रखने का सामान्य परिणाम।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, Kent Beck के योगदान के साथ, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, अध्याय 3, “Bad Smells in Code”। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Replace Primitive with Object”, refactoring catalog। <https://refactoring.com/catalog/replacePrimitiveWithObject.html>
- Martin Fowler, “ValueObject”, martinfowler.com। <https://martinfowler.com/bliki/ValueObject.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, “Money”। <https://martinfowler.com/eaaCatalog/money.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003।
- Ward Cunningham, “The CHECKS Pattern Language of Information Integrity”, 1994, Whole Value pattern सहित। <https://c2.com/ppr/checks.html>
- Alexis King, “Parse, don't validate”, 2019। <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003। <https://www.informit.com/store/refactoring-workbook-9780321109293>
- Wikipedia, “Mars Climate Orbiter”। <https://en.wikipedia.org/wiki/Mars_Climate_Orbiter>
