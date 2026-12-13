---
title: ब्रांडेड टाइप
slug: ब्रांडेड-टाइप
category: functional
kind: pattern
summary: एक आदिम या संरचनात्मक type पर केवल compile-समय का एक tag जोड़ें ताकि एक प्रतिनिधित्व साझा करने वाले मान, जैसे दो प्रकार की string ID, आपस में न मिलाए जा सकें।
aliases:
  - ब्रांडेड टाइप
  - अपारदर्शी टाइप
  - टैग्ड टाइप
  - नाममात्र टाइप अनुकरण
  - Branded Type
  - Opaque Type
  - Tagged Type
  - Nominal Type Emulation
tags:
  - type-safety
  - typescript
  - domain-modeling
  - nominal-typing
related:
  - स्मार्ट-कंस्ट्रक्टर
  - पार्स-करें-वैलिडेट-नहीं
  - वैल्यू-ऑब्जेक्ट
  - प्रिमिटिव-ऑब्सेशन
  - अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें
  - स्ट्रिंगली-टाइप्ड
  - टाइपस्टेट
  - बीजगणितीय-डेटा-टाइप
---
# ब्रांडेड टाइप

## सारांश

एक branded type एक साधारण type है, आमतौर पर एक `string` या `number`, जो एक phantom tag के साथ प्रतिच्छेदित है जो केवल type checker के लिए मौजूद है। `CustomerId` और `OrderId` दोनों run time पर strings हैं, लेकिन compiler एक को वहाँ स्वीकार करने से इनकार करता है जहाँ दूसरे की अपेक्षा है। आप शून्य runtime लागत पर अलग types की सुरक्षा पाते हैं, और आप brand को एक [स्मार्ट कंस्ट्रक्टर](../स्मार्ट-कंस्ट्रक्टर/) के साथ जोड़ते हैं ताकि एक branded मान पाने का एकमात्र तरीक़ा एक जाँच के ज़रिए हो।

## अन्य नाम

अपारदर्शी टाइप (opaque type), टैग्ड टाइप (tagged type), और नाममात्र टाइप अनुकरण (nominal type emulation)। Haskell, Rust, और Scala programmers उसी विचार को एक newtype के रूप में जानते हैं; Flow इसे एक opaque type alias कहता है; Kotlin value classes देता है।

## उद्देश्य

उन मानों को जो एक प्रतिनिधित्व साझा करते हैं लेकिन अर्थ में भिन्न हैं उनके अपने types दें, ताकि compiler उनके बीच मिश्रण पकड़े, run time पर wrapper objects के लिए भुगतान किए बिना।

## समस्या

एक refund सर्विस पर विचार करें। इसका मूल फ़ंक्शन उचित दिखता है:

```typescript
function issueRefund(customerId: string, orderId: string, amount: number): Promise<void> {
  // ...
}
```

तीन महीने बाद, कोई `issueRefund(order.id, order.customerId, order.totalCents)` लिखता है। arguments अदल-बदल गए हैं। दोनों IDs UUID strings हैं, इसलिए डेटाबेस lookup बस कुछ नहीं पाता, कोड एक “ग्राहक नहीं मिला” पथ लेता है, और ग्राहक को एक email मिलता है कि उसका refund विफल हुआ। एक सप्ताह तक किसी को पता नहीं चलता। codebase के दूसरे कोने में, `amount` को dollars (`49.99`) में एक ऐसे फ़ंक्शन को पास किया जाता है जो cents की अपेक्षा करता है, और एक ग्राहक को $49.99 के बजाय 50 cents वापस मिलते हैं।

type checker किसी भी मामले में मददगार नहीं था। TypeScript में एक [structural type system](https://en.wikipedia.org/wiki/Structural_type_system) है: दो types तब संगत हैं जब उनके आकार मेल खाते हैं, और हर `string` का आकार हर दूसरी `string` जैसा है। `type OrderId = string` जैसा एक type alias केवल एक उपनाम है। यह इरादे को दस्तावेज़ित करता है लेकिन लागू नहीं करता, क्योंकि `OrderId` और `CustomerId` एक ही type रहते हैं। यह अपने सबसे ख़तरनाक रूप में [प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/) है: अर्थ पैरामीटर नामों में रहता है, और पैरामीटर नाम एक अदला-बदला argument से नहीं बचते।

इस bug का प्रसिद्ध महँगा version [Mars Climate Orbiter](https://en.wikipedia.org/wiki/Mars_Climate_Orbiter) है, जो 1999 में खो गया क्योंकि सॉफ़्टवेयर के एक टुकड़े ने pound-force seconds में मान उत्पन्न किए और दूसरे ने उन्हें newton-seconds के रूप में उपभोग किया। दोनों संख्याएँ थीं।

## संदर्भ और प्रभावी कारक

- **प्रतिनिधित्व और अर्थ भिन्न हैं।** एक ऑर्डर ID, एक ग्राहक ID, और एक email पता सभी strings हैं, लेकिन आप हर एक के साथ बहुत अलग चीज़ें कर सकते हैं।
- **wrapper objects की कुछ लागत है।** हर ID को एक class में लपेटना objects आवंटित करता है, JSON serialization को जटिल बनाता है, `===` तुलनाएँ तोड़ता है, और map keys को अटपटा बनाता है।
- **भाषा संरचनात्मक है।** TypeScript में कोई अंतर्निहित `newtype` keyword नहीं, इसलिए अलग types का अनुकरण करना होगा।
- **validation एक बार होना चाहिए।** अगर एक मान पहले ही जाँचा जा चुका है (एक सुगठित email, एक ग़ैर-ऋणात्मक राशि), तो आप चाहते हैं कि type वह याद रखे ताकि downstream कोड फिर से न जाँचे।
- **अंतर-संचालनीयता मायने रखती है।** branded मानों को अभी भी उन libraries और APIs में बहना होगा जो सादी strings और संख्याओं की अपेक्षा करते हैं।
- **casts एक बचाव का रास्ता हैं।** केवल type checker द्वारा लागू कुछ भी `as` से बायपास किया जा सकता है, इसलिए अनुशासन का पालन करना आसान और audit करना आसान होना चाहिए।

## समाधान

आधार type को एक ऐसे object type के साथ प्रतिच्छेदित करें जो एक अद्वितीय, phantom property ले जाता है। कोई कभी run time पर उस property को नहीं पढ़ता या लिखता; यह केवल इसलिए मौजूद है ताकि compiler types को अलग बता सके। क्योंकि एक सादी `string` में property नहीं है, वह branded type को असाइन करने योग्य नहीं है। क्योंकि branded type नीचे अभी भी एक `string` है, यह `string` को असाइन करने योग्य रहता है और हर string फ़ंक्शन के साथ काम करता है।

फिर निर्माण को स्पष्ट बनाएँ। प्रति brand एक फ़ंक्शन दें जो अपने इनपुट को जाँचता है और branded type लौटाता है, और उस फ़ंक्शन को एकमात्र वैध जगह मानें जहाँ एक type assertion (`as`) की अनुमति है। जो कोड एक `CustomerId` प्राप्त करता है वह भरोसा कर सकता है कि वह जाँच से गुज़रा।

प्रतिभागी हैं:

- **Brand उपयोगिता**: एक generic सहायक type, उदाहरण के लिए `Brand<T, Name>`, जो `T` को phantom tag के साथ प्रतिच्छेदित करता है।
- **Branded types**: domain types, जैसे `CustomerId`, `OrderId`, `Cents`, या `EmailAddress`।
- **Constructors**: फ़ंक्शन जो कच्चे इनपुट को मान्य करते हैं और एक branded मान लौटाते हैं। जब वे विफल हो सकते हैं तो वे [स्मार्ट कंस्ट्रक्टर](../स्मार्ट-कंस्ट्रक्टर/) हैं।
- **उपभोक्ता**: फ़ंक्शन जिनके signatures branded types की माँग करते हैं और इसलिए अजाँचे या बेमेल मानों के साथ कॉल नहीं किए जा सकते।

tag key के लिए एक `unique symbol` उपयोग करना property को दुर्घटनावश लिखना असंभव रखता है, और tag को नामों के एक समूह के रूप में मॉडल करना एक मान को कई brands ले जाने देता है (एक `EmailAddress` जो `Verified` भी है)।

## संरचना

```mermaid
flowchart LR
    Raw["raw string from HTTP, DB, or CLI"] --> Ctor["parseCustomerId()"]
    Ctor -->|"valid: cast once"| Branded["CustomerId (string & brand)"]
    Ctor -->|invalid| Err["error or Result.failure"]
    Branded --> Consumer["issueRefund(customerId: CustomerId, ...)"]
    Branded -.->|"widens freely"| Str["string APIs: logging, SQL params, JSON"]
    Raw -. "rejected by compiler" .-> Consumer
```

कच्चा डेटा किनारे पर सादी strings और संख्याओं के रूप में प्रवेश करता है। constructor द्वार है: यह इनपुट जाँचता है और, केवल सफलता पर, branded type assert करता है। उपभोक्ता branded पैरामीटर घोषित करते हैं, इसलिए compiler कच्चे या अलग branded मान पास करने के किसी भी प्रयास को अस्वीकार करता है। branded मान बिना औपचारिकता के अपने आधार type तक चौड़े होते हैं, जो उन्हें logging, डेटाबेस drivers, और serializers के साथ संगत रखता है।

## उदाहरण

brand उपयोगिता और domain types:

```typescript
declare const brand: unique symbol;

// The tag is a set of names, so brands can be stacked.
export type Brand<T, Name extends string> = T & { readonly [brand]: { readonly [K in Name]: true } };

export type CustomerId = Brand<string, "CustomerId">;
export type OrderId = Brand<string, "OrderId">;
export type Cents = Brand<number, "Cents">;
export type EmailAddress = Brand<string, "EmailAddress">;
export type VerifiedEmail = Brand<EmailAddress, "Verified">;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseCustomerId(raw: string): CustomerId {
  if (!UUID.test(raw)) throw new TypeError(`Invalid customer id: ${raw}`);
  return raw.toLowerCase() as CustomerId;
}

export function parseOrderId(raw: string): OrderId {
  if (!UUID.test(raw)) throw new TypeError(`Invalid order id: ${raw}`);
  return raw.toLowerCase() as OrderId;
}

export function toCents(amount: number): Cents {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new RangeError(`Amount must be a non-negative whole number of cents, got ${amount}`);
  }
  return amount as Cents;
}

export const dollarsToCents = (dollars: number): Cents => toCents(Math.round(dollars * 100));

export const addCents = (a: Cents, b: Cents): Cents => (a + b) as Cents;

export function parseEmail(raw: string): EmailAddress {
  const trimmed = raw.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) throw new TypeError(`Invalid email: ${raw}`);
  return trimmed as EmailAddress;
}

// Only the verification flow can produce this brand.
export function markVerified(email: EmailAddress, tokenMatched: boolean): VerifiedEmail | undefined {
  return tokenMatched ? (email as VerifiedEmail) : undefined;
}
```

refund सर्विस अब बताती है कि उसे क्या चाहिए, और compiler कॉलरों को उस पर बाँधे रखता है:

```typescript
interface Order {
  id: OrderId;
  customerId: CustomerId;
  totalCents: Cents;
  refundedCents: Cents;
}

declare function loadOrder(id: OrderId): Promise<Order>;
declare function sendReceipt(to: VerifiedEmail, body: string): Promise<void>;

export async function issueRefund(customerId: CustomerId, orderId: OrderId, amount: Cents): Promise<Cents> {
  const order = await loadOrder(orderId);
  if (order.customerId !== customerId) throw new Error("Order does not belong to customer");
  const refunded = addCents(order.refundedCents, amount);
  if (refunded > order.totalCents) throw new RangeError("Refund exceeds order total");
  return refunded;
}

// At the HTTP edge, raw input is parsed exactly once.
export async function handleRefundRequest(body: { customerId: string; orderId: string; amount: number }) {
  const customerId = parseCustomerId(body.customerId);
  const orderId = parseOrderId(body.orderId);
  const amount = dollarsToCents(body.amount);

  await issueRefund(customerId, orderId, amount); // compiles

  // @ts-expect-error: OrderId is not assignable to CustomerId
  await issueRefund(orderId, customerId, amount);

  // @ts-expect-error: a raw number is not Cents
  await issueRefund(customerId, orderId, 49.99);

  console.log(`refund for order ${orderId}`); // branded values widen to string freely
}

const email = parseEmail("Ada@Example.com");
// @ts-expect-error: an unverified address cannot receive receipts
await sendReceipt(email, "Your refund is on its way");
```

ध्यान दें कि क्या नहीं बदला: `orderId` run time पर अभी भी एक string है, इसलिए यह template literals में, एक `Map` key के रूप में, SQL पैरामीटर में, और `JSON.stringify` आउटपुट में काम करता है। पैटर्न की लागत पूरी तरह type checker में है।

## कब उपयोग करें

- कई पहचानकर्ता एक प्रतिनिधित्व साझा करते हैं (UUIDs, संख्यात्मक डेटाबेस keys, slugs) और ग़लत वाला पास करना एक मौन, डेटा-दूषित करने वाला bug होगा।
- मात्राओं की इकाइयाँ या पैमाने हैं जो नहीं मिलने चाहिए: cents बनाम dollars, milliseconds बनाम seconds, meters बनाम feet।
- एक मान मान्य या सामान्यीकृत किया गया है (एक trimmed, lowercased email; एक साफ़ किया HTML खंड; एक निरपेक्ष file पथ) और आप चाहते हैं कि downstream कोड फिर से जाँचे बिना उस पर भरोसा करे।
- आपको TypeScript या एक दूसरी संरचनात्मक रूप से typed भाषा में अलग types चाहिए, और wrapper classes serialization, समानता, या प्रदर्शन के रास्ते में आएँगी।
- आप Zod या Effect Schema जैसी एक schema library पर बना रहे हैं, जो parsing से सीधे branded types उत्पन्न कर सकती है।

## कब उपयोग न करें

- मान को व्यवहार और कई fields चाहिए (एक मुद्रा के साथ एक धन राशि, एक तारीख़ श्रेणी)। एक [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) class या record उपयोग करें; एक आदिम पर एक brand methods नहीं ले जा सकता।
- आपकी भाषा में पहले से वास्तविक नाममात्र types या newtypes हैं (Haskell, Rust, Kotlin, F#)। एक अनुकरण के बजाय मूल सुविधा उपयोग करें।
- भेद लागू करने लायक़ नहीं है। एक छोटी script में हर string को brand करना वास्तविक bugs पकड़े बिना घर्षण और casts जोड़ता है।
- आप निर्माण को नियंत्रित नहीं कर सकते। अगर मान दर्जनों अजाँचे `as` casts के ज़रिए आते हैं, तो brand झूठा आत्मविश्वास देता है; पहले सीमा ठीक करें।
- आपको run time पर भेद चाहिए, उदाहरण के लिए एक log processor में ID के प्रकार पर dispatch करने के लिए। brands compilation के बाद ग़ायब हो जाते हैं; इसके बजाय एक tagged [बीजगणितीय डेटा टाइप](../बीजगणितीय-डेटा-टाइप/) या एक prefixed string format उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| compile समय पर अदला-बदली arguments और इकाई मिश्रण पकड़ता है | केवल `as` के आसपास के अनुशासन जितना मज़बूत; एक भटका cast एक brand जाली बनाता है |
| शून्य runtime लागत: मान आदिम रहते हैं | brands run time पर ग़ायब हो जाते हैं, इसलिए deserialized डेटा को फिर से parse करना होगा |
| मान string और संख्या APIs के साथ संगत रहते हैं | branded types के लिए त्रुटि संदेश लंबे और नए लोगों के लिए भ्रामक हो सकते हैं |
| type में validation दर्ज करता है, इसलिए जाँचें दोहराई नहीं जातीं | अंकगणित और string ऑपरेशन आधार type लौटाते हैं, फिर से branding की ज़रूरत |
| signatures स्व-दस्तावेज़ी बनते हैं | टीम के सीखने के लिए एक और अवधारणा, कई प्रतिस्पर्धी encodings के साथ |

केंद्रीय तनाव सुरक्षा और घर्षण के बीच है। हर brand एक सीमा बनाता है जिसे कच्चे डेटा को एक constructor के ज़रिए पार करना होगा, जो ठीक बात है। इसका यह भी मतलब है कि हर किनारे पर अधिक औपचारिकता: HTTP handlers, डेटाबेस mappers, टेस्ट fixtures। उन types को brand करें जहाँ एक मिश्रण वास्तविक पैसे या डेटा की लागत लेगा (पहचानकर्ता, धन, इकाइयाँ, सुरक्षा-संवेदनशील strings), और आकस्मिक strings को छोड़ दें। casts को प्रति brand एक module में रखें ताकि `as CustomerId` के लिए एक कोड खोज मुट्ठी भर पंक्तियाँ लौटाए जिन्हें आप audit कर सकें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक encoding चुनें और उस पर टिके रहें।** सामान्य variants में `string & { __brand: "X" }`, `string & { readonly [brand]: "X" }`, और ऊपर उपयोग किया गया ढेर-योग्य समूह रूप शामिल हैं। `unique symbol` key वास्तविक properties के साथ टकराव से बचती है और किसी को ऐसा object literal लिखने से रोकती है जो brand को संतुष्ट करे। ध्यान दें कि एक अकेली literal-typed key उपयोग करने वाले दो brands एक असंभव type में प्रतिच्छेदित होंगे, यही कारण है कि उदाहरण नामों का एक समूह उपयोग करता है।
- **सीमा पर brand करें, अंदर नहीं।** HTTP handlers, queue उपभोक्ताओं, और repository mappers में कच्चा इनपुट parse करें। domain के अंदर, फ़ंक्शनों को branded types स्वीकार करने चाहिए और कभी cast नहीं करना चाहिए।
- **ऑपरेशनों के बाद फिर से brand करें।** दो `Cents` मानों पर `a + b` एक `number` देता है। `addCents` जैसे छोटे सहायक दें ताकि अंकगणित branded दुनिया में रहे।
- **serialization का ध्यान रखें।** `JSON.parse` सादी strings वापस देता है। schema libraries यहाँ मदद करती हैं: Zod का `.brand()` और Effect का `Brand` module एक चरण में मान्य और brand करते हैं।
- **टेस्ट fixtures।** टेस्ट files में `as CustomerId` छिड़कने के बजाय, ऐसे टेस्ट सहायक (`aCustomerId()`) दें जो वास्तविक constructor से गुज़रते हैं।
- **बचाव के रास्ते को lint करें।** एक lint नियम या code review checklist जो constructor modules के बाहर `as <BrandedType>` को चिह्नित करती है गारंटी को ईमानदार रखती है।

## ज्ञात उपयोग

- ज़ॉड schemas पर `.brand<"Name">()` देता है, ताकि एक सफल parse एक branded type लौटाए।
- इफ़ेक्ट (TypeScript library) में नाममात्र और परिष्कृत brands के साथ एक `Brand` module शामिल है, जो उसकी “Branded Types” गाइड में दस्तावेज़ित है।
- आईओ-टीएस branded codecs का समर्थन करता है जो एक runtime जाँच को एक branded स्थैतिक type के साथ जोड़ते हैं।
- हैस्केल की `newtype` घोषणा, Rust का tuple-struct newtype मुहावरा, Kotlin की value classes, और F# single-case unions वही गारंटी मूल रूप से देते हैं, आमतौर पर बिना runtime लागत के।
- फ़्लो के opaque type aliases परिभाषित करने वाले module के बाहर अंतर्निहित type छिपाते हैं, उसी विचार का एक भाषा-स्तरीय version।

## संबंधित पैटर्न

- [स्मार्ट कंस्ट्रक्टर](../स्मार्ट-कंस्ट्रक्टर/): वह द्वार जो branded मान बनाता है; brand type को अलग बनाता है, smart constructor उसे भरोसेमंद बनाता है।
- [पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/): मान्य डेटा को brand करने के पीछे का सिद्धांत, एक जाँच को एक ऐसे type में बदलना जिस पर downstream कोड भरोसा कर सके।
- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): भारी विकल्प जब अवधारणा को व्यवहार, कई fields, या प्रकार की runtime पहचान चाहिए।
- [प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/): वह गंध जिसे branded types सस्ते में हटाते हैं।
- [स्ट्रिंगली टाइप्ड](../स्ट्रिंगली-टाइप्ड/): एक निकट चचेरी गंध; brands उन strings को अर्थ देते हैं जिन्हें strings रहना होगा।
- [अमान्य स्टेट को अभिव्यक्त न होने दें](../अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें/): brands इस सिद्धांत के सबसे हल्के उपकरणों में से एक हैं।
- [टाइपस्टेट](../टाइपस्टेट/): एक object की स्थिति ट्रैक करने के लिए समान तरीक़े से phantom tags उपयोग करता है, जैसे सत्यापित बनाम असत्यापित।
- [बीजगणितीय डेटा टाइप](../बीजगणितीय-डेटा-टाइप/): सही विकल्प जब भेद को run time तक बचना होगा।

## संदर्भ और आगे पढ़ने के लिए

- Wikipedia, “Newtype”। <https://en.wikipedia.org/wiki/Newtype>
- Wikipedia, “Nominal type system”। <https://en.wikipedia.org/wiki/Nominal_type_system>
- TypeScript Handbook, “Type Compatibility”। संरचनात्मक typing समझाता है जो brands को ज़रूरी बनाती है। <https://www.typescriptlang.org/docs/handbook/type-compatibility.html>
- HaskellWiki, “Newtype”। <https://wiki.haskell.org/Newtype>
- Alexis King, “Parse, don't validate”, 2019। <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018। सरल types और बाधित मानों पर अध्याय। <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Zod दस्तावेज़ीकरण, “Defining schemas”, branded types पर खंड। <https://zod.dev/api>
- Effect दस्तावेज़ीकरण, “Branded Types”। <https://effect.website/docs/code-style/branded-types/>
