---
title: रिज़ल्ट टाइप
slug: रिज़ल्ट-टाइप
category: functional
kind: pattern
summary: विफल हो सकने वाले एक फ़ंक्शन से या तो एक सफलता मान या एक typed त्रुटि लौटाएँ, ताकि अपेक्षित विफलताएँ signature में दिखें और compiler कॉलरों से उन्हें संभलवाए, उन्हें exceptions में छिपाने के बजाय।
aliases:
  - रिज़ल्ट टाइप
  - परिणाम प्रकार
  - आइदर
  - एक्सपेक्टेड
  - आउटकम
  - Result Type
  - Either
  - Expected
  - Outcome
tags:
  - functional-programming
  - error-handling
  - type-safety
  - domain-modeling
related:
  - ऑप्शन-टाइप
  - रेलवे-ओरिएंटेड-प्रोग्रामिंग
  - मोनाड
  - एप्लिकेटिव-फ़ंक्टर
  - कंट्रोल-फ़्लो-के-रूप-में-एक्सेप्शन
  - एरर-कोड-को-एक्सेप्शन-से-बदलें
  - बीजगणितीय-डेटा-टाइप
  - पार्स-करें-वैलिडेट-नहीं
---
# रिज़ल्ट टाइप

## सारांश

एक result type एक मान है जो या तो `Ok(value)` है या `Err(error)`। एक फ़ंक्शन जो अपेक्षित तरीक़ों से विफल हो सकता है फेंकने के बजाय `Result<T, E>` लौटाता है, इसलिए उसका signature सूचीबद्ध करता है कि वह क्या उत्पन्न करता है और कैसे विफल हो सकता है, और कॉलरों को मान का उपयोग करने से पहले परिणाम देखना होगा। `E` के लिए एक discriminated union के साथ, compiler यह भी जाँच सकता है कि हर प्रकार की विफलता संभाली गई है। exceptions bugs और वास्तव में अप्रत्याशित दोषों के लिए रहते हैं; results वे विफलताएँ ले जाते हैं जो व्यवसाय का हिस्सा हैं।

## अन्य नाम

आइदर (Either; Haskell, Scala, fp-ts), जहाँ परिपाटी से `Left` त्रुटि और `Right` सफलता रखता है। सी++23 में `std::expected`। आउटकम (Outcome), या कुछ libraries में “Try” type, जो विशेष रूप से एक पकड़े गए exception को लपेटता है।

## उद्देश्य

अपेक्षित विफलताओं को एक फ़ंक्शन के type का हिस्सा बनाएँ, साधारण मानों के रूप में, ताकि उन्हें चुपचाप अनदेखा न किया जा सके, पूर्ण रूप से संभाला जा सके, और सफलताओं जैसे ही उपकरणों से संयोजित किया जा सके।

## समस्या

एक ऑर्डर सर्विस में एक `placeOrder` फ़ंक्शन है। यह कम से कम चार तरीक़ों से विफल हो सकता है जो सामान्य व्यवसाय का हिस्सा हैं: एक item stock में नहीं है, shipping पता डिलीवर करने योग्य नहीं है, card अस्वीकृत है, या coupon समाप्त हो गया है। वर्तमान कोड उन सबके लिए फेंकता है:

```typescript
async function placeOrder(input: PlaceOrderInput): Promise<Order> {
  const items = await reserveStock(input.lines);          // throws OutOfStockError
  const address = validateAddress(input.address);          // throws AddressError
  await chargeCard(input.paymentToken, total(items));      // throws CardDeclinedError
  return saveOrder(items, address);
}
```

signature कहता है “एक ऑर्डर लौटाता है”। यह चार विफलताओं के बारे में कुछ नहीं कहता, इसलिए HTTP handler `unknown` पकड़ता है, लेखक को जो भी त्रुटि classes याद थीं उनके विरुद्ध `instanceof` जाँचता है, और बाक़ी के लिए एक 500 पर गिर जाता है। जब एक साथी एक पाँचवीं विफलता (एक fraud जाँच) जोड़ता है, तो compiler में कुछ भी handler, mobile app, या batch importer को नहीं बताता कि एक नया मामला मौजूद है। flagged card वाले ग्राहक “Please contact your bank” के बजाय “Something went wrong” देखते हैं। इस बीच, एक वास्तविक bug, जैसे एक ग़ायब field से एक `TypeError`, एक अस्वीकृत card के ठीक उन्हीं `catch` blocks से गुज़रता है, और उसी स्तर पर log होता है।

[Exception handling](https://en.wikipedia.org/wiki/Exception_handling) उन दोषों के लिए उत्कृष्ट है जिनके बारे में तत्काल कॉलर कुछ नहीं कर सकता। यह उन परिणामों के लिए ख़राब फ़िट है जिन्हें कॉलर से संभालने की अपेक्षा है, क्योंकि exceptions TypeScript signatures में अदृश्य हैं और ग़ैर-स्थानीय रूप से यात्रा करते हैं।

## संदर्भ और प्रभावी कारक

- **कुछ विफलताएँ व्यावसायिक परिणाम हैं।** एक अस्वीकृत card एक crash नहीं है; हर कॉलर को तय करना होगा कि क्या दिखाना या करना है।
- **signatures को सच बताना चाहिए।** अगर एक फ़ंक्शन चार तरीक़ों से विफल हो सकता है, तो पाठकों और compiler को उन्हें देखना चाहिए।
- **नए विफलता प्रकार जोड़े जाएँगे।** आप चाहते हैं कि compiler हर उस जगह की ओर इशारा करे जिसे एक नया मामला संभालना होगा।
- **bugs को ज़ोरदार रहना चाहिए।** अप्रत्याशित दोषों को चुपचाप “व्यावसायिक त्रुटियों” में बदलकर निगला नहीं जाना चाहिए।
- **त्रुटि संचालन को सुखद पथ को दफ़नाना नहीं चाहिए।** हर चरण को हाथ से जाँचना तर्क को डुबो सकता है।
- **ecosystem फेंकता है।** libraries, `fetch`, और `JSON.parse` exceptions उपयोग करते हैं; आपको एक सीमा चाहिए जहाँ वे results बनें।

## समाधान

`Result<T, E>` को दो मामलों वाले एक [tagged union](https://en.wikipedia.org/wiki/Tagged_union) के रूप में परिभाषित करें, और विफल हो सकने वाले domain फ़ंक्शनों से उसे लौटवाएँ। `E` को विशिष्ट विफलताओं के अपने discriminated union के रूप में मॉडल करें, हर एक उस डेटा के साथ जो कॉलर को प्रतिक्रिया देने के लिए चाहिए (कौन सा SKU stock में नहीं है, card नेटवर्क ने कौन सा अस्वीकृति कारण दिया)।

कॉलर फिर तीन में से एक काम करते हैं:

- **संभालें** result को उस पर switch करके, आदर्श रूप से पूर्ण रूप से।
- **प्रसारित करें** उसे: अगर यह एक त्रुटि है, तो उसे अपरिवर्तित लौटाएँ; अन्यथा मान के साथ जारी रखें। Rust का `?` ऑपरेटर यह एक अक्षर में करता है; TypeScript में यह एक जल्दी `return` है।
- **रूपांतरित करें** उसे combinators के साथ: `map` सफलता मान बदलता है (Result एक [फ़ंक्टर](../फ़ंक्टर/) है), `mapErr` त्रुटि बदलता है, और `andThen` एक और विफल हो सकने वाला चरण श्रृंखलित करता है (Result एक [मोनाड](../मोनाड/) है)। results को अंत से अंत तक श्रृंखलित करना वह शैली है जिसका [रेलवे-ओरिएंटेड प्रोग्रामिंग](../रेलवे-ओरिएंटेड-प्रोग्रामिंग/) वर्णन करता है और दो समानांतर पटरियों के रूप में चित्रित करता है।

प्रतिभागी हैं:

- **`Result<T, E>`**, `Ok<T>` और `Err<E>` मामलों के साथ।
- **Domain त्रुटि types**, अपेक्षित विफलताओं का वर्णन करने वाला एक बंद union।
- **विफल हो सकने वाले फ़ंक्शन** जो results लौटाते हैं।
- **सीमा adapters** जो libraries से फेंके exceptions को results में, और results को वापस HTTP प्रतिक्रियाओं, संदेशों, या exit codes में बदलते हैं।

विभाजन को स्पष्ट रखें। results उन विफलताओं के लिए हैं जिन पर कॉलर उचित रूप से कार्य कर सकता है। exceptions (या Rust का `panic!`) उल्लंघित invariants और उन दोषों के लिए हैं जिन्हें आसपास कोई ठीक नहीं कर सकता। दोनों को मिलाना, उदाहरण के लिए हर exception पकड़कर उसे एक result के रूप में लपेटना, उस अंतर को मिटाता है।

## संरचना

```mermaid
flowchart LR
    I["PlaceOrderInput"] --> R["reserveStock"]
    R -- "Ok" --> A["validateAddress"]
    A -- "Ok" --> C["chargeCard"]
    C -- "Ok" --> S["Ok(Order)"]
    R -- "Err: out-of-stock" --> E["Err(PlaceOrderError)"]
    A -- "Err: undeliverable-address" --> E
    C -- "Err: card-declined" --> E
    E --> H["handler: exhaustive switch to HTTP response"]
    S --> H
```

हर चरण या तो अगले चरण को एक सफलता पास करता है या त्रुटि पटरी पर मुड़ता है, और एक बार त्रुटि पटरी पर होने पर शेष चरण छोड़ दिए जाते हैं। अंत में handler एक अकेला `Result` प्राप्त करता है और हर मामले, सफलता और हर त्रुटि प्रकार, को एक प्रतिक्रिया पर मैप करता है। union में एक नया त्रुटि प्रकार जोड़ना handler को तब तक compile होने से रोकता है जब तक वह उस मामले को न संभाले।

## उदाहरण

मुख्य type और कुछ combinators:

```typescript
type Result<T, E> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E };

const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

const Result = {
  map: <T, U, E>(r: Result<T, E>, f: (t: T) => U): Result<U, E> => (r.ok ? ok(f(r.value)) : r),
  mapErr: <T, E, F>(r: Result<T, E>, f: (e: E) => F): Result<T, F> => (r.ok ? r : err(f(r.error))),
  andThen: <T, U, E, F>(r: Result<T, E>, f: (t: T) => Result<U, F>): Result<U, E | F> => (r.ok ? f(r.value) : r),
};

// Boundary adapter: turn a throwing promise into a result, with a chosen error mapping.
async function fromPromise<T, E>(promise: Promise<T>, onError: (cause: unknown) => E): Promise<Result<T, E>> {
  try {
    return ok(await promise);
  } catch (cause) {
    return err(onError(cause));
  }
}
```

domain त्रुटियाँ एक बंद union हैं, हर मामला वह ले जाता है जो एक कॉलर को चाहिए:

```typescript
type PlaceOrderError =
  | { kind: "out-of-stock"; sku: string; available: number }
  | { kind: "undeliverable-address"; reason: string }
  | { kind: "card-declined"; declineCode: string }
  | { kind: "payment-provider-unavailable" };

interface OrderLine { sku: string; quantity: number; unitPriceCents: number }
interface Address { line1: string; postalCode: string; country: string }
interface PlaceOrderInput { customerId: string; lines: OrderLine[]; address: Address; paymentToken: string }
interface Order { id: string; totalCents: number; chargeId: string }

declare function reserveStock(lines: OrderLine[]): Promise<Result<OrderLine[], PlaceOrderError>>;
declare function chargeCardApi(token: string, cents: number): Promise<{ chargeId: string }>;
declare function saveOrder(input: PlaceOrderInput, totalCents: number, chargeId: string): Promise<Order>;

const SHIPPABLE = new Set(["US", "CA"]);

function validateAddress(address: Address): Result<Address, PlaceOrderError> {
  if (!SHIPPABLE.has(address.country)) return err({ kind: "undeliverable-address", reason: `We do not ship to ${address.country}` });
  if (address.postalCode.trim() === "") return err({ kind: "undeliverable-address", reason: "Postal code is required" });
  return ok(address);
}

class CardDeclined extends Error {
  constructor(public readonly code: string) { super(`card declined: ${code}`); }
}
```

workflow जल्दी returns के साथ त्रुटियाँ प्रसारित करता है, Rust के `?` की TypeScript वर्तनी। भुगतान adapter तय करता है कि कौन से exceptions व्यावसायिक परिणाम हैं; बाक़ी कुछ भी उस bug के रूप में फिर से फेंका जाता है जो वह है:

```typescript
async function chargeCard(token: string, cents: number): Promise<Result<string, PlaceOrderError>> {
  const charged = await fromPromise(chargeCardApi(token, cents), (cause): PlaceOrderError => {
    if (cause instanceof CardDeclined) return { kind: "card-declined", declineCode: cause.code };
    if (cause instanceof TypeError) throw cause; // a programming error, not a business outcome
    return { kind: "payment-provider-unavailable" };
  });
  return Result.map(charged, (c) => c.chargeId);
}

async function placeOrder(input: PlaceOrderInput): Promise<Result<Order, PlaceOrderError>> {
  const address = validateAddress(input.address);
  if (!address.ok) return address;

  const reserved = await reserveStock(input.lines);
  if (!reserved.ok) return reserved;

  const totalCents = reserved.value.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  const charge = await chargeCard(input.paymentToken, totalCents);
  if (!charge.ok) return charge;

  return ok(await saveOrder(input, totalCents, charge.value));
}
```

किनारे पर, एक पूर्ण switch हर परिणाम को एक प्रतिक्रिया पर मैप करता है। `never` जाँच एक नए त्रुटि प्रकार को यहाँ तब तक एक compile त्रुटि बनाती है जब तक कोई तय न करे कि उसे कैसे प्रस्तुत करना है:

```typescript
interface HttpResponse { status: number; body: unknown }

function toHttp(result: Result<Order, PlaceOrderError>): HttpResponse {
  if (result.ok) return { status: 201, body: result.value };
  const e = result.error;
  switch (e.kind) {
    case "out-of-stock":
      return { status: 409, body: { message: `Only ${e.available} left of ${e.sku}`, sku: e.sku } };
    case "undeliverable-address":
      return { status: 422, body: { message: e.reason } };
    case "card-declined":
      return { status: 402, body: { message: "Your card was declined. Please contact your bank.", code: e.declineCode } };
    case "payment-provider-unavailable":
      return { status: 503, body: { message: "Payments are temporarily unavailable. Please try again." } };
    default: {
      const unhandled: never = e;
      throw new Error(`Unhandled error: ${JSON.stringify(unhandled)}`);
    }
  }
}
```

## कब उपयोग करें

- एक फ़ंक्शन के विफलता मोड हैं जिन्हें कॉलरों से संभालने की अपेक्षा है: सत्यापन, व्यावसायिक नियम उल्लंघन, एक कारण के साथ नहीं-मिला, अस्वीकृत भुगतान, टकराव।
- आप चाहते हैं कि विफलताओं का समूह signatures में दृश्यमान हो और पूर्ण रूप से जाँचा जाए, ताकि एक विफलता प्रकार जोड़ना हर उपभोक्ता को प्रतिक्रिया देने के लिए मजबूर करे।
- विफलताओं को संरचित डेटा चाहिए (कौन सा SKU, कौन सा field, कौन सा अस्वीकृति code), केवल एक संदेश नहीं।
- आप कई विफल हो सकने वाले चरण संयोजित करते हैं और उन्हें श्रृंखलित करने का एक एकसमान तरीक़ा चाहते हैं, जैसे [रेलवे-ओरिएंटेड प्रोग्रामिंग](../रेलवे-ओरिएंटेड-प्रोग्रामिंग/) में।
- आप logs, metrics, और alerting में अपेक्षित परिणामों (results) और bugs (exceptions) के बीच एक स्पष्ट रेखा चाहते हैं।

## कब उपयोग न करें

- programming त्रुटियों और टूटे invariants के लिए: null dereferences, असंभव स्थितियाँ, विफल assertions। फेंकें, ज़ोर से crash करें, और कोड ठीक करें।
- उन दोषों के लिए जिन्हें कॉल श्रृंखला में कोई कॉलर नहीं संभाल सकता, जैसे memory ख़त्म होना या startup पर एक दूषित कॉन्फ़िगरेशन। उन्हें एक शीर्ष-स्तरीय handler तक प्रसारित होने दें।
- जब एकमात्र विफलता “कोई मान नहीं” है और कारण मायने नहीं रखता। एक [ऑप्शन टाइप](../ऑप्शन-टाइप/) सरल है।
- जब आपको हर विफलता एकत्र करनी हो, जैसे form सत्यापन में। एक short-circuiting result पहली त्रुटि पर रुकता है; एक संचयी सत्यापन, एक [एप्लिकेटिव फ़ंक्टर](../एप्लिकेटिव-फ़ंक्टर/), उपयोग करें।
- exceptions के चारों ओर बने एक छोटे codebase या एक पतली script में, जहाँ results को केवल एक कॉल बाद वापस exceptions में बदला जाएगा।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अपेक्षित विफलताएँ signatures में दृश्यमान हैं | फेंकने से अधिक शब्दाडंबरपूर्ण; हर चरण को जाँचना या प्रसारित करना होगा |
| compiler द्वारा लागू पूर्ण संचालन | TypeScript में कोई `?` ऑपरेटर नहीं, इसलिए प्रसार का मतलब जल्दी returns या combinator श्रृंखलाएँ है |
| त्रुटियाँ संरचित डेटा ले जाने वाले typed मान हैं | async कोड `Promise` और `Result` मिलाता है, और संयोजन एक library के बिना भद्दा है |
| व्यावसायिक विफलताओं का bugs से स्पष्ट अलगाव | हर exception को एक result के रूप में लपेटना उस अलगाव को नष्ट करता है |
| `map`, `andThen`, और pattern matching के साथ संयोजित होता है | त्रुटि unions बढ़ते हैं और परतों के बीच मैप करने होंगे |

केंद्रीय तनाव स्पष्टता बनाम शोर है। results हर विफलता पथ को दृश्यमान बनाते हैं, जो ठीक वह है जो आप उन विफलताओं के लिए चाहते हैं जो आपके उपयोगकर्ता देखते हैं, और ठीक वह जो आप उन सौ असंभावित दोषों के लिए नहीं चाहते जिनसे केवल एक शीर्ष-स्तरीय handler निपट सकता है। रेखा जान-बूझकर खींचें: उन परिणामों के लिए results जिनके लिए व्यवसाय की एक नीति है, बाक़ी सब के लिए exceptions, और सीमा पर adapters जो एक को दूसरे में अनुवाद करते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **त्रुटि unions प्रति ऑपरेशन रखें, वैश्विक नहीं।** एक `PlaceOrderError` जो केवल एक ऑर्डर देने की विफलताएँ सूचीबद्ध करता है साठ मामलों वाले एक `AppError` से अधिक उपयोगी है। परतों के बीच `mapErr` के साथ मैप करें।
- **सीमाओं पर बदलें।** फेंकने वाली libraries को `fromPromise` जैसे एक adapter से लपेटें, लेकिन केवल उन exceptions को मैप करें जिन्हें आप समझते हैं; बाक़ी को फिर से फेंकें।
- **`Promise<Result<T, E>>` लौटाएँ, `E` के साथ reject होने वाला promise नहीं।** एक rejected promise फिर से एक exception है, और उसका type `any` है।
- **भारी उपयोग के लिए एक library उपयोग करें।** neverthrow, Effect, और fp-ts `ResultAsync`, generator-आधारित syntax, या `Either` देते हैं, जो boilerplate को काफ़ी कम करते हैं।
- **results को अनदेखा न करें।** Rust `Result` को `#[must_use]` के रूप में चिह्नित करता है; TypeScript में, floating promises को flag करने वाला lint नियम एक अप्रयुक्त result नहीं पकड़ता, इसलिए code review और नामकरण मदद करते हैं।
- **tests के बाहर `unwrap` से बचें।** यह एक अपेक्षित विफलता को वापस एक crash में बदलता है।
- **error codes पर इसे प्राथमिकता दें।** एक result एक typed, संरचित error code है जिसे compiler ट्रैक करता है। refactoring [एरर कोड को एक्सेप्शन से बदलें](../एरर-कोड-को-एक्सेप्शन-से-बदलें/) वही “अनदेखा error code” समस्या विपरीत दिशा में हल करती है; प्रति विफलता प्रकार चुनें, प्रति codebase नहीं।

## ज्ञात उपयोग

- रस्ट का `Result<T, E>`, पुनर्प्राप्ति योग्य त्रुटियों के लिए डिफ़ॉल्ट त्रुटि तंत्र, प्रसार के लिए `?` ऑपरेटर के साथ।
- हैस्केल का `Either` और `ExceptT`; Scala का `Either` और Cats `EitherT`।
- स्विफ़्ट का `Result`, Swift 5 में मानक library में जोड़ा गया।
- कोटलिन का `Result` और Arrow का `Either`; F# का `Result` type, railway-oriented शैली के साथ भारी रूप से उपयोग किया जाता है।
- सी++23 का `std::expected`।
- टाइपस्क्रिप्ट libraries neverthrow, Effect, और fp-ts।
- गो की `(value, error)` जोड़ियाँ लौटाने की परिपाटी एक sum type के बिना एक निकट संबंधी है, इसलिए कुछ भी एक कॉलर को त्रुटि जाँचे बिना मान का उपयोग करने से नहीं रोकता।

## संबंधित पैटर्न

- [ऑप्शन टाइप](../ऑप्शन-टाइप/): बिना कारण की अनुपस्थिति; Result कारण जोड़ता है।
- [रेलवे-ओरिएंटेड प्रोग्रामिंग](../रेलवे-ओरिएंटेड-प्रोग्रामिंग/): result-लौटाने वाले फ़ंक्शनों को दो-पटरी pipelines में संयोजित करने की एक शैली।
- [मोनाड](../मोनाड/): Result का `andThen` monadic `flatMap` है, यही कारण है कि यह short-circuit करता है।
- [एप्लिकेटिव फ़ंक्टर](../एप्लिकेटिव-फ़ंक्टर/): संचयी विकल्प जब आपको पहली नहीं, हर त्रुटि चाहिए।
- [कंट्रोल फ़्लो के रूप में एक्सेप्शन](../कंट्रोल-फ़्लो-के-रूप-में-एक्सेप्शन/): वह anti-pattern जिसे results अक्सर बदलते हैं।
- [एरर कोड को एक्सेप्शन से बदलें](../एरर-कोड-को-एक्सेप्शन-से-बदलें/): विपरीत चाल, उन विफलताओं के लिए उपयुक्त जिन्हें कॉलर नहीं संभाल सकते।
- [बीजगणितीय डेटा टाइप](../बीजगणितीय-डेटा-टाइप/): Result एक दो-मामला sum type है, और उसकी त्रुटि आमतौर पर एक और।
- [पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/): parsers स्वाभाविक रूप से results लौटाते हैं, कच्चे इनपुट को typed मानों या समझाई गई विफलताओं में बदलते हुए।

## संदर्भ और आगे पढ़ने के लिए

- Steve Klabnik और Carol Nichols, *The Rust Programming Language*, अध्याय 9.2, “Recoverable Errors with Result”। <https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html>
- *The Rust Standard Library* दस्तावेज़ीकरण, “Module std::result”। <https://doc.rust-lang.org/std/result/>
- Scott Wlaschin, “Railway Oriented Programming”, F# for Fun and Profit। <https://fsharpforfunandprofit.com/rop/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018। <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Joe Duffy, “The Error Model”, 2016। Midori परियोजना से error codes, exceptions, और typed results की एक विस्तृत तुलना। <https://joeduffyblog.com/2016/02/07/the-error-model/>
- Swift Evolution, “SE-0235: Add Result to the Standard Library”। <https://github.com/swiftlang/swift-evolution/blob/main/proposals/0235-add-result.md>
- Haskell `base` library दस्तावेज़ीकरण, “Data.Either”। <https://hackage.haskell.org/package/base/docs/Data-Either.html>
- neverthrow। <https://github.com/supermacro/neverthrow>
- Wikipedia, “Result type”। <https://en.wikipedia.org/wiki/Result_type>
