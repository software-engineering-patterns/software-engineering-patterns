---
title: पार्स करें, वैलिडेट नहीं
slug: पार्स-करें-वैलिडेट-नहीं
category: functional
kind: pattern
summary: अविश्वसनीय इनपुट को सीमा पर एक बार एक अधिक सटीक type में बदलकर जाँचें, ताकि program का शेष फिर से जाँचने के बजाय यह प्रमाण पाए कि जाँचें सफल हुईं।
aliases:
  - पार्स करें मान्य नहीं
  - सीमा पर पार्स करें
  - Parse Don't Validate
  - Parse at the Boundary
tags:
  - type-driven-design
  - input-handling
  - correctness
  - security
related:
  - अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें
  - स्मार्ट-कंस्ट्रक्टर
  - ब्रांडेड-टाइप
  - इनपुट-वैलिडेशन
  - रिज़ल्ट-टाइप
  - पार्सर-कॉम्बिनेटर
  - एंटी-करप्शन-लेयर
  - फ़ेल-फ़ास्ट
---
# पार्स करें, वैलिडेट नहीं

## सारांश

एक validator इनपुट देखता है और हाँ या ना में उत्तर देता है, फिर *वही ढीले-typed मान* को आगे सौंपता है। एक parser इनपुट देखता है और या तो विफल होता है या एक *नया, अधिक सटीक मान* लौटाता है जिसका type दर्ज करता है कि क्या जाँचा गया। Parse, Don't Validate कहता है: हर सीमा पर जहाँ अविश्वसनीय डेटा आपके program में प्रवेश करता है, validators नहीं, parsers लिखें, ताकि downstream कोड इस आशा के बजाय types पर भरोसा कर सके कि किसी ने, कहीं, जाँचा।

## अन्य नाम

सीमा पर पार्स करें (parse at the boundary)। वाक्यांश “Parse, don't validate” एलेक्सिस किंग के 2019 के निबंध का शीर्षक है जिसने पैटर्न का नाम रखा।

## उद्देश्य

अजाँचे डेटा के उस कोड तक पहुँचने को असंभव बनाएँ जो मानता है कि वह जाँचा गया था, जाँच चरण से type system में ऐसा प्रमाण लौटवाकर जिसकी बाद का कोड इनपुट के रूप में आवश्यकता करता है।

## समस्या

एक ऑर्डर API एक mobile app से JSON प्राप्त करता है। handler एक validation फ़ंक्शन से शुरू होता है:

```typescript
function validateOrderRequest(body: any): void {
  if (!Array.isArray(body.items) || body.items.length === 0) throw new Error("items required");
  for (const item of body.items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1) throw new Error("bad quantity");
  }
  if (typeof body.email !== "string" || !body.email.includes("@")) throw new Error("bad email");
}
```

`validateOrderRequest(body)` के लौटने के बाद, `body` अभी भी `any` है। मूल्य निर्धारण फ़ंक्शन `body.items[0].sku` करता है, जिसे compiler ख़ुशी से स्वीकार करता है भले ही किसी ने `sku` नहीं जाँचा। एक दूसरा endpoint मूल्य निर्धारण फ़ंक्शन का पुनः उपयोग करता है और validator कॉल करना भूल जाता है। एक refactor validation को एक ऐसे कॉल के बाद ले जाता है जिसने पहले ही `body.email` उपयोग किया। छह महीने बाद, एक पथ पर `items` रिक्त हो सकता है, दूसरे पर `0` की एक मात्रा घुस जाती है, और कोई मूल्य निर्धारण कोड में गहरे एक रक्षात्मक `if (items.length === 0) return 0` जोड़ता है, जो चुपचाप एक ऑर्डर का मूल्य शून्य निर्धारित करता है।

प्रसंस्करण कोड में जाँचों का यह बिखराव वह है जिसे language-theoretic security (LangSec) समुदाय “shotgun parsing” कहता है। हर जाँच कहीं है, इसलिए कोई जाँच ऐसी जगह नहीं जिस पर आप भरोसा कर सकें।

## संदर्भ और प्रभावी कारक

- **इनपुट अविश्वसनीय है।** नेटवर्क, एक file, एक queue, या एक environment variable से कुछ भी विकृत या शत्रुतापूर्ण हो सकता है।
- **domain कोड गारंटियाँ चाहता है।** मूल्य निर्धारण तर्क को फिर से जाँचे बिना धनात्मक मात्राओं की एक ग़ैर-रिक्त सूची मानने में सक्षम होना चाहिए।
- **जाँचें उपयोगों से भटकती हैं।** जब validation और उपयोग अलग हैं, तो एक नया field या एक नया पथ जोड़ना बिना किसी त्रुटि के कड़ी तोड़ता है।
- **जल्दी विफल हों, एक बार विफल हों।** किसी भी दुष्प्रभाव से पहले ख़राब इनपुट अस्वीकार करना आधे-संसाधित requests से बचाता है।
- **त्रुटि रिपोर्टिंग मायने रखती है।** clients एक payload की सभी समस्याओं के, पथों के साथ, हक़दार हैं, केवल पहले exception के नहीं।
- **TypeScript types run time पर ग़ायब हो जाते हैं।** `JSON.parse` आउटपुट पर एक type annotation एक वादा है, जाँच नहीं।

## समाधान

हर सीमा type के लिए एक फ़ंक्शन लिखें जो `unknown` लेता है और या तो एक सटीक domain type या एक संरचित त्रुटि लौटाता है, आमतौर पर एक [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/) के रूप में। सटीक type को जाँचे गए गुणों को अपने आकार का हिस्सा बनाना चाहिए:

- एक ग़ैर-रिक्त सूची `readonly [T, ...T[]]` बनती है, `T[]` नहीं।
- एक धनात्मक पूर्णांक मात्रा एक [ब्रांडेड टाइप](../ब्रांडेड-टाइप/) `Quantity` बनती है जिसे केवल parser बना सकता है।
- एक email `Email` बनता है, `string` नहीं।
- परस्पर अपवर्जी विकल्प एक union बनते हैं, [अमान्य स्टेट को अभिव्यक्त न होने दें](../अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें/) का अनुसरण करते हुए।

parser को एक बार, किनारे पर कॉल करें: HTTP handler, संदेश उपभोक्ता, कॉन्फ़िगरेशन loader। अंदर सब कुछ केवल parsed types स्वीकार करता है। अगर एक फ़ंक्शन को एक ग़ैर-रिक्त सूची चाहिए, तो उसका पैरामीटर type ऐसा कहता है, और उसे पाने का एकमात्र तरीक़ा एक parser या एक [स्मार्ट कंस्ट्रक्टर](../स्मार्ट-कंस्ट्रक्टर/) के ज़रिए है।

प्रतिभागी हैं:

- **कच्चा इनपुट**: बाहर से `unknown` डेटा।
- **Parsers**: कच्चे इनपुट से `Result<DomainType, ParseError[]>` तक पूर्ण फ़ंक्शन, fields और आदिम मानों के लिए छोटे parsers से संयोजित, अक्सर [पार्सर कॉम्बिनेटर](../पार्सर-कॉम्बिनेटर/) या एक schema library के साथ।
- **Domain types**: सटीक types जिनका निर्माण parsers तक सीमित है।
- **Domain कोड**: फ़ंक्शन जो domain types लेते हैं और उन्हें कभी फिर से नहीं जाँचते।

सादे [इनपुट वैलिडेशन](../इनपुट-वैलिडेशन/) से अंतर आउटपुट है। इनपुट सत्यापन, एक सुरक्षा नियंत्रण, तय करता है कि डेटा स्वीकार करना है या नहीं। parsing भी तय करती है, फिर *type बदलती है* ताकि निर्णय याद रहे। दोनों साथ काम करते हैं: parser वह जगह है जहाँ आपके validation नियम चलते हैं।

## संरचना

```mermaid
flowchart LR
    RAW[unknown JSON] --> P{parsePlaceOrder}
    P -->|ok| CMD[PlaceOrder: NonEmpty of OrderLine, Email]
    P -->|error| ERR[400 with list of problems]
    CMD --> PRICE[priceOrder]
    CMD --> RESERVE[reserveStock]
    PRICE --> OUT[Order]
    RESERVE --> OUT
```

एक द्वार है। डेटा या तो parser से गुज़रता है और एक सटीक type के साथ निकलता है, या हर समस्या सूचीबद्ध करके अस्वीकार किया जाता है। `priceOrder` और `reserveStock` को कच्चे इनपुट के साथ कॉल नहीं किया जा सकता, क्योंकि उनके पैरामीटर types parsed रूप की माँग करते हैं।

## उदाहरण

एक छोटा हाथ से लिखा parser toolkit उदाहरण को आत्मनिर्भर रखता है। एक वास्तविक project में, एक schema library इसका अधिकांश उत्पन्न करेगी।

```typescript
type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

interface ParseError { path: string; message: string }

type NonEmpty<T> = readonly [T, ...T[]];
type Sku = string & { readonly __brand: "Sku" };
type Quantity = number & { readonly __brand: "Quantity" };
type Email = string & { readonly __brand: "Email" };

interface OrderLine { readonly sku: Sku; readonly quantity: Quantity }
interface PlaceOrder {
  readonly customerEmail: Email;
  readonly lines: NonEmpty<OrderLine>;
  readonly delivery: { readonly kind: "pickup"; readonly storeId: string } | { readonly kind: "ship"; readonly postalCode: string };
}

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

function parseSku(x: unknown, path: string): Result<Sku, ParseError[]> {
  return typeof x === "string" && /^[A-Z0-9-]{3,32}$/.test(x)
    ? ok(x as Sku)
    : err([{ path, message: "expected an uppercase SKU of 3 to 32 characters" }]);
}

function parseQuantity(x: unknown, path: string): Result<Quantity, ParseError[]> {
  return typeof x === "number" && Number.isInteger(x) && x >= 1 && x <= 999
    ? ok(x as Quantity)
    : err([{ path, message: "expected an integer from 1 to 999" }]);
}

function parseEmail(x: unknown, path: string): Result<Email, ParseError[]> {
  return typeof x === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)
    ? ok(x.toLowerCase() as Email)
    : err([{ path, message: "expected an email address" }]);
}

function parseLine(x: unknown, path: string): Result<OrderLine, ParseError[]> {
  if (!isRecord(x)) return err([{ path, message: "expected an object" }]);
  const sku = parseSku(x.sku, `${path}.sku`);
  const quantity = parseQuantity(x.quantity, `${path}.quantity`);
  if (sku.ok && quantity.ok) return ok({ sku: sku.value, quantity: quantity.value });
  return err([...(sku.ok ? [] : sku.error), ...(quantity.ok ? [] : quantity.error)]);
}

function parseLines(x: unknown, path: string): Result<NonEmpty<OrderLine>, ParseError[]> {
  if (!Array.isArray(x)) return err([{ path, message: "expected an array" }]);
  const results = x.map((item, i) => parseLine(item, `${path}[${i}]`));
  const errors = results.flatMap((r) => (r.ok ? [] : r.error));
  if (errors.length > 0) return err(errors);
  const [first, ...rest] = results.flatMap((r) => (r.ok ? [r.value] : []));
  return first === undefined ? err([{ path, message: "expected at least one line" }]) : ok([first, ...rest]);
}

function parseDelivery(x: unknown, path: string): Result<PlaceOrder["delivery"], ParseError[]> {
  if (isRecord(x) && x.kind === "pickup" && typeof x.storeId === "string") return ok({ kind: "pickup", storeId: x.storeId });
  if (isRecord(x) && x.kind === "ship" && typeof x.postalCode === "string" && x.postalCode.trim() !== "") {
    return ok({ kind: "ship", postalCode: x.postalCode.trim() });
  }
  return err([{ path, message: 'expected { kind: "pickup", storeId } or { kind: "ship", postalCode }' }]);
}

export function parsePlaceOrder(body: unknown): Result<PlaceOrder, ParseError[]> {
  if (!isRecord(body)) return err([{ path: "$", message: "expected a JSON object" }]);
  const email = parseEmail(body.customerEmail, "$.customerEmail");
  const lines = parseLines(body.lines, "$.lines");
  const delivery = parseDelivery(body.delivery, "$.delivery");
  if (email.ok && lines.ok && delivery.ok) {
    return ok({ customerEmail: email.value, lines: lines.value, delivery: delivery.value });
  }
  return err([email, lines, delivery].flatMap((r) => (r.ok ? [] : r.error)));
}
```

domain कोड parsed types लेता है और उन पर भरोसा करता है। देखें कि `priceOrder` को अब क्या नहीं करना पड़ता: कोई रिक्त जाँच नहीं, कोई मात्रा जाँच नहीं, कोई `any` नहीं।

```typescript
declare function unitPriceCents(sku: Sku): number;

function priceOrder(order: PlaceOrder): number {
  const subtotal = order.lines.reduce((sum, line) => sum + unitPriceCents(line.sku) * line.quantity, 0);
  const shipping = order.delivery.kind === "ship" ? 599 : 0;
  return subtotal + shipping;
}

function largestLine(lines: NonEmpty<OrderLine>): OrderLine {
  // No "if empty" branch needed: the type guarantees lines[0] exists.
  return lines.reduce((best, line) => (line.quantity > best.quantity ? line : best), lines[0]);
}

// The HTTP handler is the only place raw input appears.
async function handlePlaceOrder(request: Request): Promise<Response> {
  const parsed = parsePlaceOrder(await request.json().catch(() => null));
  if (!parsed.ok) {
    return Response.json({ errors: parsed.error }, { status: 400 });
  }
  const order = parsed.value;
  return Response.json({ totalCents: priceOrder(order), biggestItem: largestLine(order.lines).sku });
}
```

एक रिक्त `lines` array और शून्य की मात्रा वाले request को एक अकेली 400 प्रतिक्रिया मिलती है जो दोनों समस्याओं को उनके पथों के साथ सूचीबद्ध करती है। एक request जो सफल होता है उसे ऐसे कोड को सौंपा जाता है जिसके types साबित करते हैं कि वह सुगठित है।

## कब उपयोग करें

- डेटा एक विश्वास सीमा पार करता है: HTTP bodies, query strings, संदेश payloads, files, environment variables, दूसरे सिस्टमों द्वारा लिखी डेटाबेस पंक्तियाँ।
- कई downstream फ़ंक्शन अन्यथा उन्हीं शर्तों को फिर से जाँचेंगे, या बदतर, मानेंगे कि किसी और ने किया।
- आपके पास ऐसे invariants हैं जिन्हें types ले जा सकते हैं: ग़ैर-रिक्तता, श्रेणियाँ, formats, परस्पर अपवर्जी विकल्प।
- कॉन्फ़िगरेशन loading: startup पर `process.env` को एक typed config object में parse करें और कुछ भी ग़ायब होने पर जल्दी विफल हों, पूरे कोड में तदर्थ strings पढ़ने के बजाय।
- आप ऐसी त्रुटि प्रतिक्रियाएँ चाहते हैं जो सभी समस्याओं को उनके स्थानों के साथ सूचीबद्ध करें।

## कब उपयोग न करें

- जाँच परिवर्तनशील बाहरी स्थिति पर निर्भर करती है जो parsing के बाद बदल सकती है, जैसे “coupon code मौजूद है और अप्रयुक्त है”। सीमा पर *format* parse करें, लेकिन *उपलब्धता* उपयोग के बिंदु पर, transaction के अंदर, जाँचें।
- डेटा आपके लिए अपारदर्शी है, जैसे एक blob जिसे आप संग्रहीत करते हैं और अपरिवर्तित लौटाते हैं। आकार सीमाएँ जाँचें और आगे बढ़ें।
- modules के बीच आंतरिक कॉल जो पहले से सटीक types का आदान-प्रदान करते हैं। फिर से parsing लागत जोड़ती है और कोई सुरक्षा नहीं।
- type system गुण को उपयोगी रूप से नहीं ले जा सकता और एक branded type शोर होगा, उदाहरण के लिए एक मुक्त-पाठ टिप्पणी जिसका एकमात्र नियम एक अधिकतम लंबाई है। एक सादी जाँच ठीक है।
- गर्म पथ जहाँ इनपुट पहले से विश्वसनीय है और प्रति संदेश नए objects आवंटित करना बहुत महँगा है। पहले मापें; आमतौर पर ऐसा नहीं है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| जाँचें एक बार, एक ज्ञात जगह पर, किसी भी दुष्प्रभाव से पहले होती हैं | हर सीमा type के लिए सटीक types, brands, और parser कोड की ज़रूरत |
| downstream कोड निर्माण से अजाँचा डेटा प्राप्त नहीं कर सकता | brands को parsers के अंदर casts चाहिए, जिन्हें समीक्षा द्वारा ईमानदार रखना होगा |
| domain कोड में कोई रक्षात्मक जाँचें बिखरी नहीं | parsing नए मान आवंटित करती है; आमतौर पर नगण्य, कभी-कभी मापने योग्य |
| त्रुटियाँ एकत्र की और पथों के साथ रिपोर्ट की जा सकती हैं | अति-सटीक types सरल tests को स्थापित करने में शब्दाडंबरपूर्ण बना सकते हैं |
| सुरक्षा bugs के “इस पथ पर मान्य करना भूल गए” वर्ग को बंद करता है | केवल वही जाँचता है जो parse समय पर ज्ञात हो सकता है; बाहरी स्थिति पर जाँच-समय बनाम उपयोग-समय अभी भी लागू होता है |

केंद्रीय तनाव सटीकता और सुविधा के बीच है। एक parser जो `void` के बजाय `PlaceOrder` लौटाता है आपको सटीक types नाम देने और परिभाषित करने के लिए मजबूर करता है, जो पहले दिन अधिक कोड है। बदले में, type system बाद में हर जगह गारंटी ले जाता है, जो ठीक वहाँ है जहाँ validators विफल होते हैं: जाँच पर नहीं, बल्कि जाँच और उपयोग के बीच की दूरी पर।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **`unknown` स्वीकार करें, कभी `any` नहीं।** `unknown` आपको उपयोग से पहले सीमित करने के लिए मजबूर करता है; `any` अजाँची पहुँच को चुपचाप जाने देता है।
- **बड़े पैमाने पर एक schema library उपयोग करें।** Zod, Valibot, io-ts, और Effect Schema आपको एक बार एक schema घोषित करने और parser और TypeScript type दोनों निकालने देते हैं। सुनिश्चित करें कि library का आउटपुट type सटीक वाला है, brands सहित।
- **त्रुटियाँ संचित करें** पहली पर फेंकने के बजाय, ताकि clients एक round trip में सब कुछ ठीक कर सकें। एक [एप्लिकेटिव फ़ंक्टर](../एप्लिकेटिव-फ़ंक्टर/) इसके लिए सामान्य आकार है।
- **parsing के दौरान सामान्यीकृत करें।** emails को lowercase करना या whitespace trim करना parser में आता है, ताकि हर downstream मान मानक हो।
- **brand casts को parsers और smart constructors के अंदर रखें।** एक lint नियम जो उन modules के बाहर `as Sku` को चिह्नित करता है गारंटी को ईमानदार रखता है।
- **आउटपुट भी parse करें।** तृतीय-पक्ष APIs से प्रतिक्रियाएँ आपके लिए इनपुट हैं। उन्हें एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) पर parse करना upstream अनुबंध परिवर्तनों को किनारे पर पकड़ता है।
- **दुष्प्रभावों से पहले विफल हों।** stock आरक्षित करने या cards पर शुल्क लगाने से पहले पूरा request parse करें, [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/) की भावना में।

## ज्ञात उपयोग

- हैस्केल की `aeson` library `FromJSON` instances के ज़रिए JSON को typed मानों में decode करती है, उस भाषा में दृष्टिकोण का रोज़मर्रा रूप जिसका एलेक्सिस किंग का निबंध उपयोग करता है।
- ज़ॉड, Valibot, और Effect Schema व्यापक रूप से उपयोग की जाने वाली TypeScript libraries हैं जिनके `parse` फ़ंक्शन typed मान या संरचित त्रुटियाँ लौटाते हैं।
- एल्म के JSON decoders एक Elm program में JSON लाने का एकमात्र तरीक़ा हैं, इसलिए सारा बाहरी डेटा डिज़ाइन से सीमा पर parse होता है।
- रस्ट का `serde` ऐसे deserializers derive करता है जो पूरी तरह typed structs उत्पन्न करते हैं या विफल होते हैं, और `TryFrom` trait newtypes के लिए parsers लिखने का मुहावरेदार तरीक़ा है।

## संबंधित पैटर्न

- [अमान्य स्टेट को अभिव्यक्त न होने दें](../अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें/): सटीक types परिभाषित करता है; यह पैटर्न वह है जिससे कच्चा डेटा उनमें बदला जाता है।
- [स्मार्ट कंस्ट्रक्टर](../स्मार्ट-कंस्ट्रक्टर/): एक अकेले मान type के लिए एक parser; बड़ी संरचनाओं के लिए parsers उनसे बनते हैं।
- [ब्रांडेड टाइप](../ब्रांडेड-टाइप/): TypeScript तकनीक जो type को एक जाँच याद रखने देती है।
- [इनपुट वैलिडेशन](../इनपुट-वैलिडेशन/): सुरक्षा नियंत्रण; एक parser एक validator है जो प्रमाण भी लौटाता है।
- [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/): एक parser का सामान्य return type।
- [पार्सर कॉम्बिनेटर](../पार्सर-कॉम्बिनेटर/): छोटे parsers से बड़े parsers बनाने का एक तरीक़ा।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): सीमा पर एक दूसरे सिस्टम के मॉडल को parse और अनुवादित करता है।
- [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/): ख़राब इनपुट को जितना जल्दी संभव हो अस्वीकार करें।

## संदर्भ और आगे पढ़ने के लिए

- Alexis King, “Parse, don't validate”, 2019। <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Len Sassaman, Meredith L. Patterson, Sergey Bratus, और Anna Shubina, “The Halting Problems of Network Stack Insecurity”, *;login:* 36(6), USENIX, 2011। प्रसंस्करण से पहले इनपुट को पूरी तरह पहचानने पर LangSec शोध-पत्र।
- LangSec: Language-theoretic Security, project साइट। <https://langsec.org/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018। <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Yaron Minsky, “Effective ML Revisited”, Jane Street Tech Blog, 2011। <https://blog.janestreet.com/effective-ml-revisited/>
- Zod दस्तावेज़ीकरण। <https://zod.dev/>
- TypeScript Handbook, “Narrowing”। <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, “Parsing”। <https://en.wikipedia.org/wiki/Parsing>
