---
title: ऑप्शन टाइप
slug: ऑप्शन-टाइप
category: functional
kind: pattern
summary: एक ऐसे मान को जो अनुपस्थित हो सकता है एक स्पष्ट type से दर्शाएँ, या तो Some(value) या None, ताकि compiler null को खिसकने देने के बजाय हर कॉलर से ग़ायब मामला संभलवाए।
aliases:
  - ऑप्शन टाइप
  - विकल्प प्रकार
  - मेबी
  - ऑप्शनल
  - Option Type
  - Maybe
  - Optional
tags:
  - functional-programming
  - type-safety
  - null-safety
  - error-handling
related:
  - रिज़ल्ट-टाइप
  - नल-ऑब्जेक्ट
  - फ़ंक्टर
  - मोनाड
  - बीजगणितीय-डेटा-टाइप
  - अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें
  - स्पेशल-केस
  - पार्स-करें-वैलिडेट-नहीं
---
# ऑप्शन टाइप

## सारांश

एक option type एक ऐसे मान को लपेटता है जो शायद मौजूद न हो। `Option<A>` type का एक मान या तो `Some(a)` है या `None`, और आप अंदर के `a` का उपयोग पहले यह कहे बिना नहीं कर सकते कि कोई न होने पर क्या होता है। अनुपस्थिति हर संदर्भ में एक अदृश्य संभावना ([null pointer](https://en.wikipedia.org/wiki/Null_pointer)) से type signature में चली जाती है, जहाँ compiler उसे जाँचता है। TypeScript में, `strictNullChecks` के तहत `T | undefined` पहले से आपको इसका अधिकांश देता है; एक स्पष्ट `Option` अपनी जगह तब कमाता है जब अनुपस्थिति को nest होना हो, generic कोड से गुज़रना हो, या दूसरे लिपटे मानों के साथ श्रृंखलित होना हो।

## अन्य नाम

मेबी (Maybe; Haskell, Elm), ऑप्शनल (Optional; Java, Swift), ऑप्शन (Option; Rust, Scala, F#, OCaml)। स्विफ़्ट का `T?` और Kotlin का `T?` compiler द्वारा जाँचे [nullable types](https://en.wikipedia.org/wiki/Nullable_type) हैं, एक निकट संबंधित डिज़ाइन।

## उद्देश्य

“यहाँ शायद कोई मान न हो” को type का हिस्सा बनाएँ, ताकि अनुपस्थिति हर उपयोग पर दृश्यमान हो, ठीक वहाँ संभाली जाए जहाँ वह मायने रखती है, और भूलना असंभव हो।

## समस्या

एक ई-कॉमर्स सर्विस ऑर्डर भेजती है। हर ऑर्डर का अपना shipping पता हो सकता है; अगर नहीं, तो ग्राहक का डिफ़ॉल्ट पता उपयोग होता है; और अगर ग्राहक के पास भी कोई नहीं है, तो ऑर्डर को ग्राहक के एक जोड़ने की प्रतीक्षा करनी होगी। पता चुनने वाला कोड हानिरहित दिखता है:

```typescript
function shippingAddressFor(order: Order): Address {
  return order.shippingAddress || customers.get(order.customerId).defaultAddress;
}
```

इसके run time पर विफल होने के तीन तरीक़े हैं, और signature में उनमें से किसी का कोई संकेत नहीं। ग्राहक lookup एक हटाए गए खाते के लिए `undefined` लौटा सकता है, और `undefined` पर `.defaultAddress` फेंकता है। डिफ़ॉल्ट पता स्वयं `null` हो सकता है, इसलिए फ़ंक्शन एक `Address` का वादा करता है और `null` लौटाता है, और crash तीन कॉल बाद label printer में होता है। और `||` एक ख़ाली-string field को ग़ायब मानता है, जो शायद किसी का इरादा था या शायद नहीं।

टोनी होरे, जिन्होंने 1965 में ALGOL W में null संदर्भ पेश किए, ने बाद में इस निर्णय को अपनी “अरब-डॉलर की ग़लती” कहा, क्योंकि हर संदर्भ type चुपचाप एक ऐसा मान शामिल करता है जो वास्तव में उस type का नहीं है। गहरी समस्या स्वयं null नहीं है; यह है कि type `Address` कुछ नहीं कहता कि आपको वास्तव में एक मिलेगा या नहीं।

एक दूसरी, सूक्ष्म समस्या उसी सर्विस के cache में दिखती है। ग्राहक profiles cache होते हैं, इस तथ्य सहित कि एक ग्राहक मौजूद नहीं है (negative caching), ताकि एक हटाए गए खाते के लिए बार-बार lookups डेटाबेस तक न पहुँचें। `Map<string, Profile | undefined>` के साथ, `cache.get(id)` “cache नहीं हुआ” और “ग़ायब के रूप में cache हुआ” दोनों के लिए `undefined` लौटाता है। अनुपस्थिति के दो अलग प्रकार एक में ढह जाते हैं।

## संदर्भ और प्रभावी कारक

- **अनुपस्थिति सामान्य है।** lookups चूकते हैं, वैकल्पिक fields छोड़े जाते हैं, खोजें कुछ नहीं पातीं। ये त्रुटियाँ नहीं हैं।
- **अनुपस्थिति भूलना आसान है।** अगर type इसे नहीं दिखाता, तो हर कॉलर को इसे याद रखना होगा, और कुछ नहीं रखेंगे।
- **सही fallback कॉलर पर निर्भर करता है।** एक कॉलर एक डिफ़ॉल्ट उपयोग करता है, दूसरा उपयोगकर्ता से पूछता है, तीसरा item छोड़ देता है।
- **अनुपस्थिति nest हो सकती है।** “अभी खोजा नहीं गया” और “खोजा गया और नहीं मिला” अलग स्थितियाँ हैं।
- **generic कोड को अनुपस्थिति निगलनी नहीं चाहिए।** `T | undefined` की एक सूची पर एक `find<T>` एक ग़ायब तत्व को एक ऐसे तत्व से अलग नहीं बता सकता जो `undefined` है।
- **सुविधा मायने रखती है।** अगर ग़ायब मामले को संभालना भद्दा है, तो developers उसे cast करके हटा देंगे।

## समाधान

अनुपस्थिति को उसका अपना type दें, दो मामलों का एक [tagged union](https://en.wikipedia.org/wiki/Tagged_union), एक मान रखने वाला `Some` और कुछ न रखने वाला `None`। जो फ़ंक्शन शायद एक मान उत्पन्न न करें वे `A` के बजाय `Option<A>` लौटाते हैं। कॉलर `None` संभाले बिना मान तक नहीं पहुँच सकते, या तो दो मामलों पर match करके या combinators उपयोग करके:

- `map(f)` मौजूद होने पर मान को रूपांतरित करता है (Option एक [फ़ंक्टर](../फ़ंक्टर/) है)।
- `flatMap(f)` एक और lookup श्रृंखलित करता है जो भी अनुपस्थित हो सकता है (Option एक [मोनाड](../मोनाड/) है)।
- `getOrElse(default)` उस बिंदु पर एक fallback देता है जहाँ कॉलर जानता है कि वह क्या होना चाहिए।
- `orElse(alternative)` एक और स्रोत आज़माता है।
- `match({ some, none })` दोनों मामलों को स्पष्ट रूप से संभालता है।

प्रतिभागी हैं:

- **`Option<A>`**: union type।
- **`Some<A>`** और **`None`**: इसके दो मामले।
- **Constructors**: `some(a)`, `none`, और `fromNullable(x)`, जो सीमा पर बाहरी दुनिया के `null` और `undefined` को बदलता है।
- **Combinators**: `map`, `flatMap`, `getOrElse`, `orElse`, `match`।

Option बिना कारण की अनुपस्थिति के बारे में है। अगर कॉलर को जानना है कि कोई मान क्यों नहीं है (नहीं मिला, निषिद्ध, समय समाप्त), तो इसके बजाय एक [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/) उपयोग करें। अगर कॉलर को अनुपस्थिति के बारे में बिल्कुल नहीं सोचना चाहिए क्योंकि एक तटस्थ व्यवहार मौजूद है, तो एक [नल ऑब्जेक्ट](../नल-ऑब्जेक्ट/) या [स्पेशल केस](../स्पेशल-केस/) बेहतर फ़िट हो सकता है।

## संरचना

```mermaid
classDiagram
    class Option~A~ {
        <<union>>
        +map(f) Option~B~
        +flatMap(f) Option~B~
        +getOrElse(fallback) A
    }
    class Some~A~ {
        +kind: "some"
        +value: A
    }
    class None {
        +kind: "none"
    }
    Option <|-- Some
    Option <|-- None
```

`Option<A>` ठीक दो आकारों में से एक है। `Some` मान ले जाता है; `None` कुछ नहीं ले जाता। combinators tag देखते हैं: `Some` पर वे फ़ंक्शन लागू करते हैं, `None` पर वे `None` को अछूता आगे पास करते हैं, इसलिए lookups की एक श्रृंखला पहली चूक पर चुपचाप रुक जाती है। केवल अंतिम उपभोक्ता तय करता है कि `None` के साथ क्या करना है।

## उदाहरण

एक छोटा `Option` कार्यान्वयन। TypeScript में एक discriminated union और कुछ फ़ंक्शन पर्याप्त हैं; किसी class पदानुक्रम की ज़रूरत नहीं।

```typescript
type Option<A> = { readonly kind: "some"; readonly value: A } | { readonly kind: "none" };

const some = <A>(value: A): Option<A> => ({ kind: "some", value });
const none: Option<never> = { kind: "none" };
const fromNullable = <A>(a: A | null | undefined): Option<A> => (a == null ? none : some(a));

const Option = {
  map: <A, B>(oa: Option<A>, f: (a: A) => B): Option<B> => (oa.kind === "some" ? some(f(oa.value)) : none),
  flatMap: <A, B>(oa: Option<A>, f: (a: A) => Option<B>): Option<B> => (oa.kind === "some" ? f(oa.value) : none),
  orElse: <A>(oa: Option<A>, alternative: () => Option<A>): Option<A> => (oa.kind === "some" ? oa : alternative()),
  getOrElse: <A>(oa: Option<A>, fallback: () => A): A => (oa.kind === "some" ? oa.value : fallback()),
  match: <A, R>(oa: Option<A>, cases: { some: (a: A) => R; none: () => R }): R =>
    oa.kind === "some" ? cases.some(oa.value) : cases.none(),
};
```

domain फ़ंक्शन अपने signatures में कहते हैं कि वे शायद कुछ न पाएँ:

```typescript
interface Address { line1: string; city: string; postalCode: string; country: string }
interface Customer { id: string; email: string; defaultAddress: Address | null }
interface Order { id: string; customerId: string; shippingAddress?: Address }

const customers = new Map<string, Customer>();

const findCustomer = (id: string): Option<Customer> => fromNullable(customers.get(id));
const defaultAddressOf = (c: Customer): Option<Address> => fromNullable(c.defaultAddress);

function shippingAddressFor(order: Order): Option<Address> {
  return Option.orElse(fromNullable(order.shippingAddress), () =>
    Option.flatMap(findCustomer(order.customerId), defaultAddressOf),
  );
}
```

कॉलर तय करता है कि अनुपस्थिति का उसके लिए क्या अर्थ है। fulfillment job ऑर्डर रोकता है; ऑर्डर पृष्ठ एक संकेत दिखाता है:

```typescript
type FulfillmentStep = { action: "print-label"; address: Address } | { action: "hold"; reason: string };

const nextStep = (order: Order): FulfillmentStep =>
  Option.match<Address, FulfillmentStep>(shippingAddressFor(order), {
    some: (address) => ({ action: "print-label", address }),
    none: () => ({ action: "hold", reason: "Waiting for the customer to add a shipping address" }),
  });

const addressLine = (order: Order): string =>
  Option.getOrElse(
    Option.map(shippingAddressFor(order), (a) => `${a.line1}, ${a.city} ${a.postalCode}`),
    () => "No shipping address yet",
  );
```

cache समस्या वह जगह है जहाँ एक स्पष्ट `Option` `T | undefined` को हराता है, क्योंकि options nest होते हैं और unions नहीं। map से `undefined` का मतलब है “cache नहीं हुआ”; एक cached `none` का मतलब है “हमने जाँचा, और ऐसा कोई ग्राहक नहीं है”:

```typescript
interface Profile { customerId: string; displayName: string }
declare function loadProfile(id: string): Promise<Profile | null>;

const profileCache = new Map<string, Option<Profile>>();

async function getProfile(id: string): Promise<Option<Profile>> {
  const cached = profileCache.get(id);
  if (cached !== undefined) return cached; // a hit, possibly a cached "not found"
  const loaded = fromNullable(await loadProfile(id));
  profileCache.set(id, loaded);
  return loaded;
}
```

सरल मामलों के लिए, मुहावरेदार TypeScript बिना किसी wrapper के अधिकांश लाभ पाता है। `strictNullChecks` चालू होने पर, `Address | undefined` एक option type है जिसे compiler लागू करता है, और optional chaining और nullish coalescing उसके `flatMap` और `getOrElse` हैं:

```typescript
function shippingAddressLite(order: Order): Address | undefined {
  return order.shippingAddress ?? customers.get(order.customerId)?.defaultAddress ?? undefined;
}
```

## कब उपयोग करें

- एक फ़ंक्शन वैध रूप से कुछ नहीं लौटा सकता: ID से एक lookup, एक खोज, एक संभवतः ख़ाली सूची का पहला तत्व, एक वैकल्पिक header parse करना।
- एक field या parameter domain में वास्तव में वैकल्पिक है, और आप चाहते हैं कि हर पाठक इसे देखे।
- आपको अनुपस्थिति की परतों में अंतर करना है, जैसे “load नहीं हुआ” बनाम “load हुआ और ख़ाली”, या एक generic container में अनुपस्थिति संग्रहीत करनी है।
- आप कई lookups श्रृंखलित करते हैं, जिनमें से हर एक चूक सकता है, और चाहते हैं कि श्रृंखला पहली चूक पर चुपचाप रुके।
- आपकी भाषा में compiler-जाँची null सुरक्षा नहीं है, इसलिए एक स्पष्ट type अनुपस्थिति को दृश्यमान बनाने का एकमात्र तरीक़ा है।

## कब उपयोग न करें

- कॉलर को जानना है कि मान क्यों ग़ायब है। कारण का वर्णन करने वाली एक त्रुटि के साथ एक [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/) उपयोग करें।
- `strictNullChecks` के साथ TypeScript में, एक सादे वैकल्पिक field या return मान के लिए। `?.` और `??` के साथ `T | undefined` मुहावरेदार, शून्य-लागत option type है; एक wrapper आपके कॉल की हर library के साथ घर्षण जोड़ता है।
- एक तटस्थ डिफ़ॉल्ट व्यवहार मौजूद है जिसे हर कॉलर वैसे भी चुनेगा, जैसे “कोई छूट नहीं” या “अतिथि उपयोगकर्ता”। एक [नल ऑब्जेक्ट](../नल-ऑब्जेक्ट/) शाखा को पूरी तरह हटाता है।
- मान हमेशा मौजूद होना चाहिए, और उसकी अनुपस्थिति एक bug होगी। field को आवश्यक बनाएँ और एक option प्रसारित करने के बजाय सीमा पर जल्दी विफल हों।
- collections लपेटना: एक ख़ाली सूची पहले से “कुछ नहीं” दर्शाती है; `Option<Order[]>` आमतौर पर “कोई सूची नहीं” और “ख़ाली सूची” के बीच भ्रम आमंत्रित करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अनुपस्थिति signatures में दृश्यमान है और compiler द्वारा जाँची जाती है | सीखने, import करने, और सीमाओं पर बदलने के लिए एक और wrapper type |
| कॉलर वहाँ fallback चुनते हैं जहाँ उनके पास अच्छा चुनने का संदर्भ है | TypeScript में, `T \| undefined` के साथ भारी रूप से ओवरलैप करता है, इसलिए टीमों को एक परिपाटी चुननी होगी |
| lookups की श्रृंखलाएँ पहली चूक पर साफ़ रुकती हैं | कुछ नहीं कहता कि मान क्यों ग़ायब है |
| options nest होते हैं, इसलिए अनुपस्थिति के अलग प्रकार अलग रहते हैं | अति उपयोग options को उस कोड में गहरे फैलाता है जिसे बस एक मान की आवश्यकता होनी चाहिए |
| generic कोड में एकसमान रूप से काम करता है | प्रति लिपटे मान एक आवंटन, जो केवल गर्म पथों में मायने रखता है |

केंद्रीय तनाव स्पष्टता बनाम घर्षण है। हर जगह जहाँ शायद एक मान न हो उसे ऐसा कहना चाहिए, लेकिन हर wrapper की भी लागत एक रूपांतरण, एक import, और कॉल स्थल पर एक निर्णय है। TypeScript में व्यावहारिक उत्तर है compiler की null जाँचों को अधिकांश काम करने देना, एक स्पष्ट `Option` में केवल तब बदलना जब अनुपस्थिति nest हो या generic कोड से गुज़रे, और अनुपस्थिति संचालन को किनारों पर धकेलना ताकि program का केंद्र उन मानों के साथ काम करे जो निश्चित रूप से वहाँ हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सीमा पर बदलें।** जहाँ डेटा JSON, डेटाबेसों, या libraries से आता है वहाँ `fromNullable` उपयोग करें, और `null` को केंद्र से बाहर रखें।
- **`Option` के रूप में typed एक फ़ंक्शन से कभी `null` न लौटाएँ।** वह अतिरिक्त चरणों के साथ समस्या फिर से लाता है। वही Java के `Optional` पर लागू होता है, जो स्वयं कभी `null` नहीं होना चाहिए।
- **persisted या wire formats में fields के लिए options उपयोग न करें** जब तक serializer उन्हें न समझे। सादा nullable मान संग्रहीत करें और पढ़ने पर बदलें।
- **application कोड में `get()` या `unwrap()` से बचें।** Rust का `unwrap` और Java का `Optional.get` अनुपस्थिति पर फेंकते हैं; हर कॉल एक छोटा दावा है कि आप type से बेहतर जानते हैं।
- **सादे TypeScript में `||` पर `??` को प्राथमिकता दें**, ताकि `0`, `""`, और `false` को ग़ायब न माना जाए।
- **स्वतंत्र options को applicatively संयोजित करें।** तीन वैकल्पिक हिस्सों से एक object बनाना जो सभी मौजूद होने चाहिए एक [एप्लिकेटिव फ़ंक्टर](../एप्लिकेटिव-फ़ंक्टर/) ऑपरेशन है, तीन nested जाँचें नहीं।

## ज्ञात उपयोग

- हैस्केल का `Maybe` और Elm का `Maybe`, जिनमें null बिल्कुल नहीं है।
- रस्ट का `Option<T>`, `map`, `and_then`, `unwrap_or`, और `None` पर जल्दी लौटने के लिए `?` ऑपरेटर के साथ।
- जावा का `java.util.Optional`, Java 8 में उन queries के return type के रूप में पेश किया गया जिनका शायद कोई परिणाम न हो।
- स्विफ़्ट का `Optional` (`T?`) `if let` और optional chaining के साथ; Kotlin के nullable types `?.` और `?:` के साथ।
- स्काला का `Option`, OCaml का और F# का `option`।
- टाइपस्क्रिप्ट का `strictNullChecks`, optional chaining (`?.`), और nullish coalescing (`??`); fp-ts और Effect स्पष्ट `Option` types देते हैं।

## संबंधित पैटर्न

- [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/): Option जैसा, लेकिन विफलता मामला एक त्रुटि ले जाता है जो समझाती है कि क्या ग़लत हुआ।
- [नल ऑब्जेक्ट](../नल-ऑब्जेक्ट/): अनुपस्थिति को एक ऐसे object से बदलता है जो कुछ नहीं करता, ताकि कॉलरों को जाँचने की बिल्कुल ज़रूरत न हो।
- [स्पेशल केस](../स्पेशल-केस/): एक असामान्य मामले (एक अज्ञात ग्राहक) के लिए एक domain-विशिष्ट object, Null Object का एक समृद्ध चचेरा भाई।
- [फ़ंक्टर](../फ़ंक्टर/) और [मोनाड](../मोनाड/): Option हर एक के सबसे सरल instances में से एक है, और उन्हें सीखने की सबसे आसान जगह।
- [बीजगणितीय डेटा टाइप](../बीजगणितीय-डेटा-टाइप/): Option एक दो-मामला sum type है, प्रामाणिक उदाहरण।
- [अमान्य स्टेट को अभिव्यक्त न होने दें](../अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें/): Option “एक ग़ायब मान उपयोग किया” को एक run-time crash के बजाय एक compile त्रुटि बनाता है।
- [पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/): सीमा पर parsing nullable इनपुट को एक बार options या आवश्यक मानों में बदलती है।

## संदर्भ और आगे पढ़ने के लिए

- Tony Hoare, “Null References: The Billion Dollar Mistake”, QCon London में व्याख्यान, 2009। <https://www.infoq.com/presentations/Null-References-The-Billion-Dollar-Mistake-Tony-Hoare/>
- Yaron Minsky, “OCaml for the Masses”, *ACM Queue*, 9(9), 2011। option types और कैसे एक type system त्रुटियों के पूरे वर्गों को ख़ारिज करता है इस पर चर्चा करता है।
- *The Rust Standard Library* दस्तावेज़ीकरण, “Module std::option”। <https://doc.rust-lang.org/std/option/>
- Oracle, Java SE 8 API दस्तावेज़ीकरण, “Class Optional<T>”। <https://docs.oracle.com/javase/8/docs/api/java/util/Optional.html>
- Haskell `base` library दस्तावेज़ीकरण, “Data.Maybe”। <https://hackage.haskell.org/package/base/docs/Data-Maybe.html>
- TypeScript दस्तावेज़ीकरण, TSConfig reference, “strictNullChecks”। <https://www.typescriptlang.org/tsconfig#strictNullChecks>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018। <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Wikipedia, “Option type”। <https://en.wikipedia.org/wiki/Option_type>
