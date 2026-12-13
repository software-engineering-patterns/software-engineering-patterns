---
title: अमान्य स्टेट को अभिव्यक्त न होने दें
slug: अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें
category: functional
kind: pattern
summary: अपने types को ऐसा आकार दें कि डेटा के वे संयोजन जो domain में अमान्य होते बनाए ही न जा सकें, और compiler उन्हें अस्वीकार करे।
aliases:
  - अवैध स्थितियों को अप्रदर्शनीय बनाएँ
  - असंभव स्थितियों को असंभव बनाएँ
  - Make Illegal States Unrepresentable
  - Make Impossible States Impossible
tags:
  - type-driven-design
  - domain-modeling
  - algebraic-data-types
  - correctness
related:
  - बीजगणितीय-डेटा-टाइप
  - पार्स-करें-वैलिडेट-नहीं
  - टाइपस्टेट
  - स्मार्ट-कंस्ट्रक्टर
  - ब्रांडेड-टाइप
  - ऑप्शन-टाइप
  - प्रिमिटिव-ऑब्सेशन
  - वैल्यू-ऑब्जेक्ट
---
# अमान्य स्टेट को अभिव्यक्त न होने दें

## सारांश

डेटा types को ऐसे डिज़ाइन करें कि type द्वारा अनुमत हर मान domain की एक वैध स्थिति हो। कई वैकल्पिक fields और एक status string वाले एक record के बजाय, साथ में टिप्पणियों में नियम कि कौन से fields किस status के साथ जाते हैं, एक [tagged union](https://en.wikipedia.org/wiki/Tagged_union) उपयोग करें जिसके variants ठीक वही fields ले जाते हैं जो एक साथ समझ में आते हैं। जो bugs run-time जाँचें, या मौन दूषण होते, वे compile त्रुटियाँ बन जाते हैं।

## अन्य नाम

असंभव स्थितियों को असंभव बनाएँ (make impossible states impossible), Elm में उसी विचार पर रिचर्ड फ़ेल्डमैन के 2016 elm-conf व्याख्यान का शीर्षक।

## उद्देश्य

domain invariants को बिखरी run-time जाँचों और डेवलपर की स्मृति से types की संरचना में ले जाएँ, ताकि अमान्य संयोजन बनाए न जा सकें, और एक मान संभालने वाला कोड हर वैध मामले से निपटने के लिए मजबूर हो।

## समस्या

एक ऑर्डर-पूर्ति सर्विस एक shipment को ऐसे मॉडल करती है:

```typescript
interface Shipment {
  orderId: string;
  status: string;           // "pending" | "shipped" | "delivered" | "canceled", hopefully
  carrier?: string;         // set when shipped
  trackingNumber?: string;  // set when shipped
  shippedAt?: Date;
  deliveredAt?: Date;       // set when delivered
  cancelReason?: string;    // set when canceled
}
```

यह type मौजूद और अनुपस्थित वैकल्पिक fields के 32 संयोजनों (पाँच fields, हर एक वहाँ या नहीं) को `status` के लिए किसी भी string से गुणा करके अनुमति देता है। domain चार की अनुमति देता है। हर दूसरा संयोजन एक लेखक की प्रतीक्षा करता एक bug है: बिना tracking number के एक “delivered” shipment, एक `deliveredAt` के साथ एक “canceled”, `"cancelled"` जैसी एक टंकण त्रुटि जिससे कोई `switch` मेल नहीं खाता। हर उपभोक्ता रक्षात्मक कोड लिखता है (`shipment.trackingNumber ?? "unknown"`), और हर रक्षात्मक शाखा एक ऐसी जगह है जहाँ bug ठीक होने के बजाय छिपा है।

यारोन मिंस्की ने Jane Street में OCaml में वही समस्या वर्णित की: “कब जुड़ा”, “कब डिस्कनेक्ट हुआ”, और “अंतिम ping” के लिए वैकल्पिक fields वाला एक connection record, जहाँ type ने बकवास की अनुमति दी जैसे in flight एक ping के साथ एक डिस्कनेक्टेड connection।

## संदर्भ और प्रभावी कारक

- **invariants कहीं रहते हैं।** अगर types में नहीं, तो वे validation कोड, टिप्पणियों, और मौखिक ज्ञान में रहते हैं, जो सभी भटकते हैं।
- **उपभोक्ता उत्पादकों से अधिक हैं।** एक जगह एक shipment बनाती है; दर्जनों उसे पढ़ती हैं। हर पाठक type द्वारा अनुमत हर अवैध स्थिति के लिए भुगतान करता है।
- **compiler एक मुफ़्त, अथक समीक्षक है।** यह हर build पर हर कॉल स्थल जाँचता है, जो tests नहीं कर सकते।
- **भंडारण और wire formats सपाट हैं।** डेटाबेस और JSON nullable columns वाले चौड़े records को प्राथमिकता देते हैं, इसलिए सटीक types को किनारों पर एक अनुवाद चाहिए।
- **कुछ invariants type system के लिए बहुत समृद्ध हैं।** “डिलीवरी तारीख़ shipping तारीख़ के बाद है” अधिकांश भाषाओं के types में व्यक्त करना अटपटा है।
- **सटीकता की औपचारिकता लागत है।** अधिक types और अधिक pattern matching सरल डेटा के लिए भारी लग सकते हैं।

## समाधान

domain को [बीजगणितीय डेटा टाइप](../बीजगणितीय-डेटा-टाइप/) से मॉडल करें: हमेशा साथ जाने वाले डेटा के लिए products (“और”), और विकल्पों के लिए sums (“या”)। फिर हर प्रदर्शनीय स्थिति हटाएँ जिसे domain वर्जित करता है। व्यावहारिक क़दम:

- **एक status string और वैकल्पिक fields को एक discriminated union से बदलें।** हर variant केवल उस स्थिति में वैध fields रखता है, और वे आवश्यक हैं, वैकल्पिक नहीं।
- **booleans के जोड़ों को एक enumeration से बदलें।** `isLoading` और `hasError` “एक त्रुटि के साथ loading” की अनुमति देते हैं; एक `status: "idle" | "loading" | "failed" | "loaded"` नहीं देता।
- **“कम से कम एक” को संरचनात्मक रूप से encode करें।** “एक ग्राहक को एक email या एक डाक पता या दोनों चाहिए” तीन मामलों का एक union बनता है, दो वैकल्पिक fields नहीं।
- **ग़ैर-रिक्तता encode करें।** `readonly [T, ...T[]]` रिक्त नहीं हो सकता।
- **बाधित आदिम मानों को लपेटें।** एक मात्रा जो एक धनात्मक पूर्णांक होनी चाहिए एक [ब्रांडेड टाइप](../ब्रांडेड-टाइप/) बनती है जो केवल एक [स्मार्ट कंस्ट्रक्टर](../स्मार्ट-कंस्ट्रक्टर/) द्वारा उत्पन्न होती है।
- **पूर्ण रूप से match करें।** जब एक नया variant जोड़ा जाए और एक `switch` उसे न संभाले, तो compiler को शिकायत करने दें।

प्रतिभागी स्वयं domain types हैं, constructors (या parsing फ़ंक्शन) जो उन्हें कच्चे इनपुट से उत्पन्न करते हैं, और उपभोक्ता जो उन पर pattern-match करते हैं।

यह पैटर्न *विश्राम में डेटा के आकार* के बारे में है। इसके भाई-बहन दूसरे कोण कवर करते हैं: [पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/) उस सीमा के बारे में है जहाँ कच्चा इनपुट ये सटीक types बनता है, और [टाइपस्टेट](../टाइपस्टेट/) इस बारे में है कि किस स्थिति में कौन से *ऑपरेशन* कॉल किए जा सकते हैं।

## संरचना

```mermaid
classDiagram
    class Shipment {
        <<union>>
    }
    class Pending {
        status = pending
        orderId
    }
    class Shipped {
        status = shipped
        orderId
        carrier
        trackingNumber
        shippedAt
    }
    class Delivered {
        status = delivered
        orderId
        carrier
        trackingNumber
        shippedAt
        deliveredAt
    }
    class Canceled {
        status = canceled
        orderId
        reason
    }
    Shipment <|-- Pending
    Shipment <|-- Shipped
    Shipment <|-- Delivered
    Shipment <|-- Canceled
```

एक `Shipment` ठीक चार variants में से एक है, literal `status` field से अलग किया गया। एक `Delivered` shipment के पास हमेशा एक tracking number और एक डिलीवरी तारीख़ होती है; एक `Canceled` के पास कभी कोई नहीं। जब आप `status` जाँचते हैं तो TypeScript type को सीमित करता है, इसलिए हर शाखा के अंदर केवल उस variant के fields उपलब्ध हैं।

## उदाहरण

पहले shipment, एक discriminated union के रूप में फिर से लिखा, ऐसे संक्रमणों के साथ जो केवल वैध स्थितियाँ उत्पन्न कर सकते हैं।

```typescript
type OrderId = string & { readonly __brand: "OrderId" };

interface Tracking {
  readonly carrier: "UPS" | "FedEx" | "DHL" | "USPS";
  readonly trackingNumber: string;
  readonly shippedAt: Date;
}

type Shipment =
  | { readonly status: "pending"; readonly orderId: OrderId }
  | { readonly status: "shipped"; readonly orderId: OrderId; readonly tracking: Tracking }
  | { readonly status: "delivered"; readonly orderId: OrderId; readonly tracking: Tracking; readonly deliveredAt: Date }
  | { readonly status: "canceled"; readonly orderId: OrderId; readonly reason: string };

type Pending = Extract<Shipment, { status: "pending" }>;
type Shipped = Extract<Shipment, { status: "shipped" }>;

function ship(s: Pending, tracking: Tracking): Shipped {
  return { status: "shipped", orderId: s.orderId, tracking };
}

function deliver(s: Shipped, deliveredAt: Date): Shipment {
  return { status: "delivered", orderId: s.orderId, tracking: s.tracking, deliveredAt };
}

function cancel(s: Pending, reason: string): Shipment {
  return { status: "canceled", orderId: s.orderId, reason };
}

function assertNever(x: never): never {
  throw new Error(`unhandled variant: ${JSON.stringify(x)}`);
}

function customerMessage(s: Shipment): string {
  switch (s.status) {
    case "pending":
      return "We are preparing your order.";
    case "shipped":
      return `On its way with ${s.tracking.carrier}, tracking ${s.tracking.trackingNumber}.`;
    case "delivered":
      return `Delivered on ${s.deliveredAt.toDateString()}.`;
    case "canceled":
      return `Canceled: ${s.reason}.`;
    default:
      return assertNever(s); // adding a "returned" variant makes this line a compile error
  }
}
```

ध्यान दें कि अब क्या असंभव है। आप tracking और एक तारीख़ के बिना `{ status: "delivered", orderId }` नहीं लिख सकते; compiler उसे अस्वीकार करता है। आप एक pending shipment पर `deliver` कॉल नहीं कर सकते, क्योंकि यह `Shipped` लेता है। और किसी कोड को `trackingNumber ?? "unknown"` की ज़रूरत नहीं।

अगला, स्कॉट व्लास्चिन की *Designing with types* श्रृंखला से क्लासिक संपर्क-जानकारी मामला: एक ग्राहक email, डाक, या दोनों से पहुँच योग्य होना चाहिए।

```typescript
interface EmailContact { readonly email: string; readonly verified: boolean }
interface PostalContact { readonly street: string; readonly city: string; readonly postalCode: string; readonly country: string }

// Before: { email?: EmailContact; postal?: PostalContact } allows neither.
type ContactInfo =
  | { readonly kind: "emailOnly"; readonly email: EmailContact }
  | { readonly kind: "postalOnly"; readonly postal: PostalContact }
  | { readonly kind: "both"; readonly email: EmailContact; readonly postal: PostalContact };

function sendOrderConfirmation(contact: ContactInfo, orderSummary: string): string[] {
  switch (contact.kind) {
    case "emailOnly":
      return [`email ${contact.email.email}: ${orderSummary}`];
    case "postalOnly":
      return [`print letter to ${contact.postal.city}`];
    case "both":
      return contact.email.verified
        ? [`email ${contact.email.email}: ${orderSummary}`]
        : [`print letter to ${contact.postal.city}`];
  }
}

// Usage
const shipment: Shipment = ship({ status: "pending", orderId: "ord_1001" as OrderId }, {
  carrier: "UPS",
  trackingNumber: "1Z999AA10123456784",
  shippedAt: new Date("2026-05-02T14:30:00Z"),
});
console.log(customerMessage(shipment));
console.log(sendOrderConfirmation({ kind: "postalOnly", postal: { street: "1 Main St", city: "Springfield", postalCode: "62701", country: "US" } }, "Order ord_1001"));
```

उपयोग में `orderId` cast एक smart constructor का प्रतिनिधि है, जो वह जगह है जहाँ बाहरी दुनिया से कच्ची strings एक बार जाँची और brand की जाएँगी।

## कब उपयोग करें

- एक record में एक status या type field है साथ में वैकल्पिक fields जिनकी उपस्थिति उस पर निर्भर करती है।
- आप दो या अधिक booleans देखते हैं जो एक साथ सभी सत्य नहीं हो सकते (`isDraft`, `isPublished`, `isArchived`)।
- उपभोक्ता रक्षात्मक जाँचों, non-null assertions (`!`), या “यह कभी नहीं होना चाहिए” त्रुटियों से भरे हैं।
- domain में वास्तव में अलग डेटा वाली स्थितियाँ हैं, जैसे भुगतान (अधिकृत, कैप्चर, वापस), shipments, और UI कोड में दूरस्थ डेटा (नहीं माँगा, loading, विफल, loaded)।
- आप एक नई स्थिति जोड़ रहे हैं और चाहते हैं कि compiler हर वह जगह सूचीबद्ध करे जिसे उसे संभालना होगा।
- डेटा domain के लिए केंद्रीय है और कई जगहों से पढ़ा जाता है, इसलिए उसकी सटीकता व्यापक रूप से लाभ देती है।

## कब उपयोग न करें

- डेटा एक pass-through है जिसकी आप व्याख्या नहीं करते, जैसे JSON आगे भेजने वाला एक proxy। सटीक types सजावट होंगे।
- invariant आपके type system में उचित रूप से व्यक्त नहीं किया जा सकता (cross-field अंकगणित, एक collection में विशिष्टता)। types को मरोड़ने के बजाय इसे एक [स्मार्ट कंस्ट्रक्टर](../स्मार्ट-कंस्ट्रक्टर/) या [डिज़ाइन बाय कॉन्ट्रैक्ट](../डिज़ाइन-बाय-कॉन्ट्रैक्ट/) जाँच में लागू करें।
- मॉडल अभी भी एक prototype में खोजा जा रहा है और स्थितियाँ रोज़ बदलती हैं। आकार स्थिर होने पर types कसें।
- एक type त्रुटि की लागत वैसे भी सीमा पर वहन की जाती है, उदाहरण के लिए एक रिपोर्टिंग query जिसकी पंक्तियाँ आप केवल प्रदर्शित करते हैं। उन्हें सपाट रखें।
- आपको दर्जनों लगभग-समान variants चाहिए होंगे। वह इसका संकेत है कि मॉडल को एक अलग विघटन चाहिए, अधिक मामले नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| bugs के पूरे वर्ग compile त्रुटियाँ बनते हैं | लिखने के लिए अधिक types और अधिक pattern matching |
| उपभोक्ता रक्षात्मक जाँचें और non-null assertions छोड़ देते हैं | किनारों पर सपाट डेटाबेस पंक्तियों और JSON से और की ओर mapping की ज़रूरत |
| पूर्ण matching हर वह जगह चिह्नित करता है जहाँ एक नई स्थिति संभालनी होगी | कुछ invariants type system में फ़िट नहीं होते और उन्हें फिर भी run-time जाँचें चाहिए |
| types नए पाठकों के लिए domain को सटीक रूप से दस्तावेज़ित करते हैं | अत्यधिक चतुर types एक टिप्पणी से पढ़ने में कठिन हो सकते हैं |
| refactoring सुरक्षित है क्योंकि compiler हर उपयोग ट्रैक करता है | एक variant का आकार बदलना हर उपभोक्ता में लहर भेजता है (डिज़ाइन से, लेकिन फिर भी काम) |

केंद्रीय तनाव सटीकता और घर्षण के बीच है। type से हटाई गई हर अवैध स्थिति टेस्ट करने के लिए एक कम चीज़ और एक कम रक्षात्मक शाखा है, लेकिन हर नया type नाम देने, map करने, और बनाए रखने के लिए कुछ है। सटीकता वहाँ ख़र्च करें जहाँ डेटा अक्सर पढ़ा जाता है और स्थितियाँ सार्थक रूप से भिन्न हैं; किनारों पर ढीलापन सहन करें, जहाँ डेटा बस गुज़र रहा है, जब तक आप अपने domain तर्क के छूने से पहले उसे सटीक types में बदल दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **literal discriminants उपयोग करें।** TypeScript एक सामान्य literal field (`status`, `kind`, `type`) पर unions सीमित करता है। `typeof` या field उपस्थिति पर भेद करने से बचें।
- **strict mode चालू करें।** `strictNullChecks` वह है जो वैकल्पिक fields को ईमानदार बनाता है। आगे की सटीकता के लिए `noUncheckedIndexedAccess` और `exactOptionalPropertyTypes` जोड़ें।
- **पूर्णता जाँचें।** `assertNever` सहायक, या एक `satisfies never` जाँच, एक ग़ायब मामले को compile त्रुटि बनाती है।
- **सीमा पर अनुवाद करें।** डेटाबेस पंक्तियों और JSON को एक बार, एक parser के साथ, सटीक types में बदलें ([पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/) देखें), और लिखते समय वापस बदलें।
- **variants के बीच “साझा” वैकल्पिक fields से बचें।** अगर दो variants डेटा साझा करते हैं, तो उसे एक nested object (जैसे `tracking`) में रखें जिसे दोनों आवश्यक करते हैं।
- **आदिम मान बदलें।** हर पहचानकर्ता के लिए `string` [प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/) है; brands या [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) आपको वहाँ एक `OrderId` पास करने से रोकते हैं जहाँ एक `CustomerId` होना चाहिए।
- **`null` के बजाय जान-बूझकर `Option` उपयोग करें।** जब अनुपस्थिति एक वैध स्थिति है, तो एक [ऑप्शन टाइप](../ऑप्शन-टाइप/) या एक union variant उसे स्पष्ट बनाता है।

## ज्ञात उपयोग

- जेन स्ट्रीट का OCaml code base, जैसा यारोन मिंस्की ने “Effective ML” और “OCaml for the Masses” में वर्णित किया, इसे एक मूल डिज़ाइन सिद्धांत के रूप में लागू करता है।
- एल्म applications नियमित रूप से दूरस्थ डेटा को booleans के एक समूह के बजाय `NotAsked | Loading | Failure | Success` (`RemoteData` package) के रूप में मॉडल करते हैं।
- रस्ट की मानक library `Option` और `Result` उपयोग करती है ताकि “कोई मान नहीं” और “त्रुटि” ऐसी स्थितियाँ हों जिन्हें type checker ट्रैक करता है।
- स्कॉट व्लास्चिन की *Domain Modeling Made Functional* में F# domain मॉडल ऑर्डर workflows (अमान्यीकृत, मान्यीकृत, मूल्यांकित) को अलग types के रूप में encode करते हैं।

## संबंधित पैटर्न

- [बीजगणितीय डेटा टाइप](../बीजगणितीय-डेटा-टाइप/): स्थितियों को आकार देने के लिए उपयोग किया जाने वाला उपकरण।
- [पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/): सीमा पर कच्चा इनपुट इन सटीक types में कैसे बदला जाता है।
- [टाइपस्टेट](../टाइपस्टेट/): विचार को डेटा से ऑपरेशनों तक विस्तारित करता है, ताकि एक method केवल एक वैध स्थिति में कॉल योग्य हो।
- [स्मार्ट कंस्ट्रक्टर](../स्मार्ट-कंस्ट्रक्टर/): निर्माण को नियंत्रित करके उन invariants को लागू करता है जिन्हें type system व्यक्त नहीं कर सकता।
- [ब्रांडेड टाइप](../ब्रांडेड-टाइप/): बाधित आदिम मानों को कच्चे वालों से अलग करता है।
- [ऑप्शन टाइप](../ऑप्शन-टाइप/): `null` पर निर्भर रहने के बजाय अनुपस्थिति को स्पष्ट बनाता है।
- [प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/): वह गंध जिसे यह पैटर्न ठीक करता है।
- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): छोटे, स्व-मान्यकारी domain मानों के लिए object-oriented समकक्ष।

## संदर्भ और आगे पढ़ने के लिए

- Yaron Minsky, “Effective ML Revisited”, Jane Street Tech Blog, 2011। 2010 के “Effective ML” व्याख्यान का पुनरावलोकन जहाँ वाक्यांश लोकप्रिय हुआ। <https://blog.janestreet.com/effective-ml-revisited/>
- Yaron Minsky, “OCaml for the Masses”, *ACM Queue* 9(9), 2011, और *Communications of the ACM* 54(11), 2011।
- Scott Wlaschin, “Designing with types: Making illegal states unrepresentable”, F# for Fun and Profit, 2013। <https://fsharpforfunandprofit.com/posts/designing-with-types-making-illegal-states-unrepresentable/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018। <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Richard Feldman, “Making Impossible States Impossible”, elm-conf में व्याख्यान, 2016।
- Alexis King, “Parse, don't validate”, 2019। <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- TypeScript Handbook, “Narrowing” (discriminated unions और पूर्णता जाँच)। <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, “Algebraic data type”। <https://en.wikipedia.org/wiki/Algebraic_data_type>
- Wikipedia, “Tagged union”। <https://en.wikipedia.org/wiki/Tagged_union>
