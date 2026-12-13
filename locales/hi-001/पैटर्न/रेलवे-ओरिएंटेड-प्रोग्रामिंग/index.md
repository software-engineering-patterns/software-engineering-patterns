---
title: रेलवे-ओरिएंटेड प्रोग्रामिंग
slug: रेलवे-ओरिएंटेड-प्रोग्रामिंग
category: functional
kind: pattern
summary: विफल हो सकने वाले चरणों को एक दो-पटरी pipeline के रूप में संयोजित करें, जहाँ सफलता एक पटरी पर बहती है और पहली त्रुटि बाक़ी run को एक विफलता पटरी पर बदल देती है।
aliases:
  - रेलवे-उन्मुख प्रोग्रामिंग
  - रेलवे-ओरिएंटेड प्रोग्रामिंग
  - आरओपी
  - दो-पटरी त्रुटि संचालन
  - Railway-Oriented Programming
  - ROP
  - Two-track error handling
tags:
  - error-handling
  - composition
  - functional-programming
  - validation
related:
  - रिज़ल्ट-टाइप
  - मोनाड
  - फ़ंक्शन-कंपोज़िशन
  - ऑप्शन-टाइप
  - फ़ेल-फ़ास्ट
  - पार्स-करें-वैलिडेट-नहीं
  - फ़ंक्शनल-कोर-इम्पेरेटिव-शेल
---
# रेलवे-ओरिएंटेड प्रोग्रामिंग

## सारांश

रेलवे-उन्मुख प्रोग्रामिंग (ROP) छोटे फ़ंक्शनों से एक workflow बनाने का एक तरीक़ा है जिनमें से हर एक विफल हो सकता है, हर कॉल के बाद एक `if` लिखे बिना। हर चरण एक सफलता या एक विफलता लौटाता है, और मुट्ठी भर adapter फ़ंक्शन चरणों को दो पटरियों वाली एक pipeline में जोड़ते हैं: मान सफलता पटरी पर तब तक चलते हैं जब तक कुछ विफल न हो, उस बिंदु पर त्रुटि विफलता पटरी पर सीधे अंत तक जाती है। स्कॉट व्लाशिन ने 2014 में इस रूपक का नाम रखा और इसे लोकप्रिय बनाया।

## अन्य नाम

आरओपी (ROP), दो-पटरी त्रुटि संचालन (two-track error handling)। भीतर से यह एक [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/) पर monadic संयोजन है, जिसे Haskell, Scala, और fp-ts में अक्सर `Either` कहा जाता है।

## उद्देश्य

आपको एक बहु-चरण ऑपरेशन के सुखद पथ को नामित चरणों की एक सीधी रेखा के रूप में लिखने दें, जबकि हर विफलता अभी भी एक typed मान है जिसे कॉलर को संभालना होगा, और उनमें से कोई भी एक छिपा [exception](https://en.wikipedia.org/wiki/Exception_handling) नहीं है।

## समस्या

एक ऑर्डर intake endpoint की कल्पना करें। एक ग्राहक email, cart पंक्तियों, और एक भुगतान token के साथ एक request आता है। ऑर्डर स्वीकार करने से पहले आपको email format जाँचना, एक ख़ाली cart अस्वीकार करना, हर पंक्ति के लिए stock की पुष्टि करना, मूल्य की गणना करना, एक तृतीय-पक्ष SDK के ज़रिए card से शुल्क लेना जो अस्वीकृति पर फेंकता है, और एक audit record लिखना होगा।

भोले ढंग से लिखा गया, handler रक्षकों की एक सीढ़ी है: मान्य करें, `if (!valid) return 400`; stock जाँचें, `if (!available) return 409`; शुल्क को `try`/`catch` में लपेटें, exception को एक 402 पर मैप करें। हर रक्षक आसान है। सीढ़ी पूरी तरह नहीं। वास्तविक व्यावसायिक प्रवाह (मान्य करें, आरक्षित करें, मूल्य दें, शुल्क लें) त्रुटि plumbing के नीचे दबा है, त्रुटि मामले तीन अलग तरीक़ों (return codes, `null`, exceptions) से व्यक्त होते हैं, और कुछ भी अगले developer को एक चरण जोड़ने और उसका रक्षक भूलने से नहीं रोकता। इससे बुरा, फ़ंक्शन का signature कुछ नहीं कहता कि यह कैसे विफल हो सकता है, इसलिए विफलताओं को HTTP status codes पर मैप करने वाले कॉलर को उन सबको खोजने के लिए body पढ़नी होगी।

exceptions इलाज जैसे दिखते हैं क्योंकि वे रक्षकों को छोड़ देते हैं, लेकिन वे एक समस्या को दूसरी से बदलते हैं: विफलता पथ types में अदृश्य हो जाते हैं, एक typo-स्तरीय bug और एक अस्वीकृत card एक ही `catch` से गुज़रते हैं, और आप signature से देखने की क्षमता खो देते हैं कि कौन से चरण विफल हो सकते हैं और कैसे।

## संदर्भ और प्रभावी कारक

- **अपेक्षित विफलताएँ domain का हिस्सा हैं।** “stock में नहीं” और “card अस्वीकृत” व्यावसायिक परिणाम हैं, bugs नहीं। वे नामों और types के हक़दार हैं।
- **सुखद पथ आवश्यकता की तरह पढ़ना चाहिए।** समीक्षकों और domain विशेषज्ञों को कोड में “मान्य करें, आरक्षित करें, मूल्य दें, शुल्क लें” पहचानना चाहिए।
- **हर चरण छोटा और अकेले परीक्षण योग्य होना चाहिए।** एक email मान्य करने वाले फ़ंक्शन को भुगतानों के बारे में नहीं जानना चाहिए।
- **कॉलरों को पूर्ण त्रुटि जानकारी चाहिए।** HTTP परत को हर विफलता को एक प्रतिक्रिया पर मैप करना होगा, और compiler को शिकायत करनी चाहिए जब एक नई विफलता दिखे।
- **वास्तविक कोड शैलियाँ मिलाता है।** कुछ चरण विफल नहीं हो सकते, कुछ केवल दुष्प्रभाव कराते हैं, और कुछ उन libraries से आते हैं जो फेंकती हैं।
- **short-circuiting आमतौर पर सही है, लेकिन हमेशा नहीं।** पहली stock विफलता पर रुकें, हाँ; पाँच form-field त्रुटियों में से केवल पहली रिपोर्ट करें, शायद नहीं।

## समाधान

हर विफल हो सकने वाले चरण को एक “switch” फ़ंक्शन बनाएँ: यह एक सादा इनपुट लेता है और एक `Result` लौटाता है, जो या तो `ok(value)` है या `err(error)`। फिर हर प्रकार के चरण को एक दो-पटरी रेलवे पर फ़िट करने के लिए कुछ छोटे adapters उपयोग करें:

- **`andThen`** (जिसे `bind` या `flatMap` भी कहा जाता है) एक switch फ़ंक्शन जोड़ता है। सफलता पटरी पर यह फ़ंक्शन कॉल करता है; विफलता पटरी पर यह त्रुटि को अछूता आगे पास करता है।
- **`map`** एक ऐसे फ़ंक्शन को सफलता पटरी पर उठाता है जो विफल नहीं हो सकता।
- **`tee`** सफलता पटरी पर एक दुष्प्रभाव (logging, metrics, एक audit write) चलाता है और इनपुट को अपरिवर्तित आगे पास करता है।
- **`tryCatch`** एक फेंकने वाले फ़ंक्शन को लपेटता है, सीमा पर exceptions को विफलता मानों में बदलते हुए।
- **`mapError`** विफलता पटरी पर त्रुटियों को रूपांतरित करता है, आमतौर पर अलग उप-सिस्टमों से त्रुटि types को एकीकृत करने के लिए।

प्रतिभागी हैं:

- **Result**: सफलता और विफलता का एक [tagged union](https://en.wikipedia.org/wiki/Tagged_union)।
- **Switch फ़ंक्शन**: `input => Result<output, error>` रूप के domain चरण।
- **Adapters**: ऊपर के combinators जो एक-पटरी और मृत-अंत फ़ंक्शनों को दो-पटरी वाले में बदलते हैं।
- **Pipeline**: संयोजित workflow, [function composition](https://en.wikipedia.org/wiki/Function_composition_(computer_science)) या एक `pipe` सहायक से बना।
- **त्रुटि type**: हर domain विफलता का एक union जो workflow उत्पन्न कर सकता है।
- **किनारा handler**: एकमात्र जगह, आमतौर पर imperative खोल में, जो अंतिम `Result` पर match करती है और उसे एक प्रतिक्रिया में बदलती है।

## संरचना

```mermaid
flowchart LR
    In([request]) --> V[validateEmail]
    V -- ok --> C[validateCart]
    C -- ok --> S[reserveStock]
    S -- ok --> P[priceOrder]
    P -- ok --> CH[chargeCard]
    CH -- ok --> Out([ok: confirmation])
    V -- err --> F([err: OrderError])
    C -- err --> F
    S -- err --> F
    CH -- err --> F
```

सफलता पटरी हर चरण से बाएँ से दाएँ चलती है। हर switch फ़ंक्शन विफलता पटरी पर मोड़ सकता है, और एक बार वहाँ, हर बाद का adapter बस त्रुटि आगे भेजता है। `priceOrder` का कोई विफलता निकास नहीं है क्योंकि यह विफल नहीं हो सकता; `map` इसे रेलवे पर उठाता है। दाईं ओर किनारा handler जाँचता है कि मान किस पटरी पर समाप्त हुआ।

## उदाहरण

पहले, रेलवे स्वयं: एक `Result` type और adapters।

```typescript
type Result<T, E> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

const andThen =
  <T, U, E>(f: (value: T) => Result<U, E>) =>
  (result: Result<T, E>): Result<U, E> =>
    result.ok ? f(result.value) : result;

const map =
  <T, U, E>(f: (value: T) => U) =>
  (result: Result<T, E>): Result<U, E> =>
    result.ok ? ok(f(result.value)) : result;

const tee =
  <T, E>(f: (value: T) => void) =>
  (result: Result<T, E>): Result<T, E> => {
    if (result.ok) f(result.value);
    return result;
  };

const tryCatch =
  <T, U, E>(f: (value: T) => U, onThrow: (cause: unknown) => E) =>
  (value: T): Result<U, E> => {
    try {
      return ok(f(value));
    } catch (cause) {
      return err(onThrow(cause));
    }
  };

function pipe<A, B>(a: A, ab: (a: A) => B): B;
function pipe<A, B, C>(a: A, ab: (a: A) => B, bc: (b: B) => C): C;
function pipe<A, B, C, D>(a: A, ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D): D;
function pipe<A, B, C, D, E>(a: A, ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E): E;
function pipe<A, B, C, D, E, F>(a: A, ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E, ef: (e: E) => F): F;
function pipe<A, B, C, D, E, F, G>(a: A, ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E, ef: (e: E) => F, fg: (f: F) => G): G;
function pipe(a: unknown, ...fns: Array<(x: unknown) => unknown>): unknown {
  return fns.reduce((acc, fn) => fn(acc), a);
}
```

आगे, domain: एक त्रुटि union और प्रति चरण एक छोटा फ़ंक्शन।

```typescript
interface OrderLine { sku: string; quantity: number }
interface OrderRequest { customerEmail: string; lines: OrderLine[]; cardToken: string }
interface ReservedOrder extends OrderRequest { reservationId: string }
interface PricedOrder extends ReservedOrder { totalCents: number }
interface Confirmation { orderId: string; chargeId: string; totalCents: number }

type OrderError =
  | { kind: "InvalidEmail"; email: string }
  | { kind: "EmptyCart" }
  | { kind: "OutOfStock"; sku: string; requested: number; available: number }
  | { kind: "PaymentDeclined"; reason: string };

interface Inventory {
  available(sku: string): number;
  reserve(lines: OrderLine[]): string;
}
interface PaymentGateway {
  charge(token: string, amountCents: number): { id: string }; // throws on decline
}
interface PriceList { unitPriceCents(sku: string): number }

const validateEmail = (req: OrderRequest): Result<OrderRequest, OrderError> =>
  /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(req.customerEmail)
    ? ok(req)
    : err({ kind: "InvalidEmail", email: req.customerEmail });

const validateCart = (req: OrderRequest): Result<OrderRequest, OrderError> =>
  req.lines.length > 0 && req.lines.every((l) => l.quantity > 0) ? ok(req) : err({ kind: "EmptyCart" });

const reserveStock =
  (inventory: Inventory) =>
  (req: OrderRequest): Result<ReservedOrder, OrderError> => {
    for (const line of req.lines) {
      const available = inventory.available(line.sku);
      if (available < line.quantity) {
        return err({ kind: "OutOfStock", sku: line.sku, requested: line.quantity, available });
      }
    }
    return ok({ ...req, reservationId: inventory.reserve(req.lines) });
  };

const priceOrder =
  (prices: PriceList) =>
  (order: ReservedOrder): PricedOrder => ({
    ...order,
    totalCents: order.lines.reduce((sum, l) => sum + prices.unitPriceCents(l.sku) * l.quantity, 0),
  });

const chargeCard = (gateway: PaymentGateway) =>
  tryCatch(
    (order: PricedOrder): Confirmation => ({
      orderId: order.reservationId,
      chargeId: gateway.charge(order.cardToken, order.totalCents).id,
      totalCents: order.totalCents,
    }),
    (cause): OrderError => ({
      kind: "PaymentDeclined",
      reason: cause instanceof Error ? cause.message : String(cause),
    }),
  );
```

workflow अब आवश्यकता की तरह पढ़ता है, और किनारा handler एकमात्र जगह है जो विफलता से निपटती है:

```typescript
interface Deps { inventory: Inventory; prices: PriceList; gateway: PaymentGateway; audit: (msg: string) => void }

const placeOrder = (deps: Deps, req: OrderRequest): Result<Confirmation, OrderError> =>
  pipe(
    validateEmail(req),
    andThen(validateCart),
    andThen(reserveStock(deps.inventory)),
    map(priceOrder(deps.prices)),
    tee((o: PricedOrder) => deps.audit(`pricing ${o.reservationId} at ${o.totalCents}`)),
    andThen(chargeCard(deps.gateway)),
  );

function toHttp(result: Result<Confirmation, OrderError>): { status: number; body: unknown } {
  if (result.ok) return { status: 201, body: result.value };
  const e = result.error;
  switch (e.kind) {
    case "InvalidEmail":
      return { status: 400, body: { message: `Invalid email: ${e.email}` } };
    case "EmptyCart":
      return { status: 400, body: { message: "Cart is empty" } };
    case "OutOfStock":
      return { status: 409, body: { sku: e.sku, available: e.available } };
    case "PaymentDeclined":
      return { status: 402, body: { message: e.reason } };
    default: {
      const unreachable: never = e;
      return unreachable;
    }
  }
}

// Usage in a request handler
const response = toHttp(
  placeOrder(deps, { customerEmail: "ana@example.com", lines: [{ sku: "MUG-01", quantity: 2 }], cardToken: "tok_123" }),
);
```

ध्यान दें कि pipeline में क्या नहीं है: हर चरण के बाद कोई `if` नहीं और भुगतान कॉल के चारों ओर कोई `try` नहीं। अगर आप `OrderError` में एक `"FraudSuspected"` मामला जोड़ते हैं, तो `toHttp` में `never` जाँच तब तक compile होने में विफल होती है जब तक आप उसे मैप न करें।

## कब उपयोग करें

- एक workflow कई चरणों को श्रृंखलित करता है, जिनमें से एक से अधिक एक सार्थक, अपेक्षित व्यावसायिक त्रुटि के साथ विफल हो सकते हैं।
- कॉलरों को विफलता प्रकारों में अंतर करना है (HTTP status codes, उपयोगकर्ता संदेशों, या पुनः प्रयासों के लिए) और आप चाहते हैं कि compiler लागू करे कि हर प्रकार संभाला गया है।
- आप एक [फ़ंक्शनल कोर, इम्पेरेटिव शेल](../फ़ंक्शनल-कोर-इम्पेरेटिव-शेल/) डिज़ाइन बना रहे हैं और चाहते हैं कि केंद्र फेंकने के बजाय मान लौटाए।
- आप फेंकने वाली libraries एकीकृत करते हैं और उनके exceptions को अपने domain कोड से लीक होने देने के बजाय एक सीमा पर सीमित करना चाहते हैं।
- सत्यापन और parsing pipelines, जहाँ हर चरण डेटा को परिष्कृत करता है ([पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/) देखें)।

## कब उपयोग न करें

- एकमात्र विफलताएँ programmer त्रुटियाँ या वास्तव में अपुनर्प्राप्य दोष हैं (memory ख़त्म, दूषित स्थिति)। उन्हें फेंकने और crash होने दें; उन्हें `Result` में लपेटना बिना लाभ के औपचारिकता जोड़ता है।
- आपको पहली पर रुकने के बजाय हर त्रुटि एकत्र करनी है, जैसे दस fields वाले एक form में। short-circuiting के बजाय एक संचयी सत्यापन शैली (त्रुटियों पर एक [एप्लिकेटिव फ़ंक्टर](../एप्लिकेटिव-फ़ंक्टर/)) उपयोग करें।
- प्रवाह एक या दो चरण है। एक सादा `if` एक combinator library से स्पष्ट है।
- आपकी टीम या codebase दृढ़ता से exception-आधारित है, और `Result` का एक अकेला द्वीप हर सीमा पर लगातार रूपांतरण के लिए मजबूर करेगा।
- नियंत्रण प्रवाह वास्तव में शाखा करता है (डेटा के आधार पर अलग चरण, loops, पुनः प्रयास)। एक रेलवे रैखिक है; शाखा तर्क को उसमें ज़बरदस्ती डालना अपठनीय nested lambdas उत्पन्न करता है। इसे साधारण कोड के रूप में लिखें जो एक `Result` लौटाता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सुखद पथ नामित domain चरणों की एक सूची के रूप में पढ़ता है। | एक छोटी शब्दावली (`andThen`, `map`, `tee`) चाहिए जिसे नए लोगों को सीखना होगा। |
| हर अपेक्षित विफलता return type में दृश्यमान है। | त्रुटि types को एकीकृत करना होगा, जिसका मतलब उप-सिस्टमों के बीच boilerplate `mapError` कॉल हो सकता है। |
| पूर्णता जाँचें compile समय पर असंभाले विफलता प्रकार पकड़ती हैं। | stack traces कम उपयोगी हैं, क्योंकि विफलताएँ फेंकी गई त्रुटियों के बजाय मान हैं। |
| चरण छोटे, शुद्ध, और तुच्छ रूप से unit tested हैं। | async चरणों को adapters का एक समानांतर समूह चाहिए, या एक library जो promises संभालती है। |
| exceptions स्पष्ट सीमाओं पर सीमित हैं। | short-circuiting बाद की त्रुटियाँ छिपाता है, जो form-शैली सत्यापन के लिए ग़लत है। |
| एक चरण जोड़ना एक-पंक्ति बदलाव है। | अति उपयोग सरल कोड को point-free पहेलियों में बदलता है। |

केंद्रीय तनाव दृश्यता बनाम औपचारिकता है। ROP विफलता पथों को स्पष्ट और जाँचने योग्य बनाता है, जो भरपूर लाभ देता है जब वे कई हों और कॉलरों के लिए मायने रखें। जब विफलताएँ दुर्लभ, अपुनर्प्राप्य, या अरोचक हों, तो वही स्पष्टता शोर बन जाती है। व्लाशिन ने स्वयं एक अनुवर्ती लिखा, “Against Railway-Oriented Programming”, जो हर चीज़ के लिए तकनीक का उपयोग करने के विरुद्ध चेतावनी देता है: इसे domain त्रुटियों के लिए उपयोग करें, हर कल्पनीय दोष के लिए नहीं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **production में एक library को प्राथमिकता दें।** TypeScript में, neverthrow, fp-ts (`Either` और `TaskEither`), और Effect async समर्थन, अच्छे inference, और `pipe` के साथ `Result`-जैसे types देते हैं। ऊपर का हाथ से बना version सीखने और छोटे codebases के लिए ठीक है।
- **async रेलवे।** वास्तविक चरण डेटाबेसों को छूते हैं। या तो हर adapter को `Promise<Result<T, E>>` स्वीकार कराएँ, या एक समर्पित async result type उपयोग करें। फेंकने वाले `async` फ़ंक्शनों को विफलताएँ लौटाने वालों के साथ न मिलाएँ; प्रति परत एक परिपाटी चुनें।
- **त्रुटियाँ डेटा हैं।** हर त्रुटि को एक `kind` discriminator और वे fields दें जो एक कॉलर को कार्य करने के लिए चाहिए। अकेले एक string संदेश को लपेटने से बचें; आप match करने की क्षमता खो देते हैं।
- **domain त्रुटियाँ बनाम panics।** `tryCatch` को संकीर्ण रखें। हर exception पकड़कर उसे `PaymentDeclined` में बदलना एक bug से एक `TypeError` को भी एक व्यावसायिक परिणाम में बदलता है। कारण जाँचें, और जो आप नहीं पहचानते उसे फिर से फेंकें।
- **दुष्प्रभाव और क्रम।** `tee` केवल सफलता पटरी पर चलता है। अगर आपको “हमेशा चलाएँ” व्यवहार चाहिए (एक विफल शुल्क के बाद एक stock आरक्षण छोड़ना), तो उस क्षतिपूर्ति को किनारे पर या एक समर्पित चरण में स्पष्ट बनाएँ; रेलवे आपके लिए यह नहीं करती।
- **Testing।** हर switch फ़ंक्शन को ऐसे इनपुट के साथ टेस्ट करें जो हर पटरी पर पहुँचें, फिर pipeline को एक stub निर्भरता के साथ टेस्ट करें जो हर चरण पर विफल हो और assert करें कि सही त्रुटि प्रकार आता है।

## ज्ञात उपयोग

- स्कॉट व्लाशिन के F# व्याख्यान और पुस्तक *Domain Modeling Made Functional* पूरे ऑर्डर-लेने वाले उदाहरण में ROP का उपयोग करते हैं।
- रस्ट का `Result` type और `?` ऑपरेटर भाषा में ही वही short-circuiting संयोजन लागू करते हैं।
- टाइपस्क्रिप्ट libraries neverthrow, fp-ts, और Effect रेलवे-शैली result types और combinators देती हैं।
- हैस्केल का `Either` monad और Scala का for-comprehensions के साथ `Either` monadic नामों के तहत वही विचार हैं।

## संबंधित पैटर्न

- [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/): वह दो-पटरी डेटा type जिसे ROP संयोजित करता है; ROP संयोजन शैली है, Result मान है।
- [मोनाड](../मोनाड/): `andThen` monadic bind है; ROP `Either` monad की एक अनुकूल, domain-प्रथम व्याख्या है।
- [ऑप्शन टाइप](../ऑप्शन-टाइप/): बिना व्याख्या के अनुपस्थिति के लिए एक एक-पटरी-एक-अंतराल वाला चचेरा भाई।
- [फ़ंक्शन कंपोज़िशन](../फ़ंक्शन-कंपोज़िशन/): ROP संयोजन है, उन फ़ंक्शनों के लिए अनुकूलित जिनके आउटपुट के दो आकार हैं।
- [एप्लिकेटिव फ़ंक्टर](../एप्लिकेटिव-फ़ंक्टर/): विकल्प जब आपको पहली पर रुकने के बजाय सभी त्रुटियाँ संचित करनी हों।
- [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/): वह सिद्धांत जिसे short-circuiting पटरी लागू करती है।
- [पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/): हर चरण एक अधिक परिष्कृत type लौटाता है, जो स्वाभाविक रूप से एक रेलवे में फ़िट होता है।
- [फ़ंक्शनल कोर, इम्पेरेटिव शेल](../फ़ंक्शनल-कोर-इम्पेरेटिव-शेल/): अंतिम परिणाम खोलने वाला किनारा handler खोल में आता है।

## संदर्भ और आगे पढ़ने के लिए

- Scott Wlaschin, “Railway Oriented Programming”, fsharpforfunandprofit.com, 2014। मूल व्याख्यान, slides, और लेख। <https://fsharpforfunandprofit.com/rop/>
- Scott Wlaschin, “Against Railway-Oriented Programming”, fsharpforfunandprofit.com, 2019। तकनीक का उपयोग कब न करें। <https://fsharpforfunandprofit.com/posts/against-railway-oriented-programming/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018। <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Eugenio Moggi, “Notions of computation and monads”, *Information and Computation* 93(1), 1991। विफलता जैसे प्रभावों के साथ गणनाओं को संयोजित करने के पीछे का सिद्धांत।
- Philip Wadler, “Monads for functional programming”, *Advanced Functional Programming*, Lecture Notes in Computer Science 925, Springer, 1995 में।
- Rust दस्तावेज़ीकरण, “Module std::result”। <https://doc.rust-lang.org/std/result/>
- neverthrow, JavaScript और TypeScript के लिए type-safe त्रुटियाँ। <https://github.com/supermacro/neverthrow>
- fp-ts दस्तावेज़ीकरण। <https://gcanti.github.io/fp-ts/>
- Wikipedia, “Result type”। <https://en.wikipedia.org/wiki/Result_type>
