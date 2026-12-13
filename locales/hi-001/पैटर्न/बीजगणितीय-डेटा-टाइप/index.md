---
title: बीजगणितीय डेटा टाइप
slug: बीजगणितीय-डेटा-टाइप
category: functional
kind: pattern
summary: fields (“और”, एक product) और विकल्पों (“या”, एक sum) को संयोजित करके डेटा types बनाएँ, ताकि हर मान ठीक एक ज्ञात मामला हो और compiler जाँच सके कि हर मामला संभाला गया है।
aliases:
  - बीजगणितीय डेटा प्रकार
  - अल्जेब्राइक डेटा टाइप
  - एडीटी
  - योग और गुणनफल प्रकार
  - टैग्ड यूनियन
  - डिस्क्रिमिनेटेड यूनियन
  - Algebraic Data Type
  - ADT
  - Sum and product types
  - Tagged union
  - Discriminated union
tags:
  - type-design
  - domain-modeling
  - pattern-matching
  - functional-programming
related:
  - अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें
  - ऑप्शन-टाइप
  - रिज़ल्ट-टाइप
  - विज़िटर
  - फ़ाइनाइट-स्टेट-मशीन
  - फ़ोल्ड
  - लेंस
  - स्टेट
---
# बीजगणितीय डेटा टाइप

## सारांश

एक [algebraic data type](https://en.wikipedia.org/wiki/Algebraic_data_type) (ADT) दो ऑपरेशनों से बना एक type है: products, जो कई मानों को एक साथ समूहित करते हैं (इस field *और* उस field वाला एक record), और sums, जो विकल्पों के बीच एक चुनाव देते हैं (यह मामला *या* वह मामला)। [pattern matching](https://en.wikipedia.org/wiki/Pattern_matching) के साथ जोड़े जाने पर, sums compiler को साबित करने देते हैं कि आपका कोड हर मामला संभालता है। TypeScript में, रोज़मर्रा का रूप discriminated union है।

## अन्य नाम

एडीटी (ADT; *abstract* data type से भ्रमित न करें, जो प्रतिनिधित्व छिपाने के बारे में है)। sum आधे को [tagged union](https://en.wikipedia.org/wiki/Tagged_union), वेरिएंट (variant), डिस्क्रिमिनेटेड यूनियन (discriminated union), चॉइस टाइप (choice type), या सील्ड पदानुक्रम (sealed hierarchy) भी कहा जाता है।

## उद्देश्य

डेटा को उन आकारों के ठीक समूह के रूप में मॉडल करें जो वह ले सकता है, हर आकार केवल उन fields के साथ जो उसके लिए समझ में आते हैं, ताकि असंभव संयोजन न बनाए जा सकें और हर उपभोक्ता हर आकार पर विचार करने के लिए मजबूर हो।

## समस्या

एक logistics सर्विस shipments ट्रैक करती है। पहले version ने हर चीज़ के लिए वैकल्पिक fields के साथ एक इंटरफ़ेस उपयोग किया:

```text
status: "pending" | "dispatched" | "delivered" | "returned"
carrier?: string; trackingNumber?: string; dispatchedAt?: Date
deliveredAt?: Date; signedBy?: string; returnReason?: string
```

एक वर्ष के भीतर डेटा में बिना डिलीवरी तारीख़ के “delivered” चिह्नित shipments, tracking numbers वाले “pending” shipments, और बिना कारण के “returned” वाले थे। shipment पढ़ने वाला हर फ़ंक्शन एक रक्षात्मक block से शुरू हुआ: अगर status delivered है और `deliveredAt` परिभाषित है, इत्यादि। कुछ फ़ंक्शन भूल गए। ग्राहक सूचना email ने एक सप्ताह तक “Delivered on undefined” print किया।

जब टीम ने खोए parcels के लिए एक “exception” status जोड़ा, तो उन्होंने `status ===` के लिए grep किया और मिली जगहों को अपडेट किया। वे billing job से चूक गए, जिसने चुपचाप खोए parcels पर एक डिलीवरी शुल्क लगाया क्योंकि उसकी `if/else` श्रृंखला हर अज्ञात status को delivered मानती थी।

type ने कहा कि हर field हर स्थिति में मौजूद हो सकता है। वास्तविक domain ऐसा कुछ नहीं कहता: एक tracking number ठीक तब मौजूद है जब एक carrier के पास parcel हो। type और domain असहमत थे, और compiler ने type का पक्ष लिया।

## संदर्भ और प्रभावी कारक

- **domains के मामले होते हैं।** भुगतान विधियाँ, shipment स्थितियाँ, API प्रतिक्रियाएँ, और parse परिणाम स्वाभाविक रूप से “इनमें से एक” हैं।
- **हर मामले का अपना डेटा है।** एक card भुगतान का एक last-four है; एक bank transfer का एक खाता संदर्भ है। दोनों को एक record में ज़बरदस्ती डालना अधिकांश fields को वैकल्पिक बनाता है।
- **वैकल्पिक fields अमान्य स्थितियों को गुणा करते हैं।** छह वैकल्पिक fields 64 संयोजनों की अनुमति देते हैं; domain चार की अनुमति दे सकता है।
- **नए मामले आते हैं।** आप चाहते हैं कि compiler, न कि एक grep, हर वह जगह खोजे जिसे बदलना होगा।
- **कुछ ऑपरेशन मामलों से अधिक बार जोड़े जाते हैं।** ADTs नए ऑपरेशनों को सस्ता और नए मामलों को महँगा बनाते हैं, class पदानुक्रमों का उल्टा। यह [expression problem](https://en.wikipedia.org/wiki/Expression_problem) है।
- **serialization मायने रखता है।** डेटा प्रक्रिया सीमाओं को पार करता है, और एक tag field JSON से बचता है जहाँ class पहचान नहीं बचती।

## समाधान

डेटा को products के एक sum के रूप में वर्णित करें। हर विकल्प एक record type है जो एक literal tag (अक्सर `kind` या `type`) और ठीक उस मामले के लिए वैध fields ले जाता है। विकल्पों का union type है। उपभोक्ता tag पर switch करते हैं; type checker हर शाखा के अंदर मान को मेल खाने वाले विकल्प तक सीमित करता है, इसलिए उसके fields वैकल्पिक जाँचों के बिना उपलब्ध हैं। अंत में एक पूर्णता जाँच (बचे मान को `never` पर असाइन करना) एक भूले मामले को एक compile त्रुटि में बदलती है।

ADTs recursive हो सकते हैं: एक मामले में स्वयं type के मान हो सकते हैं, जो यह है कि आप पेड़ों, expressions, और नियम समूहों को कैसे मॉडल करते हैं। recursive ADTs का उपभोग संरचनात्मक recursion द्वारा होता है, जिसे एक [फ़ोल्ड](../फ़ोल्ड/) के रूप में सामान्यीकृत किया गया है।

प्रतिभागी हैं:

- **Product types**: records या tuples जो fields समूहित करते हैं।
- **Sum type**: विकल्पों का union, हर एक tagged।
- **Constructors**: छोटे फ़ंक्शन जो हर मामला बनाते हैं, अक्सर इनपुट मान्य करते हुए ([स्मार्ट कंस्ट्रक्टर](../स्मार्ट-कंस्ट्रक्टर/) देखें)।
- **Pattern match**: हर शाखा में सीमन के साथ tag पर एक `switch`।
- **पूर्णता जाँच**: एक `never` असाइनमेंट, या एक compiler सुविधा, जो एक मामला असंभाला होने पर विफल होती है।

नाम गिनती से आता है। 2 मानों वाले एक type और 3 मानों वाले एक type के एक product के 2 x 3 = 6 मान हैं; एक sum के 2 + 3 = 5। उन शब्दों में सोचना आपको बताता है कि आपका type कितनी स्थितियों को स्वीकार करता है और क्या वह domain से मेल खाता है।

## संरचना

```mermaid
classDiagram
    class Shipment {
        <<union>>
    }
    class Pending {
        kind = "pending"
        warehouse: string
    }
    class Dispatched {
        kind = "dispatched"
        carrier: string
        trackingNumber: string
        dispatchedAt: Date
    }
    class Delivered {
        kind = "delivered"
        trackingNumber: string
        deliveredAt: Date
        signedBy: string or null
    }
    class Lost {
        kind = "lost"
        trackingNumber: string
        reportedAt: Date
    }
    Shipment <|-- Pending
    Shipment <|-- Dispatched
    Shipment <|-- Delivered
    Shipment <|-- Lost
```

`Shipment` चार products का sum है। कोई मामला ऐसा field नहीं ले जाता जो उसका नहीं है, इसलिए “tracking number के साथ pending” व्यक्त नहीं किया जा सकता। `Shipment` पर एक फ़ंक्शन `kind` पर match करता है और, हर शाखा के भीतर, केवल उस मामले के fields देखता है।

## उदाहरण

constructors और संक्रमणों के साथ, एक discriminated union के रूप में shipment मॉडल:

```typescript
type Shipment =
  | { readonly kind: "pending"; readonly orderId: string; readonly warehouse: string }
  | { readonly kind: "dispatched"; readonly orderId: string; readonly carrier: string; readonly trackingNumber: string; readonly dispatchedAt: Date }
  | { readonly kind: "delivered"; readonly orderId: string; readonly trackingNumber: string; readonly deliveredAt: Date; readonly signedBy: string | null }
  | { readonly kind: "lost"; readonly orderId: string; readonly trackingNumber: string; readonly reportedAt: Date };

type Dispatched = Extract<Shipment, { kind: "dispatched" }>;

const pending = (orderId: string, warehouse: string): Shipment => ({ kind: "pending", orderId, warehouse });

// Transitions accept only the case they apply to.
function dispatch(s: Extract<Shipment, { kind: "pending" }>, carrier: string, trackingNumber: string, at: Date): Dispatched {
  return { kind: "dispatched", orderId: s.orderId, carrier, trackingNumber, dispatchedAt: at };
}

function deliver(s: Dispatched, at: Date, signedBy: string | null): Shipment {
  return { kind: "delivered", orderId: s.orderId, trackingNumber: s.trackingNumber, deliveredAt: at, signedBy };
}

function assertNever(x: never): never {
  throw new Error(`Unhandled case: ${JSON.stringify(x)}`);
}

function customerMessage(s: Shipment): string {
  switch (s.kind) {
    case "pending":
      return `Your order ${s.orderId} is being prepared at our ${s.warehouse} warehouse.`;
    case "dispatched":
      return `Shipped with ${s.carrier}. Track it with ${s.trackingNumber}.`;
    case "delivered":
      return `Delivered on ${s.deliveredAt.toDateString()}${s.signedBy ? `, signed by ${s.signedBy}` : ""}.`;
    case "lost":
      return `We are sorry: parcel ${s.trackingNumber} is lost. A replacement is on its way.`;
    default:
      return assertNever(s);
  }
}

function deliveryFeeCents(s: Shipment): number {
  switch (s.kind) {
    case "delivered":
      return 599;
    case "pending":
    case "dispatched":
    case "lost":
      return 0;
    default:
      return assertNever(s);
  }
}
```

एक पाँचवाँ मामला जोड़ना, मान लीजिए `{ kind: "returned"; reason: string }`, `customerMessage` और `deliveryFeeCents` दोनों को तब तक compile होने में विफल करता है जब तक आप तय न करें कि हर एक को क्या करना चाहिए। यह ठीक वह bug है जो billing job में था।

एक recursive ADT promotion नियमों को मॉडल करता है, जहाँ नियम दूसरे नियमों को संयोजित कर सकते हैं। एक अकेला recursive फ़ंक्शन पेड़ की व्याख्या करता है:

```typescript
interface Cart { readonly subtotalCents: number; readonly itemCount: number; readonly couponCodes: readonly string[] }

type Promotion =
  | { readonly kind: "percentOff"; readonly percent: number }
  | { readonly kind: "fixedOff"; readonly cents: number }
  | { readonly kind: "ifMinItems"; readonly minItems: number; readonly then: Promotion }
  | { readonly kind: "ifCoupon"; readonly code: string; readonly then: Promotion }
  | { readonly kind: "best"; readonly options: readonly Promotion[] };

function discountCents(p: Promotion, cart: Cart): number {
  switch (p.kind) {
    case "percentOff":
      return Math.round((cart.subtotalCents * p.percent) / 100);
    case "fixedOff":
      return Math.min(p.cents, cart.subtotalCents);
    case "ifMinItems":
      return cart.itemCount >= p.minItems ? discountCents(p.then, cart) : 0;
    case "ifCoupon":
      return cart.couponCodes.includes(p.code) ? discountCents(p.then, cart) : 0;
    case "best":
      return Math.max(0, ...p.options.map((o) => discountCents(o, cart)));
    default:
      return assertNever(p);
  }
}

const springSale: Promotion = {
  kind: "best",
  options: [
    { kind: "ifMinItems", minItems: 3, then: { kind: "percentOff", percent: 15 } },
    { kind: "ifCoupon", code: "SPRING10", then: { kind: "fixedOff", cents: 1000 } },
  ],
};

console.log(discountCents(springSale, { subtotalCents: 8000, itemCount: 3, couponCodes: ["SPRING10"] })); // 1200
```

क्योंकि `Promotion` एक tag के साथ सादा डेटा है, marketing टीम का नियम editor इसे JSON के रूप में संग्रहीत कर सकता है, और सीमा पर एक schema validator इसे वापस union में parse कर सकता है।

## कब उपयोग करें

- एक मान विकल्पों के एक निश्चित समूह में से एक है, हर एक अपने डेटा के साथ: भुगतान विधियाँ, workflow स्थितियाँ, API प्रतिक्रियाएँ, parse परिणाम, commands, और इवेंट्स।
- आप बार-बार ऐसे वैकल्पिक fields पाते हैं जो “status X होने पर आवश्यक” हैं। वह बाहर निकलने की कोशिश करता एक sum type है।
- आप चाहते हैं कि एक नया मामला जोड़े जाने पर compiler हर उपभोक्ता खोजे।
- आपको ऐसा डेटा चाहिए जो साफ़ serialize हो, जैसे संदेश या इवेंट्स, जहाँ एक tag field wire से बचता है।
- आप पेड़ मॉडल कर रहे हैं: expression भाषाएँ, नियम engines, दस्तावेज़ संरचनाएँ, abstract syntax trees।
- आप एक domain मॉडल में [अमान्य स्टेट को अभिव्यक्त न होने दें](../अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें/) करना चाहते हैं।

## कब उपयोग न करें

- variants का समूह खुला है और plugins या दूसरी टीमें नए जोड़ती हैं। polymorphic methods वाला एक इंटरफ़ेस उपयोग करें, ताकि नए variants को एक केंद्रीय union संपादित करने की ज़रूरत न हो।
- हर मामला लगभग सभी fields साझा करता है और एक flag में भिन्न होता है जिस पर कोई कोड शाखा नहीं करता। एक अकेला record सरल है।
- हर variant पर्याप्त व्यवहार ले जाता है जो उसके डेटा के साथ आता है। एक class पदानुक्रम, या [स्टेट](../स्टेट/) पैटर्न, उस व्यवहार को बेहतर व्यवस्थित कर सकता है।
- आपकी भाषा पूर्णता नहीं जाँच सकती और टीम `never` मुहावरा नहीं अपनाएगी। आप आकार लाभ रखते हैं लेकिन मुख्य सुरक्षा जाल खो देते हैं।
- union विशाल है (दर्जनों मामले) और अधिकांश उपभोक्ता दो की परवाह करते हैं। इसे बाँटने, या मामलों को एक nested sum में समूहित करने पर विचार करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| fields के अमान्य संयोजन बनाए नहीं जा सकते। | एक मामला जोड़ने का मतलब हर उपभोक्ता संपादित करना है (डिज़ाइन से, लेकिन फिर भी काम)। |
| पूर्णता जाँचें छूटे मामलों को compile त्रुटियों में बदलती हैं। | व्यवहार प्रति variant समूहित होने के बजाय फ़ंक्शनों में फैला है। |
| सीमन हर शाखा के अंदर वैकल्पिक-field जाँचें हटाता है। | unions स्रोत संपादित किए बिना तृतीय पक्षों द्वारा विस्तार का समर्थन नहीं करते। |
| tags के साथ सादा डेटा साफ़ serialize और version होता है। | मूल समर्थन के बिना भाषाओं में tags और constructors कुछ boilerplate जोड़ते हैं। |
| नए ऑपरेशन सस्ते हैं: एक और फ़ंक्शन लिखें। | गहरे recursive types को stack गहराई और प्रदर्शन के लिए सावधानी चाहिए। |

केंद्रीय तनाव expression problem है। ADTs ऑपरेशन जोड़ना सस्ता और मामले जोड़ना महँगा बनाते हैं; virtual methods वाले class पदानुक्रम मामले जोड़ना सस्ता और ऑपरेशन जोड़ना महँगा बनाते हैं। इस आधार पर चुनें कि आपका domain किस अक्ष पर बढ़ता है। shipment स्थितियाँ शायद ही बदलती हैं और अक्सर नई रिपोर्टें पाती हैं, इसलिए एक union फ़िट होता है। एक भुगतान-प्रदाता plugin system अक्सर नए प्रदाता पाता है, इसलिए एक इंटरफ़ेस फ़िट होता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक tag नाम चुनें** (`kind` या `type`) पूरे codebase में और उसे एक string literal बनाएँ, ताकि वह JSON और logs से बचे।
- **पूर्णता।** एक `default` शाखा में `assertNever` उपयोग करें, या typescript-eslint के `switch-exhaustiveness-check` जैसा एक lint नियम सक्षम करें। इनमें से एक के बिना, TypeScript एक भूले मामले की रिपोर्ट केवल अप्रत्यक्ष रूप से करता है, एक ग़ायब return के रूप में, और केवल तब जब फ़ंक्शन एक ऐसा return type घोषित करे जो `undefined` को बाहर रखता है।
- **संक्रमणों को सीमित करें।** एक मामले पर लागू होने वाले फ़ंक्शनों के लिए `Extract<Union, { kind: "x" }>` उपयोग करें, जैसा `dispatch` और `deliver` करते हैं। type system फिर state machine लागू करता है।
- **किनारों पर मान्य करें।** नेटवर्क से JSON तब तक एक `Shipment` नहीं है जब तक आप उसे parse न करें। एक schema library या एक हाथ से लिखा parser उपयोग करें जो एक [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/) लौटाता है।
- **दूसरी भाषाएँ।** Rust `enum`, associated values के साथ Swift `enum`, Kotlin `sealed` classes, records और `switch` में pattern matching के साथ Java के sealed interfaces, F# discriminated unions, और OCaml और Haskell variants सभी मूल पूर्णता जाँच के साथ वही विचार व्यक्त करते हैं।
- **boolean सूप से बचें।** दो booleans जो कभी दोनों सत्य नहीं होते भेष में एक तीन-मामला sum हैं।

## ज्ञात उपयोग

- होप भाषा (Burstall, MacQueen, और Sannella, लगभग 1980) ने pattern matching के साथ algebraic data types पेश किए; Standard ML, Miranda, और Haskell ने उन्हें आगे बढ़ाया।
- रस्ट के `Option` और `Result` मानक library में sum types हैं, और `match` पूर्णता जाँचता है।
- टाइपस्क्रिप्ट के discriminated unions handbook के narrowing अध्याय में दस्तावेज़ित हैं और Redux actions के लिए व्यापक रूप से उपयोग होते हैं।
- जावा ने sealed classes (JEP 409) और `switch` के लिए pattern matching (JEP 441) जोड़े, भाषा को पूर्ण sum types देते हुए।
- कंपाइलर OCaml, Haskell, Rust, और कई दूसरी कार्यान्वयन भाषाओं में abstract syntax trees को recursive ADTs के रूप में दर्शाते हैं।

## संबंधित पैटर्न

- [अमान्य स्टेट को अभिव्यक्त न होने दें](../अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें/): डिज़ाइन सिद्धांत; ADTs इसे लागू करने का मुख्य उपकरण हैं।
- [ऑप्शन टाइप](../ऑप्शन-टाइप/) और [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/): दो सबसे सामान्य ADTs, अनुपस्थिति और विफलता के लिए मानकीकृत।
- [विज़िटर](../विज़िटर/): मामलों के एक बंद समूह पर pattern matching का object-oriented encoding; उन भाषाओं में जो इसका समर्थन करती हैं एक `switch` के साथ एक ADT आमतौर पर सरल है।
- [फ़ाइनाइट-स्टेट मशीन](../फ़ाइनाइट-स्टेट-मशीन/): स्थितियों का एक ADT और typed संक्रमण फ़ंक्शन एक संक्षिप्त, जाँची state machine है।
- [स्टेट](../स्टेट/): object-oriented विकल्प, जो उस पर match करने के बजाय हर स्थिति के साथ व्यवहार बंडल करता है।
- [फ़ोल्ड](../फ़ोल्ड/): एक recursive ADT का उपभोग करने का सामान्य तरीक़ा, प्रति मामला एक handler।
- [लेंस](../लेंस/): लेंस products के fields पर केंद्रित होते हैं, जबकि prisms sums के मामलों पर।
- [स्मार्ट कंस्ट्रक्टर](../स्मार्ट-कंस्ट्रक्टर/): नियंत्रित करता है कि हर मामला कैसे बनता है ताकि उसके invariants सत्य रहें।

## संदर्भ और आगे पढ़ने के लिए

- Wikipedia, “Algebraic data type”। <https://en.wikipedia.org/wiki/Algebraic_data_type>
- R. M. Burstall, D. B. MacQueen, और D. T. Sannella, “HOPE: An Experimental Applicative Language”, *Proceedings of the 1980 LISP Conference*, ACM, 1980।
- Benjamin C. Pierce, *Types and Programming Languages*, MIT Press, 2002। variants और recursive types पर अध्याय।
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018। domain मॉडलों में choice types। <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Yaron Minsky, Anil Madhavapeddy, और Jason Hickey, *Real World OCaml*, अध्याय “Variants”। <https://dev.realworldocaml.org/variants.html>
- TypeScript Handbook, “Narrowing”, discriminated unions पर खंड। <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- The Rust Programming Language, अध्याय 6, “Enums and Pattern Matching”। <https://doc.rust-lang.org/book/ch06-00-enums.html>
- OpenJDK, “JEP 409: Sealed Classes”। <https://openjdk.org/jeps/409>
- Wikipedia, “Expression problem”। <https://en.wikipedia.org/wiki/Expression_problem>
